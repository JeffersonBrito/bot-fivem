# 📋 DOCUMENTAÇÃO DE SCRAPING — BASIC Guide (Lisboadas.dev)
> Gerado para recriação 100% fiel do BOT. Fonte: https://basic.lisboadas.guide

---

## 🌐 Informações Gerais do Site

| Campo | Valor |
|---|---|
| **URL Base** | `https://basic.lisboadas.guide` |
| **Título do site** | BASIC GUIDE - Lisboadas.dev |
| **Framework** | VitePress (SSG estático) |
| **Licença** | MIT |
| **Copyright** | Todos Direitos Autorais Reservados © 2026 |
| **Tema** | Dark mode |
| **Cor de destaque** | Azul (#3b82f6) |

---

## 🧭 Estrutura de Navegação

### Header (Top Nav)
```
Logo: "$ lisboadas BASIC"
Links: Home | Formas de Pagamento | Termos de Serviço | FAQ
Redes: instagram | x (twitter) | github | discord
Search: botão "Search ⌘K"
```

### Sidebar (Menu Lateral Esquerdo)
```
── Tutorial Inicial          → /tutorial
── Configurações             → /settings
── Cargos Padrões            → /default-roles
── Canais de Serviço         → /channels
── Comandos                  → /commands

[Seção: Sistemas]
── Autorole                  → /systems/autorole
── Auto Remoção de Acesso    → /systems/rem-auto-wl
── Badge Logs                → /systems/badge
── Boost Logs                → /systems/boost
── Canais de Logs            → /systems/channels-logs
── Enviar Mensagem           → /systems/message
── Enviar Embed              → /systems/embed
── Informações do Servidor   → /systems/server-info
── Liberação                 → /systems/release
── Rename                    → /systems/rename
── Sugestões                 → /systems/suggestions
── Tickets                   → /systems/tickets
── Usuários Suspeitos        → /systems/suspect-user
── Wipe                      → /systems/wipe
── Whitelist                 → /systems/whitelist

[Links Externos]
── Colar.app    → https://colar.app
── Status API   → https://status.lisweb.systems/
```

### Footer (Global)
```
Paginação: "← Previous page" | "Next page →"
Rodapé: "Lançado sob a Licença MIT."
Rodapé: "Todos Direitos Autorais Reservados © 2026"
```

---

## 🎨 Sistema de Design / Componentes de UI

### Callout Blocks (Blocos de Alerta)
| Tipo | Cor | Label |
|---|---|---|
| **Dica** | Azul escuro | "Dica" |
| **INFO** | Cinza neutro | "INFO" |
| **Atenção** | Dourado/amarelo | "Atenção" |
| **CUIDADO!** | Laranja/vermelho | "CUIDADO!" |

### Inline Code Tags
Texto em destaque no meio do parágrafo usa estilo `<code>` com fundo escuro e texto azul claro.
Exemplos: `!config`, `!ajuda`, `VISITANTE`, `ROLEVISITANTE`, `vrpex`, `5 minutos`, `CARGO`

### Badges de Página
Algumas páginas exibem uma badge azul ao lado do H1:
```
comando vinculado: !nomecomando
```

### Ícones de Cabeçalho (Font Awesome)
| Página | Ícone FA |
|---|---|
| Autorole | fa-user-tie |
| Auto Remoção | fa-user (com ×) |
| Badge Logs | fa-certificate |
| Boost Logs | fa-hands-helping |
| Canais de Logs | fa-file-lines |
| Enviar Mensagem | fa-paper-plane |
| Enviar Embed | fa-comment |
| Informações do Servidor | fa-circle-info |
| Liberação | fa-square-check |
| Rename | fa-pen-to-square |
| Sugestões | fa-comment-dots |
| Tickets | fa-folder |
| Usuários Suspeitos | fa-user-shield |
| Wipe | fa-broom |
| Whitelist | fa-list |

### Acordeão Expansível
Padrão visual: `▶ Título` → clique expande conteúdo.

---

## 📄 HOME — `/`

**Título:** Basic Guide Lisboadas  
**Subtítulo:** "Uma grande ajuda em seus serviços ativos, consulte busque e solucione qualquer dúvida diretamente por aqui."

**Botões de acesso rápido:**
- `Tutorial Inicial` → /tutorial
- `Configurações` → /settings
- `Cargos Padrões` → /default-roles

**Cards (3 colunas):**
1. **Deixando seu Tempo Livre** — "Múltiplas funções onde o objetivo sempre será automatizar seu atendimento os usuários deixando você e sua equipe com tempo livre para fazer qualquer outro recurso."
2. **Sem Frescuras** — "Configure seu bot diretamente do seu discord, sem precisar de um painel externo para te encher de dores de cabeça, auxílio pela documentação + comandos do próprio bot."
3. **Múltiplas Funções** — "Muitos sistemas para deixar seu discord ainda mais otimizado e entrega em um tempo recorde."

---

## 📘 Tutorial Inicial — `/tutorial`

**H1:** Tutorial de Instalação  
**On this page:** Criando seu BOT | Contratar o Serviço

**Introdução:**
> A instalação do seu serviço é simples de ser feita e rápida. De forma que você terá seu bot **PERSONALIZADO** ativo e gerenciado pelo nosso serviço no final de toda configuração.

> Antes de iniciar a contratação em nosso discord crie ou busque a **TOKEN** do bot desejado em no [Discord Developer Portal](https://discord.com/developers), após a criação e já com a **TOKEN** em mãos você poderá contratar o serviço em nosso discord.

---

### Seção: Criando seu BOT

> Para criar seu bot através do portal, você vai até o botão:

**UI:** Botão `New Application` (roxo/azul Discord)

> Após isso irá dar início em sua criação, após cria-lo vá até as configurações dele em:

**UI:** Botão `⚙️ Installation`

> Nessa etapa apenas desative a opção `User Install`:

**UI:**
```
SELECT METHODS
☐ User Install   ✅ Guild Install
```

> E o install link, deixe em `none`:

**UI:**
```
Install Link
Use our provided in...
[ None ▼ ]
```

> Após isso vá em Bot:

**UI:** Menu lateral "Bot"

> Em seguida desabilite a opção de bot público:

**UI:** Toggle "Public Bot" → OFF

> E ative as últimas 3 opções:

**UI:**
```
✅ Presence Intent
✅ Server Members Intent
✅ Message Content Intent
```

**[ATENÇÃO]** A etapa acima é muito importante para o funcionamento correto do serviço.

> Após isso clique em **Reset Token** para pegar o TOKEN do seu bot, é muito importante ele para a configuração do mesmo em nosso sistema.

> Após esses passos e com a TOKEN já em mãos é só ir em **OAuth2**, em **OAuth2 URL Generator**, selecionar **BOT**, copiar o link gerado e por ele adicionar o bot em cada servidor que você deseja utilizar nossas funções.

**[INFO]** Lembre de adicionar um cargo com permissão **ADMIN** no discord ao bot quando ele entrar. Ou caso prefira no OAuth2 URL Generator, dentro do painel de developers do discord, após selecionar BOT selecione em Bot Permissions a opção **Administrator** e automaticamente ao bot entrar em todos discord, com o link gerado, cria um cargo com o nome dele já com ADMIN ativo nas permissões, só lembre de colocar o cargo alto para não haver risco de alguém do seu discord / staff poder gerenciá-lo.

> Após fazer a criação do bot adicione-o no seu **DISCORD PRINCIPAL** e em um **DISCORD SECUNDÁRIO PARA REGISTRO DE LOGS** (pode ser um discord de logs do seu servidor de jogos caso possua um já organizado com as devidas permissões da staff ou apenas criar um novo) e não correr riscos de sua equipe / staff poder ter acesso de deletar os logs sem sua permissão...

**[ATENÇÃO]** Indico utilizar um BOT exclusivo para essa função e não compartilhar a TOKEN do mesmo, nunca e em momento algum irei fazer algo para prejudicar quaisquer servidor envolvendo sua TOKEN ela será de uso exclusivo do CÓDIGO DO BOT e seus serviços prestados. Para evitar qualquer futura confusão de má funcionamento do serviço e também para que não haja nenhum tipo de conflito que atrapalhe no funcionamento do serviço contratado aqui comigo.

---

### Seção: Contratar o Serviço

> Agora com seu TOKEN em mãos retorne ao seu **ATENDIMENTO** aberto em meu discord, caso não esteja com um aberto inicie um novo, para você realizar o pagamento da sua assinatura e assim os dados serem repassados para ativação do serviço assim que comprovado o primeiro pagamento da assinatura e retirada todas suas possíveis dúvidas via ATENDIMENTO.

---

## ⚙️ Configurações — `/settings`

**H1:** Configurações  
**On this page:** Estrutura do Banco de Dados FIVEM | Configurando / Personalizando o BOT | Padrão e Limitações Avatar / Banner | Conexão com o Banco de Dados

**Introdução:**
> Cada base segue um padrão, então na hora de selecionar sua base nas configurações tenha em mente a estrutura que irá precisar seguindo os exemplos abaixo:

---

### Seção: Estrutura do Banco de Dados — `FIVEM` (badge)

**[DICA]** Cada estrutura de base possui seu código em **DESTAQUE NO FINAL DO NOME** para você fazer a configuração no bot para atualizar caso você precise. Esse código também estará dentro de cada especificação de cada estrutura para copia fácil dele e explicação de alguns também.

---

#### ▶ VRPex - Default `vrpex`

> Para o padrão que usa vrp_users na estrutura contendo whitelisted, caso na tabela não contenha a coluna discord execute o código abaixo em seu banco de dados:
```sql
ALTER TABLE vrp_users ADD discord varchar(50) null;
```

**Estrutura do Banco de Dados:**

| Tabela | Colunas |
|---|---|
| vrp_users | id, discord, whitelisted, banned |
| vrp_user_identities | user_id |

**Código Estrutura:** `vrpex`

---

#### ▶ VRPex - Multi Characters `vrpexmulti`

> Para o padrão que usa id_users na estrutura contendo whitelisted ou whitelist, caso na tabela não contenha a coluna discord execute o código abaixo em seu banco de dados:
```sql
ALTER TABLE id_users ADD discord varchar(50) null;
```

**Estrutura do Banco de Dados:**

| Tabela | Colunas |
|---|---|
| id_users | steam, discord, whitelisted/whitelist, banned |
| vrp_user_identities | user_id |

**Código Estrutura:** `vrpexmulti`

---

#### ▶ VRPex - Creative V4 `crv4`

> Para o padrão que usa vrp_infos na estrutura contendo whitelist, caso na tabela não contenha a coluna discord execute o código abaixo em seu banco de dados:
```sql
ALTER TABLE vrp_infos ADD discord varchar(50) null;
```

**Estrutura do Banco de Dados:**

| Tabela | Colunas |
|---|---|
| vrp_infos | steam, discord, whitelist, banned |
| vrp_characters | Qualquer opção, basta apenas existir |

**Código Estrutura:** `crv4`

---

#### ▶ VRPex - Creative V5 `crv5`

> Para o padrão que usa summerz_accounts na estrutura contendo whitelist, caso na tabela não contenha a coluna discord execute o código abaixo em seu banco de dados:
```sql
ALTER TABLE summerz_accounts ADD discord varchar(50) null;
```

**Estrutura do Banco de Dados:**

| Tabela | Colunas |
|---|---|
| summerz_accounts | steam, discord, whitelist |
| summerz_characters | id, steam |
| summerz_banneds | steam |

**Código Estrutura:** `crv5`

---

#### ▶ VRPex - Creative Network 1 `crv6-steam|license`

> Para o padrão que usa accounts na estrutura contendo whitelist, caso na tabela não contenha a coluna discord execute o código abaixo em seu banco de dados:
```sql
ALTER TABLE accounts ADD discord varchar(50) null;
```

**Estrutura do Banco de Dados:**

| Tabela | Colunas |
|---|---|
| accounts | steam/license, discord, whitelist |
| characters | id, steam/license |
| banneds | steam/license |

**Código Estrutura:** `crv6-steam` ou `crv6-license`  
> Sobre o steam|license use de acordo com sua estrutura se tiver presente steam em sua estrutura utilize `-steam` se tiver license use apenas o `-license` no final do código. Obrigatoriamente tem que ter um ou outro para configura-lo.

---

#### ▶ VRPex - Creative Network 2 `crv7-steam|license`

> Para o padrão que usa accounts na estrutura contendo Whitelist, caso na tabela não contenha a coluna Discord execute o código abaixo em seu banco de dados:
```sql
ALTER TABLE accounts ADD Discord varchar(50) null;
```

**Estrutura do Banco de Dados:**

| Tabela | Colunas |
|---|---|
| accounts | Steam/License, Discord, Whitelist |
| characters | id, Steam/License |

**Código Estrutura:** `crv7-steam` ou `crv7-license`

---

#### ▶ VRPex - Warn Nuis `warn`

> Para o padrão que usa accounts na estrutura contendo whitelist, caso na tabela não contenha a coluna discord execute o código abaixo em seu banco de dados:
```sql
ALTER TABLE accounts ADD discord varchar(50) null;
```

**Estrutura do Banco de Dados:**

| Tabela | Colunas |
|---|---|
| accounts | steam, discord, whitelist |
| characters | id, steam |

**Código Estrutura:** `warn`

---

**[CUIDADO!]** As bases abaixo o suporte é garantindo também... Porém CUIDADO são bases com avaliações negativas devido falta de suporte e/ou problemas de códigos constantes que dificultam o funcionamento do seu servidor.

---

#### ▶ VRPex - Monkey Portal `monkeyportal`

> Para o padrão que usa vrp_infos na estrutura contendo whitelist, caso na tabela não contenha a coluna dc execute o código abaixo em seu banco de dados:
```sql
ALTER TABLE vrp_infos ADD dc varchar(50) null;
```

**Estrutura do Banco de Dados:**

| Tabela | Colunas |
|---|---|
| vrp_infos | discord, dc, whitelist, banned |
| vrp_users | discord, id, name, name2 |
| vrp_vehicles | id, user_id, vehicle, plate, phone |

**Código Estrutura:** `monkeyportal`

---

**[DICA]** Bases com padrões não listados podem ser adicionadas sim ou já ter um sistema adaptado para ela, entre em contato e verifique disponibilidade.

**[DICA]** A estrutura exemplificada mostra o nome de tabelas essenciais para o funcionamento do bot e também as colunas que o bot irá utilizar dentro de cada tabela. Não limite o acesso do bot apenas para essas tabelas, caso contrário poderá atrapalhar no restante do funcionamento e lógica do serviço.

---

### Seção: Configurando / Personalizando o BOT
**Badge:** `comando vinculado: !config`

> Através do comando `!config` você pode alterar algumas coisas em seu bot como: Avatar, Nome, Conexão com o Banco de Dados, Conexão com o Servidor, cargos e canais configurados no bot, consulte o comando para ver as funções atualizadas que o mesmo consegue fazer. Lembrando que quem não tem acesso, apenas CARGO ADM conseguirá apenas alterar NOME e AVATAR do bot.

---

### Seção: Padrão e Limitações Avatar / Banner do Perfil do BOT

#### Avatar
- Tamanho máximo: **8MB**
- Tipos de arquivo: **JPEG, GIF ou PNG**
- Proporção: **128×128**

#### Banner
- Tamanho máximo: **8MB**
- Dimensões: **680×240**
- Tipos de arquivo: **JPEG, GIF ou PNG**

**[ATENÇÃO]** Essas limitações de tamanhos e tipo de arquivo podem não condizer realmente com o que o discord solicita, então mantenha isso como uma margem se não alterar em seu bot reduza até o discord aceitar.

---

### Seção: Conexão com o Banco de Dados

> Você precisa criar um **USUÁRIO** e **SENHA EXCLUSIVO** para configurar no BOT para ele ter acesso ao banco de dados do servidor, caso contrário todas funções vinculadas a seu servidor não funcionarão. Para isso você pode seguir o guia em video abaixo:

**[Vídeo demonstrativo embutido na página]**

**[DICA]** Esse é um video demonstrativo, a senha que aparece nele não aparecerá para você. Selecione uma de seu gosto no que aparecer.

**[ATENÇÃO]** Lembrando que é necessário criar um login no banco de dados do servidor com acesso externo (`%` no lugar de `localhost`) e abrir a porta `3306` para acesso externo (mesmo processo que é feito com a porta padrão do seu servidor `30120`).

---

## 🎭 Cargos Padrões — `/default-roles`

**H1:** Cargos Padrões  
**On this page:** Descrição dos Cargos Configurados por Padrão | Sobre todos os cargos

**Introdução:**
> Sempre na instalação é configurado cargos **Visitante**, **Análise**, **Entrevista**, **Liberação** e **BAN**. Esses cargos são responsáveis pelo gerenciamento do **BOT** na whitelist e o bot tem interação com alguns canais.

**[ATENÇÃO]** A depender do tipo de serviço configurado é normal que alguns desses cargos não sejam configurados a depender da necessidade dos sistemas adquiridos na hora da assinatura.

**[DICA]** Esses cargos podem ser reconfigurados a qualquer hora sem depender de suporte, utilizando o comando `!ajuda` e realizando a configuração do cargo que você deseja atualizar.

> Todos esses recursos você pode **ALTERAR NOME** ou **MOVER DA POSIÇÃO NA LISTA DE CANAIS** tranquilamente, o que não pode ser feito de jeito nenhum é **EXCLUIR ALGUM DELES**, caso aconteça isso me avise o quanto antes por que pode influenciar no funcionamento de alguma função do bot. O seu bot entrega o **CARGO** de Visitante a todos que entram no discord e faz uma checagem em X tempo para ver quem está sem cargo. (se caso não houver sistema de verificação de usuário ativo em seu bot).

---

### Seção: Descrição dos Cargos Configurados por Padrão

Exibidos como **acordeões expansíveis** (`▶ Nome do Cargo`):

#### ▶ Visitante
> Ele servirá para quem entrou em seu discord, esse cargo servirá de **AUTO ROLE**. (CARGO ENTREGUE NA ENTRADA DO USUÁRIO EM SEU SERVIDOR)

#### ▶ Análise
> Esse cargo servirá para pessoas que enviaram sua WL **POR ANALISE** e estão aguardando análise da mesma em seu servidor.

#### ▶ Entrevista
> Esse cargo é referente a análise da WL, caso o staff não se sinta seguro na WL do usuário e não queira aprova-lo terá a opção de enviá-lo para entrevista e assim aguardar a entrevista.

#### ▶ Liberação
> Esse cargo o usuário recebe após ser aprovado na **ENTREVISTA** ou automaticamente pelo BOT no Sistema de WL por Análise ou automática após aprovado(a).

#### ▶ Cidadão
> Esse cargo é entregue após o usuário realizar sua liberação na cidade.

#### ▶ BAN / Banimento
> Esse cargo será utilizada para que usuários que saíram do seu discord com BAN ativo para tentar burlar o sistema receberem ela de volta caso estejam banidos no servidor.

---

### Seção: Sobre todos os cargos

| Nomenclatura | Funcionalidade |
|---|---|
| `ROLEAGUARDANDO` | Cargo que usuário recebe após ser aprovado no sistema de whitelist e não enviado para a entrevista, serve para o usuário fazer a liberação no sistema de liberação de acesso |
| `ROLEANALIZE` | Cargo que usuário recebe após enviar sua whitelist para análise staff |
| `ROLEAPPROVEDWLAUTO` | Cargo que usuário irá receber após aprovado na whitelist automática se for aprovado |
| `ROLEBAN` | Cargo que usuário recebe caso tente sair e entrar no servidor e esteja banido in game |
| `ROLECIDADAO` | Cargo que usuário recebe após fazer a liberação de acesso pelo sistema de liberação de acesso |
| `ROLEENTREVISTA` | Cargo que usuário recebe caso seja enviado para entrevista no sistema de whitelist |
| `ROLEVISITANTE` | Cargo que o usuário recebe quando entra no servidor, ou em caso de ter o sistema de verificação ativo recebe após a verificação |

**[DICA]** Se você sentiu falta de algum cargo aqui por favor reporte o quanto antes para ser adicionado a explicação do mesmo aqui.

---

## 📁 Canais de Serviço — `/channels`

**H1:** Canais de Serviço  
**On this page:** Canais Sistemas | Canais Logs

**Introdução:**
> Cada canal configurado no **BOT** existe uma função e por aqui você obtém a explicação de funcionalidade de cada possível canal em seu serviço ativo para caso precise reconfigurar-lo saber para que o mesmo serve.

---

### Canais Sistemas

| Nomenclatura | Funcionalidade |
|---|---|
| `CANALBOASVINDAS` | Canal que o bot envia uma mensagem de boas vindas ao usuário que entrar no seu servidor |
| `CANALCHANGELOG` | Canal onde será informado os changelogs do servidor, todo padronizado pelo sistema de changelog do bot |
| `CANALINFOS` | Canal de informações do servidor (onde o bot irá padronizar o status atual captado pela api) |
| `CANALLIBERACAO` | Canal onde o usuário irá liberar o acesso ao servidor após ser aprovado na whitelist ou na entrevista |
| `CANALREGRAS` | Canal de referência para o bot indicar onde estão todas as regras do servidor |
| `CANALTICKET` | Canal responsável por abertura de tickets do Sistema de Tickets |
| `CANALWL` | Canal para envio de whitelist |

---

### Canais Logs

| Nomenclatura | Funcionalidade |
|---|---|
| `CANALLOGS` | Canal de logs gerais do serviço prestado |
| `CANALLOGSALFANDEGA` | Canal de registro de entrada e saída de usuários do seu servidor |
| `CANALLOGSCHAMADOS` | Canal de logs do sistema de ticket |
| `CANALCOMANDOS` | Canal de comandos do bot, alguns comandos são de uso exclusivo nesse canal |
| `CANALLOGSCHANGELOG` | Canal de logs do sistema de changelog |
| `CANALLOGSLIBERACAO` | Canal de logs do sistema de liberação |
| `CANALLOGSMEMBERS` | Canal de logs sobre qualquer alteração no membro do seu servidor |
| `CANALLOGSWL` | Canal de logs do sistema de whitelist |

**[INFO]** Caso você deseje um canal de logs sobre mensagens (editadas, apagadas e afins) é só criar um canal com nome **mensagens** na categoria de logs do seu bot.

**[DICA]** Caso você não encontre a descrição de algum canal em especifico reporte para ser adicionada o quanto antes.

---

## >_ Comandos — `/commands`

**H1:** Comandos  
**Badge:** `comando vinculado: !ajuda`

> Através do comando `!ajuda` você descobrirá a disponibilidade dos comandos, são diversos para dar ainda mais função em seu gerenciamento do servidor e te auxiliar no máximo de coisas possíveis.

**[DICA]** Esses comandos podem ser alterados com o passar do tempo a depender da disposição dos mesmos, adicionar comandos pode ser mais frequente do que remover os que já tem.

**[ATENÇÃO]** Não é demonstrado nenhum comando por motivo de privacidade e segurança e também por se tratar de um adicional que está apenas para dar ainda mais função em seu gerenciamento do servidor.

---

---

# ⚙️ SISTEMAS

---

## 👤 Autorole — `/systems/autorole`

**H1:** Autorole  
**Ícone:** fa-user-tie  
**Paginação:** ← Comandos | Auto Remoção de Acesso →

**[DICA]** A entrega do cargo `VISITANTE` é feita de acordo com o cargo `ROLEVISITANTE` configurado no BOT.

> Basicamente é a entrega automática do cargo de visitante em seu servidor. O mesmo é configurado na primeira configuração do seu bot e pode ser alterado pelo `!config` a qualquer momento pelo cliente.

> Em conjunto a cada `5 minutos` é feita uma verificação para ver os usuários que não possuem um `CARGO` assim fazendo a entrega do mesmo.

---

## 👤× Auto Remoção de Acesso — `/systems/rem-auto-wl`

**H1:** Auto Remoção de Acesso  
**Paginação:** ← Autorole | Badge Logs →

> É um sistema incluso em todos os bots para servidores que possuam configuração de **WHITELIST** sendo checado por saída de usuário se o mesmo tem **WHITELIST** no servidor e se caso ainda tenha removendo.

---

## 🏅 Badge Logs — `/systems/badge`

**H1:** Logs Badge  
**Paginação:** ← Auto Remoção de Acesso | Boost Logs →

> Sistema que vai deixar marcado quando um usuário configurou a `BADGE` do servidor no perfil dele ou removeu a `BADGE` do servidor do perfil dele. O log é entregue no canal de logs de `MEMBROS`.

**[INFO]** Esse sistema é apenas para registro e confirmação que o usuário configurou ou removeu, não fará nem será para configurar entrega de item pelo uso do usuário.

---

## 💎 Boost Logs — `/systems/boost`

**H1:** Logs Boost  
**Paginação:** ← Badge Logs | Canais de Logs →

> Sistema que entrega o registro de adição / remoção do boost do usuário, apenas se o usuário está com boost ativo ou inativo, não contabiliza mais de 1 entrega de boost por limitações do próprio discord.

**[INFO]** Esse sistema é apenas para registro e confirmação que o usuário deu 1 boost no servidor e ainda está ativo, não fará nem será para configurar entrega de item pelo boost do usuário.

---

## 📋 Canais de Logs — `/systems/channels-logs`

**H1:** Canais de Logs  
**Paginação:** ← Boost Logs | Enviar Mensagem →

> São vários canais que você poderá a qualquer momento deleta-los e reconfigura-los em novos canais para poder gerar os devidos e mais completos logs para gerenciamento do seu servidor. (Lembre de sempre deixar os canais em um discord onde você tenha total controle do registro e nenhuma outra pessoa possa deletar eles para se beneficiar ou esconder algo em seu servidor)

---

## ✉️ Enviar Mensagem — `/systems/message`

**H1:** Enviar Mensagem  
**Badge:** `comando vinculado: !me`  
**Paginação:** ← Canais de Logs | Enviar Embed →

> É um sistema gratuito que tem em todos os bots para enviar mensagem em canais pelo BOT, para padronizar o seu discord da melhor forma.

#### ▶ Aprenda a utiliza-lo
> Basta enviar `!ajuda` e buscar pelo comando `me` e o bot irá te auxiliar no uso da função e da configuração. Caso queira futuramente atualizar o canal que será utilizado é só reutilizar o comando no canal desejado.

---

## 💬 Enviar Embed — `/systems/embed`

**H1:** Enviar Embed  
**Badge:** `comando vinculado: !embed`  
**On this page:** Sobre os Links  
**Paginação:** ← Enviar Mensagem | Informações do Servidor →

> Esse comando irá te dar a possibilidade padronizar embeds em seu servidor pelo bot podendo enviar o texto, anexar imagens e até adicionar links em formato de buttons as mensagens embeds enviadas pelo bot.

---

### Fluxo de Uso

#### Passo 1 — Mensagem do bot no canal (seleção de destino)
```
[Testbot APP] 00:59
📌 lisboa, selecione o tipo de EMBED que você deseja enviar abaixo.

[ Enviar Nesse Canal ]   [ Enviar em Outro Canal ]
```

> Nessa etapa você seleciona se deseja enviar a mensagem no mesmo canal em que está ou em um canal diferente.

**[DICA]** Após essa etapa todo o restante do processo será feito de forma oculta onde apenas você verá para preservar os dados da mensagem até ela ser confirmada o envio.

---

#### Passo 2 — Modal: Formulário "Enviar Embed"
```
┌──────────────────────────────────────────────────┐
│ 💬  Enviar Embed                              [×] │
│                                                   │
│  ⚠️ Este formulário será enviado a Testbot.        │
│     Não compartilhe sua senha ou outras           │
│     informações confidenciais.                    │
│                                                   │
│  Texto *                                          │
│  ┌─────────────────────────────────────────────┐  │
│  │ Texto que será enviado no embed.            │  │
│  │                                       4000  │  │
│  └─────────────────────────────────────────────┘  │
│                                                   │
│  Cor do Embed *                                   │
│  ┌─────────────────────────────────────────────┐  │
│  │ FF0000                                      │  │
│  └─────────────────────────────────────────────┘  │
│                                                   │
│  Imagem                                           │
│  ┌─────────────────────────────────────────────┐  │
│  │ URL de imagem para anexar ao embed.         │  │
│  └─────────────────────────────────────────────┘  │
│                                                   │
│  Link Externo                                     │
│  ┌─────────────────────────────────────────────┐  │
│  │ Caso queira adicionar um link em botão.     │  │
│  │                                       4000  │  │
│  └─────────────────────────────────────────────┘  │
│                                                   │
│  [ Cancelar ]                  [    Enviar    ]   │
└──────────────────────────────────────────────────┘
```

**Campos do Modal:**

| Campo | Obrigatório | Tipo | Placeholder | Limite |
|---|---|---|---|---|
| Texto | ✅ Sim | Textarea | "Texto que será enviado no embed." | 4000 chars |
| Cor do Embed | ✅ Sim | Input text | valor padrão: `FF0000` | — |
| Imagem | ❌ Não | Input text | "URL de imagem para anexar ao embed." | — |
| Link Externo | ❌ Não | Textarea | "Caso queira adicionar um link em botão." | 4000 chars |

**[DICA]** Tudo que for preenchido por você será mantido salvo em cache se clicado o enviar, então se você preferir guardar a informação para ser enviada mais tarde, terá essa opção... Porém não demore muito pois se o bot reiniciar a informação salva em cache será perdida.

---

### Seção: Sobre os Links

> Você pode enviar até **5 links** seguindo o padrão `link|titulo,link|titulo`, como no exemplo abaixo:
```
https://lisboadas.dev/|Meu Site DEV,https://lisboadas.live/|Meu Site LIVE
```

- `,` separa os links e seus respectivos títulos
- `|` separa o link do título
- O bot adiciona botões à mensagem enviada junto com a embed

> Basicamente o sistema funciona dessa forma, a mensagem é enviada os dados de cores e everyone é salvo na memoria do bot, então essas infos sempre serão mantidas como preenchidas da última vez.

---

## ℹ️ Informações do Servidor — `/systems/server-info`

**H1:** Informações do Servidor  
**Ícone:** fa-circle-info  
**On this page:** Configuração  
**Paginação:** ← Enviar Embed | Liberação →

**[DICA]** Esse sistema, para funcionar, o cliente tem que configurar pelo comando `!config` todos os dados requeridos do servidor em questão.

> Sistema incluso em cada **BOT** onde seja gerenciado um **SERVIDOR** e tenha disponível uma forma de puxar suas informações atuais. Sendo mostrado Usuários online, status do servidor, IP de CONNECT e muito mais.

---

### Seção: Configuração

**Caminho:** `!config` → `Gerenciar Sistemas` → `Gerenciar Status do Servidor`

#### UI da tela de configuração (embed Discord)
```
[Testbot APP]  Configuração de Status do Servidor
Abaixo você poderá configurar o status do seu servidor.

☑️ Lembre de salvar a configuração feita para surtir efeito no serviço.
⏰ Você possui 5 MINUTOS para editar e salvar o que for feito.
Hoje às 21:37

[ Contador de Players (ATIVO) ]  [ ShieldM ]  [ 🖼 Imagem ]  [ ➕ Adicionar Botão ]  [ ➖ Remover Botão ]
[ Salve ou Cancele a Configuração ▼ ]
```

**[INFO]** Apenas quem tem permissão `ADMINISTRADOR(A)` em seu discord vai conseguir efetuar essa configuração para evitar que membros descompromissados desconfigurem algo por "birra".

> Na configuração você pode **EXIBIR**/**INIBIR** o contador de jogadores online, adicionar botões em seu status ou adicionar um alerta + link ao ShieldM caso você utilize do serviço, que é fornecido pela [Neep](https://cliente.neep.com.br/aff.php?aff=142).

---

### Seção: Adicionando Links

#### Modal "Adicionar Botão"
```
┌──────────────────────────────────────────────────┐
│ ➕  Adicionar Botão                           [×] │
│                                                   │
│  ⚠️ Este formulário será enviado a Testbot.        │
│     Não compartilhe sua senha ou outras           │
│     informações confidenciais.                    │
│                                                   │
│  Nome Do Botão *                                  │
│  ┌─────────────────────────────────────────────┐  │
│  │ Nome que será apresentado.                  │  │
│  └─────────────────────────────────────────────┘  │
│                                                   │
│  Link Do Botão *                                  │
│  ┌─────────────────────────────────────────────┐  │
│  │ Link que o usuário será redirecionado.      │  │
│  └─────────────────────────────────────────────┘  │
│                                                   │
│  Emoji                                            │
│  ┌─────────────────────────────────────────────┐  │
│  │ Emoji que queira adicionar, pode deixar     │  │
│  │ em branco.                                  │  │
│  └─────────────────────────────────────────────┘  │
│                                                   │
│  [ Cancelar ]                  [    Enviar    ]   │
└──────────────────────────────────────────────────┘

# 📋 DOCUMENTAÇÃO DE SCRAPING — BASIC Guide (Lisboadas.dev)
> Fonte: https://basic.lisboadas.guide — Gerado para recriação 100% fiel do BOT.

---

## 🌐 Informações Gerais do Site

| Campo | Valor |
|---|---|
| **URL Base** | `https://basic.lisboadas.guide` |
| **Título** | BASIC GUIDE - Lisboadas.dev |
| **Framework** | VitePress (SSG estático) |
| **Licença** | MIT |
| **Copyright** | Todos Direitos Autorais Reservados © 2026 |
| **Tema** | Dark mode (fundo escuro) |
| **Cor de destaque** | Azul (#3b82f6) |

---

## 🧭 Estrutura de Navegação

### Header (Top Nav)
```
Logo: "$ lisboadas BASIC"
Links: Home | Formas de Pagamento | Termos de Serviço | FAQ
Redes Sociais: instagram | x (twitter) | github | discord
Busca: botão "Search ⌘K"
```

### Sidebar (Menu Lateral Esquerdo)
```
── Tutorial Inicial          → /tutorial
── Configurações             → /settings
── Cargos Padrões            → /default-roles
── Canais de Serviço         → /channels
── Comandos                  → /commands

[Seção: Sistemas]
── Autorole                  → /systems/autorole
── Auto Remoção de Acesso    → /systems/rem-auto-wl
── Badge Logs                → /systems/badge
── Boost Logs                → /systems/boost
── Canais de Logs            → /systems/channels-logs
── Enviar Mensagem           → /systems/message
── Enviar Embed              → /systems/embed
── Informações do Servidor   → /systems/server-info
── Liberação                 → /systems/release
── Rename                    → /systems/rename
── Sugestões                 → /systems/suggestions
── Tickets                   → /systems/tickets
── Usuários Suspeitos        → /systems/suspect-user
── Wipe                      → /systems/wipe
── Whitelist                 → /systems/whitelist

[Links Externos]
── Colar.app    → https://colar.app
── Status API   → https://status.lisweb.systems/
```

### Footer (Global — todas as páginas)
```
Paginação: "← Previous page [Nome]"  |  "[Nome] Next page →"
Linha 1: "Lançado sob a Licença MIT."
Linha 2: "Todos Direitos Autorais Reservados © 2026"
```

---

## 🎨 Sistema de Design / Componentes de UI

### Callout Blocks (Blocos de Alerta)
| Tipo | Cor visual | Label exibido |
|---|---|---|
| **Dica** | Azul escuro | "Dica" |
| **INFO** | Cinza neutro | "INFO" |
| **Atenção** | Dourado/amarelo | "Atenção" |
| **CUIDADO!** | Laranja/vermelho | "CUIDADO!" |

### Inline Code (`<code>`)
Tags em destaque no meio de parágrafos: fundo escuro, texto azul claro.  
Exemplos: `!config`, `!ajuda`, `VISITANTE`, `ROLEVISITANTE`, `vrpex`, `5 minutos`, `CARGO`, `BADGE`, `MEMBROS`

### Badge de Página (ao lado do H1)
```
[comando vinculado: !nomecomando]   ← badge azul
```

### Ícones Font Awesome por Página
| Página | Ícone |
|---|---|
| Autorole | `fa-user-tie` |
| Auto Remoção de Acesso | `fa-user` + símbolo × |
| Badge Logs | `fa-certificate` |
| Boost Logs | `fa-hands-helping` |
| Canais de Logs | `fa-file-lines` |
| Enviar Mensagem | `fa-paper-plane` |
| Enviar Embed | `fa-comment` |
| Informações do Servidor | `fa-circle-info` |
| Liberação | `fa-square-check` |
| Rename | `fa-pen-to-square` |
| Sugestões | `fa-comment-dots` |
| Tickets | `fa-folder` |
| Usuários Suspeitos | `fa-user-shield` |
| Wipe | `fa-broom` |
| Whitelist | `fa-list` |

### Acordeão Expansível
Visual: `▶ Título do acordeão` → clique expande o conteúdo interno.

---

## 🏠 HOME — `/`

**H1:** Basic Guide Lisboadas  
**Subtítulo:** "Uma grande ajuda em seus serviços ativos, consulte busque e solucione qualquer dúvida diretamente por aqui."

**Botões de acesso rápido (3 botões):**
- `Tutorial Inicial` → /tutorial
- `Configurações` → /settings
- `Cargos Padrões` → /default-roles

**Cards (3 colunas lado a lado):**

| Ícone | Título | Descrição |
|---|---|---|
| 🕐 | Deixando seu Tempo Livre | "Múltiplas funções onde o objetivo sempre será automatizar seu atendimento os usuários deixando você e sua equipe com tempo livre para fazer qualquer outro recurso." |
| ⚙️✨ | Sem Frescuras | "Configure seu bot diretamente do seu discord, sem precisar de um painel externo para te encher de dores de cabeça, auxílio pela documentação + comandos do próprio bot." |
| 🚀 | Múltiplas Funções | "Muitos sistemas para deixar seu discord ainda mais otimizado e entrega em um tempo recorde." |

---

## 📘 Tutorial Inicial — `/tutorial`

**H1:** Tutorial de Instalação  
**On this page:** Criando seu BOT | Contratar o Serviço

**Introdução:**
> A instalação do seu serviço é simples de ser feita e rápida. De forma que você terá seu bot **PERSONALIZADO** ativo e gerenciado pelo nosso serviço no final de toda configuração.

> Antes de iniciar a contratação em nosso discord crie ou busque a **TOKEN** do bot desejado em no [Discord Developer Portal](https://discord.com/developers), após a criação e já com a **TOKEN** em mãos você poderá contratar o serviço em nosso discord.

---

### Seção: Criando seu BOT

> Para criar seu bot através do portal, você vai até o botão:

**UI renderizada:** Botão `New Application` (estilo Discord, azul/roxo)

> Após isso irá dar início em sua criação, após cria-lo vá até as configurações dele em:

**UI renderizada:** Botão `⚙️ Installation`

> Nessa etapa apenas desative a opção `User Install`:

**UI renderizada:**
```
SELECT METHODS
☐ User Install   ✅ Guild Install
```

> E o install link, deixe em `none`:

**UI renderizada:**
```
Install Link
Use our provided in...
[ None ▼ ]
```

> Após isso vá em Bot:

**UI renderizada:** item de menu lateral "Bot"

> Em seguida desabilite a opção de bot público:

**UI renderizada:** toggle "Public Bot" → OFF

> E ative as últimas 3 opções (Presence Intent, Server Members Intent, Message Content Intent):

**UI renderizada:**
```
✅ Presence Intent
✅ Server Members Intent
✅ Message Content Intent
```

**[ATENÇÃO]** A etapa acima é muito importante para o funcionamento correto do serviço.

> Após isso clique em **Reset Token** para pegar o TOKEN do seu bot, é muito importante ele para a configuração do mesmo em nosso sistema.

> Após esses passos e com a TOKEN já em mãos é só ir em **OAuth2**, em **OAuth2 URL Generator**, selecionar **BOT**, copiar o link gerado e por ele adicionar o bot em cada servidor que você deseja utilizar nossas funções.

**[INFO]** Lembre de adicionar um cargo com permissão **ADMIN** no discord ao bot quando ele entrar. Ou caso prefira no OAuth2 URL Generator, dentro do painel de developers do discord, após selecionar BOT selecione em Bot Permissions a opção **Administrator** e automaticamente ao bot entrar em todos discord, com o link gerado, cria um cargo com o nome dele já com ADMIN ativo nas permissões, só lembre de colocar o cargo alto para não haver risco de alguém do seu discord / staff poder gerenciá-lo.

> Após fazer a criação do bot adicione-o no seu **DISCORD PRINCIPAL** e em um **DISCORD SECUNDÁRIO PARA REGISTRO DE LOGS** (pode ser um discord de logs do seu servidor de jogos caso possua um já organizado com as devidas permissões da staff ou apenas criar um novo) e não correr riscos de sua equipe / staff poder ter acesso de deletar os logs sem sua permissão, tendo em vista que para o bot entender que o usuário é.

**[ATENÇÃO]** Indico utilizar um BOT exclusivo para essa função e não compartilhar a TOKEN do mesmo, nunca e em momento algum irei fazer algo para prejudicar quaisquer servidor envolvendo sua TOKEN ela será de uso exclusivo do CÓDIGO DO BOT e seus serviços prestados. Para evitar qualquer futura confusão de má funcionamento do serviço e também para que não haja nenhum tipo de conflito que atrapalhe no funcionamento do serviço contratado aqui comigo.

---

### Seção: Contratar o Serviço

> Agora com seu TOKEN em mãos retorne ao seu **ATENDIMENTO** aberto em meu discord, caso não esteja com um aberto inicie um novo, para você realizar o pagamento da sua assinatura e assim os dados serem repassados para ativação do serviço assim que comprovado o primeiro pagamento da assinatura e retirada todas suas possíveis dúvidas via ATENDIMENTO.

---

## ⚙️ Configurações — `/settings`

**H1:** Configurações  
**On this page:** Estrutura do Banco de Dados FIVEM | Configurando / Personalizando o BOT | Padrão e Limitações Avatar / Banner | Conexão com o Banco de Dados

**Introdução:**
> Cada base segue um padrão, então na hora de selecionar sua base nas configurações tenha em mente a estrutura que irá precisar seguindo os exemplos abaixo:

---

### Seção: Estrutura do Banco de Dados — badge `FIVEM`

**[DICA]** Cada estrutura de base possui seu código em **DESTAQUE NO FINAL DO NOME** para você fazer a configuração no bot para atualizar caso você precise. Esse código também estará dentro de cada especificação de cada estrutura para copia fácil dele e explicação de alguns também.

---

#### ▶ VRPex - Default `vrpex`

> Para o padrão que usa vrp_users na estrutura contendo whitelisted, caso na tabela não contenha a coluna discord execute o código abaixo em seu banco de dados:
```sql
ALTER TABLE vrp_users ADD discord varchar(50) null;
```

**Estrutura do Banco de Dados:**

| Tabela | Colunas |
|---|---|
| `vrp_users` | id, discord, whitelisted, banned |
| `vrp_user_identities` | user_id |

**Código Estrutura:** `vrpex`

---

#### ▶ VRPex - Multi Characters `vrpexmulti`

> Para o padrão que usa id_users na estrutura contendo whitelisted ou whitelist, caso na tabela não contenha a coluna discord execute o código abaixo em seu banco de dados:
```sql
ALTER TABLE id_users ADD discord varchar(50) null;
```

**Estrutura do Banco de Dados:**

| Tabela | Colunas |
|---|---|
| `id_users` | steam, discord, whitelisted/whitelist, banned |
| `vrp_user_identities` | user_id |

**Código Estrutura:** `vrpexmulti`

---

#### ▶ VRPex - Creative V4 `crv4`

> Para o padrão que usa vrp_infos na estrutura contendo whitelist, caso na tabela não contenha a coluna discord execute o código abaixo em seu banco de dados:
```sql
ALTER TABLE vrp_infos ADD discord varchar(50) null;
```

**Estrutura do Banco de Dados:**

| Tabela | Colunas |
|---|---|
| `vrp_infos` | steam, discord, whitelist, banned |
| `vrp_characters` | Qualquer opção, basta apenas existir |

**Código Estrutura:** `crv4`

---

#### ▶ VRPex - Creative V5 `crv5`

> Para o padrão que usa summerz_accounts na estrutura contendo whitelist, caso na tabela não contenha a coluna discord execute o código abaixo em seu banco de dados:
```sql
ALTER TABLE summerz_accounts ADD discord varchar(50) null;
```

**Estrutura do Banco de Dados:**

| Tabela | Colunas |
|---|---|
| `summerz_accounts` | steam, discord, whitelist |
| `summerz_characters` | id, steam |
| `summerz_banneds` | steam |

**Código Estrutura:** `crv5`

---

#### ▶ VRPex - Creative Network 1 `crv6-steam|license`

> Para o padrão que usa accounts na estrutura contendo whitelist, caso na tabela não contenha a coluna discord execute o código abaixo em seu banco de dados:
```sql
ALTER TABLE accounts ADD discord varchar(50) null;
```

**Estrutura do Banco de Dados:**

| Tabela | Colunas |
|---|---|
| `accounts` | steam/license, discord, whitelist |
| `characters` | id, steam/license |
| `banneds` | steam/license |

**Código Estrutura:** `crv6-steam` ou `crv6-license`

> Sobre o steam|license: use de acordo com sua estrutura. Se tiver `steam` utilize `-steam`, se tiver `license` use `-license` no final. Obrigatoriamente tem que ter um ou outro.

---

#### ▶ VRPex - Creative Network 2 `crv7-steam|license`

> Para o padrão que usa accounts na estrutura contendo Whitelist, caso na tabela não contenha a coluna Discord execute o código abaixo em seu banco de dados:
```sql
ALTER TABLE accounts ADD Discord varchar(50) null;
```

**Estrutura do Banco de Dados:**

| Tabela | Colunas |
|---|---|
| `accounts` | Steam/License, Discord, Whitelist |
| `characters` | id, Steam/License |

**Código Estrutura:** `crv7-steam` ou `crv7-license`

> (Mesma lógica do crv6 para definição de steam ou license)

---

#### ▶ VRPex - Warn Nuis `warn`

> Para o padrão que usa accounts na estrutura contendo whitelist, caso na tabela não contenha a coluna discord execute o código abaixo em seu banco de dados:
```sql
ALTER TABLE accounts ADD discord varchar(50) null;
```

**Estrutura do Banco de Dados:**

| Tabela | Colunas |
|---|---|
| `accounts` | steam, discord, whitelist |
| `characters` | id, steam |

**Código Estrutura:** `warn`

---

**[CUIDADO!]** As bases abaixo o suporte é garantindo também... Porém CUIDADO são bases com avaliações negativas devido falta de suporte e/ou problemas de códigos constantes que dificultam o funcionamento do seu servidor.

---

#### ▶ VRPex - Monkey Portal `monkeyportal`

> Para o padrão que usa vrp_infos na estrutura contendo whitelist, caso na tabela não contenha a coluna dc execute o código abaixo em seu banco de dados:
```sql
ALTER TABLE vrp_infos ADD dc varchar(50) null;
```

**Estrutura do Banco de Dados:**

| Tabela | Colunas |
|---|---|
| `vrp_infos` | discord, dc, whitelist, banned |
| `vrp_users` | discord, id, name, name2 |
| `vrp_vehicles` | id, user_id, vehicle, plate, phone |

**Código Estrutura:** `monkeyportal`

---

**[DICA]** Bases com padrões não listados podem ser adicionadas sim ou já ter um sistema adaptado para ela, entre em contato e verifique disponibilidade.

**[DICA]** A estrutura exemplificada mostra o nome de tabelas essenciais para o funcionamento do bot e também as colunas que o bot irá utilizar dentro de cada tabela. Não limite o acesso do bot apenas para essas tabelas, caso contrário poderá atrapalhar no restante do funcionamento e lógica do serviço.

---

### Seção: Configurando / Personalizando o BOT

**Badge:** `comando vinculado: !config`

> Através do comando `!config` você pode alterar algumas coisas em seu bot como: Avatar, Nome, Conexão com o Banco de Dados, Conexão com o Servidor, cargos e canais configurados no bot, consulte o comando para ver as funções atualizadas que o mesmo consegue fazer. Lembrando que quem não tem acesso, apenas CARGO ADM conseguirá apenas alterar NOME e AVATAR do bot.

---

### Seção: Padrão e Limitações Avatar / Banner do Perfil do BOT

#### Avatar
- Tamanho máximo: **8MB**
- Tipos de arquivo: **JPEG, GIF ou PNG**
- Proporção: **128×128**

#### Banner
- Tamanho máximo: **8MB**
- Dimensões indicadas: **680×240**
- Tipos de arquivo: **JPEG, GIF ou PNG**

**[ATENÇÃO]** Essas limitações de tamanhos e tipo de arquivo podem não condizer realmente com o que o discord solicita, então mantenha isso como uma margem se não alterar em seu bot reduza até o discord aceitar.

---

### Seção: Conexão com o Banco de Dados

> Você precisa criar um **USUÁRIO** e **SENHA EXCLUSIVO** para configurar no BOT para ele ter acesso ao banco de dados do servidor, caso contrário todas funções vinculadas a seu servidor não funcionarão. Para isso você pode seguir o guia em video abaixo:

**[Vídeo demonstrativo embutido na página]**  
`<video>Seu navegador não suporta vídeos.</video>`

**[DICA]** Esse é um video demonstrativo, a senha que aparece nele não aparecerá para você. Selecione uma de seu gosto no que aparecer.

**[ATENÇÃO]** Lembrando que é necessário criar um login no banco de dados do servidor com acesso externo (`%` no lugar de `localhost`) e abrir a porta `3306` para acesso externo (mesmo processo que é feito com a porta padrão do seu servidor `30120`).

---

## 🎭 Cargos Padrões — `/default-roles`

**H1:** Cargos Padrões  
**On this page:** Descrição dos Cargos Configurados por Padrão | Sobre todos os cargos

**Introdução:**
> Sempre na instalação é configurado cargos **Visitante**, **Análise**, **Entrevista**, **Liberação** e **BAN**. Esses cargos são responsáveis pelo gerenciamento do **BOT** na whitelist e o bot tem interação com alguns canais.

**[ATENÇÃO]** A depender do tipo de serviço configurado é normal que alguns desses cargos não sejam configurados a depender da necessidade dos sistemas adquiridos na hora da assinatura.

**[DICA]** Esses cargos podem ser reconfigurados a qualquer hora sem depender de suporte, utilizando o comando `!ajuda` e realizando a configuração do cargo que você deseja atualizar.

> Todos esses recursos você pode **ALTERAR NOME** ou **MOVER DA POSIÇÃO NA LISTA DE CANAIS** tranquilamente, o que não pode ser feito de jeito nenhum é **EXCLUIR ALGUM DELES**, caso aconteça isso me avise o quanto antes por que pode influenciar no funcionamento de alguma função do bot. O seu bot entrega o **CARGO** de Visitante a todos que entram no discord e faz uma checagem em X tempo para ver quem está sem cargo. (se caso não houver sistema de verificação de usuário ativo em seu bot).

---

### Seção: Descrição dos Cargos Configurados por Padrão

Exibidos como **acordeões expansíveis**:

#### ▶ Visitante
> Ele servirá para quem entrou em seu discord, esse cargo servirá de **AUTO ROLE**. (CARGO ENTREGUE NA ENTRADA DO USUÁRIO EM SEU SERVIDOR)

#### ▶ Análise
> Esse cargo servirá para pessoas que enviaram sua WL **POR ANALISE** e estão aguardando análise da mesma em seu servidor.

#### ▶ Entrevista
> Esse cargo é referente a análise da WL, caso o staff não se sinta seguro na WL do usuário e não queira aprova-lo terá a opção de enviá-lo para entrevista e assim aguardar a entrevista.

#### ▶ Liberação
> Esse cargo o usuário recebe após ser aprovado na **ENTREVISTA** ou automaticamente pelo BOT no Sistema de WL por Análise ou automática após aprovado(a).

#### ▶ Cidadão
> Esse cargo é entregue após o usuário realizar sua liberação na cidade.

#### ▶ BAN / Banimento
> Esse cargo será utilizada para que usuários que saíram do seu discord com BAN ativo para tentar burlar o sistema receberem ela de volta caso estejam banidos no servidor.

---

### Seção: Sobre todos os cargos

| Nomenclatura | Funcionalidade |
|---|---|
| `ROLEAGUARDANDO` | Cargo que usuário recebe após ser aprovado no sistema de whitelist e não enviado para a entrevista, serve para o usuário fazer a liberação no sistema de liberação de acesso |
| `ROLEANALIZE` | Cargo que usuário recebe após enviar sua whitelist para análise staff |
| `ROLEAPPROVEDWLAUTO` | Cargo que usuário irá receber após aprovado na whitelist automática se for aprovado |
| `ROLEBAN` | Cargo que usuário recebe caso tente sair e entrar no servidor e esteja banido in game |
| `ROLECIDADAO` | Cargo que usuário recebe após fazer a liberação de acesso pelo sistema de liberação de acesso |
| `ROLEENTREVISTA` | Cargo que usuário recebe caso seja enviado para entrevista no sistema de whitelist |
| `ROLEVISITANTE` | Cargo que o usuário recebe quando entra no servidor, ou em caso de ter o sistema de verificação ativo recebe após a verificação |

**[DICA]** Se você sentiu falta de algum cargo aqui por favor reporte o quanto antes para ser adicionado a explicação do mesmo aqui.

---

## 📁 Canais de Serviço — `/channels`

**H1:** Canais de Serviço  
**On this page:** Canais Sistemas | Canais Logs

**Introdução:**
> Cada canal configurado no **BOT** existe uma função e por aqui você obtém a explicação de funcionalidade de cada possível canal em seu serviço ativo para caso precise reconfigurá-lo saber para que o mesmo serve.

---

### Canais Sistemas

| Nomenclatura | Funcionalidade |
|---|---|
| `CANALBOASVINDAS` | Canal que o bot envia uma mensagem de boas vindas ao usuário que entrar no seu servidor |
| `CANALCHANGELOG` | Canal onde será informado os changelogs do servidor, todo padronizado pelo sistema de changelog do bot |
| `CANALINFOS` | Canal de informações do servidor (onde o bot irá padronizar o status atual captado pela api) |
| `CANALLIBERACAO` | Canal onde o usuário irá liberar o acesso ao servidor após ser aprovado na whitelist ou na entrevista |
| `CANALREGRAS` | Canal de referência para o bot indicar onde estão todas as regras do servidor |
| `CANALTICKET` | Canal responsável por abertura de tickets do Sistema de Tickets |
| `CANALWL` | Canal para envio de whitelist |

---

### Canais Logs

| Nomenclatura | Funcionalidade |
|---|---|
| `CANALLOGS` | Canal de logs gerais do serviço prestado |
| `CANALLOGSALFANDEGA` | Canal de registro de entrada e saída de usuários do seu servidor |
| `CANALLOGSCHAMADOS` | Canal de logs do sistema de ticket |
| `CANALCOMANDOS` | Canal de comandos do bot, alguns comandos são de uso exclusivo nesse canal |
| `CANALLOGSCHANGELOG` | Canal de logs do sistema de changelog |
| `CANALLOGSLIBERACAO` | Canal de logs do sistema de liberação |
| `CANALLOGSMEMBERS` | Canal de logs sobre qualquer alteração no membro do seu servidor |
| `CANALLOGSWL` | Canal de logs do sistema de whitelist |

**[INFO]** Caso você deseje um canal de logs sobre mensagens (editadas, apagadas e afins) é só criar um canal com nome **mensagens** na categoria de logs do seu bot.

**[DICA]** Caso você não encontre a descrição de algum canal em específico reporte para ser adicionada o quanto antes.

---

## >_ Comandos — `/commands`

**H1:** Comandos  
**Badge:** `comando vinculado: !ajuda`

> Através do comando `!ajuda` você descobrirá a disponibilidade dos comandos, são diversos para dar ainda mais função em seu gerenciamento do servidor e te auxiliar no máximo de coisas possíveis.

**[DICA]** Esses comandos podem ser alterados com o passar do tempo a depender da disposição dos mesmos, adicionar comandos pode ser mais frequente do que remover os que já tem.

**[ATENÇÃO]** Não é demonstrado nenhum comando por motivo de privacidade e segurança e também por se tratar de um adicional que está apenas para dar ainda mais função em seu gerenciamento do servidor.

**Paginação:** ← Canais de Serviço | Autorole →

---

---

# ⚙️ SISTEMAS

---

## 👤 Autorole — `/systems/autorole`

**H1:** Autorole  
**Ícone H1:** `fa-user-tie`  
**Paginação:** ← Comandos | Auto Remoção de Acesso →

**[DICA]** A entrega do cargo `VISITANTE` é feita de acordo com o cargo `ROLEVISITANTE` configurado no BOT.

> Basicamente é a entrega automática do cargo de visitante em seu servidor. O mesmo é configurado na primeira configuração do seu bot e pode ser alterado pelo `!config` a qualquer momento pelo cliente.

> Em conjunto a cada `5 minutos` é feita uma verificação para ver os usuários que não possuem um `CARGO` assim fazendo a entrega do mesmo.

---

## 👤× Auto Remoção de Acesso — `/systems/rem-auto-wl`

**H1:** Auto Remoção de Acesso  
**Paginação:** ← Autorole | Badge Logs →

> É um sistema incluso em todos os bots para servidores que possuam configuração de **WHITELIST** sendo checado por saída de usuário se o mesmo tem **WHITELIST** no servidor e se caso ainda tenha removendo.

---

## 🏅 Badge Logs — `/systems/badge`

**H1:** Logs Badge  
**Paginação:** ← Auto Remoção de Acesso | Boost Logs →

> Sistema que vai deixar marcado quando um usuário configurou a `BADGE` do servidor no perfil dele ou removeu a `BADGE` do servidor do perfil dele. O log é entregue no canal de logs de `MEMBROS`.

**[INFO]** Esse sistema é apenas para registro e confirmação que o usuário configurou ou removeu, não fará nem será para configurar entrega de item pelo uso do usuário.

---

## 💎 Boost Logs — `/systems/boost`

**H1:** Logs Boost  
**Paginação:** ← Badge Logs | Canais de Logs →

> Sistema que entrega o registro de adição / remoção do boost do usuário, apenas se o usuário está com boost ativo ou inativo, não contabiliza mais de 1 entrega de boost por limitações do próprio discord.

**[INFO]** Esse sistema é apenas para registro e confirmação que o usuário deu 1 boost no servidor e ainda está ativo, não fará nem será para configurar entrega de item pelo boost do usuário.

---

## 📋 Canais de Logs — `/systems/channels-logs`

**H1:** Canais de Logs  
**Paginação:** ← Boost Logs | Enviar Mensagem →

> São vários canais que você poderá a qualquer momento deleta-los e reconfigura-los em novos canais para poder gerar os devidos e mais completos logs para gerenciamento do seu servidor. (Lembre de sempre deixar os canais em um discord onde você tenha total controle do registro e nenhuma outra pessoa possa deletar eles para se beneficiar ou esconder algo em seu servidor)

---

## ✉️ Enviar Mensagem — `/systems/message`

**H1:** Enviar Mensagem  
**Badge:** `comando vinculado: !me`  
**Paginação:** ← Canais de Logs | Enviar Embed →

> É um sistema gratuito que tem em todos os bots para enviar mensagem em canais pelo BOT, para padronizar o seu discord da melhor forma.

#### ▶ Aprenda a utiliza-lo
> Basta enviar `!ajuda` e buscar pelo comando `me` e o bot irá te auxiliar no uso da função e da configuração. Caso queira futuramente atualizar o canal que será utilizado é só reutilizar o comando no canal desejado.

---

## 💬 Enviar Embed — `/systems/embed`

**H1:** Enviar Embed  
**Badge:** `comando vinculado: !embed`  
**On this page:** Sobre os Links  
**Paginação:** ← Enviar Mensagem | Informações do Servidor →

> Esse comando irá te dar a possibilidade padronizar embeds em seu servidor pelo bot podendo enviar o texto, anexar imagens e até adicionar links em formato de buttons as mensagens embeds enviadas pelo bot.

---

### Fluxo de Uso

#### Passo 1 — Mensagem do bot no canal (seleção de destino)
```
[Testbot APP] 00:59
📌 lisboa, selecione o tipo de EMBED que você deseja enviar abaixo.

[ Enviar Nesse Canal ]   [ Enviar em Outro Canal ]
```

> Nessa etapa você seleciona se deseja enviar a mensagem no mesmo canal em que está ou em um canal diferente.

**[DICA]** Após essa etapa todo o restante do processo será feito de forma oculta onde apenas você verá para preservar os dados da mensagem até ela ser confirmada o envio.

---

#### Passo 2 — Modal Discord: "Enviar Embed"
```
┌──────────────────────────────────────────────────┐
│ 💬  Enviar Embed                              [×] │
│                                                   │
│  ⚠️ Este formulário será enviado a Testbot.        │
│     Não compartilhe sua senha ou outras           │
│     informações confidenciais.                    │
│                                                   │
│  Texto *                                          │
│  ┌─────────────────────────────────────────────┐  │
│  │ Texto que será enviado no embed.            │  │
│  │                                       4000  │  │
│  └─────────────────────────────────────────────┘  │
│                                                   │
│  Cor do Embed *                                   │
│  ┌─────────────────────────────────────────────┐  │
│  │ FF0000                                      │  │
│  └─────────────────────────────────────────────┘  │
│                                                   │
│  Imagem                                           │
│  ┌─────────────────────────────────────────────┐  │
│  │ URL de imagem para anexar ao embed.         │  │
│  └─────────────────────────────────────────────┘  │
│                                                   │
│  Link Externo                                     │
│  ┌─────────────────────────────────────────────┐  │
│  │ Caso queira adicionar um link em botão.     │  │
│  │                                       4000  │  │
│  └─────────────────────────────────────────────┘  │
│                                                   │
│  [ Cancelar ]                  [    Enviar    ]   │
└──────────────────────────────────────────────────┘
```

**Campos do Modal:**

| Campo | Obrigatório | Tipo | Placeholder | Limite |
|---|---|---|---|---|
| Texto | ✅ Sim | Textarea | "Texto que será enviado no embed." | 4000 chars |
| Cor do Embed | ✅ Sim | Input text | Valor padrão: `FF0000` | — |
| Imagem | ❌ Não | Input text | "URL de imagem para anexar ao embed." | — |
| Link Externo | ❌ Não | Textarea | "Caso queira adicionar um link em botão." | 4000 chars |

**[DICA]** Tudo que for preenchido por você será mantido salvo em cache se clicado o enviar, então se você preferir guardar a informação para ser enviada mais tarde, terá essa opção... Porém não demore muito pois se o bot reiniciar a informação salva em cache será perdida.

---

### Seção: Sobre os Links

> Você pode enviar até **5 links** seguindo o padrão `link|titulo,link|titulo`, como no exemplo abaixo:
```
https://lisboadas.dev/|Meu Site DEV,https://lisboadas.live/|Meu Site LIVE
```

- `,` separa os links e seus respectivos títulos
- `|` separa o link do seu título
- O bot adiciona botões à mensagem embed enviada

> Basicamente o sistema funciona dessa forma, a mensagem é enviada os dados de cores e everyone é salvo na memoria do bot, então essas infos sempre serão mantidas como preenchidas da última vez.

---

## ℹ️ Informações do Servidor — `/systems/server-info`

**H1:** Informações do Servidor  
**Ícone H1:** `fa-circle-info`  
**On this page:** Configuração  
**Paginação:** ← Enviar Embed | Liberação →

**[DICA]** Esse sistema, para funcionar, o cliente tem que configurar pelo comando `!config` todos os dados requeridos do servidor em questão.

> Sistema incluso em cada **BOT** onde seja gerenciado um **SERVIDOR** e tenha disponível uma forma de puxar suas informações atuais. Sendo mostrado Usuários online, status do servidor, IP de CONNECT e muito mais.

---

### Seção: Configuração

**Caminho de acesso:** `!config` → `Gerenciar Sistemas` → `Gerenciar Status do Servidor`

#### UI da tela de configuração (embed Discord renderizado na doc)
```
[Testbot APP]  Configuração de Status do Servidor
Abaixo você poderá configurar o status do seu servidor.

☑️ Lembre de salvar a configuração feita para surtir efeito no serviço.
⏰ Você possui 5 MINUTOS para editar e salvar o que for feito.
Hoje às 21:37

[ Contador de Players (ATIVO) ]  [ ShieldM ]  [ 🖼 Imagem ]  [ ➕ Adicionar Botão ]  [ ➖ Remover Botão ]
[ Salve ou Cancele a Configuração ▼ ]
```

**[INFO]** Apenas quem tem permissão `ADMINISTRADOR(A)` em seu discord vai conseguir efetuar essa configuração para evitar que membros descompromissados desconfigurem algo por "birra".

> Na configuração você pode **EXIBIR**/**INIBIR** o contador de jogadores online, adicionar botões em seu status ou adicionar um alerta + link ao ShieldM caso você utilize do serviço, que é fornecido pela [Neep](https://cliente.neep.com.br/aff.php?aff=142).

---

### Seção: Adicionando Links

> Para adicionar links não tem muito segredo o form já é direto.

#### Modal Discord: "Adicionar Botão"
```
┌──────────────────────────────────────────────────┐
│ ➕  Adicionar Botão                           [×] │
│                                                   │
│  ⚠️ Este formulário será enviado a Testbot.        │
│     Não compartilhe sua senha ou outras           │
│     informações confidenciais.                    │
│                                                   │
│  Nome Do Botão *                                  │
│  ┌─────────────
│  Nome Do Botão *                                  │
│  ┌─────────────────────────────────────────────┐  │
│  │ Nome que será apresentado.                  │  │
│  └─────────────────────────────────────────────┘  │
│                                                   │
│  Link Do Botão *                                  │
│  ┌─────────────────────────────────────────────┐  │
│  │ Link que o usuário será redirecionado.      │  │
│  └─────────────────────────────────────────────┘  │
│                                                   │
│  Emoji                                            │
│  ┌─────────────────────────────────────────────┐  │
│  │ Emoji que queira adicionar, pode deixar     │  │
│  │ em branco.                                  │  │
│  └─────────────────────────────────────────────┘  │
│                                                   │
│  [ Cancelar ]                  [    Enviar    ]   │
└──────────────────────────────────────────────────┘
````

**Campos do Modal:**

| Campo | Obrigatório | Descrição |
|---|---|---|
| Nome Do Botão | ✅ Sim | Será o nome exibido para o link no botão |
| Link Do Botão | ✅ Sim | É o link que será redirecionado para o usuário |
| Emoji | ❌ Não | Caso queira — opcional. Por padrão o bot deixa sem emoji por já conter um icon de link externo à direita do botão |

**[INFO]** Caso você sinta vontade de adicionar o link de imagem, antes de salvar toda configuração feita verifique se a imagem é valida pelo link, pois o bot não irá verificar se a imagem tem alguma procedência correta ou se é valida, apenas irá editar a configuração da imagem e começar a rodá-la em status.

---

### Seção: Exemplo de Configuração Final

**Embed resultante no Discord (imagem renderizada na doc):**
````
[Testbot APP] 21/02/2024 01:09
┌──────────────────────────────────────────────────┐
│  Status do Servidor     │  Jogadores Online       │
│  🟢 Online              │  🎮 15                  │
├──────────────────────────────────────────────────┤
│  IP                                              │
│   connect jogar.lisboadas.dev                   │
├──────────────────────────────────────────────────┤
│  [imagem do servidor em slideshow/carrossel]     │
│                                    ›             │
├──────────────────────────────────────────────────┤
│ 🔵 • Hoje às 21:52                               │
└──────────────────────────────────────────────────┘
````

**Estrutura do embed de status:**
- **Campo 1 (inline):** "Status do Servidor" → valor: `🟢 Online`
- **Campo 2 (inline):** "Jogadores Online" → valor: `🎮 [número]`
- **Campo 3:** "IP" → valor em bloco de código: `connect [ip.do.servidor]`
- **Imagem:** imagem do servidor em carrossel (configurável)
- **Footer:** `🔵 • Hoje às HH:MM`

---

## ✅ Liberação de Acesso — `/systems/release`

**H1:** Liberação de Acesso  
**Ícone H1:** `fa-square-check`  
**Paginação:** ← Informações do Servidor | Rename →

**Introdução:**
> Trata de um sistema completo de liberação de acesso ao servidor seguindo as etapas abaixo até a liberação do usuário no servidor:

---

### Fluxo: Se existir registro (ID in game / ID DISCORD do usuário)

> Exibido como bloco de código destacado na página:
> `Se existir registro (ID in game / ID DISCORD do usuário):`

- Se houver registro → busca se tem ban ativo
  - **Ban ativo encontrado:** Entrega a tag de BAN fazendo assim o usuário não consegue burlar o sistema de bans
  - **Se o ID enviado bater com o que for enviado** → faz a liberação do usuário normalmente no servidor e gerenciamento dos cargos também

---

### Fluxo: Se não houver registro do DISCORD ID do Usuário

> Exibido como bloco de código destacado na página:
> `Se não houver registro do DISCORD ID do Usuário:`

- Verifica se o ID enviando não está banido
  - Se houver registro de ban → recebe o alerta de banido junto com a tag
- Verifica se está com whitelist ou não
- Verifica se tem registro de DISCORD:
  - Se houver registro → confirma se é o mesmo do usuário enviado
    - Caso não seja → usuário recebe o alerta que o ID já tem outro discord registrado
- Se estiver tudo ok → é liberado o acesso

---

**[INFO]** Quando liberado registra o `ID DISCORD` do usuário no banco de dados do servidor para quaisquer uso futuro e por segurança/lógica do sistema.

**[CUIDADO!]** Se seu servidor salva o ID DISCORD de alguma forma no banco de dados por favor remover essa função do seu servidor. Essa forma de salvamento além de não indicada por múltiplas falhas, atrapalha o funcionamento da lógica do bot. Não ofereço suporte caso isso esteja atrapalhando em algo os seus sistemas, apenas remova e mantenha a lógica do sistema acima funcional.

---

## ✏️ Rename — `/systems/rename`

**H1:** Rename  
**Ícone H1:** `fa-pen-to-square`  
**On this page:** Script Rename | Lógica do Sistema | Configurando da Forma Correta | Configurar o formato do Rename  
**Paginação:** ← Liberação | Sugestões →

**Introdução:**
> Por padrão existe a opção de renomear seus jogadores deixando o nome dos jogadores no discord vinculado com seus personagens de último login, porém o sistema é feito para bases **MULTI CHARACTER**, que é onde faz mais sentido de ser utilizado.

**[DICA]** Se você se sentir a vontade de utiliza-lo em base **SINGLE CHARACTER** não tem problema!! Só não darei suporte no script por não ser de minha responsabilidade a produção do mesmo, tendo em vista que produzo o seu BOT e não sua BASE DO SERVIDOR.

---

### Seção: Script Rename

> Você poderá baixar o script abaixo e testar em seu servidor para vincular o seu servidor com o sistema de rename:

#### ▶ Script - FIVEM

| Versão | Link |
|---|---|
| Creative V4 | Baixar Script |
| Creative V5 | Baixar Script |
| Creative Network 1 (V6) | Baixar Script |
| Creative Network 2 (V7) | Baixar Script |

---

### Código Base para VRPEX Creative
```lua
function RenameCharacter(Passport)
    local Character = vRP.SingleQuery("characters/Person", { Passport = Passport })
    local License = vRP.Identities(Passport)
    local Account = vRP.Account(License)
    if Account and Account.Discord and Character then
        exports["discord"]:Content(
            "Rename",
            Account.Discord.." "..Passport.." "..Character.Name.." "..Character.Lastname
        )
    end
end

AddEventHandler("Connect", function(Passport)
    RenameCharacter(Passport)
end)
```

**⚠️ MUITA ATENÇÃO** O código acima não se refere aos meus serviços prestados então não há qualquer tipo de suporte em cima do mesmo. É de total responsabilidade do contratante e sua equipe desenvolver o webhook de envio do rename. Esse código é apenas para ser utilizado de base e se preciso utilizá-lo devido a ofuscação do mesmo (sem necessidade alguma) vindo de quem distribui a base.

**[DICA]** Você é livre para usar esses scripts da forma que quiser. Lembro que se baixado dessa documentação estará seguro sem oferecer nenhum perigo ao seu servidor.

**[ATENÇÃO]** Gosto de incentivar também que o desenvolvedor de uma olhada no código e confirme todo o funcionamento antes de qualquer coisa, esses scripts são feito para auxílio e não daremos mais suporte que isso para essa função.

**[CUIDADO!]** Após o download lembre-se de alterar onde tem no script `WEBHOOK_LINK` para o webhook que você gerou nos primeiros passos no seu canal de log rename.

---

### Seção: Lógica do Sistema

> Seguindo os passos desse guia, toda vez que um usuário conectar em seu servidor o servidor irá enviar um webhook para o canal de RENAME seguindo o padrão abaixo:
````
id_discord id_in_game nome sobrenome
````

#### Exemplos aceitos:
````
1168388462873952256 1 Lucas Lisboa
````
````
discord:1168388462873952256 1 Lucas Lisboa
````

> (Qualquer uma das duas opções exemplificada funcionará normalmente, vai de você decidir qual irá usar.)

> Na hora que o bot receber esse webhook ele altera o nome do usuário seguindo o padrão que você selecionar nas configurações de rename.

---

### Seção: Configurando da Forma Correta

> Imagine que você irá enviar um webhook normal discord, como se estivesse enviando o de logs, só que ao invés de rodar num link padrão discord, você irá rodar através do link vinculado ao seu bot:

**Endpoint de Rename:**
````
https://[node].lisweb.systems/[porta]/member/rename
````

- `node` → node onde o seu bot está vinculado
- `porta` → porta em que seu bot está rodando
- Para achar essas infos: `!config` → Menu Gerenciar Configurações → Infos Atuais → aparecerá as infos de **Websocket** do seu bot

> Seguindo a lógica acima, enviando `id_discord id_in_game nome sobrenome` no content normalmente como se fosse um webhook do discord. O bot irá renomear o usuário, se encontrá-lo em qualquer discord que ele estiver presente, seguindo a lógica também de permissões + se o webhook tiver sido enviado de forma correta.

**[INFO]** Lembre-se que o BOT tem que estar presente nesse discord para essas funções funcionarem e também o canal tem que estar visível para o BOT caso contrário o log não será registrado.

**Endpoint de Teste de Conexão:**
````
https://[node].lisweb.systems/[porta]/test
````

**[DICA]** Você pode executar um teste de conexão socket através da máquina do seu servidor configurada no seu bot, enviando um request GET para o endpoint acima. Se a conexão for estabelecida o bot irá responder com seus devidos dados. Mas esse request só poderá ser enviado de dentro da máquina do seu servidor configurada em seu bot.

---

### Seção: Configurar o formato do Rename

> Abaixo você pode aprender a configurar os dados do formato em que o seu rename irá ser efetuado pelo bot em AMBOS os sistemas disponíveis acima.

| Tipo | Formato |
|---|---|
| Tipo 1 | `#id nome sobrenome` |
| Tipo 2 | `nome sobrenome #id` |
| Tipo 3 | `id \| nome sobrenome` |
| Tipo 4 | `nome sobrenome \| id` |
| Tipo 5 | `id - nome sobrenome` |
| Tipo 6 | `nome sobrenome - id` |
| Tipo 7 | `id • nome sobrenome` |
| Tipo 8 | `nome sobrenome • id` |

> Toda essa lógica é explicada também ao selecionar o tipo pelo comando `!config` → `Gerenciar Sistemas...` → `Configurar Rename`.

**[ATENÇÃO]** O usuário que tiver cargo com permissão **Gerenciar Mensagens** ativa não receberá a alteração de nome porque o bot tratará ele como STAFF do seu servidor em ambos os métodos.

---

## 💬 Sugestões — `/systems/suggestions`

**H1:** Sugestões  
**Badge:** `comando vinculado: !canalsugestao`  
**Paginação:** ← Rename | Tickets →

**Introdução:**
> É um sistema onde você irá configurar um canal em seu discord para o bot gerenciar e padronizar tudo que for enviado nele no padrão do sistema de sugestão, para avaliação da comunidade e da STAFF.

#### ▶ Aprender a utiliza-lo
> Basta enviar `!ajuda` e buscar pelo comando `canalsugestao` e o bot irá te auxiliar no uso da função e da configuração. Caso queira futuramente atualizar o canal que será utilizado é só reutilizar o comando no canal desejado.

---

## 📂 Tickets — `/systems/tickets`

**H1:** Tickets  
**Badge:** `comando vinculado: !config`  
**On this page:** Sobre as Categorias | Explicação da Configuração das Categorias | Permissões | Ticket Alinhamento | Ocultar Categoria | Organizar Categorias  
**Paginação:** ← Sugestões | Usuários Suspeitos →

**Introdução:**
> Esse é um sistema de TICKET 100% desenvolvido por mim, além de ter mais de 4 anos de funções únicas e exclusivas.

---

### Seção: Sobre as Categorias

> Cada categoria do sistema de ticket tem uma categoria no discord separadamente, quando o usuário seleciona uma categoria no canal de ticket ele cria um canal e ao criar esse canal o bot já o cria na categoria solicitada.

> Para criar uma nova categoria dentro do menu de categorias do sistema no canal de TICKETS basta criar uma categoria no discord com o padrão de nome contendo `Tickets -`, pode ser também `tickets -` o que importa mesmo é ter o nome `tickets` o `-` e o nome da categoria em seguida.

**Exemplo:**
````
tickets - suporte   →   aparece no menu como "suporte"
````

> Após criar uma nova categoria execute o `!config` e, para membros com permissão administrador, vá no menu **Gerenciar Sistemas** → **Gerenciar Sistema de Ticket** → **Gerenciar Categorias**, selecione a categoria nova, configure e envie para o **BOT SALVAR OS DADOS**. Após isso vá no **CANAL DE TICKETS** e envie `msg` e o bot irá enviar o padrão da mensagem no canal de tickets.

**[INFO]** Você pode adicionar **EMOJIS** nos nomes das categorias no discord, personalizá-la do jeito que quiser. A única obrigação é ter o `tickets - nome categoria`, caso contrário o bot não reconhecerá essa categoria como uma categoria exclusiva do sistema de ticket.

---

### Seção: Explicação da Configuração das Categorias

- **Emoji Padrão** — Emoji padrão para o título do canal (Win + `;` para obter)
- **Emoji Personalizado** — Emoji personalizado **DO DISCORD** para entrar no menu de categorias
- **Descrição** — Utilizada no menu de categorias do canal de tickets para explicar ao usuário do que se trata aquela categoria
- **Mensagem** — Mensagem enviada automaticamente na criação do canal para aquela categoria. (Caso não seja configurado, uma padrão já é enviada automaticamente)

---

### Seção: Permissões

#### Permissões de Visualização
> Para dar permissões para algum cargo ver uma categoria em específico é só adicionar a permissão **Ver Canais** na categoria do seu discord que você deseja que o cargo veja/atenda, apenas isso e o usuário já vai conseguir ver, responder e afins os próximos tickets abertos após a alteração da categoria for salva.

#### Permissões de Gerenciamento
> Para o usuário conseguir gerenciar um ticket o cargo que o usuário tem precisa ter ativo a permissão **Gerenciar Mensagens** assim o bot entenderá que ele tem permissão para interagir com os botões de gerenciamento de todos os tickets que ele tiver permissão de ver.

> **Sobre Atualização de Permissões:** Após atualizado apenas novos tickets irão vir com as configurações salvas. Ou seja, se você salvar as configurações da categoria apenas os novos tickets irão vir com aquelas configurações depois de salvá-las.

---

### Seção: Ticket Alinhamento

> Para o uso do **TICKET DE ALINHAMENTO** é necessário que seja criada a **CATEGORIA NO DISCORD** com nome `tickets - alinhamento`, seguindo o padrão de configuração. Essa categoria fica oculta do menu de tickets pois ela é específica para apenas **STAFF** conseguirem utilizarem.

> Após ela criada o bot irá criar seus dados de configuração e caso queira você poderá configurá-la através do `!config` → **Gerenciar Sistema de Ticket** → **Gerenciar Categorias** e selecionando **Alinhamento**.

> Após criada e configurada da forma que desejas você e sua STAFF poderá utilizar o `!config` → **Gerenciar Sistema de Ticket** → selecionar o **Ticket Alinhamento** e fazer todo processo de selecionar usuário e confirmar a criação do canal.

---

### Seção: Ocultar Categoria

> Suponha que você queira uma categoria para você exclusivamente ou para algum membro da sua STAFF separadamente para organizar atendimento, isso é possível sim. É só adicionar `*` no nome da categoria.

**Exemplo:**
````
tickets - lisboa*
````

> Tendo o `*` o bot irá reconhecer que aquela categoria é oculta e só irá oferecer os comandos de botões para dar continuidade no atendimento.

---

### Seção: Organizar Categorias

> Não tem segredo, para organizar a categoria no menu do ticket basta você organizar os canais de categorias de cima para baixo. A ordem que estiver de cima para baixo será a ordem que o bot irá colocar no menu de tickets quando o usuário apertar no menu.

---

## 🛡️ Usuários Suspeitos — `/systems/suspect-user`

**H1:** Usuários Suspeitos  
**Ícone H1:** `fa-user-shield`  
**On this page:** Como realizar a Configuração | Tipos de Punições  
**Paginação:** ← Tickets | Wipe →

**Introdução:**
> Esse sistema ele trata de verificar usuários ao entrar em seu servidor e caso algo de suspeito seja encontrado o usuário(a) pode ser **BANIDO(A)** ou o cargo de **BAN** pode ser entregue automaticamente.

> A API conta atualmente com mais de **200 mil usuários únicos registrados** e não há possibilidade de erros sob esses resultados.

**[INFO]** O bot irá captar apenas registros de usuários suspeitos para servidor relacionados aos assuntos: **HACKS (MOD MENU)** e **LEAKS (comunidades de vazamento)**. Qualquer outro tipo será ignorado devido a função ser de proteção apenas a esses casos mesmo.

---

### Seção: Como realizar a Configuração

> Ao utilizar o comando `!config` e indo no menu `Gerenciar Sistemas` irá aparecer a opção `Gerenciar Sistema de Usuários Suspeitos`. Nessa configuração você poderá alterar o tipo de punição que será aplicada ao usuário suspeito e ativar ou desativar o sistema a qualquer hora.

---

### Seção: Tipos de Punições

#### ▶ ROLE
> Nessa configuração o **BOT** entregará o cargo de **BAN** do seu servidor, por favor mantenha ele atualizado para o funcionamento correto dessa e de outras funções que dependem dele.

#### ▶ BAN
> Nessa configuração o **BOT** irá aplicar o **BAN** direto do servidor, sem perdão, assim sendo a opção mais segura para o seu servidor manter distância desses usuários suspeitos.

---

## 🧹 Wipe — `/systems/wipe`

**H1:** Wipe  
**Badge:** `comando vinculado: !wipe`  
**Paginação:** ← Usuários Suspeitos | Whitelist →

**Introdução:**
> Por esse sistema, quando precisar, você consegue fazer funções de **WIPE** em seu servidor, resetar nomes de usuários para seus nomes originais, trocar cargos, entregar cargos e remover cargos.

#### ▶ Aprender a utiliza-lo
> Basta enviar `!ajuda` e buscar pelo comando `wipe` e o bot irá te auxiliar no uso da função e da configuração.

---

## 📋 Whitelist — `/systems/whitelist`

**H1:** Whitelist  
**Ícone H1:** `fa-list`  
**On this page:** Painel de Gerenciamento | Gerenciando Sistema | Padrão do Envio de Perguntas  
**Paginação:** ← Wipe | (última página)

**Introdução:**
> O sistema contém **3 tipos de whitelist**, onde o contratante pode solicitar a qualquer momento da forma que quiser.

---

### Tipos de Whitelist — Acordeões

#### ▶ Análise
> O usuário responde perguntas dissertativas, onde assim que enviado fica salvo no banco de dados do bot para leitura posterior tanto para análise como para alguma entrevista futura sobre a whitelist enviada do usuário em questão. Assim que enviado através do Painel de Gerenciamento a STAFF consegue fazer a análise da mesma a qualquer momento.

#### ▶ Automática
> O usuário responde perguntas de múltipla escolha, que são configuradas pela staff do servidor para serem feitas. O usuário acertando **70%** (por padrão) das perguntas será entregue o cargo configurado para Aprovação WL Automática. Caso contrário o usuário poderá tentar novamente.

#### ▶ Liberação
> Nesse caso você só precisa configurar as **Permissões dos Canais**:
> - **Canal Whitelist** — Ocultar a permissão de **Ver Canal** para o cargo configurado como VISITANTE, já que o mesmo não será utilizado
> - **Canal Liberação** — Liberar o **Ver Canal** para o cargo configurado como VISITANTE
> - **Canal Informações do Servidor** — Liberar a permissão **Ver Canal** para o cargo configurado como VISITANTE

**[INFO]** Caso queira desfazer e utilizar whitelist novamente, inverta as configurações que foram feitas para tudo voltar a forma normal de uso.

---

**[DICA]** Para alterar o nome do sistema para qualquer um de seu desejo **WHITELIST / ALLOWLIST** é só fazer a configuração do mesmo pelo comando `!config` indo na configuração do sistema de whitelist.

**[ATENÇÃO]** Esse sistema ele pode ser adaptado e conforme necessidade ser recriado opções para cada tipo diferente de caso de BASE sabendo das muitas opções que existe hoje no mercado.

---

### Seção: Painel de Gerenciamento

> Pelo [Painel de Gerenciamento](#) a sua STAFF pode efetuar a análise das **WHITELIST EM ESPERA** do seu servidor. Para o usuário ter acesso ao painel e as whitelists do seu servidor basta configurar o usuário com um cargo que possua a permissão **Gerenciar Mensagens** ativo, assim o bot entenderá que aquele usuário tem acesso a essa função em seu servidor.

---

### Seção: Gerenciando Sistema

> Você pode adicionar / remover perguntas além de trocar o tipo da sua whitelist a qualquer momento direto pelo comando `!config` indo no menu **Gerenciar Sistemas** → **Gerenciar Sistema de Whitelist/Allowlist** e selecionando o que você deseja fazer. Qualquer usuário com permissão **Administrador** no cargo em seu discord poderá gerenciar também e toda alteração fica registrada em seu **CANAL DE LOGS GERAIS**.

---

### Seção: Padrão do Envio de Perguntas

---

#### Pergunta Whitelist por Análise

Formato de envio (cada linha = 1 pergunta, `*` indica resposta correta):
````
Qual é a principal regra em um servidor de Roleplay (RP)?
O que significa "Metagaming"?
Forçar ações irreais sem dar chance de reação a outros jogadores.*
Se um assalto acontece em um local público, qual a atitude mais adequada?
````

> Assim ele adicionará as perguntas enviadas por cada linha no sistema de Whitelist por Análise.

---

#### Pergunta Whitelist Automática

Formato de envio (linha com `?` = pergunta, linhas seguintes = alternativas, `*` = resposta correta):
````
Qual é a principal regra em um servidor de Roleplay (RP)?
Usar hacks para ter vantagem.
Sempre manter o personagem (não quebrar o RP).*
Ficar pulando e gritando no meio da cidade.
Ignorar outras pessoas e jogar sozinho.
O que significa "Metagaming"?
Usar informações do jogo que seu personagem não saberia.*
Conversar com outros jogadores no chat de voz.
Seguir as regras do servidor corretamente.
Trocar de roupa frequentemente.
O que é "Powergaming"?
Forçar ações irreais sem dar chance de reação a outros jogadores.*
Jogar de forma justa e respeitosa.
Usar comandos de administrador para se divertir.
Dirigir dentro dos limites de velocidade.
Se um assalto acontece em um local público, qual a atitude mais adequada?
Chamar a polícia através do /me ou rádio RP.*
Pegar uma arma e atirar sem RP.
Ignorar completamente, pois não é seu problema.
Gravar e postar no YouTube.
````

**O bot irá padronizar e exibir assim:**
````
1. Qual é a principal regra em um servidor de Roleplay (RP)?
   a) Usar hacks para ter vantagem.
   b) Sempre manter o personagem (não quebrar o RP).
   c) Ficar pulando e gritando no meio da cidade.
   d) Ignorar outras pessoas e jogar sozinho.
   Resposta correta: b) Sempre manter o personagem (não quebrar o RP).

