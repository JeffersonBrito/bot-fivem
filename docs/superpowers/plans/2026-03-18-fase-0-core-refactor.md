# NovaVitta — Fase 0: Refatoração Core

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refatorar o `discord.ts` monolítico em CommandLoader/EventLoader/InteractionRouter modulares, adicionar guards centralizados, ConfigSession com timeout de 5min, embeds padronizados, e setup de testes com Vitest — sem quebrar comportamento existente.

**Architecture:** Módulos passam a exportar `commands[]`, `events[]` e `interactions` (Record de prefixo→handler). Um registry central importa todos os módulos e registra tudo no boot. O `discord.ts` é substituído por `client.ts` (só instancia o Client) + `startBot()` em `index.ts`.

**Tech Stack:** discord.js v14, Prisma, TypeScript ESM, Vitest (a instalar), tsx

---

## Mapa de Arquivos

| Ação | Arquivo | Responsabilidade |
|---|---|---|
| Criar | `src/core/types.ts` | Interfaces BotModule, CommandDefinition, EventDefinition |
| Criar | `src/core/client.ts` | Instanciar Client discord.js (sem lógica de negócio) |
| Criar | `src/core/CommandLoader.ts` | Registrar slash commands no Discord na inicialização |
| Criar | `src/core/EventLoader.ts` | Registrar event handlers do discord.js |
| Criar | `src/core/InteractionRouter.ts` | Rotear interactions por prefixo de customId |
| Criar | `src/core/registry.ts` | Importar todos os módulos e montar arrays de commands/events/interactions |
| Criar | `src/core/boot.ts` | Lógica de inicialização (autorole, guildMemberRemove, interactionCreate) |
| Criar | `src/utils/Permissions.ts` | Guards centralizados (isAdmin, hasRole, etc.) |
| Criar | `src/utils/ConfigSession.ts` | Sessões de config com timeout de 5min |
| Criar | `tests/utils/Permissions.test.ts` | Testes unitários dos guards |
| Criar | `tests/utils/ConfigSession.test.ts` | Testes unitários das sessões |
| Criar | `tests/core/InteractionRouter.test.ts` | Testes unitários do router |
| Criar | `vitest.config.ts` | Config do Vitest |
| Modificar | `src/utils/embeds.ts` | Adicionar logEmbed, warnEmbed, infoEmbed |
| Modificar | `src/modules/panel/handler.ts` | Exportar interface de módulo (commands, events, interactions) |
| Modificar | `src/modules/whitelist/handler.ts` | Exportar interface de módulo |
| Modificar | `src/modules/logs/audit.ts` | Atualizar pushLogToChannel para usar embeds |
| Modificar | `src/core/constants.ts` | Adicionar todas as CHANNEL_KEYS e ROLE_KEYS faltantes |
| Modificar | `src/index.ts` | Usar CommandLoader + EventLoader + InteractionRouter |
| Deletar | `src/core/discord.ts` | Substituído pelos arquivos acima |
| Modificar | `package.json` | Adicionar vitest e scripts de teste |

---

## Interface de Módulo

Todo módulo pode exportar zero ou mais destes:

```typescript
// Tipo compartilhado — src/core/types.ts (criar)
import type {
  ChatInputCommandInteraction,
  Client,
  SlashCommandBuilder,
  Interaction
} from 'discord.js';

export interface CommandDefinition {
  data: Pick<SlashCommandBuilder, 'name' | 'description' | 'toJSON'>
  execute: (interaction: ChatInputCommandInteraction, client: Client) => Promise<void>
}

export interface EventDefinition {
  name: string  // ex: 'guildMemberAdd'
  execute: (...args: any[]) => Promise<void>
}

// Interaction handler: keyed by customId prefix (primeiro segmento antes de ':')
// Ex: 'cfg' captura 'cfg:toggle:autorole', 'cfg:role:visitor', etc.
// Ex: 'wl' captura 'wl:auto:A', 'wl:review:approve:abc', modal 'wl:staff:submit'
export type InteractionHandlers = Record<string, (interaction: Interaction, client: Client) => Promise<void>>

export interface BotModule {
  commands?: CommandDefinition[]
  events?: EventDefinition[]
  interactions?: InteractionHandlers
}
```

---

## Task 1: Instalar Vitest e configurar ambiente de testes

**Files:**
- Modify: `package.json`
- Create: `vitest.config.ts`
- Create: `tests/` (diretório)

- [ ] **Step 1: Instalar vitest**

```bash
npm install -D vitest @vitest/coverage-v8
```

- [ ] **Step 2: Adicionar scripts ao package.json**

Em `package.json`, adicionar no objeto `"scripts"`:
```json
"test": "vitest run",
"test:watch": "vitest",
"test:coverage": "vitest run --coverage"
```

- [ ] **Step 3: Criar vitest.config.ts**

```typescript
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
```

- [ ] **Step 4: Verificar que o Vitest funciona**

```bash
mkdir -p tests/utils tests/core
cat <<'EOF' > tests/utils/sanity.test.ts
import { describe, it, expect } from 'vitest'
describe('sanity', () => { it('works', () => expect(1+1).toBe(2)) })
EOF
npx vitest run tests/utils/sanity.test.ts
```

Esperado: `✓ sanity > works`

```bash
rm tests/utils/sanity.test.ts
```

- [ ] **Step 5: Commit**

```bash
git add package.json package-lock.json vitest.config.ts
git commit -m "chore: add vitest for unit testing"
```

