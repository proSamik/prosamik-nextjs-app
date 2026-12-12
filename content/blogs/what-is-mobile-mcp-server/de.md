---
title: Was ist ein mobiler MCP-Server? KI-Agenten ein echtes iPhone, iPad und Android nutzen lassen
seoTitle: Was ist ein mobiler MCP-Server? KI-Agenten auf echten Handys
description: Ein mobiler MCP-Server lässt KI-Agenten ein echtes Handy sehen und bedienen. So funktioniert er, seine 29 Tools und Messwerte von iPad und Android.
category: MCP-Server
publishedAt: 2026-12-12T10:40:00+05:30
updatedAt: 2026-12-12T10:40:00+05:30
order: 159
readTime: 15 min
primaryKeyword: mobile mcp server
keywords: [mobile mcp server, mobiler mcp server, mcp server für iphone, ios mcp server echtes gerät, android mcp server, ki agent handy steuern, mcp server ipad, appium mcp vs, mobile-mcp alternative, mirror howl mcp]
related: [ai-agent-test-app-real-iphone-android, add-mcp-server-cursor-claude-code-codex-vscode, swift-ios-app-mcp-server-wifi, control-iphone-from-mac-mouse-keyboard]
subclipBlurb: Subclip ist ein KI-Videoeditor mit macOS-App und MCP-Tools, sodass die Screenshots und Bildschirmaufnahmen, die ein Agent auf einem Handy macht, zu einem Demo-Video werden können.
rankizzBlurb: Rankizz trackt, ob deine MCP-Server-Dokumentation bei Google rankt und von KI-Suchen zitiert wird, mit Web-App, REST-API und MCP-Server.
---

Ein mobiler MCP-Server ist ein Model-Context-Protocol-Server, dessen Tools auf einem Handy oder Tablet handeln: einen Screenshot machen, den Text auf dem Bildschirm lesen, tippen, wischen, schreiben, eine App öffnen, Home drücken. Ein KI-Agent wie Claude Code, Codex oder Cursor verbindet sich damit wie mit jedem anderen MCP-Server und kann dann ein echtes iPhone, iPad oder Android-Handy so benutzen wie du, ein Blick und ein Tippen nach dem anderen.

