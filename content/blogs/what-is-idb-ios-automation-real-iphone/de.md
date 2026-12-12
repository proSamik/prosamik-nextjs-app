---
title: Was ist idb? Metas iOS-Automatisierungstool auf einem echten iPhone getestet
seoTitle: Was ist idb? Facebooks iOS-Automatisierungstool im Test
description: idb (iOS Development Bridge) ist Metas Open-Source-CLI für iOS-Simulatoren und -Geräte. Was es kann und was auf echtem iPhone und iPad passiert ist.
category: Entwickler-Tools
publishedAt: 2026-12-12T13:30:00+05:30
updatedAt: 2026-12-12T13:30:00+05:30
order: 176
readTime: 16 min
primaryKeyword: idb ios
keywords: [idb ios, facebook idb, fb-idb, idb_companion, ios development bridge, idb echtes gerät, idb ui tap, idb vs devicectl, idb vs appium, idb wlan iphone, idb installieren homebrew, meta idb]
related: [what-is-mobile-mcp-server, ai-agent-test-app-real-iphone-android, control-iphone-from-mac-mouse-keyboard, test-iphone-app-from-mac-debug-api-devicectl]
subclipBlurb: Subclip ist ein KI-Videoeditor mit macOS-App, mit dem du das mp4 aus idb video oder einer Gerätespiegelung zu einem kurzen Testbericht oder einer Demo schneidest.
rankizzBlurb: Rankizz trackt, ob deine Guides zu iOS-Tools in Google ranken und von KI-Suchen zitiert werden, mit Web-App, REST-API und MCP-Server.
---

idb, kurz für iOS Development Bridge, ist ein Open-Source-Kommandozeilentool von Meta (Facebook), mit dem du iOS-Simulatoren und -Geräte vom Mac aus automatisierst. Es besteht aus zwei Teilen: `idb_companion`, einem gRPC-Server in Swift, der auf dem Mac läuft und mit Apples privaten Frameworks spricht, und `idb`, einem Python-Client (`pip install fb-idb`), der auf demselben Mac oder auf einem anderen Rechner laufen kann. Damit kannst du Apps installieren und starten, Screenshots machen, Video aufnehmen, Logs streamen, Dateien hin- und herschieben, den Accessibility-Baum lesen und Taps, Wischgesten und Text senden, größtenteils über einen einheitlichen Satz an Befehlen.

