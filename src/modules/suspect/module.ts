// src/modules/suspect/module.ts
import { SlashCommandBuilder } from 'discord.js';
import type { BotModule } from '../../core/types.js';
import { handleSuspectCommand, handleSuspectRemoveCommand } from './handler.js';

export const suspectModule: BotModule = {
  commands: [
    {
      data: new SlashCommandBuilder()
        .setName('suspect')
        .setDescription('Aplica o cargo de suspeito a um membro.')
        .addUserOption(opt =>
          opt.setName('usuario').setDescription('Membro a ser marcado como suspeito.').setRequired(true),
        )
        .addStringOption(opt =>
          opt.setName('motivo').setDescription('Motivo da marcação (opcional).').setRequired(false),
        ) as SlashCommandBuilder,
      execute: (interaction, client) => handleSuspectCommand(interaction, client),
    },
    {
      data: new SlashCommandBuilder()
        .setName('suspect-remove')
        .setDescription('Remove o cargo de suspeito de um membro.')
        .addUserOption(opt =>
          opt.setName('usuario').setDescription('Membro a ter o cargo de suspeito removido.').setRequired(true),
        ) as SlashCommandBuilder,
      execute: (interaction, client) => handleSuspectRemoveCommand(interaction, client),
    },
  ],
};
