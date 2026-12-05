---
title: "Como buildar imagens Docker do Next.js no Mac com Colima (sem Docker Desktop)"
seoTitle: "Como usar Colima Docker no Mac para imagens Next.js"
description: Como tirei os builds do Next.js do meu VPS com Coolify, passei para um Linux e depois para o Mac com Docker Desktop e Colima, com todos os erros e tempos.
category: Deploy
publishedAt: 2026-12-05T04:30:00+05:30
updatedAt: 2026-12-05T04:30:00+05:30
order: 150
readTime: 15 min
primaryKeyword: colima docker
keywords: [colima docker, alternativa ao docker desktop, colima vs docker desktop, ghcr, github container registry, nextjs docker, docker build platform linux/amd64, docker rosetta, lima vm, orbstack vs docker desktop]
related: [nextjs-memory-limits-vps-coolify, nextjs-heap-out-of-memory-coolify-watchdog, coolify-healthcheck-nextjs-docker-railpack, debug-failed-coolify-deploy-builds-locally]
subclipBlurb: O Subclip é um editor de vídeo para desktop cujo site roda em Next.js e Coolify no mesmo VPS que esses builds costumavam sobrecarregar.
rankizzBlurb: O Rankizz acompanha se suas páginas ranqueiam no Google e são citadas pela busca com IA, então um deploy que derruba seu site aparece nos seus números.
---

Hoje eu faço o build das minhas imagens Docker do Next.js no Mac com o **Colima Docker**, uma alternativa gratuita ao Docker Desktop que roda pela linha de comando, envio as imagens para o GitHub Container Registry (GHCR) e deixo o Coolify apenas baixar e rodar. Meu VPS nunca mais executa `next build`. Cheguei aqui em três etapas: um notebook velho com Linux em casa, depois o Docker Desktop no Mac, depois o Colima. Este post conta a história toda, com números, prós e contras e cada erro que cometi no caminho.

Por que se dar ao trabalho? O Coolify faz o build do seu app no mesmo servidor onde ele roda. Meu servidor tem 2 vCPUs e 8 GB de RAM e hospeda mais de um app. Um build do Next.js ali usava cerca de 3,3 GB de RAM e quase toda a CPU por mais de 20 minutos, e enquanto isso outro app do mesmo servidor ficava sem memória e devolvia 503. A solução é simples de dizer: faça o build em outro lugar e entregue ao servidor uma imagem pronta.

