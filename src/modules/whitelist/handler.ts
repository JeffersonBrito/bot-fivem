import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  EmbedBuilder,
  MessageFlags,
  ModalBuilder,
  PermissionFlagsBits,
  PermissionsBitField,
  TextInputBuilder,
  TextInputStyle,
  type ButtonInteraction,
  type ChatInputCommandInteraction,
  type Client,
  type Guild,
  type GuildTextBasedChannel,
  type ModalSubmitInteraction,
  type TextChannel,
} from 'discord.js';
import { LogType, SubmissionStatus, WhitelistMode } from '@prisma/client';
import { ensureGuildSettings } from '../../core/guildSettings.js';
import { prisma } from '../../db/prisma.js';
import { errEmbed, okEmbed } from '../../utils/embeds.js';
import { ROLE_KEYS, CHANNEL_KEYS } from '../../core/constants.js';
import { clearSession, getSession, setSession } from './sessionStore.js';
import { pushPlainLogToChannel, writeAuditLog } from '../logs/audit.js';

const WL_OWNER_TOPIC_PREFIX = 'allowlist-owner:';
const WL_ENTRY_TIMEOUT_MS = 3 * 60 * 1000;
const WL_ROOM_DELETE_AFTER_RESULT_MS = 10 * 1000;
const wlEntryTimeouts = new Map<string, NodeJS.Timeout>();
const wlRoomDeleteTimeouts = new Map<string, NodeJS.Timeout>();

function sanitizeChannelPart(input: string, max = 14): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, max) || 'player';
}

function buildDiscordChannelUrl(guildId: string, channelId: string): string {
  return `https://discord.com/channels/${guildId}/${channelId}`;
}

function buildAccessRoomRow(guildId: string, channelId: string) {
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setStyle(ButtonStyle.Link)
      .setLabel('Acessar Sala')
      .setURL(buildDiscordChannelUrl(guildId, channelId)),
  );
}

function buildWhitelistPanelEmbed(): EmbedBuilder {
  return new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle('📄 Sistema de Allowlist')
    .setDescription(
      '• Para iniciar sua allowlist clique no botão abaixo **Iniciar Allowlist**\n' +
      '• O bot irá criar uma sala privada para você preencher o cadastro e responder o questionário.'
    );
}

function buildWhitelistRoomEmbed(): EmbedBuilder {
  return new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle('📝 Cadastro de Allowlist')
    .setDescription(
      'Siga os passos abaixo para iniciar seu processo:\n' +
      '• Clique em **Preencher cadastro**\n' +
      '• Envie suas informações iniciais\n' +
      '• Responda o questionário nesta sala'
    )
    .addFields({
      name: '⏳ Tempo Limite',
      value: 'Se não iniciar em até **3 minutos**, a sala será fechada automaticamente.',
      inline: false,
    })
    .setFooter({ text: 'Processo individual e privado.' });
}

function buildWhitelistStatusEmbed(approved: boolean, scorePercent?: number): EmbedBuilder {
  if (approved) {
    const scoreText = scorePercent !== undefined ? `**${scorePercent}%**` : '**Aprovada pela equipe**';
    return new EmbedBuilder()
      .setColor(0x57f287)
      .setTitle('✅ Allowlist Aprovada')
      .setDescription('Seu processo foi finalizado com sucesso.')
      .addFields(
        { name: '📊 Resultado', value: scoreText, inline: true },
        { name: '🗑️ Encerramento da Sala', value: 'Esta sala será deletada em **10 segundos**.', inline: false },
      )
      .setFooter({ text: 'Bem-vindo(a)! Siga as instruções do servidor para os próximos passos.' })
      .setTimestamp();
  }

  const scoreText = scorePercent !== undefined ? `**${scorePercent}%**` : '**Reprovada pela equipe**';
  return new EmbedBuilder()
    .setColor(0xed4245)
    .setTitle('❌ Allowlist Reprovada')
    .setDescription('Seu processo foi finalizado como reprovado.')
    .addFields(
      { name: '📊 Resultado', value: scoreText, inline: true },
      { name: 'ℹ️ Próximo Passo', value: 'Revise as regras e tente novamente quando liberado.', inline: true },
      { name: '🗑️ Encerramento da Sala', value: 'Esta sala será deletada em **10 segundos**.', inline: false },
    )
    .setFooter({ text: 'Se precisar, procure a equipe de staff.' })
    .setTimestamp();
}

function buildWhitelistApprovedDmEmbed(guildName: string, scorePercent?: number): EmbedBuilder {
  const scoreLine = scorePercent !== undefined
    ? `• Desempenho: **${scorePercent}%**`
    : '• Revisão: **Aprovada pela equipe**';

  return new EmbedBuilder()
    .setColor(0x57f287)
    .setTitle('✅ Sua Allowlist foi aprovada')
    .setDescription(
      `Parabéns! Você foi aprovado(a) na allowlist de **${guildName}**.\n\n` +
      `${scoreLine}\n` +
      '• Você já pode seguir para as próximas etapas no servidor.'
    )
    .setFooter({ text: 'Nova Vitta Roleplay' })
    .setTimestamp();
}

