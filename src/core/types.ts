// src/core/types.ts
import type {
  ChatInputCommandInteraction,
  Client,
  Interaction,
  SlashCommandBuilder,
  ContextMenuCommandBuilder,
} from 'discord.js';

export interface CommandDefinition {
  data: Pick<SlashCommandBuilder | ContextMenuCommandBuilder, 'name' | 'toJSON'>
  execute: (interaction: ChatInputCommandInteraction, client: Client) => Promise<void>
}

export interface EventDefinition {
  name: string
  execute: (...args: any[]) => Promise<void>
}

export type InteractionHandlers = Record<
  string,
  (interaction: Interaction, client: Client) => Promise<void>
>

export interface BotModule {
  commands?: CommandDefinition[]
  events?: EventDefinition[]
  interactions?: InteractionHandlers
}
