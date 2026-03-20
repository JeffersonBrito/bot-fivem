// src/modules/panel/pages/tickets.ts
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelSelectMenuBuilder,
  ChannelType,
  EmbedBuilder,
  ModalBuilder,
  RoleSelectMenuBuilder,
  StringSelectMenuBuilder,
  TextInputBuilder,
  TextInputStyle,
  type Client,
  type Interaction,
} from 'discord.js';
import { LogType } from '@prisma/client';
import { prisma } from '../../../db/prisma.js';
import { ensureGuildSettings } from '../../../core/guildSettings.js';
import { CHANNEL_KEYS } from '../../../core/constants.js';
import { writeAuditLog } from '../../logs/audit.js';
import { errEmbed } from '../../../utils/embeds.js';
import type { PanelContext } from '../handler.js';

function isValidHttpsUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'https:';
  } catch {
    return false;
  }
}

function isValidHexColor(value: string): boolean {
  return /^#?[0-9a-fA-F]{6}$/.test(value.trim());
}

function normalizeHexColor(value: string): string {
  const hex = value.trim().replace('#', '').toUpperCase();
  return `#${hex}`;
}

function parseOptionEmoji(raw: string | null | undefined): { name: string } | { id: string; name: string; animated: boolean } | undefined {
  if (!raw) return undefined;
  const value = raw.trim();
  if (!value) return undefined;

  const custom = value.match(/^<(a?):([a-zA-Z0-9_]{2,32}):(\d{17,21})>$/);
  if (custom) {
    return {
      animated: custom[1] === 'a',
      name: custom[2],
      id: custom[3],
    };
  }

  return { name: value };
}

export async function showTicketsPage(ctx: PanelContext): Promise<void> {
  const settings = await ensureGuildSettings(ctx.guildId, ctx.guildName);

  const [ch, categories, staffRoles] = await Promise.all([
    prisma.channelConfig.findUnique({ where: { guildId_key: { guildId: ctx.guildId, key: CHANNEL_KEYS.LOG_TICKETS } } }),
    prisma.ticketCategory.findMany({ where: { guildId: ctx.guildId }, orderBy: { order: 'asc' } }),
    prisma.ticketStaffRole.findMany({ where: { guildId: ctx.guildId }, orderBy: { createdAt: 'asc' } }),
  ]);

  const roleText = staffRoles.length
    ? staffRoles.map((r) => `<@&${r.roleId}>`).join(', ').slice(0, 1024)
    : settings.ticketStaffRoleId
      ? `<@&${settings.ticketStaffRoleId}>`
      : '*Não configurado*';

  const categoryText = categories.length
    ? categories
        .map((c) => `${c.emoji ?? '🎫'} ${c.label}${c.description ? ` — ${c.description}` : ''} → ${c.parentCategoryId ? `<#${c.parentCategoryId}>` : '*Sem categoria*'}`)
        .join('\n')
        .slice(0, 1024)
    : '*Nenhuma opção cadastrada*';

  const embed = new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle('🎫 Configuração de Tickets')
    .addFields(
      { name: 'Canal de Transcript', value: ch ? `<#${ch.channelId}>` : '*Não configurado*', inline: true },
      { name: 'Timeout de Inatividade', value: `${settings.ticketInactivityHours}h`, inline: true },
      { name: 'Cargos de Staff', value: roleText, inline: false },
      { name: 'Título do Painel', value: settings.ticketPanelTitle, inline: true },
      { name: 'Placeholder do Seletor', value: settings.ticketPanelButtonLabel, inline: true },
      { name: 'Banner', value: settings.ticketPanelBannerUrl ?? '*Sem banner*', inline: true },
      { name: 'Cor do Painel', value: settings.ticketPanelColor ?? '#67C3FF', inline: true },
      { name: 'Opções', value: categoryText, inline: false },
    )
    .setDescription('Painel estilo image2 com botão único + seletor de opção. Cada opção deve apontar para uma categoria do Discord.');

  const components: any[] = [
    new ActionRowBuilder<ChannelSelectMenuBuilder>().addComponents(
      new ChannelSelectMenuBuilder()
        .setCustomId('cfg:tickets:channel:log')
        .setPlaceholder('Canal de transcript (log-tickets)')
        .setChannelTypes(ChannelType.GuildText)
        .setMinValues(1)
        .setMaxValues(1),
    ),
    new ActionRowBuilder<RoleSelectMenuBuilder>().addComponents(
      new RoleSelectMenuBuilder()
        .setCustomId('cfg:tickets:role:staff')
        .setPlaceholder('Cargos com acesso aos tickets')
        .setMinValues(1)
        .setMaxValues(10),
    ),
    new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder().setCustomId('cfg:tickets:open_modal:timeout').setLabel(`⏱ Timeout: ${settings.ticketInactivityHours}h`).setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId('cfg:tickets:open_modal:panel').setLabel('🧩 Personalizar Painel').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('cfg:tickets:open_modal:color').setLabel('🎨 Cor do Painel').setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId('cfg:tickets:open_modal:addopt').setLabel('➕ Opção').setStyle(ButtonStyle.Success),
      new ButtonBuilder().setCustomId('cfg:page:menu').setLabel('← Voltar').setStyle(ButtonStyle.Secondary),
    ),
  ];

  if (categories.length > 0) {
    components.push(
      new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
        new StringSelectMenuBuilder()
          .setCustomId('cfg:tickets:bind_option')
          .setPlaceholder('Escolher opção para vincular categoria do Discord')
          .setMinValues(1)
          .setMaxValues(1)
          .addOptions(
            categories.slice(0, 25).map((c) => ({
              label: c.label.slice(0, 100),
              value: c.id,
              description: c.parentCategoryId ? 'Categoria vinculada' : 'Sem categoria vinculada',
              emoji: parseOptionEmoji(c.emoji),
            })),
          ),
      ),
    );
    components.push(
      new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
        new StringSelectMenuBuilder()
          .setCustomId('cfg:tickets:removeopt')
          .setPlaceholder('Remover opção')
          .setMinValues(1)
          .setMaxValues(1)
          .addOptions(
            categories.slice(0, 25).map((c) => ({
              label: c.label.slice(0, 100),
              value: c.id,
              description: `Ordem ${c.order}`,
              emoji: parseOptionEmoji(c.emoji),
            })),
          ),
      ),
    );
  }

  await ctx.editReply({ embeds: [embed], components });
}

