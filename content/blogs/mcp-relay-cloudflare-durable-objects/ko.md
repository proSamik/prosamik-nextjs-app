---
title: Cloudflare Durable Objects로 기기 안의 MCP 서버용 클라우드 릴레이 설계하기
seoTitle: Cloudflare Durable Objects로 MCP 릴레이 설계하는 법
description: 폰 앱 안의 MCP 서버에 어디서든 접속하기 위한 설계안이에요. 기기마다 Durable Object 하나, 아웃바운드 WebSocket, Claude와 ChatGPT용 OAuth 2.1을 다뤄요.
category: MCP 서버
publishedAt: 2026-12-01T02:11:55+05:30
updatedAt: 2026-12-01T02:11:55+05:30
order: 90
readTime: 15 min
primaryKeyword: mcp 릴레이 durable objects
keywords: [mcp 릴레이, cloudflare durable objects mcp, 원격 mcp 서버, websocket hibernation durable object, mcp oauth 2.1, chatgpt mcp 커넥터, claude 커스텀 커넥터, iphone mcp 외부 접속, 기기 websocket 릴레이]
related: [swift-ios-app-mcp-server-wifi, deploy-mcp-server-nextjs-coolify, run-claude-code-remotely-mcp-cloudflare-tunnel, ai-agent-control-cloudflare-wrangler]
subclipBlurb: Subclip의 AI Video Editor는 이미 Wi-Fi 안에서 MCP를 제공해요. 이 릴레이는 Claude나 ChatGPT가 어디서든 폰의 프로젝트를 편집하게 해 줄 계획이에요.
rankizzBlurb: Rankizz는 이런 아키텍처·MCP 가이드가 Google 순위에 오르는지, AI 검색에 인용되는지 추적해 줘요. 웹 앱, REST API, MCP 서버를 제공해요.
---

Claude, ChatGPT, Codex가 폰 앱 안에서 돌아가는 MCP 서버에 어디서든 접속하게 하려면 클라우드에 릴레이를 두면 돼요. 각 기기가 Cloudflare Worker로 아웃바운드 WebSocket을 열고, 기기마다 Durable Object 하나가 그 소켓을 붙들고 있어요. 에이전트는 평범한 HTTPS MCP 엔드포인트를 호출하고, Worker가 이걸 알맞은 기기로 전달해요. 폰이 인터넷에서 연결을 기다리는 일은 없어요.

**이 글은 계획이지, 이미 출시한 시스템이 아니에요.** [iPhone 앱 안의 로컬 Wi-Fi MCP 서버](/blogs/swift-ios-app-mcp-server-wifi)를 만든 뒤에 Subclip의 AI Video Editor용으로 쓴 설계예요. 로컬 서버는 만들어서 클라이언트 네 개로 테스트까지 마쳤어요. 하지만 이 글의 릴레이는 아직 하나도 배포하지 않았고, 코드 블록은 전부 스케치예요. 일부만 뽑은 테스트 안 한 코드이고, 이름도 일반적인 걸로 바꿨어요. 실제로 만들고 나서 달라진 점은 이 글에 다시 반영할게요.

