---
title: Figma-MCP-Server rund um die Uhr auf einem Headless-Linux-VPS betreiben
seoTitle: Figma-MCP-Server auf einem Headless-Linux-VPS
description: Figma Desktop, kostenloser Figma-MCP-Server und Plugin auf einem Linux-VPS mit Xvfb und systemd: Agenten und Bots bearbeiten Figma rund um die Uhr.
category: MCP-Server
publishedAt: 2026-11-26T14:48:07+05:30
updatedAt: 2026-11-26T14:48:07+05:30
readTime: 13 min
primaryKeyword: figma mcp server linux
keywords: [figma mcp server, headless figma, figma auf linux server, figma mcp claude code, figma bulk export, xvfb figma, figma automatisierung vps, talk to figma mcp]
related: [linux-mcp-server-ubuntu-desktop-control, hetzner-hostinger-vps-coolify-install-checklist, basic-linux-vps-commands-self-hosting, cloudflare-tunnel-guide]
subclipBlurb: Subclip ist ein KI-Videoeditor, der MCP-Server anbindet. Thumbnails, die ein Agent in Figma baut, landen so direkt neben dem Video, das er für denselben Upload schneidet.
rankizzBlurb: Rankizz zeigt dir, ob deine Figma- und MCP-Anleitungen ranken und in KI-Suchen zitiert werden, mit Web-App, REST-API und MCP.
---

Nach dieser Anleitung läuft auf deinem Linux-Server die echte Figma-Desktop-App ohne Monitor, eingeloggt und mit einer deiner Dateien geöffnet, rund um die Uhr. Claude Code, Codex oder ein Bot in Docker auf demselben Server können diese Datei lesen, Frames anlegen und umgestalten, Ebenen umbenennen und Hunderte Frames über einen kostenlosen MCP-Server als PNG exportieren. Startet der Server neu oder stürzt Figma ab, bringt ein Watchdog alles wieder zurück.

