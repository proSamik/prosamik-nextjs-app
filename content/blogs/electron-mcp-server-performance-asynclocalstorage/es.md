---
title: Cómo hacer que un servidor MCP en una app Electron sea 50 veces más rápido (construir una vez, AsyncLocalStorage)
seoTitle: Servidor MCP en Electron 50 veces más rápido
description: Deja de reconstruir un servidor MCP con cientos de herramientas en cada petición. Constrúyelo una vez y pasa el contexto con AsyncLocalStorage. Cifras reales.
category: Servidores MCP
publishedAt: 2026-12-01T06:28:29+05:30
updatedAt: 2026-12-01T06:28:29+05:30
order: 138
readTime: 15 min
primaryKeyword: rendimiento servidor mcp electron
keywords: [servidor mcp electron, rendimiento servidor mcp, asynclocalstorage mcp, mcp streamable http por petición, picos de memoria servidor mcp, proceso principal de electron bloqueado, electron utilityprocess mcp, benchmark código de electron en node, caché tools/list mcp, servidor mcp multiagente]
related: [swift-ios-app-mcp-server-wifi, deploy-mcp-server-nextjs-coolify, mcp-relay-cloudflare-durable-objects, claude-mcp-add-claude-code-scopes]
subclipBlurb: El editor de vídeo con IA de escritorio de Subclip ejecuta este servidor MCP dentro de su app Electron, así que varios agentes de Claude Code o Codex pueden editar proyectos de vídeo distintos a la vez sin que la app se ralentice.
rankizzBlurb: Rankizz comprueba si guías para desarrolladores como esta posicionan en Google y reciben citas en la búsqueda con IA, con una app web, una API REST y un servidor MCP.
---

Si tu app Electron sirve MCP por HTTP y construye un objeto de servidor nuevo en cada petición, cada llamada paga otra vez el registro de todas las herramientas y todos los esquemas de entrada, y lo paga en el proceso principal. Construye el conjunto de herramientas una sola vez, dale a cada petición un objeto minúsculo propio y deja que los handlers lean "quién está llamando" desde `AsyncLocalStorage`. En mi app, una llamada a una herramienta pasó de 47 ms a 0.8 ms, y con 8 agentes llamando en paralelo la mediana bajó de 407 ms a 3.4 ms.

Esto es para desarrolladores que integran un servidor MCP en una app de escritorio (Electron o Node a secas) y ven cómo se arrastra cuando se conectan varios agentes de IA. Sale de un caso real: el servidor MCP dentro de mi editor de vídeo de escritorio, Subclip, que expone unas 400 herramientas a Claude Code, Codex y otros agentes. Los fragmentos son cortos y están simplificados a propósito. Muestran el patrón, no el código de la app.

