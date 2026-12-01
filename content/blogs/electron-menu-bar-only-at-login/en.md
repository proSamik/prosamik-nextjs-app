---
title: How to Make an Electron App Start in the Menu Bar Only at Login (Like Tailscale)
seoTitle: How to Start an Electron App in the Menu Bar at Login
description: Start your Electron app at login with only a menu bar icon and no Dock icon, open the window when users launch it from Spotlight, and trim memory while idle.
category: Developer tools
publishedAt: 2026-12-01T06:31:25+05:30
updatedAt: 2026-12-01T06:31:25+05:30
order: 137
readTime: 13 min
primaryKeyword: electron menu bar app at login
keywords: [electron start at login hidden, electron hide dock icon, lsuielement electron, electron wasopenedatlogin, setloginitemsettings openashidden, electron tray app macos, electron app.dock.hide, electron activate event dock, electron xdg autostart linux, electron idle memory]
related: [launch-mac-app-with-payments, tailscale-guide, macos-terminal-commands-for-developers]
subclipBlurb: Subclip's desktop video editor starts at login as a menu bar icon only, keeping its local MCP server ready for AI agents without opening a window.
rankizzBlurb: Rankizz tracks whether your developer guides rank in Google and get cited by AI search, with a web app, REST API and MCP server.
---

An app that starts at login should stay out of the way. Tailscale does this well on macOS: after login you see one icon in the menu bar, no Dock icon and no window. When you open it from Applications or Spotlight, a window appears in front. This guide shows how to get the same behavior in an Electron app on macOS, with the matching tray behavior on Windows and Linux, and how to keep memory low while it sits idle.

It is written from a real build: my desktop video editor, Subclip, runs a local MCP server for AI agents, so it is useful to have it running from login without a window. The snippets are short and simplified on purpose. I say below exactly what I tested and what I did not.

