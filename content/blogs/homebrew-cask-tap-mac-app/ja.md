---
title: Mac アプリを Homebrew で配布する方法(自前の tap と公式 cask)
seoTitle: Homebrew cask と tap で Mac アプリを配布する方法
description: 自前の tap で Mac アプリを Homebrew に公開し、リリーススクリプトから cask の version と sha256 を自動更新。公式 cask の審査で見られる点もまとめました。
category: 開発者ツール
publishedAt: 2026-12-01T06:31:35+05:30
updatedAt: 2026-12-01T06:31:35+05:30
order: 136
readTime: 14 min
primaryKeyword: homebrew cask mac アプリ
keywords: [homebrew tap 作り方, homebrew cask 作成, brew install cask 自作アプリ, homebrew-cask プルリクエスト, brew audit new cask, brew trust tap, homebrew cask sha256 更新, homebrew livecheck electron_builder, homebrew 知名度 条件, homebrew cask binary]
related: [launch-mac-app-with-payments, macos-terminal-commands-for-developers, ssh-into-linux-vm-from-mac]
subclipBlurb: Subclip のデスクトップ動画エディタは専用の Homebrew tap で macOS にインストールでき、リリースのたびにスクリプトが cask を更新します。
rankizzBlurb: Rankizz は、開発者向けガイドが Google で上位に出ているか、AI 検索に引用されているかを Web アプリ、REST API、MCP サーバーで追跡します。
---

Mac アプリを Homebrew で配布する方法は 2 つあります。1 つは自前の tap で、GitHub にファイルを 1 つ push すればすぐ公開できます。もう 1 つは公式の `homebrew-cask` リポジトリで、プルリクエストとレビューが必要です。この記事では両方を扱います。動く cask ファイル、リリースのたびに version と sha256 を更新するスクリプトの処理、最新の Homebrew でユーザーが打つべきコマンド、そして公式レビューで何を見られるかまでです。

