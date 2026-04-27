import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import {
  TrendingUp, TrendingDown, AlertTriangle, Users,
  Package, FileText, DollarSign, CreditCard,
  ArrowUpRight, ArrowDownRight, Bell, RefreshCw,
  Wallet, Calendar, Building2, ShoppingCart,
  AlertCircle, CheckCircle, Clock, BarChart3,
  BrainCircuit, FileSpreadsheet, Printer, Download
} from 'lucide-react';
import { formatarKwanza, formatarData } from '@/lib/utils';
import type { DashboardData, DashboardAlerta } from '@/types';

export default function Dashboard() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [iaResposta, setIaResposta] = useState('');
  const [iaLoading, setIaLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'visao-geral' | 'alertas' | 'ia'>('visao-geral');

  useEffect(() => {
    if (status === 'unauthenticated') router.push('/login');
    if (status === 'authenticated') carregarDados();
  }, [status]);

  const carregarDados = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/dashboard');
      if (!res.ok) throw new Error('Erro ao carregar dashboard');
      const json = await res.json();
      setData(json);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const consultarIA = async () => {
    setIaLoading(true);
    try {
      const res = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tipo: 'dashboard' })
      });
      const json = await res.json();
      setIaResposta(json.resposta);
      setActiveTab('ia');
    } catch (e) {
      setIaResposta('Erro ao consultar IA. Tente novamente.');
    } finally {
      setIaLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-center">
          <RefreshCw className="w-12 h-12 animate-spin text-blue-600 mx-auto mb-4" />
          <p className="text-slate-600 text-lg font-medium">A carregar centro de decisão...</p>
          <p className="text-slate-400 text-sm mt-2">A analisar dados em tempo real</p>
        </div>
      </div>
    );
  }

  if (!data) return null;

  const { resumo, contadores, alertas, tendenciaMensal, topDividas, movimentosRecentes, faturasVencidas, assinatura, produtosStockBaixo, consultasIARecentes } = data;

  const alertasCriticos = alertas.filter(a => a.tipo === 'CRITICO');
  const alertasAtencao = alertas.filter(a => a.tipo === 'ATENCAO');
  const alertasInfo = alertas.filter(a => a.tipo === 'INFO');

  return (
    <>
      <Head>
        <title>Dashboard | KAYANUA SOFT</title>
      </Head>

      <div className="min-h-screen bg-slate-50">
        {/* Header */}
        <header className="bg-white border-b sticky top-0 z-30">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between items-center h-16">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-gradient-to-br from-blue-600 to-blue-800 rounded-xl flex items-center justify-center shadow-lg">
                  <BarChart3 className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h1 className="text-xl font-bold text-slate-900">Centro de Decisão</h1>
                  <p className="text-xs text-slate-500">Visão completa em tempo real</p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                {assinatura && assinatura.diasRestantes <= 14 && (
                  <button
                    onClick={() => router.push('/assinatura')}
                    className={`px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 transition ${
                      assinatura.diasRestantes <= 3
                        ? 'bg-red-100 text-red-700 hover:bg-red-200 animate-pulse'
                        : 'bg-amber-100 text-amber-700 hover:bg-amber-200'
                    }`}
                  >
                    <AlertCircle className="w-4 h-4" />
                    {assinatura.diasRestantes <= 0
                      ? 'Assinatura expirada!'
                      : `Expira em ${assinatura.diasRestantes} dia(s)`}
                  </button>
                )}

                <button
                  onClick={consultarIA}
                  disabled={iaLoading}
                  className="px-4 py-2 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-lg text-sm font-medium hover:from-blue-700 hover:to-blue-800 transition shadow-md flex items-center gap-2 disabled:opacity-50"
                >
                  {iaLoading ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <BrainCircuit className="w-4 h-4" />
                  )}
                  Análise IA
                </button>

                <button
                  onClick={carregarDados}
                  className="p-2 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition"
                  title="Actualizar"
                >
                  <RefreshCw className="w-5 h-5 text-slate-600" />
                </button>
              </div>
            </div>
          </div>
        </header>

        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {/* Tabs */}
          <div className="flex gap-1 bg-white p-1 rounded-xl border mb-6 w-fit">
            {[
              { id: 'visao-geral', label: 'Visão Geral', icon: BarChart3 },
              { id: 'alertas', label: `Alertas (${alertas.length})`, icon: AlertTriangle },
              { id: 'ia', label: 'IA', icon: BrainCircuit },
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition ${
                  activeTab === tab.id
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <tab.icon className="w-4 h-4" />
                {tab.label}
              </button>
            ))}
          </div>

          {/* TAB: VISÃO GERAL */}
          {activeTab === 'visao-geral' && (
            <>
              {/* KPIs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                <KpiCard
                  titulo="Faturamento (Mês)"
                  valor={formatarKwanza(resumo.faturamentoMes)}
                  icone={<TrendingUp className="w-5 h-5 text-emerald-600" />}
                  tendencia={resumo.variacaoFaturamento}
                  subtitulo={`Ano: ${formatarKwanza(resumo.faturamentoAno)}`}
                  cor="emerald"
                />
                <KpiCard
                  titulo="Despesas (Mês)"
                  valor={formatarKwanza(resumo.despesasMes)}
                  icone={<TrendingDown className="w-5 h-5 text-red-600" />}
                  tendencia={null}
                  subtitulo={`Ano: ${formatarKwanza(resumo.despesasAno)}`}
                  cor="red"
                />
                <KpiCard
                  titulo="Lucro (Mês)"
                  valor={formatarKwanza(resumo.lucroMes)}
                  icone={<DollarSign className="w-5 h-5 text-blue-600" />}
                  tendencia={resumo.lucroMes >= 0 ? resumo.variacaoFaturamento : null}
                  subtitulo={`Margem: ${resumo.margemMes.toFixed(1)}%`}
                  cor={resumo.lucroMes >= 0 ? 'blue' : 'red'}
                />
                <KpiCard
                  titulo="Saldo Caixa"
                  valor={formatarKwanza(resumo.saldoCaixa)}
                  icone={<Wallet className="w-5 h-5 text-purple-600" />}
                  tendencia={null}
                  subtitulo={`Em dívida: ${formatarKwanza(resumo.totalEmDivida)}`}
                  cor={resumo.saldoCaixa >= 0 ? 'purple' : 'red'}
                />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
                {/* Gráfico de Tendência */}
                <div className="lg:col-span-2 bg-white rounded-2xl shadow-sm border p-6">
                  <div className="flex justify-between items-center mb-4">
                    <h3 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                      <BarChart3 className="w-5 h-5 text-blue-600" />
                      Tendência Financeira (6 meses)
                    </h3>
                    <div className="flex gap-4 text-sm">
                      <span className="flex items-center gap-2">
                        <div className="w-3 h-3 bg-emerald-500 rounded-sm" /> Faturamento
                      </span>
                      <span className="flex items-center gap-2">
                        <div className="w-3 h-3 bg-red-400 rounded-sm" /> Despesas
                      </span>
                      <span className="flex items-center gap-2">
                        <div className="w-3 h-3 bg-blue-500 rounded-sm" /> Lucro
                      </span>
                    </div>
                  </div>

                  <div className="h-64 flex items-end gap-3">
                    {tendenciaMensal.map((t, i) => {
                      const max = Math.max(...tendenciaMensal.map(x => Math.max(x.faturamento, x.despesas, Math.abs(x.lucro)))) || 1;
                      return (
                        <div key={i} className="flex-1 flex flex-col items-center gap-1">
                          <div className="w-full flex gap-0.5 items-end h-52">
                            <div
                              className="flex-1 bg-emerald-500 rounded-t-sm transition-all hover:bg-emerald-600"
                              style={{ height: `${Math.max(4, (t.faturamento / max) * 100)}%` }}
                              title={`Faturamento: ${formatarKwanza(t.faturamento)}`}
                            />
                            <div
                              className="flex-1 bg-red-400 rounded-t-sm transition-all hover:bg-red-500"
                              style={{ height: `${Math.max(4, (t.despesas / max) * 100)}%` }}
                              title={`Despesas: ${formatarKwanza(t.despesas)}`}
                            />
                            <div
                              className={`flex-1 rounded-t-sm transition-all ${t.lucro >= 0 ? 'bg-blue-500 hover:bg-blue-600' : 'bg-orange-400 hover:bg-orange-500'}`}
                              style={{ height: `${Math.max(4, (Math.abs(t.lucro) / max) * 100)}%` }}
                              title={`Lucro: ${formatarKwanza(t.lucro)}`}
                            />
                          </div>
                          <span className="text-xs text-slate-500 font-medium mt-1">{t.mes}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Contadores */}
                <div className="bg-white rounded-2xl shadow-sm border p-6">
                  <h3 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2">
                    <Building2 className="w-5 h-5 text-blue-600" />
                    Resumo Operacional
                  </h3>
                  <div className="space-y-3">
                    <ContadorItem
                      icone={<Users className="w-5 h-5 text-blue-600" />}
                      label="Funcionários Ativos"
                      valor={contadores.funcionarios}
                      link="/rh/funcionarios"
                    />
                    <ContadorItem
                      icone={<FileText className="w-5 h-5 text-emerald-600" />}
                      label="Clientes"
                      valor={contadores.clientes}
                      link="/clientes"
                    />
                    <ContadorItem
                      icone={<Package className="w-5 h-5 text-purple-600" />}
                      label="Produtos"
                      valor={contadores.produtos}
                      link="/stock/produtos"
                    />
                    <ContadorItem
                      icone={<AlertTriangle className="w-5 h-5 text-red-600" />}
                      label="Faturas Vencidas"
                      valor={contadores.faturasPendentes}
                      link="/faturacao"
                      destaque={contadores.faturasPendentes > 0}
                    />
                    <ContadorItem
                      icone={<Bell className="w-5 h-5 text-amber-600" />}
                      label="Vencem Hoje"
                      valor={contadores.faturasHoje}
                      link="/faturacao"
                      destaque={contadores.faturasHoje > 0}
                    />
                    <ContadorItem
                      icone={<ShoppingCart className="w-5 h-5 text-orange-600" />}
                      label="Stock Baixo"
                      valor={contadores.produtosStockBaixo || 0}
                      link="/stock/produtos"
                      destaque={(contadores.produtosStockBaixo || 0) > 0}
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
                {/* Top Dívidas */}
                <div className="bg-white rounded-2xl shadow-sm border p-6">
                  <div className="flex justify-between items-center mb-4">
                    <h3 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                      <AlertTriangle className="w-5 h-5 text-red-500" />
                      Top 5 Clientes em Dívida
                    </h3>
                    <button
                      onClick={() => router.push('/clientes')}
                      className="text-sm text-blue-600 hover:text-blue-700 font-medium"
                    >
                      Ver todos →
                    </button>
                  </div>
                  <div className="space-y-2">
                    {topDividas.length === 0 ? (
                      <div className="text-center py-8">
                        <CheckCircle className="w-12 h-12 text-emerald-400 mx-auto mb-2" />
                        <p className="text-slate-400">Sem dívidas pendentes</p>
                      </div>
                    ) : (
                      topDividas.map((d, i) => (
                        <div key={i} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg hover:bg-slate-100 transition">
                          <div className="flex items-center gap-3">
                            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${
                              d.diasAtraso > 30 ? 'bg-red-100 text-red-700' :
                              d.diasAtraso > 15 ? 'bg-amber-100 text-amber-700' :
                              'bg-yellow-100 text-yellow-700'
                            }`}>
                              {i + 1}
                            </div>
                            <div>
                              <p className="font-medium text-slate-900 text-sm">{d.cliente}</p>
                              <p className="text-xs text-slate-500">{d.diasAtraso} dias em atraso</p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="font-bold text-red-600">{formatarKwanza(d.valor)}</p>
                            <button
                              onClick={() => router.push(`/faturacao/${d.faturaId}`)}
                              className="text-xs text-blue-600 hover:underline"
                            >
                              Ver fatura
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Movimentos Recentes */}
                <div className="bg-white rounded-2xl shadow-sm border p-6">
                  <h3 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2">
                    <Clock className="w-5 h-5 text-blue-600" />
                    Movimentos Recentes
                  </h3>
                  <div className="space-y-2 max-h-80 overflow-y-auto">
                    {movimentosRecentes.length === 0 ? (
                      <p className="text-slate-400 text-center py-8">Sem movimentos recentes</p>
                    ) : (
                      movimentosRecentes.map((m) => (
                        <div key={m.id} className="flex items-center justify-between p-3 hover:bg-slate-50 rounded-lg transition">
                          <div className="flex items-center gap-3">
                            <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${
                              m.tipo === 'ENTRADA' ? 'bg-emerald-100 text-emerald-600' : 'bg-red-100 text-red-600'
                            }`}>
                              {m.tipo === 'ENTRADA' ? <ArrowUpRight className="w-4 h-4" /> : <ArrowDownRight className="w-4 h-4" />}
                            </div>
                            <div>
                              <p className="font-medium text-slate-900 text-sm">{m.descricao}</p>
                              <p className="text-xs text-slate-500">{m.categoria}</p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className={`font-bold text-sm ${m.tipo === 'ENTRADA' ? 'text-emerald-600' : 'text-red-600'}`}>
                              {m.tipo === 'ENTRADA' ? '+' : '-'}{formatarKwanza(m.valor)}
                            </p>
                            <p className="text-xs text-slate-400">
                              {formatarData(m.data)}
                            </p>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>

              {/* Faturas Vencidas */}
              {faturasVencidas.length > 0 && (
                <div className="bg-white rounded-2xl shadow-sm border p-6 mb-6">
                  <h3 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2">
                    <AlertCircle className="w-5 h-5 text-red-500" />
                    Faturas Vencidas — Ação Necessária
                  </h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-slate-200">
                          <th className="text-left py-3 px-3 text-slate-500 font-medium">Nº</th>
                          <th className="text-left py-3 px-3 text-slate-500 font-medium">Cliente</th>
                          <th className="text-right py-3 px-3 text-slate-500 font-medium">Valor</th>
                          <th className="text-right py-3 px-3 text-slate-500 font-medium">Pago</th>
                          <th className="text-center py-3 px-3 text-slate-500 font-medium">Dias</th>
                          <th className="text-center py-3 px-3 text-slate-500 font-medium">Ação</th>
                        </tr>
                      </thead>
                      <tbody>
                        {faturasVencidas.map((f) => (
                          <tr key={f.id} className="border-b border-slate-100 hover:bg-slate-50 transition">
                            <td className="py-3 px-3 font-mono text-slate-600">{f.numero}</td>
                            <td className="py-3 px-3 font-medium text-slate-900">{f.cliente}</td>
                            <td className="py-3 px-3 text-right font-medium">{formatarKwanza(f.valor)}</td>
                            <td className="py-3 px-3 text-right text-emerald-600">{formatarKwanza(f.valorPago)}</td>
                            <td className="py-3 px-3 text-center">
                              <span className={`inline-flex px-2.5 py-1 rounded-full text-xs font-semibold ${
                                f.diasAtraso > 30 ? 'bg-red-100 text-red-700' :
                                f.diasAtraso > 15 ? 'bg-amber-100 text-amber-700' :
                                'bg-yellow-100 text-yellow-700'
                              }`}>
                                {f.diasAtraso}d
                              </span>
                            </td>
                            <td className="py-3 px-3 text-center">
                              <button
                                onClick={() => router.push(`/faturacao/${f.id}/pagamento`)}
                                className="px-3 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-medium hover:bg-blue-700 transition"
                              >
                                Registrar Pagamento
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Produtos Stock Baixo */}
              {produtosStockBaixo && produtosStockBaixo.length > 0 && (
                <div className="bg-white rounded-2xl shadow-sm border p-6 mb-6">
                  <h3 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2">
                    <Package className="w-5 h-5 text-orange-500" />
                    Produtos com Stock Baixo
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {produtosStockBaixo.map(p => (
                      <div key={p.id} className="flex items-center justify-between p-3 bg-orange-50 border border-orange-100 rounded-lg">
                        <div>
                          <p className="font-medium text-slate-900 text-sm">{p.nome}</p>
                          <p className="text-xs text-slate-500">{p.codigo} | {p.categoria}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-lg font-bold text-orange-600">{p.stock}</p>
                          <p className="text-xs text-slate-500">mín: {p.stockMinimo}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {/* TAB: ALERTAS */}
          {activeTab === 'alertas' && (
            <div className="space-y-4">
              {alertas.length === 0 ? (
                <div className="bg-white rounded-2xl shadow-sm border p-12 text-center">
                  <CheckCircle className="w-16 h-16 text-emerald-400 mx-auto mb-4" />
                  <h3 className="text-xl font-semibold text-slate-900 mb-2">Tudo em ordem!</h3>
                  <p className="text-slate-500">Não há alertas críticos no momento.</p>
                </div>
              ) : (
                <>
                  {alertasCriticos.length > 0 && (
                    <div className="space-y-3">
                      <h3 className="text-lg font-semibold text-red-700 flex items-center gap-2">
                        <AlertCircle className="w-5 h-5" />
                        Críticos ({alertasCriticos.length})
                      </h3>
                      {alertasCriticos.map((alerta, i) => (
                        <AlertaCard key={`crit-${i}`} alerta={alerta} />
                      ))}
                    </div>
                  )}
                  {alertasAtencao.length > 0 && (
                    <div className="space-y-3 mt-6">
                      <h3 className="text-lg font-semibold text-amber-700 flex items-center gap-2">
                        <AlertTriangle className="w-5 h-5" />
                        Atenção ({alertasAtencao.length})
                      </h3>
                      {alertasAtencao.map((alerta, i) => (
                        <AlertaCard key={`atencao-${i}`} alerta={alerta} />
                      ))}
                    </div>
                  )}
                  {alertasInfo.length > 0 && (
                    <div className="space-y-3 mt-6">
                      <h3 className="text-lg font-semibold text-blue-700 flex items-center gap-2">
                        <Bell className="w-5 h-5" />
                        Informação ({alertasInfo.length})
                      </h3>
                      {alertasInfo.map((alerta, i) => (
                        <AlertaCard key={`info-${i}`} alerta={alerta} />
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* TAB: IA */}
          {activeTab === 'ia' && (
            <div className="space-y-6">
              {/* Input de consulta */}
              <div className="bg-white rounded-2xl shadow-sm border p-6">
                <h3 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2">
                  <BrainCircuit className="w-5 h-5 text-blue-600" />
                  Consultar Assistente Inteligente
                </h3>
                <div className="flex gap-3">
                  <input
                    type="text"
                    placeholder="Ex: Análise de clientes em dívida, tendência de despesas, fluxo de caixa..."
                    className="flex-1 px-4 py-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        consultarIA();
                      }
                    }}
                  />
                  <button
                    onClick={consultarIA}
                    disabled={iaLoading}
                    className="px-6 py-3 bg-blue-600 text-white rounded-xl font-medium hover:bg-blue-700 transition disabled:opacity-50 flex items-center gap-2"
                  >
                    {iaLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <BrainCircuit className="w-4 h-4" />}
                    Analisar
                  </button>
                </div>
              </div>

              {/* Resposta IA */}
              {iaResposta && (
                <div className="bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 rounded-2xl shadow-lg p-8 text-white">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="w-10 h-10 bg-blue-500 rounded-xl flex items-center justify-center">
                      <BrainCircuit className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-lg">Análise Inteligente KAYANUA</h3>
                      <p className="text-blue-300 text-sm">Baseada em dados reais do seu negócio</p>
                    </div>
                  </div>
                  <div className="prose prose-invert max-w-none">
                    <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-slate-200">
                      {iaResposta}
                    </pre>
                  </div>
                  <div className="mt-6 pt-4 border-t border-white/10 flex gap-3">
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(iaResposta);
                      }}
                      className="px-4 py-2 bg-white/10 rounded-lg text-sm hover:bg-white/20 transition flex items-center gap-2"
                    >
                      <FileSpreadsheet className="w-4 h-4" />
                      Copiar
                    </button>
                    <button
                      onClick={() => window.print()}
                      className="px-4 py-2 bg-white/10 rounded-lg text-sm hover:bg-white/20 transition flex items-center gap-2"
                    >
                      <Printer className="w-4 h-4" />
                      Imprimir
                    </button>
                  </div>
                </div>
              )}

              {/* Histórico de consultas */}
              {consultasIARecentes && consultasIARecentes.length > 0 && (
                <div className="bg-white rounded-2xl shadow-sm border p-6">
                  <h3 className="text-lg font-semibold text-slate-900 mb-4">Consultas Recentes</h3>
                  <div className="space-y-3">
                    {consultasIARecentes.map((consulta, i) => (
                      <div key={i} className="p-4 bg-slate-50 rounded-xl">
                        <p className="font-medium text-slate-900 text-sm mb-1">{consulta.pergunta}</p>
                        <p className="text-xs text-slate-500">{formatarData(consulta.createdAt)}</p>
                        <p className="text-sm text-slate-600 mt-2 line-clamp-2">{consulta.resposta}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </main>
      </div>
    </>
  );
}

function KpiCard({ titulo, valor, icone, tendencia, subtitulo, cor }: {
  titulo: string;
  valor: string;
  icone: React.ReactNode;
  tendencia: number | null;
  subtitulo: string;
  cor: string;
}) {
  const cores: Record<string, string> = {
    emerald: 'bg-emerald-50 text-emerald-600',
    red: 'bg-red-50 text-red-600',
    blue: 'bg-blue-50 text-blue-600',
    purple: 'bg-purple-50 text-purple-600',
    orange: 'bg-orange-50 text-orange-600',
  };

  return (
    <div className="bg-white rounded-2xl shadow-sm border p-5 hover:shadow-md transition group">
      <div className="flex justify-between items-start mb-3">
        <div className={`p-2.5 rounded-xl ${cores[cor] || 'bg-slate-50 text-slate-600'}`}>
          {icone}
        </div>
        {tendencia !== null && (
          <div className={`flex items-center gap-1 text-xs font-medium ${
            tendencia >= 0 ? 'text-emerald-600' : 'text-red-600'
          }`}>
            {tendencia >= 0 ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
            {Math.abs(tendencia).toFixed(1)}%
          </div>
        )}
      </div>
      <p className="text-sm text-slate-500 mb-1">{titulo}</p>
      <p className="text-2xl font-bold text-slate-900 group-hover:text-blue-700 transition">{valor}</p>
      <p className="text-xs text-slate-400 mt-1">{subtitulo}</p>
    </div>
  );
}

function ContadorItem({ icone, label, valor, link, destaque }: {
  icone: React.ReactNode;
  label: string;
  valor: number;
  link: string;
  destaque?: boolean;
}) {
  const router = useRouter();
  return (
    <div
      onClick={() => router.push(link)}
      className={`flex items-center justify-between p-3 rounded-xl cursor-pointer transition ${
        destaque ? 'bg-red-50 hover:bg-red-100 border border-red-100' : 'hover:bg-slate-50 border border-transparent'
      }`}
    >
      <div className="flex items-center gap-3">
        {icone}
        <span className={`text-sm font-medium ${destaque ? 'text-red-700' : 'text-slate-700'}`}>{label}</span>
      </div>
      <span className={`text-lg font-bold ${destaque ? 'text-red-600' : 'text-slate-900'}`}>{valor}</span>
    </div>
  );
}

function AlertaCard({ alerta }: { alerta: DashboardAlerta }) {
  const router = useRouter();
  const cores = {
    CRITICO: 'bg-red-50 border-red-300 text-red-800',
    ATENCAO: 'bg-amber-50 border-amber-300 text-amber-800',
    INFO: 'bg-blue-50 border-blue-300 text-blue-800',
  };

  const icones = {
    CRITICO: <AlertCircle className="w-5 h-5 text-red-500" />,
    ATENCAO: <AlertTriangle className="w-5 h-5 text-amber-500" />,
    INFO: <Bell className="w-5 h-5 text-blue-500" />,
  };

  return (
    <div className={`p-4 rounded-xl border-l-4 flex justify-between items-center ${cores[alerta.tipo]}`}>
      <div className="flex items-center gap-3">
        {icones[alerta.tipo]}
        <div>
          <p className="font-medium">{alerta.mensagem}</p>
        </div>
      </div>
      {alerta.acao && (
        <button
          onClick={() => {
            if (alerta.acao?.includes('cobrança') || alerta.acao?.includes('clientes')) router.push('/clientes');
            else if (alerta.acao?.includes('custo')) router.push('/despesas');
            else if (alerta.acao?.includes('Renovar')) router.push('/assinatura');
            else if (alerta.acao?.includes('stock')) router.push('/stock/produtos');
            else if (alerta.acao?.includes('pagamentos')) router.push('/faturacao');
          }}
          className="text-sm underline font-medium whitespace-nowrap ml-4"
        >
          {alerta.acao} →
        </button>
      )}
    </div>
  );
}
