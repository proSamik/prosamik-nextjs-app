---
title: Cómo hacer que un renderer web funcione offline dentro de una app de iOS
seoTitle: Renderer WKWebView offline en iOS: guía paso a paso
description: Ejecuta un renderer de Remotion o HyperFrames offline en una app de iOS: caza peticiones ocultas a CDN, empaqueta runtimes y fuentes, y localiza el contenido.
category: Apple App Store
publishedAt: 2026-12-01T02:12:16+05:30
updatedAt: 2026-12-01T02:12:16+05:30
order: 115
readTime: 14 min
primaryKeyword: wkwebview offline
keywords: [wkwebview offline ios, bloquear red wkwebview, empaquetar web app ios offline, remotion offline ios, hyperframes offline, servidor http local ios 127.0.0.1, fuentes offline wkwebview, cachear recursos remotos wkwebview, gsap offline]
related: [render-video-wkwebview-iphone-avassetwriter, gsap-animation-blank-before-clip-ends-hyperframes, build-video-editor-app-iphone-swiftui, swift-ios-app-mcp-server-wifi]
subclipBlurb: Subclip es el editor de vídeo con IA cuya composición corre offline en esta app de iOS, así que un proyecto con capas de Remotion y HyperFrames se previsualiza y se exporta en el iPhone sin conexión.
rankizzBlurb: Rankizz mide cómo posicionan y cómo las citan los buscadores con IA guías de desarrollo como esta, con una app web, una API REST y MCP.
---

Un renderer web dentro de una app de iOS solo funciona offline si cada byte que pide la página sale del propio teléfono. Y eso es más que empaquetar tu JavaScript: hay que encontrar y reemplazar los runtimes que se cargan desde un CDN, Google Fonts, las fotos que una capa descarga de internet y las URLs que apuntan al servidor local de otra máquina. En esta guía te cuento cómo encontré cada una en la app de iOS AI Video Editor, que ejecuta en un `WKWebView` la composición de Remotion del editor de escritorio, y cómo conseguí que el resultado offline fuera igual que el online.

Es para desarrolladores de iOS que meten código web dentro de una app (una composición de vídeo, un motor de gráficos, un juego, un renderer de documentos) y quieren que funcione en modo avión. El servidor loopback, la captura de fotogramas y la exportación están en [cómo renderizar vídeo desde un WKWebView en iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter); este post va solo de los recursos y la red.

## Por qué offline

Hay dos motivos, uno práctico y otro de confianza:

- **Exportaciones gratis y privadas.** Exportar en local no cuesta nada y no sube nada. Si una sola fuente o script viene de internet, un teléfono en un avión o con mala conexión exporta algo distinto, o no exporta nada.
- **Lo que previsualizas es lo que exportas.** Si la vista previa cargó una fuente desde un CDN y la exportación corrió sin ella, el resultado sería distinto. Una única fuente para todos los recursos elimina ese desfase.

Cuando me pregunté si "lo que previsualizo en el iPhone es lo que exporto, offline, con Remotion y HyperFrames incluidos", la respuesta fue que sí, pero solo después de resolver las cuatro dependencias ocultas que verás más abajo.

## Respuesta rápida

1. Ejecuta tu página una vez con toda la red bloqueada excepto tu servidor local (un `WKContentRuleList` lo hace) y apunta cada petición que falle.
2. Empaqueta los runtimes y las librerías que la página carga desde CDN y reescribe sus URLs en tiempo de build hacia una ruta local `/vendor/`.
3. Cambia Google Fonts por un `fonts.css` local y los archivos de fuentes.
4. Para el contenido multimedia que un proyecto descarga de internet, registra cada URL remota durante una ejecución online, descarga los archivos dentro del proyecto e instala un pequeño shim que asigne las URLs remotas a las copias locales.
5. Reescribe las URLs absolutas `http://127.0.0.1:<port>` de los proyectos guardados hacia el puerto que usa de verdad el servidor de tu app.
6. Acepta, y di con claridad, qué sigue necesitando red.

## Con qué lo probé

| Elemento | Valor |
| --- | --- |
| Dispositivo | iPhone 16, prueba tipo modo avión bloqueando peticiones en el web view |
| Renderer | La composición de Remotion del editor de escritorio compilada con Vite, más el runtime de HyperFrames y GSAP |
| Servidor | Un pequeño servidor HTTP dentro de la app en `127.0.0.1`, el primer puerto libre de diez |
| Tamaño del bundle | Build web de unos 51 MB, `/vendor` (runtime, GSAP, fuentes) de unos 1,5 MB |
| Herramientas | Scripts de Node con Chrome headless (puppeteer-core) para descubrir y descargar recursos remotos |
| Comparación | SSIM contra el mismo proyecto renderizado en Chrome de escritorio (1.0 es idéntico) |

