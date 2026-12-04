---
title: Como um scraper derrubou meu app Next.js no Coolify (e a correção de uma linha)
seoTitle: Next.js: rotas dinâmicas com 503 por causa de um scraper
description: Um scraper atacou rotas dinâmicas do Next.js sem cache e o Coolify deu 503 quatro vezes em um dia. A correção: um generateStaticParams vazio (ISR sob demanda).
category: Deploy
publishedAt: 2026-12-04T07:05:00+05:30
updatedAt: 2026-12-04T07:05:00+05:30
order: 145
readTime: 11 min
primaryKeyword: nextjs generatestaticparams array vazio isr
keywords: [nextjs generatestaticparams array vazio, nextjs isr sob demanda, nextjs rota dinâmica sem cache, coolify 503 site not available, traefik access log scraper, nextjs cpu 100% scraper, unstable_cache no-store fetch, scraper proxy residencial]
related: [protect-nextjs-api-routes-cloudflare-turnstile, coolify-healthcheck-nextjs-docker-railpack, nextjs-logs-in-coolify, debug-failed-coolify-deploy-builds-locally]
subclipBlurb: O Subclip é um editor de vídeo para desktop cujo site roda em Next.js e Coolify, e essa queda aconteceu justamente nas páginas de FAQ dele.
rankizzBlurb: O Rankizz acompanha se suas páginas ranqueiam no Google e são citadas pelas buscas com IA, assim você percebe quando páginas em cache começam a puxar tráfego.
---

No Next.js, uma rota dinâmica como `/faq/[slug]` sem um export `generateStaticParams` é renderizada a cada requisição. Nada fica em cache. Com tráfego normal isso é tranquilo, mas desmorona quando um scraper percorre todas as URLs do seu sitemap. No meu servidor Coolify de 2 vCPU, isso causou quatro quedas em um único dia: a CPU chegou ao máximo, o healthcheck estourou o tempo e o Traefik serviu a página 503 "Site not available" enquanto o contêiner nem reiniciava.

A correção foi um export por rota:

```ts
export function generateStaticParams() {
  return [];
}
```

Um array vazio significa "não gere nada agora, mas coloque cada página em cache depois da primeira visita". Toda requisição seguinte sai do cache até o tempo de `revalidate` acabar. Uma página de FAQ em cache foi de 0,5 a 1,2 segundo de CPU do servidor por requisição para cerca de 24 ms.

Neste post eu conto como achei a causa no access log do Traefik, por que a rota era dinâmica, a correção, como conferir na saída do build e o que ainda quero mudar no servidor.

