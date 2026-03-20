// src/modules/whitelist/module.ts
import { SlashCommandBuilder } from 'discord.js';
import type { BotModule } from '../../core/types.js';
import {
  handleWhitelistCommand,
  handleWhitelistPanelCommand,
  handleWhitelistStartButton,
  handleWhitelistEntryButton,
  handleWhitelistEntryModal,
  handleWhitelistStaffQuestionStart,
  handleWhitelistStaffQuestionModal,
  handleWhitelistAutoButton,
  handleWhitelistReviewButton,
} from './handler.js';
import type { Interaction, Client } from 'discord.js';
import { MessageFlags } from 'discord.js';

async function whitelistInteractionHandler(interaction: Interaction, client: Client) {
  if (interaction.isButton() && interaction.customId === 'wl:start') {
    await handleWhitelistStartButton(client, interaction);
    return;
  }
  if (interaction.isButton() && interaction.customId === 'wl:entry:start') {
    await handleWhitelistEntryButton(client, interaction);
    return;
  }
  if (interaction.isButton() && interaction.customId.startsWith('wl:staffq:start:')) {
    await handleWhitelistStaffQuestionStart(client, interaction);
    return;
  }
  if (interaction.isButton() && interaction.customId.startsWith('wl:auto:')) {
    await handleWhitelistAutoButton(client, interaction);
    return;
  }
  if (interaction.isButton() && interaction.customId.startsWith('wl:review:')) {
    await handleWhitelistReviewButton(client, interaction);
    return;
  }
  if (interaction.isModalSubmit() && interaction.customId === 'wl:entry:submit') {
    await handleWhitelistEntryModal(client, interaction);
    return;
  }
  if (interaction.isModalSubmit() && interaction.customId.startsWith('wl:staffq:submit:')) {
    await handleWhitelistStaffQuestionModal(client, interaction);
    return;
  }
  if (interaction.isRepliable() && !interaction.replied && !interaction.deferred) {
    await interaction.reply({ content: 'Ação desconhecida.', flags: MessageFlags.Ephemeral }).catch(() => null);
  }
}

export const whitelistModule: BotModule = {
  commands: [
    {
      data: new SlashCommandBuilder()
        .setName('whitelist-panel')
        .setDescription('[Staff] Publica o painel de abertura da allowlist.'),
      execute: (interaction, client) => handleWhitelistPanelCommand(client, interaction),
    },
    {
      data: new SlashCommandBuilder()
        .setName('whitelist')
        .setDescription('Iniciar seu processo de allowlist (cria sala privada).'),
      execute: (interaction, client) => handleWhitelistCommand(client, interaction),
    },
  ],
  interactions: {
    wl: whitelistInteractionHandler,
  },
};
