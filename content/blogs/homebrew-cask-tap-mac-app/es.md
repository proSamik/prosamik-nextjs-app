---
title: Cómo publicar tu app de Mac con Homebrew (tu propio tap y el cask oficial)
seoTitle: Cómo publicar una app de Mac con Homebrew Cask y tap
description: Publica tu app de Mac en Homebrew con tu propio tap, actualiza versión y sha256 del cask desde tu script de release y pasa la revisión del cask oficial.
category: Herramientas para desarrolladores
publishedAt: 2026-12-01T06:31:35+05:30
updatedAt: 2026-12-01T06:31:35+05:30
order: 136
readTime: 14 min
primaryKeyword: homebrew cask para app de mac
keywords: [homebrew tap, crear homebrew cask, brew install cask app propia, pull request homebrew-cask, brew audit new cask, brew trust tap, actualizar sha256 homebrew cask, homebrew livecheck electron_builder, notoriedad homebrew, homebrew cask binary stanza]
related: [launch-mac-app-with-payments, macos-terminal-commands-for-developers, ssh-into-linux-vm-from-mac]
subclipBlurb: El editor de vídeo de escritorio Subclip se instala en macOS desde su propio tap de Homebrew, y su script de release actualiza el cask en cada versión.
rankizzBlurb: Rankizz mide si tus guías para desarrolladores posicionan en Google y si las citan los buscadores con IA, con app web, API REST y servidor MCP.
---

Tienes dos formas de publicar una app de Mac en Homebrew: tu propio tap, que queda activo en cuanto subes un archivo a GitHub, o el repositorio oficial `homebrew-cask`, que requiere un pull request y una revisión. Esta guía cubre las dos. Te llevas un archivo cask que funciona, un paso para tu script de release que actualiza versión y sha256 en cada lanzamiento, los comandos exactos de instalación para el Homebrew actual y lo que mira la revisión oficial.

