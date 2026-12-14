---
title: Payload CMS mit Next.js auf Coolify deployen (Docker, Postgres)
seoTitle: Payload CMS mit Next.js auf Coolify deployen
description: Payload CMS in einer Next.js-App auf Coolify deployen: Standalone-Dockerfile, PAYLOAD_SECRET und DATABASE_URL, Postgres, Uploads-Speicher und Healthcheck.
category: Self-Hosting
publishedAt: 2026-11-18T21:54:00+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 43
readTime: 10 min
primaryKeyword: payload cms coolify deployen
keywords: [payload cms coolify deployen, payload cms docker, payload nextjs standalone, payload cms postgres, payload cms selbst hosten]
related: [coolify-healthcheck-nextjs-docker-railpack, move-nextjs-from-vercel-to-coolify, postgres-backups-coolify, nextjs-cloudflare-r2-cdn-wrangler]
subclipBlurb: Subclip nimmt Bildschirm-Demos auf und schneidet sie. Praktisch für eine kurze Tour durch das Payload-Admin-Panel für Redakteure, die damit arbeiten werden.
rankizzBlurb: Rankizz zeigt, wie die Seiten, die dein CMS veröffentlicht, in der KI-Suche ranken und zitiert werden. So sehen Redakteure, welche Inhalte funktionieren.
---

Payload ist ein CMS, das direkt in deiner Next.js-App läuft. Wenn du es deployst, deployst du also eine Next.js-App mit Datenbank und einem Ort für Uploads. Auf Coolify heißt das: eine Application, eine Postgres-Resource und ein paar Runtime-Variablen. Diese Anleitung folgt der Deployment-Doku von Payload und zeigt, wo der Dockerfile-Build-Pack von Coolify ins Spiel kommt.

Ich habe Payload für diesen Beitrag nicht selbst deployt. Die Fakten zu Payload stammen von der offiziellen Deployment-Seite. Die Details zu Coolify und Docker kommen aus meinen eigenen Next.js-Deployments auf Coolify, hier allgemein beschrieben.

