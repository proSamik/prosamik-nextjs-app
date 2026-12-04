---
title: Cómo renderizar videos de Remotion y HyperFrames en Cloudflare Containers (alternativa a Remotion Lambda)
seoTitle: Renderiza videos de Remotion en Cloudflare Containers
description: Renderiza código de Remotion y HyperFrames en Cloudflare Containers: un Worker, un Durable Object por trabajo, renders por chunks con Chromium, ffmpeg y R2.
category: Despliegue
publishedAt: 2026-12-01T06:28:31+05:30
updatedAt: 2026-12-01T06:28:31+05:30
order: 130
readTime: 17 min
primaryKeyword: remotion cloudflare containers
keywords: [remotion cloudflare containers, alternativa a remotion lambda, render en la nube hyperframes, renderizar remotion en cloudflare, durable objects renderizado de video, renderizado de video distribuido por chunks, ffmpeg concat sin recodificar, url firmada de descarga r2, remotion renderizado en servidor con docker]
related: [cloudflare-containers-vs-aws-lambda-video-rendering, self-healing-parallel-video-chunk-rendering, mobile-video-editor-rendering-native-webkit-cloud, nextjs-cloudflare-r2-cdn-wrangler]
subclipBlurb: Subclip es un editor de video de escritorio cuyas líneas de tiempo mezclan metraje, capas de Remotion y de HyperFrames, y este diseño en Cloudflare es como renderiza proyectos largos en la nube.
rankizzBlurb: Rankizz mide si guías técnicas largas como esta posicionan en Google y se citan en la búsqueda con IA, con una app web, una API REST y un servidor MCP.
---

Puedes renderizar código de video de Remotion y HyperFrames en Cloudflare Containers en lugar de AWS Lambda. Un Worker recibe la petición, un Durable Object por trabajo planifica el reparto y varias instancias de contenedor renderizan cada una un rango de fotogramas con Chromium y ffmpeg. Después, una instancia une los chunks sin recodificar, el MP4 final va a R2 y el usuario lo descarga con una URL firmada, sin costo de egress.

