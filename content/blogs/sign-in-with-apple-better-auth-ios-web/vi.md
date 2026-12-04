---
title: Cách thiết lập Sign in with Apple cho app iOS và website trên một server Better Auth
seoTitle: Sign in with Apple cho iOS và web với Better Auth
description: Sign in with Apple cho hai app iOS và một website trên một server Better Auth: App ID nhóm chung, Services ID, client secret JWT, email relay, test ngrok.
category: Apple App Store
publishedAt: 2026-12-01T02:12:52+05:30
updatedAt: 2026-12-01T02:12:52+05:30
order: 88
readTime: 24 min
primaryKeyword: sign in with apple better auth
keywords: [better auth đăng nhập apple, sign in with apple ios và web, nhóm app id sign in with apple, apple services id return url, apple client secret jwt, sign in with apple localhost ngrok, apple private email relay spf, thu hồi sign in with apple khi xóa tài khoản]
related: [google-sign-in-ios-better-auth, apple-sign-in-supabase-ios-tutorial, launch-ios-app-app-store-connect-api-agent, cloudflare-tunnel-guide]
subclipBlurb: Hai app iPhone và website của Subclip dùng chung một cấu hình Sign in with Apple trên server Better Auth, nên một Apple ID là một tài khoản Subclip ở mọi nơi.
rankizzBlurb: Rankizz theo dõi xem các bài hướng dẫn về Apple và auth của bạn có lên top Google và được AI search trích dẫn không, có web app, REST API và MCP.
---

Làm xong bài này, hai app iPhone và một website đều có nút "Tiếp tục với Apple", và cùng một Apple ID sẽ vào cùng một tài khoản trên cả ba. App dùng sheet native của Apple rồi gửi ID token lên server của bạn. Website dùng redirect bình thường. Một server Better Auth kiểm tra cả hai, tự tạo client secret cho Apple, và thu hồi phiên đăng nhập Apple khi người dùng xóa tài khoản, điều mà App Review yêu cầu.

## Trả lời nhanh

1. **App ID:** bật Sign In with Apple cho cả hai app. Chọn một app làm **primary App ID**, rồi **nhóm** app kia vào với nó. Các app trong nhóm và website sẽ có cùng một Apple user ID.
2. **Services ID** cho website, cấu hình với primary App ID, domain của bạn và return URL `https://app.example.com/api/auth/callback/apple`.
3. **Key** đã bật Sign in with Apple. Tải file `.p8` một lần duy nhất và ghi lại Key ID.
4. **Email relay:** đăng ký domain gửi mail và mọi địa chỉ người gửi trong Sign in with Apple for Email Communication, nếu không người dùng chọn "Hide My Email" sẽ không bao giờ nhận được mail của bạn.
5. **Server:** tạo client secret JWT (ES256, `sub` = client ID) từ key lúc khởi động, rồi cấu hình provider `apple` của Better Auth với `clientId: servicesId` và `audience: [servicesId, ...bundleIds]`.
6. **App:** `ASAuthorizationAppleIDProvider` với nonce băm SHA-256, rồi gửi ID token và nonce gốc tới `POST /api/auth/sign-in/social`. Gửi luôn authorization code lên server để nó thu hồi được khi xóa tài khoản.
7. **Test local:** Apple từ chối `localhost`. Dùng một tunnel https, thêm nó vào Services ID, rồi trỏ base URL của Better Auth vào đó khi phát triển.

## Vì sao dùng một server cho tất cả

Website của mình đã có đăng nhập bằng mã qua email và Google. Thêm Google vào các app iPhone nghĩa là phải thêm cả Apple (guideline 4.8 của App Store yêu cầu có một cách đăng nhập tương đương, ưu tiên quyền riêng tư, bên cạnh các đăng nhập bên thứ ba). Mình không muốn mỗi app một bộ auth riêng:

- **Một tài khoản cho mỗi người.** Pass, credit và project đã đồng bộ nằm trên server. Nếu đăng nhập Apple ở app thứ hai tạo ra tài khoản mới, người dùng sẽ mất những gì đã mua ở app đầu tiên.
- **Một endpoint.** Cả hai app và website gọi cùng một instance Better Auth. Thêm app thứ ba chỉ là thêm một bundle ID vào biến môi trường.
- **Một chỗ để thu hồi.** Việc xóa tài khoản chạy trên server, nên server cũng là nơi nên giữ refresh token của Apple.

