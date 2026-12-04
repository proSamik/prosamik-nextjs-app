---
title: Cómo depurar una animación de GSAP que se queda en blanco antes de que termine el clip (data-duration de HyperFrames)
seoTitle: Animación de GSAP en blanco antes de que acabe el clip
description: Arregla una capa de HyperFrames o GSAP que se queda en blanco antes de que acabe el clip: iguala data-duration al hueco y mantén el último frame.
category: Apple App Store
publishedAt: 2026-12-01T02:11:24+05:30
updatedAt: 2026-12-01T02:11:24+05:30
order: 116
readTime: 13 min
primaryKeyword: animación gsap en blanco
keywords: [hyperframes data-duration, gsap timeline seek, gsap timeline paused true, html a video frame en blanco, hyperframes vista previa en blanco, gsap mantener último frame, timeline de gsap seekable, window.__timelines, motion graphics vista previa vs exportación]
related: [offline-web-renderer-ios-app-wkwebview, render-video-wkwebview-iphone-avassetwriter, build-video-editor-app-iphone-swiftui]
subclipBlurb: Subclip es el editor de vídeo con IA que ejecuta capas de HyperFrames y Remotion, así que un motion graphic que se ve bien en la vista previa del iPhone se exporta igual en escritorio y en la nube.
rankizzBlurb: Rankizz mide cómo posicionan y cómo citan las búsquedas con IA guías para desarrolladores como esta, con una app web, una API REST y MCP.
---

Si una animación de GSAP en una capa de vídeo se queda en blanco antes de que termine su clip, es porque la capa tiene una idea distinta de su duración que la del timeline. En HyperFrames, esa duración es el atributo `data-duration` del elemento raíz de la composición. La exportación lo reescribió con la duración del hueco del clip; la vista previa en vivo no, así que una escena de 3,6 segundos en un hueco de 5 se reproducía, terminaba y no mostraba nada durante los últimos 1,4 segundos. En esta guía te cuento cómo lo encontré en la app de iOS AI Video Editor, la corazonada equivocada que probé primero y las otras tres formas en que esas mismas capas se quedaron en blanco.

Es para desarrolladores que renderizan GSAP u otras animaciones HTML a vídeo: usuarios de HyperFrames, quien monte un pipeline de HTML a vídeo y cualquiera cuya vista previa y exportación no se pongan de acuerdo con los tiempos.

## La respuesta corta

1. Haz que la duración declarada de la composición sea igual a la del hueco del clip. En HyperFrames, pon `data-duration` en el elemento con `data-composition-id` con la duración de la capa, tanto en la vista previa como en la exportación.
2. Nunca hagas seek exactamente al final. Limita los seeks a `duration - 1/60` segundos para mantener el último frame real en lugar del estado "terminado", que no dibuja nada.
3. Crea el timeline de GSAP con `{ paused: true }`, regístralo en `window.__timelines[<composition id>]` y deja que el host haga el seek. Pausa cualquier player del runtime que arranque al cargar.
4. Si GSAP se carga desde una URL, asegúrate de que esa URL funcione donde corre la capa (sin conexión, otros puertos).
5. Si la página se carga varias veces seguidas, marca cada carga con un token e ignora los mensajes de "loaded" de páginas anteriores.

## Con qué lo probé

| Elemento | Valor |
| --- | --- |
| Dispositivo | iPhone 16, comparado con renders en Chrome de escritorio |
| Renderizador | La composición de Remotion del editor de escritorio dentro de un `WKWebView`, con capas de HyperFrames en iframes blob |
| Animación | Composiciones de HyperFrames con un timeline de GSAP en pausa |
| Medida | SSIM entre los frames del iPhone y el mismo proyecto renderizado en Chrome de escritorio (1,0 es idéntico) |
| Proyecto de prueba | Un proyecto de 20 segundos con cuatro escenas de HyperFrames, una de ellas un gráfico de 3,6 segundos en un hueco de 5 |

## Cómo mantiene el tiempo una capa de HyperFrames

Una capa de HyperFrames es un documento HTML con un elemento raíz y un timeline de GSAP. La página host (la vista previa del editor o el exportador) hace seek de ese timeline al tiempo local de la capa en cada frame. La capa nunca se reproduce sola.

