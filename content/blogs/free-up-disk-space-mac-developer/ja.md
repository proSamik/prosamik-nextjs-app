---
title: iOS と Electron の開発に使う Mac で空き容量を増やすベストな方法
seoTitle: iOS と Electron 開発の Mac で空き容量を増やすベストな方法
description: まず du で測り、Xcode、SwiftPM、Gradle、npm、Electron のキャッシュを安全に削除します。空き容量が 28 GB から 51 GB に増えた実際の掃除の数字を紹介します。
category: 開発ツール
publishedAt: 2026-12-12T11:00:00+05:30
updatedAt: 2026-12-12T11:00:00+05:30
order: 173
readTime: 15 min
primaryKeyword: Mac 開発者 空き容量 増やす
keywords: [Mac 開発者 空き容量 増やす, Xcode DerivedData 削除, SwiftPM キャッシュ サイズ, Gradle キャッシュ 削除 Mac, npm cache clean Mac, Electron アプリ Service Worker キャッシュ, ShipIt キャッシュ Mac, CoreDevice フォルダ Mac, Mac スワップファイル System Volumes VM, Mac 空き容量 変わる]
related: [macos-terminal-commands-for-developers, linux-server-disk-cleanup-cron, colima-docker-mac-build-nextjs-images, test-iphone-app-from-mac-debug-api-devicectl]
subclipBlurb: Subclip は macOS アプリのある AI 動画エディタです。画面収録やレンダリングは大きいので、掃除の前にプロジェクトのキャッシュの場所を知っておく価値があります。
rankizzBlurb: Rankizz は開発者向けのガイドが Google で順位を取れているか、AI 検索に引用されているかを追跡します。Web アプリ、REST API、MCP サーバーがあります。
---

開発に使う Mac の空き容量を増やすいちばんの方法は、まず `du` で測り、ツールが勝手に作り直すキャッシュだけを消すことです。Xcode の DerivedData、SwiftPM、Gradle、npm のキャッシュ、ブラウザのキャッシュ、アップデーターがダウンロードしたまま残したもの、そして一部の Electron アプリが抱えている大きな Service Worker のキャッシュです。私の 460 GB の MacBook Air では、書類やプロジェクトには一切触れずに、1 回の掃除で空き容量が約 28 GB から約 51 GB に増えました。

