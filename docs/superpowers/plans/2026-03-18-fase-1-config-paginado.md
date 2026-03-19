# NovaVitta — Fase 1: Config Paginado Completo

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Substituir o painel `/config` flat por um painel paginado com 10 categorias, adicionar criptografia AES-256-GCM para credenciais FiveM DB, e preparar o schema Prisma para todos os sistemas futuros.

**Architecture:** Cada categoria do painel vive em `src/modules/panel/pages/<página>.ts`. O `handler.ts` é o dispatcher central que roteia por `customId` e gerencia sessões com ConfigSessionManager (timeout 5min). CustomId convention: `cfg:page:<nome>` para navegação, `cfg:<página>:<action>:<...>` para interações dentro de cada página. Modais retornam confirmação ephemeral; o usuário usa ← Voltar para ver o painel atualizado.

**Tech Stack:** discord.js v14 (ActionRowBuilder, ModalBuilder, TextInputBuilder, RoleSelectMenuBuilder, ChannelSelectMenuBuilder), Prisma, Node.js `crypto` (AES-256-GCM), Vitest

---

## Mapa de Arquivos

| Ação | Arquivo | Responsabilidade |
|---|---|---|
| Modify | `prisma/schema.prisma` | Novos campos em GuildSettings + 5 novos models + 3 novos enums + 13 novos LogTypes |
| Modify | `src/config/env.ts` | Adicionar ENCRYPTION_KEY (64 hex chars → Buffer) |
| Modify | `.env.example` | Documentar ENCRYPTION_KEY |
| Create | `src/utils/crypto.ts` | AES-256-GCM encrypt/decrypt |
| Create | `tests/utils/crypto.test.ts` | Testes de criptografia |
| Modify | `src/modules/panel/components.ts` | Substituir pelo menu principal com 10 botões |
| Modify | `src/modules/panel/handler.ts` | Dispatcher central com session management e roteamento por página |
| Create | `src/modules/panel/pages/geral.ts` | Whitelist mode, autorole, remove-wl, % aprovação |
| Create | `src/modules/panel/pages/cargos.ts` | Cargos: visitante, aprovado-auto, staff, suspeito |
| Create | `src/modules/panel/pages/canais.ts` | 8 canais de log em 2 sub-páginas |
| Create | `src/modules/panel/pages/fivemdb.ts` | Estrutura DB + credenciais via modal |
| Create | `src/modules/panel/pages/servidor.ts` | Código CFX via modal |
| Create | `src/modules/panel/pages/liberacao.ts` | Cargo liberado, staff release, canal liberação |
| Create | `src/modules/panel/pages/badge.ts` | Badge roles (multi-select) |
| Create | `src/modules/panel/pages/tickets.ts` | Timeout inatividade + canal transcript |
| Create | `src/modules/panel/pages/sugestoes.ts` | Canais sugestão + threshold votos |
| Create | `src/modules/panel/pages/perfil.ts` | Avatar, banner e nome do bot via modais |

---

## CustomId Convention (LEIA ANTES DE IMPLEMENTAR)

- **Navegação:** `cfg:page:<nome>` — ex: `cfg:page:geral`, `cfg:page:menu`
- **Interações dentro de uma página:** `cfg:<página>:<action>` — ex: `cfg:geral:toggle:autorole`, `cfg:cargos:role:visitor`
- **Botão que abre modal:** `cfg:<página>:open_modal:<campo>` — ex: `cfg:geral:open_modal:wl_percent`
- **Submit de modal:** `cfg:<página>:modal:<campo>` — ex: `cfg:geral:modal:wl_percent`

O InteractionRouter roteia pelo primeiro segmento (`cfg`) para `handleConfigComponent`. Dentro do handler, `parts[1]` identifica a página/action, `parts[2]` identifica a sub-action.

---

## Task 1: Prisma Schema — Novos Campos e Models

**Files:**
- Modify: `prisma/schema.prisma`

- [ ] **Step 1: Adicionar novos campos ao `GuildSettings`**

Localizar o `model GuildSettings` no schema e adicionar os campos abaixo após a linha `suspiciousMode String @default("ROLE")`:

```prisma
  fivemDbStructure      String?
  fivemDbHost           String?
  fivemDbPort           Int?     @default(3306)
  fivemDbUser           String?
  fivemDbPassEnc        String?
  fivemDbName           String?
  fivemCfxCode          String?
  ticketInactivityHours Int      @default(24)
  suggestionMinVotes    Int      @default(5)
```

Adicionar também as novas relações ao final do `model GuildSettings` (após `logs AuditLog[]`):

```prisma
  ticketCategories      TicketCategory[]
  tickets               Ticket[]
  suggestions           Suggestion[]
  releases              ReleaseEntry[]
  boostLogs             BoostLog[]
```

- [ ] **Step 2: Atualizar o enum `LogType`**

Substituir o enum `LogType` existente por:

```prisma
enum LogType {
  CONFIG_CHANGE
  WHITELIST_SUBMITTED
  WHITELIST_APPROVED
  WHITELIST_REJECTED
  MEMBER_AUTOROLE
  RELEASE_EVENT
  SYSTEM_EVENT
  TICKET_OPENED
  TICKET_CLOSED
  SUGGESTION_CREATED
  SUGGESTION_APPROVED
  SUGGESTION_REJECTED
  RELEASE_DONE
  SUSPECT_ADDED
  SUSPECT_REMOVED
  BADGE_ROLE_ADDED
  BADGE_ROLE_REMOVED
  BOOST_STARTED
  BOOST_ENDED
  BOT_PROFILE_CHANGED
}
```

- [ ] **Step 3: Adicionar novos enums e models ao final do schema**

Adicionar após o último model existente:

```prisma
enum TicketStatus {
  OPEN
  AWAITING_USER
  CLOSED
}

enum SuggestionStatus {
  PENDING
  APPROVED
  REJECTED
}

enum BoostAction {
  START
  END
}

model TicketCategory {
  id      String  @id @default(cuid())
  guildId String
  label   String
  emoji   String?
  order   Int
  guild   GuildSettings @relation(fields: [guildId], references: [id], onDelete: Cascade)
  tickets Ticket[]
  @@unique([guildId, order])
}

model Ticket {
  id           String       @id @default(cuid())
  guildId      String
  userId       String
  channelId    String
  categoryId   String
  status       TicketStatus @default(OPEN)
  lastActivity DateTime     @default(now())
  createdAt    DateTime     @default(now())
  closedAt     DateTime?
  closedById   String?
  guild        GuildSettings  @relation(fields: [guildId], references: [id], onDelete: Cascade)
  category     TicketCategory @relation(fields: [categoryId], references: [id])
  @@index([guildId, status])
}

model Suggestion {
  id           String           @id @default(cuid())
  guildId      String
  userId       String
  content      String
  messageId    String?
  upvotes      Int              @default(0)
  downvotes    Int              @default(0)
  status       SuggestionStatus @default(PENDING)
  reviewedById String?
  reviewNote   String?
  createdAt    DateTime         @default(now())
  guild        GuildSettings    @relation(fields: [guildId], references: [id], onDelete: Cascade)
  @@index([guildId, status])
}

model ReleaseEntry {
  id           String   @id @default(cuid())
  guildId      String
  userId       String
  discordTag   String
  hexId        String
  releasedById String
  releasedAt   DateTime @default(now())
  guild        GuildSettings @relation(fields: [guildId], references: [id], onDelete: Cascade)
  @@index([guildId, userId])
}

model BoostLog {
  id           String      @id @default(cuid())
  guildId      String
  userId       String
  action       BoostAction
  boostedSince DateTime?
  detectedAt   DateTime    @default(now())
  guild        GuildSettings @relation(fields: [guildId], references: [id], onDelete: Cascade)
}
```

- [ ] **Step 4: Executar migration**

```bash
npx prisma migrate dev --name fase1-new-models
```

Esperado: migration criada e aplicada. Se o banco não estiver rodando: `docker compose up -d` primeiro.

- [ ] **Step 5: Regenerar cliente Prisma**

```bash
npx prisma generate
```

- [ ] **Step 6: Verificar compilação TypeScript**

```bash
npx tsc --noEmit
```

Esperado: zero erros. O erro pré-existente em `Permissions.ts` sobre `fivemDbHost`/`fivemDbStructure` deve desaparecer agora.

- [ ] **Step 7: Rodar testes**

```bash
npm test
```

Esperado: 20 testes passando.

- [ ] **Step 8: Commit**

```bash
git add prisma/schema.prisma prisma/migrations/
git commit -m "feat: Fase 1 Prisma schema (fivemDb fields, ticket, suggestion, release, boost models)"
```

---

## Task 2: crypto.ts + ENCRYPTION_KEY

**Files:**
- Modify: `src/config/env.ts`
- Modify: `.env.example`
- Create: `src/utils/crypto.ts`
- Create: `tests/utils/crypto.test.ts`

- [ ] **Step 1: Escrever teste de criptografia**

```typescript
// tests/utils/crypto.test.ts
import { describe, it, expect } from 'vitest';
import { encrypt, decrypt } from '../../src/utils/crypto.js';

const KEY = Buffer.alloc(32, 0x42); // 32 bytes de teste

describe('crypto', () => {
  it('encrypt + decrypt retorna o texto original', () => {
    const original = 'minha-senha-secreta';
    expect(decrypt(encrypt(original, KEY), KEY)).toBe(original);
  });

  it('duas encriptações do mesmo texto produzem ciphertexts diferentes (IV aleatório)', () => {
    const text = 'texto-repetido';
    expect(encrypt(text, KEY)).not.toBe(encrypt(text, KEY));
  });

  it('decrypt com chave errada lança erro', () => {
    const wrongKey = Buffer.alloc(32, 0x99);
    expect(() => decrypt(encrypt('segredo', KEY), wrongKey)).toThrow();
  });

  it('trata string vazia corretamente', () => {
    expect(decrypt(encrypt('', KEY), KEY)).toBe('');
  });
});
```

- [ ] **Step 2: Verificar que o teste falha**

```bash
npm test -- tests/utils/crypto.test.ts
```

Esperado: FAIL (módulo não encontrado).

- [ ] **Step 3: Criar `src/utils/crypto.ts`**

```typescript
// src/utils/crypto.ts
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

const ALGO = 'aes-256-gcm';

export function encrypt(text: string, key: Buffer): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv(ALGO, key, iv);
  const encrypted = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, encrypted]).toString('base64');
}

export function decrypt(encoded: string, key: Buffer): string {
  const buf = Buffer.from(encoded, 'base64');
  const iv = buf.subarray(0, 12);
  const tag = buf.subarray(12, 28);
  const encrypted = buf.subarray(28);
  const decipher = createDecipheriv(ALGO, key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');
}
```

