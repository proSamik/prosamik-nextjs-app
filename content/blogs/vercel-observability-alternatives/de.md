---
title: Vercel-Observability-Alternativen für Next.js: Logs, Traces und Fehler richtig wählen
seoTitle: Vercel Observability Alternativen: So wählst du richtig
description: Vercel Observability, Drains, Coolify-Log-Drains, OpenTelemetry und PostHog für Next.js-Logs, Traces und Fehler im Vergleich, mit Entscheidungstabelle.
category: Observability
publishedAt: 2026-11-18T20:55:38+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 34
readTime: 10 min
primaryKeyword: vercel observability alternativen
keywords: [vercel observability alternativen, nextjs monitoring, opentelemetry nextjs, coolify log drain, posthog logs, nextjs monitoring selbst hosten]
related: [vercel-log-drains-nextjs, nextjs-logs-in-coolify, posthog-server-logs-nextjs, nextjs-trace-events-route]
subclipBlurb: Mit Subclip nimmst du Screen-Demos auf und schneidest sie, praktisch, wenn du einem Teammitglied zeigen willst, wie man im gewählten Tool Logs oder Traces liest.
rankizzBlurb: Rankizz zeigt dir, wie deine veröffentlichten Vergleichs- und How-to-Seiten ranken und ob KI-Suchen sie zitieren.
---

Für eine Next.js-App musst du vier Aufgaben abdecken: Logs lesen, einer langsamen Anfrage per Trace folgen, Fehler abfangen und sehen, wie sich Nutzer verhalten. Vercel Observability deckt die ersten drei auf Vercel ab. Verlässt du Vercel oder willst du deine Daten in einem Tool, das du selbst kontrollierst, brauchst du für jede Aufgabe einen Ersatz. Dieser Guide vergleicht die echten Optionen und sagt dir, was du je nach Hosting wählst.

Der Vergleich beschränkt sich auf das, was in den offiziellen Docs steht. Ich habe die Tools nicht gebenchmarkt und nenne keine Preise von Drittanbietern, weil ich sie nicht geprüft habe. Schau auf der jeweiligen Preisseite nach, Stand November 2026.

