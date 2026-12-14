---
title: Virtual-Machine-MCP-Server für macOS-Testautomatisierung einrichten
seoTitle: macOS-Tests mit einem Virtual-Machine-MCP-Server
description: Vergleiche UTM, Tart, Parallels, VMware Fusion und Lume für macOS-Gäste und baue ein wiederholbares Golden Image samt Testlauf für einen Agenten mit MCP-Server.
category: VM-Testautomatisierung
publishedAt: 2026-11-18T01:32:13+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 8
readTime: 12 min
primaryKeyword: virtual machine mcp server
keywords: [tart macos vm, macos vm golden image, lume macos vm, parallels macos vm mcp, macos ci virtuelle maschine, ki-agent testautomatisierung macos]
related: [utm-mcp-server-macos-test-automation, macos-mcp-server-computer-use, virtual-machine-mcp-server-windows-test-automation, virtual-machine-mcp-server-linux-test-automation]
subclipBlurb: Subclip ist ein KI-Videoeditor, der MCP-Server anbinden kann und eine macOS-App hat. Praktisch, um aufgezeichnete Agent-Läufe bei einem fehlgeschlagenen Test zu Beweis-Clips zusammenzuschneiden.
rankizzBlurb: Rankizz trackt Keywords und Zitate in der KI-Suche für Guides wie diesen, mit Web-App, REST-API und MCP-Server.
---

Hier baust du ein wiederholbares macOS-Test-Setup für KI-Agenten: Hypervisor auswählen, ein Golden Image mit einem macOS-MCP-Server vorbereiten, pro Lauf eine frische VM klonen und Belege sammeln. Es ist das CI-taugliche Gegenstück zur praktischen [UTM-Anleitung](/blogs/utm-mcp-server-macos-test-automation), in der es um eine VM und einen Menschen geht.

Ich habe dieses Setup noch nicht selbst durchgespielt. Befehle und Produktangaben stammen aus den Upstream-Docs, Stand 2026-11-17. Wo eine Quelle schwieg oder sich widersprach, sage ich es dazu.

