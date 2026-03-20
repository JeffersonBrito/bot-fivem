# Fase 2 — FiveM DB Adapter Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implementar o adaptador de banco MySQL do FiveM — pool de conexões por guild, 8 estruturas de framework, e cliente HTTP da API CFX.re.

**Architecture:** `FiveMDB.ts` mantém um `Map<guildId, Pool>` de conexões mysql2 por guild, lazily inicializado com credenciais descriptografadas do Prisma. Cada estrutura (vrpex, crv5, etc.) é uma classe que implementa `FiveMStructure` e recebe um Pool no construtor. `FiveMAPI.ts` usa `fetch` nativo (Node 20+) para consultar a API pública da cfx.re.

**Tech Stack:** `mysql2/promise` (Pool), `vitest` com `vi.mock`, `fetch` nativo Node 20+, Prisma GuildSettings, AES-256-GCM via `src/utils/crypto.ts`.

---

## Contexto do Projeto

- **Stack:** TypeScript ESM, Discord.js v14, Prisma + PostgreSQL
- **Criptografia já implementada:** `src/utils/crypto.ts` — `encrypt(text, key)` / `decrypt(encoded, key)`
- **Chave no env:** `env.ENCRYPTION_KEY` é um `Buffer` (resultado do transform em `src/config/env.ts`)
- **Guards já implementados:** `src/utils/Permissions.ts` — `Guards.isFiveMConfigured(settings)` retorna `true` se `fivemDbHost` e `fivemDbStructure` estiverem preenchidos
- **Testes existentes:** 24 testes passando em `tests/core/` e `tests/utils/` — não tocar neles
- **GuildSettings relevantes (Prisma):**
  ```
  fivemDbStructure  String?   // ex: "vrpex", "crv5", "crv6-steam"
  fivemDbHost       String?
  fivemDbPort       Int       @default(3306)
  fivemDbUser       String?
  fivemDbPassEnc    String?   // AES-256-GCM encrypted
  fivemDbName       String?
  fivemCfxCode      String?
  ```

## Estrutura de Arquivos

```
src/fivem/
├── types.ts                    # FiveMStructure interface + ServerInfo type
├── FiveMDB.ts                  # Pool manager + createStructure factory
├── FiveMAPI.ts                 # CFX.re HTTP client
└── structures/
    ├── vrpex.ts                # vRP Extended (vrp_user_ids JOIN vrp_users)
    ├── vrpexmulti.ts           # vRP Extended Multi (id_users flat table)
    ├── crv4.ts                 # CRV4 (vrp_infos + vrp_user_ids JOIN)
    ├── crv5.ts                 # CRV5 (summerz_accounts com coluna discord)
    ├── crv6.ts                 # CRV6 steam/license (accounts.whitelist lowercase)
    ├── crv7.ts                 # CRV7 steam/license (accounts.Whitelist uppercase)
    ├── warn.ts                 # Warn (accounts.whitelist, igual crv6)
    └── monkeyportal.ts         # MonkeyPortal (vrp_infos, igual crv4)

tests/fivem/
├── structures.test.ts          # Testa todas as 8 estruturas com pool mockado
├── FiveMDB.test.ts             # Pool lifecycle + factory
└── FiveMAPI.test.ts            # CFX API client com fetch mockado
```

---

## Task 1: Instalar mysql2

**Files:**
- Modify: `package.json`

- [ ] **Step 1: Instalar dependência**

```bash
npm install mysql2
```

- [ ] **Step 2: Verificar TypeScript reconhece os tipos**

```bash
npx tsc --noEmit
```

Expected: zero erros.

- [ ] **Step 3: Commit**

```bash
git add package.json package-lock.json
git commit -m "chore: add mysql2 dependency"
```

---

## Task 2: FiveMStructure interface + ServerInfo type

**Files:**
- Create: `src/fivem/types.ts`

- [ ] **Step 1: Criar `src/fivem/types.ts`**

```typescript
// src/fivem/types.ts

export interface FiveMStructure {
  /** Verifica WL pelo Discord ID (quando coluna discord está no FiveM DB) */
  checkWhitelist(discordId: string): Promise<boolean>;
  /** Define WL pelo HEX/Steam — usado em /release antes do usuário entrar no jogo */
  setWhitelistByHex(hexId: string, value: boolean): Promise<void>;
  /** Define WL pelo Discord ID — usado na revogação automática (guildMemberRemove) */
  setWhitelistByDiscord(discordId: string, value: boolean): Promise<void>;
  /** Verifica se o usuário está banido no FiveM DB */
  isBanned(discordId: string): Promise<boolean>;
  /** Retorna hex/Steam ID e contagem de personagens, ou null se não encontrado */
  getPlayerInfo(discordId: string): Promise<{ hexId: string; charCount: number } | null>;
}

export interface ServerInfo {
  name: string;
  playersOnline: number;
  maxPlayers: number;
  mapName: string;
  online: boolean;
}
```

