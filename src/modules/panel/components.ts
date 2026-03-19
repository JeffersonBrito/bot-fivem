import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelSelectMenuBuilder,
  ChannelType,
  RoleSelectMenuBuilder,
  StringSelectMenuBuilder,
  type APIEmbed
} from 'discord.js';
import type { GuildSettings } from '@prisma/client';

export function buildConfigEmbed(settings: GuildSettings): APIEmbed {
  return {
    title: 'Painel de Configuracoes',
    description: 'Escolha o sistema que deseja configurar.',
    color: 0x5865f2,
    fields: [
      {
        name: 'Sistema de Whitelist',
        value: `Modo atual: **${settings.whitelistMode}**\nAprovacao: **${settings.whitelistPassPercent}%**`
      },
      {
        name: 'Sistema de Autorole',
        value: settings.autoroleEnabled ? 'Ativo' : 'Desativado'
      },
      {
        name: 'Remocao WL ao sair',
        value: settings.removeWlOnLeaveEnabled ? 'Ativo' : 'Desativado'
      }
    ]
  };
}

export function buildConfigComponents() {
  const modeMenu = new StringSelectMenuBuilder()
    .setCustomId('cfg:wl:mode')
    .setPlaceholder('Selecione modo da whitelist')
    .addOptions([
      { label: 'Whitelist Automatica', value: 'AUTO' },
      { label: 'Whitelist por Analise Staff', value: 'STAFF' },
      { label: 'Apenas Liberacao', value: 'RELEASE_ONLY' }
    ]);

  const toggleButtons = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId('cfg:toggle:autorole').setLabel('Autorole').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('cfg:toggle:removewl').setLabel('Remocao WL').setStyle(ButtonStyle.Secondary)
  );

  const roleSelect = new RoleSelectMenuBuilder()
    .setCustomId('cfg:role:visitor')
    .setPlaceholder('Selecione o cargo visitante')
    .setMinValues(1)
    .setMaxValues(1);

  const approvedRoleSelect = new RoleSelectMenuBuilder()
    .setCustomId('cfg:role:approved')
    .setPlaceholder('Selecione o cargo aprovado auto')
    .setMinValues(1)
    .setMaxValues(1);

  const logsChannel = new ChannelSelectMenuBuilder()
    .setCustomId('cfg:channel:logs')
    .setPlaceholder('Selecione canal de logs gerais')
    .setChannelTypes(ChannelType.GuildText)
    .setMinValues(1)
    .setMaxValues(1);

  const wlReviewChannel = new ChannelSelectMenuBuilder()
    .setCustomId('cfg:channel:wlreview')
    .setPlaceholder('Selecione canal de analise whitelist')
    .setChannelTypes(ChannelType.GuildText)
    .setMinValues(1)
    .setMaxValues(1);

  return [
    new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(modeMenu),
    toggleButtons,
    new ActionRowBuilder<RoleSelectMenuBuilder>().addComponents(roleSelect),
    new ActionRowBuilder<RoleSelectMenuBuilder>().addComponents(approvedRoleSelect),
    new ActionRowBuilder<ChannelSelectMenuBuilder>().addComponents(logsChannel),
    new ActionRowBuilder<ChannelSelectMenuBuilder>().addComponents(wlReviewChannel)
  ];
}
