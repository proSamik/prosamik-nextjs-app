---
title: Linux-MCP-Server einrichten: Ubuntu-Desktop per KI-Agent steuern
seoTitle: Linux-MCP-Server für Ubuntu-Desktop einrichten
description: Installier einen MCP-Server für die Linux-Desktop-Steuerung unter Ubuntu, vergleich die Optionen, nimm X11 statt Wayland und erreich ihn vom Mac per SSH-Tunnel.
category: MCP-Server
publishedAt: 2026-11-18T01:34:40+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 5
readTime: 11 min
primaryKeyword: linux mcp server
keywords: [linux mcp, ubuntu mcp server, mcp server für linux desktop, computer use linux, linux computer use mcp, xdotool mcp]
related: [utm-mcp-server-linux-test-automation, ssh-into-linux-vm-from-mac, windows-mcp-server-for-mac-utm-vm, macos-mcp-server-computer-use]
subclipBlurb: Subclip ist ein KI-Videoeditor, der MCP-Server anbinden kann. So schneidest du für einen Bugreport oder eine Demo einen klaren Clip, in dem ein Agent deinen Linux-Desktop bedient.
rankizzBlurb: Rankizz trackt Keyword-Rankings und Zitate in der KI-Suche per Web-App, REST-API und MCP. So prüfst du, ob ein Guide wie dieser überhaupt gefunden wird.
---

Am Ende dieses Guides läuft auf deinem Ubuntu-Desktop ein MCP-Server, über den ein KI-Agent Screenshots machen, den Accessibility-Tree lesen, klicken, tippen und Fenster fokussieren kann. Außerdem weißt du, wie du ihn sicher von einem Mac aus erreichst. Der Guide ist für alle, die mit einem Agenten schon Windows oder macOS steuern und jetzt die Linux-Variante wollen.

Kurz zur Ehrlichkeit: Das hier ist ein recherchierter Setup-Guide. Die Befehle stammen aus den Upstream-READMEs und Docs, geprüft am 2026-11-17. Genau dieses Linux-Setup habe ich noch nicht selbst durchgespielt. Die Windows-Version habe ich dagegen laufen lassen (ein Windows-11-ARM64-Gast in UTM, `windows-mcp` per HTTP auf Port 8000), und die Linux-Variante hat dieselbe Form: Agent auf dem Mac, MCP-Server in der Maschine, die du steuern willst. Wo ich etwas upstream nicht prüfen konnte, sage ich das dazu.

