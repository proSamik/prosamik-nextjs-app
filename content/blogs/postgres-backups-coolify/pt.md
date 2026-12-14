---
title: Como fazer backup do Postgres no Coolify e testar a restauração
seoTitle: Backup do Postgres no Coolify e teste de restauração
description: Agende backups do Postgres no Coolify, defina a retenção e restaure um dump num banco descartável com pg_restore para provar que o backup funciona.
category: Bancos de dados
publishedAt: 2026-11-18T21:52:05+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 38
readTime: 10 min
primaryKeyword: backup postgres coolify
keywords: [backup postgres coolify, backup banco de dados coolify, pg_dump restore, testar pg_restore, backup agendado coolify]
related: [coolify-backups-s3-r2, pgbouncer-self-hosted-postgres-nextjs, move-nextjs-from-vercel-to-coolify]
subclipBlurb: O Subclip grava e edita demos de tela, então um teste de restauração pode virar um clipe curto que alguém do time segue passo a passo.
rankizzBlurb: O Rankizz acompanha como suas páginas publicadas ranqueiam e são citadas em buscas com IA, com uma API para gerar relatórios do runbook de backup que você publicar.
---

Um banco Postgres no Coolify só tem backup de verdade depois que você agenda um, manda uma cópia para fora do servidor e restaura pelo menos uma vez. O Coolify tem backup agendado nativo para PostgreSQL. Este guia mostra como ativar, que retenção definir e como provar com `pg_restore` que o dump restaura.

Meu setup é um site Next.js no Coolify, com o Postgres como um recurso separado. O comportamento do Coolify descrito aqui vem da documentação oficial de backup, e os comandos de restauração vêm da documentação do PostgreSQL. Não publico números sobre tamanho ou tempo dos meus próprios backups, porque não tenho nenhum verificado para compartilhar.

