// src/modules/panel/pages/badge.ts
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  RoleSelectMenuBuilder,
  type Client,
  type Interaction,
} from 'discord.js';
import { LogType } from '@prisma/client';
import { prisma } from '../../../db/prisma.js';
import { writeAuditLog } from '../../logs/audit.js';
import type { PanelContext } from '../handler.js';

const BADGE_KEY_PREFIX = 'badge:role:';

async function fetchBadgeRoles(guildId: string): Promise<string[]> {
  const rows = await prisma.roleConfig.findMany({
    where: { guildId, key: { startsWith: BADGE_KEY_PREFIX } },
  });
  return rows.map(r => r.roleId);
}

function buildBadgeEmbed(roleIds: string[]): EmbedBuilder {
  return new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle('🏅 Badge Roles')
    .setDescription(
      roleIds.length > 0
        ? `Cargos monitorados:\n${roleIds.map(id => `<@&${id}>`).join(' ')}`
        : '*Nenhum cargo configurado como badge.*'
    )
    .setFooter({ text: 'Selecione os cargos que devem gerar logs no canal de badge.' });
}

function buildBadgeComponents() {
  return [
    new ActionRowBuilder<RoleSelectMenuBuilder>().addComponents(
      new RoleSelectMenuBuilder()
        .setCustomId('cfg:badge:role:select')
        .setPlaceholder('Selecionar cargos como badge (0–25)')
        .setMinValues(0)
        .setMaxValues(25),
    ),
    new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder().setCustomId('cfg:page:menu').setLabel('← Voltar').setStyle(ButtonStyle.Secondary),
    ),
  ];
}

export async function showBadgePage(ctx: PanelContext): Promise<void> {
  const roleIds = await fetchBadgeRoles(ctx.guildId);
  await ctx.editReply({ embeds: [buildBadgeEmbed(roleIds)], components: buildBadgeComponents() });
}

export async function handleBadgeInteraction(
  interaction: Interaction,
  ctx: PanelContext,
  client: Client,
): Promise<void> {
  if (!(interaction as any).customId?.startsWith('cfg:badge:')) return;
  if (!interaction.isRoleSelectMenu()) return;

  await prisma.roleConfig.deleteMany({
    where: { guildId: ctx.guildId, key: { startsWith: BADGE_KEY_PREFIX } },
  });

  if (interaction.values.length > 0) {
    await prisma.roleConfig.createMany({
      data: interaction.values.map(roleId => ({
        guildId: ctx.guildId,
        key: `${BADGE_KEY_PREFIX}${roleId}`,
        roleId,
      })),
    });
  }

  await writeAuditLog({
    guildId: ctx.guildId,
    actorId: interaction.user.id,
    type: LogType.CONFIG_CHANGE,
    description: `Badge roles atualizadas: ${interaction.values.length} cargos`,
  });

  await interaction.deferUpdate();
  await showBadgePage(ctx);
}
