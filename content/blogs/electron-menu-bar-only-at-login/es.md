---
title: Cómo hacer que una app de Electron arranque solo en la barra de menús al iniciar sesión (como Tailscale)
seoTitle: Cómo iniciar una app de Electron en la barra de menús
description: Arranca tu app de Electron al iniciar sesión solo con un icono en la barra de menús y sin Dock, abre la ventana desde Spotlight y libera memoria en reposo.
category: Herramientas para desarrolladores
publishedAt: 2026-12-01T06:31:25+05:30
updatedAt: 2026-12-01T06:31:25+05:30
order: 137
readTime: 13 min
primaryKeyword: app de electron en la barra de menús al iniciar sesión
keywords: [electron iniciar con el sistema oculto, electron ocultar icono del dock, lsuielement electron, electron wasopenedatlogin, setloginitemsettings openashidden, electron tray app macos, electron app.dock.hide, electron evento activate dock, electron xdg autostart linux, electron memoria en reposo]
related: [launch-mac-app-with-payments, tailscale-guide, macos-terminal-commands-for-developers]
subclipBlurb: El editor de vídeo de escritorio de Subclip arranca al iniciar sesión solo como icono en la barra de menús y deja listo su servidor MCP local para agentes de IA, sin abrir ninguna ventana.
rankizzBlurb: Rankizz comprueba si tus guías para desarrolladores posicionan en Google y si las citan los buscadores de IA, con app web, API REST y servidor MCP.
---

Una app que arranca al iniciar sesión no debería estorbar. Tailscale lo hace muy bien en macOS: tras el login ves un único icono en la barra de menús, sin icono en el Dock y sin ventana. Cuando la abres desde Aplicaciones o Spotlight, aparece una ventana al frente. Esta guía te enseña a conseguir lo mismo en una app de Electron en macOS, con el comportamiento equivalente de la bandeja en Windows y Linux, y a mantener la memoria baja mientras la app está en reposo.

Sale de un desarrollo real: mi editor de vídeo de escritorio, Subclip, ejecuta un servidor MCP local para agentes de IA, así que me interesa que esté funcionando desde el login sin ventana. Los fragmentos son cortos y simplificados a propósito. Más abajo te cuento exactamente qué probé y qué no.

