// src/utils/Permissions.ts
import { PermissionsBitField, type GuildMember } from 'discord.js';
import type { GuildSettings } from '@prisma/client';

export const Guards = {
  isAdmin(member: GuildMember): boolean {
    return member.permissions.has(PermissionsBitField.Flags.Administrator);
  },

  hasRole(member: GuildMember, roleId: string): boolean {
    return member.roles.cache.has(roleId);
  },

  isFiveMConfigured(settings: GuildSettings): boolean {
    return !!settings.fivemDbHost && !!settings.fivemDbStructure;
  },
} as const;
