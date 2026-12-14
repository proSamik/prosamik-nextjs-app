---
title: macOS-MCP-Server einrichten: Computer Use für KI-Agenten auf dem Mac
seoTitle: macOS-MCP-Server einrichten: Computer Use für KI
description: macOS-MCP-Server installieren, Bedienungshilfen und Bildschirmaufnahme freigeben, mit Claude Code oder Cursor verbinden und in Electron einbauen.
category: MCP-Server
publishedAt: 2026-11-18T01:33:39+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 6
readTime: 11 min
primaryKeyword: macos mcp server
keywords: [mac mcp server, macos computer use mcp, mcp server für mac, macos bedienungshilfen api mcp, peekaboo mcp, electron mcp server]
related: [utm-mcp-server-macos-test-automation, virtual-machine-mcp-server-macos-test-automation, windows-mcp-server-for-mac-utm-vm, linux-mcp-server-ubuntu-desktop-control]
subclipBlurb: Subclip ist ein KI-Videoeditor, der MCP-Server anbinden kann und eine macOS-App hat. Damit schneidest du die Bildschirmaufnahme eines Agenten-Laufs zu einem sauberen Demo- oder Bug-Clip.
rankizzBlurb: Rankizz trackt Keywords und zeigt, ob so ein Guide rankt und von KI-Suchen zitiert wird, per Web-App, REST-API und MCP.
---

Am Ende dieses Guides läuft auf deinem Mac ein macOS-MCP-Server mit den richtigen Datenschutzfreigaben, verbunden mit Claude Code oder Cursor. Ein Agent kann dann den Bildschirm lesen, klicken, tippen und die Oberfläche von Apps untersuchen. Außerdem weißt du, wo solche Server an ihre Grenzen kommen und ob du einen in eine Electron-App einbauen kannst.

Kurz zur Quellenlage: Genau dieses Setup habe ich noch nicht selbst durchgespielt. Die Befehle unten stammen aus der jeweiligen Upstream-README, Stand 2026-11-17. Wo die Doku schweigt, sage ich das.

