// tests/modules/logs/boost.test.ts
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { GuildMember, Client } from 'discord.js';

vi.mock('../../../src/db/prisma.js', () => ({
  prisma: {
    boostLog: {
      create: vi.fn().mockResolvedValue({}),
      findFirst: vi.fn(),
    },
  },
}));

vi.mock('../../../src/modules/logs/audit.js', () => ({
  sendSegmentedLog: vi.fn().mockResolvedValue(undefined),
  writeAuditLog: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('discord.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('discord.js')>();
  return {
    ...actual,
    EmbedBuilder: class {
      setColor() { return this; }
      setTitle() { return this; }
      setDescription() { return this; }
      setTimestamp() { return this; }
      addFields() { return this; }
      setFooter() { return this; }
    },
  };
});

function makeMember(guildId: string, userId: string, premiumSince: number | null): GuildMember {
  return {
    guild: { id: guildId },
    id: userId,
    user: { tag: 'TestUser#0001', id: userId },
    premiumSinceTimestamp: premiumSince,
  } as unknown as GuildMember;
}

const mockClient = {} as Client;

describe('handleBoostUpdate', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it('does nothing when premiumSinceTimestamp does not change', async () => {
    const { handleBoostUpdate } = await import('../../../src/modules/logs/boost.js');
    const before = makeMember('g1', 'u1', null);
    const after = makeMember('g1', 'u1', null);

    await handleBoostUpdate(before, after, mockClient);

    const { sendSegmentedLog } = await import('../../../src/modules/logs/audit.js');
    expect(sendSegmentedLog).not.toHaveBeenCalled();
  });

  it('creates BoostLog START and logs embed when boost starts', async () => {
    const { handleBoostUpdate } = await import('../../../src/modules/logs/boost.js');
    const { prisma } = await import('../../../src/db/prisma.js');
    const before = makeMember('g1', 'u1', null);
    const after = makeMember('g1', 'u1', Date.now());

    await handleBoostUpdate(before, after, mockClient);

    expect(prisma.boostLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: 'START', guildId: 'g1', userId: 'u1' }),
      }),
    );
    const { sendSegmentedLog } = await import('../../../src/modules/logs/audit.js');
    expect(sendSegmentedLog).toHaveBeenCalledWith(
      mockClient, 'g1', 'log-boost', expect.anything(),
    );
  });

  it('creates BoostLog END and logs embed with duration when boost ends', async () => {
    const boostedSince = new Date(Date.now() - 1000 * 60 * 60 * 24 * 5); // 5 days ago
    const { prisma } = await import('../../../src/db/prisma.js');
    (prisma.boostLog.findFirst as any).mockResolvedValue({
      boostedSince,
    });

    const { handleBoostUpdate } = await import('../../../src/modules/logs/boost.js');
    const before = makeMember('g1', 'u1', boostedSince.getTime());
    const after = makeMember('g1', 'u1', null);

    await handleBoostUpdate(before, after, mockClient);

    expect(prisma.boostLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: 'END', guildId: 'g1', userId: 'u1' }),
      }),
    );
    const { sendSegmentedLog } = await import('../../../src/modules/logs/audit.js');
    expect(sendSegmentedLog).toHaveBeenCalledWith(
      mockClient, 'g1', 'log-boost', expect.anything(),
    );
  });

  it('still logs END embed even when no START BoostLog found', async () => {
    const { prisma } = await import('../../../src/db/prisma.js');
    (prisma.boostLog.findFirst as any).mockResolvedValue(null);

    const { handleBoostUpdate } = await import('../../../src/modules/logs/boost.js');
    const before = makeMember('g1', 'u1', Date.now() - 1000);
    const after = makeMember('g1', 'u1', null);

    await handleBoostUpdate(before, after, mockClient);

    const { sendSegmentedLog } = await import('../../../src/modules/logs/audit.js');
    expect(sendSegmentedLog).toHaveBeenCalled();
  });
});
