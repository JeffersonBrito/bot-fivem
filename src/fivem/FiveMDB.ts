// src/fivem/FiveMDB.ts
import { createPool, type Pool } from 'mysql2/promise';
import { decrypt } from '../utils/crypto.js';
import { env } from '../config/env.js';
import type { GuildSettings } from '@prisma/client';
import type { FiveMStructure } from './types.js';
import { VrpexStructure } from './structures/vrpex.js';
import { VrpexMultiStructure } from './structures/vrpexmulti.js';
import { Crv4Structure } from './structures/crv4.js';
import { MonkeyPortalStructure } from './structures/monkeyportal.js';

const pools = new Map<string, Pool>();

export async function getFiveMPool(settings: GuildSettings): Promise<Pool> {
  const existing = pools.get(settings.id);
  if (existing) return existing;

  const password = decrypt(settings.fivemDbPassEnc!, env.ENCRYPTION_KEY);
  const pool = createPool({
    host: settings.fivemDbHost!,
    port: settings.fivemDbPort ?? 3306,
    user: settings.fivemDbUser!,
    password,
    database: settings.fivemDbName!,
    waitForConnections: true,
    connectionLimit: 5,
    enableKeepAlive: true,
    keepAliveInitialDelay: 10000,
  });
  pools.set(settings.id, pool);
  return pool;
}

export function clearFiveMPool(guildId: string): void {
  const pool = pools.get(guildId);
  if (pool) {
    pool.end().catch(() => null);
    pools.delete(guildId);
  }
}

export function createStructure(structureCode: string, pool: Pool): FiveMStructure {
  switch (structureCode) {
    case 'vrpex':        return new VrpexStructure(pool);
    case 'vrpexmulti':   return new VrpexMultiStructure(pool, 'whitelisted');
    case 'crv4':         return new Crv4Structure(pool);
    case 'monkeyportal': return new MonkeyPortalStructure(pool);
    default:
      throw new Error(`Unknown FiveM structure: ${structureCode}`);
  }
}

export async function getFiveMStructure(settings: GuildSettings): Promise<FiveMStructure> {
  const pool = await getFiveMPool(settings);
  return createStructure(settings.fivemDbStructure!, pool);
}