2. O que significa "Metagaming"?
   a) Usar informações do jogo que seu personagem não saberia.
   b) Conversar com outros jogadores no chat de voz.
   c) Seguir as regras do servidor corretamente.
   d) Trocar de roupa frequentemente.
   Resposta correta: a) Usar informações do jogo que seu personagem não saberia.

3. O que é "Powergaming"?
   a) Forçar ações irreais sem dar chance de reação a outros jogadores.
   b) Jogar de forma justa e respeitosa.
   c) Usar comandos de administrador para se divertir.
   d) Dirigir dentro dos limites de velocidade.
   Resposta correta: a) Forçar ações irreais sem dar chance de reação a outros jogadores.

4. Se um assalto acontece em um local público, qual a atitude mais adequada?
   a) Chamar a polícia através do /me ou rádio RP.
   b) Pegar uma arma e atirar sem RP.
   c) Ignorar completamente, pois não é seu problema.
   d) Gravar e postar no YouTube.
   Resposta correta: a) Chamar a polícia através do /me ou rádio RP.
````

> E assim ele adiciona as 5 perguntas, suas alternativas e a alternativa correta em sua Whitelist Automática.

---

---

## 📌 Resumo de Rotas e Comandos Vinculados

| Página | Rota | Comando |
|---|---|---|
| Tutorial Inicial | `/tutorial` | — |
| Configurações | `/settings` | `!config` |
| Cargos Padrões | `/default-roles` | `!ajuda` |
| Canais de Serviço | `/channels` | — |
| Comandos | `/commands` | `!ajuda` |
| Autorole | `/systems/autorole` | `!config` |
| Auto Remoção de Acesso | `/systems/rem-auto-wl` | — |
| Badge Logs | `/systems/badge` | — |
| Boost Logs | `/systems/boost` | — |
| Canais de Logs | `/systems/channels-logs` | — |
| Enviar Mensagem | `/systems/message` | `!me` |
| Enviar Embed | `/systems/embed` | `!embed` |
| Informações do Servidor | `/systems/server-info` | `!config` |
| Liberação de Acesso | `/systems/release` | — |
| Rename | `/systems/rename` | `!config` |
| Sugestões | `/systems/suggestions` | `!canalsugestao` |
| Tickets | `/systems/tickets` | `!config` |
| Usuários Suspeitos | `/systems/suspect-user` | `!config` |
| Wipe | `/systems/wipe` | `!wipe` |
| Whitelist | `/systems/whitelist` | `!config` |

