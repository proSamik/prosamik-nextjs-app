---
title: ユーザーの設定を消さずにアプリの Bundle ID を変更する方法(iOS、macOS、Android)
seoTitle: 設定を引き継いだまま Bundle ID を変更する方法
description: Bundle ID を変えると別のアプリになります。Mirror Howl 0.4.0 で Mac の設定を引き継ぎ、App Group を実行時に見つけ、Android の applicationId のバグを直した方法を紹介します。
category: 開発ツール
publishedAt: 2026-12-12T10:43:00+05:30
updatedAt: 2026-12-12T10:43:00+05:30
order: 157
readTime: 15 min
primaryKeyword: Bundle ID 変更 iOS
keywords: [Bundle ID 変更 iOS, Xcode Bundle Identifier 変更, Bundle ID 変更 macOS 設定 引き継ぎ, UserDefaults 移行 新しい Bundle ID, App Group サイドロード 再署名, embedded.mobileprovision App Group, Android applicationId namespace 違い, applicationId 変更 Android, activity class does not exist, システム拡張 Bundle ID 変更]
related: [notarized-dmg-sideload-ipa-apk-github-release, best-ways-mirror-control-android-phone-from-mac, publish-ios-app-app-store-step-by-step, test-iphone-app-from-mac-debug-api-devicectl]
subclipBlurb: Subclip は MCP サーバーをつなげる macOS アプリ付きの AI 動画エディタです。今回のようなアップデート手順の解説動画をユーザー向けに録るのに向いています。
rankizzBlurb: Rankizz は開発者向けガイドが Google で順位を取れているか、AI 検索に引用されているかを追跡します。Web アプリ、REST API、MCP サーバーがあります。
---

OS から見ると、新しい Bundle ID は新しいアプリです。iOS と macOS では、新しい ID ごとに専用の環境設定、専用のコンテナ、専用のキーチェーンアクセス、専用のプライバシー許可が割り当てられます。Android では新しい `applicationId` は古いアプリを更新せず、その隣に別アプリとしてインストールされます。App Store Connect と Google Play も別の製品として扱います。自分で引き継がない限り、何も引き継がれません。

