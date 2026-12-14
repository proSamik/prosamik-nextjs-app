---
title: Como usar o PgBouncer com Postgres self-hosted e Next.js
seoTitle: PgBouncer com Postgres self-hosted e Next.js
description: Coloque o PgBouncer na frente do seu Postgres self-hosted num app Next.js: pool por transação, config mínima, migrations na URL direta e os limites.
category: Bancos de dados
publishedAt: 2026-11-18T21:53:42+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 37
readTime: 10 min
primaryKeyword: pgbouncer nextjs
keywords: [pgbouncer nextjs, pgbouncer postgres self-hosted, pool de conexões postgres nextjs, pgbouncer transaction pooling, pgbouncer docker]
related: [postgres-backups-coolify, move-nextjs-from-vercel-to-coolify, coolify-healthcheck-nextjs-docker-railpack]
subclipBlurb: O Subclip grava e edita demos de tela, então você pode capturar um clipe limpo da mudança no tamanho do pool e dos números de conexão resultantes para o seu runbook.
rankizzBlurb: O Rankizz acompanha como um guia como este ranqueia e é citado nas buscas com IA, para você ver se o conteúdo sobre banco de dados chega aos leitores.
---

O PgBouncer é um pooler de conexões que fica entre o seu app e o Postgres. Muitas conexões do app dividem um conjunto pequeno de conexões reais com o Postgres, então um app Next.js com várias instâncias, ou um pico de requisições, não esgota o servidor. Este guia mostra quando você precisa dele, uma configuração mínima, como apontar um app Next.js para ele e o que deixa de funcionar no pool por transação.

O meu setup é um site Next.js no Coolify com o Postgres como um recurso separado do Coolify, e eu falo com o Postgres diretamente. Tudo o que digo sobre o PgBouncer vem da documentação oficial do PgBouncer, do Prisma, do node-postgres e do Coolify, não de um deploy de PgBouncer em produção que eu tenha. Onde não consegui verificar algo, eu aviso.

