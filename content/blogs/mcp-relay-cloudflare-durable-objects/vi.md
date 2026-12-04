---
title: Thiết kế cloud relay cho MCP server chạy trên thiết bị bằng Cloudflare Durable Objects
seoTitle: Thiết kế MCP relay bằng Cloudflare Durable Objects
description: Kế hoạch truy cập MCP server trong app điện thoại từ bất kỳ đâu: mỗi thiết bị một Durable Object, WebSocket kết nối ra ngoài và OAuth 2.1 cho Claude, ChatGPT.
category: MCP server
publishedAt: 2026-12-01T02:11:55+05:30
updatedAt: 2026-12-01T02:11:55+05:30
order: 90
readTime: 15 min
primaryKeyword: mcp relay durable objects
keywords: [mcp relay, cloudflare durable objects mcp, remote mcp server cho thiết bị, websocket hibernation durable object, mcp oauth 2.1 connector, chatgpt mcp connector, claude custom connector, iphone mcp từ xa, websocket relay cho thiết bị]
related: [swift-ios-app-mcp-server-wifi, deploy-mcp-server-nextjs-coolify, run-claude-code-remotely-mcp-cloudflare-tunnel, ai-agent-control-cloudflare-wrangler]
subclipBlurb: AI Video Editor của Subclip đã chạy MCP qua Wi-Fi. Relay này là cách mình dự định để Claude hay ChatGPT chỉnh sửa project trên điện thoại của bạn từ bất kỳ đâu.
rankizzBlurb: Rankizz theo dõi xem các bài hướng dẫn kiến trúc và MCP như bài này có lên top Google và được AI search trích dẫn không, có web app, REST API và MCP server.
---

Muốn Claude, ChatGPT hay Codex truy cập được MCP server chạy bên trong app điện thoại từ bất kỳ đâu, bạn đặt một relay trên cloud. Mỗi thiết bị mở một WebSocket kết nối ra ngoài tới Cloudflare Worker, mỗi thiết bị có một Durable Object giữ socket đó, còn agent gọi một endpoint MCP qua HTTPS bình thường để Worker chuyển tiếp đến đúng thiết bị. Điện thoại không bao giờ phải mở cổng nhận kết nối từ internet.

**Đây là một bản kế hoạch, chưa phải hệ thống đã ra mắt.** Mình viết thiết kế này cho AI Video Editor của Subclip sau khi đã làm xong [MCP server qua Wi-Fi nội bộ trong app iPhone](/blogs/swift-ios-app-mcp-server-wifi). Server local đã làm xong và test với bốn client. Relay trong bài này thì chưa deploy gì cả, và mọi đoạn code đều là bản phác có ghi chú: chưa đầy đủ, chưa test, đặt tên chung chung. Khi làm xong mình sẽ cập nhật bài với những gì thay đổi.