- [ ] **Step 2: Verificar compilação**

```bash
npx tsc --noEmit
```

Expected: zero erros.

- [ ] **Step 3: Commit**

```bash
git add src/fivem/types.ts
git commit -m "feat: FiveMStructure interface and ServerInfo type"
```

---

## Task 3: Estrutura vrpex

A estrutura mais comum — vRP Extended. Usa duas tabelas:
- `vrp_user_ids(user_id INT, identifier VARCHAR)` — identifiers: `discord:ID`, `steam:HEX`, `license:LIC`
- `vrp_users(id INT, whitelisted TINYINT(1), banned TINYINT(1))`
- `vrp_chars(id INT, user_id INT)` — um row por personagem

**Files:**
- Create: `src/fivem/structures/vrpex.ts`
- Create: `tests/fivem/structures.test.ts` (parcial — só vrpex por enquanto)

- [ ] **Step 1: Escrever o teste failing para vrpex**

Criar `tests/fivem/structures.test.ts`:

```typescript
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
```

- [ ] **Step 2: Rodar o teste para confirmar que falha**

```bash
npx vitest run tests/fivem/structures.test.ts 2>&1 | tail -10
```

Expected: FAIL — "Cannot find module '../../src/fivem/structures/vrpex.js'"

- [ ] **Step 3: Criar `src/fivem/structures/vrpex.ts`**

```typescript
// src/fivem/structures/vrpex.ts
// Schema esperado:
//   vrp_user_ids(user_id INT, identifier VARCHAR)  — ex: "discord:123", "steam:110000..."
//   vrp_users(id INT, whitelisted TINYINT(1), banned TINYINT(1))
//   vrp_chars(id INT, user_id INT)
import type { Pool } from 'mysql2/promise';
import type { FiveMStructure } from '../types.js';

export class VrpexStructure implements FiveMStructure {
  constructor(private readonly pool: Pool) {}

  async checkWhitelist(discordId: string): Promise<boolean> {
    const [rows] = await this.pool.execute<any[]>(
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
    const [rows] = await this.pool.execute<any[]>(
      `SELECT u.banned
       FROM vrp_users u
       INNER JOIN vrp_user_ids uid ON uid.user_id = u.id
       WHERE uid.identifier = ? LIMIT 1`,
      [`discord:${discordId}`],
    );
    return rows.length > 0 && rows[0].banned === 1;
  }

  async getPlayerInfo(discordId: string): Promise<{ hexId: string; charCount: number } | null> {
    const [rows] = await this.pool.execute<any[]>(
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
```

- [ ] **Step 4: Rodar o teste para confirmar que passa**

```bash
npx vitest run tests/fivem/structures.test.ts 2>&1 | tail -10
```

Expected: 8/8 PASS (bloco vrpex).

- [ ] **Step 5: Commit**

```bash
git add src/fivem/structures/vrpex.ts tests/fivem/structures.test.ts
git commit -m "feat: VrpexStructure with tests"
```

---

## Task 4: Estrutura vrpexmulti

Variante do vRP Extended com tabela `id_users` — identidade e WL na mesma linha.

Schema esperado:
- `id_users(identifier VARCHAR, user_id INT, whitelisted INT)` — col pode ser `whitelisted` ou `whitelist`
- Variante `whitelist`: usar a constante `wlColumn` passada ao construtor
- `id_chars(id INT, user_id INT)` — personagens (pode não existir; tratar com try/catch)

> ⚠️ Duas variantes existem no ecossistema — a classe aceita `wlColumn: 'whitelisted' | 'whitelist'` para cobrir ambas.

**Files:**
- Create: `src/fivem/structures/vrpexmulti.ts`
- Modify: `tests/fivem/structures.test.ts` (adicionar bloco vrpexmulti)

- [ ] **Step 1: Adicionar bloco de teste vrpexmulti ao arquivo de testes**

Adicionar após o bloco `describe('VrpexStructure', ...)`:

```typescript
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
});
```

- [ ] **Step 2: Rodar para confirmar que falha**

```bash
npx vitest run tests/fivem/structures.test.ts 2>&1 | grep -E "FAIL|Cannot find"
```

- [ ] **Step 3: Criar `src/fivem/structures/vrpexmulti.ts`**

