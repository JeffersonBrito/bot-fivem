// src/modules/tickets/handler.ts
import {
  type ChatInputCommandInteraction,
  type Client,
  type Message,
  type Interaction,
  type Guild,
  type TextChannel,
  type GuildTextBasedChannel,
  PermissionsBitField,
  PermissionFlagsBits,
  ChannelType,
  ComponentType,
  MessageFlags,
  ButtonStyle,
  EmbedBuilder,
  AttachmentBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  StringSelectMenuBuilder,
  UserSelectMenuBuilder,
} from 'discord.js';
import { LogType } from '@prisma/client';
import { prisma } from '../../db/prisma.js';
import { CHANNEL_KEYS } from '../../core/constants.js';
import { okEmbed, errEmbed, logEmbed, LogColors } from '../../utils/embeds.js';
import { writeAuditLog, sendSegmentedLog } from '../logs/audit.js';
import { ensureGuildSettings } from '../../core/guildSettings.js';

const OPEN_COOLDOWN_MS = 10_000;
const openCooldown = new Map<string, number>();
const NOTIFY_USER_COOLDOWN_MS = 120_000;
const notifyUserCooldown = new Map<string, number>();

function isOnOpenCooldown(guildId: string, userId: string): boolean {
  const key = `${guildId}:${userId}`;
  const now = Date.now();
  const last = openCooldown.get(key) ?? 0;
  if (now - last < OPEN_COOLDOWN_MS) return true;
  openCooldown.set(key, now);
  return false;
}

function getNotifyCooldownRemainingMs(ticketId: string): number {
  const now = Date.now();
  const last = notifyUserCooldown.get(ticketId) ?? 0;
  const remaining = NOTIFY_USER_COOLDOWN_MS - (now - last);
  return remaining > 0 ? remaining : 0;
}

function sanitizeChannelPart(input: string, max = 16): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, max) || 'ticket';
}

function normalizeFingerprint(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9 ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function isLegacyPanelDescription(value: string): boolean {
  return normalizeFingerprint(value) === 'nao abra um atendimento sem motivo relevante';
}

function isLegacyPanelAlert(value: string): boolean {
  return normalizeFingerprint(value) === 'abrir por abrir pode gerar punicoes';
}

type TicketPanelCopySettings = {
  ticketPanelTitle: string;
  ticketPanelDescription: string;
  ticketPanelAlertText: string;
};

type TicketPanelLayoutSettings = TicketPanelCopySettings & {
  ticketPanelButtonLabel: string;
  ticketPanelBannerUrl: string | null;
  ticketPanelColor: string;
};

function resolveTicketPanelCopy(settings: TicketPanelCopySettings) {
  const title = (settings.ticketPanelTitle || 'Sistema de Ticket').trim();
  const contentTitle = title.toLowerCase() === 'sistema de ticket' ? 'Sistema de Tickets' : title;
  const descriptionText = isLegacyPanelDescription(settings.ticketPanelDescription)
    ? 'Este canal foi criado para facilitar o atendimento e organização das solicitações. Ao abrir um ticket, você poderá falar diretamente com nossa equipe de forma privada e segura, garantindo um suporte mais rápido e eficiente.'
    : settings.ticketPanelDescription;
  const alertText = isLegacyPanelAlert(settings.ticketPanelAlertText)
    ? 'Abrir por abrir pode gerar punições.'
    : settings.ticketPanelAlertText;
  return { title, contentTitle, descriptionText, alertText };
}

function resolvePanelColor(raw: string | null | undefined, fallback = 0x67c3ff): number {
  if (!raw) return fallback;
  const value = raw.trim().replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(value)) return fallback;
  return Number.parseInt(value, 16);
}

function parseOptionEmoji(raw: string | null | undefined): { name: string } | { id: string; name: string; animated: boolean } | undefined {
  if (!raw) return undefined;
  const value = raw.trim();
  if (!value) return undefined;

  const custom = value.match(/^<(a?):([a-zA-Z0-9_]{2,32}):(\d{17,21})>$/);
  if (custom) {
    return {
      animated: custom[1] === 'a',
      name: custom[2],
      id: custom[3],
    };
  }

  return { name: value };
}

function buildTicketPanelEmbed(settings: TicketPanelLayoutSettings): EmbedBuilder {
  const { title, contentTitle, descriptionText, alertText } = resolveTicketPanelCopy(settings);

  const embed = new EmbedBuilder()
    .setColor(resolvePanelColor(settings.ticketPanelColor))
    .setTitle(`🧾 ${title}`)
    .setDescription(
      `**${contentTitle}**\n` +
      `${descriptionText}\n\n` +
      `⚠️ **ATENÇÃO**\n` +
      `${alertText}\n\n` +
      `Selecione no menu abaixo a opção que melhor representa sua necessidade.\n` +
      `Após a abertura, aguarde — em breve um membro da equipe irá atendê-lo.\n\n` +
      `────────────────────\n` +
      `**Importante**\n` +
      `• Descreva sua solicitação com o máximo de detalhes possível.\n` +
      `• Evite abrir múltiplos tickets para o mesmo assunto.\n` +
      `• O uso indevido do sistema pode resultar em penalidades.\n\n` +
      `Estamos à disposição para ajudar! ✅`
    );

  if (settings.ticketPanelBannerUrl) {
    embed.setImage(settings.ticketPanelBannerUrl);
  }

  return embed;
}