---

## 📌 Resumo de Nomenclaturas de Variáveis do BOT

### Cargos (ROLES)
| Variável | Função |
|---|---|
| `ROLEVISITANTE` | Cargo entregue na entrada |
| `ROLEAGUARDANDO` | Cargo após aprovação na WL (aguarda liberação) |
| `ROLEANALIZE` | Cargo ao enviar WL para análise |
| `ROLEAPPROVEDWLAUTO` | Cargo ao ser aprovado na WL automática |
| `ROLEBAN` | Cargo de banimento |
| `ROLECIDADAO` | Cargo após liberação na cidade |
| `ROLEENTREVISTA` | Cargo ao ser enviado para entrevista |

### Canais de Sistema
| Variável | Função |
|---|---|
| `CANALBOASVINDAS` | Boas vindas |
| `CANALCHANGELOG` | Changelogs |
| `CANALINFOS` | Status/Infos do servidor |
| `CANALLIBERACAO` | Liberação de acesso |
| `CANALREGRAS` | Regras |
| `CANALTICKET` | Abertura de tickets |
| `CANALWL` | Envio de whitelist |

### Canais de Logs
| Variável | Função |
|---|---|
| `CANALLOGS` | Logs gerais |
| `CANALLOGSALFANDEGA` | Entrada/saída de membros |
| `CANALLOGSCHAMADOS` | Logs de tickets |
| `CANALCOMANDOS` | Comandos do bot |
| `CANALLOGSCHANGELOG` | Logs de changelog |
| `CANALLOGSLIBERACAO` | Logs de liberação |
| `CANALLOGSMEMBERS` | Alterações em membros |
| `CANALLOGSWL` | Logs de whitelist |

---

*Documentação gerada via scraping completo de https://basic.lisboadas.guide*  
*Todas as páginas cobertas: 20 páginas (5 gerais + 15 sistemas)*
````

---

**Pronto!** Agora você tem o `.md` 100% completo, do começo ao fim, sem nenhum corte. Junte as 3 partes nesta ordem:

1. **Parte 1** — Da seção "Informações Gerais" até `┌─────────────` do modal Adicionar Botão (resposta anterior longa)
2. **Parte 2** — O bloco que continua o modal com `│ Nome Do Botão *` até o final do accordion `▶ Aprenda a utiliza-lo` de Wipe (esta resposta)