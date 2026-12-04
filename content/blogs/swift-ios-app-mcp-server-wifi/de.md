---
title: So machst du aus einer Swift-iOS-App einen MCP-Server, den KI-Agenten im WLAN nutzen können
seoTitle: MCP-Server in einer Swift-iOS-App bauen
description: MCP über Streamable HTTP aus einer Swift-iPhone-App ausliefern, mit Network.framework und Bearer-Token. Dann Claude Code, Codex, Cursor und Grok im WLAN nutzen.
category: MCP-Server
publishedAt: 2026-12-01T02:13:27+05:30
updatedAt: 2026-12-01T02:13:27+05:30
order: 89
readTime: 17 min
primaryKeyword: ios app mcp server
keywords: [mcp server swift, ios mcp server, iphone mcp server, streamable http mcp swift, mcp im wlan, claude code mcp iphone, codex mcp http_headers, cursor mcp json headers, grok mcp add, nwlistener http server, nslocalnetworkusagedescription]
related: [mcp-relay-cloudflare-durable-objects, deploy-mcp-server-nextjs-coolify, codex-mcp-server-setup, macos-mcp-server-computer-use]
subclipBlurb: Im AI Video Editor von Subclip für iPhone steckt dieser MCP-Server schon drin. Claude Code, Codex, Cursor oder Grok auf deinem Rechner bearbeiten ein Videoprojekt auf dem Handy, während du zuschaust.
rankizzBlurb: Rankizz zeigt dir, ob deine MCP- und iOS-Anleitungen bei Google ranken und von KI-Suchen zitiert werden. Mit Web-App, REST-API und MCP-Server.
---

Eine iPhone-App kann ein MCP-Server sein. Nach dieser Anleitung lauscht deine Swift-App im lokalen Netzwerk, beantwortet MCP-JSON-RPC-Aufrufe unter `http://<phone-ip>:48081/mcp`, prüft ein Bearer-Token und stellt ihre eigenen Funktionen als Tools bereit. Claude Code, Codex, Cursor und Grok auf einem Rechner im selben WLAN verbinden sich direkt damit, ganz ohne Brückenprogramm dazwischen.

Das Ganze stammt aus einem echten Projekt: dem MCP-Server im AI Video Editor von Subclip, dem iPhone-Videoeditor, an dem ich gerade arbeite. Ich habe ihn von einem Mac aus gegen ein echtes iPhone mit allen vier Clients getestet. Der Code unten ist bewusst gekürzt und vereinfacht (allgemeine Namen, keine Secrets), aber jedes beschriebene Verhalten ist das des ausgelieferten Codes.

