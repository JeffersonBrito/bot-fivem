import { EmbedBuilder } from 'discord.js';

export function okEmbed(description: string): EmbedBuilder {
  return new EmbedBuilder().setColor(0x5865f2).setDescription(description);
}

export function errEmbed(description: string): EmbedBuilder {
  return new EmbedBuilder().setColor(0xed4245).setDescription(description);
}
