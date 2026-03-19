// src/modules/whitelist/module.ts
import { SlashCommandBuilder } from 'discord.js';
import type { BotModule } from '../../core/types.js';
import {
  handleWhitelistCommand,
  handleWhitelistAutoButton,
  handleWhitelistReviewButton,
  handleWhitelistStaffModal,
} from './handler.js';
import type { Interaction, Client } from 'discord.js';

async function whitelistInteractionHandler(interaction: Interaction, client: Client) {
  if (interaction.isButton() && interaction.customId.startsWith('wl:auto:')) {
    await handleWhitelistAutoButton(client, interaction);
    return;
  }
  if (interaction.isButton() && interaction.customId.startsWith('wl:review:')) {
    await handleWhitelistReviewButton(client, interaction);
    return;
  }
  if (interaction.isModalSubmit() && interaction.customId === 'wl:staff:submit') {
    await handleWhitelistStaffModal(client, interaction);
    return;
  }
  if (interaction.isRepliable() && !interaction.replied && !interaction.deferred) {
    await interaction.reply({ content: 'Ação desconhecida.', ephemeral: true }).catch(() => null);
  }
}

export const whitelistModule: BotModule = {
  commands: [
    {
      data: new SlashCommandBuilder()
        .setName('whitelist')
        .setDescription('Iniciar processo de whitelist.'),
      execute: (interaction, client) => handleWhitelistCommand(client, interaction),
    },
  ],
  interactions: {
    wl: whitelistInteractionHandler,
  },
};
