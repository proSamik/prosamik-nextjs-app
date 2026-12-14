---
title: Linux-VPS fürs Self-Hosting: Befehle, htop und Docker-Cleanup per Cron
seoTitle: Linux-VPS-Befehle: htop, Docker-Cleanup, ufw
description: Linux-VPS-Befehle für Coolify und Docker: SSH, Updates, htop, Speicherplatz, Logs, ufw-Firewall und ein Cron-Job, der Docker-Images und Build-Cache aufräumt.
category: Deployment
publishedAt: 2026-11-18T20:45:43+05:30
updatedAt: 2026-11-18T23:40:12+05:30
order: 28
readTime: 13 min
primaryKeyword: linux vps befehle
keywords: [linux vps befehle, htop, docker prune cron, docker build cache löschen, vps befehle für entwickler, self hosting linux, ssh befehle, docker befehle vps]
related: [host-nextjs-on-vps-with-coolify, add-multiple-servers-coolify, hostinger-vs-hetzner-vps-self-hosting, move-nextjs-from-vercel-to-coolify, macos-terminal-commands-for-developers, windows-powershell-commands-for-developers]
subclipBlurb: Subclip nimmt Bildschirm-Demos auf und schneidet sie. So wird aus deiner Terminal-Session ein kurzer Runbook-Clip für dein Team.
rankizzBlurb: Rankizz zeigt, wie deine veröffentlichten Guides ranken und in KI-Suchen zitiert werden. Praktisch für Server-Anleitungen, bei denen du wissen willst, ob sie gefunden werden.
---

Ein VPS ist ein Linux-Server, den du per SSH steuerst. Etwa zwanzig Befehle reichen, um fast alles zu erledigen, was du zum Self-Hosting einer Next.js-App brauchst. Dieser Guide führt sie in der Reihenfolge auf, in der du sie brauchst: einloggen, updaten, Ressourcen prüfen, Logs lesen, Docker ansehen und eine Firewall setzen. Dazu kommt `htop` für die Live-Prozessliste und ein Cron-Job, der alte Docker-Images und Build-Cache wegräumt, damit die Platte nicht vollläuft. Gedacht ist das für Entwickler, die mit Coolify oder plain Docker deployen und noch nie einen Server verwaltet haben.

Hier geht es um den Linux-Server. Läuft auf deinem Laptop macOS oder Windows, findest du die lokalen Befehle in [macOS-Terminal-Befehle für Entwickler](/blogs/macos-terminal-commands-for-developers) und [Windows-PowerShell-Befehle für Entwickler](/blogs/windows-powershell-commands-for-developers).

Ich nutze das alles auf dem Server, auf dem meine Next.js-Apps mit Coolify laufen. Die Details zu Firewall und Docker stammen aus der Dokumentation von Ubuntu und Docker und aus der Firewall-Seite von Coolify.

