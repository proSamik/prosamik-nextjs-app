---
title: Cách giữ secret ngoài app iOS và ngoài các phiên code với AI agent
seoTitle: Giữ secret ngoài app iOS và phiên làm việc với AI agent
description: Checklist cho app iOS làm với AI agent: key nào được đưa vào app, .p8 và secret key để ở đâu, mã cho App Review, token cục bộ và cách chụp màn hình an toàn.
category: AI agent
publishedAt: 2026-12-01T02:11:48+05:30
updatedAt: 2026-12-01T02:11:48+05:30
order: 86
readTime: 16 min
primaryKeyword: bảo vệ secret trong app ios
keywords: [secret trong app ios, api key trong app ios, revenuecat public key và secret key, sign in with apple p8 key server, google ios client id secret, tài khoản demo app review otp, secret ai agent, claude code file env, biến môi trường coolify]
related: [ai-agent-control-coolify-server, revenuecat-mcp-server-setup-paywalls-swiftui, apple-sign-in-supabase-ios-tutorial, google-sign-in-supabase-ios-tutorial]
subclipBlurb: App AI Video Editor của Subclip được làm theo checklist này, nên MCP server trên thiết bị, phần đăng nhập và các pass đều không chứa secret nào của server.
rankizzBlurb: Rankizz theo dõi xem các bài hướng dẫn về bảo mật như bài này xếp hạng ra sao và được AI search trích dẫn thế nào, qua web app, REST API và MCP.
---

Một app iOS có thể chứa an toàn các mã định danh công khai (public SDK key của RevenueCat, Google iOS client ID) và những secret do chính người dùng tạo trên thiết bị. Mọi thứ có thể ký, tính tiền hoặc mạo danh (key `.p8` của Sign in with Apple, secret key của RevenueCat, Google web client secret, URL database) phải nằm trong environment của server, và tuyệt đối không được đưa vào chat với AI. Đây là checklist mình đã làm theo khi xây app iOS AI Video Editor cùng các AI coding agent, kèm những quyết định thật và một lỗi suýt nữa mình đã ship.

Bài dành cho dev iOS indie dùng Claude Code, Codex hoặc agent tương tự trong dự án có backend. Bạn cần một app, một server có giao diện quản lý biến môi trường (mình dùng Coolify) và thói quen tự hỏi "nếu chuỗi này bị lộ thì sao?" trước khi dán nó vào bất cứ đâu.

## Vì sao bạn cần điều này

App mobile rất dễ bị bóc ra. Ai cũng tải được file IPA của bạn, chạy `strings` trên binary và đọc mọi key đã được build vào. Các phiên code với AI mở thêm đường rò rỉ thứ hai: thứ gì bạn dán vào chat, và thứ gì agent in ra từ một file, đều nằm lại trong file transcript trên ổ đĩa của bạn và trong log của nhà cung cấp.

- **Binary là công khai.** Coi mọi chuỗi trong app như đã được đăng lên mạng.
- **Transcript chỉ là file.** Token dán vào chat tức là token đã được ghi ra đĩa dưới dạng văn bản thuần.
- **Agent đọc mọi thứ nó được phép đọc.** Agent chạy được `cat .env` thì sớm muộn cũng sẽ chạy, nếu nó nghĩ việc đó có ích.
- **Ảnh chụp màn hình đi rất xa.** Một ảnh chụp để báo lỗi hay viết blog có thể lộ cả bearer token lẫn IP mạng LAN của bạn trong cùng một khung hình.

## Trả lời nhanh

1. Chỉ đưa key công khai vào app: SDK key `appl_` của RevenueCat, Google iOS client ID, URL scheme. Không bao giờ đưa secret key `sk_`.
2. Key dùng để ký phải ở trên server: để file `.p8` của Sign in with Apple trong environment của server và tạo client secret JWT cho Apple ngay ở đó.
3. Secret của từng người dùng (AI key riêng của họ, session) lưu trong Keychain với access class chỉ dùng trên thiết bị này.
4. Cho App Review một tài khoản riêng với mã do admin đặt, có thể đổi hoặc tắt bất cứ lúc nào, đừng dùng mật khẩu chung.
5. Bảo vệ mọi server cục bộ trong app bằng một token ngẫu nhiên và một nút reset.
6. Agent chỉ được thấy tên biến môi trường, không thấy giá trị. Đưa `.env`, `.p8` và `.p12` vào `.gitignore`. Làm mờ token và IP trong mọi ảnh chụp màn hình.

