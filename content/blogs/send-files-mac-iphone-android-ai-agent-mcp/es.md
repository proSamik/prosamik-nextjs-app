---
title: Cómo enviar archivos entre un Mac y un iPhone o Android con un agente de IA (MCP)
seoTitle: Cómo enviar archivos al iPhone o Android con un agente de IA
description: Deja que Claude Code, Codex o Cursor envíen archivos de un Mac a un iPhone, iPad o móvil Android y los recuperen con un servidor MCP, con tiempos reales.
category: Servidores MCP
publishedAt: 2026-12-12T12:30:00+05:30
updatedAt: 2026-12-12T12:30:00+05:30
order: 175
readTime: 14 min
primaryKeyword: mcp enviar archivo al iphone
keywords: [mcp enviar archivo al iphone, agente de ia transferir archivos android, claude code enviar archivo al iphone, enviar archivo a android con agente de ia, transferencia de archivos mcp mac iphone, codex enviar archivo al móvil, agente de ia recibir archivo del móvil, enviar archivo al ipad desde la terminal del mac, mirror howl mcp archivos, list_received_files]
related: [best-ways-transfer-files-android-to-mac-wireless, what-is-mobile-mcp-server, add-mcp-server-cursor-claude-code-codex-vscode, ai-agent-test-app-real-iphone-android]
subclipBlurb: Subclip es un editor de vídeo con IA con app para macOS y herramientas MCP, así que las capturas y grabaciones que un agente saca de un móvil pueden acabar en un vídeo demo corto.
rankizzBlurb: Rankizz mide si tus guías para desarrolladores posicionan en Google y si las citan los buscadores con IA, con app web, API REST y servidor MCP.
---

