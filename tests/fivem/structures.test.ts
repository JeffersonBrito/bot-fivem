// tests/fivem/structures.test.ts
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { Pool } from 'mysql2/promise';

// ─── Helper ────────────────────────────────────────────────────────────────────
function makePool(rows: Record<string, unknown>[]): Pool {
  return {
    execute: vi.fn().mockResolvedValue([rows, []]),
  } as unknown as Pool;
}

// ─── vrpex ─────────────────────────────────────────────────────────────────────
describe('VrpexStructure', () => {
  let pool: Pool;

  beforeEach(() => {
    pool = makePool([]);
  });

  it('checkWhitelist returns true when whitelisted=1', async () => {
    pool = makePool([{ whitelisted: 1 }]);
    const { VrpexStructure } = await import('../../src/fivem/structures/vrpex.js');
    const s = new VrpexStructure(pool);
    expect(await s.checkWhitelist('123456789')).toBe(true);
  });

  it('checkWhitelist returns false when whitelisted=0', async () => {
    pool = makePool([{ whitelisted: 0 }]);
    const { VrpexStructure } = await import('../../src/fivem/structures/vrpex.js');
    const s = new VrpexStructure(pool);
    expect(await s.checkWhitelist('123456789')).toBe(false);
  });

  it('checkWhitelist returns false when user not found', async () => {
    pool = makePool([]);
    const { VrpexStructure } = await import('../../src/fivem/structures/vrpex.js');
    const s = new VrpexStructure(pool);
    expect(await s.checkWhitelist('999')).toBe(false);
  });

  it('setWhitelistByHex calls execute with correct params', async () => {
    const { VrpexStructure } = await import('../../src/fivem/structures/vrpex.js');
    const s = new VrpexStructure(pool);
    await s.setWhitelistByHex('steam:110000012345678', true);
    expect(pool.execute).toHaveBeenCalledWith(
      expect.stringContaining('UPDATE'),
      [1, 'steam:110000012345678'],
    );
  });

  it('setWhitelistByDiscord calls execute with discord: prefix', async () => {
    const { VrpexStructure } = await import('../../src/fivem/structures/vrpex.js');
    const s = new VrpexStructure(pool);
    await s.setWhitelistByDiscord('123456789', false);
    expect(pool.execute).toHaveBeenCalledWith(
      expect.stringContaining('UPDATE'),
      [0, 'discord:123456789'],
    );
  });

  it('isBanned returns true when banned=1', async () => {
    pool = makePool([{ banned: 1 }]);
    const { VrpexStructure } = await import('../../src/fivem/structures/vrpex.js');
    const s = new VrpexStructure(pool);
    expect(await s.isBanned('123456789')).toBe(true);
  });

  it('isBanned returns false when banned=0', async () => {
    pool = makePool([{ banned: 0 }]);
    const { VrpexStructure } = await import('../../src/fivem/structures/vrpex.js');
    const s = new VrpexStructure(pool);
    expect(await s.isBanned('123456789')).toBe(false);
  });

  it('isBanned returns false when user not found', async () => {
    pool = makePool([]);
    const { VrpexStructure } = await import('../../src/fivem/structures/vrpex.js');
    const s = new VrpexStructure(pool);
    expect(await s.isBanned('999')).toBe(false);
  });

  it('getPlayerInfo returns null when not found', async () => {
    const { VrpexStructure } = await import('../../src/fivem/structures/vrpex.js');
    const s = new VrpexStructure(pool);
    expect(await s.getPlayerInfo('123456789')).toBeNull();
  });

  it('getPlayerInfo returns hexId and charCount', async () => {
    pool = makePool([{ hexId: 'steam:110000012345678', charCount: 3 }]);
    const { VrpexStructure } = await import('../../src/fivem/structures/vrpex.js');
    const s = new VrpexStructure(pool);
    const info = await s.getPlayerInfo('123456789');
    expect(info).toEqual({ hexId: 'steam:110000012345678', charCount: 3 });
  });
});

