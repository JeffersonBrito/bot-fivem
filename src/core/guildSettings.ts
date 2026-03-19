import { WhitelistMode } from '@prisma/client';
import { prisma } from '../db/prisma.js';

const defaultAutoQuestions = [
  {
    order: 1,
    prompt: 'Qual é a principal regra em um servidor de Roleplay (RP)?',
    optionA: 'Usar hacks para ter vantagem.',
    optionB: 'Sempre manter o personagem (não quebrar o RP).',
    optionC: 'Ficar pulando e gritando no meio da cidade.',
    optionD: 'Ignorar outras pessoas e jogar sozinho.',
    correct: 'B'
  },
  {
    order: 2,
    prompt: 'O que significa Metagaming?',
    optionA: 'Usar informações que seu personagem não saberia.',
    optionB: 'Conversar normal no voice sem contexto.',
    optionC: 'Ignorar regras da staff.',
    optionD: 'Trocar roupa no jogo.',
    correct: 'A'
  },
  {
    order: 3,
    prompt: 'O que é Powergaming?',
    optionA: 'Forçar ações irreais sem reação do outro.',
    optionB: 'Jogar com respeito e coerência.',
    optionC: 'Dirigir respeitando trânsito.',
    optionD: 'Pedir ajuda no Discord.',
    correct: 'A'
  }
];

const defaultTextQuestions = [
  { order: 1, prompt: 'Fale seu nome, idade e nome do personagem.' },
  { order: 2, prompt: 'Explique o que é Metagaming e Powergaming.' },
  { order: 3, prompt: 'Descreva uma situação de RP de assalto coerente.' }
];

export async function ensureGuildSettings(guildId: string, guildName: string) {
  const guild = await prisma.guildSettings.upsert({
    where: { id: guildId },
    update: { guildName },
    create: {
      id: guildId,
      guildName,
      whitelistMode: WhitelistMode.AUTO,
      whitelistPassPercent: 70
    }
  });

  const autoCount = await prisma.whitelistAutoQuestion.count({ where: { guildId } });
  if (autoCount === 0) {
    await prisma.whitelistAutoQuestion.createMany({
      data: defaultAutoQuestions.map((q) => ({ guildId, ...q }))
    });
  }

  const textCount = await prisma.whitelistTextQuestion.count({ where: { guildId } });
  if (textCount === 0) {
    await prisma.whitelistTextQuestion.createMany({
      data: defaultTextQuestions.map((q) => ({ guildId, ...q }))
    });
  }

  return guild;
}
