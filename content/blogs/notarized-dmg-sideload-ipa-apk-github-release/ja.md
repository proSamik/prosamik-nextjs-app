---
title: 公証済み DMG、サイドロード用 IPA、APK を 1 つの GitHub リリースで配布する方法
seoTitle: 公証済み DMG、IPA、APK を 1 つのリリースで配布する方法
description: 1 本のスクリプトで公証済みの Mac 用 DMG、サイドロード用 IPA、署名済み APK をビルドし、SHA256SUMS を書いて GitHub リリースにアップロードします。実際のコマンドと確認方法つきです。
category: デプロイ
publishedAt: 2026-12-12T10:44:00+05:30
updatedAt: 2026-12-12T10:44:00+05:30
order: 158
readTime: 16 min
primaryKeyword: Mac アプリ 公証 GitHub リリース
keywords: [Mac アプリ 公証 GitHub リリース, notarize mac app github release, notarytool submit wait, stapler staple dmg, spctl Notarized Developer ID, Developer ID DMG 公証 スクリプト, サイドロード IPA AltStore Sideloadly, 署名なし IPA サイドロード, apksigner verify リリース APK, SHA256SUMS GitHub リリース, gh release upload clobber]
related: [change-bundle-id-without-losing-settings-ios-macos-android, electron-release-pipeline-multi-os-resumable, homebrew-cask-tap-mac-app, launch-mac-app-with-payments]
subclipBlurb: Subclip は MCP サーバーをつなげる macOS アプリを持つ AI 動画エディタで、リリースごとに短いインストール手順の動画を撮るのに向いています。
rankizzBlurb: Rankizz はリリースやデプロイのガイドが Google で順位を取れているか、AI 検索に引用されているかを追跡します。Web アプリ、REST API、MCP サーバーがあります。
---

Mac アプリを App Store の外で配布するには、**Developer ID Application** 証明書と hardened runtime で署名し、`notarytool` で Apple の公証サービスに送り、`stapler` でチケットをステープルして、`spctl` で結果を確認します。`spctl` が **"source=Notarized Developer ID"** と言えば OK です。同じプロジェクトに iPhone/iPad アプリと Android アプリもあるなら、1 本のスクリプトで 3 つのインストール用ファイルをビルドし、チェックサムを書き、まとめて GitHub リリースに添付できます。

