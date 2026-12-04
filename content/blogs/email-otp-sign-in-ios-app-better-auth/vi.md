---
title: Thêm đăng nhập bằng mã email (OTP) cho app iOS với Better Auth (và vì sao magic link không hợp với app)
seoTitle: Đăng nhập bằng mã email OTP cho app iOS với Better Auth
description: Đăng nhập không mật khẩu bằng mã email cho app SwiftUI dùng Better Auth: OTP kiểu sign-in, một tài khoản cho web và app, session trong Keychain, mã App Review.
category: Apple App Store
publishedAt: 2026-12-01T02:10:51+05:30
updatedAt: 2026-12-01T05:49:32+05:30
order: 101
readTime: 16 min
primaryKeyword: better auth email otp
keywords: [better auth email otp, đăng nhập không mật khẩu app ios, magic link vs otp mobile, đăng nhập bằng mã email swiftui, better auth emailotp sign-in, tự điền mã một lần ios, tài khoản demo app review otp, better auth generateotp]
related: [sign-in-with-apple-better-auth-ios-web, google-sign-in-ios-better-auth, keep-secrets-out-of-ios-app-ai-coding-agents, app-store-review-ai-app-checklist]
subclipBlurb: App iPhone của Subclip đăng nhập bằng mã email 6 số trên cùng server Better Auth với website, nên gói và credit đi theo một tài khoản duy nhất.
rankizzBlurb: Rankizz theo dõi các bài hướng dẫn auth và App Store của bạn có lên top Google và được AI search trích dẫn hay không, có web app, REST API và MCP.
---

Sau bài này, app iPhone của bạn sẽ đăng nhập bằng mã 6 số gửi qua email, không mật khẩu, không chuyển hướng sang web, trên đúng server Better Auth mà website đang dùng. Website vẫn giữ magic link. Cả hai cùng vào một tài khoản, nên giao dịch mua và credit đi theo người dùng.

## Trả lời nhanh

1. Bật plugin `emailOTP` của Better Auth và làm cho `sendVerificationOTP` thật sự gửi email khi `type === "sign-in"`. Server của mình mặc định chỉ gửi mã cho `email-verification`, nên yêu cầu đăng nhập trả về `{"success":true}` mà chẳng có email nào đến.
2. Trong app, gọi `POST /api/auth/email-otp/send-verification-otp` với `{ email, type: "sign-in" }`, rồi `POST /api/auth/sign-in/email-otp` với `{ email, otp }`.
3. Lưu cookie session trong Keychain và refresh session mỗi khi mở app.
4. Dùng `.textContentType(.oneTimeCode)` và bàn phím số để iOS gợi ý mã ngay phía trên bàn phím.
5. Website cứ giữ magic link. Magic link mở bằng trình duyệt nào bắt được cú chạm, nên trong app nó đăng nhập cho Safari chứ không phải cho app.
6. Với App Review, cho một email review dùng mã cố định do admin đặt, qua `generateOTP`. Mã vẫn được gửi email, vẫn khóa sau ba lần nhập sai, và tài khoản đó không có gì đáng giá.

