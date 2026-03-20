// src/modules/panel/pages/whitelistQuestions.ts
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  ModalBuilder,
  StringSelectMenuBuilder,
  TextInputBuilder,
  TextInputStyle,
  type Client,
  type Interaction,
} from 'discord.js';
import { LogType } from '@prisma/client';
import { prisma } from '../../../db/prisma.js';
import { writeAuditLog } from '../../logs/audit.js';
import { errEmbed } from '../../../utils/embeds.js';
import type { PanelContext } from '../handler.js';

function truncate(value: string, max: number): string {
  if (value.length <= max) return value;
  return `${value.slice(0, Math.max(0, max - 1))}…`;
}

function formatQuestionPreview(items: { order: number; prompt: string }[], emptyText: string): string {
  if (!items.length) return emptyText;
  const lines = items.slice(0, 6).map((q) => `**${q.order}.** ${truncate(q.prompt, 95)}`);
  if (items.length > 6) lines.push(`*+${items.length - 6} pergunta(s) não exibida(s)*`);
  return lines.join('\n');
}

async function normalizeAutoQuestionOrder(guildId: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const rows = await tx.whitelistAutoQuestion.findMany({
      where: { guildId },
      orderBy: [{ order: 'asc' }, { id: 'asc' }],
    });
    for (let i = 0; i < rows.length; i += 1) {
      const expected = i + 1;
      if (rows[i].order !== expected) {
        await tx.whitelistAutoQuestion.update({
          where: { id: rows[i].id },
          data: { order: expected },
        });
      }
    }
  });
}

async function normalizeTextQuestionOrder(guildId: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const rows = await tx.whitelistTextQuestion.findMany({
      where: { guildId },
      orderBy: [{ order: 'asc' }, { id: 'asc' }],
    });
    for (let i = 0; i < rows.length; i += 1) {
      const expected = i + 1;
      if (rows[i].order !== expected) {
        await tx.whitelistTextQuestion.update({
          where: { id: rows[i].id },
          data: { order: expected },
        });
      }
    }
  });
}

export async function showWhitelistQuestionsPage(ctx: PanelContext): Promise<void> {
  const [autoQuestions, textQuestions] = await Promise.all([
    prisma.whitelistAutoQuestion.findMany({
      where: { guildId: ctx.guildId },
      orderBy: { order: 'asc' },
    }),
    prisma.whitelistTextQuestion.findMany({
      where: { guildId: ctx.guildId },
      orderBy: { order: 'asc' },
    }),
  ]);

  const embed = new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle('📝 Perguntas da Whitelist')
    .setDescription('Gerencie aqui as perguntas usadas na allowlist automática e na análise por staff.')
    .addFields(
      {
        name: `🤖 Quiz AUTO (${autoQuestions.length})`,
        value: formatQuestionPreview(
          autoQuestions.map((q) => ({ order: q.order, prompt: q.prompt })),
          '*Nenhuma pergunta de quiz cadastrada.*',
        ),
        inline: false,
      },
      {
        name: `👤 Staff Texto (${textQuestions.length})`,
        value: formatQuestionPreview(
          textQuestions.map((q) => ({ order: q.order, prompt: q.prompt })),
          '*Nenhuma pergunta de staff cadastrada.*',
        ),
        inline: false,
      },
    );

  const components: Array<
    ActionRowBuilder<ButtonBuilder> | ActionRowBuilder<StringSelectMenuBuilder>
  > = [
    new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId('cfg:whitelistq:open_modal:add_auto')
        .setLabel('➕ Add Quiz')
        .setStyle(ButtonStyle.Success),
      new ButtonBuilder()
        .setCustomId('cfg:whitelistq:open_modal:add_text')
        .setLabel('➕ Add Staff')
        .setStyle(ButtonStyle.Success),
      new ButtonBuilder()
        .setCustomId('cfg:page:menu')
        .setLabel('← Voltar')
        .setStyle(ButtonStyle.Secondary),
    ),
  ];

  if (autoQuestions.length > 0) {
    components.push(
      new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
        new StringSelectMenuBuilder()
          .setCustomId('cfg:whitelistq:remove_auto')
          .setPlaceholder('Remover pergunta do Quiz AUTO')
          .setMinValues(1)
          .setMaxValues(1)
          .addOptions(
            autoQuestions.slice(0, 25).map((q) => ({
              label: `#${q.order} ${truncate(q.prompt, 80)}`,
              value: q.id,
              description: `Correta: ${q.correct.toUpperCase()}`,
            })),
          ),
      ),
    );
  }

  if (textQuestions.length > 0) {
    components.push(
      new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
        new StringSelectMenuBuilder()
          .setCustomId('cfg:whitelistq:remove_text')
          .setPlaceholder('Remover pergunta Staff (texto)')
          .setMinValues(1)
          .setMaxValues(1)
          .addOptions(
            textQuestions.slice(0, 25).map((q) => ({
              label: `#${q.order} ${truncate(q.prompt, 80)}`,
              value: q.id,
            })),
          ),
      ),
    );
  }

  await ctx.editReply({ embeds: [embed], components });
}