- [ ] **Step 4: Verificar que o teste passa**

```bash
npm test -- tests/utils/crypto.test.ts
```

Esperado: 4 testes passando.

- [ ] **Step 5: Atualizar `src/config/env.ts`**

```typescript
// src/config/env.ts
import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  DISCORD_TOKEN: z.string().min(1),
  DISCORD_CLIENT_ID: z.string().min(1),
  DISCORD_GUILD_ID: z.string().min(1).optional(),
  DATABASE_URL: z.string().min(1),
  PANEL_SECRET: z.string().min(1),
  ENCRYPTION_KEY: z
    .string()
    .length(64, 'ENCRYPTION_KEY deve ter 64 caracteres hex (32 bytes)')
    .transform((s) => Buffer.from(s, 'hex')),
});

export const env = envSchema.parse(process.env);
```

- [ ] **Step 6: Atualizar `.env.example`**

Adicionar ao final do arquivo:

```
ENCRYPTION_KEY=0000000000000000000000000000000000000000000000000000000000000000
```

- [ ] **Step 7: Adicionar ENCRYPTION_KEY ao `.env` local**

Gerar valor seguro:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Copiar o output e adicionar ao `.env`:

```
ENCRYPTION_KEY=<output-do-comando-acima>
```

- [ ] **Step 8: Rodar todos os testes**

```bash
npm test
```

Esperado: 24 testes passando (20 existentes + 4 novos).

- [ ] **Step 9: Commit**

```bash
git add src/utils/crypto.ts tests/utils/crypto.test.ts src/config/env.ts .env.example
git commit -m "feat: AES-256-GCM crypto util + ENCRYPTION_KEY env var"
```

---

## Task 3: Panel — Menu Principal + Refactor do Handler

**Files:**
- Modify: `src/modules/panel/components.ts`
- Modify: `src/modules/panel/handler.ts`

O `components.ts` passa a construir o menu principal com 10 botões. O `handler.ts` passa a ser o dispatcher central com gestão de sessão.

**Nota importante:** As páginas individuais (`pages/*.ts`) serão criadas nas Tasks 4-13. O handler importa esses arquivos — eles ainda não existem. O TypeScript dará erros de módulo não encontrado até que as páginas sejam criadas. É esperado e aceitável durante a implementação incremental. A compilação deve funcionar ao final da Task 13.

- [ ] **Step 1: Substituir `src/modules/panel/components.ts`**

```typescript
// src/modules/panel/components.ts
import { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } from 'discord.js';

export function buildMainMenuEmbed(): EmbedBuilder {
  return new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle('⚙️ Painel de Configuração — NovaVitta')
    .setDescription(
      'Selecione uma categoria para configurar.\n\n' +
      '> ⚙️ **Geral** — Whitelist, autorole, % aprovação\n' +
      '> 🎭 **Cargos** — Visitante, aprovado, staff, suspeito\n' +
      '> 📋 **Canais de Log** — Todos os 8 canais de log\n' +
      '> 🎮 **FiveM DB** — Estrutura e credenciais\n' +
      '> 🌐 **Servidor** — Código CFX\n' +
      '> 🏅 **Badge Roles** — Cargos monitorados como conquistas\n' +
      '> 🎫 **Tickets** — Timeout e canal de transcript\n' +
      '> 💡 **Sugestões** — Canais e threshold de votos\n' +
      '> 🔐 **Liberação** — Cargos e canal de liberação\n' +
      '> 🤖 **Perfil do Bot** — Avatar, banner, nome'
    )
    .setFooter({ text: 'Sessão expira em 5 minutos de inatividade.' });
}

export function buildMainMenuComponents() {
  const row1 = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId('cfg:page:geral').setLabel('⚙️ Geral').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('cfg:page:cargos').setLabel('🎭 Cargos').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('cfg:page:canais').setLabel('📋 Canais').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('cfg:page:fivemdb').setLabel('🎮 FiveM DB').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('cfg:page:servidor').setLabel('🌐 Servidor').setStyle(ButtonStyle.Primary),
  );
  const row2 = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId('cfg:page:badge').setLabel('🏅 Badge Roles').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('cfg:page:tickets').setLabel('🎫 Tickets').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('cfg:page:sugestoes').setLabel('💡 Sugestões').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('cfg:page:liberacao').setLabel('🔐 Liberação').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('cfg:page:perfil').setLabel('🤖 Perfil Bot').setStyle(ButtonStyle.Secondary),
  );
  return [row1, row2];
}
```

- [ ] **Step 2: Substituir `src/modules/panel/handler.ts`**

```typescript
// src/modules/panel/handler.ts
import {
  type ChatInputCommandInteraction,
  type Client,
  type Interaction,
  PermissionsBitField,
} from 'discord.js';
import { ensureGuildSettings } from '../../core/guildSettings.js';
import { configSessions } from '../../utils/ConfigSession.js';
import { errEmbed, warnEmbed } from '../../utils/embeds.js';
import { buildMainMenuEmbed, buildMainMenuComponents } from './components.js';
import { showGeralPage, handleGeralInteraction } from './pages/geral.js';
import { showCargosPage, handleCargosInteraction } from './pages/cargos.js';
import { showCanaisPage, handleCanaisInteraction } from './pages/canais.js';
import { showFivemDbPage, handleFivemDbInteraction } from './pages/fivemdb.js';
import { showServidorPage, handleServidorInteraction } from './pages/servidor.js';
import { showBadgePage, handleBadgeInteraction } from './pages/badge.js';
import { showTicketsPage, handleTicketsInteraction } from './pages/tickets.js';
import { showSugestoesPage, handleSugestoesInteraction } from './pages/sugestoes.js';
import { showLiberacaoPage, handleLiberacaoInteraction } from './pages/liberacao.js';
import { showPerfilPage, handlePerfilInteraction } from './pages/perfil.js';

/** Contexto partilhado pelas páginas para editar a resposta do painel */
export type PanelContext = {
  guildId: string;
  guildName: string;
  editReply: (data: any) => Promise<any>;
};

function hasAdmin(interaction: ChatInputCommandInteraction): boolean {
  if (!interaction.inGuild() || !interaction.memberPermissions) return false;
  return interaction.memberPermissions.has(PermissionsBitField.Flags.Administrator);
}

export async function showMainMenu(ctx: PanelContext): Promise<void> {
  await ensureGuildSettings(ctx.guildId, ctx.guildName);
  await ctx.editReply({
    embeds: [buildMainMenuEmbed()],
    components: buildMainMenuComponents(),
  });
}

export async function handleConfigCommand(
  interaction: ChatInputCommandInteraction,
  client: Client,
): Promise<void> {
  if (!interaction.guildId || !interaction.guild) return;
  if (!hasAdmin(interaction)) {
    await interaction.reply({
      embeds: [errEmbed('Você precisa de permissão de Administrador.')],
      ephemeral: true,
    });
    return;
  }

  await interaction.deferReply({ ephemeral: true });

  // Cria sessão — callback de expiração edita o painel para mostrar sessão encerrada
  configSessions.create(interaction.guildId, interaction.user.id, async () => {
    try {
      await interaction.editReply({
        embeds: [warnEmbed('⏰ Sessão expirada. Use /config novamente para reabrir o painel.')],
        components: [],
      });
    } catch { /* token do interaction pode ter expirado (>15min) */ }
  });

  await showMainMenu({
    guildId: interaction.guildId,
    guildName: interaction.guild.name,
    editReply: interaction.editReply.bind(interaction),
  });
}

export async function handleConfigComponent(
  interaction: Interaction,
  client: Client,
): Promise<void> {
  // Aceita: botões, selects, modal submits (todos com prefixo cfg:)
  if (
    !interaction.isButton() &&
    !interaction.isStringSelectMenu() &&
    !interaction.isRoleSelectMenu() &&
    !interaction.isChannelSelectMenu() &&
    !interaction.isModalSubmit()
  ) return;

  if (!interaction.guildId || !interaction.guild) return;

  // Modal submits não verificam sessão (modal foi aberto dentro da sessão)
  if (!interaction.isModalSubmit()) {
    if (!configSessions.has(interaction.guildId, interaction.user.id)) {
      await interaction.reply({
        embeds: [errEmbed('⏰ Sessão expirada. Use /config novamente.')],
        ephemeral: true,
      });
      return;
    }
    configSessions.refresh(interaction.guildId, interaction.user.id);
  }

  const customId = (interaction as any).customId as string;
  const parts = customId.split(':');
  // parts[0] = 'cfg', parts[1] = section/page

  // Navegação entre páginas
  if (parts[1] === 'page' && interaction.isButton()) {
    await interaction.deferUpdate();
    const ctx: PanelContext = {
      guildId: interaction.guildId,
      guildName: interaction.guild.name,
      editReply: interaction.editReply.bind(interaction),
    };

    switch (parts[2]) {
      case 'menu':      return showMainMenu(ctx);
      case 'geral':     return showGeralPage(ctx);
      case 'cargos':    return showCargosPage(ctx);
      case 'canais':    return showCanaisPage(ctx, 1);
      case 'canais2':   return showCanaisPage(ctx, 2);
      case 'fivemdb':   return showFivemDbPage(ctx);
      case 'servidor':  return showServidorPage(ctx);
      case 'badge':     return showBadgePage(ctx);
      case 'tickets':   return showTicketsPage(ctx);
      case 'sugestoes': return showSugestoesPage(ctx);
      case 'liberacao': return showLiberacaoPage(ctx);
      case 'perfil':    return showPerfilPage(ctx);
    }
    return;
  }

  // Despachar para o handler da página correta pelo segundo segmento do customId
  const page = parts[1];
  const ctx: PanelContext = {
    guildId: interaction.guildId,
    guildName: interaction.guild.name,
    editReply: interaction.editReply.bind(interaction),
  };

  if (page === 'geral')     return handleGeralInteraction(interaction, ctx, client);
  if (page === 'cargos')    return handleCargosInteraction(interaction, ctx, client);
  if (page === 'canais')    return handleCanaisInteraction(interaction, ctx, client);
  if (page === 'fivemdb')   return handleFivemDbInteraction(interaction, ctx, client);
  if (page === 'servidor')  return handleServidorInteraction(interaction, ctx, client);
  if (page === 'badge')     return handleBadgeInteraction(interaction, ctx, client);
  if (page === 'tickets')   return handleTicketsInteraction(interaction, ctx, client);
  if (page === 'sugestoes') return handleSugestoesInteraction(interaction, ctx, client);
  if (page === 'liberacao') return handleLiberacaoInteraction(interaction, ctx, client);
  if (page === 'perfil')    return handlePerfilInteraction(interaction, ctx, client);
}
```

