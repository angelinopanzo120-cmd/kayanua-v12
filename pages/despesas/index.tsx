import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import { ArrowLeft, Plus, Wallet, Tag } from 'lucide-react';
import { formatarKwanza, formatarData } from '@/lib/utils';

export default function Despesas() {
  const { status } = useSession();
  const router = useRouter();
  const [despesas, setDespesas] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (status === 'unauthenticated') router.push('/login');
    if (status === 'authenticated') carregarDespesas();
  }, [status]);

  const carregarDespesas = async () => {
    try {
      const res = await fetch('/api/despesas');
      const data = await res.json();
      setDespesas(data.despesas || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  if (status === 'unauthenticated') return null;

  return (
    <>
      <Head><title>Despesas | KAYANUA SOFT</title></Head>
      <div className="min-h-screen bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 py-8">
          <button onClick={() => router.push('/dashboard')} className="flex items-center gap-2 text-slate-500 hover:text-slate-700 mb-6 transition">
            <ArrowLeft className="w-4 h-4" /> Voltar ao Dashboard
          </button>

          <div className="flex justify-between items-center mb-8">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-red-600 rounded-xl flex items-center justify-center">
                <Wallet className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-slate-900">Despesas</h1>
                <p className="text-slate-500">{despesas.length} despesas registadas</p>
              </div>
            </div>
            <button className="px-4 py-2 bg-red-600 text-white rounded-lg flex items-center gap-2 hover:bg-red-700 transition">
              <Plus className="w-4 h-4" /> Nova Despesa
            </button>
          </div>

          {loading ? (
            <div className="text-center py-12">
              <div className="w-8 h-8 border-4 border-red-600 border-t-transparent rounded-full animate-spin mx-auto" />
            </div>
          ) : (
            <div className="bg-white rounded-2xl shadow-sm border overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b">
                  <tr>
                    <th className="text-left py-3 px-4 text-slate-500 font-medium">Data</th>
                    <th className="text-left py-3 px-4 text-slate-500 font-medium">Descrição</th>
                    <th className="text-left py-3 px-4 text-slate-500 font-medium">Categoria</th>
                    <th className="text-right py-3 px-4 text-slate-500 font-medium">Valor</th>
                    <th className="text-center py-3 px-4 text-slate-500 font-medium">Método</th>
                  </tr>
                </thead>
                <tbody>
                  {despesas.map((d: any) => (
                    <tr key={d.id} className="border-b hover:bg-slate-50 transition">
                      <td className="py-3 px-4 text-slate-600">{formatarData(d.data)}</td>
                      <td className="py-3 px-4 font-medium">{d.descricao}</td>
                      <td className="py-3 px-4">
                        <span className="inline-flex items-center gap-1 px-2 py-1 bg-slate-100 rounded text-xs">
                          <Tag className="w-3 h-3" />
                          {d.categoria?.nome || 'Sem categoria'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-medium text-red-600">{formatarKwanza(d.valor)}</td>
                      <td className="py-3 px-4 text-center text-slate-500">{d.metodoPagamento}</td>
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
