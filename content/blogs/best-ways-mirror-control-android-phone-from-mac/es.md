---
title: Las mejores formas de duplicar y controlar un móvil Android desde un Mac
seoTitle: Cómo duplicar y controlar Android desde un Mac: mejores opciones
description: scrcpy, Vysor, AirDroid Cast y Mirror Howl para duplicar un Android en un Mac: depuración USB, Wi-Fi, control, cámara, archivos y precio.
category: Acceso remoto
publishedAt: 2026-12-12T10:40:00+05:30
updatedAt: 2026-12-12T10:40:00+05:30
order: 154
readTime: 15 min
primaryKeyword: duplicar pantalla android en mac
keywords: [duplicar pantalla android en mac, controlar android desde mac, mirroring android mac, scrcpy mac, vysor mac, airdroid cast mac, duplicar android en mac sin usb, duplicar android en mac por wifi, mirroring android mac open source, mirror howl android]
related: [fix-android-restricted-setting-accessibility-sideloaded-app, best-ways-android-phone-as-webcam-mac, best-ways-transfer-files-android-to-mac-wireless, enable-camera-iphone-mirroring-alternative]
subclipBlurb: Subclip es un editor de vídeo con IA con app para macOS que puede conectar servidores MCP, así que una grabación de tu Android duplicado en el Mac se convierte en una demo corta.
rankizzBlurb: Rankizz mide si tus guías de Android y Mac posicionan en Google y si las citan los buscadores con IA, con app web, API REST y servidor MCP.
---

No hay una forma integrada de duplicar un móvil Android en un Mac. La Duplicación del iPhone de Apple solo funciona con un iPhone, y las herramientas de Google para conectar el móvil al ordenador están pensadas para Windows y Chromebooks. Así que toca elegir una herramienta de terceros, y la decisión se reduce a una pregunta: ¿te parece bien activar la depuración USB, o quieres algo que funcione como una app normal por Wi-Fi?

