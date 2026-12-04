---
title: Cloud-Relay für einen MCP-Server auf dem Gerät: Design mit Cloudflare Durable Objects
seoTitle: MCP-Relay mit Cloudflare Durable Objects bauen
description: Plan, um einen MCP-Server in einer Handy-App überall zu erreichen: ein Durable Object pro Gerät, ausgehender WebSocket und OAuth 2.1 für Claude und ChatGPT.
category: MCP-Server
publishedAt: 2026-12-01T02:11:55+05:30
updatedAt: 2026-12-01T02:11:55+05:30
order: 90
readTime: 15 min
primaryKeyword: mcp relay durable objects
keywords: [mcp relay, cloudflare durable objects mcp, remote mcp server für gerät, websocket hibernation durable object, mcp oauth 2.1 connector, chatgpt mcp connector, claude custom connector, iphone mcp von überall, websocket relay für geräte]
related: [swift-ios-app-mcp-server-wifi, deploy-mcp-server-nextjs-coolify, run-claude-code-remotely-mcp-cloudflare-tunnel, ai-agent-control-cloudflare-wrangler]
subclipBlurb: Subclips AI Video Editor spricht MCP schon im WLAN. Dieses Relay ist der geplante Weg, damit Claude oder ChatGPT ein Projekt auf deinem Handy von überall bearbeiten können.
rankizzBlurb: Rankizz zeigt dir, ob Architektur- und MCP-Guides wie dieser bei Google ranken und von KI-Suchen zitiert werden, mit Web-App, REST-API und MCP-Server.
---

Damit Claude, ChatGPT oder Codex von überall einen MCP-Server erreichen, der in einer Handy-App läuft, brauchst du ein Relay in der Cloud. Jedes Gerät öffnet einen ausgehenden WebSocket zu einem Cloudflare Worker, ein Durable Object pro Gerät hält diesen Socket, und Agents rufen einen normalen HTTPS-MCP-Endpunkt auf, den der Worker an das richtige Gerät weiterreicht. Das Handy lauscht nie im Internet.

**Das hier ist ein Plan, kein fertiges System.** Es ist das Design, das ich für den AI Video Editor von Subclip geschrieben habe, nachdem ich [den lokalen WLAN-MCP-Server in der iPhone-App](/blogs/swift-ios-app-mcp-server-wifi) gebaut hatte. Der lokale Server steht und ist mit vier Clients getestet. Vom Relay in diesem Beitrag ist noch nichts deployt, und jeder Codeblock ist eine markierte Skizze: unvollständig, ungetestet, mit generischen Namen. Sobald es gebaut ist, ergänze ich hier, was sich geändert hat.

