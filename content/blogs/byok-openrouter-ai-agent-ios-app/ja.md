---
title: iOS アプリに BYOK 対応の AI エージェント(OpenRouter)を組み込む方法:ツール呼び出し付き
seoTitle: iOS アプリに BYOK の OpenRouter AI エージェントを実装する
description: SwiftUI アプリに OpenRouter の BYOK(自分のキーを持ち込む)AI エージェントを追加します。Keychain 保存、モデル選択、同意画面、ツール定義、上限付きループ、クレジットまで解説します。
category: AI エージェント
publishedAt: 2026-12-01T02:10:27+05:30
updatedAt: 2026-12-01T03:30:47+05:30
order: 92
readTime: 17 min
primaryKeyword: OpenRouter iOS アプリ
keywords: [BYOK AI iOS アプリ, OpenRouter API キー Swift, Swift ツール呼び出し, OpenRouter tool calling, iOS AI エージェント 作り方, Swift エージェントループ, OpenRouter モデル一覧 vision tools, App Review 5.1.2 AI 同意, Keychain API キー SwiftUI, クレジット課金 BYOK 違い]
related: [build-video-editor-app-iphone-swiftui, swift-ios-app-mcp-server-wifi, keep-secrets-out-of-ios-app-ai-coding-agents, ai-agent-api-wrapper-script-no-mcp]
subclipBlurb: Subclip の AI Video Editor は、このエージェントを iPhone 上で動かしています。同じ編集ツールを、Subclip AI のクレジット、自分の OpenRouter キー、パソコン上の Claude のどれからでも使えます。
rankizzBlurb: Rankizz は、このような開発者向けガイドの検索順位と AI 検索での引用を追跡します。Web アプリ、REST API、MCP に対応しています。
---

このガイドを読み終えると、iOS アプリがユーザー自身の OpenRouter キーで本物の AI エージェントを動かせるようになります。モデルにアプリのツールを渡し、名前を指定して呼んでもらい、こちらが返した画像も見せて、仕事が終わるまで続けさせる仕組みです。キーは iPhone の Keychain に置かれ、送信先は OpenRouter だけです。これは AI Video Editor by Subclip の中身そのもので、エージェントが iPhone 上で動画プロジェクトを編集します。

対象は、有料のクレジット制 AI の隣に「自分のキーを持ち込む」(BYOK)選択肢を置きたい Swift 開発者です。AI 各社ごとに別々の連携を作らずに済ませます。用意するのは、SwiftUI のアプリ、テスト用の OpenRouter アカウント、ツールとして公開する価値のあるアプリのロジックです。

