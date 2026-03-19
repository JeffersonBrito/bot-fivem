// src/modules/suspect/handler.ts
import {
  type ChatInputCommandInteraction,
  type Client,
  PermissionsBitField,
} from 'discord.js';
import { LogType } from '@prisma/client';
import { prisma } from '../../db/prisma.js';
import { ROLE_KEYS, CHANNEL_KEYS } from '../../core/constants.js';
import { okEmbed, errEmbed, logEmbed, LogColors } from '../../utils/embeds.js';
import { writeAuditLog, sendSegmentedLog } from '../logs/audit.js';

export async function handleSuspectCommand(
  interaction: ChatInputCommandInteraction,
  client: Client,
): Promise<void> {
  if (!interaction.guildId || !interaction.guild) return;

  if (!interaction.memberPermissions?.has(PermissionsBitField.Flags.Administrator)) {
    await interaction.reply({
      embeds: [errEmbed('Você precisa de permissão de Administrador.')],
      ephemeral: true,
    });
    return;
  }

  await interaction.deferReply({ ephemeral: true });

  const target = interaction.options.getUser('usuario', true);
  const motivo = interaction.options.getString('motivo') ?? null;

  const roleConfig = await prisma.roleConfig.findUnique({
    where: { guildId_key: { guildId: interaction.guildId, key: ROLE_KEYS.SUSPECT } },
  });

  if (!roleConfig) {
    await interaction.editReply({
      embeds: [errEmbed('Cargo de suspeito não configurado. Configure em /config → Cargos.')],
    });
    return;
  }

  const member = await interaction.guild.members.fetch(target.id).catch(() => null);
  if (!member) {
    await interaction.editReply({ embeds: [errEmbed('Membro não encontrado no servidor.')] });
    return;
  }

  await member.roles.add(roleConfig.roleId).catch(() => null);

  await writeAuditLog({
    guildId:     interaction.guildId,
    actorId:     interaction.user.id,
    type:        LogType.SUSPECT_ADDED,
    description: `${target.tag} (${target.id}) marcado como suspeito por ${interaction.user.tag}${motivo ? ` | Motivo: ${motivo}` : ''}`,
  });

  const embed = logEmbed({
    title:       '⚠️ Suspeito Adicionado',
    description: `**${target.tag}** foi marcado como suspeito.`,
    color:       LogColors.WARN,
    fields: [
      { name: 'Membro',       value: `<@${target.id}>`,             inline: true },
      { name: 'Marcado por',  value: `<@${interaction.user.id}>`,   inline: true },
      ...(motivo ? [{ name: 'Motivo', value: motivo, inline: false }] : []),
    ],
  });
  await sendSegmentedLog(client, interaction.guildId, CHANNEL_KEYS.LOG_SUSPECT, embed);

  await interaction.editReply({
    embeds: [okEmbed(`**${target.tag}** foi marcado como suspeito com sucesso.`)],
  });
}

export async function handleSuspectRemoveCommand(
  interaction: ChatInputCommandInteraction,
  client: Client,
): Promise<void> {
  if (!interaction.guildId || !interaction.guild) return;

  if (!interaction.memberPermissions?.has(PermissionsBitField.Flags.Administrator)) {
    await interaction.reply({
      embeds: [errEmbed('Você precisa de permissão de Administrador.')],
      ephemeral: true,
    });
    return;
  }

  await interaction.deferReply({ ephemeral: true });

  const target = interaction.options.getUser('usuario', true);

  const roleConfig = await prisma.roleConfig.findUnique({
    where: { guildId_key: { guildId: interaction.guildId, key: ROLE_KEYS.SUSPECT } },
  });

  if (!roleConfig) {
    await interaction.editReply({
      embeds: [errEmbed('Cargo de suspeito não configurado. Configure em /config → Cargos.')],
    });
    return;
  }

  const member = await interaction.guild.members.fetch(target.id).catch(() => null);
  if (!member) {
    await interaction.editReply({ embeds: [errEmbed('Membro não encontrado no servidor.')] });
    return;
  }

  await member.roles.remove(roleConfig.roleId).catch(() => null);

  await writeAuditLog({
    guildId:     interaction.guildId,
    actorId:     interaction.user.id,
    type:        LogType.SUSPECT_REMOVED,
    description: `${target.tag} (${target.id}) removido de suspeito por ${interaction.user.tag}`,
  });

  const embed = logEmbed({
    title:       '✅ Suspeito Removido',
    description: `**${target.tag}** foi removido da lista de suspeitos.`,
    color:       LogColors.OK,
    fields: [
      { name: 'Membro',      value: `<@${target.id}>`,           inline: true },
      { name: 'Removido por', value: `<@${interaction.user.id}>`, inline: true },
    ],
  });
  await sendSegmentedLog(client, interaction.guildId, CHANNEL_KEYS.LOG_SUSPECT, embed);

  await interaction.editReply({
    embeds: [okEmbed(`**${target.tag}** foi removido da lista de suspeitos com sucesso.`)],
  });
}
