// src/core/CommandLoader.ts
import { REST, Routes } from 'discord.js';
import type { Client } from 'discord.js';
import type { CommandDefinition } from './types.js';
import { env } from '../config/env.js';

export async function registerCommands(
  client: Client,
  commands: CommandDefinition[],
): Promise<void> {
  const rest = new REST().setToken(env.DISCORD_TOKEN);
  const body = commands.map((c) => c.data.toJSON());

  if (env.DISCORD_GUILD_ID) {
    const guild = await client.guilds.fetch(env.DISCORD_GUILD_ID).catch(() => null);
    if (guild) {
      await rest.put(Routes.applicationGuildCommands(client.user!.id, guild.id), { body });
      console.log(`⚡ ${body.length} slash commands registrados no guild ${guild.name}`);
      return;
    }
    console.warn('⚠️ DISCORD_GUILD_ID inválido — fallback para comandos globais');
  }

  await rest.put(Routes.applicationCommands(client.user!.id), { body });
  console.log(`🌍 ${body.length} slash commands globais registrados`);
}
