// src/modules/captcha/module.ts
import { SlashCommandBuilder } from 'discord.js';
import type { BotModule } from '../../core/types.js';
import { handleCaptchaPanelCommand, handleCaptchaInteraction } from './handler.js';

export const captchaModule: BotModule = {
  commands: [
    {
      data: new SlashCommandBuilder()
        .setName('captcha-panel')
        .setDescription('Posta o painel fixo de verificação CAPTCHA no canal atual.'),
      execute: (interaction) => handleCaptchaPanelCommand(interaction),
    },
  ],
  interactions: {
    cap: handleCaptchaInteraction,
  },
};