- [ ] **Step 3: Commit parcial (handler + components)**

```bash
git add src/modules/panel/handler.ts src/modules/panel/components.ts
git commit -m "feat: paginated panel dispatcher + main menu (pages to follow)"
```

---

## Task 4: Página Geral

**Files:**
- Create: `src/modules/panel/pages/geral.ts`

CustomIds usados:
- `cfg:geral:set:wl_mode` — StringSelectMenu: whitelist mode
- `cfg:geral:toggle:autorole` — Button: toggle autorole
- `cfg:geral:toggle:remove_wl` — Button: toggle remove WL
- `cfg:geral:open_modal:wl_percent` — Button: abre modal % aprovação
- `cfg:geral:modal:wl_percent` — ModalSubmit: salva % aprovação

- [ ] **Step 1: Criar `src/modules/panel/pages/geral.ts`**

```typescript
// src/modules/panel/pages/geral.ts
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  ModalBuilder,
  StringSelectMenuBuilder,
  TextInputBuilder,
  TextInputStyle,
  type Client,
  type Interaction,
} from 'discord.js';
import { WhitelistMode } from '@prisma/client';
import { prisma } from '../../../db/prisma.js';
import { ensureGuildSettings } from '../../../core/guildSettings.js';
import { writeAuditLog, sendSegmentedLog } from '../../logs/audit.js';
import { logEmbed, LogColors, errEmbed } from '../../../utils/embeds.js';
import { CHANNEL_KEYS } from '../../../core/constants.js';
import { LogType } from '@prisma/client';
import type { PanelContext } from '../handler.js';

function buildGeralEmbed(settings: Awaited<ReturnType<typeof ensureGuildSettings>>): EmbedBuilder {
  const modeLabels: Record<WhitelistMode, string> = {
    AUTO: 'Automática (quiz)',
    STAFF: 'Análise por Staff',
    RELEASE_ONLY: 'Apenas Liberação',
  };
  return new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle('⚙️ Configurações Gerais')
    .addFields(
      { name: 'Modo Whitelist', value: modeLabels[settings.whitelistMode], inline: true },
      { name: '% Aprovação', value: `${settings.whitelistPassPercent}%`, inline: true },
      { name: 'Autorole', value: settings.autoroleEnabled ? '✅ Ativo' : '❌ Desativado', inline: true },
      { name: 'Remover WL ao Sair', value: settings.removeWlOnLeaveEnabled ? '✅ Ativo' : '❌ Desativado', inline: true },
    );
}

function buildGeralComponents(settings: Awaited<ReturnType<typeof ensureGuildSettings>>) {
  const modeSelect = new StringSelectMenuBuilder()
    .setCustomId('cfg:geral:set:wl_mode')
    .setPlaceholder(`Modo atual: ${settings.whitelistMode}`)
    .addOptions([
      { label: '🤖 Whitelist Automática (quiz)', value: 'AUTO' },
      { label: '👤 Análise por Staff', value: 'STAFF' },
      { label: '🔑 Apenas Liberação', value: 'RELEASE_ONLY' },
    ]);

  const toggleRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId('cfg:geral:toggle:autorole')
      .setLabel(settings.autoroleEnabled ? '✅ Autorole: ON' : '❌ Autorole: OFF')
      .setStyle(settings.autoroleEnabled ? ButtonStyle.Success : ButtonStyle.Danger),
    new ButtonBuilder()
      .setCustomId('cfg:geral:toggle:remove_wl')
      .setLabel(settings.removeWlOnLeaveEnabled ? '✅ Remover WL ao Sair: ON' : '❌ Remover WL ao Sair: OFF')
      .setStyle(settings.removeWlOnLeaveEnabled ? ButtonStyle.Success : ButtonStyle.Danger),
    new ButtonBuilder()
      .setCustomId('cfg:geral:open_modal:wl_percent')
      .setLabel(`📊 % Aprovação: ${settings.whitelistPassPercent}%`)
      .setStyle(ButtonStyle.Secondary),
  );

  const backRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId('cfg:page:menu').setLabel('← Voltar').setStyle(ButtonStyle.Secondary),
  );

  return [
    new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(modeSelect),
    toggleRow,
    backRow,
  ];
}

export async function showGeralPage(ctx: PanelContext): Promise<void> {
  const settings = await ensureGuildSettings(ctx.guildId, ctx.guildName);
  await ctx.editReply({
    embeds: [buildGeralEmbed(settings)],
    components: buildGeralComponents(settings),
  });
}

export async function handleGeralInteraction(
  interaction: Interaction,
  ctx: PanelContext,
  client: Client,
): Promise<void> {
  if (!(interaction as any).customId?.startsWith('cfg:geral:')) return;
  const parts = (interaction as any).customId.split(':');
  const action = parts[2]; // 'set', 'toggle', 'open_modal', 'modal'

  // StringSelect: WL Mode
  if (action === 'set' && parts[3] === 'wl_mode' && interaction.isStringSelectMenu()) {
    const mode = interaction.values[0] as WhitelistMode;
    await prisma.guildSettings.update({ where: { id: ctx.guildId }, data: { whitelistMode: mode } });
    await writeAuditLog({ guildId: ctx.guildId, actorId: interaction.user.id, type: LogType.CONFIG_CHANGE, description: `Modo WL alterado para ${mode}` });
    await interaction.deferUpdate();
    await showGeralPage(ctx);
    await sendSegmentedLog(client, ctx.guildId, CHANNEL_KEYS.LOGS_GENERAL,
      logEmbed({ title: '⚙️ Config Alterada', description: `<@${interaction.user.id}> alterou modo da whitelist para **${mode}**.`, color: LogColors.INFO }),
    );
    return;
  }

  // Button: Toggle
  if (action === 'toggle' && interaction.isButton()) {
    const field = parts[3]; // 'autorole' ou 'remove_wl'
    const current = await prisma.guildSettings.findUniqueOrThrow({ where: { id: ctx.guildId } });
    if (field === 'autorole') {
      await prisma.guildSettings.update({ where: { id: ctx.guildId }, data: { autoroleEnabled: !current.autoroleEnabled } });
    } else if (field === 'remove_wl') {
      await prisma.guildSettings.update({ where: { id: ctx.guildId }, data: { removeWlOnLeaveEnabled: !current.removeWlOnLeaveEnabled } });
    }
    await writeAuditLog({ guildId: ctx.guildId, actorId: interaction.user.id, type: LogType.CONFIG_CHANGE, description: `Toggle ${field} alterado` });
    await interaction.deferUpdate();
    await showGeralPage(ctx);
    return;
  }

  // Button: abrir modal % aprovação
  if (action === 'open_modal' && parts[3] === 'wl_percent' && interaction.isButton()) {
    const settings = await ensureGuildSettings(ctx.guildId, ctx.guildName);
    await interaction.showModal(
      new ModalBuilder()
        .setCustomId('cfg:geral:modal:wl_percent')
        .setTitle('% de Aprovação na Whitelist')
        .addComponents(
          new ActionRowBuilder<TextInputBuilder>().addComponents(
            new TextInputBuilder()
              .setCustomId('percent')
              .setLabel('Percentual mínimo para aprovação (1–100)')
              .setStyle(TextInputStyle.Short)
              .setRequired(true)
              .setPlaceholder(`Atual: ${settings.whitelistPassPercent}`)
              .setMinLength(1)
              .setMaxLength(3),
          ),
        ),
    );
    return;
  }

  // ModalSubmit: salvar % aprovação
  if (action === 'modal' && parts[3] === 'wl_percent' && interaction.isModalSubmit()) {
    const raw = interaction.fields.getTextInputValue('percent');
    const percent = parseInt(raw, 10);
    if (isNaN(percent) || percent < 1 || percent > 100) {
      await interaction.reply({ embeds: [errEmbed('Valor inválido. Digite um número entre 1 e 100.')], ephemeral: true });
      return;
    }
    await prisma.guildSettings.update({ where: { id: ctx.guildId }, data: { whitelistPassPercent: percent } });
    await writeAuditLog({ guildId: ctx.guildId, actorId: interaction.user.id, type: LogType.CONFIG_CHANGE, description: `% WL alterado para ${percent}%` });
    await interaction.reply({ content: `✅ % de aprovação definida como **${percent}%**. Clique em ← Voltar para ver o painel atualizado.`, ephemeral: true });
    return;
  }
}
```

- [ ] **Step 2: Rodar testes**

```bash
npm test
```

Esperado: 24 testes passando (as novas páginas não têm testes de unidade — testadas via smoke test ao final).

- [ ] **Step 3: Commit**

```bash
git add src/modules/panel/pages/geral.ts
git commit -m "feat: panel Geral page (wl mode, toggles, wl percent modal)"
```

---

## Task 5: Página Cargos

**Files:**
- Create: `src/modules/panel/pages/cargos.ts`

CustomIds:
- `cfg:cargos:role:visitor` — RoleSelect: cargo visitante
- `cfg:cargos:role:approved` — RoleSelect: cargo aprovado auto
- `cfg:cargos:role:staff` — RoleSelect: cargo staff
- `cfg:cargos:role:suspect` — RoleSelect: cargo suspeito

- [ ] **Step 1: Criar `src/modules/panel/pages/cargos.ts`**

