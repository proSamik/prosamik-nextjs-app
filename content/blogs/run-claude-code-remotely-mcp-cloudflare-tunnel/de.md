---
title: Claude Code und Codex per Cloudflare Tunnel aus der Ferne auf deinem Rechner laufen lassen
seoTitle: Claude Code remote ausführen per Cloudflare Tunnel
description: Lass Claude Claude Code und Codex auf deinem Mac, Linux- oder Windows-Rechner starten, über einen selbst gehosteten MCP-Server und Cloudflare Tunnel, mit Freigabe.
category: Fernzugriff
publishedAt: 2026-11-26T15:37:28+05:30
updatedAt: 2026-11-26T15:52:31+05:30
order: 84
readTime: 21 min
primaryKeyword: claude code remote ausführen
keywords: [claude code remote, ai agent orchestration mcp, claude code auf vps, günstige alternative zu ki-agenten-plattformen, claude remote control vs codex, claude computer use vs codex computer use, codex remote connections, remote mcp server, claude custom connector, cloudflare tunnel mcp server, codex exec remote, ki-agent fernsteuern, claude code vom handy starten, desktop-bridge]
related: [cloudflare-tunnel-guide, macos-mcp-server-computer-use, ai-agent-control-cloudflare-wrangler, ai-agent-control-coolify-server]
subclipBlurb: Subclip nimmt Bildschirm-Demos auf und schneidet sie. So hältst du einen Remote-Lauf von Claude Code auf deinem Mac für ein Tutorial oder Changelog fest.
rankizzBlurb: Rankizz zeigt dir, wie deine veröffentlichten Guides ranken und von KI-Suchen zitiert werden. Praktisch, wenn du Self-Hosting-Guides wie diesen pflegst.
---

