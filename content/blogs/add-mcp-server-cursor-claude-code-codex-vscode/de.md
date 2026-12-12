---
title: Wie du einen Connect-Button mit einem Klick für Claude Code, Codex, Cursor und VS Code baust
seoTitle: MCP-Server mit einem Klick zu Cursor, Codex und VS Code
description: Wo Claude Code, Codex, Cursor, VS Code und Claude Desktop MCP-Server speichern und wie ein Connect-Button sicher zusammenführt, entfernt und testet.
category: MCP-Server
publishedAt: 2026-12-12T10:50:00+05:30
updatedAt: 2026-12-12T10:50:00+05:30
order: 161
readTime: 16 min
primaryKeyword: add mcp server to cursor
keywords: [add mcp server to cursor, cursor mcp.json, vscode mcp.json servers, codex config.toml mcp_servers, claude mcp add scope user, claude desktop mcp-remote header, mcp server mit einem klick installieren, mcp server config pfad mac, mcp server verbinden button, mcp config zusammenführen]
related: [claude-mcp-add-claude-code-scopes, codex-mcp-server-setup, what-is-mobile-mcp-server, oauth-gateway-self-hosted-mcp-claude-connectors]
subclipBlurb: Subclip ist ein KI-Videoeditor mit macOS-App und MCP-Server, und genau über so einen Connect-Ablauf mit einem Klick erreichen seine Tools Claude Code und Cursor.
rankizzBlurb: Rankizz trackt, ob deine Anleitungen zum MCP-Setup in Google ranken und von KI-Suchen zitiert werden, mit Web-App, REST-API und MCP-Server.
---

Um einen MCP-Server zu Cursor hinzuzufügen, legst du einen Eintrag unter `"mcpServers"` in `~/.cursor/mcp.json` (alle Projekte) oder `.cursor/mcp.json` (ein Projekt) an. Ein Remote-Server braucht eine `"url"` und, falls er ein Token nutzt, `"headers"`. Claude Code, Codex, VS Code und Claude Desktop setzen dieselbe Idee jeweils in einer anderen Datei und einem anderen Format um. Deshalb lohnt sich ein „Connect“-Button in deiner App: ein Klick, und das KI-Tool des Nutzers kann deinen Server verwenden.