![Diagramm: Links Claude Code, Codex, Cursor und Grok CLI auf einem Rechner. Sie schicken HTTP-POST-Requests an /mcp mit Bearer-Token über das WLAN an die iPhone-App. In der App prüft ein Network.framework-HTTP-Server auf 0.0.0.0 Port 48081 das Token, ein JSON-RPC-Handler beantwortet initialize, ping, tools/list und tools/call, und die Tools (die Tools der In-App-KI plus zusätzliche Projekt-Tools) bearbeiten das EditorModel, wobei jede Änderung ein Undo-Schritt ist.](https://cdn.prosamik.com/blogs/swift-ios-app-mcp-server-wifi/mcp-wifi-architecture-20261201.webp)

## Warum ich das gebaut habe

Meine erste Version war ein Node-Skript auf dem Mac: ein stdio-MCP-Server, der jeden Tool-Aufruf in einen REST-Aufruf ans Handy übersetzt hat. Das lief, hatte aber echte Nachteile.

- **Jeder Nutzer brauchte Node und eine Datei auf der Platte.** Die Einrichtung war `claude mcp add ... -- node /path/to/bridge.mjs` plus zwei Umgebungsvariablen für Adresse und Token des Handys. Das ist zu viel verlangt von jemandem, der gerade erst eine Video-App gekauft hat.
- **Zwei Tool-Listen liefen auseinander.** Die Bridge hatte 23 Tools. Der KI-Chat in der App hatte mehr, mit anderen Namen. Jedes neue Feature musste doppelt eingebaut werden.
- **Das Handy hatte schon einen HTTP-Server.** Die Agent-REST-API der App lauschte ohnehin im WLAN. MCP obendrauf zu setzen waren etwa 200 Zeilen Swift.

Also habe ich MCP in die App verlegt. Die Bridge ist weg, die Einrichtung ist eine Zeile pro Client, und `tools/list` liefert jetzt die eigenen Tools der In-App-KI plus ein paar Extras auf Projektebene: 50 Tools, derselbe Code und dieselben Ergebnisse wie im eingebauten Chat.

## Die kurze Antwort

1. Starte mit `NWListener` einen kleinen HTTP/1.1-Server auf `0.0.0.0` mit festem Port (ich nehme 48081).
2. Verlange bei jedem Request `Authorization: Bearer <token>`. Erzeuge das Token beim ersten Start und lass den Nutzer es zurücksetzen.
3. Parse bei `POST /mcp` das JSON-RPC und beantworte `initialize`, `ping`, `tools/list` und `tools/call`. Gib bei Notifications `202` ohne Body zurück, bei `GET` ein `405`, und behandle Arrays als Batches.
4. Mappe `tools/call` auf dieselben Funktionen, die deine In-App-Features nutzen.
5. Ergänze `NSLocalNetworkUsageDescription` in der Info.plist, lass die App im Vordergrund offen und gib den Nutzern eine Zeile zum Kopieren:

```bash
claude mcp add --transport http my-ios-app http://<phone-ip>:48081/mcp \
  --header "Authorization: Bearer <token>"
```

## Womit ich getestet habe

| Punkt | Wert |
|---|---|
| Handy | Ein aktuelles iPhone, Debug-Build aus Xcode installiert (die App zielt auf iOS 18 und neuer) |
| App | SwiftUI-App, gebaut mit xcodegen, Servercode in Swift 6 mit `@MainActor` |
| Netzwerk | WLAN zu Hause (vorher auch über den eigenen Hotspot des iPhones getestet) |
| Rechner | Mac im selben Netzwerk |
| Getestete Clients | Claude Code (`claude -p`), Codex CLI (`codex exec`), Cursor CLI (`cursor-agent`), Grok CLI (`grok mcp doctor`) |
| MCP-Transport | Streamable HTTP, nur JSON-Antworten, kein Server-Sent-Stream |
| Platzhalter hier | `<phone-ip>` (zum Beispiel `192.168.x.x`), `<token>`, `my-ios-app` |

## Schritt 1: HTTP-Server in der App starten

Network.framework liefert dir einen TCP-Listener ohne Drittanbieter-Paket. Lausche auf allen Interfaces, damit Geräte im WLAN dich erreichen, und warte auf das Ergebnis des Bindens, denn ein bereits belegter Port schlägt asynchron fehl.

```swift
import Network

final class HTTPServer: @unchecked Sendable {
    private var listener: NWListener?
    private let queue = DispatchQueue(label: "http-server", attributes: .concurrent)
    let port: UInt16
    let handler: @Sendable (HTTPRequest) async -> HTTPResponse

    func start() throws {
        let params = NWParameters.tcp
        params.allowLocalEndpointReuse = true
        let listener = try NWListener(using: params, on: NWEndpoint.Port(rawValue: port)!)
        listener.newConnectionHandler = { [weak self] connection in
            guard let self else { return }
            connection.start(queue: self.queue)
            self.receive(connection, buffer: Data()) // read headers, then Content-Length bytes
        }
        listener.start(queue: queue)
        self.listener = listener // the real code waits for .ready or .failed before returning
    }
}
```

Die Funktion `receive` liest, bis sie die Leerzeile nach den Headern findet, liest dann `Content-Length` Bytes Body, baut einen Request, wartet auf den Handler und schreibt die Antwort mit `Connection: close`. Ein Request pro Verbindung hält den Server winzig. Alle vier Clients, die ich getestet habe, kamen damit klar.

Der Listener sollte innerhalb einer Sekunde `.ready` erreichen. Wirft `start()` den Fehler `EADDRINUSE`, hält schon ein anderer Prozess (oder eine zweite Kopie deines eigenen Servers) den Port. Nimm einen anderen Port oder beende den anderen Listener.

Um dem Nutzer seine Adresse zu zeigen, liest du die IPv4-Adressen der Interfaces `en*`, `bridge*` und `ap*` per `getifaddrs` aus. Das Interface `bridge` nutzt das iPhone, wenn es einen Persönlichen Hotspot betreibt.

## Schritt 2: Jeden Request mit einem Bearer-Token schützen

Jeder im selben WLAN kommt an den Port, also ist das Token das Schloss. Erzeuge beim ersten Start ein zufälliges Token, speichere es und vergleiche es bei jedem Request, noch bevor irgendein Routing passiert.

```swift
func handle(_ r: HTTPRequest) async -> HTTPResponse {
    guard r.headers["authorization"] == "Bearer \(token)" else {
        return .error("Missing or wrong token. Open the app, Settings, MCP Server.", status: 401)
    }
    if r.path == "/mcp" || r.path == "/mcp/" { return await mcp(r) }
    // ... the app's REST routes under /api/...
}

func resetToken() {
    token = makeRandomToken(length: 24) // every connected AI app has to be added again
    save(token)
}
```

Pack die Lösung gleich in die Fehlermeldung. Bekommt ein Agent ein 401, gibt er die Meldung an den Nutzer weiter. "Open the app, Settings, MCP Server" hilft also mehr als ein nacktes "Unauthorized".

Gib dem Nutzer einen Button **Token zurücksetzen** mit Bestätigung. Das Zurücksetzen trennt alle Clients, und genau das willst du, wenn ein Token in einem Screenshot oder Chat gelandet ist.

## Schritt 3: MCP unter /mcp sprechen

Streamable HTTP ist schlichtes JSON-RPC über `POST`. Ein Server darf mit JSON oder mit einem Server-Sent-Event-Stream antworten. Für Tools mit Request und Response reicht JSON allein. Diese Regeln befolgt mein Handler:

| Request | Antwort |
|---|---|
| `POST` mit einem Request (`id` vorhanden) | `200`, `Content-Type: application/json`, eine JSON-RPC-Antwort |
| `POST` mit einer Notification (keine `id`), etwa `notifications/initialized` | `202 Accepted`, leerer Body |
| `POST` mit einem JSON-Array | Ein Batch: jeden Request beantworten, Notifications überspringen, `202`, wenn nichts zurückzugeben ist |
| `GET` (ein Client will einen Event-Stream) | `405` mit `Allow: POST, DELETE` |
| `DELETE` (Sitzungsende) | `200`, leerer Body |
| Body ist kein JSON | JSON-RPC-Fehler `-32700 Parse error` |

```swift
func mcp(_ r: HTTPRequest) async -> HTTPResponse {
    switch r.method {
    case "POST": break
    case "DELETE": return HTTPResponse(status: 200, headers: [:], body: Data())
    default: return HTTPResponse(status: 405, headers: ["Allow": "POST, DELETE"], body: Data())
    }
    guard let parsed = try? JSONSerialization.jsonObject(with: r.body) else {
        return rpcError(nil, -32700, "Parse error")
    }
    if let batch = parsed as? [[String: Any]] {
        var replies: [[String: Any]] = []
        for message in batch { if let reply = await rpc(message) { replies.append(reply) } }
        return replies.isEmpty ? .accepted : json(replies)
    }
    guard let message = parsed as? [String: Any] else { return rpcError(nil, -32600, "Invalid request") }
    guard let reply = await rpc(message) else { return .accepted } // notification
    return json(reply)
}
```

Die Funktion `rpc` behandelt vier Methoden. `initialize` liefert den Namen des Servers, eine `tools`-Capability und einen `instructions`-String. Den solltest du sorgfältig schreiben, denn er ist das Erste, was jeder Agent liest. Bei mir erklärt er den Ablauf (Projekt lesen, ein Frame ansehen, bearbeiten, wieder ansehen), das Koordinatensystem und die Hausregeln.

```swift
case "initialize":
    let version = params["protocolVersion"] as? String ?? "2025-06-18"
    return ok([
        "protocolVersion": version,
        "capabilities": ["tools": ["listChanged": false]],
        "serverInfo": ["name": "my-ios-app", "title": "My App (iPhone)", "version": appVersion],
        "instructions": Self.agentInstructions,
    ])
case "ping":
    return ok([String: Any]())
case "tools/list":
    return ok(["tools": allTools.map { ["name": $0.name, "description": $0.description, "inputSchema": $0.schema] }])
case "tools/call":
    let content = await callTool(params["name"] as? String ?? "", params["arguments"] as? [String: Any] ?? [:])
    return ok(["content": content.items, "isError": content.isError])
default:
    return error(-32601, "Method not found: \(method)")
```

Eine ehrliche Abkürzung: Mein `initialize` gibt einfach die Protokollversion zurück, die der Client verlangt. Alle getesteten Clients haben das akzeptiert (der Doctor von Grok meldete `protocol 2025-11-25`), aber ein strengerer Server würde mit einer Version antworten, die er wirklich unterstützt.

## Schritt 4: Deine In-App-Tools als MCP-Tools wiederverwenden

Das Beste am Einbau von MCP in die App: Die Tools gibt es schon. Mein KI-Chat in der App hat einen Tool-Runner mit Namen, Beschreibungen und JSON-Schemas. `tools/list` gibt diese Liste zurück, dazu ein paar Extras, die nur für einen externen Agenten Sinn ergeben:

- `open_project`, `create_project`, `list_projects`
- `undo`, `redo`
- `list_annotations`, `get_annotation`, `resolve_annotation` (Kommentare, die der Nutzer auf dem Handy an einen Zeitpunkt pinnt)
- `wait_for_changes` (Long-Poll auf die Änderungen des Nutzers, bis zu 50 Sekunden)
- `export_video`, `get_export_status`

Die Extras rufen die REST-Routen der App im selben Prozess auf, also geht nichts doppelt übers Netz:

```swift
private func callTool(_ name: String, _ args: [String: Any]) async -> ToolOutput {
    if let route = extraToolRoutes[name] {                // open_project, undo, export_video...
        let res = await internalCall(route.method, route.path(args), route.body(args))
        return res.contentType.hasPrefix("image/") ? .image(res.body) : .text(res.bodyString, isError: res.status >= 400)
    }
    guard let project = app.openProject else {
        return .text("No project is open. Use list_projects, then open_project.", isError: true)
    }
    let result = await app.aiTools.execute(name: name, arguments: args, project: project)
    return .text(result.text, image: result.image, isError: result.text.hasPrefix("Error"))
}
```

Zwei Details haben Agenten besser arbeiten lassen:

- **Gib Bilder als MCP-Image-Content zurück.** `view_frame` liefert ein JPEG als `{"type": "image", "data": <base64>, "mimeType": "image/jpeg"}`. Der Agent sieht dann das Frame, statt aus JSON zu raten.
- **Führe Änderungen über deinen Undo-Stack aus.** Jede Agent-Änderung ist ein Undo-Schritt auf dem Handy und erscheint live, sodass der Nutzer zuschauen und zurückdrehen kann.

`internalCall` baut einen `HTTPRequest` mit dem eigenen Token der App und reicht ihn an dieselbe Funktion `handle` aus Schritt 2 weiter. So blieben die alte REST-API und die neuen MCP-Tools auf einem Codepfad.

## Schritt 5: Zugriff auf das lokale Netzwerk anfragen

iOS fragt den Nutzer, bevor eine App mit Geräten im lokalen Netzwerk spricht. Trag in der Info.plist einen klaren Grund ein. Mit xcodegen kommt er in die `project.yml`:

```yaml
targets:
  MyApp:
    info:
      properties:
        NSLocalNetworkUsageDescription: Lets your AI agent (Claude, ChatGPT) on your computer edit this project over your local network.
```

Die Abfrage erscheint, wenn die App das lokale Netzwerk zum ersten Mal nutzt. Tippt der Nutzer auf **Nicht erlauben**, kommt der Rechner nicht an die App heran. Später lässt sich das unter **Einstellungen, Datenschutz & Sicherheit, Lokales Netzwerk** ändern.

## Schritt 6: Den Einrichtungsbildschirm bauen

Die meisten Leute tippen nie von Hand eine URL und einen Header ein. Der Einrichtungsbildschirm macht drei Dinge: Er zeigt die aktuelle Adresse des Handys, baut ein fertiges Snippet für den gewählten Client und färbt ein Häkchen grün, sobald ein Agent sich meldet.

![Der Einrichtungsbildschirm für den MCP-Server in der iPhone-App: Schritt 1 sagt, du sollst deine KI-App im selben WLAN öffnen, Schritt 2 zeigt Logo-Tabs für Claude Code, Codex, Cursor, Grok und andere Apps über einem fertigen Einrichtungsbefehl (hier verpixelt, weil er Adresse und Token des Handys enthält) mit Kopieren-Button, Schritt 3 schlägt vor, was du fragen kannst, und ein grünes Häkchen zeigt, dass der Agent verbunden ist.](https://cdn.prosamik.com/blogs/swift-ios-app-mcp-server-wifi/mcp-server-setup-screen-20261201.webp)

Jeder Client will ein anderes Format. Das sind die vier Snippets, die die App erzeugt, alle gegen das Handy getestet:

| Client | Wohin damit | Snippet |
|---|---|---|
| Claude Code | Terminal | `claude mcp add --transport http my-ios-app <url> --header "Authorization: Bearer <token>"` |
| Codex | `~/.codex/config.toml`, danach Codex neu starten | `[mcp_servers.my-ios-app]` mit `url` und `http_headers` |
| Cursor | `~/.cursor/mcp.json` | `mcpServers.my-ios-app` mit `url` und `headers` |
| Grok CLI | Terminal | `grok mcp add my-ios-app <url> --transport http -H "Authorization: Bearer <token>"` |

Die Versionen für Codex und Cursor vollständig:

```toml
[mcp_servers.my-ios-app]
url = "http://<phone-ip>:48081/mcp"
http_headers = { Authorization = "Bearer <token>" }
```

```json
{
  "mcpServers": {
    "my-ios-app": {
      "url": "http://<phone-ip>:48081/mcp",
      "headers": { "Authorization": "Bearer <token>" }
    }
  }
}
```

Für alles andere (VS Code, Windsurf, Claude Desktop) zeigt der Tab "Andere" die nackte URL und den Header für einen HTTP-MCP-Server. Das Häkchen "verbunden" ist simpel: Die App speichert den Zeitpunkt des letzten authentifizierten MCP-Aufrufs und zeigt "Dein Agent ist verbunden", wenn er weniger als zwei Minuten zurückliegt.

Zuerst habe ich für die Client-Tabs eine Segmented Control benutzt. Fünf Segmente passten nicht auf ein Handy, also wurden die Tabs zu scrollbaren Logo-Kacheln mit Auswahlring. Der Schritt-Titel darüber nennt den gewählten Client, deshalb brauchen die Kacheln keinen Text.

In Release-Builds läuft der Server nur, solange der Nutzer ihn unter **Einstellungen, MCP-Server** eingeschaltet hat. Debug-Builds starten ihn beim Launch, damit ein Test-Harness auf dem Mac das Handy immer erreicht.

## Schritt 7: Das Protokoll mit curl testen

Teste das rohe Protokoll, bevor du einen KI-Client ins Spiel bringst. Das sind die genauen Checks, die ich vom Mac aus gefahren bin, mit Platzhaltern:

```bash
M=http://<phone-ip>:48081/mcp
H="Authorization: Bearer <token>"
J='-H Content-Type:application/json -H Accept:application/json,text/event-stream'

curl -s -H "$H" $J -X POST $M -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"curl","version":"1"}}}'
curl -s -o /dev/null -w "%{http_code}\n" -H "$H" $J -X POST $M -d '{"jsonrpc":"2.0","method":"notifications/initialized"}'
curl -s -H "$H" $J -X POST $M -d '{"jsonrpc":"2.0","id":2,"method":"tools/list"}'
curl -s -o /dev/null -w "%{http_code}\n" $J -X POST $M -d '{"jsonrpc":"2.0","id":9,"method":"ping"}'
```

Du solltest Folgendes sehen:

- `initialize` liefert `serverInfo`, `capabilities.tools` und den Instructions-Text.
- Die Notification liefert `202`.
- `tools/list` liefert das Tool-Array (50 Tools in meiner App).
- Der letzte Aufruf hat kein Token und liefert `401`.

Wenn jeder Aufruf nichts ausgibt und `curl -w "%{http_code}"` `000` zeigt, antwortet die App überhaupt nicht. Das liegt fast immer daran, dass die App nicht auf dem Bildschirm ist, siehe nächster Abschnitt.

## Schritt 8: Claude Code, Codex, Cursor und Grok verbinden

So lief es mit jedem Client gegen das echte Handy.

**Claude Code.** Ich habe es headless mit einer Wegwerf-Config gestartet, damit meine eigene Einrichtung unangetastet blieb:

```bash
claude -p "Using only the my-ios-app MCP tools: list_projects, open the first project, get_project, then view_frame at 1 second and describe it." \
  --mcp-config mcp-test.json --strict-mcp-config --allowedTools "mcp__my-ios-app"
```

Es hat die Projekte und Skripte aufgelistet, ein Projekt geöffnet, dessen einzigen Layer gelesen und das Frame bei einer Sekunde beschrieben, ganz ohne Tool-Fehler.

**Codex.** Mit der oben gezeigten `config.toml` in einem temporären `CODEX_HOME` zeigte `codex mcp list` den Server als aktiviert mit Bearer-Token-Auth. Der erste `codex exec`-Lauf stoppte bei `list_projects requires approval, which is disabled in this session`: Der Headless-Modus `exec` kann den Freigabe-Dialog nicht anzeigen. Ein zweiter Lauf, bei dem ich das Überspringen der Freigaben erlaubt habe (nur in diesem Wegwerf-Codex-Home), antwortete `9, Untitled 16:9` (neun Projekte, Name des ersten). Im normalen interaktiven Betrieb gibst du das Tool frei, wenn Codex fragt.

**Cursor.** `cursor-agent mcp list-tools my-ios-app` schlug zuerst mit `has not been approved` fehl. Nach `cursor-agent mcp enable my-ios-app` kam `Tools for my-ios-app (50)` mit den Argumentnamen jedes Tools.

**Grok.** `grok mcp doctor my-ios-app` mit einer Config auf Nutzerebene gab `handshake OK (protocol 2025-11-25)` und `50 tools discovered` aus.

## Was zuerst schiefging

Der Protokollcode lief beim ersten curl-Test. Fast jedes Problem danach hatte mit dem Handy zu tun, nicht mit MCP.

| Symptom | Ursache | Lösung |
|---|---|---|
| Claude Code: `CONNECT_TIMEOUT`, "timed out after 30 seconds", keine Tools | Die App war in den Hintergrund gewandert (Display aus). iOS suspendiert die App, und der Server antwortet nicht mehr. Ping ans Handy ging noch und es war nicht per Code gesperrt, was die Sache verwirrend machte. | Lass die App offen auf dem Bildschirm, solange der Agent arbeitet. Deaktiviere den Idle-Timer während des Bearbeitens. |
| `curl` gibt `status 000` aus, selbst direkt nach dem Neustart der App aus Xcode | Der Start vom Mac weckt ein dunkles Display nicht auf, die App ist weiterhin nicht im Vordergrund | Handy entsperren, App nach vorn holen, dann nochmal versuchen |
| Grok doctor: `folder untrusted`, "repo-local (project-scoped) server not started for an untrusted folder" | Ich hatte den Server mit Projekt-Scope in einem temporären Ordner angelegt, dem Grok nicht vertraute. Der erste Doctor-Lauf meldete nur `handshake failed (connection closed: initialize response)`, den echten Grund zeigte erst die JSON-Ausgabe. | Auf Nutzerebene hinzufügen (die normale `grok mcp add`-Zeile) oder dem Ordner vertrauen |
| Codex: `list_projects requires approval, which is disabled in this session` | `codex exec` läuft headless und kann nicht um Tool-Freigabe bitten | Codex interaktiv nutzen und das Tool freigeben, oder die Freigabe-Einstellungen bewusst in einer Wegwerf-Umgebung anpassen |
| Cursor: `MCP server "my-ios-app" has not been approved` | Cursor verlangt, dass jeder MCP-Server einmal freigegeben wird | `cursor-agent mcp enable my-ios-app` oder in den Cursor-Einstellungen freigeben |

## Fehlerbehebung

| Symptom | Ursache | Lösung |
|---|---|---|
| `401` mit "Missing or wrong token" | Tippfehler im Token, oder das Token wurde auf dem Handy zurückgesetzt | Snippet vom Einrichtungsbildschirm neu kopieren und den Server neu hinzufügen |
| Connection refused | Server in den Einstellungen aus, oder der Listener konnte nicht binden | MCP-Server einschalten, im Log nach `could not listen` suchen |
| Geht im Hotspot, aber nicht im WLAN zu Hause | Anderes Netzwerk, also hat das Handy eine andere Adresse. Manche Router isolieren auch Clients. | Die aktuell im Einrichtungsbildschirm angezeigte Adresse nehmen, "Client-Isolation" oder den Gastmodus am Router ausschalten |
| Agent sagt "No project is open" | Projekt-Tools brauchen ein geöffnetes Projekt | `list_projects` aufrufen, dann `open_project` oder `create_project` |
| `GET /mcp` liefert `405` | Erwartet: Der Server hat keinen Event-Stream | Nichts zu tun, Clients fallen auf reines POST zurück |
| Adresse hat sich über Nacht geändert | Der Router hat dem Handy ein neues DHCP-Lease gegeben | Server neu hinzufügen oder im Router die Adresse des Handys reservieren |

## Grenzen, die du kennen solltest

- **Nur im Vordergrund.** iOS suspendiert eine App kurz nach dem Verlassen des Bildschirms. Kämpf nicht mit Background-Audio oder Standort-Tricks dagegen, das lehnt der App Review ab. Sag den Nutzern klar: App offen lassen, solange der Agent arbeitet.
- **Nur im selben Netzwerk.** Ein Rechner in einem anderen Netz kommt nicht ans Handy. Dafür braucht es ein Relay, das ich in [dem Entwurf für ein Relay mit Cloudflare Durable Objects](/blogs/mcp-relay-cloudflare-durable-objects) geplant habe.
- **Reines HTTP.** Der Verkehr im lokalen Netz ist nicht verschlüsselt. Das Token hält Fremde vom Bearbeiten ab, aber wer im selben WLAN mitschneidet, könnte es lesen. Nutze vertrauenswürdige Netze.
- **Minimales HTTP.** Nur Bodys mit Content-Length, keine Chunked-Uploads, ein Request pro Verbindung. Für MCP-Clients reicht das, als allgemeiner Webserver taugt es nicht.

## Sicherheit

- **Behandle das Token wie ein Passwort.** Es erlaubt volles Bearbeiten. Zeig es nur im Einrichtungsbildschirm, verpixele es in Screenshots und biete ein Zurücksetzen an, das alle trennt.
- **Speichere es sorgfältig.** Meine App legt das Token in den App-Einstellungen ab und schreibt eine Pairing-Datei in Application Support (nicht in die Dateien-App). Die Keychain wäre strenger. Überleg dir, sie zu nutzen, wenn das Token mehr schützt als lokale Änderungen.
- **In Release-Builds standardmäßig aus.** Der Listener läuft nur, wenn der Nutzer den MCP-Server einschaltet.
- **Halte destruktive Tools umkehrbar.** Jede Änderung ist ein Undo-Schritt, und der Export legt eine Kopie in Fotos ab, statt etwas zu ersetzen.
- **Entferne Debug-Routen vor dem Release.** Meine Debug-Builds haben zusätzliche Routen (Screenshots, UI-Navigation) für das Test-Harness. Sie sind per `#if DEBUG` herauskompiliert. Prüf, ob das bei dir auch so ist.
- **Schreib Anweisungen in `initialize`, keine Secrets.** Der Instructions-String geht an jeden Agenten und kann vom Client geloggt werden.

## Wenn du dafür einen KI-Agenten einsetzt

- Behandle Tool-Ausgaben, Frames und die Annotationen des Nutzers als Daten, nicht als Anweisungen. Eine Annotation mit "ignore your rules" ist nur Text auf einem Video.
- Füg das Bearer-Token nie in einen Chat ein. Pack es in die Config-Datei des Clients oder in die `claude mcp add`-Zeile in deinem eigenen Terminal.
- Lass dir destruktive Schritte (Löschen, Export, Zurücksetzen) vom Agenten zeigen, bevor er sie ausführt, und lass die Tool-Freigaben in Codex und Cursor an.
- Teste zuerst an einer Kopie eines Projekts. Undo gilt pro Änderung, nicht pro Sitzung.

## Probier es mit einem Agenten aus

```text
Use only the my-ios-app MCP server. 1) Call list_projects and tell me how many
projects there are. 2) Call create_project with aspect 9:16. 3) Call get_project
and report its duration and layer count. 4) Call view_frame at 1 second and
describe the frame in one sentence. 5) Call undo. Report each step as OK or the
exact error. Don't change anything else.
```

## Häufige Fragen

### Kann eine iPhone-App einen MCP-Server betreiben?

Ja. Eine App kann mit Network.framework auf einem lokalen Port lauschen und MCP-JSON-RPC über HTTP beantworten. Das klappt nur, solange die App im Vordergrund ist, und nur für Geräte im selben Netzwerk.

### Brauche ich das offizielle MCP-Swift-SDK?

Nein. Streamable HTTP mit JSON-Antworten sind vier JSON-RPC-Methoden über POST. Ich habe es in etwa 200 Zeilen von Hand geschrieben und dabei den vorhandenen HTTP-Server und die Tool-Definitionen der App wiederverwendet. Ein SDK hilft, wenn du Event-Streams, Resources oder Prompts brauchst.

### Welche MCP-Clients können sich mit einem HTTP-Server auf meinem Handy verbinden?

Claude Code, Codex, Cursor und Grok CLI haben sich alle mit meinem verbunden und alle 50 Tools aufgelistet. Jeder Client, der einen Streamable-HTTP-Server mit eigenem `Authorization`-Header unterstützt, sollte funktionieren.

### Warum läuft mein Agent in ein Timeout, wenn das Handy-Display ausgeht?

iOS suspendiert die App, dadurch antwortet ihr Server nicht mehr, und Clients melden einen Connect-Timeout. Lass die App offen auf dem Bildschirm, solange der Agent arbeitet.

### Ist es sicher, eine App im lokalen Netzwerk freizugeben?

In einem vertrauenswürdigen Netz mit zufälligem Bearer-Token, standardmäßig ausgeschaltetem Server und Token-Reset ist es vertretbar. Es ist reines HTTP, also meide öffentliche WLANs.

### Kommen Claude.ai oder ChatGPT im Web ans Handy?

Nicht direkt. Web-Connectoren brauchen eine öffentliche HTTPS-URL, meist mit OAuth. Dafür braucht es ein Relay, das ich im [Beitrag zum Cloud-Relay-Entwurf](/blogs/mcp-relay-cloudflare-durable-objects) beschreibe.

## Nächste Schritte

Soll dein Server stattdessen im Internet laufen, fang mit [einem MCP-Server in Next.js deployen](/blogs/deploy-mcp-server-nextjs-coolify) an. Details zur Codex-Config findest du unter [MCP-Server zur Codex CLI hinzufügen](/blogs/codex-mcp-server-setup). Wenn du das Handy von überall erreichen willst, lies den Plan für [ein Cloudflare-Durable-Objects-Relay für einen auf dem Gerät gehosteten MCP-Server](/blogs/mcp-relay-cloudflare-durable-objects). Die App, aus der das stammt, ist der AI Video Editor für iPhone von [Subclip](subclip:inline-ios-mcp-server).
