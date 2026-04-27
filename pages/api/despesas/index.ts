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
      const { categoriaId, dataInicio, dataFim, pagina = '1', porPagina = '20' } = req.query;

      const where: any = { empresaId };
      if (categoriaId) where.categoriaId = categoriaId;
      if (dataInicio || dataFim) {
        where.data = {};
        if (dataInicio) where.data.gte = new Date(dataInicio as string);
        if (dataFim) where.data.lte = new Date(dataFim as string);
      }

      const skip = (parseInt(pagina as string) - 1) * parseInt(porPagina as string);

      const [despesas, total] = await Promise.all([
        prisma.despesa.findMany({
          where,
          include: { categoria: true, fornecedor: true },
          orderBy: { data: 'desc' },
          skip,
          take: parseInt(porPagina as string)
        }),
        prisma.despesa.count({ where })
      ]);

      // Estatísticas
      const todasDespesas = await prisma.despesa.findMany({
        where: { empresaId, data: where.data },
        select: { valor: true, categoria: { select: { nome: true } } }
      });

      const totalDespesas = todasDespesas.reduce((sum, d) => sum + Number(d.valor), 0);
      const porCategoria = todasDespesas.reduce((acc, d) => {
        const cat = d.categoria?.nome || 'Sem categoria';
        acc[cat] = (acc[cat] || 0) + Number(d.valor);
        return acc;
      }, {} as Record<string, number>);

      return res.status(200).json({
        despesas,
        estatisticas: { total: totalDespesas, porCategoria },
        paginacao: {
          pagina: parseInt(pagina as string),
          porPagina: parseInt(porPagina as string),
          total,
          totalPaginas: Math.ceil(total / parseInt(porPagina as string))
        }
      });
    } catch (error: any) {
      return res.status(500).json({ error: 'Erro ao buscar despesas', detalhes: error.message });
    }
  }

  if (req.method === 'POST') {
    try {
      const { descricao, valor, data, metodoPagamento, referencia, categoriaId, fornecedorId, observacoes } = req.body;

      if (!descricao || !valor) {
        return res.status(400).json({ error: 'Descrição e valor são obrigatórios' });
      }

      return await prisma.$transaction(async (tx) => {
        const despesa = await tx.despesa.create({
          data: {
            empresaId,
            descricao,
            valor: parseFloat(valor),
            data: data ? new Date(data) : new Date(),
            metodoPagamento: metodoPagamento || 'DINHEIRO',
            referencia: referencia || null,
            categoriaId: categoriaId || null,
            fornecedorId: fornecedorId || null,
            observacoes: observacoes || null
          }
        });

        // Criar movimento de caixa
        await tx.movimentoCaixa.create({
          data: {
            empresaId,
            tipo: 'SAIDA',
            valor: parseFloat(valor),
            descricao: `Despesa: ${descricao}`,
            categoria: 'DESPESA_OPERACIONAL',
            referencia: despesa.id,
            data: data ? new Date(data) : new Date()
          }
        });

        return res.status(201).json({ sucesso: true, despesa });
      });
    } catch (error: any) {
      return res.status(500).json({ error: 'Erro ao criar despesa', detalhes: error.message });
    }
  }

  return res.status(405).json({ error: 'Método não permitido' });
}
