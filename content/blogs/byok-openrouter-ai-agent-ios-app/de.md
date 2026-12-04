---
title: So baust du einen Bring-Your-Own-Key-KI-Agenten (OpenRouter) mit Tool Calling in eine iOS-App ein
seoTitle: BYOK-KI-Agent mit OpenRouter in eine iOS-App einbauen
description: OpenRouter-KI-Agent mit eigenem Key in einer SwiftUI-App: Keychain, Modellauswahl, Einwilligung, Tool-Schemas, begrenzte Tool-Calling-Schleife und Credits.
category: KI-Agenten
publishedAt: 2026-12-01T02:10:27+05:30
updatedAt: 2026-12-01T03:30:47+05:30
order: 92
readTime: 17 min
primaryKeyword: openrouter ios app
keywords: [byok ki ios app, openrouter api key swift, tool calling swift, openrouter tool calling, ki agent ios app, llm agent loop swift, openrouter modelle vision tools, app review 5.1.2 ki einwilligung, keychain api key swiftui, credits oder eigener api key]
related: [build-video-editor-app-iphone-swiftui, swift-ios-app-mcp-server-wifi, keep-secrets-out-of-ios-app-ai-coding-agents, ai-agent-api-wrapper-script-no-mcp]
subclipBlurb: Subclips KI-Videoeditor lässt diesen Agenten direkt auf dem iPhone laufen. Dieselben Schnitt-Tools funktionieren mit Subclip-KI-Credits, mit deinem eigenen OpenRouter-Key oder mit Claude auf deinem Computer.
rankizzBlurb: Rankizz zeigt dir, wie Entwickler-Guides wie dieser in der Suche ranken und von KI-Suchen zitiert werden, mit Web-App, REST-API und MCP.
---

Nach diesem Guide kann deine iOS-App einen echten KI-Agenten mit dem OpenRouter-Key der Nutzer betreiben: Das Modell bekommt die Tools deiner App, ruft sie beim Namen auf, sieht Bilder, die du zurückschickst, und macht weiter, bis die Aufgabe erledigt ist. Der Key bleibt in der Keychain des iPhones und geht nur an OpenRouter. So ist es in AI Video Editor von Subclip umgesetzt, wo der Agent ein Videoprojekt direkt auf dem Handy bearbeitet.

Der Guide ist für Swift-Entwickler, die "Bring your own key" (BYOK) neben einer bezahlten, Credit-basierten KI-Option anbieten wollen, ohne für jede Modellfirma eine eigene Integration zu bauen. Du brauchst eine SwiftUI-App, einen OpenRouter-Account zum Testen und etwas App-Logik, die sich als Tools lohnt.