```typescript
// src/modules/panel/pages/cargos.ts
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  RoleSelectMenuBuilder,
  type Client,
  type Interaction,
} from 'discord.js';
import { LogType } from '@prisma/client';
import { prisma } from '../../../db/prisma.js';
import { ensureGuildSettings } from '../../../core/guildSettings.js';
import { ROLE_KEYS } from '../../../core/constants.js';
import { writeAuditLog, sendSegmentedLog } from '../../logs/audit.js';
import { logEmbed, LogColors } from '../../../utils/embeds.js';
import { CHANNEL_KEYS } from '../../../core/constants.js';
import type { PanelContext } from '../handler.js';

const ROLE_CONFIG_MAP: Record<string, string> = {
  visitor:  ROLE_KEYS.VISITOR,
  approved: ROLE_KEYS.APPROVED_AUTO,
  staff:    ROLE_KEYS.STAFF_REVIEW,
  suspect:  ROLE_KEYS.SUSPECT,
};

async function fetchRoleIds(guildId: string): Promise<Record<string, string | null>> {
  const rows = await prisma.roleConfig.findMany({ where: { guildId, key: { in: Object.values(ROLE_CONFIG_MAP) } } });
  const map: Record<string, string | null> = { visitor: null, approved: null, staff: null, suspect: null };
  for (const row of rows) {
    const slot = Object.entries(ROLE_CONFIG_MAP).find(([, k]) => k === row.key)?.[0];
    if (slot) map[slot] = row.roleId;
  }
  return map;
}

function buildCargosEmbed(roles: Record<string, string | null>): EmbedBuilder {
  const fmt = (id: string | null) => id ? `<@&${id}>` : '*Não configurado*';
  return new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle('🎭 Configuração de Cargos')
    .addFields(
      { name: 'Visitante', value: fmt(roles.visitor), inline: true },
      { name: 'Aprovado Auto', value: fmt(roles.approved), inline: true },
      { name: 'Staff', value: fmt(roles.staff), inline: true },
      { name: 'Suspeito', value: fmt(roles.suspect), inline: true },
    );
}

function buildCargosComponents() {
  const make = (id: string, label: string) =>
    new ActionRowBuilder<RoleSelectMenuBuilder>().addComponents(
      new RoleSelectMenuBuilder().setCustomId(id).setPlaceholder(label).setMinValues(1).setMaxValues(1),
    );
  return [
    make('cfg:cargos:role:visitor',  'Selecionar cargo Visitante'),
    make('cfg:cargos:role:approved', 'Selecionar cargo Aprovado Auto'),
    make('cfg:cargos:role:staff',    'Selecionar cargo Staff'),
    make('cfg:cargos:role:suspect',  'Selecionar cargo Suspeito'),
    new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder().setCustomId('cfg:page:menu').setLabel('← Voltar').setStyle(ButtonStyle.Secondary),
    ),
  ];
}

export async function showCargosPage(ctx: PanelContext): Promise<void> {
  const roles = await fetchRoleIds(ctx.guildId);
  await ctx.editReply({ embeds: [buildCargosEmbed(roles)], components: buildCargosComponents() });
}

export async function handleCargosInteraction(
  interaction: Interaction,
  ctx: PanelContext,
  client: Client,
): Promise<void> {
  if (!(interaction as any).customId?.startsWith('cfg:cargos:')) return;
  if (!interaction.isRoleSelectMenu()) return;

  const parts = (interaction as any).customId.split(':');
  const slot = parts[3]; // 'visitor', 'approved', 'staff', 'suspect'
  const configKey = ROLE_CONFIG_MAP[slot];
  if (!configKey) return;

  const roleId = interaction.values[0];
  await prisma.roleConfig.upsert({
    where: { guildId_key: { guildId: ctx.guildId, key: configKey } },
    update: { roleId },
    create: { guildId: ctx.guildId, key: configKey, roleId },
  });
  await writeAuditLog({ guildId: ctx.guildId, actorId: interaction.user.id, type: LogType.CONFIG_CHANGE, description: `Cargo ${slot} configurado: ${roleId}` });
  await interaction.deferUpdate();
  await showCargosPage(ctx);
  await sendSegmentedLog(client, ctx.guildId, CHANNEL_KEYS.LOGS_GENERAL,
    logEmbed({ title: '⚙️ Config Alterada', description: `<@${interaction.user.id}> configurou cargo **${slot}** para <@&${roleId}>.`, color: LogColors.INFO }),
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add src/modules/panel/pages/cargos.ts
git commit -m "feat: panel Cargos page (visitor, approved, staff, suspect roles)"
```

---

## Task 6: Página Canais de Log

**Files:**
- Create: `src/modules/panel/pages/canais.ts`

8 canais distribuídos em 2 sub-páginas (max 5 ActionRows por mensagem).

Sub-página 1: log-geral, log-whitelist, log-tickets, log-sugestoes
Sub-página 2: log-badge, log-boost, log-liberacao, log-suspeitos

CustomIds:
- `cfg:canais:channel:log_geral` até `cfg:canais:channel:log_suspeitos`
- `cfg:page:canais` — ir para sub-página 1
- `cfg:page:canais2` — ir para sub-página 2

- [ ] **Step 1: Criar `src/modules/panel/pages/canais.ts`**

```typescript
// src/modules/panel/pages/canais.ts
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelSelectMenuBuilder,
  ChannelType,
  EmbedBuilder,
  type Client,
  type Interaction,
} from 'discord.js';
import { LogType } from '@prisma/client';
import { prisma } from '../../../db/prisma.js';
import { CHANNEL_KEYS } from '../../../core/constants.js';
import { writeAuditLog, sendSegmentedLog } from '../../logs/audit.js';
import { logEmbed, LogColors } from '../../../utils/embeds.js';
import type { PanelContext } from '../handler.js';

const CHANNEL_SLOTS: Record<string, string> = {
  log_geral:      CHANNEL_KEYS.LOGS_GENERAL,
  log_whitelist:  CHANNEL_KEYS.LOG_WHITELIST,
  log_tickets:    CHANNEL_KEYS.LOG_TICKETS,
  log_sugestoes:  CHANNEL_KEYS.LOG_SUGGESTIONS,
  log_badge:      CHANNEL_KEYS.LOG_BADGE,
  log_boost:      CHANNEL_KEYS.LOG_BOOST,
  log_liberacao:  CHANNEL_KEYS.LOG_RELEASE,
  log_suspeitos:  CHANNEL_KEYS.LOG_SUSPECT,
};

const CHANNEL_LABELS: Record<string, string> = {
  log_geral:      'Canal Log Geral',
  log_whitelist:  'Canal Log Whitelist',
  log_tickets:    'Canal Log Tickets',
  log_sugestoes:  'Canal Log Sugestões',
  log_badge:      'Canal Log Badges',
  log_boost:      'Canal Log Boosts',
  log_liberacao:  'Canal Log Liberação',
  log_suspeitos:  'Canal Log Suspeitos',
};

async function fetchChannelIds(guildId: string): Promise<Record<string, string | null>> {
  const keys = Object.values(CHANNEL_SLOTS);
  const rows = await prisma.channelConfig.findMany({ where: { guildId, key: { in: keys } } });
  const result: Record<string, string | null> = {};
  for (const slot of Object.keys(CHANNEL_SLOTS)) result[slot] = null;
  for (const row of rows) {
    const slot = Object.entries(CHANNEL_SLOTS).find(([, k]) => k === row.key)?.[0];
    if (slot) result[slot] = row.channelId;
  }
  return result;
}

function fmtChannel(id: string | null): string {
  return id ? `<#${id}>` : '*Não configurado*';
}

function buildCanaisEmbed(channels: Record<string, string | null>, page: 1 | 2): EmbedBuilder {
  const slots = page === 1
    ? ['log_geral', 'log_whitelist', 'log_tickets', 'log_sugestoes']
    : ['log_badge', 'log_boost', 'log_liberacao', 'log_suspeitos'];
  return new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle(`📋 Canais de Log — Página ${page}/2`)
    .addFields(slots.map(s => ({ name: CHANNEL_LABELS[s], value: fmtChannel(channels[s]), inline: true })));
}

function buildCanaisComponents(page: 1 | 2) {
  const slots = page === 1
    ? ['log_geral', 'log_whitelist', 'log_tickets', 'log_sugestoes']
    : ['log_badge', 'log_boost', 'log_liberacao', 'log_suspeitos'];

  const selects = slots.map(slot =>
    new ActionRowBuilder<ChannelSelectMenuBuilder>().addComponents(
      new ChannelSelectMenuBuilder()
        .setCustomId(`cfg:canais:channel:${slot}`)
        .setPlaceholder(CHANNEL_LABELS[slot])
        .setChannelTypes(ChannelType.GuildText)
        .setMinValues(1)
        .setMaxValues(1),
    )
  );

  const navRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId('cfg:page:menu').setLabel('← Voltar').setStyle(ButtonStyle.Secondary),
    page === 1
      ? new ButtonBuilder().setCustomId('cfg:page:canais2').setLabel('→ Mais Canais').setStyle(ButtonStyle.Primary)
      : new ButtonBuilder().setCustomId('cfg:page:canais').setLabel('← Canais 1/2').setStyle(ButtonStyle.Primary),
  );

  return [...selects, navRow];
}

export async function showCanaisPage(ctx: PanelContext, page: 1 | 2 = 1): Promise<void> {
  const channels = await fetchChannelIds(ctx.guildId);
  await ctx.editReply({
    embeds: [buildCanaisEmbed(channels, page)],
    components: buildCanaisComponents(page),
  });
}

