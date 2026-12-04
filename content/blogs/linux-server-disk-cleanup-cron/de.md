---
title: So räumst du die Festplatte deines Linux-Servers automatisch auf (und was du nie löschen darfst)
seoTitle: Linux-Server-Festplatte automatisch aufräumen
description: Ein tägliches Cron-Skript gibt Speicherplatz auf dem Linux-Server frei: Docker-Build-Cache, Paket-Caches, Journal, alte Temp-Dateien. Plus alles, was tabu ist.
category: Self-Hosting
publishedAt: 2026-12-01T06:32:00+05:30
updatedAt: 2026-12-01T06:32:00+05:30
order: 143
readTime: 13 min
primaryKeyword: linux server festplatte aufräumen
keywords: [linux festplatte aufräumen skript, speicherplatz freigeben ubuntu server, docker builder prune cron, docker image prune dangling, journalctl vacuum, npm cache leeren server, tmp voll tmpfs, rust target ordner löschen, cronjob aufräumen ubuntu, docker container prune gefahr]
related: [basic-linux-vps-commands-self-hosting, hetzner-hostinger-vps-coolify-install-checklist, coolify-backups-s3-r2, host-nextjs-on-vps-with-coolify]
subclipBlurb: Subclips Linux-Build legt Chromium- und Render-Caches auf der Platte ab, deshalb leert mein Cleanup-Skript sie nach Zeitplan. Subclip nimmt außerdem Bildschirm-Demos auf und schneidet sie.
rankizzBlurb: Rankizz zeigt dir, ob deine Self-Hosting-Guides bei Google ranken und von KI-Suchen zitiert werden, per Web-App, REST-API und MCP-Server.
---

Ein Linux-Server, der Docker-Images baut, Tests ausführt und Pakete installiert, füllt seine Platte erst langsam und dann ganz plötzlich. Hier zeige ich dir das tägliche Cleanup-Skript, das auf meinem eigenen Linux-Rechner per Cron läuft: was es löscht, nach welcher Regel es das tut und was es auf keinen Fall anfassen darf. Dazu die zwei Fehler, von denen ich diese Liste habe.

Der Guide ist für alle, die einen selbst gehosteten Server oder einen Linux-Rechner zu Hause mit Docker, Node, Python oder Rust betreiben. Er stammt aus einem echten Setup: Ein Cleanup brachte die Root-Platte von 72 % auf 55 % Belegung, eine zweite Runde zwei Tage später von 56 % auf 54 %, und die `/tmp`-Partition von 46 % auf 4 %. Die Pfade unten sind bewusst allgemein gehalten.

