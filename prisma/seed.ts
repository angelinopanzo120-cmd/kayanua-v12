import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Iniciando seed do KAYANUA SOFT...');

  // Criar empresa demo
  const empresa = await prisma.empresa.upsert({
    where: { email: 'demo@kayanua.ao' },
    update: {},
    create: {
      nome: 'KAYANUA DEMO LDA',
      email: 'demo@kayanua.ao',
      nif: '500012345',
      telefone: '+244 923 456 789',
      endereco: 'Rua da Maianga, nº 123',
      cidade: 'Luanda',
      provincia: 'Luanda',
      sector: 'Tecnologia',
      moeda: 'AOA'
    }
  });

  console.log(`✅ Empresa criada: ${empresa.nome}`);

  // Criar usuário admin
  const senhaHash = await bcrypt.hash('admin123', 10);
  const admin = await prisma.usuario.upsert({
    where: { email: 'admin@kayanua.ao' },
    update: {},
    create: {
      nome: 'Administrador',
      email: 'admin@kayanua.ao',
      senha: senhaHash,
      role: 'ADMIN',
      empresaId: empresa.id
    }
  });

  console.log(`✅ Usuário admin criado: ${admin.email} (senha: admin123)`);

  // Criar assinatura ativa
  const dataFim = new Date();
  dataFim.setMonth(dataFim.getMonth() + 12);

  await prisma.assinatura.create({
    data: {
      empresaId: empresa.id,
      plano: 'PRO',
      duracaoMeses: 12,
      preco: 90000,
      dataInicio: new Date(),
      dataFim,
      metodoPagamento: 'TRANSFERENCIA',
      referenciaPagamento: 'REF-2024-001',
      estado: 'ATIVA'
    }
  });

  console.log('✅ Assinatura ativa criada (12 meses)');

  // Criar categorias de produtos
  const categorias = [
    { nome: 'Electrónica', descricao: 'Produtos electrónicos', cor: '#3b82f6' },
    { nome: 'Mobiliário', descricao: 'Mobiliário de escritório', cor: '#8b5cf6' },
    { nome: 'Papelaria', descricao: 'Material de escritório', cor: '#f59e0b' },
    { nome: 'Software', descricao: 'Licenças e software', cor: '#10b981' },
    { nome: 'Serviços', descricao: 'Serviços diversos', cor: '#ef4444' }
  ];

  for (const cat of categorias) {
    await prisma.categoria.create({
      data: { ...cat, empresaId: empresa.id }
    });
  }

  console.log('✅ Categorias de produtos criadas');

  // Criar produtos
  const produtos = [
    { codigo: 'PROD-001', nome: 'Computador Portátil HP', descricao: 'Laptop HP 15"', precoCusto: 250000, precoVenda: 350000, stock: 15, stockMinimo: 5, unidade: 'UN', categoriaNome: 'Electrónica' },
    { codigo: 'PROD-002', nome: 'Monitor 24" Samsung', descricao: 'Monitor Full HD', precoCusto: 80000, precoVenda: 120000, stock: 8, stockMinimo: 3, unidade: 'UN', categoriaNome: 'Electrónica' },
    { codigo: 'PROD-003', nome: 'Cadeira Executiva', descricao: 'Cadeira ergonómica', precoCusto: 45000, precoVenda: 75000, stock: 20, stockMinimo: 5, unidade: 'UN', categoriaNome: 'Mobiliário' },
    { codigo: 'PROD-004', nome: 'Mesa de Escritório', descricao: 'Mesa 120x60cm', precoCusto: 35000, precoVenda: 55000, stock: 12, stockMinimo: 3, unidade: 'UN', categoriaNome: 'Mobiliário' },
    { codigo: 'PROD-005', nome: 'Pacote A4 (500 folhas)', descricao: 'Papel A4 premium', precoCusto: 2500, precoVenda: 4000, stock: 100, stockMinimo: 20, unidade: 'UN', categoriaNome: 'Papelaria' },
    { codigo: 'PROD-006', nome: 'Canetas (cx 50)', descricao: 'Canetas esferográficas', precoCusto: 1500, precoVenda: 3000, stock: 50, stockMinimo: 10, unidade: 'CX', categoriaNome: 'Papelaria' },
    { codigo: 'PROD-007', nome: 'Licença Office 365', descricao: 'Anual', precoCusto: 30000, precoVenda: 45000, stock: 999, stockMinimo: 10, unidade: 'LIC', categoriaNome: 'Software' },
    { codigo: 'PROD-008', nome: 'Antivírus Kaspersky', descricao: 'Licença 1 ano', precoCusto: 15000, precoVenda: 25000, stock: 999, stockMinimo: 5, unidade: 'LIC', categoriaNome: 'Software' },
  ];

  for (const prod of produtos) {
    const categoria = await prisma.categoria.findFirst({
      where: { nome: prod.categoriaNome, empresaId: empresa.id }
    });

    await prisma.produto.create({
      data: {
        codigo: prod.codigo,
        nome: prod.nome,
        descricao: prod.descricao,
        precoCusto: prod.precoCusto,
        precoVenda: prod.precoVenda,
        stock: prod.stock,
        stockMinimo: prod.stockMinimo,
        unidade: prod.unidade,
        empresaId: empresa.id,
        categoriaId: categoria?.id
      }
    });
  }

  console.log('✅ Produtos criados');

  // Criar clientes
  const clientes = [
    { nome: 'Construções Angola LDA', email: 'geral@construcoes.co.ao', telefone: '+244 923 111 222', nif: '500123456', endereco: 'Rua Comandante Gika', cidade: 'Luanda', tipo: 'PESSOA_JURIDICA', creditoLimite: 5000000 },
    { nome: 'Tech Solutions SA', email: 'info@techsolutions.ao', telefone: '+244 923 333 444', nif: '500234567', endereco: 'Talatona, Condomínio X', cidade: 'Luanda', tipo: 'PESSOA_JURIDICA', creditoLimite: 3000000 },
    { nome: 'Maria dos Santos', email: 'maria.santos@email.ao', telefone: '+244 923 555 666', nif: '006789012', endereco: 'Bairro Popular', cidade: 'Luanda', tipo: 'PESSOA_FISICA', creditoLimite: 500000 },
    { nome: 'João Ferreira', email: 'joao.ferreira@email.ao', telefone: '+244 923 777 888', nif: '006890123', endereco: 'Maianga', cidade: 'Luanda', tipo: 'PESSOA_FISICA', creditoLimite: 300000 },
    { nome: 'Supermercado Bom Preço', email: 'compras@bompreco.ao', telefone: '+244 923 999 000', nif: '500345678', endereco: 'Kilamba', cidade: 'Luanda', tipo: 'PESSOA_JURIDICA', creditoLimite: 10000000 },
  ];

  for (const cli of clientes) {
    await prisma.cliente.create({
      data: { ...cli, empresaId: empresa.id }
    });
  }

  console.log('✅ Clientes criados');

  // Criar fornecedores
  const fornecedores = [
    { nome: 'HP Angola', email: 'vendas@hp.co.ao', telefone: '+244 923 444 555', nif: '500456789', endereco: 'Talatona', cidade: 'Luanda' },
    { nome: 'Samsung Angola', email: 'comercial@samsung.ao', telefone: '+244 923 666 777', nif: '500567890', endereco: 'Luanda Sul', cidade: 'Luanda' },
    { nome: 'Mobiliário Moderno', email: 'contacto@mobmoderno.ao', telefone: '+244 923 888 999', nif: '500678901', endereco: 'Viana', cidade: 'Luanda' },
  ];

  for (const forn of fornecedores) {
    await prisma.fornecedor.create({
      data: { ...forn, empresaId: empresa.id }
    });
  }

  console.log('✅ Fornecedores criados');

  // Criar departamentos e cargos
  const departamentos = [
    { nome: 'Direcção', descricao: 'Gestão executiva' },
    { nome: 'Financeiro', descricao: 'Contabilidade e finanças' },
    { nome: 'Comercial', descricao: 'Vendas e marketing' },
    { nome: 'Técnico', descricao: 'Suporte técnico e TI' },
    { nome: 'Recursos Humanos', descricao: 'Gestão de pessoas' }
  ];

  for (const dep of departamentos) {
    await prisma.departamento.create({
      data: { ...dep, empresaId: empresa.id }
    });
  }

  const cargos = [
    { nome: 'Director Geral', descricao: 'Gestão geral da empresa', nivel: 'GESTAO', departamentoNome: 'Direcção' },
    { nome: 'Contabilista', descricao: 'Gestão contabilística', nivel: 'SENIOR', departamentoNome: 'Financeiro' },
    { nome: 'Gestor Comercial', descricao: 'Gestão de vendas', nivel: 'SENIOR', departamentoNome: 'Comercial' },
    { nome: 'Técnico de TI', descricao: 'Suporte informático', nivel: 'PLENO', departamentoNome: 'Técnico' },
    { nome: 'Assistente RH', descricao: 'Apoio em recursos humanos', nivel: 'JUNIOR', departamentoNome: 'Recursos Humanos' },
    { nome: 'Vendedor', descricao: 'Vendas e atendimento', nivel: 'JUNIOR', departamentoNome: 'Comercial' },
  ];

  for (const cargo of cargos) {
    const dep = await prisma.departamento.findFirst({
      where: { nome: cargo.departamentoNome, empresaId: empresa.id }
    });

    await prisma.cargo.create({
      data: {
        nome: cargo.nome,
        descricao: cargo.descricao,
        nivel: cargo.nivel,
        empresaId: empresa.id,
        departamentoId: dep?.id
      }
    });
  }

  console.log('✅ Departamentos e cargos criados');

  // Criar funcionários
  const funcionarios = [
    { nome: 'Carlos Manuel', bi: '006123456LA049', dataNascimento: new Date('1985-03-15'), genero: 'MASCULINO', estadoCivil: 'CASADO', habilitacoes: 'Licenciatura', salarioBase: 450000, subsidioAlimentacao: 35000, subsidioTransporte: 20000, horasSemanais: 40, cargoNome: 'Director Geral', departamentoNome: 'Direcção' },
    { nome: 'Ana Paula', bi: '006234567LA050', dataNascimento: new Date('1990-07-22'), genero: 'FEMININO', estadoCivil: 'SOLTEIRO', habilitacoes: 'Licenciatura', salarioBase: 350000, subsidioAlimentacao: 35000, subsidioTransporte: 20000, horasSemanais: 40, cargoNome: 'Contabilista', departamentoNome: 'Financeiro' },
    { nome: 'Pedro Henrique', bi: '006345678LA051', dataNascimento: new Date('1988-11-10'), genero: 'MASCULINO', estadoCivil: 'CASADO', habilitacoes: 'Mestrado', salarioBase: 400000, subsidioAlimentacao: 35000, subsidioTransporte: 20000, horasSemanais: 40, cargoNome: 'Gestor Comercial', departamentoNome: 'Comercial' },
    { nome: 'Sofia Lima', bi: '006456789LA052', dataNascimento: new Date('1995-01-05'), genero: 'FEMININO', estadoCivil: 'SOLTEIRO', habilitacoes: 'Licenciatura', salarioBase: 280000, subsidioAlimentacao: 35000, subsidioTransporte: 20000, horasSemanais: 40, cargoNome: 'Técnico de TI', departamentoNome: 'Técnico' },
    { nome: 'Rui Mendes', bi: '006567890LA053', dataNascimento: new Date('1992-09-18'), genero: 'MASCULINO', estadoCivil: 'SOLTEIRO', habilitacoes: '12º Ano', salarioBase: 180000, subsidioAlimentacao: 25000, subsidioTransporte: 15000, horasSemanais: 40, cargoNome: 'Vendedor', departamentoNome: 'Comercial' },
    { nome: 'Teresa Costa', bi: '006678901LA054', dataNascimento: new Date('1993-04-30'), genero: 'FEMININO', estadoCivil: 'CASADO', habilitacoes: 'Licenciatura', salarioBase: 220000, subsidioAlimentacao: 30000, subsidioTransporte: 15000, horasSemanais: 40, cargoNome: 'Assistente RH', departamentoNome: 'Recursos Humanos' },
  ];

  let seq = 1;
  for (const func of funcionarios) {
    const cargo = await prisma.cargo.findFirst({
      where: { nome: func.cargoNome, empresaId: empresa.id }
    });
    const dep = await prisma.departamento.findFirst({
      where: { nome: func.departamentoNome, empresaId: empresa.id }
    });

    await prisma.funcionario.create({
      data: {
        numeroFuncionario: `FUNC-2024-${String(seq).padStart(4, '0')}`,
        nome: func.nome,
        bi: func.bi,
        dataNascimento: func.dataNascimento,
        genero: func.genero,
        estadoCivil: func.estadoCivil,
        habilitacoes: func.habilitacoes,
        salarioBase: func.salarioBase,
        subsidioAlimentacao: func.subsidioAlimentacao,
        subsidioTransporte: func.subsidioTransporte,
        horasSemanais: func.horasSemanais,
        dataAdmissao: new Date('2024-01-15'),
        empresaId: empresa.id,
        cargoId: cargo?.id,
        departamentoId: dep?.id
      }
    });
    seq++;
  }

  console.log('✅ Funcionários criados');

  // Criar categorias de despesas
  const catDespesas = [
    { nome: 'Salários', descricao: 'Remunerações', cor: '#ef4444' },
    { nome: 'Aluguer', descricao: 'Renda de instalações', cor: '#f97316' },
    { nome: 'Energia', descricao: 'Electricidade e água', cor: '#eab308' },
    { nome: 'Transporte', descricao: 'Deslocações', cor: '#22c55e' },
    { nome: 'Marketing', descricao: 'Publicidade', cor: '#3b82f6' },
    { nome: 'Material', descricao: 'Material de escritório', cor: '#8b5cf6' },
    { nome: 'Manutenção', descricao: 'Reparações', cor: '#ec4899' },
    { nome: 'Impostos', descricao: 'Taxas e impostos', cor: '#64748b' }
  ];

  for (const cat of catDespesas) {
    await prisma.categoriaDespesa.create({
      data: { ...cat, empresaId: empresa.id }
    });
  }

  console.log('✅ Categorias de despesas criadas');

  // Criar contas bancárias
  const contas = [
    { nome: 'Conta Principal', banco: 'BFA', numeroConta: '1234567890', iban: 'AO06004000001234567890152', tipo: 'CORRENTE', saldo: 2500000 },
    { nome: 'Caixa', banco: 'Interno', numeroConta: 'CAIXA-001', tipo: 'CAIXA', saldo: 500000 },
  ];

  for (const conta of contas) {
    await prisma.contaBancaria.create({
      data: { ...conta, empresaId: empresa.id }
    });
  }

  console.log('✅ Contas bancárias criadas');

  // Criar faturas de exemplo
  const faturasExemplo = [
    { numero: 'FT-20240115-0001', clienteIdx: 0, total: 350000, estado: 'PAGO', dataEmissao: new Date('2024-01-15'), dataVencimento: new Date('2024-02-15'), valorPago: 350000 },
    { numero: 'FT-20240120-0002', clienteIdx: 1, total: 1200000, estado: 'PAGO', dataEmissao: new Date('2024-01-20'), dataVencimento: new Date('2024-02-20'), valorPago: 1200000 },
    { numero: 'FT-20240201-0003', clienteIdx: 2, total: 150000, estado: 'PAGO', dataEmissao: new Date('2024-02-01'), dataVencimento: new Date('2024-03-01'), valorPago: 150000 },
    { numero: 'FT-20240210-0004', clienteIdx: 3, total: 75000, estado: 'PAGO', dataEmissao: new Date('2024-02-10'), dataVencimento: new Date('2024-03-10'), valorPago: 75000 },
    { numero: 'FT-20240305-0005', clienteIdx: 0, total: 700000, estado: 'PAGO', dataEmissao: new Date('2024-03-05'), dataVencimento: new Date('2024-04-05'), valorPago: 700000 },
    { numero: 'FT-20240315-0006', clienteIdx: 1, total: 450000, estado: 'PENDENTE', dataEmissao: new Date('2024-03-15'), dataVencimento: new Date('2024-04-15'), valorPago: 0 },
    { numero: 'FT-20240401-0007', clienteIdx: 4, total: 2500000, estado: 'PARCIAL', dataEmissao: new Date('2024-04-01'), dataVencimento: new Date('2024-05-01'), valorPago: 1000000 },
    { numero: 'FT-20240410-0008', clienteIdx: 2, total: 80000, estado: 'VENCIDA', dataEmissao: new Date('2024-04-10'), dataVencimento: new Date('2024-03-10'), valorPago: 0 },
    { numero: 'FT-20240415-0009', clienteIdx: 3, total: 120000, estado: 'VENCIDA', dataEmissao: new Date('2024-04-15'), dataVencimento: new Date('2024-03-15'), valorPago: 0 },
    { numero: 'FT-20240420-0010', clienteIdx: 0, total: 500000, estado: 'PENDENTE', dataEmissao: new Date('2024-04-20'), dataVencimento: new Date('2024-05-20'), valorPago: 0 },
  ];

  const clientesCriados = await prisma.cliente.findMany({ where: { empresaId: empresa.id } });

  for (const ft of faturasExemplo) {
    const cliente = clientesCriados[ft.clienteIdx];
    const fatura = await prisma.fatura.create({
      data: {
        numero: ft.numero,
        empresaId: empresa.id,
        clienteId: cliente.id,
        subtotal: ft.total * 0.95,
        imposto: ft.total * 0.05,
        desconto: 0,
        total: ft.total,
        estado: ft.estado,
        dataEmissao: ft.dataEmissao,
        dataVencimento: ft.dataVencimento,
        valorPago: ft.valorPago,
        dataPagamento: ft.estado === 'PAGO' ? ft.dataVencimento : null
      }
    });

    // Adicionar item à fatura
    const prod = await prisma.produto.findFirst({ where: { empresaId: empresa.id } });
    if (prod) {
      await prisma.itemFatura.create({
        data: {
          faturaId: fatura.id,
          produtoId: prod.id,
          quantidade: 1,
          precoUnitario: ft.total,
          desconto: 0,
          total: ft.total
        }
      });
    }

    // Criar pagamento se estiver pago
    if (ft.estado === 'PAGO' || ft.valorPago > 0) {
      const pagamento = await prisma.pagamento.create({
        data: {
          empresaId: empresa.id,
          faturaId: fatura.id,
          clienteId: cliente.id,
          valor: ft.valorPago,
          metodo: 'TRANSFERENCIA',
          dataPagamento: ft.dataVencimento,
          estado: 'CONFIRMADO'
        }
      });

      // Criar movimento de caixa
      const movimento = await prisma.movimentoCaixa.create({
        data: {
          empresaId: empresa.id,
          tipo: 'ENTRADA',
          valor: ft.valorPago,
          descricao: `Pagamento fatura ${ft.numero} - ${cliente.nome}`,
          categoria: 'RECEITA_CLIENTE',
          referencia: pagamento.id,
          data: ft.dataVencimento
        }
      });

      // Criar reconciliação
      await prisma.reconciliacao.create({
        data: {
          empresaId: empresa.id,
          pagamentoId: pagamento.id,
          movimentoCaixaId: movimento.id,
          faturaId: fatura.id,
          estado: 'CONCILIADO',
          valor: ft.valorPago,
          dataConciliacao: ft.dataVencimento
        }
      });
    }
  }

  console.log('✅ Faturas, pagamentos e reconciliações criados');

  // Criar despesas
  const despesasExemplo = [
    { descricao: 'Salário Janeiro', valor: 1980000, data: new Date('2024-01-31'), metodoPagamento: 'TRANSFERENCIA', categoriaNome: 'Salários' },
    { descricao: 'Aluguer Janeiro', valor: 500000, data: new Date('2024-01-05'), metodoPagamento: 'TRANSFERENCIA', categoriaNome: 'Aluguer' },
    { descricao: 'Electricidade Janeiro', valor: 150000, data: new Date('2024-01-10'), metodoPagamento: 'MULTICAIXA', categoriaNome: 'Energia' },
    { descricao: 'Salário Fevereiro', valor: 1980000, data: new Date('2024-02-29'), metodoPagamento: 'TRANSFERENCIA', categoriaNome: 'Salários' },
    { descricao: 'Material escritório', valor: 45000, data: new Date('2024-02-15'), metodoPagamento: 'DINHEIRO', categoriaNome: 'Material' },
    { descricao: 'Salário Março', valor: 1980000, data: new Date('2024-03-31'), metodoPagamento: 'TRANSFERENCIA', categoriaNome: 'Salários' },
    { descricao: 'Publicidade Facebook', valor: 200000, data: new Date('2024-03-10'), metodoPagamento: 'CARTAO', categoriaNome: 'Marketing' },
    { descricao: 'Salário Abril', valor: 1980000, data: new Date('2024-04-30'), metodoPagamento: 'TRANSFERENCIA', categoriaNome: 'Salários' },
    { descricao: 'Manutenção servidores', valor: 120000, data: new Date('2024-04-15'), metodoPagamento: 'TRANSFERENCIA', categoriaNome: 'Manutenção' },
    { descricao: 'Imposto IVA', valor: 350000, data: new Date('2024-04-20'), metodoPagamento: 'TRANSFERENCIA', categoriaNome: 'Impostos' },
  ];

  for (const desp of despesasExemplo) {
    const cat = await prisma.categoriaDespesa.findFirst({
      where: { nome: desp.categoriaNome, empresaId: empresa.id }
    });

    await prisma.despesa.create({
      data: {
        descricao: desp.descricao,
        valor: desp.valor,
        data: desp.data,
        metodoPagamento: desp.metodoPagamento,
        empresaId: empresa.id,
        categoriaId: cat?.id
      }
    });

    // Criar movimento de caixa de saída
    await prisma.movimentoCaixa.create({
      data: {
        empresaId: empresa.id,
        tipo: 'SAIDA',
        valor: desp.valor,
        descricao: desp.descricao,
        categoria: 'DESPESA_OPERACIONAL',
        data: desp.data
      }
    });
  }

  console.log('✅ Despesas e movimentos de caixa criados');

  // Criar lançamentos contábeis
  const lancamentos = [
    { data: new Date('2024-01-31'), descricao: 'Receita Janeiro', debito: 0, credito: 1700000, conta: 'RECEITA_VENDAS', tipo: 'RECEITA' },
    { data: new Date('2024-01-31'), descricao: 'Despesas Janeiro', debito: 2780000, credito: 0, conta: 'DESPESA_OPERACIONAL', tipo: 'DESPESA' },
    { data: new Date('2024-02-29'), descricao: 'Receita Fevereiro', debito: 0, credito: 1275000, conta: 'RECEITA_VENDAS', tipo: 'RECEITA' },
    { data: new Date('2024-02-29'), descricao: 'Despesas Fevereiro', debito: 2025000, credito: 0, conta: 'DESPESA_OPERACIONAL', tipo: 'DESPESA' },
    { data: new Date('2024-03-31'), descricao: 'Receita Março', debito: 0, credito: 1150000, conta: 'RECEITA_VENDAS', tipo: 'RECEITA' },
    { data: new Date('2024-03-31'), descricao: 'Despesas Março', debito: 2200000, credito: 0, conta: 'DESPESA_OPERACIONAL', tipo: 'DESPESA' },
    { data: new Date('2024-04-30'), descricao: 'Receita Abril', debito: 0, credito: 2450000, conta: 'RECEITA_VENDAS', tipo: 'RECEITA' },
    { data: new Date('2024-04-30'), descricao: 'Despesas Abril', debito: 2450000, credito: 0, conta: 'DESPESA_OPERACIONAL', tipo: 'DESPESA' },
  ];

  for (const lan of lancamentos) {
    await prisma.lancamentoContabil.create({
      data: { ...lan, empresaId: empresa.id }
    });
  }

  console.log('✅ Lançamentos contábeis criados');

  // Criar consultas IA de exemplo
  await prisma.consultaIA.create({
    data: {
      empresaId: empresa.id,
      pergunta: 'Análise geral do negócio',
      resposta: 'A empresa apresenta um saldo de caixa positivo de 2.500.000 Kz. O faturamento do mês está em linha com as expectativas.',
      tipo: 'ANALISE',
      metricas: JSON.stringify({ saldoCaixa: 2500000, totalFaturado: 6575000, totalPago: 4325000, totalDespesas: 9460000, totalEmDivida: 2250000, margem: -15.2, lucro: -5135000 })
    }
  });

  console.log('✅ Consulta IA de exemplo criada');

  console.log('\n🎉 Seed concluído com sucesso!');
  console.log('\n📋 Credenciais de acesso:');
  console.log('   Email: admin@kayanua.ao');
  console.log('   Senha: admin123');
  console.log('\n🚀 Execute: npm run dev');

} catch (error) {
  console.error('❌ Erro no seed:', error);
  process.exit(1);
} finally {
  await prisma.$disconnect();
}

main();