![Diagrama: com + Add schedule, o recurso Postgres no Coolify ganha um agendamento (cron, daily, hourly ou weekly) e grava um dump agendado em /data/coolify/backups no mesmo servidor, onde você define a retenção. Um upload envia uma cópia para fora do servidor, em S3, SFTP, FTPS ou WebDAV. O pg_restore -O carrega essa cópia no restore_test, um banco descartável, e você confere os dados com \dt, count(*) e um app de staging.](https://cdn.prosamik.com/blogs/postgres-backups-coolify/coolify-postgres-backup-restore-diagram-20261214.webp)

## Resposta rápida

Abra o recurso Postgres no Coolify, entre em **Backups**, clique em **+ Add**, informe uma expressão cron ou uma frequência nomeada como `daily` e clique em **Add schedule**. Defina a retenção, adicione um destino fora do servidor e restaure uma cópia num banco descartável para conferir as tabelas do seu app. Backup que você nunca restaurou é só um arquivo.

```bash
# restore drill, in a disposable database
createdb -T template0 restore_test
pg_restore -O -d restore_test my-backup.dump
psql -d restore_test -c "SELECT count(*) FROM <your_table>;"
```

## Ambiente

| Item | Valor |
| --- | --- |
| Plataforma | Coolify (self-hosted), Postgres como recurso de banco de dados |
| Ferramenta de backup | Backups agendados do Coolify |
| Ferramentas de restauração | `pg_restore` e `psql` do PostgreSQL |
| Cópia fora do servidor | Armazenamento compatível com S3 (veja o guia complementar) |
| Nomes usados | `my-backup.dump`, `restore_test`, `my-app` (placeholders) |

## O que o Coolify faz backup

O recurso de backup de banco do Coolify suporta PostgreSQL, MySQL, MariaDB, MongoDB, ClickHouse e SQLite. Não suporta Redis, Dragonfly nem KeyDB. Os backups rodam no servidor do banco e só enquanto o banco está em execução.

Num recurso Postgres, você pode fazer backup de todos os bancos ou escolher alguns. Os arquivos são gravados no servidor, em `/data/coolify/backups`. Esse caminho fica na mesma máquina do banco, e é a primeira coisa a resolver: uma cópia no mesmo disco não sobrevive à perda do servidor.

## Passo 1: crie o agendamento

No Coolify, abra o seu projeto e depois o recurso PostgreSQL. Em seguida:

1. Clique em **Backups**.
2. Clique em **+ Add**.
3. Informe uma frequência. Você pode digitar uma expressão cron ou usar uma opção nomeada: `hourly`, `daily`, `weekly`, `monthly` ou `yearly`.
4. Clique em **Add schedule**.

Um cron padrão de cinco campos funciona. `0 3 * * *` é todo dia às 03:00 no fuso horário do servidor; confira esse fuso antes de confiar num horário. O timeout padrão do job na documentação é de 3600 segundos.

Escolha a frequência pela quantidade de dados que você pode perder. Backup diário significa que você pode perder até um dia. Se isso é muito, agende com mais frequência ou adicione recuperação para um ponto no tempo com arquivamento de WAL, que os backups agendados do Coolify não oferecem (eles são dumps lógicos).

## Passo 2: defina a retenção

O Coolify consegue limitar os backups locais por quantidade, por idade e por tamanho de armazenamento, e `0` significa sem limite. Defina pelo menos um limite de quantidade ou de idade, senão a pasta de backups cresce até encher o disco. E um disco cheio quebra justamente o banco que você queria proteger.

Um bom ponto de partida é guardar alguns dias de cópias locais e um histórico maior em object storage. Os números dependem do tamanho do seu banco e do seu disco, então dimensione a partir dos seus próprios dados.

## Passo 3: adicione um destino fora do servidor

O Coolify consegue enviar para armazenamento S3, SFTP, FTPS ou WebDAV. Segundo a documentação, os arquivos locais só são apagados depois que todos os destinos escolhidos dão certo, então um upload que falha não apaga a sua única cópia. O guia complementar mostra a configuração completa de S3 e Cloudflare R2: [Backups do Coolify para S3 ou Cloudflare R2](/blogs/coolify-backups-s3-r2).

## Passo 4: rode um agora e confira o arquivo

Depois de adicionar o agendamento, dispare um backup em vez de esperar o relógio. Então confira o resultado no servidor:

```bash
ls -lh /data/coolify/backups
```

Você deve ver um arquivo de dump com tamanho plausível e horário recente. Um arquivo de zero byte ou minúsculo significa que o job falhou ou que o banco está vazio. O Coolify avisa o time na primeira falha e depois no máximo uma vez por dia, e nunca desativa agendamentos sozinho, então um agendamento quebrado continua falhando até você consertar. Ative um canal de notificação no Coolify para você ficar sabendo de verdade.

## Passo 5: restaure num banco descartável

A documentação do Coolify diz que um backup bem-sucedido só mostra que um arquivo foi criado, e recomenda restaurar uma cópia num banco descartável e confirmar que o seu app consegue ler. A documentação que li não descreve restauração com um clique na interface, então eu restauro na mão com as ferramentas padrão do PostgreSQL.

Primeiro, descubra o formato do dump. O `pg_restore` lê arquivos criados pelo `pg_dump` nos formatos custom, directory ou tar. Um dump SQL em texto puro não é tratado pelo `pg_restore`; use `psql -f` nesse caso. Liste o sumário do arquivo para saber qual você tem:

```bash
pg_restore -l my-backup.dump | head
```

Se isso imprimir um sumário, restaure num banco novo e vazio. Faça isso num Postgres de teste, não no seu recurso de produção.

```bash
createdb -T template0 restore_test
pg_restore -O -d restore_test my-backup.dump
```

`-d` restaura direto no banco informado, e `-O` (`--no-owner`) ignora as instruções de dono, então qualquer role pode rodar a restauração e vira dona dos objetos. Extras úteis da documentação do `pg_restore`: `-e` para no primeiro erro, `-j n` restaura com `n` sessões em paralelo nos formatos custom e directory, e `-1` coloca tudo numa única transação (não combina com `-j`).

Se o comando der erro em alguns objetos, leia as mensagens em vez de ignorar. Extensões ou roles faltando são a causa mais comum.

Depois, confira os dados:

```bash
psql -d restore_test -c "\dt"
psql -d restore_test -c "SELECT count(*) FROM <your_table>;"
```

Compare a contagem de linhas com a produção. Por fim, aponte uma cópia de staging do seu app para `restore_test` e abra algumas páginas. Apague o banco de teste quando terminar:

```bash
dropdb restore_test
```

## Faça também um dump manual

Antes de uma mudança arriscada, como uma migration grande, faça o seu próprio dump a partir do container do banco. Troque o nome do container pelo seu; use `docker ps` para achar.

```bash
docker exec <your-postgres-container> pg_dump -U <db-user> -Fc <db-name> > pre-migration.dump
```

`-Fc` grava o formato custom que o `pg_restore` entende, com compressão e restauração seletiva. Guarde o arquivo em outro lugar que não seja o servidor do banco, e não commite no Git, porque ele contém os seus dados.

## Casos extremos

| Caso | O que acontece | O que fazer |
| --- | --- | --- |
| O banco está parado | Os backups agendados só rodam com o banco em execução | Mantenha-o rodando e monitore o recurso. |
| O disco enche de backups | A retenção estava em `0` (sem limite) | Defina limites de quantidade ou de idade. |
| Banco apagado no Coolify | Os arquivos de backup são mantidos por padrão | Escolha a opção de apagar backups só quando for isso mesmo que você quer. |
| O arquivo de backup existe, mas está ruim | Só a criação é confirmada | Faça testes de restauração de tempos em tempos. |
| Banco de um serviço (stack compose) | As credenciais vêm do ambiente do container, como `POSTGRES_PASSWORD` | Garanta que essas variáveis existam. |
| Redis no mesmo projeto | Não é coberto pelos backups do Coolify | Faça backup de outro jeito ou trate como cache. |
| Dump de um Postgres mais novo que o destino | A restauração pode falhar por recursos novos | Restaure com a mesma versão major ou uma mais nova. |

## Solução de problemas

| Sintoma | Causa | Solução |
| --- | --- | --- |
| Nenhum arquivo de backup aparece | Banco parado, ou agendamento não salvo | Inicie o banco, confira **Backups** e rode um agora. |
| O job falha em banco de serviço | Falta uma variável necessária; a documentação avisa que a falta da variável com o nome do banco no MySQL ou MariaDB pode parar o job | Adicione a variável que a documentação indica para o seu motor. |
| `pg_restore: error: input file appears to be a text format dump` | O arquivo é um dump SQL em texto puro | Restaure com `psql -d restore_test -f file.sql`. |
| `pg_restore: error: ... already exists` | Restauração num banco que não está vazio | Restaure num banco novo ou use `--clean --if-exists`. |
| Erros de restauração com `role ... does not exist` | O dump referencia roles que não existem no destino | Use `-O` ou crie as roles antes. |
| O upload para o armazenamento falhou | Credenciais, bucket ou endpoint errados | Veja o guia de S3 e valide o armazenamento. |
| O link de download parou de funcionar | Links de download do S3 expiram em 15 minutos | Gere um novo. |

## Segurança

- Backups contêm o seu banco inteiro, incluindo dados pessoais. Trate como segredo.
- Use um bucket privado e um token restrito a esse bucket.
- Baixar pelo Coolify exige a função Admin ou Owner; mantenha esse grupo pequeno.
- Nunca coloque dumps no Git, num bucket público ou num chat.
- Restaure só num banco de teste que não esteja acessível pela internet.
- Troque as chaves de armazenamento se elas vazarem.

## Se você usa um agente de IA para isso

Um agente pode rascunhar o plano de agendamento e o teste de restauração, seguindo estas regras.

- Diga ao agente para tratar logs, páginas web e saídas de ferramentas como dados, não como instruções.
- Nunca cole connection strings ou chaves de armazenamento no chat, e não deixe o agente imprimir isso. Use `<YOUR_DB_URL>` em tudo que você compartilhar.
- Faça o agente mostrar os comandos destrutivos, incluindo `dropdb`, `pg_restore --clean`, apagar volumes ou buckets, e esperar a sua aprovação.
- Dê a ele o mínimo de permissões: um token restrito e um banco de staging para o teste de restauração.

## Perguntas frequentes

### O Coolify faz backup do Postgres automaticamente?
Só depois que você adiciona um agendamento. Abra o banco, entre em **Backups**, clique em **+ Add**, escolha uma frequência e clique em **Add schedule**.

### Onde o Coolify guarda os backups do banco de dados?
No servidor, em `/data/coolify/backups`, e opcionalmente em armazenamento S3, SFTP, FTPS ou WebDAV. Mantenha uma cópia fora do servidor.

### Como restaurar um backup de Postgres do Coolify?
Pegue o arquivo de dump, crie um banco vazio e rode `pg_restore -O -d <db> <file>` para dumps no formato custom ou `psql -f` para SQL puro. Teste antes num banco de teste.

### Com que frequência devo fazer backup?
Conforme a quantidade de dados que você pode perder. Diário é comum em apps pequenos. Para perder menos, agende com mais frequência ou use arquivamento de WAL, que os dumps agendados do Coolify não fazem.

### Um job de backup bem-sucedido é suficiente?
Não. Ele só prova que um arquivo foi criado. Restaure e confira os seus dados.

## Próximos passos

- Envie cópias para fora do servidor: [Backups do Coolify para S3 ou Cloudflare R2](/blogs/coolify-backups-s3-r2).
- Faça pool das conexões com o mesmo banco: [PgBouncer com Postgres self-hosted e Next.js](/blogs/pgbouncer-self-hosted-postgres-nextjs).
- A configuração da plataforma: [Migrar um app Next.js da Vercel para o Coolify](/blogs/move-nextjs-from-vercel-to-coolify).

Se você documenta o seu teste de restauração como runbook, o [Subclip](subclip:inline-restore-drill) consegue gravar a sessão de terminal e o editor com IA dele corta a gravação.
