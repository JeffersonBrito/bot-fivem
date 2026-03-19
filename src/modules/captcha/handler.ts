// src/modules/captcha/handler.ts
import {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  ContainerBuilder,
  MessageFlags,
  PermissionsBitField,
  SeparatorBuilder,
  SeparatorSpacingSize,
  StringSelectMenuBuilder,
  TextDisplayBuilder,
  type ButtonInteraction,
  type Client,
  type Guild,
  type Interaction,
  type StringSelectMenuInteraction,
} from 'discord.js';
import { LogType } from '@prisma/client';
import { prisma } from '../../db/prisma.js';
import { ensureGuildSettings } from '../../core/guildSettings.js';
import { writeAuditLog } from '../logs/audit.js';
import { CHANNEL_KEYS, ROLE_KEYS } from '../../core/constants.js';
import { generateCaptchaCode, generateCaptchaImage, generateWrongOptions } from './generator.js';
import { createSession, deleteSession, getSession, updateSession } from './store.js';

const DEFAULT_CAPTCHA_TEXT = 'Você precisa confirmar que é humano para acessar o servidor.';

// ── /captcha-panel command ───────────────────────────────────────────────────

export async function handleCaptchaPanelCommand(
  interaction: import('discord.js').ChatInputCommandInteraction,
): Promise<void> {
  if (!interaction.guildId || !interaction.guild || !interaction.channel) return;
  if (!interaction.memberPermissions?.has(PermissionsBitField.Flags.Administrator)) {
    await interaction.reply({ content: 'Você precisa de permissão de Administrador.', ephemeral: true });
    return;
  }

  // Tenta buscar o emoji :approve: do servidor
  const approveEmoji = interaction.guild.emojis.cache.find(e => e.name === 'approve');
  const approveStr = approveEmoji ? `<:approve:${approveEmoji.id}>` : '☑️';

  const ptBody =
    `Você precisa confirmar para dar continuidade no acesso a esse servidor. Você tem **10 minutos** para terminar essa verificação **CAPTCHA**, caso contrário será kickado(a) do discord para segurança de todos os outros usuários. Clique no botão abaixo para dar continuidade e responda o **CAPTCHA**:`;

  const enBody =
    `You need to confirm to continue accessing this server. You have **10 minutes** to complete this **CAPTCHA** verification, otherwise you will be kicked from Discord for the security of all other users. Click the button below to continue and answer the **CAPTCHA**:`;

  const buttonRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId('cap:verify')
      .setLabel('Verificação / Verification')
      .setEmoji(approveEmoji ? { id: approveEmoji.id, name: 'approve' } : { name: '☑️' })
      .setStyle(ButtonStyle.Secondary),
  );

  const container = new ContainerBuilder()
    .addTextDisplayComponents(new TextDisplayBuilder().setContent('-# 🇧🇷 / 🇵🇹 Português'))
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(`### ${approveStr} Confirmando que você é um humano\n${ptBody}`))
    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Large).setDivider(true))
    .addTextDisplayComponents(new TextDisplayBuilder().setContent('-# 🇺🇸 English'))
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(`### ${approveStr} Confirming that you are a human\n${enBody}`))
    .addActionRowComponents(buttonRow);

  await (interaction.channel as any).send({
    components: [container],
    flags: MessageFlags.IsComponentsV2,
  });
  await interaction.reply({ content: '✅ Painel de verificação postado.', ephemeral: true });
}

// ── Interaction dispatcher ──────────────────────────────────────────────────

export async function handleCaptchaInteraction(
  interaction: Interaction,
  _client: Client,
): Promise<void> {
  const customId = (interaction as any).customId as string | undefined;
  if (!customId?.startsWith('cap:')) return;

  const parts = customId.split(':');
  const action = parts[1]; // 'verify' | 'answer'

  if (action === 'verify' && interaction.isButton()) {
    await handleVerifyButton(interaction);
    return;
  }
  if (action === 'answer' && interaction.isStringSelectMenu()) {
    const userId = parts[2];
    await handleAnswerSelect(interaction, userId);
    return;
  }
}

// ── Verify button ───────────────────────────────────────────────────────────

async function handleVerifyButton(interaction: ButtonInteraction): Promise<void> {
  if (!interaction.guildId || !interaction.guild) return;

  const userId = interaction.user.id;

  // Prevent double-click race: if session already exists, ignore
  const sessionKey = `${interaction.guildId}:${userId}`;
  if (getSession(sessionKey)) return;

  await interaction.deferReply({ ephemeral: true });

  const code = generateCaptchaCode();
  const imageBuffer = await generateCaptchaImage(code);
  const wrong = generateWrongOptions(code);
  const options = [code, ...wrong].sort(() => Math.random() - 0.5);

  createSession(
    sessionKey,
    {
      code,
      attempts: 3,
      channelId: interaction.channelId,
      channelMessageId: interaction.message.id,
    },
    () => onSessionExpire(
      interaction.guildId!,
      userId,
      interaction.channelId,
      interaction.message.id,
      interaction.client,
    ),
  );

  const attachment = new AttachmentBuilder(imageBuffer, { name: 'captcha.png' });
  const selectRow = new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId(`cap:answer:${userId}`)
      .setPlaceholder('Selecione a opção correta...')
      .addOptions(options.map(o => ({ label: o, value: o }))),
  );

  await interaction.editReply({
    content: `➡️ **${interaction.user.username}**, selecione a opção correspondente a imagem abaixo:`,
    files: [attachment],
    components: [selectRow],
  });
}

