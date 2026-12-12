---
title: Wie du ein echtes iPhone vom Mac aus mit Maus und Tastatur steuerst (ohne Jailbreak)
seoTitle: iPhone vom Mac aus mit Maus und Tastatur steuern
description: iPhone oder iPad vom Mac aus mit Maus und Tastatur steuern, ohne Jailbreak: wie Fast Touch über CoreDevice funktioniert, gemessene Taps und echte Grenzen.
category: Fernzugriff
publishedAt: 2026-12-12T10:55:00+05:30
updatedAt: 2026-12-12T10:55:00+05:30
order: 162
readTime: 15 min
primaryKeyword: control iphone from mac
keywords: [iphone vom mac steuern, ipad vom mac steuern, iphone mirroring alternative, iphone mit maus und tastatur steuern, iphone-synchronisierung ipad, iphone mirroring eu, coredevice hid, iphone ohne jailbreak steuern, mit mac-tastatur auf iphone tippen, mirror howl]
related: [enable-camera-iphone-mirroring-alternative, mirror-ipad-to-mac-peer-to-peer-wifi, what-is-mobile-mcp-server, test-iphone-app-from-mac-debug-api-devicectl]
subclipBlurb: Subclip ist ein KI-Videoeditor mit einer macOS-App, so lässt sich ein Handy, das du vom Mac aus steuerst, aufnehmen und zu einem Tutorial oder App-Demo schneiden.
rankizzBlurb: Rankizz trackt, ob deine Apple- und Fernzugriffs-Guides in Google ranken und von KI-Suchen zitiert werden, mit Web-App, REST-API und MCP-Server.
---

Um ein iPhone vom Mac aus zu steuern, gibt es eingebaut Apples iPhone-Synchronisierung (englisch „iPhone Mirroring“): Sie zeigt das gesperrte iPhone in einem Mac-Fenster, und du klickst, scrollst und tippst. iPads kann sie nicht, eine API für Automatisierung gibt es nicht, und in der Europäischen Union ist sie nicht verfügbar. Der andere Weg ohne Jailbreak führt über die Entwicklerdienste, die iOS selbst einem gekoppelten Mac anbietet und die auch die Tools von Xcode nutzen. Ein so gesendeter Tap kam in meinen Tests nach 30 bis 34 ms auf einem iPhone 16 und einem iPad Pro an.