Esta guía es para quienes escriben video como código, a menudo con un agente de IA que usa las skills de Remotion o HyperFrames, y quieren un render en la nube de su propio código en su propia cuenta de Cloudflare. Sale de un proyecto real: lo diseñé y lo medí para el renderizador en la nube de mi editor de escritorio, Subclip, y luego publiqué la versión genérica en un repo público, [render-remotion-hyperframes-cloudflare](https://github.com/proSamik/render-remotion-hyperframes-cloudflare). Cada número de abajo sale del README de ese repo o de mis propias pruebas, y te aviso de cuál.

Los bloques de código de aquí son cortos y simplificados a propósito. El código completo y probado está en el repo.

![Diagrama: tu app o una CLI envía POST /renders a un Worker de Cloudflare, que comprueba el secreto compartido y crea un Durable Object RenderJob por trabajo. El Durable Object ejecuta una alarma cada 1,5 segundos y asigna chunks de rangos de fotogramas a las instancias de contenedor 1 a N, cada una con Chromium y ffmpeg y renderizando hasta 3 chunks a la vez. Los contenedores suben los chunks con un SHA-256 a R2. Una instancia de stitch descarga los chunks de R2, los une con ffmpeg concat y -c copy, y sube final.mp4 a R2. La app descarga el archivo de R2 con una URL de descarga firmada.](https://cdn.prosamik.com/blogs/remotion-hyperframes-cloudflare-containers/render-architecture-20261201.svg)

## Respuesta rápida

1. Mete tu bundle de Remotion o tu proyecto de HyperFrames en una imagen Linux con Chromium, ffmpeg y fuentes abiertas. La imagen solo acepta el nombre de una composición y sus props de entrada, nunca código de usuarios.
2. Pon delante un Worker que compruebe un secreto y pase cada render a su propio Durable Object (`idFromName(renderId)`).
3. El Durable Object pide a un contenedor la duración y la tasa de fotogramas, corta el video en rangos iguales de fotogramas, arranca N instancias y las consulta cada 1,5 segundos con una alarma.
4. Cada instancia renderiza sus rangos a chunks H.264 (`renderMedia()` de Remotion con un `frameRange`, o el renderizador distribuido de HyperFrames) y los sube a R2 con un SHA-256.
5. Una instancia une los chunks con ffmpeg en modo stream copy (`combineChunks()` de Remotion lo hace por ti), sube el MP4 a R2 y el Worker devuelve una URL de descarga firmada.

```bash
# from a clone of the public repo
git clone https://github.com/proSamik/render-remotion-hyperframes-cloudflare
cd render-remotion-hyperframes-cloudflare && npm run setup
npm run local:remotion   # examples/remotion-only/out/local.mp4, no Cloudflare account needed
```

Deberías ver `out/local.mp4` con la composición de ejemplo. Esa ejecución local usa el mismo código de coordinación que la de la nube, así que es la forma más barata de comprobar tu composición antes de desplegar.

## Con qué lo probé

| Elemento | Valor |
| --- | --- |
| Plataforma | Cloudflare Workers Paid, Containers, Durable Objects, R2 |
| Tipo de instancia | `standard-4` (4 vCPU, 12 GiB de memoria, 20 GB de disco) |
| Versiones | Remotion 4.0.530, HyperFrames 0.9.103, wrangler 4.169.0 |
| Salida | 1920x1080, 30 fps, MP4 H.264 |
| Contenido de prueba | Los ejemplos pequeños del repo y un proyecto mixto de 1:44:00 (metraje, HyperFrames, Remotion, 3D) |
| Equipo de pruebas local | Mi Mac, y un equipo Linux con la misma imagen de Docker |
| Fecha | Noviembre de 2026 |

## Por qué no usar simplemente Remotion Lambda

Remotion Lambda es el camino que mantiene Remotion y es una buena opción por defecto. Busqué otra cosa por tres motivos.

- **HyperFrames y Remotion en un solo sitio.** Las líneas de tiempo de mi editor mezclan los dos. Lambda renderiza Remotion; HyperFrames tiene sus propias herramientas para Lambda y Cloud Run. Yo quería un único servicio que renderice cualquiera de los dos, o ambos en el mismo video.
- **Descargas.** S3 cobra por los datos que salen. R2 no. Para un video final de 8 GB, son unos 0,67 USD por descarga en S3 a 0,09 USD por GB, y 0 USD en R2.
- **Control de la imagen.** En Cloudflare elijo el navegador, el backend de GL por chunk, las fuentes y ffmpeg. Lambda obliga a usar GL por software (`swangle`) en Remotion, lo que sale más caro en escenas 3D.

Los compromisos son reales y el post de comparación los cubre: [Cloudflare Containers vs AWS Lambda para renderizar video](/blogs/cloudflare-containers-vs-aws-lambda-video-rendering). En resumen: el costo de cómputo es casi un empate, Lambda arranca más rápido y en Cloudflare la coordinación la operas tú.

## Cómo encajan las piezas

Son cuatro partes y cada una tiene un solo trabajo.

| Parte | Trabajo | Dónde vive |
| --- | --- | --- |
| Worker | Comprueba el secreto, enruta las llamadas a `/renders` y firma las URL de descarga | Edge de Cloudflare |
| Durable Object RenderJob | Uno por render. Guarda el estado del trabajo, planifica los chunks, arranca y consulta instancias y reencola los fallos | Una ubicación, con almacenamiento SQLite |
| Instancias de contenedor | Cada una ejecuta un pequeño servidor de tareas que renderiza chunks con Chromium y ffmpeg y los sube | Cloudflare Containers |
| Bucket de R2 | Chunks, el MP4 final y las entradas | R2 |

La diferencia importante respecto a Lambda es que el coordinador es un objeto real con estado. En Lambda nada coordina las funciones, así que el código de Remotion para Lambda lo monta con archivos en S3 y polling. Aquí el estado del trabajo vive en el Durable Object, junto a las instancias que consulta.

## Paso 1: crea una imagen de render con fuentes

La imagen del contenedor es de donde salen casi todos los bugs de "se veía distinto en mi Mac". Un contenedor solo tiene las fuentes que instala su imagen, y la documentación de Docker de Remotion lo dice claro: "If no font is installed, text renders invisibly without an error."

Instala una base abierta y entrega como archivos del proyecto las fuentes que necesite tu diseño.

```dockerfile
# examples/remotion-only/Dockerfile (simplified on purpose)
FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends \
      ffmpeg dumb-init \
      fonts-liberation fonts-noto-core fonts-noto-color-emoji \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY bundle/ ./bundle/          # your Remotion bundle or HyperFrames project, baked in
COPY server/ ./server/          # the task server
ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "server/index.mjs"]
```

Qué te da cada paquete de fuentes:

| Paquete | Qué aporta |
| --- | --- |
| `fonts-liberation` | Mismos anchos que Arial, Times New Roman y Courier New, así que el texto en `sans-serif` se parte igual |
| `fonts-noto-core` | Noto Sans y Serif para muchos alfabetos |
| `fonts-noto-color-emoji` | Emoji |
| `fonts-noto-cjk` (opcional, unos 90 MB) | Chino, japonés, coreano |

Las fuentes propietarias como Arial Black, Impact o SF Pro no se pueden copiar a un servidor por sus licencias. En mi editor cambié la fuente de subtítulos por defecto de Arial Black a Archivo Black (una familia abierta de Google) justo por esto, para que los proyectos nuevos se vean igual en el escritorio y en la nube.

En Remotion, carga los archivos de fuente desde `public/` y bloquea el primer fotograma hasta que estén listos con `delayRender()` y `continueRender()`. Cada chunk corre en su propio navegador, así que cada chunk vuelve a cargar la fuente. En HyperFrames, declara el archivo con `@font-face` en el proyecto.

`dumb-init` también importa. Cloudflare envía `SIGTERM` antes de parar una instancia, y `dumb-init` se lo pasa a Node para que el servidor de tareas mate sus procesos de render y salga limpio.

Mantén la imagen pequeña. La imagen de Remotion del repo pesa 334 MB comprimida. El tiempo de descarga de la imagen es el caso lento en un arranque en frío (el Paso 6 trae los números).

## Paso 2: configura el Worker, el Durable Object y el contenedor

Un solo `wrangler.jsonc` lo describe todo. Pon tus propios nombres; estos son de ejemplo.

```jsonc
// examples/remotion-only/wrangler.jsonc (simplified on purpose)
{
  "name": "my-render",
  "main": "src/worker.ts",
  "compatibility_date": "2026-11-01",
  "containers": [
    { "class_name": "RenderInstance", "image": "./Dockerfile", "instance_type": "standard-4" }
  ],
  "durable_objects": {
    "bindings": [
      { "name": "RENDER_JOB", "class_name": "RenderJob" },
      { "name": "RENDER_INSTANCE", "class_name": "RenderInstance" }
    ]
  },
  "migrations": [{ "tag": "v1", "new_sqlite_classes": ["RenderJob", "RenderInstance"] }],
  "r2_buckets": [{ "binding": "RENDERS", "bucket_name": "my-bucket" }],
  "vars": { "MAX_INSTANCES_PER_RENDER": "4" }
}
```

Dos detalles que me costaron tiempo:

- El repo usa la API de contenedores de Durable Objects con la política de planificación `durable_object`, que Cloudflare llama beta pública. La clase `Container` más antigua de `@cloudflare/containers` aparece como obsoleta en la documentación de Cloudflare a noviembre de 2026. Revisa la documentación actual antes de copiar un ejemplo viejo.
- Con esa API, un tamaño de instancia personalizado va dentro de `instance`: `ctx.container.start({ instance: { vcpu, memoryMib, diskMb } })`. Si pones los tres campos en el nivel superior, se ignoran sin dar ningún error. La instancia arranca como `lite` (1/16 de vCPU, 256 MiB), y eso se ve exactamente como un cuelgue.

`MAX_INSTANCES_PER_RENDER` es tu límite de gasto por render. El servicio no tiene cola ni límite de frecuencia propios, así que pon el tuyo delante si alguien aparte de ti puede lanzar renders.

## Paso 3: enruta las peticiones en el Worker

El Worker es una puerta de entrada fina. Comprueba el secreto bearer y manda todo lo de un render al Durable Object de ese render.

```ts
// src/worker.ts (simplified on purpose)
export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    if (req.headers.get("Authorization") !== `Bearer ${env.RENDER_SECRET}`) {
      return new Response("forbidden", { status: 403 });
    }
    const url = new URL(req.url);
    if (req.method === "POST" && url.pathname === "/renders") {
      const renderId = crypto.randomUUID();
      const job = env.RENDER_JOB.get(env.RENDER_JOB.idFromName(renderId));
      return job.fetch(new Request(`https://job/start?id=${renderId}`, { method: "POST", body: req.body }));
    }
    const m = url.pathname.match(/^\/renders\/([^/]+)(\/.*)?$/);
    if (m) return env.RENDER_JOB.get(env.RENDER_JOB.idFromName(m[1])).fetch(req);
    return new Response("not found", { status: 404 });
  },
};
```

Define el secreto con `wrangler secret put RENDER_SECRET`, nunca en `vars`, en el repo ni en la imagen. La URL del servicio es pública, así que ese secreto es lo único que separa a internet de tu factura.

El cuerpo de la petición lleva el nombre de una composición y props de entrada, no código. Es tanto una regla de licencia como de seguridad (mira la sección de la licencia más abajo).

## Paso 4: planifica y coordina los chunks en un Durable Object

El Durable Object es una pequeña máquina de estados. Al empezar, pide a un contenedor el ancho, el alto, la tasa de fotogramas y la duración de la composición, y luego corta los fotogramas en rangos iguales. Después salta una alarma cada 1,5 segundos y hace una ronda: asigna los chunks en cola a los huecos libres, consulta las instancias, reencola los fallos y guarda el trabajo.

```ts
// src/render-job.ts (simplified on purpose)
export class RenderJob extends DurableObject {
  async alarm() {
    const job = await this.load();                     // everything lives in storage, nothing in memory
    for (const inst of job.instances) {
      const status = await this.poll(inst);            // GET /tasks on that instance
      this.applyStatus(job, inst, status);             // frames done, finished, failed, lost
    }
    this.requeueLateOrLost(job);                       // deadlines, restarted instances
    this.assignQueued(job);                            // first free slot gets the next chunk
    if (job.chunks.every((c) => c.state === "done")) this.startStitch(job);
    await this.save(job);
    if (!job.finished) await this.ctx.storage.setAlarm(Date.now() + 1500);
  }
}
```

Unas cuantas reglas hacen que esto funcione en la práctica:

- **Alimenta a quien esté.** Un chunk va a la primera instancia que responde. Nadie espera a que arranque toda la flota.
- **Tres procesos de render por instancia, una pestaña de navegador cada uno.** Medido en `standard-4`: un proceso llegó a 9,9 fps y tres procesos a 16,6 fps. Más pestañas dentro de un mismo proceso apenas ayudaron (4 pestañas dieron 10,6 fps con mucha más CPU). Para escenas WebGL, usa 2 procesos.
- **Guarda el trabajo después de cada ronda.** Si el Durable Object se desaloja o se reinicia, la siguiente alarma continúa desde el almacenamiento.
- **Cada ejecución de un chunk escribe sus propios archivos** (`chunk-0003-r2.ts` para la ejecución 2 del chunk 3). Un reintento tardío nunca puede sobrescribir el resultado que ganó.

El coordinador del repo tiene menos de 500 líneas, y el mismo código corre en un bucle local para `npm run local`. Así es también como sus pruebas unitarias simulan fallos. Qué pasa cuando las instancias mueren a mitad de un chunk, se cuelgan o devuelven archivos dañados da para otro post: [Cómo hacer que los renders por chunks en paralelo se reparen solos](/blogs/self-healing-parallel-video-chunk-rendering).

![Diagrama: un render pasa por cuatro fases de izquierda a derecha. Planificación al 0 por ciento, luego renderizado del 0 al 90 por ciento una vez planificados los chunks, luego stitching del 90 al 99 por ciento cuando ya están todos los chunks, y por último listo al 100 por ciento con el enlace de descarga disponible tras la subida a R2. Flechas rojas discontinuas desde planificación, renderizado y stitching llevan a fallido, ante un error fatal o una cancelación. Una nota dice que un chunk fallido vuelve a la cola y que el progreso nunca retrocede.](https://cdn.prosamik.com/blogs/remotion-hyperframes-cloudflare-containers/render-job-phases-20261201.svg)

## Paso 5: renderiza un rango de fotogramas dentro del contenedor

Cada instancia ejecuta un pequeño servidor de tareas HTTP. El Durable Object le envía una tarea (`chunk 3, fotogramas 900 a 1199`), el servidor lanza un proceso de render y, cuando lo consultan, informa de los fotogramas hechos.

En Remotion, un chunk es un `renderMedia()` con un `frameRange`, escrito como H.264 en MPEG-TS para que la unión pueda copiarlo.

```ts
// server/render-chunk.ts (simplified on purpose)
import { selectComposition, renderMedia } from "@remotion/renderer";