![Diagrama: dos formas de arrancar la app. Al iniciar sesión, el elemento de inicio lanza la app con el argumento --menu-bar. La app está marcada como LSUIElement, así que macOS no muestra icono en el Dock, la app crea solo su icono en la barra de menús, arranca sus servicios en segundo plano y no se abre ninguna ventana. Desde Aplicaciones o Spotlight, la app arranca igual pero no ve el argumento de login, así que primero muestra el icono del Dock, toma el foco y luego abre la ventana del editor al frente. En ambos casos, una sincronización del Dock mantiene el icono visible solo mientras haya una ventana visible.](https://cdn.prosamik.com/blogs/electron-menu-bar-only-at-login/menu-bar-launch-20261201.svg)

## Respuesta rápida

1. Registra el elemento de inicio con un argumento: `app.setLoginItemSettings({ openAtLogin: true, args: ['--menu-bar'] })`. En Linux, escribe un archivo `.desktop` de autostart XDG con el mismo argumento.
2. Al arrancar, trata `--menu-bar` (o, en macOS, `wasOpenedAtLogin`) como "solo barra de menús": crea el icono de la bandeja y no abras la ventana.
3. Pon `LSUIElement: true` en el Info.plist de la app de Mac para que ningún arranque muestre el icono del Dock por defecto. Muestra el icono del Dock desde el código solo mientras haya una ventana visible.
4. Cuando el usuario abra la app desde Aplicaciones o Spotlight, muestra primero el icono del Dock, después la ventana y por último toma el foco. Si no, la ventana se abre detrás de otras apps.
5. Ignora el evento `activate` que provocan tus propios cambios en el Dock y libera memoria cuando la app lleve un rato en reposo.

```js
// main/login.js
app.setLoginItemSettings({ openAtLogin: true, openAsHidden: true, args: ['--menu-bar'] });
const menuBarOnly = process.argv.includes('--menu-bar') ||
  (process.platform === 'darwin' && app.getLoginItemSettings().wasOpenedAtLogin);
```

## Con qué lo probé

| Elemento | Valor |
|---|---|
| Equipo | Mac con Apple silicon, macOS actual |
| App | App de Electron con icono en la bandeja (barra de menús) y un servidor local que debe funcionar sin ventana |
| Empaquetado | electron-builder, claves del Info.plist definidas con `extendInfo` |
| Otros sistemas | Las mismas rutas de código se publican para Windows (elemento de inicio) y Linux (autostart XDG) |
| Medición de memoria | `app.getAppMetrics()` y la huella física de macOS |

## Paso 1: registra el elemento de inicio con una marca

Pasa un argumento que signifique "arrancada al iniciar sesión". Es la única forma fiable de distinguir un arranque por login de uno normal en los tres sistemas.

```js
// main/login-item.js (simplified on purpose)
import { app } from 'electron';
import { writeFile, rm, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { homedir } from 'node:os';

export const MENU_BAR_ARG = '--menu-bar';

const autostartPath = () =>
  join(process.env.XDG_CONFIG_HOME || join(homedir(), '.config'), 'autostart', 'my-app.desktop');

export async function setStartAtLogin(enabled) {
  if (process.platform === 'linux') {
    if (!enabled) return rm(autostartPath(), { force: true });
    const exe = process.env.APPIMAGE || process.execPath; // the AppImage file, not its temp mount
    await mkdir(join(autostartPath(), '..'), { recursive: true });
    return writeFile(autostartPath(), [
      '[Desktop Entry]', 'Type=Application', 'Name=My App',
      `Exec="${exe}" ${MENU_BAR_ARG}`, 'Terminal=false', 'X-GNOME-Autostart-enabled=true', '',
    ].join('\n'));
  }
  app.setLoginItemSettings({ openAtLogin: enabled, openAsHidden: true, args: [MENU_BAR_ARG] });
}

export function getStartAtLogin() {
  if (process.platform === 'win32') {
    // Windows only matches a login item registered with the same args.
    return app.getLoginItemSettings({ args: [MENU_BAR_ARG] }).openAtLogin;
  }
  return app.getLoginItemSettings().openAtLogin;
}
```

Tres detalles que te hacen perder tiempo si se te escapan:

- **Windows compara por argumentos.** `getLoginItemSettings()` sin los mismos `args` devuelve `false` aunque tu elemento de inicio exista, y el interruptor de Ajustes se ve apagado.
- **Las rutas de AppImage cambian.** `process.execPath` apunta dentro de un montaje temporal que cambia en cada ejecución. Usa la variable de entorno `APPIMAGE` para la entrada de autostart.
- **Entrecomilla la línea `Exec`.** Las rutas con espacios rompen la entrada de escritorio. Escapa `"`, `` ` ``, `$` y `\` dentro de las comillas.

Expón el interruptor en tu pantalla de Ajustes mediante IPC, y comprueba que la petición viene del frame principal de tu propia ventana antes de cambiar un elemento de inicio.

## Paso 2: detecta un arranque por login

En macOS el argumento suele llegar, pero no siempre. Ten un plan B: si `wasOpenedAtLogin` y `openAtLogin` son ambos true, fue tu elemento de inicio.

```js
// main/launch-mode.js
export function isMenuBarLaunch() {
  if (process.argv.includes(MENU_BAR_ARG)) return true;
  if (process.platform !== 'darwin') return false;
  const s = app.getLoginItemSettings();
  return s.wasOpenedAtLogin === true && s.openAtLogin === true; // macOS sometimes drops the args
}
```

También trato como arranque en barra de menús un caso más: cuando la app se reinicia sola para instalar una actualización desde el menú de la bandeja. La actualización escribe un archivo marcador de un solo uso antes de reiniciar, el siguiente arranque lo lee y lo borra, y así el usuario no recibe una ventana que no pidió.

Después úsalo una sola vez, al arrancar:

```js
// main/index.js
app.whenReady().then(() => {
  createTray();                         // the menu bar icon, always
  startBackgroundServices();            // in my app: the local MCP server
  mainWindow = isMenuBarLaunch() ? null : createWindow();
});
```

`second-instance` necesita la misma regla. Si algo lanza la app otra vez con `--menu-bar` (un segundo elemento de inicio, o un script que la arranca para trabajo en segundo plano), no levantes ninguna ventana:

```js
// main/index.js
app.on('second-instance', (_e, argv) => {
  if (argv.includes(MENU_BAR_ARG)) return;
  showMainWindow();
});
```

## Paso 3: oculta el icono del Dock sin parpadeo

Mi primer arreglo llamaba a `app.dock.hide()` en cuanto la app arrancaba al iniciar sesión. Funcionó, y macOS listaba la app de desarrollo como app de barra de menús. Pero macOS da a toda app normal un icono en el Dock al arrancar, así que el icono aún podía aparecer un instante antes de que el código lo ocultara.

El arreglo limpio es el que usan apps de barra de menús como Tailscale: marcar la app como app agente con `LSUIElement` en el Info.plist. Así macOS no muestra el icono del Dock al arrancar, nunca. Tu código muestra el icono cuando se abre una ventana y lo oculta cuando se cierra la última.

```yaml
# electron-builder.yml
mac:
  extendInfo:
    LSUIElement: true   # menu bar only at launch; the Dock icon is shown in code with windows
```

```js
// main/dock.js
let lastDockChangeAt = 0;
export const isOwnDockActivation = () => Date.now() - lastDockChangeAt < 1500;

const userWindows = () => BrowserWindow.getAllWindows()
  .filter((w) => !w.isDestroyed() && w.isVisible() && !isTransient(w));

export function syncDock() {
  if (process.platform !== 'darwin' || !app.dock) return;
  const want = userWindows().length > 0;
  if (want && !app.dock.isVisible()) { lastDockChangeAt = Date.now(); app.dock.show(); }
  if (!want && app.dock.isVisible()) { lastDockChangeAt = Date.now(); app.dock.hide(); }
}

// Keep it in step with every window.
app.on('browser-window-created', (_e, w) => {
  for (const ev of ['show', 'hide', 'closed']) w.on(ev, () => setImmediate(syncDock));
});
```

Llama también a `syncDock()` una vez justo después de crear la bandeja. Un arranque por login no abre ventana, así que nunca se dispara ningún evento `show` ni `hide`, y sin esa primera llamada el Dock no se actualiza jamás. Esa fue la causa exacta del bug con el que empecé: la app solo ocultaba el icono del Dock cuando se abría o cerraba una ventana.

Mantén también `app.dock.hide()` en la ruta del login. Las compilaciones de desarrollo se ejecutan dentro del bundle propio de Electron, que no tiene `LSUIElement`, así que es el código el que mantiene esos arranques fuera del Dock.

`LSUIElement` cambia una cosa más: una app solo de barra de menús no tiene menú de aplicación (Archivo, Edición y demás) hasta que se activa. Que el icono del Dock vuelva con la ventana es lo que le devuelve ese menú al usuario.

## Paso 4: abre la ventana al frente desde Aplicaciones o Spotlight

Con `LSUIElement`, una app que arranca solo en la barra de menús no pasa al frente cuando se muestra su primera ventana. Lanzado desde Spotlight, el editor se abriría detrás del navegador. La solución es un orden: primero muestra el icono del Dock, espera a que aparezca, y entonces muestra la ventana y toma el foco.

```js
// main/dock.js
export function runWithDock(action) {
  if (process.platform === 'darwin' && app.dock && !app.dock.isVisible()) {
    lastDockChangeAt = Date.now();
    app.dock.show().then(action, action);  // dock.show() returns a promise on macOS
  } else {
    action();
  }
}

export function showMainWindow() {
  runWithDock(() => {
    const w = ensureMainWindow();          // recreate it if it was closed or crashed
    if (w.isMinimized()) w.restore();
    w.show();
    w.focus();
    if (process.platform === 'darwin') app.focus({ steal: true });
  });
}
```

En un arranque normal, ejecuta ese mismo paso de foco cuando la primera ventana esté lista:

```js
// main/index.js
if (process.platform === 'darwin' && mainWindow) {
  mainWindow.once('ready-to-show', () => runWithDock(() => app.focus({ steal: true })));
}
```

Cada elemento de la barra de menús que abre una ventana pasa también por `runWithDock`. Hay una excepción: las acciones que no necesitan ventana, como una captura de pantalla, se lo saltan, porque cada vez que el Dock se muestra o se oculta se redibuja toda la pantalla y se ve como un destello.

![Diagrama: qué pasa con el evento activate. El usuario hace clic en la app desde Aplicaciones, Spotlight o el Dock. macOS envía activate. Si el icono del Dock cambió hace menos de 1,5 segundos, fue el propio show o hide del Dock de la app, así que se ignora. Si ya hay una ventana de la app visible, no se hace nada. Si no, se muestra el icono del Dock, se abre o restaura la ventana principal y se toma el foco.](https://cdn.prosamik.com/blogs/electron-menu-bar-only-at-login/activate-flow-20261201.svg)

## Paso 5: restaura al activar, pero no por tus propios cambios en el Dock

Cuando la app ya está en marcha en la barra de menús y el usuario la abre otra vez desde Aplicaciones o Spotlight, macOS envía `activate`. Esa es tu señal para mostrar la ventana.

Hay un detalle: mostrar u ocultar el icono del Dock también hace que macOS envíe `activate`. Sin una protección, al cerrar la última ventana se oculta el icono del Dock, eso envía `activate` y el manejador vuelve a abrir la ventana.

```js
// main/index.js
app.on('activate', (_e, hasVisibleWindows) => {
  if (isOwnDockActivation() || hasVisibleWindows) return; // our own Dock change, or already open
  showMainWindow();
});
```

La ventana de 1,5 segundos es una heurística. Es lo bastante larga para cubrir la animación del Dock y lo bastante corta para que un clic real un momento después siga funcionando.

Dos reglas relacionadas:

- **No cierres la app cuando se cierra la última ventana en macOS.** Sal pronto en `window-all-closed`. La app se queda en la barra de menús con sus servicios en marcha.
- **Algunas ventanas no deben contar.** Las ventanas efímeras, como las capas de captura de pantalla o una cuenta atrás de grabación, harían entrar y salir el icono del Dock. Márcalas como transitorias y déjalas fuera de `userWindows()`. Mientras hay una sesión de captura abierta, pauso la sincronización del Dock por completo y me pongo al día cuando termina.

## Paso 6: haz lo mismo en Windows y Linux

No hay Dock que ocultar, pero la idea es la misma: icono en la bandeja, ninguna ventana al iniciar sesión y la app sigue funcionando cuando se cierra la última ventana.

| SO | Inicio con la sesión | Icono de "sigue en marcha" | Al cerrar la última ventana |
|---|---|---|---|
| macOS | Elemento de inicio con `--menu-bar` | Icono en la barra de menús | La app se queda en la barra de menús |
| Windows | Elemento de inicio con `--menu-bar` (los mismos args al leerlo) | Icono en la bandeja | Se queda en la bandeja; avisa al usuario una vez con una notificación |
| Linux | `~/.config/autostart/<app>.desktop` con `--menu-bar` | Icono en la bandeja, solo si el escritorio puede dibujarlo | Se queda en la bandeja si hay un host de bandeja; si no, se cierra |

La fila de Linux importa. GNOME de serie, sin la extensión AppIndicator, no dibuja ningún icono de bandeja. Una app oculta en ese escritorio está funcionando sin que haya forma de llegar a ella. Comprueba primero si hay un host de StatusNotifier en D-Bus (`org.kde.StatusNotifierWatcher`) y, si no lo hay, cierra la app al cerrar la última ventana.

En Windows, una ventana que desaparece parece un cuelgue. Muestra una notificación única que diga que la app sigue en marcha en la bandeja, y haz que al hacer clic en ella se abra la ventana.

## Paso 7: libera memoria mientras la app está en reposo

A una app que corre desde el login todo el día se la juzga por su memoria en reposo. Cuando medí la mía en estado de barra de menús, sin ninguna ventana abierta, la huella física total era de unos 1,3 GB. Casi todo era trabajo sobrante de antes: un pool de instancias del servidor MCP local que nunca se liberaba, una ventana oculta preparada de antemano y nunca mostrada, y el proceso de GPU.

La solución es un pequeño gestor de inactividad con dos listas:

- **Sondas de ocupado** que dicen si algo está trabajando (una exportación, una descarga, una grabación). Mientras alguna sonda diga que está ocupado, no se libera nada.
- **Liberadores** que liberan una cosa cada uno y deben poder llamarse dos veces sin problema.

```js
// main/idle-memory.js (simplified on purpose)
const probes = new Map(), disposers = [];
let lastActivity = Date.now();

export const registerBusyProbe = (name, fn) => probes.set(name, fn);
export const registerDisposer = (name, run, minIdleMs = 0) => disposers.push({ name, run, minIdleMs });
export const touch = () => { lastActivity = Date.now(); };

async function trim() {
  for (const [name, busy] of probes) if (busy()) return { blockedBy: name };
  const idleFor = Date.now() - lastActivity;
  for (const d of disposers) {
    if (idleFor < d.minIdleMs) continue;
    try { await d.run(); } catch (e) { console.warn(`dispose ${d.name} failed`, e); }
  }
}

setInterval(() => { if (Date.now() - lastActivity > 45_000) void trim(); }, 60_000);

registerBusyProbe('export', () => exports.activeCount() > 0);
registerDisposer('render-window', () => renderWorker.closeIfIdle());
registerDisposer('prewarmed-window', () => closePrewarmedWindow());
registerDisposer('idle-servers', () => serverPool.dropIdle());
registerDisposer('http-cache', () => session.defaultSession.clearCache(), 10 * 60_000);
```

Mis valores por defecto: liberar tras 45 segundos sin actividad, una comprobación de seguridad cada 60 segundos y otra cada 10 minutos mientras la app sigue en reposo. Las cachés costosas usan un `minIdleMs` más largo. El último liberador le pide a V8 una recolección de basura. Mantén el gestor libre de imports de Electron para poder probarlo con tests unitarios y temporizadores falsos.

Medido en mi Mac tras los arreglos, solo barra de menús, sin nada abierto:

| Proceso | Antes | Después |
|---|---|---|
| Proceso principal | 552 MB | 238 MB |
| Proceso de GPU | 187 MB | 52 MB |
| Servicio de red | no medido | 12 MB |
| Ventana oculta precalentada | 223 MB cuando existe | cerrada en reposo |
| **Total (huella física)** | **unos 1,3 GB** | **unos 300 MB** |

El total estilo Monitor de Actividad, que cuenta varias veces el código compartido de Electron, pasó de entre 1,2 y 1,4 GB a unos 577 MB. Casi toda la bajada vino de un solo bug: el pool de servidores mantenía nueve instancias completas del servidor en memoria después de una prueba de carga. Ahora conserva como máximo cuatro en reposo y descarta cada una a los 60 segundos.

Una liberación se pasó de la raya. Soltar renderers tumbó contextos de WebGL que aún estaban en uso, y los logs se llenaron de `THREE.WebGLRenderer: Context Lost.` Desde entonces la regla es: un liberador nunca toca nada que esté visible o activo, y las vistas 3D se recuperan de un contexto perdido.

## Qué probé y qué no

- **Probado:** lancé la app de desarrollo como lo hace el elemento de inicio. macOS la listó como app UIElement (solo barra de menús, sin icono en el Dock). Las comprobaciones de tipos salieron limpias y pasó toda la suite de tests unitarios.
- **Probado:** las cifras de memoria de arriba, medidas con la app en marcha en estado de barra de menús.
- **Sin probar en vivo en su momento:** abrir y cerrar la ventana del editor para ver cómo el icono del Dock vuelve y se va otra vez. Esa parte reutiliza el código de seguimiento de ventanas que ya existía.
- **No probado por mí:** que la liberación cierre la ventana precalentada. En mi Mac el precalentamiento nunca arrancó, porque solo se ejecuta con 1,5 GB de memoria libre y macOS informaba de menos.
- **Cambiado después:** la clave `LSUIElement` y el orden "primero el Dock, luego la ventana" se añadieron más tarde para quitar el breve destello del Dock al iniciar sesión. He leído ese código, pero no hice una prueba aparte para este post.

## Casos límite

| Caso | Qué pasa | Qué hacer |
|---|---|---|
| macOS descarta los argumentos del elemento de inicio | Falta `--menu-bar` | Recurre a `wasOpenedAtLogin && openAtLogin` |
| El usuario abre la app desde Spotlight mientras corre en la barra de menús | Se dispara `activate` | Muestra el icono del Dock, luego la ventana y luego el foco |
| Se muestra una ventana con el icono del Dock oculto | Se abre detrás de otras apps y sin menú de aplicación | Pasa siempre por `runWithDock` |
| Tu propio `dock.hide()` dispara `activate` | La ventana se reabriría | Ignora `activate` durante cerca de 1,5 segundos tras tu propio cambio en el Dock |
| Ventanas de captura de pantalla | El icono del Dock parpadearía | Márcalas como transitorias y pausa la sincronización del Dock durante la sesión |
| GNOME de serie, sin host de bandeja | Una app oculta es inalcanzable | Cierra al cerrar la última ventana si no existe un host de StatusNotifier |
| La app se reinicia para instalar una actualización | Abriría una ventana que nadie pidió | Escribe un marcador de un solo uso y trata ese arranque como solo barra de menús |

## Solución de problemas

| Síntoma | Causa | Solución |
|---|---|---|
| El icono del Dock aparece tras el login y se queda | La app solo sincronizaba el Dock con eventos de ventana, y un arranque por login no tiene ninguno | Llama a la sincronización del Dock una vez después de crear la bandeja |
| El icono del Dock parpadea un instante al iniciar sesión | Las apps normales siempre reciben un icono en el Dock al arrancar | Pon `LSUIElement: true` en el Info.plist |
| La ventana se abre detrás de otras apps | Una app `LSUIElement` no se activa cuando se muestra su ventana | Muestra primero el icono del Dock, luego la ventana y luego `app.focus({ steal: true })` |
| El interruptor de Ajustes dice "apagado" en Windows aunque la app arranca con la sesión | Se llamó a `getLoginItemSettings` sin los mismos `args` | Pasa `{ args: ['--menu-bar'] }` al leerlo |
| `THREE.WebGLRenderer: Context Lost.` tras la inactividad | La liberación de memoria soltó un renderer activo | Salta todo lo que esté visible o activo; recupérate de los contextos perdidos |
| La app de Linux desde un AppImage nunca arranca con la sesión | La entrada de autostart apunta al montaje temporal | Usa la variable de entorno `APPIMAGE` para `Exec` |

## Seguridad

- **Comprueba el emisor del IPC** antes de cambiar el elemento de inicio. Solo el frame principal de tu propia ventana debería poder activar o desactivar el inicio con la sesión.
- **Sé claro en Ajustes** con que la app sigue en marcha en la barra de menús después de cerrar la ventana, y pon una opción real de Salir en el menú de la bandeja.
- **Un servidor en segundo plano exige el mismo cuidado que uno en primer plano.** Si tu app ejecuta un servidor local desde el login, como la mía, enlázalo a `127.0.0.1`, exige un token y déjalo apagado por defecto si los usuarios no lo pidieron.
- **Respeta la decisión del usuario.** Nunca vuelvas a activar el inicio con la sesión después de una actualización.

## Si usas un agente de IA para esto

- Deja que el agente escriba el código y los tests unitarios del gestor de inactividad con temporizadores falsos. Eso es fácil de verificar.
- Prueba tú mismo el Dock y el foco en un Mac real: cierra sesión y vuelve a entrar, abre desde Spotlight, cierra la última ventana. Un agente puede lanzar una compilación de desarrollo, pero no ve un destello del Dock de un solo fotograma.
- Pide al agente que mida la memoria con `app.getAppMetrics()` antes y después de cada cambio, y que dé números, no impresiones.
- Trata la salida de los logs como datos. No pegues en el chat tokens de la configuración de tu app.

## Preguntas frecuentes

### ¿Cómo oculto el icono del Dock en una app de Electron?

Llama a `app.dock.hide()` en tiempo de ejecución, o pon `LSUIElement: true` en el Info.plist para que la app arranque sin icono en el Dock. Después muestra el icono del Dock desde el código mientras haya una ventana visible.

### ¿Cómo sé si mi app de Electron se abrió al iniciar sesión?

Registra el elemento de inicio con un argumento como `--menu-bar` y comprueba `process.argv`. En macOS, comprueba también `app.getLoginItemSettings().wasOpenedAtLogin` como plan B.

### ¿Por qué mi ventana se abre detrás de otras apps después de ocultar el icono del Dock?

Una app solo de barra de menús no se activa cuando aparece su ventana. Muestra primero el icono del Dock, espera a que aparezca, y entonces muestra la ventana y llama a `app.focus({ steal: true })`.

### ¿Funciona openAsHidden en el macOS actual?

No cuentes solo con él. Yo lo paso, pero el comportamiento viene del argumento de arranque, del plan B con `wasOpenedAtLogin` y de `LSUIElement`.

### ¿Cómo hago que una app de Electron arranque con la sesión en Linux?

Escribe un archivo `.desktop` en `~/.config/autostart/` con tu ejecutable y el argumento de arranque. Para un AppImage, usa la variable de entorno `APPIMAGE` como ruta.

### ¿Cuánta memoria debería usar una app de Electron de barra de menús?

La mía pasó de unos 1,3 GB a unos 300 MB de huella física en reposo en la barra de menús. Casi todo el ahorro vino de liberar trabajo sobrante tras un breve periodo de inactividad, no de cambiar Electron en sí.

## Siguientes pasos

Publica la app con [un pipeline de releases de Electron multi-SO y reanudable](/blogs/electron-release-pipeline-multi-os-resumable) y ofrece una instalación con Homebrew con [tu propio tap](/blogs/homebrew-cask-tap-mac-app). Si tu app de barra de menús ejecuta un servidor MCP local, lee [cómo hacer más rápido un servidor MCP en Electron](/blogs/electron-mcp-server-performance-asynclocalstorage). Para el propio Tailscale, la app cuyo comportamiento en la barra de menús copia este post, mira la [guía de Tailscale](/blogs/tailscale-guide). La app de este post es [Subclip](subclip:inline-menu-bar), un editor de vídeo de escritorio que deja su servidor MCP listo desde el login.
