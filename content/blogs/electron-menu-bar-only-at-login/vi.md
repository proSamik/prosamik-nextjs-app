---
title: Cách cho app Electron chỉ chạy ở menu bar khi đăng nhập (như Tailscale)
seoTitle: Cho app Electron chỉ chạy ở menu bar khi đăng nhập
description: Cho app Electron khởi động khi đăng nhập chỉ với icon menu bar, không hiện icon Dock, mở cửa sổ khi gọi từ Spotlight và giải phóng bộ nhớ lúc rảnh.
category: Công cụ cho developer
publishedAt: 2026-12-01T06:31:25+05:30
updatedAt: 2026-12-01T06:31:25+05:30
order: 137
readTime: 13 min
primaryKeyword: electron app menu bar khi đăng nhập
keywords: [electron khởi động cùng hệ thống ẩn, electron ẩn icon dock, lsuielement electron, electron wasopenedatlogin, setloginitemsettings openashidden, electron tray app macos, electron app.dock.hide, electron sự kiện activate dock, electron xdg autostart linux, electron bộ nhớ khi rảnh]
related: [launch-mac-app-with-payments, tailscale-guide, macos-terminal-commands-for-developers]
subclipBlurb: Subclip, trình chỉnh sửa video desktop của mình, khởi động khi đăng nhập chỉ với icon menu bar, giữ sẵn MCP server cục bộ cho AI agent mà không mở cửa sổ nào.
rankizzBlurb: Rankizz theo dõi xem các bài hướng dẫn cho developer của bạn có lên top Google và được AI search trích dẫn không, có web app, REST API và MCP server.
---

App khởi động khi đăng nhập thì nên đứng yên, đừng làm phiền. Tailscale làm việc này rất tốt trên macOS: đăng nhập xong bạn chỉ thấy một icon trên menu bar, không có icon Dock, không có cửa sổ. Mở app từ Applications hoặc Spotlight thì cửa sổ hiện lên phía trước. Bài này chỉ cách làm đúng hành vi đó trong app Electron trên macOS, kèm hành vi tray tương ứng trên Windows và Linux, và cách giữ bộ nhớ thấp khi app nằm chờ.

Bài viết đến từ một bản build thật: trình chỉnh sửa video desktop Subclip của mình chạy một MCP server cục bộ cho AI agent, nên việc nó chạy ngay từ lúc đăng nhập mà không có cửa sổ rất tiện. Các đoạn code cố ý ngắn và đơn giản hóa. Phần dưới mình nói rõ mình đã test gì và chưa test gì.

