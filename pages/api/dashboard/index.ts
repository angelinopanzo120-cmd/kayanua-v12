import { NextApiRequest, NextApiResponse } from 'next';
import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '../auth/[...nextauth]';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await getServerSession(req, res, authOptions);
  if (!session) return res.status(401).json({ error: 'Não autorizado' });

  const { empresaId } = session.user as any;

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Método não permitido' });
  }

  try {
    const hoje = new Date();
    const inicioMes = new Date(hoje.getFullYear(), hoje.getMonth(), 1);
    const inicioAno = new Date(hoje.getFullYear(), 0, 1);
    const inicioDia = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
    const fimDia = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + 1);

    // Buscar todos os dados em paralelo
    const [
      faturasMes,
      faturasAno,
      despesasMes,
      despesasAno,
      pagamentosMes,
      movimentosCaixa,
      funcionariosAtivos,
      totalClientes,
      totalProdutos,
      faturasVencidas,
      faturasHoje,
      assinatura,
      produtosStockBaixo,
      consultasIARecentes
    ] = await Promise.all([
      prisma.fatura.findMany({
        where: { empresaId, dataEmissao: { gte: inicioMes }, estado: { not: 'RASCUNHO' } }
      }),
      prisma.fatura.findMany({
        where: { empresaId, dataEmissao: { gte: inicioAno }, estado: { not: 'RASCUNHO' } }
      }),
      prisma.despesa.findMany({
        where: { empresaId, data: { gte: inicioMes } }
      }),
      prisma.despesa.findMany({
        where: { empresaId, data: { gte: inicioAno } }
      }),
      prisma.pagamento.findMany({
        where: { empresaId, dataPagamento: { gte: inicioMes } }
      }),
      prisma.movimentoCaixa.findMany({
        where: { empresaId },
        orderBy: { data: 'desc' },
        take: 200
      }),
      prisma.funcionario.count({ where: { empresaId, ativo: true } }),
      prisma.cliente.count({ where: { empresaId } }),
      prisma.produto.count({ where: { empresaId } }),
      prisma.fatura.findMany({
        where: {
          empresaId,
          estado: 'VENCIDA',
          dataVencimento: { lt: hoje }
        },
        include: { cliente: { select: { nome: true } } },
        orderBy: { dataVencimento: 'asc' }
      }),
      prisma.fatura.findMany({
        where: {
          empresaId,
          dataVencimento: { gte: inicioDia, lt: fimDia },
          estado: { in: ['PENDENTE', 'PARCIAL'] }
        },
        include: { cliente: { select: { nome: true } } }
      }),
      prisma.assinatura.findFirst({
        where: { empresaId },
        orderBy: { createdAt: 'desc' }
      }),
      prisma.produto.findMany({
        where: { empresaId, stock: { lte: prisma.produto.fields.stockMinimo } },
        include: { categoria: true },
        take: 10
      }),
      prisma.consultaIA.findMany({
        where: { empresaId },
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: { pergunta: true, resposta: true, createdAt: true }
      })
    ]);

    // Cálculos
    const faturamentoMes = faturasMes.reduce((sum, f) => sum + Number(f.total), 0);
    const faturamentoAno = faturasAno.reduce((sum, f) => sum + Number(f.total), 0);
    const despesasMesTotal = despesasMes.reduce((sum, d) => sum + Number(d.valor), 0);
    const despesasAnoTotal = despesasAno.reduce((sum, d) => sum + Number(d.valor), 0);
    const recebidoMes = pagamentosMes.reduce((sum, p) => sum + Number(p.valor), 0);

    const saldoCaixa = movimentosCaixa.reduce((saldo, m) => {
      return m.tipo === 'ENTRADA' ? saldo + Number(m.valor) : saldo - Number(m.valor);
    }, 0);

    const lucroMes = recebidoMes - despesasMesTotal;
    const margemMes = faturamentoMes > 0 ? (lucroMes / faturamentoMes) * 100 : 0;

    const totalEmDivida = faturasVencidas.reduce((sum, f) => sum + Number(f.total) - Number(f.valorPago || 0), 0);
    const totalVencerHoje = faturasHoje.reduce((sum, f) => sum + Number(f.total) - Number(f.valorPago || 0), 0);

    // Tendência mensal (últimos 6 meses)
    const tendenciaMensal = [];
    for (let i = 5; i >= 0; i--) {
      const mes = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1);
      const mesFim = new Date(hoje.getFullYear(), hoje.getMonth() - i + 1, 0);

      const fatMes = faturasAno.filter(f => {
        const d = new Date(f.dataEmissao);
        return d >= mes && d <= mesFim;
      }).reduce((sum, f) => sum + Number(f.total), 0);

      const despMes = despesasAno.filter(d => {
        const data = new Date(d.data);
        return data >= mes && data <= mesFim;
      }).reduce((sum, d) => sum + Number(d.valor), 0);

      tendenciaMensal.push({
        mes: mes.toLocaleString('pt-AO', { month: 'short' }),
        faturamento: fatMes,
        despesas: despMes,
        lucro: fatMes - despMes
      });
    }

    // Alertas críticos
    const alertas: Array<{ tipo: 'CRITICO' | 'ATENCAO' | 'INFO'; mensagem: string; acao?: string }> = [];

    if (saldoCaixa < 0) {
      alertas.push({
        tipo: 'CRITICO',
        mensagem: `Saldo de caixa negativo: ${saldoCaixa.toLocaleString('pt-AO', { style: 'currency', currency: 'AOA' })}`,
        acao: 'Verificar contas a receber'
      });
    }
    if (saldoCaixa > 0 && saldoCaixa < despesasMesTotal) {
      alertas.push({
        tipo: 'ATENCAO',
        mensagem: 'Saldo insuficiente para cobrir despesas do mês',
        acao: 'Acelerar cobranças'
      });
    }
    if (totalEmDivida > faturamentoMes * 0.5 && faturamentoMes > 0) {
      alertas.push({
        tipo: 'CRITICO',
        mensagem: `Inadimplência crítica: ${totalEmDivida.toLocaleString('pt-AO', { style: 'currency', currency: 'AOA' })} em atraso`,
        acao: 'Contactar clientes'
      });
    }
    if (margemMes < 5 && faturamentoMes > 0) {
      alertas.push({
        tipo: 'ATENCAO',
        mensagem: `Margem de lucro muito baixa: ${margemMes.toFixed(1)}%`,
        acao: 'Rever custos'
      });
    }
    if (faturasHoje.length > 0) {
      alertas.push({
        tipo: 'INFO',
        mensagem: `${faturasHoje.length} fatura(s) vencem hoje`,
        acao: 'Verificar pagamentos'
      });
    }
    if (assinatura) {
      const diasRestantes = Math.floor((new Date(assinatura.dataFim).getTime() - hoje.getTime()) / (1000 * 60 * 60 * 24));
      if (diasRestantes <= 7 && diasRestantes > 0) {
        alertas.push({
          tipo: 'ATENCAO',
          mensagem: `Assinatura expira em ${diasRestantes} dia(s)`,
          acao: 'Renovar plano'
        });
      } else if (diasRestantes <= 0 && diasRestantes > -7) {
        alertas.push({
          tipo: 'CRITICO',
          mensagem: 'Assinatura em período de graça. Renove imediatamente!',
          acao: 'Renovar plano'
        });
      }
    }
    if (produtosStockBaixo.length > 0) {
      alertas.push({
        tipo: 'ATENCAO',
        mensagem: `${produtosStockBaixo.length} produto(s) com stock baixo`,
        acao: 'Verificar stock'
      });
    }

    // Top clientes em dívida
    const topDividas = faturasVencidas
      .map(f => ({
        cliente: f.cliente.nome,
        valor: Number(f.total) - Number(f.valorPago || 0),
        diasAtraso: Math.floor((hoje.getTime() - new Date(f.dataVencimento!).getTime()) / (1000 * 60 * 60 * 24)),
        faturaId: f.id
      }))
      .sort((a, b) => b.valor - a.valor)
      .slice(0, 5);

    // Movimentos recentes
    const movimentosRecentes = movimentosCaixa.slice(0, 10).map(m => ({
      id: m.id,
      tipo: m.tipo,
      valor: Number(m.valor),
      descricao: m.descricao,
      data: m.data,
      categoria: m.categoria
    }));

    // Comparativo com mês anterior
    const inicioMesAnterior = new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1);
    const fimMesAnterior = new Date(hoje.getFullYear(), hoje.getMonth(), 0);
    const faturasMesAnterior = await prisma.fatura.findMany({
      where: { empresaId, dataEmissao: { gte: inicioMesAnterior, lte: fimMesAnterior }, estado: { not: 'RASCUNHO' } }
    });
    const faturamentoMesAnterior = faturasMesAnterior.reduce((sum, f) => sum + Number(f.total), 0);
    const variacaoFaturamento = faturamentoMesAnterior > 0
      ? ((faturamentoMes - faturamentoMesAnterior) / faturamentoMesAnterior) * 100
      : 0;

    return res.status(200).json({
      resumo: {
        faturamentoMes,
        faturamentoAno,
        despesasMes: despesasMesTotal,
        despesasAno: despesasAnoTotal,
        recebidoMes,
        lucroMes,
        margemMes,
        saldoCaixa,
        totalEmDivida,
        totalVencerHoje,
        variacaoFaturamento
      },
      contadores: {
        funcionarios: funcionariosAtivos,
        clientes: totalClientes,
        produtos: totalProdutos,
        faturasPendentes: faturasVencidas.length,
        faturasHoje: faturasHoje.length,
        produtosStockBaixo: produtosStockBaixo.length
      },
      alertas,
      tendenciaMensal,
      topDividas,
      movimentosRecentes,
      faturasVencidas: faturasVencidas.slice(0, 10).map(f => ({
        id: f.id,
        numero: f.numero,
        cliente: f.cliente.nome,
        valor: Number(f.total),
        valorPago: Number(f.valorPago || 0),
        dataVencimento: f.dataVencimento,
        diasAtraso: Math.floor((hoje.getTime() - new Date(f.dataVencimento!).getTime()) / (1000 * 60 * 60 * 24))
      })),
      produtosStockBaixo: produtosStockBaixo.map(p => ({
        id: p.id,
        nome: p.nome,
        codigo: p.codigo,
        stock: p.stock,
        stockMinimo: p.stockMinimo,
        categoria: p.categoria?.nome
      })),
      assinatura: assinatura ? {
        plano: assinatura.plano,
        dataFim: assinatura.dataFim,
        diasRestantes: Math.floor((new Date(assinatura.dataFim).getTime() - hoje.getTime()) / (1000 * 60 * 60 * 24)),
        estado: assinatura.estado
      } : null,
      consultasIARecentes
    });
  } catch (error: any) {
    console.error('Erro dashboard:', error);
    return res.status(500).json({ error: 'Erro ao carregar dashboard', detalhes: error.message });
  }
}