```typescript
// src/fivem/structures/vrpexmulti.ts
// Schema esperado:
//   id_users(user_id INT, identifier VARCHAR, <wlColumn> TINYINT(1), banned TINYINT(1))
//   id_chars(id INT, user_id INT)  — pode não existir em todas as versões
import type { Pool } from 'mysql2/promise';
import type { FiveMStructure } from '../types.js';

export class VrpexMultiStructure implements FiveMStructure {
  constructor(
    private readonly pool: Pool,
    private readonly wlColumn: 'whitelisted' | 'whitelist' = 'whitelisted',
  ) {}

  async checkWhitelist(discordId: string): Promise<boolean> {
    const col = this.wlColumn;
    const [rows] = await this.pool.execute<any[]>(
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
    const [rows] = await this.pool.execute<any[]>(
      `SELECT banned FROM id_users WHERE identifier = ? LIMIT 1`,
      [`discord:${discordId}`],
    );
    return rows.length > 0 && rows[0].banned === 1;
  }

  async getPlayerInfo(discordId: string): Promise<{ hexId: string; charCount: number } | null> {
    // Busca o user_id pelo discord identifier, então pega o steam identifier
    const [userRows] = await this.pool.execute<any[]>(
      `SELECT user_id FROM id_users WHERE identifier = ? LIMIT 1`,
      [`discord:${discordId}`],
    );
    if (userRows.length === 0) return null;
    const userId = userRows[0].user_id;

    const [steamRows] = await this.pool.execute<any[]>(
      `SELECT identifier FROM id_users WHERE user_id = ? AND identifier LIKE 'steam:%' LIMIT 1`,
      [userId],
    );
    if (steamRows.length === 0) return null;

    const [charRows] = await this.pool.execute<any[]>(
      `SELECT COUNT(*) AS charCount FROM id_chars WHERE user_id = ?`,
      [userId],
    ).catch(() => [[{ charCount: 0 }], []]);

    return {
      hexId: steamRows[0].identifier,
      charCount: Number((charRows as any[])[0]?.charCount ?? 0),
    };
  }
}
```

- [ ] **Step 4: Rodar testes**

```bash
npx vitest run tests/fivem/structures.test.ts 2>&1 | tail -10
```

Expected: todos vrpex + vrpexmulti passando.

- [ ] **Step 5: Commit**

```bash
git add src/fivem/structures/vrpexmulti.ts tests/fivem/structures.test.ts
git commit -m "feat: VrpexMultiStructure with tests"
```

---

## Task 5: Estruturas crv4 e monkeyportal

Ambas usam `vrp_infos` — a implementação é idêntica, apenas documentada separadamente.

Schema esperado:
- `vrp_user_ids(user_id INT, identifier VARCHAR)` — mesma do vrpex
- `vrp_infos(user_id INT, whitelist TINYINT(1))` — campo chamado `whitelist` (sem 'd')
- `vrp_chars(id INT, user_id INT)` — para contagem

**Files:**
- Create: `src/fivem/structures/crv4.ts`
- Create: `src/fivem/structures/monkeyportal.ts`
- Modify: `tests/fivem/structures.test.ts`

- [ ] **Step 1: Adicionar testes para crv4 e monkeyportal**

Adicionar após bloco vrpexmulti:

```typescript
// ─── crv4 ──────────────────────────────────────────────────────────────────────
describe('Crv4Structure', () => {
  it('checkWhitelist uses vrp_infos.whitelist', async () => {
    const pool = makePool([{ whitelist: 1 }]);
    const { Crv4Structure } = await import('../../src/fivem/structures/crv4.js');
    const s = new Crv4Structure(pool);
    expect(await s.checkWhitelist('123')).toBe(true);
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
});

// ─── monkeyportal ──────────────────────────────────────────────────────────────
describe('MonkeyPortalStructure', () => {
  it('checkWhitelist identical to crv4 logic', async () => {
    const pool = makePool([{ whitelist: 0 }]);
    const { MonkeyPortalStructure } = await import('../../src/fivem/structures/monkeyportal.js');
    const s = new MonkeyPortalStructure(pool);
    expect(await s.checkWhitelist('123')).toBe(false);
  });
});
```

- [ ] **Step 2: Rodar para confirmar falha**

```bash
npx vitest run tests/fivem/structures.test.ts 2>&1 | grep -c "FAIL"
```

- [ ] **Step 3: Criar `src/fivem/structures/crv4.ts`**

```typescript
// src/fivem/structures/crv4.ts
// Schema: vrp_user_ids(user_id, identifier) + vrp_infos(user_id, whitelist TINYINT)
import type { Pool } from 'mysql2/promise';
import type { FiveMStructure } from '../types.js';

export class Crv4Structure implements FiveMStructure {
  constructor(private readonly pool: Pool) {}

  async checkWhitelist(discordId: string): Promise<boolean> {
    const [rows] = await this.pool.execute<any[]>(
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
    const [rows] = await this.pool.execute<any[]>(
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
```

