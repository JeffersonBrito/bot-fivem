# Fase 3 — Badge & Boost Logs Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implementar registro de badge roles (adição/remoção de cargos configurados) e boost logs (início/fim de boost) via evento `guildMemberUpdate` — apenas logs de auditoria, sem entrega de item ou integração FiveM.

**Architecture:** Dois handlers (`badge.ts`, `boost.ts`) registrados como um único evento `guildMemberUpdate` no `logsModule`. Cada handler é independente e testável isoladamente. Badge compara `before.roles` vs `after.roles` filtrando apenas os cargos configurados como badge. Boost compara `premiumSinceTimestamp` para detectar início/fim, salva `BoostLog` no Prisma para cálculo de duração.

**Tech Stack:** Discord.js v14 `GuildMemberUpdate`, Prisma (`BoostLog`, `RoleConfig`, `AuditLog`), `sendSegmentedLog` + `writeAuditLog` existentes, Vitest.

---

## Contexto do Projeto

- **Stack:** TypeScript ESM, Discord.js v14, Prisma + PostgreSQL
- **EventLoader:** eventos registrados via `BotModule.events[]` em `src/modules/logs/module.ts`
- **`sendSegmentedLog(client, guildId, channelKey, embed)`** — envia embed no canal configurado, no-op se canal não configurado
- **`writeAuditLog({ guildId, actorId, type, description })`** — salva no DB
- **`LogType` relevantes:** `BADGE_ROLE_ADDED`, `BADGE_ROLE_REMOVED`, `BOOST_STARTED`, `BOOST_ENDED`
- **`CHANNEL_KEYS.LOG_BADGE = 'log-badge'`**, **`CHANNEL_KEYS.LOG_BOOST = 'log-boost'`**
- **Badge config:** `RoleConfig` rows com `key` = `'badge:role:{roleId}'` (múltiplos por guild) — criados via `/config → Badge Roles`
- **`BoostLog`:** `{ id, guildId, userId, action: BoostAction, boostedSince: DateTime?, detectedAt }`
- **60 testes passando** — não quebrar nenhum

## Estrutura de Arquivos

```
src/modules/logs/
├── badge.ts          # handleBadgeUpdate(before, after, client) — CRIAR
├── boost.ts          # handleBoostUpdate(before, after, client) — CRIAR
├── audit.ts          # existente — NÃO MODIFICAR
└── module.ts         # existente — MODIFICAR (adicionar evento guildMemberUpdate)

tests/modules/logs/
├── badge.test.ts     # CRIAR
└── boost.test.ts     # CRIAR
```

---

## Task 1: Badge handler

Detecta adição/remoção de cargos configurados como badge e loga embed no `log-badge`.

**Lógica:**
1. Busca todos os `RoleConfig` do guild com key `LIKE 'badge:role:%'`
2. Extrai o `roleId` de cada key (`key.replace('badge:role:', '')`)
3. Calcula diff: roles em `after` que não estavam em `before` → adicionados; roles em `before` que não estão em `after` → removidos
4. Para cada cargo adicionado: embed + auditLog
5. Para cada cargo removido: embed + auditLog
6. No-op se lista de badge roles estiver vazia

**Files:**
- Create: `src/modules/logs/badge.ts`
- Create: `tests/modules/logs/badge.test.ts`

- [ ] **Step 1: Criar `tests/modules/logs/badge.test.ts`**

```typescript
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
```

- [ ] **Step 2: Rodar para confirmar falha**

```bash
npx vitest run tests/modules/logs/badge.test.ts 2>&1 | tail -5
```

Expected: FAIL — "Cannot find module"

- [ ] **Step 3: Criar `src/modules/logs/badge.ts`**

