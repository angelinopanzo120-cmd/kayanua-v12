import { NextApiRequest, NextApiResponse } from 'next';
import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '../auth/[...nextauth]';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await getServerSession(req, res, authOptions);
  if (!session) return res.status(401).json({ error: 'Não autorizado' });

  const { empresaId } = session.user as any;
  if (!empresaId) return res.status(400).json({ error: 'Empresa não identificada' });

  if (req.method === 'POST') {
    const { pergunta, tipo } = req.body;

    try {
      // Buscar dados reais do banco em paralelo
      const [
        faturas,
        despesas,
        pagamentos,
        funcionarios,
        clientes,
        produtos,
        movimentosCaixa
      ] = await Promise.all([
        prisma.fatura.findMany({
          where: { empresaId, estado: { not: 'RASCUNHO' } },
          include: { cliente: true, itens: true }
        }),
        prisma.despesa.findMany({
          where: { empresaId },
          include: { categoria: true }
        }),
        prisma.pagamento.findMany({
          where: { empresaId },
          include: { fatura: true }
        }),
        prisma.funcionario.findMany({
          where: { empresaId, ativo: true }
        }),
        prisma.cliente.findMany({
          where: { empresaId }
        }),
        prisma.produto.findMany({
          where: { empresaId }
        }),
        prisma.movimentoCaixa.findMany({
          where: { empresaId },
          orderBy: { data: 'desc' },
          take: 100
        })
      ]);

      // Cálculos reais
      const totalFaturado = faturas.reduce((sum, f) => sum + Number(f.total), 0);
      const totalPago = pagamentos.reduce((sum, p) => sum + Number(p.valor), 0);
      const totalDespesas = despesas.reduce((sum, d) => sum + Number(d.valor), 0);
      const totalEmDivida = faturas
        .filter(f => f.estado === 'PENDENTE' || f.estado === 'VENCIDA')
        .reduce((sum, f) => sum + Number(f.total) - Number(f.valorPago || 0), 0);

      const saldoCaixa = movimentosCaixa.reduce((saldo, m) => {
        return m.tipo === 'ENTRADA' ? saldo + Number(m.valor) : saldo - Number(m.valor);
      }, 0);

      const lucro = totalPago - totalDespesas;
      const margem = totalFaturado > 0 ? (lucro / totalFaturado) * 100 : 0;

      // Clientes em dívida
      const clientesDivida = faturas
        .filter(f => (f.estado === 'PENDENTE' || f.estado === 'VENCIDA') && Number(f.valorPago || 0) < Number(f.total))
        .map(f => ({
          cliente: f.cliente.nome,
          valor: Number(f.total) - Number(f.valorPago || 0),
          vencimento: f.dataVencimento,
          diasAtraso: f.dataVencimento
            ? Math.max(0, Math.floor((new Date().getTime() - new Date(f.dataVencimento).getTime()) / (1000 * 60 * 60 * 24)))
            : 0
        }))
        .sort((a, b) => b.valor - a.valor)
        .slice(0, 10);

      // Tendência de despesas (últimos 6 meses)
      const hoje = new Date();
      const tendenciaDespesas = [];
      for (let i = 5; i >= 0; i--) {
        const mes = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1);
        const mesFim = new Date(hoje.getFullYear(), hoje.getMonth() - i + 1, 0);
        const valorMes = despesas
          .filter(d => {
            const data = new Date(d.data);
            return data >= mes && data <= mesFim;
          })
          .reduce((sum, d) => sum + Number(d.valor), 0);
        tendenciaDespesas.push({
          mes: mes.toLocaleString('pt-AO', { month: 'short', year: '2-digit' }),
          valor: valorMes
        });
      }

      // Análise de categoria de despesas
      const despesasPorCategoria = despesas.reduce((acc, d) => {
        const cat = d.categoria?.nome || 'Sem categoria';
        acc[cat] = (acc[cat] || 0) + Number(d.valor);
        return acc;
      }, {} as Record<string, number>);

      // Gerar resposta baseada na pergunta
      let resposta = '';
      const alertas: string[] = [];
      const recomendacoes: string[] = [];

      // Alertas críticos automáticos
      if (saldoCaixa < 0) alertas.push(`🚨 SALDO NEGATIVO: O caixa está negativo em ${saldoCaixa.toLocaleString('pt-AO', { style: 'currency', currency: 'AOA' })}. Ação urgente necessária.`);
      if (totalEmDivida > totalFaturado * 0.3) alertas.push(`⚠️ INADIMPLÊNCIA ALTA: ${(totalEmDivida / totalFaturado * 100).toFixed(1)}% do faturamento está pendente.`);
      if (margem < 10) alertas.push(`⚠️ MARGEM BAIXA: Margem de lucro está em ${margem.toFixed(1)}%. Reveja custos ou preços.`);
      if (clientesDivida.some(c => c.diasAtraso > 30)) alertas.push(`⚠️ CLIENTES EM ATRASO: ${clientesDivida.filter(c => c.diasAtraso > 30).length} clientes com mais de 30 dias de atraso.`);

      // Recomendações
      if (saldoCaixa < totalDespesas) recomendacoes.push('Priorize a cobrança de clientes em dívida para normalizar o caixa.');
      const maiorCat = Object.entries(despesasPorCategoria).sort((a, b) => b[1] - a[1])[0];
      if (maiorCat && maiorCat[1] > totalDespesas * 0.4) {
        recomendacoes.push(`A categoria "${maiorCat[0]}" representa mais de 40% das despesas. Avalie oportunidades de redução.`);
      }
      if (funcionarios.length > 0 && totalDespesas > totalPago * 0.6) recomendacoes.push('A folha salarial e despesas operacionais consomem mais de 60% da receita. Considere otimizar processos.');

      if (tipo === 'dashboard' || (pergunta && pergunta.toLowerCase().includes('dashboard'))) {
        resposta = `## Resumo Executivo - ${new Date().toLocaleDateString('pt-AO')}

**💰 Fluxo de Caixa:** ${saldoCaixa.toLocaleString('pt-AO', { style: 'currency', currency: 'AOA' })}
**📈 Faturamento Total:** ${totalFaturado.toLocaleString('pt-AO', { style: 'currency', currency: 'AOA' })}
**💸 Total Recebido:** ${totalPago.toLocaleString('pt-AO', { style: 'currency', currency: 'AOA' })}
**📉 Total em Dívida:** ${totalEmDivida.toLocaleString('pt-AO', { style: 'currency', currency: 'AOA' })}
**📊 Margem de Lucro:** ${margem.toFixed(1)}%

**👥 Equipe:** ${funcionarios.length} funcionários ativos
**📦 Produtos:** ${produtos.length} produtos cadastrados
**👤 Clientes:** ${clientes.length} clientes

${alertas.length > 0 ? '\n### 🚨 Alertas Críticos:\n' + alertas.join('\n') : ''}
${recomendacoes.length > 0 ? '\n### 💡 Recomendações:\n' + recomendacoes.map(r => '- ' + r).join('\n') : ''}`;
      } else if (pergunta && (pergunta.toLowerCase().includes('cliente') || pergunta.toLowerCase().includes('divida'))) {
        resposta = `## Análise de Clientes em Dívida

Total em dívida: **${totalEmDivida.toLocaleString('pt-AO', { style: 'currency', currency: 'AOA' })}**

| Cliente | Valor | Dias em Atraso | Status |
|---------|-------|----------------|--------|
${clientesDivida.map(c => `| ${c.cliente} | ${c.valor.toLocaleString('pt-AO', { style: 'currency', currency: 'AOA' })} | ${c.diasAtraso} dias | ${c.diasAtraso > 30 ? '🔴 Crítico' : c.diasAtraso > 15 ? '🟠 Atenção' : '🟡 Pendente'} |`).join('\n')}

**Próximas ações sugeridas:**
${clientesDivida.slice(0, 3).map((c, i) => `${i + 1}. Contactar ${c.cliente} - ${c.valor.toLocaleString('pt-AO', { style: 'currency', currency: 'AOA' })} (${c.diasAtraso} dias)`).join('\n')}`;
      } else if (pergunta && (pergunta.toLowerCase().includes('despesa') || pergunta.toLowerCase().includes('tendencia'))) {
        resposta = `## Análise de Despesas

**Total de Despesas:** ${totalDespesas.toLocaleString('pt-AO', { style: 'currency', currency: 'AOA' })}

**Tendência (Últimos 6 meses):**
${tendenciaDespesas.map(t => `- ${t.mes}: ${t.valor.toLocaleString('pt-AO', { style: 'currency', currency: 'AOA' })}`).join('\n')}

**Por Categoria:**
${Object.entries(despesasPorCategoria)
  .sort((a, b) => b[1] - a[1])
  .map(([cat, val]) => `- ${cat}: ${val.toLocaleString('pt-AO', { style: 'currency', currency: 'AOA' })} (${(val / totalDespesas * 100).toFixed(1)}%)`)
  .join('\n')}

${tendenciaDespesas[5] && tendenciaDespesas[0] && tendenciaDespesas[5].valor > tendenciaDespesas[0].valor * 1.2 ? '⚠️ **Alerta:** Despesas aumentaram mais de 20% no último semestre.' : ''}`;
      } else {
        resposta = `## Análise Geral da Empresa

**Situação Financeira:**
- Faturamento: ${totalFaturado.toLocaleString('pt-AO', { style: 'currency', currency: 'AOA' })}
- Receitas Recebidas: ${totalPago.toLocaleString('pt-AO', { style: 'currency', currency: 'AOA' })}
- Despesas: ${totalDespesas.toLocaleString('pt-AO', { style: 'currency', currency: 'AOA' })}
- Lucro/Prejuízo: ${lucro.toLocaleString('pt-AO', { style: 'currency', currency: 'AOA' })} (${margem.toFixed(1)}% margem)
- Saldo Caixa: ${saldoCaixa.toLocaleString('pt-AO', { style: 'currency', currency: 'AOA' })}

${alertas.length > 0 ? '\n**Alertas:**\n' + alertas.join('\n') : '\n✅ Sem alertas críticos no momento.'}

**Recomendações:**
${recomendacoes.length > 0 ? recomendacoes.map(r => '- ' + r).join('\n') : '- Continue monitorando os indicadores.'}`;
      }

      // Salvar consulta no histórico
      await prisma.consultaIA.create({
        data: {
          empresaId,
          pergunta: pergunta || tipo || 'Análise automática',
          resposta,
          tipo: tipo || 'ANALISE',
          alertas: JSON.stringify(alertas),
          metricas: JSON.stringify({
            saldoCaixa,
            totalFaturado,
            totalPago,
            totalDespesas,
            totalEmDivida,
            margem,
            lucro
          })
        }
      });

      return res.status(200).json({
        resposta,
        alertas,
        recomendacoes,
        metricas: {
          saldoCaixa,
          totalFaturado,
          totalPago,
          totalDespesas,
          totalEmDivida,
          margem,
          lucro
        },
        dadosBrutos: {
          clientesDivida,
          tendenciaDespesas,
          despesasPorCategoria
        }
      });
    } catch (error: any) {
      console.error('Erro IA:', error);
      return res.status(500).json({ error: 'Erro ao processar análise', detalhes: error.message });
    }
  }

  if (req.method === 'GET') {
    try {
      const historico = await prisma.consultaIA.findMany({
        where: { empresaId },
        orderBy: { createdAt: 'desc' },
        take: 50
      });
      return res.status(200).json(historico);
    } catch (error) {
      return res.status(500).json({ error: 'Erro ao buscar histórico' });
    }
  }

  return res.status(405).json({ error: 'Método não permitido' });
}
