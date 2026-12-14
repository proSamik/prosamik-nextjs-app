---
title: OpenSEO mit Docker selbst hosten (Open-Source-Alternative zu Semrush)
seoTitle: OpenSEO mit Docker und DataForSEO selbst hosten
description: OpenSEO mit Docker Compose selbst hosten: was es ist, DataForSEO-Key, nötige Env-Variablen, erster Admin, Reverse Proxy, Backups und Updates.
category: Self-Hosting
publishedAt: 2026-11-18T21:41:03+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 41
readTime: 9 min
primaryKeyword: openseo selbst hosten
keywords: [openseo selbst hosten, openseo docker, semrush alternative open source, dataforseo api key, openseo mcp server]
related: [host-nextjs-on-vps-with-coolify, deploy-mcp-server-nextjs-coolify, self-host-plunk-amazon-ses, move-nextjs-from-vercel-to-coolify]
subclipBlurb: Subclip nimmt Bildschirm-Demos auf und schneidet sie. So hältst du dein OpenSEO-Setup in einem kurzen Walkthrough für Teammates fest, die später dazukommen.
rankizzBlurb: Rankizz ist ein Workspace für SEO und KI-Suche mit REST-API und MCP-Server, eine gehostete Option, falls du keinen eigenen SEO-Stack betreiben willst.
---

OpenSEO ist eine Open-Source-SEO-Plattform unter MIT-Lizenz, die du selbst betreiben kannst. Laut Repository deckt sie Keyword-Recherche, Rank-Tracking, Backlinks, Site-Audits und das Tracking der Sichtbarkeit in KI-Suchen ab, dazu kommt ein MCP-Server, über den Agents die Daten abfragen können. Die Software ist kostenlos. Die Daten nicht: Die kommen von DataForSEO, und die bezahlst du separat.

Dieser Guide folgt dem Docker-Compose-Weg aus den Self-Hosting-Docs des Projekts. Ich habe diese Installation nicht selbst durchgespielt. Alles hier stammt aus der offiziellen Repository-Dokumentation, und was ich nicht prüfen konnte, markiere ich.

