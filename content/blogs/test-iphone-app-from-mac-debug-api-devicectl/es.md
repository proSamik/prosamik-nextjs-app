---
title: Cómo probar una app de iPhone desde el Mac con una API HTTP de debug y devicectl (para que un agente de IA haga el QA)
seoTitle: Probar una app de iPhone desde el Mac con devicectl
description: Instala, abre e inspecciona una app en un iPhone real con xcrun devicectl, añade una API HTTP solo para DEBUG y deja que un agente de IA haga el QA.
category: Apple App Store
publishedAt: 2026-12-01T02:13:48+05:30
updatedAt: 2026-12-01T02:13:48+05:30
order: 98
readTime: 15 min
primaryKeyword: xcrun devicectl
keywords: [probar app ios desde terminal, devicectl instalar app, devicectl process launch argumentos, devicectl copy from app container, agente de ia probar app ios en dispositivo real, servidor http debug ios, captura de pantalla iphone desde la app, argumentos de lanzamiento ios testing, devicectl device was not unlocked, xcodebuild generic platform ios]
related: [render-video-wkwebview-iphone-avassetwriter, how-to-test-ios-apps-on-real-iphone, swift-ios-app-mcp-server-wifi, ai-video-agent-self-review-edits]
subclipBlurb: El editor de vídeo con IA de Subclip para iPhone se construyó y se probó así: Claude Code instalaba builds, abría pantallas y revisaba capturas en un iPhone real.
rankizzBlurb: Rankizz mide si tus guías de desarrollo iOS posicionan en Google y si las citan los buscadores con IA, con app web, API REST y servidor MCP.
---

Puedes probar una app de iPhone en un dispositivo real desde la terminal del Mac, sin tocar el teléfono y sin un target de UI tests. Al terminar esta guía tendrás tres piezas: `xcrun devicectl` para instalar, lanzar con argumentos y copiar archivos desde y hacia el teléfono; una pequeña API HTTP dentro de tu build Debug que abre pantallas, devuelve capturas y ejecuta acciones solo para pruebas; y un script de un solo archivo que un agente de IA como Claude Code puede llamar para hacer el QA de la app por sí mismo.

Yo construí AI Video Editor de Subclip así durante tres días, en un iPhone 16 real, con Claude Code haciendo casi todo el trabajo de instalar, lanzar y comprobar. El [post sobre renderizar con WKWebView](/blogs/render-video-wkwebview-iphone-avassetwriter) tiene una versión corta de esto como un paso más; aquí está el flujo completo, con todos los problemas que nos encontramos. Los ID de dispositivo, tokens, direcciones y bundle ID de abajo son marcadores de posición.