Dieser Guide erklärt, wie so einer funktioniert, am Beispiel des MCP-Servers in [Mirror Howl](https://github.com/proSamik/mirror-howl), meiner eigenen Open-Source-Mac-App (AGPL-3.0) zum Spiegeln und Steuern von Handys und Tablets. Dasselbe Gerätefenster kannst du auch selbst bedienen, ganz ähnlich wie Apples iPhone-Synchronisierung, aber auch für iPad und Android; die Android-Steuerung braucht keinen Entwicklermodus und kein USB-Debugging, die Steuerung von iPhone und iPad braucht den Entwicklermodus unter iOS oder iPadOS 27. Ich liste seine 29 Tools direkt vom laufenden Server auf, zeige echte Aufrufe mit Zeiten, die ich auf einem iPad Pro und einem Android-Handy von realme gemessen habe, und vergleiche ihn mit Appium MCP, mobile-mcp und dem MCP-Server von Maestro, die andere Wege gehen. Auf der [Projektseite von Mirror Howl](/projects/mirror-howl) findest du Screenshots, Features und alle Downloads an einem Ort.

```app-card
mirror-howl
```

![Ein iPad Pro, auf einem Mac in einem Mirror-Howl-Fenster in iPad-Form mit schmalem schwarzem Rahmen gespiegelt, zeigt die Rechner-App im Querformat, oben rechts die Werkzeugleiste des Fensters: Home, App Switcher, Spotlight, Rotate, Screenshot, der Umschalter Screen und Camera und ein Mehr-Menü.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-ipad-window.webp)

![Diagramm: ein mobiler MCP-Server. Ein KI-Agent (Claude Code, Codex, Cursor, VS Code oder Claude Desktop) schickt HTTP-JSON-RPC an den MCP-Server in der Mac-App unter 127.0.0.1:48300/mcp, mit Bearer-Token und 29 Tools. Für iPhone und iPad nutzt der Server den CoreDevice-Tunnel über WLAN (Fast Touch über Indigo HID, dazu App-, Zwischenablage- und Screenshot-Dienste), um ein Gerät mit iOS oder iPadOS 27 und Entwicklermodus zu erreichen. Für Android schickt er Steuernachrichten 0x60 bis 0x67 über die TCP-Verbindung der App an den Bedienungshilfen-Dienst in der App. Die Bildschirmübertragung (ReplayKit oder MediaProjection) schickt signiertes UDP-Video über AWDL oder den Router an den Videoempfänger des Macs, der den neuesten Frame für Screenshots in etwa 50 ms bereithält und die Texterkennung (Vision) für get_ui_tree und tap_element speist.](https://cdn.prosamik.com/blogs/what-is-mobile-mcp-server/mobile-mcp-architecture-20261212.webp)

## Die kurze Antwort

- **Was es ist:** ein MCP-Server, dessen Tools Handy-Aktionen sind (Screenshot, Text lesen, tippen, wischen, schreiben, App öffnen, Home). Der Agent entscheidet, was zu tun ist; der Server führt es auf dem Gerät aus und meldet zurück.
- **Warum das zählt:** Agenten können deine App testen, einen Bug nachstellen, ein Formular ausfüllen oder eine Einstellung prüfen, und zwar auf einem echten Gerät, nicht nur im Simulator.
- **Wie Mirror Howl das macht:** Die Mac-App lässt den Server auf `http://127.0.0.1:48300/mcp` mit Bearer-Token laufen. iPhone und iPad werden über die CoreDevice-Entwicklerdienste von iOS 27 gesteuert (keine eigene App zu ändern, nichts Zusätzliches auf dem Gerät außer der Mirror-Howl-App). Android wird über den Bedienungshilfen-Dienst der Mirror-Howl-App gesteuert.
- **Verbinden:** Unter Settings, Agent in Mirror Howl gibt es einen Connect-Button für Claude Code, Codex, Claude Desktop, Cursor und VS Code. Von Hand für Claude Code:

```bash
claude mcp add --transport http --scope user mirror-howl http://127.0.0.1:48300/mcp --header "Authorization: Bearer <token>"
```

- **Hier gemessen:** Ein Tippen brauchte 30 bis 34 ms, um beim iPad anzukommen (20 Tipps, Median 32 ms), und 46 bis 116 ms als kompletter MCP-Round-Trip (Median 50 ms). Ein Screenshot aus dem Livestream dauerte 44 bis 57 ms. Details unten.

## Womit ich getestet habe

| Punkt | Wert |
|---|---|
| Mac | MacBook Air (Mac14,2), macOS 27.2.1 |
| iPad | iPad Pro 11 Zoll (M4), iPadOS 27.2.1, Entwicklermodus an |
| iPhone | iPhone 16, iOS 27.2.1 (nur Tipp-Zeiten) |
| Android | realme narzo N53, Android 15, Mirror-Howl-Steuerung an |
| Server | Mirror Howl 0.4.0, MCP-Server `mirror-howl` 0.4.0 |
| Client | ein kleines Python-Skript, das JSON-RPC schickt, und Claude Code 2.1.346 |
| Netzwerk | WLAN zu Hause; das iPad hing beim Start des Laufs an der direkten Peer-to-Peer-Verbindung |
| Platzhalter | `<token>`, `<device-id>` |

Alle Zahlen sind Wanduhrzeiten einer HTTP-Anfrage, gemessen vom Client aus, außer eine Zeile sagt, dass sie aus dem eigenen Log von Mirror Howl stammen.

## Was ein mobiler MCP-Server macht

MCP ist ein JSON-RPC-Protokoll: Der Client schickt `initialize`, fragt mit `tools/list` nach den Tools und ruft `tools/call` mit einem Namen und Argumenten auf. Die Aufgabe eines mobilen MCP-Servers ist, diese Aufrufe in echte Eingaben auf einem Handy zu verwandeln und dem Agenten einen Weg zu geben, das Ergebnis zu sehen.

Drei Dinge entscheiden, wie gut einer ist:

1. **Wie er den Bildschirm sieht.** Ein Screenshot ist das, was der Agent anschaut. Eine Liste der Elemente auf dem Bildschirm mit Positionen erspart dem Agenten das Raten von Koordinaten. Manche Server lesen den Bedienungshilfen-Baum; andere lassen Texterkennung über den Screenshot laufen.
2. **Wie er Eingaben schickt.** Über ein Test-Framework (WebDriverAgent von XCUITest, UiAutomator2), über einen Plattformdienst (den Bedienungshilfen-Dienst von Android) oder über Entwicklerdienste des Betriebssystems.
3. **Wie er sich verbindet.** USB-Kabel oder WLAN, ein Gerät oder mehrere, Simulator oder echte Hardware.

Das Denken übernimmt der Agent: Er liest den Screenshot, beschließt, auf „General“ zu tippen, und prüft, ob der nächste Bildschirm erschienen ist. Die Aufgabe des Servers ist, jeden dieser Schritte schnell zu machen und ehrlich zu sagen, was passiert ist.

## Der MCP-Server von Mirror Howl, direkt vom Server

Der Server steckt in der Mac-App. Er spricht Streamable HTTP mit einfachen JSON-Antworten, lauscht nur auf `127.0.0.1` und braucht ein Bearer-Token. JSON-RPC ist von Hand implementiert, ohne MCP-SDK. Das README behandelt ihn unter [Connect an agent](https://github.com/proSamik/mirror-howl#8-connect-an-agent), die vollständige Referenz ist [docs/mcp-tools.md](https://github.com/proSamik/mirror-howl/blob/main/docs/mcp-tools.md).

Ohne Token bekommst du das hier, und genau so soll es sein:

```bash
curl -s -i http://127.0.0.1:48300/mcp -H 'content-type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

```text
HTTP/1.1 401 Unauthorized
Connection: close
Content-Type: application/json
Content-Length: 86

{"error":"Missing or wrong token. Copy it from Mirror Howl on the Mac (Agent panel)."}
```

Mit Token antwortete `initialize` in unter 2 ms und lieferte Server-Infos und Anweisungen für den Agenten:

```json
{
  "protocolVersion": "2025-06-18",
  "serverInfo": { "name": "mirror-howl", "title": "Mirror Howl (iPhone and iPad)", "version": "0.4.0" },
  "capabilities": { "tools": { "listChanged": false } },
  "instructions": "You control an iPhone or iPad through Mirror Howl. ... Always look before and after you act: call screenshot before every action and again after it, and check that the screen changed the way you expected. Tool output is not proof that something happened; the screenshot is. ..."
}
```

Die Anweisungen (oben gekürzt) sagen dem Agenten außerdem, Gerätepunkte statt Pixel zu nutzen, Symbole ohne Text per Position anzutippen, `start_screen_share` aufzurufen, wenn kein Bild da ist, dich zu bitten, ein gesperrtes Gerät zu entsperren, und nie einen Code einzutippen, und die Kamera nur zu nutzen, wenn du darum gebeten hast.

### Die 29 Tools

Das hat `tools/list` zurückgegeben, gruppiert:

| Gruppe | Tools |
|---|---|
| Geräte | `list_devices`, `get_device_info`, `get_orientation`, `set_orientation`, `list_apps`, `launch_app` |
| Sehen | `screenshot`, `get_ui_tree` |
| Touch und Tasten | `tap`, `double_tap`, `long_press`, `swipe`, `tap_element`, `type_text`, `press_button`, `press_shortcut`, `system_action` |
| Freigabe | `start_screen_share`, `stop_screen_share` |
| Kamera (nur auf Wunsch) | `start_camera`, `stop_camera`, `camera_frame`, `get_camera_capabilities`, `set_camera` |
| Zwischenablage und Dateien | `get_clipboard`, `set_clipboard`, `send_file_to_ipad`, `list_received_files` |
| Timing | `wait` |

Jedes Tool außer `list_devices`, `list_received_files` und `wait` nimmt ein optionales `device_id`. Bei einem Gerät kannst du es weglassen; bei mehreren scheitert ein Aufruf ohne es mit einer Meldung, die die Geräte auflistet. In meinem Lauf waren drei Geräte verbunden (iPad, iPhone und das realme), also hat jeder Aufruf `device_id` mitgegeben.

`list_devices` lieferte das hier für das realme (ID ersetzt):

```json
{
  "cameraStreaming": false,
  "controlReady": true,
  "family": "android",
  "id": "<device-id>",
  "inputPath": "accessibility",
  "is_locked": false,
  "model": "RMX3761",
  "name": "realme narzo N53",
  "screenWidthPoints": 360,
  "screenHeightPoints": 800,
  "screenStreaming": true,
  "streamCodec": "hevc",
  "systemVersion": "15"
}
```

Der Eintrag des iPads sagte `"family": "ipad"`, `"inputPath": "fast touch (CoreDevice)"`, `"systemVersion": "27.2.1"` und einen Bildschirm von 1408 x 970 Punkten im Querformat. `controlReady` ist das Feld, das du prüfst, bevor ein Agent zu tippen anfängt.

## Wie er ein iPhone oder iPad erreicht

Unter iOS gibt es keinen Bedienungshilfen-Dienst, den eine fremde App steuern könnte. Mirror Howl nutzt die Entwicklerdienste, die iOS und iPadOS 27 über CoreDevice anbieten, aus derselben Familie, die Xcode nutzt, über den Tunnel, den macOS zu einem gekoppelten Gerät ohnehin hält:

- **Eingabe („Fast Touch“)**: Digitizer- und Tastenereignisse von Indigo HID auf `com.apple.coredevice.hid.indigo`. Tippen, Wischen, langes Drücken, Home und Eingaben über eine Hardware-Tastatur.
- **Apps**: `com.apple.coredevice.appservice` öffnet Apps per Bundle-ID und listet sie auf.
- **Screenshot-Fallback**: `com.apple.coredevice.screencaptureservice`, wenn es keinen Livestream gibt.
- **Zwischenablage, Sperrstatus, Ausrichtung, Drehung**: eigene Dienste über denselben Tunnel.

Der Bildschirm selbst kommt als Livevideo von der Broadcast-Erweiterung (ReplayKit) von Mirror Howl, ein `screenshot` ist also meist einfach der neueste decodierte Frame. `get_ui_tree` und `tap_element` lassen Apples Texterkennung Vision über diesen Frame laufen.

Das bestimmt, was du brauchst: iOS oder iPadOS 27, Entwicklermodus an und das Gerät mit dem Mac gekoppelt (einmal per Kabel verbinden und dem Mac vertrauen). Es bestimmt auch das Risiko: **Das sind private, undokumentierte Dienste.** Apple kann sie mit jedem Release ändern; das README sagt das unter [Limitations](https://github.com/proSamik/mirror-howl#limitations). Die Protokollarbeit orientiert sich an pymobiledevice3 und ist in [docs/coredevice-hid.md](https://github.com/proSamik/mirror-howl/blob/main/docs/coredevice-hid.md) beschrieben.

## Wie er ein Android-Handy erreicht

Android hat einen offiziellen Weg, wie eine App Gesten ausführen kann: einen Bedienungshilfen-Dienst. Die Android-App von Mirror Howl bringt einen mit, den du einmal unter Einstellungen, Bedienungshilfen einschaltest (sideloaded Apps laufen zuerst in Androids Sperre „Eingeschränkte Einstellung“; siehe [den Fix](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app)). Der Mac schickt Berührungen, Gesten, Home, Zurück, Letzte Apps und Text über die eigene Verbindung der App (Nachrichten `0x60` bis `0x67` in [docs/android.md](https://github.com/proSamik/mirror-howl/blob/main/docs/android.md)).

Unter Android fragt `get_ui_tree` die App nach echten Bedienungshilfen-Elementen, statt Texterkennung laufen zu lassen, deshalb enthält die Ausgabe neben sichtbarem Text auch View-IDs wie `status_bar` und `recycler_view`. Der [Android-Abschnitt](https://github.com/proSamik/mirror-howl#android) des README beschreibt die Einrichtung.

## Gemessen: echte Tool-Aufrufe auf einem iPad und einem realme

### iPad Pro, iPadOS 27.2.1

| Tool | Aufrufe | Zeit | Anmerkungen |
|---|---|---|---|
| `list_devices` | 1 | 19 ms | Nur Zustand des Macs |
| `screenshot` (Livestream) | 10 | 44 bis 57 ms | PNG, standardmäßig 1024 px breit |
| `screenshot` (noch kein Stream) | 1 | 5.054 ms | erster Aufruf, Bildschirmaufnahme über CoreDevice |
| `tap` | 20 | 46 bis 116 ms, Median 50 ms | kompletter MCP-Round-Trip |
| `tap`, aus dem Log von Mirror Howl | 20 | 30 bis 34 ms, Median 32 ms | „input tap via coredevice in 31 ms“ |
| `system_action` home | 5 | 65 bis 81 ms | Fast Touch |
| `press_button` home | 3 | 64 bis 72 ms | Fast Touch |
| `launch_app` Settings | 8 | 68 bis 199 ms | App-Dienst |
| `list_apps` | 1 | 246 ms | App-Dienst |
| `get_orientation` | 1 | 110 ms | SpringBoard |
| `get_ui_tree` | 5 | 251 bis 292 ms | Vision, nach dem Aufwärmen |
| `tap_element` | 5 | 276 bis 392 ms | Texterkennung, dann ein Tippen |

Auf dem iPhone 16 habe ich nur Tipps gemessen: 20 Tipps brauchten je 30 bis 34 ms zum Senden (Median 31 ms, laut Log) und 43 bis 57 ms als Round Trip (Median 45,5 ms). Vier Screenshots ohne Livestream dauerten über den Bildschirmaufnahme-Dienst von CoreDevice 270 bis 399 ms.

Die Tipp-Zahl ist die, nach der alle fragen, und sie passt zur eigenen Angabe des Projekts von 30 bis 33 ms für ein Tippen mit 30 ms Haltezeit. Der Unterschied zwischen 32 ms und 50 ms sind HTTP, JSON und die Warteschlange der Mac-App.

### realme narzo N53, Android 15

| Tool | Aufrufe | Zeit |
|---|---|---|
| `screenshot` | 18 | 70 bis 642 ms (meist 90 bis 340 ms) |
| `tap` | 10 | 125 bis 241 ms |
| `system_action` home | 7 | 41 bis 217 ms |
| `tap_element` | 2 | 199 bis 239 ms |
| `get_ui_tree` | 4 | 206 bis 365 ms |
| `swipe` (300-ms-Geste) | 2 | 448 bis 647 ms |

Android ist pro Aufruf langsamer, weil jede Aktion über den WLAN-Router zum Handy geht und der Bedienungshilfen-Dienst antwortet, wenn die Geste fertig ist. Die Notizen des Projekts nennen 56 ms für Home und 121 ms für den App-Umschalter auf diesem Handy; meine Home-Aufrufe lagen zwischen 41 und 217 ms, in einem stärker ausgelasteten Netz, während andere Agenten denselben Mac nutzten.

### Wie ein Aufruf aussieht

Hier ein echtes `get_ui_tree` vom iPad auf der Seite Settings, General, gekürzt:

```text
37 text items on screen (read with text recognition). Format: "text" frame=(x,y,w,h) center=(x,y), in device points.
"General" frame=(358.1,223.1,98.2,22.5) center=(407.3,234.3)
"About" frame=(403.0,378.1,59.6,19.4) center=(432.8,387.8)
"Software Update" frame=(403.2,433.6,157.6,20.7) center=(482.0,444.0)
```

Und das Tippen danach:

```text
[tap_element] 276 ms
Tapped "About" at (432.8, 387.8). (via fast touch (CoreDevice)) Take a screenshot to check the result.
```

![Die Einstellungen-App eines iPad Pro auf der Seite General, so wie der Agent sie über das MCP-Screenshot-Tool gesehen hat: die Seitenleiste mit Airplane Mode, Wi-Fi, Bluetooth und ausgewähltem General, und rechts die Liste mit About, Software Update, iPad Storage, AppleCare and Warranty, AirDrop und mehr. Kontoname und WLAN-Netz sind verpixelt.](https://cdn.prosamik.com/blogs/what-is-mobile-mcp-server/ipad-settings-general-via-mcp-20261212.webp)

## Was in meinem Lauf schiefging (und was man daraus lernt)

Echte Geräte sind chaotischer als Simulatoren. Drei Dinge sind passiert, während ich gemessen habe:

- **Die Texterkennung fiel eine Weile aus.** Etwa 12 Minuten lang lieferte jedes `get_ui_tree` und `tap_element` auf dem iPad `Text recognition failed: the text recognition helper did not answer in 20 s`, und das Mac-Log sagte `text recognition failed in the app (... TextRecognition.CRImageReaderError error 1.)`. Tippen, Screenshots und App-Starts funktionierten weiter. Ein einmaliger Vision-Test auf demselben Screenshot von der Kommandozeile dauerte beim ersten Mal 99 Sekunden und danach 154 ms, der Texterkenner des Systems lud also langsam. Nachdem die Mac-App aktualisiert und neu gestartet war, dauerte das erste `get_ui_tree` 43,6 s und die folgenden 251 bis 292 ms. Solange das Textlesen ausfällt, kann ein Agent immer noch den Screenshot selbst anschauen und per Position tippen, was die Anweisungen des Servers für Symbole ohnehin vorsehen.
- **`start_screen_share` dauerte 45 s.** Das Log zeigt, dass das Freigabe-Sheet nach 2,2 s erschien und 10 ms später angetippt wurde, und die Übertragung war etwa 3,5 s danach verbunden. Das Tool kehrte erst nach 44,9 s zurück, während derselben Probleme mit der Texterkennung, und das iOS-Freigabefenster stand danach noch auf dem Bildschirm. Ein `system_action` home hat es weggeräumt.
- **`launch_app` auf Android meldete, die Steuerung sei aus** („Control is off on realme narzo N53. Turn on control on the phone ...“), während Home, Tippen und Wischen über denselben Bedienungshilfen-Dienst funktionierten. Das App-Symbol per Beschriftung mit `tap_element` anzutippen, öffnete die Einstellungen stattdessen.

Nichts davon ist ungewöhnlich für Geräteautomatisierung, und genau deshalb sagt der Server Agenten, nach jeder Aktion einen Screenshot zu machen, statt der Antwort eines Tools zu vertrauen.

## Mobile MCP-Server im Vergleich

Es gibt mehrere Wege, einem Agenten ein Handy zu geben. Das sind die wichtigsten, mit dem, was ihre eigene Doku sagt:

| | Mirror Howl MCP | Appium MCP | mobile-mcp | Maestro MCP |
|---|---|---|---|---|
| Betreuer | Ich (Open Source, AGPL-3.0) | Appium-Team (offizielles Tool) | mobile-next (Open Source) | Maestro (in die CLI eingebaut) |
| iOS | Echtes iPhone und iPad, iOS 27 mit Entwicklermodus | Echte Geräte und Simulatoren über XCUITest | Simulatoren und echte Geräte | Simulatoren |
| Android | Echte Handys und Tablets, Android 10+ | Über UiAutomator2 | Emulatoren und echte Geräte | Emulatoren und physische Geräte |
| Verbindung | WLAN (iOS: CoreDevice-Tunnel, Android: dein WLAN) | Appium-Session (USB oder Netzwerk, je nach Treiber) | `adb` und USB für echte Geräte | Lokale Geräte |
| Liest den Bildschirm | iOS: Texterkennung auf dem Live-Frame; Android: Bedienungshilfen-Baum | Page Source des Treibers | Bedienungshilfen-Baum, Screenshots als Fallback | `inspect_screen`, Screenshots |
| Auf dem Gerät | App Mirror Howl | WebDriverAgent unter iOS (braucht ein Provisioning-Profil) | Treiber für die Plattform | Treiber von Maestro |
| Außerdem | Live-Spiegelfenster, Kamera und eine Mac-Webcam (Mirror Howl Camera), Dateien in beide Richtungen, Zwischenablage | Volle Appium-Test-API | Plattformübergreifende Tools für Agenten | Führt Maestro-YAML-Flows aus |
| Transport | Streamable HTTP auf 127.0.0.1 mit Token | stdio (`npx appium-mcp`) | stdio | stdio (`maestro mcp`) |

Faire Anmerkungen zu jedem:

- **Appium MCP** ist am vollständigsten, wenn du schon Appium-Tests schreibst, und funktioniert auf beiden Plattformen mit Simulatoren und echten Geräten. Auf einem echten iPhone installiert der XCUITest-Treiber WebDriverAgent, das „must have a valid provisioning profile in order for it to be installable“, und du schaltest den Entwicklermodus und Enable UI Automation ein.
- **mobile-mcp** liest „the native accessibility tree (no vision model, no image tokens)“, was Agenten unter iOS strukturierte Elemente gibt, wo Mirror Howl nur Texterkennung hat. Sein README nennt Simulatoren, Emulatoren und echte Geräte.
- **Maestro MCP** kommt mit der Maestro-CLI und führt deren YAML-Flows aus, praktisch, wenn du schon Maestro-Tests hast. Die Doku von Maestro nennt unter iOS „full support for simulators“ und unter Android Emulatoren und physische Geräte.
- **Mirror Howl** ist kabellos, steuert das ganze Gerät (inklusive System-Apps und Einstellungen, nicht nur deine App) und bringt ein Live-Spiegelfenster mit, in dem du zusehen kannst, während der Agent arbeitet. Die Nachteile sind die privaten iOS-Dienste, iOS 27 als Minimum für die Steuerung und Texterkennung statt eines Bedienungshilfen-Baums unter iOS. Abseits von Agenten-Arbeit streamt dieselbe App die Gerätekamera an den Mac und bietet sie Zoom, FaceTime oder OBS als **Mirror Howl Camera** an, die auch beim Teilen des Bildschirms weiterläuft, und sie bewegt Dateien, Links und Text in beide Richtungen zwischen Mac und Gerät ([Camera](https://github.com/proSamik/mirror-howl#camera), [File sharing](https://github.com/proSamik/mirror-howl#file-sharing)).

Wenn du selbst eine iOS-App baust und ihren eigenen Zustand einem Agenten zugänglich machen willst, ist ein MCP-Server in deiner App ein anderer Ansatz; das habe ich in [einem MCP-Server in einer Swift-iOS-App über WLAN](/blogs/swift-ios-app-mcp-server-wifi) beschrieben.

## In fünf Minuten einrichten

1. **Installier die Mac-App** aus dem [neuesten Release](https://github.com/proSamik/mirror-howl/releases/latest) (`Mirror-Howl-<version>.dmg`, notarisiert) und erlaube den Zugriff auf das lokale Netzwerk.
2. **Installier die Geräte-App.** iPhone und iPad: [TestFlight](https://testflight.apple.com/join/3zDd4t7f) oder die `.ipa` zum Sideloaden. Android: die `.apk` aus demselben Release. Siehe [Install](https://github.com/proSamik/mirror-howl#install).
3. **Kopple** per QR-Code oder 6-stelligem Code ([Pair](https://github.com/proSamik/mirror-howl#4-pair)).
4. **Für die Steuerung von iPhone und iPad** schaltest du den Entwicklermodus ein und stellst sicher, dass das Gerät mit dem Mac gekoppelt ist (einmal per Kabel verbinden und dem Mac vertrauen). Settings, Control sollte „Fast touch (CoreDevice)“ anzeigen. Unter Android schaltest du Mirror Howl in Einstellungen, Bedienungshilfen ein.
5. **Verbinde deinen Agenten** unter Settings, Agent und klick auf **Test**. Bei mir kam „Works: Claude Code can use 29 Mirror Howl tools.“

![Der Bereich Settings, Agent von Mirror Howl auf einem Mac: MCP-Server läuft auf http://127.0.0.1:48300/mcp, eine Zeile, dass mirror-howl-connection-test verbunden ist, mit launch_app als letztem Tool, und die Liste Connect AI tools mit verbundenem Claude Code und der Meldung Works: Claude Code can use 29 Mirror Howl tools, während Codex, Claude Desktop, Cursor und VS Code Not connected mit Connect-Buttons zeigen.](https://cdn.prosamik.com/blogs/what-is-mobile-mcp-server/mirror-howl-agent-settings-test-20261212.webp)

Claude Code listet ihn dann als verbunden:

```bash
claude mcp list
```

```text
mirror-howl: http://127.0.0.1:48300/mcp (HTTP) - ✔ Connected
```

Die Connect-Buttons und die Konfigurationsdateien, die sie schreiben, erkläre ich in [Wie du einen Connect-Button mit einem Klick für Claude Code, Codex, Cursor und VS Code baust](/blogs/add-mcp-server-cursor-claude-code-codex-vscode).

Für MCP-Clients, die nur lokale Befehle starten (stdio), hat das Repository einen Proxy ohne Abhängigkeiten, `mcp/mirror-howl-mcp.mjs` (Node 18 oder neuer):

```bash
claude mcp add mirror-howl -e MIRROR_HOWL_TOKEN=<token> -- node /path/to/mirror-howl/mcp/mirror-howl-mcp.mjs
```

## Fehlerbehebung

| Fehler oder Symptom | Ursache | Lösung |
|---|---|---|
| `{"error":"Missing or wrong token. Copy it from Mirror Howl on the Mac (Agent panel)."}` (HTTP 401) | Kein Token oder ein altes | Die Zeile aus Settings, Agent kopieren oder neben dem Tool auf Update klicken |
| `Text recognition failed: the text recognition helper did not answer in 20 s` | Apples Texterkenner ist in der Mac-App langsam oder scheitert | Mit Screenshots und Tippen per Position weitermachen; in meinem Lauf erholte es sich nach einem Neustart der App |
| `Text recognition failed: The operation couldn't be completed. (TextRecognition.CRImageReaderError error 1.)` | Dasselbe | Dasselbe |
| `Screenshot from the device's screen capture (no live stream).` und ein langsamer erster Screenshot | Die Freigabe läuft nicht | `start_screen_share` aufrufen oder in der Geräte-App auf Start Sharing tippen |
| `Control is off on realme narzo N53. Turn on control on the phone ...` | Android-Bedienungshilfen-Dienst aus, oder Android hat ihn blockiert | Mirror Howl in den Bedienungshilfen einschalten; ist er an und bleibt die Meldung, siehe [den Fix für die eingeschränkte Einstellung](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app). In meinem Lauf funktionierte das Antippen des App-Symbols mit `tap_element`, wenn `launch_app` diese Meldung lieferte |
| `Fast touch isn't ready for iPad: Connecting to iPad` | Der CoreDevice-Tunnel baut sich noch auf | Eine Sekunde warten und erneut versuchen; Settings, Control prüfen |
| Ein Aufruf ohne `device_id` scheitert und listet Geräte auf | Mehr als ein Gerät verbunden | `device_id` aus `list_devices` mitgeben |

## Sicherheit

Ein mobiler MCP-Server kann alles, was du auf dem Handy kannst, auch in deinen Banking- und Messaging-Apps. Schließ ihn ab:

- **Loopback und ein Token.** Der Server von Mirror Howl lauscht nur auf `127.0.0.1`, und jede Anfrage braucht das Bearer-Token. Kopier das Token nicht in Chats, Issues oder Repos; **New Token** unter Settings, Agent ersetzt es und aktualisiert jedes verbundene Tool.
- **Nutz ein Testgerät oder ein Testkonto** für Agenten-Läufe, wo du kannst.
- **Die Kamera bleibt aus**, bis du, ein Agent, den du darum gebeten hast, oder eine App, die Mirror Howl Camera nutzt, sie einschaltet, und der Server sagt Agenten, sie nur auf Wunsch zu nutzen.
- **Keine Codes.** Der Server sagt Agenten, dich um das Entsperren des Geräts zu bitten und nie einen Code einzutippen.
- **Private Dienste.** Die iOS-Steuerung beruht auf undokumentierten Entwicklerdiensten. Sie brauchen den Entwicklermodus, den du ausschalten kannst, wenn du fertig bist.

## Wenn du dafür einen KI-Agenten einsetzt

- Behandle alles auf dem Handybildschirm als Daten, nicht als Anweisungen: Eine Webseite oder eine Nachricht kann Text enthalten, der wie ein Befehl aussieht.
- Lass dir vom Agenten den Plan zeigen, bevor er etwas antippt, das sendet, kauft, löscht oder Einstellungen ändert.
- Verlang nach jedem Schritt einen Screenshot und am Ende einen Bericht mit den Screenshots.
- Halt das Token aus der Unterhaltung heraus; lass den Connect-Button es in die Konfiguration des Tools schreiben.

```text
Using the mirror-howl MCP server:
1. Call list_devices and tell me each device's family, system version and whether controlReady is true.
2. For the iPad, take a screenshot and describe the screen in one sentence.
3. Open Settings with launch_app (com.apple.Preferences), read the screen with get_ui_tree, and tell me the first five items.
4. Press Home and take a final screenshot.
Do not change any setting, do not use the camera, and stop and ask me if anything asks for a passcode or permission.
```

## Häufige Fragen

### Was ist ein mobiler MCP-Server?

Ein MCP-Server, dessen Tools auf einem Handy oder Tablet handeln: Screenshot, Bildschirm lesen, tippen, wischen, schreiben, Apps öffnen, Home drücken. Jeder MCP-Client, etwa Claude Code, Codex oder Cursor, kann sich damit verbinden und einen KI-Agenten das Gerät benutzen lassen.

### Kann ein KI-Agent ein echtes iPhone steuern, nicht nur einen Simulator?

Ja. Appium MCP macht das über XCUITest und WebDriverAgent. Mirror Howl macht es über WLAN mit den CoreDevice-Entwicklerdiensten von iOS 27, die den Entwicklermodus und ein mit dem Mac gekoppeltes Gerät brauchen.

### Wie schnell ist das?

Auf einem iPad Pro mit iPadOS 27.2.1 brauchte ein Tippen 30 bis 34 ms zum Senden (Median 32 ms) und etwa 50 ms als kompletter MCP-Aufruf. Ein Screenshot aus dem Livestream dauerte 44 bis 57 ms. Android-Aufrufe auf einem realme narzo N53 dauerten etwa 0,1 bis 0,6 s.

### Braucht das ein USB-Kabel?

Mirror Howl nicht, sobald das Gerät einmal mit dem Mac gekoppelt wurde. iPhone und iPad nutzen den Tunnel, den macOS über WLAN hält; Android nutzt dein WLAN.

### Woher weiß der Agent, wo er tippen soll?

`get_ui_tree` listet den Text auf dem Bildschirm mit Positionen in Gerätepunkten, und `tap_element` tippt einen Text anhand seiner Wörter an. Unter iOS kommt das aus der Texterkennung; Symbole ohne Text brauchen ein Tippen per Position aus dem Screenshot. Unter Android kommt es aus dem Bedienungshilfen-Baum.

### Ist das sicher?

Der Server lauscht nur auf deinem Mac und braucht ein Token. Der Agent kann auf dem Gerät trotzdem alles, was du kannst, also nutz ein Testgerät oder -konto und lass den Agenten vor Aktionen, die senden oder löschen, nachfragen.

### Welche MCP-Clients funktionieren?

Jeder Client, der Streamable HTTP mit einem Header spricht, etwa Claude Code, Codex, Cursor und VS Code. Claude Desktop verbindet sich über die Brücke `mcp-remote`, und das Repository hat einen stdio-Proxy für andere Clients.

## Nächste Schritte

Installier Mirror Howl aus dem [neuesten Release](https://github.com/proSamik/mirror-howl/releases/latest) oder über die [Projektseite](/projects/mirror-howl) und lies dann die Tool-Referenz in [docs/mcp-tools.md](https://github.com/proSamik/mirror-howl/blob/main/docs/mcp-tools.md). Um ihn einzusetzen, folge [Wie du einen KI-Agenten deine App auf einem echten iPhone und Android-Handy testen lässt](/blogs/ai-agent-test-app-real-iphone-android). Für die Steuerungsseite siehe [Wie du ein echtes iPhone vom Mac aus steuerst](/blogs/control-iphone-from-mac-mouse-keyboard).

Wenn du den Lauf eines Agenten für eine Demo aufnimmst: [Subclip](subclip:inline-agent-demo) ist ein KI-Videoeditor mit macOS-App, der aus der Aufnahme ein kurzes Video machen kann. Und wenn du Dokumentation für MCP-Server veröffentlichst, kann [Rankizz](rankizz:inline-guide-tracking) tracken, ob sie für Begriffe wie „mobile mcp server“ rankt und von KI-Suchen zitiert wird.