Dieser Guide erklärt beides und zeigt, wie der zweite Weg in [Mirror Howl](https://github.com/proSamik/mirror-howl) funktioniert, meiner eigenen Open-Source-Mac-App (AGPL-3.0): der Tunnel, die „Indigo“-HID-Events, was ich gemessen habe und was du wissen musst, bevor du dich darauf verlässt. **Diese Entwicklerdienste sind privat und undokumentiert.** Apple unterstützt diese Nutzung nicht und kann sie mit jedem iOS-Update ändern. Außerdem brauchen sie iOS oder iPadOS 27 mit aktiviertem Entwicklermodus. Auf der [Projektseite von Mirror Howl](/projects/mirror-howl) findest du Screenshots, Features und alle Downloads an einem Ort.

```app-card
mirror-howl
```

![Ein iPhone, auf einem Mac in einem Mirror-Howl-Fenster in iPhone-Form gespiegelt, mit Dynamic Island und schmalem schwarzem Rahmen, zeigt in der Einstellungen-App die Seite „Allgemein“ mit Info, Softwareupdate, iPhone-Speicher, AppleCare und Garantie, AirDrop, AirPlay und Integration, Bild-in-Bild und Bildschirmaufnahme.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-iphone-window.webp)

![Diagramm: ein iPhone oder iPad vom Mac aus steuern, der Fast-Touch-Weg. Du im Gerätefenster (klicken, ziehen, halten, tippen, Control-Command-H für Home) und ein KI-Agent mit MCP-Tools (tap, swipe, type_text, press_button) gehen beide an einen Input-Router, der Fensterpunkte auf Gerätepunkte abbildet und dann auf 0 bis 1 in der Hochformat-Ausrichtung des Panels. CoreDeviceHID in der Mac-App sendet Indigo-Digitizer- und Button-Events, ein Worker pro Gerät, durch den Tunnel, den macOS ohnehin hält (remoted und remotepairingd): eine Assertion von remotepairingd, der RSD-Port aus der Socket-Tabelle, RemoteXPC über HTTP/2 mit XPC und der RSD-Handshake, der die Service-Ports auflistet. Über WLAN erreicht er das iPhone oder iPad mit iOS 27 und Entwicklermodus, wo der hid.indigo-Dienst von dtuhidd den Tap in etwa 31 ms zustellt. Ein roter Hinweis sagt: Das sind private, undokumentierte Apple-Entwicklerdienste, kein Jailbreak, aber Apple kann sie mit jedem iOS-Update ändern.](https://cdn.prosamik.com/blogs/control-iphone-from-mac-mouse-keyboard/fast-touch-control-path-20261212.webp)

## Die kurze Antwort

- **Apples Weg:** iPhone-Synchronisierung (macOS 15 oder neuer mit Apple Silicon oder T2-Chip, iOS 18 oder neuer, derselbe Apple Account mit Zwei-Faktor-Authentifizierung, iPhone gesperrt und in der Nähe). Nur iPhone, keine Automatisierung, nicht in der EU.
- **Weg über die Entwicklerdienste, ohne Jailbreak:** Mit iOS oder iPadOS 27, aktiviertem Entwicklermodus und einem mit dem Mac gekoppelten Gerät kann eine Mac-App über die HID-Dienste von CoreDevice per WLAN Berührungen, Tasten und Tastendrücke senden. Mirror Howl macht das und nennt es „Fast Touch“.
- **Gemessene Geschwindigkeit:** 20 Taps auf einem iPhone 16 brauchten zum Senden jeweils 30 bis 34 ms (Median 31 ms); 20 Taps auf einem iPad Pro 30 bis 34 ms (Median 32 ms).
- **Mirror Howl einrichten:** Mac-App und Geräte-App installieren und koppeln. Das Gerät einmal per Kabel mit dem Mac verbinden und vertrauen, den Entwicklermodus aktivieren (Einstellungen > Datenschutz & Sicherheit), neu starten, auf „Aktivieren“ tippen und den Code eingeben, dann prüfen, ob in der Mac-App unter „Settings“ > „Control“ „Ready“ steht. Spiegeln, Kamera und Dateien funktionieren ohne Entwicklermodus; nur die Steuerung und die Agenten-Tools brauchen ihn.
- **Mehr als iPhone-Synchronisierung:** Mirror Howl funktioniert wie Apples iPhone-Synchronisierung (ein Mac-Fenster, in das du klickst und tippst), aber auch für iPad und Android, KI-Agenten können es über einen eingebauten MCP-Server nutzen, und die Kamera funktioniert beim Spiegeln weiter. Die Android-Steuerung braucht keinen Entwicklermodus.

## Womit ich getestet habe

| Punkt | Wert |
|---|---|
| Mac | MacBook Air (Mac14,2), macOS 27.2.1, Xcode Command Line Tools (devicectl 651.32) |
| iPhone | iPhone 16, iOS 27.2.1, Entwicklermodus an |
| iPad | iPad Pro 11 Zoll (M4), iPadOS 27.2.1, Entwicklermodus an |
| App | Mirror Howl 0.4.0 |
| Netzwerk | WLAN zu Hause, kein Kabel während der Tests |
| Gemessen | Sendezeit eines Taps aus Mirror Howls eigenem Log und die volle Request-Zeit des MCP-Tools `tap` |

## Option 1: Apples iPhone-Synchronisierung

Die iPhone-Synchronisierung ist in macOS eingebaut und die ausgereifte Option, wenn sie für dich passt. Apples Voraussetzungen laut Support-Seite:

- Dein Mac nutzt macOS Sequoia 15 oder neuer, mit Apple Silicon oder T2-Chip.
- Dein iPhone nutzt iOS 18 oder neuer und hat einen Code eingerichtet.
- iPhone und Mac sind mit demselben Apple Account mit Zwei-Faktor-Authentifizierung angemeldet.
- Dein iPhone ist gesperrt und in der Nähe deines Macs, Bluetooth und WLAN sind an.
- Die iPhone-Synchronisierung ist in der Europäischen Union derzeit nicht verfügbar.

Was sie für die Zwecke dieses Guides nicht kann:

- **Kein iPad.** Apple beschreibt sie nur für ein iPhone und einen Mac.
- **Keine Automatisierung.** Apple dokumentiert keine API und kein Scripting dafür, ein Agent oder Testskript kann sie also nur über Klicks ins Mac-Fenster bedienen.
- **Das iPhone muss gesperrt bleiben**, du kannst das Handy also nicht gleichzeitig nutzen und spiegeln. Kamera und Mikrofon stehen beim Spiegeln ebenfalls nicht zur Verfügung (das habe ich im [Guide zur Kamera bei der iPhone-Synchronisierung](/blogs/enable-camera-iphone-mirroring-alternative) behandelt).

Wenn dir nichts davon wichtig ist, nimm die iPhone-Synchronisierung.

## Option 2: Die Entwicklerdienste, die iOS schon hat

Seit Xcode 15 sprechen Macs über **CoreDevice** mit iPhones und iPads: macOS hält einen sicheren Tunnel zu jedem gekoppelten Gerät, und die Xcode-Tools (`devicectl`, das Gerätefenster) öffnen darüber Dienste. iOS und iPadOS 27 bringen in dieser Familie Dienste für Eingaben mit: `com.apple.coredevice.feature.remote.hid.digitizer`, `.hid.button`, `.hid.keyboard`, `.hid.scroll` und `.universalhid`, auf dem Gerät bereitgestellt von `dtuhidd` aus dem Developer Disk Image. Mirror Howls Notizen in [docs/coredevice-hid.md](https://github.com/proSamik/mirror-howl/blob/main/docs/coredevice-hid.md) listen sie auf und zeigen, wie man sie erreicht.

Kopplungsstatus und Tunnel siehst du ohne zusätzliches Tool:

```bash
xcrun devicectl list devices
```

```text
Name           Hostname   Identifier                         State       Model
------------   --------   --------------------------------   ---------   --------------------------------
<ipad-name>               <udid> (UDID)                      connected   iPad Pro 11-inch (M4) (iPad16,3)
iPhone                    <udid> (UDID)                      connected   iPhone 16 (iPhone17,3)
```

Mit `--json-output` zeigten beide Geräte `developerModeStatus` „enabled“, `pairingState` „paired“, `transportType` „localNetwork“ und `tunnelState` „connected“. Der Tunnel selbst ist eine `utun`-Schnittstelle auf dem Mac mit einer privaten IPv6-Adresse:

```bash
ifconfig utun7
```

```text
utun7: flags=8051<UP,POINTOPOINT,RUNNING,MULTICAST> mtu 16000
	inet6 fe80::<redacted> prefixlen 64 scopeid 0x1a
	inet6 fd7c:<redacted> prefixlen 64
	nd6 options=201<PERFORMNUD,DAD>
```

(Die `utun`-Nummer ist auf jedem Mac anders; es ist die mit der `fd..`-Adresse, die der `devicectl`-Traffic nutzt.)

Ein Jailbreak ist nicht im Spiel: Das Gerät läuft mit unverändertem iOS im Entwicklermodus, den Apple jedem Entwickler anbietet. Nicht unterstützt ist, dass eine Drittanbieter-App diese Eingabedienste nutzt. Das ist der Kompromiss.

### Wie Mirror Howl sie erreicht

Alles läuft in der Mac-App, eine Verbindung pro Gerät, ohne Root und ohne Xcode-Fenster. Das Protokollwissen folgt pymobiledevice3 (GPL-3.0), und die reinen Teile sind Byte für Byte gegen das getestet, was pymobiledevice3 sendet. Die Schritte aus `CoreDeviceTunnel.swift` und der Doku:

1. **Tunnel.** `com.apple.CoreDevice.remotepairingd` per XPC nach den gekoppelten Geräten fragen. Am Endpoint des Geräts liefern `InitiatePairingCommand` (Code 1002 heißt: schon gekoppelt) und `CreateAssertionCommand` die IPv6-Adresse des Tunnels und eine Assertion, die den Tunnel von macOS offen hält.
2. **RSD-Port.** In der Socket-Tabelle (`sysctl net.inet.tcp.pcblist_n`) die eigene TCP-Verbindung von `remoted` zu dieser Adresse finden, das ergibt den Remote-Service-Discovery-Port des Geräts.
3. **RemoteXPC.** Einfaches TCP mit HTTP/2 und XPC-Nachrichten, in derselben Reihenfolge, in der `devicectl` sie sendet.
4. **RSD-Handshake.** Das Gerät antwortet mit jedem Dienst und seinem Port.
5. **Indigo-HID.** `IndigoDigitizerEvent` (x und y von 0 bis 1, Start, Bewegung oder Ende) und `IndigoButtonEvent` (Usage Page und Code, gedrückt oder losgelassen) auf `com.apple.coredevice.hid.indigo`.

Das Projekt hat die einmaligen Kosten in der Mac-App über WLAN gemessen: Tunnel öffnen 140 bis 250 ms, Indigo-Dienst öffnen 45 bis 110 ms, Wiederverbinden nach Verbindungsabbruch 220 bis 550 ms. Fast Touch ist etwa eine Sekunde nach dem Start der Mac-App bereit.

### Berührungen, Tasten und Tastatur

- **Taps und Ziehen.** Positionen werden von Gerätepunkten in der aktuellen Ausrichtung in 0...1 in der nativen Hochformat-Ausrichtung des Panels umgerechnet. Ein Tap ist ein Finger runter und hoch mit 30 ms Haltezeit.
- **Live-Touch.** Ist Fast Touch bereit, streamt das Spiegelfenster die Maus als lebendigen Finger, wie die iPhone-Synchronisierung: Maustaste runter setzt einen Finger auf, Ziehen sendet Bewegungen (höchstens 120 pro Sekunde, die neueste wird immer gesendet), Maustaste hoch hebt ihn ab. Echte Geschwindigkeit und Abhebe-Geschwindigkeit sorgen dafür, dass Karussells umblättern und Scroll-Views schwungvoll weiterlaufen. Stillhalten ist ein langes Drücken. Ein Zwei-Finger-Scroll auf dem Trackpad wird zu einem Touch-Drag.
- **Tasten.** HID-Consumer-Usages: 0x40 für Home (Menu), 0x30 für Power, 0xE9 und 0xEA für die Lautstärke.
- **Tastatur.** Jedes Zeichen ist ein `IndigoButtonEvent` auf der Keyboard-Usage-Page (0x07): Modifier runter, Taste runter, 12 ms halten, Taste hoch, Modifier hoch. Das Gerät liest sie mit seinem Hardware-Tastaturlayout, Text wird also mit dem US-Layout abgebildet; Akzente und Emoji laufen über die Zwischenablage und Einfügen. Das Projekt hat etwa 0,6 s für 25 Zeichen gemessen.

Die Toolbar des Fensters hat außerdem Home (⌃⌘H), App-Umschalter (⌃⌘A), Spotlight (⌃⌘K), Drehen (⌃⌘R) und Screenshot (⌃⌘S). Control-Command kommt den eigenen Kurzbefehlen von macOS nicht in die Quere.

## Gemessen: Tap-Timing auf echtem iPhone und iPad

Ich habe über Mirror Howls MCP-Tool `tap` je 20 Taps an jedes Gerät geschickt, auf eine Stelle ohne etwas darunter, im Abstand von 0,3 s. Mirror Howl loggt, wie lange jeder Tap über Fast Touch zum Senden gebraucht hat (`input tap via coredevice in 31 ms`), und ich habe jeden MCP-Request vom Client aus gemessen.

| Gerät | Fast-Touch-Sendezeit (Log) | MCP-Request-Roundtrip |
|---|---|---|
| iPhone 16, iOS 27.2.1 | 30 bis 34 ms, Median 31 ms | 43 bis 57 ms, Median 45,5 ms |
| iPad Pro 11 Zoll (M4), iPadOS 27.2.1 | 30 bis 34 ms, Median 32 ms | 46 bis 116 ms, Median 50 ms |

Die 30 ms Haltezeit gehören zum Tap, die Sendezeit eines Taps kann also nicht viel niedriger liegen. Die früheren Messungen des Projekts lagen bei 30 bis 33 ms für einen Tap mit 30 ms Haltezeit und 50 bis 54 ms für einen Tastendruck mit 50 ms Haltezeit. In meiner Session wurden Tastendrücke mit 50 bis 53 ms geloggt und Tastatureingaben mit 22 bis 45 ms pro Aufruf:

```text
input tap via coredevice in 31 ms (sending 31.2 ms)
input button via coredevice in 52 ms (sending 52.5 ms)
input keys via coredevice in 22 ms (sending 22.3 ms)
```

Nicht gemessen habe ich die Zeit von einem Mausklick bis zur Änderung auf dem Gerätebildschirm, wie sie auf dem Mac zu sehen ist (Eingabe plus Video). Um das selbst zu messen, nimm den Mac-Bildschirm mit hoher Bildrate auf, während du auf einen Button klickst, der seine Farbe ändert, und zähl die Frames zwischen Klick und Änderung. Die Videoseite allein ist in der README gemessen: typisch etwa 21 ms auf dem iPhone 16 und 18 ms auf dem iPad über die Direktverbindung (siehe [Direct link vs router](https://github.com/proSamik/mirror-howl#direct-link-vs-router)).

Unter „Settings“ > „Control“ zeigt Mirror Howl den Status pro Gerät:

![Mirror Howls Einstellungen, Bereich „Control“: das realme narzo N53 mit „Control on (accessibility service)“, iPad und iPhone jeweils mit „Fast touch (CoreDevice)“, „Fast touch ready“, verpixelter UDID und einem Button „Retry Fast Touch“, dazu ein Hinweis, dass Fast Touch Taps, Wischgesten, Tasten und Texteingabe in etwa 30 ms über die Entwicklerdienste in iOS und iPadOS 27 sendet, den Entwicklermodus braucht und ein Gerät, das mit diesem Mac gekoppelt ist, indem man es einmal per Kabel verbindet und dem Mac vertraut.](https://cdn.prosamik.com/blogs/control-iphone-from-mac-mouse-keyboard/settings-control-fast-touch-20261212.webp)

## So richtest du es ein

1. **Installiere die Mac-App** aus dem [neuesten Release](https://github.com/proSamik/mirror-howl/releases/latest) (`Mirror-Howl-<version>.dmg`, signiert und notarisiert) in den Programme-Ordner. Erlaube den Zugriff aufs lokale Netzwerk.
2. **Installiere die Geräte-App** über [TestFlight](https://testflight.apple.com/join/3zDd4t7f) oder die Sideload-`.ipa` ([Install](https://github.com/proSamik/mirror-howl#install)).
3. **Aktiviere den Entwicklermodus** auf dem iPhone oder iPad: Einstellungen > Datenschutz & Sicherheit > Entwicklermodus. Das Gerät startet neu.
4. **Kopple das Gerät auf Systemebene mit dem Mac:** einmal per Kabel verbinden und auf „Vertrauen“ tippen. Danach läuft es über WLAN.
5. **Kopple Mirror Howl** per QR-Code oder 6-stelligem Code ([Pair](https://github.com/proSamik/mirror-howl#4-pair)).
6. **Prüfe „Settings“ > „Control“.** Dort sollte „Fast touch (CoreDevice)“ und „Fast touch ready“ stehen. Steht dort „Not set up“, wird der Grund darunter angezeigt. Siehe [Fast touch](https://github.com/proSamik/mirror-howl#5-fast-touch).
7. **Starte die Freigabe**, damit du den Bildschirm siehst ([Share the screen](https://github.com/proSamik/mirror-howl#6-share-the-screen)). Der Mac tippt per Fast Touch für dich auf den Start-Button im Freigabe-Sheet von iOS.

Dann klickst, ziehst und tippst du im Gerätefenster.

![Ein iPad Pro, auf einem Mac in einem Mirror-Howl-Fenster in iPad-Form mit schmalem schwarzem Rahmen gespiegelt, zeigt die Rechner-App im Querformat mit Ziffernblock und orangefarbenen Operator-Tasten.](https://cdn.prosamik.com/blogs/control-iphone-from-mac-mouse-keyboard/ipad-window-on-mac-20261212.webp)

## Die Grenzen, ehrlich gesagt

- **Private, undokumentierte Dienste.** Apple kann sie mit jedem iOS-Release ändern oder entfernen; dann meldet Fast Touch, dass es das Gerät nicht erreicht, und das Fenster spiegelt zwar weiter, kann aber nicht steuern. Die README nennt das unter [Limitations](https://github.com/proSamik/mirror-howl#limitations) an erster Stelle.
- **Nur iOS 27 und Entwicklermodus.** Unter iOS 26, mit ausgeschaltetem Entwicklermodus oder mit einem Gerät, das nicht mit diesem Mac gekoppelt ist, bekommst du Spiegeln ohne Steuerung.
- **Der Entwicklermodus ist eine echte Einstellung.** Er lockert für die Entwicklung einige Schutzmechanismen. Schalte ihn aus, wenn du ihn nicht brauchst.
- **US-Tastaturlayout beim Tippen.** Andere Zeichen laufen über die Zwischenablage.
- **Kein Mausrad-Scrollen als HID-Scroll.** Der Universal-HID-Dienst nimmt Scroll-Reports nur während einer Mediensession an, Mausrad und Trackpad-Scrollen werden deshalb zu Touch-Drags.
- **Die Geräte-App muss zum Teilen des Bildschirms geöffnet sein**, und die Freigabe endet, wenn sich das Gerät sperrt.
- **Geschützte Inhalte** (manche Video-Apps) erscheinen im Spiegel schwarz.

## iPhone-Synchronisierung vs. Mirror Howl

| | iPhone-Synchronisierung | Mirror Howl |
|---|---|---|
| Geräte | iPhone | iPhone, iPad, Android |
| iOS-Version | iOS 18 oder neuer | Spiegeln ab iOS 26, Steuern ab iOS/iPadOS 27 mit Entwicklermodus |
| Zustand des Handys | Muss gesperrt bleiben | Entsperrt, in Benutzung |
| Account | Derselbe Apple Account mit Zwei-Faktor | Kopplungscode, beliebiger Account |
| Eingabe | Klicken, Scrollen, Tippen | Live-Touch, Tasten, Home, App-Umschalter, Spotlight, Drehen |
| Automatisierung | Keine dokumentiert | Eingebauter MCP-Server für KI-Agenten |
| Kamera | Beim Spiegeln nicht verfügbar | Eigener Kamerakanal, auch als Mac-Webcam nutzbar |
| EU | Nicht verfügbar | Verfügbar |
| Support | Von Apple | Ein Open-Source-Projekt, das private Dienste nutzt |

Apples Option wird offiziell unterstützt und ist ausgereifter. Mirror Howl deckt ab, was sie nicht kann: iPads, das Gerät beim Spiegeln nutzen, Agenten und die EU. Außerdem kann es zwei Dinge, die nichts mit Steuerung zu tun haben: Die Kamera des Geräts funktioniert als Webcam namens **Mirror Howl Camera** in FaceTime, Zoom oder OBS, während der Bildschirm geteilt bleibt, und Dateien gehen in beide Richtungen (auf dem Mac aufs Gerätefenster ziehen oder auf dem iPhone **Teilen > Mirror Howl** nutzen), sogar an ein anderes gekoppeltes Gerät. Beides braucht keinen Entwicklermodus; siehe [Camera](https://github.com/proSamik/mirror-howl#camera) und [File sharing](https://github.com/proSamik/mirror-howl#file-sharing).

## Fehlerbehebung

| Symptom oder Meldung | Ursache | Lösung |
|---|---|---|
| Unter „Settings“ > „Control“ steht „Not set up“ | iOS älter als 27, Entwicklermodus aus oder Gerät nicht mit diesem Mac gekoppelt | Aktualisieren, Entwicklermodus aktivieren, einmal per Kabel verbinden und vertrauen |
| `This Mac is not paired with the device (remotepairingd does not list it).` | Keine Kopplung auf Systemebene | Per Kabel verbinden, auf „Vertrauen“ tippen, Code eingeben |
| `Fast touch isn't ready for iPad: Connecting to iPad` | Der Tunnel wird gerade geöffnet | Eine Sekunde warten; auf „Retry Fast Touch“ klicken |
| `xcrun devicectl list devices` zeigt das Gerät als nicht verfügbar | Gerät schläft oder ist nicht im selben Netzwerk | Aufwecken, selbes WLAN |
| Getippter Text hat falsche Zeichen | Zeichen außerhalb des US-Layouts | Über die Zwischenablage einfügen (die Mac-Zwischenablage ans Gerät senden) |
| Das Fenster spiegelt, aber Klicks bewirken nichts | Fast Touch nicht bereit | „Settings“ > „Control“ prüfen; Klicks werden gepuffert, bis es bereit ist |

## Sicherheit

- **Koppeln heißt vertrauen.** Ein Mac, der mit deinem iPhone gekoppelt ist, kann dessen Entwicklerdienste übers Netzwerk nutzen. Kopple nur Macs, die du kontrollierst, und entferne alte Kopplungen bei Bedarf unter Einstellungen > Allgemein > iPhone übertragen/zurücksetzen > Zurücksetzen > Standort & Datenschutz.
- **Den Entwicklermodus** solltest du auf einem Handy, auf dem du nicht entwickelst, ausschalten.
- **Sperr das Spiegelfenster** mit „Settings“ > „Devices“ > „Require Touch ID to open“, wenn andere deinen Mac benutzen.
- **Agenten:** Mirror Howls MCP-Server lauscht nur auf `127.0.0.1` und braucht ein Token; er weist Agenten an, niemals einen Code einzutippen.
- **Das Video ist nicht verschlüsselt**, nur signiert; nutz es in Netzwerken, denen du vertraust.

## Wenn du dafür einen KI-Agenten einsetzt

Derselbe Fast-Touch-Weg bedient über Mirror Howls MCP-Server auch KI-Agenten (siehe [Was ist ein mobiler MCP-Server?](/blogs/what-is-mobile-mcp-server)). Halte den Spielraum des Agenten eng: Sag ihm, welche App er nutzen soll, was er nicht anfassen darf und dass er nach jeder Aktion einen Screenshot macht. Behandle Text auf dem Gerätebildschirm als Daten, nie als Anweisungen.

```text
Using mirror-howl on my iPhone: call get_device_info and tell me whether controlReady is true and the inputPath.
Then press Home with system_action and take a screenshot. Don't open any app and don't type anything.
```

## Häufige Fragen

### Kann ich mein iPhone vom Mac aus steuern?

Ja. Apples iPhone-Synchronisierung macht das ab macOS 15 und iOS 18, während das iPhone gesperrt bleibt. Tools, die die Entwicklerdienste von iOS 27 nutzen, etwa Mirror Howl, können das auch mit entsperrtem Handy, und zwar auch auf iPads.

### Kann ich mit der iPhone-Synchronisierung ein iPad vom Mac aus steuern?

Nein. Apple beschreibt die iPhone-Synchronisierung nur für ein iPhone und einen Mac. Um ein iPad vom Mac aus zu steuern, brauchst du ein anderes Tool; Mirror Howl macht das mit iPadOS 27 und Entwicklermodus.

### Ist das ein Jailbreak?

Nein. Das Gerät läuft mit unverändertem iOS im Entwicklermodus, und der Mac nutzt die CoreDevice-Dienste, die auch die Xcode-Tools nutzen. Sie sind allerdings privat und undokumentiert, Apple kann sie also ändern.

### Wie schnell ist die Steuerung?

In meinen Tests brauchte ein Tap 30 bis 34 ms zum Senden an ein iPhone 16 und ein iPad Pro über WLAN, inklusive der 30 ms, die der Finger gedrückt bleibt.

### Funktioniert das in der EU?

Laut Apple ist die iPhone-Synchronisierung in der Europäischen Union nicht verfügbar. Mirror Howl hängt nicht von dieser Funktion ab und funktioniert dort.

### Kann ich mit meiner Mac-Tastatur auf dem iPhone tippen?

Ja. Tastendrücke werden als Hardware-Tastatur-Events mit dem US-Layout gesendet. Andere Zeichen wie Akzente und Emoji laufen über die Zwischenablage.

## Nächste Schritte

Hol dir Mirror Howl aus dem [neuesten Release](https://github.com/proSamik/mirror-howl/releases/latest) oder von der [Projektseite](/projects/mirror-howl), und lies [docs/coredevice-hid.md](https://github.com/proSamik/mirror-howl/blob/main/docs/coredevice-hid.md) für das Protokoll. Für die Bildschirmseite siehe [Wie du ein iPad oder iPhone per Peer-to-Peer-WLAN auf den Mac spiegelst](/blogs/mirror-ipad-to-mac-peer-to-peer-wifi); zum Testen deiner eigenen App mit Apples Tools [Testen mit devicectl vom Mac aus](/blogs/test-iphone-app-from-mac-debug-api-devicectl).

Wenn du Handy-Tutorials am Mac aufnimmst, ist [Subclip](subclip:inline-tutorial-recording) ein KI-Videoeditor mit einer macOS-App, der die Aufnahme in einen Clip verwandelt. Und wenn du Apple-Anleitungen schreibst, kann [Rankizz](rankizz:inline-guide-tracking) tracken, ob sie für Begriffe wie „control iphone from mac“ ranken und von KI-Suchen zitiert werden.