export async function handleCanaisInteraction(
  interaction: Interaction,
  ctx: PanelContext,
  client: Client,
): Promise<void> {
  if (!(interaction as any).customId?.startsWith('cfg:canais:')) return;
  if (!interaction.isChannelSelectMenu()) return;

  const parts = (interaction as any).customId.split(':');
  const slot = parts[3]; // 'log_geral', 'log_whitelist', etc.
  const configKey = CHANNEL_SLOTS[slot];
  if (!configKey) return;

  const channelId = interaction.values[0];
  await prisma.channelConfig.upsert({
    where: { guildId_key: { guildId: ctx.guildId, key: configKey } },
    update: { channelId },
    create: { guildId: ctx.guildId, key: configKey, channelId },
  });
  await writeAuditLog({ guildId: ctx.guildId, actorId: interaction.user.id, type: LogType.CONFIG_CHANGE, description: `Canal ${slot} configurado: ${channelId}` });

  // Detectar sub-página pelo slot para reexibir a página correta após salvar
  const isPage2 = ['log_badge', 'log_boost', 'log_liberacao', 'log_suspeitos'].includes(slot);
  await interaction.deferUpdate();
  await showCanaisPage(ctx, isPage2 ? 2 : 1);
  await sendSegmentedLog(client, ctx.guildId, CHANNEL_KEYS.LOGS_GENERAL,
    logEmbed({ title: '⚙️ Config Alterada', description: `<@${interaction.user.id}> configurou **${slot}** para <#${channelId}>.`, color: LogColors.INFO }),
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add src/modules/panel/pages/canais.ts
git commit -m "feat: panel Canais de Log page (8 channels, 2 sub-pages)"
```

---

## Task 7: Página FiveM DB

**Files:**
- Create: `src/modules/panel/pages/fivemdb.ts`

Estrutura da DB via StringSelectMenu, credenciais via modal único com 5 campos. A senha é criptografada com AES-256-GCM antes de salvar.

CustomIds:
- `cfg:fivemdb:set:structure` — StringSelectMenu: estrutura do FiveM DB
- `cfg:fivemdb:open_modal:conn` — Button: abre modal de credenciais
- `cfg:fivemdb:modal:conn` — ModalSubmit: salva credenciais

- [ ] **Step 1: Criar `src/modules/panel/pages/fivemdb.ts`**

```typescript
// src/modules/panel/pages/fivemdb.ts
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  ModalBuilder,
  StringSelectMenuBuilder,
  TextInputBuilder,
  TextInputStyle,
  type Client,
  type Interaction,
} from 'discord.js';
import { LogType } from '@prisma/client';
import { prisma } from '../../../db/prisma.js';
import { ensureGuildSettings } from '../../../core/guildSettings.js';
import { encrypt } from '../../../utils/crypto.js';
import { env } from '../../../config/env.js';
import { writeAuditLog } from '../../logs/audit.js';
import { errEmbed } from '../../../utils/embeds.js';
import type { PanelContext } from '../handler.js';

const STRUCTURES = [
  { label: 'VRP-EX', value: 'vrpex' },
  { label: 'VRP-EX Multi', value: 'vrpexmulti' },
  { label: 'CR-V4', value: 'crv4' },
  { label: 'CR-V5', value: 'crv5' },
  { label: 'CR-V6 Steam', value: 'crv6-steam' },
  { label: 'CR-V6 License', value: 'crv6-license' },
  { label: 'CR-V7 Steam', value: 'crv7-steam' },
  { label: 'CR-V7 License', value: 'crv7-license' },
  { label: 'Warn', value: 'warn' },
  { label: 'MonkeyPortal', value: 'monkeyportal' },
];

function maskHost(host: string | null): string {
  if (!host) return '*Não configurado*';
  if (host.length <= 4) return '****';
  return host.slice(0, 3) + '*'.repeat(host.length - 3);
}

function buildFivemDbEmbed(settings: Awaited<ReturnType<typeof ensureGuildSettings>>): EmbedBuilder {
  const structLabel = STRUCTURES.find(s => s.value === settings.fivemDbStructure)?.label ?? '*Não configurado*';
  return new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle('🎮 FiveM DB — Configuração')
    .addFields(
      { name: 'Estrutura', value: structLabel, inline: true },
      { name: 'Host', value: maskHost(settings.fivemDbHost), inline: true },
      { name: 'Porta', value: settings.fivemDbPort?.toString() ?? '3306', inline: true },
      { name: 'Usuário', value: settings.fivemDbUser ?? '*Não configurado*', inline: true },
      { name: 'Senha', value: settings.fivemDbPassEnc ? '●●●●●●●●' : '*Não configurado*', inline: true },
      { name: 'Banco', value: settings.fivemDbName ?? '*Não configurado*', inline: true },
    )
    .setFooter({ text: 'Host e senha são mascarados por segurança.' });
}

function buildFivemDbComponents(settings: Awaited<ReturnType<typeof ensureGuildSettings>>) {
  const structSelect = new StringSelectMenuBuilder()
    .setCustomId('cfg:fivemdb:set:structure')
    .setPlaceholder(settings.fivemDbStructure ? `Atual: ${settings.fivemDbStructure}` : 'Selecionar estrutura do banco')
    .addOptions(STRUCTURES);

  return [
    new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(structSelect),
    new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId('cfg:fivemdb:open_modal:conn')
        .setLabel('🔗 Configurar Credenciais')
        .setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('cfg:page:menu').setLabel('← Voltar').setStyle(ButtonStyle.Secondary),
    ),
  ];
}

export async function showFivemDbPage(ctx: PanelContext): Promise<void> {
  const settings = await ensureGuildSettings(ctx.guildId, ctx.guildName);
  await ctx.editReply({ embeds: [buildFivemDbEmbed(settings)], components: buildFivemDbComponents(settings) });
}

export async function handleFivemDbInteraction(
  interaction: Interaction,
  ctx: PanelContext,
  client: Client,
): Promise<void> {
  if (!(interaction as any).customId?.startsWith('cfg:fivemdb:')) return;
  const parts = (interaction as any).customId.split(':');
  const action = parts[2];

  // StringSelect: estrutura
  if (action === 'set' && parts[3] === 'structure' && interaction.isStringSelectMenu()) {
    const structure = interaction.values[0];
    await prisma.guildSettings.update({ where: { id: ctx.guildId }, data: { fivemDbStructure: structure } });
    await writeAuditLog({ guildId: ctx.guildId, actorId: interaction.user.id, type: LogType.CONFIG_CHANGE, description: `FiveM DB estrutura: ${structure}` });
    await interaction.deferUpdate();
    await showFivemDbPage(ctx);
    return;
  }

  // Button: abrir modal credenciais
  if (action === 'open_modal' && parts[3] === 'conn' && interaction.isButton()) {
    const settings = await ensureGuildSettings(ctx.guildId, ctx.guildName);
    await interaction.showModal(
      new ModalBuilder()
        .setCustomId('cfg:fivemdb:modal:conn')
        .setTitle('Credenciais FiveM DB')
        .addComponents(
          new ActionRowBuilder<TextInputBuilder>().addComponents(
            new TextInputBuilder().setCustomId('host').setLabel('Host (IP ou domínio)').setStyle(TextInputStyle.Short).setRequired(true).setPlaceholder(settings.fivemDbHost ? maskHost(settings.fivemDbHost) : 'ex: 127.0.0.1'),
          ),
          new ActionRowBuilder<TextInputBuilder>().addComponents(
            new TextInputBuilder().setCustomId('port').setLabel('Porta').setStyle(TextInputStyle.Short).setRequired(false).setPlaceholder(settings.fivemDbPort?.toString() ?? '3306').setMaxLength(5),
          ),
          new ActionRowBuilder<TextInputBuilder>().addComponents(
            new TextInputBuilder().setCustomId('user').setLabel('Usuário do banco').setStyle(TextInputStyle.Short).setRequired(true).setPlaceholder(settings.fivemDbUser ?? 'ex: root'),
          ),
          new ActionRowBuilder<TextInputBuilder>().addComponents(
            new TextInputBuilder().setCustomId('pass').setLabel('Senha (deixe vazio para manter)').setStyle(TextInputStyle.Short).setRequired(false).setPlaceholder('●●●●●●●●'),
          ),
          new ActionRowBuilder<TextInputBuilder>().addComponents(
            new TextInputBuilder().setCustomId('dbname').setLabel('Nome do banco de dados').setStyle(TextInputStyle.Short).setRequired(true).setPlaceholder(settings.fivemDbName ?? 'ex: fivem'),
          ),
        ),
    );
    return;
  }

  // ModalSubmit: salvar credenciais
  if (action === 'modal' && parts[3] === 'conn' && interaction.isModalSubmit()) {
    const host   = interaction.fields.getTextInputValue('host').trim();
    const portRaw = interaction.fields.getTextInputValue('port').trim();
    const user   = interaction.fields.getTextInputValue('user').trim();
    const pass   = interaction.fields.getTextInputValue('pass').trim();
    const dbname = interaction.fields.getTextInputValue('dbname').trim();

    const port = portRaw ? parseInt(portRaw, 10) : 3306;
    if (portRaw && (isNaN(port) || port < 1 || port > 65535)) {
      await interaction.reply({ embeds: [errEmbed('Porta inválida. Use um número entre 1 e 65535.')], ephemeral: true });
      return;
    }

    const updateData: Record<string, any> = { fivemDbHost: host, fivemDbPort: port, fivemDbUser: user, fivemDbName: dbname };
    if (pass) {
      updateData.fivemDbPassEnc = encrypt(pass, env.ENCRYPTION_KEY);
    }

    await prisma.guildSettings.update({ where: { id: ctx.guildId }, data: updateData });
    await writeAuditLog({ guildId: ctx.guildId, actorId: interaction.user.id, type: LogType.CONFIG_CHANGE, description: `FiveM DB credenciais atualizadas` });
    await interaction.reply({ content: '✅ Credenciais salvas com sucesso. Clique em ← Voltar para confirmar.', ephemeral: true });
    return;
  }
}
```

- [ ] **Step 2: Commit**

```bash
git add src/modules/panel/pages/fivemdb.ts
git commit -m "feat: panel FiveM DB page (structure select + credentials modal with AES encryption)"
```

---

## Task 8: Página Servidor

**Files:**
- Create: `src/modules/panel/pages/servidor.ts`

CustomIds:
- `cfg:servidor:open_modal:cfx` — Button: abre modal para código CFX
- `cfg:servidor:modal:cfx` — ModalSubmit: salva código CFX

- [ ] **Step 1: Criar `src/modules/panel/pages/servidor.ts`**

```typescript
// src/modules/panel/pages/servidor.ts
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  type Client,
  type Interaction,
} from 'discord.js';
import { LogType } from '@prisma/client';
import { prisma } from '../../../db/prisma.js';
import { ensureGuildSettings } from '../../../core/guildSettings.js';
import { writeAuditLog } from '../../logs/audit.js';
import type { PanelContext } from '../handler.js';

function buildServidorEmbed(cfxCode: string | null): EmbedBuilder {
  return new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle('🌐 Informações do Servidor FiveM')
    .addFields({
      name: 'Código CFX',
      value: cfxCode
        ? `\`${cfxCode}\` — [cfx.re/join/${cfxCode}](https://cfx.re/join/${cfxCode})`
        : '*Não configurado*',
    })
    .setDescription('O código CFX é usado pelo comando `/server-info` para buscar informações do servidor.');
}

function buildServidorComponents() {
  return [
    new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder().setCustomId('cfg:servidor:open_modal:cfx').setLabel('🔑 Configurar Código CFX').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('cfg:page:menu').setLabel('← Voltar').setStyle(ButtonStyle.Secondary),
    ),
  ];
}

export async function showServidorPage(ctx: PanelContext): Promise<void> {
  const settings = await ensureGuildSettings(ctx.guildId, ctx.guildName);
  await ctx.editReply({ embeds: [buildServidorEmbed(settings.fivemCfxCode)], components: buildServidorComponents() });
}

