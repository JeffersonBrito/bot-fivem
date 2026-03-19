// src/modules/panel/pages/tickets.ts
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

export async function showTicketsPage(ctx: PanelContext): Promise<void> {
  const settings = await ensureGuildSettings(ctx.guildId, ctx.guildName);
  const ch = await prisma.channelConfig.findUnique({ where: { guildId_key: { guildId: ctx.guildId, key: CHANNEL_KEYS.LOG_TICKETS } } });

  const embed = new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle('🎫 Configuração de Tickets')
    .addFields(
      { name: 'Canal de Transcript', value: ch ? `<#${ch.channelId}>` : '*Não configurado*', inline: true },
      { name: 'Timeout de Inatividade', value: `${settings.ticketInactivityHours}h`, inline: true },
    )
    .setDescription('O cron de inatividade verifica tickets a cada 5 minutos.');

  const components = [
    new ActionRowBuilder<ChannelSelectMenuBuilder>().addComponents(
      new ChannelSelectMenuBuilder()
        .setCustomId('cfg:tickets:channel:log')
        .setPlaceholder('Canal de transcript (log-tickets)')
        .setChannelTypes(ChannelType.GuildText)
        .setMinValues(1).setMaxValues(1),
    ),
    new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder().setCustomId('cfg:tickets:open_modal:timeout').setLabel(`⏱ Timeout: ${settings.ticketInactivityHours}h`).setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId('cfg:page:menu').setLabel('← Voltar').setStyle(ButtonStyle.Secondary),
    ),
  ];

  await ctx.editReply({ embeds: [embed], components });
}

export async function handleTicketsInteraction(
  interaction: Interaction,
  ctx: PanelContext,
  client: Client,
): Promise<void> {
  if (!(interaction as any).customId?.startsWith('cfg:tickets:')) return;
  const parts = (interaction as any).customId.split(':');
  const action = parts[2];

  if (action === 'channel' && interaction.isChannelSelectMenu()) {
    const channelId = interaction.values[0];
    await prisma.channelConfig.upsert({
      where: { guildId_key: { guildId: ctx.guildId, key: CHANNEL_KEYS.LOG_TICKETS } },
      update: { channelId },
      create: { guildId: ctx.guildId, key: CHANNEL_KEYS.LOG_TICKETS, channelId },
    });
    await writeAuditLog({ guildId: ctx.guildId, actorId: interaction.user.id, type: LogType.CONFIG_CHANGE, description: `Ticket transcript canal: ${channelId}` });
    await interaction.deferUpdate();
    await showTicketsPage(ctx);
    return;
  }

  if (action === 'open_modal' && parts[3] === 'timeout' && interaction.isButton()) {
    const settings = await ensureGuildSettings(ctx.guildId, ctx.guildName);
    await interaction.showModal(
      new ModalBuilder()
        .setCustomId('cfg:tickets:modal:timeout')
        .setTitle('Timeout de Inatividade de Tickets')
        .addComponents(
          new ActionRowBuilder<TextInputBuilder>().addComponents(
            new TextInputBuilder()
              .setCustomId('hours')
              .setLabel('Horas sem resposta para fechar ticket (1–168)')
              .setStyle(TextInputStyle.Short)
              .setRequired(true)
              .setPlaceholder(`Atual: ${settings.ticketInactivityHours}h`)
              .setMaxLength(3),
          ),
        ),
    );
    return;
  }

  if (action === 'modal' && parts[3] === 'timeout' && interaction.isModalSubmit()) {
    const raw = interaction.fields.getTextInputValue('hours').trim();
    const hours = parseInt(raw, 10);
    if (isNaN(hours) || hours < 1 || hours > 168) {
      await interaction.reply({ embeds: [errEmbed('Valor inválido. Digite entre 1 e 168 horas.')], ephemeral: true });
      return;
    }
    await prisma.guildSettings.update({ where: { id: ctx.guildId }, data: { ticketInactivityHours: hours } });
    await writeAuditLog({ guildId: ctx.guildId, actorId: interaction.user.id, type: LogType.CONFIG_CHANGE, description: `Ticket timeout: ${hours}h` });
    await interaction.reply({ content: `✅ Timeout definido como **${hours}h**. Clique em ← Voltar para ver o painel.`, ephemeral: true });
    return;
  }
}
