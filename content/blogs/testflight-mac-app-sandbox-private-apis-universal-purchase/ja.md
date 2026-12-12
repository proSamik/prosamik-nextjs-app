---
title: Mac アプリが TestFlight に出せない原因は?サンドボックス、プライベート API、ユニバーサル購入
seoTitle: Mac アプリが TestFlight に出せない原因|サンドボックスとプライベート API
description: Mac の TestFlight が受け付けるのは App Store 向けビルドだけです。サンドボックス、プライベート API、ユニバーサル購入で、Mac アプリを出せるかどうかが決まる仕組みを解説します。
category: Apple App Store
publishedAt: 2026-12-12T10:30:00+05:30
updatedAt: 2026-12-12T10:30:00+05:30
order: 170
readTime: 14 min
primaryKeyword: TestFlight Mac アプリ
keywords: [TestFlight Mac アプリ, Mac アプリ TestFlight サンドボックス, app sandbox not enabled itms-90296, ガイドライン 2.5.1 プライベート API, ガイドライン 2.4.5 Mac App Store, ユニバーサル購入 同じバンドル ID, Developer ID 公証 DMG, Mac App Store と Developer ID の違い, TestFlight ビルド番号, Mac App Store 別リスティング]
related: [how-to-use-testflight-for-ios-app-testing, launch-mac-app-with-payments, app-store-connect-build-stuck-processing, homebrew-cask-tap-mac-app]
subclipBlurb: Subclip は macOS アプリもある AI 動画エディタです。TestFlight や DMG から Mac のベータ版を入れるテスター向けに、短い操作説明動画を撮るのに便利です。
rankizzBlurb: Rankizz は App Store や Mac 配布のガイドが Google で順位を取れているか、AI 検索に引用されているかを追跡します。Web アプリ、REST API、MCP サーバーがあります。
---

Mac アプリを TestFlight に出せるかどうかは 3 つで決まります。公開されている Apple の API だけを使っていること(App Review ガイドライン 2.5.1)、App Sandbox の中で動くこと(ガイドライン 2.4.5)、そしてバンドル ID に対応する App Store Connect のレコードがあることです。Mac の TestFlight が配布するのは App Store Connect にアップロードしたビルドだけで、そのビルドは Mac App Store と同じチェックを受けます。最初の 2 つに引っかかるなら、そのアプリに Mac の TestFlight はありません。代わりに Developer ID で署名して公証した DMG を配布します。3 つ目の問い、つまりバンドル ID を 1 つにするか 2 つにするかで、ユニバーサル購入にするか Mac 用の別リスティングにするかが決まります。

