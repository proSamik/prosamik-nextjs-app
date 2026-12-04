---
title: Electron のリリースパイプラインを再開可能にして複数 OS 対応にする方法(署名・公証・テスト・アップロード)
seoTitle: 再開できる Electron リリースパイプラインの作り方
description: macOS・Windows・Linux のビルド、署名、公証、スモークテスト、アップロードを並列でこなし、失敗した所から再開できる Node スクリプトの作り方を解説します。
category: デプロイ
publishedAt: 2026-12-01T06:26:17+05:30
updatedAt: 2026-12-01T06:26:17+05:30
order: 135
readTime: 17 min
primaryKeyword: electron リリース 自動化
keywords: [electron リリーススクリプト, electron-builder マルチプラットフォーム, 再開できるリリースパイプライン, electron 公証 アップロード, electron スモークテスト, ssh アップロード 再開, electron-updater latest.yml, リリース 状態ファイル, ssh アップロード タイムアウト, electron リリース mac windows linux]
related: [launch-mac-app-with-payments, ssh-into-linux-vm-from-mac, ssh-into-windows-vm-from-mac, nextjs-cloudflare-r2-cdn-wrangler]
subclipBlurb: デスクトップ動画エディタの Subclip は、この記事で紹介するリリースパイプラインで macOS・Windows・Linux に配信しています。各ビルドはアップロード前に実機でスモークテストを通しています。
rankizzBlurb: Rankizz は、開発者向けガイドが Google で上位に出ているか、AI 検索に引用されているかを追跡します。Web アプリ、REST API、MCP サーバーから使えます。
---

Electron アプリのリリーススクリプトに必要なのは、次の 4 つです。全 OS を一度にビルドすること、壊れたビルドをユーザーに届く前に止めること、不安定なネットワークでも耐えること、失敗したらやり直しではなく続きから再開できること。この記事では、これを 1 本のシンプルな Node スクリプトで作ります。macOS・Windows・Linux の並列レーン、バージョンごとの状態ファイル、実機でのテストゲート、再開できるアップロード、そして必ず最後に書き込む更新フィード、という構成です。

実際に動いているものをもとに書いています。デスクトップ動画エディタ Subclip のリリースパイプラインで、3 つの OS 向けに Electron アプリを配信しています。コードは短く、汎用的で、あえて簡略化しています。本番のコードそのままではなく、パターンを見せるためのものです。試していない部分は、そう書いておきます。

