---
title: "Como resolver o JavaScript heap out of memory do Next.js no Coolify (e manter o site no ar)"
seoTitle: Como resolver heap out of memory do Next.js no Coolify
description: Um vazamento de memória fez meu Next.js no Coolify servir 503 sem reiniciar. Como li o crash, por que o Docker não reiniciou nada e o cron watchdog que criei.
category: Deploy
publishedAt: 2026-12-04T08:50:00+05:30
updatedAt: 2026-12-04T17:34:00+05:30
order: 148
readTime: 12 min
primaryKeyword: nextjs javascript heap out of memory
keywords: [nextjs javascript heap out of memory, ineffective mark-compacts near heap limit, vazamento de memória node docker, coolify container unhealthy reiniciar, docker reiniciar container unhealthy, heapsnapshot-near-heap-limit, max-old-space-size nextjs, coolify 503 site not available]
related: [nextjs-dynamic-routes-503-scraper-coolify, coolify-healthcheck-nextjs-docker-railpack, nextjs-logs-in-coolify, new-relic-vs-sentry-nextjs-coolify]
subclipBlurb: O Subclip é um editor de vídeo para desktop cujo site roda em Next.js e Coolify, e esse vazamento de memória atingiu o app web dele.
rankizzBlurb: O Rankizz acompanha se suas páginas ranqueiam no Google e são citadas pela busca com IA, então alguns minutos de 503 não passam batidos no seu tráfego.
---

Meu app Next.js no Coolify caiu às 2h da manhã UTC com a página 503 "Site not available" do Traefik. No dia anterior, o mesmo sintoma tinha outra causa: um scraper batendo em páginas sem cache ([a história está aqui](/blogs/nextjs-dynamic-routes-503-scraper-coolify)). Dessa vez o tráfego estava normal. O processo do Node é que estava vazando memória. Quando o heap chegou perto do limite, o garbage collector passou a rodar sem parar, cada requisição levava de 10 a 30 segundos e o healthcheck estourou o tempo.

O pior: nada reiniciou o app. O Docker só reinicia um container quando o processo termina, e um processo travado no garbage collection não terminou. Ele só não consegue responder.

Neste post eu mostro como li o crash nos logs, por que o container continuou quebrado, o cron watchdog que agora mantém o site no ar e como estou atrás do vazamento em si.

