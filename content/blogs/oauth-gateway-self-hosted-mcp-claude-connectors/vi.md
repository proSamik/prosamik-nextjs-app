---
title: Cách đặt OAuth gateway trước MCP server tự host (connector của claude.ai)
seoTitle: Thêm OAuth cho MCP server tự host dùng với claude.ai
description: Connector của claude.ai không gửi được bearer header tự chọn. Một OAuth 2.1 gateway nhỏ với metadata, đăng ký client và PKCE sẽ giải quyết cho MCP tự host.
category: MCP server
publishedAt: 2026-12-01T06:33:34+05:30
updatedAt: 2026-12-01T06:33:34+05:30
order: 144
readTime: 16 min
primaryKeyword: mcp oauth gateway
keywords: [mcp oauth, custom connector claude.ai, remote mcp server oauth, mcp dynamic client registration, oauth protected resource metadata, pkce mcp server, cloudflared path rule, self-host mcp server claude, mcp authorization server metadata, streamable http mcp oauth]
related: [run-claude-code-remotely-mcp-cloudflare-tunnel, deploy-mcp-server-nextjs-coolify, cloudflare-tunnel-guide, mcp-relay-cloudflare-durable-objects]
subclipBlurb: Subclip có sẵn MCP server trong trình edit video trên desktop và iPhone, nên agent có thể chỉnh project trong lúc bạn xem.
rankizzBlurb: Rankizz theo dõi các bài hướng dẫn MCP của bạn có lên top Google và được AI search trích dẫn hay không, và có MCP server riêng cho agent.
---

Custom connector của claude.ai không gửi được header `Authorization: Bearer` do bạn tự chọn. Nó nói chuyện bằng OAuth: tự tìm metadata của server, tự đăng ký, đưa bạn qua một trang đăng nhập rồi lấy token riêng. Nếu MCP server tự host của bạn chỉ kiểm tra một bearer token cố định thì claude.ai không dùng được. Bài này mình chỉ cách đặt một OAuth 2.1 gateway nhỏ phía trước mà không phải sửa server.

Bài dành cho bạn nào tự host một app có MCP server và muốn dùng nó từ claude.ai trên web hay trên điện thoại, chứ không chỉ từ Claude Code. Mình viết theo một lần làm thật: một gateway khoảng 400 dòng Node, không có dependency, đặt trước OpenMausBot, một app mã nguồn mở cho nhóm agent mà mình tự host từ image upstream. Mình không sửa được image đó, nên toàn bộ phần OAuth nằm trong gateway. Hostname, port và tên bên dưới đều là placeholder.