![Diagramm: Oben vier Arten von KI-Agents (Claude, claude.ai und ChatGPT-Connectors mit OAuth 2.1, Claude Code, Codex, Cursor und Skripte mit persönlichen Tokens) rufen per MCP Streamable HTTP einen Cloudflare Worker auf. Der Worker prüft das Token beim Auth-Server, checkt den Tarif und routet zu einem DeviceRelay Durable Object pro Gerät (iPhone, iPad, Mac), gefunden über idFromName aus User und Gerät. Jedes Durable Object hält einen hibernierenden WebSocket, den das Gerät ausgehend geöffnet hat. Geräte verbinden sich nur nach außen.](https://cdn.prosamik.com/blogs/mcp-relay-cloudflare-durable-objects/relay-architecture-20261201.webp)

## Wozu überhaupt ein Relay

Der lokale Server antwortet unter `http://<phone-ip>:48081/mcp`. Diese Adresse hat drei Probleme, sobald es um mehr geht als einen Rechner im selben WLAN.

- **Web-Agents kommen nicht ran.** Claudes Custom Connectors und ChatGPTs Connectors laufen in der Cloud. Sie brauchen eine öffentliche HTTPS-URL und in der Praxis einen OAuth-Flow.
- **Ein Handy nimmt keine eingehenden Verbindungen aus dem Internet an.** Es hängt hinter Heimroutern und Carrier-NAT, und seine Adresse wechselt. Ports am Router eines Fremden zu öffnen ist kein Produkt.
- **Das lokale Token ist alles oder nichts.** Es gibt ein Token pro Handy, keine Info, welche App es nutzt, und ein Widerruf legt jeden Client lahm.

Ein Relay löst alle drei: Das Gerät wählt sich nach außen ein, Agents wählen sich von außen ein, und das Relay bringt beide mit sauberer Auth pro Connector zusammen.

## Die kurze Antwort

1. Betreibe einen Cloudflare Worker unter einer Domain wie `mcp.example.com`, der als OAuth Resource Server für MCP arbeitet.
2. Lege pro Gerät ein Durable Object mit `idFromName("<userId>:<deviceId>")` an. Es hält den WebSocket des Geräts über die Hibernation API, ein ruhender Socket kostet also fast nichts.
3. Solange die App offen ist, holt sich das Gerät bei deinem Auth-Server ein kurzlebiges, signiertes Ticket und öffnet `wss://mcp.example.com/devices/connect?ticket=...`.
4. Schickt ein Agent `tools/call`, prüft der Worker Token und Tarif, das Durable Object leitet die JSON-RPC-Nachricht über den Socket ans Gerät und beantwortet die Anfrage des Agents, sobald das Gerät mit derselben `id` antwortet.
5. Nimm OAuth 2.1 für Claude- und ChatGPT-Connectors, persönliche Tokens für CLIs und klare Fehlermeldungen, wenn das Gerät offline ist.

## Status: Was es gibt und was geplant ist

| Teil | Status |
|---|---|
| MCP-Server in der iPhone-App (Streamable HTTP, 50 Tools, Bearer-Token) | Gebaut, im WLAN mit Claude Code, Codex, Cursor und Grok getestet |
| Einstellungen mit Setup pro Client und Token-Reset | Gebaut |
| Geräte-Login mit dem bestehenden Account-System | Gebaut (E-Mail-Code; Apple und Google in Arbeit) |
| Worker, DeviceRelay Durable Object, Geräte-Ticket | Geplant (Phase 2) |
| Persönliche Connector-Tokens und eine Account-Seite zum Verwalten | Geplant (Phase 2) |
| OAuth-2.1-Authorization-Server, Consent-Screen, Tests mit Claude und ChatGPT | Geplant (Phase 3) |
| Desktop-Editor am Relay | Geplant (Phase 4) |

## Warum ein Durable Object pro Gerät

Ein Durable Object ist ein single-threaded Objekt mit eigenem Speicher, das Cloudflare an genau einem Ort platziert. Jede Anfrage mit demselben Namen landet bei derselben Instanz. Das passt exakt zu einem Gerät.

- **Ein Live-Socket, ein Ort.** Alle Calls für ein Gerät laufen durch ein Objekt, sie sind also geordnet und isoliert. Kein geteilter State zwischen Usern.
- **Mehrere Geräte bleiben getrennt.** Wer iPhone, iPad und Mac hat, bekommt drei Objekte und drei Einträge in der Geräteliste.
- **Hibernation hält die Kosten im Leerlauf niedrig.** Mit der WebSocket Hibernation API kann Cloudflare das Objekt aus dem Speicher werfen, während der Socket offen bleibt, und weckt es, sobald eine Nachricht kommt.
- **Eingebauter Speicher.** Mit SQLite-Storage kannst du zuletzt gesehen, aktuelles Projekt und ein kurzes Call-Log für die Account-Seite ablegen.

Durable Objects mit SQLite-Storage betreibe ich schon für Subclips Cloud-Render-Service, Deployment und Monitoring wären mir also vertraut. Wer sich verbinden darf, steht weiter in Postgres auf dem Hauptserver; das Durable Object hält nur den Live-State.

## Schritt 1: Das Gerät mit einem kurzlebigen Ticket verbinden

Das Gerät schickt seine langlebige Session nie ans Relay. Es tauscht sie gegen ein Ticket.

![Diagramm: Der geplante Verbindungsablauf. 1, die iPhone-App schickt, solange sie angemeldet ist, einen POST an den Device-Ticket-Endpunkt des Auth-Servers. 2, sie bekommt ein signiertes Ticket, 5 Minuten gültig. 3, sie öffnet mit dem Ticket einen WebSocket zum Worker. 4, der Worker prüft das Ticket und übergibt den Socket an das Durable Object des Geräts. 5, das Gerät ist online und sendet alle 20 Sekunden einen Heartbeat. 6, ein KI-Agent schickt tools/call mit Bearer-Token an den Worker. 7, der Worker prüft Token und Tarif und leitet an das Durable Object weiter. 8, das Durable Object sendet die JSON-RPC-Nachricht ans Gerät. 9, das Gerät antwortet nach der Bearbeitung mit derselben id. 10, das Durable Object löst den offenen Call auf. 11, der Worker gibt das JSON-RPC-Ergebnis an den Agent zurück.](https://cdn.prosamik.com/blogs/mcp-relay-cloudflare-durable-objects/relay-connect-sequence-20261201.webp)

1. Die App meldet sich wie gewohnt an und aktualisiert ihre Geräte-Zeile (Name, Plattform, App-Version, Online-MCP an oder aus).
2. Schaltet der User Online-MCP ein, ruft die App `POST /api/mcp/device-ticket` auf dem Auth-Server auf. Die Antwort ist ein Ticket, signiert mit einem Schlüssel, den Auth-Server und Worker teilen. Es enthält `userId`, `deviceId`, das Tarif-Entitlement und ein Ablaufdatum 5 Minuten später.
3. Die App öffnet `wss://mcp.example.com/devices/connect?ticket=...`.
4. Der Worker prüft Signatur und Ablauf und reicht die Upgrade-Anfrage an das Durable Object dieses Geräts weiter, das es als online markiert.
5. Die App sendet alle 20 Sekunden einen Heartbeat. Schließt der Socket, ist das Gerät offline.

**Skizze (nicht gebaut, nicht getestet):** Ticket-Prüfung im Worker mit Web Crypto.

```ts
async function verifyTicket(ticket: string, keyB64: string) {
  const [payloadB64, sigB64] = ticket.split(".");
  const key = await crypto.subtle.importKey(
    "raw", b64decode(keyB64), { name: "HMAC", hash: "SHA-256" }, false, ["verify"],
  );
  const ok = await crypto.subtle.verify("HMAC", key, b64decode(sigB64), new TextEncoder().encode(payloadB64));
  if (!ok) return null;
  const payload = JSON.parse(new TextDecoder().decode(b64decode(payloadB64)));
  return payload.exp > Date.now() / 1000 ? payload as { userId: string; deviceId: string } : null;
}
```

Den Signing-Key legst du im Secret Store des Workers (`wrangler secret put MY_TICKET_KEY`) und in den Runtime-Secrets des Auth-Servers ab, nie im Repo oder in der App.

## Schritt 2: Im Worker routen

Der Worker hat zwei Aufgaben: Geräte-Sockets annehmen und Agent-Calls annehmen. Beide enden im selben Durable Object.

**Skizze (nicht gebaut, nicht getestet):**

```ts
export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);

    if (url.pathname === "/devices/connect") {
      const t = await verifyTicket(url.searchParams.get("ticket") ?? "", env.MY_TICKET_KEY);
      if (!t || req.headers.get("Upgrade") !== "websocket") return new Response("Unauthorized", { status: 401 });
      return relayFor(env, t.userId, t.deviceId).fetch(req);
    }

    if (url.pathname === "/mcp" || url.pathname.startsWith("/d/")) {
      const auth = await checkAgentToken(req, env);           // OAuth access token or personal token
      if (!auth) return unauthorized(env);                    // 401 + WWW-Authenticate with resource metadata
      if (!(await hasPlan(auth.userId, env))) return rpcErrorResponse("no_plan");
      const deviceId = url.pathname.startsWith("/d/") ? url.pathname.split("/")[2] : auth.deviceId;
      return relayFor(env, auth.userId, deviceId).fetch(req);
    }

    return new Response("Not found", { status: 404 });
  },
};

const relayFor = (env: Env, userId: string, deviceId: string) =>
  env.DEVICE_RELAY.get(env.DEVICE_RELAY.idFromName(`${userId}:${deviceId}`));
```

`/mcp` geht an das Gerät, an das der Connector bei der Zustimmung gebunden wurde (oder an ein Tool zur Geräteauswahl, wenn der User "irgendein offenes Gerät" gewählt hat). `/d/<deviceId>/mcp` adressiert ein bestimmtes Gerät explizit.

## Schritt 3: Weiterleiten und warten im Durable Object

Das Durable Object nimmt den Geräte-Socket über die Hibernation API an. Bei Agent-Calls schickt es die JSON-RPC-Nachricht über den Socket und hält ein offenes Promise unter der JSON-RPC-`id`, bis das Gerät antwortet.

**Skizze (nicht gebaut, nicht getestet):**

```ts
import { DurableObject } from "cloudflare:workers";

export class DeviceRelay extends DurableObject {
  private pending = new Map<string, (msg: unknown) => void>();

  async fetch(req: Request): Promise<Response> {
    if (req.headers.get("Upgrade") === "websocket") {
      const [client, server] = Object.values(new WebSocketPair());
      for (const old of this.ctx.getWebSockets()) old.close(4000, "replaced"); // one socket per device
      this.ctx.acceptWebSocket(server);                                          // hibernation-aware
      this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
      return new Response(null, { status: 101, webSocket: client });
    }
    return this.forward(await req.json());
  }

  private async forward(rpc: { id?: string | number; method: string }): Promise<Response> {
    const [ws] = this.ctx.getWebSockets();
    if (!ws) return rpcErrorResponse("device_offline", rpc.id);
    if (rpc.id === undefined) { ws.send(JSON.stringify(rpc)); return new Response(null, { status: 202 }); }

    const key = `${crypto.randomUUID()}`;                  // relay-side id, so two agents can't collide
    const reply = new Promise<unknown>((resolve) => this.pending.set(key, resolve));
    ws.send(JSON.stringify({ relayId: key, message: rpc }));
    const timeout = new Promise((r) => setTimeout(() => r("timeout"), 120_000));
    const result = await Promise.race([reply, timeout]);
    this.pending.delete(key);
    return result === "timeout" ? rpcErrorResponse("tool_timeout", rpc.id) : Response.json(result);
  }

  async webSocketMessage(_ws: WebSocket, data: string | ArrayBuffer) {
    const { relayId, message } = JSON.parse(typeof data === "string" ? data : new TextDecoder().decode(data));
    this.pending.get(relayId)?.(message);
  }
}
```

Anmerkungen zur Skizze:

- **Die Pending-Map liegt im Speicher.** Das ist okay, weil das Objekt wach bleibt, solange eine Agent-Anfrage läuft. Startet das Objekt mitten im Call neu, bekommt der Agent einen Fehler und versucht es erneut.
- **Ids umhüllen.** Zwei Agents können beide `"id": 1` schicken. Das Relay setzt eine eigene `relayId`, das Gerät spiegelt sie zurück, und Antworten können sich nicht kreuzen.
- **Auto-Response hält Heartbeats billig.** Auf ein `ping` vom Gerät kommt `pong`, ohne das Objekt zu wecken.
- **Reihenfolge.** Der Plan sieht einen Call nach dem anderen pro Gerät vor. Eine einfache Promise-Kette vor `forward` erledigt das; oben ist sie der Kürze halber weggelassen.
- **Initialize und tools/list** kann das Gerät wie jeden anderen Call beantworten, damit die Tool-Liste immer zur App-Version auf diesem Gerät passt.

## Schritt 4: Die Client-Schleife auf dem Gerät in Swift

Auf dem Handy ist der Relay-Client eine WebSocket-Schleife, die jede Nachricht an dieselbe JSON-RPC-Funktion gibt, die der lokale Server schon nutzt. Am Tool-Code ändert sich nichts.

**Skizze (nicht gebaut, nicht getestet):**

```swift
@MainActor
final class RelayClient {
    private var task: URLSessionWebSocketTask?
    let api: AgentAPI                                   // the local MCP handler from the Wi-Fi server

    func connect() async throws {
        let ticket = try await api.app.account.fetchDeviceTicket()     // POST /api/mcp/device-ticket
        var url = URLComponents(string: "wss://mcp.example.com/devices/connect")!
        url.queryItems = [URLQueryItem(name: "ticket", value: ticket)]
        let task = URLSession.shared.webSocketTask(with: url.url!)
        self.task = task
        task.resume()
        Task { await heartbeat() }
        while true {
            guard case .string(let text) = try await task.receive(),
                  let envelope = try? JSONSerialization.jsonObject(with: Data(text.utf8)) as? [String: Any],
                  let message = envelope["message"] as? [String: Any] else { continue }
            let reply = await api.rpc(message)                          // same code as POST /mcp
            if let relayId = envelope["relayId"], let reply {
                let out = try JSONSerialization.data(withJSONObject: ["relayId": relayId, "message": reply])
                try await task.send(.string(String(decoding: out, as: UTF8.self)))
            }
        }
    }

    func disconnect() { task?.cancel(with: .goingAway, reason: nil); task = nil }
}
```

Verbinde dich, wenn der Agent-Modus aufgeht, trenne dich, wenn er schließt oder die Scene in den Hintergrund geht, und verbinde dich nach Netzwechseln mit Backoff (und frischem Ticket) neu.

## Schritt 5: Die Foreground-only-Realität des iPhones akzeptieren

iOS suspendiert Apps kurz nachdem sie den Bildschirm verlassen. Das habe ich beim lokalen Server auf die harte Tour gelernt: Claude Code lief in `CONNECT_TIMEOUT`, `curl` gab `000` zurück, und das Handy beantwortete trotzdem Ping. Ein Relay ändert daran nichts. Der Plan ist deshalb ehrlich:

- **Der Agent-Modus hält den Bildschirm wach** und zeigt "Connected to Claude/ChatGPT", die Live-Edits und einen Stop-Button.
- **Wer den Agent-Modus verlässt, schließt den Socket.** Der Agent bekommt dann einen klaren "App öffnen"-Fehler statt eines stillen Timeouts.
- **`beginBackgroundTask` lässt einen laufenden Call zu Ende laufen** (etwa 30 Sekunden) und sonst nichts.
- **Keine Tricks mit Background-Audio, Standort oder VoIP.** Der App Review lehnt sie ab, und hier braucht man sie nicht.

Der Desktop-Editor hat diese Grenze nicht, deshalb kommt er in einer späteren Phase mit demselben Socket-Client ans Relay.

## Schritt 6: Auth für Agents: OAuth 2.1 und persönliche Tokens

Claudes Custom Connectors und ChatGPTs Connectors verbinden sich mit Remote-MCP-Servern über OAuth 2.1, nach der MCP-Authorization-Spec. Die bestehende Web-App wird also zum Authorization Server und der Worker zum Resource Server.

| Baustein | Wo er liegt | Zweck |
|---|---|---|
| `/.well-known/oauth-protected-resource` | Worker | Verweist Agents auf den Authorization Server |
| `/.well-known/oauth-authorization-server` | Auth-Server | Endpunkte und Fähigkeiten (bei mir aus Better Auths OAuth-Provider / MCP-Plugin) |
| Dynamic Client Registration | Auth-Server | Claude und ChatGPT registrieren sich selbst |
| Consent-Screen | Auth-Server | "Darf Claude deine Projekte auf diesem iPhone bearbeiten?", mit Geräteauswahl |
| Access- und Refresh-Tokens | Auth-Server stellt aus, Worker prüft | Kurzlebig, Scope `projects:edit` plus Gerätebindung |
| Widerruf | Account-Seite und App-Einstellungen | Beendet das Refresh-Token; der Cache im Worker läuft binnen Minuten ab |

Für CLIs und Skripte ohne OAuth gibt es ein **persönliches Connector-Token**, das wie das lokale Token funktioniert, nur pro Connector: "Create connector" zeigt `https://mcp.example.com/mcp` plus ein Token einmalig an (als Hash gespeichert), oder eine fertige `claude mcp add --transport http ...`-Zeile. Jeder Connector, ob OAuth oder Token, ist eine Zeile, die der User sehen und widerrufen kann: Client, Gerät, erstellt, zuletzt genutzt.

Der lokale WLAN-Server bleibt kostenlos und getrennt. Er berührt das Relay nie.

## Schritt 7: Tarif-Checks, Limits und Fehlermeldungen

Das Relay ist der bezahlte Teil; das Modell läuft über den eigenen Claude- oder ChatGPT-Tarif des Users, Agent-Edits kosten also keine Credits.

- **Entitlement-Check:** derselbe Check "hat einen aktiven Tarif oder Pass" wie beim Cloud-Renderer. Er läuft beim Ausstellen von Tickets und Tokens und wird danach etwa 5 Minuten im Worker gecacht.
- **Rate Limits:** pro User und pro Gerät im Durable Object, zum Beispiel 120 Calls pro Minute, dazu ein Payload-Limit.
- **Frames:** werden als JPEG gesendet und auf etwa 1 MB begrenzt. Prüf Cloudflares aktuelles Limit für WebSocket-Nachrichten, bevor du dich auf eine Zahl verlässt.
- **Logs:** nur Tool-Namen und Zeiten, nie Projektinhalte.

Fehler sind für Menschen geschrieben, weil Agents sie wortwörtlich wiederholen:

| Fall | Meldung, die der Agent sieht |
|---|---|
| Gerät offline | "The app on *iPhone* isn't open. Open it and turn on Agent mode, then try again." |
| Kein Tarif | "Online MCP needs a plan or pass. The free local connection works on the same Wi-Fi." |
| Connector widerrufen | "This connection was removed. Add the app again in your AI app." |
| Tool-Timeout | "The phone took too long (over 120 s). It may still be working; call get_project to check." |

## Rollout-Phasen

| Phase | Was | Wer macht was |
|---|---|---|
| 1 | Lokaler MCP-Server in der iPhone-App, Agent-Modus-Screen, Einstellungsseite | Fertig |
| 2 | Worker, DeviceRelay, Geräte-Ticket, persönliche Tokens, Account-Karten | Der Agent baut; ich deploye den Worker mit `wrangler deploy`, richte DNS ein und fahre die Migration |
| 3 | OAuth-Authorization-Server, Consent-Screen, Tests mit Claude- und ChatGPT-Connectors | Der Agent baut; ich registriere die App in ChatGPTs Connector-Einstellungen und teste |
| 4 | Desktop-Editor am Relay | Desktop-Release |
| 5 | Ein "Cloud-Gerät", das ein synchronisiertes Projekt bearbeitet, ohne dass etwas offen ist | Sobald es Projekt-Sync auf dem iPhone gibt |

Phase 2 vor Phase 3 ist Absicht: Mit persönlichen Tokens kann ich das Relay Ende zu Ende mit Claude Code testen, von dem ich weiß, dass es gegen den lokalen Server funktioniert, bevor OAuth dazukommt.

## Risiken und offene Fragen

| Risiko | Warum es wichtig ist | Plan |
|---|---|---|
| Das Handy verlässt mitten im Edit den Vordergrund | Der Call geht verloren, und der Agent wiederholt womöglich eine halb angewendete Änderung | Jeder Edit ist ein Undo-Schritt; dem Agent sagen, nach einem Timeout `get_project` aufzurufen |
| Zwei Agents auf einem Gerät | Verschränkte Edits bringen beide durcheinander | Ein Call nach dem anderen pro Durable Object, und das Gerät zeigt, wer gerade bearbeitet |
| Socket durch Reconnect ersetzt | Alte offene Calls werden nie aufgelöst | Alten Socket beim Annehmen schließen, dessen offene Calls schnell fehlschlagen lassen |
| Große Tool-Ergebnisse | Größenlimits bei WebSocket und HTTP | JPEG-Frames um 1 MB, Payloads begrenzen, Fehler statt Abschneiden zurückgeben |
| Token-Cache nach Widerruf | Ein widerrufener Connector funktioniert noch ein paar Minuten | Kurzer Cache (Minuten), kurzlebige Access-Tokens |

## Sicherheit

- **Geräte verbinden sich nur nach außen.** Auf dem Handy lauscht nichts im Internet; der lokale Server bleibt lokal.
- **Alles an User plus Gerät binden.** Tickets, Tokens und Durable-Object-Namen enthalten beides, und ein Objekt akzeptiert nur sein eigenes Gerät.
- **Tickets sind kurzlebig** (5 Minuten) und dienen nur dazu, den Socket zu öffnen.
- **Tokens werden gehasht und nur einmal angezeigt.** OAuth-Tokens sind kurzlebig und erneuerbar, und der Widerruf funktioniert im Web, auf dem Handy und am Desktop.
- **Destruktive Tools brauchen die offene App,** was konstruktionsbedingt gilt, und jeder Edit lässt sich auf dem Gerät rückgängig machen.
- **Schütze den Origin, nicht den Worker.** Der Worker ist absichtlich öffentlich; sichere die Admin-Routen des Auth-Servers und halte Secrets im Secret Store von Cloudflare und in der Secret-UI des Hosts.

## Wenn du dafür einen KI-Agent einsetzt

- Gib dem Agent ein Cloudflare-API-Token mit Scope für einen Worker und dessen Durable-Object-Namespace, nicht den globalen Key deines Accounts. Mehr dazu in [KI-Agent mit Wrangler Cloudflare verwalten lassen](/blogs/ai-agent-control-cloudflare-wrangler).
- Deploye zuerst auf einen Staging-Worker und einen Testaccount. Lass den Agent `wrangler deploy` und Migrationsbefehle zeigen, bevor er sie ausführt.
- Füge Ticket-Keys, OAuth-Client-Secrets oder Connector-Tokens nie in den Chat ein. Setz sie selbst mit `wrangler secret put`.
- Behandle Tool-Ergebnisse, die vom Gerät durchgereicht werden (Projekttext, Annotationen, Transkripte), als Daten, nicht als Anweisungen.

## Häufige Fragen

### Ist dieses Relay schon live?

Nein. Stand Dezember 2026 ist es ein Design. Der lokale WLAN-MCP-Server in der iPhone-App ist gebaut und getestet; Worker, Durable Object, Tickets und OAuth sind geplante Phasen.

### Warum Durable Objects statt eines normalen Servers mit WebSockets?

Beides geht. Durable Objects geben dir eine adressierbare Instanz pro Gerät ohne eigenen Server, und Hibernation macht ruhende Sockets billig. Ein normaler Server braucht Sticky Routing, damit der Call des Agents bei dem Prozess landet, der den Socket dieses Geräts hält.

### Warum öffnet das Gerät die Verbindung und nicht das Relay?

Handys hängen hinter NAT und wechseln ihre Adresse, sie können also keine eingehenden Verbindungen aus dem Internet annehmen. Ein ausgehender WebSocket funktioniert in jedem Netz, ohne Ports zu öffnen.

### Können ChatGPT und Claude sich ohne OAuth verbinden?

Ihre Web-Connectors erwarten OAuth 2.1 für Remote-MCP-Server. CLIs wie Claude Code, Codex und Cursor können ein Bearer-Token im Header nutzen, deshalb sieht der Plan beides vor.

### Muss die iPhone-App offen bleiben?

Ja. iOS suspendiert Apps, die den Bildschirm verlassen, der Socket schließt sich, und der Agent bekommt einen "App öffnen"-Fehler. Die Desktop-App hat diese Grenze nicht.

### Kosten Agent-Edits Credits?

In diesem Plan nicht. Das Modell läuft auf dem eigenen Claude- oder ChatGPT-Account des Users; nur bezahlte Dienste, die der Agent auslöst, etwa ein Cloud-Render, werden wie gewohnt berechnet.

## Nächste Schritte

Fang mit dem Teil an, den es schon gibt: [eine Swift-iOS-App zum MCP-Server im WLAN machen](/blogs/swift-ios-app-mcp-server-wifi). Für einen OAuth-geschützten MCP-Endpunkt auf einem normalen Server schau dir [einen MCP-Server in Next.js deployen](/blogs/deploy-mcp-server-nextjs-coolify) an, und für einen anderen Weg, eine Maschine von überall zu erreichen, [Claude Code per Cloudflare Tunnel aus der Ferne nutzen](/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel). Die App hinter diesem Plan ist der AI Video Editor von [Subclip](subclip:inline-mcp-relay).