![Diagrama: um scraper com proxies residenciais e 3.144 IPs envia cerca de 4 requisições por segundo pelo Traefik até a rota /faq/[slug] do Next.js, que é dinâmica e renderiza a cada requisição com 0,5 a 1,2 segundo de CPU. O servidor de 2 vCPU chega a 100% e o event loop fica ocupado, então /api/health estoura o tempo três vezes, o Coolify marca o contêiner como unhealthy e o Traefik serve a página 503 Site not available com 0 reinícios. Correção: colocar a página em cache, um acerto de cache leva cerca de 24 ms.](https://cdn.prosamik.com/blogs/nextjs-dynamic-routes-503-scraper-coolify/scraper-outage-chain-20261204.svg)

## Resposta rápida

1. Se o seu site dá 503 sem nenhum reinício de contêiner, leia o access log do proxy e some o tempo de requisição por caminho. Descubra qual rota devora a CPU.
2. Confira a saída do build. Uma rota marcada com `ƒ (Dynamic)` renderiza a cada requisição; `●` significa que ela está em cache (SSG ou ISR).
3. Adicione `generateStaticParams() { return [] }` ao segmento dinâmico e defina `export const revalidate = <segundos>` na página ou no layout dela.
4. Se a página chama `fetch` com `cache: 'no-store'`, ou usa um cliente de banco de dados, envolva essa chamada em `unstable_cache` com o próprio `revalidate`. Senão, a rota continua dinâmica.
5. Faça o build de novo, confirme que a rota agora mostra `●` e peça uma página duas vezes. A segunda resposta deve vir com `x-nextjs-cache: HIT`.

## Onde eu rodei isso

| Item | Valor |
| --- | --- |
| App | O site de marketing e o app web do Subclip, um editor de vídeo para desktop |
| Framework | Next.js 16.3, App Router, build com Dockerfile, saída standalone |
| Host | Coolify, proxy Traefik, um único contêiner |
| Servidor | VPS com 2 vCPU e 8 GB de RAM |
| Banco de dados | Postgres via pgbouncer, em outro provedor, a cerca de 130 ms |
| Páginas envolvidas | `/faq/[slug]`, `/faq/topic/[topic]`, `/blogs/[slug]` e suas subpáginas, todas sob um segmento de idioma |
| Data | Dezembro de 2026 |

## Como foi a queda

Os usuários viam a página simples "Site not available" do Traefik com um 503, quatro vezes em um dia, cada uma durando de 10 a 30 minutos. No intervalo, o site funcionava normalmente.

O Coolify mostrava o contêiner como running, com 0 reinícios. Isso descartava um crash. O processo do app ficou vivo o tempo todo, só não conseguia responder.

Eu já tinha movido o healthcheck para uma rota leve `/api/health` num incidente anterior (a configuração está no [guia de healthcheck do Coolify](/blogs/coolify-healthcheck-nextjs-docker-railpack)). Até uma rota leve falha quando o event loop do Node está travado por trabalho de CPU. Depois de três falhas seguidas, o Coolify marca o contêiner como unhealthy, o Traefik o tira do roteamento e, com um só contêiner, não sobra para onde rotear. Ou seja, o 503 vem do Traefik, não do app.

Isso aponta para carga, não para um bug. A pergunta era qual carga.

## Achando a causa no access log do Traefik

O Traefik do Coolify grava um access log no host. No meu servidor ele fica em `/data/coolify/proxy/access.log`, rotacionado em arquivos numerados. Se o seu não estiver lá, veja a configuração do proxy no Coolify para achar o caminho do access log. Ele pode vir desativado por padrão.

Cada linha é um JSON com o caminho, o status, o endereço do cliente, o user agent e o `Duration` em nanossegundos. A pergunta mais útil é "quais caminhos usaram mais tempo de requisição":

```bash
ssh <your-server>
sudo cat /data/coolify/proxy/access.log* \
  | jq -r 'select(.RequestHost=="example.com") | [(.RequestPath | split("/")[1:3] | join("/")), .Duration] | @tsv' \
  | awk -F'\t' '{t[$1]+=$2/1e9; n[$1]++} END {for (p in t) printf "%8.0f s %7d req  %s\n", t[p], n[p], p}' \
  | sort -rn | head -15
```

Troque `example.com` pelo seu domínio. O `split` mantém os dois primeiros segmentos do caminho, então prefixos de idioma e slugs ficam agrupados. Mude isso se as suas URLs tiverem outro formato.

No meu log, uma família se destacou: as páginas de FAQ somaram cerca de 140.000 segundos de tempo de requisição, bem mais que todos os outros caminhos juntos. Aí fui ver quem estava pedindo:

```bash
sudo cat /data/coolify/proxy/access.log* \
  | jq -r 'select(.RequestPath | test("/faq/")) | ."request_User-Agent"' \
  | sort | uniq -c | sort -rn | head
```

O user agent só aparece no log se o Traefik estiver configurado para guardar os cabeçalhos da requisição. Se o campo vier vazio, agrupe por `ClientHost` para ver o quão espalhados estão os clientes.

| O que eu vi | Valor |
| --- | --- |
| Requisições às páginas de FAQ no período | 3.651 |
| IPs de cliente distintos | 3.144 |
| User agent | A mesma string do Chrome desktop no macOS em quase todas |
| Referrer | Nenhum |
| Ritmo | Cerca de 4 requisições por segundo, constante |
| Redes | Principalmente provedores residenciais chineses (China Telecom AS4134, China Unicom, China Mobile), mais alguns provedores de cabo dos EUA |

Quase um IP por requisição, um único user agent, sem referrer e provedores residenciais: é uma rede de proxies residenciais. Não dá para bloquear por IP, porque a próxima requisição vem de outra conexão doméstica. Sozinha, cada requisição parece uma pessoa de verdade.

Quatro requisições por segundo não é muito. Só machucou por causa do custo de cada uma.

## Por que as páginas de FAQ não estavam em cache

As páginas de FAQ não tinham `generateStaticParams`. No App Router, um segmento dinâmico sem ele é renderizado na hora da requisição, e o `revalidate` da página não faz nada. O layout acima tinha `export const revalidate = 900`, então eu achava que essas páginas ficavam em cache por 15 minutos. Não ficavam.

A saída do build mostra isso, se você olhar. Depois do `next build`, cada rota tem um símbolo:

```text
Route (app)
├ ƒ /[siteLocale]/[sitePath]/faq/[slug]
├ ƒ /[siteLocale]/[sitePath]/faq/topic/[topic]
├ ● /[siteLocale]/[sitePath]/pricing
...
ƒ  (Dynamic)  server-rendered on demand
●  (SSG)      prerendered as static HTML (uses generateStaticParams)
```

Um `ƒ` numa página pública de conteúdo é o sinal de alerta. Cada um desses renders lia o conteúdo do FAQ, montava a página com todos os componentes e serializava: de 0,5 a 1,2 segundo de CPU. Dois vCPU a cerca de um segundo por requisição dão conta de umas duas requisições por segundo. O scraper mandava quatro.

## A correção: um generateStaticParams vazio

```ts
// app/[locale]/faq/[slug]/page.tsx

// No slugs at build time: each page renders on its first visit, then is served
// from the cache (the layout's revalidate). Without this export the route renders
// on every request, and crawlers can saturate the server.
export function generateStaticParams() {
  return [];
}

export const revalidate = 900; // or set it once on a parent layout
```

![Diagrama: antes, cada requisição renderiza a página com 0,5 a 1,2 segundo de CPU, então cerca de 2 requisições por segundo enchem os 2 vCPU. Depois de adicionar generateStaticParams devolvendo um array vazio mais revalidate, a primeira requisição de um slug renderiza uma vez e guarda o resultado (MISS), e as seguintes são servidas do HTML em cache em cerca de 24 ms (HIT), atualizado em segundo plano depois do revalidate.](https://cdn.prosamik.com/blogs/nextjs-dynamic-routes-503-scraper-coolify/dynamic-vs-on-demand-isr-20261204.svg)

O que isso faz:

- **No build**, nada é pré-renderizado, então o build não fica mais lento. Isso importa com nove idiomas e centenas de entradas de FAQ.
- **Na primeira requisição** de um slug, o Next.js renderiza a página e guarda o resultado.
- **Nas requisições seguintes**, a página guardada é servida. Depois de `revalidate` segundos, o próximo visitante ainda recebe a cópia guardada enquanto o Next.js renderiza de novo em segundo plano.
- **Slugs novos** continuam funcionando sem redeploy, porque `dynamicParams` é `true` por padrão. Continue chamando `notFound()` para slugs que não existem.

Coloquei o mesmo export nas quatro rotas de conteúdo que não tinham: a entrada de FAQ, o tópico de FAQ, o post do blog e a subpágina do blog.

### Por que não gerar todas as páginas no deploy

Você pode devolver todos os slugs em `generateStaticParams`. Com nove idiomas e algumas centenas de entradas, são milhares de páginas renderizadas a cada deploy, e meus builds já rodam no mesmo servidor pequeno. O array vazio empurra o custo para a primeira visita de cada página, uma vez por janela de revalidação. Páginas que ninguém visita não custam nada.

Se você tem um punhado de páginas bem populares, devolva só essas e deixe o resto para o cache sob demanda.

## A outra forma de uma rota continuar dinâmica: fetches com no-store

Outras duas páginas eram dinâmicas por outro motivo. A página de download buscava a última versão numa API com `cache: 'no-store'` e tinha `export const dynamic = 'force-dynamic'` no topo. A página da oferta lia uma oferta do banco de dados. Qualquer uma das duas faz a rota inteira renderizar a cada requisição.

Tirei o `force-dynamic` e envolvi a chamada de dados:

```ts
import { unstable_cache } from 'next/cache';

export const revalidate = 300;

const getCachedReleaseInfo = unstable_cache(
  () => getDesktopReleaseInfo(),   // does its own no-store fetch inside
  ['download-page-release-info'],
  { revalidate: 300 },
);

export default async function DownloadPage() {
  const release = await getCachedReleaseInfo();
  // ...
}
```

O `unstable_cache` guarda o resultado da função por cinco minutos, então a rota pode ficar em cache e a informação da versão nunca fica mais de cinco minutos desatualizada.

Uma regra continua valendo: uma página que lê `cookies()` ou `headers()` é dinâmica não importa o que você exporte. Deixe a interface específica de cada usuário em componentes de cliente que fazem fetch depois do carregamento, e mantenha o render do servidor igual para todos os visitantes.

## Conferindo a correção

Primeiro, a saída do build. Depois da mudança, as mesmas rotas mostravam `●`:

```text
├ ● /[siteLocale]/[sitePath]/faq/[slug]
├ ● /[siteLocale]/[sitePath]/faq/topic/[topic]
```

Depois, em produção, peça uma página duas vezes:

```bash
curl -s -o /dev/null -D - https://example.com/faq/some-question | grep -i -E 'x-nextjs-cache|cache-control'
curl -s -o /dev/null -D - https://example.com/faq/some-question | grep -i -E 'x-nextjs-cache|cache-control'
```

A primeira resposta diz `MISS`, a segunda diz `HIT`. No log do Traefik, a página de FAQ em cache levou cerca de 24 ms, contra 500 a 1.200 ms antes.

Não houve mais nenhum 503 causado pelo FAQ desde então. O scraper ainda aparece, mas agora recebe HTML em cache.

## O que ainda quero mudar

O cache resolveu a causa. Estes são os pontos fracos que a queda me mostrou, na ordem em que eu faria.

| Ponto fraco | O que eu vi | Mudança |
| --- | --- | --- |
| Os builds rodam no servidor de produção | Um deploy levou a máquina a 96% de CPU e 7,8 de 8 GB de RAM por 40 minutos | Adicionar um servidor de build separado no Coolify, ou fazer o build no CI e puxar a imagem |
| Sem limites de contêiner | O app e o build disputam a mesma CPU | Definir limites de CPU e memória para o app no Coolify |
| Nada na frente | Toda requisição do scraper chega ao servidor | Colocar o proxy da Cloudflare na frente, com uma regra de rate limit nos caminhos de conteúdo |
| O banco está a 130 ms | Cada consulta de sessão custa uma ida e volta | Guardar a sessão em cookie (`cookieCache` do Better Auth) e aproximar o banco mais tarde |
| Healthcheck em um único contêiner | Um processo travado vira queda total | Rodar duas réplicas quando o servidor tiver folga |

Se você quiser depurar um build lento na sua máquina antes, [este guia](/blogs/debug-failed-coolify-deploy-builds-locally) mostra como rodar o build do Coolify localmente.

## Solução de problemas

| Sintoma | Causa provável | Correção |
| --- | --- | --- |
| A rota ainda mostra `ƒ` depois de adicionar `generateStaticParams` | A página lê `cookies()`, `headers()` ou `searchParams` | Mova essa lógica para um componente de cliente |
| A rota continua `ƒ`, sem usar cookies | Um fetch `no-store` ou um `force-dynamic` em algum ponto da árvore | Envolva a chamada de dados em `unstable_cache` e remova o `force-dynamic` |
| O cabeçalho `x-nextjs-cache` não aparece | A resposta veio de um cache de proxy ou CDN, ou a rota é dinâmica | Confira primeiro a saída do build |
| As páginas mostram conteúdo antigo | O `revalidate` é longo | Diminua, ou chame `revalidatePath` pelo webhook do seu CMS |
| 503 com 0 reinícios | Healthcheck falhando sob carga | Ache a rota cara no access log |

## Perguntas frequentes

### O que o generateStaticParams faz quando devolve um array vazio?
Ele diz ao Next.js para não pré-renderizar nenhuma página no build, mas colocar cada página em cache depois da primeira requisição. Combinado com `revalidate`, você ganha ISR sob demanda para cada slug.

### Por que minha rota dinâmica do Next.js não fica em cache mesmo com revalidate?
No App Router, um segmento dinâmico sem `generateStaticParams` renderiza a cada requisição, então o `revalidate` não tem efeito. Adicione o export, mesmo com um array vazio, e confira se a rota aparece com `●` na saída do build.

### Por que o Coolify mostra o 503 "Site not available" se meu contêiner está rodando?
O Traefik devolve essa página quando não há nenhum contêiner saudável no roteamento. Se o contêiner não reiniciou, provavelmente o healthcheck está falhando porque o app está ocupado demais para responder, muitas vezes por causa de requisições pesadas de CPU.

### Como descubro qual rota usa mais CPU no Coolify?
Leia o access log do Traefik no host e some o campo `Duration` por caminho. A família de caminhos com o maior tempo total de requisição é a primeira a olhar.

### Dá para bloquear por IP um scraper com proxy residencial?
Na prática, não. Cada requisição vem de uma conexão doméstica diferente. O cache deixa as requisições baratas, e um rate limit na borda ou uma verificação anti-bot é a próxima camada.

## Próximos passos

- Proteja as rotas de API que custam dinheiro, não só as páginas: [Proteja rotas de API do Next.js com o Cloudflare Turnstile invisível](/blogs/protect-nextjs-api-routes-cloudflare-turnstile).
- Leia os logs do seu app no Coolify: [Logs do Next.js no Coolify](/blogs/nextjs-logs-in-coolify).
- Deixe os deploys seguros: [Healthchecks para Next.js no Coolify](/blogs/coolify-healthcheck-nextjs-docker-railpack).

Com as páginas de conteúdo em cache e rápidas, o [Rankizz](rankizz:inline-guide-tracking) pode acompanhar se elas ranqueiam no Google e são citadas nas buscas com IA.
