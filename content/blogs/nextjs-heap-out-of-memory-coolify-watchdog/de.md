---
title: "So behebst du JavaScript Heap Out of Memory bei Next.js auf Coolify (und hältst die Seite online)"
seoTitle: So behebst du Next.js Heap Out of Memory auf Coolify
description: Ein Memory Leak ließ meine Next.js-App auf Coolify 503er ausliefern, ohne Neustart. So habe ich den Crash gelesen und den Watchdog-Cron gebaut.
category: Deployment
publishedAt: 2026-12-04T08:50:00+05:30
updatedAt: 2026-12-04T17:34:00+05:30
order: 148
readTime: 12 min
primaryKeyword: nextjs javascript heap out of memory
keywords: [nextjs javascript heap out of memory, ineffective mark-compacts near heap limit, node memory leak docker, coolify container unhealthy neustart, docker unhealthy container neustarten, heapsnapshot-near-heap-limit, max-old-space-size nextjs, coolify 503 site not available]
related: [nextjs-dynamic-routes-503-scraper-coolify, coolify-healthcheck-nextjs-docker-railpack, nextjs-logs-in-coolify, new-relic-vs-sentry-nextjs-coolify]
subclipBlurb: Subclip ist ein Desktop-Videoeditor, dessen Website auf Next.js und Coolify läuft, und dieses Leak hat seine Web-App erwischt.
rankizzBlurb: Rankizz zeigt dir, ob deine Seiten bei Google ranken und von KI-Suche zitiert werden, damit ein paar Minuten 503 in deinem Traffic nicht untergehen.
---

Meine Next.js-App auf Coolify war um 2 Uhr UTC weg und Traefik zeigte nur die 503-Seite "Site not available". Am Tag davor hatte dasselbe Symptom eine andere Ursache: ein Scraper, der ungecachte Seiten abgeklappert hat ([die Geschichte steht hier](/blogs/nextjs-dynamic-routes-503-scraper-coolify)). Diesmal war der Traffic normal. Der Node-Prozess hat Speicher verloren. Als der Heap nah ans Limit kam, lief die Garbage Collection ohne Pause, jeder Request brauchte 10 bis 30 Sekunden und der Healthcheck lief in den Timeout.

Das Schlimmste: Nichts hat die App neu gestartet. Docker startet einen Container nur neu, wenn der Prozess beendet wird, und ein Prozess, der in der Garbage Collection hängt, ist nicht beendet. Er kann nur nicht mehr antworten.

In diesem Post zeige ich, wie ich den Crash in den Logs gelesen habe, warum der Container kaputt geblieben ist, welcher Watchdog-Cron die Seite jetzt am Laufen hält und wie ich das Leak selbst suche.

