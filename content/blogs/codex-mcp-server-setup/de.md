---
title: MCP-Server in Codex CLI einrichten (config.toml und codex mcp add)
seoTitle: MCP-Server in Codex CLI einrichten (config.toml)
description: So bindest du stdio- und Remote-MCP-Server in OpenAI Codex ein: mit codex mcp add oder config.toml, Bearer-Token, OAuth-Login, Timeouts und Tool-Limits.
category: KI-Agenten
publishedAt: 2026-11-18T21:31:45+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 45
readTime: 8 min
primaryKeyword: codex mcp server
keywords: [codex mcp server, codex mcp add, codex config.toml mcp, codex cli mcp oauth, mcp_servers config, mcp server einrichten]
related: [deploy-mcp-server-nextjs-coolify, codex-daily-email-automation, launch-ios-app-app-store-with-codex, self-host-openseo]
subclipBlurb: Mit Subclip nimmst du Screen-Demos auf und schneidest sie, praktisch um einem Teammitglied zu zeigen, wie ein MCP-Tool-Call in Codex aussieht.
rankizzBlurb: Rankizz bietet einen MCP-Server für SEO- und KI-Suchdaten, ein Beispiel für einen Remote-Server, den du mit Codex verbinden kannst.
---

Codex CLI verbindet sich auf zwei Wegen mit MCP-Servern: über den Befehl `codex mcp add` oder über eine `[mcp_servers.<name>]`-Tabelle in `config.toml`. Beide führen zum selben Ergebnis, nämlich einem Server, dessen Tools Codex aufrufen kann. Diese Anleitung stützt sich auf die MCP-Doku von OpenAI für Codex und zeigt keine echten Serverlisten oder Tokens.

Ich habe nicht jeden Befehl unten auf einem frischen Rechner durchgespielt. Befehle und Schlüssel stammen aus der offiziellen Doku, und alles, was die Doku nicht abdeckt, ist markiert.

