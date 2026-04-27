import { NextApiRequest, NextApiResponse } from 'next';
import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '../auth/[...nextauth]';
import * as XLSX from 'xlsx';

const PDFDocument = require('pdfkit');

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await getServerSession(req, res, authOptions);
  if (!session) return res.status(401).json({ error: 'Não autorizado' });

  const { empresaId } = session.user as any;
  const { tipo, formato, dataInicio, dataFim, filtros } = req.body;

  if (!tipo || !formato) {
    return res.status(400).json({ error: 'Tipo e formato são obrigatórios' });
  }

  const tiposValidos = ['FATURACAO', 'DESPESAS', 'PAGAMENTOS', 'FUNCIONARIOS', 'STOCK', 'FLUXO_CAIXA', 'CLIENTES', 'FORNECEDORES'];
  if (!tiposValidos.includes(tipo)) {
    return res.status(400). json({ error: 'Tipo de relatório inválido' });
  }

  const formatosValidos = ['PDF', 'EXCEL'];
  if (!formatosValidos.includes(formato)) {
    return res.status(400).json({ error: 'Formato inválido' });
  }

  try {
    const inicio = dataInicio ? new Date(dataInicio) : new Date(new Date().getFullYear(), 0, 1);
    const fim = dataFim ? new Date(dataFim) : new Date();

    let dados: any[] = [];
    let titulo = '';
    let colunas: string[] = [];

    switch (tipo) {
      case 'FATURACAO':
        titulo = 'Relatório de Faturação';
        dados = await prisma.fatura.findMany({
          where: {
            empresaId,
            dataEmissao: { gte: inicio, lte: fim },
            estado: { not: 'RASCUNHO' },
            ...(filtros?.estado ? { estado: filtros.estado } : {}),
            ...(filtros?.clienteId ? { clienteId: filtros.clienteId } : {})
          },
          include: { cliente: true, itens: { include: { produto: true } } },
          orderBy: { dataEmissao: 'desc' }
        });
        colunas = ['Número', 'Data Emissão', 'Cliente', 'Subtotal', 'Imposto', 'Desconto', 'Total', 'Pago', 'Estado', 'Vencimento'];
        break;

      case 'DESPESAS':
        titulo = 'Relatório de Despesas';
        dados = await prisma.despesa.findMany({
          where: {
            empresaId,
            data: { gte: inicio, lte: fim },
            ...(filtros?.categoriaId ? { categoriaId: filtros.categoriaId } : {}),
            ...(filtros?.fornecedorId ? { fornecedorId: filtros.fornecedorId } : {})
          },
          include: { categoria: true, fornecedor: true },
          orderBy: { data: 'desc' }
        });
        colunas = ['Data', 'Descrição', 'Categoria', 'Fornecedor', 'Valor', 'Método Pagamento', 'Referência'];
        break;

      case 'PAGAMENTOS':
        titulo = 'Relatório de Pagamentos';
        dados = await prisma.pagamento.findMany({
          where: {
            empresaId,
            dataPagamento: { gte: inicio, lte: fim },
            ...(filtros?.metodo ? { metodo: filtros.metodo } : {}),
            ...(filtros?.clienteId ? { clienteId: filtros.clienteId } : {})
          },
          include: { fatura: true, cliente: true },
          orderBy: { dataPagamento: 'desc' }
        });
        colunas = ['Data Pagamento', 'Fatura', 'Cliente', 'Valor', 'Método', 'Referência', 'Estado'];
        break;

      case 'FUNCIONARIOS':
        titulo = 'Relatório de Funcionários';
        dados = await prisma.funcionario.findMany({
          where: {
            empresaId,
            ...(filtros?.ativo !== undefined ? { ativo: filtros.ativo } : {}),
            ...(filtros?.departamentoId ? { departamentoId: filtros.departamentoId } : {}),
            ...(filtros?.cargoId ? { cargoId: filtros.cargoId } : {})
          },
          include: { departamento: true, cargo: true },
          orderBy: { nome: 'asc' }
        });
        colunas = ['Nº', 'Nome', 'Cargo', 'Departamento', 'Salário Base', 'Subsídios', 'Admissão', 'Estado'];
        break;

      case 'STOCK':
        titulo = 'Relatório de Stock';
        dados = await prisma.produto.findMany({
          where: {
            empresaId,
            ...(filtros?.categoriaId ? { categoriaId: filtros.categoriaId } : {}),
            ...(filtros?.stockBaixo ? { stock: { lte: prisma.produto.fields.stockMinimo } } : {})
          },
          include: { categoria: true },
          orderBy: { nome: 'asc' }
        });
        colunas = ['Código', 'Nome', 'Categoria', 'Stock', 'Stock Mín.', 'Preço Custo', 'Preço Venda', 'Valor Stock'];
        break;

      case 'FLUXO_CAIXA':
        titulo = 'Relatório de Fluxo de Caixa';
        dados = await prisma.movimentoCaixa.findMany({
          where: {
            empresaId,
            data: { gte: inicio, lte: fim },
            ...(filtros?.tipo ? { tipo: filtros.tipo } : {}),
            ...(filtros?.categoria ? { categoria: filtros.categoria } : {})
          },
          orderBy: { data: 'desc' }
        });
        colunas = ['Data', 'Tipo', 'Valor', 'Descrição', 'Categoria', 'Método Pagamento', 'Referência'];
        break;

      case 'CLIENTES':
        titulo = 'Relatório de Clientes';
        dados = await prisma.cliente.findMany({
          where: {
            empresaId,
            ...(filtros?.ativo !== undefined ? { ativo: filtros.ativo } : {})
          },
          include: {
            faturas: { where: { estado: { in: ['PENDENTE', 'VENCIDA'] } } }
          },
          orderBy: { nome: 'asc' }
        });
        colunas = ['Nome', 'Email', 'Telefone', 'NIF', 'Cidade', 'Total Faturado', 'Em Dívida', 'Estado'];
        break;

      case 'FORNECEDORES':
        titulo = 'Relatório de Fornecedores';
        dados = await prisma.fornecedor.findMany({
          where: {
            empresaId,
            ...(filtros?.ativo !== undefined ? { ativo: filtros.ativo } : {})
          },
          include: { despesas: true },
          orderBy: { nome: 'asc' }
        });
        colunas = ['Nome', 'Email', 'Telefone', 'NIF', 'Cidade', 'Total Despesas', 'Estado'];
        break;
    }

    // Guardar log do relatório
    await prisma.relatorio.create({
      data: {
        empresaId,
        tipo,
        formato,
        dataInicio: inicio,
        dataFim: fim,
        quantidadeRegistros: dados.length
      }
    });

    if (formato === 'EXCEL') {
      const worksheetData = dados.map(item => {
        switch (tipo) {
          case 'FATURACAO':
            return {
              'Número': item.numero,
              'Data Emissão': new Date(item.dataEmissao).toLocaleDateString('pt-AO'),
              'Cliente': item.cliente?.nome || 'N/A',
              'Subtotal': Number(item.subtotal),
              'Imposto': Number(item.imposto),
              'Desconto': Number(item.desconto),
              'Total': Number(item.total),
              'Pago': Number(item.valorPago || 0),
              'Estado': item.estado,
              'Vencimento': item.dataVencimento ? new Date(item.dataVencimento).toLocaleDateString('pt-AO') : '-'
            };
          case 'DESPESAS':
            return {
              'Data': new Date(item.data).toLocaleDateString('pt-AO'),
              'Descrição': item.descricao,
              'Categoria': item.categoria?.nome || 'N/A',
              'Fornecedor': item.fornecedor?.nome || 'N/A',
              'Valor': Number(item.valor),
              'Método Pagamento': item.metodoPagamento,
              'Referência': item.referencia || '-'
            };
          case 'PAGAMENTOS':
            return {
              'Data Pagamento': new Date(item.dataPagamento).toLocaleDateString('pt-AO'),
              'Fatura': item.fatura?.numero || 'N/A',
              'Cliente': item.cliente?.nome || 'N/A',
              'Valor': Number(item.valor),
              'Método': item.metodo,
              'Referência': item.referencia || '-',
              'Estado': item.estado
            };
          case 'FUNCIONARIOS':
            return {
              'Nº': item.numeroFuncionario || '-',
              'Nome': item.nome,
              'Cargo': item.cargo?.nome || 'N/A',
              'Departamento': item.departamento?.nome || 'N/A',
              'Salário Base': Number(item.salarioBase || 0),
              'Subsídios': Number(item.subsidioAlimentacao || 0) + Number(item.subsidioTransporte || 0),
              'Admissão': item.dataAdmissao ? new Date(item.dataAdmissao).toLocaleDateString('pt-AO') : '-',
              'Estado': item.ativo ? 'Ativo' : 'Inativo'
            };
          case 'STOCK':
            return {
              'Código': item.codigo,
              'Nome': item.nome,
              'Categoria': item.categoria?.nome || 'N/A',
              'Stock': item.stock,
              'Stock Mín.': item.stockMinimo,
              'Preço Custo': Number(item.precoCusto),
              'Preço Venda': Number(item.precoVenda),
              'Valor Stock': Number(item.stock * item.precoVenda)
            };
          case 'FLUXO_CAIXA':
            return {
              'Data': new Date(item.data).toLocaleDateString('pt-AO'),
              'Tipo': item.tipo,
              'Valor': Number(item.valor),
              'Descrição': item.descricao,
              'Categoria': item.categoria,
              'Método Pagamento': item.metodoPagamento || '-',
              'Referência': item.referencia || '-'
            };
          case 'CLIENTES':
            const totalFaturado = item.faturas?.reduce((sum: number, f: any) => sum + Number(f.total), 0) || 0;
            const emDivida = item.faturas?.reduce((sum: number, f: any) => sum + Number(f.total) - Number(f.valorPago || 0), 0) || 0;
            return {
              'Nome': item.nome,
              'Email': item.email || '-',
              'Telefone': item.telefone || '-',
              'NIF': item.nif || '-',
              'Cidade': item.cidade || '-',
              'Total Faturado': totalFaturado,
              'Em Dívida': emDivida,
              'Estado': item.ativo ? 'Ativo' : 'Inativo'
            };
          case 'FORNECEDORES':
            const totalDespesas = item.despesas?.reduce((sum: number, d: any) => sum + Number(d.valor), 0) || 0;
            return {
              'Nome': item.nome,
              'Email': item.email || '-',
              'Telefone': item.telefone || '-',
              'NIF': item.nif || '-',
              'Cidade': item.cidade || '-',
              'Total Despesas': totalDespesas,
              'Estado': item.ativo ? 'Ativo' : 'Inativo'
            };
          default:
            return item;
        }
      });

      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(worksheetData);

      // Ajustar larguras das colunas
      const colWidths = colunas.map(() => ({ wch: 18 }));
      ws['!cols'] = colWidths;

      XLSX.utils.book_append_sheet(wb, ws, tipo);

      const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="${tipo}_${new Date().toISOString().split('T')[0]}.xlsx"`);
      return res.send(buf);

    } else if (formato === 'PDF') {
      const doc = new PDFDocument({ margin: 40, size: 'A4' });
      const buffers: Buffer[] = [];

      doc.on('data', (chunk: Buffer) => buffers.push(chunk));
      doc.on('end', () => {
        const pdfData = Buffer.concat(buffers);
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="${tipo}_${new Date().toISOString().split('T')[0]}.pdf"`);
        res.send(pdfData);
      });

      // Cabeçalho
      const empresa = await prisma.empresa.findUnique({ where: { id: empresaId } });

      // Fundo do cabeçalho
      doc.rect(0, 0, doc.page.width, 80).fill('#1e40af');
      doc.fillColor('white').fontSize(20).font('Helvetica-Bold');
      doc.text(titulo.toUpperCase(), 40, 25, { align: 'center' });
      doc.fontSize(10).font('Helvetica');
      doc.text(empresa?.nome || 'KAYANUA SOFT', { align: 'center' });
      doc.text(`NIF: ${empresa?.nif || '---'} | Período: ${inicio.toLocaleDateString('pt-AO')} - ${fim.toLocaleDateString('pt-AO')}`, { align: 'center' });
      doc.text(`Gerado em: ${new Date().toLocaleString('pt-AO')}`, { align: 'center' });

      doc.fillColor('#0f172a').fontSize(10);
      doc.y = 100;

      // Resumo
      const total = dados.reduce((sum, item) => {
        let val = 0;
        switch (tipo) {
          case 'FATURACAO': val = Number(item.total); break;
          case 'DESPESAS': val = Number(item.valor); break;
          case 'PAGAMENTOS': val = Number(item.valor); break;
          case 'STOCK': val = Number(item.stock * item.precoVenda); break;
          case 'FUNCIONARIOS': val = Number(item.salarioBase || 0); break;
          case 'FLUXO_CAIXA': val = Number(item.valor); break;
          case 'CLIENTES': val = item.faturas?.reduce((s: number, f: any) => s + Number(f.total), 0) || 0; break;
          case 'FORNECEDORES': val = item.despesas?.reduce((s: number, d: any) => s + Number(d.valor), 0) || 0; break;
        }
        return sum + val;
      }, 0);

      doc.fontSize(11).font('Helvetica-Bold');
      doc.text(`Total Geral: ${total.toLocaleString('pt-AO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Kz`, { align: 'right' });
      doc.text(`Total Registos: ${dados.length}`, { align: 'right' });
      doc.moveDown();

      // Tabela
      const tableTop = doc.y;
      const colWidth = 520 / colunas.length;

      // Cabeçalho da tabela
      doc.rect(35, tableTop, 520, 22).fill('#1e40af').stroke('#1e40af');
      doc.fillColor('white').fontSize(8).font('Helvetica-Bold');
      colunas.forEach((col, i) => {
        doc.text(col, 40 + i * colWidth, tableTop + 6, { width: colWidth - 5 });
      });

      let y = tableTop + 26;
      doc.fillColor('#0f172a').fontSize(7).font('Helvetica');

      dados.forEach((item, idx) => {
        if (y > 730) {
          doc.addPage();
          y = 50;
          // Repetir cabeçalho
          doc.rect(35, y, 520, 22).fill('#1e40af').stroke('#1e40af');
          doc.fillColor('white').fontSize(8).font('Helvetica-Bold');
          colunas.forEach((col, i) => {
            doc.text(col, 40 + i * colWidth, y + 6, { width: colWidth - 5 });
          });
          y += 26;
          doc.fillColor('#0f172a').fontSize(7).font('Helvetica');
        }

        if (idx % 2 === 0) {
          doc.rect(35, y - 2, 520, 16).fill('#f8fafc').stroke('#f1f5f9');
        }

        let valores: string[] = [];
        switch (tipo) {
          case 'FATURACAO':
            valores = [
              item.numero,
              new Date(item.dataEmissao).toLocaleDateString('pt-AO'),
              truncar(item.cliente?.nome, 15),
              Number(item.subtotal).toFixed(2),
              Number(item.imposto).toFixed(2),
              Number(item.desconto).toFixed(2),
              Number(item.total).toFixed(2),
              Number(item.valorPago || 0).toFixed(2),
              item.estado,
              item.dataVencimento ? new Date(item.dataVencimento).toLocaleDateString('pt-AO') : '-'
            ];
            break;
          case 'DESPESAS':
            valores = [
              new Date(item.data).toLocaleDateString('pt-AO'),
              truncar(item.descricao, 20),
              truncar(item.categoria?.nome, 12),
              truncar(item.fornecedor?.nome, 12),
              Number(item.valor).toFixed(2),
              item.metodoPagamento,
              item.referencia || '-'
            ];
            break;
          case 'PAGAMENTOS':
            valores = [
              new Date(item.dataPagamento).toLocaleDateString('pt-AO'),
              item.fatura?.numero || '-',
              truncar(item.cliente?.nome, 15),
              Number(item.valor).toFixed(2),
              item.metodo,
              item.referencia || '-',
              item.estado
            ];
            break;
          case 'FUNCIONARIOS':
            valores = [
              item.numeroFuncionario || '-',
              truncar(item.nome, 18),
              truncar(item.cargo?.nome, 12),
              truncar(item.departamento?.nome, 12),
              Number(item.salarioBase || 0).toFixed(2),
              (Number(item.subsidioAlimentacao || 0) + Number(item.subsidioTransporte || 0)).toFixed(2),
              item.dataAdmissao ? new Date(item.dataAdmissao).toLocaleDateString('pt-AO') : '-',
              item.ativo ? 'Ativo' : 'Inativo'
            ];
            break;
          case 'STOCK':
            valores = [
              item.codigo,
              truncar(item.nome, 18),
              truncar(item.categoria?.nome, 12),
              item.stock.toString(),
              item.stockMinimo.toString(),
              Number(item.precoCusto).toFixed(2),
              Number(item.precoVenda).toFixed(2),
              Number(item.stock * item.precoVenda).toFixed(2)
            ];
            break;
          case 'FLUXO_CAIXA':
            valores = [
              new Date(item.data).toLocaleDateString('pt-AO'),
              item.tipo,
              Number(item.valor).toFixed(2),
              truncar(item.descricao, 20),
              item.categoria,
              item.metodoPagamento || '-',
              item.referencia || '-'
            ];
            break;
          case 'CLIENTES':
            const tf = item.faturas?.reduce((s: number, f: any) => s + Number(f.total), 0) || 0;
            const ed = item.faturas?.reduce((s: number, f: any) => s + Number(f.total) - Number(f.valorPago || 0), 0) || 0;
            valores = [
              truncar(item.nome, 18),
              item.email || '-',
              item.telefone || '-',
              item.nif || '-',
              item.cidade || '-',
              tf.toFixed(2),
              ed.toFixed(2),
              item.ativo ? 'Ativo' : 'Inativo'
            ];
            break;
          case 'FORNECEDORES':
            const td = item.despesas?.reduce((s: number, d: any) => s + Number(d.valor), 0) || 0;
            valores = [
              truncar(item.nome, 18),
              item.email || '-',
              item.telefone || '-',
              item.nif || '-',
              item.cidade || '-',
              td.toFixed(2),
              item.ativo ? 'Ativo' : 'Inativo'
            ];
            break;
          default:
            valores = [];
        }

        valores.forEach((val, i) => {
          doc.text(String(val), 40 + i * colWidth, y, { width: colWidth - 5 });
        });
        y += 16;
      });

      // Rodapé
      const pageHeight = doc.page.height;
      doc.fontSize(7).fillColor('#94a3b8');
      doc.text(`KAYANUA SOFT - Documento gerado em ${new Date().toLocaleString('pt-AO')}`, 40, pageHeight - 40, { align: 'center' });

      doc.end();
    }

  } catch (error: any) {
    console.error('Erro relatório:', error);
    return res.status(500).json({ error: 'Erro ao gerar relatório', detalhes: error.message });
  }
}

function truncar(texto: string | undefined, maximo: number): string {
  if (!texto) return '';
  if (texto.length <= maximo) return texto;
  return texto.substring(0, maximo) + '...';
}