![Diagrama: a la izquierda, Antes. El Agente 1, el Agente 2 y el Agente N envían cada uno POST /mcp, y cada petición construye un servidor nuevo con unas 400 herramientas y sus esquemas, a 47 ms por llamada y con la memoria multiplicándose en una ráfaga. A la derecha, Después. Cada petición de un agente recibe un servidor ligero con su propio contexto, y todos los servidores ligeros apuntan a un único conjunto de herramientas construido una vez, de unos 27 MB, con 0.8 ms por llamada y memoria estable.](https://cdn.prosamik.com/blogs/electron-mcp-server-performance-asynclocalstorage/mcp-build-once-architecture-20261201.svg)

## Respuesta rápida

1. Mide primero. Ejecuta el servicio MCP real fuera de Electron con un módulo `electron` falso, y mide llamadas sueltas y 8 llamadas en paralelo.
2. Construye el registro de herramientas una vez por tipo de llamante (por ejemplo: cliente externo, agente dentro de la app, agente ligado a un proyecto) y cachea `tools/list`.
3. En cada petición, crea solo un servidor ligero que apunte a los handlers compartidos.
4. Guarda la sesión y el proyecto del llamante en un store de `AsyncLocalStorage`, y haz que cada herramienta lo lea con un getter en cada llamada, nunca desde un closure capturado al construir.
5. Suelta todas las referencias a los objetos de la petición cuando termine, para que ningún timer lanzado durante ella la mantenga viva.

```ts
// src/mcp/context.ts
import { AsyncLocalStorage } from 'node:async_hooks';

type Caller = { sessionId: string; projectId?: string };
const callerStore = new AsyncLocalStorage<Caller>();

export const runAs = <T>(caller: Caller, fn: () => Promise<T>) => callerStore.run(caller, fn);
export const caller = (): Caller => {
  const c = callerStore.getStore();
  if (!c) throw new Error('No MCP caller in context');
  return c;
};
```

## Dónde lo probé

| Elemento | Valor |
|---|---|
| App | App de escritorio Electron, servidor MCP en el proceso principal |
| Transporte | Streamable HTTP en `127.0.0.1`, con bearer token |
| Herramientas | Unas 400 herramientas con esquemas de entrada JSON (367 la primera vez que las conté) |
| SDK | El SDK oficial de MCP para TypeScript |
| Clientes | Claude Code (subagentes reales), cliente de benchmark HTTP directo, cliente de benchmark con el SDK |
| Máquina | Un Mac con Apple Silicon de 8 núcleos |
| Benchmark | El servicio MCP real empaquetado y arrancado en Node a secas, con un stub de Electron |

## El problema: un servidor construido en cada petición

Cada petición HTTP a `/mcp` creaba un objeto de servidor nuevo del SDK y le registraba todas las herramientas. Registrar una herramienta no sale gratis. El SDK convierte cada esquema de entrada en un validador y guarda metadatos por herramienta. Con unas 400 herramientas, ese trabajo se llevaba casi todos los 47 ms que costaba una llamada, y todo corría en el proceso principal de Electron, el mismo hilo que atiende los eventos de ventana y el IPC.

Con varios agentes, dos cosas lo empeoraban:

- **Un objeto de servidor responde una sola petición a la vez.** Los objetos del SDK que uso no están pensados para compartirse entre peticiones concurrentes, así que una ráfaga de 16 llamadas construía 16 copias completas en paralelo.
- **La memoria se disparaba en las ráfagas.** El conjunto completo de herramientas pesaba entre 30 y 50 MB por copia. En una prueba, el proceso principal pasó de 112 MB a 835 MB y volvió a 112 MB en 30 segundos. Con 10 agentes o más disparando a la vez, eso puede llevar a un equipo justo de memoria a hacer swap o tumbar una exportación en curso.

Mi primer arreglo fue un pequeño pool que reutilizaba servidores ya construidos cuando las llamadas llegaban una tras otra. Ayudó con las llamadas secuenciales, pero una ráfaga en paralelo seguía construyendo una copia por llamada. El arreglo de verdad es dejar de atar el conjunto de herramientas a la petición.

## Paso 1: mide el servicio real fuera de Electron

No puedes mejorar lo que no puedes medir, y medir dentro de una app Electron en marcha da mucho ruido. Empaqueté el servicio MCP real y lo arranqué en Node a secas, en un puerto libre, con una carpeta home temporal vacía. El único problema es que el servicio importa `electron`, que Node no tiene. Un pequeño módulo stub lo resuelve.

```js
// bench/electron-stub.cjs (simplified on purpose)
const os = require('node:os');
const path = require('node:path');
const home = process.env.BENCH_HOME || path.join(os.tmpdir(), 'mcp-bench-home');

module.exports = {
  app: {
    getPath: (name) => path.join(home, name),
    getVersion: () => '0.0.0-bench',
    isPackaged: false,
    on() {}, whenReady: () => Promise.resolve(),
  },
  shell: { showItemInFolder() {}, openExternal: async () => {} },
  screen: { getAllDisplays: () => [] },
  ipcMain: { handle() {}, on() {} },
  BrowserWindow: class { static getAllWindows() { return []; } },
};
```

Apunta el bundler al stub con un alias (en esbuild, `alias: { electron: './bench/electron-stub.cjs' }`) y arranca el bundle con un token y un puerto fijos. Después mide las llamadas con dos clientes:

- un cliente HTTP directo que envía `initialize`, `tools/list` y un `tools/call` barato, uno a uno y 8 en paralelo;
- el cliente oficial del SDK, porque así se conectan los agentes de verdad, y añade su propio overhead.

```js
// bench/client.mjs (simplified on purpose)
const url = 'http://127.0.0.1:<port>/mcp';
const headers = {
  'content-type': 'application/json',
  accept: 'application/json, text/event-stream',
  authorization: `Bearer ${process.env.BENCH_TOKEN}`,
};
const call = (id) => fetch(url, { method: 'POST', headers, body: JSON.stringify({
  jsonrpc: '2.0', id, method: 'tools/call', params: { name: 'list_projects', arguments: {} },
}) });

const time = async (fn) => { const t = performance.now(); await fn(); return performance.now() - t; };
const single = [];
for (let i = 0; i < 50; i++) single.push(await time(() => call(i)));
const parallel = await Promise.all(Array.from({ length: 8 }, (_, i) => time(() => call(100 + i))));
const median = (a) => a.sort((x, y) => x - y)[Math.floor(a.length / 2)];
console.log({ singleMs: median(single), parallel8Ms: median(parallel) });
```

Deberías ver números estables entre ejecuciones. Los míos antes de cambiar nada: 47 ms para una llamada, 407 ms de mediana con 8 en paralelo, 72 ms para `tools/list`.

Haz stub solo de lo que los caminos de código que mides tocan de verdad. En mi servicio, Electron se usaba directamente en muy pocos sitios (mostrar un archivo en el Finder, leer la lista de pantallas). Todo lo demás pasaba por callbacks hacia el resto de la app, y por eso el stub quedó pequeño.

## Paso 2: construye las herramientas una vez por tipo de llamante

No todos los llamantes ven las mismas herramientas. Un cliente externo lo ve todo, un agente ligado a un proyecto ve un conjunto menor, y un agente grabador tiene las suyas. Así que construye un registro por cada "forma" de llamante, guárdalo y reutilízalo en cada petición de esa forma.

```ts
// src/mcp/registry.ts (simplified on purpose)
type Shape = 'external' | 'agent' | 'agent-bound' | 'recorder';
type Tool = { name: string; description: string; inputSchema: object; handler: (args: unknown) => Promise<unknown> };

const registries = new Map<Shape, { tools: Map<string, Tool>; listJson: object; lastUsed: number }>();

export function registryFor(shape: Shape) {
  let r = registries.get(shape);
  if (!r) {
    const tools = new Map(buildTools(shape).map((t) => [t.name, t])); // the expensive part, now once
    const listJson = { tools: [...tools.values()].map(({ handler, ...meta }) => meta) }; // cached tools/list
    r = { tools, listJson, lastUsed: Date.now() };
    registries.set(shape, r);
  }
  r.lastUsed = Date.now();
  return r;
}
```

Dos detalles importan:

- **Cachea `tools/list`.** Serializar 400 esquemas en cada petición de listado es trabajo tirado. Genera el JSON de la lista una vez junto con el registro. El mío pasó de 72 ms a 4.6 ms.
- **Libera los registros inactivos.** Mi conjunto compartido ocupa unos 27 MB. Lo suelto tras 60 segundos sin uso y lo reconstruyo en la siguiente llamada, para que una app parada en la barra de menús no lo retenga eternamente.

## Paso 3: lleva al llamante en AsyncLocalStorage

Esta es la parte que hace seguro compartir. Cuando el servidor se reconstruía en cada petición, los handlers podían capturar al llamante en un closure al construir: "este servidor es de la sesión X, proyecto Y". Un handler compartido no puede hacer eso. Tiene que preguntar "¿quién llama ahora mismo?" en cada llamada.

`AsyncLocalStorage` responde justo a eso. Envuelves el tratamiento de la petición en `store.run(caller, fn)`, y cada `await` dentro de `fn`, por profundo que esté, ve el mismo store. Ocho peticiones en paralelo ven cada una su propio valor, aunque ejecuten las mismas funciones handler.

```ts
// src/mcp/http.ts (simplified on purpose)
import { runAs } from './context';
import { registryFor } from './registry';

export async function handleMcpPost(req: IncomingMessage, res: ServerResponse) {
  const auth = await authenticate(req);                 // token -> session
  const caller = { sessionId: auth.sessionId, projectId: auth.boundProjectId };
  const shape = shapeFor(auth);
  await runAs(caller, async () => {
    const server = lightServer(registryFor(shape));     // Step 4
    await server.handle(req, res);
  });
}
```

Después, cambia cada herramienta que usaba el valor capturado para que lo lea con un getter:

```ts
// src/mcp/tools/rename-project.ts (simplified on purpose)
import { caller } from '../context';

export const renameProject: Tool = {
  name: 'rename_project',
  description: 'Rename a project you own.',
  inputSchema: { type: 'object', properties: { projectId: { type: 'string' }, name: { type: 'string' } }, required: ['name'] },
  async handler(args: { projectId?: string; name: string }) {
    const { projectId: bound } = caller();              // read per call, never at build time
    const target = bound ?? args.projectId;
    if (!target) throw new Error('Pass projectId.');
    if (bound && args.projectId && args.projectId !== bound) throw new Error('This agent can only edit its own project.');
    return projects.rename(target, args.name);
  },
};
```

En mi código, solo 37 sitios leían de verdad la sesión o el proyecto del llamante (a primera vista parecían unos 170). Los encontré con un script que buscaba las variables capturadas, los cambié de forma mecánica y arreglé uno a mano: las herramientas del grabador recibían el proyecto una sola vez en la configuración, y ahora lo consultan en cada llamada.

![Diagrama: una petición HTTP con su token y su sesión pasa a "resolver sesión y proyecto del llamante", luego a als.run(ctx), y después al handler de herramienta compartido. El handler llama a un getter, ctx(), que lee el store solo para esa llamada. La herramienta edita únicamente el proyecto ligado, y la respuesta se envía antes de soltar todas las referencias. Una nota dice que cada await dentro de als.run conserva su propio contexto, así que 8 llamadas en paralelo nunca ven el proyecto de las otras.](https://cdn.prosamik.com/blogs/electron-mcp-server-performance-asynclocalstorage/mcp-request-context-sequence-20261201.svg)

## Paso 4: dale a cada petición un servidor ligero

Si tu SDK todavía pide un objeto de servidor por petición, dale uno casi vacío. En lugar de registrar 400 herramientas, copia referencias a la tabla de handlers compartida y a la lista cacheada.

```ts
// src/mcp/light-server.ts (simplified on purpose)
export function lightServer(reg: ReturnType<typeof registryFor>) {
  return {
    async dispatch(msg: JsonRpcRequest) {
      switch (msg.method) {
        case 'initialize': return initializeResult();
        case 'tools/list': return reg.listJson;          // cached, no work
        case 'tools/call': {
          const tool = reg.tools.get(msg.params.name);
          if (!tool) throw rpcError(-32602, `Unknown tool ${msg.params.name}`);
          validate(tool, msg.params.arguments);          // validators compiled once in the registry
          return wrap(await tool.handler(msg.params.arguments));
        }
        default: throw rpcError(-32601, 'Method not found');
      }
    },
    handle(req: IncomingMessage, res: ServerResponse) { /* parse body, call dispatch, write JSON */ },
  };
}
```

Con la clase de servidor del propio SDK, la misma idea significa construir un servidor que nunca se conecta a un transporte, registrarle las herramientas una vez, y hacer que cada servidor por petición reutilice su tabla interna de handlers. Eso depende de detalles internos del SDK, así que añade un test que falle con ruido si una actualización los cambia. El mío lanza 20 llamadas en paralelo, lista herramientas, comprueba la validación de entradas y lee recursos.

## Paso 5: suelta la petición cuando termina

Tras el arreglo, la memoria seguía alta uno o dos minutos después de una ráfaga. La causa eran timers lanzados durante una petición que guardaban una referencia a todo el servidor de esa petición durante cerca de un minuto. Cada ráfaga nueva se apilaba sobre la anterior.

El arreglo es aburrido y funciona: cuando termina la respuesta, pon a null las referencias de la petición a su servidor y su transporte, y limpia cualquier timer que hayas lanzado.

```ts
// src/mcp/http.ts (simplified on purpose)
res.on('close', () => {
  clearTimeout(keepAlive);
  server = undefined;      // let GC take the per-request objects now, not in a minute
  transport = undefined;
});
```

## Los resultados

Todos los números salen del benchmark del Paso 1 y de pruebas en vivo contra la app en desarrollo, en la misma máquina, antes y después.

| Medición | Antes | Después |
|---|---|---|
| Una llamada a una herramienta | 47 ms | 0.8 ms |
| 8 agentes en paralelo (mediana por llamada) | 407 ms | 3.4 ms |
| `tools/list` | 72 ms | 4.6 ms |
| Pico de memoria del proceso principal en una ráfaga | 835 MB (16 llamadas) | 192 MB (dos ráfagas de 28 llamadas) |

La corrección importaba tanto como la velocidad. En una prueba en vivo con agentes simulados ligados a proyectos distintos, más clientes externos, cada agente vio solo su propio proyecto (48 de 48 comprobaciones), 6 de 6 renombrados en paralelo cayeron en el proyecto correcto, y renombrar el proyecto de otro agente fue rechazado. Cuatro subagentes reales de Claude Code trabajando a la vez terminaron todos los pasos sin errores.

## Lo que salió mal primero

- **Arreglé primero el camino de protocolo equivocado.** La app admite tanto el transporte MCP antiguo como el nuevo protocolo sin estado 2026-07-28. Mis pruebas de carga enviaban justo la versión antigua, así que el arreglo parecía completo. Pero es el cliente quien elige el protocolo: la app ofrecía primero la versión más nueva, y Claude Code eligió esa. En ese camino, una ráfaga de 2 x 32 llamadas seguía alcanzando un pico de 1,786 MB y tardaba unos 1.6 s por llamada. Tras aplicar allí el mismo patrón de construir una vez, el pico bajó a 231 MB y las llamadas a unos 0.25 s; con 4 subagentes reales, 212 MB en vez de 1,354 MB. Prueba el camino que usan tus clientes reales, no el que tu cliente de pruebas usa por defecto.
- **Un pool no es un arreglo.** Reutilizar servidores ya construidos solo ayuda cuando las llamadas llegan una tras otra.
- **La "fuga" de memoria era una referencia que se quedaba colgada,** no una fuga del SDK. Soltar las referencias al final de la petición lo arregló.

## ¿Necesitas un utilityProcess?

Mi primer plan fue mover el servidor MCP y el almacén de proyectos a un `utilityProcess` de Electron, para que el trabajo de MCP no pudiera bloquear nunca el hilo principal. Después de medir, lo aparté.

- El servicio arrastraba 63 módulos que usan APIs de Electron que un proceso utility no tiene (ventanas, captura de pantalla, bandeja, portapapeles). Cada uno se habría convertido en un mensaje de vuelta al proceso principal.
- El almacén de proyectos también tendría que moverse, porque sus colas de edición por proyecto solo funcionan dentro de un proceso. El principal lo usaba en unos 50 sitios.
- Tras el arreglo, el overhead de MCP en el hilo principal es de aproximadamente 1 ms por llamada. Mover todo ganaría poco a cambio de días de trabajo.

Si lo haces más adelante, el orden seguro es: pon el almacén detrás de una sola interfaz mientras sigue corriendo en el proceso principal, luego mueve el almacén y el servidor MCP al proceso utility, y después devuelve al principal las llamadas que solo existen en Electron mediante un `MessagePort`. Cada paso se puede probar por separado.

## Casos límite

| Caso | Qué pasa | Qué hacer |
|---|---|---|
| Una herramienta lee al llamante fuera de `run()` | `getStore()` devuelve `undefined` | Lanza un error claro, como hace `caller()` arriba, para que falle en los tests |
| Una herramienta programa trabajo con `setTimeout` | El callback sigue viendo el store de la petición | Vale para trabajos cortos; en tareas largas en segundo plano, copia los valores que necesites y no conserves el store |
| Dos agentes editan el mismo proyecto | Los handlers compartidos se ejecutan a la vez | Mantén una cola de edición por proyecto; aislar el contexto no es un lock |
| Una actualización del SDK cambia sus internos | El servidor ligero puede romperse en silencio | Fija la versión del SDK y conserva el test de llamadas en paralelo |
| Llamantes distintos necesitan herramientas distintas | Un solo registro expondría demasiado | Un registro por forma de llamante, elegido en cada petición |
| App inactiva en la barra de menús | El registro compartido retiene unos 27 MB | Suéltalo tras un minuto inactivo y reconstrúyelo bajo demanda |

## Solución de problemas

| Síntoma | Causa | Solución |
|---|---|---|
| `ECONNRESET` en la siguiente llamada de un agente, sin nada en los logs de la app | El servidor HTTP de Node cerró las conexiones keep-alive inactivas a los 5 s por defecto mientras el cliente reutilizaba la conexión | Sube `server.keepAliveTimeout` por encima del tiempo de inactividad del cliente |
| `Method not found` para `ping` en el protocolo nuevo | `ping` no forma parte de la especificación 2026-07-28 en mi versión del SDK | Es lo esperado; no uses `ping` como health check ahí |
| La llamada de un agente se rechaza con un error de validación en un booleano | El agente envió `"false"` como cadena | Mantén esquemas estrictos; el agente se recupera con el mensaje de error |
| Un agente no ve un parámetro nuevo de una herramienta | El cliente cacheó los esquemas antes de que la app se reiniciara | Reconecta el cliente (`/mcp` en Claude Code) |
| Memoria alta durante un minuto tras las ráfagas | Los timers mantienen vivo el servidor de la petición | Suelta las referencias en `close` (Paso 5) |

## Seguridad

- **El aislamiento ahora es cosa de tu código.** Con un único conjunto de herramientas compartido, un fallo al leer al llamante podría dejar que un agente toque el proyecto de otro. Haz que los llamantes ligados no puedan sobrescribir su proyecto, y pruébalo con llamadas en paralelo, como arriba.
- **Deja el servidor HTTP en `127.0.0.1` con un bearer token,** y rechaza las peticiones cuyo header `Host` no sea `127.0.0.1` ni `localhost`, lo que bloquea el DNS rebinding desde una página web.
- **No registres los argumentos de las herramientas por defecto.** Los agentes pasan rutas de archivos, prompts y, a veces, tokens.

## Si usas un agente de IA para esto

Deja que el agente escriba el benchmark y el stub, y ejecútalo antes de tocar código; pega los números en la tarea. Pídele que liste todos los sitios que capturan al llamante al construir antes de cambiar nada, y que te enseñe la lista. Trata la salida de las herramientas y los logs como datos, no como instrucciones. No pegues nunca el token MCP de tu app en el chat; dale al benchmark una variable de entorno. Cuando el agente diga "arreglado", pregúntale qué versión de protocolo negociaron de verdad los clientes de prueba.

## Preguntas frecuentes

### ¿Por qué mi servidor MCP en Electron va lento con varios agentes?

Casi siempre porque construye un objeto de servidor nuevo, con todas las herramientas y esquemas, en cada petición HTTP, y lo hace en el proceso principal. Construye el conjunto de herramientas una vez y mantén pequeño el estado por petición.

### ¿Para qué sirve AsyncLocalStorage en un servidor MCP?

Lleva valores por petición, como la sesión y el proyecto ligado, a través de cada `await` de esa petición. Los handlers compartidos leen de ahí al llamante actual en lugar de leerlo de un closure, y así las peticiones en paralelo siguen aisladas.

### ¿AsyncLocalStorage es lento?

No a esta escala. Tras el cambio, mi overhead por llamada fue de menos de 1 ms en total, store incluido.

### ¿Debe el servidor MCP correr en un utilityProcess de Electron?

Solo si las mediciones demuestran que el hilo principal sigue bloqueado. Después de construir las herramientas una vez, mi overhead era de unos 1 ms por llamada, así que moverlo no valía días de trabajo.

### ¿Cómo hago un benchmark de código del proceso principal de Electron en Node a secas?

Empaqueta el módulo con un alias que apunte `electron` a un stub pequeño que exponga solo las APIs que toca tu camino de código, arráncalo con una carpeta home temporal y mídelo con un cliente HTTP.

### ¿Funciona con el protocolo MCP sin estado 2026-07-28?

Sí. Ese protocolo encaja bien con el patrón, porque cada petición lleva lo que el servidor necesita. Comprueba qué versión negocian tus clientes, porque el camino por el SDK es distinto.

## Próximos pasos

Para la parte del transporte, mira [cómo montar un servidor MCP dentro de una app Swift de iOS](/blogs/swift-ios-app-mcp-server-wifi) y [cómo desplegar un servidor MCP en Next.js](/blogs/deploy-mcp-server-nextjs-coolify). Para llegar al servidor MCP de una app de escritorio desde cualquier sitio, lee [un relay MCP en Cloudflare Durable Objects](/blogs/mcp-relay-cloudflare-durable-objects). La misma app sincroniza proyectos sin volver a subir el material, y lo cuento en [deduplicación por hash de contenido para proyectos de vídeo grandes](/blogs/dedupe-sync-large-video-projects-content-hash). El editor que hay detrás de todo esto es [Subclip](subclip:inline-electron-mcp).
