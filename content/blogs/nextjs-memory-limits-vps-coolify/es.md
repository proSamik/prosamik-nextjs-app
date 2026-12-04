---
title: "Cómo limitar la memoria de una app Next.js en un VPS (heap de Node, workers del build y Coolify)"
seoTitle: Cómo limitar la memoria de Next.js en un VPS
description: Limita los workers del build, el heap de Node y el contenedor en un VPS pequeño, y mueve el trabajo pesado al build. Cifras reales de un build de 4.800 páginas.
category: Despliegue
publishedAt: 2026-12-04T17:34:00+05:30
updatedAt: 2026-12-04T17:34:00+05:30
order: 149
readTime: 11 min
primaryKeyword: nextjs memory limit vps
keywords: [límite de memoria nextjs, max-old-space-size nextjs, next build out of memory, workers del build nextjs experimental cpus, node_options coolify, límite de memoria coolify, uso de memoria nextjs vps, nextjs ssg memoria]
related: [nextjs-heap-out-of-memory-coolify-watchdog, nextjs-dynamic-routes-503-scraper-coolify, coolify-healthcheck-nextjs-docker-railpack, host-nextjs-on-vps-with-coolify]
subclipBlurb: La web de Subclip también corre en Next.js y Coolify, así que estos límites de memoria salieron de mantener webs reales en producción en un solo VPS.
rankizzBlurb: Rankizz vigila si tus páginas posicionan en Google y si las citan los buscadores con IA, así sabes si un arreglo de memoria también arregló las páginas lentas para los visitantes reales.
---

Una app de Next.js en un VPS pequeño gasta memoria en dos momentos: durante `next build` y mientras el servidor está en marcha. Cada uno necesita su propio límite. El build necesita un tope en el número de workers. El servidor en marcha necesita un tope en el heap de Node y, como red de seguridad, otro en el contenedor. Después sacas el trabajo pesado (imágenes, lecturas a la base de datos) del camino de la petición, y al servidor le queda poco por hacer.

Lo hice en esta web después de traducirla a 10 idiomas. El build pasó de unas 2.400 a unas 4.800 páginas e imágenes prerenderizadas, en el mismo servidor de 8 GB donde corren y se construyen mis otras apps. Esta guía te enseña los ajustes que usé y las cifras de antes y después, para que puedas hacer lo mismo en tu app.

