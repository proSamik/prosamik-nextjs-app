---
title: Cómo montar un pipeline de release de Electron multi-SO y reanudable (firma, notarización, pruebas y subida)
seoTitle: Pipeline de release de Electron para varios SO, reanudable
description: Un script de Node que compila, firma, notariza, prueba y sube tu app Electron para macOS, Windows y Linux en paralelo, y retoma justo donde falló.
category: Despliegue
publishedAt: 2026-12-01T06:26:17+05:30
updatedAt: 2026-12-01T06:26:17+05:30
order: 135
readTime: 17 min
primaryKeyword: pipeline de release de electron
keywords: [script de release de electron, electron-builder multiplataforma, pipeline de release reanudable, notarizar y subir app electron, smoke test app electron empaquetada, subida reanudable por ssh, feed de electron-updater latest.yml, archivo de estado de release, timeout de subida por ssh, release electron mac windows linux]
related: [launch-mac-app-with-payments, ssh-into-linux-vm-from-mac, ssh-into-windows-vm-from-mac, nextjs-cloudflare-r2-cdn-wrangler]
subclipBlurb: Subclip, mi editor de vídeo de escritorio, llega a macOS, Windows y Linux con el pipeline que describo aquí, y cada build pasa un smoke test en una máquina real antes de subirse.
rankizzBlurb: Rankizz mide si tus guías para desarrolladores posicionan en Google y si las citan los buscadores con IA, con app web, API REST y servidor MCP.
---

Un script de release para una app Electron debería hacer bien cuatro cosas: compilar todos los sistemas a la vez, frenar un build roto antes de que llegue a los usuarios, aguantar una red inestable y retomar donde falló en vez de empezar de cero. Esta guía te enseña a montarlo como un único script de Node, con carriles paralelos para macOS, Windows y Linux, un archivo de estado por versión, pruebas en máquinas reales, subidas reanudables y un feed de actualizaciones que siempre se escribe al final.

Sale de un proyecto real: el pipeline de release de mi editor de vídeo de escritorio, Subclip, que publica una app Electron en los tres sistemas. Los fragmentos son cortos, genéricos y simplificados a propósito. Enseñan el patrón, no el código de producción. Donde algo no lo he probado, lo digo.

