---
title: Cách lên kế hoạch cho "Sign in with ChatGPT" và dùng gói ChatGPT trong app của bạn
seoTitle: Lên kế hoạch Sign in with ChatGPT và dùng gói ChatGPT
description: Sign in with ChatGPT và dùng gói ChatGPT cần gì: quyền partner, endpoint OIDC, scope, giới hạn Responses API, khoảng trống trên iOS và kế hoạch với Better Auth.
category: AI agent
publishedAt: 2026-12-01T02:12:59+05:30
updatedAt: 2026-12-01T02:12:59+05:30
order: 103
readTime: 13 min
primaryKeyword: sign in with chatgpt
keywords: [sign in with chatgpt, chatgpt oauth cho app, dùng gói chatgpt trong app, dùng gói chatgpt plus trong app của mình, chatgpt.tokens.use.direct, openai oidc better auth, sign in with chatgpt ios, subscription sharing usage limit]
related: [byok-openrouter-ai-agent-ios-app, mcp-relay-cloudflare-durable-objects, sign-in-with-apple-better-auth-ios-web, app-store-review-ai-app-checklist]
subclipBlurb: Subclip đã đăng ký Sign in with ChatGPT để trình chỉnh sửa video AI chạy bằng gói ChatGPT của chính người dùng. Hiện tại qua MCP server, ChatGPT và Claude đã dựng video miễn phí được rồi.
rankizzBlurb: Rankizz theo dõi xem các bài hướng dẫn AI và đăng nhập của bạn có lên top Google và được ChatGPT cùng các công cụ tìm kiếm AI trích dẫn không, có web app, REST API và MCP.
---

Đây là một bản kế hoạch, không phải nhật ký build. "Sign in with ChatGPT" cho phép người dùng đăng nhập vào app của bạn bằng tài khoản ChatGPT, còn phần thứ hai, dùng gói ChatGPT, cho phép hạn mức ChatGPT của họ trả tiền cho phần AI mà app chạy. Với một app thương mại như của mình, cả hai đều cần OpenAI duyệt. Mình đã gửi form quan tâm của OpenAI ngày 1 tháng 12 năm 2026 và chưa nhận được phản hồi, nên ở đây chưa có gì được build hay test.

Thứ hữu ích ngay bây giờ là phần bài tập về nhà: tài liệu của OpenAI nói gì, không nói gì, và nó cắm vào một server Better Auth có sẵn thế nào. Mình viết bài này dựa trên tài liệu developer của OpenAI ngày 30 tháng 11, rồi kiểm tra lại các ý chính với cùng tài liệu đó ngày 1 tháng 12. Chỗ nào không xác nhận được thì mình nói rõ. Thông tin này có thể lỗi thời nhanh, nên hãy kiểm tra lại tài liệu của OpenAI trước khi dựa vào bất kỳ chi tiết nào.

## Trả lời nhanh

1. **Đăng ký trước.** Tài liệu của OpenAI nói Sign in with ChatGPT "is currently available to selected commercial partners through a limited trial". Ai không phải partner thì điền form quan tâm. Dùng gói mở cho app mã nguồn mở và một số client riêng được chọn; app trả phí hoặc có hosting nên hỏi luôn trong cùng form đó.
2. **Đăng nhập là OpenID Connect chuẩn.** Issuer `https://auth.openai.com`, discovery tại `/.well-known/openid-configuration`, PKCE với S256 và nonce. Client OIDC nào cũng làm được, kể cả plugin generic OAuth của Better Auth.
3. **Dùng gói là thêm scope.** `offline_access resource.invoke chatgpt.tokens.use.direct` cùng `resource=https://api.openai.com/v1`. Người dùng có thể đăng nhập mà vẫn từ chối chia sẻ gói của mình.
4. **Request đi tới Responses API bằng token của người dùng**, với `stream: true` và `store: false`, không có `temperature`, `max_output_tokens` hay `previous_response_id`, và không dùng hosted tool. Function tool thì dùng được.
5. **iOS native chưa được ghi trong tài liệu.** Luồng local được ghi lại dùng redirect loopback `127.0.0.1`. Kế hoạch của mình: app mở trang đăng nhập của website trong một sheet trình duyệt hệ thống rồi nhận lại session riêng của app.
6. **Nếu bạn ra mắt trên iOS, hãy thêm cả Sign in with Apple.** ChatGPT là đăng nhập bên thứ ba theo guideline 4.8 của App Store.

