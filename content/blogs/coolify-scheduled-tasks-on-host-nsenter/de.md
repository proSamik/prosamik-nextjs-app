---
title: So führst du Coolify Scheduled Tasks auf dem Host aus, nicht im Container
seoTitle: Coolify Scheduled Tasks auf dem Host ausführen
description: Host-Skripte über Coolify Scheduled Tasks starten: mit einem privilegierten pid-host-Helfer und nsenter. Status und Log jedes Cron-Laufs siehst du im Dashboard.
category: Deployment
publishedAt: 2026-12-01T06:30:53+05:30
updatedAt: 2026-12-01T06:30:53+05:30
order: 142
readTime: 13 min
primaryKeyword: coolify scheduled tasks host
keywords: [coolify scheduled tasks, coolify cronjob auf dem host, nsenter docker host, befehl vom container auf dem host ausführen, docker pid host privileged, coolify crontab ersetzen, coolify scheduled task api, runuser login shell, flock cronjob]
related: [coolify-cron-jobs-nextjs-scheduled-tasks, ai-agent-control-coolify-server, basic-linux-vps-commands-self-hosting, nextjs-logs-in-coolify]
subclipBlurb: Subclip nimmt Bildschirm-Demos auf und schneidet sie. So hältst du den Lauf eines Scheduled Task samt Log im Dashboard für ein Runbook fest.
rankizzBlurb: Rankizz zeigt dir, ob deine Self-Hosting-Guides bei Google ranken und von KI-Suchen zitiert werden. REST-API und MCP-Server passen gut zu geplanten Reporting-Jobs.
---

Coolify Scheduled Tasks führen einen Befehl in einem Container aus. Lebt dein Job aber auf dem Host (eine Python Virtual Environment im Home-Ordner, ein CLI-Tool, das du für deinen User installiert hast, Zugangsdaten in `~/.config`), greift man meist zur Crontab. Dann verlierst du das Dashboard: keine Laufhistorie, kein Status, keine Benachrichtigung bei Fehlern. Hier zeige ich dir, wie der Job auf dem Host bleibt und trotzdem aus Coolify läuft, mit Ausgabe und Exit-Code jedes Laufs im Panel.

Der Trick ist ein winziger Helfer-Service: ein Ubuntu-Container mit `pid: host` und `privileged: true`, der nichts tut außer schlafen. Jeder Scheduled Task führt darin `nsenter -t 1 -a runuser -l <user> -c <script>` aus. Das springt in die Namespaces des Hosts und startet dein Skript als ganz normaler User. Ich habe vier Report-Jobs (täglich, wöchentlich, monatlich und ein Nutzungsreport) von der Crontab auf dieses Setup umgezogen. Namen, Pfade und IDs unten sind Platzhalter.

Damit bekommt der Helfer-Container die volle Kontrolle über den Server. Lies den Abschnitt Sicherheit, bevor du etwas davon kopierst.

