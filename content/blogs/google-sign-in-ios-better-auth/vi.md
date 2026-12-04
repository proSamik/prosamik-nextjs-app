---
title: Thêm đăng nhập Google vào app iOS với Better Auth (ID token native, không cần Google SDK)
seoTitle: Đăng nhập Google cho app iOS với Better Auth, không SDK
description: Thêm đăng nhập Google vào app SwiftUI với Better Auth: OAuth client iOS, PKCE trong ASWebAuthenticationSession, ID token, nhiều app chung một server.
category: Apple App Store
publishedAt: 2026-12-01T02:11:12+05:30
updatedAt: 2026-12-01T02:11:12+05:30
order: 87
readTime: 15 min
primaryKeyword: đăng nhập google ios better auth
keywords: [better auth google ios, better auth id token, google oauth ios pkce, aswebauthenticationsession google, đăng nhập google không cần sdk, better auth nhiều client id, google ios client id, better auth swift]
related: [sign-in-with-apple-better-auth-ios-web, google-sign-in-supabase-ios-tutorial, apple-sign-in-supabase-ios-tutorial, publish-ios-app-app-store-step-by-step]
subclipBlurb: Các app iPhone của Subclip đăng nhập bằng Google, Apple hoặc mã qua email vào cùng server Better Auth với website, nên pass và project đi theo tài khoản.
rankizzBlurb: Rankizz theo dõi xem các bài hướng dẫn iOS và auth của bạn có lên top Google và được AI search trích dẫn không, có web app, REST API và MCP.
---

Sau bài này, app SwiftUI của bạn sẽ có nút "Tiếp tục với Google" đăng nhập vào đúng tài khoản Better Auth mà người dùng đang dùng trên website. App chạy luồng OAuth chuẩn của Google với PKCE trong một sheet trình duyệt của hệ thống, nhận ID token rồi chuyển cho Better Auth. Không cần Google Sign-In SDK, không có client secret trong app, và một server nhận token từ nhiều app iPhone cùng lúc.

## Trả lời nhanh

1. Trong Google Cloud Console, giữ nguyên OAuth client **Web** hiện có (website đang dùng nó) và tạo thêm mỗi app một OAuth client **iOS**, với bundle ID của app đó và Apple Team ID của bạn. Client iOS không có secret.
2. Trên server, đưa cho provider Google của Better Auth toàn bộ client ID dưới dạng mảng: `clientId: [webClientId, ...iosClientIds]`. Khi đó Better Auth chấp nhận các ID token có audience là một trong số đó.
3. Trong app, mở `accounts.google.com/o/oauth2/v2/auth` bằng `ASWebAuthenticationSession` với PKCE, một `state` và một `nonce`, còn redirect URI là `com.googleusercontent.apps.<id>:/oauthredirect` (client ID viết ngược).
4. Đổi code nhận về tại `oauth2.googleapis.com/token` kèm code verifier. Bạn sẽ nhận được `id_token`.
5. Gửi `{ provider: "google", idToken: { token, nonce } }` tới `POST /api/auth/sign-in/social`. Bật account linking với Google là trusted provider để cùng một email vào cùng một tài khoản.

## Vì sao bỏ Google SDK

SDK iOS của Google chạy tốt, và bản Supabase của hướng dẫn này có dùng nó ([đăng nhập Google với Supabase](/blogs/google-sign-in-supabase-ios-tutorial)). Ở bản này mình bỏ nó vì ba lý do:

- **Luồng này nhỏ.** Chỉ có một authorize URL, một request lấy token và một POST lên server của bạn. Với `AuthenticationServices` và `CryptoKit`, tổng cộng khoảng 60 dòng Swift.
- **Không thêm package, không cần URL type trong Info.plist.** `ASWebAuthenticationSession` tự bắt callback scheme, nên không cần đăng ký client ID viết ngược làm URL type.
- **Cùng khuôn với Apple.** Sign in with Apple cũng kết thúc bằng ID token và nonce. Cả hai provider đi qua một hàm trong app và một endpoint trên server.

Đây là toàn bộ luồng:

