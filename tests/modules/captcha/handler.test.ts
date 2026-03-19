// tests/modules/captcha/handler.test.ts
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { GuildMember, Client, Interaction } from 'discord.js';

// ── Mocks ──────────────────────────────────────────────────────────────────
vi.mock('../../../src/db/prisma.js', () => ({
  prisma: {
    channelConfig: { findUnique: vi.fn() },
    roleConfig: { findUnique: vi.fn() },
  },
}));

vi.mock('../../../src/core/guildSettings.js', () => ({
  ensureGuildSettings: vi.fn(),
}));

vi.mock('../../../src/modules/logs/audit.js', () => ({
  writeAuditLog: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../../../src/modules/captcha/generator.js', () => ({
  generateCaptchaCode: vi.fn().mockReturnValue('TTTTT'),
  generateWrongOptions: vi.fn().mockReturnValue(['AAAAA', 'BBBBB', 'CCCCC']),
  generateCaptchaImage: vi.fn().mockResolvedValue(Buffer.from('fake-image')),
}));

vi.mock('../../../src/modules/captcha/store.js', () => ({
  createSession: vi.fn(),
  getSession: vi.fn(),
  updateSession: vi.fn(),
  deleteSession: vi.fn(),
}));

vi.mock('discord.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('discord.js')>();
  return {
    ...actual,
    EmbedBuilder: class {
      setColor() { return this; }
      setTitle() { return this; }
      setDescription() { return this; }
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
    StringSelectMenuBuilder: class {
      setCustomId() { return this; }
      setPlaceholder() { return this; }
      addOptions() { return this; }
    },
    AttachmentBuilder: class {
      constructor(public buf: Buffer, public opts: any) {}
    },
  };
});

// ── Helper factories ───────────────────────────────────────────────────────
function makeChannel() {
  return {
    type: 0, // GuildText
    send: vi.fn().mockResolvedValue({ id: 'msgId123' }),
    messages: {
      fetch: vi.fn().mockResolvedValue({
        edit: vi.fn().mockResolvedValue(undefined),
        delete: vi.fn().mockResolvedValue(undefined),
      }),
    },
  };
}

function makeMember(guildId: string, userId: string, channel = makeChannel()) {
  return {
    id: userId,
    guild: { id: guildId, name: 'TestGuild' },
    user: { tag: 'User#0001', id: userId },
    roles: { add: vi.fn().mockResolvedValue(undefined) },
    kick: vi.fn().mockResolvedValue(undefined),
    client: {
      guilds: {
        cache: {
          get: vi.fn().mockReturnValue({
            channels: { fetch: vi.fn().mockResolvedValue(channel) },
          }),
        },
      },
    },
  } as unknown as GuildMember;
}

function makeGuildWithChannel(channel = makeChannel()) {
  return {
    id: 'g1',
    members: { cache: { get: vi.fn() }, fetch: vi.fn().mockResolvedValue(null) },
    channels: { fetch: vi.fn().mockResolvedValue(channel) },
  };
}

// ── guildMemberAdd tests ───────────────────────────────────────────────────
describe('handleGuildMemberAdd', () => {
  beforeEach(() => { vi.resetModules(); });

  it('does nothing when captchaEnabled is false', async () => {
    const { ensureGuildSettings } = await import('../../../src/core/guildSettings.js');
    (ensureGuildSettings as any).mockResolvedValue({ captchaEnabled: false });

    const { handleGuildMemberAdd } = await import('../../../src/modules/captcha/handler.js');
    const member = makeMember('g1', 'u1');
    await handleGuildMemberAdd(member);

    const { prisma } = await import('../../../src/db/prisma.js');
    expect(prisma.channelConfig.findUnique).not.toHaveBeenCalled();
  });

  it('does nothing when captcha:verify channel is not configured', async () => {
    const { ensureGuildSettings } = await import('../../../src/core/guildSettings.js');
    (ensureGuildSettings as any).mockResolvedValue({ captchaEnabled: true, captchaText: null });
    const { prisma } = await import('../../../src/db/prisma.js');
    (prisma.channelConfig.findUnique as any).mockResolvedValue(null);

    const { handleGuildMemberAdd } = await import('../../../src/modules/captcha/handler.js');
    const member = makeMember('g1', 'u1');
    await handleGuildMemberAdd(member);

    const guild = member.client.guilds.cache.get('g1');
    expect(guild?.channels.fetch).not.toHaveBeenCalled();
  });

  it('posts verification embed when captcha is enabled with channel configured', async () => {
    const { ensureGuildSettings } = await import('../../../src/core/guildSettings.js');
    (ensureGuildSettings as any).mockResolvedValue({
      captchaEnabled: true,
      captchaText: 'Prove que é humano!',
    });
    const { prisma } = await import('../../../src/db/prisma.js');
    (prisma.channelConfig.findUnique as any).mockResolvedValue({ channelId: 'ch123' });

    const { handleGuildMemberAdd } = await import('../../../src/modules/captcha/handler.js');
    const channel = makeChannel();
    const member = makeMember('g1', 'u1', channel);
    await handleGuildMemberAdd(member);

    expect(channel.send).toHaveBeenCalled();
  });
});

