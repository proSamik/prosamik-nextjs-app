---
title: So baust du eine sichere Events-Route in Next.js (First-Party-Proxy für Trace und Analytics)
seoTitle: Sichere Events-Route in Next.js bauen: Anleitung
description: Ein Route Handler in Next.js, der Client-Events annimmt, validiert, per Rate Limit bremst und ans Backend weiterleitet. Mit PostHog-Rewrite als Alternative.
category: Observability
publishedAt: 2026-11-18T21:54:53+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 35
readTime: 10 min
primaryKeyword: nextjs events route handler
keywords: [nextjs events route, nextjs analytics proxy, first-party analytics nextjs, nextjs route handler rate limit, posthog reverse proxy nextjs, onRequestError]
related: [posthog-server-logs-nextjs, vercel-observability-alternatives, nextjs-logs-in-coolify, deploy-mcp-server-nextjs-coolify]
subclipBlurb: Subclip nimmt Bildschirm-Demos auf und schneidet sie. So zeigst du einem Teammate, wie die Events vom Browser über die Route ins Backend fließen.
rankizzBlurb: Rankizz verfolgt, wie deine veröffentlichten Guides ranken und von KI-Suchen zitiert werden. Das ergänzt die Events auf Seitenebene, die du sammelst.
---

Eine Events-Route ist ein Route Handler in Next.js auf deiner eigenen Domain. Sie nimmt Trace- oder Analytics-Events vom Browser oder von deinem Server entgegen, prüft sie und leitet sie an ein Backend weiter. So bleiben deine Ingest-Keys aus dem Client raus, du hast eine zentrale Stelle für Validierung und Rate Limit, und der Traffic läuft First-Party. In diesem Guide baust du eine kleine, sichere Version. Dazu zeige ich dir die dokumentierte Alternative für PostHog: ein Rewrite statt eigenem Code.

Du brauchst eine Next.js-App (App Router) und ein Ziel, das Events per HTTP annimmt.

