// src/modules/panel/pages/canais.ts
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelSelectMenuBuilder,
  ChannelType,
  EmbedBuilder,
  type Client,
  type Interaction,
} from 'discord.js';
import { LogType } from '@prisma/client';
import { prisma } from '../../../db/prisma.js';
import { CHANNEL_KEYS } from '../../../core/constants.js';
import { writeAuditLog, sendSegmentedLog } from '../../logs/audit.js';
import { logEmbed, LogColors } from '../../../utils/embeds.js';
import type { PanelContext } from '../handler.js';

const CHANNEL_SLOTS: Record<string, string> = {
  log_geral:      CHANNEL_KEYS.LOGS_GENERAL,
  log_whitelist:  CHANNEL_KEYS.LOG_WHITELIST,
  log_tickets:    CHANNEL_KEYS.LOG_TICKETS,
  log_sugestoes:  CHANNEL_KEYS.LOG_SUGGESTIONS,
  log_badge:      CHANNEL_KEYS.LOG_BADGE,
  log_boost:      CHANNEL_KEYS.LOG_BOOST,
  log_liberacao:  CHANNEL_KEYS.LOG_RELEASE,
  log_suspeitos:  CHANNEL_KEYS.LOG_SUSPECT,
};

const CHANNEL_LABELS: Record<string, string> = {
  log_geral:      'Canal Log Geral',
  log_whitelist:  'Canal Log Whitelist',
  log_tickets:    'Canal Log Tickets',
  log_sugestoes:  'Canal Log Sugestões',
  log_badge:      'Canal Log Badges',
  log_boost:      'Canal Log Boosts',
  log_liberacao:  'Canal Log Liberação',
  log_suspeitos:  'Canal Log Suspeitos',
};

async function fetchChannelIds(guildId: string): Promise<Record<string, string | null>> {
  const keys = Object.values(CHANNEL_SLOTS);
  const rows = await prisma.channelConfig.findMany({ where: { guildId, key: { in: keys } } });
  const result: Record<string, string | null> = {};
  for (const slot of Object.keys(CHANNEL_SLOTS)) result[slot] = null;
  for (const row of rows) {
    const slot = Object.entries(CHANNEL_SLOTS).find(([, k]) => k === row.key)?.[0];
    if (slot) result[slot] = row.channelId;
  }
  return result;
}

function fmtChannel(id: string | null): string {
  return id ? `<#${id}>` : '*Não configurado*';
}

function buildCanaisEmbed(channels: Record<string, string | null>, page: 1 | 2): EmbedBuilder {
  const slots = page === 1
    ? ['log_geral', 'log_whitelist', 'log_tickets', 'log_sugestoes']
    : ['log_badge', 'log_boost', 'log_liberacao', 'log_suspeitos'];
  return new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle(`📋 Canais de Log — Página ${page}/2`)
    .addFields(slots.map(s => ({ name: CHANNEL_LABELS[s], value: fmtChannel(channels[s]), inline: true })));
}

function buildCanaisComponents(page: 1 | 2) {
  const slots = page === 1
    ? ['log_geral', 'log_whitelist', 'log_tickets', 'log_sugestoes']
    : ['log_badge', 'log_boost', 'log_liberacao', 'log_suspeitos'];

  const selects = slots.map(slot =>
    new ActionRowBuilder<ChannelSelectMenuBuilder>().addComponents(
      new ChannelSelectMenuBuilder()
        .setCustomId(`cfg:canais:channel:${slot}`)
        .setPlaceholder(CHANNEL_LABELS[slot])
        .setChannelTypes(ChannelType.GuildText)
        .setMinValues(1)
        .setMaxValues(1),
    )
  );

  const navRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId('cfg:page:menu').setLabel('← Voltar').setStyle(ButtonStyle.Secondary),
    page === 1
      ? new ButtonBuilder().setCustomId('cfg:page:canais2').setLabel('→ Mais Canais').setStyle(ButtonStyle.Primary)
      : new ButtonBuilder().setCustomId('cfg:page:canais').setLabel('← Canais 1/2').setStyle(ButtonStyle.Primary),
  );

  return [...selects, navRow];
}

export async function showCanaisPage(ctx: PanelContext, page: 1 | 2 = 1): Promise<void> {
  const channels = await fetchChannelIds(ctx.guildId);
  await ctx.editReply({
    embeds: [buildCanaisEmbed(channels, page)],
    components: buildCanaisComponents(page),
  });
}

export async function handleCanaisInteraction(
  interaction: Interaction,
  ctx: PanelContext,
  client: Client,
): Promise<void> {
  if (!(interaction as any).customId?.startsWith('cfg:canais:')) return;
  if (!interaction.isChannelSelectMenu()) return;

  const parts = (interaction as any).customId.split(':');
  const slot = parts[3];
  const configKey = CHANNEL_SLOTS[slot];
  if (!configKey) return;

  const channelId = interaction.values[0];
  await prisma.channelConfig.upsert({
    where: { guildId_key: { guildId: ctx.guildId, key: configKey } },
    update: { channelId },
    create: { guildId: ctx.guildId, key: configKey, channelId },
  });
  await writeAuditLog({ guildId: ctx.guildId, actorId: interaction.user.id, type: LogType.CONFIG_CHANGE, description: `Canal ${slot} configurado: ${channelId}` });

  const isPage2 = ['log_badge', 'log_boost', 'log_liberacao', 'log_suspeitos'].includes(slot);
  await interaction.deferUpdate();
  await showCanaisPage(ctx, isPage2 ? 2 : 1);
  await sendSegmentedLog(client, ctx.guildId, CHANNEL_KEYS.LOGS_GENERAL,
    logEmbed({ title: '⚙️ Config Alterada', description: `<@${interaction.user.id}> configurou **${slot}** para <#${channelId}>.`, color: LogColors.INFO }),
  );
}
