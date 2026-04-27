import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import { ArrowLeft, Plus, Users, FileText, Download, Briefcase, Building } from 'lucide-react';
import { formatarKwanza, formatarData } from '@/lib/utils';

export default function RH() {
  const { status } = useSession();
  const router = useRouter();
  const [funcionarios, setFuncionarios] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (status === 'unauthenticated') router.push('/login');
    if (status === 'authenticated') carregarFuncionarios();
  }, [status]);

  const carregarFuncionarios = async () => {
    try {
      const res = await fetch('/api/rh/funcionarios');
      const data = await res.json();
      setFuncionarios(data.funcionarios || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const gerarDocumento = async (funcionarioId: string, tipo: string) => {
    try {
      const res = await fetch('/api/rh/gerar-documento', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ funcionarioId, tipo })
      });

      if (!res.ok) throw new Error('Erro ao gerar documento');

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${tipo}_${funcionarioId}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (e) {
      alert('Erro ao gerar documento');
    }
  };

  if (status === 'unauthenticated') return null;

  return (
    <>
      <Head><title>Recursos Humanos | KAYANUA SOFT</title></Head>
      <div className="min-h-screen bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 py-8">
          <button onClick={() => router.push('/dashboard')} className="flex items-center gap-2 text-slate-500 hover:text-slate-700 mb-6 transition">
            <ArrowLeft className="w-4 h-4" /> Voltar ao Dashboard
          </button>

          <div className="flex justify-between items-center mb-8">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-purple-600 rounded-xl flex items-center justify-center">
                <Users className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-slate-900">Recursos Humanos</h1>
                <p className="text-slate-500">{funcionarios.length} funcionários registados</p>
              </div>
            </div>
            <button className="px-4 py-2 bg-purple-600 text-white rounded-lg flex items-center gap-2 hover:bg-purple-700 transition">
              <Plus className="w-4 h-4" /> Novo Funcionário
            </button>
          </div>

          {loading ? (
            <div className="text-center py-12">
              <div className="w-8 h-8 border-4 border-purple-600 border-t-transparent rounded-full animate-spin mx-auto" />
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {funcionarios.map((f: any) => (
                <div key={f.id} className="bg-white rounded-2xl shadow-sm border p-5">
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <h3 className="font-semibold text-slate-900">{f.nome}</h3>
                      <p className="text-sm text-slate-500 flex items-center gap-1 mt-1">
                        <Briefcase className="w-3 h-3" /> {f.cargo?.nome || 'Sem cargo'}
                      </p>
                      <p className="text-sm text-slate-500 flex items-center gap-1">
                        <Building className="w-3 h-3" /> {f.departamento?.nome || 'Sem departamento'}
                      </p>
                    </div>
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                      f.ativo ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-700'
                    }`}>
                      {f.ativo ? 'Ativo' : 'Inativo'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 mb-4 text-sm">
                    <div className="bg-slate-50 rounded-lg p-3">
                      <p className="text-slate-500 text-xs">Salário Base</p>
                      <p className="font-semibold">{formatarKwanza(f.salarioBase)}</p>
                    </div>
                    <div className="bg-slate-50 rounded-lg p-3">
                      <p className="text-slate-500 text-xs">Salário Líquido</p>
                      <p className="font-semibold text-emerald-600">{formatarKwanza(f.salario?.liquido || 0)}</p>
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <button
                      onClick={() => gerarDocumento(f.id, 'CONTRATO')}
                      className="flex-1 px-3 py-2 bg-blue-50 text-blue-700 rounded-lg text-xs font-medium hover:bg-blue-100 transition flex items-center justify-center gap-1"
                    >
                      <FileText className="w-3 h-3" /> Contrato
                    </button>
                    <button
                      onClick={() => gerarDocumento(f.id, 'RECIBO')}
                      className="flex-1 px-3 py-2 bg-emerald-50 text-emerald-700 rounded-lg text-xs font-medium hover:bg-emerald-100 transition flex items-center justify-center gap-1"
                    >
                      <Download className="w-3 h-3" /> Recibo
                    </button>
                    <button
                      onClick={() => gerarDocumento(f.id, 'DECLARACAO')}
                      className="flex-1 px-3 py-2 bg-purple-50 text-purple-700 rounded-lg text-xs font-medium hover:bg-purple-100 transition flex items-center justify-center gap-1"
                    >
                      <FileText className="w-3 h-3" /> Declaração
                    </button>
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
