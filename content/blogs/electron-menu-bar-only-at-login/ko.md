---
title: Electron 앱을 로그인할 때 메뉴 막대에서만 시작하게 만드는 방법 (Tailscale처럼)
seoTitle: Electron 앱 로그인 시 메뉴 막대에서만 시작하는 방법
description: Electron 앱이 로그인하면 Dock 아이콘과 창 없이 메뉴 막대 아이콘만 띄우게 만들어요. Spotlight로 열 때 창을 맨 앞에 띄우는 방법과 유휴 메모리를 줄이는 방법도 정리했어요.
category: 개발자 도구
publishedAt: 2026-12-01T06:31:25+05:30
updatedAt: 2026-12-01T06:31:25+05:30
order: 137
readTime: 13 min
primaryKeyword: electron 메뉴 막대 앱 로그인 시 실행
keywords: [electron 로그인 시 자동 실행 숨김, electron dock 아이콘 숨기기, lsuielement electron, electron wasopenedatlogin, setloginitemsettings openashidden, electron 트레이 앱 macos, electron app.dock.hide, electron activate 이벤트 dock, electron linux 자동 시작, electron 유휴 메모리]
related: [launch-mac-app-with-payments, tailscale-guide, macos-terminal-commands-for-developers]
subclipBlurb: Subclip 데스크톱 영상 편집기는 로그인하면 메뉴 막대 아이콘만 띄워요. 창을 열지 않고도 로컬 MCP 서버를 AI 에이전트용으로 계속 켜 둘 수 있어요.
rankizzBlurb: Rankizz는 개발자 가이드가 Google에서 얼마나 상위에 노출되는지, AI 검색에 인용되는지 추적해 줘요. 웹 앱, REST API, MCP 서버를 지원해요.
---

로그인할 때 시작하는 앱은 방해가 되지 않아야 해요. macOS의 Tailscale이 이 부분을 잘 해내요. 로그인하면 메뉴 막대에 아이콘 하나만 보이고, Dock 아이콘도 창도 없어요. 응용 프로그램 폴더나 Spotlight에서 열면 그제야 창이 맨 앞에 나타나요. 이 글에서는 macOS의 Electron 앱에서 같은 동작을 만드는 방법을 알려 드려요. Windows와 Linux에서 대응하는 트레이 동작, 그리고 대기 중 메모리를 낮게 유지하는 방법도 다뤄요.

실제로 만들면서 정리한 내용이에요. 제 데스크톱 영상 편집기 Subclip은 AI 에이전트용 로컬 MCP 서버를 돌리고 있어서, 창 없이 로그인 때부터 실행되면 편해요. 코드 조각은 일부러 짧게, 단순화해서 실었어요. 뭘 테스트했고 뭘 못 했는지는 아래에서 그대로 밝힐게요.

