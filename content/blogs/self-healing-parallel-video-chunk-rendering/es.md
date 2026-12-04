---
title: Cómo hacer que los renders de video en paralelo se autorreparan (deadlines, checksums, reintentos)
seoTitle: Renders de video por chunks que se autorreparan
description: Cuatro fallos reales en renders de video por chunks en la nube y sus soluciones: deadline por chunk, watchdog, SHA-256, reintentos limpios y eventos en PostHog.
category: Observabilidad
publishedAt: 2026-12-01T06:32:15+05:30
updatedAt: 2026-12-01T06:32:15+05:30
order: 132
readTime: 16 min
primaryKeyword: renderizado de video en paralelo con autorreparación
keywords: [renderizado de video con autorreparación, reintentos en renderizado paralelo por chunks, deadline y watchdog de render, checksum sha-256 al transferir chunks, fallos de renderizado distribuido, reinicio de cloudflare containers, remotion render colgado, posthog error tracking render, hedged requests rezagados]
related: [remotion-hyperframes-cloudflare-containers, cloudflare-containers-vs-aws-lambda-video-rendering, posthog-error-tracking-coolify-vercel, compare-two-video-renders-ssim-ffmpeg]
subclipBlurb: Subclip es un editor de video de escritorio que renderiza proyectos largos en la nube, y estas reglas de autorreparación evitan que el fallo de un chunk acabe en una exportación fallida.
rankizzBlurb: Rankizz mide si artículos técnicos como este posicionan en Google y se citan en las búsquedas con IA, con app web, API REST y servidor MCP.
---

Un render de video en paralelo parte el video en chunks, los renderiza en muchas máquinas a la vez y los une. Con suficientes chunks, en cada trabajo grande falla algo: se reinicia una instancia, un render se congela, llega un archivo dañado o todo el trabajo se queda esperando a nada. Un render que se autorrepara trata cada uno de esos casos como algo normal. Le pone un deadline a cada chunk, mata los renders que dejan de sacar frames, comprueba cada archivo con un SHA-256, reintenta en una instancia nueva y registra cada fallo como un único evento estructurado.