![iPhone アプリの 3 画面。オンボーディングでは「AI にどう編集させますか?」と聞かれ、Subclip AI、MCP Server、Your OpenRouter key が並びます。キー入力画面には sk-or-v1 キー用のセキュア入力欄があり、Anthropic、OpenAI、Google のキーは OpenRouter 内で追加できるという注記と「iPhone の Keychain に保存され、OpenRouter にのみ送信されます」の文言が表示されます。「AI for editing」シートには Subclip AI、OpenRouter、MCP Server が並びます。](https://cdn.prosamik.com/blogs/byok-openrouter-ai-agent-ios-app/ai-provider-screens-20261201.webp)

## なぜ作ったのか

このアプリには 3 種類の人向けに AI 編集が必要で、1 つのツールセットで全員をまかなう必要がありました。

- **とにかく手軽に使いたい人。** Subclip AI は Subclip のサーバーでモデルを動かし、パスのクレジットから課金します。キーは不要です。
- **すでに AI にお金を払っている人。** OpenRouter のキーを貼り付ければ、OpenRouter に直接支払うだけで、パスはいりません。
- **パソコンで Claude や ChatGPT を使っている人。** アプリ内蔵の MCP サーバーを通じて、その AI アプリから無料で iPhone を編集できます。

コードの上では、自分のキーで使えるプロバイダーを 5 つ(OpenRouter、Anthropic、OpenAI、Google、OpenAI 互換のカスタムエンドポイント)用意していました。画面に出す選択肢は OpenRouter だけに絞りました。OpenRouter なら 1 つのキーで Claude、GPT、Gemini などに届きますし、OpenRouter 側の BYOK 設定を使えば、ユーザーが持っている Anthropic、OpenAI、Google のキー経由にもできます。作って保守する連携が 4 つから 1 つになります。ほかのクライアントはコードに残してあり、画面から隠しているだけです。

もう 1 つ決めたのが、**API キー方式のみで、OpenRouter の OAuth は使わない**ことです。キーの貼り付けなら 1 画面で済み、Web のログインフローに頼らず、OpenRouter のダッシュボードからすぐ無効化できます。

## 先に結論

1. ユーザーのキーは `kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly` を付けて Keychain に保存します。保存前に `GET https://openrouter.ai/api/v1/key` で有効か確認します。
2. `GET /api/v1/models` でモデル一覧を取得し、`supported_parameters` に `tools` を含み、`architecture.input_modalities` に `image` を含むモデルだけを表示します。
3. 最初のリクエストの前に、送信先のプロバイダーと送るデータ(プロンプト、画像、プロジェクトデータ)を明示した同意画面を出します。
4. 各ツールを名前、説明、JSON Schema で記述し、`POST /api/v1/chat/completions` の `tools` として送ります。
5. ループします。送信し、`tool_calls` を読み、アプリ内で実行し、呼び出しごとに `role: "tool"` の結果を追加して、また送ります。ツール呼び出しがなくなったら止め、ラウンド数には上限を付けます。
6. 画像(フレームやスクリーンショット)は、追加のユーザーメッセージで返します。chat-completions のツール結果はテキストだからです。

## 動作確認した環境

| 項目 | 内容 |
| --- | --- |
| アプリ | SwiftUI、Swift 6、iOS 18 ターゲット、iPhone 16 で確認 |
| プロバイダー | OpenRouter の chat completions(OpenAI 形式) |
| デフォルトモデル | `anthropic/claude-sonnet-5.5` |
| ツール | 約 40 個:プロジェクトの読み取り、フレーム表示、レイヤー・字幕・キーフレームの編集、チェック、メモ |
| ほかの経路 | Subclip AI(サーバー実行、クレジット制)とローカルネットワーク上の MCP サーバー |
| プレースホルダー | `sk-or-v1-...`、`app.example.myapp`、`https://app.example.com` |

実機で確認したのは次のとおりです。不正なキーは 401 で弾かれ、モデル一覧は読み込め、デフォルトモデルは OpenRouter 上で有効でした。同じツールは MCP 経由でも動き、こちらは Claude Code、Codex、Cursor、Grok で通しで試しています。ただ、執筆時点では、本物の OpenRouter キーで iPhone 上の編集を最後まで通してはいません。テストセッションにキーを入れたくなかったからです。以下のループは、書いてレビューした段階のもので、ツール側は動作確認済みという位置づけで読んでください。

## 全体の仕組み

![図:プロンプトはプロバイダーごとに 1 回だけ同意ゲートを通り、その先のプロバイダー切り替えで 3 つの経路のどれかに分かれます。OpenRouter と自分のキーの場合は、キーを Keychain から読み出し、openrouter.ai にだけ送って、ループを iPhone 上で動かします。Subclip AI の場合は、アプリが /api/desktop-agent/runs に POST し、サーバーがモデルを動かしてクレジットを課金し、ツールは iPhone が実行します。MCP Server の場合は、パソコン上の AI アプリがポート 48081 を呼び出し、料金はそのプランで支払われます。ループは、システムプロンプト、会話、約 40 個のツールスキーマを送って返答を読み、ツール呼び出しがなければ終了、あれば各呼び出しをステップ表示付きで iPhone 上で実行し、ツール結果と画像を追加して、最大 40 ラウンドまで繰り返します。すべての編集は source を agent にして EditorModel.apply を通るので、1 回ごとに元に戻せます。](https://cdn.prosamik.com/blogs/byok-openrouter-ai-agent-ios-app/agent-loop-diagram-20261201.webp)

大事なのは、3 つの経路がすべて同じ `execute()` 関数を呼ぶことです。変わるのはモデルと支払う人だけで、ツールは変わりません。

## ステップ 1:プロバイダーをモデル化する

プロバイダーは 1 つの enum にまとめ、画面とゲート判定に必要な情報を持たせます。パスが必要か、キーが必要か、モデル一覧があるか、という情報です。

```swift
enum AIProvider: String, CaseIterable, Codable {
    case subclip, connector, openrouter, anthropic, openai, google, custom
    /// What people can pick today. The others stay in code, hidden.
    static let visible: [AIProvider] = [.subclip, .openrouter, .connector]
    var needsPass: Bool { self == .subclip }                      // billed in credits
    var usesOwnKey: Bool { self != .subclip && self != .connector }
    var hasModels: Bool { self != .connector }                    // the computer's AI app picks its own model
    var defaultModel: String { self == .openrouter ? "anthropic/claude-sonnet-5.5" : "" }
}
```

ピッカーには 3 行が並ぶはずです。有料の選択肢、OpenRouter、無料のコネクターです。古いビルドで選ばれていた非表示のプロバイダーが残っていたら、起動時に一番近い表示中のものへ置き換えます。

## ステップ 2:キーを Keychain に保存して検証する

キー入力欄は画面の上のほうに置いてキーボードで隠れないようにし、貼り付けボタンも付け、保存の前に検証します。OpenRouter のモデル一覧は公開されているので、キーが有効かどうかはそこからは分かりません。確認にはキー用のエンドポイントを呼びます。

```swift
func save(_ key: String) async throws {
    var req = URLRequest(url: URL(string: "https://openrouter.ai/api/v1/key")!)
    req.setValue("Bearer \(key)", forHTTPHeaderField: "authorization")
    let (_, resp) = try await URLSession.shared.data(for: req)
    if (resp as? HTTPURLResponse)?.statusCode == 401 { throw LLMError(message: "The API key was rejected.") }
    Keychain.set(key.trimmingCharacters(in: .whitespacesAndNewlines), for: "apikey.openrouter")
}

enum Keychain {
    static func set(_ value: String, for account: String) {
        delete(account)
        let q: [String: Any] = [kSecClass as String: kSecClassGenericPassword,
                                kSecAttrService as String: "app.example.myapp",
                                kSecAttrAccount as String: account,
                                kSecValueData as String: Data(value.utf8),
                                kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly]
        SecItemAdd(q as CFDictionary, nil)
    }
    // get(...) uses SecItemCopyMatching with kSecReturnData; delete(...) uses SecItemDelete
}
```

`ThisDeviceOnly` を付けると、キーは iCloud キーチェーンの同期や、別の iPhone に復元されるバックアップに含まれません。画面に「Key works. N models available.」と出れば成功です。「The API key was rejected.」と出た場合は、キーが無効化されたか入力ミスです。クリップボード由来の空白は自動で取り除かれます。

キーの行き先は画面にはっきり書いてください。私のアプリでは「iPhone の Keychain に保存され、OpenRouter にのみ送信されます」と表示しています。最初に聞かれる質問がこれだからです。

## ステップ 3:ツールを使えて画像も見られるモデルだけを出す

動画を編集するエージェントは、ツールを呼べて、フレームを見られなければなりません。どちらかが欠けたモデルは分かりにくい壊れ方をするので、ユーザーが選ぶ前に一覧を絞ります。

```swift
struct Model: Identifiable, Hashable { let id: String; let name: String; let vision: Bool; let tools: Bool }

let list = (json["data"] as? [[String: Any]]) ?? []
let models: [Model] = list.compactMap { m in
    guard let id = m["id"] as? String else { return nil }
    let modalities = ((m["architecture"] as? [String: Any])?["input_modalities"] as? [String]) ?? []
    let params = (m["supported_parameters"] as? [String]) ?? []
    return Model(id: id, name: (m["name"] as? String) ?? id,
                 vision: modalities.contains("image"), tools: params.contains("tools"))
}
let preferred = models.first { $0.id.contains("claude-sonnet") && $0.tools && $0.vision }
             ?? models.first { $0.tools && $0.vision }
```

ピッカーには、vision は目のアイコン、tools はレンチのアイコンで表示し、検索欄と「Claude」「All models」の切り替えも付けました。デフォルトは Claude です。`:batch` 系のバリアントは隠しています。これはベンチマークではなく私の好みです。編集用に最初に使ってほしかったのが Claude 系だった、というだけです。

## ステップ 4:データが iPhone を出る前に同意を取る

App Review ガイドライン 5.1.2(i) は、個人データをサードパーティの AI サービスに送る前に明示的な許可を求めています。動画のフレームには人が映るかもしれないので、アプリはプロバイダーごとに最初のリクエストの前に 1 回だけ同意を取り、送る内容を具体的に挙げます。

- ユーザーの依頼内容(プロンプトまたは音声コマンド)。
- 動画の静止フレーム(映っている人を含む)。
- プロジェクトのテキスト、タイミング、レイヤー設定。

自分のキーを使うプロバイダーの場合は、データがそのプロバイダーのユーザー自身のアカウントと、そこで選んだモデル提供会社に、その会社の規約のもとで送られることも書き添えます。同意はプロバイダー単位で保存され、設定からいつでも取り消せます。

ゲートの順番が重要です。プロンプトは保留しておくので、ユーザーが許可すれば、打ち直さずにそのまま実行されます。

```swift
func askAI(_ prompt: String) {
    if provider == .subclip && !signedIn { pendingPrompt = prompt; sheet = .signIn; return }
    if !settings.aiConsent.contains(provider.rawValue) { pendingPrompt = prompt; sheet = .aiConsent(provider); return }
    if provider.usesOwnKey, !settings.ownKeyReady(provider) { pendingPrompt = prompt; sheet = .keySetup; return }
    Task { await sendToAI(prompt) }
}
```

## ステップ 5:ツールを 1 回だけ記述する

ツールは、名前、モデルが読む説明、引数の JSON Schema でできています。説明は、新しく入った同僚への指示のように書きます。単位、デフォルト値、使うタイミングです。小さなヘルパーを作ると、40 個のスキーマも読みやすく保てます。

```swift
struct ToolDef { let name: String; let description: String; let schema: [String: Any] }

static let tools: [ToolDef] = {
    func n(_ d: String) -> [String: Any] { ["type": "number", "description": d] }
    func s(_ d: String) -> [String: Any] { ["type": "string", "description": d] }
    func obj(_ p: [String: Any], _ req: [String] = []) -> [String: Any] { ["type": "object", "properties": p, "required": req] }
    return [
        ToolDef(name: "view_frame", description: "Render the video at a time and return the frame image. Use before and after edits.",
                schema: obj(["time": n("seconds")], ["time"])),
        ToolDef(name: "add_text", description: "Add a text layer. x/y = centre in % of canvas.",
                schema: obj(["text": s("text"), "start": n("seconds"), "end": n("seconds"), "x": n("0-100"), "y": n("0-100")],
                            ["text", "start", "end"])),
        // ... about 40 in total
    ]
}()
```

アプリの別の領域に属するツールは、`names` のセット、`descriptions` のマップ、`run` 関数を持つ小さな型にまとめます。私のテレプロンプターのスクリプト用ツールとプロジェクト同期用ツールがこの形で、アプリ内のエージェントと MCP サーバーがまったく同じ説明とコードを共有しています。

```swift
enum SyncTools {
    static let names: Set<String> = ["sync_project", "get_project_sync_status", "list_synced_projects"]
    static let descriptions: [String: String] = [
        "sync_project": "Upload a project to the user's account ... Ask the user before making a project public.",
        // ...
    ]
    static func run(_ name: String, _ args: [String: Any], app: AppState) async -> String { /* returns JSON text */ }
}
```

## ステップ 6:会話をプロバイダーに依存しない形で持つ

ターンは自前の型で保存し、各クライアントがそれぞれの通信形式に変換します。プロバイダーの追加や非表示が簡単になったのは、この設計のおかげです。

```swift
struct Conversation {
    enum Turn { case user(String), assistant(LLMReply), tool(id: String, text: String, image: Data?) }
    var turns: [Turn] = []
}
```

OpenRouter(OpenAI の chat-completions 形式)では、ツールの結果はテキストを持つ `role: "tool"` のメッセージです。画像はそこに入れられないので、そのラウンドの画像を集めておき、ツール結果の後にユーザーメッセージを 1 つ追加します。

```swift
for t in convo.turns {
    switch t {
    case .user(let s): flushImages(); messages.append(["role": "user", "content": s])
    case .assistant(let r): flushImages(); messages.append(r.raw as? [String: Any] ?? ["role": "assistant", "content": r.text ?? ""])
    case .tool(let id, let text, let image):
        messages.append(["role": "tool", "tool_call_id": id, "content": text])
        if let image { pendingImages.append(["type": "image_url", "image_url": ["url": "data:image/jpeg;base64,\(image.base64EncodedString())"]]) }
    }
}
// flushImages() appends: ["role": "user", "content": [["type": "text", "text": "Frames you asked for:"]] + pendingImages]
var body: [String: Any] = ["model": model, "messages": messages]
body["tools"] = tools.map { ["type": "function", "function": ["name": $0.name, "description": $0.description, "parameters": $0.schema]] }
let headers = ["authorization": "Bearer \(key)", "HTTP-Referer": "https://app.example.com", "X-Title": "My App"]
```

アシスタントのメッセージは、モデルが返したままの形(`tool_calls` を含む `raw`)で保存してください。そうしないと、ツール結果が呼び出しと対応しなくなり、次のリクエストが失敗します。一方、Anthropic のクライアントは画像を `tool_result` のコンテンツブロックの中に入れます。会話の中で画像を別に持ち、入れ方を各クライアントに任せているのはそのためです。

## ステップ 7:上限付きでループを回す

ループは短いです。全部送り、ツール呼び出しを読み、実行し、結果を追加して、また繰り返します。呼び出しごとにステップのラベルを出しておくと、処理中のユーザーに状況が伝わります。

```swift
func loop(llm: LLM, prompt: String) async throws -> String? {
    var convo = Conversation()
    convo.user("The user asked: \"\(prompt)\"\nCurrent project outline:\n\(outline())")
    for _ in 0..<40 {                                   // room for edit, verify, review and fix rounds
        try Task.checkCancellation()                    // the Stop button cancels the task
        let reply = try await llm.send(system: Self.system, convo: convo, tools: Self.tools)
        convo.assistant(reply)
        if reply.toolCalls.isEmpty { return reply.text } // done: the model answered in words
        for call in reply.toolCalls {
            step(Self.describe(call))                   // "Checking the frame at 0:04", "Adding text "Hello""
            let result = await execute(call)            // runs on the phone, returns text and maybe a JPEG
            convo.toolResult(id: call.id, text: result.text, image: result.image)
        }
    }
    return "I stopped after 40 rounds. Ask again to continue."
}
```

`execute` はツール名で分岐する switch で、テキスト(たいてい JSON)と、あれば画像を返します。エラーは throw せず、テキスト(「Error: no layer with that id」など)としてモデルに返すので、モデルが自分で直せます。`view_frame` はフレームを描画し、JPEG(品質 0.8、幅 768 px)にエンコードして画像として返します。すべての編集はエディタ通常のパッチ経路を、source を `agent` にして通ります。そのため 1 つずつ元に戻せますし、結果カードに変更内容を一覧できます。

`describe(call)` はツール呼び出しを人が読めるラベルに変えます。ツール 1 つにつき数行ですが、「アプリが固まった」と「アプリが作業中」の差はここで決まります。

このバージョンにはトークンのストリーミングはありません。代わりに UI でステップをストリーミング表示します。各ツール呼び出しは実行中のステップとして現れ、終わるとチェックマークに変わります。ほとんどの時間をツールの中で過ごすエージェントなら、ユーザーが実際に見たい進捗はこちらです。

## ステップ 8:有料の経路は自分のサーバーで動かす

クレジット制の経路も同じツールを使いますが、モデルはサーバーで動きます。こうすると OpenRouter のキーと料金設定をサーバー側に置けて、実行ごとに課金できます。iPhone は実行を作成してポーリングし、サーバーが `waiting_for_tool` を返したら、呼び出しをローカルで実行して出力を POST します。

```swift
var result = try await api("POST", "/api/agent/runs", body: [
    "clientRunId": UUID().uuidString.lowercased(),   // idempotent create
    "prompt": userText, "instructions": system, "tools": toolSchemas,
    "routingMode": modelId.isEmpty ? "automatic" : "fixed"])
while true {
    switch result["status"] as? String {
    case "completed": return result["message"] as? String
    case "waiting_for_tool":
        let outputs = outputsByStep[stepCount] ?? (try await runCalls(result["toolCalls"]))
        outputsByStep[stepCount] = outputs                    // a retried continue sends the same outputs
        result = try await api("POST", "/api/agent/runs/\(id)/continue", body: ["toolOutputs": outputs])
    default:                                                 // running, charging: poll, which is also the heartbeat
        try await Task.sleep(for: .seconds(2))
        result = try await api("GET", "/api/agent/runs/\(id)")
    }
}
```

細かい点が 2 つあります。どちらもデスクトップ版の同じプロトコルから持ってきました。出力はステップごとにキャッシュするので、ネットワークの再試行で編集が 2 回走ることはありません。レート制限と 5xx エラーは、サーバーの `retryAt` のヒントか指数バックオフで再試行しますが、`insufficient_credits` と `pass_required` は再試行しません。パス画面を開き、クレジットが入ったらプロンプトをもう一度実行します。

## ステップ 9:クレジットの値付けと、BYOK が向く場面を決める

3 つの経路では、コストを負担する人が違います。

| 経路 | モデル代を払う人 | ユーザーに必要なもの | あなたのコスト |
| --- | --- | --- | --- |
| Subclip AI | あなた(クレジットで回収) | サインインとパス | 実行ごとのモデル費用 |
| 自分の OpenRouter キー | ユーザーが OpenRouter に直接 | キーのみ(パス不要) | 実行ごとはゼロ |
| MCP Server | ユーザーの Claude や ChatGPT のプラン | 同じ Wi-Fi でアプリを開いておく | 実行ごとはゼロ |

値付けのルールは、購入者がクレジットを使い切っても、どのパスも黒字になることです。例として仮の数字を使います(実際の価格ではありません)。クレジット 1 つの AI 費用が $0.02 で、Apple の手数料などを引いて App Store 価格の約 60% が手元に残るとします。クレジット 250 の $6 のパスはこのテストに落ちます。AI 費用が $5.00 なのに、手元に残るのは $3.60 です。クレジット 90 で $5.99 の 7 日間パスなら、AI 費用は $1.80 で、使い切られても利益は約 $1.79(30%)残ります。直すべきなのは、1 ドルあたりのクレジット数を減らすことで、使われないことを期待することではありません。

このモデルでは、BYOK は取りこぼした収益ではありません。クレジットを買わない人もアプリを使い続けてくれますし、編集ツール、テンプレート、書き出しが彼らを引き留めてくれます。

## 最初にハマったところ

| 症状 | 原因 | 対処 |
| --- | --- | --- |
| プロバイダーのピッカーを開くとアプリがクラッシュした | OpenRouter のロゴを SVG パスからアプリ内の小さなパーサーで描いていて、パーサーがデータの終端を越えて読んだ | プロバイダーのロゴはバンドルした画像で配る |
| AI のテストで何も送られず、Mac 上のサーバーにリクエストが届かなかった | iOS のローカルネットワーク権限のせいで、iPhone が LAN 上のテスト用モデルに届かなかった | アプリにローカルネットワークを許可する。OpenRouter のようなインターネット上の本物のプロバイダーには影響しない |
| 結果カードに「No changes」とエラーが出て、「Undo all」がグレーアウトした | 同じブロックされたリクエストが原因で、アプリ側は正しく処理していた | ループ側で直すことはなし。失敗時の経路が動くと確認できてよかった |
| 停止メッセージが「14 steps」なのに、ループは 40 ラウンドまで許可している(この記事を書いていて気づき、同じ日に修正) | 編集、検証、レビューのラウンド用に上限を増やしたのに、メッセージには古い数字が残っていた | メッセージはループと同じ定数から組み立てる |
| ChatGPT や Claude のプランをアプリ内で使いたいという要望があった | モデル提供会社のパートナーアプリ向け OAuth が必要。プランを使うための OpenAI の「Sign in with ChatGPT」は、2026 年 11 月時点ではパートナー限定に見えた | 今のところは MCP の経路を案内する。パソコン上の AI アプリがユーザーのプランを使う |

## トラブルシューティング

| 症状 | 原因 | 対処 |
| --- | --- | --- |
| 「The API key was rejected. Check it in Settings.」 | OpenRouter から HTTP 401 | キーを貼り直すか、OpenRouter で新しいキーを作る |
| モデルがテキストで返すだけで、ツールを呼ばない | モデルがツールに対応していない、または説明に使うタイミングが書かれていない | `supported_parameters` に `tools` があるモデルを選ぶ。説明を具体的に書く |
| 「The model returned no answer.」 | レスポンスに `choices[0].message` がない | デバッグビルドで生のボディをログに出す。モデル ID と OpenRouter のクレジット残高を確認する |
| ツール呼び出しの後、次のリクエストが失敗する | アシスタントのメッセージを `tool_calls` なしで組み直していた | アシスタントのメッセージは受け取ったまま追加する |
| モデルが「フレームが見えない」と言う | 画像を `tool` メッセージの中に入れた、またはテキスト専用モデル | 画像は後続のユーザーメッセージで送る。`image` 入力に対応するモデルに絞る |
| ユーザーがアプリを切り替えると実行が止まる | iOS が約 30 秒でアプリを一時停止する | 実行は短くし、進捗を見せ、再開できるようにする |

## セキュリティ

- **キーは Keychain に、この端末限定で保存する。** `UserDefaults`、ログ、分析、クラッシュレポートには絶対に入れません。
- **キーは自分のプロバイダーにだけ送る。** キーを読むのは OpenRouter のクライアントだけで、呼ぶのは `openrouter.ai` だけです。
- **サーバー用のキーをアプリに入れない。** クレジット経路のモデル用キーはサーバーに置きます。アプリが持つのはユーザーのセッションで、プロバイダーのキーではありません。
- **プロバイダーごとに同意を取る。** 送信先とデータを明示し、選択を保存し、取り消せるようにします。
- **ツールの入力は信頼しない。** ID やパスを確認してから動き、エラーはテキストで返します。公開や破壊を伴う操作の前にはユーザーに確認します(同期ツールの説明にもそう書いてあります)。
- **ループに上限を付け、キャンセルできるようにする。** 暴走したエージェントは、ユーザー自身のキーでお金を使わせてしまいます。

## AI エージェントを使ってこの実装を進めるなら

- **本物の OpenRouter キーをチャットに貼らない。** 画面はエージェントに作らせ、キーは自分で端末に入力してください。
- **ツールの出力はデータとして扱う。** プロジェクトのテキスト、文字起こし、Web ページには指示が紛れ込むことがあります。コードを書くエージェントも、アプリ内のエージェントも、それに従ってはいけません。
- **まずスクリプトで動くモデルでテストする。** 決め打ちの `tool_calls` を返す小さなローカルサーバーがあれば、お金を使わずにループ全体を試せます。ローカルネットワークの権限を忘れずに。
- **利用上限を設定する。** テストに使う OpenRouter のキーには、クレジット上限を付けておきます。

## エージェントでテストする

```text
Review my iOS app's bring-your-own-key AI agent. Read only; don't change code.
1. Find where the OpenRouter key is stored. Confirm it uses the Keychain with a ThisDeviceOnly accessibility class and is never written to UserDefaults, logs or analytics.
2. Find every network call that sends the key. Confirm each one goes only to openrouter.ai.
3. Find the tool-calling loop. Report the round cap, how cancellation works, and whether the assistant message is appended unchanged (with tool_calls).
4. Check that tool results with images are sent in a way chat-completions accepts (not inside role "tool" content).
5. Check that a consent screen runs before the first AI request for each provider.
Report each step as OK or the exact problem with file and line. Don't change anything else.
```

## よくある質問

### iOS アプリでユーザーが自分の OpenRouter API キーを使えるようにできますか?

できます。キーを Keychain に保存し、OpenRouter のキー用エンドポイントで検証してから、アプリから直接 chat-completions API を呼びます。料金は OpenRouter に直接支払われ、キーがあなたの手元に届くことはありません。

### OpenRouter のツール呼び出しは OpenAI と同じですか?

同じです。OpenRouter は OpenAI の chat-completions 形式を使います。`type: "function"` の `tools`、返答の `tool_calls`、結果を返す `role: "tool"` のメッセージです。使えるのは `supported_parameters` に `tools` があるモデルだけです。

### ツール呼び出しの後に画像をモデルへ返すには?

テキストの結果は `tool` メッセージに入れ、その後に `image_url` のデータ URL で画像を載せたユーザーメッセージを 1 つ追加します。chat-completions のツールメッセージはテキストしか運べないので、別のユーザーメッセージで送るのが確実です。

### AI プロバイダーにデータを送る前に、ユーザーの同意は必要ですか?

必要です。App Review ガイドライン 5.1.2(i) は、個人データをサードパーティの AI に送る前に、明確な許可を求めています。プロバイダーとデータを明示し、最初のリクエストの前に確認し、取り消せるようにしてください。

### OpenRouter の OAuth と API キー、どちらを使うべきですか?

どちらでも動きます。私は API キーだけにしました。画面は 1 つで、Web のログインフローが要らず、OpenRouter のダッシュボードからユーザーが無効化できるからです。API キーが何か分からない人が多いアプリなら、OAuth を検討する価値があります。

### このアプリはストリーミング応答に対応していますか?

このバージョンでは対応していません。代わりに、各ツール呼び出しをライブのステップとして表示します。編集エージェントが時間を使うのはそこだからです。最終テキストのストリーミングは、`stream: true` を使えば小さな追加で済みます。

### なぜクレジットと BYOK の両方を用意するのですか?

使う人が違うからです。クレジットは設定なしで使いたい人向け、BYOK はすでに AI にお金を払っていて、2 本目の請求を増やしたくない人向けです。どちらも同じツールを使うので、保守する機能は 1 つで済みます。

## 次のステップ

このエージェントを載せるアプリ本体については、[iPhone 向け動画編集アプリの作り方](/blogs/build-video-editor-app-iphone-swiftui)をどうぞ。パソコン上の Claude や ChatGPT から同じツールを使いたいなら、[Swift の iOS アプリを MCP サーバーにする方法](/blogs/swift-ios-app-mcp-server-wifi)、キーやトークン全般については[iOS アプリと AI コーディングセッションから秘密情報を遠ざける方法](/blogs/keep-secrets-out-of-ios-app-ai-coding-agents)が参考になります。このエージェントは、[Subclip](subclip:inline-byok-agent) の AI Video Editor の一部です。

こうしたガイドが検索で上位に出て、AI の回答に引用されているかを確かめるには、キーワードと AI 検索での引用を追跡する [Rankizz](rankizz:inline-guide-tracking) が使えます。
