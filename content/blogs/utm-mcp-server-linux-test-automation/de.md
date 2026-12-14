---
title: UTM MCP Server für Linux-Tests: GUI-Apps in einer Ubuntu-VM automatisch testen
seoTitle: UTM MCP Server: Linux-Apps auf dem Mac testen
description: Ubuntu-ARM64-VM in UTM auf Apple Silicon starten, einen MCP-Server für die Desktop-Steuerung einrichten und eine Linux-GUI-App per Mac-Agent testen lassen.
category: VM-Testautomatisierung
publishedAt: 2026-11-18T01:32:37+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 3
readTime: 11 min
primaryKeyword: utm mcp server
keywords: [utm mcp, utm ubuntu vm, utm linux gast, ubuntu auf apple silicon, utmctl snapshot, linux vm testautomatisierung mac]
related: [linux-mcp-server-ubuntu-desktop-control, ssh-into-linux-vm-from-mac, utm-mcp-server-windows-test-automation, utm-mcp-server-macos-test-automation]
subclipBlurb: Subclip ist ein KI-Videoeditor, der MCP-Server anbinden kann. So schneidest du aus der Bildschirmaufnahme eines fehlgeschlagenen UTM-Testlaufs einen kurzen Clip für den Bugreport.
rankizzBlurb: Rankizz zeigt dir, ob deine UTM- und MCP-Anleitungen ranken und in KI-Suchen zitiert werden, mit Web-App, REST-API und MCP.
---

Nach dieser Anleitung kannst du auf einem Apple-Silicon-Mac einen Ubuntu-Gast in UTM starten, darin einen MCP-Server für die Desktop-Steuerung laufen lassen und einen Agenten auf dem Mac deine Linux-GUI-App öffnen, einen Ablauf durchklicken und Pass oder Fail melden lassen. Der Text gilt speziell für UTM. Die allgemeine Server-Installation und die Liste der Linux-MCP-Optionen findest du zuerst in [der Anleitung zum Linux-MCP-Server](/blogs/linux-mcp-server-ubuntu-desktop-control). Für andere Hypervisor schau in [die Anleitung zu virtuellen Maschinen](/blogs/virtual-machine-mcp-server-linux-test-automation).

Das hier ist eine recherchierte Anleitung, keine Erfahrungsgeschichte. Die Befehle stammen aus der UTM-Doku und dem README von `computer-use-linux`, geprüft am 17.11.2026. Das Linux-Setup habe ich noch nicht selbst durchlaufen. Die Windows-Variante dagegen schon: ein Windows-11-ARM64-Gast in UTM mit Shared Network (eine `192.168.x.x`-Adresse) und `windows-mcp` auf Port 8000. Der Linux-Ablauf unten folgt demselben Muster.