![Diagram: two ways the app starts. At login, the login item launches the app with a --menu-bar argument. The app is marked LSUIElement, so macOS shows no Dock icon, the app creates only its menu bar icon and starts its background services, and no window opens. From Applications or Spotlight, the app starts the same way but sees no login flag, so it shows the Dock icon first, takes focus, then opens the editor window in front. In both cases a Dock sync keeps the Dock icon visible only while a window is visible.](https://cdn.prosamik.com/blogs/electron-menu-bar-only-at-login/menu-bar-launch-20261201.svg)

## Quick answer

1. Register the login item with an argument: `app.setLoginItemSettings({ openAtLogin: true, args: ['--menu-bar'] })`. On Linux, write an XDG autostart `.desktop` file with the same argument.
2. On launch, treat `--menu-bar` (or, on macOS, `wasOpenedAtLogin`) as "menu bar only": create the tray icon and skip the window.
3. Set `LSUIElement: true` in the Mac app's Info.plist, so no launch ever shows a Dock icon by default. Show the Dock icon in code only while a window is visible.
4. When the user opens the app from Applications or Spotlight, show the Dock icon first, then the window, then take focus. Otherwise the window opens behind other apps.
5. Ignore the `activate` event your own Dock show and hide causes, and trim memory after the app has been idle for a while.

```js
// main/login.js
app.setLoginItemSettings({ openAtLogin: true, openAsHidden: true, args: ['--menu-bar'] });
const menuBarOnly = process.argv.includes('--menu-bar') ||
  (process.platform === 'darwin' && app.getLoginItemSettings().wasOpenedAtLogin);
```

## What I ran this on

| Item | Value |
|---|---|
| Machine | Apple silicon Mac, current macOS |
| App | Electron app with a tray (menu bar) icon and a local server that should run without a window |
| Packager | electron-builder, Info.plist keys set through `extendInfo` |
| Other OSes | The same code paths ship for Windows (login item) and Linux (XDG autostart) |
| Memory tool | `app.getAppMetrics()` and macOS physical footprint |

## Step 1: Register the login item with a flag

Pass an argument that means "started at login". It is the only reliable way to tell a login launch from a normal one on all three OSes.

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

Three details that cost time if you miss them:

- **Windows matches by arguments.** `getLoginItemSettings()` without the same `args` reports `false` even when your login item exists, so your Settings toggle looks off.
- **AppImage paths move.** `process.execPath` points inside a temporary mount that changes on every run. Use the `APPIMAGE` environment variable for the autostart entry.
- **Quote the `Exec` line.** Paths with spaces break the desktop entry. Escape `"`, `` ` ``, `$` and `\` inside the quotes.

Expose the toggle in your Settings screen through IPC, and check that the request comes from your own window's main frame before you change a login item.

## Step 2: Detect a login launch

On macOS the argument usually arrives, but not always. Keep a fallback: if `wasOpenedAtLogin` and `openAtLogin` are both true, it was your login item.

```js
// main/launch-mode.js
export function isMenuBarLaunch() {
  if (process.argv.includes(MENU_BAR_ARG)) return true;
  if (process.platform !== 'darwin') return false;
  const s = app.getLoginItemSettings();
  return s.wasOpenedAtLogin === true && s.openAtLogin === true; // macOS sometimes drops the args
}
```

I also treat one more case as a menu bar launch: the app restarting itself to install an update from the tray menu. The update writes a one-shot marker file before it restarts, the next launch reads and deletes it, and the user does not get a window they did not ask for.

Then use it once, at startup:

```js
// main/index.js
app.whenReady().then(() => {
  createTray();                         // the menu bar icon, always
  startBackgroundServices();            // in my app: the local MCP server
  mainWindow = isMenuBarLaunch() ? null : createWindow();
});
```

`second-instance` needs the same rule. If something launches the app again with `--menu-bar` (a second login item, or a script starting it for background work), do not raise a window:

```js
// main/index.js
app.on('second-instance', (_e, argv) => {
  if (argv.includes(MENU_BAR_ARG)) return;
  showMainWindow();
});
```

## Step 3: Hide the Dock icon without a flash

My first fix called `app.dock.hide()` as soon as the app started at login. It worked, and the dev app was listed by macOS as a menu bar app. But macOS gives every regular app a Dock icon at launch, so the icon could still appear for a moment before the code hid it.

The clean fix is the one menu bar apps like Tailscale use: mark the app as an agent app with `LSUIElement` in Info.plist. macOS then shows no Dock icon at launch, ever. Your code shows the Dock icon when a window opens and hides it when the last one closes.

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

Also call `syncDock()` once right after the tray is created. A login launch opens no window, so no `show` or `hide` event ever fires, and without that first call the Dock never gets updated. That was the exact cause of the bug I started with: the app only hid the Dock icon when a window opened or closed.

Keep `app.dock.hide()` in the login path too. Dev builds run inside Electron's own bundle, which has no `LSUIElement`, so the code is what keeps dev launches out of the Dock.

`LSUIElement` changes one more thing: a menu bar only app has no app menu (File, Edit and so on) until it is activated. The Dock icon coming back with the window is what gives the user that menu again.

## Step 4: Open the window in front from Applications or Spotlight

With `LSUIElement`, an app that starts menu bar only is not brought to the front when its first window shows. Launched from Spotlight, the editor would open behind your browser. The fix is an order: show the Dock icon first, wait for it, then show the window and take focus.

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

On a normal launch, run the same focus step once the first window is ready:

```js
// main/index.js
if (process.platform === 'darwin' && mainWindow) {
  mainWindow.once('ready-to-show', () => runWithDock(() => app.focus({ steal: true })));
}
```

Every menu bar item that opens a window goes through `runWithDock` too. One exception: actions that need no window, like a screenshot capture, skip it, because each Dock show or hide redraws the whole screen and looks like a flash.

![Diagram: what happens on the activate event. The user clicks the app in Applications, Spotlight or the Dock. macOS sends activate. If the Dock icon changed less than 1.5 seconds ago, it was the app's own Dock show or hide, so ignore it. If a window of the app is already visible, do nothing. Otherwise show the Dock icon, open or restore the main window, and take focus.](https://cdn.prosamik.com/blogs/electron-menu-bar-only-at-login/activate-flow-20261201.svg)

## Step 5: Restore on activate, but not on your own Dock changes

When the app is already running in the menu bar and the user opens it again from Applications or Spotlight, macOS sends `activate`. That is your cue to show the window.

There is a catch: showing or hiding the Dock icon also makes macOS send `activate`. Without a guard, closing the last window hides the Dock icon, that sends `activate`, and the handler opens the window again.

```js
// main/index.js
app.on('activate', (_e, hasVisibleWindows) => {
  if (isOwnDockActivation() || hasVisibleWindows) return; // our own Dock change, or already open
  showMainWindow();
});
```

The 1.5 second window is a heuristic. It is long enough to cover the Dock animation and short enough that a real click a moment later still works.

Two related rules:

- **Do not quit when the last window closes on macOS.** Return early in `window-all-closed`. The app stays in the menu bar with its services running.
- **Some windows should not count.** Short-lived windows such as screenshot overlays or a recording countdown would bring the Dock icon in and out. Mark them transient and leave them out of `userWindows()`. While a screenshot session is open, I pause the Dock sync entirely and catch up once it ends.

## Step 6: Do the same on Windows and Linux

There is no Dock to hide, but the same idea applies: a tray icon, no window at login, and the app keeps running when the last window closes.

| OS | Start at login | "Keep running" icon | Closing the last window |
|---|---|---|---|
| macOS | Login item with `--menu-bar` | Menu bar icon | App stays in the menu bar |
| Windows | Login item with `--menu-bar` (same args when reading it back) | Tray icon | Stays in the tray; tell the user once with a notification |
| Linux | `~/.config/autostart/<app>.desktop` with `--menu-bar` | Tray icon, only if the desktop can draw it | Stays in the tray if a tray host exists, otherwise quits |

The Linux row matters. Stock GNOME without the AppIndicator extension draws no tray icons at all. A hidden app on that desktop is running with no way to reach it. Check for a StatusNotifier host on D-Bus first (`org.kde.StatusNotifierWatcher`), and if there is none, quit when the last window closes.

On Windows, a window that vanishes looks like a crash. Show a one-time notification that says the app is still running in the tray, and make clicking it open the window.

## Step 7: Trim memory while the app sits idle

An app that runs from login all day gets judged by its idle memory. When I measured mine in the menu bar state with no window open, the total physical footprint was about 1.3 GB. Most of it was work left over from earlier: a pool of local MCP server instances that was never freed, a hidden window prepared in advance and never shown, and the GPU process.

The fix is a small idle manager with two lists:

- **Busy probes** say whether anything is working (an export, a download, a recording). While any probe says busy, nothing is freed.
- **Disposers** free one thing each and must be safe to call twice.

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

My defaults: trim after 45 seconds without activity, a safety check every 60 seconds, and again every 10 minutes while the app stays idle. Expensive caches use a longer `minIdleMs`. The last disposer asks V8 for a garbage collection. Keep the manager free of Electron imports so you can unit test it with fake timers.

Measured on my Mac after the fixes, menu bar only, nothing open:

| Process | Before | After |
|---|---|---|
| Main process | 552 MB | 238 MB |
| GPU process | 187 MB | 52 MB |
| Network service | not measured | 12 MB |
| Hidden prewarmed window | 223 MB when present | closed when idle |
| **Total (physical footprint)** | **about 1.3 GB** | **about 300 MB** |

The Activity Monitor style total, which counts shared Electron code more than once, went from about 1.2 to 1.4 GB down to about 577 MB. Most of the drop came from one bug: the server pool kept nine full server instances in memory after a load test. It now keeps at most four idle ones and drops each after 60 seconds.

One trim went too far. Releasing renderers knocked out WebGL contexts that were still in use, and the logs filled with `THREE.WebGLRenderer: Context Lost.` The rule since then: a disposer never touches anything that is visible or active, and 3D views recover from a lost context.

## What I tested and what I did not

- **Tested:** I launched the dev app the way the login item does. macOS listed it as a UIElement app (menu bar only, no Dock icon). Type checks were clean and the full unit test suite passed.
- **Tested:** the memory numbers above, measured on the running app in the menu bar state.
- **Not tested live at the time:** opening and closing the editor window to watch the Dock icon come back and go away again. That part reuses the existing window-tracking code.
- **Not tested by me:** the prewarmed window being closed by the trim. On my Mac the prewarm never started, because it only runs with 1.5 GB of free memory and macOS reported less.
- **Changed later:** the `LSUIElement` key and the "Dock first, then window" ordering were added afterwards to remove the brief Dock flash at login. I have read that code but did not run a separate test of it for this post.

## Edge cases

| Case | What happens | What to do |
|---|---|---|
| macOS drops the login item's arguments | `--menu-bar` is missing | Fall back to `wasOpenedAtLogin && openAtLogin` |
| User opens the app from Spotlight while it runs in the menu bar | `activate` fires | Show the Dock icon, then the window, then focus |
| A window shows while the Dock icon is hidden | It opens behind other apps, with no app menu | Always go through `runWithDock` |
| Your own `dock.hide()` triggers `activate` | The window would reopen | Ignore `activate` within about 1.5 seconds of your own Dock change |
| Screenshot overlay windows | The Dock icon would flicker in and out | Mark them transient and pause Dock sync during the session |
| Stock GNOME, no tray host | A hidden app is unreachable | Quit on last window close when no StatusNotifier host exists |
| App restarts to install an update | Would open a window nobody asked for | Write a one-shot marker and treat that launch as menu bar only |

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| Dock icon shows after login and stays | The app only synced the Dock on window events, and a login launch has none | Call the Dock sync once after creating the tray |
| Dock icon flashes briefly at login | Regular apps always get a Dock icon at launch | Set `LSUIElement: true` in Info.plist |
| Window opens behind other apps | An `LSUIElement` app is not activated when its window shows | Show the Dock icon first, then the window, then `app.focus({ steal: true })` |
| Settings toggle says "off" on Windows though the app starts at login | `getLoginItemSettings` was called without the same `args` | Pass `{ args: ['--menu-bar'] }` when reading it |
| `THREE.WebGLRenderer: Context Lost.` after idle | The memory trim released an active renderer | Skip anything visible or active; recover from lost contexts |
| Linux app never starts at login from an AppImage | The autostart entry points at the temporary mount | Use the `APPIMAGE` environment variable for `Exec` |

## Security

- **Check the IPC sender** before changing the login item. Only your own window's main frame should be able to turn start-at-login on or off.
- **Be clear in Settings** that the app keeps running in the menu bar after the window closes, and give a real Quit item in the tray menu.
- **A background server needs the same care as a foreground one.** If your app runs a local server from login, as mine does, bind it to `127.0.0.1`, require a token, and keep it off by default if users did not ask for it.
- **Respect the user's choice.** Never re-enable start at login after an update.

## If you use an AI agent for this

- Let the agent write the code and the unit tests for the idle manager with fake timers. Those are easy to verify.
- Test Dock and focus behavior yourself on a real Mac: log out and in, open from Spotlight, close the last window. An agent can launch a dev build, but it cannot see a one-frame Dock flash.
- Have the agent measure memory with `app.getAppMetrics()` before and after each change, and report numbers, not impressions.
- Treat log output as data. Do not paste tokens from your app's config into the chat.

## FAQ

### How do I hide the Dock icon in an Electron app?

Call `app.dock.hide()` at runtime, or set `LSUIElement: true` in Info.plist so the app starts with no Dock icon at all. Then show the Dock icon in code while a window is visible.

### How do I know if my Electron app was opened at login?

Register the login item with an argument such as `--menu-bar` and check `process.argv`. On macOS, also check `app.getLoginItemSettings().wasOpenedAtLogin` as a fallback.

### Why does my window open behind other apps after hiding the Dock icon?

A menu bar only app is not activated when its window appears. Show the Dock icon first, wait for it, then show the window and call `app.focus({ steal: true })`.

### Does openAsHidden work on current macOS?

Do not rely on it alone. I pass it, but the behavior comes from the launch argument, the `wasOpenedAtLogin` fallback and `LSUIElement`.

### How do I start an Electron app at login on Linux?

Write a `.desktop` file to `~/.config/autostart/` with your executable and the launch argument. For an AppImage, use the `APPIMAGE` environment variable as the path.

### How much memory should a menu bar Electron app use?

Mine went from about 1.3 GB to about 300 MB physical footprint idle in the menu bar. Most of the savings came from freeing leftover work after a short idle period, not from changing Electron itself.

## Next steps

Ship the app with [a resumable multi-OS Electron release pipeline](/blogs/electron-release-pipeline-multi-os-resumable) and offer a Homebrew install with [your own tap](/blogs/homebrew-cask-tap-mac-app). If your menu bar app runs a local MCP server, read [making an MCP server in Electron faster](/blogs/electron-mcp-server-performance-asynclocalstorage). For Tailscale itself, the app whose menu bar behavior this copies, see the [Tailscale guide](/blogs/tailscale-guide). The app in this post is [Subclip](subclip:inline-menu-bar), a desktop video editor that keeps its MCP server ready from login.
