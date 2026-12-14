---
title: SSH auf eine Windows-VM vom Mac (OpenSSH Server unter Windows 11)
seoTitle: SSH auf Windows-VM vom Mac: OpenSSH Server einrichten
description: OpenSSH Server auf Windows 11 installieren, Installations-Hänger und Admin-Key-Fallen lösen und per SSH vom Mac den MCP-Server neu starten und Logs lesen.
category: Fernzugriff
publishedAt: 2026-11-18T01:32:53+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 10
readTime: 9 min
primaryKeyword: ssh auf windows vom mac
keywords: [ssh auf windows vom mac, openssh server windows 11, administrators_authorized_keys, ssh windows vm, scp windows mac, sshd service not found]
related: [windows-mcp-server-for-mac-utm-vm, utm-mcp-server-windows-test-automation, ssh-into-linux-vm-from-mac, rdp-from-mac-to-linux]
subclipBlurb: Subclip ist ein KI-Videoeditor, der MCP-Server anbinden kann. Praktisch, wenn du aus einer aufgezeichneten Remote-Debugging-Session ein kurzes Walkthrough-Video machen willst.
rankizzBlurb: Rankizz trackt, ob deine veröffentlichten Guides ranken und von KI-Suchen zitiert werden, per Web-App, REST-API und MCP-Server.
---

Diese Anleitung bringt dich per SSH mit Key-Login vom Mac-Terminal in eine Windows-11-VM. So kannst du den Windows-MCP-Server neu starten und seine Logs lesen, ohne das VM-Fenster zu öffnen. Du brauchst eine Windows-11-VM, die der Mac erreicht (meine ist eine UTM-VM im Standard-Shared-Network mit `192.168.x.x`), und darin eine PowerShell als Administrator. Ich sage gleich offen, wo ich hängen geblieben bin: Bei mir ist die Installation des OpenSSH Servers eingefroren, und meine Notizen zeigen nicht, dass sie je fertig wurde. Deshalb gibt der Installationsteil die dokumentierten Schritte wieder, und danach kommt ein Abschnitt zur Fehlersuche für genau diesen Hänger. Die Befehle stammen aus der OpenSSH-Doku von Microsoft.

