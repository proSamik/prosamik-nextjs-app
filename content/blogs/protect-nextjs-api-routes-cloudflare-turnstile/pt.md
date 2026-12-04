---
title: Como proteger as rotas de API das suas ferramentas grátis no Next.js com Cloudflare Turnstile invisível (sem captcha)
seoTitle: Como proteger rotas de API no Next.js com Turnstile
description: Impeça scripts de chamar suas rotas de API pagas no Next.js com o Cloudflare Turnstile invisível: sem captcha, e quem está logado nem percebe a checagem.
category: Deploy
publishedAt: 2026-12-04T07:40:00+05:30
updatedAt: 2026-12-04T07:40:00+05:30
order: 146
readTime: 13 min
primaryKeyword: cloudflare turnstile nextjs rota de api
keywords: [cloudflare turnstile nextjs, turnstile modo invisível, proteger api contra bots, turnstile siteverify nextjs, variável pública nextjs docker build arg, erro turnstile 110200, erro turnstile 600010, abuso de api em ferramenta grátis, rate limit rota de api redis]
related: [nextjs-dynamic-routes-503-scraper-coolify, why-build-free-tools-even-if-they-dont-convert, stop-scraping-own-website-json-feed, coolify-healthcheck-nextjs-docker-railpack]
subclipBlurb: O Subclip tem no site ferramentas grátis para baixar vídeos do YouTube, TikTok e Instagram, e é assim que as rotas de API delas são protegidas.
rankizzBlurb: O Rankizz acompanha se as páginas das suas ferramentas grátis ranqueiam no Google e são citadas nas buscas com IA, com app web, API REST e servidor MCP.
---

Se o seu site tem uma ferramenta grátis, a rota de API dela é pública. Qualquer pessoa abre a aba de rede, copia a requisição e chama de um script. Quando essa rota gasta dinheiro, como uma API de download paga, os scripts queimam a sua cota e os usuários de verdade esbarram no limite diário.

Resolvi isso nas ferramentas grátis de download de vídeo do site do Subclip com o Cloudflare Turnstile em **modo invisível**. O navegador pega um token de uso único na Cloudflare em segundo plano, manda num header, e a rota de API confere com a Cloudflare antes de fazer qualquer coisa que custe dinheiro. O visitante não vê captcha nenhum. Quem está logado pula a checagem. Se a checagem falha para uma pessoa de verdade (bloqueador de anúncios, ferramentas de privacidade), pedimos que ela faça login em vez de resolver um quebra-cabeça.

Este guia cobre o código do cliente, o guard no servidor, o bug de deploy que recusou todo visitante deslogado por meia hora, como testar e quanto de atraso isso adiciona.

