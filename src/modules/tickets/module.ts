// src/modules/tickets/module.ts
import { SlashCommandBuilder } from 'discord.js';
import type { BotModule } from '../../core/types.js';
import {
  handleTicketPanelCommand,
  handleTicketInteraction,
  handleMessageCreate,
} from './handler.js';

export const ticketsModule: BotModule = {
  commands: [
    {
      data: new SlashCommandBuilder()
        .setName('ticket-panel')
        .setDescription('Posta o painel de abertura de tickets no canal atual.'),
      execute: handleTicketPanelCommand,
    },
  ],
  events: [
    {
      name: 'messageCreate',
      execute: async (message) => handleMessageCreate(message),
    },
  ],
  interactions: {
    tkt: handleTicketInteraction,
  },
};