function buildWhitelistRejectedDmEmbed(guildName: string, scorePercent?: number): EmbedBuilder {
  const scoreLine = scorePercent !== undefined
    ? `• Desempenho: **${scorePercent}%**`
    : '• Revisão: **Reprovada pela equipe**';

  return new EmbedBuilder()
    .setColor(0xed4245)
    .setTitle('❌ Sua Allowlist foi reprovada')
    .setDescription(
      `Seu processo de allowlist em **${guildName}** foi finalizado como reprovado.\n\n` +
      `${scoreLine}\n` +
      '• Revise as regras e orientações antes da próxima tentativa.'
    )
    .setFooter({ text: 'Nova Vitta Roleplay' })
    .setTimestamp();
}

function buildQuizStartedEmbed(current: any, total: number): EmbedBuilder {
  return new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle('🚀 Questionário Iniciado')
    .setDescription(
      `Você iniciou seu questionário de allowlist.\n` +
      `Total de perguntas: **${total}**\n` +
      `Primeira pergunta: **${current.prompt}**`
    )
    .setFooter({ text: 'Responda pelos botões logo abaixo.' });
}

function autoQuestionEmbed(question: any, index: number, total: number): EmbedBuilder {
  return new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle('🧠 Questionário de Allowlist')
    .setDescription(
      `**Pergunta ${index + 1} de ${total}**\n` +
      `${question.prompt}\n\n` +
      'Selecione uma alternativa abaixo:'
    )
    .addFields(
      { name: 'A', value: question.optionA, inline: true },
      { name: 'B', value: question.optionB, inline: true },
      { name: 'C', value: question.optionC, inline: true },
      { name: 'D', value: question.optionD, inline: true },
    )
    .setFooter({ text: 'Escolha com atenção. Apenas uma resposta é correta.' });
}

function answerRow() {
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId('wl:auto:A').setLabel('A').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('wl:auto:B').setLabel('B').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('wl:auto:C').setLabel('C').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('wl:auto:D').setLabel('D').setStyle(ButtonStyle.Secondary),
  );
}

function isWhitelistOwnerChannel(channel: TextChannel, userId: string): boolean {
  return channel.topic?.includes(`${WL_OWNER_TOPIC_PREFIX}${userId}`) === true;
}

function clearWhitelistEntryTimeout(channelId: string): void {
  const timeout = wlEntryTimeouts.get(channelId);
  if (timeout) {
    clearTimeout(timeout);
    wlEntryTimeouts.delete(channelId);
  }
}

function clearWhitelistRoomDeleteTimeout(channelId: string): void {
  const timeout = wlRoomDeleteTimeouts.get(channelId);
  if (timeout) {
    clearTimeout(timeout);
    wlRoomDeleteTimeouts.delete(channelId);
  }
}

function scheduleWhitelistRoomDelete(channel: TextChannel): void {
  clearWhitelistRoomDeleteTimeout(channel.id);

  const timeout = setTimeout(async () => {
    wlRoomDeleteTimeouts.delete(channel.id);
    const maybeChannel = await channel.guild.channels.fetch(channel.id).catch(() => null);
    if (!maybeChannel || maybeChannel.type !== ChannelType.GuildText) return;
    await maybeChannel.delete('Allowlist finalizada: sala encerrada automaticamente após 10 segundos.').catch(() => null);
  }, WL_ROOM_DELETE_AFTER_RESULT_MS);

  wlRoomDeleteTimeouts.set(channel.id, timeout);
}

async function removeWhitelistEntryPrompt(channel: TextChannel): Promise<void> {
  const messages = await channel.messages.fetch({ limit: 30 }).catch(() => null);
  if (!messages) return;

  const promptMessage = messages.find((message) => {
    const hasEntryButton = message.components.some((row) => {
      if (!('components' in row)) return false;
      return row.components.some((component) => 'customId' in component && component.customId === 'wl:entry:start');
    });
    return hasEntryButton;
  });

  if (!promptMessage) return;

  await promptMessage.delete().catch(async () => {
    await promptMessage.edit({ components: [], embeds: [], content: 'Cadastro iniciado.' }).catch(() => null);
  });
}

async function sendWhitelistResultDm(params: {
  client: Client;
  guildName: string;
  userId: string;
  approved: boolean;
  scorePercent?: number;
}): Promise<void> {
  const dmEmbed = params.approved
    ? buildWhitelistApprovedDmEmbed(params.guildName, params.scorePercent)
    : buildWhitelistRejectedDmEmbed(params.guildName, params.scorePercent);

  await params.client.users
    .fetch(params.userId)
    .then((user) => user.send({ embeds: [dmEmbed] }))
    .catch(() => null);
}

