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
      const { busca, ativo, pagina = '1', porPagina = '20' } = req.query;

      const where: any = { empresaId };
      if (ativo !== undefined) where.ativo = ativo === 'true';
      if (busca) {
        where.OR = [
          { nome: { contains: busca as string, mode: 'insensitive' } },
          { email: { contains: busca as string, mode: 'insensitive' } },
          { nif: { contains: busca as string } },
          { telefone: { contains: busca as string } }
        ];
      }

      const skip = (parseInt(pagina as string) - 1) * parseInt(porPagina as string);

      const [clientes, total] = await Promise.all([
        prisma.cliente.findMany({
          where,
          include: {
            faturas: {
              where: { estado: { in: ['PENDENTE', 'VENCIDA'] } },
              select: { total: true, valorPago: true }
            }
          },
          orderBy: { nome: 'asc' },
          skip,
          take: parseInt(porPagina as string)
        }),
        prisma.cliente.count({ where })
      ]);

      // Calcular totais
      const clientesComTotais = clientes.map(c => {
        const totalFaturado = c.faturas.reduce((sum, f) => sum + Number(f.total), 0);
        const emDivida = c.faturas.reduce((sum, f) => sum + Number(f.total) - Number(f.valorPago || 0), 0);
        return {
          ...c,
          totalFaturado,
          emDivida,
          faturas: undefined
        };
      });

      return res.status(200).json({
        clientes: clientesComTotais,
        paginacao: {
          pagina: parseInt(pagina as string),
          porPagina: parseInt(porPagina as string),
          total,
          totalPaginas: Math.ceil(total / parseInt(porPagina as string))
        }
      });
    } catch (error: any) {
      return res.status(500).json({ error: 'Erro ao buscar clientes', detalhes: error.message });
    }
  }

  if (req.method === 'POST') {
    try {
      const { nome, email, telefone, nif, endereco, cidade, tipo, creditoLimite, observacoes } = req.body;

      if (!nome) {
        return res.status(400).json({ error: 'Nome é obrigatório' });
      }

      const cliente = await prisma.cliente.create({
        data: {
          empresaId,
          nome,
          email: email || null,
          telefone: telefone || null,
          nif: nif || null,
          endereco: endereco || null,
          cidade: cidade || null,
          tipo: tipo || 'PESSOA_JURIDICA',
          creditoLimite: creditoLimite ? parseFloat(creditoLimite) : null,
          observacoes: observacoes || null
        }
      });

      return res.status(201).json({ sucesso: true, cliente });
    } catch (error: any) {
      return res.status(500).json({ error: 'Erro ao criar cliente', detalhes: error.message });
    }
  }

  return res.status(405).json({ error: 'Método não permitido' });
}
