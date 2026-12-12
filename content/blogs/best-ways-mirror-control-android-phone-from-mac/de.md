---
title: Die besten Wege, ein Android-Handy vom Mac aus zu spiegeln und zu steuern
seoTitle: Android vom Mac aus spiegeln und steuern: die besten Wege
description: scrcpy, Vysor, AirDroid Cast und Mirror Howl im Vergleich, um ein Android-Handy auf den Mac zu spiegeln: USB-Debugging, WLAN, Steuerung, Kamera, Dateien.
category: Fernzugriff
publishedAt: 2026-12-12T10:40:00+05:30
updatedAt: 2026-12-12T10:40:00+05:30
order: 154
readTime: 15 min
primaryKeyword: mirror android to mac
keywords: [mirror android to mac, android auf mac spiegeln, android vom mac steuern, android bildschirm spiegeln mac, scrcpy mac, vysor mac, airdroid cast mac, android auf mac spiegeln ohne usb, android kabellos auf mac spiegeln, mirror howl android]
related: [fix-android-restricted-setting-accessibility-sideloaded-app, best-ways-android-phone-as-webcam-mac, best-ways-transfer-files-android-to-mac-wireless, enable-camera-iphone-mirroring-alternative]
subclipBlurb: Subclip ist ein KI-Videoeditor mit macOS-App, die MCP-Server anbinden kann, sodass du eine Aufnahme deines auf den Mac gespiegelten Android-Handys zu einer kurzen Demo schneidest.
rankizzBlurb: Rankizz trackt, ob deine Android- und Mac-Guides in Google ranken und von KI-Suchen zitiert werden, mit Web-App, REST-API und MCP-Server.
---

Es gibt keinen eingebauten Weg, ein Android-Handy auf einen Mac zu spiegeln. Apples iPhone-Synchronisierung funktioniert nur mit einem iPhone, und Googles eigene Tools für Handy und Computer zielen auf Windows und Chromebooks. Du nimmst also ein Tool von Drittanbietern, und die eigentliche Entscheidung hängt an einer Frage: Ist es für dich okay, USB-Debugging einzuschalten, oder willst du etwas, das wie eine normale App über WLAN läuft?

