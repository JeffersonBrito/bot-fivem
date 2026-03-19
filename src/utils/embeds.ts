// src/utils/embeds.ts
import { EmbedBuilder } from 'discord.js';

// Embeds de resposta ao usuário
export function okEmbed(description: string): EmbedBuilder {
  return new EmbedBuilder().setColor(0x57f287).setDescription(description);
}

export function errEmbed(description: string): EmbedBuilder {
  return new EmbedBuilder().setColor(0xed4245).setDescription(description);
}

export function infoEmbed(description: string): EmbedBuilder {
  return new EmbedBuilder().setColor(0x5865f2).setDescription(description);
}

export function warnEmbed(description: string): EmbedBuilder {
  return new EmbedBuilder().setColor(0xfee75c).setDescription(description);
}

// Embeds de log — para enviar nos canais de log
export function logEmbed(params: {
  title: string
  description: string
  color?: number
  fields?: { name: string; value: string; inline?: boolean }[]
  footer?: string
}): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setColor(params.color ?? 0x5865f2)
    .setTitle(params.title)
    .setDescription(params.description)
    .setTimestamp();

  if (params.fields?.length) embed.addFields(params.fields);
  if (params.footer) embed.setFooter({ text: params.footer });

  return embed;
}

// Cores semânticas para logs
export const LogColors = {
  OK: 0x57f287,       // verde
  WARN: 0xfee75c,     // amarelo
  ERROR: 0xed4245,    // vermelho
  INFO: 0x5865f2,     // azul
  NEUTRAL: 0x99aab5, // cinza
} as const;
