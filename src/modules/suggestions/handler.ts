// src/modules/suggestions/handler.ts
import {
  type ChatInputCommandInteraction,
  type Client,
  type MessageReaction,
  type User,
  ChannelType,
  EmbedBuilder,
  PermissionsBitField,
} from 'discord.js';
import { LogType } from '@prisma/client';
import { prisma } from '../../db/prisma.js';
import { CHANNEL_KEYS } from '../../core/constants.js';
import { okEmbed, errEmbed, logEmbed, LogColors } from '../../utils/embeds.js';
import { writeAuditLog, sendSegmentedLog } from '../logs/audit.js';

// ─── /suggest ────────────────────────────────────────────────────────────────

export async function handleSuggestCommand(
  interaction: ChatInputCommandInteraction,
  _client: Client,
): Promise<void> {
  if (!interaction.guildId || !interaction.guild) return;

  await interaction.deferReply({ ephemeral: true });

  const texto = interaction.options.getString('texto', true);

  const channelConfig = await prisma.channelConfig.findUnique({
    where: { guildId_key: { guildId: interaction.guildId, key: CHANNEL_KEYS.SUGGESTIONS } },
  });

  if (!channelConfig) {
    await interaction.editReply({
      embeds: [errEmbed('Canal de sugestões não configurado. Peça a um administrador para configurar em /config → Canais.')],
    });
    return;
  }

  const channel = await interaction.client.guilds.cache
    .get(interaction.guildId)
    ?.channels.fetch(channelConfig.channelId)
    .catch(() => null);

  if (!channel || channel.type !== ChannelType.GuildText) {
    await interaction.editReply({
      embeds: [errEmbed('O canal de sugestões configurado não é um canal de texto válido.')],
    });
    return;
  }

  const embed = new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle('💡 Sugestão')
    .setDescription(texto)
    .setFooter({ text: `Sugerido por ${interaction.user.username}` })
    .setTimestamp();

  const message = await channel.send({ embeds: [embed] });

  await message.react('⬆️');
  await message.react('⬇️');

  await prisma.suggestion.create({
    data: {
      guildId:   interaction.guildId,
      userId:    interaction.user.id,
      content:   texto,
      messageId: message.id,
    },
  });

  await writeAuditLog({
    guildId:     interaction.guildId,
    actorId:     interaction.user.id,
    type:        LogType.SUGGESTION_CREATED,
    description: `${interaction.user.tag} criou uma sugestão: "${texto.slice(0, 100)}${texto.length > 100 ? '...' : ''}"`,
  });

  await interaction.editReply({ embeds: [okEmbed('Sugestão enviada com sucesso!')] });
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
      ephemeral: true,
    });
    return;
  }

  await interaction.deferReply({ ephemeral: true });

  const id     = interaction.options.getString('id', true);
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
      status:       'APPROVED',
      reviewedById: interaction.user.id,
      reviewNote:   motivo,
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
    title:       '✅ Sugestão Aprovada',
    description: suggestion.content,
    color:       LogColors.OK,
    fields: [
      { name: 'Sugerido por', value: `<@${suggestion.userId}>`,         inline: true },
      { name: 'Aprovado por', value: `<@${interaction.user.id}>`,       inline: true },
      ...(motivo ? [{ name: 'Motivo', value: motivo, inline: false }] : []),
    ],
  });
  await sendSegmentedLog(client, interaction.guildId, CHANNEL_KEYS.SUGGESTIONS_RESULT, resultEmbed);

  await writeAuditLog({
    guildId:     interaction.guildId,
    actorId:     interaction.user.id,
    type:        LogType.SUGGESTION_APPROVED,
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
      ephemeral: true,
    });
    return;
  }

  await interaction.deferReply({ ephemeral: true });

  const id     = interaction.options.getString('id', true);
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
      status:       'REJECTED',
      reviewedById: interaction.user.id,
      reviewNote:   motivo,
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
    title:       '❌ Sugestão Rejeitada',
    description: suggestion.content,
    color:       LogColors.ERROR,
    fields: [
      { name: 'Sugerido por',  value: `<@${suggestion.userId}>`,        inline: true },
      { name: 'Rejeitado por', value: `<@${interaction.user.id}>`,      inline: true },
      { name: 'Motivo',        value: motivo,                           inline: false },
    ],
  });
  await sendSegmentedLog(client, interaction.guildId, CHANNEL_KEYS.SUGGESTIONS_RESULT, resultEmbed);

  await writeAuditLog({
    guildId:     interaction.guildId,
    actorId:     interaction.user.id,
    type:        LogType.SUGGESTION_REJECTED,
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
  const upCount   = msg.reactions.cache.get('⬆️')?.count ?? 0;
  const downCount = msg.reactions.cache.get('⬇️')?.count ?? 0;

  await prisma.suggestion.update({
    where: { id: suggestion.id },
    data: { upvotes: upCount, downvotes: downCount },
  });
}
