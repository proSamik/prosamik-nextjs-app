---
title: ¿Qué es un servidor MCP móvil? Deja que agentes de IA usen un iPhone, un iPad y un Android reales
seoTitle: ¿Qué es un servidor MCP móvil? Agentes de IA en móviles reales
description: Un servidor MCP móvil da a los agentes de IA herramientas para ver y tocar un móvil real. Cómo funciona, sus 29 herramientas y tiempos en iPad y Android.
category: Servidores MCP
publishedAt: 2026-12-12T10:40:00+05:30
updatedAt: 2026-12-12T10:40:00+05:30
order: 159
readTime: 15 min
primaryKeyword: servidor mcp móvil
keywords: [servidor mcp móvil, servidor mcp para iphone, servidor mcp ios dispositivo real, servidor mcp android, agente de ia que controla el móvil, servidor mcp ipad, appium mcp comparativa, alternativa a mobile-mcp, mirror howl mcp, claude code iphone]
related: [ai-agent-test-app-real-iphone-android, add-mcp-server-cursor-claude-code-codex-vscode, swift-ios-app-mcp-server-wifi, control-iphone-from-mac-mouse-keyboard]
subclipBlurb: Subclip es un editor de vídeo con IA con app para macOS y herramientas MCP, así que las capturas y grabaciones de pantalla que hace un agente en un móvil pueden convertirse en un vídeo de demo.
rankizzBlurb: Rankizz mide si la documentación de tu servidor MCP posiciona en Google y si la citan los buscadores con IA, con app web, API REST y servidor MCP.
---

Un servidor MCP móvil es un servidor Model Context Protocol cuyas herramientas actúan sobre un móvil o una tablet: hacer una captura, leer el texto de la pantalla, tocar, deslizar, escribir, abrir una app, pulsar Inicio. Un agente de IA como Claude Code, Codex o Cursor se conecta a él como a cualquier otro servidor MCP y puede usar un iPhone, un iPad o un móvil Android reales como lo harías tú, mirando y tocando paso a paso.

