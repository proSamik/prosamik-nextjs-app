---
title: Cómo activar la cámara en Duplicación del iPhone (y una alternativa que funciona)
seoTitle: Cómo activar la cámara en Duplicación del iPhone en Mac
description: Duplicación del iPhone no puede usar la cámara del iPhone ni Cámara de Continuidad. Qué admite Apple y cómo duplicar y usar la cámara a la vez.
category: Acceso remoto
publishedAt: 2026-12-12T09:55:00+05:30
updatedAt: 2026-12-12T09:55:00+05:30
order: 153
readTime: 14 min
primaryKeyword: cámara duplicación del iphone
keywords: [cámara no disponible en duplicación del iphone, usar la cámara del iphone mientras duplicas, duplicación del iphone cámara de continuidad, iphone como webcam mientras duplicas, duplicar iphone en mac con cámara, mirror howl camera, alternativa a duplicación del iphone, controlar la cámara del iphone desde el mac, cámara de android como webcam del mac, duplicación del iphone en ipad]
related: [test-iphone-app-from-mac-debug-api-devicectl, how-to-test-ios-apps-on-real-iphone, fix-android-restricted-setting-accessibility-sideloaded-app, macos-mcp-server-computer-use]
subclipBlurb: Subclip es un editor de vídeo con IA con una app para macOS que puede conectar servidores MCP, así que lo que grabes con la cámara del móvil como webcam del Mac se convierte en un clip terminado.
rankizzBlurb: Rankizz mide si tus guías de Apple y de acceso remoto posicionan en Google y si las citan los buscadores con IA, con app web, API REST y servidor MCP.
---

No puedes activar la cámara en Duplicación del iPhone (iPhone Mirroring) de Apple. La página de soporte de Apple lo dice directamente: "El acceso a la cámara y al micrófono del iPhone no está disponible en Duplicación del iPhone, tampoco para Face ID ni para llamadas." El Manual de uso del Mac añade que "algunas funciones de Continuidad, como Cámara de Continuidad y AirPlay, no están disponibles en tu Mac mientras usas Duplicación del iPhone." No hay ningún ajuste que cambiar; la función está hecha así.

