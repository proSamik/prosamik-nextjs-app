---
title: Cómo duplicar un iPad o un iPhone en un Mac por Wi-Fi peer-to-peer, como la Duplicación del iPhone y AirDrop
seoTitle: Cómo duplicar un iPad o iPhone en un Mac por Wi-Fi peer-to-peer
description: Duplica un iPad o iPhone en un Mac por AWDL, el Wi-Fi peer-to-peer de AirDrop: el camino del vídeo con ReplayKit, salida real de awdl0 y latencia medida.
category: Acceso remoto
publishedAt: 2026-12-12T11:00:00+05:30
updatedAt: 2026-12-12T11:00:00+05:30
order: 163
readTime: 15 min
primaryKeyword: duplicar ipad en mac
keywords: [duplicar ipad en mac, duplicar iphone en mac, awdl wifi peer to peer, duplicar ipad en mac sin router wifi, app para duplicar pantalla ipad en mac, replaykit broadcast extension mac, duplicar pantalla ipad baja latencia, alternativa a airplay de ipad a mac, sidecar vs duplicar pantalla, mirror howl]
related: [control-iphone-from-mac-mouse-keyboard, enable-camera-iphone-mirroring-alternative, best-ways-mirror-control-android-phone-from-mac, what-is-mobile-mcp-server]
subclipBlurb: Subclip es un editor de vídeo con IA con app para macOS, así que la pantalla de un iPad o iPhone duplicada en el Mac se puede grabar y editar como demo de una app.
rankizzBlurb: Rankizz mide si tus guías prácticas sobre Apple posicionan en Google y si las citan los buscadores con IA, con app web, API REST y servidor MCP.
---

Para duplicar un iPad en un Mac puedes usar AirPlay al Mac (Centro de control, Duplicar pantalla, eliges el Mac) o una app que envíe la pantalla como vídeo. El camino más rápido para una app así es el que usan AirDrop y Continuidad: AWDL, el enlace Wi-Fi peer-to-peer de Apple, directo del iPad al Mac sin pasar por tu router. Con los mismos dispositivos, eso redujo unas 4 veces el retraso de los peores fotogramas duplicados frente al router.

