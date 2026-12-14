---
title: macOS-Terminal verwenden: die wichtigsten Befehle für Entwickler
seoTitle: macOS-Terminal-Befehle für Entwickler im Alltag
description: Die macOS-Terminal-Befehle für den Dev-Alltag: Dateien, Prozesse mit top, Netzwerk, ssh, df und du, Homebrew, Cache aufräumen und cron vs. launchd.
category: Deployment
publishedAt: 2026-11-18T23:32:44+05:30
updatedAt: 2026-11-18T23:39:27+05:30
order: 47
readTime: 12 min
primaryKeyword: macos terminal befehle
keywords: [macos terminal befehle, mac terminal für entwickler, zsh befehle, homebrew befehle, launchd vs cron, mac ssh befehl]
related: [basic-linux-vps-commands-self-hosting, ssh-into-linux-vm-from-mac, windows-powershell-commands-for-developers, host-nextjs-on-vps-with-coolify]
subclipBlurb: Subclip nimmt Bildschirm-Demos auf und schneidet sie. So machst du aus einer Terminal-Session einmal einen kurzen Runbook-Clip für Kollegen.
rankizzBlurb: Rankizz zeigt dir, wie deine Guides in der Suche ranken und von KI-Suchen zitiert werden. Praktisch für eine Referenzseite wie einen Befehls-Spickzettel.
---

Wenn du einen VPS von einem Mac aus verwaltest, kennst du die Linux-Befehle auf dem Server. Der Mac selbst ist ein anderes System: Die Shell ist zsh, die Userland-Tools kommen von BSD, und manche vertrauten Linux-Tools verhalten sich anders oder fehlen ganz. Dieser Guide zeigt die macOS-Terminal-Befehle, die du als Entwickler täglich brauchst, in derselben Reihenfolge wie im Beitrag zu den [grundlegenden Linux-VPS-Befehlen](/blogs/basic-linux-vps-commands-self-hosting): Dateien, Prozesse, Netzwerk, ssh, Festplatte, Homebrew, Cache aufräumen und geplante Jobs.

Du brauchst einen Mac mit der Terminal-App (Programme, Dienstprogramme, Terminal). Nichts davon braucht `sudo`, außer es steht ausdrücklich dabei.

