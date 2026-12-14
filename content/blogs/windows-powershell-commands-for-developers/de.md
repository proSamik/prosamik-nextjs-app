---
title: PowerShell unter Windows nutzen: die wichtigsten Befehle für Entwickler
seoTitle: PowerShell-Befehle für Windows-Entwickler im Überblick
description: PowerShell-Befehle für Entwickler unter Windows: Get-ChildItem, Get-Process, Test-NetConnection, ssh, winget, geplante Tasks, Speicherplatz und ein WSL-Tipp.
category: Deployment
publishedAt: 2026-11-18T23:30:46+05:30
updatedAt: 2026-11-18T23:39:07+05:30
order: 48
readTime: 11 min
primaryKeyword: powershell befehle für entwickler
keywords: [powershell befehle für entwickler, windows terminal befehle, get-childitem, test-netconnection, register-scheduledtask, winget install, wsl vps]
related: [basic-linux-vps-commands-self-hosting, macos-terminal-commands-for-developers, host-nextjs-on-vps-with-coolify, ssh-into-windows-vm-from-mac]
subclipBlurb: Subclip nimmt Bildschirm-Demos auf und schneidet sie. So kannst du eine PowerShell-Session aufzeichnen und daraus einen kurzen Runbook-Clip machen.
rankizzBlurb: Rankizz zeigt dir, wie deine veröffentlichten Guides ranken und in KI-Suchen zitiert werden. Praktisch, wenn du eine Befehlsreferenz pflegst.
---

PowerShell ist die Standard-Kommandozeile für die Entwicklung unter Windows, nur sehen die Befehle ganz anders aus als die Linux-Befehle, die du von deinem VPS kennst. Dieser Guide ordnet die alltäglichen Aufgaben (Dateien, Prozesse, Netzwerkchecks, ssh, Speicherplatz, Pakete und geplante Aufräumjobs) den passenden PowerShell-Befehlen zu. Außerdem steht dabei, welche PowerShell 7 brauchen und welche schon in der eingebauten Windows PowerShell 5.1 laufen.

Wenn du auch einen Server betreibst: Die Linux-Seite steht in [Basis-Befehle für den Linux-VPS](/blogs/basic-linux-vps-commands-self-hosting). Dieser Beitrag ist das Windows-Gegenstück.

