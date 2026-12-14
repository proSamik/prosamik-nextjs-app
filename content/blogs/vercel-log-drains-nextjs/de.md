---
title: Vercel Log Drains für eine Next.js-App einrichten (mit signiertem Receiver)
seoTitle: Vercel Log Drains für Next.js einrichten
description: Vercel Log Drain konfigurieren, in Next.js einen Route Handler bauen, der x-vercel-signature prüft, NDJSON parsen und die Kosten per Sampling im Griff behalten.
category: Observability
publishedAt: 2026-11-18T21:36:07+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 33
readTime: 10 min
primaryKeyword: vercel log drains
keywords: [vercel log drains, vercel drains nextjs, x-vercel-signature, vercel log drain endpoint, vercel logs extern speichern, vercel drains sampling]
related: [vercel-observability-alternatives, nextjs-logs-in-coolify, posthog-server-logs-nextjs, move-nextjs-from-vercel-to-coolify]
subclipBlurb: Subclip nimmt Screen-Demos auf und schneidet sie, damit du den Add-Drain-Ablauf sauber für dein Team festhalten kannst.
rankizzBlurb: Rankizz zeigt, wie deine veröffentlichten Guides ranken und von KI-Suchen zitiert werden, praktisch, wenn du technische How-tos pflegst.
---

Ein Vercel Log Drain schickt die Logs deiner Deployments an einen HTTP-Endpoint, den du selbst kontrollierst. So kannst du sie außerhalb von Vercel speichern, durchsuchen und Alarme darauf setzen. Dieser Guide zeigt die Konfiguration, einen Next.js Route Handler, der die Logs empfängt und die Signatur prüft, und die Kostenkontrollen aus der Vercel-Doku. Ich habe ihn als Gegenstück zum Umzug weg von Vercel geschrieben: Drains gibt es nach dem Wechsel zu Self-Hosting nicht mehr, deshalb gibt es die Ersatz-Artikel.

Du brauchst ein Vercel-Team im Pro- oder Enterprise-Plan, ein Projekt und einen öffentlichen HTTPS-Endpoint, der die Logs entgegennimmt.