function scheduleWhitelistEntryTimeout(channel: TextChannel, userId: string): void {
  clearWhitelistEntryTimeout(channel.id);

  const timeout = setTimeout(async () => {
    wlEntryTimeouts.delete(channel.id);

    const maybeChannel = await channel.guild.channels.fetch(channel.id).catch(() => null);
    if (!maybeChannel || maybeChannel.type !== ChannelType.GuildText) return;
    if (!isWhitelistOwnerChannel(maybeChannel, userId)) return;

    const pending = await prisma.whitelistSubmission.findFirst({
      where: {
        guildId: channel.guild.id,
        userId,
        status: SubmissionStatus.PENDING,
      },
      orderBy: { createdAt: 'desc' },
    });

    // Se já iniciou algum fluxo, não fecha a sala por timeout inicial.
    if (pending) return;

    await maybeChannel
      .delete('Allowlist cancelada automaticamente: não iniciou cadastro em 3 minutos.')
      .catch(() => null);
  }, WL_ENTRY_TIMEOUT_MS);

  wlEntryTimeouts.set(channel.id, timeout);
}

async function resolveStaffVisibilityRoleIds(guildId: string): Promise<string[]> {
  const keys = [ROLE_KEYS.STAFF_REVIEW, ROLE_KEYS.STAFF_RELEASE];
  const rows = await prisma.roleConfig.findMany({ where: { guildId, key: { in: keys } } });
  return [...new Set(rows.map((row) => row.roleId))];
}

async function findOpenWhitelistChannel(guild: Guild, userId: string): Promise<TextChannel | null> {
  const channels = await guild.channels.fetch();

  for (const ch of channels.values()) {
    if (!ch || ch.type !== ChannelType.GuildText) continue;

    const topicMatch = ch.topic?.includes(`${WL_OWNER_TOPIC_PREFIX}${userId}`);
    if (topicMatch) return ch;

    if (ch.name.startsWith('allowlist-')) {
      const overwrite = ch.permissionOverwrites.cache.get(userId);
      if (overwrite?.allow.has(PermissionFlagsBits.ViewChannel)) return ch;
    }
  }

  return null;
}

async function ensureWhitelistRoom(params: {
  guild: Guild;
  userId: string;
  username: string;
  parentCategoryId: string | null;
}): Promise<{ channel: TextChannel; created: boolean }> {
  const existing = await findOpenWhitelistChannel(params.guild, params.userId);
  if (existing) return { channel: existing, created: false };

  const staffRoleIds = await resolveStaffVisibilityRoleIds(params.guild.id);
  const suffix = params.userId.slice(-4);
  const channelName = `allowlist-${sanitizeChannelPart(params.username)}-${suffix}`;

  const permissionOverwrites = [
    {
      id: params.guild.roles.everyone.id,
      deny: [PermissionFlagsBits.ViewChannel],
    },
    {
      id: params.userId,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory,
        PermissionFlagsBits.AttachFiles,
      ],
    },
    ...staffRoleIds.map((roleId) => ({
      id: roleId,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory,
        PermissionFlagsBits.ManageMessages,
      ],
    })),
  ];

  const channel = await params.guild.channels.create({
    name: channelName,
    type: ChannelType.GuildText,
    parent: params.parentCategoryId ?? undefined,
    topic: `${WL_OWNER_TOPIC_PREFIX}${params.userId}`,
    permissionOverwrites,
    reason: `Sala de allowlist criada para ${params.username} (${params.userId})`,
  });

  await channel.send({
    embeds: [buildWhitelistRoomEmbed()],
    components: [
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setCustomId('wl:entry:start')
          .setLabel('Preencher cadastro')
          .setStyle(ButtonStyle.Secondary),
      ),
    ],
  });

  scheduleWhitelistEntryTimeout(channel, params.userId);

  return { channel, created: true };
}

async function postStaffReviewMessage(params: {
  guild: Guild;
  submissionId: string;
  userId: string;
}): Promise<void> {
  const reviewChannelConfig = await prisma.channelConfig.findUnique({
    where: { guildId_key: { guildId: params.guild.id, key: CHANNEL_KEYS.WHITELIST_REVIEW } },
  });

  if (!reviewChannelConfig) return;

  const channel = await params.guild.channels.fetch(reviewChannelConfig.channelId).catch(() => null);
  if (!channel || channel.type !== ChannelType.GuildText) return;

  const answers = await prisma.whitelistAnswer.findMany({ where: { submissionId: params.submissionId } });
  const embed = new EmbedBuilder()
    .setColor(0xf1c40f)
    .setTitle('🆕 Nova Allowlist para Análise')
    .setDescription(`Usuário: <@${params.userId}>\nID: \`${params.submissionId}\``)
    .addFields(
      answers.map((a, idx) => ({
        name: `${idx + 1}. ${a.question.slice(0, 80)}`,
        value: a.answer.slice(0, 1024),
      })),
    );

  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId(`wl:review:approve:${params.submissionId}`).setLabel('Aprovar').setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId(`wl:review:reject:${params.submissionId}`).setLabel('Reprovar').setStyle(ButtonStyle.Danger),
  );

  await channel.send({ embeds: [embed], components: [row] });
}