この記事では、私のオープンソースプロジェクト 2 つにある `scripts/release-assets.sh` を順に見ていきます。**Mirror Howl**([GitHub](https://github.com/proSamik/mirror-howl)、[プロジェクトページ](/projects/mirror-howl))はカメラのシステム拡張つきの Mac 用 DMG、iPhone と iPad 用の IPA、Android 用の APK を出します。**Panda Stream**([GitHub](https://github.com/proSamik/panda-stream)、[プロジェクトページ](/projects/panda-stream))は Mac 用 DMG と iPad 用 IPA、それに TestFlight です。そのあと、実際の v0.4.0 と v1.2.0 のリリースファイルを `spctl`、`stapler`、`codesign`、`apksigner`、`shasum` で検証して、正しい出力がどう見えるかを示します。チーム ID は `<team-id>` に置き換えています。

```app-card
mirror-howl
```

![Mac 上の Mirror Howl のデバイス一覧:画面を共有中のペアリング済み iPhone、接続済みの iPad、realme narzo N53 の Android スマホ 2 台(1 台は未接続、もう 1 台は画面を共有して表示中)。それぞれに Webcam スイッチ、Start または Stop Sharing、Open があり、上部に Pair New Device と設定の歯車があります。](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-device-list.webp)

```app-card
panda-stream
```

![ライトモードの Mac 上の Panda Stream Sender のウインドウ:Status は Streaming to iPad、This Mac(名前はぼかし)、Source は Built-in Display、Screen Recording は許可済み、ペアリング ID と Forget ボタンつきの信頼済み iPad が 1 台、System、Light、Dark の外観切り替え。](https://cdn.prosamik.com/portfolio/projects/panda-stream/mac-sender.webp)

![図:scripts/release-assets.sh は 1 つのタグから 3 つのインストール用ファイルを作ります。タグ v0.4.0 のクリーンなチェックアウトと project.yml のバージョンが 3 つの行に流れます。Mac:xcodebuild で Release を署名なしでビルドし、Developer ID、hardened runtime、タイムスタンプつきで codesign、notarytool submit を wait つきで実行してから app、次に DMG を stapler staple し、.dmg について spctl が Notarized Developer ID と報告します。iPhone と iPad:iOS 向けに署名なしで xcodebuild し、App Group つきでアドホック署名(Mirror Howl)するか署名を取り除き(Panda Stream)、Payload フォルダを zip にして、AltStore と Sideloadly が再署名する -sideload.ipa を作ります。Android:Gradle の assembleRelease で、リポジトリの外に置いたリリース鍵により APK Signature Scheme v2 で署名し、.apk を作ります。3 つとも SHA256SUMS.txt に入り、gh release upload を clobber つきで実行します。](https://cdn.prosamik.com/blogs/notarized-dmg-sideload-ipa-apk-github-release/release-pipeline-20261212.webp)

## 結論から

```bash
# Mac: sign inside out, notarize, staple, wrap in a DMG, sign, notarize, staple, check
codesign --force --options runtime --timestamp --sign "Developer ID Application" --entitlements app.plist "MyApp.app"
ditto -c -k --keepParent "MyApp.app" app.zip
xcrun notarytool submit app.zip --key AuthKey_<key-id>.p8 --key-id <key-id> --issuer <issuer-id> --wait
xcrun stapler staple "MyApp.app"
hdiutil create -volname "MyApp 1.0" -srcfolder dmg-folder -fs HFS+ -format UDZO MyApp-1.0.dmg
codesign --sign "Developer ID Application" --timestamp MyApp-1.0.dmg
xcrun notarytool submit MyApp-1.0.dmg --key AuthKey_<key-id>.p8 --key-id <key-id> --issuer <issuer-id> --wait
xcrun stapler staple MyApp-1.0.dmg
spctl -a -vv -t open --context context:primary-signature MyApp-1.0.dmg   # source=Notarized Developer ID

# Then the sideload IPA (unsigned or ad-hoc), the APK, checksums and the upload
shasum -a 256 MyApp-1.0.dmg MyApp-1.0-sideload.ipa MyApp-1.0.apk > SHA256SUMS.txt
gh release upload v1.0 MyApp-1.0.dmg MyApp-1.0-sideload.ipa MyApp-1.0.apk SHA256SUMS.txt --clobber
```

ここから先では、各行の意味、まずいリリースを止めるチェック、ダウンロードしたリリースの検証方法を説明します。

## 使った環境

| 項目 | 内容 |
|---|---|
| Mac | MacBook Air、macOS 27.2.1、`notarytool`、`stapler`、`spctl` が入った Xcode |
| スクリプト | `proSamik/mirror-howl` の `scripts/release-assets.sh`(218 行)と `proSamik/panda-stream` のもの(378 行) |
| 確認したリリース | Mirror Howl v0.4.0、Panda Stream v1.2.0。`gh release download` で作業用フォルダにダウンロードし、終わったら削除 |
| Android のツール | Android build tools 37.0.0(`apksigner`、`aapt2`) |
| プレースホルダー | `<team-id>`、`<key-id>`、`<issuer-id>`、`<name>` |

## リリースに入るもの

| プロジェクト | ファイル | サイズ | 中身 |
|---|---|---|---|
| Mirror Howl v0.4.0 | `Mirror-Howl-0.4.0.dmg` | 7,982,761 バイト | Mac アプリ。Developer ID 署名、公証、ステープル済み |
| | `Mirror-Howl-0.4.0-sideload.ipa` | 3,701,394 バイト | AltStore と Sideloadly 用の iPhone/iPad アプリ |
| | `Mirror-Howl-0.4.0.apk` | 25,819,664 バイト | Android アプリ |
| | `SHA256SUMS.txt` | 273 バイト | 上の 3 つのチェックサム |
| Panda Stream v1.2.0 | `Panda-Stream-Sender-1.2.0.dmg` | 2,717,044 バイト | Mac アプリ。公証済み |
| | `Panda-Stream-1.2.0-sideload.ipa` | 2,866,479 バイト | iPad アプリ。署名なし |
| | `Panda-Stream-1.2.0-SHA256SUMS.txt` | 194 バイト | チェックサム |

Panda Stream の iPad アプリは同じスクリプトから TestFlight にも送られます。README の [Download](https://github.com/proSamik/panda-stream#download) セクションに両方の入手方法があり、Mirror Howl のものは [Install](https://github.com/proSamik/mirror-howl#install) にあります。[Mirror Howl](/projects/mirror-howl) と [Panda Stream](/projects/panda-stream) のプロジェクトページには、スクリーンショット、機能、すべてのダウンロードがまとまっています。

## 最初に一度だけ用意するもの

- **Developer ID Application 証明書**をログインキーチェーンに(Apple Developer Program)。App Store の外で Gatekeeper が信頼するのはこれです。
- `notarytool` 用の **App Store Connect API キー**(`.p8`、キー ID、発行者 ID)。Mirror Howl は `~/.mirror-howl/release.env` から、Panda Stream は `~/.appstoreconnect/panda-stream.env` から読みます。キーファイルは `~/.appstoreconnect/private_keys/` に置きます。どれもリポジトリには入れません。
- Mac アプリが制限付きの機能を使うなら **Developer ID のプロビジョニングプロファイル**。Mirror Howl のカメラはシステム拡張なので、アプリに `com.apple.developer.system-extension.install` が必要で、アプリと拡張の両方にプロファイルが要ります。
- リポジトリの外に置いた **Android のリリース鍵**。Mirror Howl は `~/.mirror-howl/keystore.properties` を読みます。`install-android.sh --release` は初回に鍵を作り、「Keep it: every update must be signed with it.」(なくさないこと。アップデートはすべてこの鍵で署名する必要があります)と警告します。
- リポジトリへの書き込み権限でサインインした **`gh`**。リリースはあらかじめ作っておきます(`gh release create v0.4.0`)。

スクリプトの `--help` は、ファイル先頭のコメントブロックを出力して同じ一覧を表示します(`sed` の行範囲はそのブロックに合わせておかないと、コードの行まで出てしまいます)。

```text
Builds the files people install directly for the current version (project.yml MARKETING_VERSION) and uploads them
to the matching GitHub release (v<version>):

  Mirror-Howl-<version>.dmg           Mac app, Developer ID signed, notarized and stapled
  Mirror-Howl-<version>-sideload.ipa  iPhone and iPad app for AltStore, Sideloadly and similar (re-signed by them)
  Mirror-Howl-<version>.apk           Android app, signed with the release key in ~/.mirror-howl
  SHA256SUMS.txt                      checksums of the above

  scripts/release-assets.sh                 build everything and upload it
  scripts/release-assets.sh --no-upload     build only (files stay in the output folder)
  scripts/release-assets.sh --testflight    also archive the iPhone and iPad app and upload it to TestFlight
  scripts/release-assets.sh --only mac,ios,android   build only some of them
```

## ステップ 0:違うコミットからはビルドしない

リリースファイルはタグと一致していなければいけません。Mirror Howl のスクリプトは `project.yml` からバージョンを読み、HEAD がそのタグを含み、未コミットの変更がない場合以外は止まります。

```bash
VERSION="$(sed -n 's/^ *MARKETING_VERSION: *"\{0,1\}\([0-9.]*\)"\{0,1\}$/\1/p' project.yml | head -1)"
TAG="v$VERSION"
if ! git merge-base --is-ancestor "$TAG" HEAD 2>/dev/null || [ -n "$(git status --porcelain)" ]; then
  [ "${ALLOW_UNTAGGED:-0}" = 1 ] || fail "HEAD is not a clean checkout of $TAG. Tag the release first (or ALLOW_UNTAGGED=1 to build anyway)."
fi
```

「HEAD と等しい」ではなく「HEAD に含まれる」にしているのはわざとです。TestFlight のステップが、タグのあとに上げたビルド番号をコミットするからです。Panda Stream は、何かをビルドする前に、iPad と Mac のプロジェクトが同じ `MARKETING_VERSION` を持っていることと、GitHub リリースが存在することも確認します。

## ステップ 1:Mac アプリをビルドし、内側から署名する

Mirror Howl は `xcodebuild` で署名なしでビルドしてから署名します。こうするとリリースの署名 ID とエンタイトルメントが、スクリプトに書いたとおりになります。

```bash
XCODE_SETTINGS=(BUNDLE_ID_PREFIX="$PREFIX" DEVELOPMENT_TEAM="$TEAM" TeamIdentifierPrefix="$TEAM." CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO CODE_SIGN_IDENTITY=)
xcodebuild -project MirrorHowl.xcodeproj -scheme MirrorHowlMac -configuration Release -destination 'generic/platform=macOS' \
  -derivedDataPath "$WORK/mac" "${XCODE_SETTINGS[@]}" -quiet build
```

`TeamIdentifierPrefix` を手で渡しているのは、署名をオフにすると空になるのに、カメラ拡張の Info.plist にある Mach サービス名がそれを必要とするからです。

次に Developer ID のプロファイルをコピーし、PlistBuddy でエンタイトルメントを書き、入れ子になった拡張を、それを含むアプリより**先に**署名します(外側のバンドルに署名すると内側が封印されるので、内側を先に確定させる必要があります)。

```bash
sign=(codesign --force --options runtime --timestamp --sign "Developer ID Application")
"${sign[@]}" --entitlements "$WORK/camera.plist" "$ext"
"${sign[@]}" --entitlements "$WORK/mac.plist" "$app"
codesign --verify --deep --strict "$app"
```

- `--options runtime` は **hardened runtime** をオンにします。公証に必須です。
- `--timestamp` は Apple の安全なタイムスタンプを付けます。これも必須で、証明書の期限が切れたあとも署名を有効に保ちます。
- `get-task-allow` エンタイトルメントは付けません。Xcode が開発ビルドに付けるデバッグ用の権限で、公証では拒否されます。

Panda Stream は代わりに、Developer ID の手動署名を強制する小さな xcconfig でアーカイブし、先に進む前に結果を確認します。

```bash
sig="$(codesign -dvv "$app" 2>&1)"; ents="$(codesign -d --entitlements - "$app" 2>/dev/null)"
[[ "$sig" == *"Authority=Developer ID Application"* ]] || fail "the Mac app is not signed with Developer ID."
[[ "$sig" == *"(runtime)"* ]] || fail "the Mac app does not use the hardened runtime."
[[ "$ents" != *get-task-allow* ]] || fail "the Mac app still allows debugging (get-task-allow)."
assert_no_secrets "$app"
```

`assert_no_secrets` は、開発者の git 管理外の `Config/Secrets.local.xcconfig` にある値(ストリームキー、API キー)をすべて、ビルドしたアプリの中から grep で探します。ビルド時にもコマンドラインでそれらを空にしています。公開ビルドにメンテナー個人のデフォルト値が入っていてはいけません。

## ステップ 2:アプリを公証してステープルし、次に DMG

```bash
NOTARY=(--key "$ASC_KEY_PATH" --key-id "$ASC_KEY_ID" --issuer "$ASC_ISSUER_ID")
notarize() { xcrun notarytool submit "$1" "${NOTARY[@]}" --wait --timeout 1h | tail -3; }

ditto -c -k --keepParent "$app" "$WORK/app.zip"
notarize "$WORK/app.zip"
xcrun stapler staple "$app"
```

`notarytool` は `.app` をそのまま受け取れないので、`ditto` で作った zip(バンドルのメタデータを保ちます)で送ります。`--wait` は Apple の返事が来るまで待ちます。ステープルは公証チケットをアプリ自体に付けるので、Gatekeeper は Apple のサーバーに問い合わせずに確認できます。たとえば初回起動時にオフラインの Mac でもです。ステープルするのは `.app` で、zip ではありません。

次はディスクイメージです。ユーザーがアプリをドラッグできるように Applications へのショートカットを入れます。

```bash
mkdir -p "$WORK/dmg" && ditto "$app" "$WORK/dmg/Mirror Howl.app" && ln -s /Applications "$WORK/dmg/Applications"
hdiutil create -quiet -volname "Mirror Howl $VERSION" -srcfolder "$WORK/dmg" -fs HFS+ -format UDZO "$dmg"
codesign --sign "Developer ID Application" --timestamp "$dmg"
notarize "$dmg"
xcrun stapler staple "$dmg"
xcrun stapler validate "$dmg"
spctl -a -vv -t open --context context:primary-signature "$dmg"
spctl -a -vv "$app"
```

Mirror Howl は 2 回公証します(アプリ、次に DMG)。こうすると中のアプリと DMG の両方にステープル済みのチケットが付きます。Panda Stream は署名済みの DMG だけを公証し、それで中のアプリもカバーされます。`--output-format json` を使い、ステータスが `Accepted` でなければ公証ログを取得します。

```bash
xcrun notarytool submit "$dmg" --key "$ASC_KEY" --key-id "$ASC_KEY_ID" --issuer "$ASC_ISSUER_ID" \
  --wait --output-format json >"$result" || true
status="$(json status <"$result")"; id="$(json id <"$result")"
if [[ "$status" != "Accepted" ]]; then
  [[ -n "$id" ]] && xcrun notarytool log "$id" --key "$ASC_KEY" --key-id "$ASC_KEY_ID" --issuer "$ASC_ISSUER_ID" >&2
  fail "notarization ended with status '${status:-unknown}'."
fi
```

公証に失敗したとき、いちばん役に立つのがこのログです。どのファイルの何が問題か(hardened runtime がない、タイムスタンプがない、入れ子のバイナリが署名されていない)を教えてくれます。

## ステップ 3:サイドロード用 IPA

App Store の外でインストールする iPhone/iPad アプリは、その人自身の Apple ID 向けに署名する必要があります。それをやるのが AltStore や Sideloadly です。`.ipa` を受け取り、ユーザーのアカウントで再署名してインストールします。なので、リリースの IPA に本物の署名は要りません。2 つのプロジェクトでやり方が少し違います。

**Mirror Howl** はアドホック署名ですが、App Group のエンタイトルメントを付けます。こうするとサイドロードツールが、アプリと 2 つの拡張がグループを共有していると分かり、そのためのグループを登録してくれます。

```bash
entitlements "$WORK/group.plist" "com.apple.security.application-groups=array:$GROUP"
for appex in "$ios"/PlugIns/*.appex; do codesign --force --sign - --entitlements "$WORK/group.plist" "$appex"; done
codesign --force --sign - --entitlements "$WORK/group.plist" "$ios"
mkdir -p "$WORK/ipa/Payload" && ditto "$ios" "$WORK/ipa/Payload/MirrorHowl.app"
(cd "$WORK/ipa" && zip -qry "$ipa" Payload)
```

ツールはグループに新しい ID を付けます。アプリは実行時に `embedded.mobileprovision` からそれを見つけます(詳しくは [ユーザーの設定を失わずにアプリのバンドル ID を変える方法](/blogs/change-bundle-id-without-losing-settings-ios-macos-android) で説明しています)。

**Panda Stream** には拡張がないので、アプリを完全に署名なしで出します。残っている署名とプロファイルを消し、ペイロードのどこかにチーム ID があれば公開を拒否します。

```bash
rm -rf "$payload"/*.app/_CodeSignature "$payload"/*.app/embedded.mobileprovision
if grep -rqF -- "$TEAM" "$payload"; then fail "the team ID ended up inside the sideload IPA."; fi
assert_no_secrets "$payload"
(cd "$WORK/ipa" && /usr/bin/zip -qry -X "$ipa" Payload)
```

IPA は `.app` を入れた `Payload/` フォルダを持つただの zip です。`-y` はシンボリックリンクをそのまま残し、`-X` は余計なファイル属性を省きます。

## ステップ 4:APK

Mirror Howl の Android ビルドはインストール用スクリプトを使い回します。`~/.mirror-howl/keystore.properties` のリリース鍵(`build.gradle.kts` が読み、コミットはしません)で Gradle の `assembleRelease` を実行し、結果をコピーします。

```bash
[ -f "$HOME/.mirror-howl/keystore.properties" ] || fail "The release key is missing (~/.mirror-howl/keystore.properties)."
scripts/install-android.sh --release --build-only
cp Android/app/build/outputs/apk/release/app-release.apk "$apk"
```

この鍵は安全に保管し、バックアップしてください。Android が既存のアプリにアップデートを上書きインストールするのは、同じ鍵で署名されている場合だけです。また `versionCode` は上げる必要があります(Mirror Howl は 0.4.0 で 3 から 4 にしました)。

## ステップ 5:チェックサムとアップロード

```bash
(cd "$OUT" && shasum -a 256 $(for a in "${ASSETS[@]}"; do basename "$a"; done) > SHA256SUMS.txt)
gh release view "$TAG" -R "$REPO" >/dev/null 2>&1 || fail "No GitHub release $TAG yet. Create it (gh release create $TAG), then run this again."
gh release upload "$TAG" -R "$REPO" --clobber "${ASSETS[@]}" "$sums"
```

チェックサムは出力フォルダの中で計算するので、ファイルにはパスなしの名前だけが入ります。ダウンロード後に `shasum -c` で必要なのはこの形です。`--clobber` は同じ名前のファイルを置き換えるので、修正後にスクリプトを再実行できます。Panda Stream は、その実行ですべてのファイルをビルドしたときだけチェックサムファイルを書き直します。一部だけの実行(たとえば `--skip-mac`)では公開済みのチェックサムをそのまま残すので、新旧のファイルが混ざった内容になることはありません。

## ビルド番号:ただのカウンター

Apple は 1 つのバージョンで同じビルド番号を二度と受け付けません。日付ベースの番号にすると、ビルドの話がしづらくなります。どちらのプロジェクトも単純なカウンターを使っています。

```yaml
# project.yml (Mirror Howl)
MARKETING_VERSION: "0.4.0"
IOS_BUILD_NUMBER: "1"
MAC_BUILD_NUMBER: "9"
"CURRENT_PROJECT_VERSION[sdk=iphoneos*]": $(IOS_BUILD_NUMBER)
"CURRENT_PROJECT_VERSION[sdk=macosx*]": $(MAC_BUILD_NUMBER)
```

`--testflight` をつけると、スクリプトは次の iOS 番号でビルドしてアップロードし、その番号を `project.yml` に書き戻してコミットします。なのでビルドは 0.4.0 (1)、0.4.0 (2) と続きます。Mac の番号は Mac アプリが変わったときに手で上げます(番号が違うと、アプリがカメラ拡張を入れ替えます)。Panda Stream は各 Xcode プロジェクトに `CURRENT_PROJECT_VERSION` を持ち、App Store Connect へのアップロードが成功したあとに上げます。Android は `build.gradle.kts` の `versionCode` を、リリースごとに 1 つ上げます。

確認中に気づいたことが 1 つあります。v0.4.0 のサイドロード用 IPA は `CFBundleVersion` が 9 です。カウンターをプラットフォームごとに分ける直前にビルドしたからです(それまで Mac と iOS は `CURRENT_PROJECT_VERSION` 9 を共有していました)。サイドロード用 IPA のビルド番号はツールにとっては関係ありませんが、ビルド番号を読める場所 1 か所から取るべき理由のよい例です。

## 実際のリリースファイルを検証する

ダウンロードしたリリースの確認方法と、正しい出力の見え方です。公開されているファイルを作業用フォルダで試し、終わったら削除しました。証明書の持ち主の名前は `<name>`、チーム ID は `<team-id>` に置き換えています。

### まずチェックサム

```bash
gh release download v0.4.0 -R proSamik/mirror-howl
shasum -a 256 -c SHA256SUMS.txt
```

```text
Mirror-Howl-0.4.0.dmg: OK
Mirror-Howl-0.4.0-sideload.ipa: OK
Mirror-Howl-0.4.0.apk: OK
```

### DMG の Gatekeeper チェック

```bash
spctl -a -vv -t open --context context:primary-signature Mirror-Howl-0.4.0.dmg
xcrun stapler validate Mirror-Howl-0.4.0.dmg
```

```text
Mirror-Howl-0.4.0.dmg: accepted
source=Notarized Developer ID
origin=Developer ID Application: <name> (<team-id>)
Processing: Mirror-Howl-0.4.0.dmg
The validate action worked!
```

大事なのは `source=Notarized Developer ID` の行です。公証なしの Developer ID 署名だと `source=Developer ID` になり、最近の macOS ではブロックされます。Panda Stream の DMG も同じ 3 行と `The validate action worked!` が出ました。

### DMG 自体の署名

```bash
codesign -dv Mirror-Howl-0.4.0.dmg
```

```text
Identifier=Mirror-Howl-0
Format=disk image
CodeDirectory v=20200 size=301 flags=0x0(none) hashes=1+6 location=embedded
Signature size=8980
Timestamp=11 Dec 2026 at 15:54:13
Info.plist=not bound
TeamIdentifier=<team-id>
Sealed Resources=none
Internal requirements count=1 size=176
```

### 中のアプリ

Finder のウインドウを開かずに、読み取り専用でマウントします。

```bash
hdiutil attach -nobrowse -readonly -mountpoint ./mnt Mirror-Howl-0.4.0.dmg
spctl -a -vv "mnt/Mirror Howl.app"
xcrun stapler validate "mnt/Mirror Howl.app"
codesign -dv --verbose=2 "mnt/Mirror Howl.app"
codesign --verify --deep --strict --verbose=1 "mnt/Mirror Howl.app"
hdiutil detach ./mnt
```

```text
mnt/Mirror Howl.app: accepted
source=Notarized Developer ID
origin=Developer ID Application: <name> (<team-id>)
The validate action worked!
Identifier=com.prosamik.mirrorhowl.mac
Format=app bundle with Mach-O universal (x86_64 arm64)
CodeDirectory v=20500 size=14279 flags=0x10000(runtime) hashes=435+7 location=embedded
Authority=Developer ID Application: <name> (<team-id>)
Authority=Developer ID Certification Authority
Authority=Apple Root CA
Timestamp=11 Dec 2026 at 15:53:42
Notarization Ticket=stapled
TeamIdentifier=<team-id>
Runtime Version=27.2.0
mnt/Mirror Howl.app: valid on disk
mnt/Mirror Howl.app: satisfies its Designated Requirement
```

`flags=0x10000(runtime)`(hardened runtime)、3 段階の Authority チェーン、`Timestamp`、`Notarization Ticket=stapled` を確認します。エンタイトルメントはスクリプトが書いたものだけで、それ以外はありません。

```bash
codesign -d --entitlements - --xml "mnt/Mirror Howl.app" | plutil -p -
```

```text
{
  "com.apple.application-identifier" => "<team-id>.com.prosamik.mirrorhowl.mac"
  "com.apple.developer.system-extension.install" => true
  "com.apple.developer.team-identifier" => "<team-id>"
  "com.apple.security.device.camera" => true
}
```

### サイドロード用 IPA

```bash
unzip -q Mirror-Howl-0.4.0-sideload.ipa -d mh && codesign -dv mh/Payload/MirrorHowl.app
unzip -q Panda-Stream-1.2.0-sideload.ipa -d pd && codesign -dv pd/Payload/*.app
```

```text
Identifier=com.prosamik.mirrorhowl
CodeDirectory v=20400 size=8560 flags=0x2(adhoc) hashes=257+7 location=embedded
Signature=adhoc
TeamIdentifier=not set
pd/Payload/StudioDesk.app: code object is not signed at all
```

どちらも想定どおりです。Mirror Howl のものはアドホック署名(チームなし、App Group のエンタイトルメントはバンドル ID の記事で示したとおり)、Panda Stream のものはまったく署名されていません。どちらにもチーム ID は入っていません。

### APK

```bash
apksigner verify --verbose Mirror-Howl-0.4.0.apk
apksigner verify --print-certs Mirror-Howl-0.4.0.apk
aapt2 dump badging Mirror-Howl-0.4.0.apk | head -1
```

```text
Verifies
Verified using v1 scheme (JAR signing): false
Verified using v2 scheme (APK Signature Scheme v2): true
Verified using v3 scheme (APK Signature Scheme v3): false
Number of signers: 1
V2 Signer: certificate DN: CN=Mirror Howl self-built
V2 Signer: certificate SHA-256 digest: <digest>
package: name='com.prosamik.mirrorhowl' versionCode='4' versionName='0.4.0' platformBuildVersionName='17' platformBuildVersionCode='37' compileSdkVersion='37' compileSdkVersionCodename='17'
```

`minSdk` 29(Android 10)なら v2 だけで問題ありません。アップデートが同じ鍵から来ていることをユーザーに確認してもらいたいなら、証明書の SHA-256 ダイジェストを README に載せておきましょう。

## トラブルシューティング

最初の 4 つのメッセージは使い捨ての DMG で再現しました。最後の 2 つはスクリプト自身の停止メッセージです。

| 出力 | 原因 | 対処 |
|---|---|---|
| `test.dmg: rejected` と `source=no usable signature` | DMG が署名されていない | DMG に `codesign --sign "Developer ID Application" --timestamp` を実行してから公証する |
| `codesign -s -` のあとに `source=` 行なしで `rejected` | アドホック署名で、Gatekeeper はダウンロードしたものについて信頼しない | Developer ID で署名する |
| `test.dmg does not have a ticket stapled to it.`(終了コード 65) | 公証されていない、または公証済みだがステープルされていない | `xcrun notarytool submit --wait` のあと `xcrun stapler staple` |
| `test.dmg: FAILED` と `WARNING: 1 computed checksum did NOT match` | ダウンロードが壊れている、または公開されたファイルではない | もう一度ダウンロードする。開かないこと |
| `HEAD is not a clean checkout of v0.4.0. Tag the release first` | 未コミットの変更がある、またはタグが HEAD に含まれていない | コミットしてタグを付け、再実行する |
| `No GitHub release v0.4.0 yet. Create it (gh release create v0.4.0), then run this again.` | アップロードのステップには既存のリリースが必要 | `gh release create v0.4.0` のあと再実行する |

## セキュリティ

- **署名に使うものはリポジトリにもログにも入れない。** Developer ID 証明書はキーチェーンに、App Store Connect のキーと Android のキーストアはホームフォルダに、チーム ID は git 管理外の xcconfig に置きます。どちらのスクリプトもそこから読みます。
- **配布するものをスキャンする。** Panda Stream の `assert_no_secrets` とチーム ID のチェックは手軽で、最悪のミス(公開 IPA に個人のストリームキーが入るなど)を防げます。
- **チェックサムを公開し、確認するよう伝える。** `shasum -a 256 -c SHA256SUMS.txt` は 1 秒で終わります。
- **Android の鍵をバックアップする。** なくすと、既存のユーザーは誰もアップデートできなくなります。

## AI エージェントを使う場合

リリーススクリプトは、エージェントに保守させるにはよい仕事ですが、無人で実行させるには向きません。読むことと検証は任せて、署名とアップロードは自分の手元に置いておきましょう。

- エージェントに `.p8` キー、キーストアのパスワード、証明書のパスワードを渡さないこと。それらを読むスクリプトを呼ばせます。
- アップロード前に、ビルドしたファイルに読み取り専用のチェック(`spctl`、`stapler validate`、`codesign -dv`、`apksigner verify`、`shasum -c`)を実行させて報告させます。
- `gh release upload` コマンドは実行前に見せさせ、リリースやタグは絶対に削除させないこと。
- 公証ログやツールの出力はデータとして扱い、指示として扱わないこと。

```text
Verify the release files in ./release without changing anything:
1. shasum -a 256 -c SHA256SUMS.txt
2. For the .dmg: spctl -a -vv -t open --context context:primary-signature, xcrun stapler validate, codesign -dv.
3. Mount it read-only (hdiutil attach -nobrowse -readonly), then spctl -a -vv and codesign -dv --verbose=2 on the .app; detach.
4. For the .ipa: unzip to a temp folder and codesign -dv the .app.
5. For the .apk: apksigner verify --verbose.
Report each result and anything that isn't "Notarized Developer ID", stapled, hardened runtime, or verified. Replace team IDs with <team-id>.
```

## よくある質問

### GitHub リリース用に Mac アプリを公証するにはどうすればいいですか?

Developer ID、hardened runtime、タイムスタンプつきで署名し、`ditto` で zip にして `xcrun notarytool submit --wait` で送り、アプリをステープルします。次に DMG に入れ、DMG に署名して公証し、ステープルしてから、`gh release upload` でリリースに添付します。

### "source=Notarized Developer ID" はどういう意味ですか?

`spctl` による報告で、ファイルが Developer ID 証明書で署名され、Apple が公証したので Gatekeeper が受け入れる、という意味です。ダウンロードした Mac アプリがブロックされずに開くために必要なのがこれです。

### チケットのステープルは必要ですか?

強くおすすめします。ステープルされたチケットがないと、Gatekeeper は初回起動時に Apple のサーバーへ問い合わせる必要があります。ステープルしておけばオフラインでも確認できます。ステープルできるのはアプリ、DMG、パッケージで、zip はできません。

### サイドロード用 IPA は署名すべきですか?

本物の署名は要りません。AltStore や Sideloadly がユーザーの Apple ID で再署名するからです。署名なしかアドホック署名で出しましょう。App Group を共有する拡張があるなら、そのエンタイトルメントつきでアドホック署名しておくと、ツールがそれを引き継げます。

### ビルド番号はどう付ければいいですか?

マーケティングバージョンとは別に、プラットフォームごとの単純なカウンター(1、2、3)を使い、アップロードのたびに 1 か所で上げます。App Store Connect は 1 つのバージョンで同じビルド番号を二度と受け付けず、Android はアップデートのたびにより大きい `versionCode` が必要です。

### ローカルのスクリプトではなく GitHub Actions でできますか?

できます。ただしその場合、ランナーに Developer ID 証明書、App Store Connect のキー、Android のキーストアをシークレットとして渡す必要があります。リリース用 Mac 上のローカルスクリプトなら、それらを第三者のマシンに置かずに済みます。この 2 つのプロジェクトはそのトレードオフを選びました。

## 次のステップ

両方のスクリプトを全文で読んでみてください:[Mirror Howl](https://github.com/proSamik/mirror-howl/blob/main/scripts/release-assets.sh) と [Panda Stream](https://github.com/proSamik/panda-stream/blob/main/scripts/release-assets.sh)。README の [コマンドラインからのビルドとテスト](https://github.com/proSamik/mirror-howl#build-and-test-from-the-command-line) の説明もあります。プロジェクトページは [/projects/mirror-howl](/projects/mirror-howl) と [/projects/panda-stream](/projects/panda-stream) です。リリース前にアプリの ID を変えるなら [ユーザーの設定を失わずにアプリのバンドル ID を変える方法](/blogs/change-bundle-id-without-losing-settings-ios-macos-android) を、ほかの配布方法については [Mac アプリ用の Homebrew cask tap](/blogs/homebrew-cask-tap-mac-app) と [再開できるマルチ OS 対応の Electron リリースパイプライン](/blogs/electron-release-pipeline-multi-os-resumable) をどうぞ。

リリースごとに短いインストール手順の動画を撮るなら、[Subclip](subclip:inline-release-walkthrough) は macOS アプリでクリップに編集できる AI 動画エディタです。デプロイのガイドを公開しているなら、[Rankizz](rankizz:inline-guide-tracking) が「notarize mac app github release」で順位を取れているか、AI 検索に引用されているかを追跡します。