// ── Verify button tests ────────────────────────────────────────────────────
describe('handleCaptchaInteraction — verify button', () => {
  beforeEach(() => { vi.resetModules(); });

  it('ignores button if userId does not match interaction.user.id', async () => {
    const { handleCaptchaInteraction } = await import('../../../src/modules/captcha/handler.js');

    const interaction = {
      customId: 'cap:verify:u999',
      isButton: () => true,
      isStringSelectMenu: () => false,
      user: { id: 'u1' },
      guildId: 'g1',
      guild: makeGuildWithChannel(),
      message: { id: 'msgId' },
      channelId: 'ch1',
      deferReply: vi.fn(),
      editReply: vi.fn(),
    } as unknown as Interaction;

    await handleCaptchaInteraction(interaction, {} as Client);

    expect((interaction as any).deferReply).not.toHaveBeenCalled();
  });

  it('creates session and replies with image when userId matches', async () => {
    const { createSession, getSession } = await import('../../../src/modules/captcha/store.js');
    (getSession as any).mockReturnValue(null);
    const { handleCaptchaInteraction } = await import('../../../src/modules/captcha/handler.js');

    const interaction = {
      customId: 'cap:verify:u1',
      isButton: () => true,
      isStringSelectMenu: () => false,
      user: { id: 'u1' },
      guildId: 'g1',
      guild: makeGuildWithChannel(),
      message: { id: 'msgId' },
      channelId: 'ch1',
      client: { guilds: { cache: { get: vi.fn() } } },
      deferReply: vi.fn().mockResolvedValue(undefined),
      editReply: vi.fn().mockResolvedValue(undefined),
    } as unknown as Interaction;

    await handleCaptchaInteraction(interaction, {} as Client);

    expect(createSession).toHaveBeenCalledWith(
      'g1:u1',
      expect.objectContaining({
        code: 'TTTTT',
        attempts: 3,
        channelId: 'ch1',
        channelMessageId: 'msgId',
      }),
      expect.any(Function),
    );
    expect((interaction as any).editReply).toHaveBeenCalledWith(
      expect.objectContaining({ files: expect.any(Array) }),
    );
  });
});

