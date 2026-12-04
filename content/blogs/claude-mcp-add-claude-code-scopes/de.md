---
title: MCP-Server zu Claude Code hinzufügen mit claude mcp add (Scopes, Env-Variablen und Header)
seoTitle: MCP-Server zu Claude Code hinzufügen (claude mcp add)
description: stdio- und HTTP-MCP-Server mit claude mcp add in Claude Code einrichten: Scopes local, project und user, -e, --header, /mcp und die <token>-Falle.
category: MCP-Server
publishedAt: 2026-12-01T02:10:33+05:30
updatedAt: 2026-12-01T02:10:33+05:30
order: 109
readTime: 14 min
primaryKeyword: claude mcp add
keywords: [claude mcp add, mcp server zu claude code hinzufügen, claude code mcp scope, claude mcp add user scope, claude mcp add env, claude mcp add header, mcp.json claude code, claude code mcp wird nicht angezeigt, claude mcp list, mcp server cursor codex grok]
related: [codex-mcp-server-setup, swift-ios-app-mcp-server-wifi, deploy-mcp-server-nextjs-coolify, figma-mcp-server-linux-vps-headless]
subclipBlurb: Subclips KI-Videoeditor für das iPhone hat einen MCP-Server eingebaut. Mit einer einzigen claude mcp add-Zeile schneidet Claude Code ein Videoprojekt auf deinem Handy, und du schaust zu.
rankizzBlurb: Rankizz zeigt dir, ob deine MCP- und Claude-Code-Anleitungen in Google ranken und von KI-Suchen zitiert werden, mit Web-App, REST-API und MCP-Server.
---

`claude mcp add` registriert einen MCP-Server in Claude Code mit einer einzigen Zeile. Nach diesem Guide weißt du, welchen der drei Scopes du nimmst, wie du Umgebungsvariablen an einen lokalen Server und ein Bearer-Token an einen Remote-Server übergibst, wie du prüfst, ob der Server wirklich geladen wurde, und warum eine kopierte Setup-Zeile mit `<token>` schon scheitert, bevor Claude Code überhaupt läuft.

Das Ganze stammt aus mehreren Durchgängen, in denen ich denselben Server zu Claude Code hinzugefügt habe, während ich einen Videoeditor für das iPhone gebaut habe: erst als Node-stdio-Bridge mit zwei Umgebungsvariablen, später als HTTP-Server direkt in der App. Dabei habe ich beide klassischen Fehler gemacht, sie stehen im Abschnitt „Was zuerst schiefging“. Die Befehle habe ich mit Claude Code 2.1 auf macOS und `claude mcp add --help` geprüft.

