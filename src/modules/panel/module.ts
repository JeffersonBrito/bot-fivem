// src/modules/panel/module.ts
import { SlashCommandBuilder } from 'discord.js';
import type { BotModule } from '../../core/types.js';
import { handleConfigCommand, handleConfigComponent } from './handler.js';

export const panelModule: BotModule = {
  commands: [
    {
      data: new SlashCommandBuilder()
        .setName('config')
        .setDescription('Abrir painel de configurações (admin).'),
      execute: handleConfigCommand,
    },
  ],
  interactions: {
    cfg: handleConfigComponent,
  },
};
