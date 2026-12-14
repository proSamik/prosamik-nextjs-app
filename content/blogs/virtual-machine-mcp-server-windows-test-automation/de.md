---
title: Virtual-Machine-MCP-Server für Windows-Testautomatisierung einrichten
seoTitle: Windows-Tests mit einem Virtual-Machine-MCP-Server
description: Hypervisor-unabhängig Windows-Apps per Agent testen: Architektur, Testfälle, Golden Images, was wo läuft und wo GUI-Agenten an ihre Grenzen stoßen.
category: VM-Testautomatisierung
publishedAt: 2026-11-18T01:31:51+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 7
readTime: 11 min
primaryKeyword: virtual machine mcp server
keywords: [virtual machine mcp server, windows vm testautomatisierung, ki agent gui test, golden image, parallels vs utm vs vmware fusion, hyper-v mcp]
related: [windows-mcp-server-for-mac-utm-vm, utm-mcp-server-windows-test-automation, virtual-machine-mcp-server-linux-test-automation, virtual-machine-mcp-server-macos-test-automation]
subclipBlurb: Subclip ist ein KI-Videoeditor, der MCP-Server anbinden kann. So wird aus einem fehlgeschlagenen Agententest ein kurzer Clip für den Bugreport.
rankizzBlurb: Rankizz trackt über Web-App, REST-API und MCP-Server, ob deine veröffentlichten Guides ranken und in KI-Suchen zitiert werden.
---

In diesem Guide geht es darum, das Test-Setup zu entwerfen, nicht ein einzelnes Tool zu installieren. Am Ende hast du ein Layout, das auf jedem Hypervisor funktioniert: Der Agent läuft auf einem Host, spricht MCP über HTTP mit einem Server in einer Windows-VM, stellt vor jedem Lauf ein sauberes Image wieder her und liefert einen Pass/Fail-Bericht mit Screenshots als Beleg. Installiert und ausprobiert habe ich nur Windows-MCP in UTM auf einem Mac. Dazu gibt es [die Installationsanleitung](/blogs/windows-mcp-server-for-mac-utm-vm). Die UTM-Steuerung steht in [diesem UTM-Beitrag](/blogs/utm-mcp-server-windows-test-automation). Hier bleibe ich eine Ebene drüber, damit es auch für Parallels, VMware Fusion, Hyper-V oder eine Cloud-VM passt.

