// src/modules/utils/module.ts
import { SlashCommandBuilder, ChannelType } from 'discord.js';
import type { BotModule } from '../../core/types.js';
import {
  handleMsgCommand,
  handleEmbedCommand,
  handleEmbedModalSubmit,
  handleRenameCommand,
} from './handler.js';

const msgCommand = new SlashCommandBuilder()
  .setName('msg')
  .setDescription('Posta uma mensagem simples em um canal.')
  .addChannelOption(opt =>
    opt
      .setName('canal')
      .setDescription('Canal onde a mensagem será enviada.')
      .addChannelTypes(ChannelType.GuildText)
      .setRequired(true),
  )
  .addStringOption(opt =>
    opt
      .setName('texto')
      .setDescription('Texto da mensagem.')
      .setRequired(true),
  ) as SlashCommandBuilder;

const embedCommand = new SlashCommandBuilder()
  .setName('embed')
  .setDescription('Abre um modal para enviar um embed em um canal.') as SlashCommandBuilder;

const renameCommand = new SlashCommandBuilder()
  .setName('rename')
  .setDescription('Renomeia um membro no servidor.')
  .addUserOption(opt =>
    opt
      .setName('membro')
      .setDescription('Membro a ser renomeado.')
      .setRequired(true),
  )
  .addStringOption(opt =>
    opt
      .setName('nome')
      .setDescription('Novo apelido do membro.')
      .setRequired(true)
      .setMaxLength(32),
  ) as SlashCommandBuilder;

export const utilsModule: BotModule = {
  commands: [
    { data: msgCommand,    execute: (interaction, client) => handleMsgCommand(interaction, client) },
    { data: embedCommand,  execute: (interaction, client) => handleEmbedCommand(interaction, client) },
    { data: renameCommand, execute: (interaction, client) => handleRenameCommand(interaction, client) },
  ],
  interactions: {
    utl: async (interaction, _client) => {
      if (interaction.isModalSubmit() && interaction.customId === 'utl:embed:modal') {
        await handleEmbedModalSubmit(interaction);
      }
    },
  },
};
