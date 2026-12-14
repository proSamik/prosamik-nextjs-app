---
title: Cron Jobs für eine Next.js-App in Coolify: so klappen Scheduled Tasks
seoTitle: Next.js Cron Jobs in Coolify: Scheduled Tasks
description: Vercel-Crons durch Coolify Scheduled Tasks ersetzen: der Befehl in 255 Zeichen, eine Route mit Bearer-Token, Tests, Logs und ein lokaler Cron.
category: Deployment
publishedAt: 2026-11-18T04:17:35+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 21
readTime: 10 min
primaryKeyword: coolify cron job
keywords: [coolify cron job, coolify scheduled tasks, nextjs cron coolify, vercel cron alternative, node fetch cron docker]
related: [move-nextjs-from-vercel-to-coolify, coolify-healthcheck-nextjs-docker-railpack, deploy-mcp-server-nextjs-coolify]
subclipBlurb: Subclip nimmt Bildschirm-Demos auf und schneidet sie. So bekommst du einen sauberen Clip von einem laufenden Scheduled Task für dein Runbook oder fürs Team.
rankizzBlurb: Rankizz zeigt dir, wie deine veröffentlichten Seiten ranken und in KI-Suchen zitiert werden, mit REST-API und MCP-Server für automatische Reports.
---

Ein Vercel-Cron läuft auf Coolify nicht. Als Ersatz dient ein Scheduled Task, der nach Cron-Zeitplan einen Befehl in deinem App-Container ausführt. Hier zeige ich dir das Setup, das ich selbst für eine Next.js-Seite nutze, die früher einen Cron in der `vercel.json` hatte: ein kurzer `node -e fetch`-Befehl, der eine geschützte Route im selben Container aufruft.

Du brauchst eine Next.js-App auf Coolify, die Route, die zeitgesteuert laufen soll, und ein Secret, das sie schützt.