---

## Task 2: Criar `src/core/types.ts`

**Files:**
- Create: `src/core/types.ts`

- [ ] **Step 1: Criar o arquivo de tipos compartilhados**

```typescript
// src/core/types.ts
import type {
  ChatInputCommandInteraction,
  Client,
  Interaction,
  SlashCommandBuilder,
  ContextMenuCommandBuilder,
} from 'discord.js';

export interface CommandDefinition {
  data: Pick<SlashCommandBuilder | ContextMenuCommandBuilder, 'name' | 'toJSON'>
  execute: (interaction: ChatInputCommandInteraction, client: Client) => Promise<void>
}

export interface EventDefinition {
  name: string
  execute: (...args: any[]) => Promise<void>
}

export type InteractionHandlers = Record<
  string,
  (interaction: Interaction, client: Client) => Promise<void>
>

export interface BotModule {
  commands?: CommandDefinition[]
  events?: EventDefinition[]
  interactions?: InteractionHandlers
}
```

- [ ] **Step 2: Commit**

```bash
git add src/core/types.ts
git commit -m "feat: add BotModule interface types"
```

---

## Task 3: Criar `src/utils/Permissions.ts` + testes

**Files:**
- Create: `src/utils/Permissions.ts`
- Create: `tests/utils/Permissions.test.ts`

- [ ] **Step 1: Escrever testes**

```typescript
// tests/utils/Permissions.test.ts
import { describe, it, expect } from 'vitest';
import { Guards } from '../../src/utils/Permissions.js';

function makeMember(overrides: Record<string, any> = {}) {
  return {
    permissions: {
      has: (flag: string) => overrides.isAdmin ?? false,
    },
    roles: {
      cache: {
        has: (id: string) => (overrides.roleIds ?? []).includes(id),
      },
    },
    ...overrides,
  };
}

describe('Guards.isAdmin', () => {
  it('returns true when member has Administrator', () => {
    const member = makeMember({ isAdmin: true });
    expect(Guards.isAdmin(member as any)).toBe(true);
  });

  it('returns false when member lacks Administrator', () => {
    const member = makeMember({ isAdmin: false });
    expect(Guards.isAdmin(member as any)).toBe(false);
  });
});

describe('Guards.hasRole', () => {
  it('returns true when member has the role', () => {
    const member = makeMember({ roleIds: ['role-123'] });
    expect(Guards.hasRole(member as any, 'role-123')).toBe(true);
  });

  it('returns false when member lacks the role', () => {
    const member = makeMember({ roleIds: [] });
    expect(Guards.hasRole(member as any, 'role-123')).toBe(false);
  });
});

describe('Guards.isFiveMConfigured', () => {
  it('returns true when host and structure are set', () => {
    const settings = { fivemDbHost: 'localhost', fivemDbStructure: 'vrpex' } as any;
    expect(Guards.isFiveMConfigured(settings)).toBe(true);
  });

  it('returns false when host is missing', () => {
    const settings = { fivemDbHost: null, fivemDbStructure: 'vrpex' } as any;
    expect(Guards.isFiveMConfigured(settings)).toBe(false);
  });

  it('returns false when structure is missing', () => {
    const settings = { fivemDbHost: 'localhost', fivemDbStructure: null } as any;
    expect(Guards.isFiveMConfigured(settings)).toBe(false);
  });
});
```

- [ ] **Step 2: Rodar testes — confirmar que falham**

```bash
npx vitest run tests/utils/Permissions.test.ts
```

Esperado: FAIL com "Cannot find module"

- [ ] **Step 3: Implementar `src/utils/Permissions.ts`**

```typescript
// src/utils/Permissions.ts
import { PermissionsBitField, type GuildMember } from 'discord.js';
import type { GuildSettings } from '@prisma/client';

export const Guards = {
  isAdmin(member: GuildMember): boolean {
    return member.permissions.has(PermissionsBitField.Flags.Administrator);
  },

  hasRole(member: GuildMember, roleId: string): boolean {
    return member.roles.cache.has(roleId);
  },

  isFiveMConfigured(settings: GuildSettings): boolean {
    return !!settings.fivemDbHost && !!settings.fivemDbStructure;
  },
} as const;
```

- [ ] **Step 4: Rodar testes — confirmar que passam**

```bash
npx vitest run tests/utils/Permissions.test.ts
```

Esperado: `✓ 5 passed`

- [ ] **Step 5: Commit**

```bash
git add src/utils/Permissions.ts tests/utils/Permissions.test.ts
git commit -m "feat: add centralized Guards (Permissions.ts)"
```

---

## Task 4: Criar `src/utils/ConfigSession.ts` + testes

Gerencia sessões do painel `/config` com timeout de 5 minutos. Quando expira, chama um callback para desativar o painel.

**Files:**
- Create: `src/utils/ConfigSession.ts`
- Create: `tests/utils/ConfigSession.test.ts`

- [ ] **Step 1: Escrever testes**

