import { NextApiRequest, NextApiResponse } from 'next';
import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '../auth/[...nextauth]';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await getServerSession(req, res, authOptions);
  if (!session) return res.status(401).json({ error: 'Não autorizado' });

  const { empresaId } = session.user as any;

  if (req.method === 'GET') {
    try {
      const configuracoes = await prisma.configuracao.findMany({
        where: { empresaId }
      });

      const empresa = await prisma.empresa.findUnique({
        where: { id: empresaId }
      });

      return res.status(200).json({
        configuracoes,
        empresa
      });
    } catch (error: any) {
      return res.status(500).json({ error: 'Erro ao buscar configurações', detalhes: error.message });
    }
  }

  if (req.method === 'PUT') {
    try {
      const { empresa, configuracoes } = req.body;

      if (empresa) {
        await prisma.empresa.update({
          where: { id: empresaId },
          data: {
            nome: empresa.nome,
            nif: empresa.nif,
            email: empresa.email,
            telefone: empresa.telefone,
            endereco: empresa.endereco,
            cidade: empresa.cidade,
            provincia: empresa.provincia,
            sector: empresa.sector,
            moeda: empresa.moeda
          }
        });
      }

      if (configuracoes && Array.isArray(configuracoes)) {
        for (const config of configuracoes) {
          await prisma.configuracao.upsert({
            where: { id: config.id || 'novo' },
            update: { valor: config.valor },
            create: {
              empresaId,
              chave: config.chave,
              valor: config.valor,
              descricao: config.descricao
            }
          });
        }
      }

      return res.status(200).json({ sucesso: true, mensagem: 'Configurações atualizadas' });
    } catch (error: any) {
      return res.status(500).json({ error: 'Erro ao atualizar configurações', detalhes: error.message });
    }
  }

  return res.status(405).json({ error: 'Método não permitido' });
}
