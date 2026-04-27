import { NextApiRequest, NextApiResponse } from 'next';
import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '../auth/[...nextauth]';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await getServerSession(req, res, authOptions);
  if (!session) return res.status(401).json({ error: 'Não autorizado' });

  const { empresaId } = session.user as any;

  if (req.method === 'GET') {
    try {
      const { tipo, dataInicio, dataFim, categoria, pagina = '1', porPagina = '20' } = req.query;

      const where: any = { empresaId };
      if (tipo) where.tipo = tipo;
      if (categoria) where.categoria = categoria;
      if (dataInicio || dataFim) {
        where.data = {};
        if (dataInicio) where.data.gte = new Date(dataInicio as string);
        if (dataFim) where.data.lte = new Date(dataFim as string);
      }

      const skip = (parseInt(pagina as string) - 1) * parseInt(porPagina as string);

      const [movimentos, total] = await Promise.all([
        prisma.movimentoCaixa.findMany({
          where,
          include: { conta: true },
          orderBy: { data: 'desc' },
          skip,
          take: parseInt(porPagina as string)
        }),
        prisma.movimentoCaixa.count({ where })
      ]);

      // Estatísticas
      const todos = await prisma.movimentoCaixa.findMany({
        where: { empresaId, data: where.data },
        select: { tipo: true, valor: true, categoria: true }
      });

      const totalEntradas = todos.filter(m => m.tipo === 'ENTRADA').reduce((sum, m) => sum + Number(m.valor), 0);
      const totalSaidas = todos.filter(m => m.tipo === 'SAIDA').reduce((sum, m) => sum + Number(m.valor), 0);

      const porCategoria = todos.reduce((acc, m) => {
        const key = `${m.tipo}-${m.categoria}`;
        acc[key] = (acc[key] || 0) + Number(m.valor);
        return acc;
      }, {} as Record<string, number>);

      // Saldo atual
      const saldoAtual = await prisma.movimentoCaixa.findMany({
        where: { empresaId },
        select: { tipo: true, valor: true }
      }).then(movs => movs.reduce((saldo, m) =>
        m.tipo === 'ENTRADA' ? saldo + Number(m.valor) : saldo - Number(m.valor), 0
      ));

      return res.status(200).json({
        movimentos,
        estatisticas: {
          totalEntradas,
          totalSaidas,
          saldoAtual,
          porCategoria
        },
        paginacao: {
          pagina: parseInt(pagina as string),
          porPagina: parseInt(porPagina as string),
          total,
          totalPaginas: Math.ceil(total / parseInt(porPagina as string))
        }
      });
    } catch (error: any) {
      return res.status(500).json({ error: 'Erro ao buscar movimentos', detalhes: error.message });
    }
  }

  if (req.method === 'POST') {
    try {
      const { tipo, valor, descricao, categoria, contaId, metodoPagamento, referencia, data } = req.body;

      if (!tipo || !valor || !descricao) {
        return res.status(400).json({ error: 'Tipo, valor e descrição são obrigatórios' });
      }

      return await prisma.$transaction(async (tx) => {
        const movimento = await tx.movimentoCaixa.create({
          data: {
            empresaId,
            tipo,
            valor: parseFloat(valor),
            descricao,
            categoria: categoria || 'GERAL',
            contaId: contaId || null,
            metodoPagamento: metodoPagamento || null,
            referencia: referencia || null,
            data: data ? new Date(data) : new Date()
          }
        });

        // Atualizar saldo da conta
        if (contaId) {
          await tx.contaBancaria.update({
            where: { id: contaId },
            data: {
              saldo: {
                [tipo === 'ENTRADA' ? 'increment' : 'decrement']: parseFloat(valor)
              }
            }
          });
        }

        return res.status(201).json({ sucesso: true, movimento });
      });
    } catch (error: any) {
      return res.status(500).json({ error: 'Erro ao criar movimento', detalhes: error.message });
    }
  }

  return res.status(405).json({ error: 'Método não permitido' });
}
