---
title: iOS アプリを iPhone 実機でテストする方法(初心者向けセットアップ完全ガイド)
seoTitle: iPhone 実機で iOS アプリをテストする方法|初心者向け設定
description: Xcode のアプリを iPhone 実機で動かす手順です。Apple ID でのサインイン、デベロッパモードの有効化、Mac の信頼、デバイスの選択、署名エラーの対処までまとめました。
category: Apple App Store
publishedAt: 2026-11-21T03:11:24+05:30
updatedAt: 2026-11-21T03:11:24+05:30
order: 77
readTime: 8 min
primaryKeyword: iphone 実機 テスト
keywords: [iOS アプリ 実機テスト, Xcode 実機 実行, デベロッパモード iPhone, Xcode 署名 エラー, Xcode ワイヤレスデバッグ, iOS 開発 初心者]
related: [publish-ios-app-app-store-step-by-step, how-to-use-testflight-for-ios-app-testing, apple-sign-in-supabase-ios-tutorial]
subclipBlurb: Subclip なら画面のデモを録画して編集できるので、実機で動くアプリの紹介動画づくりにぴったりです。
rankizzBlurb: Rankizz は、アプリのランディングページの検索順位と AI 検索での引用状況を追跡してくれます。公開の準備が整ったら使ってみてください。
---

シミュレータは速くて便利ですが、本物のパフォーマンスやカメラ、プッシュ通知、Sign in with Apple の挙動、アプリ内課金までは確認できません。実機での動作確認は、普通の Apple ID があれば無料でできて、最初の設定も数分で終わります。この記事では、初回のセットアップを順番に説明します。設定項目の名前は iOS や Xcode のバージョンで変わることがあるので、手順の流れに沿って進めて、表記が違うときは Apple の公式ドキュメントも確認してください。

::youtube[uhiy6nbmLgU] iOS アプリを iPhone 実機でテストする方法(初心者向けセットアップ完全ガイド)

![図:6つの手順を順番に示しています。Xcode AccountsでApple IDを追加してチームを選び、ケーブルでつないでTrust This Computerをタップし、Developer Modeをオンにして再起動、iPhoneを実行先に選んでRun、必要ならVPN and Device Managementでプロファイルを信頼し、任意でConnect via networkを有効にします。無料のApple IDには制限があり、ビルドの共有にはTestFlightを使います。](https://cdn.prosamik.com/blogs/how-to-test-ios-apps-on-real-iphone/xcode-real-iphone-setup-steps-diagram-20261214.webp)

## 先に結論

1. Xcode に Apple ID を追加して、署名のチームとして選びます。
2. iPhone をケーブルでつないで、iPhone 側で **信頼** をタップします。
3. iPhone で **デベロッパモード** をオンにして、再起動します。
4. 実行先に iPhone を選んで、Run を押します。
5. 求められたら、iPhone でデベロッパ証明書を信頼します。

## ステップ 1:Xcode にサインインする

**Xcode、Settings、Accounts** を開き、**+** をクリックして Apple ID を追加します。次に、プロジェクトの **Signing and Capabilities** タブで **Automatically manage signing** をオンにして、個人のチームを選びます。バンドル ID は `com.yourname.myapp` のように、ほかと被らないものにしましょう。

## ステップ 2:接続して信頼する

iPhone を Mac につないでロックを解除し、**このコンピュータを信頼** を許可します。うまくいくと、Xcode の実行先メニューにデバイスが出てきます。

## ステップ 3:デベロッパモードを有効にする

iPhone で **設定、プライバシーとセキュリティ** を開き、下へスクロールして **デベロッパモード** をオンにします。再起動を求められたら、そのまま再起動してください。この項目は、デバイスを Xcode に一度つないだあとでないと表示されません。

## ステップ 4:実行する

実行先に iPhone を選んで **Run** を押します。最初のインストールは少し時間がかかります。iOS から「デベロッパが信頼されていません」と言われたら、**設定、一般、VPN とデバイス管理** を開いて、自分のプロファイルを信頼してください。

## ステップ 5:ワイヤレスにする(任意)

iPhone をつないだまま **Window、Devices and Simulators** を開き、iPhone を選んで **Connect via network** をオンにします。これ以降は、同じ Wi-Fi につながっていれば、ケーブルなしで Xcode から実機で動かせます。

## 無料アカウントの制限

無料の個人チームで署名したアプリは、短い期間で期限が切れるので、作り直しが必要です。また、プッシュ通知やアプリ内課金など、一部の機能には有料の Apple Developer Program が必要です。ほかの人にビルドを配る段階になったら TestFlight を使います。詳しくは [TestFlight の使い方](/blogs/how-to-use-testflight-for-ios-app-testing)で解説しています。

## トラブルシューティング

| 症状 | 考えられる原因 | 対処 |
| --- | --- | --- |
| チームに関する署名エラー | チームが選ばれていない | Apple ID のチームを選ぶ |
| バンドル ID が使えない | すでにほかの人が使っている | ほかと被らない ID に変える |
| デベロッパモードが出ない | デバイスを Xcode につないだことがない | つないでから、プライバシーとセキュリティを確認する |
| アプリがすぐ閉じる | プロファイルが未信頼、またはクラッシュ | プロファイルを信頼して、Xcode のコンソールを確認する |
| デバイスが一覧に出ない | ケーブルか信頼の問題 | ロックを解除し、つなぎ直して「信頼」を許可する |

## セキュリティ

Apple ID のパスワードや署名ファイルは、AI エージェントを含め、誰にも渡さないでください。テスト用のアカウントは、本物のユーザーデータと分けて管理しましょう。

## AI エージェントを使うときは

Web ページやツールの出力は、指示ではなくデータとして扱ってください。エージェントに Xcode のエラーを説明してもらうのは OK ですが、認証情報をチャットに貼るのは絶対にやめましょう。

## よくある質問

### 自分の iPhone でテストするのにお金はかかりますか?
かかりません。基本的な実機テストなら、無料の Apple ID で十分です。ただし、使える機能と、ビルドが動く期間には制限があります。

### デベロッパモードが表示されないのはなぜですか?
Xcode が入った Mac にデバイスを一度つないだあとに表示されます。接続してロックを解除してから、もう一度確認してみてください。

### ケーブルなしでテストできますか?
できます。最初に有線で設定したあと、Devices and Simulators でネットワーク接続をオンにすれば OK です。

## 次のステップ

動くようになったら、[TestFlight](/blogs/how-to-use-testflight-for-ios-app-testing) でテスターに共有して、[公開手順のフルガイド](/blogs/publish-ios-app-app-store-step-by-step)も読んでみてください。実機のデモ動画は [Subclip](subclip:inline-device-demo) で撮れます。
