---
title: "So baust du Next.js-Docker-Images auf dem Mac mit Colima (ohne Docker Desktop)"
seoTitle: "So nutzt du Colima Docker auf dem Mac für Next.js-Images"
description: Wie ich Next.js-Builds vom Coolify-VPS auf eine Linux-Kiste und dann auf meinen Mac mit Docker Desktop und Colima verlegt habe, samt Fehlern und Zeiten.
category: Deployment
publishedAt: 2026-12-05T04:30:00+05:30
updatedAt: 2026-12-06T02:00:00+05:30
order: 150
readTime: 19 min
primaryKeyword: colima docker
keywords: [colima docker, docker desktop alternative, colima vs docker desktop, ghcr, github container registry, nextjs docker, docker build platform linux/amd64, docker rosetta, lima vm, orbstack vs docker desktop]
related: [nextjs-memory-limits-vps-coolify, nextjs-heap-out-of-memory-coolify-watchdog, coolify-healthcheck-nextjs-docker-railpack, debug-failed-coolify-deploy-builds-locally]
subclipBlurb: Subclip ist ein Desktop-Videoeditor, dessen Website auf Next.js und Coolify läuft, auf demselben VPS, den diese Builds früher ausgebremst haben.
rankizzBlurb: Rankizz zeigt dir, ob deine Seiten bei Google ranken und von KI-Suche zitiert werden, damit ein Deploy, der deine Seite lahmlegt, in deinen Zahlen sichtbar wird.
---

Ich baue meine Next.js-Docker-Images jetzt auf meinem Mac mit **Colima Docker**, einer kostenlosen Docker-Desktop-Alternative für die Kommandozeile, schiebe sie in die GitHub Container Registry (GHCR) und lasse Coolify sie nur noch ziehen und starten. Mein VPS führt kein `next build` mehr aus. Bis dahin waren es vier Schritte: ein alter Laptop mit Linux zu Hause, dann Docker Desktop auf dem Mac, dann Colima und zuletzt eine Dockerfile-Änderung, die das Emulieren des Builds beendet und ihn auf etwa 4 Minuten gedrückt hat. Dieser Post erzählt die ganze Geschichte, mit Zahlen, Abwägungen und jedem Fehler, den ich unterwegs gemacht habe.

Warum der Aufwand? Coolify baut deine App auf demselben Server, auf dem sie läuft. Mein Server hat 2 vCPUs und 8 GB RAM und trägt mehr als eine App. Ein Next.js-Build brauchte dort etwa 3,3 GB RAM und über 20 Minuten lang fast die ganze CPU. In der Zeit ist einer anderen App auf dem Server der Speicher ausgegangen und sie hat 503er ausgeliefert. Die Lösung ist schnell gesagt: woanders bauen und dem Server ein fertiges Image geben.