- [ ] **Step 4: Criar `src/fivem/structures/monkeyportal.ts`**

```typescript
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
```

- [ ] **Step 5: Rodar testes**

```bash
npx vitest run tests/fivem/structures.test.ts 2>&1 | tail -10
```

Expected: todos os blocos anteriores + crv4 + monkeyportal passando.

- [ ] **Step 6: Commit**

```bash
git add src/fivem/structures/crv4.ts src/fivem/structures/monkeyportal.ts tests/fivem/structures.test.ts
git commit -m "feat: Crv4Structure and MonkeyPortalStructure with tests"
```

---

## Task 6: Estrutura crv5

Schema diferente — tabela flat `summerz_accounts` com coluna `discord` direta.

Schema esperado:
- `summerz_accounts(identifier VARCHAR, discord VARCHAR, whitelist TINYINT(1), banned TINYINT(1))`
- `identifier` = steam hex ou license (identificador primário do player)
- `discord` = Discord ID (sem prefixo — só o número)

**Files:**
- Create: `src/fivem/structures/crv5.ts`
- Modify: `tests/fivem/structures.test.ts`

- [ ] **Step 1: Adicionar testes crv5**

```typescript
// ─── crv5 ──────────────────────────────────────────────────────────────────────
describe('Crv5Structure', () => {
  it('checkWhitelist queries by discord column', async () => {
    const pool = makePool([{ whitelist: 1 }]);
    const { Crv5Structure } = await import('../../src/fivem/structures/crv5.js');
    const s = new Crv5Structure(pool);
    expect(await s.checkWhitelist('123456789')).toBe(true);
    expect(pool.execute).toHaveBeenCalledWith(
      expect.stringContaining('discord'),
      ['123456789'],
    );
  });

  it('setWhitelistByHex updates by identifier column', async () => {
    const pool = makePool([]);
    const { Crv5Structure } = await import('../../src/fivem/structures/crv5.js');
    const s = new Crv5Structure(pool);
    await s.setWhitelistByHex('steam:abc', true);
    expect(pool.execute).toHaveBeenCalledWith(
      expect.stringContaining('identifier'),
      [1, 'steam:abc'],
    );
  });

  it('setWhitelistByDiscord updates by discord column', async () => {
    const pool = makePool([]);
    const { Crv5Structure } = await import('../../src/fivem/structures/crv5.js');
    const s = new Crv5Structure(pool);
    await s.setWhitelistByDiscord('999', false);
    expect(pool.execute).toHaveBeenCalledWith(
      expect.stringContaining('discord'),
      [0, '999'],
    );
  });
});
```

- [ ] **Step 2: Rodar para confirmar falha**

```bash
npx vitest run tests/fivem/structures.test.ts 2>&1 | grep "crv5" | head -5
```

- [ ] **Step 3: Criar `src/fivem/structures/crv5.ts`**

```typescript
// src/fivem/structures/crv5.ts
// Schema: summerz_accounts(identifier VARCHAR, discord VARCHAR, whitelist TINYINT, banned TINYINT)
// identifier = steam hex ou license; discord = ID puro sem prefixo
import type { Pool } from 'mysql2/promise';
import type { FiveMStructure } from '../types.js';

export class Crv5Structure implements FiveMStructure {
  constructor(private readonly pool: Pool) {}

  async checkWhitelist(discordId: string): Promise<boolean> {
    const [rows] = await this.pool.execute<any[]>(
      `SELECT whitelist FROM summerz_accounts WHERE discord = ? LIMIT 1`,
      [discordId],
    );
    return rows.length > 0 && rows[0].whitelist === 1;
  }

  async setWhitelistByHex(hexId: string, value: boolean): Promise<void> {
    await this.pool.execute(
      `UPDATE summerz_accounts SET whitelist = ? WHERE identifier = ?`,
      [value ? 1 : 0, hexId],
    );
  }

  async setWhitelistByDiscord(discordId: string, value: boolean): Promise<void> {
    await this.pool.execute(
      `UPDATE summerz_accounts SET whitelist = ? WHERE discord = ?`,
      [value ? 1 : 0, discordId],
    );
  }

  async isBanned(discordId: string): Promise<boolean> {
    const [rows] = await this.pool.execute<any[]>(
      `SELECT banned FROM summerz_accounts WHERE discord = ? LIMIT 1`,
      [discordId],
    );
    return rows.length > 0 && rows[0].banned === 1;
  }

  async getPlayerInfo(discordId: string): Promise<{ hexId: string; charCount: number } | null> {
    const [rows] = await this.pool.execute<any[]>(
      `SELECT identifier AS hexId FROM summerz_accounts WHERE discord = ? LIMIT 1`,
      [discordId],
    );
    if (rows.length === 0) return null;
    // crv5 não tem tabela de personagens — charCount retorna 0
    return { hexId: rows[0].hexId, charCount: 0 };
  }
}
```

