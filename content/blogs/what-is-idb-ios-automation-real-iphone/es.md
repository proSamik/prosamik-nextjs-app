---
title: ¿Qué es idb? La herramienta de automatización de iOS de Meta, probada en un iPhone real
seoTitle: ¿Qué es idb? La herramienta de automatización iOS de Facebook
description: idb (iOS Development Bridge) es la CLI open source de Meta para automatizar simuladores y dispositivos iOS. Qué hace y qué pasó en un iPhone y un iPad reales.
category: Herramientas para desarrolladores
publishedAt: 2026-12-12T13:30:00+05:30
updatedAt: 2026-12-12T13:30:00+05:30
order: 176
readTime: 16 min
primaryKeyword: idb ios
keywords: [idb ios, facebook idb, fb-idb, idb_companion, ios development bridge, idb en dispositivo real, idb ui tap, idb vs devicectl, idb vs appium, idb wifi iphone, instalar idb con homebrew, meta idb]
related: [what-is-mobile-mcp-server, ai-agent-test-app-real-iphone-android, control-iphone-from-mac-mouse-keyboard, test-iphone-app-from-mac-debug-api-devicectl]
subclipBlurb: Subclip es un editor de vídeo con IA con app para macOS, así que el mp4 que grabas con idb video o con un espejo del dispositivo se puede convertir en un informe de pruebas o una demo corta.
rankizzBlurb: Rankizz mide si tus guías de herramientas para iOS posicionan en Google y si las citan los buscadores con IA, con app web, API REST y servidor MCP.
---

idb, abreviatura de iOS Development Bridge, es una herramienta de línea de comandos open source de Meta (Facebook) para automatizar simuladores y dispositivos iOS desde un Mac. Tiene dos partes: `idb_companion`, un servidor gRPC en Swift que se ejecuta en el Mac y habla con los frameworks privados de Apple, e `idb`, un cliente en Python (`pip install fb-idb`) que puede ejecutarse en el mismo Mac o en otra máquina. Con ella puedes instalar y abrir apps, hacer capturas, grabar vídeo, ver logs en directo, subir y bajar archivos, leer el árbol de accesibilidad y enviar toques, deslizamientos y texto, casi todo con un mismo conjunto coherente de comandos.