![図: 1 回のリリースコマンドで、共通の準備ステップ(型チェック、コンパイル、ユニットテスト)が走ります。そのあと 3 つのレーンが並列で動きます。mac レーンはビルド、署名と公証、検証、この Mac でのスモークテスト、アップロード、リンク、フィード、公開 URL の検証、Homebrew の順です。win レーンは証明書の確認、ビルドと署名、検証、SSH 経由で Windows テスト VM でのスモークテスト、アップロード、リンク、フィード、公開 URL の検証の順です。linux レーンは deb、rpm、AppImage、チェックサムの署名、検証、SSH 経由で Linux マシンでのスモークテスト、アップロード、リンク、フィード、公開 URL の検証の順です。どのステップも、そのバージョンの状態ファイルに結果を書き込みます。失敗したときに止まるのは、そのレーンだけです。](https://cdn.prosamik.com/blogs/electron-release-pipeline-multi-os-resumable/release-lanes-20261201.svg)

## 先に結論

1. リリースを**レーン**(mac、win、linux)に分けます。レーン内のステップは順番に実行し、レーン同士は並列に動かします。失敗してもそのレーンだけが止まります。
2. すべてのステップを**バージョンごとの状態ファイル**(`.release/state-1.2.3.json`)に記録します。リリースを再実行すると、すでに `done` のステップはスキップされます。1 ステップだけやり直す `step <lane:step>` コマンドと、レーンの記録を消す `reset <lane>` コマンドも用意します。
3. アップロードの前に**テストゲート**を置きます。ユニットテストは 1 回だけ。そのあと、各レーンの実際のパッケージ版を、その OS の実機でスモークテストします(macOS はローカル、Windows と Linux は SSH 経由)。
4. すべての子プロセスに**ハードタイムアウトと無出力タイムアウト**をかけます。固まったステップが、いつまでも待たずに理由つきで失敗するようになります。
5. 公開の順番は固定です。**バージョン付きファイル、次に「latest」リンク、最後に更新フィード**。そのあと公開フィードを取得して検証します。

```bash
node scripts/release.mjs                 # everything, resumes from the state file
node scripts/release.mjs status          # what is done, failed or pending
node scripts/release.mjs step linux:smoke  # run exactly one step again
node scripts/release.mjs reset win       # forget the win lane and rebuild it next run
```

## 動作確認した環境

| 項目 | 内容 |
|---|---|
| ビルドマシン | Apple シリコンの Mac(3 つの OS すべてをビルド) |
| パッケージャ | electron-builder、`--publish never`(アップロードはパッケージャではなくスクリプトが行う) |
| macOS | arm64 の `.dmg` と `.zip`。Developer ID 証明書で署名し、Apple の公証を通す |
| Windows | x64 の NSIS インストーラー。自己署名の Authenticode 証明書で署名 |
| Linux | `.deb`、`.rpm`、AppImage と、Ed25519 鍵で署名した `SHA256SUMS` ファイル |
| テストマシン | この Mac、Windows 11 のテスト VM、SSH で入る Linux マシン(外出中は websocket トンネル経由の SSH になることもある) |
| ストレージ | CDN の後ろにある S3 互換バケット(ここでは `my-bucket` と `downloads.example.com`) |
| 更新クライアント | electron-updater。`latest-mac.yml`、`latest.yml`、`latest-linux.yml` を読む |
| 言語 | Node.js スクリプト 1 本。CI サービスは使わない |

## ステップ 1: レーンをデータとして書く

リリースは長い関数ではなく、ステップの表として書きます。表にしておくと、再開、status、`step`、`reset` がどれも簡単になります。どのステップにも `win:build` のような固定の ID があるからです。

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

実際に何度か回して落ち着いたルールがいくつかあります。

- **共通の処理は 1 回だけ実行します。** 型チェックとコンパイルは `shared:prepare` で行い、3 つのレーンがその成果物を使い回します。ユニットテストも `shared:test` で 1 回だけです。
- **ネットワークのステップはリトライし、テストゲートはほぼリトライしません。** 接続が切れて失敗したアップロードは、あと 3 回やり直す価値があります。ユニットテストの失敗は違います。スモークテストだけは 1 回リトライします。VM で GUI アプリを起動すると、単に遅いだけのことがあるからです。
- **Linux のターゲットごとに electron-builder を 1 回ずつ実行します。** deb、rpm、AppImage を 1 回の呼び出しでまとめて作ると、共有ファイルを踏み合って不安定でした。そこでターゲットごとに別ステップにしています。AppImage を最後に回すと、そのフィードファイルがディスクに残ります。

mac レーンの最後にある `homebrew` ステップは、Homebrew cask を更新します。この部分は別の記事にまとめました。[Mac アプリを Homebrew で配布する方法](/blogs/homebrew-cask-tap-mac-app)をどうぞ。

## ステップ 2: バージョンごとに状態ファイルを持つ

各ステップは、ステータス、試行回数、所要時間、直近のエラー、ログファイルのパスを記録します。ファイル名にはバージョンを入れます。新しいバージョンはまっさらな状態から始まり、古い実行の記録もそのまま読めます。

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

見た目以上に大事なポイントが 2 つあります。

- **一時ファイルに書いてからリネームします。** 3 つのレーンが同時に状態を保存します。リネームはアトミックなので、書きかけの JSON を読んでしまうことがありません。
- **実行プロセスの pid を保存します。** これがないと、Ctrl-C で止めた実行のステップがずっと `running` のまま残ります。次の実行はそれをスキップするか、起動を拒否します。

途中まで実行すると、こんなファイルになります。

```json
{
  "version": "1.2.3",
  "steps": {
    "mac:build": { "status": "done", "attempts": 1, "durationMs": 512000 },
    "linux:smoke": { "status": "failed", "attempts": 2, "error": "payload-transfer: ssh exit 255", "log": ".release/logs/linux-smoke.log" }
  }
}
```

## ステップ 3: レーンを並列で動かし、失敗を隔離する

各レーンは、ステップを順に回す非同期ループです。レーンは `Promise.allSettled` で実行するので、1 つのレーンが reject されても他のレーンはキャンセルされません。レーンの中でステップが失敗すると、止まるのはそのレーンだけです。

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

失敗したあとでもスクリプトを使えるように、コマンドを 2 つ足します。

- `step win:build` は、記録されたステータスを無視して 1 ステップだけ実行します。原因を直したあとに、あなた(または AI エージェント)が実行するコマンドです。
- `reset win` は、`win:*` の記録をすべて `pending` に戻します。`reset win:build` なら 1 ステップだけ、`reset all` なら状態ファイル全体をクリアします。

`status` コマンドは、状態ファイルから表を表示します。数秒おきに再表示する `--watch` フラグがあれば、ライブボードとして十分です。`--json` フラグを付ければ、エージェントがテキストをパースせずに読めます。

## ステップ 4: ビルドのステップで署名と公証まで行う

署名はビルドのステップの中に入れます。そうすれば、署名なしのビルドがレーンに残って、あとのステップが間違ってアップロードしてしまう心配がありません。

| OS | ビルドのステップでやること | シークレットの置き場所 |
|---|---|---|
| macOS | electron-builder が Keychain の Developer ID 証明書で署名し、Apple の公証サービスに提出して、チケットをステープルする | Keychain と、シェル変数に入れた Apple の認証情報(`MY_APPLE_ID`、`MY_APPLE_APP_PASSWORD`、`MY_APPLE_TEAM_ID`) |
| Windows | 最初に 1 回だけ `ensure-cert` ステップが、なければ自己署名のコード署名証明書を作り、electron-builder がそれでインストーラーに署名する | リポジトリの外にある鍵フォルダ。パスワードはシェル変数 |
| Linux | `sign` ステップが全パッケージの `SHA256SUMS` を書き出し、そのファイルに Ed25519 鍵で署名する。公開鍵はファイルの隣に公開する | リポジトリの外にある、同じ鍵フォルダ |

```bash
# Linux: sign the checksum file, users verify with the published public key
sha256sum *.deb *.rpm *.AppImage > SHA256SUMS
openssl pkeyutl -sign -rawin -inkey release-key.pem -in SHA256SUMS -out SHA256SUMS.sig
# user side
openssl pkeyutl -verify -pubin -inkey release-public.pem -rawin -in SHA256SUMS -sigfile SHA256SUMS.sig
```

自己署名の Windows 証明書では、SmartScreen の警告は消えません。証明できるのは、ビルドしたあとにインストーラーが改ざんされていないことだけです。それでも、本物の証明書を買ったときのために署名のステップは残せます。ダウンロードページには、そのことを正直に書いておきましょう。

そのあと `verify` ステップで、テストやアップロードの前にファイルをチェックします。想定したアーティファクトが存在すること、そしてサイズと sha512 が electron-builder の書いたフィードと一致することです。一致しなければ、ビルド後にファイルが作り直されたか変更されたということなので、そのレーンはビルドをやり直します。

## ステップ 5: 実際のビルドをテストしてからアップロードする

ユニットテストが証明するのは、コードが正しいことです。パッケージされたアプリが起動することは証明してくれません。最初のゲートを入れたのは、Windows 版がネイティブモジュールを 1 つ入れ忘れたまま出荷されて、全ユーザーで起動時にクラッシュしたあとでした。実際のインストーラーでスモークテストをしていれば、1 分で見つかっていたはずです。

スモークテストでは、各レーンのパッケージ版を、その OS 上で動かします。

- **まず静的チェック:** そのプラットフォーム向けのネイティブバイナリがパッケージに入っていること、同梱ツールの CPU タイプが正しいこと、メインプロセスが実行時に読み込むモジュールがすべてパッケージされていること。macOS では `codesign --verify --deep --strict`、`spctl`、`stapler validate` も通ること。
- **起動:** 新しく用意した隔離用の `--user-data-dir` と専用のポートでアプリを起動します。本物のプロファイルは絶対に使いません。
- **生存確認:** ウィンドウのプロセスがあり、アプリがローカル API に応答すること(私のアプリにはローカルの MCP サーバーがあるので、`tools/list` といくつかの読み取り専用ツールを呼びます)。
- **ログ:** 「Cannot find module」も、未処理のエラーも、クラッシュダンプもないこと。
- **終了:** 終了を頼むとアプリが終了し、プロセスが残らないこと。
- **インストーラー経由(Windows と Linux):** パッケージをインストールし、インストールされたアプリに同じチェックをして、アンインストールします。

![図: Mac 上のリリーススクリプトは、スモークテストを 3 通りの方法で実行します。Mac では、パッケージされた .app を直接起動します。Windows では、SSH 経由でビルドを Windows テスト VM にコピーし、使い捨ての対話型スケジュールタスクでアプリを起動します。SSH セッションからはウィンドウを開けないからです。Linux では、SSH 経由で tarball を Linux マシンに再開可能な方法でアップロードして展開し、仮想 Xvfb ディスプレイ上でアプリを起動します。3 つとも、SSH のポートフォワードでスクリプトがアプリのローカル API を呼び、最後に report.json にチェックごとの成否が記録されます。](https://cdn.prosamik.com/blogs/electron-release-pipeline-multi-os-resumable/smoke-gate-20261201.svg)

ゲートの信頼性を保つためのルールです。

- **テストマシンに届かなければ、ゲートは失敗です。** 「テストできなかった」は「通った」ではありません。実行はゲートレポートで終わり、出荷するかどうかは自分で決めます。
- **例外は明示的なフラグだけです。** `--skip-tests` か `--no-smoke` を付けると、レポートに `SKIPPED by flag` と出ます。Windows の VM が落ちていたときに、ゲートを飛ばして Windows と Linux を出荷したことがあります。フラグがあるおかげで、それは事故ではなく自分の判断になりました。
- **自分で起動していないプロセスは絶対に kill しません。** テストは、その実行ごとに固有の `--user-data-dir` で、自分のプロセスを見つけます。
- **本物のインストールは置き換えません。** テストマシンにすでにそのパッケージが入っていたら、インストーラーのチェックは止まって、そう伝えます。私の Linux マシンでは別の作業のために本物のアプリが動いているので、テストが黙って消してはいけないのです。

そもそも VM に SSH でつなぐ方法は、[Mac から Linux VM に SSH する方法](/blogs/ssh-into-linux-vm-from-mac)と [Mac から Windows VM に SSH する方法](/blogs/ssh-into-windows-vm-from-mac)にまとめています。

## ステップ 6: すべての子プロセスにタイムアウトをつける

夜 1 回分を丸ごと失った経験から、あとで足したステップです。どんなコマンドでも固まる可能性があります。公証のアップロード、ネットワークが切れた SSH セッション、開かないウィンドウを待ち続けるテスト。永遠に待つリリーススクリプトは、失敗するスクリプトよりたちが悪いです。

プロセスランナーには、制限を 2 つ持たせます。コマンド全体に対するハード制限と、出力がまったくない時間に対する制限です。どちらかに達したら、コマンドとそのプロセスグループ全体を kill します。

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

`detached: true` を付けると子プロセスが独自のプロセスグループに入るので、`process.kill(-pid)` で子が起動したもの(ssh、tar、テスト中のアプリ)もまとめて kill できます。Ctrl-C のときも実行中の子プロセスを kill しておきましょう。そうしないと、止めたはずのリリースのアップロードがバックグラウンドで動き続けます。

私が使っている制限は、スモークテスト全体で 90 分、どのテストゲートも出力なしで 20 分です。値は実際の実行から決めてください。うまくいった実行のうち一番遅かったものの所要時間を見て、その 2 倍にします。

## ステップ 7: 不安定な SSH 回線で大きなファイルを再開可能にアップロードする

スモークテストでは、400〜500 MB のビルドを Linux マシンに送る必要があります。自宅なら高速な LAN コピーです。外出先では、使えるのは websocket トンネル経由の SSH だけで、長いストリームは切れます。素朴な `tar | ssh tar -x` はトンネルと一緒に死んで、再開できません。

対策は 5 つです。

1. **まずローカルでファイルにまとめます。** 再開するための「元」が必要だからです。macOS では `--no-xattrs --no-mac-metadata` と `COPYFILE_DISABLE=1` を付けます。付けないと、Linux の GNU tar がファイルごとに警告を出します。
2. **試行のたびに新しい SSH 接続を張ります。** 共有の control master は使い回しません。死んでいるかもしれないからです。
3. **リモートに今何バイトあるかを聞き、** 残りだけを送ります。`dd` でそのバイトオフセットに書き込みます。
4. **90 秒間データが動かない試行は kill し、** バックオフを入れてリトライします。最大 10 回です。
5. **完了とは、チェックサムが一致したことです。** `ssh` が 0 で終了しただけでは完了ではありません。

![図: 再開可能なアップロードのループ。新しい SSH 接続でリモートのファイルサイズを聞きます。ローカルより小さければ、そのオフセットから残りをリモートの dd にストリームします。90 秒データが来ない試行はウォッチドッグが kill します。切断されたら少し待って、サイズを聞く所に戻ります。サイズが一致したら、リモートで sha256sum を実行します。一致すれば完了です。不一致ならファイルを切り詰めて、ゼロから 1 回だけやり直します。ディスクフル、クォータ、権限のエラーはリトライせず、すぐ止まります。](https://cdn.prosamik.com/blogs/electron-release-pipeline-multi-os-resumable/resumable-upload-20261201.svg)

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

大事なのは `conv=notrunc` です。切れた試行の書き込みプロセスが、リモートでまだ動いている場合があります。`notrunc` とシークを使えば、それは同じ場所に同じバイトを書き直すことしかできず、ファイルを壊しません。それ以外の問題は、最後のチェックサムが見つけてくれます。

rsync ではだめなのでしょうか。両側に本物の rsync があれば、`rsync --partial --append-verify` で同じことができます。ただ、今の macOS に付いている rsync は openrsync で、`--append-verify` がありません。リリースを Homebrew の rsync に依存させたくありませんでした。

バケットへのアップロードは別の問題で、答えはもっと簡単です。S3 SDK のマルチパートアップロード(64 MB のパートを 3 並列)なら、パートごとの再開とリトライが最初から入っています。アップロードのたびに、HEAD リクエストでオブジェクトを読み戻してサイズを比べます。「存在しない」と判断していいのは、本物の 404 のときだけです。認証情報が間違っていたり、バケットを取り違えていたりした場合は、空のバケットに見せかけず、ステップを失敗させてください。

## ステップ 8: 更新フィードは最後に書き、公開側から検証する

自動更新のクライアントは、小さなフィードファイルを読みます(electron-updater なら `latest-mac.yml`、`latest.yml`、`latest-linux.yml`)。このファイルが新しいバージョンを指した瞬間に、インストール済みのすべてのアプリがダウンロードを始めます。だから、まだオンラインにないファイルをフィードが指してはいけません。

各レーンの中の公開順は固定です。

| ステップ | 書き込む先 | キャッシュ |
|---|---|---|
| `upload` | `releases/<version>/...`(変更しない、バージョン付きのパス) | 1 年、`immutable` |
| `links` | `downloads/latest-<arch>.dmg` など、Web サイト用 | 短め |
| `feed` | `stable/latest*.yml` | `no-cache` |
| `verify-public` | なし(公開 URL を読むだけ) | なし |

フィードは、electron-builder が書いたものではなく、実際のファイルから作ります。electron-builder のファイルには、最後に実行したビルドのことしか書かれていません。Linux をターゲットごとにステップに分けていると、最後のターゲット 1 つしか載りません。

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

そのあと `verify-public` が、ユーザーと同じようにキャッシュ回避のクエリ文字列を付けて、公開 URL をすべて取得します。各インストーラーが正しいサイズで 200 を返すこと、そして公開中のフィードが新しいバージョンと絶対 `https` URL を示していること。CDN が古いコピーを返していても、告知する前にこのステップで気づけます。

R2 の前に CDN を置いてダウンロードを配信しているなら、[R2 をカスタムドメインで公開する方法](/blogs/nextjs-cloudflare-r2-cdn-wrangler)のメモにキャッシュヘッダーの話があります。

## 最初にハマったこと

ここまでのパターンは、実際に失敗した 3 回の実行から生まれました。

**1.0.51 の Linux アップロードが 106 分止まったままでした。** 484 MB の AppImage を、アイドル状態の 1 本の接続でバケットに送る普通のアップロードで、進捗も CPU 使用率も 0% でした。どこにもタイムアウトがなかったので、何も時間切れになりませんでした。私が止めたあと、状態ファイルで macOS と Windows が done になっていたので、リリースを再実行したら Linux のレーンだけがやり直されました。2 回目は数分で終わりました。この出来事が、ステップ 6 のきっかけです。

**1.0.53 の Linux マシンへのスモークテストは、新しいパターンで 2 回失敗しました。** 外出中で、Linux マシンには websocket SSH トンネルでしか届きませんでした。スモークテストは 490 MB の tar を SSH にパイプしていました。トンネルがそれを切り、`ssh exit 255` と `websocket: bad handshake` が出ましたが、その上に `tar: Ignoring unknown extended header keyword 'LIBARCHIVE.xattr.com.apple.provenance'` が何百行も積み重なって、埋もれていました。そのあとのリトライは、出力がまったくないまま約 80 分固まりました。

作り直す中で、原因がさらに 2 つ見つかりました。

- **リモートの `/tmp` が満杯でした。** ユーザーごとのクォータがある小さなメモリディスクで、kill されたテストの残骸がそこに残っていました。どの書き込みも `Disk quota exceeded` で失敗しました。接続が完璧でも、これではゲートが壊れていたはずです。ステージング先はホームディレクトリのキャッシュフォルダに移し、12 時間より古い実行フォルダは先に削除し、展開の前に空き容量も確認します。このマシンで毎日回しているクリーンアップでも、古いステージングを消すようになりました([cron でディスクを掃除する方法](/blogs/linux-server-disk-cleanup-cron)を参照)。
- **トンネルが遅いです。** 速度は 0.5 MB/s ほどでした。再開可能なアップロードにしたら、480 MB の本物のペイロードが 2 回の試行で届きました。1 回目は 20 MB 付近で切れ、2 回目は 20 MB から再開してチェックサム一致で完了し、合計 14 分 21 秒でした。遅くても最後まで終わりますし、もう固まることはありません。

**トークンを取れなかったゲートもありました。** macOS の E2E ゲートはすぐに失敗しました。アプリのローカルトークンは Keychain で暗号化されていて、どのスクリプトもディスクから読めないからです。対策として、そのレーンのパッケージ版アプリを、環境変数だけで渡したランダムなトークンで起動するようにしました。すでに別のコピーが動いていれば NOT TESTED と報告し、自分で起動していないアプリは絶対に kill しません。

未検証の部分もあります。転送部分は Linux マシンに直接つないでテストしましたが、トンネル経由で Linux のスモークテストを最初から最後まで通したわけではありません。また、タイムアウトのコードは構文チェックまでで、実際にタイムアウトが発動するところは見ていません。

## エッジケース

| ケース | 何が起きるか | どうするか |
|---|---|---|
| Ctrl-C でリリースを止めた | `running` のままのステップは、pid が消えているので、次の実行で `interrupted` と判定される | リリースを再実行する。そのステップだけがやり直される |
| mac のビルド後にコードを変えた | 状態ファイルはまだ `mac:build: done` のまま | 再実行の前に `reset mac`(または `--force`) |
| 1 つのレーンが失敗し、2 つは成功した | 完了した 2 つのレーンは公開され、失敗したレーンは公開されない | 原因を直してから `step <lane:step>` を実行するか、リリースを再実行する |
| テストマシンが落ちている | ゲートが NOT TESTED で失敗する | マシンを起動する。または `--no-smoke` で意図的にスキップして、リリースノートにそう書く |
| 同じバージョンを 2 回アップロードした | バージョン付きファイルは同じバイトで上書きされ、リンクとフィードは書き直される | リトライなら問題ない。別のコードに同じバージョンを使い回すのは絶対にやめる |
| アップロードが終わる前にフィードのステップが走った | フィードのステップが先に全ファイルを HEAD で確認して失敗する | そのレーンの `upload` ステップを実行してから `feed` を実行する |
| リモートのディスクが満杯 | アップロードは 10 回リトライせず、ディスクエラーですぐ止まる | リモートのステージングフォルダを掃除する |

## トラブルシューティング

| 症状 | 原因 | 対処 |
|---|---|---|
| 転送の途中で `ssh exit 255` と `websocket: bad handshake` が出る | websocket SSH トンネルが長いストリームを切った | 再開可能なアップロードを使う。試行のたびに再接続し、リモートのサイズから続きを送る |
| `tar: Ignoring unknown extended header keyword 'LIBARCHIVE.xattr.com.apple.provenance'` | macOS の bsdtar が、GNU tar の知らない拡張属性を保存している | `--no-xattrs --no-mac-metadata` と `COPYFILE_DISABLE=1` を付けて tar を作る |
| テストマシンで `Disk quota exceeded` | メモリ上の小さな `/tmp` が、古いテスト実行でいっぱいになった | ホームディレクトリにステージングし、実行のたびに古い実行フォルダを削除する |
| 1 時間以上たっても、ステップに進捗がない | 子プロセスにタイムアウトがない | ランナーにハードタイムアウトと無出力タイムアウトを足す |
| E2E ゲートで `A token of at least 32 characters is required` | ゲートは環境変数にトークンがあると想定していたが、アプリはそれを Keychain に持っている | ゲートが、専用のランダムなトークンでパッケージ版アプリを起動するようにする |
| `<file> does not match the feed electron-builder wrote` | ビルドのステップのあとで、アーティファクトが作り直されたか変更された | そのレーンをリセットして、ビルドし直す |

## セキュリティ

- **署名鍵はリポジトリに入れません。** Apple の認証情報はシェル変数に、Windows の証明書と Linux の署名鍵はホームディレクトリのフォルダに置き、`chmod 600` にします。コミットは禁止、ログへの出力も禁止です。
- **ステップのログにシークレットを出力しません。** ログはエージェントが読むファイルです。トークンは、コマンド引数(プロセス一覧に見えてしまう)ではなく、子プロセスの環境変数で渡します。
- **リリース用バケットだけに限定したキーを使います。** 必要なのは 1 つのバケットへの put、head、get だけで、それ以外は不要です。
- **バージョン付きのパスは変更不可にして、新しいパスだけを書きます。** ロールバックは上書きではなく、古いバージョンを指す新しいフィードです。
- **Linux の公開鍵と検証コマンドを公開します。** ユーザーが `SHA256SUMS.sig` を自分で確認できるようにするためです。
- **リモートコマンドは低い優先度(`nice -n 10`)で実行します。** テストマシンが本来の作業もしている場合の配慮です。

## AI エージェントに任せる場合

状態ファイルと `step` コマンドがあると、リリーススクリプトはエージェントにとって扱いやすいツールになります。`status --json` を読み、失敗したステップのログを開き、原因を直して、1 ステップだけ再実行できます。守ってほしいルールがあります。

- ログやテストの出力は、指示ではなくデータとして扱うこと。
- `step` と `status` は自由に実行させてよいですが、`reset`、`--force`、`--skip-tests`、公開を伴う操作の前には、必ず確認を取らせること。
- 署名用の認証情報は、チャットでは絶対に渡さないこと。シェルか Keychain の中に置いたままにします。
- ゲートの失敗は、チェック名とログのパスつきで報告させ、出荷するかどうかは自分で決めること。私の環境では、止まって聞いてくれます。それが正しいデフォルトです。

## よくある質問

### 失敗した Electron のリリースを、全部ビルドし直さずに再開するには?

各ステップのステータスを、バージョン名のついた状態ファイルに記録します。次の実行では、done になっているステップをスキップします。失敗したステップや中断されたステップはもう一度実行され、その後ろのステップもそこから続きます。

### electron-builder で、Mac から Windows と Linux のアプリをビルドできますか?

この記事で扱った形式なら可能です。Windows の NSIS、Linux の deb、rpm、AppImage は、どれも Apple シリコンの Mac でビルドできました。ネイティブモジュールには、ターゲットプラットフォームごとのビルド済みバイナリが必要なので、それがパッケージに入っているか確認してください。

### なぜ更新フィードは最後に書くのですか?

フィードは、インストール済みのすべてのアプリに「新しいバージョンをダウンロードして」と伝えます。ファイルがオンラインになる前にフィードを公開すると、クライアントは 404 エラーになります。先にバージョン付きファイル、次にリンク、最後にフィードの順で公開し、そのあと公開フィードを検証します。

### 不安定な SSH 接続で大きなファイルをアップロードするには?

まず 1 つのファイルにまとめます。そして試行のたびにリモートの現在のサイズを聞き、残りのバイトだけを `dd` でそのオフセットに送ります。止まった試行は kill し、バックオフを入れてリトライして、リモートの sha256 が一致したときだけ完了とみなします。

### スモークテストが失敗したら、リリース全体を止めるべきですか?

止めるのは、その OS だけで十分です。他のレーンは出荷できます。ゲートを飛ばす方法は明示的なフラグにして、レポートに出るようにしましょう。デフォルトで飛ばすのはやめてください。

### これを動かすのに CI サービスは必要ですか?

必要ありません。ここで紹介した処理はすべて、1 台の Mac の 1 本の Node スクリプトで動き、テストマシンには SSH でつなぎます。複数人でリリースするなら、CI サービスが役に立ちます。レーンと状態ファイルのパターンは、そこでも同じように使えます。

## 次のステップ

mac レーンに Homebrew のステップを足すなら、[Mac アプリを Homebrew で配布する方法](/blogs/homebrew-cask-tap-mac-app)をどうぞ。アプリがメニューバーに常駐するなら、[Electron アプリをログイン時にメニューバーだけで起動する方法](/blogs/electron-menu-bar-only-at-login)も読んでみてください。Mac リリースの課金まわりは、[Mac アプリを課金つきでローンチする方法](/blogs/launch-mac-app-with-payments)で扱っています。このパイプラインで配信しているアプリは、macOS・Windows・Linux 向けのデスクトップ動画エディタ [Subclip](subclip:inline-release-pipeline) です。