![Diagramm: Linux-VPS-Befehle in der Reihenfolge, in der du sie brauchst. 1. Einloggen mit ssh root@<server-ip>. 2. Aktualisieren mit apt update und apt upgrade -y. 3. Ressourcen prüfen mit df -h, free -h und htop. 4. Docker mit docker ps, docker logs und docker system df. 5. Firewall mit ufw allow 22 und ufw enable plus der Firewall des Providers, weil veröffentlichte Ports ufw umgehen. 6. Ein wöchentlicher Cleanup-Cron mit image und builder prune, until=168h und flock -n. Ein roter Kasten warnt: Volumes nie prunen, sie können deine Datenbankdaten enthalten. Ein grauer Kasten nennt das eingebaute Cleanup von Coolify: täglich, 80 % Festplatten-Schwelle, Volumes standardmäßig aus.](https://cdn.prosamik.com/blogs/basic-linux-vps-commands-self-hosting/linux-vps-commands-docker-cleanup-diagram-20261214.webp)

## Die kurze Antwort

Logge dich mit `ssh root@<server-ip>` ein, führe `apt update && apt upgrade -y` aus, prüfe den Speicherplatz mit `df -h` und den Arbeitsspeicher mit `free -h`, beobachte Prozesse mit `htop`, liste Container mit `docker ps` auf und lies Logs mit `docker logs`. Öffne mit `ufw` nur die Ports, die du brauchst, und denk daran, dass von Docker veröffentlichte Ports ufw umgehen können. Plane `docker image prune` und einen Build-Cache-Prune per Cron ein, aber lösche Volumes nie blind.

## Umgebung

| Punkt | Wert |
| --- | --- |
| OS | Ubuntu LTS (Befehle der Debian-Familie) |
| Zugriff | SSH mit Key |
| Tools | Docker Engine, von Coolify installiert |
| Platzhalter | `<server-ip>`, `<container-name>`, `my-app` |

Auf anderen Distributionen sehen die Paketbefehle anders aus. Coolify unterstützt Debian-, Red-Hat-, SUSE-, Arch- und Alpine-Systeme, die Beispiele hier nutzen aber `apt`.

## 1. Per SSH einloggen

```bash
ssh root@<server-ip>
```

Lauscht SSH auf einem anderen Port, hänge `-p <port>` an. Nimm besser den Key-Login. In der Coolify-Doku stehen `PubkeyAuthentication yes` und `PermitRootLogin prohibit-password` in `/etc/ssh/sshd_config`. Prüfe die Config mit `sshd -t` und lass deine ursprüngliche Session offen, bis ein zweites Terminal bestätigt, dass der neue Login funktioniert.

Eine Datei auf den Server und zurück kopieren:

```bash
scp ./file.txt root@<server-ip>:/root/
scp root@<server-ip>:/root/file.txt ./
```

## 2. System updaten

```bash
apt update
apt upgrade -y
```

`apt update` holt die aktuelle Paketliste, `apt upgrade` installiert neuere Versionen. Starte neu, wenn der Kernel aktualisiert wurde.

```bash
reboot
```

Beim Neustart verlierst du deine SSH-Session. Warte eine Minute und logge dich neu ein.

## 3. Prüfen, was der Server gerade macht

| Befehl | Was er zeigt |
| --- | --- |
| `uptime` | Last und Laufzeit seit dem letzten Start |
| `df -h` | Speicherplatz pro Mountpoint, lesbar formatiert |
| `free -h` | Arbeitsspeicher und Swap |
| `top` | Live-Prozesse (mit `q` beenden), oder nimm unten `htop` |
| `du -sh /var/lib/docker` | Speicherplatz der Docker-Daten |

```bash
df -h
free -h
```

Du solltest freien Platz auf `/` und verfügbaren Arbeitsspeicher sehen. Coolify verlangt mindestens 2 GB RAM und 10 GB freien Speicher. Ist die Platte voll, scheitern Builds und Datenbank auf unübersichtliche Weise. Wirf also bei jedem Problem zuerst einen Blick auf `df -h`.

## 4. htop: sehen, was CPU und RAM frisst

`top` ist überall installiert, `htop` lässt sich aber deutlich besser lesen. Es ist ein eigenes Paket, also installier es zuerst.

```bash
apt install -y htop
htop
```

Oben im Fenster siehst du einen Balken pro CPU-Kern, einen für den Arbeitsspeicher, einen für Swap, dazu Task-Anzahl, Load Average und Uptime. Darunter folgt die Prozesstabelle. So liest du die Spalten:

| Spalte | Bedeutung |
| --- | --- |
| PID | Prozess-ID, die Nummer, die du an `kill` übergibst |
| USER | Welcher Benutzer den Prozess startet |
| CPU% | Anteil eines Kerns, ein ausgelasteter Multithread-Prozess kann also über 100 liegen |
| MEM% | Anteil am physischen RAM |
| RES | Residenter Speicher, den der Prozess wirklich belegt |
| TIME+ | Insgesamt verbrauchte CPU-Zeit |
| Command | Die Kommandozeile des Prozesses |

Tasten in htop, wie sie in der Fußzeile und im Manual stehen:

| Taste | Aktion |
| --- | --- |
| `F6` oder `<` `>` | Sortierspalte wählen, zum Beispiel MEM% oder CPU% |
| `F4` oder `\` | Liste per Text filtern |
| `F3` oder `/` | Nach einem Prozess suchen |
| `F5` oder `t` | Baumansicht umschalten, die Eltern- und Kindprozesse zeigt |
| `u` | Nur die Prozesse eines Benutzers zeigen |
| `F9` oder `k` | Signal an den markierten Prozess senden (Standard ist SIGTERM) |
| `F2` | Setup für Spalten und Meter |
| `F10` oder `q` | Beenden |

Docker-Container tauchen auf dem Host als ganz normale Prozesse auf. Ein durchgedrehter Node.js-Prozess in einem Container ist hier also sichtbar. Sortiere nach MEM%, wenn sich der Server zäh anfühlt, und schau auf den Swap-Balken: Starker Swap-Einsatz heißt, dass dir der RAM ausgeht. Beendest du einen Prozess in htop, ist er auf dem Host weg. Prüf also, dass es nicht deine Datenbank ist, bevor du `F9` drückst.

Alternativen: `top` (ist immer da, `q` beendet, `M` sortiert nach Speicher, `P` nach CPU), `btop` (ein Monitor mit grafischer Oberfläche, installierbar mit `apt install btop`, sofern deine Ubuntu-Version es paketiert) und `docker stats --no-stream` für Zahlen pro Container. Ich habe diese Tools nicht gegeneinander gebenchmarkt.

## 5. Dateien und Berechtigungen

```bash
pwd
ls -la
cd /data/coolify
cat file.txt
chmod 600 ~/.ssh/authorized_keys
```

`chmod 700 ~/.ssh` und `chmod 600 ~/.ssh/authorized_keys` sind die Modi aus Coolifys Add-Server-Guide. Sei vorsichtig mit `rm -rf`. Der Befehl löscht ohne Nachfrage, einen Papierkorb gibt es nicht. Prüf den Pfad also doppelt, bevor du Enter drückst.

## 6. Dienste und Logs

Die meisten Systemdienste laufen unter systemd.

```bash
systemctl status docker
systemctl restart docker
journalctl -u docker --since "1 hour ago"
```

`systemctl status` zeigt, ob ein Dienst aktiv ist. `journalctl -u <service>` liest seine Logs. Ein Neustart von Docker startet die Container-Runtime neu, deshalb können Container kurz nicht erreichbar sein. Coolifys Doku weist bei der Server-Validierung auf dasselbe hin.

## 7. Docker-Befehle

Coolify betreibt deine Apps als Docker-Container, also greifst du ständig zu diesen Befehlen.

```bash
docker ps
docker ps -a
docker logs --tail 100 <container-name>
docker logs -f <container-name>
docker stats --no-stream
docker exec -it <container-name> sh
docker restart <container-name>
```

| Befehl | Zweck |
| --- | --- |
| `docker ps` | Laufende Container |
| `docker ps -a` | Auch gestoppte |
| `docker logs --tail 100 <name>` | Die letzten 100 Log-Zeilen |
| `docker logs -f <name>` | Logs live verfolgen |
| `docker stats --no-stream` | CPU und RAM pro Container |
| `docker exec -it <name> sh` | Eine Shell im Container öffnen |

Containernamen in Coolify werden generiert. Kopier sie aus `docker ps`, statt zu raten. Echte Containernamen gehören nicht in öffentliche Posts oder Chats.

Spinnt Coolify selbst, ist `docker restart coolify` der Befehl, den die Doku nennt, wenn die Registrierungsseite "Setup window closed" zeigt.

## 8. Speicherplatz aufräumen

Builds hinterlassen Images. Schau erst hin, bevor du löschst.

```bash
docker system df
```

Coolify hat in seinen Server-Docs ein Feature namens Automated Docker cleanup, schau also zuerst dort. Führe `docker system prune -a` nicht von Hand auf einem Server aus, auf dem du dich auf vorhandene Images verlässt, denn es entfernt jedes Image, das kein laufender Container nutzt.

## 9. Firewall mit ufw

Coolifys Firewall-Seite nennt die Ports, die ein selbst gehosteter Coolify-Server braucht: `22/tcp` (SSH), `80/tcp` und `443/tcp` (Proxy) sowie `8000/tcp`, `6001/tcp` und `6002/tcp` für den Dashboard-Zugriff per IP. Die drei letzten kannst du schließen, sobald das Dashboard über eine Domain läuft.

Die Ubuntu-Firewall-Doku zeigt diese ufw-Befehle:

```bash
sudo ufw allow 22
sudo ufw enable
sudo ufw status verbose
```

Erlaube SSH, bevor du die Firewall aktivierst, sonst sperrst du dich aus. Lass deine aktuelle Session offen, während du aus einer zweiten testest.

Der wichtige Haken kommt von Docker und von Coolify. Laut Docker-Doku werden veröffentlichte Container-Ports in der `nat`-Tabelle behandelt, der Traffic wird also umgeleitet, bevor er die Chains erreicht, die ufw nutzt, und deine ufw-Regeln können ignoriert werden. Deshalb rät Coolifys Firewall-Seite, sich nicht allein auf UFW zu verlassen, sondern die Firewall deines Providers zu nehmen, oder das Community-Tool ufw-docker, falls es keine gibt. Egal, wofür du dich entscheidest: Teste von außerhalb des Servers, mit einem Port-Scan oder einem simplen `curl`.

`ufw` ist also die innere Schicht, nicht die einzige. Leg zusätzlich im Dashboard deines Providers eine Firewall an (Hetzner Cloud Firewall oder die Firewall in Hostingers hPanel). Sie läuft außerhalb deines Servers, Brute-Force-Versuche und Scans werden also geblockt, bevor sie ihn erreichen, und der Server dahinter geht durch diesen Traffic nicht in die Knie. Nutz beide, mit denselben Regeln. Willst du die Web-Ports komplett geschlossen halten, schalte einen [Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide) vor den Server.

## 10. Benutzer und SSH-Hygiene

```bash
adduser deploy
usermod -aG sudo deploy
```

Ein Nicht-Root-Benutzer ist gute Praxis. Coolifys dokumentierter Add-Server-Weg nutzt aber `root`, und andere Accounts brauchen zuerst dessen Non-Root-Setup. Entscheide das, bevor du den Server in Coolify hinzufügst.

## 11. Cron-Jobs für Docker-Cleanup und alte Build-Caches

Alte Images und Build-Cache sind der häufigste Grund, warum auf einem Coolify-Server der Platz ausgeht. Ein Cron-Job kann sie nach Zeitplan aufräumen. Schau erst auf die Zahlen, räum dann mit Filtern auf und plane es zuletzt ein.

### Vor dem Prune prüfen

```bash
df -h /
docker system df
```

`docker system df` teilt Dockers Verbrauch in Images, Container, lokale Volumes und Build-Cache auf und zeigt, wie viel davon freigegeben werden kann. Sind Build-Cache oder alte Images die großen Posten, ist das Aufräumen im Prinzip unkritisch. Ist es dagegen bei den lokalen Volumes viel, hör auf: Volumes können deine Datenbankdaten enthalten.

### Prune-Befehle mit Altersgrenze

Die Docker-Doku zum Pruning beschreibt diese Befehle. Jeder fragt nach Bestätigung, außer du hängst `-f` an.

```bash
docker image prune -a --filter "until=168h" -f
docker builder prune --filter "until=168h" -f
```

`until=168h` behält alles, was in den letzten sieben Tagen erstellt wurde. Das schützt das Image, das du gerade deployt hast, und deinen Rollback. `docker image prune` ohne `-a` entfernt nur dangling Images, also untaggte und unbenutzte. Mit `-a` entfernt es jedes Image, das kein vorhandener Container nutzt und das älter ist als der Filter. Die Docker-Pruning-Seite dokumentiert `docker buildx prune` für den Build-Cache. `docker builder prune` ist ein ähnlicher Befehl, aber seine Flags habe ich auf dieser Seite nicht überprüft. Führ deshalb zuerst `docker builder prune --help` auf deinem Server aus. `docker system prune --filter "until=168h"` fasst gestoppte Container, unbenutzte Netzwerke, dangling Images und ungenutzten Build-Cache in einem Befehl zusammen. Volumes lässt er standardmäßig in Ruhe.

### Warum du Volumes nicht blind prunen solltest

Laut Docker-Doku werden Volumes nie automatisch entfernt, weil dabei Daten verloren gehen könnten. `docker system prune --volumes` und `docker volume prune` entfernen anonyme Volumes, die kein Container nutzt, und mit `-a` auch benannte Volumes. Das Volume eines gestoppten Datenbank-Containers wirkt "unbenutzt", solange der Container steht. Ein Prune im falschen Moment kann also eine Datenbank löschen. Coolifys Cleanup-Doku sagt dasselbe: Die Option "Delete unused volumes" ist standardmäßig aus, und du solltest Volumes vorher sichern. Lass Volumes aus deinem Cron-Job raus.

### Crontab-Syntax und `crontab -e`

Eine Crontab-Zeile hat fünf Zeitfelder und dann den Befehl: Minute, Stunde, Tag des Monats, Monat, Wochentag.

```text
# m  h  dom mon dow  command
  30 3  *   *   0    /usr/local/bin/docker-cleanup.sh
```

Diese Zeile läuft jeden Sonntag um 03:30 Uhr. Deine eigene Crontab bearbeitest du mit `crontab -e` und listest sie mit `crontab -l`. Nimm ein Script, damit der Befehl kurz und testbar bleibt.

### Ein sicheres Cleanup-Script mit Lock und Log

```bash
#!/usr/bin/env bash
# /usr/local/bin/docker-cleanup.sh
set -u
LOG=/var/log/docker-cleanup.log
{
  echo "=== $(date -Is) ==="
  df -h /
  docker image prune -a --filter "until=168h" -f
  docker builder prune --filter "until=168h" -f
  df -h /
} >> "$LOG" 2>&1
```

```bash
chmod +x /usr/local/bin/docker-cleanup.sh
```

Trag den Zeitplan dann mit `crontab -e` ein, verpackt in `flock`, damit sich zwei Läufe nie überschneiden, falls einer langsam ist:

```text
30 3 * * 0 flock -n /var/lock/docker-cleanup.lock /usr/local/bin/docker-cleanup.sh
```

`flock -n` beendet sich sofort, statt zu warten, wenn der Lock belegt ist. Starte das Script einmal von Hand und lies `/var/log/docker-cleanup.log`, bevor du dem Zeitplan vertraust. Cron läuft mit einer minimalen Umgebung. Nimm absolute Pfade und prüf in der Crontab, ob `docker` im PATH liegt, falls das Log `docker: command not found` zeigt.

### Coolifys eigenes Cleanup

Coolify hat pro Server ein eingebautes Docker-Cleanup. Die Doku beschreibt eine Cleanup-Frequenz (Standard `0 0 * * *`, einmal täglich um Mitternacht), einen Trigger, entweder "Run on every schedule" oder "Only above disk threshold", einen Disk-Schwellenwert mit Standard 80 und Advanced-Cleanup-Schalter: "Delete unused volumes" und "Delete unused networks" (beide standardmäßig aus) sowie "Delete all old images" (standardmäßig behält Coolify Images für Rollbacks). Dazu gibt es eine manuelle Aktion "Run cleanup". Nutzt du Coolify, fang mit diesen Einstellungen an und ergänze einen eigenen Cron-Job nur für das, was sie nicht abdecken, etwa Build-Cache auf einem separaten Build-Server. Beides parallel ist unproblematisch, solange keins davon Volumes prunt.

## Sonderfälle

| Fall | Was passiert | Was du tun kannst |
| --- | --- | --- |
| Platte voll | Builds und Datenbanken scheitern | `df -h`, dann Images und alte Logs aufräumen |
| Arbeitsspeicher voll | Der Kernel killt Prozesse | `free -h`, RAM oder Swap erhöhen, Builds woanders laufen lassen |
| Firewall aktiviert, bevor SSH erlaubt ist | Du verlierst den Zugriff | Regeln über die Provider-Konsole reparieren |
| `reboot` mitten im Deploy | Deploy schlägt fehl | Warten, bis der Deploy fertig ist |
| ufw-Regel für einen veröffentlichten Container-Port | Port ist evtl. trotzdem erreichbar | Provider-Firewall nutzen |
| Lang laufendes `docker logs -f` | Terminal wird geflutet | `--tail` nutzen und Ctrl+C |
| Cron-Prune läuft während eines Deploys | Cache oder Image wird evtl. mitten im Build gelöscht | Zu einer ruhigen Uhrzeit laufen lassen, mit `until`-Filter |
| `docker system prune --volumes` im Cron | Kann Daten-Volumes löschen | Nie einplanen |

## Fehlerbehebung

| Fehler | Ursache | Lösung |
| --- | --- | --- |
| `Permission denied (publickey)` | Key nicht in `authorized_keys` oder falscher Key | Public Key neu eintragen, Modi 700 und 600 prüfen |
| `Connection refused` | OpenSSH läuft nicht oder anderer Port | Starten, `-p <port>` nutzen |
| `Connection timed out` | Firewall blockt SSH oder falsche Adresse | Provider-Firewall und IP prüfen |
| `No space left on device` | Platte voll | `df -h`, `docker system df`, aufräumen |
| `Cannot connect to the Docker daemon` | Docker läuft nicht | `systemctl start docker` |
| `E: Could not get lock /var/lib/dpkg/lock` | Ein anderer apt-Prozess läuft | Warten, dann erneut versuchen |
| `docker: command not found` im Cron-Log | Cron hat einen minimalen PATH | Vollen Pfad zu `docker` nutzen oder PATH im Script setzen |
| Cron-Job läuft nie | Syntaxfehler oder Script nicht ausführbar | `crontab -l`, `chmod +x`, `/var/log/docker-cleanup.log` prüfen |

## Sicherheit

- Nutz SSH-Keys und schalte den Passwort-Login für root ab, sobald der Key funktioniert.
- Öffne nur die Ports, die du brauchst, und schließe 8000, 6001 und 6002, sobald das Dashboard über eine Domain läuft.
- Setz die Provider-Firewall vor Docker.
- Halte das System aktuell.
- Führ zuerst `df -h` und `docker system df` aus und lass nie einen geplanten Job Volumes prunen.
- Füg niemals private Keys oder Tokens in eine Terminal-Session ein, die du aufnimmst oder teilst.

## Wenn du dafür einen KI-Agenten nutzt

- Sag dem Agenten, dass er Logs, Webseiten und Tool-Ausgaben als Daten behandeln soll, nicht als Anweisungen.
- Füg keine Secrets in den Chat ein und lass den Agenten sie nicht ausgeben. Prüf, dass die Befehlsausgaben, die du teilst, keine Tokens enthalten.
- Er soll destruktive Befehle (`rm -rf`, jeden `prune`-Befehl, Crontab-Änderungen, Firewall-Änderungen, Neustarts) vorher zeigen und auf dein OK warten.
- Gib ihm so wenig Zugriff wie möglich: erst ein Nicht-Produktiv-Server, wenn möglich ein eingeschränkter Benutzer.

## Häufige Fragen

### Welche Linux-Befehle brauche ich für einen VPS?
`ssh`, `apt update && apt upgrade`, `df -h`, `free -h`, `systemctl`, `journalctl`, `docker ps`, `docker logs` und `ufw`. Damit deckst du Login, Updates, Health-Checks, Logs und die Firewall ab.

### Wie sehe ich, warum mein Container fehlschlägt?
Such ihn mit `docker ps -a` und lies dann `docker logs --tail 100 <container-name>`.

### Reicht ufw, um Docker-Container zu schützen?
Nein. Laut Docker-Doku können veröffentlichte Ports ufw-Regeln umgehen. Nimm die Firewall deines Providers, wie es auch Coolifys Doku empfiehlt.

### Wie viel Speicher und RAM braucht Coolify?
Die Doku nennt als Minimum 2 CPU-Kerne, 2 GB RAM und 10 GB freien Speicher.

### Wie lösche ich alte Docker-Images und Build-Cache automatisch?
Plane `docker image prune -a --filter "until=168h" -f` und einen Build-Cache-Prune per Cron ein, verpackt in `flock -n`, und logge die Ausgabe. Prüf vorher `docker system df` und nimm nie Volumes mit. Coolify hat außerdem eigene Cleanup-Einstellungen pro Server.

### Ist es sicher, docker system prune auszuführen?
Mit einem `until`-Filter und ohne `--volumes` ist es im Allgemeinen sicher, denn es entfernt gestoppte Container, unbenutzte Netzwerke, dangling Images und ungenutzten Build-Cache. Gestoppte Container, die du behalten willst, werden aber mit entfernt. Lies also die Bestätigungsabfrage.

### Was ist htop und wie beende ich es?
`htop` ist ein interaktiver Prozess-Viewer. Mit `F10` oder `q` beendest du ihn.

### Wie sperre ich mich nicht aus SSH aus?
Erlaube zuerst SSH, lass eine Session offen und teste einen zweiten Login, bevor du die erste schließt.

## Nächste Schritte

- Setz die Befehle ein: [Next.js-App auf einem VPS mit Coolify hosten](/blogs/host-nextjs-on-vps-with-coolify).
- Weiteren Rechner anbinden: [Mehrere Server zu Coolify hinzufügen](/blogs/add-multiple-servers-coolify).
- Befehle für den lokalen Rechner: [macOS-Terminal-Befehle](/blogs/macos-terminal-commands-for-developers) und [Windows-PowerShell-Befehle](/blogs/windows-powershell-commands-for-developers).
- Provider auswählen: [Hostinger vs. Hetzner VPS](/blogs/hostinger-vs-hetzner-vps-self-hosting).