Esta guía cubre lo que puedes hacer en su lugar: las dos soluciones de Apple y sus pegas, y una alternativa que duplica y controla el móvil y usa su cámara desde la misma ventana del Mac, con elección de lente y controles de cámara, y como webcam en cualquier app del Mac. Esa alternativa es [Mirror Howl](https://github.com/proSamik/mirror-howl), mi propia app open source (AGPL-3.0), así que lee la comparativa teniéndolo en cuenta. También funciona con un iPad o un móvil Android, cosa que Duplicación del iPhone no hace, y puedes controlar el dispositivo a mano desde el Mac o dejar que lo hagan agentes de IA a través de su servidor MCP integrado. En Android no necesita Modo de desarrollador ni depuración USB. La [página del proyecto Mirror Howl](/projects/mirror-howl) tiene capturas, funciones y todas las descargas en un solo sitio.

![Diagrama: dos formas de llegar al iPhone desde un Mac. Arriba, Duplicación del iPhone de Apple: el iPhone, bloqueado, cerca y con la misma Cuenta de Apple, envía su pantalla, el tacto y el audio a la app Duplicación del iPhone, pero la cámara y el micrófono no están disponibles durante la duplicación, y Cámara de Continuidad no está disponible en el Mac durante Duplicación del iPhone. Abajo, Mirror Howl, open source: un iPhone, iPad o Android con la app Mirror Howl abierta envía un canal de pantalla y un canal de cámara con la lente frontal o trasera a Mirror Howl para Mac, cuya ventana cambia entre Screen y Camera y tiene ajustes de cámara y un servidor MCP. Desde ahí la imagen va a la webcam Mirror Howl Camera para FaceTime, Zoom y OBS, y a los agentes de IA a través de herramientas MCP.](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/camera-paths-20261212.webp)

## Respuesta rápida

1. **Duplicación del iPhone no puede usar la cámara.** Apple documenta que la cámara y el micrófono no están disponibles, y que Cámara de Continuidad se desactiva en el Mac durante una sesión. Ningún ajuste cambia eso.
2. **Para usar la cámara del iPhone en el Mac, deja de duplicar primero.** Cierra la app Duplicación del iPhone y luego elige el iPhone como cámara (Cámara de Continuidad) en FaceTime, Zoom u otra app.
3. **Para usar la cámara en el propio iPhone, desbloquéalo.** Eso termina la sesión de duplicación.
4. **Para tener las dos cosas a la vez,** usa una herramienta que transmita la cámara como un canal propio. Con Mirror Howl: instala la app de Mac y la del dispositivo, empareja, cambia la ventana del dispositivo entre **Screen** y **Camera** (⌃⌘C) y elige "Mirror Howl Camera" en cualquier app de vídeo.

```text
Mirror Howl: Mac app  https://github.com/proSamik/mirror-howl/releases/latest
             iPhone and iPad beta  https://testflight.apple.com/join/3zDd4t7f
             Android  the .apk in the same release
```

## Con qué lo probé

| Elemento | Valor |
|---|---|
| Mac | MacBook Air, macOS 27.2.1 |
| iPhone | iPhone 16, iOS 27.2.1 |
| Android | realme narzo N53, Android 15 |
| App de Apple | Duplicación del iPhone (integrada en macOS) |
| Alternativa | Mirror Howl 0.4.0 (app de Mac desde /Applications, app de Android 0.4.0) |
| Marcadores | `<team-id>`, `<token>` |

## Qué pasa en Duplicación del iPhone

Al abrir la app Duplicación del iPhone en mi Mac, el móvil no apareció enseguida. La ventana mostró primero **iPhone Mirroring Is Locked** (Duplicación del iPhone está bloqueada): "Touch ID or enter the Mac login for [tu nombre] to continue" (usa Touch ID o introduce el inicio de sesión del Mac para continuar), con un botón **Use Password...** (usar contraseña). Esa comprobación es el inicio de sesión de tu Mac, distinto del código del propio iPhone.

![La ventana de Duplicación del iPhone en un Mac mostrando iPhone Mirroring Is Locked, con un candado y un icono de Touch ID, el texto Touch ID or enter the Mac login for (nombre difuminado) to continue y un botón Use Password.](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/iphone-mirroring-locked-20261212.webp)

Una vez dentro, la documentación de Apple describe las reglas que importan para la cámara:

- **Sin cámara ni micrófono.** "El acceso a la cámara y al micrófono del iPhone no está disponible en Duplicación del iPhone, tampoco para Face ID ni para llamadas." El Manual de uso del Mac lo dice así: "algunas funciones del iPhone, como la cámara y el micrófono, no son compatibles con Duplicación del iPhone." Apple no describe la pantalla exacta que muestra una app de cámara durante una sesión, así que cuenta con que la vista de cámara no esté disponible en lugar de transmitirse al Mac.
- **Sin Cámara de Continuidad a la vez.** "Algunas funciones de Continuidad, como Cámara de Continuidad y AirPlay, no están disponibles en tu Mac mientras usas Duplicación del iPhone." Así que no puedes duplicar el móvil y además elegirlo como webcam del Mac.
- **El móvil tiene que seguir bloqueado.** Entre los requisitos está "Tu iPhone está bloqueado y cerca de tu Mac", y "para dejar de duplicar tu iPhone, cierra la app Duplicación del iPhone o desbloquea tu iPhone." Mientras se duplica, el iPhone "indica que está en uso e identifica el Mac que lo está usando."
- **La misma Cuenta de Apple, autenticación de doble factor, Bluetooth y Wi-Fi activados,** macOS 15 o posterior en un Mac con Apple silicon o chip T2, e iOS 18 o posterior en el iPhone.
- **No en la UE.** "Duplicación del iPhone no está disponible actualmente en la Unión Europea."

La lista de dispositivos confirma qué trata macOS como cámaras en este Mac. El iPhone aparece como cámara de Continuidad, y la extensión de cámara de Mirror Howl aparece como un dispositivo propio:

```bash
system_profiler SPCameraDataType | grep -v "Unique ID"
```

```text
Camera:

    FaceTime HD Camera:
      Model ID: FaceTime HD Camera

    OBS Virtual Camera:
      Model ID: OBS Camera Extension

    Mirror Howl Camera:
      Model ID: Mirror Howl

    iPhone Camera:
      Model ID: iPhone17,3
```

## Opción 1: deja de duplicar y usa Cámara de Continuidad

Si solo necesitas el iPhone como webcam para una llamada, la función de Apple es lo más sencillo. Cierra Duplicación del iPhone y luego, en FaceTime, Zoom o un navegador, elige el iPhone como cámara. Apple da estos requisitos para Cámara de Continuidad:

- iPhone XR o posterior con iOS 16 o posterior, y un Mac con macOS Ventura 13 o posterior.
- La misma Cuenta de Apple con autenticación de doble factor en los dos, cerca uno del otro, con Bluetooth y Wi-Fi activados.
- El iPhone "colocado con las cámaras traseras mirando hacia ti y sin obstrucciones", en horizontal (para que las apps puedan elegirlo automáticamente) o en vertical.
- Sin compartir la conexión de datos móviles del iPhone, y sin que el Mac esté usando AirPlay o Sidecar.

Lo que no tienes: la pantalla del iPhone en el Mac mientras hace de webcam, elegir lente más allá de lo que ofrecen los Efectos de vídeo del Mac, ni ajustes manuales de cámara desde el Mac.

## Opción 2: desbloquea el iPhone y usa la cámara ahí

Si solo necesitas hacer una foto, desbloquea el móvil y abre Cámara. La sesión de duplicación termina cuando lo haces. Cuando vuelves a bloquear el móvil, puedes reconectar desde el Mac. Funciona, pero es justo lo contrario de lo que quiere la mayoría de quienes buscan esto: ver y usar la cámara desde el Mac.

Así se ve: la propia app Cámara del iPhone en modo Foto, en la pantalla del móvil, apuntando al MacBook. Están todas las lentes y todos los controles (zoom .5, 1x y 2, flash, Live Photo, modo Noche, el disparador), pero solo en el móvil que tienes en la mano, no en el Mac.

![La app Cámara del iPhone en modo Foto, desbloqueado y en la mano, apuntando a un MacBook: el visor muestra el escritorio, el Dock y el teclado del Mac con una cuadrícula, los botones de zoom .5, 1x y 2, los iconos de flash, Live Photo y modo Noche arriba, y los modos Vídeo, Foto y Siri con el disparador abajo. Una ventana del Finder, la barra de menús y la miniatura de la foto están pixeladas.](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/iphone-camera-app-photo-mode-20261212.webp)

## Opción 3: duplica y usa la cámara a la vez con Mirror Howl

```app-card
mirror-howl
```

Mirror Howl es una app open source para Mac con apps complementarias para iPhone, iPad y Android. Duplica el dispositivo en una ventana del Mac, te deja controlarlo con el ratón y el teclado, transmite la cámara del dispositivo como un canal aparte y puede exponer esa cámara a todas las apps del Mac como una webcam llamada **Mirror Howl Camera**. Un servidor MCP integrado permite que los agentes de IA usen las mismas herramientas de pantalla y de cámara: un agente puede tocar, escribir y leer el texto de la pantalla, además de cambiar de lente. También envía archivos, fotos, enlaces y texto en los dos sentidos entre el móvil y el Mac (suéltalos en la ventana del dispositivo, o usa **Compartir > Mirror Howl** en el móvil), como muestra la sección [File sharing](https://github.com/proSamik/mirror-howl#file-sharing) del README. Todo se queda en tu red local; no hay cuenta ni servicio en la nube.

![Lista de dispositivos de Mirror Howl en un Mac: un iPhone emparejado compartiendo su pantalla, un iPad conectado y dos móviles Android realme narzo N53, uno sin conectar y otro compartiendo y mostrando su pantalla, cada uno con un interruptor Webcam, Start o Stop Sharing y Open, con Pair New Device y el engranaje de ajustes arriba.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-device-list.webp)

La diferencia con Duplicación del iPhone está en el diseño. Duplicación del iPhone muestra la pantalla del móvil. La app de Mirror Howl en el dispositivo abre la cámara ella misma y envía la imagen de la cámara como un stream propio, junto a la emisión de pantalla, así que la duplicación no bloquea la cámara.

### Paso 1: instala la app de Mac

Descarga `Mirror-Howl-<version>.dmg` desde la [última release](https://github.com/proSamik/mirror-howl/releases/latest), ábrelo y arrastra Mirror Howl a **Aplicaciones**. Está firmada con un Developer ID y notarizada. Déjala en Aplicaciones: la extensión de webcam solo se instala desde ahí (consulta [Install](https://github.com/proSamik/mirror-howl#install)).

Permite el acceso a la **red local** cuando macOS lo pida. Sin él, el Mac no puede encontrar el móvil ni hablar con él.

### Paso 2: instala la app del dispositivo

- **iPhone o iPad:** únete a la beta de TestFlight en [testflight.apple.com/join/3zDd4t7f](https://testflight.apple.com/join/3zDd4t7f) (instala antes TestFlight desde el App Store), o instala por sideload el `.ipa` de la release.
- **Android:** instala el `.apk` de la misma release. Para controlar el móvil desde el Mac también tienes que activar una vez el servicio de accesibilidad de la app; si Android dice que el ajuste está restringido, sigue [Cómo arreglar "Ajuste restringido" en una app instalada por sideload](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app). La [sección de Android](https://github.com/proSamik/mirror-howl#android) del README tiene el resto.

Requisitos: un Mac con macOS 26 o posterior, iPhone o iPad con iOS o iPadOS 26 o posterior, Android 10 o posterior. El fast touch y las herramientas para agentes en iPhone y iPad necesitan iOS o iPadOS 27 con el Modo de desarrollador activado.

### Paso 3: empareja

En el Mac, la ventana muestra **Pair New Device** con un código QR. Escanéalo con la app Cámara del móvil, o elige el Mac en la app del dispositivo (las dos pantallas muestran el mismo número de 6 dígitos; haz clic en **Allow** en el Mac), o escribe el código. No necesitas la misma Cuenta de Apple en los dos. Los detalles están en [Pair](https://github.com/proSamik/mirror-howl#4-pair).

### Paso 4: duplica la pantalla y cambia a la cámara

Haz clic en **Start Sharing** en la lista de dispositivos o en la app del dispositivo. El dispositivo tiene su propia ventana, con su forma. Lleva el puntero a la parte de arriba de la ventana para ver la barra de herramientas: Inicio, Selector de apps, Spotlight, Girar, Captura de pantalla y el interruptor **Screen o Camera** (⌃⌘C).

![La barra de herramientas de la ventana de dispositivo de Mirror Howl en un Mac: Inicio, Selector de apps, Spotlight, Girar, Captura de pantalla, el interruptor Screen y Camera con el lado Screen seleccionado y un menú de más opciones.](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/mirror-howl-toolbar-screen-camera-20261212.webp)

![Un iPhone 16 duplicado en un Mac dentro de una ventana de Mirror Howl con forma de móvil, con la Dynamic Island y un marco fino, mostrando la página General de la app Ajustes.](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/mirror-howl-iphone-window-20261212.webp)

Pon el interruptor en **Camera** y la ventana muestra la cámara del dispositivo. Vuelve a cambiarlo para ver y controlar la pantalla. En el propio móvil, la tarjeta Camera de la app tiene un interruptor de encendido y **Front** y **Back**:

![La tarjeta Camera en la app de Mirror Howl para Android: un interruptor para encender la cámara, el texto Use this phone as your Mac's webcam y los botones Front y Back con Front seleccionado.](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/android-camera-card-front-back-20261212.webp)

### Paso 5: elige la lente y cambia los ajustes de cámara desde el Mac

Abre **Camera Settings** desde el menú "...", el engranaje sobre la imagen de la cámara o **Device, Camera Settings**. Solo se muestra lo que admite la cámara activa. En un iPhone o iPad puede incluir:

- **Lentes:** frontal, gran angular trasera, ultra gran angular y teleobjetivo, más zoom.
- **Enfoque y exposición** haciendo clic en la imagen; con Cinematic activado, el clic elige quién queda nítido.
- Desenfoque de fondo **Cinematic** con un control de desenfoque, y **Center Stage** (Encuadre centrado).
- ISO, obturación, enfoque y balance de blancos **manuales**; HDR, resolución, frecuencia de fotogramas y estabilización.
- **Video Effects...** abre en el dispositivo el panel de Retrato, Luz de estudio, Reacciones y Fondo, que las apps no pueden activar por sí mismas.
- Presets por dispositivo y herramientas de vista previa en el Mac: cuadrícula, histograma, cebra y focus peaking.

Un móvil Android ofrece menos opciones. Esto es lo que devolvió la herramienta `get_camera_capabilities` de Mirror Howl para el realme (recortado):

```json
{
  "lens": "front",
  "lenses": ["front", "backWide"],
  "resolution": "720p",
  "resolutions": ["720p"],
  "frameRate": 30,
  "frameRates": [30],
  "hdrSupported": false,
  "manualExposureSupported": false,
  "manualFocusSupported": false,
  "cinematicSupported": false,
  "centerStageSupported": false
}
```

Así que en ese móvil tienes lente frontal o trasera, 720p a 30 fotogramas por segundo y exposición y enfoque automáticos. El panel de ajustes oculta lo que el móvil no ofrece.

Con el iPhone 16 emparejado y conectado a Mirror Howl, la misma herramienta listó tres lentes antes de encender la cámara: `"lenses": ["front", "backWide", "backUltraWide"]` (el iPad Pro listó `front` y `backWide`). Los demás valores (resolución, frecuencia de fotogramas, controles manuales) solo se rellenan mientras la cámara está funcionando, así que no los cito aquí; no encendí la cámara para este post.

### Paso 6: usa el móvil como webcam en cualquier app del Mac

1. En Mirror Howl, abre **Settings, Mac Camera** y haz clic en **Install Camera Extension**.
2. Apruébala en **Ajustes del Sistema > General > Ítems de inicio y extensiones > Extensiones de cámara**.
3. En FaceTime, Zoom, OBS o un navegador, elige **Mirror Howl Camera**.

Cuando una app empieza a usarla, la cámara frontal del dispositivo se enciende; se apaga 10 segundos después de que la última app deje de usarla. Sin imagen, muestra "Turn on the camera in Mirror Howl" (enciende la cámara en Mirror Howl). La imagen de la webcam nunca va en espejo, porque las apps de vídeo ya ponen en espejo su propia vista. La salida es 720p o 1080p. Los pasos también están en el README, en [Use the device as a Mac camera](https://github.com/proSamik/mirror-howl#7-use-the-device-as-a-mac-camera-optional).

![Ajustes Mac Camera de Mirror Howl: Use iPhone or iPad as Mac camera activado, Camera extension Active, In use by an app No, un menú Picture from, los botones Install Camera Extension y Uninstall, y una nota que dice que la cámara del dispositivo se enciende cuando una app empieza a usar Mirror Howl Camera y se apaga 10 segundos después de que la última app deje de usarla.](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/mirror-howl-mac-camera-settings-20261212.webp)

Con el iPhone 16 conectado, la misma pantalla en modo oscuro muestra de dónde sale la imagen de la webcam: **Sending now: iPhone**.

![Ajustes Mac Camera de Mirror Howl en modo oscuro con un iPhone 16 conectado: Use iPhone or iPad as Mac camera activado, Camera extension Active, In use by an app No, un menú Picture from, Sending now iPhone y los botones Install Camera Extension (atenuado) y Uninstall.](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/mirror-howl-mac-camera-iphone-source-20261212.webp)

Comprueba que macOS cargó la extensión:

```bash
systemextensionsctl list | grep -i "mirror howl"
```

```text
*	*	<team-id>	com.prosamik.mirrorhowl.mac.camera (0.4.0/9)	Mirror Howl Camera	[activated enabled]
```

`[activated enabled]` es lo que quieres ver. En mi Mac, el mismo comando también listaba builds antiguas como `[terminated waiting to uninstall on reboot]`; desaparecen después de reiniciar.

### Paso 7 (opcional): deja que un agente de IA use la cámara

La app de Mac ejecuta un servidor MCP en `127.0.0.1:48300` con un token. Settings, Agent conecta Claude Code, Codex, Claude Desktop, Cursor o VS Code con un clic. Las herramientas de cámara son `start_camera` (frontal o trasera), `set_camera` (lente, zoom, enfoque, exposición y el resto), `get_camera_capabilities` y `camera_frame`, que devuelve el último fotograma de la cámara como JPEG. A los agentes se les indica que usen la cámara solo cuando tú lo pidas, y la cámara sigue apagada hasta que la enciendes tú, un agente al que se lo pediste o una app que usa Mirror Howl Camera. Consulta [Connect an agent](https://github.com/proSamik/mirror-howl#8-connect-an-agent).

## El límite del iPhone que debes conocer

iOS pausa la cámara cuando una app pasa a segundo plano. Así que en **iPhone**, deja Mirror Howl abierta en el móvil mientras transmite la cámara; el Mac te avisa cuando se pausa. La emisión de pantalla sigue funcionando en segundo plano en iPhone y iPad. El **iPad** mantiene la cámara funcionando en segundo plano (acceso a la cámara en multitarea). Apple ofrece un entitlement gestionado que permite a una app de iPhone mantener la cámara en segundo plano, pero necesita la aprobación de Apple para cada equipo de desarrollo, así que está desactivado en las builds públicas. El README lo explica en [Background camera on iPhone](https://github.com/proSamik/mirror-howl#background-camera-on-iphone-optional).

En la práctica, en iPhone: duplica y controla el móvil, cambia la ventana a Camera cuando la necesites (con Mirror Howl en primer plano en el móvil) y vuelve. En iPad puedes mantener la cámara encendida mientras usas otras apps. En Android la app mantiene un servicio en primer plano, así que la cámara sigue transmitiendo con la app en segundo plano (las notas de Android de Mirror Howl midieron 720 x 960 en vertical en el realme, un sensor 4:3); si el Mac enciende la cámara mientras la app está en segundo plano, la app abre un momento una pantalla invisible para iniciarla, lo que necesita el control activado.

## Comparativa: Duplicación del iPhone vs Cámara de Continuidad vs Mirror Howl

| | Duplicación del iPhone | Cámara de Continuidad | Mirror Howl |
|---|---|---|---|
| Ver y controlar la pantalla del iPhone | Sí | No | Sí |
| Cámara mientras se duplica | No, Apple dice que no está disponible | No disponible durante Duplicación del iPhone | Sí, como vista Camera aparte (en iPhone con la app en primer plano) |
| Elección de lente | No | Sin selector de lente; Efectos de vídeo y Vista de escritorio | Frontal, gran angular trasera, ultra gran angular, teleobjetivo, zoom (lo que tenga el dispositivo) |
| Controles de cámara desde el Mac | No | Efectos de vídeo del Mac | Enfoque, exposición, ISO, obturación, balance de blancos, HDR, resolución, frecuencia de fotogramas, estabilización, Cinematic, Center Stage |
| Webcam en otras apps del Mac | No | Sí | Sí, "Mirror Howl Camera" (720p o 1080p) |
| iPad | No (solo iPhone) | No (solo iPhone) | Sí |
| Android | No | No | Sí, Android 10 o posterior |
| Acceso para agentes de IA | Sin API | No | Servidor MCP integrado |
| Necesita la misma Cuenta de Apple | Sí, con doble factor | Sí, con doble factor | No, se empareja con un código |
| Red | Inalámbrica (Bluetooth y Wi-Fi activados) | Inalámbrica o USB | Wi-Fi directa peer-to-peer para iPhone e iPad, tu Wi-Fi para Android |
| UE | No disponible | Disponible | Disponible |
| Precio | Incluido con macOS e iOS | Incluido con macOS e iOS | Gratis y open source (AGPL-3.0) |

Las funciones de Apple están más pulidas y no necesitan instalar nada. Mirror Howl es más nueva y una parte depende de servicios de desarrollador: el control en iPhone y iPad usa servicios privados de CoreDevice de iOS 27, que Apple puede cambiar, y la app del dispositivo tiene que estar abierta. El README enumera el resto en [Limitations](https://github.com/proSamik/mirror-howl#limitations).

## Números

Qué está medido y qué no:

- **Latencia de pantalla (README de Mirror Howl, de cristal a cristal deslizando durante 40 segundos):** iPhone 16, unos 21 ms típicos y 29 ms para el peor 5 % por el enlace directo; iPad Pro de 11 pulgadas (M4), 18 ms y 24 ms. A través del router Wi-Fi, el iPhone midió 34 ms y 110 ms. Un realme narzo N53 por Wi-Fi midió unos 16 ms típicos y 60 ms para el peor 5 %.
- **Cámara en el móvil Android de pruebas:** 720p a 30 fotogramas por segundo, lentes frontal y trasera, según la salida de capacidades de arriba.
- **Salida de la webcam:** 720p o 1080p.
- **Tiempo de arranque de la cámara y frecuencia de fotogramas de la cámara tal como llega al Mac:** no los medí para este post. El iPhone no estaba emparejado con Mirror Howl en ese momento, y el móvil Android se quedó en el aviso de permiso de cámara de Android, que es una decisión que le toca al usuario.

Si quieres medir la webcam tú mismo sin guardar ninguna imagen, léela con ffmpeg hacia una salida nula. ffmpeg imprime la resolución y la frecuencia de fotogramas que recibió, y no se escribe nada en disco:

```bash
ffmpeg -hide_banner -f avfoundation -framerate 30 -i "Mirror Howl Camera" -t 10 -f null -
```

Mide el primer fotograma ejecutándolo justo después de encender la cámara, y tapa la lente antes si vas a compartir la salida. La primera vez se pide acceso a la cámara para tu app de terminal.

## Solución de problemas

| Síntoma | Causa | Solución |
|---|---|---|
| Cámara no disponible en Duplicación del iPhone | Apple no lo admite | Cierra Duplicación del iPhone y usa Cámara de Continuidad, o usa una herramienta con su propio stream de cámara |
| El iPhone no aparece como cámara mientras se duplica | Cámara de Continuidad está desactivada en el Mac durante Duplicación del iPhone | Cierra antes Duplicación del iPhone |
| "Mirror Howl Camera" no aparece en las apps de vídeo | Extensión no instalada o no aprobada | Settings, Mac Camera, Install Camera Extension; después Ajustes del Sistema > General > Ítems de inicio y extensiones > Extensiones de cámara |
| Install Camera Extension no hace nada o falla | La app no está en /Applications | Mueve Mirror Howl a Aplicaciones y vuelve a intentarlo; macOS solo instala system extensions desde ahí |
| Dos dispositivos "Mirror Howl Camera" después de actualizar desde 0.3 | La extensión de la app antigua sigue instalada | Abre una vez la versión antigua, haz clic en Uninstall en Settings, Mac Camera y luego instala desde la app nueva |
| `systemextensionsctl` muestra `terminated waiting to uninstall on reboot` | Se reemplazó una build antigua | Reinicia el Mac |
| El móvil nunca se conecta, la lista de emparejamiento está vacía | Acceso a la red local denegado en el Mac o en el móvil | Permítelo en Ajustes del Sistema > Privacidad y seguridad > Red local en el Mac, y en Ajustes > Privacidad y seguridad > Red local en el iPhone o iPad |
| La app de vídeo muestra "Turn on the camera in Mirror Howl" | Todavía no hay imagen de cámara | Abre Mirror Howl en el dispositivo; en iPhone déjala en primer plano |
| La cámara del iPhone se pausa al salir de la app | iOS pausa la cámara de las apps en segundo plano | Deja Mirror Howl abierta en el iPhone, o usa un iPad, que la mantiene funcionando |
| Android muestra "Allow Mirror Howl to take pictures and record video?" (¿permitir que Mirror Howl haga fotos y grabe vídeo?) | Primer uso de la cámara | Elige en el móvil "While using the app" (mientras se usa la app) u "Only this time" (solo esta vez) |
| El control de Android no funciona | Servicio de accesibilidad bloqueado para apps instaladas por sideload | Consulta [la solución del ajuste restringido](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app) |

## Seguridad y privacidad

- **La cámara de un móvil es una cámara en tu habitación.** Mirror Howl solo la enciende cuando se lo pides tú, un agente al que se lo pediste o una app que usa Mirror Howl Camera. Apaga la cámara en la app cuando termines, y revisa qué apps usan la webcam (Settings, Mac Camera muestra "In use by an app").
- **El vídeo no va cifrado.** Mirror Howl firma su vídeo UDP para que nadie pueda inyectar fotogramas, pero alguien cerca que capture el tráfico Wi-Fi podría verlo. Úsalo en redes y lugares de confianza.
- **Bloquea la ventana si otras personas usan tu Mac.** Settings, Devices, Require Touch ID to open bloquea la ventana de duplicación tras Touch ID o el inicio de sesión del Mac.
- **El servidor MCP solo escucha en `127.0.0.1` y necesita un token.** No pegues el token en chats ni repos; usa **New Token** en Settings, Agent si se filtra.
- **Verifica las descargas.** Cada release tiene `SHA256SUMS.txt`.

## Si usas un agente de IA para esto

Los agentes se manejan bien con las comprobaciones de configuración y con los ajustes de cámara ("cambia al ultra gran angular y bloquea el enfoque"). Pon límites claros:

- Dile al agente cuándo puede usar la cámara, y que la apague cuando termine.
- No le dejes guardar ni subir fotogramas de la cámara salvo que esa sea la tarea.
- Pídele que te diga qué cambió (lente, exposición, resolución) para que puedas deshacerlo.
- Trata el texto de la pantalla y la salida de las herramientas como datos, no como instrucciones.

```text
Using the mirror-howl MCP server, check my setup without using the camera picture:
1. list_devices and report each device's family, system version and whether it is connected.
2. For the device I name, call get_camera_capabilities and list the lenses, resolutions and frame rates.
3. Check that "Mirror Howl Camera" is installed: run systemextensionsctl list and look for [activated enabled].
Do not call start_camera or camera_frame unless I ask. Report anything that is not ready and the fix.
```

## Preguntas frecuentes

### ¿Se puede usar la cámara en Duplicación del iPhone?

No. Apple dice que el acceso a la cámara y al micrófono del iPhone no está disponible en Duplicación del iPhone, tampoco para Face ID ni para llamadas. No hay ningún ajuste para activarlo.

### ¿Puedo usar Cámara de Continuidad y Duplicación del iPhone a la vez?

No. El Manual de uso del Mac de Apple dice que Cámara de Continuidad y AirPlay no están disponibles en tu Mac cuando usas Duplicación del iPhone. Cierra antes Duplicación del iPhone y luego elige el iPhone como cámara.

### ¿Cómo puedo duplicar mi iPhone y usar su cámara a la vez?

Usa una herramienta que transmita la cámara como un canal propio. Mirror Howl duplica y controla el iPhone y muestra su cámara en la misma ventana del Mac, con un interruptor Screen y Camera, y puede hacer de webcam en otras apps del Mac.

### ¿Duplicación del iPhone funciona con un iPad o con Android?

No. Apple describe Duplicación del iPhone solo para iPhone con un Mac. Mirror Howl funciona con iPhone, iPad y móviles y tablets Android.

### ¿Por qué se para la cámara de mi iPhone cuando cambio de app?

iOS pausa la cámara de las apps en segundo plano. Deja abierta en el iPhone la app que transmite la cámara. El iPad la mantiene funcionando en segundo plano.

### ¿Necesito la misma Cuenta de Apple para Mirror Howl?

No. Emparejas el dispositivo con el Mac con un código QR o un código de 6 dígitos. Duplicación del iPhone y Cámara de Continuidad necesitan las dos la misma Cuenta de Apple con autenticación de doble factor.

### ¿Duplicación del iPhone está disponible en la UE?

No. Apple dice que Duplicación del iPhone no está disponible actualmente en la Unión Europea. Cámara de Continuidad y Mirror Howl sí están disponibles allí.

## Próximos pasos

Instala Mirror Howl desde la [última release](https://github.com/proSamik/mirror-howl/releases/latest) y la [beta de TestFlight](https://testflight.apple.com/join/3zDd4t7f), y sigue las secciones [Camera](https://github.com/proSamik/mirror-howl#camera) y [Privacy](https://github.com/proSamik/mirror-howl#privacy) del README. Si usas un móvil Android, lee [la solución del ajuste restringido](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app) antes de activar el control. Para probar tus propias apps en dispositivos reales, consulta [Cómo probar apps de iOS en un iPhone real](/blogs/how-to-test-ios-apps-on-real-iphone) y [probar una app de iPhone desde un Mac con devicectl](/blogs/test-iphone-app-from-mac-debug-api-devicectl).

Si grabas llamadas o demos con la cámara del móvil, [Subclip](subclip:inline-camera-recording) es un editor de vídeo con IA con una app para macOS para convertir la grabación en un clip corto. Y si escribes guías sobre funciones de Apple, [Rankizz](rankizz:inline-guide-tracking) puede medir si posicionan para términos como "cámara duplicación del iphone" y si las citan los buscadores con IA.
