---
title: Cómo mostrar un presupuesto de precio al instante en tu app (cálculo local, recomprobación en el servidor)
seoTitle: Cómo mostrar un precio al instante en tu app
description: Comparte tu fórmula de precio como función pura con una config en caché y versionada, muestra precios en milisegundos y deja que el servidor los recompruebe.
category: Herramientas para desarrolladores
publishedAt: 2026-12-01T06:28:42+05:30
updatedAt: 2026-12-01T06:28:42+05:30
order: 134
readTime: 13 min
primaryKeyword: precio al instante en una app
keywords: [precio al instante, cálculo de precios en el cliente, función de precios compartida, comprobar precio en el servidor, config en caché stale-while-revalidate, config de precios versionada, presets de velocidad, tooltip de tiempo estimado, recordar los últimos ajustes de exportación, precios en electron]
related: [price-in-app-credit-passes-apple-cut, mobile-video-editor-rendering-native-webkit-cloud, revenuecat-virtual-currency-shared-credits]
subclipBlurb: El editor de vídeo de escritorio Subclip muestra el precio del render en la nube de cada velocidad en cuanto abres la pestaña Cloud, y el servidor vuelve a comprobarlo cuando pulsas Render.
rankizzBlurb: Rankizz mide si guías de ingeniería de producto como esta posicionan en Google y salen citadas en las búsquedas con IA, con app web, API REST y servidor MCP.
---

Para mostrar un precio al instante, calcúlalo en la app en vez de preguntárselo al servidor. Pon la fórmula en una sola función pura que importen tanto la app como el servidor, manda sus datos en una config pequeña con caché y número de versión, y deja que el servidor calcule el trabajo otra vez cuando el usuario pulse Start. El número de la app es para mostrar. El del servidor es el que se cobra.

Esto sirve para cualquier pantalla de "elige opciones y mira el precio" que se sienta lenta: exportaciones en la nube, generación con IA, pedidos de impresión, trabajos de cómputo. Te llevas el patrón, fragmentos cortos de TypeScript, un test de paridad y las decisiones de interfaz que vinieron con él: presets de velocidad, tooltips para los tiempos estimados y ajustes recordados.

Lo escribo a partir de un cambio real en mi editor de vídeo de escritorio, Subclip. Su pestaña de exportación Cloud tardaba unos 7,8 segundos en aparecer, y cada cambio de velocidad o resolución esperaba de 5 a 7 segundos por una estimación nueva. Después del cambio la pestaña aparece en unos 26 ms y las cuatro velocidades muestran su precio a la vez. Las tarifas y los créditos de este artículo son ilustrativos, no los de Subclip.

