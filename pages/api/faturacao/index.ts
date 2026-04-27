import { NextApiRequest, NextApiResponse } from 'next';
import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '../auth/[...nextauth]';
import { gerarNumeroFatura } from '@/lib/utils';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await getServerSession(req, res, authOptions);
  if (!session) return res.status(401).json({ error: 'Não autorizado' });

  const { empresaId } = session.user as any;

  if (req.method === 'GET') {
    try {
      const { estado, clienteId, dataInicio, dataFim, pagina = '1', porPagina = '20' } = req.query;

      const where: any = { empresaId };
      if (estado) where.estado = estado;
      if (clienteId) where.clienteId = clienteId;
      if (dataInicio || dataFim) {
        where.dataEmissao = {};
        if (dataInicio) where.dataEmissao.gte = new Date(dataInicio as string);
        if (dataFim) where.dataEmissao.lte = new Date(dataFim as string);
      }

      const skip = (parseInt(pagina as string) - 1) * parseInt(porPagina as string);

      const [faturas, total] = await Promise.all([
        prisma.fatura.findMany({
          where,
          include: {
            cliente: { select: { nome: true, email: true } },
            itens: { include: { produto: { select: { nome: true, codigo: true } } } },
            pagamentos: { select: { valor: true, dataPagamento: true } }
          },
          orderBy: { dataEmissao: 'desc' },
          skip,
          take: parseInt(porPagina as string)
        }),
        prisma.fatura.count({ where })
      ]);

      // Estatísticas
      const estatisticas = {
        totalFaturado: faturas.reduce((sum, f) => sum + Number(f.total), 0),
        totalPago: faturas.reduce((sum, f) => sum + Number(f.valorPago || 0), 0),
        totalPendente: faturas.filter(f => f.estado === 'PENDENTE' || f.estado === 'VENCIDA')
          .reduce((sum, f) => sum + Number(f.total) - Number(f.valorPago || 0), 0),
        porEstado: {
          RASCUNHO: faturas.filter(f => f.estado === 'RASCUNHO').length,
          PENDENTE: faturas.filter(f => f.estado === 'PENDENTE').length,
          PARCIAL: faturas.filter(f => f.estado === 'PARCIAL').length,
          PAGO: faturas.filter(f => f.estado === 'PAGO').length,
          VENCIDA: faturas.filter(f => f.estado === 'VENCIDA').length,
          CANCELADA: faturas.filter(f => f.estado === 'CANCELADA').length,
        }
      };

      return res.status(200).json({
        faturas,
        estatisticas,
        paginacao: {
          pagina: parseInt(pagina as string),
          porPagina: parseInt(porPagina as string),
          total,
          totalPaginas: Math.ceil(total / parseInt(porPagina as string))
        }
      });
    } catch (error: any) {
      return res.status(500).json({ error: 'Erro ao buscar faturas', detalhes: error.message });
    }
  }

  if (req.method === 'POST') {
    try {
      const { clienteId, dataVencimento, itens, desconto, imposto, descricao } = req.body;

      if (!clienteId || !itens || !Array.isArray(itens) || itens.length === 0) {
        return res.status(400).json({ error: 'Cliente e itens são obrigatórios' });
      }

      return await prisma.$transaction(async (tx) => {
        // Calcular totais
        let subtotal = 0;
        for (const item of itens) {
          subtotal += item.quantidade * item.precoUnitario;
        }

        const descontoValor = desconto ? parseFloat(desconto) : 0;
        const impostoValor = imposto ? parseFloat(imposto) : subtotal * 0.05; // 5% IVA padrão
        const total = subtotal - descontoValor + impostoValor;

        // Criar fatura
        const fatura = await tx.fatura.create({
          data: {
            empresaId,
            numero: gerarNumeroFatura(),
            clienteId,
            subtotal,
            imposto: impostoValor,
            desconto: descontoValor,
            total,
            estado: 'PENDENTE',
            dataEmissao: new Date(),
            dataVencimento: dataVencimento ? new Date(dataVencimento) : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
            descricao: descricao || null
          }
        });

        // Criar itens
        for (const item of itens) {
          await tx.itemFatura.create({
            data: {
              faturaId: fatura.id,
              produtoId: item.produtoId,
              quantidade: item.quantidade,
              precoUnitario: item.precoUnitario,
              desconto: item.desconto || 0,
              total: item.quantidade * item.precoUnitario - (item.desconto || 0)
            }
          });

          // Atualizar stock
          await tx.produto.update({
            where: { id: item.produtoId },
            data: { stock: { decrement: item.quantidade } }
          });

          // Criar movimento de stock
          await tx.movimentoStock.create({
            data: {
              produtoId: item.produtoId,
              tipo: 'SAIDA',
              quantidade: item.quantidade,
              motivo: `Venda fatura ${fatura.numero}`
            }
          });
        }

        // Atualizar saldo devedor do cliente
        await tx.cliente.update({
          where: { id: clienteId },
          data: { saldoDevedor: { increment: total } }
        });

        return res.status(201).json({
          sucesso: true,
          fatura,
          mensagem: 'Fatura criada com sucesso'
        });
      });
    } catch (error: any) {
      return res.status(500).json({ error: 'Erro ao criar fatura', detalhes: error.message });
    }
  }

  return res.status(405).json({ error: 'Método não permitido' });
}
