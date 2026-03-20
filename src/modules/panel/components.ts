// src/modules/panel/components.ts
import { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } from 'discord.js';

export function buildMainMenuEmbed(): EmbedBuilder {
  return new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle('⚙️ Painel de Configuração — NovaVitta')
    .setDescription(
      'Selecione uma categoria para configurar.\n\n' +
      '> ⚙️ **Geral** — Whitelist, autorole, % aprovação\n' +
      '> 🎭 **Cargos** — Visitante, aprovado, staff, suspeito\n' +
      '> 📋 **Canais de Log** — Todos os 8 canais de log\n' +
      '> 🎮 **FiveM DB** — Estrutura e credenciais\n' +
      '> 🌐 **Servidor** — Código CFX\n' +
      '> 🏅 **Badge Roles** — Cargos monitorados como conquistas\n' +
      '> 🎫 **Tickets** — Timeout e canal de transcript\n' +
      '> 💡 **Sugestões** — Canais e threshold de votos\n' +
      '> 📝 **Whitelist Perguntas** — Quiz automático e perguntas staff\n' +
      '> 🔐 **Liberação** — Cargos e canal de liberação\n' +
      '> 🤖 **Perfil do Bot** — Avatar, banner, nome\n' +
      '> 🛡️ **Captcha** — Verificação de novos membros'
    )
    .setFooter({ text: 'Sessão expira em 5 minutos de inatividade.' });
}

export function buildMainMenuComponents() {
  const row1 = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId('cfg:page:geral').setLabel('⚙️ Geral').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('cfg:page:cargos').setLabel('🎭 Cargos').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('cfg:page:canais').setLabel('📋 Canais').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('cfg:page:fivemdb').setLabel('🎮 FiveM DB').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('cfg:page:servidor').setLabel('🌐 Servidor').setStyle(ButtonStyle.Primary),
  );
  const row2 = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId('cfg:page:badge').setLabel('🏅 Badge Roles').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('cfg:page:tickets').setLabel('🎫 Tickets').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('cfg:page:sugestoes').setLabel('💡 Sugestões').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('cfg:page:liberacao').setLabel('🔐 Liberação').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('cfg:page:perfil').setLabel('🤖 Perfil Bot').setStyle(ButtonStyle.Secondary),
  );
  const row3 = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId('cfg:page:captcha').setLabel('🛡️ Captcha').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('cfg:page:whitelistq').setLabel('📝 Whitelist Perguntas').setStyle(ButtonStyle.Secondary),
  );
  return [row1, row2, row3];
}
