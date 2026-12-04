---
title: Mac から iPhone アプリをテストする方法:Debug 用 HTTP API と devicectl で AI エージェントに QA を任せる
seoTitle: Mac から iPhone アプリをテストする方法|devicectl 活用ガイド
description: xcrun devicectl で実機の iPhone アプリをインストール・起動・確認し、DEBUG 限定の HTTP API でスクリーンショットを取得。AI エージェントに QA を任せる手順です。
category: Apple App Store
publishedAt: 2026-12-01T02:13:48+05:30
updatedAt: 2026-12-01T02:13:48+05:30
order: 98
readTime: 15 min
primaryKeyword: xcrun devicectl
keywords: [iOS アプリ ターミナル テスト, devicectl アプリ インストール, devicectl 起動引数, devicectl アプリコンテナ コピー, AI エージェント iOS 実機テスト, iOS デバッグ HTTP サーバー, iPhone アプリ スクリーンショット 取得, iOS 起動引数 テスト, devicectl device was not unlocked, xcodebuild generic platform ios]
related: [render-video-wkwebview-iphone-avassetwriter, how-to-test-ios-apps-on-real-iphone, swift-ios-app-mcp-server-wifi, ai-video-agent-self-review-edits]
subclipBlurb: iPhone 向けの Subclip AI Video Editor は、Claude Code が実機にビルドを入れ、画面を開き、スクリーンショットを確認する、まさにこの方法で作って QA しました。
rankizzBlurb: Rankizz は、iOS 開発ガイドが Google で上位に出ているか、AI 検索で引用されているかを追跡できます。Web アプリ、REST API、MCP サーバーを用意しています。
---

iPhone の実機テストは、Mac のターミナルだけでできます。スマホをタップする必要も、UI テスト用のターゲットを作る必要もありません。この記事を読み終えると、次の 3 つがそろいます。1 つ目は `xcrun devicectl`。インストール、引数つきの起動、ファイルのコピーを実機に対して行います。2 つ目は Debug ビルドの中に入れる小さな HTTP API。画面を開き、スクリーンショットを返し、テスト専用の操作を実行します。3 つ目は 1 ファイルのヘルパースクリプト。Claude Code のような AI エージェントがこれを呼び出して、アプリの QA を自分で進められるようになります。

AI Video Editor by Subclip は、この方法で 3 日かけて実機の iPhone 16 上で作りました。インストール、起動、確認のほとんどは Claude Code が担当しています。[WKWebView のレンダリング記事](/blogs/render-video-wkwebview-iphone-avassetwriter)にもこの方法の簡易版を 1 ステップとして載せましたが、こちらは実際にハマったポイントも含めた完全版です。以下のデバイス ID、トークン、アドレス、バンドル ID はすべてプレースホルダーです。