```typescript
// tests/utils/ConfigSession.test.ts
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ConfigSessionManager } from '../../src/utils/ConfigSession.js';

beforeEach(() => {
  vi.useFakeTimers();
});

describe('ConfigSessionManager', () => {
  it('creates a session and returns it', () => {
    const mgr = new ConfigSessionManager();
    const onExpire = vi.fn();
    mgr.create('guild1', 'user1', onExpire);
    expect(mgr.has('guild1', 'user1')).toBe(true);
  });

  it('destroys an existing session', () => {
    const mgr = new ConfigSessionManager();
    const onExpire = vi.fn();
    mgr.create('guild1', 'user1', onExpire);
    mgr.destroy('guild1', 'user1');
    expect(mgr.has('guild1', 'user1')).toBe(false);
    expect(onExpire).not.toHaveBeenCalled();
  });

  it('calls onExpire and removes session after timeout', () => {
    const mgr = new ConfigSessionManager(300_000); // 5min
    const onExpire = vi.fn();
    mgr.create('guild1', 'user1', onExpire);

    vi.advanceTimersByTime(300_001);

    expect(onExpire).toHaveBeenCalledOnce();
    expect(mgr.has('guild1', 'user1')).toBe(false);
  });

  it('resets timeout on refresh', () => {
    const mgr = new ConfigSessionManager(300_000);
    const onExpire = vi.fn();
    mgr.create('guild1', 'user1', onExpire);

    vi.advanceTimersByTime(200_000);
    mgr.refresh('guild1', 'user1');
    vi.advanceTimersByTime(200_000);

    // Should NOT have expired yet (refreshed at 200s, so expires at 400s total)
    expect(onExpire).not.toHaveBeenCalled();

    vi.advanceTimersByTime(100_001);
    expect(onExpire).toHaveBeenCalledOnce();
  });

  it('ignores refresh on non-existent session', () => {
    const mgr = new ConfigSessionManager();
    expect(() => mgr.refresh('guild1', 'nobody')).not.toThrow();
  });
});
```

- [ ] **Step 2: Rodar testes — confirmar que falham**

```bash
npx vitest run tests/utils/ConfigSession.test.ts
```

Esperado: FAIL com "Cannot find module"

- [ ] **Step 3: Implementar `src/utils/ConfigSession.ts`**

```typescript
// src/utils/ConfigSession.ts
const DEFAULT_TIMEOUT_MS = 5 * 60 * 1000; // 5 minutos

interface Session {
  timer: NodeJS.Timeout
  onExpire: () => void
}

export class ConfigSessionManager {
  private sessions = new Map<string, Session>();
  private timeoutMs: number;

  constructor(timeoutMs = DEFAULT_TIMEOUT_MS) {
    this.timeoutMs = timeoutMs;
  }

  private key(guildId: string, userId: string): string {
    return `${guildId}:${userId}`;
  }

  create(guildId: string, userId: string, onExpire: () => void): void {
    const k = this.key(guildId, userId);
    this.clearTimer(k);

    const timer = setTimeout(() => {
      onExpire();
      this.sessions.delete(k);
    }, this.timeoutMs);

    this.sessions.set(k, { timer, onExpire });
  }

  refresh(guildId: string, userId: string): void {
    const k = this.key(guildId, userId);
    const session = this.sessions.get(k);
    if (!session) return;
    this.create(guildId, userId, session.onExpire);
  }

  destroy(guildId: string, userId: string): void {
    const k = this.key(guildId, userId);
    this.clearTimer(k);
    this.sessions.delete(k);
  }

  has(guildId: string, userId: string): boolean {
    return this.sessions.has(this.key(guildId, userId));
  }

  private clearTimer(key: string): void {
    const existing = this.sessions.get(key);
    if (existing) clearTimeout(existing.timer);
  }
}

// Instância global compartilhada por todo o bot
export const configSessions = new ConfigSessionManager();
```

- [ ] **Step 4: Rodar testes — confirmar que passam**

```bash
npx vitest run tests/utils/ConfigSession.test.ts
```

Esperado: `✓ 5 passed`

- [ ] **Step 5: Commit**

```bash
git add src/utils/ConfigSession.ts tests/utils/ConfigSession.test.ts
git commit -m "feat: add ConfigSessionManager with 5-min timeout"
```

---

## Task 5: Criar `src/core/InteractionRouter.ts` + testes

Roteia interactions recebidas pelo evento `interactionCreate` para o handler correto, baseado no primeiro segmento do `customId` (ou no `commandName` para slash commands).

**Files:**
- Create: `src/core/InteractionRouter.ts`
- Create: `tests/core/InteractionRouter.test.ts`

- [ ] **Step 1: Criar diretório de testes do core**

```bash
mkdir -p tests/core
```

- [ ] **Step 2: Escrever testes**

