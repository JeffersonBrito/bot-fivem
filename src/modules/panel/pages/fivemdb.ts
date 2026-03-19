// src/modules/panel/pages/fivemdb.ts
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
import { LogType } from '@prisma/client';
import { prisma } from '../../../db/prisma.js';
import { ensureGuildSettings } from '../../../core/guildSettings.js';
import { encrypt } from '../../../utils/crypto.js';
import { env } from '../../../config/env.js';
import { writeAuditLog, sendSegmentedLog } from '../../logs/audit.js';
import { errEmbed, logEmbed, LogColors } from '../../../utils/embeds.js';
import { CHANNEL_KEYS } from '../../../core/constants.js';
import type { PanelContext } from '../handler.js';

const STRUCTURES = [
  { label: 'VRP-EX', value: 'vrpex' },
  { label: 'VRP-EX Multi', value: 'vrpexmulti' },
  { label: 'CR-V4', value: 'crv4' },
  { label: 'CR-V5', value: 'crv5' },
  { label: 'CR-V6 Steam', value: 'crv6-steam' },
  { label: 'CR-V6 License', value: 'crv6-license' },
  { label: 'CR-V7 Steam', value: 'crv7-steam' },
  { label: 'CR-V7 License', value: 'crv7-license' },
  { label: 'Warn', value: 'warn' },
  { label: 'MonkeyPortal', value: 'monkeyportal' },
];

function maskHost(host: string | null): string {
  if (!host) return '*Não configurado*';
  if (host.length <= 4) return '****';
  return host.slice(0, 3) + '*'.repeat(host.length - 3);
}

function buildFivemDbEmbed(settings: Awaited<ReturnType<typeof ensureGuildSettings>>): EmbedBuilder {
  const structLabel = STRUCTURES.find(s => s.value === settings.fivemDbStructure)?.label ?? '*Não configurado*';
  return new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle('🎮 FiveM DB — Configuração')
    .addFields(
      { name: 'Estrutura', value: structLabel, inline: true },
      { name: 'Host', value: maskHost(settings.fivemDbHost), inline: true },
      { name: 'Porta', value: settings.fivemDbPort?.toString() ?? '3306', inline: true },
      { name: 'Usuário', value: settings.fivemDbUser ?? '*Não configurado*', inline: true },
      { name: 'Senha', value: settings.fivemDbPassEnc ? '●●●●●●●●' : '*Não configurado*', inline: true },
      { name: 'Banco', value: settings.fivemDbName ?? '*Não configurado*', inline: true },
    )
    .setFooter({ text: 'Host e senha são mascarados por segurança.' });
}

function buildFivemDbComponents(settings: Awaited<ReturnType<typeof ensureGuildSettings>>) {
  const structSelect = new StringSelectMenuBuilder()
    .setCustomId('cfg:fivemdb:set:structure')
    .setPlaceholder(settings.fivemDbStructure ? `Atual: ${settings.fivemDbStructure}` : 'Selecionar estrutura do banco')
    .addOptions(STRUCTURES);

  return [
    new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(structSelect),
    new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId('cfg:fivemdb:open_modal:conn')
        .setLabel('🔗 Configurar Credenciais')
        .setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('cfg:page:menu').setLabel('← Voltar').setStyle(ButtonStyle.Secondary),
    ),
  ];
}

export async function showFivemDbPage(ctx: PanelContext): Promise<void> {
  const settings = await ensureGuildSettings(ctx.guildId, ctx.guildName);
  await ctx.editReply({ embeds: [buildFivemDbEmbed(settings)], components: buildFivemDbComponents(settings) });
}