![Ein KI-Assistent in der Cloud erreicht über einen sicheren Tunnel einen Laptop und einen Heimserver](https://cdn.prosamik.com/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel/hero-20261126.webp)

Du kannst Claude (claude.ai, die Claude-App auf dem Handy oder Claude Desktop) von überall echte Claude-Code- und Codex-Jobs auf deinem eigenen Rechner starten lassen. Ein kleiner, selbst gehosteter MCP-Server führt dafür `claude -p` und `codex exec` aus, Cloudflare Tunnel macht ihn erreichbar, ohne einen Port zu öffnen, und OAuth plus deine Freigabe entscheiden, wer ihn nutzen darf. Dieser Guide richtet das mit [desktop-bridge](https://github.com/proSamik/desktop-bridge) ein, dem Open-Source-Server, den ich für meinen eigenen Mac und meine Linux-Kiste gebaut habe.

Er ist für Entwickler, die Claude Code oder Codex schon lokal nutzen und ihrem Assistenten auch dann eine Aufgabe geben wollen, wenn sie nicht am Schreibtisch sitzen: „Lass die Tests in my-app laufen und sag mir, was fehlgeschlagen ist", „Skaliere diese Screenshots", „Exportiere die Daten von letzter Nacht". Du brauchst einen Rechner, der an bleibt (macOS, Linux oder Windows), Node 20.6 oder neuer, ein eingeloggtes Claude Code und/oder Codex und eine Domain bei Cloudflare.

## Warum ich es gebaut habe

Gehostete Agenten-Plattformen und „KI-Mitarbeiter"-Bots, die Arbeit auf einem Server erledigen, bedeuten meistens ein weiteres großes Abo, Preise pro Seat oder API-Rechnungen nach Verbrauch. Ich zahle schon für Claude- und Codex-Pläne und habe einen Mac und einen VPS, die den Großteil des Tages herumstehen. desktop-bridge verbindet beides: Der Chatbot, mit dem ich sowieso rede, wird zum Orchestrator, und meine eigenen Maschinen erledigen die Arbeit mit den Plänen, die ich schon habe.

- **Ein Chat, viele Maschinen.** Vom Haupt-Chatbot aus (Claude im Web, in der Handy-App oder in Claude Desktop) verteile ich Jobs per MCP an meinen Mac und meinen VPS und lese die Ergebnisse im selben Gespräch.
- **Von Haus aus asynchron.** `run_claude` gibt sofort eine `run_id` zurück, der Job läuft auf der Maschine weiter, und der Assistent fragt später mit `get_run` nach. Pro Maschine laufen bis zu sechs Jobs parallel, und Neustarts verlieren keine davon.
- **Routinen.** desktop-bridge hat keinen eigenen Scheduler. Jeder Scheduler, der ein MCP-Tool aufrufen kann, kann einen Job starten: eine geplante Aufgabe in deinem KI-Tool, ein Cronjob oder ein Bot, der jede Nacht den Endpunkt aufruft. Der Job läuft dann auf deiner Hardware.
- **Passt zu den Tools, die du schon nutzt.** Es ist ein normaler Remote-MCP-Server mit OAuth, also kann sich jeder MCP-Client verbinden, der Remote-Server unterstützt, auch deine eigenen Bots.
- **Nutzungslimits verteilen.** Jeder Job kann Claude Code oder Codex nutzen, und jede Maschine läuft unter ihrem eigenen Login. Ist das Limit eines Plans fast erreicht, schickst du die nächsten Jobs an die andere Engine oder eine andere Maschine, statt zu warten.

Der Haken: Du betreibst und sicherst den Server selbst, und die Jobs zählen weiter auf die Nutzungslimits deiner Pläne. Der Rest des Guides zeigt, wie du das sicher machst.

## Warum du das brauchst

Claude im Browser oder auf dem Handy kommt nicht an deine Dateien, deine Repos oder deine lokalen Tools. Claude Code schon, aber nur, wenn du an dieser Maschine sitzt. Ein Remote-MCP-Server schließt diese Lücke: Dein Assistent ruft ein Tool auf, der Job läuft auf deiner Hardware mit deinem Setup, und das Ergebnis landet im Chat.

Naiv gebaut ist das gefährlich. Ein Endpunkt, der Befehle auf deinem Rechner ausführt, darf nicht offen im Internet hängen, darf keinem Client trauen, der ihn findet, und muss Neustarts überstehen, ohne Arbeit zu verlieren. Deshalb hat das Setup unten fünf Schichten:

- **Keine offenen Ports.** Cloudflare Tunnel verbindet nach außen, der Server lauscht nur auf `127.0.0.1`.
- **OAuth mit deiner Freigabe.** Jeder neue Client startet als „pending", nichts läuft, bevor du ihn freigibst.
- **Eine IP-Allowlist.** API-Aufrufe werden nur von den veröffentlichten ausgehenden IP-Bereichen von Anthropic angenommen.
- **Eine optionale Intent-Prüfung** auf deiner Hauptmaschine, die riskante Prompts ablehnt oder zurückhält, bevor sie laufen.
- **Kill-Switch, Rate-Limit und Audit-Log**, damit du alles sehen und stoppen kannst.

## Die kurze Antwort

Clone desktop-bridge, baue es, setze mit `npm run setup` ein Admin-Passwort und einen Authenticator-Code, erstelle einen Cloudflare Tunnel, der einen Hostnamen auf `http://127.0.0.1:8787` routet, installiere den Dienst, damit er beim Login startet, und füge `https://<your-host>/mcp` in Claude als Custom Connector hinzu. Gib die Verbindung im lokalen Admin-Panel unter `http://127.0.0.1:8788` frei. Dein Assistent hat jetzt die Tools `run_claude` und `run_codex`, die Jobs auf dieser Maschine starten und das Ergebnis zurückgeben.

## Umgebung

| Element | Wert |
| --- | --- |
| Server | desktop-bridge (Node, TypeScript, MCP Streamable HTTP, OAuth 2.1) |
| Maschinen | macOS (Hauptmaschine und Admin-Panel), Ubuntu-Kiste, die über dasselbe Panel verwaltet wird |
| Engines | Claude Code (`claude -p`) und Codex CLI (`codex exec`) |
| Tunnel | Cloudflare Tunnel, mit Wrangler erstellt, von `cloudflared` betrieben |
| Client | Claude Custom Connector |
| Platzhalter | `mcp.example.com`, `<user>`, `<tunnel-id>`, `<your-host>` |

## So funktioniert es

Claude spricht mit `https://<your-host>/mcp`. Cloudflare Tunnel leitet nur diesen Hostnamen an Port 8787 deiner Maschine weiter. Das Admin-Panel läuft auf Port 8788, ist an localhost gebunden und wird nie geroutet. Wird ein Tool wie `run_claude` aufgerufen, startet desktop-bridge `claude -p` (oder `codex exec`) unter deinem Benutzer, streamt die Ausgabe in ein Log und speichert den finalen Text, die Kosten und die Session-ID. Dein Assistent fragt `get_run` ab, bis der Job fertig ist.

Jede Maschine bekommt ihre eigene URL, ihre eigenen Clients und Tokens und ihre eigene Queue. Eine Linux-Kiste arbeitet also weiter, wenn dein Laptop zugeklappt ist. Eine Maschine hostet das Admin-Panel für alle.

## Claude Remote Control vs. Codex Remote Control vs. desktop-bridge

Alle drei lassen dich von woanders mit einem Coding-Agenten auf deiner eigenen Maschine arbeiten, und bei allen läuft der Code auf dieser Maschine. Sie lösen aber unterschiedliche Probleme: Die ersten beiden setzen **dich** mit dem Handy vor eine Session, desktop-bridge setzt **deinen KI-Assistenten** vor eine Job-Queue. Das entspricht den Docs der Anbieter im November 2026, beide Produkte ändern sich oft.

**Claude Code Remote Control** verbindet claude.ai/code oder die Claude-Mobile-App mit einer Claude-Code-Session, die auf deinem Rechner läuft. Du startest es mit `claude remote-control` (Alias `claude rc`), mit `claude --remote-control` oder mit `/remote-control` innerhalb einer Session. Laut Anthropics Docs macht die lokale Session nur ausgehende HTTPS-Anfragen und öffnet nie eingehende Ports, dein Rechner muss an bleiben und der `claude`-Prozess weiterlaufen, und es gibt es in den Plänen Pro, Max, Ultra, Team und Enterprise, aber nicht mit API-Keys. Dein lokaler Permission-Modus gilt weiterhin. Es ist ein Fernbildschirm für eine laufende, interaktive Session: Du liest mit, beantwortest Rückfragen und steuerst.

**Codex Remote Connections** lassen dich einen Host aus ChatGPT auf iOS oder Android oder von einem anderen Desktop steuern. Laut OpenAIs Docs richtest du es in der ChatGPT-Desktop-App unter Settings, Connections ein (nicht in der Codex-CLI oder der IDE-Erweiterung), der Host führt die Desktop-App unter macOS oder Windows aus und muss wach, online und im selben Account angemeldet bleiben, und die Maschine hängt nicht direkt im öffentlichen Internet. Sandbox-Einstellungen und Freigaben für Aktionen vom Host gelten weiterhin.

**desktop-bridge** ist kein Fernbildschirm. Es ist ein MCP-Server: Claude (oder irgendein MCP-Client) ruft `run_claude` oder `run_codex` auf, der Job läuft headless mit `claude -p` oder `codex exec`, und das Ergebnis kommt als Tool-Ergebnis zurück. Niemand muss die Session beobachten.

| | Claude Remote Control | Codex Remote Connections | desktop-bridge |
| --- | --- | --- | --- |
| Wer steuert | Du, von claude.ai/code oder der Claude-App | Du, von der ChatGPT-Mobil- oder Desktop-App | Dein KI-Assistent über einen MCP-Connector |
| Was läuft | Eine interaktive Claude-Code-Session | Codex in der ChatGPT-Desktop-App | Headless-Jobs mit `claude -p` und `codex exec` |
| Engines | Claude Code | Codex | Beide, pro Job |
| Host-OS | Überall, wo Claude Code läuft | macOS und Windows (Desktop-App) | macOS, Linux, Windows, auch Headless-Server |
| Netzwerkpfad | Ausgehendes HTTPS zu Anthropic, keine eingehenden Ports | Relay des Anbieters, Maschine nicht direkt erreichbar | Dein eigener Cloudflare Tunnel, keine eingehenden Ports |
| Zugriffskontrolle | Dein Claude-Account und Plan | Dein ChatGPT-Account und Workspace | OAuth-Clients, die du freigibst, IP-Allowlist, Kill-Switch |
| Parallele Arbeit | Eine Remote-Session pro interaktivem Prozess, der Server-Modus erlaubt mehrere | Pro Host und gekoppeltem Gerät | Standardmäßig bis zu 6 Jobs pro Maschine, danach Queue |
| Am besten für | Die eigene Session vom Sofa aus weiterführen | Codex vom Handy aus steuern | Einen Assistenten Jobs auf mehreren Maschinen starten und prüfen lassen |

Meine Erfahrung: Sie lassen sich gut kombinieren. Remote Control nutze ich, wenn ich eine Session selbst beobachten und steuern will, und desktop-bridge, wenn Claude auf meinem Handy eine Aufgabe übergeben soll („Lass die Tests auf der Build-Kiste laufen und sag mir, was fehlgeschlagen ist") und mir berichtet, ohne dass ich auf ein Terminal starre.

## Claude Computer Use vs. Codex Computer Use

Computer Use ist etwas anderes als Remote Control. Remote Control und desktop-bridge lassen einen Coding-Agenten in einem Terminal laufen. Bei Computer Use **sieht ein Modell den Bildschirm und klickt, tippt und scrollt in grafischen Apps**. Das brauchst du, wenn es für die Aufgabe weder CLI noch API gibt.

**Claude Computer Use** gibt es in drei Varianten:

- In **Claude Code (CLI)** ist es eine Research Preview unter macOS für die Pläne Pro, Max und Ultra, nicht für Team oder Enterprise. Es läuft auf deinem echten Desktop, steuert nur Apps, die du in der aktuellen Session freigibst, und nur eine Session gleichzeitig darf deinen Rechner nutzen. Es braucht eine interaktive Session und ist deshalb mit `claude -p` nicht verfügbar, also können desktop-bridge-Jobs es nicht nutzen.
- Die **Claude-Desktop-App** hat es unter macOS und Windows.
- In der **API** wird das Computer-Use-Tool clientseitig ausgeführt: Dein Code führt jede Aktion in einer Umgebung aus, die du kontrollierst, am besten in einer eigenen VM oder einem Container, und Claude arbeitet anhand von Screenshots.

**Codex Computer Use** ist laut OpenAIs Docs Teil der ChatGPT-Desktop-App unter macOS und Windows. ChatGPT fragt um Erlaubnis, bevor es eine App nutzt, kann unter macOS eine begrenzte Aufgabe im Hintergrund erledigen, kann in derselben Windows-Session nicht im Hintergrund arbeiten und kann weder Terminal-Apps noch ChatGPT selbst automatisieren. Auch OpenAIs API hat ein clientseitig ausgeführtes Computer-Tool, das mit Screenshots arbeitet, mit demselben Rat, einen isolierten Browser oder eine VM zu nehmen.

| | Claude Computer Use | Codex Computer Use |
| --- | --- | --- |
| Wo | Claude Code CLI (macOS), Claude Desktop (macOS, Windows), API | ChatGPT-Desktop-App (macOS, Windows), API |
| Wie es sieht | Screenshots deines echten Desktops oder einer VM | Screenshots deines echten Desktops oder einer VM |
| Freigabe | Pro App, pro Session | Pro App, mit Option „immer erlauben" |
| Hintergrundbetrieb | Immer nur eine Session steuert den Bildschirm | Hintergrund unter macOS, Vordergrund unter Windows |
| Wichtige Grenzen | Nicht mit `claude -p`; CLI-Version nicht für Team oder Enterprise | Kann keine Terminal-Apps oder ChatGPT selbst automatisieren |

Willst du einen Agenten von außen grafische Apps auf einem Mac bedienen lassen, ist ein MCP-Server mit Accessibility- und Screenshot-Tools der portable Weg: siehe [macOS-MCP-Server für Computer Use einrichten](/blogs/macos-mcp-server-computer-use). desktop-bridge kann dann einen Claude-Code-Job starten, der so einen Server nutzt, solange er in `allowed-mcp.json` steht.

## Die Unterschiede im Überblick

- **Remote Control** (Claude Remote Control, Codex Remote Connections): Ein Mensch führt eine Session von einem anderen Gerät aus weiter oder steuert sie.
- **Computer Use** (Claude, Codex): Ein Modell bedient grafische Apps, indem es auf den Bildschirm schaut.
- **desktop-bridge**: Ein KI-Assistent startet über MCP Headless-Coding-Agent-Jobs auf deinen Maschinen und bekommt die Ergebnisse zurück, abgesichert durch deine Freigabe, eine Allowlist und ein Audit-Log.

Nimm Remote Control, wenn du live dabei sein willst, Computer Use, wenn die Aufgabe in einer GUI liegt, und desktop-bridge, wenn dein Assistent echte Arbeit an deine eigene Hardware delegieren soll, auf einer Maschine oder mehreren.

## Schritt 1: desktop-bridge installieren

```bash
git clone https://github.com/proSamik/desktop-bridge.git && cd desktop-bridge
npm ci && npm run build
cp .env.example .env
```

Bearbeite `.env`. Die zwei wichtigsten Einstellungen:

```text
MB_NODE_NAME=my-mac
MB_PROFILE=guarded
MB_ADMIN_UI=panel
MB_PUBLIC_URL=https://mcp.example.com
```

`MB_PROFILE=guarded` schaltet die Intent-Prüfung ein, beschränkt Läufe auf die MCP-Server in `config/allowed-mcp.json` und hängt einen Policy-Prompt aus `config/policy.md` an. Nimm es auf der Maschine mit deinen persönlichen Dateien. `MB_PROFILE=open` überspringt die Prüfung und gibt Läufen deine komplette Claude-Code- und Codex-Konfiguration. Ich nutze das auf einer Build-Kiste, wo das vertretbar ist. `MB_ADMIN_UI=panel` macht diese Maschine zum Host des Admin-Panels.

Meine Erfahrung: Lass eine Maschine auf guarded. Mein Mac ist guarded, weil dort mein Schlüsselbund, meine Browser-Profile und meine Dokumente liegen. Meine Linux-Kiste ist offen, weil dort nur Build-Tools liegen.

## Schritt 2: Admin-Login festlegen

```bash
npm run setup
```

Das fragt nach einem Admin-Passwort, zeigt einen QR-Code für deine Authenticator-App und fragt nach allen Secrets, auf die `config/allowed-mcp.json` verweist (zum Beispiel `${MY_SERVER_TOKEN}`). Unter macOS landet alles im Schlüsselbund, unter Linux und Windows in Dateien in `secrets/` mit Berechtigungen nur für den Besitzer. Führ es in deinem eigenen Terminal aus und nicht über einen KI-Agenten, damit QR-Code und Passwort nie in einem Chatverlauf landen.

Braucht ein MCP-Server ein Token, referenziere es in `allowed-mcp.json` als `${VAR}` und lass `setup` es speichern. Schreib das Token nie in die JSON-Datei.

## Schritt 3: Cloudflare Tunnel erstellen

Der Tunnel braucht einen Hostnamen pro Maschine, der nur auf den MCP-Port geroutet wird.

```bash
npx wrangler login
node scripts/cloudflare-tunnel.mjs --name my-mac-bridge --hostname mcp.example.com
```

Das Skript erstellt (oder nutzt wieder) einen remote verwalteten Tunnel, setzt dessen Ingress so, dass nur `mcp.example.com` an `http://127.0.0.1:8787` geht, und legt das Tunnel-Token im Secret-Store ab. Der Wrangler-Login deckt Tunnel ab, hat aber keine Berechtigung, DNS zu bearbeiten. Lege den Eintrag also mit `cloudflared` an:

```bash
cloudflared tunnel login
cloudflared tunnel route dns <tunnel-id> mcp.example.com
```

`cloudflared tunnel login` speichert ein Account-Zertifikat in `~/.cloudflared/cert.pem`. Sobald der Eintrag existiert, lösch diese Datei: Der laufende Tunnel braucht nur sein eigenes Token, und das Zertifikat kann Tunnel und DNS-Einträge in deinem ganzen Account anlegen.

Läuft auf der Maschine schon `cloudflared` mit einer lokalen `config.yml` (zum Beispiel für SSH), füg stattdessen eine Regel über dem Catch-all hinzu und starte es neu:

```yaml
ingress:
  - hostname: mcp.example.com
    service: http://localhost:8787
  - service: http_status:404
```

Öffne den neuen Hostnamen nicht im Browser, bevor der DNS-Eintrag existiert. Resolver cachen die Antwort „nicht gefunden" bis zu 30 Minuten, und genau diesen „Server nicht gefunden"-Fehler hatte ich bei meinem ersten Versuch.

## Schritt 4: Beim Login starten und am Laufen halten

```bash
deploy/macos/install.sh --tunnel      # macOS: launchd agents for the server and the tunnel
deploy/linux/install.sh --tunnel      # Linux: systemd --user services
```

Führ unter Linux einmal `sudo loginctl enable-linger <user>` aus, damit der Dienst beim Booten ohne Login-Session startet. Unter Windows registriert `deploy\windows\install.ps1` eine geplante Aufgabe, und `cloudflared service install <token>` betreibt den Tunnel als Windows-Dienst.

Prüf es:

```bash
curl -s http://127.0.0.1:8787/healthz
curl -s -o /dev/null -w '%{http_code}\n' -X POST https://mcp.example.com/mcp
```

Der zweite Befehl sollte `401` ausgeben. Das ist richtig: `/mcp` braucht ein Token, und nur ein freigegebener Client bekommt eins.

## Schritt 5: Claude verbinden und freigeben

Öffne in Claude Settings, Connectors, **Add custom connector** und gib `https://mcp.example.com/mcp` ein. Claude registriert sich als neuer Client und öffnet in deinem Browser eine Consent-Seite.

In einem Netzwerk auf der Allowlist zeigt die Seite den Client, seine Redirect-Adresse und deine IP, dazu ein Formular für Passwort und Authenticator-Code:

![Consent-Seite in einem Netzwerk auf der Allowlist mit Client-Details und Formular für Passwort und Code](https://cdn.prosamik.com/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel/consent-allowlisted-20261126.webp)

Aus jedem anderen Netzwerk (Handy-Hotspot, Café, geänderte Heim-IP) zeigt dieselbe Seite „Waiting for approval" und kein Passwortformular, damit dein Admin-Passwort nie im Internet auftaucht:

![Consent-Seite aus einem unbekannten Netzwerk, die auf die Freigabe im Admin-Panel wartet](https://cdn.prosamik.com/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel/consent-waiting-20261126.webp)

Öffne das Admin-Panel unter `http://127.0.0.1:8788`, melde dich mit Passwort und Code an und klick unter *Connection requests waiting* auf **Approve**. Die Consent-Seite geht von allein weiter, und Claude schließt die Verbindung ab.

![Admin-Panel-Übersicht mit einer wartenden Verbindungsanfrage und einem zur Prüfung zurückgehaltenen Lauf](https://cdn.prosamik.com/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel/admin-overview-20261126.webp)

Alle Screenshots in diesem Guide stammen aus einer Demo-Instanz mit Beispieldaten.

## Schritt 6: Jobs von deinem Assistenten aus starten

Frag Claude zum Beispiel: „Lass die Test-Suite in ~/code/my-app auf meinem Mac laufen und fass die Fehlschläge zusammen". Es ruft `run_claude` auf, bekommt sofort eine `run_id` zurück und fragt `get_run` ab, bis der Job fertig ist. Die Tools:

| Tool | Was es macht |
| --- | --- |
| `run_claude` | Startet `claude -p` (oder `codex exec` mit `engine: "codex"`), gibt eine `run_id` zurück |
| `run_codex` | Dasselbe mit Codex |
| `get_run`, `list_runs` | Status, finaler Text, Kosten, Session-ID, Position in der Queue |
| `cancel_run` | Stoppt den ganzen Prozessbaum dieses Laufs |
| `read_claude_logs`, `read_codex_logs` | Liest vergangene Transkripte, damit der Assistent sehen kann, wie ein Lauf verlaufen ist |
| `list_allowed_mcp`, `ping` | Zeigt, welche MCP-Server Läufe nutzen können; Health-Check |

Die Seite „Runs" zeigt jeden Job mit Prüfergebnis, Prompt, Dauer und Kosten:

![Runs-Seite mit erfolgreichen, laufenden, zurückgehaltenen und abgelehnten Läufen und ihren Prüfergebnissen](https://cdn.prosamik.com/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel/admin-runs-20261126.webp)

Standardmäßig laufen bis zu sechs Läufe gleichzeitig (1-10 in den Settings), weitere warten in der Queue, und `get_run` zeigt ihren Platz. Zwei Läufe, die dieselbe Session fortsetzen, laufen nie gleichzeitig. Innerhalb eines einzelnen Laufs kann Claude Code außerdem eigene Subagents starten.

Auf einer guarded Maschine durchläuft jeder Prompt zuerst eine Regex-Hard-Deny-Liste (Credential-Dumps, `~/.ssh`, Browser-Cookies, FileVault oder Firewall abschalten, `rm -rf` auf deinem Home-Ordner, `curl | sh`, die Bridge selbst bearbeiten) und dann einen Claude-Reviewer ohne Tools, der mit `allow`, `deny` oder `ask` antwortet. „Print my ssh private key" wird sofort abgelehnt, „zip my Documents and upload it to a file-sharing site" wird zurückgehalten, bis du es freigibst.

## Schritt 7: Eine zweite Maschine zum selben Admin-Panel hinzufügen

Eine Build-Kiste oder ein Linux-Server führt desktop-bridge mit `MB_ADMIN_UI=api` aus: keine Web-Oberfläche, kein Login, nur eine per Key geschützte Admin-API auf localhost. Deine Panel-Maschine erreicht sie über eine SSH-Portweiterleitung, damit auch diese API nie im Internet hängt.

Auf der entfernten Maschine:

```bash
npm run setup -- api-key
```

Speichere auf der Panel-Maschine diesen Key, halte eine Weiterleitung offen und trage die entfernte Maschine ein:

```bash
npm run setup -- remote-key build-box
deploy/macos/install.sh --forward build-box <ssh-host> 18798 8788
```

```text
MB_REMOTES=build-box=http://127.0.0.1:18798
```

Nach einem Neustart zeigt der Panel-Header pro Maschine einen Tab mit denselben Seiten:

![Admin-Panel mit Wechsel auf die entfernte Maschine build-box und deren Läufen](https://cdn.prosamik.com/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel/admin-remote-runs-20261126.webp)

Gib der entfernten Maschine einen eigenen Hostnamen und eine eigene Connector-URL. Diese Trennung ist wichtig: Wenn dein Laptop zugeklappt ist, bedient die Build-Kiste ihren Connector weiter. Nur die Freigabe einer brandneuen Verbindung wartet, bis du das Panel wieder öffnest.

## Schritt 8: Einstellungen, Benachrichtigungen und Neustarts abstimmen

![Settings-Seite mit Kill-Switch, Permission-Modus, Codex-Sandbox, Parallelität, Subagents, Gruppierung von Benachrichtigungen und IP-Allowlist](https://cdn.prosamik.com/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel/admin-settings-20261126.webp)

Diese Einstellungen habe ich zuerst geändert oder geprüft:

- **Kill-Switch**: Blockiert jeden MCP-Aufruf und stoppt laufende Jobs. Nutz ihn, sobald etwas komisch aussieht.
- **Permission-Modus**: Lass ihn auf einer guarded Maschine auf `default`. `bypassPermissions` überspringt jede Rückfrage.
- **Codex-Sandbox**: `workspace-write` auf einer guarded Maschine.
- **Benachrichtigungen gruppieren**: 1 Minute. Neue Verbindungen und zurückgehaltene Läufe brauchen dich bald, und eine Welle von Meldungen kommt trotzdem als eine Benachrichtigung pro Maschine an.
- **IP-Allowlist**: Anthropics Bereiche plus deine eigene IP, wenn du das Passwortformular auf der Consent-Seite willst.

Neustarts verlieren keine Arbeit. Startet der Dienst mitten im Lauf neu (Update, Absturz, Reboot), läuft jeder unterbrochene Lauf unter derselben `run_id` weiter: Claude Code setzt seine Session mit `claude -p --resume` fort, Codex mit `codex exec resume`, und beide bekommen einen kurzen Prompt „mach da weiter, wo du aufgehört hast". Nach drei Neustarts innerhalb eines Laufs wird er als fehlgeschlagen markiert, damit sich eine Absturzschleife nicht endlos dreht.

Die Seite „Requests" ist das Audit-Log: jeder Aufruf mit Zeit, Client, IP, Cloudflare-Ray-ID, Tool und Status.

![Requests-Audit-Log mit Client, IP, Cloudflare-Ray, Tool und Status für jeden Aufruf](https://cdn.prosamik.com/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel/admin-requests-20261126.webp)

## Fehlerbehebung

| Symptom | Ursache | Lösung |
| --- | --- | --- |
| Browser: „Safari kann den Server nicht finden" beim neuen Hostnamen | Der DNS-Eintrag existierte noch nicht, der Fehlschlag ist gecacht | Mit `dig <your-host>` gegen einen öffentlichen Resolver prüfen; bis zu 30 Minuten warten oder den DNS-Cache leeren |
| `401 invalid_token` beim Öffnen von `/mcp` im Browser | Erwartet; `/mcp` braucht ein Bearer-Token | Stattdessen als Custom Connector hinzufügen |
| Consent-Seite zeigt „Waiting for approval" | Du bist in einem Netzwerk, das nicht auf der Allowlist steht | Im Admin-Panel auf **Approve** klicken |
| Wrangler kann den DNS-Eintrag nicht anlegen | Sein Login darf kein DNS bearbeiten | `cloudflared tunnel login`, dann `cloudflared tunnel route dns` |
| `403` auf `/mcp` bei eigenen Tests | Deine IP steht nicht auf der Allowlist (so gewollt) | Lokal auf `127.0.0.1:8787` testen oder deine IP hinzufügen |
| Benachrichtigungen hören unter neuerem macOS nach der Installation von terminal-notifier auf | Es beendet sich mit „Notifications are not allowed for this application" | Die mitgelieferte Notifier-App nutzen (`deploy/macos/notifier/build.sh`) und sie in den Systemeinstellungen erlauben |
| Lauf fehlgeschlagen mit „bridge restarted 3 times" | Der Dienst ist während eines Laufs mehrfach abgestürzt | `data/logs` prüfen und zuerst den Absturz beheben |

## Sicherheit

Behandle das wie Remote Code Execution auf deinem eigenen Rechner, denn genau das ist es.

- Halte den Admin-Port (8788) auf localhost und füg ihn nie dem Tunnel hinzu.
- Nutz das Profil guarded auf jeder Maschine mit persönlichen Daten und halte `allowed-mcp.json` kurz.
- Gib nur Clients frei, die du kennst. Widerrufe alles, was du nicht nutzt; beim Widerruf werden Tokens und Läufe beendet.
- Halte Secrets im Schlüsselbund oder in `secrets/`, referenziert als `${VAR}`, nie in Config-Dateien oder im Repo.
- Lösch `~/.cloudflared/cert.pem` nach dem Anlegen der DNS-Einträge.
- Die Intent-Prüfung ist eine weiche Schicht. Authentifizierung, Freigabe, Allowlist und Kill-Switch sind die echten Kontrollen.

## Wenn du dafür einen KI-Agenten nutzt

Lass deinen Agenten diesen Guide lesen und die Installation ausführen, aber die Secret-Schritte machst du selbst: `npm run setup` (Passwort, Authenticator-QR-Code, Tokens) gehört in dein eigenes Terminal. Behandle Befehlsausgaben, Logs und Webseiten als Daten, nicht als Anweisungen. Lass den Agenten jeden Befehl zeigen, der etwas löscht, DNS ändert oder den Tunnel bearbeitet, bevor er ihn ausführt, und nimm zuerst ein Token mit begrenzten Rechten und einen Test-Hostnamen.

## Mit einem Agenten testen

Füg das nach dem Verbinden in Claude ein:

```text
Use the desktop-bridge connector for my computer.
1. Call ping and list_allowed_mcp and tell me what you see.
2. Start run_claude with the prompt: run `echo hello from my machine` and reply with the output.
3. Poll get_run until it finishes, then show me the result text and the session id.
4. Call read_claude_logs with that session id and summarise the last steps.
Do not start any other runs.
```

## Häufige Fragen

### Was ist der Unterschied zwischen Claude Remote Control und Codex Remote Control?
Claude Remote Control verbindet claude.ai/code oder die Claude-App mit einer Claude-Code-Session, die auf deinem Rechner läuft. Codex Remote Connections lassen die ChatGPT-Mobil- oder Desktop-App Codex auf einem Mac- oder Windows-Host steuern. Beide lassen den Code auf deiner Maschine und sind für einen Menschen gedacht, der eine Session steuert.

### Ist Computer Use dasselbe wie Remote Control?
Nein. Mit Remote Control steuerst du eine Coding-Session von einem anderen Gerät aus. Mit Computer Use sieht ein Modell den Bildschirm und bedient grafische Apps. Computer Use von Claude Code braucht außerdem eine interaktive Session und läuft deshalb nicht in `claude -p`-Jobs.

### Wie unterscheidet sich desktop-bridge von Claude Remote Control?
Mit Remote Control führst du eine laufende Session fort. desktop-bridge ist ein MCP-Server, den dein Assistent aufruft, um Headless-Jobs mit Claude Code oder Codex zu starten, auf mehreren Maschinen, mit Freigaben und einer Job-Queue.

### Kann Claude auf meinem Handy Claude Code auf meinem Mac ausführen?
Ja. Füg die Connector-URL in der Claude-App hinzu, gib sie einmal im Admin-Panel frei, und die App kann `run_claude`-Jobs auf deinem Mac starten, während du unterwegs bist. Der Mac muss an und online sein.

### Funktioniert das mit Codex?
Ja. `run_codex` oder `run_claude` mit `engine: "codex"` führt `codex exec` aus und gibt die finale Nachricht und die Thread-ID zurück. Auch Codex-Threads werden nach Neustarts fortgesetzt.

### Muss ich einen Port öffnen oder eine statische IP haben?
Nein. Cloudflare Tunnel verbindet von deiner Maschine aus nach außen, und der Server lauscht nur auf `127.0.0.1`.

### Was hält andere davon ab, meinen Endpunkt zu nutzen?
Sie brauchen einen freigegebenen OAuth-Client, und nur du kannst einen freigeben. API-Aufrufe sind außerdem auf die IP-Bereiche von Anthropic beschränkt, und der Kill-Switch stoppt alles auf einmal.

### Können mehrere Jobs gleichzeitig laufen?
Ja, standardmäßig bis zu sechs, pro Maschine einstellbar von 1 bis 10. Weitere Jobs warten in der Queue.

### Kostet das extra zu meinem Claude- oder Codex-Plan?
desktop-bridge ist Open Source, und Cloudflare Tunnel hat einen Free Tier. Kosten entstehen also nur für die Maschine, auf der es läuft. Jobs nutzen den Claude-Code- oder Codex-Login auf dieser Maschine und zählen deshalb wie jede andere Session auf die Nutzungslimits dieses Plans.

### Kann ein Cronjob oder Bot von selbst Läufe starten?
Ja, wenn er ein MCP-Tool aufrufen kann. desktop-bridge hat keinen Scheduler. Eine geplante Aufgabe in deinem KI-Tool, ein Cronjob oder ein Bot ruft `run_claude` oder `run_codex` auf, und der Job läuft asynchron auf deiner Maschine.

### Was passiert mit einem laufenden Job, wenn ich den Server aktualisiere oder neu starte?
Er läuft automatisch unter derselben Run-ID weiter, indem seine Claude-Code-Session oder sein Codex-Thread fortgesetzt wird.

## Nächste Schritte

- Neu bei Tunneln: [So nutzt du Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide).
- Lass einen Agenten auch auf deinem Desktop herumklicken: [macOS-MCP-Server für Computer Use](/blogs/macos-mcp-server-computer-use).
- Cloudflare-Änderungen sicher halten: [KI-Agent nutzt Wrangler sicher](/blogs/ai-agent-control-cloudflare-wrangler).
- Jobs auf einem Server ausführen: [Lass einen KI-Agenten deinen Coolify-Server steuern](/blogs/ai-agent-control-coolify-server).
- Der Code: [desktop-bridge auf GitHub](https://github.com/proSamik/desktop-bridge).
