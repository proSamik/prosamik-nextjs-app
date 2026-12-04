---
title: AI コーディングエージェントで XcodeGen を使う方法(project.yml、DEBUG フラグ、起動引数、署名)
seoTitle: AI エージェントで XcodeGen を使う方法|project.yml と署名
description: Claude Code や Codex に iOS アプリを任せるための XcodeGen 入門です。project.yml、抜け落ちる DEBUG フラグ、entitlements、起動引数、API キーでの署名まで解説します。
category: Apple App Store
publishedAt: 2026-12-01T02:13:54+05:30
updatedAt: 2026-12-01T02:13:54+05:30
order: 100
readTime: 13 min
primaryKeyword: xcodegen 使い方
keywords: [xcodegen DEBUG フラグ, xcodegen project.yml 書き方, swift_active_compilation_conditions xcodegen, xcodegen entitlements, xcodegen swift package, xcodebuild allowprovisioningupdates api キー, claude code iosアプリ, codex xcode プロジェクト, xcodegen cannot find in scope, xcodebuild generic platform ios]
related: [test-iphone-app-from-mac-debug-api-devicectl, sign-in-with-apple-better-auth-ios-web, launch-ios-app-app-store-connect-api-agent, build-video-editor-app-iphone-swiftui]
subclipBlurb: Subclip の iPhone 向け AI Video Editor は 1 つの project.yml から生成されているので、Claude Code が Xcode プロジェクトを手で触らずにファイルやパッケージ、capability を追加できました。
rankizzBlurb: Rankizz は iOS や Xcode の解説記事が Google で上位表示されているか、AI 検索に引用されているかを追跡します。Web アプリ、REST API、MCP サーバーがあります。
---

AI コーディングエージェントは、テキストの編集は得意でも `project.pbxproj` の編集は苦手です。そこで XcodeGen の出番です。Xcode プロジェクト全体を短い `project.yml` から生成するので、エージェントは YAML と Swift ファイルを書き換え、`xcodegen generate` を実行して、ターミナルからビルドするだけで済みます。この記事を読み終えると、Swift パッケージ、フォルダリソース、entitlements、Info.plist のキーを備えた SwiftUI アプリ用の `project.yml`、XcodeGen が自動では付けてくれない Debug 設定、そして Xcode にサインインしていなくても App Store Connect API キーで署名できるビルドが手に入ります。

ここで紹介するのは、Claude Code が 3 日で作り上げた Subclip の AI Video Editor と同じ構成です。以下のエラーはすべて、そのビルド中に実際に起きたものです。ID やバンドル名はプレースホルダーに置き換えています。