export async function handleTicketsInteraction(
  interaction: Interaction,
  ctx: PanelContext,
  client: Client,
): Promise<void> {
  if (!(interaction as any).customId?.startsWith('cfg:tickets:')) return;
  const parts = (interaction as any).customId.split(':');
  const action = parts[2];

  if (action === 'channel' && interaction.isChannelSelectMenu()) {
    const channelId = interaction.values[0];
    await prisma.channelConfig.upsert({
      where: { guildId_key: { guildId: ctx.guildId, key: CHANNEL_KEYS.LOG_TICKETS } },
      update: { channelId },
      create: { guildId: ctx.guildId, key: CHANNEL_KEYS.LOG_TICKETS, channelId },
    });
    await writeAuditLog({ guildId: ctx.guildId, actorId: interaction.user.id, type: LogType.CONFIG_CHANGE, description: `Ticket transcript canal: ${channelId}` });
    await interaction.deferUpdate();
    await showTicketsPage(ctx);
    return;
  }

  if (action === 'role' && parts[3] === 'staff' && interaction.isRoleSelectMenu()) {
    const roleIds = [...new Set(interaction.values)];
    await prisma.$transaction([
      prisma.ticketStaffRole.deleteMany({ where: { guildId: ctx.guildId } }),
      ...(roleIds.length
        ? [prisma.ticketStaffRole.createMany({ data: roleIds.map((roleId) => ({ guildId: ctx.guildId, roleId })) })]
        : []),
      prisma.guildSettings.update({ where: { id: ctx.guildId }, data: { ticketStaffRoleId: roleIds[0] ?? null } }),
    ]);
    await writeAuditLog({
      guildId: ctx.guildId,
      actorId: interaction.user.id,
      type: LogType.CONFIG_CHANGE,
      description: `Ticket cargos staff: ${roleIds.join(', ')}`,
    });
    await interaction.deferUpdate();
    await showTicketsPage(ctx);
    return;
  }

  if (action === 'bind_option' && interaction.isStringSelectMenu()) {
    const optionId = interaction.values[0];
    const found = await prisma.ticketCategory.findUnique({ where: { id: optionId } });
    if (!found || found.guildId !== ctx.guildId) {
      await interaction.reply({ embeds: [errEmbed('Opção não encontrada.')], ephemeral: true });
      return;
    }

    await interaction.reply({
      content: `Selecione a categoria do Discord para a opção **${found.label}**.`,
      ephemeral: true,
      components: [
        new ActionRowBuilder<ChannelSelectMenuBuilder>().addComponents(
          new ChannelSelectMenuBuilder()
            .setCustomId(`cfg:tickets:bind_channel:${found.id}`)
            .setPlaceholder('Categoria do Discord (onde os tickets serão criados)')
            .setChannelTypes(ChannelType.GuildCategory)
            .setMinValues(1)
            .setMaxValues(1),
        ),
      ],
    });
    return;
  }

  if (action === 'bind_channel' && interaction.isChannelSelectMenu()) {
    const optionId = parts[3];
    const categoryId = interaction.values[0];
    const found = await prisma.ticketCategory.findUnique({ where: { id: optionId } });
    if (!found || found.guildId !== ctx.guildId) {
      await interaction.reply({ embeds: [errEmbed('Opção não encontrada.')], ephemeral: true });
      return;
    }

    await prisma.ticketCategory.update({
      where: { id: optionId },
      data: { parentCategoryId: categoryId },
    });
    await writeAuditLog({
      guildId: ctx.guildId,
      actorId: interaction.user.id,
      type: LogType.CONFIG_CHANGE,
      description: `Ticket opção ${found.label} vinculada à categoria ${categoryId}`,
    });
    await interaction.reply({ content: `✅ Opção **${found.label}** vinculada à categoria <#${categoryId}>.`, ephemeral: true });
    return;
  }

  if (action === 'removeopt' && interaction.isStringSelectMenu()) {
    const categoryId = interaction.values[0];
    const found = await prisma.ticketCategory.findUnique({ where: { id: categoryId } });
    if (!found || found.guildId !== ctx.guildId) {
      await interaction.reply({ embeds: [errEmbed('Opção não encontrada.')], ephemeral: true });
      return;
    }

    await prisma.ticketCategory.delete({ where: { id: categoryId } });
    await writeAuditLog({
      guildId: ctx.guildId,
      actorId: interaction.user.id,
      type: LogType.CONFIG_CHANGE,
      description: `Ticket opção removida: ${found.label}`,
    });

    await interaction.deferUpdate();
    await showTicketsPage(ctx);
    return;
  }

  if (action === 'open_modal' && parts[3] === 'timeout' && interaction.isButton()) {
    const settings = await ensureGuildSettings(ctx.guildId, ctx.guildName);
    await interaction.showModal(
      new ModalBuilder()
        .setCustomId('cfg:tickets:modal:timeout')
        .setTitle('Timeout de Inatividade de Tickets')
        .addComponents(
          new ActionRowBuilder<TextInputBuilder>().addComponents(
            new TextInputBuilder()
              .setCustomId('hours')
              .setLabel('Horas sem resposta para fechar ticket (1–168)')
              .setStyle(TextInputStyle.Short)
              .setRequired(true)
              .setPlaceholder(`Atual: ${settings.ticketInactivityHours}h`)
              .setMaxLength(3),
          ),
        ),
    );
    return;
  }

  if (action === 'open_modal' && parts[3] === 'panel' && interaction.isButton()) {
    const settings = await ensureGuildSettings(ctx.guildId, ctx.guildName);
    await interaction.showModal(
      new ModalBuilder()
        .setCustomId('cfg:tickets:modal:panel')
        .setTitle('Personalizar Painel de Tickets')
        .addComponents(
          new ActionRowBuilder<TextInputBuilder>().addComponents(
            new TextInputBuilder()
              .setCustomId('title')
              .setLabel('Título do painel (max 100)')
              .setStyle(TextInputStyle.Short)
              .setRequired(true)
              .setValue(settings.ticketPanelTitle)
              .setMaxLength(100),
          ),
          new ActionRowBuilder<TextInputBuilder>().addComponents(
            new TextInputBuilder()
              .setCustomId('description')
              .setLabel('Descrição principal (max 500)')
              .setStyle(TextInputStyle.Paragraph)
              .setRequired(true)
              .setValue(settings.ticketPanelDescription)
              .setMaxLength(500),
          ),
          new ActionRowBuilder<TextInputBuilder>().addComponents(
            new TextInputBuilder()
              .setCustomId('alert')
              .setLabel('Texto de alerta (max 300)')
              .setStyle(TextInputStyle.Paragraph)
              .setRequired(true)
              .setValue(settings.ticketPanelAlertText)
              .setMaxLength(300),
          ),
          new ActionRowBuilder<TextInputBuilder>().addComponents(
            new TextInputBuilder()
              .setCustomId('button')
              .setLabel('Placeholder do seletor (max 40)')
              .setStyle(TextInputStyle.Short)
              .setRequired(true)
              .setValue(settings.ticketPanelButtonLabel)
              .setMaxLength(40),
          ),
          new ActionRowBuilder<TextInputBuilder>().addComponents(
            new TextInputBuilder()
              .setCustomId('banner')
              .setLabel('URL do banner HTTPS (opcional)')
              .setStyle(TextInputStyle.Short)
              .setRequired(false)
              .setPlaceholder('https://exemplo.com/banner.png')
              .setValue(settings.ticketPanelBannerUrl ?? '')
              .setMaxLength(300),
          ),
        ),
    );
    return;
  }

  if (action === 'open_modal' && parts[3] === 'addopt' && interaction.isButton()) {
    await interaction.showModal(
      new ModalBuilder()
        .setCustomId('cfg:tickets:modal:addopt')
        .setTitle('Adicionar Opção de Ticket')
        .addComponents(
          new ActionRowBuilder<TextInputBuilder>().addComponents(
            new TextInputBuilder()
              .setCustomId('label')
              .setLabel('Nome da opção (2–50)')
              .setStyle(TextInputStyle.Short)
              .setRequired(true)
              .setPlaceholder('Ex.: Suporte')
              .setMaxLength(50),
          ),
          new ActionRowBuilder<TextInputBuilder>().addComponents(
            new TextInputBuilder()
              .setCustomId('description')
              .setLabel('Descrição curta (opcional, max 100)')
              .setStyle(TextInputStyle.Short)
              .setRequired(false)
              .setPlaceholder('Ex.: Precisa de auxílio da nossa equipe?')
              .setMaxLength(100),
          ),
          new ActionRowBuilder<TextInputBuilder>().addComponents(
            new TextInputBuilder()
              .setCustomId('emoji')
              .setLabel('Emoji (opcional: 😀 ou <:nome:id>)')
              .setStyle(TextInputStyle.Short)
              .setRequired(false)
              .setPlaceholder('🎫')
              .setMaxLength(80),
          ),
        ),
    );
    return;
  }

  if (action === 'open_modal' && parts[3] === 'color' && interaction.isButton()) {
    const settings = await ensureGuildSettings(ctx.guildId, ctx.guildName);
    await interaction.showModal(
      new ModalBuilder()
        .setCustomId('cfg:tickets:modal:color')
        .setTitle('Cor do Painel de Tickets')
        .addComponents(
          new ActionRowBuilder<TextInputBuilder>().addComponents(
            new TextInputBuilder()
              .setCustomId('color')
              .setLabel('Cor HEX (ex: #67C3FF)')
              .setStyle(TextInputStyle.Short)
              .setRequired(true)
              .setValue(settings.ticketPanelColor ?? '#67C3FF')
              .setMaxLength(7),
          ),
        ),
    );
    return;
  }

  if (action === 'modal' && parts[3] === 'timeout' && interaction.isModalSubmit()) {
    const raw = interaction.fields.getTextInputValue('hours').trim();
    const hours = parseInt(raw, 10);
    if (isNaN(hours) || hours < 1 || hours > 168) {
      await interaction.reply({ embeds: [errEmbed('Valor inválido. Digite entre 1 e 168 horas.')], ephemeral: true });
      return;
    }

    await prisma.guildSettings.update({ where: { id: ctx.guildId }, data: { ticketInactivityHours: hours } });
    await writeAuditLog({ guildId: ctx.guildId, actorId: interaction.user.id, type: LogType.CONFIG_CHANGE, description: `Ticket timeout: ${hours}h` });
    await interaction.reply({ content: `✅ Timeout definido como **${hours}h**. Clique em ← Voltar para ver o painel.`, ephemeral: true });
    return;
  }

  if (action === 'modal' && parts[3] === 'panel' && interaction.isModalSubmit()) {
    const title = interaction.fields.getTextInputValue('title').trim();
    const description = interaction.fields.getTextInputValue('description').trim();
    const alert = interaction.fields.getTextInputValue('alert').trim();
    const button = interaction.fields.getTextInputValue('button').trim();
    const bannerRaw = interaction.fields.getTextInputValue('banner').trim();

    if (!title || !description || !alert || !button) {
      await interaction.reply({ embeds: [errEmbed('Preencha todos os campos obrigatórios do painel.')], ephemeral: true });
      return;
    }

    if (bannerRaw && !isValidHttpsUrl(bannerRaw)) {
      await interaction.reply({ embeds: [errEmbed('Banner inválido. Use uma URL HTTPS pública.')], ephemeral: true });
      return;
    }

    await prisma.guildSettings.update({
      where: { id: ctx.guildId },
      data: {
        ticketPanelTitle: title,
        ticketPanelDescription: description,
        ticketPanelAlertText: alert,
        ticketPanelButtonLabel: button,
        ticketPanelBannerUrl: bannerRaw || null,
      },
    });

    await writeAuditLog({ guildId: ctx.guildId, actorId: interaction.user.id, type: LogType.CONFIG_CHANGE, description: 'Ticket painel visual atualizado' });
    await interaction.reply({ content: '✅ Painel de tickets atualizado. Use /ticket-panel para publicar no canal desejado.', ephemeral: true });
    return;
  }

  if (action === 'modal' && parts[3] === 'color' && interaction.isModalSubmit()) {
    const raw = interaction.fields.getTextInputValue('color').trim();
    if (!isValidHexColor(raw)) {
      await interaction.reply({ embeds: [errEmbed('Cor inválida. Use formato HEX, por exemplo: #67C3FF')], ephemeral: true });
      return;
    }

    const color = normalizeHexColor(raw);
    await prisma.guildSettings.update({
      where: { id: ctx.guildId },
      data: { ticketPanelColor: color },
    });

    await writeAuditLog({
      guildId: ctx.guildId,
      actorId: interaction.user.id,
      type: LogType.CONFIG_CHANGE,
      description: `Ticket painel cor atualizada: ${color}`,
    });
    await interaction.reply({ content: `✅ Cor do painel atualizada para **${color}**. Use /ticket-panel para republicar.`, ephemeral: true });
    return;
  }

  if (action === 'modal' && parts[3] === 'addopt' && interaction.isModalSubmit()) {
    const label = interaction.fields.getTextInputValue('label').trim();
    const description = interaction.fields.getTextInputValue('description').trim() || null;
    const emoji = interaction.fields.getTextInputValue('emoji').trim() || null;

    if (label.length < 2 || label.length > 50) {
      await interaction.reply({ embeds: [errEmbed('Nome da opção deve ter entre 2 e 50 caracteres.')], ephemeral: true });
      return;
    }

    const last = await prisma.ticketCategory.findFirst({
      where: { guildId: ctx.guildId },
      orderBy: { order: 'desc' },
      select: { order: true },
    });

    const nextOrder = (last?.order ?? 0) + 1;

    await prisma.ticketCategory.create({
      data: {
        guildId: ctx.guildId,
        label,
        description,
        emoji,
        parentCategoryId: null,
        order: nextOrder,
      },
    });

    await writeAuditLog({ guildId: ctx.guildId, actorId: interaction.user.id, type: LogType.CONFIG_CHANGE, description: `Ticket opção adicionada: ${label}` });
    await interaction.reply({ content: `✅ Opção **${label}** adicionada. Agora vincule uma categoria do Discord em “Escolher opção para vincular”.`, ephemeral: true });
    return;
  }
}
