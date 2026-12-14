---
title: Next.js-App auf dem eigenen VPS hosten mit Coolify
seoTitle: Next.js auf dem VPS hosten mit Coolify
description: Coolify auf einem Linux-VPS installieren, eine Next.js-App aus Git mit Railpack oder Dockerfile deployen, Domain mit HTTPS einrichten und den Server absichern.
category: Deployment
publishedAt: 2026-11-18T21:35:55+05:30
updatedAt: 2026-11-18T23:41:38+05:30
order: 25
readTime: 11 min
primaryKeyword: nextjs auf vps hosten
keywords: [nextjs auf vps hosten, coolify nextjs, nextjs selbst hosten, nextjs deployen vps, coolify installieren]
related: [move-nextjs-from-vercel-to-coolify, coolify-healthcheck-nextjs-docker-railpack, add-multiple-servers-coolify, basic-linux-vps-commands-self-hosting]
subclipBlurb: Subclip nimmt Bildschirm-Demos auf und schneidet sie. So hältst du dein erstes Deploy in Coolify als kurzes Walkthrough für Kollegen oder dein zukünftiges Ich fest.
rankizzBlurb: Rankizz zeigt, wie deine Seiten ranken und in KI-Suchen zitiert werden. Praktisch, wenn deine selbst gehostete Seite online ist und du wissen willst, ob sie gefunden wird.
---

Eine Next.js-App kannst du auf einem günstigen Linux-VPS hosten: Du installierst Coolify, eine selbst gehostete Deployment-Plattform, und verbindest es mit deinem Git-Repository. Coolify baut die App zu einem Docker-Image, startet sie als Container und setzt einen Reverse-Proxy mit HTTPS davor. In diesem Guide gehst du den ganzen Weg: Server, Installation, erstes Deploy, Domain und die Sicherheitseinstellungen, auf die es ankommt.

Ich betreibe auf diese Weise eine kleine Next.js-16-Seite, gebaut mit Railpack und ohne Dockerfile im Repo, und eine größere App, die aus einem Dockerfile gebaut wird. Die Befehle und UI-Pfade unten stammen aus der Coolify-Dokumentation, außer ich sage ausdrücklich, dass sie aus meinem eigenen Setup kommen.

