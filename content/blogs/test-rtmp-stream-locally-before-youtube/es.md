---
title: Cómo probar un directo en local antes de emitir en YouTube
seoTitle: Cómo probar un stream RTMP en local antes de YouTube
description: Recibe tu stream RTMP en un Mac con ffprobe, ffmpeg o MediaMTX y comprueba bitrate, fps, keyframes y audio antes de emitir en directo en YouTube.
category: Herramientas para desarrolladores
publishedAt: 2026-12-12T10:40:00+05:30
updatedAt: 2026-12-12T10:40:00+05:30
order: 166
readTime: 14 min
primaryKeyword: probar stream rtmp en local
keywords: [servidor rtmp local mac, ffprobe listen rtmp, servidor rtmp con ffmpeg, mediamtx rtmp mac, probar stream de obs sin emitir, comprobar bitrate e intervalo de keyframes, servidor rtmp de prueba, prueba de directo en youtube, medir bitrate del stream, comprobar intervalo de keyframes rtmp]
related: [videotoolbox-bitrate-low-fix, ipad-live-streaming-studio-metal-compositor, stream-mac-screen-camera-ipad-youtube]
subclipBlurb: Subclip es un editor de vídeo con IA con app para macOS, útil para revisar y recortar una grabación de prueba local antes de publicar nada.
rankizzBlurb: Rankizz mide si tus guías de streaming y vídeo posicionan en Google y si las citan los buscadores con IA, con app web, API REST y servidor MCP.
---

Para probar un directo en local, ejecuta un receptor RTMP en tu propio ordenador y apunta tu codificador a él en lugar de a YouTube. En un Mac, el receptor más rápido ya viene en FFmpeg: `ffprobe -listen 1 -i rtmp://0.0.0.0:1935/live/test` espera un stream y puede imprimir cada paquete, así que puedes medir el bitrate de vídeo real, los fotogramas por segundo, el intervalo de keyframes y el audio antes de que nadie lo vea. Si necesitas varios espectadores a la vez, un relay pequeño como MediaMTX hace lo mismo como servidor que se queda en marcha.

