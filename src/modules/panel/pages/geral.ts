// src/modules/panel/pages/geral.ts
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  ModalBuilder,
  StringSelectMenuBuilder,
  TextInputBuilder,
  TextInputStyle,
  type Client,
  type Interaction,
} from 'discord.js';
import { WhitelistMode } from '@prisma/client';
import { prisma } from '../../../db/prisma.js';
import { ensureGuildSettings } from '../../../core/guildSettings.js';
import { writeAuditLog, sendSegmentedLog } from '../../logs/audit.js';
import { logEmbed, LogColors, errEmbed } from '../../../utils/embeds.js';
import { CHANNEL_KEYS } from '../../../core/constants.js';
import { LogType } from '@prisma/client';
import type { PanelContext } from '../handler.js';

function buildGeralEmbed(settings: Awaited<ReturnType<typeof ensureGuildSettings>>): EmbedBuilder {
  const modeLabels: Record<WhitelistMode, string> = {
    AUTO: 'Automática (quiz)',
    STAFF: 'Análise por Staff',
    RELEASE_ONLY: 'Apenas Liberação',
  };
  return new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle('⚙️ Configurações Gerais')
    .addFields(
      { name: 'Modo Whitelist', value: modeLabels[settings.whitelistMode], inline: true },
      { name: '% Aprovação', value: `${settings.whitelistPassPercent}%`, inline: true },
      { name: 'Autorole', value: settings.autoroleEnabled ? '✅ Ativo' : '❌ Desativado', inline: true },
      { name: 'Remover WL ao Sair', value: settings.removeWlOnLeaveEnabled ? '✅ Ativo' : '❌ Desativado', inline: true },
    );
}

function buildGeralComponents(settings: Awaited<ReturnType<typeof ensureGuildSettings>>) {
  const modeSelect = new StringSelectMenuBuilder()
    .setCustomId('cfg:geral:set:wl_mode')
    .setPlaceholder(`Modo atual: ${settings.whitelistMode}`)
    .addOptions([
      { label: '🤖 Whitelist Automática (quiz)', value: 'AUTO' },
      { label: '👤 Análise por Staff', value: 'STAFF' },
      { label: '🔑 Apenas Liberação', value: 'RELEASE_ONLY' },
    ]);

  const toggleRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId('cfg:geral:toggle:autorole')
      .setLabel(settings.autoroleEnabled ? '✅ Autorole: ON' : '❌ Autorole: OFF')
      .setStyle(settings.autoroleEnabled ? ButtonStyle.Success : ButtonStyle.Danger),
    new ButtonBuilder()
      .setCustomId('cfg:geral:toggle:remove_wl')
      .setLabel(settings.removeWlOnLeaveEnabled ? '✅ Remover WL ao Sair: ON' : '❌ Remover WL ao Sair: OFF')
      .setStyle(settings.removeWlOnLeaveEnabled ? ButtonStyle.Success : ButtonStyle.Danger),
    new ButtonBuilder()
      .setCustomId('cfg:geral:open_modal:wl_percent')
      .setLabel(`📊 % Aprovação: ${settings.whitelistPassPercent}%`)
      .setStyle(ButtonStyle.Secondary),
  );

  const backRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId('cfg:page:menu').setLabel('← Voltar').setStyle(ButtonStyle.Secondary),
  );

  return [
    new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(modeSelect),
    toggleRow,
    backRow,
  ];
}

export async function showGeralPage(ctx: PanelContext): Promise<void> {
  const settings = await ensureGuildSettings(ctx.guildId, ctx.guildName);
  await ctx.editReply({
    embeds: [buildGeralEmbed(settings)],
    components: buildGeralComponents(settings),
  });
}

export async function handleGeralInteraction(
  interaction: Interaction,
  ctx: PanelContext,
  client: Client,
): Promise<void> {
  if (!(interaction as any).customId?.startsWith('cfg:geral:')) return;
  const parts = (interaction as any).customId.split(':');
  const action = parts[2]; // 'set', 'toggle', 'open_modal', 'modal'

  // StringSelect: WL Mode
  if (action === 'set' && parts[3] === 'wl_mode' && interaction.isStringSelectMenu()) {
    const mode = interaction.values[0] as WhitelistMode;
    await prisma.guildSettings.update({ where: { id: ctx.guildId }, data: { whitelistMode: mode } });
    await writeAuditLog({ guildId: ctx.guildId, actorId: interaction.user.id, type: LogType.CONFIG_CHANGE, description: `Modo WL alterado para ${mode}` });
    await interaction.deferUpdate();
    await showGeralPage(ctx);
    await sendSegmentedLog(client, ctx.guildId, CHANNEL_KEYS.LOGS_GENERAL,
      logEmbed({ title: '⚙️ Config Alterada', description: `<@${interaction.user.id}> alterou modo da whitelist para **${mode}**.`, color: LogColors.INFO }),
    );
    return;
  }

  // Button: Toggle
  if (action === 'toggle' && interaction.isButton()) {
    const field = parts[3]; // 'autorole' ou 'remove_wl'
    const current = await prisma.guildSettings.findUniqueOrThrow({ where: { id: ctx.guildId } });
    if (field === 'autorole') {
      await prisma.guildSettings.update({ where: { id: ctx.guildId }, data: { autoroleEnabled: !current.autoroleEnabled } });
    } else if (field === 'remove_wl') {
      await prisma.guildSettings.update({ where: { id: ctx.guildId }, data: { removeWlOnLeaveEnabled: !current.removeWlOnLeaveEnabled } });
    }
    await writeAuditLog({ guildId: ctx.guildId, actorId: interaction.user.id, type: LogType.CONFIG_CHANGE, description: `Toggle ${field} alterado` });
    await interaction.deferUpdate();
    await showGeralPage(ctx);
    return;
  }

  // Button: abrir modal % aprovação
  if (action === 'open_modal' && parts[3] === 'wl_percent' && interaction.isButton()) {
    const settings = await ensureGuildSettings(ctx.guildId, ctx.guildName);
    await interaction.showModal(
      new ModalBuilder()
        .setCustomId('cfg:geral:modal:wl_percent')
        .setTitle('% de Aprovação na Whitelist')
        .addComponents(
          new ActionRowBuilder<TextInputBuilder>().addComponents(
            new TextInputBuilder()
              .setCustomId('percent')
              .setLabel('Percentual mínimo para aprovação (1–100)')
              .setStyle(TextInputStyle.Short)
              .setRequired(true)
              .setPlaceholder(`Atual: ${settings.whitelistPassPercent}`)
              .setMinLength(1)
              .setMaxLength(3),
          ),
        ),
    );
    return;
  }

  // ModalSubmit: salvar % aprovação
  if (action === 'modal' && parts[3] === 'wl_percent' && interaction.isModalSubmit()) {
    const raw = interaction.fields.getTextInputValue('percent');
    const percent = parseInt(raw, 10);
    if (isNaN(percent) || percent < 1 || percent > 100) {
      await interaction.reply({ embeds: [errEmbed('Valor inválido. Digite um número entre 1 e 100.')], ephemeral: true });
      return;
    }
    await prisma.guildSettings.update({ where: { id: ctx.guildId }, data: { whitelistPassPercent: percent } });
    await writeAuditLog({ guildId: ctx.guildId, actorId: interaction.user.id, type: LogType.CONFIG_CHANGE, description: `% WL alterado para ${percent}%` });
    await interaction.reply({ content: `✅ % de aprovação definida como **${percent}%**. Clique em ← Voltar para ver o painel atualizado.`, ephemeral: true });
    return;
  }
}
