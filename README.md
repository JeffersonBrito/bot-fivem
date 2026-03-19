# NovaVitta Discord Bot (FiveM)

Bot modular com configuracao por painel no Discord, banco PostgreSQL e base para os sistemas estilo "Basic".

## O que ja esta implementado

- Painel `/config` com:
  - modo de whitelist (`AUTO`, `STAFF`, `RELEASE_ONLY`)
  - toggle de `autorole`
  - toggle de `remocao WL ao sair`
  - selecao de cargo visitante
  - selecao de cargo aprovado automatico
  - selecao de canal de logs gerais
  - selecao de canal de analise de whitelist
- `/whitelist` com fluxo funcional:
  - `AUTO`: prova multipla escolha com pontuacao e aprovacao automatica por percentual
  - `STAFF`: envio por modal para analise com botoes Aprovar/Reprovar
  - `RELEASE_ONLY`: redirecionamento para fluxo de liberacao
- Autorole no `guildMemberAdd`
- Revogacao de whitelist aprovada no `guildMemberRemove` (quando habilitado)
- Trilhas de auditoria em banco + envio em canal de logs gerais
- Prisma + PostgreSQL + Docker Compose

## Requisitos

- Node.js 20+
- Docker (para banco local)

## Setup local

1. Copie `.env.example` para `.env` e preencha token/client id.
2. Suba o banco:

```bash
docker compose up -d
```

3. Instale dependencias:

```bash
npm install
```

4. Gere cliente Prisma e aplique migration:

```bash
npm run prisma:generate
npm run prisma:migrate -- --name init
```

5. Rode em desenvolvimento:

```bash
npm run dev
```

## Producao (Postgres / Heidi)

- Aponte `DATABASE_URL` para o Postgres de producao.
- Rode:

```bash
npm run prisma:deploy
npm run build
npm run start
```

## Estrutura

- `src/modules/panel`: painel de configuracao
- `src/modules/whitelist`: fluxo de whitelist
- `src/modules/logs`: auditoria e logs
- `prisma/schema.prisma`: modelo de dados

## Proximos sistemas (planejados)

- Liberacao de ID/HEX com validacoes e vinculo
- Infos FiveM/RedM
- Sugestoes
- Wipe
- Usuarios suspeitos
- Rename via webhook privado
- Canais de logs completos segmentados
- Personalizacao de perfil do bot (nome/avatar/banner)