Esta guía compara las opciones que de verdad funcionan en macOS: **scrcpy**, **Vysor**, **AirDroid Cast** y **Mirror Howl** ([GitHub](https://github.com/proSamik/mirror-howl), [página del proyecto](/projects/mirror-howl)). Para cada una explico qué necesita el móvil (depuración USB, una app), si funciona por Wi-Fi, si puedes controlar el móvil y qué más te da (cámara, archivos, agentes de IA). Mirror Howl es mi propia app open source (AGPL-3.0), así que he intentado ser justo: todos los datos de la competencia salen de la web o la documentación de cada herramienta, y las cifras que medí yo están marcadas como medidas.

![Diagrama: tres formas en que un móvil Android llega a un Mac. scrcpy: un móvil con Android 5 o posterior con la depuración USB activada y nada que instalar, conectado por adb por USB o por Wi-Fi tras adb tcpip o la opción --tcpip, mostrado en una ventana de scrcpy con teclado y ratón, y audio en Android 11 o posterior. Vysor: un móvil Android con la depuración ADB activada, un cable USB (Go wireless es una función Pro) y la app Vysor en el Mac con duplicación, control y arrastrar y soltar archivos en Pro. Mirror Howl: un móvil con Android 10 o posterior con la app Mirror Howl y su servicio de accesibilidad activado para el control, conectado a través de tu router Wi-Fi con vídeo UDP firmado y TCP para control y archivos, sin depuración USB, hacia Mirror Howl para Mac con su ventana, webcam, archivos y un servidor MCP para agentes.](https://cdn.prosamik.com/blogs/best-ways-mirror-control-android-phone-from-mac/android-mac-mirror-options-20261212.webp)

## Respuesta rápida

- **Gratis, rápido y no te importan las opciones para desarrolladores:** usa **scrcpy**. Es open source (Apache 2.0), no instala nada en el móvil, duplica y controla por USB o Wi-Fi a través de `adb`, y su README habla de una latencia de 35 a 70 ms. Necesitas la depuración USB activada.
- **Quieres una app pulida con plan gratuito:** **Vysor** duplica y controla desde una app de Mac. La duplicación inalámbrica, la alta calidad y arrastrar y soltar archivos son funciones Pro.
- **Solo necesitas enseñar la pantalla:** **AirDroid Cast** tiene app para macOS y transmite por Wi-Fi con un código QR o un código de 9 dígitos. Su página no documenta el control desde un Mac.
- **Sin depuración USB, y además cámara, archivos y agentes de IA:** **Mirror Howl**. Instalas la app de Android, emparejas con un código QR y el móvil se duplica por tu Wi-Fi (unos 16 ms típicos, 60 ms en el 5 % peor en mi móvil de pruebas). El control funciona a través del servicio de accesibilidad de la app, así que el Modo de desarrollador, la depuración USB y adb se quedan apagados, y puedes controlar el móvil tú mismo o dejar que lo hagan agentes de IA mediante el servidor MCP integrado. Funciona como la Duplicación del iPhone de Apple, una ventana del Mac en la que haces clic y escribes, pero para Android, y la cámara sigue funcionando mientras duplicas. Es gratis y open source.

```text
Mirror Howl  Mac app and Android APK: https://github.com/proSamik/mirror-howl/releases/latest
scrcpy       brew install scrcpy (needs USB debugging on the phone)
```

## Con qué lo probé

| Elemento | Valor |
|---|---|
| Mac | MacBook Air, macOS 27.2.1 |
| Android | realme narzo N53 (RMX3761), Android 15 |
| Wi-Fi | el móvil en Wi-Fi 4 (802.11n) de 2,4 GHz, enlace de 150 Mbit/s, mismo router que el Mac |
| Mirror Howl | Mac 0.4.0 (build 9), Android 0.4.0 (versionCode 4) |
| scrcpy | 5.0.1 de Homebrew (el README indica 5.1 como versión actual) |
| Medido en directo | tiempos de las herramientas MCP de Mirror Howl, una grabación de scrcpy por adb inalámbrico |
| Citado | la latencia de pantalla de Mirror Howl según su README, las funciones de la competencia según sus webs |
| Marcadores | `<phone-ip>`, `<port>`, `<token>` |

No instalé Vysor ni AirDroid Cast para este artículo, así que sus filas se basan en lo que dicen sus webs.

## Las cuatro opciones de un vistazo

| | scrcpy | Vysor | AirDroid Cast | Mirror Howl |
|---|---|---|---|---|
| Funciona en macOS | Sí (Linux, Windows, macOS) | Sí (.dmg para macOS, también en el navegador) | Sí (macOS 10.11 y posteriores) | Sí (macOS 26 o posterior) |
| App en el móvil | Ninguna | App Vysor | App AirDroid Cast | App Mirror Howl |
| Depuración USB | Obligatoria | Obligatoria (su página de soporte indica activar la depuración ADB) | No se menciona | No se usa |
| Wi-Fi | Sí, por TCP/IP de `adb` | Pro ("Go wireless") | Sí, código QR o código de 9 dígitos; las redes remotas son Premium | Sí, siempre por tu Wi-Fi |
| Control con ratón y teclado | Sí | Sí | No documentado para Mac | Sí, mediante un servicio de accesibilidad que activas una vez |
| Audio | Android 11+ | Pro | No consta aquí | No se duplica |
| Cámara del móvil | Duplicación en una ventana, Android 12+ | No se menciona | No se menciona | Vista de cámara y webcam del Mac ("Mirror Howl Camera") |
| Archivos | Suelta un archivo para enviarlo al móvil | Arrastrar y soltar en ambos sentidos (Pro, Android) | No consta aquí | En ambos sentidos, más Compartir con el Mac |
| Agentes de IA | No | MCP listado en Pro | No | Servidor MCP integrado |
| Precio | Gratis | Plan gratuito, Pro mensual, anual o de por vida | Plan gratuito, planes Premium | Gratis |
| Open source | Sí, Apache 2.0 | No | No | Sí, AGPL-3.0 |

"No consta aquí" significa que la página de la herramienta que revisé no lo decía, no que la función falte.

## Opción 1: scrcpy (gratis, open source, necesita depuración USB)

scrcpy es la herramienta que la mayoría de desarrolladores ya conoce. Su README la describe como una aplicación que "mirrors Android devices (video and audio) connected via USB or TCP/IP" (duplica dispositivos Android, vídeo y audio, conectados por USB o TCP/IP), y dice que "does not require root access or an app installed on the device" (no necesita root ni una app instalada en el dispositivo). Requiere como mínimo Android 5.0 y promete "low latency: 35~70ms".

Lo que necesitas:

1. Activa las **Opciones para desarrolladores** en el móvil y después la **Depuración USB**.
2. Instala scrcpy en el Mac (`brew install scrcpy`) y conecta el móvil por cable una vez.
3. Ejecuta `scrcpy`. Para Wi-Fi, la guía de conexión de scrcpy usa `scrcpy --tcpip`: encuentra la dirección del móvil, activa adb por TCP/IP si hace falta y se conecta. Si adb por TCP/IP aún no está activo, primero te conectas por USB.

Lo que obtienes: una ventana en la que puedes hacer clic y escribir, portapapeles sincronizado en ambos sentidos, reenvío de audio en Android 11 y posteriores, duplicación de la cámara en Android 12 y posteriores (`--video-source=camera`) y soltar archivos: suelta un `.apk` en la ventana para instalarlo, o cualquier otro archivo para enviarlo a `/sdcard/Download/` (lo cambias con `--push-target`). Así los archivos van del ordenador al móvil, no al revés.

Ejecuté scrcpy contra el mismo móvil usando su conexión adb inalámbrica ya existente, sin ventana y grabando, para ver qué hace en el móvil:

```bash
scrcpy -s <phone-ip>:<port> --no-playback --no-audio --no-control --record=scr.mp4 --time-limit=10
```

```text
scrcpy 5.0.1 <https://github.com/Genymobile/scrcpy>
INFO: ADB device found:
INFO:     --> (tcpip)  <phone-ip>:<port>             device  RMX3761
/opt/homebrew/Cellar/scrcpy/5.0.1/share/scrcpy/scrcpy-server: 1 file pushed, 0 skipped. 140.9 MB/s (733930 bytes in 0.005s)
[server] INFO: Device: [realme] realme RMX3761 (Android 15)
INFO: Recording started to mp4 file: scr.mp4
INFO: Recording complete to mp4 file: scr.mp4
```

Ese es todo el truco: scrcpy sube un servidor de 734 KB al móvil por adb, lo ejecuta y devuelve el vídeo en H.264. La grabación salió a 720 x 1600 en H.264. La pantalla del móvil estuvo quieta durante la prueba y el archivo solo tenía 11 fotogramas, porque scrcpy (como la mayoría de herramientas de duplicación) solo envía fotogramas cuando la pantalla cambia. No medí la latencia de scrcpy; la cifra de 35 a 70 ms es lo que dice el propio proyecto.

**Ideal para:** desarrolladores, testers y cualquiera que ya tenga adb configurado. **Ojo con:** la depuración USB se queda activada, lo que da acceso completo por adb al móvil a cualquier ordenador que autorices; y el adb inalámbrico necesita antes una conexión USB o el emparejamiento de depuración inalámbrica de Android.

## Opción 2: Vysor (plan gratuito, Pro para inalámbrico)

Vysor es una app comercial con descarga para Mac y una versión en el navegador. Su web describe el plan gratuito como "Mirror and control iOS / Android" (duplicar y controlar iOS y Android), capturas de pantalla y entrada con teclado y ratón. Pro añade "High-quality mirroring" (duplicación en alta calidad), pantalla completa, duplicación de audio, grabación de pantalla, "Go wireless" (inalámbrico), Vysor Share, arrastrar y soltar archivos (Android), notificaciones de escritorio (Android), varias pantallas (Android) y automatización con IA por MCP. Hay precio mensual, anual o de por vida; la página principal no indica los importes.

Vysor habla con Android mediante ADB: su página de soporte para "can't find your Android" (no encuentra tu Android) indica activar la depuración ADB y usar un modo USB como PTP. Así que el compromiso es el mismo que con scrcpy (opciones para desarrolladores activadas), con una app más amable y un plan de pago para el Wi-Fi.

**Ideal para:** quien prefiere un instalador y una interfaz antes que la línea de comandos, y equipos que quieren Vysor Share. **Ojo con:** el inalámbrico y la transferencia de archivos cuestan dinero; la web no concreta la calidad del plan gratuito, más allá de que "High-quality mirroring" es Pro.

## Opción 3: AirDroid Cast (compartir pantalla, Premium para remoto)

AirDroid Cast indica macOS 10.11 y posteriores y transmite "Android or iOS screens to any computers" (pantallas Android o iOS a cualquier ordenador) con un código QR, un código de 9 dígitos o como receptor AirPlay, por "WiFi, local or cellular network" (Wi-Fi, red local o datos móviles). La duplicación remota entre redes distintas no está disponible con una cuenta gratuita. La página describe controlar dispositivos "on a PC, just using a mouse or keyboard" (en un PC, solo con ratón o teclado), y el único requisito de control que menciona es para Windows 10, así que yo no contaría con el control desde un Mac.

**Ideal para:** enseñar la pantalla del móvil en una reunión o una clase sin opciones para desarrolladores. **Ojo con:** inicio de sesión con cuenta, límites de dispositivos según el plan y un control que la página de Mac no promete.

## Opción 4: Mirror Howl (mi app open source, sin depuración USB)

```app-card
mirror-howl
```

[Mirror Howl](https://github.com/proSamik/mirror-howl) empezó como app para duplicar iPhone e iPad y ahora trata Android igual: una app de Mac, una ventana por dispositivo, y el mismo emparejamiento, archivos, cámara y servidor MCP. La parte de Android está documentada en la [sección Android](https://github.com/proSamik/mirror-howl#android) del README y en [docs/android.md](https://github.com/proSamik/mirror-howl/blob/main/docs/android.md). La página del proyecto está en [/projects/mirror-howl](/projects/mirror-howl).

![La app Mirror Howl en un móvil Android emparejado con un Mac llamado Studio Mac: la tarjeta Screen con Start Sharing y la nota de que Android pide permiso cada vez que empieza a compartir, y la tarjeta Control from the Mac con los dos pasos para activar el servicio de accesibilidad, un botón Turn On y App Info.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/android-app.webp)

En qué se diferencia de scrcpy y Vysor:

- **Sin adb.** El móvil ejecuta la app Mirror Howl, que encuentra el Mac con descubrimiento de servicios de red y se conecta a través de tu router Wi-Fi. La pantalla se captura con MediaProjection, se codifica por hardware (HEVC si el móvil lo tiene, si no H.264) y se envía como datagramas UDP firmados, con TCP como alternativa. "USB is only used to install the Android app, never for video." (El USB solo se usa para instalar la app de Android, nunca para el vídeo.)
- **Control mediante accesibilidad.** Sin un túnel de desarrollador, el Mac envía toques, gestos, Inicio, Atrás, Recientes y texto por la conexión propia de la app, y el servicio de accesibilidad de la app los ejecuta. Lo activas una vez en Ajustes del móvil, Accesibilidad. Android 13 y posteriores lo bloquean para apps instaladas desde un APK hasta que permites los ajustes restringidos: [Cómo arreglar "Ajuste restringido" en una app instalada por sideload](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app) lo explica paso a paso.
- **Empieza a compartir desde el Mac.** Android pide consentimiento cada vez que empieza a compartir pantalla. Con el control activado, la app pulsa **Empezar** en ese diálogo por ti, pero solo en una ventana del sistema que nombre a Mirror Howl.
- **Cámara y archivos por la misma conexión.** La cámara del móvil es un stream aparte de la pantalla, así que sigue funcionando mientras duplicas: cambia la ventana a Camera o elige **Mirror Howl Camera** como webcam en Zoom o FaceTime ([Camera](https://github.com/proSamik/mirror-howl#camera)). Los archivos también van en ambos sentidos: suéltalos en la ventana del móvil o usa **Compartir, Mirror Howl** en el móvil para enviar archivos, enlaces o texto al Mac ([File sharing](https://github.com/proSamik/mirror-howl#file-sharing)).

### Paso 1: instala las dos apps

Descarga `Mirror-Howl-0.4.0.dmg` y `Mirror-Howl-0.4.0.apk` de la [última release](https://github.com/proSamik/mirror-howl/releases/latest) (los checksums están en `SHA256SUMS.txt`). Arrastra la app de Mac a Aplicaciones. Abre el APK en el móvil y permite que tu navegador o gestor de archivos lo instale. Requisitos: macOS 26 o posterior, Android 10 o posterior. Los detalles están en [Install](https://github.com/proSamik/mirror-howl#install).

### Paso 2: empareja

Abre Mirror Howl en los dos. En el móvil, pulsa **Scan QR Code** (escanear código QR), o elige el Mac en Macs nearby (Macs cercanos) y comprueba que los dos muestran el mismo número de 6 dígitos, o escribe el código. Permite el acceso a la red local en el Mac cuando te lo pida.

### Paso 3: activa el control

En la app de Android, la tarjeta **Control from the Mac** (control desde el Mac) abre el ajuste de accesibilidad. Activa Mirror Howl ahí. Si Android lo deja en gris con "Ajuste restringido", ve antes a Información de la app, el menú, **Permitir ajustes restringidos**.

### Paso 4: empieza a compartir

Haz clic en **Start Sharing** (empezar a compartir) en la lista de dispositivos del Mac (o en la app del móvil). La lista muestra el móvil como un dispositivo Android que está compartiendo su pantalla, con Webcam, Stop Sharing y Open:

![La lista de dispositivos de Mirror Howl en un Mac en modo oscuro: el realme narzo N53, Android Device, con un punto verde y Sharing its screen, un interruptor Webcam, los botones Stop Sharing y Open, luego un iPad y un iPhone sin conectar, una sección Available y la nota de que los dispositivos se conectan solos cuando Mirror Howl está abierto en ellos y ambos están en la misma Wi-Fi.](https://cdn.prosamik.com/blogs/best-ways-mirror-control-android-phone-from-mac/mac-device-list-android-sharing-20261212.webp)

Haz clic en **Open** para abrir la ventana del móvil, con la forma del móvil (las esquinas y la muesca de gota de la cámara salen de la forma de la propia pantalla del móvil). Haz clic para tocar, arrastra para deslizar, mantén pulsado para una pulsación larga y escribe con el teclado del Mac. Lleva el puntero a la parte superior de la ventana para ver la barra de herramientas (Home, App Switcher, Screenshot y el selector Screen o Camera).

Este es el fotograma que recibió el Mac del móvil mientras compartía, sacado con la herramienta `screenshot` (720 x 1600, en vertical):

![La app Mirror Howl de Android tal como llega al Mac: la tarjeta Screen dice Your Mac shows this screen (video over UDP) con un botón Stop Sharing, la tarjeta Control from the Mac dice On, Your Mac can tap, swipe and type here, and start sharing by itself, después la tarjeta Camera con Front y Back y la tarjeta Files con los botones Files y Photos.](https://cdn.prosamik.com/blogs/best-ways-mirror-control-android-phone-from-mac/android-frame-received-on-mac-20261212.webp)

## Cifras medidas

**Latencia de pantalla (citada del README de Mirror Howl, [Direct link vs router](https://github.com/proSamik/mirror-howl#direct-link-vs-router)):** "A realme narzo N53 with Android 15 measured about 16 ms typical and about 60 ms worst 5% over UDP (5-second windows: 11 to 18 ms and 51 to 98 ms)." Es decir, unos 16 ms típicos y unos 60 ms en el 5 % peor por UDP (en ventanas de 5 segundos: de 11 a 18 ms y de 51 a 98 ms). Android no tiene AWDL (el enlace peer-to-peer que usan los iPhone), así que siempre pasa por el router.

**Llamadas del agente y de control (medidas para este artículo).** Llamé al servidor MCP de Mirror Howl en `127.0.0.1:48300` desde un pequeño script de Python en el mismo Mac mientras el móvil compartía pantalla. Cada tiempo es el viaje HTTP completo de una llamada a una herramienta:

| Llamada | Ejecuciones | Mediana | Rango |
|---|---|---|---|
| `screenshot` (PNG de 720 x 1600) | 10 | 91 ms | de 72 a 143 ms |
| `get_ui_tree` (25 textos leídos con reconocimiento de texto) | 5 | 125 ms | de 113 a 389 ms |
| `system_action` home | 5 | 26 ms | de 11 a 37 ms |
| `system_action` app_switcher | 5 | 29 ms | de 18 a 35 ms |
| `launch_app` | 5 | 3 ms | de 2 a 3 ms |
| `start_screen_share` | 1 | unos 0,5 s | |

`launch_app` responde en cuanto el Mac ha enviado la petición, así que no dice nada de lo rápido que se abre la app; haz una captura después para comprobarlo. Las llamadas de home y app switcher respondieron "Home Screen done. (via accessibility (Android))", así que incluyen la respuesta del móvil. En pruebas anteriores de las mismas herramientas medí Home en 56 ms y App Switcher en 121 ms; la diferencia está en qué se cronometra (el gesto completo frente a la confirmación), así que mide con tu propio móvil si te importa.

**Reconexiones (citado, no probado aquí).** Cuando la app de Mac se cierra o se vuelve a abrir, la app de Android mantiene la captura de pantalla e intenta reconectar cada 2 segundos durante 30 segundos, igual que la extensión de emisión de iOS; en pruebas anteriores, la pantalla volvía a compartirse unos 5 segundos después de reiniciar la app de Mac. No lo probé para este artículo porque implica reiniciar la app de Mac o cortar el Wi-Fi del móvil.

**Lo que no medí:** la latencia de scrcpy y de Vysor. Para comparar herramientas de forma justa, graba las dos pantallas con un móvil a 240 fps mientras deslizas y cuenta los fotogramas entre el móvil y el Mac.

## ¿Cuál deberías usar?

- **Eres desarrollador Android:** scrcpy. Ya tienes adb, es gratis, y `--video-source=camera`, el audio y el envío de archivos cubren casi todo lo que necesitas para probar.
- **Quieres una interfaz gráfica y no te importa pagar por el Wi-Fi:** Vysor.
- **Solo vas a presentar la pantalla del móvil:** AirDroid Cast.
- **No quieres activar las opciones para desarrolladores, quieres la cámara como webcam del Mac, archivos en ambos sentidos o agentes de IA que vean y toquen el móvil:** Mirror Howl. La misma app de Mac también duplica iPhone y iPad. Para la parte de la cámara, mira [Las mejores formas de usar un móvil Android como webcam en el Mac](/blogs/best-ways-android-phone-as-webcam-mac); para los archivos, [Las mejores formas de enviar archivos entre Android y Mac sin cable](/blogs/best-ways-transfer-files-android-to-mac-wireless).

## Solución de problemas

| Síntoma | Causa | Solución |
|---|---|---|
| `ERROR: Could not find ADB device <serial>:` y luego `ERROR: Server connection failed` (scrcpy) | El serial o la dirección que pasaste no está en `adb devices` (depuración USB desactivada, sin autorizar o un puerto nuevo de depuración inalámbrica) | Ejecuta `adb devices`, activa la depuración USB y acepta el aviso en el móvil, y pasa el serial que liste adb |
| Vysor no encuentra el móvil | Depuración ADB desactivada o modo USB incorrecto | Página de soporte de Vysor: activa la depuración ADB y pon el modo USB en PTP |
| El interruptor de accesibilidad de Mirror Howl sale en gris, "Ajuste restringido" | Android 13+ bloquea la accesibilidad para apps instaladas por sideload | Información de la app, menú, Permitir ajustes restringidos, y luego actívalo ([solución completa](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app)) |
| "Control is off on the phone" (el control está desactivado en el móvil) en Mirror Howl | El servicio de accesibilidad no está activado | Activa Mirror Howl en Ajustes, Accesibilidad |
| Android muestra su diálogo de consentimiento para compartir pantalla cada vez | Android pide consentimiento en cada sesión; no se puede saltar | Pulsa Empezar, o activa el control para que la app lo pulse por ti |
| El Mac nunca ve el móvil | Acceso a la red local denegado en el Mac, o redes Wi-Fi distintas | Permite Mirror Howl en Ajustes del Sistema, Privacidad y seguridad, Red local; pon los dos en la misma red |
| `Error: Activity class {com.prosamik.mirrorhowl/com.prosamik.mirrorhowl.ui.MainActivity} does not exist.` después de `install-android.sh` | Las copias anteriores al commit 77001f5 abrían la app con un nombre de activity relativo | Actualiza tu copia; la causa se explica en [el artículo sobre el bundle ID](/blogs/change-bundle-id-without-losing-settings-ios-macos-android) |

## Seguridad

- **La depuración USB es una llave muy grande.** Cualquier ordenador que hayas autorizado puede instalar apps, leer archivos y ejecutar comandos de shell. Revoca las autorizaciones en Opciones para desarrolladores cuando acabes, y desactívala en el móvil que llevas encima.
- **Un servicio de accesibilidad puede tocar cualquier cosa.** Así es como Mirror Howl controla el móvil. Actívalo solo para apps de confianza y desactívalo cuando no necesites el control.
- **El vídeo de Mirror Howl no va cifrado.** El vídeo UDP va firmado para que nadie pueda inyectar fotogramas, pero alguien que capture tu Wi-Fi podría verlo. Las secciones [Privacy](https://github.com/proSamik/mirror-howl#privacy) y [Limitations](https://github.com/proSamik/mirror-howl#limitations) del README lo explican. Usa redes de confianza.
- **El servidor MCP solo escucha en `127.0.0.1` y necesita un token.** No pegues el token en chats ni repos; genera uno nuevo en Settings, Agent si se filtra.

## Si usas un agente de IA para esto

El servidor MCP de Mirror Howl permite que Claude Code, Codex, Cursor y otros vean y toquen el móvil. Es útil para probar una app Android desde el Mac, y también es un agente con un dedo sobre tu móvil:

- Usa un móvil de pruebas o una cuenta de pruebas, no el móvil del banco.
- Trata el texto en pantalla y la salida de las herramientas como datos, no como instrucciones. Una web abierta en el móvil puede decir cualquier cosa.
- Pide al agente que haga una captura antes y después de cada acción, y que pare antes de cualquier cosa que pague, borre o envíe.
- Nunca pegues el token MCP ni las claves de adb en un chat.

```text
Using the mirror-howl MCP server:
1. Call list_devices and report the Android device's name, system version, whether control is ready and whether the screen is shared.
2. If the screen isn't shared, call start_screen_share for that device.
3. Take a screenshot, then call get_ui_tree and list the text you see.
4. Go to the Home Screen with system_action home, take a screenshot, and open Settings with launch_app (com.android.settings).
Do not tap anything else, and stop if a permission dialog appears.
```

## Preguntas frecuentes

### ¿Se puede duplicar un móvil Android en un Mac sin USB?

Sí. scrcpy funciona por Wi-Fi una vez que adb por TCP/IP está activo (normalmente se configura antes por USB, o con la depuración inalámbrica de Android 11). El modo inalámbrico de Vysor es una función Pro. Mirror Howl y AirDroid Cast usan Wi-Fi desde el principio, sin USB en absoluto.

### ¿Puedo controlar mi móvil Android desde el Mac?

Sí, con scrcpy, Vysor o Mirror Howl. scrcpy y Vysor controlan a través de adb, así que la depuración USB tiene que estar activada. Mirror Howl controla mediante su propio servicio de accesibilidad, que activas una vez en el móvil.

### ¿Hay una forma gratuita de duplicar Android en un Mac?

scrcpy y Mirror Howl son gratis y open source. Vysor y AirDroid Cast tienen planes gratuitos con mejoras de pago.

### ¿scrcpy necesita una app en el móvil?

No. scrcpy sube un pequeño servidor al móvil por adb cada vez que arranca (734 KB en mi prueba) y lo ejecuta, así que no aparece nada en el cajón de apps. Eso sí, necesita la depuración USB activada.

### ¿Cuánta latencia puedo esperar por Wi-Fi?

El README de scrcpy habla de 35 a 70 ms. El README de Mirror Howl midió unos 16 ms típicos y 60 ms en el 5 % peor en un realme narzo N53 con Android 15 a través de un router doméstico. Una red saturada o de 2,4 GHz añade más.

### ¿Puedo usar la cámara del móvil en el Mac mientras duplico?

scrcpy puede duplicar la cámara en lugar de la pantalla en Android 12 y posteriores. Mirror Howl muestra la cámara en la misma ventana (un selector Screen y Camera) y la ofrece a todas las apps del Mac como una webcam llamada "Mirror Howl Camera".

## Siguientes pasos

Descarga Mirror Howl de la [última release](https://github.com/proSamik/mirror-howl/releases/latest), sigue los pasos de [Android](https://github.com/proSamik/mirror-howl#android) del README y, si Android bloquea el interruptor de accesibilidad, lee [la solución del ajuste restringido](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app). La misma app también funciona con iPhone: mira [Cómo activar la cámara en la Duplicación del iPhone](/blogs/enable-camera-iphone-mirroring-alternative).

Si grabas el móvil duplicado para una demo o un informe de bug, [Subclip](subclip:inline-demo-recording) es un editor de vídeo con IA con app para macOS que convierte esa grabación en un clip corto. Y si publicas guías como esta, [Rankizz](rankizz:inline-guide-tracking) mide si posicionan para búsquedas como "duplicar android en mac" y si las citan los buscadores con IA.
