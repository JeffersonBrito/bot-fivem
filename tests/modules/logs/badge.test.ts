// tests/modules/logs/badge.test.ts
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { GuildMember, Client } from 'discord.js';

// ─── Mocks ─────────────────────────────────────────────────────────────────────
vi.mock('../../../src/db/prisma.js', () => ({
  prisma: {
    roleConfig: {
      findMany: vi.fn(),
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

// ─── Helpers ───────────────────────────────────────────────────────────────────
function makeRoleCollection(roleIds: string[]) {
  const map = new Map(roleIds.map((id) => [id, { id }]));
  return { cache: { has: (id: string) => map.has(id) } };
}

function makeMember(guildId: string, userId: string, roleIds: string[]): GuildMember {
  return {
    guild: { id: guildId },
    id: userId,
    user: { tag: 'TestUser#0001', id: userId },
    roles: makeRoleCollection(roleIds),
  } as unknown as GuildMember;
}

const mockClient = {} as Client;

// ─── Tests ─────────────────────────────────────────────────────────────────────
describe('handleBadgeUpdate', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it('does nothing when no badge roles are configured', async () => {
    const { prisma } = await import('../../../src/db/prisma.js');
    (prisma.roleConfig.findMany as any).mockResolvedValue([]);

    const { handleBadgeUpdate } = await import('../../../src/modules/logs/badge.js');
    const before = makeMember('g1', 'u1', ['role-a']);
    const after = makeMember('g1', 'u1', ['role-a', 'role-b']);

    await handleBadgeUpdate(before, after, mockClient);

    const { sendSegmentedLog } = await import('../../../src/modules/logs/audit.js');
    expect(sendSegmentedLog).not.toHaveBeenCalled();
  });

  it('logs embed when badge role is added', async () => {
    const { prisma } = await import('../../../src/db/prisma.js');
    (prisma.roleConfig.findMany as any).mockResolvedValue([
      { key: 'badge:role:role-b', roleId: 'role-b' },
    ]);

    const { handleBadgeUpdate } = await import('../../../src/modules/logs/badge.js');
    const before = makeMember('g1', 'u1', []);
    const after = makeMember('g1', 'u1', ['role-b']);

    await handleBadgeUpdate(before, after, mockClient);

    const { sendSegmentedLog, writeAuditLog } = await import('../../../src/modules/logs/audit.js');
    expect(sendSegmentedLog).toHaveBeenCalledWith(
      mockClient, 'g1', 'log-badge', expect.anything(),
    );
    expect(writeAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'BADGE_ROLE_ADDED' }),
    );
  });

  it('logs embed when badge role is removed', async () => {
    const { prisma } = await import('../../../src/db/prisma.js');
    (prisma.roleConfig.findMany as any).mockResolvedValue([
      { key: 'badge:role:role-b', roleId: 'role-b' },
    ]);

    const { handleBadgeUpdate } = await import('../../../src/modules/logs/badge.js');
    const before = makeMember('g1', 'u1', ['role-b']);
    const after = makeMember('g1', 'u1', []);

    await handleBadgeUpdate(before, after, mockClient);

    const { writeAuditLog } = await import('../../../src/modules/logs/audit.js');
    expect(writeAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'BADGE_ROLE_REMOVED' }),
    );
  });

  it('ignores role changes that are not badge roles', async () => {
    const { prisma } = await import('../../../src/db/prisma.js');
    (prisma.roleConfig.findMany as any).mockResolvedValue([
      { key: 'badge:role:badge-role', roleId: 'badge-role' },
    ]);

    const { handleBadgeUpdate } = await import('../../../src/modules/logs/badge.js');
    // role-x changed but it's not a badge role
    const before = makeMember('g1', 'u1', []);
    const after = makeMember('g1', 'u1', ['role-x']);

    await handleBadgeUpdate(before, after, mockClient);

    const { sendSegmentedLog } = await import('../../../src/modules/logs/audit.js');
    expect(sendSegmentedLog).not.toHaveBeenCalled();
  });
});
