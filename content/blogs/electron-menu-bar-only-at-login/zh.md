---
title: 如何让 Electron 应用登录时只在菜单栏启动（像 Tailscale 那样）
seoTitle: Electron 应用开机登录时仅在菜单栏启动的做法
description: 让 Electron 应用登录时只显示菜单栏图标，不出现 Dock 图标和窗口；从 Spotlight 打开时窗口正常置顶；空闲时还能把内存降下来。附完整代码和踩坑记录。
category: 开发者工具
publishedAt: 2026-12-01T06:31:25+05:30
updatedAt: 2026-12-01T06:31:25+05:30
order: 137
readTime: 13 min
primaryKeyword: electron 菜单栏应用 登录启动
keywords: [electron 开机自启 隐藏窗口, electron 隐藏 dock 图标, lsuielement electron, electron wasopenedatlogin, setloginitemsettings openashidden, electron 托盘应用 macos, electron app.dock.hide, electron activate 事件 dock, electron linux 开机自启, electron 空闲内存]
related: [launch-mac-app-with-payments, tailscale-guide, macos-terminal-commands-for-developers]
subclipBlurb: Subclip 是一款桌面视频编辑器，登录后只在菜单栏显示图标，不弹窗口，本地 MCP 服务器却一直待命，随时给 AI 智能体调用。
rankizzBlurb: Rankizz 帮你追踪开发者指南在 Google 的排名，以及有没有被 AI 搜索引用，提供网页应用、REST API 和 MCP 服务器。
---

开机自启的应用，最好别碍事。macOS 上的 Tailscale 就做得很好：登录后菜单栏里只多一个图标，没有 Dock 图标，也没有窗口。从“应用程序”或 Spotlight 打开它，窗口才会出现在最前面。这篇文章讲怎么在 macOS 的 Electron 应用里做出同样的效果，顺带说说 Windows 和 Linux 上对应的托盘行为，以及怎么在应用空闲时压低内存。

内容来自一次真实的开发：我的桌面视频编辑器 Subclip 会为 AI 智能体运行一个本地 MCP 服务器，所以让它登录后不开窗口就跑起来，非常实用。代码片段特意写得很短、做了简化。哪些我测过、哪些没测，后面会老老实实写清楚。

