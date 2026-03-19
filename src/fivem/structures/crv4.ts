// src/fivem/structures/crv4.ts
// Schema: vrp_user_ids(user_id, identifier) + vrp_infos(user_id, whitelist TINYINT)
import type { Pool } from 'mysql2/promise';
import type { RowDataPacket } from 'mysql2';
import type { FiveMStructure } from '../types.js';

export class Crv4Structure implements FiveMStructure {
  constructor(private readonly pool: Pool) {}

  async checkWhitelist(discordId: string): Promise<boolean> {
    const [rows] = await this.pool.execute<(RowDataPacket & { whitelist: number })[]>(
      `SELECT i.whitelist
       FROM vrp_infos i
       INNER JOIN vrp_user_ids uid ON uid.user_id = i.user_id
       WHERE uid.identifier = ? LIMIT 1`,
      [`discord:${discordId}`],
    );
    return rows.length > 0 && rows[0].whitelist === 1;
  }

  async setWhitelistByHex(hexId: string, value: boolean): Promise<void> {
    await this.pool.execute(
      `UPDATE vrp_infos i
       INNER JOIN vrp_user_ids uid ON uid.user_id = i.user_id
       SET i.whitelist = ?
       WHERE uid.identifier = ?`,
      [value ? 1 : 0, hexId],
    );
  }

  async setWhitelistByDiscord(discordId: string, value: boolean): Promise<void> {
    await this.pool.execute(
      `UPDATE vrp_infos i
       INNER JOIN vrp_user_ids uid ON uid.user_id = i.user_id
       SET i.whitelist = ?
       WHERE uid.identifier = ?`,
      [value ? 1 : 0, `discord:${discordId}`],
    );
  }

  async isBanned(discordId: string): Promise<boolean> {
    // crv4 armazena bans externamente — retorna false por padrão
    return false;
  }

  async getPlayerInfo(discordId: string): Promise<{ hexId: string; charCount: number } | null> {
    const [rows] = await this.pool.execute<(RowDataPacket & { hexId: string; charCount: number })[]>(
      `SELECT steam.identifier AS hexId, COUNT(c.id) AS charCount
       FROM vrp_user_ids uid
       INNER JOIN vrp_user_ids steam
         ON steam.user_id = uid.user_id AND steam.identifier LIKE 'steam:%'
       LEFT JOIN vrp_chars c ON c.user_id = uid.user_id
       WHERE uid.identifier = ?
       GROUP BY steam.identifier
       LIMIT 1`,
      [`discord:${discordId}`],
    );
    if (rows.length === 0) return null;
    return { hexId: rows[0].hexId, charCount: Number(rows[0].charCount) };
  }
}