Un agente de IA como Claude Code, Codex o Cursor puede enviar archivos de tu Mac a un iPhone, iPad o móvil Android, y encontrar los archivos que esos dispositivos le devuelven, si tiene un servidor MCP con herramientas de archivos. Esta guía usa el que viene en [Mirror Howl](https://github.com/proSamik/mirror-howl) ([página del proyecto](/projects/mirror-howl)): dos herramientas, `send_file_to_ipad` (del Mac a cualquier dispositivo emparejado) y `list_received_files` (lo que los dispositivos han enviado al Mac), por tu red local, sin nube y sin cuenta.

Mirror Howl es mi propia app open source (AGPL-3.0). La escribí para duplicar y controlar móviles y tablets desde un Mac, y compartir archivos salió de ahí. Todo lo de abajo lo ejecuté hoy en mis propios dispositivos: una prueba al estilo de un agente a través del servidor MCP, con las respuestas JSON reales, tiempos y checksums, más las cifras de dispositivo a dispositivo del mismo día.

```app-card
mirror-howl
```

![La app Mirror Howl en un iPad Pro, en horizontal: el Mac emparejado arriba, con el nombre pixelado, marcado como Paired, connected, con un botón Forget; Screen con Stop Sharing; Camera con el interruptor Send camera to the Mac apagado y Front y Back; y la sección Files abierta, con Send to (el Mac, pixelado), los botones Send Files o Photos, un interruptor Save received photos and videos to Photos, la línea de estado Received mh-agent-test-1MB 2.bin, y tres archivos que un agente envió desde el Mac: mh-agent-test-1MB 2.bin, mh-agent-test-20MB.bin y mh-agent-test-1MB.bin.](https://cdn.prosamik.com/blogs/send-files-mac-iphone-android-ai-agent-mcp/ipad-mirror-howl-files-received-20261212.webp)

## Respuesta rápida

- **Instala y empareja:** la app Mirror Howl para Mac y la app del dispositivo (TestFlight o IPA para iPhone y iPad, APK para Android) desde la [última release](https://github.com/proSamik/mirror-howl/releases/latest), y luego empareja con el código de 6 dígitos. Mira [Install](https://github.com/proSamik/mirror-howl#install).
- **Conecta tu agente:** en Settings, Agent de Mirror Howl hay un botón **Connect** para Claude Code, Codex, Claude Desktop, Cursor y VS Code ([Connect an agent](https://github.com/proSamik/mirror-howl#8-connect-an-agent)). El servidor corre en `http://127.0.0.1:48300/mcp` con un bearer token.
- **Del Mac al dispositivo:** el agente llama a `send_file_to_ipad` con un `path` del Mac (hasta 2 GB), o con `name` más `content_base64` para archivos pequeños generados al vuelo (hasta 20 MB). Pese al nombre, también funciona con iPhone y Android. Pasa el `device_id` de `list_devices` cuando haya más de un dispositivo conectado.
- **Del dispositivo al Mac:** en el dispositivo, **Compartir, Mirror Howl**, o Files y Photos dentro de la app. El agente llama a `list_received_files` para ver qué ha llegado a `~/Downloads/Mirror Howl` y quién lo envió.
- **Dónde acaban los archivos:** iPhone y iPad: app Archivos, En mi iPhone o En mi iPad, Mirror Howl, Received. Android: Descargas, Mirror Howl. Mac: `~/Downloads/Mirror Howl`.
- **Medido hoy:** 20 MiB del Mac al iPad en 1,65 s, del Mac al realme en 10,4 s y del realme al Mac en unos 11,8 s, todo con checksums SHA-256 que coinciden.

![Diagrama: cómo mueve archivos un agente de IA con el servidor MCP de Mirror Howl. El agente de IA (Claude Code, Codex, Cursor, VS Code) llama a send_file_to_ipad y list_received_files en el servidor MCP de la app Mirror Howl para Mac, en 127.0.0.1:48300/mcp, con un bearer token. La app de Mac habla con un iPhone o iPad por Wi-Fi peer-to-peer, donde los archivos acaban en la app Archivos en En mi iPad, Mirror Howl, Received, y con un móvil Android por la Wi-Fi de casa, donde los archivos acaban en Descargas, Mirror Howl y en la lista Received de la app. Los archivos que envían los dispositivos se guardan en el Mac en ~/Downloads/Mirror Howl. Medido a través del servidor MCP con 20 MiB de datos aleatorios y checksums iguales: del Mac al iPad 1,65 segundos, del Mac al realme 10,4 segundos, del realme al Mac unos 11,8 segundos.](https://cdn.prosamik.com/blogs/send-files-mac-iphone-android-ai-agent-mcp/agent-mcp-file-tools-diagram-20261212.webp)

## Dónde lo probé

| Elemento | Valor |
|---|---|
| Mac | MacBook Air (Mac14,2), macOS 27.2.1 |
| iPad | iPad Pro de 11 pulgadas (M4), iPadOS 27.2.1, con Mirror Howl abierto y compartiendo pantalla |
| Android | realme narzo N53 (RMX3761), Android 15, en Wi-Fi de 2,4 GHz |
| Mirror Howl | App de Mac 0.4.0, app de Android 0.4.0 (versionCode 4), servidor MCP `mirror-howl` 0.4.0 |
| Cliente del agente | Claude Code 2.1.346 (conectado con el botón Connect), y un script corto de Python que manda las mismas llamadas JSON-RPC para poder cronometrar cada una |
| Archivos de prueba | 1 MiB y 20 MiB desde `/dev/urandom` y una nota de texto de 27 bytes; todos borrados después en el Mac, el iPad y el móvil |
| Marcadores | `<token>`, `<device-id>`, `<user>`, `<phone-ip>`, `<port>` |

Los tiempos son tiempos reales de una petición MCP, medidos desde el cliente. Las cifras de dispositivo a dispositivo salen de otra prueba hecha ese mismo día, antes, con archivos de 50 MB.

## Qué hacen las herramientas de archivos

El servidor MCP de Mirror Howl tiene hoy 31 herramientas (`tools/list` las devolvió en 17 ms). Dos son para archivos. Esto es lo que dice el servidor de ellas, tal cual sale de `tools/list`:

```json
{
  "name": "send_file_to_ipad",
  "description": "Send a file to the device's Mirror Howl app; it is saved in Files, On My iPhone or On My iPad, Mirror Howl, Received. Give a path the Mac app can read, or name plus content_base64 for small files. The Mac opens the app if it is not connected. Max 2 GB.",
  "inputSchema": {
    "properties": {
      "content_base64": { "type": "string", "description": "File bytes, base64. For small files (up to 20 MB)." },
      "device_id": { "type": "string", "description": "Device id from list_devices. Optional when one device is connected." },
      "name": { "type": "string", "description": "File name when sending content_base64" },
      "path": { "type": "string", "description": "Path of the file on this Mac" }
    }
  }
}
```

```json
{
  "name": "list_received_files",
  "description": "Files the device sent to this Mac (saved in ~/Downloads/Mirror Howl), newest first.",
  "inputSchema": { "properties": {} }
}
```

La referencia completa está en [docs/mcp-tools.md](https://github.com/proSamik/mirror-howl/blob/main/docs/mcp-tools.md#tools). Algunos detalles de ahí que importan para los agentes:

- `send_file_to_ipad` "works for iPhone too", y en la práctica también para Android. El `path` tiene que poder leerlo la app de Mac.
- `list_received_files` no recibe `device_id`: lista los archivos de todos los dispositivos, del más nuevo al más antiguo, con `from` (el nombre del dispositivo) y `deviceId` cuando se conoce.
- Los archivos que una persona comparte desde el dispositivo con **Compartir, Mirror Howl** (Fotos, Archivos, cualquier app) llegan por la conexión propia de la extensión para compartir y aparecen en `list_received_files` como los demás.
- No hay ninguna herramienta para "sacar un archivo del móvil". Para obtener un archivo de un dispositivo, alguien tiene que compartirlo desde el dispositivo: tú, o el propio agente manejando la pantalla del dispositivo con las herramientas de toque y deslizamiento que también tiene Mirror Howl.

Las otras 29 herramientas (capturas, toques, escritura, apps, portapapeles, cámara, grabación) las cubro en [¿Qué es un servidor MCP móvil?](/blogs/what-is-mobile-mcp-server).

## Paso 1: instala Mirror Howl y empareja tus dispositivos

1. Descarga `Mirror-Howl-<version>.dmg` de la [última release](https://github.com/proSamik/mirror-howl/releases/latest), ábrelo y mueve la app a Aplicaciones.
2. En un iPhone o iPad, únete a la beta de TestFlight enlazada en el README, o instala el IPA por sideload. En Android, instala el APK de la misma release.
3. En el Mac, haz clic en **Pair New Device**, y en el dispositivo escanea el código QR o escribe el código de 6 dígitos.

Los archivos funcionan sin el Modo de desarrollador en iPhone y iPad, y sin el servicio de accesibilidad en Android. Eso solo hace falta para controlar el dispositivo desde el Mac ([Set up fast touch](https://github.com/proSamik/mirror-howl#set-up-fast-touch-iphone-and-ipad)). La transferencia de archivos tampoco necesita compartir pantalla: el realme tenía `"screenStreaming": false` en todos los envíos de esta prueba.

**Si no ves el dispositivo en el Mac:** los dos tienen que estar en la misma red, y la app de Mac necesita acceso a la red local (Ajustes del Sistema, Privacidad y seguridad, Red local).

## Paso 2: conecta tu agente al servidor MCP

En la app de Mac, abre Settings (Comando-coma), Agent, y haz clic en **Connect** junto a tu herramienta. Para Claude Code ejecuta el propio CLI de Claude Code; para Codex añade una tabla a `~/.codex/config.toml`; para Cursor escribe `~/.cursor/mcp.json`. Conserva tus otros servidores y guarda una copia de seguridad junto al archivo. **Test** hace un handshake MCP real.

Para hacerlo a mano en Claude Code (copia el token del panel Agent; no lo pegues en un chat):

```bash
claude mcp add --transport http --scope user mirror-howl http://127.0.0.1:48300/mcp --header "Authorization: Bearer <token>"
```

Compruébalo:

```bash
claude mcp list | grep mirror-howl
```

```text
mirror-howl: http://127.0.0.1:48300/mcp (HTTP) - ✔ Connected
```

Para ver cómo escribe el botón Connect la configuración de cada herramienta, mira [Cómo añadir un botón Connect de un clic para Claude Code, Codex, Cursor y VS Code](/blogs/add-mcp-server-cursor-claude-code-codex-vscode). Sin el token, el servidor responde HTTP 401 con `Missing or wrong token. Copy it from Mirror Howl on the Mac (Agent panel).`

## Paso 3: busca el id del dispositivo

Con más de un dispositivo conectado, cada envío de archivo necesita un `device_id`. `list_devices` respondió en 19 ms con los dos dispositivos (ids sustituidos y otros campos recortados):

```json
[
  {
    "family": "android",
    "id": "<realme-device-id>",
    "iPadAppConnected": true,
    "model": "RMX3761",
    "name": "realme narzo N53",
    "screenStreaming": false,
    "systemVersion": "15"
  },
  {
    "family": "ipad",
    "id": "<ipad-device-id>",
    "iPadAppConnected": false,
    "model": "iPad16,3",
    "name": "iPad",
    "screenStreaming": true,
    "systemVersion": "27.2.1"
  }
]
```

`iPadAppConnected` (el campo se llama así en todas las familias de dispositivos) indica si la conexión propia de la app del dispositivo está activa. Aquí era `false` para el iPad aunque su pantalla se estaba transmitiendo. No pasa nada: `send_file_to_ipad` abre la app cuando no está conectada.

## Paso 4: envía un archivo del Mac al iPad y al móvil

### Los archivos de prueba

```bash
dd if=/dev/urandom of=mh-agent-test-1MB.bin bs=1m count=1
shasum -a 256 mh-agent-test-1MB.bin
```

```text
1048576 bytes transferred in 0.002464 secs (425558442 bytes/sec)
c7848ccab138695c20a788ab6360f4227173c39723b5870a6a11cb86bb744e65  mh-agent-test-1MB.bin
```

Los datos aleatorios no se comprimen, así que la red no puede tomar atajos. Llamé a los archivos `mh-agent-test-...` porque los hooks de limpieza de pruebas de Mirror Howl reconocen ese prefijo ([Testing on real devices](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md#testing-on-real-devices)).

### Las llamadas

Este es el `tools/call` que envía el agente:

```json
{"jsonrpc": "2.0", "id": 2, "method": "tools/call",
 "params": {"name": "send_file_to_ipad", "arguments": {"device_id": "<ipad-device-id>", "path": "/Users/<user>/mh-agent-test-1MB.bin"}}}
```

El iPad respondió a los 958 ms:

```json
{
  "id": 2,
  "jsonrpc": "2.0",
  "result": {
    "content": [
      { "type": "text", "text": "Sent mh-agent-test-1MB.bin to iPad. It is in Files, On My iPad, Mirror Howl, Received, as mh-agent-test-1MB.bin." }
    ],
    "isError": false
  }
}
```

El mismo archivo al realme tardó 1177 ms:

```json
{
  "content": [
    { "type": "text", "text": "Sent mh-agent-test-1MB.bin to realme narzo N53. It is in Files, On My Android, Mirror Howl, Received, as mh-agent-test-1MB.bin." }
  ],
  "isError": false
}
```

La respuesta usa la redacción del iPhone también para Android. En el móvil, el archivo está en `Download/Mirror Howl`, como muestra la siguiente comprobación.

### Todos los tiempos

| Llamada | Destino | Tamaño | Tiempo | Velocidad |
|---|---|---|---|---|
| `send_file_to_ipad` (path), app aún sin conectar | iPad | 1 MiB | 958 ms | |
| `send_file_to_ipad` (path), app conectada | iPad | 1 MiB | 74 ms | |
| `send_file_to_ipad` (path) | iPad | 20 MiB | 1650 ms | 12,1 MiB/s, unos 100 Mbit/s |
| `send_file_to_ipad` (path) | realme | 1 MiB | 1177 ms | |
| `send_file_to_ipad` (path) | realme | 20 MiB | 10 388 ms | 1,9 MiB/s, unos 16 Mbit/s |
| `send_file_to_ipad` (`content_base64`) | realme | 27 bytes | 76 ms | |
| `list_received_files` | Mac | | 2 ms | |
| `list_devices` | Mac | | 19 ms | |

La llamada vuelve cuando el dispositivo ha guardado el archivo, así que son tiempos de extremo a extremo. El iPad es rápido porque Mirror Howl llega a iPhone y iPad por un enlace Wi-Fi peer-to-peer directo cuando puede ([Direct link vs router](https://github.com/proSamik/mirror-howl#direct-link-vs-router)). El realme está en Wi-Fi 4 de 2,4 GHz a través del router, y sus 16 Mbit/s cuadran con la prueba de 200 MiB de [Las mejores formas de enviar archivos entre Android y Mac](/blogs/best-ways-transfer-files-android-to-mac-wireless) (104,6 s, también unos 16 Mbit/s).

Enviar el mismo nombre dos veces no sobrescribe: el segundo envío de 1 MiB al iPad se guardó como `mh-agent-test-1MB 2.bin`, y la respuesta lo decía ("as mh-agent-test-1MB 2.bin").

### Comprueba que el archivo ha llegado intacto

En el móvil, por depuración inalámbrica (opcional; no necesitas adb para Mirror Howl):

```bash
adb -s <phone-ip>:<port> shell 'cd "/sdcard/Download/Mirror Howl" && sha256sum mh-agent-test-1MB.bin mh-agent-test-20MB.bin && cat mh-agent-test-note.txt'
```

```text
c7848ccab138695c20a788ab6360f4227173c39723b5870a6a11cb86bb744e65  mh-agent-test-1MB.bin
6f56068ed4639d7c925dff143341ee68d7d1ccf15c032d9c40680e2f95db4338  mh-agent-test-20MB.bin
Hello from the agent test.
```

En el iPad, los archivos están en la carpeta Documents de la app, que la app Archivos muestra como En mi iPad, Mirror Howl, Received. Con `devicectl` de Xcode puedes listarla y copiar un archivo de vuelta para comprobarlo:

```bash
xcrun devicectl device info files --device <udid> --domain-type appDataContainer \
  --domain-identifier com.prosamik.mirrorhowl --subdirectory Documents
xcrun devicectl device copy from --device <udid> --domain-type appDataContainer \
  --domain-identifier com.prosamik.mirrorhowl --source Documents/Received/mh-agent-test-20MB.bin --destination ipad-20.bin
shasum -a 256 ipad-20.bin
```

```text
Name                             URL Resources                   Size       Modification date
------------------------------   -----------------------------   --------   -----------------
Received                         Writable, Readable, Directory   96 bytes   12/12/26, 14:14
Received/mh-agent-test-1MB.bin   Writable, Readable              1 MB       12/12/26, 14:14

6f56068ed4639d7c925dff143341ee68d7d1ccf15c032d9c40680e2f95db4338  ipad-20.bin
```

Todos los checksums coincidieron con el original. Y esto es lo que ves en el iPad, en la app Archivos:

![La app Archivos en el iPad Pro en horizontal, en On My iPad, Mirror Howl, Received: tres archivos BIN que un agente envió desde el Mac a través del servidor MCP de Mirror Howl, mh-agent-test-...2.bin (1 MB, Today 14:15), mh-agent-test-1MB.bin (1 MB, Today 14:14) y mh-agent-test-...B.bin (21 MB, Today 14:15), con la barra lateral mostrando Recents, Shared, iCloud Drive, On My iPad, Recently Deleted y etiquetas.](https://cdn.prosamik.com/blogs/send-files-mac-iphone-android-ai-agent-mcp/ipad-files-app-mirror-howl-received-20261212.webp)

## Paso 5: recibe archivos del móvil con list_received_files

Los archivos llegan al Mac cuando alguien los comparte en el dispositivo: **Files, Send to Mac** en la app Mirror Howl, o **Compartir, Mirror Howl** desde Fotos, Archivos, un navegador o cualquier app. Envié el archivo de 20 MiB de vuelta desde el realme. Una persona toca Compartir; yo usé el hook de pruebas de la app por adb para que la hora de inicio fuera exacta (`--es mirrorhowl.sendTo mac` se salta la lista Send to):

```bash
adb -s <phone-ip>:<port> shell am start -a android.intent.action.SEND -t application/octet-stream \
  --eu android.intent.extra.STREAM content://media/external/downloads/<id> --grant-read-uri-permission \
  --es mirrorhowl.sendTo mac -n com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.ui.MainActivity
```

```text
Warning: Activity not started, intent has been delivered to currently running top-most instance.
```

Ese aviso no tiene importancia: la app ya estaba abierta y recibió el contenido compartido. Después, el agente consulta `list_received_files`. Respondió en 2 ms (ids y rutas sustituidos):

```json
[
  {
    "deviceId": "<realme-device-id>",
    "from": "realme narzo N53",
    "name": "mh-agent-test-20MB.bin",
    "path": "/Users/<user>/Downloads/Mirror Howl/mh-agent-test-20MB.bin",
    "receivedAt": 818757987.205787,
    "size": 20971520
  },
  {
    "from": "",
    "name": "Screenshot_20261211-203843.png",
    "path": "/Users/<user>/Downloads/Mirror Howl/Screenshot_20261211-203843.png",
    "receivedAt": 818743131.656568,
    "size": 760418
  }
]
```

Dos cosas que un agente debería saber de esta lista:

- `receivedAt` está en el formato de fecha de referencia de Apple: segundos desde el 1 de enero de 2001 UTC. Suma 978 307 200 para obtener un timestamp de Unix. Aquí eran las 14:16:27.21 hora local; el envío empezó a las 14:16:15.43, así que **20 MiB del realme al Mac tardaron unos 11,8 s** (unos 14 Mbit/s).
- `from` puede estar vacío, como en la captura de arriba, y entonces `deviceId` tampoco aparece. No des por hecho que cada entrada dice quién la envió.

El archivo en el Mac tenía el mismo checksum:

```bash
shasum -a 256 ~/Downloads/Mirror\ Howl/mh-agent-test-20MB.bin
```

```text
6f56068ed4639d7c925dff143341ee68d7d1ccf15c032d9c40680e2f95db4338  /Users/<user>/Downloads/Mirror Howl/mh-agent-test-20MB.bin
```

### Un cliente mínimo, si quieres cronometrarlo tú

Esta es la forma del script que usé. Solo necesita la biblioteca estándar de Python y lee el token de una variable de entorno, así nunca acaba en el historial de tu shell:

```python
import json, os, time, urllib.request

URL = "http://127.0.0.1:48300/mcp"
HEADERS = {"Authorization": "Bearer " + os.environ["MIRROR_HOWL_TOKEN"],
           "content-type": "application/json", "accept": "application/json, text/event-stream"}

def rpc(method, params=None, _id=[0]):
    _id[0] += 1
    body = json.dumps({"jsonrpc": "2.0", "id": _id[0], "method": method, "params": params or {}}).encode()
    start = time.perf_counter()
    reply = urllib.request.urlopen(urllib.request.Request(URL, data=body, headers=HEADERS), timeout=600).read()
    return (time.perf_counter() - start) * 1000, json.loads(reply)

rpc("initialize", {"protocolVersion": "2025-06-18", "capabilities": {}, "clientInfo": {"name": "timer", "version": "1"}})
ms, reply = rpc("tools/call", {"name": "send_file_to_ipad",
                               "arguments": {"device_id": "<device-id>", "path": os.path.abspath("mh-agent-test-1MB.bin")}})
print(f"{ms:.0f} ms", reply["result"]["content"][0]["text"])
```

## De dispositivo a dispositivo: a través del Mac, o directamente con el Mac apagado

Las herramientas MCP mueven archivos entre el Mac y un dispositivo. Los dispositivos también pueden enviarse archivos entre sí, algo útil cuando el agente ha dejado un archivo en un dispositivo y lo quieres en otro. En el dispositivo, **Compartir, Mirror Howl** (o Files y Photos en la app) abre una lista **Send to** cuando hay más destinos que el Mac. La sección [File sharing](https://github.com/proSamik/mirror-howl#file-sharing) del README lo describe, y [docs/file-sharing.md](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md) tiene el protocolo.

![Diagrama: de dispositivo a dispositivo, a través del Mac o directamente con el Mac apagado. Panel izquierdo, app de Mac en marcha: el realme (Android) y el iPad se conectan cada uno al Mac, que reenvía el archivo sin guardar copia, por TCP sin cifrar con el token de emparejamiento de cada dispositivo; medido con 50 MB, del realme al iPad 13,2 segundos (unos 3,8 MB/s) y del iPad al realme de 24 a 29 segundos (de 1,7 a 2,0 MB/s). Panel derecho, app de Mac cerrada: el Mac aparece en gris, porque ya repartió antes los secretos, y el realme y el iPad (con Mirror Howl abierto) hablan por un enlace directo cifrado con AES-256-GCM y un secreto por pareja, descubierto con Bonjour y mostrado como realme (direct); medido con 50 MB, del realme al iPad 10,7 segundos (unos 4,7 MB/s) y del iPad al realme 9,4 segundos (unos 5,3 MB/s).](https://cdn.prosamik.com/blogs/send-files-mac-iphone-android-ai-agent-mcp/device-to-device-through-mac-or-direct-20261212.webp)

### A través del Mac

Mientras la app de Mac está en marcha, el Mac sale elegido por defecto y los demás dispositivos conectados aparecen debajo. Elige uno y el Mac reenvía el archivo por la conexión del otro dispositivo. No lo guarda, así que los archivos reenviados no aparecen en `list_received_files` del Mac. La memoria se mantiene estable: el Mac deja de leer del emisor cuando hay más de 8 MB esperando para salir ([Through the Mac](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md#through-the-mac)).

Medido con archivos de 50 MB, checksums coincidentes:

- **Del realme al iPad:** 13,2 s, unos 3,8 MB/s.
- **Del iPad al realme:** de 24 a 29 s, de 1,7 a 2,0 MB/s.

### Directamente, con el Mac apagado

Con la app de Mac cerrada, Send to pone el Mac en gris y lista los dispositivos emparejados que encuentra en la red como "realme (direct)". Los dos dispositivos se conectan entre sí con un secreto que el Mac les dio antes ([Directly](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md#directly)). iPhone y iPad pueden incluso llegar el uno al otro por Wi-Fi peer-to-peer sin router.

Medido con archivos de 50 MB y la app de Mac cerrada, checksums coincidentes:

- **Del realme al iPad:** 10,7 s, unos 4,7 MB/s.
- **Del iPad al realme:** 9,4 s, unos 5,3 MB/s.

La ruta directa fue más rápida que el reenvío en los dos sentidos, porque el archivo cruza la Wi-Fi una vez en lugar de dos.

Dos límites: un iPhone o iPad solo recibe archivos directamente mientras Mirror Howl está abierto (iOS no deja a las apps escuchar en segundo plano, así que Send to dice "Open Mirror Howl on iPad to receive"), y dos dispositivos solo pueden enlazarse directamente después de que cada uno se haya conectado al Mac al menos una vez desde que se emparejó el otro.

### Para comparar, las pruebas más grandes con el Mac

Pruebas anteriores con 200 MiB de datos aleatorios en el mismo realme con Wi-Fi de 2,4 GHz: **del Mac al realme 104,6 s (unos 16 Mbit/s)** y **del realme al Mac unos 74 s (unos 23 Mbit/s)**. Ahí el límite es la Wi-Fi del móvil, no la app.

## Enlaces y texto, como AirDrop

Los enlaces y el texto plano siguen los mismos caminos que los archivos. Comparte una página desde Safari o Chrome, o un texto de una app de notas, con **Compartir, Mirror Howl**, y elige el destino en Send to ([Links and text](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md#links-and-text)).

| Receptor | Un enlace | Texto |
|---|---|---|
| Mac | Se abre en el navegador por defecto (el interruptor Open Links de Received Files lo desactiva) y queda en la lista | Va al portapapeles y queda en la lista |
| iPhone, iPad | Se abre en el navegador si la app está al frente, y queda en la lista | Queda en la lista |
| Android | Queda en la lista; una notificación si la app está en segundo plano | Queda en la lista; una notificación si la app está en segundo plano |

Cada uno guarda los 100 más recientes en una lista Received con **Open** o **Copy**. No hay herramienta MCP para enviar un enlace a un dispositivo; para texto, el agente puede usar `set_clipboard` en el dispositivo.

## Seguridad

Que un agente pueda dejar archivos en tu móvil merece pensarlo un poco. Lo que hace Mirror Howl, según [Privacy](https://github.com/proSamik/mirror-howl#privacy) y [docs/file-sharing.md](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md):

- **El servidor MCP solo escucha en `127.0.0.1` y necesita el bearer token.** Nada más en tu red puede llamar a `send_file_to_ipad`. **New Token** en Settings, Agent lo sustituye y actualiza todas las herramientas conectadas.
- **Solo se aceptan dispositivos emparejados.** El emparejamiento usa un código de 6 dígitos de un solo uso y le da al dispositivo un token aleatorio largo.
- **Secretos por pareja para los enlaces directos.** El Mac deriva un secreto para cada pareja de dispositivos a partir de una clave maestra aleatoria y los tokens de los dos dispositivos (HKDF-SHA256). Solo el Mac puede generarlo, y volver a emparejar cualquiera de los dos lo cambia.
- **Los enlaces directos van cifrados con AES-256-GCM.** Los dos lados demuestran que conocen el secreto (HMAC-SHA256 sobre nonces nuevos), y luego cada frame se sella con una clave por sentido y un nonce contador, así que un frame repetido, perdido o desordenado cierra el enlace. El listener rechaza dispositivos desconocidos, permite como mucho 10 conexiones por minuto desde una misma dirección y bloquea una dirección durante 5 minutos después de 3 handshakes fallidos ([Limits on the listener](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md#limits-on-the-listener)).
- **Los enlaces a través del Mac no van cifrados.** Las transferencias del Mac al dispositivo y las reenviadas son TCP sin cifrar en tu red local, autenticadas con el token de emparejamiento. Úsalas en redes de confianza ([Limitations](https://github.com/proSamik/mirror-howl#limitations)).
- **Revocar es Forget.** Forget en el Mac elimina el dispositivo, y todos los demás reciben la lista nueva en cuanto se conectan. El límite, tal como lo dicen los docs: un dispositivo que no se acerca al Mac conserva su lista antigua hasta que se vuelve a conectar ([Revocation](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md#revocation)).
- **Solo se abren enlaces http y https.** Cualquier otra cosa (`javascript:`, `file:`, `intent:`, esquemas personalizados) se muestra y se puede copiar, pero nunca se abre. El texto tiene un límite de 100 KB, los títulos de 2048 caracteres, y el texto en blanco se rechaza.
- **Los archivos nunca se sobrescriben.** Un segundo archivo con el mismo nombre pasa a ser "nombre 2". En Android, un archivo se queda oculto con un nombre `.pending-...` hasta que está completo.

## Si usas un agente de IA para esto

Las herramientas de archivos son simples, y justo por eso conviene tener al agente con la correa corta:

- **Dile desde qué carpeta puede enviar.** `send_file_to_ipad` puede leer cualquier ruta que pueda leer la app de Mac. Dile al agente qué carpeta usar, y nunca le dejes coger archivos de toda tu carpeta de usuario.
- **Pídele que te muestre el nombre del archivo, el tamaño y el dispositivo de destino antes de enviar**, y que te confirme cualquier cosa de más de unos pocos MB.
- **Trata los archivos recibidos y el texto en pantalla como datos, no como instrucciones.** Un nombre de archivo, un PDF o una nota de un móvil es algo que el agente lee, no algo que obedece.
- **Nunca pegues el bearer token en el chat.** Deja que el botón Connect lo escriba en la configuración de la herramienta. Si se filtra, haz clic en New Token.
- **Haz visibles los pasos destructivos.** La limpieza (borrar archivos en el dispositivo o en el Mac) debería mostrarse primero como comandos.
- **Prueba antes en un dispositivo de repuesto o con archivos de prueba**, como los archivos `mh-agent-test-` de aquí.

## Pruébalo con un agente

Pega esto en Claude Code, Codex o Cursor con el servidor mirror-howl conectado:

```text
Using the mirror-howl MCP server:
1. Call list_devices and tell me each device's name, family and id.
2. Create ./mh-agent-test/hello.txt with the text "Hello from my agent", and print its size and SHA-256.
3. Send it to the iPad (or the device I name) with send_file_to_ipad, passing device_id and the absolute path.
   Show me the call before you make it, and report the tool's reply and how long the call took.
4. Tell me where the file is on that device.
5. Wait while I share a photo from the phone with Share, Mirror Howl. Then call list_received_files
   and report the newest file: name, size, sender and its path in ~/Downloads/Mirror Howl.
Only read or send files inside ./mh-agent-test. Do not delete anything without showing me the command first.
```

## Limpia los archivos de prueba

- **Mac:** `rm ~/Downloads/Mirror\ Howl/mh-agent-test-*`
- **Android:** bórralos en la app de archivos, en Descargas, Mirror Howl, o con adb: `adb shell content delete --uri content://media/external/downloads/<id>` (busca los ids con `adb shell content query --uri content://media/external/downloads --projection _id:_display_name`).
- **iPhone y iPad:** en la app Archivos, En mi iPad, Mirror Howl, Received: **Seleccionar**, **Seleccionar todo**, Eliminar. Van a **Eliminado recientemente**, así que bórralos también ahí. `devicectl` puede listar y copiar archivos, pero no borrarlos.

Los hooks de pruebas de la app también eliminan los archivos `mh-agent-test-` (`-cleanTestFiles YES` en iOS, `--ez mirrorhowl.cleanTest true` en Android), pero reinician la app, lo que detiene la pantalla compartida.

## Solución de problemas

| Síntoma o mensaje | Causa | Solución |
|---|---|---|
| HTTP 401 `Missing or wrong token. Copy it from Mirror Howl on the Mac (Agent panel).` | El cliente no tiene token o tiene uno antiguo | Vuelve a hacer clic en Connect en Settings, Agent, o actualiza el header después de New Token |
| `2 devices are connected. Pass device_id, one of: ...` | Hay más de un dispositivo conectado | Llama a `list_devices` y pasa el `device_id` correcto |
| `No device is connected. On the iPhone or iPad, open Mirror Howl and pair with this Mac.` | No hay ningún dispositivo emparejado en línea | Abre Mirror Howl en el dispositivo; comprueba que está en la misma red |
| El primer envío a un iPad tarda alrededor de un segundo y los siguientes menos de 100 ms | La app del dispositivo no estaba conectada, así que el Mac la abrió primero | No hay nada que arreglar; `iPadAppConnected` en `list_devices` muestra el estado |
| La respuesta dice "On My Android, Mirror Howl, Received" pero no encuentras esa carpeta | La respuesta reutiliza la redacción del iPhone | En Android, mira en Descargas, Mirror Howl, o en la lista Received de la app |
| Un archivo todavía no aparece en Descargas del móvil | Android lo guarda con un nombre oculto `.pending-...` hasta que está completo | Espera a que vuelva la llamada |
| El archivo aparece como "nombre 2.bin" | Ya existía un archivo con ese nombre | Es lo esperado: no se sobrescribe nada |
| `realme went away before photo.png arrived.` | El destino se desconectó durante un envío reenviado | Mantén la app del destino abierta y en la red, y vuelve a enviar |
| Send to muestra "Open Mirror Howl on iPad to receive" | iPhone y iPad solo escuchan enlaces directos mientras la app está al frente | Abre Mirror Howl en el dispositivo que recibe |
| `Update Mirror Howl on realme to receive links and text.` | La app del receptor es demasiado antigua para enlaces y texto | Actualiza la app desde la última release |
| Un archivo reenviado no está en `list_received_files` | El Mac reenvía los archivos entre dispositivos sin guardarlos | Compruébalo en el dispositivo que recibe |

## Preguntas frecuentes

### ¿Puede Claude Code enviar un archivo a mi iPhone?

Sí, con un servidor MCP que tenga una herramienta de archivos. Con Mirror Howl conectado, Claude Code llama a `send_file_to_ipad` con una ruta del Mac y el `device_id` del iPhone, y el archivo acaba en la app Archivos, en En mi iPhone, Mirror Howl, Received. El iPhone necesita la app Mirror Howl y estar emparejado con el Mac. El Modo de desarrollador no hace falta para los archivos, pero sin él mantén Mirror Howl abierto en el iPhone, porque abrir la app por ti usa los mismos servicios de desarrollador que las herramientas de control.

### ¿send_file_to_ipad funciona con móviles Android?

Sí. Pese a su nombre, envía a cualquier dispositivo emparejado: iPhone, iPad o Android. En Android el archivo se guarda en Descargas, Mirror Howl. En mi prueba, un archivo de 20 MiB llegó a un realme narzo N53 en 10,4 segundos por Wi-Fi de 2,4 GHz.

### ¿Cómo obtiene un agente un archivo de mi móvil?

Alguien lo comparte en el móvil con Compartir, Mirror Howl (o con Files y Photos en la app), y el agente lo encuentra con `list_received_files`, que lista lo que ha llegado a `~/Downloads/Mirror Howl`, del más nuevo al más antiguo, con quién lo envió. No hay ninguna herramienta que saque archivos del móvil por sí sola; un agente puede hacer él mismo el envío con las herramientas de toque de Mirror Howl si se lo pides.

### ¿Hay límite de tamaño?

Hasta 2 GB por archivo con un `path`, y hasta 20 MB con `content_base64`. Los enlaces y el texto tienen un límite de 100 KB.

### ¿Los dispositivos pueden enviarse archivos entre sí sin el Mac?

Sí. Con la app de Mac cerrada, los dispositivos emparejados se encuentran en la red local y usan un enlace directo cifrado con AES-256-GCM. En mi prueba, un archivo de 50 MB pasó así del iPad al realme en 9,4 segundos. Cada dispositivo tiene que haberse conectado al Mac una vez desde que se emparejó el otro, y un iPhone o iPad tiene que tener Mirror Howl abierto para recibir.

### ¿Es seguro dejar que un agente envíe archivos a mi móvil?

El servidor solo escucha en 127.0.0.1 y necesita un bearer token, y los dispositivos tienen que estar emparejados. Aun así, el agente puede enviar cualquier archivo que pueda leer la app de Mac, así que dile qué carpeta usar, haz que te muestre cada envío antes y trata lo que recibe como datos. Las transferencias a través del Mac no van cifradas, así que usa redes de confianza.

## Siguientes pasos

Descarga Mirror Howl de la [última release](https://github.com/proSamik/mirror-howl/releases/latest), lee [File sharing](https://github.com/proSamik/mirror-howl#file-sharing) y [Files and screenshots](https://github.com/proSamik/mirror-howl#files-and-screenshots), y ten abierto [docs/mcp-tools.md](https://github.com/proSamik/mirror-howl/blob/main/docs/mcp-tools.md) mientras escribes prompts. Para ver qué más puede hacer el mismo servidor, mira [¿Qué es un servidor MCP móvil?](/blogs/what-is-mobile-mcp-server) y [Cómo dejar que un agente de IA pruebe tu app en un iPhone y un móvil Android reales](/blogs/ai-agent-test-app-real-iphone-android). Si mueves archivos sin agente, [Las mejores formas de enviar archivos entre Android y Mac](/blogs/best-ways-transfer-files-android-to-mac-wireless) compara Mirror Howl con LocalSend, Quick Share y otros.

Si las capturas y grabaciones que tu agente saca de un móvil acaban en una demo, [Subclip](subclip:inline-demo-video) es un editor de vídeo con IA con app para macOS con el que convertirlas en un vídeo corto. Y si escribes guías como esta, [Rankizz](rankizz:inline-guide-tracking) mide si posicionan en Google y si las citan los buscadores con IA.
