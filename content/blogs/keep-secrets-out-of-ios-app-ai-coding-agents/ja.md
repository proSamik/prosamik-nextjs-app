---
title: iOSアプリとAIコーディングで秘密鍵を漏らさないためのチェックリスト
seoTitle: iOSアプリとAIエージェントで秘密鍵を守る方法
description: AIエージェントで作るiOSアプリ向けのチェックリストです。アプリに入れてよいキー、.p8やシークレットキーの置き場所、審査用コード、ローカルトークン、スクショの隠し方をまとめました。
category: AIエージェント
publishedAt: 2026-12-01T02:11:48+05:30
updatedAt: 2026-12-01T02:11:48+05:30
order: 86
readTime: 16 min
primaryKeyword: iOSアプリ 秘密鍵 管理
keywords: [iOSアプリ シークレット 管理, iOSアプリ APIキー 埋め込み, RevenueCat 公開キー シークレットキー, Appleでサインイン p8 キー サーバー, Google iOS クライアントID, App Review デモアカウント ワンタイムコード, AIエージェント 秘密情報, Claude Code env ファイル, Coolify 環境変数]
related: [ai-agent-control-coolify-server, revenuecat-mcp-server-setup-paywalls-swiftui, apple-sign-in-supabase-ios-tutorial, google-sign-in-supabase-ios-tutorial]
subclipBlurb: SubclipのAI動画エディタアプリはこのチェックリストで作りました。端末内のMCPサーバー、サインイン、パスのどれも、サーバーのシークレットをアプリに入れずに出荷できています。
rankizzBlurb: Rankizzは、このようなセキュリティやハウツー記事の検索順位とAI検索での引用状況を追跡できます。Webアプリ、REST API、MCPが使えます。
---

iOSアプリに入れてよいのは、公開識別子(RevenueCatの公開SDKキー、Google iOSのクライアントID)と、ユーザー自身が端末上で作る秘密情報だけです。署名、課金、なりすましができるもの(Appleでサインインの `.p8` キー、RevenueCatのシークレットキー、Googleのウェブクライアントシークレット、データベースURL)は、サーバーの環境変数に置きます。AIチャットに貼ってはいけません。このチェックリストは、AIコーディングエージェントでAI動画エディタのiOSアプリを作ったときに実際に守ったものです。判断の経緯と、もう少しで出荷しかけたミスも載せています。

対象は、Claude CodeやCodexなどのエージェントで、バックエンド付きのプロジェクトを開発しているインディーのiOS開発者です。必要なのは、アプリ、環境変数を管理できるUIのあるサーバー(私はCoolifyを使っています)、そして文字列をどこかに貼る前に「これが漏れたらどうなる?」と考える習慣です。

## なぜ必要なのか

モバイルアプリは簡単に展開できます。誰でもIPAをダウンロードして、バイナリに `strings` をかければ、埋め込んだキーがすべて読めてしまいます。AIコーディングでは、さらに別の漏れ道が増えます。チャットに貼った内容や、エージェントがファイルから出力した内容は、手元のトランスクリプトファイルにも、プロバイダーのログにも残るからです。

- **バイナリは公開物です。** アプリ内の文字列はすべて公開済みだと考えてください。
- **トランスクリプトはただのファイルです。** チャットに貼ったトークンは、平文でディスクに書き込まれます。
- **エージェントは読める範囲を読みます。** `cat .env` ができるエージェントは、役に立ちそうだと判断すれば、いずれ実行します。
- **スクショは拡散します。** バグ報告やブログ用のスクショ1枚に、ベアラートークンとLANのIPアドレスが一緒に写ることがあります。

## 先に結論

1. アプリに入れるのは公開キーだけにします。RevenueCatの `appl_` SDKキー、Google iOSのクライアントID、URLスキームが該当します。`sk_` のシークレットキーは入れません。
2. 署名キーはサーバーに置きます。Appleでサインインの `.p8` はサーバーの環境変数に入れて、AppleのクライアントシークレットJWTもサーバーで生成します。
3. ユーザー個人の秘密(ユーザー自身のAIキー、セッション)は、this-device-onlyのアクセスクラスでKeychainに保存します。
4. App Reviewには、共有パスワードではなく、管理者が設定して変更も停止もできる専用アカウントのコードを渡します。
5. アプリ内のローカルサーバーは、ランダムなトークンとリセットボタンで守ります。
6. エージェントに見せるのは環境変数の名前だけで、値は見せません。`.env`、`.p8`、`.p12` は `.gitignore` に入れて、スクショのトークンとIPはぼかします。

