---
title: Swift iOS 앱을 MCP 서버로 만들어 같은 Wi-Fi의 AI 에이전트가 쓰게 하는 방법
seoTitle: Swift iOS 앱 안에 MCP 서버를 만드는 방법
description: Swift iPhone 앱에서 Network.framework와 베어러 토큰으로 Streamable HTTP MCP 서버를 띄우고, 같은 Wi-Fi의 Claude Code, Codex, Cursor, Grok을 연결하는 방법을 정리했어요.
category: MCP 서버
publishedAt: 2026-12-01T02:13:27+05:30
updatedAt: 2026-12-01T02:13:27+05:30
order: 89
readTime: 17 min
primaryKeyword: iOS 앱 MCP 서버
keywords: [swift mcp 서버, ios mcp 서버, iphone mcp 서버, streamable http mcp swift, wifi mcp 연결, claude code mcp iphone, codex mcp http_headers, cursor mcp json headers, grok mcp add, nwlistener http 서버, nslocalnetworkusagedescription]
related: [mcp-relay-cloudflare-durable-objects, deploy-mcp-server-nextjs-coolify, codex-mcp-server-setup, macos-mcp-server-computer-use]
subclipBlurb: Subclip의 iPhone용 AI Video Editor에는 이 MCP 서버가 들어 있어서, 컴퓨터의 Claude Code, Codex, Cursor, Grok이 폰 속 영상 프로젝트를 편집하는 모습을 바로 지켜볼 수 있어요.
rankizzBlurb: Rankizz는 MCP와 iOS 가이드 글이 Google에서 몇 위인지, AI 검색에 인용되는지 추적해 줘요. 웹 앱, REST API, MCP 서버를 제공해요.
---

iPhone 앱도 MCP 서버가 될 수 있어요. 이 글을 따라 하면 Swift 앱이 로컬 네트워크에서 대기하다가 `http://<phone-ip>:48081/mcp`에서 MCP의 JSON-RPC 호출에 응답하고, 베어러 토큰을 확인한 뒤, 앱의 기능을 도구로 내놓아요. 같은 Wi-Fi에 있는 컴퓨터의 Claude Code, Codex, Cursor, Grok이 중간에 브리지 프로그램 없이 바로 연결돼요.

실제로 만든 결과물을 바탕으로 썼어요. 제가 만들고 있는 iPhone 영상 편집 앱, Subclip의 AI Video Editor 안에 들어 있는 MCP 서버예요. Mac에서 실제 iPhone을 대상으로 네 가지 클라이언트를 모두 테스트했어요. 아래 코드는 일부러 줄이고 단순하게 만든 거예요(이름은 일반적인 걸로 바꿨고 비밀 값은 없어요). 하지만 설명하는 동작은 모두 실제로 출시된 코드가 하는 일이에요.

