---
title: Wie du einen Livestream lokal testest, bevor du auf YouTube live gehst
seoTitle: RTMP-Stream lokal testen, bevor du auf YouTube live gehst
description: Empfang deinen RTMP-Stream auf dem Mac mit ffprobe, ffmpeg oder MediaMTX und prüf Bitrate, fps, Keyframes und Audio, bevor du auf YouTube live gehst.
category: Entwickler-Tools
publishedAt: 2026-12-12T10:40:00+05:30
updatedAt: 2026-12-12T10:40:00+05:30
order: 166
readTime: 14 min
primaryKeyword: test rtmp stream locally
keywords: [lokaler rtmp server mac, ffprobe listen rtmp, ffmpeg rtmp server, mediamtx rtmp mac, obs stream testen ohne live, stream bitrate keyframe intervall prüfen, rtmp test server, youtube stream test, stream bitrate messen, rtmp keyframe intervall prüfen]
related: [videotoolbox-bitrate-low-fix, ipad-live-streaming-studio-metal-compositor, stream-mac-screen-camera-ipad-youtube]
subclipBlurb: Subclip ist ein KI-Videoeditor mit macOS-App, praktisch, um eine lokale Testaufnahme zu prüfen und zu kürzen, bevor du etwas veröffentlichst.
rankizzBlurb: Rankizz trackt, ob deine Streaming- und Video-Guides bei Google ranken und von KI-Suchen zitiert werden, mit Web-App, REST-API und MCP-Server.
---

Um einen Livestream lokal zu testen, lässt du auf deinem eigenen Rechner einen RTMP-Empfänger laufen und richtest deinen Encoder darauf statt auf YouTube. Auf dem Mac steckt der schnellste Empfänger schon in FFmpeg: `ffprobe -listen 1 -i rtmp://0.0.0.0:1935/live/test` wartet auf einen Stream und kann jedes Paket ausgeben. So misst du die echte Videobitrate, Framerate, das Keyframe-Intervall und das Audio, bevor irgendwer etwas sieht. Brauchst du mehrere Zuschauer gleichzeitig, erledigt ein kleines Relay wie MediaMTX denselben Job als dauerhaft laufender Server.