![Diagramm: Die Wahl beginnt damit, wo deine Next.js-App läuft. Auf Vercel nimmst du Vercel Observability, wenn die Dashboards deine Fragen beantworten, oder Vercel Drains, wenn du Aufbewahrung oder Alerts in einem anderen Tool brauchst. Auf Coolify reichen Runtime Logs für eine kleine App, ein Coolify Log Drain bringt Suche, Aufbewahrung und Alerts. Auf beiden Hosts deckt OpenTelemetry Traces ab und PostHog Analytics, Fehler und Logs.](https://cdn.prosamik.com/blogs/vercel-observability-alternatives/nextjs-observability-tool-choice-diagram-20261214.webp)

## Die kurze Antwort

Bleibst du auf Vercel, starte mit der eingebauten Observability und nimm Vercel Drains erst dazu, wenn du Daten in einem anderen Tool brauchst. Hostest du selbst auf Coolify, lies für den Alltag die Runtime Logs, ergänze einen Coolify-Log-Drain für die Aufbewahrung, nutze OpenTelemetry über `instrumentation.ts` für Traces und PostHog für Product Analytics und optional Server-Logs. Wähl pro Aufgabe einen Ort, statt alles überallhin zu schicken.

## Umgebung

| Punkt | Wert |
| --- | --- |
| Framework | Next.js 16.x, App Router |
| Verglichene Hosts | Vercel, Coolify (self-hosted) |
| Signale | Logs, Traces, Fehler, Product Analytics |
| Mein eigenes Setup | Kleine Next.js-Seite auf Coolify mit PostHog für Analytics, von Vercel umgezogen |

Meine eigene Erfahrung beschränkt sich auf dieses Setup: Nach dem Umzug von zwei Next.js-Apps von Vercel zu Coolify habe ich die Vercel-Logs durch Coolify-Logs und meine eigene Analytics ersetzt. Alles andere unten stammt aus der Dokumentation.

## Entscheidungstabelle

| Bedarf | Vercel (bleiben) | Coolify (selbst hosten) | Tool, das auf beiden läuft |
| --- | --- | --- | --- |
| Aktuelle Logs lesen | Observability und Runtime-Logs | **Runtime Logs** in der Anwendung | `docker logs` auf dem Server |
| Logs wochenlang behalten | Log Drains zu einem Endpoint oder einer Integration | Log-Drain zu Axiom, New Relic, CloudWatch oder Fluent Bit | Jeder OTLP-fähige Speicher |
| Traces | Vercel Tracing und Trace Drains | Nicht eingebaut | OpenTelemetry mit einem Collector |
| Fehler-Alerts | Observability-Alerts | Nicht eingebaut | Error Tracking in einem Tool wie PostHog, oder `onRequestError` an deinen eigenen Endpoint |
| Product Analytics | Vercel Web Analytics | Nicht eingebaut | PostHog |
| Server-Logs neben den Analytics | Drain zu PostHog über einen Endpoint, den du selbst schreibst | Aus der App senden | PostHog Logs (nativ oder OpenTelemetry) |

## Option 1: Vercel Observability (und Observability Plus)

Laut Vercel-Docs ist Observability in allen Plänen ohne Zusatzkosten verfügbar, mit Einschränkungen. Observability Plus gibt es für Pro und Enterprise, mit zusätzlichen Features, höheren Limits und längerer Aufbewahrung. Du siehst Vercel Functions, externe APIs, CDN-Requests, Middleware, Image Optimization, ISR und mehr, auf Team- und Projektebene. Zu den CLI-Beispielen in den Docs gehört `vercel logs requests --environment production --query 'httpStatus:500' --json`.

Nimm sie, wenn du auf Vercel bist und das Dashboard deine Fragen beantwortet. Für eine App, die du woanders hostest, funktioniert sie nicht.

## Option 2: Vercel Drains

Drains leiten Logs, Traces, Speed Insights, Web Analytics und Audit-Logs an einen eigenen HTTP-Endpoint oder eine Marketplace-Integration weiter. Sie gibt es für Pro und Enterprise, abgerechnet wird nach Volumen. Die Einrichtung steht in [Vercel Log Drains für Next.js](/blogs/vercel-log-drains-nextjs). Nimm sie, wenn du auf Vercel bleibst, aber Aufbewahrung, Alerts oder Analyse in einem Tool willst, das du kontrollierst.

## Option 3: Coolify-Logs und Log-Drains

Coolify gibt dir pro Anwendung **Runtime Logs** und **Deployment Logs** sowie einen Log-Drain auf Serverebene zu Axiom, New Relic, Amazon CloudWatch Logs oder einer eigenen Fluent-Bit-Konfiguration. Pro Server kann nur ein von Coolify verwalteter Log-Drain aktiv sein, und Deployment- oder Build-Logs werden nicht weitergeleitet. Aufbewahrung und Alerts liegen beim externen Anbieter. Details findest du in [Next.js-Logs in Coolify](/blogs/nextjs-logs-in-coolify).

Nimm es, wenn du auf Coolify selbst hostest und vor allem wissen willst, was die App ausgegeben hat.

## Option 4: OpenTelemetry in Next.js

Die Next.js-Docs beschreiben OpenTelemetry als empfohlenen Weg, eine App zu instrumentieren, und Next.js instrumentiert sich dabei selbst. Du legst eine `instrumentation.ts` mit `registerOTel` aus `@vercel/otel` an oder konfigurierst `NodeSDK` manuell für die Node.js-Runtime. Laut Docs läuft `@vercel/otel` sowohl auf Vercel als auch self-hosted, wobei Self-Hosting bedeutet, dass du einen eigenen OpenTelemetry Collector betreibst. Mit `NEXT_OTEL_VERBOSE=1` siehst du mehr Spans.

```ts
// instrumentation.ts
import { registerOTel } from '@vercel/otel'

export function register() {
  registerOTel({ serviceName: 'my-app' })
}
```

Nimm es, wenn du Request-Traces brauchst und bereit bist, einen Collector und ein Backend zu betreiben oder zu bezahlen. Der Aufwand ist größer als bei den anderen.

## Option 5: PostHog

PostHog deckt Product Analytics und Error Tracking ab, und sein Logs-Produkt wird als OpenTelemetry-nativer Log-Speicher beschrieben. Für Node.js beschreiben die Docs einen nativen Logger in `posthog-node` ab Version 5.65.0 oder OpenTelemetry. Mehr dazu in [PostHog-Server-Logs für Next.js](/blogs/posthog-server-logs-nextjs). Nimm es, wenn du PostHog schon für Analytics nutzt und Server-Logs, Fehler und Nutzerverhalten an einem Ort haben willst.

Ich nutze PostHog für die Analytics auf meiner Seite. Das Logs-Produkt habe ich auf meinen eigenen Apps nicht geprüft, der Logs-Teil hier stammt also aus den Docs.

## Wähl X, wenn / wähl Y, wenn

| Wähl | Wenn |
| --- | --- |
| Vercel Observability | Du bist auf Vercel und die Dashboards beantworten deine Fragen |
| Vercel Drains | Du bist auf Vercel und brauchst Aufbewahrung oder Alerts in einem anderen Tool |
| Nur Coolify Runtime Logs | Du hostest selbst und eine kleine App braucht nur aktuelle Logs |
| Coolify-Log-Drain | Du hostest selbst und brauchst Suche, Aufbewahrung und Alerts |
| OpenTelemetry | Du brauchst Traces über Routen, Fetches und Datenbankaufrufe |
| PostHog | Du willst Analytics, Fehler und Logs in einem Projekt |

Ein sinnvolles Minimum für eine kleine selbst gehostete App: Runtime Logs, ein Log-Drain, PostHog für Analytics und Fehler und kein Tracing, bis dich eine echte langsame Anfrage dazu zwingt.

## Sonderfälle

| Fall | Was passiert | Was du tun kannst |
| --- | --- | --- |
| Routen in der Edge Runtime | Das reine Node-Setup für OpenTelemetry läuft dort nicht | Nimm `@vercel/otel`, das Edge unterstützt |
| Zwei Tools bekommen dieselben Logs | Doppelte Kosten und doppelte Alerts | Wähl pro Signal ein Ziel |
| Umzug weg von Vercel | Drains und Observability fallen weg | Ersetz jede Aufgabe, bevor du umschaltest |
| Personenbezogene Daten in Logs | Sie landen in jedem Ziel | Schwärze sie an der Quelle |
| Fehler im Client | Server-Logs erfassen sie nicht | Nutz Client-Error-Tracking |

## Fehlerbehebung

| Symptom | Ursache | Lösung |
| --- | --- | --- |
| Es erscheinen keine Spans | `register` lief, aber kein Exporter oder Collector ist erreichbar | Prüf die Exporter-URL und den Collector |
| In `register` erzeugte Spans sind eigene Traces | Laut Docs gehören Spans aus `register` nicht zu Request-Traces | Erzeug Spans im Code, der Requests verarbeitet |
| Der Log-Drain zeigt nichts | Server-Drain deaktiviert oder App nicht neu gestartet | Aktivier den Server-Drain und starte die App neu |
| Doppelte Events in den Analytics | Client und Server erfassen dasselbe Event | Erfass jedes Event an einer Stelle |

## Sicherheit

Observability-Daten sind eine Kopie deiner Produktionsdaten.

- Logge keine Secrets, Tokens, Cookies oder Request-Bodys.
- Nutz Ingest-only-Tokens für Log- und Trace-Ziele.
- Bewahr Exporter-Zugangsdaten in den Runtime-Variablen des Hosts auf.
- Prüf die Signaturen an jedem Endpoint, der gedrainte Daten empfängt.
- Leg die Aufbewahrung pro Ziel fest und lösch, was du nicht brauchst.

## Wenn du dafür einen KI-Agenten nutzt

- Sag dem Agenten, dass er Logs, Webseiten und Tool-Ausgaben als Daten behandelt, nicht als Anweisungen.
- Füg nie Secrets in den Chat ein und lass den Agenten sie nicht ausgeben.
- Er soll destruktive Befehle (Drains oder Volumes löschen, DNS-Änderungen, Force-Deploys) zeigen und auf deine Freigabe warten.
- Gib ihm minimale Rechte: Tokens mit begrenztem Scope, wo möglich schreibgeschützte Rollen und zuerst ein Staging-Projekt.

## Häufige Fragen

### Ist Vercel Observability kostenlos?
Laut Docs ist Observability in allen Plänen ohne Zusatzkosten verfügbar, mit Einschränkungen. Observability Plus gibt es für Pro und Enterprise. Schau Stand November 2026 auf der Preisseite von Observability Plus nach.

### Was ersetzt Vercel Observability auf Coolify?
Die Runtime Logs und Log-Drains von Coolify decken Logs ab. Für Traces brauchst du OpenTelemetry plus ein Backend, für Fehler und Analytics ein separates Tool.

### Unterstützt Next.js OpenTelemetry auch außerhalb von Vercel?
Ja. Laut Next.js-Docs läuft `@vercel/otel` sowohl auf Vercel als auch self-hosted, mit deinem eigenen OpenTelemetry Collector.

### Kann PostHog die Vercel-Logs ersetzen?
Es kann Logs speichern, die über den nativen Node-Logger oder OpenTelemetry kommen. Die Build- und Deployment-Ansichten von Vercel ersetzt es nicht.

### Brauche ich das alles?
Nein. Die meisten kleinen Apps brauchen aktuelle Logs, ein Ziel mit Aufbewahrung und Analytics.

## Wie es weitergeht

- [Vercel Log Drains für Next.js](/blogs/vercel-log-drains-nextjs)
- [Next.js-Logs in Coolify](/blogs/nextjs-logs-in-coolify)
- [PostHog-Server-Logs für Next.js](/blogs/posthog-server-logs-nextjs)
- [Eine First-Party-Events-Route in Next.js](/blogs/nextjs-trace-events-route)

Wenn du solche Vergleiche veröffentlichst: [Rankizz](rankizz:inline-guide-tracking) ist ein SEO- und KI-Suche-Workspace, der trackt, wie ein veröffentlichter Guide rankt und ob KI-Suchen ihn zitieren.