![Diagramm: Auf dem Mac hat Claude Code einen Eintrag linux-vm für http://127.0.0.1:5200/mcp mit Bearer-Token. Ein Tunnel ssh -N -L 5200 erreicht computer-use-linux mcp --listen 127.0.0.1:5200, gestartet in der Desktop-Sitzung von Ubuntu on Xorg. Der Server liest den AT-SPI-Accessibility-Baum und nutzt xdotool, wmctrl und xprop für Eingaben und Fenster, um in Desktop-Apps Screenshots zu machen, zu klicken und zu tippen. Eine Anfrage ohne Token bekommt 401, das beweist, dass der Tunnel steht. Wayland braucht mehr Setup, also mit X11 anfangen.](https://cdn.prosamik.com/blogs/linux-mcp-server-ubuntu-desktop-control/linux-mcp-server-ssh-tunnel-x11-diagram-20261214.webp)

## Quick answer

Der kürzeste dokumentierte Weg ist `computer-use-linux` auf einer Ubuntu-X11-Session, die auf localhost lauscht und über einen SSH-Tunnel erreicht wird.

1. Melde dich unter Ubuntu 24.04 mit "Ubuntu on Xorg" an (oder nutze XFCE).
2. `sudo apt install -y xdotool wmctrl x11-utils nodejs npm`
3. `sudo npm install -g @agent-sh/computer-use-linux`
4. Leg eine Token-Datei an und starte `computer-use-linux mcp --listen 127.0.0.1:5200` in der Desktop-Session.
5. Auf dem Mac: `ssh -N -L 5200:127.0.0.1:5200 user@UBUNTU_IP`
6. Trag `http://127.0.0.1:5200/mcp` mit einem Bearer-Token in deinen MCP-Client ein.

## Was ein MCP-Server für die Linux-Desktop-Steuerung ist

Ein MCP-Server für die Desktop-Steuerung gibt einem Agenten dieselben Eingaben, die ein Mensch hat: Bildschirm, Maus, Tastatur und Fenster. Das ist etwas anderes als ein Shell- oder SSH-MCP-Server, der zwar Befehle ausführt, aber keine GUI-App sehen oder anklicken kann. Willst du eine Linux-GUI-Anwendung testen, brauchst du die erste Sorte. Zum Installieren von Paketen und Lesen von Logs reicht die zweite, und du kannst beide kombinieren.

Die meisten Linux-Server bauen auf drei Schichten auf. AT-SPI liefert einen strukturierten Baum aus Buttons und Feldern. X11-Tools wie `xdotool` und `wmctrl` schicken Eingaben und verwalten Fenster. Ein Screenshot-Pfad holt die Pixel.

## Die echten Optionen

Ich habe jede davon gegen ihre Upstream-Seite geprüft. Die Spalte Transport ist wichtig, weil dein Agent auf einer anderen Maschine läuft.

| Server | Linux-Support | Transport | Hinweise |
|---|---|---|---|
| [computer-use-linux](https://github.com/agent-sh/computer-use-linux) (agent-sh) | GNOME, KDE, Hyprland, niri, COSMIC, i3, Sway, generisches X11 | stdio standardmäßig; HTTP mit `--listen` | Rust, MIT, auf npm und crates.io. X11 funktioniert, ist aber nicht das Hauptziel |
| [Hybrid Computer Use](https://github.com/microsoft/Hybrid-Computer-Use) (Microsoft) | Linux X11 über AT-SPI2, X11, XTest; außerdem macOS und Windows | nur stdio (dokumentiert) | MIT. Das Linux-Binary baust du aus dem Go-Quellcode. Das README warnt, eine Wegwerf-VM zu nutzen |
| gui-user (Yaskawa-Global) | X11 über AT-SPI2 und xdotool | nicht geprüft | Bei Glama gelistet; von mir nicht verifiziert |
| desktop-mcp | Das gleichnamige PyPI-Paket scheint nur für Windows zu sein | n/a | Einen Linux-Build konnte ich nicht bestätigen, deshalb habe ich es weggelassen |

Falls dir `desktop-mcp` oder `linux-computer-use` in anderen Roundups begegnet sind: Behandle sie als unverifiziert. Ich habe keine Upstream-Seiten gefunden, die ich für einen Linux-Desktop bestätigen konnte.

## Nimm zuerst X11, nicht Wayland

X11 ist der leichte erste Weg, weil `xdotool`, `wmctrl` und XTest klicken und tippen können, ohne um Erlaubnis zu fragen. Unter Wayland darf eine App standardmäßig keine Eingaben in andere Fenster einschleusen. `computer-use-linux` löst das über `/dev/uinput`, das RemoteDesktop-Portal oder eine GNOME-Shell-Extension. Das heißt mehr Setup und ein Ab- und Wiederanmelden.

Einen Haken gibt es. Ubuntu 25.10 und neuer haben die GNOME-Xorg-Session entfernt, deshalb gibt es beim Login keinen Eintrag "Ubuntu on Xorg" mehr. Ubuntu 22.04 und 24.04 sind nicht betroffen. Bist du auf einer neueren Version, installier Xubuntu oder füg XFCE hinzu (`sudo apt install xfce4`) und wähl diese Session.

## Schritt 1: Eine X11-Desktop-Session bekommen

Du brauchst eine angemeldete grafische Session, nicht nur eine Shell. Melde dich unter Ubuntu 24.04 ab, klick auf deinen Namen, dann auf das Zahnrad und wähl "Ubuntu on Xorg". Prüf es so:

```bash
echo $XDG_SESSION_TYPE
echo $DISPLAY
```

Du solltest `x11` und etwas wie `:0` sehen. Steht da `wayland`, bist du in der falschen Session.

Auf einer Headless-Kiste gibt es noch keine Session. Wie das mit XFCE, xrdp oder einem virtuellen Display geht, steht in [der Anleitung zum Virtual-Machine-MCP-Server](/blogs/virtual-machine-mcp-server-linux-test-automation).

## Schritt 2: Server und X11-Helfer installieren

Installier die Helfer, die das Upstream-README für X11 aufführt (`xdotool` für Eingaben, `wmctrl` und `xprop` für Fenster). `xprop` kommt mit `x11-utils`.

```bash
sudo apt update
sudo apt install -y xdotool wmctrl x11-utils nodejs npm
sudo npm install -g @agent-sh/computer-use-linux
computer-use-linux --help
```

Du solltest eine Liste von Subcommands sehen, darunter `mcp`, `doctor` und `setup`. Die vorgebauten Binaries brauchen glibc 2.28 oder neuer, das haben Ubuntu 22.04 und 24.04. Ob es für jedes Release ein vorgebautes ARM64-Binary gibt, ist unverifiziert. Findet der npm-Install keins, baut `cargo install computer-use-linux` aus dem Quellcode.

Eine frühere Chat-Antwort hatte außerdem `scrot`, `imagemagick` und `zenity` vorgeschlagen. Das README, das ich gelesen habe, führt sie nicht als Pflicht auf, also habe ich sie aus der Basisinstallation gelassen.

## Schritt 3: Den Readiness-Check ausführen

Führ das in der Desktop-Session aus, mit demselben Nutzer, der angemeldet ist:

```bash
computer-use-linux setup
computer-use-linux doctor | jq .readiness
```

Laut Upstream sollten `can_register_mcp_tools`, `can_build_accessibility_tree`, `can_send_development_input` und `can_query_windows` auf `true` stehen und `blockers` leer sein. Der Befehl `doctor` macht keinen Screenshot, deshalb kann ein Screenshot-Pfad als `unverified` erscheinen, bis der Agent zum ersten Mal einen aufnimmt.

## Schritt 4: Den Server starten, damit der Mac ihn erreicht

`computer-use-linux` nutzt standardmäßig stdio. Für einen entfernten Agenten startest du den HTTP-Modus auf Loopback mit einem Token:

```bash
openssl rand -hex 32 > ~/.cul-token && chmod 600 ~/.cul-token
COMPUTER_USE_LINUX_MCP_TOKEN_FILE=$HOME/.cul-token computer-use-linux mcp --listen 127.0.0.1:5200
```

Laut README ist der Endpoint `/mcp`, Clients senden `Authorization: Bearer <token>`, und ein fehlendes oder falsches Token liefert 401. Ein Bind auf eine Nicht-Loopback-Adresse wie `0.0.0.0` braucht zusätzlich `--allowed-host NAME` für jeden Client-Hostnamen. Der HTTP-Modus startet nicht, wenn `COMPUTER_USE_LINUX_ENABLE_SHELL=1` gesetzt ist. Der Port spricht unverschlüsseltes HTTP, also lass ihn auf Loopback und tunnel ihn.

Starte ihn aus einem Terminal in der Desktop-Session. Der Server braucht D-Bus und AT-SPI der Session, und die hat ein nackter SSH-Login nicht.

## Schritt 5: Vom Mac aus erreichen

Es gibt drei Wege. Ich liste sie in der Reihenfolge, in der ich sie probieren würde.

1. **SSH-Tunnel zum HTTP-Server (nur dokumentierte Teile).** Lass den Bind auf `127.0.0.1` und leite den Port weiter. Siehe [SSH in eine Linux-VM vom Mac](/blogs/ssh-into-linux-vm-from-mac).
2. **Direktes HTTP in einem privaten Netz.** Bind auf die VM-Adresse, mit `--allowed-host` und Token. Das entspricht meinem Windows-Setup, wo der Mac `http://<vm-ip>:8000/mcp` erreicht hat.
3. **stdio über SSH oder eine Bridge.** Für reine stdio-Server wie Hybrid Computer Use ist ein Start wie `ssh user@host computer-use-linux mcp` möglich, oder eine Bridge wie `supergateway` oder `mcp-proxy`. Upstream dokumentiert `supergateway` mit `npx -y supergateway --stdio "<cmd>" --outputTransport streamableHttp --port 8000` und dem Endpoint unter `/mcp`. `mcp-proxy` dokumentiert `mcp-proxy --port=8080 -- <cmd>` und bindet standardmäßig an `127.0.0.1`. Ich konnte nicht verifizieren, dass eins von beiden mit einem Desktop-Control-Server funktioniert. Der SSH-stdio-Start ist ebenfalls unverifiziert, und er muss zusätzlich `DISPLAY`, `DBUS_SESSION_BUS_ADDRESS` und `XDG_RUNTIME_DIR` mitgeben.

Für Weg 1 öffnest du den Tunnel auf dem Mac:

```bash
ssh -N -L 5200:127.0.0.1:5200 user@UBUNTU_IP
```

Dann prüf ihn. Eine rohe Anfrage ohne Token sollte abgelehnt werden:

```bash
curl -i http://127.0.0.1:5200/mcp
```

Laut README solltest du `401` sehen. Unter Windows lieferte derselbe Check `400 Bad Request: Missing session ID`. In beiden Fällen heißt ein schneller HTTP-Fehler: Der Mac hat den Server erreicht.

## Schritt 6: Deinen Mac-Agenten verbinden

Mit Claude Code fügst du den Server per HTTP mit dem Token-Header hinzu:

```bash
claude mcp add --transport http linux-vm http://127.0.0.1:5200/mcp --header "Authorization: Bearer $(ssh user@UBUNTU_IP cat .cul-token)"
```

Andere Clients nehmen dieselben zwei Werte, eine URL und einen Bearer-Header. Den Eintrag habe ich `linux-vm` genannt, passend zu meinem `windows-vm`-Eintrag.

## Mit einem Agenten testen

Füg das in den Agenten ein. Führ es nur auf einem Snapshot einer Wegwerf-Maschine aus.

```text
Using the linux-vm MCP server:
1. Call get_app_state and take a screenshot.
2. List open windows.
3. Open the text editor, type "Linux MCP test", and save it as mcp-test.txt on the Desktop.
4. Check the window title shows the file name.
5. Take a final screenshot and report pass or fail with the evidence.
```

Der Server stellt außerdem `list_windows`, `click`, `type_text`, `press_key` und `perform_action` bereit. Beachte: `get_app_state` sollte in jedem Turn zuerst kommen, wie es die Anweisungen des Servers selbst sagen.

## Fehlerbehebung

| Symptom | Ursache | Lösung |
|---|---|---|
| `401` von curl | Kein Bearer-Token | Erwartet. Sende `Authorization: Bearer <token>` vom Client |
| `403` vom Server | Host nicht erlaubt, oder ein `Origin`-Header ist gesetzt | Füg `--allowed-host NAME` hinzu; Browser-Clients werden nicht unterstützt |
| `404 Session not found` | Inaktive Session nach einer Stunde abgelaufen | Die MCP-Session neu initialisieren |
| `doctor` zeigt Blocker | Kein AT-SPI oder D-Bus, oder falsche Session | `computer-use-linux setup` ausführen, aus der Desktop-Session starten |
| Server startet im HTTP-Modus nicht | `COMPUTER_USE_LINUX_ENABLE_SHELL=1` ist gesetzt | Variable entfernen oder stdio nutzen |
| `can_query_windows` false unter GNOME Wayland | Shell-Extension fehlt | `computer-use-linux setup-window-targeting` ausführen, ab- und anmelden oder auf Xorg wechseln |
| Element-Klick wird abgelehnt | Veraltete `snapshot_id` | `get_app_state` erneut aufrufen und die neue ID nutzen |

## Sicherheit

Ein Desktop-Control-Server kann klicken, tippen, Dateien lesen, die auf dem Bildschirm sichtbar sind, und, wenn aktiviert, Shell-Befehle ausführen. Behandle die Maschine als Wegwerf-Kiste.

- Nutz einen Wegwerf-Ubuntu-Nutzer und einen Snapshot oder Klon, auf den du zurückrollen kannst.
- Lass keine SSH-Keys, Browser-Sessions oder API-Tokens darauf liegen.
- Lass `run_shell` aus. Es läuft mit allen Rechten des Server-Nutzers.
- Bind auf `127.0.0.1`, nutz das Bearer-Token und tunnel dich rein. Setz den Port nie dem Internet oder einem Router aus.
- Im README von Microsofts Hybrid Computer Use steht, dass nicht vertrauenswürdige Aufgaben auf einen dedizierten Desktop oder eine Wegwerf-VM gehören.

Willst du einen Lauf für einen Bugreport aufzeichnen: [Subclip](subclip:inline-agent-run-clip) ist ein KI-Videoeditor, der MCP-Server anbinden kann. Praktisch, um aus einer Bildschirmaufnahme des Agenten einen kurzen Clip zu machen.

## Häufige Fragen

### Gibt es einen MCP-Server für Linux?
Ja. `computer-use-linux` und Microsofts Hybrid Computer Use steuern beide einen Linux-Desktop. Es gibt auch Shell- und SSH-MCP-Server, aber die können keine GUI sehen oder anklicken.

### Funktioniert ein Linux-MCP-Server unter Wayland?
`computer-use-linux` unterstützt mehrere Wayland-Desktops, aber die Eingaben laufen über `/dev/uinput`, ein Portal oder eine GNOME-Shell-Extension. X11 braucht weniger Setup, also fang dort an.

### Kann ein Mac-Agent einen MCP-Server nutzen, der nur stdio unterstützt?
Ja, im Prinzip: indem du ihn über SSH startest oder mit einer stdio-zu-HTTP-Bridge umhüllst. Diesen Weg habe ich für einen Desktop-Control-Server nicht verifiziert. `computer-use-linux` umgeht das Problem mit dem eigenen HTTP-Modus über `--listen`.

### Was nehme ich, computer-use-linux oder Hybrid Computer Use?
Nimm `computer-use-linux`, wenn du eine Paketinstallation und einen HTTP-Modus für den Fernzugriff willst. Nimm Hybrid Computer Use, wenn du einen MCP-Server für Linux, macOS und Windows willst und für lokales stdio gern aus dem Quellcode baust.

### Brauche ich eine VM?
Nein. Ein eigener Ubuntu-Rechner reicht, solange er eine grafische Session hat. Eine VM macht Snapshots nur einfacher.

## Nächste Schritte

Ist deine Linux-Maschine ein UTM-Gast, folg [der UTM-Anleitung](/blogs/utm-mcp-server-linux-test-automation). Für ein Test-Setup ohne festen Hypervisor lies [die Virtual-Machine-Anleitung](/blogs/virtual-machine-mcp-server-linux-test-automation). Das Windows-Gegenstück ist [Windows MCP server for Mac](/blogs/windows-mcp-server-for-mac-utm-vm), das macOS-Gegenstück [macOS MCP server computer use](/blogs/macos-mcp-server-computer-use).

Wenn du selbst so einen Guide veröffentlichst: [Rankizz](rankizz:inline-guide-tracking) kann tracken, ob er rankt und in der KI-Suche zitiert wird.