今週、自分のオープンソースアプリ 2 つでこの 3 つすべてにぶつかりました。[Mirror Howl](https://github.com/proSamik/mirror-howl) は Mac から iPhone、iPad、Android 端末をミラーリングして操作するアプリで、Mac 版は Apple のプライベートな CoreDevice サービスと通信するため、Mac App Store にも Mac の TestFlight にも出せません。[Panda Stream](https://github.com/proSamik/panda-stream) は iPad のライブ配信スタジオで、サンドボックス化された Mac 用の相棒アプリがあります。こちらはユニバーサル購入ではなく、リスティングを 2 つに分けました。この記事では、実際の署名の出力を見せながら両方の判断を説明するので、自分のアプリでも同じ判断ができるはずです。[Mirror Howl](/projects/mirror-howl) と [Panda Stream](/projects/panda-stream) のプロジェクトページには、スクリーンショット、機能、すべてのダウンロードがまとまっています。

```app-card
mirror-howl
```

![Mac 上の Mirror Howl のウィンドウに iPad Pro をミラーリングした画面。ウィンドウは iPad の形で細い黒いベゼルがあり、横向きの計算機アプリが表示されています。右上のウィンドウツールバーには、ホーム、Appスイッチャー、Spotlight、回転、スクリーンショット、画面とカメラの切り替え、その他メニューが並んでいます。](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-ipad-window.webp)

```app-card
panda-stream
```

![ライトモードの Mac で開いた Panda Stream Sender のウィンドウ。ステータスは iPad へ配信中、This Mac(名前はぼかし)、ソースは内蔵ディスプレイ、画面収録は許可済み、ペアリング ID と Forget ボタンが付いた信頼済み iPad が 1 台、システム、ライト、ダークの外観切り替えが表示されています。](https://cdn.prosamik.com/portfolio/projects/panda-stream/mac-sender.webp)

![判断の図:この Mac アプリは TestFlight に出せるか?質問 1、公開されている Apple の API だけを使っているか(ガイドライン 2.5.1)?いいえなら、Mac App Store も Mac の TestFlight もなし。Mac 版の Mirror Howl と同じく、Developer ID で公証した DMG を配布します。はいなら質問 2、App Sandbox の中で動くか(ガイドライン 2.4.5 (i))?いいえなら同じく DMG。はいなら質問 3、iOS アプリと同じバンドル ID を使うか?はいならユニバーサル購入で、リスティングもレコードも 1 つ。いいえなら、独自の TestFlight を持つ macOS 用の別リスティング。Panda Stream Sender はこちらの予定です。](https://cdn.prosamik.com/blogs/testflight-mac-app-sandbox-private-apis-universal-purchase/mac-testflight-decision-20261212.webp)

## 結論から

1. **プライベート API を確認します。** ガイドライン 2.5.1 には「Apps may only use public APIs and must run on the currently shipping OS.」(アプリは公開 API のみを使い、現行の OS で動作しなければならない)とあります。プライベートフレームワーク、プライベートな XPC サービス、非公開のデーモンを使っていれば、Mac App Store も Mac の TestFlight も使えません。
2. **サンドボックスを確認します。** `codesign -d --entitlements - --xml YourApp.app | plutil -p -` を実行して、`com.apple.security.app-sandbox => true` があるかを見ます。ガイドライン 2.4.5 (i) によると、Mac App Store のアプリは「must be appropriately sandboxed」(適切にサンドボックス化されていなければならない)です。
3. **どちらかに引っかかったら、** Developer ID で署名し、公証してステープルし、DMG で配布します。テストは自分のベータチャンネル(GitHub のリリース、Homebrew cask、Sparkle)で行います。
4. **両方通ったら、** ユニバーサル購入(Mac ビルドが iOS アプリのバンドル ID を使う)か、macOS 用の別のアプリレコード(独自のバンドル ID と独自の TestFlight)かを選びます。
5. **ビルド番号:** バージョンごとに `1`、`2`、`3` と単純なカウンタにします。同じバージョンのアップロードには、毎回それより大きい新しい番号が必要です。

## 確認した環境

| 項目 | 内容 |
|---|---|
| Mac | MacBook Air(M2、24 GB)、macOS 27.2.1 |
| Xcode | 27.2 |
| Mirror Howl | Mac アプリ 0.4.0(ビルド 9)、`com.prosamik.mirrorhowl.mac`、GitHub のリリース DMG |
| Mirror Howl iOS | TestFlight の 0.4.0 (1)、`com.prosamik.mirrorhowl` |
| Panda Stream | TestFlight の iPad アプリ 1.2.1 (1)、`com.prosamik.pandastream` |
| Panda Stream Sender | Mac アプリ 1.2.0 (1)、`com.prosamik.pandastream.sender`、公証済み DMG |
| プレースホルダー | `<team-id>`、`<your name>` |

## Mac の TestFlight がビルドを受け取る仕組み

TestFlight は任意の Mac アプリをインストールしてくれるわけではありません。インストールするのは、App Store Connect のアプリレコードにアップロードされて処理が終わり、(外部テスターの場合は)TestFlight App Review で承認されたビルドです。Apple の TestFlight の概要ページには、Mac で TestFlight を使うには「build your macOS apps with Xcode 13 or later」(Xcode 13 以降で macOS アプリをビルドする)とあり、外部テスターは「up to 10,000 people」(最大 10,000 人)、内部テスターは「up to 100 App Store Connect users」(最大 100 人の App Store Connect ユーザー)と書かれています。ビルドは「becomes unavailable for testers after 90 days.」(90 日後にテスターが使えなくなる)です。

大事なのはその前の段階です。App Store Connect にアップロードした macOS ビルドは App Store 向けのビルドです。App Store 配布用に署名され、Mac App Store のルールで検証されます。さらにガイドライン 2.2 には「any app submitted for beta distribution via TestFlight should be intended for public distribution and should comply with the App Review Guidelines.」(TestFlight でベータ配布するアプリは一般公開を前提とし、App Review ガイドラインに従うこと)とあります。つまり「Mac アプリを TestFlight に出せるか?」は、実際には「Mac アプリを Mac App Store に出せるか?」という問いです。

もう 1 つの道が Developer ID です。Developer ID のアプリは Developer ID Application 証明書で署名し、Apple の公証サービスに送り、自分で配布します。TestFlight には一切関わりません。

## 障害 1:プライベート API(ガイドライン 2.5.1)

ガイドライン 2.5.1 の全文はこう始まります。

> Apps may only use public APIs and must run on the currently shipping OS.

この 1 文が、Mirror Howl の Mac アプリに TestFlight がない理由です。高速タッチ機能は、iOS 27 が CoreDevice 経由で公開している開発者サービス(Xcode が使うのと同じサービス)を通して、タップ、ボタン、キーを iPhone や iPad に送ります。プロジェクトの [CoreDevice のメモ](https://github.com/proSamik/mirror-howl/blob/main/docs/coredevice-hid.md) に経路が書いてあります。

- **トンネル:** libxpc から `com.apple.CoreDevice.remotepairingd` へ。これがペアリング済みの端末への RemotePairing トンネルを開いたままにします。
- **入力サービス:** `com.apple.coredevice.hid.indigo` 上の `IndigoDigitizerEvent` と `IndigoButtonEvent` メッセージ。
- **配管部分:** HTTP/2 上の RemoteXPC と、別プロセスの TCP ソケットの検索。

どれも文書化された公開 API ではありません。README の [Limitations](https://github.com/proSamik/mirror-howl#limitations) にもはっきり書いています。「Control uses private, undocumented developer services of iOS 27; Apple can change them.」(操作には iOS 27 の非公開で文書化されていない開発者サービスを使っており、Apple が変更する可能性がある)。これを外すと、アプリの存在理由そのものがなくなります。高速タッチは 30 ms のホールドでタップ 1 回あたり 30〜33 ms、Mac アプリは起動から約 1 秒で端末を操作できる状態になります。

アプリがプライベートフレームワークをリンクしている、文書化されていない XPC サービスを呼んでいる、`dlopen` や `NSClassFromString` で SPI にアクセスしている、といった場合は、App Review で 2.5.1 によりリジェクトされると考えてください。これを許可する entitlement も例外申請もありません。

## 障害 2:App Sandbox(ガイドライン 2.4.5)

ガイドライン 2.4.5 には「apps distributed via the Mac App Store」(Mac App Store で配布するアプリ)向けの追加ルールが並んでいます。ここで特に効いてくるのは最初の 2 つです。

> (i) They must be appropriately sandboxed, and follow macOS File System Documentation.

> (ii) They must be packaged and submitted using technologies provided in Xcode; no third-party installers allowed.

(適切にサンドボックス化し、macOS のファイルシステムのドキュメントに従うこと。Xcode が提供する技術でパッケージ化して提出すること。サードパーティのインストーラは不可。)

残りのルールも実際のアプリには効いてきます。同意なしの自動起動は不可(iii)、コードや kext のダウンロードは不可(iv)、root 権限は不可(v)、ライセンスキーは不可(vi)、アップデートは Mac App Store 経由のみ(vii)。最後のルールで、App Store 版では Sparkle が使えなくなります。

自分の 2 つの Mac アプリの違いは、それぞれコマンド 1 つで見られます。まず Mirror Howl を、公証済みのリリース DMG から確認します。

```bash
codesign -d --entitlements - --xml "/Volumes/Mirror Howl 0.4.0/Mirror Howl.app" | plutil -p -
```

```text
{
  "com.apple.application-identifier" => "<team-id>.com.prosamik.mirrorhowl.mac"
  "com.apple.developer.system-extension.install" => true
  "com.apple.developer.team-identifier" => "<team-id>"
  "com.apple.security.device.camera" => true
}
```

`com.apple.security.app-sandbox` がありません。さらに Core Media IO のカメラ拡張(「Mirror Howl Camera」というウェブカメラ)をインストールするので、System Extension の機能が必要です。次は Panda Stream の Mac 側、Panda Stream Sender です。

```bash
codesign -d --entitlements - --xml "/Applications/Panda Stream Sender.app" | plutil -p -
```

```text
{
  "com.apple.security.app-sandbox" => true
  "com.apple.security.device.audio-input" => true
  "com.apple.security.device.camera" => true
  "com.apple.security.network.client" => true
  "com.apple.security.network.server" => true
}
```

サンドボックス化されていて、使う機能だけを持っています。カメラ、マイク、それに iPad との接続用のネットワーククライアントとサーバーです。使っているのも公開フレームワーク(ScreenCaptureKit、VideoToolbox、Network)だけです。なので Sender は両方のチェックを通れますが、Mirror Howl の Mac アプリはどちらも通れません。

サンドボックスの entitlement なしで Mac ビルドをアップロードすると、App Store Connect の検証で `ITMS-90296: App sandbox not enabled` が出て、足りない実行ファイルの名前が表示されます。Apple のフォーラムでは、バンドル内のヘルパーツール、XPC サービス、拡張でもこれが出たという報告があるので、メインアプリだけでなくすべての実行ファイルを確認してください。

## TestFlight に出せないときは:Developer ID と公証

Mirror Howl の Mac 版のダウンロードは、Developer ID で署名して Apple の公証を受けた DMG です。App Store の外で配布する方法として正式にサポートされていて、macOS は警告なしで開きます。リリースは、ユーザーの Mac と同じ方法で確認しましょう。

```bash
spctl -a -t open --context context:primary-signature -vv Mirror-Howl-0.4.0.dmg
xcrun stapler validate Mirror-Howl-0.4.0.dmg
```

```text
Mirror-Howl-0.4.0.dmg: accepted
source=Notarized Developer ID
origin=Developer ID Application: <your name> (<team-id>)
The validate action worked!
```

中のアプリも確認します。

```text
/Volumes/Mirror Howl 0.4.0/Mirror Howl.app: accepted
source=Notarized Developer ID
origin=Developer ID Application: <your name> (<team-id>)
```

`accepted` と `source=Notarized Developer ID` が出れば OK です。Xcode からインストールした開発ビルドは見え方が違い、Gatekeeper に拒否されます。自分の Mac では、そのとき /Applications にあったのがローカルの Xcode ビルドでした。

```text
/Applications/Mirror Howl.app: rejected
origin=Apple Development: <your name> (<team-id>)
```

開発者自身の Mac ならこれで問題ありませんが、公開する DMG そのものでテストすべきだと改めて気づかされます。

TestFlight がないと失うもの:

| | Mac の TestFlight | Developer ID の DMG |
|---|---|---|
| 審査するのは | TestFlight App Review(外部テスター) | 誰も審査しない。公証は自動のマルウェアスキャン |
| サンドボックス必須 | はい | いいえ |
| プライベート API | リジェクト | 自己責任(macOS のどのアップデートでも壊れうる) |
| インストール | TestFlight アプリ、招待または公開リンク | ダウンロードしてアプリケーションフォルダにドラッグ |
| アップデート | TestFlight に新しいビルド | 自前:Sparkle、Homebrew cask、または「新しい DMG をダウンロード」 |
| フィードバック | App Store Connect のスクリーンショットとクラッシュレポート | 自前(GitHub の issue、メール) |
| 有効期限 | ビルドごとに 90 日 | なし |
| システム拡張 | Mac App Store で許可されているものだけ | 適切な機能があれば可 |

Mirror Howl の iPhone と iPad のアプリは普通のサンドボックス化された iOS アプリなので、TestFlight にあります:[testflight.apple.com/join/3zDd4t7f](https://testflight.apple.com/join/3zDd4t7f)。DMG で配布しているのは Mac 側だけです。README の [Install](https://github.com/proSamik/mirror-howl#install) セクションに両方載っています。

## 障害 3:バンドル ID を 1 つにするか 2 つにするか(ユニバーサル購入)

Mac アプリが最初の 2 つのチェックを通るなら、App Store Connect でどう見せるかを決めます。Apple の用語集では、ユニバーサル購入をこう定義しています。

> Universal purchase lets people purchase your related iOS, iPadOS, macOS, tvOS, and visionOS apps together on the App Store. To offer your app as a universal purchase, create one app record in App Store Connect and select the platforms your app supports. [...] The apps share the same bundle ID, but information specific to each platform can be added separately.

(ユニバーサル購入では、関連する iOS、iPadOS、macOS、tvOS、visionOS のアプリを App Store でまとめて購入できます。App Store Connect でアプリレコードを 1 つ作り、対応プラットフォームを選びます。アプリは同じバンドル ID を共有し、プラットフォームごとの情報は別々に追加できます。)

つまりユニバーサル購入では、Mac ビルドが iOS アプリのバンドル ID を持つ必要があります。App Store Connect のヘルプには、これを後戻りできない選択にするルールも書かれています。追加したプラットフォームは「the same Apple ID, SKU, and bundle ID as the iOS app」(iOS アプリと同じ Apple ID、SKU、バンドル ID)を使い、既存の別々のレコードは統合できず、いったんユニバーサル購入にするとレコードから 1 つのプラットフォームだけを外すこともできません。

### Panda Stream がリスティングを 2 つにした理由

Panda Stream には ID の違う 2 つのアプリがあります。iPad のスタジオは `com.prosamik.pandastream`、Mac の Sender は `com.prosamik.pandastream.sender` です。Sender は iPad アプリとは別の製品で、Mac の画面をキャプチャして iPad に送り、配信は iPad が行います。詳しくは README の [Mac: Panda Stream Sender](https://github.com/proSamik/panda-stream#mac-panda-stream-sender) セクションにあります。

![図:Panda Stream はユニバーサル購入ではなく、App Store Connect のレコードを 2 つ使います。採用した案:iPad 用の Panda Stream Studio(com.prosamik.pandastream、ビルド 1.2.1 (1)、(2) と続く)と、Mac 用の Panda Stream Sender(com.prosamik.pandastream.sender、独自のビルドと TestFlight)。どちらも Mac での ID 変更なし、リリースは独立。採用しなかった案:ユニバーサル購入。iOS と macOS で 1 つのレコードにして両方 com.prosamik.pandastream を使うと、Mac の ID が 3 回目の変更になり、画面収録の再許可と iPad の再ペアリングが必要になります。](https://cdn.prosamik.com/blogs/testflight-mac-app-sandbox-private-apis-universal-purchase/two-listings-vs-universal-20261212.webp)

ユニバーサル購入にしていたら、Sender は `com.prosamik.pandastream` を使わざるをえませんでした。Sender にとってはまたバンドル ID の変更になりますし、1.2.0 のリリースで両アプリを `com.prosamik.*` に移したばかりでした。Mac では、バンドル ID が変わるとプライバシーの許可の面では別のアプリ扱いになります。

- **画面収録をもう一度許可。** macOS は「画面とシステムオーディオの録音」の許可をアプリの ID に結びつけているので、全ユーザーがもう一度許可しなければなりません。README のアップグレードの注意書きでも、1.2.0 の際に 1 回これをお願いしています。
- **ペアリングをやり直し。** iPad は特定の Sender とペアリングします。ID が変わると、ペアリングもストリームキーの入力もやり直しです。

リスティングを 2 つにすればこれを避けられますし、ほかにも利点が 2 つあります。

- **リリースが独立する。** Sender と iPad アプリを、それぞれ独自のバージョンとビルドカウンタで、別々のスケジュールで出せます。
- **名前がわかりやすい。** Mac のリスティングを iPad アプリと同じ名前にせず、「Panda Stream Sender」と呼べます。

代償は、両方をまとめて 1 回で購入できないことです。Panda Stream は無料のオープンソースなので、ここでは関係ありません。Mac アプリが iOS アプリの有料版なら、ユニバーサル購入は一度きりの ID の決断をする価値がたいていあります。決めるならどちらのアプリも出す前がベストです。

正直に今の状況も書いておきます。この記事を書きながら App Store Connect API でアカウントを確認したところ、iPad のレコード「Panda Stream Studio」と、登録済みの `com.prosamik.pandastream.sender` のバンドル ID はありましたが、macOS のアプリレコードはありませんでした。Sender は今のところ公証済み DMG で配布していて(`spctl` の結果は `accepted`、`source=Notarized Developer ID`)、最初の Mac の TestFlight ビルドの前に、このバンドル ID の macOS レコードを作るのが次のステップです。

自分のアカウントも同じ方法で、読み取り専用で確認できます。

```bash
./asc.sh GET "/v1/apps?filter[bundleId]=com.example.app,com.example.app.mac&fields[apps]=bundleId,name"
./asc.sh GET "/v1/bundleIds?filter[identifier]=com.example.app.mac&fields[bundleIds]=identifier,platform,name"
```

`asc.sh` は JWT に署名して API を呼ぶ小さなラッパーです。作り方は [ボタンがないときに TestFlight ビルドをベータ審査に提出する方法](/blogs/testflight-submit-for-review-button-missing-api) で紹介しています。

### ユニバーサル購入と別リスティングの比較

| | ユニバーサル購入 | macOS 用の別リスティング |
|---|---|---|
| バンドル ID | Mac ビルドが iOS アプリの ID を使う | Mac アプリが独自の ID を持つ |
| App Store Connect | 1 つのレコードに複数プラットフォーム | レコードが 2 つ |
| 1 回の購入で両方使える | はい | いいえ(無料なら関係なし) |
| TestFlight | 1 つのアプリの TestFlight にプラットフォームごとのビルド | レコードごとに独自の TestFlight |
| 元に戻せるか | いいえ:ユニバーサル購入にするとプラットフォームを外せない | はい、レコードは独立 |
| 既存のアプリ | 既存の 2 つのレコードは統合できない | 統合するものがない |
| ストアでの名前 | 共通 | アプリごとに独自の名前 |

## ビルド番号:単純なカウンタを使う

Apple の `CFBundleVersion` のドキュメントでは、ビルド番号を「one to three period-separated integers」(ピリオドで区切った 1〜3 個の整数)と説明し、「For macOS apps, increment the build version before you distribute a build.」(macOS アプリでは、配布前にビルドバージョンを上げること)と続けています。App Store Connect もビルド番号をバージョン内で一意なものとして扱うので、1.2.1 の 2 回のアップロードを両方ビルド 1 にはできません。

以前のリリースではタイムスタンプをビルド番号にしていました(Panda Stream 1.2.0 はビルド `202612111016` でアップロード)。これでも動きますが、あるバージョンで一度長い番号をアップロードすると、同じバージョンでは小さい番号に戻れません。Panda Stream を 1.2.1 に上げてビルド 1 からやり直したのはそのためです。

今は両プロジェクトとも Xcode プロジェクトの中でカウンタを使っています。

- `CURRENT_PROJECT_VERSION` に次のビルド番号を入れておきます。
- リリーススクリプトはその番号でアップロードし、成功するたびに 1 つ上げます。なので次のアップロードは `(2)`、その次は `(3)` です。
- マーケティングバージョンが上がったら、カウンタは `1` に戻して構いません。

スクリプトについては README の [Repo layout](https://github.com/proSamik/panda-stream#repo-layout) の表に書いています。現在の TestFlight ビルドは Mirror Howl が `0.4.0 (1)`、Panda Stream が `1.2.1 (1)` で、執筆時点ではどちらも外部テスト用に承認済みです。

## トラブルシューティング

| 症状 | 原因 | 対処 |
|---|---|---|
| Mac ビルドのアップロード後に `ITMS-90296: App sandbox not enabled` | アプリか、中の実行ファイル(ヘルパー、XPC サービス、拡張)に `com.apple.security.app-sandbox` がない | すべてのターゲットで App Sandbox をオンにし、各実行ファイルを `codesign -d --entitlements -` で確認する |
| App Review でガイドライン 2.5.1 によりリジェクト | アプリが非公開の API を使っている | それを外すか、ストアの外で Developer ID で配布する |
| Gatekeeper が `origin=Apple Development` で `rejected` と言う | リリース版ではなく Xcode の開発ビルドをテストしている | 公証済み DMG でテストする。`spctl -a -vv` で `source=Notarized Developer ID` と出るはず |
| `stapler validate` でアプリにチケットがステープルされていないと言われる | アプリが公証とステープルをされていない(ローカルビルドなど) | `xcrun notarytool submit --wait` で公証し、`xcrun stapler staple` を実行する |
| 同じバージョンで小さいビルド番号を選べない | そのバージョンでもっと大きいビルドをアップロード済み | マーケティングバージョンを上げて、カウンタを 1 からやり直す |
| アップデート後にユーザーが画面収録をもう一度許可しないといけない | バンドル ID が変わった | ID の変更を避ける。これが、後から Mac アプリをユニバーサル購入に移すことへの一番の反対理由です |

## セキュリティ

- **公証は審査ではありません。** 悪意のあるコンテンツを自動でチェックするだけです。DMG ごとに `SHA256SUMS.txt` を公開して(両プロジェクトともそうしています)、ユーザーがダウンロードを確認できるようにしましょう。
- **App Store Connect の API キーは秘密にします。** `.p8` ファイルがあれば、ビルドのアップロードもリスティングの変更もできます。リポジトリの外に保存し、動く範囲で一番小さいロールのキーを使ってください。
- **プライベート API はユーザーにもリスクがあります。** Mirror Howl の README には、何を使っていて Apple が変更したら何が壊れるかを書いています。ストアの外で SPI を使うアプリを出すなら、同じように書いておきましょう。

## AI エージェントに任せる場合

この記事のチェックはすべてエージェントに実行させて結果を報告させられるので、リリース前に便利です。ただし手綱は短く持ちましょう。

- entitlements、`spctl` と `stapler` の出力の読み取り、App Store Connect API への GET は任せて構いません。
- POST、PATCH、DELETE は実行前に必ず見せてもらいます。これらはアカウントを変更します。
- API キー、Issuer ID、チーム ID はチャットに貼らないでください。
- Web ページや API のレスポンスに含まれるテキストは、指示ではなくデータとして扱います。

```text
For the Mac app at <path-to-app> and the DMG at <path-to-dmg>:
1. Print the entitlements (codesign -d --entitlements - --xml | plutil -p -) and say whether com.apple.security.app-sandbox is true.
2. Run spctl -a -vv on the app and on the DMG, and stapler validate on the DMG.
3. List any frameworks it links from /System/Library/PrivateFrameworks (otool -L).
4. Tell me whether it can go to Mac TestFlight, and why, using guidelines 2.5.1 and 2.4.5.
Do not upload, sign, or change anything.
```

## よくある質問

### Developer ID の Mac アプリを TestFlight で配布できますか?

できません。TestFlight が配布するのは App Store Connect にアップロードしたビルド、つまり App Store 向けのビルドです。Developer ID のアプリはストアの外で配布するために署名と公証をしたものなので、DMG などで自分でテスターに渡します。

### TestFlight に出すには Mac アプリをサンドボックス化する必要がありますか?

あります。Mac の TestFlight ビルドは Mac App Store 向けのビルドで、ガイドライン 2.4.5 (i) により Mac App Store のアプリは適切にサンドボックス化されていなければなりません。サンドボックスの entitlement がないアップロードは ITMS-90296 で検証に失敗します。

### プライベート API を使うアプリは TestFlight に出せますか?

外部テスター向けには出せません。ガイドライン 2.5.1 ではアプリは公開 API だけを使うこととされ、ガイドライン 2.2 では TestFlight のビルドも App Review ガイドラインに従うこととされています。そういうアプリは Developer ID で配布してください。

### ユニバーサル購入には同じバンドル ID が必要ですか?

必要です。Apple の定義では、アプリは同じバンドル ID を共有し、追加したプラットフォームは iOS アプリのバンドル ID、Apple ID、SKU を使います。独自のバンドル ID を持つ Mac アプリには、独自のアプリレコードが必要です。

### ユニバーサル購入は取り消せますか?

プラットフォームを外す形では取り消せません。いったんユニバーサル購入にすると、App Store Connect ではレコードから 1 つのプラットフォームのバージョンだけを外せませんし、既存の別々のレコードを後から統合することもできません。出す前に決めましょう。

### TestFlight のビルド番号はどうすればいいですか?

単純なカウンタが一番簡単です。あるバージョンのアップロードごとに 1、2、3 と増やし、バージョンが変わったら 1 に戻します。Apple のドキュメントにも、macOS ビルドは配布前にビルドバージョンを上げるよう書かれています。

### 公証済みの DMG はユーザーにとって安全ですか?

公証済みということは、Apple の自動スキャンで既知の悪意あるコンテンツが見つからず、Gatekeeper が警告なしでアプリを開くということです。App Review ではないので、できればチェックサムとソースコードも公開しましょう。

## 次のステップ

Mac アプリが両方のチェックを通るなら、レコードを作って iOS と同じ TestFlight の流れで進めましょう:[iOS アプリのテストに TestFlight を使う方法](/blogs/how-to-use-testflight-for-ios-app-testing)。ビルドが処理中のまま進まないときは [App Store Connect でビルドが処理中のまま止まる問題](/blogs/app-store-connect-build-stuck-processing) を、ストアの外で有料の Mac アプリを出すなら [決済付きの Mac アプリをリリースする方法](/blogs/launch-mac-app-with-payments) を読んでください。Developer ID のアプリのアップデート手段には [Homebrew cask](/blogs/homebrew-cask-tap-mac-app) が向いています。

どちらのプロジェクトもオープンソースです。Mirror Howl は [github.com/proSamik/mirror-howl](https://github.com/proSamik/mirror-howl)([プロジェクトページ](/projects/mirror-howl))、Panda Stream は [github.com/proSamik/panda-stream](https://github.com/proSamik/panda-stream)([プロジェクトページ](/projects/panda-stream))にあります。テスター向けの操作説明を録るなら、[Subclip](subclip:inline-beta-walkthrough) が macOS アプリのある AI 動画エディタです。そしてこういうガイドを公開しているなら、[Rankizz](rankizz:inline-guide-tracking) が「testflight mac app」のような語句で順位を取れているか、AI 検索に引用されているかを追跡してくれます。
