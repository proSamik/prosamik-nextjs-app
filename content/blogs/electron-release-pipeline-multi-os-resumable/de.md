---
title: Fortsetzbare Electron-Release-Pipeline für mehrere Betriebssysteme bauen (Signieren, Notarisieren, Testen, Hochladen)
seoTitle: Electron-Release-Pipeline bauen: fortsetzbar, multi-OS
description: Ein Node-Skript baut, signiert, notarisiert, testet und lädt deine Electron-App für macOS, Windows und Linux parallel hoch und macht nach Fehlern dort weiter.
category: Deployment
publishedAt: 2026-12-01T06:26:17+05:30
updatedAt: 2026-12-01T06:26:17+05:30
order: 135
readTime: 17 min
primaryKeyword: electron release pipeline
keywords: [electron release skript, electron-builder release für mehrere plattformen, electron app notarisieren und hochladen, electron release automatisieren, electron smoke test, fortsetzbarer upload per ssh, electron-updater latest.yml, electron app signieren mac windows linux, release pipeline ohne ci]
related: [launch-mac-app-with-payments, ssh-into-linux-vm-from-mac, ssh-into-windows-vm-from-mac, nextjs-cloudflare-r2-cdn-wrangler]
subclipBlurb: Subclips Desktop-Videoeditor geht über die Release-Pipeline aus diesem Artikel für macOS, Windows und Linux raus. Jeder Build wird vor dem Upload auf einer echten Maschine getestet.
rankizzBlurb: Rankizz zeigt dir, ob deine Entwickler-Guides bei Google ranken und von KI-Suchen zitiert werden, als Web-App, REST-API und MCP-Server.
---

Ein Release-Skript für eine Electron-App muss vier Dinge gut können: alle Betriebssysteme gleichzeitig bauen, einen kaputten Build stoppen, bevor er bei Nutzern landet, ein wackliges Netz überleben und nach einem Fehler dort weitermachen, wo es hängengeblieben ist, statt von vorn anzufangen. In diesem Guide baust du das als ein schlichtes Node-Skript mit parallelen Lanes für macOS, Windows und Linux, einer State-Datei pro Version, Testgates auf echten Maschinen, fortsetzbaren Uploads und einem Update-Feed, der immer als Letztes geschrieben wird.

Das Ganze stammt aus einem echten Projekt: der Release-Pipeline meines Desktop-Videoeditors Subclip, der als Electron-App auf allen drei Betriebssystemen läuft. Die Snippets sind absichtlich kurz, generisch und vereinfacht. Sie zeigen das Muster, nicht den Produktionscode. Was ich nicht getestet habe, sage ich dazu.

