---
title: Electronアプリをログイン時だけメニューバーに常駐させる方法(Tailscale風)
seoTitle: Electronアプリをログイン時にメニューバーだけで起動する方法
description: Electronアプリをログイン時にメニューバーのアイコンだけで起動し、Dockアイコンもウィンドウも出さない方法を解説します。Spotlightから開いたときの前面表示と、待機中のメモリ削減も紹介します。
category: 開発者ツール
publishedAt: 2026-12-01T06:31:25+05:30
updatedAt: 2026-12-01T06:31:25+05:30
order: 137
readTime: 13 min
primaryKeyword: electron メニューバー ログイン時 起動
keywords: [electron ログイン時 起動 非表示, electron dock アイコン 非表示, lsuielement electron, electron wasopenedatlogin, setloginitemsettings openashidden, electron トレイ アプリ mac, electron app.dock.hide, electron activate イベント dock, electron autostart linux, electron 待機時 メモリ]
related: [launch-mac-app-with-payments, tailscale-guide, macos-terminal-commands-for-developers]
subclipBlurb: Subclip はデスクトップ向けの動画エディターです。ログイン時にメニューバーのアイコンだけで起動し、ウィンドウを開かずにローカル MCP サーバーを AI エージェント向けに待機させておけます。
rankizzBlurb: Rankizz は、開発者向けガイドが Google で上位に出ているか、AI 検索に引用されているかを追跡します。Web アプリ、REST API、MCP サーバーが使えます。
---

ログイン時に起動するアプリは、邪魔にならないのが理想です。macOS の Tailscale はこれがよくできています。ログインするとメニューバーにアイコンが 1 つ出るだけで、Dock にもウィンドウも出ません。アプリケーションフォルダや Spotlight から開くと、ウィンドウが前面に出てきます。この記事では、同じ動きを macOS 上の Electron アプリで実現する方法を紹介します。Windows と Linux のトレイ周りの対応と、待機中のメモリを抑えるコツも触れます。

実際に作ったものをもとに書いています。自作のデスクトップ向け動画エディター Subclip は、AI エージェント向けにローカルの MCP サーバーを動かしているので、ウィンドウなしでログイン時から動いていると便利なんです。コードはあえて短く、簡略化しています。何をテストして何をテストしていないかも、後半ではっきり書きます。

