---
title: So hostest du Plunk selbst mit Amazon SES
seoTitle: Plunk selbst hosten mit Amazon SES (Docker-Setup)
description: Plunk mit Docker Compose und Amazon SES selbst hosten: Domains, Umgebungsvariablen, IAM, SNS-Webhooks, Sandbox verlassen und DNS-Checks.
category: Self-Hosting
publishedAt: 2026-11-18T21:37:02+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 40
readTime: 11 min
primaryKeyword: plunk selbst hosten
keywords: [plunk selbst hosten, plunk amazon ses, plunk docker compose, open source email plattform, ses sandbox verlassen]
related: [move-nextjs-from-vercel-to-coolify, coolify-cron-jobs-nextjs-scheduled-tasks, postgres-backups-coolify]
subclipBlurb: Subclip nimmt Bildschirm-Demos auf und schneidet sie. So hältst du die DNS- und SES-Schritte einmal fest und gibst einem Teammate ein sauberes Walkthrough.
rankizzBlurb: Rankizz zeigt dir, wie deine veröffentlichten Seiten ranken und ob KI-Suchen sie zitieren. Praktisch für eine Self-Hosting-Anleitung wie diese.
---

Plunk ist eine Open-Source-E-Mail-Plattform für Transaktionsmails, Kontakte, Segmente, Kampagnen und Automationen. Beim Self-Hosting betreibst du die App und ihre Datenbank selbst, den eigentlichen Versand übernimmt Amazon SES. Diese Anleitung geht das dokumentierte Setup durch: Docker Compose, die Umgebungsvariablen, die SES-Seite, DNS und die Sandbox.

Ich nutze Plunk-Tooling und habe einen Coolify-Server, will aber nicht so tun, als würde bei mir ein produktives selbst gehostetes Plunk laufen. Alles Folgende stammt aus der offiziellen Plunk-Self-Hosting-Doku und der AWS-SES-Dokumentation, abgerufen im November 2026. Plunk wird aktiv weiterentwickelt, also prüf Dateinamen und Defaults noch einmal gegen die aktuelle Doku.

