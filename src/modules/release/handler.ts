// src/modules/release/handler.ts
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

export async function handleReleaseCommand(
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

  const target = interaction.options.getUser('membro', true);
  const hex    = interaction.options.getString('hex') ?? null;

  // Busca cargo configurado
  const roleConfig = await prisma.roleConfig.findUnique({
    where: { guildId_key: { guildId: interaction.guildId, key: ROLE_KEYS.RELEASED } },
  });

  if (!roleConfig) {
    await interaction.editReply({
      embeds: [errEmbed('Cargo de liberado não configurado. Configure em /config → Liberação.')],
    });
    return;
  }

  // Busca membro no servidor
  const member = await interaction.guild.members.fetch(target.id).catch(() => null);
  if (!member) {
    await interaction.editReply({ embeds: [errEmbed('Membro não encontrado no servidor.')] });
    return;
  }

  // Aplica cargo
  await member.roles.add(roleConfig.roleId).catch(() => null);

  // Salva registro
  await prisma.releaseEntry.create({
    data: {
      guildId:      interaction.guildId,
      userId:       target.id,
      discordTag:   target.tag,
      hexId:        hex ?? '',
      releasedById: interaction.user.id,
    },
  });

  // Audit log
  await writeAuditLog({
    guildId:     interaction.guildId,
    actorId:     interaction.user.id,
    type:        LogType.RELEASE_DONE,
    description: `${target.tag} (${target.id}) liberado por ${interaction.user.tag}${hex ? ` | HEX: ${hex}` : ''}`,
  });

  // Log embed no canal
  const embed = logEmbed({
    title:       '✅ Liberação de Acesso',
    description: `**${target.tag}** foi liberado no servidor.`,
    color:       LogColors.OK,
    fields: [
      { name: 'Membro',     value: `<@${target.id}>`,          inline: true },
      { name: 'Liberado por', value: `<@${interaction.user.id}>`, inline: true },
      ...(hex ? [{ name: 'HEX', value: `\`${hex}\``, inline: false }] : []),
    ],
  });
  await sendSegmentedLog(client, interaction.guildId, CHANNEL_KEYS.LOG_RELEASE, embed);

  await interaction.editReply({
    embeds: [okEmbed(`**${target.tag}** foi liberado com sucesso.`)],
  });
}