async function startAutoQuizInChannel(
  interaction: ModalSubmitInteraction,
  submissionId: string,
): Promise<void> {
  if (!interaction.guildId || !interaction.channel || interaction.channel.type !== ChannelType.GuildText) return;
  await removeWhitelistEntryPrompt(interaction.channel);

  const questions = await prisma.whitelistAutoQuestion.findMany({
    where: { guildId: interaction.guildId },
    orderBy: { order: 'asc' },
  });

  if (questions.length === 0) {
    await prisma.whitelistSubmission.delete({ where: { id: submissionId } }).catch(() => null);
    throw new Error('Não existem perguntas automáticas configuradas para a allowlist.');
  }

  setSession({
    guildId: interaction.guildId,
    userId: interaction.user.id,
    submissionId,
    index: 0,
    correctCount: 0,
    channelId: interaction.channel.id,
  });

  await interaction.channel.send({
    embeds: [buildQuizStartedEmbed(questions[0], questions.length), autoQuestionEmbed(questions[0], 0, questions.length)],
    components: [answerRow()],
  });
}

async function resolvePendingSubmissionGuard(
  guildId: string,
  userId: string,
): Promise<{ blocked: boolean; message?: string }> {
  const pendingList = await prisma.whitelistSubmission.findMany({
    where: {
      guildId,
      userId,
      status: SubmissionStatus.PENDING,
    },
    orderBy: { createdAt: 'desc' },
  });

  if (pendingList.length === 0) {
    return { blocked: false };
  }

  const staffPending = pendingList.find((submission) => submission.mode === WhitelistMode.STAFF);
  if (staffPending) {
    return { blocked: true, message: 'Você já possui uma allowlist pendente de análise.' };
  }

  const activeSession = getSession(guildId, userId);
  if (activeSession && pendingList.some((submission) => submission.id === activeSession.submissionId)) {
    return {
      blocked: true,
      message: 'Seu questionário automático já está em andamento. Continue pelas perguntas no canal.',
    };
  }

  clearSession(guildId, userId);
  await prisma.whitelistSubmission.deleteMany({
    where: { id: { in: pendingList.map((submission) => submission.id) } },
  });

  return { blocked: false };
}

// ─────────────────────────────────────────────────────────────────────────────
// /whitelist-panel
// ─────────────────────────────────────────────────────────────────────────────

