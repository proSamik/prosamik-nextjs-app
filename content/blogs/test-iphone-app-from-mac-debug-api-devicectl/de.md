---
title: iPhone-App vom Mac aus testen mit Debug-HTTP-API und devicectl (damit ein KI-Agent die QA übernimmt)
seoTitle: iPhone-App vom Mac testen: devicectl und Debug-API
description: Installiere, starte und prüfe eine echte iPhone-App per xcrun devicectl vom Mac, baue eine DEBUG-HTTP-API für Screenshots und lass einen KI-Agenten testen.
category: Apple App Store
publishedAt: 2026-12-01T02:13:48+05:30
updatedAt: 2026-12-01T02:13:48+05:30
order: 98
readTime: 15 min
primaryKeyword: xcrun devicectl
keywords: [ios app vom terminal testen, devicectl app installieren, devicectl process launch arguments, devicectl copy from app container, ki agent ios app testen echtes gerät, ios debug http server, iphone screenshot aus app, ios launch arguments testen, devicectl device was not unlocked, xcodebuild generic platform ios]
related: [render-video-wkwebview-iphone-avassetwriter, how-to-test-ios-apps-on-real-iphone, swift-ios-app-mcp-server-wifi, ai-video-agent-self-review-edits]
subclipBlurb: Subclips KI-Videoeditor für das iPhone wurde genau so gebaut und getestet: Claude Code installiert Builds, öffnet Screens und prüft Screenshots auf einem echten Handy.
rankizzBlurb: Rankizz zeigt dir, ob deine iOS-Entwicklungsanleitungen bei Google ranken und von KI-Suchen zitiert werden, mit Web-App, REST-API und MCP-Server.
---

Du kannst eine iPhone-App auf einem echten Gerät vom Terminal deines Macs aus testen, ohne aufs Handy zu tippen und ohne UI-Test-Target. Nach dieser Anleitung hast du drei Bausteine: `xcrun devicectl`, um Apps zu installieren, mit Argumenten zu starten und Dateien vom und aufs Handy zu kopieren; eine kleine HTTP-API in deinem Debug-Build, die Screens öffnet, Screenshots liefert und reine Test-Aktionen ausführt; und ein Hilfsskript in einer Datei, das ein KI-Agent wie Claude Code aufrufen kann, um die App selbst zu testen.

Den AI Video Editor von Subclip habe ich so in drei Tagen auf einem echten iPhone 16 gebaut, und Claude Code hat den Großteil des Installierens, Startens und Prüfens übernommen. Im [WKWebView-Render-Beitrag](/blogs/render-video-wkwebview-iphone-avassetwriter) steht eine Kurzfassung als ein Schritt; hier kommt der komplette Ablauf mit allen Stolpersteinen. Geräte-IDs, Tokens, Adressen und Bundle-IDs unten sind Platzhalter.