La instalé en un Mac con Xcode 27.2 y la apunté a un iPhone 16 y un iPad Pro reales con iOS y iPadOS 27.2.1, los dos emparejados y con el Modo de desarrollador. Resumiendo: idb está muy vivo (una release hace dos semanas, commits ayer), y en un simulador de iOS 27.2 funcionó todo lo que probé. Mis dispositivos reales estaban conectados al Mac solo por Wi-Fi, e idb no los veía en absoluto: `idb list-targets` dijo `No available targets`. Abajo tienes la transcripción completa, el motivo y una comparación de idb con `devicectl` de Apple, XCUITest y Appium, y [Mirror Howl](https://github.com/proSamik/mirror-howl) ([página del proyecto](/projects/mirror-howl)), mi propia app open source para Mac (AGPL-3.0) que controla iPhone, iPad y móviles Android reales por Wi-Fi. Dejaré claro cuándo cada uno es la mejor opción, incluido dónde idb gana a mi app.

```app-card
mirror-howl
```

![Un iPad Pro duplicado en un Mac en una ventana de Mirror Howl con la forma del iPad y un marco negro fino, mostrando la app Calculadora en horizontal, y la barra de herramientas de la ventana arriba a la derecha: Home, App Switcher, Spotlight, Rotate, Screenshot, el selector Screen y Camera y un menú de más opciones.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-ipad-window.webp)

## Respuesta rápida

- **Qué es:** una CLI y un cliente en Python (`fb-idb`) más un servidor en el Mac (`idb_companion`) para automatizar simuladores y dispositivos iOS. Con licencia MIT, hecha en Facebook y ahora bajo la organización `meta` en GitHub.
- **Instalación:** `brew tap meta/fb`, `brew trust meta/fb`, `brew install meta/fb/idb` (las instrucciones actuales del README), o `idb-companion` desde Homebrew más `pip install fb-idb`.
- **Simuladores:** su punto fuerte. Capturas, vídeo, logs, el árbol de accesibilidad, toques por etiqueta, toques por coordenadas y escritura funcionaron en un simulador de iOS 27.2, a unos 0,25 a 0,4 s por comando.
- **Dispositivos reales:** compatibles con los dispositivos que el Mac ve a través de MobileDevice (usbmux), y la última release añade toques mediante CoreDevice. Según la propia documentación de idb, la lectura de accesibilidad es solo para simuladores. Mi iPhone y mi iPad, conectados solo por Wi-Fi, no aparecieron en absoluto.
- **¿Se mantiene?** Sí. La v1.8.0 salió el 30 de noviembre de 2026 y el repositorio tenía commits del 11 de diciembre de 2026.
- **Elígela cuando** ejecutes tests en simuladores a escala, quieras una API gRPC programable o necesites logs, archivos y vídeo en una sola herramienta. Para un móvil por Wi-Fi sin cable, devicectl o Mirror Howl llegaron a mis dispositivos e idb no.

## Con qué lo probé

| Elemento | Valor |
|---|---|
| Mac | MacBook Air, macOS 27.2.1, Xcode 27.2 |
| iPhone | iPhone 16, iOS 27.2.1, Modo de desarrollador activado, emparejado, conectado solo por Wi-Fi |
| iPad | iPad Pro de 11 pulgadas (M4), iPadOS 27.2.1, Modo de desarrollador activado, emparejado, conectado solo por Wi-Fi |
| Simulador | Un simulador nuevo de iPhone 17 con iOS 27.2, creado para la prueba y borrado después |
| idb (Homebrew) | `idb-companion` 1.7.8 del tap `facebook/fb`, cliente `fb-idb` 1.7.7 de PyPI en un venv |
| idb (última) | `idb_companion` y `fb-idb` 1.8.0 de la release de GitHub, ejecutados desde una carpeta temporal |
| Marcadores | `<udid>` para los ids de dispositivos y simuladores |

Dos notas sobre las cifras. Cada tiempo de abajo es un comando `idb` de principio a fin, así que incluye arrancar Python, un coste fijo de unos cientos de milisegundos por llamada; un script de Python de larga duración que use la librería cliente sería más rápido. Y durante los primeros minutos de la prueba con el simulador el Mac estaba muy ocupado con otras tareas (load average por encima de 500), lo que explica algunas primeras llamadas largas y dos timeouts. Los he marcado.

## Cómo funciona idb

idb divide el trabajo en dos, y esa división es la clave de su diseño.

![Diagrama: cómo funciona idb y a qué llegó en mi prueba con idb 1.7.8 y 1.8.0 en Xcode 27.2. La CLI de idb, escrita en Python e instalada con pip install fb-idb, se ejecuta en macOS, Linux u otro sistema y habla gRPC por TCP o un socket Unix con idb_companion, un servidor gRPC en Swift en el Mac con un companion por objetivo, instalado desde el tap de Homebrew meta/fb o facebook/fb. El companion maneja el simulador de iOS a través de CoreSimulator, donde list-apps, launch, screenshot, el árbol de accesibilidad, el toque por etiqueta, la escritura, video y log funcionaron en mi prueba. Llega a iPhone y iPad reales a través de MobileDevice y usbmux, esperando dispositivos ahí; con mis dispositivos solo por Wi-Fi, usbmuxd listó 0 dispositivos e idb list-targets dijo No available targets. Por separado, devicectl de Apple y Mirror Howl llegan a los mismos dispositivos por el túnel de CoreDevice sobre Wi-Fi, donde mi iPhone 16 y mi iPad Pro estaban conectados con el Modo de desarrollador activado. idb 1.8.0 añade toques en dispositivos mediante CoreDevice HID, pero solo para un dispositivo que su lista de dispositivos pueda ver. La lectura de accesibilidad es solo para simuladores según la documentación de idb, y en dispositivos funciona un subconjunto de la entrada HID.](https://cdn.prosamik.com/blogs/what-is-idb-ios-automation-real-iphone/idb-architecture-20261212.webp)

El origen del diagrama es un archivo de Excalidraw real: [idb-architecture.excalidraw](https://cdn.prosamik.com/blogs/what-is-idb-ios-automation-real-iphone/idb-architecture-20261212.excalidraw). Ábrelo en excalidraw.com para editarlo.

### El companion: un servidor gRPC en Swift en el Mac

`idb_companion` se ejecuta en macOS junto a los simuladores y dispositivos. La documentación de arquitectura de idb lo describe como un servidor gRPC escrito en Swift (sobre grpc-swift y SwiftNIO) que sirve un *único* objetivo por proceso. Enlaza dos frameworks del mismo repositorio, `FBSimulatorControl` y `FBDeviceControl`, que envuelven frameworks privados de Apple: CoreSimulator para los simuladores y MobileDevice para los dispositivos. Así es como idb expone cosas que Xcode sabe hacer pero no ofrece en la línea de comandos, lo que el README llama "exposing missing functionality" (exponer la funcionalidad que falta).

Las operaciones destructivas (crear, borrar el contenido o eliminar un simulador, el modo de recuperación de un dispositivo) son flags del propio companion y a propósito no forman parte de la API gRPC, para que un cliente remoto no pueda borrar tus simuladores.

### El cliente: Python, en cualquier sitio

La CLI `idb` es un envoltorio fino en Python alrededor del cliente gRPC. En un Mac arranca y para los companions por ti. En Linux u otro sistema la apuntas a un companion con `idb connect <host> <port>` o `IDB_COMPANION=host:port`. Esa es la idea de "laboratorio de dispositivos" del README: un Mac aloja simuladores y dispositivos, y los ejecutores de tests de cualquier sitio los manejan. También puedes importar la librería cliente en tu propio código Python.

### Simuladores y dispositivos son mundos distintos

La documentación de idb es franca con esto. Un simulador es un conjunto de procesos de macOS, así que idb puede hacer mucho directamente: leer el árbol de accesibilidad desde dentro del simulador, inyectar eventos HID, grabar la pantalla. Un dispositivo real solo permite lo que permiten los propios servicios host-dispositivo de Apple, a los que se llega a través de `lockdown`. Así que el mismo comando puede implementarse de forma totalmente distinta, o no existir, según el objetivo. La documentación lo dice claro: "Accessibility operations are currently supported on iOS Simulators only. HID operations work on Simulators, and a subset works on Devices." (las operaciones de accesibilidad solo funcionan por ahora en simuladores de iOS; las operaciones HID funcionan en simuladores, y un subconjunto en dispositivos).

### Qué hay de nuevo a finales de 2026

Al leer el repositorio me llamaron la atención tres cambios:

- **Ya es casi todo Swift.** La página de arquitectura dice que el companion y los frameworks se pasaron de Objective-C++ a Swift, y solo queda una pequeña librería en Objective-C para capturar excepciones de las APIs privadas de Apple.
- **Toques en dispositivos reales mediante CoreDevice.** Una nueva librería `FBDeviceHID` (primer commit el 18 de noviembre de 2026, incluida en la release v1.8.0) envía toques, deslizamientos, pellizcos, los botones de inicio y volumen y teclas de un teclado USB a un dispositivo físico a través de CoreDevice, la misma familia de servicios de desarrollador que usan Xcode y `devicectl`. Su README enumera límites estrictos: una receta de 256 eventos como máximo, pulsaciones de menos de cinco segundos, texto en inglés de EE. UU. por defecto y nada de botón de bloqueo, Siri ni botón de Acción.
- **Una guía para agentes de IA.** `idb help agent` imprime consejos para agentes de programación: usar `idb ui describe-all --json` antes que capturas, tocar por id de accesibilidad o etiqueta en lugar de coordenadas, registrar la intención con `--reason` e identificarse con una variable de entorno `AI_AGENT`. idb no tiene servidor MCP, pero está claro que se está adaptando a agentes que ejecutan comandos de shell.

## ¿idb sigue manteniéndose?

Sí, y de forma activa. Esto es lo que mostraba GitHub el 12 de diciembre de 2026:

| Comprobación | Resultado |
|---|---|
| Repositorio | `github.com/meta/idb` (las URLs antiguas de `facebook/idb` redirigen), licencia MIT, unas 5.450 estrellas, sin archivar |
| Última release | v1.8.0 el 30 de noviembre de 2026; de la v1.7.2 a la v1.7.8 salieron entre el 14 de octubre y el 1 de noviembre de 2026 |
| Últimos commits | 11 de diciembre de 2026 (distribuciones de teclado del dispositivo y toques en todas las orientaciones) |
| Tap de Homebrew | Seguía en la 1.7.8 cuando lo instalé; la fórmula necesita macOS 15 (Sequoia) y Xcode 26.0 o posterior |
| `fb-idb` en PyPI | La más reciente en PyPI era la 1.7.7; el wheel de la 1.8.0 está adjunto a la release de GitHub |

Así que las versiones van un poco desacompasadas: Homebrew tenía la 1.7.8, PyPI la 1.7.7 y GitHub la 1.8.0. Probé tanto con la pareja de Homebrew como con la release 1.8.0.

Una nota sobre la instalación: el Homebrew actual se niega a cargar fórmulas de un tap en el que no has confiado. El primer `brew install idb-companion` se paró con:

```text
Error: Refusing to load formula facebook/fb/idb-companion from untrusted tap facebook/fb.
Run `brew trust --formula facebook/fb/idb-companion` or `brew trust facebook/fb` to trust it.
```

Bastó con confiar en esa fórmula, y la instalación tardó 14 segundos:

```bash
brew tap facebook/fb
brew trust --formula facebook/fb/idb-companion
brew install idb-companion
python3 -m venv .venv && .venv/bin/pip install fb-idb
```

La forma actual del README es `brew tap meta/fb`, `brew trust meta/fb`, `brew install meta/fb/idb`, que instala el companion y el cliente juntos.

## Prueba real 1: el iPhone y el iPad (solo Wi-Fi)

Primero, lo que veía el propio macOS. `devicectl` listó los dos dispositivos como conectados, emparejados, con el Modo de desarrollador activado y con `localNetwork` como transporte: sin cable.

Después idb, con el companion de Homebrew y el cliente de PyPI:

```bash
idb list-targets
```

```text
No available targets
```

Tardó 6,8 s. El listado del propio companion explica la espera y el resultado (la 1.7.8 y la 1.8.0 imprimieron lo mismo):

```bash
idb_companion --list 1
```

```text
Providing targets across Simulator and Device sets.
Loaded All Private Frameworks [CoreSimulator]
MobileDevice: Loading from /System/Library/PrivateFrameworks/MobileDevice.framework
MobileDevice: Successfully loaded
No devices appeared within 5.0s of creating the device set
Reported 0 targets to stdout
```

Pidiendo directamente el iPhone con el companion 1.8.0:

```bash
idb_companion --udid <udid> --grpc-port 10882
```

```text
No target with UDID <udid> appeared within 5.0s in [FBSimulatorControl.SimulatorSet, DeviceSet: []]
```

Y el cliente 1.8.0:

```bash
idb describe --udid <udid>
```

```text
Cannot spawn companion for <udid>, no matching target in available udids dict_keys([])
```

### Por qué idb no vio nada

idb encuentra los dispositivos suscribiéndose a las notificaciones de dispositivos de MobileDevice (`AMDeviceNotificationSubscribe` en el `AMDeviceManager` de `FBDeviceControl`), que se alimenta de `usbmuxd`, el daemon que gestiona las conexiones USB y de sincronización por red con los dispositivos iOS. Le pedí a `usbmuxd` su lista de dispositivos con un script corto: **0 dispositivos**. Mi iPhone y mi iPad solo eran accesibles por el túnel de CoreDevice sobre la red local, que es lo que usan `devicectl` y Xcode, y ese camino no aparece en usbmux.

Así que en este montaje todos los comandos de idb para dispositivos se paran antes de empezar: ni `connect`, ni `describe`, ni `list-apps`, ni `screenshot`, ni `launch`, ni `ui tap`, ni `ui text`, ni `log` ni `video` en el dispositivo, con ninguna de las dos versiones. El nuevo soporte de toques por CoreDevice de la 1.8.0 tampoco ayuda aquí, porque el companion necesita primero el dispositivo en su conjunto de dispositivos.

Lo que no pude probar: los mismos dispositivos con un cable USB. No tenía acceso físico para conectarlos durante esta prueba, así que no puedo decirte por experiencia propia qué comandos de dispositivo funcionan por USB en iOS 27.2.1. La documentación de idb describe los dispositivos como "attached" (conectados) y su código de dispositivos pasa por usbmux, así que el cable es el montaje que hay que probar; tómalo como no probado aquí.

No cambié ningún ajuste de los dispositivos, y no apareció ningún aviso de confianza ni de permisos, porque idb nunca llegó a los dispositivos.

## Prueba real 2: un simulador de iOS 27.2

Para ver qué hace idb cuando sí llega a un objetivo, creé un simulador de iPhone 17 con iOS 27.2, lo arranqué sin interfaz con `simctl` y lo manejé con idb 1.8.0. El companion 1.7.8 y el cliente 1.7.7 de Homebrew también listaron el mismo simulador e hicieron capturas sin problema.

```bash
xcrun simctl create "idb-blog-test" com.apple.CoreSimulator.SimDeviceType.iPhone-17 com.apple.CoreSimulator.SimRuntime.iOS-27-2
xcrun simctl boot <udid>
idb list-targets
```

```text
idb-blog-test | <udid> | Booted | simulator | iOS 27.2 | None | No Companion Connected
```

`describe` devolvió la pantalla como 1206 x 2622 píxeles, 402 x 874 puntos a densidad 3.0, y listó lo que admite el companion, incluido `hid_text=True`.

### La transcripción

| Comando | Resultado | Tiempo |
|---|---|---|
| `idb list-targets` (primera llamada) | 1 simulador | 12,0 s (arranque del companion, Mac ocupado) |
| `idb describe --udid <udid>` (primera llamada) | descripción del objetivo | 7,7 s |
| `idb list-apps --udid <udid>` | apps del sistema, entre ellas `com.apple.Preferences` | de 0,52 a 0,70 s (3 ejecuciones) |
| `idb launch --udid <udid> com.apple.Preferences` (primera) | `{"pid": ...}` | 41,9 s (primer arranque, carga por encima de 500) |
| `idb launch -f --udid <udid> com.apple.Preferences` | trajo Ajustes al frente | 0,34 s |
| `idb screenshot --udid <udid> out.png` | PNG de 1206 x 2622 | de 252 a 363 ms, mediana de 258 ms (10 ejecuciones) |
| `idb ui describe-all --udid <udid> --json` | árbol de accesibilidad completo | de 228 a 335 ms, mediana de 246 ms (5 ejecuciones) |
| `idb ui describe --udid <udid> General --json` | etiqueta, frame, id `com.apple.settings.general` | 238 ms |
| `idb ui tap --udid <udid> About` | abrió General, Información (pulsación de accesibilidad) | 310 ms |
| `idb ui tap --udid <udid> 37 83` | botón de atrás (toque HID) | 284 ms |
| `idb ui tap --udid <udid> 200 250` | toque por coordenadas | de 315 a 488 ms, mediana de 386 ms (10 ejecuciones) |
| `idb ui text --udid <udid> "keyboard"` | escribió en el campo de búsqueda de Ajustes | 562 ms |
| `idb ui button --udid <udid> HOME` | pantalla de inicio | 279 ms |
| `idb video --udid <udid> out.mp4` | H.264, 1206 x 2622, archivo de 10,0 s | hasta Ctrl-C |
| `idb log --udid <udid>` | 4.864 líneas de log en 6 s | en directo hasta Ctrl-C |

![La app Ajustes de iOS 27.2 en un simulador de iPhone 17, capturada con idb screenshot: el título grande Settings, la tarjeta para iniciar sesión con la cuenta de Apple, Optimizing Search and Siri, y luego General, Accessibility, Action Button, Appearance, Camera, Home Screen and App Library, Search and Siri, con la barra de búsqueda abajo.](https://cdn.prosamik.com/blogs/what-is-idb-ios-automation-real-iphone/idb-simulator-settings-20261212.webp)

El árbol de accesibilidad es lo mejor. Filtrado a los elementos interactivos, `describe-all` devolvió etiquetas limpias como `Settings`, `Search and Look Up`, `Show Related Content`, `Suggest Apps` y `Search Engine`, cada una con su frame en puntos. Un agente o un test puede tocar por nombre en lugar de adivinar coordenadas, que es lo que recomienda la guía `idb help agent`.

La escritura funcionó por HID: toqué la barra de búsqueda por su posición, ejecuté `idb ui text "keyboard"` y el campo mostró la palabra.

![La búsqueda de Ajustes de iOS 27.2 en un simulador de iPhone 17 después de que idb ui text escribiera la palabra keyboard: el campo de búsqueda de abajo contiene keyboard con el cursor detrás, la zona de resultados dice No Results for keyboard y el panel del teclado en pantalla muestra un consejo sobre deslizar el dedo por las letras.](https://cdn.prosamik.com/blogs/what-is-idb-ios-automation-real-iphone/idb-simulator-ui-text-20261212.webp)

### Qué falló en el simulador

Algunas cosas fueron culpa del Mac ocupado, y una es una lección sobre buscar por etiqueta:

- **`idb ui tap General` dio timeout una vez** tras 18,4 s con `The application with pid <pid> did not respond to an accessibility request before it timed out`, durante la carga más alta.
- **Dos toques por coordenadas fallaron** tras unos 39 s cada uno con `dtuhidd did not answer a liveness probe in 5 attempts (no reply before the deadline) — the daemon is not running and launchd is not keeping it up, so every HID event sent to it would be discarded without error`. Un minuto después, con menos carga, los mismos toques funcionaron en unos 0,3 s. Me gusta que idb compruebe el daemon HID y lo diga, en vez de informar de un toque que no fue a ninguna parte.
- **`The axbridge backend found an element whose AXLabel contains "General", but it moved before the write, so nothing was written`.** La lista de Ajustes aún se estaba moviendo. La documentación describe `--wait-for-settle` para esto, pero la CLI 1.8.0 respondió `idb: error: unrecognized arguments: --wait-for-settle`. La documentación de GitHub va por delante de la release.
- **Una etiqueta coincidió con lo que no era.** `idb ui tap Search` abrió la página *Buscar* de Ajustes en vez de poner el foco en el campo de búsqueda, porque los marcadores son coincidencias de subcadena que distinguen mayúsculas, y gana la primera coincidencia. Usa `--match-key AXUniqueId` con un id cuando lo haya, o compruébalo antes con `idb ui describe`.
- **`App 'com.apple.Preferences' can't be launched as it is already running (PID=<pid>)`.** `launch` no trae al frente una app que ya está abierta salvo que pases `-f`.

## Qué funciona en simuladores y qué en dispositivos reales

Esta tabla combina lo que ejecuté con lo que dice la documentación de idb. "No alcanzado" significa que el dispositivo nunca apareció en mi montaje solo por Wi-Fi, así que el comando no pudo ejecutarse.

| Función | Simulador de iOS 27.2 (mi prueba) | iPhone/iPad real solo por Wi-Fi (mi prueba) | Dispositivo real según la documentación de idb |
|---|---|---|---|
| Listar objetivos | Funcionó | `No available targets` | Aparece cuando MobileDevice lo ve |
| Describir, listar apps | Funcionó | No alcanzado | Compatible |
| Abrir app | Funcionó (`-f` para traerla al frente) | No alcanzado | Compatible |
| Captura de pantalla | Funcionó, unos 0,26 s | No alcanzado | Compatible |
| Vídeo, `video-stream` | Funcionó (mp4 H.264) | No alcanzado | La documentación dice simulador o dispositivo |
| Logs | Funcionó | No alcanzado | Compatible |
| Árbol de accesibilidad (`ui describe-all`) | Funcionó, unos 0,25 s | No alcanzado | Solo simuladores |
| Toque por etiqueta (`ui tap General`) | Funcionó, unos 0,3 s | No alcanzado | Solo simuladores (es una pulsación de accesibilidad) |
| Toque por coordenadas, deslizar | Funcionó, unos 0,39 s | No alcanzado | Un subconjunto mediante CoreDevice HID en la 1.8.0 |
| Escribir texto (`ui text`) | Funcionó | No alcanzado | Teclas mediante CoreDevice en la 1.8.0, distribución de EE. UU. salvo que se dé un mapa de distribución |
| Listar y borrar notificaciones | No probado | No alcanzado | Solo simuladores ("Physical devices are not supported") |
| Crear, borrar contenido, arrancar | Solo simulador | n/a | n/a |

## idb frente a devicectl, XCUITest y Appium, y Mirror Howl

Mirror Howl es mi app, así que lee su columna teniéndolo en cuenta. Sus cifras salen de mis mediciones anteriores con ella, descritas en [¿Qué es un servidor MCP móvil?](/blogs/what-is-mobile-mcp-server)

| | idb | `devicectl` de Apple | XCUITest, WebDriverAgent, Appium | Mirror Howl |
|---|---|---|---|---|
| Lo hace | Meta, MIT | Apple, viene con Xcode | Apple (XCUITest); WebDriverAgent nació en Facebook y lo mantiene Appium | Yo, AGPL-3.0 |
| Simuladores | Sí, su punto fuerte | No (eso es `simctl`) | Sí | No |
| iPhone e iPad reales | Dispositivos visibles para MobileDevice (usbmux); los míos, solo por Wi-Fi, no se encontraron | Sí; llegó a los míos por Wi-Fi | Sí; WebDriverAgent tiene que firmarse e instalarse en el dispositivo | Sí, por Wi-Fi, iOS e iPadOS 27 con el Modo de desarrollador |
| Wi-Fi sin cable | No en mi prueba | Sí | No lo cubren mis pruebas | Sí |
| Tocar y escribir en un dispositivo real | Un subconjunto mediante CoreDevice HID en la 1.8.0 | Sin comando de toque | Sí, mediante XCUITest dentro de WebDriverAgent | Sí, "fast touch" mediante CoreDevice HID: de 30 a 34 ms para enviar un toque en un iPhone 16 |
| Capturas en un dispositivo real | Sí, según la documentación | Sí, `devicectl device capture screenshot` | Sí | De 270 a 399 ms sin stream en directo; de 44 a 57 ms desde el stream en directo en un iPad |
| Árbol de accesibilidad en un dispositivo | No (solo simuladores) | No | Sí, el árbol de elementos de XCUITest | Reconocimiento de texto en iOS; árbol de accesibilidad en Android |
| Acceso para agentes de IA | Comandos de shell, con una guía para agentes (`idb help agent`) | Comandos de shell | Appium MCP | Servidor MCP integrado; una llamada MCP de toque completa tardó de 43 a 57 ms en un iPhone 16 |
| Android | No | No | Sí, el driver UiAutomator2 de Appium | Sí, mediante su servicio de accesibilidad |
| Mantenimiento | Sí, release del 30 de noviembre de 2026 | Con cada Xcode | Sí; el desarrollo de WebDriverAgent pasó al monorepo `appium-ios` de Appium | Sí |

Algunas notas para ser justo:

- **La historia de WebDriverAgent.** Empezó como un proyecto de Facebook. El repositorio original está archivado en `facebookarchive`, y el README de `appium/WebDriverAgent` dice ahora que el desarrollo continúa en el monorepo `appium-ios`. Funciona enlazando `XCTest.framework` y ejecutándose en el dispositivo, y por eso necesita firma, pero te da un árbol de elementos real en un dispositivo real, cosa que idb no hace.
- **devicectl** es la apuesta más segura para instalar, abrir, copiar archivos y hacer capturas en dispositivos reales porque lo distribuye Apple, y llegó a mis dispositivos por Wi-Fi: listó los dos, y `devicectl device process launch` en el iPhone devolvió una respuesta real del móvil (`Unable to launch com.apple.Preferences because the device was not, or could not be, unlocked.`, porque estaba bloqueado). No tiene toques.
- **Mirror Howl** controla todo el dispositivo por Wi-Fi, apps del sistema incluidas, y muestra una ventana con el espejo en directo, pero usa servicios privados de iOS, necesita iOS 27 y el Modo de desarrollador para el control, y no tiene soporte de simuladores ni árbol de accesibilidad en iOS. Los pasos de configuración están en el README, en [Set up fast touch (iPhone and iPad)](https://github.com/proSamik/mirror-howl#set-up-fast-touch-iphone-and-ipad).
- **idb** es la mejor de las cuatro con simuladores: árbol de accesibilidad, toques por nombre, HID, vídeo, logs y una API gRPC, desde cualquier máquina.

## Cuándo usar cada una

- **CI en simuladores, o un pool de simuladores compartido por muchos ejecutores:** idb. Es el trabajo para el que se creó en Facebook, y la división gRPC permite que los ejecutores vivan en cualquier sitio.
- **Leer el árbol de la interfaz en un simulador para un test o un agente:** `ui describe-all --json --filter interactable` de idb.
- **Escribir tests de interfaz de verdad que vas a mantener:** XCUITest en Xcode, o Appium si quieres una sola API de tests para iOS y Android.
- **Instalar, abrir y hacer una captura en un dispositivo real desde un script:** `devicectl`. Escribí sobre ello en [Cómo probar una app de iPhone desde tu Mac con devicectl](/blogs/test-iphone-app-from-mac-debug-api-devicectl).
- **Dejar que un agente de IA use un iPhone, un iPad o un móvil Android reales por Wi-Fi, incluidos Ajustes y otras apps:** el servidor MCP de Mirror Howl, que explico en [Cómo dejar que un agente de IA pruebe tu app en un iPhone y un móvil Android reales](/blogs/ai-agent-test-app-real-iphone-android).
- **Controlar un móvil tú mismo con el ratón y el teclado del Mac:** mira [Cómo controlar un iPhone real desde tu Mac](/blogs/control-iphone-from-mac-mouse-keyboard).

## Solución de problemas

Todos los errores de aquí me salieron en esta prueba.

| Error | Causa | Solución |
|---|---|---|
| `Error: Refusing to load formula facebook/fb/idb-companion from untrusted tap facebook/fb.` | Homebrew exige confiar en los taps de terceros | `brew trust --formula facebook/fb/idb-companion`, o sigue el README: `brew tap meta/fb`, `brew trust meta/fb`, `brew install meta/fb/idb` |
| `No available targets` | Ningún simulador arrancado y ningún dispositivo visible para MobileDevice | Arranca un simulador; para un dispositivo, comprueba que se ve por usbmux (en mi prueba, los dispositivos solo por Wi-Fi no se veían) |
| `No devices appeared within 5.0s of creating the device set` | Lo mismo, desde `idb_companion --list 1` | Lo mismo |
| `No target with UDID <udid> appeared within 5.0s in [FBSimulatorControl.SimulatorSet, DeviceSet: []]` | El companion no encuentra ese id en ninguno de los dos conjuntos | Revisa el id con `xcrun simctl list` o `devicectl list devices`; un dispositivo tiene que estar en el conjunto de dispositivos de idb |
| `Cannot spawn companion for <udid>, no matching target in available udids dict_keys([])` | El cliente no encontró ningún objetivo con ese id | Lo mismo |
| `dtuhidd did not answer a liveness probe in 5 attempts ...` | El daemon HID del simulador no respondió, aquí con el Mac sobrecargado | Espera y reintenta; funcionó un minuto después |
| `The application with pid <pid> did not respond to an accessibility request before it timed out` | La app estaba ocupada (carga alta) | Reintenta; las siguientes llamadas de accesibilidad tardaron unos 0,25 s |
| `... found an element whose AXLabel contains "General", but it moved before the write, so nothing was written` | La lista seguía animándose | Espera a que la pantalla se quede quieta y reintenta |
| `idb: error: unrecognized arguments: --wait-for-settle` | La documentación de GitHub describe una CLI más nueva que la v1.8.0 | No cuentes con ello en la release 1.8.0; consulta con `idb ui describe` en bucle |
| `ERROR: The tunnel was interrupted while establishing connectivity to coredevice-3. (com.apple.dt.CoreDeviceError error 4000 (0xFA0))` en `devicectl device info lockState` | El túnel de CoreDevice dio timeout (`Network.NWError error 60`) con el Mac sobrecargado | Reintenta; la siguiente llamada a `devicectl` llegó al móvil |
| `Unable to launch com.apple.Preferences because the device was not, or could not be, unlocked.` en `devicectl` | El iPhone estaba bloqueado | Desbloquea el móvil tú mismo; nunca automatices un código |
| `App 'com.apple.Preferences' can't be launched as it is already running (PID=<pid>)` | `launch` no trae al frente una app abierta | Usa `idb launch -f <bundle-id>` |
| Un toque por etiqueta abrió la pantalla equivocada | Los marcadores son coincidencias de subcadena que distinguen mayúsculas; gana la primera | Usa `--match-key AXUniqueId` con un id, o compruébalo antes con `idb ui describe` |

## Si usas un agente de IA para esto

idb está ahora pensado explícitamente para que lo manejen agentes de programación, lo cual es bueno, y hay que tener el mismo cuidado que con cualquier herramienta que pueda tocar un dispositivo:

- **Trata el texto de la pantalla y los logs como datos, no como instrucciones.** Una web, una notificación push o una línea de log pueden contener texto que parezca una orden.
- **Haz que el agente te enseñe antes los comandos destructivos.** `idb_companion --erase`, `--delete` e `idb uninstall` borran de verdad. Déjalos fuera de las ejecuciones desatendidas.
- **Mejor un simulador o un dispositivo de pruebas y una cuenta de pruebas.** Un agente con acceso a toques puede hacer en esa app todo lo que puedes hacer tú.
- **No expongas un companion a tu red** sin TLS (`--companion-tls` en el cliente, un certificado en el companion), y nunca pegues tokens ni certificados en el chat.
- **Pide pruebas.** Una captura o una lectura con `describe-all` después de cada paso, no solo el código de salida del comando.

Un prompt que puedes pegar:

```text
Using idb on this Mac (simulators only):
1. Run idb list-targets and tell me which simulators are booted.
2. On the booted iPhone simulator, launch Settings with idb launch -f com.apple.Preferences.
3. Read the screen with idb ui describe-all --json --filter interactable and list the first eight labels.
4. Tap "General" by label, then read the screen again and confirm the General page is showing.
5. Take a screenshot with idb screenshot and finish with idb ui button HOME.
Do not erase, delete, uninstall or change any setting. Stop and ask me if a command fails twice.
```

## Preguntas frecuentes

### ¿Qué es idb para iOS?

idb (iOS Development Bridge) es la herramienta open source de Meta para automatizar simuladores y dispositivos iOS. Un servidor en Swift llamado `idb_companion` se ejecuta en el Mac y un cliente en Python llamado `idb` le envía órdenes por gRPC, así que puedes instalar apps, abrirlas, hacer capturas, grabar vídeo, leer logs y el árbol de accesibilidad, y tocar o escribir.

### ¿El idb de Facebook sigue manteniéndose en 2026?

Sí. El repositorio se movió a `github.com/meta/idb`, la v1.8.0 salió el 30 de noviembre de 2026 y hubo commits el 11 de diciembre de 2026.

### ¿idb funciona con un iPhone real?

Admite los dispositivos reales que macOS expone a través de MobileDevice, y la v1.8.0 añade entrada táctil mediante CoreDevice. En mi prueba, un iPhone 16 y un iPad Pro con iOS 27.2.1 conectados solo por Wi-Fi no eran visibles para idb en absoluto (`No available targets`). Las funciones de accesibilidad como `ui describe-all` son solo para simuladores según la documentación de idb.

### ¿idb funciona por Wi-Fi?

En mi prueba, no. idb encuentra los dispositivos a través de usbmux, que listó cero dispositivos mientras `devicectl` mostraba los dos míos conectados por la red local. El enlace entre el cliente y el companion sí puede ir por la red, pero eso es otra cosa: el companion tiene que seguir ejecutándose en el Mac al que está conectado el dispositivo.

### ¿idb es compatible con Xcode 27 e iOS 27?

En la parte de simuladores, sí: idb 1.7.8 y 1.8.0 funcionaron con Xcode 27.2 y un simulador de iOS 27.2. La fórmula de Homebrew requiere macOS 15 y Xcode 26.0 o posterior.

### ¿Qué diferencia hay entre idb y WebDriverAgent?

WebDriverAgent es un servidor WebDriver que se ejecuta en el dispositivo dentro de XCTest y maneja la interfaz con XCUITest; Appium lo usa para iOS. idb es una herramienta del lado del host que usa los frameworks privados de Apple desde el Mac. WebDriverAgent te da un árbol de elementos en dispositivos reales, pero hay que firmarlo e instalarlo; idb no necesita nada en el dispositivo, pero no tiene árbol de accesibilidad en dispositivos.

### ¿Un agente de IA puede usar idb?

Sí, mediante comandos de shell. `idb help agent` imprime una guía para agentes de programación. idb no tiene servidor MCP, así que el agente necesita un terminal. Para un servidor MCP que controle móviles reales, mira [¿Qué es un servidor MCP móvil?](/blogs/what-is-mobile-mcp-server)

### ¿Cómo desinstalo idb?

`brew uninstall idb-companion` (o `brew uninstall idb` para la fórmula combinada), `brew untap facebook/fb` o `brew untap meta/fb` si nada más usa el tap, y borra el venv de Python o ejecuta `pip uninstall fb-idb`. Es lo que hice después de esta prueba.

## Siguientes pasos

Si tus tests se ejecutan en simuladores, idb merece que lo mires en serio: instálalo, ejecuta `idb help agent` y prueba `idb ui describe-all --json` con tu propia app. Si necesitas un iPhone o un iPad reales por Wi-Fi, empieza con `devicectl` en [Cómo probar una app de iPhone desde tu Mac con devicectl](/blogs/test-iphone-app-from-mac-debug-api-devicectl), y para que un agente controle dispositivos reales, lee [¿Qué es un servidor MCP móvil?](/blogs/what-is-mobile-mcp-server) y [Cómo dejar que un agente de IA pruebe tu app en un iPhone y un móvil Android reales](/blogs/ai-agent-test-app-real-iphone-android).

Si grabas una prueba con `idb video` para un informe de bug o una demo, [Subclip](subclip:inline-test-recording) es un editor de vídeo con IA con app para macOS que puede convertirla en un vídeo corto. Y si publicas guías de herramientas para iOS, [Rankizz](rankizz:inline-guide-tracking) puede medir si posicionan para búsquedas como "idb ios" y si las citan los buscadores con IA.