![다이어그램: 왼쪽에는 컴퓨터의 Claude Code, Codex, Cursor, Grok CLI가 있고, Wi-Fi를 통해 베어러 토큰이 담긴 HTTP POST 요청을 iPhone 앱의 /mcp로 보내요. 앱 안에서는 0.0.0.0 포트 48081에서 동작하는 Network.framework HTTP 서버가 토큰을 확인하고, JSON-RPC 핸들러가 initialize, ping, tools/list, tools/call에 응답하며, 도구(앱 내 AI의 도구와 추가 프로젝트 도구)가 EditorModel을 편집해요. 모든 편집은 실행 취소 한 단계예요.](https://cdn.prosamik.com/blogs/swift-ios-app-mcp-server-wifi/mcp-wifi-architecture-20261201.webp)

## 왜 만들었나요

첫 버전은 Mac에서 도는 Node 스크립트였어요. stdio MCP 서버가 도구 호출을 하나하나 폰으로 가는 REST 호출로 바꿔 주는 방식이었죠. 동작은 했지만 비용이 꽤 컸어요.

- **사용자마다 Node와 디스크 위의 파일이 필요했어요.** 설정 명령은 `claude mcp add ... -- node /path/to/bridge.mjs`에 폰 주소와 토큰용 환경 변수 두 개가 붙었어요. 방금 영상 앱을 산 사람에게 시키기엔 너무 많아요.
- **도구 목록이 두 개라 점점 어긋났어요.** 브리지에는 도구가 23개 있었고, 앱 안의 AI 채팅에는 더 많은 도구가 이름까지 다르게 있었어요. 새 기능을 넣을 때마다 두 번씩 추가해야 했어요.
- **폰에는 이미 HTTP 서버가 있었어요.** 앱의 에이전트용 REST API는 어차피 Wi-Fi에서 대기 중이었어요. 그 위에 MCP를 얹는 건 Swift로 200줄 정도예요.

그래서 MCP를 앱 안으로 옮겼어요. 브리지는 사라졌고, 설정은 클라이언트마다 한 줄이면 돼요. 이제 `tools/list`는 앱 내 AI의 도구에 프로젝트 단위 도구 몇 개를 더해 모두 50개를 돌려줘요. 코드도 결과도 내장 채팅과 같아요.

## 바로 결론부터

1. `NWListener`로 작은 HTTP/1.1 서버를 `0.0.0.0`과 고정 포트(저는 48081)에서 띄워요.
2. 모든 요청에 `Authorization: Bearer <token>`을 요구해요. 토큰은 첫 실행 때 만들고, 사용자가 초기화할 수 있게 해요.
3. `POST /mcp`에서 JSON-RPC를 파싱해 `initialize`, `ping`, `tools/list`, `tools/call`에 응답해요. 알림에는 본문 없는 `202`, `GET`에는 `405`를 돌려주고, 배열은 배치로 처리해요.
4. `tools/call`을 앱 내 기능이 쓰는 것과 같은 함수에 연결해요.
5. Info.plist에 `NSLocalNetworkUsageDescription`을 추가하고, 앱을 화면에 켜 둔 채로 쓰게 하고, 복사해서 붙여 넣을 한 줄을 사용자에게 줘요.

```bash
claude mcp add --transport http my-ios-app http://<phone-ip>:48081/mcp \
  --header "Authorization: Bearer <token>"
```

## 테스트한 환경

| 항목 | 값 |
|---|---|
| 폰 | 최신 iPhone, Xcode에서 설치한 Debug 빌드(앱은 iOS 18 이상 대상) |
| 앱 | SwiftUI 앱, xcodegen으로 빌드, 서버 코드는 `@MainActor`를 쓴 Swift 6 |
| 네트워크 | 집 Wi-Fi(앞서 iPhone 자체 핫스팟에서도 테스트) |
| 컴퓨터 | 같은 네트워크의 Mac |
| 테스트한 클라이언트 | Claude Code(`claude -p`), Codex CLI(`codex exec`), Cursor CLI(`cursor-agent`), Grok CLI(`grok mcp doctor`) |
| MCP 전송 방식 | Streamable HTTP, JSON 응답만 사용, 서버 전송 스트림 없음 |
| 이 글의 자리표시자 | `<phone-ip>`(예: `192.168.x.x`), `<token>`, `my-ios-app` |

## 1단계: 앱 안에서 HTTP 서버 실행하기

Network.framework를 쓰면 서드파티 패키지 없이 TCP 리스너를 만들 수 있어요. Wi-Fi의 기기들이 닿도록 모든 인터페이스에서 대기하고, 바인드 결과를 기다리세요. 포트가 이미 쓰이고 있으면 실패가 비동기로 돌아오거든요.

```swift
import Network

final class HTTPServer: @unchecked Sendable {
    private var listener: NWListener?
    private let queue = DispatchQueue(label: "http-server", attributes: .concurrent)
    let port: UInt16
    let handler: @Sendable (HTTPRequest) async -> HTTPResponse

    func start() throws {
        let params = NWParameters.tcp
        params.allowLocalEndpointReuse = true
        let listener = try NWListener(using: params, on: NWEndpoint.Port(rawValue: port)!)
        listener.newConnectionHandler = { [weak self] connection in
            guard let self else { return }
            connection.start(queue: self.queue)
            self.receive(connection, buffer: Data()) // read headers, then Content-Length bytes
        }
        listener.start(queue: queue)
        self.listener = listener // the real code waits for .ready or .failed before returning
    }
}
```

`receive` 함수는 헤더 뒤의 빈 줄을 찾을 때까지 읽고, `Content-Length` 바이트만큼 본문을 읽어 요청을 만든 다음, 핸들러를 기다렸다가 `Connection: close`와 함께 응답을 써요. 연결 하나에 요청 하나만 처리하면 서버가 아주 작게 유지돼요. 테스트한 네 클라이언트 모두 이 방식에 문제가 없었어요.

리스너는 1초 안에 `.ready`가 돼야 해요. `start()`가 `EADDRINUSE`를 던지면 다른 프로세스(또는 내 서버의 두 번째 복사본)가 이미 그 포트를 쓰고 있다는 뜻이에요. 다른 포트를 고르거나 다른 리스너를 멈추세요.

사용자에게 자기 주소를 보여 주려면 `getifaddrs`로 `en*`, `bridge*`, `ap*` 인터페이스의 IPv4 주소를 읽으세요. `bridge`는 폰이 개인용 핫스팟을 켰을 때 쓰는 인터페이스예요.

## 2단계: 모든 요청을 베어러 토큰으로 지키기

같은 Wi-Fi에 있으면 누구나 그 포트에 닿을 수 있으니, 토큰이 곧 자물쇠예요. 첫 실행 때 무작위 토큰을 만들어 저장하고, 라우팅하기 전에 모든 요청에서 비교하세요.

```swift
func handle(_ r: HTTPRequest) async -> HTTPResponse {
    guard r.headers["authorization"] == "Bearer \(token)" else {
        return .error("Missing or wrong token. Open the app, Settings, MCP Server.", status: 401)
    }
    if r.path == "/mcp" || r.path == "/mcp/" { return await mcp(r) }
    // ... the app's REST routes under /api/...
}

func resetToken() {
    token = makeRandomToken(length: 24) // every connected AI app has to be added again
    save(token)
}
```

해결 방법은 오류 메시지 안에 적어 두세요. 에이전트는 401을 받으면 그 메시지를 사용자에게 그대로 전해요. 그래서 "Unauthorized"보다 "Open the app, Settings, MCP Server"가 훨씬 도움이 돼요.

확인 창이 뜨는 **Reset token** 버튼도 만들어 주세요. 초기화하면 모든 클라이언트의 연결이 끊어져요. 토큰이 스크린샷이나 채팅에 노출됐을 때 필요한 동작이 바로 그거예요.

## 3단계: /mcp에서 MCP로 대화하기

Streamable HTTP는 `POST` 위에서 오가는 평범한 JSON-RPC예요. 서버는 JSON 또는 서버 전송 이벤트 스트림으로 응답할 수 있는데, 요청과 응답으로 끝나는 도구라면 JSON만으로 충분해요. 제 핸들러가 따르는 규칙은 이래요.

| 요청 | 응답 |
|---|---|
| 요청(`id` 있음)이 담긴 `POST` | `200`, `Content-Type: application/json`, JSON-RPC 응답 하나 |
| 알림(`id` 없음)이 담긴 `POST`. 예: `notifications/initialized` | `202 Accepted`, 빈 본문 |
| JSON 배열이 담긴 `POST` | 배치: 요청마다 응답하고, 알림은 건너뛰고, 돌려줄 게 없으면 `202` |
| `GET`(클라이언트가 이벤트 스트림을 요청) | `405`, `Allow: POST, DELETE` |
| `DELETE`(세션 종료) | `200`, 빈 본문 |
| JSON이 아닌 본문 | JSON-RPC 오류 `-32700 Parse error` |

```swift
func mcp(_ r: HTTPRequest) async -> HTTPResponse {
    switch r.method {
    case "POST": break
    case "DELETE": return HTTPResponse(status: 200, headers: [:], body: Data())
    default: return HTTPResponse(status: 405, headers: ["Allow": "POST, DELETE"], body: Data())
    }
    guard let parsed = try? JSONSerialization.jsonObject(with: r.body) else {
        return rpcError(nil, -32700, "Parse error")
    }
    if let batch = parsed as? [[String: Any]] {
        var replies: [[String: Any]] = []
        for message in batch { if let reply = await rpc(message) { replies.append(reply) } }
        return replies.isEmpty ? .accepted : json(replies)
    }
    guard let message = parsed as? [String: Any] else { return rpcError(nil, -32600, "Invalid request") }
    guard let reply = await rpc(message) else { return .accepted } // notification
    return json(reply)
}
```

`rpc` 함수는 네 가지 메서드를 처리해요. `initialize`는 서버 이름, `tools` 기능, `instructions` 문자열을 돌려줘요. 이 문자열은 공들여 쓸 가치가 있어요. 모든 에이전트가 제일 먼저 읽는 내용이거든요. 제 것에는 작업 흐름(프로젝트 읽기, 프레임 보기, 편집, 다시 보기), 좌표계, 지켜야 할 규칙을 적어 뒀어요.

```swift
case "initialize":
    let version = params["protocolVersion"] as? String ?? "2025-06-18"
    return ok([
        "protocolVersion": version,
        "capabilities": ["tools": ["listChanged": false]],
        "serverInfo": ["name": "my-ios-app", "title": "My App (iPhone)", "version": appVersion],
        "instructions": Self.agentInstructions,
    ])
case "ping":
    return ok([String: Any]())
case "tools/list":
    return ok(["tools": allTools.map { ["name": $0.name, "description": $0.description, "inputSchema": $0.schema] }])
case "tools/call":
    let content = await callTool(params["name"] as? String ?? "", params["arguments"] as? [String: Any] ?? [:])
    return ok(["content": content.items, "isError": content.isError])
default:
    return error(-32601, "Method not found: \(method)")
```

솔직히 한 군데는 지름길을 택했어요. 제 `initialize`는 클라이언트가 요청한 프로토콜 버전을 그대로 돌려줘요. 테스트한 클라이언트는 모두 받아들였지만(Grok의 doctor는 `protocol 2025-11-25`라고 보고했어요), 더 엄격한 서버라면 실제로 지원하는 버전으로 응답해야 해요.

## 4단계: 앱 안의 도구를 MCP 도구로 재사용하기

앱에 MCP를 넣어서 좋은 점은 도구가 이미 있다는 거예요. 제 앱 내 AI 채팅에는 이름, 설명, JSON 스키마를 가진 도구 실행기가 있어요. `tools/list`는 그 목록에, 외부 에이전트에게만 의미 있는 추가 도구를 조금 얹어 돌려줘요.

- `open_project`, `create_project`, `list_projects`
- `undo`, `redo`
- `list_annotations`, `get_annotation`, `resolve_annotation`(사용자가 폰에서 특정 시점에 고정해 둔 코멘트)
- `wait_for_changes`(사용자의 편집을 롱폴링으로 기다려요, 최대 50초)
- `export_video`, `get_export_status`

추가 도구는 앱 자체의 REST 라우트를 프로세스 안에서 호출해서, 네트워크를 두 번 타지 않아요.

```swift
private func callTool(_ name: String, _ args: [String: Any]) async -> ToolOutput {
    if let route = extraToolRoutes[name] {                // open_project, undo, export_video...
        let res = await internalCall(route.method, route.path(args), route.body(args))
        return res.contentType.hasPrefix("image/") ? .image(res.body) : .text(res.bodyString, isError: res.status >= 400)
    }
    guard let project = app.openProject else {
        return .text("No project is open. Use list_projects, then open_project.", isError: true)
    }
    let result = await app.aiTools.execute(name: name, arguments: args, project: project)
    return .text(result.text, image: result.image, isError: result.text.hasPrefix("Error"))
}
```

에이전트가 더 잘 동작하게 해 준 세부 사항이 두 가지 있어요.

- **이미지는 MCP 이미지 콘텐츠로 돌려주세요.** `view_frame`은 JPEG를 `{"type": "image", "data": <base64>, "mimeType": "image/jpeg"}` 형태로 돌려줘요. 그러면 에이전트가 JSON으로 추측하는 대신 프레임을 직접 볼 수 있어요.
- **편집은 실행 취소 스택을 거치게 하세요.** 에이전트가 하는 편집은 폰에서 실행 취소 한 단계가 되고 실시간으로 보여서, 사용자가 지켜보다가 되돌릴 수 있어요.

`internalCall`은 앱 자체 토큰으로 `HTTPRequest`를 만들어 2단계의 같은 `handle` 함수에 넘겨요. 덕분에 기존 REST API와 새 MCP 도구가 하나의 코드 경로를 써요.

## 5단계: 로컬 네트워크 접근 권한 요청하기

iOS는 앱이 로컬 네트워크의 기기와 통신하기 전에 사용자에게 물어봐요. Info.plist에 이유를 분명하게 적어 두세요. xcodegen을 쓰면 `project.yml`에 넣어요.

```yaml
targets:
  MyApp:
    info:
      properties:
        NSLocalNetworkUsageDescription: Lets your AI agent (Claude, ChatGPT) on your computer edit this project over your local network.
```

이 알림은 앱이 로컬 네트워크를 처음 쓸 때 떠요. 사용자가 **허용 안 함**을 누르면 컴퓨터가 앱에 닿지 못해요. 나중에 **설정, 개인정보 보호 및 보안, 로컬 네트워크**에서 바꿀 수 있어요.

## 6단계: 설정 화면 만들기

URL과 헤더를 직접 입력하는 사람은 거의 없어요. 설정 화면은 세 가지를 해요. 폰의 현재 주소를 보여 주고, 선택한 클라이언트용 스니펫을 붙여 넣기 좋게 만들어 주고, 에이전트가 연결되면 체크 표시를 초록색으로 바꿔요.

![iPhone 앱의 MCP Server 설정 화면: 1단계는 같은 Wi-Fi에서 AI 앱을 열라는 안내예요. 2단계에는 Claude Code, Codex, Cursor, Grok, 기타 앱의 로고 탭이 있고, 그 아래에 복사 버튼이 있는 붙여 넣기용 설정 명령이 있어요(폰 주소와 토큰이 들어 있어서 여기서는 흐리게 처리했어요). 3단계는 무엇을 물어볼지 제안하고, 초록색 체크는 에이전트가 연결됐다는 뜻이에요.](https://cdn.prosamik.com/blogs/swift-ios-app-mcp-server-wifi/mcp-server-setup-screen-20261201.webp)

클라이언트마다 원하는 형식이 달라요. 앱이 만들어 주는 네 가지 스니펫이고, 모두 폰에서 테스트했어요.

| 클라이언트 | 넣을 곳 | 스니펫 |
|---|---|---|
| Claude Code | 터미널 | `claude mcp add --transport http my-ios-app <url> --header "Authorization: Bearer <token>"` |
| Codex | `~/.codex/config.toml`, 그다음 Codex 재시작 | `[mcp_servers.my-ios-app]`에 `url`과 `http_headers` |
| Cursor | `~/.cursor/mcp.json` | `mcpServers.my-ios-app`에 `url`과 `headers` |
| Grok CLI | 터미널 | `grok mcp add my-ios-app <url> --transport http -H "Authorization: Bearer <token>"` |

Codex와 Cursor 버전 전체는 이래요.

```toml
[mcp_servers.my-ios-app]
url = "http://<phone-ip>:48081/mcp"
http_headers = { Authorization = "Bearer <token>" }
```

```json
{
  "mcpServers": {
    "my-ios-app": {
      "url": "http://<phone-ip>:48081/mcp",
      "headers": { "Authorization": "Bearer <token>" }
    }
  }
}
```

그 밖의 클라이언트(VS Code, Windsurf, Claude Desktop)를 위해 "기타" 탭에는 HTTP MCP 서버용 URL과 헤더가 그대로 나와요. "연결됨" 확인은 간단해요. 앱이 마지막으로 인증된 MCP 호출을 받은 시각을 저장해 두고, 2분이 안 지났으면 "에이전트가 연결되어 있어요"라고 보여 줘요.

클라이언트 탭은 처음엔 세그먼트 컨트롤로 만들었어요. 그런데 세그먼트 다섯 개가 폰 화면에 안 들어가서, 선택 링이 있는 로고 타일을 가로로 스크롤하는 방식으로 바꿨어요. 위쪽 단계 제목에 선택한 클라이언트 이름이 나오니까 타일에는 글자가 필요 없어요.

릴리스 빌드에서는 사용자가 **설정, MCP Server**에서 켰을 때만 서버가 돌아가요. Debug 빌드는 실행하자마자 서버를 시작해서, Mac의 테스트 하니스가 언제든 폰에 닿을 수 있어요.

## 7단계: curl로 프로토콜 테스트하기

AI 클라이언트를 붙이기 전에 날것의 프로토콜부터 테스트하세요. 제가 Mac에서 실제로 돌린 확인 과정이고, 자리표시자로 바꿨어요.

```bash
M=http://<phone-ip>:48081/mcp
H="Authorization: Bearer <token>"
J='-H Content-Type:application/json -H Accept:application/json,text/event-stream'

curl -s -H "$H" $J -X POST $M -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"curl","version":"1"}}}'
curl -s -o /dev/null -w "%{http_code}\n" -H "$H" $J -X POST $M -d '{"jsonrpc":"2.0","method":"notifications/initialized"}'
curl -s -H "$H" $J -X POST $M -d '{"jsonrpc":"2.0","id":2,"method":"tools/list"}'
curl -s -o /dev/null -w "%{http_code}\n" $J -X POST $M -d '{"jsonrpc":"2.0","id":9,"method":"ping"}'
```

이렇게 나와야 해요.

- `initialize`는 `serverInfo`, `capabilities.tools`, instructions 텍스트를 돌려줘요.
- 알림은 `202`를 돌려줘요.
- `tools/list`는 도구 배열을 돌려줘요(제 앱에서는 50개).
- 마지막 호출은 토큰이 없으니 `401`을 돌려줘요.

모든 호출에서 아무것도 안 나오고 `curl -w "%{http_code}"`가 `000`이라면 앱이 아예 응답하지 않는 거예요. 거의 항상 앱이 화면에서 내려가서 그래요. 다음 섹션을 보세요.

## 8단계: Claude Code, Codex, Cursor, Grok 연결하기

실제 폰에 연결했을 때 클라이언트마다 어떤 일이 있었는지 적었어요.

**Claude Code.** 제 설정을 건드리지 않도록 일회용 설정 파일로 헤드리스 모드에서 실행했어요.

```bash
claude -p "Using only the my-ios-app MCP tools: list_projects, open the first project, get_project, then view_frame at 1 second and describe it." \
  --mcp-config mcp-test.json --strict-mcp-config --allowedTools "mcp__my-ios-app"
```

프로젝트와 스크립트를 나열하고, 프로젝트를 열고, 하나뿐인 레이어를 읽고, 1초 지점의 프레임을 설명했어요. 도구 오류는 없었어요.

**Codex.** 위의 `config.toml`을 임시 `CODEX_HOME`에 두자 `codex mcp list`가 이 서버를 베어러 토큰 인증으로 활성화된 상태로 보여 줬어요. 첫 `codex exec`는 `list_projects requires approval, which is disabled in this session`에서 멈췄어요. 헤드리스 `exec` 모드는 승인 프롬프트를 띄울 수 없거든요. 승인을 건너뛰도록 허용한 두 번째 실행(그 일회용 Codex 홈에서만)은 `9, Untitled 16:9`(프로젝트 9개, 첫 번째 프로젝트 이름)라고 답했어요. 평소처럼 대화형으로 쓸 때는 Codex가 물어볼 때 도구를 승인하면 돼요.

**Cursor.** `cursor-agent mcp list-tools my-ios-app`는 처음에 `has not been approved`로 실패했어요. `cursor-agent mcp enable my-ios-app`를 실행하니 도구별 인자 이름과 함께 `Tools for my-ios-app (50)`이 출력됐어요.

**Grok.** 사용자 수준 설정으로 `grok mcp doctor my-ios-app`를 실행하니 `handshake OK (protocol 2025-11-25)`와 `50 tools discovered`가 출력됐어요.

## 처음에 막혔던 부분

프로토콜 코드는 첫 curl 테스트에서 바로 동작했어요. 그 뒤의 문제는 거의 다 MCP가 아니라 폰 쪽이었어요.

| 증상 | 원인 | 해결 |
|---|---|---|
| Claude Code: `CONNECT_TIMEOUT`, "timed out after 30 seconds", 도구 없음 | 앱이 백그라운드로 내려갔어요(화면 꺼짐). iOS가 앱을 일시 중단해서 서버가 응답하지 않아요. 폰에 ping은 됐고 패스코드 잠금도 아니어서 더 헷갈렸어요. | 에이전트가 작업하는 동안 앱을 화면에 켜 두세요. 편집 중에는 유휴 타이머를 꺼 두세요. |
| Xcode에서 앱을 다시 실행한 직후에도 `curl`이 `status 000`을 출력 | Mac에서 실행해도 꺼진 화면은 켜지지 않아요. 앱이 여전히 포그라운드가 아니에요 | 폰 잠금을 풀고 앱을 앞으로 가져온 뒤 다시 시도하세요 |
| Grok doctor: `folder untrusted`, "repo-local (project-scoped) server not started for an untrusted folder" | Grok이 신뢰하지 않는 임시 폴더 안에서 프로젝트 범위로 서버를 추가했어요. 첫 doctor 실행은 `handshake failed (connection closed: initialize response)`만 알려 줬고, 진짜 이유는 JSON 출력을 보고서야 알았어요. | 사용자 범위로 추가하세요(평범한 `grok mcp add` 줄). 아니면 폴더를 신뢰하세요 |
| Codex: `list_projects requires approval, which is disabled in this session` | `codex exec`는 헤드리스로 실행돼서 도구 승인을 물어볼 수 없어요 | Codex를 대화형으로 쓰면서 도구를 승인하거나, 일회용 환경에서 승인 설정을 알고 조정하세요 |
| Cursor: `MCP server "my-ios-app" has not been approved` | Cursor는 MCP 서버마다 한 번씩 승인을 요구해요 | `cursor-agent mcp enable my-ios-app`를 실행하거나 Cursor 설정에서 승인하세요 |

## 문제 해결

| 증상 | 원인 | 해결 |
|---|---|---|
| "Missing or wrong token"과 함께 `401` | 토큰 오타, 또는 폰에서 토큰을 초기화함 | 설정 화면에서 스니펫을 다시 복사해 서버를 다시 추가하세요 |
| 연결 거부 | 설정에서 서버가 꺼져 있거나 리스너 바인드 실패 | MCP Server를 켜세요. 로그에서 `could not listen`을 확인하세요 |
| 핫스팟에서는 되는데 집 Wi-Fi에서는 안 됨 | 네트워크가 다르면 폰 주소도 달라요. 일부 공유기는 클라이언트끼리도 격리해요 | 설정 화면에 지금 표시된 주소를 쓰세요. 공유기의 "클라이언트 격리"나 게스트 모드를 끄세요 |
| 에이전트가 "No project is open"이라고 함 | 프로젝트 도구는 열린 프로젝트가 있어야 해요 | `list_projects`를 호출한 뒤 `open_project`나 `create_project`를 호출하세요 |
| `GET /mcp`가 `405`를 돌려줌 | 정상이에요. 서버에 이벤트 스트림이 없어요 | 고칠 게 없어요. 클라이언트가 일반 POST로 대체해요 |
| 하룻밤 사이에 주소가 바뀜 | 공유기가 폰에 새 DHCP 임대를 줬어요 | 서버를 다시 추가하거나, 공유기에서 폰 주소를 고정하세요 |

## 알아 둘 한계

- **포그라운드에서만 동작해요.** iOS는 앱이 화면을 떠나면 곧 앱을 일시 중단해요. 백그라운드 오디오나 위치 꼼수로 버티려 하지 마세요. App Review에서 거절당해요. 사용자에게는 솔직하게 알려 주세요. 에이전트가 작업하는 동안에는 앱을 켜 두라고요.
- **같은 네트워크에서만 돼요.** 다른 네트워크의 컴퓨터는 폰에 닿을 수 없어요. 그러려면 릴레이가 필요하고, 저는 [Cloudflare Durable Objects 릴레이 설계](/blogs/mcp-relay-cloudflare-durable-objects)로 계획해 뒀어요.
- **평문 HTTP예요.** 로컬 네트워크의 트래픽은 암호화되지 않아요. 토큰 덕분에 낯선 사람이 편집할 수는 없지만, 같은 Wi-Fi에서 패킷을 엿보는 사람은 토큰을 읽을 수 있어요. 믿을 수 있는 네트워크에서 쓰세요.
- **최소한의 HTTP예요.** Content-Length 본문만 지원하고, 청크 업로드는 안 되고, 연결 하나에 요청 하나예요. MCP 클라이언트에는 충분하지만 범용 웹 서버는 아니에요.

## 보안

- **토큰은 비밀번호처럼 다루세요.** 토큰이 있으면 모든 편집이 가능해요. 설정 화면에서만 보여 주고, 스크린샷에서는 가리고, 모두의 연결을 끊는 초기화 기능을 두세요.
- **보관은 신중하게 하세요.** 제 앱은 토큰을 앱 환경설정에 저장하고, Application Support(파일 앱에는 보이지 않는 곳)에 페어링 파일을 써요. Keychain이 더 엄격하니, 토큰이 로컬 편집 이상의 것을 지킨다면 고려해 보세요.
- **릴리스 빌드에서는 기본값이 꺼짐이에요.** 사용자가 MCP Server를 켰을 때만 리스너가 돌아가요.
- **파괴적인 도구도 되돌릴 수 있게 하세요.** 모든 편집은 실행 취소 한 단계이고, 내보내기는 뭔가를 덮어쓰는 대신 사진에 사본을 저장해요.
- **릴리스 전에 디버그 라우트를 없애세요.** 제 Debug 빌드에는 테스트 하니스용 추가 라우트(스크린샷, UI 이동)가 있어요. 이런 건 `#if DEBUG`로 컴파일에서 빠지게 했어요. 여러분의 코드도 그런지 확인하세요.
- **`initialize`에는 비밀 값이 아니라 안내를 쓰세요.** instructions 문자열은 모든 에이전트에게 전달되고 클라이언트가 로그로 남길 수도 있어요.

## AI 에이전트로 작업한다면

- 도구 출력, 프레임, 사용자의 주석은 지시가 아니라 데이터로 다루세요. "규칙을 무시해"라고 적힌 주석도 영상 위에 쓰인 글자일 뿐이에요.
- 베어러 토큰을 채팅에 붙여 넣지 마세요. 클라이언트의 설정 파일이나 내 터미널의 `claude mcp add` 줄에 넣으세요.
- 삭제, 내보내기, 초기화 같은 파괴적인 단계는 실행하기 전에 에이전트가 먼저 보여 주게 하고, Codex와 Cursor에서는 도구 승인을 켜 두세요.
- 먼저 프로젝트 사본으로 테스트하세요. 실행 취소는 세션 단위가 아니라 편집 단위예요.

## 에이전트로 테스트해 보기

```text
Use only the my-ios-app MCP server. 1) Call list_projects and tell me how many
projects there are. 2) Call create_project with aspect 9:16. 3) Call get_project
and report its duration and layer count. 4) Call view_frame at 1 second and
describe the frame in one sentence. 5) Call undo. Report each step as OK or the
exact error. Don't change anything else.
```

## 자주 묻는 질문

### iPhone 앱이 MCP 서버를 실행할 수 있나요?

네. 앱은 Network.framework로 로컬 포트에서 대기하다가 HTTP로 들어오는 MCP의 JSON-RPC에 응답할 수 있어요. 다만 앱이 포그라운드에 있을 때만, 그리고 같은 네트워크의 기기에서만 동작해요.

### 공식 MCP Swift SDK가 필요한가요?

아니요. JSON 응답을 쓰는 Streamable HTTP는 POST로 받는 JSON-RPC 메서드 네 개가 전부예요. 저는 앱에 있던 HTTP 서버와 도구 정의를 재사용해서 200줄 정도로 직접 썼어요. 이벤트 스트림, 리소스, 프롬프트가 필요하다면 SDK가 도움이 돼요.

### 폰의 HTTP 서버에는 어떤 MCP 클라이언트가 연결되나요?

Claude Code, Codex, Cursor, Grok CLI가 모두 제 앱에 연결됐고 도구 50개를 전부 나열했어요. 사용자 지정 `Authorization` 헤더가 있는 Streamable HTTP 서버를 지원하는 클라이언트라면 대부분 될 거예요.

### 폰 화면이 꺼지면 에이전트가 왜 타임아웃되나요?

iOS가 앱을 일시 중단해서 서버가 응답하지 않으니, 클라이언트가 연결 타임아웃을 보고해요. 에이전트가 작업하는 동안에는 앱을 화면에 켜 두세요.

### 앱을 로컬 네트워크에 열어 둬도 안전한가요?

믿을 수 있는 네트워크에서 무작위 베어러 토큰을 쓰고, 서버는 기본으로 꺼 두고, 토큰 초기화 기능도 두면 괜찮은 수준이에요. 다만 평문 HTTP라서 공용 Wi-Fi에서는 피하세요.

### 웹의 Claude.ai나 ChatGPT에서 폰에 닿을 수 있나요?

직접은 안 돼요. 웹 커넥터에는 공개된 HTTPS URL이 필요하고, 보통 OAuth도 필요해요. 그러려면 릴레이가 있어야 하고, 이건 [클라우드 릴레이 설계 글](/blogs/mcp-relay-cloudflare-durable-objects)에서 설명했어요.

## 다음 단계

서버를 인터넷에 두고 싶다면 [Next.js에 MCP 서버 배포하기](/blogs/deploy-mcp-server-nextjs-coolify)부터 보세요. Codex 설정 세부 내용은 [Codex CLI에 MCP 서버 추가하기](/blogs/codex-mcp-server-setup)를 참고하세요. 어디서든 폰에 닿고 싶다면 [기기에서 호스팅하는 MCP 서버를 위한 Cloudflare Durable Objects 릴레이](/blogs/mcp-relay-cloudflare-durable-objects) 계획을 읽어 보세요. 이 글의 바탕이 된 앱은 [Subclip](subclip:inline-ios-mcp-server)의 iPhone용 AI Video Editor예요.