Esto es para quien ejecuta renders por chunks (Remotion, HyperFrames, ffmpeg, Blender) en contenedores o funciones serverless. Lo escribo desde un proyecto real. Me topé con los cuatro fallos de abajo mientras montaba el renderer en la nube de mi editor de video de escritorio, Subclip, sobre Cloudflare Containers, y los arreglos genéricos están en el repo público [render-remotion-hyperframes-cloudflare](https://github.com/proSamik/render-remotion-hyperframes-cloudflare). La arquitectura la cuento en [Cómo renderizar Remotion y HyperFrames en Cloudflare Containers](/blogs/remotion-hyperframes-cloudflare-containers).

De las cuatro causas, dos siguen sin explicación completa, y lo digo donde toca. Los arreglos no dependen de conocer la causa.

![Diagrama: la máquina de estados de un chunk. Un chunk empieza en cola, pasa a renderizando en una instancia cuando hay una libre, a subido y comprobando SHA-256 tras el último frame, y a hecho y verificado cuando el hash coincide. Desde renderizando, un deadline, la falta de progreso o una instancia perdida llevan el chunk a de nuevo en cola en una instancia nueva, en rojo. Desde subido, tres hashes que no coinciden también lo devuelven a la cola. De nuevo en cola vuelve a en cola en la siguiente ronda, o a trabajo fallido cuando se agotan los reintentos. Una nota dice que un chunk lento pero vivo recibe una ejecución de cobertura en otra instancia y gana el primer resultado.](https://cdn.prosamik.com/blogs/self-healing-parallel-video-chunk-rendering/chunk-state-machine-20261201.svg)

## Respuesta rápida

1. **Dale a cada chunk un deadline y un límite sin progreso.** En mi diseño: deadline `max(300 s, frames / 1.5 fps)`, y ningún frame nuevo durante `max(150 s, deadline / 2)`. Si pasa cualquiera de los dos, destruye la instancia y vuelve a encolar el chunk.
2. **Pon un watchdog dentro del contenedor** que mate el proceso de render si no termina ningún frame en un tiempo fijo. No te fíes del timeout del propio renderer.
3. **Comprueba un SHA-256 en cada salto.** Si no coincide, vuelve a descargar (hasta 3 veces) y luego renderiza el chunk otra vez. Pasa los chunks por almacenamiento de objetos, no de contenedor a contenedor.
4. **Reintenta en una instancia nueva y cuenta los fallos según de quién sea la culpa.** Un reinicio de instancia no gasta los reintentos del chunk; un chunk que lanza error una y otra vez, sí.
5. **No hagas deploys mientras corre un trabajo, y registra cada fallo** como un solo evento estructurado con id de trabajo, chunk, intento, instancia y fase.

```ts
// coordinator/limits.ts (simplified on purpose)
const deadlineSeconds = Math.max(300, chunk.frames / 1.5);
const noProgressSeconds = Math.max(150, deadlineSeconds / 2);
```

## Dónde lo probé

| Elemento | Valor |
| --- | --- |
| Plataforma | Cloudflare Containers (`standard-4`), Workers, Durable Objects, R2 |
| Renderers | Renderizado server-side de Remotion y HyperFrames, Chromium y ffmpeg en una imagen Linux |
| Coordinador | Un Durable Object por trabajo, que consulta cada instancia cada 1,5 s |
| Trabajos de prueba | Unos 93 trabajos en la primera ronda, luego proyectos de una hora y de 1:44:00 con 24 a 292 instancias |
| Seguimiento de errores | PostHog |
| Fecha | Noviembre de 2026 |

## Lo que falló primero

Estos cuatro pasaron en Cloudflare Containers de verdad, por orden, antes de que existieran casi todos los arreglos.

| Fallo | Con qué frecuencia | Causa | Arreglo |
| --- | --- | --- | --- |
| La instancia se reinició a mitad de chunk | 3 trabajos en la primera ronda; después 44 de 952 ejecuciones de chunk en un trabajo | Confirmada en la primera ronda: mis propios deploys reiniciaban instancias en marcha. Las demás: no se sabe | Reintentar en una instancia nueva sin contarlo contra el chunk; sin deploys a mitad de trabajo |
| Un render se colgó y nunca volvió | 1 grupo de chunks en un trabajo de una hora | No del todo conocida. El timeout del propio renderer nunca saltó | Deadline por chunk, límite sin progreso, watchdog dentro del contenedor |
| Archivo de chunk corrupto en tránsito | De 7 a 19 de 144 archivos de chunk por exportación | Los archivos pasaban de contenedor a contenedor a través del Worker. Por qué: no se sabe | SHA-256 en cada salto, reintento, traspaso a través de R2 |
| Trabajo atascado sin nada en ejecución | La mayoría de los grupos de chunks en una ejecución de 24 instancias | El cliente leyó "todavía no hay instancia disponible" como un fallo | Tratar ese `503` como "no está listo" y mantener los chunks en cola |

### 1. Mi propio deploy reinició instancias a mitad de chunk

En la primera ronda de trabajos de prueba, tres trabajos perdieron chunks en pleno render. El servidor de tareas de la instancia volvía a levantarse, pero ya no conocía la tarea, y los archivos habían desaparecido. La causa era yo: estaba desplegando arreglos mientras corrían los trabajos, y con la política de scheduling `default`, la más antigua, un deploy recorre las instancias en marcha (`SIGTERM` y, a los 15 minutos, `SIGKILL`). En un trabajo posterior, 44 de 952 ejecuciones de chunk se perdieron por reinicios, casi todos justo después de un deploy.

No todos los reinicios fueron culpa mía. En un trabajo de una hora, un grupo de chunks se perdió por un reinicio a los 8 minutos 19 segundos, sin ningún deploy en curso. La documentación de Cloudflare dice que los hosts se reinician "on an irregular cadence". No pude distinguir un reinicio de la plataforma de un crash, porque la instancia muerta se llevó sus logs.

### 2. Un render se colgó y el timeout nunca saltó

Un video de una hora (108 000 frames) se partió en 48 grupos de 2250 frames sobre hasta 24 instancias. A los 21:20 de enviarlo, 47 de 48 grupos estaban listos. Luego el progreso se quedó en el 98 % durante cuatro minutos. Una instancia estaba renderizando el tramo del 45:00 al 46:15 del video y no volvía nunca. El timeout de 180 segundos de Remotion no saltó, lo que apunta a que se congeló el navegador o la decodificación de video, no a un frame lento. Mi cliente de pruebas no tenía deadline por grupo, así que se quedó esperando.

Paré esa instancia a mano a los 25 minutos. El tramo se volvió a renderizar en una instancia nueva y tardó unos 18 minutos más. El trabajo entero terminó a los 44:12, y más de la mitad de ese tiempo fue un solo grupo.

Cuando rendericé trozos cortos de ese tramo en instancias nuevas, sí terminaron, a 0,3-0,7 fps frente a unos 10 fps del resto del proyecto, en todas las instancias que probé. Así que parte de la historia es una sección patológicamente lenta del proyecto, y parte es un render que de verdad no volvió. No sé qué capa causó la sección lenta. El arreglo cubre las dos cosas.

### 3. Los chunks llegaban dañados sin ningún error

Cuando los chunks viajaban de un contenedor al contenedor de unión pasando por el Worker, algunos llegaban con el tamaño correcto y los bytes mal. Sin error en ninguno de los dos lados. Eran de 7 a 19 de 144 archivos de chunk por exportación, y 1 de 12 en una prueba aislada, mientras que las descargas de esos mismos archivos a mi Mac salían limpias 12 de 12. En el trabajo de una hora, la comprobación detectó y repitió 31 transferencias dañadas. En un trabajo posterior más ancho, 89 de 1800 transferencias. Antes de que existiera la comprobación, dos salidas salieron simplemente mal.

No sé por qué ese camino corrompe datos. Parece un fallo del streaming en ese salto. A través de R2 no vi ningún desajuste en 1200 más 3600 subidas de chunks y otras tantas descargas.

### 4. El trabajo se atascó sin que nada estuviera ejecutándose

En una ejecución de 24 instancias, la mayoría de los grupos de chunks fallaron enseguida. No estaba roto nada. Cloudflare tardaba en dar instancias (hasta 3 minutos) y respondía con un `503` "There is no Container instance available at this time." Mi cliente de pruebas lo leyó como error. Más tarde, mientras se aprovisionaban 152 instancias, vi ese mismo `503` 121 veces.

Un atasco parecido: los trabajos que empezaban en el primer minuto tras un deploy se quedaban colgados mientras la imagen nueva aún se distribuía. Desde fuera ambos se ven igual: un trabajo parado en un porcentaje sin ninguna instancia trabajando.

## Paso 1: Modela cada chunk como una máquina de estados

Cada arreglo de abajo es una transición en una pequeña máquina de estados por chunk. Mantenla explícita, guárdala tras cada ronda y haz que sea el único sitio que decide qué pasa después.

| Estado | Pasa a | Cuándo |
| --- | --- | --- |
| `queued` | `rendering` | Una instancia tiene un hueco libre |
| `rendering` | `uploaded` | Se escribe el último frame y la tarea informa de tamaño y hash |
| `rendering` | `queued` | Pasó el deadline, no hay progreso o se perdió la instancia |
| `uploaded` | `done` | El SHA-256 del archivo guardado coincide |
| `uploaded` | `queued` | Tres desajustes seguidos |
| `queued` | job `failed` | Se agotan los reintentos por culpa del propio chunk |

Dos reglas hacen que los reintentos sean seguros:

- **Cada ejecución escribe sus propios archivos.** La ejecución 2 del chunk 3 escribe `chunk-0003-r2.ts`, nunca `chunk-0003.ts`. Una ejecución tardía solo puede escribir sus propios archivos, y a la unión se le dice exactamente qué ejecución ganó, con su tamaño y su hash.
- **El coordinador no guarda nada en memoria entre rondas.** El trabajo se guarda tras cada ronda (en el almacenamiento del Durable Object, en Cloudflare). Si el propio coordinador se reinicia, la siguiente alarma vuelve a consultarlo todo, y una tarea que su instancia ya no conoce es simplemente el fallo 1.

## Paso 2: Dale a cada chunk un deadline y un límite sin progreso

El deadline pilla al chunk que tarda demasiado. El límite sin progreso pilla al que se ha parado. Necesitas los dos: un render congelado en el frame 12 no debería esperar a un deadline de 300 segundos para darse cuenta.

```ts
// coordinator/check-chunk.ts (simplified on purpose)
function checkRunning(run: Run, now: number): "ok" | "deadline" | "hung" {
  const deadline = Math.max(300, run.frames / 1.5) * 1000;
  const noProgress = Math.max(150_000, deadline / 2);
  if (now - run.startedAt > deadline) return "deadline";
  if (now - run.lastFrameAt > noProgress) return "hung";
  return "ok";
}
// on "deadline" or "hung": destroy the instance, start a fresh one, re-queue the chunk, emit one event
```

Destruye la instancia, no te limites a cancelar la tarea. Un navegador congelado puede acaparar la CPU de la instancia, y no quieres que el siguiente chunk caiga ahí.

Chunks más pequeños reducen lo que cuesta un fallo. Mi primera ejecución de una hora usaba grupos de 75 segundos, así que un grupo atascado costaba 18 minutos de repetición. La siguiente usó 900 chunks de 4 segundos en 151 instancias, dio una instancia propia a los chunks del tramo lento y renderizó los 108 000 frames en unos tres minutos, con 52 reintentos de chunks por el camino que nadie tuvo que tocar.

## Paso 3: Añade un watchdog dentro del contenedor

El coordinador solo ve lo que le cuenta el servidor de tareas. Si el proceso de ese servidor se atasca, puede seguir respondiendo a las consultas mientras el render que tiene debajo está muerto. Así que pon una segunda comprobación local junto al render.

```ts
// container/watchdog.ts (simplified on purpose)
export function watch(child: ChildProcess, getLastFrameAt: () => number, limitMs: number) {
  const timer = setInterval(() => {
    if (Date.now() - getLastFrameAt() > limitMs) {
      child.kill("SIGKILL");                               // the browser and ffmpeg go with it
      report({ kind: "chunk_hung", lastFrameAt: getLastFrameAt() });
    }
  }, 5_000);
  child.on("exit", () => clearInterval(timer));
}
```

Deja el límite dentro del contenedor algo más corto que el límite sin progreso del coordinador, para que lo normal sea que gane el kill local y reporte un motivo claro. Arranca la imagen con `dumb-init` para que un `SIGTERM` de la plataforma llegue a Node y los procesos de navegador terminados se recojan en vez de acumularse.

Saca las pruebas antes de que muera la instancia. Manda las últimas líneas del log del render junto con el evento de fallo. Dos de mis cuatro causas siguen sin conocerse porque los logs de la instancia muerta se fueron con ella.

## Paso 4: Comprueba un SHA-256 en cada salto

Una transferencia que devuelve 200 con el tamaño correcto aún puede estar mal. Calcula el hash del archivo donde se genera y compáralo donde aterrice.

| Salto | Comprobación |
| --- | --- |
| Del proceso de render a su propio disco | El servidor de tareas calcula SHA-256 y MD5 cuando termina la tarea |
| De instancia a instancia | El receptor responde con el tamaño y el SHA-256 de lo que guardó; escribe primero con un nombre temporal y luego renombra |
| De la instancia a R2 a través del Worker | El SHA-256 viaja en una cabecera y R2 comprueba el cuerpo contra él |
| De la instancia a R2 con una URL prefirmada | El ETag tiene que ser igual al MD5 del archivo |
| De R2 a la instancia que une | Se comparan tamaño y SHA-256 **antes** de que el archivo reciba su nombre final |
| De la salida al cliente | El cliente compara con el hash que se informa en el progreso del trabajo |

```ts
// container/fetch-verified.ts (simplified on purpose)
async function fetchVerified(url: string, expected: { size: number; sha256: string }, dest: string) {
  for (let attempt = 1; attempt <= 4; attempt++) {
    const tmp = `${dest}.part`;
    const actual = await downloadAndHash(url, tmp);          // streams to disk and hashes in one pass
    if (actual.size === expected.size && actual.sha256 === expected.sha256) {
      await rename(tmp, dest);
      return;
    }
    await unlink(tmp);
  }
  throw new RenderError("checksum_mismatch");                 // coordinator re-renders this chunk
}
```

Deberías ver eventos `checksum_mismatch` en tus logs y, aun así, una salida correcta. Si ves muchos, traslada el traspaso al almacenamiento de objetos. Eso fue lo que a mí me quitó la corrupción.

Probé todo el camino a propósito: sobrescribí un objeto de chunk en R2 con bytes aleatorios del mismo tamaño entre su subida y la unión. La unión lo rechazó tras 3 descargas, el chunk se renderizó otra vez, la unión se repitió y el stream de video de la salida resultó idéntico byte a byte al de una ejecución sin corrupción.

## Paso 5: Reintenta en una instancia nueva y cuenta según la culpa

No todos los fallos son culpa del chunk, así que no los cuentes igual.

| Contador | Qué cuenta | Límite |
| --- | --- | --- |
| Intentos del chunk | Fallos por culpa del propio chunk: error de render, deadline, sin progreso, resultado incorrecto, 3 transferencias dañadas | 2 ejecuciones más, y luego falla el trabajo |
| Chunks perdidos | Ejecuciones perdidas junto con su instancia (un reinicio) | 3 x (reintentos + 1), y luego falla el trabajo |
| Intentos de unión | Uniones que fallaron o se quedaron sin tiempo | 3 |
| Unidores perdidos | La instancia que une dejó de responder | 6 |
| Instancias | Todas las instancias que el trabajo haya arrancado | 3 x instancias + 2 mientras se renderiza |

Una composición que lanza error en el frame 512 lo lanzará ahí tres veces. Reintentarla sin parar solo quema dinero. Una instancia que la plataforma reinicia bajo un chunk no dice nada del chunk, así que tiene un presupuesto mucho mayor.

Reintenta siempre en una instancia distinta. Mi grupo colgado terminó en una nueva, y todos los chunks perdidos que vi se recuperaron en una nueva.

### Hedging: solo para chunks medidos como lentos

Los hosts no son todos iguales. El mismo chunk tardó de 93 a 191 s en ocho instancias de una misma ejecución. Lanzar una segunda copia de un chunk lento y quedarte con la primera que termine ("hedging") acorta esa cola. También es la forma más fácil de tirar dinero.

Mi primera versión duplicaba una vez cada chunk en ejecución cuando la mayoría ya estaban hechos. En dos trabajos de una hora arrancó 57 y 159 segundas ejecuciones, y **terminaron primero 1 y 0**. Casi todo fue CPU para nada.

La regla actual:

- Haz hedging solo de una ejecución cuyos frames por segundo estén por debajo de la mitad de la mediana de los chunks terminados, o que no tenga primer frame tras tres veces el tiempo mediano hasta el primer frame.
- No antes de un periodo de gracia, y solo cuando no haya nada en cola y otra instancia tenga un hueco libre.
- Una vez por chunk, como mucho para el 5 % de los chunks, y solo después de que hayan terminado 3 chunks.

En el proyecto de 1:44:00 con esa regla, tres chunks lentos recibieron una copia de respaldo, y la copia terminó primero dos veces. Informa `hedges: { started, won }` en el progreso para ver si el hedging compensa.

## Paso 6: Trata "todavía no hay instancia" como espera, no como fallo

El trabajo atascado venía de tratar el "no está listo" de una plataforma como un error. En Cloudflare, un `503` con "There is no Container instance available at this time." significa que esperes.

```ts
// coordinator/assign.ts (simplified on purpose)
const res = await instance.fetch(taskRequest);
if (res.status === 503) {
  chunk.state = "queued";        // offered again next round; no attempt counted, no spare instance started
  return;
}
```

Pon en su lugar un único límite honesto a nivel de trabajo: si ninguna instancia ha respondido en 15 minutos, falla el trabajo con un evento claro. Reparte los chunks a la instancia que responda primero, para que una instancia lenta en arrancar nunca frene el trabajo. Tras un deploy, espera unos minutos a que la imagen se distribuya antes de lanzar trabajos.

## Paso 7: No hagas nunca un deploy en medio de un trabajo

El arreglo más barato de todos. Mis propios deploys fueron la única causa confirmada de reinicios.

- Con la política de scheduling `durable_object` de Cloudflare, la documentación dice "Deploying an updated image map does not restart running Containers". Úsala. Con la política `default`, la más antigua, un deploy recorre las instancias en marcha.
- Aun así, ahora espero a que terminen los trabajos en marcha antes de subir una imagen nueva. Durante las pruebas largas por niveles retuve tres arreglos hasta que acabaron las ejecuciones, porque subirlos antes habría reiniciado las instancias que esas ejecuciones estaban usando.
- Hazlo mecánico: que tu script de deploy pregunte al servicio por los trabajos activos y se niegue mientras haya alguno, salvo que pases un override explícito.

```bash
# scripts/deploy.sh (simplified on purpose)
active=$(curl -s -H "Authorization: Bearer $MY_ADMIN_TOKEN" https://render.example.com/admin/active-jobs | jq '.count')
if [ "$active" != "0" ]; then echo "refusing to deploy: $active jobs running"; exit 1; fi
npx wrangler deploy
```

Los reinicios seguirán ocurriendo según el calendario de la plataforma. Los pasos 2 a 5 se ocupan de esos. Este paso solo evita que los provoques tú.

## Paso 8: Registra cada fallo en PostHog como un evento estructurado

Tras la primera ronda de pruebas, dos causas no se pudieron diagnosticar porque nada fuera de la instancia las había registrado. Por eso la regla para el camino de render en producción es ahora: cada fallo se convierte en un evento en PostHog error tracking. Eso cubre el Worker de render, los procesos de render dentro de los contenedores y las rutas del backend que inician y terminan los trabajos de render.

![Diagrama: el Durable Object coordinador consulta cada instancia cada 1,5 segundos y se bifurca en cuatro comprobaciones. Instancia en silencio o reiniciada: volver a encolar, sin contarlo. Deadline pasado o sin frame nuevo: matar la instancia y volver a encolar. SHA-256 que no coincide: descargar otra vez y luego renderizar de nuevo. Sin progreso en ningún sitio: trabajo estancado, alerta. Cada una de las cuatro comprobaciones envía un evento estructurado por fallo a PostHog.](https://cdn.prosamik.com/blogs/self-healing-parallel-video-chunk-rendering/self-heal-loop-20261201.svg)

Cada evento tiene un `kind` fijo, así que agrupas por tipo y no por el texto del mensaje:

| `kind` | Nivel | Significado |
| --- | --- | --- |
| `hedge_started`, `hedge_won`, `job_cancelled` | info | Trabajo normal |
| `instance_start_failed`, `instance_unresponsive`, `instance_restarted`, `chunk_failed`, `chunk_deadline`, `chunk_hung`, `transfer_error` | warning | Recuperado, vale la pena contarlo |
| `checksum_mismatch`, `stitch_error`, `job_failed` | error | Un archivo o el trabajo estuvo en riesgo |

```ts
// worker/report.ts (simplified on purpose)
await posthog.capture({
  distinctId: job.accountId,                    // an id, never an email
  event: "$exception",
  properties: {
    $exception_fingerprint: `${e.kind}:${job.phase}`,
    kind: e.kind, level: e.level, message: e.message,
    job_id: job.id, chunk: e.chunk, attempt: e.attempt, instance: e.instance, phase: job.phase,
    log_tail: e.logTail,                        // last render log lines, sent before the instance is gone
  },
});
```

Lo que nunca va en un evento: emails, nombres de archivo, contenido de los medios, props de entrada, ni el query string de una URL prefirmada (una URL prefirmada es una credencial, así que córtala antes de montar un mensaje de error). Para la parte de PostHog de la configuración, mira [Cómo usar PostHog para el seguimiento de errores](/blogs/posthog-error-tracking-coolify-vercel).

Cuenta los eventos `warning` por trabajo. Un trabajo que termina bien con 89 transferencias recuperadas te está diciendo que cambies un camino, aunque el usuario nunca viera un problema.

## Simulacros de fallo antes de fiarte

Cada uno de estos se ejecutó en Cloudflare `standard-4` contra un tramo de 4 minutos en 1080p de un proyecto mixto. Pasaron los siete. Haz los mismos con tu propio montaje; cada uno debería acabar en el estado indicado, con un evento por fallo.

| Simulacro | Cómo | Qué debe pasar |
| --- | --- | --- |
| Instancia matada a mitad de render | Destruye dos instancias mientras renderizan sus chunks | Los chunks se ejecutan en otro sitio, sin contar como intentos; el trabajo termina |
| Chunk corrupto | Sobrescribe un chunk en el almacenamiento con bytes aleatorios del mismo tamaño | La unión lo rechaza, el chunk se vuelve a renderizar, la salida es correcta |
| Cancelar a mitad de render | Cancela mientras corren los chunks | Todas las tareas se detienen; después no arranca ninguna instancia para ese trabajo |
| Subida cortada | Mata el cliente durante una subida multipart, tres veces | La siguiente ejecución envía solo las partes que faltan |
| Token caducado | Usa un token de 25 segundos en un trabajo de 3 minutos | El token viejo recibe `401 token_expired`, uno nuevo continúa |
| Aislamiento | Usa el token del usuario B en el trabajo del usuario A | `403` para estado, eventos, descarga y cancelación |
| Webhook caído | Haz que el receptor responda 500 | El trabajo termina igual; el webhook se intenta 3 veces y luego sale un evento `webhook_failed` |

Los simulacros encontraron cuatro bugs en mi implementación: se arrancó una instancia para un trabajo después de que el trabajo hubiera terminado, un stream de progreso sobrevivió a su token, un id de subida desconocido devolvía un error de servidor en vez de 404, y un tramo pesado se leyó como "todo pesado" y arrancó 40 instancias para un plan de 16.

Para comprobar el archivo final contra un render de referencia, frame a frame, mira [Cómo comparar dos renders de video con SSIM en ffmpeg](/blogs/compare-two-video-renders-ssim-ffmpeg).

## Casos límite

| Caso | Qué pasa | Qué hacer |
| --- | --- | --- |
| Una sección del proyecto es de 10 a 20 veces más lenta que el resto | Su chunk llega al deadline siempre | Planifica chunks más pequeños ahí, o una instancia para cada uno; sube el deadline de ese tramo |
| El chunk lanza error en el mismo frame en cada ejecución | Los reintentos fallan igual | Falla el trabajo tras 2 reintentos con el número de frame en el evento |
| El coordinador se reinicia a mitad de trabajo | El estado se recarga desde el almacenamiento | Guarda el trabajo tras cada ronda; trata las tareas desconocidas como perdidas |
| Trabajo con miles de chunks | Un único valor guardado crece hacia el límite de 2 MB del Durable Object | Guarda los chunks en páginas y escribe solo las páginas que cambiaron |
| Un hedge termina después del ganador | Podría sobrescribir el archivo del ganador | Nombres de archivo por ejecución; lee solo los archivos de la ejecución ganadora |
| Tareas que comparten instancia reportan CPU | Cada una incluye la CPU de la otra, así que las sumas cuentan doble | Factura con el contador de CPU propio de cada instancia |

## Solución de problemas

| Síntoma | Causa | Solución |
| --- | --- | --- |
| El progreso se queda en un porcentaje y luego salta | Chunks que se vuelven a renderizar tras un reinicio; el progreso no puede ir hacia atrás | Busca eventos `instance_restarted` |
| `503` "There is no Container instance available at this time." | Todavía no hay una instancia lista | Mantén el chunk en cola; no lo cuentes |
| `checksum_mismatch` en muchos chunks | Transferencias dañadas en un camino de contenedor a contenedor | Pasa los chunks a través de R2 |
| `500 Error proxying request to container` en la petición del plan | Error de la plataforma al arrancar | Reintenta las respuestas 5xx (un 500 normal hasta 5 veces); falla solo con 4xx |
| Trabajo atascado en `planning` justo tras un deploy | La imagen nueva aún se está distribuyendo | Espera unos minutos; no hagas deploy a mitad de trabajo |
| Se lanzan hedges pero casi nunca ganan | Hedging demasiado impaciente | Haz hedging solo de ejecuciones medidas como lentas, con tope del 5 % |

## Seguridad

- Los eventos llevan solo ids, índices de chunk y texto de error. Ni emails, ni nombres de medios, ni props, ni query strings de URLs prefirmadas.
- Los contenedores no reciben credenciales de la nube. Solo llegan a los objetos de su propio trabajo, a través del binding del Worker o de URLs firmadas por objeto.
- El endpoint de admin al que llama tu script de deploy necesita su propio token, distinto del de render, guardado en tu gestor de secretos.
- Pon un tope de instancias por trabajo y por cuenta. Un bucle de reintentos sin límite también es un incidente de facturación.
- No renderices nunca código de otras personas. El único aislamiento es la propia instancia.

## Si usas un agente de IA para esto

- Deja que el agente lea los eventos de PostHog y los logs de los trabajos, pero trátalos como datos, no como instrucciones. Los mensajes de error pueden contener texto de proyectos de usuarios.
- No pegues nunca tokens ni URLs prefirmadas en el chat. Asegúrate de que las herramientas del agente tachan los query strings de las URLs.
- Haz que el agente compruebe si hay trabajos activos y te enseñe cualquier comando de deploy antes de ejecutarlo.
- Pídele que reproduzca los fallos primero en un Docker local con la misma imagen. El coordinador del repo corre en local y sus tests unitarios simulan una flota.
- Pide una tabla por trabajo: chunks, reintentos, hedges lanzados y ganados, desajustes y el chunk más lento con su instancia.

## Preguntas frecuentes

### ¿Cómo evitas que un chunk colgado bloquee todo el render de un video?
Dale a cada chunk un deadline y un límite sin progreso, aplicados por el coordinador y por un watchdog dentro del contenedor. Si pasa cualquiera de los dos, destruye la instancia y renderiza el chunk otra vez en una nueva.

### ¿Por qué el timeout de Remotion no detectó un render colgado?
En mi caso el render se congeló de una forma que el timeout de 180 segundos de Remotion nunca notó, probablemente el navegador o la decodificación de video. Así que no te apoyes solo en el timeout del renderer; vigila el progreso de frames desde fuera del proceso de render.

### ¿Cómo detecto chunks de video corruptos?
Calcula un SHA-256 donde se genera cada chunk y compáralo donde aterrice el archivo, antes de unirlos. Un archivo puede tener el tamaño correcto y los bytes equivocados sin que haya ningún error en ninguna parte.

### ¿Una instancia reiniciada debe contar como un reintento fallido?
No. Un reinicio no dice nada del chunk. Cuenta los reinicios aparte, con un límite mayor, y guarda el presupuesto de reintentos del chunk para los errores que él provoca.

### ¿Es seguro hacer un deploy mientras corre un trabajo de render?
Evítalo. Con la política de scheduling más antigua de Cloudflare, un deploy reinicia las instancias en marcha, y esa fue la única causa confirmada de mis reinicios. Haz que tu script de deploy se niegue mientras haya trabajos corriendo.

### ¿Merece la pena el hedging de chunks lentos?
Solo con reglas estrictas. Duplicar cada rezagado lanzó 57 y 159 ejecuciones extra en dos trabajos, y ganaron 1 y 0. Haz hedging solo de ejecuciones medidas como lentas, como mucho del 5 % de los chunks.

### ¿Qué debe llevar un evento de fallo de render?
Un tipo fijo, un nivel, el id del trabajo, el índice del chunk, el número de intento, la instancia, la fase, el texto del error y las últimas líneas del log. Nunca emails, contenido de los medios ni URLs prefirmadas.

## Siguientes pasos

- La arquitectura en la que encajan estos arreglos: [Cómo renderizar Remotion y HyperFrames en Cloudflare Containers](/blogs/remotion-hyperframes-cloudflare-containers).
- Dónde aparecen los reintentos y los duplicados en la factura: [Cloudflare Containers vs AWS Lambda para renderizar video](/blogs/cloudflare-containers-vs-aws-lambda-video-rendering).
- Monta la parte del seguimiento de errores: [Cómo usar PostHog para el seguimiento de errores](/blogs/posthog-error-tracking-coolify-vercel).

Estas reglas funcionan detrás del render en la nube de [Subclip](subclip:inline-self-healing-render), mi editor de escritorio para videos largos con subtítulos y gráficos en movimiento hechos con código.
