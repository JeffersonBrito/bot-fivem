import { SlashCommandBuilder } from 'discord.js';
import type { BotModule } from '../../core/types.js';
import { handleServerInfoCommand } from './handler.js';

export const serverInfoModule: BotModule = {
  commands: [
    {
      data: new SlashCommandBuilder()
        .setName('server-info')
        .setDescription('Exibe informações do servidor FiveM.'),
      execute: (interaction, client) => handleServerInfoCommand(interaction, client),
    },
  ],
};