export async function handleServidorInteraction(
  interaction: Interaction,
  ctx: PanelContext,
  client: Client,
): Promise<void> {
  if (!(interaction as any).customId?.startsWith('cfg:servidor:')) return;
  const parts = (interaction as any).customId.split(':');
  const action = parts[2];

  if (action === 'open_modal' && parts[3] === 'cfx' && interaction.isButton()) {
    const settings = await ensureGuildSettings(ctx.guildId, ctx.guildName);
    await interaction.showModal(
      new ModalBuilder()
        .setCustomId('cfg:servidor:modal:cfx')
        .setTitle('Código CFX do Servidor')
        .addComponents(
          new ActionRowBuilder<TextInputBuilder>().addComponents(
            new TextInputBuilder()
              .setCustomId('cfx')
              .setLabel('Código CFX (parte de cfx.re/join/<código>)')
              .setStyle(TextInputStyle.Short)
              .setRequired(true)
              .setPlaceholder(settings.fivemCfxCode ?? 'ex: abc123')
              .setMaxLength(20),
          ),
        ),
    );
    return;
  }

  if (action === 'modal' && parts[3] === 'cfx' && interaction.isModalSubmit()) {
    const cfxCode = interaction.fields.getTextInputValue('cfx').trim();
    await prisma.guildSettings.update({ where: { id: ctx.guildId }, data: { fivemCfxCode: cfxCode } });
    await writeAuditLog({ guildId: ctx.guildId, actorId: interaction.user.id, type: LogType.CONFIG_CHANGE, description: `CFX code: ${cfxCode}` });
    await interaction.reply({ content: `✅ Código CFX definido como \`${cfxCode}\`. Clique em ← Voltar para ver o painel.`, ephemeral: true });
    return;
  }
}
```

- [ ] **Step 2: Commit**

```bash
git add src/modules/panel/pages/servidor.ts
git commit -m "feat: panel Servidor page (CFX code modal)"
```

---

## Task 9: Página Liberação

**Files:**
- Create: `src/modules/panel/pages/liberacao.ts`

CustomIds:
- `cfg:liberacao:role:released` — RoleSelect: cargo liberado
- `cfg:liberacao:role:staff_release` — RoleSelect: cargo staff de liberação
- `cfg:liberacao:channel:log` — ChannelSelect: canal de log de liberação

- [ ] **Step 1: Criar `src/modules/panel/pages/liberacao.ts`**

```typescript
// src/modules/panel/pages/liberacao.ts
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelSelectMenuBuilder,
  ChannelType,
  EmbedBuilder,
  RoleSelectMenuBuilder,
  type Client,
  type Interaction,
} from 'discord.js';
import { LogType } from '@prisma/client';
import { prisma } from '../../../db/prisma.js';
import { ROLE_KEYS, CHANNEL_KEYS } from '../../../core/constants.js';
import { writeAuditLog } from '../../logs/audit.js';
import type { PanelContext } from '../handler.js';

async function fetchConfig(guildId: string) {
  const roleKeys = [ROLE_KEYS.RELEASED, ROLE_KEYS.STAFF_RELEASE];
  const roles = await prisma.roleConfig.findMany({ where: { guildId, key: { in: roleKeys } } });
  const channel = await prisma.channelConfig.findUnique({ where: { guildId_key: { guildId, key: CHANNEL_KEYS.LOG_RELEASE } } });
  return {
    released:     roles.find(r => r.key === ROLE_KEYS.RELEASED)?.roleId ?? null,
    staffRelease: roles.find(r => r.key === ROLE_KEYS.STAFF_RELEASE)?.roleId ?? null,
    logChannel:   channel?.channelId ?? null,
  };
}

function buildLiberacaoEmbed(cfg: Awaited<ReturnType<typeof fetchConfig>>): EmbedBuilder {
  const fmt = (id: string | null) => id ? `<@&${id}>` : '*Não configurado*';
  return new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle('🔐 Configuração de Liberação')
    .addFields(
      { name: 'Cargo Liberado', value: fmt(cfg.released), inline: true },
      { name: 'Cargo Staff Liberação', value: fmt(cfg.staffRelease), inline: true },
      { name: 'Canal Log Liberação', value: cfg.logChannel ? `<#${cfg.logChannel}>` : '*Não configurado*', inline: true },
    );
}

function buildLiberacaoComponents() {
  return [
    new ActionRowBuilder<RoleSelectMenuBuilder>().addComponents(
      new RoleSelectMenuBuilder().setCustomId('cfg:liberacao:role:released').setPlaceholder('Cargo Liberado').setMinValues(1).setMaxValues(1),
    ),
    new ActionRowBuilder<RoleSelectMenuBuilder>().addComponents(
      new RoleSelectMenuBuilder().setCustomId('cfg:liberacao:role:staff_release').setPlaceholder('Cargo Staff Liberação').setMinValues(1).setMaxValues(1),
    ),
    new ActionRowBuilder<ChannelSelectMenuBuilder>().addComponents(
      new ChannelSelectMenuBuilder().setCustomId('cfg:liberacao:channel:log').setPlaceholder('Canal Log Liberação').setChannelTypes(ChannelType.GuildText).setMinValues(1).setMaxValues(1),
    ),
    new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder().setCustomId('cfg:page:menu').setLabel('← Voltar').setStyle(ButtonStyle.Secondary),
    ),
  ];
}

export async function showLiberacaoPage(ctx: PanelContext): Promise<void> {
  const cfg = await fetchConfig(ctx.guildId);
  await ctx.editReply({ embeds: [buildLiberacaoEmbed(cfg)], components: buildLiberacaoComponents() });
}

export async function handleLiberacaoInteraction(
  interaction: Interaction,
  ctx: PanelContext,
  client: Client,
): Promise<void> {
  if (!(interaction as any).customId?.startsWith('cfg:liberacao:')) return;
  const parts = (interaction as any).customId.split(':');
  const type = parts[2]; // 'role' ou 'channel'
  const slot = parts[3];

  if (type === 'role' && interaction.isRoleSelectMenu()) {
    const roleId = interaction.values[0];
    const key = slot === 'released' ? ROLE_KEYS.RELEASED : ROLE_KEYS.STAFF_RELEASE;
    await prisma.roleConfig.upsert({
      where: { guildId_key: { guildId: ctx.guildId, key } },
      update: { roleId },
      create: { guildId: ctx.guildId, key, roleId },
    });
    await writeAuditLog({ guildId: ctx.guildId, actorId: interaction.user.id, type: LogType.CONFIG_CHANGE, description: `Liberação cargo ${slot}: ${roleId}` });
    await interaction.deferUpdate();
    await showLiberacaoPage(ctx);
    return;
  }

  if (type === 'channel' && interaction.isChannelSelectMenu()) {
    const channelId = interaction.values[0];
    await prisma.channelConfig.upsert({
      where: { guildId_key: { guildId: ctx.guildId, key: CHANNEL_KEYS.LOG_RELEASE } },
      update: { channelId },
      create: { guildId: ctx.guildId, key: CHANNEL_KEYS.LOG_RELEASE, channelId },
    });
    await writeAuditLog({ guildId: ctx.guildId, actorId: interaction.user.id, type: LogType.CONFIG_CHANGE, description: `Canal liberação: ${channelId}` });
    await interaction.deferUpdate();
    await showLiberacaoPage(ctx);
    return;
  }
}
```

- [ ] **Step 2: Commit**

```bash
git add src/modules/panel/pages/liberacao.ts
git commit -m "feat: panel Liberação page (roles + canal)"
```

---

## Task 10: Página Badge Roles

**Files:**
- Create: `src/modules/panel/pages/badge.ts`

Badge roles são armazenadas como múltiplos registros `RoleConfig` com key `badge:role:{roleId}`. O RoleSelectMenu permite selecionar múltiplos cargos (0–25). Ao salvar, apaga todos os registros badge existentes e cria os novos.

CustomId:
- `cfg:badge:role:select` — RoleSelectMenu multi-select

- [ ] **Step 1: Criar `src/modules/panel/pages/badge.ts`**

```typescript
// src/modules/panel/pages/badge.ts
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  RoleSelectMenuBuilder,
  type Client,
  type Interaction,
} from 'discord.js';
import { LogType } from '@prisma/client';
import { prisma } from '../../../db/prisma.js';
import { writeAuditLog } from '../../logs/audit.js';
import type { PanelContext } from '../handler.js';

const BADGE_KEY_PREFIX = 'badge:role:';

async function fetchBadgeRoles(guildId: string): Promise<string[]> {
  const rows = await prisma.roleConfig.findMany({
    where: { guildId, key: { startsWith: BADGE_KEY_PREFIX } },
  });
  return rows.map(r => r.roleId);
}

function buildBadgeEmbed(roleIds: string[]): EmbedBuilder {
  return new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle('🏅 Badge Roles')
    .setDescription(
      roleIds.length > 0
        ? `Cargos monitorados:\n${roleIds.map(id => `<@&${id}>`).join(' ')}`
        : '*Nenhum cargo configurado como badge.*'
    )
    .setFooter({ text: 'Selecione os cargos que devem gerar logs no canal de badge.' });
}

function buildBadgeComponents() {
  return [
    new ActionRowBuilder<RoleSelectMenuBuilder>().addComponents(
      new RoleSelectMenuBuilder()
        .setCustomId('cfg:badge:role:select')
        .setPlaceholder('Selecionar cargos como badge (0–25)')
        .setMinValues(0)
        .setMaxValues(25),
    ),
    new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder().setCustomId('cfg:page:menu').setLabel('← Voltar').setStyle(ButtonStyle.Secondary),
    ),
  ];
}

export async function showBadgePage(ctx: PanelContext): Promise<void> {
  const roleIds = await fetchBadgeRoles(ctx.guildId);
  await ctx.editReply({ embeds: [buildBadgeEmbed(roleIds)], components: buildBadgeComponents() });
}

