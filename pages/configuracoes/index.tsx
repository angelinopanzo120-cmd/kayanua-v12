import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import { ArrowLeft, Save, Settings, Building2, Mail, Phone, MapPin } from 'lucide-react';

export default function Configuracoes() {
  const { status } = useSession();
  const router = useRouter();
  const [empresa, setEmpresa] = useState<any>({});
  const [loading, setLoading] = useState(true);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (status === 'unauthenticated') router.push('/login');
    if (status === 'authenticated') carregarDados();
  }, [status]);

  const carregarDados = async () => {
    try {
      const res = await fetch('/api/configuracoes');
      const data = await res.json();
      setEmpresa(data.empresa || {});
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const salvar = async () => {
    setSalvando(true);
    try {
      const res = await fetch('/api/configuracoes', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ empresa })
      });
      if (res.ok) {
        alert('Configurações salvas com sucesso!');
      }
    } catch (e) {
      alert('Erro ao salvar');
    } finally {
      setSalvando(false);
    }
  };

  if (status === 'unauthenticated') return null;

  return (
    <>
      <Head><title>Configurações | KAYANUA SOFT</title></Head>
      <div className="min-h-screen bg-slate-50">
        <div className="max-w-3xl mx-auto px-4 py-8">
          <button onClick={() => router.push('/dashboard')} className="flex items-center gap-2 text-slate-500 hover:text-slate-700 mb-6 transition">
            <ArrowLeft className="w-4 h-4" /> Voltar ao Dashboard
          </button>

          <div className="flex items-center gap-3 mb-8">
            <div className="w-12 h-12 bg-slate-700 rounded-xl flex items-center justify-center">
              <Settings className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Configurações</h1>
              <p className="text-slate-500">Dados da empresa e preferências</p>
            </div>
          </div>

          {loading ? (
            <div className="text-center py-12">
              <div className="w-8 h-8 border-4 border-slate-600 border-t-transparent rounded-full animate-spin mx-auto" />
            </div>
          ) : (
            <div className="bg-white rounded-2xl shadow-sm border p-6 space-y-6">
              <div className="flex items-center gap-3 mb-4">
                <Building2 className="w-5 h-5 text-blue-600" />
                <h2 className="text-lg font-semibold">Dados da Empresa</h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">Nome da Empresa</label>
                  <input
                    type="text"
                    value={empresa.nome || ''}
                    onChange={(e) => setEmpresa({ ...empresa, nome: e.target.value })}
                    className="w-full px-4 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">NIF</label>
                  <input
                    type="text"
                    value={empresa.nif || ''}
                    onChange={(e) => setEmpresa({ ...empresa, nif: e.target.value })}
                    className="w-full px-4 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5 flex items-center gap-1">
                    <Mail className="w-4 h-4" /> Email
                  </label>
                  <input
                    type="email"
                    value={empresa.email || ''}
                    onChange={(e) => setEmpresa({ ...empresa, email: e.target.value })}
                    className="w-full px-4 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5 flex items-center gap-1">
                    <Phone className="w-4 h-4" /> Telefone
                  </label>
                  <input
                    type="text"
                    value={empresa.telefone || ''}
                    onChange={(e) => setEmpresa({ ...empresa, telefone: e.target.value })}
                    className="w-full px-4 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-slate-700 mb-1.5 flex items-center gap-1">
                    <MapPin className="w-4 h-4" /> Endereço
                  </label>
                  <input
                    type="text"
                    value={empresa.endereco || ''}
                    onChange={(e) => setEmpresa({ ...empresa, endereco: e.target.value })}
                    className="w-full px-4 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">Cidade</label>
                  <input
                    type="text"
                    value={empresa.cidade || ''}
                    onChange={(e) => setEmpresa({ ...empresa, cidade: e.target.value })}
                    className="w-full px-4 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">Sector</label>
                  <input
                    type="text"
                    value={empresa.sector || ''}
                    onChange={(e) => setEmpresa({ ...empresa, sector: e.target.value })}
                    className="w-full px-4 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>
              </div>

              <div className="pt-4 border-t">
                <button
                  onClick={salvar}
                  disabled={salvando}
                  className="w-full py-3 bg-blue-600 text-white rounded-xl font-medium hover:bg-blue-700 transition disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {salvando ? (
                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : (
                    <>
                      <Save className="w-5 h-5" />
                      Guardar Alterações
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