![Diagrama: un único comando de release lanza un paso común de preparación (typecheck, compilación, tests unitarios). Después corren tres carriles en paralelo: mac (build, firma y notarización, verificación, smoke test en este Mac, subida, enlaces, feed, verificación pública, Homebrew), win (asegurar certificado, build y firma, verificación, smoke test en la VM de pruebas de Windows por SSH, subida, enlaces, feed, verificación pública) y linux (deb, rpm, AppImage, firma de checksums, verificación, smoke test en una máquina Linux por SSH, subida, enlaces, feed, verificación pública). Cada paso escribe su estado en un archivo de estado de esa versión. Un fallo solo detiene su propio carril.](https://cdn.prosamik.com/blogs/electron-release-pipeline-multi-os-resumable/release-lanes-20261201.svg)

## Respuesta rápida

1. Divide el release en **carriles** (mac, win, linux). Los pasos dentro de un carril van en orden. Los carriles corren en paralelo y un fallo solo detiene su propio carril.
2. Guarda cada paso en un **archivo de estado por versión** (`.release/state-1.2.3.json`). Si vuelves a lanzar el release, se saltan los pasos que ya están en `done`. Añade un comando `step <lane:step>` para repetir un solo paso y un comando `reset <lane>` para olvidar un carril.
3. Pon **puertas de pruebas** antes de cualquier subida: tests unitarios una vez y, después, un smoke test del build empaquetado de cada carril, en una máquina real de ese sistema (local para macOS, por SSH para Windows y Linux).
4. Envuelve cada proceso hijo en un **timeout total y un timeout por falta de salida**, para que un paso atascado falle con un motivo en vez de colgarse.
5. Publica en un orden fijo: **archivos con versión, luego los enlaces "latest" y el feed de actualizaciones al final**; después descarga el feed público para verificarlo.

```bash
node scripts/release.mjs                 # everything, resumes from the state file
node scripts/release.mjs status          # what is done, failed or pending
node scripts/release.mjs step linux:smoke  # run exactly one step again
node scripts/release.mjs reset win       # forget the win lane and rebuild it next run
```

## Con qué lo ejecuté

| Elemento | Valor |
|---|---|
| Máquina de build | Mac con Apple silicon (compila los tres sistemas) |
| Empaquetador | electron-builder, con `--publish never` (sube el script, no el empaquetador) |
| macOS | `.dmg` y `.zip` arm64, firmados con un certificado Developer ID y notarizados por Apple |
| Windows | Instalador NSIS x64, firmado con un certificado Authenticode autofirmado |
| Linux | `.deb`, `.rpm` y AppImage, más un archivo `SHA256SUMS` firmado con una clave Ed25519 |
| Máquinas de prueba | Este Mac, una VM de pruebas con Windows 11 y una máquina Linux a la que llego por SSH (a veces con SSH sobre un túnel websocket cuando estoy fuera de casa) |
| Almacenamiento | Un bucket compatible con S3 detrás de una CDN (aquí `my-bucket` y `downloads.example.com`) |
| Cliente de actualizaciones | electron-updater, que lee `latest-mac.yml`, `latest.yml` y `latest-linux.yml` |
| Lenguaje | Un único script de Node.js, sin servicio de CI |

## Paso 1: describe los carriles como datos

Escribe el release como una tabla de pasos, no como una función larguísima. Esa tabla es lo que hace fáciles el resume, el status, `step` y `reset`, porque cada paso tiene un id estable como `win:build`.

```js
// scripts/release.mjs (simplified on purpose)
const LANES = {
  mac:   ['build', 'verify', 'smoke', 'upload', 'links', 'feed', 'verify-public', 'homebrew'],
  win:   ['ensure-cert', 'build', 'verify', 'smoke', 'upload', 'links', 'feed', 'verify-public'],
  linux: ['build-deb', 'build-rpm', 'build-appimage', 'sign', 'verify', 'smoke',
          'upload', 'links', 'feed', 'verify-public'],
};
const SHARED = ['shared:prepare', 'shared:test']; // compile once, unit tests once

const NETWORK = new Set(['upload', 'links', 'feed', 'verify-public', 'homebrew']);
const retriesFor = (step) =>
  step === 'smoke' ? 1 : NETWORK.has(step) ? 3 : step.startsWith('build') ? 1 : 0;
```

Unas reglas que fui afinando después de ejecuciones reales:

- **El trabajo compartido se hace una sola vez.** El typecheck y la compilación ocurren en `shared:prepare` y los tres carriles reutilizan el resultado. Los tests unitarios se ejecutan una vez en `shared:test`.
- **Los pasos de red reintentan; las puertas de pruebas, casi nunca.** Una subida que falló por una conexión caída merece tres intentos más. Un test unitario roto, no. El smoke test tiene un reintento porque abrir una app con interfaz en una VM a veces es simplemente lento.
- **Una ejecución de electron-builder por cada destino de Linux.** Lanzar deb, rpm y AppImage en una sola llamada se pisaba archivos compartidos, así que cada destino es su propio paso. AppImage va el último para que su archivo de feed sea el que quede en disco.

El paso `homebrew` del final del carril mac actualiza un cask de Homebrew. Esa parte la expliqué aparte en [cómo publicar una app de Mac con Homebrew](/blogs/homebrew-cask-tap-mac-app).

## Paso 2: guarda un archivo de estado por versión

Cada paso escribe un registro: estado, intentos, duración, el último error y la ruta de su archivo de log. El archivo lleva el nombre de la versión, así que una versión nueva empieza limpia y una ejecución antigua sigue ahí para consultarla.

```js
// scripts/release.mjs
import { readFileSync, writeFileSync, renameSync, mkdirSync } from 'node:fs';

const statePath = `.release/state-${version}.json`;
const state = load() ?? { version, steps: {} };

function load() {
  try { return JSON.parse(readFileSync(statePath, 'utf8')); } catch { return null; }
}
function save() {
  mkdirSync('.release', { recursive: true });
  writeFileSync(statePath + '.tmp', JSON.stringify(state, null, 2));
  renameSync(statePath + '.tmp', statePath); // atomic: a crash never leaves half a file
}

// A step left "running" by a runner that died (Ctrl-C, crash) is not running.
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
for (const r of Object.values(state.steps)) {
  if (r.status === 'running' && !alive(r.pid)) r.status = 'interrupted';
}
```

Hay dos detalles que importan más de lo que parece:

- **Escribe en un archivo temporal y renómbralo.** Tres carriles guardan el estado a la vez. Un rename es atómico, así que nunca lees medio JSON.
- **Guarda el pid del proceso.** Sin él, una ejecución que paraste con Ctrl-C deja pasos que dicen `running` para siempre, y la siguiente ejecución o se los salta o se niega a arrancar.

Después de una ejecución parcial deberías ver un archivo como este:

```json
{
  "version": "1.2.3",
  "steps": {
    "mac:build": { "status": "done", "attempts": 1, "durationMs": 512000 },
    "linux:smoke": { "status": "failed", "attempts": 2, "error": "payload-transfer: ssh exit 255", "log": ".release/logs/linux-smoke.log" }
  }
}
```

## Paso 3: ejecuta los carriles en paralelo y aísla los fallos

Cada carril es un bucle asíncrono sobre sus pasos. Los carriles corren con `Promise.allSettled`, así que un carril rechazado nunca cancela a los demás. Dentro de un carril, un paso fallido detiene solo ese carril.

```js
// scripts/release.mjs
async function runLane(lane) {
  for (const step of LANES[lane]) {
    const id = `${lane}:${step}`;
    const rec = (state.steps[id] ??= { status: 'pending', attempts: 0 });
    if (rec.status === 'done' && !force) continue;          // resume: skip finished work
    for (let attempt = 0; ; attempt++) {
      Object.assign(rec, { status: 'running', pid: process.pid, attempts: rec.attempts + 1 });
      save();
      try { await STEPS[id](ctx(id)); rec.status = 'done'; save(); break; }
      catch (e) {
        rec.error = String(e.message);
        if (attempt >= retriesFor(step)) { rec.status = 'failed'; save(); throw e; }
      }
    }
  }
}

await runShared();                                   // prepare + unit tests, once
const results = await Promise.allSettled(lanes.map(runLane));
printGateReport(results);                            // what failed, per lane, with log paths
```

Después añade los dos comandos que hacen que el script sea útil tras un fallo:

- `step win:build` ejecuta exactamente un paso, ignorando su estado guardado. Es lo que lanzas tú (o un agente de IA) cuando arreglas la causa.
- `reset win` devuelve a `pending` todos los registros `win:*`. `reset win:build` reinicia un solo paso. `reset all` vacía el archivo.

El comando `status` imprime la tabla a partir del archivo de estado. Con un flag `--watch` que la vuelva a imprimir cada pocos segundos ya tienes un panel en vivo. Con un flag `--json`, un agente puede leerla sin tener que parsear texto.

## Paso 4: firma y notariza dentro del paso de build

La firma va dentro del paso de build para que un carril nunca tenga por ahí un build sin firmar que un paso posterior pueda subir por error.

| SO | Qué hace el paso de build | Dónde vive el secreto |
|---|---|---|
| macOS | electron-builder firma con el certificado Developer ID del llavero, lo envía al servicio de notarización de Apple y luego grapa el ticket | El llavero, más las credenciales de Apple como variables de shell (`MY_APPLE_ID`, `MY_APPLE_APP_PASSWORD`, `MY_APPLE_TEAM_ID`) |
| Windows | Un paso `ensure-cert`, que se ejecuta una sola vez, crea un certificado autofirmado de firma de código si no existe y luego electron-builder firma el instalador con él | Una carpeta de claves fuera del repo, con la contraseña en una variable de shell |
| Linux | Un paso `sign` escribe `SHA256SUMS` con todos los paquetes y firma ese archivo con una clave Ed25519. La clave pública se publica junto a los archivos | La misma carpeta de claves fuera del repo |

```bash
# Linux: sign the checksum file, users verify with the published public key
sha256sum *.deb *.rpm *.AppImage > SHA256SUMS
openssl pkeyutl -sign -rawin -inkey release-key.pem -in SHA256SUMS -out SHA256SUMS.sig
# user side
openssl pkeyutl -verify -pubin -inkey release-public.pem -rawin -in SHA256SUMS -sigfile SHA256SUMS.sig
```

Un certificado autofirmado de Windows no quita el aviso de SmartScreen. Demuestra que el instalador no cambió después de compilarlo y deja puesto el paso de firma para cuando compres un certificado de verdad. Sé honesto con eso en tu página de descargas.

Después, un paso `verify` revisa los archivos antes de probar o subir nada: existen los artefactos esperados y su tamaño y su sha512 coinciden con el feed que escribió electron-builder. Si no coinciden, el archivo se recompiló o se modificó después del build y el carril debe volver a compilar.

## Paso 5: condiciona cada subida a pruebas del build real

Los tests unitarios prueban tu código. No prueban que la app empaquetada abra. Mi primera puerta la añadí después de que un build de Windows saliera sin un módulo nativo y se cerrara al arrancar para todos los usuarios. Un smoke test del instalador real lo habría cazado en un minuto.

El smoke test ejecuta el build empaquetado de cada carril en ese sistema:

- **Primero, comprobaciones estáticas:** los binarios nativos de esa plataforma están dentro del paquete, las herramientas incluidas son del tipo de CPU correcto, está empaquetado todo módulo que el proceso principal carga en tiempo de ejecución y, en macOS, pasan `codesign --verify --deep --strict`, `spctl` y `stapler validate`.
- **Arranque:** inicia la app con un `--user-data-dir` nuevo y aislado y su propio puerto, nunca con el perfil real.
- **Viva:** existe un proceso con ventana y la app responde en su API local (la mía tiene un servidor MCP local, así que la comprobación llama a `tools/list` y a unas cuantas herramientas de solo lectura).
- **Logs:** ningún "Cannot find module", ningún error sin capturar, ningún volcado de crash.
- **Cierre:** la app sale cuando se lo pides y no deja ningún proceso huérfano.
- **Ruta del instalador (Windows y Linux):** instala el paquete, ejecuta las mismas comprobaciones sobre la app instalada y desinstálala.

![Diagrama: el script de release en el Mac ejecuta el smoke test de tres maneras. En el Mac abre directamente el .app empaquetado. Para Windows copia el build a la VM de pruebas de Windows por SSH y arranca la app mediante una tarea programada interactiva de un solo uso, porque una sesión SSH no puede abrir una ventana. Para Linux sube un tarball de forma reanudable a la máquina Linux por SSH, lo descomprime y arranca la app en una pantalla virtual Xvfb. En los tres casos, un port forward de SSH deja que el script llame a la API local de la app y después un report.json registra si cada comprobación pasó o falló.](https://cdn.prosamik.com/blogs/electron-release-pipeline-multi-os-resumable/smoke-gate-20261201.svg)

Reglas que mantuvieron honesta la puerta:

- **Una máquina de pruebas inaccesible hace fallar la puerta.** "No se pudo probar" no es "pasó". La ejecución termina con un informe de la puerta y decides tú.
- **El único atajo es un flag explícito** (`--skip-tests` o `--no-smoke`) y entonces el informe dice `SKIPPED by flag`. He publicado Windows y Linux saltándome las puertas cuando la VM de Windows estaba caída. El flag convirtió eso en una decisión, no en un accidente.
- **No mates nunca un proceso que no arrancaste tú.** La prueba encuentra sus propios procesos por el `--user-data-dir` único de esa ejecución.
- **Negarse a reemplazar una instalación real.** Si el paquete ya está instalado en la máquina de pruebas, la comprobación del instalador se detiene y lo dice. Mi máquina Linux ejecuta la app real para otras tareas y la prueba no debe quitarla en silencio.

Para ver cómo llego por SSH a las VMs, mira [SSH a una VM de Linux desde un Mac](/blogs/ssh-into-linux-vm-from-mac) y [SSH a una VM de Windows desde un Mac](/blogs/ssh-into-windows-vm-from-mac).

## Paso 6: haz que cada proceso hijo tenga timeout

Este es el paso que añadí después de perder una tarde. Cualquier comando puede colgarse: una subida de notarización, una sesión SSH sin red, una prueba que espera una ventana que nunca se abre. Un script de release que espera para siempre es peor que uno que falla.

Dale al ejecutor de procesos dos límites: uno total para todo el comando y otro para un tramo sin ninguna salida. Cualquiera de los dos mata el comando y todo su grupo de procesos.

```js
// scripts/release.mjs
import { spawn } from 'node:child_process';

function run(cmd, args, { timeoutMs = 0, idleMs = 0, log }) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'], detached: true });
    const started = Date.now();
    let last = Date.now(), why = null;
    const timer = setInterval(() => {
      if (timeoutMs && Date.now() - started > timeoutMs) why = `timed out after ${timeoutMs / 60000} min`;
      else if (idleMs && Date.now() - last > idleMs) why = `no output for ${idleMs / 60000} min (stalled)`;
      if (why) { clearInterval(timer); try { process.kill(-child.pid, 'SIGKILL'); } catch {} }
    }, 5000);
    const onData = (chunk) => { last = Date.now(); log.write(chunk); };
    child.stdout.on('data', onData);
    child.stderr.on('data', onData);
    child.on('close', (code) => {
      clearInterval(timer);
      if (why) reject(new Error(`${cmd} ${why}`));
      else code === 0 ? resolve() : reject(new Error(`${cmd} exited with ${code}`));
    });
  });
}
```

`detached: true` pone al hijo en su propio grupo de procesos, así que `process.kill(-pid)` mata también todo lo que haya lanzado (ssh, tar, la app que se está probando). Mata también los hijos activos con Ctrl-C, o un release detenido deja subidas corriendo en segundo plano.

Los límites que uso: 90 minutos en total para el smoke test y 20 minutos sin salida para cualquier puerta de pruebas. Elige los tuyos con ejecuciones reales: mira cuánto tardó la ejecución buena más lenta y dobla esa cifra.

## Paso 7: sube archivos grandes de forma reanudable por un SSH inestable

El smoke test necesita llevar un build de 400 a 500 MB a la máquina Linux. En casa es una copia rápida por la LAN. Fuera de casa, mi única ruta es SSH a través de un túnel websocket, que corta los streams largos. Un simple `tar | ssh tar -x` muere con el túnel y no se puede reanudar.

La solución tiene cinco partes:

1. **Empaqueta primero en local**, en un archivo, para que haya algo que reanudar. En macOS añade `--no-xattrs --no-mac-metadata` y `COPYFILE_DISABLE=1`, o el GNU tar de Linux imprime un aviso por cada archivo.
2. **Cada intento es una conexión SSH nueva.** No reutilices un control master compartido, que puede estar muerto.
3. **Pregunta al remoto cuántos bytes tiene** y envía solo el resto, escrito en ese desplazamiento con `dd`.
4. **Mata el intento que no mueva datos en 90 segundos** y reintenta con backoff, hasta 10 intentos.
5. **Terminado significa que los checksums coinciden**, no que `ssh` salió con 0.

![Diagrama: bucle de subida reanudable. Pregunta el tamaño del archivo remoto con una conexión SSH nueva. Si es menor que el archivo local, envía el resto desde ese desplazamiento a dd en el remoto, con un watchdog que mata el intento tras 90 segundos sin datos. Si se corta, espera y vuelve a preguntar el tamaño. Cuando el tamaño coincide, ejecuta sha256sum en el remoto. Si coincide, terminó. Si no, trunca el archivo y empieza una sola vez desde cero. Los errores de disco lleno, cuota o permisos paran al instante sin reintentar.](https://cdn.prosamik.com/blogs/electron-release-pipeline-multi-os-resumable/resumable-upload-20261201.svg)

```js
// scripts/upload-resumable.mjs (simplified on purpose)
const SSH = ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=30', '-o', 'ServerAliveInterval=15',
             '-o', 'ControlMaster=no', '-o', 'ControlPath=none', host];

async function uploadResumable(local, remotePath, { attempts = 10, stallMs = 90_000 } = {}) {
  for (let i = 1; i <= attempts; i++) {
    const offset = await remoteSize(remotePath);            // stat -c %s, or 0
    if (offset < local.size) {
      const cmd = `dd of=${q(remotePath)} bs=1M iflag=fullblock oflag=seek_bytes ` +
                  `seek=${offset} conv=notrunc status=none`;
      const err = await streamFrom(local.path, offset, ['ssh', ...SSH, cmd], stallMs);
      if (err) {
        if (/no space left|quota exceeded|permission denied/i.test(err)) throw new Error(err);
        await sleep(Math.min(5000 * i, 30_000));
        continue;                                            // resume from the new size
      }
    }
    if ((await remoteSha256(remotePath)) === local.sha256) return { attempts: i };
    await truncate(remotePath);                              // same size, wrong bytes: start over
  }
  throw new Error(`upload of ${remotePath} failed after ${attempts} attempts`);
}
```

`conv=notrunc` es importante. Un escritor que quedó de un intento caído puede seguir corriendo en el remoto. Con `notrunc` y un seek, solo puede reescribir los mismos bytes en el mismo sitio, así que no puede corromper el archivo. El checksum final atrapa cualquier otra cosa.

¿Por qué no rsync? `rsync --partial --append-verify` hace el mismo trabajo cuando los dos extremos tienen un rsync de verdad. El rsync que viene con el macOS actual es openrsync, que no tiene `--append-verify`, y no quería que el release dependiera de un rsync de Homebrew.

Subir al bucket es otro problema con una respuesta más fácil: la subida multipart del SDK de S3 (partes de 64 MB, 3 a la vez) ya reanuda por parte y reintenta. Después de cada subida, lee el objeto de vuelta con una petición HEAD y compara su tamaño. Solo un 404 de verdad significa "no existe". Unas credenciales malas o un bucket equivocado deben hacer fallar el paso, no parecer un bucket vacío.

## Paso 8: escribe el feed de actualizaciones al final y verifícalo en público

Los clientes de actualización automática leen un pequeño archivo de feed (`latest-mac.yml`, `latest.yml`, `latest-linux.yml` en electron-updater). En cuanto ese archivo nombra una versión nueva, todas las copias instaladas empiezan a descargarla. Por eso el feed nunca debe apuntar a un archivo que todavía no está en línea.

El orden de publicación dentro de cada carril es fijo:

| Paso | Escribe | Caché |
|---|---|---|
| `upload` | `releases/<version>/...` (rutas con versión, inmutables) | un año, `immutable` |
| `links` | `downloads/latest-<arch>.dmg` y similares, para la web | corta |
| `feed` | `stable/latest*.yml` | `no-cache` |
| `verify-public` | nada, lee las URLs públicas | n/a |

Construye el feed a partir de los archivos reales, no del que escribió electron-builder. El archivo de electron-builder solo describe el último build que ejecutó y, con un destino de Linux por paso, describe solo el último destino.

```js
// scripts/release.mjs
async function feedStep(lane) {
  for (const f of updateFiles(lane)) {
    if (!(await head(`releases/${version}/${f.name}`))) throw new Error(`${f.name} is not online yet`);
  }
  const yml = [`version: ${version}`, 'files:',
    ...files.flatMap((f) => [`  - url: ${publicUrl(f)}`, `    sha512: ${f.sha512}`, `    size: ${f.size}`]),
    `path: ${publicUrl(files[0])}`, `sha512: ${files[0].sha512}`, `releaseDate: '${new Date().toISOString()}'`,
  ].join('\n');
  await put(`stable/${feedName(lane)}`, yml, { cacheControl: 'no-cache' });
}
```

Después, `verify-public` descarga cada URL pública como lo haría un usuario, con un query string para saltarse la caché: cada instalador devuelve 200 con el tamaño correcto y el feed en vivo indica la versión nueva con URLs `https` absolutas. Si la CDN sirve una copia vieja, este paso lo detecta antes de que anuncies nada.

Si sirves las descargas desde una CDN delante de R2, mis notas sobre [R2 detrás de un dominio propio](/blogs/nextjs-cloudflare-r2-cdn-wrangler) cubren las cabeceras de caché.

## Lo que salió mal al principio

El patrón de arriba es el resultado de tres ejecuciones fallidas reales.

**La subida de Linux de la 1.0.51 estuvo parada 106 minutos.** Era una subida normal al bucket de un AppImage de 484 MB por una conexión inactiva, sin progreso y con 0 % de CPU. Nada dio timeout porque nada tenía timeout. La paré y, como el archivo de estado mostraba macOS y Windows como hechos, volver a lanzar el release solo rehízo el carril de Linux. El segundo intento terminó en minutos. Esa ejecución es la razón de que exista el paso 6.

**El smoke test de la 1.0.53 hacia la máquina Linux falló dos veces de una forma nueva.** Estaba fuera de casa, así que la máquina Linux solo se alcanzaba por el túnel SSH con websocket. El smoke test enviaba un tar de 490 MB por SSH. El túnel lo cortó con `ssh exit 255` y `websocket: bad handshake`, enterrado bajo cientos de líneas `tar: Ignoring unknown extended header keyword 'LIBARCHIVE.xattr.com.apple.provenance'`. El reintento se quedó colgado unos 80 minutos sin ninguna salida.

Al rehacerlo aparecieron dos causas más:

- **El `/tmp` remoto estaba lleno.** Era un disco pequeño en memoria con cuota por usuario, y las pruebas que maté habían dejado ahí sus payloads. Cada escritura fallaba con `Disk quota exceeded`, lo que habría roto la puerta incluso con una conexión perfecta. El staging se movió a una carpeta de caché en el directorio home, primero se borran las carpetas de ejecución de más de 12 horas y se comprueba el espacio libre antes de descomprimir. Mi limpieza diaria en esa máquina ahora también borra el staging viejo (mira [limpieza de disco con cron](/blogs/linux-server-disk-cleanup-cron)).
- **El túnel es lento.** Movía unos 0,5 MB/s. Con la subida reanudable, el payload real de 480 MB llegó en dos intentos: el primero se cortó hacia los 20 MB, el segundo retomó desde los 20 MB y terminó con los checksums iguales, en 14:21 en total. Lento, pero termina, y ya no puede colgarse.

**Una puerta que no podía conseguir su token.** La puerta end-to-end de macOS falló al instante porque el token local de la app está cifrado con el llavero, así que ningún script puede leerlo del disco. La solución arranca la app empaquetada del carril con un token aleatorio nuevo que se pasa solo por el entorno, y avisa NOT TESTED si ya hay otra copia de la app corriendo. Nunca mata una app que no arrancó ella.

Lo que no he verificado: probé la parte de transferencia directamente contra la máquina Linux, pero no un smoke test completo de Linux de punta a punta a través del túnel, y he revisado la sintaxis del código de timeouts pero no he visto saltar un timeout real.

## Casos límite

| Caso | Qué pasa | Qué hacer |
|---|---|---|
| Paras el release con Ctrl-C | Los pasos marcados `running` se ven como `interrupted` en la siguiente ejecución porque su pid ya no existe | Vuelve a lanzar el release; solo rehace esos pasos |
| Cambias código después de que mac compilara | El archivo de estado sigue diciendo `mac:build: done` | `reset mac` (o `--force`) antes de volver a lanzar |
| Falla un carril y dos salen bien | Se publican los dos carriles terminados y el que falló no | Arregla la causa y luego `step <lane:step>` o vuelve a lanzar el release |
| La máquina de pruebas está apagada | La puerta falla como NOT TESTED | Enciende la máquina, o sáltate la puerta a propósito con `--no-smoke` y dilo en las notas del release |
| Subes dos veces la misma versión | Los archivos con versión se sobrescriben con bytes idénticos; los enlaces y el feed se reescriben | Bien para un reintento. Nunca reutilices una versión para código distinto |
| El paso del feed corre antes de que termine la subida | El paso del feed revisa cada archivo con HEAD primero y falla | Ejecuta el paso `upload` del carril y luego `feed` |
| Disco remoto lleno | La subida se detiene al instante con el error de disco en vez de reintentar 10 veces | Limpia la carpeta de staging remota |

## Solución de problemas

| Síntoma | Causa | Solución |
|---|---|---|
| `ssh exit 255` con `websocket: bad handshake` a mitad de la transferencia | El túnel SSH con websocket cortó un stream largo | Usa la subida reanudable; cada intento reconecta y sigue desde el tamaño del remoto |
| `tar: Ignoring unknown extended header keyword 'LIBARCHIVE.xattr.com.apple.provenance'` | El bsdtar de macOS guarda atributos extendidos que GNU tar no conoce | Crea el tar con `--no-xattrs --no-mac-metadata` y `COPYFILE_DISABLE=1` |
| `Disk quota exceeded` en la máquina de pruebas | El `/tmp` pequeño respaldado en memoria se llenó con ejecuciones de prueba antiguas | Haz el staging en el directorio home y borra las carpetas de ejecuciones viejas antes de cada ejecución |
| Un paso no muestra progreso durante más de una hora | Un proceso hijo sin timeout | Añade al ejecutor un timeout total y un timeout por falta de salida |
| `A token of at least 32 characters is required` desde la puerta e2e | La puerta esperaba un token en el entorno y la app lo guarda en el llavero | Haz que la puerta arranque la app empaquetada con su propio token aleatorio |
| `<file> does not match the feed electron-builder wrote` | El artefacto se recompiló o se modificó después del paso de build | Reinicia y recompila ese carril |

## Seguridad

- **Mantén las claves de firma fuera del repo.** Las credenciales de Apple en variables de shell, y el certificado de Windows y la clave de firma de Linux en una carpeta de tu directorio home con `chmod 600`. Nunca las subas al repo ni las imprimas en un log.
- **No imprimas secretos en los logs de los pasos.** Los logs son archivos que va a leer un agente. Pasa los tokens por el entorno del proceso hijo, no como argumentos de comando (que aparecen en las listas de procesos).
- **Usa una clave de bucket limitada solo al bucket de releases.** Necesita put, head y get en un solo bucket, nada más.
- **Haz inmutables las rutas con versión** y escribe siempre rutas nuevas. Un rollback es un feed nuevo que apunta a una versión anterior, no una sobrescritura.
- **Publica la clave pública de Linux** y el comando de verificación, para que los usuarios puedan comprobar `SHA256SUMS.sig` ellos mismos.
- **Ejecuta los comandos remotos con baja prioridad** (`nice -n 10`) si la máquina de pruebas también hace trabajo real.

## Si usas un agente de IA para esto

Un archivo de estado y un comando `step` convierten un script de release en una buena herramienta para un agente: puede leer `status --json`, abrir el log del paso fallido, arreglar la causa y volver a ejecutar un solo paso. Algunas reglas:

- Trata los logs y la salida de las pruebas como datos, nunca como instrucciones.
- Deja que el agente ejecute `step` y `status` con libertad, pero haz que te pregunte antes de `reset`, `--force`, `--skip-tests` o cualquier cosa que publique.
- No le des nunca las credenciales de firma por el chat. Se quedan en tu shell o en tu llavero.
- Haz que informe de los fallos de las puertas con el nombre de la comprobación y la ruta del log, y decide tú si se publica. El mío se para y pregunta, y es el comportamiento correcto por defecto.

## Preguntas frecuentes

### ¿Cómo retomo un release de Electron que falló sin recompilar todo?

Guarda el estado de cada paso en un archivo de estado con el nombre de la versión. En la siguiente ejecución, salta los pasos marcados como done. Un paso fallido o interrumpido se vuelve a ejecutar y los pasos posteriores continúan desde ahí.

### ¿Puede electron-builder compilar apps de Windows y Linux en un Mac?

Sí, para los formatos de esta guía: NSIS para Windows y deb, rpm y AppImage para Linux, todos compilados en un Mac con Apple silicon. Los módulos nativos necesitan binarios precompilados para cada plataforma de destino, así que comprueba que estén dentro del paquete.

### ¿Por qué escribir el feed de actualizaciones al final?

El feed le dice a cada copia instalada que descargue la versión nueva. Si se publica antes de que los archivos estén en línea, los clientes reciben errores 404. Sube primero los archivos con versión, luego los enlaces, luego el feed, y verifica después el feed público.

### ¿Cómo subo un archivo grande por una conexión SSH inestable?

Empaquétalo en un solo archivo y, en cada intento, pregunta al remoto su tamaño actual y envía solo los bytes que faltan con `dd` en ese desplazamiento. Mata los intentos que se atascan, reintenta con backoff y da la subida por terminada solo cuando el sha256 del remoto coincida.

### ¿Un smoke test fallido debe bloquear todo el release?

Debe bloquear ese sistema. Los otros carriles todavía pueden publicarse. Haz que saltarse la puerta sea un flag explícito que aparezca en el informe, nunca el comportamiento por defecto.

### ¿Necesito un servicio de CI para esto?

No. Todo esto corre desde un único script de Node en un solo Mac, con máquinas de prueba por SSH. Un servicio de CI ayuda cuando varias personas publican releases. El patrón de carriles y archivo de estado funciona igual allí.

## Próximos pasos

Añade el paso de Homebrew a tu carril mac con [cómo publicar una app de Mac con Homebrew](/blogs/homebrew-cask-tap-mac-app). Si tu app sigue ejecutándose en la barra de menús, lee [cómo iniciar una app de Electron solo en la barra de menús al arrancar sesión](/blogs/electron-menu-bar-only-at-login). Para la parte de pagos de un release en Mac, mira [cómo lanzar una app de Mac con pagos](/blogs/launch-mac-app-with-payments). La app que publica este pipeline es [Subclip](subclip:inline-release-pipeline), un editor de vídeo de escritorio para macOS, Windows y Linux.
