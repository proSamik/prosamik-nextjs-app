---
title: UTM-MCP-Server für automatisierte macOS-App-Tests: So geht's
seoTitle: UTM MCP Server: macOS-App-Tests automatisieren
description: Starte macOS in UTM, aktiviere SSH, installiere einen macOS-MCP-Server im Gast, erteile die Rechte einmal per Hand und steuere App-Tests vom Host-Agenten.
category: VM-Testautomatisierung
publishedAt: 2026-11-18T01:32:30+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 2
readTime: 11 min
primaryKeyword: utm mcp server
keywords: [utm macos vm, macos virtuelle maschine auf dem mac, utm macos gast, macos mcp in vm, apple virtualization framework, utm ssh macos]
related: [macos-mcp-server-computer-use, virtual-machine-mcp-server-macos-test-automation, utm-mcp-server-windows-test-automation, utm-mcp-server-linux-test-automation]
subclipBlurb: Subclip ist ein KI-Videoeditor, der MCP-Server anbinden kann und eine macOS-App hat. Praktisch, wenn du aus einem aufgezeichneten Agenten-Testlauf einen kurzen Clip vom fehlgeschlagenen Schritt machen willst.
rankizzBlurb: Mit Rankizz trackst du, ob eine technische Anleitung für Keywords wie "utm macos vm" rankt und wie KI-Suchen sie zitieren, per Web-App, REST-API und MCP.
---

In dieser Anleitung lässt du macOS in UTM auf einem Apple-Silicon-Mac laufen, installierst darin einen macOS-MCP-Server und lässt einen Agenten auf deinem Host eine App im Gast testen. Der Agent klickt in einem Wegwerf-macOS und nicht auf deinem echten Desktop.

Genau dieses Setup habe ich noch nicht selbst durchgespielt. Die Angaben zu UTM, Apple und dem MCP-Server stammen aus den Upstream-Docs, Stand 2026-11-17. Die Windows-Variante dieses Workflows habe ich dagegen getestet (macOS-Host, UTM, Windows-11-ARM64-Gast), und die Verdrahtung zwischen Host und Gast folgt derselben Idee. Die Geschichte dazu steht in [UTM-MCP-Server für Windows-Testautomatisierung](/blogs/utm-mcp-server-windows-test-automation).

