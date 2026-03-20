import { MessageFlags, type Client, type Interaction } from 'discord.js';

type Handler = (interaction: Interaction, client: Client) => Promise<void>;

export class InteractionRouter {
  private commandHandlers = new Map<string, Handler>();
  private interactionHandlers = new Map<string, Handler>();

  registerCommand(name: string, handler: Handler): void {
    this.commandHandlers.set(name, handler);
  }

  registerInteraction(prefix: string, handler: Handler): void {
    this.interactionHandlers.set(prefix, handler);
  }

  async handle(interaction: Interaction, client: Client): Promise<void> {
    try {
      if (interaction.isChatInputCommand()) {
        const handler = this.commandHandlers.get(interaction.commandName);
        if (handler) await handler(interaction, client);
        return;
      }

      const customId = this.getCustomId(interaction);
      if (!customId) return;

      const prefix = customId.split(':')[0];
      const handler = this.interactionHandlers.get(prefix);
      if (handler) await handler(interaction, client);
    } catch (err) {
      console.error('[InteractionRouter] Error handling interaction:', err);
      if (interaction.isRepliable() && !interaction.replied && !interaction.deferred) {
        await interaction.reply({
          content: 'Erro interno ao processar sua solicitação.',
          flags: MessageFlags.Ephemeral,
        }).catch(() => null);
      }
    }
  }

  private getCustomId(interaction: Interaction): string | null {
    if (
      interaction.isButton() ||
      interaction.isStringSelectMenu() ||
      interaction.isRoleSelectMenu() ||
      interaction.isChannelSelectMenu() ||
      interaction.isUserSelectMenu() ||
      interaction.isMentionableSelectMenu() ||
      interaction.isModalSubmit()
    ) {
      return interaction.customId;
    }
    return null;
  }
}
