---
title: So startet deine Electron-App beim Login nur in der Menüleiste (wie Tailscale)
seoTitle: Electron-App beim Login nur in der Menüleiste starten
description: Starte deine Electron-App beim Login nur mit Menüleisten-Icon, ohne Dock-Symbol, öffne das Fenster per Spotlight und gib im Leerlauf Speicher frei.
category: Entwickler-Tools
publishedAt: 2026-12-01T06:31:25+05:30
updatedAt: 2026-12-01T06:31:25+05:30
order: 137
readTime: 13 min
primaryKeyword: electron menüleisten app beim login
keywords: [electron beim login starten versteckt, electron dock icon ausblenden, lsuielement electron, electron wasopenedatlogin, setloginitemsettings openashidden, electron tray app macos, electron app.dock.hide, electron activate event dock, electron xdg autostart linux, electron speicherverbrauch im leerlauf]
related: [launch-mac-app-with-payments, tailscale-guide, macos-terminal-commands-for-developers]
subclipBlurb: Subclip, mein Desktop-Videoeditor, startet beim Login nur als Menüleisten-Icon und hält seinen lokalen MCP-Server für KI-Agenten bereit, ohne ein Fenster zu öffnen.
rankizzBlurb: Rankizz zeigt dir, ob deine Entwickler-Guides bei Google ranken und von KI-Suchen zitiert werden, mit Web-App, REST-API und MCP-Server.
---

Eine App, die beim Login startet, sollte nicht im Weg sein. Tailscale macht das auf macOS richtig gut: Nach dem Login siehst du ein Icon in der Menüleiste, kein Dock-Symbol und kein Fenster. Öffnest du die App über Programme oder Spotlight, kommt ein Fenster nach vorn. In diesem Guide baust du dasselbe Verhalten in eine Electron-App für macOS ein, dazu das passende Tray-Verhalten unter Windows und Linux, und du erfährst, wie du den Speicherverbrauch im Leerlauf niedrig hältst.

Der Guide stammt aus einem echten Projekt: Mein Desktop-Videoeditor Subclip betreibt einen lokalen MCP-Server für KI-Agenten, da ist es praktisch, wenn er ab dem Login ohne Fenster läuft. Die Snippets sind bewusst kurz und vereinfacht. Weiter unten steht genau, was ich getestet habe und was nicht.