function buildTicketPanelV2Components(settings: TicketPanelLayoutSettings, select: StringSelectMenuBuilder): any[] {
  const { contentTitle, descriptionText, alertText } = resolveTicketPanelCopy(settings);

  const blocks: any[] = [];

  if (settings.ticketPanelBannerUrl) {
    blocks.push({
      type: ComponentType.MediaGallery,
      items: [{ media: { url: settings.ticketPanelBannerUrl }, description: 'Banner do painel de ticket' }],
    });
  }

  blocks.push({
    type: ComponentType.TextDisplay,
    content:
      `## ${contentTitle}\n` +
      `${descriptionText}\n\n` +
      `⚠️ **ATENÇÃO**\n` +
      `${alertText}\n\n` +
      `Selecione no menu abaixo a opção que melhor representa sua necessidade.\n` +
      `Após a abertura, aguarde — em breve um membro da equipe irá atendê-lo.`,
  });

  blocks.push({ type: ComponentType.Separator, divider: true, spacing: 2 });

  blocks.push({
    type: ComponentType.TextDisplay,
    content:
      `## Importante\n` +
      `• Descreva sua solicitação com o máximo de detalhes possível.\n` +
      `• Evite abrir múltiplos tickets para o mesmo assunto.\n` +
      `• O uso indevido do sistema pode resultar em penalidades.\n\n` +
      `Estamos à disposição para ajudar! ✅`,
  });

  blocks.push({ type: ComponentType.Separator, divider: true, spacing: 2 });
  blocks.push({ type: ComponentType.ActionRow, components: [select.toJSON()] });

  return [
    {
      type: ComponentType.Container,
      accent_color: resolvePanelColor(settings.ticketPanelColor),
      components: blocks,
    },
  ];
}

function buildTicketDmOpenEmbed(guildName: string): EmbedBuilder {
  return new EmbedBuilder()
    .setColor(0xf0b232)
    .setTitle('🔔 Aviso')
    .setDescription(
      `> Estão esperando sua resposta em seu ticket na **${guildName}**. ` +
      `Acesse clicando no botão abaixo.`
    )
    .setFooter({ text: new Date().toLocaleString('pt-BR') });
}

function buildTicketDmClosedEmbed(guildName: string): EmbedBuilder {
  return new EmbedBuilder()
    .setColor(0xed4245)
    .setTitle('❌ Ticket Finalizado')
    .setDescription(
      `> Seu ticket em **${guildName}** foi fechado.\n` +
      `Se precisar novamente, abra um novo atendimento pelo painel de tickets.`
    );
}

function buildTicketDmNotifyEmbed(guildName: string, staffUsername: string): EmbedBuilder {
  return new EmbedBuilder()
    .setColor(0xf0b232)
    .setTitle('⏰ Resposta necessária no ticket')
    .setDescription(
      `> A equipe da **${guildName}** pediu sua resposta no ticket.\n` +
      `> Assim que possível, acesse pelo botão abaixo para continuar o atendimento.`
    )
    .setFooter({ text: `Solicitado por ${staffUsername} • ${new Date().toLocaleString('pt-BR')}` });
}

function buildDiscordChannelUrl(guildId: string, channelId: string): string {
  return `https://discord.com/channels/${guildId}/${channelId}`;
}

function buildAccessButtonRow(url: string): ActionRowBuilder<ButtonBuilder> {
  const accessButton = new ButtonBuilder()
    .setStyle(ButtonStyle.Link)
    .setLabel('Acessar')
    .setURL(url);
  return new ActionRowBuilder<ButtonBuilder>().addComponents(accessButton);
}

function buildTicketOpenedAckEmbed(channelId: string): EmbedBuilder {
  return new EmbedBuilder()
    .setColor(0x57f287)
    .setTitle('✅ Ticket Aberto')
    .setDescription(
      `Seu atendimento foi criado com sucesso.\n` +
      `**Canal:** <#${channelId}>`
    )
    .setFooter({ text: new Date().toLocaleString('pt-BR') });
}

function buildTicketAlreadyOpenEmbed(channelId: string): EmbedBuilder {
  return new EmbedBuilder()
    .setColor(0xfee75c)
    .setTitle('⚠️ Ticket Já Aberto')
    .setDescription(
      `Você já possui um atendimento em aberto.\n` +
      `**Canal:** <#${channelId}>`
    )
    .setFooter({ text: 'Use o botão abaixo para acessar.' });
}

function buildVoicePanelEmbed(params: { channelId: string; actorId: string; closed?: boolean }): EmbedBuilder {
  if (params.closed) {
    return new EmbedBuilder()
      .setColor(0xed4245)
      .setTitle('🔇 Sala de Voz Encerrada')
      .setDescription(
        `A sala de voz do ticket foi encerrada por <@${params.actorId}>.\n` +
        `**Canal:** <#${params.channelId}>`
      )
      .setFooter({ text: new Date().toLocaleString('pt-BR') });
  }

  return new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle('🎙 Sala de Voz do Ticket')
    .setDescription(
      `A sala de voz do ticket foi criada por <@${params.actorId}>.\n` +
      `**Canal:** <#${params.channelId}>`
    )
    .setFooter({ text: 'Use os botões abaixo para acessar ou encerrar a sala.' });
}

function buildVoicePanelButtons(guildId: string, voiceChannelId: string, ticketId: string, disabledClose = false): ActionRowBuilder<ButtonBuilder> {
  const accessButton = new ButtonBuilder()
    .setStyle(ButtonStyle.Link)
    .setLabel('Acessar Voz')
    .setURL(buildDiscordChannelUrl(guildId, voiceChannelId));

  const closeButton = new ButtonBuilder()
    .setCustomId(`tkt:voiceclose:${ticketId}`)
    .setLabel('🔴 Fechar Voz')
    .setStyle(ButtonStyle.Danger)
    .setDisabled(disabledClose);

  return new ActionRowBuilder<ButtonBuilder>().addComponents(accessButton, closeButton);
}

async function getLinkedTicketOptions(guildId: string) {
  return prisma.ticketCategory.findMany({
    where: { guildId, parentCategoryId: { not: null } },
    orderBy: { order: 'asc' },
    take: 25,
  });
}

async function getTicketStaffRoleIds(guildId: string, legacyRoleId?: string | null): Promise<string[]> {
  const ids: string[] = [];

  // Compatibilidade: se o processo estiver com Prisma Client antigo em memória,
  // ticketStaffRole pode não existir ainda. Nesse caso, usa fallback legado.
  const dynamicPrisma = prisma as unknown as {
    ticketStaffRole?: {
      findMany?: (args: unknown) => Promise<Array<{ roleId: string }>>;
    };
  };

  if (dynamicPrisma.ticketStaffRole?.findMany) {
    const rows = await dynamicPrisma.ticketStaffRole
      .findMany({
        where: { guildId },
        orderBy: { createdAt: 'asc' },
      })
      .catch(() => []);
    ids.push(...rows.map((r) => r.roleId));
  }

  if (ids.length === 0 && legacyRoleId) ids.push(legacyRoleId);

  if (ids.length === 0) {
    const legacy = await prisma.guildSettings
      .findUnique({
        where: { id: guildId },
        select: { ticketStaffRoleId: true },
      })
      .catch(() => null);
    if (legacy?.ticketStaffRoleId) ids.push(legacy.ticketStaffRoleId);
  }

  return [...new Set(ids)];
}

