// src/modules/tickets/handler.ts
import {
  type ChatInputCommandInteraction,
  type Client,
  type Message,
  type Interaction,
  type Guild,
  type GuildTextBasedChannel,
  PermissionsBitField,
  PermissionFlagsBits,
  ChannelType,
  ButtonStyle,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
} from 'discord.js';
import { LogType } from '@prisma/client';
import { prisma } from '../../db/prisma.js';
import { CHANNEL_KEYS } from '../../core/constants.js';
import { okEmbed, errEmbed, logEmbed, LogColors } from '../../utils/embeds.js';
import { writeAuditLog, sendSegmentedLog } from '../logs/audit.js';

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
    await interaction.reply({ embeds: [errEmbed('Apenas administradores podem usar este comando.')], ephemeral: true });
    return;
  }

  await interaction.deferReply({ ephemeral: true });

  const embed = new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle('🎫 Suporte')
    .setDescription('Clique no botão abaixo para abrir um ticket com nossa equipe.');

  const button = new ButtonBuilder()
    .setCustomId('tkt:open')
    .setLabel('🎫 Abrir Ticket')
    .setStyle(ButtonStyle.Primary);

  const channel = interaction.channel as GuildTextBasedChannel;
  await channel.send({
    embeds: [embed],
    components: [new ActionRowBuilder<ButtonBuilder>().addComponents(button)],
  });

  await interaction.editReply({ embeds: [okEmbed('Painel de tickets postado.')] });
}

// ────────────────────────────────────────────────────────────────────────────
// Interaction dispatcher
// ────────────────────────────────────────────────────────────────────────────

export async function handleTicketInteraction(interaction: Interaction, client: Client): Promise<void> {
  if (!interaction.isButton()) return;

  const { customId } = interaction;

  if (customId === 'tkt:open') {
    await handleOpenButton(interaction, client);
    return;
  }

  if (customId.startsWith('tkt:close:')) {
    await handleCloseButton(interaction, client);
    return;
  }
}

// ────────────────────────────────────────────────────────────────────────────
// Open button
// ────────────────────────────────────────────────────────────────────────────

async function handleOpenButton(interaction: import('discord.js').ButtonInteraction, client: Client): Promise<void> {
  if (!interaction.guildId || !interaction.guild) return;

  await interaction.deferReply({ ephemeral: true });

  const guildId = interaction.guildId;
  const userId = interaction.user.id;

  const existing = await prisma.ticket.findFirst({
    where: { guildId, userId, status: { not: 'CLOSED' } },
  });

  if (existing) {
    await interaction.editReply({ embeds: [errEmbed(`Você já tem um ticket aberto: <#${existing.channelId}>`)] });
    return;
  }

  const guild = interaction.guild;

  const ticketChannel = await guild.channels.create({
    name: `ticket-${interaction.user.username}`,
    type: ChannelType.GuildText,
    permissionOverwrites: [
      { id: guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
      {
        id: userId,
        allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages],
      },
    ],
  });

  const ticket = await prisma.ticket.create({
    data: { guildId, userId, channelId: ticketChannel.id, status: 'OPEN' },
  });

  const closeButton = new ButtonBuilder()
    .setCustomId(`tkt:close:${ticket.id}`)
    .setLabel('🔒 Fechar Ticket')
    .setStyle(ButtonStyle.Danger);

  await ticketChannel.send({
    content: `<@${userId}>`,
    embeds: [
      new EmbedBuilder()
        .setColor(0x5865f2)
        .setTitle('🎫 Ticket Aberto')
        .setDescription('Descreva seu problema. Nossa equipe responderá em breve.'),
    ],
    components: [new ActionRowBuilder<ButtonBuilder>().addComponents(closeButton)],
  });

  await interaction.user.send(`✅ Ticket aberto: ${ticketChannel.url}`).catch(() => null);

  await writeAuditLog({
    guildId,
    actorId: userId,
    type: LogType.TICKET_OPENED,
    description: `Ticket aberto: ${ticketChannel.id}`,
  });

  await interaction.editReply({ embeds: [okEmbed(`Ticket aberto: <#${ticketChannel.id}>`)] });
}

// ────────────────────────────────────────────────────────────────────────────
// Close button
// ────────────────────────────────────────────────────────────────────────────

async function handleCloseButton(interaction: import('discord.js').ButtonInteraction, client: Client): Promise<void> {
  if (!interaction.guildId || !interaction.guild) return;

  await interaction.deferReply({ ephemeral: true });

  const { customId } = interaction;
  const ticketId = customId.split(':')[2];

  const ticket = await prisma.ticket.findUnique({ where: { id: ticketId } });
  if (!ticket || ticket.status === 'CLOSED') {
    await interaction.editReply({ embeds: [errEmbed('Ticket não encontrado ou já fechado.')] });
    return;
  }

  const isOwner = interaction.user.id === ticket.userId;
  const isAdmin = interaction.memberPermissions?.has(PermissionsBitField.Flags.Administrator);

  if (!isOwner && !isAdmin) {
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
  ticket: { channelId: string; guildId: string; userId: string },
  guild: Guild,
  client: Client,
  closedById: string,
): Promise<void> {
  await prisma.ticket.update({
    where: { id: ticketId },
    data: { status: 'CLOSED', closedAt: new Date(), closedById },
  });

  const channel = await guild.channels.fetch(ticket.channelId).catch(() => null);
  const messages: string[] = [];

  if (channel && channel.isTextBased()) {
    const fetched = await channel.messages.fetch({ limit: 100 }).catch(() => null);
    if (fetched) {
      fetched.reverse().forEach((m) => {
        messages.push(`[${m.author.tag}]: ${m.content || '[embed/arquivo]'}`);
      });
    }
  }

  const transcriptEmbed = logEmbed({
    title: '🎫 Ticket Fechado',
    description: `**Usuário:** <@${ticket.userId}>\n**Fechado por:** <@${closedById}>`,
    color: LogColors.NEUTRAL,
    fields:
      messages.length > 0
        ? [{ name: 'Transcript', value: messages.slice(0, 20).join('\n').slice(0, 1024) || '(vazio)' }]
        : [],
  });

  await sendSegmentedLog(client, ticket.guildId, CHANNEL_KEYS.LOG_TICKETS, transcriptEmbed);

  await writeAuditLog({
    guildId: ticket.guildId,
    actorId: closedById,
    type: LogType.TICKET_CLOSED,
    description: `Ticket ${ticket.channelId} fechado.`,
  });

  const user = await client.users.fetch(ticket.userId).catch(() => null);
  if (user) {
    await user.send('🎫 Seu ticket foi fechado. Obrigado pelo contato!').catch(() => null);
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