![Diagramm: Sechs Schritte machen aus einem macOS-Gast in UTM eine VM, die der Agent nutzen kann. VM mit Virtualization für macOS 12+ anlegen, Wegwerf-Benutzer mit Remote Login einrichten, dann macos-mcp per SSH auf localhost starten. Bedienungshilfen (Accessibility) und Bildschirmaufnahme (Screen Recording) einmal in der GUI des Gasts erlauben, per SSH geht das nicht. VM als goldene Kopie snapshotten oder klonen, dann vom Host Port 8000 tunneln und macos-vm in Claude Code eintragen.](https://cdn.prosamik.com/blogs/utm-mcp-server-macos-test-automation/utm-macos-guest-mcp-setup-diagram-20261214.webp)

## Die kurze Antwort

1. Erstelle in UTM eine macOS-VM (Virtualization, macOS 12+) und lass das neueste IPSW herunterladen.
2. Schließ die Einrichtung ab, leg einen Wegwerf-Nutzer an und aktiviere **Remote Login** unter System Settings > General > Sharing.
3. Such die Gast-IP (Shared Network, meist `192.168.x.x`) und verbinde dich vom Host per SSH.
4. Installiere `uv` im Gast und starte `uvx macos-mcp serve`.
5. Gib in der eigenen GUI des Gasts **Accessibility** und **Screen Recording** für die App frei, die den Server startet. Das lässt sich weder überspringen noch per SSH erledigen.
6. Mach einen Snapshot der VM, registriere den Server in deinem Host-Agenten und starte einen Test-Prompt.

## Was du brauchst

| Posten | Voraussetzung |
|---|---|
| Host | Apple-Silicon-Mac. Laut UTM-Docs brauchen macOS-Gäste einen Apple-Silicon-Host mit macOS 12 oder höher |
| Hypervisor | UTM mit dem Apple-Virtualization-Backend (macOS-Gäste werden nicht emuliert) |
| Gast | macOS, von UTM als IPSW heruntergeladen |
| Festplatte | Plane mehrere Dutzend GB ein. Ein macOS-Basisimage von Tart hat etwa 25 GB, ein brauchbarer Vergleich |
| MCP-Server im Gast | `macos-mcp` (CursorTouch). Braucht Python 3.11+ und uv |
| Host-Client | Claude Code oder Cursor |

Prüf die Grenzen, bevor du loslegst:

- **Zwei VMs gleichzeitig.** Apples Lizenz erlaubt bis zu zwei zusätzliche macOS-Kopien pro Mac für Entwicklung und Tests. Ein Apple-DTS-Ingenieur schreibt in den Developer-Foren, dass das Virtualization Framework hart bei zwei macOS-VMs deckelt und eine dritte nicht startet. Den aktuellen Lizenztext habe ich selbst nicht geprüft.
- **UTM-Feature-Gates.** Laut UTM-Docs zu macOS-Gästen braucht die gemeinsame Zwischenablage macOS 15+, dynamische Bildschirmauflösung 14+, Save States 14+, Snapshots und Disposable Mode macOS 27+. Auf einem älteren Host planst du stattdessen mit Klonen.
- **Nicht geprüft:** GPU-Passthrough (geh von keinem aus, der Gast nutzt Apples paravirtualisierte Grafik) und das Verhalten der iCloud-Anmeldung in Gästen. Teste mit einem lokalen Account und überspring die Apple ID.

## Die macOS-VM in UTM erstellen

Wähl beim Erstellen Virtualization, nicht Emulate. In UTM klickst du auf Create a New Virtual Machine, dann auf Virtualization und auf macOS 12+. Wenn keine der beiden Optionen auftaucht, meldet UTM, dass dein System keine macOS-Gäste unterstützt.

Wenn du kein IPSW auswählst, lädt UTM automatisch das neueste kompatible macOS herunter, und die Docs empfehlen genau das. Du kannst ein IPSW von einer Drittseite nehmen, aber UTM bürgt nicht für solche Dateien.

Stell Arbeitsspeicher und CPU ein, starte die VM und geh durch die macOS-Einrichtung. Am Ende solltest du auf einem Desktop landen. Leg einen Wegwerf-Nutzer an (zum Beispiel `testuser`) und überspring die Apple ID.

## Remote Login aktivieren und die IP finden

Remote Login ist der SSH-Server von macOS. Schalte ihn im Gast ein und verbinde dich dann vom Host per SSH, damit du Befehle ausführen kannst, ohne zu klicken.

Im Gast: System Settings > General > Sharing > Remote Login einschalten und deinen Test-Nutzer zulassen.

Die Adresse findest du im Terminal des Gasts:

```bash
ipconfig getifaddr en0
```

Im Shared Network, das UTM nutzt, landen Gäste typischerweise in `192.168.x.x`. Dann vom Host aus:

```bash
ssh testuser@<vm-ip>
```

Nach dem Bestätigen des Host-Keys solltest du einen Shell-Prompt bekommen. Kopier deinen Key rüber, damit der Agent kein Passwort braucht:

```bash
ssh-copy-id testuser@<vm-ip>
```

Zum Vergleich: Die Windows- und Linux-Varianten stehen in [SSH in eine Windows-VM vom Mac](/blogs/ssh-into-windows-vm-from-mac) und [SSH in eine Linux-VM vom Mac](/blogs/ssh-into-linux-vm-from-mac).

## Einen macOS-MCP-Server im Gast installieren

Installier uv und starte den Server zuerst über stdio, um zu prüfen, ob er läuft. Die Befehle stammen aus dem README von `macos-mcp`.

```bash
# inside the guest, over SSH
curl -LsSf https://astral.sh/uv/install.sh | sh
uvx macos-mcp serve
```

Du solltest sehen, wie der Prozess startet und wartet. Damit der Host ihn erreicht, servierst du ihn über Streamable HTTP auf dem Loopback des Gasts:

```bash
uvx macos-mcp serve --transport streamable-http --host localhost --port 8000
```

Lass ihn auf `localhost` und erreich ihn über einen SSH-Tunnel vom Host, statt Port 8000 ins Netzwerk zu hängen:

```bash
ssh -N -L 8000:localhost:8000 testuser@<vm-ip>
```

Prüf dann auf dem Host den Endpunkt. Bei Windows-MCP hat `curl -v http://<ip>:8000/mcp` `400 Bad Request: Missing session ID` geliefert, was zeigte, dass der Endpunkt erreichbar war. Ich erwarte bei einem Streamable-HTTP-MCP-Endpunkt eine ähnliche 4xx-Antwort, die genaue Antwort von `macos-mcp` habe ich aber noch nicht gesehen.

```bash
curl -v http://localhost:8000/mcp
```

## Accessibility und Screen Recording einmal in der GUI freigeben

Das ist die eigentliche Falle. macOS lässt ein Skript diese beiden Rechte nicht vergeben, also erteilst du sie einmal über den grafischen Desktop des Gasts.

Öffne das VM-Fenster in UTM (oder teile den Bildschirm), geh dann zu System Settings > Privacy & Security und aktiviere:

- **Accessibility** für die App, die den Server startet (Terminal, wenn du ihn von dort startest, dazu Python und uv laut Upstream-README).
- **Screen Recording** für dieselbe App.

Starte das Terminal nach der Freigabe neu. Laut Upstream fragt `macos-mcp` ab v0.3.10 beim Start nach der Accessibility-Zustimmung, der Dialog erscheint also in der GUI des Gasts und nicht in deiner SSH-Sitzung.

Warum das für den Headless-Betrieb nervt: TCC-Freigaben liegen in einer geschützten Datenbank. Enterprise-Tools können manche Rechte über ein Management-Profil vorab genehmigen, aber nach den Quellen, die ich gefunden habe, lässt sich Screen Recording so im Allgemeinen nicht still freigeben und braucht die Zustimmung des Nutzers. Eine einfache VM ohne Geräteverwaltung hat diesen Weg nicht. Einen unterstützten Kommandozeilenweg für eines der beiden Rechte habe ich nicht gefunden, plane also pro VM-Image einen manuellen Durchgang ein. `tccutil reset` löscht Freigaben nur, es fügt keine hinzu.

Sind die Rechte erteilt, mach einen Snapshot oder Klon der VM, damit du das nie wiederholen musst. Im nächsten Beitrag geht es um [Golden Images über Hypervisoren hinweg](/blogs/virtual-machine-mcp-server-macos-test-automation).

## Die VM snapshotten oder klonen

Mach den Snapshot, nachdem die Rechte erteilt sind und der Gast im Leerlauf ist. Laut UTM-Docs zu macOS-Gästen gibt es Snapshots und Disposable Mode erst ab macOS 27. Auf früheren Hosts klonst du die VM stattdessen über das VM-Menü von UTM. Nutz den Klon für die Läufe und behalt das Original als Golden Copy.

## Einen macOS-App-Test vom Host-Agenten aus fahren

Registrier den getunnelten Endpunkt in deinem Host-Client und benenn ihn nach dem, was er steuert. Meiner für Windows heißt `windows-vm`, hier nimmst du `macos-vm`.

```bash
claude mcp add --transport http macos-vm http://localhost:8000/mcp
```

Das Flag `--transport http` ist der Standardweg von Claude Code, einen HTTP-MCP-Server hinzuzufügen. Die URL ist der Tunnel von oben. Gib dem Agenten dann einen klar umrissenen Test:

```text
Use only the macos-vm MCP server. Do not touch my host machine.
1. Take a screenshot and list open windows.
2. Open MyApp from /Applications.
3. Create a project named "UTM macOS test", enter sample data and save it.
4. Confirm the success message appears. Take a screenshot as evidence.
5. Report PASS or FAIL per step, with the screenshot description.
Stop and report if you hit a password or system dialog.
```

Du solltest sehen, wie die App im VM-Fenster aufgeht, während dein Host unberührt bleibt. Willst du den Lauf als Video haben: [Subclip](subclip:inline-test-recording) ist ein KI-Videoeditor, der MCP-Server anbinden kann und eine macOS-App hat. So wird aus einer Aufnahme des UTM-Fensters ein kurzer Clip vom fehlgeschlagenen Schritt.

## Fehlerbehebung

| Fehler oder Symptom | Ursache | Lösung |
|---|---|---|
| Keine Option "Virtualization" oder "macOS 12+" in UTM | Host ist kein Apple Silicon oder zu alt | Laut UTM-Docs: Apple-Silicon-Mac mit macOS 12+ nutzen |
| Dritte macOS-VM startet nicht | Zwei-VM-Limit im Virtualization Framework | Erst eine andere macOS-VM stoppen |
| `ssh: connect to host ... port 22: Connection refused` | Remote Login ist aus | Im Gast unter Sharing aktivieren |
| `Permission denied (publickey,...)` | Nutzer nicht zugelassen oder Key nicht kopiert | Nutzer unter Remote Login zulassen, `ssh-copy-id` ausführen |
| Screenshot leer | Screen Recording im Gast nicht freigegeben | In der GUI des Gasts freigeben, Terminal neu starten |
| Klicks bewirken nichts | Accessibility nicht freigegeben | Für Terminal, Python und uv freigeben |
| Rechteprüfung schlägt grundlos fehl | Der Elternprozess hat schon Zugriff | `MACOS_MCP_SKIP_PERMISSION_CHECK=1` (README) |
| `curl: (7) Failed to connect to localhost port 8000` | Tunnel oder Server läuft nicht | Erst den Server starten, dann den `ssh -L`-Tunnel |
| Snapshots fehlen | UTM unterstützt sie erst ab macOS 27 | Stattdessen die VM klonen |

## Sicherheit

Die VM ist die Sicherheitsgrenze, also lass sie eine bleiben. Ein Agent mit Accessibility und Screen Recording steuert alles in diesem Gast.

- Mach vor jedem Lauf einen Snapshot oder Klon und wirf ihn danach weg.
- Nimm einen lokalen Wegwerf-Nutzer. Melde dich nicht mit deiner Apple ID an und füg keine echten Accounts hinzu.
- Gib den MCP-Port nie frei. Bind im Gast an `localhost` und nutz einen SSH-Tunnel.
- Mounte keine Host-Ordner und teil die Zwischenablage nicht, wenn der Test sie nicht braucht.
- Beschränk Remote Login auf den Test-Nutzer, mit Key-Authentifizierung.
- Sag dem Agenten, dass er bei Passwort- und Authentifizierungsdialogen stoppen soll. Diese Server können sie ohnehin nicht bedienen.

## Häufige Fragen

### Kann ich auf Apple Silicon eine macOS-VM in UTM betreiben?
Ja. Wähl im Assistenten für neue VMs Virtualization und macOS 12+. UTM kann das neueste IPSW für dich herunterladen. Der Host muss Apple Silicon sein.

### Wie viele macOS-VMs laufen gleichzeitig?
Zwei. Apples Lizenz erlaubt zwei zusätzliche Kopien pro Mac für Entwicklung und Tests, und laut einem Apple-DTS-Ingenieur in den Developer-Foren setzt das Virtualization Framework eine harte Grenze bei zwei.

### Kann ich Accessibility und Screen Recording per SSH freigeben?
Einen unterstützten Weg habe ich nicht gefunden. Gib sie einmal in der GUI des Gasts unter Privacy & Security frei und mach dann einen Snapshot oder Klon der VM, damit die Freigaben erhalten bleiben.

### Unterstützt UTM Snapshots für macOS-Gäste?
Laut UTM-Docs brauchen Snapshots und Disposable Mode für macOS-Gäste macOS 27 oder neuer. Auf früheren Versionen kannst du stattdessen eine VM klonen.

### Soll ich den MCP-Port im Netzwerk der VM freigeben?
Nein. Lass den Server im Gast auf `localhost` laufen und tunnel mit `ssh -L`. Wer den Port erreicht, kann die VM steuern.

## Nächste Schritte

Probier denselben Ablauf mit anderen Gästen aus: [Windows](/blogs/utm-mcp-server-windows-test-automation) und [Linux](/blogs/utm-mcp-server-linux-test-automation). Für die Host-Seite schau dir an, [wie du einen macOS-MCP-Server einrichtest](/blogs/macos-mcp-server-computer-use). Wenn du deinen eigenen Beitrag veröffentlichst, trackt [Rankizz](rankizz:inline-guide-tracking), ob er für "utm macos vm" rankt und von KI-Suchen zitiert wird.
