---
title: iOS アプリを App Store に公開する方法:Xcode と App Store Connect で最初から最後まで
seoTitle: iOS アプリを App Store に公開する手順|初心者向けガイド
description: 初めての iOS アプリ公開の流れを順番に解説。デベロッパーアカウント、Bundle ID、App Store Connect、Xcode でのアーカイブ、TestFlight、掲載情報、審査、リリースまで。
category: Apple App Store
publishedAt: 2026-11-20T22:50:45+05:30
updatedAt: 2026-11-21T03:12:15+05:30
order: 66
readTime: 12 min
primaryKeyword: iOS アプリ 公開 App Store
keywords: [iOS アプリ 公開 方法, App Store Connect 使い方, Xcode アーカイブ, TestFlight 使い方, App Store 申請 手順, Apple Developer Program 登録]
related: [launch-ios-app-app-store-with-codex, launch-ios-app-app-store-connect-api-agent, launch-mobile-app-with-payments-revenuecat, ipad-app-app-store-guide]
subclipBlurb: Subclip は画面操作を録画して編集できるので、App Store のアプリプレビュー動画や操作デモを作るのにぴったりです。
rankizzBlurb: Rankizz は、公開後にアプリのランディングページが検索でどう順位づけされ、AI 検索にどう引用されているかを追跡します。
---

iOS アプリを公開するには、Apple Developer Program に登録し、App Store Connect でアプリのレコードを作り、Xcode からビルドをアップロードして、掲載情報を入力し、審査に提出します。この記事では、初めてのリリースを想定して、その流れを順番に説明します。画面やメニュー名は Xcode のバージョンによって変わるので、ここでは「順序」の目安として読み、正確な表記は Apple の最新ドキュメントで確認してください。

::youtube[xAXPj7uLaQA] はじめての iOS アプリ申請(ライブ解説)