![Diagrama: o container começa com cerca de 950 MB, a memória cresce uns 2 GB por hora, o heap do V8 chega perto do limite de 2,2 GB e o garbage collection roda sem parar a 155% de CPU, com requisições de 10 a 30 segundos. Se a memória fica logo abaixo do limite, o /api/health estoura o tempo 3 vezes, o Coolify marca o container como unhealthy e o Traefik serve a página 503 enquanto o processo continua vivo, então nada o reinicia. Se passa do limite, o V8 encerra com "JavaScript heap out of memory" e o Docker reinicia. A solução: um cron watchdog a cada 5 minutos reinicia o container quando ele está unhealthy ou acima de 3 GB.](https://cdn.prosamik.com/blogs/nextjs-heap-out-of-memory-coolify-watchdog/heap-leak-outage-chain-20261204.svg)

## Resposta rápida

1. Procure `heap out of memory` nos logs do container. Se aparecer, quem ficou sem heap foi o processo do Node, não o servidor.
2. Confira o tráfego no access log do proxy. Se as requisições por minuto estavam normais, é vazamento, não uma enxurrada.
3. O Docker não reinicia um container só por ele estar `unhealthy`. Crie um cron no host que reinicie quando ele estiver unhealthy ou acima de um limite de memória.
4. Deixe o cron seguro: ele não deve agir durante deploys, durante rolling deploys nem nos primeiros 10 minutos depois de uma inicialização.
5. Ache o vazamento com um heap snapshot: inicie o Node com `--heapsnapshot-near-heap-limit=1` e compare os snapshots no Chrome DevTools.

## Onde rodei isso

| Item | Valor |
| --- | --- |
| App | O site de marketing e o app web do Subclip, um editor de vídeo para desktop |
| Framework | Next.js 16.3, App Router, standalone output, build com Dockerfile |
| Runtime | Node.js 24, agente do New Relic 14.3.4 pré-carregado com `node -r` |
| Host | Coolify, proxy Traefik, um container do app |
| Servidor | VPS com 2 vCPU e 8 GB de RAM |
| Healthcheck | `/api/health`, a cada 30 s, timeout de 10 s, 3 tentativas |
| Data | Dezembro de 2026 |

## Como foi a queda

Os visitantes viram a página 503 pura por uns seis minutos. No servidor:

- O container estava `unhealthy`.
- Ele usava 155% de CPU (quase os dois núcleos) e 3,6 GB de memória.
- O `/api/health`, uma rota que devolve alguns bytes, levava mais de 10 segundos.
- O `docker inspect` mostrava `RestartCount: 1` e `OOMKilled: false`.

Um reinício significava que algo já tinha quebrado mais cedo naquela noite. `OOMKilled: false` significava que não foi o kernel do Linux que matou o processo.

## O que significa "JavaScript heap out of memory"

Todo objeto que o seu JavaScript cria (strings, arrays, JSON vindo do banco, HTML renderizado, entradas de cache) mora numa área de memória chamada **heap**. O Node roda JavaScript sobre o V8, o mesmo motor do Chrome, e o V8 cuida desse heap para você. Você nunca libera memória na mão. Quem faz isso é o **garbage collector** (GC), que de tempos em tempos acha os objetos para os quais nada mais aponta e os libera.

O V8 divide o heap em duas partes:

| Parte | O que mora lá | Como é limpa |
| --- | --- | --- |
| Young generation | Objetos novos e de vida curta, como os dados de uma requisição | **Scavenge**: pequeno, rápido, roda o tempo todo |
| Old generation | Objetos que sobreviveram a alguns scavenges, como caches, módulos e conexões de longa duração | **Mark-Compact**: percorre todos os objetos vivos, é lento e pausa o JavaScript |

A maior parte da memória é liberada pelo Scavenge, que é barato: a requisição termina, seus objetos ficam inalcançáveis e somem. A memória só vira problema quando os objetos são **promovidos** para a old generation e nunca morrem.

A old generation tem um limite de tamanho. Conforme o heap chega perto dele, o V8 roda o Mark-Compact cada vez mais vezes para abrir espaço. Cada passada libera menos, porque os objetos continuam em uso. Essa é a fase lenta:

- **O JavaScript para enquanto o GC trabalha.** O Node roda seu código em uma única thread, então enquanto o GC roda nenhuma requisição é atendida. Nem um healthcheck.
- **A CPU passa de 100%.** O V8 faz parte do GC em threads auxiliares, então um único processo do Node pode usar mais de um núcleo. O meu mostrava 155% num servidor de 2 núcleos.
- **Requisições que levavam 50 ms passam a levar de 10 a 30 segundos,** porque esperam atrás das pausas do GC.

No fim, uma alocação pede memória, nem um Mark-Compact completo consegue liberar o bastante e o V8 derruba o processo com `FATAL ERROR: ... JavaScript heap out of memory`. Não dá para capturar esse erro no código. O processo some.

Então "heap out of memory" não quer dizer que o servidor ficou sem RAM. Quer dizer que **o heap do JavaScript bateu no limite do V8**, e isso costuma acontecer por um destes dois motivos:

| Causa | O que acontece | Como aparece |
| --- | --- | --- |
| **Vazamento** | Algo mantém referências a objetos que não precisa mais: um cache que só cresce, event listeners adicionados a cada requisição, timers ou closures que seguram dados da requisição | A memória sobe de forma constante e o crash vem depois de um tempo parecido a cada execução |
| **Pico** | Uma requisição carrega uma quantidade enorme de uma vez, como uma tabela inteira ou um arquivo grande lido para a memória | A memória salta de repente, quase sempre logo depois de uma requisição específica |

O meu era do primeiro tipo.

## Lendo o crash nos logs

Os logs do container tinham a resposta do crash anterior:

```bash
docker logs --since 6h <container> 2>&1 | grep -B2 -A12 "heap out of memory"
```

```text
<--- Last few GCs --->
2798096 ms: Scavenge 2008.0 (2034.7) -> 1994.6 (2036.3) MB, 11.95 / 0.00 ms  (average mu = 0.350, current mu = 0.269) allocation failure;
2800390 ms: Mark-Compact (reduce) 2015.0 (2042.0) -> 1978.2 (1998.5) MB, ...
FATAL ERROR: Ineffective mark-compacts near heap limit Allocation failed - JavaScript heap out of memory
----- Native stack trace -----
 1: 0x757658 node::OOMErrorHandler(char const*, v8::OOMDetails const&) [next-server (v16.3.4)]
```

Como ler uma linha de GC: `2015.0 (2042.0) -> 1978.2 (1998.5) MB` é o heap em uso (e o heap reservado) antes e depois daquela coleta. `mu` é a **mutator utilization**: a fatia do tempo em que o seu JavaScript conseguiu rodar em vez do GC. `current mu = 0.269` quer dizer que o GC ocupava cerca de 73% do tempo logo antes do crash.

Quatro coisas aí dentro:

- **"Ineffective mark-compacts near heap limit"** quer dizer que o garbage collector fez uma coleta completa e liberou quase nada: 2015 MB viraram 1978 MB, com um limite de uns 2,2 GB. A memória ainda está referenciada por alguma coisa, então não dá para liberar. É assim que um vazamento aparece.
- **Nem o Scavenge dava conta.** "allocation failure" ali quer dizer que um objeto novo não coube, então o V8 precisou coletar primeiro. Com quase tudo ainda em uso, pouca coisa foi liberada.
- **O crash veio aos 2.800.390 ms, uns 47 minutos depois de o processo iniciar.** É o número no começo de cada linha de GC. Um processo que morre num ritmo desses está vazando de forma constante, não reagindo a uma requisição ruim.
- **É o V8 desistindo, não o kernel.** O V8 tem o próprio limite de heap e aborta o processo quando chega nele. Por isso o `OOMKilled` era false: o container não tinha limite de memória e o servidor ainda tinha RAM livre.

Você pode conferir o limite do heap dentro do container:

```bash
docker exec <container> node -e 'console.log(require("v8").getHeapStatistics().heap_size_limit / 1048576)'
```

No meu servidor de 8 GB, saiu `2240`, ou seja, uns 2,2 GB. O Node escolhe o padrão pela memória da máquina, e você pode mudar com `--max-old-space-size`. A memória total do container (3,6 GB) era maior que o heap porque buffers, código nativo e o próprio código ficam fora do heap.

## Descartando um pico de tráfego

No dia anterior, um scraper tinha causado o mesmo 503, então olhei o tráfego primeiro. O access log JSON do Traefik no host tem uma linha por requisição. Requisições por minuto do app antes da queda:

```bash
zcat -f /data/coolify/proxy/access.log* \
  | jq -r 'select(.RequestHost=="example.com") | .time[0:16]' \
  | sort | uniq -c | tail -30
```

Ficou entre 50 e 100 requisições por minuto, o nível de sempre. O que mudou foi o tempo de cada requisição. Some o `Duration` por minuto (está em nanossegundos) e o salto salta aos olhos:

```bash
zcat -f /data/coolify/proxy/access.log* \
  | jq -r 'select(.RequestHost=="example.com") | "\(.time[0:16]) \(.Duration/1e9)"' \
  | awk '{s[$1]+=$2} END {for (m in s) printf "%s %.0f s\n", m, s[m]}' | sort | tail -30
```

O mesmo número de requisições, dez vezes mais tempo no total. O app ficou lento sozinho. Numa enxurrada, os dois números sobem juntos.

## Por que o container nunca reiniciou

Isso pode terminar de duas formas, e só uma se resolve sozinha:

| O que acontece | Resultado |
| --- | --- |
| O heap passa do limite | O V8 aborta, o processo termina e o Docker reinicia o container. Uma queda curta. |
| O heap fica logo abaixo do limite | O garbage collection roda sem parar. O processo está vivo, então o Docker não faz nada. O healthcheck falha, o Traefik tira o container do roteamento e o 503 dura até alguém reiniciar na mão. |

Foi a segunda que pegou meu app às 2h da manhã. O Docker puro nunca reinicia um container por ele estar `unhealthy`. O healthcheck só muda o status, e o Traefik usa esse status para parar de mandar tráfego para ele. Com um único container, não sobra para onde rotear.

## O cron watchdog

Reiniciar o container libera a memória. Não dá para limpá-la de fora, porque ela pertence ao processo do Node.

A solução simples seria reiniciar a cada hora. Não fiz isso: com um único container, cada reinício significa uns 20 segundos de 503, mesmo quando a memória está ótima. Em vez disso, um script roda a cada 5 minutos e só reinicia quando algo está errado.

![Diagrama: a cada 5 minutos o cron roda o watchdog. Se um deploy do Coolify está em andamento (existe um container coolify-helper), ele não faz nada. Se não há exatamente um container do app, é um rolling deploy, então não faz nada. Se o container está no ar há menos de 10 minutos, não faz nada. Se está unhealthy ou acima de 3 GB de memória, faz docker restart no container e registra o motivo; caso contrário, não faz nada.](https://cdn.prosamik.com/blogs/nextjs-heap-out-of-memory-coolify-watchdog/watchdog-decision-flow-20261204.svg)

Salve no host como `~/bin/app-watchdog.sh`:

```bash
#!/usr/bin/env bash
set -u
APP_PREFIX="your-coolify-app-uuid"   # container names start with it
MEM_LIMIT_MB="${MEM_LIMIT_MB:-3072}"
MIN_UPTIME_S=600
LOG="$HOME/app-watchdog.log"
log() { echo "$(date -u +%FT%TZ) $*" >> "$LOG"; }

# A deploy is running: leave the containers alone.
docker ps --format '{{.Names}}' | grep -q '^coolify-helper' && exit 0

# Exactly one app container, or it's a rolling deploy.
names=$(docker ps --format '{{.Names}}' | grep "^${APP_PREFIX}")
[ "$(echo "$names" | grep -c .)" -eq 1 ] || exit 0
c="$names"

# Give a fresh container time to boot and pass its healthcheck.
started=$(docker inspect -f '{{.State.StartedAt}}' "$c")
age=$(( $(date +%s) - $(date -d "$started" +%s) ))
[ "$age" -ge "$MIN_UPTIME_S" ] || exit 0

health=$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{end}}' "$c")
mem_mb=$(docker stats --no-stream --format '{{.MemUsage}}' "$c" | awk '{print $1}' \
  | sed 's/B$//' | numfmt --from=iec-i --to-unit=1048576 2>/dev/null | cut -d. -f1)
mem_mb=${mem_mb:-0}

reason=""
[ "$health" = "unhealthy" ] && reason="unhealthy"
[ "$mem_mb" -gt "$MEM_LIMIT_MB" ] && reason="${reason:+$reason, }memory ${mem_mb} MB > ${MEM_LIMIT_MB} MB"

if [ -n "$reason" ]; then
  log "restart $c (up ${age}s): $reason"
  docker restart "$c" >/dev/null 2>&1 && log "restarted $c" || log "restart FAILED for $c"
fi
```

Depois dê permissão de execução e coloque no crontab de um usuário que consiga rodar `docker`:

```bash
chmod +x ~/bin/app-watchdog.sh
(crontab -l 2>/dev/null; echo '*/5 * * * * $HOME/bin/app-watchdog.sh') | crontab -
```

Por que cada verificação está ali:

- **O UUID do app no Coolify, não o nome completo do container.** O Coolify adiciona ao nome um timestamp do deploy, então o nome muda a cada deploy. O prefixo do UUID não muda.
- **Pula enquanto o `coolify-helper` estiver rodando.** Esse container existe durante builds e deploys. Reiniciar o app no meio de um deploy pode deixar o Coolify confuso sobre qual é o container atual.
- **Pula se houver dois containers do app.** Num rolling deploy, o container antigo e o novo rodam lado a lado, e o novo muitas vezes ainda está subindo.
- **Pula nos primeiros 10 minutos.** O Next.js gasta mais CPU e memória enquanto esquenta, e o healthcheck tem um start period.
- **`sed 's/B$//'` antes do `numfmt`.** O `docker stats` imprime `849.2MiB`, e o `numfmt` só entende `849.2Mi`.
- **Limite de 3 GB.** O limite do heap é de uns 2,2 GB, e o container usa cerca de 1 GB a mais que o heap. Acima de 3 GB, já está perto da fase lenta. Ajuste conforme o que você vê no seu servidor.

Ele disparou de verdade na primeira hora:

```text
2026-12-04T03:05:03Z restart <container> (up 3658s): memory 3139 MB > 3072 MB
2026-12-04T03:05:14Z restarted <container>
```

O app tinha ido de uns 950 MB para 3,1 GB em uma hora. O `docker restart` levou 11 segundos, e o site voltou uns 20 segundos depois. Sem o watchdog, teria sido outro 503 até alguém perceber.

## Outras formas de manter no ar

| Opção | O que faz | Por que não parei nela |
| --- | --- | --- |
| Baixar o `--max-old-space-size` | O V8 cai mais cedo e o Docker reinicia | A fase lenta antes do crash continua acontecendo, só que antes |
| Limite de memória do container no Coolify | O kernel mata o container no limite e o Docker reinicia | Igual: só age depois da fase lenta. E um limite baixo demais mata o app durante builds de páginas grandes |
| Duas réplicas | Dá para reiniciar um container enquanto o outro serve o tráfego | O Coolify roda um container por app em um único servidor, fora os rolling deploys |
| Reiniciar a cada hora | Libera memória num horário fixo | Uns 20 segundos de 503 a cada hora, mesmo quando a memória está ótima |

O watchdog mais um limite de heap bastam para manter o site no ar. Eles não corrigem o vazamento.

## Defina limites de memória antes do próximo incidente

Um vazamento não é o único jeito de um app Next.js engolir um servidor pequeno. Builds e renderização sob demanda também fazem isso, e dá para limitar os dois com antecedência:

1. **Limite os workers do build** com `experimental: { cpus: 2 }` no `next.config.ts`. Cada worker de geração estática pode segurar cerca de 1 GB, e o Coolify faz o build no mesmo servidor em que o app roda.
2. **Limite o heap** com `NODE_OPTIONS=--max-old-space-size=<MB>` como variável só de runtime. No Coolify, desmarque "Available at Buildtime"; senão o `next build` roda com o mesmo heap pequeno e falha.
3. **Defina um limite de memória no container** uns 400 MB acima do limite do heap, para o kernel reiniciar o app antes que ele sufoque o banco de dados.
4. **Pré-renderize o que puder**, incluindo as rotas `opengraph-image`, e faça cache das leituras do banco com `unstable_cache`.

Medi cada um desses itens em um build de 4.800 páginas, com os números de antes e depois, em [como definir limites de memória para um app Next.js em uma VPS](/blogs/nextjs-memory-limits-vps-coolify).

## Achando o vazamento

Reiniciar a cada hora não é correção. Para achar o que está segurando a memória, você precisa de um heap snapshot: um arquivo que lista cada objeto do heap e o que o mantém vivo.

**Gere um snapshot automaticamente.** Adicione isto às variáveis de ambiente do app no Coolify e faça o deploy de novo:

```bash
NODE_OPTIONS=--heapsnapshot-near-heap-limit=1
```

Quando o heap chega perto do limite, o Node grava um arquivo `.heapsnapshot` no diretório de trabalho do processo. Um `docker restart` mantém os arquivos do container, então dá para copiar depois. Um redeploy troca o container, então copie o arquivo antes de fazer deploy de novo:

```bash
docker exec <container> sh -c 'ls -la /app/*.heapsnapshot'
docker cp <container>:/app/<file name from ls>.heapsnapshot .
```

O nome do arquivo tem a data, a hora e o ID do processo, algo como `Heap.20261204.030412.1.0.001.heapsnapshot`. `/app` é o diretório de trabalho no Dockerfile standalone padrão do Next.js.

Gravar o snapshot exige quase tanta memória livre quanto o próprio heap e pausa o app por um tempo. Deixe o limite do watchdog alto o bastante para o snapshot ser gravado antes do reinício.

**Ou tire dois snapshots na mão.** Adicione `--heapsnapshot-signal=SIGUSR2` ao `NODE_OPTIONS` e envie o sinal quando a memória estiver em uns 1,2 GB e de novo perto de 2 GB. Na imagem padrão do Next.js, o Node roda como processo 1 do container, então o Docker pode enviar o sinal direto:

```bash
docker kill --signal=SIGUSR2 <container>
```

**Compare os dois.** Abra o Chrome DevTools, vá na aba Memory e carregue os dois arquivos. Escolha a visão "Comparison" e ordene por "Size Delta". O que cresceu entre os dois snapshots é o vazamento. Clique num objeto e leia o painel "Retainers": ele mostra a cadeia de referências que o mantém vivo, que normalmente termina numa variável no nível do módulo.

### Meu principal suspeito: o agente de APM

Os logs tinham mais uma pista. Nos minutos antes do crash, o agente do New Relic (versão 14.3.4, carregado com `node -r`) escreveu o mesmo aviso centenas de vezes:

```text
{"name":"newrelic","level":40,"msg":"Cannot execute the operation on ended Span {traceId: ...
```

Contando por hora desde que o container iniciou:

```bash
docker logs --since 12h <container> 2>&1 | grep 'ended Span' | cut -c80-92 | sort | uniq -c
```

Foram 1.112 em umas quatro horas, e o número subia e descia com o tráfego. O Next.js 16 cria seus próprios spans do OpenTelemetry, e meu agente está configurado para lê-los (`opentelemetry: { enabled: true }` no `newrelic.js`). Um aviso sobre mexer num span que já terminou sugere que o agente ainda guarda dados de requisições encerradas. É o tipo de coisa que vaza.

Ainda não está provado. O teste é barato: coloque `NEW_RELIC_ENABLED=false` por algumas horas e veja se a memória continua subindo uns 2 GB por hora. Comparei o agente com o Sentry em [New Relic vs Sentry para Next.js no Coolify](/blogs/new-relic-vs-sentry-nextjs-coolify).

### Por que só apareceu agora

O agente rodava havia meses. Meu palpite: eu faço push na branch main o tempo todo, e cada push redeploya o app e sobe um container novo. Um container que nunca vive mais de uma hora nunca chega perto do limite do heap. A noite do incidente foi o primeiro período longo sem deploy, então o vazamento teve tempo de encher o heap.

### Outras causas comuns

- **Caches em `Map` ou arrays no nível do módulo, sem limite de tamanho.** O vazamento clássico do Node: um cache que só cresce.
- **Rotas que colocam arquivos inteiros em buffer.** Uma rota de download que lê um vídeo para a memória com `arrayBuffer()` o segura até a requisição acabar. Isso é um pico, não um vazamento, mas uma requisição que nunca termina transforma em um.

Vou atualizar este post quando o teste e o snapshot confirmarem a causa.

## Solução de problemas

| Sintoma | Causa provável | O que verificar |
| --- | --- | --- |
| Página 503, container `unhealthy`, 0 reinícios, CPU alta | O app está ocupado demais para responder: um vazamento na fase lenta, ou requisições demais sem cache | `docker stats`, depois o tráfego no access log |
| `RestartCount` subiu, `OOMKilled: false` | O V8 bateu no próprio limite de heap e abortou | `docker logs` procurando `heap out of memory` |
| `RestartCount` subiu, `OOMKilled: true` | O container bateu no limite de memória e o kernel o matou | Os limites de recursos do app no Coolify |
| O watchdog nunca reinicia nada | `APP_PREFIX` errado, ou o usuário do cron não consegue rodar `docker` | Rode o script na mão com `bash -x` |
| `numfmt: invalid suffix in input` | O `docker stats` imprime `MiB`, o `numfmt` espera `Mi` | Tire o `B` do final antes do `numfmt` |
| O watchdog reinicia durante um deploy | A checagem de deploy não combina com a sua configuração | `docker ps` durante um deploy e procure o container helper |

## Perguntas frequentes

### O que significa "Ineffective mark-compacts near heap limit"?
O V8 rodou uma coleta completa perto do limite de heap e liberou quase nada, então aborta o processo. Algo no seu código ainda segura referências a essa memória: um vazamento, ou uma única requisição que carrega dados demais.

### O Docker reinicia um container unhealthy?
Não. No Docker puro e no Docker Compose, um healthcheck que falha só muda o status para `unhealthy`. A política de reinício só age quando o processo termina. Um proxy como o Traefik usa o status para parar de rotear tráfego para o container. Você precisa de outra coisa, como um cron, para reiniciá-lo.

### Devo simplesmente aumentar o --max-old-space-size?
Só se o app precisar de mais memória para o trabalho normal. Com um vazamento, um heap maior só adia o crash, e a fase lenta antes dele fica mais longa, porque cada garbage collection tem mais memória para percorrer.

### Por que a memória do container é maior que o limite do heap do Node?
O heap guarda só objetos JavaScript. Buffers, módulos nativos, código compilado e pilhas de threads ficam fora dele. Num servidor Next.js, o total costuma ficar uns 1 GB acima do heap.

### É seguro reiniciar um container do Coolify pelo cron?
Sim, se o job pular deploys e rolling deploys e deixar os containers novos em paz. O `docker restart` mantém o mesmo container, então o Coolify continua sabendo dele. Conte com alguns segundos de 503 enquanto o app sobe.

## Próximos passos

- Limite a memória do build e do runtime antes do próximo incidente: [Como definir limites de memória para um app Next.js em uma VPS](/blogs/nextjs-memory-limits-vps-coolify).
- Confira se o seu healthcheck é leve e está bem configurado: [Healthchecks para Next.js no Coolify](/blogs/coolify-healthcheck-nextjs-docker-railpack).
- Leia os logs do seu app pelo Coolify: [Logs do Next.js no Coolify](/blogs/nextjs-logs-in-coolify).
- Descarte a outra causa do mesmo 503: [Como um scraper derrubou meu app Next.js no Coolify](/blogs/nextjs-dynamic-routes-503-scraper-coolify).

Quando o site voltar ao ar, o [Rankizz](rankizz:inline-guide-tracking) mostra se a queda custou posições no Google ou citações na busca com IA.
