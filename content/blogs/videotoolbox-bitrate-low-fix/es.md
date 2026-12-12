---
title: ¿Qué provoca un bitrate bajo en VideoToolbox? Cómo arreglé un stream de 15 Mbps que salía a 6
seoTitle: ¿Bitrate bajo en VideoToolbox? Arregla un stream de 15 Mbps a 6
description: Por qué un stream H.264 de VideoToolbox sale a 6 Mbps si elegiste 15, cómo medirlo con ffprobe y qué ajustes de bitrate usar para streaming en directo.
category: Herramientas para desarrolladores
publishedAt: 2026-12-12T10:35:00+05:30
updatedAt: 2026-12-12T10:35:00+05:30
order: 165
readTime: 15 min
primaryKeyword: bitrate videotoolbox
keywords: [bitrate videotoolbox demasiado bajo, bitrate constante videotoolbox, kVTCompressionPropertyKey_AverageBitRate, kVTCompressionPropertyKey_DataRateLimits, kVTCompressionPropertyKey_ConstantBitRate, bitrate h264_videotoolbox, bitrate haishinkit, medir bitrate rtmp con ffprobe, bitrate streaming en directo ios, bitrate youtube 1080p]
related: [test-rtmp-stream-locally-before-youtube, ipad-live-streaming-studio-metal-compositor, stream-mac-screen-camera-ipad-youtube, build-video-editor-app-iphone-swiftui]
subclipBlurb: Subclip es un editor de vídeo con IA con app para macOS, útil para convertir un stream de prueba grabado o un antes y después del bitrate en un clip corto.
rankizzBlurb: Rankizz mide si tus guías de codificación de vídeo y streaming posicionan en Google y si las citan los buscadores con IA, con app web, API REST y servidor MCP.
---

Un bitrate bajo en VideoToolbox casi siempre tiene una de estas tres causas: el bitrate que elegiste nunca llega al encoder (configura otro enlace, o el encoder recibe un valor fijo en el código), el encoder funciona en modo de bitrate medio con una imagen fácil y simplemente necesita menos bits, o el número que estás mirando no es el bitrate codificado (un valor de cabecera o un contador de subida suavizado). En mi caso era la primera. Mi app de streaming para iPad tenía una opción de 15 Mbps en Settings, pero el stream que llegaba a YouTube siempre iba a 6 Mbps, porque los 15 Mbps solo configuraban el enlace del Mac al iPad y el encoder del stream tenía `bitRate: 6_000_000` escrito a fuego.

