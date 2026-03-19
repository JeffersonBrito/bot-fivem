// src/modules/logs/module.ts
import type { BotModule } from '../../core/types.js';
import type { GuildMember } from 'discord.js';
import { handleBadgeUpdate } from './badge.js';
import { handleBoostUpdate } from './boost.js';

export const logsModule: BotModule = {
  commands: [],
  events: [
    {
      name: 'guildMemberUpdate',
      execute: async (before: GuildMember, after: GuildMember) => {
        await Promise.all([
          handleBadgeUpdate(before, after, after.client),
          handleBoostUpdate(before, after, after.client),
        ]);
      },
    },
  ],
  interactions: {},
};