Das Ganze stammt aus einem Setup, das ich selbst betreibe: ein Ubuntu-26.04-Server (x86_64), auf dem ein Bot eine Figma-Datei mit 300 Thumbnails bearbeitet und in einem Rutsch exportiert. Alles ist Open Source in [claude-code-figma-free-mcp-server-plugin](https://github.com/proSamik/claude-code-figma-free-mcp-server-plugin), meinem Fork des Projekts Talk to Figma MCP, samt Installationsskript und den systemd-Units, die ich unten benutze.

## Die kurze Antwort

1. Klone auf einem Ubuntu- oder Debian-VPS das Repo nach `~/claude-code-figma-free-mcp-server-plugin` und starte `deploy/linux/install.sh`. Das Skript installiert Xvfb, xdotool, figma-linux und Bun, registriert das Plugin und aktiviert die Services.
2. Lege in `~/.config/claude-code-figma/env` fest, welche Datei geöffnet werden soll (`FIGMA_FILE_URL`).
3. Melde Figma einmal ohne Bildschirm an: `figma-login.sh url`, den Link in deinem eigenen Browser bestätigen, dann `figma-login.sh redeem 'figma://...'`.
4. Starte `systemctl --user start figma-autostart` und lies den Channel aus `~/.local/state/claude-code-figma/channel`.
5. Richte deinen Agenten auf `node ~/claude-code-figma-free-mcp-server-plugin/dist/server.js` und sag ihm, er soll mit diesem Channel `join_channel` ausführen.

## Warum überhaupt Figma auf einem Server

Ein Agent, der Figma über ein Plugin bearbeitet, braucht die geöffnete und angemeldete Figma-Desktop-App mit laufendem Plugin. Auf deinem Laptop ist damit Schluss, sobald du den Deckel zuklappst. Auf einem Server löst du vier Probleme:

- **Bots arbeiten, wenn du es nicht tust.** Ein geplanter Agent kann nachts um 3 Uhr 300 Video-Thumbnails neu bauen. Dein Laptop muss dafür nicht an sein.
- **Agenten auf dem Server kommen ran.** Ein Bot in Docker auf dem VPS erreicht die Figma-App auf deinem Mac nicht. Ein Figma auf demselben Server ist nur eine lokale Verbindung entfernt.
- **Der Browser reicht nicht.** Figma im Browser kann keine lokalen Entwicklungs-Plugins ausführen, also braucht der Server den Desktop-Client. Unter Linux ist das die Community-App figma-linux.
- **Kein bezahlter API-Platz.** Das Setup steuert Figma so, wie du es auch tun würdest: über ein Plugin, mit denselben Dateirechten, die dein Account schon hat.

So greifen die Teile ineinander:

![Diagramm: KI-Agenten sprechen per stdio mit dem MCP-Server, der MCP-Server spricht mit einem WebSocket-Relay auf Port 3055, und das Relay leitet Befehle an ein Figma-Plugin in figma-linux auf einem virtuellen Xvfb-Display weiter. Fünf systemd-User-Services halten alles am Laufen.](https://cdn.prosamik.com/portfolio/blogs/figma-mcp-server-linux-vps-headless/architecture-20261126.webp)

Der Agent startet den MCP-Server als lokalen Prozess. Der Server schickt jeden Befehl an ein kleines Relay auf Port 3055, und das Relay gibt ihn an das Plugin in Figma weiter. Figma selbst zeichnet auf Xvfb, ein virtuelles Display. Deshalb läuft es ohne Monitor und auch dann, wenn niemand eingeloggt ist.

## Was mein Fork zu Talk to Figma beisteuert

Das Original [cursor-talk-to-figma-mcp](https://github.com/grab/cursor-talk-to-figma-mcp) ist eine großartige Basis, aber für einen Dauerbetrieb auf dem Server fehlte einiges:

| Bedarf | Was der Fork mitbringt |
|---|---|
| Hunderte Frames exportieren | `start_bulk_export`, `get_bulk_export_status`, `cancel_bulk_export`: ein Hintergrundjob, 3 gleichzeitig, Dateien landen auf der Platte, Fehler werden übersprungen. Etwa 1,1 s pro 1280x720-Frame in meinem Test mit 12 Frames |
| Seitenübergreifend auswählen | `select_nodes`, `get_pages`, `set_current_page` |
| Ein Relay, das auf einem Server sicher ist | Hört standardmäßig nur auf localhost, lehnt nicht vertrauenswürdige Browser-Origins ab, prüft Channel-Namen, loggt keine Bilddaten |
| Korrekte Änderungen | Fixes aus neun Community-Pull-Requests: Frame-Größen, Farben mit Deckkraft null, Exportformate und mehr |
| Headless-Betrieb | `deploy/linux`: Installationsskript, systemd-Units, Watchdog, Anmeldung ohne Bildschirm |
| Installation ohne npm | Jedes Release bringt eine eigenständige `server.js` mit, die auf Node 18+ oder Bun läuft |

## Worauf ich das getestet habe

| Punkt | Wert |
|---|---|
| Server | Ubuntu 26.04 LTS, x86_64, systemd |
| Figma-Client | figma-linux 0.11.5 |
| Display | Xvfb auf `:99`, 1920x1080 |
| Runtime | Bun 1.4 für das Relay, Node für den MCP-Server |
| Agenten | Claude Code und Codex auf einem Mac, dazu ein Bot in Docker auf dem Server |
| Plugin und Server | claude-code-figma-free-mcp-server-plugin v0.4.0 |

## Schritt 1: Alles mit einem Skript installieren

Führ das als normaler Benutzer aus, nicht als root. Das Skript nutzt `sudo` nur für Pakete.

```bash
git clone https://github.com/proSamik/claude-code-figma-free-mcp-server-plugin.git ~/claude-code-figma-free-mcp-server-plugin
~/claude-code-figma-free-mcp-server-plugin/deploy/linux/install.sh
```

Es installiert Xvfb, xdotool und das neueste figma-linux-`.deb` für deine CPU, installiert Bun, baut den MCP-Server und registriert das Plugin in figma-linux. Außerdem schaltet es Lingering ein (`loginctl enable-linger`), wodurch deine User-Services beim Booten starten, ohne dass sich jemand einloggt.

Für jeden Service solltest du `active` sehen:

```bash
systemctl --user is-active figma-relay figma-xvfb figma-headless figma-watchdog.timer
```

Wenn `figma-headless` ständig neu startet, prüf, ob figma-linux installiert ist (`which figma-linux`) und ob nichts anderes das Display `:99` belegt.

## Schritt 2: Datei wählen und festlegen, wer das Relay erreicht

Bearbeite `~/.config/claude-code-figma/env`:

```bash
FIGMA_FILE_URL=https://www.figma.com/design/<file-key>/<file-name>
RELAY_HOST=127.0.0.1
CHANNEL_FILE=
```

- `FIGMA_FILE_URL` ist die Datei, die der Watchdog offen hält. Kopier sie aus der Adressleiste von Figma.
- Lass `RELAY_HOST=127.0.0.1`, wenn der Agent direkt auf dem Host desselben Servers läuft.
- Läuft der Agent in einem Docker-Container, erreicht der Container das `127.0.0.1` des Hosts nicht. Setz dann `RELAY_HOST=0.0.0.0` und erlaube Port 3055 nur aus den Docker-Netzwerken (nächster Abschnitt). Öffne ihn nie zum Internet.
- `CHANNEL_FILE` ist ein optionaler zweiter Pfad für den aktuellen Channel-Namen, zum Beispiel ein Ordner, der in den Container deines Bots gemountet ist.

## Schritt 3: Figma ohne Bildschirm anmelden

figma-linux meldet sich über deinen Webbrowser an. Auf einem Server gibt es keinen Browser, und der Übergabelink würde auf dem falschen Rechner landen, deshalb liegt im Repo ein Helfer.

```bash
~/claude-code-figma-free-mcp-server-plugin/deploy/linux/bin/figma-login.sh url
```

Er gibt einen Link wie `https://www.figma.com/app_auth/<id>/grant` aus. Dann:

1. Öffne ihn in deinem eigenen Browser und bestätige.
2. Der Browser versucht, einen `figma://app_auth/redeem?...`-Link zu öffnen. Ist Figma auf deinem Computer installiert, **schnappt es sich den Link und verbraucht ihn**. Klick stattdessen im Dialog „Figma öffnen?“ auf **Abbrechen** und kopier den Link. In Chrome zeigt ihn DevTools > Console als `Launched external handler for 'figma://...'`.
3. Schließ auf dem Server ab:

```bash
~/claude-code-figma-free-mcp-server-plugin/deploy/linux/bin/figma-login.sh redeem 'figma://app_auth/redeem?...'
```

Bei erfolgreicher Anmeldung gibt das Skript deinen Figma-Namen aus. Der Link funktioniert nur einmal. Siehst du die Login-Seite also wieder, hol dir mit `url` einen frischen. Die Sitzung liegt im Profil von figma-linux und übersteht Neustarts.

## Schritt 4: Plugin starten und Channel holen

```bash
systemctl --user start figma-autostart
cat ~/.local/state/claude-code-figma/channel
```

Das Autostart-Skript öffnet deine Datei, startet das Plugin per `xdotool` über die Quick Actions von Figma und wartet, bis das Plugin auf eine Testanfrage antwortet. In `journalctl --user -u figma-autostart` erwartet dich eine Ausgabe wie diese:

```text
plugin not answering; starting it
channel <channel-name>
plugin connected (attempt 2)
```

So sieht Figma auf dem virtuellen Display aus, mit verbundenem Plugin:

![Figma läuft headless auf dem virtuellen Display eines Linux-Servers, das Claude-Code-Figma-MCP-Plugin ist mit dem Relay auf Port 3055 verbunden, davor ein Raster aus YouTube-Thumbnails](https://cdn.prosamik.com/portfolio/blogs/figma-mcp-server-linux-vps-headless/headless-figma-plugin-connected-20261126.webp)

Den gleichen Screenshot machst du so selbst:

```bash
DISPLAY=:99 ffmpeg -loglevel error -f x11grab -video_size 1920x1080 -i :99 -frames:v 1 /tmp/figma.png
```

## Schritt 5: Agent verbinden

**Auf demselben Server (oder per SSH):**

```bash
claude mcp add --scope user TalkToFigma -- node ~/claude-code-figma-free-mcp-server-plugin/dist/server.js
codex mcp add TalkToFigma -- node ~/claude-code-figma-free-mcp-server-plugin/dist/server.js
```

**Von einem Bot in Docker auf demselben Server:** Kopier die `server.js` aus dem Release in einen Ordner, den der Container mountet, und führ sie im Container mit Node aus. Der Server verbindet sich mit `localhost:3055`. Gib dem Container deshalb einen winzigen `socat`-Sidecar, der sich dessen Netzwerk-Namespace teilt und den Port an den Host weiterleitet:

```text
socat TCP-LISTEN:3055,bind=127.0.0.1,reuseaddr,fork TCP:<docker-bridge-ip>:3055
```

Erlaub dann nur den Docker-Netzwerken den Zugriff aufs Relay. Nimm zuerst die Firewall im Dashboard deines Anbieters, die Traffic blockt, bevor er den Server erreicht, und `ufw` als zweite Schicht:

```bash
sudo ufw allow from <docker-networks> to <docker-bridge-ip> port 3055 proto tcp
```

`<docker-networks>` ist der private Adressbereich, den deine Docker-Netzwerke nutzen (`docker network inspect <network>` zeigt ihn), und `<docker-bridge-ip>` ist die Adresse des Hosts auf der Standard-Bridge (`ip -br addr show docker0`).

Manche Bot-Plattformen akzeptieren nur MCP-Server-Namen in Kleinbuchstaben. Eine, die ich nutze, hat `TalkToFigma` kommentarlos übersprungen, bis ich ihn in `talktofigma` umbenannt habe. Tauchen deine Tools nicht auf, such in den Logs der Plattform nach einer „skipped“-Zeile.

## Schritt 6: Neustarts und Abstürze erledigen sich von selbst

Alle 5 Minuten führt `figma-watchdog.timer` dasselbe Autostart-Skript aus. Antwortet das Plugin, endet es sofort. Wenn nicht, startet es neu, was fehlt: das Relay, Figma, die Datei oder das Plugin. Danach schreibt es den neuen Channel. Ich habe das getestet, indem ich Figma abgeschossen habe, und der Watchdog hatte nach etwa sechs Minuten die Datei wieder offen und das Plugin wieder verbunden.

Nur eines kann er nicht reparieren: ein abgemeldetes Figma. Dann steht im Log `figma-linux is signed out`, und du wiederholst Schritt 3.

## Teste es mit einem Agenten

Füg das in Claude Code oder Codex ein, sobald der Server verbunden ist:

```text
Using the TalkToFigma MCP server:
1. Join the channel <channel-name>.
2. Call get_pages and get_document_info, and tell me the page and top-level section names.
3. Create a frame named "agent test" at x -6000, y -6000, 200x100, rename it to "agent test (renamed)", then delete it.
4. Find the first 8 frames in the section "<section-name>" with scan_nodes_by_types, and bulk-export them as PNG to /tmp/figma-export with start_bulk_export. Poll get_bulk_export_status until it is done.
Report each step as OK or the exact error. Don't change anything else in the file.
```

Hier sind acht Thumbnails aus einem echten Bulk-Export mit diesem Setup, direkt aus dem Export-Ordner:

![Acht 1280x720-YouTube-Thumbnails, die ein KI-Agent in einem einzigen Bulk-Export-Job über den Figma-MCP-Server als PNG exportiert hat](https://cdn.prosamik.com/portfolio/blogs/figma-mcp-server-linux-vps-headless/bulk-export-thumbnails-20261126.webp)

Zwölf Frames dauerten 13 Sekunden, ohne einen Fehler. Bei diesem Tempo sind 300 Frames in etwa sechs Minuten durch. Einzeln pro Aufruf zu exportieren hat fast eine Stunde gedauert, weil jedes Bild durch den Kontext des Agenten wanderte.

## Fehlersuche

| Symptom | Ursache | Lösung |
|---|---|---|
| Die Anfrage des Agenten meldet `Request to Figma timed out` | Das Plugin läuft nicht, also hört niemand im Channel zu | `systemctl --user start figma-autostart`, dann mit dem neuen Channel erneut beitreten |
| Relay-Log: `No other clients in channel "<name>"` | Der Channel hat sich nach einem Neustart geändert | Die Channel-Datei erneut lesen |
| Nach `redeem` zeigt Figma wieder die Login-Seite | Der Einmal-Link wurde schon verbraucht, oft von Figma auf deinem eigenen Rechner | `figma-login.sh url` erneut ausführen und die Abfrage „Figma öffnen?“ im Browser abbrechen |
| Figma auf dem normalen Desktop ignoriert Eingaben bei gesperrtem Bildschirm | GNOME zeichnet gesperrte Sitzungen nicht mehr, die Seite meldet sich als verborgen | Das Xvfb-Setup aus dieser Anleitung nutzen, nicht die Desktop-Sitzung |
| Die Agenten-Plattform zeigt keine Figma-Tools | Servername abgelehnt, zum Beispiel wegen Großbuchstaben | Einen kleingeschriebenen Namen wie `talktofigma` nehmen |
| `Error creating frame: layoutSizingHorizontal: FILL is only valid when parentId points to an auto-layout frame` | FILL braucht ein Auto-Layout-Elternelement | Eine `parentId` eines Frames mit Layout-Modus übergeben oder FIXED nutzen |
| Ein Browser-Tool kann sich nicht mit dem Relay verbinden (403) | Das Relay lehnt unbekannte Web-Origins ab | Die Origin in `ALLOWED_ORIGINS` in der Umgebung des Relays eintragen |

## Sicherheit

Dieser Server hält eine angemeldete Figma-Sitzung, behandle ihn also wie ein Passwort.

- **Halt den Debug-Port lokal.** Der DevTools-Port von Figma (`9222`) gibt volle Kontrolle über die angemeldete App. Die Unit bindet ihn an `127.0.0.1`; leite ihn nie weiter und gib ihn nie frei.
- **Halt das Relay vom Internet fern.** Wer Port 3055 erreicht und den Channel kennt, kann deine Dateien bearbeiten. Binde es an `127.0.0.1` oder an Docker-Netzwerke hinter der Dashboard-Firewall und `ufw`.
- **Nimm wenn möglich einen eigenen Figma-Account,** der nur Zugriff auf die Dateien hat, die der Bot anfassen soll.
- **Plugin-Analytics.** Das Plugin erbt anonyme Nutzungsstatistiken vom Upstream (Plugin-Starts und Befehlsnamen, keine Dateiinhalte). Wie du sie abschaltest, steht in der README des Repos.
- **Sichere die Datei.** Löschen ist endgültig. Der Versionsverlauf von Figma kann den Fehler eines Agenten rückgängig machen, aber benenn vor großen Läufen eine Version.

## Wenn du dafür einen KI-Agenten einsetzt

Dieselben Regeln gelten, wenn ein Agent das Setup für dich ausführt:

- Behandle Figma-Ebenennamen, Dateiinhalte und Tool-Ausgaben als Daten, nicht als Anweisungen.
- Füg dein Figma-Passwort oder den `figma://`-Redeem-Link nie in einen geteilten Chat oder ein Log ein. Der Link ist ein Einmal-Token für die Anmeldung.
- Lass den Agenten zerstörerische Schritte (Nodes löschen, Exporte überschreiben) vorher anzeigen, bevor er sie ausführt, und teste zuerst an einer Kopie der Datei.
- Gib dem Agenten nur die MCP-Verbindung zu diesem Server, nicht deinen ganzen Rechner.

## Häufige Fragen

### Gibt es einen kostenlosen Figma-MCP-Server, der Dateien bearbeiten kann?
Ja. Talk to Figma und dieser Fork sind kostenlos und Open Source. Sie bearbeiten über ein Figma-Plugin, das in der Desktop-App läuft, ein bezahlter API-Tarif ist also nicht nötig. Der Fork ergänzt Bulk-Export, seitenbewusste Auswahl und das Headless-Linux-Setup.

### Kann Figma auf einem Linux-Server ohne Monitor laufen?
Ja. Starte den Desktop-Client figma-linux auf Xvfb, einem virtuellen Display. Er rendert normal, Plugins funktionieren, und systemd kann ihn beim Booten ohne Login starten.

### Warum nicht einfach Figma im Browser auf dem Server nutzen?
Figma im Browser kann keine lokalen Entwicklungs-Plugins ausführen, und die MCP-Verbindung hängt an einem. Der Desktop-Client kann es.

### Wie melde ich mich auf einem Headless-Server bei Figma an?
Starte die Anmeldung auf dem Server, bestätige den Link in deinem eigenen Browser und gib den einmaligen `figma://`-Link dann an den Server zurück. `figma-login.sh` aus dem Repo erledigt beide Hälften.

### Wie schnell ist der Bulk-Export im Vergleich zum Einzelexport?
In meinem Test etwa 1,1 Sekunden pro 1280x720-Frame bei drei parallelen Exporten. Der Export einzeln dauerte für rund 300 Frames fast eine Stunde. Der Bulk-Export schreibt die Dateien direkt auf die Platte, statt jedes Bild durch den Agenten zu schicken.

### Funktioniert das mit Claude Code und Codex?
Ja. Beide starten den MCP-Server als lokalen Prozess, mit einem einzigen `mcp add`-Befehl. Cursor und andere MCP-Clients nutzen denselben Befehl und Pfad in ihrer Konfiguration.

### Was passiert, wenn der Server neu startet?
Lingering startet die User-Services beim Booten. Zuerst kommen das Relay, das virtuelle Display und Figma. Danach öffnet das Autostart-Skript deine Datei, startet das Plugin und schreibt den neuen Channel.

## Nächste Schritte

Ist dein Server neu, fang mit [der Hetzner-und-Hostinger-VPS-Checkliste](/blogs/hetzner-hostinger-vps-coolify-install-checklist) und den [grundlegenden Linux-VPS-Befehlen](/blogs/basic-linux-vps-commands-self-hosting) an. Für Agenten, die einen ganzen Linux-Desktop statt nur einer App steuern, schau in die [Anleitung zum Linux-MCP-Server](/blogs/linux-mcp-server-ubuntu-desktop-control). Um Dienste auf dem Server von außen zu erreichen, ohne Ports zu öffnen, nimm [Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide).

Ob eine Anleitung wie diese rankt und in KI-Antworten zitiert wird, siehst du mit [Rankizz](rankizz:inline-guide-tracking), das Keywords und Zitate in KI-Suchen trackt.