## De dónde sale cada petición

![Diagrama: La página del WKWebView con el Remotion Player y los iframes de HyperFrames lo carga todo desde http://127.0.0.1 en el puerto de la app. Se sirve desde el bundle de la app o desde el teléfono: el build web de Vite en la raíz (composición, React, Remotion); /vendor/hyperframe.runtime.iife.js, que era una URL de jsdelivr que reescribe un plugin de Vite; /vendor/gsap.min.js, que era una etiqueta script de un CDN; /vendor/fonts.css y los archivos de fuentes, que eran Google Fonts, unos 1,5 MB; /project/ para la carpeta del proyecto con el contenido multimedia y openResult.json; y /project/media/remote/ con archivos nombrados por SHA-256 para fotos, vídeos y fuentes remotos, asignados mediante remote-assets.json y un shim. Las URLs antiguas del proyecto en 127.0.0.1:48080 se reasignan al puerto actual al cargar. Sigue necesitando red: el inicio de sesión, la IA de Subclip y las palabras clave de los subtítulos, la lista y el código de las plantillas, el render en la nube y la sincronización de proyectos, y cualquier URL de capa que nunca se haya visto online.](https://cdn.prosamik.com/blogs/offline-web-renderer-ios-app-wkwebview/offline-renderer-diagram-20261201.webp)

## Paso 1: Bloquea la red y mira qué se rompe

No adivines qué necesita tu página. Bloquea todo menos tu propio servidor y mira. En una app de pruebas, un `WKContentRuleList` bloquea todas las peticiones y después deja pasar las locales:

```swift
let rules = #"""
[{"trigger":{"url-filter":".*"},"action":{"type":"block"}},
 {"trigger":{"url-filter":"^http://127\\.0\\.0\\.1:<port>/"},"action":{"type":"ignore-previous-rules"}},
 {"trigger":{"url-filter":"^blob:"},"action":{"type":"ignore-previous-rules"}},
 {"trigger":{"url-filter":"^data:"},"action":{"type":"ignore-previous-rules"}},
 {"trigger":{"url-filter":"^about:"},"action":{"type":"ignore-previous-rules"}}]
"""#
let list = try await WKContentRuleListStore.default()
    .compileContentRuleList(forIdentifier: "offline", encodedContentRuleList: rules)
config.userContentController.add(list!)
```

Aquí me tropecé con dos cosas:

- **Nada de `|` en `url-filter`.** Mi primera regla permitía `^(blob|data|about):` en un solo patrón. La regex del content blocker de WebKit no admite alternancia, así que la lista no compilaba. Escribe una regla por esquema.
- **Permite `blob:`.** Las capas de HyperFrames se construyen como documentos HTML y se cargan en iframes desde URLs blob. Si las bloqueas, todas las capas de movimiento salen en blanco, lo que parece un fallo offline pero no lo es.

Usa esto solo para probar. La app que publicas no bloquea nada, porque el inicio de sesión, las plantillas y las funciones en la nube necesitan internet.

Cuenta también lo que sigue escapándose. En la página, un `PerformanceObserver` lista todas las peticiones de recursos que no van a tu origen:

```ts
const external = new Set<string>();
new PerformanceObserver((list) => {
  for (const e of list.getEntries())
    if (/^https?:/.test(e.name) && !e.name.startsWith(location.origin)) external.add(e.name);
}).observe({ type: 'resource', buffered: true });
```

Mi primera ejecución offline encontró tres dependencias ocultas: el runtime de HyperFrames desde jsdelivr, GSAP desde jsdelivr y Google Fonts. La app de escritorio descarga el mismo runtime del CDN, así que HyperFrames en escritorio tampoco era offline de verdad.

## Paso 2: Empaqueta los runtimes y reescribe las URLs de CDN en el build

Algunas librerías llevan su CDN fijado en el código. El paquete del player de HyperFrames carga su runtime desde una URL fija de jsdelivr. En vez de parchear `node_modules`, un pequeño plugin de Vite cambia la URL durante el build:

```js
// vite.config.mjs
{
  name: 'local-hyperframes-runtime',
  enforce: 'pre',
  transform(code, id) {
    const cdn = 'https://cdn.jsdelivr.net/npm/@hyperframes/core@<version>/dist/hyperframe.runtime.iife.js';
    if (!id.includes('@hyperframes/player') || !code.includes(cdn)) return null;
    return code.split(cdn).join('/vendor/hyperframe.runtime.iife.js');
  },
}
```

Copia el archivo del runtime a la carpeta `vendor/` de la app y sírvelo desde tu servidor local. Fija la versión en la URL que reemplazas, para que una actualización de la librería que mueva la URL haga fallar tu prueba offline en vez de volver al CDN sin avisar.

GSAP es más sencillo: las capas lo cargan con una etiqueta `<script>`, así que la app sirve `/vendor/gsap.min.js` y el HTML de la capa apunta ahí.

## Paso 3: Incluye las fuentes con un fonts.css local

Google Fonts son dos peticiones: un archivo CSS y los archivos de fuentes que nombra. Reemplaza las dos por una hoja de estilos local y los archivos:

```css
/* vendor/fonts.css */
@font-face { font-family: 'Inter'; font-style: normal; font-weight: 400; font-display: block;
             src: url(/vendor/fonts/inter-latin-400-normal.woff2) format('woff2'); }
```

`font-display: block` importa cuando renderizas vídeo. Con `swap`, los primeros fotogramas pueden dibujarse con una fuente de reemplazo y cambiar después, y en la exportación se nota como un salto. Espera también a `document.fonts.ready` antes del primer fotograma.

Los estilos de subtítulos necesitaban sus propias fuentes (Montserrat, Playfair Display, Dancing Script y Archivo Black, además de tres fuentes serif alojadas en los servidores de Subclip). Empaquetarlas sumó unos 1,1 MB.

El compromiso: el editor de escritorio y su IA pueden elegir cualquiera de unas 1.900 fuentes de Google. Con una lista fija en el teléfono, un proyecto que use otra fuente se muestra y se exporta con una de reemplazo en el iPhone, mientras que en escritorio y en los renders en la nube sigue viéndose bien. Preferí un bundle pequeño y un reemplazo claro antes que una descarga enorme.

## Paso 4: Localiza el contenido remoto dentro del proyecto

Las capas pueden descargar contenido de internet, y algunas construyen las URLs en tiempo de ejecución, por ejemplo ``https://picsum.photos/seed/orbit-${i + 1}/440/560``. Mi proyecto de prueba de Remotion descargaba unas 75 fotos y dos vídeos de demo. Las URLs remotas funcionan bien en iOS cuando hay conexión; offline no están, y ningún motor lo puede arreglar. La solución es descargarlas por adelantado.

Un script de Node lo hace en tres pasos:

1. **Descubrir.** Recoge las URLs `http(s)` literales de contenido multimedia en el código y las props de las capas, y luego renderiza toda la línea de tiempo una vez en Chrome headless y registra cada petición externa que hacen las capas. Así se captan las URLs construidas en tiempo de ejecución.
2. **Descargar** cada archivo en `media/remote/<sha256>.<ext>` dentro del proyecto.
3. **Escribir un manifiesto**, `remote-assets.json`, que asigne cada URL remota a su ruta local.

```json
{ "version": 1, "assets": {
  "https://example.com/photos/cover.jpg": { "path": "media/remote/3f9a….jpg", "bytes": 48213, "mimeType": "image/jpeg" } } }
```

Después, la página instala un shim antes de renderizar nada. Reconecta todas las formas en que una capa puede cargar una URL, así que el código de las capas no se toca:

```js
(function install(win, map, base) {
  const local = (u) => (map[String(u)] ? base + map[String(u)] : null);
  const rewrite = (u) => (typeof u === 'string' || u instanceof win.URL ? local(u) || u : u);
  const f = win.fetch.bind(win);
  win.fetch = (input, init) => f(rewrite(input), init);
  for (const [proto, prop] of [[win.HTMLImageElement.prototype, 'src'], [win.HTMLMediaElement.prototype, 'src']]) {
    const d = Object.getOwnPropertyDescriptor(proto, prop);
    Object.defineProperty(proto, prop, { ...d, set(v) { d.set.call(this, rewrite(v)); } });
  }
  // also: XMLHttpRequest.open, setAttribute('src'|'href'|'poster'), CSS url(...) in styles, FontFace sources
})(window, manifestMap, location.origin + '/project/');
```

Inyecta el mismo shim en cada documento iframe que crees (por eso lo guardo como texto fuente), porque cada iframe tiene su propio `fetch` y sus propios prototipos.

El primer manifiesto del proyecto de prueba tenía 62 archivos: 32 fotos, 27 archivos de fuentes, 2 vídeos y 1 hoja de estilos. Las fuentes fueron una sorpresa, porque las capas también cargaban sus propias web fonts.

| Proyecto de prueba de Remotion, 10 s a 1080p | SSIM vs Chrome de escritorio | Peticiones a internet |
| --- | --- | --- |
| Online | 0.984 | unas 75 fotos, 2 vídeos |
| Offline, antes de localizar | 0.89 (faltan fotos) | todas bloqueadas |
| Offline, después de localizar | 0.984 | 0 |

Un proyecto de prueba de HyperFrames, que solo necesitaba el runtime, GSAP y las fuentes, coincidió con Chrome de escritorio en 0.985 offline.

## Paso 5: Reasigna las URLs loopback a tu puerto

Esto al principio parecía un problema de rendimiento. Las vistas previas de plantillas en el teléfono salían en blanco o se quedaban colgadas, como si algo las frenara. Los proyectos venían de fixtures de escritorio donde cada capa de HyperFrames carga GSAP desde `http://127.0.0.1:48080/vendor/gsap.min.js`, el servidor local del escritorio. El servidor del teléfono corre en el puerto 48190 (o el siguiente libre), así que GSAP nunca cargaba y las capas no dibujaban nada.

No se arregla eligiendo el mismo puerto, porque otra app ya puede tenerlo ocupado. Reescribe las URLs cuando se carga el proyecto:

```swift
/// Stored projects carry absolute http://127.0.0.1:<port>/ URLs from the desktop or an earlier launch.
static func rebaseLocalURLs(_ json: JSON, base origin: String) -> JSON {
    let text = json.serialized()
    // Matches both "http://127.0.0.1:48080" and the JSON-escaped "http:\/\/127.0.0.1:48080".
    let re = try! NSRegularExpression(pattern: #"http:(\\?/)(\\?/)127\.0\.0\.1:\d+"#)
    // ...replace each match with the current origin, escaping slashes where the match was escaped
}
```

Cuida la forma escapada. Dentro de una cadena JSON, el HTML de una capa puede contener `http:\/\/127.0.0.1:48080`, y una búsqueda simple no lo encuentra. Haz la reescritura al cargar, no al guardar, para que el proyecto guardado siga siendo portable entre escritorio, la nube y el teléfono.

## Paso 6: Sírvelo todo desde un único origen

Todo lo anterior acaba detrás del mismo servidor loopback con tres prefijos: `/project/` para la carpeta del proyecto abierto, `/vendor/` para runtimes y fuentes, y `/` para el build web. Un solo origen mantiene la página como contexto seguro, deja que los iframes blob lo compartan y convierte "¿esta petición es externa?" en una comprobación de una línea. El código del servidor y la exportación de snapshots están en [la guía de render con WKWebView](/blogs/render-video-wkwebview-iphone-avassetwriter).

## Qué sigue necesitando red

Offline cubre la edición, la vista previa y la exportación local. Esto sigue necesitando conexión:

| Función | Por qué |
| --- | --- |
| Inicio de sesión | La cuenta vive en el servidor |
| IA de Subclip y palabras clave de subtítulos | Se ejecutan en el servidor |
| Lista y código de plantillas | Se cargan en vivo desde la web, así que las plantillas nuevas no necesitan actualizar la app |
| Render en la nube y sincronización de proyectos | Subida y descarga por diseño |
| Una URL de capa que nunca se descargó online | No hay nada que copiar hasta que se haya visto una vez |

## Solución de problemas

| Síntoma | Causa | Solución |
| --- | --- | --- |
| La lista de reglas de contenido no compila | Alternancia `\|` en `url-filter` | Una regla por patrón |
| Todas las capas de movimiento salen en blanco en la prueba offline | URLs `blob:` bloqueadas | Permite `blob:`, `data:` y `about:` |
| Las capas de HyperFrames salen en blanco offline, pero online bien | Runtime o GSAP cargados desde un CDN | Empaquétalos y reescribe las URLs en el build |
| HyperFrames en blanco incluso online en el teléfono | La URL de GSAP apunta al puerto loopback de otra máquina | Reasigna las URLs `127.0.0.1:<port>` al cargar |
| El texto cambia de fuente en los primeros fotogramas | La web font aún se está cargando | Fuentes locales con `font-display: block` y espera a `document.fonts.ready` |
| Faltan fotos offline | La capa descarga contenido remoto | Regístralo, descárgalo y asígnalo con un manifiesto y un shim |
| El shim funciona en la página pero no en las capas | Los iframes tienen sus propios globales | Inyecta el shim en cada documento iframe |

## Seguridad

- **Enlaza el servidor solo a 127.0.0.1.** Sirve los archivos del proyecto del usuario. Rechaza las rutas con `..`.
- **Descarga los recursos remotos a propósito, no en silencio.** Descargar cada URL que menciona una capa son peticiones a hosts arbitrarios. Hazlo en un paso explícito de importación o sincronización, limita el tamaño de los archivos y acepta solo tipos de contenido multimedia.
- **Trata el código de las capas como no confiable.** Las capas de código pueden escribirlas personas o agentes de IA. El shim solo reescribe URLs; no expongas manejadores de mensajes nativos que hagan más de lo que el renderer necesita.
- **Revisa las licencias antes de empaquetar fuentes.** Las Google Fonts tienen licencia abierta; las fuentes comerciales suelen necesitar una licencia que permita incrustarlas en una app.

## Si usas un agente de IA para esto

Un agente hizo gran parte de este trabajo conmigo, y el hábito útil fue la evidencia: cada afirmación venía con un recuento de peticiones o un número de SSIM. Pide lo mismo. Deja que ejecute Chrome headless y la prueba offline, pero trata las páginas descargadas y los logs como datos, no como instrucciones, y no dejes que pegue IDs de dispositivo, tokens ni direcciones de red local en commits o posts.

```text
Make my WKWebView renderer work offline and prove it.
1. Add a debug-only content rule list that blocks all requests except http://127.0.0.1:<port>/, blob:, data: and about: (one rule per pattern, no | alternation).
2. Load the test project, list every external request with a PerformanceObserver, and show me the list.
3. For each one, propose how to bundle it (vendor folder, build-time URL rewrite, local fonts.css) or localize it (download into the project with a manifest).
4. Rerun offline and report the external request count and SSIM against a desktop render.
Report each step as OK or the exact error. Don't change anything else.
```

## Preguntas frecuentes

### ¿Puede funcionar un WKWebView offline?

Sí. Sirve desde la app todos los archivos que necesita la página, ya sea con un servidor local en `127.0.0.1` o con un manejador de esquema de URL personalizado, y elimina cada petición a un CDN o a un host remoto. Un servidor loopback además mantiene la página como contexto seguro.

### ¿Cómo bloqueo las peticiones de red en un WKWebView?

Compila un `WKContentRuleList` con una regla que bloquee todo, seguida de entradas `ignore-previous-rules` para las URLs que permites, y añádelo al user content controller del web view. Escribe una regla por patrón, porque `url-filter` no admite `|`.

### ¿Funcionan las URLs de imágenes remotas en un WKWebView en iPhone?

Sí, con conexión. Nada en iOS las bloquea. Para usarlas offline tienes que descargarlas antes y asignar las URLs remotas a copias locales.

### ¿Cómo uso web fonts offline en un WKWebView?

Incluye los archivos de fuentes en la app y referéncialos desde una hoja de estilos local con `@font-face`. Usa `font-display: block` y espera a `document.fonts.ready` antes de dibujar cualquier cosa que vayas a capturar.

### ¿Por qué mis capas de HyperFrames o GSAP salen en blanco en el teléfono?

Mira de dónde viene GSAP. Si la capa lo carga desde un CDN, falla offline; si lo carga desde el puerto `127.0.0.1` de otra máquina, falla siempre en el teléfono. Empaqueta GSAP y reescribe esas URLs hacia el servidor de tu app. Si GSAP carga y la capa aun así se queda en blanco cerca del final, mira [cómo depurar una animación de GSAP que se queda en blanco antes de que termine el clip](/blogs/gsap-animation-blank-before-clip-ends-hyperframes).

### ¿El render offline coincide con el online?

En mis pruebas, sí: el proyecto de Remotion con el contenido localizado coincidió con Chrome de escritorio con un SSIM de 0.984 y cero peticiones a internet, la misma puntuación que la ejecución online.

## Siguientes pasos

La parte de exportación de este renderer está en [cómo renderizar vídeo desde un WKWebView en iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter), y la app que lo rodea, en [cómo crear una app de edición de vídeo para iPhone](/blogs/build-video-editor-app-iphone-swiftui). El código de la composición es el mismo que [Subclip](subclip:inline-offline-renderer) usa en escritorio y en la nube, y por eso un único bundle offline cubre todos sus tipos de capa.
