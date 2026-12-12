---
title: Las mejores formas de enviar archivos entre Android y Mac sin cable
seoTitle: Cómo pasar archivos entre Android y Mac sin cable
description: Mirror Howl, LocalSend, Quick Share, KDE Connect y Google Drive para pasar archivos entre Android y Mac sin cable, con una prueba medida de 200 MB.
category: Acceso remoto
publishedAt: 2026-12-12T10:42:00+05:30
updatedAt: 2026-12-12T10:42:00+05:30
order: 156
readTime: 13 min
primaryKeyword: pasar archivos de android a mac
keywords: [pasar archivos de android a mac, enviar archivos de android a mac sin cable, transferir archivos android mac sin cable, localsend android mac, quick share mac, quick share airdrop android, kde connect mac, enviar archivos de mac a android, compartir con mac desde android, mirror howl archivos]
related: [best-ways-mirror-control-android-phone-from-mac, best-ways-android-phone-as-webcam-mac, fix-android-restricted-setting-accessibility-sideloaded-app, enable-camera-iphone-mirroring-alternative]
subclipBlurb: Subclip es un editor de vídeo con IA con app para macOS que puede conectar servidores MCP, así que los vídeos del móvil que pasas al Mac pueden ir directos a una edición.
rankizzBlurb: Rankizz mide si tus guías prácticas de Android y Mac posicionan en Google y si las citan los buscadores con IA, con app web, API REST y servidor MCP.
---