export async function handleFivemDbInteraction(
  interaction: Interaction,
  ctx: PanelContext,
  client: Client,
): Promise<void> {
  if (!(interaction as any).customId?.startsWith('cfg:fivemdb:')) return;
  const parts = (interaction as any).customId.split(':');
  const action = parts[2];

  if (action === 'set' && parts[3] === 'structure' && interaction.isStringSelectMenu()) {
    const structure = interaction.values[0];
    await prisma.guildSettings.update({ where: { id: ctx.guildId }, data: { fivemDbStructure: structure } });
    await writeAuditLog({ guildId: ctx.guildId, actorId: interaction.user.id, type: LogType.CONFIG_CHANGE, description: `FiveM DB estrutura: ${structure}` });
    await interaction.deferUpdate();
    await showFivemDbPage(ctx);
    await sendSegmentedLog(client, ctx.guildId, CHANNEL_KEYS.LOGS_GENERAL,
      logEmbed({ title: '⚙️ Config Alterada', description: `<@${interaction.user.id}> atualizou estrutura FiveM DB para **${structure}**.`, color: LogColors.INFO }),
    );
    return;
  }

  if (action === 'open_modal' && parts[3] === 'conn' && interaction.isButton()) {
    const settings = await ensureGuildSettings(ctx.guildId, ctx.guildName);
    await interaction.showModal(
      new ModalBuilder()
        .setCustomId('cfg:fivemdb:modal:conn')
        .setTitle('Credenciais FiveM DB')
        .addComponents(
          new ActionRowBuilder<TextInputBuilder>().addComponents(
            new TextInputBuilder().setCustomId('host').setLabel('Host (IP ou domínio)').setStyle(TextInputStyle.Short).setRequired(true).setPlaceholder(settings.fivemDbHost ? maskHost(settings.fivemDbHost) : 'ex: 127.0.0.1'),
          ),
          new ActionRowBuilder<TextInputBuilder>().addComponents(
            new TextInputBuilder().setCustomId('port').setLabel('Porta').setStyle(TextInputStyle.Short).setRequired(false).setPlaceholder(settings.fivemDbPort?.toString() ?? '3306').setMaxLength(5),
          ),
          new ActionRowBuilder<TextInputBuilder>().addComponents(
            new TextInputBuilder().setCustomId('user').setLabel('Usuário do banco').setStyle(TextInputStyle.Short).setRequired(true).setPlaceholder(settings.fivemDbUser ?? 'ex: root'),
          ),
          new ActionRowBuilder<TextInputBuilder>().addComponents(
            new TextInputBuilder().setCustomId('pass').setLabel('Senha (deixe vazio para manter)').setStyle(TextInputStyle.Short).setRequired(false).setPlaceholder('●●●●●●●●'),
          ),
          new ActionRowBuilder<TextInputBuilder>().addComponents(
            new TextInputBuilder().setCustomId('dbname').setLabel('Nome do banco de dados').setStyle(TextInputStyle.Short).setRequired(true).setPlaceholder(settings.fivemDbName ?? 'ex: fivem'),
          ),
        ),
    );
    return;
  }

  if (action === 'modal' && parts[3] === 'conn' && interaction.isModalSubmit()) {
    const host    = interaction.fields.getTextInputValue('host').trim();
    const portRaw = interaction.fields.getTextInputValue('port').trim();
    const user    = interaction.fields.getTextInputValue('user').trim();
    const pass    = interaction.fields.getTextInputValue('pass').trim();
    const dbname  = interaction.fields.getTextInputValue('dbname').trim();

    const port = portRaw ? parseInt(portRaw, 10) : 3306;
    if (portRaw && (isNaN(port) || port < 1 || port > 65535)) {
      await interaction.reply({ embeds: [errEmbed('Porta inválida. Use um número entre 1 e 65535.')], ephemeral: true });
      return;
    }

    const updateData: Record<string, any> = { fivemDbHost: host, fivemDbPort: port, fivemDbUser: user, fivemDbName: dbname };
    if (pass) {
      updateData.fivemDbPassEnc = encrypt(pass, env.ENCRYPTION_KEY);
    }

    await prisma.guildSettings.update({ where: { id: ctx.guildId }, data: updateData });
    await writeAuditLog({ guildId: ctx.guildId, actorId: interaction.user.id, type: LogType.CONFIG_CHANGE, description: `FiveM DB credenciais atualizadas` });
    await interaction.reply({ content: '✅ Credenciais salvas com sucesso. Clique em ← Voltar para confirmar.', ephemeral: true });
    await sendSegmentedLog(client, ctx.guildId, CHANNEL_KEYS.LOGS_GENERAL,
      logEmbed({ title: '⚙️ Config Alterada', description: `<@${interaction.user.id}> atualizou credenciais do FiveM DB.`, color: LogColors.INFO }),
    );
    return;
  }
}