```typescript
// tests/core/InteractionRouter.test.ts
import { describe, it, expect, vi } from 'vitest';
import { InteractionRouter } from '../../src/core/InteractionRouter.js';

function makeInteraction(overrides: Record<string, any>) {
  return {
    isChatInputCommand: () => overrides.isChatInputCommand ?? false,
    isModalSubmit: () => overrides.isModalSubmit ?? false,
    isButton: () => overrides.isButton ?? false,
    isStringSelectMenu: () => overrides.isStringSelectMenu ?? false,
    isRoleSelectMenu: () => overrides.isRoleSelectMenu ?? false,
    isChannelSelectMenu: () => overrides.isChannelSelectMenu ?? false,
    isRepliable: () => true,
    replied: false,
    reply: vi.fn().mockResolvedValue(undefined),
    commandName: overrides.commandName,
    customId: overrides.customId,
  };
}

const mockClient = {} as any;

describe('InteractionRouter', () => {
  it('routes slash command by commandName', async () => {
    const router = new InteractionRouter();
    const handler = vi.fn().mockResolvedValue(undefined);
    router.registerCommand('whitelist', handler);

    const interaction = makeInteraction({ isChatInputCommand: true, commandName: 'whitelist' });
    await router.handle(interaction as any, mockClient);

    expect(handler).toHaveBeenCalledWith(interaction, mockClient);
  });

  it('routes button by first customId segment', async () => {
    const router = new InteractionRouter();
    const handler = vi.fn().mockResolvedValue(undefined);
    router.registerInteraction('cfg', handler);

    const interaction = makeInteraction({ isButton: true, customId: 'cfg:toggle:autorole' });
    await router.handle(interaction as any, mockClient);

    expect(handler).toHaveBeenCalledWith(interaction, mockClient);
  });

  it('routes modal by full customId prefix', async () => {
    const router = new InteractionRouter();
    const handler = vi.fn().mockResolvedValue(undefined);
    router.registerInteraction('wl', handler);

    const interaction = makeInteraction({ isModalSubmit: true, customId: 'wl:staff:submit' });
    await router.handle(interaction as any, mockClient);

    expect(handler).toHaveBeenCalledWith(interaction, mockClient);
  });

  it('ignores unknown customId prefix silently', async () => {
    const router = new InteractionRouter();
    const interaction = makeInteraction({ isButton: true, customId: 'unknown:action' });
    await expect(router.handle(interaction as any, mockClient)).resolves.not.toThrow();
  });

  it('does not call wrong handler', async () => {
    const router = new InteractionRouter();
    const cfgHandler = vi.fn().mockResolvedValue(undefined);
    const wlHandler = vi.fn().mockResolvedValue(undefined);
    router.registerInteraction('cfg', cfgHandler);
    router.registerInteraction('wl', wlHandler);

    const interaction = makeInteraction({ isButton: true, customId: 'cfg:toggle:autorole' });
    await router.handle(interaction as any, mockClient);

    expect(cfgHandler).toHaveBeenCalledOnce();
    expect(wlHandler).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 3: Rodar testes — confirmar que falham**

```bash
npx vitest run tests/core/InteractionRouter.test.ts
```

Esperado: FAIL com "Cannot find module"

- [ ] **Step 4: Implementar `src/core/InteractionRouter.ts`**

```typescript
// src/core/InteractionRouter.ts
import { type Client, type Interaction } from 'discord.js';

type Handler = (interaction: Interaction, client: Client) => Promise<void>;

export class InteractionRouter {
  private commandHandlers = new Map<string, Handler>();
  private interactionHandlers = new Map<string, Handler>();

  registerCommand(name: string, handler: Handler): void {
    this.commandHandlers.set(name, handler);
  }

  registerInteraction(prefix: string, handler: Handler): void {
    this.interactionHandlers.set(prefix, handler);
  }

  async handle(interaction: Interaction, client: Client): Promise<void> {
    try {
      if (interaction.isChatInputCommand()) {
        const handler = this.commandHandlers.get(interaction.commandName);
        if (handler) await handler(interaction, client);
        return;
      }

      const customId = this.getCustomId(interaction);
      if (!customId) return;

      const prefix = customId.split(':')[0];
      const handler = this.interactionHandlers.get(prefix);
      if (handler) await handler(interaction, client);
    } catch (err) {
      console.error('[InteractionRouter] Error handling interaction:', err);
      if (interaction.isRepliable() && !interaction.replied) {
        await interaction.reply({
          content: 'Erro interno ao processar sua solicitação.',
          ephemeral: true,
        }).catch(() => null);
      }
    }
  }

  private getCustomId(interaction: Interaction): string | null {
    if (
      interaction.isButton() ||
      interaction.isStringSelectMenu() ||
      interaction.isRoleSelectMenu() ||
      interaction.isChannelSelectMenu() ||
      interaction.isModalSubmit()
    ) {
      return interaction.customId;
    }
    return null;
  }
}
```

- [ ] **Step 5: Rodar testes — confirmar que passam**

```bash
npx vitest run tests/core/InteractionRouter.test.ts
```

Esperado: `✓ 5 passed`

- [ ] **Step 6: Commit**

```bash
git add src/core/InteractionRouter.ts tests/core/InteractionRouter.test.ts
git commit -m "feat: add InteractionRouter with prefix-based routing"
```

---

## Task 6: Criar `src/core/client.ts` e `src/core/CommandLoader.ts`

**Files:**
- Create: `src/core/client.ts`
- Create: `src/core/CommandLoader.ts`

- [ ] **Step 1: Criar `src/core/client.ts`**

Extrai apenas a instanciação do Client do `discord.ts` atual.

```typescript
// src/core/client.ts
import { Client, GatewayIntentBits, Partials } from 'discord.js';

export const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMessageReactions,  // para sugestões (Fase 6)
  ],
  partials: [Partials.GuildMember, Partials.User, Partials.Message, Partials.Reaction],
});
```

Nota: `GuildMessageReactions` e `Partials.Message/Reaction` são adicionados agora pois serão necessários nas fases futuras — não tem custo adicional.

- [ ] **Step 2: Criar `src/core/CommandLoader.ts`**

```typescript
// src/core/CommandLoader.ts
import { REST, Routes } from 'discord.js';
import type { Client } from 'discord.js';
import type { CommandDefinition } from './types.js';
import { env } from '../config/env.js';

