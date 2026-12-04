---
title: Wie du einen OAuth-Gateway vor einen selbst gehosteten MCP-Server setzt (claude.ai-Connectors)
seoTitle: OAuth vor einen selbst gehosteten MCP-Server setzen
description: claude.ai-Connectors senden keinen eigenen Bearer-Header. Ein kleiner OAuth-2.1-Gateway mit Metadaten, Client-Registrierung und PKCE löst das für MCP.
category: MCP-Server
publishedAt: 2026-12-01T06:33:34+05:30
updatedAt: 2026-12-01T06:33:34+05:30
order: 144
readTime: 16 min
primaryKeyword: mcp oauth gateway
keywords: [mcp oauth, claude.ai custom connector, remote mcp server oauth, mcp dynamic client registration, oauth protected resource metadata, pkce mcp server, cloudflared path rule, mcp server selbst hosten claude, mcp authorization server metadata, streamable http mcp oauth]
related: [run-claude-code-remotely-mcp-cloudflare-tunnel, deploy-mcp-server-nextjs-coolify, cloudflare-tunnel-guide, mcp-relay-cloudflare-durable-objects]
subclipBlurb: Subclip bringt einen eigenen MCP-Server in den Desktop- und iPhone-Videoeditoren mit, sodass ein Agent ein Projekt bearbeiten kann, während du zusiehst.
rankizzBlurb: Rankizz trackt, ob deine MCP-Guides in Google ranken und von KI-Suchen zitiert werden, und hat selbst einen MCP-Server für Agenten.
---

Ein benutzerdefinierter claude.ai-Connector kann keinen `Authorization: Bearer`-Header senden, den du dir aussuchst. Er spricht OAuth: Er findet die Metadaten deines Servers, registriert sich selbst, schickt dich auf eine Anmeldeseite und holt sich ein eigenes Token. Prüft dein selbst gehosteter MCP-Server nur ein statisches Bearer-Token, kann claude.ai ihn nicht nutzen. Hier zeige ich dir, wie du einen kleinen OAuth-2.1-Gateway davorsetzt, ohne den Server anzufassen.

Der Beitrag ist für alle, die eine App mit MCP-Server selbst hosten und sie von claude.ai im Web oder auf dem Handy nutzen wollen, nicht nur aus Claude Code. Er stammt aus einem echten Projekt: ein Gateway aus rund 400 Zeilen Node ohne Abhängigkeiten, vor OpenMausBot, einer Open-Source-App für Agententeams, die ich aus dem Upstream-Image selbst hoste. Das Image kann ich nicht ändern, also steckt das gesamte OAuth im Gateway. Hostnamen, Ports und Namen unten sind Platzhalter.

