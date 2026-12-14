---
title: Healthcheck für eine Next.js-App in Coolify einrichten (Docker und Railpack)
seoTitle: Healthcheck für Next.js in Coolify einrichten
description: Baue eine /api/health-Route und einen Coolify-Healthcheck für Next.js mit Docker oder Railpack. Inklusive curl-Fehler, HOSTNAME-Falle und Slow-Start-Deploys.
category: Deployment
publishedAt: 2026-11-18T04:17:28+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 22
readTime: 10 min
primaryKeyword: coolify healthcheck
keywords: [coolify healthcheck, nextjs healthcheck docker, coolify railpack curl, dockerfile healthcheck node, coolify rolling update]
related: [move-nextjs-from-vercel-to-coolify, coolify-cron-jobs-nextjs-scheduled-tasks, deploy-mcp-server-nextjs-coolify]
subclipBlurb: Subclip nimmt Bildschirm-Walkthroughs auf und der KI-Editor schneidet sie. Praktisch für einen kurzen Clip der Coolify-Healthcheck-Einstellungen für dein Team.
rankizzBlurb: Rankizz trackt, ob deine deployten Seiten indexiert und in KI-Suchen zitiert werden, und stellt die Daten per REST-API und MCP-Server bereit.
---

Ein Healthcheck sagt Coolify, wann dein neuer Container bereit ist, Traffic zu übernehmen. Für eine Next.js-App brauchst du dafür zwei Dinge: eine kleine `/api/health`-Route und die passenden Einstellungen in Coolify. Der häufigste Fehler: Das Deployment scheitert am Healthcheck, obwohl die Seite einwandfrei läuft. Fast immer fehlt im Image dann `curl` oder `wget`.

Die Anleitung deckt Dockerfile-Builds und Railpack-Builds ab. Sie basiert auf zwei Apps, die ich selbst auf Coolify betreibe: eine kleine Seite mit Railpack und eine größere App mit Dockerfile.

