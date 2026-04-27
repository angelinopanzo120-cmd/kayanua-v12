import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import { ArrowLeft, Plus, Package, AlertTriangle, Tag } from 'lucide-react';
import { formatarKwanza } from '@/lib/utils';

export default function Stock() {
  const { status } = useSession();
  const router = useRouter();
  const [produtos, setProdutos] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (status === 'unauthenticated') router.push('/login');
    if (status === 'authenticated') carregarProdutos();
  }, [status]);

  const carregarProdutos = async () => {
    try {
      const res = await fetch('/api/stock');
      const data = await res.json();
      setProdutos(data.produtos || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  if (status === 'unauthenticated') return null;

  return (
    <>
      <Head><title>Stock | KAYANUA SOFT</title></Head>
      <div className="min-h-screen bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 py-8">
          <button onClick={() => router.push('/dashboard')} className="flex items-center gap-2 text-slate-500 hover:text-slate-700 mb-6 transition">
            <ArrowLeft className="w-4 h-4" /> Voltar ao Dashboard
          </button>

          <div className="flex justify-between items-center mb-8">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-orange-600 rounded-xl flex items-center justify-center">
                <Package className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-slate-900">Stock</h1>
                <p className="text-slate-500">{produtos.length} produtos registados</p>
              </div>
            </div>
            <button className="px-4 py-2 bg-orange-600 text-white rounded-lg flex items-center gap-2 hover:bg-orange-700 transition">
              <Plus className="w-4 h-4" /> Novo Produto
            </button>
          </div>

          {loading ? (
            <div className="text-center py-12">
              <div className="w-8 h-8 border-4 border-orange-600 border-t-transparent rounded-full animate-spin mx-auto" />
            </div>
          ) : (
            <div className="bg-white rounded-2xl shadow-sm border overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b">
                  <tr>
                    <th className="text-left py-3 px-4 text-slate-500 font-medium">Código</th>
                    <th className="text-left py-3 px-4 text-slate-500 font-medium">Nome</th>
                    <th className="text-left py-3 px-4 text-slate-500 font-medium">Categoria</th>
                    <th className="text-right py-3 px-4 text-slate-500 font-medium">Stock</th>
                    <th className="text-right py-3 px-4 text-slate-500 font-medium">Preço</th>
                    <th className="text-right py-3 px-4 text-slate-500 font-medium">Valor Stock</th>
                  </tr>
                </thead>
                <tbody>
                  {produtos.map((p: any) => (
                    <tr key={p.id} className="border-b hover:bg-slate-50 transition">
                      <td className="py-3 px-4 font-mono text-slate-600">{p.codigo}</td>
                      <td className="py-3 px-4 font-medium">{p.nome}</td>
                      <td className="py-3 px-4">
                        <span className="inline-flex items-center gap-1 px-2 py-1 bg-slate-100 rounded text-xs">
                          <Tag className="w-3 h-3" /> {p.categoria?.nome || 'Sem categoria'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <span className={`font-medium ${p.stock <= p.stockMinimo ? 'text-red-600' : 'text-slate-900'}`}>
                          {p.stock}
                          {p.stock <= p.stockMinimo && <AlertTriangle className="w-3 h-3 inline ml-1" />}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">{formatarKwanza(p.precoVenda)}</td>
                      <td className="py-3 px-4 text-right font-medium">{formatarKwanza(p.stock * p.precoVenda)}</td>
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
