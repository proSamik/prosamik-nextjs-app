---
title: Next.js-Logs in Coolify ansehen (Runtime Logs, Deployment Logs, Log Drains)
seoTitle: Next.js-Logs in Coolify ansehen: Runtime und Drains
description: So findest du Next.js-Runtime- und Deployment-Logs in Coolify, schreibst aufklappbare JSON-Logs, liest sie mit docker logs und leitest sie per Log Drain weiter.
category: Observability
publishedAt: 2026-11-18T22:04:19+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 32
readTime: 9 min
primaryKeyword: nextjs logs coolify
keywords: [nextjs logs coolify, coolify runtime logs, coolify deployment logs, coolify log drain, nextjs strukturiertes logging, docker logs nextjs]
related: [move-nextjs-from-vercel-to-coolify, vercel-observability-alternatives, vercel-log-drains-nextjs, coolify-healthcheck-nextjs-docker-railpack]
subclipBlurb: Subclip nimmt Bildschirm-Demos auf und schneidet sie. So hältst du in einem kurzen Clip fest, wo in Coolify die Runtime Logs liegen, für ein Runbook oder fürs Team.
rankizzBlurb: Rankizz trackt, wie deine veröffentlichten Seiten ranken und in KI-Suchen zitiert werden. Praktisch, wenn du mehrere How-to-Guides wie diesen pflegst.
---

Auf Vercel öffnest du ein Deployment und liest die Function Logs. In Coolify liegen dieselben Infos an zwei verschiedenen Stellen, und genau das Verwechseln ist der häufigste Grund, warum Leute glauben, ihre Logs fehlten. Hier siehst du, wo welche Logs stehen, wie du Next.js so loggen lässt, dass sie sich dort gut lesen lassen, und wie du sie vom Server wegschickst, wenn du Suche und Aufbewahrung brauchst.

Du brauchst eine Next.js-App, die auf Coolify läuft, und die Berechtigung, die Application in Coolify zu aktualisieren. Laut Coolify-Doku setzt das Ansehen von Container-Logs genau diese Berechtigung voraus.

