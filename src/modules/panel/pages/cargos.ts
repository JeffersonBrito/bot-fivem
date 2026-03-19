// src/modules/panel/pages/cargos.ts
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
import { ensureGuildSettings } from '../../../core/guildSettings.js';
import { ROLE_KEYS } from '../../../core/constants.js';
import { writeAuditLog, sendSegmentedLog } from '../../logs/audit.js';
import { logEmbed, LogColors } from '../../../utils/embeds.js';
import { CHANNEL_KEYS } from '../../../core/constants.js';
import type { PanelContext } from '../handler.js';

const ROLE_CONFIG_MAP: Record<string, string> = {
  visitor:  ROLE_KEYS.VISITOR,
  approved: ROLE_KEYS.APPROVED_AUTO,
  staff:    ROLE_KEYS.STAFF_REVIEW,
  suspect:  ROLE_KEYS.SUSPECT,
};

async function fetchRoleIds(guildId: string): Promise<Record<string, string | null>> {
  const rows = await prisma.roleConfig.findMany({ where: { guildId, key: { in: Object.values(ROLE_CONFIG_MAP) } } });
  const map: Record<string, string | null> = { visitor: null, approved: null, staff: null, suspect: null };
  for (const row of rows) {
    const slot = Object.entries(ROLE_CONFIG_MAP).find(([, k]) => k === row.key)?.[0];
    if (slot) map[slot] = row.roleId;
  }
  return map;
}

function buildCargosEmbed(roles: Record<string, string | null>): EmbedBuilder {
  const fmt = (id: string | null) => id ? `<@&${id}>` : '*Não configurado*';
  return new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle('🎭 Configuração de Cargos')
    .addFields(
      { name: 'Visitante', value: fmt(roles.visitor), inline: true },
      { name: 'Aprovado Auto', value: fmt(roles.approved), inline: true },
      { name: 'Staff', value: fmt(roles.staff), inline: true },
      { name: 'Suspeito', value: fmt(roles.suspect), inline: true },
    );
}

function buildCargosComponents() {
  const make = (id: string, label: string) =>
    new ActionRowBuilder<RoleSelectMenuBuilder>().addComponents(
      new RoleSelectMenuBuilder().setCustomId(id).setPlaceholder(label).setMinValues(1).setMaxValues(1),
    );
  return [
    make('cfg:cargos:role:visitor',  'Selecionar cargo Visitante'),
    make('cfg:cargos:role:approved', 'Selecionar cargo Aprovado Auto'),
    make('cfg:cargos:role:staff',    'Selecionar cargo Staff'),
    make('cfg:cargos:role:suspect',  'Selecionar cargo Suspeito'),
    new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder().setCustomId('cfg:page:menu').setLabel('← Voltar').setStyle(ButtonStyle.Secondary),
    ),
  ];
}

export async function showCargosPage(ctx: PanelContext): Promise<void> {
  const roles = await fetchRoleIds(ctx.guildId);
  await ctx.editReply({ embeds: [buildCargosEmbed(roles)], components: buildCargosComponents() });
}

export async function handleCargosInteraction(
  interaction: Interaction,
  ctx: PanelContext,
  client: Client,
): Promise<void> {
  if (!(interaction as any).customId?.startsWith('cfg:cargos:')) return;
  if (!interaction.isRoleSelectMenu()) return;

  const parts = (interaction as any).customId.split(':');
  const slot = parts[3]; // 'visitor', 'approved', 'staff', 'suspect'
  const configKey = ROLE_CONFIG_MAP[slot];
  if (!configKey) return;

  const roleId = interaction.values[0];
  await prisma.roleConfig.upsert({
    where: { guildId_key: { guildId: ctx.guildId, key: configKey } },
    update: { roleId },
    create: { guildId: ctx.guildId, key: configKey, roleId },
  });
  await writeAuditLog({ guildId: ctx.guildId, actorId: interaction.user.id, type: LogType.CONFIG_CHANGE, description: `Cargo ${slot} configurado: ${roleId}` });
  await interaction.deferUpdate();
  await showCargosPage(ctx);
  await sendSegmentedLog(client, ctx.guildId, CHANNEL_KEYS.LOGS_GENERAL,
    logEmbed({ title: '⚙️ Config Alterada', description: `<@${interaction.user.id}> configurou cargo **${slot}** para <@&${roleId}>.`, color: LogColors.INFO }),
  );
}