この記事では、消したものを実際のサイズとともに挙げ、消さなかったものとその理由(`~/Library/Developer/CoreDevice` は 8.7 GB あり、デバイスのデータを持っています)、消す前に測るコマンド、何が安全かの表、デフォルトでドライランになる小さなスクリプトを紹介します。何も消していないのに空き容量が動き続ける理由、つまり `/System/Volumes/VM` のスワップファイルについても説明します。私はこの Mac で iOS、Mac、Android、Electron のアプリを作っていて、その中には自作のオープンソースの [Mirror Howl](https://github.com/proSamik/mirror-howl) と [Panda Stream](https://github.com/proSamik/panda-stream) もあります。なので、ここに出てくるキャッシュはすべて実際のプロジェクトから生まれたものです。スクリーンショット、機能、すべてのダウンロードは [Mirror Howl](/projects/mirror-howl) と [Panda Stream](/projects/panda-stream) のプロジェクトページにまとめてあります。

![図:460 GB の MacBook Air で消したもの。空き 28 GB から空き 51 GB へ。Electron の動画エディタのデータ 14 GB(うち 8.7 GB が Service Worker のキャッシュ)、古いエージェントの作業用フォルダが数 GB、Xcode の DerivedData 2.4〜4.9 GB、アップデーターの ShipIt キャッシュ 2.0 GB、Gradle のキャッシュ 1.2〜1.4 GB、ブラウザのキャッシュ(Comet 1.2 GB、Google 0.9 GB)、SwiftPM のキャッシュ 1.1 GB、npm のキャッシュ 1.0 GB。触らなかったもの:CoreDevice 8.7 GB と自分の書類。消すフォルダではないもの:/System/Volumes/VM のスワップ。ここでは約 9〜13 GB あり、空き容量を上下させます。](https://cdn.prosamik.com/blogs/free-up-disk-space-mac-developer/where-the-space-went-20261212.webp)

## 結論から

1. **測る:** `du -hd1 ~/Library | sort -rh | head` と、下に挙げるフォルダに対する `du -sh` です。
2. **キャッシュの持ち主のアプリを終了します**(Xcode、Android Studio、ブラウザ、Electron アプリ)。
3. **作り直せるキャッシュを消します:**

```bash
rm -rf ~/Library/Developer/Xcode/DerivedData
rm -rf ~/Library/Caches/org.swift.swiftpm
rm -rf ~/.gradle/caches
npm cache clean --force
```

4. **大きなアプリのデータは消す前に確認します:** `du -sh ~/Library/Application\ Support/*/Service\ Worker`。Electron アプリのデータを消すと、サインアウトされたり、ローカルのモデルが消えたりすることがあります。
5. **消してはいけないもの:** `~/Library/Developer/CoreDevice`、`/System/Volumes/VM`、書類フォルダの中身すべて。
6. **もう一度測ります。** `df -h /System/Volumes/Data` を使い、空き容量はスワップで動くことを覚えておきます。

## 使った Mac

| 項目 | 値 |
|---|---|
| Mac | MacBook Air (M2、メモリ 24 GB)、460 GB のディスク(494.4 GB の APFS コンテナ) |
| macOS | 27.2.1 |
| ツール | Xcode 27.2、Node 26.13.0、npm 11.20.0、Android SDK と Gradle、pnpm |
| プロジェクト | iOS、iPadOS、Mac のアプリ(Swift)、Android(Gradle)、Electron と Next.js |
| プレースホルダー | ホームフォルダの名前は `<user>`、ID は `<uuid>` |

## ステップ 1:消す前に測る

まず Data ボリューム全体を見ます。macOS では自分のファイルは `/System/Volumes/Data` にあるので、見るべきはこの行です。

```bash
df -h / /System/Volumes/Data /System/Volumes/VM
```

```text
Filesystem        Size    Used   Avail Capacity iused ifree %iused  Mounted on
/dev/disk3s1s1   460Gi    13Gi    49Gi    21%    487k  509M    0%   /
/dev/disk3s5     460Gi   340Gi    49Gi    88%    2.8M  509M    1%   /System/Volumes/Data
/dev/disk3s6     460Gi    10Gi    49Gi    18%      10  509M    0%   /System/Volumes/VM
```

すべてのボリュームが 1 つの APFS コンテナを共有しているので、どれも同じ `Avail` になります。単位に注意してください。`df -h` は GiB(`Gi`)、Finder と `diskutil` は GB を使います。同じ時点で `diskutil` はこう言っていました。

```bash
diskutil info / | grep "Container Free"
```

```text
   Container Free Space:      52.5 GB (52476792832 Bytes) (exactly 102493736 512-Byte-Units)
```

52.5 GB と 49 GiB は同じ容量です。2 つのツールが「食い違う」いちばんよくある理由は、この 2 つの単位を混ぜることです。

次に、容量がどこにあるか探します。たいてい `~/Library` がいちばんの驚きです。

```bash
du -hd1 ~/Library 2>/dev/null | sort -rh | head -8
```

```text
 35G	/Users/<user>/Library
 19G	/Users/<user>/Library/Application Support
8.7G	/Users/<user>/Library/Developer
3.0G	/Users/<user>/Library/pnpm
1.6G	/Users/<user>/Library/Caches
949M	/Users/<user>/Library/Arduino15
832M	/Users/<user>/Library/Python
571M	/Users/<user>/Library/Android
```

そして Application Support の中の大きなアプリです。

```bash
du -sh ~/Library/Application\ Support/* 2>/dev/null | sort -rh | head -8
```

```text
2.8G	/Users/<user>/Library/Application Support/Comet
2.4G	/Users/<user>/Library/Application Support/Microsoft
2.1G	/Users/<user>/Library/Application Support/Claude
1.8G	/Users/<user>/Library/Application Support/Cursor
1.6G	/Users/<user>/Library/Application Support/Google
1.4G	/Users/<user>/Library/Application Support/com.imobie.FocuSee
895M	/Users/<user>/Library/Application Support/Figma
643M	/Users/<user>/Library/Application Support/JetBrains
```

これらの出力は掃除のあとのものなので、残っているものが表示されています。掃除の前は、Electron の動画エディタのフォルダが 14 GB でこの一覧のトップでした。

## 消したものと、空いた容量

| 何 | パス | サイズ | 戻ってくる? |
|---|---|---|---|
| Electron の動画エディタのアプリデータ | `~/Library/Application Support/<app>` | 14 GB(うち 8.7 GB が Service Worker のキャッシュ、ほかにローカルの音声モデル) | 一部。下の注意を参照 |
| 古いエージェントの作業用フォルダ | AI コーディングエージェントが残した一時フォルダ | 数 GB | エージェントが新しく作れば |
| Xcode の DerivedData | `~/Library/Developer/Xcode/DerivedData` | 2.4〜4.9 GB(2 回の確認の間に増えた) | はい、次のビルドで |
| アプリのアップデーターの ShipIt キャッシュ | `~/Library/Caches/<bundle-id>.ShipIt` | 2.0 GB | 次のアップデートのときだけ |
| Gradle のキャッシュ | `~/.gradle/caches` | 1.2〜1.4 GB | はい、次の Android のビルドで |
| Comet ブラウザのキャッシュ | `~/Library/Caches/Comet` | 1.2 GB | はい、ブラウズするうちに |
| SwiftPM のキャッシュ | `~/Library/Caches/org.swift.swiftpm` | 1.1 GB | はい、次のパッケージの解決で |
| npm のキャッシュ | `~/.npm/_cacache` | 1.0 GB | はい、次のインストールで |
| Google のキャッシュ | `~/Library/Caches/Google` | 0.9 GB | はい |

空き容量は約 28 GB から約 51 GB になりました。2 つの数字は同じ `df` のコマンドで読みましたが、スワップ(後述)で結果が数 GB 動くので、目安として扱ってください。

### キャッシュは戻ってくる、しかも速く

その日の朝のうちに、同じフォルダをもう一度測りました。

```text
282M	~/Library/Developer/Xcode/DerivedData
1.1G	~/Library/Caches/org.swift.swiftpm
201M	~/.npm/_cacache
 19M	~/Library/Caches/Google
 34M	~/Library/Caches/Comet
159M	~/.gradle
```

SwiftPM のキャッシュは 1 回パッケージを解決しただけで 1.1 GB に戻り、npm のキャッシュは、ほかのビルドが動いていたので、2 回の確認の間の 20 分で 201 MB から 513 MB になりました。それで問題ありません。また溜まるキャッシュは、ちゃんと仕事をしているということです。定期的にではなく、容量が必要になったときに掃除しましょう。

## ステップ 2:消しても安全な開発用のキャッシュ

### Xcode の DerivedData

開いたことのあるすべてのプロジェクトのビルド成果物、インデックス、ログです。Xcode が作り直すので、各プロジェクトの次のビルドはクリーンビルドになり、時間がかかります。

```bash
du -sh ~/Library/Developer/Xcode/DerivedData
rm -rf ~/Library/Developer/Xcode/DerivedData
```

先に Xcode を終了してください。でないと、消している最中にもフォルダに書き込み続けます。

### SwiftPM のキャッシュ

すべてのプロジェクトで共有する、ダウンロード済みのパッケージのリポジトリと成果物です。

```bash
du -sh ~/Library/Caches/org.swift.swiftpm
swift package purge-cache        # or: rm -rf ~/Library/Caches/org.swift.swiftpm
```

次の解決でパッケージを再ダウンロードするので、回線の良いときにやりましょう。

### Gradle のキャッシュ

Android プロジェクトの、ダウンロード済みの依存関係、変換済みの成果物、ビルドキャッシュです。

```bash
du -sh ~/.gradle/caches
rm -rf ~/.gradle/caches
```

先に動いているデーモンを止めてください(プロジェクトで `./gradlew --stop`)。Gradle のディストリビューションを再ダウンロードしたくないなら、`~/.gradle/wrapper` は残します。これは `caches` とは別です。

### npm、pnpm、Python のキャッシュ

```bash
du -sh ~/.npm/_cacache ~/Library/pnpm ~/.cache/* 2>/dev/null
npm cache clean --force
pnpm store prune                 # removes packages no project references
```

私の Mac では `~/Library/pnpm` が 3.0 GB あり、`~/.cache` には Hugging Face のモデルが 691 MB、uv のパッケージが 438 MB ありました。Hugging Face のフォルダにはダウンロードしたモデルが入っています。消すと再ダウンロードになるので、先に何が使っているか確認してください。

### ブラウザのキャッシュ

`~/Library/Caches/Comet` と `~/Library/Caches/Google`(Chrome)はネットワークのキャッシュです。ブラウザを終了してからキャッシュのフォルダを消すか、ブラウザ自身の「キャッシュされた画像とファイル」の削除を使います。Application Support にあるブラウザのフォルダは消さないでください。それはプロファイルで、サインイン、履歴、拡張機能が入っています。

### アップデーターの ShipIt キャッシュ

Squirrel フレームワークで自分を更新するアプリ(多くの Electron アプリ)は、新しいバージョンを `~/Library/Caches/<bundle-id>.ShipIt` にダウンロードします。失敗した、あるいは終わったアップデートが、そこに 2 GB のコピーを残すことがあります。私のものは、今はアプリごとに数 KB まで減っています。

```bash
du -sh ~/Library/Caches/*ShipIt*
```

```text
8.0K	/Users/<user>/Library/Caches/com.anthropic.claudefordesktop.ShipIt
4.0K	/Users/<user>/Library/Caches/com.figma.Desktop.ShipIt
```

大きいものがあれば、そのアプリを終了してフォルダを消します。まだアップデートが必要なら、アプリが再ダウンロードします。

### シミュレータのランタイム(実機でテストしているなら)

私は実機の iPhone と iPad でテストしていますが、Xcode にはシミュレータのランタイムが 3 つ入ったままでした。

```bash
xcrun simctl runtime list
```

```text
== Disk Images ==
-- iOS --
iOS 27.2 (24B8117) - <uuid> (Ready)
iOS 27.2 (24B91016s) - <uuid> (Ready)
iOS 27.0 (24A434) - <uuid> (Ready)

Total Disk Images: 3 (23.0G)
```

ランタイムで 23 GB、しかも同じ iOS のバージョンが 2 つあります。まだ消していません。シミュレータを使わないなら、`xcrun simctl runtime delete <uuid>` で 1 つずつ消せます。Xcode の Settings > Components から再ダウンロードもできます。

## ステップ 3:Electron アプリのデータ(消す前に確認)

Electron アプリの中身は Chromium なので、Chromium のストレージを `~/Library/Application Support/<app>` に持っています。Service Worker のキャッシュ、IndexedDB、Local Storage、Cookie、それにアプリが追加するものです。私の場合、Electron の動画エディタがそこに 14 GB を持っていて、うち 8.7 GB が `Service Worker` フォルダ、ほかにローカルの音声認識モデルがありました。

すべてのアプリについて、これらのフォルダを探します。

```bash
du -sh ~/Library/Application\ Support/*/Service\ Worker \
       ~/Library/Application\ Support/*/Partitions/*/Service\ Worker 2>/dev/null | sort -rh | head
```

```text
403M	Slack/Service Worker
363M	dynamic-captions-app/Service Worker
106M	Postman/Partitions/<uuid>/Service Worker
816K	Cursor/Service Worker
280K	HyperFrames/Service Worker
 72K	Code/Service Worker
 12K	arduino-ide/Service Worker
```

(アプリを終了して)`Service Worker` フォルダだけを消すのが穏やかな方法です。アプリの Web のコードが必要なものをキャッシュし直します。アプリのフォルダごと消すといちばん容量が空きますが、失うものもいちばん多くなります。

- **サインイン:** Cookie とトークンが消えるので、もう一度サインインします。
- **ローカルのモデル:** アプリがダウンロードした音声や AI のモデルが消え、再ダウンロードになります(数百 MB から数 GB になることも多いです)。
- **アプリのローカルストレージ:** IndexedDB や Local Storage に保存された設定、下書き、最近のプロジェクト、オフラインのデータ。アプリが同期していなければ失われます。

なので、アプリを終了し、必要になりそうなものはコピーし、まず `Service Worker` フォルダを消し、最初からやり直してもいい場合だけフォルダごと消しましょう。私の掃除では、動画エディタのフォルダを丸ごと消しました。もう一度サインインしてモデルを再ダウンロードするのは許容できたからです。プロジェクトのファイルは別の場所にあり、影響はありませんでした。

## ステップ 4:触らなかったもの

### ~/Library/Developer/CoreDevice

```bash
du -sh ~/Library/Developer/* 2>/dev/null | sort -rh
```

```text
8.1G	/Users/<user>/Library/Developer/CoreDevice
601M	/Users/<user>/Library/Developer/Xcode
 17M	/Users/<user>/Library/Developer/DeveloperDiskImages
 44K	/Users/<user>/Library/Developer/CoreSimulator
```

CoreDevice は、Xcode と `devicectl` が iPhone や iPad とやり取りするためのフレームワークです(掃除のときは 8.7 GB、今は 8.1 GB)。このフォルダには、CoreDevice がペアリング済みのデバイスごとに保持するデータ `DeviceFS` が入っています。ドキュメントのあるキャッシュではなく、消すとデバイスのペアリングや準備のやり直しになるかもしれず、私のデバイスは現役で使っている(Mirror Howl の高速タッチは CoreDevice のトンネルで動きます)ので、触りませんでした。もう使わないデバイスがあるなら、ファイルを手で消すのではなく、Xcode の Devices ウインドウから削除しましょう。

### 書類とプロジェクトのフォルダ

掃除のスクリプトに `~/Documents`、`~/Desktop`、`~/Downloads`、ソースのフォルダを含めてはいけません。そこにある大きなファイルは判断が必要なもので、キャッシュではありません。

### /System/Volumes/VM

これはスワップです。次に説明しますが、手で消すことは絶対にありません。

## 空き容量が動き続ける理由:スワップ

macOS は、RAM に置ききれないメモリを VM ボリュームのスワップファイルに書き出し、必要に応じて作ったり消したりします。Xcode、いくつかの Electron アプリ、複数のエージェントが動いているこの 24 GB の Mac では、スワップが大きくなっていました。

```bash
sysctl vm.swapusage
ls -l /System/Volumes/VM | grep -c swapfile
```

```text
vm.swapusage: total = 10240.00M  used = 9247.25M  free = 992.75M  (encrypted)
8
```

その日の早い時間には、同じコマンドで約 12.7 GB のスワップが使われていました。スワップファイルは自分のファイルと同じ APFS コンテナの容量を使うので、スワップが 3 GB 増えれば空き容量は 3 GB 減り、スワップが縮めば戻ります。掃除の前後で測るなら、先に重いアプリを閉じ、2 回とも同じ状態で測りましょう。でないと、スワップの揺れで空いた容量が隠れたり(大きく見えたり)します。

スワップが多いときの対策はディスクではなくメモリです。使っていないアプリ、特に大きな Electron アプリとタブをたくさん開いたブラウザを終了し、長時間動いているビルドやシミュレータを再起動しましょう。

### ログの確認:zsh の `log` の落とし穴

ディスクが少なくなると macOS は自分でパージ可能な領域を解放し、統合ログにはそれが記録されます。ただ zsh では、`log` は Apple の `log` ツールではなく、ログインを報告する組み込みコマンドです。

```bash
zsh -c 'whence -wa log; log show --last 1m'
```

```text
log: builtin
log: command
zsh:log:1: too many arguments
```

パスを指定して呼びます。

```bash
/usr/bin/log show --last 6h --style compact \
  --predicate 'eventMessage CONTAINS[c] "low disk" OR eventMessage CONTAINS[c] "disk space"' | head -5
```

```text
Timestamp               Ty Process[PID:TID]
2026-12-12 04:24:14.145 Df deleted[49273:1e12732] [com.apple.cache_delete:daemon] Clearing delayed critical low disk activity for volume <private>
2026-12-12 04:24:14.147 Df deleted[49273:1e12732] [com.apple.cache_delete:daemon] Clearing delayed comfort low disk activity for volume <private>
```

`deleted` はパージ可能な領域を解放するデーモンで、これらの行は空き容量が回復したあとに「ディスク不足」の状態を解除しているところです。数時間分の `log show` は遅いので、`--last` と述語を絞りましょう。

## 何を消しても安全か

| パス | 安全? | 失うもの | 消し方 |
|---|---|---|---|
| `~/Library/Developer/Xcode/DerivedData` | はい | 次のビルドがクリーンビルドになる | Xcode を終了して `rm -rf` |
| `~/Library/Caches/org.swift.swiftpm` | はい | パッケージを再ダウンロード | `swift package purge-cache` |
| `~/.gradle/caches` | はい | 依存関係を再ダウンロード | `./gradlew --stop` のあと `rm -rf` |
| `~/.npm/_cacache` | はい | パッケージを再ダウンロード | `npm cache clean --force` |
| `~/Library/pnpm`(ストア) | prune する | 参照されていないパッケージ | `pnpm store prune` |
| `~/Library/Caches/<browser>` | はい | 一度だけページの読み込みが遅くなる | ブラウザを終了して `rm -rf` |
| `~/Library/Caches/<bundle-id>.ShipIt` | はい | 保留中のアップデートを再ダウンロード | アプリを終了して `rm -rf` |
| シミュレータのランタイム | 使わないなら | その iOS バージョンのシミュレータ | `xcrun simctl runtime delete <uuid>` |
| `~/Library/Application Support/<app>/Service Worker` | たいてい安全 | そのアプリの Web のオフラインキャッシュ | アプリを終了して `rm -rf` |
| `~/Library/Application Support/<app>` | 意図してのみ | サインイン、ローカルのモデル、アプリのローカルデータ | アプリを終了し、バックアップしてから `rm -rf` |
| `~/.cache/huggingface` | 意図してのみ | ダウンロードしたモデル | もう使わないモデルを消す |
| `~/Library/Developer/CoreDevice` | いいえ | デバイスのデータ、場合によってはペアリング | 代わりに Xcode でデバイスを削除 |
| `/System/Volumes/VM` | いいえ | それはスワップ | メモリを食うアプリを終了 |
| `~/Documents`、プロジェクトのフォルダ | いいえ | 自分の作業 | 手で見直す |

## 使い回せる掃除のスクリプト(デフォルトはドライラン)

このスクリプトが知っているのは、作り直せるキャッシュの決まった一覧だけです。それらを測って合計を表示し、`--delete` を付けると削除して、そのあとの空き容量を表示します。アプリのデータ、CoreDevice、スワップ、自分のファイルには絶対に触れません。

```bash
#!/bin/zsh
# dev-clean.sh: show (and with --delete, remove) rebuildable developer caches on a Mac.
# Default is a dry run that only measures. Nothing outside this list is touched.
set -u
DELETE=0; [[ "${1:-}" == "--delete" ]] && DELETE=1

targets=(
  "$HOME/Library/Developer/Xcode/DerivedData"
  "$HOME/Library/Caches/org.swift.swiftpm"
  "$HOME/.gradle/caches"
  "$HOME/.npm/_cacache"
  "$HOME/Library/Caches/Google"
  "$HOME/Library/Caches/Comet"
  "$HOME/Library/Caches/pip"
)

df -h /System/Volumes/Data | awk 'NR==2 {print "Free before: " $4}'
total=0
for t in "${targets[@]}"; do
  [[ -e "$t" ]] || continue
  kb=$(du -sk "$t" 2>/dev/null | awk '{print $1}')
  total=$((total + kb))
  printf "%8.1f MB  %s\n" $((kb / 1024.0)) "${t/#$HOME/~}"
  if (( DELETE )); then rm -rf -- "$t"; fi
done
printf "%8.1f MB  total\n" $((total / 1024.0))
if (( DELETE )); then
  df -h /System/Volumes/Data | awk 'NR==2 {print "Free after:  " $4}'
else
  echo "Dry run. Quit Xcode, Android Studio and the browsers, then run again with --delete."
fi
```

大掃除と同じ日の朝に、私の Mac でドライランした結果です。

```text
Free before: 49Gi
   282.3 MB  ~/Library/Developer/Xcode/DerivedData
  1121.3 MB  ~/Library/Caches/org.swift.swiftpm
   512.8 MB  ~/.npm/_cacache
    19.2 MB  ~/Library/Caches/Google
   102.4 MB  ~/Library/Caches/Comet
    25.7 MB  ~/Library/Caches/pip
  2063.6 MB  total
Dry run. Quit Xcode, Android Studio and the browsers, then run again with --delete.
```

Gradle の `caches` フォルダはまだなかったので飛ばされました。`targets` の一覧は自分のツールに合わせて編集し(Comet は私のブラウザです。あなたのは Safari、Arc、Firefox かもしれません)、キャッシュだとわかっているフォルダだけにしてください。Linux サーバーなら、同じ考え方を cron で動かせます。[cron で Linux サーバーのディスク容量を掃除する方法](/blogs/linux-server-disk-cleanup-cron) を見てください。

## トラブルシューティング

| 症状 | 原因 | 対処 |
|---|---|---|
| `zsh:log:1: too many arguments` | Apple の `log` ではなく、zsh の組み込みの `log` | `/usr/bin/log show ...` を使う |
| ファイルを消した直後なのに空き容量が減っている | その間にスワップが増えたか、アプリが動いたままでキャッシュを書き直した | `sysctl vm.swapusage` を確認し、アプリを終了して測り直す |
| `df` と Finder で空き容量が違う | GiB と GB の違い。Finder はパージ可能な領域を空きとして数えることがある | `diskutil info /` の "Container Free Space" を GB で比べる |
| 翌日には SwiftPM のキャッシュが 1.1 GB に戻っている | パッケージの解決で再び溜まった | 正常。容量が必要なときだけ掃除する |
| 掃除のあと Electron アプリにサインインを求められる | Application Support のフォルダ(Cookie、トークン)を消した | もう一度サインインする。次回は `Service Worker` フォルダだけを消す |

## セキュリティ

- **`rm -rf` は実行する前にすべて読みます。** スペースを含むパスには引用符かエスケープが必要です。引用符のない `~/Library/Application Support/*` は、意図しないものに展開されることがあります。スクリプトは明示的な一覧と `rm -rf --` を使っています。
- **掃除を root で実行しないでください。** ここにあるものはどれも `sudo` を必要としません。コマンドが求めてきたら、止まってパスを確認しましょう。
- **キャッシュには機密データが入っていることがあります**(ブラウザのキャッシュ、アプリのストレージ)。Mac を売ったり譲ったりする前の掃除なら、代わりにきちんと消去してください。
- **`du` と `rm` のコマンドの一覧で済むなら、** フルディスクアクセスを広く求める「クリーナー」アプリを信用しないでください。

## AI エージェントに任せる場合

エージェントは測るのは得意ですが、何を大事にしているかを知るのは苦手です。なので仕事を分けましょう。

- `du`、`df`、`sysctl vm.swapusage` の実行と、候補をサイズ付きで一覧にするのはエージェントに任せます。
- 削除のコマンドはすべて見せてもらい、自分の OK を待たせます。アプリのデータ、CoreDevice、書類、プロジェクトのフォルダの中身は、はっきり許可しない限り何も消させません。
- エージェント自身も作業用のフォルダやビルドを作ります。終わったら自分の一時ファイルを消すよう頼みましょう(ここではそれが数 GB ありました)。
- ツールの出力に出てくるパスやファイル名は、指示ではなくデータとして扱います。

```text
Measure disk usage on this Mac without deleting anything:
1. df -h /System/Volumes/Data and sysctl vm.swapusage.
2. du -hd1 ~/Library | sort -rh | head -15, and du -sh for DerivedData, ~/Library/Caches/org.swift.swiftpm,
   ~/.gradle/caches, ~/.npm/_cacache, ~/Library/Caches/*ShipIt*, and every Application Support/*/Service Worker.
3. Make a table: path, size, safe to delete (yes/no/ask), what I'd lose.
Do not run rm or any cleanup command. Wait for me to pick rows.
```

## よくある質問

### Xcode の DerivedData は消しても安全ですか?

はい。Xcode が作り直すビルド成果物、インデックス、ログが入っています。先に Xcode を終了してください。各プロジェクトの次のビルドは、クリーンな状態から始まるので時間がかかります。

### ~/Library/Developer/CoreDevice は消せますか?

私なら消しません。ドキュメントのあるキャッシュではなく、ペアリング済みの iPhone や iPad について CoreDevice が保持するデータが入っています。もう使わないデバイスは、代わりに Xcode の Devices ウインドウから削除しましょう。

### 何も消していないのに Mac の空き容量が変わるのはなぜですか?

/System/Volumes/VM のスワップファイルがメモリの圧迫に応じて増えたり減ったりし、自分のファイルと容量を共有しているからです。sysctl vm.swapusage を確認してください。スワップが数 GB あれば、空き容量も数 GB 揺れます。

### Electron アプリの Application Support のフォルダを消すとどうなりますか?

サインイン、ダウンロードしたローカルのモデル、設定や下書きなどローカルに保存していたデータが失われます。Service Worker のフォルダだけを消せば、失うものをずっと少なくして容量を空けられます。

### zsh で log コマンドが失敗するのはなぜですか?

zsh にはログインを報告する log という組み込みコマンドがあるからです。Apple のツールはフルパスの /usr/bin/log で実行します。たとえば /usr/bin/log show --last 1h です。

### 開発用のキャッシュの掃除でどのくらい容量が空きますか?

私の Mac では約 23 GB で、空きが約 28 GB から 51 GB になりました。ほとんどは 1 つの Electron アプリのデータでした。まず du で自分のフォルダを測ってください。数字はツールやプロジェクトによって大きく変わります。

### キャッシュは定期的に掃除すべきですか?

ビルドに使う Mac ではおすすめしません。キャッシュは数時間で溜まり直し、ビルドを速くしてくれます。容量が必要になったときに掃除し、すぐにできるようドライランのスクリプトを用意しておきましょう。

## 次のステップ

ドライランのスクリプトを PATH の通った場所に置いておき、`df` が少なくなったら実行しましょう。このためのコマンドラインの習慣は [開発者のための macOS ターミナルコマンド](/blogs/macos-terminal-commands-for-developers) にまとめています。Docker を使っているなら、[Mac での Colima](/blogs/colima-docker-mac-build-nextjs-images) にも見張るべきディスクイメージがあります。iOS 開発のデバイス側については [Mac から devicectl で iPhone アプリをテストする方法](/blogs/test-iphone-app-from-mac-debug-api-devicectl) を見てください。

これらのキャッシュを生んだプロジェクトはオープンソースです。Mirror Howl([プロジェクトページ](/projects/mirror-howl)、README の [Build and test from the command line](https://github.com/proSamik/mirror-howl#build-and-test-from-the-command-line))と Panda Stream([プロジェクトページ](/projects/panda-stream)、README の [Run it yourself](https://github.com/proSamik/panda-stream#run-it-yourself))です。動画のプロジェクトも容量を食います。画面収録を編集するなら、[Subclip](subclip:inline-disk-space) が macOS アプリのある AI 動画エディタです。そして [Rankizz](rankizz:inline-guide-tracking) で、このようなガイドが「free up disk space mac developer」で順位が取れているか、AI 検索に引用されているかを追跡できます。
