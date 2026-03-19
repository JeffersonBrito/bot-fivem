// src/modules/panel/pages/captcha.ts
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelSelectMenuBuilder,
  ChannelType,
  EmbedBuilder,
  ModalBuilder,
  RoleSelectMenuBuilder,
  TextInputBuilder,
  TextInputStyle,
  type Client,
  type Interaction,
} from 'discord.js';
import { LogType } from '@prisma/client';
import { prisma } from '../../../db/prisma.js';
import { CHANNEL_KEYS, ROLE_KEYS } from '../../../core/constants.js';
import { writeAuditLog } from '../../logs/audit.js';
import type { PanelContext } from '../handler.js';

async function fetchCaptchaConfig(guildId: string) {
  const settings = await prisma.guildSettings.findUniqueOrThrow({ where: { id: guildId } });
  const channel = await prisma.channelConfig.findUnique({
    where: { guildId_key: { guildId, key: CHANNEL_KEYS.CAPTCHA_VERIFY } },
  });
  const role = await prisma.roleConfig.findUnique({
    where: { guildId_key: { guildId, key: ROLE_KEYS.CAPTCHA_VERIFIED } },
  });
  return {
    enabled: (settings as any).captchaEnabled as boolean,
    text: (settings as any).captchaText as string | null,
    channelId: channel?.channelId ?? null,
    roleId: role?.roleId ?? null,
  };
}

function buildCaptchaEmbed(cfg: Awaited<ReturnType<typeof fetchCaptchaConfig>>): EmbedBuilder {
  const na = '*Não configurado*';
  return new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle('🛡️ Captcha de Verificação')
    .addFields(
      { name: 'Status', value: cfg.enabled ? '✅ Ativo' : '❌ Desativado', inline: true },
      { name: 'Canal de Verificação', value: cfg.channelId ? `<#${cfg.channelId}>` : na, inline: true },
      { name: 'Cargo ao Passar', value: cfg.roleId ? `<@&${cfg.roleId}>` : na, inline: true },
      { name: 'Texto do Embed', value: cfg.text ?? '*Padrão*', inline: false },
    )
    .setFooter({ text: 'Configure o canal e o cargo antes de ativar.' });
}

function buildCaptchaComponents(cfg: Awaited<ReturnType<typeof fetchCaptchaConfig>>) {
  const row1 = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId('cfg:captcha:toggle')
      .setLabel(cfg.enabled ? '✅ Ativo — Desativar' : '❌ Inativo — Ativar')
      .setStyle(cfg.enabled ? ButtonStyle.Success : ButtonStyle.Danger),
    new ButtonBuilder()
      .setCustomId('cfg:captcha:open_modal:text')
      .setLabel('📝 Editar Texto')
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId('cfg:page:menu')
      .setLabel('← Voltar')
      .setStyle(ButtonStyle.Secondary),
  );
  const row2 = new ActionRowBuilder<ChannelSelectMenuBuilder>().addComponents(
    new ChannelSelectMenuBuilder()
      .setCustomId('cfg:captcha:channel:verify')
      .setPlaceholder('Canal de verificação')
      .setChannelTypes(ChannelType.GuildText)
      .setMinValues(1)
      .setMaxValues(1),
  );
  const row3 = new ActionRowBuilder<RoleSelectMenuBuilder>().addComponents(
    new RoleSelectMenuBuilder()
      .setCustomId('cfg:captcha:role:verified')
      .setPlaceholder('Cargo ao passar no CAPTCHA')
      .setMinValues(1)
      .setMaxValues(1),
  );
  return [row1, row2, row3];
}

export async function showCaptchaPage(ctx: PanelContext): Promise<void> {
  const cfg = await fetchCaptchaConfig(ctx.guildId);
  await ctx.editReply({ embeds: [buildCaptchaEmbed(cfg)], components: buildCaptchaComponents(cfg) });
}

