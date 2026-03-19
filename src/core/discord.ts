import {
  ApplicationCommandOptionType,
  Client,
  GatewayIntentBits,
  Partials,
  PermissionsBitField,
  type GuildMember
} from 'discord.js';
import { env } from '../config/env.js';
import { ensureGuildSettings } from './guildSettings.js';
import { prisma } from '../db/prisma.js';
import { ROLE_KEYS } from './constants.js';
import { handleConfigCommand, handleConfigComponent } from '../modules/panel/handler.js';
import {
  handleWhitelistAutoButton,
  handleWhitelistCommand,
  handleWhitelistReviewButton,
  handleWhitelistStaffModal
} from '../modules/whitelist/handler.js';
import { pushLogToChannel, writeAuditLog } from '../modules/logs/audit.js';
import { LogType } from '@prisma/client';

export const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ],
  partials: [Partials.GuildMember, Partials.User]
});

client.once('ready', async () => {
  if (!client.user) return;

  const commands = [
    {
      name: 'config',
      description: 'Abrir painel de configuracoes (admin).'
    },
    {
      name: 'whitelist',
      description: 'Iniciar processo de whitelist.'
    }
  ];

  if (env.DISCORD_GUILD_ID) {
    const guild = await client.guilds.fetch(env.DISCORD_GUILD_ID).catch(() => null);
    if (guild) {
      await guild.commands.set(commands);
      console.log(`⚡ Slash commands registrados no guild ${guild.name} (${guild.id})`);
    } else {
      await client.application?.commands.set(commands);
      console.log('⚠️ DISCORD_GUILD_ID inválido, fallback para comandos globais.');
    }
  } else {
    await client.application?.commands.set(commands);
    console.log('🌍 Slash commands globais registrados (podem demorar a aparecer).');
  }

  for (const guild of client.guilds.cache.values()) {
    await ensureGuildSettings(guild.id, guild.name);
  }

  console.log(`✅ Bot online como ${client.user.tag}`);
});

client.on('guildMemberAdd', async (member: GuildMember) => {
  const settings = await ensureGuildSettings(member.guild.id, member.guild.name);
  if (!settings.autoroleEnabled) return;

  const roleCfg = await prisma.roleConfig.findUnique({
    where: { guildId_key: { guildId: member.guild.id, key: ROLE_KEYS.VISITOR } }
  });

  if (!roleCfg) return;
  await member.roles.add(roleCfg.roleId).catch(() => null);
  await writeAuditLog({
    guildId: member.guild.id,
    actorId: member.id,
    type: LogType.MEMBER_AUTOROLE,
    description: `Autorole aplicado em ${member.user.tag}`
  });
});

client.on('guildMemberRemove', async (member) => {
  const settings = await ensureGuildSettings(member.guild.id, member.guild.name);
  if (!settings.removeWlOnLeaveEnabled) return;

  await prisma.whitelistSubmission.updateMany({
    where: { guildId: member.guild.id, userId: member.id, status: 'APPROVED' },
    data: { status: 'REJECTED', reviewedById: 'SYSTEM', reviewedAt: new Date() }
  });

  await pushLogToChannel(client, member.guild.id, `🚪 ${member.user.tag} saiu do servidor. Acesso WL aprovado foi revogado.`);
});

client.on('interactionCreate', async (interaction) => {
  try {
    if (interaction.isChatInputCommand()) {
      if (interaction.commandName === 'config') {
        await handleConfigCommand(interaction, client);
        return;
      }

      if (interaction.commandName === 'whitelist') {
        await handleWhitelistCommand(client, interaction);
      }

      return;
    }

    if (interaction.isModalSubmit() && interaction.customId === 'wl:staff:submit') {
      await handleWhitelistStaffModal(client, interaction);
      return;
    }

    if (
      interaction.isStringSelectMenu() ||
      interaction.isButton() ||
      interaction.isRoleSelectMenu() ||
      interaction.isChannelSelectMenu()
    ) {
      if (interaction.customId.startsWith('cfg:')) {
        await handleConfigComponent(interaction, client);
        return;
      }

      if (interaction.isButton() && interaction.customId.startsWith('wl:auto:')) {
        await handleWhitelistAutoButton(client, interaction);
        return;
      }

      if (interaction.isButton() && interaction.customId.startsWith('wl:review:')) {
        await handleWhitelistReviewButton(client, interaction);
      }
    }
  } catch (err) {
    console.error(err);

    if (interaction.isRepliable() && !interaction.replied) {
      await interaction.reply({
        content: 'Erro interno ao processar sua solicitacao.',
        ephemeral: true
      }).catch(() => null);
    }
  }
});

export async function startBot() {
  await client.login(env.DISCORD_TOKEN);
}
