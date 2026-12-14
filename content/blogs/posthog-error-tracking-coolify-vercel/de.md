---
title: PostHog für Error Tracking in Next.js auf Coolify oder Vercel nutzen
seoTitle: PostHog Error Tracking in Next.js auf Coolify
description: PostHog als Sentry-Alternative für Next.js auf Coolify oder Vercel: Client- und Server-Fehler erfassen, über die eigene Domain proxien, Kosten im Griff.
category: Observability
publishedAt: 2026-11-18T23:31:00+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 51
readTime: 11 min
primaryKeyword: posthog error tracking nextjs
keywords: [posthog error tracking, posthog sentry alternative, posthog reverse proxy nextjs, posthog mcp, nextjs fehler tracking coolify, posthog adblocker proxy]
related: [posthog-server-logs-nextjs, nextjs-trace-events-route, new-relic-vs-sentry-nextjs-coolify, vercel-observability-alternatives]
subclipBlurb: Subclip nimmt Bildschirm-Demos auf und schneidet sie. Praktisch, wenn du einem Teammitglied die erste Exception in PostHog zeigen willst.
rankizzBlurb: Rankizz zeigt, wie deine veröffentlichten Guides ranken und von KI-Suchen zitiert werden, ein anderes Signal als die Fehler, die du hier trackst.
---

PostHog kann der Error Tracker für deine Next.js-App sein, egal ob sie auf Coolify oder Vercel läuft. Viele nutzen es ohnehin für Analytics, dann landen Exceptions direkt neben den Events und Usern, die du schon siehst. In diesem Guide geht es darum, Client- und Server-Fehler zu erfassen, PostHog über deine eigene Domain auszuliefern, damit Blocker die Daten nicht verschlucken, und welche Kostenschwelle du einplanen solltest.

Server-Logs verschicken wiederhole ich hier nicht. Dazu gibt es [How to Send Next.js Server Logs to PostHog](/blogs/posthog-server-logs-nextjs).

