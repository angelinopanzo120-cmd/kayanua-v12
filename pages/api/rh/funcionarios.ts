import { NextApiRequest, NextApiResponse } from 'next';
import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '../auth/[...nextauth]';
import { calcularSalarioLiquido, gerarNumeroFuncionario } from '@/lib/utils';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await getServerSession(req, res, authOptions);
  if (!session) return res.status(401).json({ error: 'Não autorizado' });

  const { empresaId } = session.user as any;

  if (req.method === 'GET') {
    try {
      const { ativo, departamentoId, cargoId, busca, pagina = '1', porPagina = '20' } = req.query;

      const where: any = { empresaId };
      if (ativo !== undefined) where.ativo = ativo === 'true';
      if (departamentoId) where.departamentoId = departamentoId;
      if (cargoId) where.cargoId = cargoId;
      if (busca) {
        where.OR = [
          { nome: { contains: busca as string, mode: 'insensitive' } },
          { numeroFuncionario: { contains: busca as string } },
          { bi: { contains: busca as string } }
        ];
      }

      const skip = (parseInt(pagina as string) - 1) * parseInt(porPagina as string);

      const [funcionarios, total] = await Promise.all([
        prisma.funcionario.findMany({
          where,
          include: {
            departamento: true,
            cargo: true,
            documentos: { take: 5, orderBy: { createdAt: 'desc' } }
          },
          orderBy: { nome: 'asc' },
          skip,
          take: parseInt(porPagina as string)
        }),
        prisma.funcionario.count({ where })
      ]);

      // Calcular salários
      const funcionariosComSalario = funcionarios.map(f => {
        const salario = calcularSalarioLiquido(
          Number(f.salarioBase),
          Number(f.subsidioAlimentacao),
          Number(f.subsidioTransporte),
          Number(f.outrasRemuneracoes)
        );
        return { ...f, salario };
      });

      // Estatísticas
      const stats = {
        totalAtivos: await prisma.funcionario.count({ where: { empresaId, ativo: true } }),
        totalInativos: await prisma.funcionario.count({ where: { empresaId, ativo: false } }),
        folhaSalarial: funcionariosComSalario
          .filter(f => f.ativo)
          .reduce((sum, f) => sum + f.salario.bruto, 0),
        porDepartamento: await prisma.funcionario.groupBy({
          by: ['departamentoId'],
          where: { empresaId, ativo: true },
          _count: { id: true }
        })
      };

      return res.status(200).json({
        funcionarios: funcionariosComSalario,
        estatisticas: stats,
        paginacao: {
          pagina: parseInt(pagina as string),
          porPagina: parseInt(porPagina as string),
          total,
          totalPaginas: Math.ceil(total / parseInt(porPagina as string))
        }
      });
    } catch (error: any) {
      return res.status(500).json({ error: 'Erro ao buscar funcionários', detalhes: error.message });
    }
  }

  if (req.method === 'POST') {
    try {
      const dados = req.body;

      if (!dados.nome || !dados.salarioBase) {
        return res.status(400).json({ error: 'Nome e salário base são obrigatórios' });
      }

      const totalFuncionarios = await prisma.funcionario.count({ where: { empresaId } });

      const funcionario = await prisma.funcionario.create({
        data: {
          empresaId,
          numeroFuncionario: gerarNumeroFuncionario(empresaId, totalFuncionarios + 1),
          nome: dados.nome,
          email: dados.email || null,
          telefone: dados.telefone || null,
          bi: dados.bi || null,
          dataEmissaoBI: dados.dataEmissaoBI ? new Date(dados.dataEmissaoBI) : null,
          dataNascimento: dados.dataNascimento ? new Date(dados.dataNascimento) : null,
          genero: dados.genero || null,
          estadoCivil: dados.estadoCivil || null,
          nacionalidade: dados.nacionalidade || 'Angolana',
          morada: dados.morada || null,
          habilitacoes: dados.habilitacoes || null,
          salarioBase: parseFloat(dados.salarioBase),
          subsidioAlimentacao: parseFloat(dados.subsidioAlimentacao || 0),
          subsidioTransporte: parseFloat(dados.subsidioTransporte || 0),
          outrasRemuneracoes: parseFloat(dados.outrasRemuneracoes || 0),
          horasSemanais: parseInt(dados.horasSemanais || 40),
          periodoExperimental: parseInt(dados.periodoExperimental || 90),
          dataAdmissao: dados.dataAdmissao ? new Date(dados.dataAdmissao) : new Date(),
          banco: dados.banco || null,
          iban: dados.iban || null,
          contaBancaria: dados.contaBancaria || null,
          nif: dados.nif || null,
          nss: dados.nss || null,
          contactoEmergencia: dados.contactoEmergencia || null,
          departamentoId: dados.departamentoId || null,
          cargoId: dados.cargoId || null,
          observacoes: dados.observacoes || null
        }
      });

      return res.status(201).json({ sucesso: true, funcionario });
    } catch (error: any) {
      return res.status(500).json({ error: 'Erro ao criar funcionário', detalhes: error.message });
    }
  }

  if (req.method === 'PUT') {
    try {
      const { id, ...dados } = req.body;

      if (!id) {
        return res.status(400).json({ error: 'ID do funcionário é obrigatório' });
      }

      const funcionario = await prisma.funcionario.update({
        where: { id },
        data: {
          ...dados,
          salarioBase: dados.salarioBase ? parseFloat(dados.salarioBase) : undefined,
          subsidioAlimentacao: dados.subsidioAlimentacao ? parseFloat(dados.subsidioAlimentacao) : undefined,
          subsidioTransporte: dados.subsidioTransporte ? parseFloat(dados.subsidioTransporte) : undefined,
          outrasRemuneracoes: dados.outrasRemuneracoes ? parseFloat(dados.outrasRemuneracoes) : undefined,
          dataNascimento: dados.dataNascimento ? new Date(dados.dataNascimento) : undefined,
          dataEmissaoBI: dados.dataEmissaoBI ? new Date(dados.dataEmissaoBI) : undefined,
          dataAdmissao: dados.dataAdmissao ? new Date(dados.dataAdmissao) : undefined,
          dataDemissao: dados.dataDemissao ? new Date(dados.dataDemissao) : undefined,
        }
      });

      return res.status(200).json({ sucesso: true, funcionario });
    } catch (error: any) {
      return res.status(500).json({ error: 'Erro ao atualizar funcionário', detalhes: error.message });
    }
  }

  return res.status(405).json({ error: 'Método não permitido' });
}