![Diagrama: o navegador pede um token à Cloudflare em segundo plano e depois envia POST /api/youtube-video com o header x-turnstile-token. A rota de API do Next.js primeiro rejeita requisições de outros sites e depois verifica o token com o siteverify da Cloudflare. Um token válido segue para os limites por IP no Redis e depois para o provedor pago. Um token inválido ou ausente só é aceito se o visitante estiver logado; caso contrário, a rota responde 403 bot_check_failed e a página abre o modal de login.](https://cdn.prosamik.com/blogs/protect-nextjs-api-routes-cloudflare-turnstile/turnstile-request-flow-20261204.svg)

## Resposta rápida

1. Crie um widget do Turnstile no painel da Cloudflare, deixe em **Invisible** e adicione os hostnames de produção.
2. Coloque a site key em `NEXT_PUBLIC_TURNSTILE_SITE_KEY` e o segredo em `TURNSTILE_SECRET_KEY`. Se você faz build com Docker, declare `ARG NEXT_PUBLIC_TURNSTILE_SITE_KEY` no Dockerfile.
3. No navegador, renderize o widget fora da tela com `render=explicit`, espere o token e envie num header `x-turnstile-token` em cada chamada de API.
4. Na rota de API, antes de qualquer chamada paga: rejeite requisições de outros sites, faça POST do token para `https://challenges.cloudflare.com/turnstile/v0/siteverify` com o seu segredo e confira `success` e `hostname`.
5. Se o token estiver ausente ou inválido, deixe passar quem está logado e devolva `403 { code: "bot_check_failed" }` para todo o resto. A página mostra um modal de login para esse código.
6. Coloque o link do adendo de privacidade do Turnstile na sua política de privacidade. A Cloudflare exige isso no modo invisível.

## Onde eu rodei isto

| Item | Valor |
| --- | --- |
| App | O site do Subclip: ferramentas grátis para baixar vídeos do YouTube, TikTok, Instagram, Facebook e X |
| Framework | Next.js 16.3, App Router, route handlers |
| Auth | Better Auth (sessões por cookie, mais bearer tokens para o app desktop) |
| Rate limits | Redis |
| Hospedagem | Coolify, build com Dockerfile |
| Turnstile | Plano grátis, modo invisível |
| Data | Dezembro de 2026 |

## Por que não um captcha, uma chave de API ou checar o referrer

- **Um captcha visível** barra os scripts, mas acrescenta um passo a uma ferramenta que deveria ser um clique. Ferramenta grátis vive de ser rápida.
- **Uma chave de API na página** é pública assim que a página carrega. Um script copia.
- **Checar `Origin` ou `Referer`** impede que outros sites chamem a sua API a partir das páginas deles, porque os navegadores definem esses headers. Um script coloca o que quiser. Vale fazer, mas não basta.
- **Rate limit por IP** ajuda, mas scrapers rodam em proxies residenciais. Na [queda que contei](/blogs/nextjs-dynamic-routes-503-scraper-coolify), 3.651 requisições vieram de 3.144 IPs diferentes.

Um token do Turnstile só sai de um navegador de verdade que passa nas checagens da Cloudflare. Cada um funciona uma vez e expira em cinco minutos, então copiar um não adianta para um script.

## Passo 1: crie o widget e as chaves

No painel da Cloudflare, abra o Turnstile e adicione um widget:

- **Hostnames:** seus domínios de produção, por exemplo `example.com` e `www.example.com`. Adicione `localhost` só se quiser que a checagem real funcione em desenvolvimento.
- **Modo do widget:** Invisible.

Você recebe duas chaves:

| Chave | Onde fica | Para que serve |
| --- | --- | --- |
| Site key | Bundle do navegador, pública | Identifica o seu widget quando o navegador pede um token à Cloudflare |
| Secret key | Só no servidor | Deixa o seu servidor perguntar à Cloudflare se um token é verdadeiro |

```bash
# .env
NEXT_PUBLIC_TURNSTILE_SITE_KEY=<your-site-key>
TURNSTILE_SECRET_KEY=<your-secret-key>
```

Para trabalhar local sem `localhost` no widget, a Cloudflare publica chaves de teste. A site key `1x00000000000000000000BB` com o segredo `1x0000000000000000000000000000000AA` sempre passa no modo invisível. A resposta informa o hostname `example.com`.

## Passo 2: pegue um token no navegador

Carregue o script da Cloudflare uma vez, renderize um widget invisível fora da tela e resolva com o token. Use `left: -10000px` em vez de `display: none`, para que o iframe do desafio ainda consiga rodar.

```ts
// lib/turnstile-client.ts
const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
export const TURNSTILE_HEADER = 'x-turnstile-token';

let loader: Promise<any> | null = null;

function loadTurnstile(): Promise<any> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  loader ??= new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = SCRIPT_URL;
    script.async = true;
    script.onload = () => resolve(window.turnstile ?? null);
    script.onerror = () => { loader = null; resolve(null); };
    document.head.appendChild(script);
  });
  return loader;
}

export async function getBotCheckToken(action: string): Promise<string | null> {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  if (!siteKey) return null;
  const api = await loadTurnstile();
  if (!api) return null;

  return new Promise((resolve) => {
    const host = document.createElement('div');
    host.style.cssText = 'position:fixed;left:-10000px;top:0;width:1px;height:1px;overflow:hidden;';
    document.body.appendChild(host);

    let widgetId: string | undefined;
    const finish = (token: string | null) => {
      clearTimeout(timer);
      if (widgetId) api.remove(widgetId);
      host.remove();
      resolve(token);
    };
    const timer = setTimeout(() => finish(null), 8_000);

    widgetId = api.render(host, {
      sitekey: siteKey,
      action,
      callback: (token: string) => finish(token),
      'error-callback': () => { finish(null); return true; },
      'expired-callback': () => finish(null),
      'timeout-callback': () => finish(null),
    });
  });
}
```

Depois, um wrapper de `fetch` que adiciona o header:

```ts
export async function fetchWithBotCheck(url: string, init: RequestInit = {}) {
  const token = await getBotCheckToken('download');
  const headers = new Headers(init.headers);
  if (token) headers.set(TURNSTILE_HEADER, token);
  return fetch(url, { ...init, headers });
}
```

Pegue um token novo a cada requisição. Um token que já foi verificado falha na segunda vez.

Se a checagem não conseguir rodar, a requisição sai sem token e o servidor decide. Assim o cliente fica simples e a decisão fica em um lugar só.

## Passo 3: verifique no servidor, antes de qualquer trabalho pago

O guard roda primeiro em cada route handler protegido. Ele devolve uma resposta para enviar de volta ou o nível de acesso.

```ts
// lib/free-tool-guard.ts
import 'server-only';
import { NextRequest, NextResponse } from 'next/server';

const SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const ALLOWED_HOSTS = new Set(['example.com', 'www.example.com', 'localhost']);

function isCrossSiteBrowserRequest(request: NextRequest): boolean {
  const site = request.headers.get('sec-fetch-site');
  if (site && !['same-origin', 'same-site', 'none'].includes(site)) return true;
  const origin = request.headers.get('origin');
  if (!origin) return false;
  try { return !ALLOWED_HOSTS.has(new URL(origin).hostname); } catch { return true; }
}

async function verifyToken(token: string, ip: string, secret: string): Promise<boolean> {
  try {
    const body = new URLSearchParams({ secret, response: token, remoteip: ip });
    const res = await fetch(SITEVERIFY_URL, { method: 'POST', body, signal: AbortSignal.timeout(8000) });
    const result = await res.json();
    if (!result.success) return false;
    // Test keys report example.com; real keys report the page's hostname.
    return ALLOWED_HOSTS.has(result.hostname) || result.hostname === 'example.com';
  } catch {
    return false;
  }
}

export async function guardFreeToolRequest(request: NextRequest) {
  if (isCrossSiteBrowserRequest(request)) {
    return { blocked: NextResponse.json({ error: 'Use this tool on example.com.', code: 'cross_site' }, { status: 403 }) };
  }

  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return { access: { signedIn: false } }; // not configured: skip the check

  const token = request.headers.get('x-turnstile-token');
  const verified = token ? await verifyToken(token, getClientIP(request), secret) : false;

  if (!verified) {
    if (await isSignedIn(request)) return { access: { signedIn: true } };
    return {
      blocked: NextResponse.json(
        { error: 'Please sign in to keep using this free tool.', code: 'bot_check_failed' },
        { status: 403 },
      ),
    };
  }

  const limited = await enforceIpRateLimits(request, 'free-tool', [
    { window: '1h', limit: 40 },
    { window: '1d', limit: 120 },
  ]);
  if (limited) return { blocked: limited };
  return { access: { signedIn: false } };
}
```

`getClientIP`, `isSignedIn` e `enforceIpRateLimits` são helpers seus. Os meus leem `cf-connecting-ip` ou `x-forwarded-for`, chamam o `getSession` do Better Auth com os headers da requisição e contam as requisições no Redis.

O route handler chama o guard primeiro:

```ts
// app/api/youtube-video/route.ts
export async function POST(request: NextRequest) {
  const guard = await guardFreeToolRequest(request);
  if (guard.blocked) return guard.blocked;
  return handleDownload(request, guard.access);
}
```

Algumas escolhas que valem uma explicação:

- **A checagem do hostname.** A sua site key é pública. Alguém pode colocá-la na própria página e conseguir tokens válidos lá. A Cloudflare informa o hostname em que cada token foi gerado, então o servidor rejeita tokens de qualquer outro lugar.
- **Quem está logado pula a checagem.** Essas pessoas já são conhecidas, e o app desktop chama as mesmas rotas com um bearer token e sem navegador. A consulta de sessão só roda quando o token falha, então o tráfego deslogado não paga por ela.
- **Sem segredo, sem checagem.** Ambientes locais e preview deploys sem chaves continuam funcionando. Em produção, o segredo precisa estar lá.
- **Um orçamento para o plano B caro.** A minha ferramenta de YouTube recorre a um provedor pago quando o principal falha. Visitantes deslogados dividem um orçamento diário para isso no Redis (80 por dia), então nem o tráfego verificado consegue queimar o plano inteiro.

## Passo 4: peça login em vez de um captcha

Algumas pessoas de verdade não passam na checagem invisível: bloqueadores de anúncio rígidos, DNS de privacidade, navegadores antigos. O captcha seria a resposta de sempre. Como quem está logado pula a checagem, um modal de login funciona melhor, e ainda traz um usuário cadastrado.

No cliente, olhe o corpo do 403 e dispare um evento do navegador:

```ts
export const SIGN_IN_REQUIRED_EVENT = 'app:sign-in-required';

export function promptSignInIfBotCheckFailed(response: Response): Response {
  if (response.status !== 403) return response;
  response.clone().json()
    .then((body) => {
      if (body?.code === 'bot_check_failed') window.dispatchEvent(new CustomEvent(SIGN_IN_REQUIRED_EVENT));
    })
    .catch(() => {});
  return response;
}
```

Um componente pequeno montado uma vez no layout escuta o evento e abre o modal de login que você já tem. Depois do login, o usuário clica no botão de novo e a requisição passa com a sessão.

## O bug do deploy: a site key fora do bundle

Depois do primeiro deploy, todo download deslogado recebeu 403. O servidor tinha o segredo. O bundle do navegador não tinha a site key, então o cliente nunca pedia um token, e o servidor recusava toda requisição sem ele.

As variáveis `NEXT_PUBLIC_*` são gravadas no JavaScript na hora do **build**. Num build com Docker, uma variável de build só chega ao `next build` se o Dockerfile a declarar:

```dockerfile
FROM node:22-bookworm-slim AS builder
# Public Turnstile site key, inlined into the browser bundle.
ARG NEXT_PUBLIC_TURNSTILE_SITE_KEY
ENV NEXT_PUBLIC_TURNSTILE_SITE_KEY=$NEXT_PUBLIC_TURNSTILE_SITE_KEY
RUN npm run build
```

No Coolify, marque também "Build Variable" nessa variável. O segredo continua sendo uma variável de runtime e nunca entra na imagem.

Para conferir um deploy, procure a chave no JavaScript gerado:

```bash
curl -s https://example.com/your-tool-page | grep -o '/_next/static/chunks/[^"]*\.js' | sort -u \
  | while read f; do curl -s "https://example.com$f" | grep -q '<your-site-key>' && echo "found in $f"; done
```

Se nada for encontrado, o build não recebeu a chave.

![Diagrama: a site key é uma variável de build. O Coolify a passa como argumento de build do Docker, o ARG do Dockerfile entrega para o next build e ela é gravada no JavaScript do navegador. Sem a linha ARG, o build nunca a vê, o navegador não envia token e toda requisição deslogada é recusada. A secret key é uma variável de runtime que só a rota de API lê quando chama o siteverify.](https://cdn.prosamik.com/blogs/protect-nextjs-api-routes-cloudflare-turnstile/turnstile-keys-build-vs-runtime-20261204.svg)

## Testando

| Teste | Esperado |
| --- | --- |
| `curl -X POST https://example.com/api/youtube-video` sem token | `403 bot_check_failed` |
| A mesma requisição com o header `Origin: https://other-site.com` | `403 cross_site` |
| Navegador normal, deslogado, na página da ferramenta | O download funciona, nada visível |
| Navegador com o script do Turnstile bloqueado | O modal de login aparece |
| Usuário logado | Funciona sem token |
| Log de acesso de produção depois do deploy | 200s de usuários reais no Windows, Android e iPhone |

Dois códigos de erro que você provavelmente vai encontrar:

- **110200, domínio não autorizado.** O hostname da página não está no widget. Comum no `localhost`. Adicione ao widget ou use as chaves de teste.
- **600010, automação detectada.** Playwright, Puppeteer e outros navegadores controlados costumam falhar. É justamente a ideia, então teste o caminho feliz num navegador normal e olhe os logs de produção em vez de usar um teste automatizado.

## Isso adiciona atraso?

Um pouco, principalmente antes de a requisição ser enviada. São números típicos; não medi em todos os dispositivos.

| Etapa | Quando | Custo típico |
| --- | --- | --- |
| Carregar o script da Cloudflare | Primeira requisição na página | 100 a 300 ms |
| Checagem em segundo plano que gera o token | Toda requisição | Cerca de 0,3 a 1,5 s, mais lento em celulares fracos |
| O servidor chama o siteverify | Toda requisição deslogada | Cerca de 50 a 150 ms |

Perto de um download que leva de 5 a 60 segundos, isso mal se nota. O caso ruim é o visitante cuja checagem nunca termina: o cliente esperava um timeout de 15 segundos antes de enviar a requisição sem token. Vi um desses nos logs, uma requisição de 12,6 segundos que terminou no modal de login.

Fiz duas mudanças para esconder o atraso.

**1. Comece a checagem quando o link é colado.** O visitante cola um link, olha, e só depois aperta o botão. Esse intervalo costuma ser maior que a checagem. Um único listener no documento dispara a checagem assim que um link de vídeo compatível cai em qualquer input, então nenhuma página de ferramenta precisa de código próprio:

```ts
const SUPPORTED_LINK = /(youtube\.com|youtu\.be|tiktok\.com|instagram\.com|x\.com)\//i;

useEffect(() => {
  const onInput = (event: Event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)) return;
    const pasted = event instanceof ClipboardEvent ? event.clipboardData?.getData('text') ?? '' : '';
    if (SUPPORTED_LINK.test(pasted) || SUPPORTED_LINK.test(target.value)) prefetchBotCheckToken();
  };
  document.addEventListener('paste', onInput, true);
  document.addEventListener('input', onInput, true);
  return () => {
    document.removeEventListener('paste', onInput, true);
    document.removeEventListener('input', onInput, true);
  };
}, []);
```

Renomeie a função do Passo 2 para `createBotCheckToken` e coloque um cache pequeno na frente dela. O token é guardado como promise, então um clique que chega enquanto a checagem ainda roda espera por ela em vez de começar uma segunda:

```ts
const PREFETCH_MAX_AGE_MS = 240_000; // tokens are valid for 300 s
let prefetched: { token: Promise<string | null>; at: number } | null = null;

export function prefetchBotCheckToken(): void {
  if (prefetched && Date.now() - prefetched.at < PREFETCH_MAX_AGE_MS) return;
  const entry = { token: createBotCheckToken('prefetch'), at: Date.now() };
  prefetched = entry;
  void entry.token.then((token) => {
    if (!token && prefetched === entry) prefetched = null;
  });
}

export async function getBotCheckToken(action: string): Promise<string | null> {
  const ready = prefetched;
  prefetched = null; // tokens are single-use
  if (ready && Date.now() - ready.at < PREFETCH_MAX_AGE_MS) return ready.token;
  return createBotCheckToken(action);
}
```

Três detalhes importam aqui:

- **Tokens são de uso único,** então o cache é limpo no instante em que uma requisição leva o token.
- **Um prefetch que falhou é devolvido como está.** Rodar a mesma checagem de novo no clique só dobraria a espera de um visitante bloqueado.
- **O carregamento do script da Cloudflare também passa para o momento da colagem,** então não precisei de uma tag `preconnect` separada. Se a sua ferramenta não tem nenhum input para observar, `<link rel="preconnect" href="https://challenges.cloudflare.com">` nas páginas da ferramenta é a opção mais simples.

**2. Reduza o timeout de 15 para 8 segundos.** Uma checagem normal termina em menos de 2 segundos, até em celulares mais lentos. Se não terminou em 8, quase nunca vai terminar, e é melhor o visitante ver o modal de login.

## Política de privacidade

Os termos da Cloudflare exigem que os sites que usam o modo invisível avisem os visitantes. Coloque o Turnstile entre os serviços de terceiros da sua política de privacidade e linke o [Adendo de Privacidade do Cloudflare Turnstile](https://www.cloudflare.com/turnstile-privacy-policy/) e a [política de privacidade da Cloudflare](https://www.cloudflare.com/privacypolicy/).

## O que isto não impede

- **Uma pessoa dirigindo um navegador de verdade na mão.** Ela passa na checagem. Os limites por IP e o orçamento do plano B limitam o que uma pessoa consegue usar.
- **Abuso de quem está logado.** Usuários logados pulam a checagem, então mantenha limites por usuário no trabalho caro.
- **Scraping de páginas.** O Turnstile protege as rotas de API. Páginas de conteúdo precisam de cache para sair baratas, que foi [o que resolveu a minha queda](/blogs/nextjs-dynamic-routes-503-scraper-coolify).

## Perguntas frequentes

### O Cloudflare Turnstile é grátis?
Sim, existe um plano grátis que cobre o modo invisível. O seu site não precisa estar no proxy nem no DNS da Cloudflare para usá-lo.

### Os visitantes veem alguma coisa com o Turnstile invisível?
Não. O widget roda fora da tela e devolve um token. O visitante só percebe se a checagem falhar, e aí o meu site mostra um modal de login em vez de um quebra-cabeça.

### Alguém pode reutilizar a minha site key no site dele?
Pode renderizar o widget, mas o siteverify devolve o hostname em que cada token foi gerado. Se o seu servidor só aceita os seus próprios hostnames, esses tokens são rejeitados.

### Por que toda requisição falha com 403 depois de subir o Turnstile?
Provavelmente a site key não está no bundle do navegador. As variáveis `NEXT_PUBLIC_*` são definidas na hora do build, então um build com Docker precisa de um `ARG` para a chave e o painel da hospedagem precisa passá-la como variável de build.

### Por que o Turnstile falha no localhost?
O widget só emite tokens para os hostnames que você adicionou. Adicione `localhost` ao widget ou use as chaves de teste da Cloudflare em desenvolvimento. O erro 110200 significa que o domínio não está autorizado.

### Por quanto tempo um token do Turnstile é válido?
Cinco minutos, e ele só pode ser verificado uma vez. Pegue um token novo para cada requisição protegida.

## Próximos passos

- Mantenha as páginas de conteúdo baratas sob tráfego de scrapers: [Como um scraper derrubou meu app Next.js no Coolify](/blogs/nextjs-dynamic-routes-503-scraper-coolify).
- Por que vale a pena proteger ferramentas grátis: [Por que criar ferramentas grátis mesmo que elas não convertam](/blogs/why-build-free-tools-even-if-they-dont-convert).
- Deploys seguros para o mesmo app: [Healthchecks para Next.js no Coolify](/blogs/coolify-healthcheck-nextjs-docker-railpack).

Com as suas ferramentas grátis protegidas, o [Rankizz](rankizz:inline-guide-tracking) pode acompanhar se as páginas delas ranqueiam no Google e são citadas nas buscas com IA.