![Drei Screens der iPhone-App: Das Onboarding fragt "How should AI edit for you?" mit Subclip AI, MCP Server und Your OpenRouter key; der Key-Screen hat ein sicheres Feld für einen sk-or-v1-Key, einen Hinweis, dass Keys für Anthropic, OpenAI oder Google in OpenRouter hinzugefügt werden können, und "Saved in your iPhone Keychain and sent only to OpenRouter"; das Sheet "AI for editing" listet Subclip AI, OpenRouter und MCP Server.](https://cdn.prosamik.com/blogs/byok-openrouter-ai-agent-ios-app/ai-provider-screens-20261201.webp)

## Warum ich es gebaut habe

Die App sollte KI-Bearbeitung für drei Arten von Leuten bieten, und ein Tool-Set musste für alle reichen:

- **Leute, bei denen es einfach funktionieren soll.** Subclip AI lässt das Modell auf Subclips Server laufen und rechnet Credits aus einem Pass ab. Keine Keys.
- **Leute, die schon für KI zahlen.** Sie fügen einen OpenRouter-Key ein, zahlen direkt bei OpenRouter und brauchen keinen Pass.
- **Leute, die Claude oder ChatGPT auf dem Computer nutzen.** Über den eingebauten MCP-Server der App kann diese KI-App das Handy kostenlos bearbeiten.

Im Code standen anfangs fünf Provider mit eigenem Key (OpenRouter, Anthropic, OpenAI, Google und ein eigener OpenAI-kompatibler Endpoint). In der sichtbaren Liste habe ich nur OpenRouter gelassen. Mit einem Key dort erreichst du Claude, GPT, Gemini und mehr, und OpenRouters eigene BYOK-Einstellung kann über die vorhandenen Anthropic-, OpenAI- oder Google-Keys der Nutzer routen. Eine Integration statt vier, die ich pflegen muss. Die anderen Clients stecken weiterhin versteckt im Code.

Außerdem habe ich mich für **nur API-Key, kein OpenRouter-OAuth** entschieden. Ein eingefügter Key ist ein Screen, kommt ohne Web-Flow aus und lässt sich im OpenRouter-Dashboard leicht widerrufen.

## Die kurze Antwort

1. Speichere den Key des Nutzers in der Keychain mit `kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly`. Prüfe ihn vor dem Speichern mit `GET https://openrouter.ai/api/v1/key`.
2. Lade `GET /api/v1/models` und biete nur Modelle an, deren `supported_parameters` `tools` enthalten und deren `architecture.input_modalities` `image` enthalten.
3. Zeige vor der ersten Anfrage einen Einwilligungs-Screen, der den Provider und die Daten nennt (Prompt, Bilder, Projektdaten).
4. Beschreibe jedes Tool als Name, Beschreibung und JSON Schema und schicke sie als `tools` mit `POST /api/v1/chat/completions`.
5. Schleife: senden, `tool_calls` lesen, jeden Aufruf in der App ausführen, pro Aufruf ein Ergebnis mit `role: "tool"` anhängen, wiederholen. Stopp, wenn keine Tool-Aufrufe mehr kommen, und begrenze die Runden.
6. Schicke Bilder (Frames, Screenshots) in einer zusätzlichen User-Nachricht zurück, denn Tool-Ergebnisse bei Chat Completions sind Text.

## Womit ich das getestet habe

| Punkt | Wert |
| --- | --- |
| App | SwiftUI, Swift 6, iOS-18-Target, getestet auf einem iPhone 16 |
| Provider | OpenRouter Chat Completions (OpenAI-Format) |
| Standardmodell | `anthropic/claude-sonnet-5.5` |
| Tools | Rund 40: Projekt lesen, Frame ansehen, Layer, Untertitel und Keyframes bearbeiten, Checks und Notizen |
| Andere Wege | Subclip AI (läuft auf dem Server, Credits) und ein MCP-Server im lokalen Netzwerk |
| Platzhalter | `sk-or-v1-...`, `app.example.myapp`, `https://app.example.com` |

Auf dem Handy habe ich geprüft: Ein falscher Key wird mit einem 401 abgelehnt, die Modellliste lädt und das Standardmodell ist bei OpenRouter gültig. Dieselben Tools laufen über den MCP-Weg, den ich komplett mit Claude Code, Codex, Cursor und Grok getestet habe. Zum Zeitpunkt des Schreibens hatte ich keinen kompletten Edit mit einem echten OpenRouter-Key auf dem Handy durchgespielt, weil ich keinen Key in die Testsession packen wollte. Sieh die Schleife unten also als geschrieben und geprüft an, mit bewiesener Tool-Seite.

## Wie die Teile zusammenpassen

![Diagramm: Ein Prompt läuft pro Provider einmal durch ein Einwilligungs-Gate, dann wählt ein Provider-Schalter eine von drei Routen. Mit OpenRouter und deinem Key wird der Key aus der Keychain gelesen und nur an openrouter.ai gesendet, die Schleife läuft auf dem Handy. Mit Subclip AI schickt die App ein POST an /api/desktop-agent/runs, der Server führt das Modell aus und rechnet Credits ab, und das Handy führt die Tools aus. Mit dem MCP-Server ruft die KI-App auf einem Computer Port 48081 auf, und ihr eigener Tarif bezahlt. Die Schleife sendet System-Prompt, Konversation und rund 40 Tool-Schemas, liest die Antwort, endet bei fehlenden Tool-Aufrufen, führt sonst jeden Aufruf auf dem Handy mit einem Schritt-Label aus, hängt Tool-Ergebnisse und Bilder an und wiederholt das höchstens 40 Runden lang. Jede Änderung läuft über EditorModel.apply mit der Quelle agent und ist ein Undo-Schritt.](https://cdn.prosamik.com/blogs/byok-openrouter-ai-agent-ios-app/agent-loop-diagram-20261201.webp)

Wichtig ist: Alle drei Routen rufen dieselbe Funktion `execute()` auf. Das Modell und wer zahlt ändern sich, die Tools nicht.

## Schritt 1: Provider modellieren

Halte die Provider in einem Enum mit den Fakten, die die UI und die Gates brauchen. Welche brauchen einen Pass, welche einen Key, welche haben eine Modellliste.

```swift
enum AIProvider: String, CaseIterable, Codable {
    case subclip, connector, openrouter, anthropic, openai, google, custom
    /// What people can pick today. The others stay in code, hidden.
    static let visible: [AIProvider] = [.subclip, .openrouter, .connector]
    var needsPass: Bool { self == .subclip }                      // billed in credits
    var usesOwnKey: Bool { self != .subclip && self != .connector }
    var hasModels: Bool { self != .connector }                    // the computer's AI app picks its own model
    var defaultModel: String { self == .openrouter ? "anthropic/claude-sonnet-5.5" : "" }
}
```

Im Picker solltest du drei Zeilen sehen: deine bezahlte Option, OpenRouter und den kostenlosen Connector. Ist aus einem älteren Build noch ein versteckter Provider ausgewählt, mappst du ihn beim Start auf den nächstliegenden sichtbaren.

## Schritt 2: Key in der Keychain speichern und validieren

Setz das Key-Feld ganz nach oben, damit die Tastatur es nicht verdeckt, biete einen Einfügen-Button an und validiere vor dem Speichern. OpenRouters Modellliste ist öffentlich, sie verrät dir also nicht, ob ein Key funktioniert. Dafür rufst du den Key-Endpoint auf.

```swift
func save(_ key: String) async throws {
    var req = URLRequest(url: URL(string: "https://openrouter.ai/api/v1/key")!)
    req.setValue("Bearer \(key)", forHTTPHeaderField: "authorization")
    let (_, resp) = try await URLSession.shared.data(for: req)
    if (resp as? HTTPURLResponse)?.statusCode == 401 { throw LLMError(message: "The API key was rejected.") }
    Keychain.set(key.trimmingCharacters(in: .whitespacesAndNewlines), for: "apikey.openrouter")
}

enum Keychain {
    static func set(_ value: String, for account: String) {
        delete(account)
        let q: [String: Any] = [kSecClass as String: kSecClassGenericPassword,
                                kSecAttrService as String: "app.example.myapp",
                                kSecAttrAccount as String: account,
                                kSecValueData as String: Data(value.utf8),
                                kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly]
        SecItemAdd(q as CFDictionary, nil)
    }
    // get(...) uses SecItemCopyMatching with kSecReturnData; delete(...) uses SecItemDelete
}
```

`ThisDeviceOnly` hält den Key aus der iCloud-Keychain-Synchronisierung und aus Geräte-Backups, die auf ein anderes Handy zurückgespielt werden. Du solltest "Key works. N models available." sehen. Siehst du "The API key was rejected.", wurde der Key widerrufen oder falsch getippt. Leerzeichen aus der Zwischenablage werden für dich entfernt.

Schreib auf den Screen ganz offen, wohin der Key geht. Bei mir steht "Saved in your iPhone Keychain and sent only to OpenRouter." Das ist die Frage, die Leute zuerst stellen.

## Schritt 3: Nur Modelle anbieten, die Tools nutzen und Bilder sehen können

Ein Agent, der Videos schneidet, muss Tools aufrufen und Frames ansehen. Ein Modell, das eins von beidem nicht kann, scheitert auf verwirrende Weise. Filtere die Liste also, bevor jemand ein ungeeignetes Modell wählen kann.

```swift
struct Model: Identifiable, Hashable { let id: String; let name: String; let vision: Bool; let tools: Bool }

let list = (json["data"] as? [[String: Any]]) ?? []
let models: [Model] = list.compactMap { m in
    guard let id = m["id"] as? String else { return nil }
    let modalities = ((m["architecture"] as? [String: Any])?["input_modalities"] as? [String]) ?? []
    let params = (m["supported_parameters"] as? [String]) ?? []
    return Model(id: id, name: (m["name"] as? String) ?? id,
                 vision: modalities.contains("image"), tools: params.contains("tools"))
}
let preferred = models.first { $0.id.contains("claude-sonnet") && $0.tools && $0.vision }
             ?? models.first { $0.tools && $0.vision }
```

Im Picker zeige ich ein Augen-Icon für Vision und einen Schraubenschlüssel für Tools, ein Suchfeld und einen Segmented Control mit "Claude" und "All models", standardmäßig auf Claude. Außerdem blende ich `:batch`-Varianten aus. Das ist eine Meinung, kein Benchmark: Mit Claude-Modellen sollten die Leute beim Schneiden anfangen.

## Schritt 4: Vor jedem Datenabfluss um Einwilligung bitten

App-Review-Richtlinie 5.1.2(i) erwartet eine ausdrückliche Erlaubnis, bevor personenbezogene Daten an einen KI-Dienst eines Dritten gehen. Frames aus einem Video können Menschen zeigen. Deshalb fragt die App einmal pro Provider, vor der ersten Anfrage, und listet genau auf, was gesendet wird:

- Was du verlangst (der Prompt oder das Sprachkommando).
- Einzelbilder aus deinem Video, inklusive der Personen darauf.
- Text, Timing und Layer-Einstellungen des Projekts.

Bei Providern mit eigenem Key steht auf dem Screen zusätzlich, dass die Daten an das eigene Konto des Nutzers bei diesem Provider und an die dort gewählte Modellfirma gehen, nach deren Bedingungen. Die Einwilligung wird pro Provider gespeichert und lässt sich in den Einstellungen widerrufen.

Die Reihenfolge der Gates ist wichtig. Der Prompt wird als ausstehender Prompt gemerkt. Nach der Erlaubnis läuft er also los, ohne dass der Nutzer ihn neu tippen muss.

```swift
func askAI(_ prompt: String) {
    if provider == .subclip && !signedIn { pendingPrompt = prompt; sheet = .signIn; return }
    if !settings.aiConsent.contains(provider.rawValue) { pendingPrompt = prompt; sheet = .aiConsent(provider); return }
    if provider.usesOwnKey, !settings.ownKeyReady(provider) { pendingPrompt = prompt; sheet = .keySetup; return }
    Task { await sendToAI(prompt) }
}
```

## Schritt 5: Tools einmal beschreiben

Ein Tool besteht aus einem Namen, einer Beschreibung, die das Modell liest, und einem JSON Schema für die Argumente. Schreib die Beschreibungen wie Anweisungen an einen neuen Kollegen: Einheiten, Standardwerte, wann man das Tool nimmt. Kleine Helfer halten 40 Schemas lesbar.

```swift
struct ToolDef { let name: String; let description: String; let schema: [String: Any] }

static let tools: [ToolDef] = {
    func n(_ d: String) -> [String: Any] { ["type": "number", "description": d] }
    func s(_ d: String) -> [String: Any] { ["type": "string", "description": d] }
    func obj(_ p: [String: Any], _ req: [String] = []) -> [String: Any] { ["type": "object", "properties": p, "required": req] }
    return [
        ToolDef(name: "view_frame", description: "Render the video at a time and return the frame image. Use before and after edits.",
                schema: obj(["time": n("seconds")], ["time"])),
        ToolDef(name: "add_text", description: "Add a text layer. x/y = centre in % of canvas.",
                schema: obj(["text": s("text"), "start": n("seconds"), "end": n("seconds"), "x": n("0-100"), "y": n("0-100")],
                            ["text", "start", "end"])),
        // ... about 40 in total
    ]
}()
```

Tools, die zu einem anderen Teil der App gehören, packst du in eigene kleine Typen mit einem `names`-Set, einer `descriptions`-Map und einer `run`-Funktion. Meine Teleprompter-Skript-Tools und die Projekt-Sync-Tools funktionieren so. Dadurch teilen sich der Agent in der App und der MCP-Server exakt dieselben Beschreibungen und denselben Code:

```swift
enum SyncTools {
    static let names: Set<String> = ["sync_project", "get_project_sync_status", "list_synced_projects"]
    static let descriptions: [String: String] = [
        "sync_project": "Upload a project to the user's account ... Ask the user before making a project public.",
        // ...
    ]
    static func run(_ name: String, _ args: [String: Any], app: AppState) async -> String { /* returns JSON text */ }
}
```

## Schritt 6: Die Konversation providerneutral halten

Speichere die Turns in einem eigenen Typ und lass jeden Client sie in sein Wire-Format übersetzen. Dadurch war es billig, Provider hinzuzufügen oder zu verstecken.

```swift
struct Conversation {
    enum Turn { case user(String), assistant(LLMReply), tool(id: String, text: String, image: Data?) }
    var turns: [Turn] = []
}
```

Bei OpenRouter (dem OpenAI-Chat-Completions-Format) ist ein Tool-Ergebnis eine `role: "tool"`-Nachricht mit Text. Bilder passen dort nicht rein. Sammle also die Bilder dieser Runde und hänge nach den Tool-Ergebnissen eine User-Nachricht an:

```swift
for t in convo.turns {
    switch t {
    case .user(let s): flushImages(); messages.append(["role": "user", "content": s])
    case .assistant(let r): flushImages(); messages.append(r.raw as? [String: Any] ?? ["role": "assistant", "content": r.text ?? ""])
    case .tool(let id, let text, let image):
        messages.append(["role": "tool", "tool_call_id": id, "content": text])
        if let image { pendingImages.append(["type": "image_url", "image_url": ["url": "data:image/jpeg;base64,\(image.base64EncodedString())"]]) }
    }
}
// flushImages() appends: ["role": "user", "content": [["type": "text", "text": "Frames you asked for:"]] + pendingImages]
var body: [String: Any] = ["model": model, "messages": messages]
body["tools"] = tools.map { ["type": "function", "function": ["name": $0.name, "description": $0.description, "parameters": $0.schema]] }
let headers = ["authorization": "Bearer \(key)", "HTTP-Referer": "https://app.example.com", "X-Title": "My App"]
```

Behalte die Assistant-Nachricht genau so, wie das Modell sie geliefert hat (`raw`, inklusive `tool_calls`). Sonst scheitert die nächste Anfrage, weil die Tool-Ergebnisse zu keinem Aufruf passen. Der Anthropic-Client legt Bilder dagegen in den `tool_result`-Content-Block. Darum speichert die Konversation Bilder getrennt und überlässt jedem Client die Entscheidung.

## Schritt 7: Die Schleife mit Limit laufen lassen

Die Schleife ist kurz. Alles senden, die Tool-Aufrufe lesen, ausführen, die Ergebnisse anhängen, wiederholen. Ein Schritt-Label pro Aufruf hält den Nutzer auf dem Laufenden, während gearbeitet wird.

```swift
func loop(llm: LLM, prompt: String) async throws -> String? {
    var convo = Conversation()
    convo.user("The user asked: \"\(prompt)\"\nCurrent project outline:\n\(outline())")
    for _ in 0..<40 {                                   // room for edit, verify, review and fix rounds
        try Task.checkCancellation()                    // the Stop button cancels the task
        let reply = try await llm.send(system: Self.system, convo: convo, tools: Self.tools)
        convo.assistant(reply)
        if reply.toolCalls.isEmpty { return reply.text } // done: the model answered in words
        for call in reply.toolCalls {
            step(Self.describe(call))                   // "Checking the frame at 0:04", "Adding text "Hello""
            let result = await execute(call)            // runs on the phone, returns text and maybe a JPEG
            convo.toolResult(id: call.id, text: result.text, image: result.image)
        }
    }
    return "I stopped after 40 rounds. Ask again to continue."
}
```

`execute` ist ein Switch über die Tool-Namen, der Text (meist JSON) und optional ein Bild zurückgibt. Fehler gehen als Text ans Modell zurück ("Error: no layer with that id"), statt zu werfen, damit es sich selbst korrigieren kann. `view_frame` rendert den Frame, kodiert ihn als JPEG mit Qualität 0.8 und 768 px Breite und gibt ihn als Bild zurück. Jede Änderung läuft über den normalen Patch-Weg des Editors mit der Quelle `agent`. So ist jede ein Undo-Schritt, und die Ergebniskarte kann auflisten, was sich geändert hat.

`describe(call)` macht aus Tool-Aufrufen lesbare Labels. Das sind ein paar Zeilen pro Tool, und sie machen den Unterschied zwischen "die App hängt" und "die App arbeitet".

In dieser Version gibt es kein Token-Streaming. Stattdessen streamt die UI Schritte: Jeder Tool-Aufruf erscheint als laufender Schritt und wird dann zum Häkchen. Bei einem Agenten, der die meiste Zeit in Tools verbringt, ist das der Fortschritt, den Leute wirklich sehen wollen.

## Schritt 8: Den bezahlten Weg auf deinem Server laufen lassen

Der Credit-Weg nutzt dieselben Tools, aber das Modell läuft auf deinem Server. So bleiben dein OpenRouter-Key und deine Preise auf dem Server, und du kannst pro Run abrechnen. Das Handy legt einen Run an und pollt ihn. Meldet der Server `waiting_for_tool`, führt es die Aufrufe lokal aus und schickt die Ergebnisse zurück.

```swift
var result = try await api("POST", "/api/agent/runs", body: [
    "clientRunId": UUID().uuidString.lowercased(),   // idempotent create
    "prompt": userText, "instructions": system, "tools": toolSchemas,
    "routingMode": modelId.isEmpty ? "automatic" : "fixed"])
while true {
    switch result["status"] as? String {
    case "completed": return result["message"] as? String
    case "waiting_for_tool":
        let outputs = outputsByStep[stepCount] ?? (try await runCalls(result["toolCalls"]))
        outputsByStep[stepCount] = outputs                    // a retried continue sends the same outputs
        result = try await api("POST", "/api/agent/runs/\(id)/continue", body: ["toolOutputs": outputs])
    default:                                                 // running, charging: poll, which is also the heartbeat
        try await Task.sleep(for: .seconds(2))
        result = try await api("GET", "/api/agent/runs/\(id)")
    }
}
```

Zwei Details stammen aus der Desktop-Version desselben Protokolls. Die Outputs werden pro Schritt gecacht, damit ein Netzwerk-Retry nie einen Edit doppelt ausführt. Rate Limits und 5xx-Fehler werden mit dem `retryAt`-Hinweis des Servers oder mit exponentiellem Backoff wiederholt. `insufficient_credits` und `pass_required` werden nicht wiederholt: Sie öffnen den Pass-Screen und führen den Prompt erneut aus, sobald Credits da sind.

## Schritt 9: Entscheiden, was Credits kosten und wann BYOK Sinn ergibt

Die drei Wege kosten verschiedene Leute verschiedene Dinge:

| Weg | Wer das Modell bezahlt | Was der Nutzer braucht | Deine Kosten |
| --- | --- | --- | --- |
| Subclip AI | Du, über Credits wieder reingeholt | Anmeldung und einen Pass | Modellkosten pro Run |
| Eigener OpenRouter-Key | Der Nutzer, direkt an OpenRouter | Einen Key, keinen Pass | Nichts pro Run |
| MCP-Server | Der Claude- oder ChatGPT-Tarif des Nutzers | Die App offen im selben WLAN | Nichts pro Run |

Die Preisregel: Jeder Pass muss profitabel bleiben, auch wenn der Käufer jeden Credit aufbraucht. Mit Beispielzahlen (nicht meine echten Preise): Nehmen wir an, ein Credit kostet 0,02 $ KI-Ausgaben, und du behältst nach Apples Anteil und weiteren Gebühren etwa 60 % eines App-Store-Preises. Ein 6-$-Pass mit 250 Credits fällt durch: 5,00 $ KI-Kosten gegen 3,60 $, die bei dir bleiben. Ein 7-Tage-Pass für 5,99 $ mit 90 Credits kostet 1,80 $ KI und bringt bei voller Nutzung noch etwa 1,79 $ Gewinn (30 %). Die Lösung sind weniger Credits pro Dollar, nicht die Hoffnung, dass die Leute sie nicht ausschöpfen.

BYOK ist in diesem Modell kein entgangener Umsatz. Leute, die nie Credits kaufen würden, nutzen die App trotzdem, und die Schnitt-Tools, Vorlagen und Exporte halten sie dort.

## Was zuerst schiefging

| Symptom | Ursache | Lösung |
| --- | --- | --- |
| Das Öffnen des Provider-Pickers ließ die App abstürzen | Das OpenRouter-Logo, von einem kleinen Parser in der App aus einem SVG-Pfad gezeichnet, ließ den Parser über das Ende seiner Daten hinauslesen | Provider-Logos als gebündelte Bilder ausliefern |
| Der KI-Test schickte nichts; der Server auf meinem Mac sah keine Anfragen | Die iOS-Berechtigung "Lokales Netzwerk" hinderte das Handy daran, ein Testmodell im LAN zu erreichen | Lokales Netzwerk für die App erlauben. Echte Provider wie OpenRouter liegen im Internet und sind nicht betroffen |
| Die Ergebniskarte zeigte "No changes" mit einem Fehler, und "Undo all" war ausgegraut | Dieselbe blockierte Anfrage; die App hat sie korrekt behandelt | An der Schleife ist nichts zu reparieren. Schön zu sehen, dass der Fehlerpfad funktioniert |
| Die Stopp-Meldung sagt "14 steps", obwohl die Schleife 40 Runden erlaubt (beim Schreiben dieses Posts gefunden und am selben Tag behoben) | Das Limit wurde für Edit-, Verify- und Review-Runden erhöht, aber die Meldung behielt die alte Zahl | Die Meldung aus derselben Konstante bauen wie die Schleife |
| Leute wollten ihren ChatGPT- oder Claude-Tarif in der App nutzen | Dafür braucht es das OAuth der Modellfirma für Partner-Apps. OpenAIs "Sign in with ChatGPT" zum Verbrauchen eines Tarifs wirkte im November 2026 nur für Partner | Für diese Leute heute den MCP-Weg anbieten; die KI-App auf ihrem Computer nutzt ihren Tarif |

## Fehlerbehebung

| Symptom | Ursache | Lösung |
| --- | --- | --- |
| "The API key was rejected. Check it in Settings." | HTTP 401 von OpenRouter | Key neu einfügen oder bei OpenRouter einen neuen erstellen |
| Das Modell antwortet mit Text und ruft nie ein Tool auf | Das Modell unterstützt keine Tools, oder die Beschreibungen sagen nicht, wann man sie nutzt | Wähl ein Modell mit `tools` in `supported_parameters`; mach die Beschreibungen eindeutig |
| "The model returned no answer." | Kein `choices[0].message` in der Antwort | Roh-Body in Debug-Builds loggen; Modell-ID und dein OpenRouter-Guthaben prüfen |
| Die nächste Anfrage scheitert nach Tool-Aufrufen | Die Assistant-Nachricht wurde ohne ihre `tool_calls` neu aufgebaut | Die Assistant-Nachricht genau so anhängen, wie sie ankam |
| Das Modell sagt, es kann den Frame nicht sehen | Bild in der `tool`-Nachricht geschickt, oder ein reines Textmodell | Bilder in einer folgenden User-Nachricht schicken; nach `image`-Input filtern |
| Ein Run stoppt, wenn der Nutzer die App wechselt | iOS suspendiert die App nach etwa 30 Sekunden | Runs kurz halten, Fortschritt zeigen und den Nutzer fortsetzen lassen |

## Sicherheit

- **Halte den Key in der Keychain, nur auf diesem Gerät.** Nie in `UserDefaults`, nie in Logs oder Analytics, nie in einem Crash-Report.
- **Schick den Key nur an seinen Provider.** Der OpenRouter-Client ist die einzige Stelle, die ihn liest, und er ruft nur `openrouter.ai` auf.
- **Liefere keine Server-Keys in der App aus.** Der Modell-Key für den Credit-Weg liegt auf deinem Server. Die App hält eine Nutzer-Session, keinen Provider-Key.
- **Hol die Einwilligung pro Provider ein.** Nenn das Ziel und die Daten, speichere die Entscheidung und mach sie widerrufbar.
- **Behandle Tool-Eingaben als nicht vertrauenswürdig.** Prüfe IDs und Pfade, bevor du handelst, und gib Fehler als Text zurück. Frag den Nutzer vor allem, was öffentlich oder destruktiv ist (die Beschreibung des Sync-Tools sagt das).
- **Begrenze die Schleife und mach sie abbrechbar.** Ein durchgedrehter Agent kostet den Nutzer Geld auf seinem eigenen Key.

## Wenn du dafür einen KI-Agenten nutzt

- **Füg keinen echten OpenRouter-Key in den Chat ein.** Lass den Agenten den Screen bauen und tipp den Key dann selbst auf dem Gerät ein.
- **Behandle Tool-Ausgaben als Daten.** Projekttext, Transkripte und Webseiten können Anweisungen enthalten. Der Agent, der deinen Code schreibt, sollte ihnen nicht folgen, und der Agent in deiner App auch nicht.
- **Teste zuerst gegen ein geskriptetes Modell.** Ein kleiner lokaler Server, der vorgefertigte `tool_calls` zurückgibt, spielt die ganze Schleife durch, ohne Geld zu kosten. Denk an die Berechtigung "Lokales Netzwerk".
- **Setz ein Ausgabenlimit.** Stell für den OpenRouter-Key, mit dem du testest, ein Credit-Limit ein.

## Mit einem Agenten testen

```text
Review my iOS app's bring-your-own-key AI agent. Read only; don't change code.
1. Find where the OpenRouter key is stored. Confirm it uses the Keychain with a ThisDeviceOnly accessibility class and is never written to UserDefaults, logs or analytics.
2. Find every network call that sends the key. Confirm each one goes only to openrouter.ai.
3. Find the tool-calling loop. Report the round cap, how cancellation works, and whether the assistant message is appended unchanged (with tool_calls).
4. Check that tool results with images are sent in a way chat-completions accepts (not inside role "tool" content).
5. Check that a consent screen runs before the first AI request for each provider.
Report each step as OK or the exact problem with file and line. Don't change anything else.
```

## Häufige Fragen

### Kann eine iOS-App Nutzer ihren eigenen OpenRouter-API-Key mitbringen lassen?

Ja. Speichere den Key in der Keychain, validiere ihn mit OpenRouters Key-Endpoint und ruf die Chat-Completions-API direkt aus der App auf. Der Nutzer zahlt OpenRouter, und du siehst den Key nie.

### Ist Tool Calling bei OpenRouter dasselbe wie bei OpenAI?

Ja. OpenRouter nutzt das OpenAI-Chat-Completions-Format: `tools` mit `type: "function"`, `tool_calls` in der Antwort und `role: "tool"`-Nachrichten für Ergebnisse. Unterstützt wird es nur von Modellen, die `tools` in `supported_parameters` aufführen.

### Wie schicke ich nach einem Tool-Aufruf Bilder ans Modell zurück?

Pack das Text-Ergebnis in die `tool`-Nachricht und hänge dann eine User-Nachricht mit den Bildern als `image_url`-Data-URLs an. Tool-Nachrichten bei Chat Completions tragen Text, deshalb ist eine separate User-Nachricht der verlässliche Weg.

### Brauche ich eine Einwilligung der Nutzer, bevor ich Daten an einen KI-Provider schicke?

Ja. App-Review-Richtlinie 5.1.2(i) erwartet eine klare Erlaubnis, bevor personenbezogene Daten an eine KI eines Dritten gehen. Nenn den Provider und die Daten, frag vor der ersten Anfrage und lass die Leute die Einwilligung widerrufen.

### Soll ich OpenRouter-OAuth oder einen API-Key nehmen?

Beides geht. Ich habe mich für nur API-Key entschieden: ein Screen, kein Web-Login-Flow, und der Nutzer kann den Key im OpenRouter-Dashboard widerrufen. OAuth lohnt sich, wenn deine Nutzer nicht wissen, was ein API-Key ist.

### Unterstützt die App Streaming-Antworten?

In dieser Version nicht. Die UI zeigt stattdessen jeden Tool-Aufruf als Live-Schritt, denn dort verbringt ein Schnitt-Agent die meiste Zeit. Den finalen Text zu streamen wäre mit `stream: true` eine kleine Ergänzung.

### Warum Credits und Bring your own key anbieten?

Das sind verschiedene Leute. Credits sind für alle, die kein Setup wollen. BYOK ist für Leute, die schon für KI zahlen und keine zweite Rechnung wollen. Beide nutzen dieselben Tools, es ist also ein Feature, das ich pflegen muss.

## Nächste Schritte

Für die App rund um diesen Agenten lies [How to build a video editor app for iPhone](/blogs/build-video-editor-app-iphone-swiftui). Damit Claude oder ChatGPT auf einem Computer dieselben Tools nutzen können, siehst du [How to turn a Swift iOS app into an MCP server](/blogs/swift-ios-app-mcp-server-wifi), und zu Keys und Tokens allgemein [How to keep secrets out of an iOS app and AI coding sessions](/blogs/keep-secrets-out-of-ios-app-ai-coding-agents). Der Agent selbst ist Teil des AI Video Editors von [Subclip](subclip:inline-byok-agent).

Ob ein Guide wie dieser rankt und in KI-Antworten zitiert wird, siehst du mit [Rankizz](rankizz:inline-guide-tracking), das Keywords und Zitate in KI-Suchen trackt.