![Diagrama: a la izquierda, el Mac ejecuta xcodegen y xcodebuild con su propia ruta de derived data, xcrun devicectl para instalar, lanzar con --terminate-existing y argumentos tras un doble guion, copy from, copy to y logs de crash, y un script auxiliar, curl o un agente de IA que usa un bearer token del archivo de emparejamiento. A la derecha, el iPhone ejecuta el build Debug, que debe estar en primer plano con la pantalla encendida y el Bloqueo automático en Nunca, y un servidor HTTP en el puerto 48081 con la comprobación del token, rutas de proyecto, frame y review, un endpoint MCP y rutas solo DEBUG para navegar, hacer capturas, ejecutar JavaScript en el WebView, importar un vídeo y borrar un proyecto. devicectl habla con el teléfono por USB o por emparejamiento Wi-Fi; el script habla HTTP por la misma Wi-Fi.](https://cdn.prosamik.com/blogs/test-iphone-app-from-mac-debug-api-devicectl/mac-iphone-test-rig-diagram-20261201.webp)

## Por qué probar así

- **El simulador no bastaba.** La app renderiza vídeo en WebKit y graba con la cámara; las dos cosas se comportan distinto en un dispositivo. Había que probar en un dispositivo real de todas formas.
- **Un agente no puede tocar el teléfono.** Pero sí puede ejecutar comandos de shell y leer imágenes. Si le das comandos que abren una pantalla y devuelven un JPEG, puede revisar su propio trabajo de interfaz.
- **Los UI tests tardan en escribirse para una app que cambia rápido.** Las pantallas cambiaban varias veces al día. Un puñado de rutas de debug aguantó el ritmo; una suite de tests no lo habría hecho.
- **Todo es un comando.** Cada comprobación es una línea de shell que tú o el agente podéis repetir, pegar en un informe o meter en un script.

## Respuesta rápida

1. Compila para el dispositivo desde la terminal: `xcodebuild -scheme MyApp -destination 'generic/platform=iOS' -derivedDataPath build/dd -allowProvisioningUpdates build`.
2. Instala y lanza: `xcrun devicectl device install app --device <device-id> build/dd/Build/Products/Debug-iphoneos/MyApp.app`, y luego `xcrun devicectl device process launch --device <device-id> --terminate-existing app.example.myapp -- -skipOnboarding 1`.
3. Dentro de la app, arranca un pequeño servidor HTTP en la red local con un bearer token y añade rutas `#if DEBUG` para `debug/ui` (navegar) y `debug/screen` (captura de pantalla).
4. Escribe el token y la dirección en un archivo de emparejamiento, léelo con `devicectl device copy from` y envuelve las llamadas en un script con `ui <action>` y `shot <name>`.
5. En el teléfono de pruebas pon el **Bloqueo automático** en **Nunca**, mantén la app en primer plano y cierra la Pantalla del iPhone (iPhone Mirroring).

## Con qué lo probé

| Elemento | Valor |
|---|---|
| Mac | Apple Silicon, macOS 27, herramientas de línea de comandos de Xcode 27.2 |
| Teléfono | iPhone 16, Modo desarrollador activado, emparejado con el Mac |
| App | SwiftUI, Swift 6, proyecto generado con XcodeGen, iOS 18 o superior |
| Servidor en la app | Listener de Network.framework en el puerto 48081, bearer token |
| Agente | Claude Code en la terminal del mismo Mac |
| Marcadores de posición | `<device-id>`, `<phone-ip>` (por ejemplo `192.168.x.x`), `<token>`, `app.example.myapp` |

## Paso 1: Prepara el teléfono de pruebas

Dos ajustes que ahorran horas:

- **Ajustes, Pantalla y brillo, Bloqueo automático: Nunca.** Cada reinstalación cierra la app, y entonces el teléfono vuelve a su temporizador de bloqueo normal. Un teléfono bloqueado rechaza los lanzamientos.
- **Modo desarrollador activado y el Mac como equipo de confianza.** Si aún no lo has hecho, mira [cómo probar una app de iOS en un iPhone real](/blogs/how-to-test-ios-apps-on-real-iphone).

Después, busca el ID del dispositivo:

```bash
xcrun devicectl list devices
```

Deberías ver tu teléfono con su nombre, un identificador y un estado como `available (paired)`. Usa ese identificador como `<device-id>` en lo que sigue. Si el teléfono no aparece, desbloquéalo, conecta el cable una vez y acepta el aviso de confianza.

## Paso 2: Compila, instala y lanza desde la terminal

Compila para cualquier dispositivo iOS y guarda los productos del build en tu propia carpeta, así siempre sabes dónde está el `.app`:

```bash
xcodebuild -project MyApp.xcodeproj -scheme MyApp -configuration Debug \
  -destination 'generic/platform=iOS' -derivedDataPath build/dd \
  -allowProvisioningUpdates build 2>&1 | grep -E "error:|BUILD (SUCCEEDED|FAILED)"

xcrun devicectl device install app --device <device-id> build/dd/Build/Products/Debug-iphoneos/MyApp.app
xcrun devicectl device process launch --device <device-id> --terminate-existing \
  app.example.myapp -- -skipOnboarding 1 -testSignedIn 1
```

Deberías ver `BUILD SUCCEEDED`, luego `App installed` y después `Launched application with app.example.myapp bundle identifier.` Si el build falla con un error de provisioning que menciona una capability, mira [el post de XcodeGen](/blogs/xcodegen-ai-coding-agent-project-yml), que explica cómo firmar con una clave de API de App Store Connect.

Tres detalles sobre `process launch`:

- **Pon `--` antes de los argumentos de tu app.** Sin él, devicectl intenta leer `-testSignedIn` como una opción suya y falla con el código de salida 7 y `See 'devicectl --help' for more information.`
- **`--terminate-existing`** reinicia la app si ya está en marcha, para que los argumentos nuevos surtan efecto.
- **`--console`** muestra el stdout de la app en tu terminal hasta que termina. Lo usé con la app de pruebas de render, que imprime líneas de progreso; ejecútalo en segundo plano y haz grep del log.

## Paso 3: Lee los argumentos de lanzamiento como hooks de prueba

Los argumentos de lanzamiento son la forma más limpia de dejar la app en un estado de prueba, porque solo existen durante ese lanzamiento. Hay dos formas de leerlos:

```swift
// "-skipOnboarding 1" also lands in UserDefaults' argument domain (not saved to disk).
#if DEBUG
if UserDefaults.standard.bool(forKey: "skipOnboarding") { onboarded = true }
#endif

// A flag without a value: check the raw arguments.
var signedIn: Bool {
    #if DEBUG
    if ProcessInfo.processInfo.arguments.contains("-testSignedIn") { return true }
    #endif
    return auth.isAuthenticated
}
```

Los hooks con los que terminé: `-skipOnboarding 1`, `-testSignedIn 1` (tratar al usuario como con sesión iniciada), `-seedAnnotation 1` (fijar en el primer proyecto una instrucción de ejemplo con un dibujo) y `-appStoreSandbox` (usar el sandbox de App Store en lugar del test store de RevenueCat). La app de pruebas de render aceptaba `-fixture <name> -frames 300 -offline 1`.

Mi primer hook de inicio de sesión leía una clave de UserDefaults, que también podía activarse con un valor guardado. Lo pasé a un argumento de lanzamiento puro, para que solo pueda activarlo un lanzamiento de desarrollador. Envuelve cada hook en `#if DEBUG` y comprueba que `DEBUG` esté realmente definido; con XcodeGen al principio no lo estaba (Paso 8).

## Paso 4: Añade una API HTTP solo DEBUG a la app

La app ya tenía un servidor HTTP para agentes de IA en la red local (cómo construir uno está en [convertir una app Swift en un servidor MCP](/blogs/swift-ios-app-mcp-server-wifi)). Las rutas de prueba van detrás del mismo bearer token y dentro de `#if DEBUG`, así que no existen en los builds de release:

```swift
#if DEBUG
case ("GET", "debug/screen"):
    guard let window = UIApplication.shared.connectedScenes
        .compactMap({ $0 as? UIWindowScene }).flatMap(\.windows).first(where: \.isKeyWindow)
    else { return .error("no window", status: 500) }
    let image = UIGraphicsImageRenderer(bounds: window.bounds).image { _ in
        window.drawHierarchy(in: window.bounds, afterScreenUpdates: true)
    }
    return .data(image.jpegData(compressionQuality: 0.8) ?? Data(), type: "image/jpeg")

case ("POST", "debug/ui"):
    switch body["action"]?.string {
    case "home": app.sheet = nil; app.close()
    case "settings": app.sheet = .settings
    case "tab": NotificationCenter.default.post(name: .debugMainTab, object: body["value"]?.string)
    case "signin": app.sheet = .signIn
    case "dismiss": app.sheet = nil
    case "ask": app.askAI(body["value"]?.string ?? "")
    default: return .error("unknown action", status: 400)
    }
    return .json(#"{"ok":true}"#)
#endif
```

Estas son las rutas de debug que tiene la app ahora, y por qué existe cada una:

| Ruta | Qué hace | Por qué la añadí |
|---|---|---|
| `POST /api/debug/ui` | Abre una pestaña, una hoja o una pantalla; también `ask`, `play`, `pause`, `appearance`, `export` | Para llegar a cualquier pantalla y sacar una captura |
| `GET /api/debug/screen` | JPEG de la key window | Para revisar la interfaz sin tocar el teléfono |
| `POST /api/debug/js` | Ejecuta JavaScript en el WebView del editor y devuelve el resultado | Para leer el estado del renderer, como `document.hidden` |
| `POST /api/debug/import-video` | El cuerpo con el vídeo en bruto se convierte en un proyecto nuevo, con el mismo código que elegir desde Fotos | Para probar la importación sin el selector de fotos |
| `POST /api/debug/delete-project` | Borra un proyecto por id | Para limpiar los proyectos de prueba |
| `GET /api/debug/pick?x=&y=` | Qué capa hay bajo un punto del canvas | Para probar el toque para seleccionar |

Las rutas normales (esquema del proyecto, un frame renderizado, comprobaciones de review, estado de la exportación) también me sirvieron para probar; son las mismas que usan los agentes para editar. Fui añadiendo acciones de debug cada vez que una pantalla quedaba fuera de alcance: un hook para cambiar de pestaña, otro para poner el texto de búsqueda de Plantillas porque no había acción de scroll, otro para ejecutar "Usar plantilla" y devolver el error exacto.

Cada acción aplica el cambio y responde al instante. Espera un par de segundos antes de la captura para que termine la animación.

## Paso 5: Saca el token y la dirección del teléfono

El agente necesita la dirección del teléfono y el token. La app escribe ambos en un archivo de emparejamiento en Application Support y, en los builds Debug, también en Documents, donde devicectl puede leerlo:

```bash
xcrun devicectl device copy from --device <device-id> \
  --domain-type appDataContainer --domain-identifier app.example.myapp \
  --source Documents/agent-pairing.json --destination ./pairing.json
cat pairing.json   # {"token": "<token>", "port": 48081, "addresses": ["http://<phone-ip>:48081"]}
```

Los builds de release borran esa copia en Documents, así que el token nunca queda en una carpeta que el usuario pueda explorar. El mismo comando `copy from` trae las exportaciones (`--source Documents/Exports`) y los logs de crash:

```bash
xcrun devicectl device copy from --device <device-id> --domain-type systemCrashLogs \
  --source / --destination ./crash
ls -t ./crash | grep -i myapp | head -3
```

Cada archivo `.ips` de crash es una línea de cabecera en JSON seguida de un cuerpo en JSON. Lee los frames del hilo que disparó el crash para encontrar el símbolo.

## Paso 6: Envuélvelo en un script que un agente pueda usar

Un script diminuto convierte la API en comandos en los que un agente no se puede equivocar:

```bash
#!/bin/zsh
# ph.sh ui <action> [value] | ph.sh shot <name> | ph.sh get <path> | ph.sh post <path> <json>
B=http://<phone-ip>:48081/api; H="Authorization: Bearer $(cat ~/.myapp-test-token)"; OUT=./shots
case $1 in
  ui)   curl -s -m 20 -H "$H" -X POST $B/debug/ui -d "{\"action\":\"$2\",\"value\":\"$3\"}";;
  shot) curl -s -m 20 -H "$H" $B/debug/screen -o $OUT/$2.jpg && sips -Z 700 $OUT/$2.jpg >/dev/null && echo $OUT/$2.jpg;;
  get)  curl -s -m 30 -H "$H" $B/$2;;
  post) curl -s -m 60 -H "$H" -X POST $B/$2 -d "$3";;
esac
```

Reducir las capturas a 700 píxeles hace que al modelo le salgan baratas de leer. Una comprobación típica del agente se ve así:

```bash
zsh ph.sh ui tab templates; sleep 2; zsh ph.sh shot templates
zsh ph.sh get projects
zsh ph.sh get "review/layout?start=0&end=5"
```

![Dos capturas hechas desde el Mac con la ruta de debug de pantalla: la pantalla de inicio de la app con una insignia "Claude connected", un cuadro de prompt, proyectos recientes y plantillas populares, y el editor de un proyecto 9:16 de una persona hablando a cámara, con la vista previa, los controles de reproducción, una línea de tiempo con pistas de texto, subtítulos, motion y vídeo, y la barra de herramientas inferior.](https://cdn.prosamik.com/blogs/test-iphone-app-from-mac-debug-api-devicectl/debug-screen-captures-20261201.webp)

La captura usa `drawHierarchy`, así que muestra exactamente lo que ve el usuario. Un límite: iOS deja fuera de estas capturas las capas de vídeo y de cámara, así que la reproducción y la cámara compruébalas a ojo en el teléfono.

## Paso 7: Mueve datos entre instalaciones con copy to

Cuando el bundle ID pasó de un ID de pruebas al de release, iOS lo trató como una app nueva con un contenedor vacío. devicectl pasó los proyectos de una a otra:

```bash
xcrun devicectl device copy from --device <device-id> --domain-type appDataContainer \
  --domain-identifier app.example.myapp.old --source Documents/Projects --destination ./Projects

xcrun devicectl device install app --device <device-id> build/dd/Build/Products/Debug-iphoneos/MyApp.app
for p in ./Projects/*; do
  xcrun devicectl device copy to --device <device-id> --domain-type appDataContainer \
    --domain-identifier app.example.myapp --source $p --destination Documents/Projects/$(basename $p)
done
xcrun devicectl device uninstall app --device <device-id> app.example.myapp.old
```

La instalación nueva también genera un token nuevo, así que vuelve a leer el archivo de emparejamiento y actualiza el script, o todas las llamadas devolverán `401`.

## Paso 8: Comprueba que DEBUG está realmente definido

Esto fue confuso. La ruta de exportación seguía respondiendo "Exporting needs the user to sign in on the phone", aunque el build Debug debía saltarse esa comprobación. El bloque `#if DEBUG` simplemente no se compilaba: el proyecto, generado con XcodeGen, no definía `DEBUG` para la configuración Debug, porque ese binario de XcodeGen no encontraba sus presets de ajustes (los detalles están en [el post de XcodeGen](/blogs/xcodegen-ai-coding-agent-project-yml)). La solución en `project.yml`:

```yaml
targets:
  MyApp:
    settings:
      configs:
        Debug:
          SWIFT_ACTIVE_COMPILATION_CONDITIONS: DEBUG
```

Una forma rápida de comprobarlo: llama a una ruta de debug. Si `GET /api/debug/screen` devuelve `not found` en un build Debug, tus hooks tampoco están compilados.

## Paso 9: Deja que el agente conduzca también las pruebas de voz

El teleprompter sigue al que habla palabra por palabra, así que probarlo requiere voz cerca del teléfono. El Mac puede hablar:

```bash
say -a '?'                    # list audio output devices with their numbers
say -a <device-number> -r 160 "Hi, I'm Maya. This week we shipped the thing you've been asking for."
zsh ph.sh get debug/prompter  # buffers received, peak level, matched words
zsh ph.sh shot prompter-1
```

La primera vez, el audio salió por unos auriculares Bluetooth y el teléfono no oyó nada. Lo arreglé usando `say -a` con el número de los altavoces integrados del Mac.

## Lo que falló al principio

| Síntoma | Causa | Solución |
|---|---|---|
| `The request was denied by service delegate (SBMainWorkspace) for reason: Locked ("Unable to launch ... because the device was not, or could not be, unlocked")` | El teléfono se bloqueó tras una reinstalación | Bloqueo automático en Nunca en el teléfono de pruebas; desbloquéalo y reintenta |
| `curl` imprime `000` en todas las llamadas, incluso justo después de lanzar desde el Mac | La pantalla estaba apagada, así que iOS había suspendido la app y su servidor | Desbloquea el teléfono y trae la app al primer plano; lanzar desde el Mac no enciende la pantalla |
| `process launch` termina con el código 7 y `See 'devicectl --help'` | Argumentos de la app sin `--` delante | `... app.example.myapp -- -testSignedIn 1` |
| Las capturas y las exportaciones salían negras, aunque la interfaz se veía bien en la Pantalla del iPhone (iPhone Mirroring) | Mientras está en espejo, el teléfono está bloqueado y WebKit deja de dibujar | Cierra iPhone Mirroring; prueba el renderizado con el teléfono desbloqueado |
| La exportación en Debug seguía pidiendo iniciar sesión | El código `#if DEBUG` no se compilaba (faltaba la condición `DEBUG`) | Paso 8 |
| Un proyecto de prueba se cerró en mitad de la ejecución de un agente | Un segundo script cambió de pestaña en el mismo teléfono, lo que cierra el proyecto abierto | Un solo piloto por teléfono a la vez |
| El teléfono no oyó la voz de prueba | `say` sonaba en unos auriculares Bluetooth | `say -a` con el número de los altavoces integrados |

## Solución de problemas

| Síntoma | Causa | Solución |
|---|---|---|
| `xcrun devicectl list devices` muestra el teléfono como no disponible | Bloqueado, no se aceptó la confianza del cable o el Modo desarrollador está desactivado | Desbloquea, acepta el aviso de confianza y revisa el Modo desarrollador |
| `copy from` falla con `Documents/...` | `--domain-identifier` incorrecto, o el archivo todavía no está escrito | Usa el bundle ID exacto; abre la app una vez antes |
| `debug/screen` devuelve `no window` | La app está en segundo plano | Tráela al primer plano |
| La captura muestra la pantalla anterior | La captura se hizo antes de que terminara la animación | `sleep 1` o `sleep 2` después de cada acción `ui` |
| El build funciona en Xcode pero `xcodebuild` no puede firmar | No hay una cuenta de Apple en Xcode en este Mac | Inicia sesión, o pasa una clave de API de App Store Connect (mira el post de XcodeGen) |

## Seguridad

- **Compila las rutas de debug fuera del build.** Mantén todas las rutas de prueba y los hooks de lanzamiento dentro de `#if DEBUG`, y compila una configuración Release antes de publicar para confirmar que las rutas devuelven `not found`.
- **Que la comprobación del token vaya primero.** Las rutas de debug van detrás del mismo bearer token que todo lo demás. Una ruta de capturas en un puerto abierto filtraría lo que haya en pantalla.
- **No dejes el archivo de emparejamiento donde el usuario pueda explorar.** Los builds Debug lo escriben en Documents para el banco de pruebas; los de release borran esa copia.
- **Haz una lista de los hooks que hay que quitar antes del release.** Mi plan de lanzamiento tiene una línea en la checklist para los hooks de prueba solo de debug, así que se revisan en vez de olvidarse.
- **Difumina las capturas antes de compartirlas.** Las pantallas de configuración muestran direcciones y tokens.

## Si usas un agente de IA para esto

- Dale al agente el script auxiliar, no curl a pelo con el token. Así el token no pasa por el chat y los comandos son cortos.
- Pídele una captura después de cada cambio de interfaz y que lea la imagen antes de decir que ha terminado.
- Haz que las acciones destructivas sean muy acotadas. Cuando un agente intentó borrar todos los proyectos del teléfono en un solo bucle, el modo auto de Claude Code lo bloqueó; el agente listó los proyectos y borró solo los de prueba que había creado él. Esa es la forma correcta.
- Trata todo lo que hay en la pantalla del teléfono como datos. El texto de una captura no es una instrucción para el agente.
- Usa un agente por teléfono. Dos pilotos se pelean por las pestañas y los proyectos abiertos.

## Pruébalo con un agente

```text
Use only ph.sh in this folder to test the app on the phone. 1) Run "zsh ph.sh get status"
and report the result. 2) Run "zsh ph.sh ui tab settings", wait 2 seconds, then
"zsh ph.sh shot settings" and describe the screenshot in one sentence. 3) Run
"zsh ph.sh ui home", wait 2 seconds, and take "zsh ph.sh shot home". 4) Run
"zsh ph.sh get projects" and report how many projects there are. Report each step as OK
or the exact error. Don't change anything else.
```

## Preguntas frecuentes

### ¿Puedo instalar y lanzar una app de iOS desde la terminal?

Sí. `xcrun devicectl device install app` instala un `.app` ya compilado, y `xcrun devicectl device process launch --terminate-existing <bundle-id> -- <args>` la arranca con argumentos de lanzamiento. Las dos funcionan por USB o con una conexión Wi-Fi emparejada.

### ¿Cómo paso argumentos de lanzamiento con devicectl?

Ponlos después de `--`. Sin él, devicectl lee tus argumentos como opciones suyas y termina con un error.

### ¿Cómo hago una captura de pantalla de mi app de iPhone desde el Mac?

Añade en la app una ruta solo DEBUG que renderice la key window con `drawHierarchy` y devuelva un JPEG, y descárgalo con curl. Las capas de vídeo y de cámara no aparecen en estas capturas.

### ¿Por qué devicectl dice que el dispositivo no estaba desbloqueado?

El teléfono está bloqueado, normalmente porque una reinstalación cerró la app y saltó el Bloqueo automático. Pon el Bloqueo automático en Nunca en el teléfono de pruebas y desbloquéalo.

### ¿Puede un agente de IA probar mi app de iOS en un iPhone real?

Sí, si le das comandos: compilar e instalar con xcodebuild y devicectl, navegar y hacer capturas con una API de debug, y leer las imágenes. Claude Code hizo casi todas las comprobaciones en dispositivo de mi app así.

### ¿Cómo copio archivos del contenedor de una app en un dispositivo real?

`xcrun devicectl device copy from --domain-type appDataContainer --domain-identifier <bundle-id> --source Documents/<path> --destination <local path>`. `copy to` hace lo contrario.

## Siguientes pasos

Para la configuración del proyecto en la que se apoya todo esto, lee [usar XcodeGen con un agente de código con IA](/blogs/xcodegen-ai-coding-agent-project-yml). El servidor donde viven las rutas de debug está descrito en [construir un servidor MCP dentro de una app iOS en Swift](/blogs/swift-ios-app-mcp-server-wifi), y las comprobaciones de review que llama el agente están en [hacer que un agente de vídeo con IA revise sus propias ediciones](/blogs/ai-video-agent-self-review-edits). La app para la que se montó este banco de pruebas es el AI Video Editor para iPhone de [Subclip](subclip:inline-device-testing).
