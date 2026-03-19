import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  EmbedBuilder,
  ModalBuilder,
  PermissionsBitField,
  TextInputBuilder,
  TextInputStyle,
  type ButtonInteraction,
  type ChatInputCommandInteraction,
  type Client,
  type ModalSubmitInteraction
} from 'discord.js';
import { LogType, SubmissionStatus, WhitelistMode } from '@prisma/client';
import { ensureGuildSettings } from '../../core/guildSettings.js';
import { prisma } from '../../db/prisma.js';
import { errEmbed, okEmbed } from '../../utils/embeds.js';
import { ROLE_KEYS, CHANNEL_KEYS } from '../../core/constants.js';
import { clearSession, getSession, setSession } from './sessionStore.js';
import { pushLogToChannel, writeAuditLog } from '../logs/audit.js';

function autoQuestionEmbed(question: any, index: number, total: number): EmbedBuilder {
  return new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle(`Whitelist Automatica (${index + 1}/${total})`)
    .setDescription(question.prompt)
    .addFields(
      { name: 'A', value: question.optionA, inline: false },
      { name: 'B', value: question.optionB, inline: false },
      { name: 'C', value: question.optionC, inline: false },
      { name: 'D', value: question.optionD, inline: false }
    );
}

function answerRow() {
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId('wl:auto:A').setLabel('A').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('wl:auto:B').setLabel('B').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('wl:auto:C').setLabel('C').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('wl:auto:D').setLabel('D').setStyle(ButtonStyle.Primary)
  );
}

export async function handleWhitelistCommand(client: Client, interaction: ChatInputCommandInteraction) {
  if (!interaction.guildId || !interaction.guild) return;

  const settings = await ensureGuildSettings(interaction.guildId, interaction.guild.name);
  if (!settings.whitelistEnabled) {
    await interaction.reply({ embeds: [errEmbed('Whitelist desativada no momento.')], ephemeral: true });
    return;
  }

  if (settings.whitelistMode === WhitelistMode.RELEASE_ONLY) {
    await interaction.reply({
      embeds: [okEmbed('Servidor em modo Apenas Liberacao. Siga para o canal de liberacao configurado.')],
      ephemeral: true
    });
    return;
  }

  if (settings.whitelistMode === WhitelistMode.STAFF) {
    const modal = new ModalBuilder().setCustomId('wl:staff:submit').setTitle('Whitelist por Analise');

    const questions = await prisma.whitelistTextQuestion.findMany({
      where: { guildId: interaction.guildId },
      orderBy: { order: 'asc' },
      take: 3
    });

    const rows = questions.map((q) => {
      const input = new TextInputBuilder()
        .setCustomId(`q_${q.order}`)
        .setLabel(q.prompt.slice(0, 45))
        .setStyle(TextInputStyle.Paragraph)
        .setRequired(true)
        .setMinLength(8)
        .setMaxLength(900);

      return new ActionRowBuilder<TextInputBuilder>().addComponents(input);
    });

    modal.addComponents(rows);
    await interaction.showModal(modal);
    return;
  }

  const existing = getSession(interaction.guildId, interaction.user.id);
  if (existing) {
    await interaction.reply({ embeds: [errEmbed('Voce ja possui whitelist em andamento.')], ephemeral: true });
    return;
  }

  const questions = await prisma.whitelistAutoQuestion.findMany({
    where: { guildId: interaction.guildId },
    orderBy: { order: 'asc' }
  });

  if (questions.length === 0) {
    await interaction.reply({ embeds: [errEmbed('Nao existem perguntas automáticas configuradas.')], ephemeral: true });
    return;
  }

  const submission = await prisma.whitelistSubmission.create({
    data: {
      guildId: interaction.guildId,
      userId: interaction.user.id,
      username: interaction.user.username,
      mode: WhitelistMode.AUTO,
      status: SubmissionStatus.PENDING
    }
  });

  setSession({
    guildId: interaction.guildId,
    userId: interaction.user.id,
    submissionId: submission.id,
    index: 0,
    correctCount: 0
  });

  await interaction.reply({
    embeds: [autoQuestionEmbed(questions[0], 0, questions.length)],
    components: [answerRow()],
    ephemeral: true
  });
}