Dieser Guide zeigt die Config-Datei und das Format jedes Tools (abgeglichen mit deren Doku) und dann, wie ein Connect-Button sie schreiben kann, ohne etwas kaputt zu machen: zusammenführen statt überschreiben, Backup anlegen, Dateien ablehnen, die er nicht parsen kann, sauber entfernen und mit einem echten MCP-Handshake testen. Der Code stammt aus [Mirror Howl](https://github.com/proSamik/mirror-howl), meiner eigenen Open-Source-Mac-App (AGPL-3.0), deren Bereich Settings, Agent genau das für ihren eingebauten MCP-Server macht. Die Dateien sind `MirrorHowlKit/Sources/MirrorHowlKit/AgentClients.swift`, `ConfigJSON.swift` und `Apps/MirrorHowlMac/AgentClientsView.swift`. Auf der [Projektseite von Mirror Howl](/projects/mirror-howl) findest du Screenshots, Features und alle Downloads an einem Ort.

```app-card
mirror-howl
```

![Die Geräteliste von Mirror Howl auf einem Mac: ein gekoppeltes iPhone, das seinen Bildschirm teilt, ein verbundenes iPad und zwei Android-Handys realme narzo N53, eines nicht verbunden und eines, das seinen Bildschirm teilt und anzeigt, jeweils mit Webcam-Schalter, Start bzw. Stop Sharing und Open, oben Pair New Device und das Zahnrad für die Einstellungen.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-device-list.webp)

![Diagramm: Connect mit einem Klick. Settings, Agent mit Connect, Test, Remove und New Token führt zu fünf Tools. Claude Code: führt claude mcp add --transport http --scope user aus. Codex: ~/.codex/config.toml mit einer Tabelle [mcp_servers.mirror-howl] mit url und http_headers. Cursor: ~/.cursor/mcp.json mit mcpServers, url und headers. VS Code: User/mcp.json mit servers, type http, url und headers. Claude Desktop: claude_desktop_config.json mit einer npx-mcp-remote-Brücke über stdio. Jeder Schreibvorgang ist sicher: andere Server und Schlüssel bleiben erhalten, ein .mirror-howl-backup wird gespeichert, die Datei wird atomar mit Modus 600 ersetzt, und JSON mit Kommentaren wird nie geschrieben. Test führt initialize und tools/list mit der gespeicherten URL und dem Token aus.](https://cdn.prosamik.com/blogs/add-mcp-server-cursor-claude-code-codex-vscode/one-click-connect-flow-20261212.webp)

## Die kurze Antwort

So fügst du einen Remote-MCP-Server (HTTP) mit Bearer-Token in jedes Tool ein. Ersetze `my-server`, die URL und `<token>`.

**Cursor**, `~/.cursor/mcp.json`:

```json
{
  "mcpServers": {
    "my-server": {
      "url": "http://127.0.0.1:48300/mcp",
      "headers": { "Authorization": "Bearer <token>" }
    }
  }
}
```

**VS Code**, die Nutzer-`mcp.json` (Befehlspalette, **MCP: Open User Configuration**):

```json
{
  "servers": {
    "my-server": {
      "type": "http",
      "url": "http://127.0.0.1:48300/mcp",
      "headers": { "Authorization": "Bearer <token>" }
    }
  }
}
```

**Codex**, `~/.codex/config.toml`:

```toml
[mcp_servers.my-server]
url = "http://127.0.0.1:48300/mcp"
http_headers = { Authorization = "Bearer <token>" }
```

**Claude Code**, über die CLI (User-Scope = alle Projekte):

```bash
claude mcp add --transport http --scope user my-server http://127.0.0.1:48300/mcp --header "Authorization: Bearer <token>"
```

**Claude Desktop**, `~/Library/Application Support/Claude/claude_desktop_config.json`, über die `mcp-remote`-Brücke:

```json
{
  "mcpServers": {
    "my-server": {
      "command": "npx",
      "args": ["-y", "mcp-remote", "http://127.0.0.1:48300/mcp", "--header", "Authorization:${MY_SERVER_AUTH}"],
      "env": { "MY_SERVER_AUTH": "Bearer <token>" }
    }
  }
}
```

Danach startest du das Tool neu oder lädst es neu (Details pro Tool weiter unten).

## Womit ich getestet habe

| Punkt | Wert |
|---|---|
| Mac | MacBook Air (Mac14,2), macOS 27.2.1 |
| App | Mirror Howl 0.4.0, MCP-Server auf `http://127.0.0.1:48300/mcp` |
| Claude Code | 2.1.346 (über den Connect-Button verbunden) |
| Andere Tools | Codex, Claude Desktop, Cursor und VS Code stehen auf diesem Mac als Not connected; ihre Formate stammen aus dem Code, seinen Unit-Tests und der Doku des jeweiligen Tools |
| Platzhalter | `<token>`, `my-server`, `MY_SERVER_AUTH` |

Für Cursor, VS Code, Codex und Claude Desktop habe ich auf diesem Mac nicht auf Connect geklickt, weil das die eigenen Config-Dateien des Nutzers ändern würde. Ihr Verhalten unten stammt aus dem Quellcode und seinen Unit-Tests in `AgentClientsTests.swift`, die gegen einen temporären Home-Ordner laufen.

## Wo jedes Tool seine MCP-Server speichert

| Tool | Datei (macOS) | Schlüssel oberster Ebene | Eintrag für Remote-Server | Neu laden |
|---|---|---|---|---|
| Cursor | `~/.cursor/mcp.json` (global), `.cursor/mcp.json` (Projekt) | `mcpServers` | `url`, optional `headers` | Settings, MCP; dort einschalten, falls aus |
| VS Code | Nutzer-`mcp.json` (MCP: Open User Configuration), `.vscode/mcp.json` (Workspace) | `servers` | `type: "http"`, `url`, optional `headers` | MCP: List Servers, dort starten |
| Codex | `~/.codex/config.toml` (oder `$CODEX_HOME/config.toml`) | Tabellen `[mcp_servers.<name>]` | `url`, dazu `http_headers` oder `bearer_token_env_var` | Neue Session; `/mcp` listet ihn |
| Claude Code | `~/.claude.json` (Local- und User-Scope), `.mcp.json` (Project-Scope) | verwaltet von `claude mcp` | `--transport http <name> <url> --header` | Neue Session; `/mcp` listet ihn |
| Claude Desktop | `~/Library/Application Support/Claude/claude_desktop_config.json` | `mcpServers` | ein Befehl (stdio); Remote-Server über eine Brücke wie `mcp-remote` | Beenden und neu öffnen |

Hinweise aus der Doku der Tools, damit dein Button dazu passt:

- **Cursor**: Laut Doku legst du `~/.cursor/mcp.json` in deinem Home-Ordner an, wenn die Tools überall verfügbar sein sollen, oder `.cursor/mcp.json` in einem Projekt. Remote-Server nutzen `url` mit einem optionalen `headers`-Objekt.
- **VS Code**: Das vom Editor verwaltete Format nutzt `"servers"` mit `"type": "http"`, `"url"` und optional `"headers"`. **MCP: Open User Configuration** öffnet die `mcp.json` des Profils; auf einem Mac mit Standardprofil ist das `~/Library/Application Support/Code/User/mcp.json`, und genau dort schreibt Mirror Howl. Die MCP-Doku von VS Code ändert sich gerade schnell: Die aktuelle Referenz beschreibt auch neuere Copilot-Config-Dateien (`~/.copilot/mcp-config.json` und `.mcp.json`, die `mcpServers` nutzen) und sagt, dass der lokale Harness, der `.vscode/mcp.json` liest, für neue Copilot-Setups veraltet ist. Prüf die aktuelle Referenz, bevor du auslieferst.
- **Codex**: Jeder Server ist eine Tabelle `[mcp_servers.<server-name>]`. Streamable-HTTP-Server brauchen `url`; `bearer_token_env_var` nennt eine Umgebungsvariable für das Bearer-Token im `Authorization`-Header, und `http_headers` enthält feste Header-Werte. `CODEX_HOME` verschiebt den ganzen Ordner. `codex mcp add <name> --url <url>` fügt einen Server über die Kommandozeile hinzu.
- **Claude Code**: `claude mcp add --transport http <name> <url> --header "Authorization: Bearer ..."`. Local-Scope (der Standard) und User-Scope landen in `~/.claude.json`; Project-Scope geht in `.mcp.json` im Projekt. Die Scopes habe ich in [claude mcp add und seine Scopes](/blogs/claude-mcp-add-claude-code-scopes) erklärt.
- **Claude Desktop**: Die Config-Datei ist `~/Library/Application Support/Claude/claude_desktop_config.json` (Settings, Developer, Edit Config), mit `mcpServers`-Einträgen, die lokale Befehle starten. Für einen Remote-Server überbrückt das Paket `mcp-remote` stdio zu HTTP. Sein README packt den Header in eine Umgebungsvariable ohne Leerzeichen um den Doppelpunkt (`"Authorization:${AUTH_HEADER}"`), weil manche Clients Leerzeichen in `args` nicht escapen, wenn sie `npx` starten.

Mehr zu Codex findest du in [Codex MCP-Server einrichten](/blogs/codex-mcp-server-setup).

## So sieht der Connect-Button aus

Der Bereich Settings, Agent in Mirror Howl listet die fünf Tools, jedes mit seinem Status und einem Button: **Connect**, wenn es nicht verbunden ist, **Test** und **Remove**, wenn es verbunden ist, **Update**, wenn das gespeicherte Token alt ist.

![Der Bereich Settings, Agent in Mirror Howl: MCP-Server Running auf http://127.0.0.1:48300/mcp; unter Connect AI tools steht Claude Code auf Connected mit den Buttons Test und Remove, Codex, Claude Desktop, Cursor und VS Code stehen auf Not connected mit Connect-Buttons; ein Hinweis erklärt, dass Connect diesen Server und sein Token in die Einstellungen des Tools schreibt, alles andere dort behält und neben der Datei ein Backup speichert (.mirror-howl-backup), und dass New Token jedes verbundene Tool aktualisiert.](https://cdn.prosamik.com/blogs/add-mcp-server-cursor-claude-code-codex-vscode/agent-settings-connect-20261212.webp)

Der Status jeder Zeile kommt aus einer Prüfung pro Tool:

| Status | Bedeutung | Button |
|---|---|---|
| Connected | Ein Eintrag für diesen Server existiert und hat das aktuelle Token | Test, Remove |
| Connected, needs the new token | Ein Eintrag existiert, aber mit altem Token | Update, Remove |
| Not connected | Das Tool ist installiert, kein Eintrag | Connect |
| Not installed | Keine App, keine CLI und kein Config-Ordner gefunden | Connect (für Claude Code ohne CLI deaktiviert) |
| Config not readable | Die Datei hat Kommentare oder ist kein gültiges JSON | keiner, dazu die Fehlermeldung |

„Installiert“ wird pro Tool erkannt: die `claude`-CLI für Claude Code; `codex`, `Codex.app` oder `~/.codex` für Codex; `Claude.app` oder sein Application-Support-Ordner für Claude Desktop; `Cursor.app` oder `~/.cursor` für Cursor; `Visual Studio Code.app` oder `~/Library/Application Support/Code` für VS Code.

## Regel 1: „Unseren“ Eintrag über Name oder Adresse finden

Nutzer fügen Server von Hand unter eigenen Namen hinzu. Sucht dein Button nur nach `my-server`, legt er neben dem `phone`-Eintrag des Nutzers, der auf dieselbe URL zeigt, einen zweiten an. Mirror Howl behandelt einen Eintrag als eigenen, wenn der Name einer seiner bekannten Namen ist oder der Text des Eintrags auf seine lokale Adresse zeigt, in jeder Loopback-Schreibweise:

```swift
public static let knownNames = ["mirror-howl", "mirror_howl", "mirrorhowl"]

func pointsHere(_ text: String) -> Bool {
    guard let port = URL(string: url)?.port else { return false }
    return ["127.0.0.1:\(port)/mcp", "localhost:\(port)/mcp", "[::1]:\(port)/mcp"].contains { text.contains($0) }
}

func ours(name: String, text: String) -> Bool { Self.knownNames.contains(name) || pointsHere(text) }
```

Bei Connect behält der erste passende Eintrag seinen Namen und bekommt die neue URL und das neue Token; Duplikate werden entfernt. Der Unit-Test `anEntryUnderAnotherNameIsUpdatedNotDuplicated` startet mit zwei Einträgen, `phone` (localhost, altes Token) und `mirror_howl`, und endet mit einem Eintrag, `phone`, mit dem aktuellen Token.

Dieselbe Prüfung steckt hinter „Connected, needs the new token“: Ein Eintrag ist nur aktuell, wenn sein Text das aktuelle Token enthält.

## Regel 2: Zusammenführen, Reihenfolge behalten, Zahlen so lassen, wie sie geschrieben sind

Eine Config-Datei gehört dem Nutzer. Dein Button sollte genau einen Eintrag ändern und jedes andere Byte, wo möglich, in Ruhe lassen. Das `ConfigJSON` von Mirror Howl ist ein kleiner JSON-Typ genau dafür:

- Objekte behalten die Reihenfolge ihrer Schlüssel (ein Array aus Paaren, kein Dictionary).
- Zahlen behalten ihren exakten Text, also bleibt `1.50` `1.50` und `1e3` bleibt `1e3`.
- Es ist striktes JSON: Eine Datei mit Kommentaren (JSONC) wird nicht gelesen und deshalb nie neu geschrieben.
- Die Ausgabe ist mit zwei Leerzeichen eingerückt und endet mit einem Zeilenumbruch, so wie diese Tools sie schreiben.

Der Unit-Test `cursorKeepsOtherServersAndSettingsInOrder` startet mit dieser `~/.cursor/mcp.json`:

```json
{
  "theme": "dark",
  "mcpServers": {
    "other": { "command": "node", "args": ["x.js"], "timeout": 1.50 }
  },
  "zeta": 1e3
}
```

Nach Connect sind die Schlüssel oberster Ebene weiterhin `theme`, `mcpServers`, `zeta` in dieser Reihenfolge, die Server sind `other` und dann `mirror-howl`, `"timeout": 1.50` und `"zeta": 1e3` sind unverändert, und Apples eigenes `JSONSerialization` kann die Datei weiterhin parsen. Nach Remove enthält `mcpServers` wieder nur `other`.

Für Codex gilt dieselbe Idee bei TOML. Mirror Howl parst nicht die ganze Datei; es findet die Tabellen `[mcp_servers.NAME]` (und ihre Untertabellen wie `[mcp_servers.NAME.env]`) als Zeilenbereiche und fasst nur diese an. Der Test `codexTomlKeepsEverythingElse` nutzt diese Datei:

```toml
model = "gpt-5"

[mcp_servers.other]
command = "npx"
args = ["-y", "thing"]

[mcp_servers.other.env]
KEY = "x"

[profiles.fast]
model = "mini"
```

Connect hängt diesen Block an und lässt alles darüber unangetastet (der Test prüft, dass die neue Datei mit dem Originaltext beginnt):

```toml
[mcp_servers.mirror-howl]
url = "http://127.0.0.1:48300/mcp"
http_headers = { Authorization = "Bearer <token>" }
```

Ein neues Token ersetzt den Block, statt einen zweiten anzulegen, und Remove liefert die Originaldatei plus abschließenden Zeilenumbruch zurück.

## Regel 3: Backup, atomar schreiben, Rechte behalten

Jeder Schreibvorgang läuft über eine Funktion:

```swift
func write(_ text: String, to url: URL, existed: Bool) throws {
    let fm = FileManager.default
    let real = url.resolvingSymlinksInPath()
    try fm.createDirectory(at: real.deletingLastPathComponent(), withIntermediateDirectories: true)
    var permissions = 0o600
    if existed {
        let backup = URL(fileURLWithPath: real.path + ".mirror-howl-backup")
        try? fm.removeItem(at: backup)
        try fm.copyItem(at: real, to: backup)
        if let p = (try? fm.attributesOfItem(atPath: real.path))?[.posixPermissions] as? Int { permissions = p }
    }
    try Data(text.utf8).write(to: real, options: .atomic)
    try fm.setAttributes([.posixPermissions: permissions], ofItemAtPath: real.path)
}
```

Wovor jede Zeile schützt:

- **Configs als Symlink** (Dotfiles-Repos) werden dort geschrieben, wohin der Link zeigt, sodass der Link erhalten bleibt.
- **Ein Backup neben der Datei** (`mcp.json.mirror-howl-backup`) lässt den Nutzer die Änderung von Hand rückgängig machen.
- **Atomares Ersetzen** heißt: Ein Absturz hinterlässt nie eine halbe Datei.
- **Rechte:** Eine bestehende Datei behält ihren Modus; eine neue Datei bekommt `0600`, nur für den Besitzer lesbar, weil sie ein Token enthält. Der Test `vsCodeUsesServersWithTypeHTTP` prüft, dass die neue Datei den Modus `0o600` hat.

## Regel 4: Ablehnen, was du nicht lesen kannst

VS-Code-Nutzer haben oft Kommentare in `mcp.json`, und die Einstellungen von Cursor lassen sich von Hand bearbeiten. Wirft dein Parser Kommentare weg, hast du gerade die Notizen des Nutzers gelöscht. Mirror Howl lehnt stattdessen ab:

```text
~/Library/Application Support/Code/User/mcp.json has comments or is not valid JSON, so Mirror Howl left it unchanged. Add the entry by hand (below).
```

Die Zeile zeigt „Config not readable“, und der Abschnitt Set up by hand enthält genau das JSON zum Einfügen. Der Test `aFileWithCommentsIsNeverWritten` prüft, dass die Datei danach Byte für Byte gleich ist und kein Backup angelegt wurde.

## Regel 5: Die CLI des Tools ihre eigene Datei verwalten lassen

Claude Code speichert in `~/.claude.json` viel mehr als MCP-Server und schreibt die Datei während der Laufzeit neu. Deshalb schreibt Mirror Howl sie nie direkt. Connect entfernt eigene Einträge im User-Scope mit `claude mcp remove <name> --scope user` und führt dann aus:

```bash
claude mcp add --transport http --scope user mirror-howl http://127.0.0.1:48300/mcp --header "Authorization: Bearer <token>"
```

Remove führt `claude mcp remove mirror-howl --scope user` aus. Für die Statusanzeige wird `~/.claude.json` trotzdem gelesen. Die CLI wird über den `PATH` der Login-Shell gefunden (Apps, die aus dem Finder gestartet werden, bekommen ihn nicht), plus die üblichen Installationsordner wie `~/.local/bin`, `~/.claude/local`, `/opt/homebrew/bin` und `/usr/local/bin`. Gibt es kein `claude`, steht in der Zeile Not installed und Connect ist deaktiviert. Auf meinem Mac nach Connect:

```bash
claude mcp list
```

```text
mirror-howl: http://127.0.0.1:48300/mcp (HTTP) - ✔ Connected
```

## Regel 6: Claude Desktop braucht eine Brücke

Claude Desktop startet lokale Server als Befehle, also braucht ein HTTP-Server eine stdio-Brücke. Mirror Howl schreibt einen `mcp-remote`-Eintrag mit dem vollen Pfad zum gefundenen `npx`, dem Header in einer Umgebungsvariable und ohne Leerzeichen nach dem Doppelpunkt, so wie `mcp-remote` es dokumentiert:

```json
"mirror-howl": {
  "command": "/opt/homebrew/bin/npx",
  "args": ["-y", "mcp-remote", "http://127.0.0.1:48300/mcp", "--header", "Authorization:${MIRROR_HOWL_AUTH}"],
  "env": { "MIRROR_HOWL_AUTH": "Bearer <token>" }
}
```

Wird `npx` nicht gefunden, warnt die Zeile: „Claude Desktop starts the connection with Node.js (npx), which was not found. Install Node.js first.“ Nach Connect muss der Nutzer Claude Desktop beenden und neu öffnen.

## Regel 7: Mit einem echten Handshake testen, mit dem, was gespeichert wurde

Ein grünes „Connected“ beweist nur, dass eine Datei geschrieben wurde. **Test** liest die URL und den `Authorization`-Header aus der Config des Tools zurück (die TOML-Tabelle bei Codex, die `mcp-remote`-args und env bei Claude Desktop, `url` und `headers` bei den übrigen) und macht dann, was das Tool auch machen wird:

1. `initialize` mit Protokollversion `2025-06-18` und Client-Name `mirror-howl-connection-test`.
2. `tools/list`, wobei die Tools gezählt werden.

Die möglichen Meldungen sind konkret:

- „Works: Claude Code can use 29 Mirror Howl tools.“
- „The saved token is old. Click Update to save the current one.“ (HTTP 401 oder 403)
- „Mirror Howl did not answer at http://127.0.0.1:48300/mcp. If the port changed, click Update.“
- „Node.js is missing, so Claude Desktop cannot start the connection. Install Node.js, then test again.“
- „Not connected yet. Click Connect first.“

Das hat Test auf meinem Mac angezeigt. Auch die Statuszeile des Servers hat den Test-Client bemerkt, „mirror-howl-connection-test connected, last tool: launch_app“:

![Der Bereich Settings, Agent in Mirror Howl nach einem Klick auf Test für Claude Code: Die Serverzeile sagt mirror-howl-connection-test connected, last tool launch_app, und unter Claude Code, Connected, steht die Meldung Works: Claude Code can use 29 Mirror Howl tools.](https://cdn.prosamik.com/blogs/add-mcp-server-cursor-claude-code-codex-vscode/agent-settings-test-works-20261212.webp)

Dieselbe Prüfung kannst du von Hand mit `curl` machen. Ohne Token antwortet der Server mit 401 und einer Meldung, die dem Nutzer sagt, wo er das Token findet:

```text
HTTP/1.1 401 Unauthorized
Content-Type: application/json

{"error":"Missing or wrong token. Copy it from Mirror Howl on the Mac (Agent panel)."}
```

## Regel 8: Tokens überall rotieren

Klickt der Nutzer auf **New Token** (oder ändert sich der Port), wird jedes Tool, das mit den alten Werten verbunden war, mit den neuen erneut verbunden, und seine Zeile zeigt „Updated with the new token.“ Ohne das macht das Rotieren eines geleakten Tokens still und leise jeden Agenten kaputt. Der Test `codexTomlKeepsEverythingElse` prüft, dass ein rotiertes Token den Codex-Block ersetzt, statt einen zweiten hinzuzufügen.

## Regel 9: Immer „Set up by hand“ anbieten

Nicht jeder nutzt eines der fünf Tools, und manche halten ihre Configs in einem Repo. Unter den Buttons hat Set up by hand eine Auswahl (die fünf Tools plus „Other (stdio)“) und den exakten Text zum Einfügen. Das Token wird auf dem Bildschirm als `<token>` verborgen, bis du auf **Show Token** klickst, und **Copy** kopiert immer den echten Wert. Für reine stdio-Clients gibt es den Node-Proxy ohne Abhängigkeiten aus dem Repository:

```bash
claude mcp add mirror-howl -e MIRROR_HOWL_TOKEN=<token> -- node /path/to/mirror-howl/mcp/mirror-howl-mcp.mjs
```

Das README beschreibt all das unter [Connect an agent](https://github.com/proSamik/mirror-howl#8-connect-an-agent).

## Bau deinen eigenen: eine Checkliste

1. Eine Funktion pro Tool, die den Config-Pfad liefert und Overrides wie `CODEX_HOME` beachtet.
2. Eine Statusprüfung: installiert, verbunden (über Name oder Adresse), aktuell (Token passt), lesbar.
3. Connect: lesen, strikt parsen, den ersten passenden Eintrag aktualisieren oder einen hinzufügen, Duplikate entfernen, mit Backup, atomarem Ersetzen und sicheren Rechten schreiben.
4. Die CLI des Tools nutzen, wo sie die Datei verwaltet (Claude Code).
5. Remove: jeden eigenen Eintrag entfernen, sonst nichts.
6. Test: das Gespeicherte zurücklesen, `initialize`, `tools/list`.
7. Bei Token- oder Portwechsel alles neu verbinden.
8. Unit-Tests gegen einen temporären Home-Ordner für jedes Format, auch für eine Datei mit Kommentaren, einen Symlink und einen doppelten Eintrag.
9. Ein Text für die manuelle Einrichtung für alles andere.

## Fehlerbehebung

| Fehler oder Symptom | Ursache | Lösung |
|---|---|---|
| `... has comments or is not valid JSON, so Mirror Howl left it unchanged. Add the entry by hand (below).` | JSONC oder ein Syntaxfehler in der Config | Den Eintrag aus Set up by hand einfügen oder die Kommentare entfernen |
| `Claude Code is not installed on this Mac. Install it, then click Connect again.` | Kein `claude` im `PATH` der Login-Shell oder in den üblichen Ordnern | Claude Code installieren, dann Refresh |
| `Claude Code could not add the server: ...` | Die CLI hat einen Fehler zurückgegeben | Dasselbe `claude mcp add` im Terminal ausführen, um die ganze Meldung zu sehen |
| `The saved token is old. Click Update to save the current one.` | Das Token wurde ersetzt | Auf Update klicken |
| `Node.js is missing, so Claude Desktop cannot start the connection.` | Kein `npx` | Node.js installieren |
| Die Zeile zeigt Connected, aber das Tool listet den Server nicht | Das Tool hat nicht neu geladen | Neue Session in Claude Code oder Codex; Claude Desktop neu öffnen; in Cursor Settings, MCP; in VS Code MCP: List Servers |
| `{"error":"Missing or wrong token. ..."}` von `curl` | Kein oder falscher `Authorization`-Header | Das Token aus Settings, Agent kopieren |

## Sicherheit

- **Die Config enthält ein Token.** Neue Dateien bekommen `0600`. Committe `mcp.json`, `.mcp.json` oder `config.toml` nicht mit einem Token darin; für Projektdateien sind Umgebungsvariablen besser (`bearer_token_env_var` in Codex, `${input:...}` oder env-Referenzen, wo das Tool sie unterstützt).
- **Nur Loopback.** Der Server von Mirror Howl lauscht auf `127.0.0.1`. Ein Connect-Button für einen Server im Netzwerk sollte HTTPS und ein eingeschränktes Token nutzen.
- **Backup anlegen und dem Nutzer Bescheid sagen.** Der Hinweis unter der Liste sagt genau, was Connect schreibt und wo das Backup liegt.
- **Bei Leaks rotieren.** New Token aktualisiert jedes verbundene Tool mit einem Klick.

## Wenn du dafür einen KI-Agenten einsetzt

Agenten können diese Dateien gut bearbeiten, aber genauso gut plattmachen. Bitte um die sichere Variante:

- „Zeig mir den Diff, bevor du `~/.cursor/mcp.json` schreibst; behalte jeden anderen Server und Schlüssel.“
- „Wenn die Datei Kommentare hat, hör auf und gib mir den Eintrag zum Einfügen.“
- „Pack das Token in eine Umgebungsvariable, nicht in eine Projektdatei.“
- Füg das Token selbst nie in den Chat ein; lass die App oder die CLI es schreiben.

```text
Add my MCP server to Cursor and Codex without changing anything else:
- URL http://127.0.0.1:48300/mcp, token in the environment variable MY_SERVER_TOKEN.
- Cursor: ~/.cursor/mcp.json, key mcpServers, name my-server, url plus headers.
- Codex: ~/.codex/config.toml, table [mcp_servers.my-server] with url and bearer_token_env_var = "MY_SERVER_TOKEN".
Back up each file first, show me the diff, and write only after I say yes.
```

## Häufige Fragen

### Wie füge ich einen MCP-Server zu Cursor hinzu?

Leg einen Eintrag unter `"mcpServers"` in `~/.cursor/mcp.json` für alle Projekte an oder in `.cursor/mcp.json` für ein einzelnes Projekt. Ein Remote-Server braucht `"url"` und, für ein Token, `"headers": {"Authorization": "Bearer <token>"}`. Prüf ihn danach in den MCP-Einstellungen von Cursor.

### Wo liegt die mcp.json von VS Code auf einem Mac?

Öffne sie über die Befehlspalette mit MCP: Open User Configuration. Mit dem Standardprofil liegt sie in `~/Library/Application Support/Code/User/mcp.json`. Workspace-Server gehören in `.vscode/mcp.json`. VS Code nutzt den Schlüssel `servers` und `"type": "http"` für Remote-Server.

### Wie füge ich einen HTTP-MCP-Server zu Codex hinzu?

Ergänze in `~/.codex/config.toml` eine Tabelle `[mcp_servers.<name>]` mit `url` und für das Token entweder `bearer_token_env_var` oder `http_headers`. Oder führ `codex mcp add <name> --url <url>` aus.

### Warum nicht einfach direkt in ~/.claude.json schreiben?

Claude Code verwaltet diese Datei und speichert darin viel mehr als MCP-Server. Nutze `claude mcp add --scope user` und `claude mcp remove` und lies die Datei nur, um den Status anzuzeigen.

### Unterstützt Claude Desktop Remote-MCP-Server in seiner Config-Datei?

Die Config-Datei startet lokale Befehle. Um von dort einen HTTP-Server zu erreichen, nutzt du eine Brücke wie `mcp-remote`, gestartet mit `npx`, wobei der Header über eine Umgebungsvariable übergeben wird.

### Wie vermeide ich, die Config eines Nutzers kaputt zu machen?

Strikt parsen und Dateien mit Kommentaren ablehnen, nur den eigenen Eintrag ändern, Schlüsselreihenfolge und Zahlentext erhalten, die alte Datei sichern, atomar ersetzen und die Rechte behalten. Danach mit einem echten `initialize` und `tools/list` testen.

## Nächste Schritte

Den kompletten MCP-Server von Mirror Howl siehst du in [Was ist ein mobiler MCP-Server?](/blogs/what-is-mobile-mcp-server), und die App bekommst du im [neuesten Release](https://github.com/proSamik/mirror-howl/releases/latest) oder auf der [Projektseite](/projects/mirror-howl). Für Details zu den einzelnen Tools lies [claude mcp add und seine Scopes](/blogs/claude-mcp-add-claude-code-scopes) und [Codex MCP-Server einrichten](/blogs/codex-mcp-server-setup).

Wenn du eine kurze Demo deines Connect-Buttons machst: [Subclip](subclip:inline-demo-recording) ist ein KI-Videoeditor mit macOS-App, der aus der Bildschirmaufnahme einen Clip macht. Und wenn du das Setup deines MCP-Servers dokumentierst, kann [Rankizz](rankizz:inline-guide-tracking) tracken, ob die Anleitung für Begriffe wie „add mcp server to cursor“ rankt und von KI-Suchen zitiert wird.