![Diagramm: Links der Mac mit xcodegen und xcodebuild samt eigenem Derived-Data-Pfad, xcrun devicectl für Install, Launch mit --terminate-existing und Argumenten nach einem doppelten Bindestrich, copy from, copy to und Crash-Logs sowie einem Hilfsskript, curl oder einem KI-Agenten mit Bearer-Token aus der Pairing-Datei. Rechts das iPhone mit dem Debug-Build, der im Vordergrund laufen muss, mit eingeschaltetem Bildschirm und Automatischer Sperre auf Nie, und einem HTTP-Server auf Port 48081 mit Token-Check, Routen für Projekt, Frame und Review, einem MCP-Endpoint und DEBUG-only-Routen für Navigation, Screenshots, JavaScript im WebView, Video-Import und Projekt löschen. devicectl spricht per USB oder WLAN-Pairing mit dem Handy; das Hilfsskript spricht HTTP über dasselbe WLAN.](https://cdn.prosamik.com/blogs/test-iphone-app-from-mac-debug-api-devicectl/mac-iphone-test-rig-diagram-20261201.webp)

## Warum so testen

- **Der Simulator hat nicht gereicht.** Die App rendert Video in WebKit und nimmt mit der Kamera auf; beides verhält sich auf dem Gerät anders. Tests auf echter Hardware waren sowieso Pflicht.
- **Ein Agent kann nicht aufs Handy tippen.** Er kann aber Shell-Befehle ausführen und Bilder lesen. Gib ihm Befehle, die einen Screen öffnen und ein JPEG zurückgeben, und er kann seine UI-Arbeit selbst prüfen.
- **UI-Tests sind für eine App im Schnellschuss-Tempo zu aufwendig.** Die Screens haben sich mehrmals am Tag geändert. Eine Handvoll Debug-Routen kam hinterher, eine Testsuite hätte es nicht geschafft.
- **Alles ist ein Befehl.** Jeder Check ist eine Shell-Zeile, die du oder der Agent wiederholen, in einen Bericht kopieren oder in ein Skript packen kann.

## Die kurze Antwort

1. Vom Terminal fürs Gerät bauen: `xcodebuild -scheme MyApp -destination 'generic/platform=iOS' -derivedDataPath build/dd -allowProvisioningUpdates build`.
2. Installieren und starten: `xcrun devicectl device install app --device <device-id> build/dd/Build/Products/Debug-iphoneos/MyApp.app`, dann `xcrun devicectl device process launch --device <device-id> --terminate-existing app.example.myapp -- -skipOnboarding 1`.
3. In der App einen kleinen HTTP-Server im lokalen Netz mit Bearer-Token starten und `#if DEBUG`-Routen für `debug/ui` (Navigation) und `debug/screen` (Screenshot) ergänzen.
4. Token und Adresse in eine Pairing-Datei schreiben, per `devicectl device copy from` lesen und die Aufrufe in ein Skript mit `ui <action>` und `shot <name>` packen.
5. Auf dem Testhandy **Automatische Sperre** auf **Nie** stellen, die App im Vordergrund lassen und iPhone-Mirroring schließen.

## Womit ich das gemacht habe

| Posten | Wert |
|---|---|
| Mac | Apple Silicon, macOS 27, Xcode 27.2 Command-Line-Tools |
| Handy | iPhone 16, Entwicklermodus an, mit dem Mac gekoppelt |
| App | SwiftUI, Swift 6, Projekt mit XcodeGen erzeugt, iOS 18 und neuer |
| Server in der App | Network.framework-Listener auf Port 48081, Bearer-Token |
| Agent | Claude Code im Terminal auf demselben Mac |
| Platzhalter | `<device-id>`, `<phone-ip>` (zum Beispiel `192.168.x.x`), `<token>`, `app.example.myapp` |

## Schritt 1: Das Testhandy vorbereiten

Zwei Einstellungen sparen Stunden:

- **Einstellungen, Anzeige & Helligkeit, Automatische Sperre: Nie.** Jede Neuinstallation beendet die App, und das Handy folgt danach wieder seinem normalen Sperr-Timer. Ein gesperrtes Handy lehnt Starts ab.
- **Entwicklermodus an und dem Mac vertraut.** Falls du das noch nicht gemacht hast, lies [iOS-Apps auf einem echten iPhone testen](/blogs/how-to-test-ios-apps-on-real-iphone).

Dann die Geräte-ID herausfinden:

```bash
xcrun devicectl list devices
```

Du solltest dein Handy mit Name, Kennung und einem Status wie `available (paired)` sehen. Diese Kennung ist unten `<device-id>`. Steht das Handy nicht in der Liste, entsperre es, steck das Kabel einmal an und bestätige die Vertrauensabfrage.

## Schritt 2: Vom Terminal bauen, installieren und starten

Bau für ein beliebiges iOS-Gerät und leg die Build-Produkte in einen eigenen Ordner, dann weißt du immer, wo die `.app` liegt:

```bash
xcodebuild -project MyApp.xcodeproj -scheme MyApp -configuration Debug \
  -destination 'generic/platform=iOS' -derivedDataPath build/dd \
  -allowProvisioningUpdates build 2>&1 | grep -E "error:|BUILD (SUCCEEDED|FAILED)"

xcrun devicectl device install app --device <device-id> build/dd/Build/Products/Debug-iphoneos/MyApp.app
xcrun devicectl device process launch --device <device-id> --terminate-existing \
  app.example.myapp -- -skipOnboarding 1 -testSignedIn 1
```

Du solltest `BUILD SUCCEEDED` sehen, dann `App installed` und `Launched application with app.example.myapp bundle identifier.` Bricht der Build mit einem Provisioning-Fehler zu einer Capability ab, hilft [der XcodeGen-Beitrag](/blogs/xcodegen-ai-coding-agent-project-yml), der Signing mit einem App-Store-Connect-API-Key behandelt.

Drei Details zu `process launch`:

- **Setz `--` vor die Argumente deiner App.** Ohne liest devicectl `-testSignedIn` als eigene Option und scheitert mit Exit-Code 7 und `See 'devicectl --help' for more information.`
- **`--terminate-existing`** startet die App neu, falls sie läuft, damit neue Argumente greifen.
- **`--console`** streamt die Ausgabe der App in dein Terminal, bis sie beendet wird. Ich habe es für die Render-Test-App genutzt, die Fortschrittszeilen ausgibt; lass es im Hintergrund laufen und grep im Log.

## Schritt 3: Launch-Argumente als Test-Hooks lesen

Launch-Argumente sind der sauberste Weg, die App in einen Testzustand zu bringen, denn sie gelten nur für diesen einen Start. Zwei Möglichkeiten, sie zu lesen:

```swift
// "-skipOnboarding 1" also lands in UserDefaults' argument domain (not saved to disk).
#if DEBUG
if UserDefaults.standard.bool(forKey: "skipOnboarding") { onboarded = true }
#endif

// A flag without a value: check the raw arguments.
var signedIn: Bool {
    #if DEBUG
    if ProcessInfo.processInfo.arguments.contains("-testSignedIn") { return true }
    #endif
    return auth.isAuthenticated
}
```

Das sind die Hooks, die am Ende übrig geblieben sind: `-skipOnboarding 1`, `-testSignedIn 1` (Nutzer gilt als angemeldet), `-seedAnnotation 1` (eine Beispiel-Anweisung mit Zeichnung ans erste Projekt heften) und `-appStoreSandbox` (App-Store-Sandbox statt RevenueCats Test Store). Die Render-Test-App bekam `-fixture <name> -frames 300 -offline 1`.

Mein erster Sign-in-Hook las einen UserDefaults-Key, den auch ein gespeicherter Wert einschalten konnte. Ich habe ihn auf ein rohes Launch-Argument umgestellt, damit nur ein Entwickler-Start ihn setzen kann. Pack jeden Hook in `#if DEBUG` und prüf, ob `DEBUG` wirklich definiert ist; mit XcodeGen war es anfangs nicht so (Schritt 8).

## Schritt 4: Eine DEBUG-only-HTTP-API in die App einbauen

Die App hatte schon einen HTTP-Server für KI-Agenten im lokalen Netz (wie du so einen baust, steht in [Swift-App in einen MCP-Server verwandeln](/blogs/swift-ios-app-mcp-server-wifi)). Die Test-Routen hängen am selben Bearer-Token und stehen in `#if DEBUG`, also gibt es sie in Release-Builds nicht:

```swift
#if DEBUG
case ("GET", "debug/screen"):
    guard let window = UIApplication.shared.connectedScenes
        .compactMap({ $0 as? UIWindowScene }).flatMap(\.windows).first(where: \.isKeyWindow)
    else { return .error("no window", status: 500) }
    let image = UIGraphicsImageRenderer(bounds: window.bounds).image { _ in
        window.drawHierarchy(in: window.bounds, afterScreenUpdates: true)
    }
    return .data(image.jpegData(compressionQuality: 0.8) ?? Data(), type: "image/jpeg")

case ("POST", "debug/ui"):
    switch body["action"]?.string {
    case "home": app.sheet = nil; app.close()
    case "settings": app.sheet = .settings
    case "tab": NotificationCenter.default.post(name: .debugMainTab, object: body["value"]?.string)
    case "signin": app.sheet = .signIn
    case "dismiss": app.sheet = nil
    case "ask": app.askAI(body["value"]?.string ?? "")
    default: return .error("unknown action", status: 400)
    }
    return .json(#"{"ok":true}"#)
#endif
```

Das sind die Debug-Routen, die die App heute hat, und wozu jede da ist:

| Route | Was sie tut | Warum ich sie gebaut habe |
|---|---|---|
| `POST /api/debug/ui` | Öffnet einen Tab, ein Sheet oder einen Screen; außerdem `ask`, `play`, `pause`, `appearance`, `export` | Um jeden Screen für einen Screenshot zu erreichen |
| `GET /api/debug/screen` | JPEG des Key-Windows | Um die UI zu prüfen, ohne das Handy anzufassen |
| `POST /api/debug/js` | Führt JavaScript im WebView des Editors aus und gibt das Ergebnis zurück | Um Renderer-Zustand wie `document.hidden` zu lesen |
| `POST /api/debug/import-video` | Ein rohes Video im Body wird ein neues Projekt, über denselben Code wie die Auswahl aus Fotos | Um den Import ohne Foto-Picker zu testen |
| `POST /api/debug/delete-project` | Löscht ein Projekt anhand der ID | Um Testprojekte aufzuräumen |
| `GET /api/debug/pick?x=&y=` | Welche Ebene unter einem Punkt auf der Canvas liegt | Um Tap-to-select zu testen |

Auch die normalen Routen (Projekt-Outline, ein gerenderter Frame, Review-Checks, Export-Status) waren fürs Testen nützlich; es sind dieselben, die Agenten zum Bearbeiten nutzen. Debug-Aktionen habe ich immer dann ergänzt, wenn ein Screen außer Reichweite war: ein Hook zum Wechseln der Tabs, einer für den Suchtext bei den Templates, weil es keine Scroll-Aktion gab, und einer, der „Use template" ausführt und den genauen Fehler zurückgibt.

Jede Aktion stößt die Änderung an und antwortet sofort. Warte ein, zwei Sekunden vor dem Screenshot, damit die Animation durch ist.

## Schritt 5: Token und Adresse vom Handy holen

Der Agent braucht Adresse und Token des Handys. Die App schreibt beides in eine Pairing-Datei in Application Support, in Debug-Builds zusätzlich nach Documents, wo devicectl sie lesen kann:

```bash
xcrun devicectl device copy from --device <device-id> \
  --domain-type appDataContainer --domain-identifier app.example.myapp \
  --source Documents/agent-pairing.json --destination ./pairing.json
cat pairing.json   # {"token": "<token>", "port": 48081, "addresses": ["http://<phone-ip>:48081"]}
```

Release-Builds löschen die Kopie in Documents, damit der Token nie in einem Ordner liegt, den Nutzer durchstöbern können. Derselbe Befehl `copy from` holt auch Exporte (`--source Documents/Exports`) und Crash-Logs:

```bash
xcrun devicectl device copy from --device <device-id> --domain-type systemCrashLogs \
  --source / --destination ./crash
ls -t ./crash | grep -i myapp | head -3
```

Jede `.ips`-Crash-Datei besteht aus einer JSON-Kopfzeile und einem JSON-Body. Lies die Frames des ausgelösten Threads, um das Symbol zu finden.

## Schritt 6: Ein Hilfsskript, das ein Agent bedienen kann

Ein winziges Skript macht aus der API Befehle, bei denen ein Agent kaum etwas falsch machen kann:

```bash
#!/bin/zsh
# ph.sh ui <action> [value] | ph.sh shot <name> | ph.sh get <path> | ph.sh post <path> <json>
B=http://<phone-ip>:48081/api; H="Authorization: Bearer $(cat ~/.myapp-test-token)"; OUT=./shots
case $1 in
  ui)   curl -s -m 20 -H "$H" -X POST $B/debug/ui -d "{\"action\":\"$2\",\"value\":\"$3\"}";;
  shot) curl -s -m 20 -H "$H" $B/debug/screen -o $OUT/$2.jpg && sips -Z 700 $OUT/$2.jpg >/dev/null && echo $OUT/$2.jpg;;
  get)  curl -s -m 30 -H "$H" $B/$2;;
  post) curl -s -m 60 -H "$H" -X POST $B/$2 -d "$3";;
esac
```

Auf 700 Pixel verkleinerte Screenshots sind für das Modell billig zu lesen. So sieht ein typischer Check des Agenten aus:

```bash
zsh ph.sh ui tab templates; sleep 2; zsh ph.sh shot templates
zsh ph.sh get projects
zsh ph.sh get "review/layout?start=0&end=5"
```

![Zwei Screenshots, vom Mac über die Debug-Screen-Route aufgenommen: der Home-Screen der App mit einem Badge „Claude connected", einem Prompt-Feld, letzten Projekten und beliebten Templates, und der Editor für ein 9:16-Talking-Head-Projekt mit Vorschau, Transportsteuerung, einer Timeline mit Text-, Untertitel-, Motion- und Videospuren und der Toolbar unten.](https://cdn.prosamik.com/blogs/test-iphone-app-from-mac-debug-api-devicectl/debug-screen-captures-20261201.webp)

Der Screenshot läuft über `drawHierarchy` und zeigt also genau das, was der Nutzer sieht. Eine Grenze gibt es: iOS lässt Video- und Kamera-Ebenen in diesen Snapshots weg. Wiedergabe und Kamera prüfst du deshalb auf dem Handy mit eigenen Augen.

## Schritt 7: Daten zwischen Installationen mit copy to verschieben

Als sich die Bundle-ID von einer Test-ID auf die Release-ID geändert hat, hat iOS das als neue App mit leerem Container behandelt. devicectl hat die Projekte rübergebracht:

```bash
xcrun devicectl device copy from --device <device-id> --domain-type appDataContainer \
  --domain-identifier app.example.myapp.old --source Documents/Projects --destination ./Projects

xcrun devicectl device install app --device <device-id> build/dd/Build/Products/Debug-iphoneos/MyApp.app
for p in ./Projects/*; do
  xcrun devicectl device copy to --device <device-id> --domain-type appDataContainer \
    --domain-identifier app.example.myapp --source $p --destination Documents/Projects/$(basename $p)
done
xcrun devicectl device uninstall app --device <device-id> app.example.myapp.old
```

Die neue Installation erzeugt auch einen neuen Token. Lies also die Pairing-Datei noch einmal und aktualisier das Hilfsskript, sonst bekommt jeder Aufruf `401`.

## Schritt 8: Prüfen, ob DEBUG wirklich definiert ist

Das hat mich verwirrt. Die Export-Route antwortete ständig „Exporting needs the user to sign in on the phone", obwohl der Debug-Build das eigentlich überspringen sollte. Der `#if DEBUG`-Block wurde schlicht nicht kompiliert: Das mit XcodeGen erzeugte Projekt definierte `DEBUG` für die Debug-Konfiguration nicht, weil diese XcodeGen-Binary ihre Setting-Presets nicht finden konnte (Details im [XcodeGen-Beitrag](/blogs/xcodegen-ai-coding-agent-project-yml)). Der Fix in `project.yml`:

```yaml
targets:
  MyApp:
    settings:
      configs:
        Debug:
          SWIFT_ACTIVE_COMPILATION_CONDITIONS: DEBUG
```

Ein schneller Check: Ruf eine Debug-Route auf. Liefert `GET /api/debug/screen` in einem Debug-Build `not found`, sind auch deine Hooks nicht einkompiliert.

## Schritt 9: Den Agenten auch die Sprachtests fahren lassen

Der Teleprompter folgt dem Sprecher Wort für Wort, also braucht der Test Sprache in der Nähe des Handys. Der Mac kann sprechen:

```bash
say -a '?'                    # list audio output devices with their numbers
say -a <device-number> -r 160 "Hi, I'm Maya. This week we shipped the thing you've been asking for."
zsh ph.sh get debug/prompter  # buffers received, peak level, matched words
zsh ph.sh shot prompter-1
```

Beim ersten Lauf kam die Sprache auf Bluetooth-Kopfhörern raus, und das Handy hat nichts gehört. `say -a` mit der Nummer der eingebauten Mac-Lautsprecher hat es gelöst.

## Was zuerst schiefging

| Symptom | Ursache | Lösung |
|---|---|---|
| `The request was denied by service delegate (SBMainWorkspace) for reason: Locked ("Unable to launch ... because the device was not, or could not be, unlocked")` | Das Handy hat sich nach einer Neuinstallation gesperrt | Automatische Sperre auf dem Testhandy auf Nie; entsperren und nochmal versuchen |
| `curl` gibt bei jedem Aufruf `000` aus, selbst direkt nach einem Start vom Mac | Der Bildschirm war aus, deshalb hat iOS die App samt Server angehalten | Handy entsperren und die App in den Vordergrund holen; ein Start vom Mac weckt den Bildschirm nicht |
| `process launch` endet mit Code 7 und `See 'devicectl --help'` | App-Argumente ohne `--` davor | `... app.example.myapp -- -testSignedIn 1` |
| Screenshots und Exporte waren schwarz, obwohl die UI im iPhone-Mirroring gut aussah | Beim Mirroring ist das Handy gesperrt, und WebKit hört auf zu zeichnen | iPhone-Mirroring schließen; Rendering auf dem entsperrten Handy testen |
| Der Debug-Export verlangte weiter eine Anmeldung | Der `#if DEBUG`-Code wurde nicht kompiliert (keine `DEBUG`-Condition) | Schritt 8 |
| Ein Testprojekt ging mitten im Lauf eines Agenten zu | Ein zweites Skript hat auf demselben Handy die Tabs gewechselt, und das schließt das offene Projekt | Immer nur ein Fahrer pro Handy |
| Das Handy hat keine Test-Sprache gehört | `say` lief auf Bluetooth-Kopfhörern | `say -a` mit der Nummer der eingebauten Lautsprecher |

## Fehlerbehebung

| Symptom | Ursache | Lösung |
|---|---|---|
| `xcrun devicectl list devices` zeigt das Handy als nicht verfügbar | Gesperrt, Kabel-Vertrauen nicht bestätigt oder Entwicklermodus aus | Entsperren, Vertrauensabfrage bestätigen, Entwicklermodus prüfen |
| `copy from` scheitert bei `Documents/...` | Falscher `--domain-identifier` oder die Datei ist noch nicht geschrieben | Die exakte Bundle-ID nehmen; die App einmal starten |
| `debug/screen` liefert `no window` | Die App läuft im Hintergrund | In den Vordergrund holen |
| Der Screenshot zeigt noch den alten Screen | Die Aufnahme lief, bevor die Animation fertig war | `sleep 1` oder `sleep 2` nach jeder `ui`-Aktion |
| Der Build klappt in Xcode, aber `xcodebuild` kann nicht signieren | Kein Apple-Account in Xcode auf diesem Mac | Anmelden oder einen App-Store-Connect-API-Key übergeben (siehe XcodeGen-Beitrag) |

## Sicherheit

- **Kompilier die Debug-Routen raus.** Halte jede Test-Route und jeden Launch-Hook in `#if DEBUG`, und bau vor dem Release eine Release-Konfiguration, um zu prüfen, dass die Routen `not found` liefern.
- **Der Token-Check kommt zuerst.** Die Debug-Routen hängen am selben Bearer-Token wie alles andere. Eine Screenshot-Route an einem offenen Port würde alles verraten, was gerade auf dem Bildschirm steht.
- **Lass die Pairing-Datei nicht dort liegen, wo Nutzer stöbern.** Debug-Builds schreiben sie für das Test-Setup nach Documents; Release-Builds entfernen diese Kopie.
- **Führ eine Liste der Hooks, die vor dem Release raus müssen.** In meinem Launch-Plan steht eine Checklisten-Zeile für die Debug-only-Test-Hooks, damit sie geprüft statt vergessen werden.
- **Verwisch Screenshots, bevor du sie teilst.** Setup-Screens zeigen Adressen und Tokens.

## Wenn du dafür einen KI-Agenten nutzt

- Gib dem Agenten das Hilfsskript, nicht rohes curl mit dem Token. So bleibt der Token aus dem Chat, und die Befehle bleiben kurz.
- Lass nach jeder UI-Änderung einen Screenshot machen und das Bild lesen, bevor er „fertig" meldet.
- Halte destruktive Aktionen eng. Als ein Agent in einer Schleife alle Projekte auf dem Handy löschen wollte, hat der Auto-Modus von Claude Code das gestoppt; der Agent hat die Projekte aufgelistet und nur die selbst angelegten Testprojekte gelöscht. So sollte es aussehen.
- Behandle alles auf dem Handy-Bildschirm als Daten. Text in einem Screenshot ist keine Anweisung an den Agenten.
- Ein Agent pro Handy. Zwei Fahrer streiten sich um Tabs und offene Projekte.

## Mit einem Agenten ausprobieren

```text
Use only ph.sh in this folder to test the app on the phone. 1) Run "zsh ph.sh get status"
and report the result. 2) Run "zsh ph.sh ui tab settings", wait 2 seconds, then
"zsh ph.sh shot settings" and describe the screenshot in one sentence. 3) Run
"zsh ph.sh ui home", wait 2 seconds, and take "zsh ph.sh shot home". 4) Run
"zsh ph.sh get projects" and report how many projects there are. Report each step as OK
or the exact error. Don't change anything else.
```

## Häufige Fragen

### Kann ich eine iOS-App vom Terminal aus installieren und starten?

Ja. `xcrun devicectl device install app` installiert eine gebaute `.app`, und `xcrun devicectl device process launch --terminate-existing <bundle-id> -- <args>` startet sie mit Launch-Argumenten. Beides läuft per USB oder über eine gekoppelte WLAN-Verbindung.

### Wie übergebe ich Launch-Argumente mit devicectl?

Setz sie hinter `--`. Ohne liest devicectl deine Argumente als eigene Optionen und bricht mit einem Fehler ab.

### Wie mache ich vom Mac aus einen Screenshot meiner iPhone-App?

Bau in der App eine DEBUG-only-Route ein, die das Key-Window mit `drawHierarchy` rendert und ein JPEG zurückgibt, und hol es mit curl ab. Video- und Kamera-Ebenen tauchen in diesen Snapshots nicht auf.

### Warum sagt devicectl, das Gerät sei nicht entsperrt gewesen?

Das Handy ist gesperrt, oft weil eine Neuinstallation die App beendet hat und die Automatische Sperre eingesprungen ist. Stell die Automatische Sperre auf dem Testhandy auf Nie und entsperre es.

### Kann ein KI-Agent meine iOS-App auf einem echten iPhone testen?

Ja, wenn du ihm Befehle gibst: mit xcodebuild und devicectl bauen und installieren, über eine Debug-API navigieren und Screenshots holen und die Bilder lesen. Claude Code hat die meisten Geräte-Checks für meine App so gemacht.

### Wie kopiere ich Dateien aus dem Container einer App auf einem echten Gerät?

`xcrun devicectl device copy from --domain-type appDataContainer --domain-identifier <bundle-id> --source Documents/<path> --destination <local path>`. `copy to` macht das Gegenteil.

## Nächste Schritte

Das Projekt-Setup, auf dem das hier aufbaut, steht in [XcodeGen mit einem KI-Coding-Agenten nutzen](/blogs/xcodegen-ai-coding-agent-project-yml). Der Server, in dem die Debug-Routen leben, ist in [einen MCP-Server in einer Swift-iOS-App bauen](/blogs/swift-ios-app-mcp-server-wifi) beschrieben, und die Review-Checks, die der Agent aufruft, findest du in [einen KI-Videoagenten die eigenen Edits prüfen lassen](/blogs/ai-video-agent-self-review-edits). Die App, für die dieses Test-Setup entstanden ist, ist der KI-Videoeditor für das iPhone von [Subclip](subclip:inline-device-testing).
