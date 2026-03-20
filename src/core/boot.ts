// src/core/boot.ts
import { LogType, SubmissionStatus } from "@prisma/client";
import type { Client } from "discord.js";
import { EmbedBuilder } from "discord.js";
import { env } from "../config/env.js";
import { prisma } from "../db/prisma.js";
import { sendSegmentedLog, writeAuditLog } from "../modules/logs/audit.js";
import { startTicketCron } from "../modules/tickets/handler.js";
import { LogColors, logEmbed } from "../utils/embeds.js";
import { registerCommands } from "./CommandLoader.js";
import { CHANNEL_KEYS, ROLE_KEYS } from "./constants.js";
import { registerEvents } from "./EventLoader.js";
import { ensureGuildSettings } from "./guildSettings.js";
import { InteractionRouter } from "./InteractionRouter.js";
import { allCommands, allEvents, allInteractions } from "./registry.js";

export async function startBot(client: Client): Promise<void> {
  // Registrar events dos módulos
  registerEvents(client, allEvents);

  // Registrar eventos de ciclo de vida do bot
  client.once("clientReady", async () => {
    if (!client.user) return;
    console.log(`✅ Bot online como ${client.user.tag}`);

    await registerCommands(client, allCommands);

    for (const guild of client.guilds.cache.values()) {
      await ensureGuildSettings(guild.id, guild.name);
    }

    startTicketCron(client);
  });

  // Autorole + Boas-vindas
  client.on("guildMemberAdd", async (member) => {
    const settings = await ensureGuildSettings(
      member.guild.id,
      member.guild.name,
    );

    // Autorole
    if (settings.autoroleEnabled) {
      const roleCfg = await prisma.roleConfig.findUnique({
        where: {
          guildId_key: { guildId: member.guild.id, key: ROLE_KEYS.VISITOR },
        },
      });
      if (roleCfg) {
        await member.roles.add(roleCfg.roleId).catch(() => null);
        await writeAuditLog({
          guildId: member.guild.id,
          actorId: member.id,
          type: LogType.MEMBER_AUTOROLE,
          description: `Autorole aplicado em ${member.user.tag}`,
        });
        await sendSegmentedLog(
          client,
          member.guild.id,
          CHANNEL_KEYS.LOGS_GENERAL,
          logEmbed({
            title: "👤 Autorole",
            description: `<@${member.id}> entrou e recebeu o cargo visitante.`,
            color: LogColors.INFO,
          }),
        );
      }
    }

    // Mensagem de boas-vindas
    const memberCount = member.guild.memberCount;
    const welcomeEmbed = new EmbedBuilder()
      .setColor(0x57f287)
      .setDescription(
        `🛬 **Um viajante acabou de chegar!**\n\nOlá <@${member.id}> 👏\nSeja muito bem-vindo(a)! 🎉\nNão se esqueça de ler as **regras** para evitar punições!\nTotal de habitantes: **${memberCount}**\n\nBoa sorte! 🫡`,
      )
      .setThumbnail(member.user.displayAvatarURL())
      .setTimestamp();
    await sendSegmentedLog(
      client,
      member.guild.id,
      CHANNEL_KEYS.WELCOME,
      welcomeEmbed,
    );
  });

  // Revogação de WL ao sair + mensagem de saída
  client.on("guildMemberRemove", async (member) => {
    // Guard: com Partials.GuildMember ativo, member.user pode ser null
    if (!member.user) return;
    const settings = await ensureGuildSettings(
      member.guild.id,
      member.guild.name,
    );

    // Mensagem de saída
    const memberCount = member.guild.memberCount;
    const leaveEmbed = new EmbedBuilder()
      .setColor(0xed4245)
      .setDescription(
        `🛫 **Um viajante acabou de partir!**\n\nAté mais <@${member.id}> 👋\nEsperamos vê-lo(a) novamente!\n\n**Total de habitantes: ${memberCount}** 😎`,
      )
      .setThumbnail(member.user.displayAvatarURL())
      .setTimestamp();
    await sendSegmentedLog(
      client,
      member.guild.id,
      CHANNEL_KEYS.WELCOME,
      leaveEmbed,
    );

    if (!settings.removeWlOnLeaveEnabled) return;

    await prisma.whitelistSubmission.updateMany({
      where: {
        guildId: member.guild.id,
        userId: member.id,
        status: SubmissionStatus.APPROVED,
      },
      data: {
        status: SubmissionStatus.REJECTED,
        reviewedById: "SYSTEM",
        reviewedAt: new Date(),
      },
    });

    await writeAuditLog({
      guildId: member.guild.id,
      actorId: "SYSTEM",
      type: LogType.WHITELIST_REJECTED,
      description: `WL revogada: ${member.user.tag} saiu do servidor.`,
    });

    await sendSegmentedLog(
      client,
      member.guild.id,
      CHANNEL_KEYS.LOG_WHITELIST,
      logEmbed({
        title: "🚪 WL Revogada",
        description: `${member.user.tag} saiu do servidor. WL aprovada foi revogada.`,
        color: LogColors.WARN,
      }),
    );
  });

  // Interaction routing
  const router = new InteractionRouter();

  for (const [prefix, handler] of Object.entries(allInteractions)) {
    router.registerInteraction(prefix, handler);
  }
  for (const command of allCommands) {
    router.registerCommand(
      command.data.name,
      command.execute as Parameters<typeof router.registerCommand>[1],
    );
  }

  client.on("interactionCreate", async (interaction) => {
    await router.handle(interaction, client);
  });

  await client.login(env.DISCORD_TOKEN);
}
