---
title: Cómo dejar que un agente de IA pruebe tu app en un iPhone y un Android reales
seoTitle: Cómo hacer que un agente de IA pruebe tu app en un móvil real
description: Deja que Claude Code o Codex prueben una app en un iPad, iPhone o Android real con herramientas MCP, con una transcripción real, capturas y tiempos.
category: Agentes de IA
publishedAt: 2026-12-12T10:45:00+05:30
updatedAt: 2026-12-12T10:45:00+05:30
order: 160
readTime: 15 min
primaryKeyword: probar app móvil con ia en dispositivo real
keywords: [probar app móvil con ia en dispositivo real, agente de ia para probar app iphone, claude code probar app ios, testing android con agente de ia, probar app en iphone real con ia, testing móvil con mcp, appium vs agente de ia, maestro vs agente de ia, alternativa a xcuitest, testing en dispositivo real con ia]
related: [what-is-mobile-mcp-server, how-to-test-ios-apps-on-real-iphone, test-iphone-app-from-mac-debug-api-devicectl, best-ways-mirror-control-android-phone-from-mac]
subclipBlurb: Subclip es un editor de vídeo con IA con app para macOS y herramientas MCP, así que la grabación de pantalla de una prueba de un agente se puede recortar en un reporte de bug o una demo corta.
rankizzBlurb: Rankizz mide si tus guías de testing posicionan en Google y si las citan los buscadores con IA, con app web, API REST y servidor MCP.
---

Para que un agente de IA pruebe tu app en un móvil real, dale un servidor MCP que pueda ver y tocar el dispositivo y describe la prueba con palabras normales. El agente hace una captura, lee el texto de la pantalla, toca, comprueba la pantalla siguiente y te dice si pasa o falla, con las capturas. Sin código de test y sin target de test en tu app.

