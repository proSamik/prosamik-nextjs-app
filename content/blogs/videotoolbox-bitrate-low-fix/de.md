---
title: Was verursacht eine niedrige VideoToolbox-Bitrate? Ein 15-Mbps-Stream, der mit 6 kodiert
seoTitle: VideoToolbox-Bitrate zu niedrig? 15-Mbps-Stream hängt bei 6
description: Warum ein H.264-Stream von VideoToolbox mit 6 Mbps rauskommt, obwohl du 15 gewählt hast, wie du das mit ffprobe misst und welche Bitrate fürs Streaming passt.
category: Entwickler-Tools
publishedAt: 2026-12-12T10:35:00+05:30
updatedAt: 2026-12-12T10:35:00+05:30
order: 165
readTime: 15 min
primaryKeyword: videotoolbox bitrate
keywords: [videotoolbox bitrate zu niedrig, videotoolbox constant bitrate, kVTCompressionPropertyKey_AverageBitRate, kVTCompressionPropertyKey_DataRateLimits, kVTCompressionPropertyKey_ConstantBitRate, h264_videotoolbox bitrate, haishinkit bitrate, rtmp bitrate messen ffprobe, ios livestream bitrate, youtube 1080p bitrate]
related: [test-rtmp-stream-locally-before-youtube, ipad-live-streaming-studio-metal-compositor, stream-mac-screen-camera-ipad-youtube, build-video-editor-app-iphone-swiftui]
subclipBlurb: Subclip ist ein KI-Videoeditor mit macOS-App, praktisch, um einen aufgezeichneten Teststream oder einen Bitrate-Vorher-nachher-Vergleich zu einem kurzen Clip zu schneiden.
rankizzBlurb: Rankizz trackt, ob deine Guides zu Video-Encoding und Streaming in Google ranken und von KI-Suchen zitiert werden, mit Web-App, REST-API und MCP-Server.
---

Eine niedrige VideoToolbox-Bitrate hat fast immer eine von drei Ursachen: Die gewählte Bitrate kommt nie beim Encoder an (sie gilt für eine andere Verbindung, oder der Encoder bekommt einen fest im Code stehenden Wert), der Encoder läuft im Average-Bitrate-Modus auf einem einfachen Bild und braucht schlicht weniger Bits, oder die Zahl, auf die du schaust, ist gar nicht die kodierte Bitrate (ein Header-Wert oder ein geglätteter Upload-Zähler). Bei mir war es die erste. Meine iPad-Streaming-App hatte in den Einstellungen eine Auswahl für 15 Mbps, aber der Stream, der bei YouTube ankam, hatte immer 6 Mbps, weil 15 Mbps nur die Verbindung vom Mac zum iPad einstellte und im Encoder für den Stream `bitRate: 6_000_000` stand.