![図: アプリの起動経路は 2 つ。ログイン時は、ログイン項目が --menu-bar 引数つきでアプリを起動します。アプリは LSUIElement に設定されているので macOS は Dock アイコンを出さず、メニューバーのアイコンだけを作ってバックグラウンドサービスを開始し、ウィンドウは開きません。アプリケーションフォルダや Spotlight から開く場合は、同じ起動処理ですがログイン用の引数がないので、先に Dock アイコンを出してフォーカスを取り、そのあとエディターのウィンドウを前面に開きます。どちらの場合も、Dock の同期処理によって Dock アイコンはウィンドウが見えている間だけ表示されます。](https://cdn.prosamik.com/blogs/electron-menu-bar-only-at-login/menu-bar-launch-20261201.svg)

## 先に結論

1. ログイン項目を引数つきで登録します。`app.setLoginItemSettings({ openAtLogin: true, args: ['--menu-bar'] })` です。Linux では同じ引数を指定した XDG autostart の `.desktop` ファイルを書きます。
2. 起動時に `--menu-bar`(macOS では `wasOpenedAtLogin` でも可)を「メニューバーのみ」の合図として扱い、トレイアイコンだけ作ってウィンドウは作りません。
3. Mac アプリの Info.plist に `LSUIElement: true` を設定して、どの起動でも Dock アイコンが出ないようにします。Dock アイコンは、ウィンドウが見えている間だけコードで表示します。
4. アプリケーションフォルダや Spotlight から開かれたら、先に Dock アイコンを出し、次にウィンドウを出し、最後にフォーカスを取ります。順番を間違えると、ウィンドウが他のアプリの後ろに開いてしまいます。
5. 自分で Dock を表示・非表示にしたときに発生する `activate` イベントは無視します。さらに、しばらく操作がなければメモリを整理します。

```js
// main/login.js
app.setLoginItemSettings({ openAtLogin: true, openAsHidden: true, args: ['--menu-bar'] });
const menuBarOnly = process.argv.includes('--menu-bar') ||
  (process.platform === 'darwin' && app.getLoginItemSettings().wasOpenedAtLogin);
```

## 検証した環境

| 項目 | 内容 |
|---|---|
| マシン | Apple シリコンの Mac、最新の macOS |
| アプリ | トレイ(メニューバー)アイコンと、ウィンドウなしで動かしたいローカルサーバーを持つ Electron アプリ |
| パッケージャー | electron-builder。Info.plist のキーは `extendInfo` で設定 |
| ほかの OS | 同じコードパスを Windows(ログイン項目)と Linux(XDG autostart)向けにも出荷 |
| メモリ計測 | `app.getAppMetrics()` と macOS の physical footprint |

## ステップ 1: フラグつきでログイン項目を登録する

「ログイン時に起動した」ことを示す引数を渡します。3 つの OS で、ログイン起動と通常起動を確実に見分けられる方法はこれしかありません。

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

見落とすと時間を溶かす点が 3 つあります。

- **Windows は引数で照合します。** 同じ `args` を渡さずに `getLoginItemSettings()` を呼ぶと、ログイン項目が存在していても `false` が返ります。そのせいで、設定画面のトグルがオフに見えてしまいます。
- **AppImage のパスは変わります。** `process.execPath` は実行のたびに変わる一時マウントの中を指します。autostart エントリには `APPIMAGE` 環境変数を使ってください。
- **`Exec` 行は引用符で囲みます。** パスに空白があるとデスクトップエントリが壊れます。引用符の中の `"`、`` ` ``、`$`、`\` はエスケープしてください。

設定画面のトグルは IPC 経由で公開します。ログイン項目を変更する前に、リクエストが自分のウィンドウのメインフレームから来たものかを必ず確認しましょう。

## ステップ 2: ログイン起動を検出する

macOS では、たいてい引数は届きますが、毎回ではありません。フォールバックも用意しておきます。`wasOpenedAtLogin` と `openAtLogin` が両方 true なら、自分のログイン項目からの起動です。

```js
// main/launch-mode.js
export function isMenuBarLaunch() {
  if (process.argv.includes(MENU_BAR_ARG)) return true;
  if (process.platform !== 'darwin') return false;
  const s = app.getLoginItemSettings();
  return s.wasOpenedAtLogin === true && s.openAtLogin === true; // macOS sometimes drops the args
}
```

もう 1 つ、メニューバー起動として扱うケースがあります。トレイメニューからアップデートをインストールするためにアプリ自身が再起動する場合です。アップデート時に、再起動前に 1 回限りのマーカーファイルを書き込み、次の起動でそれを読んで削除します。これで、ユーザーが頼んでいないウィンドウが出ることはありません。

あとは起動時に 1 回だけ使います。

```js
// main/index.js
app.whenReady().then(() => {
  createTray();                         // the menu bar icon, always
  startBackgroundServices();            // in my app: the local MCP server
  mainWindow = isMenuBarLaunch() ? null : createWindow();
});
```

`second-instance` にも同じルールが必要です。`--menu-bar` つきでアプリが再度起動された場合(2 つ目のログイン項目や、バックグラウンド処理のためにスクリプトから起動された場合など)は、ウィンドウを前面に出さないようにします。

```js
// main/index.js
app.on('second-instance', (_e, argv) => {
  if (argv.includes(MENU_BAR_ARG)) return;
  showMainWindow();
});
```

## ステップ 3: ちらつきなしで Dock アイコンを隠す

最初の対処では、ログイン起動した直後に `app.dock.hide()` を呼んでいました。動きはしましたし、開発中のアプリも macOS 上ではメニューバーアプリとして扱われていました。ただ、macOS は通常のアプリには起動時に必ず Dock アイコンを出すので、コードで隠すまでの一瞬、アイコンが見えてしまうことがあります。

すっきり解決する方法は、Tailscale のようなメニューバーアプリがやっているのと同じです。Info.plist の `LSUIElement` でアプリをエージェントアプリとして扱います。こうすると macOS は起動時に Dock アイコンを一切出しません。ウィンドウが開いたときにコードで Dock アイコンを出し、最後のウィンドウが閉じたら隠します。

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

トレイを作った直後にも `syncDock()` を 1 回呼んでください。ログイン起動ではウィンドウが開かないので `show` も `hide` も発火せず、この最初の呼び出しがないと Dock が更新されません。最初に直そうとしたバグの原因は、まさにこれでした。アプリはウィンドウの開閉時にしか Dock アイコンを隠していなかったんです。

ログインの経路にも `app.dock.hide()` は残しておきます。開発ビルドは Electron 自身のバンドルの中で動いていて、そこには `LSUIElement` がないので、開発中に Dock に出ないようにしているのはこのコードです。

`LSUIElement` には、もう 1 つ副作用があります。メニューバー専用のアプリは、アクティブになるまでアプリケーションメニュー(ファイル、編集など)を持ちません。ウィンドウと一緒に Dock アイコンが戻ることで、ユーザーはそのメニューを使えるようになります。

## ステップ 4: アプリケーションフォルダや Spotlight から開いたとき、ウィンドウを前面に出す

`LSUIElement` を付けると、メニューバーのみで起動したアプリは、最初のウィンドウが表示されても前面に来ません。Spotlight から起動すると、エディターがブラウザの後ろに開いてしまいます。直し方は順番です。先に Dock アイコンを出し、それを待ってからウィンドウを表示してフォーカスを取ります。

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

通常起動のときも、最初のウィンドウの準備ができたら同じフォーカス処理を 1 回実行します。

```js
// main/index.js
if (process.platform === 'darwin' && mainWindow) {
  mainWindow.once('ready-to-show', () => runWithDock(() => app.focus({ steal: true })));
}
```

ウィンドウを開くメニューバーの項目は、すべて `runWithDock` を通します。例外は、スクリーンショットの撮影のようにウィンドウが要らない操作です。Dock の表示と非表示のたびに画面全体が再描画されてちらつくので、これは通しません。

![図: activate イベントで起こること。ユーザーがアプリケーションフォルダ、Spotlight、Dock のどれかでアプリをクリックすると、macOS が activate を送ります。Dock アイコンの変更から 1.5 秒以内なら、アプリ自身の Dock 表示・非表示が原因なので無視します。アプリのウィンドウがすでに見えているなら何もしません。それ以外の場合は、Dock アイコンを出し、メインウィンドウを開く(または復元する)ところまでやって、フォーカスを取ります。](https://cdn.prosamik.com/blogs/electron-menu-bar-only-at-login/activate-flow-20261201.svg)

## ステップ 5: activate で復元する。ただし自分の Dock 変更は除く

アプリがメニューバーで動いているときにユーザーがアプリケーションフォルダや Spotlight からもう一度開くと、macOS は `activate` を送ってきます。ここでウィンドウを出します。

ただし落とし穴があります。Dock アイコンを表示・非表示にしたときも、macOS は `activate` を送るんです。ガードがないと、最後のウィンドウを閉じて Dock アイコンを隠す、すると `activate` が飛ぶ、ハンドラーがまたウィンドウを開く、という流れになってしまいます。

```js
// main/index.js
app.on('activate', (_e, hasVisibleWindows) => {
  if (isOwnDockActivation() || hasVisibleWindows) return; // our own Dock change, or already open
  showMainWindow();
});
```

1.5 秒という間隔は経験則です。Dock のアニメーションをカバーできる長さで、そのすぐ後の本当のクリックはちゃんと拾える短さにしています。

関連するルールが 2 つあります。

- **macOS では最後のウィンドウを閉じても終了しません。** `window-all-closed` で早めに return します。アプリはサービスを動かしたまま、メニューバーに残ります。
- **数えないウィンドウがあります。** スクリーンショットのオーバーレイや録画のカウントダウンのような短命のウィンドウは、Dock アイコンを出したり消したりしてしまいます。一時的なウィンドウとして印を付け、`userWindows()` から外します。スクリーンショットのセッション中は Dock の同期を完全に止めて、終わってからまとめて追いつかせています。

## ステップ 6: Windows と Linux でも同じようにする

隠すべき Dock はありませんが、考え方は同じです。トレイアイコンを置き、ログイン時にウィンドウは出さず、最後のウィンドウを閉じてもアプリは動かし続けます。

| OS | ログイン時の起動 | 「動いている」ことを示すアイコン | 最後のウィンドウを閉じたとき |
|---|---|---|---|
| macOS | `--menu-bar` つきのログイン項目 | メニューバーのアイコン | アプリはメニューバーに残る |
| Windows | `--menu-bar` つきのログイン項目(読み戻すときも同じ引数を指定) | トレイアイコン | トレイに残る。1 回だけ通知で知らせる |
| Linux | `~/.config/autostart/<app>.desktop` に `--menu-bar` を指定 | トレイアイコン(デスクトップ環境が描画できる場合のみ) | トレイホストがあればトレイに残り、なければ終了 |

Linux の行は重要です。AppIndicator 拡張のない標準の GNOME は、トレイアイコンをそもそも描画しません。そのデスクトップで隠れたアプリは、動いているのに触る手段がない状態になります。まず D-Bus で StatusNotifier ホスト(`org.kde.StatusNotifierWatcher`)があるか確認し、なければ最後のウィンドウを閉じたときに終了します。

Windows では、ウィンドウが消えるとクラッシュしたように見えます。アプリがトレイでまだ動いていることを伝える通知を 1 回だけ出し、クリックするとウィンドウが開くようにしましょう。

## ステップ 7: 待機中にメモリを減らす

ログインしてから 1 日中動いているアプリは、待機中のメモリで評価されます。ウィンドウを開かないメニューバー状態で測ったところ、physical footprint の合計は約 1.3 GB でした。大半は以前の処理の残りで、解放されないままのローカル MCP サーバーインスタンスのプール、事前に用意されたまま一度も表示されない非表示ウィンドウ、それに GPU プロセスです。

対処は、リストを 2 つ持つ小さなアイドルマネージャーです。

- **ビジープローブ**は、何かが作業中かどうか(書き出し、ダウンロード、録画など)を答えます。どれか 1 つでもビジーなら、何も解放しません。
- **ディスポーザー**は 1 つずつ何かを解放します。2 回呼ばれても安全でなければいけません。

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

私のデフォルトは次のとおりです。操作がない状態が 45 秒続いたら整理し、安全確認は 60 秒ごと、アプリが待機したままなら 10 分ごとにもう一度実行します。コストの高いキャッシュには長めの `minIdleMs` を設定します。最後のディスポーザーは V8 にガベージコレクションを依頼します。マネージャーは Electron を import しないようにしておくと、フェイクタイマーでユニットテストできます。

修正後に自分の Mac で測りました。メニューバーのみで、何も開いていない状態です。

| プロセス | 修正前 | 修正後 |
|---|---|---|
| メインプロセス | 552 MB | 238 MB |
| GPU プロセス | 187 MB | 52 MB |
| ネットワークサービス | 未計測 | 12 MB |
| 非表示の事前準備ウィンドウ | あるとき 223 MB | 待機中は閉じる |
| **合計(physical footprint)** | **約 1.3 GB** | **約 300 MB** |

共有の Electron コードを重複して数える、アクティビティモニタ方式の合計は、約 1.2〜1.4 GB から約 577 MB に下がりました。減った分の大半は 1 つのバグによるものです。サーバープールが、負荷テストのあとも完全なサーバーインスタンス 9 個をメモリに保持していました。今は待機中のものを最大 4 個までにして、60 秒たったものから破棄します。

整理しすぎた箇所も 1 つありました。レンダラーを解放したせいで、まだ使っていた WebGL コンテキストが落ち、ログが `THREE.WebGLRenderer: Context Lost.` だらけになったんです。それ以降のルールは、ディスポーザーは表示中のもの、動作中のものには触らないこと、そして 3D ビューはコンテキストロストから復帰できるようにすることです。

## 検証したことと、していないこと

- **検証した:** ログイン項目と同じ方法で開発版のアプリを起動しました。macOS は UIElement アプリ(メニューバー専用で Dock アイコンなし)として認識していました。型チェックはクリーンで、ユニットテストもすべて通りました。
- **検証した:** 上のメモリの数値です。メニューバー状態で動作中のアプリを計測しました。
- **当時は実機で未検証:** エディターのウィンドウを開閉して、Dock アイコンが戻って、また消えるところを見ること。この部分は既存のウィンドウ管理コードを再利用しています。
- **私は未検証:** 整理処理で事前準備ウィンドウが閉じられること。私の Mac では事前準備が始まりませんでした。空きメモリが 1.5 GB ないと動かない仕様で、macOS の報告がそれを下回っていたためです。
- **あとから変更した:** `LSUIElement` キーと「先に Dock、次にウィンドウ」という順序は、ログイン時に Dock が一瞬ちらつくのを防ぐためにあとから追加しました。コードは読みましたが、この記事のために個別のテストは実行していません。

## エッジケース

| ケース | 何が起こるか | 対処 |
|---|---|---|
| macOS がログイン項目の引数を落とす | `--menu-bar` がない | `wasOpenedAtLogin && openAtLogin` にフォールバックする |
| メニューバーで動作中に Spotlight からアプリを開く | `activate` が発火する | Dock アイコン、ウィンドウ、フォーカスの順に処理する |
| Dock アイコンが隠れている間にウィンドウが表示される | 他のアプリの後ろに開き、アプリメニューもない | 必ず `runWithDock` を通す |
| 自分の `dock.hide()` が `activate` を引き起こす | ウィンドウがまた開いてしまう | 自分の Dock 変更から約 1.5 秒以内の `activate` は無視する |
| スクリーンショットのオーバーレイウィンドウ | Dock アイコンが出たり消えたりする | 一時的なウィンドウとして印を付け、セッション中は Dock 同期を止める |
| 標準の GNOME でトレイホストがない | 隠れたアプリに触れなくなる | StatusNotifier ホストがなければ、最後のウィンドウを閉じたときに終了する |
| アップデートのインストールでアプリが再起動する | 誰も頼んでいないウィンドウが開いてしまう | 1 回限りのマーカーを書き、その起動をメニューバー起動として扱う |

## トラブルシューティング

| 症状 | 原因 | 対処 |
|---|---|---|
| ログイン後に Dock アイコンが出て、そのまま残る | Dock の同期をウィンドウイベントでしか行っておらず、ログイン起動にはイベントがない | トレイを作った後に Dock 同期を 1 回呼ぶ |
| ログイン時に Dock アイコンが一瞬ちらつく | 通常のアプリは起動時に必ず Dock アイコンが出る | Info.plist に `LSUIElement: true` を設定する |
| ウィンドウが他のアプリの後ろに開く | `LSUIElement` のアプリは、ウィンドウが表示されてもアクティブにならない | 先に Dock アイコン、次にウィンドウ、最後に `app.focus({ steal: true })` |
| Windows でアプリはログイン時に起動するのに、設定のトグルが「オフ」と表示される | `getLoginItemSettings` を同じ `args` なしで呼んでいる | 読み取り時に `{ args: ['--menu-bar'] }` を渡す |
| 待機後に `THREE.WebGLRenderer: Context Lost.` が出る | メモリ整理が動作中のレンダラーを解放した | 表示中・動作中のものはスキップし、コンテキストロストから復帰できるようにする |
| AppImage の Linux アプリがログイン時に起動しない | autostart エントリが一時マウントを指している | `Exec` に `APPIMAGE` 環境変数を使う |

## セキュリティ

- **IPC の送信元を確認します。** ログイン項目を変更する前に行ってください。ログイン時起動のオン・オフを切り替えられるのは、自分のウィンドウのメインフレームだけにします。
- **設定画面ではっきり伝えます。** ウィンドウを閉じてもアプリがメニューバーで動き続けることを書き、トレイメニューには本物の「終了」項目を用意しましょう。
- **バックグラウンドのサーバーも、フォアグラウンドと同じ注意が必要です。** 私のようにログイン時からローカルサーバーを動かすなら、`127.0.0.1` にバインドし、トークンを必須にして、ユーザーが求めていなければデフォルトはオフにしておきます。
- **ユーザーの選択を尊重します。** アップデート後に、ログイン時起動を勝手に再び有効にしないでください。

## AI エージェントを使う場合

- アイドルマネージャーのコードと、フェイクタイマーを使ったユニットテストは、エージェントに任せて大丈夫です。確認しやすいからです。
- Dock とフォーカスの挙動は、実際の Mac で自分で試してください。ログアウトとログイン、Spotlight から開く、最後のウィンドウを閉じる、などです。エージェントは開発ビルドを起動できますが、1 フレームだけの Dock のちらつきは見えません。
- 変更のたびに `app.getAppMetrics()` でメモリを前後で測らせ、印象ではなく数字で報告してもらいましょう。
- ログ出力はデータとして扱ってください。アプリの設定にあるトークンをチャットに貼らないようにしましょう。

## よくある質問

### Electron アプリで Dock アイコンを隠すには?

実行時に `app.dock.hide()` を呼ぶか、Info.plist に `LSUIElement: true` を設定して、そもそも Dock アイコンなしで起動させます。そのうえで、ウィンドウが見えている間だけコードで Dock アイコンを表示します。

### Electron アプリがログイン時に開かれたかどうかは、どう判断しますか?

`--menu-bar` のような引数つきでログイン項目を登録し、`process.argv` を確認します。macOS ではフォールバックとして `app.getLoginItemSettings().wasOpenedAtLogin` も確認してください。

### Dock アイコンを隠したら、ウィンドウが他のアプリの後ろに開くのはなぜですか?

メニューバー専用のアプリは、ウィンドウが表示されてもアクティブになりません。先に Dock アイコンを出し、それを待ってからウィンドウを表示し、`app.focus({ steal: true })` を呼んでください。

### openAsHidden は最近の macOS でも使えますか?

これだけに頼るのはやめましょう。私は渡してはいますが、実際の挙動を支えているのは、起動引数、`wasOpenedAtLogin` のフォールバック、そして `LSUIElement` です。

### Linux で Electron アプリをログイン時に起動するには?

`~/.config/autostart/` に、実行ファイルと起動引数を書いた `.desktop` ファイルを置きます。AppImage の場合は、パスに `APPIMAGE` 環境変数を使ってください。

### メニューバーの Electron アプリは、どれくらいメモリを使うものですか?

私のアプリは、メニューバーで待機中の physical footprint が約 1.3 GB から約 300 MB に下がりました。削減の大半は、Electron 自体をいじったことではなく、短い待機時間のあとに残った処理を解放したことによるものです。

## 次のステップ

アプリの配布には[再開できるマルチ OS 対応の Electron リリースパイプライン](/blogs/electron-release-pipeline-multi-os-resumable)を使い、Homebrew でのインストールは[自前の tap](/blogs/homebrew-cask-tap-mac-app)で用意しましょう。メニューバーアプリでローカルの MCP サーバーを動かすなら、[Electron で MCP サーバーを高速化する方法](/blogs/electron-mcp-server-performance-asynclocalstorage)も読んでみてください。メニューバーの動きを真似した元の Tailscale については、[Tailscale ガイド](/blogs/tailscale-guide)をどうぞ。この記事のアプリは [Subclip](subclip:inline-menu-bar) です。ログイン時から MCP サーバーを待機させておける、デスクトップ向けの動画エディターです。