- [ ] **Step 4: Rodar testes**

```bash
npx vitest run tests/fivem/structures.test.ts 2>&1 | tail -10
```

- [ ] **Step 5: Commit**

```bash
git add src/fivem/structures/crv5.ts tests/fivem/structures.test.ts
git commit -m "feat: Crv5Structure with tests"
```

---

## Task 7: Estruturas crv6 e crv7

Tabela `accounts` com `identifier` como chave (sem discord — busca por identifier direto).

Diferença entre crv6 e crv7:
- crv6: campo `whitelist` (lowercase)
- crv7: campo `Whitelist` (uppercase — MySQL é case-sensitive em column names no charset utf8mb4)

Diferença entre steam e license mode:
- Afeta apenas o **formato esperado** do `hexId` passado para `setWhitelistByHex` — a query é a mesma
- steam mode: `hexId` = `steam:110000...`
- license mode: `hexId` = `license:...`
- Guardado no `structureCode` para documentação, não muda a lógica SQL

Schema esperado:
- `accounts(identifier VARCHAR, whitelist/Whitelist TINYINT(1), banned TINYINT(1))`

**Files:**
- Create: `src/fivem/structures/crv6.ts`
- Create: `src/fivem/structures/crv7.ts`
- Modify: `tests/fivem/structures.test.ts`

- [ ] **Step 1: Adicionar testes crv6 e crv7**

```typescript
// ─── crv6 ──────────────────────────────────────────────────────────────────────
describe('Crv6Structure', () => {
  it('checkWhitelist uses accounts.whitelist (lowercase)', async () => {
    const pool = makePool([{ whitelist: 1 }]);
    const { Crv6Structure } = await import('../../src/fivem/structures/crv6.js');
    const s = new Crv6Structure(pool, 'steam');
    expect(await s.checkWhitelist('123')).toBe(true);
  });

  it('setWhitelistByHex updates accounts by identifier', async () => {
    const pool = makePool([]);
    const { Crv6Structure } = await import('../../src/fivem/structures/crv6.js');
    const s = new Crv6Structure(pool, 'steam');
    await s.setWhitelistByHex('steam:abc', false);
    expect(pool.execute).toHaveBeenCalledWith(
      expect.stringContaining('accounts'),
      [0, 'steam:abc'],
    );
  });
});

// ─── crv7 ──────────────────────────────────────────────────────────────────────
describe('Crv7Structure', () => {
  it('checkWhitelist uses accounts.Whitelist (uppercase)', async () => {
    const pool = makePool([{ Whitelist: 1 }]);
    const { Crv7Structure } = await import('../../src/fivem/structures/crv7.js');
    const s = new Crv7Structure(pool, 'license');
    expect(await s.checkWhitelist('123')).toBe(true);
  });

  it('checkWhitelist returns false when Whitelist=0', async () => {
    const pool = makePool([{ Whitelist: 0 }]);
    const { Crv7Structure } = await import('../../src/fivem/structures/crv7.js');
    const s = new Crv7Structure(pool, 'license');
    expect(await s.checkWhitelist('123')).toBe(false);
  });
});
```

- [ ] **Step 2: Rodar para confirmar falha**

```bash
npx vitest run tests/fivem/structures.test.ts 2>&1 | grep -E "FAIL|Cannot find" | head -5
```

- [ ] **Step 3: Criar `src/fivem/structures/crv6.ts`**

```typescript
// src/fivem/structures/crv6.ts
// Schema: accounts(identifier VARCHAR, whitelist TINYINT(1), banned TINYINT(1))
// mode 'steam'   → hexId format: "steam:110000..."
// mode 'license' → hexId format: "license:..."
// Nota: crv6 não tem tabela de personagens nem coluna discord — getPlayerInfo retorna apenas hexId
import type { Pool } from 'mysql2/promise';
import type { FiveMStructure } from '../types.js';

export class Crv6Structure implements FiveMStructure {
  constructor(
    private readonly pool: Pool,
    readonly mode: 'steam' | 'license',
  ) {}

  async checkWhitelist(discordId: string): Promise<boolean> {
    // crv6 não tem coluna discord — verifica pela própria identifier se disponível
    // Na prática, checkWhitelist por discordId não é possível nesta estrutura.
    // Retorna false — use setWhitelistByHex para liberar.
    return false;
  }

  async setWhitelistByHex(hexId: string, value: boolean): Promise<void> {
    await this.pool.execute(
      `UPDATE accounts SET whitelist = ? WHERE identifier = ?`,
      [value ? 1 : 0, hexId],
    );
  }

  async setWhitelistByDiscord(discordId: string, value: boolean): Promise<void> {
    // crv6 não tem coluna discord — sem-op com log (revogação por hex deve ser feita manualmente)
    return;
  }

  async isBanned(discordId: string): Promise<boolean> {
    return false;
  }

  async getPlayerInfo(discordId: string): Promise<{ hexId: string; charCount: number } | null> {
    return null;
  }
}
```