export async function handleBadgeInteraction(
  interaction: Interaction,
  ctx: PanelContext,
  client: Client,
): Promise<void> {
  if (!(interaction as any).customId?.startsWith('cfg:badge:')) return;
  if (!interaction.isRoleSelectMenu()) return;

  // Apagar todas as badge roles existentes e criar as novas
  await prisma.roleConfig.deleteMany({
    where: { guildId: ctx.guildId, key: { startsWith: BADGE_KEY_PREFIX } },
  });

  if (interaction.values.length > 0) {
    await prisma.roleConfig.createMany({
      data: interaction.values.map(roleId => ({
        guildId: ctx.guildId,
        key: `${BADGE_KEY_PREFIX}${roleId}`,
        roleId,
      })),
    });
  }

  await writeAuditLog({
    guildId: ctx.guildId,
    actorId: interaction.user.id,
    type: LogType.CONFIG_CHANGE,
    description: `Badge roles atualizadas: ${interaction.values.length} cargos`,
  });

  await interaction.deferUpdate();
  await showBadgePage(ctx);
}
```

- [ ] **Step 2: Commit**

```bash
git add src/modules/panel/pages/badge.ts
git commit -m "feat: panel Badge Roles page (multi-select role config)"
```

---

## Task 11: Páginas Tickets e Sugestões

**Files:**
- Create: `src/modules/panel/pages/tickets.ts`
- Create: `src/modules/panel/pages/sugestoes.ts`

### Tickets

CustomIds:
- `cfg:tickets:channel:log` — ChannelSelect: canal transcript
- `cfg:tickets:open_modal:timeout` — Button: abre modal timeout
- `cfg:tickets:modal:timeout` — ModalSubmit: salva timeout (horas)

### Sugestões

CustomIds:
- `cfg:sugestoes:channel:main` — ChannelSelect: canal de sugestões
- `cfg:sugestoes:channel:result` — ChannelSelect: canal de resultado
- `cfg:sugestoes:open_modal:threshold` — Button: abre modal threshold
- `cfg:sugestoes:modal:threshold` — ModalSubmit: salva threshold

- [ ] **Step 1: Criar `src/modules/panel/pages/tickets.ts`**

```typescript
// src/modules/panel/pages/tickets.ts
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelSelectMenuBuilder,
  ChannelType,
  EmbedBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  type Client,
  type Interaction,
} from 'discord.js';
import { LogType } from '@prisma/client';
import { prisma } from '../../../db/prisma.js';
import { ensureGuildSettings } from '../../../core/guildSettings.js';
import { CHANNEL_KEYS } from '../../../core/constants.js';
import { writeAuditLog } from '../../logs/audit.js';
import { errEmbed } from '../../../utils/embeds.js';
import type { PanelContext } from '../handler.js';

export async function showTicketsPage(ctx: PanelContext): Promise<void> {
  const settings = await ensureGuildSettings(ctx.guildId, ctx.guildName);
  const ch = await prisma.channelConfig.findUnique({ where: { guildId_key: { guildId: ctx.guildId, key: CHANNEL_KEYS.LOG_TICKETS } } });

  const embed = new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle('🎫 Configuração de Tickets')
    .addFields(
      { name: 'Canal de Transcript', value: ch ? `<#${ch.channelId}>` : '*Não configurado*', inline: true },
      { name: 'Timeout de Inatividade', value: `${settings.ticketInactivityHours}h`, inline: true },
    )
    .setDescription('O cron de inatividade verifica tickets a cada 5 minutos.');

  const components = [
    new ActionRowBuilder<ChannelSelectMenuBuilder>().addComponents(
      new ChannelSelectMenuBuilder()
        .setCustomId('cfg:tickets:channel:log')
        .setPlaceholder('Canal de transcript (log-tickets)')
        .setChannelTypes(ChannelType.GuildText)
        .setMinValues(1).setMaxValues(1),
    ),
    new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder().setCustomId('cfg:tickets:open_modal:timeout').setLabel(`⏱ Timeout: ${settings.ticketInactivityHours}h`).setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId('cfg:page:menu').setLabel('← Voltar').setStyle(ButtonStyle.Secondary),
    ),
  ];

  await ctx.editReply({ embeds: [embed], components });
}

export async function handleTicketsInteraction(
  interaction: Interaction,
  ctx: PanelContext,
  client: Client,
): Promise<void> {
  if (!(interaction as any).customId?.startsWith('cfg:tickets:')) return;
  const parts = (interaction as any).customId.split(':');
  const action = parts[2];

  if (action === 'channel' && interaction.isChannelSelectMenu()) {
    const channelId = interaction.values[0];
    await prisma.channelConfig.upsert({
      where: { guildId_key: { guildId: ctx.guildId, key: CHANNEL_KEYS.LOG_TICKETS } },
      update: { channelId },
      create: { guildId: ctx.guildId, key: CHANNEL_KEYS.LOG_TICKETS, channelId },
    });
    await writeAuditLog({ guildId: ctx.guildId, actorId: interaction.user.id, type: LogType.CONFIG_CHANGE, description: `Ticket transcript canal: ${channelId}` });
    await interaction.deferUpdate();
    await showTicketsPage(ctx);
    return;
  }

  if (action === 'open_modal' && parts[3] === 'timeout' && interaction.isButton()) {
    const settings = await ensureGuildSettings(ctx.guildId, ctx.guildName);
    await interaction.showModal(
      new ModalBuilder()
        .setCustomId('cfg:tickets:modal:timeout')
        .setTitle('Timeout de Inatividade de Tickets')
        .addComponents(
          new ActionRowBuilder<TextInputBuilder>().addComponents(
            new TextInputBuilder()
              .setCustomId('hours')
              .setLabel('Horas sem resposta para fechar ticket (1–168)')
              .setStyle(TextInputStyle.Short)
              .setRequired(true)
              .setPlaceholder(`Atual: ${settings.ticketInactivityHours}h`)
              .setMaxLength(3),
          ),
        ),
    );
    return;
  }

  if (action === 'modal' && parts[3] === 'timeout' && interaction.isModalSubmit()) {
    const raw = interaction.fields.getTextInputValue('hours').trim();
    const hours = parseInt(raw, 10);
    if (isNaN(hours) || hours < 1 || hours > 168) {
      await interaction.reply({ embeds: [errEmbed('Valor inválido. Digite entre 1 e 168 horas.')], ephemeral: true });
      return;
    }
    await prisma.guildSettings.update({ where: { id: ctx.guildId }, data: { ticketInactivityHours: hours } });
    await writeAuditLog({ guildId: ctx.guildId, actorId: interaction.user.id, type: LogType.CONFIG_CHANGE, description: `Ticket timeout: ${hours}h` });
    await interaction.reply({ content: `✅ Timeout definido como **${hours}h**. Clique em ← Voltar para ver o painel.`, ephemeral: true });
    return;
  }
}
```

- [ ] **Step 2: Criar `src/modules/panel/pages/sugestoes.ts`**

```typescript
// src/modules/panel/pages/sugestoes.ts
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelSelectMenuBuilder,
  ChannelType,
  EmbedBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  type Client,
  type Interaction,
} from 'discord.js';
import { LogType } from '@prisma/client';
import { prisma } from '../../../db/prisma.js';
import { ensureGuildSettings } from '../../../core/guildSettings.js';
import { CHANNEL_KEYS } from '../../../core/constants.js';
import { writeAuditLog } from '../../logs/audit.js';
import { errEmbed } from '../../../utils/embeds.js';
import type { PanelContext } from '../handler.js';

export async function showSugestoesPage(ctx: PanelContext): Promise<void> {
  const settings = await ensureGuildSettings(ctx.guildId, ctx.guildName);
  const [chMain, chResult] = await Promise.all([
    prisma.channelConfig.findUnique({ where: { guildId_key: { guildId: ctx.guildId, key: CHANNEL_KEYS.SUGGESTIONS } } }),
    prisma.channelConfig.findUnique({ where: { guildId_key: { guildId: ctx.guildId, key: CHANNEL_KEYS.SUGGESTIONS_RESULT } } }),
  ]);

  const embed = new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle('💡 Configuração de Sugestões')
    .addFields(
      { name: 'Canal de Sugestões', value: chMain ? `<#${chMain.channelId}>` : '*Não configurado*', inline: true },
      { name: 'Canal de Resultados', value: chResult ? `<#${chResult.channelId}>` : '*Não configurado*', inline: true },
      { name: 'Mín. Votos para Aprovação', value: `${settings.suggestionMinVotes} votos`, inline: true },
    );

  const components = [
    new ActionRowBuilder<ChannelSelectMenuBuilder>().addComponents(
      new ChannelSelectMenuBuilder().setCustomId('cfg:sugestoes:channel:main').setPlaceholder('Canal de Sugestões').setChannelTypes(ChannelType.GuildText).setMinValues(1).setMaxValues(1),
    ),
    new ActionRowBuilder<ChannelSelectMenuBuilder>().addComponents(
      new ChannelSelectMenuBuilder().setCustomId('cfg:sugestoes:channel:result').setPlaceholder('Canal de Resultados').setChannelTypes(ChannelType.GuildText).setMinValues(1).setMaxValues(1),
    ),
    new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder().setCustomId('cfg:sugestoes:open_modal:threshold').setLabel(`📊 Threshold: ${settings.suggestionMinVotes} votos`).setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId('cfg:page:menu').setLabel('← Voltar').setStyle(ButtonStyle.Secondary),
    ),
  ];

  await ctx.editReply({ embeds: [embed], components });
}