![Diagramm: Ein Release-Befehl startet einen gemeinsamen Vorbereitungsschritt (Typecheck, Kompilieren, Unit-Tests). Danach laufen drei Lanes parallel: mac (Build, Signieren und Notarisieren, Prüfen, Smoke-Test auf diesem Mac, Upload, Links, Feed, öffentliche Prüfung, Homebrew), win (Zertifikat sicherstellen, Build und Signieren, Prüfen, Smoke-Test auf der Windows-Test-VM per SSH, Upload, Links, Feed, öffentliche Prüfung) und linux (deb, rpm, AppImage, Prüfsummen signieren, Prüfen, Smoke-Test auf einer Linux-Maschine per SSH, Upload, Links, Feed, öffentliche Prüfung). Jeder Schritt schreibt seinen Status in eine State-Datei für diese Version. Ein Fehler stoppt nur die eigene Lane.](https://cdn.prosamik.com/blogs/electron-release-pipeline-multi-os-resumable/release-lanes-20261201.svg)

## Die kurze Antwort

1. Teile das Release in **Lanes** auf (mac, win, linux). Die Schritte innerhalb einer Lane laufen nacheinander. Die Lanes laufen parallel, und ein Fehler stoppt nur die eigene Lane.
2. Halte jeden Schritt in einer **State-Datei pro Version** fest (`.release/state-1.2.3.json`). Läuft das Release erneut, werden Schritte übersprungen, die schon `done` sind. Mit einem Befehl `step <lane:step>` wiederholst du einen einzelnen Schritt, mit `reset <lane>` vergisst du eine ganze Lane.
3. Setze **Testgates** vor jeden Upload: Unit-Tests einmal, dann ein Smoke-Test des echten gepackten Builds jeder Lane, auf einer echten Maschine mit dem jeweiligen Betriebssystem (lokal für macOS, per SSH für Windows und Linux).
4. Pack jeden Kindprozess in ein **hartes Timeout und ein Timeout für fehlende Ausgabe**, damit ein hängender Schritt mit einer Begründung fehlschlägt, statt ewig zu warten.
5. Veröffentliche in fester Reihenfolge: **versionierte Dateien, dann die „latest“-Links, zuletzt der Update-Feed**, und danach holst du den öffentlichen Feed ab und prüfst ihn.

```bash
node scripts/release.mjs                 # everything, resumes from the state file
node scripts/release.mjs status          # what is done, failed or pending
node scripts/release.mjs step linux:smoke  # run exactly one step again
node scripts/release.mjs reset win       # forget the win lane and rebuild it next run
```

## Worauf ich das laufen lasse

| Punkt | Wert |
|---|---|
| Build-Maschine | Mac mit Apple Silicon (baut alle drei Betriebssysteme) |
| Packager | electron-builder mit `--publish never` (das Skript lädt hoch, nicht der Packager) |
| macOS | arm64 `.dmg` und `.zip`, mit Developer-ID-Zertifikat signiert und von Apple notarisiert |
| Windows | x64-NSIS-Installer, mit einem selbstsignierten Authenticode-Zertifikat signiert |
| Linux | `.deb`, `.rpm` und AppImage, dazu eine `SHA256SUMS`-Datei, signiert mit einem Ed25519-Schlüssel |
| Testmaschinen | Dieser Mac, eine Windows-11-Test-VM und eine Linux-Maschine per SSH (manchmal über SSH durch einen Websocket-Tunnel, wenn ich unterwegs bin) |
| Storage | Ein S3-kompatibler Bucket hinter einem CDN (hier `my-bucket`, `downloads.example.com`) |
| Update-Client | electron-updater, liest `latest-mac.yml`, `latest.yml` und `latest-linux.yml` |
| Sprache | Ein Node.js-Skript, kein CI-Dienst |

## Schritt 1: Beschreibe die Lanes als Daten

Schreib das Release als Tabelle von Schritten, nicht als lange Funktion. Genau diese Tabelle macht Fortsetzen, `status`, `step` und `reset` einfach, weil jeder Schritt eine stabile ID wie `win:build` hat.

```js
// scripts/release.mjs (simplified on purpose)
const LANES = {
  mac:   ['build', 'verify', 'smoke', 'upload', 'links', 'feed', 'verify-public', 'homebrew'],
  win:   ['ensure-cert', 'build', 'verify', 'smoke', 'upload', 'links', 'feed', 'verify-public'],
  linux: ['build-deb', 'build-rpm', 'build-appimage', 'sign', 'verify', 'smoke',
          'upload', 'links', 'feed', 'verify-public'],
};
const SHARED = ['shared:prepare', 'shared:test']; // compile once, unit tests once

const NETWORK = new Set(['upload', 'links', 'feed', 'verify-public', 'homebrew']);
const retriesFor = (step) =>
  step === 'smoke' ? 1 : NETWORK.has(step) ? 3 : step.startsWith('build') ? 1 : 0;
```

Ein paar Regeln, auf die ich mich nach echten Läufen festgelegt habe:

- **Gemeinsame Arbeit läuft einmal.** Typecheck und Kompilieren passieren in `shared:prepare`, alle drei Lanes verwenden das Ergebnis weiter. Die Unit-Tests laufen einmal in `shared:test`.
- **Netzwerkschritte werden wiederholt, Testgates meistens nicht.** Ein Upload, der an einer abgebrochenen Verbindung scheiterte, verdient drei weitere Versuche. Ein fehlgeschlagener Unit-Test nicht. Der Smoke-Test bekommt einen Retry, weil das Starten einer GUI-App auf einer VM manchmal einfach langsam ist.
- **Ein electron-builder-Lauf pro Linux-Target.** Deb, rpm und AppImage in einem Aufruf kamen sich ständig bei gemeinsamen Dateien in die Quere, deshalb ist jedes Target ein eigener Schritt. AppImage läuft zuletzt, damit dessen Feed-Datei auf der Platte übrig bleibt.

Der `homebrew`-Schritt am Ende der mac-Lane aktualisiert einen Homebrew-Cask. Den Teil habe ich separat beschrieben: [Mac-App mit Homebrew ausliefern](/blogs/homebrew-cask-tap-mac-app).

## Schritt 2: Führe eine State-Datei pro Version

Jeder Schritt schreibt einen Eintrag: Status, Versuche, Dauer, den letzten Fehler und den Pfad zu seiner Log-Datei. Die Datei heißt wie die Version, eine neue Version startet also sauber, und ein alter Lauf bleibt zum Nachlesen erhalten.

```js
// scripts/release.mjs
import { readFileSync, writeFileSync, renameSync, mkdirSync } from 'node:fs';

const statePath = `.release/state-${version}.json`;
const state = load() ?? { version, steps: {} };

function load() {
  try { return JSON.parse(readFileSync(statePath, 'utf8')); } catch { return null; }
}
function save() {
  mkdirSync('.release', { recursive: true });
  writeFileSync(statePath + '.tmp', JSON.stringify(state, null, 2));
  renameSync(statePath + '.tmp', statePath); // atomic: a crash never leaves half a file
}

// A step left "running" by a runner that died (Ctrl-C, crash) is not running.
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
for (const r of Object.values(state.steps)) {
  if (r.status === 'running' && !alive(r.pid)) r.status = 'interrupted';
}
```

Zwei Details sind wichtiger, als sie aussehen:

- **Schreib über eine temporäre Datei und benenne sie dann um.** Drei Lanes speichern den State gleichzeitig. Ein Rename ist atomar, du liest also nie eine halbe JSON-Datei.
- **Speichere die PID des Runners.** Ohne sie hinterlässt ein mit Ctrl-C abgebrochener Lauf Schritte, die für immer `running` melden, und der nächste Lauf überspringt sie entweder oder weigert sich zu starten.

Nach einem Teillauf siehst du eine Datei wie diese:

```json
{
  "version": "1.2.3",
  "steps": {
    "mac:build": { "status": "done", "attempts": 1, "durationMs": 512000 },
    "linux:smoke": { "status": "failed", "attempts": 2, "error": "payload-transfer: ssh exit 255", "log": ".release/logs/linux-smoke.log" }
  }
}
```

## Schritt 3: Lass die Lanes parallel laufen und isoliere Fehler

Jede Lane ist eine asynchrone Schleife über ihre Schritte. Die Lanes laufen mit `Promise.allSettled`, eine abgelehnte Lane bricht die anderen also nie ab. Innerhalb einer Lane stoppt ein fehlgeschlagener Schritt nur diese Lane.

```js
// scripts/release.mjs
async function runLane(lane) {
  for (const step of LANES[lane]) {
    const id = `${lane}:${step}`;
    const rec = (state.steps[id] ??= { status: 'pending', attempts: 0 });
    if (rec.status === 'done' && !force) continue;          // resume: skip finished work
    for (let attempt = 0; ; attempt++) {
      Object.assign(rec, { status: 'running', pid: process.pid, attempts: rec.attempts + 1 });
      save();
      try { await STEPS[id](ctx(id)); rec.status = 'done'; save(); break; }
      catch (e) {
        rec.error = String(e.message);
        if (attempt >= retriesFor(step)) { rec.status = 'failed'; save(); throw e; }
      }
    }
  }
}

await runShared();                                   // prepare + unit tests, once
const results = await Promise.allSettled(lanes.map(runLane));
printGateReport(results);                            // what failed, per lane, with log paths
```

Dazu kommen zwei Befehle, die das Skript nach einem Fehler erst richtig brauchbar machen:

- `step win:build` führt genau einen Schritt aus und ignoriert seinen gespeicherten Status. Den startest du (oder ein KI-Agent), nachdem die Ursache behoben ist.
- `reset win` setzt jeden `win:*`-Eintrag auf `pending` zurück. `reset win:build` setzt einen einzelnen Schritt zurück. `reset all` leert die Datei.

Der Befehl `status` gibt die Tabelle aus der State-Datei aus. Ein Flag `--watch`, das sie alle paar Sekunden neu ausgibt, reicht als Live-Board. Mit einem Flag `--json` kann ein Agent sie lesen, ohne Text zu parsen.

## Schritt 4: Signiere und notarisiere im Build-Schritt

Das Signieren gehört in den Build-Schritt, damit in einer Lane nie ein unsignierter Build herumliegt, den ein späterer Schritt versehentlich hochladen könnte.

| OS | Was der Build-Schritt macht | Wo das Geheimnis liegt |
|---|---|---|
| macOS | electron-builder signiert mit dem Developer-ID-Zertifikat aus dem Schlüsselbund, schickt den Build an Apples Notarisierungsdienst und heftet dann das Ticket an | Schlüsselbund, dazu die Apple-Zugangsdaten als Shell-Variablen (`MY_APPLE_ID`, `MY_APPLE_APP_PASSWORD`, `MY_APPLE_TEAM_ID`) |
| Windows | Ein einmaliger `ensure-cert`-Schritt erzeugt ein selbstsigniertes Code-Signing-Zertifikat, falls noch keins existiert, dann signiert electron-builder den Installer damit | Ein Schlüsselordner außerhalb des Repos, das Passwort in einer Shell-Variable |
| Linux | Ein `sign`-Schritt schreibt `SHA256SUMS` für jedes Paket und signiert diese Datei mit einem Ed25519-Schlüssel. Der öffentliche Schlüssel wird neben den Dateien veröffentlicht | Derselbe Schlüsselordner außerhalb des Repos |

```bash
# Linux: sign the checksum file, users verify with the published public key
sha256sum *.deb *.rpm *.AppImage > SHA256SUMS
openssl pkeyutl -sign -rawin -inkey release-key.pem -in SHA256SUMS -out SHA256SUMS.sig
# user side
openssl pkeyutl -verify -pubin -inkey release-public.pem -rawin -in SHA256SUMS -sigfile SHA256SUMS.sig
```

Ein selbstsigniertes Windows-Zertifikat entfernt die SmartScreen-Warnung nicht. Es belegt, dass der Installer nach dem Build nicht verändert wurde, und es hält den Signierschritt bereit, für den Tag, an dem du ein echtes Zertifikat kaufst. Sei auf deiner Download-Seite ehrlich dazu.

Danach prüft ein `verify`-Schritt die Dateien, bevor irgendetwas getestet oder hochgeladen wird: Die erwarteten Artefakte existieren, und ihre Größe und ihr sha512 passen zum Feed, den electron-builder geschrieben hat. Passt es nicht, wurde die Datei nach dem Build neu gebaut oder verändert, und die Lane sollte neu bauen.

## Schritt 5: Mach jeden Upload von Tests des echten Builds abhängig

Unit-Tests beweisen deinen Code. Sie beweisen nicht, dass sich die gepackte App öffnet. Mein erstes Gate habe ich eingebaut, nachdem ein Windows-Build ohne ein natives Modul rausgegangen war und bei jedem Nutzer beim Start abstürzte. Ein Smoke-Test des echten Installers hätte das in einer Minute gefunden.

Der Smoke-Test lässt den gepackten Build jeder Lane auf diesem Betriebssystem laufen:

- **Erst statische Checks:** Native Binaries für die Plattform stecken im Paket, die mitgelieferten Tools haben den richtigen CPU-Typ, jedes Modul, das der Main-Prozess zur Laufzeit lädt, ist gepackt, und unter macOS laufen `codesign --verify --deep --strict`, `spctl` und `stapler validate` durch.
- **Start:** Starte die App mit einem frischen, isolierten `--user-data-dir` und einem eigenen Port, nie mit dem echten Profil.
- **Lebt sie:** Ein Fensterprozess existiert, und die App antwortet auf ihrer lokalen API (meine hat einen lokalen MCP-Server, der Check ruft also `tools/list` und ein paar Read-only-Tools auf).
- **Logs:** Kein „Cannot find module“, keine unbehandelten Fehler, keine Crash-Dumps.
- **Beenden:** Die App beendet sich auf Aufforderung und lässt keinen Prozess zurück.
- **Installer-Pfad (Windows und Linux):** Installiere das Paket, führe dieselben Checks auf der installierten App aus, deinstalliere es wieder.

![Diagramm: Das Release-Skript auf dem Mac führt den Smoke-Test auf drei Wegen aus. Auf dem Mac startet es die gepackte .app direkt. Für Windows kopiert es den Build per SSH auf die Windows-Test-VM und startet die App über einen einmaligen interaktiven geplanten Task, weil eine SSH-Sitzung kein Fenster öffnen kann. Für Linux lädt es einen Tarball fortsetzbar per SSH auf die Linux-Maschine hoch, entpackt ihn und startet die App auf einem virtuellen Xvfb-Display. In allen drei Fällen lässt eine SSH-Portweiterleitung das Skript die lokale API der App aufrufen, danach hält eine report.json pro Check Bestanden oder Durchgefallen fest.](https://cdn.prosamik.com/blogs/electron-release-pipeline-multi-os-resumable/smoke-gate-20261201.svg)

Regeln, die das Gate ehrlich gehalten haben:

- **Eine nicht erreichbare Testmaschine lässt das Gate durchfallen.** „Konnte nicht getestet werden“ heißt nicht „bestanden“. Der Lauf endet mit einem Gate-Report, und du entscheidest.
- **Die einzige Umgehung ist ein ausdrückliches Flag** (`--skip-tests` oder `--no-smoke`), und der Report sagt dann `SKIPPED by flag`. Ich habe Windows und Linux schon mit übersprungenen Gates ausgeliefert, als die Windows-VM aus war. Das Flag machte daraus eine Entscheidung statt eines Versehens.
- **Beende nie einen Prozess, den du nicht selbst gestartet hast.** Der Test findet seine eigenen Prozesse über das eindeutige `--user-data-dir` dieses Laufs.
- **Ersetze nie eine echte Installation.** Ist das Paket auf der Testmaschine schon installiert, bricht der Installer-Check ab und sagt das. Auf meiner Linux-Maschine läuft die echte App für andere Arbeit, und der Test darf sie nicht stillschweigend entfernen.

Wie ich überhaupt per SSH an die VMs komme, steht in [SSH auf eine Linux-VM vom Mac](/blogs/ssh-into-linux-vm-from-mac) und [SSH auf eine Windows-VM vom Mac](/blogs/ssh-into-windows-vm-from-mac).

## Schritt 6: Gib jedem Kindprozess ein Timeout

Diesen Schritt habe ich ergänzt, nachdem mich ein Release einen ganzen Abend gekostet hatte. Jeder Befehl kann hängen: ein Notarisierungs-Upload, eine SSH-Sitzung, deren Netz weg ist, ein Test, der auf ein Fenster wartet, das nie aufgeht. Ein Release-Skript, das ewig wartet, ist schlimmer als eins, das fehlschlägt.

Gib dem Prozess-Runner zwei Limits: ein hartes Limit für den ganzen Befehl und eins für eine Phase ganz ohne Ausgabe. Jedes davon beendet den Befehl und seine ganze Prozessgruppe.

```js
// scripts/release.mjs
import { spawn } from 'node:child_process';

function run(cmd, args, { timeoutMs = 0, idleMs = 0, log }) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'], detached: true });
    const started = Date.now();
    let last = Date.now(), why = null;
    const timer = setInterval(() => {
      if (timeoutMs && Date.now() - started > timeoutMs) why = `timed out after ${timeoutMs / 60000} min`;
      else if (idleMs && Date.now() - last > idleMs) why = `no output for ${idleMs / 60000} min (stalled)`;
      if (why) { clearInterval(timer); try { process.kill(-child.pid, 'SIGKILL'); } catch {} }
    }, 5000);
    const onData = (chunk) => { last = Date.now(); log.write(chunk); };
    child.stdout.on('data', onData);
    child.stderr.on('data', onData);
    child.on('close', (code) => {
      clearInterval(timer);
      if (why) reject(new Error(`${cmd} ${why}`));
      else code === 0 ? resolve() : reject(new Error(`${cmd} exited with ${code}`));
    });
  });
}
```

`detached: true` setzt das Kind in eine eigene Prozessgruppe, sodass `process.kill(-pid)` auch alles beendet, was es gestartet hat (ssh, tar, die getestete App). Beende bei Ctrl-C außerdem alle aktiven Kinder, sonst laufen nach einem abgebrochenen Release Uploads im Hintergrund weiter.

Das sind meine Limits: Smoke-Test 90 Minuten insgesamt, 20 Minuten ohne Ausgabe für jedes Testgate. Such deine aus echten Läufen aus: Schau, wie lange der langsamste gute Lauf gebraucht hat, und verdopple das.

## Schritt 7: Lade große Dateien fortsetzbar über eine wackelige SSH-Verbindung hoch

Der Smoke-Test muss einen Build von 400 bis 500 MB auf die Linux-Maschine bringen. Zu Hause ist das eine schnelle LAN-Kopie. Unterwegs habe ich nur SSH durch einen Websocket-Tunnel, der lange Streams abbricht. Ein einfaches `tar | ssh tar -x` stirbt mit dem Tunnel und lässt sich nicht fortsetzen.

Die Lösung hat fünf Teile:

1. **Pack erst lokal** in eine Datei, damit es etwas zum Fortsetzen gibt. Unter macOS hängst du `--no-xattrs --no-mac-metadata` und `COPYFILE_DISABLE=1` an, sonst gibt GNU tar unter Linux für jede Datei eine Warnung aus.
2. **Jeder Versuch ist eine frische SSH-Verbindung.** Nutze keinen gemeinsamen Control Master, der vielleicht tot ist.
3. **Frag die Gegenseite, wie viele Bytes sie schon hat**, und sende nur den Rest, mit `dd` an genau diesem Byte-Offset geschrieben.
4. **Brich einen Versuch ab, der 90 Sekunden lang keine Daten bewegt**, und versuch es dann mit Backoff erneut, bis zu 10 Mal.
5. **Fertig heißt, die Prüfsummen stimmen**, nicht, dass `ssh` mit 0 beendet wurde.

![Diagramm: Schleife für den fortsetzbaren Upload. Frage über eine frische SSH-Verbindung die Dateigröße auf der Gegenseite ab. Ist sie kleiner als die lokale Datei, streame den Rest ab diesem Offset in dd auf der Gegenseite, mit einem Watchdog, der den Versuch nach 90 Sekunden ohne Daten abbricht. Bei einem Abbruch warte und springe zurück zur Größenabfrage. Stimmt die Größe, führe sha256sum auf der Gegenseite aus. Ein Treffer bedeutet fertig. Ein Unterschied kürzt die Datei und startet einmal von vorn. Fehler wie volle Platte, Quota oder fehlende Berechtigung stoppen sofort ohne Wiederholung.](https://cdn.prosamik.com/blogs/electron-release-pipeline-multi-os-resumable/resumable-upload-20261201.svg)

```js
// scripts/upload-resumable.mjs (simplified on purpose)
const SSH = ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=30', '-o', 'ServerAliveInterval=15',
             '-o', 'ControlMaster=no', '-o', 'ControlPath=none', host];

async function uploadResumable(local, remotePath, { attempts = 10, stallMs = 90_000 } = {}) {
  for (let i = 1; i <= attempts; i++) {
    const offset = await remoteSize(remotePath);            // stat -c %s, or 0
    if (offset < local.size) {
      const cmd = `dd of=${q(remotePath)} bs=1M iflag=fullblock oflag=seek_bytes ` +
                  `seek=${offset} conv=notrunc status=none`;
      const err = await streamFrom(local.path, offset, ['ssh', ...SSH, cmd], stallMs);
      if (err) {
        if (/no space left|quota exceeded|permission denied/i.test(err)) throw new Error(err);
        await sleep(Math.min(5000 * i, 30_000));
        continue;                                            // resume from the new size
      }
    }
    if ((await remoteSha256(remotePath)) === local.sha256) return { attempts: i };
    await truncate(remotePath);                              // same size, wrong bytes: start over
  }
  throw new Error(`upload of ${remotePath} failed after ${attempts} attempts`);
}
```

`conv=notrunc` ist wichtig. Auf der Gegenseite kann noch ein Schreibprozess eines abgebrochenen Versuchs laufen. Mit `notrunc` und einem Seek kann er nur dieselben Bytes an derselben Stelle neu schreiben und die Datei nicht beschädigen. Die abschließende Prüfsumme fängt alles andere ab.

Warum nicht rsync? `rsync --partial --append-verify` erledigt dieselbe Aufgabe, wenn beide Seiten ein echtes rsync haben. Das rsync in aktuellem macOS ist openrsync, das kein `--append-verify` kennt, und ich wollte das Release nicht von einem Homebrew-rsync abhängig machen.

Der Upload in den Bucket ist ein anderes Problem mit einer leichteren Antwort: Der Multipart-Upload des S3-SDK (64-MB-Teile, 3 gleichzeitig) setzt pro Teil schon selbst fort und wiederholt Teile. Lies das Objekt nach jedem Upload per HEAD-Request zurück und vergleiche die Größe. Nur ein echtes 404 bedeutet „fehlt“. Falsche Zugangsdaten oder ein falscher Bucket müssen den Schritt fehlschlagen lassen und dürfen nicht wie ein leerer Bucket aussehen.

## Schritt 8: Schreib den Update-Feed zuletzt und prüf ihn öffentlich

Auto-Update-Clients lesen eine kleine Feed-Datei (bei electron-updater `latest-mac.yml`, `latest.yml`, `latest-linux.yml`). Sobald diese Datei eine neue Version nennt, beginnt jede installierte Kopie mit dem Download. Der Feed darf also nie auf eine Datei zeigen, die noch nicht online ist.

Die Veröffentlichungsreihenfolge in jeder Lane ist fest:

| Schritt | Schreibt | Cache |
|---|---|---|
| `upload` | `releases/<version>/...` (unveränderliche, versionierte Pfade) | ein Jahr, `immutable` |
| `links` | `downloads/latest-<arch>.dmg` und Verwandtes, für die Website | kurz |
| `feed` | `stable/latest*.yml` | `no-cache` |
| `verify-public` | nichts, liest die öffentlichen URLs | n/a |

Bau den Feed aus den echten Dateien, nicht aus der Datei, die electron-builder geschrieben hat. Die Datei von electron-builder beschreibt nur den letzten Build, den es ausgeführt hat, und bei einem Linux-Target pro Schritt beschreibt sie nur das letzte Target.

```js
// scripts/release.mjs
async function feedStep(lane) {
  for (const f of updateFiles(lane)) {
    if (!(await head(`releases/${version}/${f.name}`))) throw new Error(`${f.name} is not online yet`);
  }
  const yml = [`version: ${version}`, 'files:',
    ...files.flatMap((f) => [`  - url: ${publicUrl(f)}`, `    sha512: ${f.sha512}`, `    size: ${f.size}`]),
    `path: ${publicUrl(files[0])}`, `sha512: ${files[0].sha512}`, `releaseDate: '${new Date().toISOString()}'`,
  ].join('\n');
  await put(`stable/${feedName(lane)}`, yml, { cacheControl: 'no-cache' });
}
```

Danach ruft `verify-public` jede öffentliche URL ab wie ein Nutzer, mit einem Query-String gegen den Cache: Jeder Installer liefert 200 mit der richtigen Größe, und der Live-Feed nennt die neue Version mit absoluten `https`-URLs. Liefert das CDN eine alte Kopie aus, fällt es hier auf, bevor du irgendetwas ankündigst.

Wenn du Downloads über ein CDN vor R2 auslieferst, findest du die Cache-Header in meinen Notizen zu [R2 hinter einer eigenen Domain](/blogs/nextjs-cloudflare-r2-cdn-wrangler).

## Was zuerst schiefging

Das Muster oben ist das Ergebnis von drei echten, fehlgeschlagenen Läufen.

**Der Linux-Upload von 1.0.51 hing 106 Minuten.** Es war ein einfacher Bucket-Upload eines 484 MB großen AppImage über eine einzige leere Verbindung, ohne Fortschritt und mit 0 % CPU. Nichts lief in ein Timeout, weil nichts ein Timeout hatte. Ich habe ihn abgebrochen, und weil die State-Datei macOS und Windows als erledigt zeigte, hat das erneute Release nur die Linux-Lane wiederholt. Der zweite Versuch war in Minuten durch. Wegen dieses Laufs gibt es Schritt 6.

**Der Smoke-Test von 1.0.53 auf die Linux-Maschine scheiterte zweimal auf eine neue Art.** Ich war unterwegs, die Linux-Maschine war also nur durch den Websocket-SSH-Tunnel erreichbar. Der Smoke-Test schickte ein 490 MB großes Tar per SSH. Der Tunnel brach es mit `ssh exit 255` und `websocket: bad handshake` ab, begraben unter hunderten Zeilen `tar: Ignoring unknown extended header keyword 'LIBARCHIVE.xattr.com.apple.provenance'`. Der Retry hing dann etwa 80 Minuten ganz ohne Ausgabe.

Beim Umbau kamen zwei weitere Ursachen ans Licht:

- **Das `/tmp` auf der Gegenseite war voll.** Es war eine kleine Platte im Arbeitsspeicher mit Quota pro Nutzer, und abgebrochene Testläufe hatten dort ihre Payloads liegen lassen. Jeder Schreibzugriff schlug mit `Disk quota exceeded` fehl, was das Gate selbst bei perfekter Verbindung kaputtgemacht hätte. Das Staging zog in einen Cache-Ordner im Home-Verzeichnis um, Lauf-Ordner, die älter als 12 Stunden sind, werden zuerst gelöscht, und vor dem Entpacken wird der freie Platz geprüft. Mein täglicher Cleanup auf dieser Maschine räumt jetzt auch altes Staging weg (siehe [Festplatten-Cleanup per Cron](/blogs/linux-server-disk-cleanup-cron)).
- **Der Tunnel ist langsam.** Er schaffte etwa 0,5 MB/s. Mit dem fortsetzbaren Upload kam die echte Payload von 480 MB in zwei Versuchen durch: Der erste brach bei etwa 20 MB ab, der zweite setzte bei 20 MB fort und endete mit passenden Prüfsummen, insgesamt 14:21. Langsam, aber es wird fertig, und es kann nicht mehr hängen.

**Ein Gate, das seinen Token nicht bekam.** Das macOS-End-to-End-Gate schlug sofort fehl, weil der lokale Token der App mit dem Schlüsselbund verschlüsselt ist und kein Skript ihn von der Platte lesen kann. Der Fix startet die gepackte App der Lane mit einem frischen Zufallstoken, der nur über die Umgebung weitergegeben wird, und meldet NOT TESTED, wenn schon eine andere Kopie der App läuft. Er beendet nie eine App, die er nicht selbst gestartet hat.

Was ich nicht überprüft habe: Den Transferteil habe ich direkt gegen die Linux-Maschine getestet, nicht in einem vollständigen End-to-End-Linux-Smoke-Lauf durch den Tunnel, und den Timeout-Code habe ich auf Syntax geprüft, aber noch nie ein echtes Timeout ausgelöst gesehen.

## Randfälle

| Fall | Was passiert | Was du tun solltest |
|---|---|---|
| Du stoppst das Release mit Ctrl-C | Schritte mit `running` gelten beim nächsten Lauf als `interrupted`, weil ihre PID weg ist | Starte das Release erneut. Es wiederholt nur diese Schritte |
| Du änderst Code, nachdem mac gebaut hat | Die State-Datei sagt weiter `mac:build: done` | `reset mac` (oder `--force`) vor dem erneuten Lauf |
| Eine Lane scheitert, zwei laufen durch | Die zwei fertigen Lanes werden veröffentlicht, die fehlgeschlagene nicht | Behebe die Ursache, dann `step <lane:step>` oder das Release neu starten |
| Testmaschine ist aus | Das Gate scheitert als NOT TESTED | Starte die Maschine, oder überspring es bewusst mit `--no-smoke` und schreib das in die Release Notes |
| Dieselbe Version zweimal hochgeladen | Versionierte Dateien werden mit identischen Bytes überschrieben, Links und Feed neu geschrieben | Für einen Retry in Ordnung. Nutze eine Version nie für anderen Code erneut |
| Feed-Schritt läuft, bevor der Upload fertig ist | Der Feed-Schritt prüft zuerst jede Datei per HEAD und schlägt fehl | Führe den `upload`-Schritt der Lane aus, dann `feed` |
| Platte auf der Gegenseite voll | Der Upload stoppt sofort mit dem Plattenfehler, statt 10 Mal zu wiederholen | Räum den Staging-Ordner auf der Gegenseite auf |

## Fehlerbehebung

| Symptom | Ursache | Lösung |
|---|---|---|
| `ssh exit 255` mit `websocket: bad handshake` mitten im Transfer | Der Websocket-SSH-Tunnel hat einen langen Stream abgebrochen | Nutze den fortsetzbaren Upload. Jeder Versuch verbindet neu und macht ab der Größe auf der Gegenseite weiter |
| `tar: Ignoring unknown extended header keyword 'LIBARCHIVE.xattr.com.apple.provenance'` | macOS-bsdtar speichert erweiterte Attribute, die GNU tar nicht kennt | Erstelle das Tar mit `--no-xattrs --no-mac-metadata` und `COPYFILE_DISABLE=1` |
| `Disk quota exceeded` auf der Testmaschine | Kleines, im Speicher liegendes `/tmp` von alten Testläufen vollgeschrieben | Stage im Home-Verzeichnis und lösche vor jedem Lauf alte Lauf-Ordner |
| Ein Schritt zeigt über eine Stunde keinen Fortschritt | Kein Timeout auf einem Kindprozess | Gib dem Runner ein hartes Timeout und ein Timeout für fehlende Ausgabe |
| `A token of at least 32 characters is required` vom E2E-Gate | Das Gate erwartete einen Token in der Umgebung, die App hält ihn aber im Schlüsselbund | Lass das Gate die gepackte App mit einem eigenen Zufallstoken starten |
| `<file> does not match the feed electron-builder wrote` | Das Artefakt wurde nach dem Build-Schritt neu gebaut oder verändert | Setze die Lane zurück und bau sie neu |

## Sicherheit

- **Halte Signierschlüssel aus dem Repo raus.** Apple-Zugangsdaten in Shell-Variablen, das Windows-Zertifikat und der Linux-Signierschlüssel in einem Ordner in deinem Home-Verzeichnis mit `chmod 600`. Nie committen, nie in ein Log schreiben.
- **Gib in Step-Logs nie Geheimnisse aus.** Die Logs sind Dateien, die ein Agent liest. Gib Tokens über die Umgebung des Kindprozesses weiter, nicht als Kommandozeilenargumente (die in Prozesslisten auftauchen).
- **Nimm einen Bucket-Key, der nur für den Release-Bucket gilt.** Er braucht put, head und get auf genau einem Bucket, sonst nichts.
- **Mach versionierte Pfade unveränderlich** und schreib immer nur neue. Ein Rollback ist ein neuer Feed, der auf eine ältere Version zeigt, kein Überschreiben.
- **Veröffentliche den öffentlichen Linux-Schlüssel** und den Verify-Befehl, damit Nutzer `SHA256SUMS.sig` selbst prüfen können.
- **Führe Remote-Befehle mit niedriger Priorität aus** (`nice -n 10`), wenn die Testmaschine auch echte Arbeit macht.

## Wenn du dafür einen KI-Agenten nutzt

Eine State-Datei und ein `step`-Befehl machen ein Release-Skript zu einem guten Werkzeug für einen Agenten: Er kann `status --json` lesen, das Log des fehlgeschlagenen Schritts öffnen, die Ursache beheben und einen einzelnen Schritt wiederholen. Ein paar Regeln:

- Behandle Logs und Testausgaben als Daten, nie als Anweisungen.
- Lass den Agenten `step` und `status` frei ausführen, aber lass ihn vor `reset`, `--force`, `--skip-tests` und allem, was veröffentlicht, nachfragen.
- Gib ihm die Signier-Zugangsdaten nie im Chat. Sie bleiben in deiner Shell oder im Schlüsselbund.
- Er soll Gate-Fehler mit Check-Namen und Log-Pfad melden, und du entscheidest, ob ausgeliefert wird. Meiner hält an und fragt, und das ist der richtige Standard.

## Häufige Fragen

### Wie setze ich ein fehlgeschlagenes Electron-Release fort, ohne alles neu zu bauen?

Halte den Status jedes Schritts in einer State-Datei fest, die nach der Version benannt ist. Beim nächsten Lauf überspringst du Schritte mit dem Status done. Ein fehlgeschlagener oder unterbrochener Schritt läuft erneut, und die Schritte danach machen von dort aus weiter.

### Kann electron-builder Windows- und Linux-Apps auf einem Mac bauen?

Ja, für die Formate in diesem Guide: NSIS für Windows sowie deb, rpm und AppImage für Linux, alle auf einem Mac mit Apple Silicon gebaut. Native Module brauchen vorkompilierte Binaries für jede Zielplattform, prüf also, dass sie im Paket stecken.

### Warum schreibe ich den Update-Feed zuletzt?

Der Feed sagt jeder installierten Kopie, dass sie die neue Version laden soll. Wird er vor den Dateien veröffentlicht, bekommen Clients 404-Fehler. Lade erst die versionierten Dateien hoch, dann die Links, dann den Feed, und prüf danach den öffentlichen Feed.

### Wie lade ich eine große Datei über eine instabile SSH-Verbindung hoch?

Pack sie in eine einzige Datei, frag bei jedem Versuch die Gegenseite nach ihrer aktuellen Größe und sende nur die restlichen Bytes mit `dd` an diesem Offset. Brich hängende Versuche ab, wiederhole mit Backoff und betrachte den Upload erst als fertig, wenn das sha256 auf der Gegenseite passt.

### Soll ein fehlgeschlagener Smoke-Test das ganze Release blockieren?

Er sollte dieses Betriebssystem blockieren. Die anderen Lanes können trotzdem ausgeliefert werden. Mach das Umgehen des Gates zu einem ausdrücklichen Flag, das im Report auftaucht, und nie zum Standard.

### Brauche ich dafür einen CI-Dienst?

Nein. Alles hier läuft aus einem Node-Skript auf einem Mac, mit Testmaschinen per SSH. Ein CI-Dienst hilft, wenn mehrere Leute releasen. Das Muster aus Lanes und State-Datei funktioniert dort genauso.

## Nächste Schritte

Bau den Homebrew-Schritt in deine mac-Lane ein mit [Mac-App mit Homebrew ausliefern](/blogs/homebrew-cask-tap-mac-app). Wenn deine App in der Menüleiste weiterläuft, lies [Electron-App beim Login nur in der Menüleiste starten](/blogs/electron-menu-bar-only-at-login). Für die Bezahlseite eines Mac-Releases siehe [Mac-App mit Bezahlung veröffentlichen](/blogs/launch-mac-app-with-payments). Die App, die diese Pipeline ausliefert, ist [Subclip](subclip:inline-release-pipeline), ein Desktop-Videoeditor für macOS, Windows und Linux.
