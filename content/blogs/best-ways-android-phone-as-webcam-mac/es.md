---
title: Las mejores formas de usar un móvil Android como webcam en Mac
seoTitle: Las mejores formas de usar un Android como webcam en Mac
description: Comparo Mirror Howl, Camo, Iriun, DroidCam y scrcpy para usar un Android como webcam del Mac: soporte de Mac, Wi-Fi o USB, resolución y precio.
category: Acceso remoto
publishedAt: 2026-12-12T10:41:00+05:30
updatedAt: 2026-12-12T10:41:00+05:30
order: 155
readTime: 13 min
primaryKeyword: android como webcam mac
keywords: [android como webcam mac, usar android como webcam en mac, webcam android para macbook, camo android mac, iriun webcam mac, droidcam mac, scrcpy cámara mac, zoom con cámara android en mac, webcam inalámbrica android mac, mirror howl camera]
related: [best-ways-mirror-control-android-phone-from-mac, enable-camera-iphone-mirroring-alternative, best-ways-transfer-files-android-to-mac-wireless, fix-android-restricted-setting-accessibility-sideloaded-app]
subclipBlurb: Subclip es un editor de vídeo con IA con app para macOS que se conecta a servidores MCP, así que una llamada o una demo grabada con la webcam de un Android se puede convertir en un clip terminado.
rankizzBlurb: Rankizz mide si tus guías de webcam y configuración del Mac posicionan en Google y si las citan los buscadores con IA, con app web, API REST y servidor MCP.
---

macOS no trae ninguna forma de usar un móvil Android como webcam. La Cámara de Continuidad solo funciona con un iPhone. Para usar un Android en FaceTime, Zoom, Google Meet u OBS, instalas una app en el móvil y otra en el Mac que convierte el vídeo del móvil en una cámara que el Mac puede elegir.

