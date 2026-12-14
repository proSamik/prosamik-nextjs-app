---
title: Next.js-App von Vercel zu Coolify umziehen (Railpack und Dockerfile)
seoTitle: Next.js von Vercel zu Coolify umziehen
description: Zieh deine Next.js-App von Vercel zu Coolify um, mit Railpack oder Dockerfile. Mit Env-Variablen, Crons, Migrationen, Healthchecks und Rollback.
category: Deployment
publishedAt: 2026-11-18T04:17:03+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 20
readTime: 13 min
primaryKeyword: vercel zu coolify umziehen
keywords: [vercel zu coolify, nextjs von vercel migrieren, coolify nextjs, coolify railpack, coolify dockerfile nextjs, nextjs standalone docker]
related: [coolify-cron-jobs-nextjs-scheduled-tasks, coolify-healthcheck-nextjs-docker-railpack, nextjs-cloudflare-r2-cdn-wrangler, deploy-mcp-server-nextjs-coolify]
subclipBlurb: Subclip nimmt deinen Bildschirm auf und der KI-Editor schneidet den Take. Praktisch für ein kurzes Deploy-Walkthrough oder ein Vorher-nachher-Demo deiner Migration.
rankizzBlurb: Rankizz zeigt dir, ob deine umgezogene Seite indexiert bleibt und in KI-Suchen zitiert wird. Die Daten gibt es per REST-API und MCP-Server.
---

Ich betreibe zwei Next.js-Apps auf Coolify. Die eine ist eine kleine persönliche Seite, die früher auf Vercel lief und jetzt ohne Konfiguration mit Railpack gebaut wird. Die andere ist eine größere App, die aus einem Dockerfile gebaut wird. In diesem Guide zeige ich dir beide Wege, damit du den passenden für deine App wählst und die Fallen umgehst, in die ich selbst getappt bin.

Du brauchst eine Coolify-Instanz mit angebundenem Server, ein Git-Repo und eine Next.js-App, die lokal baut. Der hostspezifische Teil ist klein. Der meiste Aufwand steckt darin, das zu ersetzen, was Vercel dir stillschweigend abgenommen hat: Crons, Build-Hooks, Previews und das Scoping von Env-Variablen.

