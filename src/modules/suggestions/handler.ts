// src/modules/suggestions/handler.ts
import {
  type ChatInputCommandInteraction,
  type Client,
  type GuildTextBasedChannel,
  type Interaction,
  type MessageReaction,
  type TextChannel,
  type User,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  EmbedBuilder,
  MessageFlags,
  ModalBuilder,
  PermissionsBitField,
  SeparatorBuilder,
  SeparatorSpacingSize,
  TextInputBuilder,
  TextInputStyle,
  TextDisplayBuilder,
} from 'discord.js';
import { LogType } from '@prisma/client';
import { prisma } from '../../db/prisma.js';
import { CHANNEL_KEYS } from '../../core/constants.js';
import { okEmbed, errEmbed, logEmbed, LogColors } from '../../utils/embeds.js';
import { writeAuditLog, sendSegmentedLog } from '../logs/audit.js';

function asBlockquote(text: string): string {
  return text
    .split('\n')
    .map((line) => `> ${line}`)
    .join('\n');
}

function buildSuggestionVoteEmbed(params: {
  suggestionId: string;
  content: string;
}): EmbedBuilder {
  return new EmbedBuilder()
    .setColor(0x67c3ff)
    .setTitle('💡 Sugestão')
    .setDescription(
      `-# Enviada anonimamente\n\n` +
      `${asBlockquote(params.content)}`
    )
    .setFooter({ text: `ID: ${params.suggestionId}` })
    .setTimestamp();
}

function buildAccessButtonRow(url: string): ActionRowBuilder<ButtonBuilder> {
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel('Acessar').setURL(url),
  );
}

function buildDiscordMessageUrl(guildId: string, channelId: string, messageId: string): string {
  return `https://discord.com/channels/${guildId}/${channelId}/${messageId}`;
}

async function resolveSuggestionsChannel(guildId: string, client: Client): Promise<TextChannel> {
  const channelConfig = await prisma.channelConfig.findUnique({
    where: { guildId_key: { guildId, key: CHANNEL_KEYS.SUGGESTIONS } },
  });

  if (!channelConfig) {
    throw new Error('Canal de sugestões não configurado. Peça a um administrador para configurar em /config → Canais.');
  }

  const channel = await client.guilds.cache
    .get(guildId)
    ?.channels.fetch(channelConfig.channelId)
    .catch(() => null);

  if (!channel || channel.type !== ChannelType.GuildText) {
    throw new Error('O canal de sugestões configurado não é um canal de texto válido.');
  }

  return channel;
}

async function createAnonymousSuggestion(params: {
  guildId: string;
  userId: string;
  content: string;
  client: Client;
}): Promise<{ suggestionId: string; messageUrl: string }> {
  const suggestionChannel = await resolveSuggestionsChannel(params.guildId, params.client);

  const suggestion = await prisma.suggestion.create({
    data: {
      guildId: params.guildId,
      userId: params.userId,
      content: params.content,
    },
  });

  const message = await suggestionChannel.send({
    embeds: [
      buildSuggestionVoteEmbed({
        suggestionId: suggestion.id,
        content: params.content,
      }),
    ],
  }).catch(async (error) => {
    await prisma.suggestion.delete({ where: { id: suggestion.id } }).catch(() => null);
    throw error;
  });

  await message.react('⬆️').catch(() => null);
  await message.react('⬇️').catch(() => null);

  await prisma.suggestion.update({
    where: { id: suggestion.id },
    data: { messageId: message.id },
  }).catch(() => null);

  return {
    suggestionId: suggestion.id,
    messageUrl: buildDiscordMessageUrl(params.guildId, suggestionChannel.id, message.id),
  };
}

// ─── /suggest-panel ─────────────────────────────────────────────────────────

