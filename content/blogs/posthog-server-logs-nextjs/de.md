---
title: Next.js-Server-Logs an PostHog senden (posthog-node und OpenTelemetry)
seoTitle: Next.js-Server-Logs an PostHog senden
description: Schick deine Next.js-Server-Logs an PostHog, per nativem posthog-node-Logger oder OpenTelemetry, gestartet über instrumentation.ts, und halte Secrets raus.
category: Observability
publishedAt: 2026-11-18T21:51:53+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 36
readTime: 9 min
primaryKeyword: posthog logs nextjs
keywords: [posthog logs nextjs, posthog-node logger, posthog opentelemetry logs, nextjs instrumentation.ts, server logs an posthog senden, otlp logs nextjs]
related: [vercel-observability-alternatives, nextjs-trace-events-route, nextjs-logs-in-coolify, vercel-log-drains-nextjs]
subclipBlurb: Subclip nimmt Bildschirm-Demos auf und schneidet sie, damit du einem Teammate zeigen kannst, wo dein erster Server-Log in PostHog auftaucht.
rankizzBlurb: Rankizz zeigt, wie deine veröffentlichten How-to-Guides ranken und in KI-Suchen zitiert werden, ein ganz anderes Signal als die Server-Logs, die du hier sammelst.
---

PostHog kann deine Next.js-Server-Logs neben Analytics und Fehlern speichern. In der Doku beschreibt PostHog Logs als OpenTelemetry-nativen Log-Speicher und nennt für Node.js zwei Wege: einen nativen Logger in `posthog-node` oder OpenTelemetry. Dieser Guide zeigt dir beides, wie du sie aus `instrumentation.ts` startest und was in Logs nichts verloren hat.

Ich nutze PostHog für Analytics auf meiner eigenen Seite. PostHog Logs habe ich in meinen eigenen Apps noch nicht im Einsatz, deshalb stammt alles dazu unten aus der Dokumentation von PostHog. Prüf die Details gegen die aktuelle Doku, bevor du dich darauf verlässt.