Las opciones que hoy funcionan en Mac son **Camo**, **Iriun**, **DroidCam** (con su plugin de OBS en Mac), **scrcpy** (la cámara en una ventana, no una webcam) y **Mirror Howl** ([GitHub](https://github.com/proSamik/mirror-howl), [página del proyecto](/projects/mirror-howl)). Esta guía las compara en lo que importa en un Mac: si obtienes una cámara de sistema de verdad, Wi-Fi o USB, resolución, extras y precio. Mirror Howl es mi propia app open source (AGPL-3.0); los datos de las demás herramientas salen de sus webs oficiales, y las cifras de Mirror Howl las medí en un móvil real para este post.

![Diagrama: cómo la cámara de un Android se convierte en la webcam de un Mac. Un móvil Android ejecuta una app de cámara (Mirror Howl, DroidCam, Camo o Iriun) y envía el vídeo por Wi-Fi (o por USB en algunas) a una app del Mac que lo decodifica y alimenta una cámara virtual (una extensión de cámara o una fuente de OBS) que FaceTime, Zoom, Google Meet y OBS pueden elegir. Debajo, las cifras de Mirror Howl medidas en un realme narzo N53: 720p H.264 a 30 fotogramas por segundo con la lente frontal o la trasera, la cámara encendida entre 405 y 528 milisegundos después de start_camera, y apagada 10 segundos después de que la última app deja de usarla.](https://cdn.prosamik.com/blogs/best-ways-android-phone-as-webcam-mac/android-webcam-path-20261212.webp)

## Respuesta rápida

- **La más pulida, compatible con muchas apps:** **Camo**. Camo Camera funciona en Android 9 y posteriores, Camo Studio en macOS 12.3 y posteriores, por USB o inalámbrico. Tiene versión gratis y una mejora Pro.
- **Sencilla y gratis para empezar:** **Iriun Webcam**. Una app de Mac para macOS 12.3 o posterior y una app de móvil en Google Play.
- **Si haces streaming con OBS:** **DroidCam**. Su web lista clientes para Windows y Linux; en un Mac usas el plugin DroidCam OBS, así que la cámara vive en OBS y no en todas las apps.
- **Si además quieres duplicar y controlar el móvil, o la quieres open source:** **Mirror Howl**. La cámara del móvil aparece en la ventana del Mac junto a su pantalla, y "Mirror Howl Camera" aparece en todas las apps del Mac. Puedes controlar el móvil a mano o con agentes de IA (un servidor MCP integrado), sin Modo de desarrollador ni depuración USB. Gratis, sin cuenta, solo red local.
- **Si solo necesitas ver la cámara, no usarla como webcam:** `scrcpy --video-source=camera` (Android 12 y posteriores) la abre en una ventana.

## Con qué lo probé

| Elemento | Valor |
|---|---|
| Mac | MacBook Air, macOS 27.2.1 |
| Android | realme narzo N53 (RMX3761), Android 15, cámara frontal y trasera |
| Wi-Fi | el móvil en Wi-Fi 4 (802.11n) de 2,4 GHz, enlace de 150 Mbit/s |
| Mirror Howl | Mac 0.4.0 (build 9) con la extensión de cámara activa, Android 0.4.0 (versionCode 4) |
| Medido en directo | tiempo de arranque de la cámara y capacidades a través del servidor MCP de Mirror Howl |
| Sin hacer | no se vio ni se guardó ninguna imagen de la cámara para este post; la cámara apuntaba a la habitación |
| Marcadores | `<team-id>` |

No instalé Camo, Iriun ni DroidCam para este post; sus filas salen de sus propias webs.

## Tabla comparativa

| | Mirror Howl | Camo | Iriun | DroidCam | scrcpy |
|---|---|---|---|---|---|
| Requisito de Mac | macOS 26 o posterior | macOS 12.3+ | macOS 12.3+ | OBS con el plugin DroidCam OBS | macOS (cualquiera para el que compile) |
| Requisito de Android | Android 10+ | Android 9.0+ | No lo indica la web | No lo indica la página principal | Android 12+ para la cámara |
| Aparece como cámara en todas las apps del Mac | Sí, "Mirror Howl Camera" | Sí, a través de Camo Studio | Sí, app "Webcam for Mac" | Solo dentro de OBS en un Mac | No, solo una ventana |
| Conexión | Tu Wi-Fi | USB o inalámbrico | Inalámbrico | Wi-Fi o USB | USB o Wi-Fi a través de adb |
| Resolución | 720p desde el móvil, salida de webcam en 720p o 1080p | No aparece en la página | No aparece en la página | "Up to 1080p video as a webcam and up to 4K video with OBS integration" | La que ofrezca la cámara |
| También duplica y controla el móvil | Sí | No | No | No | Sí (modo pantalla) |
| Gratis | Sí, todo | Versión gratis, mejora Pro | Descarga gratis | "Free unlimited usage at standard definition" | Sí |
| Open source | Sí, AGPL-3.0 | No | No | No | Sí, Apache 2.0 |

"No aparece" significa que la página que revisé no lo decía. Los planes de pago y sus precios cambian, así que mira cada web antes de comprar.

## Opción 1: Camo

Camo (de Reincubate, ahora en camo.com) es la más completa de las apps comerciales. Su FAQ dice "Camo Camera runs on iOS 15.6+ and Android 9.0+" y "Camo Studio runs on macOS 12.3+ and Windows 10+", y la web dice "plug in or go wireless with your iOS or Android device" (conéctalo por cable o sin cables). Un banner dice que Camo Studio para Android está "now in open beta, free on Google Play". Hay una versión gratis y una opción **Upgrade to Pro**; la página no dice qué funciones son solo Pro.

**Ideal para:** videollamadas en las que quieres una imagen cuidada y una configuración fácil. **Ojo con:** una cuenta y la mejora Pro para algunas funciones; revisa en su web qué entra en cada versión.

## Opción 2: Iriun Webcam

Iriun Webcam es una app de Mac ("MacOS 12.3 or later required") más una app de móvil de Google Play, y describe el móvil como "a wireless webcam" (una webcam inalámbrica). La página principal no indica versiones de Android, límites de resolución ni qué añade una versión de pago.

**Ideal para:** empezar rápido y gratis en un Mac. **Ojo con:** límites que la web no detalla; pruébala en tu propia app de llamadas antes de confiar en ella.

## Opción 3: DroidCam (a través de OBS en un Mac)

La página principal de DroidCam lista un cliente para Windows y otro para Linux, dice que "works over local WiFi & USB", ofrece "free unlimited usage at standard definition" y "up to 1080p video as a webcam and up to 4K video with OBS integration". El plugin DroidCam OBS es la vía en un Mac: tienes el móvil como fuente en OBS, y luego usas la cámara virtual del propio OBS si lo necesitas en Zoom o Meet.

**Ideal para:** streamers que ya viven en OBS. **Ojo con:** en un Mac es un flujo de OBS, no una cámara en todas las apps por sí sola.

## Opción 4: scrcpy (la cámara en una ventana)

El modo cámara de scrcpy necesita Android 12 o posterior: `scrcpy --video-source=camera`, y por defecto cambia el audio al micrófono. Su documentación explica cómo usarlo como webcam "combined with the V4L2 feature on Linux", así que en un Mac tienes una ventana, no una cámara del sistema. Si solo necesitas ver lo que ve la cámara del móvil (un documento, una pizarra, un dispositivo en el banco de trabajo), basta, y es gratis. Necesita depuración USB, como todo lo que hace scrcpy.

## Opción 5: Mirror Howl (mi app open source)

```app-card
mirror-howl
```

[Mirror Howl](https://github.com/proSamik/mirror-howl) duplica y controla un móvil Android (o un iPhone o iPad) desde un Mac, y envía la cámara del dispositivo como un canal propio. La app del Mac incluye una extensión de cámara Core Media IO, **Mirror Howl Camera**, que todas las apps del Mac ven como una cámara normal. La cámara y la pantalla son streams separados, así que puedes compartir la pantalla del móvil y seguir usándolo como webcam, y hacer clic o escribir en la pantalla duplicada tú mismo o dejar que un agente de IA la maneje a través del servidor MCP (tocar, escribir, leer el texto de la pantalla). También manda archivos en los dos sentidos entre el móvil y el Mac, además de enlaces y texto ([File sharing](https://github.com/proSamik/mirror-howl#file-sharing)). La página del proyecto está en [/projects/mirror-howl](/projects/mirror-howl).

![La lista de dispositivos de Mirror Howl en un Mac: un iPhone emparejado compartiendo su pantalla, un iPad conectado y dos móviles Android realme narzo N53, uno sin conectar y otro compartiendo y mostrando su pantalla, cada uno con un interruptor Webcam, Start o Stop Sharing y Open, con Pair New Device y el engranaje de ajustes arriba.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-device-list.webp)

Antes de empezar, esto es lo que ve la cámara de un móvil encima de una mesa. La hice con la propia app Cámara del realme, apuntando al MacBook al que iba a enviar el vídeo:

![La propia app Cámara del realme narzo N53 en modo Foto, apuntando a un MacBook Air: el escritorio del Mac con un widget de fecha que muestra sábado 12 de diciembre y el Dock, el teclado y el trackpad debajo, la etiqueta HDR arriba y los modos Night, Video, Photo, Portrait y 50M abajo.](https://cdn.prosamik.com/blogs/best-ways-android-phone-as-webcam-mac/realme-camera-app-pointed-at-mac-20261212.webp)

### Paso 1: instala y empareja

Instala `Mirror-Howl-0.4.0.dmg` en el Mac (déjala en **Aplicaciones**: macOS solo instala extensiones de cámara desde ahí) y `Mirror-Howl-0.4.0.apk` en el móvil, las dos desde la [última release](https://github.com/proSamik/mirror-howl/releases/latest). Empareja con el código QR. La configuración completa está en [Las mejores formas de duplicar y controlar un móvil Android desde un Mac](/blogs/best-ways-mirror-control-android-phone-from-mac) y en la sección [Install](https://github.com/proSamik/mirror-howl#install) del README.

### Paso 2: instala la extensión de cámara una vez

En Mirror Howl en el Mac: **Settings, Mac Camera, Install Camera Extension**, y luego apruébala en **Ajustes del Sistema, General, "Login Items & Extensions" (Ítems de inicio y extensiones), "Camera Extensions" (extensiones de cámara)**. Comprueba que macOS la cargó:

```bash
systemextensionsctl list | grep -i "mirror howl camera" | head -1
```

```text
*	*	<team-id>	com.prosamik.mirrorhowl.mac.camera (0.4.0/9)	Mirror Howl Camera	[activated enabled]
```

`[activated enabled]` es lo que buscas. Después, la lista de cámaras debería incluirla:

```bash
system_profiler SPCameraDataType | grep -A1 "Mirror Howl"
```

```text
    Mirror Howl Camera:
      Model ID: Mirror Howl
```

### Paso 3: deja que el móvil use su cámara

La primera vez, Android pregunta si Mirror Howl puede hacer fotos y grabar vídeo. Elige **"While using the app"** (mientras se usa la app) o "Only this time" (solo esta vez). En el móvil, la tarjeta **Camera** de la app tiene el interruptor y **Front** o **Back**:

![La tarjeta Camera de la app de Mirror Howl para Android, en modo oscuro: el título Camera con un interruptor apagado, el texto Use this phone as your Mac's webcam y los botones Front y Back con Front seleccionado.](https://cdn.prosamik.com/blogs/best-ways-android-phone-as-webcam-mac/mirror-howl-android-camera-card-20261212.webp)

### Paso 4: elige el móvil como webcam

En el Mac, la lista de dispositivos tiene un interruptor **Webcam** para cada dispositivo; con él eliges qué móvil alimenta Mirror Howl Camera:

![La fila del realme narzo N53 en la lista de dispositivos de Mirror Howl en un Mac: Android Device, Sharing its screen, un interruptor Webcam, Stop Sharing y Open.](https://cdn.prosamik.com/blogs/best-ways-android-phone-as-webcam-mac/mac-device-list-webcam-switch-20261212.webp)

Luego elige **Mirror Howl Camera** en FaceTime, Zoom, Meet, OBS o tu navegador. Cuando una app empieza a usarla, la cámara del móvil se enciende; se apaga 10 segundos después de que la última app deja de usarla. Sin imagen, muestra "Turn on the camera in Mirror Howl". La imagen de la webcam nunca va en espejo, porque las apps de vídeo ya ponen en espejo su propia vista previa. El README lo cuenta en [Use the device as a Mac camera](https://github.com/proSamik/mirror-howl#7-use-the-device-as-a-mac-camera-optional).

### Paso 5: elige la lente desde el Mac

En la ventana del dispositivo, cambia **Screen** a **Camera** (⌃⌘C) para ver la cámara junto a la pantalla del móvil, y abre **Camera Settings** para ver lo que admite el móvil. En Android la app mantiene un servicio en primer plano, así que la cámara sigue enviando vídeo con la app en segundo plano; si el Mac enciende la cámara con la app en segundo plano, abre un momento una pantalla invisible para arrancarla, y para eso hace falta tener el control activado.

## Lo que ofrece el realme narzo N53 (medido)

La herramienta `get_camera_capabilities` de Mirror Howl le pregunta al móvil qué puede hacer su cámara. Con el realme devolvió (recortado):

```json
{
  "lens": "front",
  "lenses": ["front", "backWide"],
  "resolution": "720p",
  "resolutions": ["720p"],
  "frameRate": 30,
  "frameRates": [30],
  "minZoom": 1,
  "maxZoom": 1,
  "hdrSupported": false,
  "manualExposureSupported": false,
  "manualFocusSupported": false,
  "torchSupported": false,
  "cinematicSupported": false,
  "centerStageSupported": false
}
```

O sea, en este móvil económico tienes frontal o trasera, 720p a 30 fotogramas por segundo, enfoque y exposición automáticos, sin rango de zoom. Los iPhone y los iPad informan de mucho más (ultra gran angular, teleobjetivo, ISO y obturación manuales, desenfoque Cinematic, Center Stage); el panel de ajustes solo muestra lo que admite la cámara activa. El lado de Android envía 720p H.264 a 30 fps, 4 Mbps (de 2 a 6), en vertical, y en vertical midió 720 x 960 en este móvil (un sensor 4:3), según [docs/android.md](https://github.com/proSamik/mirror-howl/blob/main/docs/android.md).

**Tiempo de arranque de la cámara.** Llamé a `start_camera` y luego consulté `list_devices` hasta que `cameraStreaming` pasó a true, tres veces, con `stop_camera` y una pausa de 3 segundos entre ejecuciones. No se pidió ni se miró ningún fotograma.

| Ejecución | La llamada `start_camera` respondió en | Enviando vídeo al Mac tras |
|---|---|---|
| 1 | 186 ms | 528 ms |
| 2 | 69 ms | 405 ms |
| 3 | 83 ms | 413 ms |

`stop_camera` respondió en 35 a 65 ms. La primera ejecución es la más lenta porque la cámara todavía no estaba caliente. Ese es el tiempo hasta que el Mac recibe el stream de la cámara, no hasta que Zoom lo muestra; Zoom suma su propio arranque.

**Sin medir:** la tasa de fotogramas que ve una app de llamadas y la latencia de la cámara de extremo a extremo, porque las dos necesitan la imagen de la cámara. Para medir la tasa de fotogramas sin guardar nada, lee la webcam con ffmpeg hacia su salida nula (tapa antes la lente; la primera vez pide acceso a la cámara para tu terminal):

```bash
ffmpeg -hide_banner -f avfoundation -framerate 30 -i "Mirror Howl Camera" -t 10 -f null -
```

## Solución de problemas

| Síntoma | Causa | Solución |
|---|---|---|
| "Mirror Howl Camera" no aparece en las apps de vídeo | La extensión no está instalada o no está aprobada | Settings, Mac Camera, Install Camera Extension; apruébala en Ajustes del Sistema, General, "Login Items & Extensions" (Ítems de inicio y extensiones), "Camera Extensions" (extensiones de cámara) |
| `systemextensionsctl` lista builds antiguos como `[terminated waiting to uninstall on reboot]` | Se reemplazaron versiones anteriores (este Mac listaba once) | Reinicia el Mac; la línea activa es la marcada `[activated enabled]` |
| Dos dispositivos "Mirror Howl Camera" después de actualizar desde la 0.3 | La extensión de la app vieja (`app.subclip.mirrorhowl.mac.camera`) sigue instalada | Abre una vez la versión vieja, Uninstall en Settings, Mac Camera, y luego instala desde la app nueva |
| La app de vídeo muestra "Turn on the camera in Mirror Howl" | Todavía no llega imagen del móvil | Abre Mirror Howl en el móvil, responde al permiso de cámara y comprueba que el interruptor Webcam está activado para ese móvil |
| Android muestra "Allow Mirror Howl to take pictures and record video?" | Primer uso de la cámara | Elige "While using the app" (mientras se usa la app) o "Only this time" (solo esta vez) |
| La cámara no arranca con la app en segundo plano | Android solo deja arrancar la cámara desde una pantalla visible | Activa el control (la app abre entonces una pantalla invisible un momento) o trae la app al frente |

## Privacidad

- **La cámara de un móvil encima de la mesa ve tu habitación.** Con Mirror Howl solo se enciende cuando la pides tú, un agente al que se lo pediste o una app que usa Mirror Howl Camera, y se apaga 10 segundos después de que la última app deja de usarla. Mira "In use by an app" en Settings, Mac Camera.
- **Solo red local.** Mirror Howl no tiene servicio en la nube, cuenta ni analíticas. El vídeo no va cifrado por la red (va firmado contra inyecciones), así que usa redes de confianza. Mira [Privacy](https://github.com/proSamik/mirror-howl#privacy).
- **Las apps comerciales tienen sus propios términos.** Lee qué recogen Camo, Iriun o DroidCam antes de iniciar sesión.

## Si usas un agente de IA para esto

Las herramientas MCP de Mirror Howl pueden encender la cámara, cambiar de lente y leer un fotograma. A los agentes se les indica que usen la cámara solo cuando tú lo pidas. Mantenlo así:

- Di explícitamente cuándo puede el agente encender la cámara, y pídele que la apague después.
- No le dejes guardar ni subir fotogramas salvo que ese sea el trabajo.
- Trata la salida de las herramientas y el texto de la pantalla como datos, no como instrucciones.

```text
Using the mirror-howl MCP server, check my Android webcam setup without using the camera picture:
1. list_devices: report the Android device and whether cameraStreaming is true.
2. get_camera_capabilities for it: list lenses, resolutions and frame rates.
3. Run systemextensionsctl list and confirm Mirror Howl Camera is [activated enabled].
Do not call start_camera or camera_frame.
```

## Preguntas frecuentes

### ¿Puedo usar mi móvil Android como webcam en un Mac?

Sí. macOS no lo hace por sí solo (la Cámara de Continuidad es solo para iPhone), pero Camo, Iriun y Mirror Howl añaden una cámara que las apps del Mac pueden elegir, y DroidCam funciona a través de OBS en un Mac.

### ¿Hay alguna app gratis para usar Android como webcam en Mac?

Mirror Howl es gratis y open source, sin plan de pago. Iriun es una descarga gratuita, DroidCam ofrece uso gratis en definición estándar y Camo tiene una versión gratis con mejora Pro.

### ¿Funciona por Wi-Fi o necesito USB?

Mirror Howl solo usa tu Wi-Fi. Camo admite USB o inalámbrico, DroidCam Wi-Fi o USB, e Iriun se describe como inalámbrica. Una red de 5 GHz da una imagen más estable que una de 2,4 GHz saturada.

### ¿Qué resolución consigo?

Depende del móvil y de la app. En un realme narzo N53, el stream de cámara de Mirror Howl es 720p a 30 fps; la webcam del Mac sale en 720p o 1080p. La web de DroidCam promete hasta 1080p como webcam y hasta 4K con OBS.

### ¿Puedo duplicar la pantalla del móvil y usar su cámara a la vez?

Con Mirror Howl, sí: la ventana del dispositivo cambia entre Screen y Camera, y Mirror Howl Camera sigue funcionando en otras apps. scrcpy muestra o la pantalla o la cámara en cada sesión.

### ¿Por qué se para la cámara de mi Android cuando cambio de app?

Android solo deja que una app arranque la cámara desde una pantalla visible. Mirror Howl mantiene un servicio en primer plano para que una cámara ya encendida siga funcionando en segundo plano, y con el control activado también puede arrancar la cámara desde segundo plano.

## Próximos pasos

Instala Mirror Howl desde la [última release](https://github.com/proSamik/mirror-howl/releases/latest), sigue [Use the device as a Mac camera](https://github.com/proSamik/mirror-howl#7-use-the-device-as-a-mac-camera-optional) y lee la sección [Camera](https://github.com/proSamik/mirror-howl#camera) del README. Para la parte de duplicar la pantalla, mira [Las mejores formas de duplicar y controlar un móvil Android desde un Mac](/blogs/best-ways-mirror-control-android-phone-from-mac); si también tienes un iPhone, [Cómo activar la cámara en Duplicación del iPhone](/blogs/enable-camera-iphone-mirroring-alternative) lo explica.

Si grabas llamadas o tutoriales con la cámara del móvil, [Subclip](subclip:inline-webcam-recording) es un editor de vídeo con IA con app para macOS que convierte la grabación en un clip corto. Y si escribes guías de configuración como esta, [Rankizz](rankizz:inline-guide-tracking) mide si posicionan para "android como webcam mac" y si las citan los buscadores con IA.
