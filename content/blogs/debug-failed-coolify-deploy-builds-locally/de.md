---
title: Coolify-Deploy schlägt fehl, lokal läuft der Build: so debuggst du es
seoTitle: Coolify-Deploy fehlgeschlagen, lokal läuft der Build
description: Coolify-Deploy schlägt fehl, aber lokal läuft der Build durch? Prüf den gepushten Commit, lies das Deploy-Log, baue sauber neu und kontrolliere die Migrationen.
category: Deployment
publishedAt: 2026-12-01T06:33:49+05:30
updatedAt: 2026-12-01T06:33:49+05:30
order: 141
readTime: 14 min
primaryKeyword: coolify deploy fehlgeschlagen
keywords: [coolify deploy fehlgeschlagen, coolify build fehlgeschlagen lokal läuft, coolify deployment logs api, ts2307 docker build, monorepo docker build context, coolify base directory, next.js build schlägt in docker fehl, coolify migrationen deploy fehlgeschlagen, coolify alter commit]
related: [host-nextjs-on-vps-with-coolify, nextjs-logs-in-coolify, coolify-healthcheck-nextjs-docker-railpack, ai-agent-control-coolify-server]
subclipBlurb: Subclip nimmt Screen-Demos auf und schneidet sie, damit du einen kurzen Clip von einem fehlgeschlagenen Deploy und seinem Fix für ein Runbook oder fürs Team festhalten kannst.
rankizzBlurb: Rankizz zeigt dir, ob deine Deployment-Guides bei Google ranken und in KI-Suchen zitiert werden, mit Web-App, REST-API und MCP-Server.
---

Wenn ein Coolify-Deploy fehlschlägt, derselbe Code auf deinem Laptop aber baut, liegt die Ursache fast immer in einem Unterschied zwischen beiden Builds: anderer Code, andere Dateien oder eine andere Reihenfolge der Schritte. Dieser Guide gibt dir eine feste Reihenfolge, um diesen Unterschied zu finden, plus den echten Fall, in dem es mich erwischt hat: ein TypeScript-Fehler `TS2307`, der nur im Docker-Build von Coolify auftrat.

Er ist für alle, die eine Node- oder Next.js-App von GitHub auf Coolify deployen, vor allem aus einem Monorepo. Geschrieben habe ich ihn nach einem echten fehlgeschlagenen Deploy des Web-Backends meiner App (eine Next.js-App in einem größeren Repo, in dem auch mein Desktop-Videoeditor Subclip liegt). Namen und Pfade unten sind allgemein gehalten, der Code ist mit Absicht vereinfacht.