![Diagramm: Auf dem Mac geht der Eintrag linux-vm in Claude Code mit Bearer-Token durch einen ssh -N -L Tunnel auf Port 5200. In UTM, mit QEMU-Backend und Shared Network, landet er bei computer-use-linux, das auf 127.0.0.1:5200 lauscht. Der Server steuert MyApp in der Sitzung Ubuntu on Xorg, darunter die Gast-Tools und Ubuntu 24.04 ARM64. Nach jedem Lauf stellt utmctl den Snapshot clean-mcp-ready wieder her.](https://cdn.prosamik.com/blogs/utm-mcp-server-linux-test-automation/utm-ubuntu-guest-mcp-stack-diagram-20261214.webp)

## Die kurze Antwort

1. Erstelle in UTM eine Ubuntu-24.04-ARM64-VM mit Shared Network.
2. Installiere `spice-vdagent`, `openssh-server`, `xdotool`, `wmctrl` und `x11-utils`.
3. Melde dich mit "Ubuntu on Xorg" an.
4. Installiere `@agent-sh/computer-use-linux` und starte `computer-use-linux mcp --listen 127.0.0.1:5200` mit einem Token.
5. Mach mit `utmctl` einen Snapshot der VM.
6. Öffne vom Mac aus den Tunnel mit `ssh -N -L 5200:127.0.0.1:5200 user@VM_IP` und richte deinen Client auf `http://127.0.0.1:5200/mcp`.

## Was du vor dem Anlegen der VM entscheiden solltest

Auf Apple Silicon nimmst du ein ARM64-Ubuntu-Image und virtualisierst es, statt x86 zu emulieren. Emulation geht in UTM, ist aber deutlich langsamer, und ein GUI-Testlauf ist schon langsam genug. Ist deine App nur für x86 gebaut, teste zuerst den ARM64-Build.

UTM hat zwei Backends. Der Vergleich nach UTM-Doku und Berichten aus der Community:

| Backend | Gut für | Haken |
|---|---|---|
| QEMU | Display-Optionen, SPICE-Tools, USB, größter Funktionsumfang | Etwas mehr Setup |
| Apple Virtualization | Einfaches Setup, fast native Geschwindigkeit | Von UTM als experimentell markiert; QEMU-spezifische Geräteeinstellungen greifen nicht |

Ich würde mit QEMU anfangen. Laut UTMs Seite zu Linux-Gästen aktiviert der SPICE-Agent unter QEMU die dynamische Auflösung und auf beiden Backends die gemeinsame Zwischenablage. Ein Benchmark, den ich gefunden habe, zeigte bei Ubuntu-Boot und CPU ähnliche Werte auf beiden Backends, allerdings aus einem einzigen Labor. Nimm das nur als Hinweis.

Die ISOs für Ubuntu Desktop ARM64 unterscheiden sich je nach Release. Findest du keine für dein Release, nimmst du üblicherweise die ARM64-Server-ISO und dazu `sudo apt install xfce4`. Ob es die aktuelle Desktop-ARM64-ISO für jedes Release gibt, habe ich nicht geprüft.

## Schritt 1: Die Ubuntu-VM anlegen

Leg die VM in UTM an, binde die ARM64-ISO ein, gib ihr mindestens 4 GB RAM und 40 GB Platte und schließe den Installer ab. Nimm einen Wegwerf-Benutzernamen wie `testuser`. Unter Network lässt du den Modus auf Shared Network.

Laut UTMs Netzwerkseite kann der Host beim Shared Network den Traffic direkt routen, sodass Gast und Host sich gegenseitig erreichen. UTM empfiehlt das für neue VMs. Einen IP-Bereich nennt die Seite nicht. In der Praxis landet der Gast auf `192.168.x.x`, im selben Bereich wie meine Windows-VM.

## Schritt 2: Gast-Tools installieren

Installiere im Gast den SPICE-Agent und den SSH-Server:

```bash
sudo apt update
sudo apt install -y spice-vdagent qemu-guest-agent openssh-server
```

`spice-vdagent` nennt UTM für die gemeinsame Zwischenablage. `qemu-guest-agent` bringt Zeitsync und Scripting-Unterstützung, und `utmctl exec` braucht einen Gast-Agent. Starte danach einmal neu. Teste die Zwischenablage, indem du auf dem Mac Text kopierst und im Gast einfügst.

## Schritt 3: Beim Login "Ubuntu on Xorg" wählen

Melde dich ab, klick auf deinen Benutzernamen, dann auf das Zahnrad und wähle "Ubuntu on Xorg". Danach prüfst du:

```bash
echo $XDG_SESSION_TYPE   # expect: x11
echo $DISPLAY            # expect: :0 or similar
```

Ab Ubuntu 25.10 gibt es die GNOME-Xorg-Session nicht mehr, das Zahnrad-Menü bietet sie dann nicht an. Nimm Ubuntu 24.04 LTS oder installiere XFCE und wähle diese Session.

## Schritt 4: Die IP der VM finden

Im Gast oder vom Mac aus mit `utmctl`:

```bash
ip -br addr
utmctl ip-address "Ubuntu"
```

Du solltest eine Adresse wie `192.168.x.x/24` sehen. UTMs Doku listet `ip-address`, zeigt aber keine Beispielausgabe, also gleich die Ausgabe mit `ip -br addr` ab. Die Adresse kann sich nach einem Neustart ändern, reserviere sie also oder prüf sie erneut.

## Schritt 5: MCP-Server installieren und starten

```bash
sudo apt install -y xdotool wmctrl x11-utils nodejs npm
sudo npm install -g @agent-sh/computer-use-linux
computer-use-linux setup
computer-use-linux doctor | jq .readiness
```

Starte ihn in einem Terminal innerhalb der Desktop-Session, mit einer Token-Datei:

```bash
openssl rand -hex 32 > ~/.cul-token && chmod 600 ~/.cul-token
COMPUTER_USE_LINUX_MCP_TOKEN_FILE=$HOME/.cul-token computer-use-linux mcp --listen 127.0.0.1:5200
```

Laut README ist der Endpunkt `/mcp`, und ein Client ohne Bearer-Token bekommt 401. Ich binde an Loopback und tunnele, statt `0.0.0.0` zu nehmen, weil der Port nur Klartext-HTTP spricht. Bindest du doch an die VM-Adresse, verlangt das README `--allowed-host` für jeden Client-Namen.

## Schritt 6: Vor dem Test einen Snapshot machen

UTMs Scripting-Doku beschreibt diese `utmctl`-Befehle:

```bash
utmctl snapshot create "Ubuntu" --name "clean-mcp-ready"
utmctl snapshot list "Ubuntu" --json
utmctl snapshot restore "Ubuntu" --snapshot "clean-mcp-ready"
```

Mach den Snapshot, sobald der Server läuft und bevor der Agent irgendetwas anfasst. Nach jedem Lauf stellst du ihn wieder her. Fehlt in deiner UTM-Version `utmctl snapshot`, nutze die Snapshot-Funktion im UTM-Fenster oder klone die VM. Die Snapshot-Unterstützung unterscheidet sich je nach Backend, das habe ich nicht geprüft. Teste also eine Wiederherstellung, bevor du dich darauf verlässt.

## Schritt 7: Vom Mac aus verbinden

Öffne den Tunnel vom Mac aus. Wie SSH eingerichtet wird, steht in [SSH vom Mac in eine Linux-VM](/blogs/ssh-into-linux-vm-from-mac).

```bash
ssh -N -L 5200:127.0.0.1:5200 <user>@<vm-ip>
curl -i http://127.0.0.1:5200/mcp
```

Du solltest `401` sehen. Bei meinem Windows-Setup war der entsprechende Beweis `400 Bad Request: Missing session ID`. Dann trägst du den Client ein, benannt `linux-vm`:

```bash
claude mcp add --transport http linux-vm http://127.0.0.1:5200/mcp --header "Authorization: Bearer YOUR_TOKEN"
```

## Schritt 8: Einen Test für eine Linux-GUI-App laufen lassen

Installiere zuerst deine App im Gast. Dann fügst du diesen Prompt ein:

```text
Using the linux-vm MCP server, test MyApp:
1. Call get_app_state, then launch MyApp.
2. Wait for its main window with list_windows.
3. Create a new project named "mcp-smoke".
4. Click Save and wait for the success message.
5. Take a screenshot after each step.
6. Report PASS or FAIL per step, with the screenshot taken at the failing step.
Do not open a browser, change settings, or touch files outside the project folder.
```

Lass ihn dreimal laufen und stell zwischen den Läufen den Snapshot wieder her. Weichen die Ergebnisse voneinander ab, ist der Test flaky, nicht der Agent.

Als Beleg kannst du [Subclip](subclip:inline-test-run-clip) nehmen: Der KI-Editor kann MCP-Server anbinden, und damit lässt sich ein fehlgeschlagener Lauf gut zu einem kurzen Clip zuschneiden.

## Fehlersuche

| Symptom | Ursache | Lösung |
|---|---|---|
| `ssh: connect to host <vm-ip> port 22: Connection refused` | Der `ssh`-Dienst ist nicht installiert oder läuft nicht | `sudo apt install openssh-server`, dann `sudo systemctl enable --now ssh` |
| `ssh: connect to host ... Operation timed out` | Falsche IP oder die VM ist pausiert | `ip -br addr` im Gast noch einmal ausführen |
| Zwischenablage synchronisiert nicht | `spice-vdagent` fehlt oder läuft nicht | Installieren und neu starten |
| Auflösung bleibt klein | Dynamische Auflösung braucht den SPICE-Agent unter QEMU | `spice-vdagent` installieren; eine GPU-beschleunigte Display-Karte probieren |
| Kein "Ubuntu on Xorg" im Zahnrad-Menü | Ubuntu 25.10+ hat die GNOME-Xorg-Session entfernt | 24.04 LTS oder XFCE nehmen |
| `utmctl exec` schlägt fehl | Kein Gast-Agent | `qemu-guest-agent` installieren |
| `401` von curl | Kein Bearer-Token | Erwartet; der Client muss ihn mitschicken |
| Desktop wird schlecht dargestellt | Vulkan wird für den Linux-Desktop in UTM nicht unterstützt | Laut UTM-Doku den VirGL-Treiber nehmen |

## Sicherheit

Der Agent kann auf dem Gast-Desktop klicken, tippen und alles lesen. Die VM ist die Sandbox, also lass sie auch eine bleiben.

- Mach zuerst einen Snapshot und stell ihn nach jedem Lauf wieder her.
- Nimm einen Wegwerf-Benutzer. Lege keine SSH-Keys, Browser-Sessions oder Tokens im Gast ab.
- Aktiviere `COMPUTER_USE_LINUX_ENABLE_SHELL` nicht. Es läuft mit den vollen Rechten des Server-Benutzers, und der HTTP-Modus startet damit gar nicht erst.
- Lass den Server im Gast auf Loopback lauschen und tunnele hinein. Leite den Port nie an deinen Router oder dein LAN weiter.
- Geteilte Ordner und die Zwischenablage-Synchronisierung weichen die Grenze auf. Schalte geteilte Verzeichnisse ab, die du nicht brauchst.

## Häufige Fragen

### Hat UTM einen MCP-Server?
UTM selbst bringt keinen mit. Du lässt einen MCP-Server für die Desktop-Steuerung wie `computer-use-linux` im Linux-Gast laufen und verbindest dich vom Mac aus. `utmctl` übernimmt auf dem Host Start, Stopp und Snapshots.

### Soll ich für Ubuntu QEMU oder Apple Virtualization nehmen?
Fang mit QEMU an, wegen der SPICE-Tools und der Display-Optionen. Apple Virtualization ist einfacher und schnell, wird von UTM aber als experimentell markiert, und QEMU-spezifische Einstellungen greifen dort nicht.

### Welche IP bekommt die Ubuntu-VM?
Im Shared Network ist es normalerweise `192.168.x.x`. Bestätige sie mit `ip -br addr` im Gast oder mit `utmctl ip-address`.

### Kann ich x86-Linux-Apps auf einem Apple-Silicon-Mac laufen lassen?
UTM kann x86 emulieren, das ist aber langsamer. Nimm lieber einen ARM64-Gast und einen ARM64-Build deiner App.

### Wie setze ich die VM zwischen Testläufen zurück?
Leg einen Snapshot oder Klon an und stell ihn mit `utmctl snapshot restore` wieder her. Teste eine Wiederherstellung, bevor du dich darauf verlässt.

## Nächste Schritte

Lies [die Anleitung zum Linux-MCP-Server](/blogs/linux-mcp-server-ubuntu-desktop-control) für die Server-Optionen und [die Anleitung zu virtuellen Maschinen](/blogs/virtual-machine-mcp-server-linux-test-automation) fürs Testdesign. Denselben Ablauf für Windows findest du unter [UTM MCP Server für Windows-Testautomatisierung](/blogs/utm-mcp-server-windows-test-automation), für macOS unter [UTM MCP Server für macOS-Testautomatisierung](/blogs/utm-mcp-server-macos-test-automation).

Ob so eine Anleitung rankt und in KI-Antworten zitiert wird, siehst du mit [Rankizz](rankizz:inline-guide-tracking): Es trackt Keywords und Zitate in KI-Suchen.