![Diagramm: Auf dem Mac sorgen ein ed25519-Key und ein Eintrag winvm in ~/.ssh/config dafür, dass ssh winvm auf Port 22 verbindet. In der Windows-11-VM lässt die Firewall-Regel OpenSSH-Server-In-TCP die Verbindung zum Dienst sshd durch, der PowerShell als Standard-Shell öffnet, um die Aufgabe windows-mcp-server neu zu starten und server.log zu lesen. Der Public Key gehört bei Admin-Konten in administrators_authorized_keys, sonst in die authorized_keys des Benutzers.](https://cdn.prosamik.com/blogs/ssh-into-windows-vm-from-mac/ssh-windows-vm-openssh-keys-diagram-20261214.webp)

## Die kurze Antwort

1. In der Administrator-PowerShell unter Windows: `Add-WindowsCapability -Online -Name OpenSSH.Server~~~~0.0.1.0`
2. `Start-Service sshd`, dann `Set-Service -Name sshd -StartupType 'Automatic'`
3. Prüfen, ob die Firewall-Regel `OpenSSH-Server-In-TCP` existiert (die Installation legt sie normalerweise an).
4. Auf dem Mac: `ssh <windows-user>@<vm-ip>`, Host-Key bestätigen, Passwort eingeben.
5. Auf Key-Login umstellen. Bei einem Administrator-Konto kommt der öffentliche Schlüssel nach `C:\ProgramData\ssh\administrators_authorized_keys`, und die Rechte der Datei setzt du mit `icacls` fest.
6. Einen Eintrag in `~/.ssh/config` anlegen, damit `ssh winvm` reicht.

## Umgebung

| Punkt | Wert |
|---|---|
| Host | MacBook, macOS, eingebauter OpenSSH-Client |
| Gast | Windows 11 ARM64 in UTM, Shared Network (eine `192.168.x.x`-Adresse) |
| Windows OpenSSH | Feature on Demand `OpenSSH.Server~~~~0.0.1.0` |
| MCP-Server | windows-mcp, geplante Aufgabe `windows-mcp-server` |

## Schritt 1: Prüfen, was installiert ist

Schau zuerst nach, ob der OpenSSH Server schon da ist. In einer PowerShell mit Adminrechten:

```powershell
Get-WindowsCapability -Online | Where-Object Name -like 'OpenSSH*'
```

Bei meiner VM kam das hier raus: Der Client ist installiert, der Server fehlt.

```text
Name  : OpenSSH.Client~~~~0.0.1.0
State : Installed

Name  : OpenSSH.Server~~~~0.0.1.0
State : NotPresent
```

## Schritt 2: OpenSSH Server installieren

Den Server installierst du als Windows-Capability. Microsofts Doku nennt diesen Befehl:

```powershell
Add-WindowsCapability -Online -Name OpenSSH.Server~~~~0.0.1.0
```

Erwartete Ausgabe laut Doku:

```text
Path          :
Online        : True
RestartNeeded : False
```

Auf meiner VM blieb der Befehl lange auf dem Fortschrittsbalken stehen. Die Capability wird über Windows Update geladen, da kann es also haken. Den Weg über die Oberfläche findest du unter **Einstellungen, dann System, dann Optionale Features, dann Features anzeigen, dann OpenSSH Server, dann Hinzufügen** (Microsofts Doku nennt unter Windows 11 den Suchbegriff "Optional Features"). Wenn es bei dir hängt, spring zur Fehlersuche. Mach erst weiter, wenn der Check aus Schritt 1 `Installed` zeigt.

## Schritt 3: sshd starten und Firewall öffnen

Den Dienst zu starten, bevor die Capability installiert ist, schlägt fehl. Ich habe `Start-Service sshd` zu früh ausgeführt und bekam diese Meldung, die nur heißt, dass die Installation noch nicht fertig war:

```text
Cannot find any service with service name 'sshd'
```

Ist die Installation durch, nimmst du die Befehle aus Microsofts Doku:

```powershell
Start-Service sshd
Set-Service -Name sshd -StartupType 'Automatic'

if (!(Get-NetFirewallRule -Name "OpenSSH-Server-In-TCP" -ErrorAction SilentlyContinue)) {
    New-NetFirewallRule -Name 'OpenSSH-Server-In-TCP' -DisplayName 'OpenSSH Server (sshd)' -Enabled True -Direction Inbound -Protocol TCP -Action Allow -LocalPort 22
}
```

Laut Doku legt die Installation des Servers diese Regel für Port 22 automatisch an. Der `if`-Block fängt nur den Fall ab, dass sie fehlt.

## Schritt 4: Vom Mac mit Passwort verbinden

Teste zuerst mit Passwort, damit du weißt, dass der Dienst läuft. Nimm deinen Windows-Kontonamen und die IP der VM (die zeigt dir `ipconfig` in Windows):

```bash
ssh <windows-user>@<vm-ip>
```

Du wirst gefragt, ob du dem Host-Key vertraust, und dann nach deinem Passwort. Laut Doku ist die Standard-Shell die Windows-Eingabeaufforderung, du siehst also etwas wie `<user>@<pc-name> C:\Users\<user>>`. Bei einem Microsoft-Konto kann der Benutzername von deiner E-Mail abweichen, schau also mit `whoami` in Windows nach.

## Schritt 5: PowerShell als Standard-Shell setzen

Setz PowerShell als Standard-Shell für SSH, wenn Befehle wie `Get-Content` direkt funktionieren sollen. Laut Doku legst du dafür den String-Wert `DefaultShell` unter `HKLM:\SOFTWARE\OpenSSH` an, in einer PowerShell mit Adminrechten:

```powershell
New-ItemProperty -Path "HKLM:\SOFTWARE\OpenSSH" -Name DefaultShell -Value "C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe" -PropertyType String -Force
```

Das gilt nur für den Server. Neue Sessions übernehmen die Einstellung.

## Schritt 6: Key-Login einrichten

Mit Keys musst du kein Passwort mehr tippen, und Skripte können sich verbinden. Erzeuge auf dem Mac einen Key, falls du noch keinen hast:

```bash
ssh-keygen -t ed25519
```

Wohin der öffentliche Schlüssel gehört, hängt vom Kontotyp ab. Ein normaler Benutzer nutzt `C:\Users\<user>\.ssh\authorized_keys`. Mitglieder der Administratoren-Gruppe nicht. Laut Microsofts Doku ist die Datei für Administratoren `C:\ProgramData\ssh\administrators_authorized_keys`, und ein Key in der Datei im Benutzerordner wird für sie ignoriert. Das ist der übliche Grund, warum Key-Login kommentarlos auf das Passwort zurückfällt.

Kopier den Key vom Mac aus rüber:

```bash
scp ~/.ssh/id_ed25519.pub <windows-user>@<vm-ip>:C:/Users/<windows-user>/mykey.pub
```

Danach hängst du ihn in einer Administrator-PowerShell unter Windows an und korrigierst die Rechte. Das sind die Befehle aus der Doku, angepasst an eine lokale Datei:

```powershell
Add-Content -Force -Path "$env:ProgramData\ssh\administrators_authorized_keys" -Value (Get-Content "$env:USERPROFILE\mykey.pub")
icacls.exe "$env:ProgramData\ssh\administrators_authorized_keys" /inheritance:r /grant "Administrators:F" /grant "SYSTEM:F"
Remove-Item "$env:USERPROFILE\mykey.pub"
```

Laut Doku darf die Datei nur Einträge für `SYSTEM` und `Administrators` haben, mit Vollzugriff für `SYSTEM`. Bei einem nicht englischen Windows heißen die Gruppen anders, deshalb empfiehlt die Doku für Administratoren die SID-Form `*S-1-5-32-544`. Dieses Key-Setup habe ich auf meiner VM nicht durchgespielt, weil meine Installation nicht fertig wurde.

## Schritt 7: SSH-Config-Eintrag anlegen

Ein Config-Eintrag macht alles kürzer. Bearbeite auf dem Mac `~/.ssh/config`:

```text
Host winvm
    HostName <vm-ip>
    User <windows-user>
    IdentityFile ~/.ssh/id_ed25519
```

Jetzt funktioniert `ssh winvm`, und `scp file.txt winvm:C:/Users/<windows-user>/` auch. Ändert sich die IP der VM zwischen den Starts, passt du hier `HostName` an.

## Schritt 8: Den MCP-Server per SSH verwalten

Dafür wollte ich SSH: den Windows-MCP-Server neu starten und seine Logs vom Mac aus lesen. Mit PowerShell als Standard-Shell laufen diese Befehle direkt. Aufgabenname und Log-Pfade stammen vom Befehl `windows-mcp install`, der sie auf meiner VM angelegt hat.

```bash
ssh winvm 'Get-ScheduledTask -TaskName "windows-mcp-server"'
ssh winvm 'Stop-ScheduledTask -TaskName "windows-mcp-server"; Start-ScheduledTask -TaskName "windows-mcp-server"'
ssh winvm 'Get-Content "$env:USERPROFILE\.windows-mcp\server.log" -Tail 50'
ssh winvm 'Get-Content "$env:USERPROFILE\.windows-mcp\server.error.log" -Tail 50'
```

Prüf dann vom Mac aus: `curl -v http://<vm-ip>:8000/mcp` sollte `400 Bad Request: Missing session ID` liefern. Das komplette Server-Setup steht in [der Anleitung zum Windows-MCP-Server](/blogs/windows-mcp-server-for-mac-utm-vm). Ein Hinweis aus der Doku: Eine Session, die mit Key-Authentifizierung geöffnet wurde, hat keine Benutzer-Credentials und kann sich deshalb nicht als du nach außen anmelden. Für diese Befehle ist das egal. Eine geplante Aufgabe kann sich anders verhalten als eine interaktive Session, also kontrolliere das Ergebnis mit `curl`.

## Fehlersuche

| Was du siehst | Ursache | Lösung |
|---|---|---|
| `Add-WindowsCapability` bleibt auf dem Fortschrittsbalken stehen | Das Feature on Demand lädt über Windows Update, das hängt oder ist langsam | Warte ein paar Minuten. Probier stattdessen die Optionale-Features-Oberfläche. Prüf die Verbindung mit `Test-NetConnection windowsupdate.microsoft.com -Port 443`. Klappt es weiter nicht, setz die Update-Dienste zurück oder nimm den portablen Build unten. |
| `Cannot find any service with service name 'sshd'` | Die Server-Capability ist noch nicht installiert | Mach den Check aus Schritt 1 nochmal. Starte den Dienst erst, wenn er `Installed` zeigt. |
| `Connection refused` vom Mac | `sshd` läuft nicht | `Start-Service sshd` unter Windows. |
| `ssh` hängt und läuft in ein Timeout | Firewall-Regel fehlt oder die IP ist falsch | Prüf die Regel `OpenSSH-Server-In-TCP` und die IP mit `ipconfig`. |
| Passwortabfrage, obwohl ein Key eingerichtet ist (Admin-Konto) | Der Key liegt in der Benutzerdatei, oder die `icacls`-Rechte stimmen nicht | Nimm `C:\ProgramData\ssh\administrators_authorized_keys` und führ den `icacls`-Befehl aus. |
| Befehle melden `'Get-Content' is not recognized` | Die Standard-Shell ist noch `cmd.exe` | Setz `DefaultShell` wie in Schritt 5. |

Die letzten vier Zeilen stammen aus Microsofts Doku und aus allgemeiner Erfahrung, nicht aus Fehlern, die ich in meiner eigenen Session gesehen habe.

Wenn das Feature on Demand sich nie installiert, gibt es noch einen Weg: Microsoft pflegt einen portablen Build von OpenSSH, [Win32-OpenSSH](https://github.com/PowerShell/Win32-OpenSSH/releases). Auf der Release-Seite findest du `OpenSSH-ARM64.zip` und `OpenSSH-Win64.zip` sowie MSI-Installer. Ich habe ihn nicht installiert. Lies im Projekt-Wiki nach, wie du den Dienst registrierst, bevor du ihn benutzt.

## Sicherheit

SSH gibt vollen Shell-Zugriff auf die VM, und das ist mehr, als der MCP-Server hergibt. Lass Port 22 im UTM Shared Network und leite ihn nicht über deinen Router weiter. Nutz Key-Login, und sobald die Keys laufen, schalte am besten den Passwort-Login in `C:\ProgramData\ssh\sshd_config` ab (nach dem Bearbeiten `sshd` neu starten). Nimm einen Wegwerf-Windows-Benutzer statt deines Alltagskontos. Mach einen Snapshot, bevor du etwas änderst. Zum Abschalten führst du `Stop-Service sshd` und `Set-Service -Name sshd -StartupType 'Disabled'` aus und deaktivierst die Firewall-Regel mit `Disable-NetFirewallRule -Name 'OpenSSH-Server-In-TCP'`. Denk dran: Der MCP-Server aus der anderen Anleitung läuft auf einem eigenen Port, 8000, und wenn du ihn mit `--allow-insecure-remote` gestartet hast, hat er gar keine Authentifizierung.

## Mit einem Agenten testen

Wenn dein Agent Shell-Befehle auf dem Mac ausführen kann, gib ihm einfach den SSH-Config-Eintrag. Füg das hier ein:

```text
Using only the shell and the SSH host alias "winvm":
1. Run: ssh winvm 'Get-ScheduledTask -TaskName "windows-mcp-server"' and report its State.
2. Run: ssh winvm 'Get-Content "$env:USERPROFILE\.windows-mcp\server.error.log" -Tail 20' and summarise any errors.
3. If the task is not Running, run Start-ScheduledTask for it over SSH, wait 10 seconds,
   then run: curl -s -o /dev/null -w "%{http_code}" http://<vm-ip>:8000/mcp
   and report whether the code is 400.
Do not change any other setting on the VM.
```

## Häufige Fragen

### Wie aktiviere ich SSH unter Windows 11?

Installier das optionale Feature OpenSSH Server, starte dann den Dienst `sshd` und stell ihn auf automatischen Start. In PowerShell heißt das `Add-WindowsCapability -Online -Name OpenSSH.Server~~~~0.0.1.0` und danach `Start-Service sshd`.

### Warum fragt Windows trotz Key-Login noch nach einem Passwort?

Ist dein Konto Administrator, liest Windows `C:\ProgramData\ssh\administrators_authorized_keys` und nicht die Datei in deinem Benutzerordner. Außerdem darf nur `Administrators` und `SYSTEM` auf die Datei zugreifen, das setzt du mit `icacls`.

### Warum finde ich den Dienst sshd nicht?

Die OpenSSH-Server-Capability ist nicht installiert. Prüf es mit `Get-WindowsCapability -Online | Where-Object Name -like 'OpenSSH*'`. Der Server muss `Installed` anzeigen.

### Kann ich mit scp Dateien vom Mac nach Windows kopieren?

Ja. `scp file.txt winvm:C:/Users/<user>/` kopiert eine Datei, sobald SSH läuft. Nimm im Windows-Pfad Schrägstriche statt Backslashes.

### Soll ich SSH unter Windows ins Internet stellen?

Nein. Halte es in einem Host-only- oder Shared-Netzwerk der VM. Leite Port 22 nie auf eine Wegwerf-Test-VM weiter.

## Wie geht es weiter?

Mit funktionierendem SSH kannst du den MCP-Server vom Mac aus neu starten und debuggen. Das Server-Setup steht in [So richtest du einen Windows-MCP-Server auf dem Mac ein](/blogs/windows-mcp-server-for-mac-utm-vm), den Test-Workflow findest du in [der Anleitung zur UTM-Testautomatisierung](/blogs/utm-mcp-server-windows-test-automation). Für einen Linux-Gast schau dir [SSH in eine Linux-VM](/blogs/ssh-into-linux-vm-from-mac) und [RDP vom Mac auf Linux](/blogs/rdp-from-mac-to-linux) an.
