// tests/fivem/FiveMDB.test.ts
import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockPool = { execute: vi.fn(), end: vi.fn().mockResolvedValue(undefined) };

vi.mock('mysql2/promise', () => ({
  createPool: vi.fn(() => mockPool),
}));

vi.mock('../../src/utils/crypto.js', () => ({
  decrypt: vi.fn(() => 'decrypted-password'),
}));

vi.mock('../../src/config/env.js', () => ({
  env: { ENCRYPTION_KEY: Buffer.alloc(32) },
}));

const baseSettings = {
  id: 'guild-1',
  fivemDbStructure: 'vrpex',
  fivemDbHost: 'localhost',
  fivemDbPort: 3306,
  fivemDbUser: 'root',
  fivemDbPassEnc: 'encrypted-pass',
  fivemDbName: 'fivem',
  fivemCfxCode: null,
} as any;

describe('FiveMDB', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it('getFiveMPool creates pool with decrypted credentials', async () => {
    const { getFiveMPool } = await import('../../src/fivem/FiveMDB.js');
    const { createPool } = await import('mysql2/promise') as any;
    await getFiveMPool(baseSettings);
    expect(createPool).toHaveBeenCalledWith(
      expect.objectContaining({ host: 'localhost', database: 'fivem' }),
    );
  });

  it('getFiveMPool returns same pool on second call (no duplicate)', async () => {
    const { getFiveMPool } = await import('../../src/fivem/FiveMDB.js');
    const { createPool } = await import('mysql2/promise') as any;
    await getFiveMPool(baseSettings);
    await getFiveMPool(baseSettings);
    expect(createPool).toHaveBeenCalledTimes(1);
  });

  it('clearFiveMPool ends the pool and removes it', async () => {
    const { getFiveMPool, clearFiveMPool } = await import('../../src/fivem/FiveMDB.js');
    await getFiveMPool(baseSettings);
    clearFiveMPool('guild-1');
    expect(mockPool.end).toHaveBeenCalled();
  });

  it('getFiveMStructure returns a FiveMStructure for vrpex', async () => {
    const { getFiveMStructure } = await import('../../src/fivem/FiveMDB.js');
    const structure = await getFiveMStructure(baseSettings);
    expect(typeof structure.checkWhitelist).toBe('function');
    expect(typeof structure.setWhitelistByHex).toBe('function');
  });

  it('getFiveMStructure throws for unknown structure', async () => {
    const { getFiveMStructure } = await import('../../src/fivem/FiveMDB.js');
    const bad = { ...baseSettings, fivemDbStructure: 'unknown-framework' };
    await expect(getFiveMStructure(bad)).rejects.toThrow('Unknown FiveM structure');
  });

  it('createStructure supports all known structure codes', async () => {
    const { createStructure } = await import('../../src/fivem/FiveMDB.js');
    const codes = [
      'vrpex', 'vrpexmulti', 'crv4', 'monkeyportal',
    ];
    for (const code of codes) {
      expect(() => createStructure(code, mockPool as any)).not.toThrow();
    }
  });
});