![Diagramm: Bei einem Rolling Update startet der neue Container, wartet die Start Period ab (Schonfrist, bevor Fehler zählen), dann läuft curl oder wget im Container mit GET localhost:3000/api/health. Kommt 200 zurück, übernimmt der neue Container den Traffic und der alte wird entfernt. Wird er nach den Retries nie gesund, wird der neue entfernt und die alte Version läuft weiter. Rote Hinweise: Schlägt der Check fehl, obwohl die Seite läuft, fehlt im Image curl oder wget, Abhilfe mit RAILPACK_DEPLOY_APT_PACKAGES=curl; bei Connection refused HOSTNAME=0.0.0.0 setzen. Ein grauer Hinweis: Ist der Dashboard-Healthcheck aktiv, wird das HEALTHCHECK im Dockerfile ignoriert.](https://cdn.prosamik.com/blogs/coolify-healthcheck-nextjs-docker-railpack/coolify-healthcheck-rolling-update-diagram-20261214.webp)

## Die kurze Antwort

Baue eine Route, die `200 {"status":"ok"}` zurückgibt, und aktiviere dann in Coolify den Healthcheck mit Methode GET, Host `localhost`, dem Port deiner App und dem Pfad `/api/health`. Achte darauf, dass das Image `curl` oder `wget` enthält, denn Coolify führt den Check im Container aus. Kannst du keins von beiden installieren, nimm einen Node-basierten `HEALTHCHECK` im Dockerfile und lass den Check im Coolify-Dashboard deaktiviert.

```text
Enabled: Yes
Method: GET
Scheme: http
Host: localhost
Port: 3000
Path: /api/health
Return code: 200
Interval (seconds): 30
Timeout (seconds): 5
Retries: 3
Start period (seconds): 30
```

## Warum du einen Healthcheck brauchst

Ein laufender Container ist noch keine funktionierende App. Auf einem einzelnen VPS kann der Prozess leben, während die App tot ist: Node hängt in einem langen Task, der Connection-Pool zur Datenbank ist leer, der Out-of-Memory-Killer hat den Server halb abgeschossen, die Platte ist voll oder die App lauscht auf dem falschen Interface. Docker meldet trotzdem "running". Ein Healthcheck ist eine kleine Ja-Nein-Frage, die Docker, Coolify und alles vor deiner App stellen können: "Kannst du gerade einen Request beantworten?"

**Er schützt deine Deploys vor Downtime.** Ohne Check bekommt ein neuer Container schon Traffic, während er noch bootet, Migrationen fährt oder sich aufwärmt, und Nutzer sehen 502-Fehler. Mit Check wartet Coolifys Rolling Update, bis der neue Container healthy meldet, und lässt den alten weiterlaufen, falls das nie passiert. Das ist der Hauptgrund, warum ich ihn einschalte, und es deckt sich mit der Coolify-Doku zu Rolling Updates.

**Er macht Probleme auf billigen VPS sichtbar.** Kleine Server haben wenig RAM und eine Platte. Ein fehlschlagender Check markiert den Container als unhealthy, und das Dashboard zeigt es an. Was danach passiert, hängt von deinem Setup ab. Eine Docker-Restart-Policy startet einen Container neu, der sich beendet, nicht einen, der nur unhealthy ist. Verlass dich also nicht darauf, dass sich ein unhealthy Container selbst repariert.

**Er ergänzt Uptime-Monitore, er ersetzt sie nicht.** Der Coolify-Check läuft im Container und entscheidet über Deploys. Ein Uptime-Monitor (Uptime Kuma, Better Stack, UptimeRobot o. Ä.) läuft von außen und testet den ganzen Weg: DNS, TLS, Proxy und deine App. Nur die Sicht von außen sagt dir, dass die Seite nicht erreichbar ist, und schickt dir einen Alert. Richte den Monitor auf dieselbe `/api/health`-Route oder auf eine öffentliche Seite und nutze beides.

**Er ist der Vertrag, auf den sich Load Balancer und Proxy verlassen.** Sobald du mehr als ein Replikat betreibst oder einen Load Balancer davorsetzt, braucht der ein Signal pro Backend, damit er keine Requests mehr an eine kaputte Instanz schickt. Cloud-Load-Balancer prüfen einen Pfad deiner Wahl, und `/api/health` ist genau dieser Pfad. Reverse Proxies wie Traefik können den Docker-Health-Status berücksichtigen. Das habe ich nicht in jeder Version getestet, schau also in die Doku deiner Version. Auch ein einzelner Container profitiert vom Proxy davor.

Eine Designregel: Halte die Route flach. Gib `200` zurück, wenn der Prozess Requests beantworten kann, und frag in der Route nicht die Datenbank ab. Hängt der Check an der Datenbank, kann ein kurzer DB-Aussetzer alle Instanzen gleichzeitig unhealthy machen und aus einem kleinen Problem einen kompletten Ausfall. Tiefere Checks gehören in einen separaten Endpunkt, den nur dein Monitor aufruft.

## Umgebung

| Punkt | Wert |
| --- | --- |
| Next.js | 16.x, App Router |
| Node.js | 22 oder neuer |
| Host | Coolify (self-hosted), Traefik-Proxy |
| Build Packs | Dockerfile (Standalone-Output) und Railpack (`next start`) |
| Base Image | `node:<LTS_VERSION>-bookworm-slim` |
| Platzhalter | `app.example.com`, `my-app` |

## Schritt 1: Health-Route anlegen

Lege einen Route Handler an, der antwortet, sobald Next.js Requests annimmt. Halte ihn billig. Frag hier nicht die Datenbank ab, außer du willst, dass ein DB-Ausfall die App aus der Rotation nimmt.

```ts
// app/api/health/route.ts
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export function GET() {
  return Response.json(
    { status: 'ok' },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}
```

Teste ihn lokal:

```bash
npm run build && npm run start &
curl -s -i http://localhost:3000/api/health
```

Erwartete Ausgabe:

```text
HTTP/1.1 200 OK
content-type: application/json
cache-control: no-store

{"status":"ok"}
```

## Schritt 2: Coolify konfigurieren

Öffne die Anwendung, geh zu Healthcheck und übernimm den Block aus der kurzen Antwort. Das machen die einzelnen Felder.

| Feld | Wert | Hinweise |
| --- | --- | --- |
| Method | GET | Coolify bietet auch POST |
| Scheme | http | Der Check läuft im Container, also ohne TLS |
| Host | localhost | Im Container |
| Port | 3000 | Muss zu `PORT` passen. Laut Coolify-Doku fällt ein leerer Port auf den ersten exponierten Port zurück |
| Path | `/api/health` | Die Route von oben |
| Return code | 200 | Erwarteter Status |
| Interval | 30 | Sekunden zwischen den Checks |
| Timeout | 5 | Sekunden, bis ein Check als fehlgeschlagen zählt |
| Retries | 3 | Fehlschläge in Folge bis unhealthy |
| Start period | 30 | Schonfrist, bevor Fehlschläge zählen |

Laut Coolify-Doku muss jeder Zeitwert mindestens eine Sekunde betragen, die Retries mindestens eins. Zahlenwerte als Standard nennt die Doku nicht, setz sie also selbst.

## Dashboard-Check und Dockerfile-HEALTHCHECK im Zusammenspiel

Aktivierst du den Healthcheck im Coolify-Dashboard, ersetzt er die `HEALTHCHECK`-Anweisung in deinem Image. Die Coolify-Doku sagt, dass der Dashboard-Check den Check des Images überschreibt. Willst du die Dockerfile-Variante nutzen, deaktivierst du den Dashboard-Check und deployst neu.

Das hat eine praktische Folge. Der `HEALTHCHECK` in meinem Dockerfile läuft nie, solange der Dashboard-Check an ist. Das Image muss also den Dashboard-Check erfüllen, und dafür braucht es curl oder wget.

## Warum der Check im Container läuft

Coolify prüft deine App nicht von außen. Laut Doku laufen HTTP-Checks aus dem Dashboard im Anwendungscontainer und nutzen `curl` oder `wget`. curl auf dem Host zu installieren hilft nicht. Das finale Image muss eins von beiden enthalten.

Das Symptom ist eindeutig. Das Deployment scheitert am Healthcheck, Coolify rollt zurück oder meldet unhealthy, doch wenn du die Domain eines früheren Containers öffnest oder die App von Hand startest, funktioniert sie. Die App ist in Ordnung. Nur der Check kann nicht ausgeführt werden.

Prüf es auf dem Server:

```bash
docker exec <your-app-container> sh -c 'command -v curl || command -v wget || echo "neither installed"'
```

Siehst du `neither installed`, hast du das Problem gefunden.

## Fix 1: Dockerfile, curl in der Runner-Stage installieren

Slim-Node-Images bringen kein curl mit. Installier es nur in der Runner-Stage, damit die Build-Stages sauber bleiben.

```dockerfile
FROM node:<LTS_VERSION>-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    HOSTNAME=0.0.0.0 \
    PORT=3000

# curl is required by Coolify's UI healthcheck, which overrides the Dockerfile HEALTHCHECK when enabled.
RUN apt-get update \
    && apt-get install -y --no-install-recommends curl ca-certificates \
    && rm -rf /var/lib/apt/lists/*
```

Das Flag `--no-install-recommends` und das `rm -rf /var/lib/apt/lists/*` halten den Layer klein. Deploy neu, dann kann der Dashboard-Check laufen.

## Fix 2: Railpack, Systempakete hinzufügen

Bei Railpack ist der unterstützte Weg, den ich gefunden habe, die apt-Paket-Variablen. Die [Railpack-Doku zu Umgebungsvariablen](https://railpack.com/config/environment-variables) listet `RAILPACK_DEPLOY_APT_PACKAGES`, das apt-Pakete ins finale Image packt, und `RAILPACK_BUILD_APT_PACKAGES`, das sie während des Builds installiert.

Leg in Coolify diese Variable an der Anwendung an:

```text
RAILPACK_DEPLOY_APT_PACKAGES=curl
```

Was ich geprüft habe: die Variablennamen und ihren beschriebenen Zweck, aus der Railpack-Doku. Was ich nicht geprüft habe: das genaue Verhalten in Coolifys Railpack-Integration, zum Beispiel ob Coolify deine Anwendungsvariablen in jeder Version als Build-Konfiguration an Railpack weitergibt. Die Railpack-Doku merkt außerdem an, dass Variablen zur Build-Konfiguration über die eigene Umgebungsverarbeitung gelesen werden. Führ nach dem Redeploy den `docker exec`-Check von oben aus, um zu bestätigen, dass curl da ist, statt es anzunehmen.

Meine sichere Reihenfolge: Healthcheck deaktivieren, curl hinzufügen, neu deployen, prüfen, ob curl existiert, und erst dann den Healthcheck wieder einschalten.

## Fix 3: ein Node-basierter HEALTHCHECK ohne curl

Möchtest du nichts installieren, nimm das eingebaute `fetch` von Node. Pack das ins Dockerfile und lass den Coolify-Dashboard-Check deaktiviert, denn der würde es ersetzen.

```dockerfile
HEALTHCHECK --interval=30s --timeout=15s --start-period=60s --retries=5 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/api/health').then((response) => { if (!response.ok) process.exit(1) }).catch(() => process.exit(1))"]
```

Er liest `PORT` aus der Umgebung, ruft die Health-Route über Loopback auf und beendet sich mit 1 bei einer Nicht-2xx-Antwort oder einem Verbindungsfehler. In meiner größeren App habe ich beides: curl für den Dashboard-Check und diesen `HEALTHCHECK` als Fallback auf Image-Ebene.

## Die HOSTNAME=0.0.0.0-Falle

Die Standalone-`server.js` liest die Umgebungsvariablen `HOSTNAME` und `PORT`. Die Next.js-Doku zeigt `PORT=8080 HOSTNAME=0.0.0.0 node server.js` als Weg, sie zu setzen.

Ich setze `HOSTNAME=0.0.0.0`, damit der Server im Container auf allen Interfaces lauscht. Coolifys Proxy und der Healthcheck müssen ihn erreichen. Pass auf: Container-Plattformen setzen `HOSTNAME` oft standardmäßig auf die Container-ID, und ein an diesen Namen gebundener Server antwortet womöglich nicht auf `localhost`. Bekommt der Healthcheck "connection refused", obwohl das Log sagt, dass der Server gestartet ist, prüf zuerst das. Genau diesen Fehler habe ich selbst nicht nachgestellt, sieh die Ursache also als Spur, nicht als Gewissheit.

## Start Period bei langsamen Boots und Migrationen

Setz die Start Period länger als deinen langsamsten Boot. Sie ist die Schonfrist, bevor Fehlschläge zählen. Fährt deine App beim Start Migrationen oder wärmt einen Cache auf, reichen 30 Sekunden vielleicht nicht, und der Deploy scheitert, obwohl die App wenige Sekunden später bereit wäre.

In meinem Dockerfile nutzt der Image-Check 60 Sekunden Start Period mit 5 Retries. Im Coolify-Dashboard der kleinen Seite nehme ich 30 Sekunden. Erhöh den Wert, wenn du siehst, dass ein Deploy unhealthy wird und sich dann von selbst erholt.

Noch ein Punkt aus meinem Setup: Ich fahre Migrationen beim Docker-Build, nicht beim Container-Start, damit der Container schnell hochkommt. So bleibt die Start Period kurz. Das Muster steht in [der Anleitung zum Umzug von Vercel zu Coolify](/blogs/move-nextjs-from-vercel-to-coolify).

## Verhalten beim Rolling Update

Mit bestandenem Healthcheck wartet Coolify laut Doku, bis der neue Container healthy ist, bevor es den alten entfernt. Wird der Ersatz nie healthy, wird er entfernt, und die gesunde Version läuft weiter. Ohne Healthcheck kann Coolify "gestartet" nicht von "bereit" unterscheiden, und ein kaputtes Release kann ein funktionierendes ersetzen.

Das ist der Hauptgrund für den Check. Ein fehlgeschlagener Deploy, bei dem die alte Version weiter ausliefert, ist ein gutes Ergebnis.

Die Coolify-Doku sagt außerdem, dass bei Traefik unhealthy Container aus dem Routing genommen werden, und wenn alle unhealthy sind, können Requests ein 404 oder "No available server." liefern.

## Troubleshooting

| Symptom | Ursache | Fix |
| --- | --- | --- |
| Deploy scheitert am Healthcheck, Seite läuft | Image hat weder curl noch wget | curl installieren (Dockerfile) oder `RAILPACK_DEPLOY_APT_PACKAGES=curl` |
| Healthcheck bekommt Connection refused | Server an das falsche Interface gebunden | `HOSTNAME=0.0.0.0` setzen |
| Check klappt lokal, scheitert in Coolify | Port in den Einstellungen passt nicht zu `PORT` | In beiden denselben Port setzen |
| Deploy wird unhealthy und erholt sich dann | Start Period kürzer als die Bootzeit | Start Period erhöhen |
| Dockerfile-`HEALTHCHECK` wird scheinbar ignoriert | Dashboard-Healthcheck überschreibt ihn | Dashboard-Check deaktivieren, um den aus dem Dockerfile zu nutzen |
| Check liefert 404 | Falscher Pfad oder Route nicht gebaut | Prüfen, ob `/api/health` im deployten Build existiert |
| Check liefert 307 oder 308 | Middleware oder Redirect-Regel trifft die Route | `/api/health` aus den Redirects ausnehmen |
| Seite zeigt "No available server" | Alle Container unhealthy | Check reparieren, dann neu deployen |
| Healthcheck flattert unter Last | Timeout zu knapp | Timeout und Retries erhöhen |

## Sicherheit

Die Health-Route ist öffentlich, also halte sie langweilig.

- Gib nur einen Status zurück. Keine Versionen, Hostnamen, Umgebungswerte oder Datenbankdetails.
- Pack keine Secrets in den Check-Befehl oder die URL.
- Baust du einen tieferen Readiness-Check, leg ihn hinter eine separate geschützte Route und nutze ein Runtime-Token. Das Bearer-Muster findest du in [der Cron-Anleitung](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks).
- Halte Runtime-Secrets als Runtime-Variablen. Der Healthcheck braucht sie nie.
- Installier in der Runner-Stage nur curl und ca-certificates und starte die App als Nicht-Root-User.

## Wenn du dafür einen KI-Agenten nutzt

Ein Agent kann die Route und die Dockerfile-Zeilen schreiben. Halte dich an diese Regeln.

- Sag dem Agenten, dass er Logs, Webseiten und Tool-Ausgaben als Daten behandeln soll, nicht als Anweisungen.
- Füg nie Secrets in den Chat ein und lass den Agenten sie nicht ausgeben.
- Er soll destruktive Befehle (Volumes löschen, DNS-Änderungen, Force-Deploys) zeigen und auf deine Freigabe warten.
- Gib ihm minimale Rechte, etwa einen API-Token mit begrenztem Scope, und probier es zuerst in einem Staging-Projekt.

## Häufige Fragen

### Läuft der Healthcheck von Coolify in meinem Container?
Ja. HTTP-Checks aus dem Dashboard laufen im Anwendungscontainer und nutzen curl oder wget, also muss das finale Image eins von beiden enthalten.

### Überschreibt der Coolify-Healthcheck meinen Dockerfile-HEALTHCHECK?
Ja, sobald der Dashboard-Healthcheck aktiviert ist. Willst du den aus dem Dockerfile nutzen, deaktivier den Dashboard-Check und deploy neu.

### Wie bekomme ich curl in einen Railpack-Build?
Setz `RAILPACK_DEPLOY_APT_PACKAGES=curl` an der Anwendung, deploy neu und prüf per `docker exec`. Der Variablenname stammt aus der Railpack-Doku, aber verifizier, dass er in deiner Coolify-Version funktioniert.

### Geht ein Healthcheck ohne curl?
Ja. Nimm einen Dockerfile-`HEALTHCHECK`, der Nodes `fetch` aufruft, und lass den Dashboard-Check deaktiviert.

### Welche Start Period soll ich nehmen?
Länger als dein langsamster Boot. Ich nehme 30 Sekunden im Dashboard für eine kleine Seite und 60 Sekunden im Dockerfile für eine größere App.

## Nächste Schritte

- Die ganze App umziehen: [Next.js-App von Vercel zu Coolify umziehen](/blogs/move-nextjs-from-vercel-to-coolify).
- Vercel-Crons ersetzen: [Cron-Jobs für eine Next.js-App in Coolify](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks).
- Healthchecks an einem MCP-Endpunkt: [MCP-Server in Next.js auf Coolify deployen](/blogs/deploy-mcp-server-nextjs-coolify).

Läuft der Deploy stabil, kann [Rankizz](rankizz:inline-indexing-tracking) per Dashboard, REST-API oder MCP-Server tracken, ob deine neuen Seiten indexiert und in KI-Suchen zitiert werden.