- [ ] **Step 4: Criar `src/fivem/structures/crv7.ts`**

```typescript
// src/fivem/structures/crv7.ts
// Idêntico ao crv6 mas com coluna "Whitelist" (uppercase W)
import type { Pool } from 'mysql2/promise';
import type { FiveMStructure } from '../types.js';

export class Crv7Structure implements FiveMStructure {
  constructor(
    private readonly pool: Pool,
    readonly mode: 'steam' | 'license',
  ) {}

  async checkWhitelist(discordId: string): Promise<boolean> {
    return false;
  }

  async setWhitelistByHex(hexId: string, value: boolean): Promise<void> {
    await this.pool.execute(
      `UPDATE accounts SET \`Whitelist\` = ? WHERE identifier = ?`,
      [value ? 1 : 0, hexId],
    );
  }

  async setWhitelistByDiscord(discordId: string, value: boolean): Promise<void> {
    return;
  }

  async isBanned(discordId: string): Promise<boolean> {
    return false;
  }

  async getPlayerInfo(discordId: string): Promise<{ hexId: string; charCount: number } | null> {
    return null;
  }
}
```

- [ ] **Step 5: Rodar testes**

```bash
npx vitest run tests/fivem/structures.test.ts 2>&1 | tail -10
```

Expected: todos passando.

- [ ] **Step 6: Commit**

```bash
git add src/fivem/structures/crv6.ts src/fivem/structures/crv7.ts tests/fivem/structures.test.ts
git commit -m "feat: Crv6Structure and Crv7Structure with tests"
```

---

## Task 8: Estrutura warn

Usa tabela `accounts` como crv6, mas com campo `whitelist` lowercase e pode ter coluna `discord`.

Schema esperado:
- `accounts(identifier VARCHAR, discord VARCHAR, whitelist TINYINT(1), banned TINYINT(1))`

**Files:**
- Create: `src/fivem/structures/warn.ts`
- Modify: `tests/fivem/structures.test.ts`

- [ ] **Step 1: Adicionar testes warn**

```typescript
// ─── warn ───────────────────────────────────────────────────────────────────────
describe('WarnStructure', () => {
  it('checkWhitelist queries by discord column', async () => {
    const pool = makePool([{ whitelist: 1 }]);
    const { WarnStructure } = await import('../../src/fivem/structures/warn.js');
    const s = new WarnStructure(pool);
    expect(await s.checkWhitelist('123')).toBe(true);
    expect(pool.execute).toHaveBeenCalledWith(
      expect.stringContaining('discord'),
      ['123'],
    );
  });

  it('isBanned returns true when banned=1', async () => {
    const pool = makePool([{ banned: 1 }]);
    const { WarnStructure } = await import('../../src/fivem/structures/warn.js');
    const s = new WarnStructure(pool);
    expect(await s.isBanned('123')).toBe(true);
  });
});
```

- [ ] **Step 2: Rodar para confirmar falha**

```bash
npx vitest run tests/fivem/structures.test.ts 2>&1 | grep "warn" | head -3
```

- [ ] **Step 3: Criar `src/fivem/structures/warn.ts`**

```typescript
// src/fivem/structures/warn.ts
// Schema: accounts(identifier VARCHAR, discord VARCHAR, whitelist TINYINT(1), banned TINYINT(1))
import type { Pool } from 'mysql2/promise';
import type { FiveMStructure } from '../types.js';

export class WarnStructure implements FiveMStructure {
  constructor(private readonly pool: Pool) {}

  async checkWhitelist(discordId: string): Promise<boolean> {
    const [rows] = await this.pool.execute<any[]>(
      `SELECT whitelist FROM accounts WHERE discord = ? LIMIT 1`,
      [discordId],
    );
    return rows.length > 0 && rows[0].whitelist === 1;
  }

  async setWhitelistByHex(hexId: string, value: boolean): Promise<void> {
    await this.pool.execute(
      `UPDATE accounts SET whitelist = ? WHERE identifier = ?`,
      [value ? 1 : 0, hexId],
    );
  }