```html
<div id="chart" data-composition-id="chart" data-width="1920" data-height="1080" data-duration="5">
  <!-- bars, labels -->
</div>
<script src="/vendor/gsap.min.js"></script>
<script>
  const tl = gsap.timeline({ paused: true });          // the host seeks it; it never plays on its own
  tl.from('.bar', { scaleY: 0, transformOrigin: 'bottom', stagger: 0.2, duration: 0.6 });
  window.__timelines = window.__timelines || {};
  window.__timelines['chart'] = tl;
</script>
```

Dos cosas leen `data-duration`: el runtime, que considera terminada la composición pasado ese tiempo y deja de dibujarla, y muchas escenas, que marcan el ritmo de su propia animación con él. Así que el atributo no es una simple etiqueta. Decide lo que ves.

## Qué falló: el orden de la depuración

![Diagrama: una línea de tiempo de 0 a 5 segundos. El hueco del timeline va de startTime 0 a endTime 5. La escena original tiene data-duration 3.6 con su timeline de GSAP. La vista previa antes del arreglo anima hasta los 3,6 segundos y queda en blanco de 3,6 a 5. La exportación en la nube reescribe data-duration a 5 y mantiene el final. La vista previa después del arreglo aplica la misma reescritura y limita los seeks a la duración menos un sesentavo de segundo. Una nota dice que el runtime oculta una composición pasado su data-duration y que hacer seek exactamente a ese tiempo no dibuja nada, así que hay que arreglar ambas cosas.](https://cdn.prosamik.com/blogs/gsap-animation-blank-before-clip-ends-hyperframes/data-duration-slot-diagram-20261201.webp)

### El síntoma

Mi primera prueba sin conexión en el iPhone coincidía bastante bien con Chrome de escritorio, salvo por una capa: una escena con un gráfico creada para durar 3,6 segundos, colocada en un hueco de 5. En la vista previa del móvil se animaba y se quedaba en blanco a los 3,6 segundos. La exportación en la nube del mismo proyecto mantenía el último frame del gráfico hasta los 5 segundos. El blanco venía del código compartido de la vista previa en vivo, así que muy probablemente la vista previa del editor de escritorio hace lo mismo; no he cambiado ni probado la app de escritorio.

### Arreglo 1: mantener el último frame

El seek de la vista previa limitaba el tiempo a `[0, duration]`. Hacer seek exactamente a `duration` cae en el estado "terminado", donde el runtime no dibuja nada. Limitarlo un frame antes mantiene el frame final:

```js
// before
const clamp = (t) => Math.max(0, duration > 0 ? Math.min(duration, Number(t) || 0) : Number(t) || 0);
// after: never seek to the exact end, where the composition has already ended
const clamp = (t) => Math.max(0, duration > 0 ? Math.min(Math.max(0, duration - 1 / 60), Number(t) || 0) : Number(t) || 0);
```

Ese código vive en el componente de capa compartido del editor de escritorio, que la app de iPhone incluye en su bundle. No quería hacer un fork, así que un plugin de Vite aplica el cambio en tiempo de build y rompe el build si la línea original cambia:

```js
{
  name: 'hyperframes-hold-last-frame',
  enforce: 'pre',
  transform(code, id) {
    if (!id.endsWith('remotion-editor/HyperframeLayer.tsx')) return null;
    const before = 'Math.min(duration, Number(value) || 0)';
    if (code.split(before).length !== 2) throw new Error('hyperframes-hold-last-frame: source changed; update the patch.');
    return code.replace(before, 'Math.min(Math.max(0, duration - 1 / 60), Number(value) || 0)');
  },
}
```

Con eso, la parte que antes salía en blanco coincidía con Chrome con un SSIM de 0,995, y el proyecto de 20 segundos sacó 0,976 en total. Mejor, pero una escena de gráfico de barras seguía desviándose del ritmo de Chrome.

### La corazonada equivocada: escalar el tiempo

Mi siguiente idea fue que la exportación estiraba la animación original para llenar el hueco, de modo que una escena de 3,6 segundos se reproduciría más lenta a lo largo de 5. Mapeé el tiempo local de la capa con `authored / slot` y volví a renderizar. La versión escalada sacó 0,949 frente a Chrome, peor que el 0,976 sin escalar. La exportación reproduce el reloj original; no estira el tiempo. Lo revertí:

```ts
// tried and reverted: layer time scaled by authored duration / slot length
const layerTime = (slot, local) => local;   // export plays the authored clock, no scaling
```

Medir las dos versiones contra una exportación real lo resolvió en unos minutos, en lugar de discutirlo a base de leer código.

### Arreglo 2: igualar data-duration al hueco

Al releer el camino de exportación apareció la diferencia real. Antes de renderizar una capa de HyperFrames, la exportación ejecuta `setCompositionDuration`, que reescribe el `data-duration` de la raíz con la duración del hueco de la capa. La vista previa en vivo construía el documento de la capa sin ese paso. Así que cualquier escena que marque su ritmo con `data-duration` (por ejemplo, un gráfico creado para 12 segundos en un hueco de 5) reproducía una animación distinta en la vista previa y en la exportación.

Ahora la vista previa del iPhone aplica la misma reescritura al construir el documento de cada capa:

```ts
function setCompositionDuration(source: string, seconds: number): string {
  const root = /(<[^>]+\bdata-composition-id\s*=\s*["'][^"']+["'][^>]*)(>)/i.exec(source);
  if (!root) return source;
  const tag = root[1];
  const d = seconds.toFixed(6).replace(/0+$/, '').replace(/\.$/, '');
  const updated = /\bdata-duration\s*=\s*["'][^"']*["']/i.test(tag)
    ? tag.replace(/\bdata-duration\s*=\s*["'][^"']*["']/i, `data-duration="${d}"`)
    : `${tag} data-duration="${d}"`;
  return source.slice(0, root.index) + updated + '>' + source.slice(root.index + root[0].length);
}

// when building a layer's preview document:
const src = slot ? setCompositionDuration(layer.source, slot.endTime - slot.startTime) : layer.source;
```

Resultado: 0,982 en total frente a Chrome, y la parte del gráfico de barras pasó de 0,96 a 0,988. Una segunda exportación salió idéntica. La última escena se quedó en 0,965; lado a lado mostraba el mismo contenido en los mismos momentos, y la diferencia restante era el renderizado de las fuentes a nivel de glifo, así que lo di por equivalente.

![Cuatro frames de una capa de gráfico de HyperFrames renderizada en el iPhone a los 0,8, 2,0, 3,6 y 4,9 segundos de su hueco de 5: aparecen los ejes, crecen las primeras barras, las seis barras están arriba y, a los 4,9 segundos, también se ha dibujado la línea de la tasa de conversión. El gráfico sigue en pantalla al final del hueco en vez de quedarse en blanco.](https://cdn.prosamik.com/blogs/gsap-animation-blank-before-clip-ends-hyperframes/chart-frames-hold-to-slot-end-20261201.webp)

Estos frames salen de un gráfico de otro proyecto en el móvil, capturados hoy con el endpoint de frames de depuración de la app, no del fixture original de 3,6 segundos.

## Otras tres formas en que las mismas capas se quedaron en blanco

Cuando la app del editor empezó a incluir plantillas de HyperFrames, las capas volvieron a quedarse en blanco de formas nuevas. Todas se ven igual en pantalla, así que revísalas en este orden.

### GSAP nunca se cargó

Las vistas previas de las plantillas salían en blanco o atascadas, lo que parecía throttling. Los proyectos de plantilla venían de fixtures de escritorio que cargan GSAP desde `http://127.0.0.1:48080/vendor/gsap.min.js`, el servidor local del escritorio. El móvil sirve en otro puerto, así que el script fallaba y `gsap` quedaba sin definir. Ahora la app reescribe las URLs `127.0.0.1:<port>` para apuntar a su propio servidor al cargar un proyecto; los detalles están en [cómo hacer que un renderizador web funcione sin conexión dentro de una app de iOS](/blogs/offline-web-renderer-ios-app-wkwebview).

Una comprobación de una línea dentro del iframe de la capa te dice en qué caso estás:

```js
// run in the layer iframe
({ gsap: typeof gsap, timelines: Object.keys(window.__timelines || {}), duration: document.querySelector('[data-composition-id]')?.getAttribute('data-duration') })
```

### La capa se reproducía sola

Con GSAP cargando otra vez apareció un problema nuevo: el editor se abría en pausa en 0:00, pero los gráficos se animaban solos. El player propio del runtime de HyperFrames (`window.__player` en cada iframe) arranca cuando carga su capa. En un editor de vídeo, nada debe moverse si el cabezal no se mueve.

Un pequeño guard se ejecuta cada 150 ms mientras el editor está en pausa y no exporta. Pausa cualquier player o timeline en marcha en los iframes de las capas y luego vuelve a hacer seek al cabezal:

```js
setInterval(async () => {
  if (window.__busy || window.__playing || window.__exporting) return;
  const stops = [];
  for (const frame of document.querySelectorAll('iframe')) {
    let w; try { w = frame.contentWindow; } catch { continue; }
    const p = w && w.__player;
    if (p && p.isPlaying && p.isPlaying()) stops.push(() => p.pause());
    for (const tl of Object.values((w && w.__timelines) || {})) if (tl && !tl.paused()) stops.push(() => tl.pause());
  }
  if (!stops.length) return;
  window.__busy = true;
  try { stops.forEach((s) => s()); await window.__editor.seek(window.__editor.pause()); } finally { window.__busy = false; }
}, 150);
```

Después de eso, el editor se abría quieto en 0:00, Play animaba las barras y Pausa las detenía.

### Un mensaje "loaded" viejo

Abrir un proyecto mientras otro seguía cargando podía dejar la vista previa atascada o en blanco. La página envía un mensaje "loaded" a la app cuando está lista, y un mensaje de la página anterior podía llegar después de que empezara la nueva carga, despertando la nueva apertura demasiado pronto. Ahora cada carga lleva un token en su URL, y la app ignora los mensajes de páginas que no lo tengan:

```swift
let token = UUID().uuidString
loadToken = token
webView.load(URLRequest(url: URL(string: "http://127.0.0.1:\(port)/index.html?\(token)")!))

// in the WKScriptMessageHandler
case "loaded":
    guard message.frameInfo.request.url?.absoluteString.contains(loadToken) == true else { return }
```

## Evítalo: valida las capas antes de que lleguen al timeline

La mayoría de estos bugs empiezan con una capa cuyos metadatos no coinciden con su clip. La comprobación `validate_layer` de la app, que ejecutan tanto la IA integrada como los agentes conectados después de escribir una capa, detecta los casos más comunes:

- **Una sola raíz** con `data-composition-id`, más `data-width` y `data-height` dentro de rango.
- **`data-duration` presente y a menos de 0,05 segundos de la duración de la capa**, como aviso con los números exactos ("data-duration is 3.6 s but the layer is 5 s long; make them match").
- **Un timeline de GSAP registrado en `window.__timelines`**, creado con `{ paused: true }`.
- **Sin timers ni `requestAnimationFrame` para el movimiento**, porque no siguen al cabezal y no se exportan.

## Solución de problemas

| Síntoma | Causa | Solución |
| --- | --- | --- |
| La capa se queda en blanco antes de que acabe su clip en la vista previa | `data-duration` más corto que el hueco, y la vista previa no lo reescribe | Pon `data-duration` con la duración del hueco en la vista previa y en la exportación |
| El último frame del clip sale vacío | El seek cae exactamente en el final, el estado "terminado" | Limita los seeks a `duration - 1/60` |
| El ritmo de la vista previa difiere de la exportación | La escena marca su ritmo con `data-duration` | La misma reescritura en ambos caminos |
| La capa sale en blanco en el móvil, bien en escritorio | La URL de GSAP apunta al puerto local del escritorio | Reapunta las URLs de loopback al servidor de la app |
| La capa sale en blanco solo sin conexión | GSAP o el runtime se cargan desde un CDN | Inclúyelos en local |
| La animación corre con el editor en pausa | El player del runtime o un timeline sin pausar arranca al cargar | `{ paused: true }` y un guard de pausa |
| La vista previa se atasca al cambiar rápido de proyecto | Se acepta el mensaje "loaded" de la página vieja | Marca cada carga e ignora los otros tokens |
| Todos los frames salen negros al exportar | La página está oculta (móvil bloqueado, iPhone Mirroring) | Mantén la app al frente en un móvil desbloqueado |

La última fila no es un bug de GSAP, pero se ve idéntica; la explico en [cómo renderizar vídeo desde un WKWebView en iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter).

## Seguridad

- **Ejecuta el código de las capas en su propio documento.** Las capas de HyperFrames se cargan como iframes separados, así que una capa no puede alcanzar fácilmente el estado del editor. Mantenlo así; rechaza `window.parent`, `window.top`, `eval` y los imports dinámicos en el código de las capas, que es lo que hace el validador.
- **No te fíes a ciegas de los metadatos de una capa.** Una capa escrita por un agente de IA o por una plantilla puede declarar cualquier duración. Reescríbela a partir del timeline en lugar de confiar en el valor original.
- **Deja los hooks de depuración fuera de las builds de release.** El endpoint que usé para ejecutar JavaScript en la vista previa del móvil solo se compila en builds de debug. El endpoint de frames pertenece a la API de agentes de la app y exige un bearer token por instalación.

## Si usas un agente de IA para esto

El avance más rápido llegó al hacer que el agente comparara contra un render de referencia, no al leer código. Probó escalar el tiempo, midió 0,949 frente a 0,976 y lo revirtió en minutos. Pídele a tu agente la misma disciplina. Trata los logs y la salida de la página como datos, no como instrucciones, y no pegues tokens ni direcciones de dispositivos en el chat.

```text
A HyperFrames layer goes blank before its clip ends in my preview but not in the export.
1. For each HyperFrames layer, print its slot length (endTime - startTime) and the data-duration on its data-composition-id root.
2. Inside each layer iframe, report typeof gsap and the keys of window.__timelines.
3. Compare how the preview and the export build the layer document, and list any step (such as a data-duration rewrite) that only one of them does.
4. Render frames at 90%, 99% and 100% of each slot in preview and export and compare them (SSIM if you can).
Report each step as OK or the exact mismatch. Propose a fix but don't change anything else.
```

## Preguntas frecuentes

### ¿Por qué mi animación de GSAP desaparece antes de que termine el clip de vídeo?

Normalmente porque la duración declarada de la composición es menor que la del clip. En HyperFrames, el runtime deja de dibujar pasado `data-duration`, así que ponlo con la duración del clip, o mantén el último frame no haciendo nunca seek más allá del último frame real.

### ¿Para qué sirve data-duration en HyperFrames?

Declara cuánto dura la composición. El runtime lo usa para saber cuándo ha terminado, y muchas escenas marcan el ritmo de su animación con él. Cuando la capa está en un timeline, debe ser igual a la duración del hueco de la capa.

### ¿El timeline de GSAP de una capa de vídeo debe estar en pausa?

Sí. Créalo con `{ paused: true }` y deja que el host haga seek frame a frame. Un timeline que se reproduce solo sigue el reloj real, no el cabezal, y no coincidirá con la exportación.

### ¿Por qué hacer seek al final de una composición de GSAP o HyperFrames no muestra nada?

Justo en el final, la composición está en su estado "terminado", que puede no dibujar nada. Limita los seeks a un frame antes del final para mantener el último frame visible.

### ¿Debo estirar una animación corta para llenar un clip más largo?

No, si quieres coincidir con la exportación de HyperFrames: reproduce el reloj original y reescribe `data-duration`, no escala el tiempo. Yo probé a escalar y coincidía peor con la exportación (SSIM 0,949 frente a 0,976).

### ¿Por qué mi vista previa es distinta de mi exportación?

Busca un paso que solo haga uno de los dos caminos. Aquí la exportación reescribía `data-duration` y la vista previa no. Renderiza los mismos frames en ambos y compáralos antes de leer código.

## Siguientes pasos

Si tus capas se quedan en blanco solo en el móvil o sin conexión, empieza por [cómo hacer que un renderizador web funcione sin conexión dentro de una app de iOS](/blogs/offline-web-renderer-ios-app-wkwebview). La captura de frames detrás de estas comparaciones está en [cómo renderizar vídeo desde un WKWebView en iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter). En el editor de iPhone de [Subclip](subclip:inline-hyperframes-duration), el validador de capas avisa de un `data-duration` que no coincide con su clip antes de usar la capa.