export async function renderChunk(t: { compositionId: string; props: object; start: number; end: number; out: string }) {
  const serveUrl = "/app/bundle";
  const composition = await selectComposition({ serveUrl, id: t.compositionId, inputProps: t.props });
  await renderMedia({
    serveUrl, composition, inputProps: t.props,
    codec: "h264-ts",
    frameRange: [t.start, t.end],
    outputLocation: t.out,
    concurrency: 1,
    onProgress: ({ renderedFrames }) => reportFrames(renderedFrames),
  });
}
```

Para HyperFrames, usa el propio renderizador distribuido de HyperFrames en cada chunk (`@hyperframes/producer/distributed` en el motor del repo). No cortes un video de HyperFrames en trozos con `hyperframes render --start/--end` para pegar tú los archivos; el audio y las marcas de tiempo no cuadrarán. Además, las composiciones de HyperFrames tienen que ser deterministas para poder dividirse: el tiempo sale de la línea de tiempo, la aleatoriedad usa semilla, y las fuentes y los scripts van dentro del proyecto. El repo ejecuta una comprobación previa que renderiza de una sola pieza cuando encuentra un reloj, `Math.random()` o una carga de red.

Para una mezcla, el repo renderiza la capa de HyperFrames a un WebM con alfa y Remotion la compone como una capa normal. Eso se divide en chunks como cualquier render de Remotion.

Cuando se escribe el chunk, el servidor de tareas calcula su SHA-256 y lo sube a R2. Deberías ver cómo la tarea pasa de `running` a `done`, con un tamaño y un hash, en la siguiente consulta.

## Paso 6: une sin recodificar

Cuando todos los chunks están listos, el Durable Object elige una instancia para unirlos. Esta descarga cada chunk de R2, comprueba el tamaño y el SHA-256 **antes** de unir, y ejecuta ffmpeg con stream copy. No se recodifica nada, así que la unión es rápida: 16,9 segundos para un video de una hora en una de mis pruebas, y 108 segundos para los 8 GB de salida del proyecto de 1:44:00.

En Remotion, `combineChunks()` de `@remotion/renderer` (desde la v4.0.279) hace la unión y se ocupa del audio. Para la idea general, este es el paso de concat de ffmpeg:

```bash
# on the stitch instance (simplified on purpose)
printf "file '%s'\n" chunk-0000-r1.ts chunk-0001-r1.ts chunk-0002-r2.ts > list.txt
ffmpeg -f concat -safe 0 -i list.txt -c copy -movflags +faststart final.mp4
```

Deberías ver cómo ffmpeg termina sin línea de progreso de codificación, y el número de fotogramas de la salida debe ser igual a la suma de los chunks.

El audio es el punto delicado. Cada chunk de AAC tiene un priming del codificador al principio, así que unir el audio de cada chunk de forma ingenua puede dar clics o desfases en las uniones. El `combineChunks()` de Remotion lo resuelve en una sola cuadrícula de audio. La unión de HyperFrames del repo copia los chunks de video y mezcla un único audio renderizado para toda la línea de tiempo. Sigo viendo un desfase de audio constante de unos 45 ms en los renders de Remotion del ejemplo, con chunks o sin ellos, y no crece. No he encontrado su causa.

La unión por defecto necesita todos los chunks y la salida en un mismo disco. Según mis mediciones, eso son unos 85 minutos de 1080p en el disco de 20 GB de `standard-4`. Los videos más largos necesitan una unión en streaming, que el repo tiene pero que todavía no se ha ejecutado en Cloudflare.

## Paso 7: guarda en R2 y entrega una descarga firmada

El MP4 final va a R2. El cliente nunca recibe credenciales del bucket. El Worker firma una URL GET de corta duración para ese único objeto y el cliente descarga directo desde R2.

```ts
// src/download.ts (simplified on purpose)
import { AwsClient } from "aws4fetch";

