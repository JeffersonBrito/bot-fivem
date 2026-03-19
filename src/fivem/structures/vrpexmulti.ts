// src/fivem/structures/vrpexmulti.ts
// Schema esperado:
//   id_users(user_id INT, identifier VARCHAR, <wlColumn> TINYINT(1), banned TINYINT(1))
//   id_chars(id INT, user_id INT)  — pode não existir em todas as versões
import type { Pool } from 'mysql2/promise';
import type { RowDataPacket } from 'mysql2';
import type { FiveMStructure } from '../types.js';

export class VrpexMultiStructure implements FiveMStructure {
  constructor(
    private readonly pool: Pool,
    private readonly wlColumn: 'whitelisted' | 'whitelist' = 'whitelisted',
  ) {}

  async checkWhitelist(discordId: string): Promise<boolean> {
    const col = this.wlColumn;
    const [rows] = await this.pool.execute<(RowDataPacket & Record<string, number>)[]>(
      `SELECT ${col} FROM id_users WHERE identifier = ? LIMIT 1`,
      [`discord:${discordId}`],
    );
    return rows.length > 0 && rows[0][col] === 1;
  }

  async setWhitelistByHex(hexId: string, value: boolean): Promise<void> {
    await this.pool.execute(
      `UPDATE id_users SET ${this.wlColumn} = ? WHERE identifier = ?`,
      [value ? 1 : 0, hexId],
    );
  }

  async setWhitelistByDiscord(discordId: string, value: boolean): Promise<void> {
    await this.pool.execute(
      `UPDATE id_users SET ${this.wlColumn} = ? WHERE identifier = ?`,
      [value ? 1 : 0, `discord:${discordId}`],
    );
  }

  async isBanned(discordId: string): Promise<boolean> {
    const [rows] = await this.pool.execute<(RowDataPacket & { banned: number })[]>(
      `SELECT banned FROM id_users WHERE identifier = ? LIMIT 1`,
      [`discord:${discordId}`],
    );
    return rows.length > 0 && rows[0].banned === 1;
  }

  async getPlayerInfo(discordId: string): Promise<{ hexId: string; charCount: number } | null> {
    // Busca o user_id pelo discord identifier, então pega o steam identifier
    const [userRows] = await this.pool.execute<(RowDataPacket & { user_id: number })[]>(
      `SELECT user_id FROM id_users WHERE identifier = ? LIMIT 1`,
      [`discord:${discordId}`],
    );
    if (userRows.length === 0) return null;
    const userId = userRows[0].user_id;

    const [steamRows] = await this.pool.execute<(RowDataPacket & { identifier: string })[]>(
      `SELECT identifier FROM id_users WHERE user_id = ? AND identifier LIKE 'steam:%' LIMIT 1`,
      [userId],
    );
    if (steamRows.length === 0) return null;

    const charRows = await this.pool
      .execute<(RowDataPacket & { charCount: number })[]>(
        `SELECT COUNT(*) AS charCount FROM id_chars WHERE user_id = ?`,
        [userId],
      )
      .then(([r]) => r)
      .catch((): (RowDataPacket & { charCount: number })[] => []);

    return {
      hexId: steamRows[0].identifier,
      charCount: Number(charRows[0]?.charCount ?? 0),
    };
  }
}
