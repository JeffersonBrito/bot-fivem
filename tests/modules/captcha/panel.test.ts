// tests/modules/captcha/panel.test.ts
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { Client, Interaction } from 'discord.js';

vi.mock('../../../src/db/prisma.js', () => ({
  prisma: {
    guildSettings: {
      findUniqueOrThrow: vi.fn(),
      update: vi.fn().mockResolvedValue({}),
    },
    channelConfig: {
      findUnique: vi.fn(),
      upsert: vi.fn().mockResolvedValue({}),
    },
    roleConfig: {
      findUnique: vi.fn(),
      upsert: vi.fn().mockResolvedValue({}),
    },
  },
}));

vi.mock('../../../src/modules/logs/audit.js', () => ({
  writeAuditLog: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('discord.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('discord.js')>();
  return {
    ...actual,
    EmbedBuilder: class {
      setColor() { return this; }
      setTitle() { return this; }
      addFields() { return this; }
      setFooter() { return this; }
    },
    ActionRowBuilder: class {
      addComponents() { return this; }
    },
    ButtonBuilder: class {
      setCustomId() { return this; }
      setLabel() { return this; }
      setStyle() { return this; }
    },
    ChannelSelectMenuBuilder: class {
      setCustomId() { return this; }
      setPlaceholder() { return this; }
      setChannelTypes() { return this; }
      setMinValues() { return this; }
      setMaxValues() { return this; }
    },
    RoleSelectMenuBuilder: class {
      setCustomId() { return this; }
      setPlaceholder() { return this; }
      setMinValues() { return this; }
      setMaxValues() { return this; }
    },
    ModalBuilder: class {
      setCustomId() { return this; }
      setTitle() { return this; }
      addComponents() { return this; }
    },
    TextInputBuilder: class {
      setCustomId() { return this; }
      setLabel() { return this; }
      setStyle() { return this; }
      setRequired() { return this; }
      setPlaceholder() { return this; }
      setValue() { return this; }
      setMaxLength() { return this; }
    },
  };
});

function makeCtx(guildId = 'g1') {
  return {
    guildId,
    guildName: 'TestGuild',
    editReply: vi.fn().mockResolvedValue(undefined),
  };
}

function mockSettings(overrides = {}) {
  return { captchaEnabled: false, captchaText: null, ...overrides };
}

describe('showCaptchaPage', () => {
  beforeEach(() => { vi.resetModules(); });

  it('renders captcha config embed', async () => {
    const { prisma } = await import('../../../src/db/prisma.js');
    (prisma.guildSettings.findUniqueOrThrow as any).mockResolvedValue(mockSettings());
    (prisma.channelConfig.findUnique as any).mockResolvedValue(null);
    (prisma.roleConfig.findUnique as any).mockResolvedValue(null);

    const { showCaptchaPage } = await import('../../../src/modules/panel/pages/captcha.js');
    const ctx = makeCtx();
    await showCaptchaPage(ctx);
    expect(ctx.editReply).toHaveBeenCalledWith(
      expect.objectContaining({ embeds: expect.any(Array), components: expect.any(Array) }),
    );
  });
});

describe('handleCaptchaInteraction', () => {
  beforeEach(() => { vi.resetModules(); });

  it('toggles captchaEnabled on cfg:captcha:toggle', async () => {
    const { prisma } = await import('../../../src/db/prisma.js');
    (prisma.guildSettings.findUniqueOrThrow as any).mockResolvedValue(mockSettings({ captchaEnabled: false }));
    (prisma.channelConfig.findUnique as any).mockResolvedValue(null);
    (prisma.roleConfig.findUnique as any).mockResolvedValue(null);

    const { handleCaptchaInteraction } = await import('../../../src/modules/panel/pages/captcha.js');
    const ctx = makeCtx();
    const interaction = {
      customId: 'cfg:captcha:toggle',
      isButton: () => true,
      isChannelSelectMenu: () => false,
      isRoleSelectMenu: () => false,
      isModalSubmit: () => false,
      user: { id: 'admin1' },
      deferUpdate: vi.fn().mockResolvedValue(undefined),
    } as unknown as Interaction;

    await handleCaptchaInteraction(interaction, ctx, {} as Client);

    expect(prisma.guildSettings.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { captchaEnabled: true } }),
    );
  });

  it('upserts channelConfig on cfg:captcha:channel:verify', async () => {
    const { prisma } = await import('../../../src/db/prisma.js');
    (prisma.guildSettings.findUniqueOrThrow as any).mockResolvedValue(mockSettings({ captchaEnabled: true }));
    (prisma.channelConfig.findUnique as any).mockResolvedValue(null);
    (prisma.roleConfig.findUnique as any).mockResolvedValue(null);

    const { handleCaptchaInteraction } = await import('../../../src/modules/panel/pages/captcha.js');
    const ctx = makeCtx();
    const interaction = {
      customId: 'cfg:captcha:channel:verify',
      isButton: () => false,
      isChannelSelectMenu: () => true,
      isRoleSelectMenu: () => false,
      isModalSubmit: () => false,
      user: { id: 'admin1' },
      values: ['ch123'],
      deferUpdate: vi.fn().mockResolvedValue(undefined),
    } as unknown as Interaction;

    await handleCaptchaInteraction(interaction, ctx, {} as Client);

    expect(prisma.channelConfig.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({ channelId: 'ch123', key: 'captcha:verify' }),
      }),
    );
  });

  it('upserts roleConfig on cfg:captcha:role:verified', async () => {
    const { prisma } = await import('../../../src/db/prisma.js');
    (prisma.guildSettings.findUniqueOrThrow as any).mockResolvedValue(mockSettings({ captchaEnabled: true }));
    (prisma.channelConfig.findUnique as any).mockResolvedValue(null);
    (prisma.roleConfig.findUnique as any).mockResolvedValue(null);

    const { handleCaptchaInteraction } = await import('../../../src/modules/panel/pages/captcha.js');
    const ctx = makeCtx();
    const interaction = {
      customId: 'cfg:captcha:role:verified',
      isButton: () => false,
      isChannelSelectMenu: () => false,
      isRoleSelectMenu: () => true,
      isModalSubmit: () => false,
      user: { id: 'admin1' },
      values: ['role456'],
      deferUpdate: vi.fn().mockResolvedValue(undefined),
    } as unknown as Interaction;

    await handleCaptchaInteraction(interaction, ctx, {} as Client);

    expect(prisma.roleConfig.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({ roleId: 'role456', key: 'captcha:role' }),
      }),
    );
  });

  it('saves captchaText on cfg:captcha:modal:text submit', async () => {
    const { prisma } = await import('../../../src/db/prisma.js');
    (prisma.guildSettings.update as any).mockResolvedValue({});

    const { handleCaptchaInteraction } = await import('../../../src/modules/panel/pages/captcha.js');
    const ctx = makeCtx();
    const interaction = {
      customId: 'cfg:captcha:modal:text',
      isButton: () => false,
      isChannelSelectMenu: () => false,
      isRoleSelectMenu: () => false,
      isModalSubmit: () => true,
      user: { id: 'admin1' },
      fields: { getTextInputValue: vi.fn().mockReturnValue('Prove que és humano!') },
      reply: vi.fn().mockResolvedValue(undefined),
    } as unknown as Interaction;

    await handleCaptchaInteraction(interaction, ctx, {} as Client);

    expect(prisma.guildSettings.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { captchaText: 'Prove que és humano!' },
      }),
    );
  });
});