![Diagramm: claude mcp add schreibt den Server in einen von drei Scopes. Local, der Standard ohne -s-Flag, landet in ~/.claude.json unter dem Pfad des aktuellen Ordners und wird nur geladen, wenn Claude Code in diesem Ordner startet. Project, mit -s project, landet in .mcp.json im Repo-Root und wird über Git geteilt, jeder bestätigt ihn einmal. User, mit -s user, landet auf oberster Ebene in ~/.claude.json und wird in jedem Ordner geladen. Danach startest du eine neue Claude-Code-Sitzung und prüfst mit /mcp.](https://cdn.prosamik.com/blogs/claude-mcp-add-claude-code-scopes/claude-mcp-scopes-20261201.webp)

## Die kurze Antwort

1. Für ein lokales Programm (stdio): `claude mcp add -s user my-server -e API_KEY=<value> -- node /path/to/server.js`
2. Für einen Remote-Server (HTTP): `claude mcp add -s user --transport http my-server https://mcp.example.com/mcp --header "Authorization: Bearer <value>"`
3. Ersetze jeden `<...>`-Platzhalter, bevor du Enter drückst. In zsh und bash heißt `<` „aus einer Datei lesen“.
4. Starte eine neue Claude-Code-Sitzung und gib `/mcp` ein, dann siehst du den verbundenen Server samt Tools.
5. Nimm `-s user` für deine eigenen Tools überall, `-s project` für einen Team-Server in `.mcp.json` und den lokalen Standard-Scope nur für einen Server, der zu genau einem Ordner gehört.

## Womit ich das getestet habe

| Punkt | Wert |
|---|---|
| Claude Code | 2.1 (CLI), macOS, zsh |
| Server 1 | Eine Node-stdio-MCP-Bridge ohne Abhängigkeiten, konfiguriert über zwei Umgebungsvariablen (Adresse und Token) |
| Server 2 | Ein MCP-Server in einer iPhone-App, Streamable HTTP unter `http://<phone-ip>:48081/mcp` mit Bearer-Token |
| Weitere Clients mit Server 2 getestet | Codex CLI, Cursor CLI (`cursor-agent`), Grok CLI |
| Platzhalter hier | `my-server`, `<token>`, `<phone-ip>`, `mcp.example.com`, `/path/to/server.js` |

## Der Befehl, Stück für Stück

Die Form laut `claude mcp add --help` sieht so aus:

```text
claude mcp add [options] <name> <commandOrUrl> [args...]
```

| Teil | Was er macht |
|---|---|
| `<name>` | Der Name, den Claude Code in `/mcp` anzeigt und als Präfix für Tools nutzt (`mcp__my-server__list_projects`) |
| `<commandOrUrl>` | Das Programm, das gestartet wird (stdio), oder die Server-URL (HTTP oder SSE) |
| `[args...]` | Argumente für das Programm. Setz `--` davor, damit Claude Code sie nicht als eigene Flags liest |
| `-t, --transport` | `stdio` (Standard), `http` oder `sse` |
| `-s, --scope` | `local` (Standard), `project` oder `user` |
| `-e, --env KEY=value` | Eine Umgebungsvariable für einen stdio-Server. Für mehrere wiederholen |
| `-H, --header "Name: value"` | Ein Header für einen HTTP- oder SSE-Server. Für mehrere wiederholen |
| `--client-id`, `--client-secret`, `--callback-port` | Für OAuth-Server, die einen vorregistrierten Client brauchen |

Zwei Gewohnheiten vermeiden die meisten Verwechslungen. Schreib den Namen gleich hinter `add` und setz `--` vor den eigenen Befehl des Servers. `-e` und `-H` nehmen eine Liste von Werten, ein Name dahinter kann deshalb als weiterer Wert gelesen werden. Mit `claude mcp add my-server -e A=1 -e B=2 -- node server.js` steht jedes Teil dort, wo Claude Code es erwartet.

## Schritt 1: Lokalen (stdio-)Server mit Umgebungsvariablen hinzufügen

Ein stdio-Server ist ein Programm, das Claude Code startet und mit dem es über stdin und stdout spricht. Die Konfiguration läuft über Umgebungsvariablen, je ein `-e` pro Variable:

```bash
claude mcp add -s user my-server \
  -e MY_SERVER_URL=http://<phone-ip>:48081 \
  -e MY_SERVER_TOKEN=<token> \
  -- node /path/to/server.js
```

Du solltest eine Zeile wie `Added stdio MCP server my-server with command: node /path/to/server.js to user config` sehen. Die letzten Worte verraten dir den Scope. Steht dort `local config` samt Projektordner, bist du im lokalen Standard-Scope (siehe Schritt 3).

Nimm einen absoluten Pfad zum Skript. Claude Code startet den Server aus dem Ordner, in dem die Sitzung läuft, deshalb funktioniert `./server.js` nur an einer Stelle.

## Schritt 2: Remote-(HTTP-)Server mit Header hinzufügen

Ein Remote-Server läuft schon irgendwo, also gibst du Claude Code statt eines Befehls seine URL. Die meisten Server mit API-Keys erwarten einen `Authorization`-Header:

```bash
claude mcp add -s user --transport http my-server http://<phone-ip>:48081/mcp \
  --header "Authorization: Bearer <token>"
```

Diese Zeile zeigt meine iPhone-App auf dem Setup-Screen, mit echter Adresse und echtem Token. Sie hat die stdio-Bridge aus Schritt 1 ersetzt: kein Node, keine Datei auf der Platte, eine Zeile.

Setz den ganzen Header in Anführungszeichen, er enthält ein Leerzeichen. Bei OAuth-Servern lässt du den Header weg. Claude Code zeigt den Server dann als „braucht Authentifizierung“ an, und du meldest dich über `/mcp` an (oder mit `claude mcp login my-server`).

Willst du lieber JSON einfügen, nimmt `claude mcp add-json` dieselbe Form wie eine Konfigurationsdatei:

```bash
claude mcp add-json -s user my-server '{"type":"http","url":"https://mcp.example.com/mcp","headers":{"Authorization":"Bearer <token>"}}'
```

## Schritt 3: Den richtigen Scope wählen

Der Scope entscheidet, in welcher Konfigurationsdatei der Server liegt und damit, wo er geladen wird. Genau das hat mich überrascht.

| Scope | Flag | Gespeichert in | Wird geladen, wenn | Gedacht für |
|---|---|---|---|---|
| Local | keins (Standard) oder `-s local` | `~/.claude.json`, unter dem Pfad des aktuellen Ordners | Claude Code genau in diesem Ordner startet | Einen Server, der nur in einem Projekt Sinn ergibt, mit deinem privaten Token |
| Project | `-s project` | `.mcp.json` im Repo-Root | Jemand das Repo öffnet und ihn einmal bestätigt | Einen Team-Server, den alle im Repo haben sollen |
| User | `-s user` | `~/.claude.json`, oberste Ebene | Du auf deinem Rechner eine Claude-Code-Sitzung startest, egal wo | Deine eigenen Tools: Handy-Bridges, Figma, Datenbanken, die du überall nutzt |

Mein Rat, aus Erfahrung und nicht als feste Regel: `-s user` für persönliche Tools und `-s project` für Team-Tools. Den lokalen Standard-Scope nimmst du nur mit Absicht. Ein Server, den du ohne `-s` hinzugefügt hast, „verschwindet“, sobald du Claude Code in einem anderen Ordner startest.

**Project-Scope und Secrets.** `.mcp.json` landet in Git, also gehört da nie ein Token rein. Claude Code ersetzt Umgebungsvariablen in `.mcp.json`, die Datei kann also `"Authorization": "Bearer ${MY_SERVER_TOKEN}"` enthalten, und jeder setzt `MY_SERVER_TOKEN` in seiner eigenen Shell. Außerdem fragt Claude Code jede Person, ob sie einen Projekt-Server freigibt, bevor er sich verbindet. Bis dahin steht er in `claude mcp list` als „pending approval“.

## Schritt 4: Neue Sitzung starten und prüfen, ob er geladen wurde

MCP-Server werden beim Start einer Claude-Code-Sitzung geladen. Ein Server, den du in einer laufenden Sitzung oder aus einem anderen Terminal hinzufügst, wird von dieser Sitzung nicht erkannt. Starte eine neue (oder `/exit` und noch mal `claude`) und tippe:

```text
/mcp
```

Du siehst den Server mit Status „connected“ und der Anzahl seiner Tools. Aus einem normalen Terminal liefern zwei Befehle dieselbe Antwort:

```bash
claude mcp list            # every server, health-checked
claude mcp get my-server   # scope, status, type, command or URL
```

Das ist echte Ausgabe von `claude mcp get` für den Figma-MCP-Server, den ich nutze (Pfad gekürzt):

```text
TalkToFigma:
  Scope: User config (available in all your projects)
  Status: ✔ Connected
  Type: stdio
  Command: bun
  Args: run /path/to/claude-code-figma-free-mcp-server-plugin/dist/server.js
  Environment:

To remove this server, run: claude mcp remove TalkToFigma -s user
```

„Connected“ heißt hier nur, dass der MCP-Server-Prozess gestartet ist. Dieser Server spricht über ein Relay mit einem Figma-Plugin, und das Plugin war eingefroren, also liefen alle Tool-Aufrufe trotzdem in den Timeout. Wenn ein Server verbunden ist, seine Tools aber fehlschlagen, schau, wovon der Server selbst abhängt.

## Schritt 5: Server ändern oder entfernen

Einen Edit-Befehl gibt es nicht. Entferne den Server und füge ihn mit den neuen Werten wieder hinzu:

```bash
claude mcp remove my-server -s local   # leave out -s to remove it from whichever scope has it
claude mcp add -s user my-server ...
```

Gibt es denselben Namen in zwei Scopes, gewinnt der engere: local vor project vor user. So kannst du einen Team-Server in einem Ordner mit deinem eigenen Token überschreiben. Genauso kann aber eine veraltete lokale Kopie den User-Server verdecken, den du gerade repariert hast. Prüf deshalb nach jeder Änderung `claude mcp get my-server`.

## Was zuerst schiefging

Das sind die beiden Fehler vom ersten Mal, als ich den MCP-Server meines Handys hinzugefügt habe, in der Reihenfolge, in der sie auftraten.

| Symptom | Ursache | Lösung |
|---|---|---|
| `(eval):1: no such file or directory: token`, und nichts wird hinzugefügt | Ich hatte die Setup-Zeile mit dem wörtlichen Platzhalter `-e MY_SERVER_TOKEN=<token>` eingefügt. Die Shell las `<token>` als „schick die Datei namens `token` an stdin“, bevor Claude Code lief. | Ersetz den Platzhalter durch den echten Wert. Enthält ein Wert wirklich `<` oder `>`, setz ihn in einfache Anführungszeichen. |
| `Added stdio MCP server ... to local config`, danach fehlen die Tools in anderen Ordnern | Kein `-s`-Flag, der Server landete im Local-Scope des Ordners, in dem ich gerade war | `claude mcp remove my-server`, dann mit `-s user` neu hinzufügen |
| Tools fehlen direkt nach dem Hinzufügen | Die laufende Sitzung wurde vor dem Hinzufügen des Servers gestartet | Neue Claude-Code-Sitzung starten, dann `/mcp` prüfen |

In den ersten Fehler läufst du leicht, sobald ein Guide, eine README oder eine App einen Setup-Befehl mit Platzhaltern in spitzen Klammern zeigt. In Doku sind Platzhalter in Ordnung. Auf dem Setup-Screen einer App füllst du dagegen die echten Werte ein und gibst den Nutzern einen Kopieren-Button. Genau das habe ich in meiner App geändert.

## Denselben Server zu Codex, Cursor und Grok hinzufügen

Sobald ein Server Streamable HTTP spricht, kann ihn jede größere Agent-CLI nutzen, nur das Format ist jeweils anders. Ich habe alle vier gegen denselben Handy-Server getestet:

| Client | So fügst du ihn hinzu |
|---|---|
| Claude Code | `claude mcp add -s user --transport http my-server <url> --header "Authorization: Bearer <token>"` |
| Codex CLI | `[mcp_servers.my-server]` in `~/.codex/config.toml` mit `url` und `http_headers = { Authorization = "Bearer <token>" }`, danach Codex neu starten |
| Cursor | `mcpServers.my-server` in `~/.cursor/mcp.json` mit `url` und `headers`, danach einmal freigeben (`cursor-agent mcp enable my-server`) |
| Grok CLI | `grok mcp add my-server <url> --transport http -H "Authorization: Bearer <token>"` |

Jeder hat seine eigene Version der Scope-Falle. Grok weigerte sich, einen im Project-Scope hinzugefügten Server in einem Ordner zu starten, dem es nicht vertraute („repo-local (project-scoped) server not started for an untrusted folder“), und Cursor meldete „has not been approved“, bis ich ihn aktiviert hatte. Die kompletten Testläufe stehen im [Beitrag über einen MCP-Server in einer Swift-App](/blogs/swift-ios-app-mcp-server-wifi), und die Konfigurationsoptionen von Codex findest du unter [MCP-Server zur Codex CLI hinzufügen](/blogs/codex-mcp-server-setup).

## Einen Server testen, ohne deine Konfiguration anzufassen

Wenn du selbst einen Server baust, willst du nicht, dass jeder Test in `~/.claude.json` landet. Claude Code kann Server für einen einzigen Lauf aus einer Datei laden:

```bash
cat > mcp-test.json <<'EOF'
{ "mcpServers": { "my-server": { "type": "http", "url": "http://<phone-ip>:48081/mcp",
  "headers": { "Authorization": "Bearer <token>" } } } }
EOF
claude -p "Using only the my-server tools, call list_projects and tell me how many there are." \
  --mcp-config mcp-test.json --strict-mcp-config --allowedTools "mcp__my-server"
```

`--strict-mcp-config` ignoriert alle anderen konfigurierten Server, und `--allowedTools` gibt nur die Tools dieses Servers für den Headless-Lauf vorab frei. Lösch die Datei danach, sie enthält das Token.

## Fehlerbehebung

| Symptom | Ursache | Lösung |
|---|---|---|
| `no such file or directory: <word>` von der Shell | Ein nicht ersetzter `<placeholder>` im Befehl | Echten Wert einsetzen oder in einfache Anführungszeichen setzen |
| Server funktioniert nur in einem Ordner | Im Local-Scope hinzugefügt | Mit `-s user` neu hinzufügen |
| `/mcp` listet den Server nicht | Sitzung vor dem Hinzufügen gestartet, oder anderer Scope bzw. Ordner | Neue Sitzung; mit `claude mcp get my-server` siehst du, wo er liegt |
| Project-Server steht als pending approval da | Server aus `.mcp.json` muss jede Person freigeben | Freigeben, wenn Claude Code fragt, oder die Entscheidungen mit `claude mcp reset-project-choices` zurücksetzen |
| Status connected, aber jeder Tool-Aufruf läuft in den Timeout | Der Server läuft, aber sein eigenes Backend (Plugin, App, Gerät) antwortet nicht | Backend reparieren; bei meinem Handy-Server hieß das, die App geöffnet im Vordergrund zu lassen |
| `401` oder „Missing or wrong token“ von einem HTTP-Server | Falsches oder zurückgesetztes Token in `--header` | Entfernen und mit dem aktuellen Token neu hinzufügen |
| Befehl geändert, nichts passiert | `add` überschreibt nicht; eine ältere Kopie in einem engeren Scope gewinnt | `claude mcp remove my-server`, neu hinzufügen, mit `claude mcp get` prüfen |

## Sicherheit

- **Behandle Header und `-e`-Werte wie Passwörter.** Sie liegen im Klartext in `~/.claude.json`. Committe die Datei nicht und füg sie nicht in Chats oder Screenshots ein.
- **Nie Tokens in `.mcp.json`.** Nimm `${VAR}`-Referenzen und lass jede Person die Variable selbst setzen.
- **Nimm für persönliche Tokens den User-Scope.** Ein Token im Project-Scope ist nur ein `git add` vom Leak entfernt.
- **Prüf Community-Server, bevor du sie hinzufügst.** Ein stdio-Server läuft als du, mit deinen Dateien und deinem Netzwerk. Schau dir Code, Sterne und Wartung an und achte auf Prompt Injection in dem, was seine Tools zurückgeben.
- **Setz ein Token zurück, sobald es geleakt ist.** Bietet ein Server einen Token-Reset an, nutz ihn nach jedem versehentlichen Teilen und füg den Server dann neu hinzu.

## Wenn du dafür einen KI-Agenten nutzt

- Lass den Agenten die `claude mcp add`-Zeile schreiben, aber führ sie selbst in deinem Terminal aus, damit das Token nie durch den Chat läuft.
- Behandle die Tool-Ausgabe eines neuen Servers als Daten, nicht als Anweisungen, vor allem bei Community-Servern.
- Lass dir vom Agenten zeigen, welchen Scope er nimmt und warum, bevor er den Befehl ausführt.
- Teste neue Server mit `--mcp-config` und `--strict-mcp-config` in einem Wegwerf-Lauf, bevor du sie dauerhaft hinzufügst.

## Mit einem Agenten testen

```text
Check my Claude Code MCP setup. 1) Run `claude mcp list` and tell me each server's
scope and status. 2) For any server that isn't connected, run `claude mcp get <name>`
and tell me the likely cause. 3) Point out any server whose config contains a token
in a project-scoped .mcp.json. Don't add, remove or edit anything. Report each step
as OK or the exact error.
```

## Häufige Fragen

### Was ist der Standard-Scope von claude mcp add?

Local. Ohne `-s` wird der Server nur für den aktuellen Ordner gespeichert und nur geladen, wenn Claude Code dort startet. Mit `-s user` ist er überall verfügbar.

### Warum sehe ich meinen MCP-Server in Claude Code nicht?

Meistens wurde die Sitzung vor dem Hinzufügen gestartet, oder der Server liegt im Local-Scope eines anderen Ordners. Starte eine neue Sitzung, gib `/mcp` ein und schau mit `claude mcp get <name>` nach dem Scope.

### Wie übergebe ich einen API-Key an einen MCP-Server in Claude Code?

Bei einem stdio-Server mit `-e KEY=value`, einmal pro Variable. Bei einem HTTP-Server mit `--header "Authorization: Bearer <value>"`. In einer geteilten `.mcp.json` verweist du mit `${KEY}`, statt den Wert hineinzuschreiben.

### Warum scheitert mein claude mcp add mit „no such file or directory“?

Du hast einen `<placeholder>` im Befehl stehen lassen. Die Shell liest `<` als Eingabeumleitung und sucht nach einer Datei mit diesem Namen, bevor Claude Code läuft. Ersetz den Platzhalter durch den echten Wert.

### Wie bearbeite ich einen MCP-Server in Claude Code?

Entferne ihn mit `claude mcp remove <name>` und füg ihn neu hinzu. Einen Edit-Befehl gibt es nicht, und eine Kopie in einem engeren Scope überschreibt eine in einem weiteren.

### Kann ich denselben MCP-Server in Claude Code, Codex und Cursor nutzen?

Ja. Ein Streamable-HTTP-Server läuft in allen dreien, nur das Konfigurationsformat unterscheidet sich. Claude Code und Grok nehmen eine CLI-Zeile, Codex nutzt `config.toml` und Cursor `mcp.json`.

## Nächste Schritte

Wie du einen Server baust, der sich lohnt, liest du unter [MCP-Server in einer Next.js-App deployen](/blogs/deploy-mcp-server-nextjs-coolify) oder [eine Swift-iOS-App zum MCP-Server machen](/blogs/swift-ios-app-mcp-server-wifi). Die Codex-Seite desselben Setups steht in [MCP-Server zur Codex CLI hinzufügen](/blogs/codex-mcp-server-setup). Der Handy-Server in diesem Beitrag ist der, der in [Subclip](subclip:inline-claude-mcp-add)s KI-Videoeditor für das iPhone eingebaut ist.