export async function handleSugestoesInteraction(
  interaction: Interaction,
  ctx: PanelContext,
  client: Client,
): Promise<void> {
  if (!(interaction as any).customId?.startsWith('cfg:sugestoes:')) return;
  const parts = (interaction as any).customId.split(':');
  const action = parts[2];

  if (action === 'channel' && interaction.isChannelSelectMenu()) {
    const channelId = interaction.values[0];
    const key = parts[3] === 'main' ? CHANNEL_KEYS.SUGGESTIONS : CHANNEL_KEYS.SUGGESTIONS_RESULT;
    await prisma.channelConfig.upsert({
      where: { guildId_key: { guildId: ctx.guildId, key } },
      update: { channelId },
      create: { guildId: ctx.guildId, key, channelId },
    });
    await writeAuditLog({ guildId: ctx.guildId, actorId: interaction.user.id, type: LogType.CONFIG_CHANGE, description: `Sugestões canal ${parts[3]}: ${channelId}` });
    await interaction.deferUpdate();
    await showSugestoesPage(ctx);
    return;
  }

  if (action === 'open_modal' && parts[3] === 'threshold' && interaction.isButton()) {
    const settings = await ensureGuildSettings(ctx.guildId, ctx.guildName);
    await interaction.showModal(
      new ModalBuilder()
        .setCustomId('cfg:sugestoes:modal:threshold')
        .setTitle('Threshold de Votos para Sugestões')
        .addComponents(
          new ActionRowBuilder<TextInputBuilder>().addComponents(
            new TextInputBuilder()
              .setCustomId('votes')
              .setLabel('Mínimo de votos para aprovação (1–999)')
              .setStyle(TextInputStyle.Short)
              .setRequired(true)
              .setPlaceholder(`Atual: ${settings.suggestionMinVotes}`)
              .setMaxLength(3),
          ),
        ),
    );
    return;
  }

  if (action === 'modal' && parts[3] === 'threshold' && interaction.isModalSubmit()) {
    const raw = interaction.fields.getTextInputValue('votes').trim();
    const votes = parseInt(raw, 10);
    if (isNaN(votes) || votes < 1 || votes > 999) {
      await interaction.reply({ embeds: [errEmbed('Valor inválido. Digite entre 1 e 999.')], ephemeral: true });
      return;
    }
    await prisma.guildSettings.update({ where: { id: ctx.guildId }, data: { suggestionMinVotes: votes } });
    await writeAuditLog({ guildId: ctx.guildId, actorId: interaction.user.id, type: LogType.CONFIG_CHANGE, description: `Sugestões threshold: ${votes} votos` });
    await interaction.reply({ content: `✅ Threshold definido como **${votes} votos**. Clique em ← Voltar para ver o painel.`, ephemeral: true });
    return;
  }
}
```

- [ ] **Step 3: Commit**

```bash
git add src/modules/panel/pages/tickets.ts src/modules/panel/pages/sugestoes.ts
git commit -m "feat: panel Tickets and Sugestões config pages"
```

---

## Task 12: Página Perfil do Bot

**Files:**
- Create: `src/modules/panel/pages/perfil.ts`

Permite alterar avatar (URL), banner (URL) e nome do bot. Todas as mudanças usam `client.user.setAvatar()`, `client.user.setBanner()`, `client.user.setUsername()`. O bot precisar ter a permissão de mudança de nome/avatar no Discord Developer Portal.

**Limitação Discord:** Avatar e banner aceitam URL de imagem pública (JPEG/PNG/GIF). As mudanças podem ser rate-limited pelo Discord.

CustomIds:
- `cfg:perfil:open_modal:avatar` — Button: abre modal URL avatar
- `cfg:perfil:modal:avatar` — ModalSubmit: aplica avatar
- `cfg:perfil:open_modal:banner` — Button: abre modal URL banner
- `cfg:perfil:modal:banner` — ModalSubmit: aplica banner
- `cfg:perfil:open_modal:nome` — Button: abre modal nome
- `cfg:perfil:modal:nome` — ModalSubmit: aplica nome

- [ ] **Step 1: Criar `src/modules/panel/pages/perfil.ts`**

```typescript
// src/modules/panel/pages/perfil.ts
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  type Client,
  type Interaction,
} from 'discord.js';
import { LogType } from '@prisma/client';
import { writeAuditLog } from '../../logs/audit.js';
import { errEmbed } from '../../../utils/embeds.js';
import type { PanelContext } from '../handler.js';

function buildPerfilEmbed(client: Client): EmbedBuilder {
  const user = client.user!;
  return new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle('🤖 Perfil do Bot')
    .setThumbnail(user.displayAvatarURL())
    .addFields(
      { name: 'Nome atual', value: user.username, inline: true },
      { name: 'ID', value: user.id, inline: true },
    )
    .setDescription('Alterações de avatar e banner podem ser rate-limited pelo Discord (limite: 2x ao dia).');
}

function buildPerfilComponents() {
  return [
    new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder().setCustomId('cfg:perfil:open_modal:avatar').setLabel('🖼 Alterar Avatar').setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId('cfg:perfil:open_modal:banner').setLabel('🎴 Alterar Banner').setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId('cfg:perfil:open_modal:nome').setLabel('📝 Alterar Nome').setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId('cfg:page:menu').setLabel('← Voltar').setStyle(ButtonStyle.Secondary),
    ),
  ];
}

export async function showPerfilPage(ctx: PanelContext, client?: Client): Promise<void> {
  // client é necessário para mostrar o embed — vem do PanelContext indiretamente via closure no handler
  // Para simplificar, o handler passa o client ao chamar showPerfilPage
  await ctx.editReply({ embeds: [new EmbedBuilder().setColor(0x5865f2).setTitle('🤖 Perfil do Bot').setDescription('Use os botões abaixo para alterar avatar, banner ou nome do bot.')], components: buildPerfilComponents() });
}

export async function handlePerfilInteraction(
  interaction: Interaction,
  ctx: PanelContext,
  client: Client,
): Promise<void> {
  if (!(interaction as any).customId?.startsWith('cfg:perfil:')) return;
  const parts = (interaction as any).customId.split(':');
  const action = parts[2];
  const field  = parts[3]; // 'avatar', 'banner', 'nome'

  // Abrir modais
  if (action === 'open_modal' && interaction.isButton()) {
    const modalTitles: Record<string, string> = {
      avatar: 'URL do Avatar do Bot',
      banner: 'URL do Banner do Bot',
      nome:   'Novo Nome do Bot',
    };
    const modalLabels: Record<string, string> = {
      avatar: 'URL da imagem (JPEG/PNG/GIF, pública)',
      banner: 'URL da imagem (JPEG/PNG/GIF, pública)',
      nome:   'Novo nome do bot (2–32 caracteres)',
    };
    const modalPlaceholders: Record<string, string> = {
      avatar: 'https://exemplo.com/avatar.png',
      banner: 'https://exemplo.com/banner.png',
      nome:   client.user?.username ?? 'NovaVitta',
    };

    await interaction.showModal(
      new ModalBuilder()
        .setCustomId(`cfg:perfil:modal:${field}`)
        .setTitle(modalTitles[field] ?? 'Alterar')
        .addComponents(
          new ActionRowBuilder<TextInputBuilder>().addComponents(
            new TextInputBuilder()
              .setCustomId('value')
              .setLabel(modalLabels[field] ?? 'Valor')
              .setStyle(TextInputStyle.Short)
              .setRequired(true)
              .setPlaceholder(modalPlaceholders[field] ?? ''),
          ),
        ),
    );
    return;
  }

  // Aplicar mudanças
  if (action === 'modal' && interaction.isModalSubmit()) {
    const value = interaction.fields.getTextInputValue('value').trim();

    try {
      if (field === 'avatar') {
        await client.user!.setAvatar(value);
        await writeAuditLog({ guildId: ctx.guildId, actorId: interaction.user.id, type: LogType.BOT_PROFILE_CHANGED, description: 'Avatar do bot alterado' });
        await interaction.reply({ content: '✅ Avatar do bot atualizado!', ephemeral: true });
      } else if (field === 'banner') {
        await client.user!.setBanner(value);
        await writeAuditLog({ guildId: ctx.guildId, actorId: interaction.user.id, type: LogType.BOT_PROFILE_CHANGED, description: 'Banner do bot alterado' });
        await interaction.reply({ content: '✅ Banner do bot atualizado!', ephemeral: true });
      } else if (field === 'nome') {
        if (value.length < 2 || value.length > 32) {
          await interaction.reply({ embeds: [errEmbed('Nome deve ter entre 2 e 32 caracteres.')], ephemeral: true });
          return;
        }
        await client.user!.setUsername(value);
        await writeAuditLog({ guildId: ctx.guildId, actorId: interaction.user.id, type: LogType.BOT_PROFILE_CHANGED, description: `Nome do bot alterado para: ${value}` });
        await interaction.reply({ content: `✅ Nome alterado para **${value}**!`, ephemeral: true });
      }
    } catch (err: any) {
      await interaction.reply({ embeds: [errEmbed(`Erro ao alterar perfil: ${err?.message ?? 'Tente novamente mais tarde.'}`), ], ephemeral: true });
    }
    return;
  }
}
```

- [ ] **Step 2: Commit**

```bash
git add src/modules/panel/pages/perfil.ts
git commit -m "feat: panel Perfil do Bot page (avatar, banner, nome modals)"
```

---

## Task 13: TypeScript + Testes + Smoke Test

**Files:**
- Verify: all created files compile
- Verify: existing tests still pass

- [ ] **Step 1: Verificar compilação TypeScript**

```bash
npx tsc --noEmit
```

Esperado: zero erros. Se houver erros de tipo:
- Erros de "argument type mismatch" em `PanelContext.editReply`: garantir que todas as páginas passam o `ctx` corretamente
- Erros de importação circular: verificar que nenhuma página importa de `handler.ts` de forma circular (as páginas importam `PanelContext` de `handler.ts` — OK; o `handler.ts` importa as páginas — OK; as páginas NÃO importam umas às outras)
- Erros em `env.ENCRYPTION_KEY`: o tipo é `Buffer` após o transform do Zod — garantir que o `crypto.ts` recebe `Buffer`

- [ ] **Step 2: Rodar todos os testes**

```bash
npm test
```

Esperado: 24 testes passando.

- [ ] **Step 3: Smoke test — iniciar o bot**

```bash
npm run dev
```

Verificar no terminal:
- `✅ Bot online como [nome-do-bot]`
- `📡 0 event handlers registrados` (logsModule ainda vazio)
- `⚡ 2 slash commands registrados no guild [nome]`

Testar no Discord:
1. `/config` → painel com 10 botões de categoria aparece (ephemeral)
2. Clicar em "⚙️ Geral" → página Geral aparece com toggles e select de modo
3. Alterar modo whitelist → painel atualiza com novo modo
4. Clicar no botão "📊 % Aprovação" → modal aparece com campo de texto
5. Digitar "80" e confirmar → resposta ephemeral "✅ % de aprovação definida como 80%"
6. Clicar "← Voltar" → menu principal reaparece
7. Aguardar 5 minutos sem interagir → painel mostra "⏰ Sessão expirada"

- [ ] **Step 4: Commit final da Fase 1**

```bash
git add .
git commit -m "feat: Phase 1 complete — paginated /config panel with 10 category pages"
```

---

## Resumo da Fase 1

Ao final desta fase:

| Entregável | Status |
|---|---|
| Prisma schema completo (todos os models para Fases 2-8) | ✅ |
| AES-256-GCM para credenciais FiveM DB | ✅ |
| Painel `/config` paginado com 10 categorias | ✅ |
| Sessão de 5min com timeout e expiração visual | ✅ |
| Configuração de todos os cargos e canais necessários | ✅ |
| Configuração de credenciais FiveM DB (criptografadas) | ✅ |
| Configuração de código CFX para server-info | ✅ |
| Configuração de Badge Roles | ✅ |
| Configuração de parâmetros de Tickets | ✅ |
| Configuração de parâmetros de Sugestões | ✅ |
| Configuração de Liberação | ✅ |
| Perfil do Bot (avatar/banner/nome) | ✅ |