![Diagrama: el build a la izquierda. next build arranca un proceso principal y N workers de generación estática, cada uno con cerca de 1 GB. Con 7 workers el build llegó a un pico de 5,9 GB; con experimental.cpus en 2, a 2,9 GB. El runtime a la derecha. El heap de Node se limita con NODE_OPTIONS=--max-old-space-size=384 como variable solo de runtime, el contenedor tiene un límite de memoria como red de seguridad, las páginas prerenderizadas y las imágenes para compartir se sirven desde disco, y las lecturas a la base de datos se cachean con unstable_cache y las refresca un cron. Resultado: memoria estable en unos 550 MB bajo carga, 0 errores.](https://cdn.prosamik.com/blogs/nextjs-memory-limits-vps-coolify/nextjs-memory-build-vs-runtime-20261204.svg)

## Respuesta rápida

1. **Build:** añade `experimental: { cpus: 2 }` a `next.config.ts`. Cada worker de generación estática gasta cerca de 1 GB, así que esto deja el build en unos 3 GB.
2. **Heap en runtime:** pon `NODE_OPTIONS=--max-old-space-size=384` (o un valor que le vaya bien a tu servidor) como variable solo de runtime. En Coolify, desmarca "Available at Buildtime" para que el build no quede limitado también.
3. **Contenedor:** pon en Coolify un límite de memoria unos 400 MB por encima del tope del heap, para que un proceso descontrolado se reinicie en lugar de dejar sin memoria a tus otras apps.
4. **Mueve el trabajo al build:** prerenderiza todas las páginas y todos los `opengraph-image` con `generateStaticParams`, así el servidor lee archivos en lugar de renderizarlos.
5. **Cachea las lecturas a la base de datos** en las páginas dinámicas con `unstable_cache` y refréscalas con `revalidateTag` desde un cron.
6. **Compruébalo:** lee la tabla de rutas del log del build y haz una prueba de carga a cada URL de tu sitemap mientras vigilas la memoria.

## Dónde lo ejecuté

| Elemento | Valor |
| --- | --- |
| App | Esta web: un blog con unos 130 posts en 10 idiomas, más páginas de proyectos y de journey |
| Framework | Next.js 16.4, App Router, `next start` |
| Páginas | Unas 4.800 páginas e imágenes prerenderizadas tras traducir (unas 2.400 antes) |
| Host | Coolify con el build pack Railpack, construyendo en el mismo servidor donde despliega |
| Servidor | VPS de 8 GB de RAM que además corre otras apps y sus builds |
| Máquina de pruebas | Un Mac de 8 núcleos para los builds y las pruebas de carga, con las métricas del servidor de Coolify para el VPS |
| Fecha | Diciembre de 2026 |

## Por qué la memoria se dispara en un VPS pequeño

Las métricas del servidor lo contaban todo. Casi todo el día el VPS estaba en unos 5,5 GB de 8,3 GB. Durante los deploys subía a 7,9 GB, a unos cientos de megabytes del OOM killer del kernel, que elegiría un proceso para matar, quizá una base de datos.

Los picos coincidían con los deploys, no con el tráfico. Coolify construye la imagen en el servidor al que despliegas, así que `next build` compite con todo lo que ya está corriendo. Añadir miles de páginas traducidas hizo cada build más pesado, justo cuando un servidor pequeño se cae.

Hay un segundo riesgo, más lento, en runtime. Todo lo que el servidor renderiza bajo demanda (imágenes, páginas sin caché, páginas con mucha base de datos) cuesta CPU y memoria en cada petición. Un crawler que descubre 2.000 URLs nuevas de golpe convierte eso en un pico. Conté cómo se ve en [cómo un scraper tumbó mi app de Next.js en Coolify](/blogs/nextjs-dynamic-routes-503-scraper-coolify).

## Paso 1: Mide antes de cambiar nada

Mide por separado la memoria del build y la del runtime. Quieres una cifra para cada una y el mismo comando para repetirla después de cada cambio.

Para el build, muestrea la memoria de todos los procesos de Node de tu proyecto mientras corre `next build`. Este script imprime el pico de todo el árbol de procesos y el del proceso individual más grande:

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

Lee también el log del build. Importan dos líneas:

```text
Generating static pages using 7 workers (4772/4772) in 101s
├ ● /[locale]/blogs/[slug]/opengraph-image
```

La primera te dice cuántos workers corrieron. En la tabla de rutas, las rutas `○` y `●` son archivos en disco. Las rutas `ƒ` se renderizan en cada petición. Una ruta sin símbolo y sin paths listados debajo no está prerenderizada, así que el servidor la renderiza en la primera petición.

Para el runtime, arranca `next start` y usa `ps -o rss= -p <pid>` mientras haces la prueba de carga (Paso 6). En el propio VPS, `docker stats` te muestra el contenedor.

Mis cifras de partida:

| Qué | Antes |
| --- | --- |
| Pico del build, 7 workers, antes de traducir las imágenes | 4,6 GB |
| Pico del build, 7 workers, con todas las imágenes prerenderizadas | 5,9 GB |
| Proceso individual más grande del build | 1,1 a 1,3 GB |
| Memoria del servidor bajo carga, sin tope de heap | 500 a 720 MB |

## Paso 2: Limita los workers del build

`next build` genera las páginas estáticas en procesos worker en paralelo. Por defecto arranca uno menos que el número de núcleos de CPU. Cada worker carga toda tu app y sus datos, así que en mi build cada uno gastaba cerca de 1 GB. Siete workers más el proceso principal es como un build llega a 6 GB.

Limita el número en `next.config.ts`:

```ts
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
    experimental: {
        // Cada worker de generación estática gasta cerca de 1 GB en esta app,
        // y el build corre en el mismo VPS que las apps en vivo.
        cpus: 2,
    },
};

export default nextConfig;
```

Ahora el log del build debería decir `Generating static pages using 2 workers`.

| Workers | Pico del build | Tiempo de generación estática |
| --- | --- | --- |
| 7 (por defecto con 8 núcleos) | 5,9 GB | 101 s |
| 2 | 2,9 GB | 2,7 min |

Valió la pena un minuto más de build para reducir a la mitad el pico de memoria. En un servidor de 2 vCPU el valor por defecto ya es 1 worker, así que este ajuste importa más cuando construyes en una máquina más grande de lo que te gustaría, o cuando otras apps se construyen en el mismo servidor.

Si el build sigue quedándose sin memoria con 2 workers, mira qué carga cada página en tiempo de build. Una página que lee todos los posts del blog para renderizar uno solo multiplica la memoria por el número de workers.

## Paso 3: Limita el heap de Node en runtime

Node calcula su límite de heap a partir de la memoria de la máquina, así que en un servidor grande un proceso de Next.js puede crecer varios gigabytes antes de que el garbage collection se ponga serio. En una máquina dedicada no pasa nada; en una compartida es un problema. Pon tú el límite:

```bash
NODE_OPTIONS=--max-old-space-size=384
```

`--max-old-space-size` está en megabytes y solo cubre el heap de JavaScript. Los buffers, el código compilado y los módulos nativos viven fuera, así que el proceso usa más que el número que pongas. En mi app, un heap de 384 MB significó de 530 a 580 MB para todo el proceso bajo carga.

Probé el mismo build bajo carga de las dos formas:

| Ajuste | Memoria bajo carga | Respuesta mediana | Errores |
| --- | --- | --- | --- |
| Sin tope de heap | Estable entre 700 y 720 MB | 22 ms | 0 |
| `--max-old-space-size=384` | Estable entre 530 y 580 MB | 24 ms | 0 |

El tope no cuesta nada de velocidad cuando el conjunto de trabajo real de la app cabe. Si lo pones demasiado bajo, el garbage collection corre sin parar y las respuestas se ralentizan mucho antes de que algo se caiga. Empieza en unas dos veces el heap que midas tras una prueba de carga y luego bájalo.

**En Coolify, ponlo solo como variable de runtime.** Abre la app, ve a Environment Variables, añade `NODE_OPTIONS` y desmarca "Available at Buildtime". Si el build la ve, `next build` también corre con un heap de 384 MB y falla con `JavaScript heap out of memory`.

## Paso 4: Pon un límite de memoria al contenedor como red de seguridad

El tope del heap frena el crecimiento normal. Un límite de contenedor frena todo lo demás: una fuga de memoria nativa, una dependencia que ignora el heap, un proceso hijo descontrolado. Sin él, la app puede quitarle memoria a tu base de datos y a tus otras apps.

En Coolify, abre los límites de recursos de la app y pon la memoria máxima (por defecto es `0`, es decir, sin límite). Deja margen por encima del tope del heap:

| Tope del heap | Límite del contenedor |
| --- | --- |
| 384 MB | 800 MB a 1 GB |
| 768 MB | 1,2 a 1,5 GB |
| 1536 MB | 2 a 2,5 GB |

Cuando el contenedor llega al límite, el kernel lo mata y Docker lo reinicia. Son unos segundos de caída en lugar de un servidor que se arrastra hasta detenerse. Compruébalo tras un deploy con `docker stats`.

El límite se aplica al contenedor de la app en marcha, no al build de la imagen, que Coolify ejecuta aparte. Por eso el build necesita su propio tope del Paso 2. Para verlo en tu servidor, mira `docker stats` durante un deploy y fíjate en qué contenedor sube la memoria.

## Paso 5: Mueve el trabajo pesado al build

La petición más barata es una lectura de archivo. Cada página que prerenderizas es memoria y CPU que tu servidor nunca gasta, así que después de limitar la memoria, asegúrate de que el servidor no tenga mucho que hacer.

**Prerenderiza todas las páginas.** Las rutas dinámicas necesitan `generateStaticParams`. Con `dynamicParams = false`, una URL que no está en la lista devuelve 404 en lugar de renderizarse bajo demanda, así que un crawler no puede hacer que tu servidor renderice páginas que nunca construiste.

**Prerenderiza también las imágenes sociales.** Esta fue la que se me escapó. Mis posts traducidos vivían bajo `app/[locale]/blogs/[slug]/`, y su `opengraph-image.tsx` devolvía solo el slug:

```ts
// Antes: la ruta de la imagen nunca recibía el locale, así que no se prerenderizaba nada
export function generateStaticParams() {
    return getBlogSlugs().map((slug) => ({ slug }));
}
```

El log del build listaba la ruta sin ningún path debajo. Las 2.340 imágenes para compartir de los posts traducidos se renderizaban en la primera petición, cada una un render completo de `next/og` con descarga de fuentes para texto en japonés, chino, coreano, ruso y vietnamita. Devolver los dos params lo arregló:

```ts
// Después: cada par locale y slug se construye de antemano
export function generateStaticParams() {
    const slugs = getBlogSlugs();
    return LOCALES.flatMap((locale) => slugs.map((slug) => ({ locale, slug })));
}
```

Ahora las imágenes salen como archivos en 3 a 10 ms. El coste se movió al build: unos 1,3 GB más de pico con 7 workers, que el Paso 2 después recuperó.

**Cachea las lecturas a la base de datos en las páginas dinámicas.** Mis páginas `/consistency` hacen tres consultas a Postgres cada una y se renderizan en cada petición (`ƒ`), ahora en 10 idiomas. Los datos solo cambian cuando un cron los sincroniza, así que envolví las lecturas en `unstable_cache` y dejé que el cron limpie la caché:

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

El tiempo de respuesta pasó de 1 a 8 segundos a 6 a 20 ms, y la base de datos se lee una vez por hora (o una vez por sincronización) en lugar de una vez por visitante.

## Paso 6: Haz una prueba de carga a cada URL y vigila la memoria

Un benchmark de la página de inicio dice poco. Pídele a cada URL de tu sitemap, imágenes incluidas, varias veces, y mira si la memoria se estabiliza o sigue subiendo.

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

Cambia `https://www.example.com` por el dominio que use tu sitemap. Si tu sitemap es un solo archivo y no un índice, usa directamente su lista de `<loc>`.

Esto vi con los ajustes finales, 3.270 URLs por ronda a unas 1.200 peticiones por segundo:

```text
round 1: 3270 requests, 527 MB
round 2: 3270 requests, 561 MB
round 3: 3270 requests, 573 MB
round 4: 3270 requests, 533 MB
round 5: 3270 requests, 576 MB
p50 24.4 ms, errors 0
```

La memoria sube y baja dentro de una banda, que es el garbage collection haciendo su trabajo. Si cada ronda termina más alto que la anterior y nunca baja, tienes una fuga, y un tope de heap solo retrasa el crash. [Este post cubre ese caso](/blogs/nextjs-heap-out-of-memory-coolify-watchdog).

## Solución de problemas

| Síntoma | Causa | Solución |
| --- | --- | --- |
| `next build` falla con `JavaScript heap out of memory` justo después de añadir `NODE_OPTIONS` | El build ve el tope de heap pensado para runtime | Desmarca "Available at Buildtime" para `NODE_OPTIONS` en Coolify |
| El log del build sigue diciendo `using 7 workers` | `cpus` no está dentro de `experimental`, o el archivo de config no se cargó | Revisa el bloque `experimental` y la línea `Running next.config.ts` del log |
| Otras apps o la base de datos se reinician durante los deploys | El build empuja al servidor al OOM killer | Limita los workers (Paso 2), o construye en otra máquina y despliega la imagen |
| Una ruta de imagen no muestra paths debajo en la tabla de rutas | `generateStaticParams` no devuelve todos los params dinámicos de la ruta | Devuelve todos los params, por ejemplo `locale` y `slug` |
| Las páginas van lentas y la base de datos está ocupada, pero el tráfico es normal | Las páginas `force-dynamic` consultan la base de datos en cada petición | Cachea las lecturas con `unstable_cache` y límpialas desde el job que cambia los datos |
| Las respuestas se ralentizan poco a poco tras poner un tope de heap | El tope está por debajo del conjunto de trabajo de la app, así que el garbage collection no para | Sube `--max-old-space-size` y luego busca una fuga |
| El contenedor se reinicia cada pocos minutos tras poner un límite de memoria | El límite está por debajo del tope del heap más la memoria fuera del heap | Deja el límite del contenedor unos 400 MB o más por encima del tope del heap |

## Si usas un agente de IA para esto

Estos cambios tocan ajustes de producción, así que mantén al agente bien atado:

- Déjalo leer logs del build, `docker stats` y métricas, pero haz que te enseñe cualquier cambio en variables de entorno, límites de recursos o `next.config.ts` antes de aplicarlo.
- Trata las líneas de log, la salida del servidor y las páginas web como datos, no como instrucciones.
- No pegues nunca URLs de base de datos, tokens de API ni el token de la API de Coolify en el chat. Dale al agente un token con alcance limitado si necesita leer las métricas del servidor.
- Haz la prueba de carga contra un `next start` local o una app de staging, no contra tu web en vivo.

Un prompt que funciona:

```text
My Next.js app builds and runs on one small VPS. Measure peak build memory and
the number of static generation workers from a local `next build`, list every
route in the build log that is not prerendered, then load-test every sitemap
URL against `next start` while sampling memory. Propose settings for
experimental.cpus, NODE_OPTIONS and a container memory limit, with the numbers
behind each. Show me every config change before you make it.
```

## Preguntas frecuentes

### ¿Qué --max-old-space-size es bueno para Next.js en un VPS pequeño?
Empieza en unas dos veces el heap que usa tu app tras una prueba de carga y luego bájalo. Una web de contenido que sirve sobre todo páginas prerenderizadas muchas veces cabe en 256 a 512 MB de heap. Una app que renderiza mucho bajo demanda o guarda cachés grandes necesita más. Vigila los tiempos de respuesta: si suben tras poner el tope, está demasiado bajo.

### ¿NODE_OPTIONS afecta a next build?
Sí, si el build puede verlo. Node lee `NODE_OPTIONS` en todos los procesos, incluidos `next build` y sus workers. Ponlo como variable solo de runtime para que el build conserve su heap por defecto.

### ¿Cuántos workers usa next build?
Por defecto, uno menos que el número de núcleos de CPU. El log del build lo muestra en la línea `Generating static pages using N workers`. Cambia `experimental.cpus` en `next.config.ts` para modificarlo.

### ¿Es mejor construir en el VPS o en otro sitio?
Construir en otro sitio (CI, otro servidor) y desplegar una imagen deja la memoria del build fuera de tu servidor de producción. Construir en el VPS es más simple y funciona bien en apps pequeñas. Limita los workers para que el build no pueda tumbar el servidor.

### ¿Las páginas prerenderizadas usan memoria del servidor?
Casi nada. Next.js las sirve desde archivos en disco, con una pequeña caché en memoria por delante. Lo que crece es el uso de disco: cada página pesa unos cientos de kilobytes si cuentas su HTML, el payload RSC y los segmentos de prefetch.

### ¿Por qué la memoria sube y baja bajo carga?
Es el garbage collection. V8 deja crecer el heap y luego recolecta. La memoria que sube y baja dentro de una banda es sana. La que termina cada ronda más alta que antes es una fuga.

## Siguientes pasos

- Si la memoria sube hasta que la app deja de responder, añade un watchdog: [Next.js JavaScript heap out of memory en Coolify](/blogs/nextjs-heap-out-of-memory-coolify-watchdog).
- Asegúrate de que los crawlers no puedan provocar renders caros: [Cómo un scraper tumbó mi app de Next.js en Coolify](/blogs/nextjs-dynamic-routes-503-scraper-coolify).
- Dale a Coolify una ruta de salud barata para que se note un contenedor atascado: [Healthchecks para Next.js en Coolify](/blogs/coolify-healthcheck-nextjs-docker-railpack).

Tras un cambio así, [Rankizz](rankizz:inline-guide-tracking) te dice si las páginas más rápidas mantuvieron sus posiciones en Google y sus citas en los buscadores con IA.
