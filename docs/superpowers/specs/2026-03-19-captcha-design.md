# Captcha de Verificação — Design

**Data:** 2026-03-19

---

## 1. Contexto

Quando um novo membro entra no servidor, o bot envia automaticamente uma mensagem no canal de verificação configurado. O membro tem 10 minutos e 3 tentativas para resolver um CAPTCHA baseado em imagem. Ao passar, recebe o cargo configurado pelo admin. Ao falhar 3 vezes ou expirar o tempo, é kickado.

Este sistema é **independente da whitelist** — é uma barreira anti-bot de entrada no servidor.

---

## 2. Fluxo Completo

```
Membro entra no servidor
  └── captchaEnabled? Não → no-op
  └── Sim
        ├── Bot posta mensagem no canal de verificação mencionando @membro
        │     Embed: texto configurável + botão "✅ Verificar"
        │
        ├── Membro clica "✅ Verificar"
        │     └── Bot gera imagem CAPTCHA (código 5 chars)
        │     └── Resposta efêmera com imagem + dropdown (1 certo + 3 errados)
        │     └── Sessão registrada em memória (10min timeout)
        │
        ├── Membro seleciona resposta
        │     ├── CORRETO
        │     │     └── Atribui cargo configurado
        │     │     └── Edita mensagem: "✅ Verificado!"
        │     │     └── Deleta mensagem do canal após 5s
        │     │
        │     └── ERRADO
        │           ├── tentativas restantes > 0 → novo CAPTCHA + decrementa tentativa
        │           └── tentativas = 0 → kick + log
        │
        └── Timeout (10min sem resposta)
              └── Kick + log
```

---

## 3. Geração de Imagem CAPTCHA

**Lib:** `canvas` (npm: `@napi-rs/canvas` — variante sem dependências nativas de sistema, mais adequada para VPS)

**Especificação da imagem:**
- Tamanho: 240×80 px
- Background: cor clara aleatória (ex: `#f0f0f0` a `#ffffff`)
- Código: 5 caracteres alfanuméricos excluindo chars ambíguos: sem `0`, `O`, `1`, `l`, `I`
  - Charset: `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`
- Fonte: bold, tamanho 36px, com rotação aleatória leve (±15°) por caractere
- Cor do texto: escuro com leve variação por char
- Ruído: 5-8 linhas diagonais aleatórias sobre o texto (cor semi-transparente)
- Exporta como PNG Buffer

**Opções incorretas no dropdown:**
- 3 códigos aleatórios do mesmo charset e mesmo comprimento
- Embaralhados junto com o código correto

---

## 4. Sessões em Memória

```typescript
interface CaptchaSession {
  code: string;           // resposta correta
  attempts: number;       // inicia em 3, decrementa a cada erro
  channelMessageId: string; // ID da mensagem no canal (para deletar)
  timer: NodeJS.Timeout;  // clearTimeout ao resolver
}

// Map<`${guildId}:${userId}`, CaptchaSession>
const sessions = new Map<string, CaptchaSession>();
```

- Timeout de 10 minutos: ao expirar → kick + delete mensagem do canal
- Sessão removida ao resolver (correto ou kick)

---

## 5. CustomIds (prefixo `cap:`)

| Interação | CustomId | Descrição |
|---|---|---|
| Botão verificar | `cap:verify:{userId}` | Abre CAPTCHA efêmero |
| Select resposta | `cap:answer:{userId}` | Submete resposta |

---

## 6. Schema Prisma — Adições ao GuildSettings

```prisma
captchaEnabled  Boolean @default(false)
captchaText     String? // Texto do embed de boas-vindas (configurável)
```

Cargo e canal usam os sistemas existentes:
- **Cargo:** `RoleConfig { key: 'captcha:role' }`
- **Canal:** `ChannelConfig { key: 'captcha:verify' }`

---

## 7. Constantes

```typescript
// CHANNEL_KEYS (constants.ts)
CAPTCHA_VERIFY: 'captcha:verify'

// ROLE_KEYS (constants.ts)
CAPTCHA_VERIFIED: 'captcha:role'
```

---

## 8. Estrutura de Arquivos

```
src/modules/captcha/
├── generator.ts     # Geração de imagem CAPTCHA via @napi-rs/canvas
├── store.ts         # Sessões em memória + timeout
├── handler.ts       # guildMemberAdd + interaction handlers (verify button + answer select)
└── module.ts        # BotModule: event guildMemberAdd + interactions cap:

src/modules/panel/pages/captcha.ts   # Página /config → Captcha

Modificar:
├── prisma/schema.prisma              # +captchaEnabled, +captchaText
├── src/core/constants.ts             # +CAPTCHA_VERIFY, +CAPTCHA_VERIFIED
├── src/modules/panel/components.ts   # +botão Captcha no menu principal (3ª linha)
├── src/modules/panel/handler.ts      # +roteamento cfg:page:captcha + cfg:captcha:*
└── src/core/registry.ts              # +captchaModule
```

---

## 9. Página `/config → Captcha`

**Embed:** mostra status atual (ativo/inativo), canal configurado, cargo configurado, texto configurado.

**Componentes:**
- Row 1: Botão "Ativar/Desativar" toggle | Botão "📝 Editar Texto" (abre modal) | Botão "← Voltar"
- Row 2: ChannelSelectMenu — canal de verificação
- Row 3: RoleSelectMenu — cargo ao passar

**Modal "Editar Texto":**
- Campo: texto do embed enviado ao membro (max 500 chars)
- Placeholder: "Você precisa confirmar que é humano para acessar o servidor."

---

## 10. Segurança

- O dropdown sempre mostra 4 opções embaralhadas (1 correto + 3 errados) — não previsível
- Sessão validada pelo `userId` — outro usuário não pode responder pelo membro
- CustomId `cap:verify:{userId}` e `cap:answer:{userId}` — handler valida que `interaction.user.id === userId`
- Kick silencioso sem mensagem pública ao falhar (apenas log interno)

---

## 11. Logs

- Kick por CAPTCHA: `writeAuditLog` com `LogType.MEMBER_KICK` (ou reusar type existente)
- Verificado: `writeAuditLog` com `LogType.MEMBER_AUTOROLE` (role atribuído)
- Sem canal de log dedicado — usa `LOGS_GENERAL` existente

---

## 12. Limitações Conhecidas

- Sessões em memória são perdidas em restart do bot → membro que não verificou antes do restart precisará entrar novamente
- Bot precisa de permissão `KickMembers` no servidor
- `@napi-rs/canvas` requer Node 18+ (já cumprido: projeto usa Node 20+)
