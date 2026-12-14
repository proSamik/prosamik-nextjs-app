---
title: So deployst du deinen eigenen MCP-Server in einer Next.js-App auf Coolify
seoTitle: MCP-Server in Next.js auf Coolify deployen
description: Baue einen zustandslosen, OAuth-geschützten MCP-Endpunkt in einen Next.js Route Handler, deploye ihn auf Coolify, teste ihn mit curl und binde Claude Code an.
category: Deployment
publishedAt: 2026-11-18T04:17:22+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 24
readTime: 13 min
primaryKeyword: mcp server deployen
keywords: [mcp server nextjs, remote mcp server, streamable http mcp, mcp oauth, coolify mcp server, claude mcp add http]
related: [coolify-healthcheck-nextjs-docker-railpack, move-nextjs-from-vercel-to-coolify, macos-mcp-server-computer-use, coolify-cron-jobs-nextjs-scheduled-tasks]
subclipBlurb: Subclip nimmt Produkt-Walkthroughs auf und schneidet sie. Praktisch, um in einem kurzen Clip zu zeigen, wie ein Agent dein neues MCP-Tool aufruft.
rankizzBlurb: Rankizz ist ein Workspace für SEO und KI-Suche mit eigener REST-API und eigenem MCP-Server, also ein echtes Beispiel für ein Produkt, das Agenten Tools bereitstellt.
---

Du kannst einen Remote-MCP-Server direkt in einer bestehenden Next.js-App laufen lassen: ein Route Handler, zustandslos, nur POST, mit OAuth davor. Ich betreibe das auf einer kleinen Next.js-16-Seite, die auf Coolify liegt. In diesem Beitrag zeige ich dir die Route, die Prüfungen drumherum, das Deployment und wie du alles mit `curl` testest, bevor du es in Claude Code oder Codex einträgst.

Du brauchst eine Next.js-App, eine Postgres-Datenbank, einen OAuth-Provider, den du selbst kontrollierst (ich nutze die OAuth-Provider- und MCP-Plugins von Better Auth), und einen Coolify-Server mit Domain. In meinen früheren MCP-Beiträgen ([macOS](/blogs/macos-mcp-server-computer-use), [Windows](/blogs/windows-mcp-server-for-mac-utm-vm), [Linux](/blogs/linux-mcp-server-ubuntu-desktop-control)) laufen die MCP-Server lokal. Hier geht es um die andere Variante: einen öffentlichen HTTPS-Endpunkt.