この記事では、2026 年 12 月に自分のオープンソースアプリ 2 本を古いプレフィックスから移したときにやったことを紹介します。**Mirror Howl** 0.4.0(Mac、iPhone と iPad、Android)と **Panda Stream** 1.2.0(iPad と Mac)です。Mac アプリは、すべての設定、ペアリング済みのデバイス、AI ツールが使うトークンをそのまま引き継ぎました。iPhone と iPad のアプリは App Group を実行時に見つけるようになり、これでサイドロードしたコピーも直りました。そして Android の変更には小さなバグが入っていて、これは知っておく価値があります。`applicationId` と `namespace` の違いです。コードはすべて 2 つのリポジトリにある実物です。[Mirror Howl](/projects/mirror-howl)([GitHub](https://github.com/proSamik/mirror-howl))と [Panda Stream](/projects/panda-stream)([GitHub](https://github.com/proSamik/panda-stream))のプロジェクトページに、スクリーンショット、機能、すべてのダウンロードをまとめています。

```app-card
mirror-howl
```

![Mac 版 Mirror Howl の Settings、Devices ペイン:ペアリング済みの iPhone は Direct(ピアツーピア)で接続、iPad は Wi-Fi ルーター経由で接続、realme narzo N53 が 2 台あり、1 台は未接続、もう 1 台は Wi-Fi ルーター経由で接続。それぞれに Forget があり、その下に Pair New Device、Appearance は Light、Connection は Direct (recommended)。](https://cdn.prosamik.com/blogs/change-bundle-id-without-losing-settings-ios-macos-android/mirror-howl-mac-paired-devices-20261212.webp)

```app-card
panda-stream
```

![ライト表示の Mac 上の Panda Stream Sender のウィンドウ:Status は Streaming to iPad、This Mac(名前はぼかし)、Source は Built-in Display、Screen Recording は許可済み、ペアリング ID と Forget ボタン付きの信頼済み iPad が 1 台、System、Light、Dark の表示切り替え。](https://cdn.prosamik.com/portfolio/projects/panda-stream/mac-sender.webp)

![図:Mirror Howl 0.4.0 の新しい Bundle ID で何が移ったか。上は Mac:ペアリング済みデバイス、MCP トークン、Mac の ID、設定を持つ古いアプリ app.subclip.mirrorhowl.mac から、LegacyMigration の copyOldDefaults(何かが読む前に 1 回だけ実行し、設定済みのキーは残す)を通って、同じデバイスとトークンを持つ新しいアプリ com.prosamik.mirrorhowl.mac へ。2 つ目のステップ retireOldCamera が古いカメラ拡張の無効化リクエストを送る。下は iPhone と iPad が App Group を実行時に見つける流れ:まず Info.plist の MirrorAppGroup group.prefix.mirrorhowl、次に再署名されたコピー向けに embedded.mobileprovision の application-groups、最後にコンテナを持つ最初のグループ。これがアプリと拡張で共有する UserDefaults のスイートになる。](https://cdn.prosamik.com/blogs/change-bundle-id-without-losing-settings-ios-macos-android/bundle-id-migration-20261212.webp)

## 結論から

1. **プレフィックスを 1 か所にまとめます。** Mirror Howl と Panda Stream はすべての ID を `BUNDLE_ID_PREFIX`(xcconfig の値)から組み立てているので、変更は 1 行とサフィックスだけです。
2. **macOS(サンドボックスなし):** 初回起動時、何かが `UserDefaults` を読む前に、`CFPreferencesCopyKeyList` と `CFPreferencesCopyMultiple` で古い環境設定ドメインをコピーします。1 回だけ、新しいアプリにすでにあるキーは上書きしません。古いシステム拡張は macOS に無効化を頼みます。
3. **iOS と iPadOS:** 古いアプリのデータは読めません。別のサンドボックスだからです。ユーザーにはペアリングかサインインをやり直してもらい、古いアプリを削除してもらいます。App Group はハードコードせず、実行時に調べます。
4. **Android:** `applicationId` を変え、`namespace`(コードのパッケージ)はそのままにします。`am start` では相対クラス名(`.ui.MainActivity`)が application ID を基準に解決されることを忘れないでください。古いアプリはユーザー自身にアンインストールしてもらう必要があります。
5. **全プラットフォーム共通:** プライバシー許可(画面収録、カメラ)、キーチェーンの項目、ストアのレコードは古い ID に残ります。リリースノートにそう書きましょう。

## 使った環境

| 項目 | 値 |
|---|---|
| リポジトリ | `proSamik/mirror-howl`(タグ v0.4.0)、`proSamik/panda-stream`(タグ v1.2.0) |
| Mac | MacBook Air、macOS 27.2.1、Mirror Howl 0.4.0(ビルド 9)を 0.3.3 の上にインストール |
| Android | realme narzo N53、Android 15、Mirror Howl 0.4.0(versionCode 4) |
| ツール | Xcode と XcodeGen、Gradle と Android build tools 37、adb、`systemextensionsctl` |
| プレースホルダー | `<team-id>`、`<prefix>` |

## 各アプリで変わったもの

| ターゲット | 変更前 | 変更後 |
|---|---|---|
| Mirror Howl for Mac | `app.subclip.mirrorhowl.mac` | `com.prosamik.mirrorhowl.mac` |
| Mirror Howl Camera(システム拡張) | `app.subclip.mirrorhowl.mac.camera` | `com.prosamik.mirrorhowl.mac.camera` |
| Mirror Howl for iPhone and iPad | `app.subclip.mirrorhowl` | `com.prosamik.mirrorhowl`(+ `.broadcast`、`.share`) |
| Mirror Howl の App Group | `group.app.subclip.mirrorhowl` | `group.com.prosamik.mirrorhowl` |
| Mirror Howl for Android | `io.github.prosamik.mirrorhowl` | `com.prosamik.mirrorhowl` |
| Panda Stream for iPad | `app.subclip.PandaStream` | `com.prosamik.pandastream` |
| Panda Stream Sender for Mac | `app.subclip.PandaStream`(iPad アプリと共通) | `com.prosamik.pandastream.sender` |

どちらのプロジェクトも、プレフィックスは `Config/Signing.local.xcconfig` にあります(git の管理外で、サンプルファイルだけコミット済み)。なので、コントリビューターは自分のプレフィックスでビルドできます。Mirror Howl の `project.yml`(XcodeGen)は、すべての ID をここから組み立てます。

```yaml
# project.yml (Mirror Howl), trimmed
PRODUCT_BUNDLE_IDENTIFIER: $(BUNDLE_ID_PREFIX).mirrorhowl            # iPhone and iPad app
MirrorAppGroup: group.$(BUNDLE_ID_PREFIX).mirrorhowl                 # Info.plist key, read at run time
PRODUCT_BUNDLE_IDENTIFIER: $(BUNDLE_ID_PREFIX).mirrorhowl.broadcast  # screen broadcast extension
PRODUCT_BUNDLE_IDENTIFIER: $(BUNDLE_ID_PREFIX).mirrorhowl.mac.camera # camera system extension
PRODUCT_NAME: $(PRODUCT_BUNDLE_IDENTIFIER)                           # macOS finds a system extension by this name
PRODUCT_BUNDLE_IDENTIFIER: $(BUNDLE_ID_PREFIX).mirrorhowl.mac        # Mac app
```

Panda Stream の変更は、コミット `e1f16d8` の文字どおり 1 行でした。

```diff
-BUNDLE_ID_PREFIX = app.subclip
+BUNDLE_ID_PREFIX = com.prosamik
```

あとは Xcode プロジェクト内のサフィックス(`.PandaStream` を `.pandastream` に、Mac アプリ用に別の `.pandastream.sender`)だけです。

## macOS:古い環境設定ドメインを 1 回だけコピーする

サンドボックスなしの Mac アプリは、Core Foundation で他のアプリの環境設定を読めます。Mirror Howl の Mac アプリは、ペアリング済みデバイス、Mac の ID、MCP トークン、すべての設定を `UserDefaults` に置いているので、古いドメインをコピーするだけでアップデートが普通のアップデートらしく感じられます。以下は `Apps/MirrorHowlMac/LegacyMigration.swift`(コミット `908c0b0`)を短くしたものです。

```swift
enum LegacyMigration {
    static let oldAppIDs = ["app.subclip.mirrorhowl.mac"]
    private static let doneKey = "migratedFromLegacyBundleID"

    /// Copies the old preferences domain into this app's, once, before anything reads UserDefaults.
    /// Keys this app already has are kept.
    static func copyOldDefaults() {
        let defaults = UserDefaults.standard
        guard defaults.object(forKey: doneKey) == nil else { return }
        for old in oldAppIDs where old != Bundle.main.bundleIdentifier {
            let user = kCFPreferencesCurrentUser, host = kCFPreferencesAnyHost
            guard let keys = CFPreferencesCopyKeyList(old as CFString, user, host) as? [String], !keys.isEmpty,
                  let values = CFPreferencesCopyMultiple(keys as CFArray, old as CFString, user, host) as? [String: Any]
            else { continue }
            var copied = 0
            for (key, value) in values where defaults.object(forKey: key) == nil {
                defaults.set(value, forKey: key)
                copied += 1
            }
            migrationLog.info("copied \(copied) settings from \(old, privacy: .public)")
            defaults.set(old, forKey: doneKey)
            return
        }
        defaults.set("", forKey: doneKey)
    }
}
```

大事なポイントは 3 つです。

- **最初に実行します。** コミット `147cde8` で、アプリのイニシャライザから呼ぶようにしました。最初の `UserDefaults` の読み込みより前、アプリのモデルを作るより前です。先に何かが読むと、デフォルト値がキャッシュされて書き戻されてしまいます。
- **1 回だけ実行します。** `doneKey` にコピー元のドメインを記録します(何もなければ空文字列)。なので、あとでユーザーが変えた設定が古い値で上書きされることはありません。
- **上書きしません。** `where defaults.object(forKey: key) == nil` で、新しいアプリにすでにある値は残します。アップデート前に新しいビルドを試した人のためです。

自分の Mac で 0.3.3 の上に 0.4.0 をインストールしたあと:

```bash
defaults read com.prosamik.mirrorhowl.mac migratedFromLegacyBundleID
```

```text
app.subclip.mirrorhowl.mac
```

ペアリング済みの iPhone と iPad はそのまま一覧にあり、トークンも引き継がれたので、Claude Code から `127.0.0.1:48300` への MCP 接続も動き続けました。

**Mac アプリがサンドボックス化されている場合**は、この方法で他のアプリの環境設定は読めません。古いアプリの最後のアップデートとして、共有 App Group か新しいアプリが読めるファイルに設定を書き出す版を出すか、ユーザーにエクスポートとインポートをお願いしましょう。

### 移行できない部分:システム拡張

macOS のシステム拡張は Bundle ID で識別され、削除できるのはインストールしたアプリだけです。Mirror Howl のカメラ拡張は `app.subclip.mirrorhowl.mac.camera` から `com.prosamik.mirrorhowl.mac.camera` に移ったので、アップデート後、古いほうが消えるまで macOS には "Mirror Howl Camera" という名前のカメラが 2 つあります。新しいアプリは 1 回だけ無効化を頼みます(コミット `3edb70e`、`/Applications` から実行したときだけ)。

```swift
@MainActor static func retireOldCamera() {
    let doneKey = "retiredLegacyCamera"
    guard !UserDefaults.standard.bool(forKey: doneKey) else { return }
    UserDefaults.standard.set(true, forKey: doneKey)
    for old in oldAppIDs {
        let id = old + ".camera"
        guard id != CameraExtensionInstaller.extensionID else { continue }
        let request = OSSystemExtensionRequest.deactivationRequest(forExtensionWithIdentifier: id, queue: .main)
        request.delegate = RetireDelegate.shared
        OSSystemExtensionManager.shared.submitRequest(request)
    }
}
```

拡張は別のアプリのものなので、macOS が断ることもあります。そこで README の [Install](https://github.com/proSamik/mirror-howl#install) セクションでは、アップデート前に古いアプリの Settings、Mac Camera で **Uninstall** をクリックするよう案内しています。たくさんのビルドを経た Mac では、拡張の一覧はこうなります(チーム ID は置き換え済み)。

```bash
systemextensionsctl list | grep -i camera
```

```text
*	*	<team-id>	com.prosamik.mirrorhowl.mac.camera (0.4.0/9)	Mirror Howl Camera	[activated enabled]
		<team-id>	app.subclip.mirrorhowl.mac.camera (0.3.2/7)	Mirror Howl Camera	[terminated waiting to uninstall on reboot]
		<team-id>	app.subclip.mirrorhowl.mac.camera (0.3.3/8)	Mirror Howl Camera	[terminated waiting to uninstall on reboot]
		<team-id>	app.subclip.devicemirroring.MirrorMac.Camera (0.1.0/4)	Device Mirroring Camera	[terminated waiting to uninstall on reboot]
```

古いものはすでに無効化されていて、次の再起動で消えます。(実際の一覧には古い行が 11 行あり、プロジェクトの最初の名前 "Device Mirroring" のものも含まれていました。)

## iPhone と iPad:App Group を実行時に見つける

iOS アプリは他のアプリのコンテナを読めないので、コピーの手順はありません。新しい Mirror Howl は新しいアプリとしてインストールされ、ユーザーは 1 回ペアリングして古いほうを削除します。代わりに変えたのは、アプリと拡張が共有ストレージを見つける方法です。

Mirror Howl にはデータを共有するターゲットが 3 つあります。アプリ本体、画面ブロードキャスト拡張、共有拡張です。ペアリング用のトークンは App Group で共有しています。古いコードはグループ ID を Info.plist(`MirrorAppGroup`)から読んでいました。これがサイドロードしたコピーで壊れます。AltStore や Sideloadly はあなたの Apple ID でアプリを再署名し、アプリ、拡張、App Group に **新しい ID** を付けますが、Info.plist はそれを知りません。その結果、画面共有がペアリング情報を読めなくなります。

修正(コミット `17295a7`、`Apps/MirrorHowlShared/SharedSettings.swift`)では、まず Info.plist を試し、次にアプリが実際に署名されたグループを試して、iOS がコンテナを持っている最初のものを使います。

```swift
static let appGroup: String? = {
    let fromInfo = Bundle.main.object(forInfoDictionaryKey: "MirrorAppGroup") as? String
    let candidates = (fromInfo.map { [$0] } ?? []) + provisionedAppGroups().filter { $0 != fromInfo }
    let usable = candidates.first { FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: $0) != nil }
    return usable ?? fromInfo
}()

/// App Groups listed in this bundle's embedded.mobileprovision (none in App Store and TestFlight builds).
static func provisionedAppGroups() -> [String] {
    guard let url = Bundle.main.url(forResource: "embedded", withExtension: "mobileprovision"),
          let data = try? Data(contentsOf: url),
          let start = data.range(of: Data("<?xml".utf8)),
          let end = data.range(of: Data("</plist>".utf8), in: start.lowerBound..<data.endIndex),
          let plist = try? PropertyListSerialization.propertyList(from: data[start.lowerBound..<end.upperBound], format: nil),
          let entitlements = (plist as? [String: Any])?["Entitlements"] as? [String: Any],
          let groups = entitlements["com.apple.security.application-groups"] as? [String] else { return [] }
    return groups.filter { !$0.contains("*") }
}
```

これで動く理由:

- `embedded.mobileprovision` は署名付きの CMS データで、中に素の XML プロパティリストが入っています。なので `<?xml` から `</plist>` までを切り出せば、CMS パーサーなしで読めます。
- 再署名されたコピーには、サイドロードツールが作ったプロファイルが必ず入っていて、そのツールが登録したグループが書かれています。各ターゲット(アプリと拡張)は自分のプロファイルを読み、同じグループにたどり着きます。
- `containerURL(forSecurityApplicationGroupIdentifier:)` は、アプリに権限のないグループでは nil を返します。なので Info.plist の古い値は安全に飛ばされます。
- App Store と TestFlight のビルドには `embedded.mobileprovision` がないので、これまでどおり Info.plist を使います。

README には「別の App Group を使う再署名コピーでテスト済み」と書いています。アプリと拡張の間の Darwin 通知も同じグループをプレフィックスにしているので、一緒についてきます。

リリース用の IPA では、ビルドスクリプトがアプリと拡張を App Group の entitlement **付きで** アドホック署名します。こうすると、サイドロードツールがターゲット同士でグループを共有していると分かります([公証済み DMG、サイドロード用 IPA と APK を 1 つの GitHub リリースで配布する方法](/blogs/notarized-dmg-sideload-ipa-apk-github-release)を参照)。

```bash
codesign -d --entitlements - --xml Payload/MirrorHowl.app | plutil -p -
```

```text
{
  "com.apple.security.application-groups" => [
    0 => "group.com.prosamik.mirrorhowl"
  ]
}
```

## Android:applicationId は変わり、namespace は変わらない

![図:Android の applicationId は変わり、namespace は変わらない。build.gradle.kts の namespace は io.github.prosamik.mirrorhowl、applicationId は com.prosamik.mirrorhowl。applicationId は端末上のパッケージになり、インストール、更新、アンインストールに使われる。namespace はコードと R クラスの置き場所なので、アクティビティは io.github.prosamik.mirrorhowl.ui.MainActivity。am start に $PACKAGE/.ui.MainActivity を渡すと、存在しないクラス com.prosamik.mirrorhowl.ui.MainActivity に解決される。完全なクラス名 io.github.prosamik.mirrorhowl.ui.MainActivity を渡すと動く。これがコミット 77001f5 の修正。](https://cdn.prosamik.com/blogs/change-bundle-id-without-losing-settings-ios-macos-android/android-applicationid-namespace-20261212.webp)

Android には似た名前が 2 つあります。Google の [Configure the app module](https://developer.android.com/build/configure-app-module) ページの説明では、application ID は「デバイス上と Google Play ストアでアプリを一意に識別する」もので、namespace は「生成される R クラスと BuildConfig クラスの Kotlin または Java のパッケージ名として使われる」ものです。さらに「アプリを公開したら、application ID は決して変更しないでください」と警告しています。ストアが別のアプリとして扱うからです。

Mirror Howl の Android アプリは Google Play には出しておらず(GitHub で APK として配布)、ユーザーに新しいアプリを入れて古いほうをアンインストールしてもらう手間と引き換えに、ID の変更は許容範囲でした。コミット `6d6975b` で変えたのは ID とバージョンだけです。

```diff
 android {
     namespace = "io.github.prosamik.mirrorhowl"
     defaultConfig {
-        applicationId = "io.github.prosamik.mirrorhowl"
+        applicationId = "com.prosamik.mirrorhowl"
-        versionCode = 3
-        versionName = "0.3.2"
+        versionCode = 4
+        versionName = "0.4.0"
```

`namespace` をそのままにすれば、Kotlin ファイルの移動も import の変更も要りません。ビルドした APK を見ると分かれ方が確認できます。パッケージは新しい ID、アクティビティは古いパッケージ名のままです。

```bash
aapt2 dump badging Mirror-Howl-0.4.0.apk | grep -E "^package|launchable-activity"
```

```text
package: name='com.prosamik.mirrorhowl' versionCode='4' versionName='0.4.0' platformBuildVersionName='17' platformBuildVersionCode='37' compileSdkVersion='37' compileSdkVersionCodename='17'
launchable-activity: name='io.github.prosamik.mirrorhowl.ui.MainActivity'  label='' icon=''
```

### バグ:相対アクティビティ名

`scripts/install-android.sh` はビルド、インストール、起動を行います。コミット `4a712b8` でパッケージ名は更新しましたが、起動の行はまだ相対クラス名を使っていました。

```bash
PACKAGE="com.prosamik.mirrorhowl"
"$ADB" -s "$DEVICE" shell am start -n "$PACKAGE/.ui.MainActivity" >/dev/null
```

`am start -n` では、`.` で始まるクラスはパッケージを基準に解決されます。そのパッケージは今や application ID なので、Android は `com.prosamik.mirrorhowl.ui.MainActivity` を探します。そんなクラスはありません。端末で試すと:

```bash
adb shell am start -n com.prosamik.mirrorhowl/.ui.MainActivity
```

```text
Starting: Intent { cmp=com.prosamik.mirrorhowl/.ui.MainActivity }
Error type 3
Error: Activity class {com.prosamik.mirrorhowl/com.prosamik.mirrorhowl.ui.MainActivity} does not exist.
```

スクリプトは出力を `/dev/null` に捨てていたので、インストールは成功したように見え、アプリが開かないだけでした。コミット `77001f5` で完全なクラス名に直しました。

```diff
-"$ADB" -s "$DEVICE" shell am start -n "$PACKAGE/.ui.MainActivity" >/dev/null
+"$ADB" -s "$DEVICE" shell am start -n "$PACKAGE/io.github.prosamik.mirrorhowl.ui.MainActivity" >/dev/null
```

さらに堅いのは、ハードコードせずに Android にランチャーアクティビティを聞く方法です。

```bash
adb shell cmd package resolve-activity --brief -a android.intent.action.MAIN -c android.intent.category.LAUNCHER com.prosamik.mirrorhowl
```

```text
priority=0 preferredOrder=0 match=0x108000 specificIndex=-1 isDefault=false
com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.ui.MainActivity
```

`AndroidManifest.xml` の中では、`.ui.MainActivity` のような相対名は **namespace** を基準に解決されるので、マニフェストは問題ありませんでした。完全な名前が必要なのは、パッケージを使う外部のツール(adb、コンポーネントを明示したディープリンク、他のアプリからのインテント)だけです。

**Android ユーザーが古いアプリをアンインストールしなければならない理由:** application ID が違えば別のアプリなので、新しい APK は古いアプリの隣にインストールされます。古いアプリを更新することも、そのデータを読むこともできません。

## Panda Stream:移行できないなら、そう伝える

Panda Stream 1.2.0 は両方のアプリの ID を変え、あえて何も移行しませんでした。

- **iPad:** ストリームキー、デバイスの ID 鍵、信頼済みデバイスはキーチェーンにあります(`StudioSecurity/SecureStore.swift` の `KeychainStore`)。キーチェーンの項目はアプリのアクセスグループに属し、それはチームと Bundle ID から決まるので、新しいアプリからは見えません。
- **Mac:** Panda Stream Sender には画面収録の許可が必要で、macOS はこれをアプリごとに与えます。新しい ID なら、もう一度聞かれます。
- **YouTube のサインイン:** iOS 向けの Google OAuth クライアントは Bundle ID に紐づくので、1.2.0 ではサインインを、ユーザーが自分の使う Bundle ID 用に作ったクライアントに切り替えました。

なので README の [Download](https://github.com/proSamik/panda-stream#download) セクションでははっきりこう書いています。「1.2.0 からアプリの Bundle ID が新しくなりました(iPad は `com.prosamik.pandastream`、Mac は `com.prosamik.pandastream.sender`)。そのため新しいアプリとしてインストールされます。画面収録をもう一度許可し、iPad と Mac をもう一度 1 回ペアリングし、ストリームキーを入力し直してから、古いコピーを削除してください。」中途半端に動く移行より、明確なアップグレード手順のほうが良いです。プロジェクトページは [/projects/panda-stream](/projects/panda-stream) にあります。

## 自分で Bundle ID を変えるときのチェックリスト

1. **ID に紐づくものを洗い出します:** 環境設定、コンテナ、App Group、キーチェーンのアクセスグループ、iCloud コンテナ、プッシュのトピック、URL スキームとユニバーサルリンク、システム拡張、プライバシー許可、OAuth クライアント、ストアのレコード、クラッシュ解析とアナリティクスのプロジェクト。
2. **プレフィックスを 1 つの変数にまとめ**、すべてのターゲットとグループをそこから作ります。
3. **Mac(サンドボックスなし):** 古い環境設定ドメインを、最初に、1 回だけ、上書きせずにコピーします。コピーしたキーの数をログに残します。
4. **Mac のシステム拡張:** 古いものの無効化を頼み、ユーザーには先に古いアプリからアンインストールしてもらいます。
5. **iOS:** App Group は実行時に解決します。再ペアリングや再サインインを前提にします。古いアプリの最後のアップデートで、移行を案内することも検討します。
6. **Android:** `applicationId` を変え、`namespace` は残し、スクリプトから `/.` のアクティビティ名を grep し、`versionCode` を上げます。
7. **バージョンを上げ**(Mirror Howl は 0.3.3 から 0.4.0、Panda Stream は 1.1.1 から 1.2.0)、アップグレード手順をリリースノートと README に書きます。

## トラブルシューティング

| エラーや症状 | 原因 | 対処 |
|---|---|---|
| `Error: Activity class {com.prosamik.mirrorhowl/com.prosamik.mirrorhowl.ui.MainActivity} does not exist.` | 相対クラス名が新しい application ID を基準に解決された | 完全なクラス名を使うか、`cmd package resolve-activity` を使う |
| Android のインストールスクリプトは成功するのにアプリが開かない | `am start` のエラーが `/dev/null` に捨てられていた | 黙らせず、終了時の出力を確認する |
| アップデート後に "Mirror Howl Camera" が 2 つある | 古いアプリのシステム拡張がまだインストールされている | 古いアプリからアンインストールし、新しいアプリからインストールする |
| `systemextensionsctl list` に `[terminated waiting to uninstall on reboot]` | 古い拡張のバージョンはすでに無効化済み | Mac を再起動する |
| サイドロードした IPA で画面共有がペアリング情報を読めない | 再署名ツールが変えた App Group ID をハードコードしていた | 実行時に `embedded.mobileprovision` からグループを解決する |

## AI エージェントに任せる場合

エージェントはプロジェクト全体の識別子の名前変更は得意ですが、その変更がプロジェクトの外で何を壊したかに気づくのは苦手です。確認させましょう。

- Xcode プロジェクトだけでなく、ID が出てくるすべての場所の一覧を出させます(コード、スクリプト、ドキュメント、CI に対して `grep -rn "old.prefix"`)。
- 実機でインストールスクリプトを実行させ、出力を読ませます。エラーを黙らせてはいけません。
- 署名ファイル、プロファイル、`Signing.local.xcconfig` の値は絶対にコミットさせないでください。チーム ID や鍵はチャットに出さないようにします。

```text
We are changing the bundle ID prefix from <old-prefix> to <new-prefix>.
1. List every file and line that contains <old-prefix> (code, project files, scripts, docs, CI), grouped by platform.
2. For Android, show applicationId and namespace and every `am start` or component name in scripts.
3. Propose the changes, but do not edit signing files, profiles or local xcconfig files.
4. Write the user-facing upgrade steps: what carries over and what users must redo.
```

## よくある質問

### すでに App Store にあるアプリの Bundle ID は変えられますか?

同じアプリのレコードのままでは変えられません。Bundle ID が違えば App Store Connect では別のアプリになり、ユーザーは別々にインストールすることになります。変更に意味があるのは、ストアに初めて出す前か、ストア外で配布しているアプリの場合です。

### Bundle ID を変えるとユーザーの設定は消えますか?

移行しなければ消えます。サンドボックスなしの Mac アプリなら、初回起動時に古い環境設定ドメインをコピーできます。iOS アプリは古いアプリのデータを読めないので、ユーザーにもう一度サインインやペアリングをしてもらう前提で計画しましょう。

### Android の applicationId と namespace の違いは何ですか?

application ID は、デバイス上と Google Play でアプリを識別するものです。namespace は、コードと、生成される R クラスと BuildConfig クラスのパッケージです。Mirror Howl のように、ID を変えて namespace はそのままにできます。

### applicationId を変えたら am start が "Activity class does not exist" と言うのはなぜですか?

ドットで始まるクラス名は application ID を基準に解決されます。コードがまだ古いパッケージにあるなら、完全なクラス名を渡すか、`cmd package resolve-activity` で Android にランチャーアクティビティを聞いてください。

### App Group が変わっても、サイドロードした iOS アプリが動き続けるにはどうすればいいですか?

Info.plist の固定 ID ではなく、実行時にアプリの `embedded.mobileprovision` から App Group を読み、コンテナを持つ最初のグループを使います。

### Bundle ID を変えたらバージョンも上げる必要がありますか?

OS は求めませんが、ユーザーとリリースノートのためには必要です。破壊的な変更として扱い、マイナーかメジャーのバージョンを上げましょう。

## 次のステップ

アップグレードの詳しい注意点は、Mirror Howl の [Install](https://github.com/proSamik/mirror-howl#install) セクションと Panda Stream の [Download](https://github.com/proSamik/panda-stream#download) セクションに、コードは [Mirror Howl のリポジトリ](https://github.com/proSamik/mirror-howl)にあります。リリース側(署名、公証、サイドロード用 IPA と APK)は [公証済み DMG、サイドロード用 IPA と APK を 1 つの GitHub リリースで配布する方法](/blogs/notarized-dmg-sideload-ipa-apk-github-release)にまとめています。App Store に出すなら [iOS アプリを App Store で公開する方法](/blogs/publish-ios-app-app-store-step-by-step)をどうぞ。

ユーザー向けにアップデート手順の動画を録るなら、[Subclip](subclip:inline-update-walkthrough) は録画を短いクリップに仕上げられる macOS アプリ付きの AI 動画エディタです。そしてこういう開発者向けガイドを書いているなら、[Rankizz](rankizz:inline-guide-tracking) が "change bundle id ios" で順位を取れているか、AI 検索に引用されているかを追跡します。
