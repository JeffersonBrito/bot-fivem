// src/modules/release/module.ts
import { SlashCommandBuilder } from 'discord.js';
import type { BotModule } from '../../core/types.js';
import { handleReleaseCommand } from './handler.js';

export const releaseModule: BotModule = {
  commands: [
    {
      data: new SlashCommandBuilder()
        .setName('release')
        .setDescription('Libera o acesso de um membro no servidor.')
        .addUserOption(opt =>
          opt.setName('membro').setDescription('Membro a ser liberado.').setRequired(true),
        )
        .addStringOption(opt =>
          opt.setName('hex').setDescription('HEX/Steam do jogador no FiveM (opcional).').setRequired(false),
        ) as SlashCommandBuilder,
      execute: (interaction, client) => handleReleaseCommand(interaction, client),
    },
  ],
};
