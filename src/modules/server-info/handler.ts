import { type ChatInputCommandInteraction, type Client, EmbedBuilder } from 'discord.js';
import { errEmbed } from '../../utils/embeds.js';
import { prisma } from '../../db/prisma.js';
import { getServerInfo } from '../../fivem/FiveMAPI.js';

export async function handleServerInfoCommand(
  interaction: ChatInputCommandInteraction,
  client: Client,
): Promise<void> {
  if (!interaction.guildId) return;
  await interaction.deferReply();

  const settings = await prisma.guildSettings.findUnique({ where: { id: interaction.guildId } });

  if (!settings?.fivemCfxCode) {
    await interaction.editReply({
      embeds: [errEmbed('Código CFX não configurado. Configure em /config → Servidor.')],
    });
    return;
  }

  const info = await getServerInfo(settings.fivemCfxCode);

  if (!info) {
    const embed = new EmbedBuilder()
      .setColor(0xed4245)
      .setTitle('🔴 Servidor Offline')
      .setDescription('Não foi possível obter informações do servidor.')
      .setTimestamp();
    await interaction.editReply({ embeds: [embed] });
    return;
  }

  const embed = new EmbedBuilder()
    .setColor(0x57f287)
    .setTitle(`🟢 ${info.name}`)
    .addFields(
      { name: '👥 Jogadores', value: `${info.playersOnline}/${info.maxPlayers}`, inline: true },
      { name: '🗺️ Mapa', value: info.mapName, inline: true },
    )
    .setTimestamp()
    .setFooter({ text: `CFX: ${settings.fivemCfxCode}` });

  await interaction.editReply({ embeds: [embed] });
}