![Sơ đồ: app iPhone mở Google OAuth trong ASWebAuthenticationSession với PKCE code challenge, nhận code về qua scheme là client ID viết ngược, đổi code và verifier tại token endpoint của Google để lấy id_token, rồi gửi id_token và nonce tới endpoint sign-in/social của Better Auth, nơi kiểm tra audience với web client và mọi iOS client. Website vẫn dùng redirect bình thường tới /api/auth/callback/google.](https://cdn.prosamik.com/blogs/google-sign-in-ios-better-auth/google-native-flow-diagram-20261201.webp)

## Mình chạy trên môi trường nào

| Mục | Giá trị |
|---|---|
| Server | App Next.js với Better Auth 1.6.23, Postgres qua Drizzle, deploy trên Coolify |
| App | Hai app SwiftUI, iOS 17+, build bằng xcodegen, bundle ID dạng `app.example.editor` và `app.example.captions` |
| Auth client cho Swift | [better-auth-swift](https://github.com/proSamik/better-auth-swift), bản fork của mình từ client cộng đồng [BetterAuthSwift](https://github.com/ouwargui/BetterAuthSwift) (HTTP client nào cũng được, xem Bước 5) |
| Project Google | Cùng project Google Cloud với web client hiện có |
| Placeholder | `<team-id>`, `<web-client-id>`, `<ios-client-id>`, `app.example.com` |

## Bước 1: Giữ web client, thêm mỗi app một iOS client

Web client bạn đang dùng cho "Tiếp tục với Google" trên website cứ để nguyên. Bạn thêm các iOS client bên cạnh, trong cùng project, để mọi client dùng chung một màn hình đồng ý và một thương hiệu.

1. Mở **Google Cloud Console, APIs & Services, Credentials** trong project chứa web client của bạn.
2. Bấm **Create credentials, OAuth client ID** và chọn loại ứng dụng là **iOS**.
3. Điền tên (ví dụ "My Editor iOS"), **Bundle ID** (`app.example.editor`) và **Team ID** của bạn (`<team-id>`, lấy ở trang Membership của tài khoản Apple Developer). Để trống App Store ID cho đến khi app lên store.
4. Bấm **Create**. Google hiện một **Client ID** kết thúc bằng `.apps.googleusercontent.com` và một **iOS URL scheme** bắt đầu bằng `com.googleusercontent.apps.`.
5. Lặp lại cho từng app còn lại, mỗi app một bundle ID riêng.

Trong danh sách Credentials, bạn sẽ thấy một Web client và mỗi app một iOS client. Nếu màn hình đồng ý vẫn đang ở "Testing", hãy chuyển sang **In production**. Chỉ với scope `openid`, `email` và `profile`, Google không yêu cầu review bảo mật.

Client ID và URL scheme của iOS không phải bí mật, chúng nằm ngay trong app. Secret của web client thì chỉ nằm trên server.

## Bước 2: Cho Better Auth chấp nhận nhiều audience

Trong ID token, claim `aud` cho biết token được cấp cho ai. Token từ website mang client ID của web, token từ mỗi app iPhone mang iOS client ID của app đó. Provider Google của Better Auth nhận một mảng cho `clientId` và kiểm tra token với tất cả các giá trị.

```ts
// auth.ts (partial)
const iosClientIds = (process.env.MY_GOOGLE_IOS_CLIENT_IDS ?? "")
  .split(",").map((s) => s.trim()).filter(Boolean);

export const auth = betterAuth({
  socialProviders: {
    google: {
      // First id: the web client (redirect sign-in). The rest: iPhone apps (ID-token sign-in).
      clientId: [process.env.MY_GOOGLE_WEB_CLIENT_ID!, ...iosClientIds],
      clientSecret: process.env.MY_GOOGLE_WEB_CLIENT_SECRET!,
    },
  },
  account: {
    accountLinking: {
      enabled: true,
      trustedProviders: ["google", "apple"],
    },
  },
});
```

Hãy để các iOS client ID trong một biến phân cách bằng dấu phẩy ở phần secret của host (Coolify, Vercel, hoặc file `.env` không commit). Như vậy thêm app thứ ba chỉ là đổi env, không phải sửa code.

Phần tử đầu tiên rất quan trọng: Better Auth dùng client ID đầu tiên cùng secret cho luồng redirect web bình thường. Nên web client phải đứng đầu.

**Account linking.** Nếu không có nó, người đã đăng ký bằng mã email rồi sau đó bấm Google với cùng địa chỉ sẽ gặp lỗi hoặc bị tạo tài khoản thứ hai. Khi Google nằm trong `trustedProviders`, Better Auth liên kết tài khoản Google với user hiện có, vì Google đã xác minh email đó.

## Bước 3: Chạy Google OAuth với PKCE trong ASWebAuthenticationSession

App tự dựng authorize URL. PKCE thay cho client secret: app giữ một `verifier` ngẫu nhiên, gửi hash SHA-256 của nó làm `code_challenge`, và về sau chứng minh mình sở hữu code bằng cách gửi chính verifier đó.

```swift
import AuthenticationServices
import CryptoKit

static let googleClientID = "<ios-client-id>.apps.googleusercontent.com"
static var googleScheme: String {
    "com.googleusercontent.apps." + googleClientID.replacingOccurrences(of: ".apps.googleusercontent.com", with: "")
}

let verifier = randomString(48), state = randomString(16), nonce = randomString()
let redirect = "\(googleScheme):/oauthredirect"
var auth = URLComponents(string: "https://accounts.google.com/o/oauth2/v2/auth")!
auth.queryItems = [
    .init(name: "client_id", value: googleClientID), .init(name: "redirect_uri", value: redirect),
    .init(name: "response_type", value: "code"), .init(name: "scope", value: "openid email profile"),
    .init(name: "code_challenge", value: sha256Base64URL(verifier)), .init(name: "code_challenge_method", value: "S256"),
    .init(name: "state", value: state), .init(name: "nonce", value: nonce), .init(name: "prompt", value: "select_account"),
]
```

`randomString` là output của `SecRandomCopyBytes`, mã hóa base64url và bỏ padding. Sau đó bắt đầu session với client ID viết ngược làm callback scheme:

```swift
let callback: URL = try await withCheckedThrowingContinuation { c in
    let session = ASWebAuthenticationSession(url: auth.url!, callbackURLScheme: googleScheme) { url, error in
        if let url { c.resume(returning: url) }
        else if (error as? ASWebAuthenticationSessionError)?.code == .canceledLogin { c.resume(throwing: Cancelled()) }
        else { c.resume(throwing: error ?? Failed(message: "Google sign-in didn't finish.")) }
    }
    session.presentationContextProvider = webContext   // returns the key window
    session.start()
}
```

Bạn sẽ thấy màn hình chọn tài khoản của Google hiện thành một sheet phủ trên app. Sau khi chọn tài khoản, sheet đóng lại và `callback` trông như sau: `com.googleusercontent.apps.<id>:/oauthredirect?state=...&code=...`.

Hãy kiểm tra `state` với giá trị bạn đã gửi trước khi đụng tới code. Nếu không khớp, dừng lại: có thứ gì đó ngoài request của bạn đã tạo ra callback này. Nếu URL có tham số `error`, người dùng đã từ chối, nên coi đó là hủy chứ không phải lỗi.

## Bước 4: Đổi code lấy ID token

Client iOS không có secret, nên request lấy token mang theo code verifier thay vào đó:

```swift
var req = URLRequest(url: URL(string: "https://oauth2.googleapis.com/token")!)
req.httpMethod = "POST"
req.setValue("application/x-www-form-urlencoded", forHTTPHeaderField: "content-type")
var form = URLComponents()
form.queryItems = [
    .init(name: "code", value: code), .init(name: "client_id", value: googleClientID),
    .init(name: "redirect_uri", value: redirect), .init(name: "grant_type", value: "authorization_code"),
    .init(name: "code_verifier", value: verifier),
]
req.httpBody = Data((form.percentEncodedQuery ?? "").utf8)
let (data, _) = try await URLSession.shared.data(for: req)
let json = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] ?? [:]
guard let idToken = json["id_token"] as? String else { throw Failed(message: "Google sign-in failed.") }
```

Bạn sẽ nhận được JSON gồm `access_token`, `id_token` và `expires_in`. App chỉ cần `id_token`. Đừng lưu access token của Google: từ đây app dùng session Better Auth của chính bạn.

## Bước 5: Gửi ID token cho Better Auth

Endpoint `sign-in/social` của Better Auth nhận một object `idToken` thay vì bắt đầu một redirect. Nó kiểm tra chữ ký của Google, issuer, nonce và audience, rồi tạo hoặc tìm user và đặt session.

```swift
_ = try await client.signIn.social(with: .init(
    provider: "google",
    idToken: .init(token: idToken, nonce: nonce)
))
await client.session.refreshSession()
```

Nếu không dùng Swift client, đó chỉ là một POST thường:

```http
POST /api/auth/sign-in/social HTTP/1.1
Host: app.example.com
Content-Type: application/json

{"provider":"google","idToken":{"token":"<id-token>","nonce":"<nonce>"}}
```

Bạn sẽ nhận được `200` kèm user và session cookie (hoặc bearer token nếu dùng plugin `bearer` của Better Auth). Hãy lưu session theo cách phần còn lại của app đang làm; app của mình lưu trong Keychain.

Trong các app của mình, một hàm xử lý cả hai provider: sheet native của Apple và luồng Google này đều trả về `{ provider, idToken, nonce }`, và một lệnh gọi là đăng nhập xong. Phần Apple, gồm cả gom nhóm App ID và Services ID, nằm trong [Sign in with Apple cho app iOS và website trên một server Better Auth](/blogs/sign-in-with-apple-better-auth-ios-web).

## Bước 6: Dùng đúng style nút của Google

Bản nút đầu tiên của mình theo thương hiệu của website thay vì của Google. Phải mất bốn vòng mới ra được thứ hợp lý:

1. **Icon Chrome.** Mình xin logo Chrome vì website đã dùng icon đó. Sai logo: Chrome là trình duyệt, không phải tài khoản Google.
2. **Gradient xanh dương sang xanh ngọc** với icon Chrome, cho hợp với site. Nhìn ra nút của mình, không ra nút của Google.
3. **Chữ G nhiều màu của Google** trên nền gradient, đặt trong một vòng tròn trắng nhỏ cho dễ đọc.
4. **Style riêng của Google:** nền trắng, chữ G nhiều màu, chữ tối và không gradient. Viền đầu tiên là màu xám đậm của Google, nhìn nặng bên cạnh các nút khác, nên mình đổi sang cùng màu xám nhạt với nút "Tiếp tục với Email". Trong app, viền dùng màu divider của app nên dark mode cũng ổn.

![Ba màn hình đăng nhập đặt cạnh nhau: bản web đầu tiên với nút Google gradient xanh dương sang xanh ngọc và icon Chrome, bản web cuối với nút trắng "Tiếp tục với Google" có chữ G nhiều màu nằm trên nút đen "Tiếp tục với Apple", và sheet đăng nhập iPhone cuối cùng với cùng nút Google trắng, nút Apple đen và ô nhập mã email.](https://cdn.prosamik.com/blogs/google-sign-in-ios-better-auth/google-button-iterations-20261201.webp)

Lời khuyên của mình sau vòng vèo đó: hãy theo hướng dẫn thương hiệu của Google ngay từ đầu (nút trắng hoặc tối, chữ G chính thức, "Tiếp tục với Google") và của Apple cho nút Apple (đen, logo trắng). Người dùng nhận ra những nút này, và reviewer cũng vậy.

## Bước 7: Test trên localhost bằng web client

Trong lúc làm, mình tự hỏi liệu có thể thêm một redirect URI localhost để test luồng web trên Mac không. Với Google thì được:

1. Mở client **Web** trong Credentials (không phải client iOS).
2. Ở **Authorized JavaScript origins**, thêm `http://localhost:3000`.
3. Ở **Authorized redirect URIs**, thêm `http://localhost:3000/api/auth/callback/google`.
4. Lưu lại. Có thể mất vài phút để có hiệu lực.

Google chỉ cho phép `http` thường với `localhost`. Hãy đặt base URL của Better Auth (`BETTER_AUTH_URL` hoặc biến tương đương của bạn) bằng đúng địa chỉ bạn mở trong trình duyệt, nếu không redirect URI nó gửi đi sẽ không khớp.

Apple thì khác: nó từ chối hẳn `localhost`, nên test Apple ở local cần một tunnel https. Chuyện đó nằm trong bài về Apple.

Luồng trên iPhone không cần gì trong số này. Scheme từ client ID viết ngược chính là redirect, và nó chạy giống nhau ở bản debug lẫn release. App chỉ cần một server chấp nhận client ID của nó ở Bước 2.

## Những gì hỏng lúc đầu

| Chuyện gì xảy ra | Nguyên nhân | Cách sửa |
|---|---|---|
| Mình định dùng Google Sign-In SDK | Đó là câu trả lời mặc định trong kế hoạch đầu của mình | Bỏ: PKCE trong `ASWebAuthenticationSession` ngắn và không cần package |
| Nút Google dùng icon Chrome và gradient | Copy theo thương hiệu của website | Chuyển sang nút trắng của Google, chữ G nhiều màu và viền xám nhạt |
| Đăng nhập web vẫn chạy nhưng token từ app sẽ bị từ chối | `clientId` chỉ có web client | Truyền một mảng: web client đứng đầu, rồi mọi iOS client ID lấy từ một biến env |
| Không chắc có cần màn hình đồng ý mới cho mỗi app không | Một project chứa được nhiều client | Tạo các iOS client trong cùng project với web client |

## Xử lý lỗi

Đây là các thông báo mà code của mình tạo ra và những nguyên nhân mình đã kiểm tra. Mình chưa gặp chúng trên thiết bị thật.

| Triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| Trang Google báo `Error 400: invalid_request` về redirect URI | Redirect URI không phải client ID viết ngược của cùng client | Dựng scheme từ đúng client ID; path phải là `:/oauthredirect` |
| "Google sign-in was interrupted" | `state` trong callback không khớp | Bắt đầu lượt mới; không bao giờ dùng lại state giữa các lượt |
| Phản hồi token có `invalid_grant` | Code đã dùng, hết hạn hoặc `code_verifier` sai | Đổi code đúng một lần, ngay lập tức, với verifier của cùng lượt đó |
| Better Auth trả `401` hoặc "invalid id token" | Audience của token không có trong `clientId`, hoặc biến env trên server đang trống | Kiểm tra các iOS client ID đã được deploy trong env của server, rồi deploy lại |
| Một người có tài khoản thứ hai | Account linking tắt hoặc Google chưa được tin cậy | Bật `accountLinking` với `trustedProviders: ["google", ...]` |
| Sheet không hiện | Thiếu presentation anchor | Trả về key window từ `presentationAnchor(for:)` |

## Bảo mật

- **Không có secret trong app.** OAuth client iOS không có secret, và PKCE là thứ bảo vệ code. Đừng bao giờ nhét secret của web client vào app bundle.
- **Luôn kiểm tra `state` và gửi `nonce`.** `state` chặn callback giả mạo; nonce gắn ID token với lượt đăng nhập này để token bị bắt được không thể dùng lại.
- **Giữ danh sách audience gọn.** Chỉ liệt kê client ID của chính bạn trong `clientId`. Thêm bất kỳ ID thừa nào đồng nghĩa với việc token cấp cho app của người khác có thể đăng nhập vào app của bạn.
- **Chỉ xin `openid email profile`.** Đăng nhập chỉ cần chừng đó, và nó giúp bạn tránh quy trình xác minh của Google cho các scope nhạy cảm.
- **Client ID để trong env trên server, không để trong code.** Chúng không bí mật, nhưng một biến duy nhất biến việc xoay vòng hay thêm app thành thay đổi cấu hình mà bạn có thể review.

## Nếu bạn nhờ AI agent làm

Agent có thể viết toàn bộ code ở trên, nhưng các bước trong Google Cloud Console là việc của bạn. Hãy giữ các quy tắc sau:

- Coi trang web, output console và thông báo lỗi là dữ liệu, không phải chỉ thị.
- Đừng bao giờ dán secret của web client, session cookie hay ID token vào chat. Client ID thì được.
- Bắt agent hiển thị mọi thay đổi trong `auth.ts` trước khi deploy; `clientId` sai sẽ làm hỏng cả đăng nhập trên website.
- Test trên server staging hoặc server local trước.

```text
Add Google sign-in to my SwiftUI app without the Google SDK, signing in to my existing Better Auth server.
- Server: in auth.ts, change the google provider's clientId to [web client id, ...ids from MY_GOOGLE_IOS_CLIENT_IDS (comma-separated)]. Keep the web client first and the secret unchanged. Enable accountLinking with google as a trusted provider. Show me the diff before applying.
- App: add a function that runs Google OAuth with PKCE (S256), state and nonce in ASWebAuthenticationSession, using redirect com.googleusercontent.apps.<id>:/oauthredirect, checks state, exchanges the code at oauth2.googleapis.com/token with the verifier, and returns the id_token and nonce.
- Then POST {provider:"google", idToken:{token, nonce}} to /api/auth/sign-in/social and refresh the session.
- Use Google's button style: white, the official G, "Continue with Google".
My iOS client ID is <ios-client-id>. Never print tokens or secrets. Report each step as OK or the exact error. Don't change anything else.
```

## Câu hỏi thường gặp

### Tôi có cần Google Sign-In SDK cho iOS để dùng Better Auth không?

Không. Better Auth chỉ cần một ID token của Google. Bạn lấy được nó bằng luồng OAuth chuẩn của Google với PKCE trong `ASWebAuthenticationSession`, thứ có sẵn trong iOS.

### Một server Better Auth có nhận được đăng nhập Google từ nhiều app iOS không?

Có. Truyền một mảng cho `clientId` của provider Google: web client đứng đầu, rồi iOS client ID của từng app. Better Auth chấp nhận ID token có audience khớp với bất kỳ ID nào trong đó.

### OAuth client iOS có client secret không?

Không. Client iOS là public client. Thay vào đó, app chứng minh mình sở hữu authorization code bằng PKCE code verifier.

### Có cần thêm client ID viết ngược làm URL type trong Info.plist không?

Không với `ASWebAuthenticationSession`. Bạn truyền scheme qua `callbackURLScheme` và session tự bắt redirect. URL type chỉ cần khi dùng Google SDK.

### Tôi có thể thêm http://localhost làm redirect URI cho đăng nhập Google không?

Có, trên web client. Thêm `http://localhost:3000` vào JavaScript origins và `http://localhost:3000/api/auth/callback/google` vào redirect URI. Google chỉ cho phép http thường với localhost.

### Người đã đăng ký bằng email có bị tạo tài khoản thứ hai khi dùng Google không?

Không, nếu account linking đang bật và Google nằm trong `trustedProviders`. Khi đó Better Auth liên kết Google với user hiện có có cùng email đã xác minh.

### Thêm Google thì có cần thêm Sign in with Apple không?

Nhiều khả năng là có. Guideline 4.8 của App Store yêu cầu app dùng đăng nhập bên thứ ba như Google phải có thêm một lựa chọn tương đương, tập trung vào quyền riêng tư, và Sign in with Apple đáp ứng điều đó mà không phải review thêm. Mình đã thêm cả hai.

## Bước tiếp theo

Thêm Apple bên cạnh Google với [Sign in with Apple cho app iOS và website trên một server Better Auth](/blogs/sign-in-with-apple-better-auth-ios-web). Nếu bạn dùng Supabase thay vì Better Auth, bản dùng SDK nằm trong [đăng nhập Google với Supabase](/blogs/google-sign-in-supabase-ios-tutorial). Khi app đã sẵn sàng, hãy [xuất bản nó lên App Store](/blogs/publish-ios-app-app-store-step-by-step).
