---
title: Die besten Wege, ein Android-Handy als Webcam am Mac zu nutzen
seoTitle: Android-Handy als Webcam am Mac nutzen: die besten Wege
description: Mirror Howl, Camo, Iriun, DroidCam und scrcpy im Vergleich, um ein Android-Handy als Mac-Webcam zu nutzen: Mac-Support, WLAN oder USB, Auflösung, Kosten.
category: Fernzugriff
publishedAt: 2026-12-12T10:41:00+05:30
updatedAt: 2026-12-12T10:41:00+05:30
order: 155
readTime: 13 min
primaryKeyword: android phone as webcam mac
keywords: [android phone as webcam mac, android handy als webcam mac, android webcam für macbook, camo android mac, iriun webcam mac, droidcam mac, scrcpy kamera mac, android kamera zoom mac, kabellose webcam android mac, mirror howl camera]
related: [best-ways-mirror-control-android-phone-from-mac, enable-camera-iphone-mirroring-alternative, best-ways-transfer-files-android-to-mac-wireless, fix-android-restricted-setting-accessibility-sideloaded-app]
subclipBlurb: Subclip ist ein KI-Videoeditor mit macOS-App, die MCP-Server anbinden kann, sodass du einen Call oder eine Demo, aufgenommen mit der Android-Webcam, zu einem fertigen Clip schneidest.
rankizzBlurb: Rankizz trackt, ob deine Guides zu Webcam und Mac-Setup in Google ranken und von KI-Suchen zitiert werden, mit Web-App, REST-API und MCP-Server.
---

macOS hat keinen eingebauten Weg, ein Android-Handy als Webcam zu nutzen. Die Integrierte Kamera (Continuity Camera) funktioniert nur mit einem iPhone. Um ein Android-Handy in FaceTime, Zoom, Google Meet oder OBS zu nutzen, installierst du eine App auf dem Handy und ein Gegenstück auf dem Mac, das das Video des Handys in eine Kamera verwandelt, die der Mac auswählen kann.

