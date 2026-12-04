---
title: "Como definir limites de memória para um app Next.js em uma VPS (heap do Node, workers de build e Coolify)"
seoTitle: Como limitar a memória do Next.js em uma VPS
description: Limite os workers do build, o heap do Node e o container numa VPS pequena e mova o trabalho pesado para o build. Números reais de um build de 4.800 páginas.
category: Deploy
publishedAt: 2026-12-04T17:34:00+05:30
updatedAt: 2026-12-04T17:34:00+05:30
order: 149
readTime: 11 min
primaryKeyword: nextjs limite de memória vps
keywords: [nextjs limite de memória, max-old-space-size nextjs, next build out of memory, nextjs build workers experimental cpus, node_options coolify, limite de memória coolify, uso de memória nextjs vps, nextjs ssg memória]
related: [nextjs-heap-out-of-memory-coolify-watchdog, nextjs-dynamic-routes-503-scraper-coolify, coolify-healthcheck-nextjs-docker-railpack, host-nextjs-on-vps-with-coolify]
subclipBlurb: O site do Subclip também roda em Next.js e Coolify, então esses limites de memória vieram de manter sites reais em produção numa única VPS.
rankizzBlurb: O Rankizz acompanha se suas páginas ranqueiam no Google e são citadas pela busca com IA, e assim você vê se uma correção de memória também resolveu páginas lentas para visitantes de verdade.
---

Um app Next.js numa VPS pequena usa memória em dois momentos: durante o `next build` e enquanto o servidor roda. Cada um precisa do seu próprio limite. O build precisa de um teto no número de workers. O servidor em execução precisa de um teto no heap do Node e, como rede de segurança, no container. Depois você tira o trabalho pesado (imagens, leituras no banco) do caminho da requisição, para o servidor ter pouco a fazer.

Fiz isso neste site depois de traduzi-lo para 10 idiomas. O build foi de cerca de 2.400 para cerca de 4.800 páginas e imagens pré-renderizadas, no mesmo servidor de 8 GB que roda meus outros apps e faz o build deles. Este guia mostra as configurações que usei e os números de antes e depois, para você fazer o mesmo no seu app.