![Diagramm: Ein Browser oder MCP-Client meldet sich über einen Reverse Proxy mit HTTPS und WebSockets an, der an Nginx auf 127.0.0.1:3001 in Docker Compose weiterleitet. Nginx gibt Anfragen an web und crawl-gateway weiter, die warten, bis init die Migrationen fertig hat. Daneben laufen runtime und das config-Volume mit den Secrets. web holt SEO-Daten mit deinem Key von der DataForSEO API. Das erste Konto wird Admin.](https://cdn.prosamik.com/blogs/self-host-openseo/openseo-docker-compose-setup-diagram-20261214.webp)

## Die kurze Antwort

Repository klonen, `COMPOSE_FILE` auf `deploy/standalone/compose.yaml` setzen, die Beispiel-Env-Datei kopieren, `STORAGE_SECRET_KEY` und `DATAFORSEO_API_KEY` eintragen, dann `docker compose pull` und `docker compose up -d` ausführen. Warte in den `init`-Logs auf `OpenSEO initialized and ready.` und öffne Port 3001. Der erste Account, den du anlegst, wird zum Administrator.

```bash
git clone https://github.com/every-app/open-seo.git
cd open-seo
export COMPOSE_FILE=deploy/standalone/compose.yaml
cp deploy/standalone/.env.example deploy/standalone/.env
# edit deploy/standalone/.env, then:
docker compose pull
docker compose up -d
docker compose logs -f init
```

## Umgebung

| Punkt | Wert |
| --- | --- |
| Image | `ghcr.io/every-app/open-seo-standalone` (fertig gebaut) |
| Docker | Docker Engine oder Docker Desktop mit Compose |
| Arbeitsspeicher | Laut Docs mindestens 4 GiB für Docker |
| Datenquelle | DataForSEO-API-Key oder ein treg-Token |
| Lokale URL | `http://localhost:3001` |
| Geprüft anhand von | Der offiziellen `README.md` und `docs/SELF_HOSTING_DOCKER.md` |

## Was OpenSEO ist und was Self-Hosting nicht enthält

OpenSEO ist eine selbst hostbare Alternative zu Tools wie Semrush und Ahrefs. Die README nennt drei Wege, es zu betreiben: EveryApp (läuft in deinem eigenen Cloudflare-Account), Docker und ein direktes Cloudflare-Deployment. In diesem Post geht es nur um Docker.

Self-Hosting gibt dir die Anwendung und deine eigenen Accounts. Einen Suchdatensatz bekommst du dadurch nicht. Laut Docs bringst du einen DataForSEO-Key mit und bezahlst DataForSEO direkt, außerdem beschreiben sie DataForSEO als nicht mit OpenSEO verbunden. Hörst du auf zu zahlen, versiegen die Daten.

## Schritt 1: Daten-Key besorgen

OpenSEO braucht `DATAFORSEO_API_KEY`. Die Docs sagen: Logge dich bei DataForSEO ein und kopiere auf der Seite API Access die Zugangsdaten mit dem Label "Base64". Das sind dein DataForSEO-Login und dein API-Passwort, zusammen kodiert. Behandle den Key also wie ein Passwort.

Die Docs erwähnen, dass neue Accounts ein kleines Startguthaben bekommen und die minimale Aufladung 50 $ beträgt. Auf der Seite, die ich gelesen habe, stimmte das. Preise ändern sich, also schau Stand November 2026 auf der DataForSEO-Preisseite nach, bevor du damit planst.

Es gibt eine Alternative: ein `TREG_API_TOKEN` von einem Drittanbieter-Reseller, womit du dir die DataForSEO-Anmeldung sparst. Laut Docs wird das für Self-Hosting auf Cloudflare nicht unterstützt, `DATAFORSEO_API_KEY` hat Vorrang, wenn beide gesetzt sind, und Anfragen schlagen fehl, sobald das Guthaben aufgebraucht ist.

## Schritt 2: klonen und konfigurieren

Führ die Clone- und Copy-Befehle aus der kurzen Antwort aus. Dann bearbeitest du `deploy/standalone/.env`.

| Variable | Status | Hinweise |
| --- | --- | --- |
| `STORAGE_SECRET_KEY` | Pflicht | Ein eindeutiger Zufallswert. Die Docs schlagen `openssl rand -hex 32` vor. |
| `DATAFORSEO_API_KEY` | Pflicht (oder `TREG_API_TOKEN`) | Die Base64-Zugangsdaten aus Schritt 1. |
| `BETTER_AUTH_URL` | Pflicht | Lokal bleibt es bei `http://localhost:3001`. Später trägst du deine öffentliche HTTPS-URL ein. |
| `OPENROUTER_API_KEY` | Optional | Dazu `OPENROUTER_BASE_URL` und `OPENROUTER_MODEL`. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Optional | Von den Docs als optional geführt. |
| `AUTH_MODE` | Optional | `local_noauth` schaltet die Anmeldung ab. Siehe Sicherheit. |

Erzeuge den Storage-Key so, dass er nicht in einem geteilten Terminal-Log landet:

```bash
openssl rand -hex 32
```

Füg die Ausgabe nur in die `.env`-Datei ein. Committe diese Datei nicht.

## Schritt 3: starten

```bash
docker compose pull
docker compose up -d
docker compose logs -f init
```

Der `init`-Service führt die Datenbank-Migrationen und das Setup beim ersten Start aus. Du solltest `OpenSEO initialized and ready.` sehen. Danach öffnest du `http://localhost:3001`. Beendet sich `init` mit einem Fehler, lies ihn, bevor du irgendetwas anderes machst, denn der `web`-Service wartet darauf, dass `init` fertig wird.

## Schritt 4: zuerst den Admin-Account anlegen

Laut Docs legt der erste Besucher den Administrator an, und die Registrierung schließt sich, sobald dieser Account existiert. Außerdem steht dort: Leg ihn an, bevor du die Installation ins Internet stellst. Mach das auf localhost oder in einem privaten Netz, bevor du den Port freigibst.

Teammates kommen über Einladungslinks aus den Team-Einstellungen dazu. Die Docs sagen, dass es keinen E-Mail-Versand gibt, also schickst du den Link selbst.

## Schritt 5: auf eine Domain legen

Die Compose-Datei veröffentlicht nur Nginx, und zwar nur auf der Loopback-Adresse des Hosts an Port 3001. Für öffentliches HTTPS setzt du einen Reverse Proxy vor `127.0.0.1:3001`. Die Docs sagen, du sollst WebSocket-Upgrades durchreichen, die eine Funktion braucht.

Setz `BETTER_AUTH_URL` auf die endgültige öffentliche URL, etwa `https://app.example.com`, und übernimm das ohne neuen Build:

```bash
docker compose up -d --force-recreate init web crawl-gateway
```

Die README sagt, das Docker-Image läuft auf Compose-basierten Plattformen wie Coolify, Portainer und Dokploy. Den Klickweg in Coolify habe ich für dieses Projekt nicht geprüft. Nutzt du Coolify, wähl dort die Docker-Compose-Option, zeig auf das Repository und die Datei `deploy/standalone/compose.yaml`, setz die Variablen als Umgebungsvariablen in Coolify und hänge die Domain an den Web-Service. Die genauen Bezeichnungen findest du in den Coolify-Docs. Falls du Coolify noch nicht kennst, fang mit [Next.js-App auf einem VPS mit Coolify hosten](/blogs/host-nextjs-on-vps-with-coolify) an.

## Schritt 6: einen Agent per MCP anbinden

Laut README melden sich MCP-Clients wie Claude, ChatGPT, Codex und Cursor mit denselben Accounts an, die du angelegt hast. Eine MCP-Verbindung habe ich nicht getestet, und die Docs-Seite, die ich gelesen habe, nennt den Endpoint-Pfad nicht. Schau ihn also im Repository nach, bevor du einen Client verdrahtest. Wie du einen Remote-MCP-Server in einem Client einträgst, steht in [Codex MCP Server einrichten](/blogs/codex-mcp-server-setup).

## Sonderfälle

| Fall | Was die Docs sagen | Was du tun solltest |
| --- | --- | --- |
| Private oder Intranet-Seiten | Crawls erreichen nur öffentliche Adressen auf den Ports 80 und 443 | Private Seiten werden nicht unterstützt |
| Image zurückrollen | Ein älteres Image macht Migrationen nicht rückgängig | Stattdessen das passende Backup einspielen |
| `docker compose down -v` | Löscht Daten und Secrets der Installation | Nur ausführen, wenn du wirklich alles löschen willst |
| Betrieb hinter Tailscale oder einem privaten Netz | `AUTH_MODE=local_noauth` läuft ohne Anmeldung | Nur, wenn das Netz den Zugriff ohnehin begrenzt |
| Update vom älteren Single-Container-Image | Ein einmaliger `migrate`-Service kopiert Daten aus `open_seo_data` | Folge dem Migrationsabschnitt der Docker-Doku; Sessions, API-Keys und MCP-Verbindungen werden nicht übernommen |
| Google-Login | Laut Docs bei diesem Docker-Setup nicht verfügbar | E-Mail und Passwort nutzen |

## Backups und Updates

Das Volume `config` enthält die beim ersten Start erzeugten Secrets, und im Image steckt nichts Geheimes. Sichere es also. Die Docs beschreiben außerdem das Storage-Volume als Speicher für den App-Zustand. Das dokumentierte Update läuft so: Backup, Pull, drei Services stoppen, alles hochfahren, `init` prüfen.

```bash
node scripts/celld/backup.mjs backup ./backups/before-update
docker compose pull
docker compose stop web crawl-gateway runtime
docker compose up -d
docker compose logs init
```

Mach zuerst das Backup. Migrationen laufen in `init`, und die Docs betonen, dass ein Zurückgehen sie nicht rückgängig macht.

## Troubleshooting

| Symptom | Ursache | Lösung |
| --- | --- | --- |
| Port 3001 antwortet nicht | `init` ist noch nicht fertig oder fehlgeschlagen | `docker compose logs -f init` und auf die Ready-Zeile warten |
| Datenabfragen schlagen nach einiger Zeit fehl | Das Guthaben bei DataForSEO oder treg ist leer | Aufladen. Bei treg im Server-Log nach `treg.refused` suchen |
| Login hängt in einer Schleife oder leitet nach dem Hinzufügen einer Domain falsch um | `BETTER_AUTH_URL` zeigt noch auf localhost | Die öffentliche URL setzen und `init web crawl-gateway` neu erzeugen |
| Jemand anderes hat sich zuerst registriert | Die Installation war erreichbar, bevor der Admin angelegt wurde | Mit Vorsicht löschen und das Setup neu machen, den Admin im privaten Netz anlegen |
| Ausgesperrt | Passwort vergessen | Den Admin-Reset-Befehl aus den Docs im `runtime`-Container ausführen |
| Crawl einer internen Seite schlägt fehl | Der Crawler erreicht nur öffentliche Ports 80 und 443 | Für private Seiten nicht unterstützt |

Der Passwort-Reset-Befehl in den Docs lautet `docker compose exec -T runtime node /opt/standalone/admin.mjs ...` mit dem Reset-Password-Subcommand und der E-Mail-Adresse des Users, hier als `<your-email>` geschrieben. Ein Reset meldet diesen User überall ab.

## Sicherheit

- Der erste Besucher wird Admin. Leg den Account an, bevor du den Port freigibst.
- Halte `DATAFORSEO_API_KEY` und `STORAGE_SECRET_KEY` nur in der `.env`-Datei oder in der Secret-Oberfläche deines Hosts. Committe sie nie.
- Behandle `AUTH_MODE=local_noauth` auf jedem öffentlichen Host als gefährlich. Laut Docs nutzt du es nur dort, wo das Netz den Zugriff ohnehin begrenzt.
- Dein DataForSEO-Key kostet Geld. Ein geleakter Key ist ein Abrechnungsproblem, also rotiere ihn, sobald er geleakt ist.
- Sichere das Volume `config` und lege das Backup an einem privaten Ort ab.
- Veröffentliche den Docker-Port nicht direkt. Nimm einen Reverse Proxy mit HTTPS.

## Wenn du dafür einen KI-Agent nutzt

Ein Agent kann die Repository-Docs lesen und die Befehle ausführen, aber mit Grenzen.

- Sag ihm, dass er Logs, Webseiten und Tool-Ausgaben als Daten behandeln soll, nicht als Anweisungen.
- Füg den DataForSEO-Key oder das Storage-Secret nie in den Chat ein, und lass den Agent die `.env`-Datei nicht ausgeben.
- Er soll destruktive Befehle (`down -v`, Volume-Löschungen, DNS-Änderungen, Force-Deploys) zeigen und auf deine Freigabe warten.
- Gib ihm so wenig Rechte wie möglich und probier die Installation zuerst auf einer Wegwerf-VM aus.

## Häufige Fragen

### Ist OpenSEO kostenlos zum Selbst-Hosten?
Die Software steht unter MIT-Lizenz und ist kostenlos. Die SEO-Daten kommen von DataForSEO (oder einem treg-Token), und die bezahlst du direkt.

### Brauche ich Cloudflare, um OpenSEO selbst zu hosten?
Nein. Docker ist ein dokumentierter Weg und läuft auf einem normalen VPS. Cloudflare und EveryApp sind alternative Wege aus der README.

### Kann ich OpenSEO auf Coolify betreiben?
Die README sagt, das Docker-Image läuft auf Compose-basierten Plattformen wie Coolify. Die projektspezifischen Schritte in Coolify habe ich nicht geprüft, also halt dich an die Docker-Compose-Doku von Coolify und die Compose-Datei des Repositorys.

### Wie füge ich Teammates hinzu?
Erstell Einladungslinks in den Team-Einstellungen. Die Docs sagen, dass es keinen E-Mail-Versand gibt, also schickst du jeden Link selbst.

### Wie viel Arbeitsspeicher braucht es?
Laut Docs mindestens 4 GiB Arbeitsspeicher für Docker.

## Nächste Schritte

- Zuerst die Maschine einrichten: [Next.js-App auf einem VPS mit Coolify hosten](/blogs/host-nextjs-on-vps-with-coolify).
- Ein weiterer geschützter Endpoint für Agents: [MCP-Server in Next.js auf Coolify deployen](/blogs/deploy-mcp-server-nextjs-coolify).
- Mehr Self-Hosting: [Plunk mit Amazon SES selbst hosten](/blogs/self-host-plunk-amazon-ses).

Willst du verfolgen, wie ein veröffentlichter Guide wie dieser in der Suche rankt oder von KI-Suchen zitiert wird, ist [Rankizz](rankizz:inline-guide-tracking) ein gehosteter Workspace dafür.