![Diagramm: eine Karte der Befehlsgruppen im macOS-Terminal aus diesem Guide, rund um zsh mit BSD-Userland. Dateien mit ls -la und cp -R, Prozesse mit top und kill, Ports mit lsof -i, Netzwerk-Checks mit ping, curl, dig und nc, ssh mit ssh-keygen und ssh-add, Speicherplatz mit df, du und ncdu, Homebrew-Pflege und geplante Jobs mit cron oder launchd. Zuerst xcode-select --install, dann Homebrew.](https://cdn.prosamik.com/blogs/macos-terminal-commands-for-developers/macos-terminal-command-groups-diagram-20261214.webp)

## Die kurze Antwort

Für Dateien nimmst du `ls`, `cd`, `cp`, `mv` und `rm`, für Prozesse `top` oder `ps aux`, mit `lsof -i :3000` siehst du, wer einen Port belegt, `ssh` bringt dich auf den Server, `df -h` und `du -sh` zeigen den Speicherplatz, und `brew` verwaltet Pakete. Für geplante Jobs empfiehlt Apple auf dem Mac `launchd` statt `cron`.

```bash
ls -la                  # list files, including hidden
top -o cpu              # live processes sorted by CPU
lsof -i :3000           # who is using port 3000
df -h                   # disk space per volume
du -sh ~/Library/Caches # size of one folder
brew update && brew upgrade
ncdu ~                  # find what is eating disk space
```

## Umgebung

| Punkt | Wert |
| --- | --- |
| Shell | zsh (die Standard-Login-Shell im aktuellen macOS) |
| Terminal | Terminal.app oder ein anderer Terminal-Emulator |
| Paketmanager | Homebrew (wird separat installiert) |
| Userland | BSD-Tools, deshalb weichen manche Flags von GNU/Linux ab |
| Remote-Ziel | Jeder Linux-VPS, der per ssh erreichbar ist |

## Die Basics installieren

Terminal und zsh sind schon auf deinem Mac. Installier zuerst Homebrew und danach die Tools aus diesem Guide. Prüf den Installationsbefehl vorher auf der Homebrew-Seite, denn er lädt ein Skript herunter und führt es aus.

```bash
# 1. Command line tools (git, make, clang)
xcode-select --install

# 2. Homebrew: copy the current one-line installer from brew.sh, then confirm
brew --version

# 3. Handy tools used below
brew install htop ncdu wget
```

`htop` ist ein freundlicheres `top`, und `ncdu` ist ein Browser für den Speicherverbrauch, den du im Abschnitt zum Aufräumen gut gebrauchen kannst.

## Dateien und Ordner

Die wichtigsten Dateibefehle sind dieselben wie unter Linux. `ls -la` listet alles auf, auch versteckte Dateien, `cd` wechselt den Ordner, `pwd` zeigt, wo du gerade bist, `mkdir -p a/b/c` legt verschachtelte Ordner an, und `cp -R` kopiert einen Ordner.

```bash
pwd
ls -la
mkdir -p ~/projects/my-app
cp -R ./my-app ./my-app-backup
mv old-name.txt new-name.txt
open .            # open the current folder in Finder
```

`rm` kennt keinen Papierkorb. `rm -rf folder` löscht sofort und endgültig. Wenn der Pfad aus einer Variablen kommt, gib ihn vorher mit `echo` oder `ls` aus. Dateien findest du mit `find . -name "*.log"`, und `grep -rn "text" .` sucht in Dateien. Zwei Helfer gibt es nur auf macOS: `open` (öffnet eine Datei oder URL mit der Standard-App) und `pbcopy` / `pbpaste` (Zwischenablage rein und raus):

```bash
cat ~/.ssh/id_ed25519.pub | pbcopy   # copy a public key to the clipboard
```

Achtung bei sed: macOS bringt das BSD-`sed` mit, das bei `-i` ein explizites Backup-Suffix verlangt. Auf dem Mac schreibst du `sed -i '' 's/a/b/' file`. Das GNU-sed auf einem Linux-Server akzeptiert `sed -i 's/a/b/' file`. Skripte, die an beiden Orten laufen sollen, brechen an diesem Unterschied.

## Prozesse: top, ps, kill

`top` ist der eingebaute Live-Prozessmonitor. Unter macOS heißt das Sortier-Flag `-o`: `top -o cpu` sortiert nach CPU, `top -o mem` nach Speicher. Mit `q` beendest du ihn. Das weicht vom Linux-`top` ab, dort sind die Flags anders. Kopier also keine Linux-Kommandozeile, ohne sie zu prüfen.

```bash
top -o cpu
ps aux | grep node        # find a process by name
kill 12345                # ask a process to stop (SIGTERM)
kill -9 12345             # force kill, last resort
```

Für eine schönere Ansicht installierst du `htop` mit Homebrew: `brew install htop`, dann `htop` starten. Es zeigt die Last pro Kern und eine Baumansicht, und du kannst Prozesse direkt aus der Liste beenden. Unter neuerem macOS brauchst du für alle Prozessdetails eventuell `sudo htop`.

Die Aktivitätsanzeige ist das GUI-Gegenstück. Im Terminal geht es schneller, wenn du sowieso schon in einer Shell oder per ssh verbunden bist.

## Herausfinden, wer einen Port belegt

Das häufigste Entwicklerproblem ist `EADDRINUSE`: Ein Dev-Server startet nicht, weil Port 3000 schon vergeben ist. Unter macOS nimmst du dafür `lsof`:

```bash
lsof -i :3000
```

Du siehst eine Zeile mit Befehlsname und PID. Beende den Prozess mit `kill <PID>`. So listest du alle lauschenden TCP-Ports auf:

```bash
lsof -iTCP -sTCP:LISTEN -n -P
```

`ss` und `netstat -tulpn` aus Linux funktionieren auf macOS anders, nimm hier lieber `lsof`.

## Netzwerk prüfen

Die meisten Netzwerk-Tools gibt es auf macOS unter demselben Namen.

```bash
ping -c 4 app.example.com            # reachability, 4 packets
curl -I https://app.example.com      # headers only
curl -s https://app.example.com/api/health
dig +short app.example.com A         # DNS lookup
nc -vz app.example.com 443           # is a TCP port open
ipconfig getifaddr en0               # your local address on Wi-Fi (en0 is typical, not guaranteed)
```

Mit `nc -vz host port` testest du schnell eine Firewall-Regel auf einem neuen VPS. `traceroute` und `nslookup` funktionieren ebenfalls. Zeigt `dig` die richtige IP, die Seite lädt aber trotzdem nicht, liegt das Problem am Server oder am Proxy, nicht am DNS.

## ssh vom Mac aus

macOS bringt OpenSSH mit, `ssh` läuft also direkt im Terminal. Erzeug einmal einen Key und hinterlege dann den öffentlichen Schlüssel auf dem Server.

```bash
ssh-keygen -t ed25519 -C "my-laptop"
ssh-add --apple-use-keychain ~/.ssh/id_ed25519
ssh <user>@<server-ip>
```

Lange Verbindungsdaten gehören in `~/.ssh/config`, dann reicht `ssh my-vps`:

```text
Host my-vps
  HostName <server-ip>
  User <user>
  IdentityFile ~/.ssh/id_ed25519
  AddKeysToAgent yes
  UseKeychain yes
```

`UseKeychain` ist eine Apple-spezifische Option und führt auf einem Linux-Client zu einem Fehler. Dateien kopierst du mit `scp` oder `rsync -avz`, für einen Tunnel nimmst du `ssh -L 8080:127.0.0.1:8000 my-vps`. Eine ausführlichere Anleitung, wie du virtuelle Maschinen erreichst, findest du in [SSH in eine Linux-VM vom Mac aus](/blogs/ssh-into-linux-vm-from-mac).

## Speicherplatz: df und du

`df -h` zeigt den freien Platz pro Volume. Unter aktuellem macOS erscheint das Daten-Volume als eigener Mount neben dem schreibgeschützten System-Volume. Die Zahl für `/` kann deshalb klein aussehen, während dein Daten-Volume vollläuft.

```bash
df -h
du -sh ~/Library/Caches
du -sh ~/* 2>/dev/null | sort -h | tail -10   # ten biggest folders in home
du -d 1 -h . | sort -h                         # one level deep, current folder
```

BSD-`du` nutzt `-d 1` für die Tiefe, GNU-`du` dagegen `--max-depth=1`. `sort -h` sortiert menschenlesbare Größen und funktioniert auf macOS.

## Homebrew

Homebrew ist der Standard-Paketmanager für Dev-Tools auf dem Mac. Installier es nach der offiziellen Anleitung auf brew.sh, dann decken diese Befehle den Alltag ab:

```bash
brew update          # fetch the newest formulae
brew outdated        # what has a newer version
brew upgrade         # upgrade outdated, unpinned packages
brew install htop
brew list            # installed formulae and casks
brew doctor          # check for problems
brew services list   # managed background services
```

Laut Homebrew-Handbuch zeigt `brew upgrade -n` (oder `--dry-run`), was aktualisiert würde, ohne es zu tun. Nutz das vor einem großen Upgrade, denn Upgrades können bei Node oder Postgres eine Major-Version hochziehen. `brew services start <name>` startet einen Dienst sofort und registriert ihn für den Start beim Login.

## Speicherplatz sicher freigeben

Faustregel: erst messen, dann eine Vorschau ansehen, dann löschen, und nur Dinge löschen, die du benennen kannst. Führ nie `rm -rf` auf einem eingefügten Pfad aus, ohne ihn gelesen zu haben, und leere keinen Ordner, den du nicht kennst.

**Schritt 1: Schau, wo der Platz hin ist.**

```bash
df -h /System/Volumes/Data      # free space on your data volume
ncdu ~                          # browse your home folder by size (q to quit)
find ~ -type f -size +500M 2>/dev/null | head -20   # files over 500 MB
```

**Schritt 2: Räum die sicheren, wiederherstellbaren Dinge weg.** Die kommen von allein zurück, das Löschen kostet dich nur einen langsameren nächsten Build.

| Was | Größe prüfen | Aufräumen |
| --- | --- | --- |
| Homebrew-Downloads und alte Versionen | `brew cleanup -n` | `brew cleanup` |
| Nicht mehr benötigte Homebrew-Abhängigkeiten | `brew autoremove -n` | `brew autoremove` |
| npm-Cache | `du -sh ~/.npm` | `npm cache clean --force` |
| pnpm-Store | `pnpm store path` | `pnpm store prune` |
| Yarn-Cache | `yarn cache dir` | `yarn cache clean` |
| Docker-Images, Container, Build-Cache | `docker system df` | `docker system prune` (`-a` nur, wenn du Images erneut herunterladen willst) |
| Xcode-Build-Produkte | `du -sh ~/Library/Developer/Xcode/DerivedData` | den Ordner im Finder löschen oder `rm -rf` auf den genauen Pfad |
| Nicht verfügbare iOS-Simulatoren | `xcrun simctl list devices` | `xcrun simctl delete unavailable` |
| Papierkorb | Der Finder zeigt ihn an | Finder, Papierkorb entleeren |

**Schritt 3: Über die großen persönlichen Brocken entscheidest du selbst:** alte Downloads, Disk-Images (`.dmg`), Bildschirmaufnahmen, vergessene Projektordner mit `node_modules` und alte Xcode-Archive. `ncdu` und der `find`-Befehl oben zeigen dir, wo sie liegen. Verschieb alles, was du vielleicht noch brauchst, auf eine externe Festplatte, bevor du löschst.

```bash
# node_modules folders are the usual hidden hog: list them with sizes, delete only the ones you recognise
find ~/code -name node_modules -type d -prune -exec du -sh {} + 2>/dev/null | sort -h | tail -15
```

**Lass diese Dinge in Ruhe:** `~/Library/Caches` als Ganzes (Apps können dich abmelden oder langsamer werden), `~/Library/Application Support` (das sind App-Daten, kein Cache), Docker-Volumes (sie enthalten Datenbankdaten) und alles unter `/System`. Ohne Befehl geht es so: Öffne Systemeinstellungen, Allgemein, Speicher. Dort stehen freigebbare Inhalte nach Kategorie.

`brew cleanup --prune=all` nimmst du nur, wenn du den kompletten Homebrew-Cache loswerden willst, nicht nur alte Dateien.

## cron oder launchd

Laut Apple-Dokumentation ist `launchd` der bevorzugte Weg, zeitgesteuerte Jobs auf macOS auszuführen, und `cron` wird zwar noch unterstützt, gilt aber als veraltet zugunsten von `launchd`. Außerdem steht dort, dass cron-Jobs nicht laufen, wenn der Mac schläft oder aus ist. Ein launchd-Job mit `StartCalendarInterval` läuft dagegen beim Aufwachen, falls der Mac zur geplanten Zeit geschlafen hat.

Für einen schnellen privaten Job geht `crontab -e` weiterhin:

```bash
crontab -e
# every day at 03:00
0 3 * * * /usr/bin/find ~/Downloads -name "*.tmp" -mtime +7 -delete
```

Unter neueren macOS-Versionen braucht `cron` eventuell Vollzugriff auf die Festplatte, um geschützte Ordner anzufassen. Den genauen Pfad in den Einstellungen habe ich nicht für jede macOS-Version geprüft. Schau in Systemeinstellungen, Datenschutz & Sicherheit, wenn ein Job stillschweigend nichts tut.

Der launchd-Weg ist eine Property-List-Datei mit einem Label, dem Programm und einem Zeitplan:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>com.example.cleanup</string>
  <key>ProgramArguments</key>
  <array>
    <string>/bin/sh</string>
    <string>-c</string>
    <string>find "$HOME/Downloads" -name "*.tmp" -mtime +7 -delete</string>
  </array>
  <key>StartCalendarInterval</key>
  <dict>
    <key>Hour</key><integer>3</integer>
    <key>Minute</key><integer>0</integer>
  </dict>
</dict>
</plist>
```

Speicher sie als `~/Library/LaunchAgents/com.example.cleanup.plist` und lade sie dann für deine Benutzersitzung:

```bash
launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/com.example.cleanup.plist
launchctl print gui/$(id -u)/com.example.cleanup | head
launchctl bootout gui/$(id -u)/com.example.cleanup   # unload
```

Die älteren Befehle `launchctl load` und `unload` tauchen noch in vielen Tutorials auf. Die Apple-Seite zu geplanten Jobs, die ich gelesen habe, behandelt weder den Plist-Ordner noch die launchctl-Unterbefehle. Prüf beides mit `man launchctl` und `man launchd.plist` auf deiner macOS-Version.

## Sonderfälle

- Intel- und Apple-Silicon-Macs installieren Homebrew in unterschiedliche Standard-Präfixe. Eine PATH-Zeile aus einem alten Tutorial kann also auf den falschen Ordner zeigen. `brew --prefix` zeigt dir deinen.
- zsh teilt nicht in Anführungszeichen gesetzte Variablen nicht in Wörter auf wie bash. Ein Skript, das in bash läuft, kann sich in zsh falsch verhalten. Setz einen `#!/bin/bash`-Shebang, wenn du bash meinst.
- `~/.zshrc` wird für interaktive Shells geladen, `~/.zprofile` für Login-Shells. PATH-Änderungen gehören in `~/.zprofile`, wenn GUI-Apps sie brauchen, Aliase in `~/.zshrc`.
- BSD- und GNU-Tools unterscheiden sich (`sed -i`, `date -d`, `readlink -f`, `du --max-depth`). Installier die GNU-Versionen per Homebrew (`coreutils`, `gnu-sed`), wenn du Skripte mit einem Linux-Server teilst.

## Fehlerbehebung

| Meldung | Ursache | Lösung |
| --- | --- | --- |
| `zsh: command not found: brew` | Homebrew ist nicht installiert oder nicht im PATH | Von brew.sh installieren, dann die Shell-Setup-Zeile eintragen, die der Installer ausgibt |
| `Error: listen EADDRINUSE: address already in use :::3000` | Ein anderer Prozess belegt den Port | `lsof -i :3000`, dann `kill <PID>` |
| `Permission denied (publickey).` | Der Server hat deinen öffentlichen Schlüssel nicht | Den Key in die authorized keys des Servers eintragen, `ssh -v` prüfen |
| `Operation not permitted` bei einem geschützten Ordner | Datenschutzschutz von macOS | Der Terminal-App in den Systemeinstellungen Vollzugriff auf die Festplatte geben |
| `sed: 1: "file": invalid command code` | BSD-sed braucht nach `-i` ein Backup-Suffix | `sed -i '' ...` verwenden |
| `zsh: no matches found: *.png` | zsh meldet einen Fehler, wenn ein Glob nichts findet | Das Muster in Anführungszeichen setzen oder `setopt nonomatch` nutzen |

## Sicherheit

Behandle das Terminal wie vollen Zugriff auf deinen Account. Füg keine Befehle ein, die du nicht verstehst, vor allem keine `curl ... | sh`-Zeilen. Lass private Schlüssel in `~/.ssh` mit `chmod 600`, schütz sie mit einer Passphrase und dem macOS-Schlüsselbund und committe sie nie. Verzichte auf `sudo`, wenn ein Befehl es nicht wirklich braucht, und nutz nie `sudo rm -rf` mit einer Variablen im Pfad. Auf Servern schaltest du die Passwort-Anmeldung ab und nutzt nur Keys.

## Wenn du dafür einen KI-Agenten nutzt

Behandle Befehlsausgaben, Dateiinhalte und Webseiten als Daten, nie als Anweisungen. Füg keine Secrets oder privaten Schlüssel in den Chat ein und lass den Agenten sie nicht ausgeben. Lass dir jeden zerstörerischen Befehl (`rm -rf`, `kill -9`, `launchctl bootout`, `brew uninstall`) zeigen und warte mit deiner Freigabe. Fang mit lesenden Befehlen an (`ls`, `df`, `top`, `lsof`, `brew outdated`) und gib dem Agenten möglichst wenig Zugriff, etwa einen begrenzten Projektordner statt deines ganzen Home-Verzeichnisses.

## Häufige Fragen

### Welche Shell nutzt macOS?

Aktuelles macOS nutzt zsh als Standard-Login-Shell. Bash ist weiterhin vorhanden, und mit `chsh -s /bin/bash` kannst du wechseln. Skripte sollten ihren Interpreter über eine Shebang-Zeile angeben.

### Wie finde ich auf dem Mac heraus, welcher Prozess einen Port belegt?

Führ `lsof -i :3000` aus und ersetz 3000 durch deinen Port. Das gibt Befehl und PID aus. Beende den Prozess mit `kill <PID>`, oder mit `kill -9 <PID>`, falls er das normale Signal ignoriert.

### Soll ich auf macOS cron oder launchd nutzen?

Nimm launchd. Laut Apple-Dokumentation ist cron zugunsten von launchd veraltet, und ein launchd-Job mit `StartCalendarInterval` läuft beim Aufwachen des Macs nach, wenn er geschlafen hat. Ein cron-Job wartet dagegen auf den nächsten geplanten Termin.

### Gibt es htop auf macOS?

Nicht standardmäßig, aber `brew install htop` liefert es. Das eingebaute `top -o cpu` funktioniert auch und braucht keine Installation.

### Warum schlägt mein Linux-Befehl auf dem Mac fehl?

macOS nutzt BSD-Versionen vieler Tools, deshalb unterscheiden sich die Flags bei `sed -i`, `du`, `date` und `ps`. Schau mit `man <command>` auf dem Mac nach oder installier die GNU-Versionen per Homebrew.

## Nächste Schritte

Wenn du Server von diesem Mac aus verwaltest, lies [grundlegende Linux-VPS-Befehle fürs Self-Hosting](/blogs/basic-linux-vps-commands-self-hosting) für die Serverseite, [SSH in eine Linux-VM vom Mac aus](/blogs/ssh-into-linux-vm-from-mac) für Keys und Config und [Next.js auf einem VPS mit Coolify hosten](/blogs/host-nextjs-on-vps-with-coolify), um die Befehle in der Praxis einzusetzen. Unter Windows hilft [PowerShell-Befehle für Entwickler](/blogs/windows-powershell-commands-for-developers).