async function resolveTicketStaffRoles(
  guild: Guild,
  guildId: string,
  legacyRoleId?: string | null,
) {
  const ids = await getTicketStaffRoleIds(guildId, legacyRoleId);
  if (ids.length === 0) return [];
  const roles = await Promise.all(ids.map((id) => guild.roles.fetch(id).catch(() => null)));
  return roles.filter((r): r is NonNullable<typeof r> => !!r);
}

async function userCanManageTicket(guild: Guild, guildId: string, userId: string): Promise<boolean> {
  const member = await guild.members.fetch(userId).catch(() => null);
  if (!member) return false;
  if (member.permissions.has(PermissionsBitField.Flags.Administrator)) return true;

  const staffRoleIds = await getTicketStaffRoleIds(guildId);
  if (staffRoleIds.length === 0) return false;
  return staffRoleIds.some((roleId) => member.roles.cache.has(roleId));
}

function buildTicketOptionSelect(
  options: Array<{ id: string; label: string; description: string | null; emoji: string | null }>,
  placeholder: string,
) {
  return new StringSelectMenuBuilder()
    .setCustomId('tkt:open:category')
    .setPlaceholder(placeholder || '➡️ Clique aqui para selecionar...')
    .setMinValues(1)
    .setMaxValues(1)
    .addOptions(
      options.map((opt) => ({
        label: opt.label.slice(0, 100),
        value: opt.id,
        description: (opt.description || 'Abrir atendimento nesta opção').slice(0, 100),
        emoji: parseOptionEmoji(opt.emoji),
      })),
    );
}

async function refreshPanelSelectMessage(
  interaction: import('discord.js').StringSelectMenuInteraction,
  guildId: string,
  settings: TicketPanelLayoutSettings,
): Promise<void> {
  const options = await getLinkedTicketOptions(guildId);
  if (options.length === 0) return;

  const refreshed = buildTicketOptionSelect(options, settings.ticketPanelButtonLabel || '➡️ Clique aqui para selecionar...');

  if (interaction.message.flags.has(MessageFlags.IsComponentsV2)) {
    await interaction.message.edit({
      flags: MessageFlags.IsComponentsV2,
      components: buildTicketPanelV2Components(settings, refreshed),
    }).catch(() => null);
    return;
  }

  await interaction.message
    .edit({
      components: [new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(refreshed)],
    })
    .catch(() => null);
}

function formatTranscriptLine(message: Message): string {
  const when = new Date(message.createdTimestamp).toLocaleString('pt-BR');
  const chunks: string[] = [];

  if (message.content?.trim()) chunks.push(message.content.trim());

  if (message.attachments.size > 0) {
    const links = [...message.attachments.values()].map((a) => a.url).join(' | ');
    chunks.push(`[anexos] ${links}`);
  }

  if (message.embeds.length > 0) {
    const embedSummary = message.embeds
      .map((e) => e.title || e.description?.slice(0, 80) || 'embed')
      .join(' | ');
    chunks.push(`[embeds] ${embedSummary}`);
  }

  const body = chunks.length ? chunks.join(' | ') : '[mensagem sem texto]';
  return `[${when}] ${message.author.tag} (${message.author.id}): ${body}`;
}

async function collectTranscriptLines(channel: TextChannel): Promise<string[]> {
  const collected: Message[] = [];
  let before: string | undefined;

  while (collected.length < 1000) {
    const batch = await channel.messages.fetch({ limit: 100, before }).catch(() => null);
    if (!batch || batch.size === 0) break;

    const values = [...batch.values()];
    collected.push(...values);
    before = values[values.length - 1]?.id;

    if (batch.size < 100) break;
  }

  collected.sort((a, b) => a.createdTimestamp - b.createdTimestamp);
  return collected.map(formatTranscriptLine);
}

async function sendTicketTranscriptLog(params: {
  client: Client;
  guildId: string;
  embed: EmbedBuilder;
  attachment: AttachmentBuilder;
}): Promise<void> {
  const config = await prisma.channelConfig.findUnique({
    where: { guildId_key: { guildId: params.guildId, key: CHANNEL_KEYS.LOG_TICKETS } },
  });
  if (!config) return;

  const guild = params.client.guilds.cache.get(params.guildId);
  if (!guild) return;

  const logChannel = await guild.channels.fetch(config.channelId).catch(() => null);
  if (!logChannel || logChannel.type !== ChannelType.GuildText) return;

  await logChannel.send({
    embeds: [params.embed],
    files: [params.attachment],
  }).catch(() => null);
}

async function findBlockingTicket(guild: Guild, guildId: string, userId: string) {
  const candidates = await prisma.ticket.findMany({
    where: {
      guildId,
      userId,
      status: { in: ['OPEN', 'AWAITING_USER'] },
    },
    orderBy: { createdAt: 'desc' },
    take: 10,
  });

  if (candidates.length === 0) return null;

  const staleIds: string[] = [];

  for (const candidate of candidates) {
    const channel = await guild.channels.fetch(candidate.channelId).catch(() => null);
    if (channel) return candidate;
    staleIds.push(candidate.id);
  }

  if (staleIds.length > 0) {
    await prisma.ticket.updateMany({
      where: { id: { in: staleIds } },
      data: {
        status: 'CLOSED',
        closedAt: new Date(),
        closedById: 'SYSTEM_STALE_CLEANUP',
      },
    });
  }

  return null;
}

// ────────────────────────────────────────────────────────────────────────────
// /ticket-panel
// ────────────────────────────────────────────────────────────────────────────

