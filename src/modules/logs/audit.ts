// src/modules/logs/audit.ts
import { LogType } from '@prisma/client';
import type { Client, EmbedBuilder } from 'discord.js';
import { ChannelType } from 'discord.js';
import { prisma } from '../../db/prisma.js';
import { logEmbed } from '../../utils/embeds.js';

export async function writeAuditLog(params: {
  guildId: string;
  actorId?: string;
  type: LogType;
  description: string;
  payload?: string;
}) {
  await prisma.auditLog.create({ data: params });
}

export async function sendSegmentedLog(
  client: Client,
  guildId: string,
  channelKey: string,
  embed: EmbedBuilder,
): Promise<void> {
  const config = await prisma.channelConfig.findUnique({
    where: { guildId_key: { guildId, key: channelKey } },
  });

  if (!config) return;
  const guild = client.guilds.cache.get(guildId);
  if (!guild) return;

  const channel = await guild.channels.fetch(config.channelId).catch(() => null);
  if (!channel || channel.type !== ChannelType.GuildText) return;

  await channel.send({ embeds: [embed] }).catch(() => null);
}

export async function pushPlainLogToChannel(
  client: Client,
  guildId: string,
  message: string,
  channelKey = 'log-geral',
): Promise<void> {
  const config = await prisma.channelConfig.findUnique({
    where: { guildId_key: { guildId, key: channelKey } },
  });

  if (!config) return;
  const guild = client.guilds.cache.get(guildId);
  if (!guild) return;

  const channel = await guild.channels.fetch(config.channelId).catch(() => null);
  if (!channel || channel.type !== ChannelType.GuildText) return;

  await channel.send({ content: message }).catch(() => null);
}

// Manter pushLogToChannel como wrapper de compatibilidade para código existente
export async function pushLogToChannel(
  client: Client,
  guildId: string,
  message: string,
  channelKey = 'log-geral',
): Promise<void> {
  const embed = logEmbed({ title: 'Log', description: message });
  await sendSegmentedLog(client, guildId, channelKey, embed);
}
