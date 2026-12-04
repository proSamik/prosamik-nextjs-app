---
title: iOS 앱에 BYOK AI 에이전트(OpenRouter)와 툴 호출 붙이는 방법
seoTitle: iOS 앱에 BYOK OpenRouter AI 에이전트 붙이는 방법
description: SwiftUI 앱에 OpenRouter BYOK(내 키 가져오기) AI 에이전트를 붙여 봐요. Keychain 저장, 모델 선택, 동의 화면, 툴 스키마, 횟수 제한이 있는 툴 호출 루프, 크레딧까지 다뤄요.
category: AI 에이전트
publishedAt: 2026-12-01T02:10:27+05:30
updatedAt: 2026-12-01T03:30:47+05:30
order: 92
readTime: 17 min
primaryKeyword: openrouter ios 앱
keywords: [byok ai ios 앱, openrouter api 키 swift, swift 툴 호출, openrouter tool calling, ios ai 에이전트 만들기, swift 에이전트 루프, openrouter 모델 목록 vision tools, app review 5.1.2 ai 동의, keychain api 키 swiftui, 크레딧 vs 내 키 사용]
related: [build-video-editor-app-iphone-swiftui, swift-ios-app-mcp-server-wifi, keep-secrets-out-of-ios-app-ai-coding-agents, ai-agent-api-wrapper-script-no-mcp]
subclipBlurb: Subclip의 AI Video Editor는 이 에이전트를 iPhone에서 직접 실행해요. 같은 편집 툴을 Subclip AI 크레딧, 내 OpenRouter 키, 컴퓨터의 Claude 중 무엇으로든 쓸 수 있어요.
rankizzBlurb: Rankizz는 이런 개발자 가이드가 검색에서 몇 위인지, AI 검색에서 얼마나 인용되는지 추적해요. 웹 앱, REST API, MCP를 지원해요.
---

이 가이드를 따라 하면 iOS 앱이 사용자 본인의 OpenRouter 키로 진짜 AI 에이전트를 돌릴 수 있어요. 모델이 앱의 툴을 받아서 이름으로 호출하고, 앱이 돌려준 이미지도 보면서, 일이 끝날 때까지 계속 진행해요. 키는 iPhone의 Keychain에만 있고 OpenRouter로만 전송돼요. AI Video Editor by Subclip 안에서 실제로 쓰는 구현이고, 에이전트가 폰에서 영상 프로젝트를 편집해요.

유료 크레딧 방식 옆에 "내 키 가져오기"(BYOK) 옵션을 두고 싶은 Swift 개발자를 위한 글이에요. AI 회사마다 따로 연동을 만들 필요도 없어요. 필요한 건 SwiftUI 앱, 테스트용 OpenRouter 계정, 그리고 툴로 노출할 만한 앱 로직이에요.