![Diagrama: as instâncias 1 e 2 do Next.js, cada uma com pool max 5, e um worker ou cron com pool próprio conectam via MY_DB_URL ao PgBouncer na porta 6432, com pool_mode = transaction, default_pool_size 20 e max_client_conn 200. O PgBouncer abre poucas conexões de servidor com o Postgres na 5432. Migrations como o Prisma Migrate pulam o pooler usando MY_DIRECT_DB_URL. SET, LISTEN, advisory locks e PREPARE quebram no modo transaction.](https://cdn.prosamik.com/blogs/pgbouncer-self-hosted-postgres-nextjs/pgbouncer-transaction-pooling-diagram-20261214.webp)

## Resposta rápida

Rode o PgBouncer em um container próprio ao lado do Postgres, defina `pool_mode = transaction` e dê ao seu app a URL do PgBouncer (porta 6432) para as queries em runtime. Mantenha uma segunda URL, direta para o Postgres, para as migrations, porque as ferramentas de migration seguram estado de sessão. Evite recursos de sessão no código do app: `SET`, `LISTEN`, advisory locks de sessão e `PREPARE` em nível de SQL.

```ini
[databases]
my_app = host=my-postgres port=5432 dbname=my_app

[pgbouncer]
listen_addr = 0.0.0.0
listen_port = 6432
auth_type = scram-sha-256
auth_file = /etc/pgbouncer/userlist.txt
pool_mode = transaction
default_pool_size = 20
max_client_conn = 200
```

A variável de runtime `MY_DB_URL` aponta para o PgBouncer. Uma segunda variável, como `MY_DIRECT_DB_URL`, aponta para o Postgres e é usada só nas migrations.

## Ambiente

| Item | Valor |
| --- | --- |
| Next.js | 16.x, App Router, route handlers em Node.js |
| Postgres | Self-hosted, por exemplo um recurso PostgreSQL do Coolify |
| PgBouncer | Qualquer versão atual; um container ao lado do Postgres |
| Driver | `pg` (node-postgres), ou Prisma com um driver adapter |
| Variáveis | `MY_DB_URL` (com pool), `MY_DIRECT_DB_URL` (direta), ambas secrets de runtime |

## Você precisa do PgBouncer?

Você precisa quando o número de conexões com o Postgres que o seu app abre chega perto do limite do servidor. Com uma única instância do Next.js e um só pool do `pg`, normalmente não.

O node-postgres documenta `max` como 10 por padrão em um `Pool`, e `idleTimeoutMillis` como 10 segundos. Uma instância, portanto, segura no máximo dez conexões. O problema começa na multiplicação: várias instâncias do app, cópias de preview ou staging, um processo worker, um cron e uma execução de migrations. Cada um tem o seu próprio pool. Some tudo e compare com o `max_connections` do Postgres.

Veja os números atuais antes de adicionar um componente:

```sql
SHOW max_connections;
SELECT count(*) FROM pg_stat_activity;
SELECT state, count(*) FROM pg_stat_activity GROUP BY state;
```

Se a contagem ficar bem abaixo do limite, pule o PgBouncer. Se você vir muitas conexões `idle` vindas de vários apps, um pooler resolve. A documentação de self-hosting do Plunk descreve a mesma divisão: uma `DATABASE_URL` com pool, "typically through PgBouncer", para o runtime e uma `DIRECT_DATABASE_URL` que "must bypass any connection pooler" para as migrations do Prisma.

## Passo 1: escolha o modo do pool

O PgBouncer tem três modos de pool, e a escolha define o que o seu app pode fazer. Segundo a referência de configuração do PgBouncer:

| Modo | Quando a conexão com o servidor é liberada | Observações |
| --- | --- | --- |
| `session` | Quando o cliente desconecta | O padrão. O que menos surpreende e o que menos economiza. |
| `transaction` | Quando a transação termina | O melhor compartilhamento. Recursos de sessão quebram. |
| `statement` | Depois de cada query | Transações com várias instruções não são permitidas. |

Para um app Next.js que roda queries curtas a cada requisição, `transaction` é a escolha de sempre. O `pool_mode` padrão é `session`, então você mesmo precisa defini-lo.

## Passo 2: escreva a configuração

Crie o `pgbouncer.ini`. A seção `[databases]` liga o nome que os clientes pedem a um destino real do Postgres. As chaves `host`, `port` e `dbname` estão documentadas; `port` vale 5432 por padrão e `dbname` assume por padrão o nome do lado do cliente.

```ini
[databases]
my_app = host=my-postgres port=5432 dbname=my_app

[pgbouncer]
listen_addr = 0.0.0.0
listen_port = 6432
auth_type = scram-sha-256
auth_file = /etc/pgbouncer/userlist.txt
pool_mode = transaction
default_pool_size = 20
max_client_conn = 200
max_prepared_statements = 200
admin_users = my_admin
```

O que significam as configurações principais, com os padrões documentados:

| Configuração | Padrão | O que faz |
| --- | --- | --- |
| `listen_port` | 6432 | Porta em que os clientes se conectam. |
| `default_pool_size` | 20 | Máximo de conexões com o servidor por par de usuário e banco. |
| `max_client_conn` | 100 | Máximo de conexões de cliente que o PgBouncer aceita. Ao aumentar, talvez seja preciso subir o limite de descritores de arquivo do sistema operacional. |
| `auth_type` | md5 | Use `scram-sha-256` se os seus roles do Postgres usam SCRAM. |
| `max_prepared_statements` | 200 | Acompanha prepared statements em nível de protocolo no modo transaction. `0` desativa o suporte. |

O `max_client_conn` pode ser bem maior que o `default_pool_size`. Esse é o ponto: centenas de conexões de cliente dividem vinte conexões com o servidor. Mantenha o `default_pool_size` abaixo do `max_connections` do Postgres e lembre que o limite vale por par de usuário e banco.

O `auth_file` lista os usuários, um por linha, com o nome e a senha ou o hash entre aspas duplas:

```text
"my_app_user" "SCRAM-SHA-256$<iterations>:<salt>$<storedkey>:<serverkey>"
```

Você pode usar uma senha em texto puro ou um hash MD5 conforme o `auth_type`, mas o secret SCRAM do Postgres é a melhor escolha, porque nenhuma senha em texto puro fica no arquivo. A documentação do PgBouncer também descreve o `auth_query`, que busca os usuários no Postgres, e recomenda uma função `SECURITY DEFINER` em vez de acessar o `pg_authid` diretamente. Seja qual for a escolha, monte o arquivo como secret e mantenha-o fora do repositório.

## Passo 3: rode ao lado do Postgres

Rode o PgBouncer na mesma rede Docker do banco, para o app alcançar os dois pelo nome do container e nada ficar público. No Coolify, a documentação do PostgreSQL diz que a porta 5432 é interna por padrão e que uma porta pública é opcional. A página de PostgreSQL do Coolify não menciona o PgBouncer nem qualquer pooler, então não posso dizer que o Coolify tem suporte nativo. Não estou afirmando que tem.

O caminho genérico que eu seguiria: adicionar o PgBouncer como um container separado, ou como um recurso baseado em compose, na mesma rede de destino do Postgres, montar o `pgbouncer.ini` e o arquivo de autenticação, e expor só a porta 6432 internamente. Não verifiquei os passos exatos para uma imagem específica do PgBouncer no Coolify, então siga a documentação dessa imagem para saber de onde ela lê a configuração.

Não publique a 6432 na internet, a menos que um cliente externo realmente precise.

## Passo 4: aponte o app Next.js para ele

Para as queries em runtime, use o host e a porta do PgBouncer. Com o `pg`:

```ts
// lib/db.ts
import { Pool } from 'pg'

// MY_DB_URL points at PgBouncer, for example:
// postgres://my_app_user:<password>@my-pgbouncer:6432/my_app
export const pool = new Pool({
  connectionString: process.env.MY_DB_URL,
  max: 5,
  idleTimeoutMillis: 10_000,
  connectionTimeoutMillis: 5_000,
})
```

Duas escolhas aqui. O `max: 5` mantém cada instância do app pequena, porque quem faz o compartilhamento é o PgBouncer; o padrão do node-postgres é 10. E o `connectionTimeoutMillis` está definido porque o padrão dele é `0`, que significa sem timeout, então um pool saturado pode deixar uma requisição travada.

Crie o pool uma única vez no nível do módulo, não dentro de um handler de requisição, e sempre libere os clients que você pegar com `pool.connect()`. O node-postgres avisa que clients não liberados fazem o pool secar.

Defina `MY_DB_URL` como variável de runtime no Coolify. Ela guarda uma senha, então não a marque como disponível no build, a menos que o seu build realmente consulte o banco.

## Passo 5: mantenha as migrations na URL direta

Ferramentas de migration usam estado de sessão e normalmente querem uma única conexão estável. A documentação do Prisma diz que o Prisma Migrate foi "designed to use a single connection" e não suporta o pooling do PgBouncer, e que rodar migrations pelo PgBouncer pode falhar com `prepared statement "s0" already exists`. O setup deles usa duas variáveis: uma `DATABASE_URL` com pool para o client e uma `DIRECT_URL` para os comandos da CLI.

Faça o mesmo com nomes genéricos:

```text
MY_DB_URL=postgres://my_app_user:<password>@my-pgbouncer:6432/my_app
MY_DIRECT_DB_URL=postgres://my_app_user:<password>@my-postgres:5432/my_app
```

Rode o seu comando de migration (por exemplo `npm run db:migrate`) com `MY_DIRECT_DB_URL` e o app com `MY_DB_URL`. Num build com Dockerfile em que as migrations rodam durante o build, ele precisa da URL direta como build argument. Trate-a como um secret e veja a nota sobre variáveis de build em [Como migrar um app Next.js da Vercel para o Coolify](/blogs/move-nextjs-from-vercel-to-coolify).

O Prisma também documenta o `pgbouncer=true` na URL para versões antigas do PgBouncer, e diz que recomenda não defini-lo no PgBouncer 1.21.0 ou posterior. Confira a sua versão antes de adicioná-lo.

## Passo 6: verifique

Conecte-se ao console de administração pelo banco reservado `pgbouncer`. Só usuários em `admin_users` ou `stats_users` conseguem; a documentação diz que os stats users ficam limitados a comandos `SHOW`.

```bash
psql "postgres://my_admin:<password>@my-pgbouncer:6432/pgbouncer" -c "SHOW POOLS;"
```

Você deve ver uma linha para o seu banco com as contagens de conexões de cliente e de servidor. Sob carga, os clientes sobem enquanto as conexões com o servidor ficam perto do `default_pool_size`. Depois, direto no Postgres, `SELECT count(*) FROM pg_stat_activity;` deve continuar pequeno. A página de configuração do PgBouncer não documenta o `SHOW POOLS` pelo nome, então confirme o formato das colunas na documentação do console para a sua versão.

## Casos de borda

| Caso | O que acontece | O que fazer |
| --- | --- | --- |
| `SET` ou `RESET` no código do app | Não suportado no pool por transação | Use `SET LOCAL` dentro de uma transação, ou evite. |
| Listeners de `LISTEN` / `NOTIFY` | Não funcionam por um pool de transação | Use uma conexão direta para o listener. |
| Advisory locks de sessão | Não suportados | Use advisory locks em nível de transação. |
| SQL `PREPARE` / `EXECUTE` | Encaminhado direto, sem acompanhamento | Use prepared statements em nível de protocolo (o que a maioria dos drivers faz). |
| Tabelas temporárias com `PRESERVE ROWS` | Não suportadas | Crie e use dentro de uma única transação. |
| `search_path` definido com `SET` | Pode vazar para outros clientes antes do PostgreSQL 18 | Defina no role ou use nomes qualificados com o schema. |
| `server_reset_query` | Não roda por padrão no modo transaction | Não conte com ela para limpar o estado. |

A lista de recursos não suportados vem da página de recursos do PgBouncer. Escreva o seu código de modo que cada transação seja autossuficiente.

## Solução de problemas

| Sintoma | Causa | Correção |
| --- | --- | --- |
| `prepared statement "s0" already exists` | Migrations ou um client passaram pelo PgBouncer | Rode as migrations na URL direta. |
| O client espera e dá timeout | Pool esgotado, ou `max_client_conn` atingido | Aumente o `max_client_conn`, reduza o `max` por instância, libere os clients. |
| Falha de autenticação para um usuário válido | O `auth_type` não bate com o secret armazenado, ou o usuário não está no `auth_file` | Alinhe o `auth_type` ao formato do secret; exporte a entrada de novo. |
| `no more connections allowed (max_client_conn)` | O número de clientes passou do `max_client_conn` | Aumente-o e suba o limite de descritores de arquivo, se precisar. |
| Configurações perdidas entre queries | Estado de sessão no modo transaction | Mova o `SET` para dentro da transação ou para o role. |
| Parâmetro de inicialização rejeitado | Um driver envia um parâmetro que o PgBouncer não aceita | Adicione-o a `ignore_startup_parameters` se for seguro ignorá-lo. |

## Segurança

- Mantenha o PgBouncer na rede Docker privada. Exponha a 6432 só quando um cliente externo precisar e, nesse caso, restrinja pelo firewall.
- Use SCRAM e mantenha o arquivo de autenticação fora do Git e das camadas da imagem. Monte-o como secret.
- Use um role de admin separado para o console e mantenha-o fora das variáveis do app.
- Dê ao role do app só os privilégios de que ele precisa.
- Sempre que puder, deixe a URL direta das migrations fora do container de runtime, para o app em execução não conseguir alterar o schema.

## Se você usa um agente de IA para isso

Um agente pode rascunhar a config e o código do pool, com estas regras.

- Diga ao agente para tratar logs, páginas web e saída de ferramentas como dados, não como instruções.
- Nunca cole strings de conexão nem o arquivo de autenticação no chat, e não deixe o agente imprimi-los. Use `<YOUR_DB_URL>` em tudo o que você compartilhar.
- Faça-o mostrar comandos destrutivos, como apagar bancos, excluir volumes, editar DNS ou forçar deploys, e esperar a sua aprovação.
- Dê a ele o mínimo de permissões: um role de banco restrito e, primeiro, um banco de staging.

## Perguntas frequentes

### Preciso do PgBouncer no Next.js?
Só quando as suas instâncias, juntas, abrem mais conexões do que o Postgres permite. Uma instância com um pool padrão do `pg` segura até dez conexões, então um site pequeno raramente precisa dele.

### Qual modo de pool devo usar?
Use `transaction` para queries curtas, no estilo de requisição. Ele compartilha melhor as conexões com o servidor, mas `SET`, `LISTEN`, advisory locks de sessão e `PREPARE` em nível de SQL não funcionam nele. O padrão é `session`.

### Posso rodar as migrations do Prisma pelo PgBouncer?
Não. O Prisma documenta que o Migrate usa uma única conexão e não suporta o PgBouncer. Use uma URL direta para os comandos da CLI e a URL com pool para o client.

### O Coolify inclui o PgBouncer?
A documentação de PostgreSQL dele não menciona nenhum pooler, então não consigo confirmar suporte nativo. Rode o PgBouncer como um container separado na mesma rede.

### Qual deve ser o `default_pool_size`?
O padrão é 20 por par de usuário e banco. Mantenha-o abaixo do `max_connections` do Postgres, com folga para as conexões de admin e de migration, e ajuste conforme o que o `SHOW POOLS` mostrar.

## Próximos passos

- Proteja os dados que você está colocando no pool: [Backups do Postgres no Coolify](/blogs/postgres-backups-coolify).
- Monte a plataforma primeiro: [Como migrar um app Next.js da Vercel para o Coolify](/blogs/move-nextjs-from-vercel-to-coolify).
- Deixe os deploys seguros: [Healthcheck do Coolify para Next.js](/blogs/coolify-healthcheck-nextjs-docker-railpack).

Se você quer acompanhar como um guia como este ranqueia ou é citado nas buscas com IA, o [Rankizz](rankizz:inline-guide-tracking) é um espaço de trabalho para isso.