![Diagrama de antes e depois. Antes: um git push faz o Coolify rodar next build no VPS de produção, o que usa cerca de 3,3 GB de RAM por mais de 20 minutos; outro app no mesmo VPS fica sem recursos e o health check dele falha com 503. Depois: npm run deploy no Mac faz o build de uma imagem linux/amd64 no próprio Mac com Colima, ou em um Linux em casa, envia para um registry GHCR privado com uma tag do commit e latest e chama a API do Coolify; o VPS baixa a imagem e troca o container só quando o novo está saudável, sem build no VPS.](https://cdn.prosamik.com/blogs/colima-docker-mac-build-nextjs-images/build-before-after-20261205.svg)

## Resposta rápida

1. Escreva um Dockerfile multi-stage para o seu app Next.js e faça o build com `docker build --platform linux/amd64`, porque a maioria dos VPSes é x86_64.
2. Em um Mac com Apple Silicon, instale o Colima e inicie com Rosetta: `colima start --vm-type vz --vz-rosetta --cpu 8 --memory 16`. Ele roda o mesmo engine do Docker Desktop, sem app e sem ícone na barra de menus.
3. Envie a imagem para um registry. O GHCR é gratuito e pode ser privado; faça o login no servidor com um token que tenha só `read:packages`.
4. No Coolify, use o build pack **Docker Image**, desligue o deploy no push e dispare os deploys pela API (`POST /api/v1/deploy`).
5. Limite os workers do build do Next.js (`experimental.cpus`) ao que a memória da VM do Docker aguenta, ou o build morre com "cannot allocate memory".

## Com o que estou trabalhando

- **Produção:** um VPS com 2 vCPUs e 8 GB de RAM, x86_64, rodando Coolify com alguns apps Next.js.
- **O app deste post:** este site, um app Next.js que pré-renderiza cerca de 4.800 páginas no build (posts do blog em 10 idiomas).
- **Máquina de build 1:** um MacBook Air Intel velho em casa com Ubuntu: x86_64, 4 núcleos, 7,3 GB de RAM.
- **Máquina de build 2:** meu Mac do dia a dia, Apple Silicon (arm64), 24 GB de RAM.

Se os seus números forem outros, os passos são os mesmos. A seção de memória do [meu post sobre limites de memória do Next.js](/blogs/nextjs-memory-limits-vps-coolify) explica por que um build precisa de muito mais RAM do que o app rodando.

## Passo 1: build em um Linux em casa

A máquina mais fácil para fazer o build é a que tem a mesma arquitetura de CPU do servidor. O notebook velho é x86_64 como o meu VPS, então uma imagem construída nele roda no servidor do jeito que está.

O script de deploy no meu Mac faz isto:

1. Envia a árvore de trabalho para a máquina por SSH (`git ls-files` encadeado com `tar`), então `node_modules`, `.next` e arquivos `.env` ficam para trás.
2. Envia o arquivo de env de build separadamente e o monta como um secret do BuildKit, para que ele nunca vá parar em uma camada da imagem.
3. Roda `docker build`, envia duas tags (o commit e `latest`) e chama a API do Coolify.

O Dockerfile é um setup multi-stage normal de Next.js com Docker. A parte que importa é o estágio de build:

```dockerfile
FROM node:22-bookworm-slim AS build
WORKDIR /app
ARG NEXT_BUILD_CPUS=2
ENV NEXT_BUILD_CPUS=$NEXT_BUILD_CPUS
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Server-side env for the build only: mounted, never copied into a layer.
RUN --mount=type=secret,id=buildenv,target=/app/.env.production,required=false \
    npm run build && npm prune --omit=dev --no-audit --no-fund
```

E o comando de build:

```bash
docker build --secret id=buildenv,src=.env.build \
  --build-arg NEXT_BUILD_CPUS=3 \
  -t ghcr.io/<you>/<app>:<commit> -t ghcr.io/<you>/<app>:latest .
```

`NEXT_BUILD_CPUS` alimenta `experimental.cpus` no `next.config.ts`, que define quantos workers pré-renderizam páginas. Cada um guarda a sua própria cópia do app na memória, então esse é o número que decide se o build cabe:

```ts
experimental: {
  cpus: Number(process.env.NEXT_BUILD_CPUS) || 2,
},
```

Resultado: cerca de **25 minutos** por build (17,5 deles pré-renderizando páginas com 3 workers), mais uns 4 minutos para enviar a imagem de casa. Lento, mas o VPS ficou tranquilo, e esse era o objetivo.

O problema: o notebook precisa estar ligado e acessível. Meu script tenta primeiro pela rede local e depois por um Cloudflare Tunnel, porque o hostname `.local` só resolve por mDNS, que não passava entre a minha rede cabeada e o Wi-Fi. Isso me empurrou para olhar a máquina mais rápida que estava na minha mesa.

## Passo 2: o problema do Mac, ARM vs x86

Meu Mac é Apple Silicon, ou seja, arm64. Meu VPS é x86_64. Disso saem dois problemas separados:

1. **O macOS não roda containers Linux de jeito nenhum.** Containers compartilham o kernel do host, e o macOS não tem kernel Linux. Toda ferramenta Docker no Mac roda uma pequena máquina virtual Linux e executa os containers dentro dela.
2. **Essa VM também é arm64.** Um `docker build` simples no Mac gera uma imagem arm64. Rode isso em um servidor x86 e ela falha com `exec format error`. Você precisa pedir a arquitetura do servidor com `docker build --platform linux/amd64`.

Então a VM precisa executar código x86_64. Existem duas formas:

- **Emulação com QEMU** traduz cada instrução por software. Funciona em qualquer lugar, mas é muitas vezes mais lenta, e um build grande de Next.js pode levar horas ou ficar sem memória.
- **Rosetta**, o tradutor de x86 da Apple, pode rodar dentro de uma VM Linux pelo Virtualization.framework da Apple. É bem mais rápido. Tanto o Docker Desktop quanto o Colima conseguem usá-lo.

![Diagrama das camadas em um Mac com Apple Silicon: o macOS em arm64 não tem kernel Linux, então não há containers nativos. O Virtualization.framework da Apple roda uma VM Linux arm64 com o engine do Docker, vinda do Colima (por meio do Lima) ou do Docker Desktop. O Rosetta dentro da VM traduz rapidamente instruções x86_64 para ARM, então docker build --platform linux/amd64 executa node, npm e next build como código x86_64. O resultado é uma imagem linux/amd64 que roda do jeito que está em um VPS x86_64; uma imagem arm64 falharia ali com exec format error. Sem Rosetta, a emulação com QEMU funciona, mas é muitas vezes mais lenta.](https://cdn.prosamik.com/blogs/colima-docker-mac-build-nextjs-images/mac-virtualization-layers-20261205.svg)

## Passo 3: Docker Desktop

O Docker Desktop foi a primeira tentativa óbvia: `brew install --cask docker-desktop`, abrir, fazer o build. O Rosetta vem ligado por padrão no Apple Silicon.

Funcionou, mas duas coisas deram errado antes:

1. **O build morreu na página 625 de 4.803** com `failed to receive status: rpc error: code = Unavailable desc = error reading from server: EOF`. Essa mensagem não diz nada sobre memória, mas era isso: a VM tinha só 3,8 GB (configuração antiga de uma instalação anterior), os workers do Next.js encheram tudo e o engine do Docker dentro da VM foi encerrado. Depois que subi a memória para 15 GB em Settings > Resources, o mesmo build passou.
2. **Não consegui automatizar as configurações.** O Docker Desktop guarda tudo em um arquivo dentro de `~/Library/Group Containers/`, que o macOS protege. Pelo terminal, ler esse arquivo falha com `Operation not permitted`. Memória, Rosetta e "iniciar no login" são cliques no app.

Com 15 GB e 3 workers, a pré-renderização levou **9,6 minutos** e o build inteiro cerca de **11 minutos**, mais que o dobro de velocidade do notebook, mesmo com cada instrução passando pelo Rosetta.

O que não gostei: o ícone da baleia fica na barra de menus o tempo todo em que o Docker Desktop está rodando, e ele quer iniciar no login. Eu só preciso do Docker por alguns minutos a cada deploy. Existem `docker desktop start` e `docker desktop stop`, então o script poderia ligar e desligar, mas ainda é um app de desktop completo para um trabalho em segundo plano.

## Passo 4: Colima, a alternativa ao Docker Desktop que ficou

O [Colima](https://github.com/abiosoft/colima) é uma ferramenta de linha de comando gratuita e open source que roda uma VM Linux com o engine do Docker, construída sobre o [Lima](https://lima-vm.io/) (máquinas virtuais Linux para macOS). Não há app, janela nem ícone na barra de menus. Você usa o mesmo comando `docker`, o mesmo Dockerfile e o mesmo login no registry, e as imagens saem idênticas, porque o engine por dentro é o mesmo do Docker Desktop e do seu servidor Linux.

O que você não ganha: o painel do Docker Desktop, as extensões, o Docker Scout e o botão do Kubernetes. Um script de build não precisa de nada disso.

Instalação:

```bash
brew install colima docker docker-buildx docker-credential-helper
colima start --vm-type vz --vz-rosetta --arch aarch64 --cpu 8 --memory 16 --disk 60
docker run --rm --platform linux/amd64 alpine uname -m   # prints x86_64
colima stop
```

`--vm-type vz` usa o Virtualization.framework da Apple, `--vz-rosetta` liga o Rosetta para imagens x86, e as configurações são só flags, então um script consegue defini-las. O primeiro `colima start` cria a VM; os próximos reaproveitam a mesma.

No meu script de deploy, o build no Mac inicia a VM, faz o build e desliga de novo, mesmo quando o build falha:

```bash
start_vm() {
  docker info >/dev/null 2>&1 && return    # already running: leave it alone
  colima start --vm-type vz --vz-rosetta --arch aarch64 --cpu 8 --memory 16 --disk 60
  STARTED_VM=1
}
stop_vm() { [ "${STARTED_VM:-}" = 1 ] && colima stop; }
trap stop_vm EXIT
```

### Tempos de build com o Colima

| Setup | Workers | Pré-renderização | Build inteiro |
| --- | --- | --- | --- |
| Colima, 12 GB | 3 | 13,4 min | cerca de 14 min |
| Colima, 16 GB | 4 | 6,6 min | 8 min 22 s |
| Colima, 16 GB | 8 | 9,5 min | cerca de 11 min |

Mais workers não é mais rápido: com 8, os workers, o processo principal do Next.js e o Rosetta competem pelas 8 CPUs da VM, e o pré-render levou 9,5 minutos em vez de 6,6. Quatro é o ponto ideal neste Mac.

Com 16 GB e 4 workers, um deploy completo (build, envio para o GHCR, troca no Coolify) leva cerca de **12 minutos**. No notebook de casa levava uns 30, e no próprio VPS levava mais de 20 minutos, derrubando o outro app. Durante o build a VM usa 16 dos 24 GB do meu Mac; quando está parada, não usa nada.

## Colima vs Docker Desktop vs um Linux em casa

| | Linux em casa | Docker Desktop | Colima |
| --- | --- | --- | --- |
| Gera imagens x86 | Nativamente | Pelo Rosetta | Pelo Rosetta |
| Build inteiro (este site) | ~25 min | ~11 min (15 GB) | ~8,5 min (16 GB) |
| Interface ou ícone na barra de menus | Nenhum | Sim, enquanto roda | Nenhum |
| Configurações por script | Sim | Não (arquivo protegido) | Sim (flags) |
| Precisa estar ligado e acessível | Sim | Não | Não |
| Usa a RAM do seu Mac | Não | Sim, enquanto roda | Sim, enquanto roda |
| Preço | Hardware que você já tem | Grátis para uso pessoal e de pequenas empresas | Grátis, open source |

O **OrbStack** é a outra alternativa popular ao Docker Desktop (e "orbstack vs docker desktop" é uma busca comum). É um app de Mac polido e rápido, com suporte a Rosetta, gratuito para uso pessoal. Não testei, porque eu queria zero interface, e o Colima me dá exatamente isso.

## Como o Coolify entra nisso

O Coolify consegue rodar uma imagem pronta em vez de fazer o build a partir do Git. São quatro coisas para configurar, e cada uma me custou uma tentativa que falhou.

**1. Uma imagem privada precisa de login no registry no servidor.** Meu pacote no GHCR é privado, então o pull do Coolify falhou até o servidor fazer login. Use um token do GitHub só com `read:packages` e faça o login com o usuário que roda o Docker para o Coolify, que é o root em uma instalação padrão:

```bash
sudo docker login ghcr.io -u <github-user> --password-stdin < token.txt
```

Minha primeira tentativa como usuário normal falhou com `error saving credentials: ... permission denied`, porque a pasta `~/.docker` desse usuário pertencia ao root. A máquina de build precisa de um token separado com `write:packages` para enviar as imagens.

**2. O build pack não pode ser trocado em um app existente.** Tentei mudar meu app de Railpack para Docker Image pela API do Coolify e recebi `The selected build pack is invalid`. Criar um novo app Docker Image e mover os domínios funciona, ao custo de um minuto de downtime e de copiar todas as variáveis de ambiente. Eu mudei a configuração direto no banco de dados do Coolify, depois de salvar um backup da linha. Funciona, mas é uma edição direta em um banco de produção: só faça isso se você souber desfazer.

**3. O health check do Coolify precisa do curl dentro do container.** Ele roda `curl` (ou `wget`) dentro do seu container. As imagens `node:*-slim` não têm nenhum dos dois, então todo deploy seria marcado como unhealthy e sofreria rollback. Adicione uma linha ao estágio de runtime:

```dockerfile
RUN apt-get update && apt-get install -y --no-install-recommends curl && rm -rf /var/lib/apt/lists/*
```

**4. Faça o deploy pela API e desligue o deploy no push.** Senão todo `git push` dispara um deploy. O endpoint de deploy agora aceita POST; um GET devolve `405` com `This endpoint has changed to a POST request.`:

```bash
curl -X POST -H "Authorization: Bearer $COOLIFY_TOKEN" \
  "https://<your-coolify>/api/v1/deploy?uuid=<app-uuid>&force=false"
```

O token só precisa da permissão **deploy**. Eu o guardo no `.env` do projeto, que fica no gitignore, e o `.env.example` documenta a variável com um valor de exemplo.

## A ordem do script de deploy

O `npm run deploy` escolhe onde fazer o build, e o Coolify nunca faz build:

![Diagrama do que o npm run deploy faz: se o Colima ou o Docker Desktop estiver neste Mac, faz o build no Mac (inicia a VM, build linux/amd64, tenta de novo uma vez se falhar, envia, desliga a VM). Se não, tenta o Linux de casa na rede local, depois por um Cloudflare Tunnel, e faz o build lá (envia o código, build, envia a imagem, limpa). Se nenhum funcionar, para com um erro e o site continua com a imagem atual. Os dois builds terminam com um deploy pela API do Coolify: o VPS baixa a latest e troca o container quando ele está saudável. O Coolify nunca faz build; um git push só faz backup do código.](https://cdn.prosamik.com/blogs/colima-docker-mac-build-nextjs-images/deploy-build-host-flow-20261205.svg)

`BUILD_HOST=<host>` força o uso do Linux de casa, que eu uso enquanto o Mac está ocupado gravando. Se tudo falhar, nada se perde: o site no ar continua com a imagem que já tem. Para fazer rollback, defina a tag da imagem no Coolify para uma tag de commit mais antiga e faça o deploy de novo.

## Erros que cometi e as correções

| O que aconteceu | Causa | Correção |
| --- | --- | --- |
| Outro app no VPS devolvia 503 durante todo deploy | O `next build` no servidor de 8 GB usava cerca de 3,3 GB e quase toda a CPU por mais de 20 minutos | Fazer o build em outro lugar, baixar uma imagem |
| O primeiro build falhou: "Google OAuth is not configured" | O build precisa de variáveis de ambiente de servidor que só o Coolify tinha | `.env.build` montado como secret do BuildKit |
| A imagem tinha 3 GB em uma única camada, então todo push enviava 3 GB | Dependências e app no mesmo `COPY` | Estágio separado de dependências de produção, `COPY --exclude=node_modules --exclude=.next/cache`: duas camadas de 649 MB e 1,1 GB, 2,7 GB no total |
| O `ssh` para a máquina de casa falhou | O nome `.local` só resolve por mDNS | Fallback para um Cloudflare Tunnel |
| O build no Mac morreu com `error reading from server: EOF` | VM do Docker sem memória (3,8 GB) | Mais memória na VM; limitar os workers |
| Não consegui mudar as configurações do Docker Desktop pelo terminal | O macOS protege o arquivo de configurações | Colima: as configurações são flags |
| Um build de teste de um app maior morreu em "Collecting page data using 7 workers" com `cannot allocate memory` | O Next.js inicia um worker por CPU menos um; 8 CPUs significaram 7 cópias de um bundle de servidor grande | Limitar `experimental.cpus` (2 workers couberam em 12 GB) |
| O primeiro build depois de cada início do Colima falhava: os downloads do Google Fonts terminavam com "issue establishing a connection" | Logo após o início, os primeiros programas x86 rodam devagar no Rosetta (cache de tradução vazio) e o download da fonte desiste; uma segunda tentativa sempre funcionava | Aquecer antes do build: rodar um container Node x86 curto que baixa do Google Fonts. O build ainda tenta de novo uma vez como reserva |
| `colima delete` liberou quase nenhum disco | O Colima mantém o disco de dados por padrão | `colima delete --data` |
| Depois de desinstalar o Docker Desktop, os logins nos registries pararam | `credsStore: desktop` aponta para um helper que vem com o Docker Desktop | `brew install docker-credential-helper`, definir `"credsStore": "osxkeychain"`, fazer login de novo |
| A etapa de deploy devolveu 405 | O endpoint de deploy do Coolify agora é POST | `curl -X POST` |

## Prós e contras de fazer o build no seu Mac

**Prós**

- Rápido: 8,5 minutos para um build que levava 25 no notebook de casa e mais de 20 no VPS.
- O VPS só baixa e roda imagens, então um deploy não deixa os outros apps sem recursos.
- Sem minutos de GitHub Actions e sem uma máquina extra que precise estar ligada.
- Todo build tem uma tag de commit, então fazer rollback é escolher uma tag mais antiga.

**Contras**

- O Mac fica ocupado nesses minutos: ventoinhas e 16 GB de RAM.
- Disco: o disco da VM e o cache do build ocupam espaço. Meu espaço livre foi de 46 GB para 11 GB depois de testar um segundo app, maior; `colima delete --data` devolveu tudo.
- Enviar uma camada de 1 GB por uma conexão doméstica leva alguns minutos.
- O pipeline é seu: quando o Coolify ou o GHCR muda algo (como o endpoint POST), o script precisa de um ajuste.

## Testando primeiro um app maior

Antes de mover um segundo app para esse setup, fiz um build dele uma vez no Colima. Duas lições:

1. **Fique de olho no número de workers.** O Next.js usa um worker por CPU menos um para os dados das páginas e a pré-renderização. O VPS tem 2 CPUs, então sempre usou só 1 worker. A VM do Mac tinha 8, iniciou 7 e ficou sem memória. Com 2 workers o build levou 14 minutos; o VPS leva cerca de 40.
2. **Confira o que o seu build faz além de buildar.** Esse app roda migrations de banco de dados e publica assets estáticos em uma CDN durante o `docker build`. Um build de teste com as configurações de produção teria alterado a produção. Testei com o `.env` de desenvolvimento e o upload para a CDN desligado, depois rodei a imagem localmente e conferi o endpoint de health e as páginas.

## Perguntas frequentes

### O Colima é a mesma coisa que o Docker?
O Colima roda o mesmo engine do Docker (`dockerd`) dentro de uma VM Linux, então o comando `docker`, os Dockerfiles, o buildx e os logins em registries funcionam igual, e as imagens são idênticas. O que ele deixa de fora é o app de desktop em volta do engine: o painel, as extensões e o ícone na barra de menus.

### Colima vs Docker Desktop: qual devo usar?
Se você quer interface, extensões ou Kubernetes com um clique, use o Docker Desktop. Se você usa o Docker pelo terminal ou em scripts, o Colima é mais leve, não tem ícone e as configurações são flags de linha de comando. Nos meus builds, o Colima com 16 GB foi o mais rápido dos setups que testei.

### Como faço o build de uma imagem linux/amd64 em um Mac M1, M2 ou M3?
Rode o Docker em uma VM com Rosetta (Colima: `--vz-rosetta`; Docker Desktop: "Use Rosetta for x86_64/amd64 emulation") e faça o build com `docker build --platform linux/amd64`. Sem a flag de plataforma você recebe uma imagem arm64 que falha em um servidor x86 com `exec format error`.

### Por que meu build do Docker falhou com "error reading from server: EOF"?
Normalmente a VM do Docker ficou sem memória e o engine foi encerrado no meio do build. Dê mais memória à VM ou reduza o paralelismo do build. No Next.js, diminua o `experimental.cpus`.

### O Coolify consegue baixar uma imagem privada do GHCR?
Consegue. Faça o login do Docker do servidor em `ghcr.io` com um token que tenha `read:packages`, com o usuário que o Coolify usa para rodar o Docker (root em uma instalação padrão), e use o build pack Docker Image com o nome e a tag da sua imagem.

### Ainda preciso do GitHub Actions?
Não. A imagem é construída na sua própria máquina e enviada direto para o registry. Um `git push` só faz backup do código.

## Próximos passos

Se o seu app Next.js continua ficando sem memória no próprio VPS, leia [como defini os limites de memória do Next.js no Coolify](/blogs/nextjs-memory-limits-vps-coolify) e [o watchdog para heap out of memory](/blogs/nextjs-heap-out-of-memory-coolify-watchdog). Se um deploy no Coolify continua falhando no health check, [este post sobre health checks no Coolify](/blogs/coolify-healthcheck-nextjs-docker-railpack) cobre as causas mais comuns.
