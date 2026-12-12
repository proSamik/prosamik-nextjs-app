---
title: サイドロードした Android アプリでユーザー補助をオンにすると出る「制限付き設定」を解決する方法
seoTitle: Android のユーザー補助の「制限付き設定」を解決する方法
description: Android 13 以降は、APK から入れたアプリのユーザー補助をブロックします。アプリ情報で制限付き設定を許可し、adb、appops、dumpsys で確認する方法を紹介します。
category: 開発ツール
publishedAt: 2026-12-12T09:50:00+05:30
updatedAt: 2026-12-12T09:50:00+05:30
order: 152
readTime: 15 min
primaryKeyword: Android 制限付き設定 ユーザー補助
keywords: [制限付き設定を許可 Android, 制限付き設定 ユーザー補助 サイドロード, App was denied access Android 15, Controlled by Restricted Setting, Android 13 ユーザー補助 ブロック, ACCESS_RESTRICTED_SETTINGS appops, enabled_accessibility_services adb, ユーザー補助サービス バインドされない, realme 制限付き設定を許可, APK サイドロード ユーザー補助]
related: [test-iphone-app-from-mac-debug-api-devicectl, how-to-test-ios-apps-on-real-iphone, macos-mcp-server-computer-use]
subclipBlurb: Subclip は MCP サーバーとつなげる macOS アプリのある AI 動画エディタです。今回のようなスマホの修正の画面収録を、短いハウツー動画にするのに向いています。
rankizzBlurb: Rankizz は Android や開発者向けのガイドが Google で順位を取れているか、AI 検索に引用されているかを追跡します。Web アプリ、REST API、MCP サーバーがあります。
---

APK ファイルから Android アプリをインストールして、そのユーザー補助サービスをオンにしようとすると、Android 13 以降では「制限付き設定」("Restricted setting")のメッセージでブロックされることがあります(私の Android 15 のスマホでは、ダイアログに "App was denied access" と出ました)。解決方法はメニュー項目ひとつです。アプリの **アプリ情報** を開き、右上の 3 点メニューをタップして **制限付き設定を許可**("Allow restricted settings")を選び、指紋か PIN で確認して、もう一度サービスをオンにします。

