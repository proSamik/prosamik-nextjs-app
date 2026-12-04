---
title: Cómo un scraper tumbó mi app Next.js en Coolify (y la solución de una línea)
seoTitle: Next.js: rutas dinámicas con 503 por culpa de un scraper
description: Un scraper golpeó rutas dinámicas de Next.js sin caché y Coolify dio 503 cuatro veces en un día. La solución: un generateStaticParams vacío (ISR bajo demanda).
category: Despliegue
publishedAt: 2026-12-04T07:05:00+05:30
updatedAt: 2026-12-04T07:05:00+05:30
order: 145
readTime: 11 min
primaryKeyword: nextjs generatestaticparams array vacío isr
keywords: [nextjs generatestaticparams array vacío, nextjs isr bajo demanda, nextjs ruta dinámica sin caché, coolify 503 site not available, traefik access log scraper, nextjs cpu al 100% scraper, unstable_cache no-store fetch, scraper proxy residencial]
related: [protect-nextjs-api-routes-cloudflare-turnstile, coolify-healthcheck-nextjs-docker-railpack, nextjs-logs-in-coolify, debug-failed-coolify-deploy-builds-locally]
subclipBlurb: Subclip es un editor de vídeo de escritorio cuya web corre en Next.js y Coolify, y esta caída ocurrió justo en sus páginas de FAQ.
rankizzBlurb: Rankizz sigue si tus páginas posicionan en Google y si las citan los buscadores con IA, así te enteras cuando las páginas en caché empiezan a atraer tráfico.
---

En Next.js, una ruta dinámica como `/faq/[slug]` sin un export `generateStaticParams` se renderiza en cada petición. No se cachea nada. Con tráfico normal no pasa nada, pero se hunde cuando un scraper recorre todas las URLs de tu sitemap. En mi servidor Coolify de 2 vCPU provocó cuatro caídas en un solo día: la CPU llegó al máximo, el healthcheck agotó el tiempo de espera y Traefik mostró su página 503 "Site not available" mientras el contenedor ni siquiera se reiniciaba.

La solución fue un export por ruta:

```ts
export function generateStaticParams() {
  return [];
}
```

Un array vacío significa "no construyas nada ahora, pero cachea cada página tras su primera visita". Cada petición posterior sale de la caché hasta que se agota el tiempo de `revalidate`. Una página de FAQ en caché pasó de gastar entre 0,5 y 1,2 segundos de CPU del servidor por petición a unos 24 ms.

En este post cuento cómo encontré la causa en el access log de Traefik, por qué la ruta era dinámica, la solución, cómo comprobarla en la salida del build y qué quiero cambiar todavía en el servidor.