export async function registerCommands(
  client: Client,
  commands: CommandDefinition[],
): Promise<void> {
  const rest = new REST().setToken(env.DISCORD_TOKEN);
  const body = commands.map((c) => c.data.toJSON());

  if (env.DISCORD_GUILD_ID) {
    const guild = await client.guilds.fetch(env.DISCORD_GUILD_ID).catch(() => null);
    if (guild) {
      await rest.put(Routes.applicationGuildCommands(client.user!.id, guild.id), { body });
      console.log(`⚡ ${body.length} slash commands registrados no guild ${guild.name}`);
      return;
    }
    console.warn('⚠️ DISCORD_GUILD_ID inválido — fallback para comandos globais');
  }

  await rest.put(Routes.applicationCommands(client.user!.id), { body });
  console.log(`🌍 ${body.length} slash commands globais registrados`);
}
```

- [ ] **Step 3: Criar `src/core/EventLoader.ts`**

```typescript
// src/core/EventLoader.ts
import type { Client } from 'discord.js';
import type { EventDefinition } from './types.js';

export function registerEvents(client: Client, events: EventDefinition[]): void {
  for (const event of events) {
    client.on(event.name, event.execute);
  }
  console.log(`📡 ${events.length} event handlers registrados`);
}
```

- [ ] **Step 4: Commit**

```bash
git add src/core/client.ts src/core/CommandLoader.ts src/core/EventLoader.ts
git commit -m "feat: add client, CommandLoader, EventLoader"
```

---

## Task 7: Expandir `src/utils/embeds.ts` e `src/core/constants.ts`

**Files:**
- Modify: `src/utils/embeds.ts`
- Modify: `src/core/constants.ts`

- [ ] **Step 1: Expandir embeds.ts com log embeds padronizados**

Substituir o conteúdo completo do arquivo:

```typescript
// src/utils/embeds.ts
import { EmbedBuilder } from 'discord.js';

// Embeds de resposta ao usuário
export function okEmbed(description: string): EmbedBuilder {
  return new EmbedBuilder().setColor(0x57f287).setDescription(description);
}

export function errEmbed(description: string): EmbedBuilder {
  return new EmbedBuilder().setColor(0xed4245).setDescription(description);
}

export function infoEmbed(description: string): EmbedBuilder {
  return new EmbedBuilder().setColor(0x5865f2).setDescription(description);
}

export function warnEmbed(description: string): EmbedBuilder {
  return new EmbedBuilder().setColor(0xfee75c).setDescription(description);
}

// Embeds de log — para enviar nos canais de log
export function logEmbed(params: {
  title: string
  description: string
  color?: number
  fields?: { name: string; value: string; inline?: boolean }[]
  footer?: string
}): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setColor(params.color ?? 0x5865f2)
    .setTitle(params.title)
    .setDescription(params.description)
    .setTimestamp();

  if (params.fields?.length) embed.addFields(params.fields);
  if (params.footer) embed.setFooter({ text: params.footer });

  return embed;
}

// Cores semânticas para logs
export const LogColors = {
  OK: 0x57f287,       // verde
  WARN: 0xfee75c,     // amarelo
  ERROR: 0xed4245,    // vermelho
  INFO: 0x5865f2,     // azul
  NEUTRAL: 0x99aab5, // cinza
} as const;
```

- [ ] **Step 2: Criar script de migração de chaves no banco**

As chaves de `CHANNEL_KEYS` e `ROLE_KEYS` mudam de valores (ex: `'CHANNEL_LOGS_GENERAL'` → `'log-geral'`). É necessário migrar os dados existentes antes de trocar o código. Criar o arquivo `scripts/migrate-keys.ts`:

```typescript
// scripts/migrate-keys.ts
// Executa: npx tsx scripts/migrate-keys.ts
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

const CHANNEL_MAP: Record<string, string> = {
  'CHANNEL_LOGS_GENERAL':    'log-geral',
  'CHANNEL_WHITELIST_REVIEW': 'log-whitelist-review',
  'CHANNEL_RELEASE':          'log-liberacao',
  'CHANNEL_SERVER_INFO':      'canal-sugestoes',
  'CHANNEL_SUGGESTIONS':      'canal-sugestoes',
};

const ROLE_MAP: Record<string, string> = {
  'ROLE_VISITOR':      'role-visitante',
  'ROLE_APPROVED_AUTO': 'role-aprovado-auto',
  'ROLE_STAFF_REVIEW': 'role-staff',
  'ROLE_BAN':          'role-suspeito',
};

async function main() {
  for (const [oldKey, newKey] of Object.entries(CHANNEL_MAP)) {
    const updated = await prisma.channelConfig.updateMany({
      where: { key: oldKey },
      data: { key: newKey },
    });
    if (updated.count > 0) console.log(`ChannelConfig: ${oldKey} → ${newKey} (${updated.count} rows)`);
  }

  for (const [oldKey, newKey] of Object.entries(ROLE_MAP)) {
    const updated = await prisma.roleConfig.updateMany({
      where: { key: oldKey },
      data: { key: newKey },
    });
    if (updated.count > 0) console.log(`RoleConfig: ${oldKey} → ${newKey} (${updated.count} rows)`);
  }

  console.log('Migration complete.');
  await prisma.$disconnect();
}

main().catch(async (e) => { console.error(e); await prisma.$disconnect(); process.exit(1); });
```

- [ ] **Step 2b: Executar a migração de chaves (dev e produção)**

```bash
# Em dev:
npx tsx scripts/migrate-keys.ts

