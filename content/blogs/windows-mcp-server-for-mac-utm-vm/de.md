---
title: Windows-MCP-Server auf dem Mac einrichten (UTM-VM mit Windows 11)
seoTitle: Windows-MCP-Server auf dem Mac einrichten (UTM-VM)
description: Mach aus einer Windows-11-ARM-VM in UTM einen Windows-MCP-Server, den dein Mac-Agent per HTTP steuert. Mit Befehlen, Build-Fehlern und Lösungen.
category: MCP-Server
publishedAt: 2026-11-18T01:30:06+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 4
readTime: 11 min
primaryKeyword: windows mcp server
keywords: [windows mcp, windows mcp server, mcp server für windows, utm windows vm, windows-mcp mac, uvx windows-mcp]
related: [utm-mcp-server-windows-test-automation, ssh-into-windows-vm-from-mac, macos-mcp-server-computer-use, linux-mcp-server-ubuntu-desktop-control]
subclipBlurb: Subclip ist ein KI-Videoeditor, der sich mit MCP-Servern verbinden lässt. So machst du aus einem aufgezeichneten Agent-Testlauf in deiner Windows-VM einen kurzen Clip vom fehlgeschlagenen Schritt.
rankizzBlurb: Rankizz zeigt dir per Web-App, REST-API und MCP-Server, ob deine veröffentlichten Guides ranken und von KI-Suchen zitiert werden.
---

Am Ende dieser Anleitung kann ein Agent auf deinem Mac (ich nutze Claude Code) Screenshots von einer Windows-11-VM in UTM machen, dort klicken, tippen und Apps starten. Der Server startet außerdem von selbst, sobald sich Windows anmeldet. Du brauchst einen Mac, UTM mit installiertem Windows 11 und etwa zwanzig Minuten. Der Weg unten ist genau der, den ich gegangen bin, inklusive der zwei Build-Fehler, die mich die meiste Zeit gekostet haben.

