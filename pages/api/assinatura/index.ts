import { NextApiRequest, NextApiResponse } from 'next';
import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '../auth/[...nextauth]';

const PRECO_BASE = 10000; // 10.000 Kz
const MULTIPLICADORES: Record<number, number> = { 1: 1, 3: 2.7, 6: 5, 12: 9 };

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await getServerSession(req, res, authOptions);
  if (!session) return res.status(401).json({ error: 'Não autorizado' });

  const { empresaId } = session.user as any;

  if (req.method === 'GET') {
    try {
      const assinatura = await prisma.assinatura.findFirst({
        where: { empresaId },
        orderBy: { createdAt: 'desc' }
      });

      const agora = new Date();
      let estado = 'INATIVA';
      let bloqueado = false;
      let diasRestantes = 0;
      let gracePeriod = false;

      if (assinatura) {
        const dataFim = new Date(assinatura.dataFim);
        diasRestantes = Math.floor((dataFim.getTime() - agora.getTime()) / (1000 * 60 * 60 * 24));

        if (diasRestantes > 0) {
          estado = 'ATIVA';
        } else if (diasRestantes > -7) {
          estado = 'GRACE';
          gracePeriod = true;
        } else {
          estado = 'EXPIRADA';
          bloqueado = true;
        }
      }

      // Histórico de assinaturas
      const historico = await prisma.assinatura.findMany({
        where: { empresaId },
        orderBy: { createdAt: 'desc' },
        take: 10
      });

      return res.status(200).json({
        assinaturaAtual: assinatura,
        estado,
        diasRestantes,
        bloqueado,
        gracePeriod,
        preco: PRECO_BASE,
        planos: [
          { duracao: 1, label: '1 Mês', preco: PRECO_BASE * MULTIPLICADORES[1], desconto: '0%', economia: 0 },
          { duracao: 3, label: '3 Meses', preco: PRECO_BASE * MULTIPLICADORES[3], desconto: '10%', economia: PRECO_BASE * 0.3 },
          { duracao: 6, label: '6 Meses', preco: PRECO_BASE * MULTIPLICADORES[6], desconto: '16%', economia: PRECO_BASE * 1 },
          { duracao: 12, label: '12 Meses', preco: PRECO_BASE * MULTIPLICADORES[12], desconto: '25%', economia: PRECO_BASE * 3 }
        ],
        historico
      });
    } catch (error: any) {
      return res.status(500).json({ error: 'Erro ao verificar assinatura', detalhes: error.message });
    }
  }

  if (req.method === 'POST') {
    const { duracao, metodoPagamento, referencia, trial } = req.body;

    if (!duracao || !MULTIPLICADORES[duracao]) {
      return res.status(400).json({ error: 'Duração inválida' });
    }

    try {
      const preco = trial ? 0 : PRECO_BASE * MULTIPLICADORES[duracao];
      const agora = new Date();
      const dataFim = new Date(agora);
      dataFim.setMonth(dataFim.getMonth() + parseInt(duracao));

      // Verificar se já existe assinatura ativa
      const atual = await prisma.assinatura.findFirst({
        where: { empresaId },
        orderBy: { createdAt: 'desc' }
      });

      // Se existe e ainda está válida, adicionar tempo
      let dataInicio = agora;
      if (atual && new Date(atual.dataFim) > agora) {
        dataInicio = new Date(atual.dataFim);
        dataFim.setTime(dataInicio.getTime());
        dataFim.setMonth(dataFim.getMonth() + parseInt(duracao));
      }

      const novaAssinatura = await prisma.assinatura.create({
        data: {
          empresaId,
          plano: 'PRO',
          duracaoMeses: parseInt(duracao),
          preco,
          dataInicio,
          dataFim,
          metodoPagamento: metodoPagamento || 'TRANSFERENCIA',
          referenciaPagamento: referencia || null,
          estado: 'ATIVA',
          trial: trial || false
        }
      });

      // Criar fatura da assinatura (apenas se não for trial)
      if (!trial) {
        await prisma.fatura.create({
          data: {
            empresaId,
            numero: `SUB-${Date.now()}`,
            clienteId: null,
            total: preco,
            estado: 'PAGO',
            dataEmissao: agora,
            dataVencimento: agora,
            valorPago: preco,
            descricao: `Assinatura KAYANUA PRO - ${duracao} mes(es)`
          }
        });

        // Criar movimento de caixa
        await prisma.movimentoCaixa.create({
          data: {
            empresaId,
            tipo: 'ENTRADA',
            valor: preco,
            descricao: `Pagamento assinatura KAYANUA - ${duracao} meses`,
            categoria: 'RECEITA_ASSINATURA',
            referencia: novaAssinatura.id,
            data: agora
          }
        });
      }

      return res.status(201).json({
        sucesso: true,
        assinatura: novaAssinatura,
        mensagem: trial
          ? `Período de teste ativado até ${dataFim.toLocaleDateString('pt-AO')}`
          : `Assinatura ativada até ${dataFim.toLocaleDateString('pt-AO')}`,
        preco,
        diasAdicionados: duracao * 30,
        dataFim
      });
    } catch (error: any) {
      return res.status(500).json({ error: 'Erro ao criar assinatura', detalhes: error.message });
    }
  }

  if (req.method === 'PUT') {
    const { acao } = req.body;

    try {
      const assinatura = await prisma.assinatura.findFirst({
        where: { empresaId },
        orderBy: { createdAt: 'desc' }
      });

      if (!assinatura) {
        return res.status(404).json({ error: 'Nenhuma assinatura encontrada' });
      }

      if (acao === 'cancelar') {
        const atualizada = await prisma.assinatura.update({
          where: { id: assinatura.id },
          data: {
            estado: 'CANCELADA',
            dataCancelamento: new Date(),
            motivoCancelamento: req.body.motivo || 'Cancelamento pelo utilizador'
          }
        });
        return res.status(200).json({ sucesso: true, assinatura: atualizada, mensagem: 'Assinatura cancelada' });
      }

      return res.status(400).json({ error: 'Ação inválida' });
    } catch (error: any) {
      return res.status(500).json({ error: 'Erro ao atualizar assinatura', detalhes: error.message });
    }
  }

  return res.status(405).json({ error: 'Método não permitido' });
}