![Diagramm: Beim Deploy nimmt Coolify das Git-Repository, baut es mit Railpack oder einem Dockerfile zu einem Docker-Image und startet es als Next.js-Container auf Port 3000. Eine Anfrage vom Browser an app.example.com folgt dem A-Record zum Linux-VPS, passiert die Firewall des Anbieters und ufw, landet beim Coolify-Proxy, der HTTPS auf den Ports 80 und 443 übernimmt, und geht weiter zum Container.](https://cdn.prosamik.com/blogs/host-nextjs-on-vps-with-coolify/nextjs-vps-coolify-build-request-path-diagram-20261214.webp)

## Die kurze Antwort

Miete einen frischen Linux-Server mit mindestens 2 CPU-Kernen, 2 GB RAM und 10 GB freiem Speicher. Führe das Coolify-Installationsskript als root aus, öffne das Dashboard auf Port 8000 und leg sofort den Admin-Account an. Dann erstellst du ein Projekt, fügst dein Git-Repository als Resource hinzu, wählst ein Build Pack, setzt Port und Domain und deployst.

```bash
curl -fsSL https://cdn.coollabs.io/coolify/install.sh | bash
```

Danach öffnest du `http://<server-ip>:8000`.

## Umgebung

| Punkt | Wert |
| --- | --- |
| Server | Frischer Linux-VPS, amd64 oder arm64 |
| Mindestgröße | 2 CPU-Kerne, 2 GB RAM, 10 GB freier Speicher (Coolify-Doku) |
| Betriebssystem | Ubuntu LTS empfohlen (20.04, 22.04 oder 24.04 laut Doku) |
| App | Next.js 16, App Router |
| Build Pack | Railpack (laut Doku Beta) oder Dockerfile |
| Domain | `app.example.com` (Platzhalter) |

Coolify läuft nur unter Linux. Kleinere Server (1 Kern, 512 MB RAM) können es zwar ausführen, die Doku rät aber davon ab. Außerdem kann es einen kleinen Server unter Last lahmlegen, wenn er die App baut und gleichzeitig ausliefert. Deshalb ist [ein zweiter Server](/blogs/add-multiple-servers-coolify) meist der nächste Schritt.

## Schritt 1: Server vorbereiten

Starte mit einem frischen Server, damit Coolify nicht mit Software kollidiert, die schon läuft. Wurde Docker über snap installiert, entferne es zuerst. Laut Doku sollst du die offizielle Docker-Engine-Methode nutzen (oder das Installationsskript das erledigen lassen).

Logg dich per SSH ein und aktualisiere das System.

```bash
ssh root@<server-ip>
apt update && apt upgrade -y
```

Falls dir diese Befehle noch neu sind: [Grundlegende Linux-VPS-Befehle fürs Self-Hosting](/blogs/basic-linux-vps-commands-self-hosting) erklärt jeden einzelnen.

Nutze zwei Firewall-Ebenen statt einer: die Firewall im Dashboard deines Anbieters (Hetzner Cloud Firewall oder die Firewall in Hostingers hPanel) und `ufw` auf dem Server. Die Dashboard-Firewall sitzt außerhalb deines Servers. Was sie blockt, etwa SSH-Brute-Force-Versuche und Portscans, muss der Server gar nicht erst verarbeiten, und er bleibt erreichbar. `ufw` greift erst, wenn die Pakete schon angekommen sind. Für Web-Traffic kannst du noch weiter gehen und den Server hinter einen [Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide) stellen, dann können die Ports 80 und 443 geschlossen bleiben. Coolifys Tunnel-Seite warnt, dass Tunnel die Firewall-Regeln für diesen Traffic umgehen. Behalte also den SSH-Zugang selbst in der Hand.

Coolifys Firewall-Seite nennt für den Server, auf dem Coolify läuft, diese Ports:

| Port | Zweck |
| --- | --- |
| `22/tcp` | SSH |
| `80/tcp` | HTTP und Zertifikatserstellung über den Proxy |
| `443/tcp` | HTTPS über den Proxy |
| `8000/tcp` | Direkter Dashboard-Zugriff per IP |
| `6001/tcp` | Echtzeit-Updates im Dashboard per IP |
| `6002/tcp` | Web-Terminal per IP |

Die Ports 8000, 6001 und 6002 kannst du schließen, sobald das Dashboard über eine Domain am Proxy läuft. Lass beim Ändern der Regeln eine SSH-Sitzung offen, damit du dich nicht aussperrst.

## Schritt 2: Coolify installieren

Die automatische Installation braucht root. Führ sie einmal aus.

```bash
curl -fsSL https://cdn.coollabs.io/coolify/install.sh | bash
```

Wenn sie durch ist, öffnest du `http://<server-ip>:8000` im Browser und legst sofort den Admin-Account an. Die Doku warnt: Wer die Registrierungsseite zuerst erreicht, kann Instanz-Admin werden und damit root-Zugriff auf den Server bekommen. Außerdem nimmt Coolify laut Doku nur in den ersten 10 Minuten nach dem Start den ersten Account an. Siehst du "Setup window closed", führst du `docker restart coolify` aus und lädst die Seite neu.

Sichere `/data/coolify/source/.env`. Dort liegt `APP_KEY`, den du brauchst, um ein Backup wiederherzustellen.

## Schritt 3: Localhost-Server prüfen

Bei einer selbst gehosteten Installation legt Coolify automatisch einen Localhost-Server an. Er teilt sich die Ressourcen mit dem Dashboard und lässt sich nicht entfernen. Für eine private Seite passt das. Für Produktions-Traffic empfiehlt die Doku einen zusätzlichen Remote-Server, den der Guide zu mehreren Servern behandelt.

Öffne im Dashboard den Bereich Servers und prüfe, dass Localhost erreichbar ist und der Proxy läuft.

## Schritt 4: Projekt anlegen und App hinzufügen

Ein Projekt fasst Environments und Resources zusammen. Der Ablauf aus der Doku für die erste App: Klick auf **New Project**, Namen eingeben, **Continue**, dann das Projekt öffnen und **Create New Resource** klicken. Für eine Git-basierte App wählst du eine Git-Quelle, dann Repository und Branch. Wie du das sinnvoll organisierst, erklärt der [Guide zu Projects und Environments](/blogs/coolify-projects-environments-nextjs).

Coolify nennt fünf Build-Methoden für Git-basierte Anwendungen: Nixpacks, Railpack (Beta), Static, Dockerfile und Docker Compose.

| Build Pack | Wann es passt |
| --- | --- |
| Railpack | Du hast ein normales Next.js-Repo ohne Dockerfile. Das nutzt meine kleine Seite. |
| Dockerfile | Du willst Kontrolle: Standalone-Output, Migrationen im Build, einen Nicht-root-User. Das nutzt meine größere App. |
| Nixpacks | Die Next.js-Seite in Coolifys Doku führt es als Option auf (Build strategy auf `nixpacks` setzen). |
| Static | Nur für einen statischen Export mit Output Directory `out`. |

Für den Dockerfile-Weg sagt Coolifys Next.js-Seite: **Ports Exposes** auf `3000` setzen, ein Dockerfile ins Projekt-Root legen (kopiert aus dem offiziellen Next.js-Beispiel) und **Build strategy** auf `Dockerfile` stellen.

## Schritt 5: Variablen und Port setzen

Laut Coolifys Seite zu Umgebungsvariablen sind **Build time** und **Runtime** pro Variable unabhängige Einstellungen. Eine neue Variable ist standardmäßig sowohl beim Build als auch im Container verfügbar. Alles, was der Browser braucht (`NEXT_PUBLIC_*`), muss zur Build-Zeit vorhanden sein, weil Next.js den Wert ins Bundle einbettet. Bei Secrets, die die App erst nach dem Start liest, stellst du Build time auf "Not available during build".

Platzhalter für diesen Guide:

```text
NODE_ENV=production
MY_DB_URL=<set in the Coolify secret UI>
NEXT_PUBLIC_MY_APP_URL=https://app.example.com
```

Committe sie nie ins Repo und füge sie nie in einen Chat ein. Nutzt du ein Dockerfile mit Standalone-Output, setz `HOSTNAME=0.0.0.0` und `PORT=3000`, damit der Server im Container auf allen Interfaces lauscht. Das stammt aus meinem eigenen Dockerfile und braucht der Proxy, um die App zu erreichen.

## Schritt 6: Domain hinzufügen

Zeig zuerst per DNS auf den Server: Leg einen A-Record für `app.example.com` mit dem Wert `<server-ip>` an. Laut Coolifys Doku ersetzt du die generierte Domain durch deine eigene mit `https://` und startest die App nach der Änderung neu. Die generierte Test-URL sieht so aus: `http://<uuid>.<server-ip>.sslip.io`.

Die Checkliste der Doku bei Problemen ist kurz: Der Proxy zeigt **Proxy is running**, deine Firewall lässt die Ports 80 und 443 durch, und DNS zeigt auf deinen Server.

## Schritt 7: Deployen und prüfen

Klick auf **Deploy** und verfolge das Build-Log. Wenn es durch ist, prüfst du die Seite von deinem eigenen Rechner aus.

```bash
curl -I https://app.example.com
```

Du solltest HTTP 200 und ein gültiges Zertifikat sehen. Hast du eine Health-Route gebaut, richte als Nächstes einen Coolify-Healthcheck ein, wie im [Healthcheck-Guide](/blogs/coolify-healthcheck-nextjs-docker-railpack).

## Sonderfälle

| Fall | Was passiert | Was du tun kannst |
| --- | --- | --- |
| Server hat unter 2 GB RAM | Builds hängen oder der Host reagiert nicht mehr | Größeren Tarif oder separaten Build-Server nehmen |
| Ubuntu ohne LTS | Das automatische Skript ist nicht der dokumentierte Weg | Manuelle Installation aus der Doku nutzen |
| Docker über snap installiert | Kollidiert mit Coolifys Docker-Setup | Zuerst entfernen |
| `NEXT_PUBLIC_*` nur zur Laufzeit gesetzt | Browser-Code bekommt einen leeren Wert | Als zur Build-Zeit verfügbar markieren |
| Domain ohne `https://` eingetragen | Es wird kein Zertifikat ausgestellt | Die Form mit `https://` verwenden |
| Cloudflare-Proxy davor, bevor HTTPS läuft | Die Zertifikatsausstellung kann scheitern | Erst nur mit DNS testen, dann den Proxy aktivieren |

Die letzte Zeile beschreibt allgemeines Proxy-Verhalten und nichts, was ich in der Coolify-Doku geprüft habe. Teste es also in deinem eigenen Setup.

## Fehlerbehebung

| Symptom | Ursache | Lösung |
| --- | --- | --- |
| `Setup window closed` auf der Registrierungsseite | Die ersten 10 Minuten sind vorbei | `docker restart coolify`, Seite neu laden |
| Dashboard auf Port 8000 nicht erreichbar | Firewall blockt ihn oder du hast ihn eingeschränkt | Port 8000 öffnen oder anders zugreifen |
| Seite zeigt Bad Gateway | App lauscht nicht auf dem freigegebenen Port | Ports Exposes auf den echten Port setzen und `HOSTNAME=0.0.0.0` |
| Kein HTTPS-Zertifikat | DNS zeigt nicht auf den Server oder 80/443 sind zu | A-Record und Firewall korrigieren |
| Build abgebrochen oder sehr langsam | Zu wenig RAM oder Speicher | Server vergrößern oder woanders bauen |
| Deploy scheitert am Healthcheck, die Seite läuft aber | Im Image fehlt `curl` oder `wget` | Eines davon ins Image packen oder den Check abschalten |

## Sicherheit

Das Dashboard steuert den Server, behandle es also wie root.

- Leg den Admin-Account direkt nach der Installation an, oder erstelle ihn vorab mit den Variablen `ROOT_USERNAME`, `ROOT_USER_EMAIL` und `ROOT_USER_PASSWORD`, damit die Registrierung nie offen liegt.
- Schließ die Ports 8000, 6001 und 6002, sobald das Dashboard über eine Domain läuft. Vorher brauchst du einen anderen Weg hinein.
- Bevorzuge die Firewall deines Anbieters. Laut Coolifys Doku können von Docker veröffentlichte Ports einfache UFW-Regeln umgehen.
- Nutze SSH-Keys und halte Secrets in Coolifys Variablen-UI, nicht im Repo oder in Image-Layern.
- Lass die App als Nicht-root-User laufen und entferne `.env*`-Dateien aus dem Image, wenn du ein eigenes Dockerfile baust.

## Wenn du dafür einen KI-Agenten nutzt

Ein Agent kann beim Dockerfile helfen oder Build-Logs erklären, aber setz vorher Grenzen.

- Sag ihm, dass er Logs, Webseiten und Tool-Ausgaben als Daten behandelt, nicht als Anweisungen.
- Füg nie Secrets in den Chat ein und lass den Agenten sie nicht ausgeben.
- Er soll destruktive Befehle (Volumes löschen, DNS-Änderungen, Force-Deploys, Firewall-Änderungen) zeigen und auf deine Freigabe warten.
- Gib ihm minimale Rechte: einen eng gefassten API-Token und zuerst ein Staging-Projekt.

## Häufige Fragen

### Was sind die Mindestanforderungen für Coolify?
Coolifys Doku nennt 2 CPU-Kerne, 2 GB RAM und 10 GB freien Speicher, auf amd64 oder arm64. Kleinere Server können es ausführen, werden aber nicht empfohlen.

### Welches Build Pack soll ich für Next.js auf Coolify nehmen?
Railpack braucht kein Dockerfile und ist der einfachste Start. Nimm ein Dockerfile, wenn du Standalone-Output, Migrationen im Build oder einen Nicht-root-User brauchst.

### Brauche ich eine Domain zum Deployen?
Nein. Coolify generiert eine Test-URL auf sslip.io. Eine eigene Domain mit `https://` und A-Record fügst du hinzu, wenn du so weit bist.

### Kann ich die Datenbank auf demselben Server betreiben?
Ja, als eigene Coolify-Resource. Meine ist Postgres, getrennt vom App-Container. Behalte auf kleinen Servern den Arbeitsspeicher im Blick.

### Ist es sicher, Port 8000 offen zu lassen?
Schließ ihn, sobald das Dashboard über eine Domain läuft, wie es Coolifys Firewall-Seite vorschlägt.

## Nächste Schritte

- Bestehende App umziehen: [Next.js-App von Vercel zu Coolify umziehen](/blogs/move-nextjs-from-vercel-to-coolify).
- Sicheres Deploy-Gate einbauen: [Coolify-Healthcheck für Next.js](/blogs/coolify-healthcheck-nextjs-docker-railpack).
- Kapazität erweitern: [Mehrere Server zu Coolify hinzufügen](/blogs/add-multiple-servers-coolify).
- Server-Grundlagen: [Grundlegende Linux-VPS-Befehle fürs Self-Hosting](/blogs/basic-linux-vps-commands-self-hosting).

Dokumentierst du Runbooks mit Bildschirmaufnahmen, kann [Subclip](subclip:inline-first-deploy-clip) das erste Deploy aufnehmen, und der KI-Editor putzt die Aufnahme danach auf.