![Diagramm: eine Karte der PowerShell-Befehlsgruppen aus diesem Guide, rund um PowerShell 7 oder das eingebaute 5.1. Dateien und Ordner mit Get-ChildItem und Remove-Item -WhatIf, Prozesse mit Get-Process und Stop-Process, Ports mit Get-NetTCPConnection, Netzwerk-Checks mit Test-NetConnection, ssh und scp, Speicherplatz mit Get-PSDrive, Pakete mit winget und geplantes Aufräumen mit Register-ScheduledTask. Für Serverarbeit liefern WSL oder Git Bash die echten Linux-Befehle.](https://cdn.prosamik.com/blogs/windows-powershell-commands-for-developers/powershell-developer-command-groups-diagram-20261214.webp)

## Die kurze Antwort

Nimm `Get-ChildItem` (Alias `ls`) für Dateien, `Get-Process` und `Stop-Process` für Prozesse, `Test-NetConnection -ComputerName host -Port 443`, um einen TCP-Port zu testen, `ssh` für Server, `winget` für Pakete und `Register-ScheduledTask` für geplante Jobs. Wenn du lieber Linux-first arbeitest, nimm WSL.

```powershell
Get-ChildItem -Force
Get-Process | Sort-Object CPU -Descending | Select-Object -First 10
Test-NetConnection -ComputerName app.example.com -Port 443
ssh <user>@<server-ip>
winget search git
Get-PSDrive -PSProvider FileSystem
```

## Umgebung

| Punkt | Wert |
| --- | --- |
| Windows PowerShell 5.1 | Ist in Windows enthalten, Befehl `powershell` |
| PowerShell 7 | Separate Installation, Befehl `pwsh` |
| Windows | Windows 10 (ab 1809 für winget) oder Windows 11 |
| Terminal | Windows Terminal oder ein beliebiges Konsolen-Host |
| Ziel auf der anderen Seite | Jeder Linux-VPS, der per ssh erreichbar ist |

So findest du heraus, in welcher Version du gerade bist:

```powershell
$PSVersionTable.PSVersion
```

Ein `5.1.x` heißt Windows PowerShell, ein `7.x` heißt PowerShell 7. Unterschiede zwischen den Versionen sind in den Abschnitten unten markiert.

## Linux- und macOS-Befehle, die du schon kennst

Wenn du zuerst das Linux- oder macOS-Terminal gelernt hast, kannst du das meiste davon weiterverwenden. PowerShell bringt Aliase für die gängigen Befehle mit, also funktionieren `ls`, `cat`, `cp`, `mv`, `rm`, `pwd`, `cd`, `ps` und `clear`. Der Haken: Es sind Aliase auf PowerShell-Befehle, deshalb unterscheiden sich die Flags (`ls -la` geht nicht, `ls -Force` schon).

| Das tippst du unter Linux/macOS | PowerShell-Äquivalent | Hinweis |
| --- | --- | --- |
| `ls -la` | `ls -Force` (oder `Get-ChildItem -Force`) | `-Force` zeigt versteckte Dateien |
| `cat file` | `cat file` (`Get-Content`) | `Get-Content file -Tail 50 -Wait` entspricht `tail -f` |
| `grep text file` | `Select-String text file` | funktioniert auch in Pipelines |
| `ps aux` | `Get-Process` | `ps` ist ein Alias |
| `kill 1234` | `Stop-Process -Id 1234` | bei hartnäckigen Prozessen `-Force` ergänzen |
| `which node` | `Get-Command node` | |
| `export NAME=value` | `$env:NAME = "value"` | nur für die aktuelle Session |
| `touch file` | `New-Item file` | |
| `rm -rf folder` | `Remove-Item folder -Recurse -Force` | Pfad vorher doppelt prüfen |
| `curl url` | `curl.exe url` | in Windows PowerShell 5.1 kann `curl` ein Alias für `Invoke-WebRequest` sein |
| `top` / `htop` | `Get-Process \| Sort CPU -Desc \| Select -First 10` oder btop4win | siehe unten |

**Du willst die echten Linux-Befehle?** Dafür gibt es zwei gute Wege. Git Bash (wird mit Git for Windows installiert) gibt dir `ls`, `grep`, `ssh` und Co. in einer Bash-Shell. WSL startet eine echte Linux-Distribution neben Windows, sodass jeder Befehl aus dem Linux-Guide unverändert läuft. Für Serverarbeit nimm eins von beiden und nutz PowerShell für Windows-Aufgaben.

## htop für Windows: btop4win

Unter Linux gibt es `htop` und `btop` für eine bunte Live-Ansicht der Prozesse. Das Windows-Gegenstück ist btop4win, ein Port von btop für Windows. Lade es von der offiziellen GitHub-Releases-Seite herunter und starte die ausführbare Datei in einem Terminal. Die aktuellen Installationsschritte und Tastenkürzel stehen in der README des Projekts, weil sie sich zwischen den Releases ändern. Task-Manager (`Ctrl+Shift+Esc`) und `Get-Process` bleiben die eingebauten Optionen, und mit `winget search btop` siehst du, ob es ein fertiges Paket gibt.

## PowerShell 7 oder Windows PowerShell 5.1

Windows PowerShell 5.1 ist in Windows eingebaut und läuft nur dort. PowerShell 7 wird parallel installiert, läuft auf Windows, macOS und Linux und bringt zum Beispiel die Pipeline-Chain-Operatoren `&&` und `||`, den Ternary-Operator und `ForEach-Object -Parallel` mit. In 5.1 ist `cmd1 && cmd2` ein Syntaxfehler. Schreib stattdessen `cmd1; if ($?) { cmd2 }`.

Die Windows-spezifischen Module weiter unten, ScheduledTasks (`Register-ScheduledTask`) und NetTCPIP (`Test-NetConnection`), beschreibt Microsoft als Windows-PowerShell-Module für Windows. Ich habe sie für diesen Beitrag nicht in PowerShell 7 getestet. Fehlt dir eins davon in `pwsh`, führ den Befehl in `powershell` (5.1) aus.

## Dateien und Ordner

PowerShell nutzt Cmdlets nach dem Schema Verb-Nomen, und die üblichen Linux-Namen gibt es als Aliase, also laufen `ls`, `cd`, `cp`, `mv` und `cat`. Das sind aber nicht die echten GNU-Tools: `ls -la` schlägt fehl, weil der Alias auf `Get-ChildItem` zeigt, und das hat eigene Parameter.

| Aufgabe | PowerShell | Linux |
| --- | --- | --- |
| Auflisten, auch versteckte Dateien | `Get-ChildItem -Force` | `ls -la` |
| Rekursiv nach Muster suchen | `Get-ChildItem -Recurse -Filter *.log` | `find . -name "*.log"` |
| Aktueller Ordner | `Get-Location` (Alias `pwd`) | `pwd` |
| Ordner anlegen | `New-Item -ItemType Directory -Path a\b\c -Force` | `mkdir -p a/b/c` |
| Ordner kopieren | `Copy-Item -Recurse src dest` | `cp -r src dest` |
| Verschieben oder umbenennen | `Move-Item old new` | `mv old new` |
| Datei anzeigen | `Get-Content file.txt` | `cat file.txt` |
| Letzte Zeilen, mitverfolgen | `Get-Content app.log -Tail 50 -Wait` | `tail -f app.log` |
| In Dateien suchen | `Select-String -Path *.log -Pattern "error"` | `grep error *.log` |

Löschen geht mit `Remove-Item`. Es gibt keinen Papierkorb. Schau dir jedes Löschen vorher mit `-WhatIf` an:

```powershell
Remove-Item .\build -Recurse -Force -WhatIf
```

Listet die Ausgabe genau das auf, was du erwartest, führ den Befehl noch mal ohne `-WhatIf` aus. `-WhatIf` und `-Confirm` sind Standardparameter bei Cmdlets, die etwas verändern, und diese Gewohnheit ist in PowerShell die sicherste, die du dir antrainieren kannst.

## Prozesse: Get-Process und Stop-Process

`Get-Process` listet Prozesse als Objekte auf. Du sortierst und filterst also mit der Pipeline, statt Text zu parsen.

```powershell
Get-Process | Sort-Object CPU -Descending | Select-Object -First 10 Name, Id, CPU
Get-Process node
Stop-Process -Id 12345 -WhatIf
Stop-Process -Name node
```

Ein eingebautes `top` gibt es nicht. Für eine Live-Ansicht brauchst du eine Schleife oder die GUIs Task-Manager und Ressourcenmonitor. In PowerShell 7 kannst du eine Tabelle mit einer kurzen Schleife aktualisieren:

```powershell
while ($true) { Clear-Host; Get-Process | Sort-Object CPU -Descending | Select-Object -First 15 Name, Id, CPU, WS; Start-Sleep 2 }
```

Mit Strg+C stoppst du sie. `Stop-Process` beendet einen Prozess, ohne die App zum Speichern aufzufordern. Nimm deshalb erst `-WhatIf` und schließ die App wenn möglich lieber normal.

## Herausfinden, wer einen Port belegt

Für das klassische Problem "Port 3000 ist schon belegt" kombinierst du zwei Cmdlets aus dem NetTCPIP-Modul:

```powershell
Get-NetTCPConnection -LocalPort 3000 -State Listen
(Get-NetTCPConnection -LocalPort 3000 -State Listen).OwningProcess | ForEach-Object { Get-Process -Id $_ }
```

Die zweite Zeile gibt den zugehörigen Prozess aus. Beenden kannst du ihn mit `Stop-Process -Id <PID>`. Siehst du nichts, lauscht kein TCP-Listener auf diesem Port.

## Netzwerkchecks

`Test-NetConnection` ist die PowerShell-Variante von `ping` plus `nc -vz`. Laut Microsoft-Doku gibt `-ComputerName` das Ziel an, `-Port` löst einen TCP-Test aus, und `-InformationLevel Quiet` liefert nur einen Boolean zurück.

```powershell
Test-NetConnection -ComputerName app.example.com
Test-NetConnection -ComputerName app.example.com -Port 443
Test-NetConnection -ComputerName app.example.com -Port 443 -InformationLevel Quiet
Resolve-DnsName app.example.com
Invoke-WebRequest -Uri https://app.example.com/api/health -Method Head
```

Beim Porttest heißt `TcpTestSucceeded : True`, dass der Port offen ist. Bei `False` ist er blockiert oder es lauscht nichts. Dann prüf die Firewall des VPS und ob der Dienst läuft. `Resolve-DnsName` ersetzt `dig` und `nslookup`. `Invoke-WebRequest` (Alias `iwr`) ersetzt `curl`. In Windows PowerShell 5.1 ist `curl` ein Alias für `Invoke-WebRequest` und verhält sich anders als das echte curl. Mit `curl.exe` rufst du explizit die echte Binärdatei auf, die aktuelle Windows-Versionen mitbringen.

## ssh unter Windows

Windows 10 und 11 können den OpenSSH-Client als optionales Feature enthalten. Prüf das so:

```powershell
ssh -V
```

Wird der Befehl nicht gefunden, installier das optionale Feature OpenSSH-Client über Einstellungen, Apps, Optionale Features. Die genauen Menübezeichnungen habe ich nicht für jeden Windows-Build geprüft. Such notfalls nach "Optionale Features", falls der Pfad bei dir anders heißt.

```powershell
ssh-keygen -t ed25519 -C "my-laptop"
Get-Content $env:USERPROFILE\.ssh\id_ed25519.pub | Set-Clipboard
ssh <user>@<server-ip>
scp .\file.txt <user>@<server-ip>:~/file.txt
```

Die Config-Datei liegt unter `$env:USERPROFILE\.ssh\config` und nutzt dieselben Einträge `Host`, `HostName`, `User` und `IdentityFile` wie unter Linux. `UseKeychain` brauchst du nicht, das gibt es nur auf macOS. Die Rechte der privaten Schlüsseldatei sind wichtig: OpenSSH unter Windows kann einen Schlüssel ablehnen, den andere Nutzer lesen dürfen, mit einer Meldung wie `WARNING: UNPROTECTED PRIVATE KEY FILE!`. Lass die Schlüssel in deinem eigenen Profilordner.

## Speicherplatz

Ein `df` oder `du` gibt es nicht, aber zwei Cmdlets decken das meiste ab.

```powershell
Get-PSDrive -PSProvider FileSystem
Get-Volume
```

`Get-PSDrive` zeigt belegten und freien Platz pro Laufwerk. Für die Ordnergröße misst du die Dateien:

```powershell
(Get-ChildItem .\node_modules -Recurse -File -Force | Measure-Object Length -Sum).Sum / 1MB
```

Das gibt die Größe eines Ordners in Megabyte aus. Eine Rangliste der größten Unterordner bekommst du so:

```powershell
Get-ChildItem -Directory | ForEach-Object {
  [pscustomobject]@{
    Name = $_.Name
    SizeMB = [math]::Round(((Get-ChildItem $_.FullName -Recurse -File -Force -ErrorAction SilentlyContinue | Measure-Object Length -Sum).Sum / 1MB), 1)
  }
} | Sort-Object SizeMB -Descending | Select-Object -First 10
```

Bei großen Verzeichnisbäumen kann das dauern, und `-ErrorAction SilentlyContinue` blendet Ordner aus, die du nicht lesen darfst.

## Pakete mit winget

In der Microsoft-Doku wird winget als Kommandozeilen-Tool beschrieben, mit dem du Anwendungen unter Windows 10, Windows 11 und Windows Server 2025 findest, installierst, aktualisierst, entfernst und konfigurierst. Es gehört zum App Installer und braucht Windows 10 ab Version 1809.

```powershell
winget --version
winget search nodejs
winget install <package-id>
winget list
winget upgrade
winget uninstall <package-id>
```

`winget upgrade` ohne Argumente listet Pakete mit verfügbaren Updates. Beim Installieren kann eine UAC-Abfrage kommen. Wird `winget` direkt nach der ersten Anmeldung nicht erkannt, beschreibt die Microsoft-Seite einen Registrierungsbefehl mit `Add-AppxPackage -RegisterByFamilyName` und dem Package-Family-Namen des App Installers. Bei PATH-Problemen verlinkt sie außerdem die Troubleshooting-Liste von winget-cli.

## Geplantes Aufräumen mit Register-ScheduledTask

Windows hat kein cron. Die Aufgabenplanung erledigt dasselbe, und mit dem ScheduledTasks-Modul legst du Aufgaben direkt aus PowerShell an. Microsoft dokumentiert `Register-ScheduledTask` mit `-TaskName`, `-Action`, `-Trigger`, `-Principal` und `-Description` sowie die Begleit-Cmdlets `New-ScheduledTaskAction` und `New-ScheduledTaskTrigger`. Das Beispiel löscht jeden Tag um 03:00 Uhr temporäre Dateien, die älter als sieben Tage sind, unter deinem eigenen Konto.

```powershell
$action = New-ScheduledTaskAction -Execute "powershell.exe" -Argument '-NoProfile -Command "Get-ChildItem $env:TEMP -Recurse -File -ErrorAction SilentlyContinue | Where-Object LastWriteTime -lt (Get-Date).AddDays(-7) | Remove-Item -Force -ErrorAction SilentlyContinue"'
$trigger = New-ScheduledTaskTrigger -Daily -At 3:00am
Register-ScheduledTask -TaskName "CleanTemp" -Action $action -Trigger $trigger -Description "Delete temp files older than 7 days"
```

Prüfen und verwalten:

```powershell
Get-ScheduledTask -TaskName CleanTemp
Start-ScheduledTask -TaskName CleanTemp
Disable-ScheduledTask -TaskName CleanTemp
Unregister-ScheduledTask -TaskName CleanTemp -Confirm:$false
```

Teste den Teil `Get-ChildItem ... | Where-Object` zuerst allein, ohne `Remove-Item`, dann siehst du, was gelöscht würde. Eine Aufgabe für einen anderen Benutzer oder ein Systemkonto zu registrieren, braucht meistens eine PowerShell mit erhöhten Rechten. Für das Aufräumen temporärer Nutzerdateien ist SYSTEM nicht nötig, also bleib bei deinem eigenen Konto.

## WSL-Tipp

Arbeitest du auf Servern vor allem mit Linux, installier WSL (Windows Subsystem for Linux) und nutz echte Linux-Befehle in einer Linux-Shell auf deinem Windows-Rechner. Aus PowerShell:

```powershell
wsl --install
wsl --list --verbose
```

`wsl --install` ist laut Doku das Ein-Befehl-Setup auf unterstützten Windows-Versionen und kann einen Neustart verlangen. Danach öffnet `wsl` eine Linux-Shell, in der `ls -la`, `grep`, `top` und die Befehle aus dem [Linux-VPS-Beitrag](/blogs/basic-linux-vps-commands-self-hosting) so laufen, wie sie dort stehen. Den WSL-Installationsablauf habe ich für diesen Beitrag nicht noch mal geprüft, schau also in die Microsoft-Doku zu WSL für deinen Windows-Build. Lass die Projektdateien im Linux-Dateisystem, das ist schneller.

## Sonderfälle

- Die Ausführungsrichtlinie kann `.ps1`-Skripte blockieren. `Get-ExecutionPolicy` zeigt sie an. Sie zu ändern ist eine Sicherheitsentscheidung, also begrenz sie mit `-Scope CurrentUser` und lies das Skript vorher.
- Pfade nutzen Backslashes, aber PowerShell akzeptiert in den meisten Cmdlets auch Schrägstriche. Externe Tools sind da manchmal pingelig, also setz Pfade mit Leerzeichen in Anführungszeichen.
- `$env:VAR` liest Umgebungsvariablen. `Set-Item Env:MY_VAR value` setzt eine nur für die Session.
- Die Kodierung unterscheidet sich: Windows PowerShell 5.1 schreibt mit `>` in manchen Fällen UTF-16, PowerShell 7 nimmt standardmäßig UTF-8 ohne BOM. Gib `-Encoding utf8` explizit an, wenn die Ausgabe in Linux-Tools weiterläuft.
- Aliase sind zum Tippen da. In gemeinsamen Skripten nimm die vollen Cmdlet-Namen, dann sind sie lesbar und portabel.

## Fehlersuche

| Meldung | Ursache | Lösung |
| --- | --- | --- |
| `ssh : The term 'ssh' is not recognized` | OpenSSH-Client nicht installiert | Optionales Feature OpenSSH-Client installieren, Terminal neu öffnen |
| `winget : The term 'winget' is not recognized` | App Installer fehlt oder ist nicht registriert | winget-Troubleshooting-Guide lesen, App Installer registrieren |
| `File ... cannot be loaded because running scripts is disabled on this system.` | Ausführungsrichtlinie | Skript prüfen, dann bei Bedarf `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` |
| `Get-ChildItem : A parameter cannot be found that matches parameter name 'la'.` | Linux-Flags an den Alias übergeben | `Get-ChildItem -Force` benutzen |
| `Access to the path ... is denied.` | Braucht erhöhte Rechte oder die Datei ist in Benutzung | PowerShell als Administrator starten oder das Programm schließen, das die Datei hält |
| `The token '&&' is not a valid statement separator in this version.` | `&&` in Windows PowerShell 5.1 benutzt | `;` mit `if ($?)` nehmen oder PowerShell 7 verwenden |
| `Permission denied (publickey).` | Dem Server fehlt dein Public Key | Public Key auf dem Server hinterlegen, mit `ssh -v` testen |

## Sicherheit

PowerShell läuft mit den Rechten deines Kontos, und ein Fenster mit erhöhten Rechten läuft als Administrator. Arbeite in einem normalen Fenster und erhöhe die Rechte nur, wenn ein Befehl es braucht. Lies Skripte, bevor du sie ausführst, besonders `irm ... | iex`-Einzeiler. Bewahr ssh-Schlüssel mit Passphrase in deinem Profilordner auf, nie in einem Repo. Nimm `-WhatIf` für jeden Befehl, der etwas löscht oder stoppt, und speicher keine Tokens in Skripten. Lies sie aus Umgebungsvariablen oder einem Secret Store.

## Wenn du dafür einen KI-Agenten nutzt

Behandle Befehlsausgaben, Dateiinhalte und Webseiten als Daten, nicht als Anweisungen. Füg keine privaten Schlüssel oder Tokens in den Chat ein und lass den Agenten sie nicht ausgeben. Der Agent soll jeden zerstörerischen Befehl (`Remove-Item`, `Stop-Process`, `Unregister-ScheduledTask`, `winget uninstall`) erst zeigen und mit `-WhatIf` ausführen, und dann auf dein OK warten. Fang mit rein lesenden Befehlen an (`Get-ChildItem`, `Get-Process`, `Get-PSDrive`, `Test-NetConnection`), lass ihn in einem normalen Fenster ohne erhöhte Rechte laufen und beschränk ihn auf einen Projektordner.

## Häufige Fragen

### Ist PowerShell 7 dasselbe wie Windows PowerShell?

Nein. Windows PowerShell 5.1 ist in Windows enthalten und startet mit dem Befehl `powershell`. PowerShell 7 ist eine separate, plattformübergreifende Installation mit dem Befehl `pwsh`. Beide kannst du parallel installieren.

### Was ist das PowerShell-Äquivalent zu `top` oder `htop`?

In PowerShell selbst gibt es kein Live-`htop`. btop4win ist der nächste Windows-Port. Alternativ nimmst du `Get-Process | Sort-Object CPU -Descending | Select-Object -First 10` für eine Momentaufnahme, eine Refresh-Schleife für die Live-Ansicht oder den Task-Manager.

### Wie teste ich in PowerShell, ob ein Port offen ist?

Führ `Test-NetConnection -ComputerName app.example.com -Port 443` aus. `TcpTestSucceeded : True` heißt, dass die Verbindung geklappt hat.

### Wie plane ich in PowerShell eine wiederkehrende Aufgabe?

Leg eine Aktion mit `New-ScheduledTaskAction` an, einen Trigger mit `New-ScheduledTaskTrigger` und registrier beides mit `Register-ScheduledTask`. Die Aufgabenplanung ist das Windows-Gegenstück zu cron.

### Soll ich für Serverarbeit WSL oder PowerShell nehmen?

Nimm WSL, wenn du dieselben Befehle wie auf deinem Linux-Server willst. PowerShell ist für Windows-spezifische Aufgaben und Windows-Tooling da.

## Nächste Schritte

Lies [Basis-Befehle für den Linux-VPS beim Self-Hosting](/blogs/basic-linux-vps-commands-self-hosting) für die Serverseite, das [Gegenstück für das macOS-Terminal](/blogs/macos-terminal-commands-for-developers), falls du auch einen Mac nutzt, und [Next.js per Coolify auf einem VPS hosten](/blogs/host-nextjs-on-vps-with-coolify) für dein erstes Deployment. Wie du dich von einem Mac aus mit einem Windows-Rechner verbindest, steht in [SSH in eine Windows-VM vom Mac aus](/blogs/ssh-into-windows-vm-from-mac).
