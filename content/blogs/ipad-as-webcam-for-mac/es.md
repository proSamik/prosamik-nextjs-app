---
title: Cómo usar un iPad como webcam del Mac
seoTitle: Cómo usar un iPad como webcam del Mac (sin Continuity Camera)
description: Continuity Camera solo funciona con iPhone. Así puedes usar un iPad como webcam del Mac con Mirror Howl o Camo, y esto es lo que pasó con EpocCam.
category: Acceso remoto
publishedAt: 2026-12-12T11:10:00+05:30
updatedAt: 2026-12-12T11:10:00+05:30
order: 174
readTime: 12 min
primaryKeyword: ipad como webcam para mac
keywords: [ipad como webcam para mac, usar la cámara del ipad en el mac, ipad continuity camera, ipad como webcam zoom mac, ipad como webcam facetime mac, camo ipad webcam, epoccam descatalogado, mirror howl cámara, extensión de cámara ipad mac, app webcam ipad gratis]
related: [enable-camera-iphone-mirroring-alternative, ipad-app-app-store-guide, test-iphone-app-from-mac-debug-api-devicectl, fix-android-restricted-setting-accessibility-sideloaded-app]
subclipBlurb: Subclip es un editor de vídeo con IA con app para macOS, así que una llamada o una demo grabada con la webcam del iPad se puede convertir en un clip corto.
rankizzBlurb: Rankizz mide si tus guías de Apple y de acceso remoto posicionan en Google y si las citan los buscadores con IA, con app web, API REST y servidor MCP.
---