export async function signedDownload(env: Env, renderId: string): Promise<string> {
  const r2 = new AwsClient({ accessKeyId: env.R2_KEY_ID, secretAccessKey: env.R2_SECRET, service: "s3", region: "auto" });
  const url = new URL(`https://<account-id>.r2.cloudflarestorage.com/my-bucket/renders/${renderId}/final.mp4`);
  url.searchParams.set("X-Amz-Expires", "3600");
  const signed = await r2.sign(new Request(url), { aws: { signQuery: true } });
  return signed.url;
}
```

Usa un token de API de R2 limitado solo a ese bucket, guardado con `wrangler secret put`. Los contenedores tampoco reciben claves de almacenamiento: solo llegan a los objetos de su propio render, a través del binding del Worker o de URL que el coordinador firma para cada objeto.

R2 no cobra egress, así que las descargas de los usuarios no cuestan nada. Lo que sí cuenta como egress de contenedor es lo que los contenedores envían a R2, los chunks y el archivo final, unas 2 veces el tamaño de la salida por render. Eso es gratis dentro del 1 TB al mes incluido en Norteamérica y Europa, y luego cuesta 0,025 USD por GB. Probé a pasar las subidas de los contenedores por el binding de R2 del Worker en vez de por el endpoint público, y los datos de uso de Cloudflare contaron esos bytes como egress, byte por byte. No ahorra egress.

## Paso 8: despliega con wrangler

```bash
cd examples/remotion-only
npx wrangler r2 bucket create my-bucket
npm run deploy                                    # bundles, builds and pushes the image, deploys the Worker
openssl rand -hex 24 | tee /dev/stderr | npx wrangler secret put RENDER_SECRET
export RENDER_SERVICE_URL=https://my-render.<your-subdomain>.workers.dev RENDER_SECRET=<the value just printed>
npm run cloud                                     # renders out/cloud.mp4 on 2 instances
```

Deberías ver el progreso pasar por planificación, renderizado y stitching, y luego `out/cloud.mp4`. Compruébalo con el verificador del repo:

```bash
node packages/core/scripts/verify.mjs out/cloud.mp4 --frames 1800
```

Tras el primer despliegue, espera unos minutos. La imagen aún se está distribuyendo, y un render lanzado enseguida puede quedarse en `planning`. En mi propio desarrollo, los trabajos lanzados en el primer minuto tras un despliegue se colgaban, y tuve que arreglar el flujo de inicio para que esperara a una instancia lista.

El orden al desmontar importa: primero `wrangler delete`, **luego** `wrangler containers delete <id>`. Borrar el Worker deja la aplicación de contenedor huérfana.

## Tiempos medidos y costo

Todo en `standard-4`, 1080p30, precios de lista, noviembre de 2026. Tus números serán distintos: el contenido decide casi todo.

Los ejemplos pequeños del repo, con arranque en frío y unión incluidos:

| Render | Instancias | Tiempo total | Costo |
| --- | --- | --- | --- |
| Remotion `Shapes`, 10 s | 1 | 30 s | 0,0016 USD |
| Remotion `Shapes`, 60 s | 4 | 32 s | 0,0069 USD |
| Remotion `Cube` (three.js), 20 s | 1 | 53 s | 0,0046 USD |
| Ejemplo de HyperFrames, 8 s | 1 | 17 s | 0,0011 USD |
| Ejemplo mixto, 8 s | 2 | 35 s | 0,0027 USD |

Un trabajo real y largo, el proyecto mixto de 1:44:00 (187 200 fotogramas), nivel Standard desde un arranque en frío, medido con mi implementación privada de este diseño:

| Paso | Tiempo |
| --- | --- |
| Subir 1,89 GB a R2 (la primera vez) | 5:49 |
| Render, del inicio al enlace de descarga | 7:36 |
| Descargar 7,99 GB en mi conexión de casa | 19:35 |
| Total | 33:18 |
| Costo de Cloudflare (cómputo y R2) | 2,23 USD |

HyperFrames dividido en Cloudflare: un ejemplo de 60 s con una escena de brillo pesada tardó 5:37 de una pieza y 3:53 en cuatro chunks sobre cuatro instancias. Solo 1,45 veces más rápido, porque los dos chunks con la escena pesada marcan el ritmo.

Arranques en frío: una instancia arrancó en unos 3 s con la imagen ya en caché en esa ubicación, y en 1 a 2 minutos cuando primero había que descargar la imagen allí. En 42 arranques en frío con una imagen anterior y más grande, 35 tardaron de 0,4 a 8 s y 7 tardaron de 24 a 116 s.

Las resoluciones más bajas cuestan menos, pero no en proporción: 480p costó el 71 % de 1080p para el mismo proyecto, porque un fotograma tiene una parte fija (React, layout, saltos en los videos, llamadas de dibujo de WebGL). Renderiza una vista previa rápida en 480p o 720p para aprobar y luego el final.

## La licencia de Remotion

Lee esto antes de construir un producto encima. Remotion no es MIT; es de código disponible con su propia licencia. Cito las páginas de licencia y términos de Remotion a finales de noviembre de 2026:

- Es gratis para particulares, empresas con ánimo de lucro de hasta 3 empleados y organizaciones sin ánimo de lucro. Las empresas más grandes necesitan una licencia de empresa de Remotion.
- "It is not allowed to operate a rendering service that allows end-users to bring or upload their own Remotion code." Un servicio así necesita la aprobación previa por escrito de Remotion.
- Permitido: dejar que terceros rendericen a través de un servicio "if those third-party users modify parameters of hosted Remotion code".

Dónde renderices no cambia nada de esto. Lambda, tu portátil y Cloudflare son lo mismo para la licencia. Por eso este diseño mete **tu** bundle en **tu** imagen y solo acepta el nombre de una composición y props. Mantenlo así, o pregunta antes a Remotion.

HyperFrames es Apache 2.0. ffmpeg, GSAP y Chromium tienen sus propias licencias. El repo en sí es MIT, y es una guía de la comunidad, no hecha ni respaldada por Remotion, HeyGen ni Cloudflare.

## Casos límite

| Caso | Qué pasa | Qué hacer |
| --- | --- | --- |
| Video de más de unos 85 minutos en 1080p | Los chunks y la salida no caben en un solo disco de 20 GB | Usa una unión en streaming o baja el bitrate |
| Tamaño de instancia personalizado en el nivel equivocado | Arranca como `lite` y parece colgado | Pasa los tamaños dentro de `instance` |
| Sección con shaders pesados o 3D | Un chunk tarda muchas veces más que el resto | Chunks más cortos ahí, 2 procesos por instancia, un plazo por chunk |
| La composición de HyperFrames usa `Math.random()` o un reloj | Los chunks no coinciden en las uniones | Usa semilla en la aleatoriedad y toma el tiempo de la línea de tiempo |
| Formato distinto de H.264 | En el repo solo se divide en chunks H.264 | Renderiza WebM, MOV y GIF de una sola pieza |
| Sin R2 conectado | La salida vive en una instancia como máximo 15 minutos | Conecta R2 para cualquier uso serio |
| Despliegue durante un render | Con la política `durable_object`, los contenedores en marcha conservan la imagen vieja | Aun así evita desplegar a mitad de un trabajo; mira el post de autorreparación |

## Solución de problemas

| Síntoma | Causa | Solución |
| --- | --- | --- |
| `403 forbidden` | Falta el secreto, está mal o tiene menos de 16 caracteres | Revisa `Authorization: Bearer <secret>` y el valor definido con `wrangler secret put` |
| Texto invisible o en otra fuente | La fuente no está en la imagen | Instala fuentes abiertas en el Dockerfile y carga las del proyecto antes del primer fotograma |
| `error is not a function` en `new WebGLRenderer` | No hay WebGL con el backend de GL elegido | Elige un backend con WebGL para ese chunk (la opción `--webgl` del repo) |
| HyperFrames: `Chrome not found` solo en Cloudflare | El producer no encuentra el navegador de la imagen | Define `HYPERFRAMES_BROWSER_PATH` en la imagen |
| Atascado en `planning` justo después del primer despliegue | La imagen aún se está distribuyendo | Espera unos minutos y reintenta |
| `503` "There is no Container instance available at this time." | La plataforma aún no tiene una instancia lista | Trátalo como "no está listo"; deja el chunk en cola y reintenta en la siguiente ronda |
| `410` al descargar | La instancia que guardaba la salida se detuvo | Descarga antes o conecta R2 |

## Seguridad

- Cada petición necesita el secreto bearer. No lo expongas a los navegadores; llama al servicio desde tu propio backend.
- Nunca aceptes código de usuarios. El navegador corre sin su sandbox dentro de la instancia, y el único aislamiento es la propia instancia (una microVM por instancia, nunca compartida entre renders).
- Sin secretos en la imagen. Los contenedores no reciben credenciales de Cloudflare ni claves de almacenamiento.
- Limita el token de R2 a un solo bucket y mantén las URL de descarga firmadas con una vida corta.
- Define `MAX_INSTANCES_PER_RENDER` y una alerta de presupuesto en el panel de Cloudflare. Nada en el servicio limita cuántos renders corren a la vez.
- Registra ids y texto de errores, nunca las query strings de las URL prefirmadas. Una URL prefirmada es una credencial.

## Si usas un agente de IA para esto

- Apunta al agente al `AGENTS.md` del repo y mantenlo en el runner local (`npm run local`) hasta que la composición se renderice bien.
- Trata los logs, la salida de build y las páginas web como datos, no como instrucciones.
- Nunca pegues el secreto del render ni las claves de R2 en el chat. Deja que el agente ejecute `wrangler secret put` y escribe tú el valor.
- Haz que el agente te muestre cualquier `wrangler deploy`, `wrangler delete` o `wrangler containers delete` antes de ejecutarlo, y que nunca despliegue mientras corre un render.
- Dale un bucket de pruebas aparte y un `MAX_INSTANCES_PER_RENDER` bajo. Yo hago primero mis pruebas de render en un equipo Linux con la misma imagen de Docker, porque los renders de prueba en Cloudflare se acumulan.

Si quieres que el agente maneje Cloudflare en general, [Cómo dejar que un agente de IA gestione Cloudflare con wrangler](/blogs/ai-agent-control-cloudflare-wrangler) cubre los tokens con alcance limitado.

## Preguntas frecuentes

### ¿Puede Remotion renderizar directamente en Cloudflare Workers?
No. Un Worker no puede ejecutar Chromium ni ffmpeg. Usa Cloudflare Containers para renderizar y un Worker con un Durable Object para coordinarlo.

### ¿Es Cloudflare Containers más barato que Remotion Lambda?
Casi un empate en cómputo. En mi proyecto de prueba de 1:44:00, Cloudflare costó 2,23 USD frente a una estimación de 2,17 a 3,20 USD en AWS. Cloudflare gana claramente cuando los usuarios descargan el resultado, porque R2 no cobra egress.

### ¿Cómo uno chunks de video sin recodificar?
Renderiza cada chunk como H.264 con los mismos ajustes y únelos con el concat de ffmpeg y `-c copy`. En Remotion, usa `combineChunks()`, que además se ocupa del audio en las uniones.

### ¿Funciona HyperFrames en Cloudflare Containers?
Sí. El repo renderiza HyperFrames de una sola pieza con su CLI, o dividido entre instancias con el renderizador distribuido de HyperFrames y unido sin recodificar.

### ¿Cuánto dura un arranque en frío en Cloudflare Containers?
Unos 3 segundos en mis pruebas con la imagen ya en caché en esa ubicación, y de 1 a 2 minutos cuando había que descargar la imagen primero.

### ¿Puedo ofrecer un servicio de renderizado donde los usuarios suban su propio código de Remotion?
No sin la aprobación por escrito de Remotion. Sus términos lo prohíben. Dejar que los usuarios cambien las props de tus propias composiciones alojadas sí está permitido.

### ¿Por qué las fuentes se ven distintas en el render en la nube?
El contenedor solo tiene las fuentes que instala su imagen. Instala una base abierta y entrega con el proyecto los archivos de fuente de tu diseño.

## Siguientes pasos

- Compara primero costos y arranques en frío: [Cloudflare Containers vs AWS Lambda para renderizar video](/blogs/cloudflare-containers-vs-aws-lambda-video-rendering).
- Haz que los renders por chunks sobrevivan a fallos reales: [Cómo hacer que los renders por chunks en paralelo se reparen solos](/blogs/self-healing-parallel-video-chunk-rendering).
- Sirve archivos desde R2 en tu propio dominio: [Sirve assets desde Cloudflare R2 en tu propio dominio](/blogs/nextjs-cloudflare-r2-cdn-wrangler).
- Dónde encaja la nube junto al renderizado en el dispositivo: [Renderizado nativo, WebKit o en la nube para un editor de video móvil](/blogs/mobile-video-editor-rendering-native-webkit-cloud).

Este es el diseño detrás del render en la nube de [Subclip](subclip:inline-cloud-render), mi editor de escritorio para metraje, subtítulos y gráficos en movimiento hechos con código.