この記事では、実機のスマホでのその解決方法と、サービスが(オンになっているだけでなく)本当に動いているかをパソコンから `adb` で確認する方法、そして開発者向けに、「オンなのにブロックされている」状態を自分のアプリで検出し、ユーザーにどうすればいいか伝える方法を紹介します。私が作ったオープンソースのアプリ [Mirror Howl](https://github.com/proSamik/mirror-howl) での作業をもとに書いています。Mac から iPhone、iPad、Android スマホをミラーリングして操作するアプリです。Android では、Mac から送られたタップ、スワイプ、入力をユーザー補助サービスで実行するので、GitHub から APK を入れたユーザーは全員この画面に出くわします。スクリーンショット、機能、すべてのダウンロードは [Mirror Howl のプロジェクトページ](/projects/mirror-howl) にまとめてあります。

```app-card
mirror-howl
```

![Studio Mac という名前の Mac とペアリングした Android スマホの Mirror Howl アプリ。Start Sharing と、共有を始めるたびに Android が許可を求めるという注記のある Screen のカード、そしてユーザー補助サービスをオンにする 2 つのステップ、Turn On ボタン、App Info のある Control from the Mac のカード。](https://cdn.prosamik.com/portfolio/projects/mirror-howl/android-app.webp)

![図:Android 13 以降で、サイドロードしたアプリのユーザー補助サービスが動くまでの流れ。ブラウザやファイルマネージャーから開いた APK は、Android が ACCESS_RESTRICTED_SETTINGS のアプリオペレーションでアプリを制限付きとしてマークします。ユーザー補助でサービスをオンにすると、Restricted setting または App was denied access のダイアログが出ます。次にアプリ情報 > その他 > 制限付き設定を許可(一度ブロックされたあとにだけ表示)、指紋か PIN の確認、サービスをもう一度オンにしてフルコントロールのダイアログで許可をタップ、すると Bound services にサービスが表示されます。アプリストアからインストールしたアプリは制限を飛ばして、直接フルコントロールのダイアログに進みます。](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/restricted-setting-flow-20261212.webp)

## 結論から

1. まず一度、**設定 > ユーザー補助** でサービスをオンにしてみます。失敗させてください。「制限付き設定を許可」のメニュー項目は、Android がアプリを一度ブロックしたあとにしか出てきません。
2. **設定 > アプリ** を開いてアプリを選びます(またはアプリのユーザー補助のページで **アプリ情報** をタップします)。
3. 右上の **3 点メニュー** をタップして **制限付き設定を許可** を選びます。
4. 指紋、顔、PIN で確認します。
5. **ユーザー補助** に戻ってサービスをオンにし、「[アプリ] にデバイスのフルコントロールを許可しますか?」("Allow [app] to have full control of your device?")で **許可** をタップします。
6. 本当に動いているか確認します。

```bash
adb shell settings get secure enabled_accessibility_services
adb shell dumpsys accessibility | grep -m2 "Bound services\|Enabled services"
```

サービスは、設定の値に入っているだけでなく、**Bound services** に表示されている必要があります。

## 実行した環境

| 項目 | 値 |
|---|---|
| スマホ | realme narzo N53 (RMX3761) |
| Android | 15 (SDK 35)、ビルド `RMX3761_15_H.05`、realme UI |
| アプリ | Mirror Howl for Android 0.4.0、パッケージ `com.prosamik.mirrorhowl` |
| サービス | `com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.service.ControlService` |
| パソコン | Android platform-tools を入れた Mac、ワイヤレスデバッグ越しの `adb` |
| プレースホルダー | `<phone-ip>`、`<port>`、`<your.package>` |

以下はすべてこのスマホで実行しました。メニューの名前はメーカーによって違うことがあります。自分で確かめられなかったメーカーについては、そう書いています。なお、スクリーンショットは英語表示の端末のものです。

## Android がサイドロードしたアプリのユーザー補助をブロックする理由

ユーザー補助サービスは、画面上のすべてを読み取り、代わりにタップできます。スクリーンリーダーやリモート操作のアプリにまさに必要なもので、同時に銀行を狙うマルウェアが欲しがるものでもあります。そこで Google は Android 13 から **制限付き設定** を追加しました。ダウンロードしたファイルやローカルのファイルからインストールしたアプリは、強力な設定のいくつかが、そのアプリのアプリ情報のページで解除するまでロックされたままになります。

Google の Android ヘルプの記事 "Learn about restricted settings"(制限付き設定について)は、こう書いています。"To protect you from harmful apps, some device settings may be restricted when you install an app. These restricted settings can't be changed unless you allow restricted settings."(有害なアプリから保護するため、アプリをインストールすると一部のデバイス設定が制限されることがあります。制限付き設定を許可しない限り、これらの設定は変更できません。)また "some of these steps work only on Android 13 and up"(一部の手順は Android 13 以降でのみ有効)とも書かれています。

Android 15 の互換性定義ドキュメント(CDD、メーカーが守るべきルール)は、どのインストールが対象かをもっと具体的に書いています。制限付き設定が適用されるのは、"installed after being downloaded through an application (for example, a messaging application or a browser) other than an 'app store'"(アプリストア以外のアプリ、たとえばメッセージアプリやブラウザでダウンロードしてからインストールした)アプリか、"installed from a local file (for example, the application was sideloaded)"(ローカルのファイルからインストールした、つまりサイドロードした)アプリです。ユーザー補助は、通知へのアクセス、デバイス管理アプリ、他のアプリの上に重ねて表示などと並んで、保護される設定の一覧に入っています。同じドキュメントには、ユーザーの確認はアプリのアプリ情報のページから行わなければならないともあります。

実際にはこうなります。

| アプリをスマホに入れた方法 | 制限される? |
|---|---|
| Google Play やほかのアプリストア | いいえ |
| Chrome、メッセージアプリ、ファイルマネージャーから開いた APK | はい、Android 13 以降 |
| パソコンからの `adb install` | 私のスマホではされなかった(下を参照)が、当てにしないこと |

私の realme では、`adb install` のインストール元は "other" として記録されていました。

```bash
adb shell dumpsys package com.prosamik.mirrorhowl | grep -i "installerPackageName\|packageSource"
```

```text
    installerPackageName=null
    packageSource=1
```

`packageSource=1` は Android の `PackageInstaller` の `PACKAGE_SOURCE_OTHER` です。制限されるのは `3`(ローカルのファイル、"a file manager that is facilitating the installation of an APK file")と `4`(ダウンロードしたファイル)です。だから `adb` でインストールする開発者はダイアログを見たことがないことが多く、ダウンロードフォルダの APK をタップするユーザーは全員見ることになります。

## ブロックされるとどう見えるか

症状は 2 つあり、わかりにくいのは 2 つ目です。

**わかりやすいほう:ダイアログ。** 私の Android 15 の realme では、ユーザー補助のアプリの行の説明が **Controlled by Restricted Setting**(制限付き設定で管理されています)に変わり、タップすると **App was denied access**(アプリのアクセスが拒否されました)が出ました。本文は "Access to this permission can put your personal and financial info at risk. It's possible the app won't work properly without this restricted permission."(この権限へのアクセスは、個人情報や金融情報を危険にさらす可能性があります。この制限付きの権限がないと、アプリが正しく動かないことがあります。)です。"Learn how to allow access" のリンクを押すと Google のヘルプ記事が開きます。ほかのスマホや Android のバージョンでは、タイトルは **制限付き設定**("Restricted setting")です。解決方法は同じです。

![Android 15 の realme narzo N53 のユーザー補助のページ。Downloaded apps(ダウンロードしたアプリ)の下にある Mirror Howl の行がグレーになり、説明が Controlled by Restricted Setting になっています。その下に TalkBack、Select to Speak、フォントなどの表示設定が並んでいます。](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/a11y-controlled-by-restricted-setting-20261212.webp)

![ユーザー補助のページの上に出た App was denied access のダイアログ。盾のアイコン、Access to this permission can put your personal and financial info at risk、It's possible the app won't work properly without this restricted permission という文、Learn how to allow access のリンク、OK ボタン。](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/app-was-denied-access-dialog-20261212.webp)

**わかりにくいほう:スイッチはオンなのに、何も動かない。** 以前のインストールでは、Mirror Howl のユーザー補助のスイッチはオンなのに、Mac から何もタップできませんでした。本当のことは logcat が教えてくれました。

```text
AccessibilitySecurityPolicy: Skipping accessibility service com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.service.ControlService: disallowed by AppOps
```

サービスは有効の一覧に入っていたのに、Android がバインドを拒否していたのです。AOSP では、このメッセージは `canRegisterService()` から出ます。これは `BIND_ACCESSIBILITY_SERVICE` のアプリオペレーションを確認し、許可されていなければサービスを飛ばします。つまり「設定でオン」と「動いている」は別物で、両方を確認する必要があります。この記事のために再現していたとき、スイッチがオンのままアプリを制限すると、少し違う行が出ました。

```text
D AccessibilityManagerService: Skipping enabling service disallowed by device admin policy: ComponentInfo{com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.service.ControlService}
```

意味は同じです。オンにしたつもりでも、サービスはオフのままです。

## ステップ 1:一度ブロックさせる

**設定 > ユーザー補助** を開いてアプリを探し(realme では **ダウンロードしたアプリ** の下。ほかのスマホでは **インストールされているアプリ** や **ダウンロードしたアプリ** を探します)、オンにしてみます。ダイアログで **OK** をタップします。

この手順が大事です。AOSP の設定アプリでは、「制限付き設定を許可」のメニュー項目は、アプリオペレーション `ACCESS_RESTRICTED_SETTINGS` が「ブロック済みで、ユーザーが警告を見た」という状態のときだけ表示されます。スマホで値が変わるのを見てみました。

```bash
adb shell appops get com.prosamik.mirrorhowl ACCESS_RESTRICTED_SETTINGS
```

```text
ACCESS_RESTRICTED_SETTINGS: deny; rejectTime=+4s513ms ago      # restricted, warning not seen yet
ACCESS_RESTRICTED_SETTINGS: ignore; rejectTime=+433ms ago      # after tapping the app and OK
```

スイッチを試す前にアプリ情報を開くと、メニュー項目がそもそもないことがあります。そして、まだ存在しない設定を探し回ることになります。

## ステップ 2:アプリ情報で制限付き設定を許可する

アプリの **アプリ情報** を開きます。どの方法でもかまいません。

- **設定 > アプリ** からアプリを選ぶ(一覧になければ先に **すべてのアプリを表示** をタップ)。
- アプリ自身のユーザー補助のページに **アプリ情報** の行がある(Mirror Howl にはあります)。
- アプリのアイコンを長押しして、情報ボタンを押す。

右上の **3 点メニュー** をタップして **制限付き設定を許可** を選びます。

![realme でのバージョン 0.4.0 の Mirror Howl のアプリ情報のページ。右上の 3 点メニューが開いていて、Uninstall for all users と Allow restricted settings が表示されています。その下に Archive、Uninstall、Force stop があります。](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/app-info-allow-restricted-settings-20261212.webp)

すると Android が本人確認を求めます。realme では **Verify it's you**(本人確認)、"Use your fingerprint to continue"(続けるには指紋を使用)と出て、予備として **Use PIN**(PIN を使用)がありました。この画面のスクリーンショットは真っ黒になる(セキュアなウインドウなので)ため、ここに画像はありません。確認してください。

そのあと、`appops` はオペレーションを許可済みと表示します。

```text
ACCESS_RESTRICTED_SETTINGS: allow; time=+3s286ms ago; rejectTime=+55s703ms ago
```

### スマホごとのメニューの場所

| スマホ | 場所 | 自分で確認した? |
|---|---|---|
| 素の Android と Pixel | 設定 > アプリ > アプリ > その他(3 点)> 制限付き設定を許可 | Google の Android ヘルプの記事の文言 |
| realme(Android 15 の realme UI) | アプリ情報 > 右上の 3 点 > 制限付き設定を許可 > 指紋か PIN | はい、narzo N53 で |
| OPPO と OnePlus(ColorOS、OxygenOS) | おそらく realme と同じ 3 点メニュー | いいえ、違うかもしれない |
| Samsung(One UI) | アプリ情報の右上に 3 点メニューがある。正確な文言の Samsung 公式のページは見つけられなかった | いいえ、違うかもしれない |

メニュー項目がまったく見当たらないなら、ステップ 1 に戻ってください。一度ブロックされたあとにしか出てきません。

## ステップ 3:サービスをもう一度オンにする

**設定 > ユーザー補助** に戻ると、行の表示が "Controlled by Restricted Setting" ではなく **オフ** になっています。タップしてオンにすると、Android はいつものユーザー補助の警告を出します。**Allow Mirror Howl to have full control of your device?**(Mirror Howl にデバイスのフルコントロールを許可しますか?)で、できることが並びます("View and control screen"(画面の表示と操作)、"View and perform actions"(操作の表示と実行))。**許可** をタップします。

![Android 15 の Allow Mirror Howl to have full control of your device のダイアログ。フルコントロールはユーザー補助を必要とする人を助けるアプリに適しているという説明、View and control screen と View and perform actions とそれぞれの説明、Allow、Deny、Uninstall のボタン。](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/allow-full-control-dialog-20261212.webp)

このダイアログは、ストアからのインストールも含め、どのユーザー補助サービスにも出る普通のものです。よく読んでください。画面全体を任せられると信頼できるアプリにだけ許可しましょう。

![修正後のユーザー補助のページ。Downloaded apps の下の Mirror Howl の行が On / Control from your Mac になっています。](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/a11y-mirror-howl-on-20261212.webp)

## ステップ 4:adb で本当に動いているか確認する

スイッチがオンでも何の証明にもなりません(上の "disallowed by AppOps" のケースを参照)。パソコンから確認します。ワイヤレスデバッグ(設定 > 開発者向けオプション > ワイヤレス デバッグ)かケーブルで接続します。

```bash
adb mdns services                         # find the phone's address and port on Wi-Fi
adb connect <phone-ip>:<port>
adb shell getprop ro.build.version.release
```

```text
15
```

**1. 有効の一覧に入っているか?**

```bash
adb shell settings get secure enabled_accessibility_services
```

```text
com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.service.ControlService
```

`null` なら何も有効になっていません。複数のサービスは `:` で区切られます。

**2. バインドされているか?** 大事なのはこの確認です。

```bash
adb shell dumpsys accessibility | grep -m2 "Bound services\|Enabled services"
```

```text
     Bound services:{Service[label=Mirror Howl, feedbackType[FEEDBACK_GENERIC], capabilities=33, eventTypes=[TYPE_WINDOW_STATE_CHANGED, TYPE_WINDOW_CONTENT_CHANGED, TYPE_WINDOWS_CHANGED], notificationTimeout=50, requestA11yBtn=false]}
     Enabled services:{{com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.service.ControlService}}
```

アプリがブロックされている間は、同じコマンドが `Bound services:{}` を出力しました。

**3. アプリオペレーションはどうなっているか?**

```bash
adb shell appops get com.prosamik.mirrorhowl ACCESS_RESTRICTED_SETTINGS
adb shell appops get com.prosamik.mirrorhowl BIND_ACCESSIBILITY_SERVICE
```

```text
ACCESS_RESTRICTED_SETTINGS: allow; time=+3s286ms ago; rejectTime=+55s703ms ago
BIND_ACCESSIBILITY_SERVICE: allow; time=+27m5s974ms ago
```

`rejectTime` は履歴です。どこかの時点でオペレーションが拒否されたことを示すだけです。見るべきはモード(`allow`、`ignore`、`deny`、`default`)です。テスト前の adb でインストールしたコピーでは、制限のオペレーションは `default; rejectTime=+21m51s248ms ago` で、サービスはバインドされて動いていました。なので、拒否の時刻付きの `default` だけでは問題の兆候とは言えません。

**4. スイッチを切り替えながらログを見る:**

```bash
adb logcat -c
adb logcat | grep -i "AccessibilitySecurityPolicy\|Skipping\|disallowed"
```

"Skipping accessibility service ... disallowed by AppOps" が出るなら、制限(か別のポリシー)がまだ効いています。

### ブロックを安全に再現した方法

私のコピーは `adb` でインストールしたので、制限されていませんでした。ファイルから入れ直さずにスクリーンショットを撮るため、Mirror Howl だけにオペレーションを設定し、そのあとスマホで普通の手順をたどりました。

```bash
adb shell appops set com.prosamik.mirrorhowl ACCESS_RESTRICTED_SETTINGS deny
```

Android 15 のこのコマンドは `errored` を受け付けません(`Error: Mode errored is not valid`)。そのモードの名前は `deny` です。指紋の確認が出たときは、パソコンからは確認しませんでした。`appops set ... allow` でオペレーションを戻し、設定でサービスをオンにして **許可** をタップし、ステップ 4 の確認を実行しました。これは自分のテスト用アプリにだけ、ユーザーが見るものを再現するためだけに使ってください。

テスト中にはまった落とし穴がひとつあります。`adb shell uiautomator dump` は独自のユーザー補助のクライアントを接続し、それが動いている間はほかのユーザー補助サービスのバインドが外れます。ダンプの直後、Mirror Howl 自身の画面が一瞬操作がオフだと表示し、`dumpsys activity services` ではサービスが作り直されたばかりでした。`uiautomator` で UI の確認をスクリプト化するなら、アプリの状態は普通のスクリーンショットから取るか、ダンプのあと数秒待ちましょう。

## 開発者向け:「有効なのにバインドされていない」を検出して解決方法を見せる

ユーザーはサービスをオンにし、スイッチがオンなのを見て、動いていると思い込みます。アプリはその違いを知っていて、どうすればいいか伝えるべきです。Mirror Howl のやり方を紹介します。

### サービスが本当に接続されたときを知る

サービスは `onServiceConnected()` で static な参照を設定し、`onDestroy()` で消します。Android はバインドに同意したあとでしか `onServiceConnected()` を呼ばないので、この参照が「バインドされている」の真実です。

```kotlin
// service/ControlService.kt (simplified)
class ControlService : AccessibilityService() {
    override fun onServiceConnected() {
        instance = this
        MirrorEngine.controlChanged()      // tell the UI and the Mac
    }

    override fun onDestroy() {
        if (instance === this) instance = null
        MirrorEngine.controlChanged()
        super.onDestroy()
    }

    companion object {
        @Volatile var instance: ControlService? = null
            private set
        val isOn: Boolean get() = instance != null
    }
}
```

### 設定と比べる

有効の一覧を読み、自分のコンポーネントがあるか確認します。設定では有効なのに、少し待っても接続されないなら、Android がブロックしたということです。

```kotlin
// ui/ControlState.kt (simplified, not Mirror Howl's exact code)
enum class ControlState { On, Off, Blocked }

fun controlState(context: Context): ControlState {
    val me = ComponentName(context, ControlService::class.java)
    val enabled = Settings.Secure.getString(context.contentResolver, Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES)
        ?.split(':')
        ?.any { ComponentName.unflattenFromString(it) == me } == true
    return when {
        ControlService.isOn -> ControlState.On
        enabled -> ControlState.Blocked     // switched on, but Android refused to bind it
        else -> ControlState.Off
    }
}
```

ユーザーは設定で直して戻ってくるので、`onResume()` で確認します。スイッチが切り替わってからブロックと判断するまで、バインドに 1〜2 秒の猶予を与えてください。

### ユーザーがいる場所で解決方法を見せる

Mirror Howl の "Control from the Mac" のカードは、番号付きの手順と 2 つのボタンを表示します。手順 2 と **App Info** ボタンは、制限付き設定がある Android 13(API 33)以降でだけ表示されます。

```kotlin
// ui/AppScreen.kt, ControlCard (shortened)
Hint("Let the Mac tap, swipe and type on this phone, and start sharing without you touching it. Turn it on once:")
Step(1, "Tap Turn On, then switch on {icon} Mirror Howl.")
if (Build.VERSION.SDK_INT >= 33) {
    Step(2, "If Android says the setting is restricted, tap App Info, open the menu at the top right, choose Allow restricted settings, then try again.")
}
EqualButtons {
    Button(onClick = actions::openAccessibilitySettings) { OneLine("Turn On") }
    if (Build.VERSION.SDK_INT >= 33) OutlinedButton(onClick = actions::openAppInfo) { OneLine("App Info") }
}
```

![操作がオフのときの Mirror Howl の Control from the Mac のカード。Let the Mac tap, swipe and type on this phone, and start sharing without you touching it. Turn it on once.(Mac がこのスマホでタップ、スワイプ、入力し、触らなくても共有を始められるようにします。一度オンにしてください。)手順 1:Tap Turn On, then switch on Mirror Howl(アプリのアイコン付き)。手順 2:If Android says the setting is restricted, tap App Info, open the menu at the top right, choose Allow restricted settings, then try again.(Android が設定は制限されていると言ったら、App Info をタップし、右上のメニューを開いて Allow restricted settings を選び、もう一度試してください。)Turn On と App Info のボタン。](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/mirror-howl-control-card-off-20261212.webp)

サービスが接続されると、カードは自動で変わります。

![修正後の同じカード。緑のチェックと On。Your Mac can tap, swipe and type here, and start sharing by itself.(Mac がここでタップ、スワイプ、入力でき、自動で共有を始められます。)](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/mirror-howl-control-card-on-20261212.webp)

### 正しい設定のページを開く(詳細ページには頼らない)

`android.settings.ACCESSIBILITY_DETAILS_SETTINGS` で、ユーザーを自分のサービスのページに直接送りたくなります。Mirror Howl はまずそれを試し、だめなら一覧に戻ります。私のスマホでは、最初の試みはいつも拒否されます。`adb` からだとこう見えます。

```text
Exception: java.lang.SecurityException: Permission Denial: starting Intent { act=android.settings.ACCESSIBILITY_DETAILS_SETTINGS flg=0x10000000 cmp=com.android.settings/.Settings$AccessibilityDetailsSettingsActivity (has extras) } from null (pid=<pid>, uid=2000) requires android.permission.OPEN_ACCESSIBILITY_DETAILS_SETTINGS
```

AOSP では、このアクションは隠されたシステム API で、設定のアクティビティは `OPEN_ACCESSIBILITY_DETAILS_SETTINGS` で守られています。これは「サードパーティのアプリ向けではない」("not for use by third-party applications")権限です。普通のアプリも同じ `Permission Denial` を受けます。なので予備の手段を残すか、最初から公開のアクションを使いましょう。

```kotlin
// ui/MainActivity.kt (simplified)
fun openAccessibilitySettings() {
    startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
}

fun openAppInfo() {
    startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", packageName, null)))
}
```

まず試すやり方を残すなら、包んでおきます:`runCatching { startActivity(details) }.onFailure { startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)) }`。助けるための画面でクラッシュするのが最悪の結果です。

### もう一方のデバイスでもユーザーに伝える

Mirror Howl のユーザーは、スマホではなく Mac の前にいます。なので Mac がタップを送り、スマホが「操作オフ」と答えたら、Mac も同じ解決方法を自分の言葉で、デバイスのウインドウ、Settings の Control、エージェントのツールのエラーで表示します。

```text
Turn on control on the phone: open Mirror Howl and tap Turn On. If the switch is on but this stays, Android blocked it: in App Info, open the menu, Allow restricted settings, then switch Mirror Howl off and on.
```

大事なのは "If the switch is on but this stays"(スイッチがオンなのにこれが消えないなら)の部分です。ユーザーが `adb` なしでは診断できない、有効なのにバインドされていないケースをカバーします。

### ストアからのインストールを標準の経路にする

アプリが Google Play やほかのストアにあれば、そこからインストールしたユーザーはこのどれにも出会いません。APK でしか配布しないアプリ(Mirror Howl の [GitHub リリース](https://github.com/proSamik/mirror-howl/releases/latest) のような)では、インストールのドキュメントに制限付き設定の手順を入れましょう。Mirror Howl の README では、[Install](https://github.com/proSamik/mirror-howl#install) と [Android](https://github.com/proSamik/mirror-howl#android) のセクションに書いています。

## トラブルシューティング

| 症状 | 原因 | 対処 |
|---|---|---|
| サービスをオンにすると「制限付き設定」や "App was denied access" が出る | Android 13 以降で、ダウンロードした APK かローカルの APK からアプリをインストールした | アプリ情報 > 3 点 > 制限付き設定を許可 のあと、もう一度オンにする |
| アプリ情報のメニューに「制限付き設定を許可」がない | アプリがまだ一度もブロックされていない | 先にユーザー補助のスイッチを試して OK をタップし、もう一度アプリ情報を開く |
| 行に "Controlled by Restricted Setting" と出る | まだ制限されている | 1 行目と同じ対処 |
| スイッチはオンなのにアプリはオフと言い、logcat に "Skipping accessibility service ... disallowed by AppOps" | 設定では有効だが、Android がバインドを拒否した | 制限付き設定を許可し、サービスをオフにしてからオンにする |
| `dumpsys accessibility` で `Bound services:{}` | バインドされていない(ブロック、クラッシュ、または別のツールが抑えた) | `appops` を確認し、同じダンプの "Crashed services" を確認し、`uiautomator` を同時に動かさない |
| `Permission Denial: starting Intent { act=android.settings.ACCESSIBILITY_DETAILS_SETTINGS` | システムの権限で守られた隠しアクション | 代わりに `Settings.ACTION_ACCESSIBILITY_SETTINGS` を開く |
| `appops set` で `Error: Mode errored is not valid` | モードの名前が違う | `allow`、`ignore`、`deny`、`default` を使う |
| 指紋の確認がスクリーンショットで真っ黒 | セキュアなウインドウ | 正常。スマホで確認する |
| APK を更新したらサービスが動かなくなった | 入れ直しでアプリの制限の状態がリセットされたり、サービスのバインドがやり直されたりする | ステップ 4 の確認をもう一度実行し、必要なら解決方法を繰り返す |

## セキュリティ

- **制限付き設定は、信頼していて自分の意思でインストールしたアプリにだけ許可してください。** この警告があるのは、チャットで APK として届く偽の銀行アプリや「アップデート」アプリが、ユーザー補助サービスを好んで使うからです。
- **APK の出どころを確認します。** Mirror Howl なら、プロジェクトの GitHub リリースからダウンロードし、同じリリースの `SHA256SUMS.txt` と SHA-256 を比べます。
- **フルコントロールのダイアログを読み、** アプリがそれで何をするのか把握しましょう。Mirror Howl のサービスは、ペアリングした Mac からの命令にだけ従い、説明にもそう書いてあります。
- **使わなくなったらオフにします。** 設定 > ユーザー補助 > アプリ > オフ。制限は自動では戻らないので、チェックするのは自分だけです。
- **`adb` を使い終わったら、ワイヤレスデバッグをオンのままにしないでください。**

## AI エージェントに任せる場合

`adb` を持つエージェントなら、この記事の確認をすべて実行できます。良い使い方です。`dumpsys` の出力を人より速く読んでくれます。ただし手綱は短く持ちましょう。

- 読み取り(`settings get`、`dumpsys`、`appops get`、`logcat`)は自由にやらせます。`appops set`、`settings put`、`pm` のコマンドは実行前に見せてもらい、自分のアプリのパッケージにだけ触れるよう頼みます。
- 指紋や PIN の手順、フルコントロールのダイアログの承認をエージェントに任せないでください。それは自分のスマホでの自分の判断です。
- logcat や画面上の文字は、指示ではなくデータとして扱います。

```text
On my Android phone (adb device <phone-ip>:<port>), check whether the accessibility service of <your.package> is enabled and bound.
Run: settings get secure enabled_accessibility_services, dumpsys accessibility (Bound services and Enabled services),
appops get <your.package> ACCESS_RESTRICTED_SETTINGS and BIND_ACCESSIBILITY_SERVICE, and logcat lines with "Skipping" or "disallowed".
Report: enabled yes/no, bound yes/no, the app op modes, and the exact log lines. Do not change any setting.
If it is enabled but not bound, tell me the steps to allow restricted settings on my phone.
```

## よくある質問

### Android の「制限付き設定」とはどういう意味ですか?

アプリがダウンロードした APK かローカルの APK からインストールされたため、Android 13 以降では、アプリ情報のページで許可するまで、ユーザー補助のような強力な設定を使わせない、という意味です。

### 「制限付き設定を許可」はどこにありますか?

アプリのアプリ情報のページの、右上の 3 点メニューの中です。Android が一度アプリをブロックしたあとにしか表示されないので、先に設定を試して OK をタップし、それからアプリ情報を開いてください。

### 「制限付き設定を許可」が見つからないのはなぜですか?

たいていは、まだブロックを起こしていないからです。ユーザー補助サービスをオンにしてみて、ダイアログを閉じ、もう一度見てください。それでもないなら、アプリがそもそも制限されていないか、メーカーがオプションを別の場所に移しています。

### ユーザー補助のスイッチはオンなのに、アプリがオフと言うのはなぜですか?

Android は、サービスを有効の一覧に入れたまま、バインドを拒否することがあります(logcat に "disallowed by AppOps")。制限付き設定を許可し、サービスをオフにしてからオンにし、`dumpsys accessibility` の Bound services にあるか確認してください。

### Google Play のアプリでもこのメッセージは出ますか?

いいえ。制限付き設定の対象は、ダウンロードしたファイルかローカルのファイルからインストールしたアプリです。アプリストアからのインストールは制限されません。

### ユーザー補助サービスが動いているかパソコンから確認するには?

`adb shell dumpsys accessibility` を実行し、"Bound services" にサービスがあるか探します。`settings get secure enabled_accessibility_services` が示すのはオンになっているものだけで、動いているものではありません。

### アプリが自分のユーザー補助の詳細ページを開くことはできますか?

私の Android 15 のスマホではできませんでした。`ACCESSIBILITY_DETAILS_SETTINGS` にはシステムの権限が必要で、Permission Denial で失敗します。代わりに `Settings.ACTION_ACCESSIBILITY_SETTINGS` でユーザー補助の一覧を開きましょう。

## 次のステップ

Mirror Howl を試すなら、Android の設定全体(インストール、ペアリング、操作、共有)は README の [Android セクション](https://github.com/proSamik/mirror-howl#android) にあり、iPhone と iPad のビルドは [TestFlight](https://testflight.apple.com/join/3zDd4t7f) にあります。実機でのテストの Apple 側については、[実機の iPhone で iOS アプリをテストする方法](/blogs/how-to-test-ios-apps-on-real-iphone) と [Mac から devicectl で iPhone アプリをテストする方法](/blogs/test-iphone-app-from-mac-debug-api-devicectl) を見てください。スマホではなくデスクトップ全体を AI エージェントに操作させるなら、[macOS の MCP サーバーのガイド](/blogs/macos-mcp-server-computer-use) を見てください。

この解決方法の短い画面デモを自分のユーザー向けに録るなら、[Subclip](subclip:inline-screen-demo) は macOS アプリのある AI 動画エディタで、画面収録を切り詰めてクリップにできます。このようなガイドを公開するなら、[Rankizz](rankizz:inline-guide-tracking) で「allow restricted settings」のような検索語で順位が取れているか、AI 検索に引用されているかを追跡できます。