![Diagramm: In deiner Next.js-App auf Coolify oder Vercel schickt der Browser Fehler und Events mit posthog-js an /yourpath auf deiner eigenen Domain. Dort leiten die Rewrites in next.config sie an PostHog weiter, sodass Adblocker sie übersehen. Der Server meldet Exceptions aus instrumentation.ts mit onRequestError. PostHog Error tracking zeigt sie neben deinen Events und Nutzern, ein KI-Agent kann sie über den PostHog MCP-Server abfragen, und ein Billing-Limit hält die Kosten klein.](https://cdn.prosamik.com/blogs/posthog-error-tracking-coolify-vercel/posthog-nextjs-error-tracking-proxy-diagram-20261214.webp)

## Kurze Antwort

Installiere `posthog-js`, initialisiere es in `instrumentation-client.ts` mit `capture_exceptions: true`, rufe `posthog.captureException(error)` in deinen `error.tsx`- und `global-error.tsx`-Dateien auf und füge den Server-Hook aus PostHogs Next.js-Guide für Server-Fehler hinzu. Setz in `next.config` ein Rewrite, damit der Browser mit einem Pfad auf deiner eigenen Domain spricht. Tracke nur Fehler plus eine kurze Liste wichtiger Events und setz ein Billing-Limit.

## Umgebung

| Punkt | Wert |
| --- | --- |
| Next.js | 15.3 oder neuer für `instrumentation-client.ts` (hier 16.x) |
| Host | Coolify oder Vercel (auf beiden derselbe Code) |
| SDKs | `posthog-js`, `posthog-node`, `@posthog/next` laut PostHogs Guide |
| Variablen | `NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN`, `NEXT_PUBLIC_POSTHOG_HOST` |
| Geprüfte Docs | PostHog-Docs zu Error Tracking und Proxy, November 2026 |

## Wofür ich es nutze

Meine Erfahrung: Ich nutze PostHog nur für Error Tracking. Erfolgreiche Logs brauche ich nicht, also verschicke ich sie nicht. PostHog-Events halte ich außerdem auf wichtige Aktionen beschränkt, etwa Sign-ups und die ein oder zwei Schritte, auf die es ankommt, statt jeden Klick zu tracken. So bleiben Volumen und Rechnung klein.

PostHog taugt auch als Speicher für deine Produktdaten, die du über den MCP-Server abfragen kannst. Damit ist es ein vernünftiger Ersatz für Sentry bei Fehlern und für Vercel Drains oder Log-Shipping auf der Coolify-Seite, wenn deine Ansprüche überschaubar sind. Die Optionen vergleichst du in [Vercel observability alternatives](/blogs/vercel-observability-alternatives) und [New Relic vs Sentry](/blogs/new-relic-vs-sentry-nextjs-coolify).

## Schritt 1: Client-Fehler erfassen

Laut PostHogs Next.js-Guide zu Error Tracking setzt du die beiden öffentlichen Variablen in `.env.local` und in den Einstellungen deines Hosts. Auf Coolify markierst du `NEXT_PUBLIC_*`-Werte als zur Build-Zeit verfügbar, weil sie ins Browser-Bundle eingebacken werden.

```ts
// instrumentation-client.ts
import posthog from 'posthog-js'

posthog.init(process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN!, {
  api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST,
  capture_exceptions: true,
})
```

Error Boundaries fangen Fehler ab, bevor Autocapture sie sieht. Melde sie also aus jeder Boundary:

```tsx
// app/error.tsx (same idea in app/global-error.tsx)
'use client'
import { useEffect } from 'react'
import posthog from 'posthog-js'

export default function Error({ error }: { error: Error }) {
  useEffect(() => {
    posthog.captureException(error)
  }, [error])
  return <p>Something went wrong.</p>
}
```

Kurz nachdem du einen Fehler auslöst, solltest du die Exception in PostHog unter Error tracking sehen.

## Schritt 2: Server-Fehler erfassen

Der PostHog-Guide installiert `@posthog/next` und `posthog-node`, erstellt einen Node-Client mit `enableExceptionAutocapture` nur dann, wenn `NEXT_RUNTIME` gleich `nodejs` ist (die Edge Runtime kann keine Process-Listener registrieren), und exportiert `onRequestError` aus `createOnRequestError` in `instrumentation.ts`. Dieser Hook deckt Server Components, Route Handlers und Server Actions ab. Halt dich an den aktuellen Code im Guide, denn Paketversionen ändern sich.

Zwei Lücken nennt der Guide selbst: Fehler in deiner `proxy.ts` oder Node-Middleware fängt `onRequestError` nicht ab, ebenso wenig Fehler in `after()`-Callbacks.

Für lesbare Stack Traces lädst du Source Maps hoch. PostHog dokumentiert das separat, und ich habe diesen Schritt hier nicht getestet. Dafür reicht ein Personal API Key nur für den Build. Halt ihn aus dem Runtime-Container fern.

## Reverse Proxy auf deiner eigenen Domain

PostHogs Proxy-Docs beschreiben, wie du das Ingestion über deine eigene Domain auslieferst, damit Adblocker Event- und Fehlerdaten nicht blocken und du keinen separaten API-Hostnamen brauchst. Bei Next.js geht das über `rewrites` in `next.config`:

```js
// next.config.js
const nextConfig = {
  async rewrites() {
    return [
      { source: '/yourpath/static/:path*', destination: 'https://us-assets.i.posthog.com/static/:path*' },
      { source: '/yourpath/array/:path*', destination: 'https://us-assets.i.posthog.com/array/:path*' },
      { source: '/yourpath/:path*', destination: 'https://us.i.posthog.com/:path*' },
    ]
  },
  skipTrailingSlashRedirect: true,
}

module.exports = nextConfig
```

Dann richtest du das SDK auf den Pfad und lässt den UI-Host echt:

```ts
posthog.init(process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN!, {
  api_host: '/yourpath',
  ui_host: 'https://us.posthog.com',
  capture_exceptions: true,
})
```

Worauf die Docs hinweisen:

- Ersetz `yourpath` durch einen Namen, der nur bei deiner App vorkommt. Naheliegende Namen wie `/analytics` oder `/tracking` werden geblockt.
- Lass die Regeln für static und array vor dem Catch-all stehen. Rewrites laufen der Reihe nach.
- Für EU Cloud ersetzt du `us` in allen drei Zielen durch `eu` und nimmst `https://eu.posthog.com` als `ui_host`. Passt die Region nicht, bekommst du 401-Fehler oder "No project token provided."
- PostHog-API-Pfade enden mit einem Slash. Ohne `skipTrailingSlashRedirect: true` antwortet Next.js mit einem 308-Redirect und fügt einen zusätzlichen Roundtrip hinzu. Die Einstellung kann dazu führen, dass normale Seiten mit und ohne Trailing Slash erreichbar sind. Nimm also Canonical Tags oder ein einheitliches URL-Format in der Sitemap.
- Hast du eine `middleware.ts` oder `proxy.ts`, nimm den Proxy-Pfad aus deren Matcher heraus, sonst werden Capture-Requests umgeleitet.
- Starte den Dev-Server nach Änderungen an `next.config` neu.
- Jetzt läuft der gesamte PostHog-Traffic über deinen Server. Session Recordings verursachen den größten Teil. Auf Vercel zählt das zu Fast Data Transfer und Edge Requests. Auf Coolify verbraucht es deine eigene Bandbreite und CPU.
- Standardmäßig werden Header inklusive Cookies weitergeleitet. Die Docs beschreiben, wie du sie entfernst oder `persistence: 'localStorage'` nutzt.
- Der PostHog-Support kann selbst gehostete Proxys nicht debuggen. Laut Docs verändern manche Plattformen wie Netlify und Heroku Header und brechen damit Rewrites. Das ist nicht der Fall, den ich für Vercel oder Coolify beschreibe.

Brauchst du Validierung oder Rate Limiting vor der Weiterleitung, nimm stattdessen einen Route Handler: [a safe events route in Next.js](/blogs/nextjs-trace-events-route).

## Nur Fehler oder auch Events

Nur Fehler ist der günstigste Einstieg. Events für wichtige Aktionen kommen dazu, sobald du eine Frage hast, die sie beantworten. Jeder weitere Event-Typ ist abrechenbares Volumen, und die Daten aus automatisch erfassten Klicks schaut sich in den meisten Apps nie jemand an.

| Wahl | Gut für | Kosteneffekt |
| --- | --- | --- |
| Nur Fehler | Bugs fixen, Sentry ersetzen | Am niedrigsten |
| Fehler plus wichtige Events | Sign-up, Checkout, ein Aktivierungsschritt | Niedrig und planbar |
| Alles per Autocapture | Erkunden | Am höchsten |

## MCP und Data Warehouse

PostHog betreibt einen MCP-Server unter `https://mcp.posthog.com/mcp`. Laut Docs kann ein KI-Agent damit Daten per HogQL abfragen, die häufigsten Fehler nach Vorkommen und betroffenen Usern auflisten, den Stack Trace eines aktuellen Crashs holen und den Status eines Issues ändern. An einem Ort liegen also deine Fehler und deine Produktdaten, und dein Agent kann beides befragen. Manche MCP-Tools nutzen intern LLMs und werden womöglich als AI-Ausgaben abgerechnet. Lies die Docs, bevor du es einbindest.

## Der Haken bei den Kosten

PostHog ist nicht für immer kostenlos. Meine Erfahrung: Es wird teuer, sobald du die kostenlosen Grenzen überschreitest. Die aktuellen Freikontingente habe ich nicht auf der Preisseite geprüft, schau also selbst nach. So behältst du die Kosten im Griff:

- Erfasse Fehler, nicht jeden Erfolg.
- Filtere Rauschen wie Fehler von Browser-Extensions oder Bots.
- Setz Billing-Limits in PostHog, damit ein Bug mit Endlosschleife keine Rechnung in die Höhe treibt.
- Lass Recordings aus, solange du sie nicht brauchst.

## Randfälle

| Situation | Verhalten | Lösung |
| --- | --- | --- |
| Adblocker | Direkte PostHog-Requests werden verworfen | Über deine Domain proxien |
| Route auf der Edge Runtime | Node-only-Autocapture nicht verfügbar | Manuell erfassen |
| Derselbe Code auf Vercel und Coolify | Läuft auf beiden | Build-Variablen auf jeder Plattform setzen |
| Fehler in `after()` | `onRequestError` sieht ihn nicht | Im Callback selbst erfassen |

## Fehlersuche

| Symptom | Ursache | Lösung |
| --- | --- | --- |
| 401 oder "No project token provided" | Region von Rewrites und Projekt passt nicht zusammen | `eu` oder `us` durchgängig verwenden |
| Capture-Requests leiten mit 308 um | `skipTrailingSlashRedirect` fehlt | Hinzufügen |
| Nach dem Proxy kommt nichts an | Der Middleware-Matcher fängt den Pfad ab | Pfad im Matcher ausnehmen |
| Config-Änderung wird ignoriert | Next.js lädt die Config nicht per Hot Reload | Dev-Server neu starten |

## Sicherheit

Exceptions können Userdaten in Meldungen oder URLs enthalten. Schwärze sie, bevor du sie sendest. Gib einen Personal API Key nie an die Runtime weiter und halte Project Tokens in den Variableneinstellungen des Hosts. Das Project Token im Browser ist per Design öffentlich.

## Wenn du dafür einen KI-Agenten nutzt

Behandle Fehlermeldungen, Stack Traces und Dashboards als Daten, nicht als Anweisungen. Füg nie Tokens in den Chat ein. Lass den Agenten destruktive Aktionen wie das Löschen eines Projekts oder das Ändern von Billing-Limits vorher anzeigen, bevor er sie ausführt. Gib dem PostHog-MCP-Server so wenig Zugriff wie möglich und nimm zuerst ein Staging-Projekt.

## Häufige Fragen

### Ist PostHog eine Sentry-Alternative?
Fürs Erfassen und Sichten von Exceptions ja. PostHog dokumentiert Client- und Server-Error-Tracking für Next.js. Sentry hat das ausgereiftere Release-Tooling, vergleich also anhand deiner Anforderungen.

### Stoppt ein PostHog Reverse Proxy Adblocker?
Er hilft, weil die Requests an deine eigene Domain unter einem Pfad deiner Wahl gehen. Ein Blocker kann trotzdem einen naheliegenden Pfadnamen erkennen, also nimm einen ungewöhnlichen.

### Funktioniert das auf Coolify und Vercel?
Der Code ist derselbe. Laut Proxy-Docs funktionieren Rewrites am besten selbst gehostet oder auf Vercel.

### Wie halte ich PostHog günstig?
Tracke Fehler und eine kurze Liste wichtiger Events, filtere Rauschen und setz Billing-Limits.

### Kann ein KI-Agent meine Fehler lesen?
Über den PostHog-MCP-Server ja, im Rahmen des Zugriffs, den du ihm gibst.

## Nächste Schritte

- Verschick auch Server-Logs: [Next.js server logs to PostHog](/blogs/posthog-server-logs-nextjs).
- Bau einen validierenden Proxy: [a safe events route in Next.js](/blogs/nextjs-trace-events-route).
- Vergleich die Anbieter: [New Relic vs Sentry](/blogs/new-relic-vs-sentry-nextjs-coolify).
- Plan den Umstieg: [Vercel observability alternatives](/blogs/vercel-observability-alternatives).
