import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import { ArrowLeft, Plus, Search, Users, Phone, Mail, MapPin, AlertTriangle } from 'lucide-react';
import { formatarKwanza } from '@/lib/utils';

export default function Clientes() {
  const { status } = useSession();
  const router = useRouter();
  const [clientes, setClientes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busca, setBusca] = useState('');

  useEffect(() => {
    if (status === 'unauthenticated') router.push('/login');
    if (status === 'authenticated') carregarClientes();
  }, [status]);

  const carregarClientes = async () => {
    try {
      const res = await fetch('/api/clientes');
      const data = await res.json();
      setClientes(data.clientes || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  if (status === 'unauthenticated') return null;

  const clientesFiltrados = clientes.filter((c: any) =>
    c.nome.toLowerCase().includes(busca.toLowerCase()) ||
    (c.email && c.email.toLowerCase().includes(busca.toLowerCase()))
  );

  return (
    <>
      <Head><title>Clientes | KAYANUA SOFT</title></Head>
      <div className="min-h-screen bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 py-8">
          <button onClick={() => router.push('/dashboard')} className="flex items-center gap-2 text-slate-500 hover:text-slate-700 mb-6 transition">
            <ArrowLeft className="w-4 h-4" /> Voltar ao Dashboard
          </button>

          <div className="flex justify-between items-center mb-8">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-blue-600 rounded-xl flex items-center justify-center">
                <Users className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-slate-900">Clientes</h1>
                <p className="text-slate-500">{clientes.length} clientes registados</p>
              </div>
            </div>
            <button className="px-4 py-2 bg-blue-600 text-white rounded-lg flex items-center gap-2 hover:bg-blue-700 transition">
              <Plus className="w-4 h-4" /> Novo Cliente
            </button>
          </div>

          <div className="bg-white rounded-2xl shadow-sm border p-4 mb-6">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
              <input
                type="text"
                placeholder="Buscar clientes..."
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                className="w-full pl-10 pr-4 py-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
          </div>

          {loading ? (
            <div className="text-center py-12">
              <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto" />
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {clientesFiltrados.map((cliente: any) => (
                <div key={cliente.id} className="bg-white rounded-2xl shadow-sm border p-5 hover:shadow-md transition">
                  <div className="flex justify-between items-start mb-3">
                    <h3 className="font-semibold text-slate-900">{cliente.nome}</h3>
                    {cliente.emDivida > 0 && (
                      <span className="px-2 py-1 bg-red-100 text-red-700 text-xs rounded-full font-medium">
                        <AlertTriangle className="w-3 h-3 inline mr-1" />
                        {formatarKwanza(cliente.emDivida)}
                      </span>
                    )}
                  </div>
                  <div className="space-y-2 text-sm text-slate-600">
                    {cliente.email && <p className="flex items-center gap-2"><Mail className="w-4 h-4" /> {cliente.email}</p>}
                    {cliente.telefone && <p className="flex items-center gap-2"><Phone className="w-4 h-4" /> {cliente.telefone}</p>}
                    {cliente.cidade && <p className="flex items-center gap-2"><MapPin className="w-4 h-4" /> {cliente.cidade}</p>}
                  </div>
                  <div className="mt-4 pt-3 border-t flex justify-between text-sm">
                    <span className="text-slate-500">Total faturado:</span>
                    <span className="font-semibold">{formatarKwanza(cliente.totalFaturado || 0)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