export async function handleTicketPanelCommand(
  interaction: ChatInputCommandInteraction,
  _client: Client,
): Promise<void> {
  if (!interaction.guildId || !interaction.guild || !interaction.channel) return;

  const member = await interaction.guild.members.fetch(interaction.user.id).catch(() => null);
  if (!member?.permissions.has(PermissionsBitField.Flags.Administrator)) {
    await interaction.reply({ embeds: [errEmbed('Apenas administradores podem usar este comando.')], flags: MessageFlags.Ephemeral });
    return;
  }

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const settings = await ensureGuildSettings(interaction.guildId, interaction.guild.name);
  const options = await getLinkedTicketOptions(interaction.guildId);

  if (options.length === 0) {
    await interaction.editReply({
      embeds: [errEmbed('Nenhuma opção de ticket vinculada foi encontrada. Configure em /config → Tickets.')],
    });
    return;
  }

  const embed = buildTicketPanelEmbed({
    ticketPanelTitle: settings.ticketPanelTitle,
    ticketPanelDescription: settings.ticketPanelDescription,
    ticketPanelAlertText: settings.ticketPanelAlertText,
    ticketPanelButtonLabel: settings.ticketPanelButtonLabel,
    ticketPanelBannerUrl: settings.ticketPanelBannerUrl,
    ticketPanelColor: settings.ticketPanelColor,
  });

  const select = buildTicketOptionSelect(
    options,
    settings.ticketPanelButtonLabel || '➡️ Clique aqui para selecionar...',
  );

  const channel = interaction.channel as GuildTextBasedChannel;
  try {
    await channel.send({
      flags: MessageFlags.IsComponentsV2,
      components: buildTicketPanelV2Components(
        {
          ticketPanelTitle: settings.ticketPanelTitle,
          ticketPanelDescription: settings.ticketPanelDescription,
          ticketPanelAlertText: settings.ticketPanelAlertText,
          ticketPanelButtonLabel: settings.ticketPanelButtonLabel,
          ticketPanelBannerUrl: settings.ticketPanelBannerUrl,
          ticketPanelColor: settings.ticketPanelColor,
        },
        select,
      ),
    });
  } catch {
    await channel.send({
      embeds: [embed],
      components: [new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(select)],
    });
  }

  await interaction.editReply({ embeds: [okEmbed('Painel de tickets postado.')] });
}

// ────────────────────────────────────────────────────────────────────────────
// Interaction dispatcher
// ────────────────────────────────────────────────────────────────────────────

export async function handleTicketInteraction(interaction: Interaction, client: Client): Promise<void> {
  if (interaction.isButton()) {
    const { customId } = interaction;

    if (customId === 'tkt:open') {
      await handleOpenButton(interaction, client);
      return;
    }

    if (customId.startsWith('tkt:close:')) {
      await handleCloseButton(interaction, client);
      return;
    }

    if (customId.startsWith('tkt:add:')) {
      await handleAddUserButton(interaction);
      return;
    }

    if (customId.startsWith('tkt:remove:')) {
      await handleRemoveUserButton(interaction);
      return;
    }

    if (customId.startsWith('tkt:voice:')) {
      await handleCreateVoiceButton(interaction);
      return;
    }

    if (customId.startsWith('tkt:voiceclose:')) {
      await handleCloseVoiceButton(interaction);
      return;
    }

    if (customId.startsWith('tkt:notify:')) {
      await handleNotifyUserButton(interaction, client);
      return;
    }
  }

  if (interaction.isStringSelectMenu() && interaction.customId === 'tkt:open:category') {
    await handleCategorySelect(interaction, client);
    return;
  }

  if (interaction.isUserSelectMenu() && interaction.customId.startsWith('tkt:addsel:')) {
    await handleAddUserSelect(interaction);
    return;
  }

  if (interaction.isUserSelectMenu() && interaction.customId.startsWith('tkt:remsel:')) {
    await handleRemoveUserSelect(interaction);
  }
}

// ────────────────────────────────────────────────────────────────────────────
// Open button
// ────────────────────────────────────────────────────────────────────────────