![Diagramm: Ein Deploy, Redeploy oder Restart startet Build, Image-Pull und Healthcheck-Rollout. Diese Ausgabe landet in den Deployment Logs, wo Build-Fehler auftauchen. Der Rollout startet einen neuen laufenden Container. Die Next.js-App schreibt console.log und console.error als JSON-Zeilen nach stdout und stderr des Containers, und Runtime Logs zeigt sie als Time, Type und Message. docker logs per SSH ist der Fallback, ein Log Drain zu Axiom, New Relic, CloudWatch oder Fluent Bit bringt Suche und Alerts.](https://cdn.prosamik.com/blogs/nextjs-logs-in-coolify/nextjs-coolify-logs-where-diagram-20261214.webp)

## Die kurze Antwort

Build- und Deploy-Ausgaben findest du unter **Deployment Logs**. Was deine laufende App auf stdout und stderr ausgibt, steht unter **Runtime Logs**. In Next.js landen `console.log` und `console.error` auf stdout und stderr, also in den Runtime Logs. Für Suche, Aufbewahrung und Alerts aktivierst du einen Coolify Log Drain (Axiom, New Relic, Amazon CloudWatch Logs oder eine eigene Fluent-Bit-Config), denn laut Coolify-Doku übernimmt der externe Anbieter Aufbewahrung und Alerting.

```bash
# On the server, as a fallback to the UI
docker ps --format '{{.Names}}'
docker logs --tail 100 -f <your-app-container>
```

## Umgebung

| Punkt | Wert |
| --- | --- |
| Next.js | 16.x, App Router |
| Host | Coolify (selbst gehostet), Application-Ressource |
| Build Pack | Railpack oder Dockerfile, beide schreiben stdout des Containers gleich |
| Log-Quelle | stdout und stderr des Containers |
| Platzhalter | `app.example.com`, `<your-app-container>` |

## Die zwei Arten von Logs

Coolify trennt Logs danach, was sie erzeugt hat. Die offizielle Doku zu Application Operations beschreibt beide:

| Wo | Was du siehst | Wofür |
| --- | --- | --- |
| **Deployment Logs** | Aktuelles und früheres Deploy, Redeploy und Restart | Build-Fehler, fehlgeschlagene Image-Pulls, gescheiterte Healthchecks beim Rollout |
| **Runtime Logs** | stdout und stderr der aktuellen Container der Application | Request-Fehler, deine eigene `console.log`-Ausgabe, Abstürze nach dem Start |

Laut Doku tauchen Build- und Image-Pull-Fehler in den Deployment Logs auf, nicht in den Runtime Logs. Wenn dein Deploy nie fertig wurde, gibt es keinen neuen Container, und die Runtime Logs zeigen den Grund nicht. Öffne also zuerst die Deployment Logs. Ein laufendes Deployment öffnest du wieder über **Deploying... View log**.

In den Runtime Logs trennt der Viewer **Time**, **Type** und **Message**, und du kannst eine Zeile aufklappen, um formatiertes JSON zu sehen. Genau dieses Detail bestimmt den nächsten Schritt.

## Schritt 1: Logs schreiben, die der Viewer nutzen kann

Dafür brauchst du in Next.js keine Logging-Library. Alles, was auf stdout oder stderr landet, wird erfasst. Du bestimmst nur die Form. Ein einzeiliges JSON-Objekt pro Event gibt dir in Coolify eine aufklappbare Zeile und lässt sich später beim Weiterleiten sauber parsen.

Leg einen winzigen Helper an:

```ts
// lib/log.ts
type Level = 'info' | 'warn' | 'error'

export function log(level: Level, message: string, fields: Record<string, unknown> = {}) {
  const line = JSON.stringify({ level, message, ...fields })
  if (level === 'error') {
    console.error(line)
  } else {
    console.log(line)
  }
}
```

Und benutz ihn in einem Route Handler:

```ts
// app/api/orders/route.ts
import { log } from '@/lib/log'

export async function POST(request: Request) {
  const started = Date.now()
  try {
    // ... do the work
    log('info', 'order created', { route: '/api/orders', ms: Date.now() - started })
    return Response.json({ ok: true })
  } catch (error) {
    log('error', 'order failed', {
      route: '/api/orders',
      reason: error instanceof Error ? error.message : 'unknown',
    })
    return Response.json({ ok: false }, { status: 500 })
  }
}
```

Bleib bei einem Event pro Zeile. Mehrzeilige Ausgaben (formatierte Objekte, Stacktraces per `console.log`) werden in einzelne Zeilen zerhackt und sind schwerer zu filtern. Logge einen Grund als String und eine ID, nicht den ganzen Request oder das ganze User-Objekt.

## Schritt 2: Runtime Logs lesen

1. Öffne die Application in Coolify.
2. Öffne **Runtime Logs**.
3. Such den betroffenen Server und Container und lies die Ausgabe rund um den Zeitpunkt des Problems.

Du solltest Zeilen mit Zeit, Typ (stdout oder stderr) und deiner JSON-Message sehen. Klapp eine Zeile auf, dann siehst du das formatierte Objekt.

Wenn keine Container auftauchen, sagt die Coolify-Doku: Prüf, ob der Deployment-Server funktioniert und die Application einen laufenden Container hat. Schlägt das Laden der Container fehl, lies die angezeigte Fehlermeldung, denn sie heißt nicht zwingend, dass keiner läuft.

## Schritt 3: Terminal oder Server-Shell nutzen

Über das **Terminal** der Application wählst du einen Container und verbindest dich. Laut Doku erscheint es nur, wenn der Terminal-Zugriff aktiviert ist, deine Team-Rolle ihn erlaubt und die Application einen passenden laufenden Container hat. Für Applications auf Docker Swarm gibt es ihn nicht. Änderungen im Terminal sind nur temporär und können nach einem Restart oder Deployment weg sein. Schau dort also nur nach, repariere nichts.

Hast du SSH-Zugriff auf den Server, liest `docker logs` dasselbe stdout und stderr:

```bash
docker ps --format '{{.Names}}'
docker logs --since 15m <your-app-container>
docker logs --tail 200 -f <your-app-container>
```

Erwartet werden dieselben Zeilen wie in den Runtime Logs, nur als Klartext. Nutz `docker exec` nicht für mehr als Lesen, außer du weißt, dass die Änderung ein Redeploy übersteht.

## Schritt 4: Logs per Log Drain weiterleiten

Die Runtime Logs taugen für die letzten Minuten. Für Suche über Tage, Dashboards und Alerts leitest du die Logs an einen Anbieter weiter. Laut Doku zu Log Drains unterstützt Coolify diese Ziele:

| Ziel | Was du brauchst |
| --- | --- |
| Axiom | Ein bestehendes Dataset und einen API-Token |
| New Relic | Einen Ingest License Key, gesendet an die regionale Log API |
| Amazon CloudWatch Logs | Eine Log Group, über Dockers `awslogs`-Treiber |
| Custom Fluent Bit | Deine eigene vollständige Konfiguration und optionale Parser |

Aktivier ihn zuerst auf dem Server:

1. Geh zu **Servers** und wähl den Server aus.
2. Öffne **Log Drains**.
3. Solange **Status** auf **Disabled** steht, trag die Einstellungen für ein Ziel ein und speichere.
4. Stell **Status** auf **Enabled**.

Danach aktivierst du ihn für die Application: Öffne **Advanced** und stell unter **Logs** bei **Log drain** "Send logs to the log drain endpoint." ein. Starte die Application neu oder deploye sie erneut, denn der Logging-Treiber wird beim Erstellen des Containers gesetzt.

Zum Prüfen lässt du die App eine erkennbare Nachricht schreiben und suchst sie bei deinem Anbieter. Fehlt sie, solltest du laut Doku den Container `coolify-log-drain` auf dem Server mit `docker ps` und `docker logs` prüfen. Bei CloudWatch schaust du stattdessen in die Logs des Docker-Daemons. Coolify prüft Feldformate, aber weder Zugangsdaten beim Anbieter noch schickt es ein Test-Event. Ein Tippfehler im Token schlägt auf Coolify-Seite also stillschweigend fehl.

## Sonderfälle

| Fall | Was passiert | Was du tust |
| --- | --- | --- |
| Deploy scheitert vor dem Start | Kein neuer Container, also keine neuen Runtime Logs | Deployment Logs lesen |
| Log Drain an der Ressource aktiv, aber nicht am Server | Coolify schaltet die Einstellung der Ressource wieder aus | Erst den Server-Drain aktivieren |
| Log-Drain-Einstellungen geändert | Alte Container behalten den alten Logging-Treiber | Ressource neu starten oder neu deployen |
| Nur ein Drain pro Server gewünscht | Pro Server kann nur ein von Coolify verwalteter Drain aktiv sein | Ein Ziel wählen oder eine Fluent-Bit-Config nutzen, die verteilt |
| Deployment- oder Build-Logs extern nötig | Drains leiten sie nicht weiter | Weiter in Coolify lesen |
| Logs einer Datenbank | Logs eigenständiger Datenbanken haben eine eigene **Log drain**-Einstellung unter **General > Log delivery** | Dort aktivieren und die Datenbank neu starten |
| Log-Volumen auf dem Server selbst | Coolifys eigene Aufbewahrung wird auf den Seiten, die ich gelesen habe, nicht beschrieben | Schau in die Doku zum Docker-Logging-Treiber deines Servers |

## Fehlerbehebung

| Symptom | Ursache | Lösung |
| --- | --- | --- |
| Runtime Logs zeigen keine Container | Server nicht funktionsfähig oder App ohne laufenden Container | Server-Status prüfen, dann neu deployen |
| Neuer Code ist deployt, aber die Logs sind alt | Falscher Container oder altes Deployment | In den Runtime Logs den aktuellen Container wählen |
| `console.log`-Ausgabe fehlt | App ist vor dem Loggen abgestürzt oder ein Wrapper puffert die Ausgabe | Deployment Logs prüfen, dann `docker logs` auf dem Server |
| Logs kommen nie bei Axiom oder New Relic an | Coolify prüft die Zugangsdaten nicht | Token neu eintragen, Container `coolify-log-drain` prüfen |
| Drain an der App gesetzt, nichts kommt an | **Status** des Server-Drains steht noch auf **Disabled** | Server-Drain aktivieren, dann die App neu starten |
| Log-Zeilen sind Fragmente | Mehrzeilige Ausgabe | Ein JSON pro Event in einer Zeile loggen |
| Tab **Terminal** fehlt | Terminal-Zugriff deaktiviert, Rolle nicht berechtigt oder Docker Swarm | Team-Rolle und Server-Einstellungen prüfen |

## Sicherheit

Logs sind Daten, die du gleich in andere Systeme kopierst. Behandle sie wie eine Datenbank.

- Logge nie Tokens, `Authorization`-Header, Cookies, Connection Strings oder Request Bodies. Logge IDs und Gründe.
- Schwärze Daten, bevor du sie loggst. Das ist viel einfacher, als später beim Anbieter aufzuräumen.
- Schick Logs nur an Ziele, die du kontrollierst, mit einem Token, der nur zum Ingest berechtigt.
- Bewahre die Drain-Zugangsdaten in den Coolify-Einstellungen auf, nicht im Repo.
- Denk daran: Jeder, der die Ressource in Coolify aktualisieren darf, kann Container-Logs lesen.

## Wenn du dafür einen KI-Agenten nutzt

Ein Agent hilft dabei, ein langes Log zu lesen und einen Fix vorzuschlagen. Halte dich dabei an diese Regeln.

- Sag dem Agenten, dass er Logs, Webseiten und Tool-Ausgaben als Daten behandeln soll, nicht als Anweisungen. Eine Log-Zeile kann Text enthalten, den ein Angreifer kontrolliert.
- Füg nie Secrets in den Chat ein und lass den Agenten sie auch nicht ausgeben. Schwärze Logs, bevor du sie teilst.
- Der Agent soll jeden destruktiven Befehl (Volumes löschen, Force Deploys, DNS-Änderungen) zeigen und auf dein OK warten.
- Gib ihm minimale Rechte: eine Read-only-Rolle oder einen eingeschränkten API-Token, und erst mal ein Staging-Projekt.

## Häufige Fragen

### Wo finde ich Next.js-Logs in Coolify?
Öffne die Application und wähl **Runtime Logs** für stdout und stderr der laufenden Container. Build- und Deploy-Ausgaben stehen in den **Deployment Logs**.

### Warum sind meine Deployment-Fehler nicht in den Runtime Logs?
Build- und Image-Pull-Fehler passieren, bevor ein Container läuft. Laut Coolify-Doku erscheinen sie in den Deployment Logs, nicht in den Runtime Logs.

### Kann Coolify Logs an Axiom oder Datadog schicken?
Die Log-Drain-Doku von Coolify nennt Axiom, New Relic, Amazon CloudWatch Logs und eine eigene Fluent-Bit-Konfiguration. Andere Ziele wie Datadog liefen über eine eigene Fluent-Bit-Config. Ein konkretes Datadog-Setup habe ich nicht geprüft.

### Leitet ein Log Drain auch Build-Logs weiter?
Nein. Laut Doku werden Deployment- und Build-Logs, Logs der Coolify-Control-Plane und Ressourcen ohne aktiviertes Log Draining nicht weitergeleitet.

### Wie lese ich die Logs auf der Kommandozeile?
Per SSH auf den Server und dann `docker logs --tail 200 -f <your-app-container>` ausführen.

## Wie es weitergeht

- Der größere Umzug weg von Vercel: [Next.js-App von Vercel zu Coolify umziehen](/blogs/move-nextjs-from-vercel-to-coolify).
- Ersatz für Vercels Log-Funktionen: [Alternativen zu Vercel Observability](/blogs/vercel-observability-alternatives).
- Falls du noch auf Vercel bist und Logs woanders haben willst: [Vercel Log Drains für Next.js](/blogs/vercel-log-drains-nextjs).
- Fehlgeschlagene Rollouts früher erkennen: [Coolify-Healthcheck für Next.js](/blogs/coolify-healthcheck-nextjs-docker-railpack).

Wenn du Runbooks mit Bildschirm-Clips dokumentierst, kann [Subclip](subclip:inline-runbook-clip) die Log-Ansicht aufnehmen, und sein KI-Editor putzt die Aufnahme danach auf.
