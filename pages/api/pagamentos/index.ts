import { NextApiRequest, NextApiResponse } from 'next';
import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '../auth/[...nextauth]';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await getServerSession(req, res, authOptions);
  if (!session) return res.status(401).json({ error: 'Não autorizado' });

  const { empresaId } = session.user as any;

  if (req.method === 'POST') {
    const { faturaId, valor, metodo, referencia, dataPagamento, contaId, observacao } = req.body;

    if (!faturaId || !valor || !metodo) {
      return res.status(400).json({ error: 'Dados incompletos. Fatura, valor e método são obrigatórios.' });
    }

    try {
      return await prisma.$transaction(async (tx) => {
        // 1. Buscar fatura
        const fatura = await tx.fatura.findFirst({
          where: { id: faturaId, empresaId },
          include: { cliente: true }
        });

        if (!fatura) {
          throw new Error('Fatura não encontrada');
        }

        if (fatura.estado === 'PAGO') {
          throw new Error('Fatura já está totalmente paga');
        }

        if (fatura.estado === 'CANCELADA') {
          throw new Error('Não é possível pagar uma fatura cancelada');
        }

        const valorNumerico = Number(valor);
        const valorPendente = Number(fatura.total) - Number(fatura.valorPago || 0);

        if (valorNumerico <= 0) {
          throw new Error('O valor do pagamento deve ser maior que zero');
        }

        if (valorNumerico > valorPendente) {
          throw new Error(`Valor excede o pendente. Máximo permitido: ${valorPendente.toLocaleString('pt-AO', { style: 'currency', currency: 'AOA' })}`);
        }

        // 2. Criar pagamento
        const pagamento = await tx.pagamento.create({
          data: {
            empresaId,
            faturaId,
            clienteId: fatura.clienteId,
            valor: valorNumerico,
            metodo,
            referencia: referencia || null,
            dataPagamento: dataPagamento ? new Date(dataPagamento) : new Date(),
            contaId: contaId || null,
            estado: 'CONFIRMADO',
            observacao: observacao || null
          }
        });

        // 3. Atualizar valor pago na fatura
        const novoValorPago = Number(fatura.valorPago || 0) + valorNumerico;
        const novoEstado = novoValorPago >= Number(fatura.total) ? 'PAGO' : 'PARCIAL';

        const faturaAtualizada = await tx.fatura.update({
          where: { id: faturaId },
          data: {
            valorPago: novoValorPago,
            estado: novoEstado,
            dataPagamento: novoEstado === 'PAGO' ? new Date() : fatura.dataPagamento
          }
        });

        // 4. Atualizar saldo devedor do cliente
        await tx.cliente.update({
          where: { id: fatura.clienteId },
          data: {
            saldoDevedor: {
              decrement: valorNumerico
            }
          }
        });

        // 5. Criar movimento de caixa automaticamente
        const movimentoCaixa = await tx.movimentoCaixa.create({
          data: {
            empresaId,
            tipo: 'ENTRADA',
            valor: valorNumerico,
            descricao: `Pagamento fatura ${fatura.numero} - ${fatura.cliente.nome}`,
            categoria: 'RECEITA_CLIENTE',
            referencia: pagamento.id,
            data: new Date(),
            contaId: contaId || null,
            metodoPagamento: metodo
          }
        });

        // 6. Atualizar saldo da conta bancária se houver
        if (contaId) {
          await tx.contaBancaria.update({
            where: { id: contaId },
            data: {
              saldo: {
                increment: valorNumerico
              }
            }
          });
        }

        // 7. Criar reconciliação automática
        const reconciliacao = await tx.reconciliacao.create({
          data: {
            empresaId,
            pagamentoId: pagamento.id,
            movimentoCaixaId: movimentoCaixa.id,
            faturaId: fatura.id,
            estado: 'CONCILIADO',
            valor: valorNumerico,
            dataConciliacao: new Date()
          }
        });

        // 8. Se totalmente pago, criar lançamento contábil
        if (novoEstado === 'PAGO') {
          await tx.lancamentoContabil.create({
            data: {
              empresaId,
              data: new Date(),
              descricao: `Receita - Fatura ${fatura.numero}`,
              debito: 0,
              credito: Number(fatura.total),
              conta: 'RECEITA_VENDAS',
              referencia: fatura.id,
              tipo: 'RECEITA'
            }
          });
        }

        return res.status(201).json({
          sucesso: true,
          mensagem: novoEstado === 'PAGO' ? 'Fatura totalmente liquidada' : 'Pagamento parcial registado',
          pagamento,
          fatura: faturaAtualizada,
          movimentoCaixa,
          reconciliacao,
          proximoPasso: novoEstado === 'PARCIAL'
            ? `Resta pagar: ${(Number(fatura.total) - novoValorPago).toLocaleString('pt-AO', { style: 'currency', currency: 'AOA' })}`
            : null
        });
      });
    } catch (error: any) {
      console.error('Erro pagamento:', error);
      return res.status(400).json({
        error: error.message || 'Erro ao processar pagamento',
        codigo: 'PAGAMENTO_ERRO'
      });
    }
  }

  if (req.method === 'GET') {
    try {
      const { estado, clienteId, dataInicio, dataFim, pagina = '1', porPagina = '20' } = req.query;

      const where: any = { empresaId };
      if (estado) where.estado = estado;
      if (clienteId) where.clienteId = clienteId;
      if (dataInicio || dataFim) {
        where.dataPagamento = {};
        if (dataInicio) where.dataPagamento.gte = new Date(dataInicio as string);
        if (dataFim) where.dataPagamento.lte = new Date(dataFim as string);
      }

      const skip = (parseInt(pagina as string) - 1) * parseInt(porPagina as string);

      const [pagamentos, total] = await Promise.all([
        prisma.pagamento.findMany({
          where,
          include: {
            fatura: { select: { numero: true, total: true, estado: true } },
            cliente: { select: { nome: true } }
          },
          orderBy: { dataPagamento: 'desc' },
          skip,
          take: parseInt(porPagina as string)
        }),
        prisma.pagamento.count({ where })
      ]);

      // Estatísticas
      const todosPagamentos = await prisma.pagamento.findMany({ where, select: { valor: true, metodo: true } });
      const estatisticas = {
        total: todosPagamentos.reduce((sum, p) => sum + Number(p.valor), 0),
        quantidade: total,
        porMetodo: todosPagamentos.reduce((acc, p) => {
          acc[p.metodo] = (acc[p.metodo] || 0) + Number(p.valor);
          return acc;
        }, {} as Record<string, number>)
      };

      return res.status(200).json({
        pagamentos,
        estatisticas,
        paginacao: {
          pagina: parseInt(pagina as string),
          porPagina: parseInt(porPagina as string),
          total,
          totalPaginas: Math.ceil(total / parseInt(porPagina as string))
        }
      });
    } catch (error: any) {
      return res.status(500).json({ error: 'Erro ao buscar pagamentos', detalhes: error.message });
    }
  }

  return res.status(405).json({ error: 'Método não permitido' });
}