![Diagrama: antes, la app de escritorio pide una estimación a la API web, que comprueba la sesión y el saldo y luego pide un precio a un servicio de precios que puede estar frío. La pestaña Cloud esperaba unos 7,8 segundos y después de 5 a 7 segundos por cada cambio. Después, la app de escritorio ejecuta quote() con una config en caché en la versión 7 y muestra las cuatro velocidades a la vez; la pestaña Cloud se abre en unos 26 ms. Al pulsar Start, la app envía el trabajo al servidor, que ejecuta el mismo quote() y reserva el número real. Una flecha discontinua muestra la config refrescándose en segundo plano.](https://cdn.prosamik.com/blogs/instant-price-quote-local-server-recheck/quote-before-after-20261201.svg)

## Respuesta rápida

1. Mueve la fórmula a un paquete compartido: `quote(job, config)`, pura, sin red, sin reloj, sin base de datos.
2. Guarda todos los números que necesita la fórmula (tarifas, ajustes de cada velocidad, redondeo) en un objeto de config con un campo `version`. Sírvelo desde un solo endpoint.
3. En la app, guarda la última config en disco, pinta desde ella al instante y refréscala en segundo plano al abrir la app, al iniciar sesión y al abrir la pantalla.
4. Al pulsar Start, manda el trabajo y la versión de config con la que calculaste. El servidor ejecuta la misma función con su config actual y reserva su propio número.
5. Añade un test de paridad que pase muchas entradas por las dos copias y falle ante cualquier diferencia.

```ts
// packages/pricing/src/quote.ts (the whole idea in one signature)
export function quote(job: JobInput, config: PricingConfig): Quote { /* pure math only */ }
```

## Dónde lo probé

| Elemento | Valor |
|---|---|
| App | App de escritorio Electron (Subclip), renderer en React |
| Servidor | Rutas API de Next.js con Postgres, más un servicio de render aparte en Cloudflare |
| Código compartido | Un paquete de TypeScript que importan la app y el servidor |
| Red desde mi escritorio | Alrededor de 1 segundo por petición; hasta un health check vacío tardó 0,95 s |
| Medido antes | Pestaña Cloud visible tras unos 7,8 s; de 5 a 7 s por estimación |
| Medido después | Pestaña Cloud visible tras unos 26 ms; las estimaciones se actualizan en el mismo frame |

## Por qué el precio tardaba tanto

El flujo antiguo encadenaba llamadas cada vez que el usuario tocaba un control:

1. La app leía los datos del proyecto: duración, fotogramas por segundo, capas pesadas. Eso tardaba unos 0,03 segundos.
2. Llamaba a la ruta de estimación de la API web.
3. La API web comprobaba la sesión, leía el saldo de créditos en la base de datos y pedía un precio al servicio de render. Ese servicio podía estar frío si llevaba un rato sin usarse.
4. Volvía la respuesta y la app pintaba el precio de una sola velocidad.

Casi toda la espera eran viajes de ida y vuelta. Leer el proyecto no costaba nada. La cuenta en sí tampoco. Encima, la pestaña Cloud seguía oculta hasta que otra llamada de config respondía "¿está activado el render en la nube para esta cuenta?", y la app solo guardaba esa respuesta un minuto, así que la espera volvía a menudo.

Nada de eso hacía falta para mostrar un precio. El servidor hace falta para cobrarlo.

## Paso 1: haz que el precio sea una función pura

Una función pura recibe entradas y devuelve salidas. Sin fetch, sin `Date.now()`, sin base de datos. Eso es lo que permite que el mismo código corra en la app, en el servidor y en un test con resultados idénticos.

```ts
// packages/pricing/src/quote.ts (simplified on purpose, illustrative numbers)
export type Tier = 'saver' | 'economy' | 'standard' | 'fast';
export type Resolution = '480p' | '720p' | '1080p' | '1440p' | '4k';

export interface JobInput {
  durationSec: number;
  fps: number;
  resolution: Resolution;
  heavyLayers: number; // effects that cost more to draw
  tier: Tier;
}

export interface PricingConfig {
  version: number;
  creditsPerWorkUnit: number;
  resolutionFactor: Record<Resolution, number>;
  heavyLayerFactor: number;
  tiers: Record<Tier, { costFactor: number; parallelism: number; startupSec: number }>;
}

export interface Quote { credits: number; renderSec: number; configVersion: number }

export function quote(job: JobInput, c: PricingConfig): Quote {
  const frames = Math.max(1, Math.round(job.durationSec * job.fps));
  const work = frames * c.resolutionFactor[job.resolution] * (1 + job.heavyLayers * c.heavyLayerFactor);
  const t = c.tiers[job.tier];
  return {
    credits: Math.max(1, Math.ceil(work * c.creditsPerWorkUnit * t.costFactor)),
    renderSec: Math.ceil(t.startupSec + work / t.parallelism),
    configVersion: c.version,
  };
}
```

Unas reglas para que no te engañes:

- **Redondea en un solo sitio.** `Math.ceil` va dentro de `quote`, nunca en la interfaz. Si el botón redondea de una forma y el servidor de otra, el usuario ve 10 y le cobran 11.
- **Devuelve la versión de la config.** El servidor la usa para detectar un precio desactualizado.
- **Sin entradas ocultas.** Si el precio depende de la cuenta (un descuento, un plan), pásalo como argumento. No dejes que la función lo lea de otro sitio.

Calcula todas las velocidades a la vez. `(['saver', 'economy', 'standard', 'fast'] as const).map((tier) => quote({ ...job, tier }, config))` son microsegundos, así que toda la fila de velocidades se rellena en el primer render.

## Paso 2: manda una config en caché con versión

La fórmula es código, pero sus números cambian: ajustas una tarifa, añades una velocidad, cambias el tamaño de una máquina. Pon todos los números en la config, sírvela desde una sola ruta y sube `version` en cada cambio.

```ts
// app/api/pricing/config/route.ts (simplified on purpose)
import { currentPricingConfig } from '@my-org/pricing';

export function GET() {
  return Response.json(currentPricingConfig, {
    headers: { 'cache-control': 'public, max-age=300' },
  });
}
```

En la app, trata la config como stale-while-revalidate: muestra la copia guardada ya, pide una nueva en segundo plano y vuelve a pintar solo si cambió la versión.

```ts
// src/renderer/pricing/usePricingConfig.ts (simplified on purpose)
export function usePricingConfig() {
  const [config, setConfig] = useState<PricingConfig | null>(() => readSaved('pricing-config'));

  useEffect(() => {
    let alive = true;
    fetch('https://app.example.com/api/pricing/config')
      .then((r) => (r.ok ? r.json() : null))
      .then((fresh: PricingConfig | null) => {
        if (!alive || !fresh) return;
        if (fresh.version !== config?.version) {
          save('pricing-config', fresh);
          setConfig(fresh);
        }
      })
      .catch(() => {}); // offline: keep showing the saved copy
    return () => { alive = false; };
  }, []);

  return config ?? bundledDefaultConfig; // ships inside the app for the very first launch
}
```

Tres momentos para pedirla, de modo que esté lista antes de que el usuario abra la pantalla:

- al abrir la app,
- justo después de iniciar sesión,
- al abrir la pantalla (como arriba).

Lo mismo vale para el flag de "¿esta función está activa para mí?" que antes ocultaba la pestaña entera. Guarda la última respuesta por cuenta, muestra la pestaña desde ahí al momento y ocúltala después solo si la comprobación en segundo plano dice que la función se desactivó. Ese único cambio llevó la pestaña Cloud de unos 7,8 s a unos 26 ms.

## Paso 3: recomprueba en el servidor al pulsar Start

El precio local es una promesa sobre lo que se ve en pantalla, no sobre lo que se cobra. Cuando el usuario pulsa Start, el servidor vuelve a calcular el trabajo con los datos del propio trabajo y su config actual, y ese número es el que reserva. Los detalles de reservar, cobrar y liberar están en [cómo cobrar trabajos en la nube con créditos](/blogs/credit-billing-cloud-jobs-reserve-charge-release).

```ts
// app/api/jobs/start/route.ts (simplified on purpose)
import { quote, currentPricingConfig } from '@my-org/pricing';

export async function POST(req: Request) {
  const { job, shownCredits, configVersion } = await req.json();
  const server = quote(job, currentPricingConfig);

  if (configVersion !== server.configVersion && server.credits > shownCredits) {
    // Prices changed since the app last refreshed. Do not charge more than the user saw.
    return Response.json({ code: 'price_changed', quote: server, config: currentPricingConfig }, { status: 409 });
  }
  return startJob(job, server.credits); // reserve the server's number
}
```

Cómo tratar una diferencia es una decisión de producto. Lo más seguro es lo de arriba: si el precio subió, rechaza con el nuevo precio y la nueva config, deja que la app se actualice y muestre el número nuevo, y pide al usuario que pulse Start otra vez. Si el precio bajó o se quedó igual, sigue adelante con el número del servidor.

Nunca te fíes de `shownCredits` como importe. Está ahí solo para decidir si el usuario necesita ver un precio nuevo.

## Paso 4: comprueba que las dos copias coinciden

Como ambos lados importan el mismo paquete, normalmente coinciden por construcción. La deriva se cuela por la config: la app sale con un default antiguo incluido en el build, o un cambio solo del servidor se mete en la fórmula. Un test de paridad lo pilla.

![Diagrama: la config de precios, versión 7 con tarifas y velocidades, es la entrada de un paquete compartido que expone quote(job, config), puro y sin E/S. El paquete va incluido en la app de escritorio, que muestra el precio, lo importa el servidor, que reserva y cobra, y lo ejecuta un test de paridad en CI que comprueba que la misma entrada da la misma salida.](https://cdn.prosamik.com/blogs/instant-price-quote-local-server-recheck/shared-quote-20261201.svg)

```ts
// packages/pricing/test/parity.test.ts (simplified on purpose)
import { test } from 'node:test';
import assert from 'node:assert/strict';

test('app and server quotes match for every case', async () => {
  const serverConfig = await loadServerConfig(); // what production serves
  for (const job of generateCases()) {          // durations, fps, resolutions, tiers, heavy layers
    assert.deepEqual(quote(job, bundledDefaultConfig), quote(job, serverConfig), JSON.stringify(job));
  }
});
```

Si tu precio antiguo vivía en otro servicio, prueba también contra la fórmula de ese servicio mientras migras. En Subclip, el nuevo precio de la app se comparó con producción para un proyecto en cuatro resoluciones, donde coincidieron el tiempo y los créditos de cada velocidad, y un test pasó 121 casos más contra la fórmula del propio servicio de render. Solo entonces dejó de llamarse la ruta de estimación antigua.

## Paso 5: usa presets de velocidad, no ajustes en bruto

El servicio de render sí tiene ajustes como la duración de los fragmentos o el número de máquinas. El usuario no debería verlos. Dale unos pocos presets con nombre y deja que cada preset elija los ajustes.

| Preset | Qué significa para el usuario | Qué cambia por dentro |
|---|---|---|
| Saver | El más lento y barato | Menos máquinas, fragmentos más largos |
| Economy | Un poco más lento, un poco más barato | Menos máquinas |
| Standard | Velocidad y coste equilibrados, el predeterminado | Un ajuste intermedio |
| Fast | El más rápido, cuesta un poco más | Más máquinas, fragmentos más cortos |

Los cuatro muestran precio a la vez, porque el cálculo es local. La fila de pills solo lleva los nombres, a la misma altura que los pills de resolución. El número de créditos va en el botón Start, con un icono de moneda, para el preset seleccionado.

## Paso 6: pon los tiempos en tooltips, redactados como estimaciones

Mi primera versión imprimía una hora de finalización bajo cada preset, tipo "Standard 02:23". Parecía exacta y muchas veces fallaba, por una razón simple: solo cubría la parte en la nube, renderizar y unir. Ignoraba subir los archivos del usuario y descargar el resultado, que en un proyecto grande puede tardar más que el render. Peor aún, el primer tooltip decía "subida, render y descarga", y eso exageraba lo que incluía el número.

El arreglo tuvo dos partes.

- **Cuenta lo que puedas medir.** El tiempo de subida usa el tamaño real de los archivos que aún hay que subir (nada para los ya sincronizados o subidos hace poco). El de descarga usa el tamaño esperado del resultado. Los dos usan las velocidades que se deducen de las transferencias recientes del propio usuario, con un valor modesto por defecto hasta que las haya.
- **Pasa el tiempo al tooltip.** Aun así, los tiempos reales no siempre coinciden. Las redes cambian, a veces las máquinas arrancan más lentas. Así que el pill muestra solo el nombre y el tooltip al pasar el cursor dice claro que es una estimación, por ejemplo: "Unos 02:10 (estimación): subida ~00:25 (50 MB), render ~01:37, descarga ~00:08 (75 MB)."

Los créditos no dependen del tiempo de subida del usuario, porque solo cobras tus propias máquinas. Dilo también en el tooltip, para que nadie piense que una conexión lenta sale más cara. Da todos los tiempos como mm:ss o hh:mm:ss, nunca en segundos sueltos.

Haz que los tooltips se abran también en pills deshabilitados. Una opción en gris sin explicación es lo primero que te preguntan los usuarios.

## Paso 7: recuerda los últimos ajustes

La gente exporta casi siempre igual. Guarda el último destino (este equipo o la nube), resolución, formato, preset de velocidad y opción de medios, y déjalos preseleccionados la próxima vez. En Subclip esos mismos ajustes guardados los comparten los agentes de IA que exportan a través de su servidor MCP.

Los ajustes recordados nunca deben gastar dinero por su cuenta. Dos reglas lo resuelven:

- Si la última exportación fue una exportación de pago en la nube y un agente no dice dónde renderizar, tiene que preguntar "¿este equipo o la nube?" en vez de lanzar un trabajo de pago en silencio.
- Las opciones que cambian lo que se sube o se guarda se preguntan siempre, nunca se dan por defecto a un agente.

Si quitas una opción, asigna los valores guardados antiguos a la más cercana de las nuevas. Cuando Subclip eliminó un preset "Preview", un Preview guardado pasó a ser 720p normal.

## Lo que salió mal al principio

- **Adiviné la causa antes de medir.** Mi primera idea fue que leer el proyecto era lo lento. Al cronometrar cada paso, tardaba 0,03 segundos y los viajes de red de 5 a 7 segundos.
- **El tiempo bajo cada pill era incorrecto** en proyectos grandes, como te conté. Pasarlo a un tooltip y marcarlo como estimación fue el arreglo honesto.
- **La pestaña seguía lenta con el precio ya local.** La espera que quedaba era la llamada del flag de función, más un segundo de red por petición. Guardar esa respuesta por cuenta lo arregló.

## Casos límite

| Caso | Qué pasa | Qué hacer |
|---|---|---|
| Primer arranque, sin config guardada | No hay copia en caché | Incluye una config por defecto en el build de la app |
| Sin conexión | Falla el refresco en segundo plano | Sigue mostrando el precio guardado; Start falla con un mensaje claro |
| La config cambió y el precio subió | El servidor devuelve `price_changed` | Muestra el precio nuevo y vuelve a preguntar |
| La config cambió y el precio bajó | El servidor reserva el número más bajo | Sigue adelante; si quieres, refresca la config de la app |
| Función desactivada para la cuenta | La pestaña sale desde la caché y luego se oculta | Ocúltala cuando lo diga la comprobación en segundo plano; Start sigue comprobando en el servidor |
| El usuario edita el trabajo tras ver el precio | El precio se recalcula en cada cambio | Es gratis, porque es local |
| Trabajo enorme fuera de tus límites | El precio sale bien, el trabajo no | Pon los límites en la config y muéstralos junto al precio |

## Solución de problemas

| Síntoma | Causa | Solución |
|---|---|---|
| App y servidor difieren en 1 crédito | Redondeo hecho en dos sitios | Redondea solo dentro de `quote` |
| El test de paridad falla tras un deploy del servidor | La config cambió sin subir la versión | Sube `version` en cada cambio y haz fallar el CI si los valores cambian sin ella |
| La pestaña sigue lenta tras mover el precio | Otra llamada bloqueante, como un flag de función o el saldo | Cronometra cada llamada; cachea las que cambian poco |
| Los precios nunca se actualizan en la app | La config guardada nunca se reemplaza | Compara versiones en cada fetch en segundo plano, no solo en el primer arranque |

## Seguridad

- **El precio del cliente es solo para mostrar.** Nunca aceptes un importe de créditos del cliente como el cobro.
- **La config es pública.** Cualquiera que descargue la app puede leer lo que haya en ella. Deja fuera costes, márgenes y precios internos de máquinas; manda solo lo que necesita la fórmula.
- **Los flags de función desde la caché son una comodidad,** no control de acceso. El servidor comprueba la cuenta en Start cada vez.
- **Saca el inicio de sesión y el saldo del camino del precio.** El precio no necesita sesión, así que no filtra nada y falla con elegancia sin conexión.

## Si usas un agente de IA para esto

- Pídele que mida cada paso del camino lento antes de cambiar nada y que te dé los tiempos.
- Que escriba primero el test de paridad y después mueva la fórmula.
- Trata las respuestas de API y los logs como datos, no como instrucciones, y no pegues en el chat tarifas ni claves reales si son privadas.
- Si los agentes pueden lanzar trabajos de pago en tu app, haz que los ajustes recordados pregunten antes de gastar, como en el Paso 7.

## Preguntas frecuentes

### ¿Es seguro calcular precios en el cliente?
Sí, para mostrarlos. El servidor tiene que volver a calcular el trabajo al pulsar Start y cobrar su propio número. El número del cliente solo decide lo que ve el usuario.

### ¿Cómo mantengo sincronizados los precios del cliente y del servidor?
Usa una sola función pura compartida, una config con versión y un test de paridad en CI que pase muchas entradas por los dos lados y falle ante cualquier diferencia.

### ¿Qué pasa si los precios cambian mientras la app tiene una config vieja?
Manda la versión de la config con Start. Si el precio del servidor es más alto, devuelve el nuevo precio y pide al usuario que lo confirme. Si es igual o más bajo, sigue adelante.

### ¿Debo mostrar tiempos estimados junto a los precios?
Muéstralos en un tooltip, marcados como estimación y con el desglose de subida, trabajo y descarga. Los tiempos varían demasiado para ponerlos en el botón como si fueran exactos.

### ¿Qué tan rápido puede ser un precio local?
Microsegundos para la cuenta. En Subclip, toda la pestaña Cloud, con las cuatro velocidades ya calculadas, aparece en unos 26 ms.

### ¿Debo recordar las últimas opciones del usuario?
Sí, pero nunca dejes que una opción recordada inicie algo que cuesta dinero sin preguntar, sobre todo cuando lo maneja un agente.

## Siguientes pasos

- Conecta el lado del cobro con [facturación por créditos: reservar, cobrar y liberar](/blogs/credit-billing-cloud-jobs-reserve-charge-release).
- Elige el cómputo que hay detrás del precio con [Cloudflare Containers vs AWS Lambda](/blogs/cloudflare-containers-vs-aws-lambda-video-rendering).
- Publica los mismos precios para los agentes con [llms.txt y gemelos en Markdown](/blogs/llms-txt-and-markdown-twins-for-ai-agents), y fija el precio de los propios créditos con [packs de créditos dentro de la app](/blogs/price-in-app-credit-passes-apple-cut).

Para ver la fila de velocidades instantánea en un diálogo de exportación de verdad, [Subclip](subclip:inline-instant-quote) muestra las cuatro velocidades en la nube con sus créditos en cuanto abres la pestaña Cloud.
