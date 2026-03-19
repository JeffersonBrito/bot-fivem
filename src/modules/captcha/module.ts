// src/modules/captcha/module.ts
import type { GuildMember } from 'discord.js';
import type { BotModule } from '../../core/types.js';
import { handleGuildMemberAdd, handleCaptchaInteraction } from './handler.js';

export const captchaModule: BotModule = {
  events: [
    {
      name: 'guildMemberAdd',
      execute: async (member: GuildMember) => {
        await handleGuildMemberAdd(member);
      },
    },
  ],
  interactions: {
    cap: handleCaptchaInteraction,
  },
};