![Diagramm: Der Agent-Host, ein Mac oder CI-Runner, hält den Agenten mit den Modell-Zugangsdaten, die Test-Prompts mit erwarteten Ergebnissen, die Reports und die Hypervisor-Steuerung. Er spricht MCP über HTTP mit dem Windows-MCP-Server in der Windows-VM, der die App unter Test samt Eingabedateien bedient und Screenshots zurückschickt. Vor jedem Lauf stellt der Host das Golden Image wieder her: Auto-Login, Server startet bei der Anmeldung, Updates pausiert, keine Secrets.](https://cdn.prosamik.com/blogs/virtual-machine-mcp-server-windows-test-automation/windows-vm-mcp-host-guest-split-diagram-20261214.webp)

## Die kurze Antwort

1. Nimm einen Hypervisor mit CLI für Start, Stopp und Snapshot und einem Netzwerk, das der Host erreicht.
2. Baue ein Golden-Windows-Image: Betriebssystem, die zu testende App, MCP-Server mit Autostart beim Login, ein Wegwerf-Benutzer, Snapshot.
3. Der Agent läuft auf dem Host, nicht in der VM. Er verbindet sich mit `http://<vm-ip>:<port>/mcp`.
4. Bei jedem Lauf: Golden Image wiederherstellen, booten, warten, bis der Server antwortet, einen deterministischen Prompt ausführen, Bericht und Screenshots speichern, stoppen.
5. Ein Fehlschlag ist ein Ergebnis, das ein Mensch ansehen muss, kein Urteil. Lass den Test einmal erneut laufen, bevor du ihm glaubst.

## Die Architektur

Der Agent-Host ruft MCP per Streamable HTTP auf, und der Server in der VM erledigt das Klicken.

```text
agent host (Mac, CI runner)
   |  MCP over streamable HTTP  (http://<vm-ip>:8000/mcp)
   v
Windows VM (golden image, restored each run)
   |  Windows-MCP server: Screenshot, Click, Type, App ...
   v
app under test
```

Warum der Agent auf dem Host bleibt: Dort liegen deine Zugangsdaten, dein Repo und dein Modellzugang. In der VM soll davon nichts liegen. Die VM hat nur die App und einen Desktop. Der Agent muss sich nie in die VM einloggen, außer über die MCP-Tools.

Genau so habe ich es betrieben: MacBook als Host, UTM, ein Windows-11-ARM-Gast im Shared Network von UTM (Adresse im Bereich `192.168.x.x`). Der Server war `windows-mcp 0.8.9` auf Port 8000, und ein GET auf `/mcp` lieferte `400 Bad Request: Missing session ID`. Daran habe ich gemerkt, dass der Weg vom Host zur VM funktioniert. Alles, was ich unten über andere Hypervisoren schreibe, stammt aus allgemeinem Wissen und Herstellerdokus, nicht aus eigenen Läufen.

## Einen Hypervisor wählen

Such ihn danach aus, was du automatisieren willst und wo der Host läuft, nicht nach Marke.

| Option | Gut für | Worauf du achten musst |
|---|---|---|
| UTM (Mac) | Kostenlos, Windows 11 ARM auf Apple Silicon, `utmctl` fürs Scripting | x86-Windows wird emuliert und ist langsam. Ich habe UTM benutzt. |
| Parallels Desktop (Mac) | Ausgereift, gute Windows-Unterstützung, hat ein Kommandozeilentool | Kostenpflichtig. Dafür habe ich es nicht benutzt. |
| VMware Fusion (Mac) | Vertrauter VM-Workflow, Kommandozeilentools | Lizenzierung. Dafür habe ich es nicht benutzt. |
| Hyper-V (Windows-Host) | Windows-Host oder CI-Runner, Checkpoints | Braucht einen Windows-Host. Von mir nicht getestet. |
| Cloud-Windows-VM | Reproduzierbar, keine lokalen Ressourcen, läuft in CI | Kostet Geld, solange sie läuft, und das Netzwerk muss wirklich dichtgemacht werden. Von mir nicht getestet. |

Prüfe in der Doku vier Dinge, bevor du dich festlegst: Kann ich per Skript starten und stoppen? Kann ich per Skript Snapshots anlegen und wiederherstellen? Erreicht der Host einen Port im Gast? Läuft die Windows-Architektur, die meine App braucht? Lautet die Antwort bei einem Punkt „nur über die GUI“, läuft dein Rig nie unbeaufsichtigt.

## Das Golden Image entwerfen

Ein Golden Image ist ein Snapshot, in dem du nie testest. Jeder Lauf startet mit einer Kopie davon. Bau es also sorgfältig und halte es klein.

- Ein frisches Windows, die zu testende App installiert, aber nie gestartet, außer der Test dreht sich um den ersten Start.
- Der Windows-MCP-Server startet beim Login. In meiner VM habe ich das mit `windows-mcp install` gemacht, das einen geplanten Task namens `windows-mcp-server` anlegt.
- Automatische Anmeldung für einen lokalen Wegwerf-Benutzer, sonst feuert ein Login-Task nach einem Kaltstart nie.
- Updates pausiert, damit mitten im Test kein Windows-Update losläuft.
- Keine privaten Konten, keine Browser-Logins, keine Secrets.

Dann Snapshot oder Export anlegen und mit Datum benennen. Ändert sich die App oder die Server-Version, baust du ein neues Image, statt das alte zu flicken.

## Was in die VM gehört und was auf den Host

In die VM kommt nur, was den Windows-Desktop sehen muss.

| In der VM | Auf dem Host |
|---|---|
| Die zu testende App | Der Agent und die Modell-Zugangsdaten |
| Der MCP-Server | Die Test-Prompts und die erwarteten Ergebnisse |
| Testdateien, die die App öffnet | Bericht, Screenshots und Logs |
| Sonst nichts | Hypervisor-Steuerung (Start, Stopp, Restore) |

Der Server kann in der VM auch PowerShell ausführen und die Registry ändern. Windows-MCP führt Tools wie `PowerShell`, `FileSystem` und `Registry` auf. Für UI-Tests brauchst du sie selten, und Upstream dokumentiert `--exclude-tools`, um Tools abzuschalten. Dieses Flag habe ich nicht ausgeführt, teste es also, bevor du dich darauf verlässt. Weniger Tools heißt auch weniger Möglichkeiten für den Agenten, vom Weg abzukommen.

## Testfälle schreiben, die ein Agent ausführen kann

Ein guter Agententest ist ein Skript mit Prüfungen, kein Ziel. Vage Ziele führen bei jedem Lauf zu anderen Abläufen.

- Gib nummerierte Schritte vor. „Klick auf Speichern“ ist besser als „speicher die Datei“.
- Nenne für jeden Schritt das erwartete Ergebnis so, dass der Bildschirm es bestätigen kann: Text der Titelleiste, eine Meldung, ein Dateiname.
- Verlange nach jedem wichtigen Schritt einen Screenshot und am Ende einen vom Endzustand.
- Sag ihm, was er nicht tun darf: kein PowerShell, keine Software installieren, nicht außerhalb der App klicken.
- Verlange ein strukturiertes Ergebnis: eine Tabelle mit Schritt, erwartet, tatsächlich, PASS oder FAIL.
- Sag ihm, dass er beim ersten Fehler stoppen und den Fehlertext melden soll.

Screenshots sind der Beleg. Ein PASS vom Agenten ohne Screenshot ist eine Behauptung. Ein PASS mit Screenshot der Erfolgsmeldung kann ein Mensch in fünf Sekunden prüfen.

## Die Laufschleife

Die Schleife ist auf jedem Hypervisor gleich. Nur die drei Hypervisor-Zeilen ändern sich.

```bash
# 1. restore golden image and boot (hypervisor-specific)
restore_golden && start_vm

# 2. wait for the server, with a timeout
IP=<vm-ip>
for i in $(seq 1 60); do
  [ "$(curl -s -o /dev/null -w '%{http_code}' http://$IP:8000/mcp)" = "400" ] && break
  sleep 5
done

# 3. run the agent against the MCP server, save the report
run_agent_test tests/save-file.md > reports/save-file.md

# 4. stop (hypervisor-specific)
stop_vm
```

Die `400`-Prüfung ist das Bereitschaftssignal. Meinen Server lieferte sie bei einem einfachen GET, wenn er gesund war. Antwortet deine Server-Version anders, nimm, was dein Build zurückgibt. Die Hypervisor-Zeilen füllst du selbst aus. Parallels, VMware Fusion und Hyper-V bringen jeweils ein Kommandozeilentool oder Cmdlets für Snapshots mit, aber ich habe sie nicht ausgeführt. Die genauen Befehle stehen in der jeweiligen Doku. Für UTM nennt die Doku `utmctl snapshot restore`, mehr dazu in [diesem UTM-Beitrag](/blogs/utm-mcp-server-windows-test-automation).

## Grenzen und Flakiness

Ein Agent, der eine GUI bedient, ist langsamer und unsicherer als ein Unit-Test. Plane das ein.

- Er kann den Bildschirm falsch lesen oder das Falsche anklicken. Lass wichtige Prüfungen deshalb zweimal laufen, bevor du einem Fehlschlag glaubst.
- Ein modaler Dialog, ein Toast oder ein Update-Hinweis kann einen Lauf entgleisen lassen. Das Golden Image sollte die unterdrücken, die sich unterdrücken lassen.
- Bildschirmauflösung und Skalierung ändern, was der Agent sieht. Halte das VM-Display fest.
- Das Timing schwankt. Warte auf einen Zustand („warte, bis der Speichern-Dialog erscheint“), statt feste Pausen zu setzen. Windows-MCP führt die Tools `Wait` und `WaitFor` auf.
- Einen Bug, nach dem er nicht suchen sollte, findet er nicht. Das ist kein exploratives QA.
- Kosten und Zeit wachsen mit jedem Screenshot. Halte jeden Testfall also kurz.

Wie flaky das bei irgendeiner App ist, habe ich nicht gemessen, und ich erfinde keine Zahl. Miss es selbst: Lass denselben Testfall zehnmal laufen und zähl nach.

## Fehlerbehebung

| Was du siehst | Ursache | Lösung |
|---|---|---|
| Die Bereitschaftsschleife sieht nie `400` | VM bootet noch, Server-Task nicht gestartet oder Port blockiert | Prüfe den Task `windows-mcp-server`, die Firewall-Regel und die automatische Anmeldung. |
| `Microsoft Visual C++ 14.0 or greater is required` beim Bauen von `pyyaml` | ARM64-Windows ohne vorgebautes Paket | Nimm `uvx --python 3.12 --no-build-package cryptography ...`. |
| Derselbe Test besteht, dann schlägt er fehl | Flaky UI-Timing oder ein Popup | Warte auf Zustände, lass ihn einmal erneut laufen, repariere das Image. |
| Der Agent ändert Dateien, die er nicht ändern soll | Tools zu breit | Schließ `PowerShell` und `Registry` aus, stell das Golden Image wieder her. |
| Ein Lauf hinterlässt die App in schlechtem Zustand | Du hast das Restore übersprungen | Stell immer vor dem Lauf wieder her, nicht nur danach. |

## Sicherheit

Der MCP-Port ist eine Fernsteuerung für die ganze VM. Ich habe meinen Server mit `--allow-insecure-remote` gestartet, also ohne Authentifizierung. Die Isolation des Netzwerks ist damit der einzige Schutz. In einem CI- oder Cloud-Setup darfst du diesen Port nicht ins Internet stellen. Häng die VM in ein privates Netzwerk, das nur der Agent-Host erreicht, nimm einen Wegwerf-Benutzer, stell nach jedem Lauf das Golden Image wieder her und lass keine Secrets darin liegen. Upstream dokumentiert `--auth-key`, eine IP-Allowlist und TLS-Optionen, die ich nicht ausgeführt habe. Bei allem, was geteilt wird, lies das Windows-MCP-README und teste sie, bevor du ihnen vertraust. Um den Server zu stoppen, beende den geplanten Task oder führe `windows-mcp uninstall` aus.

## Mit einem Agenten testen

Speichere das als `tests/save-file.md` und passe den App-Namen an. Es ist für ein wiederhergestelltes Golden Image geschrieben.

```text
You are running test case SAVE-01 on a clean Windows VM, using only the windows-vm MCP tools.
Do not use PowerShell, FileSystem or Registry tools. Stop at the first failure.

1. Take a screenshot. Expected: desktop visible, no app windows open.
2. Launch Notepad. Expected: an empty untitled window.
3. Type "save-01". Expected: the text appears in the window.
4. Press Ctrl+S, type the file name "save-01.txt", press Enter. Expected: title bar shows save-01.txt.
5. Take a screenshot as evidence.

Finish with a table of step, expected, actual, PASS or FAIL, and the screenshot you took in step 5.
```

Schlägt ein Fall fehl, kann eine Aufnahme der Beleg sein. [Subclip](subclip:inline-failing-step-clip) ist ein KI-Videoeditor, der MCP-Server anbinden kann. So schneidest du einen aufgezeichneten Lauf auf den fehlgeschlagenen Schritt zu.

## Häufige Fragen

### Was ist ein Virtual-Machine-MCP-Server?

Das ist ein MCP-Server, der in einer VM läuft. So kann ein Agent außerhalb der VM den Desktop des Gast-Betriebssystems mit Tools steuern. In der VM liegt die App, der Agent bleibt auf dem Host.

### Welcher Hypervisor ist dafür am besten?

Der, mit dem du per Skript starten, stoppen und wiederherstellen kannst und einen Port im Gast erreichst. Ich habe UTM auf einem Mac benutzt. Parallels, VMware Fusion, Hyper-V und Cloud-VMs passen ins selbe Design, aber dafür getestet habe ich sie nicht.

### Soll der Agent in der VM laufen?

Nein. Lass den Agenten auf dem Host, damit die Zugangsdaten nicht in die VM wandern, und verbinde ihn per HTTP mit dem MCP-Server der VM.

### Kann ich das in CI laufen lassen?

Das Design gibt es her: Image wiederherstellen, booten, warten, ausführen, berichten. Ich habe es nur von Hand auf einem Mac laufen lassen. Ein CI-Runner braucht eine VM, die er steuern kann, und ein privates Netzwerk dorthin.

### Wie zuverlässig sind GUI-Tests mit Agenten?

Weniger als skriptbasierte Tests. Behandle einen Fehlschlag als etwas, das du bestätigen musst, wiederhole wichtige Fälle und bewahre die Belege auf. Ich habe keine Zahlen, miss es also an deiner eigenen App.

## Nächste Schritte

Bau das Rig erst einmal auf einem einzigen Hypervisor. Die Windows-Installation steht in [Windows-MCP-Server auf einem Mac einrichten](/blogs/windows-mcp-server-for-mac-utm-vm), die UTM-Details in [diesem UTM-Beitrag](/blogs/utm-mcp-server-windows-test-automation). Wenn deine App auch auf anderen Plattformen läuft, gilt dasselbe Design für [Linux-VMs](/blogs/virtual-machine-mcp-server-linux-test-automation) und [macOS-VMs](/blogs/virtual-machine-mcp-server-macos-test-automation).