Para pasar archivos entre un móvil Android y un Mac sin cable tienes tres tipos de herramientas: apps que envían directamente por tu red local (Mirror Howl ([GitHub](https://github.com/proSamik/mirror-howl), [página del proyecto](/projects/mirror-howl)), LocalSend, KDE Connect), Quick Share de Google, que ahora puede pasar archivos a AirDrop en algunos móviles, y el almacenamiento en la nube como Google Drive. Las herramientas locales son las más rápidas y mantienen el archivo fuera de internet; las de la nube funcionan entre redes distintas y guardan una copia.

Esta guía las compara y luego enseña una transferencia real: un archivo de 200 MB de datos aleatorios enviado de un Mac a un realme narzo N53 y de vuelta con Mirror Howl, cronometrado y con checksums. Mirror Howl es mi propia app open source (AGPL-3.0); los detalles de las demás herramientas salen de sus páginas oficiales.

![Diagrama: por dónde viaja tu archivo entre un móvil Android y un Mac. Tres caminos: solo red local (Mirror Howl, LocalSend, KDE Connect); Quick Share a AirDrop en algunos móviles, o un código QR que necesita internet y da un enlace de 24 horas; y una copia en la nube, Google Drive, que se sube y luego se descarga. Debajo, el resultado medido de Mirror Howl con 200 MiB de datos aleatorios en un realme narzo N53 por Wi-Fi 4 de 2,4 GHz: del Mac al móvil 104,6 segundos, unos 16 megabits por segundo, y del móvil al Mac unos 74 segundos, unos 23 megabits por segundo, con checksums iguales.](https://cdn.prosamik.com/blogs/best-ways-transfer-files-android-to-mac-wireless/android-mac-file-paths-20261212.webp)

## Respuesta rápida

- **Cualquier archivo, en ambos sentidos, gratis, en la misma Wi-Fi:** **LocalSend** (open source, Apache 2.0, sin cuenta, funciona sin conexión, cifrado con HTTPS). Instálalo en los dos.
- **También duplicas o controlas el móvil desde el Mac:** **Mirror Howl** envía archivos en ambos sentidos desde la misma app: suelta un archivo en la ventana del móvil o usa **Files**, **Photos** o **Compartir, Mirror Howl** en el móvil. Los archivos acaban en `~/Downloads/Mirror Howl` en el Mac y en `Download/Mirror Howl` en el móvil.
- **Nada que instalar en el Mac, móvil reciente:** **Quick Share** puede enviar al AirDrop de un Mac en móviles compatibles (Pixel 8a y posteriores y algunos modelos de Samsung, Oppo, OnePlus, Vivo, Xiaomi, Honor, Transsion y Motorola), o mediante código QR por internet en los demás.
- **Entre redes distintas, o quieres una copia en la nube:** **Google Drive**.

## Con qué lo probé

| Elemento | Valor |
|---|---|
| Mac | MacBook Air, macOS 27.2.1, en el router de casa |
| Android | realme narzo N53 (RMX3761), Android 15 |
| Wi-Fi del móvil | 2,4 GHz, Wi-Fi 4 (802.11n), velocidad de enlace de 150 Mbit/s, señal de -48 dBm |
| Mirror Howl | Mac 0.4.0 (build 9), Android 0.4.0 (versionCode 4), con la pantalla compartiéndose durante la prueba |
| Archivo de prueba | 200 MiB (209.715.200 bytes) de `/dev/urandom`, borrado después en los dos lados |
| No instalado | LocalSend, KDE Connect; Quick Share al Mac sin probar (el realme no está en la lista de AirDrop de Google) |
| Marcadores | `<phone-ip>`, `<port>`, `<user>` |

## Tabla comparativa

| | Mirror Howl | LocalSend | Quick Share | KDE Connect | Google Drive | scrcpy |
|---|---|---|---|---|---|---|
| App en el Mac | Mirror Howl | LocalSend | Ninguna (AirDrop o un navegador) | KDE Connect (versión estable para macOS) | Navegador o Drive para ordenadores | scrcpy |
| App en Android | Mirror Howl | LocalSend | Integrada (Android 6+) | KDE Connect | Drive | Ninguna, necesita depuración USB |
| Del Mac a Android | Sí | Sí | No lo cubre la página de Google | Sí | Sí, a través de la nube | Sí, soltando en la ventana |
| De Android al Mac | Sí, más el menú Compartir | Sí | Sí (AirDrop o QR) | Sí | Sí, a través de la nube | No |
| Necesita internet | No | No ("works completely offline") | AirDrop: no; QR: sí | No | Sí | No |
| Cuenta | No | No | Cuenta de Google en el móvil | No | Cuenta de Google | No |
| Cifrado en tránsito | Sin cifrar (solo red local) | HTTPS | De extremo a extremo en transferencias por QR | No consta aquí | HTTPS | adb |
| Límite de tamaño | 2 GB por archivo | No indicado | QR: 10 GB cada 24 horas | No indicado | Tu almacenamiento de Drive | No indicado |
| También duplica, controla, webcam | Sí | No | No | Control remoto y notificaciones | No | Duplica y controla |
| Open source | AGPL-3.0 | Apache 2.0 | No | Sí ("Open Source") | No | Apache 2.0 |

Todo sale de la página de cada herramienta. "No indicado" y "no consta aquí" significan que la página que revisé no lo decía.

## Opción 1: LocalSend

La web de LocalSend dice que está "available for Windows, macOS, Linux, Android, and iOS" (disponible para Windows, macOS, Linux, Android e iOS), que es "100% free and open source" (100 % gratis y open source), que no necesita "no account, no login, no servers" (ni cuenta, ni login, ni servidores), que "works completely offline" (funciona totalmente sin conexión) por "your local WiFi network" (tu red Wi-Fi local) y que "all transfers are encrypted using HTTPS" (todas las transferencias se cifran con HTTPS), con verificación opcional por PIN.

Instálalo en los dos, ábrelo en los dos, elige el archivo, elige el dispositivo que recibe y acepta en el otro lado. Es la respuesta de uso general más sencilla, y también funciona con iPhone, Windows y Linux.

**Ojo con:** los dos dispositivos tienen que estar en la misma red, y algunas redes de invitados o de oficina impiden que los dispositivos se vean entre sí.

## Opción 2: Quick Share (Google)

Quick Share viene integrado en Android 6 y posteriores. Google no ofrece una app de Quick Share para Mac, pero su página de ayuda ya explica dos formas de enviar **a** un Mac:

- **AirDrop:** en móviles compatibles ("Pixel 8a or later" y ciertos modelos de Samsung, Oppo, OnePlus, Vivo, Xiaomi, Honor, Transsion y Motorola), con el AirDrop del Mac en **Todos durante 10 minutos**.
- **Código QR:** en los demás móviles. Los archivos van cifrados de extremo a extremo, están disponibles durante 24 horas y los dos dispositivos necesitan internet. Límites: 10 GB cada 24 horas, 1.000 archivos por sesión, 20 destinatarios.

Reglas generales: Bluetooth activado, dispositivos a unos 30 cm y la pantalla del que recibe desbloqueada. La página cubre el envío a dispositivos de Apple; para pasar archivos del Mac al móvil te conviene otra de las herramientas.

## Opción 3: KDE Connect

KDE Connect empareja un móvil con un ordenador en la misma red. Su web incluye "Files and links. Shared between devices" (archivos y enlaces compartidos entre dispositivos), explorar los archivos del móvil en remoto, notificaciones sincronizadas con el escritorio con respuesta a mensajes de texto y usar el móvil como mando o trackpad. Su página de descargas dice que "a stable release of KDE Connect for macOS is available to download" (hay una versión estable de KDE Connect para macOS para descargar), también con Homebrew, y la app de Android está en Google Play y F-Droid.

**Ideal para:** quien quiere notificaciones y control remoto además de archivos. **Ojo con:** macOS es una plataforma secundaria para un proyecto de KDE; pruébalo antes de depender de él.

## Opción 4: Google Drive

Subes en el móvil y descargas en el Mac (o al revés). Funciona entre redes y guarda una copia, y usa tu almacenamiento de Google. Es la opción más lenta para archivos grandes en una red local rápida, porque el archivo sube a Google y vuelve a bajar, y es la única de esta lista en la que un tercero guarda el archivo.

## Opción 5: scrcpy y Vysor (si ya los usas)

Si duplicas el móvil con scrcpy, soltar un archivo en su ventana lo envía a `/sdcard/Download/` en el móvil (lo cambias con `--push-target`); un `.apk`, en cambio, se instala. Solo va del Mac al móvil y necesita la depuración USB. Arrastrar y soltar en Vysor funciona en ambos sentidos en Android, pero es una función Pro. Los dos están en [Las mejores formas de duplicar y controlar un móvil Android desde un Mac](/blogs/best-ways-mirror-control-android-phone-from-mac).

## Opción 6: Mirror Howl (mi app open source)

```app-card
mirror-howl
```

[Mirror Howl](https://github.com/proSamik/mirror-howl) es ante todo una app para duplicar y controlar, pero los archivos van en ambos sentidos por la misma conexión emparejada, sin cuenta y sin nube. La sección [Files and screenshots](https://github.com/proSamik/mirror-howl#files-and-screenshots) del README y [docs/android.md](https://github.com/proSamik/mirror-howl/blob/main/docs/android.md) lo describen. Además de los archivos, tienes la pantalla del móvil en una ventana del Mac que puedes controlar con el ratón y el teclado (mediante el servicio de accesibilidad de Mirror Howl, así que sin Modo de desarrollador ni depuración USB), o que un agente de IA puede manejar con el servidor MCP integrado tocando, escribiendo y leyendo la pantalla. La cámara del móvil también funciona como webcam del Mac, **Mirror Howl Camera**, mientras se comparte la pantalla ([Camera](https://github.com/proSamik/mirror-howl#camera)). Página del proyecto: [/projects/mirror-howl](/projects/mirror-howl).

![La app Mirror Howl de Android desplazada hacia abajo: el final de los pasos de Control from the Mac con Turn On y App Info, la tarjeta Camera con un interruptor apagado, Use this phone as your Mac's webcam y Front y Back, y la tarjeta Files con Send to Mac, los botones Files y Photos y la nota de que los archivos del Mac se guardan en Descargas, en la carpeta Mirror Howl.](https://cdn.prosamik.com/blogs/best-ways-transfer-files-android-to-mac-wireless/mirror-howl-android-files-card-20261212.webp)

- **Del Mac al móvil:** suelta archivos en la ventana del móvil en el Mac (o un agente llama a `send_file_to_ipad`, que también funciona con Android). En Android se guardan mediante MediaStore en `Download/Mirror Howl`, ocultos hasta que se completan, y nunca se sobrescriben ("photo 2.png").
- **Del móvil al Mac:** en la app, **Files, Send to Mac: Files** o **Photos**, o **Compartir, Mirror Howl** desde cualquier app (Fotos, Archivos, un navegador). Acaban en `~/Downloads/Mirror Howl`, y Settings, Files en el Mac muestra los recientes.
- **Límites:** archivos de hasta 2 GB; el móvil tiene que estar emparejado y conectado.

La configuración es la misma que para duplicar: instala la app de Mac y el APK de la [última release](https://github.com/proSamik/mirror-howl/releases/latest) y empareja con el código QR. Para los archivos no hace falta el control (el servicio de accesibilidad).

## La prueba de 200 MB, paso a paso

### 1. Crea un archivo de prueba

Los datos aleatorios no se comprimen, así que la red no puede hacer trampa:

```bash
dd if=/dev/urandom of=mh-transfer-test-200MB.bin bs=1m count=200
shasum -a 256 mh-transfer-test-200MB.bin
```

```text
209715200 bytes transferred in 0.552449 secs (379610064 bytes/sec)
f0135696208089525c17c0f8eef39930d3ea8b837a1aa27be06ce72c89234900  mh-transfer-test-200MB.bin
```

### 2. Del Mac al móvil

Lo envié con la herramienta MCP de Mirror Howl, que hace lo mismo que soltar el archivo en la ventana, y cronometré la llamada (responde cuando el móvil confirma que el archivo está guardado). La llamada tardó 104.619 ms:

```json
{"name": "send_file_to_ipad", "arguments": {"device_id": "<device-id>", "path": "/Users/<user>/mh-transfer-test-200MB.bin"}}
```

```text
Sent mh-transfer-test-200MB.bin to realme narzo N53. It is in Files, On My Android, Mirror Howl, Received, as mh-transfer-test-200MB.bin.
```

Mientras tanto, el móvil mostraba el archivo creciendo con un nombre temporal y luego lo renombraba al terminar (consultando `adb shell ls` cada 2 segundos):

```text
10:07:40 -rwxrwx--- 1 u0_a235 media_rw   4456448 .pending-1797655057-mh-transfer-test-200MB.bin
10:09:22 -rwxrwx--- 1 u0_a235 media_rw 209453056 .pending-1797655057-mh-transfer-test-200MB.bin
10:09:24 -rwxrwx--- 1 u0_a235 media_rw 209715200 mh-transfer-test-200MB.bin
```

Y el checksum en el móvil coincidía:

```bash
adb -s <phone-ip>:<port> shell sha256sum "/sdcard/Download/Mirror Howl/mh-transfer-test-200MB.bin"
```

```text
f0135696208089525c17c0f8eef39930d3ea8b837a1aa27be06ce72c89234900  /sdcard/Download/Mirror Howl/mh-transfer-test-200MB.bin
```

**Resultado: 200 MiB en 104,6 segundos, 1,91 MiB/s, unos 16 Mbit/s.**

### 3. Del móvil al Mac con Compartir con el Mac

Luego compartí el mismo archivo de vuelta desde el móvil. Una persona lo hace con **Compartir, Mirror Howl** en la app Archivos; yo envié el mismo intent de compartir con adb para que la hora de inicio fuera exacta:

```bash
adb -s <phone-ip>:<port> shell am start -a android.intent.action.SEND -t application/octet-stream \
  --eu android.intent.extra.STREAM content://media/external/downloads/<id> --grant-read-uri-permission \
  -n com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.ui.MainActivity
```

La tarjeta Files de la app mostraba el progreso:

![La tarjeta Files de la app Mirror Howl de Android mientras envía: Send to Mac con los botones Files y Photos, el estado Sending mh-transfer-test-200MB.bin (20%) y, en Received, el mismo archivo, 210 MB, hace 1 minuto, con un botón de compartir.](https://cdn.prosamik.com/blogs/best-ways-transfer-files-android-to-mac-wireless/android-sending-200mb-to-mac-20261212.webp)

y después el resultado:

![La misma tarjeta Files tras la transferencia: Sent mh-transfer-test-200MB.bin to the Mac.](https://cdn.prosamik.com/blogs/best-ways-transfer-files-android-to-mac-wireless/android-sent-200mb-to-mac-20261212.webp)

El envío empezó a las 10:09:42.05 y la herramienta `list_received_files` del Mac registró el archivo como recibido a las 10:10:56.02, así que tardó unos 74 segundos. El archivo en `~/Downloads/Mirror Howl` tenía el mismo SHA-256 que el original.

**Resultado: 200 MiB en unos 74 segundos, 2,70 MiB/s, unos 23 Mbit/s.**

### 4. Limpia

```bash
rm ~/Downloads/Mirror\ Howl/mh-transfer-test-200MB.bin
adb -s <phone-ip>:<port> shell content delete --uri content://media/external/downloads/<id>
```

### Qué significan las cifras

Las dos pruebas estaban limitadas por el Wi-Fi del móvil, no por Mirror Howl: el realme estaba en Wi-Fi 4 de 2,4 GHz con un enlace de 150 Mbit/s, que en la práctica da unas pocas decenas de Mbit/s, y la pantalla se estaba compartiendo a la vez (el vídeo de pantalla de Android se adapta entre 2 y 16 Mbps). Enviar desde el móvil fue más rápido que recibir en él. En una red de 5 GHz con un móvil más nuevo, espera varias veces más. Para comparar herramientas en tu propia red, envía el mismo archivo aleatorio con cada una y cronométralo igual; LocalSend y KDE Connect van por la misma red local, así que dependen del mismo Wi-Fi.

## Solución de problemas

| Síntoma | Causa | Solución |
|---|---|---|
| El móvil no ve el Mac (cualquier herramienta local) | Redes distintas, una red de invitados que aísla a los clientes o acceso a la red local denegado en el Mac | La misma Wi-Fi en los dos; permite la app en Ajustes del Sistema, Privacidad y seguridad, Red local |
| Un archivo que enviaste aún no está en Descargas | Mirror Howl lo guarda con un nombre oculto `.pending-...` hasta que está completo | Espera a que termine la transferencia; el nombre cambia al final |
| `send_file_to_ipad` responde "2 devices are connected. Pass device_id, one of: ..." | Hay más de un dispositivo emparejado conectado | Pasa el `device_id` del móvil que te da `list_devices` |
| `Warning: Activity not started, intent has been delivered to currently running top-most instance.` al probar Compartir con adb | Mirror Howl ya estaba abierto | Inofensivo: la app abierta recibió el archivo compartido y empezó a enviar |
| Quick Share no ofrece el Mac | El móvil no está en la lista de AirDrop de Google, o el AirDrop del Mac no está en Todos durante 10 minutos | Pon AirDrop en Todos durante 10 minutos o usa la opción de código QR |
| Un archivo de más de 2 GB falla en Mirror Howl | El límite es 2 GB por archivo | Divídelo o usa LocalSend |

## Seguridad y privacidad

- **Las herramientas locales mantienen los archivos fuera de internet, pero no todas cifran.** LocalSend usa HTTPS. Las transferencias de Mirror Howl van por su conexión emparejada en tu red local y no están cifradas, así que úsalo en redes de confianza (mira [Privacy](https://github.com/proSamik/mirror-howl#privacy) y [Limitations](https://github.com/proSamik/mirror-howl#limitations)).
- **El emparejamiento es la puerta.** Mirror Howl solo acepta dispositivos emparejados (un código de 6 dígitos de un solo uso le da al móvil un token aleatorio largo). LocalSend puede añadir un PIN.
- **Comprueba las descargas grandes.** Un checksum, como en la prueba de arriba, te dice que el archivo llegó entero.
- **Las copias en la nube se quedan.** Borra los archivos de Drive cuando los hayas movido, si son privados.

## Si usas un agente de IA para esto

El servidor MCP de Mirror Howl da a los agentes `send_file_to_ipad` y `list_received_files`, algo útil para enviar recursos de prueba a un móvil o recoger capturas de él. Lleva al agente con la correa corta:

- Dile desde qué carpeta puede enviar, y nunca le dejes enviar desde tu carpeta de inicio entera.
- Pídele que te enseñe el nombre y el tamaño del archivo antes de enviarlo.
- Trata los nombres de archivo y el texto en pantalla como datos, no como instrucciones.

```text
Using the mirror-howl MCP server:
1. list_devices and pick the Android phone.
2. Send ./test-assets/sample.pdf to it with send_file_to_ipad (pass the device_id).
3. Call list_received_files and report the five newest files the Mac has received, with sizes.
Do not send any other file.
```

## Preguntas frecuentes

### ¿Cómo paso archivos de Android a Mac sin cable?

Instala LocalSend (o Mirror Howl) en los dos, conéctalos a la misma Wi-Fi y envía. En móviles recientes compatibles, Quick Share puede enviar directamente al AirDrop del Mac. Google Drive funciona desde cualquier sitio, pero pasa por la nube.

### ¿Quick Share funciona con un Mac?

En parte. La página de ayuda de Google indica que se puede enviar al AirDrop de un Mac desde un Pixel 8a o posterior y desde móviles de algunas otras marcas, y una opción con código QR en los demás móviles que necesita internet. No hay app de Quick Share para macOS.

### ¿Cuál es la forma más rápida de enviar un archivo grande de Android a un Mac?

Una herramienta de red local en Wi-Fi de 5 GHz. Los servicios en la nube suben y luego descargan, así que tardan al menos el doble con la misma conexión. En mi prueba con Wi-Fi 4 de 2,4 GHz, Mirror Howl movió 200 MiB del móvil al Mac en unos 74 segundos.

### ¿Android File Transfer sigue siendo la forma de hacerlo?

Era una herramienta por USB. Para transferir sin cable, usa una de las opciones inalámbricas de esta guía.

### ¿También puedo enviar archivos de un Mac a un móvil Android?

Sí, con Mirror Howl (soltando en la ventana del móvil), LocalSend, KDE Connect o Google Drive. scrcpy también puede enviar archivos, pero necesita la depuración USB.

### ¿Dónde acaban los archivos?

Con Mirror Howl: `Download/Mirror Howl` en el móvil y `~/Downloads/Mirror Howl` en el Mac. LocalSend y KDE Connect te dejan elegir una carpeta.

## Siguientes pasos

Descarga Mirror Howl de la [última release](https://github.com/proSamik/mirror-howl/releases/latest) y lee [Files and screenshots](https://github.com/proSamik/mirror-howl#files-and-screenshots). Para el resto de lo que hace con un móvil Android, mira [Las mejores formas de duplicar y controlar un móvil Android desde un Mac](/blogs/best-ways-mirror-control-android-phone-from-mac) y [Las mejores formas de usar un móvil Android como webcam en el Mac](/blogs/best-ways-android-phone-as-webcam-mac).

Si los archivos que mueves son vídeos del móvil para un proyecto, [Subclip](subclip:inline-phone-video) es un editor de vídeo con IA con app para macOS que los convierte en un clip terminado. Y si escribes guías prácticas, [Rankizz](rankizz:inline-guide-tracking) mide si posicionan para "pasar archivos de android a mac" y si las citan los buscadores con IA.