![図:project.yml(ターゲット、パッケージ、entitlements、Info.plist、Debug の SWIFT_ACTIVE_COMPILATION_CONDITIONS 設定)を xcodegen generate に渡します。新しいファイルを追加するか YAML を変えるたびに実行し、.xcodeproj を書き出します。これは生成物なので手では編集しません。xcodebuild は generic/platform=iOS 向けに、専用の derived data パス、-allowProvisioningUpdates、App Store Connect API キーを使ってビルドし、devicectl がインストールして、ダブルダッシュの後ろに付けた引数で起動します。エージェントが編集するのは Swift ソースと project.yml だけです。新しいファイルを作ったら再生成しないと、ビルドが「cannot find X in scope」で失敗します。](https://cdn.prosamik.com/blogs/xcodegen-ai-coding-agent-project-yml/xcodegen-loop-diagram-20261201.webp)

## XcodeGen がエージェントと相性のいい理由

- **プロジェクトが読めます。** 実際のアプリの `project.yml` は 84 行です。エージェントは全体を読めますし、あなたも変更をレビューするときに全体を見渡せます。
- **変更が差分でレビューできます。** capability の追加は YAML 3 行で済みます。`.pbxproj` に生成 ID の塊が増えることはありません。
- **プロジェクトファイルでマージ衝突が起きません。** 2 つのエージェントが同時にファイルを追加しても、プロジェクトファイルを取り合うことはありません。どちらも再生成するだけです。
- **1 コマンドで元に戻せます。** Xcode プロジェクトがおかしな状態になっても、再生成すれば直ります。

その代わり、Xcode の UI はもう信頼できる情報源ではありません。Xcode のエディタで変えた設定は、次の `xcodegen generate` で消えます。エージェントにも自分にも「変更するのは `project.yml` だけ」と言い聞かせておいてください。

## 結論

1. `brew install xcodegen` を実行し、`project.yml` を書いて(例は Step 1)、`xcodegen generate` を実行します。
2. `xcodegen generate` が `No "debug config" settings found` と表示していないか確認します。表示された場合は、Debug 構成の下に `SWIFT_ACTIVE_COMPILATION_CONDITIONS: DEBUG` を自分で追加してください。追加しないと `#if DEBUG` のコードがビルドに含まれません。
3. entitlements と Info.plist のキーは `project.yml`(`entitlements.properties`、`info.properties`)に書きます。
4. Swift ファイルを追加するたびに再生成してから、`xcodebuild -destination 'generic/platform=iOS' -derivedDataPath <dir> -allowProvisioningUpdates` でビルドします。Mac の Xcode に Apple アカウントがない場合は、`-authenticationKeyPath`、`-authenticationKeyID`、`-authenticationKeyIssuerID` も付けます。
5. テスト用のフックは `#if DEBUG` の中で起動引数から読み取り、`devicectl ... -- -flag 1` で渡します。

## 検証環境

| 項目 | 内容 |
|---|---|
| XcodeGen | 2.44.1。`/usr/local/bin` に置いたスタンドアロンのバイナリです(重要な点なので Step 2 を参照) |
| Xcode | 27.2。作業の大半はコマンドラインのビルドだけです |
| アプリ | SwiftUI、Swift 6、iOS 18 以降、iPhone と iPad |
| パッケージ | ローカルの Swift パッケージ 1 つとリモート 4 つ(認証、アナリティクス、ZIP、課金) |
| エージェント | ターミナルの Claude Code |
| プレースホルダー | `app.example`、`MyApp`、`<team-id>`、`<asc-key-id>`、`<issuer-id>`、`<device-id>` |

## Step 1:project.yml を書く

実際のファイルを短くしたものです。アプリでよく必要になる部分を一通り入れています。

```yaml
name: MyApp
options:
  bundleIdPrefix: app.example
  deploymentTarget:
    iOS: "18.0"
settings:
  base:
    DEVELOPMENT_TEAM: <team-id>
    CODE_SIGN_STYLE: Automatic
    SWIFT_VERSION: "6.0"
    TARGETED_DEVICE_FAMILY: "1,2"        # iPhone and iPad
packages:
  MyCore:
    path: MyCore                          # local Swift package
  RevenueCat:
    url: https://github.com/RevenueCat/purchases-ios-spm.git
    from: 5.43.0
targets:
  MyApp:
    type: application
    platform: iOS
    sources:
      - path: Sources
      - path: Resources/web               # copied as a folder, not as loose files
        type: folder
        buildPhase: resources
    dependencies:
      - package: MyCore
      - package: RevenueCat
        product: RevenueCat
    entitlements:
      path: MyApp.entitlements
      properties:
        com.apple.developer.applesignin: [Default]
    info:
      path: Info.plist
      properties:
        CFBundleDisplayName: My App
        UILaunchScreen: {}
        ITSAppUsesNonExemptEncryption: false
        UISupportedInterfaceOrientations: [UIInterfaceOrientationPortrait]
        UISupportedInterfaceOrientations~ipad: [UIInterfaceOrientationPortrait, UIInterfaceOrientationPortraitUpsideDown, UIInterfaceOrientationLandscapeLeft, UIInterfaceOrientationLandscapeRight]
        NSAppTransportSecurity:
          NSAllowsLocalNetworking: true
        NSCameraUsageDescription: Record yourself with the teleprompter.
    settings:
      base:
        PRODUCT_BUNDLE_IDENTIFIER: app.example.myapp
        GENERATE_INFOPLIST_FILE: NO
        SWIFT_STRICT_CONCURRENCY: minimal
      configs:
        Debug:
          SWIFT_ACTIVE_COMPILATION_CONDITIONS: DEBUG
```

続いて、こちらを実行します。

```bash
xcodegen generate
```

数秒で `Created project at .../MyApp.xcodeproj` と表示されれば成功です。その後に `No "... config" settings found` の行が出ていないことも確認してください(Step 2 で説明します)。XcodeGen は YAML から `.xcodeproj`、`Info.plist`、`.entitlements` ファイルを書き出すので、この 3 つは生成物として扱います。便利なので生成されたプロジェクトも git に入れていますが(`.gitignore` にコメントで書いてあります)、手で編集する人はいません。

いくつか選択の理由を補足します。

- **Web アセットは `type: folder`。** このアプリは入れ子のフォルダを持つ Web レンダラーを同梱しています。フォルダ参照にするとパス構造が保たれます。通常のソースとして追加すると、すべてのファイルがバンドル直下に平らに展開されてしまいます。
- **iPad の向き。** `TARGETED_DEVICE_FAMILY: "1,2"` にした場合、iPad 版には 4 方向すべてが必要です。足りないと App Store へのアップロードが拒否されます。iPhone は縦向きだけで構いません。
- **利用目的の説明文もここに書く。** カメラ、マイク、写真、音声認識、ローカルネットワークの文言はすべて `info.properties` にあるので、レビュアーは権限の文言を 1 か所で確認できます。

## Step 2:DEBUG を本当に効かせる

このビルドで一番分かりにくかったバグです。Debug ビルドでは、書き出し時のサインインの確認を飛ばすつもりでした。次のようなコードです。

```swift
#if DEBUG
if ProcessInfo.processInfo.arguments.contains("-testSignedIn") { return true }
#endif
```

ところが、まったく動きませんでした。書き出しのルートは「書き出しには、スマホでのサインインが必要です」と返し続けます。原因は、生成された Debug 構成に `DEBUG` コンパイル条件が定義されておらず、`#if DEBUG` のブロックがすべてビルドから黙って外れていたことでした。

通常、XcodeGen は組み込みの設定プリセットから `DEBUG`(とその他の Debug 用デフォルト)を追加します。プリセットはバイナリの隣にある `share/xcodegen` フォルダに入っています。私の `xcodegen` は、そのフォルダなしで `/usr/local/bin` にコピーしただけのバイナリだったので、プリセットが見つかりませんでした。メッセージは出ているのですが、読み飛ばしやすい場所にあります。

```text
Created project at .../MyApp.xcodeproj
No "base" settings found
No "debug config" settings found
No "release config" settings found
No "iOS" settings found
```

この記事を書きながら確かめました。そのバイナリで最小限の `project.yml` を生成すると、`SWIFT_ACTIVE_COMPILATION_CONDITIONS` は 1 件も出力されません。きれいな直し方は、プリセットも入る Homebrew で XcodeGen を入れ直すことです。どのインストール方法でも使えるのは、条件を明示的に書く方法で、このアプリもそうしています。

```yaml
    settings:
      configs:
        Debug:
          SWIFT_ACTIVE_COMPILATION_CONDITIONS: DEBUG
```

確認するには、Debug をビルドして、`#if DEBUG` の中にしかないものを呼びます。私のアプリではスクリーンショット用のルートがそれで、`not found` が返ってくるならフラグが設定されていません。このルートを使ったデバイステスト環境は、[debug API と devicectl で Mac から iPhone アプリをテストする方法](/blogs/test-iphone-app-from-mac-debug-api-devicectl)で紹介しています。

## Step 3:新しいファイルを作るたびに再生成する

XcodeGen は生成するときに `Sources/` をスキャンします。その後に作ったファイルは、ビルドからは見えません。

```text
/.../Sources/UI/EditorView.swift:125:25: error: cannot find 'CanvasOverlay' in scope
** BUILD FAILED **
```

`CanvasOverlay.swift` はディスク上にありました。ただ、まだプロジェクトに入っていなかっただけです。`xcodegen generate` を実行してから、もう一度ビルドしてください。このエラーはコードのバグに見えるので、放っておくとエージェントが呼び出し側を「直し」始めます。ルールとしてエージェントへの指示に入れておきましょう。

```text
After creating, renaming or deleting any Swift file, or editing project.yml,
run `xcodegen generate` before building. Never edit the .xcodeproj directly.
```

## Step 4:予測できる場所にターミナルからビルドする

どの iOS デバイス向けでもビルドできるようにして、derived data のフォルダは自分で指定し、必要な行だけを残します。

```bash
xcodegen generate
xcodebuild -project MyApp.xcodeproj -scheme MyApp -configuration Debug \
  -destination 'generic/platform=iOS' -derivedDataPath build/dd \
  -allowProvisioningUpdates build 2>&1 | grep -E "error:|BUILD (SUCCEEDED|FAILED)" | sort -u
```

- **`generic/platform=iOS`** は、特定の iPhone をつながなくてもデバイス向けにコンパイルできます。コンパイルだけ確認したいときに向いています。
- **`-derivedDataPath`** を指定すると、`.app` が分かりやすい場所(`build/dd/Build/Products/Debug-iphoneos/MyApp.app`)に出力されます。インストールのコマンドが Xcode のハッシュ付きフォルダに依存しません。プロジェクトを新しいフォルダに移したときも、ビルドは新しい derived data フォルダに出力されたので、古いビルド成果物が混ざることはありませんでした。
- **grep** は、数百行のビルドログをエージェントのコンテキストに入れないための工夫です。エージェントに必要なのはエラーと結果だけです。

エディタに `No such module` のようなエラーが出ても、ターミナルのビルドは成功する場合があります。それは Xcode のインデックスの問題で、ビルドの問題ではありません。パッケージの解決が終われば消えます。信じるのは `BUILD SUCCEEDED` です。

## Step 5:SwiftUI との名前の衝突に注意する

生成されたプロジェクトでも、Swift のルールは変わりません。ただ、エージェントは型を短時間でたくさん追加します。私のアプリには独自の `TimelineView`(エディタのタイムライン)がありました。あとでエージェントがアニメーション用に SwiftUI の `TimelineView(.animation)` を使ったところ、コンパイラはアプリ側の型を選んでしまいました。

```text
error: missing argument label 'model:' in call
error: missing arguments for parameters 'pps', 'onSelect', 'onAnnotation' in call
```

直し方は、修飾して書くことでした。

```swift
SwiftUI.TimelineView(.animation) { context in
    // ...
}
```

もっといいのは、自作の型に SwiftUI のビュー名(`TimelineView`、`Canvas`、`Layout`)をつけないことです。エージェントが新しい画面を書くたびに、同じ衝突が起こりうるからです。

## Step 6:capability は YAML に足して、API キーで署名する

Sign in with Apple の追加は、`entitlements.properties` に 3 行足すだけでした。ところが次のビルドが失敗しました。

```text
error: No Accounts: Add a new account in Accounts settings.
error: Provisioning profile "iOS Team Provisioning Profile: *" doesn't include the com.apple.developer.applesignin entitlement.
```

この Mac は **Xcode、Settings、Accounts** に Apple アカウントがなかったため、Xcode はワイルドカードのチームプロファイルにフォールバックしました。ワイルドカードのプロファイルは Sign in with Apple を持てません。Xcode にサインインする代わりに、アップロードですでに使っている App Store Connect の API キーで `xcodebuild` を認証させました。

```bash
xcodebuild -project MyApp.xcodeproj -scheme MyApp -configuration Debug \
  -destination 'generic/platform=iOS' -derivedDataPath build/dd -allowProvisioningUpdates \
  -authenticationKeyPath ~/.appstoreconnect/private_keys/AuthKey_<asc-key-id>.p8 \
  -authenticationKeyID <asc-key-id> -authenticationKeyIssuerID <issuer-id> build
```

`BUILD SUCCEEDED` と表示され、Xcode が capability 付きのアプリ専用プロファイルを作ります。以降、そのセッションのビルドでは同じ 3 つのフラグを使いました。シェル変数に入れておけば、エージェントが毎回打ち直す必要はありません。Sign in with Apple 側の話(App ID、キー、サーバー)は[1 つの Better Auth サーバーで Sign in with Apple を設定する方法](/blogs/sign-in-with-apple-better-auth-ios-web)に、API キーの作り方は[App Store Connect API で自動化する方法](/blogs/launch-ios-app-app-store-connect-api-agent)にまとめています。

`.p8` ファイルはリポジトリの外(私は `~/.appstoreconnect/private_keys/`)に置き、`.gitignore` で `*.p8`、`*.p12`、`*.mobileprovision` を除外してください。エージェントに渡すのはキーのパスだけです。キーの中身をチャットに貼らないでください。

## Step 7:テスト用フックには起動引数を使う

テスト用の状態は起動引数に持たせます。起動引数はその 1 回の起動にしか存在せず、出荷されません。読み取りは `#if DEBUG` の中で行います。

```swift
#if DEBUG
// "-skipOnboarding 1" also appears in UserDefaults' argument domain for this launch only.
if UserDefaults.standard.bool(forKey: "skipOnboarding") { onboarded = true }
#endif
```

ターミナルからは `--` の後ろに付けて渡します。

```bash
xcrun devicectl device install app --device <device-id> build/dd/Build/Products/Debug-iphoneos/MyApp.app
xcrun devicectl device process launch --device <device-id> --terminate-existing \
  app.example.myapp -- -skipOnboarding 1 -testSignedIn 1
```

`--` がないと、devicectl は `-skipOnboarding` を自分のオプションとして読み取って失敗します。Xcode を使う場合は、同じ引数をスキームに入れます。XcodeGen はスキームの引数も生成できますが、私はテストごとにエージェントが設定できるよう、コマンドラインに残しました。

## Step 8:ループを 1 本のスクリプトにまとめる

エージェントは同じ 4 つのコマンドを何十回も実行しました。スクリプトにしておくと、ループが 1 行で済み、失敗にも気づきやすくなります。

```bash
#!/bin/zsh
# dev.sh [launch args...]   regenerate, build, install and launch on the test phone
set -e
xcodegen generate >/dev/null
xcodebuild -project MyApp.xcodeproj -scheme MyApp -configuration Debug \
  -destination 'generic/platform=iOS' -derivedDataPath build/dd -allowProvisioningUpdates \
  $ASC_KEY_FLAGS build 2>&1 | grep -E "error:|BUILD (SUCCEEDED|FAILED)" | sort -u
xcrun devicectl device install app --device $TEST_DEVICE build/dd/Build/Products/Debug-iphoneos/MyApp.app >/dev/null
xcrun devicectl device process launch --device $TEST_DEVICE --terminate-existing app.example.myapp -- "$@"
```

`ASC_KEY_FLAGS` と `TEST_DEVICE` は、リポジトリではなくシェルのプロファイルに設定してください。

## 最初にハマったところ

| 症状 | 原因 | 対処 |
|---|---|---|
| `#if DEBUG` のフックが動かず、Debug の書き出しでもサインインを求められた | XcodeGen が設定プリセットを見つけられず、Debug 構成に `DEBUG` 条件がなかった | `configs: Debug` に `SWIFT_ACTIVE_COMPILATION_CONDITIONS: DEBUG` を書くか、プリセット付きで XcodeGen を入れ直す |
| ファイルがあるのに `cannot find 'CanvasOverlay' in scope` | 新しいファイルを作ったあと、プロジェクトを再生成していない | ファイルを追加するたびに `xcodegen generate` |
| `TimelineView(.animation)` で `missing argument label 'model:' in call` | アプリ独自の `TimelineView` が SwiftUI のものを隠していた | `SwiftUI.TimelineView` と書くか、自作の型の名前を変える |
| `No Accounts` と `Provisioning profile "iOS Team Provisioning Profile: *" doesn't include the com.apple.developer.applesignin entitlement` | Xcode に Apple アカウントがなく、アプリ専用のプロファイルがない | App Store Connect の API キーと一緒に `-allowProvisioningUpdates` |
| iPad のアップロードが拒否される | ユニバーサルアプリなのに iPad の向きが縦だけ | `UISupportedInterfaceOrientations~ipad` に 4 方向すべて |
| エディタには `No such module`、ターミナルのビルドは成功 | Xcode のインデックスがパッケージをまだ解決していない | 無視してビルド結果を信じる |

## トラブルシューティング

| 症状 | 原因 | 対処 |
|---|---|---|
| `xcodegen generate` が `No "debug config" settings found` と出力する | バイナリの隣に設定プリセットがない | Homebrew で入れ直すか、`SWIFT_ACTIVE_COMPILATION_CONDITIONS` などの Debug 値を自分で書く |
| Xcode で変えた設定が消えた | `xcodegen generate` で上書きされた | `project.yml` に書く |
| 手で足した `Info.plist` のキーが消えた | XcodeGen は `info.properties` から `Info.plist` を書き出す | キーは YAML に足す |
| YAML にパッケージを足したのに見つからない | ターゲットの `dependencies` に載せていない | `- package: Name` を足す(複数のプロダクトがあれば `product:` も) |
| 実行時にリソースの読み込み先がずれる | ソースとして追加したためフォルダが平らに展開された | `buildPhase: resources` と `type: folder` |
| ビルドが遅く、ログでエージェントのコンテキストが埋まる | ログ全文を出力している | `error:` と `BUILD` を grep で絞る |

## セキュリティ

- **署名キーはリポジトリにもチャットにも入れない。** `.p8` のパスはコマンドラインに書き、ファイルはホームフォルダに置き、`.gitignore` で `*.p8`、`*.p12`、`*.mobileprovision` を除外します。
- **テスト用フックはコンパイルで外す。** フックとデバッグ用ルートはすべて `#if DEBUG` の中に入れ、`DEBUG` が Debug でしか定義されないことを確認します。出荷前に一度 Release をビルドして、フックが消えていることを確かめてください。
- **YAML の差分をレビューする。** capability や利用目的の説明文は、アプリにできることを変えます。YAML では短いので、必ず読んでください。
- **`info.properties` に秘密を入れない。** そこに書いたものはすべてアプリバンドルに入り、ダウンロードした人なら誰でも読めます。詳しくは [iOS アプリと AI コーディングセッションから秘密情報を遠ざける方法](/blogs/keep-secrets-out-of-ios-app-ai-coding-agents)をどうぞ。

## AI エージェントに任せるなら

- 「変更するのは `project.yml` と Swift ファイルだけ。ファイルを変えたら再生成する。`.xcodeproj` は絶対に直接編集しない」と伝えます。
- ビルド用のスクリプトを渡します。エージェントのコンテキストに入るのは、ビルド 1 回あたり数百行ではなく 2 行です。
- キーのパスは読ませても、キーの中身は読ませません。署名用のフラグは環境変数に入れておけば、表示せずに使えます。
- ビルドエラーが存在するはずのシンボルを指しているときは、コードを触る前に再生成させます。
- capability、パッケージ、権限の文言を追加したときは、報告に YAML の差分を含めるよう頼みます。

## エージェントでテストする

```text
In this repo: 1) Show me the Debug settings in project.yml and confirm that
SWIFT_ACTIVE_COMPILATION_CONDITIONS includes DEBUG. 2) Run xcodegen generate. 3) Build
with xcodebuild for generic/platform=iOS into build/dd and print only error lines and the
BUILD result. 4) Tell me the path of the built .app. Report each step as OK or the exact
error. Don't change anything else.
```

## よくある質問

### XcodeGen は DEBUG フラグを自動で設定してくれますか?

通常は、設定プリセットを通じて自動で設定されます。XcodeGen がプリセットを見つけられない場合(私のは `share/xcodegen` フォルダのないスタンドアロンのバイナリでした)、`No "debug config" settings found` と表示され、Debug 構成に `DEBUG` 条件が入りません。Homebrew で入れ直すか、`configs: Debug` の下に `SWIFT_ACTIVE_COMPILATION_CONDITIONS: DEBUG` を自分で追加してください。

### ファイルがあるのに「cannot find X in scope」と出るのはなぜですか?

プロジェクトを生成したあとにファイルを作ったからです。`xcodegen generate` を実行して新しいファイルをターゲットに加え、もう一度ビルドしてください。

### 生成された .xcodeproj は commit すべきですか?

どちらでも動きます。私は便利なので git に入れていますが、あくまで生成物として扱っています。信頼できる情報源は `project.yml` で、プロジェクトを手で編集する人はいません。

### XcodeGen で entitlements を追加するには?

ターゲットの下に `entitlements.path` を指定し、`entitlements.properties` にキーを並べます。たとえば `com.apple.developer.applesignin: [Default]` です。`.entitlements` ファイルは XcodeGen が書き出します。

### Xcode に Apple アカウントがなくても、xcodebuild でプロビジョニングプロファイルを作れますか?

作れます。`-allowProvisioningUpdates` に App Store Connect の API キー(`-authenticationKeyPath`、`-authenticationKeyID`、`-authenticationKeyIssuerID`)を組み合わせてください。Xcode が必要なアプリ専用のプロファイルを作ってくれます。

### XcodeGen は AI コーディングエージェントに向いていますか?

向いています。エージェントが編集するのは生成されたプロジェクトファイルではなく短い YAML で、変更はレビューしやすく、1 コマンドでプロジェクトを最初から作り直せます。

## 次のステップ

実機のビルドをターミナルから動かして確かめたい方は、[debug API と devicectl で Mac から iPhone アプリをテストする方法](/blogs/test-iphone-app-from-mac-debug-api-devicectl)をどうぞ。この `project.yml` が属するアプリ全体は[Subclip の AI Video Editor のアーキテクチャ](/blogs/build-video-editor-app-iphone-swiftui)で、スクリプトからのアップロードや TestFlight は [App Store Connect API で自動化する方法](/blogs/launch-ios-app-app-store-connect-api-agent)で紹介しています。このアプリは [Subclip](subclip:inline-xcodegen) の iPhone 向け AI Video Editor です。
