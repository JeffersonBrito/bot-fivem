// src/fivem/structures/monkeyportal.ts
// Mesma lógica que crv4 — usa vrp_infos com coluna whitelist
import type { Pool } from 'mysql2/promise';
import { Crv4Structure } from './crv4.js';
import type { FiveMStructure } from '../types.js';

export class MonkeyPortalStructure extends Crv4Structure implements FiveMStructure {
  constructor(pool: Pool) {
    super(pool);
  }
}