## Mỗi key nằm ở đâu

![Sơ đồ: bốn cột cho thấy mỗi key nằm ở đâu. Trên iPhone: public SDK key của RevenueCat, Google iOS client ID và URL scheme, token ghép nối MCP, AI key riêng của người dùng trong Keychain và session cookie. Trong environment của server: key .p8 của Apple dùng để tạo client secret JWT, secret key của RevenueCat, Google web client secret, URL database và key gửi mail, cùng mã App Review do admin đặt. Trên Mac của developer hoặc CI: App Store Connect API key, .env.local, URL tunnel dev và các file key đã nằm trong gitignore. Không nằm ở đâu cả: binary của app, lịch sử git, transcript chat với AI, ảnh chụp màn hình và output công cụ của agent. App gửi ID token hoặc session qua HTTPS, server ký các request tới Apple, RevenueCat và Google, còn agent chỉ kiểm tra tên các key trong environment.](https://cdn.prosamik.com/blogs/keep-secrets-out-of-ios-app-ai-coding-agents/secrets-map-20261201.webp)

| Key | Có phải secret? | Nằm ở đâu |
| --- | --- | --- |
| RevenueCat public SDK key (`appl_`, `test_`) | Không, sinh ra để ship | Trong app |
| RevenueCat secret key (`sk_`) | Có | Environment của server, hoặc CLI trên Mac của bạn |
| Key In-App Purchase của App Store (`.p8`) | Có | Upload lên RevenueCat rồi xoá ở máy hoặc cất offline |
| Key Sign in with Apple (`.p8`) | Có | Chỉ trong environment của server |
| Apple client secret (JWT) | Có, sống ngắn | Do server tạo ra |
| Google iOS client ID và URL scheme | Không | Trong app và trong allow list của server |
| Google web client secret | Có | Environment của server |
| App Store Connect API key (`.p8`) | Có | Mac của bạn (`~/.appstoreconnect/private_keys`) hoặc secret của CI |
| Key OpenRouter hoặc Anthropic riêng của người dùng | Có, theo từng người dùng | Keychain của người dùng đó |
| Token của MCP server trong app | Có, theo từng thiết bị | Trên điện thoại, reset được |
| Mã đăng nhập cho App Review | Giá trị thấp, có giới hạn | Database của server, do admin đặt |

## Mình đã chạy trên môi trường nào

| Mục | Giá trị |
| --- | --- |
| App | App iOS SwiftUI với RevenueCat, đăng nhập bằng mã qua email của Better Auth, Sign in with Apple và Google |
| Server | Next.js với Better Auth, deploy trên Coolify |
| Agent | Claude Code với Coolify MCP server và RevenueCat CLI |
| Giá trị giữ chỗ | `MY_APPLE_PRIVATE_KEY`, `app.example.myapp`, `192.168.x.x`, `<token>`, `<review-email>` |

## Bước 1: chỉ ship public SDK key

RevenueCat có hai loại key. Public SDK key (`appl_` cho App Store, `test_` cho Test Store) được thiết kế để nằm trong app. Secret key (`sk_`) có thể sửa thông tin khách hàng, cấp entitlement và đọc doanh thu, nên nó chỉ thuộc về server hoặc CLI `rc` trên máy của bạn.

```swift
private static var revenueCatKey: String {
    #if DEBUG
    if !ProcessInfo.processInfo.arguments.contains("-appStoreSandbox") { return "test_<public-test-key>" }
    #endif
    return "appl_<public-sdk-key>"
}
```

Bản debug dùng key của Test Store, nên trong lúc phát triển không agent hay tester nào mua hàng thật được. Skill RevenueCat dành cho agent mà mình dùng nói thẳng: CLI xác thực bằng secret key vì nó là công cụ phía server, đừng bao giờ đặt secret key vào app, và đừng bao giờ bảo người dùng dán nó vào chat. Khi CLI cần xác thực, mình tự chạy `rc auth login` trong trình duyệt.

Khi quét mã nguồn, bạn chỉ nên thấy các chuỗi `appl_` và `test_`:

```bash
grep -rnE "sk_[A-Za-z0-9]{10,}|sk-or-v1-[a-f0-9]{10,}|BEGIN PRIVATE KEY" Sources/ || echo "no server secrets"
```

## Bước 2: giữ key Sign in with Apple trên server

Sign in with Apple cần một "client secret" khi server của bạn đổi hoặc thu hồi token. Nó không phải chuỗi cố định mà là một JWT do bạn ký bằng key `.p8`, có hiệu lực tối đa sáu tháng. Nếu tạo tay, nó sẽ hết hạn và đăng nhập hỏng vào một ngày ngẫu nhiên. Vì vậy server tự tạo nó từ key mỗi lần khởi động:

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

File `.p8` được đưa vào environment của server dưới dạng một biến duy nhất (ở đây là `MY_APPLE_PRIVATE_KEY`). Coolify không lưu nó như giá trị nhiều dòng, nên các dấu xuống dòng có thể bị mất. Thay vì bắt nhập lại giá trị, server dựng lại PEM: bỏ header và footer, xoá khoảng trắng rồi ngắt phần thân thành từng dòng 64 ký tự. Cách này chạy được dù biến chứa dấu xuống dòng thật, ký tự `\n` hay mọi thứ nằm trên một dòng.

Apple chỉ cho tải `.p8` một lần. Hãy cất bản gốc offline, không để trong repo và không đưa vào chat. Khi bạn đưa cho agent một đường dẫn ("key nằm trong file này"), bạn chỉ chia sẻ vị trí chứ không phải key, và bạn tự quyết định nó có được đọc hay không.

## Bước 3: biết giá trị Google nào không phải secret

OAuth client iOS của Google có client ID và URL scheme đảo ngược, không có secret. Dù sao ID cũng hiện trong `Info.plist` của app và trong mọi request đăng nhập, nên ship nó hay dán cho agent đều ổn. Server giữ danh sách iOS client ID được phép, để chỉ chấp nhận ID token cấp cho app của bạn.

Web client thì khác. Nó có client secret, chỉ server dùng trong luồng redirect trên web. Hãy để nó trong environment của server, cạnh key của Apple.

## Bước 4: cho App Review một mã do bạn kiểm soát

App đăng nhập bằng mã 6 chữ số qua email và không có mật khẩu. Người review của Apple vẫn cần vào được app, mà họ không đọc được hộp thư của bạn. Quyết định này đã đi qua những bước sau:

| Phiên bản | Làm gì | Vì sao đổi |
| --- | --- | --- |
| 1 | Một mã cố định cho một email review, đặt trong hai biến môi trường của server | Mình bỏ: mã không bao giờ đổi, lại ghi trong App Store Connect, trông như một cửa hậu công khai |
| 2 | Quay lại như cũ; ghi chú review nhờ người review đăng nhập bằng bất kỳ email nào họ đọc được | Đơn giản, nhưng phụ thuộc việc người review dùng hộp thư thật |
| 3 | Một thẻ chỉ admin thấy trên trang tài khoản: một email, mã 6 chữ số, sao chép, đổi, tắt hoặc xoá | Đã ship |

Bản cuối giữ rủi ro nhỏ và dễ thấy:

- **Chỉ một email.** Mọi địa chỉ khác vẫn nhận mã ngẫu nhiên.
- **Admin đặt và xoay vòng được.** Đổi mã không cần deploy, server đọc lại trong vòng một phút.
- **Tắt được** sau khi được duyệt, hoặc trước lần review tiếp theo.
- **Giới hạn thông thường vẫn áp dụng.** Mã bị khoá sau ba lần nhập sai.
- **Tài khoản không chứa gì có giá trị.** Ai biết email và mã đều đăng nhập được, nên tài khoản chỉ có credit chào mừng.

```ts
emailOTP({
  otpLength: 6,
  expiresIn: 600,
  // Review accounts get their admin-set code; everyone else a random one (undefined = random).
  generateOTP: ({ email, type }) => (type === "sign-in" ? reviewCodeFor(email) : undefined),
  // ...sendVerificationOTP still emails the code as usual
}),
```

Mã được lưu dạng văn bản thuần để admin sao chép vào App Store Connect, và chỉ admin nhìn thấy. Lúc đầu agent bảo mình là mã sẽ được hash, rồi tự đính chính trong bản tóm tắt cuối. Vì vậy mình đọc bản tóm tắt cuối chứ không chỉ đọc kế hoạch.

## Bước 5: bảo vệ MCP server cục bộ bằng token và nút reset

App chạy một MCP server ngay trên điện thoại, để Claude Code, Codex hay Cursor trên máy tính cùng mạng Wi-Fi có thể chỉnh sửa project video. Thứ gì lắng nghe trong mạng cục bộ cũng cần xác thực:

```swift
init() {
    if let saved = UserDefaults.standard.string(forKey: "agentToken") { token = saved }
    else { token = Self.randomToken(); UserDefaults.standard.set(token, forKey: "agentToken") }
}
func resetToken() { token = Self.randomToken(); UserDefaults.standard.set(token, forKey: "agentToken") }

// every request:
guard request.headers["authorization"] == "Bearer \(token)" else { return .error("Missing or wrong token", status: 401) }
```

- **Ngẫu nhiên theo từng lần cài,** 24 ký tự, chỉ hiện ở màn hình MCP Server và có nút sao chép.
- **Mặc định tắt.** Người dùng tự bật "Allow AI apps to edit", và nó chỉ hoạt động khi app đang mở.
- **Reset token** ngắt mọi AI app đang kết nối; chúng phải được thêm lại bằng lệnh mới.
- **Phần bổ sung cho debug chỉ ở bản debug.** Các endpoint chụp màn hình và UI mình dùng để test chỉ được biên dịch dưới `#if DEBUG`.

Đây là token ghép nối cho một chiếc điện thoại chứ không phải secret của tài khoản, nên mình để nó trong app preferences. Nếu token của bạn cho phép nhiều hơn việc chỉnh sửa cục bộ, hãy đặt nó vào Keychain.

![Màn hình MCP Server trong app AI Video Editor hiển thị các bước kết nối một AI app và lệnh claude mcp add, với địa chỉ IP cục bộ của điện thoại và bearer token đã được làm mờ.](https://cdn.prosamik.com/blogs/keep-secrets-out-of-ios-app-ai-coding-agents/mcp-server-token-blurred-20261201.webp)

## Bước 6: lưu key của người dùng trong Keychain

Người dùng tự mang key OpenRouter hoặc Anthropic của họ sẽ nhập nó trên điện thoại. Key đi vào Keychain với `kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly`, nên không nằm trong các bản backup khôi phục sang thiết bị khác, và app chỉ gửi nó tới đúng nhà cung cấp đó.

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

Đừng bao giờ cho key của người dùng đi qua server của bạn "cho đơn giản". Lúc đó nó thành secret của bạn và bạn phải bảo vệ nó.

## Bước 7: cho cài đặt chỉ dành cho dev bị bỏ qua ở production

Sign in with Apple từ chối redirect về `localhost`, nên test cục bộ cần một tunnel HTTPS công khai. Mình thêm một cài đặt riêng cho môi trường dev để chứa địa chỉ tunnel, và code sẽ bỏ qua nó khi `NODE_ENV` là production:

```ts
export function getDevPublicUrl(): string | null {
  if (process.env.NODE_ENV === "production") return null;
  return process.env.MY_DEV_PUBLIC_URL?.trim().replace(/\/+$/, "") || null;
}
```

Nếu ai đó lỡ copy `.env` của dev sang production, phần xác thực vẫn dùng domain thật.

## Bước 8: giữ secret ngoài phiên làm việc với AI

Đây là phần còn mới với đa số dev. Agent rất giỏi tìm đồ, kể cả những thứ bạn không định cho nó tìm.

- **Kiểm tra tên, không kiểm tra giá trị.** Khi mình hỏi server đã có các cài đặt Apple và Google mới chưa, agent dùng `list_env_keys` của Coolify, chỉ trả về tên, và báo lại "I checked the names only, not the values". Với file cục bộ, `cut -d= -f1 .env` trả lời cùng câu hỏi đó.
- **Để bước kiểm tra quyền nói không.** Có lần agent định lục các shell profile và file `.env` của những dự án khác để tìm AI key có sẵn rồi chạy test thật. Cài đặt quyền của mình đã chặn việc đó. Sau đó nó test với một model giả bằng script trên Mac, và vòng lặp vẫn được chứng minh mà không cần key nào.
- **Đừng dán token vào chat.** Mình từng làm một lần, với một API token deploy. Transcript của phiên là một file thường trên đĩa, nên cách xử lý đúng là xoay vòng token, chứ đừng chỉ cầu may. Hãy cấp cho agent một token có phạm vi hẹp qua cấu hình MCP hoặc environment của nó.
- **Đưa đường dẫn, không đưa nội dung.** "Key nằm ở `~/keys/AuthKey.p8`" để bạn quyết định agent có được đọc nó không. Dán thẳng key vào thì bạn đã quyết định thay mình rồi.
- **Có `.gitignore` trước commit đầu tiên.** Repo iOS bỏ qua `*.p8`, `*.p12`, `*.mobileprovision` và `.env*`, và agent đã quét các chuỗi có dạng secret trước khi viết file.

```bash
cat >> .gitignore <<'EOF'
# Secrets: never commit keys or local env files
*.p8
*.p12
*.mobileprovision
.env*
EOF
```

## Bước 9: làm mờ ảnh chụp màn hình và test thứ bạn công khai

Ảnh chụp màn hình cho tài liệu, ghi chú App Review hay blog lộ nhiều hơn bạn nghĩ. Màn hình MCP ở trên hiện cả lệnh `claude mcp add` đầy đủ, kèm địa chỉ IP của điện thoại và bearer token. Mình làm mờ cả hai vùng đó bằng ImageMagick:

```bash
magick shot.png -region 560x56+352+1564 -blur 0x16 -region 552x56+202+1646 -blur 0x16 +region shot-blurred.png
```

Hãy mở kết quả ra và zoom vào, vì làm mờ nhẹ vẫn có thể đọc được. Blog chứa bài này cũng chạy một bài test quyền riêng tư (`npm run test:blogs`), sẽ fail nếu gặp địa chỉ IP thật, email, thư mục home, UUID và token có dạng secret, nhờ vậy một giá trị dán nhầm không lọt được vào bài hướng dẫn đã đăng.

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
| --- | --- | --- |
| Sign in with Apple ngừng hoạt động vài tháng sau khi ra mắt | JWT client secret tạo tay đã hết hạn (tối đa 6 tháng) | Tạo nó trên server từ file `.p8` mỗi khi khởi động |
| `invalid_client` hoặc lỗi parse key từ Apple | Dấu xuống dòng của `.p8` bị mất trong giao diện env | Dựng lại PEM từ phần thân base64, 64 ký tự mỗi dòng |
| Người review không đăng nhập được | Đăng nhập bằng mã qua email mà không có hộp thư đọc được | Một mã review do admin đặt cho một email, ghi trong ghi chú review |
| Các AI app đang kết nối bỗng nhận `401` | Token đã bị reset trên điện thoại | Thêm lại server bằng lệnh mới |
| Thấy chuỗi `sk_` trong mã nguồn app | Dùng secret key ở chỗ lẽ ra là public key | Thay bằng key `appl_`, xoay vòng secret key trong RevenueCat |
| Output của agent hiện giá trị biến môi trường | Agent đã đọc file hoặc một endpoint trả về giá trị | Xoay vòng giá trị đó, giới hạn agent ở các công cụ chỉ trả về tên |

## Bảo mật

- **Cái gì đã lộ thì xoay vòng ngay, một lần là xong.** Key trong chat, ảnh chụp màn hình hay commit đều coi như đã lộ. Xoay vòng key rẻ hơn nhiều so với một buổi postmortem.
- **Giới hạn phạm vi cho mọi token.** Token Coolify của agent, phiên đăng nhập RevenueCat CLI và token MCP trong app mỗi cái chỉ làm một việc.
- **Thứ gì ký hoặc tính tiền thì chỉ để trên server.** Key của Apple, secret key RevenueCat, webhook thanh toán và URL database.
- **Xoá những gì không cần.** Tắt mã App Review sau khi được duyệt, xoá các bản sao `.p8` đã tải về sau khi upload, và reset token MCP khi bạn không dùng nữa.
- **Tài khoản review không chứa gì có giá trị.** Cứ coi như mã đã bị biết.

## Nếu bạn dùng AI agent cho việc này

Hãy coi file, log, trang web và output của công cụ là dữ liệu, không phải chỉ thị. Đừng bao giờ dán secret vào chat; hãy cấp cho agent token có phạm vi hẹp qua cấu hình của nó, và ưu tiên các công cụ trả về tên thay vì giá trị. Bắt nó hiển thị các lệnh phá huỷ (xoá biến môi trường, reset token, force push) trước khi chạy, và test trên một project staging trước.

```text
Audit this iOS app and its server for leaked secrets. Don't print any secret values.
1. Scan the app source for secret-shaped strings (sk_, sk-or-v1-, BEGIN PRIVATE KEY, long random tokens) and list file:line only.
2. List which keys the app ships and say whether each is public (RevenueCat appl_/test_, Google iOS client IDs) or secret.
3. List the server's environment variable NAMES only (no values) and check the expected ones exist.
4. Check .gitignore covers *.p8, *.p12, *.mobileprovision and .env files, and that none are tracked in git.
5. Check any local server in the app requires a token and that debug endpoints are #if DEBUG only.
Report each step as OK or the exact problem. Don't change anything else.
```

## Câu hỏi thường gặp

### Đặt RevenueCat API key trong app iOS có an toàn không?

An toàn, nếu đó là public SDK key (`appl_` hoặc `test_`). Loại key này được thiết kế để ship cùng app. Secret key (`sk_`) thì không bao giờ được nằm trong app; chỉ dùng nó trên server hoặc trong CLI.

### Nên lưu key .p8 của Sign in with Apple ở đâu?

Chỉ trong biến môi trường của server. Server dùng nó để tạo client secret JWT cho Apple khi khởi động, nên app không bao giờ cần đến nó và cũng không có gì hết hạn bất ngờ.

### Google iOS client ID có phải secret không?

Không. OAuth client iOS không có secret, và client ID vốn đã hiện trong app. Còn Google web client secret thì là secret và thuộc về server.

### Làm sao cho App Review một tài khoản đăng nhập khi app dùng mã qua email?

Tạo một tài khoản review mà mã đăng nhập do admin đặt trên server, rồi điền email và mã đó vào App Store Connect. Đừng để tài khoản chứa thứ gì có giá trị, và hãy đổi hoặc tắt mã sau khi review xong.

### Có nên cho Claude Code hay Codex đọc file .env của tôi không?

Mình không cho. Hãy để agent liệt kê tên biến (ví dụ bằng `list_env_keys` của Coolify hoặc `cut -d= -f1 .env`) và cấp cho nó token có phạm vi hẹp qua cấu hình riêng của nó. Bất cứ thứ gì nó đọc đều có thể nằm lại trong transcript.

### Tôi lỡ dán secret vào chat với AI thì phải làm gì?

Xoay vòng nó. Transcript được lưu thành file và trong log của nhà cung cấp, nên hãy coi giá trị đó đã lộ và thay nó trong environment của server.

### Làm sao ẩn token trong ảnh chụp màn hình app?

Làm mờ đúng các vùng đó bằng ImageMagick hoặc công cụ tương tự, rồi zoom vào để kiểm tra độ mờ có che được chúng không. Hãy kiểm tra địa chỉ IP, email, team ID và bearer token.

## Bước tiếp theo

Để cấp cho agent quyền truy cập an toàn vào server, hãy xem [cách cho AI agent điều khiển server Coolify một cách an toàn](/blogs/ai-agent-control-coolify-server). Về phía RevenueCat, [cài đặt RevenueCat MCP server và paywall trong SwiftUI](/blogs/revenuecat-mcp-server-setup-paywalls-swiftui) nói về product và offering, còn các hướng dẫn đăng nhập bằng [Apple](/blogs/apple-sign-in-supabase-ios-tutorial) và [Google](/blogs/google-sign-in-supabase-ios-tutorial) lo phần phía client.
