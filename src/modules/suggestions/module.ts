// src/modules/suggestions/module.ts
import { SlashCommandBuilder } from 'discord.js';
import type { BotModule } from '../../core/types.js';
import {
  handleSuggestCommand,
  handleSuggestApproveCommand,
  handleSuggestRejectCommand,
  handleReaction,
} from './handler.js';

const suggestCommand = {
  data: new SlashCommandBuilder()
    .setName('suggest')
    .setDescription('Envia uma sugestão para o canal de sugestões.')
    .addStringOption(opt =>
      opt
        .setName('texto')
        .setDescription('O texto da sua sugestão (máximo 1000 caracteres).')
        .setRequired(true)
        .setMaxLength(1000),
    ) as SlashCommandBuilder,
  execute: (interaction: Parameters<typeof handleSuggestCommand>[0], client: Parameters<typeof handleSuggestCommand>[1]) =>
    handleSuggestCommand(interaction, client),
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
  commands: [suggestCommand, suggestApproveCommand, suggestRejectCommand],
  events: [
    { name: 'messageReactionAdd',    execute: async (...args) => handleReaction(args) },
    { name: 'messageReactionRemove', execute: async (...args) => handleReaction(args) },
  ],
};
