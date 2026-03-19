import { LogType, WhitelistMode } from '@prisma/client';
import {
  type ButtonInteraction,
  type ChannelSelectMenuInteraction,
  type ChatInputCommandInteraction,
  type Client,
  type Interaction,
  type RoleSelectMenuInteraction,
  type StringSelectMenuInteraction,
  PermissionsBitField
} from 'discord.js';
import { CHANNEL_KEYS, ROLE_KEYS } from '../../core/constants.js';
import { ensureGuildSettings } from '../../core/guildSettings.js';
import { prisma } from '../../db/prisma.js';
import { pushLogToChannel, writeAuditLog } from '../logs/audit.js';
import { errEmbed } from '../../utils/embeds.js';
import { buildConfigComponents, buildConfigEmbed } from './components.js';

function hasAdmin(interaction: ChatInputCommandInteraction): boolean {
  if (!interaction.inGuild() || !interaction.memberPermissions) return false;
  return interaction.memberPermissions.has(PermissionsBitField.Flags.Administrator);
}

async function refreshPanel(interaction: {
  guildId: string;
  guildName: string;
  editReply: (data: any) => Promise<any>;
}) {
  const settings = await ensureGuildSettings(interaction.guildId, interaction.guildName);
  await interaction.editReply({
    embeds: [buildConfigEmbed(settings)],
    components: buildConfigComponents()
  });
}

export async function handleConfigCommand(interaction: ChatInputCommandInteraction, _client: Client) {
  if (!interaction.guildId || !interaction.guild) return;
  if (!hasAdmin(interaction)) {
    await interaction.reply({ embeds: [errEmbed('Voce precisa de Administrador para configurar o bot.')], ephemeral: true });
    return;
  }

  await interaction.deferReply({ ephemeral: true });
  await refreshPanel({
    guildId: interaction.guildId,
    guildName: interaction.guild.name,
    editReply: interaction.editReply.bind(interaction)
  });
}

export async function handleConfigComponent(
  interaction: Interaction,
  client: Client
) {
  if (
    !interaction.isStringSelectMenu() &&
    !interaction.isButton() &&
    !interaction.isRoleSelectMenu() &&
    !interaction.isChannelSelectMenu()
  ) return;
  if (!interaction.guildId || !interaction.guild) return;
  await ensureGuildSettings(interaction.guildId, interaction.guild.name);

  if (interaction.isStringSelectMenu() && interaction.customId === 'cfg:wl:mode') {
    const selected = interaction.values[0] as WhitelistMode;
    await prisma.guildSettings.update({
      where: { id: interaction.guildId },
      data: { whitelistMode: selected }
    });

    await writeAuditLog({
      guildId: interaction.guildId,
      actorId: interaction.user.id,
      type: LogType.CONFIG_CHANGE,
      description: `Whitelist mode alterado para ${selected}`
    });

    await interaction.deferUpdate();
    await refreshPanel({
      guildId: interaction.guildId,
      guildName: interaction.guild.name,
      editReply: interaction.editReply.bind(interaction)
    });
    await pushLogToChannel(client, interaction.guildId, `⚙️ ${interaction.user} alterou modo da whitelist para **${selected}**.`);
    return;
  }

  if (interaction.isButton() && interaction.customId.startsWith('cfg:toggle:')) {
    const key = interaction.customId.replace('cfg:toggle:', '');
    const current = await prisma.guildSettings.findUniqueOrThrow({ where: { id: interaction.guildId } });

    if (key === 'autorole') {
      await prisma.guildSettings.update({ where: { id: interaction.guildId }, data: { autoroleEnabled: !current.autoroleEnabled } });
    }

    if (key === 'removewl') {
      await prisma.guildSettings.update({
        where: { id: interaction.guildId },
        data: { removeWlOnLeaveEnabled: !current.removeWlOnLeaveEnabled }
      });
    }

    await interaction.deferUpdate();
    await refreshPanel({
      guildId: interaction.guildId,
      guildName: interaction.guild.name,
      editReply: interaction.editReply.bind(interaction)
    });
    await pushLogToChannel(client, interaction.guildId, `⚙️ ${interaction.user} atualizou toggle de configuração (${key}).`);
    return;
  }

  if (interaction.isRoleSelectMenu()) {
    const roleId = interaction.values[0];
    let configKey: string | null = null;

    if (interaction.customId === 'cfg:role:visitor') configKey = ROLE_KEYS.VISITOR;
    if (interaction.customId === 'cfg:role:approved') configKey = ROLE_KEYS.APPROVED_AUTO;

    if (!configKey) return;

    await prisma.roleConfig.upsert({
      where: { guildId_key: { guildId: interaction.guildId, key: configKey } },
      update: { roleId },
      create: { guildId: interaction.guildId, key: configKey, roleId }
    });

    await interaction.deferUpdate();
    await refreshPanel({
      guildId: interaction.guildId,
      guildName: interaction.guild.name,
      editReply: interaction.editReply.bind(interaction)
    });
    await pushLogToChannel(client, interaction.guildId, `🧩 ${interaction.user} configurou ${configKey} para <@&${roleId}>.`);
    return;
  }

  if (interaction.isChannelSelectMenu()) {
    const channelId = interaction.values[0];
    let configKey: string | null = null;

    if (interaction.customId === 'cfg:channel:logs') configKey = CHANNEL_KEYS.LOGS_GENERAL;
    if (interaction.customId === 'cfg:channel:wlreview') configKey = CHANNEL_KEYS.WHITELIST_REVIEW;

    if (!configKey) return;

    await prisma.channelConfig.upsert({
      where: { guildId_key: { guildId: interaction.guildId, key: configKey } },
      update: { channelId },
      create: { guildId: interaction.guildId, key: configKey, channelId }
    });

    await interaction.deferUpdate();
    await refreshPanel({
      guildId: interaction.guildId,
      guildName: interaction.guild.name,
      editReply: interaction.editReply.bind(interaction)
    });
    await pushLogToChannel(client, interaction.guildId, `🧩 ${interaction.user} configurou ${configKey} para <#${channelId}>.`);
  }
}