![Diagramm: zwei Startwege der App. Beim Login startet das Login-Item die App mit dem Argument --menu-bar. Die App ist als LSUIElement markiert, macOS zeigt also kein Dock-Symbol, die App erstellt nur ihr Menüleisten-Icon und startet ihre Hintergrunddienste, es öffnet sich kein Fenster. Über Programme oder Spotlight startet die App genauso, sieht aber kein Login-Flag, zeigt zuerst das Dock-Symbol, holt sich den Fokus und öffnet dann das Editor-Fenster im Vordergrund. In beiden Fällen sorgt ein Dock-Sync dafür, dass das Dock-Symbol nur sichtbar ist, solange ein Fenster sichtbar ist.](https://cdn.prosamik.com/blogs/electron-menu-bar-only-at-login/menu-bar-launch-20261201.svg)

## Die kurze Antwort

1. Registriere das Login-Item mit einem Argument: `app.setLoginItemSettings({ openAtLogin: true, args: ['--menu-bar'] })`. Unter Linux schreibst du eine XDG-Autostart-`.desktop`-Datei mit demselben Argument.
2. Behandle `--menu-bar` beim Start (unter macOS auch `wasOpenedAtLogin`) als "nur Menüleiste": Tray-Icon erstellen, Fenster überspringen.
3. Setze `LSUIElement: true` in der Info.plist der Mac-App, damit kein Start standardmäßig ein Dock-Symbol zeigt. Das Dock-Symbol blendest du im Code nur ein, solange ein Fenster sichtbar ist.
4. Öffnet der Nutzer die App über Programme oder Spotlight, zeig zuerst das Dock-Symbol, dann das Fenster, dann hol dir den Fokus. Sonst öffnet sich das Fenster hinter anderen Apps.
5. Ignoriere das `activate`-Event, das dein eigenes Ein- und Ausblenden des Docks auslöst, und gib Speicher frei, wenn die App eine Weile im Leerlauf war.

```js
// main/login.js
app.setLoginItemSettings({ openAtLogin: true, openAsHidden: true, args: ['--menu-bar'] });
const menuBarOnly = process.argv.includes('--menu-bar') ||
  (process.platform === 'darwin' && app.getLoginItemSettings().wasOpenedAtLogin);
```

## Worauf ich das getestet habe

| Punkt | Wert |
|---|---|
| Rechner | Mac mit Apple Silicon, aktuelles macOS |
| App | Electron-App mit Tray-Icon (Menüleiste) und einem lokalen Server, der ohne Fenster laufen soll |
| Packager | electron-builder, Info.plist-Keys über `extendInfo` gesetzt |
| Andere Systeme | Dieselben Codepfade laufen unter Windows (Login-Item) und Linux (XDG-Autostart) |
| Speicher-Tool | `app.getAppMetrics()` und der physische Footprint von macOS |

## Schritt 1: Login-Item mit Flag registrieren

Übergib ein Argument, das "beim Login gestartet" bedeutet. Nur so erkennst du auf allen drei Systemen zuverlässig, ob die App vom Login oder ganz normal gestartet wurde.

```js
// main/login-item.js (simplified on purpose)
import { app } from 'electron';
import { writeFile, rm, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { homedir } from 'node:os';

export const MENU_BAR_ARG = '--menu-bar';

const autostartPath = () =>
  join(process.env.XDG_CONFIG_HOME || join(homedir(), '.config'), 'autostart', 'my-app.desktop');

export async function setStartAtLogin(enabled) {
  if (process.platform === 'linux') {
    if (!enabled) return rm(autostartPath(), { force: true });
    const exe = process.env.APPIMAGE || process.execPath; // the AppImage file, not its temp mount
    await mkdir(join(autostartPath(), '..'), { recursive: true });
    return writeFile(autostartPath(), [
      '[Desktop Entry]', 'Type=Application', 'Name=My App',
      `Exec="${exe}" ${MENU_BAR_ARG}`, 'Terminal=false', 'X-GNOME-Autostart-enabled=true', '',
    ].join('\n'));
  }
  app.setLoginItemSettings({ openAtLogin: enabled, openAsHidden: true, args: [MENU_BAR_ARG] });
}

export function getStartAtLogin() {
  if (process.platform === 'win32') {
    // Windows only matches a login item registered with the same args.
    return app.getLoginItemSettings({ args: [MENU_BAR_ARG] }).openAtLogin;
  }
  return app.getLoginItemSettings().openAtLogin;
}
```

Drei Details, die Zeit kosten, wenn du sie übersiehst:

- **Windows vergleicht Argumente.** `getLoginItemSettings()` ohne dieselben `args` meldet `false`, obwohl dein Login-Item existiert. Dein Schalter in den Einstellungen sieht dann aus, als wäre er aus.
- **AppImage-Pfade wandern.** `process.execPath` zeigt in einen temporären Mount, der sich bei jedem Start ändert. Nimm für den Autostart-Eintrag die Umgebungsvariable `APPIMAGE`.
- **Setz die `Exec`-Zeile in Anführungszeichen.** Pfade mit Leerzeichen brechen den Desktop-Eintrag. Escape `"`, `` ` ``, `$` und `\` innerhalb der Anführungszeichen.

Biete den Schalter in deinen Einstellungen per IPC an und prüf, dass die Anfrage vom Main Frame deines eigenen Fensters kommt, bevor du ein Login-Item änderst.

## Schritt 2: Login-Start erkennen

Unter macOS kommt das Argument meist an, aber nicht immer. Bau einen Fallback ein: Sind `wasOpenedAtLogin` und `openAtLogin` beide true, war es dein Login-Item.

```js
// main/launch-mode.js
export function isMenuBarLaunch() {
  if (process.argv.includes(MENU_BAR_ARG)) return true;
  if (process.platform !== 'darwin') return false;
  const s = app.getLoginItemSettings();
  return s.wasOpenedAtLogin === true && s.openAtLogin === true; // macOS sometimes drops the args
}
```

Einen weiteren Fall behandle ich ebenfalls als Menüleisten-Start: Die App startet sich selbst neu, um ein Update aus dem Tray-Menü zu installieren. Das Update schreibt vor dem Neustart eine einmalige Marker-Datei, der nächste Start liest und löscht sie, und der Nutzer bekommt kein Fenster, das er nicht wollte.

Nutz die Funktion dann einmal beim Start:

```js
// main/index.js
app.whenReady().then(() => {
  createTray();                         // the menu bar icon, always
  startBackgroundServices();            // in my app: the local MCP server
  mainWindow = isMenuBarLaunch() ? null : createWindow();
});
```

`second-instance` braucht dieselbe Regel. Startet etwas die App noch einmal mit `--menu-bar` (ein zweites Login-Item oder ein Skript, das sie für Hintergrundarbeit startet), hol kein Fenster nach vorn:

```js
// main/index.js
app.on('second-instance', (_e, argv) => {
  if (argv.includes(MENU_BAR_ARG)) return;
  showMainWindow();
});
```

## Schritt 3: Dock-Symbol ohne Aufblitzen verstecken

Mein erster Fix rief `app.dock.hide()` auf, sobald die App beim Login startete. Das funktionierte, und macOS führte die Dev-App als Menüleisten-App. Aber macOS gibt jeder normalen App beim Start ein Dock-Symbol, es konnte also kurz auftauchen, bevor der Code es versteckte.

Die saubere Lösung nutzen Menüleisten-Apps wie Tailscale: Markier die App in der Info.plist mit `LSUIElement` als Agent-App. macOS zeigt dann beim Start nie ein Dock-Symbol. Dein Code blendet es ein, wenn ein Fenster aufgeht, und wieder aus, wenn das letzte zugeht.

```yaml
# electron-builder.yml
mac:
  extendInfo:
    LSUIElement: true   # menu bar only at launch; the Dock icon is shown in code with windows
```

```js
// main/dock.js
let lastDockChangeAt = 0;
export const isOwnDockActivation = () => Date.now() - lastDockChangeAt < 1500;

const userWindows = () => BrowserWindow.getAllWindows()
  .filter((w) => !w.isDestroyed() && w.isVisible() && !isTransient(w));

export function syncDock() {
  if (process.platform !== 'darwin' || !app.dock) return;
  const want = userWindows().length > 0;
  if (want && !app.dock.isVisible()) { lastDockChangeAt = Date.now(); app.dock.show(); }
  if (!want && app.dock.isVisible()) { lastDockChangeAt = Date.now(); app.dock.hide(); }
}

// Keep it in step with every window.
app.on('browser-window-created', (_e, w) => {
  for (const ev of ['show', 'hide', 'closed']) w.on(ev, () => setImmediate(syncDock));
});
```

Ruf `syncDock()` außerdem einmal direkt nach dem Erstellen des Trays auf. Ein Login-Start öffnet kein Fenster, also feuert nie ein `show`- oder `hide`-Event, und ohne diesen ersten Aufruf wird das Dock nie aktualisiert. Genau das war die Ursache des Bugs, mit dem ich angefangen habe: Die App versteckte das Dock-Symbol nur, wenn ein Fenster auf- oder zuging.

Lass `app.dock.hide()` auch im Login-Pfad drin. Dev-Builds laufen im Bundle von Electron selbst, das kein `LSUIElement` hat. Der Code hält also Dev-Starts aus dem Dock heraus.

`LSUIElement` ändert noch etwas: Eine reine Menüleisten-App hat kein App-Menü (Ablage, Bearbeiten und so weiter), bis sie aktiviert wird. Dass das Dock-Symbol mit dem Fenster zurückkommt, gibt dem Nutzer dieses Menü wieder.

## Schritt 4: Fenster per Programme oder Spotlight nach vorn holen

Mit `LSUIElement` wird eine App, die nur in der Menüleiste startet, beim ersten Fenster nicht nach vorn geholt. Aus Spotlight gestartet würde sich der Editor hinter deinem Browser öffnen. Die Lösung ist eine feste Reihenfolge: erst das Dock-Symbol zeigen, darauf warten, dann das Fenster zeigen und den Fokus holen.

```js
// main/dock.js
export function runWithDock(action) {
  if (process.platform === 'darwin' && app.dock && !app.dock.isVisible()) {
    lastDockChangeAt = Date.now();
    app.dock.show().then(action, action);  // dock.show() returns a promise on macOS
  } else {
    action();
  }
}

export function showMainWindow() {
  runWithDock(() => {
    const w = ensureMainWindow();          // recreate it if it was closed or crashed
    if (w.isMinimized()) w.restore();
    w.show();
    w.focus();
    if (process.platform === 'darwin') app.focus({ steal: true });
  });
}
```

Bei einem normalen Start führst du denselben Fokus-Schritt aus, sobald das erste Fenster bereit ist:

```js
// main/index.js
if (process.platform === 'darwin' && mainWindow) {
  mainWindow.once('ready-to-show', () => runWithDock(() => app.focus({ steal: true })));
}
```

Jeder Menüleisten-Eintrag, der ein Fenster öffnet, läuft ebenfalls über `runWithDock`. Eine Ausnahme: Aktionen ohne Fenster, etwa eine Bildschirmaufnahme, überspringen das, weil jedes Ein- oder Ausblenden des Docks den ganzen Bildschirm neu zeichnet und wie ein Flackern aussieht.

![Diagramm: was beim activate-Event passiert. Der Nutzer klickt die App in Programme, Spotlight oder im Dock an. macOS sendet activate. Hat sich das Dock-Symbol vor weniger als 1,5 Sekunden geändert, war es das eigene Ein- oder Ausblenden der App, also ignorieren. Ist schon ein Fenster der App sichtbar, nichts tun. Sonst das Dock-Symbol zeigen, das Hauptfenster öffnen oder wiederherstellen und den Fokus holen.](https://cdn.prosamik.com/blogs/electron-menu-bar-only-at-login/activate-flow-20261201.svg)

## Schritt 5: Bei activate wiederherstellen, aber nicht bei eigenen Dock-Änderungen

Läuft die App schon in der Menüleiste und der Nutzer öffnet sie noch einmal über Programme oder Spotlight, sendet macOS `activate`. Das ist dein Signal, das Fenster zu zeigen.

Es gibt einen Haken: Auch das Ein- oder Ausblenden des Dock-Symbols lässt macOS `activate` senden. Ohne Schutz blendet das Schließen des letzten Fensters das Dock-Symbol aus, das sendet `activate`, und der Handler öffnet das Fenster wieder.

```js
// main/index.js
app.on('activate', (_e, hasVisibleWindows) => {
  if (isOwnDockActivation() || hasVisibleWindows) return; // our own Dock change, or already open
  showMainWindow();
});
```

Das 1,5-Sekunden-Fenster ist eine Heuristik. Es ist lang genug für die Dock-Animation und kurz genug, dass ein echter Klick kurz danach trotzdem funktioniert.

Zwei verwandte Regeln:

- **Beende die App unter macOS nicht, wenn das letzte Fenster schließt.** Brich in `window-all-closed` früh ab. Die App bleibt mit laufenden Diensten in der Menüleiste.
- **Manche Fenster sollten nicht zählen.** Kurzlebige Fenster wie Screenshot-Overlays oder ein Aufnahme-Countdown würden das Dock-Symbol ständig ein- und ausblenden. Markier sie als transient und lass sie aus `userWindows()` heraus. Solange eine Screenshot-Session offen ist, pausiere ich den Dock-Sync komplett und hole ihn nach, wenn sie endet.

## Schritt 6: Dasselbe unter Windows und Linux

Es gibt kein Dock zu verstecken, aber die Idee bleibt: ein Tray-Icon, beim Login kein Fenster, und die App läuft weiter, wenn das letzte Fenster schließt.

| System | Start beim Login | Icon für "läuft weiter" | Letztes Fenster schließen |
|---|---|---|---|
| macOS | Login-Item mit `--menu-bar` | Menüleisten-Icon | App bleibt in der Menüleiste |
| Windows | Login-Item mit `--menu-bar` (beim Zurücklesen dieselben Args) | Tray-Icon | Bleibt im Tray; sag es dem Nutzer einmal per Benachrichtigung |
| Linux | `~/.config/autostart/<app>.desktop` mit `--menu-bar` | Tray-Icon, nur wenn der Desktop es zeichnen kann | Bleibt im Tray, wenn es einen Tray-Host gibt, sonst beendet sie sich |

Die Linux-Zeile ist wichtig. Ein normales GNOME ohne die AppIndicator-Erweiterung zeichnet gar keine Tray-Icons. Eine versteckte App läuft dort, und du kommst nicht mehr an sie heran. Prüf zuerst, ob ein StatusNotifier-Host auf D-Bus existiert (`org.kde.StatusNotifierWatcher`), und beende die App beim Schließen des letzten Fensters, wenn keiner da ist.

Unter Windows sieht ein verschwindendes Fenster nach einem Absturz aus. Zeig einmalig eine Benachrichtigung, dass die App weiter im Tray läuft, und öffne das Fenster, wenn der Nutzer darauf klickt.

## Schritt 7: Speicher im Leerlauf freigeben

Eine App, die ab dem Login den ganzen Tag läuft, wird an ihrem Leerlauf-Speicher gemessen. Als ich meine im Menüleisten-Zustand ohne offenes Fenster gemessen habe, lag der gesamte physische Footprint bei rund 1,3 GB. Das meiste war Altlast von früheren Aufgaben: ein Pool lokaler MCP-Server-Instanzen, der nie freigegeben wurde, ein vorab vorbereitetes verstecktes Fenster, das nie gezeigt wurde, und der GPU-Prozess.

Die Lösung ist ein kleiner Idle-Manager mit zwei Listen:

- **Busy-Probes** sagen, ob gerade irgendwas arbeitet (ein Export, ein Download, eine Aufnahme). Solange eine Probe "busy" meldet, wird nichts freigegeben.
- **Disposer** geben jeweils eine Sache frei und müssen sich gefahrlos zweimal aufrufen lassen.

```js
// main/idle-memory.js (simplified on purpose)
const probes = new Map(), disposers = [];
let lastActivity = Date.now();

export const registerBusyProbe = (name, fn) => probes.set(name, fn);
export const registerDisposer = (name, run, minIdleMs = 0) => disposers.push({ name, run, minIdleMs });
export const touch = () => { lastActivity = Date.now(); };

async function trim() {
  for (const [name, busy] of probes) if (busy()) return { blockedBy: name };
  const idleFor = Date.now() - lastActivity;
  for (const d of disposers) {
    if (idleFor < d.minIdleMs) continue;
    try { await d.run(); } catch (e) { console.warn(`dispose ${d.name} failed`, e); }
  }
}

setInterval(() => { if (Date.now() - lastActivity > 45_000) void trim(); }, 60_000);

registerBusyProbe('export', () => exports.activeCount() > 0);
registerDisposer('render-window', () => renderWorker.closeIfIdle());
registerDisposer('prewarmed-window', () => closePrewarmedWindow());
registerDisposer('idle-servers', () => serverPool.dropIdle());
registerDisposer('http-cache', () => session.defaultSession.clearCache(), 10 * 60_000);
```

Meine Standardwerte: nach 45 Sekunden ohne Aktivität aufräumen, alle 60 Sekunden eine Sicherheitsprüfung, und alle 10 Minuten noch einmal, solange die App im Leerlauf bleibt. Teure Caches bekommen ein längeres `minIdleMs`. Der letzte Disposer bittet V8 um eine Garbage Collection. Halt den Manager frei von Electron-Imports, dann kannst du ihn mit Fake-Timern unit-testen.

Gemessen auf meinem Mac nach den Fixes, nur Menüleiste, nichts offen:

| Prozess | Vorher | Nachher |
|---|---|---|
| Hauptprozess | 552 MB | 238 MB |
| GPU-Prozess | 187 MB | 52 MB |
| Netzwerkdienst | nicht gemessen | 12 MB |
| Verstecktes vorbereitetes Fenster | 223 MB, wenn vorhanden | im Leerlauf geschlossen |
| **Gesamt (physischer Footprint)** | **rund 1,3 GB** | **rund 300 MB** |

Die Summe im Stil des Aktivitätsanzeige-Totals, die geteilten Electron-Code mehrfach zählt, sank von etwa 1,2 bis 1,4 GB auf etwa 577 MB. Der größte Teil kam von einem einzigen Bug: Der Server-Pool hielt nach einem Lasttest neun vollständige Server-Instanzen im Speicher. Jetzt hält er höchstens vier im Leerlauf und wirft jede nach 60 Sekunden weg.

Eine Aufräumaktion ging zu weit. Das Freigeben von Renderern hat WebGL-Kontexte abgeschossen, die noch in Gebrauch waren, und die Logs liefen voll mit `THREE.WebGLRenderer: Context Lost.` Seitdem gilt: Ein Disposer fasst nichts an, was sichtbar oder aktiv ist, und 3D-Ansichten erholen sich von einem verlorenen Kontext.

## Was ich getestet habe und was nicht

- **Getestet:** Ich habe die Dev-App so gestartet, wie es das Login-Item tut. macOS führte sie als UIElement-App (nur Menüleiste, kein Dock-Symbol). Die Typprüfung war sauber und die komplette Unit-Test-Suite lief durch.
- **Getestet:** die Speicherwerte oben, gemessen an der laufenden App im Menüleisten-Zustand.
- **Damals nicht live getestet:** das Öffnen und Schließen des Editor-Fensters, um zu sehen, wie das Dock-Symbol zurückkommt und wieder verschwindet. Dieser Teil nutzt den bestehenden Code zur Fensterverfolgung.
- **Von mir nicht getestet:** dass der Aufräum-Lauf das vorbereitete Fenster schließt. Auf meinem Mac startete das Vorbereiten nie, weil es nur bei 1,5 GB freiem Speicher läuft und macOS weniger meldete.
- **Später geändert:** Den Key `LSUIElement` und die Reihenfolge "erst Dock, dann Fenster" habe ich nachträglich ergänzt, um das kurze Dock-Aufblitzen beim Login zu beseitigen. Ich habe diesen Code gelesen, aber für diesen Beitrag nicht separat getestet.

## Randfälle

| Fall | Was passiert | Was du tun solltest |
|---|---|---|
| macOS wirft die Argumente des Login-Items weg | `--menu-bar` fehlt | Fallback auf `wasOpenedAtLogin && openAtLogin` |
| Nutzer öffnet die App aus Spotlight, während sie in der Menüleiste läuft | `activate` feuert | Dock-Symbol zeigen, dann das Fenster, dann Fokus |
| Ein Fenster erscheint bei verstecktem Dock-Symbol | Es öffnet sich hinter anderen Apps, ohne App-Menü | Immer über `runWithDock` gehen |
| Dein eigenes `dock.hide()` löst `activate` aus | Das Fenster würde sich wieder öffnen | `activate` etwa 1,5 Sekunden nach deiner eigenen Dock-Änderung ignorieren |
| Screenshot-Overlay-Fenster | Das Dock-Symbol würde flackern | Als transient markieren und den Dock-Sync während der Session pausieren |
| Normales GNOME, kein Tray-Host | Eine versteckte App ist unerreichbar | Beim Schließen des letzten Fensters beenden, wenn kein StatusNotifier-Host existiert |
| App startet neu, um ein Update zu installieren | Würde ein Fenster öffnen, das niemand wollte | Einmalige Marker-Datei schreiben und diesen Start als reinen Menüleisten-Start behandeln |

## Fehlersuche

| Symptom | Ursache | Lösung |
|---|---|---|
| Dock-Symbol erscheint nach dem Login und bleibt | Die App hat das Dock nur bei Fenster-Events synchronisiert, und ein Login-Start hat keine | Dock-Sync einmal nach dem Erstellen des Trays aufrufen |
| Dock-Symbol blitzt beim Login kurz auf | Normale Apps bekommen beim Start immer ein Dock-Symbol | `LSUIElement: true` in der Info.plist setzen |
| Fenster öffnet sich hinter anderen Apps | Eine `LSUIElement`-App wird nicht aktiviert, wenn ihr Fenster erscheint | Erst das Dock-Symbol zeigen, dann das Fenster, dann `app.focus({ steal: true })` |
| Einstellungs-Schalter steht unter Windows auf "aus", obwohl die App beim Login startet | `getLoginItemSettings` wurde ohne dieselben `args` aufgerufen | Beim Lesen `{ args: ['--menu-bar'] }` übergeben |
| `THREE.WebGLRenderer: Context Lost.` nach dem Leerlauf | Das Aufräumen hat einen aktiven Renderer freigegeben | Alles Sichtbare oder Aktive überspringen; sich von verlorenen Kontexten erholen |
| Linux-App aus einem AppImage startet nie beim Login | Der Autostart-Eintrag zeigt auf den temporären Mount | Die Umgebungsvariable `APPIMAGE` für `Exec` nutzen |

## Sicherheit

- **Prüf den IPC-Sender**, bevor du das Login-Item änderst. Nur der Main Frame deines eigenen Fensters sollte Start beim Login ein- oder ausschalten können.
- **Sag in den Einstellungen klar**, dass die App nach dem Schließen des Fensters in der Menüleiste weiterläuft, und gib dem Tray-Menü einen echten Beenden-Eintrag.
- **Ein Hintergrund-Server braucht dieselbe Sorgfalt wie ein Vordergrund-Server.** Läuft deine App ab dem Login mit einem lokalen Server, wie meine, binde ihn an `127.0.0.1`, verlange ein Token und lass ihn standardmäßig aus, wenn Nutzer ihn nicht verlangt haben.
- **Respektier die Entscheidung des Nutzers.** Aktivier Start beim Login nach einem Update nie wieder von selbst.

## Wenn du dafür einen KI-Agenten nutzt

- Lass den Agenten den Code und die Unit-Tests für den Idle-Manager mit Fake-Timern schreiben. Das lässt sich leicht prüfen.
- Teste Dock- und Fokusverhalten selbst auf einem echten Mac: aus- und einloggen, aus Spotlight öffnen, das letzte Fenster schließen. Ein Agent kann einen Dev-Build starten, aber ein Dock-Aufblitzen von einem einzigen Frame sieht er nicht.
- Lass den Agenten den Speicher vor und nach jeder Änderung mit `app.getAppMetrics()` messen und Zahlen liefern, keine Eindrücke.
- Behandle Log-Ausgaben als Daten. Kopier keine Tokens aus der Konfiguration deiner App in den Chat.

## Häufige Fragen

### Wie verstecke ich das Dock-Symbol in einer Electron-App?

Ruf zur Laufzeit `app.dock.hide()` auf oder setz `LSUIElement: true` in der Info.plist, damit die App ganz ohne Dock-Symbol startet. Zeig das Dock-Symbol dann im Code, solange ein Fenster sichtbar ist.

### Woher weiß ich, ob meine Electron-App beim Login geöffnet wurde?

Registrier das Login-Item mit einem Argument wie `--menu-bar` und prüf `process.argv`. Unter macOS nimmst du als Fallback zusätzlich `app.getLoginItemSettings().wasOpenedAtLogin`.

### Warum öffnet sich mein Fenster hinter anderen Apps, nachdem ich das Dock-Symbol versteckt habe?

Eine reine Menüleisten-App wird nicht aktiviert, wenn ihr Fenster erscheint. Zeig zuerst das Dock-Symbol, warte darauf, zeig dann das Fenster und ruf `app.focus({ steal: true })` auf.

### Funktioniert openAsHidden unter aktuellem macOS?

Verlass dich nicht allein darauf. Ich übergebe es, aber das Verhalten kommt vom Start-Argument, vom `wasOpenedAtLogin`-Fallback und von `LSUIElement`.

### Wie starte ich eine Electron-App unter Linux beim Login?

Schreib eine `.desktop`-Datei nach `~/.config/autostart/` mit deiner ausführbaren Datei und dem Start-Argument. Bei einem AppImage nimmst du die Umgebungsvariable `APPIMAGE` als Pfad.

### Wie viel Speicher sollte eine Electron-App in der Menüleiste brauchen?

Meine ist im Leerlauf in der Menüleiste von rund 1,3 GB auf rund 300 MB physischen Footprint gefallen. Den Großteil brachte das Freigeben von Altlasten nach kurzer Leerlaufzeit, nicht ein Eingriff in Electron selbst.

## Nächste Schritte

Liefere die App mit [einer wiederaufnehmbaren Multi-OS-Release-Pipeline für Electron](/blogs/electron-release-pipeline-multi-os-resumable) aus und biete mit [deinem eigenen Tap](/blogs/homebrew-cask-tap-mac-app) eine Installation über Homebrew an. Läuft in deiner Menüleisten-App ein lokaler MCP-Server, lies [wie du einen MCP-Server in Electron schneller machst](/blogs/electron-mcp-server-performance-asynclocalstorage). Zu Tailscale selbst, dessen Menüleisten-Verhalten dieser Guide nachbaut, gibt es den [Tailscale-Guide](/blogs/tailscale-guide). Die App in diesem Beitrag ist [Subclip](subclip:inline-menu-bar), ein Desktop-Videoeditor, der seinen MCP-Server ab dem Login bereithält.