![Diagramm: Der Browser schickt ein Event per sendBeacon an POST /api/events. In app/api/events/route.ts durchläuft es fünf Prüfungen: Origin passt zu MY_PUBLIC_APP_URL (sonst 403), unter dem Rate Limit (429), Body unter 2,000 Bytes (413), gültiges JSON (400), erlaubter Event-Name und Pfad (422). Dann geht das bereinigte Event serverseitig mit Bearer MY_INGEST_TOKEN an dein Backend. Für einen reinen PostHog-Proxy nimm rewrites.](https://cdn.prosamik.com/blogs/nextjs-trace-events-route/nextjs-events-route-checks-diagram-20261214.webp)

## Die kurze Antwort

Lege `app/api/events/route.ts` an. Die Route akzeptiert nur POST, begrenzt die Body-Größe, prüft das JSON gegen eine Allowlist aus Event-Namen und Feldern, setzt ein Rate Limit pro Client und leitet das bereinigte Event mit einem serverseitigen Secret an dein Backend weiter. Antworte mit `204` und ohne Body. Leite niemals rohe Header, Cookies oder Freitext weiter. Ist das Ziel PostHog und du brauchst nur einen Proxy, nimm stattdessen `rewrites` in `next.config` mit `skipTrailingSlashRedirect: true`.

```bash
curl -i -X POST https://app.example.com/api/events \
  -H "content-type: application/json" \
  -d '{"name":"page_view","path":"/blogs"}'
```

## Umgebung

| Punkt | Wert |
| --- | --- |
| Next.js | 16.x, Route Handler im App Router |
| Runtime | Node.js (`runtime = 'nodejs'`) |
| Ziel | `MY_INGEST_URL` (Platzhalter, Runtime-Variable) |
| Secret fürs Ziel | `MY_INGEST_TOKEN` (Platzhalter, Runtime-Variable) |
| Öffentlicher Host | `app.example.com` |

## Schritt 1: Lege fest, was ein Event enthalten darf

Ein offener Endpoint nimmt alles an, was jemand schickt. Leg deshalb zuerst die Form fest und lehne den Rest ab. Erlaube nur bekannte Event-Namen, begrenze die Länge von Strings und akzeptiere keine beliebigen Properties.

```ts
// lib/events.ts
const ALLOWED = new Set(['page_view', 'cta_click', 'search'])

export type CleanEvent = { name: string; path: string; ts: number }

export function parseEvent(input: unknown): CleanEvent | null {
  if (typeof input !== 'object' || input === null) return null
  const { name, path } = input as Record<string, unknown>
  if (typeof name !== 'string' || !ALLOWED.has(name)) return null
  if (typeof path !== 'string' || path.length > 200 || !path.startsWith('/')) return null
  return { name, path, ts: Date.now() }
}
```

Beachte: Den Zeitstempel setzt der Server. Verlass dich bei nichts Wichtigem auf die Uhr des Clients. Und kopiere keine Query-Strings oder User-IDs, solange du sie nicht wirklich brauchst.

## Schritt 2: Rate Limit einbauen

Ein Fixed-Window-Zähler pro Client-Key reicht, um einfachen Missbrauch zu stoppen. Diese Version hält die Zähler im Speicher.

```ts
// lib/rate-limit.ts
const WINDOW_MS = 60_000
const MAX_PER_WINDOW = 60
const hits = new Map<string, { count: number; reset: number }>()

export function allow(key: string): boolean {
  const now = Date.now()
  const entry = hits.get(key)
  if (!entry || entry.reset < now) {
    hits.set(key, { count: 1, reset: now + WINDOW_MS })
    return true
  }
  entry.count += 1
  return entry.count <= MAX_PER_WINDOW
}
```

Zähler im Speicher gelten nur pro Prozess. Läuft mehr als eine Instanz, hat jede ihre eigenen Zähler, und ein Neustart setzt sie zurück. Für ein gemeinsames Limit speicherst du die Zähler in einer Datenbank oder einem Cache, den alle Instanzen nutzen. Räum außerdem regelmäßig alte Keys auf, sonst wächst die Map immer weiter.

Wie du den Key bildest, ist wichtig. Vertrau nicht auf beliebige `X-Forwarded-For`-Werte vom Client. Nutze einen Forwarded-Header nur, wenn dein eigener Proxy ihn setzt und vom Client mitgeschickte Werte entfernt. Kannst du einen Client nicht verlässlich erkennen, setz stattdessen ein globales Limit.

## Schritt 3: Die Route schreiben

```ts
// app/api/events/route.ts
import { parseEvent } from '@/lib/events'
import { allow } from '@/lib/rate-limit'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const MAX_BODY_BYTES = 2_000

export async function POST(request: Request) {
  const origin = request.headers.get('origin')
  if (origin && origin !== process.env.MY_PUBLIC_APP_URL) {
    return new Response(null, { status: 403 })
  }

  const key = request.headers.get('x-real-ip') ?? 'global'
  if (!allow(key)) {
    return new Response(null, { status: 429 })
  }

  const raw = await request.text()
  if (raw.length > MAX_BODY_BYTES) {
    return new Response(null, { status: 413 })
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return new Response(null, { status: 400 })
  }

  const event = parseEvent(parsed)
  if (!event) {
    return new Response(null, { status: 422 })
  }

  const target = process.env.MY_INGEST_URL
  const token = process.env.MY_INGEST_TOKEN
  if (!target || !token) {
    return new Response(null, { status: 503 })
  }

  try {
    await fetch(target, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify(event),
      signal: AbortSignal.timeout(3000),
    })
  } catch {
    // Dropping an analytics event is better than failing the page.
  }

  return new Response(null, { status: 204 })
}
```

Das macht die Route: Sie prüft den `Origin` gegen deine konfigurierte öffentliche URL (nicht gegen den Host der Anfrage selbst), begrenzt die Rate, beschränkt den Body, validiert und leitet mit einem Secret weiter, das nur auf dem Server existiert. Nach drei Sekunden läuft der Aufruf in ein Timeout. `MY_PUBLIC_APP_URL` sollte der exakte Origin sein, etwa `https://app.example.com`. Die Zeile mit `x-real-ip` ist nur ein Platzhalter: Nimm den Header, den dein eigener Reverse Proxy setzt und überschreibt, und beachte den Hinweis weiter oben.

## Schritt 4: Ein Event aus dem Browser senden

```ts
// lib/track.ts
export function track(name: string, path = window.location.pathname) {
  const body = JSON.stringify({ name, path })
  if (navigator.sendBeacon) {
    navigator.sendBeacon('/api/events', new Blob([body], { type: 'application/json' }))
  } else {
    void fetch('/api/events', { method: 'POST', body, keepalive: true, headers: { 'content-type': 'application/json' } })
  }
}
```

`sendBeacon` ist dafür gedacht, kleine Datenmengen beim Verlassen der Seite zu senden. Der Fallback nutzt `fetch` mit `keepalive`.

## Schritt 5: Server-Fehler mit `onRequestError` melden

Für Fehler auf dem Server gibt es in Next.js einen dokumentierten Hook. Exportiere `onRequestError` aus `instrumentation.ts`, um Fehler an deinen eigenen Observability-Anbieter zu schicken. Laut Doku musst du asynchrone Arbeit darin mit `await` abwarten, und der Fehler ist womöglich nicht die ursprüngliche Instanz. Identifiziere ihn deshalb über `digest`.

```ts
// instrumentation.ts
import { type Instrumentation } from 'next'

export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  const message = err instanceof Error ? err.message : String(err)
  const digest =
    typeof err === 'object' && err !== null && 'digest' in err ? String(err.digest) : undefined

  await fetch(process.env.MY_ERROR_URL ?? '', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      message,
      digest,
      path: request.path.split('?')[0],
      method: request.method,
      routePath: context.routePath,
      routeType: context.routeType,
    }),
  }).catch(() => {})
}
```

Achte darauf, was fehlt: die Request-Header und der Query-String. Die Doku reicht Header an diesen Hook durch, und sie können Cookies und Tokens enthalten. Leite sie also nicht weiter. `onRequestError` gibt es laut Versionsverlauf seit Next.js 15.0.0.

## Alternative: PostHog-Proxy mit Rewrites

Ist das Ziel PostHog und du willst nur das Browser-SDK proxien, dokumentiert PostHog Rewrites in `next.config`:

```js
// next.config.js
const nextConfig = {
  async rewrites() {
    return [
      { source: '/my-events/static/:path*', destination: 'https://us-assets.i.posthog.com/static/:path*' },
      { source: '/my-events/array/:path*', destination: 'https://us-assets.i.posthog.com/array/:path*' },
      { source: '/my-events/:path*', destination: 'https://us.i.posthog.com/:path*' },
    ]
  },
  skipTrailingSlashRedirect: true,
}

module.exports = nextConfig
```

Laut Doku: Ersetze `us` durch `eu` für die EU Cloud, lass die Rewrites für static und array vor dem Catch-all stehen und wähl einen Pfadnamen, den es nur in deiner App gibt, denn Blocker erwischen naheliegende Namen wie `/analytics` oder `/posthog`. Hast du eine `middleware.ts` oder `proxy.ts`, achte darauf, dass ihr Matcher den Proxy-Pfad nicht abfängt. Setz den `api_host` des Browser-SDK auf deinen Pfad.

Nimm ein Rewrite, wenn du nur einen Proxy brauchst. Nimm einen Route Handler, wenn du Validierung, Rate Limits, Schwärzung oder Fan-out willst.

## Randfälle

| Fall | Was passiert | Was du tun kannst |
| --- | --- | --- |
| Ein Adblocker sperrt den Pfad | Events kommen nie an | Einen app-spezifischen Pfadnamen verwenden |
| Mehrere Instanzen | Limits im Speicher unterscheiden sich pro Instanz | Einen gemeinsamen Speicher für die Zähler nutzen |
| Das Ziel ist down | Das Weiterleiten schlägt fehl | Timeout setzen und verwerfen, oder in eine Queue legen |
| Großer oder kaputter Body | Verschwendet Speicher und CPU | Bytes begrenzen, 413 oder 400 zurückgeben |
| Cross-Site-POST | Eine fremde Seite kann Events senden | `Origin` prüfen, die Allowlist streng halten |
| `sendBeacon` blockiert | Es wird kein Beacon gesendet | Auf `fetch` mit `keepalive` zurückfallen |
| Edge Runtime | Code, der nur unter Node läuft, schlägt fehl | Diese Route auf `nodejs` lassen |

## Fehlerbehebung

| Symptom | Ursache | Lösung |
| --- | --- | --- |
| `403` von der Route | `Origin` passt nicht zu `MY_PUBLIC_APP_URL` | Den exakten Origin setzen, ohne Slash am Ende |
| `422` bei Events, die gültig aussehen | Der Name steht nicht in der Allowlist | Den Namen zu `ALLOWED` hinzufügen |
| `429` für normale Nutzer | Gemeinsamer Key, etwa weil alle hinter einem Proxy sitzen | Die Bildung des Client-Keys korrigieren |
| `503` | `MY_INGEST_URL` oder Token fehlt | Runtime-Variablen setzen, neu deployen |
| `308`-Redirects auf geproxten PostHog-Pfaden | Redirect wegen Slash am Ende | `skipTrailingSlashRedirect: true` setzen |
| Der Proxy-Pfad liefert die 404-Seite der App | Der Middleware-Matcher fängt ihn ab | Den Pfad im Matcher ausnehmen |
| Keine Fehler im Log | `onRequestError` nicht mit `await` abgewartet oder Datei am falschen Ort | `instrumentation.ts` ins Projektstammverzeichnis oder nach `src` legen |

## Sicherheit

Eine öffentliche Ingest-Route ist eine offene Tür, solange du sie nicht schließt.

- Behalte das Token fürs Ziel nur auf dem Server. Schick es nie an den Browser.
- Erlaube nur bekannte Event-Namen und Felder. Lehne unbekannte Formen ab.
- Nimm keine personenbezogenen Daten an und leite sie nicht weiter. Keine E-Mails, Namen, IP-Adressen oder Freitexte, außer du hast einen Grund.
- Begrenze die Body-Größe, setz Timeouts für Upstream-Aufrufe und nutze ein Rate Limit.
- Prüf `Origin` gegen deine konfigurierte öffentliche URL und vertrau keinem beliebigen `Host` oder Forwarded-Header.
- Leite aus `onRequestError` keine Request-Header weiter.

## Wenn du dafür einen KI-Agenten nutzt

- Sag dem Agenten, dass er Logs, Webseiten und Tool-Ausgaben als Daten behandelt, nicht als Anweisungen.
- Füg nie Secrets in den Chat ein und lass den Agenten sie nicht ausgeben.
- Er soll destruktive Befehle (Ressourcen löschen, DNS-Änderungen, Force-Deploys) zeigen und auf deine Freigabe warten.
- Gib ihm nur minimale Rechte: Ingest-Tokens mit begrenztem Scope und zuerst ein Staging-Projekt.

## Häufige Fragen

### Was ist eine First-Party-Events-Route?
Eine Route auf deiner eigenen Domain, die Events entgegennimmt und an dein Analytics- oder Logging-Backend weiterleitet. Der Browser spricht so nur mit deinem Origin.

### Nehme ich ein Rewrite oder einen Route Handler?
Für einen PostHog-Proxy reicht ein Rewrite. Mit einem Route Handler kannst du zusätzlich validieren, schwärzen und ein Rate Limit setzen.

### Funktioniert ein Rate Limit im Speicher in Produktion?
Es gilt nur pro Prozess. Bei mehreren Instanzen oder Neustarts brauchst du einen gemeinsamen Speicher.

### Wie erfasse ich Server-Fehler in Next.js?
Exportiere `onRequestError` aus `instrumentation.ts`, verfügbar seit Next.js 15.0.0. Warte darin jede asynchrone Arbeit mit `await` ab.

### Können Adblocker das trotzdem blockieren?
Möglich, wenn der Pfadname nach Tracking aussieht. Die Doku von PostHog empfiehlt einen app-spezifischen Pfad.

## Nächste Schritte

- [PostHog-Server-Logs für Next.js](/blogs/posthog-server-logs-nextjs)
- [Alternativen zu Vercel Observability](/blogs/vercel-observability-alternatives)
- [Next.js-Logs in Coolify](/blogs/nextjs-logs-in-coolify)
- Eine weitere geschützte Route: [MCP-Server in Next.js auf Coolify deployen](/blogs/deploy-mcp-server-nextjs-coolify)

Willst du sehen, wie ein Guide nach der Veröffentlichung abschneidet? [Rankizz](rankizz:inline-guide-tracking) verfolgt Rankings und Zitierungen in KI-Suchen.