Esta guía enseña cómo funciona en [Mirror Howl](https://github.com/proSamik/mirror-howl), mi propia app open source para Mac (AGPL-3.0), que funciona como la Duplicación del iPhone de Apple (una ventana del Mac en la que haces clic y escribes), pero también con iPad y Android, deja que agentes de IA usen el dispositivo mediante un servidor MCP integrado y mantiene la cámara funcionando mientras duplicas. Cubre la extensión de emisión de ReplayKit en el iPad, el enlace AWDL y cómo verlo en tu Mac con `ifconfig`, la latencia medida según el README del proyecto y lo que vi en un iPad Pro real, incluida la vez que se quedó en silencio en el router. La [página del proyecto Mirror Howl](/projects/mirror-howl) tiene capturas, funciones y todas las descargas en un solo sitio.

```app-card
mirror-howl
```

![Un iPhone duplicado en un Mac en una ventana de Mirror Howl con la forma del iPhone, con la Dynamic Island y un marco negro fino, mostrando la página General de la app Ajustes con About, Software Update, iPhone Storage, AppleCare and Warranty, AirDrop, AirPlay and Continuity, Picture in Picture y Screen Capture.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-iphone-window.webp)

![Diagrama: tres caminos de red. Directo, el predeterminado: un salto por Wi-Fi peer-to-peer, desde la extensión de emisión del iPhone o iPad por AWDL, el enlace de AirDrop, directo a Mirror Howl en el Mac; iPad 18 ms típicos, 24 ms en el 5 % peor; iPhone 21 ms típicos, 29 ms en el 5 % peor. Router: dos saltos, por el aire hasta el router Wi-Fi, que encola y reenvía y se comparte con todos los demás dispositivos, y otra vez por el aire hasta el Mac; iPad 24 ms típicos, 98 ms en el 5 % peor; iPhone 34 ms típicos, 110 ms en el 5 % peor. Android: siempre dos saltos a través del router porque Android no tiene AWDL; realme narzo N53, Android 15, UDP: unos 16 ms típicos, unos 60 ms en el 5 % peor. Una nota dice que cada fotograma cruza el aire dos veces a través del router y espera en su cola, así que los peores fotogramas llegan unas 4 veces más tarde; el router es la alternativa cuando el enlace directo no está listo en 3 segundos, y el enlace directo se vuelve a intentar cada minuto.](https://cdn.prosamik.com/blogs/mirror-ipad-to-mac-peer-to-peer-wifi/network-paths-20261212.webp)

## Respuesta rápida

1. **Sin instalar nada:** en el iPad, abre el Centro de control, toca Duplicar pantalla y elige tu Mac (AirPlay al Mac). Sirve para enseñar; sin control desde el Mac.
2. **Con control, solo iPhone:** la Duplicación del iPhone de Apple (macOS 15 o posterior, iOS 18 o posterior, iPhone bloqueado). No funciona con iPad.
3. **iPad o iPhone, peer-to-peer, con control:** Mirror Howl. Instala la app de Mac desde la [última release](https://github.com/proSamik/mirror-howl/releases/latest) y la app del dispositivo desde [TestFlight](https://testflight.apple.com/join/3zDd4t7f), empareja y toca **Start Sharing**. Deja Settings, Connection en **Direct** (el valor por defecto) y el Wi-Fi activado en los dos; no hace falta que estén en la misma red para el vídeo, pero el emparejamiento y el control sí la usan.

Medido en un iPad Pro de 11 pulgadas (M4) por el enlace directo: 18 ms típicos, 24 ms en el 5 % peor, de pantalla a pantalla mientras deslizas.

## Con qué lo probé

| Elemento | Valor |
|---|---|
| Mac | MacBook Air (Mac14,2), macOS 27.2.1 |
| iPad | iPad Pro de 11 pulgadas (M4), iPadOS 27.2.1 |
| iPhone | iPhone 16, iOS 27.2.1 (solo el camino de conexión) |
| App | Mirror Howl 0.4.0 |
| Red | router Wi-Fi de casa, 2,4/5 GHz, con otros dispositivos conectados |
| Cifras de latencia | del README de Mirror Howl ([Direct link vs router](https://github.com/proSamik/mirror-howl#direct-link-vs-router)); líneas de log y salida de `ifconfig` de mi sesión |

## Qué es AWDL, sin adornos

AWDL (Apple Wireless Direct Link) es el Wi-Fi peer-to-peer propio de Apple. Dos dispositivos de Apple hablan directamente entre sí con sus radios Wi-Fi, sin punto de acceso, mientras cada uno sigue en su red Wi-Fi normal. La guía de seguridad de plataforma de Apple describe que AirDrop usa Bluetooth Low Energy y "Apple-created peer-to-peer Wi-Fi technology" (tecnología Wi-Fi peer-to-peer creada por Apple); AirPlay peer-to-peer y las funciones de Continuidad usan el mismo tipo de enlace.

Algunas cosas que son ciertas y que se suelen entender mal:

- **No está documentado como protocolo.** Apple no publica la especificación de AWDL. Hubo investigadores que le hicieron ingeniería inversa (el proyecto Open Wireless Link), pero las apps nunca hablan AWDL por sí mismas.
- **Las apps acceden a él mediante el framework Network.** Una app pone `includePeerToPeer = true` en su navegador Bonjour, su listener o su conexión, y el sistema puede usar AWDL. El listener de Mirror Howl en el Mac hace justo eso ("Advertise and accept over peer-to-peer Wi-Fi (AWDL) too, like Continuity"), y en el iPad el ajuste Direct prohíbe cualquier interfaz que no sea peer-to-peer para la conexión de vídeo, para que iOS no pueda elegir el router.
- **La radio es compartida.** La misma radio Wi-Fi lleva AWDL y tu conexión Wi-Fi normal, así que se reparten el tiempo de aire mientras AWDL está activo (los investigadores que lo estudiaron describen que cambia de canal según un calendario). Por eso también los dos dispositivos necesitan el Wi-Fi activado, aunque no estén conectados a ninguna red.
- **Es solo de Apple.** Android no tiene nada parecido, y por eso Android siempre pasa por el router.

### Ver AWDL en tu Mac

En un Mac, AWDL es la interfaz de red `awdl0`. La mía, con la MAC y la dirección ocultas:

```bash
ifconfig awdl0
```

```text
awdl0: flags=8863<UP,BROADCAST,SMART,RUNNING,SIMPLEX,MULTICAST> mtu 1500
	options=6460<TSO4,TSO6,CHANNEL_IO,PARTIAL_CSUM,ZEROINVERT_CSUM>
	ether <redacted>
	inet6 fe80::<redacted>%awdl0 prefixlen 64 scopeid 0xd
	nd6 options=201<PERFORMNUD,DAD>
	media: autoselect
	status: active
```

`status: active` significa que el enlace está activo. Solo tiene una dirección IPv6 link-local (`fe80::`), y por eso los dispositivos se encuentran con Bonjour y no por IP. Las versiones recientes de macOS también muestran una interfaz `llw0` a su lado.

Los contadores de bytes de la interfaz te dicen si algo la ha usado:

```bash
netstat -I awdl0 -b
```

```text
Name       Mtu   Network       Address            Ipkts Ierrs     Ibytes    Opkts Oerrs     Obytes  Coll
awdl0      1500  <Link#13>   <redacted>         6477047     0 7529875974   921139     0  739904123     0
```

Por `awdl0` habían entrado unos 7,5 GB en mi Mac desde el último arranque, casi todo vídeo duplicado.

Y el log de Mirror Howl nombra la interfaz de cada conexión. Cuando abrí la app en el iPad y empecé a compartir:

```bash
/usr/bin/log show --last 10m --info --predicate 'subsystem == "MirrorHowl" AND category == "network"' --style compact
```

```text
accepted connection from fe80::<device>%awdl0
peer connected over peer-to-peer (awdl0)
iPad app connected over peer-to-peer (awdl0)
UDP video from fe80::<device>%awdl0 gets through; using it
iPad broadcast connected over peer-to-peer (awdl0)
video latency p50 12 ms p95 18 ms (UDP p50 12 p95 18), now UDP, peer-to-peer (awdl0), HEVC, 1918x1322, 0.5 Mbps
```

(Usa `/usr/bin/log` en zsh: `log` a secas es un builtin de la shell.)

## Cómo llega el vídeo del iPad al Mac

![Diagrama: el camino del vídeo. En el iPhone o iPad, la extensión de emisión toma un fotograma de pantalla de ReplayKit, lo codifica con el codificador por hardware (HEVC con H.264 como alternativa, en tiempo real, sin B-frames), lo divide en datagramas y firma cada uno con HMAC-SHA256, y luego lo envía por UDP sobre AWDL. En el Mac, el receptor UDP comprueba cada firma y reconstruye el fotograma, VideoToolbox lo decodifica por hardware, y el fotograma más reciente se muestra al instante mientras los que llegan tarde se descartan. Los datos perdidos provocan una petición de keyframe, y cada segundo el Mac informa de la pérdida para que el bitrate se adapte, por una conexión TCP de control siempre abierta para el emparejamiento, la información del dispositivo y la sincronización del reloj. Android sigue la misma ruta desde MediaProjection, un renderizador OpenGL que vuelve a dibujar el último fotograma 4 veces por segundo con la pantalla quieta, y MediaCodec, a través del router Wi-Fi. Alternativas: sin UDP, el vídeo va por TCP; sin enlace directo en 3 segundos, se usa el router, y el enlace directo se reintenta cada minuto; con más de 3 MB en espera se descartan fotogramas hasta el siguiente keyframe.](https://cdn.prosamik.com/blogs/mirror-ipad-to-mac-peer-to-peer-wifi/video-path-20261212.webp)

La sección [video path](https://github.com/proSamik/mirror-howl#the-video-path) del README, en resumen:

1. **Extensión de emisión de ReplayKit.** Al tocar Start Sharing se abre la hoja de compartir de iOS ("Everything on your screen, including notifications, will be recorded", es decir, se grabará todo lo que haya en tu pantalla, notificaciones incluidas) y arranca la extensión de emisión de Mirror Howl, un pequeño proceso que iOS ejecuta mientras se comparte la pantalla, aunque cambies de app. Recibe cada fotograma de la pantalla al tamaño que elige iOS. En el iPad de pruebas es 1918 x 1322, no los 2420 x 1668 del panel, y los fotogramas solo llegan cuando la pantalla cambia.
2. **Codificador por hardware.** HEVC en tiempo real sin B-frames (H.264 si HEVC no arranca), baja latencia y bitrate adaptativo. Cuando la pantalla deja de cambiar, envía el último fotograma una vez más como keyframe nítido para que una pantalla quieta nunca se quede borrosa.
3. **Datagramas UDP firmados.** Cada fotograma se divide en datagramas y cada uno va firmado (HMAC-SHA256), así que nadie más en la red puede inyectar fotogramas. El vídeo no va cifrado.
4. **Mac.** Comprueba las firmas, reconstruye, decodifica por hardware con VideoToolbox, muestra el fotograma más reciente al instante y descarta los que llegan tarde. A los datos perdidos se responde con un keyframe nuevo, y el bitrate sigue la pérdida que el Mac comunica cada segundo.
5. **TCP en paralelo.** Una conexión TCP se mantiene abierta para el emparejamiento, la información del dispositivo y los mensajes de control, y lleva el vídeo cuando UDP no consigue pasar.

La extensión de emisión es ligera: el log de Mirror Howl informó de "broadcast extension memory 10 MB, peak 10 MB" justo después de arrancar en el iPad, y de 11 MB con un pico de 15 MB más tarde.

![El panel de compartir pantalla del iPad mientras Mirror Howl comparte la pantalla: la nota de que se grabará todo lo que haya en tu pantalla, notificaciones incluidas, un icono rojo de grabación, Screen Sharing, Mirror Howl con un contador de 00:39 y Stop Sharing.](https://cdn.prosamik.com/blogs/mirror-ipad-to-mac-peer-to-peer-wifi/ipad-screen-sharing-panel-20261212.webp)

## Latencia medida: enlace directo frente a router

Del README, medido con los mismos dispositivos y la misma red, 40 segundos deslizando sin parar, de pantalla a pantalla (el directo se volvió a medir para la versión 0.4; el router es de la medición anterior):

| Dispositivo | Directo, típico (p50) | Directo, 5 % peor (p95) | Router, típico (p50) | Router, 5 % peor (p95) |
|---|---|---|---|---|
| iPad Pro de 11 pulgadas (M4) | 18 ms | 24 ms | 24 ms | 98 ms |
| iPhone 16 | 21 ms | 29 ms | 34 ms | 110 ms |

En palabras del README: "Through the router the typical delay is about 1.5 times higher and the worst frames are about 4 times later, which shows as stutter while scrolling. The router is still the fallback when the direct link is not ready." Es decir, a través del router el retraso típico es unas 1,5 veces mayor y los peores fotogramas llegan unas 4 veces más tarde, lo que se nota como tirones al hacer scroll; el router sigue siendo la alternativa cuando el enlace directo no está listo.

Para comparar, "A realme narzo N53 with Android 15 measured about 16 ms typical and about 60 ms worst 5% over UDP (5-second windows: 11 to 18 ms and 51 to 98 ms)": un realme narzo N53 con Android 15 midió unos 16 ms típicos y unos 60 ms en el 5 % peor por UDP (en ventanas de 5 segundos, de 11 a 18 ms y de 51 a 98 ms). Ese móvil siempre usa el router porque Android no tiene AWDL.

El 5 % peor es la cifra que hay que mirar. Un fotograma típico es rápido por cualquiera de los dos caminos; son los fotogramas atascados en la cola del router detrás de otro tráfico los que hacen que el scroll dé tirones.

### Lo que vi en mi sesión

Esto no es un benchmark (la pantalla estuvo casi todo el tiempo quieta, no la prueba de 40 segundos deslizando), pero enseña los dos caminos en una red real:

- **Directo (awdl0), iPad, poca actividad:** las ventanas de log de 5 segundos marcaban p50 de 11 a 13 ms y p95 de 13 a 18 ms, con picos ocasionales de p95 de 155 a 179 ms.
- **Router (en0), iPad, después de reiniciar la app de Mac:** p50 de 13 a 15 ms y p95 de 22 a 34 ms durante varios minutos.

La segunda línea es la parte que conviene saber. Cuando la app de Mac se actualizó y se volvió a abrir durante mi sesión, la emisión del iPad se reconectó a través del router y seguía ahí unos 15 minutos después, mientras que el iPhone se conectó por el enlace directo. Settings, Devices lo mostraba claramente:

![El panel Settings, Devices de Mirror Howl: realme narzo N53 Connected Wi-Fi router, iPad Connected Wi-Fi router, iPhone Connected Direct (peer-to-peer), un botón Pair New Device, Appearance System, Connection Direct (recommended) con una nota de que Direct conecta el dispositivo con este Mac por Wi-Fi peer-to-peer, como AirDrop, y Router pasa por tu red Wi-Fi, y Start sharing when a device first connects activado.](https://cdn.prosamik.com/blogs/mirror-ipad-to-mac-peer-to-peer-wifi/settings-devices-connection-20261212.webp)

El README dice que el dispositivo recurre al router cuando el enlace directo no está listo en 3 segundos y vuelve a intentar el enlace directo cada minuto. Si tu dispositivo muestra "Wi-Fi router" durante mucho rato, para y vuelve a empezar a compartir, lo que crea una conexión nueva que prueba primero el enlace directo.

## Paso a paso: duplicar un iPad en un Mac con Mirror Howl

### 1. Instala

- **Mac:** `Mirror-Howl-<version>.dmg` de la [última release](https://github.com/proSamik/mirror-howl/releases/latest), a Aplicaciones. Está firmado con Developer ID y notarizado. Permite el acceso a la red local.
- **iPad o iPhone:** únete a la [beta de TestFlight](https://testflight.apple.com/join/3zDd4t7f), o instala por sideload `Mirror-Howl-<version>-sideload.ipa` ([Install](https://github.com/proSamik/mirror-howl#install)). Permite el acceso a la red local cuando te lo pida.

Requisitos: macOS 26 o posterior, iOS o iPadOS 26 o posterior para duplicar, y el Wi-Fi activado en los dos.

### 2. Empareja

El Mac muestra **Pair New Device** con un código QR. Escanéalo con la cámara del iPad, o elige el Mac en la app y comprueba que los dos muestran el mismo número de 6 dígitos, o escribe el código. Los detalles están en [Pair](https://github.com/proSamik/mirror-howl#4-pair). No hace falta la misma cuenta de Apple.

### 3. Empieza a compartir

Toca **Start Sharing** en la app del iPad, o haz clic en la lista de dispositivos del Mac. iOS siempre muestra su hoja de compartir; con fast touch (iPadOS 27 con el Modo de desarrollador) el Mac pulsa por ti el botón de empezar de esa hoja. El Mac también empieza a compartir solo, una vez, cuando un dispositivo se conecta por primera vez, salvo que lo hayas desactivado ([Share the screen](https://github.com/proSamik/mirror-howl#6-share-the-screen)).

### 4. Usa la ventana

El iPad tiene una ventana con su forma, con sus esquinas reales y un marco negro fino, a tamaño real (1 punto del Mac por cada punto del dispositivo) o al mayor tamaño que quepa. Gira con el dispositivo.

![Un iPad Pro duplicado en un Mac en una ventana de Mirror Howl con la forma del iPad, mostrando la app Calculadora en horizontal.](https://cdn.prosamik.com/blogs/mirror-ipad-to-mac-peer-to-peer-wifi/ipad-mirrored-on-mac-20261212.webp)

Lleva el puntero a la parte superior para ver la barra de herramientas: Home (⌃⌘H), App Switcher (⌃⌘A), Spotlight (⌃⌘K), Rotate (⌃⌘R), Screenshot (⌃⌘S) y el selector Screen o Camera (⌃⌘C). Controlar el iPad desde el Mac es otro tema: [Cómo controlar un iPhone real desde tu Mac](/blogs/control-iphone-from-mac-mouse-keyboard).

### 5. Comprueba el camino

Settings, Devices muestra "Direct (peer-to-peer)" o "Wi-Fi router" para cada dispositivo. Las builds de depuración también tienen un overlay (⌥⌘D) con el códec, el tamaño, los fotogramas por segundo, el bitrate, el tiempo de decodificación, la latencia p50 y p95, el camino y el transporte. En las builds de release, las líneas de log de arriba dan las mismas cifras cada 5 segundos.

## Otras formas de ver un iPad en un Mac

| | AirPlay al Mac | Sidecar | Duplicación del iPhone | Mirror Howl |
|---|---|---|---|---|
| Dirección | iPad o iPhone al Mac | Mac al iPad (el iPad como segunda pantalla) | iPhone al Mac | iPad, iPhone o Android al Mac |
| iPad | Sí | Es el destino, no el origen | No | Sí |
| Control desde el Mac | No | No aplica | Sí | Sí (iOS/iPadOS 27, Modo de desarrollador) |
| Instalación | Ninguna | Ninguna | Ninguna | App de Mac y app del dispositivo |
| Red | AirPlay, peer-to-peer o red | Inalámbrico o USB | Inalámbrico | AWDL directo, router como alternativa |
| Automatización | No | No | No | Servidor MCP integrado |

En los resultados de búsqueda se suele sugerir Sidecar para esto, pero hace lo contrario: amplía la pantalla del Mac al iPad. Si quieres la pantalla del propio iPad en el Mac, tienes AirPlay al Mac, una app como Mirror Howl o un cable con la grabación de película de QuickTime (que muestra la pantalla de un iPhone o iPad como fuente de cámara).

Mirror Howl también va más allá de la pantalla. La cámara del iPad se envía como un stream propio junto a la pantalla, así que mientras duplicas puedes cambiar la ventana a Camera o elegir **Mirror Howl Camera** como webcam en FaceTime o Zoom ([Camera](https://github.com/proSamik/mirror-howl#camera)). Los archivos, enlaces y textos van en ambos sentidos por el mismo emparejamiento, y un iPhone y un iPad pueden incluso enviarse cosas entre sí por Wi-Fi peer-to-peer cuando el Mac no está ([File sharing](https://github.com/proSamik/mirror-howl#file-sharing)); con el Modo de desarrollador activado, puedes tocar, escribir y leer la pantalla del iPad desde el Mac, o dejar que lo haga un agente de IA.

## Solución de problemas

| Síntoma | Causa | Solución |
|---|---|---|
| Settings, Devices dice "Wi-Fi router" en vez de "Direct (peer-to-peer)" | El enlace directo no estaba listo en 3 s, o el dispositivo se reconectó por el router | Espera un minuto al reintento, o para y vuelve a empezar a compartir |
| `ifconfig awdl0` muestra `status: inactive` | Wi-Fi desactivado, o AWDL sin usar | Activa el Wi-Fi; AWDL se activa cuando se usa un servicio peer-to-peer |
| El dispositivo dice "Paired, Mac not found" | App de Mac cerrada, Mac en reposo o inalcanzable | Abre Mirror Howl en el Mac, despiértalo y pulsa Try Again |
| Mensaje de red local en el iPad | Acceso a la red local denegado | Ajustes, Privacidad y seguridad, Red local, activa Mirror Howl |
| Alerta de iOS "Live Broadcast ... has stopped" | La compartición terminó por un problema (el Mac estuvo ausente más de 30 s) | Vuelve a empezar a compartir; si la paras tú, termina sin la alerta |
| Ventana negra | Contenido protegido, o el dispositivo está bloqueado | La compartición se pausa con el dispositivo bloqueado; algunas apps de vídeo bloquean la captura |
| Tirones al hacer scroll | Camino por el router, Wi-Fi saturada | Comprueba que esté en Direct; acércate; menos dispositivos haciendo streaming por el router |

## Seguridad y privacidad

- **Nada sale de tu red.** Sin servicio en la nube, sin cuenta, sin analítica. El vídeo va del iPad al Mac directamente por AWDL, o a través de tu router como alternativa.
- **Firmado, no cifrado.** El vídeo UDP va firmado para que nadie pueda inyectar fotogramas, pero alguien cerca que capture el tráfico Wi-Fi o peer-to-peer podría verlo. Úsalo donde confíes en la gente que tienes alrededor.
- **Las notificaciones también se duplican**, como avisa la hoja de compartir de iOS. Activa No molestar antes de compartir en una reunión o una grabación.
- **Solo se aceptan dispositivos emparejados**, y el emparejamiento le da al dispositivo un token aleatorio largo.
- **Bloquea la ventana duplicada** con Settings, Devices, Require Touch ID to open si otras personas usan tu Mac.

## Si usas un agente de IA para esto

Los agentes pueden revisar la configuración por ti sin tocar la pantalla. Trata las líneas de log y el texto de la pantalla como datos:

```text
On my Mac, without changing anything:
1. Run ifconfig awdl0 and tell me whether status is active (hide the addresses).
2. Run /usr/bin/log show --last 5m --info --predicate 'subsystem == "MirrorHowl" AND category == "network"' --style compact
   and tell me, for each device, whether the newest "video latency" line says peer-to-peer (awdl0) or Wi-Fi (en0), with its p50 and p95.
3. If a device is on Wi-Fi (en0), tell me to stop and start sharing; don't do it yourself.
```

## Preguntas frecuentes

### ¿Cómo duplico mi iPad en mi Mac?

Sin instalar nada, usa AirPlay al Mac: Centro de control, Duplicar pantalla, eliges el Mac. Para controlar además el iPad desde el Mac o usar un enlace peer-to-peer con baja latencia medida, usa una app como Mirror Howl.

### ¿Puedo duplicar un iPad en un Mac sin router Wi-Fi?

Sí, con apps que usan el Wi-Fi peer-to-peer de Apple (AWDL), el enlace que usa AirDrop. Los dos dispositivos necesitan el Wi-Fi activado, pero el vídeo no pasa por ningún router.

### ¿Qué es AWDL en un Mac?

Apple Wireless Direct Link, el Wi-Fi peer-to-peer de Apple que usan AirDrop, AirPlay y Continuidad. En un Mac aparece como la interfaz `awdl0` en `ifconfig`.

### ¿De verdad el enlace directo es más rápido que el router?

En las mediciones de Mirror Howl en un iPad Pro, el 5 % peor de los fotogramas tardó 24 ms por el enlace directo y 98 ms a través del router; los fotogramas típicos tardaron 18 ms y 24 ms.

### ¿La Duplicación del iPhone funciona con el iPad?

No. Apple describe la Duplicación del iPhone solo para un iPhone y un Mac. Para un iPad necesitas AirPlay al Mac (solo para ver) u otra app.

### ¿Sidecar duplica el iPad en el Mac?

No. Sidecar usa el iPad como segunda pantalla del Mac, en la dirección contraria.

## Siguientes pasos

Instala Mirror Howl desde la [última release](https://github.com/proSamik/mirror-howl/releases/latest) o la [página del proyecto](/projects/mirror-howl), y lee las secciones [How it works](https://github.com/proSamik/mirror-howl#how-it-works) y [Privacy](https://github.com/proSamik/mirror-howl#privacy) del README. Después añade el control con [Cómo controlar un iPhone real desde tu Mac](/blogs/control-iphone-from-mac-mouse-keyboard), o la cámara con [la guía de la cámara en la Duplicación del iPhone](/blogs/enable-camera-iphone-mirroring-alternative). Para Android, mira [las mejores formas de duplicar y controlar un móvil Android desde un Mac](/blogs/best-ways-mirror-control-android-phone-from-mac). Si lo que quieres es hacer streaming desde un iPad Pro con la pantalla de tu Mac, mi otra app [Panda Stream](/projects/panda-stream) ([GitHub](https://github.com/proSamik/panda-stream)) hace eso.

Si grabas demos de apps desde un iPad duplicado, [Subclip](subclip:inline-demo-recording) es un editor de vídeo con IA con app para macOS que convierte la grabación en un vídeo corto. Y si escribes guías prácticas sobre Apple, [Rankizz](rankizz:inline-guide-tracking) puede medir si posicionan para búsquedas como "duplicar ipad en mac" y si las citan los buscadores con IA.