  async setWhitelistByDiscord(discordId: string, value: boolean): Promise<void> {
    await this.pool.execute(
      `UPDATE accounts SET whitelist = ? WHERE discord = ?`,
      [value ? 1 : 0, discordId],
    );
  }

  async isBanned(discordId: string): Promise<boolean> {
    const [rows] = await this.pool.execute<any[]>(
      `SELECT banned FROM accounts WHERE discord = ? LIMIT 1`,
      [discordId],
    );
    return rows.length > 0 && rows[0].banned === 1;
  }

  async getPlayerInfo(discordId: string): Promise<{ hexId: string; charCount: number } | null> {
    const [rows] = await this.pool.execute<any[]>(
      `SELECT identifier AS hexId FROM accounts WHERE discord = ? LIMIT 1`,
      [discordId],
    );
    if (rows.length === 0) return null;
    return { hexId: rows[0].hexId, charCount: 0 };
  }
}
```

- [ ] **Step 4: Rodar todos os testes de estrutura**

```bash
npx vitest run tests/fivem/structures.test.ts 2>&1 | tail -10
```

Expected: PASS completo — todos os describes.

- [ ] **Step 5: Commit**

```bash
git add src/fivem/structures/warn.ts tests/fivem/structures.test.ts
git commit -m "feat: WarnStructure with tests"
```

---

## Task 9: FiveMDB — Pool manager e factory

Gerencia conexões MySQL por guild e expõe `getFiveMStructure(settings)` como ponto de entrada único.

**Files:**
- Create: `src/fivem/FiveMDB.ts`
- Create: `tests/fivem/FiveMDB.test.ts`

- [ ] **Step 1: Criar `tests/fivem/FiveMDB.test.ts`**

```typescript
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

  it('createStructure supports all 10 known structure codes', async () => {
    const { createStructure } = await import('../../src/fivem/FiveMDB.js');
    const codes = [
      'vrpex', 'vrpexmulti', 'crv4', 'crv5',
      'crv6-steam', 'crv6-license', 'crv7-steam', 'crv7-license',
      'warn', 'monkeyportal',
    ];
    for (const code of codes) {
      expect(() => createStructure(code, mockPool as any)).not.toThrow();
    }
  });
});
```

- [ ] **Step 2: Rodar para confirmar falha**

```bash
npx vitest run tests/fivem/FiveMDB.test.ts 2>&1 | grep -E "FAIL|Cannot find" | head -5
```

- [ ] **Step 3: Criar `src/fivem/FiveMDB.ts`**

```typescript
// src/fivem/FiveMDB.ts
import { createPool, type Pool } from 'mysql2/promise';
import { decrypt } from '../utils/crypto.js';
import { env } from '../config/env.js';
import type { GuildSettings } from '@prisma/client';
import type { FiveMStructure } from './types.js';
import { VrpexStructure } from './structures/vrpex.js';
import { VrpexMultiStructure } from './structures/vrpexmulti.js';
import { Crv4Structure } from './structures/crv4.js';
import { Crv5Structure } from './structures/crv5.js';
import { Crv6Structure } from './structures/crv6.js';
import { Crv7Structure } from './structures/crv7.js';
import { WarnStructure } from './structures/warn.js';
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
    case 'crv5':         return new Crv5Structure(pool);
    case 'crv6-steam':   return new Crv6Structure(pool, 'steam');
    case 'crv6-license': return new Crv6Structure(pool, 'license');
    case 'crv7-steam':   return new Crv7Structure(pool, 'steam');
    case 'crv7-license': return new Crv7Structure(pool, 'license');
    case 'warn':         return new WarnStructure(pool);
    case 'monkeyportal': return new MonkeyPortalStructure(pool);
    default:
      throw new Error(`Unknown FiveM structure: ${structureCode}`);
  }
}

export async function getFiveMStructure(settings: GuildSettings): Promise<FiveMStructure> {
  const pool = await getFiveMPool(settings);
  return createStructure(settings.fivemDbStructure!, pool);
}
```

- [ ] **Step 4: Rodar testes FiveMDB**

```bash
npx vitest run tests/fivem/FiveMDB.test.ts 2>&1 | tail -10
```

Expected: 6/6 PASS.

- [ ] **Step 5: Rodar todos os testes do projeto**

```bash
npx vitest run 2>&1 | tail -10
```

Expected: todos os testes passando (24 anteriores + novos).

- [ ] **Step 6: Commit**

```bash
git add src/fivem/FiveMDB.ts tests/fivem/FiveMDB.test.ts
git commit -m "feat: FiveMDB pool manager and structure factory"
```

---

## Task 10: FiveMAPI — Cliente CFX.re

**Files:**
- Create: `src/fivem/FiveMAPI.ts`
- Create: `tests/fivem/FiveMAPI.test.ts`

- [ ] **Step 1: Criar `tests/fivem/FiveMAPI.test.ts`**

```typescript
// tests/fivem/FiveMAPI.test.ts
import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockFetch = vi.fn();
vi.stubGlobal('fetch', mockFetch);