```typescript
// src/modules/logs/badge.ts
import type { Client, GuildMember } from 'discord.js';
import { LogType } from '@prisma/client';
import { prisma } from '../../db/prisma.js';
import { CHANNEL_KEYS } from '../../core/constants.js';
import { sendSegmentedLog, writeAuditLog } from './audit.js';
import { logEmbed, LogColors } from '../../utils/embeds.js';

export async function handleBadgeUpdate(
  before: GuildMember,
  after: GuildMember,
  client: Client,
): Promise<void> {
  const guildId = after.guild.id;

  // Busca cargos configurados como badge
  const badgeConfigs = await prisma.roleConfig.findMany({
    where: { guildId, key: { startsWith: 'badge:role:' } },
  });
  if (badgeConfigs.length === 0) return;

  const badgeRoleIds = new Set(badgeConfigs.map((c) => c.roleId));

  // Cargos adicionados: estão em after mas não em before
  for (const roleId of badgeRoleIds) {
    const wasAdded = !before.roles.cache.has(roleId) && after.roles.cache.has(roleId);
    const wasRemoved = before.roles.cache.has(roleId) && !after.roles.cache.has(roleId);

    if (wasAdded) {
      await sendSegmentedLog(
        client, guildId, CHANNEL_KEYS.LOG_BADGE,
        logEmbed({
          title: '🏅 Badge Adicionada',
          description: `<@${after.id}> recebeu o cargo <@&${roleId}>.`,
          color: LogColors.OK,
        }),
      );
      await writeAuditLog({
        guildId,
        actorId: after.id,
        type: LogType.BADGE_ROLE_ADDED,
        description: `Badge adicionada: cargo ${roleId} → ${after.user.tag}`,
      });
    }

    if (wasRemoved) {
      await sendSegmentedLog(
        client, guildId, CHANNEL_KEYS.LOG_BADGE,
        logEmbed({
          title: '🏅 Badge Removida',
          description: `<@${after.id}> perdeu o cargo <@&${roleId}>.`,
          color: LogColors.WARN,
        }),
      );
      await writeAuditLog({
        guildId,
        actorId: after.id,
        type: LogType.BADGE_ROLE_REMOVED,
        description: `Badge removida: cargo ${roleId} → ${after.user.tag}`,
      });
    }
  }
}
```

- [ ] **Step 4: Rodar testes**

```bash
npx vitest run tests/modules/logs/badge.test.ts 2>&1 | tail -8
```

Expected: 4/4 PASS.

- [ ] **Step 5: Commit**

```bash
git add src/modules/logs/badge.ts tests/modules/logs/badge.test.ts
git commit -m "feat: badge role log handler with tests"
```

---

## Task 2: Boost handler

Detecta início e fim de boost via `premiumSinceTimestamp`, salva `BoostLog` no Prisma, loga embed no `log-boost`.

**Lógica:**
- **Início:** `before.premiumSinceTimestamp === null && after.premiumSinceTimestamp !== null`
  - Cria `BoostLog { action: START, boostedSince: after.premiumSinceTimestamp }`
  - Embed no `log-boost`
- **Fim:** `before.premiumSinceTimestamp !== null && after.premiumSinceTimestamp === null`
  - Busca `BoostLog` mais recente do usuário com `action: START`
  - Calcula duração: `now - boostedSince` (em dias/horas)
  - Cria `BoostLog { action: END }`
  - Embed com duração no `log-boost`
- Se nenhuma mudança de boost detectada: no-op imediato

**Files:**
- Create: `src/modules/logs/boost.ts`
- Create: `tests/modules/logs/boost.test.ts`

- [ ] **Step 1: Criar `tests/modules/logs/boost.test.ts`**

```typescript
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
```

- [ ] **Step 2: Rodar para confirmar falha**

```bash
npx vitest run tests/modules/logs/boost.test.ts 2>&1 | tail -5
```

Expected: FAIL — "Cannot find module"

- [ ] **Step 3: Criar `src/modules/logs/boost.ts`**

