// src/modules/panel/pages/servidor.ts
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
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
import { writeAuditLog, sendSegmentedLog } from '../../logs/audit.js';
import { logEmbed, LogColors } from '../../../utils/embeds.js';
import { CHANNEL_KEYS } from '../../../core/constants.js';
import type { PanelContext } from '../handler.js';

function buildServidorEmbed(cfxCode: string | null): EmbedBuilder {
  return new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle('🌐 Informações do Servidor FiveM')
    .addFields({
      name: 'Código CFX',
      value: cfxCode
        ? `\`${cfxCode}\` — [cfx.re/join/${cfxCode}](https://cfx.re/join/${cfxCode})`
        : '*Não configurado*',
    })
    .setDescription('O código CFX é usado pelo comando `/server-info` para buscar informações do servidor.');
}

function buildServidorComponents() {
  return [
    new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder().setCustomId('cfg:servidor:open_modal:cfx').setLabel('🔑 Configurar Código CFX').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('cfg:page:menu').setLabel('← Voltar').setStyle(ButtonStyle.Secondary),
    ),
  ];
}

export async function showServidorPage(ctx: PanelContext): Promise<void> {
  const settings = await ensureGuildSettings(ctx.guildId, ctx.guildName);
  await ctx.editReply({ embeds: [buildServidorEmbed(settings.fivemCfxCode)], components: buildServidorComponents() });
}

export async function handleServidorInteraction(
  interaction: Interaction,
  ctx: PanelContext,
  client: Client,
): Promise<void> {
  if (!(interaction as any).customId?.startsWith('cfg:servidor:')) return;
  const parts = (interaction as any).customId.split(':');
  const action = parts[2];

  if (action === 'open_modal' && parts[3] === 'cfx' && interaction.isButton()) {
    const settings = await ensureGuildSettings(ctx.guildId, ctx.guildName);
    await interaction.showModal(
      new ModalBuilder()
        .setCustomId('cfg:servidor:modal:cfx')
        .setTitle('Código CFX do Servidor')
        .addComponents(
          new ActionRowBuilder<TextInputBuilder>().addComponents(
            new TextInputBuilder()
              .setCustomId('cfx')
              .setLabel('Código CFX (parte de cfx.re/join/<código>)')
              .setStyle(TextInputStyle.Short)
              .setRequired(true)
              .setPlaceholder(settings.fivemCfxCode ?? 'ex: abc123')
              .setMaxLength(20),
          ),
        ),
    );
    return;
  }

  if (action === 'modal' && parts[3] === 'cfx' && interaction.isModalSubmit()) {
    const cfxCode = interaction.fields.getTextInputValue('cfx').trim();
    await prisma.guildSettings.update({ where: { id: ctx.guildId }, data: { fivemCfxCode: cfxCode } });
    await writeAuditLog({ guildId: ctx.guildId, actorId: interaction.user.id, type: LogType.CONFIG_CHANGE, description: `CFX code: ${cfxCode}` });
    await interaction.reply({ content: `✅ Código CFX definido como \`${cfxCode}\`. Clique em ← Voltar para ver o painel.`, ephemeral: true });
    await sendSegmentedLog(client, ctx.guildId, CHANNEL_KEYS.LOGS_GENERAL,
      logEmbed({ title: '⚙️ Config Alterada', description: `<@${interaction.user.id}> configurou código CFX: \`${cfxCode}\`.`, color: LogColors.INFO }),
    );
    return;
  }
}