![Diagramm: Eine Next.js-Route in der Node.js-Runtime hat zwei Wege zu PostHog Logs. Option A, der native Logger, ruft posthog.logger.info() mit posthog-node ab 5.65 auf und braucht am wenigsten Setup. Option B nutzt dein eigenes OpenTelemetry SDK, das instrumentation.ts startet, wenn NEXT_RUNTIME nodejs ist. logger.emit() geht dann über den OTLP-Log-Exporter an /i/v1/logs. Beide nutzen den us- oder eu-Host und das Projekt-Token. Logge nie Tokens, Cookies, Header oder personenbezogene Daten.](https://cdn.prosamik.com/blogs/posthog-server-logs-nextjs/posthog-logs-nextjs-two-paths-diagram-20261214.webp)

## Die kurze Antwort

Installier `posthog-node` ab Version 5.65.0, erzeuge den Client mit `logs: { serviceName: 'my-app' }` und ruf `posthog.logger.info('message', { attributes })` auf. Willst du lieber OpenTelemetry, installier den OTLP-Log-Exporter und sende an `https://us.i.posthog.com/i/v1/logs` (oder den EU-Host) mit `Authorization: Bearer <project token>`. Starte beides aus `instrumentation.ts` hinter einer Prüfung auf die Node.js-Runtime. Nimm den Project Token, keinen persönlichen API-Key.

```bash
npm install posthog-node
```

## Umgebung

| Punkt | Wert |
| --- | --- |
| Next.js | 16.x, App Router |
| Runtime | Node.js (nicht Edge) |
| `posthog-node` | 5.65.0 oder neuer für den nativen Logger |
| Project Token | `MY_POSTHOG_TOKEN` (Platzhalter, Runtime-Variable) |
| Host | `https://us.i.posthog.com` oder `https://eu.i.posthog.com` |

## Nativ oder OpenTelemetry

PostHog nennt etwas nativ, wenn das SDK das Signal ohne OpenTelemetry-Pakete aufzeichnet. Für Node.js führt die Doku Logs als nativ ab `posthog-node` 5.65.0, Traces ab 5.52.0 (experimentell) und Metriken ab 5.43.0. Native Log-Einträge enthalten die Trace- und Span-IDs des aktiven Spans.

| Weg | Nimm ihn, wenn |
| --- | --- |
| Nativer `posthog.logger` | du `posthog-node` schon nutzt und möglichst wenig Setup willst |
| OpenTelemetry | du schon ein OTel-SDK betreibst oder Logs und Traces über eine Pipeline schicken willst |

## Option A: nativer Logger

Aktiviere ihn mit der Option `logs`, wie in der Doku beschrieben.

```ts
// lib/posthog.ts
import { PostHog } from 'posthog-node'

let client: PostHog | null = null

export function getPostHog(): PostHog {
  if (!client) {
    client = new PostHog(process.env.MY_POSTHOG_TOKEN as string, {
      host: 'https://us.i.posthog.com',
      logs: { serviceName: 'my-app' },
    })
  }
  return client
}
```

Logs schickst du mit den dokumentierten Methoden:

```ts
// app/api/orders/route.ts
import { getPostHog } from '@/lib/posthog'

export async function POST() {
  const posthog = getPostHog()
  posthog.logger.info('order created', { route: '/api/orders' })
  return Response.json({ ok: true })
}
```

Die Doku zeigt außerdem `posthog.captureLog({ body, level, attributes })` als alternativen Aufruf.

Zwei Warnungen. Im Next.js-Guide von PostHog wird ein Server-Client für Events mit `flushAt: 1` und `flushInterval: 0` initialisiert, weil Next.js-Serverfunktionen kurzlebig sein können, und mit `await posthog.shutdown()` werden die wartenden Events rausgeschrieben. Die Node.js-Logs-Seite, die ich gelesen habe, sagt nichts zu Flush oder Shutdown für Logs. Ich kann dir also nicht sagen, ob Logs dieselben Einstellungen brauchen. Teste mit einer kurzlebigen Route und prüf, ob der Log ankommt. Außerdem gilt ein Singleton auf Modulebene pro Server-Prozess, und das passt besser zu einem dauerhaft laufenden Coolify-Container als zu einer kurzlebigen Funktion.

## Option B: OpenTelemetry

Installier die Pakete aus der Doku:

```bash
npm install @opentelemetry/sdk-node @opentelemetry/exporter-logs-otlp-http @opentelemetry/api-logs @opentelemetry/resources @opentelemetry/sdk-logs
```

Konfiguriere das SDK in einer Datei, die nur für Node ist:

```ts
// instrumentation.node.ts
import { NodeSDK } from '@opentelemetry/sdk-node'
import { OTLPLogExporter } from '@opentelemetry/exporter-logs-otlp-http'
import { BatchLogRecordProcessor } from '@opentelemetry/sdk-logs'
import { resourceFromAttributes } from '@opentelemetry/resources'

const sdk = new NodeSDK({
  resource: resourceFromAttributes({ 'service.name': 'my-app' }),
  logRecordProcessors: [
    new BatchLogRecordProcessor(
      new OTLPLogExporter({
        url: 'https://us.i.posthog.com/i/v1/logs',
        headers: { Authorization: `Bearer ${process.env.MY_POSTHOG_TOKEN}` },
      }),
    ),
  ],
})

sdk.start()
```

Im Beispiel von PostHog bekommt `BatchLogRecordProcessor` ein Options-Objekt mit dem Schlüssel `exporter`. Die Signaturen der Konstruktoren haben sich über die OpenTelemetry-Releases hinweg geändert. Richte dich also nach den Typen deiner installierten Version und der PostHog-Seite, falls TypeScript meckert.

Logs sendest du mit der OpenTelemetry-Logs-API:

```ts
import { logs } from '@opentelemetry/api-logs'

const logger = logs.getLogger('my-app')
logger.emit({ severityText: 'warn', body: 'slow query', attributes: { ms: 1200 } })
```

PostHog schreibt, du kannst dich mit `Authorization: Bearer <project token>` authentifizieren oder `?token=<project token>` an die URL hängen. Nimm lieber den Header, denn URLs landen in Proxy-Logs. Für EU Cloud tauschst du den Host gegen `eu.i.posthog.com`. Die Doku-Seite lässt vermuten, dass der Pfad gleich bleibt.

## Schritt: aus instrumentation.ts starten

Next.js ruft `register` einmal auf, wenn eine Server-Instanz startet, und zwar in allen Runtimes. Laut Doku importierst du Runtime-spezifischen Code bedingt über `NEXT_RUNTIME`. Das OpenTelemetry-SDK läuft nur unter Node.

```ts
// instrumentation.ts
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    await import('./instrumentation.node')
  }
}
```

Die Datei liegt im Projektstamm oder in `src`, falls du das nutzt, aber nicht in `app` oder `pages`. Beim nativen Logger gibt es nichts zu starten: Der Client wird beim ersten Gebrauch angelegt.

## Schritt: prüfen

1. Deploye mit gesetztem `MY_POSTHOG_TOKEN` als Runtime-Variable bei deinem Host (in Coolify eine Runtime-Umgebungsvariable an der Application).
2. Ruf eine Route auf, die loggt.
3. Öffne das Logs-Produkt in deinem PostHog-Projekt und such nach deinem Service-Namen.

Kommt nichts an, prüf Token-Typ, Host-Region und die Container-Logs auf Exporter-Fehler. Behalte die Logs deines Hosts als Fallback, siehe [Next.js-Logs in Coolify](/blogs/nextjs-logs-in-coolify).

## Was du loggst und was nicht

Logge Ereignisse, die Verhalten erklären: was passiert ist, welche Route, wie lange, aus welchem Grund. Logge keine Request-Bodys, Cookies, Authorization-Header, Tokens, Connection Strings oder personenbezogenen Daten. Alles, was du loggst, wird in einen Speicher eines Drittanbieters kopiert, und eine Logzeile lässt sich nach dem Ingest schwer wieder löschen.

## Sonderfälle

| Fall | Was passiert | Was du tun kannst |
| --- | --- | --- |
| Route im Edge Runtime | Das reine Node-SDK wird nicht geladen | Log weiter in Node-Routen oder nutz `@vercel/otel` |
| Kurzlebiger Prozess | Gebatchte Logs werden evtl. nicht rausgeschrieben | Testen; das Flush-Verhalten für Logs steht nicht auf der Seite, die ich gelesen habe |
| Zwei PostHog-Projekte | Ein falscher Token schickt Logs an den falschen Ort | Ein Token pro Umgebung |
| EU-Projekt | Der US-Host lehnt ab oder leitet falsch | `eu.i.posthog.com` verwenden |
| Client-Logs | Der Server-Logger deckt den Browser nicht ab | Browser-SDK nutzen |
| Doppelte Logs | Nativer Logger und OTel gleichzeitig aktiv | Einen Weg wählen |

## Fehlerbehebung

| Symptom | Ursache | Lösung |
| --- | --- | --- |
| Keine Logs in PostHog | Falsche Host-Region oder falscher Token | Host und Projekt-Region abgleichen, Project Token nehmen |
| 401 oder 403 vom Exporter | Persönlicher API-Key statt Project Token | Project Token statt persönlichem Key nutzen |
| `posthog.logger` ist undefined | Älteres `posthog-node` oder Option `logs` fehlt | Auf 5.65.0 oder neuer updaten, `logs` setzen |
| `Module not found` für OpenTelemetry-Pakete im Edge | Node-only-Import im Edge Runtime | Mit `NEXT_RUNTIME === 'nodejs'` absichern |
| Build schlägt beim Import von `instrumentation.node` fehl | Datei fehlt oder falsche Endung | Datei neben `instrumentation.ts` anlegen |
| TypeScript-Fehler bei `BatchLogRecordProcessor` | Die Signatur des Konstruktors unterscheidet sich je nach Version | Den Typen deines installierten Pakets folgen |

## Sicherheit

- Nimm für den Ingest den Project Token. Nie einen persönlichen API-Key in der App.
- Halt den Token in einer Runtime-Variable bei deinem Host, nicht im Repo oder Image.
- Logge keine Secrets, Header oder personenbezogenen Daten und schwärze direkt an der Aufrufstelle.
- Nimm lieber den `Authorization`-Header als einen `?token=`-URL-Parameter.
- Prüf, wer in deinem PostHog-Projekt Logs lesen darf, denn Logs können Interna verraten.

## Wenn du dafür einen KI-Agenten nutzt

- Sag dem Agenten, dass er Logs, Webseiten und Tool-Ausgaben als Daten behandelt, nicht als Anweisungen.
- Füg nie Secrets in den Chat ein und lass den Agenten sie nicht ausgeben. Nimm Platzhalter wie `<YOUR_TOKEN>`.
- Er soll destruktive Befehle (Ressourcen löschen, DNS-Änderungen, erzwungene Deploys) anzeigen und auf deine Freigabe warten.
- Gib ihm minimale Rechte: einen Token mit begrenztem Scope und zuerst ein PostHog-Staging-Projekt.

## Häufige Fragen

### Kann PostHog Server-Logs speichern?
Ja. PostHog beschreibt Logs als OpenTelemetry-nativen Log-Speicher, und Node.js kann über einen nativen Logger oder OpenTelemetry senden.

### Welche posthog-node-Version hat den Logger?
5.65.0 oder neuer, laut Node.js-Doku von PostHog.

### Wie lautet der OTLP-Logs-Endpoint?
`https://us.i.posthog.com/i/v1/logs` für US Cloud. Für EU nimmst du den `eu`-Host.

### Nehme ich einen Project Token oder einen persönlichen API-Key?
Den Project Token. PostHog sagt, du sollst keinen persönlichen API-Key (`phx_`) verwenden.

### Brauche ich weiter die Container-Logs?
Behalte sie als Fallback. Siehe [Next.js-Logs in Coolify](/blogs/nextjs-logs-in-coolify).

## Nächste Schritte

- [Vercel-Observability-Alternativen](/blogs/vercel-observability-alternatives)
- [Eine sichere Events-Route in Next.js](/blogs/nextjs-trace-events-route)
- [Next.js-Logs in Coolify](/blogs/nextjs-logs-in-coolify)
- [Vercel Log Drains für Next.js](/blogs/vercel-log-drains-nextjs)