# Em produção (antes do deploy):
DATABASE_URL="postgres://..." npx tsx scripts/migrate-keys.ts
```

Esperado: linhas de log mostrando quantas rows foram atualizadas. Zero rows = banco já estava limpo (OK).

- [ ] **Step 3: Substituir `src/core/constants.ts` com todas as chaves**

```typescript
// src/core/constants.ts
export const CHANNEL_KEYS = {
  LOGS_GENERAL:       'log-geral',
  WHITELIST_REVIEW:   'log-whitelist-review',
  LOG_WHITELIST:      'log-whitelist',
  LOG_TICKETS:        'log-tickets',       // canal de log de tickets e transcripts
  LOG_SUGGESTIONS:    'log-sugestoes',
  LOG_BADGE:          'log-badge',
  LOG_BOOST:          'log-boost',
  LOG_RELEASE:        'log-liberacao',
  LOG_SUSPECT:        'log-suspeitos',
  SUGGESTIONS:        'canal-sugestoes',
  SUGGESTIONS_RESULT: 'canal-sugestoes-resultado',
} as const;

export const ROLE_KEYS = {
  VISITOR:        'role-visitante',
  APPROVED_AUTO:  'role-aprovado-auto',
  STAFF_REVIEW:   'role-staff',
  STAFF_RELEASE:  'role-staff-release',
  RELEASED:       'role-liberado',
  SUSPECT:        'role-suspeito',
} as const;

export type ChannelKey = typeof CHANNEL_KEYS[keyof typeof CHANNEL_KEYS];
export type RoleKey = typeof ROLE_KEYS[keyof typeof ROLE_KEYS];
```

- [ ] **Step 4: Corrigir referências às chaves antigas nos handlers existentes**

Após substituir o arquivo, `panel/handler.ts` e `whitelist/handler.ts` ainda referenciam as chaves pelos nomes antigos (`CHANNEL_KEYS.LOGS_GENERAL`, `CHANNEL_KEYS.WHITELIST_REVIEW`, `ROLE_KEYS.VISITOR`, `ROLE_KEYS.APPROVED_AUTO`, `ROLE_KEYS.STAFF_REVIEW`). Os nomes das constantes não mudaram — apenas seus valores internos — então **não há necessidade de alterar os handlers**. O TypeScript continuará compilando sem erros.

- [ ] **Step 5: Verificar compilação após substituição**

```bash
npx tsc --noEmit
```

Esperado: zero erros. Se houver erros de tipo, corrigi-los antes de continuar.

- [ ] **Step 6: Commit**

```bash
git add src/utils/embeds.ts src/core/constants.ts
git commit -m "feat: expand embeds and constants with all system keys"
```

---

## Task 8: Criar `src/core/registry.ts`

O registry importa todos os módulos e exporta arrays consolidados.

**Files:**
- Create: `src/core/registry.ts`

- [ ] **Step 1: Criar o registry**

```typescript
// src/core/registry.ts
// Importa todos os módulos e consolida commands, events e interactions.
// Ao adicionar um novo módulo, basta importá-lo aqui.

import type { BotModule } from './types.js';
import { panelModule } from '../modules/panel/module.js';
import { whitelistModule } from '../modules/whitelist/module.js';
import { logsModule } from '../modules/logs/module.js';

const modules: BotModule[] = [
  panelModule,
  whitelistModule,
  logsModule,
];

export const allCommands = modules.flatMap((m) => m.commands ?? []);
export const allEvents = modules.flatMap((m) => m.events ?? []);
export const allInteractions = modules.reduce<Record<string, any>>(
  (acc, m) => ({ ...acc, ...(m.interactions ?? {}) }),
  {},
);
```

Nota: os arquivos `module.ts` de cada módulo serão criados na Task 9.

- [ ] **Step 2: Commit (o registry ainda não funciona — os modules.ts serão criados a seguir)**

```bash
git add src/core/registry.ts
git commit -m "feat: add module registry (modules to be wired in next task)"
```

---

## Task 9: Criar `module.ts` para panel, whitelist e logs

Cada módulo expõe sua interface `BotModule` sem alterar a lógica interna dos handlers.

**Files:**
- Create: `src/modules/panel/module.ts`
- Create: `src/modules/whitelist/module.ts`
- Create: `src/modules/logs/module.ts`
- Modify: `src/modules/logs/audit.ts` (atualizar pushLogToChannel para embeds)

- [ ] **Step 1: Criar `src/modules/panel/module.ts`**

```typescript
// src/modules/panel/module.ts
import { SlashCommandBuilder } from 'discord.js';
import type { BotModule } from '../../core/types.js';
import { handleConfigCommand, handleConfigComponent } from './handler.js';

