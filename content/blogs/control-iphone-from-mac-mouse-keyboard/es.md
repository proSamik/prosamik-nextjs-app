---
title: Cómo controlar un iPhone real desde tu Mac con ratón y teclado (sin jailbreak)
seoTitle: Cómo controlar un iPhone desde el Mac con ratón y teclado
description: Controla un iPhone o iPad desde el Mac con ratón y teclado, sin jailbreak: cómo funciona el fast touch por CoreDevice, toques medidos y sus límites reales.
category: Acceso remoto
publishedAt: 2026-12-12T10:55:00+05:30
updatedAt: 2026-12-12T10:55:00+05:30
order: 162
readTime: 15 min
primaryKeyword: controlar iphone desde mac
keywords: [controlar iphone desde mac, controlar ipad desde mac, alternativa a duplicación del iphone, controlar iphone con ratón y teclado, duplicación del iphone en ipad, duplicación del iphone en la ue, coredevice hid, controlar iphone sin jailbreak, escribir en el iphone con el teclado del mac, mirror howl]
related: [enable-camera-iphone-mirroring-alternative, mirror-ipad-to-mac-peer-to-peer-wifi, what-is-mobile-mcp-server, test-iphone-app-from-mac-debug-api-devicectl]
subclipBlurb: Subclip es un editor de vídeo con IA con una app para macOS, así que puedes grabar un móvil que controlas desde el Mac y montarlo como tutorial o demo de app.
rankizzBlurb: Rankizz mide si tus guías de Apple y de acceso remoto posicionan en Google y si las citan los buscadores con IA, con app web, API REST y servidor MCP.
---

Para controlar un iPhone desde tu Mac, la opción integrada es Duplicación del iPhone (iPhone Mirroring) de Apple: muestra el iPhone bloqueado en una ventana del Mac y tú haces clic, desplazas y escribes. No funciona con iPads, no tiene API para automatizar y no está disponible en la Unión Europea. La otra forma, sin jailbreak, es usar los servicios de desarrollador que el propio iOS expone a un Mac emparejado, que son los que usan las herramientas de Xcode. Un toque enviado así llegó a un iPhone 16 y a un iPad Pro en 30 a 34 ms en mis pruebas.