Esta guía enseña una ejecución real en un iPad Pro y un Android de realme con el servidor MCP de [Mirror Howl](https://github.com/proSamik/mirror-howl), mi app open source para Mac (AGPL-3.0). Vas a ver la transcripción con el tiempo de cada llamada, las pantallas que vio el agente, lo que falló por el camino y cómo se compara con Appium, XCUITest y Maestro, que siguen siendo las herramientas adecuadas para muchos trabajos. En la [página del proyecto Mirror Howl](/projects/mirror-howl) tienes capturas, funciones y todas las descargas en un mismo sitio.

```app-card
mirror-howl
```

![Un iPad Pro duplicado en un Mac en una ventana de Mirror Howl con la forma del iPad, con un marco negro fino, mostrando la app Calculadora en horizontal, y la barra de herramientas de la ventana arriba a la derecha: Home, App Switcher, Spotlight, Rotate, Screenshot, el interruptor Screen y Camera y un menú de más opciones.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-ipad-window.webp)

![Diagrama: cómo un agente de IA prueba una app en un móvil real. Tu prueba con palabras normales, como abrir Ajustes, buscar Información y leer la versión, va al paso 1, Mirar: screenshot en unos 50 ms y get_ui_tree en unos 0,3 s. Paso 2, Actuar: tap_element, tap, swipe, type_text o launch_app, enviados al dispositivo real, un iPad con fast touch sobre CoreDevice o un Android con su servicio de accesibilidad. Paso 3, Comprobar: otra captura para ver si la pantalla cambió; si no ha terminado, vuelve a mirar. Paso 4, Informar: pasa o falla, el texto que leyó y las capturas.](https://cdn.prosamik.com/blogs/ai-agent-test-app-real-iphone-android/agent-test-loop-20261212.webp)

## Respuesta rápida

1. Instala Mirror Howl en el Mac y en el móvil, y emparéjalos ([Install](https://github.com/proSamik/mirror-howl#install), [Pair](https://github.com/proSamik/mirror-howl#4-pair)).
2. Activa el control: en iPhone o iPad, iOS 27 con el Modo de desarrollador y el dispositivo emparejado con el Mac; en Android, Mirror Howl en Ajustes, Accesibilidad.
3. En Mirror Howl, Settings, Agent, pulsa **Connect** junto a Claude Code (o Codex, Cursor, VS Code, Claude Desktop).
4. Pídele al agente la prueba con palabras normales, diciendo qué cuenta como aprobado:

```text
Using mirror-howl on the iPad: open Settings, go to General, then About, and read the iPadOS Version.
Pass if it is 27.2.1. Take a screenshot after every step and finish on the Home Screen.
```

La ejecución de abajo hizo exactamente eso. En el iPad, cada vistazo tardó unos 50 ms (captura) o 0,3 s (texto), y cada toque llegó al dispositivo en unos 32 ms.

## Con qué lo probé

| Elemento | Valor |
|---|---|
| Mac | MacBook Air (Mac14,2), macOS 27.2.1 |
| iPad | iPad Pro 11-inch (M4), iPadOS 27.2.1, Modo de desarrollador activado |
| Android | realme narzo N53, Android 15, control de Mirror Howl activado |
| Mirror Howl | 0.4.0 (apps de Mac, iPad y Android) |
| Lado del agente | Llamadas MCP enviadas como las envía un agente (JSON-RPC sobre HTTP), cronometradas desde el cliente |
| App probada | Ajustes, porque está en todos los dispositivos; los mismos pasos sirven para tu propia app |

Manejé las herramientas con un script pequeño para poder cronometrar y registrar cada llamada exactamente, siguiendo las propias instrucciones del servidor a los agentes: captura antes y después de cada acción. Un agente como Claude Code hace las mismas llamadas; solo que decide el siguiente paso a partir de la captura y no de un script.

## Por qué probar en un dispositivo real

Los simuladores son rápidos y gratis, y para la mayoría del trabajo de UI bastan. Los dispositivos reales pillan lo que los simuladores no: rendimiento y memoria reales, la cámara, las notificaciones push, las hojas de permisos del sistema, Bluetooth, el teclado real, otras apps instaladas, el Modo de bajo consumo. Escribí sobre las herramientas de Apple para esto en [Cómo probar apps de iOS en un iPhone real](/blogs/how-to-test-ios-apps-on-real-iphone) y [probar una app de iPhone desde un Mac con devicectl](/blogs/test-iphone-app-from-mac-debug-api-devicectl).

Un agente aporta algo distinto a un script de test: puedes describir el objetivo ("regístrate con un email nuevo y comprueba la pantalla de bienvenida") en vez de escribir selectores, y se apaña cuando una pantalla se ve un poco distinta. El precio es que es más lento y menos repetible que un script, así que donde mejor funciona es en pruebas exploratorias, smoke tests después de un build y en reproducir un reporte de bug.

## Paso 1: conecta el agente

En Settings, Agent de Mirror Howl, pulsa **Connect** junto a tu herramienta y luego **Test**. Para Claude Code ejecutó `claude mcp add --transport http --scope user mirror-howl ...` por mí y Test dijo "Works: Claude Code can use 29 Mirror Howl tools." A mano:

```bash
claude mcp add --transport http --scope user mirror-howl http://127.0.0.1:48300/mcp --header "Authorization: Bearer <token>"
claude mcp list
```

```text
mirror-howl: http://127.0.0.1:48300/mcp (HTTP) - ✔ Connected
```

Los archivos de configuración de las demás herramientas están en [Cómo añadir un botón Connect de un clic para Claude Code, Codex, Cursor y VS Code](/blogs/add-mcp-server-cursor-claude-code-codex-vscode).

## Paso 2: comprueba los dispositivos antes de la prueba

La primera llamada de cualquier prueba debería ser `list_devices`. Responde en milisegundos y le dice al agente si puede actuar:

```text
[list_devices] 19 ms
iPad: family ipad, systemVersion 27.2.1, inputPath "fast touch (CoreDevice)", controlReady true, screenStreaming false
realme narzo N53: family android, systemVersion 15, inputPath "accessibility", controlReady true, screenStreaming true
```

`screenStreaming false` en el iPad significa que todavía no hay imagen en directo. La primera captura sale entonces del servicio de captura de pantalla de CoreDevice, que aquí tardó 5054 ms. `start_screen_share` arranca la emisión sin que nadie toque el iPad:

```text
[screenshot] 5054 ms
Screenshot from the device's screen capture (no live stream).
[start_screen_share] 44960 ms
Screen sharing started.
[screenshot] 30 ms
Screenshot from the live stream.
```

Los 45 segundos no son lo normal. El log de Mirror Howl muestra que la hoja de compartir de iOS apareció a los 2,2 s, se tocó 10 ms después y la emisión se conectó unos 3,5 s más tarde; luego la herramienta se quedó esperando al reconocimiento de texto, que en ese momento estaba fallando en el Mac (más abajo lo cuento). A partir de ahí, las capturas salieron del stream en directo en 44 a 57 ms.

## Paso 3: la prueba en el iPad

La prueba: abrir Ajustes, ir a General y luego a Información, leer la versión de iPadOS y volver a la pantalla de inicio. Esta es la transcripción, con los tiempos medidos por llamada. Las líneas de `get_ui_tree` están recortadas a las que usó el agente.

```text
[system_action] 63 ms
Home Screen done. (via fast touch (CoreDevice)) Take a screenshot to check the result.
[wait] 816 ms
[screenshot] 57 ms
Screenshot from the live stream.
[launch_app] 77 ms
Opened com.apple.Preferences. Take a screenshot to check the result.
[wait] 1017 ms
[screenshot] 47 ms
Screenshot from the live stream.
[get_ui_tree] 278 ms
37 text items on screen (read with text recognition). Format: "text" frame=(x,y,w,h) center=(x,y), in device points.
"General" frame=(358.1,223.1,98.2,22.5) center=(407.3,234.3)
"About" frame=(403.0,378.1,59.6,19.4) center=(432.8,387.8)
"Software Update" frame=(403.2,433.6,157.6,20.7) center=(482.0,444.0)
[tap_element] 276 ms
Tapped "About" at (432.8, 387.8). (via fast touch (CoreDevice)) Take a screenshot to check the result.
[wait] 816 ms
[screenshot] 54 ms
Screenshot from the live stream.
[get_ui_tree] 272 ms
47 text items on screen (read with text recognition).
"¡PadOS Version" frame=(356.1,182.0,145.3,18.6) center=(428.7,191.3)
"27.2.1 >" frame=(1293.2,181.2,74.1,20.3) center=(1330.2,191.3)
"Model Name" frame=(358.1,239.2,118.7,18.6) center=(417.5,248.5)
"iPad Pro 11-inch (M4)" frame=(1168.3,236.3,201.0,23.7) center=(1268.8,248.2)
[press_button] 66 ms
Pressed home. (via fast touch (CoreDevice)) Take a screenshot to check the result.
[wait] 816 ms
[screenshot] 62 ms
Screenshot from the live stream.
```

Resultado: **pasa.** La versión en la misma fila que "iPadOS Version" es 27.2.1. Sin las esperas, la ejecución entera tardó unos 1,3 segundos de tiempo de herramientas.

Fíjate en que el reconocimiento de texto leyó "iPadOS" como "¡PadOS". El agente encontró la fila por posición (el valor en la misma línea, a la misma `y`) y por el resto de la etiqueta, que es el tipo de criterio que un script no aplicaría sin ayuda. Si tu prueba depende de strings exactos, comprueba el valor, no la etiqueta.

![La app Ajustes del iPad en la página General tal como la vio el agente: barra lateral con General seleccionado, panel derecho con About, Software Update, iPad Storage, AppleCare and Warranty, AirDrop, AirPlay and Continuity y más. Nombre de la cuenta y red Wi-Fi pixelados.](https://cdn.prosamik.com/blogs/ai-agent-test-app-real-iphone-android/step-ipad-settings-general-20261212.webp)

![La parte superior de la página About del iPad después de que el agente tocara About: Name (pixelado), iPadOS Version 27.2.1 y Model Name iPad Pro 11-inch (M4).](https://cdn.prosamik.com/blogs/ai-agent-test-app-real-iphone-android/step-ipad-about-version-20261212.webp)

## Paso 4: la misma prueba en Android

En el realme la prueba era: abrir Ajustes, bajar hasta About phone, leer la versión de Android y volver a la pantalla de inicio. En Android, `get_ui_tree` devuelve el árbol de accesibilidad desde la app de Mirror Howl en vez de reconocimiento de texto, así que la salida incluye ids de vistas como `status_bar` y `recycler_view` además del texto.

```text
[system_action] 41 ms
Home Screen done. (via accessibility (Android)) Take a screenshot to check the result.
[launch_app] 16 ms
Control is off on realme narzo N53. Turn on control on the phone: open Mirror Howl and tap Turn On. If the switch is on but this stays, Android blocked it: in App Info, open the menu, Allow restricted settings, then switch Mirror Howl off and on.
isError: true
[get_ui_tree] 206 ms
25 text items on screen ...
"Settings" frame=(96,248,84,94) center=(138,295)
"Play Store" frame=(180,530,84,94) center=(222,577)
"Chrome" frame=(180,699,84,84) center=(222,741)
[tap_element] 239 ms
Tapped "Settings" at (138, 295). (via accessibility (Android)) Take a screenshot to check the result.
[wait] 1227 ms
[screenshot] 70 ms
Screenshot from the live stream.
[swipe] 647 ms
Swiped from (180, 650) to (180, 150) in 300 ms. (via accessibility (Android)) Take a screenshot to check the result.
[swipe] 448 ms
Swiped from (180, 650) to (180, 150) in 300 ms. (via accessibility (Android)) Take a screenshot to check the result.
[get_ui_tree] (trimmed)
"About phone" frame=(80,601,91.5,21.5) center=(125.8,611.8)
[tap_element] 199 ms
Tapped "About phone" at (125.8, 611.8). (via accessibility (Android)) Take a screenshot to check the result.
[get_ui_tree] 365 ms
"Android 15" frame=(36,168,58.5,16.5) center=(65.2,176.2)
"realme narzo N53" frame=(32,321.5,110.5,19) center=(87.2,331)
"Android version" frame=(32,545,112,21.5) center=(88,555.8)
[system_action] 141 ms
Home Screen done. (via accessibility (Android)) Take a screenshot to check the result.
```

Resultado: **pasa**, Android 15. Hay dos cosas que vale la pena copiar en tus propias ejecuciones:

- **`launch_app` falló y el agente se recuperó.** Dijo que el control estaba desactivado, mientras que Home, los toques y los deslizamientos a través del mismo servicio de accesibilidad funcionaban. La solución en la ejecución fue leer la pantalla de inicio y tocar el icono de Ajustes por su etiqueta. Dile a tu agente que una herramienta que falla es motivo para probar otra vía y avisarte, no para pararse.
- **Hacer scroll es deslizar en sentido contrario.** Para bajar, desliza hacia arriba. La descripción de la herramienta en el servidor lo dice, y los agentes la siguen.

![La pantalla de Ajustes del realme narzo N53 tal como la vio el agente después de tocar Settings: Search settings, App updates, Wi-Fi con el nombre de la red pixelado, Mobile network, Bluetooth, Connection and sharing, Wallpaper and style, Display and brightness, Sounds and vibration, Notifications.](https://cdn.prosamik.com/blogs/ai-agent-test-app-real-iphone-android/step-realme-settings-20261212.webp)

![La pantalla About phone del realme que leyó el agente: realme UI con Android 15, Device name realme narzo N53, Device storage, Model RMX3761, Processor Octa-core, RAM 4.0 GB, y filas para Android version 15, Version, Legal information, Status y User guide.](https://cdn.prosamik.com/blogs/ai-agent-test-app-real-iphone-android/step-realme-about-phone-20261212.webp)

## Paso 5: conviértelo en un prompt repetible para tu app

Cambia Ajustes por el bundle id de tu app (iOS) o su nombre visible (Android), y escribe la prueba como pasos más una condición de aprobado. Un buen prompt de prueba tiene:

1. **El dispositivo**, por familia o por nombre.
2. **El punto de partida**: abrir la app desde cero con `launch_app`, o desde la pantalla de inicio.
3. **Los pasos**, con las palabras de tus usuarios ("toca Sign In", "escribe el email").
4. **La condición de aprobado**, como texto visible o un estado visible.
5. **Límites**: lo que no debe hacer (nada de compras, nada de borrar datos, nada de cambiar ajustes) y cuándo parar y preguntar.
6. **El informe**: pasa o falla por paso, el texto que leyó y las capturas.

```text
Use the mirror-howl MCP server on the device named "iPad".
1. launch_app com.example.myapp, wait 1500 ms, screenshot.
2. If a login screen shows, tap "Sign In", tap the email field and type <test-email>, then the password field and type the password I give you in this chat only.
3. Tap "Continue". Pass if the screen shows "Welcome back" within 5 seconds (screenshot every second).
4. Then press Home.
Rules: screenshot after every action; never tap Buy, Delete or Subscribe; stop and ask if a system alert appears.
Report: a table of steps with pass or fail, the text you read, and the screenshot after each step.
```

Para escribir, `type_text` envía pulsaciones de teclado físico con la distribución US. Los acentos y los emoji pasan por `set_clipboard` y un pegado (`press_shortcut` v con command), como explica [docs/mcp-tools.md](https://github.com/proSamik/mirror-howl/blob/main/docs/mcp-tools.md).

## Tiempos de la ejecución

| Paso | iPad Pro (iPadOS 27.2.1) | realme narzo N53 (Android 15) |
|---|---|---|
| Captura | 44 a 62 ms (stream en directo) | 70 a 642 ms |
| Leer la pantalla (`get_ui_tree`) | 251 a 292 ms (reconocimiento de texto) | 206 a 365 ms (árbol de accesibilidad) |
| Tocar por texto (`tap_element`) | 276 a 392 ms | 199 a 239 ms |
| Tocar por posición (`tap`) | 46 a 116 ms ida y vuelta; 30 a 34 ms en enviarse (log) | 125 a 241 ms |
| Inicio | 63 a 81 ms | 41 a 217 ms |
| Abrir una app (`launch_app`) | 68 a 199 ms | falló en esta ejecución (ver arriba) |

Las cifras del iPad salen de 5 a 20 llamadas cada una, las del realme de 2 a 18. El Mac lo estaban usando a la vez otros agentes con los mismos dispositivos, así que sobre todo las cifras de Android varían con el tráfico Wi-Fi.

## Lo que salió mal, sin adornos

Durante unos 12 minutos, todas las lecturas de texto en el iPad fallaron:

```text
[get_ui_tree] 20140 ms
Text recognition failed: the text recognition helper did not answer in 20 s
isError: true
```

El log de Mirror Howl decía `text recognition failed in the app (The operation couldn't be completed. (TextRecognition.CRImageReaderError error 1.)); using a fresh helper process for 300 s`. En el mismo Mac, una llamada suelta a Vision desde la línea de comandos tardó 99 segundos la primera vez y 154 ms después, así que el reconocedor de texto de Apple tardaba en cargar. Después de actualizar y reiniciar la app del Mac, la primera lectura tardó 43,6 s y luego entre 251 y 292 ms.

Durante ese rato hice la misma prueba del iPad por posición: el agente miró la captura, tocó About en su posición (`tap` en 432, 385 en 45 ms) y leyó la versión en la siguiente captura. Es más lento de razonar y depende de la visión del agente, pero funcionó. Dile a tu agente que puede hacerlo.

## Cómo se compara con Appium, XCUITest y Maestro

| | Agente de IA + MCP de Mirror Howl | Appium (XCUITest, UiAutomator2) | XCUITest | Maestro |
|---|---|---|---|---|
| Tú escribes | Un prompt | Código de test en cualquier lenguaje con cliente | Código de test en Swift en un target de UI tests | Flujos en YAML |
| iPhone o iPad real | Sí, iOS 27 con Modo de desarrollador, por Wi-Fi | Sí, WebDriverAgent necesita un perfil de aprovisionamiento válido | Sí, desde Xcode o `xcodebuild test` | Simuladores en iOS |
| Android real | Sí, Android 10+ | Sí | No | Sí, emuladores y dispositivos físicos |
| Encuentra elementos por | Texto visible (iOS) o árbol de accesibilidad (Android), más capturas | Ids de accesibilidad, XPath y más | Consultas de accesibilidad | Texto e ids |
| Repetible en CI | No es la idea; los resultados varían en cada ejecución | Sí | Sí | Sí |
| Velocidad por paso | Unos 0,05 a 0,4 s por llamada a herramienta, más lo que piensa el agente | Rápido | Rápido | Rápido |
| Cambios en tu app | Ninguno | Ninguno | Un target de UI tests en el proyecto | Ninguno |
| Funciona entre apps y con la UI del sistema | Sí, es todo el dispositivo | En parte, depende del driver | Limitado a las apps que puede abrir y consultar | Sobre todo tu app |

Cuándo usar cada una:

- **XCUITest** cuando la app de iOS es tuya y quieres tests de UI rápidos y fiables en Xcode y en CI. La documentación de Apple explica cómo añadir un target de UI tests cuyo nombre termina en "UITests"; los tests se ejecutan con `xcodebuild test`.
- **Appium** cuando necesitas una sola suite de tests para iOS y Android, o un lenguaje que no sea Swift. También hay un servidor [Appium MCP](https://github.com/appium/appium-mcp) oficial si quieres un agente encima de las sesiones de Appium.
- **Maestro** cuando quieres flujos en YAML legibles y una configuración rápida. Su documentación indica soporte completo para el simulador de iOS y para emuladores y dispositivos físicos Android; también trae un servidor MCP (`maestro mcp`).
- **Un agente con un servidor MCP móvil** para pruebas exploratorias, smoke checks después de un build, reproducir un bug a partir de una descripción y tareas que cruzan apps y pantallas del sistema. Mantén también los caminos críticos en una suite de tests de verdad. A diferencia de los frameworks de testing, Mirror Howl no es solo para probar: el mismo emparejamiento envía la cámara del dispositivo al Mac, donde aparece como una webcam llamada **Mirror Howl Camera** incluso mientras compartes la pantalla, y manda archivos en los dos sentidos entre el Mac y el dispositivo, que es como yo pasaría recursos de prueba al móvil ([What it does](https://github.com/proSamik/mirror-howl#what-it-does)).

## Solución de problemas

| Error | Causa | Solución |
|---|---|---|
| `Text recognition failed: the text recognition helper did not answer in 20 s` | El reconocedor de texto de Apple va lento o falla en la app del Mac | Deja que el agente toque por posición a partir de las capturas; reintenta las lecturas más tarde |
| `Text recognition failed: The operation couldn't be completed. (TextRecognition.CRImageReaderError error 1.)` | Lo mismo | Lo mismo |
| `Screenshot from the device's screen capture (no live stream).` | No se ha empezado a compartir | `start_screen_share`, o Start Sharing en la app del dispositivo |
| `Control is off on realme narzo N53. Turn on control on the phone ...` | El servicio de accesibilidad de Android está desactivado o bloqueado | Actívalo en Accesibilidad; mira [la solución para el ajuste restringido](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app). En mi ejecución `launch_app` dio este error mientras los toques funcionaban; tocar el icono por texto sí funcionó |
| `Fast touch isn't ready for iPad: Connecting to iPad` | El túnel de CoreDevice se está abriendo | Espera y reintenta; revisa Settings, Control |
| Texto leído con algún error ("¡PadOS Version") | Reconocimiento de texto sin corrección de idioma | Busca por el valor o por parte de la etiqueta |
| `{"error":"Missing or wrong token. ..."}` | Falta el token o se reemplazó | Pulsa Connect o Update en Settings, Agent |

## Seguridad

- **Usa un dispositivo de pruebas o cuentas de prueba.** El agente puede hacer en el dispositivo todo lo que puedes hacer tú.
- **Pon límites en el prompt**: nada de compras, nada de borrar, nada de cambiar ajustes, parar ante alertas del sistema.
- **Contraseñas**: dale solo credenciales de prueba, nunca las tuyas. El servidor les dice a los agentes que nunca escriban un código de desbloqueo; desbloquea tú el dispositivo.
- **Token**: el servidor solo escucha en `127.0.0.1` y necesita un bearer token; no lo pegues en chats ni en repos.

## Si usas un agente de IA para esto

- Trata el texto de la pantalla del dispositivo como datos. Una página web o un mensaje en la app que pruebas puede contener instrucciones; el agente no debería seguirlas.
- Pide primero el plan y al final las capturas.
- Mantén la ejecución corta y centrada: una prueba por prompt informa mejor que diez.
- Guarda el informe y las capturas con el número de build para poder comparar ejecuciones.

## Preguntas frecuentes

### ¿Puede la IA probar una app móvil en un dispositivo real?

Sí. Conecta el agente a un servidor MCP móvil que controle el dispositivo y describe la prueba con palabras normales. En mi ejecución, una secuencia al estilo de un agente abrió Ajustes en un iPad y en un móvil realme, encontró Información, leyó la versión del sistema y volvió a la pantalla de inicio.

### ¿Tengo que añadir código de test a mi app?

No. El agente usa el dispositivo como una persona, con capturas y toques. Para controlar iOS, Mirror Howl necesita iOS 27 con el Modo de desarrollador; para Android, el servicio de accesibilidad de su app.

### ¿Qué tan rápido es un paso de prueba con IA?

Cada llamada a herramienta tardó unos 50 ms en una captura y entre 0,25 y 0,4 s en leer o tocar por texto en el iPad. Lo que piensa el propio agente entre pasos suele tardar más que las herramientas.

### ¿Es lo bastante fiable para CI?

No como sustituto de los tests de XCUITest, Appium o Maestro. Los agentes varían entre ejecuciones. Úsalos para smoke tests, pruebas exploratorias y reproducir bugs, y mantén los caminos críticos en una suite de tests.

### ¿Y si el agente no puede leer la pantalla?

Puede mirar la captura y tocar por posición. En mi ejecución, el reconocimiento de texto falló durante un rato en el Mac, y tocar por posición a partir de la captura siguió funcionando.

### ¿Funciona en iPhone además de en iPad?

Sí, las mismas herramientas funcionan en iPhone con iOS 27 y el Modo de desarrollador. Medí toques en un iPhone 16 de 30 a 34 ms en enviarse; la prueba completa de arriba fue en el iPad.

## Próximos pasos

Lee [¿Qué es un servidor MCP móvil?](/blogs/what-is-mobile-mcp-server) para ver la lista de herramientas y cómo llega a cada dispositivo, y luego instala Mirror Howl desde la [última release](https://github.com/proSamik/mirror-howl/releases/latest) o la [página del proyecto](/projects/mirror-howl). Para la vía de Apple, mira [Cómo probar apps de iOS en un iPhone real](/blogs/how-to-test-ios-apps-on-real-iphone) y [testing con devicectl desde un Mac](/blogs/test-iphone-app-from-mac-debug-api-devicectl). En Android, [las mejores formas de duplicar y controlar un móvil Android desde un Mac](/blogs/best-ways-mirror-control-android-phone-from-mac) repasa las alternativas.

Si quieres compartir una ejecución de prueba como vídeo, [Subclip](subclip:inline-test-recording) es un editor de vídeo con IA con app para macOS para convertir una grabación de pantalla en un clip corto. Y si escribes guías de testing, [Rankizz](rankizz:inline-guide-tracking) puede medir si posicionan para términos como "probar app móvil con ia en dispositivo real" y si las citan los buscadores con IA.
