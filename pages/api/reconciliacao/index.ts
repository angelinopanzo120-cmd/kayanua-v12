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
      const { estado, pendente, pagina = '1', porPagina = '20' } = req.query;

      const where: any = { empresaId };
      if (estado) where.estado = estado;
      if (pendente === 'true') where.estado = { in: ['PENDENTE', 'DIVERGENCIA'] };

      const skip = (parseInt(pagina as string) - 1) * parseInt(porPagina as string);

      const [reconciliacoes, total] = await Promise.all([
        prisma.reconciliacao.findMany({
          where,
          include: {
            pagamento: {
              include: {
                fatura: { select: { numero: true, total: true } },
                cliente: { select: { nome: true } }
              }
            },
            movimentoCaixa: true
          },
          orderBy: { createdAt: 'desc' },
          skip,
          take: parseInt(porPagina as string)
        }),
        prisma.reconciliacao.count({ where })
      ]);

      // Itens pendentes de reconciliação (pagamentos sem movimento)
      const naoReconciliados = await prisma.pagamento.findMany({
        where: {
          empresaId,
          reconciliacao: { none: {} }
        },
        include: {
          fatura: { select: { numero: true } },
          cliente: { select: { nome: true } }
        },
        orderBy: { dataPagamento: 'desc' },
        take: 50
      });

      // Estatísticas
      const todas = await prisma.reconciliacao.findMany({
        where: { empresaId },
        select: { estado: true, valor: true }
      });

      return res.status(200).json({
        reconciliacoes,
        naoReconciliados,
        resumo: {
          totalConciliado: todas.filter(r => r.estado === 'CONCILIADO').reduce((sum, r) => sum + Number(r.valor), 0),
          totalPendente: naoReconciliados.reduce((sum, p) => sum + Number(p.valor), 0),
          divergencias: todas.filter(r => r.estado === 'DIVERGENCIA').length,
          totalRegistros: total
        },
        paginacao: {
          pagina: parseInt(pagina as string),
          porPagina: parseInt(porPagina as string),
          total,
          totalPaginas: Math.ceil(total / parseInt(porPagina as string))
        }
      });
    } catch (error: any) {
      return res.status(500).json({ error: 'Erro ao buscar reconciliações', detalhes: error.message });
    }
  }

  if (req.method === 'POST') {
    const { pagamentoId, movimentoCaixaId, acao } = req.body;

    if (!pagamentoId || !acao) {
      return res.status(400).json({ error: 'Pagamento e ação são obrigatórios' });
    }

    try {
      return await prisma.$transaction(async (tx) => {
        const pagamento = await tx.pagamento.findFirst({
          where: { id: pagamentoId, empresaId },
          include: { fatura: true }
        });

        if (!pagamento) throw new Error('Pagamento não encontrado');

        let reconciliacao;

        if (acao === 'criar_movimento') {
          // Criar movimento de caixa e reconciliar
          const movimento = await tx.movimentoCaixa.create({
            data: {
              empresaId,
              tipo: 'ENTRADA',
              valor: pagamento.valor,
              descricao: `Reconciliação automática - Pagamento ${pagamento.id.slice(0, 8)}`,
              categoria: 'RECEITA_CLIENTE',
              referencia: pagamento.id,
              data: new Date()
            }
          });

          reconciliacao = await tx.reconciliacao.create({
            data: {
              empresaId,
              pagamentoId,
              movimentoCaixaId: movimento.id,
              faturaId: pagamento.faturaId,
              estado: 'CONCILIADO',
              valor: pagamento.valor,
              dataConciliacao: new Date()
            }
          });
        } else if (acao === 'vincular') {
          if (!movimentoCaixaId) throw new Error('Movimento de caixa é obrigatório para vincular');

          reconciliacao = await tx.reconciliacao.create({
            data: {
              empresaId,
              pagamentoId,
              movimentoCaixaId,
              faturaId: pagamento.faturaId,
              estado: 'CONCILIADO',
              valor: pagamento.valor,
              dataConciliacao: new Date()
            }
          });
        } else if (acao === 'marcar_divergencia') {
          reconciliacao = await tx.reconciliacao.create({
            data: {
              empresaId,
              pagamentoId,
              movimentoCaixaId: movimentoCaixaId || '',
              faturaId: pagamento.faturaId,
              estado: 'DIVERGENCIA',
              valor: pagamento.valor,
              dataConciliacao: new Date(),
              observacao: req.body.observacao || 'Divergência detectada'
            }
          });
        } else {
          throw new Error('Ação inválida');
        }

        return res.status(201).json({
          sucesso: true,
          mensagem: 'Reconciliação concluída',
          reconciliacao
        });
      });
    } catch (error: any) {
      return res.status(400).json({ error: error.message });
    }
  }

  return res.status(405).json({ error: 'Método não permitido' });
}