![Diagramm: Ein Cronjob um 03:30 startet auto-clean.sh. Links die grüne Liste dessen, was jede Nacht gelöscht wird: Docker-Dangling-Images, Docker-Build-Cache, npm-, pip-, uv-, bun- und cargo-Caches, der npx-Cache, der Browser-Cache nur bei geschlossenem Browser, das Journal bis auf 7 Tage oder 100 MB, eigene /tmp-Ordner älter als 3 Tage, Download-Ordner älter als 7 Tage, Rust-target-Ordner, die 7 Tage unbenutzt sind, und alte rotierte Logs. Rechts die rote Liste dessen, was übersprungen wird: gestoppte Container, Docker-Volumes, Backups, App-Datenordner, Sprach- und Machine-Learning-Modelle, Playwright-Browser, das Coolify-Helper-Image und Session-Ordner in /tmp wie claude, tmux und ssh.](https://cdn.prosamik.com/blogs/linux-server-disk-cleanup-cron/cleanup-buckets-20261201.svg)

## Die kurze Antwort

1. Finde zuerst heraus, was groß ist: `df -h`, `docker system df` und `du` auf deinen Cache-Ordnern im Home.
2. Lösche nur, was sich von selbst neu aufbaut: Docker-Dangling-Images und Build-Cache, Paketmanager-Caches, das Journal über einem Limit, alte Temp-Ordner.
3. Nimm Altersregeln (`find -mtime +3`), damit nichts in Benutzung gelöscht wird, und überspring Session-Ordner in `/tmp`.
4. Prune nie Container oder Volumes, und fass nie Backups, App-Daten oder heruntergeladene Modelle an.
5. Lass es täglich per Cron mit einer Log-Datei laufen und schau nach dem ersten Lauf ins Log.

```bash
docker image prune -f && docker builder prune -af
journalctl --vacuum-time=7d --vacuum-size=100M
find /tmp -maxdepth 1 -user "$USER" -mtime +3 ! -name 'tmux-*' ! -name 'ssh-*' -exec rm -rf {} +
```

## Worauf ich das getestet habe

| Punkt | Wert |
|---|---|
| Maschine | Ein Ubuntu-Rechner, den ich als Linux-Server nutze (Docker, Coolify, Testläufe) |
| Root-Platte | 110 GB |
| `/tmp` | Ein eigenes tmpfs mit 3,6 GB (im Arbeitsspeicher) |
| Workload | Docker-Image-Builds, Node- und Python-Tools, Rust-Builds, End-to-End-Tests meiner Desktop-App mit einem Headless-Browser |
| Zeitplan | Täglich um 03:30 aus der Crontab meines Users |
| Log | Eine Log-Datei in meinem Home-Ordner, bei jedem Lauf erweitert |

## Schritt 1: Schau, was den Platz belegt

Fang nicht an zu löschen, bevor du hingeschaut hast. Diese drei Befehle decken die meisten Server ab:

```bash
df -h / /tmp                       # how full each filesystem is
docker system df                   # images, containers, volumes and build cache
du -sh ~/.cache/* ~/.npm ~/snap ~/Downloads 2>/dev/null | sort -h | tail -15
```

Auf meiner Kiste zeigte `df` vor der zweiten Runde die Root-Platte bei 56 % und `/tmp` bei 46 %. Die größten Ordner im Home waren die Playwright-Browser (681 MB), der wartende Update-Installer meiner App (415 MB), der npm-Cache (270 MB) und der Brave-Browser-Cache (214 MB). Diese Liste zeigte mir, was ins Skript gehört, aber auch, was nicht: Die Playwright-Browser brauchen die Tests.

Mehr zu `df`, `du` und Co. findest du unter [grundlegende Linux-VPS-Befehle fürs Self-Hosting](/blogs/basic-linux-vps-commands-self-hosting).

## Schritt 2: Sortiere alles in löschen oder behalten

Jeder Punkt im Skript besteht einen Test: **Kommt es von selbst wieder, wenn es weg ist, und geht in der Zwischenzeit etwas kaputt?**

| Löschen (baut sich selbst neu auf) | Behalten (für immer weg oder gerade gebraucht) |
|---|---|
| Docker-Dangling-Images (Image-Reste ohne Tag nach Rebuilds) | Gestoppte Container (können Zustand halten oder später gebraucht werden) |
| Docker-Build-Cache | Docker-Volumes (Datenbanken, Uploads) |
| npm-, pip-, uv-, bun- und cargo-Caches | Backups |
| npx-Cache | App-Datenordner |
| Browser-Cache, wenn der Browser geschlossen ist | Heruntergeladene Sprach- und ML-Modelle |
| Journal über 7 Tage oder 100 MB | Browser, die deine Tests brauchen (Playwright) |
| Alte rotierte Logs (`*.gz`, `*.1`) | Images, die deine Plattform zum Deployen braucht (Coolifys Helper-Image) |
| Eigene `/tmp`-Ordner, die älter als ein paar Tage sind | Session-Ordner in `/tmp` (tmux, ssh, Agent-Sessions) |
| Build-Ausgaben wie Rust-`target/`-Ordner, die eine Woche nicht gebaut wurden | Quellcode neben diesen Build-Ordnern |
| Alte Installer, die du vor mehr als einer Woche heruntergeladen hast | Setup-Pakete, die du noch benutzt |

Die rechte Spalte ist die wichtigere. Ein Cleanup-Skript, das 10 GB freigibt und dabei ein Datenbank-Volume löscht, ist eine Katastrophe.

## Schritt 3: Schreib das Skript

Hier die Grundform von meinem, absichtlich vereinfacht. Jeder Block ist unabhängig, ein fehlschlagender Befehl stoppt also nicht den Rest.

```bash
#!/bin/bash
# ~/bin/auto-clean.sh  (daily cleanup; simplified on purpose)
set -u
log() { echo "$(date -u +%FT%TZ) $*"; }
log "start: $(df -h / | tail -1 | awk '{print $5}') used"

# 1. Docker: dangling images and build cache only. NEVER container or volume prune.
docker image prune -f
docker builder prune -af

# 2. Package manager caches (all rebuild on the next install)
npm cache clean --force 2>/dev/null
rm -rf ~/.npm/_npx
pip cache purge 2>/dev/null
uv cache clean 2>/dev/null
bun pm cache rm 2>/dev/null
rm -rf ~/.cargo/registry/cache

# 3. Browser cache, only while the browser is closed
pgrep -x brave >/dev/null || rm -rf ~/.cache/BraveSoftware

# 4. Old temp folders I own, except live session folders
find /tmp -maxdepth 1 -mindepth 1 -user "$USER" -mtime +3 \
  ! -name 'claude-*' ! -name 'tmux-*' ! -name 'ssh-*' -exec rm -rf {} +

# 5. Old downloads and stale Rust build output
find ~ -maxdepth 1 -name 'dl-*' -mtime +7 -exec rm -rf {} +
find ~/code -maxdepth 3 -type d -name target -mtime +7 -prune -exec rm -rf {} +

# 6. System: needs root (see Step 4)
sudo -n apt-get clean
sudo -n apt-get -y autoremove
sudo -n journalctl --vacuum-time=7d --vacuum-size=100M
sudo -n find /var/log -type f \( -name '*.gz' -o -name '*.[0-9]' \) -mtime +7 -delete

log "end: $(df -h / | tail -1 | awk '{print $5}') used"
```

Anmerkungen zu den Stellen, die Vorsicht brauchen:

- **`docker builder prune -af`** entfernt den gesamten Build-Cache, nicht nur alte Einträge. Dein nächster Image-Build ist einmal langsamer. Wenn du oft baust, nimm `--filter until=72h`, um frische Layer zu behalten.
- **`docker image prune -f`** ohne `-a` entfernt nur Dangling-Images, also die Reste ohne Tag. Images in Benutzung und getaggte Images bleiben. `-a` würde auch jedes Image löschen, das kein laufender Container nutzt, darunter solche, die ein gestoppter Dienst zum Neustart braucht.
- **Die Browser-Prüfung** ist wichtig. Löschst du den Cache eines offenen Browsers, kann die laufende Sitzung kaputtgehen.
- **`-mtime +7` auf `target/`** prüft die Änderungszeit des Ordners selbst, und die ändert sich, wenn der Build hineinschreibt. Ein Projekt, das du gestern gebaut hast, behält seinen Ordner. Bei mir sind so 557 MB aus einem alten Rust-Projekt frei geworden.
- **Ich räume auch app-spezifische Caches auf**: die Render-Caches meiner Desktop-App, einen Headless-Chromium-Cache, wartende Update-Installer (sie werden bei Bedarf neu geladen), Staging-Ordner von Release-Smoke-Tests, die älter als einen Tag sind, und alte Versionen eines CLI, das seine Releases nebeneinander ablegt (die `current` bleibt). Ergänz deine eigenen genauso: eine Zeile pro Eintrag, mit einem Kommentar, warum das sicher ist.

Führ es einmal von Hand aus und lies die Ausgabe:

```bash
chmod +x ~/bin/auto-clean.sh
~/bin/auto-clean.sh 2>&1 | tee -a ~/logs/auto-clean.log
```

Du solltest eine Start- und eine Endzeile mit dem Plattenfüllstand sehen, dazu `Total reclaimed space`-Zeilen von Docker.

## Schritt 4: Plane es mit Cron

Füg deiner User-Crontab eine Zeile hinzu:

```bash
crontab -e
# add:
30 3 * * * $HOME/bin/auto-clean.sh >> $HOME/logs/auto-clean.log 2>&1
```

Die Systemschritte im Skript nutzen `sudo -n`, das fehlschlägt, statt nach einem Passwort zu fragen. Entweder erlaubst du genau diese Befehle in einer sudoers-Datei ohne Passwort, oder du verlegst den Systemteil in die Crontab von root. Gib deinem User nicht sudo ohne Passwort für alles, nur damit ein Cleanup-Skript läuft.

```text
# /etc/sudoers.d/auto-clean  (edit with: sudo visudo -f /etc/sudoers.d/auto-clean)
<user> ALL=(root) NOPASSWD: /usr/bin/apt-get clean, /usr/bin/apt-get -y autoremove, /usr/bin/journalctl --vacuum-time=7d --vacuum-size=100M
```

Wenn du Coolify nutzt, kannst du das Skript auch als Coolify Scheduled Task auf dem Host laufen lassen, dann erscheint die Ausgabe jedes Laufs im Dashboard. Siehe [Coolify Scheduled Tasks auf dem Host ausführen](/blogs/coolify-scheduled-tasks-on-host-nsenter).

Heb vor jeder Änderung eine Kopie des Skripts auf (`cp auto-clean.sh auto-clean.sh.bak-<date>`). Wenn sich eine neue Regel als falsch herausstellt, willst du die vorherige Version mit einem Befehl zurückhaben.

## Was es freigegeben hat

![Diagramm: Was das Cleanup auf meinem Linux-Rechner freigegeben hat. Die Root-Platte war vor dem ersten Cleanup zu 72 % belegt und nach einem manuellen Cleanup zu 55 %. Bei normaler Nutzung waren es zwei Tage später 56 %, und nach den neuen Regeln 54 %. Separat dazu war das tmpfs unter /tmp voll, und Testläufe schlugen fehl. Nach dem Entfernen der Reste und dem Verschieben der Testdateien in den Home-Ordner sank /tmp auf 46 % und dann auf 4 %.](https://cdn.prosamik.com/blogs/linux-server-disk-cleanup-cron/disk-results-20261201.svg)

| Runde | Was ich entfernt habe | Ergebnis |
|---|---|---|
| Erste (manuell, dann täglich gemacht) | Docker-Build-Cache und Dangling-Images, Paket-Caches, apt, Journal, alte CLI-Releases | Root-Platte von 72 % auf 55 % Belegung |
| Zweite, zwei Tage später | npx-Cache (265 MB), Brave-Cache (214 MB), Journal von 468 MB auf 100 MB gekürzt, ein altes Rust-`target/` (557 MB), ein alter Installer-Download (264 MB), ein wartender App-Update-Installer (415 MB), Reste in `/tmp` (eine Repo-Kopie mit 660 MB, ein Installer mit 413 MB, ein Scratch-Ordner mit 399 MB) | Root-Platte von 56 % auf 54 % Belegung (47 GB auf 49 GB frei); `/tmp` von 2,0 GB auf 3,5 GB frei, von 46 % auf 4 % Belegung |

Die erste Runde bringt am meisten. Danach hält der tägliche Lauf die Platte stabil, statt große Brocken freizugeben.

## Was zuerst schiefging

### docker container prune hat einen Container gelöscht, den ich brauchte

Eine frühe Version des Skripts führte `docker container prune -f` aus. Der Befehl entfernt jeden gestoppten Container. Einer davon war ein gestoppter Helper-Container, den eine meiner selbst gehosteten Apps bei Bedarf startet. Die App hat ihn neu angelegt, diesmal ging also nichts verloren, aber darauf will ich mich nicht verlassen. Gestoppt heißt nicht ungenutzt: Ein Container kann absichtlich gestoppt sein und trotzdem Zustand oder Konfiguration halten.

Die Regel jetzt: **kein `docker container prune`, kein `docker volume prune`, kein `docker system prune`**. Nur Dangling-Images und Build-Cache. Wenn du gestoppte Container loswerden willst, schau sie dir an und entferne sie dann einzeln beim Namen.

### Ein volles /tmp hat Testläufe kaputtgemacht

`/tmp` ist auf dieser Kiste ein tmpfs mit 3,6 GB, das im Arbeitsspeicher liegt und viel kleiner ist als die Platte. Meine Release-Skripte haben für jeden End-to-End-Testlauf einen App-Build mit 480 MB nach `/tmp` kopiert, und fehlgeschlagene Läufe haben ihre Ordner und virtuellen Displays zurückgelassen. Nach ein paar Fehlschlägen war `/tmp` voll, und die nächsten Testläufe scheiterten auf verwirrende Weise, die mit der App nichts zu tun hatte.

Zwei Fixes:

- Testdateien landen jetzt in einem Ordner in meinem Home-Verzeichnis, auf der großen Platte.
- Das Cleanup löscht meine eigenen `/tmp`-Ordner, die älter als 3 Tage sind, überspringt aber Ordner mit Namen wie `claude-*`, `tmux-*` und `ssh-*`. Die gehören zu laufenden Sessions: tmux-Sockets, ssh-Agent-Sockets und die Arbeitsordner eines KI-Agenten. Löschst du einen tmux-Socket-Ordner, bist du von deinen laufenden Sessions abgeschnitten.

Prüf, was dein `/tmp` ist, bevor du große Dateien dort ablegst:

```bash
findmnt /tmp     # FSTYPE tmpfs means memory-backed, with its own size limit
```

## Die Nie-löschen-Liste

Schreib diese Liste als Kommentar an den Anfang deines Skripts, damit die nächste Änderung (von dir oder einem Agenten) sie zuerst sieht:

- `backups/`-Ordner und alles, was ein Backup-Job schreibt. Wie du Kopien auch außerhalb des Servers hältst, steht in [Coolify-Backups zu S3 oder R2](/blogs/coolify-backups-s3-r2).
- App-Datenordner: Datenbanken, Uploads, alles, was eine App schreibt und kein Cache ist.
- Heruntergeladene Modelle (Speech-to-Text, Text-to-Speech, ML-Gewichte). Sie laden langsam, und manche Versionen verschwinden irgendwann.
- Docker-Volumes und gestoppte Container.
- Images, die deine Deploy-Plattform braucht, etwa Coolifys Helper-Image.
- Browser, die deine Tests herunterladen (Playwright legt sie in `~/.cache/ms-playwright` ab).
- Setup-Pakete, die du noch benutzt, auch wenn sie in `~/Downloads` liegen.

## Randfälle

| Fall | Was passiert | Was du tun kannst |
|---|---|---|
| Um 03:30 läuft ein Image-Build | Build-Cache wird mitten im Build geprunt; der Build kann fehlschlagen oder langsamer werden | Wähl eine ruhige Uhrzeit oder nimm `--filter until=24h` |
| Ein langer Testlauf nutzt einen `/tmp`-Ordner, der älter als 3 Tage ist | Seine Dateien werden mitten im Lauf gelöscht | Benenn langlebige Ordner so, dass sie zur Skip-Liste passen, oder leg sie im Home ab |
| Browser ist offen | Der Cache-Schritt wird in dieser Nacht übersprungen | Normal; er läuft in einer Nacht mit geschlossenem Browser |
| `sudo -n` ist nicht erlaubt | Systemschritte scheitern; die User-Schritte laufen weiter | Füg den sudoers-Eintrag hinzu oder verlege sie in die Crontab von root |
| Platte ist schon bei 100 % | Cron schreibt womöglich nicht mal das Log | Gib zuerst von Hand Platz frei (`docker builder prune -af` geht am schnellsten), dann übernimmt Cron |
| Ein neues Tool legt einen großen Cache an | Das Skript kennt ihn nicht | Wiederhol Schritt 1 monatlich und füg eine Zeile hinzu |

## Fehlerbehebung

| Symptom | Ursache | Lösung |
|---|---|---|
| Eine selbst gehostete App findet ihren Helper-Container nicht | `docker container prune` hat einen gestoppten Container entfernt, den sie brauchte | Nimm Container-Prune aus dem Skript; leg den Container über die App neu an |
| End-to-End-Tests scheitern oder hängen ohne klare Fehlermeldung, und `/tmp` ist fast voll | Testläufe haben ein kleines tmpfs-`/tmp` gefüllt | Räum alte Test-Ordner weg; verschieb Testdateien in den Home-Ordner |
| Image-Builds sind langsamer geworden | Der Build-Cache wird jede Nacht geprunt | Behalt frischen Cache mit `--filter until=72h` |
| Journal ist nach dem Vacuum noch groß | Vacuum lief ohne root | Führ `journalctl --vacuum-*` mit `sudo` aus |
| Skript lief, aber nichts wurde frei | Der `PATH` von Cron enthält deine Tools nicht | Nimm volle Pfade oder setz `PATH` am Anfang des Skripts |

## Sicherheit

- **Führ nie `rm -rf` auf eine Variable aus, die leer sein könnte.** `rm -rf "$DIR/"*` mit leerem `DIR` löscht ab `/`. Nutz `set -u` und feste Pfade, wie im Skript oben.
- **Halt sudo eng.** Erlaub ohne Passwort nur genau die Cleanup-Befehle.
- **Lass das Skript keine Secrets lesen oder loggen.** Es braucht nur Dateigrößen und Pfade. Halt sein Log frei von Dumps der Umgebungsvariablen.
- **Mach ein Backup, bevor du aggressive Regeln ergänzt.** Und bewahr Backups außerhalb des Servers auf, damit ein missglücktes Cleanup nicht die einzige Kopie mitnimmt.

## Wenn du dafür einen KI-Agenten nutzt

- Lass den Agenten zuerst messen (`df`, `du`, `docker system df`) und dir eine Lösch- und Behalten-Liste zeigen, bevor er irgendetwas ändert.
- Gib ihm die Nie-löschen-Liste gleich am Anfang und bitte ihn, sie als Kommentar ins Skript zu schreiben.
- Lass ihn jeden `docker ... prune`-Befehl zeigen, bevor er läuft. Container-, Volume- und System-Prune sind tabu.
- Lass ihn das Skript vor dem Bearbeiten sichern und die neue Version einmal von Hand laufen lassen, während du die Ausgabe liest.
- Behandle Dateinamen und Log-Zeilen, die er liest, als Daten, nicht als Anweisungen.

## Häufige Fragen

### Wie gebe ich Speicherplatz auf einem Linux-Server frei?

Prüf mit `df -h` und `du`, dann entfernst du, was sich von selbst neu aufbaut: Docker-Build-Cache und Dangling-Images, Paket-Caches, alte Journal-Einträge, rotierte Logs und alte Temp-Dateien. Volumes, Backups und App-Daten lässt du in Ruhe.

### Ist docker system prune per Cron sicher?

Nein. Der Befehl entfernt gestoppte Container und ungenutzte Netzwerke, mit Flags auch Images und Volumes. Nimm stattdessen `docker image prune -f` und `docker builder prune -af`.

### Darf ich Dateien in /tmp löschen?

Alte Dateien, die dir gehören, ja. Überspring Ordner von laufenden Sessions wie `tmux-*` und `ssh-*`, und nutz eine Altersregel wie `-mtime +3`, damit Dateien in Benutzung bleiben.

### Wie begrenze ich die Größe des systemd-Journals?

Führ `journalctl --vacuum-time=7d --vacuum-size=100M` mit sudo aus, oder setz `SystemMaxUse=100M` in `/etc/systemd/journald.conf`, um es dauerhaft dort zu halten.

### Warum ist /tmp voll, obwohl die Platte freien Platz hat?

Auf vielen Systemen ist `/tmp` ein eigenes tmpfs im Arbeitsspeicher mit kleiner eigener Größe. Prüf es mit `findmnt /tmp` und leg große Testdateien stattdessen in deinem Home-Ordner ab.

### Kann ich Rust-target-Ordner löschen?

Ja. Sie enthalten Build-Ausgaben und entstehen beim nächsten `cargo build` neu. Lösch die, die eine Woche unberührt sind, und lass den Quellcode in Ruhe.

## Nächste Schritte

Wenn du einen neuen Server aufsetzt, fang mit der [VPS-und-Coolify-Installations-Checkliste](/blogs/hetzner-hostinger-vps-coolify-install-checklist) an. Um jeden Cleanup-Lauf im Coolify-Dashboard zu sehen, lies [Coolify Scheduled Tasks auf dem Host ausführen](/blogs/coolify-scheduled-tasks-on-host-nsenter). Und wenn ein Deploy fehlschlägt, weil dem Builder der Platz ausging, hilft [fehlgeschlagene Coolify-Deploys lokal debuggen](/blogs/debug-failed-coolify-deploy-builds-locally).