![Diagramm: Der Container startet bei etwa 950 MB, der Speicher wächst um etwa 2 GB pro Stunde, der V8-Heap nähert sich seinem Limit von 2,2 GB und die Garbage Collection läuft ohne Pause bei 155 % CPU, Requests dauern 10 bis 30 Sekunden. Bleibt der Speicher knapp unter dem Limit, läuft /api/health dreimal in den Timeout, Coolify markiert den Container als unhealthy und Traefik liefert die 503-Seite, während der Prozess noch lebt, also startet nichts neu. Wird das Limit überschritten, beendet V8 den Prozess mit "JavaScript heap out of memory" und Docker startet neu. Die Lösung: Ein Watchdog-Cron startet den Container alle 5 Minuten neu, wenn er unhealthy ist oder über 3 GB liegt.](https://cdn.prosamik.com/blogs/nextjs-heap-out-of-memory-coolify-watchdog/heap-leak-outage-chain-20261204.svg)

## Kurze Antwort

1. Such in den Container-Logs nach `heap out of memory`. Wenn es da steht, ist dem Node-Prozess der Heap ausgegangen, nicht dem Server.
2. Schau im Access-Log des Proxys auf den Traffic. Waren die Requests pro Minute normal, ist es ein Leak und keine Flut.
3. Docker startet einen Container nicht neu, nur weil er `unhealthy` ist. Leg auf dem Host einen Cron-Job an, der ihn neu startet, wenn er unhealthy ist oder über einem Speicherlimit liegt.
4. Mach den Cron-Job sicher: Er soll bei Deploys, bei Rolling Deploys und in den ersten 10 Minuten nach einem Start nichts tun.
5. Das Leak findest du mit einem Heap-Snapshot: Starte Node mit `--heapsnapshot-near-heap-limit=1` und vergleiche die Snapshots in den Chrome DevTools.

## Womit ich das betrieben habe

| Punkt | Wert |
| --- | --- |
| App | Marketing-Seite und Web-App von Subclip, einem Desktop-Videoeditor |
| Framework | Next.js 16.3, App Router, Standalone-Output, Dockerfile-Build |
| Runtime | Node.js 24, New-Relic-Agent 14.3.4, per `node -r` vorgeladen |
| Host | Coolify, Traefik-Proxy, ein App-Container |
| Server | VPS mit 2 vCPU und 8 GB RAM |
| Healthcheck | `/api/health`, alle 30 s, 10 s Timeout, 3 Retries |
| Datum | Dezember 2026 |

## So sah der Ausfall aus

Besucher bekamen etwa sechs Minuten lang die schlichte 503-Seite. Auf dem Server:

- Der Container war `unhealthy`.
- Er brauchte 155 % CPU (fast beide Kerne) und 3,6 GB Speicher.
- `/api/health`, eine Route, die ein paar Bytes zurückgibt, brauchte über 10 Sekunden.
- `docker inspect` zeigte `RestartCount: 1` und `OOMKilled: false`.

Ein Neustart hieß, dass in der Nacht schon vorher etwas gecrasht war. `OOMKilled: false` hieß, dass es nicht der Linux-Kernel war, der ihn beendet hat.

## Was "JavaScript heap out of memory" bedeutet

Jedes Objekt, das dein JavaScript erzeugt (Strings, Arrays, JSON aus der Datenbank, gerendertes HTML, Cache-Einträge), liegt in einem Speicherbereich, der **Heap** heißt. Node führt JavaScript auf V8 aus, derselben Engine wie Chrome, und V8 verwaltet diesen Heap für dich. Du gibst nie selbst Speicher frei. Stattdessen findet der **Garbage Collector** (GC) regelmäßig Objekte, auf die nichts mehr zeigt, und räumt sie weg.

V8 teilt den Heap in zwei Bereiche:

| Bereich | Was dort liegt | Wie aufgeräumt wird |
| --- | --- | --- |
| Young Generation | Neue, kurzlebige Objekte, zum Beispiel die Daten eines Requests | **Scavenge**: klein, schnell, läuft sehr oft |
| Old Generation | Objekte, die ein paar Scavenges überlebt haben, wie Caches, Module und langlebige Verbindungen | **Mark-Compact**: geht jedes lebende Objekt durch, langsam, hält JavaScript an |

Das meiste wird vom billigen Scavenge freigegeben: Ein Request endet, seine Objekte sind nicht mehr erreichbar und verschwinden. Zum Problem wird Speicher erst, wenn Objekte immer weiter in die Old Generation **befördert** werden und nie sterben.

Die Old Generation hat eine Größengrenze. Kommt der Heap nah dran, startet V8 Mark-Compact immer öfter, um Platz zu schaffen. Jeder Durchlauf gibt weniger frei, weil die Objekte noch gebraucht werden. Das ist die langsame Phase:

- **JavaScript steht still, solange der GC arbeitet.** Node führt deinen Code in einem Thread aus, also wird währenddessen kein Request bearbeitet. Nicht mal ein Healthcheck.
- **Die CPU geht über 100 %.** V8 macht einen Teil der GC auf Hilfs-Threads, deshalb kann ein Node-Prozess mehr als einen Kern nutzen. Bei mir waren es 155 % auf einem Server mit 2 Kernen.
- **Requests, die 50 ms gebraucht haben, brauchen jetzt 10 bis 30 Sekunden,** weil sie hinter GC-Pausen warten.

Irgendwann fragt eine Allokation nach Speicher, auch ein vollständiges Mark-Compact schafft nicht genug Platz und V8 beendet den Prozess mit `FATAL ERROR: ... JavaScript heap out of memory`. Diesen Fehler kannst du im Code nicht abfangen. Der Prozess ist weg.

"Heap out of memory" heißt also nicht, dass dem Server der RAM ausgeht. Es heißt: **Der JavaScript-Heap hat das Limit von V8 erreicht.** Das hat meistens einen von zwei Gründen:

| Ursache | Was passiert | Wie es aussieht |
| --- | --- | --- |
| **Leak** | Etwas hält Referenzen auf Objekte, die es nicht mehr braucht: ein Cache, der nur wächst, Event-Listener, die bei jedem Request neu dazukommen, Timer oder Closures, die Request-Daten festhalten | Der Speicher steigt gleichmäßig und der Crash kommt in jedem Lauf nach ähnlicher Zeit |
| **Spike** | Ein Request lädt auf einmal riesige Mengen, etwa eine ganze Tabelle oder eine große Datei komplett in den Speicher | Der Speicher springt plötzlich, oft direkt nach einem bestimmten Request |

Bei mir war es die erste Sorte.

## Den Crash in den Logs lesen

Die Container-Logs hatten die Antwort vom früheren Crash:

```bash
docker logs --since 6h <container> 2>&1 | grep -B2 -A12 "heap out of memory"
```

```text
<--- Last few GCs --->
2798096 ms: Scavenge 2008.0 (2034.7) -> 1994.6 (2036.3) MB, 11.95 / 0.00 ms  (average mu = 0.350, current mu = 0.269) allocation failure;
2800390 ms: Mark-Compact (reduce) 2015.0 (2042.0) -> 1978.2 (1998.5) MB, ...
FATAL ERROR: Ineffective mark-compacts near heap limit Allocation failed - JavaScript heap out of memory
----- Native stack trace -----
 1: 0x757658 node::OOMErrorHandler(char const*, v8::OOMDetails const&) [next-server (v16.3.4)]
```

So liest du eine GC-Zeile: `2015.0 (2042.0) -> 1978.2 (1998.5) MB` ist der belegte (und der reservierte) Heap vor und nach dieser Collection. `mu` steht für **Mutator Utilization**: der Zeitanteil, in dem dein JavaScript laufen durfte statt der GC. `current mu = 0.269` heißt, dass die GC kurz vor dem Crash etwa 73 % der Zeit beansprucht hat.

Vier Dinge stecken da drin:

- **"Ineffective mark-compacts near heap limit"** heißt: Der Garbage Collector hat einmal komplett aufgeräumt und fast nichts freigegeben, nämlich 2015 MB auf 1978 MB, bei einem Limit von etwa 2,2 GB. Der Speicher wird noch von irgendwas referenziert, also kann er nicht weg. So sieht ein Leak aus.
- **Selbst ein Scavenge kam nicht mehr hinterher.** "allocation failure" heißt dort, dass ein neues Objekt nicht mehr gepasst hat und V8 erst aufräumen musste. Da fast alles noch in Benutzung war, wurde kaum etwas frei.
- **Der Crash kam bei 2.800.390 ms, also etwa 47 Minuten nach dem Start des Prozesses.** Das ist die Zahl am Anfang jeder GC-Zeile. Ein Prozess, der nach so einem Zeitplan stirbt, hat ein stetiges Leak und reagiert nicht auf einen einzelnen schlechten Request.
- **V8 gibt auf, nicht der Kernel.** V8 hat ein eigenes Heap-Limit und bricht den Prozess ab, wenn er es erreicht. Deshalb war `OOMKilled` false: Der Container selbst hatte kein Speicherlimit und der Server hatte noch freien RAM.

Dein Heap-Limit kannst du im Container prüfen:

```bash
docker exec <container> node -e 'console.log(require("v8").getHeapStatistics().heap_size_limit / 1048576)'
```

Auf meinem Server mit 8 GB kam `2240` raus, also etwa 2,2 GB. Node wählt den Default anhand des Speichers der Maschine und du kannst ihn mit `--max-old-space-size` ändern. Der Gesamtspeicher des Containers (3,6 GB) war höher als der Heap, weil Buffer, nativer Code und der Code selbst außerhalb des Heaps liegen.

## Einen Traffic-Spike ausschließen

Am Tag davor hatte ein Scraper dasselbe 503 verursacht, also habe ich zuerst den Traffic geprüft. Das JSON-Access-Log von Traefik auf dem Host hat pro Request eine Zeile. So sah ich die Requests pro Minute der App vor dem Ausfall:

```bash
zcat -f /data/coolify/proxy/access.log* \
  | jq -r 'select(.RequestHost=="example.com") | .time[0:16]' \
  | sort | uniq -c | tail -30
```

Es blieb bei 50 bis 100 Requests pro Minute, dem üblichen Niveau. Geändert hat sich die Dauer pro Request. Summier `Duration` pro Minute (die Einheit ist Nanosekunden) und der Sprung ist leicht zu sehen:

```bash
zcat -f /data/coolify/proxy/access.log* \
  | jq -r 'select(.RequestHost=="example.com") | "\(.time[0:16]) \(.Duration/1e9)"' \
  | awk '{s[$1]+=$2} END {for (m in s) printf "%s %.0f s\n", m, s[m]}' | sort | tail -30
```

Gleich viele Requests, zehnmal so viel Gesamtzeit. Die App war von selbst langsam geworden. Bei einer Flut steigen beide Zahlen zusammen.

## Warum der Container nie neu gestartet wurde

Das kann auf zwei Arten enden und nur eine davon heilt sich selbst:

| Was passiert | Ergebnis |
| --- | --- |
| Der Heap überschreitet das Limit | V8 bricht ab, der Prozess endet, Docker startet den Container neu. Ein kurzer Ausfall. |
| Der Heap bleibt knapp unter dem Limit | Die Garbage Collection läuft ohne Pause. Der Prozess lebt, also tut Docker nichts. Der Healthcheck schlägt fehl, Traefik nimmt den Container aus dem Routing und das 503 bleibt, bis jemand von Hand neu startet. |

Das zweite ist mir um 2 Uhr passiert. Reines Docker startet einen Container nie neu, nur weil er `unhealthy` ist. Der Healthcheck ändert nur den Status, und Traefik nutzt den Status, um keinen Traffic mehr dorthin zu leiten. Bei einem einzigen Container bleibt dann nichts mehr zum Routen.

## Der Watchdog-Cron

Ein Neustart gibt den Speicher frei. Von außen aufräumen geht nicht, weil der Speicher dem Node-Prozess gehört.

Die einfache Lösung wäre ein Neustart pro Stunde. Das wollte ich nicht: Bei einem Container bedeutet jeder Neustart etwa 20 Sekunden 503, auch wenn der Speicher in Ordnung ist. Stattdessen läuft alle 5 Minuten ein Skript, das nur neu startet, wenn etwas nicht stimmt.

![Diagramm: Alle 5 Minuten startet Cron den Watchdog. Läuft ein Coolify-Deploy (es gibt einen coolify-helper-Container), passiert nichts. Gibt es nicht genau einen App-Container, ist es ein Rolling Deploy, also passiert nichts. Läuft der Container seit weniger als 10 Minuten, passiert nichts. Ist er unhealthy oder über 3 GB Speicher, startet docker restart den Container und der Grund landet im Log, sonst passiert nichts.](https://cdn.prosamik.com/blogs/nextjs-heap-out-of-memory-coolify-watchdog/watchdog-decision-flow-20261204.svg)

Speicher es auf dem Host als `~/bin/app-watchdog.sh`:

```bash
#!/usr/bin/env bash
set -u
APP_PREFIX="your-coolify-app-uuid"   # container names start with it
MEM_LIMIT_MB="${MEM_LIMIT_MB:-3072}"
MIN_UPTIME_S=600
LOG="$HOME/app-watchdog.log"
log() { echo "$(date -u +%FT%TZ) $*" >> "$LOG"; }

# A deploy is running: leave the containers alone.
docker ps --format '{{.Names}}' | grep -q '^coolify-helper' && exit 0

# Exactly one app container, or it's a rolling deploy.
names=$(docker ps --format '{{.Names}}' | grep "^${APP_PREFIX}")
[ "$(echo "$names" | grep -c .)" -eq 1 ] || exit 0
c="$names"

# Give a fresh container time to boot and pass its healthcheck.
started=$(docker inspect -f '{{.State.StartedAt}}' "$c")
age=$(( $(date +%s) - $(date -d "$started" +%s) ))
[ "$age" -ge "$MIN_UPTIME_S" ] || exit 0

health=$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{end}}' "$c")
mem_mb=$(docker stats --no-stream --format '{{.MemUsage}}' "$c" | awk '{print $1}' \
  | sed 's/B$//' | numfmt --from=iec-i --to-unit=1048576 2>/dev/null | cut -d. -f1)
mem_mb=${mem_mb:-0}

reason=""
[ "$health" = "unhealthy" ] && reason="unhealthy"
[ "$mem_mb" -gt "$MEM_LIMIT_MB" ] && reason="${reason:+$reason, }memory ${mem_mb} MB > ${MEM_LIMIT_MB} MB"

if [ -n "$reason" ]; then
  log "restart $c (up ${age}s): $reason"
  docker restart "$c" >/dev/null 2>&1 && log "restarted $c" || log "restart FAILED for $c"
fi
```

Dann machst du es ausführbar und trägst es in die Crontab eines Users ein, der `docker` ausführen darf:

```bash
chmod +x ~/bin/app-watchdog.sh
(crontab -l 2>/dev/null; echo '*/5 * * * * $HOME/bin/app-watchdog.sh') | crontab -
```

Wofür jeder Check da ist:

- **Die Coolify-App-UUID statt des vollen Container-Namens.** Coolify hängt einen Deploy-Zeitstempel an den Namen, er ändert sich also bei jedem Deploy. Das UUID-Präfix bleibt gleich.
- **Überspringen, solange `coolify-helper` läuft.** Dieser Container existiert bei Builds und Deploys. Startest du die App mitten im Deploy neu, weiß Coolify unter Umständen nicht mehr, welcher Container der aktuelle ist.
- **Überspringen bei zwei App-Containern.** Bei einem Rolling Deploy laufen alter und neuer Container nebeneinander und der neue startet oft noch.
- **Die ersten 10 Minuten überspringen.** Next.js braucht beim Warmlaufen mehr CPU und Speicher und der Healthcheck hat eine Startphase.
- **`sed 's/B$//'` vor `numfmt`.** `docker stats` gibt `849.2MiB` aus und `numfmt` versteht nur `849.2Mi`.
- **3 GB als Limit.** Das Heap-Limit liegt bei etwa 2,2 GB und der Container braucht etwa 1 GB mehr als der Heap. Über 3 GB ist man nah an der langsamen Phase. Stell es nach dem ein, was du auf deinem Server siehst.

Er hat schon in der ersten Stunde wirklich ausgelöst:

```text
2026-12-04T03:05:03Z restart <container> (up 3658s): memory 3139 MB > 3072 MB
2026-12-04T03:05:14Z restarted <container>
```

Die App war innerhalb einer Stunde von etwa 950 MB auf 3,1 GB gewachsen. `docker restart` dauerte 11 Sekunden und die Seite war etwa 20 Sekunden später wieder da. Ohne den Watchdog wäre es das nächste 503 gewesen, bis jemand es merkt.

## Andere Wege, die Seite oben zu halten

| Option | Was sie macht | Warum ich dort nicht aufgehört habe |
| --- | --- | --- |
| Kleineres `--max-old-space-size` | V8 crasht früher und Docker startet neu | Die langsame Phase vor dem Crash gibt es trotzdem, nur früher |
| Container-Speicherlimit in Coolify | Der Kernel beendet den Container am Limit und Docker startet neu | Dasselbe: Es greift erst nach der langsamen Phase. Und ein zu niedriges Limit killt die App beim Build großer Seiten |
| Zwei Replicas | Ein Container kann neu starten, während der andere Traffic bedient | Coolify betreibt pro App auf einem einzelnen Server einen Container, abgesehen von Rolling Deploys |
| Neustart jede Stunde | Gibt Speicher nach Zeitplan frei | Jede Stunde etwa 20 Sekunden 503, auch wenn der Speicher passt |

Der Watchdog plus ein Heap-Limit reicht, um die Seite oben zu halten. Das Leak behebt er nicht.

## Speicherlimits setzen, bevor der nächste Ausfall kommt

Ein Leak ist nicht der einzige Weg, wie eine Next.js-App einen kleinen Server auffrisst. Builds und Rendering auf Abruf tun das auch, und beides kannst du vorher deckeln:

1. **Build-Worker begrenzen** mit `experimental: { cpus: 2 }` in `next.config.ts`. Jeder Worker für die statische Generierung kann etwa 1 GB halten, und Coolify baut auf demselben Server, auf dem die App läuft.
2. **Heap begrenzen** mit `NODE_OPTIONS=--max-old-space-size=<MB>` als reine Runtime-Variable. In Coolify entfernst du das Häkchen bei "Available at Buildtime", sonst läuft `next build` mit demselben kleinen Heap und scheitert.
3. **Speicherlimit für den Container setzen**, etwa 400 MB über dem Heap-Limit, damit der Kernel die App neu startet, bevor sie der Datenbank den Speicher wegnimmt.
4. **Vorab rendern, was geht**, auch `opengraph-image`-Routes, und Datenbankabfragen mit `unstable_cache` cachen.

Ich habe jeden dieser Punkte bei einem Build mit 4.800 Seiten gemessen, mit den Zahlen davor und danach, in [So setzt du Speicherlimits für eine Next.js-App auf einem VPS](/blogs/nextjs-memory-limits-vps-coolify).

## Das Leak finden

Ein Neustart pro Stunde ist keine Lösung. Um herauszufinden, was den Speicher festhält, brauchst du einen Heap-Snapshot: eine Datei, die jedes Objekt im Heap auflistet und was es am Leben hält.

**Snapshot automatisch bekommen.** Füge das in Coolify zu den Umgebungsvariablen der App hinzu und deploye neu:

```bash
NODE_OPTIONS=--heapsnapshot-near-heap-limit=1
```

Kommt der Heap nah an sein Limit, schreibt Node eine `.heapsnapshot`-Datei ins Arbeitsverzeichnis des Prozesses. Ein `docker restart` behält die Dateien des Containers, du kannst sie danach also rauskopieren. Ein Redeploy ersetzt den Container, kopier die Datei also raus, bevor du wieder deployst:

```bash
docker exec <container> sh -c 'ls -la /app/*.heapsnapshot'
docker cp <container>:/app/<file name from ls>.heapsnapshot .
```

Im Dateinamen stehen Datum, Uhrzeit und Prozess-ID, etwa `Heap.20261204.030412.1.0.001.heapsnapshot`. `/app` ist das Arbeitsverzeichnis im üblichen Next.js-Standalone-Dockerfile.

Der Snapshot braucht beim Schreiben etwa so viel freien Speicher wie der Heap selbst und hält die App eine Weile an. Setz das Limit des Watchdogs so hoch, dass der Snapshot vor dem Neustart fertig geschrieben ist.

**Oder zwei Snapshots von Hand.** Füge `--heapsnapshot-signal=SIGUSR2` zu `NODE_OPTIONS` hinzu und schick das Signal bei etwa 1,2 GB Speicher und nochmal bei etwa 2 GB. Im üblichen Next.js-Image läuft Node als Prozess 1 im Container, also kann Docker das Signal direkt senden:

```bash
docker kill --signal=SIGUSR2 <container>
```

**Vergleichen.** Öffne die Chrome DevTools, geh in den Tab Memory und lade beide Dateien. Wähl die Ansicht "Comparison" und sortiere nach "Size Delta". Was zwischen den beiden Snapshots gewachsen ist, ist das Leak. Klick ein Objekt an und lies das Panel "Retainers": Es zeigt die Kette von Referenzen, die es am Leben hält, meistens endet sie in einer Variable auf Modulebene.

### Mein Hauptverdächtiger: der APM-Agent

In den Logs gab es noch einen Hinweis. In den Minuten vor dem Crash hat der New-Relic-Agent (Version 14.3.4, per `node -r` geladen) hunderte Male dieselbe Warnung geschrieben:

```text
{"name":"newrelic","level":40,"msg":"Cannot execute the operation on ended Span {traceId: ...
```

Pro Stunde seit dem Start des Containers gezählt:

```bash
docker logs --since 12h <container> 2>&1 | grep 'ended Span' | cut -c80-92 | sort | uniq -c
```

In etwa vier Stunden kamen 1.112 zusammen und die Zahl ging mit dem Traffic rauf und runter. Next.js 16 erzeugt eigene OpenTelemetry-Spans und mein Agent ist so eingestellt, dass er sie liest (`opentelemetry: { enabled: true }` in `newrelic.js`). Eine Warnung, dass ein bereits beendeter Span angefasst wird, deutet darauf hin, dass der Agent noch Daten zu fertigen Requests hält. Genau so etwas verursacht Leaks.

Bewiesen ist das noch nicht. Der Test ist billig: `NEW_RELIC_ENABLED=false` für ein paar Stunden setzen und beobachten, ob der Speicher weiter um etwa 2 GB pro Stunde steigt. Den Agent habe ich in [New Relic vs Sentry für Next.js auf Coolify](/blogs/new-relic-vs-sentry-nextjs-coolify) mit Sentry verglichen.

### Warum es erst jetzt aufgetaucht ist

Der Agent lief schon seit Monaten. Meine Vermutung: Ich pushe oft auf den Main-Branch und jeder Push deployt die App neu und startet einen frischen Container. Ein Container, der nie länger als eine Stunde lebt, kommt nie nah ans Heap-Limit. In der Nacht des Ausfalls gab es zum ersten Mal eine lange Phase ohne Deploy, das Leak hatte also Zeit, den Heap zu füllen.

### Andere häufige Ursachen

- **`Map`- oder Array-Caches auf Modulebene ohne Größenlimit.** Das klassische Node-Leak: ein Cache, der nur wächst.
- **Routes, die ganze Dateien puffern.** Eine Download-Route, die ein Video per `arrayBuffer()` in den Speicher liest, hält es bis zum Ende des Requests. Das ist ein Spike und kein Leak, aber ein Request, der nie fertig wird, macht daraus eins.

Ich aktualisiere diesen Post, sobald der Test und der Snapshot die Ursache bestätigen.

## Troubleshooting

| Symptom | Wahrscheinliche Ursache | Prüfen |
| --- | --- | --- |
| 503-Seite, Container `unhealthy`, 0 Neustarts, hohe CPU | Die App ist zu beschäftigt zum Antworten: ein Leak in der langsamen Phase oder zu viele ungecachte Requests | `docker stats`, dann den Traffic im Access-Log |
| `RestartCount` ist gestiegen, `OOMKilled: false` | V8 hat sein eigenes Heap-Limit erreicht und abgebrochen | `docker logs` nach `heap out of memory` |
| `RestartCount` ist gestiegen, `OOMKilled: true` | Der Container hat sein Speicherlimit erreicht und der Kernel hat ihn beendet | Die Ressourcenlimits der App in Coolify |
| Der Watchdog startet nie etwas neu | Falscher `APP_PREFIX` oder der Cron-User darf `docker` nicht ausführen | Das Skript von Hand mit `bash -x` starten |
| `numfmt: invalid suffix in input` | `docker stats` gibt `MiB` aus, `numfmt` erwartet `Mi` | Das abschließende `B` vor `numfmt` entfernen |
| Der Watchdog startet mitten im Deploy neu | Der Deploy-Check passt nicht zu deinem Setup | `docker ps` während eines Deploys und nach dem Helper-Container suchen |

## Häufige Fragen

### Was bedeutet "Ineffective mark-compacts near heap limit"?
V8 hat nah an seinem Heap-Limit eine komplette Garbage Collection gemacht und fast nichts freigegeben, also bricht es den Prozess ab. Irgendetwas in deinem Code hält noch Referenzen auf diesen Speicher: ein Leak oder ein einzelner Request, der viel zu viele Daten lädt.

### Startet Docker einen unhealthy Container neu?
Nein. In reinem Docker und in Docker Compose ändert ein fehlschlagender Healthcheck nur den Status auf `unhealthy`. Die Restart-Policy greift nur, wenn der Prozess endet. Ein Proxy wie Traefik nutzt den Status, um keinen Traffic mehr an den Container zu schicken. Für den Neustart brauchst du etwas anderes, zum Beispiel einen Cron-Job.

### Soll ich einfach --max-old-space-size erhöhen?
Nur wenn die App für den normalen Betrieb mehr Speicher braucht. Bei einem Leak verschiebt ein größerer Heap den Crash nur und die langsame Phase davor wird länger, weil jede Garbage Collection mehr Speicher durchgehen muss.

### Warum ist der Speicher des Containers größer als das Heap-Limit von Node?
Der Heap enthält nur JavaScript-Objekte. Buffer, native Module, kompilierter Code und Thread-Stacks liegen außerhalb. Bei einem Next.js-Server liegt die Summe oft etwa 1 GB über dem Heap.

### Ist es sicher, einen Coolify-Container per Cron neu zu starten?
Ja, wenn der Job Deploys und Rolling Deploys überspringt und neue Container in Ruhe lässt. `docker restart` behält denselben Container, also kennt Coolify ihn weiterhin. Rechne mit ein paar Sekunden 503, während die App bootet.

## Nächste Schritte

- Deckle Build- und Runtime-Speicher, bevor der nächste Ausfall kommt: [So setzt du Speicherlimits für eine Next.js-App auf einem VPS](/blogs/nextjs-memory-limits-vps-coolify).
- Stell sicher, dass dein Healthcheck billig und richtig eingerichtet ist: [Healthchecks für Next.js in Coolify](/blogs/coolify-healthcheck-nextjs-docker-railpack).
- Lies die Logs deiner App aus Coolify: [Next.js-Logs in Coolify](/blogs/nextjs-logs-in-coolify).
- Schließ die andere Ursache für dasselbe 503 aus: [Wie ein Scraper meine Next.js-App auf Coolify lahmgelegt hat](/blogs/nextjs-dynamic-routes-503-scraper-coolify).

Wenn die Seite wieder läuft, zeigt dir [Rankizz](rankizz:inline-guide-tracking), ob der Ausfall dich Rankings bei Google oder Zitate in der KI-Suche gekostet hat.