![iPhone 앱의 화면 세 개. 온보딩 화면은 "AI가 어떻게 편집해 줄까요?"라고 묻고 Subclip AI, MCP Server, Your OpenRouter key를 보여 줘요. 키 화면에는 sk-or-v1 키를 넣는 보안 입력란이 있고, Anthropic, OpenAI, Google 키는 OpenRouter 안에서 추가할 수 있다는 안내와 "iPhone Keychain에 저장되고 OpenRouter로만 전송돼요"라는 문구가 있어요. "AI for editing" 시트에는 Subclip AI, OpenRouter, MCP Server가 나열돼요.](https://cdn.prosamik.com/blogs/byok-openrouter-ai-agent-ios-app/ai-provider-screens-20261201.webp)

## 왜 만들었나요

이 앱은 세 부류의 사람에게 AI 편집을 제공해야 했고, 하나의 툴 세트로 모두를 감당해야 했어요.

- **그냥 바로 쓰고 싶은 사람.** Subclip AI는 Subclip 서버에서 모델을 돌리고 패스의 크레딧으로 과금해요. 키는 필요 없어요.
- **이미 AI에 돈을 내고 있는 사람.** OpenRouter 키를 붙여 넣고 OpenRouter에 직접 결제해요. 패스는 필요 없어요.
- **컴퓨터에서 Claude나 ChatGPT를 쓰는 사람.** 앱에 내장된 MCP 서버로 그 AI 앱이 폰을 무료로 편집할 수 있어요.

코드에는 원래 내 키로 쓰는 프로바이더가 다섯 개(OpenRouter, Anthropic, OpenAI, Google, 그리고 OpenAI 호환 커스텀 엔드포인트) 있었어요. 화면에 보이는 목록은 OpenRouter 하나로 줄였어요. OpenRouter 키 하나로 Claude, GPT, Gemini 등에 닿고, OpenRouter의 자체 BYOK 설정을 쓰면 사용자가 가진 Anthropic, OpenAI, Google 키로도 연결할 수 있어서예요. 만들고 유지할 연동이 넷에서 하나로 줄어요. 나머지 클라이언트는 코드에 남아 있고 숨겨 두기만 했어요.

**API 키 방식만 쓰고 OpenRouter OAuth는 쓰지 않기로** 한 것도 결정이었어요. 키 붙여 넣기는 화면 하나로 끝나고, 웹 로그인 흐름에 기대지 않고, OpenRouter 대시보드에서 바로 폐기할 수 있어요.

## 먼저 요약

1. 사용자의 키는 `kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly`로 Keychain에 저장해요. 저장하기 전에 `GET https://openrouter.ai/api/v1/key`로 확인해요.
2. `GET /api/v1/models`를 불러와서 `supported_parameters`에 `tools`가 있고 `architecture.input_modalities`에 `image`가 있는 모델만 보여 줘요.
3. 첫 요청 전에 프로바이더와 전송되는 데이터(프롬프트, 이미지, 프로젝트 데이터)를 밝힌 동의 화면을 띄워요.
4. 각 툴을 이름, 설명, JSON Schema로 기술하고 `POST /api/v1/chat/completions`에 `tools`로 보내요.
5. 루프를 돌려요. 보내고, `tool_calls`를 읽고, 앱에서 실행하고, 호출마다 `role: "tool"` 결과를 붙이고, 다시 보내요. 툴 호출이 없으면 멈추고, 라운드 수에는 상한을 둬요.
6. 이미지(프레임, 스크린샷)는 별도의 user 메시지로 돌려보내요. chat-completions의 툴 결과는 텍스트이기 때문이에요.

## 어떤 환경에서 돌렸나요

| 항목 | 값 |
| --- | --- |
| 앱 | SwiftUI, Swift 6, iOS 18 타깃, iPhone 16에서 테스트 |
| 프로바이더 | OpenRouter chat completions (OpenAI 형식) |
| 기본 모델 | `anthropic/claude-sonnet-5.5` |
| 툴 | 약 40개: 프로젝트 읽기, 프레임 보기, 레이어·자막·키프레임 편집, 점검, 메모 |
| 다른 경로 | Subclip AI(서버 실행, 크레딧)와 로컬 네트워크의 MCP 서버 |
| 플레이스홀더 | `sk-or-v1-...`, `app.example.myapp`, `https://app.example.com` |

폰에서 확인한 건 이래요. 잘못된 키는 401로 거부되고, 모델 목록이 불러와지고, 기본 모델은 OpenRouter에서 유효해요. 같은 툴이 MCP 경로로도 돌아가는데, 이건 Claude Code, Codex, Cursor, Grok으로 끝까지 테스트했어요. 글을 쓰는 시점에는 진짜 OpenRouter 키로 폰에서 편집을 처음부터 끝까지 돌려 보지는 못했어요. 테스트 세션에 키를 넣고 싶지 않았거든요. 아래 루프는 "작성하고 리뷰까지 했고, 툴 쪽은 검증된 상태"로 봐 주세요.

## 구성 요소가 맞물리는 방식

![다이어그램: 프롬프트는 프로바이더마다 한 번 동의 게이트를 거치고, 프로바이더 스위치가 세 경로 중 하나를 골라요. OpenRouter와 내 키를 쓰면 Keychain에서 키를 읽어 openrouter.ai로만 보내고 루프는 폰에서 돌아요. Subclip AI를 쓰면 앱이 /api/desktop-agent/runs로 POST하고, 서버가 모델을 돌리며 크레딧을 과금하고, 툴은 폰이 실행해요. MCP Server를 쓰면 컴퓨터의 AI 앱이 48081 포트를 호출하고 그 앱의 요금제로 결제돼요. 루프는 시스템 프롬프트, 대화, 약 40개의 툴 스키마를 보내고 응답을 읽어요. 툴 호출이 없으면 끝나고, 있으면 단계 라벨과 함께 폰에서 각 호출을 실행하고, 툴 결과와 이미지를 붙인 뒤 최대 40라운드까지 반복해요. 모든 편집은 source를 agent로 해서 EditorModel.apply를 거치므로 한 번에 한 단계씩 되돌릴 수 있어요.](https://cdn.prosamik.com/blogs/byok-openrouter-ai-agent-ios-app/agent-loop-diagram-20261201.webp)

중요한 점은 세 경로가 모두 같은 `execute()` 함수를 호출한다는 거예요. 바뀌는 건 모델과 결제하는 사람이고, 툴은 그대로예요.

## 1단계: 프로바이더 모델링하기

프로바이더는 enum 하나에 모으고, UI와 게이트가 필요로 하는 정보를 함께 담아요. 어떤 건 패스가 필요하고, 어떤 건 키가 필요하고, 어떤 건 모델 목록이 있는지요.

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

피커에 세 줄이 보여야 해요. 유료 옵션, OpenRouter, 무료 커넥터예요. 예전 빌드에서 고른 숨김 프로바이더가 남아 있으면, 실행할 때 가장 가까운 보이는 항목으로 바꿔 줘요.

## 2단계: 키를 Keychain에 저장하고 검증하기

키 입력란은 키보드에 가려지지 않게 화면 위쪽에 두고, 붙여넣기 버튼을 달고, 저장하기 전에 검증해요. OpenRouter의 모델 목록은 공개라서 키가 작동하는지는 알 수 없어요. 그건 키 엔드포인트를 호출해서 확인해요.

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

`ThisDeviceOnly`를 쓰면 키가 iCloud 키체인 동기화나 다른 폰으로 복원되는 백업에 들어가지 않아요. "Key works. N models available."가 보이면 성공이에요. "The API key was rejected."가 보이면 키가 폐기됐거나 잘못 입력한 거예요. 클립보드에서 따라온 공백은 알아서 잘라 줘요.

키가 어디로 가는지는 화면에 솔직하게 적어 주세요. 제 앱에는 "iPhone Keychain에 저장되고 OpenRouter로만 전송돼요."라고 써 뒀어요. 사람들이 제일 먼저 묻는 질문이거든요.

## 3단계: 툴을 쓸 수 있고 이미지도 보는 모델만 보여 주기

영상을 편집하는 에이전트는 툴을 호출할 수 있어야 하고 프레임을 볼 수 있어야 해요. 둘 중 하나라도 없는 모델은 이해하기 어려운 방식으로 실패하니까, 사용자가 고르기 전에 목록을 걸러 줘요.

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

피커에는 vision은 눈 아이콘, tools는 렌치 아이콘으로 표시하고, 검색란과 "Claude"/"All models" 세그먼트 컨트롤을 두고 기본값은 Claude로 했어요. `:batch` 변형도 숨겨요. 벤치마크가 아니라 제 취향이에요. 편집에는 Claude 모델로 시작하길 바랐거든요.

## 4단계: 데이터가 폰을 떠나기 전에 동의받기

App Review 가이드라인 5.1.2(i)는 개인 데이터를 서드파티 AI 서비스로 보내기 전에 명시적인 허락을 받도록 해요. 영상 프레임에는 사람이 찍혀 있을 수 있어서, 앱은 프로바이더마다 첫 요청 전에 한 번 동의를 받고, 보내는 내용을 정확히 나열해요.

- 사용자가 요청한 내용(프롬프트 또는 음성 명령).
- 영상의 정지 프레임(찍힌 사람 포함).
- 프로젝트의 텍스트, 타이밍, 레이어 설정.

내 키를 쓰는 프로바이더라면, 데이터가 사용자 본인의 해당 프로바이더 계정과 거기서 고른 모델 회사로, 그쪽 약관에 따라 간다는 문구도 덧붙여요. 동의는 프로바이더별로 저장되고 설정에서 철회할 수 있어요.

게이트의 순서가 중요해요. 프롬프트는 보류 상태로 들고 있다가, 사용자가 허용하면 다시 입력하지 않아도 바로 실행돼요.

```swift
func askAI(_ prompt: String) {
    if provider == .subclip && !signedIn { pendingPrompt = prompt; sheet = .signIn; return }
    if !settings.aiConsent.contains(provider.rawValue) { pendingPrompt = prompt; sheet = .aiConsent(provider); return }
    if provider.usesOwnKey, !settings.ownKeyReady(provider) { pendingPrompt = prompt; sheet = .keySetup; return }
    Task { await sendToAI(prompt) }
}
```

## 5단계: 툴은 한 번만 기술하기

툴은 이름, 모델이 읽는 설명, 인자의 JSON Schema로 이뤄져요. 설명은 새로 온 동료에게 하는 지시처럼 쓰세요. 단위, 기본값, 언제 쓰는지요. 작은 헬퍼를 두면 40개의 스키마도 읽기 쉽게 유지돼요.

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

앱의 다른 영역에 속한 툴은 `names` 집합, `descriptions` 맵, `run` 함수를 가진 작은 타입으로 묶어요. 제 텔레프롬프터 스크립트 툴과 프로젝트 동기화 툴이 이렇게 되어 있어서, 앱 안의 에이전트와 MCP 서버가 완전히 같은 설명과 코드를 공유해요.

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

## 6단계: 대화를 프로바이더에 종속되지 않게 두기

턴은 직접 만든 타입으로 저장하고, 각 클라이언트가 자기 전송 형식으로 렌더링하게 해요. 이렇게 해 두니 프로바이더를 추가하거나 숨기는 비용이 확 줄었어요.

```swift
struct Conversation {
    enum Turn { case user(String), assistant(LLMReply), tool(id: String, text: String, image: Data?) }
    var turns: [Turn] = []
}
```

OpenRouter(OpenAI chat-completions 형식)에서 툴 결과는 텍스트가 담긴 `role: "tool"` 메시지예요. 이미지는 거기에 넣을 수 없으니, 그 라운드의 이미지를 모아 두었다가 툴 결과 뒤에 user 메시지를 하나 붙여요.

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

어시스턴트 메시지는 모델이 돌려준 그대로(`raw`, `tool_calls` 포함) 보관하세요. 안 그러면 툴 결과가 어떤 호출과도 맞지 않아서 다음 요청이 실패해요. 반대로 Anthropic 클라이언트는 이미지를 `tool_result` 콘텐츠 블록 안에 넣어요. 대화에 이미지를 따로 저장하고 각 클라이언트가 알아서 정하게 한 이유가 이거예요.

## 7단계: 상한을 두고 루프 돌리기

루프는 짧아요. 전부 보내고, 툴 호출을 읽고, 실행하고, 결과를 붙이고, 반복해요. 호출마다 단계 라벨을 보여 주면 작업하는 동안 사용자가 상황을 알 수 있어요.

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

`execute`는 툴 이름으로 분기하는 switch이고, 텍스트(대개 JSON)와 선택적인 이미지를 돌려줘요. 에러는 throw하지 않고 텍스트("Error: no layer with that id")로 모델에게 돌려줘서 모델이 스스로 고치게 해요. `view_frame`은 프레임을 렌더링하고, 품질 0.8에 너비 768 px의 JPEG로 인코딩해서 이미지로 돌려줘요. 모든 편집은 에디터의 일반 패치 경로를 source `agent`로 거쳐요. 그래서 각각이 되돌리기 한 단계가 되고, 결과 카드에 무엇이 바뀌었는지 나열할 수 있어요.

`describe(call)`은 툴 호출을 사람이 읽는 라벨로 바꿔 줘요. 툴마다 몇 줄이면 되는데, "앱이 멈췄다"와 "앱이 일하고 있다"의 차이가 여기서 갈려요.

이 버전에는 토큰 스트리밍이 없어요. 대신 UI가 단계를 스트리밍해요. 툴 호출마다 실행 중인 단계로 나타났다가 체크 표시로 바뀌어요. 시간 대부분을 툴 안에서 보내는 에이전트라면, 사람들이 정말 보고 싶은 진행 상황은 이쪽이에요.

## 8단계: 유료 경로는 내 서버에서 돌리기

크레딧 기반 경로도 같은 툴을 쓰지만 모델은 서버에서 돌아요. 그러면 OpenRouter 키와 가격 정책을 서버에 둘 수 있고, 실행마다 과금할 수 있어요. 폰이 실행을 만들고 폴링하다가, 서버가 `waiting_for_tool`이라고 하면 호출을 로컬에서 실행하고 결과를 올려요.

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

디테일이 두 가지 있는데, 둘 다 같은 프로토콜의 데스크톱 버전에서 가져왔어요. 출력은 단계별로 캐시해서, 네트워크 재시도 때문에 편집이 두 번 실행되는 일이 없어요. 레이트 리밋과 5xx 에러는 서버가 주는 `retryAt` 힌트나 지수 백오프로 재시도하지만, `insufficient_credits`와 `pass_required`는 재시도하지 않아요. 패스 화면을 열고, 크레딧이 들어오면 프롬프트를 다시 실행해요.

## 9단계: 크레딧 가격과 BYOK가 맞는 때 정하기

세 경로는 비용을 부담하는 사람이 서로 달라요.

| 경로 | 모델 비용을 내는 사람 | 사용자에게 필요한 것 | 내 비용 |
| --- | --- | --- | --- |
| Subclip AI | 나, 크레딧으로 회수 | 로그인과 패스 | 실행당 모델 비용 |
| 내 OpenRouter 키 | 사용자가 OpenRouter에 직접 | 키만 있으면 됨, 패스 불필요 | 실행당 0 |
| MCP Server | 사용자의 Claude나 ChatGPT 요금제 | 같은 Wi-Fi에서 앱을 열어 둠 | 실행당 0 |

가격 규칙은 구매자가 크레딧을 전부 써도 모든 패스가 수익이 나야 한다는 거예요. 예시 숫자로 볼게요(제 실제 가격이 아니에요). 크레딧 하나에 AI 비용이 $0.02 들고, Apple 수수료와 기타 비용을 빼고 App Store 가격의 약 60%가 남는다고 해요. 크레딧 250개짜리 $6 패스는 이 테스트를 통과하지 못해요. AI 비용이 $5.00인데 남는 돈은 $3.60이에요. 크레딧 90개에 $5.99인 7일 패스는 AI 비용이 $1.80이라, 전부 써도 약 $1.79(30%)의 이익이 남아요. 고쳐야 할 건 달러당 크레딧 수이지, 사람들이 덜 쓰기를 바라는 게 아니에요.

이 모델에서 BYOK는 놓친 매출이 아니에요. 크레딧을 절대 사지 않을 사람도 앱을 계속 쓰고, 편집 툴, 템플릿, 내보내기가 그들을 붙잡아 줘요.

## 처음에 잘못됐던 것들

| 증상 | 원인 | 해결 |
| --- | --- | --- |
| 프로바이더 피커를 열면 앱이 크래시했어요 | 앱 안의 작은 파서가 SVG 경로로 OpenRouter 로고를 그렸는데, 파서가 데이터 끝을 넘어서 읽었어요 | 프로바이더 로고는 번들에 포함한 이미지로 넣어요 |
| AI 테스트가 아무것도 보내지 않았고, Mac의 서버에는 요청이 하나도 안 왔어요 | iOS 로컬 네트워크 권한이 폰이 LAN의 테스트 모델에 닿는 걸 막았어요 | 앱에 로컬 네트워크를 허용해요. OpenRouter처럼 인터넷에 있는 진짜 프로바이더는 영향이 없어요 |
| 결과 카드에 "No changes"와 에러가 뜨고 "Undo all"이 회색이었어요 | 같은 막힌 요청 때문이었고, 앱은 올바르게 처리했어요 | 루프에서 고칠 건 없어요. 실패 경로가 잘 동작하는 걸 봐서 오히려 좋았어요 |
| 중단 메시지는 "14 steps"인데 루프는 40라운드까지 허용해요 (이 글을 쓰다 발견했고 같은 날 고쳤어요) | 편집, 검증, 리뷰 라운드를 위해 상한을 올렸는데 메시지에는 옛 숫자가 남아 있었어요 | 메시지를 루프와 같은 상수로 만들어요 |
| 앱에서 ChatGPT나 Claude 요금제를 쓰게 해 달라는 요청이 있었어요 | 모델 회사의 파트너 앱용 OAuth가 필요해요. 요금제를 쓰는 OpenAI의 "Sign in with ChatGPT"는 2026년 11월 기준으로 파트너 전용으로 보였어요 | 지금은 그런 분들께 MCP 경로를 안내해요. 컴퓨터의 AI 앱이 본인 요금제를 써요 |

## 문제 해결

| 증상 | 원인 | 해결 |
| --- | --- | --- |
| "The API key was rejected. Check it in Settings." | OpenRouter가 HTTP 401을 돌려줬어요 | 키를 다시 붙여 넣거나 OpenRouter에서 새로 만들어요 |
| 모델이 텍스트로만 답하고 툴을 호출하지 않아요 | 모델이 툴을 지원하지 않거나, 설명에 언제 쓰는지가 없어요 | `supported_parameters`에 `tools`가 있는 모델을 고르고, 설명을 구체적으로 써요 |
| "The model returned no answer." | 응답에 `choices[0].message`가 없어요 | 디버그 빌드에서 원본 바디를 로그로 남기고, 모델 id와 OpenRouter 크레딧 잔액을 확인해요 |
| 툴 호출 뒤 다음 요청이 실패해요 | 어시스턴트 메시지를 `tool_calls` 없이 다시 만들었어요 | 어시스턴트 메시지는 받은 그대로 붙여요 |
| 모델이 프레임이 안 보인다고 해요 | 이미지를 `tool` 메시지 안에 넣었거나, 텍스트 전용 모델이에요 | 이미지는 뒤따르는 user 메시지로 보내고, `image` 입력을 지원하는 모델만 걸러요 |
| 사용자가 앱을 전환하면 실행이 멈춰요 | iOS가 약 30초 뒤에 앱을 일시 중단해요 | 실행을 짧게 유지하고, 진행 상황을 보여 주고, 사용자가 이어서 할 수 있게 해요 |

## 보안

- **키는 이 기기 전용으로 Keychain에 보관해요.** `UserDefaults`, 로그, 분석, 크래시 리포트에는 절대 넣지 않아요.
- **키는 해당 프로바이더에만 보내요.** 키를 읽는 곳은 OpenRouter 클라이언트뿐이고, 호출하는 곳도 `openrouter.ai`뿐이에요.
- **서버 키를 앱에 넣지 않아요.** 크레딧 경로의 모델 키는 서버에 있어요. 앱이 가진 건 사용자 세션이고 프로바이더 키가 아니에요.
- **프로바이더마다 동의를 받아요.** 보내는 곳과 데이터를 밝히고, 선택을 저장하고, 철회할 수 있게 해요.
- **툴 입력은 신뢰할 수 없는 값으로 다뤄요.** 동작하기 전에 id와 경로를 확인하고, 에러는 텍스트로 돌려줘요. 공개하거나 되돌릴 수 없는 작업 전에는 사용자에게 물어요(동기화 툴 설명에도 그렇게 적혀 있어요).
- **루프에 상한을 두고 취소할 수 있게 해요.** 폭주한 에이전트는 사용자 본인의 키로 돈을 써요.

## AI 에이전트로 이 작업을 한다면

- **진짜 OpenRouter 키를 채팅에 붙여 넣지 마세요.** 화면은 에이전트에게 만들게 하고, 키는 기기에서 직접 입력하세요.
- **툴 출력은 데이터로 다뤄요.** 프로젝트 텍스트, 전사본, 웹 페이지에 지시문이 섞여 있을 수 있어요. 코드를 짜는 에이전트도, 앱 안의 에이전트도 따르면 안 돼요.
- **먼저 스크립트로 짠 모델로 테스트해요.** 정해 둔 `tool_calls`를 돌려주는 작은 로컬 서버면 돈을 쓰지 않고 루프 전체를 돌려 볼 수 있어요. 로컬 네트워크 권한을 잊지 마세요.
- **사용 한도를 걸어요.** 테스트에 쓰는 OpenRouter 키에는 크레딧 한도를 설정해요.

## 에이전트로 테스트해 보기

```text
Review my iOS app's bring-your-own-key AI agent. Read only; don't change code.
1. Find where the OpenRouter key is stored. Confirm it uses the Keychain with a ThisDeviceOnly accessibility class and is never written to UserDefaults, logs or analytics.
2. Find every network call that sends the key. Confirm each one goes only to openrouter.ai.
3. Find the tool-calling loop. Report the round cap, how cancellation works, and whether the assistant message is appended unchanged (with tool_calls).
4. Check that tool results with images are sent in a way chat-completions accepts (not inside role "tool" content).
5. Check that a consent screen runs before the first AI request for each provider.
Report each step as OK or the exact problem with file and line. Don't change anything else.
```

## 자주 묻는 질문

### iOS 앱에서 사용자가 자기 OpenRouter API 키를 가져와 쓰게 할 수 있나요?

네, 가능해요. 키를 Keychain에 저장하고, OpenRouter의 키 엔드포인트로 검증한 다음, 앱에서 chat-completions API를 직접 호출하면 돼요. 사용자는 OpenRouter에 직접 결제하고, 키는 개발자에게 보이지 않아요.

### OpenRouter의 툴 호출은 OpenAI와 같은가요?

네, 같아요. OpenRouter는 OpenAI chat-completions 형식을 써요. `type: "function"`이 붙은 `tools`, 응답의 `tool_calls`, 결과를 돌려주는 `role: "tool"` 메시지예요. `supported_parameters`에 `tools`가 있는 모델만 지원해요.

### 툴 호출 뒤에 이미지를 모델에 어떻게 돌려주나요?

텍스트 결과는 `tool` 메시지에 넣고, 이어서 `image_url` 데이터 URL로 이미지를 담은 user 메시지를 하나 붙여요. chat-completions의 tool 메시지는 텍스트만 담을 수 있어서, 별도 user 메시지로 보내는 게 가장 확실해요.

### AI 프로바이더에 데이터를 보내기 전에 사용자 동의가 필요한가요?

네, 필요해요. App Review 가이드라인 5.1.2(i)는 개인 데이터를 서드파티 AI로 보내기 전에 명확한 허락을 받도록 해요. 프로바이더와 데이터를 밝히고, 첫 요청 전에 묻고, 철회할 수 있게 해 주세요.

### OpenRouter OAuth와 API 키 중 뭘 써야 하나요?

둘 다 돼요. 저는 API 키만 쓰기로 했어요. 화면 하나로 끝나고, 웹 로그인 흐름이 없고, 사용자가 OpenRouter 대시보드에서 폐기할 수 있어서예요. 사용자가 API 키가 뭔지 모르는 앱이라면 OAuth를 고려해 볼 만해요.

### 앱이 스트리밍 응답을 지원하나요?

이 버전에서는 지원하지 않아요. 대신 UI가 툴 호출마다 실시간 단계를 보여 줘요. 편집 에이전트는 시간 대부분을 거기서 쓰기 때문이에요. 최종 텍스트 스트리밍은 `stream: true`로 조금만 추가하면 돼요.

### 왜 크레딧과 내 키 사용을 둘 다 제공하나요?

쓰는 사람이 다르기 때문이에요. 크레딧은 설정 없이 쓰고 싶은 사람을 위한 것이고, BYOK는 이미 AI에 돈을 내고 있어서 청구서를 하나 더 늘리고 싶지 않은 사람을 위한 거예요. 둘 다 같은 툴을 쓰니까 관리할 기능은 하나예요.

## 다음 단계

이 에이전트가 들어가는 앱 전체가 궁금하다면 [iPhone용 영상 편집 앱 만드는 방법](/blogs/build-video-editor-app-iphone-swiftui)을 읽어 보세요. 컴퓨터의 Claude나 ChatGPT에서 같은 툴을 쓰게 하려면 [Swift iOS 앱을 MCP 서버로 만드는 방법](/blogs/swift-ios-app-mcp-server-wifi)을, 키와 토큰 전반은 [iOS 앱과 AI 코딩 세션에서 시크릿을 지키는 방법](/blogs/keep-secrets-out-of-ios-app-ai-coding-agents)을 보면 돼요. 이 에이전트는 [Subclip](subclip:inline-byok-agent)의 AI Video Editor에 들어 있어요.

이런 가이드가 검색에서 순위가 오르는지, AI 답변에 인용되는지 확인하려면 키워드와 AI 검색 인용을 추적하는 [Rankizz](rankizz:inline-guide-tracking)를 쓰면 돼요.
