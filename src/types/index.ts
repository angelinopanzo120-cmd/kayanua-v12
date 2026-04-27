export interface ApiResponse<T = unknown> {
  sucesso: boolean;
  dados?: T;
  erro?: string;
  mensagem?: string;
  codigo?: string;
}

export interface Paginacao {
  pagina: number;
  porPagina: number;
  total: number;
  totalPaginas: number;
}

export interface Filtros {
  busca?: string;
  dataInicio?: string;
  dataFim?: string;
  estado?: string;
  ordenarPor?: string;
  ordem?: 'asc' | 'desc';
}

export interface DashboardMetricas {
  saldoCaixa: number;
  totalFaturado: number;
  totalPago: number;
  totalDespesas: number;
  totalEmDivida: number;
  margem: number;
  lucro: number;
}

export interface DashboardAlerta {
  tipo: 'CRITICO' | 'ATENCAO' | 'INFO';
  mensagem: string;
  acao?: string;
}

export interface DashboardTendencia {
  mes: string;
  faturamento: number;
  despesas: number;
  lucro: number;
}

export interface DashboardDivida {
  cliente: string;
  valor: number;
  diasAtraso: number;
  faturaId: string;
}

export interface DashboardMovimento {
  id: string;
  tipo: string;
  valor: number;
  descricao: string;
  data: string;
  categoria: string;
}

export interface DashboardData {
  resumo: {
    faturamentoMes: number;
    faturamentoAno: number;
    despesasMes: number;
    despesasAno: number;
    recebidoMes: number;
    lucroMes: number;
    margemMes: number;
    saldoCaixa: number;
    totalEmDivida: number;
    totalVencerHoje: number;
  };
  contadores: {
    funcionarios: number;
    clientes: number;
    produtos: number;
    faturasPendentes: number;
    faturasHoje: number;
  };
  alertas: DashboardAlerta[];
  tendenciaMensal: DashboardTendencia[];
  topDividas: DashboardDivida[];
  movimentosRecentes: DashboardMovimento[];
  faturasVencidas: Array<{
    id: string;
    numero: string;
    cliente: string;
    valor: number;
    valorPago: number;
    dataVencimento: string;
    diasAtraso: number;
  }>;
  assinatura: {
    plano: string;
    dataFim: string;
    diasRestantes: number;
    estado: string;
  } | null;
}

export interface PlanoAssinatura {
  duracao: number;
  label: string;
  preco: number;
  desconto: string;
}

export interface RespostaIA {
  resposta: string;
  alertas: string[];
  recomendacoes: string[];
  metricas: DashboardMetricas;
  dadosBrutos: {
    clientesDivida: DashboardDivida[];
    tendenciaDespesas: Array<{ mes: string; valor: number }>;
    despesasPorCategoria: Record<string, number>;
  };
}

export interface FuncionarioSalario {
  bruto: number;
  inss: number;
  irt: number;
  liquido: number;
  detalhes: Record<string, number>;
}