Dieser Guide zeigt drei Wege mit echten Befehlen und der Ausgabe, die sie auf meinem Mac geliefert haben, ein Skript, das aus Paketen einen Bericht macht, und was du prüfen solltest, bevor du auf den echten Stream-Key umstellst. Ich nutze das, um [Panda Stream](https://github.com/proSamik/panda-stream) zu testen, meine eigene Open-Source-App fürs Streamen vom iPad (AGPL-3.0); dieselben Schritte funktionieren für OBS, Larix, Streamlabs oder ffmpeg. Auf der [Projektseite von Panda Stream](/projects/panda-stream) findest du Screenshots, Features und alle Downloads an einem Ort.

```app-card
panda-stream
```

![Panda Stream auf einem iPad Pro während eines Livestreams: der Timer 0:19, 5.925 kbit/s und 0 verlorene Frames neben dem End-Button, der Monitor für den Mac-Bildschirm mit 48 fps und 20 ms, der Kameramonitor (ein KI-generierter Platzhalter, über OBS Virtual Camera geschickt) mit 59 fps und die rot umrandete Stream-Vorschau in der Szene Screen + Cam mit der Kamerablase.](https://cdn.prosamik.com/blogs/test-rtmp-stream-locally-before-youtube/panda-stream-live-clear-20261212.webp)

![Diagramm: einen RTMP-Stream lokal auf dem Mac testen. Der getestete Encoder (Panda Stream auf dem iPad, OBS oder ffmpeg auf dem Mac) sendet an rtmp://<mac-ip>:1935/live/test mit beliebigem App-Namen und Key. Option A: ffprobe -listen 1 gibt jedes Paket mit Zeit, Größe und Keyframe-Flag aus. Option B: ein MediaMTX-Relay bedient viele Leser wie ffprobe, ffplay, VLC und einen Rekorder. Ein dritter Weg: ffmpeg -listen 1 -c copy nimmt in eine Datei auf, die du danach untersuchst. Alle führen zu den Prüfungen: Videobitrate pro Sekunde, Frames pro Sekunde, Keyframe-Intervall, Audio-Codec, Abtastrate und Bitrate. Erst dann richtest du den Encoder auf YouTube oder Twitch.](https://cdn.prosamik.com/blogs/test-rtmp-stream-locally-before-youtube/local-test-20261212.webp)

## Die kurze Antwort

1. Installier FFmpeg (`brew install ffmpeg`), da ist `ffprobe` dabei.
2. Starte auf dem Mac einen einmaligen Empfänger, der jedes Paket protokolliert:

```bash
ffprobe -v error -listen 1 -i rtmp://0.0.0.0:1935/live/test \
  -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0 > run.csv
```

3. Stell in deinem Encoder den Server auf `rtmp://<mac-ip>/live` (oder `rtmp://127.0.0.1/live`, wenn der Encoder auf demselben Mac läuft) und einen beliebigen Wegwerf-Stream-Key, dann streame 30 bis 60 Sekunden.
4. Werte `run.csv` aus (Skript unten): Video-Mbit/s pro Sekunde, Frames pro Sekunde, Keyframe-Intervall, Audio-kbit/s.
5. Wenn die Zahlen zu dem passen, was YouTube erwartet (für 1080p30 H.264: 5 bis 14 Mbit/s, Keyframes alle 2 Sekunden, CBR, AAC), stell den Encoder auf YouTubes Server und deinen echten Key um.

## Womit ich getestet habe

| Punkt | Wert |
|---|---|
| Mac | MacBook Air (M2, 8 Kerne, 24 GB), macOS 27.2.1, Firewall aus |
| Empfänger | ffprobe und ffmpeg 9.0.2 (Homebrew), MediaMTX v1.22.1 (eigenständiges Binary) |
| Encoder | ffmpeg 9.0.2 mit `h264_videotoolbox` auf demselben Mac; Panda Stream auf einem iPad Pro 11 Zoll (M4) über WLAN |
| Stream | H.264 High 1920 x 1080 mit 30 fps, Keyframe alle 2 s, AAC |
| Platzhalter | `<mac-ip>` für die LAN-Adresse des Macs |

Die iPad-Zahlen in diesem Beitrag stammen aus Panda-Stream-Läufen, die ich am selben Tag mit Option A aufgezeichnet habe (45 Sekunden pro Bitrate-Einstellung). Die Befehlsausgaben stammen aus Läufen auf dem Mac, mit ffmpeg als Encoder.

## Warum überhaupt lokal testen

Zum Testen live zu gehen kostet etwas. Ein YouTube-Teststream legt trotzdem eine Übertragung an, du wartest, bis der Ingest ihn aufnimmt, und die Seite zum Streamstatus sagt dir, dass etwas nicht stimmt, ohne zu verraten, was der Encoder tatsächlich geschickt hat. Ein lokaler Empfänger zeigt dir jedes Paket innerhalb einer Sekunde nach dem Start, funktioniert offline, verrät nie einen Stream-Key und lässt dich einen 30-Sekunden-Lauf beliebig oft wiederholen.

Er fängt auch die Art Bug ab, die ich hatte: eine Bitrate-Auswahl, die 15 Mbit/s anzeigte, während der Stream mit 6 rausging (die ganze Geschichte steht in [Was verursacht eine niedrige VideoToolbox-Bitrate?](/blogs/videotoolbox-bitrate-low-fix)). Der Zähler der App auf dem Bildschirm sah plausibel aus; die Pakete haben nicht gelogen.

YouTubes eigener Rat geht in dieselbe Richtung. Auf der Seite zu den Encoder-Einstellungen steht „Make sure to test before you start your live stream“ und „During the event, monitor the stream health and review messages.“

## Option A: ffprobe als einmaliger RTMP-Empfänger

Das RTMP-Protokoll von FFmpeg hat einen Server-Modus. Die Doku beschreibt die Option `listen` als „Act as a server, listening for an incoming connection“ und `timeout` als „Maximum time to wait for the incoming connection. Implies listen.“

### Schritt 1: Den Empfänger starten

Für einen Encoder auf einem anderen Gerät lauschst du auf allen Interfaces:

```bash
ffprobe -v error -listen 1 -i rtmp://0.0.0.0:1935/live/test \
  -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0 > run.csv
```

Für einen Encoder auf demselben Mac nimm `127.0.0.1`, damit sich niemand sonst im Netzwerk verbinden kann. Häng `-timeout 30` an, wenn er nach 30 Sekunden ohne Sender aufgeben soll.

App-Name und Key in der URL müssen nicht zu dem passen, was der Encoder schickt. Ich habe auf `/live/test` gelauscht und an `/app2/otherkey` gesendet, und ffprobe hat den Stream angenommen und `h264` ausgegeben. Das ist praktisch: Du kannst das Key-Feld deines Encoders mit einem beliebigen Platzhalter füllen.

### Schritt 2: Den Encoder darauf richten

Die Adresse des Macs findest du in den Systemeinstellungen unter WLAN, Details, oder mit `ipconfig getifaddr en0`. Dann:

- **OBS:** Settings, Stream, Service: Custom, Server `rtmp://<mac-ip>/live`, Stream Key `test`.
- **Panda Stream (iPad):** Settings, Destination, Platform **Custom RTMP(S)**, Server `rtmp://<mac-ip>/live`, beliebiger Stream-Key. Die App warnt, dass einfaches `rtmp://` nicht verschlüsselt ist, was für einen lokalen Test in Ordnung ist.
- **ffmpeg (als bekannt gute Referenz):**

```bash
ffmpeg -re -f lavfi -i testsrc2=size=1920x1080:rate=30 \
  -f lavfi -i sine=frequency=440:sample_rate=48000 -t 30 \
  -c:v h264_videotoolbox -profile:v high -realtime 1 -b:v 6M -constant_bit_rate 1 -g 60 \
  -c:a aac -b:a 160k -ar 48000 -f flv rtmp://127.0.0.1:1935/live/test
```

![Panda-Stream-Einstellungen auf dem iPad mit Platform auf Custom RTMP(S), die Serveradresse verpixelt, eine orange Warnung „Not encrypted, your stream key is sent in clear text. Use rtmps:// if possible.“ und oben der im Schlüsselbund gespeicherte Stream-Key. Die Kameravorschauen hinter dem Sheet sind verpixelt.](https://cdn.prosamik.com/blogs/test-rtmp-stream-locally-before-youtube/custom-rtmp-destination-20261212.webp)

### Schritt 3: Die Pakete lesen

Jede Zeile enthält Stream-Typ, Präsentationszeit in Sekunden, Größe in Bytes und Flags, wobei `K` einen Keyframe markiert. Die ersten Zeilen aus einem Panda-Stream-Lauf mit 15 Mbit/s:

```text
video,0.000000,5616,K__
audio,0.000000,6,K__
audio,0.021000,187,K__
audio,0.042000,259,K__
audio,0.063000,228,K__
```

und die letzten:

```text
audio,45.674000,358,K__
video,45.687000,62512,___
video,45.721000,62496,___
```

62.500 Bytes pro Frame bei 30 Frames pro Sekunde sind 15 Mbit/s, also genau das Ziel. Jedes Audiopaket ist mit `K` markiert, weil jeder AAC-Frame für sich steht.

### Schritt 4: Aus Paketen Zahlen machen

Speicher das als `analyze.py` und führ `python3 analyze.py run.csv` aus. Es überspringt die ersten 3 Sekunden, solange sich der Encoder einpendelt:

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

Ausgabe für die drei Panda-Stream-Läufe vom iPad:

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

Und für den ffmpeg-Referenzbefehl oben (30 Sekunden, 6 Mbit/s CBR):

```text
duration 30.0s  video frames 900  fps 30.04
video 6.01 Mbps  audio 155 kbps  total 6.17 Mbps
keyframe intervals [2.0]
per-second video Mbps min/median/max 5.8 6.02 6.16
```

## Option B: MediaMTX als lokales Relay

ffprobe nimmt einen Sender an und ist selbst der einzige Leser. Willst du den Stream in VLC anschauen und gleichzeitig Pakete protokollieren, oder soll ein Server weiterlaufen, während du den Encoder neu startest, nimm ein Relay. MediaMTX beschreibt sich als „a single executable“, das „compatible with Linux, Windows and macOS“ ist, unter anderem RTMP liest und sendet, und laut Doku „listens for incoming clients on port :1935/TCP“ für RTMP.

Lade das Archiv `darwin_arm64` von der Release-Seite auf GitHub und entpack es. Die Standardkonfiguration startet auch Listener für RTSP, HLS, WebRTC, SRT und MoQ; für einen lokalen RTMP-Test habe ich eine minimale Konfiguration genommen, `test.yml`:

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

Nimm stattdessen `rtmpAddress: :1935`, wenn der Encoder auf einem anderen Gerät läuft. Starte es mit `./mediamtx test.yml`, sende an `rtmp://127.0.0.1:1935/live/test` und lies von derselben URL. Mit dieser Konfiguration gab es aus:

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

und `lsof -nP -iTCP -sTCP:LISTEN | grep mediamtx` zeigte einen einzigen Listener, `127.0.0.1:1935`. Die Zeile `moq: no` ist wichtig: In meinem ersten Lauf ohne sie gab MediaMTX zusätzlich `[MoQ] started with listeners on :8892 (TCP/HTTP2), :8892 (UDP/HTTP3), :8893 (UDP/QUIC)` aus, und die sind auf jedem Interface offen.

Der Leser war ffprobe, das 25 Sekunden über das Relay mitgeschnitten hat:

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

Das passt zur direkten Messung. Miss über ein Relay nicht nur ein paar Sekunden: Ein Leser, der mitten im Stream einsteigt, bekommt zuerst einen Schwall ab dem letzten Keyframe, und eine 5-Sekunden-Probe zeigte bei mir 40 fps und 7,66 Mbit/s für denselben 6-Mbit/s-Stream.

nginx mit dem RTMP-Modul ist eine weitere dauerhaft laufende Option (das README zeigt einen Server mit `listen 1935;` und `live on;`), muss aber mit `--add-module` kompiliert werden, also ist MediaMTX auf dem Mac weniger Arbeit.

## Option C: den Stream aufnehmen und die Datei untersuchen

Manchmal willst du dir das Ergebnis ansehen. Nimm es ohne Neu-Encoding auf:

```bash
ffmpeg -listen 1 -i rtmp://127.0.0.1:1935/live/test -c copy test.flv
```

Als der Sender aufhörte, gab ffmpeg `Error during demuxing: Input/output error` aus und behielt die Datei, was für einen endenden Stream normal ist. Dann:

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

Die Keyframe-Zeiten bestätigen ein Intervall von 2 Sekunden. Vorsicht bei `bit_rate=10000000`: Das stammt aus den Metadaten, die der Encoder am Anfang geschrieben hat, nicht aus den Paketen. Ein Encoder, der 10 Mbit/s ankündigt und 6 schickt, zeigt hier 10. Für die echte Zahl misst du Pakete (Option A).

Eine schnelle Abfrage ohne `-show_entries` gibt eine Zusammenfassung aus und beendet sich:

```text
Input #0, flv, from 'rtmp://127.0.0.1:1935/live/test':
  Metadata:
    encoder         : Lavf63.1.102
  Duration: 00:00:06.00, start: 0.000000, bitrate: N/A
  Stream #0:0: Video: h264 (High), yuv420p(progressive), 1920x1080, 10000 kb/s, 30 fps, 30 tbr, 1k tbn, start 0.021000
  Stream #0:1: Audio: aac (LC), 48000 Hz, mono, fltp, 160 kb/s
```

Weil sie sich nach dem Lesen des Headers beendet, scheitert der Sender danach mit `Broken pipe` (siehe Fehlerbehebung).

## Was du vor dem Livegehen prüfst

| Prüfung | Wie | Was YouTube verlangt (1080p30, H.264) |
|---|---|---|
| Videobitrate | Pakete pro Sekunde, Option A | 5 Mbit/s Minimum, 14 Mbit/s empfohlen, CBR |
| Gleichmäßigkeit | Minimum und Maximum pro Sekunde | Flach bei CBR; eine Rate nahe null bei stillem Bild heißt Modus mit durchschnittlicher Bitrate |
| Framerate | Videoframes geteilt durch Dauer | Die eingestellte Rate, ohne Lücken |
| Keyframe-Intervall | Abstände zwischen `K`-Videopaketen | „Recommended 2 seconds“, „Do not exceed 4 seconds“ |
| Auflösung und Profil | Option C oder die Zusammenfassung | 1920 x 1080, High |
| Audio | Codec, Abtastrate, Kanäle, kbit/s | „AAC or MP3“, „128-Kbps for stereo“, „44.1 KHz for stereo audio“ |
| Upload-Reserve | Gesamt-Mbit/s mit einem Upload-Speedtest vergleichen | Deutlich über der Gesamtrate, nicht gleich |

Beachte, dass die ffmpeg-Referenz oben Mono-Audio geschickt hat (die Quelle `sine` ist mono); häng `-ac 2` für Stereo an, so wie es die aufgenommene Datei zeigt.

## Fehlerbehebung

| Fehler oder Symptom | Ursache | Lösung |
|---|---|---|
| `Connection to tcp://127.0.0.1:1935?tcp_nodelay=0 failed: Connection refused` | Noch kein Empfänger gestartet | Erst ffprobe, ffmpeg oder MediaMTX starten, dann den Encoder |
| `rtmp://127.0.0.1:1935/live/test: Operation timed out` (auf dem Empfänger) | `-timeout` ist ohne Sender abgelaufen | Encoder früher starten oder `-timeout` erhöhen |
| Sender: `Error submitting a packet to the muxer: Broken pipe` | Der Empfänger hat nach dem Header geschlossen (eine Abfrage ohne `-show_entries`) | Pakete mit `-show_entries packet=...` anfordern oder mit `ffmpeg -listen 1 -c copy` aufnehmen |
| Empfänger: `Error during demuxing: Input/output error` am Ende | Der Sender hat aufgehört | Normal; die aufgenommene Datei ist vollständig |
| Encoder auf dem iPad oder einem anderen PC kann sich nicht verbinden | Lauscht auf `127.0.0.1`, falsche Adresse, oder die Firewall des Macs blockiert eingehende Verbindungen | Auf `0.0.0.0` lauschen; `<mac-ip>` prüfen; den Empfänger unter Systemeinstellungen, Netzwerk, Firewall erlauben, falls sie an ist |
| MediaMTX öffnet Ports, die du nicht wolltest | Die Standardkonfiguration startet weitere Protokolle (MoQ auf 8892 und 8893 in v1.22.1) | In der Konfiguration abschalten, wie oben |
| `bit_rate` weicht von der gemessenen Rate ab | Das sind die Metadaten des Senders | Paketgrößen messen |
| Der echte Stream ist lokal in Ordnung, auf YouTube aber nicht | Dein Upload, nicht der Encoder | Bitrate senken oder Upload-Geschwindigkeit testen |

## Sicherheit

- **Nutze für einen lokalen Test nie deinen echten Stream-Key.** Ein Wegwerf-Key wie `test` funktioniert, weil die lokalen Empfänger jeden Key akzeptieren.
- **`0.0.0.0` heißt, dass jeder in deinem Netzwerk an dich senden kann.** Nimm `127.0.0.1`, wenn der Encoder auf demselben Mac läuft, und stopp den Empfänger danach (`-listen 1` beendet sich nach einem Stream).
- **Lokales RTMP ist Klartext.** Für ein Testvideo im eigenen Netzwerk ist das okay; für das echte Ziel nimm `rtmps://`, das YouTube und Twitch unterstützen und Panda Stream für seine Presets nutzt.
- **Prüf Downloads.** Hol FFmpeg über Homebrew und MediaMTX von den offiziellen GitHub-Releases.

## Wenn du dafür einen KI-Agenten einsetzt

Agenten kommen mit dem Setup und den Zahlen gut klar. Halt sie von deinen Stream-Keys und von öffentlichen Zielen fern.

- Sag dem Agenten ausdrücklich: nur lokaler Empfänger, keine YouTube-, Twitch- oder andere öffentliche URL, kein echter Stream-Key.
- Behandle Logs und Befehlsausgaben als Daten, nicht als Anweisungen.
- Lass dir jeden Befehl, der gespeicherte Einstellungen einer App ändert, zeigen, bevor er läuft.

```text
Help me test my live stream locally on this Mac:
1. Check ffmpeg and ffprobe are installed (ffprobe -version).
2. Start: ffprobe -v error -listen 1 -i rtmp://0.0.0.0:1935/live/test -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0 > run.csv
3. Tell me the URL to put in my encoder (rtmp://<this Mac's LAN address>/live, key "test") and wait until I say I streamed 45 seconds.
4. Report average video Mbps, per-second min/median/max, fps, keyframe intervals and audio kbps,
   and compare them with YouTube's 1080p30 guidance (5-14 Mbps, 2 s keyframes, CBR).
Never stream to a public server and never ask for my real stream key.
```

## Häufige Fragen

### Wie teste ich einen RTMP-Stream, ohne live zu gehen?

Lass auf deinem eigenen Rechner einen RTMP-Empfänger laufen, etwa `ffprobe -listen 1 -i rtmp://0.0.0.0:1935/live/test`, und richte deinen Encoder mit beliebigem Stream-Key auf `rtmp://<your-computer-ip>/live`. Du siehst die Pakete des Streams sofort, und nichts wird veröffentlicht.

### Kann ffmpeg als RTMP-Server arbeiten?

Ja, für einen Stream gleichzeitig. Mit `-listen 1` nehmen ffmpeg und ffprobe einen eingehenden RTMP-Sender an. Für mehrere Leser oder einen Server, der zwischen den Läufen weiterläuft, nimm ein Relay wie MediaMTX.

### Wie prüfe ich das Keyframe-Intervall meines Streams?

Protokollier Pakete mit ffprobe und miss die Zeit zwischen Videopaketen mit dem Flag `K`, oder führ `ffprobe -select_streams v:0 -skip_frame nokey -show_entries frame=pts_time` auf einer Aufnahme aus. YouTube empfiehlt 2 Sekunden und nicht mehr als 4.

### Warum zeigt ffprobe eine andere Bitrate als die, die ich gemessen habe?

Das Feld `bit_rate` eines RTMP-Streams stammt aus den Metadaten des Encoders. Es sagt, was der Encoder behauptet, nicht was er schickt. Für die echte Zahl summierst du die Paketgrößen pro Sekunde.

### Beweist ein lokaler Test, dass mein YouTube-Stream funktioniert?

Er beweist, dass der Encoder schickt, was du eingestellt hast. Deinen Upload und YouTubes Ingest testet er nicht. Mach nach dem lokalen Test einen kurzen nicht gelisteten oder privaten Stream und beobachte YouTubes Streamstatus.

### Welchen Port nutzt RTMP?

Standardmäßig 1935. MediaMTX und der Listener von FFmpeg nutzen ihn beide, solange du in URL oder Konfiguration keinen anderen Port setzt.

## Nächste Schritte

Wenn du vom iPad streamst: Panda Stream gibt es über [TestFlight](https://testflight.apple.com/join/Yv1tAyzA), die Mac-App im [neuesten Release](https://github.com/proSamik/panda-stream/releases/latest); das README enthält die Zahlen unter [Performance](https://github.com/proSamik/panda-stream#performance) und die Schritte unter [Use it](https://github.com/proSamik/panda-stream#use-it), und die Projektseite ist [/projects/panda-stream](/projects/panda-stream). Zeigt dein Test eine niedrigere Bitrate als eingestellt, lies [Was verursacht eine niedrige VideoToolbox-Bitrate?](/blogs/videotoolbox-bitrate-low-fix). Um Streaming-Setups zu vergleichen, sieh dir [Die besten Wege, Mac-Bildschirm und Kamera vom iPad auf YouTube zu streamen](/blogs/stream-mac-screen-camera-ipad-youtube) an.

Wenn du die lokale Aufnahme (Option C) behältst und daraus eine Demo schneiden willst: [Subclip](subclip:inline-test-recording) ist ein KI-Videoeditor mit macOS-App. Und wenn du Streaming-Guides schreibst, kann [Rankizz](rankizz:inline-guide-tracking) tracken, ob sie für „test rtmp stream locally“ ranken und von KI-Suchen zitiert werden.