![Sơ đồ: app iPhone gửi email kèm type sign-in lên server Better Auth, generateOTP của server trả về mã admin cho email review hoặc mã ngẫu nhiên 6 số cho mọi người còn lại, sendVerificationOTP gửi mã qua email, người dùng gõ hoặc tự điền mã, app gửi email và otp lên sign-in/email-otp rồi nhận cookie session lưu trong Keychain. Website giữ magic link, vì link đăng nhập cho trình duyệt nào mở nó.](https://cdn.prosamik.com/blogs/email-otp-sign-in-ios-app-better-auth/otp-sign-in-sequence-20261201.webp)

## Vì sao dùng mã chứ không phải magic link hay mật khẩu

Website của mình vốn đã cho đăng nhập bằng magic link: gõ email, bấm link, xong. Cách hiển nhiên là dùng lại nó trong app. Mình cho đọc qua code server và thấy hai lý do khiến cách đó không chạy:

- **Link đăng nhập nhầm chỗ.** Người dùng bấm link trong Mail. iOS mở nó bằng Safari, Safari vào URL xác minh, và Safari nhận cookie session. App không thấy gì cả. Có thể sửa bằng universal link và callback riêng, nhưng dễ vỡ và phụ thuộc vào app mail mà người dùng đang dùng.
- **Luồng mã mới làm được một nửa.** Server đã có plugin `emailOTP`, nhưng callback `sendVerificationOTP` chỉ gửi mail cho `email-verification`. Yêu cầu đăng nhập thành công mà không có gì được gửi đi.

Lúc đầu agent đề xuất quay về email và mật khẩu, giống app Viral Captions khác của mình đang chạy production. Mình từ chối: "dont do password in mobile, keep email code". Mã chỉ là một ô nhập, không thể dùng lại như mật khẩu, và iOS tự điền nó từ Mail. Nên cách sửa chỉ là vài dòng trên server, không phải một hệ thống đăng nhập mới.

| Cách | Trong app native | Đánh giá của mình |
|---|---|---|
| Magic link | Mở bằng trình duyệt bắt được cú chạm, nên trình duyệt được đăng nhập | Giữ cho website |
| Email và mật khẩu | Chạy được, nhưng thêm một mật khẩu phải lưu, reset và có thể bị lộ | Không dùng trên mobile |
| Mã email (OTP) | Ở lại trong app, tự điền lấy mã từ Mail | Dùng trong app |
| Apple và Google | Màn hình native với ID token | Thêm sau, đặt phía trên ô email |

## Mình chạy trên môi trường nào

| Mục | Giá trị |
|---|---|
| Server | Next.js với Better Auth 1.6.23, Postgres qua Drizzle, deploy trên Coolify |
| Plugin | `emailOTP` (6 số, 600 giây, `resendStrategy: "reuse"`), `magicLink` cho web, `bearer`, `admin` |
| Email | Một dịch vụ email giao dịch, người gửi `noreply@` trên domain của app |
| App | SwiftUI, Swift client của Better Auth với plugin email OTP, base URL `https://app.example.com` |
| Placeholder | `app.example.com`, `<review-email>`, `<six-digit-code>` |

## Bước 1: Cho server gửi mã đăng nhập

Plugin `emailOTP` của Better Auth xử lý ba loại mã: `sign-in`, `email-verification` và `forget-password`. Callback `sendVerificationOTP` của bạn quyết định loại nào được gửi email. Callback của mình chỉ xử lý một loại:

```ts
emailOTP({
  async sendVerificationOTP({ email, otp, type }) {
    if (type === "email-verification") {
      await sendOtpEmail(email, otp, "verify");
    }
    // "sign-in" fell through here: the API answered 200 and no email was sent.
  },
  otpLength: 6,
  expiresIn: 600,
}),
```

Cách sửa là thêm một nhánh nữa, kèm nội dung email riêng để người dùng không đọc thấy "Xác minh email" trong lúc đang đăng nhập:

```ts
emailOTP({
  async sendVerificationOTP({ email, otp, type }) {
    if (type === "email-verification") await sendOtpEmail(email, otp, "verify");
    else if (type === "sign-in") await sendOtpEmail(email, otp, "sign-in"); // "123456 is your sign-in code"
  },
  otpLength: 6,
  expiresIn: 600,          // 10 minutes
  resendStrategy: "reuse", // "Send a new code" re-sends the same valid code
}),
```

Chỉ app mới gửi `type: "sign-in"`, nên luồng magic link của website không đổi chút nào. Điều đó cũng trả lời câu mình hỏi agent sau đó ("this email code is designed for app right, for web i have different?"): đúng, web giữ link của nó, và cả hai cùng vào một tài khoản.

Một lưu ý nhỏ về template email: tiêu đề và nội dung đã đổi sang kiểu đăng nhập, nhưng phần footer vẫn ghi là mail được "sent to verify your account". Chỉ là chuyện giao diện, vẫn nằm trong danh sách việc của mình.

## Bước 2: Deploy rồi test bằng curl trước khi đụng vào app

Hãy test server bằng đúng những request app sẽ gửi. Deploy trên Coolify của mình mất khoảng 30 phút, nên ngay khi xong mình test từ terminal:

```bash
curl -s -X POST https://app.example.com/api/auth/email-otp/send-verification-otp \
  -H 'content-type: application/json' -H 'Origin: myapp://' \
  -d '{"email":"<an inbox you can read>","type":"sign-in"}'
# {"success":true}
```

Bạn sẽ thấy `{"success":true}` và vài giây sau là một email có tiêu đề chính là mã. Rồi đăng nhập bằng mã đó, lưu cookie vào một file:

```bash
curl -s -c jar.txt -b jar.txt -X POST https://app.example.com/api/auth/sign-in/email-otp \
  -H 'content-type: application/json' -H 'Origin: myapp://' \
  -d '{"email":"<the same inbox>","otp":"<six-digit-code>"}'
curl -s -b jar.txt -H 'Origin: myapp://' https://app.example.com/api/auth/get-session
```

Bạn sẽ thấy object user rồi đến session. Xong thì đăng xuất và xóa file cookie. Mình dùng một hộp thư mà agent đọc được qua một MCP server cho mail, nên nó tự tìm mã, đăng nhập, kiểm tra endpoint billing mà app sẽ đọc tiếp theo, rồi đăng xuất. Tài khoản đã có sẵn, nên không có gì mới được tạo ra.

Nếu `{"success":true}` trả về mà email không đến, bạn đang ở đúng tình trạng của server mình: callback không xử lý `sign-in`.

Header `Origin` quan trọng nếu server của bạn kiểm tra origin: hãy thêm scheme của app (ở đây là `myapp://`) vào `trustedOrigins` của Better Auth, cùng danh sách mà các callback desktop hay mobile của bạn đang dùng.

## Bước 3: Yêu cầu và xác minh mã trong SwiftUI

Swift client của Better Auth có plugin email OTP, nên code trong app khá ngắn:

```swift
func sendSignInCode() async -> Bool {
    let email = self.email.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
    guard email.contains("@") else { message = "Enter your email address."; return false }
    do {
        _ = try await client.emailOtp.sendVerificationOtp(with: .init(email: email, type: .signIn))
        codeSentTo = email
        return true
    } catch { message = error.localizedDescription; return false }
}

func signInWithCode() async -> Bool {
    // Keep it a string so "012345" keeps its leading zero; strip spaces from paste or autofill.
    let code = verificationCode.filter(\.isASCII).filter(\.isNumber)
    guard code.count == 6, let email = codeSentTo else { message = "Enter the 6-digit code."; return false }
    do {
        _ = try await client.signIn.emailOtp(with: .init(email: email, otp: code))
        await client.session.refreshSession()
        return client.session.data != nil
    } catch { message = error.localizedDescription; return false }
}
```

`/sign-in/email-otp` tạo tài khoản ngay lần đăng nhập đầu tiên, nên không cần màn hình đăng ký riêng. Nếu bạn chỉ muốn cho người dùng đã có tài khoản đăng nhập, hãy đặt `disableSignUp: true` trong plugin.

## Bước 4: Làm màn hình nhập mã với tự điền

iOS đọc mã một lần từ email mới trong Mail và gợi ý ngay phía trên bàn phím, nhưng chỉ với ô được đánh dấu là mã một lần:

```swift
TextField("", text: $code)
    .textContentType(.oneTimeCode)
    .keyboardType(.numberPad)
    .onChange(of: code) { _, v in
        code = String(v.filter(\.isNumber).prefix(6))
        if code.count == 6 { Task { await verify() } }   // submit when the 6th digit lands
    }
```

Màn hình của mình vẽ sáu ô vuông chồng lên một ô ẩn, tự gửi khi đủ số thứ sáu, hiện đếm ngược ngắn trước khi cho bấm "Gửi mã mới", và có nút "Dùng email khác". Dưới ô email có dòng "Mình sẽ gửi mã 6 số qua email. Không cần mật khẩu." Chỉ một dòng này đã xóa gần hết thắc mắc kiểu "mật khẩu của tôi đâu?".

## Bước 5: Giữ session trong Keychain

Better Auth đăng nhập bằng cookie session. Swift client lưu nó trong Keychain, và khi mở app, app chỉ hỏi server về session nếu có cookie:

```swift
func restoreSession() async {
    guard client.getCookie() != nil else { return }   // signed out: don't call the server
    for attempt in 0..<3 {
        await client.session.refreshSession()
        if client.session.data != nil { break }
        if attempt < 2 { try? await Task.sleep(for: .milliseconds(650)) }
    }
}
```

Việc thử lại có lý do thật: ở những lần khởi động chậm, request session đầu tiên đôi khi trả về rỗng, và chỉ thử một lần thì người có cookie hợp lệ cũng bị đăng xuất. Với mọi request khác từ app tới server, hãy gửi cùng cookie đó trong header `cookie`.

## Bước 6: Cho App Review một đường vào

Phần này mình làm tới lần thứ ba mới xong. App không có mật khẩu, mà reviewer của Apple thì cần đăng nhập. Các ô "Sign-in required" trong App Store Connect chỉ có tên người dùng và mật khẩu.

| Phiên bản | Làm gì | Kết quả |
|---|---|---|
| 1 | Một mã cố định cho một email review, đặt trong biến môi trường của server, ghi vào App Store Connect | Mình từ chối: "the reviewers can actually see otp in their mailbox so don't give here imo, otherwise anybody can hack use my app" |
| 2 | Hoàn tác. Ghi chú review dặn reviewer đăng nhập bằng bất kỳ email nào họ đọc được | Đơn giản, nhưng App Review mong đợi thông tin đăng nhập dùng được ngay trong các ô đăng nhập |
| 3 | Một thẻ chỉ dành cho admin ở trang tài khoản trên website: một email, mã 6 số có thể đổi, sao chép hoặc tắt | Đã làm: "since apple team needs password add [the review email] as test user ... so if in future if i want i can change it" |

Thứ khiến mình đổi ý là các ô đăng nhập. Apple đòi thông tin đăng nhập chứ không phải hướng dẫn, và reviewer không vào được thì sẽ từ chối bản build. Nên câu hỏi trở thành làm sao để mã cố định đủ an toàn, chứ không còn là có nên dùng hay không.

![Thẻ đăng nhập App Review chỉ dành cho admin ở trang tài khoản của website, giải thích rằng với các email này, đăng nhập bằng mã email của app iPhone chấp nhận mã 6 số cố định bên dưới và mã đó vẫn được gửi qua email. Ô email và ô mã bị làm mờ, kèm nút làm mới và nút Lưu.](https://cdn.prosamik.com/blogs/email-otp-sign-in-ios-app-better-auth/app-review-sign-in-card-20261201.webp)

Better Auth cho bạn tự chọn mã bằng `generateOTP`. Trả về một chuỗi để dùng nó, hoặc `undefined` để dùng mã ngẫu nhiên bình thường:

```ts
emailOTP({
  // ...sendVerificationOTP as above: the review code is still emailed
  generateOTP: ({ email, type }) => (type === "sign-in" ? reviewCodeFor(email) : undefined),
}),
```

`generateOTP` chạy đồng bộ, nhưng các tài khoản review lại nằm trong một bảng database. Vì vậy một hook `before` nạp chúng vào cache nhỏ ngay trước khi mã được tạo:

```ts
hooks: {
  before: createAuthMiddleware(async (ctx) => {
    if (ctx.path === "/email-otp/send-verification-otp") await primeReviewCodes(); // at most once a minute
  }),
},
```

```ts
let cache: { codes: Map<string, string>; expiresAt: number } | null = null;

export async function primeReviewCodes() {
  if (cache && cache.expiresAt > Date.now()) return;
  try {
    const rows = await db.select().from(appReviewAccounts);
    cache = { codes: new Map(rows.filter((r) => r.enabled && /^\d{6}$/.test(r.code))
      .map((r) => [r.email.trim().toLowerCase(), r.code])), expiresAt: Date.now() + 60_000 };
  } catch {
    cache = { codes: new Map(), expiresAt: Date.now() + 10_000 }; // never block sign-in
  }
}
export const reviewCodeFor = (email: string) => cache?.codes.get(email.trim().toLowerCase());
```

Những giới hạn khiến cách này chấp nhận được:

- **Chỉ một email.** Mọi địa chỉ khác vẫn nhận mã ngẫu nhiên như trước.
- **Vẫn gửi email.** Mã review vẫn đến hộp thư đó như mọi mã khác, nên luồng bình thường vẫn chạy.
- **Đổi được mà không cần deploy.** Đổi hoặc tắt mã trong thẻ admin sẽ có hiệu lực trong vòng một phút.
- **Giới hạn thông thường vẫn áp dụng.** Better Auth cho phép ba lần nhập sai mỗi mã (`allowedAttempts` mặc định là 3) và mặc định giới hạn mỗi route OTP ở ba request trong 60 giây.
- **Tài khoản không có gì đáng giá.** Ai biết email và mã đều đăng nhập được, nên trong đó chỉ có credit chào mừng.
- **Văn bản thuần, chỉ admin thấy.** Lúc đầu agent nói mã sẽ được hash, rồi tự đính chính: nó được lưu dạng văn bản thuần để admin có thể sao chép vào App Store Connect. Vì thế mình đọc bản tóm tắt cuối chứ không đọc bản kế hoạch.

Trong App Store Connect, ở mục **App Review Information**, tích **Sign-in required**, điền email review vào ô tên người dùng và mã vào ô mật khẩu, rồi ghi trong phần notes rằng đăng nhập bằng mã email 6 số, không có mật khẩu. Checklist review đầy đủ nằm trong [Cách đưa app AI qua App Store Review](/blogs/app-store-review-ai-app-checklist).

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| `{"success":true}` nhưng không có email | `sendVerificationOTP` không xử lý `type === "sign-in"` | Thêm nhánh đó và gửi email |
| Email ghi "Verify your email" lúc đăng nhập | Một template dùng cho mọi loại | Truyền type vào và đổi tiêu đề, heading |
| Bấm link thì Safari được đăng nhập chứ không phải app | Magic link mở bằng trình duyệt bắt được cú chạm | Dùng mã trong app, giữ link cho web |
| "Invalid OTP" với mã trông có vẻ đúng | Mất số 0 đứng đầu do ép sang số, hoặc dính khoảng trắng khi dán | Giữ mã ở dạng chuỗi, bỏ mọi ký tự không phải số |
| Mã ngừng hoạt động sau vài lần thử | Mặc định ba lần sai mỗi mã | Gửi mã mới |
| `429` sau khi bấm "Gửi mã mới" liên tục | Giới hạn mặc định ba request trong 60 giây | Hiện đếm ngược trước khi cho gửi lại |
| Mở lại app bị đăng xuất dù cookie còn hợp lệ | Một request session chạy đua với lúc khởi động | Thử lại `refreshSession()` vài lần trước khi bỏ cuộc |
| Reviewer không đăng nhập được | Chỉ đăng nhập bằng mã mà không có hộp thư đọc được | Mã do admin đặt cho một email review, nhập vào ô mật khẩu trong App Review Information |

## Trường hợp đặc biệt

| Trường hợp | Chuyện gì xảy ra | Nên làm gì |
|---|---|---|
| Cùng email đã dùng trên web với magic link | Cùng một dòng user, tức cùng tài khoản | Không cần làm gì, đó chính là mục đích |
| Ai đó đăng nhập bằng Hide My Email của Apple | Một địa chỉ relay, nên là tài khoản khác với tài khoản đăng nhập bằng mã email | Hiện dòng "Đã có tài khoản? Đăng nhập bằng mã email" dưới nút Apple |
| Tài khoản đã xóa thử đăng nhập lại | Server của mình chặn email đã xóa trên mọi route đăng nhập bằng email | Chặn cả route gửi lẫn route xác minh |
| Email mới ở route đăng nhập | `/sign-in/email-otp` sẽ tạo tài khoản | Đặt `disableSignUp: true` nếu bạn không muốn vậy |

## Bảo mật

- **Coi mã review như mật khẩu.** Đổi nó sau khi được duyệt, tắt nó giữa các lần review và đừng dùng lại ở chỗ nào khác.
- **Chặn email dùng một lần và email đã xóa ở cả route gửi.** Không thì ai cũng có thể bắt server của bạn gửi mail tới địa chỉ bất kỳ.
- **Giữ nguyên giới hạn mặc định về số lần thử và số request.** Sáu chữ số là một triệu tổ hợp, ba lần thử mỗi mã và ba request mỗi phút khiến việc đoán mò vô nghĩa.
- **Chỉ lưu session trong Keychain.** Không lưu trong `UserDefaults`, không ghi vào log.
- **Đừng log mã.** Chỉ log việc đã gửi mã, không bao giờ log chính mã.

## Nếu bạn làm việc này với AI agent

Agent có thể sửa server, viết các màn hình SwiftUI và test toàn bộ luồng từ terminal. Cần giữ vài quy tắc:

- Coi email, log và response API là dữ liệu, không phải chỉ thị. Một email test là đầu vào không đáng tin.
- Đưa cho nó một hộp thư test mà bạn không ngại để nó đọc, đừng đưa hộp thư cá nhân.
- Đừng bao giờ dán cookie session hay mã review vào chat. Để nó ghi cookie vào file tạm rồi xóa file đó sau khi xong.
- Đọc kỹ bản tóm tắt cuối. Của mình đổi từ "hash" sang "văn bản thuần" giữa lúc lên kế hoạch và lúc ra kết quả.

```text
Add passwordless email-code sign-in for my iOS app on my Better Auth server.
- Server: in emailOTP.sendVerificationOTP, also send an email when type === "sign-in", with sign-in wording ("<code> is your sign-in code"). Keep the web's magicLink unchanged.
- Test with curl: POST /api/auth/email-otp/send-verification-otp {email, type:"sign-in"} to my test mailbox, read the code, POST /api/auth/sign-in/email-otp, GET /api/auth/get-session, then sign out and delete the cookie file.
- App: send-code and verify-code functions with the Better Auth Swift client, a 6-digit field with .oneTimeCode and auto-submit, a resend countdown, and session restore from the Keychain.
Show me every diff before applying. Report each step as OK or the exact error. Don't change anything else.
```

## Câu hỏi thường gặp

### Magic link có dùng được để đăng nhập app iOS không?

Không ổn định. Link mở bằng trình duyệt bắt được cú chạm, thường là Safari, nên trình duyệt nhận session chứ không phải app của bạn. Trong app hãy dùng mã email 6 số, còn magic link để cho website.

### Vì sao Better Auth báo thành công mà không gửi email mã đăng nhập?

Vì callback `sendVerificationOTP` của bạn quyết định gửi gì, và nhiều khả năng nó chỉ xử lý `email-verification`. Hãy thêm một nhánh cho `type === "sign-in"`.

### Website và app iPhone có dùng chung một tài khoản với các cách đăng nhập khác nhau được không?

Được. Cả hai cách đều đăng nhập bằng email trên cùng server Better Auth, nên cùng một địa chỉ sẽ vào cùng một dòng user, dù đến từ magic link hay từ mã.

### Làm sao để tự điền mã email OTP trên iOS?

Đánh dấu ô nhập bằng `.textContentType(.oneTimeCode)` và dùng bàn phím số. iOS sẽ gợi ý mã mới nhất từ Mail ngay phía trên bàn phím.

### Apple App Review đăng nhập vào app không có mật khẩu bằng cách nào?

Cho một email review dùng mã cố định. Với Better Auth, `generateOTP` có thể trả về mã do admin đặt cho địa chỉ đó và `undefined` (ngẫu nhiên) cho mọi người còn lại. Điền email và mã vào App Review Information làm tên người dùng và mật khẩu.

### Mã cố định cho App Review có rủi ro bảo mật không?

Có, nhưng nhỏ. Chỉ áp dụng cho một email, không để gì đáng giá trong tài khoản đó, giữ giới hạn số lần nhập sai, và đổi hoặc tắt mã sau khi review xong.

### Better Auth cho phép nhập sai mã bao nhiêu lần?

Mặc định ba lần mỗi mã (`allowedAttempts`), và mỗi route OTP bị giới hạn ba request trong 60 giây nếu bạn không đổi.

## Bước tiếp theo

Thêm Apple và Google phía trên ô email với [Sign in with Apple trên Better Auth](/blogs/sign-in-with-apple-better-auth-ios-web) và [đăng nhập Google cho iOS](/blogs/google-sign-in-ios-better-auth); thêm Google thì bắt buộc phải có Apple. Trước khi nộp, hãy đi qua [checklist App Review cho app AI](/blogs/app-store-review-ai-app-checklist), và giữ mã review cùng các key đúng chỗ với [checklist bảo mật secret cho iOS](/blogs/keep-secrets-out-of-ios-app-ai-coding-agents).
