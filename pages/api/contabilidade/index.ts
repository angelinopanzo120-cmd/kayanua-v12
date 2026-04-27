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
      const { tipo, conta, dataInicio, dataFim, pagina = '1', porPagina = '50' } = req.query;

      const where: any = { empresaId };
      if (tipo) where.tipo = tipo;
      if (conta) where.conta = conta;
      if (dataInicio || dataFim) {
        where.data = {};
        if (dataInicio) where.data.gte = new Date(dataInicio as string);
        if (dataFim) where.data.lte = new Date(dataFim as string);
      }

      const skip = (parseInt(pagina as string) - 1) * parseInt(porPagina as string);

      const [lancamentos, total] = await Promise.all([
        prisma.lancamentoContabil.findMany({
          where,
          orderBy: { data: 'desc' },
          skip,
          take: parseInt(porPagina as string)
        }),
        prisma.lancamentoContabil.count({ where })
      ]);

      // Balancete
      const balancete = await prisma.lancamentoContabil.groupBy({
        by: ['conta'],
        where: { empresaId },
        _sum: { debito: true, credito: true }
      });

      const balanceteFormatado = balancete.map(b => ({
        conta: b.conta,
        debito: Number(b._sum.debito || 0),
        credito: Number(b._sum.credito || 0),
        saldo: Number(b._sum.credito || 0) - Number(b._sum.debito || 0)
      }));

      // Totais gerais
      const totalDebito = lancamentos.reduce((sum, l) => sum + Number(l.debito), 0);
      const totalCredito = lancamentos.reduce((sum, l) => sum + Number(l.credito), 0);

      return res.status(200).json({
        lancamentos,
        balancete: balanceteFormatado,
        totais: { debito: totalDebito, credito: totalCredito, saldo: totalCredito - totalDebito },
        paginacao: {
          pagina: parseInt(pagina as string),
          porPagina: parseInt(porPagina as string),
          total,
          totalPaginas: Math.ceil(total / parseInt(porPagina as string))
        }
      });
    } catch (error: any) {
      return res.status(500).json({ error: 'Erro ao buscar lançamentos', detalhes: error.message });
    }
  }

  if (req.method === 'POST') {
    try {
      const { data, descricao, debito, credito, conta, referencia, tipo } = req.body;

      if (!descricao || (!debito && !credito)) {
        return res.status(400).json({ error: 'Descrição e pelo menos um valor (débito ou crédito) são obrigatórios' });
      }

      const lancamento = await prisma.lancamentoContabil.create({
        data: {
          empresaId,
          data: data ? new Date(data) : new Date(),
          descricao,
          debito: parseFloat(debito || 0),
          credito: parseFloat(credito || 0),
          conta: conta || 'GERAL',
          referencia: referencia || null,
          tipo: tipo || 'AJUSTE'
        }
      });

      return res.status(201).json({ sucesso: true, lancamento });
    } catch (error: any) {
      return res.status(500).json({ error: 'Erro ao criar lançamento', detalhes: error.message });
    }
  }

  return res.status(405).json({ error: 'Método não permitido' });
}