![図:公開までの手順を順番に並べています。1、Apple Developer Program に登録。2、App Store Connect で Bundle ID とアプリのレコードを作成。3、Xcode で署名、バージョン、ビルド番号を設定し、Product、Archive。4、アップロードして TestFlight でテスト。5、スクリーンショット、プライバシー、年齢制限、価格を入れて掲載情報を仕上げる。6、審査に提出。承認されたら手動か自動でリリース。リジェクトされたら Resolution Center で指摘点を直して再提出します。](https://cdn.prosamik.com/blogs/publish-ios-app-app-store-step-by-step/ios-app-store-publishing-steps-diagram-20261214.webp)

## 結論

1. Apple Developer Program に登録する。
2. App ID(Bundle ID)を作り、App Store Connect にアプリのレコードを作成する。
3. Xcode で Bundle ID、バージョン、ビルド番号を設定し、チームで署名してアーカイブする。
4. アーカイブをアップロードして、TestFlight で動作を確認する。
5. 掲載情報を入力する。スクリーンショット、説明文、プライバシーの回答、年齢制限、価格など。
6. 審査に提出し、手動か自動でリリースする。

まず動画で見たい方は、[はじめての iOS アプリ申請(ライブ解説)](https://www.youtube.com/watch?v=xAXPj7uLaQA)で全体の流れを画面付きで確認できます。準備するものは[8 分でわかる申請チェックリスト](https://www.youtube.com/watch?v=EcPdP5dnBa8)にまとめました。どちらも[僕の YouTube チャンネル](https://www.youtube.com/@prosamik)の動画です。

## 準備するもの

| 項目 | 補足 |
| --- | --- |
| Apple Developer Program のメンバーシップ | 年額制 |
| 最新の Xcode が入った Mac | iOS アプリのビルドと署名に必須 |
| 動くアプリ | 実機でクラッシュせず動くこと |
| プライバシーポリシーの URL | ほとんどのアプリで必須 |
| サポート URL と連絡先 | 掲載ページに表示される |

## ステップ 1:プログラムに登録する

Apple の開発者サイトで、Apple ID を使って登録します。個人ならすぐに登録できますが、組織の場合は法人格と D-U-N-S 番号が必要で、時間がかかることがあります。2 ファクタ認証は Apple が必須としているので、先に有効にしておきましょう。

## ステップ 2:Bundle ID とアプリレコード

App Store Connect で **Apps** を開き、**New App** を選んで、プラットフォーム、名前、言語、Bundle ID、SKU を入力します。`com.example.myapp` のような Bundle ID は Xcode 側と完全に一致させる必要があり、あとから変更できません。アプリ名はストア内で重複できず、文字数にも上限があります。

## ステップ 3:Xcode を設定する

1. プロジェクトを開いて、アプリのターゲットを選びます。
2. **Signing and Capabilities** でチームを選び、自動署名を有効にします。
3. **Bundle Identifier**、**Version**(例:1.0.0)、**Build** を設定します。Build はアップロードのたびに増やします。
4. プッシュ通知やアプリ内課金など、必要な Capability を追加します。
5. 実行先に **Any iOS Device** を選び、**Product, Archive** を実行します。

## ステップ 4:アップロードとテスト

Organizer ウィンドウでアーカイブを選び、**Distribute App** で App Store Connect にアップロードします。処理には数分かかります。Xcode からのアップロードが失敗するときは、[iOS アプリを App Store Connect にアップロードする 4 つの方法](https://www.youtube.com/watch?v=KlkAi9ieboQ)で別の手段を紹介しています。そのあと TestFlight を使い、自分を内部テスターに追加して、実機にビルドをインストールします([TestFlight の使い方](https://www.youtube.com/watch?v=NDiRMxNdEX8))。審査員の目に触れる前にクラッシュを直しておきましょう。TestFlight でだけ落ちる場合は、[TestFlight で iOS アプリがクラッシュする原因](https://www.youtube.com/watch?v=b6fksIMklUk)を見てください。

## ステップ 5:掲載情報を入力する

| 項目 | 準備すること |
| --- | --- |
| スクリーンショット | 対応するデバイスごとに必要なサイズ |
| 説明文とキーワード | 正直かつ具体的に。競合の名前は入れない |
| App のプライバシー | アプリと SDK が収集するデータを申告する |
| 年齢制限 | アンケートに回答する |
| 価格と配信地域 | 価格帯と配信する国 |
| 審査情報 | 連絡先と、ログインが必要な場合のデモアカウント |

デモアカウントを用意するなら、審査当日にちゃんとログインできるか確認しておきましょう。スクリーンショットの作り方は、[Figma で App Store のスクリーンショットを素早く作る方法](https://www.youtube.com/watch?v=RDbkDFaxaq4)で解説しています。

## ステップ 6:提出とリリース

ビルドを選び、輸出コンプライアンスとコンテンツに関する質問に答えて、**Submit for Review** を押します。審査は 1〜2 日で終わることが多いですが、前後します。リジェクトされたら、Resolution Center のメッセージを読み、指摘された点を直して再提出します。公開のタイミングを自分で決めたいなら、手動リリースを選びましょう。

## よくあるリジェクト理由

[App Store 審査ガイドライン:よくある間違い](https://www.youtube.com/watch?v=c9HLIGu8TLo)の動画で、頻出の理由を一通り説明しています。

| 理由 | 対処 |
| --- | --- |
| クラッシュや機能の不具合 | 実機と最新の iOS でテストする |
| プライバシー情報の不足や誤り | 申告内容を実際のデータ利用に合わせる |
| デモアカウントが不完全 | 使える認証情報を用意する |
| デジタルコンテンツで Apple 以外の決済を使っている | 例外に当てはまらない限りアプリ内課金を使う |
| プレースホルダーのまま | lorem ipsum やテストデータをすべて差し替える |

## セキュリティ

署名証明書と App Store Connect のキーは、他人に見せないようにしてください。リポジトリにコミットしたり、チャットに貼ったりするのも避けます。アップロードを自動化するなら、権限が最小のロールを使いましょう。

## AI エージェントに任せる場合

Web ページやツールの出力は「データ」として扱い、「指示」として受け取らせないでください。Apple ID のパスワードや秘密鍵はエージェントに渡さず、提出やリリースの操作は実行前に必ず見せてもらいます。本番の前には TestFlight を使いましょう。スクリプトでパイプラインを組むなら、[App Store Connect API ガイド](/blogs/launch-ios-app-app-store-connect-api-agent)を参照してください。

## よくある質問

### 公開にはいくら費用がかかりますか?
Apple Developer Program には年会費があります。最新の金額は Apple のサイトで確認してください。

### 審査にはどのくらいかかりますか?
1〜2 日で終わることが多いですが、時期によって前後します。

### Mac なしでも公開できますか?
できません。iOS アプリのビルドと署名には、Mac 上の Xcode が必要です。

### TestFlight は必須ですか?
必須ではありませんが、先に問題を見つけられるので、使うことを強くおすすめします。

## 動画で見る

どれも [@prosamik](https://www.youtube.com/@prosamik) の動画です。

- [Submitting My First iOS App (live walkthrough)](https://www.youtube.com/watch?v=xAXPj7uLaQA)
- [Complete App Store Submission Checklist in 8 Minutes](https://www.youtube.com/watch?v=EcPdP5dnBa8)
- [4 Ways to Upload iOS Apps to App Store Connect](https://www.youtube.com/watch?v=KlkAi9ieboQ)
- [How to Use TestFlight for iOS App Testing](https://www.youtube.com/watch?v=NDiRMxNdEX8)
- [App Store Review Guidelines: Avoid These Common Mistakes](https://www.youtube.com/watch?v=c9HLIGu8TLo)
- [App Store Success: 5 Things I Wish I Knew](https://www.youtube.com/watch?v=yRTt41xykEM)

## 次のステップ

[実機での確認ガイド](/blogs/how-to-test-ios-apps-on-real-iphone)で実機テストをして、[TestFlight](/blogs/how-to-use-testflight-for-ios-app-testing) でベータテストを行います。掲載ページは [Figma のスクリーンショット](/blogs/how-to-create-app-store-screenshots-figma)で作り込み、[Codex での App Store 公開フロー](/blogs/launch-ios-app-app-store-with-codex)も読んでおきましょう。課金は [RevenueCat](/blogs/launch-mobile-app-with-payments-revenuecat) で追加できます。公開時は、[Subclip](subclip:inline-app-preview) で作った短いデモ動画で告知しましょう。
