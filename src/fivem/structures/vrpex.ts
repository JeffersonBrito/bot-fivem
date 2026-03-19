// src/fivem/structures/vrpex.ts
// Schema esperado:
//   vrp_user_ids(user_id INT, identifier VARCHAR)  — ex: "discord:123", "steam:110000..."
//   vrp_users(id INT, whitelisted TINYINT(1), banned TINYINT(1))
//   vrp_chars(id INT, user_id INT)
import type { Pool } from 'mysql2/promise';
import type { RowDataPacket } from 'mysql2';
import type { FiveMStructure } from '../types.js';

export class VrpexStructure implements FiveMStructure {
  constructor(private readonly pool: Pool) {}

  async checkWhitelist(discordId: string): Promise<boolean> {
    const [rows] = await this.pool.execute<(RowDataPacket & { whitelisted: number })[]>(
      `SELECT u.whitelisted
       FROM vrp_users u
       INNER JOIN vrp_user_ids uid ON uid.user_id = u.id
       WHERE uid.identifier = ? LIMIT 1`,
      [`discord:${discordId}`],
    );
    return rows.length > 0 && rows[0].whitelisted === 1;
  }

  async setWhitelistByHex(hexId: string, value: boolean): Promise<void> {
    await this.pool.execute(
      `UPDATE vrp_users u
       INNER JOIN vrp_user_ids uid ON uid.user_id = u.id
       SET u.whitelisted = ?
       WHERE uid.identifier = ?`,
      [value ? 1 : 0, hexId],
    );
  }

  async setWhitelistByDiscord(discordId: string, value: boolean): Promise<void> {
    await this.pool.execute(
      `UPDATE vrp_users u
       INNER JOIN vrp_user_ids uid ON uid.user_id = u.id
       SET u.whitelisted = ?
       WHERE uid.identifier = ?`,
      [value ? 1 : 0, `discord:${discordId}`],
    );
  }

  async isBanned(discordId: string): Promise<boolean> {
    const [rows] = await this.pool.execute<(RowDataPacket & { banned: number })[]>(
      `SELECT u.banned
       FROM vrp_users u
       INNER JOIN vrp_user_ids uid ON uid.user_id = u.id
       WHERE uid.identifier = ? LIMIT 1`,
      [`discord:${discordId}`],
    );
    return rows.length > 0 && rows[0].banned === 1;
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
