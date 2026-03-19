import { describe, it, expect, vi, afterEach } from 'vitest';
import { InteractionRouter } from '../../src/core/InteractionRouter.js';

function makeInteraction(overrides: Record<string, any>) {
  return {
    isChatInputCommand: () => overrides.isChatInputCommand ?? false,
    isModalSubmit: () => overrides.isModalSubmit ?? false,
    isButton: () => overrides.isButton ?? false,
    isStringSelectMenu: () => overrides.isStringSelectMenu ?? false,
    isRoleSelectMenu: () => overrides.isRoleSelectMenu ?? false,
    isChannelSelectMenu: () => overrides.isChannelSelectMenu ?? false,
    isUserSelectMenu: () => overrides.isUserSelectMenu ?? false,
    isMentionableSelectMenu: () => overrides.isMentionableSelectMenu ?? false,
    isRepliable: () => true,
    replied: overrides.replied ?? false,
    deferred: overrides.deferred ?? false,
    reply: vi.fn().mockResolvedValue(undefined),
    commandName: overrides.commandName,
    customId: overrides.customId,
  };
}

const mockClient = {} as any;

afterEach(() => {
  vi.restoreAllMocks();
});

describe('InteractionRouter', () => {
  it('routes slash command by commandName', async () => {
    const router = new InteractionRouter();
    const handler = vi.fn().mockResolvedValue(undefined);
    router.registerCommand('whitelist', handler);

    const interaction = makeInteraction({ isChatInputCommand: true, commandName: 'whitelist' });
    await router.handle(interaction as any, mockClient);

    expect(handler).toHaveBeenCalledWith(interaction, mockClient);
  });

  it('routes button by first customId segment', async () => {
    const router = new InteractionRouter();
    const handler = vi.fn().mockResolvedValue(undefined);
    router.registerInteraction('cfg', handler);

    const interaction = makeInteraction({ isButton: true, customId: 'cfg:toggle:autorole' });
    await router.handle(interaction as any, mockClient);

    expect(handler).toHaveBeenCalledWith(interaction, mockClient);
  });

  it('routes modal by full customId prefix', async () => {
    const router = new InteractionRouter();
    const handler = vi.fn().mockResolvedValue(undefined);
    router.registerInteraction('wl', handler);

    const interaction = makeInteraction({ isModalSubmit: true, customId: 'wl:staff:submit' });
    await router.handle(interaction as any, mockClient);

    expect(handler).toHaveBeenCalledWith(interaction, mockClient);
  });

  it('ignores unknown customId prefix silently', async () => {
    const router = new InteractionRouter();
    const interaction = makeInteraction({ isButton: true, customId: 'unknown:action' });
    await expect(router.handle(interaction as any, mockClient)).resolves.not.toThrow();
  });

  it('routes user select menu by customId prefix', async () => {
    const router = new InteractionRouter();
    const handler = vi.fn().mockResolvedValue(undefined);
    router.registerInteraction('cfg', handler);

    const interaction = makeInteraction({ isUserSelectMenu: true, customId: 'cfg:select:user' });
    await router.handle(interaction as any, mockClient);

    expect(handler).toHaveBeenCalledWith(interaction, mockClient);
  });

  it('routes mentionable select menu by customId prefix', async () => {
    const router = new InteractionRouter();
    const handler = vi.fn().mockResolvedValue(undefined);
    router.registerInteraction('cfg', handler);

    const interaction = makeInteraction({ isMentionableSelectMenu: true, customId: 'cfg:select:mentionable' });
    await router.handle(interaction as any, mockClient);

    expect(handler).toHaveBeenCalledWith(interaction, mockClient);
  });

  it('does not reply when interaction is already deferred', async () => {
    const router = new InteractionRouter();
    router.registerCommand('fail', () => { throw new Error('boom'); });

    const interaction = makeInteraction({ isChatInputCommand: true, commandName: 'fail', deferred: true });
    await router.handle(interaction as any, mockClient);

    expect(interaction.reply).not.toHaveBeenCalled();
  });

  it('does not call wrong handler', async () => {
    const router = new InteractionRouter();
    const cfgHandler = vi.fn().mockResolvedValue(undefined);
    const wlHandler = vi.fn().mockResolvedValue(undefined);
    router.registerInteraction('cfg', cfgHandler);
    router.registerInteraction('wl', wlHandler);

    const interaction = makeInteraction({ isButton: true, customId: 'cfg:toggle:autorole' });
    await router.handle(interaction as any, mockClient);

    expect(cfgHandler).toHaveBeenCalledOnce();
    expect(wlHandler).not.toHaveBeenCalled();
  });
});