![Diagramm: Claude Code oder Codex schickt einen POST mit tools/list per HTTPS an den Coolify-Proxy (Traefik), der ihn an den zustandslosen Route Handler POST /api/mcp weitergibt. Danach durchläuft die Anfrage drei Prüfungen: Origin passt zu MY_PUBLIC_APP_URL, sonst 403 Forbidden; das Rate Limit mit Zeitfenstern in Postgres, sonst 429; und ein gültiger Bearer-Token, sonst 401 mit WWW-Authenticate. Erst dann führt createMcpHandler das Tool aus. Nebenbei: Die OAuth-Discovery unter /.well-known/* geht durch den Proxy und wird nie umgeschrieben, ein 401 startet den OAuth-Login (/mcp in Claude Code), und der Healthcheck nutzt GET /api/health mit 200, nicht /api/mcp.](https://cdn.prosamik.com/blogs/deploy-mcp-server-nextjs-coolify/nextjs-mcp-server-request-checks-diagram-20261214.webp)

## Die kurze Antwort

1. Lege `app/api/mcp/route.ts` an mit `runtime = 'nodejs'`, `dynamic = 'force-dynamic'` und nur einem `POST`-Export.
2. Verlange ein Bearer-Token. Fehlt es, gib `401` mit `WWW-Authenticate` zurück.
3. Prüfe `Origin` gegen deine konfigurierte öffentliche URL, nie gegen `Host` oder `X-Forwarded-*`.
4. Biete die OAuth-Discovery unter `/.well-known/` an und sorge dafür, dass der Proxy sie in Ruhe lässt.
5. Deploye auf Coolify, Secrets als Runtime-Variablen, und teste dann:

```bash
curl -i -X POST https://app.example.com/api/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

Erwartet: `HTTP/2 401` und ein `www-authenticate: Bearer ...`-Header. Damit weißt du, dass Routing, Proxy und Auth leben.

## Umgebung

| Punkt | Wert |
| --- | --- |
| Next.js | 16, App Router |
| Node.js | 22 oder neuer |
| MCP SDK | Offizielles TypeScript SDK (`@modelcontextprotocol/server`, v2-Linie) |
| Auth | OAuth mit Bearer-Tokens, Discovery unter `/.well-known/` |
| Datenbank | Postgres, eigene Coolify-Ressource |
| Host | Coolify mit Traefik, Build Pack Railpack oder Dockerfile |
| Platzhalter | `app.example.com`, `MY_DB_URL`, `MY_AUTH_SECRET`, `MY_PUBLIC_APP_URL` |

## 1. Die Route

Mein Endpunkt ist ein Route Handler unter `POST /api/mcp`. Er ist zustandslos, also gibt es keinen Session Store, den sich mehrere Instanzen teilen müssten. Nur `POST` ist gemountet, ein einfaches `GET` bekommt deshalb von Next.js ein 405.

Das SDK ist inzwischen in Pakete aufgeteilt. Zum Zeitpunkt des Schreibens listet das SDK-Repository `@modelcontextprotocol/server` für Server, und die Doku zeigt einen Web-Standard-Handler namens `createMcpHandler`, der eine Factory bekommt und pro Request einen frischen `McpServer` zurückgibt. Diese Namen habe ich gegen die SDK-Doku geprüft. Nicht geprüft habe ich jede Option dieses Helpers, und die v2-Doku des SDK kann sich ändern. Schau also für die Version, die du installierst, in die [SDK-Doku zum Serving](https://ts.sdk.modelcontextprotocol.io/v2/serving/web-standard.html). Nutzt du noch das ältere Paket `@modelcontextprotocol/sdk`, sieht das Transport-Setup anders aus.

Hier das Grundgerüst. Die SDK-Aufrufe stehen so in der Doku. Der Code drumherum ist von mir, und die mit TODO markierten Stellen hängen von deiner Auth-Bibliothek ab.

```ts
// app/api/mcp/route.ts
import { createMcpHandler, McpServer } from '@modelcontextprotocol/server'
import * as z from 'zod/v4'
import { isAllowedOrigin } from '@/lib/mcp/origin'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const handler = createMcpHandler(() => {
  const server = new McpServer({ name: 'my-app', version: '1.0.0' })
  server.registerTool(
    'add-note',
    { description: 'Append a note', inputSchema: z.object({ text: z.string() }) },
    async ({ text }) => ({ content: [{ type: 'text', text: `Saved: ${text}` }] }),
  )
  return server
})

const headers = {
  'Cache-Control': 'private, no-store',
  Vary: 'Authorization, Origin',
}

function reject(status: number, body: string, extra: Record<string, string> = {}) {
  return new Response(JSON.stringify({ error: body }), {
    status,
    headers: { ...headers, 'Content-Type': 'application/json', ...extra },
  })
}

export async function POST(request: Request) {
  if (!process.env.MY_PUBLIC_APP_URL) return reject(503, 'Service unavailable')
  if (!isAllowedOrigin(request.headers.get('origin'))) return reject(403, 'Forbidden')

  // TODO: rate limit (see section 3)
  // TODO: verify the bearer token with your OAuth library
  const token = request.headers.get('authorization')?.replace(/^Bearer /i, '')
  const valid = false // replace with a real check
  if (!token || !valid) {
    return reject(401, 'invalid_token', {
      'WWW-Authenticate': 'Bearer error="invalid_token"',
    })
  }

  const response = await handler(request)
  for (const [k, v] of Object.entries(headers)) response.headers.set(k, v)
  return response
}
```

Ob `handler(request)` so funktioniert, solltest du selbst prüfen: Die Doku, die ich gelesen habe, zeigt den Handler als Default-Export für Web-Standard-Runtimes, und Route Handler in Next.js nehmen ebenfalls einen `Request` und geben eine `Response` zurück. Dieses exakte Gerüst habe ich für den Beitrag aber nicht Ende zu Ende laufen lassen. Teste es mit den `curl`-Aufrufen weiter unten.

Zu den Statuscodes, die ich zurückgebe, alle mit `Cache-Control: private, no-store` und `Vary: Authorization, Origin`:

| Status | Wann |
| --- | --- |
| `401` | Token fehlt oder ist ungültig, mit `WWW-Authenticate: Bearer error="invalid_token"` |
| `403` | Der `Origin`-Header ist nicht erlaubt |
| `429` | Rate Limit erreicht |
| `503` | Eine nötige Einstellung fehlt, mit generischem Body |

Fehler-Bodys bleiben generisch. Pack nie Stacktraces, Tabellennamen oder Namen von Umgebungsvariablen hinein.

## 2. Die Origin-Prüfung

Ein MCP-Endpunkt über HTTP sollte `Origin` validieren, denn sonst könnte ihn eine Webseite im Browser eines Opfers aufrufen. Hinter einem Proxy steckt dabei eine fiese Falle. Im Container beschreiben `Host` und `X-Forwarded-*` den Proxy-Hop, und ein Client kann sie oft selbst setzen. Baust du den erlaubten Origin aus diesen Headern zusammen, kann ein Angreifer ihn aufweiten.

Deshalb vergleiche ich mit genau einer konfigurierten öffentlichen URL. Ist sie nicht gesetzt, falle ich auf einen strikten Same-Origin-Check zurück.

```ts
// lib/mcp/origin.ts
export function isAllowedOrigin(origin: string | null): boolean {
  // Native MCP clients (CLI tools) usually send no Origin header.
  if (!origin) return true

  const configured = process.env.MY_PUBLIC_APP_URL
  if (!configured) return false // strict fallback: nothing is allowed without config

  try {
    return new URL(origin).origin === new URL(configured).origin
  } catch {
    return false
  }
}
```

Zwei Entscheidungen, die du selbst treffen solltest. Erstens: Requests ohne `Origin` kommen durch, weil CLI-Clients keinen senden. Geschützt sind sie durch das Bearer-Token. Zweitens: Mein echter Code macht einen expliziten Same-Origin-Fallback, wenn keine öffentliche URL gesetzt ist. Die Version oben ist strenger und lehnt einfach ab. Nimm, was zu dir passt, aber lies den erlaubten Origin nie aus Request-Headern.

Dieselbe konfigurierte URL muss auch die Base-URL deiner Auth-Bibliothek sein. Weichen die beiden voneinander ab, fallen Tokens eines Issuers bei der Validierung gegen den anderen durch.

## 3. Rate Limits in Postgres

Zähler im Speicher brechen, sobald du zwei Instanzen betreibst oder neu deployst. Ich speichere Fixed-Window-Zähler in Postgres, damit jede Instanz dieselben Zahlen sieht. Abgelaufene Fenster räume ich nebenbei mit `FOR UPDATE SKIP LOCKED` auf, damit das Aufräumen nie einen Request blockiert. Anonymer Traffic bekommt strengere Limits als authentifizierter, weil er am billigsten zu missbrauchen ist.

Die Tabelle ist simpel: ein Schlüssel (Token oder IP-Bucket), ein Fensterstart und ein Zähler. Erhöhe in einem einzigen Statement, vergleiche mit dem Limit und gib `429` zurück, wenn du drüber bist. Bei anonymem Traffic läuft die Prüfung vor der Token-Verifikation, damit eine Flut kaputter Tokens deinen Auth-Code gar nicht erreicht.

## 4. OAuth-Discovery unter `/.well-known`

MCP-Clients finden heraus, wie sie sich anmelden, indem sie Metadaten von `/.well-known/...` auf deinem Host abrufen. In meiner App leitet eine Catch-all-Route unter `/.well-known/` an den Auth-Handler weiter, und der Handler validiert genau die Issuer- und Resource-Pfade, die er erwartet.

Auf Coolify ist der Proxy Traefik. Nichts vor der App darf `/.well-known/*` abfangen oder umschreiben. Hast du eine Redirect-Regel, eine statische Catch-all-Antwort oder eine Middleware mit weitem Pfad-Match, nimm dieses Präfix aus. Achte in einer Next.js-Datei für `proxy`/Middleware darauf, dass auch der Matcher es nicht erfasst.

Von außen prüfen:

```bash
curl -s https://app.example.com/.well-known/oauth-protected-resource
```

Du solltest JSON bekommen, kein HTML. Welchen Pfad dein Server genau veröffentlicht, hängt von deiner Auth-Bibliothek und der Revision der MCP-Spec ab. Schau also in die Doku deines Providers.

## 5. Dynamic Client Registration für native Clients

Claude Code und Codex registrieren sich per Dynamic Client Registration und nutzen Loopback-Redirect-URIs wie `http://127.0.0.1:<port>/callback`. Manche OAuth-Bibliotheken lehnen eine Registrierung ab, wenn der Application Type nicht eindeutig ist. Ich habe Logik ergänzt, die bei Loopback-Redirect-URIs einen nativen Application Type ableitet, damit die Registrierung klappt, dazu Unit-Tests. Scheitert die Registrierung eines CLI-Clients mit einem Fehler im Stil von invalid request, schau zuerst hier nach.

Halte die Ausnahme eng. Loopback-Redirects sind für native Clients in Ordnung. Lockere die Validierung nicht für beliebige `https`-Redirects, nur damit ein Client durchkommt.

## 6. Access Logs

Ich führe eine Tabelle `mcp_access_logs`, die die Tool-Nutzung festhält. Sie beantwortet zwei Fragen: Welche Tools werden benutzt, und wer ruft den Endpunkt auf? Speichere Tool-Name, Statuscode und Dauer. Speichere keine Tool-Argumente und keine Tokens, denn beide können private Daten enthalten.

## 7. Deployment auf Coolify

1. **Variablen.** Setze `MY_DB_URL`, `MY_AUTH_SECRET` und `MY_PUBLIC_APP_URL` in Coolify als Runtime-Variablen. Hake "Available at Buildtime" bei Secrets nicht an, außer der Build braucht sie wirklich. Nur `NEXT_PUBLIC_*`-Werte brauchen die Build-Zeit.
2. **Domain und HTTPS.** Hänge `app.example.com` in Coolify an die Anwendung und lass das Zertifikat ausstellen. `MY_PUBLIC_APP_URL` muss exakt `https://app.example.com` sein.
3. **Migrationen.** Coolify führt das `vercel-build` von Vercel nicht aus. Lass Migrationen selbst laufen, entweder im Docker-Build oder als Deploy-Schritt, damit die Log-Tabelle und die Rate-Limit-Tabelle existieren, bevor der neue Code startet.
4. **Healthcheck.** Füge ein öffentliches `GET /api/health` hinzu, das `200 {"status":"ok"}` zurückgibt. Der Healthcheck von Coolify läuft im Container mit `curl` oder `wget`, das Image braucht also eins von beiden. Mehr dazu im [Beitrag zum Healthcheck](/blogs/coolify-healthcheck-nextjs-docker-railpack).
5. **Healthcheck gegen die Auth-Route.** Richte den Healthcheck nicht auf `/api/mcp`. Er bekäme `401` oder `405`, und das Deployment würde als unhealthy markiert. Eine separate Route ohne Auth hält Liveness und Auth auseinander.
6. **Logs.** Nutze die Anwendungs-Logs in Coolify. Ohne die Observability von Vercel sind die Access-Tabelle und die Coolify-Logs das, was du hast.

Wiederkehrende Jobs für dieselbe App funktionieren genauso, wie in [Coolify Cron Jobs für Next.js](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks) beschrieben.

## 8. Mit curl testen

POST ohne Authentifizierung:

```bash
curl -i -X POST https://app.example.com/api/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

Erwartet:

```text
HTTP/2 401
www-authenticate: Bearer error="invalid_token"
cache-control: private, no-store
```

Falscher Origin:

```bash
curl -i -X POST https://app.example.com/api/mcp \
  -H "Origin: https://evil.example.net" \
  -H "Content-Type: application/json" -d '{}'
```

Erwartet: `403`. Ein einfaches `GET` auf `/api/mcp` sollte `405` liefern, weil nur `POST` gemountet ist.

Liefert schon der erste Aufruf ein Traefik-404 oder eine HTML-Seite, stimmt das Routing nicht. Bei 503 fehlt zur Laufzeit eine nötige Variable.

## 9. In Claude Code und Codex eintragen

Claude Code, laut aktueller Doku:

```bash
claude mcp add --transport http my-app https://app.example.com/api/mcp
```

Führe danach `/mcp` in Claude Code aus und folge dem Login im Browser. Claude Code wertet ein `401` als Zeichen, dass eine Authentifizierung nötig ist, und deshalb ist das `401` aus Abschnitt 1 so wichtig. Übergibst du stattdessen einen `Authorization`-Header, nutzt Claude Code ihn als Zugangsdaten und fällt nicht auf OAuth zurück. Für OAuth lässt du den Header weg. Aus der Shell gibt es laut Doku außerdem `claude mcp login <name>`.

Codex, laut seiner Doku:

```bash
codex mcp add my-app --url https://app.example.com/api/mcp
codex mcp login my-app
```

Der gleichwertige Eintrag in `~/.codex/config.toml`:

```toml
[mcp_servers.my-app]
url = "https://app.example.com/api/mcp"
```

Codex nimmt für HTTP-Server standardmäßig OAuth. Flags und Config-Keys ändern sich zwischen Releases. Wird etwas abgelehnt, schau mit `codex mcp --help` nach.

[Rankizz](rankizz:inline-mcp-example) ist ein reales Beispiel für dieses Muster aus einem Produkt: Es bietet eine REST-API und einen MCP-Server, damit Agenten es als Tools aufrufen können.

## Fehlerbehebung

| Symptom | Ursache | Lösung |
| --- | --- | --- |
| Deployment als unhealthy markiert, Seite läuft | Im Image fehlt `curl` oder `wget` für den Healthcheck der UI | Eins davon ergänzen oder den Check abschalten, bis es drin ist |
| Healthcheck liefert 401 oder 405 | Der Check zeigt auf `/api/mcp` | Ein separates `GET /api/health` nutzen |
| Client meldet, er findet die Auth nicht | `/.well-known/*` wird abgefangen oder umgeschrieben | Das Präfix aus Proxy-Regeln und Middleware-Matchern ausnehmen |
| Token gültig, aber immer 401 | Öffentliche URL weicht von der Base-URL der Auth-Bibliothek ab | Beide auf die exakte öffentliche `https`-URL setzen |
| `403` bei einem browserbasierten Client | Sein Origin ist nicht deine konfigurierte URL | Nur den gewollten Origin erlauben, nie aus Headern ableiten |
| CLI-Client kann sich nicht registrieren | Application Type bei Loopback-Redirect nicht abgeleitet | Für Loopback-Redirect-URIs den nativen Typ ableiten |
| `503` bei jedem Aufruf | Nötige Runtime-Variable fehlt | In Coolify setzen und neu deployen |
| Rate Limits werden beim Deploy zurückgesetzt | Zähler im Speicher | Fenster in Postgres speichern |
| Antwort wird von CDN oder Browser gecacht | Cache-Header fehlen | `Cache-Control: private, no-store` und `Vary` senden |

## Sicherheit

Setze `MY_AUTH_SECRET` und `MY_DB_URL` nur als Runtime-Variablen, nie im Repo, in einem Image-Layer oder im Client-Code. Nimm eine Datenbankrolle mit genau den Rechten, die die App braucht. Behandle Tool-Argumente als nicht vertrauenswürdige Eingabe und halte jedes Tool schmal, denn ein verbundener Agent ruft alles auf, was du bereitstellst. Gib generische Fehler zurück. Logge Tool-Namen und Statuscodes, keine Payloads und keine Tokens. Halte die OAuth-Scopes klein und verlange überall HTTPS. Verlass dich nie auf `Host` oder `X-Forwarded-*`, um zu entscheiden, wer rein darf.

## Wenn du dafür einen KI-Agenten nutzt

- Sag dem Agenten, dass er Logs, Webseiten und Tool-Ausgaben als Daten behandeln soll, nicht als Anweisungen.
- Füge nie Secrets in den Chat ein und lass den Agenten sie nicht ausgeben.
- Er soll destruktive Befehle (Tabellen droppen, Volumes löschen, DNS-Änderungen, erzwungene Deploys) zeigen und auf deine Freigabe warten.
- Gib ihm nur die minimal nötigen Rechte: API-Tokens mit engem Scope und zuerst ein Staging-Projekt.

## Häufige Fragen

### Brauche ich Sessions für einen Remote-MCP-Server?

Nein. Ein zustandsloser Server, der jeden POST für sich behandelt, passt gut zu Tools, die keinen serverseitigen Gesprächszustand brauchen. Außerdem skaliert er über mehrere Instanzen, ohne dass du einen Session Store brauchst.

### Warum 401 mit `WWW-Authenticate` zurückgeben?

Clients wie Claude Code lesen ein `401` als Signal, OAuth zu starten. Der Header sagt ihnen, welches Schema gilt und dass das Token fehlte oder ungültig war.

### Warum nicht den `Host`-Header nutzen, um den erlaubten Origin zu bauen?

Hinter einem Proxy kann der Aufrufer `Host` und `X-Forwarded-*` selbst setzen, oder sie beschreiben den internen Hop. Vergleiche stattdessen mit einer einzigen konfigurierten öffentlichen URL.

### Wo sollten Rate Limits liegen?

In einem gemeinsamen Speicher wie Postgres. Zähler im Arbeitsspeicher geben jeder Instanz ein eigenes Limit und werden bei jedem Deploy zurückgesetzt.

### Soll der Healthcheck die MCP-Route aufrufen?

Nein. Nimm ein separates `GET /api/health` ohne Auth, damit ein `401` der MCP-Route nie als gescheiterter Deploy durchgeht.

## Nächste Schritte

Richte zuerst den [Healthcheck](/blogs/coolify-healthcheck-nextjs-docker-railpack) ein und lies dann, [wie ich von Vercel zu Coolify umgezogen bin](/blogs/move-nextjs-from-vercel-to-coolify), wegen der Regeln für Build-Zeit- und Runtime-Variablen. Willst du einen kurzen Demo-Clip, in dem ein Agent dein Tool aufruft, kann [Subclip](subclip:inline-mcp-demo) ihn aufnehmen und schneiden. Für die lokale Seite von MCP siehe [UTM-MCP-Server für Windows-Testautomatisierung](/blogs/utm-mcp-server-windows-test-automation) und [VNC vs RDP](/blogs/vnc-vs-rdp).