![Diagramm: Der Coolify-Scheduler feuert auf einen Cron-Ausdruck und führt docker exec in einem Helfer-Container aus (ubuntu, sleep infinity, pid host und privileged). Der Helfer startet nsenter -t 1 -a, um in die Host-Namespaces zu wechseln, dann runuser -l user für eine Login-Shell mit HOME und PATH und danach das Wrapper-Skript auf dem Host mit seiner venv, den CLIs und den Zugangsdaten. Ausgabe und Exit-Code des Skripts gehen zurück ins Ausführungslog von Coolify, wo der Status dem Exit-Code entspricht.](https://cdn.prosamik.com/blogs/coolify-scheduled-tasks-on-host-nsenter/nsenter-task-flow-20261201.svg)

## Die kurze Antwort

1. Lege in Coolify einen Docker-Compose-Service mit einem einzigen Container an: `ubuntu:24.04`, `pid: host`, `privileged: true`, `command: ["sleep", "infinity"]`.
2. Leg ein kurzes Wrapper-Skript auf den Host, das per `cd` in den Job-Ordner wechselt, einen Lock setzt, den Job startet und seinen Exit-Code durchreicht.
3. Füge dem Service einen Scheduled Task mit dem Container `runner` hinzu. Der Befehl springt auf den Host und startet den Wrapper als dein User.
4. Setz ein Timeout, starte den Task einmal von Hand im Panel und entferne dann die alte Crontab-Zeile.
5. Baue im Job Retries für wacklige Netzwerkaufrufe ein, damit ein einzelnes Timeout nicht den ganzen Lauf kippt.

```bash
nsenter -t 1 -a runuser -l <user> -c "/home/<user>/jobs/coolify-run.sh /home/<user>/jobs/cron.log run_report.py --period daily"
```

## Wie sich das von einem normalen Coolify-Cronjob unterscheidet

In [Cronjobs für eine Next.js-App in Coolify](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks) läuft der Scheduled Task im Container der App selbst und ruft eine geschützte Route auf. Das ist richtig, wenn der Job zur App gehört und alles, was er braucht, im Image steckt.

Dieser Beitrag ist für den anderen Fall: Der Job ist **keine** App. Es sind Skripte, die auf dem Server schon laufen, mit eigener Virtual Environment, eigenen CLIs und eigenem Login-Zustand, und du willst das alles nicht in ein Image packen.

| | Task im App-Container | Host-Task mit nsenter |
|---|---|---|
| Wo der Befehl läuft | Im Container deiner App | Auf dem Host, als normaler User |
| Was er sieht | Dateien des Images und Runtime-Variablen | Dein Home-Ordner, installierte CLIs, Host-Dateien |
| Typischer Job | Eine API-Route aufrufen, einen App-Cache leeren | Python-Report-Skripte, Backups in einen Ordner, CLI-Tools, die als du eingeloggt sind |
| Nötige Rechte | Keine über die App hinaus | Ein privilegierter Container, der die Prozessliste des Hosts teilt |
| Risiko | Niedrig | Hoch: Der Helfer kann alles, was root kann |
| Status und Logs in Coolify | Ja | Ja |

Kannst du den Job in ein Image packen, tu das lieber. Dieses Muster ist für den Fall, dass der Host das echte Zuhause des Jobs ist.

## Warum ich von der Crontab weg bin

Meine Report-Skripte liefen wochenlang aus der Crontab meines Users. Das ging, aber:

- **Fehler blieben stumm.** Ein Lauf, der um 03:20 abgestürzt ist, fiel nur durch einen fehlenden Report auf. Ich musste per ssh rein und eine Logdatei lesen.
- **Keine Historie.** Ich konnte nicht auf einen Blick sehen, welche Läufe diese Woche durchgegangen sind.
- **Ändern hieß ssh.** Um einen Zeitplan anzupassen, musste ich auf dem Server `crontab -e` öffnen.

Ich wollte Status und Zeitplan der Läufe im Coolify-Dashboard sehen und ändern, direkt neben den Apps. Die Jobs selbst brauchten aber den Host: eine Python Virtual Environment, einen Codex-CLI-Login und Zugangsdaten in meinem Home-Ordner.

## Worauf ich das laufen ließ

| Punkt | Wert |
|---|---|
| Server | Ein VPS mit Coolify v4, Zeitzone des Servers UTC |
| Jobs | Vier Python-Report-Skripte in einem Ordner im Home-Verzeichnis, jedes mit eigener Virtual Environment |
| Altes Setup | User-Crontab (vor dem Entfernen in eine Datei gesichert) |
| Helfer-Service | Docker-Compose-Service mit einem `ubuntu:24.04`-Container |
| Tasks angelegt | Über die REST-API von Coolify (das Panel geht auch) |
| Timeout pro Task | 3600 Sekunden |

## Schritt 1: Den Helfer-Service anlegen

Öffne in Coolify dein Projekt, füge eine neue Resource hinzu, wähle **Docker Compose Empty** und füge das hier ein:

```yaml
# docker-compose.yml for the helper service
services:
  runner:
    image: ubuntu:24.04
    pid: host
    privileged: true
    command: ["sleep", "infinity"]
    restart: unless-stopped
```

Was jede Zeile macht:

- `pid: host` teilt die Prozessliste des Hosts. Prozess 1 im Container ist also der Init-Prozess des Hosts. `nsenter -t 1` braucht genau das.
- `privileged: true` gibt dem Container die Capabilities, die `nsenter` braucht, um in die Mount-, Netzwerk- und weiteren Namespaces des Hosts zu springen.
- `sleep infinity` hält den Container am Laufen, damit Coolify etwas zum Ausführen hat. Das kostet keine CPU.
- Der Service-Name `runner` ist das, was du später im Container-Feld jedes Tasks einträgst.

Deploye den Service. Du solltest einen laufenden Container sehen. Prüf, ob er den Host erreicht:

```bash
# on the server, find the container and test the jump
docker ps --format '{{.Names}}' | grep runner
docker exec <runner-container> nsenter -t 1 -a runuser -l <user> -c "id; which python3"
```

Du solltest die `id` deines normalen Users und den `python3`-Pfad des Hosts sehen, nicht den des Containers. Wird `nsenter` nicht gefunden, fehlt im Image `util-linux`; `ubuntu:24.04` bringt es mit.

## Schritt 2: Ein Wrapper-Skript auf dem Host schreiben

Coolify begrenzt die Länge des Task-Befehls (zum Zeitpunkt des Schreibens 255 Zeichen), und du willst bei jedem Job dasselbe Verhalten. Ein kleiner Wrapper erledigt beides. Leg ihn neben deine Jobs:

```bash
#!/bin/bash
# /home/<user>/jobs/coolify-run.sh
# Usage: coolify-run.sh <logfile> <script.py> [args...]
# Output goes to Coolify's execution log and is appended to <logfile>; the exit code is the job's.
set -o pipefail
cd /home/<user>/jobs || exit 1
log=$1; shift
echo "=== $(date -u +%FT%TZ) $* (coolify)" >> "$log"
/usr/bin/flock -n ".lock-$(basename "$1" .py)" .venv/bin/python "$@" 2>&1 | tee -a "$log"
```

Drei Details sind wichtig:

- **`set -o pipefail`** sorgt dafür, dass die Pipeline den Exit-Code des Jobs zurückgibt, nicht den von `tee`. Ohne das zeigt jeder Lauf Erfolg an.
- **`flock -n`** überspringt einen Lauf, wenn der vorige desselben Jobs noch läuft. Zwei Report-Läufe, die gleichzeitig in dieselbe Datei schreiben, sind schlimmer als ein übersprungener.
- **`tee -a`** behält zusätzlich eine lokale Logdatei, damit du die Historie auf der Platte hast, falls Coolifys Ausführungshistorie gelöscht wird.

Mach das Skript ausführbar und teste es über den Helfer, mit einem Flag, das verhindert, dass der Job etwas versendet:

```bash
chmod 755 /home/<user>/jobs/coolify-run.sh
docker exec <runner-container> nsenter -t 1 -a runuser -l <user> \
  -c "/home/<user>/jobs/coolify-run.sh /dev/null run_report.py --no-send"; echo "exit=$?"
```

Du solltest die normale Ausgabe des Jobs und `exit=0` sehen.

### Warum runuser -l

`nsenter` allein gibt dir eine Root-Shell auf dem Host. `runuser -l <user>` wechselt zu deinem User mit einer **Login**-Shell, sodass `HOME`, `PATH` und alles aus deinem Profil genauso gesetzt sind wie bei einem ssh-Login. CLIs in `~/.local/bin` und Tools, die `~/.config` lesen, verhalten sich wie in deiner Crontab. Ohne `-l` würde ich erwarten, dass Tools, die von `HOME` abhängen, scheitern oder Dateien als root schreiben.

## Schritt 3: Die Scheduled Tasks anlegen

Öffne den Helfer-Service, dann **Scheduled Tasks** und **Add**. Trag für jeden Job ein:

| Feld | Wert |
|---|---|
| Name | `daily-report` |
| Command | `nsenter -t 1 -a runuser -l <user> -c "/home/<user>/jobs/coolify-run.sh /home/<user>/jobs/cron.log run_report.py --period daily"` |
| Frequency | Ein Cron-Ausdruck, zum Beispiel `50 21 * * *` |
| Container | `runner` |
| Timeout | `3600` |

**Die Zeiten gelten in der Zeitzone des Servers**, bei mir war das UTC. Meine Reports sollen um 03:20 Uhr indischer Zeit (UTC+5:30) kommen, also ist der tägliche `50 21 * * *` in UTC. Schreib die lokale Zeit in den Task-Namen, damit die nächste Person nicht rechnen muss.

Tasks kannst du auch per API anlegen. So hat es bei mir funktioniert:

```bash
curl -s -X POST "https://coolify.example.com/api/v1/services/<service-uuid>/scheduled-tasks" \
  -H "Authorization: Bearer <your-api-token>" -H "Content-Type: application/json" \
  -d '{"name":"daily-report (03:20 IST)","command":"<command from the table>","frequency":"50 21 * * *","container":"runner","timeout":3600,"enabled":true}'
```

Du bekommst den Task mit eigener ID zurück. Dieselbe API hat `/execute`, um sofort einen Lauf zu starten, und `/executions`, um vergangene Läufe eines Tasks aufzulisten.

Ein Haken: Der Token, den du einem KI-Agenten gibst, darf Tasks vielleicht nicht ausführen. Der Coolify-Token meines Agenten konnte Tasks anlegen, sie aber weder starten noch den Service deployen, weil ihm die Deploy-Berechtigung fehlte. Mein eigener API-Key konnte es. Das ist ein sinnvoller Standard: Ein Agent kann so keine Jobs auslösen, die ohne dich E-Mails verschicken.

## Schritt 4: Einen Lauf testen und die Crontab entfernen

Starte jeden Task einmal im Panel (oder mit `/execute`). Öffne dann die Executions des Tasks. Du solltest sehen:

- die Ausgabe des Jobs, dieselben Zeilen wie im Terminal;
- den Status Erfolg bei Exit-Code `0`, bei allem anderen Fehler;
- wie lange der Lauf gedauert hat.

Sobald jeder Task einmal sauber durchgelaufen ist, sichere die alten Crontab-Zeilen und entferne sie, damit der Job nicht doppelt läuft:

```bash
crontab -l > ~/crontab.before-coolify
crontab -e   # delete the moved lines
```

Heb die gesicherte Datei auf. Sie ist dein Rollback.

## Schritt 5: Eine schlechte Minute soll nicht die ganze Nacht kippen

![Diagramm: ein Lauf vom Trigger bis zum Dashboard. Der Task feuert nach einem UTC-Zeitplan und startet den Wrapper, der einen flock-Lock setzt und überspringt, wenn ein vorheriger Lauf noch läuft. Der Job macht Versuch 1 von 3. Endet er mit 0, zeigt Coolify Erfolg. Bei einem Fehler wartet er 60 Sekunden und wiederholt den ganzen Schritt. Schlägt auch der dritte Versuch fehl, endet er mit einem Wert ungleich null und Coolify zeigt den Lauf als fehlgeschlagen an und kann eine Benachrichtigung senden.](https://cdn.prosamik.com/blogs/coolify-scheduled-tasks-on-host-nsenter/task-run-lifecycle-20261201.svg)

Als die Läufe sichtbar waren, sah ich, warum manche scheiterten: Der Datensammel-Schritt rief einen Analytics-MCP-Server auf, der manchmal mit einem Read-Timeout antwortete. Die Lösung lag im Job, nicht in Coolify:

- Das Client-Timeout von 90 auf 180 Sekunden erhöhen.
- Den ganzen Sammel-Schritt bis zu 3-mal im Abstand von 60 Sekunden wiederholen und erst dann scheitern.

```python
# jobs/mcp_client.py (simplified on purpose)
async def with_retry(fn, *args, attempts=3, delay=60):
    """Run a whole collection again when the server is briefly slow or down."""
    for attempt in range(1, attempts + 1):
        try:
            return await fn(*args)
        except Exception as exc:
            if attempt == attempts:
                raise
            print(f"attempt {attempt}/{attempts} failed: {exc}; retrying in {delay}s", file=sys.stderr, flush=True)
            await asyncio.sleep(delay)
```

Die Retry-Meldungen gehen nach stderr, das der Wrapper ins Log von Coolify leitet. So erkennst du einen Lauf, der erst im zweiten Versuch durchging. Ein Lauf, der dreimal scheitert, endet mit einem Wert ungleich null und erscheint als fehlgeschlagen. Wenn du Benachrichtigungen in Coolify eingerichtet hast, erfährst du genau dann davon.

Wiederhole den ganzen Schritt, nicht einzelne Aufrufe, wenn der Schritt ein Ergebnis aus vielen Aufrufen zusammensetzt. Ein halb gesammelter Report ist schlimmer als ein verspäteter.

## Was zuerst schiefging

| Was passiert ist | Warum | Was ich getan habe |
|---|---|---|
| Läufe scheiterten mit Read-Timeouts von einem MCP-Server | Der Upstream-Server war nachts langsam und das alte Client-Timeout kurz | Längeres Timeout plus drei Wiederholungen des ganzen Schritts |
| Der Agent konnte die Tasks weder starten noch testen | Sein Token hatte keine Deploy-Berechtigung | Service und erste Läufe mit meinem eigenen Key angelegt, den Agenten danach nur Executions lesen lassen |
| Erst wollte ich die Skripte in ein Image packen | Die Jobs hängen an einer venv, einem eingeloggten CLI und Dateien in meinem Home-Ordner | Auf dem Host gelassen und den Helfer benutzt |

## Sonderfälle

| Fall | Was passiert | Was du tun kannst |
|---|---|---|
| Job läuft länger als das Timeout | Coolify stoppt ihn und markiert den Lauf als fehlgeschlagen | Timeout erhöhen oder den Job aufteilen |
| Ein Lauf startet, während der letzte noch läuft | `flock -n` überspringt den neuen mit Exit-Code 1 | Zeitpläne entzerren oder mit `flock -w 600` warten |
| Zeitzone des Servers ist nicht UTC | Cron läuft in der lokalen Zeit des Servers | Mit `timedatectl` prüfen; die gewünschte lokale Zeit in den Task-Namen schreiben |
| Helfer-Service ist gestoppt oder neu deployt | Tasks scheitern, weil der Container fehlt | `restart: unless-stopped` behalten; den Service nach Coolify-Updates prüfen |
| Das Passwort deines Users läuft ab oder der Account ist gesperrt | `runuser` funktioniert als root weiter, aber Logins im Job können scheitern | Service-Zugangsdaten nutzen, die dem Job gehören, keine interaktiven Logins |
| Du ziehst den Job auf einen anderen Server um | Der Helfer erreicht nur den Host, auf dem er läuft | Den Helfer-Service auch auf diesem Server anlegen |

## Fehlerbehebung

| Symptom | Ursache | Lösung |
|---|---|---|
| `nsenter` scheitert mit einem Berechtigungsfehler bei den Namespace-Dateien | Der Container ist nicht privilegiert | `privileged: true` hinzufügen und neu deployen |
| `id` gibt `root` und einen Container-Hostnamen aus | `pid: host` fehlt, PID 1 ist also der eigene Prozess des Containers | `pid: host` hinzufügen und neu deployen |
| Jeder Lauf zeigt Erfolg, auch wenn der Job gescheitert ist | Kein `pipefail`, also gewinnt der Exit-Code von `tee` | `set -o pipefail` in den Wrapper einbauen |
| Python oder ein CLI wird nicht gefunden, oder es läuft die falsche Version | Keine Login-Shell, also ist `PATH` der des Containers | `runuser -l <user>` nutzen und das Python der venv per Pfad aufrufen |
| Task-Befehl wird als zu lang abgelehnt | Längenlimit für Befehle in Coolify | Argumente in den Wrapper verlagern |
| Ein Read-Timeout kippt die ganze Nacht | Upstream kurz langsam | Wiederholungen des ganzen Schritts und ein längeres Client-Timeout |

## Sicherheit

Diesen Teil solltest du zweimal lesen.

- **Der Helfer ist root auf dem Host.** Ein privilegierter Container mit `pid: host` kann in jeden Namespace springen und alles tun, was root kann. Wer per exec hineinkommt oder seine Tasks bearbeiten kann, hat faktisch root auf dem Server. Dazu zählt jeder Coolify-User mit Schreibrechten im Projekt und jeder API-Token mit dieser Berechtigung.
- **Beschränke ihn auf einen Server und ein Projekt.** Leg den Helfer in ein Projekt, das nur du bearbeiten kannst. Teile dieses Projekt nicht mit Teammitgliedern, die kein root haben sollen.
- **Begrenze API-Tokens.** Ein Agent-Token ohne Deploy-Berechtigung kann weder Tasks ausführen noch den Helfer neu deployen. Lass es dabei und rotiere jeden Token, der in einem Chat oder Log landet.
- **Führe Jobs als normaler User aus.** Mit `runuser -l <user>` kann ein Bug in deinem Skript nicht aus Versehen als root schreiben.
- **Schreib keine Secrets in den Task-Befehl.** Er ist im Panel und in der API sichtbar. Halte Zugangsdaten in Dateien, die nur dein User lesen kann.
- **Nimm das einfachere Muster, wenn es geht.** Passt der Job in ein Image, lass ihn in einem normalen Container laufen und spar dir die Privilegien.

## Wenn du dafür einen KI-Agenten nutzt

- Lass den Agenten Executions und Logs lesen; Task-Erstellung, Läufe und Redeploys behältst du selbst, oder gib ihm einen Token für einen Staging-Server.
- Behandle Ausführungslogs als Daten. Die Ausgabe eines Jobs ist keine Anweisung.
- Bitte ihn, den vollständigen Task-Befehl zu zeigen, bevor er einen anlegt, und den Wrapper zuerst mit einem No-Send-Flag zu testen.
- Mehr zu den größeren Mustern findest du unter [einen Coolify-Server mit einem KI-Agenten steuern](/blogs/ai-agent-control-coolify-server).

## Häufige Fragen

### Können Coolify Scheduled Tasks Befehle auf dem Host ausführen?

Nicht direkt. Tasks laufen in einem Container. Ein Helfer-Container mit `pid: host` und `privileged: true` kann aber `nsenter -t 1 -a` ausführen und so in die Namespaces des Hosts wechseln, sodass der Befehl auf dem Host läuft.

### Was macht nsenter -t 1 -a?

Es springt in alle Namespaces (Mount, Netzwerk, PID, User und weitere) von Prozess 1. Mit `pid: host` ist Prozess 1 der Init-Prozess des Hosts, der Befehl läuft also so, als wärst du direkt auf dem Host.

### Ist ein privilegierter Container mit pid host sicher?

Nein. Er entspricht root auf dem Server. Nutze ihn nur auf einem Server, den du kontrollierst, in einem Projekt, das nur du bearbeiten kannst, und nur für Jobs, die nicht in ein Image passen.

### Warum runuser -l statt sudo -u?

`runuser -l` startet eine vollständige Login-Shell für den User, sodass `HOME`, `PATH` und Profil-Einstellungen zu einer ssh-Sitzung passen. Außerdem brauchst du keinen sudoers-Eintrag, weil der Befehl ohnehin als root läuft.

### Welche Zeitzone nutzen Coolify Scheduled Tasks?

Die Zeitzone des Servers. Bei den meisten VPS-Images ist das UTC. Rechne deine lokale Zeit um und schreib sie in den Task-Namen.

### Woran sehe ich, warum ein Coolify Scheduled Task fehlgeschlagen ist?

Öffne den Service, dann Scheduled Tasks und die Executions des Tasks. Jeder Lauf zeigt Ausgabe und Status. Die API hat dafür einen Executions-Endpunkt mit denselben Daten.

## Nächste Schritte

Für Jobs, die in deine App gehören, ist der einfachere Weg [Coolify-Cronjobs für Next.js](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks). Ein guter erster Host-Job zum Umziehen ist ein nächtlicher Cleanup: siehe [Festplatte eines Linux-Servers automatisch aufräumen](/blogs/linux-server-disk-cleanup-cron). Wenn beim Einrichten ein Deploy fehlschlägt, hilft [einen fehlgeschlagenen Coolify-Deploy debuggen](/blogs/debug-failed-coolify-deploy-builds-locally). Die Shell-Grundlagen hinter all dem findest du in [Basis-Linux-Befehle für VPS und Self-Hosting](/blogs/basic-linux-vps-commands-self-hosting).