export async function handleWhitelistAutoButton(client: Client, interaction: ButtonInteraction) {
  if (!interaction.guildId || !interaction.guild) return;
  const session = getSession(interaction.guildId, interaction.user.id);

  if (!session) {
    await interaction.reply({ embeds: [errEmbed('Nenhuma whitelist ativa encontrada.')], ephemeral: true });
    return;
  }

  const selected = interaction.customId.split(':').pop() ?? 'A';
  const questions = await prisma.whitelistAutoQuestion.findMany({
    where: { guildId: interaction.guildId },
    orderBy: { order: 'asc' }
  });

  const current = questions[session.index];
  if (!current) {
    clearSession(interaction.guildId, interaction.user.id);
    await interaction.reply({ embeds: [errEmbed('Sessao invalida. Inicie novamente.')], ephemeral: true });
    return;
  }

  const optionMap: Record<string, string> = {
    A: current.optionA,
    B: current.optionB,
    C: current.optionC,
    D: current.optionD
  };

  const isCorrect = selected === current.correct;

  await prisma.whitelistAnswer.create({
    data: {
      submissionId: session.submissionId,
      question: current.prompt,
      answer: optionMap[selected] ?? selected,
      isCorrect
    }
  });

  session.index += 1;
  if (isCorrect) session.correctCount += 1;

  if (session.index < questions.length) {
    setSession(session);
    await interaction.update({
      embeds: [autoQuestionEmbed(questions[session.index], session.index, questions.length)],
      components: [answerRow()]
    });
    return;
  }

  const scorePercent = Math.round((session.correctCount / questions.length) * 100);
  const settings = await prisma.guildSettings.findUniqueOrThrow({ where: { id: interaction.guildId } });
  const approved = scorePercent >= settings.whitelistPassPercent;

  await prisma.whitelistSubmission.update({
    where: { id: session.submissionId },
    data: {
      scorePercent,
      status: approved ? SubmissionStatus.APPROVED : SubmissionStatus.REJECTED,
      reviewedAt: new Date(),
      reviewedById: 'AUTO'
    }
  });

  if (approved && interaction.member && 'roles' in interaction.member) {
    const roleConfig = await prisma.roleConfig.findUnique({
      where: { guildId_key: { guildId: interaction.guildId, key: ROLE_KEYS.APPROVED_AUTO } }
    });

    if (roleConfig) {
      await interaction.guild.members
        .fetch(interaction.user.id)
        .then((m) => m.roles.add(roleConfig.roleId))
        .catch(() => null);
    }
  }

  await writeAuditLog({
    guildId: interaction.guildId,
    actorId: interaction.user.id,
    type: approved ? LogType.WHITELIST_APPROVED : LogType.WHITELIST_REJECTED,
    description: `Whitelist automática finalizada com ${scorePercent}%`
  });

  await pushLogToChannel(
    client,
    interaction.guildId,
    `${approved ? '✅' : '❌'} ${interaction.user} finalizou whitelist automática com **${scorePercent}%**.`
  );

  clearSession(interaction.guildId, interaction.user.id);

  await interaction.update({
    embeds: [
      okEmbed(
        approved
          ? `Aprovado! Você acertou **${scorePercent}%** e foi liberado para próxima etapa.`
          : `Reprovado. Você acertou **${scorePercent}%**. Tente novamente.`
      )
    ],
    components: []
  });
}

