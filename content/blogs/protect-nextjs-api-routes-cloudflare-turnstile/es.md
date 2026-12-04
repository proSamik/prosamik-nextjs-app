---
title: Cómo proteger las rutas API de tus herramientas gratis en Next.js con Cloudflare Turnstile invisible (sin captcha)
seoTitle: Proteger rutas API en Next.js con Turnstile invisible
description: Evita que los scripts llamen a tus rutas API de pago en Next.js con Cloudflare Turnstile invisible: sin captcha, los usuarios con sesión no lo notan.
category: Deploy
publishedAt: 2026-12-04T07:40:00+05:30
updatedAt: 2026-12-04T07:40:00+05:30
order: 146
readTime: 13 min
primaryKeyword: cloudflare turnstile nextjs ruta api
keywords: [cloudflare turnstile nextjs, turnstile modo invisible, proteger api de bots, turnstile siteverify nextjs, variable pública nextjs docker build arg, error turnstile 110200, error turnstile 600010, abuso de api en herramientas gratis, rate limit ruta api redis]
related: [nextjs-dynamic-routes-503-scraper-coolify, why-build-free-tools-even-if-they-dont-convert, stop-scraping-own-website-json-feed, coolify-healthcheck-nextjs-docker-railpack]
subclipBlurb: Subclip tiene en su web herramientas gratis para descargar vídeos de YouTube, TikTok e Instagram, y así es como se protegen sus rutas API.
rankizzBlurb: Rankizz monitoriza si las páginas de tus herramientas gratis posicionan en Google y salen citadas en la búsqueda con IA, con app web, API REST y servidor MCP.
---

Si tu web tiene una herramienta gratis, su ruta API es pública. Cualquiera puede abrir la pestaña de red, copiar la petición y lanzarla desde un script. Cuando esa ruta cuesta dinero, como una API de descargas de pago, los scripts se gastan tu cuota y los usuarios reales se topan con el límite diario.

Lo arreglé en las herramientas gratis de descarga de vídeo de la web de Subclip con Cloudflare Turnstile en **modo invisible**. El navegador pide a Cloudflare un token de un solo uso en segundo plano, lo manda en una cabecera, y la ruta API lo comprueba con Cloudflare antes de hacer nada que cueste dinero. El visitante no ve ningún captcha. Los usuarios con sesión iniciada se saltan la comprobación. Si la comprobación falla para una persona real (bloqueadores de anuncios, herramientas de privacidad), en vez de resolver un puzle se le pide que inicie sesión.

Esta guía cubre el código del cliente, el guard del servidor, el bug de deploy que rechazó a todos los visitantes sin sesión durante media hora, cómo probarlo y cuánto retraso añade.

