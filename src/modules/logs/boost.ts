// src/modules/logs/boost.ts
import type { Client, GuildMember } from 'discord.js';
import { BoostAction, LogType } from '@prisma/client';
import { prisma } from '../../db/prisma.js';
import { CHANNEL_KEYS } from '../../core/constants.js';
import { sendSegmentedLog, writeAuditLog } from './audit.js';
import { logEmbed, LogColors } from '../../utils/embeds.js';

function formatDuration(ms: number): string {
  const days = Math.floor(ms / (1000 * 60 * 60 * 24));
  const hours = Math.floor((ms % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  if (days > 0) return `${days}d ${hours}h`;
  return `${hours}h`;
}

export async function handleBoostUpdate(
  before: GuildMember,
  after: GuildMember,
  client: Client,
): Promise<void> {
  const guildId = after.guild.id;
  const userId = after.id;
  const boostStarted = before.premiumSinceTimestamp === null && after.premiumSinceTimestamp !== null;
  const boostEnded = before.premiumSinceTimestamp !== null && after.premiumSinceTimestamp === null;

  if (!boostStarted && !boostEnded) return;

  if (boostStarted) {
    const boostedSince = new Date(after.premiumSinceTimestamp!);
    await prisma.boostLog.create({
      data: { guildId, userId, action: BoostAction.START, boostedSince },
    });
    await sendSegmentedLog(
      client, guildId, CHANNEL_KEYS.LOG_BOOST,
      logEmbed({
        title: '🚀 Novo Boost!',
        description: `<@${userId}> começou a impulsionar o servidor!`,
        color: LogColors.OK,
      }),
    );
    await writeAuditLog({
      guildId,
      actorId: userId,
      type: LogType.BOOST_STARTED,
      description: `Boost iniciado: ${after.user.tag}`,
    });
  }

  if (boostEnded) {
    const lastBoost = await prisma.boostLog.findFirst({
      where: { guildId, userId, action: BoostAction.START },
      orderBy: { detectedAt: 'desc' },
    });

    await prisma.boostLog.create({
      data: { guildId, userId, action: BoostAction.END },
    });

    const duration = lastBoost?.boostedSince
      ? formatDuration(Date.now() - lastBoost.boostedSince.getTime())
      : 'desconhecida';

    await sendSegmentedLog(
      client, guildId, CHANNEL_KEYS.LOG_BOOST,
      logEmbed({
        title: '💔 Boost Removido',
        description: `<@${userId}> parou de impulsionar o servidor.`,
        color: LogColors.WARN,
        fields: [{ name: 'Duração', value: duration, inline: true }],
      }),
    );
    await writeAuditLog({
      guildId,
      actorId: userId,
      type: LogType.BOOST_ENDED,
      description: `Boost encerrado: ${after.user.tag} (duração: ${duration})`,
    });
  }
}
