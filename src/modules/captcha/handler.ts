// src/modules/captcha/handler.ts
import {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  EmbedBuilder,
  StringSelectMenuBuilder,
  type ButtonInteraction,
  type Client,
  type Guild,
  type GuildMember,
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

// ── guildMemberAdd ──────────────────────────────────────────────────────────

export async function handleGuildMemberAdd(member: GuildMember): Promise<void> {
  const settings = await ensureGuildSettings(member.guild.id, member.guild.name);
  if (!(settings as any).captchaEnabled) return;

  const channelCfg = await prisma.channelConfig.findUnique({
    where: { guildId_key: { guildId: member.guild.id, key: CHANNEL_KEYS.CAPTCHA_VERIFY } },
  });
  if (!channelCfg) return;

  const guild = member.client.guilds.cache.get(member.guild.id);
  if (!guild) return;

  const channel = await guild.channels.fetch(channelCfg.channelId).catch(() => null);
  if (!channel || channel.type !== ChannelType.GuildText) return;

  const text = (settings as any).captchaText ?? DEFAULT_CAPTCHA_TEXT;

  const embed = new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle('🛡️ Verificação Necessária')
    .setDescription(`<@${member.id}>\n\n${text}`)
    .setFooter({ text: 'Clique no botão abaixo para iniciar a verificação. Você tem 10 minutos.' });

  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(`cap:verify:${member.id}`)
      .setLabel('✅ Verificar')
      .setStyle(ButtonStyle.Success),
  );

  await (channel as any).send({ embeds: [embed], components: [row] }).catch(() => null);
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
  const userId = parts[2];

  if (action === 'verify' && interaction.isButton()) {
    await handleVerifyButton(interaction, userId);
    return;
  }
  if (action === 'answer' && interaction.isStringSelectMenu()) {
    await handleAnswerSelect(interaction, userId);
    return;
  }
}

// ── Verify button ───────────────────────────────────────────────────────────

async function handleVerifyButton(interaction: ButtonInteraction, userId: string): Promise<void> {
  if (interaction.user.id !== userId) return;
  if (!interaction.guildId || !interaction.guild) return;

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
      .setPlaceholder('Selecione o código exibido na imagem')
      .addOptions(options.map(o => ({ label: o, value: o }))),
  );

  await interaction.editReply({
    content: 'Digite o código exibido na imagem:',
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
          .setPlaceholder('Selecione o código exibido na imagem')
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