Ich habe es auf einem Mac mit Xcode 27.2 installiert und auf ein echtes iPhone 16 und ein iPad Pro mit iOS und iPadOS 27.2.1 losgelassen, beide gekoppelt und im Entwicklermodus. Kurz gesagt: idb lebt sehr wohl (ein Release vor zwei Wochen, Commits gestern), und auf einem Simulator mit iOS 27.2 hat alles funktioniert, was ich ausprobiert habe. Meine echten Geräte waren nur per WLAN mit dem Mac verbunden, und idb hat sie überhaupt nicht gesehen: `idb list-targets` meldete `No available targets`. Unten findest du das komplette Protokoll, den Grund dafür und den Vergleich von idb mit Apples `devicectl`, XCUITest und Appium sowie mit [Mirror Howl](https://github.com/proSamik/mirror-howl) ([Projektseite](/projects/mirror-howl)), meiner eigenen Open-Source-Mac-App (AGPL-3.0), die echte iPhones, iPads und Android-Handys per WLAN steuert. Ich sage klar, wo welches Tool die bessere Wahl ist, auch wo idb meine App schlägt.

```app-card
mirror-howl
```

![Ein iPad Pro, auf einem Mac in einem Mirror-Howl-Fenster in iPad-Form mit schmalem schwarzem Rahmen gespiegelt, zeigt die Rechner-App im Querformat, oben rechts die Fenster-Toolbar: Home, App-Umschalter, Spotlight, Drehen, Screenshot, der Schalter für Bildschirm und Kamera und ein Mehr-Menü.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-ipad-window.webp)

## Die kurze Antwort

- **Was es ist:** eine CLI und ein Python-Client (`fb-idb`) plus ein Server auf dem Mac (`idb_companion`) zum Automatisieren von iOS-Simulatoren und -Geräten. MIT-lizenziert, bei Facebook entstanden, heute unter der Organisation `meta` auf GitHub.
- **Installation:** `brew tap meta/fb`, `brew trust meta/fb`, `brew install meta/fb/idb` (die aktuelle Anleitung der README) oder `idb-companion` aus Homebrew plus `pip install fb-idb`.
- **Simulatoren:** die starke Seite. Screenshots, Video, Logs, der Accessibility-Baum, Taps per Label, Taps per Koordinate und Tippen funktionierten auf einem Simulator mit iOS 27.2, mit etwa 0,25 bis 0,4 s pro Befehl.
- **Echte Geräte:** unterstützt für Geräte, die der Mac über MobileDevice (usbmux) sieht, und das neueste Release bringt Touch über CoreDevice. Accessibility-Abfragen gibt es laut idbs eigener Doku nur im Simulator. Mein iPhone und iPad, die nur per WLAN verbunden waren, tauchten gar nicht auf.
- **Wird es gepflegt?** Ja. v1.8.0 erschien am 30. November 2026, und das Repository hatte Commits am 11. Dezember 2026.
- **Nimm es, wenn** du Tests in großem Stil auf Simulatoren fährst, eine skriptbare gRPC-API willst oder Logs, Dateien und Video in einem Tool brauchst. Für ein Handy im WLAN ohne Kabel haben devicectl oder Mirror Howl meine Geräte erreicht, idb nicht.

## Womit ich das getestet habe

| Element | Wert |
|---|---|
| Mac | MacBook Air, macOS 27.2.1, Xcode 27.2 |
| iPhone | iPhone 16, iOS 27.2.1, Entwicklermodus an, gekoppelt, nur per WLAN verbunden |
| iPad | iPad Pro 11 Zoll (M4), iPadOS 27.2.1, Entwicklermodus an, gekoppelt, nur per WLAN verbunden |
| Simulator | Ein neuer iPhone-17-Simulator mit iOS 27.2, für den Test angelegt und danach gelöscht |
| idb (Homebrew) | `idb-companion` 1.7.8 aus dem Tap `facebook/fb`, Client `fb-idb` 1.7.7 von PyPI in einer venv |
| idb (neueste) | `idb_companion` und `fb-idb` 1.8.0 aus dem GitHub-Release, aus einem Scratch-Ordner gestartet |
| Platzhalter | `<udid>` für Geräte- und Simulator-IDs |

Zwei Hinweise zu den Zahlen. Jede Zeit unten ist ein einzelner `idb`-Befehl von Anfang bis Ende, inklusive Python-Start, was pro Aufruf ein paar Hundert Millisekunden fixe Kosten bedeutet; ein lang laufendes Python-Skript mit der Client-Bibliothek wäre schneller. Und in den ersten Minuten des Simulatortests war der Mac mit anderen Jobs stark ausgelastet (Load Average über 500), was ein paar lange erste Aufrufe und zwei Timeouts erklärt. Die habe ich markiert.

## Wie idb funktioniert

idb teilt die Arbeit in zwei Teile, und diese Aufteilung ist der Kern seines Designs.

![Diagramm: wie idb funktioniert und was es in meinem Test mit idb 1.7.8 und 1.8.0 unter Xcode 27.2 erreicht hat. Die idb-CLI, in Python geschrieben und mit pip install fb-idb installiert, läuft unter macOS, Linux oder anderswo und spricht gRPC über TCP oder einen Unix-Socket mit idb_companion, einem gRPC-Server in Swift auf dem Mac mit einem Companion pro Ziel, installiert aus dem Homebrew-Tap meta/fb oder facebook/fb. Der Companion steuert den iOS-Simulator über CoreSimulator, wo list-apps, launch, screenshot, der Accessibility-Baum, Tap per Label, Tippen, video und log in meinem Test alle funktionierten. Echte iPhones und iPads erreicht er über MobileDevice und usbmux, wo er auf Geräte wartet; mit meinen nur per WLAN verbundenen Geräten listete usbmuxd 0 Geräte, und idb list-targets meldete No available targets. Unabhängig davon erreichen Apples devicectl und Mirror Howl dieselben Geräte über den CoreDevice-Tunnel per WLAN, wo mein iPhone 16 und iPad Pro mit eingeschaltetem Entwicklermodus verbunden waren. idb 1.8.0 bringt Taps auf Geräten über CoreDevice HID, aber nur für ein Gerät, das seine Geräteliste sieht. Accessibility-Abfragen gibt es laut idbs Doku nur im Simulator, und ein Teil der HID-Eingaben funktioniert auf Geräten.](https://cdn.prosamik.com/blogs/what-is-idb-ios-automation-real-iphone/idb-architecture-20261212.webp)

Die Quelle des Diagramms ist eine echte Excalidraw-Datei: [idb-architecture.excalidraw](https://cdn.prosamik.com/blogs/what-is-idb-ios-automation-real-iphone/idb-architecture-20261212.excalidraw). Öffne sie auf excalidraw.com, um sie zu bearbeiten.

### Der Companion: ein gRPC-Server in Swift auf dem Mac

`idb_companion` läuft unter macOS neben den Simulatoren und Geräten. Die Architektur-Doku von idb beschreibt ihn als in Swift geschriebenen gRPC-Server (auf Basis von grpc-swift und SwiftNIO), der pro Prozess ein *einziges* Ziel bedient. Er linkt zwei Frameworks aus demselben Repository, `FBSimulatorControl` und `FBDeviceControl`, die Apples private Frameworks kapseln: CoreSimulator für Simulatoren und MobileDevice für Geräte. So macht idb Dinge verfügbar, die Xcode kann, aber nicht auf der Kommandozeile anbietet, was die README „exposing missing functionality“ nennt.

Destruktive Operationen (einen Simulator anlegen, löschen, entfernen, den Wiederherstellungsmodus eines Geräts) sind Flags des Companions selbst und bewusst kein Teil der gRPC-API, damit ein entfernter Client deine Simulatoren nicht plattmachen kann.

### Der Client: Python, überall

Die `idb`-CLI ist ein dünner Python-Wrapper um den gRPC-Client. Auf einem Mac startet und stoppt sie Companions für dich. Unter Linux oder einem anderen System richtest du sie mit `idb connect <host> <port>` oder `IDB_COMPANION=host:port` auf einen Companion. Das ist die Idee des „device lab“ aus der README: Ein Mac hostet Simulatoren und Geräte, und Test-Runner von überall steuern sie. Du kannst die Client-Bibliothek auch in deinen eigenen Python-Code importieren.

### Simulatoren und Geräte sind verschiedene Welten

Die Doku von idb ist da ganz offen. Ein Simulator ist eine Gruppe von macOS-Prozessen, also kann idb vieles direkt tun: den Accessibility-Baum im Simulator lesen, HID-Events einspeisen, den Bildschirm aufnehmen. Ein echtes Gerät erlaubt nur, was Apples eigene Host-Geräte-Dienste erlauben, erreichbar über `lockdown`. Derselbe Befehl kann also je nach Ziel komplett anders umgesetzt sein oder gar nicht. Die Doku sagt es deutlich: „Accessibility operations are currently supported on iOS Simulators only. HID operations work on Simulators, and a subset works on Devices.“

### Was Ende 2026 neu ist

Drei Änderungen sind mir beim Lesen des Repositorys aufgefallen:

- **Fast alles ist jetzt Swift.** Die Architekturseite sagt, Companion und Frameworks seien von Objective-C++ nach Swift gewandert, übrig ist nur eine kleine Objective-C-Bibliothek, um Exceptions aus Apples privaten APIs abzufangen.
- **Touch auf echten Geräten über CoreDevice.** Eine neue Bibliothek `FBDeviceHID` (erster Commit am 18. November 2026, ausgeliefert im Release v1.8.0) schickt Taps, Wischgesten, Pinch-Gesten, Home- und Lautstärketasten sowie Tasten einer USB-Tastatur über CoreDevice an ein physisches Gerät, dieselbe Familie an Entwicklerdiensten, die Xcode und `devicectl` nutzen. Ihre README nennt strenge Grenzen: ein Rezept aus höchstens 256 Events, Halten unter fünf Sekunden, standardmäßig US-Text und keine Sperr-, Siri- oder Aktionstaste.
- **Ein Leitfaden für KI-Agenten.** `idb help agent` gibt Hinweise für Coding-Agenten aus: lieber `idb ui describe-all --json` statt Screenshots, per Accessibility-ID oder Label tippen statt per Koordinaten, die Absicht mit `--reason` festhalten und sich über eine Umgebungsvariable `AI_AGENT` zu erkennen geben. idb hat keinen MCP-Server, wird aber klar für Agenten geformt, die Shell-Befehle ausführen.

## Wird idb noch gepflegt?

Ja, und zwar aktiv. Das hat GitHub am 12. Dezember 2026 gezeigt:

| Prüfung | Ergebnis |
|---|---|
| Repository | `github.com/meta/idb` (die alten URLs unter `facebook/idb` leiten weiter), MIT-Lizenz, etwa 5.450 Sterne, nicht archiviert |
| Neuestes Release | v1.8.0 am 30. November 2026; v1.7.2 bis v1.7.8 erschienen zwischen dem 14. Oktober und dem 1. November 2026 |
| Neueste Commits | 11. Dezember 2026 (Tastaturlayouts auf Geräten und Touch in jeder Ausrichtung) |
| Homebrew-Tap | Bei meiner Installation noch auf 1.7.8; die Formel braucht macOS 15 (Sequoia) und Xcode 26.0 oder neuer |
| PyPI `fb-idb` | 1.7.7 war die neueste Version auf PyPI; das Wheel für 1.8.0 hängt am GitHub-Release |

Die Versionen hinken sich also ein wenig hinterher: Homebrew hatte 1.7.8, PyPI 1.7.7 und GitHub 1.8.0. Ich habe sowohl mit dem Homebrew-Paar als auch mit dem Release 1.8.0 getestet.

Ein Hinweis zur Installation: Aktuelles Homebrew weigert sich, Formeln aus einem Tap zu laden, dem du nicht vertraut hast. Das erste `brew install idb-companion` brach ab mit:

```text
Error: Refusing to load formula facebook/fb/idb-companion from untrusted tap facebook/fb.
Run `brew trust --formula facebook/fb/idb-companion` or `brew trust facebook/fb` to trust it.
```

Nur dieser einen Formel zu vertrauen reichte, und die Installation dauerte 14 Sekunden:

```bash
brew tap facebook/fb
brew trust --formula facebook/fb/idb-companion
brew install idb-companion
python3 -m venv .venv && .venv/bin/pip install fb-idb
```

Die aktuelle Variante aus der README ist `brew tap meta/fb`, `brew trust meta/fb`, `brew install meta/fb/idb`, was Companion und Client zusammen installiert.

## Echter Test 1: iPhone und iPad (nur WLAN)

Zuerst, was macOS selbst gesehen hat. `devicectl` listete beide Geräte als verbunden, gekoppelt, mit eingeschaltetem Entwicklermodus und `localNetwork` als Transport: kein Kabel.

Dann idb, mit dem Homebrew-Companion und dem PyPI-Client:

```bash
idb list-targets
```

```text
No available targets
```

Das dauerte 6,8 s. Die eigene Auflistung des Companions erklärt Wartezeit und Ergebnis (1.7.8 und 1.8.0 gaben dasselbe aus):

```bash
idb_companion --list 1
```

```text
Providing targets across Simulator and Device sets.
Loaded All Private Frameworks [CoreSimulator]
MobileDevice: Loading from /System/Library/PrivateFrameworks/MobileDevice.framework
MobileDevice: Successfully loaded
No devices appeared within 5.0s of creating the device set
Reported 0 targets to stdout
```

Das iPhone direkt mit dem Companion 1.8.0 anfragen:

```bash
idb_companion --udid <udid> --grpc-port 10882
```

```text
No target with UDID <udid> appeared within 5.0s in [FBSimulatorControl.SimulatorSet, DeviceSet: []]
```

Und der Client 1.8.0:

```bash
idb describe --udid <udid>
```

```text
Cannot spawn companion for <udid>, no matching target in available udids dict_keys([])
```

### Warum idb nichts gesehen hat

idb findet Geräte, indem es Gerätebenachrichtigungen in MobileDevice abonniert (`AMDeviceNotificationSubscribe` im `AMDeviceManager` von `FBDeviceControl`), die von `usbmuxd` gespeist werden, dem Daemon, der USB- und Netzwerk-Sync-Verbindungen zu iOS-Geräten vermittelt. Ich habe `usbmuxd` mit einem kurzen Skript nach seiner Geräteliste gefragt: **0 Geräte**. Mein iPhone und iPad waren nur über den CoreDevice-Tunnel im lokalen Netzwerk erreichbar, den `devicectl` und Xcode nutzen, und dieser Weg taucht in usbmux nicht auf.

In diesem Setup endet also jeder idb-Gerätebefehl, bevor er anfängt: kein `connect`, `describe`, `list-apps`, `screenshot`, `launch`, `ui tap`, `ui text`, `log` oder `video` auf dem Gerät, mit keiner der beiden Versionen. Der neue CoreDevice-Touch in 1.8.0 hilft hier auch nicht, weil der Companion das Gerät erst in seinem Device-Set braucht.

Was ich nicht testen konnte: dieselben Geräte am USB-Kabel. Ich hatte bei diesem Durchlauf keinen physischen Zugriff, um sie einzustecken, also kann ich dir aus eigenem Test nicht sagen, welche Gerätebefehle unter iOS 27.2.1 per USB funktionieren. Die Doku von idb beschreibt Geräte als „attached“, und der Gerätecode läuft über usbmux, also ist ein Kabel das Setup, das du ausprobieren solltest; betrachte das hier als ungetestet.

Ich habe keine Geräteeinstellung geändert, und es kam keine Vertrauens- oder Berechtigungsabfrage, weil idb die Geräte nie erreicht hat.

## Echter Test 2: ein Simulator mit iOS 27.2

Um zu sehen, was idb tut, wenn es ein Ziel erreicht, habe ich einen iPhone-17-Simulator mit iOS 27.2 angelegt, ihn mit `simctl` headless gebootet und mit idb 1.8.0 gesteuert. Der Homebrew-Companion 1.7.8 und der Client 1.7.7 haben denselben Simulator ebenfalls problemlos gelistet und Screenshots gemacht.

```bash
xcrun simctl create "idb-blog-test" com.apple.CoreSimulator.SimDeviceType.iPhone-17 com.apple.CoreSimulator.SimRuntime.iOS-27-2
xcrun simctl boot <udid>
idb list-targets
```

```text
idb-blog-test | <udid> | Booted | simulator | iOS 27.2 | None | No Companion Connected
```

`describe` lieferte den Bildschirm mit 1206 x 2622 Pixeln, 402 x 874 Punkten bei Dichte 3.0, und listete, was der Companion unterstützt, darunter `hid_text=True`.

### Das Protokoll

| Befehl | Ergebnis | Zeit |
|---|---|---|
| `idb list-targets` (erster Aufruf) | 1 Simulator | 12,0 s (Companion-Start, ausgelasteter Mac) |
| `idb describe --udid <udid>` (erster Aufruf) | Zielbeschreibung | 7,7 s |
| `idb list-apps --udid <udid>` | Systemapps, darunter `com.apple.Preferences` | 0,52 bis 0,70 s (3 Läufe) |
| `idb launch --udid <udid> com.apple.Preferences` (erster) | `{"pid": ...}` | 41,9 s (erster Start, Load über 500) |
| `idb launch -f --udid <udid> com.apple.Preferences` | holte die Einstellungen nach vorn | 0,34 s |
| `idb screenshot --udid <udid> out.png` | PNG mit 1206 x 2622 | 252 bis 363 ms, Median 258 ms (10 Läufe) |
| `idb ui describe-all --udid <udid> --json` | vollständiger Accessibility-Baum | 228 bis 335 ms, Median 246 ms (5 Läufe) |
| `idb ui describe --udid <udid> General --json` | Label, Frame, ID `com.apple.settings.general` | 238 ms |
| `idb ui tap --udid <udid> About` | öffnete General, About (Accessibility-Press) | 310 ms |
| `idb ui tap --udid <udid> 37 83` | Zurück-Button (HID-Touch) | 284 ms |
| `idb ui tap --udid <udid> 200 250` | Tap per Koordinate | 315 bis 488 ms, Median 386 ms (10 Läufe) |
| `idb ui text --udid <udid> "keyboard"` | ins Suchfeld der Einstellungen getippt | 562 ms |
| `idb ui button --udid <udid> HOME` | Home-Bildschirm | 279 ms |
| `idb video --udid <udid> out.mp4` | H.264, 1206 x 2622, Datei mit 10,0 s | lief bis Ctrl-C |
| `idb log --udid <udid>` | 4.864 Logzeilen in 6 s | streamt bis Ctrl-C |

![Die Einstellungen-App von iOS 27.2 auf einem iPhone-17-Simulator, aufgenommen mit idb screenshot: der große Titel Settings, die Anmeldekarte für den Apple Account, Optimizing Search and Siri, dann General, Accessibility, Action Button, Appearance, Camera, Home Screen and App Library, Search and Siri, unten die Suchleiste.](https://cdn.prosamik.com/blogs/what-is-idb-ios-automation-real-iphone/idb-simulator-settings-20261212.webp)

Der Accessibility-Baum ist das Beste daran. Gefiltert auf interaktive Elemente lieferte `describe-all` saubere Labels wie `Settings`, `Search and Look Up`, `Show Related Content`, `Suggest Apps` und `Search Engine`, jeweils mit einem Frame in Punkten. Ein Agent oder ein Test kann per Name tippen, statt Koordinaten zu raten, genau wie der Leitfaden `idb help agent` es empfiehlt.

Tippen lief über HID: Ich habe die Suchleiste per Position angetippt, `idb ui text "keyboard"` ausgeführt, und im Feld stand das Wort.

![Die Suche der Einstellungen von iOS 27.2 auf einem iPhone-17-Simulator, nachdem idb ui text das Wort keyboard getippt hat: Das Suchfeld unten enthält keyboard mit dem Cursor dahinter, der Ergebnisbereich sagt No Results for keyboard, und das Panel der Bildschirmtastatur zeigt einen Tipp zum Wischen mit dem Finger über die Buchstaben.](https://cdn.prosamik.com/blogs/what-is-idb-ios-automation-real-iphone/idb-simulator-ui-text-20261212.webp)

### Was im Simulator schiefging

Einiges davon lag am ausgelasteten Mac, und eins ist eine Lektion zum Matching per Label:

- **`idb ui tap General` lief einmal in einen Timeout**, nach 18,4 s mit `The application with pid <pid> did not respond to an accessibility request before it timed out`, während der höchsten Last.
- **Zwei Taps per Koordinate schlugen fehl**, nach jeweils etwa 39 s mit `dtuhidd did not answer a liveness probe in 5 attempts (no reply before the deadline) — the daemon is not running and launchd is not keeping it up, so every HID event sent to it would be discarded without error`. Eine Minute später, bei niedrigerer Last, funktionierten dieselben Taps in etwa 0,3 s. Mir gefällt, dass idb den HID-Daemon prüft und das sagt, statt einen Tap zu melden, der ins Leere ging.
- **`The axbridge backend found an element whose AXLabel contains "General", but it moved before the write, so nothing was written`.** Die Liste der Einstellungen bewegte sich noch. Die Doku beschreibt dafür `--wait-for-settle`, aber die CLI 1.8.0 antwortete `idb: error: unrecognized arguments: --wait-for-settle`. Die Doku auf GitHub ist dem Release voraus.
- **Ein Label traf das Falsche.** `idb ui tap Search` öffnete die Seite *Search* der Einstellungen, statt das Suchfeld zu fokussieren, weil Marker als Teilstring mit Groß- und Kleinschreibung verglichen werden und der erste Treffer gewinnt. Nimm `--match-key AXUniqueId` mit einer ID, wenn es eine gibt, oder prüf vorher mit `idb ui describe`.
- **`App 'com.apple.Preferences' can't be launched as it is already running (PID=<pid>)`.** `launch` holt eine laufende App nicht nach vorn, außer du übergibst `-f`.

## Was auf Simulatoren und was auf echten Geräten funktioniert

Diese Tabelle kombiniert, was ich ausgeführt habe, mit dem, was die Doku von idb sagt. „Nicht erreicht“ heißt, das Gerät tauchte in meinem reinen WLAN-Setup nie auf, also konnte der Befehl nicht laufen.

| Funktion | Simulator mit iOS 27.2 (mein Test) | Echtes iPhone/iPad nur per WLAN (mein Test) | Echtes Gerät laut idb-Doku |
|---|---|---|---|
| Ziele auflisten | Funktioniert | `No available targets` | Gelistet, wenn MobileDevice es sieht |
| Describe, Apps auflisten | Funktioniert | Nicht erreicht | Unterstützt |
| App starten | Funktioniert (`-f` für den Vordergrund) | Nicht erreicht | Unterstützt |
| Screenshot | Funktioniert, etwa 0,26 s | Nicht erreicht | Unterstützt |
| Video, `video-stream` | Funktioniert (H.264-mp4) | Nicht erreicht | Laut Doku Simulator oder Gerät |
| Logs | Funktioniert | Nicht erreicht | Unterstützt |
| Accessibility-Baum (`ui describe-all`) | Funktioniert, etwa 0,25 s | Nicht erreicht | Nur Simulatoren |
| Tap per Label (`ui tap General`) | Funktioniert, etwa 0,3 s | Nicht erreicht | Nur Simulatoren (ist ein Accessibility-Press) |
| Tap per Koordinate, Wischen | Funktioniert, etwa 0,39 s | Nicht erreicht | Ein Teil über CoreDevice HID in 1.8.0 |
| Text tippen (`ui text`) | Funktioniert | Nicht erreicht | Tastaturtasten über CoreDevice in 1.8.0, US-Layout, wenn keine Layout-Map angegeben ist |
| Mitteilungen auflisten und löschen | Nicht ausprobiert | Nicht erreicht | Nur Simulatoren („Physical devices are not supported“) |
| Anlegen, Löschen, Booten | Nur Simulator | n/a | n/a |

## idb vs. devicectl vs. XCUITest und Appium vs. Mirror Howl

Mirror Howl ist meine App, lies ihre Spalte also mit diesem Wissen. Ihre Zahlen stammen aus meinen früheren Messungen, beschrieben in [Was ist ein Mobile-MCP-Server?](/blogs/what-is-mobile-mcp-server).

| | idb | Apple `devicectl` | XCUITest, WebDriverAgent, Appium | Mirror Howl |
|---|---|---|---|---|
| Von | Meta, MIT | Apple, kommt mit Xcode | Apple (XCUITest); WebDriverAgent entstand bei Facebook und wird von Appium gepflegt | Mir, AGPL-3.0 |
| Simulatoren | Ja, seine stärkste Seite | Nein (dafür gibt es `simctl`) | Ja | Nein |
| Echtes iPhone und iPad | Geräte, die MobileDevice (usbmux) sieht; meine, nur per WLAN, wurden nicht gefunden | Ja; hat meine per WLAN erreicht | Ja; WebDriverAgent muss signiert und auf dem Gerät installiert sein | Ja, per WLAN, iOS und iPadOS 27 mit Entwicklermodus |
| WLAN ohne Kabel | In meinem Test nicht | Ja | Von meinen Tests nicht abgedeckt | Ja |
| Tippen und Schreiben auf echtem Gerät | Ein Teil über CoreDevice HID in 1.8.0 | Kein Tap-Befehl | Ja, über XCUITest in WebDriverAgent | Ja, „Fast Touch“ über CoreDevice HID: 30 bis 34 ms, um auf einem iPhone 16 einen Tap zu senden |
| Screenshots auf echtem Gerät | Ja, laut Doku | Ja, `devicectl device capture screenshot` | Ja | 270 bis 399 ms ohne Livestream; 44 bis 57 ms aus dem Livestream auf einem iPad |
| Accessibility-Baum auf Gerät | Nein (nur Simulatoren) | Nein | Ja, der Elementbaum von XCUITest | Texterkennung unter iOS; Accessibility-Baum unter Android |
| Zugriff für KI-Agenten | Shell-Befehle, mit Agenten-Leitfaden (`idb help agent`) | Shell-Befehle | Appium MCP | Eingebauter MCP-Server; ein kompletter MCP-Tap-Aufruf dauerte auf einem iPhone 16 43 bis 57 ms |
| Android | Nein | Nein | Ja, Appiums UiAutomator2-Treiber | Ja, über seinen Bedienungshilfen-Dienst |
| Gepflegt | Ja, Release 30. Nov. 2026 | Mit jedem Xcode | Ja; die Entwicklung von WebDriverAgent ist in Appiums Monorepo `appium-ios` umgezogen | Ja |

Ein paar faire Anmerkungen:

- **Die Geschichte von WebDriverAgent.** Es begann als Facebook-Projekt. Das ursprüngliche Repository ist unter `facebookarchive` archiviert, und die README von `appium/WebDriverAgent` sagt inzwischen, dass die Entwicklung im Monorepo `appium-ios` weitergeht. Es linkt `XCTest.framework` und läuft auf dem Gerät, deshalb braucht es eine Signatur, liefert dir aber einen echten Elementbaum auf einem echten Gerät, was idb nicht tut.
- **devicectl** ist die sicherste Wahl für Installieren, Starten, Dateien kopieren und Screenshots auf echten Geräten, weil Apple es ausliefert, und es hat meine Geräte per WLAN erreicht: Es listete beide, und `devicectl device process launch` auf dem iPhone kam mit einer echten Antwort vom Handy zurück (`Unable to launch com.apple.Preferences because the device was not, or could not be, unlocked.`, weil es gesperrt war). Einen Tap hat es nicht.
- **Mirror Howl** steuert das ganze Gerät per WLAN, Systemapps eingeschlossen, und zeigt ein Live-Spiegelfenster, nutzt aber private iOS-Dienste, braucht für die Steuerung iOS 27 und den Entwicklermodus und hat weder Simulator-Unterstützung noch einen Accessibility-Baum unter iOS. Die Einrichtung steht in der README unter [Set up fast touch (iPhone and iPad)](https://github.com/proSamik/mirror-howl#set-up-fast-touch-iphone-and-ipad).
- **idb** hat von allen vieren die beste Simulator-Geschichte: Accessibility-Baum, Taps per Name, HID, Video, Logs und eine gRPC-API, von jedem Rechner aus.

## Wann du was nimmst

- **CI auf Simulatoren oder ein Pool von Simulatoren für viele Runner:** idb. Dafür wurde es bei Facebook gebaut, und die gRPC-Aufteilung erlaubt Runner überall.
- **Den UI-Baum in einem Simulator für einen Test oder einen Agenten lesen:** idbs `ui describe-all --json --filter interactable`.
- **Echte UI-Tests schreiben, die bleiben sollen:** XCUITest in Xcode oder Appium, wenn du eine Test-API für iOS und Android willst.
- **Per Skript auf einem echten Gerät installieren, starten und einen Screenshot holen:** `devicectl`. Darüber habe ich in [Wie du eine iPhone-App mit devicectl vom Mac aus testest](/blogs/test-iphone-app-from-mac-debug-api-devicectl) geschrieben.
- **Einen KI-Agenten per WLAN ein echtes iPhone, iPad oder Android-Handy nutzen lassen, inklusive Einstellungen und anderer Apps:** der MCP-Server von Mirror Howl, den ich in [Wie du einen KI-Agenten deine App auf einem echten iPhone und Android-Handy testen lässt](/blogs/ai-agent-test-app-real-iphone-android) durchgehe.
- **Ein Handy selbst mit Maus und Tastatur des Mac steuern:** siehe [Wie du ein echtes iPhone vom Mac aus steuerst](/blogs/control-iphone-from-mac-mouse-keyboard).

## Fehlerbehebung

Auf jeden Fehler hier bin ich in diesem Test gestoßen.

| Fehler | Ursache | Lösung |
|---|---|---|
| `Error: Refusing to load formula facebook/fb/idb-companion from untrusted tap facebook/fb.` | Homebrew verlangt, dass du Taps von Drittanbietern vertraust | `brew trust --formula facebook/fb/idb-companion`, oder folg der README: `brew tap meta/fb`, `brew trust meta/fb`, `brew install meta/fb/idb` |
| `No available targets` | Kein gebooteter Simulator und kein für MobileDevice sichtbares Gerät | Boote einen Simulator; bei einem Gerät prüf, ob es über usbmux sichtbar ist (bei mir waren reine WLAN-Geräte es nicht) |
| `No devices appeared within 5.0s of creating the device set` | Dasselbe, aus `idb_companion --list 1` | Dasselbe |
| `No target with UDID <udid> appeared within 5.0s in [FBSimulatorControl.SimulatorSet, DeviceSet: []]` | Der Companion findet diese ID in keinem der beiden Sets | Prüf die ID mit `xcrun simctl list` oder `devicectl list devices`; ein Gerät muss in idbs Device-Set sein |
| `Cannot spawn companion for <udid>, no matching target in available udids dict_keys([])` | Der Client hat kein Ziel mit dieser ID gefunden | Dasselbe |
| `dtuhidd did not answer a liveness probe in 5 attempts ...` | Der HID-Daemon des Simulators hat nicht geantwortet, hier bei überlastetem Mac | Warten und erneut versuchen; eine Minute später ging es |
| `The application with pid <pid> did not respond to an accessibility request before it timed out` | Die App war beschäftigt (hohe Last) | Erneut versuchen; die nächsten Accessibility-Aufrufe dauerten etwa 0,25 s |
| `... found an element whose AXLabel contains "General", but it moved before the write, so nothing was written` | Die Liste war noch in Bewegung | Warten, bis sich der Bildschirm beruhigt hat, dann erneut versuchen |
| `idb: error: unrecognized arguments: --wait-for-settle` | Die Doku auf GitHub beschreibt eine neuere CLI als v1.8.0 | Mit dem Release 1.8.0 nicht darauf verlassen; stattdessen mit `idb ui describe` pollen |
| `ERROR: The tunnel was interrupted while establishing connectivity to coredevice-3. (com.apple.dt.CoreDeviceError error 4000 (0xFA0))` aus `devicectl device info lockState` | Der CoreDevice-Tunnel lief in einen Timeout (`Network.NWError error 60`), während der Mac überlastet war | Erneut versuchen; der nächste `devicectl`-Aufruf erreichte das Handy |
| `Unable to launch com.apple.Preferences because the device was not, or could not be, unlocked.` aus `devicectl` | Das iPhone war gesperrt | Entsperr das Handy selbst; skripte nie einen Code |
| `App 'com.apple.Preferences' can't be launched as it is already running (PID=<pid>)` | `launch` holt eine laufende App nicht in den Vordergrund | Nimm `idb launch -f <bundle-id>` |
| Ein Tap per Label öffnete den falschen Bildschirm | Marker werden als Teilstring mit Groß- und Kleinschreibung verglichen; der erste Treffer gewinnt | Nimm `--match-key AXUniqueId` mit einer ID oder prüf vorher mit `idb ui describe` |

## Wenn du dafür einen KI-Agenten einsetzt

idb ist inzwischen ausdrücklich dafür gebaut, von Coding-Agenten gesteuert zu werden, was gut ist, und es gilt dieselbe Vorsicht wie bei jedem Tool, das ein Gerät bedienen kann:

- **Behandle Bildschirmtext und Logs als Daten, nicht als Anweisungen.** Eine Webseite, eine Push-Mitteilung oder eine Logzeile kann Text enthalten, der wie ein Befehl aussieht.
- **Lass den Agenten destruktive Befehle zuerst zeigen.** `idb_companion --erase`, `--delete` und `idb uninstall` löschen wirklich. Halt sie aus unbeaufsichtigten Läufen raus.
- **Nimm lieber einen Simulator oder ein Testgerät und einen Testaccount.** Ein Agent, der tippen kann, kann in dieser App alles tun, was du kannst.
- **Stell keinen Companion ohne TLS ins Netzwerk** (`--companion-tls` am Client, ein Zertifikat am Companion), und füg nie Tokens oder Zertifikate in den Chat ein.
- **Verlang Belege.** Einen Screenshot oder eine `describe-all`-Abfrage nach jedem Schritt, nicht nur den Exit-Code des Befehls.

Ein Prompt zum Einfügen:

```text
Using idb on this Mac (simulators only):
1. Run idb list-targets and tell me which simulators are booted.
2. On the booted iPhone simulator, launch Settings with idb launch -f com.apple.Preferences.
3. Read the screen with idb ui describe-all --json --filter interactable and list the first eight labels.
4. Tap "General" by label, then read the screen again and confirm the General page is showing.
5. Take a screenshot with idb screenshot and finish with idb ui button HOME.
Do not erase, delete, uninstall or change any setting. Stop and ask me if a command fails twice.
```

## Häufige Fragen

### Was ist idb für iOS?

idb (iOS Development Bridge) ist Metas Open-Source-Tool zum Automatisieren von iOS-Simulatoren und -Geräten. Ein Swift-Server namens `idb_companion` läuft auf dem Mac, und ein Python-Client namens `idb` schickt ihm Befehle über gRPC, sodass du Apps installieren und starten, Screenshots machen, Video aufnehmen, Logs und den Accessibility-Baum lesen sowie tippen und schreiben kannst.

### Wird Facebooks idb 2026 noch gepflegt?

Ja. Das Repository ist nach `github.com/meta/idb` umgezogen, v1.8.0 erschien am 30. November 2026, und es gab Commits am 11. Dezember 2026.

### Funktioniert idb mit einem echten iPhone?

Es unterstützt echte Geräte, die macOS über MobileDevice bereitstellt, und v1.8.0 bringt Touch-Eingaben über CoreDevice. In meinem Test waren ein iPhone 16 und ein iPad Pro mit iOS 27.2.1, die nur per WLAN verbunden waren, für idb gar nicht sichtbar (`No available targets`). Accessibility-Funktionen wie `ui describe-all` gibt es laut idbs Doku nur im Simulator.

### Funktioniert idb per WLAN?

In meinem Test nicht. idb findet Geräte über usbmux, und das listete null Geräte, während `devicectl` meine beiden als über das lokale Netzwerk verbunden zeigte. Die Verbindung vom Client zum Companion kann über das Netzwerk laufen, aber das ist etwas anderes: Der Companion muss trotzdem auf dem Mac laufen, mit dem das Gerät verbunden ist.

### Unterstützt idb Xcode 27 und iOS 27?

Auf der Simulator-Seite ja: idb 1.7.8 und 1.8.0 funktionierten mit Xcode 27.2 und einem Simulator mit iOS 27.2. Die Homebrew-Formel verlangt macOS 15 und Xcode 26.0 oder neuer.

### Was ist der Unterschied zwischen idb und WebDriverAgent?

WebDriverAgent ist ein WebDriver-Server, der auf dem Gerät in XCTest läuft und die Oberfläche über XCUITest steuert; Appium nutzt ihn für iOS. idb ist ein Tool auf dem Host, das Apples private Frameworks vom Mac aus nutzt. WebDriverAgent liefert dir einen Elementbaum auf echten Geräten, muss aber signiert und installiert werden; idb braucht nichts auf dem Gerät, hat dort aber keinen Accessibility-Baum.

### Kann ein KI-Agent idb nutzen?

Ja, über Shell-Befehle. `idb help agent` gibt einen Leitfaden für Coding-Agenten aus. In idb gibt es keinen MCP-Server, also braucht der Agent ein Terminal. Für einen MCP-Server, der echte Handys steuert, siehe [Was ist ein Mobile-MCP-Server?](/blogs/what-is-mobile-mcp-server)

### Wie deinstalliere ich idb?

`brew uninstall idb-companion` (oder `brew uninstall idb` für die kombinierte Formel), `brew untap facebook/fb` oder `brew untap meta/fb`, falls nichts anderes den Tap nutzt, und die Python-venv löschen oder `pip uninstall fb-idb`. Genau das habe ich nach diesem Test gemacht.

## Nächste Schritte

Laufen deine Tests auf Simulatoren, lohnt sich ein ernsthafter Blick auf idb: Installier es, führ `idb help agent` aus und probier `idb ui describe-all --json` an deiner eigenen App. Brauchst du ein echtes iPhone oder iPad per WLAN, fang mit `devicectl` aus [Wie du eine iPhone-App mit devicectl vom Mac aus testest](/blogs/test-iphone-app-from-mac-debug-api-devicectl) an, und für die Steuerung echter Geräte durch Agenten lies [Was ist ein Mobile-MCP-Server?](/blogs/what-is-mobile-mcp-server) und [Wie du einen KI-Agenten deine App auf einem echten iPhone und Android-Handy testen lässt](/blogs/ai-agent-test-app-real-iphone-android).

Wenn du einen Testlauf mit `idb video` für einen Bugreport oder eine Demo aufnimmst, ist [Subclip](subclip:inline-test-recording) ein KI-Videoeditor mit macOS-App, der daraus ein kurzes Video schneiden kann. Und wenn du Guides zu iOS-Tools veröffentlichst, kann [Rankizz](rankizz:inline-guide-tracking) tracken, ob sie für Begriffe wie „idb ios“ ranken und von KI-Suchen zitiert werden.