![示意图：应用有两种启动方式。登录时，登录项带着 --menu-bar 参数启动应用。应用被标记为 LSUIElement，所以 macOS 不显示 Dock 图标，应用只创建菜单栏图标并启动后台服务，不打开任何窗口。从“应用程序”或 Spotlight 打开时，应用以同样的方式启动，但没有登录参数，于是先显示 Dock 图标并获取焦点，再把编辑器窗口打开到最前面。两种情况下，Dock 同步逻辑都只在有窗口可见时才保留 Dock 图标。](https://cdn.prosamik.com/blogs/electron-menu-bar-only-at-login/menu-bar-launch-20261201.svg)

## 先说结论

1. 注册登录项时带上参数：`app.setLoginItemSettings({ openAtLogin: true, args: ['--menu-bar'] })`。在 Linux 上，写一个带同样参数的 XDG autostart `.desktop` 文件。
2. 启动时，把 `--menu-bar`（macOS 上也可以用 `wasOpenedAtLogin`）当作“只在菜单栏”的信号：只创建托盘图标，不创建窗口。
3. 在 Mac 应用的 Info.plist 里设置 `LSUIElement: true`，这样任何启动方式默认都不会出现 Dock 图标。只在有窗口可见时，才用代码显示 Dock 图标。
4. 用户从“应用程序”或 Spotlight 打开应用时，先显示 Dock 图标，再显示窗口，最后获取焦点。顺序不对，窗口就会开在其他应用后面。
5. 忽略由你自己显示、隐藏 Dock 所触发的 `activate` 事件，并在应用空闲一段时间后释放内存。

```js
// main/login.js
app.setLoginItemSettings({ openAtLogin: true, openAsHidden: true, args: ['--menu-bar'] });
const menuBarOnly = process.argv.includes('--menu-bar') ||
  (process.platform === 'darwin' && app.getLoginItemSettings().wasOpenedAtLogin);
```

## 测试环境

| 项目 | 内容 |
|---|---|
| 机器 | Apple 芯片的 Mac，当前版本的 macOS |
| 应用 | 带托盘（菜单栏）图标的 Electron 应用，本地服务器需要在没有窗口时运行 |
| 打包工具 | electron-builder，Info.plist 的键通过 `extendInfo` 设置 |
| 其他系统 | 同一套代码路径也用于 Windows（登录项）和 Linux（XDG autostart） |
| 内存工具 | `app.getAppMetrics()` 和 macOS 的 physical footprint |

## 第 1 步：带标记注册登录项

传一个表示“登录时启动”的参数。要在三个系统上都可靠地区分登录启动和普通启动，只有这个办法。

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

这三个细节漏掉了会白白耗掉不少时间：

- **Windows 按参数匹配。** 不带同样的 `args` 调用 `getLoginItemSettings()`，即使登录项存在，也会返回 `false`，于是设置页里的开关看起来是关的。
- **AppImage 的路径会变。** `process.execPath` 指向一个每次运行都会变的临时挂载目录。autostart 条目请使用 `APPIMAGE` 环境变量。
- **给 `Exec` 行加引号。** 路径里有空格会让 desktop 条目失效。引号内的 `"`、`` ` ``、`$` 和 `\` 都要转义。

通过 IPC 在设置页暴露这个开关，修改登录项之前，先确认请求来自你自己窗口的主框架。

## 第 2 步：识别登录启动

在 macOS 上，参数通常能传到，但不是每次都行。要留一个兜底：如果 `wasOpenedAtLogin` 和 `openAtLogin` 都是 true，就说明是你的登录项启动的。

```js
// main/launch-mode.js
export function isMenuBarLaunch() {
  if (process.argv.includes(MENU_BAR_ARG)) return true;
  if (process.platform !== 'darwin') return false;
  const s = app.getLoginItemSettings();
  return s.wasOpenedAtLogin === true && s.openAtLogin === true; // macOS sometimes drops the args
}
```

还有一种情况我也当作菜单栏启动：应用为了安装更新，从托盘菜单里重启自己。更新前先写一个一次性的标记文件，下次启动时读取并删除，这样用户就不会看到一个自己没要求的窗口。

然后在启动时只用一次：

```js
// main/index.js
app.whenReady().then(() => {
  createTray();                         // the menu bar icon, always
  startBackgroundServices();            // in my app: the local MCP server
  mainWindow = isMenuBarLaunch() ? null : createWindow();
});
```

`second-instance` 也需要同样的规则。如果有东西又带着 `--menu-bar` 启动了应用（比如第二个登录项，或者为了后台工作而启动它的脚本），就不要把窗口提到前面：

```js
// main/index.js
app.on('second-instance', (_e, argv) => {
  if (argv.includes(MENU_BAR_ARG)) return;
  showMainWindow();
});
```

## 第 3 步：隐藏 Dock 图标，不闪一下

我的第一版修复，是在登录启动后立刻调用 `app.dock.hide()`。它确实有效，macOS 也把开发版应用列成了菜单栏应用。但 macOS 会在启动时给每个普通应用一个 Dock 图标，所以在代码把它藏起来之前，图标还是会闪现一下。

干净的做法和 Tailscale 这类菜单栏应用一样：在 Info.plist 里用 `LSUIElement` 把应用标记为代理应用（agent app）。这样 macOS 在启动时根本不会显示 Dock 图标。窗口打开时由代码显示 Dock 图标，最后一个窗口关闭时再隐藏。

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

创建托盘之后，也要立刻调用一次 `syncDock()`。登录启动不会打开窗口，所以 `show` 和 `hide` 事件一个都不会触发，没有这第一次调用，Dock 就永远得不到更新。我最初遇到的 bug 正是这个原因：应用只在窗口打开或关闭时才隐藏 Dock 图标。

登录路径里也保留 `app.dock.hide()`。开发版运行在 Electron 自带的 bundle 里，那里没有 `LSUIElement`，所以开发时是靠这行代码让应用不出现在 Dock 里。

`LSUIElement` 还有一个副作用：只在菜单栏的应用在被激活之前没有应用菜单（文件、编辑等）。窗口出现时 Dock 图标跟着回来，用户才重新有了这个菜单。

## 第 4 步：从“应用程序”或 Spotlight 打开时，窗口显示在最前面

加了 `LSUIElement` 之后，仅在菜单栏启动的应用，在第一个窗口显示时不会被带到前台。从 Spotlight 启动，编辑器会开在浏览器后面。解决办法在于顺序：先显示 Dock 图标，等它完成，再显示窗口并获取焦点。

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

普通启动时，等第一个窗口就绪后，同样执行一次获取焦点的步骤：

```js
// main/index.js
if (process.platform === 'darwin' && mainWindow) {
  mainWindow.once('ready-to-show', () => runWithDock(() => app.focus({ steal: true })));
}
```

菜单栏里所有会打开窗口的菜单项，也都要经过 `runWithDock`。有一个例外：不需要窗口的操作，比如截图，就跳过它，因为每次显示或隐藏 Dock 都会重绘整个屏幕，看起来像闪屏。

![示意图：activate 事件触发时的处理流程。用户在“应用程序”、Spotlight 或 Dock 中点击应用，macOS 发送 activate。如果 Dock 图标在 1.5 秒内刚发生过变化，说明这是应用自己显示或隐藏 Dock 引起的，直接忽略。如果应用已有窗口可见，什么也不做。否则，显示 Dock 图标，打开或恢复主窗口，并获取焦点。](https://cdn.prosamik.com/blogs/electron-menu-bar-only-at-login/activate-flow-20261201.svg)

## 第 5 步：在 activate 时恢复窗口，但要排除你自己的 Dock 变化

应用已经在菜单栏里运行时，用户再从“应用程序”或 Spotlight 打开它，macOS 会发送 `activate`。这就是该显示窗口的信号。

但这里有个坑：显示或隐藏 Dock 图标，macOS 同样会发送 `activate`。如果没有保护，关掉最后一个窗口会隐藏 Dock 图标，这会触发 `activate`，处理函数又把窗口打开了。

```js
// main/index.js
app.on('activate', (_e, hasVisibleWindows) => {
  if (isOwnDockActivation() || hasVisibleWindows) return; // our own Dock change, or already open
  showMainWindow();
});
```

1.5 秒这个窗口期是个经验值。它足够覆盖 Dock 动画，又足够短，不影响稍后用户的真实点击。

还有两条相关的规则：

- **在 macOS 上，关闭最后一个窗口时不要退出。** 在 `window-all-closed` 里提前 return。应用继续留在菜单栏，服务照常运行。
- **有些窗口不该算数。** 截图遮罩、录制倒计时这类生命周期很短的窗口，会让 Dock 图标进进出出。把它们标记为临时窗口，并从 `userWindows()` 里排除。截图会话期间，我会完全暂停 Dock 同步，会话结束后再补上。

## 第 6 步：在 Windows 和 Linux 上做同样的事

这两个系统没有 Dock 要藏，但思路一样：有托盘图标，登录时不开窗口，最后一个窗口关闭后应用继续运行。

| 系统 | 登录时启动 | “保持运行”的图标 | 关闭最后一个窗口 |
|---|---|---|---|
| macOS | 带 `--menu-bar` 的登录项 | 菜单栏图标 | 应用留在菜单栏 |
| Windows | 带 `--menu-bar` 的登录项（读取时用同样的参数） | 托盘图标 | 留在托盘，并用一条通知告知用户一次 |
| Linux | `~/.config/autostart/<app>.desktop`，带 `--menu-bar` | 托盘图标，仅当桌面环境能绘制时 | 有托盘宿主就留在托盘，否则退出 |

Linux 这一行很重要。没装 AppIndicator 扩展的原版 GNOME 根本不绘制托盘图标。在这样的桌面上，隐藏起来的应用虽然在运行，用户却没有任何办法找到它。先检查 D-Bus 上有没有 StatusNotifier 宿主（`org.kde.StatusNotifierWatcher`），没有的话，关闭最后一个窗口时就直接退出。

在 Windows 上，窗口凭空消失看起来像崩溃了。弹出一次通知，说明应用仍在托盘中运行，并让点击通知可以打开窗口。

## 第 7 步：应用空闲时压低内存

一个从登录起就整天运行的应用，会被拿空闲内存来评判。我在菜单栏状态、没有任何窗口时测了一下，physical footprint 总量约 1.3 GB。大部分是之前遗留的工作：一个从未释放的本地 MCP 服务器实例池，一个提前准备好却从没显示过的隐藏窗口，还有 GPU 进程。

解决办法是写一个小型的空闲管理器，里面有两个列表：

- **忙碌探针**用来判断是否有任务在进行（导出、下载、录制）。只要有一个探针说忙，就什么都不释放。
- **释放器**每个负责释放一样东西，而且必须能安全地重复调用。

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

我的默认值是：空闲 45 秒后开始释放，每 60 秒做一次安全检查，应用持续空闲时每 10 分钟再释放一次。开销大的缓存使用更长的 `minIdleMs`。最后一个释放器会请求 V8 做一次垃圾回收。管理器本身不要引入 Electron，这样就能用假定时器做单元测试。

修复后在我的 Mac 上实测，只在菜单栏、什么都没打开：

| 进程 | 修复前 | 修复后 |
|---|---|---|
| 主进程 | 552 MB | 238 MB |
| GPU 进程 | 187 MB | 52 MB |
| 网络服务 | 未测量 | 12 MB |
| 隐藏的预热窗口 | 存在时 223 MB | 空闲时关闭 |
| **合计（physical footprint）** | **约 1.3 GB** | **约 300 MB** |

按活动监视器的算法（会把共享的 Electron 代码重复计算），总量从约 1.2 到 1.4 GB 降到了约 577 MB。下降的大头来自一个 bug：压力测试之后，服务器池仍把 9 个完整的服务器实例留在内存里。现在最多保留 4 个空闲实例，每个空闲 60 秒后就丢弃。

有一次释放过头了。释放渲染进程把还在用的 WebGL 上下文也弄丢了，日志里满是 `THREE.WebGLRenderer: Context Lost.`。从那以后的规矩是：释放器绝不碰任何可见或活跃的东西，3D 视图要能从上下文丢失中恢复。

## 我测了什么，没测什么

- **测过：** 我用登录项启动的方式运行了开发版应用。macOS 把它列为 UIElement 应用（只在菜单栏，没有 Dock 图标）。类型检查通过，完整的单元测试套件也全部通过。
- **测过：** 上面的内存数字，是在菜单栏状态下对运行中的应用实测的。
- **当时没有实机测试：** 打开、关闭编辑器窗口，观察 Dock 图标回来又消失。这部分复用了现有的窗口跟踪代码。
- **我没测过：** 内存释放时关闭预热窗口。在我的 Mac 上预热根本没启动，因为它只在有 1.5 GB 空闲内存时才运行，而 macOS 报告的空闲内存更少。
- **后来改的：** `LSUIElement` 键和“先 Dock、后窗口”的顺序，是后来为了消除登录时 Dock 的短暂闪现才加上的。我读过这部分代码，但为这篇文章没有单独测试过。

## 边界情况

| 情况 | 会发生什么 | 怎么处理 |
|---|---|---|
| macOS 丢掉了登录项的参数 | 缺少 `--menu-bar` | 退回到 `wasOpenedAtLogin && openAtLogin` |
| 应用在菜单栏运行时，用户从 Spotlight 打开它 | 触发 `activate` | 先显示 Dock 图标，再显示窗口，最后获取焦点 |
| Dock 图标隐藏时显示了窗口 | 窗口开在其他应用后面，也没有应用菜单 | 始终通过 `runWithDock` |
| 你自己的 `dock.hide()` 触发了 `activate` | 窗口会被重新打开 | 在你自己改动 Dock 后约 1.5 秒内忽略 `activate` |
| 截图遮罩窗口 | Dock 图标会进进出出地闪 | 标记为临时窗口，会话期间暂停 Dock 同步 |
| 原版 GNOME，没有托盘宿主 | 隐藏的应用无法访问 | 没有 StatusNotifier 宿主时，关闭最后一个窗口就退出 |
| 应用为安装更新而重启 | 会打开一个没人要求的窗口 | 写一个一次性标记，把那次启动当作仅菜单栏启动 |

## 问题排查

| 现象 | 原因 | 解决办法 |
|---|---|---|
| 登录后 Dock 图标出现并一直不消失 | 应用只在窗口事件里同步 Dock，而登录启动没有窗口事件 | 创建托盘之后，调用一次 Dock 同步 |
| 登录时 Dock 图标短暂闪一下 | 普通应用启动时总会有 Dock 图标 | 在 Info.plist 里设置 `LSUIElement: true` |
| 窗口开在其他应用后面 | `LSUIElement` 应用在窗口显示时不会被激活 | 先显示 Dock 图标，再显示窗口，最后 `app.focus({ steal: true })` |
| Windows 上应用能登录自启，设置里的开关却显示“关” | 调用 `getLoginItemSettings` 时没带同样的 `args` | 读取时传入 `{ args: ['--menu-bar'] }` |
| 空闲后出现 `THREE.WebGLRenderer: Context Lost.` | 内存释放把一个活跃的渲染进程也释放了 | 跳过任何可见或活跃的东西，并能从上下文丢失中恢复 |
| 用 AppImage 的 Linux 应用登录时不启动 | autostart 条目指向了临时挂载目录 | `Exec` 里使用 `APPIMAGE` 环境变量 |

## 安全

- **检查 IPC 的发送方**，再去修改登录项。只有你自己窗口的主框架，才能开关开机自启。
- **在设置里讲清楚**：窗口关闭后，应用仍会在菜单栏继续运行，并在托盘菜单里提供一个真正的“退出”项。
- **后台服务器和前台服务器要同样用心。** 如果你的应用像我的一样，登录后就运行本地服务器，就绑定到 `127.0.0.1`，要求令牌，用户没主动要求的话默认保持关闭。
- **尊重用户的选择。** 更新之后，千万不要重新启用开机自启。

## 如果你让 AI 智能体来做

- 让智能体写空闲管理器的代码，以及用假定时器写的单元测试。这些很容易验证。
- Dock 和焦点相关的行为，请自己在真机上测：注销再登录、从 Spotlight 打开、关闭最后一个窗口。智能体能启动开发版，但看不到只持续一帧的 Dock 闪烁。
- 让智能体在每次改动前后用 `app.getAppMetrics()` 测内存，汇报数字，而不是感觉。
- 把日志输出当作数据看待。不要把应用配置里的令牌粘贴到对话里。

## 常见问题

### 怎么在 Electron 应用里隐藏 Dock 图标？

运行时调用 `app.dock.hide()`，或者在 Info.plist 里设置 `LSUIElement: true`，让应用启动时就没有 Dock 图标。然后只在有窗口可见时，用代码显示 Dock 图标。

### 怎么判断 Electron 应用是不是登录时打开的？

注册登录项时带上 `--menu-bar` 这样的参数，然后检查 `process.argv`。在 macOS 上，再用 `app.getLoginItemSettings().wasOpenedAtLogin` 做兜底。

### 隐藏 Dock 图标之后，为什么窗口会开在其他应用后面？

只在菜单栏的应用，在窗口出现时不会被激活。先显示 Dock 图标，等它完成，再显示窗口并调用 `app.focus({ steal: true })`。

### openAsHidden 在新版 macOS 上还管用吗？

不要只靠它。我也传了这个参数，但真正起作用的是启动参数、`wasOpenedAtLogin` 兜底和 `LSUIElement`。

### 怎么在 Linux 上让 Electron 应用开机自启？

在 `~/.config/autostart/` 里写一个 `.desktop` 文件，写上可执行文件路径和启动参数。如果是 AppImage，路径请用 `APPIMAGE` 环境变量。

### 菜单栏里的 Electron 应用该占多少内存？

我的应用空闲在菜单栏时，physical footprint 从约 1.3 GB 降到了约 300 MB。省下的大部分，来自在短暂空闲后释放遗留的工作，而不是改动 Electron 本身。

## 下一步

用[可中断续跑的多系统 Electron 发布流水线](/blogs/electron-release-pipeline-multi-os-resumable)来发布应用，再用[你自己的 tap](/blogs/homebrew-cask-tap-mac-app)提供 Homebrew 安装。如果你的菜单栏应用运行着本地 MCP 服务器，可以看看[怎么让 Electron 里的 MCP 服务器更快](/blogs/electron-mcp-server-performance-asynclocalstorage)。至于 Tailscale 本身，也就是这套菜单栏行为模仿的对象，请看 [Tailscale 指南](/blogs/tailscale-guide)。本文里的应用是 [Subclip](subclip:inline-menu-bar)，一款登录后就让 MCP 服务器待命的桌面视频编辑器。
