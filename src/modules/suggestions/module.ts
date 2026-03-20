// src/modules/suggestions/module.ts
import { SlashCommandBuilder } from 'discord.js';
import type { BotModule } from '../../core/types.js';
import {
  handleSuggestPanelCommand,
  handleSuggestApproveCommand,
  handleSuggestRejectCommand,
  handleSuggestionInteraction,
  handleReaction,
} from './handler.js';

const suggestPanelCommand = {
  data: new SlashCommandBuilder()
    .setName('suggest-panel')
    .setDescription('[Staff] Publica o painel de envio de sugestões.') as SlashCommandBuilder,
  execute: (interaction: Parameters<typeof handleSuggestPanelCommand>[0], client: Parameters<typeof handleSuggestPanelCommand>[1]) =>
    handleSuggestPanelCommand(interaction, client),
};

const suggestApproveCommand = {
  data: new SlashCommandBuilder()
    .setName('suggest-approve')
    .setDescription('[Staff] Aprova uma sugestão pelo ID.')
    .addStringOption(opt =>
      opt.setName('id').setDescription('ID da sugestão.').setRequired(true),
    )
    .addStringOption(opt =>
      opt.setName('motivo').setDescription('Motivo da aprovação (opcional).').setRequired(false),
    ) as SlashCommandBuilder,
  execute: (interaction: Parameters<typeof handleSuggestApproveCommand>[0], client: Parameters<typeof handleSuggestApproveCommand>[1]) =>
    handleSuggestApproveCommand(interaction, client),
};

const suggestRejectCommand = {
  data: new SlashCommandBuilder()
    .setName('suggest-reject')
    .setDescription('[Staff] Rejeita uma sugestão pelo ID.')
    .addStringOption(opt =>
      opt.setName('id').setDescription('ID da sugestão.').setRequired(true),
    )
    .addStringOption(opt =>
      opt.setName('motivo').setDescription('Motivo da rejeição.').setRequired(true),
    ) as SlashCommandBuilder,
  execute: (interaction: Parameters<typeof handleSuggestRejectCommand>[0], client: Parameters<typeof handleSuggestRejectCommand>[1]) =>
    handleSuggestRejectCommand(interaction, client),
};

export const suggestionsModule: BotModule = {
  commands: [suggestPanelCommand, suggestApproveCommand, suggestRejectCommand],
  interactions: {
    sug: handleSuggestionInteraction,
  },
  events: [
    { name: 'messageReactionAdd', execute: async (...args) => handleReaction(args) },
    { name: 'messageReactionRemove', execute: async (...args) => handleReaction(args) },
  ],
};