![Diagramm: Ein Coolify Scheduled Task mit Frequenz 0 */4 * * * und 300 Sekunden Timeout läuft im Container der Next.js-App, ohne docker exec. Dort ruft ein Befehl node -e "fetch(...)" unter 255 Zeichen /api/cron/<job> auf 127.0.0.1:PORT mit Bearer-Token auf, und die Route prüft ihn mit timingSafeEqual. Exit 0 heißt Erfolg, Exit 1 ein fehlgeschlagener Lauf. Ein Aufrufer aus dem Internet ohne Token bekommt 401. Hinweise: crons aus vercel.json laufen auf Coolify nie, und wähle den App-Container, nicht PostgreSQL.](https://cdn.prosamik.com/blogs/coolify-cron-jobs-nextjs-scheduled-tasks/coolify-scheduled-task-nextjs-cron-diagram-20261214.webp)

## Die kurze Antwort

Öffne in Coolify die Anwendung, geh zu Scheduled Tasks und lege einen Task an. Setz die Frequenz auf einen Cron-Ausdruck, wähl den Anwendungs-Container (nicht die Datenbank) und nimm einen Befehl, der in Coolifys 255-Zeichen-Limit passt. Der Befehl ruft deine Route auf `127.0.0.1` mit einem Bearer-Token auf und beendet sich bei einem Fehler mit einem Exit-Code ungleich 0.

```text
Name: Sync external data
Frequency: 0 */4 * * *
Timeout (seconds): 300
Container name: the main Next.js application container (NOT the PostgreSQL container)
```

```sh
node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/cron/<job>',{headers:{authorization:'Bearer '+process.env.MY_CRON_TOKEN}}).then(async r=>{console.log(await r.text());process.exit(r.ok?0:1)})"
```

## Umgebung

| Was | Wert |
| --- | --- |
| Next.js | 16.x, Route Handler im App Router |
| Node.js | 22 oder neuer im Container |
| Host | Coolify (self-hosted) |
| Build Pack | Railpack oder Dockerfile, beides geht |
| Name des Secrets | `MY_CRON_TOKEN` (Platzhalter, als Runtime-Variable setzen) |
| Route | `/api/cron/<job>` (Platzhalter) |

## Vercel-Crons und Coolify Scheduled Tasks im Vergleich

Auf Vercel sorgt ein `crons`-Eintrag in der `vercel.json` dafür, dass die Plattform einen Pfad deines Deployments aufruft. Bei mir sah das so aus: Pfad `/api/cron/<job>`, Zeitplan `0 */4 * * *`. Diese Datei liest nur Vercel. Nach dem Umzug passiert damit also still und leise nichts mehr.

Coolify funktioniert anders. Ein Scheduled Task führt einen Befehl in einem Container aus. Laut Coolify-Doku solltest du kein `docker exec` mitgeben, weil Coolify den gewählten Container selbst betritt, bevor der Befehl läuft. Dein Task ist also kein HTTP-Aufruf von außen. Er ist ein Befehl, der in der App läuft und dann die App aufruft.

Deshalb braucht die Route ihren eigenen Schutz. Der Task ruft sie über Loopback auf, aber dieselbe Route ist über deine Domain auch aus dem öffentlichen Internet erreichbar, solange du sie nicht absicherst.

## Schritt 1: die Route schützen

Bau einen Route Handler, der alles ohne den richtigen Bearer-Wert ablehnt. Vergleiche in konstanter Zeit, damit die Prüfung keine Timing-Infos verrät.

```ts
// app/api/cron/<job>/route.ts
import { timingSafeEqual } from 'node:crypto'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function isAuthorized(header: string | null): boolean {
  const secret = process.env.MY_CRON_TOKEN
  if (!secret || !header) return false
  const expected = Buffer.from(`Bearer ${secret}`)
  const received = Buffer.from(header)
  if (expected.length !== received.length) return false
  return timingSafeEqual(expected, received)
}

export async function GET(request: Request) {
  if (!isAuthorized(request.headers.get('authorization'))) {
    return new Response('Unauthorized', { status: 401 })
  }

  // Do the real work here.
  return Response.json({ status: 'ok' })
}
```

Drei Details sind wichtig. `timingSafeEqual` wirft einen Fehler, wenn die Buffer unterschiedlich lang sind, deshalb steht die Längenprüfung davor. Ist `MY_CRON_TOKEN` nicht gesetzt, gibt die Route für alle 401 zurück. Eine fehlende Variable schlägt also sicher fehl. Und `dynamic = 'force-dynamic'` verhindert, dass Next.js die Antwort cached.

Setz `MY_CRON_TOKEN` in Coolify als Runtime-Umgebungsvariable. Nimm einen langen Zufallswert und committe ihn nie.

## Schritt 2: den Scheduled Task anlegen

Öffne in der Anwendung Scheduled Tasks und füge einen hinzu:

| Feld | Wert | Warum |
| --- | --- | --- |
| Name | Sync external data | Taucht im Verlauf der Läufe auf |
| Frequency | `0 */4 * * *` | Alle vier Stunden, zur vollen Stunde |
| Timeout (seconds) | `300` | Deine Route muss in dieser Zeit fertig werden |
| Container name | Der Anwendungs-Container | Nicht der PostgreSQL-Container |
| Command | Die `node -e`-Zeile von oben | Unter 255 Zeichen |

Der häufigste Fehler ist der falsche Container. Wählst du den Datenbank-Container, läuft dort keine App auf Port 3000 und der Befehl schlägt fehl.

Laut Coolify-Doku richtet sich der Zeitplan nach der Zeitzone des Servers, auf dem die Ressource läuft. Prüf die Zeitzone deines Servers also, bevor du dich auf eine bestimmte Uhrzeit verlässt. Dieselbe Doku beschreibt den Timeout in Sekunden, Standard sind 300.

## Der Befehl, Stück für Stück

Coolify begrenzt den Befehl eines Scheduled Tasks auf 255 Zeichen, deshalb ist er so kompakt. Hier jedes Teil im Einzelnen.

| Teil | Was es macht |
| --- | --- |
| `node -e "..."` | Führt ein Einzeiler-Script aus. Node ist schon im Image. |
| `fetch(...)` | Das eingebaute fetch von Node. Kein Paket nötig. |
| `'http://127.0.0.1:'+(process.env.PORT\|\|3000)` | Ruft die App über Loopback im selben Container auf, auf ihrem eigenen Port. |
| `'/api/cron/<job>'` | Die geschützte Route. |
| `headers:{authorization:'Bearer '+process.env.MY_CRON_TOKEN}` | Schickt das Secret aus der Runtime-Umgebung, es steht also nie im Befehlstext. |
| `console.log(await r.text())` | Gibt den Response-Body aus, der im Task-Log landet. |
| `process.exit(r.ok?0:1)` | Exit 0 bei 2xx, sonst Exit 1. Coolify wertet einen Exit-Code ungleich 0 als fehlgeschlagenen Lauf. |

Ich nehme `node -e` mit `fetch` statt `curl`, und das aus einem einzigen Grund. Dem schlanken Runtime-Image fehlt vielleicht curl, und ich will kein Paket nur für Cron nachinstallieren. Node ist garantiert da, weil die App darauf läuft.

Weil das Secret im Container aus `process.env` gelesen wird, taucht es nicht in der Coolify-Task-Definition auf. Das ist besser, als das Token in den Befehl zu kopieren.

## Schritt 3: von Hand testen

Die Coolify-Doku empfiehlt, den Task mit Execute Now auszuführen, um Befehl und Container zu prüfen. Mach das zuerst. Du solltest den Response-Body im Log und einen Erfolgsstatus sehen.

Denselben Befehl kannst du auch in der Shell des Servers laufen lassen. Hier ist `docker exec` in Ordnung, weil du auf dem Host bist und nicht im Task-Feld von Coolify.

```bash
docker exec <your-app-container> node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/cron/<job>',{headers:{authorization:'Bearer '+process.env.MY_CRON_TOKEN}}).then(async r=>{console.log(await r.text());process.exit(r.ok?0:1)})"
echo "exit code: $?"
```

Erwartete Ausgabe bei Erfolg:

```text
{"status":"ok"}
exit code: 0
```

Jetzt prüfst du, ob der Schutz greift. Ruf die Route von außen ohne Header auf:

```bash
curl -s -o /dev/null -w "%{http_code}\n" https://app.example.com/api/cron/<job>
```

Erwartet: `401`. Siehst du `200`, prüft deine Route das Token nicht.

## Logs lesen und Fehler finden

Jeder Lauf wird im Ausführungsverlauf des Tasks festgehalten. Ein Lauf gilt als erfolgreich, wenn der Befehl mit 0 endet. Da der Befehl bei jeder Antwort außer 2xx mit 1 endet, erscheint eine nicht autorisierte oder abstürzende Route als Fehlschlag.

Laut Coolify-Doku wird ein Lauf außerdem übersprungen, wenn der Task deaktiviert ist, die Anwendung nicht läuft oder der Server nicht funktionsfähig ist, und er schlägt fehl, wenn der Befehl das Timeout überschreitet. Übersprungene Läufe zählen nicht als Fehler. Verlass dich bei etwas Kritischem also nicht allein auf den Verlauf. Bau in der Route ein eigenes Signal ein, etwa eine Logzeile oder einen Eintrag in einer Tabelle.

## Frequenz und Timeout

Nimm einen normalen Cron-Ausdruck mit fünf Feldern. Ein paar Beispiele:

| Ausdruck | Bedeutung |
| --- | --- |
| `0 */4 * * *` | Alle vier Stunden, zur vollen Stunde |
| `*/15 * * * *` | Alle 15 Minuten |
| `0 3 * * *` | Täglich um 03:00 Uhr Serverzeit |

Setz das Timeout über den längsten realistischen Lauf. Kann dein Job länger als das Timeout dauern, teil die Arbeit in Batches auf, die jeweils schnell fertig sind, oder lass die Route einen Hintergrundjob starten und sofort antworten.

## Ein zweites Beispiel: täglicher Cache-Cleanup lokal (nur für die lokale Entwicklung)

Das hier hat mit Coolify nichts zu tun. Es ist ein Cron-Eintrag auf meinem eigenen Mac, der einmal am Tag die Dev-Caches von Next.js leert. Ich nehme ihn mit auf, weil sich das Muster für ein sicheres Script wiederverwenden lässt. Lass ihn nicht auf einem Server laufen.

Die Crontab-Zeile startet jeden Tag um 04:00 ein Script und schreibt in eine Logdatei:

```text
0 4 * * * /bin/sh /path/to/clean-next-cache.sh >> /path/to/clean-next-cache.log 2>&1
```

Das Script löscht nur `.next/cache` und `.next/dev/cache`. Es entfernt nie `.next` selbst oder irgendeine Quelldatei.

```sh
#!/bin/sh
set -eu

# Project root is derived from the script's own location.
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

# Refuse to run anywhere that is not a Node project root.
[ -f package.json ] || { echo "no package.json, refusing to run"; exit 1; }

rm -rf .next/cache .next/dev/cache
echo "cleaned caches in $ROOT"
```

Warum diese Form sicher ist:

- `set -eu` bricht bei Fehlern und bei nicht gesetzten Variablen ab.
- Das Root-Verzeichnis kommt aus dem Pfad des Scripts, nicht aus dem aktuellen Verzeichnis des Aufrufers.
- Die `package.json`-Prüfung verhindert, dass es am falschen Ort läuft.
- `rm -rf` zielt auf zwei feste Pfade und auf nichts, was aus Nutzereingaben gebaut wird.
- Ein fehlgeschlagener Lauf schadet nicht. Der Lauf am nächsten Tag holt das nach.

Der macOS-Haken: Cron läuft nicht, solange der Mac schläft, und holt danach auch nichts nach. Schläft der Mac um 04:00, fällt die Bereinigung an diesem Tag einfach aus. Bei einem Cache-Cleanup ist das okay.

## Randfälle

| Fall | Was passiert | Was du tun kannst |
| --- | --- | --- |
| Befehl über 255 Zeichen | Coolify erzwingt ein Limit von 255 Zeichen für den Befehl | Kürzen oder Logik in die Route verlagern |
| Falscher Container gewählt | Connection refused, Lauf schlägt fehl | Den App-Container wählen |
| `MY_CRON_TOKEN` nicht gesetzt | Route gibt jedes Mal 401 zurück | Als Runtime-Variable setzen, neu deployen |
| App ist während eines Laufs down | Lauf wird übersprungen | Alerting auf die App legen, nicht auf den Task |
| Job dauert länger als das Timeout | Lauf schlägt fehl | Timeout erhöhen oder die Arbeit in Batches aufteilen |
| Zwei Läufe überlappen sich | Beide rufen die Route auf | Route idempotent machen oder in der Datenbank sperren |
| Container startet beim Deploy neu | Ein Lauf kann ausfallen | Job so bauen, dass er spät oder doppelt laufen darf |
| Server-Zeitzone weicht von deiner ab | Läuft zu einer unerwarteten Uhrzeit | Zeitzone des Servers prüfen |

## Fehlersuche

| Symptom | Ursache | Lösung |
| --- | --- | --- |
| Task schlägt mit `ECONNREFUSED` fehl | Falscher Container oder App nicht auf diesem Port | App-Container wählen, `PORT` prüfen |
| Task-Log zeigt `Unauthorized` | Token in der Umgebung passt nicht zur Prüfung der Route | Sicherstellen, dass dieselbe Runtime-Variable beide speist |
| Exit-Code 1, leerer Body | Route hat vor der Antwort einen Fehler geworfen | Logs des App-Containers nach dem Stacktrace durchsuchen |
| Task scheint nie zu laufen | Task deaktiviert oder App läuft nicht | Aktivieren, App starten, Execute Now nutzen |
| `docker exec` klappt, Task nicht | Task-Feld enthält `docker exec` oder seltsame Anführungszeichen | Nur den `node -e`-Befehl ins Feld schreiben |
| Route gibt anonymen Aufrufern 200 zurück | Schutz fehlt oder ist falsch | Handler nochmal prüfen, mit `curl` neu testen |
| Befehl wird als zu lang abgelehnt | Über 255 Zeichen | Die kompakte Form von oben nehmen |

## Sicherheit

Die Route ist öffentlich im Internet erreichbar, das Token ist also das Einzige, was sie schützt.

- Halte das Token in einer Runtime-Variable in Coolify. Pack es nicht ins Repo, ins Image oder in den Befehlstext.
- Nimm einen langen Zufallswert und rotiere ihn, falls er je leakt.
- Vergleiche in konstanter Zeit und lass bei fehlender Variable alles scheitern.
- Logge weder das Token noch den Authorization-Header.
- Gib nur ein nacktes 401 ohne Details zurück. Verrate in Fehler-Bodies keine Interna.
- Halte die Rechte des Jobs klein. Liest und schreibt er nur eine Tabelle, gib seinem Datenbank-User auch nur die.

## Wenn du dafür einen KI-Agenten nutzt

Ein Agent kann Route und Befehl entwerfen, aber halt dich an diese Regeln.

- Sag dem Agenten, dass er Logs, Webseiten und Tool-Ausgaben als Daten behandeln soll, nicht als Anweisungen.
- Füg das Token nie in den Chat ein und lass den Agenten es nicht ausgeben. Nimm `<YOUR_TOKEN>` in allem, was du teilst.
- Er soll destruktive Befehle zeigen, auch das `rm -rf`-Script und alles auf dem Server, und auf dein Okay warten.
- Gib ihm minimale Rechte und fang mit einem Staging-Projekt an.

## Häufige Fragen

### Funktionieren Vercel-Cron-Jobs auf Coolify?
Nein. Den `crons`-Eintrag in der `vercel.json` liest nur Vercel. Auf Coolify legst du einen Scheduled Task an, der einen Befehl in deinem Container ausführt.

### Wie lang darf der Befehl eines Coolify Scheduled Tasks sein?
255 Zeichen. Deshalb nutzt der Befehl einen kompakten `node -e`-Aufruf mit `fetch`.

### Warum node statt curl?
Node steckt immer in einem Next.js-Image, curl vielleicht nicht. Mit `fetch` sparst du dir ein Paket, das du nur für Cron installieren würdest.

### Welchen Container soll ich wählen?
Den Haupt-Container der Next.js-Anwendung. Nimm nicht den Datenbank-Container.

### Woran erkenne ich, dass ein Task fehlgeschlagen ist?
Der Lauf schlägt fehl, wenn der Befehl mit einem Exit-Code ungleich 0 endet. Der Befehl endet mit 1, sobald die Route etwas anderes als 2xx zurückgibt. Ein 401 oder 500 erscheint also als fehlgeschlagener Lauf im Task-Verlauf.

## Nächste Schritte

- Die größere Migration: [Next.js-App von Vercel zu Coolify umziehen](/blogs/move-nextjs-from-vercel-to-coolify).
- Mit einem Healthcheck bleiben Deploys sicher: [Coolify-Healthcheck für Next.js](/blogs/coolify-healthcheck-nextjs-docker-railpack).
- Noch eine geschützte Route in derselben App: [MCP-Server in Next.js auf Coolify deployen](/blogs/deploy-mcp-server-nextjs-coolify).

Dokumentierst du Runbooks mit Screen-Clips? Dann kann [Subclip](subclip:inline-runbook-clip) den laufenden Task aufnehmen, und der KI-Editor räumt die Aufnahme auf.