async function handleOpenButton(interaction: import('discord.js').ButtonInteraction, _client: Client): Promise<void> {
  if (!interaction.guildId || !interaction.guild) return;

  if (isOnOpenCooldown(interaction.guildId, interaction.user.id)) {
    await interaction.reply({
      embeds: [errEmbed('Aguarde alguns segundos antes de tentar abrir outro ticket.')],
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const guildId = interaction.guildId;
  const userId = interaction.user.id;

  const existing = await findBlockingTicket(interaction.guild, guildId, userId);

  if (existing) {
    await interaction.editReply({
      embeds: [buildTicketAlreadyOpenEmbed(existing.channelId)],
      components: [buildAccessButtonRow(buildDiscordChannelUrl(guildId, existing.channelId))],
    });
    return;
  }

  const settings = await ensureGuildSettings(guildId, interaction.guild.name);
  const staffRoles = await resolveTicketStaffRoles(interaction.guild, guildId, settings.ticketStaffRoleId);
  if (staffRoles.length === 0) {
    await interaction.editReply({
      embeds: [errEmbed('Sistema de ticket indisponível no momento. Configure pelo menos 1 cargo de staff em /config → Tickets.')],
    });
    return;
  }

  const categories = await getLinkedTicketOptions(guildId);

  if (categories.length === 0) {
    await interaction.editReply({
      embeds: [errEmbed('Nenhuma opção de ticket vinculada foi encontrada. Configure em /config → Tickets.')],
    });
    return;
  }

  const select = new StringSelectMenuBuilder()
    .setCustomId('tkt:open:category')
    .setPlaceholder('Selecione a opção do atendimento')
    .setMinValues(1)
    .setMaxValues(1)
    .addOptions(
      categories.map((c) => ({
        label: c.label.slice(0, 100),
        value: c.id,
        description: (c.description || 'Abrir atendimento nesta opção').slice(0, 100),
        emoji: parseOptionEmoji(c.emoji),
      })),
    );

  await interaction.editReply({
    embeds: [okEmbed('Escolha a opção para abrir seu atendimento.')],
    components: [new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(select)],
  });
}

async function handleCategorySelect(interaction: import('discord.js').StringSelectMenuInteraction, _client: Client): Promise<void> {
  if (!interaction.guildId || !interaction.guild) return;

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const guildId = interaction.guildId;
  const userId = interaction.user.id;
  const categoryId = interaction.values[0];

  const existing = await findBlockingTicket(interaction.guild, guildId, userId);

  if (existing) {
    await interaction.editReply({
      embeds: [buildTicketAlreadyOpenEmbed(existing.channelId)],
      components: [buildAccessButtonRow(buildDiscordChannelUrl(guildId, existing.channelId))],
    });
    return;
  }

  const [settings, category] = await Promise.all([
    ensureGuildSettings(guildId, interaction.guild.name),
    prisma.ticketCategory.findFirst({ where: { id: categoryId, guildId } }),
  ]);

  await refreshPanelSelectMessage(
    interaction,
    guildId,
    {
      ticketPanelTitle: settings.ticketPanelTitle,
      ticketPanelDescription: settings.ticketPanelDescription,
      ticketPanelAlertText: settings.ticketPanelAlertText,
      ticketPanelButtonLabel: settings.ticketPanelButtonLabel,
      ticketPanelBannerUrl: settings.ticketPanelBannerUrl,
      ticketPanelColor: settings.ticketPanelColor,
    },
  );

  if (!category) {
    await interaction.editReply({ embeds: [errEmbed('Opção inválida ou removida.')], components: [] });
    return;
  }

  if (!category.parentCategoryId) {
    await interaction.editReply({
      embeds: [errEmbed('Esta opção ainda não está vinculada a uma categoria do servidor. Avise a staff.')],
      components: [],
    });
    return;
  }

  const staffRoles = await resolveTicketStaffRoles(interaction.guild, guildId, settings.ticketStaffRoleId);
  if (staffRoles.length === 0) {
    await interaction.editReply({
      embeds: [errEmbed('Sistema de ticket indisponível no momento. Configure pelo menos 1 cargo de staff em /config → Tickets.')],
      components: [],
    });
    return;
  }

  const safeCategory = sanitizeChannelPart(category.label, 14);
  const safeUser = sanitizeChannelPart(interaction.user.username, 14);
  const parentCategory = await interaction.guild.channels.fetch(category.parentCategoryId).catch(() => null);
  if (!parentCategory || parentCategory.type !== ChannelType.GuildCategory) {
    await interaction.editReply({
      embeds: [errEmbed('A categoria de organização configurada para esta opção não existe mais. Avise a staff.')],
      components: [],
    });
    return;
  }

  const ticketChannel = await interaction.guild.channels.create({
    name: `ticket-${safeCategory}-${safeUser}`.slice(0, 100),
    type: ChannelType.GuildText,
    parent: parentCategory.id,
    permissionOverwrites: [
      { id: interaction.guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
      {
        id: userId,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ReadMessageHistory,
          PermissionFlagsBits.AttachFiles,
          PermissionFlagsBits.EmbedLinks,
        ],
      },
      {
        id: interaction.guild.members.me?.id ?? interaction.client.user.id,
        allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.ManageChannels],
      },
      ...staffRoles.map((role) => ({
        id: role.id,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ReadMessageHistory,
          PermissionFlagsBits.ManageMessages,
          PermissionFlagsBits.ManageChannels,
        ],
      })),
    ],
  });

  const ticket = await prisma.ticket.create({
    data: { guildId, userId, channelId: ticketChannel.id, categoryId: category.id, status: 'OPEN', voiceChannelId: null },
  });

  const closeButton = new ButtonBuilder()
    .setCustomId(`tkt:close:${ticket.id}`)
    .setLabel('🔒 Fechar Ticket')
    .setStyle(ButtonStyle.Danger);

  const addUserButton = new ButtonBuilder()
    .setCustomId(`tkt:add:${ticket.id}`)
    .setLabel('➕ Adicionar Pessoa')
    .setStyle(ButtonStyle.Secondary);

  const removeUserButton = new ButtonBuilder()
    .setCustomId(`tkt:remove:${ticket.id}`)
    .setLabel('➖ Remover Pessoa')
    .setStyle(ButtonStyle.Secondary);

  const voiceButton = new ButtonBuilder()
    .setCustomId(`tkt:voice:${ticket.id}`)
    .setLabel('🎙 Criar Voz')
    .setStyle(ButtonStyle.Primary);

  const notifyButton = new ButtonBuilder()
    .setCustomId(`tkt:notify:${ticket.id}`)
    .setLabel('🔔 Avisar Usuário')
    .setStyle(ButtonStyle.Secondary);

  const roleMentions = staffRoles.map((r) => `<@&${r.id}>`).join(' ');

  await ticketChannel.send({
    content: `<@${userId}> ${roleMentions}`.trim(),
    embeds: [
      new EmbedBuilder()
        .setColor(0x5865f2)
        .setTitle('🎫 Ticket Aberto')
        .setDescription(`**Categoria:** ${category.emoji ?? '🎫'} ${category.label}\n\nDescreva seu problema. Nossa equipe responderá em breve.`),
    ],
    components: [
      new ActionRowBuilder<ButtonBuilder>().addComponents(closeButton, addUserButton, removeUserButton, voiceButton, notifyButton),
    ],
  });

  await interaction.user.send({
    embeds: [buildTicketDmOpenEmbed(interaction.guild.name)],
    components: [buildAccessButtonRow(ticketChannel.url)],
  }).catch(() => null);

  await writeAuditLog({
    guildId,
    actorId: userId,
    type: LogType.TICKET_OPENED,
    description: `Ticket aberto: ${ticketChannel.id} | categoria: ${category.label}`,
  });

  await interaction.editReply({
    embeds: [buildTicketOpenedAckEmbed(ticketChannel.id)],
    components: [buildAccessButtonRow(ticketChannel.url)],
  });
}

async function getOpenTicketById(ticketId: string) {
  const ticket = await prisma.ticket.findUnique({ where: { id: ticketId } });
  if (!ticket || ticket.status === 'CLOSED') return null;
  return ticket;
}

async function handleAddUserButton(interaction: import('discord.js').ButtonInteraction): Promise<void> {
  if (!interaction.guildId || !interaction.guild) return;
  const ticketId = interaction.customId.split(':')[2];
  const ticket = await getOpenTicketById(ticketId);
  if (!ticket) {
    await interaction.reply({ embeds: [errEmbed('Ticket não encontrado ou já fechado.')], flags: MessageFlags.Ephemeral });
    return;
  }

  const canManage = await userCanManageTicket(interaction.guild, interaction.guildId, interaction.user.id);
  if (!canManage) {
    await interaction.reply({ embeds: [errEmbed('Sem permissão para gerenciar este ticket.')], flags: MessageFlags.Ephemeral });
    return;
  }

  await interaction.reply({
    flags: MessageFlags.Ephemeral,
    embeds: [okEmbed('Selecione quem deseja adicionar ao ticket.')],
    components: [
      new ActionRowBuilder<UserSelectMenuBuilder>().addComponents(
        new UserSelectMenuBuilder()
          .setCustomId(`tkt:addsel:${ticket.id}`)
          .setPlaceholder('Escolha usuários para adicionar')
          .setMinValues(1)
          .setMaxValues(5),
      ),
    ],
  });
}

async function handleRemoveUserButton(interaction: import('discord.js').ButtonInteraction): Promise<void> {
  if (!interaction.guildId || !interaction.guild) return;
  const ticketId = interaction.customId.split(':')[2];
  const ticket = await getOpenTicketById(ticketId);
  if (!ticket) {
    await interaction.reply({ embeds: [errEmbed('Ticket não encontrado ou já fechado.')], flags: MessageFlags.Ephemeral });
    return;
  }

  const canManage = await userCanManageTicket(interaction.guild, interaction.guildId, interaction.user.id);
  if (!canManage) {
    await interaction.reply({ embeds: [errEmbed('Sem permissão para gerenciar este ticket.')], flags: MessageFlags.Ephemeral });
    return;
  }

  await interaction.reply({
    flags: MessageFlags.Ephemeral,
    embeds: [okEmbed('Selecione quem deseja remover do ticket.')],
    components: [
      new ActionRowBuilder<UserSelectMenuBuilder>().addComponents(
        new UserSelectMenuBuilder()
          .setCustomId(`tkt:remsel:${ticket.id}`)
          .setPlaceholder('Escolha usuários para remover')
          .setMinValues(1)
          .setMaxValues(5),
      ),
    ],
  });
}

async function handleAddUserSelect(interaction: import('discord.js').UserSelectMenuInteraction): Promise<void> {
  if (!interaction.guildId || !interaction.guild) return;
  const ticketId = interaction.customId.split(':')[2];
  const ticket = await getOpenTicketById(ticketId);
  if (!ticket) {
    await interaction.reply({ embeds: [errEmbed('Ticket não encontrado ou já fechado.')], flags: MessageFlags.Ephemeral });
    return;
  }

  const canManage = await userCanManageTicket(interaction.guild, interaction.guildId, interaction.user.id);
  if (!canManage) {
    await interaction.reply({ embeds: [errEmbed('Sem permissão para gerenciar este ticket.')], flags: MessageFlags.Ephemeral });
    return;
  }

  const channel = await interaction.guild.channels.fetch(ticket.channelId).catch(() => null);
  if (!channel || channel.type !== ChannelType.GuildText) {
    await interaction.reply({ embeds: [errEmbed('Canal do ticket não encontrado.')], flags: MessageFlags.Ephemeral });
    return;
  }

  for (const targetId of interaction.values) {
    await channel.permissionOverwrites.edit(targetId, {
      ViewChannel: true,
      SendMessages: true,
      ReadMessageHistory: true,
      AttachFiles: true,
      EmbedLinks: true,
    }).catch(() => null);
  }

  await channel.send(`👥 ${interaction.values.map((id) => `<@${id}>`).join(' ')} adicionado(s) por <@${interaction.user.id}>.`).catch(() => null);
  await interaction.reply({ embeds: [okEmbed('Usuário(s) adicionado(s) com sucesso.')], flags: MessageFlags.Ephemeral });
}

async function handleRemoveUserSelect(interaction: import('discord.js').UserSelectMenuInteraction): Promise<void> {
  if (!interaction.guildId || !interaction.guild) return;
  const ticketId = interaction.customId.split(':')[2];
  const ticket = await getOpenTicketById(ticketId);
  if (!ticket) {
    await interaction.reply({ embeds: [errEmbed('Ticket não encontrado ou já fechado.')], flags: MessageFlags.Ephemeral });
    return;
  }

  const canManage = await userCanManageTicket(interaction.guild, interaction.guildId, interaction.user.id);
  if (!canManage) {
    await interaction.reply({ embeds: [errEmbed('Sem permissão para gerenciar este ticket.')], flags: MessageFlags.Ephemeral });
    return;
  }

  const channel = await interaction.guild.channels.fetch(ticket.channelId).catch(() => null);
  if (!channel || channel.type !== ChannelType.GuildText) {
    await interaction.reply({ embeds: [errEmbed('Canal do ticket não encontrado.')], flags: MessageFlags.Ephemeral });
    return;
  }

  const removed: string[] = [];
  for (const targetId of interaction.values) {
    if (targetId === ticket.userId) continue;
    await channel.permissionOverwrites.delete(targetId).catch(() => null);
    removed.push(targetId);
  }

  if (removed.length > 0) {
    await channel.send(`🚫 ${removed.map((id) => `<@${id}>`).join(' ')} removido(s) por <@${interaction.user.id}>.`).catch(() => null);
    await interaction.reply({ embeds: [okEmbed('Usuário(s) removido(s) com sucesso.')], flags: MessageFlags.Ephemeral });
    return;
  }

  await interaction.reply({ embeds: [errEmbed('Não foi possível remover o dono do ticket.')], flags: MessageFlags.Ephemeral });
}

async function handleCreateVoiceButton(interaction: import('discord.js').ButtonInteraction): Promise<void> {
  if (!interaction.guildId || !interaction.guild) return;
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const ticketId = interaction.customId.split(':')[2];
  const ticket = await getOpenTicketById(ticketId);
  if (!ticket) {
    await interaction.editReply({ embeds: [errEmbed('Ticket não encontrado ou já fechado.')] });
    return;
  }

  const canManage = await userCanManageTicket(interaction.guild, interaction.guildId, interaction.user.id);
  if (!canManage) {
    await interaction.editReply({ embeds: [errEmbed('Sem permissão para gerenciar este ticket.')] });
    return;
  }

  if (ticket.voiceChannelId) {
    const existingVoice = await interaction.guild.channels.fetch(ticket.voiceChannelId).catch(() => null);
    if (existingVoice && (existingVoice.type === ChannelType.GuildVoice || existingVoice.type === ChannelType.GuildStageVoice)) {
      await interaction.editReply({
        embeds: [okEmbed(`Canal de voz já existe: <#${existingVoice.id}>`)],
        components: [buildAccessButtonRow(buildDiscordChannelUrl(interaction.guildId, existingVoice.id))],
      });
      return;
    }
  }

  const textChannel = await interaction.guild.channels.fetch(ticket.channelId).catch(() => null);
  if (!textChannel || textChannel.type !== ChannelType.GuildText) {
    await interaction.editReply({ embeds: [errEmbed('Canal de texto do ticket não encontrado.')] });
    return;
  }

  const voiceChannel = await interaction.guild.channels.create({
    name: `voz-${textChannel.name}`.slice(0, 100),
    type: ChannelType.GuildVoice,
    parent: textChannel.parentId ?? undefined,
    permissionOverwrites: [...textChannel.permissionOverwrites.cache.values()].map((ow) => ({
      id: ow.id,
      allow: ow.allow.bitfield,
      deny: ow.deny.bitfield,
    })),
  });

  await prisma.ticket.update({
    where: { id: ticket.id },
    data: { voiceChannelId: voiceChannel.id },
  });

  await textChannel.send({
    embeds: [buildVoicePanelEmbed({ channelId: voiceChannel.id, actorId: interaction.user.id })],
    components: [buildVoicePanelButtons(interaction.guildId, voiceChannel.id, ticket.id)],
  }).catch(() => null);

  await interaction.editReply({
    embeds: [okEmbed(`Canal de voz criado: <#${voiceChannel.id}>`)],
    components: [buildVoicePanelButtons(interaction.guildId, voiceChannel.id, ticket.id)],
  });
}

async function handleCloseVoiceButton(interaction: import('discord.js').ButtonInteraction): Promise<void> {
  if (!interaction.guildId || !interaction.guild) return;
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const ticketId = interaction.customId.split(':')[2];
  const ticket = await getOpenTicketById(ticketId);
  if (!ticket) {
    await interaction.editReply({ embeds: [errEmbed('Ticket não encontrado ou já fechado.')] });
    return;
  }

  const isOwner = interaction.user.id === ticket.userId;
  const canManage = await userCanManageTicket(interaction.guild, interaction.guildId, interaction.user.id);
  if (!isOwner && !canManage) {
    await interaction.editReply({ embeds: [errEmbed('Sem permissão para fechar a sala de voz.')] });
    return;
  }

  if (!ticket.voiceChannelId) {
    await interaction.editReply({ embeds: [errEmbed('Este ticket não possui canal de voz ativo.')] });
    return;
  }

  const voiceChannel = await interaction.guild.channels.fetch(ticket.voiceChannelId).catch(() => null);
  if (!voiceChannel || (voiceChannel.type !== ChannelType.GuildVoice && voiceChannel.type !== ChannelType.GuildStageVoice)) {
    await prisma.ticket.update({
      where: { id: ticket.id },
      data: { voiceChannelId: null },
    }).catch(() => null);
    await interaction.editReply({ embeds: [okEmbed('A sala de voz já não existia. Estado do ticket sincronizado.')] });
    return;
  }

  const closedVoiceId = voiceChannel.id;
  await voiceChannel.delete().catch(() => null);
  await prisma.ticket.update({
    where: { id: ticket.id },
    data: { voiceChannelId: null },
  }).catch(() => null);

  const ticketTextChannel = await interaction.guild.channels.fetch(ticket.channelId).catch(() => null);
  if (ticketTextChannel && ticketTextChannel.type === ChannelType.GuildText) {
    await ticketTextChannel.send({
      embeds: [buildVoicePanelEmbed({ channelId: closedVoiceId, actorId: interaction.user.id, closed: true })],
    }).catch(() => null);
  }

  await interaction.editReply({ embeds: [okEmbed('Sala de voz encerrada com sucesso.')] });
}

async function handleNotifyUserButton(
  interaction: import('discord.js').ButtonInteraction,
  client: Client,
): Promise<void> {
  if (!interaction.guildId || !interaction.guild) return;
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const ticketId = interaction.customId.split(':')[2];
  const ticket = await getOpenTicketById(ticketId);
  if (!ticket) {
    await interaction.editReply({ embeds: [errEmbed('Ticket não encontrado ou já fechado.')] });
    return;
  }

  const canManage = await userCanManageTicket(interaction.guild, interaction.guildId, interaction.user.id);
  if (!canManage) {
    await interaction.editReply({ embeds: [errEmbed('Sem permissão para avisar o usuário.')] });
    return;
  }

  const remaining = getNotifyCooldownRemainingMs(ticket.id);
  if (remaining > 0) {
    const seconds = Math.ceil(remaining / 1000);
    await interaction.editReply({ embeds: [errEmbed(`Aguarde ${seconds}s antes de enviar outro aviso.`)] });
    return;
  }

  const user = await client.users.fetch(ticket.userId).catch(() => null);
  if (!user) {
    await interaction.editReply({ embeds: [errEmbed('Não foi possível localizar o usuário do ticket.')] });
    return;
  }

  const channel = await interaction.guild.channels.fetch(ticket.channelId).catch(() => null);
  const accessUrl = channel?.type === ChannelType.GuildText
    ? buildDiscordChannelUrl(interaction.guildId, channel.id)
    : null;

  const dmOk = await user.send({
    embeds: [buildTicketDmNotifyEmbed(interaction.guild.name, interaction.user.username)],
    components: accessUrl ? [buildAccessButtonRow(accessUrl)] : [],
  }).then(() => true).catch(() => false);

  if (!dmOk) {
    await interaction.editReply({
      embeds: [errEmbed('Não foi possível enviar DM para o usuário (DM fechada ou bloqueada).')],
    });
    return;
  }

  notifyUserCooldown.set(ticket.id, Date.now());

  await interaction.editReply({ embeds: [okEmbed('Aviso enviado em DM para o usuário com sucesso.')] });
}

// ────────────────────────────────────────────────────────────────────────────
// Close button
// ────────────────────────────────────────────────────────────────────────────

async function handleCloseButton(interaction: import('discord.js').ButtonInteraction, client: Client): Promise<void> {
  if (!interaction.guildId || !interaction.guild) return;

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const { customId } = interaction;
  const ticketId = customId.split(':')[2];

  const ticket = await prisma.ticket.findUnique({ where: { id: ticketId } });
  if (!ticket || ticket.status === 'CLOSED') {
    await interaction.editReply({ embeds: [errEmbed('Ticket não encontrado ou já fechado.')] });
    return;
  }

  const isOwner = interaction.user.id === ticket.userId;
  const canManage = await userCanManageTicket(interaction.guild, interaction.guildId, interaction.user.id);

  if (!isOwner && !canManage) {
    await interaction.editReply({ embeds: [errEmbed('Sem permissão para fechar este ticket.')] });
    return;
  }

  await closeTicket(ticket.id, ticket, interaction.guild, client, interaction.user.id);
  await interaction.editReply({ embeds: [okEmbed('Ticket fechado.')] });
}

// ────────────────────────────────────────────────────────────────────────────
// closeTicket — internal, exported for cron
// ────────────────────────────────────────────────────────────────────────────

export async function closeTicket(
  ticketId: string,
  ticket: { channelId: string; guildId: string; userId: string; voiceChannelId?: string | null },
  guild: Guild,
  client: Client,
  closedById: string,
): Promise<void> {
  await prisma.ticket.update({
    where: { id: ticketId },
    data: { status: 'CLOSED', closedAt: new Date(), closedById },
  });

  const channel = await guild.channels.fetch(ticket.channelId).catch(() => null);
  const textChannel = channel?.type === ChannelType.GuildText ? channel : null;
  const transcriptLines = textChannel ? await collectTranscriptLines(textChannel) : [];

  const transcriptHeader = [
    `Guild: ${guild.name} (${guild.id})`,
    `Canal: #${textChannel?.name ?? 'desconhecido'} (${ticket.channelId})`,
    `Usuário: ${ticket.userId}`,
    `Fechado por: ${closedById}`,
    `Data fechamento: ${new Date().toLocaleString('pt-BR')}`,
    '',
    '================ TRANSCRIPT ================',
    '',
  ];

  const transcriptContent = [...transcriptHeader, ...(transcriptLines.length ? transcriptLines : ['(sem mensagens capturadas)'])].join('\n');
  const transcriptFileName = `transcript-${ticket.channelId}-${new Date().toISOString().slice(0, 10)}.txt`;
  const transcriptAttachment = new AttachmentBuilder(Buffer.from(transcriptContent, 'utf8'), {
    name: transcriptFileName,
  });

  const transcriptEmbed = logEmbed({
    title: '🎫 Ticket Fechado',
    description:
      `**Usuário:** <@${ticket.userId}>\n` +
      `**Fechado por:** <@${closedById}>\n` +
      `**Canal:** <#${ticket.channelId}>\n` +
      `**Mensagens no transcript:** ${transcriptLines.length}\n\n` +
      `📎 Transcript completo anexado abaixo.`,
    color: LogColors.NEUTRAL,
    footer: `Arquivo: ${transcriptFileName}`,
  });

  await sendTicketTranscriptLog({
    client,
    guildId: ticket.guildId,
    embed: transcriptEmbed,
    attachment: transcriptAttachment,
  });

  await writeAuditLog({
    guildId: ticket.guildId,
    actorId: closedById,
    type: LogType.TICKET_CLOSED,
    description: `Ticket ${ticket.channelId} fechado.`,
  });

  const user = await client.users.fetch(ticket.userId).catch(() => null);
  if (user) {
    await user.send({
      embeds: [buildTicketDmClosedEmbed(guild.name)],
    }).catch(() => null);
  }

  if (ticket.voiceChannelId) {
    const voiceChannel = await guild.channels.fetch(ticket.voiceChannelId).catch(() => null);
    if (voiceChannel && (voiceChannel.type === ChannelType.GuildVoice || voiceChannel.type === ChannelType.GuildStageVoice)) {
      await voiceChannel.delete().catch(() => null);
    }
  }

  setTimeout(async () => {
    if (channel) await (channel as import('discord.js').TextChannel).delete().catch(() => null);
  }, 5000);
}

// ────────────────────────────────────────────────────────────────────────────
// messageCreate event
// ────────────────────────────────────────────────────────────────────────────

export async function handleMessageCreate(message: Message): Promise<void> {
  if (message.author.bot || !message.guildId) return;

  const ticket = await prisma.ticket.findUnique({
    where: { channelId: message.channelId },
  });
  if (!ticket || ticket.status === 'CLOSED') return;

  await prisma.ticket.update({
    where: { id: ticket.id },
    data: { lastActivity: new Date() },
  });
}

// ────────────────────────────────────────────────────────────────────────────
// Cron
// ────────────────────────────────────────────────────────────────────────────

export function startTicketCron(client: Client): void {
  setInterval(async () => {
    try {
      const guilds = await prisma.guildSettings.findMany({
        select: { id: true, ticketInactivityHours: true },
      });

      for (const guild of guilds) {
        const cutoff = new Date(Date.now() - guild.ticketInactivityHours * 60 * 60 * 1000);
        const staleTickets = await prisma.ticket.findMany({
          where: {
            guildId: guild.id,
            status: { not: 'CLOSED' },
            lastActivity: { lt: cutoff },
          },
        });

        for (const ticket of staleTickets) {
          const discordGuild = client.guilds.cache.get(guild.id);
          if (!discordGuild) continue;
          await closeTicket(ticket.id, ticket, discordGuild, client, client.user!.id);
        }
      }
    } catch (err) {
      console.error('[TicketCron] erro:', err);
    }
  }, 5 * 60 * 1000);
}