Ein Windows-MCP-Server ist ein Programm, das in Windows läuft und Desktop-Aktionen als MCP-Tools bereitstellt. Der Agent fasst Windows nie direkt an. Er ruft Tools wie `Screenshot`, `Click` und `Type` übers Netzwerk auf, und der Server führt sie aus. Ich habe [Windows-MCP](https://github.com/CursorTouch/Windows-MCP) benutzt, ein Open-Source-Projekt.

![Diagramm: Auf dem Mac schickt der Eintrag windows-vm in Claude Code HTTP an Port 8000 /mcp. In der Windows-11-ARM-VM in UTM passiert die Anfrage die Firewall-Regel für TCP 8000 und landet bei windows-mcp serve, das den Windows-Desktop steuert. Die geplante Aufgabe windows-mcp-server startet den Server bei der Anmeldung. Ein curl-Check mit 400 Missing session ID zeigt, dass der Mac ihn erreicht.](https://cdn.prosamik.com/blogs/windows-mcp-server-for-mac-utm-vm/windows-mcp-server-utm-vm-diagram-20261214.webp)

## Die kurze Antwort

In der Windows-VM, in dieser Reihenfolge:

1. Stell den UTM-Netzwerkmodus auf Shared Network und starte Windows.
2. Installiere uv: `powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"`, öffne danach eine neue PowerShell.
3. Starte den Server: `uvx --python 3.12 --no-build-package cryptography windows-mcp serve --transport streamable-http --host 0.0.0.0 --port 8000 --allow-insecure-remote`
4. Gib Port 8000 in der Firewall frei (PowerShell als Administrator).
5. Such die IP der VM mit `ipconfig` und führe auf dem Mac `curl -v http://<ip>:8000/mcp` aus. Die Antwort `400 Bad Request: Missing session ID` heißt: Es klappt.
6. Trag `http://<ip>:8000/mcp` in deinem Mac-Agent als HTTP-MCP-Server ein.
7. Führ `windows-mcp install` aus, damit der Server beim Login startet.

Lies den Abschnitt Sicherheit, bevor du Schritt 3 machst. Dieser Server hat keine Authentifizierung.

## Womit ich das getestet habe

| Punkt | Wert |
|---|---|
| Host | MacBook, macOS |
| Hypervisor | UTM, Netzwerkmodus Shared Network |
| Gast | Windows 11 ARM64 |
| Gast-IP | Eine Adresse im Bereich `192.168.x.x` (deine findest du mit `ipconfig`) |
| uv | 0.13.9, installiert mit dem offiziellen PowerShell-Installer |
| windows-mcp | 0.8.9 (hängt von fastmcp ab) |
| Mac-Agent | Claude Code, Servereintrag mit dem Namen `windows-vm` |

Laut Upstream braucht Windows-MCP Python 3.14 oder neuer. Bei mir lief es über uv mit Python 3.12, nimm diese Anforderung also eher als Voreinstellung denn als harte Untergrenze auf ARM64. Auf x86-Windows kann es anders aussehen.

## Schritt 1: UTM auf Shared Network stellen

Shared Network ist der Modus, den du hier brauchst. Laut UTM-Doku routet der Host den Verkehr, und der Gast teilt sich ein Netzwerk mit dem Mac, sodass beide sich ohne weitere Einrichtung erreichen. Öffne in UTM die Einstellungen der VM, geh zu Network, wähl Shared Network und starte Windows. Bei mir war das schon eingestellt, ich musste nichts ändern. Die anderen Modi und wann du sie wählst, stehen im [Beitrag zur UTM-Testautomatisierung](/blogs/utm-mcp-server-windows-test-automation).

## Schritt 2: uv unter Windows installieren

`pip` war auf meiner VM nicht installiert, deshalb scheiterte `pip install uv` mit `The term 'pip' is not recognized`. Du brauchst es nicht. Nimm den offiziellen Installer in der PowerShell:

```powershell
powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"
```

Das habe ich als Ausgabe gesehen:

```text
downloading uv 0.13.9 (aarch64-pc-windows-msvc)
installing to C:\Users\<user>\.local\bin
  uv.exe
  uvx.exe
  uvw.exe
everything's installed!
```

Öffne danach ein neues PowerShell-Fenster. Geht das nicht, setz uv für das aktuelle Fenster in den PATH:

```powershell
$env:Path = "C:\Users\<user>\.local\bin;$env:Path"
uv --version
```

## Schritt 3: Server starten (und die ARM64-Build-Fehler umgehen)

Der einfache Befehl aus der README, `uvx windows-mcp serve`, ging auf meiner VM nicht. uv wählte Python 3.15, fand kein fertiges Windows-ARM64-Paket für `pyyaml` und versuchte, es selbst zu kompilieren:

```text
Microsoft Visual C++ 14.0 or greater is required
```

Mit festgelegtem Python 3.12 war `pyyaml` erledigt, dafür scheiterte `cryptography` 50.0.2. Das braucht Rust und den MSVC-Linker, die eine frische Windows-Installation nicht hat (`link.exe` fehlt). Ich habe die Visual Studio Build Tools per winget installiert. Das brachte aber nur den Launcher, nicht die C++-Workload, der Linker fehlte also weiter. Da habe ich aufgehört. Geholfen hat, uv zu sagen, dass es `cryptography` gar nicht bauen, sondern ein fertiges Paket nehmen soll:

```powershell
uvx --python 3.12 --no-build-package cryptography windows-mcp serve --transport streamable-http --host 0.0.0.0 --port 8000 --allow-insecure-remote
```

Lass das Fenster offen. `--host 0.0.0.0` lässt den Server auf allen Interfaces lauschen, was der Mac braucht. `--allow-insecure-remote` ist das Flag, das meine Version brauchte, um eine nicht lokale Adresse ohne Authentifizierung zu binden. In der Upstream-README steht es nicht, dort wird stattdessen `--auth-key` beschrieben. Siehe Sicherheit.

## Schritt 4: Port 8000 in der Windows-Firewall öffnen

Wenn der Mac sich nicht verbinden kann, gib den Port frei. In einer PowerShell als Administrator:

```powershell
New-NetFirewallRule -DisplayName "Windows MCP 8000" -Direction Inbound -Protocol TCP -LocalPort 8000 -Action Allow
```

## Schritt 5: Vom Mac aus prüfen

Die IP des Gasts findest du mit `ipconfig` in Windows (die IPv4-Zeile). Bei UTM Shared Network lag meine im Bereich `192.168.x.x`. Dann auf dem Mac:

```bash
curl -v http://<vm-ip>:8000/mcp
```

Erwartete Ausgabe (gekürzt):

```text
* Connected to <vm-ip> (<vm-ip>) port 8000
> GET /mcp HTTP/1.1
< HTTP/1.1 400 Bad Request
{"jsonrpc":"2.0","id":null,"error":{"code":-32600,"message":"Bad Request: Missing session ID"}}
```

Dieser Fehler ist eine gute Nachricht. Ein einfaches GET ist keine gültige MCP-Anfrage, also lehnt der Server es ab, und das beweist, dass der Mac ihn erreicht hat. Wenn `curl` stattdessen hängt, läuft der Server nicht oder die Firewall blockt. Siehe Fehlerbehebung.

## Schritt 6: Mac-Agent verbinden

Trag die VM als HTTP-MCP-Server ein. In Claude Code, laut Claude-Code-Doku:

```bash
claude mcp add --transport http windows-vm http://<vm-ip>:8000/mcp
```

Oder in `.mcp.json`:

```json
{
  "mcpServers": {
    "windows-vm": {
      "type": "http",
      "url": "http://<vm-ip>:8000/mcp"
    }
  }
}
```

Andere Clients nutzen einen anderen Schlüssel für den Transport, aber wichtig ist die URL. Mit `/mcp` in Claude Code siehst du, ob der Server verbunden ist.

### Welche Tools der Agent bekommt

Die Upstream-README listet 21 Tools, darunter `Click`, `Type`, `Scroll`, `Shortcut`, `Screenshot`, `Snapshot`, `App`, `PowerShell`, `FileSystem`, `Clipboard`, `Process` und `Registry`. `Snapshot` liefert eine Beschreibung der Oberfläche, mit der der Agent arbeiten kann. `PowerShell` und `Registry` sind die gefährlichen. Laut README kannst du die Liste mit `--exclude-tools` einschränken. Dieses Flag habe ich selbst nicht ausprobiert.

## Schritt 7: Beim Login starten

Ich wollte kein PowerShell-Fenster dauerhaft offen haben. Windows-MCP hat einen Befehl `install`, der eine geplante Aufgabe pro Benutzer namens `windows-mcp-server` anlegt. Ich habe ausgeführt:

```powershell
uvx --python 3.12 --no-build-package cryptography windows-mcp install --transport streamable-http --host 0.0.0.0 --port 8000
```

Mein erster Versuch enthielt `--allow-insecure-remote`, und `install` hat das Flag abgelehnt, lass es also weg. Ohne ging es, und der curl-Check lieferte dieselbe 400-Antwort. Angelegt wurden:

- die geplante Aufgabe `windows-mcp-server`
- ein Wrapper unter `C:\Users\<user>\.windows-mcp\start-server.cmd`
- Logs als `server.log` und `server.error.log` im selben Ordner

Prüfen und verwalten:

```powershell
Get-ScheduledTask -TaskName "windows-mcp-server"
Get-NetTCPConnection -LocalPort 8000 -State Listen
Get-Content "$env:USERPROFILE\.windows-mcp\server.log" -Tail 50
Stop-ScheduledTask -TaskName "windows-mcp-server"
Start-ScheduledTask -TaskName "windows-mcp-server"
```

Zum Entfernen führst du dasselbe `uvx ... windows-mcp uninstall` aus. Eine Aufgabe, die beim Login startet, läuft erst, nachdem sich jemand angemeldet hat. Für eine unbeaufsichtigte Test-VM muss sich Windows also auch automatisch anmelden. Das habe ich nicht eingerichtet.

## Fehlerbehebung

| Was du siehst | Ursache | Lösung |
|---|---|---|
| `pip : The term 'pip' is not recognized` | Python und pip sind nicht installiert | pip überspringen. Den uv-Installer für PowerShell nehmen. |
| `uv` direkt nach der Installation nicht gefunden | Der Installer hat den PATH geändert, die offene Shell hat ihn nicht neu geladen | Neue PowerShell öffnen oder `$env:Path` wie oben setzen. |
| `Microsoft Visual C++ 14.0 or greater is required` beim Bauen von `pyyaml` | uv hat Python 3.15 gewählt, dafür gibt es kein fertiges ARM64-Paket | `--python 3.12` ergänzen. |
| Build schlägt bei `cryptography` 50.0.2 fehl, maturin, `link.exe` fehlt | Keine Rust- oder MSVC-Toolchain unter Windows | `--no-build-package cryptography` ergänzen. |
| `curl` vom Mac hängt | Server läuft nicht oder Port 8000 ist blockiert | Serverfenster prüfen, dann die Firewall-Regel anlegen. |
| `400 Bad Request: Missing session ID` | Kein Fehler. Ein einfaches GET ist kein gültiger MCP-Aufruf | Mit einem MCP-Client verbinden. |
| `install` lehnt `--allow-insecure-remote` ab | Das Flag gilt in meiner Version nur für `serve` | Aus dem `install`-Befehl entfernen. |

## Sicherheit

`--allow-insecure-remote` heißt: Jeder, der Port 8000 erreicht, kann die VM ohne Passwort steuern. Das umfasst Klicken, Tippen, den Bildschirm lesen und, falls das Tool aktiv ist, PowerShell ausführen. Behandle es so, als hättest du einen Remote-Desktop offen gelassen.

Was ich mache und empfehle:

- Lass die VM im UTM-Modus Shared Network. Leite Port 8000 nicht über einen Router oder Tunnel nach außen.
- Nimm einen Wegwerf-Windows-Benutzer ohne persönliche Konten, Browser-Sessions oder Secrets.
- Mach vor jedem Agent-Lauf einen UTM-Snapshot, damit du zurückrollen kannst.
- Upstream dokumentiert `--auth-key` (ein Bearer-Token), `--ip-allowlist`, `--tools` und `--exclude-tools`. Das steht so in der README. Ich habe sie nicht ausprobiert, teste sie also, bevor du dich darauf verlässt. Beachte, dass die README für `install` kein Auth-Flag nennt.
- Zum Stoppen: `Stop-ScheduledTask -TaskName "windows-mcp-server"` oder `windows-mcp uninstall`, und die Firewall-Regel mit `Remove-NetFirewallRule -DisplayName "Windows MCP 8000"` schließen.

## Mit einem Agent testen

Füg das in deinen Mac-Agent ein, sobald der Server verbunden ist. Nimm den echten App-Namen und einen Snapshot, auf den du zurückrollen kannst.

```text
Using the windows-vm MCP server:
1. Take a screenshot of the desktop and list the apps you can see.
2. Open Notepad, type "mcp test 1", and take a screenshot.
3. Close Notepad without saving.
4. Report PASS if the screenshot in step 2 showed the text, otherwise FAIL
   with the exact error. Do not run PowerShell or touch the registry.
```

Wenn ein Lauf scheitert, erspart dir eine Bildschirmaufnahme des fehlgeschlagenen Schritts viel Erklärerei. [Subclip](subclip:inline-test-recording) ist ein KI-Videoeditor, der sich mit MCP-Servern verbinden lässt, sodass du den Clip kürzen kannst, ohne deinen Agent-Workflow zu verlassen.

## Häufige Fragen

### Was ist ein Windows-MCP-Server?

Ein Programm, das unter Windows läuft und Desktop-Aktionen wie Screenshots, Klicks, Tippen und App-Starts als MCP-Tools bereitstellt. Ein Agent auf einem anderen Rechner ruft sie über stdio oder HTTP auf.

### Kann ich ihn auf einem Mac ohne VM betreiben?

Nein. Er steuert den Windows-Desktop, auf dem er läuft, also braucht er Windows. Auf Apple Silicon heißt das: eine VM wie UTM oder ein separater Windows-Rechner.

### Muss ich Python installieren?

Ich nicht. uv hat Python 3.12 bei Bedarf geladen, als ich `--python 3.12` übergeben habe. Python oder pip habe ich nie selbst installiert.

### Warum ist der Server-Build auf meiner ARM64-VM gescheitert?

Für einige Abhängigkeiten, bei mir `pyyaml` und `cryptography`, gab es für die von uv gewählte Python-Version kein fertiges Windows-ARM64-Paket. uv wollte sie also ohne C++-Toolchain kompilieren. Leg Python 3.12 fest und nimm `--no-build-package cryptography`.

### Ist `--allow-insecure-remote` sicher?

Nur in einem isolierten Netzwerk mit einer Wegwerf-VM. Das Flag schaltet die Authentifizierung ab. Brauchst du mehr Schutz, nimm `--auth-key` und prüf vorher, ob es funktioniert.

## Wie es weitergeht

UTM bietet Netzwerkmodi, Snapshots und Kommandozeilensteuerung, die wichtig werden, sobald du Tests nach Zeitplan laufen lässt. Das steht in [So nutzt du einen UTM-MCP-Server für Windows-Testautomatisierung](/blogs/utm-mcp-server-windows-test-automation). Um den Server neu zu starten oder seine Logs zu lesen, ohne das VM-Fenster zu öffnen, richte [SSH in die Windows-VM](/blogs/ssh-into-windows-vm-from-mac) ein. Dasselbe für andere Gäste: [macOS](/blogs/macos-mcp-server-computer-use) und [Linux](/blogs/linux-mcp-server-ubuntu-desktop-control).
