import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatarKwanza(valor: number | string | null | undefined): string {
  if (valor === null || valor === undefined) return "0,00 Kz";
  const num = typeof valor === 'string' ? parseFloat(valor) : valor;
  if (isNaN(num)) return "0,00 Kz";
  return num.toLocaleString('pt-AO', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }) + ' Kz';
}

export function formatarData(data: string | Date | null | undefined): string {
  if (!data) return '-';
  return new Date(data).toLocaleDateString('pt-AO', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function formatarDataHora(data: string | Date | null | undefined): string {
  if (!data) return '-';
  return new Date(data).toLocaleString('pt-AO', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function calcularDiasAtraso(dataVencimento: string | Date | null): number {
  if (!dataVencimento) return 0;
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  const venc = new Date(dataVencimento);
  venc.setHours(0, 0, 0, 0);
  const diff = hoje.getTime() - venc.getTime();
  return Math.max(0, Math.floor(diff / (1000 * 60 * 60 * 24)));
}

export function gerarNumeroFatura(prefixo: string = 'FT'): string {
  const agora = new Date();
  const ano = agora.getFullYear();
  const mes = String(agora.getMonth() + 1).padStart(2, '0');
  const dia = String(agora.getDate()).padStart(2, '0');
  const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
  return `${prefixo}-${ano}${mes}${dia}-${random}`;
}

export function gerarNumeroFuncionario(empresaId: string, sequencia: number): string {
  const ano = new Date().getFullYear();
  return `FUNC-${ano}-${String(sequencia).padStart(4, '0')}`;
}

export function truncarTexto(texto: string, maximo: number = 50): string {
  if (!texto) return '';
  if (texto.length <= maximo) return texto;
  return texto.substring(0, maximo) + '...';
}

export function validarNIF(nif: string): boolean {
  // Validação básica de NIF angolano (9 dígitos)
  return /^\d{9}$/.test(nif.replace(/\D/g, ''));
}

export function validarBI(bi: string): boolean {
  // Validação básica de BI angolano
  return /^\d{9}[A-Z]{2}\d{3}$/.test(bi.replace(/\s/g, ''));
}

export function calcularIRT(salarioBruto: number): number {
  // Tabela IRT Angola 2024 (simplificada)
  if (salarioBruto <= 100000) return 0;
  if (salarioBruto <= 150000) return (salarioBruto - 100000) * 0.13;
  if (salarioBruto <= 200000) return 6500 + (salarioBruto - 150000) * 0.16;
  if (salarioBruto <= 300000) return 14500 + (salarioBruto - 200000) * 0.18;
  if (salarioBruto <= 500000) return 32500 + (salarioBruto - 300000) * 0.19;
  if (salarioBruto <= 1000000) return 70500 + (salarioBruto - 500000) * 0.20;
  if (salarioBruto <= 1500000) return 170500 + (salarioBruto - 1000000) * 0.21;
  if (salarioBruto <= 2000000) return 275500 + (salarioBruto - 1500000) * 0.22;
  if (salarioBruto <= 2500000) return 385500 + (salarioBruto - 2000000) * 0.23;
  return 500500 + (salarioBruto - 2500000) * 0.25;
}

export function calcularINSS(salarioBruto: number, tipo: 'trabalhador' | 'empregador' = 'trabalhador'): number {
  // INSS Angola: 3% trabalhador, 8% empregador
  const taxa = tipo === 'trabalhador' ? 0.03 : 0.08;
  return salarioBruto * taxa;
}

export function calcularSalarioLiquido(
  salarioBase: number,
  subsidioAlimentacao: number = 0,
  subsidioTransporte: number = 0,
  outrasRemuneracoes: number = 0
): { 
  bruto: number; 
  inss: number; 
  irt: number; 
  liquido: number;
  detalhes: Record<string, number>;
} {
  const bruto = salarioBase + subsidioAlimentacao + subsidioTransporte + outrasRemuneracoes;
  const inss = calcularINSS(bruto);
  const irt = calcularIRT(bruto);
  const liquido = bruto - inss - irt;

  return {
    bruto,
    inss,
    irt,
    liquido,
    detalhes: {
      salarioBase,
      subsidioAlimentacao,
      subsidioTransporte,
      outrasRemuneracoes,
      totalDescontos: inss + irt,
    }
  };
}

export const MESES_PT = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
];

export const METODOS_PAGAMENTO = [
  { value: 'DINHEIRO', label: 'Dinheiro', icon: '💵' },
  { value: 'TRANSFERENCIA', label: 'Transferência Bancária', icon: '🏦' },
  { value: 'MULTICAIXA', label: 'Multicaixa', icon: '💳' },
  { value: 'DEPOSITO', label: 'Depósito', icon: '📥' },
  { value: 'CARTAO', label: 'Cartão de Crédito/Débito', icon: '💳' },
  { value: 'CHEQUE', label: 'Cheque', icon: '📝' },
  { value: 'PIX', label: 'PIX', icon: '⚡' },
];

export const ESTADOS_FATURA = [
  { value: 'RASCUNHO', label: 'Rascunho', cor: 'bg-slate-100 text-slate-700' },
  { value: 'PENDENTE', label: 'Pendente', cor: 'bg-amber-100 text-amber-700' },
  { value: 'PARCIAL', label: 'Pago Parcial', cor: 'bg-blue-100 text-blue-700' },
  { value: 'PAGO', label: 'Pago', cor: 'bg-emerald-100 text-emerald-700' },
  { value: 'VENCIDA', label: 'Vencida', cor: 'bg-red-100 text-red-700' },
  { value: 'CANCELADA', label: 'Cancelada', cor: 'bg-gray-100 text-gray-700' },
];

export function getCorEstadoFatura(estado: string): string {
  const encontrado = ESTADOS_FATURA.find(e => e.value === estado);
  return encontrado?.cor || 'bg-slate-100 text-slate-700';
}

export function getLabelEstadoFatura(estado: string): string {
  const encontrado = ESTADOS_FATURA.find(e => e.value === estado);
  return encontrado?.label || estado;
}