export async function handleCaptchaInteraction(
  interaction: Interaction,
  ctx: PanelContext,
  _client: Client,
): Promise<void> {
  if (!(interaction as any).customId?.startsWith('cfg:captcha:')) return;
  const parts = (interaction as any).customId.split(':');
  const action = parts[2]; // 'toggle' | 'open_modal' | 'modal' | 'channel' | 'role'

  if (action === 'toggle' && interaction.isButton()) {
    const current = await prisma.guildSettings.findUniqueOrThrow({ where: { id: ctx.guildId } });
    await prisma.guildSettings.update({
      where: { id: ctx.guildId },
      data: { captchaEnabled: !(current as any).captchaEnabled },
    });
    await writeAuditLog({
      guildId: ctx.guildId,
      actorId: interaction.user.id,
      type: LogType.CONFIG_CHANGE,
      description: `Captcha ${(current as any).captchaEnabled ? 'desativado' : 'ativado'}`,
    });
    await interaction.deferUpdate();
    await showCaptchaPage(ctx);
    return;
  }

  if (action === 'open_modal' && parts[3] === 'text' && interaction.isButton()) {
    const current = await prisma.guildSettings.findUniqueOrThrow({ where: { id: ctx.guildId } });
    await (interaction as any).showModal(
      new ModalBuilder()
        .setCustomId('cfg:captcha:modal:text')
        .setTitle('Texto do Embed de Verificação')
        .addComponents(
          new ActionRowBuilder<TextInputBuilder>().addComponents(
            new TextInputBuilder()
              .setCustomId('captcha_text')
              .setLabel('Texto exibido ao novo membro (max 500)')
              .setStyle(TextInputStyle.Paragraph)
              .setRequired(false)
              .setPlaceholder('Você precisa confirmar que é humano para acessar o servidor.')
              .setValue((current as any).captchaText ?? '')
              .setMaxLength(500),
          ),
        ),
    );
    return;
  }

  if (action === 'modal' && parts[3] === 'text' && interaction.isModalSubmit()) {
    const text = interaction.fields.getTextInputValue('captcha_text').trim();
    await prisma.guildSettings.update({
      where: { id: ctx.guildId },
      data: { captchaText: text || null },
    });
    await writeAuditLog({
      guildId: ctx.guildId,
      actorId: interaction.user.id,
      type: LogType.CONFIG_CHANGE,
      description: 'Captcha texto atualizado',
    });
    await interaction.reply({
      content: '✅ Texto atualizado. Clique em ← Voltar para ver o painel.',
      ephemeral: true,
    });
    return;
  }

  if (action === 'channel' && interaction.isChannelSelectMenu()) {
    const channelId = interaction.values[0];
    await prisma.channelConfig.upsert({
      where: { guildId_key: { guildId: ctx.guildId, key: CHANNEL_KEYS.CAPTCHA_VERIFY } },
      update: { channelId },
      create: { guildId: ctx.guildId, key: CHANNEL_KEYS.CAPTCHA_VERIFY, channelId },
    });
    await writeAuditLog({
      guildId: ctx.guildId,
      actorId: interaction.user.id,
      type: LogType.CONFIG_CHANGE,
      description: `Canal verificação captcha: ${channelId}`,
    });
    await interaction.deferUpdate();
    await showCaptchaPage(ctx);
    return;
  }

  if (action === 'role' && interaction.isRoleSelectMenu()) {
    const roleId = interaction.values[0];
    await prisma.roleConfig.upsert({
      where: { guildId_key: { guildId: ctx.guildId, key: ROLE_KEYS.CAPTCHA_VERIFIED } },
      update: { roleId },
      create: { guildId: ctx.guildId, key: ROLE_KEYS.CAPTCHA_VERIFIED, roleId },
    });
    await writeAuditLog({
      guildId: ctx.guildId,
      actorId: interaction.user.id,
      type: LogType.CONFIG_CHANGE,
      description: `Cargo captcha verificado: ${roleId}`,
    });
    await interaction.deferUpdate();
    await showCaptchaPage(ctx);
    return;
  }
}