export const panelModule: BotModule = {
  commands: [
    {
      data: new SlashCommandBuilder()
        .setName('config')
        .setDescription('Abrir painel de configurações (admin).'),
      execute: handleConfigCommand,
    },
  ],
  interactions: {
    cfg: handleConfigComponent,
  },
};
```

- [ ] **Step 2: Atualizar assinaturas em `src/modules/panel/handler.ts`**

Fazer as seguintes alterações cirúrgicas no arquivo existente:

**2a. Adicionar imports necessários** — no topo, trocar:
```typescript
import {
  type ButtonInteraction,
  type ChannelSelectMenuInteraction,
  type Client,
  type CommandInteraction,
  type RoleSelectMenuInteraction,
  type StringSelectMenuInteraction,
  PermissionsBitField
} from 'discord.js';
```
por:
```typescript
import {
  type ButtonInteraction,
  type ChannelSelectMenuInteraction,
  type ChatInputCommandInteraction,
  type Client,
  type Interaction,
  type RoleSelectMenuInteraction,
  type StringSelectMenuInteraction,
  PermissionsBitField
} from 'discord.js';
```

**2b. Alterar assinatura de `handleConfigCommand`** — linha 35:
```typescript
// antes:
export async function handleConfigCommand(interaction: CommandInteraction) {

// depois:
export async function handleConfigCommand(interaction: ChatInputCommandInteraction, _client: Client) {
```

**2c. Alterar assinatura de `handleConfigComponent`** — substituir a assinatura atual (linhas 50-58):
```typescript
// antes:
export async function handleConfigComponent(
  client: Client,
  interaction:
    | StringSelectMenuInteraction
    | ButtonInteraction
    | RoleSelectMenuInteraction
    | ChannelSelectMenuInteraction
) {

// depois:
export async function handleConfigComponent(interaction: Interaction, client: Client) {
  if (
    !interaction.isStringSelectMenu() &&
    !interaction.isButton() &&
    !interaction.isRoleSelectMenu() &&
    !interaction.isChannelSelectMenu()
  ) return;
```

O restante do corpo da função permanece **idêntico** — as verificações de tipo já existem internamente via `interaction.isStringSelectMenu()`, `interaction.isButton()`, etc.

- [ ] **Step 2d: Verificar compilação após alterações no handler**

```bash
npx tsc --noEmit
```

Esperado: zero erros.

- [ ] **Step 3: Criar `src/modules/whitelist/module.ts`**

```typescript
// src/modules/whitelist/module.ts
import { SlashCommandBuilder } from 'discord.js';
import type { BotModule } from '../../core/types.js';
import {
  handleWhitelistCommand,
  handleWhitelistAutoButton,
  handleWhitelistReviewButton,
  handleWhitelistStaffModal,
} from './handler.js';
import type { Interaction, Client } from 'discord.js';

async function whitelistInteractionHandler(interaction: Interaction, client: Client) {
  if (interaction.isButton() && interaction.customId.startsWith('wl:auto:')) {
    await handleWhitelistAutoButton(client, interaction);
    return;
  }
  if (interaction.isButton() && interaction.customId.startsWith('wl:review:')) {
    await handleWhitelistReviewButton(client, interaction);
    return;
  }
  if (interaction.isModalSubmit() && interaction.customId === 'wl:staff:submit') {
    await handleWhitelistStaffModal(client, interaction);
    return;
  }
}

export const whitelistModule: BotModule = {
  commands: [
    {
      data: new SlashCommandBuilder()
        .setName('whitelist')
        .setDescription('Iniciar processo de whitelist.'),
      execute: (interaction, client) => handleWhitelistCommand(client, interaction),
    },
  ],
  interactions: {
    wl: whitelistInteractionHandler,
  },
};
```

- [ ] **Step 4: Atualizar `src/modules/logs/audit.ts` para usar logEmbed**

```typescript
// src/modules/logs/audit.ts
import { LogType } from '@prisma/client';
import type { Client, EmbedBuilder } from 'discord.js';
import { ChannelType } from 'discord.js';
import { prisma } from '../../db/prisma.js';
import { logEmbed } from '../../utils/embeds.js';

export async function writeAuditLog(params: {
  guildId: string;
  actorId?: string;
  type: LogType;
  description: string;
  payload?: string;
}) {
  await prisma.auditLog.create({ data: params });
}

export async function sendSegmentedLog(
  client: Client,
  guildId: string,
  channelKey: string,
  embed: EmbedBuilder,
): Promise<void> {
  const config = await prisma.channelConfig.findUnique({
    where: { guildId_key: { guildId, key: channelKey } },
  });

  if (!config) return;
  const guild = client.guilds.cache.get(guildId);
  if (!guild) return;

  const channel = await guild.channels.fetch(config.channelId).catch(() => null);
  if (!channel || channel.type !== ChannelType.GuildText) return;

  await channel.send({ embeds: [embed] }).catch(() => null);
}

// Manter pushLogToChannel como wrapper de compatibilidade para código existente
export async function pushLogToChannel(
  client: Client,
  guildId: string,
  message: string,
): Promise<void> {
  const embed = logEmbed({ title: 'Log', description: message });
  await sendSegmentedLog(client, guildId, 'log-geral', embed);
}
```

- [ ] **Step 5: Criar `src/modules/logs/module.ts`**

```typescript
// src/modules/logs/module.ts
import type { BotModule } from '../../core/types.js';

// O módulo de logs não tem slash commands nem interaction handlers próprios.
// Apenas exporta events para listeners futuros (badge, boost — Fase 4).
export const logsModule: BotModule = {
  commands: [],
  events: [],
  interactions: {},
};
```

- [ ] **Step 6: Commit**

```bash
git add src/modules/panel/module.ts src/modules/whitelist/module.ts \
        src/modules/logs/module.ts src/modules/logs/audit.ts \
        src/modules/panel/handler.ts
git commit -m "feat: wire modules to BotModule interface"
```

---

## Task 10: Criar novo `src/index.ts` e remover `discord.ts`

Substituir `src/core/discord.ts` pelo novo sistema de boot modular.

**Files:**
- Modify: `src/index.ts`
- Delete: `src/core/discord.ts`
- Create: `src/core/boot.ts` (lógica de inicialização do bot)

- [ ] **Step 1: Criar `src/core/boot.ts`**

```typescript
// src/core/boot.ts
import type { Client } from 'discord.js';
import { ensureGuildSettings } from './guildSettings.js';
import { prisma } from '../db/prisma.js';
import { LogType, SubmissionStatus } from '@prisma/client';
import { ROLE_KEYS } from './constants.js';
import { writeAuditLog, sendSegmentedLog } from '../modules/logs/audit.js';
import { logEmbed, LogColors } from '../utils/embeds.js';
import { registerCommands } from './CommandLoader.js';
import { registerEvents } from './EventLoader.js';
import { InteractionRouter } from './InteractionRouter.js';
import { allCommands, allEvents, allInteractions } from './registry.js';
import { env } from '../config/env.js';

export async function startBot(client: Client): Promise<void> {
  // Registrar events dos módulos
  registerEvents(client, allEvents);

  // Registrar eventos de ciclo de vida do bot
  client.once('ready', async () => {
    if (!client.user) return;
    console.log(`✅ Bot online como ${client.user.tag}`);

    await registerCommands(client, allCommands);

    for (const guild of client.guilds.cache.values()) {
      await ensureGuildSettings(guild.id, guild.name);
    }
  });

  // Autorole
  client.on('guildMemberAdd', async (member) => {
    const settings = await ensureGuildSettings(member.guild.id, member.guild.name);
    if (!settings.autoroleEnabled) return;

    const roleCfg = await prisma.roleConfig.findUnique({
      where: { guildId_key: { guildId: member.guild.id, key: ROLE_KEYS.VISITOR } },
    });
    if (!roleCfg) return;

    await member.roles.add(roleCfg.roleId).catch(() => null);
    await writeAuditLog({
      guildId: member.guild.id,
      actorId: member.id,
      type: LogType.MEMBER_AUTOROLE,
      description: `Autorole aplicado em ${member.user.tag}`,
    });

    await sendSegmentedLog(client, member.guild.id, 'log-geral',
      logEmbed({
        title: '👤 Autorole',
        description: `<@${member.id}> entrou e recebeu o cargo visitante.`,
        color: LogColors.INFO,
      }),
    );
  });

  // Revogação de WL ao sair
  client.on('guildMemberRemove', async (member) => {
    // Guard: com Partials.GuildMember ativo, member.user pode ser null
    if (!member.user) return;
    const settings = await ensureGuildSettings(member.guild.id, member.guild.name);
    if (!settings.removeWlOnLeaveEnabled) return;

    await prisma.whitelistSubmission.updateMany({
      where: { guildId: member.guild.id, userId: member.id, status: SubmissionStatus.APPROVED },
      data: { status: SubmissionStatus.REJECTED, reviewedById: 'SYSTEM', reviewedAt: new Date() },
    });

    await sendSegmentedLog(client, member.guild.id, 'log-whitelist',
      logEmbed({
        title: '🚪 WL Revogada',
        description: `${member.user.tag} saiu do servidor. WL aprovada foi revogada.`,
        color: LogColors.WARN,
      }),
    );
  });

  // Interaction routing
  const router = new InteractionRouter();

  for (const [prefix, handler] of Object.entries(allInteractions)) {
    router.registerInteraction(prefix, handler);
  }
  for (const command of allCommands) {
    router.registerCommand(command.data.name, command.execute);
  }

  client.on('interactionCreate', async (interaction) => {
    await router.handle(interaction, client);
  });

  await client.login(env.DISCORD_TOKEN);
}
```

- [ ] **Step 2: Atualizar `src/index.ts`**

```typescript
// src/index.ts
import './config/env.js';
import { client } from './core/client.js';
import { prisma } from './db/prisma.js';
import { startBot } from './core/boot.js';

startBot(client).catch(async (error) => {
  console.error('Falha ao iniciar bot', error);
  await prisma.$disconnect();
  process.exit(1);
});

process.on('SIGINT', async () => {
  await prisma.$disconnect();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  await prisma.$disconnect();
  process.exit(0);
});
```

- [ ] **Step 3: Deletar `src/core/discord.ts`**

```bash
rm src/core/discord.ts
```

- [ ] **Step 4: Verificar que o TypeScript compila sem erros**

```bash
npx tsc --noEmit
```

Esperado: sem erros. Se houver erros de tipo, corrigi-los antes de continuar.

- [ ] **Step 5: Rodar todos os testes**

```bash
npx vitest run
```

Esperado: todos os testes passam.

- [ ] **Step 6: Smoke test manual — iniciar o bot**

```bash
npm run dev
```

Esperado no terminal:
```
✅ Bot online como [nome-do-bot]
📡 X event handlers registrados
⚡ 2 slash commands registrados no guild [nome]
```

Testar no Discord:
- `/config` → painel aparece (ephemeral)
- `/whitelist` → fluxo funciona (AUTO ou STAFF conforme configurado)

- [ ] **Step 7: Commit final da Fase 0**

```bash
git add src/core/boot.ts src/index.ts
git rm src/core/discord.ts
git commit -m "feat: phase 0 complete — modular CommandLoader/EventLoader/InteractionRouter"
```

---

## Resumo da Fase 0

Após conclusão:
- `discord.ts` deletado — substituído por `client.ts` + `boot.ts` + `registry.ts`
- Novos módulos adicionam apenas um `module.ts` e são registrados em `registry.ts`
- Guards centralizados em `Permissions.ts`
- ConfigSession com timeout de 5min pronto para uso na Fase 1
- `sendSegmentedLog` para logs com embed
- Todos os testes passando

**Próxima fase:** `2026-03-18-fase-1-config-paginado.md`