![Diagramm, vorher und nachher. Vorher: Ein git push lässt Coolify auf dem Produktions-VPS next build ausführen, das über 20 Minuten lang etwa 3,3 GB RAM braucht; eine andere App auf demselben VPS bekommt zu wenig Ressourcen und ihr Healthcheck liefert einen 503. Nachher: npm run deploy baut auf dem Mac mit Colima oder auf einer Linux-Kiste zu Hause ein linux/amd64-Image, schiebt es mit Commit-Tag und latest in eine private GHCR-Registry und ruft die Coolify-API auf; der VPS zieht das Image und tauscht den Container erst aus, wenn der neue gesund ist, ohne Build auf dem VPS.](https://cdn.prosamik.com/blogs/colima-docker-mac-build-nextjs-images/build-before-after-20261205.svg)

## Kurze Antwort

1. Schreib ein Multi-Stage-Dockerfile für deine Next.js-App und bau es mit `docker build --platform linux/amd64`, denn die meisten VPS sind x86_64.
2. Installier auf einem Apple-Silicon-Mac Colima und starte es mit Rosetta: `colima start --vm-type vz --vz-rosetta --cpu 8 --memory 16`. Es läuft auf derselben Docker-Engine wie Docker Desktop, ohne App und ohne Icon in der Menüleiste.
3. Emuliere nicht den ganzen Build: Nimm `FROM --platform=$BUILDPLATFORM` für die Install- und Build-Stages, dann ist nur die Runtime-Stage x86. Auf meinem Mac ging der Build damit von etwa 8 Minuten auf 4.
4. Schieb das Image in eine Registry. GHCR ist kostenlos und kann privat sein; melde den Server mit einem Token an, der nur `read:packages` hat.
5. Nimm in Coolify den Build Pack **Docker Image**, schalte Deploy on Push aus und löse Deploys über die API aus (`POST /api/v1/deploy`).
6. Begrenze die Next.js-Build-Worker (`experimental.cpus`) auf das, was der Speicher deiner Docker-VM hergibt, sonst bricht der Build mit `cannot allocate memory` ab.

## Womit ich arbeite

- **Produktion:** ein VPS mit 2 vCPUs und 8 GB RAM, x86_64, auf dem Coolify ein paar Next.js-Apps betreibt.
- **Die App in diesem Post:** diese Website, eine Next.js-App, die beim Build etwa 4.800 Seiten vorrendert (Blogposts in 10 Sprachen).
- **Build-Rechner 1:** ein alter Intel-MacBook-Air zu Hause mit Ubuntu: x86_64, 4 Kerne, 7,3 GB RAM.
- **Build-Rechner 2:** mein Alltags-Mac, Apple Silicon (arm64), 24 GB RAM.

Sind deine Zahlen andere, bleiben die Schritte gleich. Der Speicher-Abschnitt in [meinem Post zu Next.js-Memory-Limits](/blogs/nextjs-memory-limits-vps-coolify) erklärt, warum Builds so viel mehr RAM brauchen als die laufende App.

## Schritt 1: auf einer Linux-Kiste zu Hause bauen

Am einfachsten baut man auf einem Rechner mit derselben CPU-Architektur wie der Server. Der alte Laptop ist wie mein VPS x86_64, also läuft ein dort gebautes Image unverändert auf dem Server.

Das Deploy-Skript auf meinem Mac macht Folgendes:

1. Es schickt den Arbeitsstand per SSH an die Kiste (`git ls-files` in `tar` gepiped), damit `node_modules`, `.next` und `.env`-Dateien zu Hause bleiben.
2. Es schickt die Env-Datei für den Build separat und bindet sie als BuildKit-Secret ein, damit sie nie in einem Image-Layer landet.
3. Es führt `docker build` aus, pusht zwei Tags (den Commit und `latest`) und ruft die Coolify-API auf.

Das Dockerfile ist ein normales Multi-Stage-Setup für Next.js. Wichtig ist die Build-Stage:

```dockerfile
FROM node:22-bookworm-slim AS build
WORKDIR /app
ARG NEXT_BUILD_CPUS=2
ENV NEXT_BUILD_CPUS=$NEXT_BUILD_CPUS
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Server-side env for the build only: mounted, never copied into a layer.
RUN --mount=type=secret,id=buildenv,target=/app/.env.production,required=false \
    npm run build && npm prune --omit=dev --no-audit --no-fund
```

Und der Build-Befehl:

```bash
docker build --secret id=buildenv,src=.env.build \
  --build-arg NEXT_BUILD_CPUS=3 \
  -t ghcr.io/<you>/<app>:<commit> -t ghcr.io/<you>/<app>:latest .
```

`NEXT_BUILD_CPUS` speist `experimental.cpus` in `next.config.ts` und legt fest, wie viele Worker Seiten vorrendern. Jeder hält eine eigene Kopie der App im Speicher, deshalb entscheidet diese Zahl, ob ein Build passt:

```ts
experimental: {
  cpus: Number(process.env.NEXT_BUILD_CPUS) || 2,
},
```

Ergebnis: etwa **25 Minuten** pro Build (17,5 davon fürs Vorrendern mit 3 Workern), dazu etwa 4 Minuten, um das Image von zu Hause hochzuladen. Langsam, aber der VPS blieb ruhig, und genau darum ging es.

Der Haken: Der Laptop muss an und erreichbar sein. Mein Skript probiert ihn erst im lokalen Netz und dann über einen Cloudflare Tunnel, weil der `.local`-Hostname nur über mDNS aufgelöst wird und das zwischen meinem Kabel- und meinem WLAN-Netz nicht ankam. Das hat mich dazu gebracht, mir den schnelleren Rechner auf meinem Schreibtisch anzusehen.

## Schritt 2: das Mac-Problem, ARM gegen x86

Mein Mac ist Apple Silicon, also arm64. Mein VPS ist x86_64. Daraus entstehen zwei getrennte Probleme:

1. **macOS kann Linux-Container gar nicht ausführen.** Container teilen sich den Kernel des Hosts, und macOS hat keinen Linux-Kernel. Jedes Docker-Tool auf dem Mac startet eine kleine virtuelle Linux-Maschine und lässt die Container darin laufen.
2. **Diese VM ist ebenfalls arm64.** Ein einfaches `docker build` auf dem Mac erzeugt ein arm64-Image. Auf einem x86-Server schlägt es mit `exec format error` fehl. Die Architektur des Servers musst du mit `docker build --platform linux/amd64` anfordern.

Die VM muss also x86_64-Code ausführen. Dafür gibt es zwei Wege:

- **QEMU-Emulation** übersetzt jede Instruktion in Software. Sie läuft überall, ist aber um ein Vielfaches langsamer, und ein großer Next.js-Build kann Stunden dauern oder ohne Speicher dastehen.
- **Rosetta**, Apples x86-Übersetzer, kann über das Virtualization.framework von Apple in einer Linux-VM laufen. Das ist deutlich schneller. Docker Desktop und Colima können beide Rosetta nutzen.

Es gibt noch eine dritte Möglichkeit, die ich als Letzte gefunden habe: den Großteil des Builds gar nicht als x86 laufen lassen. Das ist Schritt 5.

![Diagramm, wie ein Apple-Silicon-Mac ein x86-Linux-Image baut: macOS auf arm64 hat keinen Linux-Kernel, also startet Apples Virtualization.framework eine arm64-Linux-VM mit der Docker-Engine, von Colima (über Lima) oder Docker Desktop. Die Build-Stages (npm ci, next build) nutzen FROM --platform=$BUILDPLATFORM und laufen nativ auf arm64, ohne Emulation. Nur die Runtime-Stage (node_modules für Produktion, next start) ist linux/amd64 und läuft über Rosetta. Vorher lief der ganze Build unter Rosetta: Das Pre-Rendering dauerte 6,5 Minuten und Google-Fonts-Downloads liefen zufällig in Timeouts. Nachher: Pre-Rendering unter 2 Minuten, der ganze Build etwa 4 Minuten, keine Font-Timeouts. Das Ergebnis ist ein linux/amd64-Image, das unverändert auf einem x86-VPS läuft, weil die .next-Ausgabe reines JavaScript ist.](https://cdn.prosamik.com/blogs/colima-docker-mac-build-nextjs-images/mac-virtualization-layers-20261205b.svg)

## Schritt 3: Docker Desktop

Docker Desktop war der naheliegende erste Versuch: `brew install --cask docker-desktop`, starten, bauen. Rosetta ist auf Apple Silicon standardmäßig an.

Es hat funktioniert, aber zwei Dinge sind vorher schiefgegangen:

1. **Der Build starb bei Seite 625 von 4.803** mit `failed to receive status: rpc error: code = Unavailable desc = error reading from server: EOF`. Die Meldung sagt nichts von Speicher, aber genau das war es: Die VM hatte nur 3,8 GB (alte Einstellungen einer früheren Installation), die Next.js-Worker haben sie gefüllt und die Docker-Engine in der VM wurde beendet. Nachdem ich den Speicher unter Settings > Resources auf 15 GB erhöht hatte, lief derselbe Build durch.
2. **Ich konnte die Einstellungen nicht per Skript ändern.** Docker Desktop legt sie in einer Datei unter `~/Library/Group Containers/` ab, die macOS schützt. Im Terminal scheitert das Lesen mit `Operation not permitted`. Speicher, Rosetta und "Beim Login starten" sind Klicks in der App.

Mit 15 GB und 3 Workern dauerte das Vorrendern **9,6 Minuten** und der ganze Build etwa **11 Minuten**, mehr als doppelt so schnell wie der Laptop, obwohl jede Instruktion durch Rosetta läuft.

Was mir nicht gefallen hat: Das Wal-Icon sitzt die ganze Zeit in der Menüleiste, solange Docker Desktop läuft, und will beim Login starten. Ich brauche Docker nur ein paar Minuten pro Deploy. `docker desktop start` und `docker desktop stop` gibt es, das Skript könnte es also starten und stoppen, aber es bleibt eine komplette Desktop-App für einen Hintergrundjob.

## Schritt 4: Colima, die Docker-Desktop-Alternative, bei der ich geblieben bin

[Colima](https://github.com/abiosoft/colima) ist ein kostenloses Open-Source-Tool für die Kommandozeile, das eine Linux-VM mit der Docker-Engine startet, gebaut auf [Lima](https://lima-vm.io/) (Linux-VMs für macOS). Es gibt keine App, kein Fenster und kein Icon in der Menüleiste. Du nutzt denselben `docker`-Befehl, dasselbe Dockerfile und denselben Registry-Login, und die Images kommen identisch heraus, weil darin dieselbe Engine läuft wie in Docker Desktop und auf deinem Linux-Server.

Was du nicht bekommst: das Dashboard von Docker Desktop, Extensions, Docker Scout und den Kubernetes-Schalter. Ein Build-Skript braucht nichts davon.

Setup:

```bash
brew install colima docker docker-buildx docker-credential-helper
colima start --vm-type vz --vz-rosetta --arch aarch64 --cpu 8 --memory 16 --disk 60
docker run --rm --platform linux/amd64 alpine uname -m   # prints x86_64
colima stop
```

`--vm-type vz` nutzt Apples Virtualization.framework, `--vz-rosetta` schaltet Rosetta für x86-Images ein, und die Einstellungen sind einfach Flags, also kann ein Skript sie setzen. Der erste `colima start` legt die VM an, spätere Starts nutzen sie weiter.

In meinem Deploy-Skript startet der Mac-Build die VM, baut und stoppt sie wieder, auch wenn der Build fehlschlägt:

```bash
start_vm() {
  docker info >/dev/null 2>&1 && return    # already running: leave it alone
  colima start --vm-type vz --vz-rosetta --arch aarch64 --cpu 8 --memory 16 --disk 60
  STARTED_VM=1
}
stop_vm() { [ "${STARTED_VM:-}" = 1 ] && colima stop; }
trap stop_vm EXIT
```

### Den Speicherplatz nach jedem Deploy freigeben

Das Stoppen der VM gibt ihren Arbeitsspeicher zurück, nicht ihren Speicherplatz. Dockers Build-Cache liegt in der Disk-Datei der VM, und an einem Abend mit drei Deploys wuchs diese Datei auf 24 GB, und auf meinem Mac waren nur noch 10 GB frei. Nach dem Push liegen die Images in GHCR, lokal wird also nichts mehr gebraucht. Das Skript räumt jetzt direkt nach dem Push auf:

```bash
free_disk() {
  docker builder prune -af          # the build cache
  docker image prune -af            # local images, already in GHCR
  colima ssh -- sudo fstrim -a      # give the freed blocks back to macOS
}
docker push "$IMAGE:$TAG" && docker push "$IMAGE:latest"
free_disk
stop_vm
```

Die letzte Zeile ist wichtig. Dateien in der VM zu löschen verkleinert die Disk-Datei auf dem Mac nicht: Die VM muss macOS mitteilen, welche Blöcke frei sind. Mit `fstrim /` blieb die Datei bei 21 GB, weil Dockers Daten auf einem anderen Mount in der VM liegen. `fstrim -a` trimmt jeden Mount, und die Datei schrumpfte von 21 GB auf 2,2 GB.

Der Preis dafür: Der nächste Deploy baut ohne Cache. Bei einer größeren Next.js-App, die ich genauso deploye, sind das etwa 21 statt 14 Minuten. Ich habe mich für den freien Speicherplatz entschieden. Wenn du viele Male am Tag deployst, behalte stattdessen einen Teil des Caches: `docker builder prune -af --keep-storage 10GB`.

### Colima-Build-Zeiten

Das sind die Zeiten mit dem ganzen Build unter Rosetta. Schritt 5 halbiert sie.

| Setup | Worker | Vorrendern | Gesamter Build |
| --- | --- | --- | --- |
| Colima, 12 GB | 3 | 13,4 Min. | etwa 14 Min. |
| Colima, 16 GB | 4 | 6,6 Min. | 8 Min. 22 Sek. |
| Colima, 16 GB | 8 | 9,5 Min. | etwa 11 Min. |

Mehr Worker sind nicht schneller: Mit 8 konkurrieren die Worker, der Haupt-Prozess von Next.js und Rosetta um die 8 CPUs der VM, und das Pre-Rendering dauerte 9,5 Minuten statt 6,6. Vier ist auf diesem Mac der Sweet Spot.

Mit 16 GB und 4 Workern dauerte ein kompletter Deploy (Build, Upload zu GHCR, Coolify-Austausch) etwa **12 Minuten**. Auf dem Laptop zu Hause waren es etwa 30, und auf dem VPS selbst über 20 Minuten, während die andere App ausfiel. Während des Builds belegt die VM 16 der 24 GB meines Macs; gestoppt braucht sie nichts.

## Schritt 5: hör auf, den Build mit $BUILDPLATFORM zu emulieren

Colima lief, aber alle paar Builds scheiterte einer in der ersten Minute:

```
There was an issue establishing a connection while requesting https://fonts.gstatic.com/s/...woff2
Error: Module not found: Can't resolve '@vercel/turbopack-next/internal/font/google/font'
```

`next/font/google` lädt die Schriftdateien während des Builds herunter, und meine Seite lädt fünf Handschrift-Fonts, darunter japanische, chinesische und koreanische, die Google in Hunderte kleine Dateien aufteilt. Zuerst habe ich das Netzwerk der VM verdächtigt, aber es hat jeden Test bestanden: 300 parallele Downloads genau dieser Dateien klappten in einem normalen Container und in einem `docker build`-Schritt, dreimal hintereinander. Langsam war der Downloader selbst. Er läuft im nativen Binary von Turbopack, und auf dem Mac war dieses Binary x86-Code, der über Rosetta lief, und kam deshalb manchmal in ein Timeout.

Die richtige Lösung ist, den Build gar nicht als x86 laufen zu lassen. Ein Multi-Stage-Dockerfile kann einige Stages auf der CPU der eigenen Maschine ausführen und nur die letzte auf der Ziel-CPU. Docker übergibt `$BUILDPLATFORM` (die Maschine, auf der du baust) an jeden Build:

```dockerfile
# Install and build on the build machine's own CPU: native arm64 on a Mac, amd64 on an x86 box.
FROM --platform=$BUILDPLATFORM node:22-bookworm-slim AS deps
# ...npm ci...

FROM --platform=$BUILDPLATFORM node:22-bookworm-slim AS build
# ...COPY, npm run build...

# Production dependencies and the runtime stay on the target platform (linux/amd64).
FROM node:22-bookworm-slim AS prod-deps
# ...npm ci --omit=dev...

FROM node:22-bookworm-slim AS runtime
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=build --exclude=node_modules --exclude=.next/cache /app ./
```

Das ist unbedenklich, weil die `.next`-Ausgabe reines JavaScript und statische Dateien sind, die auf jeder CPU laufen. Der einzige CPU-abhängige Teil einer Next.js-App ist `node_modules` (native Pakete wie `sharp`), und die Runtime holt sich diese aus `prod-deps`, installiert für amd64. Auf der x86-Build-Kiste ändert sich nichts, denn dort ist `$BUILDPLATFORM` schon amd64.

Ich habe das Ergebnis vor dem Deploy geprüft: `docker image inspect` meldet `amd64`, `node -p process.arch` im Container gibt `x64` aus, und die Startseite, der Blog und dieser Post in drei Sprachen lieferten 200.

| Colima, 16 GB, 4 Worker | Pre-Rendering | Gesamter Build |
| --- | --- | --- |
| Ganzer Build unter Rosetta | 6,6 Min. | 8 Min. 22 Sek. |
| Native Build-Stages (`$BUILDPLATFORM`) | **unter 2 Min.** (116 Sek.) | **4 Min. 6 Sek.** |

Der Code kompiliert in 8 Sekunden statt in 13 bis 21, und die Font-Fehler sind weg. Ein kompletter Deploy vom Mac dauert jetzt etwa 7 bis 8 Minuten, und das meiste davon ist der Upload des Images von zu Hause.

## Colima vs Docker Desktop vs Linux-Kiste

| | Linux-Kiste zu Hause | Docker Desktop | Colima |
| --- | --- | --- | --- |
| Baut x86-Images | Nativ | Rosetta (nur die Runtime-Stage mit `$BUILDPLATFORM`) | Wie Docker Desktop |
| Gesamter Build (diese Seite) | ~25 Min. | ~11 Min. (15 GB, ganzer Build unter Rosetta) | ~4 Min. (16 GB, native Build-Stages) |
| GUI oder Menüleisten-Icon | Keins | Ja, solange es läuft | Keins |
| Einstellungen per Skript | Ja | Nein (geschützte Datei) | Ja (Flags) |
| Muss an und erreichbar sein | Ja | Nein | Nein |
| Nutzt den RAM deines Macs | Nein | Ja, solange es läuft | Ja, solange es läuft |
| Preis | Hardware, die du schon hast | Kostenlos für private und kleine Unternehmen | Kostenlos, Open Source |

**OrbStack** ist die andere beliebte Docker-Desktop-Alternative (und "orbstack vs docker desktop" wird oft gesucht). Es ist eine schicke, schnelle Mac-App mit Rosetta-Unterstützung, kostenlos für den privaten Gebrauch. Ich habe es nicht getestet, weil ich gar keine GUI wollte, und genau das liefert mir Colima.

## Wie Coolify dazupasst

Coolify kann ein fertiges Image starten, statt aus Git zu bauen. Vier Dinge sind einzurichten, und jedes hat mich einen fehlgeschlagenen Versuch gekostet.

**1. Ein privates Image braucht einen Registry-Login auf dem Server.** Mein GHCR-Paket ist privat, deshalb ist Coolifys Pull gescheitert, bis der Server angemeldet war. Nimm einen GitHub-Token nur mit `read:packages` und melde dich als der User an, unter dem Docker für Coolify läuft, bei einer Standardinstallation also root:

```bash
sudo docker login ghcr.io -u <github-user> --password-stdin < token.txt
```

Mein erster Versuch als normaler User scheiterte mit `error saving credentials: ... permission denied`, weil der `~/.docker`-Ordner dieses Users root gehörte. Die Build-Maschine braucht zum Pushen einen eigenen Token mit `write:packages`.

**2. Den Build Pack kann man bei einer bestehenden App nicht umstellen.** Ich wollte meine App über die Coolify-API von Railpack auf Docker Image umstellen und bekam `The selected build pack is invalid`. Eine neue Docker-Image-App anzulegen und die Domains umzuziehen funktioniert, kostet aber eine Minute Downtime und das Kopieren jeder Env-Variable. Ich habe die Einstellung stattdessen in Coolifys eigener Datenbank geändert, nachdem ich die Zeile gesichert hatte. Das funktioniert, ist aber ein direkter Eingriff in eine Produktionsdatenbank: Mach das nur, wenn du es auch wieder rückgängig machen kannst.

**3. Coolifys Healthcheck braucht curl im Container.** Er führt `curl` (oder `wget`) in deinem Container aus. Die `node:*-slim`-Images haben keins von beiden, also würde jeder Deploy als unhealthy markiert und zurückgerollt. Füg der Runtime-Stage eine Zeile hinzu:

```dockerfile
RUN apt-get update && apt-get install -y --no-install-recommends curl && rm -rf /var/lib/apt/lists/*
```

**4. Deploy per API auslösen und Deploy on Push ausschalten.** Sonst startet jeder `git push` einen Deploy. Der Deploy-Endpoint nimmt jetzt POST; ein GET liefert `405` mit `This endpoint has changed to a POST request.`:

```bash
curl -X POST -H "Authorization: Bearer $COOLIFY_TOKEN" \
  "https://<your-coolify>/api/v1/deploy?uuid=<app-uuid>&force=false"
```

Der Token braucht nur die Berechtigung **deploy**. Ich halte ihn in der gitignorierten `.env` des Projekts, und `.env.example` dokumentiert die Variable mit einem Platzhalter.

## Die Reihenfolge im Deploy-Skript

`npm run deploy` wählt, wo gebaut wird, und Coolify baut nie:

![Diagramm dessen, was npm run deploy macht: Läuft Colima oder Docker Desktop auf diesem Mac, wird auf dem Mac gebaut (VM starten, linux/amd64 bauen, bei einem Fehler einmal wiederholen, pushen, VM stoppen). Wenn nicht, wird erst die Linux-Kiste zu Hause im LAN probiert, dann über einen Cloudflare Tunnel, und dort gebaut (Source senden, bauen, pushen, aufräumen). Klappt beides nicht, bricht das Skript mit einem Fehler ab und die Seite behält das aktuelle Image. Beide Builds enden mit einem Coolify-API-Deploy: Der VPS zieht latest und tauscht den Container aus, wenn er gesund ist. Coolify baut nie; ein git push sichert nur den Code.](https://cdn.prosamik.com/blogs/colima-docker-mac-build-nextjs-images/deploy-build-host-flow-20261205.svg)

`BUILD_HOST=<host>` erzwingt die Linux-Kiste, was ich nutze, solange der Mac mit Aufnahmen beschäftigt ist. Wenn alles fehlschlägt, geht nichts verloren: Die Live-Seite behält das Image, das sie schon hat. Für ein Rollback setzt du in Coolify den Image-Tag auf einen älteren Commit-Tag und deployst neu.

## Fehler, die ich gemacht habe, und die Fixes

| Was passiert ist | Ursache | Fix |
| --- | --- | --- |
| Eine andere App auf dem VPS lieferte bei jedem Deploy 503er | `next build` auf dem 8-GB-Server brauchte über 20 Minuten etwa 3,3 GB und fast die ganze CPU | Woanders bauen, ein Image ziehen |
| Erster Build schlug fehl: `Google OAuth is not configured` | Der Build braucht serverseitige Env-Variablen, die nur Coolify hatte | `.env.build` als BuildKit-Secret eingebunden |
| Das Image bestand aus einem 3-GB-Layer, also lud jeder Push 3 GB hoch | Abhängigkeiten und App im selben `COPY` | Eigene Stage für Production-Dependencies, `COPY --exclude=node_modules --exclude=.next/cache`: zwei Layer mit 649 MB und 1,1 GB, zusammen 2,7 GB |
| `ssh` zur Kiste zu Hause scheiterte | Der `.local`-Name wird nur über mDNS aufgelöst | Fallback auf einen Cloudflare Tunnel |
| Mac-Build starb mit `error reading from server: EOF` | Docker-VM ohne Speicher (3,8 GB) | Mehr VM-Speicher; Worker begrenzen |
| Docker-Desktop-Einstellungen ließen sich im Terminal nicht ändern | macOS schützt die Einstellungsdatei | Colima: Einstellungen sind Flags |
| Ein Test-Build einer größeren App starb bei `Collecting page data using 7 workers` mit `cannot allocate memory` | Next.js startet einen Worker pro CPU minus eins; bei 8 CPUs waren das 7 Kopien eines großen Server-Bundles | `experimental.cpus` begrenzen (2 Worker passten in 12 GB) |
| Zufällige Mac-Builds schlugen fehl: Die Google-Fonts-Downloads endeten mit "issue establishing a connection" | Der ganze `next build` lief als x86 unter Rosetta, und der Font-Downloader von Turbopack kam in ein Timeout. Das VM-Netzwerk war in Ordnung: 300 parallele Downloads klappten in einem Container und in einem Build-Schritt | `FROM --platform=$BUILDPLATFORM` für die Install- und Build-Stages, dann ist nur die Runtime-Stage x86. Ein Aufwärm-Container und ein Retry halfen nur manchmal |
| `colima delete` gab fast keinen Speicherplatz frei | Colima behält die Daten-Disk standardmäßig | `colima delete --data` |
| Die Colima-Disk blieb nach dem Leeren des Build-Caches bei 21 GB | Die Disk-Datei der VM schrumpft nur, wenn die VM sie trimmt, und `fstrim /` hat Dockers Daten-Mount übersprungen | `colima ssh -- sudo fstrim -a` nach dem Prune: von 21 GB auf 2,2 GB |
| Nach der Deinstallation von Docker Desktop gingen die Registry-Logins kaputt | `credsStore: desktop` zeigt auf einen Helper, der mit Docker Desktop kommt | `brew install docker-credential-helper`, `"credsStore": "osxkeychain"` setzen, neu anmelden |
| Der Deploy-Schritt lieferte 405 | Coolifys Deploy-Endpoint ist jetzt POST | `curl -X POST` |

## Vor- und Nachteile, auf dem Mac zu bauen

**Vorteile**

- Schnell: etwa 4 Minuten für einen Build, der auf dem Laptop zu Hause 25 und auf dem VPS über 20 gedauert hat.
- Der VPS zieht und startet nur Images, also kann ein Deploy die anderen Apps nicht aushungern.
- Keine GitHub-Actions-Minuten und keine zusätzliche Maschine, die laufen muss.
- Jeder Build hat einen Commit-Tag, ein Rollback heißt also einfach, einen älteren Tag zu wählen.

**Nachteile**

- Der Mac ist in diesen Minuten ausgelastet: Lüfter und 16 GB RAM.
- Speicherplatz: Die VM-Disk und der Build-Cache brauchen Platz. Mein freier Platz ging nach dem Test einer zweiten, größeren App von 46 GB auf 11 GB zurück. Jetzt löscht das Skript nach jedem Push den Cache und die Images und trimmt die VM, sodass sie bei etwa 2 GB bleibt; der Preis ist ein Build ohne Cache beim nächsten Mal.
- Einen 1-GB-Layer von einer Heimverbindung hochzuladen dauert ein paar Minuten.
- Die Pipeline gehört dir: Ändern Coolify oder GHCR etwas (wie den POST-Endpoint), muss das Skript repariert werden.

## Erst eine größere App testen

Bevor ich eine zweite App auf dieses Setup umgezogen habe, habe ich sie einmal auf Colima gebaut. Zwei Lektionen:

1. **Behalte die Worker-Zahl im Blick.** Next.js nutzt für Page Data und Vorrendern einen Worker pro CPU minus eins. Der VPS hat 2 CPUs, also lief dort immer nur 1 Worker. Die Mac-VM hatte 8, hat 7 gestartet und ist ohne Speicher dagestanden. Mit 2 Workern dauerte der Build 14 Minuten; der VPS braucht etwa 40.
2. **Prüf, was dein Build außer Bauen noch macht.** Diese App führt während `docker build` Datenbank-Migrationen aus und veröffentlicht statische Assets auf einem CDN. Ein Test-Build mit Produktionseinstellungen hätte die Produktion verändert. Ich habe mit der Development-`.env` und abgeschaltetem CDN-Upload getestet, dann das Image lokal gestartet und seinen Health-Endpoint und die Seiten geprüft.

## Häufige Fragen

### Ist Colima dasselbe wie Docker?
Colima betreibt dieselbe Docker-Engine (`dockerd`) in einer Linux-VM, also funktionieren der `docker`-Befehl, Dockerfiles, buildx und Registry-Logins genauso, und die Images sind identisch. Es lässt die Desktop-App um die Engine weg: das Dashboard, die Extensions und das Menüleisten-Icon.

### Colima vs Docker Desktop: Was sollte ich nehmen?
Willst du eine GUI, Extensions oder Kubernetes auf Knopfdruck, nimm Docker Desktop. Nutzt du Docker im Terminal oder in Skripten, ist Colima leichter, hat kein Icon und seine Einstellungen sind Kommandozeilen-Flags. In meinen Builds war Colima mit 16 GB und nativen Build-Stages das schnellste der Setups, die ich probiert habe.

### Wie baue ich ein linux/amd64-Image auf einem M1-, M2- oder M3-Mac?
Starte Docker in einer VM mit Rosetta (Colima: `--vz-rosetta`; Docker Desktop: "Use Rosetta for x86_64/amd64 emulation") und bau mit `docker build --platform linux/amd64`. Ohne das Platform-Flag bekommst du ein arm64-Image, das auf einem x86-Server mit `exec format error` scheitert. Noch schneller: Lass die Install- und Build-Stages mit `FROM --platform=$BUILDPLATFORM` nativ laufen, dann führt Rosetta nur die kleine Runtime-Stage aus.

### Warum ist mein Docker-Build mit "error reading from server: EOF" gescheitert?
Meistens ist der Docker-VM der Speicher ausgegangen und die Engine wurde mitten im Build beendet. Gib der VM mehr Speicher oder reduziere die Parallelität des Builds. Bei Next.js senkst du `experimental.cpus`.

### Wie gebe ich Speicherplatz frei, den Colima belegt?
Lösche den Build-Cache und die Images mit `docker builder prune -af` und `docker image prune -af` und führe dann `colima ssh -- sudo fstrim -a` aus, damit die VM den freigewordenen Platz an macOS zurückgibt. Ohne das Trimmen schrumpft die Disk-Datei auf dem Mac nicht. Um alles zu entfernen, löscht `colima delete --data` die VM und ihre Daten-Disk.

### Kann Coolify ein privates Image aus GHCR ziehen?
Ja. Melde das Docker des Servers mit einem Token mit `read:packages` bei `ghcr.io` an, und zwar als der User, unter dem Coolify Docker ausführt (bei einer Standardinstallation root), und nutze dann den Build Pack Docker Image mit deinem Image-Namen und Tag.

### Brauche ich weiterhin GitHub Actions?
Nein. Das Image wird auf deiner eigenen Maschine gebaut und direkt in die Registry gepusht. Ein `git push` sichert nur den Code.

## Nächste Schritte

Läuft deiner Next.js-App auf dem VPS selbst immer wieder der Speicher aus, lies [wie ich Memory-Limits für Next.js auf Coolify setze](/blogs/nextjs-memory-limits-vps-coolify) und [den Watchdog gegen Heap Out of Memory](/blogs/nextjs-heap-out-of-memory-coolify-watchdog). Scheitert ein Coolify-Deploy immer wieder am Healthcheck, behandelt [dieser Post zu Coolify-Healthchecks](/blogs/coolify-healthcheck-nextjs-docker-railpack) die häufigen Ursachen.