![Diagrama: el navegador le pide un token a Cloudflare en segundo plano y luego envía POST /api/youtube-video con la cabecera x-turnstile-token. La ruta API de Next.js rechaza primero las peticiones de otros sitios y después verifica el token con Cloudflare siteverify. Un token válido pasa a los límites por IP en Redis y luego al proveedor de pago. Un token inválido o ausente solo se acepta si el visitante tiene sesión; si no, la ruta responde 403 bot_check_failed y la página abre el modal de inicio de sesión.](https://cdn.prosamik.com/blogs/protect-nextjs-api-routes-cloudflare-turnstile/turnstile-request-flow-20261204.svg)

## Respuesta rápida

1. Crea un widget de Turnstile en el panel de Cloudflare, ponlo en **Invisible** y añade los hostnames de producción.
2. Guarda la site key en `NEXT_PUBLIC_TURNSTILE_SITE_KEY` y el secreto en `TURNSTILE_SECRET_KEY`. Si compilas con Docker, declara `ARG NEXT_PUBLIC_TURNSTILE_SITE_KEY` en el Dockerfile.
3. En el navegador, renderiza el widget fuera de pantalla con `render=explicit`, espera el token y envíalo en la cabecera `x-turnstile-token` en cada llamada a la API.
4. En la ruta API, antes de cualquier llamada de pago: rechaza las peticiones de otros sitios, haz POST del token a `https://challenges.cloudflare.com/turnstile/v0/siteverify` con tu secreto y comprueba `success` y `hostname`.
5. Si el token falta o no es válido, deja pasar a los usuarios con sesión y devuelve `403 { code: "bot_check_failed" }` a todos los demás. La página muestra un modal de inicio de sesión para ese código.
6. Añade el enlace del addendum de privacidad de Turnstile a tu política de privacidad. Cloudflare lo exige para el modo invisible.

## Con qué lo probé

| Elemento | Valor |
| --- | --- |
| App | La web de Subclip: herramientas gratis para descargar vídeos de YouTube, TikTok, Instagram, Facebook y X |
| Framework | Next.js 16.3, App Router, route handlers |
| Auth | Better Auth (sesiones con cookies, más bearer tokens para la app de escritorio) |
| Límites de uso | Redis |
| Hosting | Coolify, build con Dockerfile |
| Turnstile | Plan gratis, modo invisible |
| Fecha | Diciembre de 2026 |

## Por qué no un captcha, una API key o comprobar el referrer

- **Un captcha visible** frena a los scripts, pero añade un paso a una herramienta que debería ser un clic. Las herramientas gratis viven de ser rápidas.
- **Una API key en la página** es pública en cuanto carga la página. Un script la copia.
- **Comprobar `Origin` o `Referer`** evita que otras webs llamen a tu API desde sus páginas, porque los navegadores ponen esas cabeceras. Un script las pone como quiera. Merece la pena hacerlo, pero no basta.
- **Límites por IP** ayudan, pero los scrapers rotan entre proxies residenciales. En [la caída que conté](/blogs/nextjs-dynamic-routes-503-scraper-coolify), 3.651 peticiones vinieron de 3.144 IPs distintas.

Un token de Turnstile solo puede salir de un navegador real que pase las comprobaciones de Cloudflare. Cada uno funciona una sola vez y caduca a los cinco minutos, así que copiar uno no le sirve a un script.

## Paso 1: crea el widget y las claves

En el panel de Cloudflare, abre Turnstile y añade un widget:

- **Hostnames:** tus dominios de producción, por ejemplo `example.com` y `www.example.com`. Añade `localhost` solo si quieres que la comprobación real funcione en desarrollo.
- **Modo del widget:** Invisible.

Te dan dos claves:

| Clave | Dónde vive | Para qué sirve |
| --- | --- | --- |
| Site key | Bundle del navegador, pública | Identifica tu widget cuando el navegador le pide un token a Cloudflare |
| Secret key | Solo servidor | Deja que tu servidor pregunte a Cloudflare si un token es real |

```bash
# .env
NEXT_PUBLIC_TURNSTILE_SITE_KEY=<your-site-key>
TURNSTILE_SECRET_KEY=<your-secret-key>
```

Para trabajar en local sin `localhost` en el widget, Cloudflare publica claves de prueba. La site key `1x00000000000000000000BB` con el secreto `1x0000000000000000000000000000000AA` siempre pasa en modo invisible. La respuesta indica el hostname `example.com`.

## Paso 2: consigue un token en el navegador

Carga el script de Cloudflare una vez, renderiza un widget invisible fuera de pantalla y resuelve con el token. Usa `left: -10000px` en lugar de `display: none`, para que el iframe del desafío pueda seguir ejecutándose.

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

Luego, un wrapper de `fetch` que añade la cabecera:

```ts
export async function fetchWithBotCheck(url: string, init: RequestInit = {}) {
  const token = await getBotCheckToken('download');
  const headers = new Headers(init.headers);
  if (token) headers.set(TURNSTILE_HEADER, token);
  return fetch(url, { ...init, headers });
}
```

Pide un token nuevo en cada petición. Un token que ya se verificó falla la segunda vez.

Si la comprobación no puede ejecutarse, la petición sale sin token y el servidor decide. Así el cliente se queda simple y la decisión vive en un solo sitio.

## Paso 3: verifica en el servidor, antes de cualquier trabajo de pago

El guard se ejecuta primero en cada route handler protegido. Devuelve una respuesta para enviar tal cual o el nivel de acceso.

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

`getClientIP`, `isSignedIn` y `enforceIpRateLimits` son helpers tuyos. Los míos leen `cf-connecting-ip` o `x-forwarded-for`, llaman a `getSession` de Better Auth con las cabeceras de la petición y cuentan las peticiones en Redis.

El route handler llama primero al guard:

```ts
// app/api/youtube-video/route.ts
export async function POST(request: NextRequest) {
  const guard = await guardFreeToolRequest(request);
  if (guard.blocked) return guard.blocked;
  return handleDownload(request, guard.access);
}
```

Algunas decisiones que merece la pena explicar:

- **La comprobación del hostname.** Tu site key es pública. Alguien puede ponerla en su propia página y conseguir tokens válidos ahí. Cloudflare indica el hostname donde se generó cada token, así que el servidor rechaza los tokens de cualquier otro sitio.
- **Los usuarios con sesión se saltan la comprobación.** Ya los conoces, y la app de escritorio llama a las mismas rutas con un bearer token y sin navegador. La consulta de sesión solo se hace cuando el token falla, así que el tráfico sin sesión no la paga.
- **Sin secreto no hay comprobación.** Los entornos locales y los preview deploys sin claves siguen funcionando. En producción el secreto tiene que estar.
- **Un presupuesto para el plan B caro.** Mi herramienta de YouTube recurre a un proveedor de pago cuando falla el principal. Los visitantes sin sesión comparten un presupuesto diario para eso en Redis (80 al día), así que ni siquiera el tráfico verificado puede quemar todo el plan.

## Paso 4: pide iniciar sesión en vez de un captcha

Algunas personas reales no pasan la comprobación invisible: bloqueadores de anuncios estrictos, DNS de privacidad, navegadores antiguos. Lo habitual sería un captcha. Como los usuarios con sesión se saltan la comprobación, un modal de inicio de sesión funciona mejor, y además te trae un usuario registrado.

En el cliente, mira el cuerpo del 403 y lanza un evento del navegador:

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

Un componente pequeño montado una vez en el layout escucha el evento y abre el modal de inicio de sesión que ya tienes. Tras iniciar sesión, el usuario vuelve a pulsar el botón y la petición pasa con la sesión.

## El bug del deploy: la site key no estaba en el bundle

Tras el primer deploy, cada descarga sin sesión recibió un 403. El servidor tenía el secreto. El bundle del navegador no tenía la site key, así que el cliente nunca pedía un token, y el servidor rechazaba todas las peticiones sin él.

Las variables `NEXT_PUBLIC_*` se escriben en el JavaScript en tiempo de **build**. En un build con Docker, una variable de build solo llega a `next build` si el Dockerfile la declara:

```dockerfile
FROM node:22-bookworm-slim AS builder
# Public Turnstile site key, inlined into the browser bundle.
ARG NEXT_PUBLIC_TURNSTILE_SITE_KEY
ENV NEXT_PUBLIC_TURNSTILE_SITE_KEY=$NEXT_PUBLIC_TURNSTILE_SITE_KEY
RUN npm run build
```

En Coolify, marca también "Build Variable" en esa variable. El secreto sigue siendo una variable de runtime y nunca entra en la imagen.

Para comprobar un deploy, busca la clave en el JavaScript compilado:

```bash
curl -s https://example.com/your-tool-page | grep -o '/_next/static/chunks/[^"]*\.js' | sort -u \
  | while read f; do curl -s "https://example.com$f" | grep -q '<your-site-key>' && echo "found in $f"; done
```

Si no aparece nada, el build no recibió la clave.

![Diagrama: la site key es una variable de build. Coolify la pasa como argumento de build de Docker, el ARG del Dockerfile se la entrega a next build y queda escrita en el JavaScript del navegador. Sin la línea ARG el build nunca la ve, el navegador no manda token y se rechaza toda petición sin sesión. La secret key es una variable de runtime que solo lee la ruta API cuando llama a siteverify.](https://cdn.prosamik.com/blogs/protect-nextjs-api-routes-cloudflare-turnstile/turnstile-keys-build-vs-runtime-20261204.svg)

## Cómo probarlo

| Prueba | Resultado esperado |
| --- | --- |
| `curl -X POST https://example.com/api/youtube-video` sin token | `403 bot_check_failed` |
| La misma petición con la cabecera `Origin: https://other-site.com` | `403 cross_site` |
| Navegador normal, sin sesión, en la página de la herramienta | La descarga funciona, no se ve nada |
| Navegador con el script de Turnstile bloqueado | Aparece el modal de inicio de sesión |
| Usuario con sesión | Funciona sin token |
| Log de acceso de producción tras el deploy | 200 de usuarios reales en Windows, Android y iPhone |

Dos códigos de error que probablemente te vas a encontrar:

- **110200, dominio no autorizado.** El hostname de la página no está en el widget. Es habitual en `localhost`. Añádelo al widget o usa las claves de prueba.
- **600010, automatización detectada.** Playwright, Puppeteer y otros navegadores controlados suelen fallar. Es justo lo que se busca, así que prueba el camino feliz en un navegador normal y revisa los logs de producción en vez de un test automatizado.

## ¿Añade retraso?

Un poco, sobre todo antes de enviar la petición. Estas son cifras típicas; no las he medido en todos los dispositivos.

| Paso | Cuándo | Coste típico |
| --- | --- | --- |
| Cargar el script de Cloudflare | Primera petición de la página | 100 a 300 ms |
| Comprobación en segundo plano que genera el token | Cada petición | Entre 0,3 y 1,5 s, más lento en móviles flojos |
| El servidor llama a siteverify | Cada petición sin sesión | Entre 50 y 150 ms |

Al lado de una descarga que tarda de 5 a 60 segundos, apenas se nota. El caso malo es un visitante cuya comprobación no termina nunca: el cliente esperaba un timeout de 15 segundos antes de enviar la petición sin token. Vi uno en los logs, una petición de 12,6 segundos que terminó con el modal de inicio de sesión.

Hice dos cambios para esconder el retraso.

**1. Empieza la comprobación al pegar el enlace.** El visitante pega un enlace, lo mira y luego pulsa el botón. Ese hueco suele ser más largo que la comprobación. Un solo listener en el documento lanza la comprobación en cuanto un enlace de vídeo compatible aparece en cualquier input, así que ninguna página de herramienta necesita su propio código:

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

Renombra la función del paso 2 a `createBotCheckToken` y ponle delante una pequeña caché. El token se guarda como promesa, así que un clic que llega mientras la comprobación sigue en marcha espera a esa comprobación en vez de empezar otra:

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

Tres detalles importan aquí:

- **Los tokens son de un solo uso,** así que la caché se vacía en cuanto una petición se lleva el token.
- **Un prefetch fallido se devuelve tal cual.** Repetir la misma comprobación al hacer clic solo duplicaría la espera de un visitante bloqueado.
- **Cargar el script de Cloudflare también pasa al momento de pegar,** así que no hizo falta una etiqueta `preconnect` aparte. Si tu herramienta no tiene ningún input que vigilar, `<link rel="preconnect" href="https://challenges.cloudflare.com">` en las páginas de la herramienta es la opción más sencilla.

**2. Acorta el timeout de 15 a 8 segundos.** Una comprobación normal termina en menos de 2 segundos, incluso en móviles lentos. Si a los 8 no ha terminado, casi nunca terminará, y es mejor que el visitante vea el modal de inicio de sesión.

## Política de privacidad

Los términos de Cloudflare exigen que los sitios que usan el modo invisible se lo cuenten a los visitantes. Añade Turnstile a los servicios de terceros de tu política de privacidad y enlaza el [Addendum de privacidad de Cloudflare Turnstile](https://www.cloudflare.com/turnstile-privacy-policy/) y la [política de privacidad de Cloudflare](https://www.cloudflare.com/privacypolicy/).

## Lo que esto no frena

- **Una persona manejando a mano un navegador real.** Pasa la comprobación. Los límites por IP y el presupuesto del plan B ponen tope a lo que puede usar una sola persona.
- **Abuso con sesión iniciada.** Los usuarios con sesión se saltan la comprobación, así que mantén límites por usuario en el trabajo caro.
- **Scraping de páginas.** Turnstile protege las rutas API. Las páginas de contenido necesitan caché para salir baratas, que es [lo que arregló mi caída](/blogs/nextjs-dynamic-routes-503-scraper-coolify).

## Preguntas frecuentes

### ¿Cloudflare Turnstile es gratis?
Sí, hay un plan gratis que incluye el modo invisible. Tu web no necesita pasar por el proxy ni el DNS de Cloudflare para usarlo.

### ¿Los visitantes ven algo con Turnstile invisible?
No. El widget corre fuera de pantalla y devuelve un token. El visitante solo se entera si la comprobación falla, y entonces mi web le muestra un modal de inicio de sesión en vez de un puzle.

### ¿Alguien puede reutilizar mi site key en su propia web?
Puede renderizar el widget, pero siteverify devuelve el hostname donde se generó cada token. Si tu servidor solo acepta tus propios hostnames, esos tokens se rechazan.

### ¿Por qué falla toda petición con 403 tras desplegar Turnstile?
Lo más probable es que la site key no esté en el bundle del navegador. Las variables `NEXT_PUBLIC_*` se fijan en tiempo de build, así que un build con Docker necesita un `ARG` para la clave y el panel de hosting tiene que pasarla como variable de build.

### ¿Por qué falla Turnstile en localhost?
El widget solo emite tokens para los hostnames que añadiste. Añade `localhost` al widget o usa las claves de prueba de Cloudflare en desarrollo. El error 110200 significa que el dominio no está autorizado.

### ¿Cuánto dura un token de Turnstile?
Cinco minutos, y solo se puede verificar una vez. Pide un token nuevo para cada petición protegida.

## Siguientes pasos

- Mantén baratas las páginas de contenido bajo tráfico de scrapers: [Cómo un scraper tumbó mi app de Next.js en Coolify](/blogs/nextjs-dynamic-routes-503-scraper-coolify).
- Por qué merece la pena proteger las herramientas gratis: [Por qué construir herramientas gratis aunque no conviertan](/blogs/why-build-free-tools-even-if-they-dont-convert).
- Deploys seguros para la misma app: [Healthchecks para Next.js en Coolify](/blogs/coolify-healthcheck-nextjs-docker-railpack).

Cuando tus herramientas gratis estén protegidas, [Rankizz](rankizz:inline-guide-tracking) puede monitorizar si sus páginas posicionan en Google y salen citadas en la búsqueda con IA.