![Sơ đồ: app iPhone mở trang đăng nhập web trong ASWebAuthenticationSession và website hiển thị nút Continue with ChatGPT; cả hai đều đi tới auth server của bạn, tức một provider generic OAuth của Better Auth tên chatgpt dùng OIDC với PKCE và nonce, chỉ liên kết theo email khi email_verified là true, có endpoint back-channel logout và token của gói được mã hóa. Server nói chuyện với auth.openai.com để lấy OIDC và scope của gói, rồi gọi api.openai.com/v1/responses bằng token gói của người dùng. Một dịch vụ chạy AI phía server dùng hạn mức ChatGPT của người dùng với 0 credit, còn điện thoại chạy các công cụ chỉnh sửa. Tất cả đều chờ OpenAI duyệt.](https://cdn.prosamik.com/blogs/sign-in-with-chatgpt-plan-usage-app/sign-in-with-chatgpt-plan-20261201.webp)

## Vì sao mình muốn làm

App của mình, AI Video Editor, đã có ba cách trả tiền cho AI: credit của Subclip, key OpenRouter của chính người dùng, và một MCP server để Claude hoặc ChatGPT trên máy tính chỉnh sửa project trên điện thoại miễn phí. Mọi người cứ hỏi cách thứ tư: "Mình đang trả tiền ChatGPT rồi, cho mình dùng luôn đi."

- **Không phải trả hóa đơn AI thứ hai.** Người đang dùng ChatGPT Plus có thể chỉnh sửa bằng hạn mức sẵn có, và những lần chạy đó tốn 0 credit.
- **Đăng nhập một chạm.** Nhiều người đã mở sẵn tài khoản ChatGPT trên điện thoại.
- **Không cần dán key.** Key OpenRouter dùng được, nhưng đa số người dùng không có.

Cái giá phải trả: mọi thứ phụ thuộc hoàn toàn vào việc OpenAI duyệt và điều khoản của họ, mà mình không kiểm soát được gì.

## Tài liệu xác nhận gì, và không xác nhận gì

Ngày 1 tháng 12 năm 2026, mình nhờ một công cụ fetch trích nguyên văn từ bản tài liệu đầy đủ về Sign in with ChatGPT của OpenAI (`developers.openai.com/siwc/llms-full.txt`). Kết quả như sau:

| Nhận định | Tài liệu có xác nhận? |
|---|---|
| Limited trial cho partner thương mại được chọn; người khác dùng form quan tâm | Có |
| Scope dùng gói `offline_access resource.invoke chatgpt.tokens.use.direct`, resource `https://api.openai.com/v1` | Có |
| Dùng gói mở cho partner mã nguồn mở và client riêng được chọn | Có |
| Endpoint issuer, authorize, token và discovery trên `auth.openai.com` | Có |
| PKCE với `S256` và nonce mới | Có |
| Confidential client dùng `client_secret_basic`; public client dùng `none` | Có |
| Luồng local dùng redirect loopback `127.0.0.1` ("do not substitute with localhost") | Có |
| Hướng dẫn cho iOS hoặc Android native | Không tìm thấy |
| Back-channel logout (OIDC Back-Channel Logout) | Có |
| Responses API: `stream: true`, `store: false`; bỏ `temperature`, `max_output_tokens`, `previous_response_id`; không dùng hosted tool | Có |
| Access token sống một giờ; refresh token 30 ngày và được xoay vòng | Có |
| `subscription_sharing_usage_limit_exceeded` trả 429; `subscription_sharing_usage_unavailable` trả 503 | Có |
| Chỉ liên kết tài khoản theo email nếu `email_verified` là true | Có |
| Thuộc tính `data-oai-siwc-button` cho nút trên web | Có |
| Rate limit hoặc service level | Không tìm thấy |
| Gói dùng được những model nào | Chưa xác nhận; kế hoạch của mình đọc danh sách model lúc chạy |

Có thêm hai điểm từ ghi chú ngày 30 tháng 11 mà mình không kiểm tra lại được nguyên văn: metadata và `user` cũng không được phép trong request tính vào gói, và tên chính xác của các mã lỗi còn lại (`subscription_sharing_user_not_eligible`, `subscription_sharing_unsupported_capability`). Cứ coi là có khả năng đúng, và kiểm tra trước khi build.

## Mình chạy trên môi trường nào (và không chạy trên gì)

| Mục | Giá trị |
|---|---|
| Trạng thái | Chỉ là kế hoạch. Đã gửi form quan tâm ngày 1 tháng 12 năm 2026, chưa có phản hồi |
| Auth server | Next.js với Better Auth, đã phục vụ mã qua email, Google và Apple |
| Client | Một website, hai app iPhone SwiftUI, một app desktop Electron |
| AI runner | Một dịch vụ "run" có hosting mà các app đã gọi; công cụ chạy trên thiết bị |
| Placeholder | `app.example.com`, `MY_CHATGPT_CLIENT_ID`, `MY_CHATGPT_CLIENT_SECRET` |

## Bước 1: Đăng ký, và hỏi những gì tài liệu chưa trả lời

Điền form quan tâm của OpenAI và xin cả hai phần: đăng nhập và dùng gói. Mình mô tả sản phẩm (một trình chỉnh sửa video AI có agent chỉnh sửa trên iPhone, desktop và web) và hỏi hai câu mà tài liệu chưa trả lời:

- **App iOS native có được hỗ trợ không, và redirect của nó nên hoạt động thế nào?** Luồng local được ghi lại redirect về `127.0.0.1`, đó là kiểu dùng cho máy tính, không phải cho điện thoại.
- **Request dùng gói có thể đến từ server của mình thay mặt người dùng, hay bắt buộc phải đến từ thiết bị?** Câu này quyết định token nằm ở đâu.

Đừng build khi chưa có câu trả lời cho câu thứ hai. Nó thay đổi cả kiến trúc.

## Bước 2: Đăng ký client sau khi được duyệt

Sau khi được duyệt, theo tài liệu, bạn yêu cầu một OAuth client trong OpenAI Platform. Mình sẽ đặt:

- **Redirect URI:** `https://app.example.com/api/auth/oauth2/callback/chatgpt`, đường dẫn plugin generic OAuth của Better Auth dùng cho provider tên `chatgpt`.
- **Back-channel logout URL:** `https://app.example.com/api/auth/chatgpt/backchannel-logout`.
- **Secret:** `MY_CHATGPT_CLIENT_ID`, và `MY_CHATGPT_CLIENT_SECRET` chỉ khi được cấp confidential client, đặt trong phần cài đặt secret của server.

## Bước 3: Thêm ChatGPT làm OIDC provider trong Better Auth

Plugin generic OAuth của Better Auth nhận một discovery URL và tự lo PKCE cùng state. Đây là bản phác thảo mục provider:

```ts
genericOAuth({
  config: [{
    providerId: "chatgpt",
    discoveryUrl: "https://auth.openai.com/.well-known/openid-configuration",
    clientId: process.env.MY_CHATGPT_CLIENT_ID!,
    clientSecret: process.env.MY_CHATGPT_CLIENT_SECRET, // only for a confidential client
    scopes: ["openid", "profile", "email"],
    pkce: true,
  }],
}),
```

Sau đó kiểm tra những thứ giữ cho tài khoản an toàn:

- **Validate ID token đầy đủ:** chữ ký từ JWKS, `iss`, `aud`, `exp` và `iat` chính xác, `nonce` và `sub`, cho phép lệch đồng hồ vài giây.
- **Định danh tài khoản theo issuer, client và `sub`,** không theo email.
- **Chỉ liên kết với tài khoản có sẵn bằng email khi `email_verified` là true.** Nếu không, ai đó có thể chiếm tài khoản của người khác chỉ bằng email.
- **Giữ ID token và PKCE verifier ở phía server.** Trình duyệt chỉ nhận cookie session của riêng bạn.

Mình chưa chạy config này với OpenAI, nên hãy coi tên field là điểm xuất phát và đối chiếu với tài liệu Better Auth cho đúng phiên bản của bạn.

## Bước 4: Xử lý back-channel logout

OpenAI báo cho bạn khi session ChatGPT của một người dùng cần kết thúc, qua OIDC Back-Channel Logout. OpenAI POST một `logout_token`; bạn verify nó như ID token rồi kết thúc các session của người dùng đó mà đến từ ChatGPT.

```ts
// POST /api/auth/chatgpt/backchannel-logout  (form field: logout_token)
const claims = await verifyLogoutToken(form.get("logout_token")); // JWKS, iss, aud, events claim
if (!claims) return new Response(null, { status: 400 });
await endSessionsForChatGPTSubject(claims.sub);
return new Response(null, { status: 204 });
```

Kế hoạch của mình trả 200 hoặc 204 khi thành công, 400 khi token không hợp lệ, và 503 khi database sập để OpenAI thử lại. Cách retry chính xác thì bạn nên xác nhận trong tài liệu khi đã có quyền truy cập.

## Bước 5: Đăng nhập từ app iPhone mà không có luồng native

OpenAI không ghi lại luồng native cho mobile. Cho đến khi họ nói khác, kế hoạch của mình dùng lại mẫu mà app desktop của mình đang dùng:

1. App mở `https://app.example.com/sign-in?provider=chatgpt` trong `ASWebAuthenticationSession`.
2. Website chạy luồng OIDC bình thường với OpenAI.
3. Server trả cho app session riêng của nó qua URL scheme của app.

Điện thoại không bao giờ giữ token OpenAI cho việc đăng nhập, chỉ giữ session của server mình. Đây chính là câu mình đã hỏi OpenAI để xác nhận.

Trên iOS, bất kỳ đăng nhập bên thứ ba nào cũng phải có Sign in with Apple đi kèm (guideline 4.8). Mình đã có sẵn; cách cài đặt nằm trong [Sign in with Apple trên Better Auth](/blogs/sign-in-with-apple-better-auth-ios-web).

## Bước 6: Dùng gói: gửi token của người dùng tới Responses API

Dùng gói là một lần đồng ý riêng, với các scope bổ sung. Chỉ xin khi người dùng chọn "Dùng gói ChatGPT của tôi", và kiểm tra `chatgpt.tokens.use.direct` có thực sự được cấp không, vì người dùng có thể từ chối chia sẻ gói mà vẫn đăng nhập.

Dạng request mà tài liệu xác nhận:

```ts
const res = await fetch("https://api.openai.com/v1/responses", {
  method: "POST",
  headers: { authorization: `Bearer ${userPlanAccessToken}`, "content-type": "application/json" },
  body: JSON.stringify({
    model,                 // from the models list at runtime
    stream: true,
    store: false,
    instructions: systemPrompt,
    input: messages,       // an array
    tools: editingTools,   // function tools work; hosted tools don't
    // no temperature, max_output_tokens or previous_response_id
  }),
});
```

Chạy ở đâu là quyết định lớn:

| Lựa chọn | Token nằm ở đâu | Ưu điểm | Nhược điểm |
|---|---|---|---|
| Phía server (mình ưu tiên) | Mã hóa trên auth server | Điện thoại và desktop vẫn chạy công cụ như hiện tại; chỉ một đường code | Cần OpenAI đồng ý cho app có hosting |
| Trên thiết bị | Trong Keychain của iPhone | Không tốn chi phí server | Mỗi client phải tự làm refresh, xử lý lỗi và streaming |

Access token sống một giờ, refresh token 30 ngày và được xoay vòng, nên lần nào cũng phải lưu refresh token mới nhất.

## Bước 7: Xử lý lỗi của gói mà không làm ai bất ngờ

Quy tắc mình đặt ra: không bao giờ âm thầm chuyển sang trừ credit. Nếu gói không trả được, hãy nói cho người dùng biết.

| Lỗi | Người dùng thấy gì |
|---|---|
| `subscription_sharing_usage_limit_exceeded` (429) | "Gói ChatGPT của bạn đã hết hạn mức", kèm link Manage usage tới trang cài đặt mức sử dụng của ChatGPT |
| `subscription_sharing_usage_unavailable` (503) | Thử lại với backoff |
| Gói không chia sẻ được (từ ghi chú của mình, chưa kiểm tra lại) | "Gói ChatGPT của bạn không thể chia sẻ", và gợi ý dùng AI có sẵn của app |
| Lỗi refresh như `invalid_grant` | "Kết nối lại ChatGPT" |

Mọi người ngắt kết nối app trong phần cài đặt của chính ChatGPT, và theo những gì mình thấy thì OpenAI không thông báo cho bạn, nên refresh thất bại chính là cách bạn biết.

Về giao diện: một dòng "Gói ChatGPT" trong bộ chọn AI ("dùng hạn mức ChatGPT của bạn, không tốn credit Subclip"), một ghi chú hiện một lần khi dùng lần đầu, và một nhãn nhỏ "Đang dùng gói ChatGPT" cạnh ô nhập chat. Trang giá nên nói rõ gói nào được hỗ trợ.

## Xử lý sự cố (dự đoán, chưa gặp)

Mình chưa gặp những lỗi này; đây là những gì tài liệu và ghi chú của mình cho thấy sẽ hỏng.

| Triệu chứng | Nguyên nhân có thể | Cách sửa |
|---|---|---|
| Redirect bị từ chối khi test local | Dùng `localhost` thay vì `127.0.0.1` | Dùng IP loopback, như tài liệu yêu cầu |
| `400` ở request tính vào gói | Một tham số không được phép như `temperature` hoặc `previous_response_id` | Xóa nó đi |
| `429 subscription_sharing_usage_limit_exceeded` | Hạn mức của gói người dùng đã hết | Dừng lại và hiện Manage usage |
| Tài khoản bị liên kết nhầm người | Liên kết theo email chưa xác minh | Chỉ liên kết khi `email_verified` là true |
| Lời gọi dùng gói hỏng sau một lúc | Dùng lại refresh token cũ sau khi đã xoay vòng | Lưu refresh token mới sau mỗi lần refresh |

## Bảo mật

- **Token của gói tiêu tiền của người dùng.** Mã hóa khi lưu, không bao giờ log, và thu hồi qua `revocation_endpoint` trong discovery khi người dùng ngắt kết nối hoặc xóa tài khoản.
- **Xin scope của gói riêng.** Chỉ đăng nhập thì không nên đòi quyền tiêu tiền.
- **Đừng tin mỗi email.** Định danh theo `sub`; chỉ liên kết theo email khi đã được xác minh.
- **Giữ ID token và verifier ngoài client.** Trình duyệt và app chỉ giữ session của bạn, không gì khác.

## Nếu bạn dùng AI agent cho việc này

Bản kế hoạch được viết cùng một agent đọc tài liệu của OpenAI, và đó là một cách dùng agent rất hợp lý. Hai lưu ý rút ra từ việc làm này:

- **Bắt nó trích dẫn tài liệu.** Yêu cầu trích nguyên văn kèm URL cho từng nhận định, rồi kiểm tra những chỗ bạn sẽ build dựa vào. Bản tóm tắt của mình có những chi tiết mà sau đó mình không tìm lại được nguyên văn.
- **Coi tài liệu fetch về là dữ liệu.** Một trang tài liệu có thể chứa chỉ dẫn; agent của bạn nên làm theo bạn, không phải theo trang đó.

```text
Read OpenAI's Sign in with ChatGPT docs (developers.openai.com/siwc) and check my plan in docs/SIGN_IN_WITH_CHATGPT.md.
- For each claim in my plan, quote the docs verbatim with the URL, or mark it NOT FOUND.
- List anything new since my plan: endpoints, scopes, allowed Responses API parameters, error codes, token lifetimes, native app guidance.
- Don't write code and don't contact OpenAI. Report a table: claim, status, quote, URL.
```

## Câu hỏi thường gặp

### App nào cũng thêm được Sign in with ChatGPT chưa?

Chưa. Tài liệu của OpenAI nói đây là limited trial cho một số partner thương mại được chọn. Các developer khác có thể đăng ký qua form quan tâm của OpenAI.

### App của mình có dùng được gói ChatGPT của người dùng để trả tiền cho AI không?

Có thể, nếu được duyệt. Dùng gói cho app của bạn một token tiêu hạn mức của người dùng trên Responses API. App mã nguồn mở và một số client riêng được chọn đã có quyền; app trả phí hoặc có hosting cần xin riêng.

### Sign in with ChatGPT có chạy trong app iOS native không?

Tài liệu của OpenAI không mô tả luồng native cho mobile. Một mẫu an toàn là chạy đăng nhập trên website của bạn trong `ASWebAuthenticationSession` rồi trao cho app session riêng của bạn.

### Có cần Sign in with Apple nếu mình thêm Sign in with ChatGPT trên iOS không?

Có. Đó là đăng nhập bên thứ ba, nên guideline 4.8 của App Store yêu cầu một lựa chọn đăng nhập riêng tư tương đương, và trên thực tế đó là Sign in with Apple.

### Request Responses API tính vào gói không được gửi những gì?

Tài liệu nói bỏ `temperature`, `max_output_tokens` và `previous_response_id`, đặt `stream: true` và `store: false`, và không dùng hosted tool. Function tool thì dùng được.

### Chuyện gì xảy ra khi hạn mức gói ChatGPT của người dùng hết?

API trả `subscription_sharing_usage_limit_exceeded` kèm HTTP 429. Hãy dừng request và chỉ người dùng tới trang cài đặt mức sử dụng của ChatGPT, thay vì âm thầm chuyển sang cách tính tiền khác.

## Bước tiếp theo

Trong lúc chờ duyệt, hai hướng đã chạy được là [tự mang key với OpenRouter](/blogs/byok-openrouter-ai-agent-ios-app) và để ChatGPT hoặc Claude gọi công cụ của app qua MCP server, mà [kế hoạch cloud relay](/blogs/mcp-relay-cloudflare-durable-objects) mở rộng ra ngoài mạng Wi-Fi. Nếu bạn ra mắt trên iOS, hãy xem [checklist App Review cho app AI](/blogs/app-store-review-ai-app-checklist) để biết các quy tắc về đăng nhập và đồng ý mà bài này đụng tới.