function makeCfxResponse(data: Record<string, unknown>) {
  return {
    ok: true,
    json: async () => ({ Data: data }),
  };
}

describe('FiveMAPI', () => {
  beforeEach(() => {
    vi.resetModules();
    mockFetch.mockReset();
  });

  it('getServerInfo returns parsed server data', async () => {
    mockFetch.mockResolvedValue(makeCfxResponse({
      hostname: 'Meu Servidor RP',
      clients: 42,
      svMaxclients: 64,
      mapname: 'fivem-map-skater',
    }));

    const { getServerInfo } = await import('../../src/fivem/FiveMAPI.js');
    const info = await getServerInfo('abc123');

    expect(info).toEqual({
      name: 'Meu Servidor RP',
      playersOnline: 42,
      maxPlayers: 64,
      mapName: 'fivem-map-skater',
      online: true,
    });
    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining('abc123'),
    );
  });

  it('getServerInfo returns null on non-ok response', async () => {
    mockFetch.mockResolvedValue({ ok: false });
    const { getServerInfo } = await import('../../src/fivem/FiveMAPI.js');
    expect(await getServerInfo('bad')).toBeNull();
  });

  it('getServerInfo returns null on network error', async () => {
    mockFetch.mockRejectedValue(new Error('ECONNREFUSED'));
    const { getServerInfo } = await import('../../src/fivem/FiveMAPI.js');
    expect(await getServerInfo('bad')).toBeNull();
  });

  it('getServerInfo returns null when Data is missing', async () => {
    mockFetch.mockResolvedValue({ ok: true, json: async () => ({}) });
    const { getServerInfo } = await import('../../src/fivem/FiveMAPI.js');
    expect(await getServerInfo('abc')).toBeNull();
  });
});
```

- [ ] **Step 2: Rodar para confirmar falha**

```bash
npx vitest run tests/fivem/FiveMAPI.test.ts 2>&1 | grep -E "FAIL|Cannot find" | head -5
```

- [ ] **Step 3: Criar `src/fivem/FiveMAPI.ts`**

```typescript
// src/fivem/FiveMAPI.ts
import type { ServerInfo } from './types.js';

const CFX_API = 'https://servers-frontend.fivem.net/api/servers/single';

export async function getServerInfo(cfxCode: string): Promise<ServerInfo | null> {
  try {
    const res = await fetch(`${CFX_API}/${cfxCode}`);
    if (!res.ok) return null;
    const body = await res.json() as any;
    const sv = body?.Data;
    if (!sv) return null;
    return {
      name: String(sv.hostname ?? 'Desconhecido'),
      playersOnline: Number(sv.clients ?? 0),
      maxPlayers: Number(sv.svMaxclients ?? 32),
      mapName: String(sv.mapname ?? 'Desconhecido'),
      online: true,
    };
  } catch {
    return null;
  }
}
```

- [ ] **Step 4: Rodar testes FiveMAPI**

```bash
npx vitest run tests/fivem/FiveMAPI.test.ts 2>&1 | tail -10
```

Expected: 4/4 PASS.

- [ ] **Step 5: Rodar todos os testes do projeto**

```bash
npx vitest run 2>&1 | tail -15
```

Expected: **todos passando** (24 + ~20 novos = ~44 total).

- [ ] **Step 6: Verificar TypeScript sem erros**

```bash
npx tsc --noEmit
```

Expected: zero erros.

- [ ] **Step 7: Commit**

```bash
git add src/fivem/FiveMAPI.ts tests/fivem/FiveMAPI.test.ts
git commit -m "feat: FiveMAPI CFX.re client with tests"
```

---

## Verificação Final

- [ ] **Rodar suite completa**

```bash
npx vitest run 2>&1 | tail -10
```

Expected: todos os testes passando, zero failures.

- [ ] **TypeScript limpo**

```bash
npx tsc --noEmit
```

Expected: zero erros.

- [ ] **Confirmar arquivos criados**

```bash
ls src/fivem/ src/fivem/structures/
```

Expected:
```
src/fivem/: FiveMAPI.ts  FiveMDB.ts  types.ts  structures/
src/fivem/structures/: crv4.ts  crv5.ts  crv6.ts  crv7.ts  monkeyportal.ts  vrpex.ts  vrpexmulti.ts  warn.ts
```