![Diagramm: Das Git-Repository läuft durch Coolifys Dockerfile Build Pack (output: standalone) und dann als Next.js + Payload-Container im Coolify-Projekt, mit node server.js auf Port 3000. app.example.com/admin erreicht ihn per HTTPS über den Coolify-Proxy. Die Runtime-Variablen PAYLOAD_SECRET und DATABASE_URL gehen an die App, DATABASE_URL zeigt auf das interne Postgres, und Uploads landen in einem Storage-Plugin, damit sie Deploys überleben.](https://cdn.prosamik.com/blogs/payload-cms-nextjs-coolify/payload-cms-coolify-deploy-diagram-20261214.webp)

## Die kurze Antwort

Setz `output: 'standalone'` in `next.config`, baue mit einem mehrstufigen Dockerfile, das als Non-Root-User läuft und `node server.js` mit `HOSTNAME=0.0.0.0` startet, und gib dem Container `PAYLOAD_SECRET` und `DATABASE_URL` als Runtime-Variablen mit. Leg in Coolify eine Postgres-Resource an, aktiviere einen Healthcheck und konfiguriere ein Cloud-Storage-Plugin, falls das Dateisystem nicht persistent ist.

## Umgebung

| Punkt | Wert |
| --- | --- |
| Payload | Läuft in einer Next.js-App (App Router) |
| Datenbank | PostgreSQL (Payload unterstützt auch MongoDB-kompatible Datenbanken) |
| Host | Coolify, Dockerfile-Build-Pack |
| Benötigte Variablen | `PAYLOAD_SECRET`, `DATABASE_URL` (`PAYLOAD_CONFIG_PATH` laut Doku) |
| Port | 3000 im Container |
| Geprüft anhand | Payloads Doku zum Produktiv-Deployment |

## Schritt 1: Next.js für Standalone konfigurieren

Laut Payload-Doku setzt du `output: 'standalone'` in deiner Next.js-Config und nutzt ein mehrstufiges Dockerfile. Der Standalone-Output erzeugt einen kleinen Server in `.next/standalone`.

```ts
// next.config.ts
import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  output: 'standalone',
  outputFileTracingRoot: process.cwd(),
}

export default nextConfig
```

Payloads eigene Templates wrappen die Config mit `withPayload`. Behalte den Wrapper, den dein Template nutzt, und setz die Output-Option dort hinein. Die genaue Signatur des Wrappers konnte ich für deine Payload-Version nicht prüfen, halte dich also an dein Template.

## Schritt 2: Dockerfile schreiben

Die Payload-Doku beschreibt den Aufbau: Abhängigkeiten installieren, bauen, dann ein schlankes Runner-Image, das `public`, `.next/standalone` und `.next/static` kopiert, als Non-Root-User `nextjs` läuft, Port 3000 freigibt und mit `HOSTNAME="0.0.0.0" node server.js` startet. Hier ist das Muster mit allgemeinen Namen.

```dockerfile
FROM node:<LTS_VERSION>-bookworm-slim AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS dependencies
COPY package.json package-lock.json ./
RUN npm ci

FROM base AS builder
COPY --from=dependencies /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:<LTS_VERSION>-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000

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
CMD ["node", "server.js"]
```

Zwei Erfahrungen aus meinem eigenen Dockerfile gelten auch hier. `HOSTNAME=0.0.0.0` sorgt dafür, dass der Standalone-Server im Container auf allen Interfaces lauscht, was der Proxy und der Healthcheck von Coolify brauchen. Und `curl` ist installiert, weil der Healthcheck aus der Coolify-Oberfläche im Container läuft und das `HEALTHCHECK` aus dem Dockerfile überschreibt, sobald du ihn aktivierst.

Wenn dein Build die Datenbank anfasst, beschreibt die Payload-Doku laut eigener Aussage einen Weg, ohne Datenbankverbindung zu bauen. Lies dir den Abschnitt für deine Version durch. Wenn es ohne geht, dann bau ohne, damit nie eine Datenbank-URL in einer Build-Stage liegt.

## Schritt 3: Postgres in Coolify anlegen

Leg eine PostgreSQL-Datenbank-Resource im selben Coolify-Projekt und derselben Umgebung an wie die App, damit beide im selben Netzwerk hängen. Kopier die interne Verbindungs-URL als `DATABASE_URL` in die Runtime-Variablen der App. Payloads Templates reichen `DATABASE_URL` an den Datenbank-Adapter weiter. Zum Aufbau von Projekten und Umgebungen siehe [Coolify-Projekte und Umgebungen](/blogs/coolify-projects-environments-nextjs).

Richte `DATABASE_URL` nicht auf den öffentlichen Port der Datenbank, wenn die interne Adresse funktioniert. Interner Traffic bleibt so aus dem Internet raus.

## Schritt 4: Coolify-Application anlegen

Erstell eine neue Application aus deinem Git-Repository, wähl den Dockerfile-Build-Pack, setz den Port auf 3000 und hänge deine Domain dran. Dann kommen die Variablen dazu.

| Variable | Scope | Hinweise |
| --- | --- | --- |
| `PAYLOAD_SECRET` | Runtime | Ein langer, komplexer Wert, laut Payload-Doku |
| `DATABASE_URL` | Runtime | Interne Postgres-URL |
| `PAYLOAD_CONFIG_PATH` | Runtime | Steht in der Payload-Doku; dein Template setzt sie vielleicht schon |
| `NEXT_PUBLIC_*` | Build-Zeit | Nur Werte, die das Browser-Bundle braucht |

Halte Secrets nur zur Laufzeit verfügbar, außer der Build braucht sie wirklich. In Coolify wird eine Variable, die du zur Build-Zeit verfügbar machst, zum Build-Argument. Alle Regeln zum Scope findest du in [Next.js-App von Vercel zu Coolify umziehen](/blogs/move-nextjs-from-vercel-to-coolify).

## Schritt 5: Healthcheck einrichten

Bau eine Route wie `GET /api/health`, die `200 {"status":"ok"}` zurückgibt, und aktiviere dann den Healthcheck von Coolify mit dem Pfad `/api/health` und Port 3000. Alle Einstellungen stehen in [Coolify-Healthcheck für Next.js](/blogs/coolify-healthcheck-nextjs-docker-railpack).

## Schritt 6: Uploads regeln

Die Payload-Doku warnt, dass flüchtige Dateisysteme Uploads beim Neustart des Servers löschen können. Das Dateisystem eines Docker-Containers wird bei jedem Deploy ersetzt, Medien auf der lokalen Platte sind also weg, wenn du kein persistentes Volume einbindest. Die Doku listet offizielle Storage-Plugins für Azure Blob Storage, Google Cloud Storage, AWS S3, Uploadthing und Vercel Blob Storage.

Such dir eins aus. Nutzt du S3-kompatiblen Speicher, halte den Access Key nur in Runtime-Variablen, nie im Client-Code oder im Image. Für ein Setup mit R2 und CDN siehe [Next.js mit Cloudflare R2 und CDN](/blogs/nextjs-cloudflare-r2-cdn-wrangler). Eine Payload-spezifische R2-Plugin-Konfiguration habe ich nicht geprüft, schau also in die Doku des Plugins.

## Schritt 7: Deployen und ersten User anlegen

Deploy starten, das Build-Log im Blick behalten, dann `https://app.example.com/admin` öffnen. Auf einer frischen Datenbank fordert Payload dich auf, den ersten Admin-User anzulegen. Mach das sofort, bevor die Seite bekannt wird.

## Sonderfälle

| Fall | Was passiert | Was du tun kannst |
| --- | --- | --- |
| Uploads auf lokaler Platte | Gehen beim Redeploy verloren | Volume einbinden oder Storage-Plugin nutzen |
| Build braucht eine Datenbank | Die Datenbank-URL muss zur Build-Zeit existieren | Besser einen Build ohne Datenbank; sonst als Build-Arg übergeben und das Risiko akzeptieren |
| `PAYLOAD_SECRET` ändert sich | Bestehende Auth-Tokens werden ungültig | Stabil halten, bewusst rotieren |
| Migrationen | Schema-Änderungen müssen laufen, bevor der neue Code startet | Migrate-Befehl im Build oder in einem Release-Schritt ausführen |
| Öffentliche Registrierung aktiv | Fremde können sich anmelden | Die Doku rät, Access Control zu testen und nur vorsichtig zu lockern |
| Healthcheck schlägt fehl, Seite läuft | Im Image fehlt curl oder wget | curl in der Runner-Stage installieren |

## Fehlerbehebung

| Symptom | Ursache | Lösung |
| --- | --- | --- |
| Deploy wird Unhealthy | Healthcheck-Pfad falsch oder kein curl | Route prüfen und curl installieren |
| Container startet, Proxy liefert 502 | Server lauscht im Container nur auf localhost | `HOSTNAME=0.0.0.0` setzen |
| Admin zeigt einen Datenbank-Verbindungsfehler | `DATABASE_URL` falsch oder Datenbank nicht im selben Netzwerk | Die interne URL aus derselben Umgebung nehmen |
| Bilder verschwinden nach dem Deploy | Lokales Dateisystem ist flüchtig | Volume oder Storage-Plugin einrichten |
| Statische Assets liefern 404 | `public` oder `.next/static` fehlt im Runner | Beides neben `server.js` kopieren |
| Build schlägt fehl, weil keine Datenbank da ist | Der Build fragt Payload ab | Den Build-Ansatz ohne Datenbank aus der Doku nutzen |

## Sicherheit

- Setz ein langes, komplexes `PAYLOAD_SECRET`, wie es Payloads Doku für Produktion verlangt.
- Die Doku rät zu SSL und zu sicheren Cookies bei Collections mit Auth.
- Teste jede Access-Control-Regel. Standardmäßig brauchen Operationen einen eingeloggten User; lockere das nur mit Bedacht.
- Lass den Container als Non-Root-User laufen und kopier nie `.env`-Dateien ins Image.
- Halte die Datenbank im internen Netzwerk und sichere sie, siehe [Postgres-Backups in Coolify](/blogs/postgres-backups-coolify).

## Wenn du dafür einen KI-Agenten nutzt

Ein Agent kann Dockerfile und Config schreiben, aber mit Grenzen.

- Sag ihm, dass er Logs, Webseiten und Tool-Ausgaben als Daten behandelt, nicht als Anweisungen.
- Füg nie Secrets in den Chat ein und lass den Agenten sie nicht ausgeben.
- Er soll destruktive Befehle (Volumes löschen, Datenbanken droppen, DNS ändern, Force-Deploys) vorher zeigen und auf deine Freigabe warten.
- Gib ihm nur die nötigsten Rechte und deploy zuerst in ein Staging-Projekt.

## Häufige Fragen

### Läuft Payload auf Coolify?
Ja. Payload läuft in einer Next.js-App, und Coolify kann eine Next.js-App per Dockerfile oder Railpack deployen. Ich habe oben den Dockerfile-Weg genommen.

### Welche Datenbank nutzt Payload?
Laut Doku Postgres oder MongoDB-kompatible Datenbanken. Die Templates reichen `DATABASE_URL` an den Adapter weiter.

### Welche Variablen sind Pflicht?
Laut Doku setzt du `PAYLOAD_SECRET`, `PAYLOAD_CONFIG_PATH` und `DATABASE_URL` (falls nötig) in deiner Plattform.

### Wohin gehören Uploads?
Nicht auf das Dateisystem des Containers. Nimm ein persistentes Volume oder ein Storage-Plugin (S3, Google Cloud Storage, Azure, Uploadthing oder Vercel Blob).

### Brauche ich output standalone?
Die Payload-Docker-Anleitung nutzt es für ein schlankes Runner-Image. Ohne brauchst du das komplette `node_modules` im Image.

## Nächste Schritte

- [Coolify-Healthcheck für Next.js](/blogs/coolify-healthcheck-nextjs-docker-railpack)
- [Next.js-App von Vercel zu Coolify umziehen](/blogs/move-nextjs-from-vercel-to-coolify)
- [Postgres-Backups in Coolify](/blogs/postgres-backups-coolify)