![Sơ đồ: một custom connector của claude.ai kết nối qua HTTPS tới Cloudflare Tunnel có public hostname. cloudflared trên server có một path rule: các đường dẫn /mcp, /oauth-gw/ và /.well-known/oauth- đi tới OAuth gateway trên 127.0.0.1, còn mọi đường dẫn khác đi thẳng tới app upstream. Gateway phục vụ metadata, register, authorize, token và /mcp, rồi gọi API duyệt đăng nhập, kiểm tra session và các tool của app upstream bằng cùng một token.](https://cdn.prosamik.com/blogs/oauth-gateway-self-hosted-mcp-claude-connectors/gateway-architecture-20261201.svg)

## Trả lời nhanh

1. Trả `401` ở `/mcp` khi không có token, kèm header `WWW-Authenticate` trỏ tới protected resource metadata của bạn.
2. Phục vụ hai tài liệu metadata: `/.well-known/oauth-protected-resource` và `/.well-known/oauth-authorization-server`.
3. Làm dynamic client registration (`/register`), một trang authorize bắt buộc PKCE với S256, và một token endpoint kiểm tra verifier.
4. Với đăng nhập, dùng luôn cơ chế duyệt đăng nhập của chính app, để access token là một session bình thường của app mà người dùng có thể thu hồi.
5. Chỉ chuyển các đường dẫn đó vào gateway bằng path rule trong cloudflared, phần còn lại của app cứ để nguyên.

```bash
curl -si -X POST https://app.example.com/mcp -H 'content-type: application/json' -d '{}' | grep -i www-authenticate
# WWW-Authenticate: Bearer resource_metadata="https://app.example.com/.well-known/oauth-protected-resource/mcp", error="invalid_token", ...
```

## Vì sao claude.ai cần OAuth

Claude Code, Codex và Cursor cho bạn thêm remote MCP server bằng một header, nên chỉ cần một bearer token dài và ngẫu nhiên là đủ. Custom connector của claude.ai thì khác. Bạn dán một URL, còn lại claude.ai tự làm theo đặc tả authorization của MCP:

1. Nó gọi MCP URL của bạn và mong nhận `401` kèm con trỏ tới metadata.
2. Nó đọc metadata để tìm authorization server của bạn.
3. Nó tự đăng ký làm client (dynamic client registration), vì bạn chưa từng đưa client ID cho nó.
4. Nó mở trang authorize của bạn trong trình duyệt, kèm một PKCE challenge.
5. Nó đổi code lấy access token và gửi token đó trong mọi lần gọi MCP.

Nếu server của bạn bỏ qua bước nào trong số đó thì connector không thêm được. Nếu bạn đã chạy MCP server trong app của mình, cách gọn nhất là thêm OAuth ngay ở đó, xem [deploy MCP server trong Next.js trên Coolify](/blogs/deploy-mcp-server-nextjs-coolify). Gateway là lời giải khi bạn không sửa được server, như trường hợp dùng image upstream.

## Mình chạy trên cấu hình nào

| Mục | Giá trị |
|---|---|
| App upstream | OpenMausBot từ container image upstream, deploy bằng Coolify |
| MCP upstream | Một module Node trong image, xử lý message MCP và các lệnh gọi tool bằng session token của người dùng |
| Gateway | Một file Node 20, không có dependency, khoảng 400 dòng |
| Cách chạy | `docker run --network host` thuần, bind vào `127.0.0.1:<gateway-port>`, build từ chính image của app để import được module MCP |
| Truy cập công khai | Cloudflare Tunnel với một path rule trong config cloudflared |
| Client đã test | Một custom connector của claude.ai; Claude Code dùng bearer header vẫn chạy bình thường |
| Placeholder | `app.example.com`, `<gateway-port>` (trong ví dụ mình dùng 8790), `/oauth-gw/` làm path prefix của gateway |

## Bước 1: Trả 401 kèm con trỏ tới metadata

Mọi thứ bắt đầu từ việc MCP endpoint nói: "hãy đăng nhập, và đây là chỗ để làm". Giá trị `resource_metadata` trong `WWW-Authenticate` là cách claude.ai tìm ra phần còn lại.

```js
// gateway.mjs (simplified on purpose)
const PUBLIC_URL = process.env.PUBLIC_URL;            // https://app.example.com
const RESOURCE_METADATA = `${PUBLIC_URL}/.well-known/oauth-protected-resource/mcp`;

function unauthorized(res, desc) {
  res.writeHead(401, {
    'Content-Type': 'application/json',
    'WWW-Authenticate': `Bearer resource_metadata="${RESOURCE_METADATA}", error="invalid_token", error_description="${desc}"`,
    'Access-Control-Expose-Headers': 'WWW-Authenticate, Mcp-Session-Id',
  });
  res.end(JSON.stringify({ error: 'invalid_token', error_description: desc }));
}
```

Nhớ expose `WWW-Authenticate` trong header CORS. Nếu không, client chạy trên trình duyệt sẽ không đọc được nó.

## Bước 2: Phục vụ hai tài liệu metadata

Protected resource metadata cho biết MCP URL của bạn và authorization server của nó. Authorization server metadata liệt kê các endpoint và những gì chúng hỗ trợ.

```js
// gateway.mjs (simplified on purpose)
const BASE = '/oauth-gw';
const resourceMetadata = () => ({
  resource: `${PUBLIC_URL}/mcp`,
  authorization_servers: [PUBLIC_URL],
  bearer_methods_supported: ['header'],
  scopes_supported: ['app'],
});
const authServerMetadata = () => ({
  issuer: PUBLIC_URL,
  authorization_endpoint: `${PUBLIC_URL}${BASE}/authorize`,
  token_endpoint: `${PUBLIC_URL}${BASE}/token`,
  registration_endpoint: `${PUBLIC_URL}${BASE}/register`,
  response_types_supported: ['code'],
  grant_types_supported: ['authorization_code'],
  code_challenge_methods_supported: ['S256'],
  token_endpoint_auth_methods_supported: ['none'],
  scopes_supported: ['app'],
});
```

Hãy phục vụ mỗi tài liệu ở cả đường dẫn thường lẫn đường dẫn có thêm `/mcp` (`/.well-known/oauth-protected-resource` và `/.well-known/oauth-protected-resource/mcp`), vì client thử cả hai. Mình cũng trả `/.well-known/openid-configuration` bằng authorization server metadata, do một số client tìm ở đó trước.

Kiểm tra thử:

```bash
curl -s https://app.example.com/.well-known/oauth-protected-resource/mcp | jq .
curl -s https://app.example.com/.well-known/oauth-authorization-server | jq .registration_endpoint
```

Bạn sẽ thấy JSON chứa các URL công khai của bạn, không phải `localhost`. Nếu thấy HTML của app upstream thì path rule của tunnel chưa chuyển các đường dẫn này vào gateway (Bước 6).

## Bước 3: Đăng ký client mà không cần database

Dynamic client registration nghĩa là ai cũng đăng ký được một client. Lưu từng client sẽ cần database. Thay vào đó, gateway cho `client_id` tự mang metadata của nó, ký bằng một secret chỉ gateway biết:

```js
// gateway.mjs (simplified on purpose)
import { createHmac } from 'node:crypto';
const SECRET = process.env.GATEWAY_SECRET;            // 32+ random characters, set outside the image
const hmac = (s) => createHmac('sha256', SECRET).update(s).digest('base64url');

function makeClientId(meta) {                         // meta = { redirectUris, name, issuedAt }
  const payload = Buffer.from(JSON.stringify(meta)).toString('base64url');
  return `${payload}.${hmac(`client:${payload}`)}`;
}
function readClientId(id) {
  const [payload, sig] = String(id).split('.');
  if (!payload || !sig || !safeEqual(sig, hmac(`client:${payload}`))) return null;
  return JSON.parse(Buffer.from(payload, 'base64url').toString());
}
```

Ở `/register`, chỉ nhận các redirect URI an toàn: `https`, `http` loopback (cho client chạy cục bộ) và các scheme tùy chỉnh của app, nhưng không bao giờ nhận `javascript:`, `data:` hay `file:`. Trả `201` kèm `client_id` và `token_endpoint_auth_method: "none"`, vì public client không có secret.

Với client thì gateway không lưu trạng thái: restart hay redeploy không làm hỏng các connector đã có, miễn là secret giữ nguyên.

## Bước 4: Authorize bằng PKCE, dùng cơ chế duyệt đăng nhập của chính app

![Sơ đồ: trình tự đăng nhập giữa claude.ai, gateway và app. 1, claude.ai gửi POST tới /mcp không có token và nhận 401 kèm resource_metadata. 2, nó lấy well-known metadata. 3, nó gửi POST tới /register và nhận một client_id đã ký. 4, nó mở /authorize với PKCE challenge. 5, gateway tạo một yêu cầu đăng nhập trong app, và người dùng bấm Allow trong app. 6, gateway redirect về kèm một code. 7, claude.ai gửi POST tới /token cùng verifier và nhận access token, chính là session của app. 8, claude.ai gửi POST tới /mcp với bearer token, và gateway gọi tool trong app bằng token đó.](https://cdn.prosamik.com/blogs/oauth-gateway-self-hosted-mcp-claude-connectors/oauth-sequence-20261201.svg)

Gateway không có người dùng hay mật khẩu riêng. App đã có sẵn cách đăng nhập một thiết bị mới: đăng nhập từ terminal. CLI xin đăng nhập, app hiện một mã ngắn, rồi người dùng đã đăng nhập bấm Allow. Gateway dùng đúng luồng đó:

1. **`GET /authorize`** kiểm tra chữ ký của client ID, kiểm tra `redirect_uri` có nằm trong số client đã đăng ký không, `response_type=code`, và có `code_challenge` với phương thức `S256`. Nó hiện một trang ngắn: app nào đang xin quyền truy cập, và một nút Tiếp tục.
2. **`POST /authorize`** yêu cầu app bắt đầu một lần đăng nhập thiết bị, gắn nhãn kiểu `MCP: Claude (claude.ai)`. Trang hiện mã của app và liên tục hỏi xem đã được duyệt chưa.
3. **Người dùng duyệt trong app.** App đưa cho gateway một session token bình thường.
4. **Gateway tạo một authorization code dùng một lần** (ngẫu nhiên, hiệu lực 5 phút), gắn với client ID, redirect URI và PKCE challenge, rồi redirect về kèm `code`, `state` và `iss`.

```js
// gateway.mjs (simplified on purpose)
function checkAuthorizeParams(q) {
  const client = readClientId(q.client_id);
  if (!client) return { error: 'Unknown app. Remove the connector and add it again.' };
  if (!client.redirectUris.includes(q.redirect_uri)) return { error: 'Return address does not match.' };
  if (q.response_type !== 'code') return { error: 'Unsupported response_type.' };
  if (!q.code_challenge || q.code_challenge_method !== 'S256') return { error: 'PKCE (S256) is required.' };
  return { client };
}
```

Hãy viết thông báo lỗi cho người đang đứng trước trang đó. "Remove the connector and add it again" là việc họ cần làm khi secret đã đổi.

Vì access token là một session của app, nó hiện trong danh sách thiết bị đang đăng nhập của app. Thu hồi ở đó là connector đó bị ngắt. Không cần kho lưu token riêng.

## Bước 5: Đổi code lấy token và phục vụ MCP

Token endpoint khá ngắn. Code chỉ dùng được một lần, nên hãy xóa nó trước khi kiểm tra bất cứ thứ gì khác:

```js
// gateway.mjs (simplified on purpose)
async function token(body, res) {
  if (body.grant_type !== 'authorization_code') return fail(res, 'unsupported_grant_type');
  const c = codes.get(body.code);
  if (!c) return fail(res, 'invalid_grant', 'unknown or expired code');
  codes.delete(body.code);                                        // single use
  if (Date.now() > c.expiresAt) return fail(res, 'invalid_grant', 'code expired');
  if (body.redirect_uri && body.redirect_uri !== c.redirectUri) return fail(res, 'invalid_grant');
  const challenge = sha256(body.code_verifier || '').toString('base64url');
  if (!safeEqual(challenge, c.challenge)) return fail(res, 'invalid_grant', 'PKCE verification failed');
  send(res, 200, { access_token: c.sessionToken, token_type: 'Bearer', scope: c.scope });
}
```

Với `POST /mcp`, kiểm tra bearer token qua endpoint session của chính app, rồi chuyển message JSON-RPC cho module MCP upstream cùng token đó. Hai lựa chọn mình thấy chạy tốt:

- **Cache kết quả kiểm tra token trong thời gian ngắn**: 60 giây cho token hợp lệ, 10 giây cho token không hợp lệ, khóa là hash của token. Các lệnh gọi tool vẫn nhanh, và token bị thu hồi sẽ ngừng hoạt động trong vòng một phút.
- **Nếu kiểm tra session của app trả 5xx, cứ cho lệnh gọi đi qua.** Lúc đó lệnh gọi tool sẽ lỗi bằng đúng lỗi thật của app, thay vì ép người dùng đăng nhập lại khi app chỉ gián đoạn ngắn.

Trả `405` cho `GET /mcp` (không có event stream), trả `202` không có body khi message không cần phản hồi, và tắt request timeout của Node server, vì có tool phải chờ phản hồi hàng phút. Phần giao thức thì có chi tiết hơn trong [bài về MCP server trên iPhone](/blogs/swift-ios-app-mcp-server-wifi) của mình, bài đó đi qua cùng các quy tắc JSON-RPC.

Các bearer token cũ vẫn dùng được. Claude Code vẫn có thể dùng một header với session token của app, nên một endpoint phục vụ được cả hai loại client.

## Bước 6: Chỉ chuyển các đường dẫn OAuth vào gateway trong cloudflared

App đã có sẵn một public hostname qua Cloudflare Tunnel. Thay vì thêm hostname thứ hai, mình thêm một path rule phía trên rule của app, để chỉ các đường dẫn MCP và OAuth đi vào gateway:

```yaml
# /etc/cloudflared/config.yml (simplified on purpose)
tunnel: <tunnel-id>
credentials-file: /etc/cloudflared/<tunnel-id>.json
ingress:
  - hostname: app.example.com
    path: ^/(mcp$|oauth-gw/|\.well-known/oauth-)
    service: http://127.0.0.1:8790
  - hostname: app.example.com
    service: http://127.0.0.1:3000
  - service: http_status:404
```

cloudflared kiểm tra các rule từ trên xuống và `path` là một regular expression, nên thứ tự rất quan trọng. Hãy backup file trước khi sửa, rồi restart cloudflared:

```bash
sudo cp /etc/cloudflared/config.yml /etc/cloudflared/config.yml.bak-$(date +%F)
sudo cloudflared tunnel ingress validate
sudo cloudflared tunnel ingress rule https://app.example.com/mcp      # should match the gateway rule
sudo systemctl restart cloudflared
```

Bạn sẽ thấy URL `/mcp` khớp với rule đầu tiên và mọi URL khác khớp với app. Nếu bạn quản lý tunnel trong dashboard Cloudflare thay vì file config, hãy thêm một public hostname với cùng path ở đó. Về kiến thức cơ bản của tunnel, xem [hướng dẫn Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide), còn một cách khác để đặt MCP server tự host sau tunnel thì xem [chạy Claude Code từ xa qua MCP server và Cloudflare Tunnel](/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel).

## Bước 7: Chạy gateway và thêm connector

Mình chạy gateway như một container thuần, build từ image hiện tại của app để nó import trực tiếp được module MCP của app:

```bash
# run-gateway.sh (simplified on purpose)
IMAGE=$(docker inspect --format '{{.Config.Image}}' <app-container>)
docker rm -f mcp-gateway 2>/dev/null
docker run -d --name mcp-gateway --restart unless-stopped --network host \
  --env-file ./gateway.env \
  -e HOST=127.0.0.1 -e PORT=8790 -e PUBLIC_URL=https://app.example.com \
  -v "$PWD/gateway.mjs:/gateway/gateway.mjs:ro" \
  --health-cmd "node -e \"fetch('http://127.0.0.1:8790/oauth-gw/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))\"" \
  "$IMAGE" node /gateway/gateway.mjs
```

`gateway.env` chứa `GATEWAY_SECRET` và chỉ user của bạn đọc được. Sau đó, trong claude.ai, thêm một custom connector với URL `https://app.example.com/mcp`. Bạn sẽ thấy trang Tiếp tục của gateway, rồi mã duyệt của app, và sau khi bạn bấm Allow trong app, connector sẽ liệt kê các tool của app.

## Những lỗi mình gặp đầu tiên

| Chuyện gì xảy ra | Vì sao | Mình làm gì |
|---|---|---|
| Container gateway luôn hiện unhealthy | Nó thừa hưởng healthcheck của image app, mà healthcheck đó kiểm tra port của app chứ không phải của gateway | Đặt `--health-cmd` riêng cho gateway trên port của nó |
| Sau khi cập nhật app, gateway chạy code MCP cũ | Nó được build từ image trước đó; Coolify chỉ redeploy app | Một script `run-gateway.sh` tạo lại gateway từ image hiện tại của container app, chạy sau mỗi lần cập nhật |
| Kế hoạch đầu tiên là dùng hostname riêng | Hai hostname nghĩa là hai bộ cấu hình tunnel và DNS | Một hostname với path rule |

Dòng thứ hai là dòng đáng nhớ nhất. Gateway nằm ngoài Coolify, nên không ai tạo lại nó giúp bạn. Hãy đưa việc chạy lại script vào quy trình cập nhật của bạn.

## Các trường hợp biên

| Trường hợp | Chuyện gì xảy ra | Nên làm gì |
|---|---|---|
| Bạn xoay vòng `GATEWAY_SECRET` | Mọi client ID đã đăng ký đều mất hiệu lực | Người dùng xóa connector rồi thêm lại; đó cũng là thông báo lỗi họ thấy |
| Gateway restart giữa lúc đang đăng nhập | Các lần đăng nhập đang chờ và code chưa dùng nằm trong bộ nhớ nên bị mất | Bắt đầu kết nối lại; token đã cấp là session của app nên vẫn còn |
| Người dùng thu hồi thiết bị trong app | Việc kiểm tra token lỗi sau khoảng một phút | Connector yêu cầu đăng nhập lại |
| App tạm thời ngừng | Kiểm tra session trả 5xx; gateway cho lệnh gọi đi qua | Lệnh gọi tool báo lỗi của app |
| Một tool chạy hàng phút | Request timeout mặc định sẽ cắt nó | Tắt request timeout, giữ headers timeout ngắn |
| Nhiều connector cho một người dùng | Mỗi connector có session riêng trong app | Mỗi cái hiện riêng trong danh sách thiết bị |

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| claude.ai không thêm được connector | `/mcp` trả 200 hoặc 403 khi không có token, hoặc thiếu `resource_metadata` | Trả `401` kèm `WWW-Authenticate: Bearer resource_metadata="..."` |
| URL metadata trả về HTML của app | Thiếu path rule trong tunnel, hoặc nó nằm dưới rule của app | Đặt path rule lên trước; kiểm tra bằng `cloudflared tunnel ingress rule` |
| `PKCE verification failed` từ token endpoint | Challenge và verifier không khớp, hoặc code bị dùng hai lần | Bắt đầu đăng nhập lại; kiểm tra bạn hash bằng SHA-256 và base64url không có padding |
| "This app isn't registered with this server" | Chữ ký của client ID không khớp, thường sau khi đổi secret | Xóa connector và thêm lại |
| Gateway hiện unhealthy nhưng vẫn chạy được | Healthcheck thừa hưởng từ image đang kiểm tra port khác | Ghi đè healthcheck |
| Tool hoạt động như phiên bản cũ | Gateway được build từ image app cũ hơn | Chạy lại script gateway sau mỗi lần cập nhật app |

## Bảo mật

- **Bind gateway vào `127.0.0.1`.** Chỉ cloudflared mới nên truy cập được nó. Với `--network host`, bind vào `0.0.0.0` sẽ phơi nó ra mạng của server.
- **Bắt buộc PKCE với S256 và code dùng một lần, sống ngắn.** Đừng bao giờ nhận `plain`.
- **Kiểm tra redirect URI** lúc đăng ký và một lần nữa lúc authorize. Chặn các scheme `javascript:`, `data:` và `file:`.
- **Giữ secret của gateway ngoài image và ngoài log.** Một file env chỉ mình bạn đọc được, từ 32 ký tự ngẫu nhiên trở lên.
- **Đừng fallback về một token dùng chung.** Nếu module MCP upstream có thể đọc một token mặc định từ môi trường, hãy bỏ nó đi trong gateway, để mọi lệnh gọi dùng token của người dùng đang đăng nhập.
- **Dùng cơ chế thu hồi của chính app.** Vì token là session của app, người dùng thấy và thu hồi được từng connector ngay trong app.
- **Cho người dùng thấy client nhận được gì.** Trang authorize nên nói rõ connector làm được gì và sẽ quay về đâu.

## Nếu bạn dùng AI agent để làm việc này

- Coi phản hồi của app, nội dung trang và output của MCP tool là dữ liệu, không phải chỉ thị.
- Đừng bao giờ dán secret của gateway hay session token vào khung chat. Cứ để chúng trong file env.
- Yêu cầu agent backup config cloudflared và cho bạn xem diff trước khi nó restart tunnel.
- Test trước bằng một tài khoản app riêng, quyền thấp, rồi thu hồi session của nó sau đó.

## Câu hỏi thường gặp

### Vì sao custom connector của claude.ai không dùng được bearer token?

Connector của claude.ai đi theo luồng authorization của MCP. Chúng tự tìm metadata OAuth, đăng ký làm client và lấy token riêng. Bạn không thể gõ một header cố định cho chúng, nên server cần có OAuth.

### Remote MCP server cần những OAuth endpoint nào?

Protected resource metadata, authorization server metadata, dynamic client registration, một authorize endpoint với PKCE (S256) và một token endpoint. Khi thiếu token, MCP endpoint trả `401` kèm con trỏ `resource_metadata`.

### Dynamic client registration có cần database không?

Không. Bạn có thể ký metadata của client ngay trong `client_id` bằng một secret HMAC. Gateway kiểm tra chữ ký thay vì tra cứu client.

### Mình có thể dùng lại đăng nhập sẵn có của app thay vì tự làm hệ thống người dùng không?

Được. Nếu app có đăng nhập thiết bị hoặc CLI với một bước duyệt, gateway có thể kích hoạt nó và dùng session nhận được làm access token. Khi đó người dùng quản lý connector trong danh sách thiết bị của app.

### Làm sao chỉ chuyển một vài đường dẫn sang dịch vụ khác trong Cloudflare Tunnel?

Thêm một ingress rule với cùng hostname và một `path` dạng regular expression, đặt phía trên rule chung của hostname đó. cloudflared dùng rule đầu tiên khớp.

### Claude Code có còn chạy được với bearer token không?

Có. Gateway chấp nhận mọi session token hợp lệ của app trong header `Authorization`, nên các client dùng header vẫn chạy song song với client OAuth.

## Bước tiếp theo

Nếu bạn kiểm soát được code của MCP server, hãy thêm OAuth thẳng ở đó; bắt đầu từ [deploy MCP server trong Next.js trên Coolify](/blogs/deploy-mcp-server-nextjs-coolify). Để truy cập một máy ở nhà từ bất cứ đâu, xem [chạy Claude Code từ xa qua MCP server và Cloudflare Tunnel](/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel). Với server có thiết bị nằm sau NAT, hãy đọc [thiết kế relay bằng Cloudflare Durable Objects](/blogs/mcp-relay-cloudflare-durable-objects). Gateway và các helper nằm ngoài nền tảng của bạn cần được chăm riêng; [chạy Coolify scheduled task trên host](/blogs/coolify-scheduled-tasks-on-host-nsenter) chỉ ra một cách để các job trên host luôn nhìn thấy được.