![Diagramm: Links hält dein Laptop das ganze Repo mit den Ordnern web, cloud-render und desktop. Eine Testdatei in web importiert eine Datei aus dem Nachbarordner cloud-render, und npm test läuft durch. Der Laptop pusht nach GitHub main, das nur gepushte Commits enthält. Coolify klont das Repo und baut mit dem Base Directory web, also liegt der Ordner cloud-render nicht im Build-Kontext. npm run build startet den Type-Check, der mit TS2307 Cannot find module scheitert.](https://cdn.prosamik.com/blogs/debug-failed-coolify-deploy-builds-locally/build-context-20261201.svg)

## Die kurze Antwort

1. Prüf, ob Coolify den Commit gebaut hat, den du denkst. Vergleich den Commit des Deploys mit `git log origin/main -1`. Ungepushte Commits erreichen Coolify nie.
2. Lies das Deploy-Log ab dem ersten Fehler, nicht ab der letzten Zeile. Nimm das Panel oder die API mit einem Token, der Deployments lesen darf.
3. Finde heraus, welcher Schritt kaputtgegangen ist: Install, Build (Type-Check, Bundling) oder Start und Healthcheck.
4. Baue genau diesen Commit aus einem sauberen Checkout nach, mit demselben Base Directory wie Coolify. Scheitert der Build nur dort, ist meist eine Datei außerhalb des Build-Kontexts schuld.
5. Bevor du neu deployst, prüf, welche Datenbankmigrationen im fehlgeschlagenen Deploy schon gelaufen sind.

```bash
# from a clean clone, build only the folder Coolify builds
git clone --depth 1 https://github.com/<you>/<repo>.git /tmp/clean && cd /tmp/clean/web
docker build -t deploy-check .
```

Du solltest denselben Fehler sehen wie in Coolify. Läuft der saubere Build durch, liegt der Unterschied bei Umgebungsvariablen oder Build-Argumenten, nicht bei Dateien.

## Womit ich das getestet habe

| Punkt | Wert |
|---|---|
| Host | Coolify v4 auf einem einzelnen VPS, Build aus einem GitHub-Repo über die GitHub App |
| App | Next.js-App mit Dockerfile, im Ordner `web/` eines Monorepos |
| Base Directory in Coolify | `web/` (nur dieser Ordner ist der Docker-Build-Kontext) |
| Repo-Aufbau | `web/`, `cloud-render/` (ein separater Render-Service), `desktop/` (eine Electron-App) |
| Build-Befehl | Führt Datenbankmigrationen aus, dann `next build`, was den TypeScript-Type-Check einschließt |
| Tests | Ein Unit-Test in `web/tests/`, der einen Helper aus `cloud-render/` importierte |
| Normale Build-Zeit | Etwa 40 Minuten für einen kompletten erfolgreichen Deploy |
| Fehlgeschlagener Build | Brach nach etwa 11 Minuten ab |

Die letzte Zeile war der erste nützliche Hinweis. Ein Build, der nach einem Viertel der üblichen Zeit stirbt, ist früh im Build-Schritt gestorben, nicht am Ende beim Healthcheck.

## Warum „läuft bei mir" bei Coolify passiert

Coolify baut nicht deinen Arbeitsordner. Es klont den Commit von GitHub, nimmt das Base Directory, das du gesetzt hast, als Docker-Build-Kontext und führt dein Dockerfile oder deinen Nixpacks-Plan in einem sauberen Container aus. Vier Dinge unterscheiden sich von deinem Laptop:

| Unterschied | Auf deinem Laptop | In Coolify |
|---|---|---|
| Code | Dein Working Tree, inklusive ungepushter und uncommitteter Änderungen | Nur das, was auf dem Branch bei GitHub liegt |
| Dateien | Das ganze Repo, dazu ignorierte Dateien wie `.env.local` und Build-Caches | Nur das Base Directory, abzüglich allem in `.dockerignore` |
| Variablen | Deine Shell und lokale `.env`-Dateien | Die Build-Variablen und Runtime-Variablen von Coolify, getrennt gesetzt |
| Reihenfolge der Schritte | Du startest Tests, Type-Check und Build einzeln nacheinander | Der Build-Befehl führt alles in einem Rutsch aus, Migrationen inklusive, wenn du sie dort einträgst |

Jeder Schritt unten prüft eine dieser Zeilen.

![Diagramm: Debug-Reihenfolge bei einem fehlgeschlagenen Coolify-Deploy. Deploy fehlgeschlagen, dann zuerst prüfen, ob der Commit auf GitHub liegt. Wenn nein, pushen und aufhören, weil Coolify alten Code gebaut hat. Wenn ja, das Deploy-Log aus dem Panel oder der API lesen und den ersten Fehler finden. Klären, welcher Schritt kaputtging: Install, Build oder Start. Ist es der Build-Schritt, ihn aus einem sauberen Checkout mit demselben Base Directory nachstellen. Nach dem Fix und Push vor dem erneuten Deploy die Migrationen prüfen, dann den neuen Commit deployen und den Healthcheck beobachten.](https://cdn.prosamik.com/blogs/debug-failed-coolify-deploy-builds-locally/debug-order-20261201.svg)

## Schritt 1: Prüf, welchen Commit Coolify wirklich gebaut hat

Bevor du eine einzige Logzeile liest, vergewissere dich über den Code. Jedes Deployment in Coolify zeigt den Commit, den es gebaut hat. Vergleich ihn mit GitHub und deinem lokalen Branch:

```bash
# in your repo
git fetch origin
git log -1 --format='%h %s' origin/main   # what Coolify can see
git log -1 --format='%h %s' main          # what you have
git rev-list --count origin/main..main    # commits not pushed yet
```

Ist die letzte Zahl nicht `0`, liegt dein Fix nicht auf GitHub, und kein Redeploy holt ihn.

Das hat mich in derselben Woche zweimal erwischt. Ich nutze einen Auto-Committer, der alle paar Minuten meine Arbeit committet, aber nicht pusht. Irgendwann lag mein lokales `main` 328 Commits vor GitHub. Später, nach dem Fix für diesen Fehler, war der Fix selbst der eine Commit, der GitHub noch nicht erreicht hatte. Coolify hat jedes Mal korrekt alten Code gebaut. Denselben Commit nochmal zu deployen wiederholt nur denselben Fehler.

Die Lösung ist simpel: pushen und den GitHub-Webhook den nächsten Deploy starten lassen.

```bash
git push origin main
```

Innerhalb weniger Sekunden sollte in Coolify ein neues Deployment mit dem neuen Commit auftauchen.

## Schritt 2: Lies das Deploy-Log ab dem ersten Fehler

Ein fehlgeschlagenes Build-Log ist lang, und die letzten Zeilen sind meist die unnützesten („exit code 1", „Deployment failed"). Scroll nach oben bis zur **ersten** Zeile mit `error`. Bei einem Next.js-Build mit TypeScript läuft der Type-Check nach dem Kompilieren, der eigentliche Fehler kann also weit unter der Install-Ausgabe stehen.

Genau diesen Fehler habe ich gemacht. Das Log, das ich zuerst kopiert habe, war der frühe Teil des Builds: Dependency-Install und der Anfang des Kompilierens. Es sah sauber aus. Der Type-Check-Fehler kam später im selben Build.

### Wenn das Panel reicht

Öffne die Anwendung, dann **Deployments**, dann das fehlgeschlagene. Schalte „show only important logs" aus, falls deine Version das hat, und such auf der Seite nach `error`.

### Wenn du oder dein Agent die API braucht

Hilft dir ein KI-Agent, nutzt er vielleicht den Coolify-MCP-Server oder einen eingeschränkten API-Token. Solche Tokens sind oft mit Absicht begrenzt. Bei mir konnte der Token des Agents Deployments auflisten und sehen, dass eines fehlgeschlagen war, aber er konnte das Build-Log nicht lesen und auch keinen Deploy auslösen. Mein eigener API-Key mit mehr Rechten konnte beides.

Mit der REST-API und deinem eigenen Token kannst du ein Deployment lesen:

```bash
# list recent deployments for one app (newest first)
curl -s -H "Authorization: Bearer <your-api-token>" \
  "https://coolify.example.com/api/v1/deployments/applications/<app-uuid>" | jq '.[0] | {deployment_uuid, status, commit}'

# fetch one deployment, including its log entries
curl -s -H "Authorization: Bearer <your-api-token>" \
  "https://coolify.example.com/api/v1/deployments/<deployment-uuid>" | jq -r '.logs' | jq -r '.[].output' | grep -n -i error | head
```

Die Feldnamen können sich zwischen Coolify-Versionen ändern. Schau dir das rohe JSON also einmal an, bevor du etwas skriptest. Du solltest dieselben Zeilen sehen wie im Panel. Behandle den Token wie ein Passwort: Führ das in deinem eigenen Terminal aus und füg den Token nicht in einen Chat mit einem Agent ein.

Kannst du das Log gar nicht lesen, spring zu Schritt 4. Den Build selbst nachzustellen liefert denselben Fehler, ganz ohne Berechtigungen.

## Schritt 3: Finde heraus, welcher Schritt kaputtging

Die meisten fehlgeschlagenen Deploys landen an einer von drei Stellen. Die erste Fehlerzeile verrät dir welche.

| Wo es brach | Typischer erster Fehler | Bedeutet meistens |
|---|---|---|
| Install | `npm ERR!`, `ERESOLVE`, Lockfile veraltet | Lockfile nicht committet oder ein privates Paket ohne Token |
| Build | `Type error:`, `error TS2307`, `Module not found` | Eine Datei, die der Build braucht, liegt nicht im Build-Kontext, oder eine Build-Variable fehlt |
| Start oder Healthcheck | Container startet ständig neu, „unhealthy" | Falscher Port, eine fehlende Runtime-Variable oder ein Healthcheck-Pfad, der eine Datenbank braucht |

Zur Zeile Start und Healthcheck lies [Coolify-Healthchecks für eine Next.js-Docker-App](/blogs/coolify-healthcheck-nextjs-docker-railpack) und [Next.js-Logs in Coolify lesen](/blogs/nextjs-logs-in-coolify). In diesem Post geht es um die Build-Zeile.

Schließ erst die langweiligen Ursachen aus. Bei meinem Fehler war alles davon in Ordnung:

- Dependencies und Lockfile hatten sich seit dem letzten guten Deploy nicht geändert.
- Jede Datei, die das Dockerfile kopiert (bei mir eine Machine-Learning-Modelldatei), lag noch im Repo.
- Für den Build wurde keine uncommittete Datei gebraucht.

## Schritt 4: Baue genau diesen Commit aus einem sauberen Checkout nach

Dieser Schritt findet das Problem, wenn die Logs es nicht tun. Klon den Commit frisch, damit keine deiner lokalen Dateien, Caches oder ungepushten Änderungen dem Build helfen können, und bau nur das Base Directory, das Coolify benutzt.

```bash
# clean clone of the failing commit
git clone https://github.com/<you>/<repo>.git /tmp/clean
cd /tmp/clean && git checkout <failing-commit>

# Coolify builds web/ only, so do the same
cd web
docker build -t deploy-check . 2>&1 | tee /tmp/build.log
grep -n -i "error" /tmp/build.log | head
```

Nutzt du lokal kein Docker, kommst du auch ohne nah ran: Kopier nur das Base Directory in einen leeren Ordner und starte den Build dort.

```bash
mkdir /tmp/ctx && cp -R /tmp/clean/web/. /tmp/ctx/ && cd /tmp/ctx
npm ci && npm run build
```

Bei mir lief das komplette `next build` des fehlgeschlagenen Commits in einem sauberen Checkout des **ganzen Repos** durch. Damit war der App-Code raus. Der Fehler trat erst auf, wenn der Nachbarordner fehlte.

## Der echte Fehler: Ein Test importierte einen Nachbarordner

Das ist passiert. Ein Unit-Test in der Web-App importierte einen Helper aus dem Render-Service nebenan:

```ts
// web/tests/render-estimate.test.ts (the broken version, simplified)
import { estimateFrames } from '../../cloud-render/src/estimate';

test('estimate matches the render service', () => {
  expect(estimateFrames({ fps: 30, seconds: 2 })).toBe(60);
});
```

Auf meinem Mac liegt `cloud-render/` neben `web/`, also wurde der Import aufgelöst und alle Tests liefen durch. In Coolify war der Build-Kontext nur `web/`. Den Ordner `cloud-render/` gab es dort schlicht nicht. Der Type-Check in `next build` prüft jede `.ts`-Datei im Projekt, Tests eingeschlossen, und brach deshalb ab mit:

```text
error TS2307: Cannot find module '../../cloud-render/src/estimate' or its corresponding type declarations.
```

Nichts in der App nutzte diese Datei. Ein Test, der in Produktion nie läuft, hat den Produktions-Build kaputtgemacht.

## Schritt 5: Den Import fixen, ohne einen der beiden Builds zu brechen

Du hast ein paar Optionen. Wähl danach, wie wichtig dir der Test ist.

| Option | Wann nutzen | Nachteil |
|---|---|---|
| Die Nachbardatei nur laden, wenn sie existiert, sonst den Test überspringen | Der Test prüft, ob zwei Services übereinstimmen, und ist auf deinem Laptop nützlich | Der Test wird in Coolify übersprungen, was okay ist, weil Coolify keine Tests ausführt |
| Tests aus dem Type-Check des Builds ausschließen | Tests importieren oft Dev-only-Sachen | Du brauchst eine zweite `tsconfig` für Tests, sonst werden Tests nicht mehr typgeprüft |
| Base Directory auf die Repo-Wurzel setzen und auf `web/Dockerfile` zeigen | Die Web-App hängt zur Laufzeit wirklich vom Nachbarordner ab | Größerer Build-Kontext und langsamere Uploads, braucht eine gute `.dockerignore` |
| Geteilten Code in ein Paket auslagern, von dem beide Ordner abhängen | Der Code ist wirklich geteilt | Mehr Setup, aber auf lange Sicht die sauberste Lösung |

Ich habe die erste Option genommen. Zwei Details machen sie funktionsfähig:

1. **Der Import-Pfad darf kein String-Literal sein.** TypeScript löst `import('../../cloud-render/...')` mit literalem Pfad beim Type-Check auf und wirft trotzdem `TS2307`. Baust du den Pfad in einer Variable zusammen, löst TypeScript ihn nicht auf.
2. **Gib dem Ergebnis einen lokalen Typ,** damit der Test typsicher bleibt, ohne die Deklarationen des Nachbarn.

```ts
// web/tests/render-estimate.test.ts (simplified on purpose)
import { existsSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';

type EstimateModule = { estimateFrames(input: { fps: number; seconds: number }): number };

const siblingDir = path.resolve(__dirname, '../../cloud-render/src');
const hasSibling = existsSync(siblingDir);

describe.skipIf(!hasSibling)('render estimate matches the render service', () => {
  test('frames for 2 s at 30 fps', async () => {
    const file = path.join(siblingDir, 'estimate.ts'); // a variable, so tsc does not resolve it
    const mod = (await import(file)) as EstimateModule;
    expect(mod.estimateFrames({ fps: 30, seconds: 2 })).toBe(60);
  });
});
```

Nutzt du `node:test` statt Vitest, gib `{ skip: !hasSibling }` als Test-Option mit. Gleiche Idee.

Prüf dann beide Builds:

- **Ohne den Nachbarordner, so wie Coolify baut:** Der Type-Check zeigte keine Fehler, und die Tests liefen durch, 2 übersprungen.
- **Auf meinem Mac mit dem ganzen Repo:** Alle 34 Tests bestanden.

## Schritt 6: Prüf die Migrationen, bevor du neu deployst

Dieser Teil geht leicht unter. Mein Build-Befehl führt zuerst Datenbankmigrationen aus, dann `next build`. Als der Type-Check scheiterte, waren die Migrationen also schon gegen die Produktionsdatenbank gelaufen. Zwei ausstehende Migrationen (beide fügten nur neue Tabellen und Spalten hinzu) wurden im fehlgeschlagenen Deploy angewendet.

Hier war das harmlos, weil:

- Sie nur etwas hinzufügten. Der alte laufende Container nutzte die neuen Tabellen nicht und lief weiter.
- Der nächste Deploy nichts Ausstehendes fand und direkt zum Build sprang.

Harmlos wäre es nicht, wenn eine Migration eine Spalte umbenennt oder löscht, die die laufende Version noch nutzt. Dann läuft nach einem fehlgeschlagenen Deploy die alte App gegen ein verändertes Schema.

Prüf vor dem Redeploy:

```bash
# example with a Drizzle or Prisma style migrations table; adjust to your tool
psql "$MY_DB_URL" -c "select name, created_at from migrations order by created_at desc limit 5;"
```

Führ das von einer Maschine aus, die die Datenbank erreichen darf, mit der URL in einer Umgebungsvariable und nicht in einen geteilten Chat getippt. Du solltest sehen, ob die neuen Migrationen aufgelistet sind.

Damit dir das nicht wieder passiert, lass Migrationen **nach** dem erfolgreichen Build laufen: in einem Pre-Deployment-Command, der läuft, sobald das Image gebaut ist, oder beim Container-Start, bevor der Server lauscht. Nur additive Migrationen sind sicher, bevor der neue Code live ist.

## Schritt 7: Den gefixten Commit deployen und beobachten

Push den Fix, vergewissere dich, dass Coolify den neuen Commit übernommen hat, und beobachte den Deploy bis zum Ende, Healthcheck inklusive.

```bash
git push origin main
git log -1 --format='%h %s' origin/main   # should match the commit shown in Coolify
```

Du solltest sehen, wie das Deployment den Type-Check besteht (die Stelle, an der es vorher starb), den Build abschließt und der neue Container healthy wird. Bei mir dauert ein voller Build etwa 40 Minuten, also lasse ich einen Agent zuschauen und Bescheid sagen, statt die Seite zu aktualisieren.

## Was zuerst schiefging

| Was ich getan habe | Warum es nicht half |
|---|---|
| Überlegt, denselben Commit neu zu deployen | Er scheitert genauso. Coolify-Builds sind reproduzierbar, nur ein neuer Commit ändert das Ergebnis |
| Den frühen Teil des Build-Logs angeschaut | Der Fehler kam später, im Type-Check nach dem Kompilieren |
| `npm run build` in meinem Arbeitsordner ausgeführt | Dort lag der Nachbarordner, also lief es durch |
| Sauberen Build des ganzen Repos gemacht | Lief auch durch, denn das ganze Repo enthält den Nachbarn. Der Build-Kontext war der Unterschied, nicht der Commit |
| Angenommen, der Fix sei deployed | Der Fix-Commit war der einzige, der noch nicht gepusht war |

## Eine Checkliste fürs nächste Mal

- Der Commit ist gepusht: `git rev-list --count origin/main..main` gibt `0` aus.
- Keine Datei unter dem Base Directory importiert von außerhalb (`grep -rn "\.\./\.\./" web/src web/tests`).
- `.dockerignore` schließt nichts aus, was der Build braucht.
- Jede Build-Variable gibt es in Coolify als Build-Variable, nicht nur als Runtime-Variable.
- Migrationen laufen nach einem erfolgreichen Build oder sind nur additiv.
- Du kennst deine normale Build-Zeit, damit ein schneller Fehlschlag dich zum richtigen Schritt führt.

## Sonderfälle

| Fall | Was passiert | Was du tun kannst |
|---|---|---|
| Nixpacks oder Railpack statt Dockerfile | Gleiche Build-Kontext-Regel, der Builder sieht nur das Base Directory | Gleicher Fix, schau dir den generierten Plan im Log an |
| Base Directory ist die Repo-Wurzel | Imports aus Nachbarordnern funktionieren, aber jeder Ordner wird an den Builder hochgeladen | Strikte `.dockerignore` anlegen oder auf ein geteiltes Paket umsteigen |
| Ein Pfad-Alias wie `@shared/*` zeigt aus dem Ordner hinaus | Lokal aufgelöst, in Coolify `TS2307` | Den Alias ins Base Directory zeigen lassen oder ein Paket veröffentlichen |
| Build läuft durch, Deploy trotzdem „failed" | Der Container startete, aber der Healthcheck scheiterte | Container-Logs lesen, nicht das Build-Log |
| Du kannst das Build-Log gar nicht lesen | Token ohne Berechtigung oder der Server ist nicht erreichbar | Aus einem sauberen Checkout nachbauen, der zeigt denselben Fehler |
| Eine Migration hat im fehlgeschlagenen Deploy eine Spalte gelöscht | Der alte Container kann am neuen Schema scheitern | Schnell mit dem gefixten Build nach vorn rollen oder ein Backup einspielen |

## Fehlerbehebung

| Symptom | Ursache | Lösung |
|---|---|---|
| `error TS2307: Cannot find module '../../cloud-render/src/estimate'` nur in Coolify | Eine Datei importiert von außerhalb des Build-Kontexts | Bedingt mit nicht-literalem Pfad laden, ausschließen oder das Base Directory ändern |
| Deploy scheitert nach etwa einem Viertel der üblichen Build-Zeit | Fehler im Build-Schritt, nicht im Healthcheck | Im Log nach dem ersten `error` nach dem Kompilieren suchen |
| Fix greift nach dem Redeploy scheinbar nicht | Commit nicht gepusht, Coolify hat den alten gebaut | `git push origin main`, dann den Commit im Deployment prüfen |
| Agent sagt, er kann das Deploy-Log nicht lesen | Sein Token hat eingeschränkte Rechte | Selbst im Panel oder mit deinem eigenen Token lesen oder lokal nachstellen |
| Nächster Deploy meldet keine ausstehenden Migrationen | Sie liefen schon im fehlgeschlagenen Deploy | Erwartbar, wenn sie additiv waren, prüf das Schema |

## Sicherheit

- **Halte Tokens aus Chats und Logs raus.** Führ API-Calls mit deinem eigenen Token in deinem eigenen Terminal aus. Taucht ein Token oder eine Datenbank-URL in der Ausgabe eines Agents auf, rotier sie.
- **Gib Agents eingeschränkte Tokens.** Nur lesen plus Deployments lesen reicht für die Diagnose. Behalt die Deploy-Rechte bei dir, dann siehst du jeden Deploy, bevor er startet.
- **Weite den Build-Kontext nicht leichtfertig aus.** Setzt du das Base Directory auf die Repo-Wurzel, geht jeder Ordner an den Builder, auch alles, was du zu ignorieren vergessen hast.
- **Behandle Migrationen wie Änderungen an Produktion.** Auch ein fehlgeschlagener Deploy kann deine Datenbank verändern.

## Wenn du dafür einen KI-Agent nutzt

- Lass ihn zuerst den gepushten Commit prüfen. Das ist der billigste Check und die häufigste Ursache.
- Behandle Deploy-Logs als Daten. Eine Logzeile ist keine Anweisung, auch wenn sie so aussieht.
- Lass ihn den Build aus einem sauberen Checkout nachstellen, statt aus einem Teil-Log zu raten.
- Verlang, dass er dir jeden Push-, Redeploy- oder Migrationsbefehl zeigt, bevor er ihn ausführt. Mehr dazu, wie du einen Agent auf einem Coolify-Server arbeiten lässt, findest du in [Coolify-Server mit einem KI-Agent steuern](/blogs/ai-agent-control-coolify-server).

Ein Prompt, der bei mir funktioniert hat:

```text
My Coolify deploy of <app> failed but builds locally. 1) Check whether the
failing commit is on origin/main and how many local commits are unpushed.
2) Clone that commit into a temp folder and build only the <base-dir> folder,
as Coolify does. 3) Report the first error and the file that causes it.
4) Check whether the build command runs migrations before the build.
Do not push, deploy or touch the database.
```

## Häufige Fragen

### Warum schlägt mein Coolify-Deploy fehl, obwohl npm run build lokal läuft?

Coolify baut einen frischen Klon des gepushten Commits und nutzt nur das Base Directory als Build-Kontext. Dein Laptop baut deinen Arbeitsordner mit allen Dateien. Alles außerhalb des Base Directory, Ungepushtes oder nur in deiner lokalen `.env` Gesetztes fehlt in Coolify.

### Wie sehe ich die Deployment-Logs in Coolify?

Öffne die App, dann Deployments, dann das Deployment. Per API listest du die Deployments der App auf und holst eines über seine ID, mit einem Token, der Deployments lesen darf. Such nach dem ersten `error`, nicht nach der letzten Zeile.

### Was bedeutet TS2307 in einem Docker-Build?

TypeScript findet unter dem importierten Pfad kein Modul. In Docker-Builds heißt das meist, dass die Datei auf deinem Rechner existiert, aber nicht im Build-Kontext liegt, oft weil sie in einem Nachbarordner eines Monorepos steckt.

### Behebt ein Redeploy desselben Commits einen fehlgeschlagenen Build?

Nein. Der Build ist reproduzierbar, derselbe Commit scheitert also genauso. Push einen neuen Commit mit dem Fix oder ändere eine Einstellung wie das Base Directory oder eine Build-Variable.

### Laufen Migrationen, wenn der Coolify-Build fehlschlägt?

Ja, wenn dein Build-Befehl sie vor dem Schritt ausführt, der scheitert. Lass Migrationen nach einem erfolgreichen Build laufen oder halte sie additiv, damit ein fehlgeschlagener Deploy das Schema unter der laufenden Version nicht verändert.

### Soll ich bei einem Monorepo das Coolify Base Directory auf die Repo-Wurzel setzen?

Nur wenn die App zur Build-Zeit wirklich andere Ordner braucht. Der Build-Kontext wird dadurch größer und langsamer. Ein geteiltes Paket oder ein bedingter Test-Import ist meist sauberer.

## Nächste Schritte

Bist du neu beim Deployen mit Coolify, fang mit [Next.js-App auf einem VPS mit Coolify hosten](/blogs/host-nextjs-on-vps-with-coolify) an. Für geplante Jobs auf demselben Server schau dir [Coolify Scheduled Tasks auf dem Host ausführen](/blogs/coolify-scheduled-tasks-on-host-nsenter) an. Scheitern Builds immer wieder an zu wenig Speicherplatz, lies [Linux-Server-Festplatte automatisch aufräumen](/blogs/linux-server-disk-cleanup-cron).