export async function handleWhitelistPanelCommand(client: Client, interaction: ChatInputCommandInteraction) {
  if (!interaction.guildId || !interaction.guild || !interaction.channel) return;

  if (!interaction.memberPermissions?.has(PermissionsBitField.Flags.Administrator)) {
    await interaction.reply({
      embeds: [errEmbed('Você precisa de permissão de Administrador.')],
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  const channel = interaction.channel as GuildTextBasedChannel;
  await channel.send({
    embeds: [buildWhitelistPanelEmbed()],
    components: [
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setCustomId('wl:start')
          .setLabel('Iniciar allowlist')
          .setStyle(ButtonStyle.Secondary),
      ),
    ],
  });

  await interaction.reply({
    embeds: [okEmbed('Painel de allowlist postado com sucesso.')],
    flags: MessageFlags.Ephemeral,
  });

  await writeAuditLog({
    guildId: interaction.guildId,
    actorId: interaction.user.id,
    type: LogType.CONFIG_CHANGE,
    description: 'Painel de allowlist postado.',
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// /whitelist (inicia fluxo do usuário criando sala privada)
// ─────────────────────────────────────────────────────────────────────────────

export async function handleWhitelistCommand(client: Client, interaction: ChatInputCommandInteraction) {
  if (!interaction.guildId || !interaction.guild || !interaction.channel) return;

  const settings = await ensureGuildSettings(interaction.guildId, interaction.guild.name);
  if (!settings.whitelistEnabled) {
    await interaction.reply({ embeds: [errEmbed('Whitelist desativada no momento.')], flags: MessageFlags.Ephemeral });
    return;
  }

  if (settings.whitelistMode === WhitelistMode.RELEASE_ONLY) {
    await interaction.reply({
      embeds: [okEmbed('Servidor em modo Apenas Liberação. Siga para o canal de liberação configurado.')],
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  const channel = interaction.channel;
  const parentCategoryId = channel.type === ChannelType.GuildText ? channel.parentId : null;
  const room = await ensureWhitelistRoom({
    guild: interaction.guild,
    userId: interaction.user.id,
    username: interaction.user.username,
    parentCategoryId,
  });

  await interaction.reply({
    embeds: [
      okEmbed(
        room.created
          ? 'Sua sala privada de allowlist foi criada.'
          : 'Você já possui uma sala de allowlist em andamento.',
      ),
    ],
    components: [buildAccessRoomRow(interaction.guildId, room.channel.id)],
    flags: MessageFlags.Ephemeral,
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// botão do painel wl:start
// ─────────────────────────────────────────────────────────────────────────────

export async function handleWhitelistStartButton(client: Client, interaction: ButtonInteraction) {
  if (!interaction.guildId || !interaction.guild || !interaction.channel) return;

  const settings = await ensureGuildSettings(interaction.guildId, interaction.guild.name);
  if (!settings.whitelistEnabled) {
    await interaction.reply({ embeds: [errEmbed('Whitelist desativada no momento.')], flags: MessageFlags.Ephemeral });
    return;
  }

  if (settings.whitelistMode === WhitelistMode.RELEASE_ONLY) {
    await interaction.reply({
      embeds: [okEmbed('Servidor em modo Apenas Liberação. Siga para o canal de liberação configurado.')],
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  const parentCategoryId = interaction.channel.type === ChannelType.GuildText ? interaction.channel.parentId : null;
  const room = await ensureWhitelistRoom({
    guild: interaction.guild,
    userId: interaction.user.id,
    username: interaction.user.username,
    parentCategoryId,
  });

  await interaction.reply({
    embeds: [
      okEmbed(
        room.created
          ? 'Sua sala privada de allowlist foi criada.'
          : 'Você já possui uma sala de allowlist em andamento.',
      ),
    ],
    components: [buildAccessRoomRow(interaction.guildId, room.channel.id)],
    flags: MessageFlags.Ephemeral,
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// botão da sala wl:entry:start (abre modal inicial)
// ─────────────────────────────────────────────────────────────────────────────

export async function handleWhitelistEntryButton(_client: Client, interaction: ButtonInteraction) {
  if (!interaction.guildId || !interaction.guild || !interaction.channel) return;
  if (interaction.channel.type !== ChannelType.GuildText) return;

  if (!isWhitelistOwnerChannel(interaction.channel, interaction.user.id)) {
    await interaction.reply({ embeds: [errEmbed('Apenas o dono desta allowlist pode iniciar o cadastro.')], flags: MessageFlags.Ephemeral });
    return;
  }

  clearWhitelistEntryTimeout(interaction.channel.id);

  const guard = await resolvePendingSubmissionGuard(interaction.guildId, interaction.user.id);
  if (guard.blocked) {
    await interaction.reply({
      embeds: [errEmbed(guard.message ?? 'Você já possui uma allowlist pendente de análise.')],
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  const modal = new ModalBuilder().setCustomId('wl:entry:submit').setTitle('Cadastro Inicial da Allowlist');

  const nameInput = new TextInputBuilder()
    .setCustomId('wl_name')
    .setLabel('Nome')
    .setStyle(TextInputStyle.Short)
    .setRequired(true)
    .setMinLength(2)
    .setMaxLength(40);

  const ageInput = new TextInputBuilder()
    .setCustomId('wl_age')
    .setLabel('Idade')
    .setStyle(TextInputStyle.Short)
    .setRequired(true)
    .setMinLength(1)
    .setMaxLength(3)
    .setPlaceholder('Ex: 19');

  const releaseCodeInput = new TextInputBuilder()
    .setCustomId('wl_release_code')
    .setLabel('Código de Liberação')
    .setStyle(TextInputStyle.Short)
    .setRequired(true)
    .setMinLength(2)
    .setMaxLength(64)
    .setPlaceholder('Ex: ABC-123');

  modal.addComponents(
    new ActionRowBuilder<TextInputBuilder>().addComponents(nameInput),
    new ActionRowBuilder<TextInputBuilder>().addComponents(ageInput),
    new ActionRowBuilder<TextInputBuilder>().addComponents(releaseCodeInput),
  );

  await interaction.showModal(modal);
}

// ─────────────────────────────────────────────────────────────────────────────
// modal inicial wl:entry:submit
// ─────────────────────────────────────────────────────────────────────────────

export async function handleWhitelistEntryModal(client: Client, interaction: ModalSubmitInteraction) {
  if (!interaction.guildId || !interaction.guild || !interaction.channel) return;
  if (interaction.channel.type !== ChannelType.GuildText) return;

  if (!isWhitelistOwnerChannel(interaction.channel, interaction.user.id)) {
    await interaction.reply({ embeds: [errEmbed('Apenas o dono desta allowlist pode enviar o cadastro.')], flags: MessageFlags.Ephemeral });
    return;
  }

  const settings = await ensureGuildSettings(interaction.guildId, interaction.guild.name);
  if (!settings.whitelistEnabled) {
    await interaction.reply({ embeds: [errEmbed('Whitelist desativada no momento.')], flags: MessageFlags.Ephemeral });
    return;
  }

  if (settings.whitelistMode === WhitelistMode.RELEASE_ONLY) {
    await interaction.reply({
      embeds: [okEmbed('Servidor em modo Apenas Liberação. Procure a equipe para liberação manual.')],
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  const guard = await resolvePendingSubmissionGuard(interaction.guildId, interaction.user.id);
  if (guard.blocked) {
    await interaction.reply({
      embeds: [errEmbed(guard.message ?? 'Você já possui uma allowlist pendente de análise.')],
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  const name = interaction.fields.getTextInputValue('wl_name').trim();
  const ageRaw = interaction.fields.getTextInputValue('wl_age').trim();
  const releaseCode = interaction.fields.getTextInputValue('wl_release_code').trim();
  const age = Number.parseInt(ageRaw, 10);

  if (Number.isNaN(age) || age < 10 || age > 100) {
    await interaction.reply({ embeds: [errEmbed('Idade inválida. Informe um número entre 10 e 100.')], flags: MessageFlags.Ephemeral });
    return;
  }

  const mode = settings.whitelistMode === WhitelistMode.STAFF ? WhitelistMode.STAFF : WhitelistMode.AUTO;
  const submission = await prisma.whitelistSubmission.create({
    data: {
      guildId: interaction.guildId,
      userId: interaction.user.id,
      username: interaction.user.username,
      mode,
      status: SubmissionStatus.PENDING,
    },
  });

  await prisma.whitelistAnswer.createMany({
    data: [
      { submissionId: submission.id, question: 'Nome', answer: name },
      { submissionId: submission.id, question: 'Idade', answer: `${age}` },
      { submissionId: submission.id, question: 'Código de Liberação', answer: releaseCode },
    ],
  });

  await writeAuditLog({
    guildId: interaction.guildId,
    actorId: interaction.user.id,
    type: LogType.WHITELIST_SUBMITTED,
    description: `Cadastro inicial de allowlist enviado (${submission.id})`,
  });

  if (mode === WhitelistMode.AUTO) {
    try {
      await startAutoQuizInChannel(interaction, submission.id);
      await interaction.reply({
        embeds: [okEmbed('Cadastro recebido. O questionário foi enviado no canal.')],
        flags: MessageFlags.Ephemeral,
      });
    } catch (error) {
      clearSession(interaction.guildId, interaction.user.id);
      await prisma.whitelistSubmission.delete({ where: { id: submission.id } }).catch(() => null);
      const msg = error instanceof Error ? error.message : 'Não foi possível iniciar o questionário.';
      await interaction.reply({ embeds: [errEmbed(msg)], flags: MessageFlags.Ephemeral });
    }
    return;
  }

  const questions = await prisma.whitelistTextQuestion.findMany({
    where: { guildId: interaction.guildId },
    orderBy: { order: 'asc' },
    take: 5,
  });

  if (questions.length === 0) {
    await prisma.whitelistSubmission.delete({ where: { id: submission.id } }).catch(() => null);
    await interaction.reply({
      embeds: [errEmbed('Não existem perguntas de análise configuradas para a allowlist.')],
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  await interaction.channel.send({
    content: `<@${interaction.user.id}> cadastro inicial recebido. Clique para responder o questionário da staff:`,
    components: [
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setCustomId(`wl:staffq:start:${submission.id}`)
          .setLabel('📋 Responder Questionário')
          .setStyle(ButtonStyle.Primary),
      ),
    ],
  });

  await interaction.reply({
    embeds: [okEmbed('Cadastro recebido. Continue pelo botão enviado no canal.')],
    flags: MessageFlags.Ephemeral,
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// botão wl:staffq:start:{submissionId}
// ─────────────────────────────────────────────────────────────────────────────

export async function handleWhitelistStaffQuestionStart(_client: Client, interaction: ButtonInteraction) {
  if (!interaction.guildId || !interaction.guild || !interaction.channel) return;
  const submissionId = interaction.customId.split(':')[3];
  if (!submissionId) return;

  const submission = await prisma.whitelistSubmission.findUnique({ where: { id: submissionId } });
  if (!submission || submission.status !== SubmissionStatus.PENDING || submission.mode !== WhitelistMode.STAFF) {
    await interaction.reply({ embeds: [errEmbed('Essa allowlist não está disponível para questionário.')], flags: MessageFlags.Ephemeral });
    return;
  }

  if (submission.userId !== interaction.user.id) {
    await interaction.reply({ embeds: [errEmbed('Apenas o dono desta allowlist pode responder esse questionário.')], flags: MessageFlags.Ephemeral });
    return;
  }

  const existingAnswers = await prisma.whitelistAnswer.count({ where: { submissionId } });
  if (existingAnswers > 3) {
    await interaction.reply({ embeds: [errEmbed('Você já enviou esse questionário para análise.')], flags: MessageFlags.Ephemeral });
    return;
  }

  const questions = await prisma.whitelistTextQuestion.findMany({
    where: { guildId: interaction.guildId },
    orderBy: { order: 'asc' },
    take: 5,
  });

  if (questions.length === 0) {
    await interaction.reply({ embeds: [errEmbed('Não existem perguntas de análise configuradas.')], flags: MessageFlags.Ephemeral });
    return;
  }

  if (interaction.channel.type === ChannelType.GuildText) {
    await removeWhitelistEntryPrompt(interaction.channel);
  }

  const modal = new ModalBuilder().setCustomId(`wl:staffq:submit:${submissionId}`).setTitle('Questionário de Allowlist');

  for (const q of questions) {
    const input = new TextInputBuilder()
      .setCustomId(`q_${q.order}`)
      .setLabel(q.prompt.slice(0, 45))
      .setStyle(TextInputStyle.Paragraph)
      .setRequired(true)
      .setMinLength(3)
      .setMaxLength(900);

    modal.addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(input));
  }

  await interaction.showModal(modal);
}

// ─────────────────────────────────────────────────────────────────────────────
// modal wl:staffq:submit:{submissionId}
// ─────────────────────────────────────────────────────────────────────────────

export async function handleWhitelistStaffQuestionModal(client: Client, interaction: ModalSubmitInteraction) {
  if (!interaction.guildId || !interaction.guild) return;
  const submissionId = interaction.customId.split(':')[3];
  if (!submissionId) return;

  const submission = await prisma.whitelistSubmission.findUnique({ where: { id: submissionId } });
  if (!submission || submission.status !== SubmissionStatus.PENDING || submission.mode !== WhitelistMode.STAFF) {
    await interaction.reply({ embeds: [errEmbed('Essa allowlist não está mais disponível.')], flags: MessageFlags.Ephemeral });
    return;
  }

  if (submission.userId !== interaction.user.id) {
    await interaction.reply({ embeds: [errEmbed('Apenas o dono da allowlist pode enviar respostas.')], flags: MessageFlags.Ephemeral });
    return;
  }

  const existingAnswers = await prisma.whitelistAnswer.count({ where: { submissionId } });
  if (existingAnswers > 3) {
    await interaction.reply({ embeds: [errEmbed('Questionário já enviado anteriormente.')], flags: MessageFlags.Ephemeral });
    return;
  }

  const questions = await prisma.whitelistTextQuestion.findMany({
    where: { guildId: interaction.guildId },
    orderBy: { order: 'asc' },
    take: 5,
  });

  for (const q of questions) {
    const value = interaction.fields.getTextInputValue(`q_${q.order}`);
    await prisma.whitelistAnswer.create({
      data: {
        submissionId,
        question: q.prompt,
        answer: value,
      },
    });
  }

  await postStaffReviewMessage({
    guild: interaction.guild,
    submissionId,
    userId: interaction.user.id,
  });

  await writeAuditLog({
    guildId: interaction.guildId,
    actorId: interaction.user.id,
    type: LogType.WHITELIST_SUBMITTED,
    description: `Questionário de allowlist enviado para análise (${submissionId})`,
  });

  await interaction.reply({
    embeds: [okEmbed('Questionário enviado para análise da staff.')],
    flags: MessageFlags.Ephemeral,
  });
}

export async function handleWhitelistAutoButton(client: Client, interaction: ButtonInteraction) {
  if (!interaction.guildId || !interaction.guild) return;
  const session = getSession(interaction.guildId, interaction.user.id);

  if (!session) {
    await interaction.reply({ embeds: [errEmbed('Nenhuma allowlist ativa encontrada.')], flags: MessageFlags.Ephemeral });
    return;
  }

  const selected = interaction.customId.split(':').pop() ?? 'A';
  const questions = await prisma.whitelistAutoQuestion.findMany({
    where: { guildId: interaction.guildId },
    orderBy: { order: 'asc' },
  });

  const current = questions[session.index];
  if (!current) {
    clearSession(interaction.guildId, interaction.user.id);
    await interaction.reply({ embeds: [errEmbed('Sessão inválida. Inicie novamente.')], flags: MessageFlags.Ephemeral });
    return;
  }

  const optionMap: Record<string, string> = {
    A: current.optionA,
    B: current.optionB,
    C: current.optionC,
    D: current.optionD,
  };

  const isCorrect = selected === current.correct;

  await prisma.whitelistAnswer.create({
    data: {
      submissionId: session.submissionId,
      question: current.prompt,
      answer: optionMap[selected] ?? selected,
      isCorrect,
    },
  });

  session.index += 1;
  if (isCorrect) session.correctCount += 1;

  if (session.index < questions.length) {
    setSession(session);
    await interaction.update({
      embeds: [autoQuestionEmbed(questions[session.index], session.index, questions.length)],
      components: [answerRow()],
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
      reviewedById: 'AUTO',
    },
  });

  if (approved) {
    const roleConfig = await prisma.roleConfig.findUnique({
      where: { guildId_key: { guildId: interaction.guildId, key: ROLE_KEYS.APPROVED_AUTO } },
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
    description: `Allowlist automática finalizada com ${scorePercent}%`,
  });

  await pushPlainLogToChannel(
    client,
    interaction.guildId,
    approved
      ? `✅ <@${interaction.user.id}>, sua ALLOWLIST foi APROVADA no nosso servidor, parabéns e seja bem vindo! 🥏`
      : `❌ <@${interaction.user.id}>, sua ALLOWLIST foi REPROVADA no nosso servidor, MOTIVO: *pontuação insuficiente (${scorePercent}%)*`,
    CHANNEL_KEYS.LOG_WHITELIST,
  );

  clearSession(interaction.guildId, interaction.user.id);

  await interaction.update({
    embeds: [buildWhitelistStatusEmbed(approved, scorePercent)],
    components: [],
  });

  if (interaction.channel?.type === ChannelType.GuildText) {
    await sendWhitelistResultDm({
      client,
      guildName: interaction.guild.name,
      userId: interaction.user.id,
      approved,
      scorePercent,
    });
  } else {
    await sendWhitelistResultDm({
      client,
      guildName: interaction.guild.name,
      userId: interaction.user.id,
      approved,
      scorePercent,
    });
  }

  if (interaction.channel?.type === ChannelType.GuildText) {
    scheduleWhitelistRoomDelete(interaction.channel);
  }
}

export async function handleWhitelistReviewButton(client: Client, interaction: ButtonInteraction) {
  if (!interaction.guildId || !interaction.guild) return;
  const guildName = interaction.guild.name;

  const [, , action, submissionId] = interaction.customId.split(':');
  if (!submissionId) return;

  const member = interaction.member;
  const isAdmin = interaction.memberPermissions?.has(PermissionsBitField.Flags.Administrator) ?? false;

  const staffRole = await prisma.roleConfig.findUnique({
    where: { guildId_key: { guildId: interaction.guildId, key: ROLE_KEYS.STAFF_REVIEW } },
  });

  const hasStaffRole =
    !!staffRole && !!member && 'roles' in member && (member.roles as any).cache?.has(staffRole.roleId) === true;

  if (!isAdmin && !hasStaffRole) {
    await interaction.reply({ embeds: [errEmbed('Sem permissão para analisar allowlist.')], flags: MessageFlags.Ephemeral });
    return;
  }

  const submission = await prisma.whitelistSubmission.findUnique({ where: { id: submissionId } });
  if (!submission || submission.status !== SubmissionStatus.PENDING) {
    await interaction.reply({ embeds: [errEmbed('Essa allowlist já foi analisada.')], flags: MessageFlags.Ephemeral });
    return;
  }

  const approved = action === 'approve';

  await prisma.whitelistSubmission.update({
    where: { id: submission.id },
    data: {
      status: approved ? SubmissionStatus.APPROVED : SubmissionStatus.REJECTED,
      reviewedById: interaction.user.id,
      reviewedAt: new Date(),
    },
  });

  if (approved) {
    const role = await prisma.roleConfig.findUnique({
      where: { guildId_key: { guildId: interaction.guildId, key: ROLE_KEYS.APPROVED_AUTO } },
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
    description: `Allowlist ${submission.id} ${approved ? 'aprovada' : 'reprovada'} pela staff`,
  });

  await pushPlainLogToChannel(
    client,
    interaction.guildId,
    approved
      ? `✅ <@${submission.userId}>, sua ALLOWLIST foi APROVADA no nosso servidor, parabéns e seja bem vindo! 🥏`
      : `❌ <@${submission.userId}>, sua ALLOWLIST foi REPROVADA no nosso servidor, MOTIVO: *respostas fracas*`,
    CHANNEL_KEYS.LOG_WHITELIST,
  );

  const userRoom = await findOpenWhitelistChannel(interaction.guild, submission.userId);
  if (userRoom) {
    await userRoom.send({ embeds: [buildWhitelistStatusEmbed(approved)] }).catch(() => null);
    await userRoom.permissionOverwrites.edit(submission.userId, { SendMessages: false }).catch(() => null);

    await sendWhitelistResultDm({
      client,
      guildName,
      userId: submission.userId,
      approved,
    });

    scheduleWhitelistRoomDelete(userRoom);
  } else {
    await sendWhitelistResultDm({
      client,
      guildName,
      userId: submission.userId,
      approved,
    });
  }

  await interaction.update({
    content: `Análise finalizada por ${interaction.user}. Resultado: ${approved ? 'APROVADO' : 'REPROVADO'}`,
    components: [],
  });
}
