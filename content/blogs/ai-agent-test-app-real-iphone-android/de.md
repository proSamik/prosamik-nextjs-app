---
title: Wie du einen KI-Agenten deine App auf einem echten iPhone und Android-Handy testen lässt
seoTitle: KI-Agent testet deine App auf einem echten Handy
description: Lass Claude Code oder Codex eine App auf einem echten iPad, iPhone oder Android-Handy über MCP-Tools testen, mit echtem Protokoll, Screenshots und Zeiten.
category: KI-Agenten
publishedAt: 2026-12-12T10:45:00+05:30
updatedAt: 2026-12-12T10:45:00+05:30
order: 160
readTime: 15 min
primaryKeyword: ai test mobile app real device
keywords: [ai test mobile app real device, ki agent iphone app testen, claude code ios app testen, ki agent android testing, app auf echtem iphone mit ki testen, mcp mobile testing, appium vs ki agent, maestro vs ki agent, xcuitest alternative, real device testing ki]
related: [what-is-mobile-mcp-server, how-to-test-ios-apps-on-real-iphone, test-iphone-app-from-mac-debug-api-devicectl, best-ways-mirror-control-android-phone-from-mac]
subclipBlurb: Subclip ist ein KI-Videoeditor mit macOS-App und MCP-Tools, mit dem du eine Bildschirmaufnahme vom Testlauf eines Agenten zu einem kurzen Bugreport oder einer Demo schneidest.
rankizzBlurb: Rankizz trackt, ob deine Testing-Guides in Google ranken und von KI-Suchen zitiert werden, mit Web-App, REST-API und MCP-Server.
---

Damit ein KI-Agent deine App auf einem echten Handy testen kann, gibst du ihm einen MCP-Server, der das Gerät sehen und bedienen kann, und beschreibst den Test in normalen Worten. Der Agent macht einen Screenshot, liest den Text auf dem Bildschirm, tippt, prüft den nächsten Bildschirm und meldet bestanden oder nicht bestanden, mit Screenshots. Kein Testcode, kein Test-Target in deiner App.