![Sơ đồ: hai cách app khởi động. Khi đăng nhập, login item chạy app với tham số --menu-bar. App được đánh dấu LSUIElement nên macOS không hiện icon Dock, app chỉ tạo icon menu bar và khởi động các dịch vụ nền, không mở cửa sổ nào. Từ Applications hoặc Spotlight, app khởi động giống vậy nhưng không thấy cờ đăng nhập, nên hiện icon Dock trước, lấy focus, rồi mở cửa sổ editor ở phía trước. Ở cả hai trường hợp, một bước đồng bộ Dock chỉ giữ icon Dock hiện khi có cửa sổ đang hiện.](https://cdn.prosamik.com/blogs/electron-menu-bar-only-at-login/menu-bar-launch-20261201.svg)

## Câu trả lời ngắn

1. Đăng ký login item kèm một tham số: `app.setLoginItemSettings({ openAtLogin: true, args: ['--menu-bar'] })`. Trên Linux, ghi một file autostart XDG `.desktop` với cùng tham số.
2. Khi khởi động, coi `--menu-bar` (hoặc trên macOS là `wasOpenedAtLogin`) là "chỉ menu bar": tạo icon tray và bỏ qua cửa sổ.
3. Đặt `LSUIElement: true` trong Info.plist của app Mac, để không lần khởi động nào hiện icon Dock theo mặc định. Chỉ hiện icon Dock trong code khi có cửa sổ đang hiện.
4. Khi người dùng mở app từ Applications hoặc Spotlight, hiện icon Dock trước, rồi cửa sổ, rồi lấy focus. Không thì cửa sổ sẽ mở phía sau các app khác.
5. Bỏ qua sự kiện `activate` do chính việc bạn hiện và ẩn Dock gây ra, và giải phóng bộ nhớ sau khi app rảnh một lúc.

```js
// main/login.js
app.setLoginItemSettings({ openAtLogin: true, openAsHidden: true, args: ['--menu-bar'] });
const menuBarOnly = process.argv.includes('--menu-bar') ||
  (process.platform === 'darwin' && app.getLoginItemSettings().wasOpenedAtLogin);
```

## Mình đã chạy thử trên gì

| Mục | Giá trị |
|---|---|
| Máy | Mac Apple silicon, macOS mới nhất |
| App | App Electron có icon tray (menu bar) và một server cục bộ cần chạy mà không có cửa sổ |
| Công cụ đóng gói | electron-builder, các key Info.plist đặt qua `extendInfo` |
| Hệ điều hành khác | Cùng các đường code đó chạy trên Windows (login item) và Linux (XDG autostart) |
| Công cụ đo bộ nhớ | `app.getAppMetrics()` và physical footprint của macOS |

## Bước 1: Đăng ký login item kèm cờ

Truyền một tham số mang nghĩa "khởi động lúc đăng nhập". Đây là cách duy nhất đáng tin để phân biệt khởi động lúc đăng nhập với khởi động thường trên cả ba hệ điều hành.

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

Ba chi tiết dễ làm mất thời gian nếu bạn bỏ sót:

- **Windows so khớp theo tham số.** `getLoginItemSettings()` không kèm đúng `args` sẽ trả về `false` dù login item của bạn có tồn tại, nên công tắc trong Settings trông như đang tắt.
- **Đường dẫn AppImage thay đổi.** `process.execPath` trỏ vào một điểm mount tạm, đổi sau mỗi lần chạy. Hãy dùng biến môi trường `APPIMAGE` cho mục autostart.
- **Đặt dòng `Exec` trong dấu nháy.** Đường dẫn có khoảng trắng sẽ làm hỏng desktop entry. Escape `"`, `` ` ``, `$` và `\` bên trong dấu nháy.

Đưa công tắc này ra màn hình Settings qua IPC, và kiểm tra yêu cầu đến từ main frame của chính cửa sổ bạn trước khi đổi login item.

## Bước 2: Nhận biết lần khởi động lúc đăng nhập

Trên macOS tham số thường đến nơi, nhưng không phải lúc nào cũng vậy. Hãy giữ một phương án dự phòng: nếu `wasOpenedAtLogin` và `openAtLogin` đều là true thì đó là login item của bạn.

```js
// main/launch-mode.js
export function isMenuBarLaunch() {
  if (process.argv.includes(MENU_BAR_ARG)) return true;
  if (process.platform !== 'darwin') return false;
  const s = app.getLoginItemSettings();
  return s.wasOpenedAtLogin === true && s.openAtLogin === true; // macOS sometimes drops the args
}
```

Mình cũng coi thêm một trường hợp nữa là khởi động kiểu menu bar: app tự khởi động lại để cài bản cập nhật từ menu tray. Bản cập nhật ghi một file đánh dấu dùng một lần trước khi restart, lần khởi động tiếp theo đọc rồi xóa nó, và người dùng không bị mở cửa sổ mà họ không yêu cầu.

Sau đó dùng nó một lần, lúc khởi động:

```js
// main/index.js
app.whenReady().then(() => {
  createTray();                         // the menu bar icon, always
  startBackgroundServices();            // in my app: the local MCP server
  mainWindow = isMenuBarLaunch() ? null : createWindow();
});
```

`second-instance` cần cùng quy tắc đó. Nếu có thứ gì khởi động app lần nữa với `--menu-bar` (một login item thứ hai, hoặc một script chạy app cho việc nền), đừng đưa cửa sổ lên:

```js
// main/index.js
app.on('second-instance', (_e, argv) => {
  if (argv.includes(MENU_BAR_ARG)) return;
  showMainWindow();
});
```

## Bước 3: Ẩn icon Dock mà không bị chớp

Cách sửa đầu tiên của mình là gọi `app.dock.hide()` ngay khi app khởi động lúc đăng nhập. Nó chạy được, và macOS liệt kê app dev là app menu bar. Nhưng macOS cho mọi app thường một icon Dock lúc khởi động, nên icon vẫn có thể hiện thoáng qua trước khi code kịp ẩn.

Cách sửa gọn là cách các app menu bar như Tailscale dùng: đánh dấu app là agent app bằng `LSUIElement` trong Info.plist. Khi đó macOS không bao giờ hiện icon Dock lúc khởi động. Code của bạn hiện icon Dock khi cửa sổ mở và ẩn nó khi cửa sổ cuối cùng đóng.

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

Hãy gọi thêm `syncDock()` một lần ngay sau khi tạo tray. Lần khởi động lúc đăng nhập không mở cửa sổ nào, nên không có sự kiện `show` hay `hide` nào bắn ra, và nếu thiếu lần gọi đầu tiên này thì Dock không bao giờ được cập nhật. Đó chính là nguyên nhân của bug mình gặp lúc đầu: app chỉ ẩn icon Dock khi có cửa sổ mở hoặc đóng.

Vẫn giữ `app.dock.hide()` trong nhánh đăng nhập. Bản build dev chạy bên trong bundle của chính Electron, không có `LSUIElement`, nên code là thứ giữ các lần chạy dev ra khỏi Dock.

`LSUIElement` còn đổi thêm một thứ: app chỉ ở menu bar không có menu ứng dụng (File, Edit,...) cho đến khi được kích hoạt. Icon Dock quay lại cùng cửa sổ chính là thứ trả menu đó cho người dùng.

## Bước 4: Mở cửa sổ ở phía trước từ Applications hoặc Spotlight

Với `LSUIElement`, một app khởi động chỉ ở menu bar sẽ không được đưa lên trước khi cửa sổ đầu tiên hiện ra. Mở từ Spotlight thì editor sẽ nằm sau trình duyệt của bạn. Cách sửa là một thứ tự cố định: hiện icon Dock trước, chờ nó xong, rồi mới hiện cửa sổ và lấy focus.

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

Với lần khởi động thường, chạy cùng bước focus đó khi cửa sổ đầu tiên đã sẵn sàng:

```js
// main/index.js
if (process.platform === 'darwin' && mainWindow) {
  mainWindow.once('ready-to-show', () => runWithDock(() => app.focus({ steal: true })));
}
```

Mọi mục menu bar mở cửa sổ cũng đi qua `runWithDock`. Có một ngoại lệ: những hành động không cần cửa sổ, như chụp màn hình, bỏ qua nó, vì mỗi lần hiện hoặc ẩn Dock đều vẽ lại cả màn hình và trông như bị chớp.

![Sơ đồ: chuyện gì xảy ra với sự kiện activate. Người dùng bấm vào app trong Applications, Spotlight hoặc Dock. macOS gửi activate. Nếu icon Dock vừa đổi cách đây chưa đến 1,5 giây thì đó là việc hiện hoặc ẩn Dock của chính app, hãy bỏ qua. Nếu đã có cửa sổ của app đang hiện thì không làm gì. Còn lại thì hiện icon Dock, mở hoặc khôi phục cửa sổ chính và lấy focus.](https://cdn.prosamik.com/blogs/electron-menu-bar-only-at-login/activate-flow-20261201.svg)

## Bước 5: Khôi phục khi activate, nhưng không phải khi tự đổi Dock

Khi app đang chạy ở menu bar và người dùng mở lại từ Applications hoặc Spotlight, macOS gửi `activate`. Đó là tín hiệu để bạn hiện cửa sổ.

Có một cái bẫy: việc hiện hoặc ẩn icon Dock cũng khiến macOS gửi `activate`. Không có chốt chặn, đóng cửa sổ cuối cùng sẽ ẩn icon Dock, việc đó gửi `activate`, và handler lại mở cửa sổ lên.

```js
// main/index.js
app.on('activate', (_e, hasVisibleWindows) => {
  if (isOwnDockActivation() || hasVisibleWindows) return; // our own Dock change, or already open
  showMainWindow();
});
```

Khoảng 1,5 giây là một mẹo ước lượng. Nó đủ dài để bao hết animation của Dock và đủ ngắn để một cú bấm thật ngay sau đó vẫn hoạt động.

Hai quy tắc liên quan:

- **Đừng thoát app khi đóng cửa sổ cuối cùng trên macOS.** Return sớm trong `window-all-closed`. App ở lại menu bar cùng các dịch vụ đang chạy.
- **Một số cửa sổ không nên được tính.** Các cửa sổ tồn tại ngắn như lớp phủ chụp màn hình hay đếm ngược khi quay sẽ làm icon Dock hiện ra rồi biến mất liên tục. Hãy đánh dấu chúng là transient và loại khỏi `userWindows()`. Trong lúc một phiên chụp màn hình đang mở, mình tạm dừng hẳn việc đồng bộ Dock và bắt kịp sau khi phiên kết thúc.

## Bước 6: Làm tương tự trên Windows và Linux

Ở đó không có Dock để ẩn, nhưng ý tưởng vẫn vậy: một icon tray, không cửa sổ lúc đăng nhập, và app vẫn chạy khi cửa sổ cuối cùng đóng.

| Hệ điều hành | Khởi động khi đăng nhập | Icon "vẫn đang chạy" | Đóng cửa sổ cuối cùng |
|---|---|---|---|
| macOS | Login item với `--menu-bar` | Icon menu bar | App ở lại menu bar |
| Windows | Login item với `--menu-bar` (đọc lại với cùng args) | Icon tray | Ở lại tray; báo người dùng một lần bằng thông báo |
| Linux | `~/.config/autostart/<app>.desktop` với `--menu-bar` | Icon tray, chỉ khi desktop vẽ được nó | Ở lại tray nếu có tray host, không thì thoát |

Dòng Linux khá quan trọng. GNOME nguyên bản không có extension AppIndicator không vẽ icon tray nào cả. Một app ẩn trên desktop đó vẫn chạy nhưng không có cách nào chạm tới nó. Hãy kiểm tra trước xem có StatusNotifier host trên D-Bus không (`org.kde.StatusNotifierWatcher`), và nếu không có thì thoát khi cửa sổ cuối cùng đóng.

Trên Windows, một cửa sổ biến mất trông giống như app bị crash. Hãy hiện một thông báo duy nhất nói rằng app vẫn đang chạy ở tray, và cho phép bấm vào đó để mở cửa sổ.

## Bước 7: Giải phóng bộ nhớ khi app nằm rảnh

Một app chạy từ lúc đăng nhập cả ngày sẽ bị đánh giá qua bộ nhớ lúc rảnh. Khi mình đo app của mình ở trạng thái menu bar, không mở cửa sổ nào, tổng physical footprint khoảng 1,3 GB. Phần lớn là việc thừa từ trước: một pool các instance MCP server cục bộ không bao giờ được giải phóng, một cửa sổ ẩn được chuẩn bị sẵn nhưng chưa từng hiện, và tiến trình GPU.

Cách sửa là một idle manager nhỏ với hai danh sách:

- **Busy probe** cho biết có thứ gì đang làm việc không (một lần export, một lần tải, một lần quay). Chỉ cần một probe báo bận thì không giải phóng gì cả.
- **Disposer** mỗi cái giải phóng một thứ và phải an toàn khi gọi hai lần.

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

Giá trị mặc định của mình: dọn sau 45 giây không có hoạt động, kiểm tra an toàn mỗi 60 giây, và lặp lại mỗi 10 phút khi app vẫn rảnh. Các cache đắt dùng `minIdleMs` dài hơn. Disposer cuối cùng yêu cầu V8 chạy garbage collection. Giữ manager không import gì từ Electron để bạn có thể unit test nó với fake timer.

Số đo trên Mac của mình sau khi sửa, chỉ menu bar, không mở gì:

| Tiến trình | Trước | Sau |
|---|---|---|
| Tiến trình chính | 552 MB | 238 MB |
| Tiến trình GPU | 187 MB | 52 MB |
| Network service | chưa đo | 12 MB |
| Cửa sổ ẩn chuẩn bị sẵn | 223 MB khi có | đóng khi rảnh |
| **Tổng (physical footprint)** | **khoảng 1,3 GB** | **khoảng 300 MB** |

Con số tổng kiểu Activity Monitor, tính phần code Electron dùng chung nhiều lần, giảm từ khoảng 1,2 đến 1,4 GB xuống còn khoảng 577 MB. Phần giảm lớn nhất đến từ một bug: pool server giữ chín instance server đầy đủ trong bộ nhớ sau một lần load test. Giờ nó giữ tối đa bốn instance rảnh và bỏ từng cái sau 60 giây.

Có một lần dọn đi quá đà. Giải phóng renderer làm mất các WebGL context vẫn đang dùng, và log đầy `THREE.WebGLRenderer: Context Lost.` Từ đó quy tắc là: disposer không bao giờ đụng vào thứ đang hiện hoặc đang hoạt động, và các view 3D tự phục hồi khi mất context.

## Mình đã test gì và chưa test gì

- **Đã test:** mình chạy app dev theo cách login item chạy. macOS liệt kê nó là app UIElement (chỉ menu bar, không có icon Dock). Type check sạch và toàn bộ bộ unit test đều qua.
- **Đã test:** các số đo bộ nhớ ở trên, đo trên app đang chạy ở trạng thái menu bar.
- **Lúc đó chưa test trực tiếp:** mở và đóng cửa sổ editor để xem icon Dock quay lại rồi biến mất. Phần đó dùng lại code theo dõi cửa sổ có sẵn.
- **Mình chưa test:** việc cửa sổ chuẩn bị sẵn bị đóng bởi bước dọn. Trên Mac của mình, phần chuẩn bị sẵn không bao giờ chạy, vì nó chỉ chạy khi còn 1,5 GB bộ nhớ trống mà macOS báo ít hơn.
- **Thay đổi sau đó:** key `LSUIElement` và thứ tự "Dock trước, rồi cửa sổ" được thêm vào sau để loại bỏ cái chớp Dock ngắn lúc đăng nhập. Mình đã đọc đoạn code đó nhưng không chạy một bài test riêng cho nó trong bài này.

## Các trường hợp biên

| Trường hợp | Chuyện gì xảy ra | Nên làm gì |
|---|---|---|
| macOS làm rơi tham số của login item | Thiếu `--menu-bar` | Dự phòng bằng `wasOpenedAtLogin && openAtLogin` |
| Người dùng mở app từ Spotlight khi nó đang chạy ở menu bar | `activate` bắn ra | Hiện icon Dock, rồi cửa sổ, rồi focus |
| Một cửa sổ hiện ra khi icon Dock đang ẩn | Nó mở phía sau các app khác, không có menu ứng dụng | Luôn đi qua `runWithDock` |
| `dock.hide()` của chính bạn kích hoạt `activate` | Cửa sổ sẽ mở lại | Bỏ qua `activate` trong khoảng 1,5 giây sau thay đổi Dock của bạn |
| Cửa sổ lớp phủ chụp màn hình | Icon Dock sẽ chớp liên tục | Đánh dấu là transient và tạm dừng đồng bộ Dock trong phiên |
| GNOME nguyên bản, không có tray host | App ẩn không thể chạm tới | Thoát khi đóng cửa sổ cuối nếu không có StatusNotifier host |
| App restart để cài bản cập nhật | Sẽ mở cửa sổ không ai yêu cầu | Ghi file đánh dấu dùng một lần và coi lần khởi động đó là chỉ menu bar |

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| Icon Dock hiện sau khi đăng nhập và ở lại | App chỉ đồng bộ Dock theo sự kiện cửa sổ, mà lần khởi động lúc đăng nhập không có | Gọi đồng bộ Dock một lần sau khi tạo tray |
| Icon Dock chớp nhanh lúc đăng nhập | App thường luôn có icon Dock khi khởi động | Đặt `LSUIElement: true` trong Info.plist |
| Cửa sổ mở phía sau các app khác | App có `LSUIElement` không được kích hoạt khi cửa sổ hiện | Hiện icon Dock trước, rồi cửa sổ, rồi `app.focus({ steal: true })` |
| Công tắc Settings báo "tắt" trên Windows dù app vẫn khởi động khi đăng nhập | `getLoginItemSettings` được gọi mà không kèm cùng `args` | Truyền `{ args: ['--menu-bar'] }` khi đọc |
| `THREE.WebGLRenderer: Context Lost.` sau khi rảnh | Bước dọn bộ nhớ đã giải phóng một renderer đang hoạt động | Bỏ qua mọi thứ đang hiện hoặc hoạt động; tự phục hồi khi mất context |
| App Linux từ AppImage không bao giờ khởi động khi đăng nhập | Mục autostart trỏ vào điểm mount tạm | Dùng biến môi trường `APPIMAGE` cho `Exec` |

## Bảo mật

- **Kiểm tra bên gửi IPC** trước khi đổi login item. Chỉ main frame của chính cửa sổ bạn mới được bật hoặc tắt khởi động cùng hệ thống.
- **Nói rõ trong Settings** rằng app vẫn chạy ở menu bar sau khi đóng cửa sổ, và cho menu tray một mục Quit thật sự.
- **Server chạy nền cần cẩn thận như server chạy nổi.** Nếu app của bạn chạy server cục bộ từ lúc đăng nhập như của mình, hãy bind nó vào `127.0.0.1`, yêu cầu token, và để nó tắt theo mặc định nếu người dùng không yêu cầu.
- **Tôn trọng lựa chọn của người dùng.** Đừng bao giờ bật lại khởi động cùng hệ thống sau khi cập nhật.

## Nếu bạn dùng AI agent cho việc này

- Để agent viết code và unit test cho idle manager với fake timer. Những thứ đó dễ kiểm chứng.
- Tự test hành vi Dock và focus trên một chiếc Mac thật: đăng xuất rồi đăng nhập, mở từ Spotlight, đóng cửa sổ cuối cùng. Agent có thể chạy bản dev, nhưng nó không thấy được cái chớp Dock dài một frame.
- Cho agent đo bộ nhớ bằng `app.getAppMetrics()` trước và sau mỗi thay đổi, và báo con số chứ không phải cảm nhận.
- Coi output của log là dữ liệu. Đừng dán token từ config của app vào khung chat.

## Câu hỏi thường gặp

### Làm sao ẩn icon Dock trong app Electron?

Gọi `app.dock.hide()` lúc chạy, hoặc đặt `LSUIElement: true` trong Info.plist để app khởi động hoàn toàn không có icon Dock. Sau đó hiện icon Dock trong code khi có cửa sổ đang hiện.

### Làm sao biết app Electron của tôi được mở lúc đăng nhập?

Đăng ký login item với một tham số như `--menu-bar` rồi kiểm tra `process.argv`. Trên macOS, hãy kiểm tra thêm `app.getLoginItemSettings().wasOpenedAtLogin` làm phương án dự phòng.

### Sao cửa sổ của tôi mở phía sau các app khác sau khi ẩn icon Dock?

App chỉ ở menu bar không được kích hoạt khi cửa sổ của nó hiện ra. Hiện icon Dock trước, chờ nó xong, rồi mới hiện cửa sổ và gọi `app.focus({ steal: true })`.

### openAsHidden có chạy trên macOS hiện tại không?

Đừng chỉ dựa vào nó. Mình vẫn truyền nó, nhưng hành vi thật đến từ tham số khởi động, phương án dự phòng `wasOpenedAtLogin` và `LSUIElement`.

### Làm sao khởi động app Electron lúc đăng nhập trên Linux?

Ghi một file `.desktop` vào `~/.config/autostart/` với file thực thi của bạn và tham số khởi động. Với AppImage, dùng biến môi trường `APPIMAGE` làm đường dẫn.

### App Electron ở menu bar nên dùng bao nhiêu bộ nhớ?

App của mình từ khoảng 1,3 GB xuống còn khoảng 300 MB physical footprint khi rảnh ở menu bar. Phần lớn mức tiết kiệm đến từ việc giải phóng các việc thừa sau một khoảng rảnh ngắn, không phải từ việc sửa chính Electron.

## Bước tiếp theo

Phát hành app bằng [pipeline release Electron đa hệ điều hành có thể chạy tiếp](/blogs/electron-release-pipeline-multi-os-resumable) và cho cài qua Homebrew bằng [tap của riêng bạn](/blogs/homebrew-cask-tap-mac-app). Nếu app menu bar của bạn chạy MCP server cục bộ, hãy đọc [cách làm MCP server trong Electron nhanh hơn](/blogs/electron-mcp-server-performance-asynclocalstorage). Về chính Tailscale, app mà bài này bắt chước hành vi menu bar, xem [hướng dẫn Tailscale](/blogs/tailscale-guide). App trong bài này là [Subclip](subclip:inline-menu-bar), một trình chỉnh sửa video desktop giữ sẵn MCP server của nó từ lúc đăng nhập.