export async function handleWhitelistQuestionsInteraction(
  interaction: Interaction,
  ctx: PanelContext,
  _client: Client,
): Promise<void> {
  if (!(interaction as { customId?: string }).customId?.startsWith('cfg:whitelistq:')) return;

  const parts = (interaction as { customId: string }).customId.split(':');
  const action = parts[2];

  if (action === 'open_modal' && parts[3] === 'add_auto' && interaction.isButton()) {
    await interaction.showModal(
      new ModalBuilder()
        .setCustomId('cfg:whitelistq:modal:add_auto')
        .setTitle('Adicionar pergunta AUTO')
        .addComponents(
          new ActionRowBuilder<TextInputBuilder>().addComponents(
            new TextInputBuilder()
              .setCustomId('prompt')
              .setLabel('Pergunta (max 200)')
              .setStyle(TextInputStyle.Paragraph)
              .setRequired(true)
              .setMaxLength(200),
          ),
          new ActionRowBuilder<TextInputBuilder>().addComponents(
            new TextInputBuilder()
              .setCustomId('options')
              .setLabel('Alternativas no formato: A|B|C|D')
              .setStyle(TextInputStyle.Paragraph)
              .setRequired(true)
              .setPlaceholder('Exemplo: Sim|Não|Talvez|Nunca')
              .setMaxLength(400),
          ),
          new ActionRowBuilder<TextInputBuilder>().addComponents(
            new TextInputBuilder()
              .setCustomId('correct')
              .setLabel('Resposta correta (A, B, C ou D)')
              .setStyle(TextInputStyle.Short)
              .setRequired(true)
              .setMaxLength(1),
          ),
        ),
    );
    return;
  }

  if (action === 'open_modal' && parts[3] === 'add_text' && interaction.isButton()) {
    await interaction.showModal(
      new ModalBuilder()
        .setCustomId('cfg:whitelistq:modal:add_text')
        .setTitle('Adicionar pergunta STAFF')
        .addComponents(
          new ActionRowBuilder<TextInputBuilder>().addComponents(
            new TextInputBuilder()
              .setCustomId('prompt')
              .setLabel('Pergunta para análise de staff (max 400)')
              .setStyle(TextInputStyle.Paragraph)
              .setRequired(true)
              .setMaxLength(400),
          ),
        ),
    );
    return;
  }

  if (action === 'modal' && parts[3] === 'add_auto' && interaction.isModalSubmit()) {
    const prompt = interaction.fields.getTextInputValue('prompt').trim();
    const optionsRaw = interaction.fields.getTextInputValue('options').trim();
    const correct = interaction.fields.getTextInputValue('correct').trim().toUpperCase();
    const alternatives = optionsRaw.split('|').map((item) => item.trim()).filter(Boolean);

    if (alternatives.length !== 4) {
      await interaction.reply({
        embeds: [errEmbed('Formato inválido. Use exatamente 4 alternativas separadas por `|`.')],
        ephemeral: true,
      });
      return;
    }
    if (!['A', 'B', 'C', 'D'].includes(correct)) {
      await interaction.reply({
        embeds: [errEmbed('Resposta correta inválida. Use apenas A, B, C ou D.')],
        ephemeral: true,
      });
      return;
    }

    const maxOrder = await prisma.whitelistAutoQuestion.aggregate({
      where: { guildId: ctx.guildId },
      _max: { order: true },
    });
    const nextOrder = (maxOrder._max.order ?? 0) + 1;

    await prisma.whitelistAutoQuestion.create({
      data: {
        guildId: ctx.guildId,
        order: nextOrder,
        prompt,
        optionA: alternatives[0],
        optionB: alternatives[1],
        optionC: alternatives[2],
        optionD: alternatives[3],
        correct,
      },
    });

    await writeAuditLog({
      guildId: ctx.guildId,
      actorId: interaction.user.id,
      type: LogType.CONFIG_CHANGE,
      description: `Whitelist AUTO: pergunta #${nextOrder} adicionada.`,
    });

    await interaction.reply({
      content: `✅ Pergunta AUTO #${nextOrder} adicionada com sucesso.`,
      ephemeral: true,
    });
    await showWhitelistQuestionsPage(ctx);
    return;
  }

  if (action === 'modal' && parts[3] === 'add_text' && interaction.isModalSubmit()) {
    const prompt = interaction.fields.getTextInputValue('prompt').trim();

    const maxOrder = await prisma.whitelistTextQuestion.aggregate({
      where: { guildId: ctx.guildId },
      _max: { order: true },
    });
    const nextOrder = (maxOrder._max.order ?? 0) + 1;

    await prisma.whitelistTextQuestion.create({
      data: {
        guildId: ctx.guildId,
        order: nextOrder,
        prompt,
      },
    });

    await writeAuditLog({
      guildId: ctx.guildId,
      actorId: interaction.user.id,
      type: LogType.CONFIG_CHANGE,
      description: `Whitelist STAFF: pergunta #${nextOrder} adicionada.`,
    });

    await interaction.reply({
      content: `✅ Pergunta STAFF #${nextOrder} adicionada com sucesso.`,
      ephemeral: true,
    });
    await showWhitelistQuestionsPage(ctx);
    return;
  }

  if (action === 'remove_auto' && interaction.isStringSelectMenu()) {
    const questionId = interaction.values[0];
    const found = await prisma.whitelistAutoQuestion.findUnique({ where: { id: questionId } });
    if (!found || found.guildId !== ctx.guildId) {
      await interaction.reply({ embeds: [errEmbed('Pergunta não encontrada.')], ephemeral: true });
      return;
    }

    await prisma.whitelistAutoQuestion.delete({ where: { id: questionId } });
    await normalizeAutoQuestionOrder(ctx.guildId);
    await writeAuditLog({
      guildId: ctx.guildId,
      actorId: interaction.user.id,
      type: LogType.CONFIG_CHANGE,
      description: `Whitelist AUTO: pergunta removida (#${found.order}).`,
    });

    await interaction.deferUpdate();
    await showWhitelistQuestionsPage(ctx);
    return;
  }

  if (action === 'remove_text' && interaction.isStringSelectMenu()) {
    const questionId = interaction.values[0];
    const found = await prisma.whitelistTextQuestion.findUnique({ where: { id: questionId } });
    if (!found || found.guildId !== ctx.guildId) {
      await interaction.reply({ embeds: [errEmbed('Pergunta não encontrada.')], ephemeral: true });
      return;
    }

    await prisma.whitelistTextQuestion.delete({ where: { id: questionId } });
    await normalizeTextQuestionOrder(ctx.guildId);
    await writeAuditLog({
      guildId: ctx.guildId,
      actorId: interaction.user.id,
      type: LogType.CONFIG_CHANGE,
      description: `Whitelist STAFF: pergunta removida (#${found.order}).`,
    });

    await interaction.deferUpdate();
    await showWhitelistQuestionsPage(ctx);
    return;
  }
}