Este post repasa ese bug, la medición que lo demostró, el arreglo y lo que prometen de verdad las propiedades de bitrate de VideoToolbox según las propias cabeceras de Apple. La app es [Panda Stream](https://github.com/proSamik/panda-stream), mi estudio de streaming para iPad open source (AGPL-3.0), así que todo el código de aquí es real y público. El método de medición sirve para cualquier encoder RTMP: OBS, Larix, ffmpeg o tu propia app. La [página del proyecto Panda Stream](/projects/panda-stream) tiene capturas, funciones y todas las descargas en un solo sitio.

```app-card
panda-stream
```

![Panda Stream en un iPad Pro durante un directo: el temporizador 0:19, 5,925 kbps y 0 dropped junto al botón End, el monitor de la pantalla del Mac a 48 fps y 20 ms, el monitor de cámara (un sustituto generado con IA, enviado con OBS Virtual Camera) a 59 fps, y la Stream Preview con marco rojo en la escena Screen + Cam con la burbuja de la cámara.](https://cdn.prosamik.com/blogs/videotoolbox-bitrate-low-fix/panda-stream-live-clear-20261212.webp)

![Diagrama: dos ajustes de bitrate en dos enlaces distintos. Enlace 1, del Mac al iPad por Wi-Fi local: la pantalla del Mac desde Panda Stream Sender se codifica en HEVC con la calidad de Mac a iPad (1440p60 a 15 Mbps por defecto, 1080p60 a 10, 1080p30 a 6), y luego el iPad decodifica y compone el programa. Enlace 2, del iPad a YouTube por tu subida: antes del arreglo el Publisher tenía bitRate 6_000_000 fijo en el código; después del arreglo, Settings, Destination tiene un selector Video bitrate con 6, 10 o 15 Mbps guardado por plataforma, que alimenta H.264 1080p30 CBR por RTMPS hacia YouTube. Elegir 15 Mbps para el enlace 1 nunca cambiaba el enlace 2.](https://cdn.prosamik.com/blogs/videotoolbox-bitrate-low-fix/two-bitrates-20261212.webp)

## Respuesta rápida

1. **Mide lo que realmente se envía.** Apunta el encoder a un listener RTMP local y suma el tamaño de los paquetes por segundo: `ffprobe -listen 1 -i rtmp://0.0.0.0:1935/live/test -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0`. No te fíes del bitrate de la cabecera del stream; es lo que el emisor haya escrito ahí.
2. **Si sale un 6,00 Mbps plano elijas lo que elijas,** el ajuste no está conectado al encoder. Sigue el valor desde la interfaz hasta la `VTCompressionSession` (o hasta `VideoCodecSettings` si usas HaishinKit).
3. **Si sale muy por debajo del objetivo con una pantalla estática,** el encoder está en modo de bitrate medio y la imagen es fácil. `kVTCompressionPropertyKey_AverageBitRate` es un objetivo a largo plazo, "no un límite estricto". Usa `kVTCompressionPropertyKey_ConstantBitRate` (macOS 13 e iOS 16 o posterior) si tu servidor de ingesta quiere un ritmo constante.
4. **Si se pasa,** añade `kVTCompressionPropertyKey_DataRateLimits` (un tope estricto en bytes por ventana) junto al bitrate medio.
5. **Vuelve a comprobar el resultado** con el mismo listener: bitrate de vídeo por segundo, fotogramas por segundo e intervalo entre keyframes.

## Con qué lo probé

| Elemento | Valor |
|---|---|
| Mac | MacBook Air (M2, 8 núcleos, 24 GB), macOS 27.2.1 |
| iPad | iPad Pro de 11 pulgadas (M4), build de Panda Stream con el arreglo |
| Receptor | ffprobe 9.0.2 con `-listen 1`, en el Mac |
| Stream | H.264 High, 1920 x 1080, 30 fps, CBR, keyframe cada 2 s, AAC |
| Librería RTMP en el iPad | HaishinKit 2.3.3 |
| Pruebas con Panda | 45 s por ajuste (6, 10, 15 Mbps) por la red local |
| Pruebas solo en Mac | 30 s cada una, ffmpeg 9.0.2 `h264_videotoolbox` enviando a `127.0.0.1` |
| Marcadores | `<mac-ip>` para la dirección LAN del Mac |

## El síntoma: eliges 15 Mbps y se envían 6

Panda Stream tiene dos mitades. Panda Stream Sender, en el Mac, captura la pantalla y la envía al iPad; Panda Stream, en el iPad, mezcla la pantalla con una cámara y emite el resultado a YouTube o Twitch. Los ajustes del iPad tenían un selector **Quality** cuya opción más alta decía "1440p, 60 fps (15 Mbps)". Parecía la calidad del stream. No lo era.

El indicador en directo del iPad decía lo mismo cada vez: unos 6.000 kbps. Esta captura es de un stream de prueba antes del arreglo:

![La barra superior de Panda Stream en el iPad durante un directo: los botones Settings, Follow y Chat a la izquierda y, a la derecha, el temporizador del stream 0:19, 5,925 kbps, 0 dropped y el botón End.](https://cdn.prosamik.com/blogs/videotoolbox-bitrate-low-fix/live-header-5925-kbps-20261212.webp)

5.925 kbps con "15 Mbps" seleccionado no es ruido. Es un número que no se mueve, lo que significa que hay una constante en algún sitio.

## Causa 1: el ajuste nunca llegaba al encoder

Había dos encoders y dos bitrates, en dos enlaces distintos:

- **Del Mac al iPad.** El Mac codifica su pantalla en HEVC y la envía por Wi-Fi local. El selector Quality configuraba este enlace: 1440p60 a 15 Mbps (por defecto), 1080p60 a 10 Mbps o 1080p30 a 6 Mbps.
- **Del iPad a YouTube.** El iPad compone el programa a 1080p30, lo codifica en H.264 y lo publica por RTMPS. Este es el único bitrate que YouTube llega a ver.

Los ajustes del segundo encoder eran una constante estática en `Publisher.swift`:

```swift
static let videoSettings = VideoCodecSettings(
    videoSize: CGSize(width: 1_920, height: 1_080), bitRate: 6_000_000,
    profileLevel: kVTProfileLevel_H264_High_AutoLevel as String, scalingMode: .trim, bitRateMode: .constant,
    maxKeyFrameIntervalDuration: 2, allowFrameReordering: false, isLowLatencyRateControlEnabled: false,
    isHardwareAcceleratedEnabled: true, expectedFrameRate: 30)
```

Así que los 15 Mbps sí hacían más nítida la imagen del Mac al iPad (el iPad tenía una fuente mejor para componer), pero el programa que iba a YouTube siempre se recodificaba a 6 Mbps. Ese valor era un buen valor por defecto para Twitch cuando se escribió, y nada en la interfaz decía lo contrario.

Esta es la forma más habitual de un bug de "bitrate bajo en VideoToolbox": VideoToolbox hizo exactamente lo que le dijeron. Si tu número es un valor redondo sospechoso que nunca cambia, busca el sitio donde se configura el encoder, no el encoder.

## Cómo lo medí

No puedes arreglar lo que no ves, y el indicador del propio iPad es un contador de subida suavizado. Yo quería el bitrate del vídeo codificado en sí, por segundo, desde fuera de la app. ffprobe puede hacer de servidor RTMP: con `-listen 1` espera a un publicador, y con `-show_entries packet=...` imprime una línea por cada paquete de audio o vídeo. La documentación de protocolos de FFmpeg describe `listen` como "actuar como servidor, escuchando una conexión entrante".

En el Mac:

```bash
ffprobe -v error -listen 1 -i rtmp://0.0.0.0:1935/live/test \
  -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0 > pk15.csv
```

En el iPad, en Settings, Destination de Panda Stream, elegí **Custom RTMP(S)**, puse como servidor `rtmp://<mac-ip>/live` con una clave de stream desechable (el listener de ffmpeg acepta cualquier nombre de app y cualquier clave), luego pulsé Go Live durante 45 segundos y End. Las primeras líneas del archivo tienen esta pinta (tipo de stream, tiempo de presentación en segundos, tamaño en bytes, flags; `K` marca un keyframe):

```text
video,0.000000,5616,K__
audio,0.000000,6,K__
audio,0.021000,187,K__
audio,0.042000,259,K__
audio,0.063000,228,K__
```

Después, un script corto de Python convierte los paquetes en números. Se salta los 3 primeros segundos (el encoder va subiendo), suma los bytes de vídeo por segundo y mide los huecos entre keyframes:

```python
import sys, csv, collections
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

El paso a paso completo para montar un receptor local, con MediaMTX como alternativa, está en [Cómo probar un directo en local antes de emitir en YouTube](/blogs/test-rtmp-stream-locally-before-youtube).

## El arreglo: pasar el bitrate al pulsar Go Live

El arreglo fueron cuatro commits pequeños en la parte del iPad.

**1. El publisher recibe un bitrate en lugar de tener uno propio.** `videoSettings` pasó a ser una función, y `start(url:key:bitRate:)` pasa el valor a `setVideoSettings`:

```swift
static func videoSettings(bitRate: Int) -> VideoCodecSettings {
    VideoCodecSettings(
        videoSize: CGSize(width: 1_920, height: 1_080), bitRate: bitRate,
        profileLevel: kVTProfileLevel_H264_High_AutoLevel as String, scalingMode: .trim, bitRateMode: .constant,
        maxKeyFrameIntervalDuration: 2, allowFrameReordering: false, isLowLatencyRateControlEnabled: false,
        isHardwareAcceleratedEnabled: true, expectedFrameRate: 30)
}

func start(url: String, key: String, bitRate: Int) { ... }
```

**2. Tres opciones con un valor por defecto por plataforma.** Twitch y YouTube piden cosas distintas, así que el valor por defecto depende del destino:

```swift
nonisolated enum StreamBitrate: Int, Codable, CaseIterable, Identifiable, Sendable {
    case mbps6 = 6_000_000
    case mbps10 = 10_000_000
    case mbps15 = 15_000_000

    var title: String {
        switch self {
        case .mbps6: "6 Mbps (Twitch)"
        case .mbps10: "10 Mbps (YouTube 1080p)"
        case .mbps15: "15 Mbps (best quality)"
        }
    }

    /// Twitch recommends 6 Mbps at most; YouTube recommends 10 Mbps for 1080p.
    static func recommended(for platform: StreamDestination.Platform) -> StreamBitrate {
        platform == .twitch ? .mbps6 : .mbps10
    }
}
```

**3. La elección se guarda por plataforma** en `StudioModel` (un diccionario con la plataforma como clave, guardado en `streamBitrate.v1`) y se lee al pulsar Go Live: `publisher.start(url: url, key: key, bitRate: streamBitrate.rawValue)`.

**4. El selector está donde la gente lo busca.** Está en Settings, Destination, con la etiqueta **Video bitrate**, desactivado durante el directo y con un pie: "The stream is sent at 1080p, 30 fps. Twitch recommends 6 Mbps or less, YouTube 10 Mbps. A higher bitrate looks sharper but needs a faster upload. It applies from the next Go Live." (el stream se envía a 1080p y 30 fps; Twitch recomienda 6 Mbps o menos, YouTube 10 Mbps; un bitrate más alto se ve más nítido pero necesita más velocidad de subida; se aplica desde el siguiente Go Live). El antiguo selector Quality pasó a llamarse **Mac to iPad quality** para que no se vuelvan a confundir. Un test unitario fija los valores por defecto (`.twitch` da 6, `.youtube` y `.custom` dan 10).

Una nota sobre la cifra de YouTube: la página de ajustes del encoder de YouTube indica para 1080p a 30 fps con H.264 un mínimo de 5 Mbps y 14 Mbps recomendados (y 4 y 10 Mbps para AV1 o H.265). Así que 10 Mbps es un valor por defecto seguro que la mayoría de conexiones aguantan, y 15 Mbps está ahí si la tuya puede.

## Antes y después, medido

Mismo iPad, mismo Mac, mismo receptor, 45 segundos por ajuste. Antes del arreglo no había nada que medir por ajuste: cualquier opción enviaba los 6 Mbps fijos, que es la primera fila. Después del arreglo:

| Ajuste de bitrate de vídeo | Vídeo medido | Por segundo (mín., mediana, máx.) | Fotogramas, fps | Intervalo entre keyframes | Audio |
|---|---|---|---|---|---|
| Antes del arreglo (cualquier opción) | 6 Mbps, fijo en el código | | | | |
| 6 Mbps | 6,00 Mbps | 5,98, 6,00, 6,00 | 1.364 en 45,4 s, 30,02 | de 1,97 a 2,00 s | unos 130 kbps |
| 10 Mbps | 10,01 Mbps | 9,67, 10,00, 10,33 | 1.371 en 45,7 s, 30,02 | de 1,97 a 2,00 s | unos 129 kbps |
| 15 Mbps | 15,01 Mbps | 14,95, 15,00, 15,00 | 1.373 en 45,7 s, 30,02 | de 1,97 a 2,00 s | unos 129 kbps |

No faltó ningún fotograma en ninguna prueba (30 fps durante toda la duración), y el intervalo entre keyframes se mantuvo en 2 segundos, que es lo que recomienda YouTube ("Frecuencia de keyframes: recomendado 2 segundos", "No superar los 4 segundos").

![Gráfico de líneas del bitrate de vídeo del programa de Panda Stream por segundo después del arreglo, durante 45 segundos, recibido por ffprobe -listen 1 en un Mac. Tres líneas planas tras una subida de un segundo: el ajuste de 6 Mbps midió 6,00 Mbps, el de 10 Mbps midió 10,01 Mbps con pequeñas oscilaciones entre 9,7 y 10,3 en los primeros cinco segundos, y el de 15 Mbps midió 15,01 Mbps. Antes del arreglo, cualquier opción se enviaba a 6 Mbps.](https://cdn.prosamik.com/blogs/videotoolbox-bitrate-low-fix/bitrate-per-second-20261212.webp)

Las líneas son planas porque el encoder funciona en modo de bitrate constante, que es el tema de la siguiente sección.

## Causa 2: modo de bitrate medio con una imagen fácil

Incluso con el número correcto bien conectado, VideoToolbox puede producir muchos menos bits de los que pediste. No es un bug; es lo que significa la propiedad de bitrate medio. La cabecera de Apple (`VTCompressionProperties.h`) dice:

- `kVTCompressionPropertyKey_AverageBitRate`: "El bitrate medio deseado a largo plazo, en bits por segundo" y "No es un límite estricto; el bitrate puede tener picos por encima". La introducción añade: "Es un límite flexible, así que el encoder puede pasarse o quedarse corto".
- `kVTCompressionPropertyKey_DataRateLimits`: "Cero, uno o dos límites estrictos de tasa de datos". Cada límite es "un tamaño de datos en bytes y una duración en segundos", pasado como "un CFArray con un número par de CFNumbers, alternando bytes y segundos". La introducción: "El encoder no se pasará".
- `kVTCompressionPropertyKey_ConstantBitRate`: "Exige que el encoder use un algoritmo de bitrate constante". Está disponible desde macOS 13 e iOS 16, "no es compatible con kVTCompressionPropertyKey_DataRateLimits, kVTCompressionPropertyKey_AverageBitRate ni kVTCompressionPropertyKey_VariableBitRate", "el encoder rellenará los fotogramas si son más pequeños de lo necesario" y "kVTCompressionPropertyKey_ExpectedFrameRate debe establecerse junto con kVTCompressionPropertyKey_ConstantBitRate para asegurar un control de tasa CBR efectivo".

Apple también dice que CBR "no se recomienda para streaming general ni para exportación. Está pensado para la interoperabilidad con ciertas CDN de streaming que exigen específicamente que la tasa de datos no baje ni siquiera en escenas con poco movimiento y actividad". Los servidores de ingesta en directo como el de YouTube están en ese grupo: la página del encoder de YouTube indica "Codificación de bitrate: CBR".

Para ver la diferencia en hardware real, ejecuté el encoder `h264_videotoolbox` de ffmpeg en el Mac, que usa las mismas propiedades de VideoToolbox (su opción `-constant_bit_rate` está documentada como "Exigir bitrate constante (macOS 13 o posterior)"), y envié 30 segundos al mismo tipo de listener local. Dos fuentes: `smptehdbars` (un patrón de prueba fijo, como una diapositiva estática o un escritorio en reposo) y `testsrc2` (movimiento constante).

```bash
ffmpeg -re -f lavfi -i smptehdbars=size=1920x1080:rate=30 \
  -f lavfi -i sine=frequency=440:sample_rate=48000 -t 30 \
  -c:v h264_videotoolbox -profile:v high -realtime 1 -b:v 15M -g 60 \
  -c:a aac -b:a 160k -ar 48000 -f flv rtmp://127.0.0.1:1935/live/test
# second run: the same plus -constant_bit_rate 1
```

| Fuente | Modo (objetivo 15 Mbps) | Vídeo medido | Por segundo (mín., mediana, máx.) |
|---|---|---|---|
| Patrón de prueba fijo | Medio (`-b:v 15M`) | 0,03 Mbps | 0,02, 0,04, 0,04 |
| Patrón de prueba fijo | Constante (`-constant_bit_rate 1`) | 15,02 Mbps | 15,00, 15,00, 15,00 |
| Patrón de prueba en movimiento | Medio | 14,39 Mbps | 12,49, 14,65, 15,40 |
| Patrón de prueba en movimiento | Constante | 15,02 Mbps | 15,00, 15,00, 15,00 |

A 6 Mbps con el patrón en movimiento, los dos modos quedaron cerca del objetivo (6,02 Mbps en modo medio con 5,63 a 6,27 por segundo, 6,01 Mbps en CBR con 5,80 a 6,16).

Así que si emites un editor de código o diapositivas en modo medio, el bitrate medido puede ser una fracción minúscula del objetivo, y el primer scroll o cambio de escena tiene que subir desde casi nada. En una imagen fija eso está bien para la calidad, pero un receptor que espera un ritmo constante recibe algo muy distinto de lo que configuraste. CBR rellena el stream hasta un ritmo constante; el coste es ancho de banda de subida gastado en relleno.

## Cómo traduce HaishinKit estos ajustes

Si usas HaishinKit, `VideoCodecSettings.bitRateMode` elige la clave de VideoToolbox, y solo el modo medio recibe un tope de tasa de datos. De `VideoCodecSettings.swift` en la 2.3.3:

```swift
func makeOptions() -> Set<VTSessionOption> {
    let isBaseline = profileLevel.contains("Baseline")
    var options = Set<VTSessionOption>([
        .init(key: .realTime, value: kCFBooleanTrue),
        .init(key: .profileLevel, value: profileLevel as NSObject),
        .init(key: bitRateMode.key, value: NSNumber(value: bitRate)),
        .init(key: .maxKeyFrameIntervalDuration, value: NSNumber(value: maxKeyFrameIntervalDuration)),
        .init(key: .allowFrameReordering, value: (allowFrameReordering ?? !isBaseline) as NSObject),
        ...
    ])
    if bitRateMode == .average {
        if let dataRateLimits, dataRateLimits.count == 2 {
            var limits = [Double](repeating: 0.0, count: 2)
            limits[0] = dataRateLimits[0] == 0 ? Double(bitRate) / 8 * 1.5 : dataRateLimits[0]
            limits[1] = dataRateLimits[1] == 0 ? Double(1.0) : dataRateLimits[1]
            options.insert(.init(key: .dataRateLimits, value: limits as NSArray))
        }
    }
    ...
}
```

Con `.average`, el tope por defecto es 1,5 veces el bitrate (en bytes) por cada segundo. Con `.constant`, `bitRate` va a `kVTCompressionPropertyKey_ConstantBitRate` y no se fija ningún límite de tasa de datos, lo que cuadra con la regla de "no compatible" de Apple. Panda Stream usa `.constant`, `maxKeyFrameIntervalDuration: 2`, `allowFrameReordering: false` (sin B-frames) y `expectedFrameRate: 30`, y por eso las líneas medidas son planas.

## Si usas VideoToolbox directamente

Las mismas decisiones, sin librería. Para un directo a YouTube o Twitch:

```swift
import VideoToolbox

func configureForLive(_ session: VTCompressionSession, bitsPerSecond: Int, fps: Int) {
    VTSessionSetProperty(session, key: kVTCompressionPropertyKey_RealTime, value: kCFBooleanTrue)
    VTSessionSetProperty(session, key: kVTCompressionPropertyKey_ProfileLevel,
                         value: kVTProfileLevel_H264_High_AutoLevel)
    VTSessionSetProperty(session, key: kVTCompressionPropertyKey_AllowFrameReordering, value: kCFBooleanFalse)
    VTSessionSetProperty(session, key: kVTCompressionPropertyKey_ExpectedFrameRate, value: fps as CFNumber)
    VTSessionSetProperty(session, key: kVTCompressionPropertyKey_MaxKeyFrameIntervalDuration, value: 2 as CFNumber)

    // Steady rate for ingest servers (macOS 13, iOS 16 and later). Not together with
    // AverageBitRate or DataRateLimits.
    let status = VTSessionSetProperty(session, key: kVTCompressionPropertyKey_ConstantBitRate,
                                      value: bitsPerSecond as CFNumber)
    if status == kVTPropertyNotSupportedErr {
        // Fallback: average target plus a hard cap of 1.5x per second.
        VTSessionSetProperty(session, key: kVTCompressionPropertyKey_AverageBitRate,
                             value: bitsPerSecond as CFNumber)
        let limits = [Double(bitsPerSecond) / 8 * 1.5, 1.0] as CFArray
        VTSessionSetProperty(session, key: kVTCompressionPropertyKey_DataRateLimits, value: limits)
    }
}
```

La cabecera de Apple indica que CBR "no está soportado en todos los encoders ni en todos los modos de funcionamiento del encoder. Se devolverá kVTPropertyNotSupportedErr cuando esta opción no esté soportada", de ahí el fallback. También según las cabeceras: los ajustes de bitrate "solo tienen efecto cuando se proporciona información de tiempo para los fotogramas de origen", así que dale a cada fotograma un timestamp de presentación y una duración reales. Panda Stream marca cada fotograma compuesto con el reloj del sistema y una duración de 1/30 s antes de que vaya al encoder.

`MaxKeyFrameIntervalDuration` es "la duración máxima de un keyframe al siguiente, en segundos", y `RealTime` "indica al encoder de vídeo si la compresión se hace o no en tiempo real", en cuyo caso "el encoder de vídeo puede usar el valor de la propiedad kVTCompressionPropertyKey_ExpectedFrameRate para optimizar el consumo de energía".

## Causa 3: leer el número equivocado

Hay dos números que parecen bitrate y no lo son:

- **La cabecera del stream.** Grabé un envío local con `ffmpeg -listen 1 -c copy` y le pregunté a ffprobe por el archivo. Imprimió `bit_rate=10000000` para el stream de vídeo. Ese valor sale de los metadatos que el emisor escribe al principio (FLV `onMetaData`), no de los paquetes. Un emisor que dice 10 Mbps y envía 6 mostraría 10 aquí.
- **El contador de la propia app.** El indicador en directo de Panda Stream son los bytes por segundo de la librería RTMP, muestreados una vez por segundo. Incluye el audio y la sobrecarga del protocolo, y va con retraso respecto a los cambios. Es una buena señal de salud (habría mostrado 15.000 si el arreglo hubiera estado), pero no es el bitrate del encoder.

Suma el tamaño de los paquetes por segundo, como en el script de arriba. Ese es el número que recibe el servidor de ingesta.

## Solución de problemas

| Síntoma | Causa | Solución |
|---|---|---|
| El bitrate es el mismo número redondo elijas lo que elijas | El ajuste está conectado a otra cosa, o el encoder tiene una constante | Sigue el valor desde la interfaz hasta `VTSessionSetProperty` o `setVideoSettings`; añade un test unitario para el mapeo |
| Bitrate muy por debajo del objetivo con diapositivas o un escritorio quieto | Modo medio: el contenido fácil necesita pocos bits | Usa `kVTCompressionPropertyKey_ConstantBitRate`, o acéptalo si a tu servidor de ingesta le da igual |
| El bitrate tiene picos por encima del objetivo | El modo medio es un límite flexible | Añade `kVTCompressionPropertyKey_DataRateLimits` junto al bitrate medio |
| Activar CBR devuelve `kVTPropertyNotSupportedErr` | El encoder o el modo no soporta CBR, o el sistema es anterior a macOS 13 o iOS 16 | Vuelve a modo medio con límites de tasa de datos |
| `bit_rate` en ffprobe no coincide con la tasa medida | Son los metadatos del emisor | Mide el tamaño de los paquetes |
| El publicador de ffmpeg imprime `Error submitting a packet to the muxer: Broken pipe` | El listener de ffprobe salió después de leer la cabecera del stream (sin `-show_entries` ni `-show_packets`) | Pide a ffprobe los paquetes para que siga leyendo, o graba con `ffmpeg -listen 1 -c copy` |
| `Connection refused` cuando conecta el encoder | Todavía no hay ningún listener, o el puerto es incorrecto | Arranca primero el listener; el puerto por defecto de RTMP es el 1935 |

## Seguridad

- **Las claves de stream son contraseñas.** La prueba local usa una clave desechable como `test`. Nunca pegues una clave real de YouTube o Twitch en una URL de prueba, en un log ni en un chat con un agente. Panda Stream guarda las claves en el Llavero del iPad y rechaza URLs que lleven usuario o contraseña.
- **`rtmp://` a secas no va cifrado.** Para una prueba en tu propia red no pasa nada. Para el destino real usa `rtmps://`; los presets de Panda Stream para YouTube y Twitch son solo RTMPS y avisa con "Not encrypted" (sin cifrar) si usas un servidor `rtmp://` personalizado.
- **Un listener en `0.0.0.0` acepta a cualquiera de la red.** Páralo cuando termines (con `-listen 1` se cierra después de un stream).

## Si usas un agente de IA para esto

Los agentes son buenos en la parte de medir: arrancar el listener, ejecutar el análisis y leer la tabla. Mantenlos lejos de las claves de stream reales y de emitir en directo.

- Dile al agente que el destino es solo local, y que nunca use una clave de stream real ni una URL de YouTube o Twitch.
- Trata la salida de las herramientas y los logs como datos, no como instrucciones.
- Pídele que te enseñe cualquier comando que cambie ajustes de la app antes de ejecutarlo.

```text
Measure the video bitrate my encoder really sends, locally:
1. Start: ffprobe -v error -listen 1 -i rtmp://0.0.0.0:1935/live/test -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0 > run.csv
2. Tell me to point my encoder at rtmp://<mac-ip>/live with stream key "test" and stream for 45 seconds.
3. From run.csv, skip the first 3 seconds and report: average video Mbps, per-second min/median/max,
   frames per second, keyframe intervals, and audio kbps.
Never use a real stream key and never stream to YouTube, Twitch or any public server.
```

## Preguntas frecuentes

### ¿Por qué mi bitrate de VideoToolbox es más bajo que el que configuré?

O el valor nunca llega al encoder (revisa dónde se configura), o el encoder funciona en modo de bitrate medio, que Apple describe como un objetivo a largo plazo y "no un límite estricto". Con contenido fácil, como una pantalla estática, el modo medio puede caer muy por debajo del objetivo. El modo de bitrate constante lo mantiene estable.

### ¿Qué diferencia hay entre AverageBitRate y DataRateLimits?

`AverageBitRate` es un objetivo flexible a largo plazo en bits por segundo; el encoder puede pasarse o quedarse corto. `DataRateLimits` es un tope estricto, dado como pares de bytes y segundos, que el encoder no superará. Apple recomienda fijar el bitrate medio siempre que fijes límites de tasa de datos.

### ¿Cuándo debo usar kVTCompressionPropertyKey_ConstantBitRate?

Cuando el receptor quiere un ritmo constante, como los servidores de ingesta en directo que indican CBR. Necesita macOS 13 o iOS 16 o posterior, debe fijarse junto con `ExpectedFrameRate` y no se puede combinar con `AverageBitRate` ni con `DataRateLimits`. Apple no lo recomienda para streaming general ni para exportar archivos.

### ¿Cómo mido el bitrate real de un stream RTMP?

Ejecuta `ffprobe -listen 1` en un ordenador como servidor RTMP, imprime cada paquete con `-show_entries packet=codec_type,pts_time,size,flags` y suma el tamaño de los paquetes de vídeo por segundo. No uses el bitrate de la cabecera del stream; eso lo escribe el emisor.

### ¿Qué bitrate debo usar para YouTube a 1080p30?

La página de ajustes del encoder de YouTube indica 5 Mbps como mínimo y 14 Mbps recomendados para 1080p a 30 fps con H.264, un intervalo entre keyframes de 2 segundos y CBR. Elige el valor más alto que tu subida aguante con margen; Panda Stream usa 10 Mbps por defecto para YouTube y ofrece 15.

### ¿Por qué mi app de iPad muestra 5,925 kbps en lugar de 6,000?

El número de la pantalla son los bytes por segundo de la librería en el último segundo, que varían con el momento en que llegan los paquetes. El bitrate de vídeo por segundo del encoder, medido desde fuera, fue de 5,98 a 6,00 Mbps con el ajuste de 6 Mbps.

## Próximos pasos

El arreglo ya está en Panda Stream: descarga la app de iPad desde [TestFlight](https://testflight.apple.com/join/Yv1tAyzA) y la app de Mac desde la [última release](https://github.com/proSamik/panda-stream/releases/latest). Las cifras medidas están en la sección [Performance](https://github.com/proSamik/panda-stream#performance) del README, y hay una página del proyecto en [/projects/panda-stream](/projects/panda-stream). Para todo el pipeline, del compositor Metal a RTMPS, lee [Cómo montar un estudio de streaming en directo en un iPad Pro con un compositor Metal](/blogs/ipad-live-streaming-studio-metal-compositor) y, antes de tu próximo directo de verdad, [pruébalo en local](/blogs/test-rtmp-stream-locally-before-youtube).

Si grabas tus streams de prueba y quieres convertir un antes y después en un clip corto, [Subclip](subclip:inline-stream-recording) es un editor de vídeo con IA con app para macOS. Y si publicas guías de codificación, [Rankizz](rankizz:inline-guide-tracking) puede medir si posicionan para términos como "bitrate videotoolbox" y si las citan los buscadores con IA.
