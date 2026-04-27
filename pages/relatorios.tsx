import { useState } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import {
  FileText, Download, FileSpreadsheet, Calendar,
  Filter, Printer, ArrowLeft, RefreshCw, CheckCircle2,
  BarChart3, Users, Package, CreditCard, Wallet,
  Truck, Building2
} from 'lucide-react';
import { formatarData } from '@/lib/utils';

const TIPOS_RELATORIO = [
  { id: 'FATURACAO', label: 'Faturação', icone: FileText, descricao: 'Faturas emitidas, estados e valores' },
  { id: 'DESPESAS', label: 'Despesas', icone: Wallet, descricao: 'Todas as despesas por período' },
  { id: 'PAGAMENTOS', label: 'Pagamentos', icone: CreditCard, descricao: 'Pagamentos recebidos' },
  { id: 'FUNCIONARIOS', label: 'Funcionários', icone: Users, descricao: 'Quadro de pessoal completo' },
  { id: 'STOCK', label: 'Stock', icone: Package, descricao: 'Inventário de produtos' },
  { id: 'FLUXO_CAIXA', label: 'Fluxo de Caixa', icone: BarChart3, descricao: 'Movimentos de entrada e saída' },
  { id: 'CLIENTES', label: 'Clientes', icone: Building2, descricao: 'Base de clientes e dívidas' },
  { id: 'FORNECEDORES', label: 'Fornecedores', icone: Truck, descricao: 'Fornecedores e despesas' },
];

export default function Relatorios() {
  const { status } = useSession();
  const router = useRouter();
  const [tipoSelecionado, setTipoSelecionado] = useState('');
  const [formato, setFormato] = useState<'PDF' | 'EXCEL'>('PDF');
  const [dataInicio, setDataInicio] = useState('');
  const [dataFim, setDataFim] = useState('');
  const [gerando, setGerando] = useState(false);
  const [sucesso, setSucesso] = useState('');

  const gerarRelatorio = async () => {
    if (!tipoSelecionado) {
      alert('Selecione um tipo de relatório');
      return;
    }

    setGerando(true);
    setSucesso('');

    try {
      const res = await fetch('/api/relatorios/gerar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tipo: tipoSelecionado,
          formato,
          dataInicio: dataInicio || undefined,
          dataFim: dataFim || undefined,
        })
      });

      if (!res.ok) {
        const erro = await res.json();
        throw new Error(erro.error || 'Erro ao gerar relatório');
      }

      // Download do arquivo
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${tipoSelecionado}_${new Date().toISOString().split('T')[0]}.${formato === 'PDF' ? 'pdf' : 'xlsx'}`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      setSucesso(`Relatório ${tipoSelecionado} gerado com sucesso em ${formato}!`);
    } catch (e: any) {
      alert(e.message);
    } finally {
      setGerando(false);
    }
  };

  if (status === 'unauthenticated') {
    router.push('/login');
    return null;
  }

  return (
    <>
      <Head>
        <title>Relatórios | KAYANUA SOFT</title>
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
              <FileText className="w-8 h-8 text-white" />
            </div>
            <h1 className="text-3xl font-bold text-slate-900">Relatórios</h1>
            <p className="text-slate-500 mt-2">
              Gere relatórios detalhados em PDF ou Excel com dados reais do seu negócio.
            </p>
          </div>

          {sucesso && (
            <div className="mb-6 p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-700 text-center flex items-center justify-center gap-2">
              <CheckCircle2 className="w-5 h-5" />
              {sucesso}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Seleção de tipo */}
            <div className="lg:col-span-2">
              <h3 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2">
                <Filter className="w-5 h-5 text-blue-600" />
                Tipo de Relatório
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {TIPOS_RELATORIO.map((tipo) => {
                  const Icone = tipo.icone;
                  return (
                    <button
                      key={tipo.id}
                      onClick={() => setTipoSelecionado(tipo.id)}
                      className={`p-4 rounded-xl border-2 text-left transition-all ${
                        tipoSelecionado === tipo.id
                          ? 'border-blue-600 bg-blue-50 shadow-md'
                          : 'border-slate-200 bg-white hover:border-blue-300 hover:shadow-sm'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div className={`p-2 rounded-lg ${
                          tipoSelecionado === tipo.id ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600'
                        }`}>
                          <Icone className="w-5 h-5" />
                        </div>
                        <div>
                          <h4 className="font-semibold text-slate-900">{tipo.label}</h4>
                          <p className="text-xs text-slate-500 mt-0.5">{tipo.descricao}</p>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Configurações */}
            <div className="space-y-6">
              <div className="bg-white rounded-2xl shadow-sm border p-6">
                <h3 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-blue-600" />
                  Configurações
                </h3>

                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">Formato</label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        onClick={() => setFormato('PDF')}
                        className={`flex items-center justify-center gap-2 py-2.5 rounded-lg border-2 text-sm font-medium transition ${
                          formato === 'PDF'
                            ? 'border-blue-600 bg-blue-50 text-blue-700'
                            : 'border-slate-200 text-slate-600 hover:border-slate-300'
                        }`}
                      >
                        <FileText className="w-4 h-4" />
                        PDF
                      </button>
                      <button
                        onClick={() => setFormato('EXCEL')}
                        className={`flex items-center justify-center gap-2 py-2.5 rounded-lg border-2 text-sm font-medium transition ${
                          formato === 'EXCEL'
                            ? 'border-emerald-600 bg-emerald-50 text-emerald-700'
                            : 'border-slate-200 text-slate-600 hover:border-slate-300'
                        }`}
                      >
                        <FileSpreadsheet className="w-4 h-4" />
                        Excel
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">Data Início</label>
                    <input
                      type="date"
                      value={dataInicio}
                      onChange={(e) => setDataInicio(e.target.value)}
                      className="w-full px-4 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">Data Fim</label>
                    <input
                      type="date"
                      value={dataFim}
                      onChange={(e) => setDataFim(e.target.value)}
                      className="w-full px-4 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none"
                    />
                  </div>

                  <button
                    onClick={gerarRelatorio}
                    disabled={gerando || !tipoSelecionado}
                    className="w-full py-3 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-xl font-medium hover:from-blue-700 hover:to-blue-800 transition shadow-lg disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {gerando ? (
                      <RefreshCw className="w-5 h-5 animate-spin" />
                    ) : (
                      <>
                        <Download className="w-5 h-5" />
                        Gerar Relatório
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Dicas */}
              <div className="bg-blue-50 border border-blue-100 rounded-2xl p-5">
                <h4 className="font-semibold text-blue-900 mb-2 flex items-center gap-2">
                  <Printer className="w-4 h-4" />
                  Dica
                </h4>
                <p className="text-sm text-blue-700">
                  Os relatórios em PDF são ideais para apresentações e arquivamento. Os relatórios em Excel permitem análises adicionais e filtros personalizados.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
