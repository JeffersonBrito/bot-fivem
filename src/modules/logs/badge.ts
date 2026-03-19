// src/modules/logs/badge.ts
import type { Client, GuildMember } from 'discord.js';
import { LogType } from '@prisma/client';
import { prisma } from '../../db/prisma.js';
import { CHANNEL_KEYS } from '../../core/constants.js';
import { sendSegmentedLog, writeAuditLog } from './audit.js';
import { logEmbed, LogColors } from '../../utils/embeds.js';

export async function handleBadgeUpdate(
  before: GuildMember,
  after: GuildMember,
  client: Client,
): Promise<void> {
  const guildId = after.guild.id;

  // Busca cargos configurados como badge
  const badgeConfigs = await prisma.roleConfig.findMany({
    where: { guildId, key: { startsWith: 'badge:role:' } },
  });
  if (badgeConfigs.length === 0) return;

  const badgeRoleIds = new Set(badgeConfigs.map((c) => c.roleId));

  for (const roleId of badgeRoleIds) {
    const wasAdded = !before.roles.cache.has(roleId) && after.roles.cache.has(roleId);
    const wasRemoved = before.roles.cache.has(roleId) && !after.roles.cache.has(roleId);

    if (wasAdded) {
      await sendSegmentedLog(
        client, guildId, CHANNEL_KEYS.LOG_BADGE,
        logEmbed({
          title: '🏅 Badge Adicionada',
          description: `<@${after.id}> recebeu o cargo <@&${roleId}>.`,
          color: LogColors.OK,
        }),
      );
      await writeAuditLog({
        guildId,
        actorId: after.id,
        type: LogType.BADGE_ROLE_ADDED,
        description: `Badge adicionada: cargo ${roleId} → ${after.user.tag}`,
      });
    }

    if (wasRemoved) {
      await sendSegmentedLog(
        client, guildId, CHANNEL_KEYS.LOG_BADGE,
        logEmbed({
          title: '🏅 Badge Removida',
          description: `<@${after.id}> perdeu o cargo <@&${roleId}>.`,
          color: LogColors.WARN,
        }),
      );
      await writeAuditLog({
        guildId,
        actorId: after.id,
        type: LogType.BADGE_ROLE_REMOVED,
        description: `Badge removida: cargo ${roleId} → ${after.user.tag}`,
      });
    }
  }
}