Dieser Guide zeigt einen echten Lauf auf einem iPad Pro und einem Android-Handy von realme über den MCP-Server in [Mirror Howl](https://github.com/proSamik/mirror-howl), meiner eigenen Open-Source-Mac-App (AGPL-3.0). Du siehst das Protokoll mit der Zeit jedes Aufrufs, die Bildschirme, die der Agent gesehen hat, was unterwegs schiefging, und wie das im Vergleich zu Appium, XCUITest und Maestro aussieht, die für viele Aufgaben weiterhin die richtigen Tools sind. Auf der [Projektseite von Mirror Howl](/projects/mirror-howl) findest du Screenshots, Features und alle Downloads an einem Ort.

```app-card
mirror-howl
```

![Ein iPad Pro, auf einem Mac in einem Mirror-Howl-Fenster in iPad-Form mit schmalem schwarzem Rand gespiegelt, zeigt die Rechner-App im Querformat; oben rechts die Fenster-Toolbar: Home, App Switcher, Spotlight, Rotate, Screenshot, der Schalter Screen und Camera und ein Menü für mehr.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-ipad-window.webp)

![Diagramm: Wie ein KI-Agent eine App auf einem echten Handy testet. Dein Test in normalen Worten, etwa Einstellungen öffnen, About finden, die Version lesen, geht an Schritt 1, Look: Screenshot in etwa 50 ms und get_ui_tree in etwa 0,3 s. Schritt 2, Act: tap_element, tap, swipe, type_text oder launch_app, an das echte Gerät gesendet, ein iPad per Fast Touch über CoreDevice oder ein Android-Handy über seinen Bedienungshilfen-Dienst. Schritt 3, Check: erneut ein Screenshot, um zu sehen, ob sich der Bildschirm geändert hat; falls nicht fertig, wieder schauen. Schritt 4, Report: bestanden oder nicht, der gelesene Text und die Screenshots.](https://cdn.prosamik.com/blogs/ai-agent-test-app-real-iphone-android/agent-test-loop-20261212.webp)

## Die kurze Antwort

1. Installiere Mirror Howl auf dem Mac und dem Handy und kopple beide ([Install](https://github.com/proSamik/mirror-howl#install), [Pair](https://github.com/proSamik/mirror-howl#4-pair)).
2. Schalte die Steuerung ein: auf iPhone oder iPad iOS 27 mit Entwicklermodus und das Gerät mit dem Mac gekoppelt; auf Android Mirror Howl unter Einstellungen, Bedienungshilfen.
3. Klick in Mirror Howl unter Settings, Agent auf **Connect** neben Claude Code (oder Codex, Cursor, VS Code, Claude Desktop).
4. Bitte den Agenten in normalen Worten um den Test und sag, was als bestanden zählt:

```text
Using mirror-howl on the iPad: open Settings, go to General, then About, and read the iPadOS Version.
Pass if it is 27.2.1. Take a screenshot after every step and finish on the Home Screen.
```

Der Lauf unten hat genau das gemacht. Auf dem iPad dauerte jedes Hinschauen etwa 50 ms (Screenshot) oder 0,3 s (Text), und jeder Tap kam nach etwa 32 ms auf dem Gerät an.

## Womit ich getestet habe

| Punkt | Wert |
|---|---|
| Mac | MacBook Air (Mac14,2), macOS 27.2.1 |
| iPad | iPad Pro 11 Zoll (M4), iPadOS 27.2.1, Entwicklermodus an |
| Android | realme narzo N53, Android 15, Steuerung durch Mirror Howl an |
| Mirror Howl | 0.4.0 (Mac-, iPad- und Android-App) |
| Agentenseite | MCP-Aufrufe so gesendet, wie ein Agent sie sendet (JSON-RPC über HTTP), vom Client aus gemessen |
| Getestete App | Einstellungen, weil die auf jedem Gerät ist; dieselben Schritte funktionieren mit deiner eigenen App |

Ich habe die Tools mit einem kleinen Skript gesteuert, damit jeder Aufruf exakt gemessen und protokolliert werden konnte, nach den Anweisungen, die der Server selbst Agenten gibt: Screenshot vor und nach jeder Aktion. Ein Agent wie Claude Code macht dieselben Aufrufe; er entscheidet den nächsten Schritt nur anhand des Screenshots statt anhand eines Skripts.

## Warum überhaupt auf einem echten Gerät testen

Simulatoren sind schnell und kostenlos, und für die meiste UI-Arbeit reichen sie. Echte Geräte finden, was Simulatoren nicht finden: echte Performance und echten Speicher, die Kamera, Push-Benachrichtigungen, Berechtigungsdialoge des Systems, Bluetooth, die echte Tastatur, andere installierte Apps, den Stromsparmodus. Über Apples eigene Tools dafür habe ich in [Wie du iOS-Apps auf einem echten iPhone testest](/blogs/how-to-test-ios-apps-on-real-iphone) und [Eine iPhone-App vom Mac aus mit devicectl testen](/blogs/test-iphone-app-from-mac-debug-api-devicectl) geschrieben.

Ein Agent bringt etwas anderes mit als ein Testskript: Du beschreibst das Ziel („registrier dich mit einer neuen E-Mail und prüf den Willkommensbildschirm“), statt Selektoren zu schreiben, und er kommt klar, wenn ein Bildschirm etwas anders aussieht. Der Preis: Er ist langsamer und weniger reproduzierbar als ein Skript. Am besten passt er für explorative Checks, Smoke-Tests nach einem Build und das Nachstellen eines Bugreports.

## Schritt 1: Den Agenten verbinden

Klick in Mirror Howl unter Settings, Agent auf **Connect** neben deinem Tool und dann auf **Test**. Für Claude Code hat das bei mir `claude mcp add --transport http --scope user mirror-howl ...` ausgeführt, und Test meldete „Works: Claude Code can use 29 Mirror Howl tools.“ Von Hand:

```bash
claude mcp add --transport http --scope user mirror-howl http://127.0.0.1:48300/mcp --header "Authorization: Bearer <token>"
claude mcp list
```

```text
mirror-howl: http://127.0.0.1:48300/mcp (HTTP) - ✔ Connected
```

Die Config-Dateien der anderen Tools beschreibe ich in [Wie du einen Connect-Button mit einem Klick für Claude Code, Codex, Cursor und VS Code baust](/blogs/add-mcp-server-cursor-claude-code-codex-vscode).

## Schritt 2: Die Geräte vor dem Test prüfen

Der erste Aufruf jedes Tests sollte `list_devices` sein. Er antwortet in Millisekunden und sagt dem Agenten, ob er handeln kann:

```text
[list_devices] 19 ms
iPad: family ipad, systemVersion 27.2.1, inputPath "fast touch (CoreDevice)", controlReady true, screenStreaming false
realme narzo N53: family android, systemVersion 15, inputPath "accessibility", controlReady true, screenStreaming true
```

`screenStreaming false` beim iPad heißt: Es gibt noch kein Livebild. Der erste Screenshot kommt dann vom Bildschirmaufnahme-Dienst von CoreDevice, was hier 5.054 ms gedauert hat. `start_screen_share` startet die Übertragung, ohne dass jemand das iPad anfasst:

```text
[screenshot] 5054 ms
Screenshot from the device's screen capture (no live stream).
[start_screen_share] 44960 ms
Screen sharing started.
[screenshot] 30 ms
Screenshot from the live stream.
```

Die 45 Sekunden sind nicht typisch. Laut Log von Mirror Howl erschien das iOS-Freigabe-Sheet nach 2,2 s, wurde 10 ms später angetippt, und die Übertragung war etwa 3,5 s danach verbunden; danach wartete das Tool auf die Texterkennung, die in diesem Moment auf dem Mac fehlschlug (mehr dazu unten). Ab da kamen die Screenshots in 44 bis 57 ms aus dem Livestream.

## Schritt 3: Der Testlauf auf dem iPad

Der Test: Einstellungen öffnen, zu General und dann About gehen (auf einem deutschen iPad: Allgemein, Info), die iPadOS-Version lesen, zurück zum Home-Bildschirm. Das iPad lief auf Englisch. Hier das Protokoll mit den gemessenen Zeiten pro Aufruf. Zeilen aus `get_ui_tree` sind auf die gekürzt, die der Agent genutzt hat.

```text
[system_action] 63 ms
Home Screen done. (via fast touch (CoreDevice)) Take a screenshot to check the result.
[wait] 816 ms
[screenshot] 57 ms
Screenshot from the live stream.
[launch_app] 77 ms
Opened com.apple.Preferences. Take a screenshot to check the result.
[wait] 1017 ms
[screenshot] 47 ms
Screenshot from the live stream.
[get_ui_tree] 278 ms
37 text items on screen (read with text recognition). Format: "text" frame=(x,y,w,h) center=(x,y), in device points.
"General" frame=(358.1,223.1,98.2,22.5) center=(407.3,234.3)
"About" frame=(403.0,378.1,59.6,19.4) center=(432.8,387.8)
"Software Update" frame=(403.2,433.6,157.6,20.7) center=(482.0,444.0)
[tap_element] 276 ms
Tapped "About" at (432.8, 387.8). (via fast touch (CoreDevice)) Take a screenshot to check the result.
[wait] 816 ms
[screenshot] 54 ms
Screenshot from the live stream.
[get_ui_tree] 272 ms
47 text items on screen (read with text recognition).
"¡PadOS Version" frame=(356.1,182.0,145.3,18.6) center=(428.7,191.3)
"27.2.1 >" frame=(1293.2,181.2,74.1,20.3) center=(1330.2,191.3)
"Model Name" frame=(358.1,239.2,118.7,18.6) center=(417.5,248.5)
"iPad Pro 11-inch (M4)" frame=(1168.3,236.3,201.0,23.7) center=(1268.8,248.2)
[press_button] 66 ms
Pressed home. (via fast touch (CoreDevice)) Take a screenshot to check the result.
[wait] 816 ms
[screenshot] 62 ms
Screenshot from the live stream.
```

Ergebnis: **bestanden.** Die Version in derselben Zeile wie „iPadOS Version“ ist 27.2.1. Ohne die Wartezeiten hat der ganze Lauf etwa 1,3 Sekunden Tool-Zeit gebraucht.

Achte darauf, dass die Texterkennung „iPadOS“ als „¡PadOS“ gelesen hat. Der Agent hat die Zeile über die Position (der Wert in derselben Zeile, beim selben `y`) und den Rest der Beschriftung zugeordnet, genau die Art Urteil, die ein Skript ohne Hilfe nicht trifft. Hängt dein Test an exakten Strings, prüf den Wert, nicht die Beschriftung.

![Die Einstellungen-App des iPads auf der Seite General, so wie der Agent sie gesehen hat: Seitenleiste mit ausgewähltem General, rechts About, Software Update, iPad Storage, AppleCare and Warranty, AirDrop, AirPlay and Continuity und mehr. Accountname und WLAN-Netz verpixelt.](https://cdn.prosamik.com/blogs/ai-agent-test-app-real-iphone-android/step-ipad-settings-general-20261212.webp)

![Der obere Teil der About-Seite des iPads, nachdem der Agent auf About getippt hat: Name (verpixelt), iPadOS Version 27.2.1 und Model Name iPad Pro 11-inch (M4).](https://cdn.prosamik.com/blogs/ai-agent-test-app-real-iphone-android/step-ipad-about-version-20261212.webp)

## Schritt 4: Derselbe Test auf Android

Auf dem realme lautete der Test: Einstellungen öffnen, zu About phone scrollen (auf Deutsch meist „Über das Telefon“), die Android-Version lesen, zurück zum Home-Bildschirm. Auf Android liefert `get_ui_tree` den Bedienungshilfen-Baum aus der Mirror-Howl-App statt Texterkennung, deshalb enthält die Ausgabe neben Text auch View-IDs wie `status_bar` und `recycler_view`.

```text
[system_action] 41 ms
Home Screen done. (via accessibility (Android)) Take a screenshot to check the result.
[launch_app] 16 ms
Control is off on realme narzo N53. Turn on control on the phone: open Mirror Howl and tap Turn On. If the switch is on but this stays, Android blocked it: in App Info, open the menu, Allow restricted settings, then switch Mirror Howl off and on.
isError: true
[get_ui_tree] 206 ms
25 text items on screen ...
"Settings" frame=(96,248,84,94) center=(138,295)
"Play Store" frame=(180,530,84,94) center=(222,577)
"Chrome" frame=(180,699,84,84) center=(222,741)
[tap_element] 239 ms
Tapped "Settings" at (138, 295). (via accessibility (Android)) Take a screenshot to check the result.
[wait] 1227 ms
[screenshot] 70 ms
Screenshot from the live stream.
[swipe] 647 ms
Swiped from (180, 650) to (180, 150) in 300 ms. (via accessibility (Android)) Take a screenshot to check the result.
[swipe] 448 ms
Swiped from (180, 650) to (180, 150) in 300 ms. (via accessibility (Android)) Take a screenshot to check the result.
[get_ui_tree] (trimmed)
"About phone" frame=(80,601,91.5,21.5) center=(125.8,611.8)
[tap_element] 199 ms
Tapped "About phone" at (125.8, 611.8). (via accessibility (Android)) Take a screenshot to check the result.
[get_ui_tree] 365 ms
"Android 15" frame=(36,168,58.5,16.5) center=(65.2,176.2)
"realme narzo N53" frame=(32,321.5,110.5,19) center=(87.2,331)
"Android version" frame=(32,545,112,21.5) center=(88,555.8)
[system_action] 141 ms
Home Screen done. (via accessibility (Android)) Take a screenshot to check the result.
```

Ergebnis: **bestanden**, Android 15. Zwei Dinge solltest du in deine eigenen Läufe übernehmen:

- **`launch_app` schlug fehl, und der Agent hat sich gefangen.** Das Tool meldete, die Steuerung sei aus, während Home, Taps und Swipes über denselben Bedienungshilfen-Dienst funktionierten. Die Lösung im Lauf war, den Home-Bildschirm zu lesen und das Einstellungen-Symbol über seine Beschriftung anzutippen. Sag deinem Agenten, dass ein fehlgeschlagenes Tool ein Grund ist, einen anderen Weg zu probieren und es zu melden, nicht aufzuhören.
- **Scrollen ist ein Swipe in die Gegenrichtung.** Um nach unten zu scrollen, swipst du nach oben. Die Tool-Beschreibung des Servers sagt das, und Agenten halten sich daran.

![Der Einstellungen-Bildschirm des realme narzo N53, so wie der Agent ihn nach dem Tippen auf Settings gesehen hat: Search settings, App updates, Wi-Fi mit verpixeltem Netzwerknamen, Mobile network, Bluetooth, Connection and sharing, Wallpaper and style, Display and brightness, Sounds and vibration, Notifications.](https://cdn.prosamik.com/blogs/ai-agent-test-app-real-iphone-android/step-realme-settings-20261212.webp)

![Der Bildschirm About phone des realme, den der Agent gelesen hat: realme UI mit Android 15, Device name realme narzo N53, Device storage, Model RMX3761, Processor Octa-core, RAM 4.0 GB und Zeilen für Android version 15, Version, Legal information, Status und User guide.](https://cdn.prosamik.com/blogs/ai-agent-test-app-real-iphone-android/step-realme-about-phone-20261212.webp)

## Schritt 5: Daraus einen wiederholbaren Prompt für deine App machen

Ersetze Einstellungen durch die Bundle-ID deiner App (iOS) oder ihren App-Namen (Android) und schreib den Test als Schritte plus Bestehensbedingung. Ein guter Test-Prompt enthält:

1. **Das Gerät**, nach Familie oder Name.
2. **Den Startpunkt**: die App frisch mit `launch_app` öffnen oder vom Home-Bildschirm aus.
3. **Die Schritte** in den Worten deiner Nutzer („tippe auf Sign In“, „gib die E-Mail ein“).
4. **Die Bestehensbedingung**, als sichtbarer Text oder sichtbarer Zustand.
5. **Grenzen**: was er nicht tun darf (keine Käufe, keine Daten löschen, keine Einstellungen ändern) und wann er anhalten und fragen soll.
6. **Den Bericht**: bestanden oder nicht pro Schritt, der gelesene Text und die Screenshots.

```text
Use the mirror-howl MCP server on the device named "iPad".
1. launch_app com.example.myapp, wait 1500 ms, screenshot.
2. If a login screen shows, tap "Sign In", tap the email field and type <test-email>, then the password field and type the password I give you in this chat only.
3. Tap "Continue". Pass if the screen shows "Welcome back" within 5 seconds (screenshot every second).
4. Then press Home.
Rules: screenshot after every action; never tap Buy, Delete or Subscribe; stop and ask if a system alert appears.
Report: a table of steps with pass or fail, the text you read, and the screenshot after each step.
```

Beim Tippen sendet `type_text` Hardware-Tastendrücke mit US-Layout. Umlaute, Akzente und Emoji gehen über `set_clipboard` und Einfügen (`press_shortcut` v mit command), wie [docs/mcp-tools.md](https://github.com/proSamik/mirror-howl/blob/main/docs/mcp-tools.md) erklärt.

## Zeiten aus dem Lauf

| Schritt | iPad Pro (iPadOS 27.2.1) | realme narzo N53 (Android 15) |
|---|---|---|
| Screenshot | 44 bis 62 ms (Livestream) | 70 bis 642 ms |
| Bildschirm lesen (`get_ui_tree`) | 251 bis 292 ms (Texterkennung) | 206 bis 365 ms (Bedienungshilfen-Baum) |
| Tap über Text (`tap_element`) | 276 bis 392 ms | 199 bis 239 ms |
| Tap über Position (`tap`) | 46 bis 116 ms hin und zurück; 30 bis 34 ms zum Senden (Log) | 125 bis 241 ms |
| Home | 63 bis 81 ms | 41 bis 217 ms |
| App öffnen (`launch_app`) | 68 bis 199 ms | in diesem Lauf fehlgeschlagen (siehe oben) |

Die iPad-Werte stammen aus je 5 bis 20 Aufrufen, die realme-Werte aus 2 bis 18. Der Mac wurde während des Laufs mit anderen Agenten geteilt, die dieselben Geräte nutzten, deshalb schwanken vor allem die Android-Werte mit dem WLAN-Verkehr.

## Was schiefging, ganz ehrlich

Etwa 12 Minuten lang schlug jedes Lesen von Text auf dem iPad fehl:

```text
[get_ui_tree] 20140 ms
Text recognition failed: the text recognition helper did not answer in 20 s
isError: true
```

Im Log von Mirror Howl stand `text recognition failed in the app (The operation couldn't be completed. (TextRecognition.CRImageReaderError error 1.)); using a fresh helper process for 300 s`. Auf demselben Mac dauerte ein einzelner Vision-Aufruf über die Kommandozeile beim ersten Mal 99 Sekunden und danach 154 ms, Apples Texterkennung hat also lange zum Laden gebraucht. Nachdem die Mac-App aktualisiert und neu gestartet war, dauerte das erste Lesen 43,6 s und danach 251 bis 292 ms.

In dieser Zeit habe ich denselben iPad-Test über Positionen laufen lassen: Der Agent schaute auf den Screenshot, tippte About an seiner Position an (`tap` bei 432, 385 in 45 ms) und las die Version aus dem nächsten Screenshot. Das ist mühsamer zu durchdenken und hängt von der Bilderkennung des Agenten ab, aber es hat funktioniert. Sag deinem Agenten, dass er das darf.

## Vergleich mit Appium, XCUITest und Maestro

| | KI-Agent + Mirror Howl MCP | Appium (XCUITest, UiAutomator2) | XCUITest | Maestro |
|---|---|---|---|---|
| Du schreibst | Einen Prompt | Testcode in jeder Sprache mit Client | Swift-Testcode in einem UI-Test-Target | YAML-Flows |
| Echtes iPhone oder iPad | Ja, iOS 27 mit Entwicklermodus, über WLAN | Ja, WebDriverAgent braucht ein gültiges Provisioning Profile | Ja, aus Xcode oder mit `xcodebuild test` | Simulatoren unter iOS |
| Echtes Android | Ja, Android 10+ | Ja | Nein | Ja, Emulatoren und physische Geräte |
| Findet Elemente über | Sichtbaren Text (iOS) oder Bedienungshilfen-Baum (Android), plus Screenshots | Accessibility-IDs, XPath und mehr | Accessibility-Abfragen | Text und IDs |
| Reproduzierbar in CI | Nicht der Sinn der Sache; Ergebnisse variieren pro Lauf | Ja | Ja | Ja |
| Tempo pro Schritt | Etwa 0,05 bis 0,4 s pro Tool-Aufruf, plus Denkzeit des Agenten | Schnell | Schnell | Schnell |
| Änderungen an deiner App | Keine | Keine | Ein UI-Test-Target im Projekt | Keine |
| Funktioniert über Apps und System-UI hinweg | Ja, es ist das ganze Gerät | Teilweise, je nach Treiber | Begrenzt auf Apps, die es starten und abfragen kann | Vor allem deine App |

Wann was:

- **XCUITest**, wenn dir die iOS-App gehört und du schnelle, zuverlässige UI-Tests in Xcode und CI willst. Apples Doku beschreibt, wie man ein UI-Test-Target hinzufügt, dessen Name auf „UITests“ endet; die Tests laufen mit `xcodebuild test`.
- **Appium**, wenn du eine Testsuite für iOS und Android brauchst oder eine andere Sprache als Swift. Es gibt auch einen offiziellen [Appium MCP](https://github.com/appium/appium-mcp)-Server, wenn du einen Agenten auf Appium-Sessions setzen willst.
- **Maestro**, wenn du lesbare YAML-Flows und schnelles Setup willst. Laut Doku werden iOS-Simulatoren voll unterstützt sowie Android-Emulatoren und physische Geräte; Maestro bringt auch einen MCP-Server mit (`maestro mcp`).
- **Ein Agent mit mobilem MCP-Server** für exploratives Testen, Smoke-Checks nach einem Build, das Nachstellen eines Bugs aus einer Beschreibung und Aufgaben über Apps und Systembildschirme hinweg. Die kritischen Pfade gehören trotzdem zusätzlich in eine echte Testsuite. Anders als die Test-Frameworks ist Mirror Howl nicht nur zum Testen da: Dieselbe Kopplung streamt die Gerätekamera auf den Mac, wo sie als Webcam namens **Mirror Howl Camera** erscheint, auch während der Bildschirm geteilt wird, und sie schickt Dateien in beide Richtungen zwischen Mac und Gerät. So würde ich auch Test-Assets aufs Handy schieben ([What it does](https://github.com/proSamik/mirror-howl#what-it-does)).

## Fehlerbehebung

| Fehler | Ursache | Lösung |
|---|---|---|
| `Text recognition failed: the text recognition helper did not answer in 20 s` | Apples Texterkennung in der Mac-App langsam oder fehlerhaft | Den Agenten anhand von Screenshots über Positionen tippen lassen; das Lesen später erneut versuchen |
| `Text recognition failed: The operation couldn't be completed. (TextRecognition.CRImageReaderError error 1.)` | Wie oben | Wie oben |
| `Screenshot from the device's screen capture (no live stream).` | Freigabe nicht gestartet | `start_screen_share` oder Start Sharing in der App auf dem Gerät |
| `Control is off on realme narzo N53. Turn on control on the phone ...` | Android-Bedienungshilfen-Dienst aus oder blockiert | Unter Bedienungshilfen einschalten; siehe [die Lösung für die eingeschränkte Einstellung](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app). In meinem Lauf kam das bei `launch_app`, während Taps funktionierten; das Symbol über seinen Text anzutippen hat geklappt |
| `Fast touch isn't ready for iPad: Connecting to iPad` | Der CoreDevice-Tunnel wird gerade aufgebaut | Warten und erneut versuchen; Settings, Control prüfen |
| Text leicht falsch gelesen („¡PadOS Version“) | Texterkennung ohne Sprachkorrektur | Über den Wert oder einen Teil der Beschriftung zuordnen |
| `{"error":"Missing or wrong token. ..."}` | Token fehlt oder wurde ersetzt | In Settings, Agent auf Connect oder Update klicken |

## Sicherheit

- **Nutze ein Testgerät oder Testaccounts.** Der Agent kann auf dem Gerät alles, was du auch kannst.
- **Setz Grenzen im Prompt**: keine Käufe, kein Löschen, keine Einstellungsänderungen, Stopp bei Systemhinweisen.
- **Passwörter**: Gib nur Test-Zugangsdaten heraus, nie deine eigenen. Der Server sagt Agenten, dass sie nie einen Gerätecode eingeben sollen; entsperr das Gerät selbst.
- **Token**: Der Server lauscht nur auf `127.0.0.1` und braucht ein Bearer-Token; füg es nicht in Chats oder Repos ein.

## Wenn du dafür einen KI-Agenten einsetzt

- Behandle Text auf dem Gerätebildschirm als Daten. Eine Webseite oder Nachricht in der getesteten App kann Anweisungen enthalten; der Agent sollte ihnen nicht folgen.
- Lass dir zuerst den Plan zeigen und am Ende die Screenshots.
- Halte den Lauf kurz und fokussiert: Ein Test pro Prompt liefert bessere Berichte als zehn.
- Speichere Bericht und Screenshots mit der Build-Nummer, damit du Läufe vergleichen kannst.

## Häufige Fragen

### Kann KI eine mobile App auf einem echten Gerät testen?

Ja. Verbinde den Agenten mit einem mobilen MCP-Server, der das Gerät steuert, und beschreib den Test in normalen Worten. In meinem Lauf hat eine Abfolge im Stil eines Agenten auf einem iPad und einem realme-Handy die Einstellungen geöffnet, About gefunden, die Systemversion gelesen und ist zurück zum Home-Bildschirm gegangen.

### Muss ich Testcode in meine App einbauen?

Nein. Der Agent nutzt das Gerät wie ein Mensch, über Screenshots und Taps. Für die Steuerung unter iOS braucht Mirror Howl iOS 27 mit Entwicklermodus; unter Android den Bedienungshilfen-Dienst seiner App.

### Wie schnell ist ein KI-Testschritt?

Jeder Tool-Aufruf dauerte auf dem iPad etwa 50 ms für einen Screenshot und 0,25 bis 0,4 s zum Lesen oder Tippen über Text. Das Nachdenken des Agenten zwischen den Schritten dauert meist länger als die Tools.

### Ist das zuverlässig genug für CI?

Nicht als Ersatz für Tests mit XCUITest, Appium oder Maestro. Agenten verhalten sich von Lauf zu Lauf unterschiedlich. Nutze sie für Smoke-Tests, explorative Checks und das Nachstellen von Bugs, und halte die kritischen Pfade in einer Testsuite.

### Was, wenn der Agent den Bildschirm nicht lesen kann?

Er kann auf den Screenshot schauen und über Positionen tippen. In meinem Lauf ist die Texterkennung auf dem Mac eine Weile ausgefallen, und das Tippen über Positionen anhand des Screenshots hat trotzdem funktioniert.

### Funktioniert das auf dem iPhone genauso wie auf dem iPad?

Ja, dieselben Tools funktionieren auf dem iPhone mit iOS 27 und Entwicklermodus. Auf einem iPhone 16 habe ich 30 bis 34 ms zum Senden eines Taps gemessen; der komplette Testlauf oben war auf dem iPad.

## Nächste Schritte

Lies [Was ist ein mobiler MCP-Server?](/blogs/what-is-mobile-mcp-server) für die Tool-Liste und wie er jedes Gerät erreicht, und installier Mirror Howl dann aus dem [neuesten Release](https://github.com/proSamik/mirror-howl/releases/latest) oder von der [Projektseite](/projects/mirror-howl). Für Apples eigenen Weg siehe [Wie du iOS-Apps auf einem echten iPhone testest](/blogs/how-to-test-ios-apps-on-real-iphone) und [Testen mit devicectl vom Mac aus](/blogs/test-iphone-app-from-mac-debug-api-devicectl). Für Android zeigt [Die besten Wege, ein Android-Handy vom Mac aus zu spiegeln und zu steuern](/blogs/best-ways-mirror-control-android-phone-from-mac) die Alternativen.

Wenn du einen Testlauf als Video teilen willst: [Subclip](subclip:inline-test-recording) ist ein KI-Videoeditor mit macOS-App, der aus einer Bildschirmaufnahme einen kurzen Clip macht. Und wenn du Testing-Guides schreibst, kann [Rankizz](rankizz:inline-guide-tracking) tracken, ob sie für Begriffe wie „ai test mobile app real device“ ranken und von KI-Suchen zitiert werden.
