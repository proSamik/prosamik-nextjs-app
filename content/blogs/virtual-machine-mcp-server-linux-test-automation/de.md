---
title: Virtual-Machine-MCP-Server für Linux-Testautomatisierung einrichten
seoTitle: Linux-Tests mit einem Virtual-Machine-MCP-Server
description: Hypervisor oder eigener Ubuntu-Rechner, dazu ein Desktop: So planst du agentengesteuerte Linux-GUI-Tests mit Belegen, Golden Images und Flake-Kontrolle.
category: VM-Testautomatisierung
publishedAt: 2026-11-18T01:32:22+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 9
readTime: 12 min
primaryKeyword: virtual machine mcp server
keywords: [vm mcp server, linux testautomatisierung agent, xvfb mcp, headless ubuntu desktop, golden image vm test, ubuntu rechner mcp]
related: [utm-mcp-server-linux-test-automation, linux-mcp-server-ubuntu-desktop-control, virtual-machine-mcp-server-windows-test-automation, virtual-machine-mcp-server-macos-test-automation]
subclipBlurb: Subclip ist ein KI-Videoeditor, der MCP-Server anbinden kann. So werden aus Aufnahmen deiner Testläufe kurze Clips, die du an fehlgeschlagene CI-Meldungen hängen kannst.
rankizzBlurb: Rankizz recherchiert Keywords und trackt Rankings und Zitierungen in KI-Suchen über Web-App, REST-API und MCP. So siehst du, ob deine Testautomatisierungs-Guides gefunden werden.
---

Dieser Guide zeigt dir, wie du einen Linux-Rechner, virtuell oder physisch, so einrichtest, dass ein KI-Agent ihn über einen Desktop-Control-MCP-Server testen kann. Außerdem erfährst du, wie du Tests baust, die zweimal dasselbe Ergebnis liefern. Der Guide ist unabhängig vom Hypervisor. Für UTM-spezifische Schritte lies [den UTM-Guide](/blogs/utm-mcp-server-linux-test-automation). Wie du den Server selbst installierst, steht im [Guide zum Linux-MCP-Server](/blogs/linux-mcp-server-ubuntu-desktop-control).

Das ist ein recherchierter Guide, geprüft gegen die Upstream-Doku am 2026-11-17. Dieses Linux-Setup habe ich noch nicht selbst ausgeführt. Das Windows-Pendant dagegen schon (ein UTM-Windows-11-ARM64-Gast im Shared Network (eine `192.168.x.x`-Adresse), `windows-mcp` auf Port 8000), und die Architektur unten ist dieselbe.