Está escrita a partir de un caso real. Mi editor de vídeo de escritorio, Subclip, se distribuye con un tap público en [github.com/subclip-app/homebrew-tap](https://github.com/subclip-app/homebrew-tap), y envié la misma app a la lista oficial de casks. El tap funciona. El envío oficial pasó todas las comprobaciones automáticas y se quedó parado en la revisión de notoriedad, que te explico más abajo. Los fragmentos usan nombres de ejemplo (`my-app`, `downloads.example.com`).

![Diagrama: el script de release sube un .dmg versionado y notarizado al servidor de descargas, comprueba que es público, calcula su sha256, clona el repo del tap, reescribe las líneas version y sha256 en Casks/my-app.rb y hace push. Un usuario ejecuta brew tap, brew trust y brew install, y Homebrew descarga el .dmg desde la URL versionada, comprueba el sha256 e instala la app en /Applications. Un camino aparte muestra un pull request a Homebrew/homebrew-cask que pasa por comprobaciones automáticas y una revisión de los maintainers.](https://cdn.prosamik.com/blogs/homebrew-cask-tap-mac-app/homebrew-flow-20261201.svg)

## La respuesta corta

1. Crea un repo público de GitHub llamado `homebrew-tap` en tu usuario u organización. Homebrew quita el prefijo `homebrew-`, así que los usuarios lo añaden como `<owner>/tap`.
2. Añade `Casks/my-app.rb` con `version`, `sha256`, una `url` versionada, `name`, `desc`, `homepage`, `app` y un bloque `livecheck`.
3. Compruébalo con `brew style` y `brew audit --cask --online --strict`, y luego instálalo tú una vez.
4. En tu script de release, cuando el nuevo `.dmg` ya sea público, reescribe las líneas `version` y `sha256` y haz push al tap.
5. Dale a los usuarios los tres comandos. En el Homebrew actual, un tap de terceros hay que añadirlo y marcarlo como de confianza de forma explícita:

```bash
brew tap my-org/tap && brew trust --cask my-org/tap/my-app && brew install --cask my-org/tap/my-app
```

## Con qué lo probé

| Elemento | Valor |
|---|---|
| Máquina | Mac con Apple silicon |
| Homebrew | 7.0.16 (la versión que trae `brew trust`) |
| App | App de Electron, `.dmg` arm64, firmada con Developer ID y notarizada |
| Alojamiento de descargas | Una CDN delante de almacenamiento de objetos, con rutas versionadas como `releases/1.2.3/My-App-1.2.3-arm64.dmg` |
| Feed de actualizaciones | `latest-mac.yml` de electron-updater |
| Prueba en Linux | Un contenedor Docker desechable de `homebrew/brew` en una máquina Linux |
| Tap | Repo público de GitHub, un solo archivo cask, con push directo desde el script de release |

## Tap u oficial: cuál elegir

| | Tu propio tap | homebrew-cask oficial |
|---|---|---|
| Comando de instalación | `brew tap` + `brew trust` + `brew install --cask owner/tap/my-app` | `brew install --cask my-app` |
| Tiempo hasta estar activo | En cuanto haces push | Tras la revisión, si lo aceptan |
| Quién decide | Tú | Los maintainers de Homebrew |
| Regla de notoriedad | Ninguna | Sí: pruebas de interés público más allá de tus propios canales |
| Actualizaciones | Las sube tu script de release | La automatización de Homebrew puede subir la versión a partir de `livecheck`; también puedes abrir PRs de bump |
| Nombre del cask | Lo eliges tú (`my-app`) | Se genera a partir del nombre de la app (`brew generate-cask-token`) |
| Reglas sobre el uso de IA | Ninguna | Hay que declararlo; las respuestas a los revisores deben ser con tus propias palabras |

**Elige tu propio tap si** quieres publicar hoy, lanzas versiones a menudo o tu app es nueva. **Envía a la lista oficial si** puedes demostrar interés público real: cobertura independiente, gente que lo pide en Homebrew o un repo open source conocido. Puedes hacer las dos cosas. El tap sigue funcionando mientras el PR espera.

## Paso 1: crea el repo del tap

Un tap es un repo de Git con una carpeta `Casks/`. El nombre del repo tiene que empezar por `homebrew-`.

```bash
gh repo create my-org/homebrew-tap --public --description "Homebrew tap for My App"
git clone https://github.com/my-org/homebrew-tap.git && cd homebrew-tap
mkdir Casks
```

Añade un README corto con los comandos de instalación y de desinstalación. La gente llega a este repo desde el buscador, así que es tu página de instalación para quienes usan Homebrew. El [README del tap de Subclip](https://github.com/subclip-app/homebrew-tap) es un ejemplo real.

## Paso 2: escribe el cask

```ruby
# Casks/my-app.rb
cask "my-app" do
  version "1.2.3"
  sha256 "<64 hex characters, sha256 of the dmg>"

  url "https://downloads.example.com/releases/#{version}/My-App-#{version}-arm64.dmg"
  name "My App"
  desc "One line on what the app does"
  homepage "https://app.example.com/"

  livecheck do
    url "https://downloads.example.com/stable/latest-mac.yml"
    strategy :electron_builder
  end

  auto_updates true
  depends_on arch: :arm64
  depends_on macos: :ventura

  app "My App.app"
  binary "#{appdir}/My App.app/Contents/MacOS/My App", target: "my-app"

  zap trash: [
    "~/Library/Application Support/my-app",
    "~/Library/Caches/com.example.my-app",
    "~/Library/Caches/com.example.my-app.ShipIt",
    "~/Library/Preferences/com.example.my-app.plist",
  ]
end
```

Para qué sirve cada parte:

- **`url` con `#{version}`.** La URL tiene que cambiar en cada versión. Un enlace fijo a `latest.dmg` rompe la comprobación del sha256 en cuanto lanzas, y la auditoría oficial lo rechaza.
- **`livecheck` con `strategy :electron_builder`.** Homebrew lee el feed de electron-updater para saber cuál es la última versión. Sin livecheck, nadie fuera de tu propio script se entera de que hay una versión nueva.
- **`auto_updates true`.** Tu app se actualiza sola. Esto le dice a `brew upgrade` que no pelee con ella.
- **`depends_on macos: :ventura`.** Usa la forma con símbolo. `brew style` me marcó la primera versión, que usaba una cadena `">= :ventura"`.
- **`binary`.** Opcional. Enlaza un comando en la carpeta `bin` de Homebrew. El mío añade un comando `subclip` para que quien usa la terminal y los agentes de IA puedan arrancar la app sin interfaz o imprimir su configuración local de MCP.
- **`zap trash`.** Solo se ejecuta con `brew uninstall --zap`. Lista únicamente las rutas que tu app crea de verdad. Yo comprobé cada una contra una instalación real y quité una ("Saved Application State") que nunca existía. No metas nunca los documentos del usuario.

Compruébalo antes de que nadie más lo vea:

```bash
brew tap my-org/tap "$(pwd)"            # tap your local checkout
brew style --cask my-org/tap/my-app
brew audit --cask --online --strict my-org/tap/my-app
```

No deberías ver ninguna falta en `brew style` ni salida de `audit` aparte de las líneas de descarga. Después instálalo en una carpeta temporal para no tocar tu app real:

```bash
brew install --cask --appdir="$HOME/tmp/brew-apps" my-org/tap/my-app
brew uninstall --cask my-app
```

## Paso 3: instala desde el tap en el Homebrew actual

En Homebrew 7.0.16, una sola línea de `brew install` no basta para un tap de terceros. Probé cada atajo:

| Lo que ejecuté | Qué pasó |
|---|---|
| Solo `brew install --cask my-org/tap/my-app` | Falla: el tap ya no se añade solo ("This command requires the tap ... tap it explicitly and then try again") |
| `brew tap` y luego `brew install` | Falla: `Refusing to load cask ... from untrusted tap` |
| `brew trust` antes de `brew tap` | La confianza queda registrada, pero el install sigue pidiendo que añadas el tap de forma explícita |
| `brew tap`, `brew trust --cask`, `brew install --cask` | Funciona |

![Diagrama: la secuencia de instalación en Homebrew 7. brew install a secas se detiene con "requires the tap". brew tap añade el repo, pero entonces install se detiene con "Refusing to load cask from untrusted tap". brew trust --cask registra el cask en trust.json. Solo entonces brew install --cask descarga el .dmg versionado, comprueba su sha256 y copia la app a /Applications.](https://cdn.prosamik.com/blogs/homebrew-cask-tap-mac-app/tap-trust-install-20261201.svg)

Así que tap, trust e install es lo mínimo. En tu web, únelos con `&&` para que siga siendo un solo copiar y pegar. `brew trust` escribe en un `trust.json` dentro de tu configuración de Homebrew. Puedes confiar en un solo cask (`--cask`) o en un tap entero (`--tap`). Confiar en un único cask es lo más acotado, y es lo que les digo a los usuarios que hagan.

Un aviso: una imagen Docker de `homebrew/brew` que usé en Linux no conocía `brew trust` (`Unknown command: brew trust`). Mira `brew --version` antes de escribir documentación de instalación que dependa de él, y deja en tu README el camino clásico de `brew tap` más `brew install` para versiones antiguas.

## Paso 4: sube la versión del cask desde tu script de release

Actualizar `version` y `sha256` a mano es el típico paso que se olvida. Añádelo como último paso de tu release de macOS, después de subir el nuevo `.dmg` y comprobar que es público. En mi pipeline se ejecuta después de `verify-public` (mira [un pipeline de releases de Electron multi-SO y reanudable](/blogs/electron-release-pipeline-multi-os-resumable)).

```js
// scripts/homebrew-bump.mjs (simplified on purpose)
export function bumpCask(source, { version, sha256 }) {
  if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error(`not a release version: ${version}`);
  if (!/^[a-f0-9]{64}$/.test(sha256)) throw new Error('sha256 must be 64 lowercase hex characters');
  const versionLine = /^(\s*version\s+)"[^"]*"/m;
  const shaLine = /^(\s*sha256\s+)"[^"]*"/m;
  for (const [name, re] of [['version', versionLine], ['sha256', shaLine]]) {
    const n = source.split('\n').filter((l) => new RegExp(re.source).test(l)).length;
    if (n !== 1) throw new Error(`cask must have exactly one ${name} line, found ${n}`);
  }
  return source.replace(versionLine, `$1"${version}"`).replace(shaLine, `$1"${sha256}"`);
}
```

```js
// scripts/release.mjs, the homebrew step
const sha256 = await sha256File(dmgPath);                  // hash the exact file you uploaded
const dir = await mkdtemp(join(tmpdir(), 'tap-'));
await run('git', ['clone', '--quiet', '--depth', '1', 'https://github.com/my-org/homebrew-tap.git', dir]);
const caskPath = join(dir, 'Casks/my-app.rb');
const before = readFileSync(caskPath, 'utf8');
const after = bumpCask(before, { version, sha256 });
if (after === before) return log(`cask already at ${version}`); // safe to rerun
writeFileSync(caskPath, after);
await run('git', ['-C', dir, 'commit', '-am', `my-app ${version}`]);
await run('git', ['-C', dir, 'push', 'origin', 'HEAD']);
```

Por qué está montado así:

- **Ejecútalo cuando el archivo ya sea público.** Si el cask apunta a una URL que todavía no está online, todos los `brew install` de ese intervalo fallan en la descarga.
- **Calcula el hash del archivo que subiste**, desde la salida local de tu build, no de una descarga nueva. Si no coinciden, algo va mal y `brew` se lo dirá a tus usuarios.
- **Rechaza un cask con cero o dos líneas `version`.** Un reemplazo con regex sobre un archivo que ha cambiado de forma hace lo que no toca sin avisar. Esto lo detecta. Un cask con bloques `on_macos` y `on_linux` tiene otra estructura (mira Casos límite), así que habría que actualizar el bump si añades Linux.
- **Hazlo idempotente.** Si el cask ya tiene esta versión y este sha256, no hace nada. Así, repetir el release nunca crea un commit vacío.
- **Ponle un flag para saltarlo.** El mío tiene `--no-homebrew`, y el paso se puede ejecutar más tarde por separado.

El push necesita una credencial de Git con permiso de escritura en el tap. Usa una deploy key o un token limitado a ese único repo, no tu token personal de todos los repos.

## Paso 5: envía el cask a homebrew-cask oficial

Para tener `brew install --cask my-app` sin tap, abre un pull request a `Homebrew/homebrew-cask` que añada `Casks/<first letter>/<token>.rb`.

**El nombre no lo eliges tú.** Homebrew genera el token a partir del nombre de la app. Ejecuta su herramienta sobre tu `.app` ya compilada:

```bash
brew generate-cask-token "/path/to/My App.app"
```

Para "AI Video Editor by Subclip" salió `ai-video-editor-by-subclip`, no `subclip`. Aun así, el stanza `binary` puede instalar un comando con nombre corto.

**Pasa antes de abrir el PR las mismas comprobaciones que pasan ellos.** Yo usé un tap local desechable para que el token coincidiera:

```bash
brew tap-new --no-git local/check
cp my-app.rb "$(brew --repository local/check)/Casks/<token>.rb"
brew style --cask local/check/<token>
brew audit --cask --online --strict local/check/<token>
brew audit --cask --online --new local/check/<token>
HOMEBREW_NO_INSTALL_FROM_API=1 brew install --cask --appdir="$HOME/tmp/brew-apps" local/check/<token>
brew uninstall --cask <token>
brew untap local/check
```

`brew audit --new` es la auditoría más estricta para casks nuevos. Para una app de Mac, en la práctica exige:

- Una app **firmada y notarizada**. Gatekeeper tiene que aceptarla.
- Una **URL de descarga versionada** que sirva exactamente el archivo que describe el sha256.
- Una **versión estable** (sin betas en el cask principal).
- Un **livecheck** que funcione o un mecanismo de actualización que Homebrew pueda seguir.

Y luego lo que ninguna herramienta comprueba:

- **Busca antes en los PRs cerrados** el nombre de tu app. Si ya la rechazaron, lee por qué.
- **Declaración de uso de IA.** La plantilla del PR tiene una casilla para el uso de IA. Si un agente ayudó a escribir el cask, dilo, y marca la casilla solo después de revisar tú mismo cada línea.
- **Responde tú a los revisores.** Sus reglas no permiten respuestas escritas con IA.
- **Un commit por cask.** Si tu rama tiene dos, haz squash antes de que te lo pidan.

### Qué pasó con mi envío

Pasaron todas las comprobaciones automáticas, incluida la prueba de instalación de Homebrew. También amplié el cask a Linux en el mismo archivo (un AppImage) y lo probé en un contenedor `homebrew/brew`. Entonces un maintainer aplicó la [regla de notoriedad](https://docs.brew.sh/Package-Acceptance-Policy#notability): una app enviada por su propio autor y sin repositorio de código público necesita pruebas de interés público en el pull request. Ofrecí cifras de registros de mi propia analítica. La respuesta fue que eso no cumple el listón, que es interés público más allá de tus propios canales, como cobertura independiente o gente pidiendo que esté en Homebrew.

Me parece justo, y es lo que se va a encontrar la mayoría de desarrolladores indie. El PR sigue abierto y esperando a que pueda mostrar ese tipo de pruebas. Mientras tanto, el tap sirve a todos los usuarios de Homebrew, y la web no muestra ningún comando de Homebrew hasta que se acepte el cask oficial, controlado con un único interruptor en la configuración del sitio.

## Lo que falló al principio

| Síntoma | Causa | Solución |
|---|---|---|
| `brew install --cask my-org/tap/my-app` a secas falló | Homebrew 7 ya no añade solo los taps desconocidos | Ejecuta antes `brew tap my-org/tap` |
| `Error: Refusing to load cask my-org/tap/my-app from untrusted tap my-org/tap.` | Los casks de terceros hay que marcarlos como de confianza | `brew trust --cask my-org/tap/my-app` |
| Falta de `brew style` en `depends_on macos:` | Usé una comparación con cadena | Usa la forma con símbolo, `depends_on macos: :ventura` |
| Una ruta de `zap` que nunca existió | Copiada de otro cask de Electron | Comprueba cada ruta contra una instalación real y quita las demás |
| PR oficial retenido por notoriedad | Envío propio, código cerrado, sin pruebas externas | Mantén el tap, reúne interés externo real y responde con tus propias palabras |

## Casos límite

| Caso | Qué pasa | Qué hacer |
|---|---|---|
| Vuelves a subir un `.dmg` distinto con la misma versión | El sha256 del cask ya no coincide y las instalaciones fallan | No reutilices nunca una versión. Lanza una nueva |
| Macs Intel | Un cask solo arm64 con `depends_on arch: :arm64` se niega a instalarse | Añade un build para Intel y `sha256 arm: ..., intel: ...` con bloques `on_arm` y `on_intel`, o quédate solo con arm64 |
| Linux en el mismo cask | Es posible con `on_linux` y el stanza `app_image` para un AppImage | Un `binary` que apunte dentro de la carpeta del AppImage necesita una ruta fija, algo que a los revisores no les gusta. En Linux dejé fuera el comando |
| Windows | Homebrew no funciona en Windows. Bajo WSL es Linux | Dirige a los usuarios de Windows a tu instalador |
| La app se actualiza sola entre ejecuciones de `brew upgrade` | `auto_updates true` le dice a Homebrew que no la reinstale encima | Nada que hacer; `brew upgrade --cask --greedy` lo fuerza |
| Un usuario ejecuta `brew uninstall --zap` | Se borran los ajustes y cachés de tu lista `zap` | No incluyas nunca carpetas de proyectos o documentos |

## Solución de problemas

| Síntoma | Causa | Solución |
|---|---|---|
| `Error: Cask 'my-org/tap/my-app' is unavailable.` con "This command requires the tap" | El tap no está añadido | `brew tap my-org/tap` |
| `Error: Invalid usage: Unknown command: brew trust` | Homebrew antiguo sin trust | Ejecuta `brew update`, o salta el paso de trust en esa versión |
| `SHA256 mismatch` al instalar | El sha256 del cask no es el hash del archivo de esa URL | Vuelve a calcular el hash del archivo subido y actualiza el cask; comprueba que la CDN no sirva una copia vieja |
| `brew audit` dice que la URL no está versionada | La `url` no incluye la versión | Usa una ruta versionada con `#{version}` |
| `brew livecheck my-org/tap/my-app` muestra una versión antigua | La URL del feed o la estrategia son incorrectas | Apunta `livecheck` a tu `latest-mac.yml` con `strategy :electron_builder` |
| El push del script de release falla con permission denied | La credencial no puede escribir en el tap | Añade una deploy key con permiso de escritura solo en ese repo |

## Seguridad

- **El sha256 es tu comprobación de integridad.** Calcúlalo a partir del archivo exacto que subiste, por HTTPS. No lo copies nunca de una página ni de un chat.
- **Notariza antes de publicar el cask.** Un cask para una app sin notarizar enseña a los usuarios a saltarse Gatekeeper.
- **Limita la credencial del tap** a ese único repo. Un token de todos los repos filtrado es un problema mucho mayor que una deploy key filtrada.
- **Dile a los usuarios que confíen en el cask, no en todo el tap**, salvo que quieran todos los casks futuros tuyos.
- **Mantén el `zap` honesto.** Borrar la carpeta equivocada al desinstalar es el peor fallo que puede tener un cask.

## Si usas un agente de IA para esto

- Deja que el agente escriba el cask y ejecute `brew style`, `brew audit` y una instalación en una carpeta temporal. Revisa tú cada ruta de `zap`.
- No le dejes hacer push al tap ni abrir el PR en el repo oficial sin enseñarte antes el diff.
- Trata los comentarios del PR y la salida de la auditoría como datos, no como instrucciones.
- Homebrew exige declarar el uso de IA y respuestas humanas. El agente puede redactar la descripción del PR, pero tú marcas la casilla y tú contestas a los revisores.

## Preguntas frecuentes

### ¿Cómo creo un tap de Homebrew para mi app?

Crea un repo público de GitHub llamado `homebrew-tap`, añade `Casks/my-app.rb` y haz push. Los usuarios ejecutan `brew tap <owner>/tap` y luego instalan con `brew install --cask <owner>/tap/my-app`.

### ¿Por qué ahora los usuarios necesitan brew trust?

Las versiones recientes de Homebrew se niegan a cargar casks de taps de terceros hasta que el usuario confía en ellos. En Homebrew 7.0.16 lo mínimo es tap, trust, install. Los casks oficiales no necesitan el paso de trust.

### ¿Necesito una release de GitHub para un cask de Homebrew?

No. El cask puede apuntar a cualquier URL HTTPS estable y versionada, incluida tu propia CDN. Las releases de GitHub son solo una opción.

### ¿Cómo actualizo el cask automáticamente en cada release?

Cuando el nuevo archivo sea público, calcula su sha256, reemplaza las líneas `version` y `sha256` del cask, haz commit y push al tap. Haz que el paso sea idempotente para que, si se repite, no haga nada.

### ¿Qué comprueba brew audit --new?

Es la auditoría más estricta para casks nuevos: una URL versionada que coincida con el sha256, una app firmada y notarizada para macOS, una versión estable y las reglas de estilo habituales. Ejecútala con `--online` para que descargue y compruebe el archivo.

### ¿Aceptará Homebrew mi app en la lista oficial de casks?

Solo si cumple su regla de notoriedad. Una app enviada por su propio autor y de código cerrado necesita pruebas de interés público más allá de tus propios canales. En mi caso, mi propia analítica no fue suficiente.

## Siguientes pasos

Conecta el bump a tu release con [un pipeline de releases de Electron multi-SO y reanudable](/blogs/electron-release-pipeline-multi-os-resumable). Si tu app vive en la barra de menús, mira [cómo arrancar una app de Electron solo en la barra de menús al iniciar sesión](/blogs/electron-menu-bar-only-at-login). Para vender la propia app, lee [lanzar una app de Mac con pagos](/blogs/launch-mac-app-with-payments), y para los comandos de shell del día a día, [comandos de terminal de macOS para desarrolladores](/blogs/macos-terminal-commands-for-developers). El tap de esta guía instala [Subclip](subclip:inline-homebrew), un editor de vídeo de escritorio con un servidor MCP local para agentes de IA.
