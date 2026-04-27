import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import { ArrowLeft, Plus, FileText, AlertTriangle, CheckCircle, Clock } from 'lucide-react';
import { formatarKwanza, formatarData, getCorEstadoFatura, getLabelEstadoFatura } from '@/lib/utils';

export default function Faturacao() {
  const { status } = useSession();
  const router = useRouter();
  const [faturas, setFaturas] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (status === 'unauthenticated') router.push('/login');
    if (status === 'authenticated') carregarFaturas();
  }, [status]);

  const carregarFaturas = async () => {
    try {
      const res = await fetch('/api/faturacao');
      const data = await res.json();
      setFaturas(data.faturas || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  if (status === 'unauthenticated') return null;

  return (
    <>
      <Head><title>Faturação | KAYANUA SOFT</title></Head>
      <div className="min-h-screen bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 py-8">
          <button onClick={() => router.push('/dashboard')} className="flex items-center gap-2 text-slate-500 hover:text-slate-700 mb-6 transition">
            <ArrowLeft className="w-4 h-4" /> Voltar ao Dashboard
          </button>

          <div className="flex justify-between items-center mb-8">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-emerald-600 rounded-xl flex items-center justify-center">
                <FileText className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-slate-900">Faturação</h1>
                <p className="text-slate-500">{faturas.length} faturas registadas</p>
              </div>
            </div>
            <button className="px-4 py-2 bg-emerald-600 text-white rounded-lg flex items-center gap-2 hover:bg-emerald-700 transition">
              <Plus className="w-4 h-4" /> Nova Fatura
            </button>
          </div>

          {loading ? (
            <div className="text-center py-12">
              <div className="w-8 h-8 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto" />
            </div>
          ) : (
            <div className="bg-white rounded-2xl shadow-sm border overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b">
                  <tr>
                    <th className="text-left py-3 px-4 text-slate-500 font-medium">Nº</th>
                    <th className="text-left py-3 px-4 text-slate-500 font-medium">Cliente</th>
                    <th className="text-right py-3 px-4 text-slate-500 font-medium">Total</th>
                    <th className="text-right py-3 px-4 text-slate-500 font-medium">Pago</th>
                    <th className="text-center py-3 px-4 text-slate-500 font-medium">Estado</th>
                    <th className="text-center py-3 px-4 text-slate-500 font-medium">Vencimento</th>
                  </tr>
                </thead>
                <tbody>
                  {faturas.map((f: any) => (
                    <tr key={f.id} className="border-b hover:bg-slate-50 transition">
                      <td className="py-3 px-4 font-mono text-slate-600">{f.numero}</td>
                      <td className="py-3 px-4 font-medium">{f.cliente?.nome}</td>
                      <td className="py-3 px-4 text-right font-medium">{formatarKwanza(f.total)}</td>
                      <td className="py-3 px-4 text-right text-emerald-600">{formatarKwanza(f.valorPago || 0)}</td>
                      <td className="py-3 px-4 text-center">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium ${getCorEstadoFatura(f.estado)}`}>
                          {f.estado === 'PAGO' ? <CheckCircle className="w-3 h-3" /> :
                           f.estado === 'VENCIDA' ? <AlertTriangle className="w-3 h-3" /> :
                           <Clock className="w-3 h-3" />}
                          {getLabelEstadoFatura(f.estado)}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center text-slate-500">{formatarData(f.dataVencimento)}</td>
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