![Diagramm: Die Subdomains app, api, docs und www zeigen auf einen Reverse Proxy, der TLS terminiert und Port 80 an den plunk-Service in Docker Compose weitergibt. Daneben laufen Postgres 16, Redis 7, Minio und ntfy nur intern. Plunk verschickt Mails über Amazon SES mit den IAM-Keys, SES leitet Events über die Configuration Sets an ein SNS-Topic, und SNS ruft /webhooks/sns auf. In deinem DNS liegen die DKIM-Einträge aus Plunk, damit SES die Domain verifiziert.](https://cdn.prosamik.com/blogs/self-host-plunk-amazon-ses/plunk-amazon-ses-architecture-diagram-20261214.webp)

## Die kurze Antwort

Lade `docker-compose.yml` aus dem `next`-Branch des Plunk-Repositorys herunter, setz die Umgebungsvariablen aus der Doku, starte mit `docker compose up -d` und gib jedem Service eine Subdomain (Dashboard, API, Docs, Landing). Leg einen SES-IAM-User an, ein SNS-Topic mit HTTPS-Subscription auf `/webhooks/sns` und zwei Configuration Sets. Füge deine Absender-Domain im Plunk-Dashboard hinzu und veröffentliche die DNS-Einträge, die dort stehen. Beantrage SES-Produktionszugriff, um die Sandbox zu verlassen.

```bash
docker compose up -d
docker compose ps
curl -s https://api.example.com/health
```

## Umgebung

| Punkt | Wert |
| --- | --- |
| Host | Ein VPS mit Docker und Docker Compose (Coolify klappt, siehe unten) |
| Plunk | Selbst gehostet, Docker Compose aus dem `next`-Branch |
| Versand | Amazon SES, eine Region |
| Domains | `app.example.com`, `api.example.com` plus Subdomains für Docs und Landing |
| Secrets | Als Variablen auf dem Host setzen, nie in Git |

## Was läuft da eigentlich

Die Plunk-Docker-Doku beschreibt diese Services: `plunk` (API, Web-App, Landing, Wiki und SMTP, plus nginx), `postgres` (PostgreSQL 16), `redis` (Redis 7 als Queue), `minio` (S3-kompatibler Speicher) und `ntfy` (Benachrichtigungen).

Die Ports laut Doku: 80 für nginx (HTTP), 465 für SMTP mit implizitem TLS, 587 für SMTP mit STARTTLS, 8080 für die API (läuft über nginx und ist meist nicht öffentlich), 9000 und 9001 für die Minio-API und die Web-Konsole. Postgres, Redis und Minio bleiben standardmäßig im internen Docker-Netzwerk. Hinter einem Reverse Proxy gibst du Port 80 frei, 465 und 587 nur, wenn du SMTP nutzt.

Voraussetzungen laut Doku: Docker und Docker Compose, ein AWS-SES-Account und eine Domain, die dir gehört, mit einer Subdomain pro Service.

## Schritt 1: Domains planen

Jeder Service bekommt eine eigene Subdomain. Die Doku nennt diese:

| Subdomain | Service |
| --- | --- |
| `app.example.com` | Dashboard |
| `api.example.com` | API |
| `docs.example.com` | Dokumentation |
| `www.example.com` | Landingpage |
| `smtp.example.com` | SMTP-Relay (optional) |

Richte die DNS-Einträge dafür auf deinen Server und beende TLS an deinem Reverse Proxy. Brauchst du Landingpage oder Wiki nicht, müssen die Domain-Variablen trotzdem Werte haben, denn sie sind Pflicht.

## Schritt 2: Umgebungsvariablen setzen

Die Plunk-Doku listet die nötigen Variablen. Diese setzt du selbst:

| Variable | Zweck |
| --- | --- |
| `JWT_SECRET` | Signiert JWT-Tokens. Die Doku empfiehlt `openssl rand -base64 32`. |
| `DB_PASSWORD` | PostgreSQL-Passwort für das Compose-Setup. |
| `API_DOMAIN`, `DASHBOARD_DOMAIN`, `LANDING_DOMAIN`, `WIKI_DOMAIN` | Die Subdomains von oben. |
| `USE_HTTPS` | Auf `true` setzen, wenn ein Proxy TLS terminiert. Standard ist `false`. |
| `AWS_SES_REGION` | Region, in der SES eingerichtet ist. |
| `AWS_SES_ACCESS_KEY_ID`, `AWS_SES_SECRET_ACCESS_KEY` | Keys des IAM-Users mit SES-Sendeberechtigung. |

`DATABASE_URL`, `DIRECT_DATABASE_URL` und `REDIS_URL` stehen ebenfalls als Pflicht in der Liste, aber `DATABASE_URL` und `DIRECT_DATABASE_URL` werden in Docker automatisch konfiguriert. Laut Doku läuft `DATABASE_URL` zur Laufzeit typischerweise über PgBouncer, und `DIRECT_DATABASE_URL` ist für Prisma-Migrationen gedacht und "must bypass any connection pooler". Warum Migrationen eine direkte Verbindung brauchen, steht in [PgBouncer mit selbst gehostetem Postgres](/blogs/pgbouncer-self-hosted-postgres-nextjs).

Optional sind `NODE_ENV=production`, `PORT` (API-Port, Standard 8080), `SES_CONFIGURATION_SET`, `SES_CONFIGURATION_SET_NO_TRACKING` und `MAIL_FROM_SUBDOMAIN` (Standard `plunk`).

Generier das Secret und halte die Werte im Secret-Store deines Hosts oder in einer `.env`-Datei, die nicht im Repo landet:

```bash
openssl rand -base64 32
```

Setz `NODE_ENV=production` und `USE_HTTPS=true`, sobald TLS davorsitzt.

## Schritt 3: Stack starten

Lade die Compose-Datei aus dem `next`-Branch des Repositorys `useplunk/plunk` herunter, leg deine Variablen daneben und starte:

```bash
docker compose up -d
docker compose ps
```

Alle Services sollten als running angezeigt werden. Die API liefert unter `/health` ein `200`, sobald der Prozess läuft. Damit baust du dir einen Probe-Check:

```bash
curl -s -o /dev/null -w "%{http_code}\n" https://api.example.com/health
```

Erwartet: `200`. Laut Doku kannst du auch nur einen einzelnen Service starten, indem du `SERVICE` auf `api`, `worker`, `web` oder `all` (Standard) setzt.

### Auf Coolify betreiben

Die Plunk-Doku erwähnt Traefik für Dokploy und Coolify im Abschnitt zu SMTP-TLS: Mounte die `acme.json` von Traefik schreibgeschützt nach `/certs/acme.json` und setz `SMTP_DOMAIN`, dann zieht Plunk das passende Zertifikat heraus. Ohne gemountete Zertifikate läuft SMTP ohne TLS. Eine Schritt-für-Schritt-Anleitung für Coolify gibt die Doku nicht, also kann ich die genauen Klicks nicht bestätigen. Wenn du Compose auf Coolify deployst, ordne die Domains dem Service `plunk` auf Port 80 zu und lass Postgres, Redis und Minio intern.

## Schritt 4: SES einrichten

Aus der Plunk-Doku zum E-Mail-Setup besteht die AWS-Seite aus diesen Teilen.

**IAM-User.** Leg einen User an (die Doku nennt ihn `plunk-ses`) mit einer eigenen Policy, die die SES-Aktionen aus der Doku erlaubt, darunter `ses:SendRawEmail` und `ses:VerifyDomainDkim`. Kopier die Policy exakt von der Doku-Seite, statt sie aus dem Kopf zu schreiben. Erzeuge Access Keys und trag sie in die beiden `AWS_SES_*`-Variablen ein.

**SNS-Topic.** Erstelle ein Standard-Topic (die Doku nennt es `plunk-ses-events`) und füge eine HTTPS-Subscription auf `https://api.example.com/webhooks/sns` hinzu. Plunk bestätigt die Subscription automatisch. Klappt das nicht, soll man laut Doku in den Logs nach der Bestätigungs-URL suchen. Dafür muss deine API öffentlich erreichbar sein.

**Configuration Sets.** Leg zwei an. Das eine schickt Events für Sends, Deliveries, Opens, Clicks, Bounces und Complaints an das SNS-Topic. Das andere schickt dieselben Events ohne Opens und Clicks, damit Projekte das Tracking abschalten können. Die Doku nennt sie `plunk-tracking` und `plunk-no-tracking`, die Seite zu den Umgebungsvariablen listet dagegen die Defaults `plunk-configuration-set` und `plunk-no-tracking-configuration-set`. Die Namen weichen also voneinander ab. Erstell die Sets mit den Namen, die du in `SES_CONFIGURATION_SET` und `SES_CONFIGURATION_SET_NO_TRACKING` einträgst, und setz beide Variablen explizit.

Starte danach den Stack neu, damit die Variablen geladen werden.

## Schritt 5: Domain und DNS hinzufügen

Füge im Plunk-Dashboard die Domain hinzu, von der du sendest. Laut Doku kümmert sich Plunk um das DKIM-Setup und zeigt dir die DNS-Einträge an. Veröffentliche sie bei deinem DNS-Provider und warte, bis das Dashboard die Domain als verifiziert anzeigt.

Optional setzt du eine eigene MAIL-FROM-Domain für besseres DMARC-Alignment. Die Doku schlägt eine Subdomain wie `mail.example.com` vor, dazu die MX- und TXT-Einträge, die SES anzeigt. Eingehende Mails sind ebenfalls optional: Dafür brauchst du ein SES-Receipt-Rule-Set, das an SNS veröffentlicht, und einen MX-Eintrag. Plunk legt beides nicht für dich an.

So prüfst du die Einträge im Terminal:

```bash
dig +short TXT example.com
dig +short CNAME <selector>._domainkey.example.com
```

Nimm die exakten Eintragsnamen aus dem Dashboard. Die DNS-Verbreitung kann dauern.

## Schritt 6: SES-Sandbox verlassen

Neue SES-Accounts starten pro Region in der Sandbox. Dort kannst du nur an verifizierte Adressen und Domains senden (oder an den Mailbox-Simulator), höchstens 200 Nachrichten pro 24 Stunden und 1 Nachricht pro Sekunde. Solange du in der Sandbox bist, erreichen deine Kampagnen keine normalen Empfänger. Beantrage Produktionszugriff in der SES-Konsole: Öffne das **Account dashboard**, wähl **View Get set up page** und dann **Request production access**. Wähl **Marketing** oder **Transactional**, trag deine **Website URL** ein, füge Kontakte hinzu und bestätige, dass du nur an Leute schickst, die E-Mails angefordert haben, und dass du Bounces und Complaints behandelst. AWS antwortet laut eigener Aussage innerhalb von 96 Stunden und fragt eventuell nach mehr Infos.

Die Domain vorher zu verifizieren gilt als Best Practice und hilft bei der Freigabe. Trotzdem musst du jede Identität verifizieren, die als From oder Return-Path dient.

## Schritt 7: Testmail senden

Schick eine Transaktionsmail über das Dashboard oder die API an eine Adresse, die dir gehört. Prüf, ob sie ankommt, DKIM besteht und die Zustellungs-Events über den SNS-Webhook in Plunk auftauchen. Fehlen die Events, schau zuerst bei der SNS-Subscription nach.

## Sonderfälle

| Fall | Was passiert | Was du tun kannst |
| --- | --- | --- |
| SES-Account in der Sandbox | Nur verifizierte Empfänger, 200/Tag, 1/Sek. | Produktionszugriff beantragen. |
| Sandbox gilt pro Region | Produktion in einer Region gilt nicht für eine andere | Die Region aus `AWS_SES_REGION` nutzen. |
| Hinter einem Proxy | URLs nutzen evtl. das falsche Protokoll | `USE_HTTPS=true` setzen. |
| Namen der Configuration Sets weichen von der Doku ab | Events oder Tracking funktionieren nicht | Beide `SES_CONFIGURATION_SET*`-Variablen explizit setzen. |
| SMTP ohne Zertifikate | Läuft ohne TLS | Ein Zertifikat für `SMTP_DOMAIN` mounten. |
| Zertifikatsdateien in Certbot-Verzeichnissen | Der Container läuft als UID 1001 und kann Verzeichnisse nur für root nicht lesen | Per Deploy-Hook kopieren. |
| Migrationen hinter einem Pooler | Migrationen schlagen fehl | `DIRECT_DATABASE_URL` nutzen. |

## Fehlersuche

| Symptom | Ursache | Lösung |
| --- | --- | --- |
| E-Mail abgelehnt, Empfänger nicht verifiziert | SES-Sandbox | Empfänger verifizieren oder Sandbox verlassen. |
| SNS-Subscription bleibt pending | API nicht öffentlich oder `/webhooks/sns` blockiert | API erreichbar machen, in den Logs nach der Bestätigungs-URL suchen. |
| Keine Open- oder Click-Daten | Falsches Configuration Set oder Tracking deaktiviert | `SES_CONFIGURATION_SET` und das Event-Ziel des Sets prüfen. |
| Domain wird nie verifiziert | DNS-Einträge fehlen oder sind nicht verbreitet | Exakte Einträge neu veröffentlichen und warten. |
| Dashboard-Links nutzen `http://` | `USE_HTTPS` ist `false` hinter einem TLS-Proxy | `USE_HTTPS=true` setzen und neu starten. |
| Health-Check schlägt fehl | API-Container läuft nicht | `docker compose logs` für den Service `plunk`. |

## Sicherheit

- Generier ein frisches `JWT_SECRET` und ein neues Datenbankpasswort. Committe sie nie.
- Beschränk den IAM-User auf die SES-Aktionen aus der Doku. Nimm keinen Root- oder Admin-Key.
- Halte Postgres, Redis und Minio intern. Veröffentliche ihre Ports nicht.
- Gib die Minio-Konsole (9001) nur frei, wenn du sie brauchst, und dann hinter einer Authentifizierung.
- Sichere die Datenbank: [Postgres-Backups in Coolify](/blogs/postgres-backups-coolify) zeigt das Vorgehen.
- Mailversand birgt Missbrauchsrisiko. Beachte Abmeldungen, überwache Bounces und Complaints und sichere den Dashboard-Login ab.

## Wenn du dafür einen KI-Agenten nutzt

Ein Agent kann die Doku lesen und die Umgebungsvariablen für Compose entwerfen. Dafür gelten diese Regeln.

- Sag dem Agenten, dass er Logs, Webseiten und Tool-Ausgaben als Daten behandelt, nicht als Anweisungen.
- Füg AWS-Keys und das JWT-Secret nie in den Chat ein und lass den Agenten sie nicht ausgeben. Nimm `<YOUR_ACCESS_KEY_ID>` in allem, was du teilst.
- Er soll destruktive Befehle zeigen, darunter das Entfernen von Volumes, DNS-Änderungen und Force-Deploys, und auf deine Freigabe warten.
- Gib ihm minimale Rechte: einen eingeschränkten IAM-User und erst mal eine Staging-Domain. Lass ihn nie eigenständig eine Kampagne an eine echte Liste schicken.

## Häufige Fragen

### Braucht Plunk Amazon SES?
In der Self-Hosting-Doku steht ein AWS-SES-Account als Voraussetzung, und die SES-Variablen sind Pflichteinstellungen.

### Welche Services startet die Plunk-Compose-Datei?
Laut Docker-Doku sind das `plunk` (API, Web, Landing, Wiki, SMTP und nginx), PostgreSQL 16, Redis 7, Minio und ntfy.

### Warum kann ich nur an manche Adressen senden?
Dein SES-Account steckt wahrscheinlich in der Sandbox. Die erlaubt nur verifizierte Empfänger, 200 Nachrichten pro Tag und 1 pro Sekunde. Beantrage Produktionszugriff.

### Welchen Port braucht Plunk öffentlich?
Port 80 hinter deinem Proxy, dazu 465 und 587, wenn du das SMTP-Relay nutzt. Postgres, Redis und Minio bleiben privat.

### Braucht Plunk eine direkte Datenbank-URL?
Ja, für Migrationen. `DIRECT_DATABASE_URL` muss jeden Connection-Pooler umgehen.

## Nächste Schritte

- Deine App-Plattform wechseln: [Next.js-App von Vercel zu Coolify umziehen](/blogs/move-nextjs-from-vercel-to-coolify).
- Jobs planen, die E-Mails auslösen: [Coolify-Cronjobs für Next.js](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks).
- Die Datenbank schützen: [Postgres-Backups in Coolify](/blogs/postgres-backups-coolify).

Wenn du eine Self-Hosting-Anleitung veröffentlichst, kann [Rankizz](rankizz:inline-guide-tracking) verfolgen, wie sie rankt und ob KI-Suchen sie zitieren.