![Diagramm: Egal welches Ziel, ob VM, eigene Ubuntu-Kiste oder Cloud-Instanz, prüf zuerst, ob $DISPLAY gesetzt ist. Wenn ja, nimm die vorhandene X11-Sitzung. Wenn nein, installier XFCE mit xrdp, oder probier Xvfb mit Window Manager und dbus-run-session. computer-use-linux läuft in dieser Sitzung auf 127.0.0.1:5200 mit Token, und der Agent auf dem Mac erreicht ihn über einen SSH-Tunnel.](https://cdn.prosamik.com/blogs/virtual-machine-mcp-server-linux-test-automation/linux-mcp-target-desktop-choice-diagram-20261214.webp)

## Die kurze Antwort

1. Such dir ein Ziel aus: eine VM auf dem Mac oder einen eigenen Ubuntu-Rechner.
2. Stell sicher, dass dort eine X11-Desktop-Session läuft. Auf einem Headless-Rechner installierst du XFCE mit xrdp oder nimmst ein virtuelles Display.
3. Installier einen Desktop-Control-MCP-Server (`computer-use-linux`), gebunden an Loopback und mit Token geschützt.
4. Erreich ihn vom Mac aus über einen SSH-Tunnel.
5. Mach einen Snapshot oder ein Image vom sauberen Zustand, lass den Agent-Test laufen, sammle Screenshots und stell den Zustand wieder her.

## So greifen die Teile ineinander

Der Agent bleibt auf dem Mac. Der MCP-Server läuft auf dem Linux-Rechner, innerhalb der grafischen Session, die er steuert. Der Agent spricht per HTTP mit ihm, meist durch einen Tunnel.

```text
Mac (agent, MCP client)
   |  SSH tunnel, 127.0.0.1:5200
Linux target (VM or dedicated box)
   |  computer-use-linux mcp --listen 127.0.0.1:5200
X11 desktop session + your app
```

Diesem Aufbau ist egal, was das Ziel ist. Deshalb deckt ein Setup VMs, einen übrigen Desktop-Rechner und eine Cloud-Instanz ab.

## Das Ziel auswählen

Das Ziel bestimmt, wie du zurücksetzt, nicht dein Agent. Was die Optionen bei Snapshots und Netzwerk bieten, habe ich, wo es ging, in ihrer Doku nachgelesen. Bei Parallels, VMware Fusion und VirtualBox ist das Folgende Allgemeinwissen und nicht von mir getestet.

| Ziel | Zurücksetzen | Netzwerk zum Mac | Hinweise |
|---|---|---|---|
| UTM (kostenlos) | `utmctl snapshot`, Klon | Shared Network, `192.168.x.x` | Dokumentiert im [UTM-Guide](/blogs/utm-mcp-server-linux-test-automation) |
| Parallels, VMware Fusion | Eingebaute Snapshots | NAT oder Host-only | Kostenpflichtig; prüf die ARM64-Ubuntu-Unterstützung deiner Version |
| VirtualBox | Snapshots | NAT, Host-only | Support für ARM64-Mac-Hosts ist relativ neu; prüf das nach |
| Eigener Ubuntu-Rechner | Disk-Image oder Neuinstallation | Gleiches LAN, normales SSH | Echte Hardware, echter Kernel, keine Snapshots |
| Cloud-Ubuntu-Instanz | Image oder Snapshot | Öffentliche IP, also nur per SSH-Tunnel | Öffne nie den MCP-Port |

Neben dem Mac habe ich einen eigenen Ubuntu-Rechner mit Linux-Kernel. Der eignet sich gut für Tests auf echter Hardware, aber ein Reset ist aufwendiger. Für zerstörerische Tests nimmst du deshalb lieber eine VM.

## Schritt 1: Dem Rechner einen Desktop geben

Ein Desktop-Control-Server braucht eine laufende grafische Session. Prüf das so:

```bash
echo $XDG_CURRENT_DESKTOP
echo $DISPLAY
```

Sind beide leer, hast du einen Headless-Server. Dann hast du zwei Möglichkeiten.

**Option A: XFCE plus xrdp.** Du bekommst einen echten Desktop, den du zusätzlich per RDP beobachten kannst. XFCE ist ein leichter X11-Desktop, und auch Microsofts eigene Ubuntu-Remote-Desktop-Anleitung nutzt dieses Muster.

```bash
sudo apt update
sudo apt install -y xfce4 xfce4-goodies xrdp
echo "xfce4-session" > ~/.xsession
sudo systemctl enable --now xrdp
```

Verbinde dich einmal vom Mac aus mit den Schritten aus [RDP vom Mac auf Linux](/blogs/rdp-from-mac-to-linux) und starte dann den MCP-Server in einem Terminal innerhalb dieser Session. Eine von xrdp erzeugte Session ist ein eigenes X-Display, der Server muss also in dieser Session laufen und nicht in SSH.

**Option B: ein virtuelles Display.** Für CI, bei der niemand zuschaut, erzeugen `Xvfb` oder `Xvnc` ein Display ohne Monitor. Zum Beispiel `Xvfb :99 -screen 0 1280x800x24 &` und dann `export DISPLAY=:99`. Ein nacktes Xvfb hat keinen Window Manager, keine D-Bus-Session und kein AT-SPI. Der Accessibility-Tree, auf den sich `computer-use-linux` stützt, braucht aber genau das. Starte also auch einen Window Manager und einen Session-Bus (`dbus-run-session`). Diese Kombination habe ich nicht getestet und konnte auch nicht verifizieren, ob Upstream sie unterstützt. Betrachte sie als Experiment.

## Schritt 2: Den Server installieren und sicher binden

```bash
sudo apt install -y xdotool wmctrl x11-utils nodejs npm
sudo npm install -g @agent-sh/computer-use-linux
openssl rand -hex 32 > ~/.cul-token && chmod 600 ~/.cul-token
COMPUTER_USE_LINUX_MCP_TOKEN_FILE=$HOME/.cul-token computer-use-linux mcp --listen 127.0.0.1:5200
```

Laut Upstream-README lautet der Endpoint `/mcp`, Requests brauchen `Authorization: Bearer <token>`, und ein Bind an eine Nicht-Loopback-Adresse braucht `--allowed-host`. Führ vorher `computer-use-linux doctor | jq .readiness` aus und behebe alle Blocker.

Nutzt du stattdessen einen reinen stdio-Server, etwa Microsofts Hybrid Computer Use, brauchst du einen Start- oder Bridge-Schritt. `supergateway` dokumentiert dafür `npx -y supergateway --stdio "<cmd>" --outputTransport streamableHttp --port 8000`. Mit einem Desktop-Server habe ich das nicht getestet.

## Schritt 3: Vom Mac aus erreichen

```bash
ssh -N -L 5200:127.0.0.1:5200 user@TARGET_IP
```

Registrier ihn dann unter einem Namen, der sagt, was er ist, zum Beispiel `linux-vm`. Die SSH-Grundlagen stehen in [SSH in eine Linux-VM vom Mac](/blogs/ssh-into-linux-vm-from-mac). Dasselbe Muster für Windows findest du in [SSH in eine Windows-VM vom Mac](/blogs/ssh-into-windows-vm-from-mac).

## Schritt 4: Ein Golden Image bauen

Ein Golden Image ist ein sauberer Rechner mit dem Betriebssystem, der Desktop-Session, dem MCP-Server und deiner App, und sonst nichts. Jeder Testlauf startet davon.

- Installier die App und ihre Abhängigkeiten und melde dich einmal an der X11-Session an.
- Deaktivier Bildschirmsperre, Bildschirmschoner und Benachrichtigungen. Eine Sperre ist der häufigste Grund, warum ein Agent den Desktop verliert.
- Fixier Auflösung, Theme und Sprache. Layout-Änderungen brechen koordinatenbasierte Klicks.
- Mach einen Snapshot, oder speichere auf einem eigenen Rechner ein Disk-Image.
- Bau das Image neu, wenn App oder Betriebssystem ein Update bekommen, und notier das Datum.

## Schritt 5: Tests entwerfen, die ein Agent ausführen kann

Agenten sind schlecht bei vagen Zielen und gut bei kurzen, prüfbaren Schritten. Schreib deine Tests entsprechend.

- Ein Verhalten pro Test. „Ein Projekt anlegen und speichern" ist ein Test, „die App ausprobieren" nicht.
- Nenn für jeden Schritt den erwarteten Beleg: einen Fenstertitel, eine Datei auf der Platte, einen Dialogtext.
- Nimm lieber Aktionen über den Accessibility-Tree (`perform_action`, `set_value`) als Pixelklicks, wenn die App sie anbietet. Der Server kann beides.
- Ruf zu Beginn jedes Turns `get_app_state` auf und nutze dessen `snapshot_id` für Element-Aktionen. Veraltete IDs werden abgelehnt.
- Schreib pro Schritt eine Bestanden-/Fehlgeschlagen-Zeile und sag dem Agent, dass er beim ersten Fehler stoppen soll.

## Schritt 6: Belege sammeln und Flakiness kontrollieren

Lass nach jedem Schritt einen Screenshot machen. Der Server liefert Screenshots per HTTP inline zurück, weil `screenshot_file_path` im HTTP-Modus abgelehnt wird. Der Agent-Client muss sie also selbst speichern.

Gegen Flakiness stellst du vor jedem Lauf das Golden Image wieder her, wartest auf ein Fenster oder eine Datei statt zu schlafen und lässt jeden Test dreimal laufen, bevor du dem Ergebnis traust. Besteht ein Test nur manchmal, behebst du den Test: ein Wait, ein genauerer Selektor oder eine feste Auflösung. Sag dem Agent nicht, er solle es so lange versuchen, bis es klappt.

Um einen fehlgeschlagenen Lauf aufzuheben: [Subclip](subclip:inline-failing-run-clip) ist ein KI-Videoeditor, der MCP-Server anbinden kann. Eine Bildschirmaufnahme lässt sich damit zu einem Clip fürs Issue zuschneiden.

## Mit einem Agent testen

```text
Using the linux-vm MCP server:
1. Call get_app_state and take a screenshot of the clean desktop.
2. Launch MyApp and wait for its main window.
3. Perform the "create project" flow with the name "golden-run".
4. After each step, take a screenshot and state what you expected to see.
5. Stop at the first mismatch. Report PASS or FAIL for each step.
Do not install software or change system settings.
```

## Fehlerbehebung

| Symptom | Ursache | Lösung |
|---|---|---|
| `Cannot open display` | `DISPLAY` nicht gesetzt oder falsche Session | Starte den Server in einem Terminal innerhalb der Desktop-Session |
| xrdp-Login zeigt einen schwarzen Bildschirm | Das Start-Skript der Session schlägt fehl | Siehe [RDP vom Mac auf Linux](/blogs/rdp-from-mac-to-linux) |
| `doctor` meldet kein AT-SPI | Nacktes Xvfb oder kein Session-Bus | Starte einen Window Manager und `dbus-run-session`, oder nimm XFCE |
| `404 Session not found` | Session war über eine Stunde inaktiv | Initialisiere die MCP-Session neu |
| `403` vom Server | Fehlendes `--allowed-host` oder ein `Origin`-Header | Füg den Hostnamen hinzu oder bleib bei Loopback und tunnele |
| Agent verliert mitten im Lauf den Desktop | Bildschirmsperre oder Bildschirmschoner | Deaktivier beides im Golden Image |
| Bei jedem Lauf ein anderes Ergebnis | Kein Reset zwischen den Läufen | Stell zuerst das Golden Image wieder her |

## Sicherheit

Der Server kann klicken, tippen, den Bildschirm lesen und, wenn aktiviert, Shell-Befehle ausführen. Geh davon aus, dass alles auf dem Rechner für den Agent offen liegt.

- Lass Tests unter einem Wegwerf-User in einer VM oder auf einem Rechner laufen, den du plattmachen kannst. Mach vorher einen Snapshot oder ein Image.
- Lass keine SSH-Keys, Browser-Sessions, Cloud-Zugangsdaten oder Tokens auf dem Ziel liegen.
- Lass `COMPUTER_USE_LINUX_ENABLE_SHELL` ungesetzt.
- Bind an `127.0.0.1`, verlang das Bearer-Token und tunnele per SSH hinein. Setz Port 5200 oder irgendeinen MCP-Port nie dem Internet aus, und schon gar nicht auf der öffentlichen Adresse einer Cloud-Instanz.
- In Microsofts README zu Hybrid Computer Use steht, dass du nicht vertrauenswürdige Aufgaben auf einem dedizierten Desktop oder in einer Wegwerf-VM ausführen sollst.

## Häufige Fragen

### Brauche ich für einen Linux-MCP-Server eine VM?
Nein. Ein eigener Ubuntu-Rechner reicht, wenn er eine grafische Session hat. Eine VM bringt vor allem Snapshots zum Zurücksetzen.

### Kann ich einen Headless-Ubuntu-Server nutzen?
Erst, nachdem du einen Desktop ergänzt hast. Installier XFCE und xrdp, oder ein virtuelles Display mit Window Manager und Session-Bus, damit es etwas zu steuern gibt.

### Welcher Hypervisor ist dafür am besten?
Jeder, der dir Snapshots und ein privates Netzwerk zum Mac gibt. UTM ist kostenlos und hier dokumentiert, aber das MCP-Setup ist auf Parallels, VMware Fusion oder VirtualBox dasselbe.

### Wie mache ich Agent-Tests wiederholbar?
Starte jeden Lauf von einem Golden Image, fixier Auflösung und Theme, warte auf Bedingungen statt auf Timer und lass jeden Test mehrfach laufen.

### Läuft das auch in CI?
Prinzipiell ja, mit einem virtuellen Display und einem Runner, den du kontrollierst. Getestet habe ich das nicht, und der Xvfb-Weg ist unverifiziert.

## Nächste Schritte

Mach erst einen manuellen Lauf mit dem UTM-Guide und automatisiere dann. Schau dir [den UTM-Guide](/blogs/utm-mcp-server-linux-test-automation), [den Guide zum Linux-MCP-Server](/blogs/linux-mcp-server-ubuntu-desktop-control) und die Pendants für Windows und macOS an: [Virtual-Machine-MCP-Server für Windows](/blogs/virtual-machine-mcp-server-windows-test-automation) und [für macOS](/blogs/virtual-machine-mcp-server-macos-test-automation).

Wenn du eigene Texte zur Testautomatisierung veröffentlichst, kann [Rankizz](rankizz:inline-guide-tracking) Rankings und Zitierungen in KI-Suchen dafür tracken.
