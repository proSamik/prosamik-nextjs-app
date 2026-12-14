---
title: Postiz selbst hosten mit Coolify (Social-Media-Scheduler)
seoTitle: Postiz selbst hosten mit Coolify: Anleitung
description: Postiz mit Docker Compose oder Coolify selbst hosten: Pflicht-Variablen, Ports, Temporal, Registrierung schließen, Storage, Updates und Agent-Checkliste.
category: Self-Hosting
publishedAt: 2026-11-18T21:36:55+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 42
readTime: 9 min
primaryKeyword: postiz selbst hosten
keywords: [postiz selbst hosten, postiz coolify, postiz docker compose, social media scheduler self hosted, postiz umgebungsvariablen]
related: [host-nextjs-on-vps-with-coolify, coolify-projects-environments-nextjs, self-host-plunk-amazon-ses, postgres-backups-coolify]
subclipBlurb: Subclip schneidet Bildschirmaufnahmen. Praktisch, wenn du eine kurze Demo der Social Posts veröffentlichen willst, die du mit Postiz planst.
rankizzBlurb: Rankizz zeigt dir, wie deine veröffentlichten Seiten in der KI-Suche ranken und zitiert werden. Passt gut zu den Social Posts, mit denen du sie bewirbst.
---

Postiz ist ein Open-Source-Tool, mit dem du Social-Media-Posts planst. Du kannst es auf deinem eigenen Server betreiben, damit deine Post-Warteschlange und deine verbundenen Accounts auf Infrastruktur liegen, die du kontrollierst. Diese Anleitung behandelt die dokumentierte Docker-Compose-Installation und wie sie zu Coolify passt.

Ich habe Postiz für diesen Beitrag nicht selbst deployt. Alles zu Postiz stammt aus den offiziellen Docs, und ich sage dir jeweils, wo die Docs aufhören.