// ── Answer select tests ────────────────────────────────────────────────────
describe('handleCaptchaInteraction — answer select', () => {
  beforeEach(() => { vi.resetModules(); });

  it('assigns role and logs when correct answer submitted', async () => {
    const { getSession, deleteSession } = await import('../../../src/modules/captcha/store.js');
    (getSession as any).mockReturnValue({
      code: 'TTTTT', attempts: 3, channelId: 'ch1', channelMessageId: 'msgId',
    });

    const { prisma } = await import('../../../src/db/prisma.js');
    (prisma.roleConfig.findUnique as any).mockResolvedValue({ roleId: 'role123' });

    const { handleCaptchaInteraction } = await import('../../../src/modules/captcha/handler.js');
    const { writeAuditLog } = await import('../../../src/modules/logs/audit.js');

    const mockMember = {
      roles: { add: vi.fn().mockResolvedValue(undefined) },
      kick: vi.fn(),
    };
    const channel = makeChannel();
    const guild = {
      id: 'g1',
      members: { fetch: vi.fn().mockResolvedValue(mockMember) },
      channels: { fetch: vi.fn().mockResolvedValue(channel) },
    };

    const interaction = {
      customId: 'cap:answer:u1',
      isButton: () => false,
      isStringSelectMenu: () => true,
      user: { id: 'u1' },
      guildId: 'g1',
      guild,
      values: ['TTTTT'],
      deferUpdate: vi.fn().mockResolvedValue(undefined),
      editReply: vi.fn().mockResolvedValue(undefined),
    } as unknown as Interaction;

    await handleCaptchaInteraction(interaction, {} as Client);

    expect(deleteSession).toHaveBeenCalledWith('g1:u1');
    expect(mockMember.roles.add).toHaveBeenCalledWith('role123');
    expect(writeAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'MEMBER_AUTOROLE' }),
    );
  });

  it('kicks member and logs MEMBER_KICK when attempts reach 0', async () => {
    const { getSession, deleteSession } = await import('../../../src/modules/captcha/store.js');
    (getSession as any).mockReturnValue({
      code: 'TTTTT', attempts: 1, channelId: 'ch1', channelMessageId: 'msgId',
    });

    const { handleCaptchaInteraction } = await import('../../../src/modules/captcha/handler.js');
    const { writeAuditLog } = await import('../../../src/modules/logs/audit.js');

    const mockMember = {
      roles: { add: vi.fn() },
      kick: vi.fn().mockResolvedValue(undefined),
    };
    const channel = makeChannel();
    const guild = {
      id: 'g1',
      members: { fetch: vi.fn().mockResolvedValue(mockMember) },
      channels: { fetch: vi.fn().mockResolvedValue(channel) },
    };

    const interaction = {
      customId: 'cap:answer:u1',
      isButton: () => false,
      isStringSelectMenu: () => true,
      user: { id: 'u1' },
      guildId: 'g1',
      guild,
      values: ['WRONG'],
      deferUpdate: vi.fn().mockResolvedValue(undefined),
      editReply: vi.fn().mockResolvedValue(undefined),
    } as unknown as Interaction;

    await handleCaptchaInteraction(interaction, {} as Client);

    expect(mockMember.kick).toHaveBeenCalled();
    expect(deleteSession).toHaveBeenCalledWith('g1:u1');
    expect(writeAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'MEMBER_KICK' }),
    );
  });

  it('generates new captcha and updates session when wrong but attempts remain', async () => {
    const { getSession, updateSession } = await import('../../../src/modules/captcha/store.js');
    (getSession as any).mockReturnValue({
      code: 'TTTTT', attempts: 2, channelId: 'ch1', channelMessageId: 'msgId',
    });

    const { handleCaptchaInteraction } = await import('../../../src/modules/captcha/handler.js');

    const mockMember = { roles: { add: vi.fn() }, kick: vi.fn() };
    const guild = {
      id: 'g1',
      members: { cache: { get: vi.fn().mockReturnValue(mockMember) } },
      channels: { fetch: vi.fn() },
    };

    const interaction = {
      customId: 'cap:answer:u1',
      isButton: () => false,
      isStringSelectMenu: () => true,
      user: { id: 'u1' },
      guildId: 'g1',
      guild,
      values: ['WRONG'],
      deferUpdate: vi.fn().mockResolvedValue(undefined),
      editReply: vi.fn().mockResolvedValue(undefined),
    } as unknown as Interaction;

    await handleCaptchaInteraction(interaction, {} as Client);

    expect(updateSession).toHaveBeenCalledWith('g1:u1', expect.objectContaining({ attempts: 1 }));
    expect(mockMember.kick).not.toHaveBeenCalled();
    expect((interaction as any).editReply).toHaveBeenCalledWith(
      expect.objectContaining({ files: expect.any(Array) }),
    );
  });

  it('onSessionExpire callback kicks member and writes MEMBER_KICK log', async () => {
    const { createSession, getSession } = await import('../../../src/modules/captcha/store.js');
    (getSession as any).mockReturnValue(null);
    const { writeAuditLog } = await import('../../../src/modules/logs/audit.js');
    const { handleCaptchaInteraction } = await import('../../../src/modules/captcha/handler.js');

    const mockMember = {
      roles: { add: vi.fn() },
      kick: vi.fn().mockResolvedValue(undefined),
    };
    const channel = makeChannel();
    const guild = {
      id: 'g1',
      name: 'TestGuild',
      members: { fetch: vi.fn().mockResolvedValue(mockMember) },
      channels: { fetch: vi.fn().mockResolvedValue(channel) },
    };

    const mockClient = {
      guilds: { cache: { get: vi.fn().mockReturnValue(guild) } },
    };

    let capturedOnExpire: (() => void) | undefined;
    (createSession as any).mockImplementation(
      (_key: string, _data: any, onExpire: () => void) => {
        capturedOnExpire = onExpire;
      },
    );

    const interaction = {
      customId: 'cap:verify:u1',
      isButton: () => true,
      isStringSelectMenu: () => false,
      user: { id: 'u1' },
      guildId: 'g1',
      guild,
      message: { id: 'msgId' },
      channelId: 'ch1',
      client: mockClient,
      deferReply: vi.fn().mockResolvedValue(undefined),
      editReply: vi.fn().mockResolvedValue(undefined),
    } as unknown as Interaction;

    await handleCaptchaInteraction(interaction, {} as Client);

    expect(capturedOnExpire).toBeDefined();
    await capturedOnExpire!();

    expect(mockMember.kick).toHaveBeenCalled();
    expect(writeAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'MEMBER_KICK' }),
    );
  });
});