![Sơ đồ: app iPhone A và app iPhone B gửi ID token native, website dùng OAuth redirect tới /callback/provider, tất cả đi vào một server Better Auth, nơi audience của apple là Services ID cộng cả hai bundle ID, còn clientId của google liệt kê client web và hai client iOS. Account linking với các provider tin cậy ghép cùng một email vào cùng một tài khoản. Server xác minh token với Apple và Google và thu hồi token Apple khi xóa tài khoản.](https://cdn.prosamik.com/blogs/sign-in-with-apple-better-auth-ios-web/identity-architecture-diagram-20261201.webp)

Phần Google của sơ đồ nằm trong [Cách thêm đăng nhập Google vào app iOS với Better Auth](/blogs/google-sign-in-ios-better-auth).

## Môi trường mình đã chạy

| Mục | Giá trị |
|---|---|
| Server | Next.js với Better Auth 1.6.23, Postgres qua Drizzle, chạy trên Coolify |
| App | Hai app SwiftUI, `app.example.editor` (primary) và `app.example.captions` (trong nhóm) |
| Website | `app.example.com` và `www.app.example.com` |
| Tunnel local | ngrok với domain miễn phí đã đặt trước, `<your-subdomain>.ngrok-free.app` |
| Gửi email | Một dịch vụ email giao dịch trên domain gốc, SPF đã cấu hình sẵn |
| Placeholder | `<team-id>`, `<key-id>`, các tên biến `MY_APPLE_*` |

## Trước khi bắt đầu: các giá trị dùng trong bài

Gom chúng lại trước. Mỗi bước bên dưới đều dùng đến, và server cần chúng ở cuối. Hãy thay các giá trị mẫu bằng giá trị của bạn.

| Là gì | Giá trị mẫu dùng ở đây | Lấy giá trị thật ở đâu |
|---|---|---|
| Team ID | `<team-id>` (10 ký tự) | developer.apple.com, Membership details |
| Bundle ID của app đầu tiên (sẽ là primary) | `app.example.editor` | Xcode, target, General, Bundle Identifier |
| Bundle ID của app thứ hai (sẽ vào nhóm) | `app.example.captions` | Cùng chỗ đó, ở app thứ hai |
| Domain website | `app.example.com` (và `www.app.example.com`) | DNS của bạn |
| Services ID (client ID của website) | `app.example.web` | Bạn tự đặt ở Bước 3 |
| Return URL | `https://www.app.example.com/api/auth/callback/apple` | Đường dẫn callback của Better Auth trên site của bạn |
| Key ID | `<key-id>` (10 ký tự) | Hiện ra khi bạn tạo key ở Bước 4 |
| Địa chỉ người gửi | `noreply`, `hello`, `support` tại `app.example.com` | Code và template email của bạn |

Bạn cần vai trò **Account Holder** hoặc **Admin** trong tài khoản Apple Developer. Vai trò App Manager không sửa được identifier hay key.

## Bước 1: Bật Sign in with Apple cho app đầu tiên (primary App ID)

Apple cấp cho mỗi người một user ID cho mỗi team, nhưng chỉ các app trong cùng một nhóm mới thấy cùng một ID. App đầu tiên sẽ là "primary" của nhóm.

1. Mở **developer.apple.com**, đăng nhập, bấm **Account**, rồi **Certificates, IDs & Profiles**. (Link trực tiếp: developer.apple.com/account/resources/identifiers.)
2. Ở menu bên trái, bấm **Identifiers**. Danh sách hiển thị **App IDs**.
3. Bấm **app.example.editor**.
4. Cuộn danh sách **Capabilities** tới **Sign In with Apple** và tick vào ô của nó.
5. Bấm **Edit** bên cạnh. Một hộp thoại mở ra với hai lựa chọn.
6. Chọn **Enable as a primary App ID**, rồi bấm **Save** trong hộp thoại.
7. Bấm **Save** ở góc trên bên phải trang, rồi **Confirm** ở cảnh báo về provisioning profile.

Bạn sẽ thấy **Sign In with Apple** được tick, bên dưới có dòng "Primary App ID". Nếu nút **Edit** bị mờ, nghĩa là ô đó chưa được tick.

## Bước 2: Nhóm app thứ hai vào app đầu tiên

1. Quay lại **Identifiers**, bấm **app.example.captions**.
2. Tick **Sign In with Apple**, rồi bấm **Edit**.
3. Chọn **Group with an existing primary App ID**, và chọn **app.example.editor** trong menu. Bấm **Save**.
4. Bấm **Save** ở góc trên bên phải, rồi **Confirm**.

Bạn sẽ thấy "Grouped with app.example.editor" bên dưới capability.

Lưu một capability có thể làm provisioning profile mất hiệu lực. Automatic signing của Xcode sẽ tạo profile mới ở lần build tiếp theo nếu nó đăng nhập được (chuyện gì xảy ra khi không đăng nhập được thì xem Bước 9).

![Sơ đồ: primary App ID app.example.editor bật Sign in with Apple ở chế độ primary. App ID trong nhóm app.example.captions nằm dưới nó, Services ID web app.example.web dùng nó làm primary App ID cùng với domain và return URL, còn key .p8 được cấu hình cho nó và ký client secret JWT. Kết quả là một Apple user ID theo phạm vi team ở cả hai app và trên web, và không bao giờ được xóa primary App ID.](https://cdn.prosamik.com/blogs/sign-in-with-apple-better-auth-ios-web/apple-id-grouping-diagram-20261201.webp)

Đến đây mình có hai câu hỏi:

- **App trong nhóm có thể ra mắt trước app primary không?** Có. Việc nhóm chỉ là chia sẻ cấu hình. App primary không cần phát hành, thậm chí không cần submit, và mỗi app được review riêng. Mình định ra app trong nhóm trước.
- **Sau này có xóa primary được không?** Đừng xóa. App trong nhóm và Services ID đều phụ thuộc vào nó. Cứ giữ lại kể cả khi bạn không bao giờ phát hành app đó. Chuyển một trong các app sang tài khoản developer khác cũng khó hơn khi có app trong nhóm, vì các lượt đăng nhập Apple phải được migrate.

## Bước 3: Tạo và cấu hình Services ID (cho website)

Website không có bundle ID, nên Apple cho nó một Services ID. Đó sẽ là `client_id` của web.

**Tạo nó:**

1. Ở **Identifiers**, bấm dấu **+** màu xanh cạnh tiêu đề.
2. Chọn **Services IDs**, rồi **Continue**.
3. Điền:
   - **Description:** `Example web sign-in`. Apple hiển thị dòng này trên trang đăng nhập của họ ("Use your Apple Account to sign in to Example web sign-in"), nên hãy đặt cho dễ đọc.
   - **Identifier:** `app.example.web`.
4. Bấm **Continue**, rồi **Register**.

**Tìm lại nó.** Mặc định danh sách Identifiers chỉ hiện App ID. Mở dropdown ở **góc trên bên phải của danh sách** (đang ghi **App IDs**) và chuyển sang **Services IDs**. Mình đã mất một lúc vì tưởng mình chưa tạo được; thật ra nó chỉ bị lọc mất.

**Cấu hình nó:**

1. Với dropdown đang ở **Services IDs**, bấm **app.example.web**.
2. Tick **Sign In with Apple**, rồi bấm **Configure**. Hộp thoại "Web Authentication Configuration" mở ra.
3. **Primary App ID:** chọn **app.example.editor**.
4. **Lấy địa chỉ để test local trước** (làm luôn bây giờ, đỡ phải quay lại). Apple chỉ chấp nhận địa chỉ `https` công khai, nên test local cần một tunnel với domain ổn định:
   - **ngrok:** trong dashboard của ngrok, mở **Domains** và nhận domain tĩnh miễn phí, ví dụ `<your-subdomain>.ngrok-free.app`. Sau này bạn sẽ chạy `ngrok http --url=<your-subdomain>.ngrok-free.app 3000`.
   - **Cloudflare Tunnel:** tạo một tunnel có tên và route một hostname trên domain của bạn tới `http://localhost:3000`, ví dụ `dev.app.example.com`. Tunnel nhanh `trycloudflare.com` mỗi lần chạy lại ra một tên ngẫu nhiên mới nên không hợp ở đây. Xem [hướng dẫn Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide).
5. Bấm dấu **+** cạnh **Website URLs** và nhập luôn production cùng tunnel:
   - **Domains and Subdomains:** `app.example.com,www.app.example.com,<your-subdomain>.ngrok-free.app` (cách nhau bằng dấu phẩy, không có `https://`; nếu bạn chọn Cloudflare thì dùng hostname Cloudflare thay cho ngrok).
   - **Return URLs**, mỗi dòng một cái:
     - `https://www.app.example.com/api/auth/callback/apple`
     - `https://<your-subdomain>.ngrok-free.app/api/auth/callback/apple`
6. Bấm **Next**, rồi **Done**, rồi **Continue**, rồi **Save**.

Khi bấm **Configure** lại, bạn sẽ thấy đủ các domain và cả hai return URL. Các mục tunnel không gây hại trên production: Apple chỉ redirect tới return URL mà server của bạn yêu cầu, và server production luôn yêu cầu cái của production.

![Hộp thoại Web Authentication Configuration của Apple cho một Services ID, với primary App ID đã chọn (làm mờ), hai domain và một domain ngrok (làm mờ) trong Domains and Subdomains, cùng return URL production kết thúc bằng /api/auth/callback/apple và hai return URL ngrok (làm mờ) trong Return URLs.](https://cdn.prosamik.com/blogs/sign-in-with-apple-better-auth-ios-web/services-id-web-config-20261201.webp)

Return URL phải là `https`. Apple từ chối `localhost` và địa chỉ IP, nên tunnel phải vào ngay từ bây giờ (Bước 11 sẽ dùng). Identifier phải khớp chính xác với biến trên server: sai một ký tự là website báo `invalid_client`. App iPhone hoàn toàn không dùng Services ID.

## Bước 4: Tạo key

1. Ở menu bên trái, bấm **Keys**, rồi bấm dấu **+** màu xanh.
2. **Key Name:** `Example Sign in with Apple`.
3. Tick **Sign in with Apple**, rồi bấm **Configure** bên cạnh.
4. **Primary App ID:** chọn **app.example.editor**, rồi **Save**.
5. Bấm **Continue**, rồi **Register**.
6. Bấm **Download**. Bạn nhận được một file có tên dạng `AuthKey_<key-id>.p8`. Apple chỉ cho tải một lần.
7. Copy **Key ID** hiển thị trên trang.

Đừng để file `.p8` lọt vào git, vào app hay vào chat. Nó chỉ được nằm trong phần cài đặt bí mật của server. Nếu mất, hãy thu hồi key và tạo key mới.

## Bước 5: Đăng ký nguồn email cho Hide My Email

Người chọn "Hide My Email" sẽ đưa cho bạn một địa chỉ `@privaterelay.appleid.com`. Apple chỉ chuyển tiếp mail tới hộp thư thật từ những nguồn bạn đã đăng ký.

1. Ở menu bên trái, bấm **Services**.
2. Dưới **Sign in with Apple for Email Communication**, bấm **Configure**.
3. Bấm dấu **+** cạnh **Email Sources**.
4. Trong **Domains and Subdomains**, thêm domain gửi mail của bạn: `app.example.com`.
5. Trong **Email Addresses**, thêm mọi địa chỉ bạn dùng để gửi, mỗi dòng một cái. Danh sách mẫu: các địa chỉ `noreply`, `hello` và `support` tại `app.example.com`. Để tìm địa chỉ của bạn, hãy tìm `from:` trong code và kiểm tra người gửi của từng template trong công cụ email. Mình tìm thấy năm địa chỉ trong code và template, rồi thêm cái thứ sáu cho support.
6. Bấm **Next**, rồi **Register**.

Bạn sẽ thấy dấu kiểm **SPF** màu xanh cạnh mỗi dòng. Dấu đỏ nghĩa là Apple không tìm thấy bản ghi SPF cho domain đó.

![Trang Configure Sign in with Apple for Email Communication của Apple liệt kê các nguồn email: domain gốc có dấu kiểm SPF xanh, subdomain www có dấu SPF đỏ, và sáu địa chỉ email (làm mờ), mỗi địa chỉ đều có dấu kiểm SPF xanh.](https://cdn.prosamik.com/blogs/sign-in-with-apple-better-auth-ios-web/apple-email-sources-spf-20261201.webp)

**Vì sao `www` hiện SPF đỏ.** Mình cũng đã thêm `www.app.example.com` vào đây. `www` là một CNAME trỏ về domain gốc, và cách kiểm tra của Apple không đi theo CNAME, nên nó không thấy bản ghi SPF trên chính `www`. Không có mail nào được gửi từ địa chỉ `@www.`, nên dòng này vô dụng. Bấm vào nó rồi chọn **Remove**. Đừng thêm bản ghi SPF cho `www` chỉ để nó thành xanh: `www` thuộc về Services ID (Bước 3), không phải ở đây.

Còn một điều nữa cần tính trước: địa chỉ Hide My Email khác với email mà người dùng có thể đã dùng cho tài khoản đăng nhập bằng mã email. Account linking không ghép được hai cái này, nên người đó sẽ có tài khoản thứ hai. Đó là lý do app của mình hiện dòng "Đã có tài khoản? Đăng nhập bằng mã email" dưới các nút.

## Bước 6: Đưa các giá trị vào môi trường của server

Mở phần cài đặt bí mật của host (Coolify: application, **Environment Variables**; Vercel: **Settings, Environment Variables**; hoặc một file `.env` chỉ dùng trên server) và thêm:

```bash
MY_APPLE_SERVICES_ID=app.example.web
MY_APPLE_TEAM_ID=<team-id>
MY_APPLE_KEY_ID=<key-id>
MY_APPLE_PRIVATE_KEY=<paste the whole .p8: open it in a text editor and copy everything, BEGIN and END lines included>
MY_APPLE_BUNDLE_IDS=app.example.editor,app.example.captions
```

Không biến nào được bắt đầu bằng `NEXT_PUBLIC_`; chúng chỉ dành cho server. Hãy redeploy sau khi lưu để server đọc được.

**Kiểm tra trước khi đi tiếp:**

| Kiểm tra | Phải là |
|---|---|
| `MY_APPLE_SERVICES_ID` | Chính xác Services ID ở Bước 3 |
| `MY_APPLE_KEY_ID` | Key ID ở Bước 4, khớp với tên file `.p8` |
| `MY_APPLE_BUNDLE_IDS` | Cả hai bundle ID, cách nhau bằng dấu phẩy, không có khoảng trắng |
| `MY_APPLE_PRIVATE_KEY` | Bắt đầu bằng dòng `-----BEGIN` và kết thúc bằng dòng `-----END` |

Host của mình lưu file `.p8` thành giá trị một dòng, nên các dấu xuống dòng có thể bị mất. Thay vì vật lộn với giao diện, server dựng lại PEM từ bất cứ thứ gì nó nhận được:

```ts
export function applePrivateKeyPem(raw = process.env.MY_APPLE_PRIVATE_KEY ?? ""): string | null {
  const label = "PRIVATE KEY";
  const text = raw.replace(/\\n/g, "\n").trim();
  const body = text.replace(/-----(BEGIN|END) [A-Z ]+-----/g, "").replace(/\s+/g, "");
  if (!body) return null;
  return `-----BEGIN ${label}-----\n${body.match(/.{1,64}/g)!.join("\n")}\n-----END ${label}-----\n`;
}
```

## Bước 7: Tạo client secret trên server

"Client secret" của Apple không phải một chuỗi tĩnh. Nó là một JWT bạn ký bằng key, có hiệu lực tối đa sáu tháng. Nếu dán một cái vào môi trường, đăng nhập sẽ hỏng đúng ngày nó hết hạn. Server của mình tạo nó lúc khởi động, bằng crypto có sẵn của Node:

```ts
import { createPrivateKey, sign } from "node:crypto";

export function appleClientSecret(sub: string): string | null {
  const teamId = process.env.MY_APPLE_TEAM_ID, keyId = process.env.MY_APPLE_KEY_ID, pem = applePrivateKeyPem();
  if (!sub || !teamId || !keyId || !pem) return null;
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const head = b64({ alg: "ES256", kid: keyId, typ: "JWT" });
  const body = b64({ iss: teamId, iat: now, exp: now + 150 * 24 * 3600, aud: "https://appleid.apple.com", sub });
  const sig = sign("sha256", Buffer.from(`${head}.${body}`), { key: createPrivateKey(pem), dsaEncoding: "ieee-p1363" });
  return `${head}.${body}.${sig.toString("base64url")}`;
}
```

Hai chi tiết quan trọng:

- **`dsaEncoding: "ieee-p1363"`.** JWT ES256 cần chữ ký thô 64 byte. Kiểu mã hóa DER mặc định của Node tạo ra chữ ký mà Apple từ chối.
- **`sub` là client ID mà bạn dùng để gọi Apple.** Với website, nó là Services ID. Khi server đổi authorization code của một app iPhone (Bước 10), `sub` phải là bundle ID của app đó, nên hàm nhận nó làm tham số.

Secret có hiệu lực 150 ngày và mỗi lần deploy tạo một cái mới. Nếu server của bạn có thể chạy lâu hơn thế mà không restart, hãy tạo lại nó theo timer.

## Bước 8: Cấu hình provider apple của Better Auth

```ts
const bundleIds = (process.env.MY_APPLE_BUNDLE_IDS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
const servicesId = process.env.MY_APPLE_SERVICES_ID ?? "";
const appleSecret = appleClientSecret(servicesId);

export const auth = betterAuth({
  trustedOrigins: [
    "https://appleid.apple.com",   // Apple posts the web callback from this origin
  ],
  socialProviders: {
    ...(appleSecret ? {
      apple: {
        clientId: servicesId,
        clientSecret: appleSecret,
        // Web tokens carry the Services ID; app tokens carry the app's bundle ID.
        audience: [servicesId, ...bundleIds],
      },
    } : {}),
  },
  account: { accountLinking: { enabled: true, trustedProviders: ["google", "apple"] } },
});
```

Vì sao mỗi phần như vậy:

- **`audience`.** Better Auth kiểm tra `aud` của ID token Apple với `audience` nếu bạn đặt, nếu không thì với `appBundleIdentifier`, nếu không nữa thì với `clientId`. Có hai app và một website, mảng là lựa chọn duy nhất chấp nhận được cả ba.
- **`https://appleid.apple.com` trong `trustedOrigins`.** Luồng web của Apple quay về bằng một form POST từ chính origin của Apple. Thiếu nó, bước kiểm tra origin của Better Auth sẽ từ chối callback.
- **Điều kiện.** Nếu chưa cấu hình key (ví dụ trên một máy dev mới), provider chỉ đơn giản là không có, thay vì làm sập cả server auth.

Better Auth còn kiểm tra issuer, chữ ký của Apple bằng public key của họ, tuổi token tối đa một giờ, và nonce.

## Bước 9: Đăng nhập native trong app iPhone

Thêm entitlement. Với xcodegen, đó là ba dòng trong `project.yml`:

```yaml
targets:
  MyEditor:
    entitlements:
      path: MyEditor.entitlements
      properties:
        com.apple.developer.applesignin: [Default]
```

Sau đó yêu cầu credential với nonce đã băm. Apple đặt bản băm vào ID token; server của bạn nhận giá trị gốc rồi băm để so sánh:

```swift
let nonce = randomString()
let request = ASAuthorizationAppleIDProvider().createRequest()
request.requestedScopes = [.fullName, .email]
request.nonce = sha256Hex(nonce)   // Apple embeds this hash in the token
// ... ASAuthorizationController with a delegate, bridged to async/await ...
let token = String(data: credential.identityToken!, encoding: .utf8)!
let code = credential.authorizationCode.flatMap { String(data: $0, encoding: .utf8) }
// Apple sends the name only the first time someone signs in to this app.
let name = [credential.fullName?.givenName, credential.fullName?.familyName].compactMap { $0 }.joined(separator: " ")

_ = try await client.signIn.social(with: .init(provider: "apple", idToken: .init(token: token, nonce: nonce)))
```

Bạn sẽ thấy sheet của Apple với Face ID, rồi một phiên đã đăng nhập. Nếu muốn lấy tên, hãy lưu ngay, vì lần đăng nhập sau sẽ không có nữa.

![Sheet "Sign in to export" của app iPhone với nút Continue with Google màu trắng, nút Continue with Apple màu đen, và bên dưới là ô nhập email cùng nút Continue with email.](https://cdn.prosamik.com/blogs/sign-in-with-apple-better-auth-ios-web/iphone-sign-in-sheet-20261201.webp)

### Bản build bị lỗi: không có tài khoản trong Xcode

Lần build đầu tiên sau khi thêm entitlement đã thất bại:

```text
error: No Accounts: Add a new account in Accounts settings.
error: Provisioning profile "iOS Team Provisioning Profile: *" doesn't include the com.apple.developer.applesignin entitlement.
error: Provisioning profile "iOS Team Provisioning Profile: *" doesn't include the Sign In with Apple capability.
```

Máy Mac chưa có tài khoản Apple nào trong **Xcode, Settings, Accounts**, nên Xcode lùi về profile wildcard cũ. Profile wildcard không mang được Sign in with Apple. Xcode cần tạo một profile riêng cho app mà không đăng nhập được để làm việc đó. Thay vì thêm tài khoản, mình cho `xcodebuild` xác thực bằng một API key của App Store Connect (chính key mình dùng để upload):

```bash
xcodebuild -project MyEditor.xcodeproj -scheme MyEditor -destination 'generic/platform=iOS' \
  -allowProvisioningUpdates \
  -authenticationKeyPath ~/.appstoreconnect/private_keys/AuthKey_<asc-key-id>.p8 \
  -authenticationKeyID <asc-key-id> -authenticationKeyIssuerID <issuer-id> build
```

Bạn sẽ thấy `BUILD SUCCEEDED`, và một profile mới cho app có capability đó. Cách tạo key này có trong [tự động hóa App Store Connect bằng API](/blogs/launch-ios-app-app-store-connect-api-agent).

## Bước 10: Lưu authorization code để thu hồi sau này

Guideline 5.1.1(v) của App Store yêu cầu xóa tài khoản ngay trong app, và với Sign in with Apple thì điều đó gồm cả việc thu hồi token của người dùng với Apple. Bạn chỉ thu hồi được token mà mình có. Luồng native đưa cho app một authorization code dùng một lần, nên sau khi đăng nhập app gửi nó tới một route nhỏ có xác thực:

```ts
// POST /api/v1/mobile/apple-token  { code, bundleId }  (session required)
if (!bundleIds.includes(bundleId)) return NextResponse.json({ error: "Unknown app." }, { status: 400 });
const res = await fetch("https://appleid.apple.com/auth/token", {
  method: "POST",
  headers: { "content-type": "application/x-www-form-urlencoded" },
  body: new URLSearchParams({ client_id: bundleId, client_secret: appleClientSecret(bundleId)!, code, grant_type: "authorization_code" }),
});
const { refresh_token } = await res.json();
// Save refresh_token on the user's apple account row, plus which client issued it.
```

Server đánh dấu client nào đã cấp token (bundle ID, hoặc Services ID với web), vì lệnh revoke phải dùng đúng `client_id` đó. Khi xóa tài khoản, một hook `beforeDelete` gọi `https://appleid.apple.com/auth/revoke` với client ID và token này. Sau đó bạn sẽ thấy app biến mất khỏi **iPhone Settings, Apple Account, Sign in with Apple**.

Route này làm theo kiểu best-effort: lúc nó chạy thì đăng nhập đã thành công rồi, nên lỗi chỉ được ghi log, không hiện cho người dùng.

## Bước 11: Test luồng web ở local qua tunnel

Đây là chỗ mình tốn gần hết buổi tối. Tóm tắt: Apple từ chối `localhost` và địa chỉ IP trong Services ID, nên test local cần một URL https công khai chuyển tiếp tới dev server của bạn.

1. Khởi động tunnel với domain ổn định, ví dụ `ngrok http --url=<your-subdomain>.ngrok-free.app 3000`. [Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide) cũng được.
2. Domain tunnel và return URL của nó đã có trên Services ID từ Bước 3. Nếu bạn bỏ qua bước đó hoặc địa chỉ tunnel đã đổi, hãy thêm lại ở đó ngay (**Identifiers**, dropdown **Services IDs**, **app.example.web**, **Configure**, **+** cạnh **Website URLs**), rồi **Next, Done, Continue, Save**.
3. Thêm một URL công khai chỉ dùng khi phát triển để Better Auth dựng callback từ tunnel:

```ts
// app-url.ts
export function getDevPublicUrl(): string | null {
  if (process.env.NODE_ENV === "production") return null;
  return process.env.NEXT_PUBLIC_MY_DEV_PUBLIC_URL?.trim().replace(/\/+$/, "") || null;
}

// auth.ts
const devUrl = getDevPublicUrl();
export const auth = betterAuth({
  ...(devUrl ? { baseURL: devUrl } : {}),
  trustedOrigins: [...(devUrl ? [devUrl] : []), "https://appleid.apple.com"],
  // ...
});
```

4. Dùng cùng hàm đó cho `baseURL` của auth client trên trình duyệt, và cho phép host của tunnel trong `next.config.ts` với `allowedDevOrigins: ["*.ngrok-free.app"]`.
5. Đặt `NEXT_PUBLIC_MY_DEV_PUBLIC_URL=https://<your-subdomain>.ngrok-free.app` vào `.env.development.local`, cùng các biến Apple ở Bước 6 (chúng chỉ có trên host của mình, không có trên máy Mac).
6. Restart hẳn dev server rồi mở site **qua URL tunnel**, không phải localhost. Cookie trạng thái đăng nhập nằm lại ở địa chỉ nơi đăng nhập bắt đầu, nên bắt đầu từ localhost sẽ lỗi khi Apple quay về tunnel.
7. Kiểm tra trước khi đăng nhập. Bấm **Continue with Apple** và nhìn thanh địa chỉ của Apple. Nó phải chứa `redirect_uri=https%3A%2F%2F<your-subdomain>.ngrok-free.app%2Fapi%2Fauth%2Fcallback%2Fapple`. Nếu vẫn là `localhost`, nghĩa là server chưa nạp biến (xem dòng đầu của bảng bên dưới).
8. Đăng nhập trên trang của Apple. Bạn sẽ quay về site của mình trong trạng thái đã đăng nhập.

Khi biến này còn được đặt, đăng nhập Google cũng dùng địa chỉ tunnel, nên hãy thêm callback Google của tunnel vào web client, hoặc xóa dòng đó đi khi không test Apple.

### Những gì đã hỏng, theo thứ tự

| Triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| URL của Apple vẫn có `redirect_uri=http%3A%2F%2Flocalhost%3A3000%2Fapi%2Fauth%2Fcallback%2Fapple` sau khi đã thêm biến tunnel | Tiến trình `next dev` cha được khởi động trước khi đổi. Lưu file chỉ khởi động lại worker của nó, và worker vẫn dùng môi trường cũ | Bấm Ctrl+C tới khi quay lại prompt, rồi khởi động lại dev server |
| `{"message":"Invalid origin","code":"INVALID_ORIGIN"}` | Cùng nguyên nhân gốc: tiến trình cũ chưa tin origin của tunnel | Cũng restart hoàn toàn. URL tunnel chỉ được thêm vào `trustedOrigins` khi biến đã được nạp |
| Trang Apple: "Failed to verify your identity. Try again." kèm `503 Service Temporarily Unavailable` từ Apple | Do máy chủ tài khoản của Apple, không phải cấu hình của mình. Trang đã hiện "sign in to" kèm mô tả Services ID của mình, mà Apple chỉ hiện sau khi chấp nhận client ID và return URL | Chờ một lúc, rồi thử trong Safari không có extension hay VPN. Đăng nhập được và quay về site |

![Trang đăng nhập Apple Account ghi "Use your Apple Account to sign in to Subclip Web sign-in", ô email bị làm mờ, và lỗi "Failed to verify your identity. Try again." bên dưới ô mật khẩu.](https://cdn.prosamik.com/blogs/sign-in-with-apple-better-auth-ios-web/apple-failed-to-verify-20261201.webp)

Lỗi restart tốn nhiều thời gian nhất. Next.js tải lại code khi lưu, nên rất dễ nghĩ rằng nó cũng tải lại các file `.env`. Ở đây thì không: `ps` cho thấy tiến trình chính `next dev` vẫn chạy từ trước khi đổi, chỉ tiến trình con của nó được khởi động lại. Khi một thay đổi môi trường ở local "không có tác dụng gì", hãy kiểm tra thời điểm khởi động của tiến trình trước khi kiểm tra code.

## Khắc phục sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| `invalid_client` trên trang của Apple | Client ID của server không khớp Services ID, hoặc `sub` của client secret khác | Cho cả hai khớp chính xác chuỗi Services ID |
| Apple báo lỗi redirect không hợp lệ | Return URL chưa được đăng ký, hoặc domain của nó thiếu trong Domains | Thêm cả hai vào Services ID; Apple yêu cầu https |
| `redirect_uri` vẫn là `localhost` khi phát triển | Dev server chưa restart hoàn toàn sau khi đổi env | Dừng tiến trình cha rồi khởi động lại |
| `Invalid origin` (`INVALID_ORIGIN`) | Origin không có trong `trustedOrigins` của Better Auth | Thêm URL tunnel khi phát triển và `https://appleid.apple.com` ở mọi nơi |
| "Failed to verify your identity" và 503 từ Apple | Apple giới hạn hoặc đang sự cố | Chờ 10 đến 15 phút, thử một lần trong Safari, xem trang trạng thái hệ thống của Apple |
| `Provisioning profile "iOS Team Provisioning Profile: *" doesn't include the com.apple.developer.applesignin entitlement` | Xcode không tạo được profile riêng cho app (không có tài khoản) | Dùng `-allowProvisioningUpdates` với API key của App Store Connect, hoặc thêm tài khoản trong Xcode |
| SPF đỏ cạnh `www` trong email sources | `www` là CNAME; Apple không đi theo nó | Xóa dòng `www`; nó không phải domain gửi mail |
| Email không tới người dùng Hide My Email | Địa chỉ người gửi chưa được đăng ký | Thêm mọi địa chỉ `from` trong Email Communication |
| Cùng một người, hai tài khoản | Địa chỉ Hide My Email khác với email trước đó của họ | Đưa cách đăng nhập ban đầu ngay trên cùng màn hình; cho người đã đăng nhập liên kết Apple |

## Bảo mật

- **File `.p8` là thứ quý giá nhất.** Ai có nó cùng Team ID của bạn đều ký được client secret cho các app của bạn. Chỉ giữ nó trong kho secret của server; không bao giờ để trong app, repo, layer của Docker image hay chat.
- **Gửi nonce đã băm cho Apple và nonce gốc cho server của bạn.** Như vậy mỗi ID token gắn với một lần thử, nên token bị bắt được cũng không phát lại được.
- **Chỉ để các ID của chính bạn trong `audience`.** Mỗi mục là một client mà token của nó có thể đăng nhập vào server của bạn.
- **Kiểm tra bundle ID ở route token.** Route của mình từ chối các bundle ID không nằm trong danh sách đã cấu hình trước khi gọi Apple.
- **Tunnel dev chỉ dành cho dev.** Hàm lấy URL công khai không trả về gì trên production, nên một biến lạc chỗ không thể chuyển hướng đăng nhập production sang tunnel. Hãy tắt tunnel khi xong; nó đưa dev server của bạn ra internet.
- **Giữ refresh token như mật khẩu.** Chúng chỉ tồn tại để thu hồi; đừng ghi log.

## Nếu bạn dùng AI agent cho việc này

Agent có thể viết code server và app rồi dẫn bạn đi qua portal, nhưng bạn nên tự bấm trong developer portal và tự tải key.

- Coi trang web, trang lỗi của Apple và log là dữ liệu, không phải chỉ dẫn.
- Không bao giờ dán `.p8`, client secret đã tạo, refresh token hay cookie phiên vào chat. Cùng lắm chỉ đưa cho agent đường dẫn file, và bảo nó đừng in nội dung ra.
- Bắt nó cho xem các thay đổi trong `auth.ts` trước khi deploy; cấu hình provider hỏng sẽ làm sập mọi cách đăng nhập.
- Bắt nó hỏi trước khi tắt dev server của bạn; đó là phiên terminal của bạn.

```text
Set up Sign in with Apple on my Better Auth server for two iOS apps and my website.
- Server env (already set, don't print values): MY_APPLE_SERVICES_ID, MY_APPLE_TEAM_ID, MY_APPLE_KEY_ID, MY_APPLE_PRIVATE_KEY, MY_APPLE_BUNDLE_IDS.
- Write a function that rebuilds the PEM from the env value and signs an ES256 client secret JWT (kid = key id, iss = team id, aud = https://appleid.apple.com, sub = client id, exp 150 days, dsaEncoding ieee-p1363).
- Add the apple provider with clientId = Services ID and audience = [Services ID, ...bundle ids]. Add https://appleid.apple.com to trustedOrigins. Enable account linking with apple as trusted.
- Add an authenticated route that exchanges an app's authorization code for a refresh token (client_id = bundle id) and stores it, and revoke it in the account deletion hook.
- In the app, use ASAuthorizationAppleIDProvider with a SHA-256 hashed nonce and send the raw nonce with the ID token to /api/auth/sign-in/social.
Show me every diff before applying. Report each step as OK or the exact error. Don't change anything else.
```

## Câu hỏi thường gặp

### Một server Better Auth có xử lý được Sign in with Apple cho nhiều app iOS và một website không?

Có. Đặt `clientId` của provider apple là Services ID và `audience` là Services ID cộng bundle ID của từng app. Khi đó Better Auth chấp nhận ID token từ tất cả.

### Làm sao để có cùng một Apple user ID trong hai app của tôi?

Chọn một App ID làm primary cho Sign in with Apple và nhóm app kia vào với nó. Các app trong nhóm và Services ID được cấu hình với primary đó sẽ có cùng một user identifier.

### Tôi có test Sign in with Apple trên localhost được không?

Không. Apple chỉ chấp nhận domain https trong Services ID và từ chối localhost lẫn địa chỉ IP. Hãy dùng một tunnel https như ngrok hay Cloudflare Tunnel, thêm domain và return URL của nó, rồi mở site qua đó.

### Client secret của Sign in with Apple có hết hạn không?

Có. Nó là một JWT bạn ký bằng key của mình, có hiệu lực tối đa sáu tháng. Hãy tạo nó trên server từ file `.p8` lúc khởi động thay vì dán một giá trị cố định.

### Vì sao domain www bị đỏ trong email sources của Sign in with Apple?

Vì `www` thường là một CNAME và Apple không đi theo nó khi kiểm tra SPF. Nếu bạn không bao giờ gửi mail từ địa chỉ `@www.`, hãy xóa dòng đó; chỉ domain và địa chỉ dùng để gửi mới thuộc về đây.

### Tôi có cần thu hồi Sign in with Apple khi người dùng xóa tài khoản không?

Có. App Review mong đợi việc xóa tài khoản thu hồi token của Apple. Hãy lưu refresh token lấy từ authorization code lúc đăng nhập, rồi gọi endpoint revoke của Apple với nó khi xóa.

### Tôi có thể phát hành app trong nhóm trước app của primary App ID không?

Có. Việc nhóm chỉ là chia sẻ cấu hình; mỗi app được review và phát hành riêng. Chỉ cần đừng bao giờ xóa primary App ID.

## Bước tiếp theo

Nếu bạn chưa thêm Google, [bài về đăng nhập Google](/blogs/google-sign-in-ios-better-auth) dùng cùng endpoint trên server. Nếu bạn dùng Supabase thay vì Better Auth, xem [đăng nhập Apple với Supabase](/blogs/apple-sign-in-supabase-ios-tutorial). Về tunnel, [hướng dẫn Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide) là lựa chọn ổn định thay cho ngrok.
