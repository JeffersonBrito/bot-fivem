import { describe, it, expect, vi } from 'vitest';
import { InteractionRouter } from '../../src/core/InteractionRouter.js';

function makeInteraction(overrides: Record<string, any>) {
  return {
    isChatInputCommand: () => overrides.isChatInputCommand ?? false,
    isModalSubmit: () => overrides.isModalSubmit ?? false,
    isButton: () => overrides.isButton ?? false,
    isStringSelectMenu: () => overrides.isStringSelectMenu ?? false,
    isRoleSelectMenu: () => overrides.isRoleSelectMenu ?? false,
    isChannelSelectMenu: () => overrides.isChannelSelectMenu ?? false,
    isRepliable: () => true,
    replied: false,
    reply: vi.fn().mockResolvedValue(undefined),
    commandName: overrides.commandName,
    customId: overrides.customId,
  };
}

const mockClient = {} as any;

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
