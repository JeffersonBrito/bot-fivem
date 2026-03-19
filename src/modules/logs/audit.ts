import { LogType } from '@prisma/client';
import type { Client } from 'discord.js';
import { ChannelType } from 'discord.js';
import { CHANNEL_KEYS } from '../../core/constants.js';
import { prisma } from '../../db/prisma.js';

export async function writeAuditLog(params: {
  guildId: string;
  actorId?: string;
  type: LogType;
  description: string;
  payload?: string;
}) {
  await prisma.auditLog.create({ data: params });
}

export async function pushLogToChannel(client: Client, guildId: string, message: string) {
  const logConfig = await prisma.channelConfig.findUnique({
    where: { guildId_key: { guildId, key: CHANNEL_KEYS.LOGS_GENERAL } }
  });

  if (!logConfig) return;
  const guild = client.guilds.cache.get(guildId);
  if (!guild) return;

  const channel = await guild.channels.fetch(logConfig.channelId).catch(() => null);
  if (!channel || channel.type !== ChannelType.GuildText) return;

  await channel.send({ content: message }).catch(() => null);
}