export async function handleWhitelistStaffModal(client: Client, interaction: ModalSubmitInteraction) {
  if (!interaction.guildId || !interaction.guild || interaction.customId !== 'wl:staff:submit') return;

  const questions = await prisma.whitelistTextQuestion.findMany({
    where: { guildId: interaction.guildId },
    orderBy: { order: 'asc' },
    take: 3
  });

  const submission = await prisma.whitelistSubmission.create({
    data: {
      guildId: interaction.guildId,
      userId: interaction.user.id,
      username: interaction.user.username,
      mode: WhitelistMode.STAFF,
      status: SubmissionStatus.PENDING
    }
  });

  for (const q of questions) {
    const value = interaction.fields.getTextInputValue(`q_${q.order}`);
    await prisma.whitelistAnswer.create({
      data: {
        submissionId: submission.id,
        question: q.prompt,
        answer: value
      }
    });
  }

  const reviewChannelConfig = await prisma.channelConfig.findUnique({
    where: { guildId_key: { guildId: interaction.guildId, key: CHANNEL_KEYS.WHITELIST_REVIEW } }
  });

  if (reviewChannelConfig) {
    const channel = await interaction.guild.channels.fetch(reviewChannelConfig.channelId).catch(() => null);
    if (channel && channel.type === ChannelType.GuildText) {
      const answers = await prisma.whitelistAnswer.findMany({ where: { submissionId: submission.id } });
      const embed = new EmbedBuilder()
        .setColor(0xf1c40f)
        .setTitle('Nova Whitelist para Análise')
        .setDescription(`Usuário: <@${interaction.user.id}>\nID: ${submission.id}`)
        .addFields(
          answers.map((a, idx) => ({ name: `Q${idx + 1}: ${a.question.slice(0, 60)}`, value: a.answer.slice(0, 1024) }))
        );

      const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder().setCustomId(`wl:review:approve:${submission.id}`).setLabel('Aprovar').setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId(`wl:review:reject:${submission.id}`).setLabel('Reprovar').setStyle(ButtonStyle.Danger)
      );

      await channel.send({ embeds: [embed], components: [row] });
    }
  }

  await writeAuditLog({
    guildId: interaction.guildId,
    actorId: interaction.user.id,
    type: LogType.WHITELIST_SUBMITTED,
    description: `Whitelist de análise enviada (${submission.id})`
  });

  await interaction.reply({ embeds: [okEmbed('Whitelist enviada para análise da staff.')], ephemeral: true });
}

export async function handleWhitelistReviewButton(client: Client, interaction: ButtonInteraction) {
  if (!interaction.guildId || !interaction.guild) return;

  const [_, __, action, submissionId] = interaction.customId.split(':');
  if (!submissionId) return;

  const member = interaction.member;
  const isAdmin = interaction.memberPermissions?.has(PermissionsBitField.Flags.Administrator) ?? false;

  const staffRole = await prisma.roleConfig.findUnique({
    where: { guildId_key: { guildId: interaction.guildId, key: ROLE_KEYS.STAFF_REVIEW } }
  });

  const hasStaffRole =
    !!staffRole && !!member && 'roles' in member && (member.roles as any).cache?.has(staffRole.roleId) === true;

  if (!isAdmin && !hasStaffRole) {
    await interaction.reply({ embeds: [errEmbed('Sem permissão para analisar whitelist.')], ephemeral: true });
    return;
  }

  const submission = await prisma.whitelistSubmission.findUnique({ where: { id: submissionId } });
  if (!submission || submission.status !== SubmissionStatus.PENDING) {
    await interaction.reply({ embeds: [errEmbed('Essa whitelist já foi analisada.')], ephemeral: true });
    return;
  }

  const approved = action === 'approve';

  await prisma.whitelistSubmission.update({
    where: { id: submission.id },
    data: {
      status: approved ? SubmissionStatus.APPROVED : SubmissionStatus.REJECTED,
      reviewedById: interaction.user.id,
      reviewedAt: new Date()
    }
  });

  if (approved) {
    const role = await prisma.roleConfig.findUnique({
      where: { guildId_key: { guildId: interaction.guildId, key: ROLE_KEYS.APPROVED_AUTO } }
    });

    if (role) {
      await interaction.guild.members
        .fetch(submission.userId)
        .then((m) => m.roles.add(role.roleId))
        .catch(() => null);
    }
  }

  await writeAuditLog({
    guildId: interaction.guildId,
    actorId: interaction.user.id,
    type: approved ? LogType.WHITELIST_APPROVED : LogType.WHITELIST_REJECTED,
    description: `Whitelist ${submission.id} ${approved ? 'aprovada' : 'reprovada'} pela staff`
  });

  await pushLogToChannel(
    client,
    interaction.guildId,
    `${approved ? '✅' : '❌'} ${interaction.user} ${approved ? 'aprovou' : 'reprovou'} whitelist de <@${submission.userId}>.`
  );

  await interaction.update({
    content: `Análise finalizada por ${interaction.user}. Resultado: ${approved ? 'APROVADO' : 'REPROVADO'}`,
    components: []
  });
}