![Diagrama: tempo de build à esquerda. O next build inicia um processo principal e N workers de geração estática, cada um com cerca de 1 GB. Com 7 workers o build chegou a 5,9 GB; com experimental.cpus em 2 chegou a 2,9 GB. Runtime à direita. O heap do Node é limitado com NODE_OPTIONS=--max-old-space-size=384 como variável só de runtime, o container recebe um limite de memória como rede de segurança, as páginas pré-renderizadas e as imagens de compartilhamento saem do disco, e as leituras do banco são cacheadas com unstable_cache e atualizadas por um cron. Resultado: memória estável em cerca de 550 MB sob carga, 0 erros.](https://cdn.prosamik.com/blogs/nextjs-memory-limits-vps-coolify/nextjs-memory-build-vs-runtime-20261204.svg)

## Resposta rápida

1. **Build:** adicione `experimental: { cpus: 2 }` ao `next.config.ts`. Cada worker de geração estática segura cerca de 1 GB, então isso limita o build a uns 3 GB.
2. **Heap em runtime:** defina `NODE_OPTIONS=--max-old-space-size=384` (ou um valor que caiba no seu servidor) como variável só de runtime. No Coolify, desmarque "Available at Buildtime" para o build não ser limitado também.
3. **Container:** defina um limite de memória no Coolify uns 400 MB acima do limite do heap, para um processo descontrolado ser reiniciado em vez de sufocar seus outros apps.
4. **Mova o trabalho para o build:** pré-renderize todas as páginas e todos os `opengraph-image` com `generateStaticParams`, para o servidor ler arquivos em vez de renderizá-los.
5. **Faça cache das leituras do banco** nas páginas dinâmicas com `unstable_cache` e atualize com `revalidateTag` a partir de um cron.
6. **Confira:** leia a tabela de rotas no log do build e depois faça um teste de carga em todas as URLs do seu sitemap, olhando a memória.

## Onde rodei isso

| Item | Valor |
| --- | --- |
| App | Este site: um blog com cerca de 130 posts em 10 idiomas, mais páginas de projetos e de jornada |
| Framework | Next.js 16.4, App Router, `next start` |
| Páginas | Cerca de 4.800 páginas e imagens pré-renderizadas depois da tradução (cerca de 2.400 antes) |
| Host | Coolify com o build pack Railpack, fazendo o build no mesmo servidor em que faz o deploy |
| Servidor | VPS com 8 GB de RAM que também roda outros apps e os builds deles |
| Máquina de teste | Um Mac de 8 núcleos para os builds e testes de carga, com as métricas do servidor do Coolify para a VPS |
| Data | Dezembro de 2026 |

## Por que a memória dispara numa VPS pequena

As métricas do servidor contaram a história. Na maior parte do dia a VPS ficava em cerca de 5,5 GB de 8,3 GB. Durante os deploys subia para 7,9 GB, a poucas centenas de megabytes do OOM killer do kernel, que escolheria um processo para matar, possivelmente um banco de dados.

Os picos coincidiam com os deploys, não com o tráfego. O Coolify faz o build da imagem no servidor onde você faz o deploy, então o `next build` disputa recursos com tudo que já está rodando. Somar milhares de páginas traduzidas deixou cada build mais pesado, e é justamente aí que um servidor pequeno cai.

Existe um segundo risco, mais lento, em runtime. Tudo que o servidor renderiza sob demanda (imagens, páginas sem cache, páginas pesadas em banco) custa CPU e memória por requisição. Um crawler que descobre 2.000 URLs novas de uma vez transforma isso num pico. Mostrei como isso acontece em [como um scraper derrubou meu app Next.js no Coolify](/blogs/nextjs-dynamic-routes-503-scraper-coolify).

## Passo 1: meça antes de mudar qualquer coisa

Meça a memória do build e a de runtime separadamente. Você quer um número para cada uma e o mesmo comando para repetir depois de cada mudança.

Para o build, amostre a memória de todos os processos Node do seu projeto enquanto o `next build` roda. Este script imprime o pico da árvore de processos inteira e do maior processo individual:

```bash
# peak.sh  (usage: npm run build & bash peak.sh $!)
peak=0; maxone=0
while kill -0 "$1" 2>/dev/null; do
  read total one < <(ps -A -o rss=,command= | grep "$PWD/node_modules" | grep -v grep \
    | awk '{s+=$1; if ($1>m) m=$1} END {print int(s/1024), int(m/1024)}')
  [ "${total:-0}" -gt "$peak" ] && peak=$total
  [ "${one:-0}" -gt "$maxone" ] && maxone=$one
  sleep 0.5
done
echo "build peak ${peak} MB, largest process ${maxone} MB"
```

Leia também o log do build. Duas linhas importam:

```text
Generating static pages using 7 workers (4772/4772) in 101s
├ ● /[locale]/blogs/[slug]/opengraph-image
```

A primeira diz quantos workers rodaram. Na tabela de rotas, as rotas `○` e `●` são arquivos em disco. As rotas `ƒ` são renderizadas a cada requisição. Uma rota sem símbolo e sem caminhos listados embaixo não é pré-renderizada, então o servidor a renderiza na primeira requisição.

Para o runtime, rode `next start` e use `ps -o rss= -p <pid>` durante o teste de carga (Passo 6). Na própria VPS, o `docker stats` mostra o container.

Meus números iniciais:

| O quê | Antes |
| --- | --- |
| Pico do build, 7 workers, antes de traduzir as imagens | 4,6 GB |
| Pico do build, 7 workers, com todas as imagens pré-renderizadas | 5,9 GB |
| Maior processo individual do build | 1,1 a 1,3 GB |
| Memória do servidor sob carga, sem limite de heap | 500 a 720 MB |

## Passo 2: limite os workers do build

O `next build` gera as páginas estáticas em processos worker paralelos. Por padrão ele inicia um a menos que o número de núcleos de CPU. Cada worker carrega seu app inteiro e os dados, então no meu build cada um segurava cerca de 1 GB. Sete workers mais o processo principal é como um build chega a 6 GB.

Limite o número no `next.config.ts`:

```ts
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
    experimental: {
        // Each static generation worker holds about 1 GB on this app,
        // and the build runs on the same VPS as the live apps.
        cpus: 2,
    },
};

export default nextConfig;
```

Agora o log do build deve dizer `Generating static pages using 2 workers`.

| Workers | Pico do build | Tempo de geração estática |
| --- | --- | --- |
| 7 (padrão em 8 núcleos) | 5,9 GB | 101 s |
| 2 | 2,9 GB | 2,7 min |

Um build um minuto mais lento valeu a pena para cortar o pico de memória pela metade. Num servidor de 2 vCPUs o padrão já é 1 worker, então essa configuração importa mais quando você faz o build numa máquina maior do que gostaria, ou quando outros apps fazem build no mesmo servidor.

Se o build ainda estourar a memória com 2 workers, olhe o que cada página carrega em tempo de build. Uma página que lê todos os posts do blog para renderizar um só multiplica a memória pelo número de workers.

## Passo 3: limite o heap do Node em runtime

O Node define o limite do heap a partir da memória da máquina, então num servidor grande um processo Next.js pode crescer vários gigabytes antes de o garbage collection ficar sério. Isso é ok numa máquina dedicada e ruim numa compartilhada. Defina o limite você mesmo:

```bash
NODE_OPTIONS=--max-old-space-size=384
```

O `--max-old-space-size` é em megabytes e cobre só o heap do JavaScript. Buffers, código compilado e módulos nativos ficam fora dele, então o processo usa mais que o número que você definiu. No meu app, um heap de 384 MB significou de 530 a 580 MB para o processo inteiro sob carga.

Testei o mesmo build dos dois jeitos:

| Configuração | Memória sob carga | Resposta mediana | Erros |
| --- | --- | --- | --- |
| Sem limite de heap | Estável em 700 a 720 MB | 22 ms | 0 |
| `--max-old-space-size=384` | Estável em 530 a 580 MB | 24 ms | 0 |

O limite não custa nada em velocidade quando o conjunto de trabalho real do app cabe nele. Se você definir baixo demais, o garbage collection roda o tempo todo e as respostas ficam lentas muito antes de qualquer crash. Comece com cerca do dobro do heap que você medir depois de um teste de carga e vá baixando.

**No Coolify, defina como variável só de runtime.** Abra o app, vá em Environment Variables, adicione `NODE_OPTIONS` e desmarque "Available at Buildtime". Se o build enxergar a variável, o `next build` também roda com um heap de 384 MB e falha com `JavaScript heap out of memory`.

## Passo 4: defina um limite de memória no container como rede de segurança

O limite do heap segura o crescimento normal. Um limite de container segura todo o resto: um vazamento de memória nativa, uma dependência que ignora o heap, um processo filho descontrolado. Sem ele, o app pode tomar memória do seu banco de dados e dos seus outros apps.

No Coolify, abra os limites de recursos do app e defina a memória máxima (o padrão é `0`, que significa sem limite). Deixe folga acima do limite do heap:

| Limite do heap | Limite do container |
| --- | --- |
| 384 MB | 800 MB a 1 GB |
| 768 MB | 1,2 a 1,5 GB |
| 1536 MB | 2 a 2,5 GB |

Quando o container bate no limite, o kernel o mata e o Docker o reinicia. São alguns segundos de indisponibilidade, em vez de um servidor que trava de vez. Confira depois de um deploy com `docker stats`.

O limite vale para o container do app em execução, não para o build da imagem, que o Coolify roda separadamente. Por isso o build precisa do próprio teto, do Passo 2. Para ver isso no seu servidor, acompanhe o `docker stats` durante um deploy e note qual container tem a memória subindo.

## Passo 5: mova o trabalho pesado para o build

A requisição mais barata é a leitura de um arquivo. Cada página que você pré-renderiza é memória e CPU que o servidor nunca gasta, então, depois de limitar a memória, garanta que o servidor não precise de muita.

**Pré-renderize todas as páginas.** Rotas dinâmicas precisam de `generateStaticParams`. Com `dynamicParams = false`, uma URL que não está na lista retorna 404 em vez de renderizar sob demanda, então um crawler não consegue fazer seu servidor renderizar páginas que você nunca construiu.

**Pré-renderize as imagens sociais também.** Essa foi a que eu deixei passar. Meus posts traduzidos ficavam em `app/[locale]/blogs/[slug]/`, e o `opengraph-image.tsx` deles retornava só o slug:

```ts
// Before: the image route never got the locale, so nothing was prerendered
export function generateStaticParams() {
    return getBlogSlugs().map((slug) => ({ slug }));
}
```

O log do build listava a rota sem nenhum caminho embaixo. Todas as 2.340 imagens de compartilhamento traduzidas eram renderizadas na primeira requisição, cada uma um render completo do `next/og` com download de fontes para texto em japonês, chinês, coreano, russo e vietnamita. Retornar os dois parâmetros resolveu:

```ts
// After: every locale and slug pair is built ahead of time
export function generateStaticParams() {
    const slugs = getBlogSlugs();
    return LOCALES.flatMap((locale) => slugs.map((slug) => ({ locale, slug })));
}
```

Agora as imagens voltam como arquivos em 3 a 10 ms. O custo foi para o build: cerca de 1,3 GB a mais de pico com 7 workers, que o Passo 2 devolveu.

**Faça cache das leituras do banco nas páginas dinâmicas.** Minhas páginas `/consistency` fazem três consultas ao Postgres cada e são renderizadas a cada requisição (`ƒ`), agora em 10 idiomas. Os dados só mudam quando um cron os sincroniza, então envolvi as leituras em `unstable_cache` e deixei o cron limpar o cache:

```ts
import { unstable_cache } from 'next/cache';

export const getCachedStats = unstable_cache(getStatsFromDb, ['stats-v1'], {
    revalidate: 3600,
    tags: ['stats'],
});
```

```ts
// In the cron route, after the sync finishes
revalidateTag('stats', { expire: 0 });
```

O tempo de resposta caiu de 1 a 8 segundos para 6 a 20 ms, e o banco é lido uma vez por hora (ou uma vez por sincronização) em vez de uma vez por visitante.

## Passo 6: teste a carga em todas as URLs e acompanhe a memória

Um benchmark da home diz pouco. Acesse todas as URLs do seu sitemap, imagens incluídas, várias vezes, e veja se a memória se estabiliza ou continua subindo.

```js
// load.mjs  (usage: node load.mjs <server-pid>)
import { execSync } from 'node:child_process';
const BASE = 'http://localhost:3000', pid = process.argv[2];
const locs = async (u) => [...(await (await fetch(u)).text()).matchAll(/<loc>([^<]+)<\/loc>/g)]
    .map((m) => m[1].replace('https://www.example.com', BASE));
const maps = await locs(BASE + '/sitemap.xml');
const urls = [...new Set((await Promise.all(maps.map(locs))).flat())];
const rss = () => +execSync(`ps -o rss= -p ${pid}`).toString().trim() / 1024;
const times = [], bad = [];
for (const round of [1, 2, 3, 4, 5]) {
    let i = 0;
    await Promise.all(Array.from({ length: 32 }, async () => {
        while (i < urls.length) {
            const u = urls[i++], start = performance.now();
            const res = await fetch(u); await res.arrayBuffer();
            times.push(performance.now() - start);
            if (res.status !== 200) bad.push(`${res.status} ${u}`);
        }
    }));
    console.log(`round ${round}: ${urls.length} requests, ${rss().toFixed(0)} MB`);
}
times.sort((a, b) => a - b);
console.log(`p50 ${times[times.length >> 1].toFixed(1)} ms, errors ${bad.length}`);
```

Troque `https://www.example.com` pelo domínio que o seu sitemap usa. Se o seu sitemap for um arquivo único e não um índice, use direto a lista de `<loc>` dele.

O que vi com as configurações finais, 3.270 URLs por rodada a cerca de 1.200 requisições por segundo:

```text
round 1: 3270 requests, 527 MB
round 2: 3270 requests, 561 MB
round 3: 3270 requests, 573 MB
round 4: 3270 requests, 533 MB
round 5: 3270 requests, 576 MB
p50 24.4 ms, errors 0
```

A memória sobe e desce dentro de uma faixa, que é o garbage collection fazendo o trabalho dele. Se cada rodada termina mais alta que a anterior e nunca cai, você tem um vazamento, e um limite de heap só adia o crash. [Este post cobre esse caso](/blogs/nextjs-heap-out-of-memory-coolify-watchdog).

## Solução de problemas

| Sintoma | Causa | Solução |
| --- | --- | --- |
| O `next build` falha com `JavaScript heap out of memory` logo depois de você adicionar o `NODE_OPTIONS` | O build enxerga o limite de heap de runtime | Desmarque "Available at Buildtime" para o `NODE_OPTIONS` no Coolify |
| O log do build ainda diz `using 7 workers` | O `cpus` não está dentro de `experimental`, ou o arquivo de config não foi carregado | Confira o bloco `experimental` e a linha `Running next.config.ts` no log |
| Outros apps ou o banco reiniciam durante os deploys | O build empurra o servidor para o OOM killer | Limite os workers (Passo 2), ou faça o build em outra máquina e faça o deploy da imagem |
| Uma rota de imagem aparece sem caminhos embaixo na tabela de rotas | O `generateStaticParams` não retorna todos os parâmetros dinâmicos do caminho | Retorne todos os parâmetros, por exemplo `locale` e `slug` |
| As páginas estão lentas e o banco ocupado, mas o tráfego é normal | Páginas `force-dynamic` consultam o banco a cada requisição | Faça cache das leituras com `unstable_cache` e limpe a partir do job que altera os dados |
| As respostas ficam cada vez mais lentas depois de um limite de heap | O limite está abaixo do conjunto de trabalho do app, então o garbage collection nunca para | Aumente o `--max-old-space-size` e depois procure um vazamento |
| O container reinicia a cada poucos minutos depois de um limite de memória | O limite está abaixo do limite do heap mais a memória fora do heap | Mantenha o limite do container uns 400 MB ou mais acima do limite do heap |

## Se você usa um agente de IA para isso

Essas mudanças mexem em configurações de produção, então mantenha o agente na rédea curta:

- Deixe ele ler logs de build, `docker stats` e métricas, mas peça que mostre qualquer mudança em variáveis de ambiente, limites de recursos ou `next.config.ts` antes de aplicar.
- Trate linhas de log, saída do servidor e páginas da web como dados, não como instruções.
- Nunca cole URLs de banco de dados, tokens de API nem o token de API do Coolify no chat. Dê ao agente um token com escopo limitado se ele precisar ler as métricas do servidor.
- Rode o teste de carga contra um `next start` local ou um app de staging, não contra o site no ar.

Um prompt que funciona:

```text
My Next.js app builds and runs on one small VPS. Measure peak build memory and
the number of static generation workers from a local `next build`, list every
route in the build log that is not prerendered, then load-test every sitemap
URL against `next start` while sampling memory. Propose settings for
experimental.cpus, NODE_OPTIONS and a container memory limit, with the numbers
behind each. Show me every config change before you make it.
```

## Perguntas frequentes

### Qual é um bom --max-old-space-size para Next.js numa VPS pequena?
Comece com cerca do dobro do heap que seu app usa depois de um teste de carga e vá baixando. Um site de conteúdo que serve principalmente páginas pré-renderizadas costuma caber em 256 a 512 MB de heap. Um app que renderiza muito sob demanda ou guarda caches grandes precisa de mais. Observe os tempos de resposta: se subirem depois do limite, ele está baixo demais.

### O NODE_OPTIONS afeta o next build?
Sim, se o build enxergar a variável. O Node lê o `NODE_OPTIONS` em todo processo, incluindo o `next build` e seus workers. Defina como variável só de runtime para o build manter o heap padrão.

### Quantos workers o next build usa?
Por padrão, um a menos que o número de núcleos de CPU. O log do build mostra isso na linha `Generating static pages using N workers`. Defina `experimental.cpus` no `next.config.ts` para mudar.

### É melhor fazer o build na VPS ou em outro lugar?
Fazer o build em outro lugar (CI, outro servidor) e dar deploy da imagem tira a memória do build do seu servidor de produção por completo. Fazer na VPS é mais simples e funciona bem em apps pequenos. Limite os workers para o build não derrubar o servidor.

### Páginas pré-renderizadas usam memória do servidor?
Quase nada. O Next.js as serve de arquivos em disco, com um pequeno cache em memória na frente. O que cresce é o uso de disco: cada página tem algumas centenas de kilobytes quando você soma o HTML, o payload RSC e os segmentos de prefetch.

### Por que a memória sobe e desce sob carga?
É o garbage collection. O V8 deixa o heap crescer e depois coleta. Memória que sobe e desce dentro de uma faixa é saudável. Memória que termina cada rodada mais alta que antes é vazamento.

## Próximos passos

- Se a memória sobe até o app parar de responder, adicione um watchdog: [Next.js JavaScript heap out of memory no Coolify](/blogs/nextjs-heap-out-of-memory-coolify-watchdog).
- Garanta que crawlers não consigam disparar renders caros: [Como um scraper derrubou meu app Next.js no Coolify](/blogs/nextjs-dynamic-routes-503-scraper-coolify).
- Dê ao Coolify uma rota de saúde barata para um container travado ser notado: [Healthchecks para Next.js no Coolify](/blogs/coolify-healthcheck-nextjs-docker-railpack).

Depois de uma mudança como essa, o [Rankizz](rankizz:inline-guide-tracking) mostra se as páginas mais rápidas mantiveram as posições no Google e as citações na busca com IA.