![Diagramm: Claude Code oder Cursor spricht MCP über stdio mit dem macos-mcp-Server, gestartet mit uvx macos-mcp serve. In einem TCC-Kasten, freigegeben für die App, die ihn startet, etwa Terminal oder Cursor, nutzt der Server Accessibility zum Klicken, Tippen und Lesen des UI-Baums und Screen Recording für Screenshots, um Mac-Apps wie TextEdit und Finder zu steuern. Ein Pfeil "blocked" zeigt auf Passwortfelder und Auth-Dialoge, die er nicht bedienen kann. Teste mit einem Wegwerf-Nutzer oder einer VM.](https://cdn.prosamik.com/blogs/macos-mcp-server-computer-use/macos-mcp-server-tcc-permissions-diagram-20261214.webp)

## Die kurze Antwort

Ein macOS-MCP-Server ist ein lokaler Prozess, der einem KI-Agenten über das Model Context Protocol Desktop-Tools gibt (Screenshot, Klick, Tippen, Accessibility-Baum lesen). Der kürzeste Weg:

1. Installiere `uv` und Python 3.11 oder neuer.
2. Registriere den Server: `claude mcp add macos-mcp -- uvx macos-mcp serve`.
3. Öffne Systemeinstellungen > Datenschutz & Sicherheit und aktiviere **Bedienungshilfen** und **Bildschirmaufnahme** für die App, die den Server startet (dein Terminal, Cursor oder VS Code).
4. Starte diese App neu und bitte den Agenten, einen Screenshot zu machen und die offenen Fenster aufzulisten.
5. Nimm für alles über den ersten Test hinaus einen Wegwerf-macOS-Nutzer oder eine VM.

Schritt 2 habe ich aus dem Upstream-Stdio-Befehl (`uvx macos-mcp serve`) abgeleitet. Die README zeigt einen JSON-Eintrag für Claude Desktop, keinen für Claude Code.

## Was ein macOS-MCP-Server macht

Er stellt dem Agenten ein paar Desktop-Tools bereit. Die meisten erledigen dreierlei: schauen (Screenshots und Accessibility-Baum), handeln (Maus, Tastatur, App- und Fenstersteuerung) und skripten (Shell oder AppleScript).

Darunter liegen zwei APIs. Die **Accessibility-API** erlaubt einem Prozess, UI-Elemente zu lesen und Eingaben zu senden, und macOS sichert sie über die Freigabe „Bedienungshilfen“ ab. **Screen Capture** hängt an der Freigabe „Bildschirmaufnahme“. Beides erzwingt TCC, Apples System für Transparency, Consent and Control. Deshalb fragt macOS beim ersten Aufruf eines Tools nach.

Server auf Accessibility-Basis sind zuverlässiger als reine Screenshot-Server. Der Agent kann auf den Button „Save“ klicken, statt Pixelkoordinaten zu raten.

## Welchen macOS-MCP-Server wählen

Einen einzigen Standard gibt es nicht. Das sind die Optionen, die ich upstream bestätigen konnte, jede mit anderem Umfang.

| Server | Ansatz | Installation (laut Upstream) | Hinweise |
|---|---|---|---|
| Microsoft Hybrid Computer Use (`microsoft/Hybrid-Computer-Use`) | Plattformübergreifend; AXUIElement und ScreenCaptureKit auf macOS | Servername `computer-use`, gestartet mit `computer-use mcp` | MIT. Bietet zwei Tools, `AX` und `GUI`. Die Anleitung steht in `docs/MCP.md`; die macOS-Freigaben konnte ich dort nicht bestätigen |
| CursorTouch `MacOS-MCP` | Accessibility-API | `uvx macos-mcp serve` | Python 3.11+ und uv. Tools: Snapshot, Click, Type, Scroll, Shortcut, App, Shell. Unterstützt stdio, SSE und Streamable HTTP |
| `macos-computer-use-mcp` (PyPI) | Screenshots, Eingabe, Accessibility-Baum, OCR, app-spezifische Tools | `pip install macos-computer-use-mcp` | Python 3.12+. 146 Tools in v0.2.0. Fehlende Freigaben verhindern den Start nicht; die Tools liefern Fehler |
| Peekaboo (`steipete/Peekaboo`) | Screen Capture plus Accessibility; auch CLI und Mac-App | `brew install openclaw/tap/peekaboo` oder das npm-Paket `@steipete/peekaboo` (Node 22+) | MIT. Der MCP bietet dasselbe Toolset wie die CLI. Setup in `docs/MCP.md` |
| AppleScript-/osascript-Server | Skripting über App-Automation | variiert | Gut für skriptbare Apps wie Notizen oder Finder. Schwach bei Apps ohne Scripting-Dictionary |

Apple liefert selbst die Infrastruktur, keinen Server: die Accessibility-API, ScreenCaptureKit, AppleScript und das Freigabesystem. Einen offiziellen Apple-MCP-Server, den ich empfehlen könnte, habe ich nicht gefunden.

Zum Testen von Apps fängst du am besten mit einem Accessibility-first-Server an (`macos-mcp` oder Hybrid Computer Use). Nimm einen Screenshot-lastigen nur, wenn die App kaum Accessibility-Daten hergibt.

## Server installieren

Installiere zuerst uv, falls du es noch nicht hast, und starte den Server einmal, um zu prüfen, dass er läuft.

```bash
brew install uv
uvx macos-mcp serve
```

Du solltest sehen, dass der Prozess startet und auf stdin wartet. Seit v0.3.10 steht in der Upstream-README, dass der Start macOS nach der Accessibility-Zustimmung fragen lässt. Mit Ctrl+C stoppst du ihn.

Als Hintergrunddienst, der beim Login startet, dokumentiert Upstream:

```bash
macos-mcp install
macos-mcp uninstall
```

Statt stdio über HTTP auf localhost:

```bash
uvx macos-mcp serve --transport streamable-http --host localhost --port 8000
```

Lass `--host localhost` so stehen. Binde ihn nicht ans LAN.

## Bedienungshilfen und Bildschirmaufnahme freigeben

Öffne Systemeinstellungen > Datenschutz & Sicherheit und aktiviere zwei Einträge für die App, die den Server startet.

- **Bedienungshilfen**: Maus, Tastatur und UI-Inspektion.
- **Bildschirmaufnahme**: Screenshots.

macOS hängt die Freigabe an die App, die den Prozess gestartet hat, nicht ans Python-Skript. Läuft Claude Code im Terminal, gib dem Terminal die Freigabe. Läuft es in Cursor, gib sie Cursor. Die Upstream-README nennt für Bedienungshilfen zusätzlich Python und uv. Beende die App nach der Freigabe und öffne sie neu; oft muss der Prozess neu starten, bevor die neue Freigabe greift.

Wenn du nicht sicher bist, was passiert ist: Der Reset-Befehl lautet `tccutil reset ScreenCapture` (und `tccutil reset Accessibility`). Er löscht nur die gemerkten Entscheidungen, damit macOS neu fragt. Eine Freigabe erteilen kann er nicht.

## Mit Claude Code oder Cursor verbinden

Claude Code braucht nur einen Einzeiler. Mit `--scope user` gilt er in jedem Projekt.

```bash
claude mcp add --scope user macos-mcp -- uvx macos-mcp serve
claude mcp list
```

Cursor und Claude Desktop nutzen JSON. Die Upstream-README zeigt diesen Eintrag für Claude Desktop (`~/Library/Application Support/Claude/claude_desktop_config.json`); Cursor liest dieselbe `mcpServers`-Struktur aus seiner MCP-Einstellungsdatei.

```json
{
  "mcpServers": {
    "macos-mcp": {
      "command": "uvx",
      "args": ["macos-mcp", "serve"]
    }
  }
}
```

Starte den Client nach dem Bearbeiten neu. Dann solltest du `macos-mcp` als verbunden sehen.

Steuerst du zusätzlich eine Windows-VM, benenne jeden Eintrag nach dem Ziel, etwa `macos-local` und `windows-vm`, damit der Agent den richtigen wählt. Die Windows-Seite behandelt [Windows-MCP in einer UTM-VM betreiben](/blogs/windows-mcp-server-for-mac-utm-vm), die Linux-Seite [Linux-Desktop-Steuerung mit MCP](/blogs/linux-mcp-server-ubuntu-desktop-control).

## Mit einem Agenten testen

Fang mit reinen Leseanfragen an, dann eine harmlose Aktion. Füge das ein:

```text
Using the macos-mcp server:
1. Take a screenshot and describe what is on screen.
2. List the open apps and windows.
3. Open TextEdit, type "hello from the agent", and read the text back from the UI.
4. Do not save the file and do not touch any other app.
Report what you did and any tool that failed.
```

Du solltest eine Screenshot-Beschreibung, eine Fensterliste und TextEdit mit deinem Text bekommen. Kommt der Screenshot leer zurück oder meldet das Tool einen Fehler, geh zur Fehlersuche.

Willst du den Lauf prüfen oder teilen: [Subclip](subclip:inline-test-recording) ist ein KI-Videoeditor, der MCP-Server anbinden kann und eine macOS-App hat. Das passt, um eine Bildschirmaufnahme zu einem kurzen Clip zu kürzen.

## Was Agenten können und was nicht

Agenten bedienen die meiste normale App-Oberfläche: Menüs, Buttons, Textfelder, Fensterverwaltung, Zwischenablage und skriptbare Apps. An bestimmten Stellen tun sie sich schwer.

- **Sichere Eingabefelder.** Passwortfelder aktivieren Secure Event Input, und macOS blockt dort synthetische Tastenanschläge. Die `macos-mcp`-README ist deutlich: "Some specialized input fields may not properly receive keystrokes."
- **System-Authentifizierungsdialoge.** Dieselbe README sagt, der Server "Cannot interact with system authentication dialogs." Die laufen in einem geschützten Kontext. Ein Mensch muss klicken.
- **Schlecht zugängliche Apps.** Apps mit eigengezeichneter Oberfläche geben der Accessibility-API wenig preis, also weicht der Agent auf Screenshots und Koordinaten aus.
- **Weitere Freigaben.** `macos-computer-use-mcp` nennt außerdem Automation (AppleScript-Steuerung von Kalender, Notizen, Mail und Ähnlichem) und Vollständigen Festplattenzugriff für Datei-Tools. Gib nur frei, was du brauchst.

## Einen macOS-MCP-Server in eine Electron-App einbauen

Ja, du kannst einen MCP-Server in eine Electron-App packen, sodass er auf dem Desktop des Nutzers landet. Bau aber einen schmalen für deine eigene App, statt einen Server auszuliefern, der alles steuert. So funktioniert das Modell:

1. Dein Electron-Hauptprozess startet einen mitgelieferten MCP-Server als Kindprozess. Der Server spricht stdio oder HTTP nur auf `127.0.0.1`.
2. Der MCP-Client des Nutzers (Claude, Cursor, VS Code) verbindet sich damit. Bei stdio startet der Client die Binary; bei HTTP trägt der Nutzer die lokale URL ein.
3. Die Tools, die du anbietest, sind app-spezifisch, etwa `myapp.get_ui_tree`, `myapp.click_element` und `myapp.get_logs`, nicht „klick irgendwo auf den Bildschirm“.

Knifflig sind die Freigaben. TCC bindet eine Freigabe an Code-Signatur, Bundle-Identifier und Pfad der App. Ist die App unsigniert oder ändert sich ihre Identität, behandelt macOS sie als neue App und fragt erneut. Quellen, die ich gefunden habe, sagen, dass Kindprozesse meist den verantwortlichen Prozess erben, die Kette aber reißen kann, und Electrons Standard-Helper-Bundle-ID ist generisch. Das sind Berichte aus Foren und Issue-Trackern, also teste es selbst.

So klappt es in der Praxis:

- Signiere mit einer stabilen Developer-ID-Identität und **notarisiere** die App. Halte die Bundle-ID über Updates hinweg konstant.
- Bau einen First-Run-Screen ein, der erklärt, warum du Bedienungshilfen und Bildschirmaufnahme brauchst, bevor macOS seinen Dialog zeigt.
- Inspizieren deine Tools nur die Oberfläche deiner eigenen App, brauchst du vielleicht keine der beiden Freigaben. Bevorzuge In-App-Hooks (eigener Renderer, DevTools-Protokoll oder IPC-Bridge) gegenüber Steuerung auf OS-Ebene.
- Liefere nie heimlich einen allgemeinen Computer-Use-Server mit. Das gibt jedem verbundenen Agenten den ganzen Mac des Nutzers.

## Fehlersuche

| Fehler oder Symptom | Ursache | Lösung |
|---|---|---|
| Screenshot ist leer oder das Tool meldet einen Fehler | Bildschirmaufnahme fehlt für die startende App | In Datenschutz & Sicherheit aktivieren, App beenden und neu öffnen |
| Klicks und Tippen bewirken nichts | Bedienungshilfen nicht freigegeben | Bedienungshilfen für Terminal oder Editor aktivieren, laut README auch für Python/uv, dann neu starten |
| `permission_denied` (Hybrid Computer Use) | OS-Freigabe fehlt | Upstream sagt: "Restore the operating-system permission and restart the provider." |
| Freigabeprüfung schlägt fehl, obwohl der übergeordnete Prozess Zugriff hat | Fehlalarm der Prüfung in `macos-mcp` | `MACOS_MCP_SKIP_PERMISSION_CHECK=1` setzen (macht daraus eine Warnung) |
| Tippen klappt, aber im Feld erscheint nichts | Sicheres oder spezielles Eingabefeld | Selbst tippen oder für den Test ein nicht sicheres Feld nehmen |
| Authentifizierungsdialog lässt sich nicht anklicken | "Cannot interact with system authentication dialogs" | Von Hand bestätigen |
| Server startet nicht | Python oder uv zu alt | `macos-mcp` braucht Python 3.11+, `macos-computer-use-mcp` braucht 3.12+ |
| Freigabe-Abfragen kommen nach Updates zurück | Die Freigabe hing an geändertem Binary-Pfad oder Signatur | Stabile signierte App nutzen oder neu freigeben |

## Sicherheit

Ein macOS-MCP-Server ist volle Desktop-Kontrolle. Was der Agent sieht, kann er anklicken, also behandle es, als würdest du jemandem deine Tastatur geben.

- Nimm für Agenten-Läufe einen separaten macOS-Nutzer oder besser eine VM. Siehe [UTM für macOS-Testautomatisierung](/blogs/utm-mcp-server-macos-test-automation).
- Schließe Passwortmanager, Banking-Tabs und Chat-Apps, bevor du anfängst.
- Vergib die minimalen Freigaben. Lass Vollständigen Festplattenzugriff und Automation weg, solange kein Tool sie braucht.
- Deaktiviere beliebige Shell- oder AppleScript-Tools, wenn du nur UI-Aktionen brauchst.
- Binde HTTP-Transporte an `localhost` und gib den Port nie nach außen frei.
- Stoppe den Server, wenn du fertig bist, und deinstalliere den launchd-Dienst, falls du einen installiert hast.
- Prüfe, was der Agent vorhat, bevor du destruktive Schritte bestätigst.

## Häufige Fragen

### Was ist ein macOS-MCP-Server?
Ein lokales Programm, das Desktop-Aktionen auf dem Mac (Screenshots, Klicks, Tippen, Accessibility-Baum, AppleScript) über das Model Context Protocol für einen KI-Agenten bereitstellt. Der Agent ruft diese Tools auf, statt dass du es tust.

### Welche Freigaben braucht ein macOS-MCP-Server?
Bedienungshilfen für Eingabe und UI-Inspektion und Bildschirmaufnahme für Screenshots. Manche Server nutzen zusätzlich Automation für AppleScript und Vollständigen Festplattenzugriff für Datei-Tools. Gib die Freigaben der App, die den Server startet.

### Kann ein Agent in Passwortfelder tippen?
In der Regel nicht. Sichere Eingabefelder blocken synthetische Tastenanschläge, und System-Authentifizierungsdialoge lassen sich mit diesen Servern nicht bedienen. Ein Mensch muss sie abschließen.

### Kann ich einen macOS-MCP-Server in eine Electron-App einbauen?
Ja. Starte ihn als Kindprozess über stdio oder localhost-HTTP, signiere und notarisiere die App und biete nur Tools für deine eigene App an. Freigabe-Abfragen hängen an der Identität deiner signierten App, also halte sie stabil.

### Ist ein macOS-MCP-Server auf meinem Haupt-Mac sicher?
Riskant. Der Agent kann in jeder offenen App als du handeln. Nimm zum Testen einen Wegwerf-Nutzer oder eine VM.

## Nächste Schritte

Lass denselben Agenten gegen einen Wegwerf-Gast laufen, das ist das sicherere Muster: [UTM für macOS-Testautomatisierung](/blogs/utm-mcp-server-macos-test-automation) und die CI-orientierte Variante in [Virtual-Machine-MCP-Server für macOS](/blogs/virtual-machine-mcp-server-macos-test-automation).

Wenn du selbst so einen Guide veröffentlichst, kann [Rankizz](rankizz:inline-guide-tracking) tracken, ob er für Begriffe wie „macos mcp“ rankt und von KI-Suchen zitiert wird.