![Diagramm: Ein benutzerdefinierter claude.ai-Connector verbindet sich per HTTPS mit einem Cloudflare Tunnel mit öffentlichem Hostnamen. cloudflared auf dem Server hat eine Pfadregel: Die Pfade /mcp, /oauth-gw/ und /.well-known/oauth- gehen an das OAuth-Gateway auf 127.0.0.1, alle anderen Pfade direkt an die Upstream-App. Das Gateway liefert Metadaten, register, authorize, token und /mcp und ruft die Login-Freigabe-API, die Session-Prüfung und die Tools der Upstream-App mit demselben Token auf.](https://cdn.prosamik.com/blogs/oauth-gateway-self-hosted-mcp-claude-connectors/gateway-architecture-20261201.svg)

## Die kurze Antwort

1. Antworte auf `/mcp` ohne Token mit `401` und einem `WWW-Authenticate`-Header, der auf deine Protected-Resource-Metadaten zeigt.
2. Liefere zwei Metadaten-Dokumente aus: `/.well-known/oauth-protected-resource` und `/.well-known/oauth-authorization-server`.
3. Baue Dynamic Client Registration (`/register`), eine Authorize-Seite, die PKCE mit S256 verlangt, und einen Token-Endpoint, der den Verifier prüft.
4. Nutze für die Anmeldung die Login-Freigabe der App selbst, damit das Access-Token eine normale App-Session ist, die der Nutzer widerrufen kann.
5. Leite nur diese Pfade per Pfadregel in cloudflared an das Gateway und lass den Rest der App in Ruhe.

```bash
curl -si -X POST https://app.example.com/mcp -H 'content-type: application/json' -d '{}' | grep -i www-authenticate
# WWW-Authenticate: Bearer resource_metadata="https://app.example.com/.well-known/oauth-protected-resource/mcp", error="invalid_token", ...
```

## Warum claude.ai OAuth braucht

Claude Code, Codex und Cursor lassen dich einen Remote-MCP-Server per Header hinzufügen, da reicht ein langes zufälliges Bearer-Token. Bei benutzerdefinierten claude.ai-Connectors läuft es anders. Du fügst eine URL ein, und claude.ai erledigt den Rest nach der MCP-Autorisierungsspezifikation:

1. Es ruft deine MCP-URL auf und erwartet `401` mit einem Verweis auf Metadaten.
2. Es liest die Metadaten, um deinen Authorization Server zu finden.
3. Es registriert sich selbst als Client (Dynamic Client Registration), weil du ihm nie eine Client-ID gegeben hast.
4. Es öffnet deine Authorize-Seite im Browser, mit einer PKCE-Challenge.
5. Es tauscht den Code gegen ein Access-Token und schickt dieses Token bei jedem MCP-Aufruf mit.

Überspringt dein Server einen dieser Schritte, lässt sich der Connector nicht hinzufügen. Läuft in deiner eigenen App schon ein MCP-Server, ist es am saubersten, OAuth direkt dort einzubauen, siehe [MCP-Server in Next.js auf Coolify deployen](/blogs/deploy-mcp-server-nextjs-coolify). Ein Gateway ist die Lösung, wenn du den Server nicht ändern kannst, etwa bei einem Upstream-Image.

## Womit ich das aufgesetzt habe

| Punkt | Wert |
|---|---|
| Upstream-App | OpenMausBot aus dem Upstream-Container-Image, deployt mit Coolify |
| Upstream-MCP | Ein Node-Modul im Image, das MCP-Nachrichten und Tool-Aufrufe mit dem Session-Token des Nutzers verarbeitet |
| Gateway | Eine Node-20-Datei, keine Abhängigkeiten, rund 400 Zeilen |
| Betrieb | Einfaches `docker run --network host`, gebunden an `127.0.0.1:<gateway-port>`, gebaut aus dem Image der App, damit es das MCP-Modul importieren kann |
| Öffentlicher Zugang | Cloudflare Tunnel mit Pfadregel in der cloudflared-Config |
| Getestete Clients | Ein benutzerdefinierter claude.ai-Connector; Claude Code mit Bearer-Header läuft weiterhin |
| Platzhalter | `app.example.com`, `<gateway-port>` (in den Beispielen 8790), `/oauth-gw/` als Pfadpräfix des Gateways |

## Schritt 1: 401 mit Verweis auf die Metadaten zurückgeben

Alles beginnt damit, dass der MCP-Endpoint sagt: „Melde dich an, und zwar hier.“ Über den Wert `resource_metadata` in `WWW-Authenticate` findet claude.ai den Rest.

```js
// gateway.mjs (simplified on purpose)
const PUBLIC_URL = process.env.PUBLIC_URL;            // https://app.example.com
const RESOURCE_METADATA = `${PUBLIC_URL}/.well-known/oauth-protected-resource/mcp`;

function unauthorized(res, desc) {
  res.writeHead(401, {
    'Content-Type': 'application/json',
    'WWW-Authenticate': `Bearer resource_metadata="${RESOURCE_METADATA}", error="invalid_token", error_description="${desc}"`,
    'Access-Control-Expose-Headers': 'WWW-Authenticate, Mcp-Session-Id',
  });
  res.end(JSON.stringify({ error: 'invalid_token', error_description: desc }));
}
```

Gib `WWW-Authenticate` in den CORS-Headern frei. Browserbasierte Clients können ihn sonst nicht lesen.

## Schritt 2: Die zwei Metadaten-Dokumente ausliefern

Die Protected-Resource-Metadaten nennen deine MCP-URL und ihren Authorization Server. Die Authorization-Server-Metadaten listen die Endpoints und das, was sie unterstützen.

```js
// gateway.mjs (simplified on purpose)
const BASE = '/oauth-gw';
const resourceMetadata = () => ({
  resource: `${PUBLIC_URL}/mcp`,
  authorization_servers: [PUBLIC_URL],
  bearer_methods_supported: ['header'],
  scopes_supported: ['app'],
});
const authServerMetadata = () => ({
  issuer: PUBLIC_URL,
  authorization_endpoint: `${PUBLIC_URL}${BASE}/authorize`,
  token_endpoint: `${PUBLIC_URL}${BASE}/token`,
  registration_endpoint: `${PUBLIC_URL}${BASE}/register`,
  response_types_supported: ['code'],
  grant_types_supported: ['authorization_code'],
  code_challenge_methods_supported: ['S256'],
  token_endpoint_auth_methods_supported: ['none'],
  scopes_supported: ['app'],
});
```

Liefere jedes Dokument sowohl unter dem einfachen Pfad als auch unter dem Pfad mit angehängtem `/mcp` aus (`/.well-known/oauth-protected-resource` und `/.well-known/oauth-protected-resource/mcp`), denn Clients probieren beide. Ich beantworte auch `/.well-known/openid-configuration` mit den Authorization-Server-Metadaten, weil manche Clients zuerst dort nachsehen.

So prüfst du es:

```bash
curl -s https://app.example.com/.well-known/oauth-protected-resource/mcp | jq .
curl -s https://app.example.com/.well-known/oauth-authorization-server | jq .registration_endpoint
```

Du solltest JSON mit deinen öffentlichen URLs sehen, nicht mit `localhost`. Siehst du stattdessen das HTML der Upstream-App, schickt die Pfadregel im Tunnel diese Pfade noch nicht ans Gateway (Schritt 6).

## Schritt 3: Clients ohne Datenbank registrieren

Bei Dynamic Client Registration kann sich jeder als Client registrieren. Jeden einzelnen zu speichern, bräuchte eine Datenbank. Stattdessen trägt die `client_id` im Gateway ihre Metadaten selbst, signiert mit einem Secret, das nur das Gateway kennt:

```js
// gateway.mjs (simplified on purpose)
import { createHmac } from 'node:crypto';
const SECRET = process.env.GATEWAY_SECRET;            // 32+ random characters, set outside the image
const hmac = (s) => createHmac('sha256', SECRET).update(s).digest('base64url');

function makeClientId(meta) {                         // meta = { redirectUris, name, issuedAt }
  const payload = Buffer.from(JSON.stringify(meta)).toString('base64url');
  return `${payload}.${hmac(`client:${payload}`)}`;
}
function readClientId(id) {
  const [payload, sig] = String(id).split('.');
  if (!payload || !sig || !safeEqual(sig, hmac(`client:${payload}`))) return null;
  return JSON.parse(Buffer.from(payload, 'base64url').toString());
}
```

Akzeptiere bei `/register` nur sichere Redirect-URIs: `https`, Loopback-`http` (für lokale Clients) und eigene App-Schemata, aber nie `javascript:`, `data:` oder `file:`. Gib `201` zurück, mit der `client_id` und `token_endpoint_auth_method: "none"`, denn ein öffentlicher Client hat kein Secret.

Für Clients ist das Gateway zustandslos: Neustarts und Redeploys machen bestehende Connectors nicht kaputt, solange das Secret gleich bleibt.

## Schritt 4: Mit PKCE autorisieren, über die Login-Freigabe der App

![Diagramm: Anmelde-Ablauf zwischen claude.ai, Gateway und App. 1, claude.ai schickt einen POST an /mcp ohne Token und bekommt 401 mit resource_metadata. 2, es holt die Well-known-Metadaten. 3, es schickt einen POST an /register und bekommt eine signierte client_id. 4, es öffnet /authorize mit einer PKCE-Challenge. 5, das Gateway startet in der App eine Login-Anfrage, und der Nutzer klickt in der App auf Allow. 6, das Gateway leitet mit einem Code zurück. 7, claude.ai schickt einen POST an /token mit dem Verifier und bekommt ein Access-Token, das die App-Session ist. 8, claude.ai schickt einen POST an /mcp mit dem Bearer-Token, und das Gateway ruft das Tool in der App mit diesem Token auf.](https://cdn.prosamik.com/blogs/oauth-gateway-self-hosted-mcp-claude-connectors/oauth-sequence-20261201.svg)

Das Gateway hat keine eigenen Nutzer oder Passwörter. Die App hat schon einen Weg, ein neues Gerät anzumelden: die Terminal-Anmeldung. Ein CLI fragt nach einem Login, die App zeigt einen kurzen Code, und ein angemeldeter Nutzer klickt auf Allow. Genau diesen Ablauf nutzt das Gateway:

1. **`GET /authorize`** prüft die Signatur der Client-ID, ob `redirect_uri` eine vom Client registrierte ist, `response_type=code` und ob ein `code_challenge` mit der Methode `S256` vorhanden ist. Es zeigt eine kurze Seite: welche App Zugriff will, und einen Weiter-Button.
2. **`POST /authorize`** bittet die App, einen Geräte-Login zu starten, mit einem Label wie `MCP: Claude (claude.ai)`. Die Seite zeigt den Code der App und fragt regelmäßig ab, ob freigegeben wurde.
3. **Der Nutzer gibt in der App frei.** Die App reicht dem Gateway ein normales Session-Token.
4. **Das Gateway erzeugt einen einmaligen Autorisierungscode** (zufällig, 5 Minuten gültig), gebunden an Client-ID, Redirect-URI und PKCE-Challenge, und leitet mit `code`, `state` und `iss` zurück.

```js
// gateway.mjs (simplified on purpose)
function checkAuthorizeParams(q) {
  const client = readClientId(q.client_id);
  if (!client) return { error: 'Unknown app. Remove the connector and add it again.' };
  if (!client.redirectUris.includes(q.redirect_uri)) return { error: 'Return address does not match.' };
  if (q.response_type !== 'code') return { error: 'Unsupported response_type.' };
  if (!q.code_challenge || q.code_challenge_method !== 'S256') return { error: 'PKCE (S256) is required.' };
  return { client };
}
```

Schreib Fehlermeldungen für die Person vor der Seite. „Remove the connector and add it again“ ist das, was sie tun muss, wenn sich das Secret geändert hat.

Weil das Access-Token eine App-Session ist, taucht es in der Liste der angemeldeten Geräte der App auf. Widerrufst du es dort, ist dieser Connector getrennt. Einen eigenen Token-Speicher brauchst du nicht.

## Schritt 5: Code eintauschen und MCP ausliefern

Der Token-Endpoint ist kurz. Der Code ist nur einmal verwendbar, also lösch ihn, bevor du irgendetwas anderes prüfst:

```js
// gateway.mjs (simplified on purpose)
async function token(body, res) {
  if (body.grant_type !== 'authorization_code') return fail(res, 'unsupported_grant_type');
  const c = codes.get(body.code);
  if (!c) return fail(res, 'invalid_grant', 'unknown or expired code');
  codes.delete(body.code);                                        // single use
  if (Date.now() > c.expiresAt) return fail(res, 'invalid_grant', 'code expired');
  if (body.redirect_uri && body.redirect_uri !== c.redirectUri) return fail(res, 'invalid_grant');
  const challenge = sha256(body.code_verifier || '').toString('base64url');
  if (!safeEqual(challenge, c.challenge)) return fail(res, 'invalid_grant', 'PKCE verification failed');
  send(res, 200, { access_token: c.sessionToken, token_type: 'Bearer', scope: c.scope });
}
```

Bei `POST /mcp` prüfst du das Bearer-Token gegen den Session-Endpoint der App und gibst dann die JSON-RPC-Nachricht mit diesem Token an das Upstream-MCP-Modul weiter. Zwei Entscheidungen, die sich bewährt haben:

- **Token-Prüfungen kurz cachen**: 60 Sekunden für ein gültiges Token, 10 Sekunden für ein ungültiges, mit dem Hash des Tokens als Schlüssel. Tool-Aufrufe bleiben schnell, und ein widerrufenes Token funktioniert nach spätestens einer Minute nicht mehr.
- **Liefert die Session-Prüfung der App einen 5xx, lass den Aufruf durch.** Der Tool-Aufruf scheitert dann mit dem echten Fehler der App, statt den Nutzer bei einem kurzen Ausfall zur erneuten Anmeldung zu zwingen.

Antworte mit `405` auf `GET /mcp` (kein Event-Stream), mit `202` ohne Body, wenn eine Nachricht keine Antwort hat, und schalte das Request-Timeout des Node-Servers ab, weil manche Tools minutenlang auf eine Antwort warten. Die Protokollseite im Detail gibt es in meinem [Beitrag zum iPhone-MCP-Server](/blogs/swift-ios-app-mcp-server-wifi), der dieselben JSON-RPC-Regeln durchgeht.

Bestehende Bearer-Tokens funktionieren weiter. Claude Code kann weiter einen Header mit einem App-Session-Token nutzen, ein Endpoint bedient also beide Arten von Clients.

## Schritt 6: Nur die OAuth-Pfade in cloudflared ans Gateway leiten

Die App hatte schon einen öffentlichen Hostnamen über Cloudflare Tunnel. Statt eines zweiten Hostnamens habe ich eine Pfadregel über der Regel der App eingefügt, sodass nur die MCP- und OAuth-Pfade ans Gateway gehen:

```yaml
# /etc/cloudflared/config.yml (simplified on purpose)
tunnel: <tunnel-id>
credentials-file: /etc/cloudflared/<tunnel-id>.json
ingress:
  - hostname: app.example.com
    path: ^/(mcp$|oauth-gw/|\.well-known/oauth-)
    service: http://127.0.0.1:8790
  - hostname: app.example.com
    service: http://127.0.0.1:3000
  - service: http_status:404
```

cloudflared prüft die Regeln von oben nach unten, und `path` ist ein regulärer Ausdruck, die Reihenfolge zählt also. Sichere die Datei, bevor du sie änderst, und starte dann cloudflared neu:

```bash
sudo cp /etc/cloudflared/config.yml /etc/cloudflared/config.yml.bak-$(date +%F)
sudo cloudflared tunnel ingress validate
sudo cloudflared tunnel ingress rule https://app.example.com/mcp      # should match the gateway rule
sudo systemctl restart cloudflared
```

Du solltest sehen, dass die `/mcp`-URL zur ersten Regel passt und jede andere URL zur App. Verwaltest du den Tunnel im Cloudflare-Dashboard statt in einer Config-Datei, füge dort einen Public Hostname mit demselben Pfad hinzu. Die Grundlagen zu Tunneln findest du im [Cloudflare-Tunnel-Guide](/blogs/cloudflare-tunnel-guide), und ein weiteres selbst gehostetes MCP-Setup hinter einem Tunnel gibt es unter [Claude Code per MCP-Server und Cloudflare Tunnel aus der Ferne nutzen](/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel).

## Schritt 7: Gateway starten und Connector hinzufügen

Ich starte das Gateway als einfachen Container, gebaut aus dem aktuellen Image der App, damit es das MCP-Modul der App direkt importieren kann:

```bash
# run-gateway.sh (simplified on purpose)
IMAGE=$(docker inspect --format '{{.Config.Image}}' <app-container>)
docker rm -f mcp-gateway 2>/dev/null
docker run -d --name mcp-gateway --restart unless-stopped --network host \
  --env-file ./gateway.env \
  -e HOST=127.0.0.1 -e PORT=8790 -e PUBLIC_URL=https://app.example.com \
  -v "$PWD/gateway.mjs:/gateway/gateway.mjs:ro" \
  --health-cmd "node -e \"fetch('http://127.0.0.1:8790/oauth-gw/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))\"" \
  "$IMAGE" node /gateway/gateway.mjs
```

In `gateway.env` steht `GATEWAY_SECRET`, und die Datei ist nur für deinen Nutzer lesbar. Dann fügst du in claude.ai einen benutzerdefinierten Connector mit der URL `https://app.example.com/mcp` hinzu. Du solltest die Weiter-Seite des Gateways sehen, dann den Freigabecode der App, und nachdem du in der App auf Allow geklickt hast, listet der Connector die Tools der App.

## Was zuerst schiefging

| Was passiert ist | Warum | Was ich gemacht habe |
|---|---|---|
| Der Gateway-Container zeigte immer „unhealthy“ | Er hat den Healthcheck des App-Images geerbt, der den Port der App prüft, nicht den des Gateways | Einen eigenen `--health-cmd` für den Port des Gateways gesetzt |
| Nach einem App-Update lief im Gateway alter MCP-Code | Es war aus dem vorherigen Image gebaut; Coolify deployt nur die App neu | Ein `run-gateway.sh`, das das Gateway aus dem aktuellen Image des App-Containers neu erzeugt, nach jedem Update ausgeführt |
| Der erste Plan war ein eigener Hostname | Zwei Hostnamen heißen zwei Sätze Tunnel- und DNS-Config | Ein Hostname mit Pfadregel |

Die zweite Zeile solltest du dir merken. Das Gateway läuft außerhalb von Coolify, also erstellt es niemand für dich neu. Mach das erneute Ausführen des Skripts zum Teil deiner Update-Routine.

## Sonderfälle

| Fall | Was passiert | Was zu tun ist |
|---|---|---|
| Du rotierst `GATEWAY_SECRET` | Jede registrierte Client-ID wird ungültig | Nutzer entfernen den Connector und fügen ihn neu hinzu; genau das steht in der Fehlermeldung |
| Gateway startet mitten in der Anmeldung neu | Offene Anmeldungen und unbenutzte Codes liegen im Speicher und gehen verloren | Verbindung neu starten; ausgestellte Tokens sind App-Sessions und bleiben bestehen |
| Nutzer widerruft das Gerät in der App | Token-Prüfungen schlagen nach etwa einer Minute fehl | Der Connector fragt erneut nach der Anmeldung |
| App ist kurz nicht erreichbar | Die Session-Prüfung liefert 5xx; das Gateway lässt den Aufruf durch | Der Tool-Aufruf meldet den Fehler der App |
| Ein Tool läuft minutenlang | Ein Standard-Request-Timeout würde es abbrechen | Request-Timeout abschalten, ein kurzes Headers-Timeout behalten |
| Mehrere Connectors für einen Nutzer | Jeder bekommt eine eigene App-Session | Jeder erscheint einzeln in der Geräteliste |

## Fehlerbehebung

| Symptom | Ursache | Lösung |
|---|---|---|
| claude.ai kann den Connector nicht hinzufügen | `/mcp` liefert ohne Token 200 oder 403, oder kein `resource_metadata` | `401` mit `WWW-Authenticate: Bearer resource_metadata="..."` zurückgeben |
| Metadaten-URLs liefern das HTML der App | Pfadregel im Tunnel fehlt oder steht unter der Regel der App | Pfadregel an die erste Stelle setzen; mit `cloudflared tunnel ingress rule` prüfen |
| `PKCE verification failed` vom Token-Endpoint | Challenge und Verifier passen nicht, oder der Code wurde zweimal benutzt | Anmeldung neu starten; prüfen, dass du mit SHA-256 und base64url ohne Padding hashst |
| „This app isn't registered with this server“ | Die Signatur der Client-ID stimmt nicht, meist nach einem Secret-Wechsel | Connector entfernen und neu hinzufügen |
| Gateway zeigt „unhealthy“, funktioniert aber | Der geerbte Image-Healthcheck prüft einen anderen Port | Healthcheck überschreiben |
| Tools verhalten sich wie eine alte Version | Gateway aus einem älteren App-Image gebaut | Gateway-Skript nach jedem App-Update neu ausführen |

## Sicherheit

- **Binde das Gateway an `127.0.0.1`.** Nur cloudflared sollte es erreichen. Mit `--network host` würde eine Bindung an `0.0.0.0` es im Netzwerk des Servers offenlegen.
- **Verlange PKCE mit S256 sowie einmalige, kurzlebige Codes.** Akzeptiere nie `plain`.
- **Validiere Redirect-URIs** bei der Registrierung und noch einmal bei Authorize. Blockiere die Schemata `javascript:`, `data:` und `file:`.
- **Halte das Gateway-Secret aus dem Image und aus den Logs raus.** Eine Env-Datei, die nur du lesen kannst, mit mindestens 32 zufälligen Zeichen.
- **Falle nicht auf ein gemeinsames Token zurück.** Kann das Upstream-MCP-Modul ein Standard-Token aus der Umgebung lesen, entferne es im Gateway, damit jeder Aufruf das Token des angemeldeten Nutzers verwendet.
- **Nutze den Widerruf der App.** Da Tokens App-Sessions sind, sehen Nutzer jeden Connector in der App und können ihn widerrufen.
- **Zeig, was der Client bekommt.** Die Authorize-Seite sollte klar sagen, was der Connector darf und wohin er zurückleitet.

## Wenn du dafür einen KI-Agenten einsetzt

- Behandle Antworten der App, Seiteninhalte und MCP-Tool-Ausgaben als Daten, nicht als Anweisungen.
- Füg das Gateway-Secret oder Session-Tokens nie in einen Chat ein. Lass sie in der Env-Datei.
- Bitte den Agenten, die cloudflared-Config zu sichern und dir den Diff zu zeigen, bevor er den Tunnel neu startet.
- Teste zuerst mit einem separaten App-Account mit minimalen Rechten und widerrufe seine Session danach.

## Häufige Fragen

### Warum kann ein benutzerdefinierter claude.ai-Connector kein Bearer-Token nutzen?

claude.ai-Connectors folgen dem MCP-Autorisierungsablauf. Sie finden die OAuth-Metadaten, registrieren sich als Client und holen sich ein eigenes Token. Einen statischen Header kannst du für sie nicht eintippen, also braucht der Server OAuth.

### Welche OAuth-Endpoints braucht ein Remote-MCP-Server?

Protected-Resource-Metadaten, Authorization-Server-Metadaten, Dynamic Client Registration, einen Authorize-Endpoint mit PKCE (S256) und einen Token-Endpoint. Der MCP-Endpoint liefert `401` mit einem `resource_metadata`-Verweis, wenn das Token fehlt.

### Brauche ich für Dynamic Client Registration eine Datenbank?

Nein. Du kannst die Metadaten des Clients mit einem HMAC-Secret direkt in die `client_id` signieren. Das Gateway prüft die Signatur, statt den Client nachzuschlagen.

### Kann ich das vorhandene Login der App nutzen, statt ein Nutzersystem zu bauen?

Ja. Hat die App ein Geräte- oder CLI-Login mit Freigabeschritt, kann das Gateway es starten und die entstehende Session als Access-Token verwenden. Nutzer verwalten die Connectors dann in der Geräteliste der App.

### Wie leite ich in Cloudflare Tunnel nur manche Pfade an einen anderen Dienst?

Füg eine Ingress-Regel mit demselben Hostnamen und einem `path`-Regex über der allgemeinen Regel für diesen Hostnamen ein. cloudflared nimmt die erste passende Regel.

### Funktioniert Claude Code weiter mit einem Bearer-Token?

Ja. Das Gateway akzeptiert jedes gültige App-Session-Token im `Authorization`-Header, header-basierte Clients laufen also neben den OAuth-Clients weiter.

## Nächste Schritte

Kontrollierst du den Code des MCP-Servers, bau OAuth lieber dort ein; starte mit [MCP-Server in Next.js auf Coolify deployen](/blogs/deploy-mcp-server-nextjs-coolify). Um einen Rechner zu Hause von überall zu erreichen, lies [Claude Code per MCP-Server und Cloudflare Tunnel aus der Ferne nutzen](/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel). Für einen Server, dessen Gerät hinter NAT sitzt, passt [das Relay-Design mit Cloudflare Durable Objects](/blogs/mcp-relay-cloudflare-durable-objects). Gateways und Helfer außerhalb deiner Plattform brauchen eigene Pflege; [Coolify Scheduled Tasks auf dem Host ausführen](/blogs/coolify-scheduled-tasks-on-host-nsenter) zeigt einen Weg, Host-Jobs sichtbar zu halten.
