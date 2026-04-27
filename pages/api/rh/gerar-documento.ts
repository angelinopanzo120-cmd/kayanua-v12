import { NextApiRequest, NextApiResponse } from 'next';
import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '../auth/[...nextauth]';
import { calcularIRT, calcularINSS } from '@/lib/utils';

const PDFDocument = require('pdfkit');

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await getServerSession(req, res, authOptions);
  if (!session) return res.status(401).json({ error: 'Não autorizado' });

  const { empresaId } = session.user as any;

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método não permitido' });
  }

  const { funcionarioId, tipo, mes, ano, finalidade } = req.body;

  if (!funcionarioId || !tipo) {
    return res.status(400).json({ error: 'Funcionário e tipo de documento são obrigatórios' });
  }

  const tiposValidos = ['CONTRATO', 'RECIBO', 'DECLARACAO', 'FICHA'];
  if (!tiposValidos.includes(tipo)) {
    return res.status(400).json({ error: 'Tipo de documento inválido' });
  }

  try {
    const funcionario = await prisma.funcionario.findFirst({
      where: { id: funcionarioId, empresaId },
      include: { empresa: true, departamento: true, cargo: true }
    });

    if (!funcionario) {
      return res.status(404).json({ error: 'Funcionário não encontrado' });
    }

    const doc = new PDFDocument({ margin: 50, size: 'A4' });
    const buffers: Buffer[] = [];

    doc.on('data', (chunk: Buffer) => buffers.push(chunk));
    doc.on('end', () => {
      const pdfData = Buffer.concat(buffers);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${tipo}_${funcionario.nome.replace(/\s+/g, '_')}_${Date.now()}.pdf"`);
      res.send(pdfData);
    });

    const empresa = funcionario.empresa;
    const formatKz = (v: number) => v.toLocaleString('pt-AO', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' Kz';

    // Cabeçalho padrão para todos os documentos
    const desenharCabecalho = () => {
      if (empresa.logo) {
        // doc.image(empresa.logo, 50, 30, { width: 60 });
      }
      doc.fontSize(10).fillColor('#1e40af');
      doc.text(empresa.nome.toUpperCase(), 50, 30, { align: 'center' });
      doc.fontSize(8).fillColor('#64748b');
      doc.text(`NIF: ${empresa.nif || '---'} | ${empresa.endereco || ''} | ${empresa.cidade || 'Luanda'}, Angola`, { align: 'center' });
      doc.moveDown(0.5);
      doc.moveTo(50, doc.y).lineTo(550, doc.y).stroke('#e2e8f0');
      doc.moveDown(1);
    };

    // Rodapé padrão
    const desenharRodape = () => {
      const pageHeight = doc.page.height;
      doc.fontSize(7).fillColor('#94a3b8');
      doc.text(`Documento gerado pelo KAYANUA SOFT em ${new Date().toLocaleString('pt-AO')} | Página ${doc.page.number}`, 50, pageHeight - 50, { align: 'center' });
      doc.text('Sistema de Gestão Empresarial - www.kayanua.ao', { align: 'center' });
    };

    if (tipo === 'CONTRATO') {
      desenharCabecalho();

      doc.fontSize(16).fillColor('#0f172a').text('CONTRATO INDIVIDUAL DE TRABALHO', { align: 'center' });
      doc.moveDown(0.5);
      doc.fontSize(9).fillColor('#64748b').text(`Ref: KYN/CT/${funcionario.numeroFuncionario || '___'}/${new Date().getFullYear()}`, { align: 'right' });
      doc.moveDown(1.5);

      doc.fontSize(11).fillColor('#1e40af').text('1. IDENTIFICAÇÃO DAS PARTES', { underline: true });
      doc.moveDown(0.5);

      doc.fontSize(10).fillColor('#0f172a').text('EMPREGADOR:', { continued: true, underline: true });
      doc.text(` ${empresa.nome}`, { underline: false });
      doc.fontSize(9).fillColor('#475569');
      doc.text(`NIF: ${empresa.nif || '_________________'}`);
      doc.text(`Endereço: ${empresa.endereco || '_________________'}`);
      doc.text(`Cidade: ${empresa.cidade || '_________________'}`);
      doc.moveDown();

      doc.fontSize(10).fillColor('#0f172a').text('TRABALHADOR:', { continued: true, underline: true });
      doc.text(` ${funcionario.nome}`, { underline: false });
      doc.fontSize(9).fillColor('#475569');
      doc.text(`NIF: ${funcionario.nif || '_________________'}`);
      doc.text(`BI/Passaporte: ${funcionario.bi || '_________________'}`);
      doc.text(`Data de Nascimento: ${funcionario.dataNascimento ? new Date(funcionario.dataNascimento).toLocaleDateString('pt-AO') : '_________________'}`);
      doc.text(`Nacionalidade: ${funcionario.nacionalidade || 'Angolana'}`);
      doc.text(`Morada: ${funcionario.morada || '_________________'}`);
      doc.text(`Habilitações Literárias: ${funcionario.habilitacoes || '_________________'}`);
      doc.text(`Estado Civil: ${funcionario.estadoCivil || '_________________'}`);
      doc.moveDown(1.5);

      doc.fontSize(11).fillColor('#1e40af').text('2. CLÁUSULAS DO CONTRATO', { underline: true });
      doc.moveDown(0.5);

      const salarioBase = Number(funcionario.salarioBase || 0);
      const clausulas = [
        `2.1. Natureza do trabalho: O trabalhador exerce as funções de ${funcionario.cargo?.nome || '_________________'} no departamento de ${funcionario.departamento?.nome || '_________________'}, reportando-se ao superior hierárquico imediato.`,
        `2.2. Vencimento base: O trabalhador receberá a título de retribuição mensal a quantia de ${formatKz(salarioBase)} (${numeroPorExtenso(salarioBase)} Kwanzas), pagável até ao dia 5 de cada mês.`,
        `2.3. Subsídios: O trabalhador terá direito aos seguintes subsídios:
   a) Subsídio de Alimentação: ${formatKz(Number(funcionario.subsidioAlimentacao || 0))}
   b) Subsídio de Transporte: ${formatKz(Number(funcionario.subsidioTransporte || 0))}`,
        `2.4. Duração do trabalho: O horário de trabalho será de ${funcionario.horasSemanais || 40} horas semanais, de segunda a sexta-feira, em regime de tempo integral.`,
        `2.5. Período experimental: O presente contrato está sujeito a um período experimental de ${funcionario.periodoExperimental || '90'} dias, durante o qual qualquer das partes pode rescindir sem aviso prévio nem indemnização.`,
        `2.6. Local de trabalho: ${empresa.endereco || 'Sede da empresa'}, podendo ser alterado por necessidade de serviço.`,
        `2.7. Férias: O trabalhador terá direito a 22 dias úteis de férias por cada ano de trabalho, gozáveis por acordo entre as partes.`,
        `2.8. O trabalhador compromete-se a cumprir as normas internas da empresa, as instruções dos superiores hierárquicos e a manter sigilo profissional.`,
        `2.9. O presente contrato é regido pela legislação laboral vigente em Angola, nomeadamente a Lei nº 7/15 de 15 de Junho - Lei Geral do Trabalho.`,
        `2.10. Rescisão: O contrato pode ser rescindido por qualquer das partes mediante aviso prévio de 30 dias ou pagamento da retribuição correspondente.`,
      ];

      clausulas.forEach(c => {
        doc.fontSize(9).fillColor('#334155').text(c, { align: 'justify', lineGap: 2 });
        doc.moveDown(0.5);
      });

      doc.moveDown(1);
      doc.fontSize(9).fillColor('#475569').text(`Luanda, ${new Date().toLocaleDateString('pt-AO', { day: 'numeric', month: 'long', year: 'numeric' })}.`);
      doc.moveDown(2);

      doc.fontSize(10).fillColor('#0f172a');
      doc.text('_________________________________', 80, doc.y);
      doc.text('O EMPREGADOR', 80, doc.y + 5);
      doc.text('(Assinatura e Carimbo)', 80, doc.y + 5);

      doc.text('_________________________________', 320, doc.y - 10);
      doc.text('O TRABALHADOR', 320, doc.y + 5);
      doc.text('(Assinatura)', 320, doc.y + 5);

      desenharRodape();

    } else if (tipo === 'RECIBO') {
      const mesRef = mes ? parseInt(mes) : new Date().getMonth() + 1;
      const anoRef = ano ? parseInt(ano) : new Date().getFullYear();

      const salarioBase = Number(funcionario.salarioBase || 0);
      const subsidioAlimentacao = Number(funcionario.subsidioAlimentacao || 0);
      const subsidioTransporte = Number(funcionario.subsidioTransporte || 0);
      const outrasRemuneracoes = Number(funcionario.outrasRemuneracoes || 0);
      const bruto = salarioBase + subsidioAlimentacao + subsidioTransporte + outrasRemuneracoes;
      const inss = calcularINSS(bruto, 'trabalhador');
      const irt = calcularIRT(bruto);
      const totalDescontos = inss + irt;
      const liquido = bruto - totalDescontos;

      // Fundo com marca d'água sutil
      doc.rect(0, 0, doc.page.width, doc.page.height).fill('#ffffff');

      desenharCabecalho();

      doc.fontSize(18).fillColor('#0f172a').text('RECIBO DE REMUNERAÇÃO', { align: 'center' });
      doc.moveDown(0.5);
      doc.fontSize(10).fillColor('#64748b').text(`Referência: KYN/RC/${funcionario.numeroFuncionario || '---'}/${mesRef}/${anoRef}`, { align: 'center' });
      doc.moveDown(1);

      // Dados do funcionário
      doc.rect(50, doc.y, 500, 70).fill('#f8fafc').stroke('#e2e8f0');
      doc.fillColor('#0f172a').fontSize(10);
      doc.text(`Funcionário: ${funcionario.nome}`, 60, doc.y - 60);
      doc.text(`Nº Funcionário: ${funcionario.numeroFuncionario || '---'}`, { continued: true });
      doc.text(`    BI: ${funcionario.bi || '---'}`, { align: 'right' });
      doc.text(`Cargo: ${funcionario.cargo?.nome || '---'}    Departamento: ${funcionario.departamento?.nome || '---'}`);
      doc.text(`Período: ${String(mesRef).padStart(2, '0')}/${anoRef}`);
      doc.moveDown(1.5);

      // Tabela de vencimento
      const tableTop = doc.y;
      const colWidths = [200, 120, 120, 120];
      const colPositions = [60, 260, 380, 500];

      // Cabeçalho
      doc.rect(50, tableTop, 500, 25).fill('#1e40af').stroke('#1e40af');
      doc.fillColor('white').fontSize(10).font('Helvetica-Bold');
      doc.text('DESCRIÇÃO', colPositions[0], tableTop + 7);
      doc.text('VENCIMENTO', colPositions[1], tableTop + 7, { align: 'right' });
      doc.text('DESCONTO', colPositions[2], tableTop + 7, { align: 'right' });
      doc.text('LÍQUIDO', colPositions[3], tableTop + 7, { align: 'right' });

      let y = tableTop + 30;
      doc.fillColor('#0f172a').fontSize(9).font('Helvetica');

      const linhas = [
        { desc: 'Salário Base', venc: salarioBase, desco: 0 },
        { desc: 'Subsídio de Alimentação', venc: subsidioAlimentacao, desco: 0 },
        { desc: 'Subsídio de Transporte', venc: subsidioTransporte, desco: 0 },
      ];

      if (outrasRemuneracoes > 0) {
        linhas.push({ desc: 'Outras Remunerações', venc: outrasRemuneracoes, desco: 0 });
      }

      linhas.push({ desc: 'INSS (3% - Trabalhador)', venc: 0, desco: inss });
      linhas.push({ desc: 'IRT (Imposto sobre Rendimento)', venc: 0, desco: irt });

      linhas.forEach((linha, idx) => {
        if (idx % 2 === 0) {
          doc.rect(50, y - 2, 500, 20).fill('#f8fafc').stroke('#f1f5f9');
        }
        doc.fillColor('#334155');
        doc.text(linha.desc, colPositions[0], y + 2);
        doc.text(linha.venc > 0 ? formatKz(linha.venc) : '', colPositions[1], y + 2, { align: 'right' });
        doc.text(linha.desco > 0 ? formatKz(linha.desco) : '', colPositions[2], y + 2, { align: 'right' });
        y += 20;
      });

      // Totais
      y += 5;
      doc.moveTo(50, y).lineTo(550, y).stroke('#cbd5e1');
      y += 10;

      doc.fontSize(10).font('Helvetica-Bold').fillColor('#0f172a');
      doc.text('TOTAL', colPositions[0], y);
      doc.text(formatKz(bruto), colPositions[1], y, { align: 'right' });
      doc.text(formatKz(totalDescontos), colPositions[2], y, { align: 'right' });
      doc.text(formatKz(liquido), colPositions[3], y, { align: 'right' });

      y += 25;
      doc.moveTo(50, y).lineTo(550, y).stroke('#1e40af');
      y += 15;

      doc.fontSize(12).fillColor('#1e40af');
      doc.text('LÍQUIDO A RECEBER:', colPositions[0], y);
      doc.fontSize(14).text(formatKz(liquido), colPositions[3], y - 2, { align: 'right' });
      doc.fontSize(9).fillColor('#64748b');
      doc.text(`(${numeroPorExtenso(liquido)} Kwanzas)`, colPositions[3], y + 15, { align: 'right' });

      y += 40;
      doc.fontSize(9).fillColor('#475569');
      doc.text(`Processado em: ${new Date().toLocaleString('pt-AO')}`);
      doc.text(`Via bancária: ${funcionario.banco || '---'} | IBAN: ${funcionario.iban || '---'}`);
      doc.moveDown(2);

      doc.rect(50, doc.y, 500, 60).stroke('#e2e8f0');
      doc.text('Assinatura do Funcionário:', 60, doc.y - 50);
      doc.moveDown(2);
      doc.text('_________________________________', 60, doc.y);
      doc.text(`${funcionario.nome}`, 60, doc.y + 5);
      doc.text(`Data: ${new Date().toLocaleDateString('pt-AO')}`, 60, doc.y + 5);

      // Informações legais
      doc.moveDown(2);
      doc.fontSize(7).fillColor('#94a3b8');
      doc.text('Este recibo é emitido nos termos da Lei Geral do Trabalho de Angola. Os descontos de INSS e IRT são obrigatórios conforme legislação fiscal vigente.', { align: 'center' });

      desenharRodape();

    } else if (tipo === 'DECLARACAO') {
      desenharCabecalho();

      doc.fontSize(18).fillColor('#0f172a').text('DECLARAÇÃO DE SERVIÇO', { align: 'center' });
      doc.moveDown(2);

      const salarioBase = Number(funcionario.salarioBase || 0);
      const bruto = salarioBase + Number(funcionario.subsidioAlimentacao || 0) + Number(funcionario.subsidioTransporte || 0);

      doc.fontSize(11).fillColor('#334155').text('Para todos os efeitos legais, declara-se que:', { align: 'justify' });
      doc.moveDown(1);

      doc.fontSize(11).fillColor('#0f172a');
      doc.text(`${funcionario.nome.toUpperCase()},`, { align: 'center' });
      doc.moveDown(0.5);

      doc.fontSize(10).fillColor('#475569');
      const texto = `portador(a) do Bilhete de Identidade nº ${funcionario.bi || '_________________'}, emitido em ${funcionario.dataEmissaoBI ? new Date(funcionario.dataEmissaoBI).toLocaleDateString('pt-AO') : '_________________'}, exerce funções na empresa ${empresa.nome} desde ${funcionario.dataAdmissao ? new Date(funcionario.dataAdmissao).toLocaleDateString('pt-AO') : '_________________'}, no cargo de ${funcionario.cargo?.nome || '_________________'}, do departamento de ${funcionario.departamento?.nome || '_________________'}.`;
      doc.text(texto, { align: 'justify', lineGap: 3 });
      doc.moveDown(1);

      doc.text(`A remuneração mensal bruta é de ${formatKz(bruto)} (${numeroPorExtenso(bruto)} Kwanzas), sendo o salário líquido de ${formatKz(bruto - calcularINSS(bruto) - calcularIRT(bruto))}.`);
      doc.moveDown(1);

      doc.text(`A presente declaração é emitida a pedido do interessado para efeitos de ${finalidade || '_________________'}.`);
      doc.moveDown(2);

      doc.fontSize(10).fillColor('#475569');
      doc.text(`Luanda, ${new Date().toLocaleDateString('pt-AO', { day: 'numeric', month: 'long', year: 'numeric' })}.`, { align: 'right' });
      doc.moveDown(3);

      doc.fontSize(10).fillColor('#0f172a');
      doc.text('_________________________________', { align: 'center' });
      doc.text('O GERENTE / DIRECTOR', { align: 'center' });
      doc.text('(Assinatura e Carimbo)', { align: 'center' });

      desenharRodape();
    }

    doc.end();

    // Guardar no histórico
    await prisma.documentoRH.create({
      data: {
        empresaId,
        funcionarioId,
        tipo,
        conteudo: `Documento ${tipo} gerado para ${funcionario.nome}`,
        referencia: `KYN/${tipo.slice(0, 3)}/${funcionario.numeroFuncionario || '---'}/${Date.now()}`
      }
    });

  } catch (error: any) {
    console.error('Erro geração documento:', error);
    return res.status(500).json({ error: 'Erro ao gerar documento', detalhes: error.message });
  }
}

// Função auxiliar para converter número por extenso (simplificada)
function numeroPorExtenso(num: number): string {
  if (num === 0) return 'zero';
  const unidades = ['', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove'];
  const dezenas = ['', 'dez', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'];
  const centenas = ['', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos', 'setecentos', 'oitocentos', 'novecentos'];

  const milhares = Math.floor(num / 1000);
  const resto = num % 1000;

  let resultado = '';

  if (milhares > 0) {
    if (milhares === 1) resultado += 'mil';
    else resultado += `${unidades[milhares]} mil`;
    if (resto > 0) resultado += ' e ';
  }

  if (resto > 0) {
    const c = Math.floor(resto / 100);
    const d = Math.floor((resto % 100) / 10);
    const u = resto % 10;

    if (c > 0) {
      if (c === 1 && d === 0 && u === 0) resultado += 'cem';
      else resultado += centenas[c];
      if (d > 0 || u > 0) resultado += ' e ';
    }

    if (d > 0) {
      resultado += dezenas[d];
      if (u > 0) resultado += ' e ';
    }

    if (u > 0) resultado += unidades[u];
  }

  return resultado;
}