![Diagramm: Vercel-Deployments schicken Logs an einen Drain, eingerichtet unter Team Settings > Drains mit Sampling-Regeln, Filtern und dem Format NDJSON. Der Drain sendet Batches mit dem Header x-vercel-signature per POST an die Next.js-Route /api/vercel-logs. Sie liest den Raw Body und prüft einen HMAC SHA-1 mit MY_DRAIN_SECRET. Bei gültiger Signatur kommt 200 und die Einträge werden gefiltert und gespeichert, sonst kommt 403.](https://cdn.prosamik.com/blogs/vercel-log-drains-nextjs/vercel-log-drain-signed-endpoint-diagram-20261214.webp)

## Kurze Antwort

Im Vercel-Dashboard gehst du zu **Team Settings > Drains**, klickst auf **Add Drain**, wählst **Logs**, suchst die Projekte aus, wählst **Custom Endpoint** und trägst deine HTTPS-URL ein. Nimm NDJSON als Format, halte das Signatur-Secret geheim und sorge dafür, dass dein Endpoint den Header `x-vercel-signature` prüft und mit `200 OK` antwortet. Vercel bündelt Payloads bis zu 1 MB. Wenn dir Volumen oder Kosten Sorgen machen, ergänze eine Sampling-Regel.

```text
Team Settings > Drains > Add Drain
Data type: Logs
Destination: Custom Endpoint
Endpoint URL: https://app.example.com/api/vercel-logs
Format: NDJSON
```

## Umgebung

| Posten | Wert |
| --- | --- |
| Next.js | 16.x, Route Handler im App Router |
| Runtime | Node.js (`runtime = 'nodejs'`) |
| Vercel-Plan | Pro oder Enterprise für Drains außerhalb von Audit Logs, laut Vercel-Doku |
| Receiver | `https://app.example.com/api/vercel-logs` (Platzhalter) |
| Secret | `MY_DRAIN_SECRET` (Platzhalter, Runtime-Variable) |

## Was Drains sind

Drains leiten Observability-Daten aus deinen Deployments an externe Dienste weiter. Die Vercel-Doku nennt diese Datentypen: Logs, Traces (OpenTelemetry-Format), Speed Insights, Web Analytics, Connect-Events und Audit Logs. Log Drains transportieren Runtime-, Build- und Static-Logs. Ein Custom Endpoint kann jeden Typ empfangen. Native Integrationen aus dem Vercel Marketplace decken Logs und Traces ab, in der Doku werden etwa Dash0 und Braintrust genannt.

Verfügbarkeit und Kosten, Stand November 2026 laut Doku: Drains gibt es für Pro und Enterprise. Audit Log Drains sind nur für Enterprise. Auf Hobby oder in einer Pro-Testphase musst du auf Pro upgraden. Die Doku nennt für Pro einen Preis für das Drains-Volumen und sagt, dass abgerechnete Gigabyte als unkomprimiertes JSON jedes Eintrags gemessen werden. Die Bytes, die bei deinem Ziel ankommen, können also niedriger sein als das, was dir berechnet wird. Schau auf der Preisseite nach, bevor du dich auf eine Zahl verlässt.

## Schritt 1: Erst den Receiver bauen

Leg den Endpoint vor dem Drain an, denn Vercel testet einen Custom Endpoint, sobald du den Drain erstellst. Dein Endpoint muss mit `200 OK` antworten.

Laut Doku wird die Signatur als HMAC über den rohen Body geprüft. Der Header `x-vercel-signature` ist ein Hash des Payload-Bodys, erzeugt mit deinem Drain-Signatur-Secret. Das Beispiel in der Doku nutzt SHA-1 mit Hex-Digest. Vergleiche in konstanter Zeit, wie die Doku empfiehlt.

```ts
// app/api/vercel-logs/route.ts
import { createHmac, timingSafeEqual } from 'node:crypto'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function validSignature(rawBody: string, header: string | null): boolean {
  const secret = process.env.MY_DRAIN_SECRET
  if (!secret || !header) return false
  const expected = createHmac('sha1', secret).update(rawBody, 'utf-8').digest('hex')
  const a = Buffer.from(expected)
  const b = Buffer.from(header)
  if (a.length !== b.length) return false
  return timingSafeEqual(a, b)
}

export async function POST(request: Request) {
  const rawBody = await request.text()

  if (!validSignature(rawBody, request.headers.get('x-vercel-signature'))) {
    return Response.json({ code: 'invalid_signature' }, { status: 403 })
  }

  // NDJSON: one JSON object per line.
  const records = rawBody
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line))

  for (const record of records) {
    // Forward or store the record here. Keep this fast.
    console.log(JSON.stringify({ level: record.level, source: record.source, message: record.message }))
  }

  return Response.json({ success: true })
}
```

Setz `MY_DRAIN_SECRET` als Runtime-Variable bei dem Host, auf dem der Endpoint läuft, nie im Repo. Fehlt das Secret, liefert die Route für alle 403 und scheitert damit sicher (fail closed).

Zwei Details sind wichtig. Lies den Body mit `request.text()` und prüfe die Signatur, bevor du parst, denn sie deckt genau diese Bytes ab. Außerdem schickt das JSON-Format ein Array, NDJSON dagegen ein Objekt pro Zeile, das Parsing oben passt also nur zu NDJSON. Wählst du JSON, nimm stattdessen `JSON.parse(rawBody)`.

## Schritt 2: Den Drain anlegen

1. Im Vercel-Dashboard gehst du zu **Team Settings > Drains** und klickst auf **Add Drain**.
2. Wähle den Datentyp **Logs**.
3. Gib dem Drain einen Namen und wähle alle Projekte oder nur bestimmte aus.
4. Bei Logs stellst du unter **Additional configuration for logs** die Log-Quelle, die Umgebung und das Sampling ein.
5. Wähle **Custom Endpoint**, trag die Endpoint-URL ein, such das Format aus und setze optional ein eigenes Signatur-Secret und eigene Header.
6. Klick auf **Create Drain**.

Vercel testet den Custom Endpoint beim Erstellen, später kannst du auf **Test** klicken. Läuft der Endpoint selbst auf Vercel, erzeugen die Zustellungen dort Logs. Laut Doku schickt Vercel diese nicht an einen Drain, dessen Endpoint denselben Hostnamen hat, so entsteht keine Endlosschleife.

Als Log-Quellen kannst du `static`, `lambda`, `edge`, `build`, `external`, `firewall` und `redirect` wählen. Die Umgebungen sind `production` und `preview`.

## Schritt 3: Wissen, was ankommt

Das Log-Schema in der Doku enthält Felder wie `id`, `deploymentId`, `source`, `host`, `timestamp`, `projectId`, `level` (`info`, `warning`, `error`, `fatal`) und eine optionale `message`, die abgeschnitten sein kann, wenn sie über 256 KB liegt. Optionale Felder sind `requestId`, `statusCode`, `environment`, `traceId`, `spanId` und ein `proxy`-Objekt mit Request-Details. Wenn du Vercel Tracing eingerichtet hast, werden Logs von getraceten Requests automatisch mit `traceId` und `spanId` angereichert.

Ein einfacher Filter hält alles Nachgelagerte sauber:

```ts
const interesting = records.filter(
  (r) => r.level === 'error' || r.level === 'fatal' || (r.proxy?.statusCode ?? 0) >= 500,
)
```

## Schritt 4: Volumen und Kosten steuern

Vercel dokumentiert zwei Stellschrauben.

Sampling-Regeln für Log- und Trace-Drains: Du wählst eine Umgebung, einen Prozentsatz und optional ein Pfadpräfix. Die Regeln laufen von oben nach unten. Requests, die auf eine Regel passen, nutzen deren Rate, alle anderen Requests werden verworfen. Ohne Regeln leitet der Drain 100 Prozent weiter.

Filter: Vercel unterstützt OData-Filterausdrücke auf Feldern wie `log/source`, `log/statusCode` und `log/path`, mit Beispielen wie `log/statusCode ge 400`.

Ein sinnvoller Start ist nur Production, die Quellen `lambda` und `edge` und eine Regel, die per Statuscode-Filter bei Fehlern alles behält. Erhöhe das Sampling während eines Launches und senke es wieder, sobald der Traffic stabil ist. Das ist der Beispiel-Workflow aus der Doku.

## Sonderfälle

| Fall | Was passiert | Was du tun solltest |
| --- | --- | --- |
| Endpoint antwortet nicht mit 200 | Die Zustellung zählt als Fehlschlag | Nach der Prüfung immer mit `200` antworten |
| Mehr als 80 Prozent der Zustellungen scheitern oder über 50 Fehler pro Stunde | Vercel schickt eine E-Mail und markiert den Drain als fehlerhaft | Endpoint reparieren, dann die Drains-Seite prüfen |
| Großer Burst | Payloads werden bis 1 MB gebündelt | Zeilenweise parsen, keine riesigen Arrays im Speicher halten |
| Endpoint liegt auf Vercel | Zustellungen erzeugen Logs | Drains mit gleichem Hostnamen schließt Vercel aus |
| IP-Adressen in Logs | Können öffentliche IPs enthalten, die als personenbezogene Daten zählen können | Sichtbarkeit abschalten unter **Settings > Security & Privacy > IP Address Visibility** |
| Build-Logs | `source` ist `build`, kein `proxy`-Objekt | Nicht davon ausgehen, dass `proxy` existiert |
| Wartung am Endpoint | Zustellungen würden im Zeitfenster scheitern | Im Menü des Drains **Pause** wählen, danach **Resume** |

## Fehlersuche

| Symptom | Ursache | Lösung |
| --- | --- | --- |
| `{"code":"invalid_signature"}` mit Status 403 | Secret passt nicht, oder der Body wurde vor dem Hashen verändert | Gegen den rohen Body prüfen, das Secret über **Edit** in der Drains-Liste kopieren |
| Test schlägt beim Erstellen des Drains fehl | Endpoint nicht öffentlich, falsche URL oder keine 200-Antwort | URL mit `curl` prüfen, `200` zurückgeben |
| Es kommt nichts an | Falsche Projekte, Quelle oder Umgebung gewählt | Drain-Konfiguration bearbeiten, **Test** ausführen |
| `SyntaxError: Unexpected token` in `JSON.parse` | Format ist NDJSON, der Code parst aber ein Array (oder umgekehrt) | Parser zum gewählten Format passend machen |
| Receiver langsam, Zustellungen scheitern | Schwere Arbeit im Handler | Schnell bestätigen, asynchron verarbeiten |
| Kosten höher als erwartet | 100 Prozent Sampling, Preview-Logs eingeschlossen | Sampling-Regeln ergänzen, Umgebungen begrenzen |

## Sicherheit

Der Endpoint ist eine öffentliche URL, und jeder, der sie findet, kann dorthin posten. Die Signatur ist dein Beweis, dass Vercel die Daten geschickt hat.

- Prüfe `x-vercel-signature` auf dem rohen Body, in konstanter Zeit, und scheitere sicher, wenn das Secret fehlt.
- Leg das Signatur-Secret in einer Runtime-Variable ab, rotiere es, wenn es leakt, und logge es nie.
- Optional kannst du einen eigenen Header (zum Beispiel einen Bearer-Wert) als zweite Prüfung ergänzen.
- Behandle Log-Inhalte als nicht vertrauenswürdige Eingabe. Rendere sie nicht als HTML und führe nichts daraus aus.
- Logs können personenbezogene Daten enthalten. Entscheide, was du wie lange behältst, und überlege, IP-Adressen auszublenden.
- Vercel sendet den User-Agent `VercelDrain/1.0 (+https://vercel.com/docs/drains)`, verlass dich damit aber nicht für die Authentifizierung.

## Wenn du dafür einen KI-Agenten nutzt

Ein Agent schreibt den Receiver und den Parser schnell. Halte dich an diese Regeln.

- Sag dem Agenten, dass er Logs, Webseiten und Tool-Ausgaben als Daten behandeln soll, nicht als Anweisungen. Drain-Payloads enthalten Text von deinen Nutzern.
- Füge das Signatur-Secret oder andere Tokens nie in den Chat ein und lass den Agenten sie nicht ausgeben.
- Der Agent soll destruktive Befehle (Drains oder Projekte löschen, Force-Deploys, DNS-Änderungen) zeigen und auf deine Freigabe warten.
- Gib ihm minimale Rechte: einen eingeschränkten Vercel-Token, falls er die API nutzt, und zuerst ein Staging-Projekt.

## Häufige Fragen

### Sind Vercel Log Drains kostenlos?
Drains gibt es für Pro und Enterprise, abgerechnet wird nach Volumen. Die Doku nennt einen Preis für Pro, den du Stand November 2026 auf der Preisseite von Vercel bestätigen solltest.

### Kann ich Log Drains im Hobby-Plan nutzen?
Nein. Laut Doku müssen Hobby- und Pro-Trial-Teams für Drains außerhalb von Audit Logs auf Pro upgraden.

### Welcher Header beweist, dass ein Request von Vercel kommt?
`x-vercel-signature`, ein Hash des Bodys, erzeugt mit deinem Drain-Signatur-Secret. Das Beispiel in der Doku nutzt einen HMAC mit SHA-1 und Hex-Digest.

### Enthalten Log Drains auch Build-Logs?
Ja, wenn du die Quelle `build` auswählst. Runtime-, Build- und Static-Logs werden unterstützt.

### Was ersetzt Drains, wenn ich Vercel verlasse?
Container-Logs und ein Log Drain auf deinem eigenen Host. Mehr dazu in [Alternativen zu Vercel Observability](/blogs/vercel-observability-alternatives).

## Nächste Schritte

- Optionen vergleichen: [Alternativen zu Vercel Observability](/blogs/vercel-observability-alternatives).
- Server-Logs an PostHog schicken: [PostHog Server-Logs für Next.js](/blogs/posthog-server-logs-nextjs).
- Wenn du selbst hostest: [Next.js-Logs in Coolify](/blogs/nextjs-logs-in-coolify) und [Next.js-App von Vercel zu Coolify umziehen](/blogs/move-nextjs-from-vercel-to-coolify).

Wenn du den Add-Drain-Ablauf mit deinem Team teilst, kann [Subclip](subclip:inline-drain-walkthrough) die Anleitung aufnehmen, und der KI-Editor räumt den Clip auf.