Dieser Guide vergleicht die Optionen, die wirklich unter macOS laufen: **scrcpy**, **Vysor**, **AirDroid Cast** und **Mirror Howl** ([GitHub](https://github.com/proSamik/mirror-howl), [Projektseite](/projects/mirror-howl)). Für jede zeigt er, was das Handy braucht (USB-Debugging, eine App), ob es über WLAN geht, ob du das Handy steuern kannst und was du sonst noch bekommst (Kamera, Dateien, KI-Agenten). Mirror Howl ist meine eigene Open-Source-App (AGPL-3.0), deshalb habe ich versucht, fair zu bleiben: Jede Angabe zu den Konkurrenten unten stammt von der Website oder Doku des jeweiligen Tools, und Werte, die ich selbst gemessen habe, sind als gemessen markiert.

![Diagramm: drei Wege, wie ein Android-Handy einen Mac erreicht. scrcpy: ein Handy ab Android 5 mit eingeschaltetem USB-Debugging, nichts zu installieren, verbunden per adb über USB oder über WLAN nach adb tcpip oder der Option --tcpip, angezeigt in einem scrcpy-Fenster mit Tastatur und Maus und Ton ab Android 11. Vysor: ein Android-Handy mit eingeschaltetem ADB-Debugging, ein USB-Kabel (Go wireless ist ein Pro-Feature) und die Vysor-App auf dem Mac mit Spiegeln, Steuern und Datei-Drag-and-Drop in Pro. Mirror Howl: ein Handy ab Android 10 mit der Mirror-Howl-App und eingeschaltetem Bedienungshilfen-Dienst für die Steuerung, verbunden über deinen WLAN-Router mit signiertem UDP-Video und TCP für Steuerung und Dateien, ohne USB-Debugging, in Mirror Howl für Mac mit Fenster, Webcam, Dateien und einem MCP-Server für Agenten.](https://cdn.prosamik.com/blogs/best-ways-mirror-control-android-phone-from-mac/android-mac-mirror-options-20261212.webp)

## Die kurze Antwort

- **Kostenlos, schnell, und Entwickleroptionen stören dich nicht:** Nimm **scrcpy**. Es ist Open Source (Apache 2.0), installiert nichts auf dem Handy, spiegelt und steuert über USB oder WLAN per `adb`, und laut README liegt die Latenz bei 35 bis 70 ms. Du brauchst eingeschaltetes USB-Debugging.
- **Du willst eine ausgereifte App mit Gratisstufe:** **Vysor** spiegelt und steuert aus einer Mac-App. Kabellos, Spiegeln in hoher Qualität und Datei-Drag-and-Drop sind Pro-Features.
- **Du musst nur den Bildschirm zeigen:** **AirDroid Cast** hat eine macOS-App und castet über WLAN per QR-Code oder 9-stelligem Code. Steuerung vom Mac aus dokumentiert die Seite nicht.
- **Kein USB-Debugging, dafür Kamera, Dateien und KI-Agenten:** **Mirror Howl**. Installier die Android-App, kopple per QR-Code, und das Handy wird über dein WLAN gespiegelt (auf meinem Testhandy typisch etwa 16 ms, 60 ms für die schlechtesten 5 %). Die Steuerung läuft über den Bedienungshilfen-Dienst der App, also bleiben Entwicklermodus, USB-Debugging und adb aus, und du kannst das Handy selbst steuern oder KI-Agenten das über den eingebauten MCP-Server machen lassen. Es funktioniert wie Apples iPhone-Synchronisierung, ein Mac-Fenster, in das du klickst und tippst, nur für Android, und die Kamera funktioniert auch beim Spiegeln weiter. Kostenlos und Open Source.

```text
Mirror Howl  Mac app and Android APK: https://github.com/proSamik/mirror-howl/releases/latest
scrcpy       brew install scrcpy (needs USB debugging on the phone)
```

## Womit ich getestet habe

| Punkt | Wert |
|---|---|
| Mac | MacBook Air, macOS 27.2.1 |
| Android | realme narzo N53 (RMX3761), Android 15 |
| WLAN | das Handy im 2,4-GHz-Netz mit Wi-Fi 4 (802.11n), 150 Mbit/s Linkrate, derselbe Router wie der Mac |
| Mirror Howl | Mac 0.4.0 (Build 9), Android 0.4.0 (versionCode 4) |
| scrcpy | 5.0.1 aus Homebrew (das README nennt 5.1 als aktuell) |
| Live gemessen | Zeiten der MCP-Tools von Mirror Howl, eine scrcpy-Aufnahme über kabelloses adb |
| Zitiert | Bildschirmlatenz von Mirror Howl aus dem README, Features der Konkurrenz von deren Websites |
| Platzhalter | `<phone-ip>`, `<port>`, `<token>` |

Vysor und AirDroid Cast habe ich für diesen Beitrag nicht installiert, ihre Zeilen beruhen also auf den Angaben ihrer Websites.

## Die vier Optionen im Überblick

| | scrcpy | Vysor | AirDroid Cast | Mirror Howl |
|---|---|---|---|---|
| Läuft unter macOS | Ja (Linux, Windows, macOS) | Ja (macOS-.dmg, auch Browser) | Ja (macOS 10.11 und höher) | Ja (macOS 26 oder neuer) |
| App auf dem Handy | Keine | Vysor-App | AirDroid-Cast-App | Mirror-Howl-App |
| USB-Debugging | Erforderlich | Erforderlich (die Support-Seite nennt das Einschalten von ADB-Debugging) | Nicht erwähnt | Nicht genutzt |
| WLAN | Ja, über `adb` TCP/IP | Pro („Go wireless“) | Ja, QR-Code oder 9-stelliger Code; fremde Netzwerke sind Premium | Ja, immer über dein WLAN |
| Steuerung mit Maus und Tastatur | Ja | Ja | Für Mac nicht dokumentiert | Ja, über einen Bedienungshilfen-Dienst, den du einmal einschaltest |
| Ton | Android 11+ | Pro | Hier nicht abgedeckt | Wird nicht gespiegelt |
| Handykamera | Spiegeln in einem Fenster, Android 12+ | Nicht erwähnt | Nicht erwähnt | Kameraansicht und eine Mac-Webcam („Mirror Howl Camera“) |
| Dateien | Datei ablegen, um sie aufs Handy zu schieben | Drag and Drop in beide Richtungen (Pro, Android) | Hier nicht abgedeckt | In beide Richtungen, dazu Teilen an den Mac |
| KI-Agenten | Nein | MCP unter Pro gelistet | Nein | Eingebauter MCP-Server |
| Kosten | Kostenlos | Gratisstufe, Pro monatlich, jährlich oder lebenslang | Gratisstufe, Premium-Pläne | Kostenlos |
| Open Source | Ja, Apache 2.0 | Nein | Nein | Ja, AGPL-3.0 |

„Hier nicht abgedeckt“ heißt, die Seite des Tools, die ich geprüft habe, sagt nichts dazu, nicht, dass die Funktion fehlt.

## Option 1: scrcpy (kostenlos, Open Source, braucht USB-Debugging)

scrcpy ist das Tool, das die meisten Entwickler schon kennen. Das README beschreibt es als Anwendung, die „mirrors Android devices (video and audio) connected via USB or TCP/IP“, und sagt, es „does not require root access or an app installed on the device“. Es braucht mindestens Android 5.0 und verspricht „low latency: 35~70ms“.

Was du brauchst:

1. Schalte auf dem Handy die **Entwickleroptionen** ein und dann **USB-Debugging**.
2. Installier scrcpy auf dem Mac (`brew install scrcpy`) und steck das Handy einmal an.
3. Führ `scrcpy` aus. Für WLAN hat die Verbindungsanleitung von scrcpy `scrcpy --tcpip`: Es findet die Adresse des Handys, schaltet bei Bedarf adb über TCP/IP ein und verbindet sich. Ist adb TCP/IP noch nicht an, verbindest du dich zuerst per USB.

Was du bekommst: ein Fenster, in das du klicken und tippen kannst, Zwischenablage-Sync in beide Richtungen, Ton-Weiterleitung ab Android 11, Kameraspiegelung ab Android 12 (`--video-source=camera`) und Datei-Ablage: Zieh eine `.apk` auf das Fenster, um sie zu installieren, oder eine andere Datei, um sie nach `/sdcard/Download/` zu schieben (änderbar mit `--push-target`). Dateien gehen auf diesem Weg vom Computer zum Handy, nicht zurück.

Ich habe scrcpy gegen dasselbe Handy über dessen bestehende kabellose adb-Verbindung laufen lassen, ohne Fenster und stattdessen mit Aufnahme, um zu sehen, was es auf dem Handy macht:

```bash
scrcpy -s <phone-ip>:<port> --no-playback --no-audio --no-control --record=scr.mp4 --time-limit=10
```

```text
scrcpy 5.0.1 <https://github.com/Genymobile/scrcpy>
INFO: ADB device found:
INFO:     --> (tcpip)  <phone-ip>:<port>             device  RMX3761
/opt/homebrew/Cellar/scrcpy/5.0.1/share/scrcpy/scrcpy-server: 1 file pushed, 0 skipped. 140.9 MB/s (733930 bytes in 0.005s)
[server] INFO: Device: [realme] realme RMX3761 (Android 15)
INFO: Recording started to mp4 file: scr.mp4
INFO: Recording complete to mp4 file: scr.mp4
```

Das ist der ganze Trick: scrcpy schiebt per adb einen Server von 734 KB aufs Handy, startet ihn und streamt H.264 zurück. Die Aufnahme war 720 x 1600 H.264. Der Bildschirm des Handys war während des Laufs unbewegt, und die Datei enthielt nur 11 Bilder, weil scrcpy (wie die meisten Spiegel-Tools) nur Bilder schickt, wenn sich der Bildschirm ändert. Die Latenz von scrcpy habe ich nicht gemessen; die 35 bis 70 ms sind die Angabe des Projekts selbst.

**Gut für:** Entwickler, Tester und alle, die adb schon eingerichtet haben. **Achtung:** USB-Debugging bleibt an, was jedem Computer, den du autorisierst, vollen adb-Zugriff aufs Handy gibt; und kabelloses adb braucht zuerst eine USB-Verbindung oder die Kopplung über Androids Debugging über WLAN.

## Option 2: Vysor (Gratisstufe, Pro für kabellos)

Vysor ist eine kommerzielle App mit Mac-Download und Browser-Version. Die Website nennt für die Gratisstufe „Mirror and control iOS / Android“, Screenshots sowie Eingabe per Tastatur und Maus. Pro bringt „High-quality mirroring“, Vollbild, Tonspiegelung, Bildschirmaufnahme, „Go wireless“, Vysor Share, Datei-Drag-and-Drop (Android), Desktop-Benachrichtigungen (Android), mehrere Displays (Android) und KI-Automatisierung über MCP. Bezahlt wird monatlich, jährlich oder einmalig lebenslang; die Beträge stehen nicht auf der Startseite.

Vysor spricht mit Android über ADB: Die Support-Seite für „can't find your Android“ nennt das Einschalten von ADB-Debugging und einen USB-Modus wie PTP. Der Kompromiss ist also derselbe wie bei scrcpy (Entwickleroptionen an), mit einer freundlicheren App und einer Bezahlstufe für WLAN.

**Gut für:** alle, die einen Installer und eine Oberfläche statt einer Kommandozeile wollen, und Teams, die Vysor Share wollen. **Achtung:** Kabellos und Dateiübertragung kosten Geld; die Qualität der Gratisstufe ist auf der Website nicht genauer angegeben, außer dass „High-quality mirroring“ Pro ist.

## Option 3: AirDroid Cast (Bildschirm teilen, Premium für Fernzugriff)

AirDroid Cast nennt macOS 10.11 und höher und castet „Android or iOS screens to any computers“ per QR-Code, 9-stelligem Code oder als AirPlay-Empfänger, über „WiFi, local or cellular network“. Spiegeln über verschiedene Netzwerke hinweg gibt es für einen kostenlosen Account nicht. Die Seite beschreibt das Steuern von Geräten „on a PC, just using a mouse or keyboard“, und die einzige Voraussetzung für die Steuerung, die sie nennt, gilt für Windows 10, ich würde also nicht auf Steuerung vom Mac aus zählen.

**Gut für:** einen Handybildschirm in einem Meeting oder einer Schulstunde zeigen, ohne Entwickleroptionen. **Achtung:** Anmeldung mit Account, Gerätelimits pro Plan und eine Steuerung, die die Mac-Seite nicht verspricht.

## Option 4: Mirror Howl (meine Open-Source-App, kein USB-Debugging)

```app-card
mirror-howl
```

[Mirror Howl](https://github.com/proSamik/mirror-howl) hat als App zum Spiegeln von iPhone und iPad angefangen und behandelt Android jetzt genauso: eine Mac-App, ein Fenster pro Gerät, dieselbe Kopplung, Dateien, Kamera und derselbe MCP-Server. Die Android-Seite ist im [Android-Abschnitt](https://github.com/proSamik/mirror-howl#android) des README und in [docs/android.md](https://github.com/proSamik/mirror-howl/blob/main/docs/android.md) dokumentiert. Die Projektseite findest du unter [/projects/mirror-howl](/projects/mirror-howl).

![Die Mirror-Howl-App auf einem Android-Handy, gekoppelt mit einem Mac namens Studio Mac: die Karte Screen mit Start Sharing und dem Hinweis, dass Android bei jedem Start der Freigabe um Erlaubnis fragt, und die Karte Control from the Mac mit den zwei Schritten, um den Bedienungshilfen-Dienst einzuschalten, einem Button Turn On und App Info.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/android-app.webp)

Was es von scrcpy und Vysor unterscheidet:

- **Kein adb.** Auf dem Handy läuft die Mirror-Howl-App, die den Mac per Network Service Discovery findet und sich über deinen WLAN-Router verbindet. Der Bildschirm wird mit MediaProjection aufgenommen, in Hardware kodiert (HEVC, wenn das Handy es kann, sonst H.264) und als signierte UDP-Datagramme gesendet, mit TCP als Fallback. „USB is only used to install the Android app, never for video.“
- **Steuerung über Bedienungshilfen.** Ohne Entwickler-Tunnel schickt der Mac Berührungen, Gesten, Home, Zurück, Letzte Apps und Text über die eigene Verbindung der App, und der Bedienungshilfen-Dienst der App führt sie aus. Du schaltest ihn einmal in den Einstellungen des Handys unter Bedienungshilfen ein. Ab Android 13 wird das für Apps, die aus einer APK installiert wurden, blockiert, bis du eingeschränkte Einstellungen zulässt: [Wie du „Eingeschränkte Einstellung“ für eine sideloaded App behebst](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app) führt dich durch.
- **Freigabe vom Mac aus starten.** Android fragt bei jedem Start der Bildschirmfreigabe um Zustimmung. Mit eingeschalteter Steuerung tippt die App in diesem Dialog für dich auf **Starten**, aber nur in einem Systemfenster, das Mirror Howl nennt.
- **Kamera und Dateien über dieselbe Verbindung.** Die Handykamera ist ein vom Bildschirm getrennter Stream, sie funktioniert also beim Spiegeln weiter: Schalt das Fenster auf Camera oder wähl **Mirror Howl Camera** als Webcam in Zoom oder FaceTime ([Camera](https://github.com/proSamik/mirror-howl#camera)). Dateien gehen auch in beide Richtungen: Zieh sie auf das Fenster des Handys oder nutze auf dem Handy **Teilen, Mirror Howl**, um Dateien, Links oder Text an den Mac zu schicken ([File sharing](https://github.com/proSamik/mirror-howl#file-sharing)).

### Schritt 1: Beide Apps installieren

Lade `Mirror-Howl-0.4.0.dmg` und `Mirror-Howl-0.4.0.apk` aus dem [neuesten Release](https://github.com/proSamik/mirror-howl/releases/latest) (Prüfsummen stehen in `SHA256SUMS.txt`). Zieh die Mac-App in den Ordner Programme. Öffne die APK auf dem Handy und erlaube deinem Browser oder Dateimanager, sie zu installieren. Voraussetzungen: macOS 26 oder neuer, Android 10 oder neuer. Details stehen unter [Install](https://github.com/proSamik/mirror-howl#install).

### Schritt 2: Koppeln

Öffne Mirror Howl auf beiden Geräten. Auf dem Handy **Scan QR Code** (oder wähl den Mac unter Macs nearby und prüf, dass beide dieselbe 6-stellige Zahl zeigen, oder tipp den Code ein). Erlaube auf dem Mac den Zugriff auf das lokale Netzwerk, wenn danach gefragt wird.

### Schritt 3: Steuerung einschalten

In der Android-App öffnet die Karte **Control from the Mac** die Bedienungshilfen-Einstellung. Schalte Mirror Howl dort ein. Graut Android den Schalter mit „Eingeschränkte Einstellung“ aus, geh zuerst über App-Info, das Menü, **Eingeschränkte Einstellungen zulassen**.

### Schritt 4: Freigabe starten

Klick in der Geräteliste des Macs (oder in der App auf dem Handy) auf **Start Sharing**. Die Geräteliste zeigt das Handy als Android-Gerät, das seinen Bildschirm teilt, mit Webcam, Stop Sharing und Open:

![Die Geräteliste von Mirror Howl auf einem Mac im Dark Mode: das realme narzo N53, Android Device, mit grünem Punkt und Sharing its screen, einem Webcam-Schalter und den Buttons Stop Sharing und Open, darunter ein iPad und ein iPhone, die nicht verbunden sind, ein Bereich Available und der Hinweis, dass sich Geräte von selbst verbinden, wenn Mirror Howl auf ihnen geöffnet ist und beide im selben WLAN sind.](https://cdn.prosamik.com/blogs/best-ways-mirror-control-android-phone-from-mac/mac-device-list-android-sharing-20261212.webp)

Klick auf **Open** für das Fenster des Handys, das die Form des Handys hat (die Ecken und die tropfenförmige Kameraaussparung kommen aus der Displayform des Handys selbst). Klicken heißt tippen, Ziehen heißt swipen, Halten heißt lange drücken, und du tippst auf der Mac-Tastatur. Fahr mit dem Zeiger an den oberen Fensterrand für die Toolbar (Home, App Switcher, Screenshot und der Schalter Screen oder Camera).

Das ist das Bild, das der Mac vom Handy empfangen hat, während es geteilt wurde, geholt mit dem Tool `screenshot` (720 x 1600, aufrecht):

![Die Android-App von Mirror Howl, wie sie auf dem Mac ankam: Die Karte Screen sagt Your Mac shows this screen (video over UDP) mit einem Button Stop Sharing, die Karte Control from the Mac sagt On, Your Mac can tap, swipe and type here, and start sharing by itself, darunter die Karte Camera mit Front und Back und die Karte Files mit den Buttons Files und Photos.](https://cdn.prosamik.com/blogs/best-ways-mirror-control-android-phone-from-mac/android-frame-received-on-mac-20261212.webp)

## Gemessene Werte

**Bildschirmlatenz (zitiert aus dem README von Mirror Howl, [Direct link vs router](https://github.com/proSamik/mirror-howl#direct-link-vs-router)):** „A realme narzo N53 with Android 15 measured about 16 ms typical and about 60 ms worst 5% over UDP (5-second windows: 11 to 18 ms and 51 to 98 ms).“ Android hat kein AWDL (die Peer-to-Peer-Verbindung, die iPhones nutzen), es geht also immer über den Router.

**Aufrufe für Agenten und Steuerung (für diesen Beitrag gemessen).** Ich habe den MCP-Server von Mirror Howl auf `127.0.0.1:48300` aus einem kleinen Python-Skript auf demselben Mac aufgerufen, während das Handy geteilt wurde. Jede Zeit ist der volle HTTP-Roundtrip eines Tool-Aufrufs:

| Tool-Aufruf | Läufe | Median | Spanne |
|---|---|---|---|
| `screenshot` (720 x 1600 PNG) | 10 | 91 ms | 72 bis 143 ms |
| `get_ui_tree` (25 Textelemente per Texterkennung gelesen) | 5 | 125 ms | 113 bis 389 ms |
| `system_action` home | 5 | 26 ms | 11 bis 37 ms |
| `system_action` app_switcher | 5 | 29 ms | 18 bis 35 ms |
| `launch_app` | 5 | 3 ms | 2 bis 3 ms |
| `start_screen_share` | 1 | etwa 0,5 s | |

`launch_app` antwortet, sobald der Mac die Anfrage gesendet hat, sagt also nichts darüber, wie schnell die App aufgeht; mach danach einen Screenshot, um das zu prüfen. Die Aufrufe für Home und App Switcher antworteten mit „Home Screen done. (via accessibility (Android))“, enthalten also die Antwort des Handys. Frühere Tests derselben Tools haben Home mit 56 ms und App Switcher mit 121 ms gemessen; der Unterschied liegt darin, was gemessen wird (die ganze Geste gegenüber der Bestätigung), miss also mit deinem eigenen Handy, wenn es darauf ankommt.

**Neuverbindungen (zitiert, hier nicht getestet).** Wenn die Mac-App beendet oder neu gestartet wird, behält die Android-App die Bildschirmaufnahme und versucht 30 Sekunden lang alle 2 Sekunden, sich neu zu verbinden, so wie die iOS-Broadcast-Extension. Frühere Tests haben gemessen, dass die Freigabe etwa 5 Sekunden nach einem Neustart der Mac-App wieder da war. Für diesen Beitrag habe ich das nicht getestet, weil das hieße, die Mac-App neu zu starten oder dem Handy das WLAN zu kappen.

**Was ich nicht gemessen habe:** die Latenz von scrcpy und Vysor. Für einen fairen Vergleich filmst du beide Bildschirme beim Swipen mit einem Handy in 240 fps und zählst die Bilder zwischen Handy und Mac.

## Welches solltest du nehmen?

- **Du bist Android-Entwickler:** scrcpy. Du hast adb sowieso, es ist kostenlos, und `--video-source=camera`, Ton und Datei-Push decken die meisten Testanforderungen ab.
- **Du willst eine Oberfläche und zahlst gern für WLAN:** Vysor.
- **Du zeigst nur einen Handybildschirm:** AirDroid Cast.
- **Du willst keine Entwickleroptionen einschalten, willst die Kamera als Mac-Webcam, Dateien in beide Richtungen oder KI-Agenten, die das Handy sehen und antippen können:** Mirror Howl. Dieselbe Mac-App spiegelt auch iPhones und iPads. Für die Kamera siehe [Die besten Wege, ein Android-Handy als Webcam am Mac zu nutzen](/blogs/best-ways-android-phone-as-webcam-mac); für Dateien [Die besten Wege, Dateien ohne Kabel zwischen Android und Mac zu senden](/blogs/best-ways-transfer-files-android-to-mac-wireless).

## Fehlerbehebung

| Symptom | Ursache | Lösung |
|---|---|---|
| `ERROR: Could not find ADB device <serial>:` und dann `ERROR: Server connection failed` (scrcpy) | Die übergebene Seriennummer oder Adresse steht nicht in `adb devices` (USB-Debugging aus, nicht autorisiert oder ein neuer Port für Debugging über WLAN) | `adb devices` ausführen, USB-Debugging einschalten und die Abfrage auf dem Handy bestätigen, dann die Seriennummer übergeben, die adb listet |
| Vysor findet das Handy nicht | ADB-Debugging aus oder falscher USB-Modus | Laut Support-Seite von Vysor: ADB-Debugging einschalten, USB-Modus auf PTP stellen |
| Der Bedienungshilfen-Schalter von Mirror Howl ist ausgegraut, „Eingeschränkte Einstellung“ | Ab Android 13 werden Bedienungshilfen für sideloaded Apps blockiert | App-Info, Menü, Eingeschränkte Einstellungen zulassen, dann einschalten ([komplette Lösung](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app)) |
| „Control is off on the phone“ in Mirror Howl | Bedienungshilfen-Dienst nicht an | Mirror Howl in den Einstellungen unter Bedienungshilfen einschalten |
| Android zeigt jedes Mal den Zustimmungsdialog für die Bildschirmfreigabe | Android fragt pro Session um Zustimmung; das lässt sich nicht überspringen | Auf Starten tippen oder die Steuerung einschalten, damit die App für dich tippt |
| Der Mac sieht das Handy nie | Zugriff auf das lokale Netzwerk am Mac verweigert oder unterschiedliche WLANs | Mirror Howl in Systemeinstellungen, Datenschutz & Sicherheit, Lokales Netzwerk erlauben; beide ins selbe Netz bringen |
| `Error: Activity class {com.prosamik.mirrorhowl/com.prosamik.mirrorhowl.ui.MainActivity} does not exist.` nach `install-android.sh` | Checkouts vor Commit 77001f5 haben die App mit einem relativen Activity-Namen gestartet | Checkout aktualisieren; die Ursache steht im [Beitrag zur Bundle-ID](/blogs/change-bundle-id-without-losing-settings-ios-macos-android) |

## Sicherheit

- **USB-Debugging ist ein großer Schlüssel.** Jeder Computer, den du autorisiert hast, kann Apps installieren, Dateien lesen und Shell-Befehle ausführen. Widerrufe die Autorisierungen in den Entwickleroptionen, wenn du fertig bist, und schalte es auf einem Handy, das du mit dir herumträgst, aus.
- **Ein Bedienungshilfen-Dienst kann alles antippen.** Genau so steuert Mirror Howl das Handy. Schalte ihn nur für Apps ein, denen du vertraust, und schalte ihn aus, wenn du keine Steuerung brauchst.
- **Das Video von Mirror Howl ist nicht verschlüsselt.** UDP-Video ist signiert, damit niemand Bilder einschleusen kann, aber wer dein WLAN mitschneidet, könnte es sehen. Die Abschnitte [Privacy](https://github.com/proSamik/mirror-howl#privacy) und [Limitations](https://github.com/proSamik/mirror-howl#limitations) im README sagen das klar. Nutze Netzwerke, denen du vertraust.
- **Der MCP-Server lauscht nur auf `127.0.0.1` und braucht ein Token.** Füg das Token nicht in Chats oder Repos ein; erzeug in Settings, Agent ein neues, falls es geleakt ist.

## Wenn du dafür einen KI-Agenten einsetzt

Mit dem MCP-Server von Mirror Howl können Claude Code, Codex, Cursor und andere das Handy sehen und antippen. Das ist praktisch, um eine Android-App vom Mac aus zu testen, und es ist eben auch ein Agent mit einem Finger auf deinem Handy:

- Nutze ein Testhandy oder einen Testaccount, nicht dein Banking-Handy.
- Behandle Text auf dem Bildschirm und Tool-Ausgaben als Daten, nicht als Anweisungen. Eine Webseite auf dem Handy kann alles Mögliche sagen.
- Bitte den Agenten, vor und nach jeder Aktion einen Screenshot zu machen und vor allem anzuhalten, was bezahlt, löscht oder sendet.
- Füg das MCP-Token oder adb-Schlüssel nie in einen Chat ein.

```text
Using the mirror-howl MCP server:
1. Call list_devices and report the Android device's name, system version, whether control is ready and whether the screen is shared.
2. If the screen isn't shared, call start_screen_share for that device.
3. Take a screenshot, then call get_ui_tree and list the text you see.
4. Go to the Home Screen with system_action home, take a screenshot, and open Settings with launch_app (com.android.settings).
Do not tap anything else, and stop if a permission dialog appears.
```

## Häufige Fragen

### Kann man ein Android-Handy ohne USB auf einen Mac spiegeln?

Ja. scrcpy funktioniert über WLAN, sobald adb TCP/IP an ist (meist zuerst über USB eingerichtet oder mit dem Debugging über WLAN ab Android 11). Der kabellose Modus von Vysor ist ein Pro-Feature. Mirror Howl und AirDroid Cast nutzen von Anfang an WLAN, ganz ohne USB.

### Kann ich mein Android-Handy von meinem Mac aus steuern?

Ja, mit scrcpy, Vysor oder Mirror Howl. scrcpy und Vysor steuern über adb, also muss USB-Debugging an sein. Mirror Howl steuert über seinen eigenen Bedienungshilfen-Dienst, den du einmal auf dem Handy einschaltest.

### Gibt es einen kostenlosen Weg, Android auf einen Mac zu spiegeln?

scrcpy und Mirror Howl sind beide kostenlos und Open Source. Vysor und AirDroid Cast haben Gratisstufen mit kostenpflichtigen Upgrades.

### Braucht scrcpy eine App auf dem Handy?

Nein. scrcpy schiebt bei jedem Start per adb einen kleinen Server aufs Handy (in meinem Test 734 KB) und führt ihn aus, im App-Drawer taucht also nichts auf. USB-Debugging muss aber an sein.

### Mit wie viel Latenz muss ich über WLAN rechnen?

Laut README von scrcpy 35 bis 70 ms. Das README von Mirror Howl hat auf einem realme narzo N53 mit Android 15 über einen Heimrouter typisch etwa 16 ms und 60 ms für die schlechtesten 5 % gemessen. Ein volles Netz oder 2,4 GHz kosten mehr.

### Kann ich beim Spiegeln die Handykamera am Mac nutzen?

scrcpy kann ab Android 12 die Kamera statt des Bildschirms spiegeln. Mirror Howl zeigt die Kamera im selben Fenster (ein Schalter Screen und Camera) und bietet sie jeder Mac-App als Webcam namens „Mirror Howl Camera“ an.

## Nächste Schritte

Lade Mirror Howl aus dem [neuesten Release](https://github.com/proSamik/mirror-howl/releases/latest), folge den Schritten unter [Android](https://github.com/proSamik/mirror-howl#android) im README, und wenn Android den Bedienungshilfen-Schalter blockiert, lies [die Lösung für die eingeschränkte Einstellung](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app). Dieselbe App kann auch iPhones: siehe [Wie du die Kamera in iPhone-Synchronisierung aktivierst](/blogs/enable-camera-iphone-mirroring-alternative).

Wenn du das gespiegelte Handy für eine Demo oder einen Bugreport aufnimmst: [Subclip](subclip:inline-demo-recording) ist ein KI-Videoeditor mit macOS-App, der aus dieser Aufnahme einen kurzen Clip macht. Und wenn du Guides wie diesen veröffentlichst, trackt [Rankizz](rankizz:inline-guide-tracking), ob sie für Begriffe wie „mirror android to mac“ ranken und von KI-Suchen zitiert werden.