// ── Answer select ───────────────────────────────────────────────────────────

async function handleAnswerSelect(
  interaction: StringSelectMenuInteraction,
  userId: string,
): Promise<void> {
  if (interaction.user.id !== userId) return;
  if (!interaction.guildId || !interaction.guild) return;

  const sessionKey = `${interaction.guildId}:${userId}`;
  const session = getSession(sessionKey);
  if (!session) {
    await interaction.deferUpdate();
    await interaction.editReply({ content: '⏰ Sessão expirada.', components: [] });
    return;
  }

  const chosen = interaction.values[0];
  await interaction.deferUpdate();

  if (chosen === session.code) {
    deleteSession(sessionKey);

    const roleCfg = await prisma.roleConfig.findUnique({
      where: { guildId_key: { guildId: interaction.guildId, key: ROLE_KEYS.CAPTCHA_VERIFIED } },
    });

    const member = await interaction.guild.members.fetch(userId).catch(() => null);
    if (member && roleCfg) {
      await member.roles.add(roleCfg.roleId).catch(() => null);
    }

    await writeAuditLog({
      guildId: interaction.guildId,
      actorId: userId,
      type: LogType.MEMBER_AUTOROLE,
      description: `Captcha aprovado — cargo atribuído a ${userId}`,
    });

    await interaction.editReply({ content: '✅ Verificado! Bem-vindo ao servidor.', files: [], components: [] });
    await cleanupChannelMessage(interaction.guild, session.channelId, session.channelMessageId, true);
  } else {
    const remaining = session.attempts - 1;

    if (remaining <= 0) {
      deleteSession(sessionKey);

      const member = await interaction.guild.members.fetch(userId).catch(() => null);
      await member?.kick('Falhou no CAPTCHA de verificação').catch(() => null);

      await writeAuditLog({
        guildId: interaction.guildId,
        actorId: 'SYSTEM',
        type: LogType.MEMBER_KICK,
        description: `Captcha falhou — ${userId} removido após esgotar tentativas`,
      });

      await interaction.editReply({
        content: '❌ Verificação falhou. Você foi removido do servidor.',
        files: [],
        components: [],
      });
      await cleanupChannelMessage(interaction.guild, session.channelId, session.channelMessageId, false);
    } else {
      const newCode = generateCaptchaCode();
      const newImage = await generateCaptchaImage(newCode);
      const newWrong = generateWrongOptions(newCode);
      const newOptions = [newCode, ...newWrong].sort(() => Math.random() - 0.5);

      updateSession(sessionKey, { code: newCode, attempts: remaining });

      const attachment = new AttachmentBuilder(newImage, { name: 'captcha.png' });
      const selectRow = new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
        new StringSelectMenuBuilder()
          .setCustomId(`cap:answer:${userId}`)
          .setPlaceholder('Selecione a opção correta...')
          .addOptions(newOptions.map(o => ({ label: o, value: o }))),
      );

      await interaction.editReply({
        content: `❌ Código incorreto. Tentativas restantes: **${remaining}**`,
        files: [attachment],
        components: [selectRow],
      });
    }
  }
}

// ── Helpers ─────────────────────────────────────────────────────────────────

async function cleanupChannelMessage(
  guild: Guild,
  channelId: string,
  messageId: string,
  success: boolean,
): Promise<void> {
  try {
    const channel = await guild.channels.fetch(channelId).catch(() => null);
    if (!channel || channel.type !== ChannelType.GuildText) return;
    const msg = await (channel as any).messages.fetch(messageId).catch(() => null);
    if (!msg) return;
    if (success) {
      await msg.edit({ content: '✅ Membro verificado.', embeds: [], components: [] }).catch(() => null);
      setTimeout(() => msg.delete().catch(() => null), 5000);
    } else {
      await msg.delete().catch(() => null);
    }
  } catch { /* ignore */ }
}

async function onSessionExpire(
  guildId: string,
  userId: string,
  channelId: string,
  messageId: string,
  client: Client,
): Promise<void> {
  const guild = client.guilds.cache.get(guildId);
  if (!guild) return;

  const member = await guild.members.fetch(userId).catch(() => null);
  await member?.kick('Tempo de verificação CAPTCHA expirado').catch(() => null);

  await writeAuditLog({
    guildId,
    actorId: 'SYSTEM',
    type: LogType.MEMBER_KICK,
    description: `Captcha timeout — ${userId} removido após 10 minutos`,
  });

  await cleanupChannelMessage(guild, channelId, messageId, false);
}
