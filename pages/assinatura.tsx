import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import {
  CreditCard, Check, Crown, Zap, Shield, Clock,
  AlertTriangle, RefreshCw, ArrowLeft, CheckCircle2
} from 'lucide-react';
import { formatarKwanza, formatarData } from '@/lib/utils';

interface Plano {
  duracao: number;
  label: string;
  preco: number;
  desconto: string;
  economia: number;
}

interface AssinaturaData {
  assinaturaAtual: any;
  estado: string;
  diasRestantes: number;
  bloqueado: boolean;
  gracePeriod: boolean;
  preco: number;
  planos: Plano[];
  historico: any[];
}

export default function Assinatura() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [data, setData] = useState<AssinaturaData | null>(null);
  const [loading, setLoading] = useState(true);
  const [subscrevendo, setSubscrevendo] = useState(false);
  const [planoSelecionado, setPlanoSelecionado] = useState<number | null>(null);
  const [metodoPagamento, setMetodoPagamento] = useState('TRANSFERENCIA');
  const [referencia, setReferencia] = useState('');
  const [sucesso, setSucesso] = useState('');

  useEffect(() => {
    if (status === 'unauthenticated') router.push('/login');
    if (status === 'authenticated') carregarDados();
  }, [status]);

  const carregarDados = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/assinatura');
      const json = await res.json();
      setData(json);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const subscrever = async () => {
    if (!planoSelecionado) return;

    setSubscrevendo(true);
    setSucesso('');

    try {
      const res = await fetch('/api/assinatura', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          duracao: planoSelecionado,
          metodoPagamento,
          referencia: referencia || undefined
        })
      });

      const json = await res.json();

      if (json.sucesso) {
        setSucesso(json.mensagem);
        setPlanoSelecionado(null);
        carregarDados();
      } else {
        alert(json.error || 'Erro ao subscrever');
      }
    } catch (e) {
      alert('Erro ao processar subscrição');
    } finally {
      setSubscrevendo(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <RefreshCw className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  if (!data) return null;

  const metodosPagamento = [
    { value: 'TRANSFERENCIA', label: 'Transferência Bancária' },
    { value: 'MULTICAIXA', label: 'Multicaixa' },
    { value: 'DEPOSITO', label: 'Depósito Bancário' },
    { value: 'DINHEIRO', label: 'Dinheiro' },
  ];

  return (
    <>
      <Head>
        <title>Assinatura | KAYANUA SOFT</title>
      </Head>

      <div className="min-h-screen bg-slate-50">
        <div className="max-w-5xl mx-auto px-4 py-8">
          <button
            onClick={() => router.push('/dashboard')}
            className="flex items-center gap-2 text-slate-500 hover:text-slate-700 mb-6 transition"
          >
            <ArrowLeft className="w-4 h-4" />
            Voltar ao Dashboard
          </button>

          <div className="text-center mb-10">
            <div className="w-16 h-16 bg-gradient-to-br from-blue-600 to-blue-800 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg">
              <Crown className="w-8 h-8 text-white" />
            </div>
            <h1 className="text-3xl font-bold text-slate-900">Plano KAYANUA PRO</h1>
            <p className="text-slate-500 mt-2 max-w-lg mx-auto">
              Escolha a duração ideal para o seu negócio. Todos os planos incluem acesso completo a todas as funcionalidades.
            </p>
          </div>

          {/* Status atual */}
          {data.assinaturaAtual && (
            <div className={`mb-8 p-6 rounded-2xl border ${
              data.bloqueado ? 'bg-red-50 border-red-200' :
              data.gracePeriod ? 'bg-amber-50 border-amber-200' :
              'bg-emerald-50 border-emerald-200'
            }`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {data.bloqueado ? <AlertTriangle className="w-6 h-6 text-red-600" /> :
                   data.gracePeriod ? <Clock className="w-6 h-6 text-amber-600" /> :
                   <CheckCircle2 className="w-6 h-6 text-emerald-600" />}
                  <div>
                    <h3 className="font-semibold">
                      {data.bloqueado ? 'Assinatura Expirada' :
                       data.gracePeriod ? 'Período de Graça' :
                       'Assinatura Ativa'}
                    </h3>
                    <p className="text-sm text-slate-600">
                      {data.bloqueado
                        ? 'Renove imediatamente para continuar usando o sistema.'
                        : data.gracePeriod
                        ? `Faltam ${Math.abs(data.diasRestantes)} dias no período de graça.`
                        : `Válida até ${formatarData(data.assinaturaAtual.dataFim)} (${data.diasRestantes} dias restantes)`}
                    </p>
                  </div>
                </div>
                <div className={`px-4 py-2 rounded-lg text-sm font-medium ${
                  data.bloqueado ? 'bg-red-100 text-red-700' :
                  data.gracePeriod ? 'bg-amber-100 text-amber-700' :
                  'bg-emerald-100 text-emerald-700'
                }`}>
                  {data.estado}
                </div>
              </div>
            </div>
          )}

          {sucesso && (
            <div className="mb-6 p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-700 text-center">
              <CheckCircle2 className="w-5 h-5 inline mr-2" />
              {sucesso}
            </div>
          )}

          {/* Planos */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            {data.planos.map((plano) => (
              <div
                key={plano.duracao}
                onClick={() => setPlanoSelecionado(plano.duracao)}
                className={`relative p-6 rounded-2xl border-2 cursor-pointer transition-all ${
                  planoSelecionado === plano.duracao
                    ? 'border-blue-600 bg-blue-50 shadow-lg'
                    : 'border-slate-200 bg-white hover:border-blue-300 hover:shadow-md'
                }`}
              >
                {plano.duracao === 12 && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-1 bg-gradient-to-r from-amber-500 to-orange-500 text-white text-xs font-bold rounded-full">
                    MELHOR VALOR
                  </div>
                )}

                <div className="text-center">
                  <h3 className="text-lg font-bold text-slate-900">{plano.label}</h3>
                  <div className="mt-4 mb-2">
                    <span className="text-3xl font-bold text-slate-900">{formatarKwanza(plano.preco)}</span>
                  </div>
                  <p className="text-sm text-slate-500">{plano.desconto} de desconto</p>

                  {plano.economia > 0 && (
                    <p className="text-xs text-emerald-600 font-medium mt-1">
                      Poupa {formatarKwanza(plano.economia)}
                    </p>
                  )}

                  <div className="mt-4 space-y-2">
                    <div className="flex items-center gap-2 text-sm text-slate-600">
                      <Check className="w-4 h-4 text-emerald-500" />
                      <span>Faturação ilimitada</span>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-slate-600">
                      <Check className="w-4 h-4 text-emerald-500" />
                      <span>Stock e RH completo</span>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-slate-600">
                      <Check className="w-4 h-4 text-emerald-500" />
                      <span>Relatórios e IA</span>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-slate-600">
                      <Check className="w-4 h-4 text-emerald-500" />
                      <span>Suporte prioritário</span>
                    </div>
                  </div>

                  <div className={`mt-4 w-full py-2 rounded-lg text-sm font-medium transition ${
                    planoSelecionado === plano.duracao
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 text-slate-700'
                  }`}>
                    {planoSelecionado === plano.duracao ? 'Selecionado' : 'Selecionar'}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Formulário de pagamento */}
          {planoSelecionado && (
            <div className="bg-white rounded-2xl shadow-sm border p-6 mb-8">
              <h3 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-blue-600" />
                Dados do Pagamento
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">Método de Pagamento</label>
                  <select
                    value={metodoPagamento}
                    onChange={(e) => setMetodoPagamento(e.target.value)}
                    className="w-full px-4 py-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none"
                  >
                    {metodosPagamento.map(m => (
                      <option key={m.value} value={m.value}>{m.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">Referência (opcional)</label>
                  <input
                    type="text"
                    value={referencia}
                    onChange={(e) => setReferencia(e.target.value)}
                    placeholder="Nº de transferência, etc."
                    className="w-full px-4 py-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>
              </div>

              <div className="bg-slate-50 rounded-xl p-4 mb-4">
                <div className="flex justify-between items-center">
                  <span className="text-slate-600">Plano selecionado:</span>
                  <span className="font-semibold">
                    {data.planos.find(p => p.duracao === planoSelecionado)?.label}
                  </span>
                </div>
                <div className="flex justify-between items-center mt-2">
                  <span className="text-slate-600">Total a pagar:</span>
                  <span className="text-xl font-bold text-blue-600">
                    {formatarKwanza(data.planos.find(p => p.duracao === planoSelecionado)?.preco || 0)}
                  </span>
                </div>
              </div>

              <button
                onClick={subscrever}
                disabled={subscrevendo}
                className="w-full py-3 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-xl font-medium hover:from-blue-700 hover:to-blue-800 transition shadow-lg disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {subscrevendo ? (
                  <RefreshCw className="w-5 h-5 animate-spin" />
                ) : (
                  <>
                    <Zap className="w-5 h-5" />
                    Confirmar Pagamento
                  </>
                )}
              </button>
            </div>
          )}

          {/* Histórico */}
          {data.historico && data.historico.length > 0 && (
            <div className="bg-white rounded-2xl shadow-sm border p-6">
              <h3 className="text-lg font-semibold text-slate-900 mb-4">Histórico de Assinaturas</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200">
                      <th className="text-left py-3 px-3 text-slate-500 font-medium">Plano</th>
                      <th className="text-left py-3 px-3 text-slate-500 font-medium">Início</th>
                      <th className="text-left py-3 px-3 text-slate-500 font-medium">Fim</th>
                      <th className="text-right py-3 px-3 text-slate-500 font-medium">Valor</th>
                      <th className="text-center py-3 px-3 text-slate-500 font-medium">Estado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.historico.map((h: any, i: number) => (
                      <tr key={i} className="border-b border-slate-100">
                        <td className="py-3 px-3">{h.plano} ({h.duracaoMeses}m)</td>
                        <td className="py-3 px-3">{formatarData(h.dataInicio)}</td>
                        <td className="py-3 px-3">{formatarData(h.dataFim)}</td>
                        <td className="py-3 px-3 text-right">{formatarKwanza(Number(h.preco))}</td>
                        <td className="py-3 px-3 text-center">
                          <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${
                            h.estado === 'ATIVA' ? 'bg-emerald-100 text-emerald-700' :
                            h.estado === 'CANCELADA' ? 'bg-red-100 text-red-700' :
                            'bg-slate-100 text-slate-700'
                          }`}>
                            {h.estado}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Segurança */}
          <div className="mt-8 text-center">
            <div className="inline-flex items-center gap-2 text-sm text-slate-500">
              <Shield className="w-4 h-4" />
              Pagamento seguro e encriptado. Cancelamento a qualquer momento.
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