![다이어그램: 맨 위에 AI 에이전트 네 종류(OAuth 2.1을 쓰는 Claude, claude.ai, ChatGPT 커넥터와 개인 토큰을 쓰는 Claude Code, Codex, Cursor, 스크립트)가 있고, MCP Streamable HTTP로 Cloudflare Worker를 호출해요. Worker는 인증 서버에서 토큰을 검증하고 요금제를 확인한 뒤, 기기(iPhone, iPad, Mac)마다 하나씩 있는 DeviceRelay Durable Object로 보내요. 대상은 사용자와 기기를 합친 idFromName으로 찾아요. 각 Durable Object는 기기가 아웃바운드로 연 하이버네이션 WebSocket을 붙들고 있어요. 기기는 바깥으로만 연결해요.](https://cdn.prosamik.com/blogs/mcp-relay-cloudflare-durable-objects/relay-architecture-20261201.webp)

## 왜 릴레이가 필요할까

로컬 서버는 `http://<phone-ip>:48081/mcp`로 응답해요. 같은 Wi-Fi 안의 컴퓨터가 아니라면, 이 주소에는 세 가지 문제가 있어요.

- **웹 에이전트는 접속할 수 없어요.** Claude의 커스텀 커넥터와 ChatGPT의 커넥터는 클라우드에서 돌아가서 공개 HTTPS URL이 필요하고, 실제로는 OAuth 흐름도 필요해요.
- **폰은 인터넷에서 들어오는 연결을 받을 수 없어요.** 집 공유기와 통신사 NAT 뒤에 있고 주소도 바뀌어요. 남의 공유기 포트를 열어 달라고 하는 건 제품이 아니에요.
- **로컬 토큰은 전부 아니면 전무예요.** 폰 하나에 토큰이 하나뿐이고, 어떤 앱이 쓰는지 기록도 없어요. 폐기하면 모든 클라이언트가 같이 끊겨요.

릴레이는 이 셋을 한꺼번에 풀어 줘요. 기기는 밖으로 연결하고, 에이전트는 안으로 들어오고, 릴레이가 둘을 이어 줘요. 인증도 커넥터마다 제대로 할 수 있고요.

## 빠른 답

1. `mcp.example.com` 같은 도메인에서 Cloudflare Worker를 돌려요. MCP용 OAuth 리소스 서버 역할을 해요.
2. 기기마다 `idFromName("<userId>:<deviceId>")`로 Durable Object를 하나 만들어요. 하이버네이션 API로 소켓을 붙들고 있어서, 놀고 있는 소켓은 비용이 거의 들지 않아요.
3. 앱이 열려 있는 동안 기기는 인증 서버에서 수명이 짧은 서명 티켓을 받아 `wss://mcp.example.com/devices/connect?ticket=...`로 연결해요.
4. 에이전트가 `tools/call`을 보내면 Worker가 토큰과 요금제를 확인하고, Durable Object가 JSON-RPC 메시지를 소켓으로 기기에 전달해요. 기기가 같은 `id`로 답하면 에이전트의 요청을 마무리해요.
5. Claude와 ChatGPT 커넥터에는 OAuth 2.1을, CLI에는 개인 토큰을 쓰고, 기기가 오프라인일 때는 알기 쉬운 오류 메시지를 보여 줘요.

## 현재 상태: 있는 것과 계획 중인 것

| 부분 | 상태 |
|---|---|
| iPhone 앱 안의 MCP 서버(Streamable HTTP, 도구 50개, Bearer 토큰) | 완료. Wi-Fi에서 Claude Code, Codex, Cursor, Grok으로 테스트함 |
| 클라이언트별 설정 안내와 토큰 재설정이 있는 설정 화면 | 완료 |
| 기존 계정 시스템으로 기기 로그인 | 완료(이메일 코드. Apple과 Google은 진행 중) |
| Worker, DeviceRelay Durable Object, 기기 티켓 | 계획(2단계) |
| 개인 커넥터 토큰과 이를 관리하는 계정 페이지 | 계획(2단계) |
| OAuth 2.1 인가 서버, 동의 화면, Claude와 ChatGPT 테스트 | 계획(3단계) |
| 데스크톱 에디터의 릴레이 합류 | 계획(4단계) |

## 왜 기기마다 Durable Object 하나일까

Durable Object는 자체 스토리지를 가진 싱글 스레드 객체이고, Cloudflare가 한 곳에 배치해요. 같은 이름으로 오는 요청은 항상 같은 인스턴스에 도착해요. 이 성질이 기기 하나의 모습과 딱 맞아요.

- **라이브 소켓은 하나, 위치도 한 곳이에요.** 한 기기에 대한 호출이 전부 한 객체를 거치니까 순서가 보장되고 다른 것과 분리돼요. 사용자끼리 공유하는 상태도 없어요.
- **여러 기기도 따로 관리돼요.** iPhone, iPad, Mac을 가진 사용자는 객체 세 개, 기기 목록에도 항목 세 개가 생겨요.
- **하이버네이션 덕에 유휴 비용이 낮아요.** WebSocket 하이버네이션 API를 쓰면 소켓은 열어 둔 채 Cloudflare가 객체를 메모리에서 내릴 수 있고, 메시지가 오면 다시 깨워요.
- **스토리지가 내장돼 있어요.** SQLite 기반 스토리지에 마지막 접속 시각, 현재 프로젝트, 계정 페이지용 짧은 호출 로그를 남길 수 있어요.

Subclip의 클라우드 렌더링 서비스에서 이미 SQLite 스토리지를 쓰는 Durable Objects를 돌리고 있어서, 배포와 모니터링도 낯설지 않을 거예요. 누가 접속할 수 있는지에 대한 기준 데이터는 메인 서버의 Postgres에 그대로 두고, Durable Object는 라이브 상태만 가져요.

## 1단계: 수명이 짧은 티켓으로 기기 연결하기

기기는 오래 가는 세션을 릴레이에 그대로 보내지 않아요. 티켓과 맞바꿔요.

![다이어그램: 계획 중인 연결 순서. 1, iPhone 앱이 로그인한 상태에서 인증 서버의 device-ticket 엔드포인트로 POST해요. 2, 유효 시간 5분짜리 서명 티켓을 받아요. 3, 티켓을 들고 Worker로 WebSocket을 열어요. 4, Worker가 티켓을 검증하고 소켓을 그 기기의 Durable Object에 넘겨요. 5, 기기가 온라인이 되고 20초마다 하트비트를 보내요. 6, AI 에이전트가 Bearer 토큰과 함께 Worker로 tools/call을 보내요. 7, Worker가 토큰과 요금제를 확인하고 Durable Object로 전달해요. 8, Durable Object가 JSON-RPC 메시지를 기기로 보내요. 9, 기기가 편집을 마치고 같은 id로 답해요. 10, Durable Object가 대기 중이던 호출을 마무리해요. 11, Worker가 JSON-RPC 결과를 에이전트에 돌려줘요.](https://cdn.prosamik.com/blogs/mcp-relay-cloudflare-durable-objects/relay-connect-sequence-20261201.webp)

1. 앱은 평소처럼 로그인하고, 기기 행(이름, 플랫폼, 앱 버전, 온라인 MCP 켜짐 여부)을 갱신해요.
2. 사용자가 온라인 MCP를 켜면 앱이 인증 서버의 `POST /api/mcp/device-ticket`을 호출해요. 응답은 인증 서버와 Worker가 함께 쓰는 키로 서명한 티켓이고, `userId`, `deviceId`, 요금제 권한, 5분 뒤 만료 시각이 들어 있어요.
3. 앱이 `wss://mcp.example.com/devices/connect?ticket=...`를 열어요.
4. Worker가 서명과 만료를 검증한 다음 업그레이드 요청을 그 기기의 Durable Object에 넘기고, Durable Object는 기기를 온라인으로 표시해요.
5. 앱은 20초마다 하트비트를 보내요. 소켓이 닫히면 기기는 오프라인이에요.

**스케치(미구현, 미테스트):** Web Crypto로 하는 Worker의 티켓 검증이에요.

```ts
async function verifyTicket(ticket: string, keyB64: string) {
  const [payloadB64, sigB64] = ticket.split(".");
  const key = await crypto.subtle.importKey(
    "raw", b64decode(keyB64), { name: "HMAC", hash: "SHA-256" }, false, ["verify"],
  );
  const ok = await crypto.subtle.verify("HMAC", key, b64decode(sigB64), new TextEncoder().encode(payloadB64));
  if (!ok) return null;
  const payload = JSON.parse(new TextDecoder().decode(b64decode(payloadB64)));
  return payload.exp > Date.now() / 1000 ? payload as { userId: string; deviceId: string } : null;
}
```

서명 키는 Worker의 시크릿 저장소(`wrangler secret put MY_TICKET_KEY`)와 인증 서버의 런타임 시크릿에 보관해요. 저장소나 앱에는 절대 넣지 마세요.

## 2단계: Worker에서 라우팅하기

Worker가 할 일은 두 가지예요. 기기 소켓을 받는 일, 에이전트 호출을 받는 일이에요. 둘 다 결국 같은 Durable Object에 도착해요.

**스케치(미구현, 미테스트):**

```ts
export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);

    if (url.pathname === "/devices/connect") {
      const t = await verifyTicket(url.searchParams.get("ticket") ?? "", env.MY_TICKET_KEY);
      if (!t || req.headers.get("Upgrade") !== "websocket") return new Response("Unauthorized", { status: 401 });
      return relayFor(env, t.userId, t.deviceId).fetch(req);
    }

    if (url.pathname === "/mcp" || url.pathname.startsWith("/d/")) {
      const auth = await checkAgentToken(req, env);           // OAuth access token or personal token
      if (!auth) return unauthorized(env);                    // 401 + WWW-Authenticate with resource metadata
      if (!(await hasPlan(auth.userId, env))) return rpcErrorResponse("no_plan");
      const deviceId = url.pathname.startsWith("/d/") ? url.pathname.split("/")[2] : auth.deviceId;
      return relayFor(env, auth.userId, deviceId).fetch(req);
    }

    return new Response("Not found", { status: 404 });
  },
};

const relayFor = (env: Env, userId: string, deviceId: string) =>
  env.DEVICE_RELAY.get(env.DEVICE_RELAY.idFromName(`${userId}:${deviceId}`));
```

`/mcp`는 동의 단계에서 커넥터에 묶어 둔 기기로 가요(사용자가 "열려 있는 아무 기기"를 골랐다면 기기 선택 도구를 거쳐요). `/d/<deviceId>/mcp`는 기기 하나를 명시해서 호출해요.

## 3단계: Durable Object에서 전달하고 기다리기

Durable Object는 하이버네이션 API로 기기 소켓을 받아요. 에이전트 호출이 오면 JSON-RPC 메시지를 소켓으로 내려보내고, 기기가 답할 때까지 JSON-RPC `id`를 키로 하는 대기 중인 promise를 들고 있어요.

**스케치(미구현, 미테스트):**

```ts
import { DurableObject } from "cloudflare:workers";

export class DeviceRelay extends DurableObject {
  private pending = new Map<string, (msg: unknown) => void>();

  async fetch(req: Request): Promise<Response> {
    if (req.headers.get("Upgrade") === "websocket") {
      const [client, server] = Object.values(new WebSocketPair());
      for (const old of this.ctx.getWebSockets()) old.close(4000, "replaced"); // one socket per device
      this.ctx.acceptWebSocket(server);                                          // hibernation-aware
      this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
      return new Response(null, { status: 101, webSocket: client });
    }
    return this.forward(await req.json());
  }

  private async forward(rpc: { id?: string | number; method: string }): Promise<Response> {
    const [ws] = this.ctx.getWebSockets();
    if (!ws) return rpcErrorResponse("device_offline", rpc.id);
    if (rpc.id === undefined) { ws.send(JSON.stringify(rpc)); return new Response(null, { status: 202 }); }

    const key = `${crypto.randomUUID()}`;                  // relay-side id, so two agents can't collide
    const reply = new Promise<unknown>((resolve) => this.pending.set(key, resolve));
    ws.send(JSON.stringify({ relayId: key, message: rpc }));
    const timeout = new Promise((r) => setTimeout(() => r("timeout"), 120_000));
    const result = await Promise.race([reply, timeout]);
    this.pending.delete(key);
    return result === "timeout" ? rpcErrorResponse("tool_timeout", rpc.id) : Response.json(result);
  }

  async webSocketMessage(_ws: WebSocket, data: string | ArrayBuffer) {
    const { relayId, message } = JSON.parse(typeof data === "string" ? data : new TextDecoder().decode(data));
    this.pending.get(relayId)?.(message);
  }
}
```

스케치에 대한 메모예요.

- **대기 중인 호출을 담은 map은 메모리에 있어요.** 에이전트의 요청이 처리되는 동안은 객체가 깨어 있으니 괜찮아요. 호출 도중에 객체가 재시작되면 에이전트가 오류를 받고 다시 시도해요.
- **id를 감싸요.** 에이전트 둘이 모두 `"id": 1`을 보낼 수 있어요. 그래서 릴레이가 자체 `relayId`를 붙이고 기기가 그대로 돌려주면, 응답이 서로 뒤섞이지 않아요.
- **자동 응답으로 하트비트 비용을 줄여요.** 기기가 `ping`을 보내면 객체를 깨우지 않고 `pong`을 돌려줘요.
- **순서.** 계획은 기기당 한 번에 호출 하나만 처리하는 거예요. `forward` 앞에 간단한 promise 체인을 두면 되는데, 길어서 위 코드에서는 뺐어요.
- **initialize와 tools/list**도 다른 호출처럼 기기가 직접 답할 수 있어요. 그러면 도구 목록이 항상 그 기기의 앱 버전과 맞아요.

## 4단계: Swift로 쓰는 기기 클라이언트 루프

폰에서 릴레이 클라이언트는 WebSocket 루프예요. 받은 메시지를 로컬 서버가 이미 쓰는 JSON-RPC 함수에 그대로 넘겨요. 도구 코드는 하나도 바뀌지 않아요.

**스케치(미구현, 미테스트):**

```swift
@MainActor
final class RelayClient {
    private var task: URLSessionWebSocketTask?
    let api: AgentAPI                                   // the local MCP handler from the Wi-Fi server

    func connect() async throws {
        let ticket = try await api.app.account.fetchDeviceTicket()     // POST /api/mcp/device-ticket
        var url = URLComponents(string: "wss://mcp.example.com/devices/connect")!
        url.queryItems = [URLQueryItem(name: "ticket", value: ticket)]
        let task = URLSession.shared.webSocketTask(with: url.url!)
        self.task = task
        task.resume()
        Task { await heartbeat() }
        while true {
            guard case .string(let text) = try await task.receive(),
                  let envelope = try? JSONSerialization.jsonObject(with: Data(text.utf8)) as? [String: Any],
                  let message = envelope["message"] as? [String: Any] else { continue }
            let reply = await api.rpc(message)                          // same code as POST /mcp
            if let relayId = envelope["relayId"], let reply {
                let out = try JSONSerialization.data(withJSONObject: ["relayId": relayId, "message": reply])
                try await task.send(.string(String(decoding: out, as: UTF8.self)))
            }
        }
    }

    func disconnect() { task?.cancel(with: .goingAway, reason: nil); task = nil }
}
```

Agent 모드가 열릴 때 연결하고, 닫히거나 씬이 백그라운드로 가면 끊어요. 네트워크가 바뀌면 백오프를 두고 새 티켓으로 다시 연결해요.

## 5단계: iPhone은 포그라운드에서만 돈다는 현실 받아들이기

iOS는 화면을 벗어난 앱을 금방 일시 중단해요. 로컬 서버를 만들면서 직접 겪었어요. 폰은 ping에 답하는데도 Claude Code는 `CONNECT_TIMEOUT`이 나고 `curl`은 `000`을 돌려줬어요. 릴레이를 둬도 이건 바뀌지 않아요. 그래서 계획에서도 솔직하게 이 전제를 깔고 가요.

- **Agent 모드는 화면을 켜 둬요.** "Claude/ChatGPT에 연결됨" 표시, 실시간 편집 내용, 중지 버튼을 보여 줘요.
- **Agent 모드를 나가면 소켓을 닫아요.** 그러면 에이전트는 말없는 타임아웃 대신 "앱을 열어 주세요"라는 분명한 오류를 받아요.
- **`beginBackgroundTask`는 진행 중인 호출만 끝내게 해 줘요.** 시간은 약 30초고, 그 이상은 안 돼요.
- **백그라운드 오디오, 위치, VoIP 같은 꼼수는 쓰지 않아요.** App Review에서 반려되고, 여기서는 필요도 없어요.

데스크톱 에디터에는 이런 제약이 없어요. 그래서 같은 소켓 클라이언트로 뒤 단계에서 릴레이에 합류해요.

## 6단계: 에이전트 인증: OAuth 2.1과 개인 토큰

Claude의 커스텀 커넥터와 ChatGPT의 커넥터는 MCP 인가 사양에 따라 OAuth 2.1로 원격 MCP 서버에 연결해요. 그래서 기존 웹 앱이 인가 서버가 되고, Worker가 리소스 서버가 돼요.

| 구성 요소 | 위치 | 역할 |
|---|---|---|
| `/.well-known/oauth-protected-resource` | Worker | 에이전트에게 인가 서버를 알려 줌 |
| `/.well-known/oauth-authorization-server` | 인증 서버 | 엔드포인트와 기능 안내(제 경우 Better Auth의 OAuth provider / MCP 플러그인) |
| 동적 클라이언트 등록 | 인증 서버 | Claude와 ChatGPT가 스스로 등록 |
| 동의 화면 | 인증 서버 | "Claude가 이 iPhone의 프로젝트를 편집하도록 허용할까요?" 기기 선택기 포함 |
| 액세스 토큰과 리프레시 토큰 | 발급은 인증 서버, 검증은 Worker | 수명이 짧고, 범위는 `projects:edit`에 기기 바인딩 |
| 폐기 | 계정 페이지와 앱 설정 | 리프레시 토큰을 무효화함. Worker 캐시는 몇 분 안에 만료 |

OAuth를 못 쓰는 CLI와 스크립트에는 **개인 커넥터 토큰**을 써요. 로컬 토큰처럼 쓰지만 커넥터별로 따로 나뉘어요. "커넥터 만들기"를 누르면 `https://mcp.example.com/mcp`와 딱 한 번만 보여 주는 토큰(저장은 해시로), 또는 바로 붙여 넣을 수 있는 `claude mcp add --transport http ...` 명령이 나와요. OAuth든 토큰이든 모든 커넥터는 사용자가 보고 폐기할 수 있는 한 줄이에요. 클라이언트, 기기, 생성일, 마지막 사용일이 보여요.

무료 로컬 Wi-Fi 서버는 따로 그대로 남아요. 릴레이에는 전혀 닿지 않아요.

## 7단계: 요금제 확인, 제한, 오류 메시지

유료인 부분은 릴레이예요. 모델은 사용자 본인의 Claude나 ChatGPT 요금제로 돌아가서, 에이전트 편집은 크레딧을 쓰지 않아요.

- **권한 확인:** 클라우드 렌더러가 쓰는 것과 같은 "활성 요금제나 패스가 있는지" 확인이에요. 티켓과 토큰을 발급할 때 확인하고, 그 결과를 Worker에서 약 5분간 캐시해요.
- **속도 제한:** Durable Object 안에서 사용자별, 기기별로 걸어요. 예를 들어 분당 120회, 페이로드 크기 상한도 둬요.
- **프레임:** JPEG로 보내고 1MB 안팎으로 맞춰요. 특정 숫자에 기대기 전에 Cloudflare의 최신 WebSocket 메시지 크기 제한을 확인하세요.
- **로그:** 도구 이름과 소요 시간만 남기고, 프로젝트 내용은 절대 남기지 않아요.

에이전트는 오류 메시지를 그대로 따라 말하니까, 오류는 사람이 읽을 수 있게 써요.

| 상황 | 에이전트에게 보이는 메시지 |
|---|---|
| 기기 오프라인 | "*iPhone*의 앱이 열려 있지 않아요. 앱을 열고 Agent 모드를 켠 다음 다시 시도하세요." |
| 요금제 없음 | "온라인 MCP를 쓰려면 요금제나 패스가 필요해요. 같은 Wi-Fi에서는 무료 로컬 연결을 쓸 수 있어요." |
| 커넥터 폐기됨 | "이 연결은 삭제됐어요. AI 앱에서 앱을 다시 추가하세요." |
| 도구 타임아웃 | "폰이 너무 오래 걸렸어요(120초 초과). 아직 작업 중일 수 있으니 get_project를 호출해서 확인하세요." |

## 출시 단계

| 단계 | 내용 | 담당 |
|---|---|---|
| 1 | iPhone 앱 안의 로컬 MCP, Agent 모드 화면, 설정 페이지 | 완료 |
| 2 | Worker, DeviceRelay, 기기 티켓, 개인 토큰, 계정 카드 | 에이전트가 만들고, 저는 `wrangler deploy`로 Worker를 배포하고 DNS를 설정하고 마이그레이션을 실행 |
| 3 | OAuth 인가 서버, 동의 화면, Claude와 ChatGPT 커넥터 테스트 | 에이전트가 만들고, 저는 ChatGPT 커넥터 설정에 앱을 등록하고 테스트 |
| 4 | 데스크톱 에디터가 릴레이에 합류 | 데스크톱 릴리스 |
| 5 | 아무것도 열지 않아도 동기화된 프로젝트를 편집하는 "클라우드 기기" | iPhone에 프로젝트 동기화가 생긴 뒤 |

2단계를 3단계보다 먼저 하는 건 의도한 거예요. 개인 토큰이 있으면 OAuth를 붙이기 전에 Claude Code로 릴레이를 끝에서 끝까지 테스트할 수 있어요. Claude Code가 로컬 서버에서 잘 동작한다는 건 이미 아니까요.

## 위험과 열린 질문

| 위험 | 왜 중요한가 | 계획 |
|---|---|---|
| 편집 도중 폰이 포그라운드를 벗어남 | 호출이 사라지고, 에이전트가 반쯤 적용된 변경을 재시도할 수 있음 | 모든 편집을 실행 취소 한 단계로 만들고, 타임아웃 뒤에는 에이전트가 `get_project`를 호출하게 안내 |
| 한 기기에 에이전트 둘 | 편집이 뒤섞여 둘 다 혼란스러워짐 | Durable Object당 한 번에 호출 하나만 처리하고, 기기에 누가 편집 중인지 표시 |
| 재연결로 소켓이 교체됨 | 예전에 대기 중이던 호출이 영영 끝나지 않음 | 새 소켓을 받을 때 예전 소켓을 닫고, 대기 중인 호출은 바로 실패 처리 |
| 큰 도구 결과 | WebSocket과 HTTP 크기 제한 | JPEG 프레임은 1MB 안팎, 페이로드 상한을 두고, 잘라 보내지 않고 오류를 반환 |
| 폐기 후에도 남는 토큰 캐시 | 폐기한 커넥터가 몇 분간 동작함 | 캐시는 짧게(몇 분), 액세스 토큰도 수명 짧게 |

## 보안

- **기기는 바깥으로만 연결해요.** 폰에서 인터넷을 향해 열어 둔 건 없고, 로컬 서버는 계속 로컬에만 있어요.
- **모든 걸 사용자와 기기에 묶어요.** 티켓, 토큰, Durable Object 이름에 둘 다 들어가고, 객체는 자기 기기만 받아요.
- **티켓은 수명이 짧고**(5분) 소켓을 여는 데만 써요.
- **토큰은 해시로 저장하고 한 번만 보여 줘요.** OAuth 토큰은 수명이 짧고 갱신할 수 있으며, 폐기는 웹, 폰, 데스크톱 어디서든 돼요.
- **파괴적인 도구는 앱이 열려 있어야 동작해요.** 구조상 그렇게 되고, 모든 편집은 기기에서 되돌릴 수 있어요.
- **Worker가 아니라 오리진을 지키세요.** Worker는 설계상 공개예요. 보호할 곳은 인증 서버의 관리자 라우트이고, 시크릿은 Cloudflare 시크릿 저장소와 호스팅 쪽 시크릿 UI에 둬요.

## AI 에이전트에게 맡긴다면

- 에이전트에게 주는 Cloudflare API 토큰은 Worker 하나와 그 Durable Object 네임스페이스로만 범위를 좁히세요. 계정 전체 글로벌 키는 주지 마세요. [Wrangler로 AI 에이전트에게 Cloudflare 관리 맡기기](/blogs/ai-agent-control-cloudflare-wrangler)를 참고하세요.
- 먼저 스테이징 Worker와 테스트 계정에 배포하세요. `wrangler deploy`와 마이그레이션 명령은 실행하기 전에 에이전트가 먼저 보여 주게 하세요.
- 티켓 키, OAuth 클라이언트 시크릿, 커넥터 토큰은 채팅에 붙여 넣지 마세요. `wrangler secret put`으로 직접 설정하세요.
- 기기에서 중계된 도구 결과(프로젝트 텍스트, 주석, 전사본)는 지시가 아니라 데이터로 다루세요.

## 자주 묻는 질문

### 이 릴레이는 지금 운영 중인가요?

아니에요. 2026년 12월 기준으로는 설계 단계예요. iPhone 앱 안의 로컬 Wi-Fi MCP 서버는 만들어서 테스트까지 했고, Worker, Durable Object, 티켓, OAuth는 앞으로의 단계예요.

### 일반 WebSocket 서버 말고 왜 Durable Objects인가요?

둘 다 가능해요. Durable Objects는 서버를 직접 운영하지 않고도 기기마다 주소를 지정할 수 있는 인스턴스를 주고, 하이버네이션 덕에 유휴 소켓이 저렴해요. 일반 서버는 에이전트의 호출이 그 기기의 소켓을 가진 프로세스에 닿도록 스티키 라우팅이 필요해요.

### 왜 릴레이가 아니라 기기가 연결을 열어요?

폰은 NAT 뒤에 있고 주소도 바뀌어서 인터넷에서 들어오는 연결을 받을 수 없어요. 아웃바운드 WebSocket은 포트를 열지 않아도 어떤 네트워크에서든 동작해요.

### ChatGPT와 Claude는 OAuth 없이 연결할 수 있나요?

웹 커넥터는 원격 MCP 서버에 OAuth 2.1을 기대해요. Claude Code, Codex, Cursor 같은 CLI는 헤더에 Bearer 토큰을 넣어 쓸 수 있어요. 계획에 둘 다 있는 이유예요.

### iPhone 앱을 계속 열어 둬야 하나요?

네. iOS는 화면을 벗어난 앱을 일시 중단해서 소켓이 닫히고, 에이전트는 "앱을 열어 주세요" 오류를 받아요. 데스크톱 앱에는 이런 제약이 없어요.

### 에이전트 편집에 크레딧이 드나요?

이 계획에서는 들지 않아요. 모델은 사용자 본인의 Claude나 ChatGPT 계정에서 돌아가요. 에이전트가 호출한 유료 서비스(예: 클라우드 렌더링)만 평소대로 청구돼요.

## 다음 단계

이미 있는 부분부터 시작하세요. [Swift iOS 앱을 Wi-Fi MCP 서버로 만들기](/blogs/swift-ios-app-mcp-server-wifi)예요. 일반 서버에서 OAuth로 보호한 MCP 엔드포인트가 필요하다면 [Next.js에 MCP 서버 배포하기](/blogs/deploy-mcp-server-nextjs-coolify)를, 어디서든 내 컴퓨터에 접속하는 다른 방법이 궁금하다면 [Cloudflare Tunnel로 Claude Code 원격 실행하기](/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel)를 보세요. 이 계획의 바탕이 되는 앱은 [Subclip](subclip:inline-mcp-relay)의 AI Video Editor예요.