No puedes usar un iPad con Continuity Camera de Apple: los requisitos de Apple solo incluyen modelos de iPhone (iPhone XR o posterior con iOS 16). Para usar un iPad como webcam del Mac necesitas una app que envíe la cámara del iPad al Mac y cree ahí una cámara virtual. Hoy funcionan dos: Mirror Howl ([GitHub](https://github.com/proSamik/mirror-howl), [página del proyecto](/projects/mirror-howl)), que instala en el Mac un dispositivo "Mirror Howl Camera" que cualquier app puede elegir, y Camo, que envía la cámara del iPad a Camo Studio en el Mac. EpocCam, que antes era la respuesta habitual, lo ha descatalogado Elgato.

Mirror Howl es mi propia app open source (AGPL-3.0), así que lee la comparación teniéndolo en cuenta. Además de la webcam, duplica el iPad en el Mac para que lo controles con el ratón y el teclado o mediante agentes de IA, y la cámara sigue funcionando mientras la pantalla está duplicada, algo que la Duplicación del iPhone de Apple no permite en el iPhone. Escribí esto con un iPad Pro conectado a mi Mac a través de ella, y lo que cuento de Camo y EpocCam se limita a lo que dicen sus propias webs y páginas de ayuda.

![Diagrama: qué herramientas pueden usar la cámara de un iPad como webcam del Mac. Desde la cámara frontal del iPad: Continuity Camera, no, solo iPhone; la app Mirror Howl del iPad hacia su extensión de cámara en el Mac; Camo Camera en el iPad hacia Camo Studio en el Mac; y EpocCam, descatalogado por Elgato. Mirror Howl y Camo llevan a FaceTime, Zoom, Meet y OBS, donde eliges Mirror Howl Camera o Camo.](https://cdn.prosamik.com/blogs/ipad-as-webcam-for-mac/ipad-webcam-paths-20261212.webp)

## Respuesta rápida

1. **Continuity Camera no lo hace.** Es solo para iPhone. No hay ningún ajuste del iPad que activar.
2. **Con Mirror Howl (gratis, open source):** instala la app de Mac desde la [última release](https://github.com/proSamik/mirror-howl/releases/latest), instala la app de iPad desde [TestFlight](https://testflight.apple.com/join/3zDd4t7f), emparéjalas y luego, en la app de Mac, abre **Settings, Mac Camera, Install Camera Extension** y apruébala en Ajustes del Sistema. Elige **Mirror Howl Camera** en FaceTime, Zoom, Meet u OBS. La [página del proyecto Mirror Howl](/projects/mirror-howl) tiene capturas, funciones y todas las descargas en un solo sitio.
3. **Con Camo:** instala Camo Camera en el iPad y Camo Studio en el Mac, conéctalos por USB o Wi-Fi y elige Camo como cámara. El plan gratuito llega hasta 720p.
4. **Deja la app del iPad abierta mientras emite,** pon el iPad de pie y enchúfalo en las llamadas largas.

## Con qué lo probé

| Elemento | Valor |
|---|---|
| Mac | MacBook Air (M2), macOS 27.2.1 |
| iPad | iPad Pro (`iPad16,3`), iPadOS 27.2.1, app Mirror Howl emparejada y conectada |
| App de Mac | Mirror Howl 0.4.0 (build 9), extensión de cámara `com.prosamik.mirrorhowl.mac.camera` 0.4.0 |
| También en el Mac | FaceTime HD Camera (integrada), OBS Virtual Camera |
| No probado por mí | Camo, EpocCam (datos de sus páginas oficiales) |

No capturé ni guardé ninguna imagen de cámara para este post; las capturas solo muestran pantallas de apps.

## Por qué el iPad no es una Continuity Camera

La página de Continuity Camera de Apple pone como requisitos iOS 16 o posterior, "iPhone XR or later (all iPhone models introduced in 2018 or later)", y macOS Ventura 13 o posterior. No hay ningún modelo de iPad en la lista, y la función no existe en iPadOS.

Lo puedes ver en el Mac. Con el iPad Pro en la mesa, conectado al Mac mediante Mirror Howl, estas eran todas las cámaras que conocía macOS:

```bash
system_profiler SPCameraDataType | grep -E "^    [A-Za-z].*:$|Model ID"
```

```text
    FaceTime HD Camera:
      Model ID: FaceTime HD Camera
    OBS Virtual Camera:
      Model ID: OBS Camera Extension
    Mirror Howl Camera:
      Model ID: Mirror Howl
```

Ninguna "iPad Camera". La cámara del iPad solo llega a las apps del Mac a través de una cámara virtual, aquí Mirror Howl Camera. (Cuando hay un iPhone cerca y es compatible, Continuity Camera añade una entrada como `iPhone Camera`; en esta prueba el iPhone no aparecía.)

Sidecar tampoco ayuda: usa el iPad como segunda pantalla del Mac, no como cámara, y la página de Continuity Camera de Apple dice que tu Mac no puede estar usando Sidecar para usar Continuity Camera de forma inalámbrica.

## Opción 1: Mirror Howl (open source)

```app-card
mirror-howl
```

Mirror Howl es una app de Mac con apps complementarias para iPhone, iPad y Android. Duplica el dispositivo en una ventana del Mac, te deja controlarlo y envía la cámara del dispositivo como un canal propio. En el Mac, una extensión de cámara de Core Media IO convierte ese stream en una webcam llamada **Mirror Howl Camera** que cualquier app puede seleccionar. Fuera de las llamadas, la misma app te deja manejar el iPad desde el Mac con clics y teclado, o dárselo a un agente de IA mediante su servidor MCP para que toque, escriba y lea lo que hay en pantalla (el control necesita el Modo de desarrollador en el iPad, mira [Set up fast touch](https://github.com/proSamik/mirror-howl#set-up-fast-touch-iphone-and-ipad); la webcam no), y mueve archivos en los dos sentidos: suéltalos en la ventana del iPad, o usa **Compartir, Mirror Howl** en el iPad para enviarlos al Mac. Todo se queda en tu red local: el iPhone y el iPad se conectan al Mac por un enlace Wi-Fi directo peer-to-peer (el mismo que usa AirDrop), sin cuenta y sin nube.

![Un iPad Pro duplicado en un Mac en una ventana de Mirror Howl con forma de iPad y un marco negro fino, mostrando la app Calculadora en horizontal, y la barra de herramientas de la ventana arriba a la derecha: Home, App Switcher, Spotlight, Rotate, Screenshot, el interruptor Screen y Camera y un menú de más opciones.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-ipad-window.webp)

Requisitos según el README: un Mac con macOS 26 o posterior y un iPad con iPadOS 26 o posterior. Deja la app de Mac en /Applications: macOS solo instala extensiones del sistema desde ahí.

### Paso 1: Instala la app de Mac

Descarga `Mirror-Howl-<version>.dmg` desde la [última release](https://github.com/proSamik/mirror-howl/releases/latest), ábrelo y arrastra Mirror Howl a **Aplicaciones**. Está firmada con Developer ID y notarizada por Apple. Permite el acceso a la **Red local** cuando te lo pida. La sección [Install](https://github.com/proSamik/mirror-howl#install) del README tiene los detalles y los checksums.

### Paso 2: Instala la app de iPad y empareja

Únete a la beta de TestFlight en el iPad en [testflight.apple.com/join/3zDd4t7f](https://testflight.apple.com/join/3zDd4t7f) (instala antes TestFlight desde el App Store), o instala por sideload el `.ipa` de la misma release. Abre la app y empareja: escanea el código QR de la ventana **Pair New Device** del Mac, o toca tu Mac en la app y haz clic en **Allow** en el Mac después de comprobar que los dos muestran el mismo número. Mira [Pair](https://github.com/proSamik/mirror-howl#4-pair).

Una vez emparejada, la app del iPad muestra el Mac como conectado y tiene una tarjeta **Camera** con **Send camera to the Mac** y **Front** y **Back**:

![La app Mirror Howl en un iPad Pro, en modo oscuro: el Mac emparejado (nombre pixelado) aparece como Paired, connected, con Forget; una sección Screen con Stop Sharing; una sección Camera con Send camera to the Mac desactivado y los botones Front y Back con Front seleccionado; la nota The camera streams only while this app is open; una fila Files; y Everything stays on your local network.](https://cdn.prosamik.com/blogs/ipad-as-webcam-for-mac/mirror-howl-ipad-app-live-20261212.webp)

No tienes que activar la cámara aquí para la webcam: el Mac la pide cuando una app de vídeo empieza a usar Mirror Howl Camera.

### Paso 3: Instala la extensión de cámara en el Mac

1. En Mirror Howl, abre **Settings** (⌘,), luego **Mac Camera**, y haz clic en **Install Camera Extension**.
2. Apruébala en **Ajustes del Sistema, General, Ítems de inicio y extensiones, Extensiones de cámara**.
3. Comprueba que se ha cargado:

```bash
systemextensionsctl list | grep -i "mirror howl"
```

```text
*	*	<team-id>	com.prosamik.mirrorhowl.mac.camera (0.4.0/9)	Mirror Howl Camera	[activated enabled]
		<team-id>	app.subclip.mirrorhowl.mac.camera (0.3.3/9)	Mirror Howl Camera	[terminated waiting to uninstall on reboot]
```

La que cuenta es `[activated enabled]`. Recorté la lista: mi Mac también mostraba seis builds antiguas de antes del cambio de ID de la app, todas `terminated waiting to uninstall on reboot`, que desaparecen al reiniciar.

La página de ajustes muestra el estado y qué dispositivo está enviando:

![Los ajustes Mac Camera de Mirror Howl en modo oscuro: Use iPhone or iPad as Mac camera activado, Camera extension Active, In use by an app No, un menú Picture from para elegir el dispositivo, Sending now iPhone, y los botones Install Camera Extension (atenuado) y Uninstall, con una nota que dice que la cámara del dispositivo se enciende cuando una app empieza a usar Mirror Howl Camera y se apaga 10 segundos después de que la última app deje de usarla.](https://cdn.prosamik.com/blogs/ipad-as-webcam-for-mac/mirror-howl-mac-camera-live-20261212.webp)

En mi Mac ponía **Sending now: iPhone**, porque también había un iPhone conectado. Con varios dispositivos, elige el iPad en **Picture from**. Si solo está conectado el iPad, es el que se usa.

### Paso 4: Elige Mirror Howl Camera en tu app de vídeo

En FaceTime, elige **Vídeo** en la barra de menús y selecciona **Mirror Howl Camera**. En Zoom, Meet, Teams o un navegador, elígela en los ajustes de cámara de la app; en OBS, añade una fuente Video Capture Device. El README describe lo que pasa después en [Use the device as a Mac camera](https://github.com/proSamik/mirror-howl#7-use-the-device-as-a-mac-camera-optional):

- Cuando una app empieza a usar Mirror Howl Camera, la cámara frontal del iPad se enciende.
- Se apaga 10 segundos después de que la última app deje de usarla.
- Mientras no hay imagen, la webcam muestra "Turn on the camera in Mirror Howl".
- La imagen nunca se invierte, porque las apps de vídeo ya invierten su propia vista previa.
- La salida es de 720p o 1080p.

### Paso 5: Cambia de lente y los ajustes de cámara desde el Mac

La ventana Camera Settings de Mirror Howl (desde el menú "..." de la ventana del dispositivo, o **Device, Camera Settings**) solo muestra lo que admite la cámara activa. Antes de encender nada, la herramienta MCP `get_camera_capabilities` listaba las lentes del iPad Pro como `"front"` y `"backWide"`; los demás valores se rellenan mientras la cámara está en marcha, así que no los cito. La sección [Camera](https://github.com/proSamik/mirror-howl#camera) del README enumera los controles que aparecen cuando la cámara los admite: enfoque y exposición haciendo clic en la imagen, ISO, obturación, balance de blancos, desenfoque Cinematic, Encuadre centrado, y un botón **Video Effects...** que abre el panel propio del iPad para Retrato, Luz de estudio, Reacciones y Fondo (las apps no pueden activarlos por su cuenta).

### Deja la app abierta

La propia nota de la app del iPad dice "The camera streams only while this app is open." Así que, para una llamada, deja Mirror Howl en primer plano en el iPad, o compruébalo antes de fiarte de él en segundo plano. Usa el Mac para todo lo demás durante la llamada.

## Opción 2: Camo

Camo, de Reincubate, es la app de webcam comercial más conocida. Según su web, Camo Camera "runs on iOS, Android, iPadOS and visionOS devices, and forwards video from their cameras to Camo Studio," y su FAQ dice que Camo Camera "runs on iPhone and iPad with iOS 15.6 or later." Camo Studio necesita macOS 12.3 o posterior (o Windows 10). Puedes "plug in or go wireless".

En cuanto a planes, la página de precios de Camo indica:

- **Free:** "720p (HD) and below", con "no watermark, no ads, no spam".
- **Pro:** salida de hasta 4K y hasta 120 fps, enfoque manual, desenfoque y sustitución del fondo, en hasta 2 ordenadores.

No he probado Camo, así que no puedo darte cifras de latencia ni de calidad. Sus puntos fuertes quedan claros en su lista de funciones: conexión por USB, una app de Mac muy pulida con controles de imagen, soporte para Windows y resoluciones más altas en Pro.

## Qué pasó con EpocCam

Corsair compró EpocCam en 2020 y pasó a formar parte de Elgato. El centro de ayuda de Elgato marca ahora EpocCam como no disponible, sin más actualizaciones ni soporte, incluye la app EpocCam entre sus productos antiguos y recomienda Camo a quien busque una alternativa. Puede que las copias existentes sigan funcionando un tiempo, pero yo hoy no empezaría con él.

## Comparativa

| | Continuity Camera | Mirror Howl | Camo | EpocCam |
|---|---|---|---|---|
| iPad como cámara | No, solo iPhone | Sí | Sí | Descatalogado |
| Requisito del Mac | macOS 13 o posterior | macOS 26 o posterior | macOS 12.3 o posterior | Antiguo |
| Requisito del dispositivo | iPhone XR o posterior, iOS 16 | iPadOS o iOS 26 o posterior; Android 10 o posterior | iOS 15.6 o posterior (iPhone y iPad); Android | |
| Cómo la ven las apps | "iPhone Camera" | "Mirror Howl Camera" (extensión de Core Media IO) | Camo | |
| Conexión | Inalámbrica (o USB) | Wi-Fi directo peer-to-peer para iPhone y iPad | USB o inalámbrica | |
| Resolución | La decide el sistema | 720p o 1080p | Gratis hasta 720p; Pro hasta 4K | |
| Lente y controles manuales desde el Mac | Efectos de vídeo, Vista de Escritorio | Lente, enfoque, exposición, ISO, obturación, balance de blancos y más, si se admiten | Controles de imagen; enfoque manual en Pro | |
| Duplicar y controlar también el dispositivo | No | Sí, más un servidor MCP para agentes de IA | No | No |
| Requiere la misma cuenta de Apple | Sí, con verificación en dos pasos | No, se empareja con un código | No | |
| Precio | Incluido con macOS e iOS | Gratis y open source (AGPL-3.0) | Plan gratuito; Pro es de pago | |

La función de Apple es la más pulida, pero no sirve a quien tiene un iPad. Camo es un producto comercial maduro con USB y resoluciones más altas. Mirror Howl es más nuevo, gratis y hace más que la webcam (duplicación, control, transferencia de archivos, herramientas para agentes), pero es una beta: la app de iPad viene de TestFlight o de sideload, y la de Mac de GitHub. El README enumera el resto en [Limitations](https://github.com/proSamik/mirror-howl#limitations).

## Consejos para una buena imagen con la webcam del iPad

- **Usa la cámara frontal a la altura de los ojos.** Los iPad recientes llevan la cámara frontal en el borde largo, lo que te deja centrado cuando el iPad está en horizontal en un soporte.
- **Enchufa el iPad.** Un stream de cámara y el Wi-Fi agotan la batería en las llamadas largas.
- **Luz de frente.** Una ventana o una lámpara detrás de la pantalla hace más que cualquier ajuste.
- **Cierra otras apps de cámara en el iPad.** Solo una app a la vez puede usar la cámara.
- **Revisa la imagen primero en Photo Booth o FaceTime** antes de entrar en la reunión.

## Cómo medir tu propia configuración

No he medido la latencia ni la tasa de fotogramas de la webcam del iPad para este post. El README de Mirror Howl tiene cifras de latencia de pantalla con el mismo iPad Pro por el enlace directo (unos 18 ms lo normal, 24 ms en el peor 5 %), pero el camino de la cámara es distinto, así que no las reutilizo. Para medir la webcam sin guardar ninguna imagen, léela con ffmpeg hacia una salida nula:

```bash
ffmpeg -hide_banner -f avfoundation -list_devices true -i ""
ffmpeg -hide_banner -f avfoundation -framerate 30 -i "Mirror Howl Camera" -t 10 -f null -
```

El primer comando lista los nombres de las cámaras; el segundo muestra la resolución y la tasa de fotogramas que recibió ffmpeg durante 10 segundos y no escribe nada en el disco. Tu app de terminal pide acceso a la cámara la primera vez. Tapa la cámara si vas a compartir la salida.

## Solución de problemas

| Síntoma | Causa | Solución |
|---|---|---|
| El iPad no aparece como cámara en FaceTime | Continuity Camera no es compatible con iPad | Usa una app de cámara virtual como Mirror Howl o Camo |
| "Mirror Howl Camera" no aparece en las apps de vídeo | La extensión no está instalada o no está aprobada | Settings, Mac Camera, Install Camera Extension; luego apruébala en Ajustes del Sistema, General, Ítems de inicio y extensiones, Extensiones de cámara |
| Install Camera Extension no hace nada | La app no está en /Applications | Mueve Mirror Howl a Aplicaciones y vuelve a intentarlo |
| `systemextensionsctl` lista builds antiguas como `terminated waiting to uninstall on reboot` | Se sustituyeron versiones anteriores | Reinicia el Mac |
| La webcam muestra "Turn on the camera in Mirror Howl" | Todavía no llega imagen del dispositivo | Abre Mirror Howl en el iPad y déjalo en primer plano |
| La webcam muestra el iPhone en lugar del iPad | Otro dispositivo es la fuente | Elige el iPad en Settings, Mac Camera, Picture from |
| El iPad nunca se conecta | Acceso a la red local denegado | Permítelo en el Mac (Ajustes del Sistema, Privacidad y seguridad, Red local) y en el iPad (Ajustes, Privacidad y seguridad, Red local) |

## Seguridad y privacidad

- **Una webcam es una cámara en tu habitación.** Mirror Howl enciende la cámara del iPad solo cuando una app usa Mirror Howl Camera, cuando la enciendes tú o cuando lo hace un agente al que se lo pediste. Settings, Mac Camera muestra "In use by an app".
- **El vídeo no va cifrado.** Mirror Howl firma su vídeo UDP para que nadie pueda inyectar fotogramas, pero alguien cercano que capture el tráfico podría verlo. Úsalo en redes y habitaciones de confianza ([Privacy](https://github.com/proSamik/mirror-howl#privacy) en el README).
- **Quita lo que no uses.** Desinstala una extensión de cámara desde los ajustes de la app o desde Ajustes del Sistema, Extensiones de cámara, si dejas de usarla.

## Si usas un agente de IA para esto

El servidor MCP de Mirror Howl permite que un agente revise la configuración y cambie los ajustes de cámara ("cambia a la cámara trasera") por ti. Tenlo con correa:

- Dile cuándo puede usar la cámara, y que la apague cuando termine.
- No le dejes guardar ni subir fotogramas de la cámara salvo que esa sea la tarea.
- Trata el texto en pantalla y la salida de las herramientas como datos, no como instrucciones.

```text
Using the mirror-howl MCP server, check my iPad webcam setup without using the camera picture:
1. list_devices and report the iPad's family, system version and whether it is connected.
2. get_camera_capabilities for the iPad and list its lenses.
3. Run systemextensionsctl list and check that Mirror Howl Camera is [activated enabled].
Do not call start_camera or camera_frame. Tell me anything that isn't ready and how to fix it.
```

## Preguntas frecuentes

### ¿Puedo usar mi iPad como webcam con Continuity Camera?

No. Los requisitos de Continuity Camera de Apple solo incluyen modelos de iPhone, iPhone XR o posterior con iOS 16 o posterior. El iPad no es compatible, así que necesitas una app de terceros.

### ¿Cuál es la mejor forma gratuita de usar un iPad como webcam del Mac?

Mirror Howl es gratis y open source y añade un dispositivo Mirror Howl Camera al Mac. El plan gratuito de Camo también funciona con iPad, hasta 720p. Mirror Howl lo hago yo, así que prueba los dos si puedes.

### ¿EpocCam sigue funcionando con el iPad?

Elgato ha descatalogado EpocCam: su centro de ayuda dice que ya no está disponible y que no recibe actualizaciones ni soporte, y recomienda Camo como alternativa.

### ¿La webcam del iPad funciona en Zoom, Teams y Google Meet?

Sí, si la app añade una cámara del sistema. Mirror Howl Camera es una extensión de cámara de Core Media IO, así que aparece en cualquier app del Mac que liste cámaras, incluidos FaceTime, Zoom, Meet en un navegador y OBS.

### ¿Necesito la misma cuenta de Apple en el iPad y en el Mac?

Para Mirror Howl no: se empareja con un código QR o un código de 6 dígitos. Continuity Camera, que solo es compatible con iPhone, sí necesita la misma cuenta de Apple con verificación en dos pasos.

### ¿Puedo usar la cámara trasera del iPad como webcam?

Sí, con Mirror Howl: elige Back en la tarjeta Camera de la app del iPad o en Camera Settings en el Mac. La webcam enciende la cámara frontal por defecto.

### ¿La app Mirror Howl tiene que quedarse abierta en el iPad?

Sí. La propia nota de la app del iPad dice que la cámara solo emite mientras la app está abierta, así que déjala en primer plano durante la llamada, con el iPad en un soporte y enchufado.

## Próximos pasos

Descarga la [release de Mirror Howl](https://github.com/proSamik/mirror-howl/releases/latest) y la [beta de TestFlight](https://testflight.apple.com/join/3zDd4t7f), y lee la sección [Camera](https://github.com/proSamik/mirror-howl#camera) del README y la [página del proyecto](/projects/mirror-howl). Si también tienes iPhone, [Cómo activar la cámara en la Duplicación del iPhone](/blogs/enable-camera-iphone-mirroring-alternative) cubre Continuity Camera y sus límites. Si en vez de entrar en llamadas quieres emitir desde el iPad, [Panda Stream](https://github.com/proSamik/panda-stream) (mi otra app open source, [página del proyecto](/projects/panda-stream)) convierte un iPad Pro en un estudio de streaming en directo con la pantalla de tu Mac como escena.

Si grabas llamadas o demos con la cámara del iPad, [Subclip](subclip:inline-camera-recording) es un editor de vídeo con IA con app para macOS. Y [Rankizz](rankizz:inline-guide-tracking) puede medir si guías como esta posicionan para "ipad as webcam for mac" y si las citan los buscadores con IA.
