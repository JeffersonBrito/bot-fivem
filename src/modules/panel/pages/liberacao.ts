// src/modules/panel/pages/liberacao.ts
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelSelectMenuBuilder,
  ChannelType,
  EmbedBuilder,
  RoleSelectMenuBuilder,
  type Client,
  type Interaction,
} from 'discord.js';
import { LogType } from '@prisma/client';
import { prisma } from '../../../db/prisma.js';
import { ROLE_KEYS, CHANNEL_KEYS } from '../../../core/constants.js';
import { writeAuditLog } from '../../logs/audit.js';
import type { PanelContext } from '../handler.js';

async function fetchConfig(guildId: string) {
  const roleKeys = [ROLE_KEYS.RELEASED, ROLE_KEYS.STAFF_RELEASE];
  const roles = await prisma.roleConfig.findMany({ where: { guildId, key: { in: roleKeys } } });
  const channel = await prisma.channelConfig.findUnique({ where: { guildId_key: { guildId, key: CHANNEL_KEYS.LOG_RELEASE } } });
  return {
    released:     roles.find(r => r.key === ROLE_KEYS.RELEASED)?.roleId ?? null,
    staffRelease: roles.find(r => r.key === ROLE_KEYS.STAFF_RELEASE)?.roleId ?? null,
    logChannel:   channel?.channelId ?? null,
  };
}

function buildLiberacaoEmbed(cfg: Awaited<ReturnType<typeof fetchConfig>>): EmbedBuilder {
  const fmt = (id: string | null) => id ? `<@&${id}>` : '*Não configurado*';
  return new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle('🔐 Configuração de Liberação')
    .addFields(
      { name: 'Cargo Liberado', value: fmt(cfg.released), inline: true },
      { name: 'Cargo Staff Liberação', value: fmt(cfg.staffRelease), inline: true },
      { name: 'Canal Log Liberação', value: cfg.logChannel ? `<#${cfg.logChannel}>` : '*Não configurado*', inline: true },
    );
}

function buildLiberacaoComponents() {
  return [
    new ActionRowBuilder<RoleSelectMenuBuilder>().addComponents(
      new RoleSelectMenuBuilder().setCustomId('cfg:liberacao:role:released').setPlaceholder('Cargo Liberado').setMinValues(1).setMaxValues(1),
    ),
    new ActionRowBuilder<RoleSelectMenuBuilder>().addComponents(
      new RoleSelectMenuBuilder().setCustomId('cfg:liberacao:role:staff_release').setPlaceholder('Cargo Staff Liberação').setMinValues(1).setMaxValues(1),
    ),
    new ActionRowBuilder<ChannelSelectMenuBuilder>().addComponents(
      new ChannelSelectMenuBuilder().setCustomId('cfg:liberacao:channel:log').setPlaceholder('Canal Log Liberação').setChannelTypes(ChannelType.GuildText).setMinValues(1).setMaxValues(1),
    ),
    new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder().setCustomId('cfg:page:menu').setLabel('← Voltar').setStyle(ButtonStyle.Secondary),
    ),
  ];
}

export async function showLiberacaoPage(ctx: PanelContext): Promise<void> {
  const cfg = await fetchConfig(ctx.guildId);
  await ctx.editReply({ embeds: [buildLiberacaoEmbed(cfg)], components: buildLiberacaoComponents() });
}

export async function handleLiberacaoInteraction(
  interaction: Interaction,
  ctx: PanelContext,
  client: Client,
): Promise<void> {
  if (!(interaction as any).customId?.startsWith('cfg:liberacao:')) return;
  const parts = (interaction as any).customId.split(':');
  const type = parts[2]; // 'role' ou 'channel'
  const slot = parts[3];

  if (type === 'role' && interaction.isRoleSelectMenu()) {
    const roleId = interaction.values[0];
    const key = slot === 'released' ? ROLE_KEYS.RELEASED : ROLE_KEYS.STAFF_RELEASE;
    await prisma.roleConfig.upsert({
      where: { guildId_key: { guildId: ctx.guildId, key } },
      update: { roleId },
      create: { guildId: ctx.guildId, key, roleId },
    });
    await writeAuditLog({ guildId: ctx.guildId, actorId: interaction.user.id, type: LogType.CONFIG_CHANGE, description: `Liberação cargo ${slot}: ${roleId}` });
    await interaction.deferUpdate();
    await showLiberacaoPage(ctx);
    return;
  }

  if (type === 'channel' && interaction.isChannelSelectMenu()) {
    const channelId = interaction.values[0];
    await prisma.channelConfig.upsert({
      where: { guildId_key: { guildId: ctx.guildId, key: CHANNEL_KEYS.LOG_RELEASE } },
      update: { channelId },
      create: { guildId: ctx.guildId, key: CHANNEL_KEYS.LOG_RELEASE, channelId },
    });
    await writeAuditLog({ guildId: ctx.guildId, actorId: interaction.user.id, type: LogType.CONFIG_CHANGE, description: `Canal liberação: ${channelId}` });
    await interaction.deferUpdate();
    await showLiberacaoPage(ctx);
    return;
  }
}