Esta guía enseña tres formas de hacerlo con comandos reales y la salida que dieron en mi Mac, un script que convierte paquetes en un informe y qué comprobar antes de cambiar a la clave de emisión real. Lo uso para probar [Panda Stream](https://github.com/proSamik/panda-stream), mi propia app open source de streaming para iPad (AGPL-3.0); los mismos pasos sirven para OBS, Larix, Streamlabs o ffmpeg. La [página del proyecto Panda Stream](/projects/panda-stream) tiene capturas, funciones y todas las descargas en un solo sitio.

```app-card
panda-stream
```

![Panda Stream en un iPad Pro durante un directo: el contador 0:19, 5,925 kbps y 0 dropped junto al botón End, el monitor de la pantalla del Mac a 48 fps y 20 ms, el monitor de cámara (un sustituto generado con IA, enviado con OBS Virtual Camera) a 59 fps y la Stream Preview con marco rojo en la escena Screen + Cam con la burbuja de la cámara.](https://cdn.prosamik.com/blogs/test-rtmp-stream-locally-before-youtube/panda-stream-live-clear-20261212.webp)

![Diagrama: probar un stream RTMP en local en un Mac. El codificador que se prueba (Panda Stream en el iPad, OBS o ffmpeg en el Mac) publica en rtmp://<mac-ip>:1935/live/test con cualquier nombre de app y clave. Opción A: ffprobe -listen 1 imprime cada paquete con su tiempo, tamaño y marca de keyframe. Opción B: un relay MediaMTX sirve a varios lectores como ffprobe, ffplay, VLC y un grabador. Un tercer camino: ffmpeg -listen 1 -c copy graba a un archivo para revisarlo después. Todos llevan a las comprobaciones: bitrate de vídeo por segundo, fotogramas por segundo, intervalo de keyframes, códec, frecuencia y bitrate del audio. Solo entonces apunta el codificador a YouTube o Twitch.](https://cdn.prosamik.com/blogs/test-rtmp-stream-locally-before-youtube/local-test-20261212.webp)

## Respuesta rápida

1. Instala FFmpeg (`brew install ffmpeg`), que incluye `ffprobe`.
2. En el Mac, arranca un receptor de un solo uso que registre cada paquete:

```bash
ffprobe -v error -listen 1 -i rtmp://0.0.0.0:1935/live/test \
  -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0 > run.csv
```

3. En tu codificador, pon como servidor `rtmp://<mac-ip>/live` (o `rtmp://127.0.0.1/live` si el codificador está en el mismo Mac) y cualquier clave de emisión desechable, y emite durante 30 a 60 segundos.
4. Analiza `run.csv` (script más abajo): Mbps de vídeo por segundo, fotogramas por segundo, intervalo de keyframes, kbps de audio.
5. Cuando las cifras coincidan con lo que espera YouTube (para 1080p30 en H.264: de 5 a 14 Mbps, keyframes cada 2 segundos, CBR, AAC), cambia el codificador al servidor de YouTube y a tu clave real.

## Con qué lo probé

| Elemento | Valor |
|---|---|
| Mac | MacBook Air (M2, 8 núcleos, 24 GB), macOS 27.2.1, firewall desactivado |
| Receptores | ffprobe y ffmpeg 9.0.2 (Homebrew), MediaMTX v1.22.1 (binario independiente) |
| Codificadores | ffmpeg 9.0.2 con `h264_videotoolbox` en el mismo Mac; Panda Stream en un iPad Pro de 11 pulgadas (M4) por Wi-Fi |
| Stream | H.264 High 1920 x 1080 a 30 fps, keyframe cada 2 s, AAC |
| Marcadores | `<mac-ip>` para la dirección del Mac en la red local |

Las cifras del iPad de este artículo vienen de pruebas de Panda Stream que grabé con la opción A el mismo día (45 segundos por cada ajuste de bitrate). Las salidas de comandos son de pruebas en el Mac, con ffmpeg como codificador.

## Por qué probar en local

Emitir en directo para probar tiene sus costes. Un directo de prueba en YouTube igualmente crea una emisión, esperas a que la ingesta lo recoja, y la página del estado del stream te dice que algo va mal sin decirte qué envió realmente el codificador. Un receptor local te enseña cada paquete al segundo de empezar, funciona sin conexión, nunca filtra una clave de emisión y te deja repetir una prueba de 30 segundos tantas veces como quieras.

También detecta el tipo de bug que tuve yo: un selector de bitrate que decía 15 Mbps mientras el stream salía a 6 (la historia completa está en [¿Qué provoca un bitrate bajo en VideoToolbox?](/blogs/videotoolbox-bitrate-low-fix)). El contador en pantalla de la propia app parecía razonable; los paquetes no mentían.

Los propios consejos de YouTube van en la misma dirección. Su página de ajustes del codificador dice "Make sure to test before you start your live stream" (asegúrate de probar antes de empezar el directo) y "During the event, monitor the stream health and review messages." (durante el evento, vigila el estado del stream y revisa los mensajes).

## Opción A: ffprobe como receptor RTMP de un solo uso

El protocolo RTMP de FFmpeg tiene un modo servidor. La documentación describe la opción `listen` como "Act as a server, listening for an incoming connection" (actuar como servidor, esperando una conexión entrante), y `timeout` como "Maximum time to wait for the incoming connection. Implies listen." (tiempo máximo de espera de la conexión entrante; implica listen).

### Paso 1: arranca el receptor

Para un codificador en otro dispositivo, escucha en todas las interfaces:

```bash
ffprobe -v error -listen 1 -i rtmp://0.0.0.0:1935/live/test \
  -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0 > run.csv
```

Para un codificador en el mismo Mac, usa `127.0.0.1` para que nada más de la red pueda conectarse. Añade `-timeout 30` si quieres que se rinda tras 30 segundos sin nadie publicando.

El nombre de la app y la clave de la URL no tienen por qué coincidir con lo que envía el codificador. Escuché en `/live/test` y publiqué en `/app2/otherkey`, y ffprobe aceptó el stream e imprimió `h264`. Es práctico: puedes dejar el campo de clave de tu codificador con cualquier marcador.

### Paso 2: apunta el codificador hacia él

Busca la dirección del Mac en Ajustes del Sistema, Wi-Fi, Detalles, o con `ipconfig getifaddr en0`. Después:

- **OBS:** Settings, Stream, Service: Custom, Server `rtmp://<mac-ip>/live`, Stream Key `test`.
- **Panda Stream (iPad):** Settings, Destination, Platform **Custom RTMP(S)**, servidor `rtmp://<mac-ip>/live` y cualquier clave de emisión. La app avisa de que `rtmp://` a secas no va cifrado, lo cual está bien para una prueba local.
- **ffmpeg (como referencia que se sabe que funciona):**

```bash
ffmpeg -re -f lavfi -i testsrc2=size=1920x1080:rate=30 \
  -f lavfi -i sine=frequency=440:sample_rate=48000 -t 30 \
  -c:v h264_videotoolbox -profile:v high -realtime 1 -b:v 6M -constant_bit_rate 1 -g 60 \
  -c:a aac -b:a 160k -ar 48000 -f flv rtmp://127.0.0.1:1935/live/test
```

![Los ajustes de Panda Stream en el iPad con Platform en Custom RTMP(S), la dirección del servidor pixelada, un aviso naranja "Not encrypted, your stream key is sent in clear text. Use rtmps:// if possible." y Stream key saved in Keychain arriba. Las vistas previas de cámara detrás de la hoja están pixeladas.](https://cdn.prosamik.com/blogs/test-rtmp-stream-locally-before-youtube/custom-rtmp-destination-20261212.webp)

### Paso 3: lee los paquetes

Cada línea es el tipo de stream, el tiempo de presentación en segundos, el tamaño en bytes y las marcas, donde `K` indica un keyframe. Las primeras líneas de una prueba de Panda Stream a 15 Mbps:

```text
video,0.000000,5616,K__
audio,0.000000,6,K__
audio,0.021000,187,K__
audio,0.042000,259,K__
audio,0.063000,228,K__
```

y las últimas:

```text
audio,45.674000,358,K__
video,45.687000,62512,___
video,45.721000,62496,___
```

62.500 bytes por fotograma a 30 fotogramas por segundo son 15 Mbps, que es el objetivo. Todos los paquetes de audio van marcados con `K` porque cada fotograma AAC es independiente.

### Paso 4: convierte los paquetes en cifras

Guarda esto como `analyze.py` y ejecuta `python3 analyze.py run.csv`. Se salta los 3 primeros segundos mientras el codificador se estabiliza:

```python
import sys, collections
rows = []
for line in open(sys.argv[1]):
    p = line.strip().split(',')
    if len(p) < 4 or p[0] not in ('video', 'audio'): continue
    rows.append((p[0], float(p[1]), int(p[2]), p[3]))
v = [r for r in rows if r[0] == 'video']; a = [r for r in rows if r[0] == 'audio']
t0 = v[0][1]
vs = [r for r in v if r[1] >= t0 + 3]
d = vs[-1][1] - vs[0][1]
vb = sum(r[2] for r in vs) * 8 / d
ab = sum(r[2] for r in a if r[1] >= t0 + 3) * 8 / d
keys = [r[1] for r in v if 'K' in r[3]]
gops = [round(b - a_, 2) for a_, b in zip(keys, keys[1:])]
print(f"duration {v[-1][1]-t0:.1f}s  video frames {len(v)}  fps {len(vs)/d:.2f}")
print(f"video {vb/1e6:.2f} Mbps  audio {ab/1e3:.0f} kbps  total {(vb+ab)/1e6:.2f} Mbps")
print("keyframe intervals", sorted(set(gops))[:6])
sec = collections.Counter()
for r in vs: sec[int(r[1] - t0)] += r[2] * 8
vals = [sec[k] / 1e6 for k in sorted(sec)][:-1]
print("per-second video Mbps min/median/max",
      round(min(vals), 2), round(sorted(vals)[len(vals)//2], 2), round(max(vals), 2))
```

Salida de las tres pruebas de Panda Stream desde el iPad:

```text
== 6 Mbps setting
duration 45.4s  video frames 1364  fps 30.02
video 6.00 Mbps  audio 130 kbps  total 6.13 Mbps
keyframe intervals [1.97, 1.99, 2.0]
per-second video Mbps min/median/max 5.98 6.0 6.0
== 10 Mbps setting
duration 45.7s  video frames 1371  fps 30.02
video 10.01 Mbps  audio 129 kbps  total 10.14 Mbps
keyframe intervals [1.97, 2.0]
per-second video Mbps min/median/max 9.67 10.0 10.33
== 15 Mbps setting
duration 45.7s  video frames 1373  fps 30.02
video 15.01 Mbps  audio 129 kbps  total 15.14 Mbps
keyframe intervals [1.97, 1.99, 2.0]
per-second video Mbps min/median/max 14.95 15.0 15.0
```

Y la del comando de referencia de ffmpeg de arriba (30 segundos, 6 Mbps CBR):

```text
duration 30.0s  video frames 900  fps 30.04
video 6.01 Mbps  audio 155 kbps  total 6.17 Mbps
keyframe intervals [2.0]
per-second video Mbps min/median/max 5.8 6.02 6.16
```

## Opción B: MediaMTX como relay local

ffprobe acepta un solo emisor y es el único lector. Si quieres ver el stream en VLC mientras registras paquetes, o mantener un servidor en marcha mientras reinicias el codificador, usa un relay. MediaMTX se describe como "a single executable" (un único ejecutable) "compatible with Linux, Windows and macOS", lee y publica RTMP entre otros protocolos, y su documentación dice que "listens for incoming clients on port :1935/TCP" (escucha clientes entrantes en el puerto :1935/TCP) para RTMP.

Descarga el archivo `darwin_arm64` de su página de releases en GitHub y descomprímelo. La configuración por defecto también arranca listeners de RTSP, HLS, WebRTC, SRT y MoQ; para una prueba RTMP local usé una configuración mínima, `test.yml`:

```yaml
rtsp: no
hls: no
webrtc: no
srt: no
moq: no
rtmp: yes
rtmpAddress: 127.0.0.1:1935
paths:
  all_others:
```

Usa `rtmpAddress: :1935` si el codificador está en otro dispositivo. Arráncalo con `./mediamtx test.yml`, publica en `rtmp://127.0.0.1:1935/live/test` y lee de la misma URL. Con esta configuración imprimió:

```text
INF MediaMTX v1.22.1, darwin, arm64
INF configuration loaded from <path>/test.yml
INF [RTMP] started with listener on 127.0.0.1:1935 (TCP/RTMP)
INF [RTMP] [conn 127.0.0.1:58514] opened
INF [path live/test] stream is available and online, 2 tracks (H264, MPEG-4 Audio)
INF [RTMP] [conn 127.0.0.1:58514] is publishing to path 'live/test'
INF [RTMP] [conn 127.0.0.1:58526] opened
INF [RTMP] [conn 127.0.0.1:58526] is reading from path 'live/test', 2 tracks (H264, MPEG-4 Audio)
INF [RTMP] [conn 127.0.0.1:58526] closed: read tcp 127.0.0.1:1935->127.0.0.1:58526: read: connection reset by peer
INF [RTMP] [conn 127.0.0.1:58514] closed: stream unpublished
```

y `lsof -nP -iTCP -sTCP:LISTEN | grep mediamtx` mostró un único listener, `127.0.0.1:1935`. La línea `moq: no` importa: en mi primera prueba sin ella, MediaMTX también imprimió `[MoQ] started with listeners on :8892 (TCP/HTTP2), :8892 (UDP/HTTP3), :8893 (UDP/QUIC)`, que quedan abiertos en todas las interfaces.

El lector fue ffprobe muestreando 25 segundos a través del relay:

```bash
ffprobe -v error -i rtmp://127.0.0.1:1935/live/test -read_intervals %+25 \
  -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0 > relay.csv
```

```text
duration 24.2s  video frames 726  fps 30.05
video 6.01 Mbps  audio 160 kbps  total 6.17 Mbps
keyframe intervals [2.0]
per-second video Mbps min/median/max 5.8 6.01 6.16
```

Coincide con la medición directa. No muestrees solo unos pocos segundos a través de un relay: un lector que se une a mitad del stream recibe primero una ráfaga desde el último keyframe, y una muestra mía de 5 segundos dio 40 fps y 7,66 Mbps para el mismo stream de 6 Mbps.

nginx con el módulo RTMP es otra opción de servidor permanente (su README muestra un servidor `listen 1935;` con `live on;`), pero hay que compilarlo con `--add-module`, así que en un Mac MediaMTX da menos trabajo.

## Opción C: graba el stream y revisa el archivo

A veces quieres ver el resultado. Grábalo sin recodificar:

```bash
ffmpeg -listen 1 -i rtmp://127.0.0.1:1935/live/test -c copy test.flv
```

Cuando el emisor para, ffmpeg imprimió `Error during demuxing: Input/output error` y conservó el archivo, algo normal en un stream que termina. Después:

```bash
ffprobe -v error -select_streams v:0 \
  -show_entries stream=codec_name,profile,width,height,avg_frame_rate,bit_rate -of default=nw=1 test.flv
ffprobe -v error -select_streams a:0 \
  -show_entries stream=codec_name,sample_rate,channels,bit_rate -of default=nw=1 test.flv
ffprobe -v error -select_streams v:0 -skip_frame nokey -show_entries frame=pts_time -of csv=p=0 test.flv
```

```text
codec_name=h264
profile=High
width=1920
height=1080
avg_frame_rate=30/1
bit_rate=10000000
codec_name=aac
sample_rate=48000
channels=2
bit_rate=160000
0.021000,
2.021000,
4.021000,
6.021000,
8.021000,
```

Los tiempos de los keyframes confirman un intervalo de 2 segundos. Cuidado con `bit_rate=10000000`: sale de los metadatos que el codificador escribió al principio, no de los paquetes. Un codificador que anuncia 10 Mbps y envía 6 muestra 10 aquí. Mide los paquetes (opción A) para tener la cifra real.

Una consulta rápida sin `-show_entries` imprime un resumen y termina:

```text
Input #0, flv, from 'rtmp://127.0.0.1:1935/live/test':
  Metadata:
    encoder         : Lavf63.1.102
  Duration: 00:00:06.00, start: 0.000000, bitrate: N/A
  Stream #0:0: Video: h264 (High), yuv420p(progressive), 1920x1080, 10000 kb/s, 30 fps, 30 tbr, 1k tbn, start 0.021000
  Stream #0:1: Audio: aac (LC), 48000 Hz, mono, fltp, 160 kb/s
```

Como termina después de leer la cabecera, el emisor falla luego con `Broken pipe` (mira Solución de problemas).

## Qué comprobar antes de emitir en directo

| Comprobación | Cómo | Qué pide YouTube (1080p30, H.264) |
|---|---|---|
| Bitrate de vídeo | Paquetes por segundo, opción A | 5 Mbps mínimo, 14 Mbps recomendado, CBR |
| Estabilidad | Mínimo y máximo por segundo | Plano en CBR; un ritmo casi nulo con la pantalla quieta indica modo de bitrate medio |
| Fotogramas por segundo | Fotogramas de vídeo divididos por la duración | Los que configuraste, sin huecos |
| Intervalo de keyframes | Huecos entre paquetes de vídeo `K` | "Recommended 2 seconds", "Do not exceed 4 seconds" |
| Resolución y perfil | Opción C o la consulta de resumen | 1920 x 1080, High |
| Audio | Códec, frecuencia de muestreo, canales, kbps | "AAC or MP3", "128-Kbps for stereo", "44.1 KHz for stereo audio" |
| Margen de subida | Compara los Mbps totales con un test de velocidad de subida | Bastante por encima del total, no igual |

Ojo: la referencia de ffmpeg de arriba envió audio mono (la fuente `sine` es mono); añade `-ac 2` para estéreo, que es lo que muestra el archivo grabado.

## Solución de problemas

| Error o síntoma | Causa | Solución |
|---|---|---|
| `Connection to tcp://127.0.0.1:1935?tcp_nodelay=0 failed: Connection refused` | Todavía no hay ningún receptor en marcha | Arranca primero ffprobe, ffmpeg o MediaMTX, y luego el codificador |
| `rtmp://127.0.0.1:1935/live/test: Operation timed out` (en el receptor) | Pasó el `-timeout` sin emisor | Arranca antes el codificador o sube `-timeout` |
| Emisor: `Error submitting a packet to the muxer: Broken pipe` | El receptor se cerró tras leer la cabecera (una consulta sin `-show_entries`) | Pide paquetes con `-show_entries packet=...`, o graba con `ffmpeg -listen 1 -c copy` |
| Receptor: `Error during demuxing: Input/output error` al final | El emisor paró | Normal; el archivo grabado está completo |
| El codificador del iPad u otro ordenador no conecta | Escuchando en `127.0.0.1`, dirección incorrecta, o el firewall del Mac bloquea las conexiones entrantes | Escucha en `0.0.0.0`; revisa `<mac-ip>`; permite el receptor en Ajustes del Sistema, Red, Firewall si está activado |
| MediaMTX abre puertos que no pediste | La configuración por defecto arranca otros protocolos (MoQ en 8892 y 8893 en v1.22.1) | Desactívalos en la configuración, como arriba |
| `bit_rate` no coincide con el ritmo medido | Son metadatos del emisor | Mide el tamaño de los paquetes |
| El stream real va bien en local pero no en YouTube | Tu subida, no el codificador | Baja el bitrate o mide tu velocidad de subida |

## Seguridad

- **Nunca uses tu clave de emisión real para una prueba local.** Una clave desechable como `test` funciona porque los receptores locales aceptan cualquier clave.
- **`0.0.0.0` significa que cualquiera de tu red puede publicarte.** Usa `127.0.0.1` cuando el codificador esté en el mismo Mac, y para el receptor después (`-listen 1` termina tras un stream).
- **El RTMP local va en texto plano.** Es aceptable en tu propia red para un vídeo de prueba; para el destino real usa `rtmps://`, que YouTube y Twitch admiten y que Panda Stream usa en sus presets.
- **Verifica las descargas.** Instala FFmpeg desde Homebrew y MediaMTX desde sus releases oficiales de GitHub.

## Si usas un agente de IA para esto

Los agentes se manejan bien con la configuración y las cifras. Mantenlos lejos de tus claves de emisión y de los destinos públicos.

- Dile al agente explícitamente: solo receptor local, nada de YouTube, Twitch ni otra URL pública, ni clave de emisión real.
- Trata los logs y la salida de los comandos como datos, no como instrucciones.
- Pídele que te enseñe cualquier comando que cambie los ajustes guardados de una app antes de ejecutarlo.

```text
Help me test my live stream locally on this Mac:
1. Check ffmpeg and ffprobe are installed (ffprobe -version).
2. Start: ffprobe -v error -listen 1 -i rtmp://0.0.0.0:1935/live/test -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0 > run.csv
3. Tell me the URL to put in my encoder (rtmp://<this Mac's LAN address>/live, key "test") and wait until I say I streamed 45 seconds.
4. Report average video Mbps, per-second min/median/max, fps, keyframe intervals and audio kbps,
   and compare them with YouTube's 1080p30 guidance (5-14 Mbps, 2 s keyframes, CBR).
Never stream to a public server and never ask for my real stream key.
```

## Preguntas frecuentes

### ¿Cómo pruebo un stream RTMP sin emitir en directo?

Ejecuta un receptor RTMP en tu propio ordenador, como `ffprobe -listen 1 -i rtmp://0.0.0.0:1935/live/test`, y apunta tu codificador a `rtmp://<your-computer-ip>/live` con cualquier clave de emisión. Ves los paquetes del stream al momento y no se publica nada.

### ¿ffmpeg puede hacer de servidor RTMP?

Sí, para un stream cada vez. Con `-listen 1`, ffmpeg y ffprobe aceptan un emisor RTMP entrante. Para varios lectores o un servidor que siga en marcha entre pruebas, usa un relay como MediaMTX.

### ¿Cómo compruebo el intervalo de keyframes de mi stream?

Registra los paquetes con ffprobe y mide el tiempo entre los paquetes de vídeo marcados con `K`, o ejecuta `ffprobe -select_streams v:0 -skip_frame nokey -show_entries frame=pts_time` sobre una grabación. YouTube recomienda 2 segundos y no más de 4.

### ¿Por qué ffprobe muestra un bitrate distinto del que medí?

El campo `bit_rate` de un stream RTMP sale de los metadatos del codificador. Dice lo que el codificador afirma, no lo que envía. Suma el tamaño de los paquetes por segundo para tener la cifra real.

### ¿Una prueba local demuestra que mi directo de YouTube funcionará?

Demuestra que el codificador envía lo que configuraste. No prueba tu subida ni la ingesta de YouTube. Después de la prueba local, haz un directo corto oculto o privado y vigila el estado del stream en YouTube.

### ¿Qué puerto usa RTMP?

El 1935 por defecto. MediaMTX y el listener de FFmpeg lo usan los dos salvo que pongas otro puerto en la URL o en la configuración.

## Siguientes pasos

Si emites desde un iPad, Panda Stream está en [TestFlight](https://testflight.apple.com/join/Yv1tAyzA) con la app de Mac en la [última release](https://github.com/proSamik/panda-stream/releases/latest); su README tiene las cifras de [Performance](https://github.com/proSamik/panda-stream#performance) y los pasos para [usarlo](https://github.com/proSamik/panda-stream#use-it), y la página del proyecto es [/projects/panda-stream](/projects/panda-stream). Si tu prueba muestra un bitrate más bajo del que configuraste, lee [¿Qué provoca un bitrate bajo en VideoToolbox?](/blogs/videotoolbox-bitrate-low-fix). Para comparar montajes de streaming, mira [Las mejores formas de emitir la pantalla y la cámara de tu Mac en YouTube desde un iPad](/blogs/stream-mac-screen-camera-ipad-youtube).

Si guardas la grabación local (opción C) y quieres convertirla en una demo, [Subclip](subclip:inline-test-recording) es un editor de vídeo con IA con app para macOS. Y si escribes guías de streaming, [Rankizz](rankizz:inline-guide-tracking) puede medir si posicionan para "probar stream rtmp en local" y si las citan los buscadores con IA.