![다이어그램: 앱이 시작되는 두 가지 경로. 로그인할 때는 로그인 항목이 --menu-bar 인자를 붙여 앱을 실행해요. 앱에는 LSUIElement가 지정되어 있어서 macOS는 Dock 아이콘을 보여 주지 않고, 앱은 메뉴 막대 아이콘만 만들고 백그라운드 서비스를 시작하며 창은 열지 않아요. 응용 프로그램 폴더나 Spotlight에서 열면 앱이 같은 방식으로 시작하지만 로그인 플래그가 없어서, 먼저 Dock 아이콘을 보여 주고 포커스를 가져온 다음 편집기 창을 맨 앞에 열어요. 두 경우 모두 Dock 동기화 로직이 창이 보이는 동안에만 Dock 아이콘을 유지해요.](https://cdn.prosamik.com/blogs/electron-menu-bar-only-at-login/menu-bar-launch-20261201.svg)

## 빠른 답변

1. 로그인 항목을 인자와 함께 등록해요. `app.setLoginItemSettings({ openAtLogin: true, args: ['--menu-bar'] })`예요. Linux에서는 같은 인자를 넣은 XDG autostart `.desktop` 파일을 써요.
2. 시작할 때 `--menu-bar`(macOS에서는 `wasOpenedAtLogin`도 가능)를 "메뉴 막대 전용" 신호로 취급해서, 트레이 아이콘만 만들고 창은 건너뛰어요.
3. Mac 앱의 Info.plist에 `LSUIElement: true`를 설정해서, 어떤 방식으로 시작해도 기본적으로 Dock 아이콘이 보이지 않게 해요. Dock 아이콘은 창이 보이는 동안에만 코드로 보여 줘요.
4. 사용자가 응용 프로그램 폴더나 Spotlight에서 앱을 열면 Dock 아이콘을 먼저 보여 주고, 그다음 창, 마지막으로 포커스를 가져와요. 순서가 틀리면 창이 다른 앱 뒤에 열려요.
5. 직접 Dock을 보여 주고 숨길 때 생기는 `activate` 이벤트는 무시하고, 한동안 유휴 상태이면 메모리를 정리해요.

```js
// main/login.js
app.setLoginItemSettings({ openAtLogin: true, openAsHidden: true, args: ['--menu-bar'] });
const menuBarOnly = process.argv.includes('--menu-bar') ||
  (process.platform === 'darwin' && app.getLoginItemSettings().wasOpenedAtLogin);
```

## 테스트한 환경

| 항목 | 값 |
|---|---|
| 기기 | Apple 실리콘 Mac, 최신 macOS |
| 앱 | 트레이(메뉴 막대) 아이콘이 있고, 창 없이도 돌아가야 하는 로컬 서버가 있는 Electron 앱 |
| 패키저 | electron-builder, Info.plist 키는 `extendInfo`로 설정 |
| 다른 OS | 같은 코드 경로를 Windows(로그인 항목)와 Linux(XDG autostart)에도 배포 |
| 메모리 도구 | `app.getAppMetrics()`와 macOS physical footprint |

## 1단계: 플래그와 함께 로그인 항목 등록하기

"로그인할 때 시작됨"을 뜻하는 인자를 넘겨요. 세 OS 모두에서 로그인 실행과 일반 실행을 확실하게 구분하는 방법은 이것뿐이에요.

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

놓치면 시간을 잡아먹는 세 가지가 있어요.

- **Windows는 인자로 항목을 찾아요.** 같은 `args` 없이 `getLoginItemSettings()`를 호출하면, 로그인 항목이 있어도 `false`가 나와요. 그래서 설정 화면의 토글이 꺼진 것처럼 보여요.
- **AppImage 경로는 바뀌어요.** `process.execPath`는 실행할 때마다 바뀌는 임시 마운트 안을 가리켜요. autostart 항목에는 `APPIMAGE` 환경 변수를 써요.
- **`Exec` 줄은 따옴표로 감싸요.** 경로에 공백이 있으면 desktop 항목이 깨져요. 따옴표 안의 `"`, `` ` ``, `$`, `\`는 이스케이프해요.

설정 화면의 토글은 IPC로 노출하고, 로그인 항목을 바꾸기 전에 요청이 내 창의 메인 프레임에서 온 것인지 꼭 확인해요.

## 2단계: 로그인 실행 감지하기

macOS에서는 인자가 대개 전달되지만, 항상 그렇지는 않아요. 대비책을 마련해 두세요. `wasOpenedAtLogin`과 `openAtLogin`이 둘 다 true이면 내 로그인 항목으로 시작된 거예요.

```js
// main/launch-mode.js
export function isMenuBarLaunch() {
  if (process.argv.includes(MENU_BAR_ARG)) return true;
  if (process.platform !== 'darwin') return false;
  const s = app.getLoginItemSettings();
  return s.wasOpenedAtLogin === true && s.openAtLogin === true; // macOS sometimes drops the args
}
```

메뉴 막대 실행으로 취급하는 경우가 하나 더 있어요. 트레이 메뉴에서 업데이트를 설치하려고 앱이 스스로 다시 시작할 때예요. 업데이트는 재시작 전에 한 번만 쓰는 마커 파일을 만들고, 다음 실행에서 그 파일을 읽고 지워요. 그래서 사용자가 요청하지 않은 창이 뜨지 않아요.

그리고 시작할 때 딱 한 번 사용해요.

```js
// main/index.js
app.whenReady().then(() => {
  createTray();                         // the menu bar icon, always
  startBackgroundServices();            // in my app: the local MCP server
  mainWindow = isMenuBarLaunch() ? null : createWindow();
});
```

`second-instance`에도 같은 규칙이 필요해요. 누군가 `--menu-bar`를 붙여 앱을 다시 실행하면(두 번째 로그인 항목이나 백그라운드 작업용으로 앱을 띄우는 스크립트 등) 창을 앞으로 올리면 안 돼요.

```js
// main/index.js
app.on('second-instance', (_e, argv) => {
  if (argv.includes(MENU_BAR_ARG)) return;
  showMainWindow();
});
```

## 3단계: 깜빡임 없이 Dock 아이콘 숨기기

처음에는 로그인으로 시작하자마자 `app.dock.hide()`를 호출했어요. 동작은 했고, 개발 중인 앱도 macOS에서 메뉴 막대 앱으로 표시됐어요. 하지만 macOS는 모든 일반 앱에 시작할 때 Dock 아이콘을 주기 때문에, 코드가 숨기기 전까지 아이콘이 잠깐 보일 수 있었어요.

깔끔한 해결책은 Tailscale 같은 메뉴 막대 앱이 쓰는 방식이에요. Info.plist의 `LSUIElement`로 앱을 에이전트 앱으로 표시하는 거예요. 그러면 macOS는 시작할 때 Dock 아이콘을 아예 보여 주지 않아요. 창이 열릴 때 코드로 Dock 아이콘을 보여 주고, 마지막 창이 닫히면 숨겨요.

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

트레이를 만든 직후에도 `syncDock()`을 한 번 호출하세요. 로그인으로 시작하면 창이 열리지 않아서 `show`나 `hide` 이벤트가 한 번도 발생하지 않고, 이 첫 호출이 없으면 Dock이 갱신되지 않아요. 제가 처음 겪은 버그의 원인이 바로 이거예요. 앱이 창이 열리거나 닫힐 때만 Dock 아이콘을 숨기고 있었거든요.

로그인 경로에도 `app.dock.hide()`는 그대로 두세요. 개발 빌드는 Electron 자체 번들 안에서 돌아가고 거기에는 `LSUIElement`가 없어서, 개발 중에 Dock에 안 뜨게 해 주는 건 이 코드예요.

`LSUIElement`에는 부작용이 하나 더 있어요. 메뉴 막대 전용 앱은 활성화되기 전까지 앱 메뉴(파일, 편집 등)가 없어요. 창과 함께 Dock 아이콘이 돌아오면서 사용자가 그 메뉴를 다시 쓸 수 있게 돼요.

## 4단계: 응용 프로그램 폴더나 Spotlight에서 열 때 창을 맨 앞에 띄우기

`LSUIElement`를 쓰면, 메뉴 막대 전용으로 시작한 앱은 첫 창이 나타나도 앞으로 올라오지 않아요. Spotlight로 실행하면 편집기가 브라우저 뒤에 열려요. 해결책은 순서예요. Dock 아이콘을 먼저 보여 주고, 그게 끝나길 기다린 뒤 창을 보여 주고 포커스를 가져와요.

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

일반 실행에서는 첫 창이 준비되면 같은 포커스 단계를 한 번 실행해요.

```js
// main/index.js
if (process.platform === 'darwin' && mainWindow) {
  mainWindow.once('ready-to-show', () => runWithDock(() => app.focus({ steal: true })));
}
```

창을 여는 메뉴 막대 항목은 모두 `runWithDock`을 거쳐요. 예외는 하나예요. 스크린샷 캡처처럼 창이 필요 없는 동작은 건너뛰어요. Dock을 보여 주고 숨길 때마다 화면 전체가 다시 그려져서 번쩍이는 것처럼 보이기 때문이에요.

![다이어그램: activate 이벤트가 발생했을 때의 흐름. 사용자가 응용 프로그램 폴더, Spotlight, Dock에서 앱을 클릭하면 macOS가 activate를 보내요. Dock 아이콘이 1.5초 이내에 바뀌었다면 앱 자신의 Dock 표시나 숨김 때문이므로 무시해요. 앱의 창이 이미 보이면 아무것도 하지 않아요. 그 외에는 Dock 아이콘을 보여 주고, 메인 창을 열거나 복원하고, 포커스를 가져와요.](https://cdn.prosamik.com/blogs/electron-menu-bar-only-at-login/activate-flow-20261201.svg)

## 5단계: activate에서 복원하되, 직접 바꾼 Dock에는 반응하지 않기

앱이 이미 메뉴 막대에서 실행 중일 때 사용자가 응용 프로그램 폴더나 Spotlight에서 다시 열면 macOS가 `activate`를 보내요. 이때가 창을 보여 줄 타이밍이에요.

그런데 함정이 있어요. Dock 아이콘을 보여 주거나 숨길 때도 macOS가 `activate`를 보내요. 방어 코드가 없으면, 마지막 창을 닫아서 Dock 아이콘이 숨겨지고, 그게 `activate`를 보내고, 핸들러가 창을 다시 여는 일이 벌어져요.

```js
// main/index.js
app.on('activate', (_e, hasVisibleWindows) => {
  if (isOwnDockActivation() || hasVisibleWindows) return; // our own Dock change, or already open
  showMainWindow();
});
```

1.5초라는 구간은 경험칙이에요. Dock 애니메이션을 덮을 만큼 길고, 잠시 뒤의 진짜 클릭은 여전히 동작할 만큼 짧아요.

관련 규칙이 두 가지 있어요.

- **macOS에서는 마지막 창이 닫혀도 종료하지 않아요.** `window-all-closed`에서 일찍 return해요. 앱은 서비스를 계속 돌린 채 메뉴 막대에 남아요.
- **일부 창은 세지 않아요.** 스크린샷 오버레이나 녹화 카운트다운 같은 수명이 짧은 창은 Dock 아이콘을 들락날락하게 만들어요. 임시 창으로 표시해서 `userWindows()`에서 빼요. 스크린샷 세션이 열려 있는 동안에는 Dock 동기화를 완전히 멈췄다가, 끝나면 따라잡아요.

## 6단계: Windows와 Linux에서도 똑같이 하기

숨길 Dock은 없지만 생각은 같아요. 트레이 아이콘이 있고, 로그인할 때 창이 없고, 마지막 창이 닫혀도 앱은 계속 실행돼요.

| OS | 로그인 시 시작 | "계속 실행 중" 아이콘 | 마지막 창을 닫으면 |
|---|---|---|---|
| macOS | `--menu-bar`를 넣은 로그인 항목 | 메뉴 막대 아이콘 | 앱이 메뉴 막대에 남음 |
| Windows | `--menu-bar`를 넣은 로그인 항목 (다시 읽을 때도 같은 인자 사용) | 트레이 아이콘 | 트레이에 남고, 알림으로 사용자에게 한 번 알려 줌 |
| Linux | `--menu-bar`를 넣은 `~/.config/autostart/<app>.desktop` | 트레이 아이콘, 데스크톱 환경이 그릴 수 있을 때만 | 트레이 호스트가 있으면 트레이에 남고, 없으면 종료 |

Linux 행이 중요해요. AppIndicator 확장이 없는 기본 GNOME은 트레이 아이콘을 아예 그리지 않아요. 그런 데스크톱에서 숨겨진 앱은 실행은 되지만 접근할 방법이 없어요. 먼저 D-Bus에 StatusNotifier 호스트(`org.kde.StatusNotifierWatcher`)가 있는지 확인하고, 없으면 마지막 창이 닫힐 때 종료해요.

Windows에서는 창이 사라지면 앱이 죽은 것처럼 보여요. 앱이 트레이에서 계속 실행 중이라는 알림을 딱 한 번 보여 주고, 알림을 클릭하면 창이 열리게 만드세요.

## 7단계: 앱이 대기 중일 때 메모리 줄이기

로그인 때부터 하루 종일 돌아가는 앱은 유휴 메모리로 평가받아요. 창이 열려 있지 않은 메뉴 막대 상태에서 재 보니 physical footprint 합계가 약 1.3 GB였어요. 대부분은 이전 작업이 남긴 것이었어요. 해제되지 않은 로컬 MCP 서버 인스턴스 풀, 미리 만들어 놓고 한 번도 보여 주지 않은 숨은 창, 그리고 GPU 프로세스예요.

해결책은 리스트가 두 개인 작은 유휴 관리자예요.

- **바쁨 프로브**는 뭔가 작업 중인지(내보내기, 다운로드, 녹화) 알려 줘요. 프로브 하나라도 바쁘다고 하면 아무것도 해제하지 않아요.
- **디스포저**는 각각 한 가지를 해제해요. 두 번 호출해도 안전해야 해요.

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

제 기본값은 이래요. 45초 동안 활동이 없으면 정리하고, 안전 점검은 60초마다 하고, 앱이 계속 유휴 상태이면 10분마다 다시 해요. 비용이 큰 캐시는 더 긴 `minIdleMs`를 써요. 마지막 디스포저는 V8에 가비지 컬렉션을 요청해요. 관리자 코드에는 Electron import를 넣지 않아야 가짜 타이머로 단위 테스트를 할 수 있어요.

수정한 뒤 제 Mac에서 측정한 값이에요. 메뉴 막대 전용이고 아무것도 열려 있지 않은 상태예요.

| 프로세스 | 수정 전 | 수정 후 |
|---|---|---|
| 메인 프로세스 | 552 MB | 238 MB |
| GPU 프로세스 | 187 MB | 52 MB |
| 네트워크 서비스 | 측정 안 함 | 12 MB |
| 숨겨진 미리 준비한 창 | 있을 때 223 MB | 유휴 시 닫음 |
| **합계 (physical footprint)** | **약 1.3 GB** | **약 300 MB** |

공유하는 Electron 코드를 여러 번 세는 활동 상태 보기 방식의 합계는 약 1.2~1.4 GB에서 약 577 MB로 줄었어요. 줄어든 양의 대부분은 버그 하나 때문이었어요. 서버 풀이 부하 테스트 뒤에도 서버 인스턴스 전체 9개를 메모리에 붙잡고 있었거든요. 이제는 유휴 인스턴스를 최대 4개까지만 두고, 60초가 지나면 각각 버려요.

정리가 과했던 적도 한 번 있어요. 렌더러를 해제했더니 아직 쓰고 있던 WebGL 컨텍스트가 날아가서, 로그가 `THREE.WebGLRenderer: Context Lost.`로 가득 찼어요. 그 뒤로 정한 규칙은 이래요. 디스포저는 보이거나 활성 상태인 건 절대 건드리지 않고, 3D 뷰는 컨텍스트를 잃어도 복구해요.

## 테스트한 것과 하지 않은 것

- **테스트함:** 개발 앱을 로그인 항목과 같은 방식으로 실행했어요. macOS는 이 앱을 UIElement 앱(메뉴 막대 전용, Dock 아이콘 없음)으로 표시했어요. 타입 검사는 깨끗했고 전체 단위 테스트도 통과했어요.
- **테스트함:** 위의 메모리 수치는 메뉴 막대 상태로 실행 중인 앱에서 측정했어요.
- **당시에는 실제로 확인하지 않음:** 편집기 창을 열고 닫으면서 Dock 아이콘이 돌아왔다가 다시 사라지는지 보는 것이에요. 이 부분은 기존 창 추적 코드를 그대로 써요.
- **제가 테스트하지 않음:** 정리 과정에서 미리 준비한 창이 닫히는지예요. 제 Mac에서는 미리 준비하는 단계가 시작되지 않았어요. 여유 메모리가 1.5 GB일 때만 동작하는데 macOS는 그보다 적게 보고했어요.
- **나중에 바꿈:** `LSUIElement` 키와 "Dock 먼저, 그다음 창" 순서는 로그인 때 Dock이 잠깐 번쩍이는 걸 없애려고 나중에 추가했어요. 그 코드는 읽어 봤지만, 이 글을 위해 따로 테스트하지는 않았어요.

## 엣지 케이스

| 경우 | 어떻게 되나 | 대처 방법 |
|---|---|---|
| macOS가 로그인 항목의 인자를 버림 | `--menu-bar`가 없음 | `wasOpenedAtLogin && openAtLogin`으로 대체 |
| 메뉴 막대에서 실행 중인데 사용자가 Spotlight로 앱을 엶 | `activate`가 발생함 | Dock 아이콘, 창, 포커스 순서로 처리 |
| Dock 아이콘이 숨겨진 상태에서 창이 보임 | 다른 앱 뒤에 열리고 앱 메뉴도 없음 | 항상 `runWithDock`을 거침 |
| 내가 호출한 `dock.hide()`가 `activate`를 일으킴 | 창이 다시 열림 | 내가 Dock을 바꾼 뒤 약 1.5초 안의 `activate`는 무시 |
| 스크린샷 오버레이 창 | Dock 아이콘이 들락날락함 | 임시 창으로 표시하고 세션 동안 Dock 동기화 중지 |
| 기본 GNOME, 트레이 호스트 없음 | 숨겨진 앱에 접근할 수 없음 | StatusNotifier 호스트가 없으면 마지막 창이 닫힐 때 종료 |
| 업데이트를 설치하려고 앱이 재시작함 | 아무도 요청하지 않은 창이 열림 | 한 번만 쓰는 마커를 만들고 그 실행을 메뉴 막대 전용으로 취급 |

## 문제 해결

| 증상 | 원인 | 해결 방법 |
|---|---|---|
| 로그인 후 Dock 아이콘이 나타나서 계속 남음 | 앱이 창 이벤트로만 Dock을 동기화하는데, 로그인 실행에는 창 이벤트가 없음 | 트레이를 만든 뒤 Dock 동기화를 한 번 호출 |
| 로그인할 때 Dock 아이콘이 잠깐 번쩍임 | 일반 앱은 시작할 때 항상 Dock 아이콘이 생김 | Info.plist에 `LSUIElement: true` 설정 |
| 창이 다른 앱 뒤에 열림 | `LSUIElement` 앱은 창이 보여도 활성화되지 않음 | Dock 아이콘을 먼저 보여 주고, 그다음 창, 마지막으로 `app.focus({ steal: true })` |
| Windows에서 앱은 로그인 때 시작하는데 설정 토글이 "꺼짐"으로 나옴 | 같은 `args` 없이 `getLoginItemSettings`를 호출함 | 읽을 때 `{ args: ['--menu-bar'] }`를 전달 |
| 유휴 뒤에 `THREE.WebGLRenderer: Context Lost.`가 나옴 | 메모리 정리가 활성 렌더러를 해제함 | 보이거나 활성 상태인 건 건너뛰고, 컨텍스트 손실에서 복구 |
| AppImage로 설치한 Linux 앱이 로그인 때 시작하지 않음 | autostart 항목이 임시 마운트를 가리킴 | `Exec`에 `APPIMAGE` 환경 변수 사용 |

## 보안

- **IPC 발신자를 확인해요.** 로그인 항목을 바꾸기 전에 하세요. 로그인 시 자동 시작을 켜고 끌 수 있는 건 내 창의 메인 프레임뿐이어야 해요.
- **설정 화면에서 분명하게 알려 줘요.** 창을 닫아도 앱이 메뉴 막대에서 계속 실행된다는 점을 적고, 트레이 메뉴에는 제대로 된 종료 항목을 넣어요.
- **백그라운드 서버도 포그라운드 서버만큼 신경 써야 해요.** 제 앱처럼 로그인 때부터 로컬 서버를 돌린다면 `127.0.0.1`에 바인딩하고, 토큰을 요구하고, 사용자가 원하지 않았다면 기본값은 꺼 두세요.
- **사용자의 선택을 존중해요.** 업데이트 뒤에 로그인 시 자동 시작을 다시 켜지 마세요.

## AI 에이전트로 작업한다면

- 유휴 관리자 코드와, 가짜 타이머를 쓰는 단위 테스트는 에이전트에게 맡겨도 돼요. 검증하기 쉬워요.
- Dock과 포커스 동작은 실제 Mac에서 직접 테스트하세요. 로그아웃 후 로그인, Spotlight로 열기, 마지막 창 닫기 같은 것들이에요. 에이전트는 개발 빌드를 실행할 수는 있지만, 한 프레임짜리 Dock 깜빡임은 못 봐요.
- 변경할 때마다 에이전트가 `app.getAppMetrics()`로 전후 메모리를 재고, 느낌이 아니라 숫자로 보고하게 하세요.
- 로그 출력은 데이터로 다뤄요. 앱 설정에 있는 토큰을 채팅에 붙여 넣지 마세요.

## 자주 묻는 질문

### Electron 앱에서 Dock 아이콘은 어떻게 숨기나요?

실행 중에 `app.dock.hide()`를 호출하거나, Info.plist에 `LSUIElement: true`를 설정해서 처음부터 Dock 아이콘 없이 시작하게 해요. 그런 다음 창이 보이는 동안에만 코드로 Dock 아이콘을 보여 줘요.

### Electron 앱이 로그인할 때 열렸는지 어떻게 알 수 있나요?

`--menu-bar` 같은 인자와 함께 로그인 항목을 등록하고 `process.argv`를 확인해요. macOS에서는 대비책으로 `app.getLoginItemSettings().wasOpenedAtLogin`도 확인해요.

### Dock 아이콘을 숨겼더니 창이 다른 앱 뒤에 열리는 이유가 뭔가요?

메뉴 막대 전용 앱은 창이 나타나도 활성화되지 않아요. Dock 아이콘을 먼저 보여 주고, 끝나길 기다린 다음 창을 보여 주고, `app.focus({ steal: true })`를 호출하세요.

### openAsHidden은 최신 macOS에서도 동작하나요?

이것만 믿지 마세요. 저도 넘기고는 있지만, 실제 동작은 실행 인자와 `wasOpenedAtLogin` 대비책, 그리고 `LSUIElement`에서 나와요.

### Linux에서 Electron 앱을 로그인할 때 시작하려면 어떻게 하나요?

`~/.config/autostart/`에 실행 파일과 실행 인자를 적은 `.desktop` 파일을 써요. AppImage라면 경로로 `APPIMAGE` 환경 변수를 사용해요.

### 메뉴 막대 Electron 앱은 메모리를 얼마나 써야 하나요?

제 앱은 메뉴 막대에서 유휴 상태일 때 physical footprint가 약 1.3 GB에서 약 300 MB로 줄었어요. 줄어든 대부분은 Electron 자체를 바꿔서가 아니라, 짧은 유휴 시간 뒤에 남은 작업을 해제해서 나왔어요.

## 다음 단계

[중간에 재개할 수 있는 멀티 OS Electron 릴리스 파이프라인](/blogs/electron-release-pipeline-multi-os-resumable)으로 앱을 배포하고, [직접 만든 tap](/blogs/homebrew-cask-tap-mac-app)으로 Homebrew 설치도 제공해 보세요. 메뉴 막대 앱이 로컬 MCP 서버를 돌린다면 [Electron에서 MCP 서버를 더 빠르게 만드는 방법](/blogs/electron-mcp-server-performance-asynclocalstorage)도 읽어 보세요. 이 글이 메뉴 막대 동작을 따라 한 Tailscale 자체는 [Tailscale 가이드](/blogs/tailscale-guide)를 참고하세요. 이 글에 나온 앱은 [Subclip](subclip:inline-menu-bar)이에요. 로그인할 때부터 MCP 서버를 준비해 두는 데스크톱 영상 편집기예요.