Dieser Beitrag geht durch den Bug, die Messung, die ihn belegt hat, den Fix und das, was die Bitrate-Properties von VideoToolbox laut Apples eigenen Headern wirklich versprechen. Die App ist [Panda Stream](https://github.com/proSamik/panda-stream), mein eigenes Open-Source-Streaming-Studio fürs iPad (AGPL-3.0), also ist der ganze Code hier echt und öffentlich. Die Messmethode funktioniert für jeden RTMP-Encoder: OBS, Larix, ffmpeg oder deine eigene App. Die [Projektseite von Panda Stream](/projects/panda-stream) zeigt Screenshots, Funktionen und alle Downloads an einem Ort.

```app-card
panda-stream
```

![Panda Stream auf einem iPad Pro während eines Livestreams: der Timer 0:19, 5,925 kbps und 0 dropped neben dem End-Button, der Monitor für den Mac-Bildschirm mit 48 fps und 20 ms, der Kameramonitor (ein KI-generierter Platzhalter, über OBS Virtual Camera gesendet) mit 59 fps und die rot umrahmte Stream-Vorschau in der Szene Screen + Cam mit der Kamerablase.](https://cdn.prosamik.com/blogs/videotoolbox-bitrate-low-fix/panda-stream-live-clear-20261212.webp)

![Diagramm: zwei Bitrate-Einstellungen auf zwei verschiedenen Verbindungen. Verbindung 1, Mac zum iPad über lokales WLAN: Der Mac-Bildschirm aus Panda Stream Sender wird als HEVC in der Qualität Mac zu iPad kodiert (standardmäßig 1440p60 mit 15 Mbps, 1080p60 mit 10, 1080p30 mit 6), dann dekodiert das iPad und setzt das Programmbild zusammen. Verbindung 2, iPad zu YouTube über deinen Upload: Vor dem Fix hatte der Publisher bitRate 6_000_000 fest im Code; nach dem Fix gibt es unter Settings, Destination eine Auswahl Video bitrate mit 6, 10 oder 15 Mbps, pro Plattform gespeichert, die H.264 1080p30 CBR über RTMPS an YouTube speist. 15 Mbps für Verbindung 1 zu wählen hat Verbindung 2 nie verändert.](https://cdn.prosamik.com/blogs/videotoolbox-bitrate-low-fix/two-bitrates-20261212.webp)

## Die kurze Antwort

1. **Miss, was wirklich gesendet wird.** Richte den Encoder auf einen lokalen RTMP-Listener und summier die Paketgrößen pro Sekunde: `ffprobe -listen 1 -i rtmp://0.0.0.0:1935/live/test -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0`. Trau der Bitrate im Stream-Header nicht; dort steht, was der Sender reingeschrieben hat.
2. **Sind es glatte 6,00 Mbps, egal was du wählst,** ist die Einstellung nicht mit dem Encoder verbunden. Verfolg den Wert von der Oberfläche bis zur `VTCompressionSession` (oder bis zu `VideoCodecSettings`, wenn du HaishinKit nutzt).
3. **Liegt sie auf einem statischen Bildschirm weit unter dem Ziel,** läuft der Encoder im Average-Bitrate-Modus und das Bild ist einfach. `kVTCompressionPropertyKey_AverageBitRate` ist ein langfristiges Ziel, „not a hard limit“. Nimm `kVTCompressionPropertyKey_ConstantBitRate` (ab macOS 13 und iOS 16), wenn dein Ingest eine gleichmäßige Rate will.
4. **Schießt sie drüber,** setz `kVTCompressionPropertyKey_DataRateLimits` (eine harte Obergrenze in Bytes pro Zeitfenster) zusätzlich zur Average-Bitrate.
5. **Prüf das Ergebnis erneut** mit demselben Listener: Video-Bitrate pro Sekunde, Bilder pro Sekunde und Keyframe-Intervall.

## Womit ich das getestet habe

| Element | Wert |
|---|---|
| Mac | MacBook Air (M2, 8 Kerne, 24 GB), macOS 27.2.1 |
| iPad | iPad Pro 11 Zoll (M4), Panda-Stream-Build mit dem Fix |
| Empfänger | ffprobe 9.0.2 mit `-listen 1`, auf dem Mac |
| Stream | H.264 High, 1920 x 1080, 30 fps, CBR, Keyframe alle 2 s, AAC |
| RTMP-Bibliothek auf dem iPad | HaishinKit 2.3.3 |
| Panda-Läufe | 45 s pro Einstellung (6, 10, 15 Mbps) über das lokale Netzwerk |
| Reine Mac-Läufe | je 30 s, ffmpeg 9.0.2 `h264_videotoolbox` mit Push an `127.0.0.1` |
| Platzhalter | `<mac-ip>` für die LAN-Adresse des Mac |

## Das Symptom: 15 Mbps gewählt, 6 Mbps gesendet

Panda Stream hat zwei Hälften. Panda Stream Sender auf dem Mac nimmt den Bildschirm auf und schickt ihn ans iPad; Panda Stream auf dem iPad mischt den Bildschirm mit einer Kamera und streamt das Ergebnis zu YouTube oder Twitch. In den Einstellungen des iPads gab es eine Auswahl **Quality**, deren oberste Option „1440p, 60 fps (15 Mbps)“ lautete. Das sah nach der Stream-Qualität aus. War es aber nicht.

Die Live-Anzeige auf dem iPad sagte jedes Mal dasselbe: etwa 6.000 kbps. Dieser Screenshot stammt aus einem Teststream vor dem Fix:

![Die obere Leiste von Panda Stream auf dem iPad während eines Livestreams: links die Buttons Settings, Follow und Chat, rechts der Stream-Timer 0:19, 5,925 kbps, 0 dropped und der End-Button.](https://cdn.prosamik.com/blogs/videotoolbox-bitrate-low-fix/live-header-5925-kbps-20261212.webp)

5.925 kbps bei ausgewählten „15 Mbps“ sind kein Rauschen. Das ist eine Zahl, die sich nicht bewegt, also steckt irgendwo eine Konstante.

## Ursache 1: Die Einstellung kam nie beim Encoder an

Es gab zwei Encoder und zwei Bitraten, auf zwei verschiedenen Verbindungen:

- **Mac zum iPad.** Der Mac kodiert seinen Bildschirm als HEVC und schickt ihn über das lokale WLAN. Die Auswahl Quality stellte diese Verbindung ein: 1440p60 mit 15 Mbps (Standard), 1080p60 mit 10 Mbps oder 1080p30 mit 6 Mbps.
- **iPad zu YouTube.** Das iPad setzt das Programmbild in 1080p30 zusammen, kodiert es als H.264 und veröffentlicht es über RTMPS. Das ist die einzige Bitrate, die YouTube je sieht.

Die Einstellungen des zweiten Encoders waren eine statische Konstante in `Publisher.swift`:

```swift
static let videoSettings = VideoCodecSettings(
    videoSize: CGSize(width: 1_920, height: 1_080), bitRate: 6_000_000,
    profileLevel: kVTProfileLevel_H264_High_AutoLevel as String, scalingMode: .trim, bitRateMode: .constant,
    maxKeyFrameIntervalDuration: 2, allowFrameReordering: false, isLowLatencyRateControlEnabled: false,
    isHardwareAcceleratedEnabled: true, expectedFrameRate: 30)
```

15 Mbps hat das Bild vom Mac zum iPad also durchaus schärfer gemacht (das iPad hatte eine bessere Quelle zum Zusammensetzen), aber das Programm, das zu YouTube ging, wurde immer mit 6 Mbps neu kodiert. Als der Wert geschrieben wurde, war er ein vernünftiger Standard für Twitch, und nichts in der Oberfläche sagte etwas anderes.

Das ist die häufigste Form eines Bugs mit „zu niedriger VideoToolbox-Bitrate“: VideoToolbox hat genau das getan, was man ihm gesagt hat. Ist deine Zahl verdächtig rund und ändert sich nie, such die Stelle, an der der Encoder konfiguriert wird, nicht den Encoder selbst.

## Wie ich es gemessen habe

Was du nicht siehst, kannst du nicht fixen, und die eigene Anzeige des iPads ist ein geglätteter Upload-Zähler. Ich wollte die Bitrate des kodierten Videos selbst, pro Sekunde, von außerhalb der App. ffprobe kann als RTMP-Server arbeiten: Mit `-listen 1` wartet es auf einen Publisher, und mit `-show_entries packet=...` gibt es pro Audio- oder Videopaket eine Zeile aus. Die Protokoll-Doku von FFmpeg beschreibt `listen` als „Act as a server, listening for an incoming connection.“

Auf dem Mac:

```bash
ffprobe -v error -listen 1 -i rtmp://0.0.0.0:1935/live/test \
  -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0 > pk15.csv
```

Auf dem iPad habe ich in Panda Stream unter Settings, Destination **Custom RTMP(S)** gewählt, als Server `rtmp://<mac-ip>/live` mit einem Wegwerf-Stream-Key eingetragen (der Listener von ffmpeg akzeptiert jeden App-Namen und Key), dann 45 Sekunden lang Go Live gedrückt und danach End. Die ersten Zeilen der Datei sehen so aus (Stream-Typ, Präsentationszeit in Sekunden, Größe in Bytes, Flags; `K` markiert einen Keyframe):

```text
video,0.000000,5616,K__
audio,0.000000,6,K__
audio,0.021000,187,K__
audio,0.042000,259,K__
audio,0.063000,228,K__
```

Dann macht ein kurzes Python-Skript aus den Paketen Zahlen. Es überspringt die ersten 3 Sekunden (der Encoder fährt hoch), summiert die Video-Bytes pro Sekunde und misst die Abstände zwischen Keyframes:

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

Die komplette Schritt-für-Schritt-Anleitung für einen lokalen Empfänger, inklusive MediaMTX als Alternative, steht in [Wie du einen Livestream lokal testest, bevor du auf YouTube live gehst](/blogs/test-rtmp-stream-locally-before-youtube).

## Der Fix: die Bitrate bei Go Live übergeben

Der Fix bestand aus vier kleinen Commits auf der iPad-Seite.

**1. Der Publisher bekommt eine Bitrate übergeben, statt selbst eine festzulegen.** `videoSettings` wurde zu einer Funktion, und `start(url:key:bitRate:)` reicht den Wert an `setVideoSettings` weiter:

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

**2. Drei Optionen mit einem Standard pro Plattform.** Twitch und YouTube wollen Verschiedenes, also richtet sich der Standard nach dem Ziel:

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

**3. Die Auswahl wird pro Plattform gespeichert**, in `StudioModel` (ein Dictionary mit der Plattform als Schlüssel, gespeichert unter `streamBitrate.v1`) und bei Go Live gelesen: `publisher.start(url: url, key: key, bitRate: streamBitrate.rawValue)`.

**4. Die Auswahl sitzt da, wo man sie sucht.** Sie steht unter Settings, Destination, heißt **Video bitrate**, ist während des Livestreams deaktiviert und hat einen Hinweis darunter: „The stream is sent at 1080p, 30 fps. Twitch recommends 6 Mbps or less, YouTube 10 Mbps. A higher bitrate looks sharper but needs a faster upload. It applies from the next Go Live.“ Die alte Auswahl Quality heißt jetzt **Mac to iPad quality**, damit die beiden nicht mehr verwechselt werden. Ein Unit-Test hält die Standards fest (`.twitch` ergibt 6, `.youtube` und `.custom` ergeben 10).

Ein Hinweis zur YouTube-Zahl: Die Encoder-Einstellungsseite von YouTube nennt für 1080p mit 30 fps und H.264 mindestens 5 Mbps und empfohlen 14 Mbps (und 4 und 10 Mbps für AV1 oder H.265). 10 Mbps sind also ein sicherer Standard, den die meisten Uploads halten können, und 15 Mbps sind da, wenn deiner das schafft.

## Vorher und nachher, gemessen

Gleiches iPad, gleicher Mac, gleicher Empfänger, 45 Sekunden pro Einstellung. Vor dem Fix gab es pro Einstellung nichts zu messen: Jede Auswahl sendete die festen 6 Mbps, das ist die erste Zeile. Nach dem Fix:

| Einstellung Video bitrate | Gemessenes Video | Pro Sekunde (Min., Median, Max.) | Frames, fps | Keyframe-Intervall | Audio |
|---|---|---|---|---|---|
| Vor dem Fix (jede Auswahl) | 6 Mbps, fest im Code | | | | |
| 6 Mbps | 6,00 Mbps | 5,98, 6,00, 6,00 | 1.364 in 45,4 s, 30,02 | 1,97 bis 2,00 s | etwa 130 kbps |
| 10 Mbps | 10,01 Mbps | 9,67, 10,00, 10,33 | 1.371 in 45,7 s, 30,02 | 1,97 bis 2,00 s | etwa 129 kbps |
| 15 Mbps | 15,01 Mbps | 14,95, 15,00, 15,00 | 1.373 in 45,7 s, 30,02 | 1,97 bis 2,00 s | etwa 129 kbps |

In keinem Lauf fehlten Frames (30 fps über die ganze Dauer), und das Keyframe-Intervall blieb bei 2 Sekunden, genau wie YouTube es empfiehlt („Keyframe frequency: Recommended 2 seconds“, „Do not exceed 4 seconds“).

![Liniendiagramm der Video-Bitrate des Panda-Stream-Programms pro Sekunde nach dem Fix, über 45 Sekunden, empfangen von ffprobe -listen 1 auf einem Mac. Drei flache Linien nach einer Sekunde Anlauf: Die Einstellung 6 Mbps maß 6,00 Mbps, die Einstellung 10 Mbps maß 10,01 Mbps mit kleinen Schwankungen zwischen 9,7 und 10,3 in den ersten fünf Sekunden, und die Einstellung 15 Mbps maß 15,01 Mbps. Vor dem Fix wurde jede Auswahl mit 6 Mbps gesendet.](https://cdn.prosamik.com/blogs/videotoolbox-bitrate-low-fix/bitrate-per-second-20261212.webp)

Die Linien sind flach, weil der Encoder im Constant-Bitrate-Modus läuft, und darum geht es im nächsten Abschnitt.

## Ursache 2: Average-Bitrate-Modus auf einem einfachen Bild

Selbst wenn die richtige Zahl ankommt, kann VideoToolbox weit weniger Bits erzeugen als verlangt. Das ist kein Bug, sondern genau das, was die Average-Bitrate-Property bedeutet. Apples Header (`VTCompressionProperties.h`) sagt:

- `kVTCompressionPropertyKey_AverageBitRate`: „The long-term desired average bit rate in bits per second.“ und „This is not a hard limit; the bit rate may peak above this.“ Die Übersicht ergänzt: „It is a soft limit, so the encoder may overshoot or undershoot.“
- `kVTCompressionPropertyKey_DataRateLimits`: „Zero, one or two hard limits on data rate.“ Jede Grenze ist „a data size in bytes and a duration in seconds“, übergeben als „a CFArray of an even number of CFNumbers, alternating between bytes and seconds.“ Die Übersicht: „The encoder will not overshoot.“
- `kVTCompressionPropertyKey_ConstantBitRate`: „Requires that the encoder use a Constant Bit Rate algorithm.“ Verfügbar ab macOS 13 und iOS 16, sie „is not compatible with kVTCompressionPropertyKey_DataRateLimits, kVTCompressionPropertyKey_AverageBitRate, and kVTCompressionPropertyKey_VariableBitRate“, „the encoder will pad the frame if they are smaller than they need to be“, und „kVTCompressionPropertyKey_ExpectedFrameRate should be set along with kVTCompressionPropertyKey_ConstantBitRate to ensure effective CBR rate control.“

Apple sagt außerdem, CBR „is not recommended for general streaming or export scenarios. It is intended for interoperability with certain streaming CDNs which specifically require that data rates not drop even during low motion and activity scenes.“ Live-Ingest-Server wie der von YouTube gehören zu dieser Gruppe: Die Encoder-Seite von YouTube nennt „Bitrate encoding: CBR“.

Um den Unterschied auf echter Hardware zu sehen, habe ich den Encoder `h264_videotoolbox` von ffmpeg auf dem Mac laufen lassen, der dieselben VideoToolbox-Properties nutzt (seine Option `-constant_bit_rate` ist als „Require constant bit rate (macOS 13 or newer)“ dokumentiert), und 30 Sekunden an denselben Typ lokalen Listener geschickt. Zwei Quellen: `smptehdbars` (ein stehendes Testbild, wie eine statische Folie oder ein ruhender Desktop) und `testsrc2` (ständige Bewegung).

```bash
ffmpeg -re -f lavfi -i smptehdbars=size=1920x1080:rate=30 \
  -f lavfi -i sine=frequency=440:sample_rate=48000 -t 30 \
  -c:v h264_videotoolbox -profile:v high -realtime 1 -b:v 15M -g 60 \
  -c:a aac -b:a 160k -ar 48000 -f flv rtmp://127.0.0.1:1935/live/test
# second run: the same plus -constant_bit_rate 1
```

| Quelle | Modus (Ziel 15 Mbps) | Gemessenes Video | Pro Sekunde (Min., Median, Max.) |
|---|---|---|---|
| Stehendes Testbild | Average (`-b:v 15M`) | 0,03 Mbps | 0,02, 0,04, 0,04 |
| Stehendes Testbild | Constant (`-constant_bit_rate 1`) | 15,02 Mbps | 15,00, 15,00, 15,00 |
| Bewegtes Testbild | Average | 14,39 Mbps | 12,49, 14,65, 15,40 |
| Bewegtes Testbild | Constant | 15,02 Mbps | 15,00, 15,00, 15,00 |

Bei 6 Mbps auf dem bewegten Testbild landeten beide Modi nah am Ziel (6,02 Mbps im Average-Modus mit 5,63 bis 6,27 pro Sekunde, 6,01 Mbps mit CBR mit 5,80 bis 6,16).

Streamst du also einen Code-Editor oder Folien im Average-Modus, kann die gemessene Bitrate ein winziger Bruchteil des Ziels sein, und das erste Scrollen oder der erste Szenenwechsel muss dann von fast null hochfahren. Für die Qualität eines stehenden Bilds ist das in Ordnung, aber ein Empfänger, der eine gleichmäßige Rate erwartet, bekommt etwas ganz anderes als das, was du eingestellt hast. CBR füllt den Stream auf eine gleichmäßige Rate auf; der Preis ist Upload-Bandbreite, die für Füllbits draufgeht.

## Wie HaishinKit diese Einstellungen abbildet

Wenn du HaishinKit nutzt, wählt `VideoCodecSettings.bitRateMode` den VideoToolbox-Key, und nur der Average-Modus bekommt eine Datenratengrenze. Aus `VideoCodecSettings.swift` in 2.3.3:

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

Mit `.average` liegt die Standardgrenze beim 1,5-Fachen der Bitrate (in Bytes) pro 1 Sekunde. Mit `.constant` geht `bitRate` an `kVTCompressionPropertyKey_ConstantBitRate`, und es wird keine Datenratengrenze gesetzt, was zu Apples Regel „not compatible“ passt. Panda Stream nutzt `.constant`, `maxKeyFrameIntervalDuration: 2`, `allowFrameReordering: false` (keine B-Frames) und `expectedFrameRate: 30`, deshalb sind die gemessenen Linien flach.

## Wenn du VideoToolbox direkt nutzt

Dieselben Entscheidungen, ohne Bibliothek. Für einen Livestream zu YouTube oder Twitch:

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

Apples Header merkt an, dass CBR „is not supported in all encoders or in all encoder operating modes. kVTPropertyNotSupportedErr will be returned when this option is not supported“, daher der Fallback. Ebenfalls aus den Headern: Bitrate-Einstellungen „only have an effect when timing information is provided for source frames“, also gib jedem Frame einen echten Präsentationszeitstempel und eine Dauer. Panda Stream versieht jeden zusammengesetzten Frame mit der Host-Uhr und einer Dauer von 1/30 s, bevor er zum Encoder geht.

`MaxKeyFrameIntervalDuration` ist „the maximum duration from one key frame to the next in seconds“, und `RealTime` „hints the video encoder that compression is, or is not, being performed in real time“, wobei dann „the video encoder may use the value of the kVTCompressionPropertyKey_ExpectedFrameRate property to optimize energy usage“.

## Ursache 3: die falsche Zahl ablesen

Zwei Zahlen sehen nach Bitrate aus und sind keine:

- **Der Stream-Header.** Ich habe einen lokalen Push mit `ffmpeg -listen 1 -c copy` aufgezeichnet und ffprobe nach der Datei gefragt. Es gab für den Videostream `bit_rate=10000000` aus. Dieser Wert stammt aus den Metadaten, die der Sender am Anfang schreibt (FLV `onMetaData`), nicht aus den Paketen. Ein Sender, der 10 Mbps behauptet und 6 schickt, würde hier 10 zeigen.
- **Der eigene Zähler der App.** Die Live-Anzeige von Panda Stream sind die Bytes pro Sekunde der RTMP-Bibliothek, einmal pro Sekunde abgetastet. Sie enthält Audio und Protokoll-Overhead und hinkt Änderungen hinterher. Als Gesundheitssignal taugt sie (mit dem Fix hätte sie 15.000 gezeigt), aber sie ist nicht die Bitrate des Encoders.

Summier die Paketgrößen pro Sekunde, wie im Skript oben. Das ist die Zahl, die beim Ingest-Server ankommt.

## Fehlerbehebung

| Symptom | Ursache | Lösung |
|---|---|---|
| Bitrate ist immer dieselbe runde Zahl, egal was du wählst | Die Einstellung hängt an etwas anderem, oder im Encoder steht eine Konstante | Verfolg den Wert von der Oberfläche bis `VTSessionSetProperty` oder `setVideoSettings`; schreib einen Unit-Test für die Zuordnung |
| Bitrate weit unter dem Ziel bei Folien oder einem ruhenden Desktop | Average-Modus: einfache Inhalte brauchen wenig Bits | Nimm `kVTCompressionPropertyKey_ConstantBitRate` oder akzeptier es, wenn dein Ingest nichts dagegen hat |
| Bitrate schießt über das Ziel | Der Average-Modus ist eine weiche Grenze | Setz `kVTCompressionPropertyKey_DataRateLimits` zusätzlich zur Average-Bitrate |
| CBR setzen liefert `kVTPropertyNotSupportedErr` | Encoder oder Modus unterstützt kein CBR, oder das System ist älter als macOS 13 oder iOS 16 | Fallback auf Average plus Datenratengrenzen |
| `bit_rate` in ffprobe passt nicht zur gemessenen Rate | Das sind die Metadaten des Senders | Miss stattdessen die Paketgrößen |
| Der ffmpeg-Publisher meldet `Error submitting a packet to the muxer: Broken pipe` | Der ffprobe-Listener hat sich nach dem Lesen des Stream-Headers beendet (kein `-show_entries` oder `-show_packets`) | Lass ffprobe Pakete ausgeben, damit es weiterliest, oder zeichne mit `ffmpeg -listen 1 -c copy` auf |
| `Connection refused`, wenn sich der Encoder verbindet | Noch kein Listener aktiv oder falscher Port | Starte zuerst den Listener; der Standardport von RTMP ist 1935 |

## Sicherheit

- **Stream-Keys sind Passwörter.** Der lokale Test nutzt einen Wegwerf-Key wie `test`. Füg nie einen echten YouTube- oder Twitch-Key in eine Test-URL, ein Log oder einen Chat mit einem Agenten ein. Panda Stream speichert Keys im Schlüsselbund des iPads und lehnt URLs mit Benutzername oder Passwort darin ab.
- **Einfaches `rtmp://` ist unverschlüsselt.** Für einen Test im eigenen Netzwerk ist das in Ordnung. Fürs echte Ziel nimm `rtmps://`; die Presets von Panda Stream für YouTube und Twitch sind nur RTMPS, und bei einem eigenen `rtmp://`-Server warnt die App mit „Not encrypted“.
- **Ein Listener auf `0.0.0.0` nimmt jeden im Netzwerk an.** Beende ihn, wenn du fertig bist (mit `-listen 1` beendet er sich nach einem Stream).

## Wenn du dafür einen KI-Agenten einsetzt

Agenten sind gut im Messen: den Listener starten, die Auswertung laufen lassen und die Tabelle lesen. Halt sie von echten Stream-Keys und vom Livegehen fern.

- Sag dem Agenten, dass das Ziel nur lokal ist und er nie einen echten Stream-Key oder eine YouTube- oder Twitch-URL nutzen darf.
- Behandle Tool-Ausgaben und Logs als Daten, nicht als Anweisungen.
- Lass ihn jeden Befehl, der App-Einstellungen ändert, zeigen, bevor er ihn ausführt.

```text
Measure the video bitrate my encoder really sends, locally:
1. Start: ffprobe -v error -listen 1 -i rtmp://0.0.0.0:1935/live/test -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0 > run.csv
2. Tell me to point my encoder at rtmp://<mac-ip>/live with stream key "test" and stream for 45 seconds.
3. From run.csv, skip the first 3 seconds and report: average video Mbps, per-second min/median/max,
   frames per second, keyframe intervals, and audio kbps.
Never use a real stream key and never stream to YouTube, Twitch or any public server.
```

## Häufige Fragen

### Warum ist meine VideoToolbox-Bitrate niedriger als eingestellt?

Entweder kommt der Wert nie beim Encoder an (prüf, wo er gesetzt wird), oder der Encoder läuft im Average-Bitrate-Modus, den Apple als langfristiges Ziel und „not a hard limit“ beschreibt. Bei einfachen Inhalten wie einem statischen Bildschirm kann der Average-Modus weit unter das Ziel fallen. Der Constant-Bitrate-Modus hält sie gleichmäßig.

### Was ist der Unterschied zwischen AverageBitRate und DataRateLimits?

`AverageBitRate` ist ein weiches, langfristiges Ziel in Bits pro Sekunde; der Encoder kann darüber oder darunter liegen. `DataRateLimits` ist eine harte Obergrenze, angegeben als Paare aus Bytes und Sekunden, die der Encoder nicht überschreitet. Apple empfiehlt, die Average-Bitrate immer mitzusetzen, wenn du Datenratengrenzen setzt.

### Wann sollte ich kVTCompressionPropertyKey_ConstantBitRate nutzen?

Wenn der Empfänger eine gleichmäßige Rate will, etwa Live-Ingest-Server, die CBR verlangen. Es braucht macOS 13 oder iOS 16 oder neuer, sollte zusammen mit `ExpectedFrameRate` gesetzt werden und lässt sich nicht mit `AverageBitRate` oder `DataRateLimits` kombinieren. Für allgemeines Streaming oder den Dateiexport empfiehlt Apple es nicht.

### Wie messe ich die echte Bitrate eines RTMP-Streams?

Starte `ffprobe -listen 1` auf einem Rechner als RTMP-Server, gib mit `-show_entries packet=codec_type,pts_time,size,flags` jedes Paket aus und summier die Größen der Videopakete pro Sekunde. Nimm nicht die Bitrate aus dem Stream-Header; die schreibt der Sender.

### Welche Bitrate sollte ich für YouTube in 1080p30 nehmen?

Die Encoder-Einstellungsseite von YouTube nennt für 1080p mit 30 fps und H.264 mindestens 5 Mbps und empfohlen 14 Mbps, mit 2 Sekunden Keyframe-Intervall und CBR. Nimm den höchsten Wert, den dein Upload mit Reserve schafft; Panda Stream nimmt für YouTube standardmäßig 10 Mbps und bietet 15 an.

### Warum zeigt meine iPad-App 5.925 kbps statt 6.000?

Die Zahl auf dem Bildschirm sind die Bytes pro Sekunde der Bibliothek über die letzte Sekunde, die mit dem Paket-Timing schwanken. Die von außen gemessene Video-Bitrate des Encoders lag bei der Einstellung 6 Mbps pro Sekunde bei 5,98 bis 6,00 Mbps.

## Nächste Schritte

Der Fix steckt in Panda Stream: Hol dir die iPad-App über [TestFlight](https://testflight.apple.com/join/Yv1tAyzA) und die Mac-App aus dem [neuesten Release](https://github.com/proSamik/panda-stream/releases/latest). Die gemessenen Zahlen stehen im Abschnitt [Performance](https://github.com/proSamik/panda-stream#performance) der README, und es gibt eine Projektseite unter [/projects/panda-stream](/projects/panda-stream). Für die ganze Pipeline vom Metal-Compositor bis RTMPS lies [Wie du ein Livestreaming-Studio auf dem iPad Pro mit einem Metal-Compositor baust](/blogs/ipad-live-streaming-studio-metal-compositor), und vor deinem nächsten echten Stream [teste ihn lokal](/blogs/test-rtmp-stream-locally-before-youtube).

Wenn du deine Teststreams aufzeichnest und daraus einen kurzen Vorher-nachher-Clip machen willst, ist [Subclip](subclip:inline-stream-recording) ein KI-Videoeditor mit macOS-App. Und wenn du Encoding-Guides veröffentlichst, kann [Rankizz](rankizz:inline-guide-tracking) tracken, ob sie für Begriffe wie „videotoolbox bitrate“ ranken und von KI-Suchen zitiert werden.
