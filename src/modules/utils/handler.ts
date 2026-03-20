// src/modules/utils/handler.ts
import {
  type ChatInputCommandInteraction,
  type Client,
  type Interaction,
  PermissionsBitField,
  ChannelType,
  EmbedBuilder,
  ModalBuilder,
  ActionRowBuilder,
  TextInputBuilder,
  TextInputStyle,
} from 'discord.js';
import { okEmbed, errEmbed } from '../../utils/embeds.js';

// ── /msg ──────────────────────────────────────────────────────────────────────

export async function handleMsgCommand(
  interaction: ChatInputCommandInteraction,
  _client: Client,
): Promise<void> {
  if (!interaction.guildId || !interaction.guild) return;

  if (!interaction.memberPermissions?.has(PermissionsBitField.Flags.Administrator)) {
    await interaction.reply({
      embeds: [errEmbed('Você precisa de permissão de Administrador.')],
      ephemeral: true,
    });
    return;
  }

  await interaction.deferReply({ ephemeral: true });

  const channelId = interaction.options.getChannel('canal', true).id;
  const texto     = interaction.options.getString('texto', true);

  const channel = await interaction.guild.channels.fetch(channelId).catch(() => null);

  if (!channel || channel.type !== ChannelType.GuildText) {
    await interaction.editReply({
      embeds: [errEmbed('Canal inválido ou não é um canal de texto.')],
    });
    return;
  }

  await channel.send({ content: texto });

  await interaction.editReply({
    embeds: [okEmbed('Mensagem enviada com sucesso.')],
  });
}

// ── /embed (abre modal) ───────────────────────────────────────────────────────

export async function handleEmbedCommand(
  interaction: ChatInputCommandInteraction,
  _client: Client,
): Promise<void> {
  if (!interaction.guildId || !interaction.guild) return;

  if (!interaction.memberPermissions?.has(PermissionsBitField.Flags.Administrator)) {
    await interaction.reply({
      embeds: [errEmbed('Você precisa de permissão de Administrador.')],
      ephemeral: true,
    });
    return;
  }

  const modal = new ModalBuilder()
    .setCustomId('utl:embed:modal')
    .setTitle('Enviar Embed');

  const tituloInput = new TextInputBuilder()
    .setCustomId('titulo')
    .setLabel('Título')
    .setStyle(TextInputStyle.Short)
    .setRequired(true)
    .setMaxLength(256);

  const descricaoInput = new TextInputBuilder()
    .setCustomId('descricao')
    .setLabel('Descrição')
    .setStyle(TextInputStyle.Paragraph)
    .setRequired(true)
    .setMaxLength(4000);

  const corInput = new TextInputBuilder()
    .setCustomId('cor')
    .setLabel('Cor hex')
    .setStyle(TextInputStyle.Short)
    .setRequired(false)
    .setMaxLength(7)
    .setPlaceholder('#5865F2');

  const canalInput = new TextInputBuilder()
    .setCustomId('canal')
    .setLabel('ID do canal destino')
    .setStyle(TextInputStyle.Short)
    .setRequired(true)
    .setMaxLength(30);

  modal.addComponents(
    new ActionRowBuilder<TextInputBuilder>().addComponents(tituloInput),
    new ActionRowBuilder<TextInputBuilder>().addComponents(descricaoInput),
    new ActionRowBuilder<TextInputBuilder>().addComponents(corInput),
    new ActionRowBuilder<TextInputBuilder>().addComponents(canalInput),
  );

  await interaction.showModal(modal);
}

// ── utl:embed:modal (handler do submit) ──────────────────────────────────────

export async function handleEmbedModalSubmit(
  interaction: Interaction,
): Promise<void> {
  if (!interaction.isModalSubmit()) return;
  if (!interaction.guild) return;

  const titulo    = interaction.fields.getTextInputValue('titulo');
  const descricao = interaction.fields.getTextInputValue('descricao');
  const corRaw    = interaction.fields.getTextInputValue('cor').trim();
  const canalId   = interaction.fields.getTextInputValue('canal').trim();

  const corNum = corRaw
    ? (n => (isNaN(n) ? 0x5865f2 : n))(parseInt(corRaw.replace('#', ''), 16))
    : 0x5865f2;

  const channel = await interaction.guild.channels.fetch(canalId).catch(() => null);

  if (!channel || channel.type !== ChannelType.GuildText) {
    await interaction.reply({
      embeds: [errEmbed('Canal inválido ou não é um canal de texto.')],
      ephemeral: true,
    });
    return;
  }

  const embed = new EmbedBuilder()
    .setTitle(titulo)
    .setDescription(descricao.slice(0, 4096))
    .setColor(corNum);

  await channel.send({ embeds: [embed] });

  await interaction.reply({
    embeds: [okEmbed('Embed enviado.')],
    ephemeral: true,
  });
}

// ── /rename ───────────────────────────────────────────────────────────────────

export async function handleRenameCommand(
  interaction: ChatInputCommandInteraction,
  _client: Client,
): Promise<void> {
  if (!interaction.guildId || !interaction.guild) return;

  if (!interaction.memberPermissions?.has(PermissionsBitField.Flags.Administrator)) {
    await interaction.reply({
      embeds: [errEmbed('Você precisa de permissão de Administrador.')],
      ephemeral: true,
    });
    return;
  }

  await interaction.deferReply({ ephemeral: true });

  const target = interaction.options.getUser('membro', true);
  const nome   = interaction.options.getString('nome', true);

  const member = await interaction.guild.members.fetch(target.id).catch(() => null);

  if (!member) {
    await interaction.editReply({
      embeds: [errEmbed('Membro não encontrado no servidor.')],
    });
    return;
  }

  await member.setNickname(nome).catch(() => null);

  await interaction.editReply({
    embeds: [okEmbed(`Apelido de **${target.username}** alterado para **${nome}**.`)],
  });
}
