// src/modules/panel/pages/sugestoes.ts
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelSelectMenuBuilder,
  ChannelType,
  EmbedBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  type Client,
  type Interaction,
} from 'discord.js';
import { LogType } from '@prisma/client';
import { prisma } from '../../../db/prisma.js';
import { ensureGuildSettings } from '../../../core/guildSettings.js';
import { CHANNEL_KEYS } from '../../../core/constants.js';
import { writeAuditLog } from '../../logs/audit.js';
import { errEmbed } from '../../../utils/embeds.js';
import type { PanelContext } from '../handler.js';

export async function showSugestoesPage(ctx: PanelContext): Promise<void> {
  const settings = await ensureGuildSettings(ctx.guildId, ctx.guildName);
  const [chMain, chResult] = await Promise.all([
    prisma.channelConfig.findUnique({ where: { guildId_key: { guildId: ctx.guildId, key: CHANNEL_KEYS.SUGGESTIONS } } }),
    prisma.channelConfig.findUnique({ where: { guildId_key: { guildId: ctx.guildId, key: CHANNEL_KEYS.SUGGESTIONS_RESULT } } }),
  ]);

  const embed = new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle('💡 Configuração de Sugestões')
    .addFields(
      { name: 'Canal de Sugestões', value: chMain ? `<#${chMain.channelId}>` : '*Não configurado*', inline: true },
      { name: 'Canal de Resultados', value: chResult ? `<#${chResult.channelId}>` : '*Não configurado*', inline: true },
      { name: 'Mín. Votos para Aprovação', value: `${settings.suggestionMinVotes} votos`, inline: true },
    );

  const components = [
    new ActionRowBuilder<ChannelSelectMenuBuilder>().addComponents(
      new ChannelSelectMenuBuilder().setCustomId('cfg:sugestoes:channel:main').setPlaceholder('Canal de Sugestões').setChannelTypes(ChannelType.GuildText).setMinValues(1).setMaxValues(1),
    ),
    new ActionRowBuilder<ChannelSelectMenuBuilder>().addComponents(
      new ChannelSelectMenuBuilder().setCustomId('cfg:sugestoes:channel:result').setPlaceholder('Canal de Resultados').setChannelTypes(ChannelType.GuildText).setMinValues(1).setMaxValues(1),
    ),
    new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder().setCustomId('cfg:sugestoes:open_modal:threshold').setLabel(`📊 Threshold: ${settings.suggestionMinVotes} votos`).setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId('cfg:page:menu').setLabel('← Voltar').setStyle(ButtonStyle.Secondary),
    ),
  ];

  await ctx.editReply({ embeds: [embed], components });
}

export async function handleSugestoesInteraction(
  interaction: Interaction,
  ctx: PanelContext,
  client: Client,
): Promise<void> {
  if (!(interaction as any).customId?.startsWith('cfg:sugestoes:')) return;
  const parts = (interaction as any).customId.split(':');
  const action = parts[2];

  if (action === 'channel' && interaction.isChannelSelectMenu()) {
    const channelId = interaction.values[0];
    const key = parts[3] === 'main' ? CHANNEL_KEYS.SUGGESTIONS : CHANNEL_KEYS.SUGGESTIONS_RESULT;
    await prisma.channelConfig.upsert({
      where: { guildId_key: { guildId: ctx.guildId, key } },
      update: { channelId },
      create: { guildId: ctx.guildId, key, channelId },
    });
    await writeAuditLog({ guildId: ctx.guildId, actorId: interaction.user.id, type: LogType.CONFIG_CHANGE, description: `Sugestões canal ${parts[3]}: ${channelId}` });
    await interaction.deferUpdate();
    await showSugestoesPage(ctx);
    return;
  }

  if (action === 'open_modal' && parts[3] === 'threshold' && interaction.isButton()) {
    const settings = await ensureGuildSettings(ctx.guildId, ctx.guildName);
    await interaction.showModal(
      new ModalBuilder()
        .setCustomId('cfg:sugestoes:modal:threshold')
        .setTitle('Threshold de Votos para Sugestões')
        .addComponents(
          new ActionRowBuilder<TextInputBuilder>().addComponents(
            new TextInputBuilder()
              .setCustomId('votes')
              .setLabel('Mínimo de votos para aprovação (1–999)')
              .setStyle(TextInputStyle.Short)
              .setRequired(true)
              .setPlaceholder(`Atual: ${settings.suggestionMinVotes}`)
              .setMaxLength(3),
          ),
        ),
    );
    return;
  }

  if (action === 'modal' && parts[3] === 'threshold' && interaction.isModalSubmit()) {
    const raw = interaction.fields.getTextInputValue('votes').trim();
    const votes = parseInt(raw, 10);
    if (isNaN(votes) || votes < 1 || votes > 999) {
      await interaction.reply({ embeds: [errEmbed('Valor inválido. Digite entre 1 e 999.')], ephemeral: true });
      return;
    }
    await prisma.guildSettings.update({ where: { id: ctx.guildId }, data: { suggestionMinVotes: votes } });
    await writeAuditLog({ guildId: ctx.guildId, actorId: interaction.user.id, type: LogType.CONFIG_CHANGE, description: `Sugestões threshold: ${votes} votos` });
    await interaction.reply({ content: `✅ Threshold definido como **${votes} votos**. Clique em ← Voltar para ver o painel.`, ephemeral: true });
    return;
  }
}