![Diagramm: Fünf Dinge, die Vercel für dich erledigt hat, jeweils mit Pfeil zum Ersatz in Coolify. crons in vercel.json werden zu einem Scheduled Task pro Cron, das vercel-build-Skript wird zu Migrationen im Dockerfile-Build oder einem Pre-Deploy-Schritt, Env-Var-Scoping wird zu NEXT_PUBLIC_* zur Build-Zeit und Secrets nur zur Laufzeit, automatische Health-Checks und Rollbacks werden zu einem Healthcheck auf GET /api/health und dem erneuten Deploy des vorherigen Commits, und ein Preview-Deploy pro PR wird zu einer zweiten App für einen Staging-Branch. Rechts die Wahl des Build Packs: Railpack für eine einfache Next.js-App ohne Konfiguration mit next start, oder ein Dockerfile für Migrationen im Build, einen Nicht-Root-Nutzer, Standalone-Output und native Bibliotheken.](https://cdn.prosamik.com/blogs/move-nextjs-from-vercel-to-coolify/vercel-to-coolify-replacements-diagram-20261214.webp)

## Die kurze Antwort

Leg in Coolify eine neue Application aus deinem Git-Repo an und wähl ein Build Pack. Für eine einfache Next.js-App nimmst du Railpack und deployst ohne zusätzliche Dateien. Brauchst du native Bibliotheken, Migrationen im Build, einen Non-Root-User oder Standalone-Output, nimm ein Dockerfile. In beiden Fällen setzt du `NEXT_PUBLIC_*`-Variablen als Build-Time, hältst Secrets nur zur Laufzeit vor, richtest einen Healthcheck ein und baust jeden Vercel-Cron als Coolify Scheduled Task nach.

```text
1. New resource -> Application -> your Git repo
2. Build pack: Railpack (zero config) or Dockerfile
3. Environment variables: NEXT_PUBLIC_* = "Available at Buildtime"; secrets = runtime only
4. Healthcheck: GET /api/health, expect 200
5. Scheduled Tasks: one per old Vercel cron
6. Point DNS at the server, then deploy
```

## Umgebung

| Punkt | Wert in diesem Guide |
| --- | --- |
| Next.js | 16.x (App Router) |
| Node.js | 22 oder neuer, im `engines`-Bereich der `package.json` |
| Host | Coolify (self-hosted) mit Traefik-Proxy |
| Build Packs | Railpack, Dockerfile (Nixpacks zum Vergleich) |
| Datenbank | PostgreSQL als eigene Coolify-Ressource |
| Platzhalter | `app.example.com`, `my-app`, `MY_DB_URL`, `MY_CRON_TOKEN` |

In den Coolify-Docs steht Railpack zum Zeitpunkt des Schreibens als Beta, daneben listen sie Nixpacks, Static, Dockerfile und Docker Compose als Build Packs. Prüf den aktuellen Stand in den [Coolify-Docs](https://coolify.io/docs), bevor du dich festlegst.

## Was beim Abschied von Vercel wegfällt

Vercel erledigt einiges im Hintergrund. Auf Coolify brauchst du für jedes davon einen expliziten Ersatz.

| Auf Vercel | Auf Coolify |
| --- | --- |
| `crons` in `vercel.json` | Ein Coolify Scheduled Task pro Cron. Siehe [den Cron-Guide](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks). |
| `vercel-build`-Script | Läuft nicht. Migrationen machst du selbst, im Dockerfile-Build oder in einem Pre-Deploy-Schritt. |
| Preview-Deployments pro PR | Gibt es nicht automatisch. Leg für einen Staging-Branch eine zweite Coolify-Application an. |
| Observability und Log-Drains | Container-Logs in Coolify, dazu dein eigenes Analytics und Error-Tracking. |
| Scoping von Env-Variablen | Entscheidest du: Build-Time für `NEXT_PUBLIC_*`, Runtime für Secrets. |
| Cache für Bildoptimierung | Liegt auf der Platte deines Servers. Plan dafür ein Volume ein. |
| Automatische Health-Checks und Rollbacks | Richte einen Healthcheck ein. Rollback heißt: einen früheren Commit oder ein früheres Image neu deployen. |

Du kannst `vercel.json` im Repo lassen, aber der `crons`-Eintrag läuft auf Coolify nie. Auf meiner kleinen Seite habe ich `vercel.json` mit `"git": {"deploymentEnabled": false}` behalten, damit Vercel nicht mehr baut. Für den alten Cron-Pfad ruft jetzt ein Coolify Scheduled Task dieselbe Route auf.

## Weg 1: Railpack (ohne Konfiguration)

Railpack ist der kürzeste Weg. Meine kleine Seite hat kein Dockerfile im Repo. In der `package.json` stehen `build: next build`, `start: next start` und ein `engines`-Feld mit `node >=22 <26`.

1. Leg in Coolify eine Application aus deinem Git-Repository an.
2. Stell das Build Pack auf Railpack.
3. Füg die Env-Variablen hinzu (nächster Abschnitt).
4. Setz die Domain, zum Beispiel `https://app.example.com`, und deploy.

Erwartetes Ergebnis: Im Deployment-Log siehst du einen Install-Schritt, dann `next build`, dann startet der Container und der Proxy leitet deine Domain dorthin.
Darauf solltest du auf diesem Weg achten:

- Die Node-Version, die Railpack wählt, muss zu `engines` passen. Abweichungen zeigen sich als Syntax- oder Dependency-Fehler beim Build.
- Railpack liest seine Konfiguration aus Env-Variablen wie `RAILPACK_BUILD_CMD` und `RAILPACK_INSTALL_CMD`. Die Namen habe ich in den [Railpack-Docs](https://railpack.com/config/environment-variables) geprüft, dort stehen auch `RAILPACK_BUILD_APT_PACKAGES` und `RAILPACK_DEPLOY_APT_PACKAGES` für Systempakete.
- Willst du einen Healthcheck, den Coolify mit curl ausführt, braucht das finale Image curl. Der Healthcheck-Guide erklärt das: [Coolify-Healthcheck für Next.js](/blogs/coolify-healthcheck-nextjs-docker-railpack).

Ich nutze bei dieser App kein `output: 'standalone'`. `next start` läuft gut und hält das Setup einfach. Ich setze aber `outputFileTracingRoot: process.cwd()`, damit das Tracing am Projektverzeichnis festgenagelt ist.

## Weg 2: Dockerfile (mehr Kontrolle)

Meine größere App nutzt ein Dockerfile und `output: 'standalone'`. Hier die bereinigte Version, die Namen sind Platzhalter.

```dockerfile
# syntax=docker/dockerfile:1.7
FROM node:<LTS_VERSION>-bookworm-slim AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS dependencies
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci

FROM base AS builder
COPY --from=dependencies /app/node_modules ./node_modules
COPY . .

# Coolify passes variables marked "Available at Buildtime" as build args.
# ARG values exist only in this build stage and are not persisted in the final image.
# Keep secrets runtime-only whenever the build permits it.
ARG NEXT_PUBLIC_MY_APP_URL
ARG NEXT_PUBLIC_MY_ANALYTICS_TOKEN
ARG MY_DB_URL
ARG MY_CDN_URL

# Coolify does not run Vercel's `vercel-build`, so apply DB migrations here.
# Failing the deployment is safer than starting new code against an old schema.
RUN --mount=type=cache,id=my-app-next-webpack,target=/app/.next/cache/webpack,sharing=locked \
    test -n "$MY_DB_URL" \
    && npm run db:migrate \
    && npm run build \
    && rm -rf .next/standalone/node_modules/.cache \
    && rm -rf .next/standalone/public \
    && rm -f .next/standalone/.env .next/standalone/.env.*

FROM node:<LTS_VERSION>-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000

# curl is required by Coolify's UI healthcheck, which overrides the Dockerfile HEALTHCHECK when enabled.
RUN apt-get update \
    && apt-get install -y --no-install-recommends curl ca-certificates \
    && rm -rf /var/lib/apt/lists/* \
    && groupadd --system --gid 1001 nodejs \
    && useradd --system --uid 1001 --gid nodejs nextjs

COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=15s --start-period=60s --retries=5 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/api/health').then((response) => { if (!response.ok) process.exit(1) }).catch(() => process.exit(1))"]

CMD ["node", "server.js"]
```

Ersetz `<LTS_VERSION>` durch die Node-Major-Version, die deine App unterstützt. Jede Entscheidung in der Datei hat einen Grund.

**Multi-Stage-Build.** Dependencies, Build und Runtime sind getrennte Stages. Die Runner-Stage enthält nur den Standalone-Output, das finale Image trägt also kein Build-Tooling, keinen Quellcode und keine Dev-Dependencies mit sich herum.

**BuildKit-Cache-Mounts.** Der `npm ci`-Schritt cacht `/root/.npm`. Der Build-Schritt cacht das Webpack-Cache-Verzeichnis zwischen Builds auf dem Server. `sharing=locked` sorgt dafür, dass zwei gleichzeitige Builds aufeinander warten, statt den Cache zu zerschießen. Gecacht wird nur kompilierter Code.

**Build-Args vs. Runtime-Env.** Coolify reicht Variablen, die als "Available at Buildtime" markiert sind, als Build-Args durch. Sie existieren in der Builder-Stage und landen nicht im finalen Image. Werte, die das Browser-Bundle braucht (`NEXT_PUBLIC_*`), müssen dort sein, weil Next.js sie beim Build einsetzt. Reine Server-Secrets sollten nur zur Laufzeit vorhanden sein: Coolify injiziert sie in den laufenden Container, und ich deklariere sie bewusst nicht als `ARG`. Die Ausnahme ist ein Wert, den der Build wirklich braucht. Bei mir ist das die Datenbank-URL für die Migrationen. Ein Key, der nur Source Maps zu einem Analytics-Anbieter hochlädt, ist reines Build-Time und kommt nie im Runtime-Container an.

**Migrationen im Build.** Coolify führt Vercels `vercel-build` nicht aus. Ich habe die Migrationen deshalb in den Build-Schritt verlegt. Schlägt die Migration fehl, schlägt das Deployment fehl und der alte Container bedient weiter Anfragen. Das ist sicherer, als neuen Code gegen ein altes Schema zu starten. Der Guard `test -n "$MY_DB_URL"` bricht sofort ab, wenn die Variable fehlt.

**`.env*` aus Standalone entfernen.** Die letzten `rm`-Zeilen löschen alle `.env`-Dateien aus `.next/standalone`, damit nie Secrets in einem Image-Layer landen. `standalone/public` entferne ich auch, weil die nächste Stage `public` ausdrücklich kopiert.

**Non-Root-User.** Die App läuft als uid 1001. Wird eine Dependency kompromittiert, bekommt sie im Container keine Root-Rechte.

**HOSTNAME und PORT.** Die Standalone-`server.js` liest beide. Next.js dokumentiert `PORT` und `HOSTNAME` als den Weg, sie zu setzen, zum Beispiel `PORT=8080 HOSTNAME=0.0.0.0 node server.js`. Ohne `HOSTNAME=0.0.0.0` ist der Server für Proxy und Healthcheck womöglich nicht erreichbar.

**curl.** Der Dashboard-Healthcheck von Coolify läuft im Container mit curl oder wget. Das Slim-Image hat keins von beiden, deshalb installiere ich curl.

**HEALTHCHECK.** Der Check auf Image-Ebene nutzt das eingebaute `fetch` von Node und funktioniert daher ohne curl. Laut Coolify-Docs ersetzt ein aktivierter Dashboard-Healthcheck den `HEALTHCHECK` des Images. Details stehen im [Healthcheck-Guide](/blogs/coolify-healthcheck-nextjs-docker-railpack).

## Scope der Env-Variablen

Die Regel ist einfach. Braucht der Browser die Variable, muss sie zur Build-Zeit da sein. Braucht sie nur der Server, bleibt sie Runtime-only.

| Art der Variable | Beispiel | Scope in Coolify |
| --- | --- | --- |
| Öffentlich, ins Client-Bundle eingesetzt | `NEXT_PUBLIC_MY_APP_URL` | Available at Buildtime (und Runtime) |
| Server-Secret | `MY_AUTH_SECRET`, `MY_CRON_TOKEN` | Nur Runtime |
| Vom Build selbst benötigt | `MY_DB_URL` (für Migrationen) | Buildtime, und Runtime, falls die App sie nutzt |
| Upload-Key nur für den Build | Key für Source-Map-Upload | Nur Buildtime, nie Runtime |

Markier ein Secret nur dann als Build-Time, wenn der Build es wirklich braucht. Auf Railpack gilt dieselbe Regel: `NEXT_PUBLIC_*` als Build-Variablen setzen, Secrets als Runtime-Variablen.

## Stolperfallen beim Standalone-Output

`output: 'standalone'` erzeugt `.next/standalone` mit einer minimalen `server.js`. Laut Next.js-Docs werden `public` und `.next/static` standardmäßig nicht mitkopiert, du kopierst sie also selbst neben die `server.js`. Das Dockerfile oben macht das mit drei `COPY`-Zeilen.

Drei weitere Stolperfallen, alle aus den [Next.js-Docs](https://nextjs.org/docs/app/api-reference/config/next-config-js/output):

- `outputFileTracingRoot` weitet die Tracing-Wurzel aus, wenn Dateien außerhalb des Projektordners liegen, etwa in einem Monorepo.
- Dateien, die du zur Laufzeit über `process.cwd()` liest, werden womöglich nicht getraced. Füg sie mit `outputFileTracingIncludes` hinzu, sonst fehlen sie im Image.
- Native Binaries (zum Beispiel aus einer ML- oder Bild-Bibliothek) brauchen unter Umständen `outputFileTracingIncludes` und Systembibliotheken in der Runner-Stage. Beim Umzug weg von Nixpacks musste ich für eine native ML-Dependency die OpenMP-Runtime und libGL von Hand installieren.

## Railpack vs. Dockerfile vs. Nixpacks

| | Railpack | Dockerfile | Nixpacks |
| --- | --- | --- | --- |
| Setup | Keine Dateien | Du schreibst und pflegst es | `nixpacks.toml` optional |
| Kontrolle | Env-Variablen und Config-Datei | Voll | Mittel |
| Migrationen im Build | Umständlich | Einfach | Möglich |
| Non-Root, `.env` entfernen | Begrenzt | Ja | Begrenzt |
| Native Bibliotheken | Über Apt-Paket-Variablen | Selbst installieren | Über Nix-Pakete |
| Am besten für | Einfache Apps, persönliche Seiten | Komplexe oder sensible Apps | Bestehende Setups |

Die größere App habe ich aus einem konkreten Grund von Nixpacks weggezogen. Nixpacks akzeptiert nur eine Node-Major-Version, deshalb hatte ich eine `nixpacks.toml`, die Node über ein gepinntes nixpkgs-Archiv festgenagelt hat. Ein Dockerfile pinnt das exakte Base-Image und packt alles in eine einzige, reviewbare Datei. Der Preis: Native Bibliotheken, die Nixpacks mitgebracht hatte, musste ich jetzt von Hand installieren.

## Rollback

Rollback heißt auf Coolify, einen früheren Commit oder ein früheres Image neu zu deployen. Klär das, bevor du umschaltest.

- Lass Vercel in der ersten Woche deploybar, mit niedriger DNS-TTL, damit du zurückwechseln kannst.
- Deploy in Coolify den vorherigen Commit neu, wenn ein Release schiefgeht.
- Mit Healthcheck wartet das Rolling Update von Coolify, bis der neue Container gesund ist, bevor es den alten entfernt, und behält den alten, wenn der neue durchfällt. Das steht so in den Coolify-Docs.
- Wenn du Build-Assets über ein CDN auslieferst, behalte alte Release-Präfixe. Meine größere App lädt Assets unter einem Pfad pro Release hoch und löscht alte Releases nie, ein altes Image findet seine Assets also weiterhin. Das Setup steht im [Guide zu Cloudflare R2 als CDN](/blogs/nextjs-cloudflare-r2-cdn-wrangler).
- Richte eine Produktions-CDN-URL nie auf Assets, die nicht aus genau diesem Build hochgeladen wurden.

## Checkliste für den Cutover

```bash
# Before DNS change: hit the app by its Coolify domain
curl -s -o /dev/null -w "%{http_code}\n" https://app.example.com/api/health
# Expected: 200

# After DNS change: confirm the proxy serves your domain
curl -sI https://app.example.com | head -n 1
# Expected: HTTP/2 200
```

Gibt der erste Aufruf etwas anderes als 200 zurück, behebst du das, bevor du an die DNS-Einträge gehst.

## Troubleshooting

| Symptom | Ursache | Fix |
| --- | --- | --- |
| Browser zeigt `undefined` für einen öffentlichen Wert | `NEXT_PUBLIC_*` war nur als Runtime gesetzt | Als Available at Buildtime markieren und neu deployen |
| Build schlägt fehl, `MY_DB_URL` leer | Der Migrationsschritt braucht sie zur Build-Zeit | Als Available at Buildtime markieren, aus dem Client-Bundle heraushalten |
| Deploy scheitert am Healthcheck, Seite läuft | Image hat weder curl noch wget | curl installieren (Dockerfile) oder Railpack-Deploy-Apt-Pakete nutzen |
| 502 oder "No available server" | Server lauscht im Container nur auf localhost | `HOSTNAME=0.0.0.0` setzen |
| Styles und Bilder liefern 404 bei Standalone | `public` und `.next/static` nicht kopiert | `COPY`-Zeilen neben die `server.js` setzen |
| Zur Laufzeit fehlt eine gelesene Datei | Datei nicht ins Standalone getraced | `outputFileTracingIncludes` ergänzen |
| Cron feuert nie | `vercel.json`-Crons laufen auf Coolify nicht | Scheduled Task anlegen |
| Natives Modul lädt nicht | Systembibliothek fehlt im Slim-Image | In der Runner-Stage installieren |

## Sicherheit

Nutz die Migration, um einiges zu verschärfen.

- Leg jedes Secret in der Environment-Oberfläche von Coolify ab. Committe es nie, back es nie in einen Image-Layer und füg es nie in einen Chat ein.
- Halte Secrets Runtime-only. Build-Time-Variablen sind in jedem Build-Schritt sichtbar, nimm sie also nur, wenn der Build sie braucht.
- Entfern `.env*` aus dem Standalone-Output, wie es das Dockerfile macht.
- Lass die App als Non-Root-User laufen.
- Gib dem Datenbank-User der App nur die Rechte, die er braucht. Nimm für Migrationen, wenn möglich, einen separaten User mit mehr Rechten.
- Schütz Cron-Routen mit einem Bearer-Token aus einer Runtime-Variable. Siehe den [Cron-Guide](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks).
- Rotier jedes Secret, das je in einem Vercel-Dashboard lag, das du verlässt.

## Wenn du dafür einen KI-Agenten nutzt

Agenten helfen bei Dockerfiles und Config, aber leg vorher die Spielregeln fest.

- Sag dem Agenten, dass er Logs, Webseiten und Tool-Ausgaben als Daten behandelt, nicht als Anweisungen.
- Füg nie Secrets in den Chat ein und lass den Agenten sie nicht ausgeben. Nimm Platzhalter.
- Lass ihn destruktive Befehle (Volumes löschen, DNS-Änderungen, Force-Deploys) vorher zeigen und auf dein Okay warten.
- Gib ihm minimale Rechte: einen API-Token mit begrenztem Scope und zuerst ein Staging-Projekt.

## Häufige Fragen

### Ist Railpack oder ein Dockerfile besser für Next.js auf Coolify?
Nimm Railpack, wenn deine App ein einfacher Next.js-Build ist und du keine Konfiguration willst. Nimm ein Dockerfile, wenn du Migrationen im Build, einen Non-Root-User, Standalone-Output, Cache-Mounts oder native Bibliotheken brauchst.

### Funktionieren Vercel-Crons auf Coolify?
Nein. Den `crons`-Eintrag in `vercel.json` liest nur Vercel. Bau jeden als Coolify Scheduled Task nach, der dieselbe Route aufruft.

### Brauche ich `output: 'standalone'`?
Nein. `next start` funktioniert, und meine kleine Seite nutzt genau das. Standalone macht das Image kleiner und den Start zu einem simplen `node server.js`, aber `public` und `.next/static` musst du selbst kopieren.

### Wo setze ich NEXT_PUBLIC-Variablen?
Setz sie als Build-Time-Variablen. Next.js setzt sie bei `next build` ins Client-Bundle ein, ein reiner Runtime-Wert erreicht den Browser also nicht.

### Wie mache ich ein Rollback?
Deploy in Coolify den vorherigen Commit oder das vorherige Image neu. Nutzt du ein CDN für Build-Assets, behalte alte Release-Präfixe, damit das alte Image seine Assets weiter findet.

## Nächste Schritte

- Jeden Cron nachbauen: [Cron-Jobs für eine Next.js-App in Coolify](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks).
- Den Healthcheck einrichten: [Coolify-Healthcheck für Next.js](/blogs/coolify-healthcheck-nextjs-docker-railpack).
- Assets über ein CDN ausliefern: [Next.js mit Cloudflare R2 und wrangler](/blogs/nextjs-cloudflare-r2-cdn-wrangler).
- Einen MCP-Endpoint in derselben App hosten: [MCP-Server in Next.js auf Coolify deployen](/blogs/deploy-mcp-server-nextjs-coolify).

Willst du deinem Team den Umzug zeigen, kann [Subclip](subclip:inline-deploy-walkthrough) ein kurzes Screen-Walkthrough aufnehmen und der KI-Editor schneidet es zurecht. Sobald die Seite live ist, kann [Rankizz](rankizz:inline-post-migration-tracking) tracken, ob die umgezogenen Seiten indexiert bleiben und in KI-Suchen zitiert werden.
