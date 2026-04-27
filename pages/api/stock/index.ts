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
      const { categoriaId, stockBaixo, busca, pagina = '1', porPagina = '20' } = req.query;

      const where: any = { empresaId };
      if (categoriaId) where.categoriaId = categoriaId;
      if (stockBaixo === 'true') where.stock = { lte: prisma.produto.fields.stockMinimo };
      if (busca) {
        where.OR = [
          { nome: { contains: busca as string, mode: 'insensitive' } },
          { codigo: { contains: busca as string } }
        ];
      }

      const skip = (parseInt(pagina as string) - 1) * parseInt(porPagina as string);

      const [produtos, total] = await Promise.all([
        prisma.produto.findMany({
          where,
          include: { categoria: true },
          orderBy: { nome: 'asc' },
          skip,
          take: parseInt(porPagina as string)
        }),
        prisma.produto.count({ where })
      ]);

      // Estatísticas
      const stats = {
        totalProdutos: await prisma.produto.count({ where: { empresaId } }),
        stockBaixo: await prisma.produto.count({
          where: { empresaId, stock: { lte: prisma.produto.fields.stockMinimo } }
        }),
        valorTotalStock: produtos.reduce((sum, p) => sum + Number(p.precoVenda) * p.stock, 0),
        valorTotalCusto: produtos.reduce((sum, p) => sum + Number(p.precoCusto) * p.stock, 0)
      };

      return res.status(200).json({
        produtos,
        estatisticas: stats,
        paginacao: {
          pagina: parseInt(pagina as string),
          porPagina: parseInt(porPagina as string),
          total,
          totalPaginas: Math.ceil(total / parseInt(porPagina as string))
        }
      });
    } catch (error: any) {
      return res.status(500).json({ error: 'Erro ao buscar produtos', detalhes: error.message });
    }
  }

  if (req.method === 'POST') {
    try {
      const { codigo, nome, descricao, precoCusto, precoVenda, stock, stockMinimo, unidade, categoriaId } = req.body;

      if (!codigo || !nome || !precoCusto || !precoVenda) {
        return res.status(400).json({ error: 'Código, nome, preço de custo e preço de venda são obrigatórios' });
      }

      const produto = await prisma.produto.create({
        data: {
          empresaId,
          codigo,
          nome,
          descricao: descricao || null,
          precoCusto: parseFloat(precoCusto),
          precoVenda: parseFloat(precoVenda),
          stock: parseInt(stock || 0),
          stockMinimo: parseInt(stockMinimo || 5),
          unidade: unidade || 'UN',
          categoriaId: categoriaId || null
        }
      });

      return res.status(201).json({ sucesso: true, produto });
    } catch (error: any) {
      return res.status(500).json({ error: 'Erro ao criar produto', detalhes: error.message });
    }
  }

  return res.status(405).json({ error: 'Método não permitido' });
}