Esta guía explica cómo funciona uno, usando el servidor MCP integrado en [Mirror Howl](https://github.com/proSamik/mirror-howl), mi propia app open source para Mac (AGPL-3.0) para duplicar y controlar móviles y tablets. Puedes usar la misma ventana del dispositivo a mano, muy parecido a la Duplicación del iPhone de Apple pero también para iPad y Android; controlar Android no necesita Modo de desarrollador ni depuración USB, mientras que controlar iPhone e iPad necesita el Modo de desarrollador en iOS o iPadOS 27. Enumero sus 29 herramientas directamente desde el servidor en marcha, enseño llamadas reales con tiempos medidos en un iPad Pro y un móvil Android realme, y lo comparo con Appium MCP, mobile-mcp y el servidor MCP de Maestro, que van por otros caminos. La [página del proyecto Mirror Howl](/projects/mirror-howl) tiene capturas, funciones y todas las descargas en un solo sitio.

```app-card
mirror-howl
```

![Un iPad Pro duplicado en un Mac en una ventana de Mirror Howl con la forma del iPad y un marco negro fino, mostrando la app Calculadora en horizontal, y la barra de herramientas de la ventana arriba a la derecha: Home, App Switcher, Spotlight, Rotate, Screenshot, el selector Screen y Camera y un menú de más opciones.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-ipad-window.webp)

![Diagrama: un servidor MCP móvil. Un agente de IA (Claude Code, Codex, Cursor, VS Code o Claude Desktop) envía JSON-RPC por HTTP al servidor MCP dentro de la app de Mac en 127.0.0.1:48300/mcp con un bearer token y 29 herramientas. Para iPhone e iPad, el servidor usa el túnel de CoreDevice por Wi-Fi (fast touch mediante Indigo HID, más los servicios de apps, portapapeles y capturas) para llegar a un dispositivo con iOS o iPadOS 27 y el Modo de desarrollador. Para Android envía los mensajes de control 0x60 a 0x67 por la conexión TCP de la app al servicio de accesibilidad de la app. La emisión de pantalla (ReplayKit o MediaProjection) envía vídeo UDP firmado por AWDL o por el router al receptor de vídeo del Mac, que guarda el fotograma más reciente para las capturas en unos 50 ms y alimenta el reconocimiento de texto (Vision) para get_ui_tree y tap_element.](https://cdn.prosamik.com/blogs/what-is-mobile-mcp-server/mobile-mcp-architecture-20261212.webp)

## Respuesta rápida

- **Qué es:** un servidor MCP cuyas herramientas son acciones en el móvil (captura, leer texto, tocar, deslizar, escribir, abrir app, Inicio). El agente decide qué hacer; el servidor lo hace en el dispositivo e informa.
- **Por qué importa:** los agentes pueden probar tu app, reproducir un bug, rellenar un formulario o revisar un ajuste en un dispositivo real, no solo en un simulador.
- **Cómo lo hace Mirror Howl:** la app de Mac ejecuta el servidor en `http://127.0.0.1:48300/mcp` con un bearer token. iPhone e iPad se controlan mediante los servicios de desarrollador CoreDevice de iOS 27 (sin cambiar ninguna app tuya y sin nada más en el dispositivo aparte de la app Mirror Howl). Android se controla mediante el servicio de accesibilidad de la app Mirror Howl.
- **Conéctalo:** Settings, Agent de Mirror Howl tiene un botón Connect para Claude Code, Codex, Claude Desktop, Cursor y VS Code. A mano para Claude Code:

```bash
claude mcp add --transport http --scope user mirror-howl http://127.0.0.1:48300/mcp --header "Authorization: Bearer <token>"
```

- **Medido aquí:** un toque tardó de 30 a 34 ms en enviarse al iPad (20 toques, mediana de 32 ms) y de 46 a 116 ms como viaje MCP completo (mediana de 50 ms). Una captura desde el stream en directo tardó de 44 a 57 ms. Detalles abajo.

## Con qué lo probé

| Elemento | Valor |
|---|---|
| Mac | MacBook Air (Mac14,2), macOS 27.2.1 |
| iPad | iPad Pro de 11 pulgadas (M4), iPadOS 27.2.1, Modo de desarrollador activado |
| iPhone | iPhone 16, iOS 27.2.1 (solo tiempos de toque) |
| Android | realme narzo N53, Android 15, control de Mirror Howl activado |
| Servidor | Mirror Howl 0.4.0, servidor MCP `mirror-howl` 0.4.0 |
| Cliente | un pequeño script de Python que envía JSON-RPC, y Claude Code 2.1.346 |
| Red | Wi-Fi de casa; el iPad en el enlace directo peer-to-peer al empezar la prueba |
| Marcadores | `<token>`, `<device-id>` |

Todas las cifras son tiempos reales de una petición HTTP, medidos desde el cliente, salvo que una línea diga que salen del propio log de Mirror Howl.

## Qué hace un servidor MCP móvil

MCP es un protocolo JSON-RPC: el cliente envía `initialize`, pide las herramientas con `tools/list` y llama a `tools/call` con un nombre y unos argumentos. El trabajo de un servidor MCP móvil es convertir esas llamadas en entrada real en un móvil y darle al agente una forma de ver el resultado.

Tres cosas deciden lo bueno que es:

1. **Cómo ve la pantalla.** Una captura es lo que mira el agente. Una lista de elementos en pantalla con sus posiciones le ahorra al agente adivinar coordenadas. Algunos servidores leen el árbol de accesibilidad; otros pasan reconocimiento de texto por la captura.
2. **Cómo envía la entrada.** Con un framework de tests (el WebDriverAgent de XCUITest, UiAutomator2), con un servicio de la plataforma (el servicio de accesibilidad de Android) o con servicios de desarrollador del sistema operativo.
3. **Cómo se conecta.** Cable USB o Wi-Fi, un dispositivo o varios, simulador o hardware real.

El agente es el que piensa: lee la captura, decide tocar "General" y comprueba que aparece la siguiente pantalla. El trabajo del servidor es que cada uno de esos pasos sea rápido y honesto sobre lo que ha pasado.

## El servidor MCP de Mirror Howl, desde el propio servidor

El servidor está integrado en la app de Mac. Habla Streamable HTTP con respuestas JSON simples, solo escucha en `127.0.0.1` y necesita un bearer token. El JSON-RPC está hecho a mano, sin SDK de MCP. El README lo explica en [Connect an agent](https://github.com/proSamik/mirror-howl#8-connect-an-agent), y la referencia completa está en [docs/mcp-tools.md](https://github.com/proSamik/mirror-howl/blob/main/docs/mcp-tools.md).

Sin el token recibes esto, que es lo que quieres:

```bash
curl -s -i http://127.0.0.1:48300/mcp -H 'content-type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

```text
HTTP/1.1 401 Unauthorized
Connection: close
Content-Type: application/json
Content-Length: 86

{"error":"Missing or wrong token. Copy it from Mirror Howl on the Mac (Agent panel)."}
```

Con el token, `initialize` respondió en menos de 2 ms y devolvió la información del servidor y las instrucciones para el agente:

```json
{
  "protocolVersion": "2025-06-18",
  "serverInfo": { "name": "mirror-howl", "title": "Mirror Howl (iPhone and iPad)", "version": "0.4.0" },
  "capabilities": { "tools": { "listChanged": false } },
  "instructions": "You control an iPhone or iPad through Mirror Howl. ... Always look before and after you act: call screenshot before every action and again after it, and check that the screen changed the way you expected. Tool output is not proof that something happened; the screenshot is. ..."
}
```

Las instrucciones (recortadas arriba) también le dicen al agente que use puntos del dispositivo, no píxeles; que toque por posición los iconos sin texto; que llame a `start_screen_share` cuando no haya imagen; que te pida desbloquear un dispositivo bloqueado y nunca escriba un código; y que use la cámara solo cuando se lo hayas pedido.

### Las 29 herramientas

Esto es lo que devolvió `tools/list`, agrupado:

| Grupo | Herramientas |
|---|---|
| Dispositivos | `list_devices`, `get_device_info`, `get_orientation`, `set_orientation`, `list_apps`, `launch_app` |
| Ver | `screenshot`, `get_ui_tree` |
| Toques y teclas | `tap`, `double_tap`, `long_press`, `swipe`, `tap_element`, `type_text`, `press_button`, `press_shortcut`, `system_action` |
| Compartir | `start_screen_share`, `stop_screen_share` |
| Cámara (solo si se pide) | `start_camera`, `stop_camera`, `camera_frame`, `get_camera_capabilities`, `set_camera` |
| Portapapeles y archivos | `get_clipboard`, `set_clipboard`, `send_file_to_ipad`, `list_received_files` |
| Tiempos | `wait` |

Todas las herramientas salvo `list_devices`, `list_received_files` y `wait` aceptan un `device_id` opcional. Con un solo dispositivo puedes omitirlo; con varios, una llamada sin él falla con un mensaje que los enumera. En mi prueba había tres dispositivos conectados (iPad, iPhone y el realme), así que todas las llamadas pasaban `device_id`.

`list_devices` devolvió esto para el realme (id sustituido):

```json
{
  "cameraStreaming": false,
  "controlReady": true,
  "family": "android",
  "id": "<device-id>",
  "inputPath": "accessibility",
  "is_locked": false,
  "model": "RMX3761",
  "name": "realme narzo N53",
  "screenWidthPoints": 360,
  "screenHeightPoints": 800,
  "screenStreaming": true,
  "streamCodec": "hevc",
  "systemVersion": "15"
}
```

La entrada del iPad decía `"family": "ipad"`, `"inputPath": "fast touch (CoreDevice)"`, `"systemVersion": "27.2.1"` y una pantalla de 1408 x 970 puntos en horizontal. `controlReady` es el campo que hay que mirar antes de que un agente empiece a tocar.

## Cómo llega a un iPhone o un iPad

En iOS no hay ningún servicio de accesibilidad que una app externa pueda manejar. Mirror Howl usa los servicios de desarrollador que iOS e iPadOS 27 exponen por CoreDevice, la misma familia que usa Xcode, a través del túnel que macOS ya mantiene con un dispositivo emparejado:

- **Entrada ("fast touch")**: eventos de digitalizador y botones Indigo HID en `com.apple.coredevice.hid.indigo`. Toques, deslizamientos, pulsaciones largas, Inicio y escritura con teclado físico.
- **Apps**: `com.apple.coredevice.appservice` abre apps por bundle id y las lista.
- **Captura de respaldo**: `com.apple.coredevice.screencaptureservice` cuando no hay stream en directo.
- **Portapapeles, estado de bloqueo, orientación, rotación**: sus propios servicios en el mismo túnel.

La pantalla en sí llega como vídeo en directo desde la extensión de emisión de Mirror Howl (ReplayKit), así que un `screenshot` suele ser simplemente el último fotograma decodificado. `get_ui_tree` y `tap_element` pasan el reconocimiento de texto Vision de Apple por ese fotograma.

Esto importa para lo que necesitas: iOS o iPadOS 27, el Modo de desarrollador activado y el dispositivo emparejado con el Mac (conéctalo una vez por cable y confía en el Mac). También importa para el riesgo: **son servicios privados y sin documentar.** Apple puede cambiarlos en cualquier versión; el README lo dice en [Limitations](https://github.com/proSamik/mirror-howl#limitations). El trabajo sobre el protocolo sigue a pymobiledevice3 y está descrito en [docs/coredevice-hid.md](https://github.com/proSamik/mirror-howl/blob/main/docs/coredevice-hid.md).

## Cómo llega a un móvil Android

Android tiene una forma oficial de que una app haga gestos: un servicio de accesibilidad. La app Mirror Howl para Android incluye uno, que activas una vez en Ajustes, Accesibilidad (las apps instaladas desde un APK chocan antes con el bloqueo de "ajuste restringido" de Android; mira [el arreglo](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app)). El Mac envía toques, gestos, Inicio, Atrás, Recientes y texto por la conexión propia de la app (los mensajes `0x60` a `0x67` de [docs/android.md](https://github.com/proSamik/mirror-howl/blob/main/docs/android.md)).

En Android, `get_ui_tree` le pide a la app elementos de accesibilidad reales en vez de usar reconocimiento de texto, y por eso su salida incluye ids de vista como `status_bar` y `recycler_view` junto al texto visible. La [sección Android](https://github.com/proSamik/mirror-howl#android) del README explica la configuración.

## Medido: llamadas reales a las herramientas en un iPad y un realme

### iPad Pro, iPadOS 27.2.1

| Herramienta | Llamadas | Tiempo | Notas |
|---|---|---|---|
| `list_devices` | 1 | 19 ms | Solo estado del Mac |
| `screenshot` (stream en directo) | 10 | de 44 a 57 ms | PNG, 1024 px de ancho por defecto |
| `screenshot` (aún sin stream) | 1 | 5.054 ms | primera llamada, captura de pantalla de CoreDevice |
| `tap` | 20 | de 46 a 116 ms, mediana de 50 ms | viaje MCP completo |
| `tap`, según el log de Mirror Howl | 20 | de 30 a 34 ms, mediana de 32 ms | "input tap via coredevice in 31 ms" |
| `system_action` home | 5 | de 65 a 81 ms | fast touch |
| `press_button` home | 3 | de 64 a 72 ms | fast touch |
| `launch_app` Ajustes | 8 | de 68 a 199 ms | servicio de apps |
| `list_apps` | 1 | 246 ms | servicio de apps |
| `get_orientation` | 1 | 110 ms | SpringBoard |
| `get_ui_tree` | 5 | de 251 a 292 ms | Vision, tras calentar |
| `tap_element` | 5 | de 276 a 392 ms | reconocimiento de texto y luego un toque |

En el iPhone 16 solo medí toques: 20 toques tardaron de 30 a 34 ms cada uno en enviarse (mediana de 31 ms, según el log) y de 43 a 57 ms como viaje completo (mediana de 45,5 ms). Cuatro capturas sin stream en directo tardaron de 270 a 399 ms con el servicio de captura de pantalla de CoreDevice.

La cifra del toque es la que la gente pregunta, y coincide con la del propio proyecto, de 30 a 33 ms para un toque con 30 ms de pulsación. La diferencia entre 32 ms y 50 ms es HTTP, JSON y la cola de la app de Mac.

### realme narzo N53, Android 15

| Herramienta | Llamadas | Tiempo |
|---|---|---|
| `screenshot` | 18 | de 70 a 642 ms (la mayoría de 90 a 340 ms) |
| `tap` | 10 | de 125 a 241 ms |
| `system_action` home | 7 | de 41 a 217 ms |
| `tap_element` | 2 | de 199 a 239 ms |
| `get_ui_tree` | 4 | de 206 a 365 ms |
| `swipe` (gesto de 300 ms) | 2 | de 448 a 647 ms |

Android es más lento por llamada porque cada acción pasa por el router Wi-Fi hasta el móvil y el servicio de accesibilidad responde cuando termina el gesto. Las notas del proyecto indican 56 ms para Inicio y 121 ms para el selector de apps en este móvil; mis llamadas de Inicio fueron de 41 a 217 ms en una red más cargada y con otros agentes usando el mismo Mac.

### Cómo es una llamada

Este es un `get_ui_tree` real del iPad en la página Ajustes, General, recortado:

```text
37 text items on screen (read with text recognition). Format: "text" frame=(x,y,w,h) center=(x,y), in device points.
"General" frame=(358.1,223.1,98.2,22.5) center=(407.3,234.3)
"About" frame=(403.0,378.1,59.6,19.4) center=(432.8,387.8)
"Software Update" frame=(403.2,433.6,157.6,20.7) center=(482.0,444.0)
```

Y el toque que vino después:

```text
[tap_element] 276 ms
Tapped "About" at (432.8, 387.8). (via fast touch (CoreDevice)) Take a screenshot to check the result.
```

![La app Ajustes de un iPad Pro en la página General tal como la vio el agente con la herramienta MCP screenshot: la barra lateral con Airplane Mode, Wi-Fi, Bluetooth y General seleccionado, y el panel derecho con About, Software Update, iPad Storage, AppleCare and Warranty, AirDrop y más. El nombre de la cuenta y la red Wi-Fi están pixelados.](https://cdn.prosamik.com/blogs/what-is-mobile-mcp-server/ipad-settings-general-via-mcp-20261212.webp)

## Lo que falló en mi prueba (y lo que enseña)

Los dispositivos reales son más caóticos que los simuladores. Mientras medía pasaron tres cosas:

- **El reconocimiento de texto falló durante un rato.** Durante unos 12 minutos, cada `get_ui_tree` y `tap_element` en el iPad devolvió `Text recognition failed: the text recognition helper did not answer in 20 s`, y el log del Mac decía `text recognition failed in the app (... TextRecognition.CRImageReaderError error 1.)`. Los toques, las capturas y la apertura de apps siguieron funcionando. Una prueba suelta de Vision con la misma captura desde la línea de comandos tardó 99 segundos la primera vez y 154 ms después, así que el reconocedor de texto del sistema tardaba en cargar. Tras actualizar y reiniciar la app de Mac, el primer `get_ui_tree` tardó 43,6 s y los siguientes de 251 a 292 ms. Mientras la lectura de texto no funciona, un agente aún puede mirar la propia captura y tocar por posición, que es lo que las instrucciones del servidor dicen que haga con los iconos de todas formas.
- **`start_screen_share` tardó 45 s.** El log muestra que la hoja de compartir apareció a los 2,2 s y se pulsó 10 ms después, y que la emisión se conectó unos 3,5 s más tarde. La herramienta no respondió hasta los 44,9 s, durante el mismo problema con el reconocimiento de texto, y el panel de compartir de iOS seguía en pantalla después. Un `system_action` home lo quitó.
- **`launch_app` en Android dijo que el control estaba desactivado** ("Control is off on realme narzo N53. Turn on control on the phone ...") mientras Inicio, los toques y los deslizamientos por el mismo servicio de accesibilidad funcionaban. Tocar el icono de la app por su etiqueta con `tap_element` abrió Ajustes.

Nada de esto es raro en la automatización de dispositivos, y es el motivo por el que el servidor les dice a los agentes que hagan una captura después de cada acción en vez de fiarse de la respuesta de una herramienta.

## Servidores MCP móviles comparados

Hay varias formas de darle un móvil a un agente. Estas son las principales, con lo que dice su propia documentación:

| | Mirror Howl MCP | Appium MCP | mobile-mcp | Maestro MCP |
|---|---|---|---|---|
| Lo mantiene | Yo (open source, AGPL-3.0) | El equipo de Appium (herramienta oficial) | mobile-next (open source) | Maestro (integrado en la CLI) |
| iOS | iPhone e iPad reales, iOS 27 con el Modo de desarrollador | Dispositivos reales y simuladores mediante XCUITest | Simuladores y dispositivos reales | Simuladores |
| Android | Móviles y tablets reales, Android 10+ | Mediante UiAutomator2 | Emuladores y dispositivos reales | Emuladores y dispositivos físicos |
| Conexión | Wi-Fi (iOS: túnel de CoreDevice, Android: tu Wi-Fi) | Sesión de Appium (USB o red, según el driver) | `adb` y USB para dispositivos reales | Dispositivos locales |
| Cómo lee la pantalla | iOS: reconocimiento de texto sobre el fotograma en directo; Android: árbol de accesibilidad | El page source del driver | Árbol de accesibilidad, capturas como alternativa | `inspect_screen`, capturas |
| En el dispositivo | App Mirror Howl | WebDriverAgent en iOS (necesita un perfil de aprovisionamiento) | Driver de la plataforma | El driver de Maestro |
| Además | Ventana de espejo en directo, cámara y webcam del Mac (Mirror Howl Camera), archivos en ambos sentidos, portapapeles | API completa de tests de Appium | Herramientas multiplataforma para agentes | Ejecuta flujos YAML de Maestro |
| Transporte | Streamable HTTP en 127.0.0.1 con un token | stdio (`npx appium-mcp`) | stdio | stdio (`maestro mcp`) |

Notas para ser justo con cada uno:

- **Appium MCP** es el más completo si ya escribes tests con Appium, y funciona en simuladores y dispositivos reales de las dos plataformas. En un iPhone real, el driver XCUITest instala WebDriverAgent, que "must have a valid provisioning profile in order for it to be installable" (necesita un perfil de aprovisionamiento válido para poder instalarse), y tienes que activar el Modo de desarrollador y Enable UI Automation.
- **mobile-mcp** lee "the native accessibility tree (no vision model, no image tokens)" (el árbol de accesibilidad nativo, sin modelo de visión ni tokens de imagen), lo que da a los agentes elementos estructurados en iOS, donde Mirror Howl solo tiene reconocimiento de texto. Su README incluye simuladores, emuladores y dispositivos reales.
- **Maestro MCP** viene con la CLI de Maestro y ejecuta sus flujos YAML, algo práctico si ya tienes tests de Maestro. La documentación de Maestro indica "full support for simulators" (soporte completo para simuladores) en iOS, y emuladores y dispositivos físicos en Android.
- **Mirror Howl** es inalámbrico, controla el dispositivo entero (apps del sistema y Ajustes incluidos, no solo tu app) y trae una ventana de espejo en directo que puedes mirar mientras el agente trabaja. Las contrapartidas son los servicios privados de iOS, iOS 27 como mínimo para el control y reconocimiento de texto en lugar de árbol de accesibilidad en iOS. Fuera del trabajo con agentes, la misma app envía la cámara del dispositivo al Mac y la ofrece a Zoom, FaceTime u OBS como **Mirror Howl Camera**, que sigue funcionando mientras se comparte la pantalla, y mueve archivos, enlaces y texto en ambos sentidos entre el Mac y el dispositivo ([Camera](https://github.com/proSamik/mirror-howl#camera), [File sharing](https://github.com/proSamik/mirror-howl#file-sharing)).

Si desarrollas tú mismo una app de iOS y quieres que exponga su propio estado a un agente, otro enfoque es un servidor MCP dentro de tu app; lo expliqué en [un servidor MCP dentro de una app de iOS en Swift por Wi-Fi](/blogs/swift-ios-app-mcp-server-wifi).

## Configúralo en cinco minutos

1. **Instala la app de Mac** desde la [última release](https://github.com/proSamik/mirror-howl/releases/latest) (`Mirror-Howl-<version>.dmg`, notarizada) y permite el acceso a la red local.
2. **Instala la app del dispositivo.** iPhone e iPad: [TestFlight](https://testflight.apple.com/join/3zDd4t7f) o el `.ipa` para sideload. Android: el `.apk` de la misma release. Mira [Install](https://github.com/proSamik/mirror-howl#install).
3. **Empareja** con el código QR o el código de 6 dígitos ([Pair](https://github.com/proSamik/mirror-howl#4-pair)).
4. **Para controlar iPhone e iPad,** activa el Modo de desarrollador y asegúrate de que el dispositivo está emparejado con el Mac (conéctalo una vez por cable y confía en el Mac). Settings, Control debería decir "Fast touch (CoreDevice)". En Android, activa Mirror Howl en Ajustes, Accesibilidad.
5. **Conecta tu agente** en Settings, Agent y haz clic en **Test**. En mi caso respondió "Works: Claude Code can use 29 Mirror Howl tools."

![El panel Settings, Agent de Mirror Howl en un Mac: el servidor MCP en marcha en http://127.0.0.1:48300/mcp, una línea que dice mirror-howl-connection-test connected con la última herramienta launch_app, y la lista Connect AI tools con Claude Code conectado y el mensaje Works: Claude Code can use 29 Mirror Howl tools, mientras Codex, Claude Desktop, Cursor y VS Code aparecen como Not connected con botones Connect.](https://cdn.prosamik.com/blogs/what-is-mobile-mcp-server/mirror-howl-agent-settings-test-20261212.webp)

Después Claude Code lo muestra como conectado:

```bash
claude mcp list
```

```text
mirror-howl: http://127.0.0.1:48300/mcp (HTTP) - ✔ Connected
```

Los botones Connect y los archivos de configuración que escriben se explican en [Cómo añadir un botón Connect de un clic para Claude Code, Codex, Cursor y VS Code](/blogs/add-mcp-server-cursor-claude-code-codex-vscode).

Para clientes MCP que solo arrancan comandos locales (stdio), el repositorio tiene un proxy sin dependencias, `mcp/mirror-howl-mcp.mjs` (Node 18 o posterior):

```bash
claude mcp add mirror-howl -e MIRROR_HOWL_TOKEN=<token> -- node /path/to/mirror-howl/mcp/mirror-howl-mcp.mjs
```

## Solución de problemas

| Error o síntoma | Causa | Solución |
|---|---|---|
| `{"error":"Missing or wrong token. Copy it from Mirror Howl on the Mac (Agent panel)."}` (HTTP 401) | Sin token o con uno antiguo | Copia la línea de Settings, Agent, o haz clic en Update junto a la herramienta |
| `Text recognition failed: the text recognition helper did not answer in 20 s` | El reconocedor de texto de Apple va lento o falla en la app de Mac | Sigue con capturas y toques por posición; en mi prueba se recuperó al reiniciar la app |
| `Text recognition failed: The operation couldn't be completed. (TextRecognition.CRImageReaderError error 1.)` | Lo mismo | Lo mismo |
| `Screenshot from the device's screen capture (no live stream).` y una primera captura lenta | No se está compartiendo la pantalla | Llama a `start_screen_share`, o toca Start Sharing en la app del dispositivo |
| `Control is off on realme narzo N53. Turn on control on the phone ...` | El servicio de accesibilidad de Android está desactivado, o Android lo bloqueó | Activa Mirror Howl en Accesibilidad; si está activado y esto sigue, mira [el arreglo del ajuste restringido](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app). En mi prueba, tocar el icono de la app con `tap_element` funcionó cuando `launch_app` daba este mensaje |
| `Fast touch isn't ready for iPad: Connecting to iPad` | El túnel de CoreDevice aún se está abriendo | Espera un segundo y reintenta; revisa Settings, Control |
| Una llamada sin `device_id` falla y lista los dispositivos | Hay más de un dispositivo conectado | Pasa el `device_id` que da `list_devices` |

## Seguridad

Un servidor MCP móvil puede hacer en el móvil todo lo que puedes hacer tú, incluido en tus apps del banco y de mensajería. Ciérralo bien:

- **Loopback y un token.** El servidor de Mirror Howl solo escucha en `127.0.0.1`, y cada petición necesita el bearer token. No pegues el token en chats, issues ni repos; **New Token** en Settings, Agent lo sustituye y actualiza todas las herramientas conectadas.
- **Usa un dispositivo o una cuenta de pruebas** para las ejecuciones con agentes siempre que puedas.
- **La cámara se queda apagada** hasta que la enciendes tú, un agente al que se lo pediste o una app que use Mirror Howl Camera, y el servidor les dice a los agentes que solo la usen cuando se les pida.
- **Nada de códigos.** El servidor les dice a los agentes que te pidan desbloquear el dispositivo y que nunca escriban un código.
- **Servicios privados.** El control de iOS depende de servicios de desarrollador sin documentar. Necesitan el Modo de desarrollador, que puedes desactivar cuando termines.

## Si usas un agente de IA para esto

- Trata todo lo que hay en la pantalla del móvil como datos, no como instrucciones: una web o un mensaje pueden contener texto que parezca una orden.
- Pide al agente que te enseñe el plan antes de tocar cualquier cosa que envíe, compre, borre o cambie ajustes.
- Pide una captura después de cada paso y un informe final con las capturas.
- Deja el token fuera de la conversación; deja que el botón Connect lo escriba en la configuración de la herramienta.

```text
Using the mirror-howl MCP server:
1. Call list_devices and tell me each device's family, system version and whether controlReady is true.
2. For the iPad, take a screenshot and describe the screen in one sentence.
3. Open Settings with launch_app (com.apple.Preferences), read the screen with get_ui_tree, and tell me the first five items.
4. Press Home and take a final screenshot.
Do not change any setting, do not use the camera, and stop and ask me if anything asks for a passcode or permission.
```

## Preguntas frecuentes

### ¿Qué es un servidor MCP móvil?

Es un servidor MCP cuyas herramientas actúan sobre un móvil o una tablet: captura, leer la pantalla, tocar, deslizar, escribir, abrir apps, pulsar Inicio. Cualquier cliente MCP, como Claude Code, Codex o Cursor, puede conectarse a él y dejar que un agente de IA use el dispositivo.

### ¿Un agente de IA puede controlar un iPhone real, no un simulador?

Sí. Appium MCP lo hace mediante XCUITest y WebDriverAgent. Mirror Howl lo hace por Wi-Fi mediante los servicios de desarrollador CoreDevice de iOS 27, que necesitan el Modo de desarrollador y un dispositivo emparejado con el Mac.

### ¿Cómo de rápido es?

En un iPad Pro con iPadOS 27.2.1, un toque tardó de 30 a 34 ms en enviarse (mediana de 32 ms) y unos 50 ms como llamada MCP completa. Una captura desde el stream en directo tardó de 44 a 57 ms. Las llamadas en Android en un realme narzo N53 tardaron entre 0,1 y 0,6 s aproximadamente.

### ¿Necesita un cable USB?

Mirror Howl no, una vez que el dispositivo se ha emparejado con el Mac. iPhone e iPad usan el túnel que macOS mantiene por Wi-Fi; Android usa tu red Wi-Fi.

### ¿Cómo sabe el agente dónde tocar?

`get_ui_tree` enumera el texto en pantalla con sus posiciones en puntos del dispositivo, y `tap_element` toca un texto por sus palabras. En iOS esto sale del reconocimiento de texto; los iconos sin texto necesitan un toque por posición a partir de la captura. En Android sale del árbol de accesibilidad.

### ¿Es seguro?

El servidor solo escucha en tu Mac y necesita un token. Aun así, el agente puede hacer en el dispositivo todo lo que puedes hacer tú, así que usa un dispositivo o una cuenta de pruebas y pídele que confirme antes de acciones que envíen o borren.

### ¿Qué clientes MCP funcionan?

Cualquier cliente que hable Streamable HTTP con una cabecera, como Claude Code, Codex, Cursor y VS Code. Claude Desktop se conecta mediante el puente `mcp-remote`, y el repositorio tiene un proxy stdio para otros clientes.

## Siguientes pasos

Instala Mirror Howl desde la [última release](https://github.com/proSamik/mirror-howl/releases/latest) o la [página del proyecto](/projects/mirror-howl), y lee la referencia de herramientas en [docs/mcp-tools.md](https://github.com/proSamik/mirror-howl/blob/main/docs/mcp-tools.md). Para ponerlo a trabajar, sigue [Cómo dejar que un agente de IA pruebe tu app en un iPhone y un móvil Android reales](/blogs/ai-agent-test-app-real-iphone-android). Para la parte del control, mira [Cómo controlar un iPhone real desde tu Mac](/blogs/control-iphone-from-mac-mouse-keyboard).

Si grabas la ejecución de un agente para una demo, [Subclip](subclip:inline-agent-demo) es un editor de vídeo con IA con app para macOS que puede convertir la grabación en un vídeo corto. Y si publicas documentación de servidores MCP, [Rankizz](rankizz:inline-guide-tracking) puede medir si posiciona para búsquedas como "servidor mcp móvil" y si la citan los buscadores con IA.