// ─── vrpexmulti ────────────────────────────────────────────────────────────────
describe('VrpexMultiStructure', () => {
  it('checkWhitelist reads correct wlColumn (whitelisted)', async () => {
    const pool = makePool([{ whitelisted: 1 }]);
    const { VrpexMultiStructure } = await import('../../src/fivem/structures/vrpexmulti.js');
    const s = new VrpexMultiStructure(pool, 'whitelisted');
    expect(await s.checkWhitelist('123')).toBe(true);
  });

  it('checkWhitelist reads correct wlColumn (whitelist)', async () => {
    const pool = makePool([{ whitelist: 1 }]);
    const { VrpexMultiStructure } = await import('../../src/fivem/structures/vrpexmulti.js');
    const s = new VrpexMultiStructure(pool, 'whitelist');
    expect(await s.checkWhitelist('123')).toBe(true);
  });

  it('setWhitelistByHex updates correct column', async () => {
    const pool = makePool([]);
    const { VrpexMultiStructure } = await import('../../src/fivem/structures/vrpexmulti.js');
    const s = new VrpexMultiStructure(pool, 'whitelisted');
    await s.setWhitelistByHex('steam:abc', true);
    expect(pool.execute).toHaveBeenCalledWith(
      expect.stringContaining('whitelisted'),
      [1, 'steam:abc'],
    );
  });

  it('checkWhitelist returns false when value is 0', async () => {
    const pool = makePool([{ whitelisted: 0 }]);
    const { VrpexMultiStructure } = await import('../../src/fivem/structures/vrpexmulti.js');
    const s = new VrpexMultiStructure(pool, 'whitelisted');
    expect(await s.checkWhitelist('123')).toBe(false);
  });

  it('checkWhitelist returns false when user not found', async () => {
    const pool = makePool([]);
    const { VrpexMultiStructure } = await import('../../src/fivem/structures/vrpexmulti.js');
    const s = new VrpexMultiStructure(pool, 'whitelisted');
    expect(await s.checkWhitelist('999')).toBe(false);
  });

  it('setWhitelistByDiscord uses discord: prefix', async () => {
    const pool = makePool([]);
    const { VrpexMultiStructure } = await import('../../src/fivem/structures/vrpexmulti.js');
    const s = new VrpexMultiStructure(pool, 'whitelisted');
    await s.setWhitelistByDiscord('456', false);
    expect(pool.execute).toHaveBeenCalledWith(
      expect.stringContaining('id_users'),
      [0, 'discord:456'],
    );
  });

  it('isBanned returns true when banned=1', async () => {
    const pool = makePool([{ banned: 1 }]);
    const { VrpexMultiStructure } = await import('../../src/fivem/structures/vrpexmulti.js');
    const s = new VrpexMultiStructure(pool, 'whitelisted');
    expect(await s.isBanned('123')).toBe(true);
  });

  it('isBanned returns false when banned=0', async () => {
    const pool = makePool([{ banned: 0 }]);
    const { VrpexMultiStructure } = await import('../../src/fivem/structures/vrpexmulti.js');
    const s = new VrpexMultiStructure(pool, 'whitelisted');
    expect(await s.isBanned('123')).toBe(false);
  });

  it('getPlayerInfo returns null when user not found', async () => {
    const pool = makePool([]);
    const { VrpexMultiStructure } = await import('../../src/fivem/structures/vrpexmulti.js');
    const s = new VrpexMultiStructure(pool, 'whitelisted');
    expect(await s.getPlayerInfo('123')).toBeNull();
  });
});

// ─── crv4 ──────────────────────────────────────────────────────────────────────
describe('Crv4Structure', () => {
  it('checkWhitelist uses vrp_infos.whitelist', async () => {
    const pool = makePool([{ whitelist: 1 }]);
    const { Crv4Structure } = await import('../../src/fivem/structures/crv4.js');
    const s = new Crv4Structure(pool);
    expect(await s.checkWhitelist('123')).toBe(true);
  });

  it('checkWhitelist returns false when whitelist=0', async () => {
    const pool = makePool([{ whitelist: 0 }]);
    const { Crv4Structure } = await import('../../src/fivem/structures/crv4.js');
    const s = new Crv4Structure(pool);
    expect(await s.checkWhitelist('123')).toBe(false);
  });

  it('checkWhitelist returns false when not found', async () => {
    const pool = makePool([]);
    const { Crv4Structure } = await import('../../src/fivem/structures/crv4.js');
    const s = new Crv4Structure(pool);
    expect(await s.checkWhitelist('999')).toBe(false);
  });

  it('setWhitelistByHex updates vrp_infos', async () => {
    const pool = makePool([]);
    const { Crv4Structure } = await import('../../src/fivem/structures/crv4.js');
    const s = new Crv4Structure(pool);
    await s.setWhitelistByHex('steam:abc', true);
    expect(pool.execute).toHaveBeenCalledWith(
      expect.stringContaining('vrp_infos'),
      [1, 'steam:abc'],
    );
  });

  it('isBanned returns false (crv4 has no ban table)', async () => {
    const pool = makePool([]);
    const { Crv4Structure } = await import('../../src/fivem/structures/crv4.js');
    const s = new Crv4Structure(pool);
    expect(await s.isBanned('123')).toBe(false);
  });
});

// ─── monkeyportal ──────────────────────────────────────────────────────────────
describe('MonkeyPortalStructure', () => {
  it('checkWhitelist identical to crv4 logic (whitelist=1)', async () => {
    const pool = makePool([{ whitelist: 1 }]);
    const { MonkeyPortalStructure } = await import('../../src/fivem/structures/monkeyportal.js');
    const s = new MonkeyPortalStructure(pool);
    expect(await s.checkWhitelist('123')).toBe(true);
  });

  it('checkWhitelist returns false when whitelist=0', async () => {
    const pool = makePool([{ whitelist: 0 }]);
    const { MonkeyPortalStructure } = await import('../../src/fivem/structures/monkeyportal.js');
    const s = new MonkeyPortalStructure(pool);
    expect(await s.checkWhitelist('123')).toBe(false);
  });
});