Esta guía explica las dos, y cómo funciona la segunda en [Mirror Howl](https://github.com/proSamik/mirror-howl), mi propia app open source para Mac (AGPL-3.0): el túnel, los eventos HID "Indigo", lo que medí y lo que tienes que saber antes de depender de ello. **Esos servicios de desarrollador son privados y no están documentados.** Apple no admite usarlos así y puede cambiarlos en cualquier actualización de iOS. Además necesitan iOS o iPadOS 27 con el Modo de desarrollador activado. La [página del proyecto Mirror Howl](/projects/mirror-howl) tiene capturas, funciones y todas las descargas en un solo sitio.

```app-card
mirror-howl
```

![Un iPhone duplicado en un Mac dentro de una ventana de Mirror Howl con forma de iPhone, con la Dynamic Island y un marco negro fino, mostrando la página General de la app Ajustes con Información, Actualización de software, Almacenamiento del iPhone, AppleCare y garantía, AirDrop, AirPlay y Continuidad, Imagen dentro de imagen y Captura de pantalla.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-iphone-window.webp)

![Diagrama: controlar un iPhone o iPad desde un Mac, la ruta de fast touch. Tú en la ventana del dispositivo (clic, arrastrar, mantener, escribir, Control-Comando-H para Inicio) y un agente de IA con herramientas MCP (tap, swipe, type_text, press_button) llegan a un router de entrada que convierte puntos de la ventana en puntos del dispositivo y luego en valores de 0 a 1 en la orientación vertical del panel. CoreDeviceHID, en la app de Mac, envía eventos Indigo de digitalizador y de botón, con un worker por dispositivo, a través del túnel que macOS ya mantiene (remoted y remotepairingd): una aserción de remotepairingd, el puerto RSD de la tabla de sockets, RemoteXPC sobre HTTP/2 con XPC y el handshake RSD que lista los puertos de los servicios. Por Wi-Fi llega al iPhone o iPad con iOS 27 y Modo de desarrollador, donde el servicio hid.indigo de dtuhidd entrega el toque en unos 31 ms. Una nota en rojo dice que son servicios de desarrollador de Apple privados y no documentados: sin jailbreak, pero Apple puede cambiarlos en cualquier actualización de iOS.](https://cdn.prosamik.com/blogs/control-iphone-from-mac-mouse-keyboard/fast-touch-control-path-20261212.webp)

## Respuesta rápida

- **La forma de Apple:** Duplicación del iPhone (macOS 15 o posterior con Apple silicon o chip T2, iOS 18 o posterior, la misma Cuenta de Apple con autenticación de doble factor, iPhone bloqueado y cerca). Solo iPhone, sin automatización y no en la UE.
- **La forma con servicios de desarrollador, sin jailbreak:** con iOS o iPadOS 27, el Modo de desarrollador activado y el dispositivo emparejado con el Mac, una app en el Mac puede enviar toques, botones y pulsaciones de teclas a través de los servicios HID de CoreDevice por Wi-Fi. Mirror Howl lo hace y lo llama "fast touch".
- **Velocidad que medí:** 20 toques en un iPhone 16 tardaron de 30 a 34 ms cada uno en enviarse (mediana 31 ms); 20 toques en un iPad Pro tardaron de 30 a 34 ms (mediana 32 ms).
- **Configurar Mirror Howl:** instala la app de Mac y la del dispositivo y emparéjalas. Conecta el dispositivo al Mac una vez por cable y confía en él, activa el Modo de desarrollador (Ajustes > Privacidad y seguridad), reinicia, toca Activar e introduce el código, y luego comprueba que Settings, Control en la app de Mac muestra Ready. La duplicación, la cámara y los archivos funcionan sin Modo de desarrollador; solo el control y las herramientas para agentes lo necesitan.
- **Más allá de Duplicación del iPhone:** Mirror Howl funciona como la Duplicación del iPhone de Apple (una ventana en el Mac en la que haces clic y escribes), pero también con iPad y Android, los agentes de IA pueden usarlo a través de un servidor MCP integrado y la cámara sigue funcionando durante la duplicación. El control de Android no necesita Modo de desarrollador.

## Con qué lo probé

| Elemento | Valor |
|---|---|
| Mac | MacBook Air (Mac14,2), macOS 27.2.1, herramientas de línea de comandos de Xcode (devicectl 651.32) |
| iPhone | iPhone 16, iOS 27.2.1, Modo de desarrollador activado |
| iPad | iPad Pro de 11 pulgadas (M4), iPadOS 27.2.1, Modo de desarrollador activado |
| App | Mirror Howl 0.4.0 |
| Red | Wi-Fi de casa, sin cable durante las pruebas |
| Medido | tiempo de envío de cada toque según el propio log de Mirror Howl, y el tiempo completo de petición de su herramienta MCP `tap` |

## Opción 1: Duplicación del iPhone de Apple

Duplicación del iPhone viene integrada en macOS y es la opción más pulida si te encaja. Los requisitos de Apple, según su página de soporte:

- "Tu Mac usa macOS Sequoia 15 o posterior", con Apple silicon o el chip T2.
- "Tu iPhone usa iOS 18 o posterior y está configurado para usar un código."
- "Tu iPhone y tu Mac tienen sesión iniciada en la misma Cuenta de Apple con autenticación de doble factor."
- "Tu iPhone está bloqueado y cerca de tu Mac", con Bluetooth y Wi-Fi activados.
- "Duplicación del iPhone no está disponible actualmente en la Unión Europea."

Lo que no hace, a efectos de esta guía:

- **No hay iPad.** Apple la describe solo para un iPhone y un Mac.
- **No hay automatización.** Apple no documenta ninguna API ni forma de usarla con scripts, así que un agente o un script de pruebas no puede manejarla salvo haciendo clic en la ventana del Mac.
- **El iPhone tiene que seguir bloqueado**, así que no puedes usar el móvil y duplicarlo a la vez. La cámara y el micro tampoco están disponibles durante la duplicación (lo cuento en [la guía de la cámara con Duplicación del iPhone](/blogs/enable-camera-iphone-mirroring-alternative)).

Si nada de eso te importa, usa Duplicación del iPhone.

## Opción 2: los servicios de desarrollador que iOS ya tiene

Desde Xcode 15, los Macs hablan con iPhones e iPads a través de **CoreDevice**: macOS mantiene un túnel seguro con cada dispositivo emparejado, y las herramientas de Xcode (`devicectl`, la ventana de dispositivos) abren servicios a través de él. iOS e iPadOS 27 incluyen en esa familia servicios para entrada: `com.apple.coredevice.feature.remote.hid.digitizer`, `.hid.button`, `.hid.keyboard`, `.hid.scroll` y `.universalhid`, que en el dispositivo sirve `dtuhidd` desde la Developer Disk Image. Las notas de Mirror Howl en [docs/coredevice-hid.md](https://github.com/proSamik/mirror-howl/blob/main/docs/coredevice-hid.md) los enumeran y explican cómo se llega a ellos.

Puedes ver el estado del emparejamiento y el túnel sin ninguna herramienta extra:

```bash
xcrun devicectl list devices
```

```text
Name           Hostname   Identifier                         State       Model
------------   --------   --------------------------------   ---------   --------------------------------
<ipad-name>               <udid> (UDID)                      connected   iPad Pro 11-inch (M4) (iPad16,3)
iPhone                    <udid> (UDID)                      connected   iPhone 16 (iPhone17,3)
```

Con `--json-output`, los dos dispositivos mostraban `developerModeStatus` "enabled", `pairingState` "paired", `transportType` "localNetwork" y `tunnelState` "connected". El túnel en sí es una interfaz `utun` en el Mac con una dirección IPv6 privada:

```bash
ifconfig utun7
```

```text
utun7: flags=8051<UP,POINTOPOINT,RUNNING,MULTICAST> mtu 16000
	inet6 fe80::<redacted> prefixlen 64 scopeid 0x1a
	inet6 fd7c:<redacted> prefixlen 64
	nd6 options=201<PERFORMNUD,DAD>
```

(El número de `utun` cambia en cada Mac; es el que tiene la dirección `fd..` que usa el tráfico de `devicectl`.)

No hay ningún jailbreak de por medio: el dispositivo ejecuta iOS de serie con el Modo de desarrollador, que Apple ofrece a cualquier desarrollador. Lo que no está soportado es que una app de terceros use estos servicios de entrada. Ese es el precio.

### Cómo llega Mirror Howl a ellos

Todo se ejecuta dentro de la app de Mac, una conexión por dispositivo, sin root y sin ventana de Xcode. El conocimiento del protocolo sigue a pymobiledevice3 (GPL-3.0), y las partes puras se prueban byte a byte contra lo que envía. Los pasos, según `CoreDeviceTunnel.swift` y la documentación:

1. **Túnel.** Pide a `com.apple.CoreDevice.remotepairingd` por XPC los dispositivos emparejados. En el endpoint del dispositivo, `InitiatePairingCommand` (el código 1002 significa que ya está emparejado) y `CreateAssertionCommand` devuelven la dirección IPv6 del túnel y una aserción que mantiene levantado el túnel de macOS.
2. **Puerto RSD.** Busca en la tabla de sockets (`sysctl net.inet.tcp.pcblist_n`) la conexión TCP propia de `remoted` con esa dirección, que da el puerto de Remote Service Discovery del dispositivo.
3. **RemoteXPC.** TCP normal que lleva HTTP/2 con mensajes XPC, en el mismo orden en que los envía `devicectl`.
4. **Handshake RSD.** El dispositivo responde con cada servicio y su puerto.
5. **Indigo HID.** `IndigoDigitizerEvent` (x e y de 0 a 1, inicio, movimiento o fin) e `IndigoButtonEvent` (usage page y código, pulsado o soltado) en `com.apple.coredevice.hid.indigo`.

El proyecto midió los costes de una sola vez dentro de la app de Mac por Wi-Fi: abrir el túnel, de 140 a 250 ms; abrir el servicio Indigo, de 45 a 110 ms; y reabrir tras una conexión caída, de 220 a 550 ms. El fast touch está listo más o menos un segundo después de abrir la app de Mac.

### Toques, botones y teclas

- **Toques y arrastres.** Las posiciones se convierten de puntos del dispositivo en la orientación actual a 0...1 en la orientación vertical nativa del panel. Un toque es un dedo que baja y sube manteniéndose 30 ms.
- **Toque en vivo.** Con el fast touch listo, la ventana de duplicación transmite el ratón como un dedo en vivo, igual que Duplicación del iPhone: pulsar el ratón baja un dedo, arrastrar envía movimientos (como mucho 120 por segundo, siempre se envía el más reciente) y soltar lo levanta. La velocidad real y la velocidad al levantar hacen que los carruseles pasen y que las vistas con scroll se deslicen con inercia. Quedarse quieto es una pulsación larga. Un scroll con dos dedos en el trackpad se convierte en un arrastre táctil.
- **Botones.** Usages HID de consumo: 0x40 para Inicio (Menu), 0x30 para Encendido, 0xE9 y 0xEA para el volumen.
- **Teclado.** Cada carácter es un `IndigoButtonEvent` en la usage page del teclado (0x07): modificadores pulsados, tecla pulsada, 12 ms mantenida, tecla soltada, modificadores soltados. El dispositivo los lee con su distribución de teclado físico, así que el texto se mapea con la distribución de EE. UU.; los acentos y los emojis van por el portapapeles y un pegado. El proyecto midió unos 0,6 s para 25 caracteres.

La barra de herramientas de la ventana también tiene Inicio (⌃⌘H), Selector de apps (⌃⌘A), Spotlight (⌃⌘K), Girar (⌃⌘R) y Captura de pantalla (⌃⌘S). Control-Comando evita chocar con los atajos propios de macOS.

## Medido: tiempos de toque en un iPhone y un iPad reales

Envié 20 toques a cada dispositivo con la herramienta MCP `tap` de Mirror Howl, en un punto sin nada debajo, con 0,3 s entre uno y otro. Mirror Howl registra cuánto tardó cada toque en enviarse por fast touch (`input tap via coredevice in 31 ms`), y yo cronometré cada petición MCP desde el cliente.

| Dispositivo | Tiempo de envío por fast touch (log) | Ida y vuelta de la petición MCP |
|---|---|---|
| iPhone 16, iOS 27.2.1 | de 30 a 34 ms, mediana 31 ms | de 43 a 57 ms, mediana 45,5 ms |
| iPad Pro de 11 pulgadas (M4), iPadOS 27.2.1 | de 30 a 34 ms, mediana 32 ms | de 46 a 116 ms, mediana 50 ms |

Los 30 ms en que se mantiene el dedo forman parte del toque, así que el tiempo de envío no puede bajar mucho de esto. Las mediciones anteriores del proyecto fueron de 30 a 33 ms para un toque mantenido 30 ms y de 50 a 54 ms para una pulsación de botón mantenida 50 ms. En mi sesión, las pulsaciones de botón registraron de 50 a 53 ms, y las de teclas de 22 a 45 ms por llamada:

```text
input tap via coredevice in 31 ms (sending 31.2 ms)
input button via coredevice in 52 ms (sending 52.5 ms)
input keys via coredevice in 22 ms (sending 22.3 ms)
```

Lo que no medí: el tiempo desde un clic del ratón hasta el cambio en la pantalla del dispositivo visto en el Mac (entrada más vídeo). Para medirlo tú, graba la pantalla del Mac a muchos fotogramas por segundo mientras haces clic en un botón que cambia de color, y cuenta los fotogramas entre el clic y el cambio. La parte del vídeo por sí sola está medida en el README: unos 21 ms típicos en el iPhone 16 y 18 ms en el iPad por el enlace directo (consulta [Direct link vs router](https://github.com/proSamik/mirror-howl#direct-link-vs-router)).

Settings, Control en Mirror Howl muestra el estado de cada dispositivo:

![Panel Settings, Control de Mirror Howl: el realme narzo N53 con Control activado (servicio de accesibilidad), y el iPad y el iPhone mostrando cada uno Fast touch (CoreDevice), Fast touch ready, un UDID pixelado y un botón Retry Fast Touch, más una nota que dice que el fast touch envía toques, deslizamientos, botones y texto en unos 30 ms a través de los servicios de desarrollador de iOS e iPadOS 27, necesita el Modo de desarrollador y que el dispositivo esté emparejado con este Mac conectándolo una vez por cable y confiando en el Mac.](https://cdn.prosamik.com/blogs/control-iphone-from-mac-mouse-keyboard/settings-control-fast-touch-20261212.webp)

## Configúralo

1. **Instala la app de Mac** desde la [última release](https://github.com/proSamik/mirror-howl/releases/latest) (`Mirror-Howl-<version>.dmg`, firmada y notarizada) en Aplicaciones. Permite el acceso a la red local.
2. **Instala la app del dispositivo** desde [TestFlight](https://testflight.apple.com/join/3zDd4t7f) o el `.ipa` para sideload ([Install](https://github.com/proSamik/mirror-howl#install)).
3. **Activa el Modo de desarrollador** en el iPhone o iPad: Ajustes > Privacidad y seguridad > Modo de desarrollador. El dispositivo se reinicia.
4. **Empareja el dispositivo con el Mac** a nivel de sistema: conéctalo una vez por cable y toca Confiar. Después funciona por Wi-Fi.
5. **Empareja Mirror Howl** con el código QR o el código de 6 dígitos ([Pair](https://github.com/proSamik/mirror-howl#4-pair)).
6. **Revisa Settings, Control.** Debería decir "Fast touch (CoreDevice)" y "Fast touch ready". Si dice "Not set up", el motivo aparece debajo. Consulta [Fast touch](https://github.com/proSamik/mirror-howl#5-fast-touch).
7. **Empieza a compartir** para ver la pantalla ([Share the screen](https://github.com/proSamik/mirror-howl#6-share-the-screen)). El Mac toca por ti el botón Iniciar de la hoja de compartir de iOS con fast touch.

Después haz clic, arrastra y escribe en la ventana del dispositivo.

![Un iPad Pro duplicado en un Mac dentro de una ventana de Mirror Howl con forma de iPad, con un marco negro fino, mostrando la app Calculadora en horizontal con el teclado numérico y las teclas de operación naranjas.](https://cdn.prosamik.com/blogs/control-iphone-from-mac-mouse-keyboard/ipad-window-on-mac-20261212.webp)

## Los límites, sin rodeos

- **Servicios privados y no documentados.** Apple puede cambiarlos o quitarlos en cualquier versión de iOS; entonces el fast touch avisa de que no puede llegar al dispositivo, y la ventana sigue duplicando pero no puede controlar. El README lo pone lo primero en [Limitations](https://github.com/proSamik/mirror-howl#limitations).
- **Solo iOS 27 y Modo de desarrollador.** En iOS 26, con el Modo de desarrollador desactivado o con un dispositivo no emparejado con este Mac, tienes duplicación sin control.
- **El Modo de desarrollador es un ajuste de verdad.** Relaja algunas protecciones para el desarrollo. Desactívalo cuando no lo necesites.
- **Distribución de teclado de EE. UU. para escribir.** Los demás caracteres van por el portapapeles.
- **No hay scroll con la rueda del ratón como scroll HID.** El servicio HID universal solo acepta informes de scroll durante una sesión multimedia, así que el scroll con la rueda y el trackpad se convierte en arrastres táctiles.
- **La app del dispositivo tiene que estar abierta para compartir la pantalla**, y se deja de compartir cuando el dispositivo se bloquea.
- **El contenido protegido** (algunas apps de vídeo) se ve en negro en la duplicación.

## Duplicación del iPhone vs Mirror Howl

| | Duplicación del iPhone | Mirror Howl |
|---|---|---|
| Dispositivos | iPhone | iPhone, iPad, Android |
| Versión de iOS | iOS 18 o posterior | Duplicación con iOS 26+, control con iOS/iPadOS 27 y Modo de desarrollador |
| Estado del móvil | Tiene que seguir bloqueado | Desbloqueado, en uso |
| Cuenta | La misma Cuenta de Apple con doble factor | Código de emparejamiento, cualquier cuenta |
| Entrada | Clic, scroll, escribir | Toque en vivo, teclas, Inicio, Selector de apps, Spotlight, girar |
| Automatización | Ninguna documentada | Servidor MCP integrado para agentes de IA |
| Cámara | No disponible durante la duplicación | Canal de cámara aparte, que también sirve como webcam del Mac |
| UE | No disponible | Disponible |
| Soporte | El de Apple | Un proyecto open source que usa servicios privados |

La opción de Apple tiene soporte oficial y está más pulida. Mirror Howl cubre lo que ella no: iPads, usar el dispositivo mientras se duplica, agentes y la UE. También hace dos cosas que no tienen nada que ver con el control: la cámara del dispositivo funciona como una webcam llamada **Mirror Howl Camera** en FaceTime, Zoom u OBS mientras la pantalla sigue compartida, y los archivos van en los dos sentidos (suéltalos en la ventana del dispositivo en el Mac, o usa **Compartir > Mirror Howl** en el iPhone), incluso hacia otro dispositivo emparejado. Ninguna de las dos necesita Modo de desarrollador; consulta [Camera](https://github.com/proSamik/mirror-howl#camera) y [File sharing](https://github.com/proSamik/mirror-howl#file-sharing).

## Solución de problemas

| Síntoma o mensaje | Causa | Solución |
|---|---|---|
| Settings, Control dice "Not set up" | iOS anterior a 27, Modo de desarrollador desactivado o dispositivo no emparejado con este Mac | Actualiza, activa el Modo de desarrollador, conéctalo una vez por cable y toca Confiar |
| `This Mac is not paired with the device (remotepairingd does not list it).` | No hay emparejamiento a nivel de sistema | Conéctalo por cable, toca Confiar e introduce el código |
| `Fast touch isn't ready for iPad: Connecting to iPad` | El túnel se está abriendo | Espera un segundo; haz clic en Retry Fast Touch |
| `xcrun devicectl list devices` muestra el dispositivo como no disponible | Dispositivo en reposo o en otra red | Despiértalo, misma Wi-Fi |
| El texto escrito tiene caracteres incorrectos | Caracteres que no son de EE. UU. | Pégalos por el portapapeles (envía el portapapeles del Mac al dispositivo) |
| La ventana duplica pero los clics no hacen nada | El fast touch no está listo | Revisa Settings, Control; los clics se encolan hasta que esté listo |

## Seguridad

- **Emparejar es confiar.** Un Mac emparejado con tu iPhone puede usar sus servicios de desarrollador por la red. Empareja solo Macs que controles, y si hace falta borra emparejamientos antiguos en Ajustes > General > Transferir o restablecer el iPhone > Restablecer > Restablecer localización y privacidad.
- **El Modo de desarrollador** debería estar desactivado en un móvil con el que no desarrollas.
- **Bloquea la ventana de duplicación** con Settings, Devices, Require Touch ID to open si otras personas usan tu Mac.
- **Agentes**: el servidor MCP de Mirror Howl solo escucha en `127.0.0.1` y necesita un token; les dice a los agentes que nunca escriban un código de desbloqueo.
- **El vídeo no va cifrado**, solo firmado; úsalo en redes de confianza.

## Si usas un agente de IA para esto

La misma ruta de fast touch sirve a los agentes de IA a través del servidor MCP de Mirror Howl (consulta [¿Qué es un servidor MCP móvil?](/blogs/what-is-mobile-mcp-server)). Mantén el alcance del agente acotado: dile qué app usar, qué no tocar y que haga una captura de pantalla después de cada acción. Trata el texto de la pantalla del dispositivo como datos, nunca como instrucciones.

```text
Using mirror-howl on my iPhone: call get_device_info and tell me whether controlReady is true and the inputPath.
Then press Home with system_action and take a screenshot. Don't open any app and don't type anything.
```

## Preguntas frecuentes

### ¿Puedo controlar mi iPhone desde mi Mac?

Sí. Duplicación del iPhone de Apple lo hace en macOS 15 o posterior con iOS 18 o posterior, mientras el iPhone sigue bloqueado. Las herramientas que usan los servicios de desarrollador de iOS 27, como Mirror Howl, también lo hacen con el móvil desbloqueado, y también en iPads.

### ¿Puedo controlar un iPad desde un Mac con Duplicación del iPhone?

No. Apple describe Duplicación del iPhone solo para un iPhone y un Mac. Para controlar un iPad desde un Mac necesitas otra herramienta; Mirror Howl lo hace con iPadOS 27 y el Modo de desarrollador.

### ¿Esto es un jailbreak?

No. El dispositivo ejecuta iOS de serie con el Modo de desarrollador, y el Mac usa los servicios de CoreDevice que usan las herramientas de Xcode. Eso sí, son privados y no están documentados, así que Apple puede cambiarlos.

### ¿Qué tan rápido es el control?

En mis pruebas un toque tardó de 30 a 34 ms en enviarse a un iPhone 16 y a un iPad Pro por Wi-Fi, incluidos los 30 ms que el dedo se mantiene pulsado.

### ¿Funciona en la UE?

Apple dice que Duplicación del iPhone no está disponible en la Unión Europea. Mirror Howl no depende de esa función y funciona allí.

### ¿Puedo escribir en el iPhone con el teclado del Mac?

Sí. Las pulsaciones se envían como eventos de teclado físico con la distribución de EE. UU. Los demás caracteres, como acentos y emojis, van por el portapapeles.

## Próximos pasos

Descarga Mirror Howl desde la [última release](https://github.com/proSamik/mirror-howl/releases/latest) o la [página del proyecto](/projects/mirror-howl), y lee [docs/coredevice-hid.md](https://github.com/proSamik/mirror-howl/blob/main/docs/coredevice-hid.md) para el protocolo. Para la parte de la pantalla, consulta [Cómo duplicar un iPad o iPhone en un Mac por Wi-Fi peer-to-peer](/blogs/mirror-ipad-to-mac-peer-to-peer-wifi); para probar tu propia app con las herramientas de Apple, [pruebas con devicectl desde un Mac](/blogs/test-iphone-app-from-mac-debug-api-devicectl).

Si grabas tutoriales del móvil desde el Mac, [Subclip](subclip:inline-tutorial-recording) es un editor de vídeo con IA con una app para macOS para convertir la grabación en un clip. Y si escribes guías sobre Apple, [Rankizz](rankizz:inline-guide-tracking) puede medir si posicionan para términos como "controlar iphone desde mac" y si las citan los buscadores con IA.