![Diagramm: Ein lokaler stdio-Server, angelegt mit codex mcp add <name> -- <command>, und ein entfernter Streamable-HTTP-Server mit --url schreiben beide eine Tabelle [mcp_servers.<name>] in config.toml. Die Datei ist entweder ~/.codex/config.toml für alle Projekte oder .codex/config.toml nur für vertrauenswürdige Projekte. Desktop-App, Codex CLI und IDE-Erweiterung teilen sie, und du prüfst mit codex mcp list oder /mcp.](https://cdn.prosamik.com/blogs/codex-mcp-server-setup/codex-mcp-add-config-toml-diagram-20261214.webp)

## Die schnelle Antwort

Für einen lokalen Server, der einen Befehl ausführt, nimmst du `codex mcp add <server-name> -- <command>`. Für einen Remote-Server nimmst du `codex mcp add <server-name> --url https://mcp.example.com`. Wenn der Server OAuth nutzt, startest du `codex mcp login <server-name>`. Was verbunden ist, siehst du mit `codex mcp list` oder mit `/mcp` in der Codex-TUI.

```bash
codex mcp add context7 -- npx -y @upstash/context7-mcp
codex mcp add my-remote --url https://mcp.example.com
codex mcp login my-remote
codex mcp list
```

## Umgebung

| Punkt | Wert |
| --- | --- |
| Client | OpenAI Codex CLI |
| Globale Config | `~/.codex/config.toml` |
| Projekt-Config | `.codex/config.toml` (nur vertrauenswürdige Projekte) |
| Geteilt von | ChatGPT-Desktop-App, Codex CLI und IDE-Erweiterung |
| Installation (laut Doku) | `curl -fsSL https://chatgpt.com/codex/install.sh \| sh` unter macOS und Linux |

Laut Doku teilen sich Desktop-App, CLI und IDE-Erweiterung eine Config-Datei. Ein Server, den du einmal hinzufügst, ist also in allen dreien sichtbar.

## Schritt 1: lokalen (stdio) Server hinzufügen

Ein stdio-Server ist ein Befehl, den Codex startet und mit dem es über Standard-Ein- und -Ausgabe spricht.

```bash
codex mcp add <server-name> --env VAR1=VALUE1 -- <stdio server-command>
```

Das `--` trennt die Flags von Codex vom Server-Befehl. Das Beispiel aus der Doku lautet `codex mcp add context7 -- npx -y @upstash/context7-mcp`. Derselbe Server in `config.toml`:

```toml
[mcp_servers.context7]
command = "npx"
args = ["-y", "@upstash/context7-mcp"]
env_vars = ["LOCAL_TOKEN"]

[mcp_servers.context7.env]
MY_ENV_VAR = "MY_ENV_VALUE"
```

Die Doku nennt diese stdio-Schlüssel: `command` (Pflicht), `args`, `env`, `env_vars` und `cwd`. `env_vars` listet Variablen auf, die aus deiner Shell durchgereicht werden. So bleiben die Werte aus der Datei raus.

## Schritt 2: Remote-Server (Streamable HTTP) hinzufügen

```bash
codex mcp add <server-name> --url https://mcp.example.com
```

In `config.toml` nutzt ein Remote-Server `url` und optional ein Bearer-Token, das aus einer Umgebungsvariable gelesen wird:

```toml
[mcp_servers.my_remote]
url = "https://mcp.example.com/mcp"
bearer_token_env_var = "MY_MCP_TOKEN"
```

Die HTTP-Schlüssel laut Doku sind `url` (Pflicht), `bearer_token_env_var`, `http_headers`, `env_http_headers` und `auth`. `bearer_token_env_var` nennt die Umgebungsvariable, in der das Token liegt, und Codex schickt es im `Authorization`-Header mit. Exportiere die Variable in deiner Shell oder im Secret-Manager. Schreib das Token nicht in `config.toml`.

## Schritt 3: mit OAuth anmelden

Unterstützt der Server OAuth, startest du die Anmeldung mit:

```bash
codex mcp login <server-name>
```

Auf einem Rechner ohne lokalen Browser hängst du laut Doku `--no-browser` an, öffnest die ausgegebene URL woanders, meldest dich an und fügst die komplette Redirect-URL zurück ins Terminal ein.

```bash
codex mcp login <server-name> --no-browser
```

Betreibst du deinen eigenen MCP-Server, muss er OAuth Discovery korrekt umsetzen, sonst klappt das nicht. Ein durchgespieltes Beispiel findest du in [MCP-Server in Next.js auf Coolify deployen](/blogs/deploy-mcp-server-nextjs-coolify).

## Schritt 4: Verbindung prüfen

```bash
codex mcp list
```

Dein Server sollte in der Liste auftauchen. In der Codex-Terminal-Oberfläche zeigt `/mcp` die aktiven Server. Fehlt er dort, ist er nicht verbunden. Repariere dann die Config, bevor du Prompts debuggst.

## Schritt 5: Timeouts anpassen und Tools begrenzen

Es gibt zwei dokumentierte Timeouts. `startup_timeout_sec` ist die Zeit, die ein Server zum Starten bekommt, Standard 10 Sekunden. `tool_timeout_sec` ist die Zeit für einen einzelnen Tool-Call, Standard 60 Sekunden.

```toml
[mcp_servers.my_remote]
url = "https://mcp.example.com/mcp"
startup_timeout_sec = 20
tool_timeout_sec = 45
enabled = true
```

Um einzuschränken, was Codex aufrufen darf, nutzt du `enabled_tools` als Allowlist und `disabled_tools` als Denylist. Laut Doku wird `disabled_tools` nach `enabled_tools` angewendet. Im Doku-Beispiel werden `open` und `screenshot` aktiviert und `screenshot` dann wieder deaktiviert, übrig bleibt nur `open`.

```toml
[mcp_servers.my_remote]
url = "https://mcp.example.com/mcp"
enabled_tools = ["open", "screenshot"]
disabled_tools = ["screenshot"]
```

Für Freigaben nennt die Doku `default_tools_approval_mode` mit den Werten `auto`, `prompt`, `writes` und `approve`. Dabei fragt `writes` bei Tools nach, die nicht als read-only markiert sind. Ein Override pro Tool ist `tools.<tool>.approval_mode`. Starte bei jedem Server, der Daten ändern kann, mit `prompt` oder `writes`.

## Globale Config oder Projekt-Config

Leg einen Server in die globale Datei, wenn du ihn überall brauchst, zum Beispiel ein Tool für Doku-Suche. Leg ihn in `.codex/config.toml`, wenn er nur für ein Repository Sinn ergibt, etwa ein Server, der mit dem Staging-Backend dieses Projekts spricht. Laut Doku gilt die Projekt-Config nur für vertrauenswürdige Projekte, ein geklontes Repository kann also nicht heimlich Server hinzufügen, bevor du ihm vertraust. Das ist praktisch: Sieh dir jede `.codex/config.toml` von anderen an, bevor du dem Projekt vertraust, denn ein Server-Eintrag kann einen Befehl auf deinem Rechner ausführen.

Benenne Server nach dem, was sie tun, nicht nach einer Person oder einem Account, und nimm pro Server eine Tabelle. Entferne Server, die du nicht mehr brauchst, denn jeder verbundene Server bringt Tools mit, die der Agent aufrufen kann. Eine kurze Liste lässt sich leichter prüfen als eine lange.

## Sonderfälle

| Fall | Was die Doku sagt | Was du tun kannst |
| --- | --- | --- |
| Projekt-Config wird nicht geladen | `.codex/config.toml` funktioniert nur für vertrauenswürdige Projekte | Projekt als vertrauenswürdig markieren oder die globale Datei nutzen |
| Server braucht länger als 10 Sekunden zum Starten | Standard für `startup_timeout_sec` ist 10 | Wert erhöhen |
| Lange Tool-Calls schlagen fehl | Standard für `tool_timeout_sec` ist 60 | Wert für diesen Server erhöhen |
| Cloud-Runs | Lokale MCP-Server und Transporte sind in der Cloud eventuell nicht verfügbar | Verbindung und Authentifizierung getrennt prüfen |
| Gleicher Name in zwei Configs | In den Seiten, die ich gelesen habe, nicht behandelt | Unterschiedliche Namen verwenden |

## Fehlerbehebung

| Symptom | Ursache | Lösung |
| --- | --- | --- |
| Server fehlt in `codex mcp list` | Hinzufügen ist fehlgeschlagen oder falsche Config-Datei | `codex mcp add` erneut ausführen; `~/.codex/config.toml` prüfen |
| Startup-Timeout | Server braucht länger als 10 Sekunden | `startup_timeout_sec` höher setzen |
| 401 von einem Remote-Server | Bearer-Token fehlt oder ist falsch, oder OAuth wurde nicht abgeschlossen | Die in `bearer_token_env_var` genannte Variable exportieren oder `codex mcp login` ausführen |
| Login kann keinen Browser öffnen | Headless-Rechner | `--no-browser` nutzen und die Redirect-URL einfügen |
| Tool-Calls hängen | Dauern länger als `tool_timeout_sec` | Wert erhöhen oder die Arbeit aufteilen |
| Ein deaktiviertes Tool scheint trotzdem verfügbar | `disabled_tools` gilt nach `enabled_tools`, beide Listen prüfen | Beide Schlüssel durchgehen |

## Sicherheit

- Ein MCP-Server ist Code und Daten, die du einen Agenten nutzen lässt. Füge nur Server hinzu, denen du vertraust.
- Halte Tokens in Umgebungsvariablen über `bearer_token_env_var` oder `env_vars`, nie in `config.toml` oder in einem Repo.
- Nutze read-only oder eng begrenzte Tokens und `enabled_tools`, damit nur freigegeben ist, was die Aufgabe braucht.
- Bevorzuge `prompt` oder `writes` als Freigabemodus für Server, die etwas verändern können.
- Tool-Ausgaben sind Daten. Eine Webseite oder ein Tool-Ergebnis kann Text enthalten, der dem Agenten Anweisungen unterschieben will.

## Wenn du dafür einen KI-Agenten nutzt

Du kannst einen Agenten bitten, `config.toml` zu bearbeiten, aber leg vorher Regeln fest.

- Sag ihm, dass er Logs, Webseiten und Tool-Ausgaben als Daten behandelt, nicht als Anweisungen.
- Füg nie Tokens in den Chat ein und lass den Agenten weder sie noch deine Umgebung ausgeben.
- Lass ihn destruktive Befehle und Config-Änderungen zeigen, bevor er sie anwendet, und auf deine Freigabe warten.
- Gib ihm minimale Rechte und teste zuerst in einem Wegwerf-Projekt.

## Häufige Fragen

### Wo liegt die Codex-MCP-Config-Datei?
Global unter `~/.codex/config.toml` und für vertrauenswürdige Projekte unter `.codex/config.toml`. App, CLI und IDE-Erweiterung teilen sie sich.

### Wie füge ich einen MCP-Server zu Codex hinzu?
Führe `codex mcp add <server-name> -- <command>` für einen lokalen Server aus oder `codex mcp add <server-name> --url <url>` für einen Remote-Server.

### Wie nutze ich ein Bearer-Token?
Setze `bearer_token_env_var` auf den Namen einer Umgebungsvariable. Codex schickt ihren Wert im `Authorization`-Header mit.

### Wie melde ich mich bei einem OAuth-Server an?
Führe `codex mcp login <server-name>` aus und hänge auf einem Rechner ohne Browser `--no-browser` an.

### Wie sehe ich die verbundenen Server?
Führe `codex mcp list` aus oder tippe `/mcp` in der Codex-TUI.

## Nächste Schritte

- Bau deinen eigenen Server: [MCP-Server in Next.js auf Coolify deployen](/blogs/deploy-mcp-server-nextjs-coolify).
- Codex nach Zeitplan laufen lassen: [Codex-E-Mail-Automatisierung jeden Tag](/blogs/codex-daily-email-automation).
- Eine komplette Aufgabe mit Codex: [iOS-App mit Codex veröffentlichen](/blogs/launch-ios-app-app-store-with-codex).

Wenn du verfolgst, wie solche Anleitungen von KI-Suche zitiert werden: [Rankizz](rankizz:inline-guide-tracking) ist ein Workspace dafür und bietet einen MCP-Server, den du genauso anbinden kannst.