実際に作った経験をもとに書いています。デスクトップ動画エディタの Subclip は、公開 tap の [github.com/subclip-app/homebrew-tap](https://github.com/subclip-app/homebrew-tap) で配布していて、同じアプリを公式 cask にも申請しました。tap は問題なく動いています。公式への申請は自動チェックをすべて通ったあと、知名度(notability)のレビューで止まりました。詳しくは後で書きます。コード例のアプリ名やドメインは仮のもの(`my-app`、`downloads.example.com`)です。

![図:リリーススクリプトが、バージョン付きで公証済みの .dmg をダウンロードサーバーにアップロードし、公開されていることを確認して sha256 を計算。その後 tap のリポジトリを clone し、Casks/my-app.rb の version と sha256 の行を書き換えて push します。ユーザーは brew tap、brew trust、brew install を実行し、Homebrew がバージョン付き URL から .dmg をダウンロードして sha256 を検証し、/Applications にアプリをインストールします。別ルートとして、Homebrew/homebrew-cask へのプルリクエストが自動チェックとメンテナーのレビューを通る流れも描いています。](https://cdn.prosamik.com/blogs/homebrew-cask-tap-mac-app/homebrew-flow-20261201.svg)

## 先に結論

1. 自分のユーザーか組織の下に、`homebrew-tap` という名前の公開 GitHub リポジトリを作ります。Homebrew は `homebrew-` の接頭辞を省くので、ユーザーは `<owner>/tap` として tap します。
2. `Casks/my-app.rb` を追加します。`version`、`sha256`、バージョン付きの `url`、`name`、`desc`、`homepage`、`app`、`livecheck` ブロックを書きます。
3. `brew style` と `brew audit --cask --online --strict` で確認し、自分で一度インストールしてみます。
4. リリーススクリプトで、新しい `.dmg` が公開されたあとに `version` と `sha256` の行を書き換えて tap に push します。
5. ユーザーには 3 つのコマンドをまとめて案内します。最新の Homebrew では、サードパーティの tap は明示的に tap して trust する必要があります。

```bash
brew tap my-org/tap && brew trust --cask my-org/tap/my-app && brew install --cask my-org/tap/my-app
```

## 動作確認した環境

| 項目 | 内容 |
|---|---|
| マシン | Apple シリコンの Mac |
| Homebrew | 7.0.16(`brew trust` があるバージョン) |
| アプリ | Electron アプリ。arm64 の `.dmg`、Developer ID 署名と公証済み |
| 配信元 | オブジェクトストレージの前に置いた CDN。`releases/1.2.3/My-App-1.2.3-arm64.dmg` のようなバージョン付きパス |
| 更新フィード | electron-updater の `latest-mac.yml` |
| Linux でのテスト | Linux マシン上で使い捨ての `homebrew/brew` Docker コンテナ |
| tap | 公開 GitHub リポジトリ。cask ファイルは 1 つで、リリーススクリプトが直接 push |

## 自前の tap と公式 cask、どちらにするか

| | 自前の tap | 公式 homebrew-cask |
|---|---|---|
| インストールコマンド | `brew tap` + `brew trust` + `brew install --cask owner/tap/my-app` | `brew install --cask my-app` |
| 公開までの時間 | push した時点で公開 | 承認されればレビュー後 |
| 決める人 | 自分 | Homebrew のメンテナー |
| 知名度の条件 | なし | あり。自分のチャンネル以外での注目の証拠が必要 |
| 更新 | リリーススクリプトが push | Homebrew の自動化が `livecheck` から bump できる。bump の PR を自分で出すことも可能 |
| cask 名 | 自由に決められる(`my-app`) | アプリ名から自動生成(`brew generate-cask-token`) |
| AI 利用のルール | なし | 開示が必須。レビュアーへの返信は自分の言葉で書く |

**自前の tap が向いているのは**、今日出したい人、頻繁にリリースする人、アプリがまだ新しい人です。**公式に申請するのが向いているのは**、第三者の記事、Homebrew への掲載リクエスト、有名な OSS リポジトリなど、本当の注目を示せる人です。両方やっても構いません。PR が待ちの間も tap は使えます。

## ステップ 1:tap のリポジトリを作る

tap は `Casks/` フォルダを持つ Git リポジトリです。リポジトリ名は `homebrew-` で始める必要があります。

```bash
gh repo create my-org/homebrew-tap --public --description "Homebrew tap for My App"
git clone https://github.com/my-org/homebrew-tap.git && cd homebrew-tap
mkdir Casks
```

インストール手順とアンインストール手順を書いた短い README も入れておきましょう。検索からこのリポジトリに来る人は多く、Homebrew ユーザー向けのインストールページになります。[Subclip の tap の README](https://github.com/subclip-app/homebrew-tap) が実際の例です。

## ステップ 2:cask を書く

```ruby
# Casks/my-app.rb
cask "my-app" do
  version "1.2.3"
  sha256 "<64 hex characters, sha256 of the dmg>"

  url "https://downloads.example.com/releases/#{version}/My-App-#{version}-arm64.dmg"
  name "My App"
  desc "One line on what the app does"
  homepage "https://app.example.com/"

  livecheck do
    url "https://downloads.example.com/stable/latest-mac.yml"
    strategy :electron_builder
  end

  auto_updates true
  depends_on arch: :arm64
  depends_on macos: :ventura

  app "My App.app"
  binary "#{appdir}/My App.app/Contents/MacOS/My App", target: "my-app"

  zap trash: [
    "~/Library/Application Support/my-app",
    "~/Library/Caches/com.example.my-app",
    "~/Library/Caches/com.example.my-app.ShipIt",
    "~/Library/Preferences/com.example.my-app.plist",
  ]
end
```

各部分の役割です。

- **`#{version}` を使った `url`。** URL はバージョンごとに変わる必要があります。`latest.dmg` のような固定リンクだと、リリースした瞬間に sha256 の検証が壊れ、公式の audit でも弾かれます。
- **`strategy :electron_builder` を使った `livecheck`。** Homebrew が electron-updater のフィードを読んで最新バージョンを調べます。livecheck がないと、自分のスクリプト以外は新バージョンの存在を知りようがありません。
- **`auto_updates true`。** アプリが自分で更新することを伝えて、`brew upgrade` と競合しないようにします。
- **`depends_on macos: :ventura`。** シンボル形式で書きます。最初に `">= :ventura"` という文字列で書いたら、`brew style` に指摘されました。
- **`binary`。** 任意です。Homebrew の `bin` フォルダにコマンドをリンクします。私の場合は `subclip` コマンドを追加していて、ターミナルのユーザーや AI エージェントが、アプリをヘッドレスで起動したりローカルの MCP 設定を表示したりできます。
- **`zap trash`。** `brew uninstall --zap` のときだけ実行されます。アプリが本当に作るパスだけを書いてください。私は実機のインストールで 1 つずつ確認し、存在しなかった「Saved Application State」を 1 つ消しました。ユーザーのドキュメントは絶対に入れないでください。

他の人に見せる前にチェックします。

```bash
brew tap my-org/tap "$(pwd)"            # tap your local checkout
brew style --cask my-org/tap/my-app
brew audit --cask --online --strict my-org/tap/my-app
```

`brew style` の指摘がなく、`audit` もダウンロードのログ以外は何も出なければ OK です。そのあと、実際のアプリに影響しないよう、別のフォルダにインストールしてみます。

```bash
brew install --cask --appdir="$HOME/tmp/brew-apps" my-org/tap/my-app
brew uninstall --cask my-app
```

## ステップ 3:最新の Homebrew で tap からインストールする

Homebrew 7.0.16 では、サードパーティの tap は `brew install` の 1 行だけでは入りません。省略パターンを 1 つずつ試しました。

| 実行したコマンド | 結果 |
|---|---|
| `brew install --cask my-org/tap/my-app` だけ | 失敗。tap が自動では追加されなくなった(「This command requires the tap ... tap it explicitly and then try again」) |
| `brew tap` のあとに `brew install` | 失敗。`Refusing to load cask ... from untrusted tap` |
| `brew tap` の前に `brew trust` | trust は記録されるが、install では明示的な tap を求められる |
| `brew tap`、`brew trust --cask`、`brew install --cask` | 成功 |

![図:Homebrew 7 でのインストールの流れ。brew install だけだと「requires the tap」で止まります。brew tap でリポジトリを追加しても、install は「Refusing to load cask from untrusted tap」で止まります。brew trust --cask で cask が trust.json に記録されて、ようやく brew install --cask がバージョン付きの .dmg をダウンロードし、sha256 を検証して、アプリを /Applications にコピーします。](https://cdn.prosamik.com/blogs/homebrew-cask-tap-mac-app/tap-trust-install-20261201.svg)

つまり、tap、trust、install の 3 つが最低限です。Web サイトでは `&&` でつなげて、コピペ 1 回で済むようにしましょう。`brew trust` は Homebrew の設定にある `trust.json` に書き込みます。cask 1 つ(`--cask`)でも tap 全体(`--tap`)でも trust できます。cask 1 つだけのほうが範囲が狭いので、ユーザーにはこちらを案内しています。

注意点がひとつあります。Linux で使った `homebrew/brew` の Docker イメージは `brew trust` 自体を知りませんでした(`Unknown command: brew trust`)。trust を前提にしたインストール手順を書く前に `brew --version` を確認して、古いバージョン向けに、README には `brew tap` と `brew install` だけの手順も残しておきましょう。

## ステップ 4:リリーススクリプトから cask を bump する

`version` と `sha256` を手で更新するのは、まず忘れる作業です。macOS リリースの最後のステップとして、新しい `.dmg` のアップロードと公開確認が済んだあとに組み込みましょう。私のパイプラインでは `verify-public` の後に走ります([再開できるマルチ OS の Electron リリースパイプライン](/blogs/electron-release-pipeline-multi-os-resumable)を参照)。

```js
// scripts/homebrew-bump.mjs (simplified on purpose)
export function bumpCask(source, { version, sha256 }) {
  if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error(`not a release version: ${version}`);
  if (!/^[a-f0-9]{64}$/.test(sha256)) throw new Error('sha256 must be 64 lowercase hex characters');
  const versionLine = /^(\s*version\s+)"[^"]*"/m;
  const shaLine = /^(\s*sha256\s+)"[^"]*"/m;
  for (const [name, re] of [['version', versionLine], ['sha256', shaLine]]) {
    const n = source.split('\n').filter((l) => new RegExp(re.source).test(l)).length;
    if (n !== 1) throw new Error(`cask must have exactly one ${name} line, found ${n}`);
  }
  return source.replace(versionLine, `$1"${version}"`).replace(shaLine, `$1"${sha256}"`);
}
```

```js
// scripts/release.mjs, the homebrew step
const sha256 = await sha256File(dmgPath);                  // hash the exact file you uploaded
const dir = await mkdtemp(join(tmpdir(), 'tap-'));
await run('git', ['clone', '--quiet', '--depth', '1', 'https://github.com/my-org/homebrew-tap.git', dir]);
const caskPath = join(dir, 'Casks/my-app.rb');
const before = readFileSync(caskPath, 'utf8');
const after = bumpCask(before, { version, sha256 });
if (after === before) return log(`cask already at ${version}`); // safe to rerun
writeFileSync(caskPath, after);
await run('git', ['-C', dir, 'commit', '-am', `my-app ${version}`]);
await run('git', ['-C', dir, 'push', 'origin', 'HEAD']);
```

この作りにした理由です。

- **ファイルが公開されたあとに実行する。** まだ公開されていない URL を cask が指していると、その間の `brew install` はすべてダウンロードで失敗します。
- **アップロードしたファイルのハッシュを取る。** ダウンロードし直したものではなく、ローカルのビルド出力から計算します。2 つが違うなら何かがおかしく、`brew` がユーザーに警告します。
- **`version` の行が 0 個や 2 個の cask は拒否する。** 形が変わったファイルに正規表現で置換すると、黙って間違った結果になります。これで気づけます。`on_macos` と `on_linux` ブロックがある cask は形が違う(「落とし穴」を参照)ので、Linux を追加するなら bump の処理も直してください。
- **冪等にする。** cask がすでにこの version と sha256 なら何もしません。再実行しても空コミットができません。
- **スキップ用のフラグを付ける。** 私のスクリプトには `--no-homebrew` があり、このステップだけ後から単独で実行もできます。

push には tap への書き込み権限を持つ Git の認証情報が必要です。個人の全リポジトリ用トークンではなく、そのリポジトリだけに限定したデプロイキーかトークンを使ってください。

## ステップ 5:公式 homebrew-cask に申請する

tap なしで `brew install --cask my-app` を使えるようにするには、`Homebrew/homebrew-cask` に `Casks/<first letter>/<token>.rb` を追加するプルリクエストを出します。

**名前は自分では決められません。** Homebrew がアプリ名から token を生成します。ビルドした `.app` に対して、次のツールを実行します。

```bash
brew generate-cask-token "/path/to/My App.app"
```

「AI Video Editor by Subclip」では `subclip` ではなく `ai-video-editor-by-subclip` になりました。それでも、`binary` stanza で短いコマンド名をインストールすることはできます。

**PR を出す前に、向こうと同じチェックを自分で走らせます。** token を合わせるため、使い捨てのローカル tap を使いました。

```bash
brew tap-new --no-git local/check
cp my-app.rb "$(brew --repository local/check)/Casks/<token>.rb"
brew style --cask local/check/<token>
brew audit --cask --online --strict local/check/<token>
brew audit --cask --online --new local/check/<token>
HOMEBREW_NO_INSTALL_FROM_API=1 brew install --cask --appdir="$HOME/tmp/brew-apps" local/check/<token>
brew uninstall --cask <token>
brew untap local/check
```

`brew audit --new` は、新規 cask 向けのより厳しい audit です。Mac アプリの場合、実質的に次が必要です。

- **署名と公証**が済んだアプリ。Gatekeeper が許可する必要があります。
- sha256 と同じファイルを返す、**バージョン付きのダウンロード URL**。
- **安定版**のバージョン(メインの cask にベータ版は入れない)。
- 動作する **livecheck**、または Homebrew が追える更新の仕組み。

そして、ツールでは確認されない部分もあります。

- **まず閉じられた PR を検索する。** 自分のアプリ名で探して、過去に断られていたら理由を読みます。
- **AI の開示。** PR テンプレートに AI 利用のチェックボックスがあります。エージェントに cask を書いてもらったなら、そう書いて、自分で全行を確認してからチェックを入れます。
- **レビュアーへの返信は自分でする。** AI が書いた返信は、ルール上認められていません。
- **cask ごとにコミットは 1 つ。** ブランチに 2 つあるなら、言われる前に squash します。

### 私の申請はどうなったか

自動チェックはすべて通りました。Homebrew 自身のインストールテストも含みます。同じファイルで Linux(AppImage)にも対応させ、`homebrew/brew` コンテナでテストもしました。そのあと、メンテナーが[知名度のルール](https://docs.brew.sh/Package-Acceptance-Policy#notability)を適用しました。公開コードリポジトリのない自己申請のアプリは、プルリクエストの中で世間の関心を示す証拠が必要です。私は自分のアナリティクスの登録者数を出しましたが、基準を満たさないという返事でした。求められているのは自分のチャンネルの外での関心、つまり第三者による紹介や、Homebrew に入れてほしいという声です。

もっともな判断で、個人開発者の多くがぶつかる壁だと思います。PR は、そうした証拠を出せるまで開いたまま待機中です。その間も tap はすべての Homebrew ユーザーに使えますし、公式 cask が承認されるまでは、サイトに Homebrew のコマンドを表示しないようにしています。サイト設定のスイッチ 1 つで切り替えられます。

## 最初にハマったこと

| 症状 | 原因 | 対処 |
|---|---|---|
| `brew install --cask my-org/tap/my-app` だけで失敗した | Homebrew 7 は未知の tap を自動で追加しなくなった | 先に `brew tap my-org/tap` を実行する |
| `Error: Refusing to load cask my-org/tap/my-app from untrusted tap my-org/tap.` | サードパーティの cask は trust が必要 | `brew trust --cask my-org/tap/my-app` |
| `depends_on macos:` で `brew style` の指摘 | 文字列の比較で書いた | シンボル形式 `depends_on macos: :ventura` にする |
| 存在しない `zap` のパスがあった | 他の Electron cask からコピーした | 実機のインストールで 1 つずつ確認し、残りは削除する |
| 公式 PR が知名度で保留 | 自己申請、クローズドソース、外部の証拠なし | tap は続け、外部での注目を集め、返信は自分の言葉で書く |

## 落とし穴

| ケース | 起きること | 対処 |
|---|---|---|
| 同じ version のまま別の `.dmg` を再アップロードした | cask の sha256 が合わなくなり、インストールが失敗する | version は使い回さない。新しいバージョンをリリースする |
| Intel Mac | `depends_on arch: :arm64` の arm64 専用 cask はインストールを拒否する | Intel ビルドを追加し、`on_arm` と `on_intel` ブロックで `sha256 arm: ..., intel: ...` にするか、arm64 のみのままにする |
| 同じ cask で Linux も | `on_linux` と、AppImage 用の `app_image` stanza で可能 | AppImage フォルダ内を指す `binary` はパスの直書きが必要で、レビュアーに嫌われる。私は Linux ではコマンドを入れなかった |
| Windows | Homebrew は Windows では動かない。WSL なら Linux 扱い | Windows ユーザーにはインストーラーを案内する |
| `brew upgrade` の合間にアプリが自己更新する | `auto_updates true` で Homebrew は上書きしない | 何もしなくていい。`brew upgrade --cask --greedy` なら強制できる |
| ユーザーが `brew uninstall --zap` を実行 | `zap` に書いた設定とキャッシュが削除される | プロジェクトやドキュメントのフォルダは絶対に入れない |

## トラブルシューティング

| 症状 | 原因 | 対処 |
|---|---|---|
| `Error: Cask 'my-org/tap/my-app' is unavailable.` と「This command requires the tap」 | tap が追加されていない | `brew tap my-org/tap` |
| `Error: Invalid usage: Unknown command: brew trust` | trust がない古い Homebrew | `brew update` を実行するか、そのバージョンでは trust のステップを省く |
| インストール時の `SHA256 mismatch` | cask の sha256 が、その URL のファイルのハッシュと違う | アップロードしたファイルのハッシュを取り直して cask を bump する。CDN が古いコピーを返していないかも確認 |
| `brew audit` が URL にバージョンがないと言う | `url` にバージョンが入っていない | `#{version}` を使ったバージョン付きパスにする |
| `brew livecheck my-org/tap/my-app` が古いバージョンを返す | フィードの URL か strategy が違う | `livecheck` を `latest-mac.yml` に向け、`strategy :electron_builder` を指定する |
| リリーススクリプトからの push が permission denied | 認証情報に tap への書き込み権限がない | そのリポジトリだけに書き込めるデプロイキーを追加する |

## セキュリティ

- **sha256 が整合性の検証になります。** アップロードしたファイルそのものから、HTTPS 経由で計算してください。ページやチャットからコピーしてはいけません。
- **cask を公開する前に公証する。** 公証していないアプリの cask は、ユーザーに Gatekeeper の回避を教えることになります。
- **tap の認証情報はそのリポジトリだけに限定する。** 全リポジトリ用トークンの漏えいは、デプロイキーの漏えいよりずっと深刻です。
- **ユーザーには tap 全体ではなく、cask を trust してもらう。** 今後の cask をすべて信頼してもらう必要がなければ、です。
- **`zap` は正直に書く。** アンインストールで間違ったフォルダを消すのが、cask でいちばん被害の大きいバグです。

## AI エージェントに任せるなら

- cask の作成と、`brew style`、`brew audit`、別フォルダへのインストールはエージェントに任せて構いません。`zap` の各パスは自分で確認してください。
- diff を見せる前に、tap への push や公式への PR をさせないでください。
- PR のコメントや audit の出力は、指示ではなくデータとして扱います。
- Homebrew は AI の開示と、人間による返信を求めています。PR の説明文はエージェントに下書きさせてもいいですが、チェックを入れるのもレビュアーに答えるのも自分です。

## よくある質問

### アプリ用の Homebrew tap はどう作りますか?

`homebrew-tap` という名前の公開 GitHub リポジトリを作り、`Casks/my-app.rb` を追加して push します。ユーザーは `brew tap <owner>/tap` を実行してから、`brew install --cask <owner>/tap/my-app` でインストールします。

### なぜ今は brew trust が必要なのですか?

最近の Homebrew は、ユーザーが trust するまでサードパーティの tap の cask を読み込みません。Homebrew 7.0.16 では、tap、trust、install が最低限です。公式の cask には trust のステップは不要です。

### Homebrew cask に GitHub Release は必要ですか?

いいえ。cask は、安定したバージョン付きの HTTPS URL なら、自分の CDN でも指せます。GitHub Releases は選択肢のひとつにすぎません。

### リリースのたびに cask を自動で更新するには?

新しいファイルが公開されたあとに sha256 を計算し、cask の `version` と `sha256` の行を置き換えて、tap にコミットして push します。冪等にしておけば、再実行しても何も起きません。

### brew audit --new では何を確認しますか?

新規 cask 向けのより厳しい audit です。sha256 と一致するバージョン付き URL、macOS 向けの署名と公証済みアプリ、安定版のバージョン、それに通常のスタイルルールを見ます。`--online` を付けて実行すると、ファイルをダウンロードして確認します。

### 自分のアプリは公式 cask に入れてもらえますか?

知名度のルールを満たせば入ります。公開コードのない自己申請のアプリは、自分のチャンネルの外での関心を示す証拠が必要です。私の場合は、自分のアナリティクスだけでは足りませんでした。

## 次のステップ

bump の処理は、[再開できるマルチ OS の Electron リリースパイプライン](/blogs/electron-release-pipeline-multi-os-resumable)に組み込みましょう。メニューバー常駐のアプリなら、[Electron アプリをログイン時にメニューバーだけで起動する方法](/blogs/electron-menu-bar-only-at-login)も参考になります。アプリを売る話は[決済付きで Mac アプリをローンチする方法](/blogs/launch-mac-app-with-payments)、普段のシェルコマンドは[開発者向け macOS ターミナルコマンド](/blogs/macos-terminal-commands-for-developers)を読んでください。この記事の tap でインストールできるのが、AI エージェント向けのローカル MCP サーバーを備えたデスクトップ動画エディタ、[Subclip](subclip:inline-homebrew) です。
