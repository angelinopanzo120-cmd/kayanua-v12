import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import { ArrowLeft, Plus, Wallet, ArrowUpRight, ArrowDownRight, BarChart3 } from 'lucide-react';
import { formatarKwanza, formatarData } from '@/lib/utils';

export default function Tesouraria() {
  const { status } = useSession();
  const router = useRouter();
  const [movimentos, setMovimentos] = useState([]);
  const [estatisticas, setEstatisticas] = useState<any>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (status === 'unauthenticated') router.push('/login');
    if (status === 'authenticated') carregarDados();
  }, [status]);

  const carregarDados = async () => {
    try {
      const res = await fetch('/api/tesouraria');
      const data = await res.json();
      setMovimentos(data.movimentos || []);
      setEstatisticas(data.estatisticas || {});
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  if (status === 'unauthenticated') return null;

  return (
    <>
      <Head><title>Tesouraria | KAYANUA SOFT</title></Head>
      <div className="min-h-screen bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 py-8">
          <button onClick={() => router.push('/dashboard')} className="flex items-center gap-2 text-slate-500 hover:text-slate-700 mb-6 transition">
            <ArrowLeft className="w-4 h-4" /> Voltar ao Dashboard
          </button>

          <div className="flex justify-between items-center mb-8">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-cyan-600 rounded-xl flex items-center justify-center">
                <Wallet className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-slate-900">Tesouraria</h1>
                <p className="text-slate-500">Fluxo de caixa e movimentos</p>
              </div>
            </div>
            <button className="px-4 py-2 bg-cyan-600 text-white rounded-lg flex items-center gap-2 hover:bg-cyan-700 transition">
              <Plus className="w-4 h-4" /> Novo Movimento
            </button>
          </div>

          {/* Estatísticas */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
            <div className="bg-white rounded-2xl shadow-sm border p-5">
              <div className="flex items-center gap-2 mb-2">
                <ArrowUpRight className="w-5 h-5 text-emerald-600" />
                <span className="text-sm text-slate-500">Total Entradas</span>
              </div>
              <p className="text-2xl font-bold text-emerald-600">{formatarKwanza(estatisticas.totalEntradas || 0)}</p>
            </div>
            <div className="bg-white rounded-2xl shadow-sm border p-5">
              <div className="flex items-center gap-2 mb-2">
                <ArrowDownRight className="w-5 h-5 text-red-600" />
                <span className="text-sm text-slate-500">Total Saídas</span>
              </div>
              <p className="text-2xl font-bold text-red-600">{formatarKwanza(estatisticas.totalSaidas || 0)}</p>
            </div>
            <div className="bg-white rounded-2xl shadow-sm border p-5">
              <div className="flex items-center gap-2 mb-2">
                <BarChart3 className="w-5 h-5 text-blue-600" />
                <span className="text-sm text-slate-500">Saldo Atual</span>
              </div>
              <p className={`text-2xl font-bold ${(estatisticas.saldoAtual || 0) >= 0 ? 'text-blue-600' : 'text-red-600'}`}>
                {formatarKwanza(estatisticas.saldoAtual || 0)}
              </p>
            </div>
          </div>

          {loading ? (
            <div className="text-center py-12">
              <div className="w-8 h-8 border-4 border-cyan-600 border-t-transparent rounded-full animate-spin mx-auto" />
            </div>
          ) : (
            <div className="bg-white rounded-2xl shadow-sm border overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b">
                  <tr>
                    <th className="text-left py-3 px-4 text-slate-500 font-medium">Data</th>
                    <th className="text-left py-3 px-4 text-slate-500 font-medium">Descrição</th>
                    <th className="text-center py-3 px-4 text-slate-500 font-medium">Tipo</th>
                    <th className="text-right py-3 px-4 text-slate-500 font-medium">Valor</th>
                    <th className="text-left py-3 px-4 text-slate-500 font-medium">Categoria</th>
                  </tr>
                </thead>
                <tbody>
                  {movimentos.map((m: any) => (
                    <tr key={m.id} className="border-b hover:bg-slate-50 transition">
                      <td className="py-3 px-4 text-slate-600">{formatarData(m.data)}</td>
                      <td className="py-3 px-4 font-medium">{m.descricao}</td>
                      <td className="py-3 px-4 text-center">
                        <span className={`inline-flex px-2 py-1 rounded-full text-xs font-medium ${
                          m.tipo === 'ENTRADA' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
                        }`}>
                          {m.tipo === 'ENTRADA' ? <ArrowUpRight className="w-3 h-3 mr-1" /> : <ArrowDownRight className="w-3 h-3 mr-1" />}
                          {m.tipo}
                        </span>
                      </td>
                      <td className={`py-3 px-4 text-right font-medium ${m.tipo === 'ENTRADA' ? 'text-emerald-600' : 'text-red-600'}`}>
                        {formatarKwanza(m.valor)}
                      </td>
                      <td className="py-3 px-4 text-slate-500">{m.categoria}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