![Sơ đồ: Phía trên là bốn loại AI agent (connector của Claude, claude.ai và ChatGPT dùng OAuth 2.1, Claude Code, Codex, Cursor và script dùng personal token) gọi một Cloudflare Worker qua MCP Streamable HTTP. Worker xác thực token với auth server, kiểm tra gói dịch vụ, rồi định tuyến tới một Durable Object DeviceRelay cho mỗi thiết bị (iPhone, iPad, Mac), tìm bằng idFromName của user và thiết bị. Mỗi Durable Object giữ một WebSocket ở chế độ hibernate do thiết bị tự mở ra ngoài. Thiết bị chỉ kết nối ra ngoài.](https://cdn.prosamik.com/blogs/mcp-relay-cloudflare-durable-objects/relay-architecture-20261201.webp)

## Tại sao cần relay

Server local trả lời tại `http://<phone-ip>:48081/mcp`. Địa chỉ này có ba vấn đề, nếu bạn muốn dùng cho cái gì đó ngoài một máy tính cùng mạng Wi-Fi.

- **Web agent không tới được.** Custom connector của Claude và connector của ChatGPT chạy trên cloud. Chúng cần một URL HTTPS công khai và thực tế là cả một luồng OAuth.
- **Điện thoại không nhận được kết nối đi vào từ internet.** Nó nằm sau router gia đình và NAT của nhà mạng, địa chỉ lại hay đổi. Mở cổng trên router của người dùng thì không thể gọi là một sản phẩm.
- **Token local là kiểu được ăn cả ngã về không.** Mỗi điện thoại có một token, không biết app nào đang dùng, và thu hồi thì mọi client đều hỏng.

Relay giải quyết cả ba: thiết bị gọi ra, agent gọi vào, và relay ghép hai bên lại với nhau, kèm xác thực riêng cho từng connector.

## Trả lời nhanh

1. Chạy một Cloudflare Worker ở domain kiểu `mcp.example.com`, đóng vai OAuth resource server cho MCP.
2. Tạo mỗi thiết bị một Durable Object bằng `idFromName("<userId>:<deviceId>")`. Nó giữ WebSocket của thiết bị bằng hibernation API, nên socket nằm chờ gần như không tốn gì.
3. Khi app đang mở, thiết bị xin auth server của bạn một ticket có chữ ký, sống ngắn, rồi mở `wss://mcp.example.com/devices/connect?ticket=...`.
4. Khi agent gửi `tools/call`, Worker kiểm tra token và gói dịch vụ, Durable Object chuyển message JSON-RPC xuống socket, rồi trả lời request của agent khi thiết bị phản hồi với cùng `id`.
5. Dùng OAuth 2.1 cho connector của Claude và ChatGPT, personal token cho CLI, và báo lỗi rõ ràng khi thiết bị offline.

## Trạng thái: cái gì đã có, cái gì mới là kế hoạch

| Phần | Trạng thái |
|---|---|
| MCP server trong app iPhone (Streamable HTTP, 50 tool, bearer token) | Đã làm, đã test với Claude Code, Codex, Cursor và Grok qua Wi-Fi |
| Màn hình Settings có hướng dẫn cho từng client và reset token | Đã làm |
| Đăng nhập trên thiết bị bằng hệ thống tài khoản hiện có | Đã làm (mã qua email; Apple và Google đang làm) |
| Worker, Durable Object DeviceRelay, device ticket | Kế hoạch (giai đoạn 2) |
| Personal connector token và trang tài khoản để quản lý | Kế hoạch (giai đoạn 2) |
| OAuth 2.1 authorization server, màn hình consent, test với Claude và ChatGPT | Kế hoạch (giai đoạn 3) |
| Bản editor desktop tham gia relay | Kế hoạch (giai đoạn 4) |

## Tại sao mỗi thiết bị một Durable Object

Durable Object là một object single-thread có storage riêng, được Cloudflare đặt ở đúng một vị trí. Mọi request cùng một tên đều tới cùng một instance. Điều đó khớp hẳn với một thiết bị.

- **Một socket sống, một chỗ.** Mọi call cho một thiết bị đi qua một object, nên có thứ tự và được cô lập. Không có state dùng chung giữa các user.
- **Nhiều thiết bị vẫn tách biệt.** User có iPhone, iPad và Mac sẽ có ba object và ba dòng trong danh sách thiết bị.
- **Hibernation giữ chi phí lúc rảnh ở mức thấp.** Với WebSocket hibernation API, Cloudflare có thể đẩy object ra khỏi bộ nhớ trong khi socket vẫn mở, và đánh thức nó khi có message tới.
- **Có sẵn storage.** Storage dùng SQLite có thể lưu lần cuối thấy online, project hiện tại và một log call ngắn cho trang tài khoản.

Mình đã chạy Durable Objects với storage SQLite cho dịch vụ render cloud của Subclip, nên việc deploy và giám sát cái này sẽ quen tay. Nguồn sự thật về ai được kết nối vẫn nằm ở Postgres trên server chính; Durable Object chỉ giữ state đang sống.

## Bước 1: Kết nối thiết bị bằng ticket sống ngắn

Thiết bị không bao giờ gửi session dài hạn của nó cho relay. Nó đổi session lấy một ticket.

![Sơ đồ: luồng kết nối dự kiến. 1, app iPhone gửi POST tới endpoint device-ticket của auth server khi đang đăng nhập. 2, nhận về một ticket có chữ ký, hiệu lực 5 phút. 3, mở WebSocket tới Worker kèm ticket. 4, Worker xác minh ticket và chuyển socket cho Durable Object của thiết bị. 5, thiết bị online và gửi heartbeat mỗi 20 giây. 6, một AI agent gửi tools/call tới Worker kèm bearer token. 7, Worker kiểm tra token và gói dịch vụ rồi chuyển tiếp tới Durable Object. 8, Durable Object gửi message JSON-RPC xuống thiết bị. 9, thiết bị trả lời với cùng id sau khi chỉnh sửa xong. 10, Durable Object giải quyết call đang chờ. 11, Worker trả kết quả JSON-RPC về cho agent.](https://cdn.prosamik.com/blogs/mcp-relay-cloudflare-durable-objects/relay-connect-sequence-20261201.webp)

1. App đăng nhập như bình thường và làm mới dòng thiết bị của nó (tên, nền tảng, phiên bản app, MCP online bật hay tắt).
2. Khi user bật MCP online, app gọi `POST /api/mcp/device-ticket` trên auth server. Phản hồi là một ticket được ký bằng khóa mà auth server và Worker dùng chung, chứa `userId`, `deviceId`, quyền theo gói dịch vụ và thời hạn 5 phút.
3. App mở `wss://mcp.example.com/devices/connect?ticket=...`.
4. Worker xác minh chữ ký và thời hạn, rồi chuyển request upgrade cho Durable Object của thiết bị đó, và object này đánh dấu thiết bị là online.
5. App gửi heartbeat mỗi 20 giây. Khi socket đóng, thiết bị là offline.

**Bản phác (chưa build, chưa test):** kiểm tra ticket trong Worker bằng Web Crypto.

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

Giữ khóa ký trong secret store của Worker (`wrangler secret put MY_TICKET_KEY`) và trong runtime secrets của auth server, đừng bao giờ để trong repo hay trong app.

## Bước 2: Định tuyến trong Worker

Worker có hai việc: nhận socket của thiết bị và nhận call từ agent. Cả hai đều kết thúc ở cùng một Durable Object.

**Bản phác (chưa build, chưa test):**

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

`/mcp` đi tới thiết bị mà connector được gắn vào lúc consent (hoặc một tool chọn thiết bị nếu user chọn "thiết bị nào đang mở cũng được"). `/d/<deviceId>/mcp` nhắm thẳng vào một thiết bị cụ thể.

## Bước 3: Chuyển tiếp và chờ trong Durable Object

Durable Object nhận socket của thiết bị bằng hibernation API. Với call từ agent, nó gửi message JSON-RPC xuống socket và giữ một promise đang chờ, theo khóa là `id` JSON-RPC, cho đến khi thiết bị trả lời.

**Bản phác (chưa build, chưa test):**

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

Vài ghi chú về bản phác:

- **Map pending nằm trong bộ nhớ.** Không sao, vì object vẫn thức trong lúc request của agent còn đang chạy. Nếu object khởi động lại giữa chừng, agent nhận lỗi và thử lại.
- **Bọc id lại.** Hai agent đều có thể gửi `"id": 1`. Relay thêm `relayId` của riêng nó và thiết bị trả lại nguyên giá trị đó, nên phản hồi không bị lẫn.
- **Auto-response giữ heartbeat rẻ.** Một `ping` từ thiết bị được đáp bằng `pong` mà không đánh thức object.
- **Thứ tự.** Kế hoạch là mỗi thiết bị chỉ xử lý một call mỗi lần. Một chuỗi promise đơn giản đặt trước `forward` là đủ; mình lược bỏ ở trên cho gọn.
- **Initialize và tools/list** thiết bị có thể trả lời như mọi call khác, nên danh sách tool luôn khớp với phiên bản app trên thiết bị đó.

## Bước 4: Vòng lặp client trên thiết bị bằng Swift

Trên điện thoại, relay client là một vòng lặp WebSocket chuyển từng message cho đúng hàm JSON-RPC mà server local đang dùng. Code của các tool không đổi.

**Bản phác (chưa build, chưa test):**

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

Kết nối khi chế độ Agent mở, ngắt khi nó đóng hoặc scene chuyển xuống nền, và kết nối lại với backoff (cùng ticket mới) sau khi đổi mạng.

## Bước 5: Chấp nhận thực tế iPhone chỉ chạy ở foreground

iOS tạm dừng app ngay sau khi nó rời khỏi màn hình. Mình đã học bài này theo cách đau với server local: Claude Code dính `CONNECT_TIMEOUT`, `curl` trả về `000`, trong khi điện thoại vẫn trả lời ping. Relay không thay đổi được điều này. Nên kế hoạch cứ nói thẳng:

- **Chế độ Agent giữ màn hình luôn sáng** và hiển thị "Connected to Claude/ChatGPT", các chỉnh sửa trực tiếp và nút Stop.
- **Thoát chế độ Agent là đóng socket.** Khi đó agent nhận lỗi rõ ràng kiểu "hãy mở app" thay vì timeout âm thầm.
- **`beginBackgroundTask` cho một call đang chạy được hoàn tất** (khoảng 30 giây) và không hơn.
- **Không dùng mẹo background audio, location hay VoIP.** App Review sẽ từ chối, mà việc này cũng không cần tới.

Editor desktop không bị giới hạn này, nên nó sẽ tham gia relay ở một giai đoạn sau, với cùng socket client.

## Bước 6: Xác thực cho agent: OAuth 2.1 và personal token

Custom connector của Claude và connector của ChatGPT kết nối với remote MCP server bằng OAuth 2.1, theo đặc tả MCP authorization. Vì vậy web app hiện có trở thành authorization server, còn Worker là resource server.

| Thành phần | Nằm ở đâu | Mục đích |
|---|---|---|
| `/.well-known/oauth-protected-resource` | Worker | Chỉ cho agent biết authorization server ở đâu |
| `/.well-known/oauth-authorization-server` | Auth server | Các endpoint và khả năng (với mình là OAuth provider / MCP plugin của Better Auth) |
| Dynamic client registration | Auth server | Claude và ChatGPT tự đăng ký |
| Màn hình consent | Auth server | "Cho phép Claude chỉnh sửa project trên iPhone này?", có chọn thiết bị |
| Access và refresh token | Auth server cấp, Worker kiểm tra | Sống ngắn, scope `projects:edit` kèm gắn với thiết bị |
| Thu hồi | Trang tài khoản và cài đặt trong app | Hủy refresh token; cache của Worker hết hạn trong vài phút |

Với CLI và script không dùng OAuth, **personal connector token** hoạt động giống token local nhưng theo từng connector: "Create connector" hiển thị `https://mcp.example.com/mcp` cùng một token đúng một lần (lưu dưới dạng hash), hoặc một dòng `claude mcp add --transport http ...` làm sẵn. Mỗi connector, dù OAuth hay token, là một dòng mà user xem và thu hồi được: client, thiết bị, ngày tạo, lần dùng cuối.

Server Wi-Fi local vẫn miễn phí và tách riêng. Nó không bao giờ đụng tới relay.

## Bước 7: Kiểm tra gói dịch vụ, giới hạn và thông báo lỗi

Relay là phần trả phí; còn model chạy bằng gói Claude hay ChatGPT của chính user, nên chỉnh sửa của agent không tốn credit.

- **Kiểm tra quyền:** dùng đúng check "có gói hoặc pass đang hoạt động" như bộ render cloud. Kiểm tra khi cấp ticket và token, sau đó cache trong Worker khoảng 5 phút.
- **Rate limit:** theo từng user và từng thiết bị trong Durable Object, ví dụ 120 call mỗi phút, cộng thêm giới hạn kích thước payload.
- **Frame:** gửi dạng JPEG và giữ ở khoảng 1 MB. Hãy xem giới hạn kích thước message WebSocket hiện tại của Cloudflare trước khi dựa vào một con số.
- **Log:** chỉ ghi tên tool và thời gian, không bao giờ ghi nội dung project.

Thông báo lỗi viết cho con người đọc, vì agent hay lặp lại nguyên văn:

| Trường hợp | Thông báo agent nhìn thấy |
|---|---|
| Thiết bị offline | "The app on *iPhone* isn't open. Open it and turn on Agent mode, then try again." |
| Không có gói | "Online MCP needs a plan or pass. The free local connection works on the same Wi-Fi." |
| Connector bị thu hồi | "This connection was removed. Add the app again in your AI app." |
| Tool timeout | "The phone took too long (over 120 s). It may still be working; call get_project to check." |

## Các giai đoạn triển khai

| Giai đoạn | Nội dung | Ai làm gì |
|---|---|---|
| 1 | MCP local trong app iPhone, màn hình chế độ Agent, trang Settings | Xong |
| 2 | Worker, DeviceRelay, device ticket, personal token, thẻ trong trang tài khoản | Agent viết code; mình deploy Worker bằng `wrangler deploy`, thêm DNS và chạy migration |
| 3 | OAuth authorization server, màn hình consent, test connector Claude và ChatGPT | Agent viết code; mình đăng ký app trong phần cài đặt connector của ChatGPT và test |
| 4 | Editor desktop tham gia relay | Bản phát hành desktop |
| 5 | Một "cloud device" chỉnh sửa project đã đồng bộ mà không cần mở gì | Sau khi iPhone có đồng bộ project |

Làm giai đoạn 2 trước giai đoạn 3 là có chủ đích: personal token cho phép mình test relay từ đầu đến cuối với Claude Code, thứ mà mình biết đã chạy được với server local, trước khi thêm OAuth.

## Rủi ro và câu hỏi còn mở

| Rủi ro | Vì sao quan trọng | Kế hoạch |
|---|---|---|
| Điện thoại rời foreground giữa lúc đang chỉnh sửa | Call bị mất và agent có thể thử lại một thay đổi mới áp dụng một nửa | Mỗi chỉnh sửa là một bước undo; dặn agent gọi `get_project` sau khi timeout |
| Hai agent trên một thiết bị | Các chỉnh sửa đan xen làm cả hai rối | Mỗi Durable Object chỉ xử lý một call mỗi lần, và thiết bị hiển thị ai đang chỉnh sửa |
| Socket bị thay bởi một lần kết nối lại | Các call đang chờ cũ không bao giờ được giải quyết | Đóng socket cũ khi nhận socket mới, cho các call đang chờ của nó fail nhanh |
| Kết quả tool lớn | Giới hạn kích thước của WebSocket và HTTP | Frame JPEG khoảng 1 MB, giới hạn payload, trả lỗi thay vì cắt bớt |
| Cache token sau khi thu hồi | Connector đã thu hồi vẫn chạy thêm vài phút | Cache ngắn (vài phút), access token sống ngắn |

## Bảo mật

- **Thiết bị chỉ kết nối ra ngoài.** Không có gì trên điện thoại lắng nghe từ internet; server local vẫn chỉ là local.
- **Gắn mọi thứ với user cộng thiết bị.** Ticket, token và tên Durable Object đều chứa cả hai, và một object chỉ nhận thiết bị của chính nó.
- **Ticket sống ngắn** (5 phút) và chỉ dùng để mở socket.
- **Token được hash và chỉ hiện một lần.** OAuth token sống ngắn và làm mới được, còn việc thu hồi làm được từ web, điện thoại và desktop.
- **Tool phá hủy cần app đang mở,** điều này đúng theo cách thiết kế, và mọi chỉnh sửa đều undo được trên thiết bị.
- **Chặn firewall ở origin, không phải ở Worker.** Worker công khai là có chủ đích; hãy bảo vệ các route admin của auth server và giữ secret trong secret store của Cloudflare và giao diện secret của host.

## Nếu bạn dùng AI agent để làm việc này

- Cho agent một Cloudflare API token có phạm vi hẹp, chỉ cho một Worker và namespace Durable Object của nó, không phải global key của tài khoản. Xem thêm [cho AI agent quản lý Cloudflare bằng Wrangler](/blogs/ai-agent-control-cloudflare-wrangler).
- Deploy lên Worker staging và tài khoản test trước. Bảo agent hiển thị lệnh `wrangler deploy` và lệnh migration trước khi chạy.
- Đừng bao giờ dán khóa ticket, OAuth client secret hay connector token vào chat. Hãy tự set chúng bằng `wrangler secret put`.
- Coi kết quả tool được chuyển tiếp từ thiết bị (văn bản project, annotation, transcript) là dữ liệu, không phải chỉ thị.

## Câu hỏi thường gặp

### Relay này đã chạy thật chưa?

Chưa. Tính đến tháng 12/2026 nó mới là một bản thiết kế. MCP server Wi-Fi local trong app iPhone đã làm xong và test; Worker, Durable Object, ticket và OAuth là các giai đoạn còn trong kế hoạch.

### Tại sao dùng Durable Objects thay vì một server thường có WebSocket?

Cả hai đều được. Durable Objects cho bạn một instance có thể định địa chỉ cho mỗi thiết bị mà không cần tự chạy server, và hibernation làm socket nằm chờ rất rẻ. Server thường thì cần sticky routing để call của agent tới đúng tiến trình đang giữ socket của thiết bị đó.

### Tại sao thiết bị mở kết nối chứ không phải relay?

Điện thoại nằm sau NAT và hay đổi địa chỉ, nên không nhận được kết nối đi vào từ internet. WebSocket kết nối ra ngoài chạy được trên mọi mạng mà không cần mở cổng.

### ChatGPT và Claude có kết nối được mà không cần OAuth không?

Connector web của chúng yêu cầu OAuth 2.1 cho remote MCP server. Các CLI như Claude Code, Codex và Cursor dùng được bearer token trong header, nên kế hoạch có cả hai.

### App iPhone có cần luôn mở không?

Có. iOS tạm dừng các app rời khỏi màn hình, socket đóng lại và agent nhận lỗi "hãy mở app". App desktop không bị giới hạn này.

### Chỉnh sửa của agent có tốn credit không?

Không, theo kế hoạch này. Model chạy trên tài khoản Claude hay ChatGPT của chính user; chỉ các dịch vụ trả phí mà agent kích hoạt, như render cloud, mới bị tính phí như bình thường.

## Bước tiếp theo

Hãy bắt đầu từ phần đã có: [biến app iOS Swift thành MCP server qua Wi-Fi](/blogs/swift-ios-app-mcp-server-wifi). Với endpoint MCP có bảo vệ OAuth trên một server thường, xem [deploy MCP server bằng Next.js](/blogs/deploy-mcp-server-nextjs-coolify), còn một cách khác để truy cập máy từ xa là [chạy Claude Code từ xa qua Cloudflare Tunnel](/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel). App đứng sau kế hoạch này là AI Video Editor của [Subclip](subclip:inline-mcp-relay).
