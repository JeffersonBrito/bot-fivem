// src/modules/panel/pages/perfil.ts
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  type Client,
  type Interaction,
} from 'discord.js';
import { LogType } from '@prisma/client';
import { writeAuditLog } from '../../logs/audit.js';
import { errEmbed } from '../../../utils/embeds.js';
import type { PanelContext } from '../handler.js';

function buildPerfilComponents() {
  return [
    new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder().setCustomId('cfg:perfil:open_modal:avatar').setLabel('🖼 Alterar Avatar').setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId('cfg:perfil:open_modal:banner').setLabel('🎴 Alterar Banner').setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId('cfg:perfil:open_modal:nome').setLabel('📝 Alterar Nome').setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId('cfg:page:menu').setLabel('← Voltar').setStyle(ButtonStyle.Secondary),
    ),
  ];
}

export async function showPerfilPage(ctx: PanelContext): Promise<void> {
  await ctx.editReply({
    embeds: [
      new EmbedBuilder()
        .setColor(0x5865f2)
        .setTitle('🤖 Perfil do Bot')
        .setDescription('Use os botões abaixo para alterar avatar, banner ou nome do bot.\n\nAlterações de avatar e banner podem ser rate-limited pelo Discord (limite: 2x ao dia).'),
    ],
    components: buildPerfilComponents(),
  });
}

export async function handlePerfilInteraction(
  interaction: Interaction,
  ctx: PanelContext,
  client: Client,
): Promise<void> {
  if (!(interaction as any).customId?.startsWith('cfg:perfil:')) return;
  const parts = (interaction as any).customId.split(':');
  const action = parts[2];
  const field  = parts[3]; // 'avatar', 'banner', 'nome'

  if (action === 'open_modal' && interaction.isButton()) {
    const modalTitles: Record<string, string> = {
      avatar: 'URL do Avatar do Bot',
      banner: 'URL do Banner do Bot',
      nome:   'Novo Nome do Bot',
    };
    const modalLabels: Record<string, string> = {
      avatar: 'URL da imagem (JPEG/PNG/GIF, pública)',
      banner: 'URL da imagem (JPEG/PNG/GIF, pública)',
      nome:   'Novo nome do bot (2–32 caracteres)',
    };
    const modalPlaceholders: Record<string, string> = {
      avatar: 'https://exemplo.com/avatar.png',
      banner: 'https://exemplo.com/banner.png',
      nome:   client.user?.username ?? 'NovaVitta',
    };

    await interaction.showModal(
      new ModalBuilder()
        .setCustomId(`cfg:perfil:modal:${field}`)
        .setTitle(modalTitles[field] ?? 'Alterar')
        .addComponents(
          new ActionRowBuilder<TextInputBuilder>().addComponents(
            new TextInputBuilder()
              .setCustomId('value')
              .setLabel(modalLabels[field] ?? 'Valor')
              .setStyle(TextInputStyle.Short)
              .setRequired(true)
              .setPlaceholder(modalPlaceholders[field] ?? ''),
          ),
        ),
    );
    return;
  }

  if (action === 'modal' && interaction.isModalSubmit()) {
    const value = interaction.fields.getTextInputValue('value').trim();

    try {
      if (field === 'avatar') {
        await client.user!.setAvatar(value);
        await writeAuditLog({ guildId: ctx.guildId, actorId: interaction.user.id, type: LogType.BOT_PROFILE_CHANGED, description: 'Avatar do bot alterado' });
        await interaction.reply({ content: '✅ Avatar do bot atualizado!', ephemeral: true });
      } else if (field === 'banner') {
        await client.user!.setBanner(value);
        await writeAuditLog({ guildId: ctx.guildId, actorId: interaction.user.id, type: LogType.BOT_PROFILE_CHANGED, description: 'Banner do bot alterado' });
        await interaction.reply({ content: '✅ Banner do bot atualizado!', ephemeral: true });
      } else if (field === 'nome') {
        if (value.length < 2 || value.length > 32) {
          await interaction.reply({ embeds: [errEmbed('Nome deve ter entre 2 e 32 caracteres.')], ephemeral: true });
          return;
        }
        await client.user!.setUsername(value);
        await writeAuditLog({ guildId: ctx.guildId, actorId: interaction.user.id, type: LogType.BOT_PROFILE_CHANGED, description: `Nome do bot alterado para: ${value}` });
        await interaction.reply({ content: `✅ Nome alterado para **${value}**!`, ephemeral: true });
      }
    } catch (err: any) {
      await interaction.reply({ embeds: [errEmbed(`Erro ao alterar perfil: ${err?.message ?? 'Tente novamente mais tarde.'}`)], ephemeral: true });
    }
    return;
  }
}