![図:左側の Mac では、xcodegen と xcodebuild(専用の derived data パスを使用)、インストール・--terminate-existing での起動・ダブルダッシュの後ろに置く引数・copy from・copy to・クラッシュログに使う xcrun devicectl、そしてペアリングファイルのベアラートークンを使うヘルパースクリプト・curl・AI エージェントが動く。右側の iPhone では Debug ビルドが動き、画面を点灯したまま最前面に置き、Auto-Lock を「なし」にしておく必要がある。アプリの中ではポート 48081 の HTTP サーバーがトークン確認、プロジェクト・フレーム・レビューのルート、MCP エンドポイント、画面遷移・スクリーンショット・WebView での JavaScript 実行・動画インポート・プロジェクト削除のための DEBUG 限定ルートを提供する。devicectl は USB または Wi-Fi ペアリングで iPhone と通信し、ヘルパーは同じ Wi-Fi 経由で HTTP を使う。](https://cdn.prosamik.com/blogs/test-iphone-app-from-mac-debug-api-devicectl/mac-iphone-test-rig-diagram-20261201.webp)

## なぜこのやり方でテストするのか

- **シミュレーターでは足りなかった。** このアプリは WebKit で動画をレンダリングし、カメラで録画します。どちらも実機とシミュレーターで挙動が違います。どのみち実機での確認が必要でした。
- **エージェントはスマホをタップできない。** ただしシェルコマンドは実行できますし、画像も読めます。画面を開いて JPEG を返すコマンドさえ渡せば、自分で UI の確認ができます。
- **変化の速いアプリでは UI テストを書くのが追いつかない。** 画面は 1 日に何度も変わりました。数個のデバッグ用ルートなら変更についていけますが、テストスイートでは無理でした。
- **すべてがコマンドになる。** チェックはどれもシェルの 1 行です。自分でもエージェントでも再実行できますし、レポートに貼ったりスクリプトにまとめたりできます。

## 先に結論

1. ターミナルから実機向けにビルドします:`xcodebuild -scheme MyApp -destination 'generic/platform=iOS' -derivedDataPath build/dd -allowProvisioningUpdates build`。
2. インストールして起動します:`xcrun devicectl device install app --device <device-id> build/dd/Build/Products/Debug-iphoneos/MyApp.app`。続けて `xcrun devicectl device process launch --device <device-id> --terminate-existing app.example.myapp -- -skipOnboarding 1`。
3. アプリ内で、ベアラートークンつきの小さな HTTP サーバーをローカルネットワーク上に立てます。`#if DEBUG` で囲んだ `debug/ui`(画面遷移)と `debug/screen`(スクリーンショット)のルートを追加します。
4. トークンとアドレスをペアリングファイルに書き出し、`devicectl device copy from` で読み出します。呼び出しは `ui <action>` と `shot <name>` を持つスクリプトにまとめます。
5. テスト用の iPhone では **Auto-Lock** を **なし(Never)** にし、アプリを最前面に置いたまま、iPhone ミラーリングは閉じておきます。

## 動作確認した環境

| 項目 | 内容 |
|---|---|
| Mac | Apple Silicon、macOS 27、Xcode 27.2 コマンドラインツール |
| iPhone | iPhone 16、デベロッパモードをオン、Mac とペアリング済み |
| アプリ | SwiftUI、Swift 6、XcodeGen で生成したプロジェクト、iOS 18 以降 |
| アプリ内のサーバー | ポート 48081 の Network.framework リスナー、ベアラートークン |
| エージェント | 同じ Mac のターミナルで動く Claude Code |
| プレースホルダー | `<device-id>`、`<phone-ip>`(例:`192.168.x.x`)、`<token>`、`app.example.myapp` |

## ステップ 1:テスト用の iPhone を準備する

次の 2 つの設定で、何時間も節約できます。

- **設定 → 画面表示と明るさ → 自動ロック:なし。** 再インストールのたびにアプリは終了し、その後は iPhone が通常のロックタイマーに従います。ロックされた iPhone は起動を拒否します。
- **デベロッパモードをオンにして、Mac を信頼する。** まだの場合は、[実機の iPhone で iOS アプリをテストする方法](/blogs/how-to-test-ios-apps-on-real-iphone)を見てください。

次にデバイス ID を調べます。

```bash
xcrun devicectl list devices
```

iPhone の名前、識別子、`available (paired)` のような状態が表示されます。この識別子を、以降の `<device-id>` として使います。表示されない場合は、iPhone のロックを解除し、一度ケーブルをつないで信頼のプロンプトを承認してください。

## ステップ 2:ターミナルからビルド、インストール、起動する

任意の iOS デバイス向けにビルドし、ビルド成果物は自分で決めたフォルダに出力します。こうしておけば `.app` の場所がいつも分かります。

```bash
xcodebuild -project MyApp.xcodeproj -scheme MyApp -configuration Debug \
  -destination 'generic/platform=iOS' -derivedDataPath build/dd \
  -allowProvisioningUpdates build 2>&1 | grep -E "error:|BUILD (SUCCEEDED|FAILED)"

xcrun devicectl device install app --device <device-id> build/dd/Build/Products/Debug-iphoneos/MyApp.app
xcrun devicectl device process launch --device <device-id> --terminate-existing \
  app.example.myapp -- -skipOnboarding 1 -testSignedIn 1
```

`BUILD SUCCEEDED` のあとに `App installed`、続いて `Launched application with app.example.myapp bundle identifier.` と表示されれば成功です。ビルドが Capability に関するプロビジョニングエラーで失敗する場合は、App Store Connect API キーでの署名を扱った [XcodeGen の記事](/blogs/xcodegen-ai-coding-agent-project-yml)を見てください。

`process launch` について、押さえておきたいことが 3 つあります。

- **アプリの引数の前に `--` を置く。** 置かないと、devicectl が `-testSignedIn` を自分のオプションとして読もうとして、終了コード 7 と `See 'devicectl --help' for more information.` で失敗します。
- **`--terminate-existing`** は、アプリが動いていれば再起動します。新しい引数を反映させるために使います。
- **`--console`** は、アプリが終了するまで標準出力をターミナルに流します。進捗を出力するレンダリングのテストアプリで使いました。バックグラウンドで動かして、ログを grep します。

## ステップ 3:起動引数をテスト用のフックとして読む

起動引数は、アプリをテスト状態にする一番きれいな方法です。その起動でしか効かないからです。読み取り方は 2 通りあります。

```swift
// "-skipOnboarding 1" also lands in UserDefaults' argument domain (not saved to disk).
#if DEBUG
if UserDefaults.standard.bool(forKey: "skipOnboarding") { onboarded = true }
#endif

// A flag without a value: check the raw arguments.
var signedIn: Bool {
    #if DEBUG
    if ProcessInfo.processInfo.arguments.contains("-testSignedIn") { return true }
    #endif
    return auth.isAuthenticated
}
```

最終的に残ったフックは次のとおりです。`-skipOnboarding 1`、`-testSignedIn 1`(ユーザーをサインイン済みとして扱う)、`-seedAnnotation 1`(最初のプロジェクトに、描き込みつきのサンプル指示をピン留めする)、`-appStoreSandbox`(RevenueCat のテストストアではなく App Store のサンドボックスを使う)。レンダリングのテストアプリでは `-fixture <name> -frames 300 -offline 1` を使いました。

最初のサインイン用フックは UserDefaults のキーを読んでいたので、保存済みの値でも有効になってしまう可能性がありました。そこで生の起動引数に切り替え、開発者が起動したときだけ有効になるようにしました。フックは必ず `#if DEBUG` で囲み、`DEBUG` が本当に定義されているかも確認してください。XcodeGen では、最初は定義されていませんでした(ステップ 8)。

## ステップ 4:DEBUG 限定の HTTP API をアプリに入れる

このアプリには、ローカルネットワーク上の AI エージェント向けに HTTP サーバーがすでにありました(作り方は [Swift アプリを MCP サーバーにする記事](/blogs/swift-ios-app-mcp-server-wifi)にあります)。テスト用のルートは同じベアラートークンの後ろに置き、`#if DEBUG` の中に入れます。こうすればリリースビルドには存在しません。

```swift
#if DEBUG
case ("GET", "debug/screen"):
    guard let window = UIApplication.shared.connectedScenes
        .compactMap({ $0 as? UIWindowScene }).flatMap(\.windows).first(where: \.isKeyWindow)
    else { return .error("no window", status: 500) }
    let image = UIGraphicsImageRenderer(bounds: window.bounds).image { _ in
        window.drawHierarchy(in: window.bounds, afterScreenUpdates: true)
    }
    return .data(image.jpegData(compressionQuality: 0.8) ?? Data(), type: "image/jpeg")

case ("POST", "debug/ui"):
    switch body["action"]?.string {
    case "home": app.sheet = nil; app.close()
    case "settings": app.sheet = .settings
    case "tab": NotificationCenter.default.post(name: .debugMainTab, object: body["value"]?.string)
    case "signin": app.sheet = .signIn
    case "dismiss": app.sheet = nil
    case "ask": app.askAI(body["value"]?.string ?? "")
    default: return .error("unknown action", status: 400)
    }
    return .json(#"{"ok":true}"#)
#endif
```

現在アプリにあるデバッグ用ルートと、それぞれを追加した理由は次のとおりです。

| ルート | 動作 | 追加した理由 |
|---|---|---|
| `POST /api/debug/ui` | タブ、シート、画面を開く。`ask`、`play`、`pause`、`appearance`、`export` も可能 | どの画面でもスクリーンショットを撮れるようにするため |
| `GET /api/debug/screen` | キーウィンドウの JPEG | iPhone に触れずに UI を確認するため |
| `POST /api/debug/js` | エディターの WebView で JavaScript を実行し、結果を返す | `document.hidden` のようなレンダラーの状態を読むため |
| `POST /api/debug/import-video` | 生の動画ボディから新しいプロジェクトを作る。写真から選ぶ場合と同じコードを通る | フォトピッカーなしでインポートをテストするため |
| `POST /api/debug/delete-project` | ID を指定してプロジェクトを 1 つ削除する | テスト用プロジェクトを片付けるため |
| `GET /api/debug/pick?x=&y=` | キャンバス上の指定した点にあるレイヤーを返す | タップ選択をテストするため |

通常のルート(プロジェクトのアウトライン、レンダリング済みフレーム、レビューチェック、書き出しの状態)もテストに役立ちました。エージェントが編集に使うものと同じだからです。デバッグ用のアクションは、手の届かない画面があるたびに追加しました。タブを切り替えるフック、スクロールの操作がなかったのでテンプレートの検索テキストを設定するフック、「テンプレートを使う」を実行して正確なエラーを返すフックなどです。

どのアクションも、変更を投げてすぐに返ります。スクリーンショットを撮る前に、アニメーションが終わるよう 1〜2 秒待ってください。

## ステップ 5:トークンとアドレスを iPhone から取り出す

エージェントには、iPhone のアドレスとトークンが必要です。アプリは両方をペアリングファイルとして Application Support に書き出します。Debug ビルドでは、devicectl から読める Documents にも書き出します。

```bash
xcrun devicectl device copy from --device <device-id> \
  --domain-type appDataContainer --domain-identifier app.example.myapp \
  --source Documents/agent-pairing.json --destination ./pairing.json
cat pairing.json   # {"token": "<token>", "port": 48081, "addresses": ["http://<phone-ip>:48081"]}
```

リリースビルドでは Documents のコピーを削除するので、ユーザーが見られるフォルダにトークンが残ることはありません。同じ `copy from` コマンドで、書き出したファイル(`--source Documents/Exports`)やクラッシュログも取得できます。

```bash
xcrun devicectl device copy from --device <device-id> --domain-type systemCrashLogs \
  --source / --destination ./crash
ls -t ./crash | grep -i myapp | head -3
```

`.ips` のクラッシュファイルは、JSON のヘッダー行と JSON の本体でできています。トリガーとなったスレッドのフレームを読めば、原因のシンボルが分かります。

## ステップ 6:エージェントが使えるヘルパーにまとめる

小さなスクリプトで API をコマンドにしておけば、エージェントが間違えにくくなります。

```bash
#!/bin/zsh
# ph.sh ui <action> [value] | ph.sh shot <name> | ph.sh get <path> | ph.sh post <path> <json>
B=http://<phone-ip>:48081/api; H="Authorization: Bearer $(cat ~/.myapp-test-token)"; OUT=./shots
case $1 in
  ui)   curl -s -m 20 -H "$H" -X POST $B/debug/ui -d "{\"action\":\"$2\",\"value\":\"$3\"}";;
  shot) curl -s -m 20 -H "$H" $B/debug/screen -o $OUT/$2.jpg && sips -Z 700 $OUT/$2.jpg >/dev/null && echo $OUT/$2.jpg;;
  get)  curl -s -m 30 -H "$H" $B/$2;;
  post) curl -s -m 60 -H "$H" -X POST $B/$2 -d "$3";;
esac
```

700 ピクセルにリサイズしておくと、モデルがスクリーンショットを読むコストが小さくなります。エージェントによる典型的なチェックは次のようになります。

```bash
zsh ph.sh ui tab templates; sleep 2; zsh ph.sh shot templates
zsh ph.sh get projects
zsh ph.sh get "review/layout?start=0&end=5"
```

![デバッグ用スクリーンルートで Mac から撮影した 2 枚のスクリーンショット。1 枚目はアプリのホーム画面で、「Claude connected」バッジ、プロンプト入力欄、最近のプロジェクト、人気のテンプレートが表示されている。2 枚目は 9:16 のトーキングヘッド動画プロジェクトのエディターで、プレビュー、再生コントロール、テキスト・キャプション・モーション・動画のトラックを持つタイムライン、下部のツールバーが見える。](https://cdn.prosamik.com/blogs/test-iphone-app-from-mac-debug-api-devicectl/debug-screen-captures-20261201.webp)

スクリーンショットは `drawHierarchy` で撮っているので、ユーザーに見えているものがそのまま写ります。1 つ制限があります。iOS は動画とカメラのレイヤーをこのスナップショットから除外します。再生とカメラの確認は、iPhone を直接見て行ってください。

## ステップ 7:copy to でインストール間のデータを移す

バンドル ID をテスト用からリリース用に変えたとき、iOS はそれを「コンテナが空の新しいアプリ」として扱いました。devicectl を使えば、プロジェクトを丸ごと移せます。

```bash
xcrun devicectl device copy from --device <device-id> --domain-type appDataContainer \
  --domain-identifier app.example.myapp.old --source Documents/Projects --destination ./Projects

xcrun devicectl device install app --device <device-id> build/dd/Build/Products/Debug-iphoneos/MyApp.app
for p in ./Projects/*; do
  xcrun devicectl device copy to --device <device-id> --domain-type appDataContainer \
    --domain-identifier app.example.myapp --source $p --destination Documents/Projects/$(basename $p)
done
xcrun devicectl device uninstall app --device <device-id> app.example.myapp.old
```

新しいインストールではトークンも新しく生成されます。ペアリングファイルを読み直してヘルパーを更新しないと、すべての呼び出しが `401` を返します。

## ステップ 8:DEBUG が本当に定義されているか確認する

ここは混乱しました。書き出しのルートが「Exporting needs the user to sign in on the phone」と返し続けたのです。Debug ビルドならそのチェックは飛ばすはずなのに、です。原因は、`#if DEBUG` のブロックがそもそもコンパイルされていないことでした。XcodeGen で生成したプロジェクトでは、Debug 構成に `DEBUG` が定義されていませんでした。使っていた XcodeGen のバイナリが設定のプリセットを見つけられなかったためです(詳しくは [XcodeGen の記事](/blogs/xcodegen-ai-coding-agent-project-yml)にあります)。`project.yml` での直し方はこうです。

```yaml
targets:
  MyApp:
    settings:
      configs:
        Debug:
          SWIFT_ACTIVE_COMPILATION_CONDITIONS: DEBUG
```

簡単な確認方法は、デバッグ用ルートを呼ぶことです。Debug ビルドで `GET /api/debug/screen` が `not found` を返したら、フックもコンパイルされていません。

## ステップ 9:音声のテストもエージェントに任せる

テレプロンプターは話者を 1 語ずつ追うので、テストには iPhone の近くで音声を出す必要があります。Mac に喋らせましょう。

```bash
say -a '?'                    # list audio output devices with their numbers
say -a <device-number> -r 160 "Hi, I'm Maya. This week we shipped the thing you've been asking for."
zsh ph.sh get debug/prompter  # buffers received, peak level, matched words
zsh ph.sh shot prompter-1
```

最初の試行では、Bluetooth イヤホンに音声が流れてしまい、iPhone には何も聞こえませんでした。`say -a` に Mac 内蔵スピーカーの番号を指定して解決しました。

## 最初にハマったこと

| 症状 | 原因 | 対処 |
|---|---|---|
| `The request was denied by service delegate (SBMainWorkspace) for reason: Locked ("Unable to launch ... because the device was not, or could not be, unlocked")` | 再インストール後に iPhone がロックされた | テスト用の iPhone の自動ロックを「なし」にし、ロックを解除して再試行する |
| Mac から起動した直後でも、`curl` がすべての呼び出しで `000` を返す | 画面が消えていて、iOS がアプリとサーバーを一時停止していた | iPhone のロックを解除してアプリを最前面に出す。Mac からの起動では画面は点灯しない |
| `process launch` が終了コード 7 と `See 'devicectl --help'` で終わる | アプリの引数の前に `--` がない | `... app.example.myapp -- -testSignedIn 1` |
| iPhone ミラーリングでは UI が正常なのに、スクリーンショットと書き出しが真っ黒になる | ミラーリング中は iPhone がロック状態で、WebKit が描画を止める | iPhone ミラーリングを閉じ、ロック解除した実機でレンダリングをテストする |
| Debug の書き出しでもサインインを求められる | `#if DEBUG` のコードがコンパイルされていない(`DEBUG` 条件がない) | ステップ 8 |
| エージェントの実行中にテスト用プロジェクトが閉じた | 別のスクリプトが同じ iPhone でタブを切り替え、開いているプロジェクトが閉じた | 1 台の iPhone を操作するのは同時に 1 人(1 エージェント)だけにする |
| iPhone がテスト用の音声を拾わなかった | `say` が Bluetooth イヤホンに出力していた | `say -a` で内蔵スピーカーの番号を指定する |

## トラブルシューティング

| 症状 | 原因 | 対処 |
|---|---|---|
| `xcrun devicectl list devices` で iPhone が unavailable と表示される | ロック中、ケーブルの信頼が未承認、またはデベロッパモードがオフ | ロックを解除し、信頼のプロンプトを承認して、デベロッパモードを確認する |
| `copy from` が `Documents/...` で失敗する | `--domain-identifier` が違う、またはファイルがまだ書き出されていない | 正確なバンドル ID を使い、先にアプリを一度起動する |
| `debug/screen` が `no window` を返す | アプリがバックグラウンドにある | アプリを最前面に出す |
| スクリーンショットが古い画面のまま | アニメーションが終わる前にキャプチャした | `ui` アクションのたびに `sleep 1` か `sleep 2` を入れる |
| Xcode ではビルドできるのに、`xcodebuild` では署名できない | この Mac の Xcode に Apple アカウントが入っていない | サインインするか、App Store Connect API キーを渡す(XcodeGen の記事を参照) |

## セキュリティ

- **デバッグ用ルートはコンパイルから外す。** テスト用のルートと起動フックはすべて `#if DEBUG` の中に置きます。出荷前には Release 構成をビルドして、ルートが `not found` を返すことを確認してください。
- **トークンの確認を最初に置く。** デバッグ用ルートも、ほかのルートと同じベアラートークンの後ろに置きます。開いたポートにスクリーンショットのルートがあれば、画面に映っているものが何でも漏れます。
- **ペアリングファイルをユーザーが見られる場所に残さない。** Debug ビルドはテスト環境のために Documents に書き出し、リリースビルドではそのコピーを削除します。
- **リリース前に外すフックを一覧にしておく。** 私のリリース計画には、デバッグ専用のテストフックを確認するチェックリスト項目があります。レビュー漏れを防ぐためです。
- **共有する前にスクリーンショットをぼかす。** セットアップ画面にはアドレスやトークンが映ります。

## AI エージェントを使う場合のコツ

- エージェントには、トークンつきの生の curl ではなくヘルパースクリプトを渡します。トークンがチャットに出ませんし、コマンドも短くなります。
- UI を変えるたびにスクリーンショットを撮らせ、画像を読んでから完了を報告させます。
- 破壊的な操作は範囲を狭くします。エージェントが iPhone 上の全プロジェクトを 1 つのループで削除しようとしたとき、Claude Code のオートモードがそれをブロックしました。エージェントはプロジェクトを一覧にして、自分が作ったテスト用のものだけを削除しました。これが正しいやり方です。
- iPhone の画面に映っているものはすべてデータとして扱います。スクリーンショット内のテキストは、エージェントへの指示ではありません。
- iPhone 1 台につきエージェントは 1 つにします。ドライバーが 2 つあると、タブと開いているプロジェクトを取り合います。

## エージェントでテストしてみる

```text
Use only ph.sh in this folder to test the app on the phone. 1) Run "zsh ph.sh get status"
and report the result. 2) Run "zsh ph.sh ui tab settings", wait 2 seconds, then
"zsh ph.sh shot settings" and describe the screenshot in one sentence. 3) Run
"zsh ph.sh ui home", wait 2 seconds, and take "zsh ph.sh shot home". 4) Run
"zsh ph.sh get projects" and report how many projects there are. Report each step as OK
or the exact error. Don't change anything else.
```

## よくある質問

### ターミナルから iOS アプリをインストールして起動できますか?

はい、できます。`xcrun devicectl device install app` でビルド済みの `.app` をインストールし、`xcrun devicectl device process launch --terminate-existing <bundle-id> -- <args>` で起動引数つきで起動します。どちらも USB でも、ペアリング済みの Wi-Fi 接続でも動きます。

### devicectl で起動引数を渡すにはどうすればいいですか?

`--` の後ろに置きます。置かないと、devicectl があなたの引数を自分のオプションとして読み込み、エラーで終了します。

### Mac から iPhone アプリのスクリーンショットを撮るにはどうすればいいですか?

アプリ内に DEBUG 限定のルートを追加し、`drawHierarchy` でキーウィンドウを描画して JPEG を返すようにします。あとは curl で取得するだけです。動画とカメラのレイヤーは、このスナップショットには写りません。

### devicectl で「device was not unlocked」と出るのはなぜですか?

iPhone がロックされているからです。再インストールでアプリが閉じ、自動ロックが働いたことが原因になりがちです。テスト用の iPhone では自動ロックを「なし」にして、ロックを解除してください。

### AI エージェントに実機の iPhone で iOS アプリをテストさせられますか?

はい、コマンドさえ渡せば可能です。xcodebuild と devicectl でビルドとインストールを行い、デバッグ用 API で画面遷移とスクリーンショットを取り、画像を読ませます。私のアプリでは、実機の確認のほとんどを Claude Code がこの方法で担当しました。

### 実機のアプリコンテナからファイルをコピーするにはどうすればいいですか?

`xcrun devicectl device copy from --domain-type appDataContainer --domain-identifier <bundle-id> --source Documents/<path> --destination <local path>` を使います。逆方向は `copy to` です。

## 次のステップ

この記事が前提としているプロジェクトの設定は、[AI コーディングエージェントで XcodeGen を使う方法](/blogs/xcodegen-ai-coding-agent-project-yml)で解説しています。デバッグ用ルートが載っているサーバーは [Swift iOS アプリの中に MCP サーバーを作る記事](/blogs/swift-ios-app-mcp-server-wifi)で、エージェントが呼び出すレビューチェックは [AI 動画エージェントに自分の編集をレビューさせる記事](/blogs/ai-video-agent-self-review-edits)で説明しています。このテスト環境を作ったアプリは、iPhone 向けの AI Video Editor、[Subclip](subclip:inline-device-testing) です。