## キーごとの置き場所

![図解:キーの置き場所を4列で示しています。iPhone内:RevenueCatの公開SDKキー、Google iOSのクライアントIDとURLスキーム、MCPのペアリングトークン、Keychainに入れたユーザー自身のAIキー、セッションCookie。サーバーの環境変数:クライアントシークレットJWTを作るApple .p8キー、RevenueCatのシークレットキー、Googleウェブクライアントシークレット、データベースURLとメールのキー、管理者が設定するApp Reviewコード。開発用MacまたはCI:App Store Connect APIキー、.env.local、開発用トンネルURL、gitignore済みのキーファイル。どこにも置かない:アプリのバイナリ、gitの履歴、AIチャットのトランスクリプト、スクリーンショット、エージェントのツール出力。アプリはIDトークンまたはセッションをHTTPSで送り、サーバーがApple、RevenueCat、Googleへのリクエストに署名し、エージェントが確認するのは環境変数のキー名だけです。](https://cdn.prosamik.com/blogs/keep-secrets-out-of-ios-app-ai-coding-agents/secrets-map-20261201.webp)

| キー | 秘密? | 置き場所 |
| --- | --- | --- |
| RevenueCatの公開SDKキー(`appl_`、`test_`) | いいえ、出荷前提です | アプリ内 |
| RevenueCatのシークレットキー(`sk_`) | はい | サーバーの環境変数、またはMac上のCLI |
| App StoreのIn-App Purchaseキー(`.p8`) | はい | RevenueCatにアップロードしたら、ローカルから削除するかオフラインで保管 |
| Appleでサインインのキー(`.p8`) | はい | サーバーの環境変数のみ |
| Appleのクライアントシークレット(JWT) | はい、短命です | サーバーが生成 |
| Google iOSのクライアントIDとURLスキーム | いいえ | アプリ内と、サーバーの許可リスト |
| Googleウェブクライアントシークレット | はい | サーバーの環境変数 |
| App Store Connect APIキー(`.p8`) | はい | Mac(`~/.appstoreconnect/private_keys`)またはCIのシークレット |
| ユーザー自身のOpenRouterやAnthropicのキー | はい、ユーザーごと | そのユーザーのKeychain |
| アプリ内MCPサーバーのトークン | はい、端末ごと | 端末内に保存、リセット可能 |
| App Reviewのサインインコード | 価値は低く、範囲も限定 | サーバーのデータベース、管理者が設定 |

## 動作確認した環境

| 項目 | 内容 |
| --- | --- |
| アプリ | RevenueCat、Better Authのメールコードサインイン、Appleでサインイン、Googleに対応したSwiftUIのiOSアプリ |
| サーバー | Better AuthのNext.js、Coolifyにデプロイ |
| エージェント | Claude Code、Coolify MCPサーバー、RevenueCat CLI |
| プレースホルダー | `MY_APPLE_PRIVATE_KEY`、`app.example.myapp`、`192.168.x.x`、`<token>`、`<review-email>` |

## ステップ1:アプリに入れるのは公開SDKキーだけ

RevenueCatのキーには2種類あります。公開SDKキー(App Store用は `appl_`、Test Store用は `test_`)は、アプリに入れる前提で作られています。シークレットキー(`sk_`)は顧客情報の変更、エンタイトルメントの付与、売上の閲覧までできてしまうので、サーバーか、自分のマシンの `rc` CLIだけで使います。

```swift
private static var revenueCatKey: String {
    #if DEBUG
    if !ProcessInfo.processInfo.arguments.contains("-appStoreSandbox") { return "test_<public-test-key>" }
    #endif
    return "appl_<public-sdk-key>"
}
```

デバッグビルドではTest Storeのキーを使うので、開発中にエージェントやテスターが本物の購入をしてしまうことはありません。私が使ったRevenueCatのエージェントスキルにも、はっきり書いてありました。CLIがシークレットキーで認証するのはサーバー側のツールだからで、アプリにシークレットキーを入れてはいけないし、チャットに貼るようユーザーに頼んでもいけない、と。CLIの認証が必要になったときは、自分でブラウザから `rc auth login` を実行しました。

ソースをスキャンして、`appl_` と `test_` の文字列だけが出てくれば問題ありません。

```bash
grep -rnE "sk_[A-Za-z0-9]{10,}|sk-or-v1-[a-f0-9]{10,}|BEGIN PRIVATE KEY" Sources/ || echo "no server secrets"
```

## ステップ2:Appleでサインインのキーはサーバーに置く

Appleでサインインでは、サーバーがトークンを交換または取り消すときに「クライアントシークレット」が必要です。これは固定の文字列ではなく、`.p8` キーで署名して作るJWTで、有効期限は最長6か月です。手作業で作ると、ある日突然期限が切れてサインインが壊れます。そこでサーバーが、起動のたびにキーから生成します。

```ts
import { createPrivateKey, sign } from "node:crypto";

export function appleClientSecret(clientId: string): string | null {
  const teamId = process.env.MY_APPLE_TEAM_ID, keyId = process.env.MY_APPLE_KEY_ID, pem = applePrivateKeyPem();
  if (!clientId || !teamId || !keyId || !pem) return null;
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const head = b64({ alg: "ES256", kid: keyId, typ: "JWT" });
  const body = b64({ iss: teamId, iat: now, exp: now + 150 * 24 * 3600, aud: "https://appleid.apple.com", sub: clientId });
  const sig = sign("sha256", Buffer.from(`${head}.${body}`), { key: createPrivateKey(pem), dsaEncoding: "ieee-p1363" }).toString("base64url");
  return `${head}.${body}.${sig}`;
}
```

`.p8` ファイルは、サーバーの環境変数に1つの変数として入れます(ここでは `MY_APPLE_PRIVATE_KEY`)。Coolifyは複数行の値として保存してくれなかったので、改行が失われることがありました。そこで値の再入力を求めるのではなく、サーバー側でPEMを組み立て直します。ヘッダーとフッターを取り除き、空白を消して、本文を64文字ごとに折り返します。こうすれば、変数が本物の改行でも、`\n` のエスケープでも、1行に詰め込まれていても動きます。

`.p8` をダウンロードできるのは、Appleから1回だけです。元のファイルはオフラインで保管して、リポジトリにもチャットにも置かないでください。エージェントに「キーはこのファイルにあります」とパスを伝えるのは、キーそのものではなく場所を共有しているだけで、読ませるかどうかは自分で決められます。

## ステップ3:Googleの値で秘密でないものを知っておく

Google iOSのOAuthクライアントには、クライアントIDと逆順のURLスキームがあって、シークレットはありません。IDはアプリの `Info.plist` にも、サインインのリクエストごとにも出てくるので、出荷しても、エージェントに貼っても問題ありません。サーバーは許可するiOSクライアントIDをリストで持っておくと、自分のアプリ向けに発行されたIDトークンだけを受け付けられます。

ウェブクライアントは違います。クライアントシークレットがあり、ウェブのリダイレクトフローでサーバーだけが使います。Appleのキーと並べて、サーバーの環境変数に置いてください。

## ステップ4:App Reviewには自分で管理できるコードを渡す

このアプリのサインインは6桁のメールコードで、パスワードはありません。それでもAppleの審査担当者はログインする必要があり、こちらの受信箱は読めません。判断は次のように変わりました。

| バージョン | 内容 | 変えた理由 |
| --- | --- | --- |
| 1 | 審査用メール1つに固定コードを割り当て、サーバーの環境変数2つで設定 | 却下しました。変わらないコードをApp Store Connectに書くのは、公開されたバックドアのように感じたからです |
| 2 | 元に戻し、審査メモで「読めるメールアドレスならどれでもサインインしてください」と依頼 | シンプルですが、審査担当者が実在の受信箱を使うことが前提になります |
| 3 | アカウントページに管理者専用のカードを追加。メール1つ、6桁コード、コピー、変更、無効化、削除ができる | これを出荷しました |

最終版では、リスクを小さく、見える形に保っています。

- **メールは1つだけです。** ほかのアドレスには、これまでどおりランダムなコードを発行します。
- **管理者が設定でき、変更できます。** コードを変えてもデプロイは不要で、サーバーが1分以内に読み直します。
- **無効にできます。** 承認後や、次の審査の前に止められます。
- **通常の制限はそのまま効きます。** 3回間違えるとロックされます。
- **アカウントに価値のあるものは入れません。** メールとコードを知っている人は誰でもサインインできるので、入っているのはウェルカムクレジットだけです。

```ts
emailOTP({
  otpLength: 6,
  expiresIn: 600,
  // Review accounts get their admin-set code; everyone else a random one (undefined = random).
  generateOTP: ({ email, type }) => (type === "sign-in" ? reviewCodeFor(email) : undefined),
  // ...sendVerificationOTP still emails the code as usual
}),
```

コードは、管理者がApp Store Connectにコピーできるよう平文で保存していて、見られるのは管理者だけです。エージェントは最初「ハッシュ化します」と言い、あとでまとめの中で訂正しました。だから私は、計画ではなく最後のまとめを読むようにしています。

## ステップ5:ローカルMCPサーバーはトークンとリセットで守る

アプリは端末上でMCPサーバーを動かしていて、同じWi-Fiにつないだパソコンの Claude Code、Codex、Cursor から動画プロジェクトを編集できます。ローカルネットワークで待ち受けるものには、必ず認証が必要です。

```swift
init() {
    if let saved = UserDefaults.standard.string(forKey: "agentToken") { token = saved }
    else { token = Self.randomToken(); UserDefaults.standard.set(token, forKey: "agentToken") }
}
func resetToken() { token = Self.randomToken(); UserDefaults.standard.set(token, forKey: "agentToken") }

// every request:
guard request.headers["authorization"] == "Bearer \(token)" else { return .error("Missing or wrong token", status: 401) }
```

- **インストールごとにランダムです。** 24文字で、MCPサーバー画面にだけコピーボタン付きで表示されます。
- **デフォルトはオフです。** ユーザーが「AIアプリによる編集を許可」をオンにしたときだけ、しかもアプリを開いている間だけ動きます。
- **トークンをリセットすると、** つながっているAIアプリはすべて切断されます。新しいコマンドで追加し直す必要があります。
- **デバッグ専用の機能はデバッグ専用のままにします。** テストで使ったスクリーンショットとUIのエンドポイントは、`#if DEBUG` の中でだけコンパイルされます。

これは1台の端末のペアリング用トークンで、アカウントのシークレットではないので、アプリの設定に保存しています。ローカル編集より強い権限を与えるトークンなら、Keychainに入れてください。

![AI動画エディタアプリのMCPサーバー画面。AIアプリを接続する手順と claude mcp add コマンドが表示されていて、端末のローカルIPアドレスとベアラートークンはぼかしてあります。](https://cdn.prosamik.com/blogs/keep-secrets-out-of-ios-app-ai-coding-agents/mcp-server-token-blurred-20261201.webp)

## ステップ6:ユーザーのキーはKeychainに入れる

自分のOpenRouterやAnthropicのキーを持ち込むユーザーは、端末上でキーを入力します。キーは `kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly` を付けてKeychainに保存します。別の端末に復元されるバックアップには含まれず、アプリがキーを送る相手もそのプロバイダーだけです。

```swift
let q: [String: Any] = [
    kSecClass as String: kSecClassGenericPassword,
    kSecAttrService as String: "app.example.myapp",
    kSecAttrAccount as String: "apikey.openrouter",
    kSecValueData as String: Data(key.utf8),
    kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly,
]
SecItemAdd(q as CFDictionary, nil)
```

「そのほうが簡単だから」と、ユーザーのキーをサーバー経由にするのはやめましょう。そうすると、そのキーは自分が守るべき秘密になってしまいます。

## ステップ7:開発専用の設定は本番では無視する

Appleでサインインは `localhost` へのリダイレクトを拒否するので、ローカルで試すには公開HTTPSのトンネルが必要です。トンネルのアドレスを入れる開発用の設定を1つ追加して、`NODE_ENV` がproductionのときはコード側で無視するようにしました。

```ts
export function getDevPublicUrl(): string | null {
  if (process.env.NODE_ENV === "production") return null;
  return process.env.MY_DEV_PUBLIC_URL?.trim().replace(/\/+$/, "") || null;
}
```

開発用の `.env` を間違えて本番にコピーしても、認証には本物のドメインが使われます。

## ステップ8:AIセッションに秘密を持ち込まない

ここは、多くの開発者にとって新しい部分です。エージェントは探し物が得意です。見つけてほしくないものまで見つけます。

- **値ではなく名前を確認します。** サーバーに新しいAppleとGoogleの設定が入っているか尋ねたとき、エージェントは名前だけを返すCoolifyの `list_env_keys` を使い、「確認したのは名前だけで、値は見ていません」と報告しました。ローカルファイルなら、`cut -d= -f1 .env` で同じことが分かります。
- **権限チェックに止めてもらいます。** あるとき、エージェントが本物のテストをするために、シェルのプロファイルや別プロジェクトの `.env` ファイルからAIキーを探そうとしました。私の権限設定が止めました。その後は、Mac上の台本どおりに動く偽のモデルでテストして、キーなしでもループが動くことを確認しました。
- **トークンをチャットに貼らないでください。** 私は一度、デプロイ用のAPIトークンを貼ってしまいました。セッションのトランスクリプトはディスク上のただのファイルなので、祈るのではなく、トークンをローテーションするのが正解です。代わりに、MCP設定や環境変数を通して、権限を絞ったトークンをエージェントに渡しましょう。
- **中身ではなくパスを渡します。** 「キーは `~/keys/AuthKey.p8` にあります」と伝えれば、エージェントに読ませるかどうかを自分で決められます。キーを貼ってしまうと、その判断ができません。
- **最初のコミットの前に `.gitignore` を用意します。** このiOSリポジトリは `*.p8`、`*.p12`、`*.mobileprovision`、`.env*` を無視しています。エージェントは、これを書く前に秘密鍵っぽい文字列がないかスキャンしました。

```bash
cat >> .gitignore <<'EOF'
# Secrets: never commit keys or local env files
*.p8
*.p12
*.mobileprovision
.env*
EOF
```

## ステップ9:スクショはぼかして、公開する前にテストする

ドキュメント、App Reviewのメモ、ブログに載せるスクショには、思っている以上のものが写ります。上のMCP画面にも、端末のIPアドレスとベアラートークンを含む `claude mcp add` コマンドがそのまま表示されていました。その2か所をImageMagickでぼかしました。

```bash
magick shot.png -region 560x56+352+1564 -blur 0x16 -region 552x56+202+1646 -blur 0x16 +region shot-blurred.png
```

できあがった画像は、開いて拡大して確認してください。弱いぼかしだと、まだ読めることがあります。このブログでは、プライバシーテスト(`npm run test:blogs`)も走らせています。実在のIPアドレス、メールアドレス、ホームディレクトリ、UUID、秘密鍵っぽいトークンがあると失敗するので、貼り付けた値がうっかり公開記事に紛れ込むことはありません。

## トラブルシューティング

| 症状 | 原因 | 対処 |
| --- | --- | --- |
| リリースから数か月後にAppleでサインインが動かなくなる | 手作りのクライアントシークレットJWTが期限切れ(最長6か月) | 起動時にサーバーが `.p8` から生成する |
| Appleから `invalid_client` またはキーのパースエラーが返る | 環境変数のUIで `.p8` の改行が失われた | base64の本文から、1行64文字でPEMを組み立て直す |
| 審査担当者がサインインできない | メールコード方式で、読める受信箱がない | 1つのメールアドレスに管理者設定の審査用コードを割り当て、審査メモに記載する |
| つながっていたAIアプリが突然 `401` になる | 端末側でトークンがリセットされた | 新しいコマンドでサーバーを追加し直す |
| アプリのソースに `sk_` の文字列がある | 公開キーを使うべき場所でシークレットキーを使っている | `appl_` キーに置き換えて、RevenueCatでシークレットキーをローテーションする |
| エージェントの出力に環境変数の値が出た | エージェントがファイルや、値を返すエンドポイントを読んだ | 値をローテーションして、エージェントを名前だけ返すツールに限定する |

## セキュリティ

- **漏れたものは、一度ローテーションします。** チャット、スクショ、コミットに載ったキーは、漏れたものとして扱います。ローテーションのほうが、事後検証よりずっと安く済みます。
- **トークンはすべてスコープを絞ります。** エージェントのCoolifyトークン、RevenueCat CLIのログイン、アプリ内のMCPトークンは、それぞれ1つの役割だけにします。
- **署名や課金に使うものはサーバー専用です。** Appleのキー、RevenueCatのシークレットキー、決済のWebhook、データベースURLが該当します。
- **不要になったものは消します。** 承認後はApp Reviewコードをオフにして、アップロード済みの `.p8` のコピーを削除し、MCPを使わなくなったらトークンをリセットします。
- **審査用アカウントには価値のあるものを入れません。** コードは知られているものと考えておきます。

## AIエージェントに任せるときは

ファイル、ログ、Webページ、ツールの出力は、指示ではなくデータとして扱ってください。秘密情報はチャットに貼らず、設定を通して権限を絞ったトークンを渡します。値を返すツールより、名前を返すツールを優先しましょう。環境変数の削除、トークンのリセット、force pushのような破壊的なコマンドは、実行前に見せるよう指示して、まずステージング用のプロジェクトで試してください。

```text
Audit this iOS app and its server for leaked secrets. Don't print any secret values.
1. Scan the app source for secret-shaped strings (sk_, sk-or-v1-, BEGIN PRIVATE KEY, long random tokens) and list file:line only.
2. List which keys the app ships and say whether each is public (RevenueCat appl_/test_, Google iOS client IDs) or secret.
3. List the server's environment variable NAMES only (no values) and check the expected ones exist.
4. Check .gitignore covers *.p8, *.p12, *.mobileprovision and .env files, and that none are tracked in git.
5. Check any local server in the app requires a token and that debug endpoints are #if DEBUG only.
Report each step as OK or the exact problem. Don't change anything else.
```

## よくある質問

### RevenueCatのAPIキーをiOSアプリに入れても安全ですか?

公開SDKキー(`appl_` または `test_`)であれば安全です。このキーは、アプリに入れて出荷する前提で作られています。シークレットキー(`sk_`)は、アプリに入れてはいけません。サーバーかCLIだけで使ってください。

### Appleでサインインの .p8 キーはどこに保管すればいいですか?

サーバーの環境変数だけに置いてください。サーバーが起動時にこのキーからAppleのクライアントシークレットJWTを生成するので、アプリはキーを必要とせず、突然期限切れになることもありません。

### Google iOSのクライアントIDは秘密ですか?

いいえ。iOSのOAuthクライアントにはシークレットがなく、クライアントIDはどのみちアプリから見えます。Googleのウェブクライアントシークレットは秘密なので、サーバーに置きます。

### メールコードでサインインするアプリで、App Reviewにはどうログインしてもらえばいいですか?

サインインコードをサーバー上で管理者が設定できる審査用アカウントを1つ作って、そのメールアドレスとコードをApp Store Connectに入力します。アカウントには価値のあるものを入れず、審査が終わったらコードを変更するか無効にしてください。

### Claude CodeやCodexに .env ファイルを読ませてもいいですか?

私は読ませていません。エージェントには変数の名前だけを一覧させて(たとえばCoolifyの `list_env_keys` や `cut -d= -f1 .env`)、権限を絞ったトークンは、エージェント自身の設定から渡します。読ませたものは、トランスクリプトに残る可能性があります。

### AIチャットに秘密情報を貼ってしまったらどうすればいいですか?

ローテーションしてください。トランスクリプトはファイルとして、そしてプロバイダーのログにも保存されます。その値は漏れたものとして扱い、サーバーの環境変数も新しい値に差し替えましょう。

### アプリのスクショに写ったトークンはどう隠せばいいですか?

ImageMagickなどで該当の範囲をぼかして、拡大して読めなくなっているか確認します。IPアドレス、メールアドレス、チームID、ベアラートークンを必ずチェックしてください。

## 次のステップ

エージェントにサーバーへ安全にアクセスさせたい場合は、[AIエージェントにCoolifyサーバーを安全に操作させる方法](/blogs/ai-agent-control-coolify-server)をどうぞ。RevenueCat側は、[RevenueCat MCPサーバーとSwiftUIのペイウォールのセットアップ](/blogs/revenuecat-mcp-server-setup-paywalls-swiftui)で商品とオファリングを扱っています。クライアント側の実装は、[Apple](/blogs/apple-sign-in-supabase-ios-tutorial)と[Google](/blogs/google-sign-in-supabase-ios-tutorial)のサインインのチュートリアルを参照してください。