![Diagramm: Die goldene VM hat macOS, einen Wegwerf-Benutzer, Remote Login, macos-mcp und einmal erteilte Rechte für Accessibility und Screen Recording. Jeder Lauf kopiert sie mit tart clone, bootet mit tart run, holt die IP mit tart ip, öffnet einen SSH-Tunnel zu Port 8000, führt den Agenten-Test über den Server macos-vm aus und entfernt den Klon mit tart stop und tart delete. Die goldene VM bleibt unberührt.](https://cdn.prosamik.com/blogs/virtual-machine-mcp-server-macos-test-automation/macos-vm-golden-clone-loop-diagram-20261214.webp)

## Kurze Antwort

1. Nimm einen Hypervisor, der macOS-Gäste auf Apple Silicon unterstützt. Tart lässt sich am besten skripten, UTM ist die einfachste GUI.
2. Baue ein Golden-VM: macOS, ein Wegwerf-User, SSH an, ein macOS-MCP-Server installiert.
3. Erteile Bedienungshilfen und Bildschirmaufnahme einmal in der GUI des Gasts und speichere diese VM als Golden Image.
4. Klone das Golden Image bei jedem Lauf, starte den Klon, hol dir seine IP und verbinde deinen Agenten über einen SSH-Tunnel.
5. Lass einen klar begrenzten Test-Prompt laufen, speichere Screenshots als Beleg und lösche den Klon.

## Diese Grenzen gelten für jeden macOS-Gast

Die Einschränkungen gelten bei jedem Hypervisor, denn sie kommen von Apple und nicht vom Tool.

- **Apple-Silicon-Host.** Laut UTM-Docs brauchen macOS-Gäste einen Apple-Silicon-Host. Auch Tart nennt Apple Silicon als Voraussetzung (macOS 13 oder neuer).
- **Zwei gleichzeitige macOS-VMs pro Mac.** Ein Apple-DTS-Entwickler schreibt in den Entwicklerforen, dass das Virtualization Framework hart bei zwei Gästen deckelt und ein dritter nicht startet. Damit sind es höchstens zwei parallele Agent-Läufe pro Maschine. Prüf die aktuelle Lizenz, wenn du skalierst.
- **Lizenzzweck.** Die macOS-Lizenz erlaubt virtuelle Kopien für Softwareentwicklung, Tests während der Entwicklung, macOS Server und private Nutzung. Den aktuellen Text habe ich nicht selbst gelesen, und Quellen nennen die kommerzielle Nutzung eine Grauzone. Lies Apples Lizenz für deine macOS-Version.
- **Rechte vergibst du von Hand.** Siehe den Abschnitt zu Golden Images weiter unten.

## Hypervisor auswählen

Für macOS-Gäste kommen praktisch vier Tools in Frage, dazu eins, das du meiden solltest. Das konnte ich bestätigen.

| Tool | macOS-Gast auf Apple Silicon | Automatisierung | Kosten und Lizenz |
|---|---|---|---|
| UTM | Ja, über Apple Virtualization (braucht Apple-Silicon-Host, macOS 12+) | Zuerst GUI. Snapshots und Disposable-Modus für macOS-Gäste brauchen macOS 27+ | Hier nicht geprüft, schau auf die UTM-Seite |
| Tart (cirruslabs/tart) | Ja. OCI-Images aus Registries | `tart clone`, `tart run`, `tart ip`; installieren mit `brew install openai/tools/tart` | Lizenz hat sich geändert. Ältere Fair-Source-Bedingungen hatten ein Limit von 100 Cores; eine neuere Lizenz wird gemeldet, ich konnte sie aber nicht bestätigen. Lies die LICENSE im Repo |
| Parallels Desktop | Ja | Die `prlctl`-Kommandozeile gibt es nur in der Pro- oder Business-Edition | Bezahltes Abo |
| VMware Fusion | Schwach. Laut Broadcoms KB legt sich VMware nicht darauf fest, neue macOS-Versionen als Gast zu unterstützen | Für macOS-Gäste nicht empfohlen | Für privat angeblich kostenlos, nicht geprüft |
| Lume (trycua/cua) | Ja, gebaut auf Apples Virtualization.Framework | CLI zum Erstellen, Starten und per SSH Verbinden mit macOS-VMs | MIT für Lume laut Repo-README |

So wählst du nach Workflow:

- **Lokal, gelegentlich, mit GUI:** UTM.
- **Wiederholbar, geskriptet, CI-artig:** Tart oder Lume.
- **Du zahlst schon für Parallels und willst `prlctl`:** Parallels Pro.
- **Fusion:** nur, wenn du einen anderen Gast-Typ brauchst. Plan dort nicht mit macOS-Gästen.

## Architektur entwerfen

Der Agent bleibt auf dem Host. Der macOS-MCP-Server läuft im Gast. Beide reden über einen SSH-Tunnel.

```text
Host Mac
├── agent (Claude Code / Cursor)
├── hypervisor (Tart / UTM / Lume)
└── ssh -L 8000:localhost:8000 admin@<guest-ip>
        │
        ▼
Guest macOS (fresh clone)
├── macos-mcp serve --host localhost --port 8000
└── app under test
```

Lass den Server im Gast an `localhost` gebunden. Der Tunnel ist der einzige Weg hinein. Das ist dasselbe Muster wie bei der Windows-Variante in [Virtual-Machine-MCP-Server für Windows](/blogs/virtual-machine-mcp-server-windows-test-automation). Dort war der Server allerdings unter der Adresse der VM erreichbar, deshalb ist die Absicherung so wichtig.

## Golden Image bauen

Das Golden Image ist eine macOS-VM mit allem Nötigen und bereits erteilten Rechten, damit jeder Lauf von einem bekannten Zustand startet.

Mit Tart sehen die dokumentierten Schritte so aus:

```bash
brew install openai/tools/tart
tart clone ghcr.io/cirruslabs/macos-tahoe-base:latest golden
tart run golden
```

Das Beispiel-Image im README ist etwa 25 GB groß. Laut Tart-Docs nutzen alle Images den User `admin` mit dem Passwort `admin` für GUI- und SSH-Login. Ändere das bei jedem Image, das du behältst, denn diese Zugangsdaten sind öffentlich.

Aktiviere im Gast die Remote-Anmeldung (Systemeinstellungen > Allgemein > Teilen) und installiere dann den Server:

```bash
ssh admin@$(tart ip golden)
curl -LsSf https://astral.sh/uv/install.sh | sh
uvx macos-mcp serve
```

`tart ip` liefert die Adresse des Gasts, wenn er läuft und SSH annimmt, und `ssh admin@$(tart ip tahoe-base)` ist das Muster aus Tarts Quick Start.

### Was du vorab erteilen kannst und was nicht

Bedienungshilfen und Bildschirmaufnahme musst du einmal in der GUI des Gasts freigeben. Mach das im VM-Fenster oder per Bildschirmfreigabe: Öffne Systemeinstellungen > Datenschutz & Sicherheit und aktiviere beides für die App, die den MCP-Server startet.

Das konnte ich verifizieren:

- macOS speichert diese Freigaben unter TCC und bindet sie an Signatur und Identität einer App.
- MDM-Datenschutzprofile (PPPC) können manche Dienste wie die Bedienungshilfen vorab freigeben. Bildschirmaufnahme erlaubt laut meinen Quellen nur „Standard-User-Zustimmung“, lässt sich also nicht still erteilen.
- Einen unterstützten Kommandozeilenweg für eines der beiden Rechte habe ich nicht gefunden. `tccutil` kann nur zurücksetzen.
- Die TCC-Datenbank per Skript zu bearbeiten wird für Kamera und Mikrofon berichtet, nicht für Bildschirmaufnahme, und darauf würde ich nichts aufbauen.

Das vernünftige Vorgehen ist also: einmal von Hand erteilen, dann die VM speichern. Jeder Klon erbt die Rechte. Wechselst du die startende App (ein anderes Terminal oder ein neu signiertes Binary), gilt die Freigabe womöglich nicht mehr, und du brauchst ein neues Golden Image.

Headless-Stolperstein aus Tarts FAQ: Seit macOS 15 startet eine VM nicht ohne entsperrten Login-Schlüsselbund. Die beiden Workarounds: einmal über die GUI einloggen (per Bildschirmfreigabe) oder den Schlüsselbund im Terminal mit `security`-Befehlen anlegen und entsperren.

## Einen Klon pro Test laufen lassen

Klonen, starten, tunneln, testen, löschen. Diese Schleife solltest du skripten.

```bash
tart clone golden run-001
tart run run-001 &
sleep 30
IP=$(tart ip run-001)
ssh -N -f -L 8000:localhost:8000 admin@$IP
```

Starte dann den Server im Gast und registriere ihn bei deinem Agenten:

```bash
ssh admin@$IP 'uvx macos-mcp serve --transport streamable-http --host localhost --port 8000' &
claude mcp add --transport http macos-vm http://localhost:8000/mcp
```

Tarts Docs beschreiben auf den Seiten, die ich abgerufen habe, kein Headless-Flag. Schau also mit `tart run --help` nach den Grafikoptionen, bevor du das auf einem Server ohne Display startest. Das feste `sleep` ist nur ein Platzhalter; frag stattdessen `tart ip` per Polling ab.

Wenn der Lauf endet:

```bash
tart stop run-001
tart delete run-001
```

Danach sollte der Klon weg und das Golden Image unberührt sein. `stop` und `delete` behandeln Tarts Docs auf den gelesenen Seiten nicht, bestätige es also mit `tart --help`.

## Tests entwerfen, die ein Agent ausführen kann

Ein guter Agent-Test ist kurz, klar begrenzt und hat eine eindeutige Bestehensbedingung. Lange, offene Tests sind der Ort, an dem Flakiness entsteht.

- Ein Ziel pro Test: „lege ein Projekt an und prüfe das Erfolgs-Banner“, nicht „erkunde die App“.
- Nenne den Server im Prompt, damit der Agent nicht den Host anfasst.
- Beschreibe das Bestanden-Signal mit Worten, die die UI zeigt („ein Banner mit dem Text Project saved“).
- Verlange bei jeder Prüfung einen Screenshot, nicht nur am Ende.
- Sag dem Agenten, dass er bei Passwort- oder Authentifizierungsdialogen stoppen soll. Diese MCP-Server können sie nicht bedienen.

```text
Use only the macos-vm MCP server.
1. Take a screenshot and list windows.
2. Launch MyApp, create a project named "run-001", and save it.
3. Verify the text "Project saved" is visible. Screenshot it.
4. Report PASS or FAIL per step with what you saw.
If a system dialog blocks you, stop and say which one.
```

## Belege sichern

Behandle Screenshots und das Schrittprotokoll des Agenten als Test-Artefakte und speichere sie außerhalb der VM, bevor du sie löschst. Kopiere Dateien mit `scp` heraus oder schreib sie in ein Host-Verzeichnis, das der Agent kontrolliert.

Willst du Video, nimm das VM-Fenster auf dem Host auf. [Subclip](subclip:inline-test-recording) ist ein KI-Videoeditor, der MCP-Server anbinden kann und eine macOS-App hat, sodass sich ein aufgezeichneter Lauf auf den fehlgeschlagenen Schritt zuschneiden lässt.

## Flakiness verringern

Die meisten wackligen Agent-Tests kommen von Timing und Zustand, nicht vom Modell.

- Starte immer von einem frischen Klon, nie von einem wiederverwendeten.
- Warte auf Text, nicht auf feste Pausen. Lass den Agenten bestätigen, dass ein Element existiert, bevor er handelt.
- Pinne die macOS-Version und den App-Build im Golden Image.
- Lege die Bildschirmauflösung fest, denn koordinatenbasierte Klicks hängen davon ab.
- Schalte Bildschirmschoner und Ruhezustand im Gast aus.
- Wiederhole einen Fehlschlag einmal auf einem frischen Klon, bevor du ihn eine Regression nennst.

## Fehlerbehebung

| Fehler oder Symptom | Ursache | Lösung |
|---|---|---|
| Eine dritte macOS-VM startet nicht | Zwei-VM-Limit des Virtualization Frameworks | Lass höchstens zwei Klone gleichzeitig laufen |
| `tart ip` liefert nichts | VM nicht hochgefahren oder Remote-Anmeldung aus | Auf den Start warten, Remote-Anmeldung im Gast aktivieren |
| `Permission denied` bei SSH | Falscher User oder falsches Passwort | Tart-Images nutzen `admin` / `admin`; nimm bei eigenen Images Schlüssel |
| VM startet ab macOS 15 nicht headless | Kein entsperrter Login-Schlüsselbund | Einmal per GUI einloggen oder den Schlüsselbund mit `security` entsperren (Tart-FAQ) |
| Screenshot leer oder Klicks ignoriert in einem Klon | Rechte vor dem Speichern des Images nicht erteilt | In der Gast-GUI erteilen, dann das Golden Image neu speichern |
| Rechte verschwinden nach einem Server-Update | Startende App oder Signatur hat sich geändert | Rechte neu erteilen und das Image neu bauen |
| `permission_denied` von einem Server | OS-Recht fehlt | Recht wiederherstellen und den Server neu starten |
| Fusion-Gast unterstützt das neue macOS nicht | Broadcom legt sich nicht auf neue macOS-Gäste fest | UTM, Tart, Parallels oder Lume nutzen |

## Sicherheit

Der Klon ist Wegwerfware, das Golden Image und der Host sind es nicht. Schütz sie deshalb.

- Pack nie deine Apple-ID, echte Konten oder Secrets ins Golden Image.
- Ändere das Standardpasswort von `admin` bei jedem Image, das du behältst.
- Binde den MCP-Server im Gast an `localhost` und nutze einen SSH-Tunnel. Gib den Port nie frei.
- Teile keine Host-Ordner und keine Zwischenablage, außer ein Test braucht es.
- Beschränke die Remote-Anmeldung auf einen User mit Key-Auth.
- Lösche Klone nach jedem Lauf, damit keine Testdaten liegen bleiben.
- Halte die Serverliste des Agenten schmal, damit ein Prompt nicht an deinen Host kommt.

## Häufige Fragen

### Welchen Hypervisor nehme ich für macOS-Testautomatisierung?
Tart oder Lume für geskriptete, wiederholbare Läufe, UTM für ein GUI-gesteuertes Setup, Parallels, wenn du schon die Pro-Edition für `prlctl` hast. VMware Fusion ist für macOS-Gäste eine schlechte Wahl.

### Kann ich Bedienungshilfen und Bildschirmaufnahme im Golden Image vorab erteilen?
Du kannst sie einmal von Hand in der Gast-GUI erteilen und das Image speichern, dann erben die Klone sie. Einen unterstützten Kommandozeilenweg habe ich nicht gefunden, und MDM-Profile können Bildschirmaufnahme nicht still erteilen.

### Wie viele macOS-VMs laufen parallel auf einem Mac?
Zwei. Das Virtualization Framework lehnt eine dritte ab, so ein Apple-DTS-Entwickler in den Entwicklerforen.

### Brauche ich pro macOS-Version ein eigenes Golden Image?
Ja. Bau eins pro macOS-Version und App-Build, gegen die du testest, und erteile die Rechte in jedem neu.

### Kann dasselbe Setup Windows- und Linux-Apps testen?
Die Struktur ist dieselbe, nur mit einem anderen MCP-Server pro Gast. Siehe die Versionen für [Windows](/blogs/virtual-machine-mcp-server-windows-test-automation) und [Linux](/blogs/virtual-machine-mcp-server-linux-test-automation).

## Nächste Schritte

Fang mit einer VM in [UTM](/blogs/utm-mcp-server-macos-test-automation) an und mach sie dann zum Golden Image. Zum Server selbst siehe [macOS-MCP-Server einrichten](/blogs/macos-mcp-server-computer-use). Wenn dein eigener Beitrag online ist, kann [Rankizz](rankizz:inline-guide-tracking) tracken, ob er rankt und von der KI-Suche zitiert wird.
