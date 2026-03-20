// src/modules/panel/handler.ts
import {
  type ChatInputCommandInteraction,
  type Client,
  type Interaction,
  PermissionsBitField,
} from 'discord.js';
import { ensureGuildSettings } from '../../core/guildSettings.js';
import { configSessions } from '../../utils/ConfigSession.js';
import { errEmbed, warnEmbed } from '../../utils/embeds.js';
import { buildMainMenuEmbed, buildMainMenuComponents } from './components.js';
import { showGeralPage, handleGeralInteraction } from './pages/geral.js';
import { showCargosPage, handleCargosInteraction } from './pages/cargos.js';
import { showCanaisPage, handleCanaisInteraction } from './pages/canais.js';
import { showFivemDbPage, handleFivemDbInteraction } from './pages/fivemdb.js';
import { showServidorPage, handleServidorInteraction } from './pages/servidor.js';
import { showBadgePage, handleBadgeInteraction } from './pages/badge.js';
import { showTicketsPage, handleTicketsInteraction } from './pages/tickets.js';
import { showSugestoesPage, handleSugestoesInteraction } from './pages/sugestoes.js';
import { showLiberacaoPage, handleLiberacaoInteraction } from './pages/liberacao.js';
import { showPerfilPage, handlePerfilInteraction } from './pages/perfil.js';
import { showCaptchaPage, handleCaptchaInteraction } from './pages/captcha.js';
import { showWhitelistQuestionsPage, handleWhitelistQuestionsInteraction } from './pages/whitelistQuestions.js';

/** Contexto partilhado pelas páginas para editar a resposta do painel */
export type PanelContext = {
  guildId: string;
  guildName: string;
  editReply: (data: any) => Promise<any>;
};

function hasAdmin(interaction: ChatInputCommandInteraction): boolean {
  if (!interaction.inGuild() || !interaction.memberPermissions) return false;
  return interaction.memberPermissions.has(PermissionsBitField.Flags.Administrator);
}

export async function showMainMenu(ctx: PanelContext): Promise<void> {
  await ensureGuildSettings(ctx.guildId, ctx.guildName);
  await ctx.editReply({
    embeds: [buildMainMenuEmbed()],
    components: buildMainMenuComponents(),
  });
}

export async function handleConfigCommand(
  interaction: ChatInputCommandInteraction,
  client: Client,
): Promise<void> {
  if (!interaction.guildId || !interaction.guild) return;
  if (!hasAdmin(interaction)) {
    await interaction.reply({
      embeds: [errEmbed('Você precisa de permissão de Administrador.')],
      ephemeral: true,
    });
    return;
  }

  await interaction.deferReply({ ephemeral: true });

  // Cria sessão — callback de expiração edita o painel para mostrar sessão encerrada
  configSessions.create(interaction.guildId, interaction.user.id, async () => {
    try {
      await interaction.editReply({
        embeds: [warnEmbed('⏰ Sessão expirada. Use /config novamente para reabrir o painel.')],
        components: [],
      });
    } catch { /* token do interaction pode ter expirado (>15min) */ }
  });

  await showMainMenu({
    guildId: interaction.guildId,
    guildName: interaction.guild.name,
    editReply: interaction.editReply.bind(interaction),
  });
}

export async function handleConfigComponent(
  interaction: Interaction,
  client: Client,
): Promise<void> {
  // Aceita: botões, selects, modal submits (todos com prefixo cfg:)
  if (
    !interaction.isButton() &&
    !interaction.isStringSelectMenu() &&
    !interaction.isRoleSelectMenu() &&
    !interaction.isChannelSelectMenu() &&
    !interaction.isModalSubmit()
  ) return;

  if (!interaction.guildId || !interaction.guild) return;

  // Modal submits não verificam sessão (modal foi aberto dentro da sessão)
  if (!interaction.isModalSubmit()) {
    if (!configSessions.has(interaction.guildId, interaction.user.id)) {
      await interaction.reply({
        embeds: [errEmbed('⏰ Sessão expirada. Use /config novamente.')],
        ephemeral: true,
      });
      return;
    }
    configSessions.refresh(interaction.guildId, interaction.user.id);
  }

  const customId = (interaction as any).customId as string;
  const parts = customId.split(':');
  // parts[0] = 'cfg', parts[1] = section/page

  // Navegação entre páginas
  if (parts[1] === 'page' && interaction.isButton()) {
    await interaction.deferUpdate();
    const ctx: PanelContext = {
      guildId: interaction.guildId,
      guildName: interaction.guild.name,
      editReply: interaction.editReply.bind(interaction),
    };

    switch (parts[2]) {
      case 'menu':      return showMainMenu(ctx);
      case 'geral':     return showGeralPage(ctx);
      case 'cargos':    return showCargosPage(ctx);
      case 'canais':    return showCanaisPage(ctx, 1);
      case 'canais2':   return showCanaisPage(ctx, 2);
      case 'canais3':   return showCanaisPage(ctx, 3);
      case 'fivemdb':   return showFivemDbPage(ctx);
      case 'servidor':  return showServidorPage(ctx);
      case 'badge':     return showBadgePage(ctx);
      case 'tickets':   return showTicketsPage(ctx);
      case 'sugestoes': return showSugestoesPage(ctx);
      case 'liberacao': return showLiberacaoPage(ctx);
      case 'perfil':    return showPerfilPage(ctx);
      case 'captcha':   return showCaptchaPage(ctx);
      case 'whitelistq': return showWhitelistQuestionsPage(ctx);
      default:
        await ctx.editReply({ embeds: [errEmbed('Página desconhecida.')], components: [] });
        return;
    }
  }

  // Despachar para o handler da página correta pelo segundo segmento do customId
  const page = parts[1];
  const ctx: PanelContext = {
    guildId: interaction.guildId,
    guildName: interaction.guild.name,
    editReply: interaction.editReply.bind(interaction),
  };

  if (page === 'geral')     return handleGeralInteraction(interaction, ctx, client);
  if (page === 'cargos')    return handleCargosInteraction(interaction, ctx, client);
  if (page === 'canais')    return handleCanaisInteraction(interaction, ctx, client);
  if (page === 'fivemdb')   return handleFivemDbInteraction(interaction, ctx, client);
  if (page === 'servidor')  return handleServidorInteraction(interaction, ctx, client);
  if (page === 'badge')     return handleBadgeInteraction(interaction, ctx, client);
  if (page === 'tickets')   return handleTicketsInteraction(interaction, ctx, client);
  if (page === 'sugestoes') return handleSugestoesInteraction(interaction, ctx, client);
  if (page === 'liberacao') return handleLiberacaoInteraction(interaction, ctx, client);
  if (page === 'perfil')    return handlePerfilInteraction(interaction, ctx, client);
  if (page === 'captcha')   return handleCaptchaInteraction(interaction, ctx, client);
  if (page === 'whitelistq') return handleWhitelistQuestionsInteraction(interaction, ctx, client);

  // Fallback for unknown page segments
  if (interaction.isRepliable() && !interaction.replied && !interaction.deferred) {
    await interaction.reply({ embeds: [errEmbed('Ação desconhecida.')], ephemeral: true });
  }
}