```typescript
// src/modules/logs/boost.ts
import type { Client, GuildMember } from 'discord.js';
import { BoostAction, LogType } from '@prisma/client';
import { prisma } from '../../db/prisma.js';
import { CHANNEL_KEYS } from '../../core/constants.js';
import { sendSegmentedLog, writeAuditLog } from './audit.js';
import { logEmbed, LogColors } from '../../utils/embeds.js';

function formatDuration(ms: number): string {
  const days = Math.floor(ms / (1000 * 60 * 60 * 24));
  const hours = Math.floor((ms % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  if (days > 0) return `${days}d ${hours}h`;
  return `${hours}h`;
}

export async function handleBoostUpdate(
  before: GuildMember,
  after: GuildMember,
  client: Client,
): Promise<void> {
  const guildId = after.guild.id;
  const userId = after.id;
  const boostStarted = before.premiumSinceTimestamp === null && after.premiumSinceTimestamp !== null;
  const boostEnded = before.premiumSinceTimestamp !== null && after.premiumSinceTimestamp === null;

  if (!boostStarted && !boostEnded) return;

  if (boostStarted) {
    const boostedSince = new Date(after.premiumSinceTimestamp!);
    await prisma.boostLog.create({
      data: { guildId, userId, action: BoostAction.START, boostedSince },
    });
    await sendSegmentedLog(
      client, guildId, CHANNEL_KEYS.LOG_BOOST,
      logEmbed({
        title: '🚀 Novo Boost!',
        description: `<@${userId}> começou a impulsionar o servidor!`,
        color: LogColors.OK,
      }),
    );
    await writeAuditLog({
      guildId,
      actorId: userId,
      type: LogType.BOOST_STARTED,
      description: `Boost iniciado: ${after.user.tag}`,
    });
  }

  if (boostEnded) {
    const lastBoost = await prisma.boostLog.findFirst({
      where: { guildId, userId, action: BoostAction.START },
      orderBy: { detectedAt: 'desc' },
    });

    await prisma.boostLog.create({
      data: { guildId, userId, action: BoostAction.END },
    });

    const duration = lastBoost?.boostedSince
      ? formatDuration(Date.now() - lastBoost.boostedSince.getTime())
      : 'desconhecida';

    await sendSegmentedLog(
      client, guildId, CHANNEL_KEYS.LOG_BOOST,
      logEmbed({
        title: '💔 Boost Removido',
        description: `<@${userId}> parou de impulsionar o servidor.`,
        color: LogColors.WARN,
        fields: [{ name: 'Duração', value: duration, inline: true }],
      }),
    );
    await writeAuditLog({
      guildId,
      actorId: userId,
      type: LogType.BOOST_ENDED,
      description: `Boost encerrado: ${after.user.tag} (duração: ${duration})`,
    });
  }
}
```

- [ ] **Step 4: Rodar testes**

```bash
npx vitest run tests/modules/logs/boost.test.ts 2>&1 | tail -8
```

Expected: 4/4 PASS.

- [ ] **Step 5: Commit**

```bash
git add src/modules/logs/boost.ts tests/modules/logs/boost.test.ts
git commit -m "feat: boost log handler with tests"
```

---

## Task 3: Registrar evento guildMemberUpdate no logsModule

Liga os handlers ao evento `guildMemberUpdate` do Discord. Um único evento chama os dois handlers em paralelo.

**Files:**
- Modify: `src/modules/logs/module.ts`

- [ ] **Step 1: Verificar que os testes existentes passam**

```bash
npx vitest run 2>&1 | tail -6
```

Expected: 68 testes passando (60 + 4 badge + 4 boost).

- [ ] **Step 2: Modificar `src/modules/logs/module.ts`**

```typescript
// src/modules/logs/module.ts
import type { BotModule } from '../../core/types.js';
import type { Client, GuildMember } from 'discord.js';
import { handleBadgeUpdate } from './badge.js';
import { handleBoostUpdate } from './boost.js';

export const logsModule: BotModule = {
  commands: [],
  events: [
    {
      name: 'guildMemberUpdate',
      execute: async (before: GuildMember, after: GuildMember, client: Client) => {
        await Promise.all([
          handleBadgeUpdate(before, after, client),
          handleBoostUpdate(before, after, client),
        ]);
      },
    },
  ],
  interactions: {},
};
```

- [ ] **Step 3: Verificar TypeScript**

```bash
npx tsc --noEmit
```

Expected: zero erros.

- [ ] **Step 4: Rodar suite completa**

```bash
npx vitest run 2>&1 | tail -8
```

Expected: todos passando.

- [ ] **Step 5: Commit**

```bash
git add src/modules/logs/module.ts
git commit -m "feat: register guildMemberUpdate event for badge and boost logs"
```

---

## Verificação Final

- [ ] `npx vitest run` → todos passando
- [ ] `npx tsc --noEmit` → zero erros
- [ ] `ls src/modules/logs/` → `audit.ts badge.ts boost.ts module.ts`