export async function handleSuggestPanelCommand(
  interaction: ChatInputCommandInteraction,
  _client: Client,
): Promise<void> {
  if (!interaction.guildId || !interaction.guild || !interaction.channel) return;

  if (!interaction.memberPermissions?.has(PermissionsBitField.Flags.Administrator)) {
    await interaction.reply({
      embeds: [errEmbed('Apenas administradores podem usar este comando.')],
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const channel = interaction.channel as GuildTextBasedChannel;
  const ptBody =
    'Envie sua ideia para melhorar o servidor. Sua sugestão será publicada de forma **anônima** para votação da comunidade. Seja claro, evite spam e descreva sua proposta com detalhes.';
  const enBody =
    'Send your idea to improve the server. Your suggestion will be posted **anonymously** for community voting. Be clear, avoid spam, and describe your proposal with details.';

  await channel.send({
    flags: MessageFlags.IsComponentsV2,
    components: [
      new TextDisplayBuilder().setContent(
        `-# 🇧🇷 / 🇵🇹 Português\n### 💡 Enviar uma sugestão\n${ptBody}`,
      ),
      new SeparatorBuilder()
        .setSpacing(SeparatorSpacingSize.Large)
        .setDivider(true),
      new TextDisplayBuilder().setContent(
        `-# 🇺🇸 English\n### 💡 Send a suggestion\n${enBody}`,
      ),
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setCustomId('sug:open')
          .setLabel('💡 Enviar Sugestão / Send Suggestion')
          .setStyle(ButtonStyle.Secondary),
      ),
    ],
  });

  await interaction.editReply({ embeds: [okEmbed('Painel de sugestões postado com sucesso.')] });
}

// ─── Interaction dispatcher ────────────────────────────────────────────────

export async function handleSuggestionInteraction(interaction: Interaction, client: Client): Promise<void> {
  if (interaction.isButton() && interaction.customId === 'sug:open') {
    await handleSuggestionOpenButton(interaction);
    return;
  }

  if (interaction.isModalSubmit() && interaction.customId === 'sug:modal:submit') {
    await handleSuggestionModalSubmit(interaction, client);
  }
}

async function handleSuggestionOpenButton(interaction: import('discord.js').ButtonInteraction): Promise<void> {
  const modal = new ModalBuilder()
    .setCustomId('sug:modal:submit')
    .setTitle('Enviar sugestão (anônima)')
    .addComponents(
      new ActionRowBuilder<TextInputBuilder>().addComponents(
        new TextInputBuilder()
          .setCustomId('sug:content')
          .setLabel('Descreva sua sugestão')
          .setStyle(TextInputStyle.Paragraph)
          .setMinLength(10)
          .setMaxLength(1000)
          .setRequired(true)
          .setPlaceholder('Ex: Adicionar sistema de eventos semanais com recompensas...'),
      ),
    );

  await interaction.showModal(modal);
}

async function handleSuggestionModalSubmit(
  interaction: import('discord.js').ModalSubmitInteraction,
  client: Client,
): Promise<void> {
  if (!interaction.guildId) return;

  const content = interaction.fields.getTextInputValue('sug:content').trim();
  if (!content) {
    await interaction.reply({
      embeds: [errEmbed('Escreva uma sugestão antes de enviar.')],
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  try {
    const created = await createAnonymousSuggestion({
      guildId: interaction.guildId,
      userId: interaction.user.id,
      content,
      client,
    });

    await writeAuditLog({
      guildId: interaction.guildId,
      actorId: interaction.user.id,
      type: LogType.SUGGESTION_CREATED,
      description:
        `${interaction.user.tag} enviou uma sugestão anônima (${created.suggestionId}): ` +
        `"${content.slice(0, 100)}${content.length > 100 ? '...' : ''}"`,
    });

    await interaction.editReply({
      embeds: [okEmbed(`Sugestão enviada com sucesso! ID: \`${created.suggestionId}\``)],
      components: [buildAccessButtonRow(created.messageUrl)],
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : 'Não foi possível enviar sua sugestão agora. Tente novamente em instantes.';

    await interaction.editReply({ embeds: [errEmbed(message)] });
  }
}

// ─── /suggest-approve ────────────────────────────────────────────────────────

export async function handleSuggestApproveCommand(
  interaction: ChatInputCommandInteraction,
  client: Client,
): Promise<void> {
  if (!interaction.guildId || !interaction.guild) return;

  if (!interaction.memberPermissions?.has(PermissionsBitField.Flags.Administrator)) {
    await interaction.reply({
      embeds: [errEmbed('Você precisa de permissão de Administrador.')],
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const id = interaction.options.getString('id', true);
  const motivo = interaction.options.getString('motivo') ?? null;

  const suggestion = await prisma.suggestion.findFirst({
    where: { id, guildId: interaction.guildId },
  });

  if (!suggestion) {
    await interaction.editReply({ embeds: [errEmbed('Sugestão não encontrada.')] });
    return;
  }

  if (suggestion.status !== 'PENDING') {
    await interaction.editReply({
      embeds: [errEmbed('Esta sugestão já foi revisada e não está mais pendente.')],
    });
    return;
  }

  await prisma.suggestion.update({
    where: { id: suggestion.id },
    data: {
      status: 'APPROVED',
      reviewedById: interaction.user.id,
      reviewNote: motivo,
    },
  });

  // Edita a mensagem original no canal de sugestões
  if (suggestion.messageId) {
    const channelConfig = await prisma.channelConfig.findUnique({
      where: { guildId_key: { guildId: interaction.guildId, key: CHANNEL_KEYS.SUGGESTIONS } },
    });

    if (channelConfig) {
      const channel = await interaction.client.guilds.cache
        .get(interaction.guildId)
        ?.channels.fetch(channelConfig.channelId)
        .catch(() => null);

      if (channel?.type === ChannelType.GuildText) {
        const originalMsg = await channel.messages.fetch(suggestion.messageId).catch(() => null);
        if (originalMsg) {
          const updatedEmbed = EmbedBuilder.from(originalMsg.embeds[0] ?? new EmbedBuilder())
            .setColor(LogColors.OK)
            .addFields([{ name: '✅ Aprovada', value: motivo ?? 'Sem motivo informado.', inline: false }]);
          await originalMsg.edit({ embeds: [updatedEmbed] }).catch(() => null);
        }
      }
    }
  }

  // Posta no canal de resultados
  const resultEmbed = logEmbed({
    title: '✅ Sugestão Aprovada',
    description: suggestion.content,
    color: LogColors.OK,
    fields: [
      { name: 'Sugestão', value: `ID: \`${suggestion.id}\``, inline: true },
      { name: 'Aprovado por', value: `<@${interaction.user.id}>`, inline: true },
      ...(motivo ? [{ name: 'Motivo', value: motivo, inline: false }] : []),
    ],
  });
  await sendSegmentedLog(client, interaction.guildId, CHANNEL_KEYS.SUGGESTIONS_RESULT, resultEmbed);

  await writeAuditLog({
    guildId: interaction.guildId,
    actorId: interaction.user.id,
    type: LogType.SUGGESTION_APPROVED,
    description: `${interaction.user.tag} aprovou a sugestão ${id}${motivo ? ` | Motivo: ${motivo}` : ''}`,
  });

  await interaction.editReply({ embeds: [okEmbed('Sugestão aprovada com sucesso!')] });
}

// ─── /suggest-reject ─────────────────────────────────────────────────────────

export async function handleSuggestRejectCommand(
  interaction: ChatInputCommandInteraction,
  client: Client,
): Promise<void> {
  if (!interaction.guildId || !interaction.guild) return;

  if (!interaction.memberPermissions?.has(PermissionsBitField.Flags.Administrator)) {
    await interaction.reply({
      embeds: [errEmbed('Você precisa de permissão de Administrador.')],
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const id = interaction.options.getString('id', true);
  const motivo = interaction.options.getString('motivo', true);

  const suggestion = await prisma.suggestion.findFirst({
    where: { id, guildId: interaction.guildId },
  });

  if (!suggestion) {
    await interaction.editReply({ embeds: [errEmbed('Sugestão não encontrada.')] });
    return;
  }

  if (suggestion.status !== 'PENDING') {
    await interaction.editReply({
      embeds: [errEmbed('Esta sugestão já foi revisada e não está mais pendente.')],
    });
    return;
  }

  await prisma.suggestion.update({
    where: { id: suggestion.id },
    data: {
      status: 'REJECTED',
      reviewedById: interaction.user.id,
      reviewNote: motivo,
    },
  });

  // Edita a mensagem original no canal de sugestões
  if (suggestion.messageId) {
    const channelConfig = await prisma.channelConfig.findUnique({
      where: { guildId_key: { guildId: interaction.guildId, key: CHANNEL_KEYS.SUGGESTIONS } },
    });

    if (channelConfig) {
      const channel = await interaction.client.guilds.cache
        .get(interaction.guildId)
        ?.channels.fetch(channelConfig.channelId)
        .catch(() => null);

      if (channel?.type === ChannelType.GuildText) {
        const originalMsg = await channel.messages.fetch(suggestion.messageId).catch(() => null);
        if (originalMsg) {
          const updatedEmbed = EmbedBuilder.from(originalMsg.embeds[0] ?? new EmbedBuilder())
            .setColor(LogColors.ERROR)
            .addFields([{ name: '❌ Rejeitada', value: motivo, inline: false }]);
          await originalMsg.edit({ embeds: [updatedEmbed] }).catch(() => null);
        }
      }
    }
  }

  // Posta no canal de resultados
  const resultEmbed = logEmbed({
    title: '❌ Sugestão Rejeitada',
    description: suggestion.content,
    color: LogColors.ERROR,
    fields: [
      { name: 'Sugestão', value: `ID: \`${suggestion.id}\``, inline: true },
      { name: 'Rejeitado por', value: `<@${interaction.user.id}>`, inline: true },
      { name: 'Motivo', value: motivo, inline: false },
    ],
  });
  await sendSegmentedLog(client, interaction.guildId, CHANNEL_KEYS.SUGGESTIONS_RESULT, resultEmbed);

  await writeAuditLog({
    guildId: interaction.guildId,
    actorId: interaction.user.id,
    type: LogType.SUGGESTION_REJECTED,
    description: `${interaction.user.tag} rejeitou a sugestão ${id} | Motivo: ${motivo}`,
  });

  await interaction.editReply({ embeds: [okEmbed('Sugestão rejeitada com sucesso!')] });
}

// ─── Reaction handler ────────────────────────────────────────────────────────

export async function handleReaction(args: unknown[]): Promise<void> {
  const [rawReaction, rawUser] = args as [MessageReaction, User];

  if (rawUser.bot) return;

  const reaction = rawReaction.partial ? await rawReaction.fetch() : rawReaction;

  const emoji = reaction.emoji.name;
  if (emoji !== '⬆️' && emoji !== '⬇️') return;

  const suggestion = await prisma.suggestion.findFirst({
    where: { messageId: reaction.message.id, status: 'PENDING' },
  });
  if (!suggestion) return;

  const msg = reaction.message.partial ? await reaction.message.fetch() : reaction.message;
  const upCount = msg.reactions.cache.get('⬆️')?.count ?? 0;
  const downCount = msg.reactions.cache.get('⬇️')?.count ?? 0;

  await prisma.suggestion.update({
    where: { id: suggestion.id },
    data: { upvotes: upCount, downvotes: downCount },
  });
}