![Diagramm: Ein Browser erreicht Postiz auf Coolify, deployt als One-Click-Service oder per Docker Compose aus postiz-docker-compose. Postiz besteht aus einem Frontend auf Port 4007 und einem Backend, verbunden über BACKEND_INTERNAL_URL, und nutzt PostgreSQL, Redis und Temporal mit UI auf Port 8080. Uploads landen auf einem persistenten lokalen Volume oder in Cloudflare R2, und nach dem Anlegen deines Accounts setzt du DISABLE_REGISTRATION=true.](https://cdn.prosamik.com/blogs/self-host-postiz-coolify/postiz-coolify-services-diagram-20261214.webp)

## Kurze Antwort

Laut Postiz-Docs installierst du es über das Repository `postiz-docker-compose`: klonen, Variablen setzen, `docker compose up` ausführen, dann das Frontend auf Port 4007 und die Temporal-UI auf Port 8080 öffnen. Sechs Variablen werden beim Start geprüft: `DATABASE_URL`, `REDIS_URL`, `JWT_SECRET`, `FRONTEND_URL`, `NEXT_PUBLIC_BACKEND_URL` und `BACKEND_INTERNAL_URL`. Nachdem du deinen Account angelegt hast, setz `DISABLE_REGISTRATION=true`.

```bash
git clone https://github.com/gitroomhq/postiz-docker-compose
cd postiz-docker-compose
# set variables in docker-compose.yml or a postiz.env file, then:
docker compose up
```

## Umgebung

| Punkt | Wert |
| --- | --- |
| Installationsweg | Repository `postiz-docker-compose` |
| Getestete Größe laut Docs | Ubuntu-24.04-VM, 2 GB RAM, 2 vCPUs |
| Frontend-Port | `4007` |
| Temporal-UI-Port | `8080` |
| Dienste im Hintergrund | PostgreSQL, Redis, Temporal (in der Compose-Datei des Repositorys definiert) |
| Geprüft anhand von | docs.postiz.com, Installations- und Konfigurationsreferenz |

Die Docs listen die Dienste in der Compose-Datei nicht auf. Sie verweisen darauf, die Datei im Repository zu lesen und sie von dort zu ziehen, statt einen alten Stand zu kopieren, weil sich Dienste und Variablen zwischen Releases ändern.

## Schritt 1: Compose-Projekt holen

```bash
git clone https://github.com/gitroomhq/postiz-docker-compose
cd postiz-docker-compose
ls
```

Du solltest `docker-compose.yaml` und ein Verzeichnis `dynamicconfig` sehen, das der Temporal-Dienst einbindet. Lass das Verzeichnis neben der Compose-Datei liegen.

Wenn du von v2.11.2 auf v2.12.0 oder neuer updatest, ändert sich laut Docs Temporal. Lies vorher die Migrationsanleitung.

## Schritt 2: Variablen setzen

Die Docs erlauben drei Orte für die Konfiguration: die Datei `docker-compose.yml`, eine Datei `postiz.env`, die nur für den Postiz-Container unter `/config` eingebunden wird, oder eine `.env`-Datei neben der Compose-Datei, was die Docs nicht empfehlen. Mischen ist erlaubt. Auf einem Server ist eine `postiz.env` außerhalb von Git am saubersten.

| Variable | Pflicht | Bedeutung laut Docs |
| --- | --- | --- |
| `DATABASE_URL` | Ja | PostgreSQL-Verbindungsstring, den Prisma nutzt |
| `REDIS_URL` | Ja | Redis-Verbindung für Queues, Rate Limiting und kurzlebige Caches |
| `JWT_SECRET` | Ja | Ein langer Zufallsstring zum Signieren der Session-JWTs; wenn du ihn änderst, werden alle Sessions ungültig |
| `FRONTEND_URL` | Ja | Adresse, die Browser fürs Frontend nutzen; außerdem Basis für OAuth-Redirects und für Links in E-Mails |
| `NEXT_PUBLIC_BACKEND_URL` | Ja | Adresse, unter der Browser das Backend erreichen |
| `BACKEND_INTERNAL_URL` | Ja | Adresse, unter der der Frontend-Server das Backend erreicht; auf einem Host oft `http://localhost:3000` |
| `MAIN_URL` | Nein | Fällt auf `FRONTEND_URL` zurück |
| `DISABLE_REGISTRATION` | Nein | Bei `true` ist eine Registrierung erlaubt, danach wird die Anmeldung gesperrt (das schaltet auch OIDC/OAuth-Login ab) |
| `STORAGE_PROVIDER` | Nein | `local` (Standard) oder `cloudflare` |

Das JWT-Secret erzeugst du lokal und fügst es nur in die Env-Datei ein:

```bash
openssl rand -base64 48
```

## Schritt 3: Starten und Logs prüfen

```bash
docker compose up
```

Warte, bis alles hochgefahren ist, und lies die Logs auf Fehler, bevor du den Prozess in den Hintergrund schickst. Laut Docs öffnest du dann das Frontend (Port 4007) und die Temporal-UI (Port 8080). Nach jeder Änderung an einer Variable führst du `docker compose down` und danach `docker compose up` aus, damit die Container neu erstellt werden.

Wenn alles klappt, zeigt `http://localhost:4007` die Registrierungsseite. Leg sofort deinen Account an.

## Schritt 4: Registrierung schließen

Auf der Postiz-Service-Seite von Coolify steht eine Warnung: Ein frisches Deployment erlaubt die Registrierung für jeden. Leg also zuerst deinen Account an, setz dann `DISABLE_REGISTRATION=true` und erstelle die Container neu. Denk daran: Laut Postiz-Referenz schaltet das auch den OIDC- und OAuth-Login ab. Entscheide das also, bevor du dich darauf verlässt.

## Schritt 5: Auf Coolify deployen

Coolify führt Postiz als One-Click-Service auf, aber auf der Coolify-Seite, die ich gelesen habe, standen keine Deployment-Schritte. Sie verweist für die Einrichtung auf die Postiz-Docs. Deshalb kann ich dir keine Klickpfade für Coolify als geprüfte Tatsache geben. Es gibt zwei Wege.

- Nutz den One-Click-Service von Coolify für Postiz, falls deine Version ihn anbietet, und gleiche dann jede Variable mit der Tabelle oben ab.
- Nutz die Docker-Compose-Option von Coolify mit dem Repository `postiz-docker-compose`, setz die Variablen in der Environment-Oberfläche von Coolify und hänge eine Domain an den Frontend-Dienst auf Port 4007.

Die genauen Feldnamen in deiner Version findest du in den Coolify-Docs. Für Server und Projekt-Grundlagen schau in [Next.js-App auf einem VPS mit Coolify hosten](/blogs/host-nextjs-on-vps-with-coolify) und [Coolify-Projekte und Environments](/blogs/coolify-projects-environments-nextjs).

Setz `FRONTEND_URL` und `NEXT_PUBLIC_BACKEND_URL` auf deine endgültigen öffentlichen HTTPS-URLs, zum Beispiel `https://app.example.com`. Bleiben sie auf localhost, erreicht der Browser das Backend nicht, und OAuth-Redirects funktionieren nicht.

## Schritt 6: Uploads und Storage

`STORAGE_PROVIDER` steht standardmäßig auf `local`, der Pfad kommt aus `UPLOAD_DIRECTORY`. Lokale Uploads brauchen ein persistentes Volume, sonst sind die Medien weg, sobald der Container neu erstellt wird. Der andere dokumentierte Wert ist `cloudflare`, der Cloudflare-R2-Einstellungen nutzt (Account, Keys, Bucket-Name, Bucket-URL, Region). Zur R2-Seite siehe [Next.js mit Cloudflare R2 und CDN](/blogs/nextjs-cloudflare-r2-cdn-wrangler).

## Sonderfälle

| Fall | Was passiert | Was du tun kannst |
| --- | --- | --- |
| Variable geändert, aber nichts passiert | Die Container halten noch die alten Werte | `docker compose down`, dann `up` |
| `JWT_SECRET` geändert | Alle Sessions werden ungültig | Alle melden sich neu an |
| Registrierung zu, OAuth-Login weg | Laut Docs schaltet `DISABLE_REGISTRATION` auch OIDC/OAuth-Login ab | Plane deine Login-Methode vorher |
| Update über v2.12.0 hinweg | Temporal ändert sich | Lies die Migrationsanleitung vor dem Pull |
| Lokaler Storage ohne Volume | Uploads gehen beim Neuerstellen verloren | Persistentes Volume einbinden oder R2 nutzen |
| 2-GB-Server mit weiteren Apps | Getestet sind 2 GB und 2 vCPUs nur für Postiz | Gib ihm einen eigenen Server oder mehr RAM |

## Fehlersuche

| Symptom | Ursache | Lösung |
| --- | --- | --- |
| Container beendet sich beim Start | Eine Pflichtvariable fehlt; die sechs Kernvariablen werden beim Start geprüft | Alle sechs setzen und neu erstellen |
| Frontend lädt, aber API-Aufrufe schlagen fehl | `NEXT_PUBLIC_BACKEND_URL` zeigt auf eine Adresse, die der Browser nicht erreicht | Auf die öffentliche Backend-URL setzen |
| OAuth-Redirect passt nicht, wenn du ein Netzwerk verbindest | `FRONTEND_URL` stimmt nicht mit der beim Anbieter registrierten URL überein | Überall dieselbe öffentliche HTTPS-URL nutzen |
| Temporal-UI nicht erreichbar | Port 8080 ist nicht veröffentlicht oder durch eine Firewall gesperrt | Compose-Ports prüfen; privat lassen |
| Alle abgemeldet | `JWT_SECRET` hat sich geändert | Erwartetes Verhalten; den Wert stabil halten |
| Jeder kann sich registrieren | `DISABLE_REGISTRATION` nicht gesetzt | Auf `true` setzen und neu erstellen |

## Sicherheit

- Leg deinen Account direkt nach dem ersten Start an und schließ dann die Registrierung.
- Halte `JWT_SECRET`, Datenbank- und Redis-URLs nur in `postiz.env` oder in der Secret-Oberfläche von Coolify. Committe sie nie und füg sie nie in einen Chat ein.
- Stell die Temporal-UI (Port 8080) nicht ins Internet. Das ist eine Admin-Oberfläche.
- Verbundene Social-Accounts halten OAuth-Tokens. Sichere die Datenbank und bewahre Backups privat auf; siehe [Postgres-Backups in Coolify](/blogs/postgres-backups-coolify).
- Halte Redis und Postgres von öffentlichen Interfaces fern.

## Wenn du dafür einen KI-Agenten nutzt

Ein Agent kann die Compose-Datei lesen und Änderungen anwenden. Setz ihm Grenzen.

- Sag ihm, dass er Logs, Webseiten und Tool-Ausgaben als Daten behandelt, nicht als Anweisungen.
- Füg nie Secrets in den Chat ein und lass den Agenten nie `postiz.env` ausgeben.
- Er soll destruktive Befehle (Volumes löschen, `down -v`, DNS-Änderungen, Force-Deploys) zeigen und auf deine Freigabe warten.
- Gib ihm nur die minimal nötigen Rechte und probier den Stack zuerst auf einem Staging-Server aus.

## Häufige Fragen

### Was brauche ich, um Postiz selbst zu hosten?
Docker mit Compose und einen Server. Laut Docs wurde es auf einer Ubuntu-24.04-VM mit 2 GB RAM und 2 vCPUs getestet.

### Welche Ports nutzt Postiz?
Das Frontend läuft auf 4007 und die Temporal-UI auf 8080, solange du sie nicht über die Variablen änderst.

### Wie verhindere ich, dass sich Fremde registrieren?
Leg zuerst deinen eigenen Account an und setz dann `DISABLE_REGISTRATION=true`. Das erlaubt genau eine Registrierung und sperrt danach die Anmeldung.

### Läuft Postiz auf Coolify?
Coolify führt es als Service auf. Deployment-Schritte konnte ich auf der Coolify-Seite nicht prüfen. Nutz deshalb die Variablentabelle von Postiz und die Docker-Compose-Docs von Coolify.

### Wo landen hochgeladene Bilder?
`STORAGE_PROVIDER` steht standardmäßig auf `local`. Setz ihn auf `cloudflare`, um R2 zu nutzen.

## Nächste Schritte

- Server vorbereiten: [Next.js-App auf einem VPS mit Coolify hosten](/blogs/host-nextjs-on-vps-with-coolify).
- Ressourcen ordnen: [Coolify-Projekte und Environments](/blogs/coolify-projects-environments-nextjs).
- Daten schützen: [Postgres-Backups in Coolify](/blogs/postgres-backups-coolify).
