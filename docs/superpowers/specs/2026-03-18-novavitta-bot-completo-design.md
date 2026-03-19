# NovaVitta Discord Bot — Design Completo
**Data:** 2026-03-18
**Abordagem:** Modular Monolito Expandido (Abordagem A)
**Referência:** Lisboada Basic Guide (https://basic.lisboadas.guide)

---

## 1. Contexto

O **NovaVitta** é um bot Discord para servidores FiveM/RedM que roda na VPS do cliente com acesso direto ao banco MySQL do servidor de jogo. O objetivo é replicar funcionalmente o bot do Lisboada com todos os sistemas documentados em `dica.md`.

**Base atual funcional:**
- `/config` — painel básico (whitelist mode, autorole, rem-auto-wl, cargos, canais)
- `/whitelist` — fluxo completo (AUTO, STAFF, RELEASE_ONLY)
- Autorole no `guildMemberAdd`
- Revogação de WL no `guildMemberRemove`
- Audit log + push para canal de log geral

**Problema identificado:** `discord.ts` centraliza tudo (command registration, event handlers, interaction routing). Não escala para 14+ sistemas. Requer refatoração antes de expandir.

---

## 2. Stack

| Componente | Tecnologia |
|---|---|
| Runtime | Node.js 20+ TypeScript |
| Discord | discord.js v14 |
| Bot DB | PostgreSQL via Prisma |
| FiveM DB | MySQL via `mysql2` (conexão dinâmica por guild) |
| Criptografia | AES-256 (credenciais FiveM, chave no `.env`) |
| Deploy | VPS cliente, Docker Compose |

---

## 3. Estrutura de Pastas

```
src/
├── config/
│   └── env.ts
├── core/
│   ├── client.ts          # só instancia o Client discord.js
│   ├── CommandLoader.ts   # descobre e registra commands de cada módulo
│   ├── EventLoader.ts     # descobre e registra events de cada módulo
│   ├── guildSettings.ts   # ensureGuildSettings (existe, manter)
│   └── constants.ts
├── db/
│   └── prisma.ts
├── fivem/
│   ├── FiveMDB.ts         # conexão MySQL dinâmica por guild + query routing
│   ├── FiveMAPI.ts        # cfx.re HTTP API (player count, status)
│   └── structures/
│       ├── types.ts       # interface FiveMStructure
│       ├── vrpex.ts
│       ├── vrpexmulti.ts
│       ├── crv4.ts
│       ├── crv5.ts
│       ├── crv6.ts
│       ├── crv7.ts
│       ├── warn.ts
│       └── monkeyportal.ts
├── modules/
│   ├── panel/             # /config paginado
│   ├── whitelist/         # existente
│   ├── logs/              # expandir para logs segmentados
│   ├── release/           # Liberação ID/HEX
│   ├── tickets/           # Tickets multi-categoria
│   ├── suggestions/       # Sugestões com votação
│   ├── suspect/           # Usuários suspeitos
│   ├── rename/            # Rename via webhook
│   ├── badge/             # Badge logs
│   ├── boost/             # Boost logs
│   ├── message/           # /msg — enviar mensagem
│   ├── embed/             # /embed — enviar embed
│   └── server-info/       # /server-info — info FiveM
├── utils/
│   ├── Permissions.ts     # Guards centralizados
│   ├── ConfigSession.ts   # Sessões de config com timeout 5min
│   ├── embeds.ts          # Embed builders padronizados (expandir)
│   └── crypto.ts          # AES-256 encrypt/decrypt
└── index.ts
```

---

## 4. Refatoração do Core

### CommandLoader
Cada módulo exporta um array `commands: SlashCommandBuilder[]` e um `execute(interaction)`. O `CommandLoader` descobre todos automaticamente e registra no Discord na inicialização.

### EventLoader
Cada módulo pode exportar `events: { name, execute }[]`. O `EventLoader` registra todos no client. `guildMemberAdd`, `guildMemberRemove` etc. saem do `discord.ts` e vão para módulos dedicados.

### InteractionRouter
O `interactionCreate` usa um map de prefixos de `customId` para handlers, eliminando o if/else encadeado atual.

**Convenção de prefixos de customId:**
- Formato: `{módulo}:{ação}:{...params}` — ex: `cfg:toggle:autorole`, `tkt:close:abc123`, `sug:vote:up`
- Cada módulo é responsável por definir seus próprios prefixos no formato acima
- O router extrai o prefixo `{módulo}:{ação}` e faz lookup no map
- Conflitos são prevenidos pelo namespace do módulo (primeiro segmento)
- Slash commands: roteados por `commandName` — cada módulo exporta seus `commands[]` com `execute(interaction)`

---

## 5. Painel `/config` Paginado

Menu principal com categorias — timeout de sessão de 5 minutos. Ao expirar, mensagem de aviso e painel desativado.

```
/config  →  Menu Principal
            ├── ⚙️  Geral          → whitelist mode, autorole toggle, rem-wl toggle, % aprovação
            ├── 🎭  Cargos         → visitante, aprovado-auto, staff, suspeito
            ├── 📋  Canais de Log  → log-geral, log-whitelist, log-tickets, log-sugestoes,
            │                        log-badge, log-boost, log-liberacao, log-suspeitos
            ├── 🎮  FiveM DB       → estrutura (dropdown), host, porta, user, senha, banco
            ├── 🌐  Servidor       → Código CFX (ex: "abc123" de cfx.re/join/abc123)
            ├── 🏅  Badge Roles    → selecionar cargos monitorados como badges
            ├── 🎫  Tickets        → categorias, timeout inatividade, canal transcript
            ├── 💡  Sugestões      → canal sugestões, canal resultado, threshold votos
            ├── 🤖  Perfil do Bot  → avatar (URL/upload), banner (URL/upload), nome
            └── 🔐  Liberação      → cargo de liberado, canal de liberação
```

Cada categoria tem botão `← Voltar` e `✅ Salvar`. Credenciais FiveM DB são mascaradas na exibição.

---

## 6. FiveM DB Adapter

### Interface padrão
```typescript
interface FiveMStructure {
  // Verifica WL pelo Discord ID (quando a coluna discord está populada no FiveM DB)
  checkWhitelist(discordId: string): Promise<boolean>
  // Define WL pelo HEX/Steam — usado pelo /release (discord pode ainda não estar no DB)
  setWhitelistByHex(hexId: string, value: boolean): Promise<void>
  // Define WL pelo Discord ID — usado em revogação automática (guildMemberRemove)
  setWhitelistByDiscord(discordId: string, value: boolean): Promise<void>
  isBanned(discordId: string): Promise<boolean>
  getPlayerInfo(discordId: string): Promise<{ hexId: string; charCount: number } | null>
}
```

### Estruturas suportadas
| Código | Tabela principal | Campo WL |
|---|---|---|
| `vrpex` | `vrp_users` | `whitelisted` |
| `vrpexmulti` | `id_users` | `whitelisted` / `whitelist` |
| `crv4` | `vrp_infos` | `whitelist` |
| `crv5` | `summerz_accounts` | `whitelist` |
| `crv6-steam` / `crv6-license` | `accounts` | `whitelist` |
| `crv7-steam` / `crv7-license` | `accounts` | `Whitelist` (case) |
| `warn` | `accounts` | `whitelist` |
| `monkeyportal` | `vrp_infos` | `whitelist` |

`FiveMDB.ts` mantém um pool de conexões por guild, reconecta sob demanda. Credenciais descriptografadas em memória apenas durante uso.

### FiveMAPI
Consulta `https://servers-frontend.fivem.net/api/servers/single/{cfxCode}` para obter player count, nome do servidor, status online/offline.

---

## 7. Segurança

### Guards Centralizados (`src/utils/Permissions.ts`)
```typescript
export const Guards = {
  isAdmin: (member) => member.permissions.has('Administrator'),
  hasRole: (member, roleId) => member.roles.cache.has(roleId),
  isFiveMConfigured: (settings) => !!settings.fivemDbHost,
}
```

### Permissões por Sistema
| Sistema | Permissão |
|---|---|
| `/config` | Administrator |
| `/whitelist` | Qualquer membro |
| `/release` | Cargo staff configurado |
| `/ticket` abrir | Qualquer membro |
| `/ticket` fechar/deletar | Staff ou dono do ticket |
| `/suggest` | Qualquer membro |
| `/msg`, `/embed` | Administrator |
| `/rename` | Administrator |
| `/suspect` | Administrator |
| `/server-info` | Configurável (público ou staff) |

### SQL Injection
Todas as queries FiveM usam prepared statements via `mysql2`. Zero interpolação de string em queries.

### Criptografia de Credenciais
Credenciais FiveM DB criptografadas com AES-256-GCM antes de salvar no Prisma. Chave `ENCRYPTION_KEY` (32 bytes) no `.env` da VPS.

---

## 8. Sistemas — Especificações

### Liberação (`/release`)
- Staff executa `/release @usuario hex:STEAMHEX`
- `hex:STEAMHEX` é o identificador do player no banco FiveM (ex: `steam:110000...`). É obrigatório pois a coluna `discord` no FiveM DB pode não estar populada antes da liberação.
- Fluxo:
  1. Guard: verifica se executor tem o cargo de staff configurado
  2. Bot chama `FiveMDB.setWhitelistByHex(hexId, true)` usando o hex fornecido no comando (não o Discord ID, pois a coluna discord pode ainda não estar no FiveM DB)
  3. Atribui cargo de liberado no Discord
  4. Salva `ReleaseEntry` no Prisma com `hexId`, `userId`, `releasedById` (para auditoria)
  5. Log embed no `log-liberacao`
- O `hexId` não é validado contra o FiveM DB (pode estar offline) — é registrado como fornecido pelo staff para fins de auditoria.
- Dependência: requer cargo de staff configurado no `/config → Cargos`. Portanto, **o admin deve configurar o cargo de staff antes de usar `/release`**.

### Tickets
- Painel com botão "Abrir Ticket" postado pelo admin via `/ticket-panel`
- Usuário seleciona categoria → canal privado `#ticket-XXXX-username` criado
- DM imediata: "✅ Ticket aberto → [link]"
- Staff responde → DM ao usuário: "🔔 Aguardando sua resposta → [botão]"
- Timeout configurável (ex: 24h sem resposta) → aviso no canal + DM → fecha automaticamente
- Fechamento: transcript em embed no `log-tickets` + DM com link
- Status: `OPEN → AWAITING_USER → CLOSED`
- **Mecanismo de timeout:** implementado como um **cron job interno** (usando `node-cron` ou loop com `setInterval` de 5 minutos). A cada ciclo, o bot consulta o Prisma por tickets com `status = OPEN` ou `AWAITING_USER` onde `lastActivity < now - timeout`. Essa abordagem persiste corretamente através de restarts do bot, pois depende do Prisma e não de timers em memória. O campo `lastActivity` é atualizado a cada mensagem enviada no canal do ticket.

### Sugestões
- `/suggest [texto]` posta embed no canal de sugestões com reações ⬆️ / ⬇️.
- **Integridade de votos:** os contadores `upvotes`/`downvotes` no Prisma são atualizados via eventos `messageReactionAdd` / `messageReactionRemove`. O Discord deduplica reações nativamente por usuário — um usuário não pode reagir duas vezes com o mesmo emoji. O bot usa esse comportamento como fonte da verdade (não mantém tabela de voters no Prisma). Ao receber o evento, o bot faz `reaction.count` do Discord e sobrescreve o counter no Prisma (ao invés de incrementar), evitando race conditions.
- Staff: `/suggest-approve [id] [motivo]` ou `/suggest-reject [id] [motivo]`
- Resultado postado no canal de resultado configurado

### Badge Logs
- "Badge" neste contexto refere-se a **cargos de conquista** configurados pelo admin no servidor Discord (ex: cargo "VIP", "Doador", "Veterano") — não às badges de perfil global do Discord (HypeSquad etc.), que não são acessíveis via eventos da API.
- **Configuração:** `/config` terá uma categoria **🏅 Badge Roles** (adicionada ao menu principal) onde o admin seleciona via `RoleSelectMenu` os cargos que devem ser monitorados. Os IDs ficam armazenados como `RoleConfig` no Prisma com key `badge:role:{roleId}` (múltiplos registros).
- Listener em `GuildMemberUpdate` compara `before.roles` vs `after.roles` e filtra apenas os cargos configurados como badge.
- Log em embed no `log-badge` com: membro, cargo adicionado/removido, responsável (se identificável via audit log do Discord).

### Boost Logs
- Listener em `GuildMemberUpdate` detecta início/fim de boost via `premiumSinceTimestamp`.
- **Início de boost:** `before.premiumSinceTimestamp === null && after.premiumSinceTimestamp !== null`
- **Fim de boost:** `before.premiumSinceTimestamp !== null && after.premiumSinceTimestamp === null`
- Ao detectar início, salva `BoostLog { action: "START", boostedSince, userId }` no Prisma.
- Ao detectar fim, busca o `BoostLog` mais recente do usuário para calcular duração (`now - boostedSince`). Isso persiste corretamente através de restarts do bot.
- Log em embed no `log-boost` com: membro, ação (Boostou / Removeu Boost), duração formatada.

### Usuários Suspeitos (`/suspect`)
- `/suspect @usuario [motivo]` aplica cargo de suspeito configurado
- Log no `log-suspeitos`
- `/suspect-remove @usuario` remove cargo

### Enviar Mensagem (`/msg`)
- `/msg canal:[#canal] texto:[...]` — bot posta mensagem simples

### Enviar Embed (`/embed`)
- `/embed` abre modal com campos: título, descrição, cor, canal destino

### Informações do Servidor (`/server-info`)
- Consulta `FiveMAPI.ts` usando o **código CFX** configurado no `/config → Servidor` (campo `fivemCfxCode`).
- Endpoint: `https://servers-frontend.fivem.net/api/servers/single/{cfxCode}`
- Retorna embed com: nome do servidor, players online/max, status (online/offline), mapa atual.

### Rename (`/rename`)
- `/rename @usuario nome:[...]` — renomeia membro via API Discord (bot precisa ter permissão)

### Perfil do Bot
- Via `/config → Perfil do Bot`
- Avatar: URL ou upload (JPEG/GIF/PNG, máx 8MB, 128×128)
- Banner: URL ou upload (JPEG/GIF/PNG, máx 8MB, 680×240)
- Nome: campo de texto

---

## 9. Banco de Dados — Novos Models Prisma

```prisma
// Adições ao GuildSettings (campos novos):
fivemDbStructure   String?
fivemDbHost        String?
fivemDbPort        Int?      @default(3306)
fivemDbUser        String?
fivemDbPassEnc     String?   // AES-256-GCM encrypted
fivemDbName        String?
fivemCfxCode       String?   // CFX server code para cfx.re API (ex: "abc123")
// suspiciousMode: manter como String @default("ROLE") conforme já existe no schema atual

// suspiciousMode: manter como String @default("ROLE") no GuildSettings existente.
// Não converter para enum pois só existe um valor suportado neste escopo —
// um enum single-value não agrega valor e adiciona complexidade de migration desnecessária.

model TicketCategory {
  id        String  @id @default(cuid())
  guildId   String
  label     String
  emoji     String?
  order     Int
  guild     GuildSettings @relation(fields: [guildId], references: [id], onDelete: Cascade)
  tickets   Ticket[]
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

enum TicketStatus { OPEN  AWAITING_USER  CLOSED }

model Suggestion {
  id          String           @id @default(cuid())
  guildId     String
  userId      String
  content     String
  messageId   String?
  upvotes     Int              @default(0)
  downvotes   Int              @default(0)
  status      SuggestionStatus @default(PENDING)
  reviewedById String?
  reviewNote  String?
  createdAt   DateTime         @default(now())
  guild       GuildSettings    @relation(fields: [guildId], references: [id], onDelete: Cascade)
  @@index([guildId, status])
}

enum SuggestionStatus { PENDING  APPROVED  REJECTED }

model ReleaseEntry {
  id           String   @id @default(cuid())
  guildId      String
  userId       String
  discordTag   String
  hexId        String   // HEX/Steam fornecido pelo staff — armazenado para auditoria
  releasedById String
  releasedAt   DateTime @default(now())
  guild        GuildSettings @relation(fields: [guildId], references: [id], onDelete: Cascade)
  @@index([guildId, userId])
}

enum BoostAction { START  END }

model BoostLog {
  id           String      @id @default(cuid())
  guildId      String
  userId       String
  action       BoostAction
  boostedSince DateTime?   // premiumSinceTimestamp no momento do evento START
  detectedAt   DateTime    @default(now())
  guild        GuildSettings @relation(fields: [guildId], references: [id], onDelete: Cascade)
}

// Novos LogTypes a adicionar ao enum LogType:
// TICKET_OPENED, TICKET_CLOSED, SUGGESTION_CREATED, SUGGESTION_APPROVED,
// SUGGESTION_REJECTED, RELEASE_DONE, SUSPECT_ADDED, SUSPECT_REMOVED,
// BADGE_ROLE_ADDED, BADGE_ROLE_REMOVED, BOOST_STARTED, BOOST_ENDED,
// BOT_PROFILE_CHANGED
```

---

## 10. Logs Segmentados

| Chave (ChannelConfig) | Sistema |
|---|---|
| `log-geral` | config, erros, sistema |
| `log-whitelist` | WL submissões, aprovações, reprovações, revogações |
| `log-tickets` | abertura, fechamento, transcripts |
| `log-sugestoes` | sugestões, aprovadas, reprovadas |
| `log-badge` | badges |
| `log-boost` | boosts |
| `log-liberacao` | liberações FiveM |
| `log-suspeitos` | suspeitos |

Todos os logs são **embeds** com timestamp, autor, cor por tipo (verde=ok, amarelo=atenção, vermelho=crítico).

---

## 11. Fases de Entrega

| Fase | Conteúdo | Observações |
|---|---|---|
| **0** | Refatoração Core: CommandLoader, EventLoader, InteractionRouter (com convenção de prefixos), Guards, ConfigSession, embeds padronizados | Bloqueante para todas as fases |
| **1** | Config Paginado Completo + Perfil do Bot + todos os campos de configuração (cargos, canais, FiveM DB, CFX code) | Deve vir antes de Liberação para que cargo de staff possa ser configurado |
| **2** | FiveM DB Adapter (8 estruturas) + FiveMAPI | Depende de Fase 1 (config de credenciais) |
| **3** | Liberação ID/HEX (`/release`) | Depende de Fase 1 (cargo staff) e Fase 2 (FiveMDB) |
| **4** | Logs Segmentados (Badge Roles, Boost, canais por sistema) | Depende de Fase 1 (config de canais) |
| **5** | Tickets (multi-categoria, DM, transcript, timeout) | Depende de Fase 1 (config de categorias e canal) |
| **6** | Sugestões | Depende de Fase 1 (config de canais) |
| **7** | Usuários Suspeitos | Depende de Fase 1 (cargo suspeito) |
| **8** | Utilitários: `/msg`, `/embed`, `/server-info`, `/rename` | Depende de Fase 2 (CFX code para server-info) |