Die Optionen, die heute einen Mac unterstützen, sind **Camo**, **Iriun**, **DroidCam** (am Mac über das OBS-Plugin), **scrcpy** (Kamera in einem Fenster, keine Webcam) und **Mirror Howl** ([GitHub](https://github.com/proSamik/mirror-howl), [Projektseite](/projects/mirror-howl)). Dieser Guide vergleicht sie nach dem, was am Mac zählt: ob du eine echte Systemkamera bekommst, WLAN oder USB, Auflösung, Extras und Kosten. Mirror Howl ist meine eigene Open-Source-App (AGPL-3.0); die Angaben zu den anderen Tools stammen von deren offiziellen Websites, und die Werte für Mirror Howl habe ich für diesen Beitrag auf einem echten Handy gemessen.

![Diagramm: Wie eine Android-Kamera zur Mac-Webcam wird. Auf einem Android-Handy läuft eine Kamera-App (Mirror Howl, DroidCam, Camo oder Iriun), die das Video über WLAN (bei manchen auch USB) an eine Mac-App schickt, die es dekodiert und an eine virtuelle Kamera (eine Kameraerweiterung oder eine OBS-Quelle) weitergibt, die FaceTime, Zoom, Google Meet und OBS auswählen können. Darunter die Mirror-Howl-Werte, gemessen auf einem realme narzo N53: 720p H.264 mit 30 Bildern pro Sekunde mit Front- oder Rückkamera, Kamera an 405 bis 528 Millisekunden nach start_camera und aus 10 Sekunden, nachdem die letzte App aufhört.](https://cdn.prosamik.com/blogs/best-ways-android-phone-as-webcam-mac/android-webcam-path-20261212.webp)

## Die kurze Antwort

- **Am ausgereiftesten, breite App-Unterstützung:** **Camo**. Camo Camera läuft ab Android 9, Camo Studio ab macOS 12.3, über USB oder kabellos. Es gibt eine kostenlose Version und ein Pro-Upgrade.
- **Einfach und kostenlos zum Einstieg:** **Iriun Webcam**. Eine Mac-App ab macOS 12.3 und eine Handy-App aus Google Play.
- **Du streamst mit OBS:** **DroidCam**. Die Website nennt Clients für Windows und Linux; am Mac nutzt du das DroidCam-OBS-Plugin, die Kamera lebt also in OBS statt in jeder App.
- **Du willst das Handy auch spiegeln und steuern, oder du willst Open Source:** **Mirror Howl**. Die Kamera des Handys erscheint im Mac-Fenster neben seinem Bildschirm, und „Mirror Howl Camera“ taucht in jeder Mac-App auf. Du kannst das Handy selbst steuern oder über KI-Agenten (ein eingebauter MCP-Server), ohne Entwicklermodus oder USB-Debugging. Kostenlos, ohne Account, nur im lokalen Netzwerk.
- **Du willst die Kamera nur sehen, nicht als Webcam nutzen:** `scrcpy --video-source=camera` (ab Android 12) öffnet sie in einem Fenster.

## Womit ich getestet habe

| Punkt | Wert |
|---|---|
| Mac | MacBook Air, macOS 27.2.1 |
| Android | realme narzo N53 (RMX3761), Android 15, Front- und Rückkamera |
| WLAN | das Handy im 2,4-GHz-Netz mit Wi-Fi 4 (802.11n), 150 Mbit/s Linkrate |
| Mirror Howl | Mac 0.4.0 (Build 9) mit aktiver Kameraerweiterung, Android 0.4.0 (versionCode 4) |
| Live gemessen | Startzeit und Fähigkeiten der Kamera über den MCP-Server von Mirror Howl |
| Nicht gemacht | für diesen Beitrag wurde kein Kamerabild angesehen oder gespeichert; die Kamera zeigte in den Raum |
| Platzhalter | `<team-id>` |

Camo, Iriun und DroidCam habe ich für diesen Beitrag nicht installiert; ihre Zeilen stammen von ihren eigenen Websites.

## Vergleichstabelle

| | Mirror Howl | Camo | Iriun | DroidCam | scrcpy |
|---|---|---|---|---|---|
| Mac-Voraussetzung | macOS 26 oder neuer | macOS 12.3+ | macOS 12.3+ | OBS mit dem DroidCam-OBS-Plugin | macOS (jede Version, für die es gebaut wird) |
| Android-Voraussetzung | Android 10+ | Android 9.0+ | Auf der Website nicht angegeben | Auf der Startseite nicht angegeben | Android 12+ für die Kamera |
| Erscheint als Kamera in jeder Mac-App | Ja, „Mirror Howl Camera“ | Ja, über Camo Studio | Ja, App „Webcam for Mac“ | Am Mac nur in OBS | Nein, nur ein Fenster |
| Verbindung | Dein WLAN | USB oder kabellos | Kabellos | WLAN oder USB | USB oder WLAN über adb |
| Auflösung | 720p vom Handy, Webcam-Ausgabe 720p oder 1080p | Auf der Seite nicht angegeben | Auf der Seite nicht angegeben | „Up to 1080p video as a webcam and up to 4K video with OBS integration“ | Was die Kamera bietet |
| Handy auch spiegeln und steuern | Ja | Nein | Nein | Nein | Ja (Bildschirmmodus) |
| Kostenlos | Ja, alles | Kostenlose Version, Pro-Upgrade | Kostenloser Download | „Free unlimited usage at standard definition“ | Ja |
| Open Source | Ja, AGPL-3.0 | Nein | Nein | Nein | Ja, Apache 2.0 |

„Nicht angegeben“ heißt, die Seite, die ich geprüft habe, sagt nichts dazu. Bezahlstufen und ihre Preise ändern sich, also prüf jede Website, bevor du kaufst.

## Option 1: Camo

Camo (von Reincubate, heute unter camo.com) ist die vollständigste der kommerziellen Apps. Im FAQ steht „Camo Camera runs on iOS 15.6+ and Android 9.0+“ und „Camo Studio runs on macOS 12.3+ and Windows 10+“, und die Website sagt, du sollst dein iOS- oder Android-Gerät einstecken oder kabellos verbinden („plug in or go wireless“). Ein Banner meldet, dass Camo Studio für Android „now in open beta, free on Google Play“ ist. Es gibt eine kostenlose Version und eine Option **Upgrade to Pro**; welche Funktionen nur in Pro sind, steht nicht auf der Seite.

**Gut für:** Videocalls, bei denen du ein sauberes Bild und einfaches Setup willst. **Achtung:** ein Account und ein Pro-Upgrade für manche Funktionen; prüf die aktuelle Aufteilung auf der Website.

## Option 2: Iriun Webcam

Iriun Webcam ist eine Mac-App („MacOS 12.3 or later required“) plus eine Handy-App aus Google Play und beschreibt das Handy als „a wireless webcam“. Die Startseite nennt weder Android-Versionen noch Auflösungsgrenzen noch, was eine Bezahlversion bringt.

**Gut für:** einen schnellen kostenlosen Start am Mac. **Achtung:** Grenzen, die die Website nicht ausbuchstabiert; teste es in deiner eigenen Call-App, bevor du dich darauf verlässt.

## Option 3: DroidCam (am Mac über OBS)

Die Startseite von DroidCam nennt einen Windows- und einen Linux-Client, sagt, es „works over local WiFi & USB“, bietet „free unlimited usage at standard definition“ und „up to 1080p video as a webcam and up to 4K video with OBS integration“. Am Mac führt der Weg über das DroidCam-OBS-Plugin: Du bekommst das Handy als Quelle in OBS und nutzt dann die virtuelle Kamera von OBS, wenn du es in Zoom oder Meet brauchst.

**Gut für:** Streamer, die ohnehin in OBS leben. **Achtung:** Am Mac ist das ein OBS-Workflow, keine Kamera, die von selbst in jeder App auftaucht.

## Option 4: scrcpy (Kamera in einem Fenster)

Der Kameramodus von scrcpy braucht Android 12 oder neuer: `scrcpy --video-source=camera`, und er schaltet den Ton standardmäßig auf das Mikrofon um. Die Doku beschreibt die Nutzung als Webcam „combined with the V4L2 feature on Linux“, am Mac bekommst du also ein Fenster, keine Systemkamera. Wenn du nur sehen willst, was die Handykamera sieht (ein Dokument, ein Whiteboard, ein Gerät auf dem Tisch), reicht das, und es ist kostenlos. Es braucht USB-Debugging, wie alles bei scrcpy.

## Option 5: Mirror Howl (meine Open-Source-App)

```app-card
mirror-howl
```

[Mirror Howl](https://github.com/proSamik/mirror-howl) spiegelt und steuert ein Android-Handy (oder iPhone oder iPad) vom Mac aus und streamt die Gerätekamera als eigenen Kanal. Die Mac-App enthält eine Core-Media-IO-Kameraerweiterung, **Mirror Howl Camera**, die jede Mac-App als normale Kamera sieht. Kamera und Bildschirm sind getrennte Streams, du kannst also den Bildschirm des Handys teilen und es trotzdem als Webcam nutzen, und im gespiegelten Bildschirm selbst klicken oder tippen oder einen KI-Agenten über den MCP-Server steuern lassen (tippen, schreiben, den Text auf dem Bildschirm lesen). Außerdem schickt es Dateien in beide Richtungen zwischen Handy und Mac, dazu Links und Text ([File sharing](https://github.com/proSamik/mirror-howl#file-sharing)). Die Projektseite findest du unter [/projects/mirror-howl](/projects/mirror-howl).

![Die Geräteliste von Mirror Howl auf einem Mac: ein gekoppeltes iPhone, das seinen Bildschirm teilt, ein verbundenes iPad und zwei Android-Handys realme narzo N53, eines nicht verbunden und eines, das seinen Bildschirm teilt und anzeigt, jeweils mit Webcam-Schalter, Start bzw. Stop Sharing und Open, oben Pair New Device und das Zahnrad für die Einstellungen.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-device-list.webp)

Bevor es losgeht: So sieht eine Handykamera auf dem Schreibtisch aus. Das Foto habe ich mit der eigenen Kamera-App des realme gemacht, gerichtet auf das MacBook, an das es streamen sollte:

![Die eigene Kamera-App des realme narzo N53 im Fotomodus, gerichtet auf ein MacBook Air: der Mac-Schreibtisch mit einem Datums-Widget, das Samstag, 12. Dezember zeigt, und dem Dock, darunter Tastatur und Trackpad, oben das HDR-Symbol und unten die Modi Night, Video, Photo, Portrait und 50M.](https://cdn.prosamik.com/blogs/best-ways-android-phone-as-webcam-mac/realme-camera-app-pointed-at-mac-20261212.webp)

### Schritt 1: Installieren und koppeln

Installier `Mirror-Howl-0.4.0.dmg` auf dem Mac (lass die App im Ordner **Programme**: macOS installiert Kameraerweiterungen nur von dort) und `Mirror-Howl-0.4.0.apk` auf dem Handy, beides aus dem [neuesten Release](https://github.com/proSamik/mirror-howl/releases/latest). Koppel die Geräte per QR-Code. Das komplette Setup steht in [Die besten Wege, ein Android-Handy vom Mac aus zu spiegeln und zu steuern](/blogs/best-ways-mirror-control-android-phone-from-mac) und im Abschnitt [Install](https://github.com/proSamik/mirror-howl#install) des README.

### Schritt 2: Die Kameraerweiterung einmal installieren

In Mirror Howl auf dem Mac: **Settings, Mac Camera, Install Camera Extension**, dann bestätigst du sie in **Systemeinstellungen, Allgemein, Anmeldeobjekte & Erweiterungen**, unter „Camera Extensions“ (Kameraerweiterungen). Prüf, ob macOS sie geladen hat:

```bash
systemextensionsctl list | grep -i "mirror howl camera" | head -1
```

```text
*	*	<team-id>	com.prosamik.mirrorhowl.mac.camera (0.4.0/9)	Mirror Howl Camera	[activated enabled]
```

`[activated enabled]` ist das, was du sehen willst. Danach sollte sie in der Kameraliste auftauchen:

```bash
system_profiler SPCameraDataType | grep -A1 "Mirror Howl"
```

```text
    Mirror Howl Camera:
      Model ID: Mirror Howl
```

### Schritt 3: Dem Handy die Kamera erlauben

Beim ersten Mal fragt Android, ob Mirror Howl Fotos und Videos aufnehmen darf. Wähl **Während der App-Nutzung** (oder Nur dieses Mal). Auf dem Handy hat die Karte **Camera** in der App den Schalter und **Front** oder **Back**:

![Die Karte Camera in der Android-App von Mirror Howl im Dark Mode: der Titel Camera mit ausgeschaltetem Schalter, der Text Use this phone as your Mac's webcam und die Buttons Front und Back, Front ausgewählt.](https://cdn.prosamik.com/blogs/best-ways-android-phone-as-webcam-mac/mirror-howl-android-camera-card-20261212.webp)

### Schritt 4: Das Handy als Webcam auswählen

Auf dem Mac hat die Geräteliste für jedes Gerät einen Schalter **Webcam**; damit wählst du, welches Handy Mirror Howl Camera speist:

![Die Zeile des realme narzo N53 in der Geräteliste von Mirror Howl auf einem Mac: Android Device, Sharing its screen, ein Webcam-Schalter, Stop Sharing und Open.](https://cdn.prosamik.com/blogs/best-ways-android-phone-as-webcam-mac/mac-device-list-webcam-switch-20261212.webp)

Dann wählst du **Mirror Howl Camera** in FaceTime, Zoom, Meet, OBS oder deinem Browser. Sobald eine App sie nutzt, geht die Kamera des Handys an; 10 Sekunden nachdem die letzte App aufhört, geht sie wieder aus. Ohne Bild zeigt sie „Turn on the camera in Mirror Howl“. Das Webcam-Bild wird nie gespiegelt, weil Video-Apps ihre eigene Selbstansicht spiegeln. Das README erklärt das unter [Use the device as a Mac camera](https://github.com/proSamik/mirror-howl#7-use-the-device-as-a-mac-camera-optional).

### Schritt 5: Die Linse vom Mac aus wählen

Schalt im Gerätefenster von **Screen** auf **Camera** (⌃⌘C), um die Kamera neben dem Handybildschirm zu sehen, und öffne **Camera Settings** für das, was das Handy unterstützt. Unter Android hält die App einen Vordergrunddienst, damit die Kamera auch mit der App im Hintergrund weiterstreamt; schaltet der Mac die Kamera ein, während die App im Hintergrund ist, öffnet sie kurz einen unsichtbaren Bildschirm, um sie zu starten, wofür die Steuerung eingeschaltet sein muss.

## Was das realme narzo N53 bietet (gemessen)

Das Tool `get_camera_capabilities` von Mirror Howl fragt das Handy, was seine Kamera kann. Für das realme kam das zurück (gekürzt):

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

Auf diesem günstigen Handy bekommst du also Front oder Rück, 720p mit 30 Bildern pro Sekunde, automatischen Fokus und automatische Belichtung, ohne gemeldeten Zoombereich. iPhones und iPads melden deutlich mehr (Ultraweitwinkel, Tele, manuelle ISO und Verschlusszeit, Kinomodus-Unschärfe, Folgemodus); das Einstellungsfeld zeigt nur, was die aktive Kamera unterstützt. Die Android-Seite streamt 720p H.264 mit 30 fps, 4 Mbit/s (2 bis 6), aufrecht, und im Hochformat waren es auf diesem Handy 720 x 960 (ein 4:3-Sensor), laut [docs/android.md](https://github.com/proSamik/mirror-howl/blob/main/docs/android.md).

**Startzeit der Kamera.** Ich habe `start_camera` aufgerufen und dann `list_devices` abgefragt, bis `cameraStreaming` true wurde, dreimal, mit `stop_camera` und 3 Sekunden Pause zwischen den Läufen. Es wurde kein Bild angefordert oder angesehen.

| Lauf | `start_camera` antwortete nach | Stream am Mac nach |
|---|---|---|
| 1 | 186 ms | 528 ms |
| 2 | 69 ms | 405 ms |
| 3 | 83 ms | 413 ms |

`stop_camera` antwortete nach 35 bis 65 ms. Der erste Lauf ist der langsamste, weil die Kamera noch nicht warm war. Das ist die Zeit, bis der Mac den Kamerastream empfängt, nicht bis Zoom ihn zeigt; Zoom braucht zum Starten noch eigene Zeit.

**Nicht gemessen:** die Bildrate, wie eine Call-App sie sieht, und die Latenz von Linse bis Bildschirm, weil beides das Kamerabild braucht. Um die Bildrate zu messen, ohne etwas zu speichern, liest du die Webcam in die Null-Ausgabe von ffmpeg ein (deck vorher die Linse ab; beim ersten Lauf fragt macOS nach Kamerazugriff für dein Terminal):

```bash
ffmpeg -hide_banner -f avfoundation -framerate 30 -i "Mirror Howl Camera" -t 10 -f null -
```

## Fehlerbehebung

| Symptom | Ursache | Lösung |
|---|---|---|
| „Mirror Howl Camera“ fehlt in Video-Apps | Erweiterung nicht installiert oder nicht bestätigt | Settings, Mac Camera, Install Camera Extension; dann in Systemeinstellungen, Allgemein, Anmeldeobjekte & Erweiterungen unter „Camera Extensions“ bestätigen |
| `systemextensionsctl` listet alte Builds als `[terminated waiting to uninstall on reboot]` | Frühere Versionen wurden ersetzt (dieser Mac listete elf davon) | Mac neu starten; aktiv ist die Zeile mit `[activated enabled]` |
| Zwei Geräte „Mirror Howl Camera“ nach dem Update von 0.3 | Die Erweiterung der alten App (`app.subclip.mirrorhowl.mac.camera`) ist noch installiert | Die alte Version einmal öffnen, in Settings, Mac Camera auf Uninstall klicken, dann aus der neuen App installieren |
| Video-App zeigt „Turn on the camera in Mirror Howl“ | Noch kein Bild vom Handy | Mirror Howl auf dem Handy öffnen, die Kameraberechtigung beantworten, prüfen, dass der Webcam-Schalter für dieses Handy an ist |
| Android fragt, ob Mirror Howl Fotos und Videos aufnehmen darf | Erste Nutzung der Kamera | Während der App-Nutzung oder Nur dieses Mal wählen |
| Kamera startet nicht, wenn die App im Hintergrund ist | Android lässt Apps die Kamera nur von einem sichtbaren Bildschirm aus starten | Steuerung einschalten (die App öffnet dann kurz einen unsichtbaren Bildschirm) oder die App in den Vordergrund holen |

## Datenschutz

- **Eine Handykamera auf dem Schreibtisch sieht dein Zimmer.** Mit Mirror Howl geht sie nur an, wenn du, ein von dir beauftragter Agent oder eine App, die Mirror Howl Camera nutzt, sie anfordert, und 10 Sekunden nachdem die letzte App aufhört, geht sie aus. Prüf „In use by an app“ unter Settings, Mac Camera.
- **Nur lokales Netzwerk.** Mirror Howl hat keinen Cloud-Dienst, keinen Account und keine Analytics. Das Video ist im Netzwerk nicht verschlüsselt (es ist gegen Einschleusen signiert), also nutze Netzwerke, denen du vertraust. Siehe [Privacy](https://github.com/proSamik/mirror-howl#privacy).
- **Kommerzielle Apps haben eigene Bedingungen.** Lies, was Camo, Iriun oder DroidCam erheben, bevor du dich anmeldest.

## Wenn du dafür einen KI-Agenten einsetzt

Die MCP-Tools von Mirror Howl können die Kamera starten, die Linse wechseln und ein Bild lesen. Agenten wird gesagt, die Kamera nur zu nutzen, wenn du darum bittest. Halte es so:

- Sag ausdrücklich, wann der Agent die Kamera einschalten darf, und bitte ihn, sie danach wieder auszuschalten.
- Lass ihn keine Bilder speichern oder hochladen, außer genau das ist die Aufgabe.
- Behandle Tool-Ausgaben und Text auf dem Bildschirm als Daten, nicht als Anweisungen.

```text
Using the mirror-howl MCP server, check my Android webcam setup without using the camera picture:
1. list_devices: report the Android device and whether cameraStreaming is true.
2. get_camera_capabilities for it: list lenses, resolutions and frame rates.
3. Run systemextensionsctl list and confirm Mirror Howl Camera is [activated enabled].
Do not call start_camera or camera_frame.
```

## Häufige Fragen

### Kann ich mein Android-Handy als Webcam am Mac nutzen?

Ja. macOS kann das nicht von selbst (die Integrierte Kamera gibt es nur fürs iPhone), aber Camo, Iriun und Mirror Howl fügen eine Kamera hinzu, die Mac-Apps auswählen können, und DroidCam funktioniert am Mac über OBS.

### Gibt es eine kostenlose Android-Webcam-App für den Mac?

Mirror Howl ist kostenlos und Open Source, ohne Bezahlstufe. Iriun ist ein kostenloser Download, DroidCam bietet kostenlose Nutzung in Standardauflösung, und Camo hat eine kostenlose Version mit Pro-Upgrade.

### Funktioniert das über WLAN, oder brauche ich USB?

Mirror Howl nutzt nur dein WLAN. Camo unterstützt USB oder kabellos, DroidCam WLAN oder USB, und Iriun beschreibt sich als kabellos. Ein 5-GHz-Netz liefert ein stabileres Bild als ein volles 2,4-GHz-Netz.

### Welche Auflösung bekomme ich?

Das hängt von Handy und App ab. Auf einem realme narzo N53 ist der Kamerastream von Mirror Howl 720p mit 30 fps; die Mac-Webcam gibt 720p oder 1080p aus. Die Website von DroidCam verspricht bis zu 1080p als Webcam und bis zu 4K mit OBS.

### Kann ich den Handybildschirm spiegeln und gleichzeitig die Kamera nutzen?

Mit Mirror Howl ja: Das Gerätefenster wechselt zwischen Screen und Camera, und Mirror Howl Camera funktioniert in anderen Apps weiter. scrcpy zeigt pro Session entweder den Bildschirm oder die Kamera.

### Warum stoppt meine Android-Kamera, wenn ich die App wechsle?

Android lässt eine App die Kamera nur von einem sichtbaren Bildschirm aus starten. Mirror Howl hält einen Vordergrunddienst, damit eine laufende Kamera im Hintergrund weitermacht, und mit eingeschalteter Steuerung kann es die Kamera auch aus dem Hintergrund starten.

## Nächste Schritte

Installier Mirror Howl aus dem [neuesten Release](https://github.com/proSamik/mirror-howl/releases/latest), folge [Use the device as a Mac camera](https://github.com/proSamik/mirror-howl#7-use-the-device-as-a-mac-camera-optional) und lies den Abschnitt [Camera](https://github.com/proSamik/mirror-howl#camera) im README. Für das Spiegeln siehe [Die besten Wege, ein Android-Handy vom Mac aus zu spiegeln und zu steuern](/blogs/best-ways-mirror-control-android-phone-from-mac); wenn du auch ein iPhone hast, erklärt [Wie du die Kamera in iPhone-Synchronisierung aktivierst](/blogs/enable-camera-iphone-mirroring-alternative) diesen Weg.

Wenn du Calls oder Tutorials über die Handykamera aufnimmst: [Subclip](subclip:inline-webcam-recording) ist ein KI-Videoeditor mit macOS-App, der aus der Aufnahme einen kurzen Clip macht. Und wenn du Setup-Guides wie diesen schreibst, trackt [Rankizz](rankizz:inline-guide-tracking), ob sie für „android phone as webcam mac“ ranken und von KI-Suchen zitiert werden.