![Diagrama: un scraper con proxies residenciales y 3.144 IPs envía unas 4 peticiones por segundo a través de Traefik a la ruta /faq/[slug] de Next.js, que es dinámica y se renderiza en cada petición con 0,5 a 1,2 segundos de CPU. El servidor de 2 vCPU llega al 100 % y el event loop está ocupado, así que /api/health agota el tiempo tres veces, Coolify marca el contenedor como unhealthy y Traefik sirve la página 503 Site not available con 0 reinicios. Solución: cachear la página, un acierto de caché tarda unos 24 ms.](https://cdn.prosamik.com/blogs/nextjs-dynamic-routes-503-scraper-coolify/scraper-outage-chain-20261204.svg)

## Respuesta rápida

1. Si tu sitio da 503 sin que el contenedor se reinicie, lee el access log del proxy y suma el tiempo de petición por ruta. Busca qué ruta se come la CPU.
2. Revisa la salida del build. Una ruta marcada con `ƒ (Dynamic)` se renderiza en cada petición; `●` significa que está en caché (SSG o ISR).
3. Añade `generateStaticParams() { return [] }` al segmento dinámico y define `export const revalidate = <segundos>` en la página o en su layout.
4. Si la página llama a `fetch` con `cache: 'no-store'`, o usa un cliente de base de datos, envuelve esa llamada en `unstable_cache` con su propio `revalidate`. Si no, la ruta sigue siendo dinámica.
5. Vuelve a hacer el build, confirma que la ruta ahora muestra `●` y pide una página dos veces. La segunda respuesta debería traer `x-nextjs-cache: HIT`.

## Dónde lo probé

| Elemento | Valor |
| --- | --- |
| App | La web de marketing y la app web de Subclip, un editor de vídeo de escritorio |
| Framework | Next.js 16.3, App Router, build con Dockerfile, salida standalone |
| Host | Coolify, proxy Traefik, un solo contenedor |
| Servidor | VPS de 2 vCPU y 8 GB de RAM |
| Base de datos | Postgres con pgbouncer, en otro proveedor a unos 130 ms |
| Páginas afectadas | `/faq/[slug]`, `/faq/topic/[topic]`, `/blogs/[slug]` y sus subpáginas, todas bajo un segmento de idioma |
| Fecha | Diciembre de 2026 |

## Cómo se veía la caída

Los usuarios veían la página sencilla de Traefik "Site not available" con un 503, cuatro veces en un día, cada una durante 10 a 30 minutos. Entre una y otra, el sitio iba bien.

Coolify mostraba el contenedor como running con 0 reinicios. Eso descartaba un crash. El proceso de la app estuvo vivo todo el rato, solo que no podía responder.

Ya había movido el healthcheck a una ruta barata `/api/health` en un incidente anterior (la configuración está en [la guía de healthchecks de Coolify](/blogs/coolify-healthcheck-nextjs-docker-railpack)). Pero ni una ruta barata responde si el event loop de Node está bloqueado por trabajo de CPU. Tras tres comprobaciones fallidas seguidas, Coolify marca el contenedor como unhealthy, Traefik lo saca del enrutado y, con un solo contenedor, no queda nada a lo que enrutar. Así que el 503 lo devuelve Traefik, no la app.

Eso apunta a carga, no a un bug. La pregunta era qué carga.

## Encontrar la causa en el access log de Traefik

El Traefik de Coolify escribe un access log en el host. En mi servidor está en `/data/coolify/proxy/access.log`, rotado en archivos numerados. Si el tuyo no está ahí, mira la configuración del proxy en Coolify para ver la ruta del access log. Puede venir desactivado por defecto.

Cada línea es un JSON con la ruta, el estado, la dirección del cliente, el user agent y `Duration` en nanosegundos. La pregunta más útil es "qué rutas consumieron más tiempo de petición":

```bash
ssh <your-server>
sudo cat /data/coolify/proxy/access.log* \
  | jq -r 'select(.RequestHost=="example.com") | [(.RequestPath | split("/")[1:3] | join("/")), .Duration] | @tsv' \
  | awk -F'\t' '{t[$1]+=$2/1e9; n[$1]++} END {for (p in t) printf "%8.0f s %7d req  %s\n", t[p], n[p], p}' \
  | sort -rn | head -15
```

Cambia `example.com` por tu dominio. El `split` conserva los dos primeros segmentos de la ruta, así que los prefijos de idioma y los slugs se agrupan. Ajústalo si tus URLs tienen otra forma.

En mi log destacó una familia: las páginas de FAQ sumaron unos 140.000 segundos de tiempo de petición, mucho más que todas las demás rutas juntas. Después miré quién las pedía:

```bash
sudo cat /data/coolify/proxy/access.log* \
  | jq -r 'select(.RequestPath | test("/faq/")) | ."request_User-Agent"' \
  | sort | uniq -c | sort -rn | head
```

El user agent solo aparece en el log si Traefik está configurado para guardar las cabeceras de la petición. Si el campo sale vacío, agrupa por `ClientHost` para ver lo dispersos que están los clientes.

| Lo que vi | Valor |
| --- | --- |
| Peticiones a las páginas de FAQ en el periodo | 3.651 |
| IPs de cliente distintas | 3.144 |
| User agent | El mismo string de Chrome de escritorio en macOS para casi todas |
| Referrer | Ninguno |
| Ritmo | Unas 4 peticiones por segundo, constante |
| Redes | Sobre todo ISPs domésticos chinos (China Telecom AS4134, China Unicom, China Mobile), más algunos ISPs de cable de EE. UU. |

Casi una IP por petición, un único user agent, sin referrer y ISPs domésticos: es una red de proxies residenciales. No puedes bloquearla por IP, porque la siguiente petición llega desde otra conexión doméstica. Cada petición, por separado, parece una persona.

Cuatro peticiones por segundo no son muchas. Solo hicieron daño por lo que costaba cada una.

## Por qué las páginas de FAQ no estaban en caché

Las páginas de FAQ no tenían `generateStaticParams`. En el App Router, un segmento dinámico sin él se renderiza al recibir la petición, y el `revalidate` de la página no hace nada. El layout superior tenía `export const revalidate = 900`, así que di por hecho que estas páginas se cacheaban 15 minutos. No era así.

La salida del build lo dice si te fijas. Tras `next build`, cada ruta lleva un símbolo:

```text
Route (app)
├ ƒ /[siteLocale]/[sitePath]/faq/[slug]
├ ƒ /[siteLocale]/[sitePath]/faq/topic/[topic]
├ ● /[siteLocale]/[sitePath]/pricing
...
ƒ  (Dynamic)  server-rendered on demand
●  (SSG)      prerendered as static HTML (uses generateStaticParams)
```

Un `ƒ` en una página pública de contenido es la señal de alarma. Cada uno de esos renders leía el contenido de la FAQ, montaba la página con todos sus componentes y la serializaba: de 0,5 a 1,2 segundos de CPU. Dos vCPU a un segundo por petición aguantan unas dos peticiones por segundo. El scraper mandaba cuatro.

## La solución: un generateStaticParams vacío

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

![Diagrama: antes, cada petición renderiza la página con 0,5 a 1,2 segundos de CPU, así que unas 2 peticiones por segundo llenan los 2 vCPU. Después de añadir generateStaticParams que devuelve un array vacío más revalidate, la primera petición de un slug se renderiza una vez y se guarda (MISS), y las siguientes se sirven desde el HTML en caché en unos 24 ms (HIT), que se refresca en segundo plano tras el revalidate.](https://cdn.prosamik.com/blogs/nextjs-dynamic-routes-503-scraper-coolify/dynamic-vs-on-demand-isr-20261204.svg)

Qué hace esto:

- **En el build** no se prerenderiza nada, así que el build no se vuelve más lento. Eso importa con nueve idiomas y cientos de entradas de FAQ.
- **En la primera petición** de un slug, Next.js renderiza la página y guarda el resultado.
- **En las siguientes** se sirve la página guardada. Pasados `revalidate` segundos, el siguiente visitante sigue recibiendo la copia guardada mientras Next.js la vuelve a renderizar en segundo plano.
- **Los slugs nuevos** siguen funcionando sin redeploy, porque `dynamicParams` vale `true` por defecto. Sigue llamando a `notFound()` para los slugs que no existen.

Añadí el mismo export a las cuatro rutas de contenido que no lo tenían: la entrada de FAQ, el tema de FAQ, el post del blog y la subpágina del blog.

### Por qué no construir todas las páginas en el deploy

Puedes devolver todos los slugs desde `generateStaticParams`. Con nueve idiomas y unos cientos de entradas son miles de páginas renderizadas en cada deploy, y mis builds ya corren en el mismo servidor pequeño. El array vacío traslada el coste a la primera visita de cada página, una vez por ventana de revalidate. Las páginas que nadie visita no cuestan nada.

Si tienes un puñado de páginas muy populares, devuelve solo esas y deja el resto al cacheo bajo demanda.

## La otra forma de que una ruta siga siendo dinámica: fetches con no-store

Otras dos páginas eran dinámicas por un motivo distinto. La página de descargas pedía la última versión a una API con `cache: 'no-store'` y tenía `export const dynamic = 'force-dynamic'` arriba. La página de la oferta leía una oferta de la base de datos. Cualquiera de las dos hace que toda la ruta se renderice en cada petición.

Quité `force-dynamic` y envolví la llamada de datos:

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

`unstable_cache` guarda el resultado de la función durante cinco minutos, así que la ruta puede cachearse y la información de la versión nunca tiene más de cinco minutos de antigüedad.

Sigue valiendo una regla: una página que lee `cookies()` o `headers()` es dinámica hagas el export que hagas. Deja la interfaz específica de cada usuario en componentes cliente que hagan fetch después de cargar, y mantén el render del servidor igual para todos los visitantes.

## Comprobar la solución

Primero, la salida del build. Tras el cambio, las mismas rutas mostraban `●`:

```text
├ ● /[siteLocale]/[sitePath]/faq/[slug]
├ ● /[siteLocale]/[sitePath]/faq/topic/[topic]
```

Después, en producción, pide una página dos veces:

```bash
curl -s -o /dev/null -D - https://example.com/faq/some-question | grep -i -E 'x-nextjs-cache|cache-control'
curl -s -o /dev/null -D - https://example.com/faq/some-question | grep -i -E 'x-nextjs-cache|cache-control'
```

La primera respuesta dice `MISS` y la segunda `HIT`. En el log de Traefik, la página de FAQ en caché tardó unos 24 ms, frente a los 500 a 1.200 ms de antes.

Desde entonces no ha habido más 503 por las FAQ. El scraper sigue pasando, pero ahora recibe HTML en caché.

## Lo que todavía quiero cambiar

La caché arregló la causa. Estos son los puntos débiles que me enseñó la caída, en el orden en que los haría.

| Punto débil | Lo que vi | Cambio |
| --- | --- | --- |
| Los builds corren en el servidor de producción | Un deploy dejó la máquina al 96 % de CPU y con 7,8 de 8 GB de RAM durante 40 minutos | Añadir un servidor de build aparte en Coolify, o hacer el build en CI y descargar la imagen |
| Sin límites de contenedor | La app y el build compiten por la misma CPU | Poner límites de CPU y memoria a la app en Coolify |
| Sin nada delante | Todas las peticiones del scraper llegan al servidor | Poner delante el proxy de Cloudflare con una regla de rate limit en las rutas de contenido |
| La base de datos está a 130 ms | Cada consulta de sesión cuesta un viaje de ida y vuelta | Cachear la sesión en una cookie (`cookieCache` de Better Auth) y acercar la base de datos más adelante |
| Healthcheck con un solo contenedor | Un proceso bloqueado significa caída total | Correr dos réplicas cuando el servidor tenga margen |

Si antes quieres depurar un build lento en tu propia máquina, [esta guía](/blogs/debug-failed-coolify-deploy-builds-locally) explica cómo ejecutar el build de Coolify en local.

## Solución de problemas

| Síntoma | Causa probable | Solución |
| --- | --- | --- |
| La ruta sigue mostrando `ƒ` tras añadir `generateStaticParams` | La página lee `cookies()`, `headers()` o `searchParams` | Mueve esa lógica a un componente cliente |
| La ruta sigue en `ƒ` y no usas cookies | Hay un fetch con `no-store` o un `force-dynamic` en algún punto del árbol | Envuelve la llamada de datos en `unstable_cache` y quita `force-dynamic` |
| Falta la cabecera `x-nextjs-cache` | La respuesta la sirvió una caché de proxy o CDN, o la ruta es dinámica | Revisa primero la salida del build |
| Las páginas muestran contenido viejo | `revalidate` es muy largo | Bájalo, o llama a `revalidatePath` desde el webhook de tu CMS |
| 503 con 0 reinicios | El healthcheck falla bajo carga | Busca la ruta cara en el access log |

## Preguntas frecuentes

### ¿Qué hace generateStaticParams cuando devuelve un array vacío?
Le dice a Next.js que no prerenderice ninguna página en el build, pero que cachee cada página después de su primera petición. Combinado con `revalidate`, te da ISR bajo demanda para cada slug.

### ¿Por qué mi ruta dinámica de Next.js no se cachea aunque tenga revalidate?
En el App Router, un segmento dinámico sin `generateStaticParams` se renderiza en cada petición, así que `revalidate` no tiene efecto. Añade el export, aunque sea con un array vacío, y comprueba que la ruta muestre `●` en la salida del build.

### ¿Por qué Coolify muestra el 503 "Site not available" si mi contenedor está corriendo?
Traefik devuelve esa página cuando no hay ningún contenedor sano al que enrutar. Si el contenedor no se ha reiniciado, lo más probable es que el healthcheck falle porque la app está demasiado ocupada para responder, a menudo por peticiones que consumen mucha CPU.

### ¿Cómo encuentro qué ruta consume más CPU en Coolify?
Lee el access log de Traefik en el host y suma el campo `Duration` por ruta. La familia de rutas con el mayor tiempo total de petición es la primera que debes mirar.

### ¿Puedo bloquear por IP a un scraper con proxies residenciales?
Realmente no. Cada petición llega desde una conexión doméstica distinta. La caché hace que las peticiones salgan baratas, y un rate limit en el edge o una comprobación anti-bots es la siguiente capa.

## Siguientes pasos

- Protege las rutas de API que cuestan dinero, no solo las páginas: [Protege las rutas de API de Next.js con Cloudflare Turnstile invisible](/blogs/protect-nextjs-api-routes-cloudflare-turnstile).
- Lee los logs de tu app en Coolify: [Logs de Next.js en Coolify](/blogs/nextjs-logs-in-coolify).
- Haz que los deploys sean seguros: [Healthchecks para Next.js en Coolify](/blogs/coolify-healthcheck-nextjs-docker-railpack).

Cuando tus páginas de contenido estén en caché y vuelen, [Rankizz](rankizz:inline-guide-tracking) puede seguir si posicionan en Google y si las citan los buscadores con IA.
