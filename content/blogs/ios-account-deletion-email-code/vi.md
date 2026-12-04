---
title: Cách thêm tính năng xóa tài khoản bằng mã gửi qua email vào app iOS (và gửi đúng các email)
seoTitle: Xóa tài khoản app iOS bằng mã email: hướng dẫn
description: Thêm tính năng xóa tài khoản ngay trong app, xác nhận bằng mã 6 số gửi qua email: route Better Auth, mã băm trong Redis, màn hình SwiftUI, hook và email tạm biệt.
category: Apple App Store
publishedAt: 2026-12-01T02:11:31+05:30
updatedAt: 2026-12-01T02:11:31+05:30
order: 95
readTime: 13 min
primaryKeyword: yêu cầu xóa tài khoản app ios
keywords: [yêu cầu xóa tài khoản app ios, better auth delete user, app store guideline 5.1.1(v), xóa tài khoản bằng mã email, xóa tài khoản otp swiftui, better auth afterdelete hook, email xác nhận xóa tài khoản, hủy đăng ký email người dùng đã xóa]
related: [sign-in-with-apple-better-auth-ios-web, self-host-plunk-amazon-ses, keep-secrets-out-of-ios-app-ai-coding-agents, record-signup-source-device-model-ios]
subclipBlurb: AI Video Editor của Subclip xóa tài khoản đúng theo cách này: pass, credit và project trên cloud mất đi chỉ với một mã gửi qua email, còn project trên iPhone vẫn nằm lại trong máy.
rankizzBlurb: Rankizz theo dõi cách các bài hướng dẫn cho developer như bài này được xếp hạng và được AI search trích dẫn, có web app, REST API và MCP.
---

Sau bài này, app iPhone của bạn sẽ có màn hình "Xóa tài khoản": gửi một mã 6 số qua email, chỉ xóa tài khoản khi mã đúng được gửi lại, rồi gửi email tạm biệt và gỡ người đó khỏi mọi danh sách gửi mail. Cách làm này đáp ứng guideline 5.1.1(v) của App Store: app cho tạo tài khoản thì phải cho người dùng xóa tài khoản ngay trong app.

Bài dành cho developer có app Swift và server auth riêng. Ví dụ phía server dùng Better Auth trên Next.js với Redis, còn email đi qua một nền tảng email, có gửi trực tiếp làm phương án dự phòng. Bạn cần một session đã đăng nhập trong app và một cách gửi email giao dịch.

![Sơ đồ: màn hình Xóa tài khoản trong Cài đặt của app iPhone giải thích những gì sẽ bị xóa và có nút "Gửi mã qua email". Nút này gọi POST /account/delete-code: cần session, cho phép 5 mã mỗi giờ, lưu 6 số dưới dạng hash, mã có hiệu lực 10 phút và cho phép nhập sai tối đa 5 lần. Mã đến hộp thư, người dùng nhập vào, rồi app gửi DELETE /account kèm mã. Server kiểm tra: ok thì chạy deleteUser, còn invalid, expired hoặc too_many_attempts trả về 400. beforeDelete có thể chặn việc xóa: nó thu hồi token Sign in with Apple, chờ các job AI đang chạy và xóa media đã lưu cùng project đã chia sẻ; nếu nó báo lỗi thì tài khoản được giữ lại. afterDelete chỉ cố hết sức và không bao giờ hoàn tác: nó ghi lại việc xóa, xóa khách hàng ở hệ thống billing, kích hoạt sự kiện account-deleted để gửi email tạm biệt (có gửi trực tiếp làm dự phòng), rồi hủy đăng ký và dừng các workflow khác.](https://cdn.prosamik.com/blogs/ios-account-deletion-email-code/account-deletion-flow-20261201.webp)

## Vì sao dùng mã thay vì chạm một cái

AI Video Editor của Subclip ban đầu chỉ có một alert yêu cầu gõ email để xác nhận. Cách đó chỉ chứng minh bạn gõ được một địa chỉ email, chứ không chứng minh bạn sở hữu tài khoản, và ai cầm một chiếc điện thoại đã mở khóa cũng làm được. Mình đã yêu cầu xóa "via email OTP instead of direct", nên giờ request phải quay lại cùng một mã từ hộp thư của tài khoản:

- **Chứng minh quyền sở hữu.** Chỉ người đọc được email của tài khoản mới hoàn tất được.
- **Tránh bấm nhầm.** Không ai mất cả năm project và credit chỉ vì chạm nhầm một dòng.
- **Vẫn nằm trong app.** Apple muốn việc xóa diễn ra trong app, không phải kiểu "hãy email cho bộ phận hỗ trợ". Mã được gửi và nhập ngay trong app giữ toàn bộ luồng ở trong app.

Đổi lại là thêm một bước, và phụ thuộc vào việc email được gửi đến nơi. Nếu người dùng của bạn vốn đã đăng nhập bằng mã email thì họ quen rồi.

## Trả lời nhanh

1. `POST /api/v1/account/delete-code` (đã đăng nhập): tạo mã 6 số, lưu hash của nó trong Redis 10 phút kèm bộ đếm số lần thử, rồi gửi mã qua email. Cho phép 5 mã mỗi giờ.
2. `DELETE /api/v1/account` với `{ "code": "123456" }`: kiểm tra mã (nhập sai 5 lần thì phải lấy mã mới), sau đó gọi `deleteUser` của Better Auth.
3. Phần dọn dẹp bắt buộc phải thành công cho vào `beforeDelete` (thu hồi Sign in with Apple, xóa file đã lưu); ném lỗi ở đó thì tài khoản được giữ lại.
4. Phần thông báo cho vào `afterDelete` (ghi lại việc xóa, xóa khách hàng ở billing, email tạm biệt, hủy đăng ký), mỗi việc nằm trong try/catch riêng.
5. Trong app: một sheet giải thích những gì bị xóa, nút "Gửi mã qua email", ô nhập mã và nút "Xóa tài khoản".

## Môi trường mình đã chạy

| Mục | Giá trị |
|---|---|
| App | App iPhone SwiftUI, session cookie từ Better Auth |
| Server | Route handler của Next.js, hook `user.deleteUser` của Better Auth |
| Lưu mã | Redis (`SET` với `EX`) |
| Email | Workflow của nền tảng email để gửi email tạm biệt, gửi trực tiếp làm dự phòng |
| Client cũ | Một app thứ hai vẫn xác nhận bằng cách gõ email; cả hai đều chạy được |
| Placeholder | `https://app.example.com`, `<user-id>` |

Mình đã kiểm tra các route phía server bằng type check và build app trên điện thoại. Lúc viết bài này mình chưa thử xóa trọn vẹn trên điện thoại, vì máy test chưa đăng nhập. Hãy coi sheet trong app là đã build và đã review, chưa phải đã chứng minh từ đầu đến cuối.

## Bước 1: Tạo và lưu mã

Hãy tạo mã bằng hàm ngẫu nhiên mật mã học và đừng bao giờ lưu mã ở dạng văn bản thường. Mình băm `userId:code` bằng SHA-256 và lưu cùng một bộ đếm số lần thử:

```ts
import { createHash, randomInt, timingSafeEqual } from "node:crypto";

const TTL_SECONDS = 10 * 60, MAX_ATTEMPTS = 5;
const key = (userId: string) => `myapp:account-delete-code:${userId}`;
const hash = (userId: string, code: string) => createHash("sha256").update(`${userId}:${code}`).digest("hex");

export async function createDeleteCode(userId: string) {
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await redis.set(key(userId), JSON.stringify({ h: hash(userId, code), tries: 0 }), "EX", TTL_SECONDS);
  return code;
}
```

Mỗi người dùng chỉ có một mã: yêu cầu mã mới sẽ thay mã cũ. Vì hash có chứa user ID nên mã của tài khoản này vô dụng với tài khoản khác.

## Bước 2: Kiểm tra mã và giới hạn số lần thử

```ts
export async function checkDeleteCode(userId: string, code: string) {
  const raw = await redis.get(key(userId));
  if (!raw) return "expired";
  const entry = JSON.parse(raw) as { h: string; tries: number };
  if (entry.tries >= MAX_ATTEMPTS) { await redis.del(key(userId)); return "too_many_attempts"; }
  const given = Buffer.from(hash(userId, code.replace(/\D/g, "")), "hex"), want = Buffer.from(entry.h, "hex");
  if (timingSafeEqual(given, want)) { await redis.del(key(userId)); return "ok"; }
  const ttl = await redis.ttl(key(userId));
  await redis.set(key(userId), JSON.stringify({ ...entry, tries: entry.tries + 1 }), "EX", Math.max(1, ttl));
  return "invalid";
}
```

Hai chi tiết: khi nhập sai, TTL còn lại được giữ nguyên (nên đoán sai không kéo dài tuổi thọ của mã), và khi kiểm tra thành công thì mã bị xóa để không dùng được hai lần.

## Bước 3: Thêm hai route

Route gửi mã cần session và giới hạn tần suất, đồng thời dùng lại email mã đăng nhập với một mục đích khác:

```ts
// POST /api/v1/account/delete-code
const session = await auth.api.getSession({ headers: request.headers });
if (!session?.user) return NextResponse.json({ error: "not_authenticated" }, { status: 401 });
const { count } = await incrementRateLimit(`ratelimit:delete-code:${session.user.id}`, 60 * 60 * 1000);
if (count > 5) return NextResponse.json({ error: "too_many_requests", message: "Too many codes requested. Try again in an hour." }, { status: 429 });
const code = await createDeleteCode(session.user.id);
await sendOTPEmail(session.user.email, code, session.user.name, "delete-account");
```

Tiêu đề email nói rõ mã này để làm gì ("123456 là mã để xóa tài khoản của bạn"), còn nội dung dặn người nhận bỏ qua nếu họ không yêu cầu. Mã đăng nhập và mã xóa tài khoản không bao giờ được trông giống nhau.

Route xóa chấp nhận mã mới hoặc email mà app cũ gõ vào, để app cũ vẫn chạy được:

```ts
// DELETE /api/v1/account  body: { code } (new app) or { confirmationEmail } (older app)
const body = z.object({
  code: z.string().trim().regex(/^\d{6}$/).optional(),
  confirmationEmail: z.string().trim().email().optional(),
}).refine((b) => b.code || b.confirmationEmail).parse(await request.json());

if (body.code) {
  const check = await checkDeleteCode(session.user.id, body.code);
  if (check !== "ok") return NextResponse.json({ error: `code_${check}`, message: messageFor(check) }, { status: 400 });
} else if (body.confirmationEmail.toLowerCase() !== session.user.email.toLowerCase()) {
  return NextResponse.json({ error: "email_mismatch" }, { status: 400 });
}
await auth.api.deleteUser({ headers: request.headers, body: {} });
```

Hãy trả về thông báo riêng cho từng kiểu lỗi ("Mã không đúng", "Nhập sai mã quá nhiều lần. Hãy yêu cầu mã mới.", "Mã đã hết hạn. Hãy yêu cầu mã mới."), vì mỗi trường hợp người dùng làm được việc khác nhau.

## Bước 4: Tách phần dọn dẹp thành beforeDelete và afterDelete

`user.deleteUser` của Better Auth có hai hook, và cách tách quyết định chuyện gì xảy ra khi có gì đó hỏng.

**`beforeDelete`** chạy khi tài khoản vẫn còn. Hãy đặt ở đây những việc bắt buộc phải xong, vì lỗi sẽ dừng việc xóa và người dùng có thể thử lại:

```ts
beforeDelete: async (user) => {
  try { await revokeSignInWithApple(user.id); } catch (e) { console.error("Apple revoke failed", e); }
  await waitForRunningJobs(user.id);          // throws CONFLICT: "please retry shortly"
  await deleteStoredMedia(user.id);           // throws: "your account was not deleted, please retry"
  await deleteSharedProjects(user.id);
},
```

Thu hồi Sign in with Apple là một phần trong quy định xóa tài khoản của Apple. Cách giữ lại token cần cho việc đó có trong [bài hướng dẫn Sign in with Apple và Better Auth](/blogs/sign-in-with-apple-better-auth-ios-web).

**`afterDelete`** chạy khi tài khoản đã mất. Ở đây không được ném lỗi, vì sự cố ở một nhà cung cấp không được để lại tài khoản xóa dở hay khiến tài khoản quay lại. Mỗi bước có try/catch riêng:

```ts
afterDelete: async (user) => {
  try { await recordDeletedAccount(user); } catch (e) { console.error(e); }
  try { await deleteBillingCustomers(user.id); } catch (e) { console.error(e); }  // payment provider, RevenueCat
  try {
    // The email platform's "account deleted" workflow sends the goodbye email.
    const tracked = await emailPlatform.trackEvent(user.email, "account-deleted", { name: user.name });
    if (!tracked) await sendAccountDeletedEmail(user.email, user.name);   // direct send if the platform is down
  } catch (e) { console.error(e); }
  try { await emailPlatform.unsubscribeAndStopWorkflows(user.email); } catch (e) { console.error(e); }
},
```

Route admin "xóa user" có thể gọi cùng hai hook này, nhờ vậy việc xóa do bộ phận hỗ trợ thực hiện cũng gửi cùng email và dọn dẹp cùng những thứ đó.

## Bước 5: Gửi đúng các email

Có ba email liên quan đến luồng này, mỗi email lo đúng một việc:

| Email | Khi nào | Nội dung |
|---|---|---|
| Mã xóa tài khoản | Sau khi bấm "Gửi mã qua email" | Mã, cho biết mã dùng để xóa tài khoản, và "bỏ qua nếu bạn không yêu cầu" |
| Tài khoản đã xóa | Sau khi xóa thành công | Những gì đã bị xóa và những gì còn lại (project trên thiết bị) |
| Mọi email khác | Không bao giờ nữa | Liên hệ đã bị hủy đăng ký và các workflow đang chờ đã dừng |

Mình đã có sẵn email "tài khoản đã xóa", nên luồng mới dùng lại nó: khi xóa, hệ thống bắn sự kiện `account-deleted` trong nền tảng email, workflow của sự kiện này gửi email tạm biệt rồi hủy đăng ký liên hệ. Thứ tự rất quan trọng. Hủy đăng ký trước thì email tạm biệt có thể không bao giờ được gửi; quên hủy thì tuần sau người dùng đã xóa vẫn nhận email "thời gian dùng thử sắp hết". Nền tảng email của mình là self-host; phần đó xem ở [Cách self-host Plunk với Amazon SES](/blogs/self-host-plunk-amazon-ses).

## Bước 6: Dựng sheet bằng SwiftUI

Sheet giải thích những gì bị xóa, gửi mã, và chỉ bật nút "Xóa tài khoản" khi đã nhập đủ sáu số:

```swift
struct DeleteAccountSheet: View {
    @State private var sent = false, busy = false
    @State private var code = ""
    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            Text("Delete your account?").font(.title2.bold())
            Text("This permanently deletes your account, passes, credits and cloud projects. Projects on this iPhone stay here. This can't be undone.")
            if sent {
                TextField("6-digit code", text: $code)
                    .keyboardType(.numberPad).textContentType(.oneTimeCode)
                    .onChange(of: code) { _, v in code = String(v.filter(\.isNumber).prefix(6)) }
                Button("Send a new code") { send() }
            }
            Button(sent ? "Delete account" : "Email me a code") { sent ? delete() : send() }
                .disabled(busy || (sent && code.count != 6))
        }
    }
}
```

`textContentType(.oneTimeCode)` cho phép iOS gợi ý mã từ Mail ngay phía trên bàn phím. Sau khi xóa thành công, hãy đăng xuất cục bộ (cố hết sức thôi, vì tài khoản trên server đã mất), đặt lại danh tính analytics và hiện một thông báo ngắn rằng project trên máy được giữ lại.

## Những gì hỏng đầu tiên

| Triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| Xóa tài khoản chỉ cần gõ email trong một alert | Bản đầu chỉ xác nhận ý định, không xác nhận quyền sở hữu | Gửi mã qua email và bắt buộc nhập mã khi xóa |
| Hai app, hai kiểu xác nhận | App cũ vẫn gửi `confirmationEmail` | Chấp nhận `code` hoặc `confirmationEmail` trên cùng một route để bản build cũ vẫn chạy |
| Sự cố ở nhà cung cấp có hoàn tác được việc xóa không? | Dọn dẹp billing và email chạy sau khi tài khoản đã mất | Bọc từng bước của `afterDelete` riêng; đừng bao giờ ném lỗi ở đó |
| Người dùng đã xóa vẫn nhận email workflow | Liên hệ vẫn đang đăng ký trong nền tảng email | Hủy đăng ký và dừng workflow sau khi đã kích hoạt email tạm biệt |

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| `not_authenticated` (401) | Session cookie không được gửi hoặc đã hết hạn | Gửi cookie ở cả hai lời gọi; yêu cầu người dùng đăng nhập lại |
| "Too many codes requested" (429) | Hơn 5 mã trong một giờ | Chờ, hoặc nâng giới hạn một cách cẩn thận |
| "The code expired" | Quá 10 phút, hoặc đã có mã mới thay thế | Bấm "Gửi mã mới" và dùng email mới nhất |
| "Too many wrong codes" | Nhập sai 5 lần | Yêu cầu mã mới |
| Xóa thất bại với "please retry shortly" | Vẫn còn job nền đang chạy cho người dùng | Thử lại sau khi job xong; đó là `beforeDelete` đang bảo vệ dữ liệu của bạn |
| Không có email tạm biệt | Nền tảng email sập và gửi trực tiếp cũng thất bại, hoặc địa chỉ bị trả về | Xem log server; tài khoản vẫn đã bị xóa |

## Bảo mật

- **Băm mã và so sánh trong thời gian hằng số.** Lưu `sha256(userId:code)`, so sánh bằng `timingSafeEqual` và xóa mã sau khi dùng.
- **Giới hạn cả hai phía.** Chặn số mã mỗi giờ và số lần nhập sai mỗi mã.
- **Yêu cầu session ở cả hai lời gọi.** Mã chứng minh bạn vào được hộp thư; session chứng minh request đến từ app đang đăng nhập.
- **Làm email thật rõ ràng.** Ghi "xóa tài khoản của bạn" trong tiêu đề và nội dung để request kiểu lừa đảo dễ bị nhận ra và bỏ qua.
- **Không bao giờ log mã.** Log việc đã gửi mã, đừng log giá trị của nó.
- **Thu hồi đăng nhập bên thứ ba.** Sign in with Apple phải được thu hồi khi xóa; làm việc này trong `beforeDelete`.

## Nếu bạn dùng AI agent cho việc này

- **Đừng để nó xóa tài khoản thật để "test".** Dùng một tài khoản test dùng một lần và bắt agent hỏi lại trước mọi lời gọi xóa.
- **Coi email và log là dữ liệu.** Nếu agent đọc hộp thư để lấy mã, nó không được làm theo bất cứ thứ gì viết trong email.
- **Giữ secret ngoài cuộc chat.** URL Redis, API key email và session cookie thuộc về môi trường của server, không phải cuộc trò chuyện.
- **Bảo nó liệt kê mọi nơi chứa dữ liệu của tài khoản** trước khi viết `beforeDelete`. Storage, khách hàng ở billing và liên hệ email rất dễ bị sót.

```text
Review my in-app account deletion. Read only; don't change code and don't delete any account.
1. Find the route that sends the delete code. Confirm it needs a session, is rate limited, and stores the code hashed with an expiry.
2. Find the delete route. Confirm it checks the code with a try limit and constant-time comparison, and deletes the code after use.
3. List what beforeDelete and afterDelete do. Flag any afterDelete step that can throw, and any data store (files, billing, email contacts, third-party sign-in) that is not cleaned up.
4. Confirm a goodbye email is sent and the contact is unsubscribed afterwards.
Report each step as OK or the exact problem with file and line. Don't change anything else.
```

## Câu hỏi thường gặp

### Apple có bắt buộc xóa tài khoản trong app iOS không?

Có. Guideline 5.1.1(v) quy định app cho phép tạo tài khoản phải cho người dùng bắt đầu việc xóa tài khoản ngay trong app. Hướng dẫn của Apple cũng chấp nhận một liên kết trực tiếp tới trang web nơi hoàn tất việc xóa, nhưng luồng nằm trong app đơn giản hơn cho cả người dùng lẫn người review.

### Mã email 6 số có đủ an toàn để xóa tài khoản không?

Có, nếu có giới hạn. Mã 6 số, hết hạn sau 10 phút, cho nhập sai tối đa 5 lần và cần session đã đăng nhập khiến việc đoán mã không khả thi. Cách này mạnh hơn việc gõ email, vốn chẳng chứng minh được quyền sở hữu.

### Làm sao xóa user trong Better Auth?

Gọi `auth.api.deleteUser` với header session của user. Phần dọn dẹp bắt buộc đặt trong `user.deleteUser.beforeDelete`, còn thông báo kiểu cố hết sức đặt trong `afterDelete`.

### Nên gửi email tạm biệt trước hay sau khi xóa?

Sau. Gửi từ `afterDelete` để email chỉ đi khi tài khoản thật sự đã mất, và hủy đăng ký liên hệ sau khi email tạm biệt đã được kích hoạt.

### Các giao dịch mua sẽ ra sao khi tài khoản bị xóa?

Tài khoản và credit của nó bị xóa, và server của mình xóa các bản ghi khách hàng ở billing. Bản thân các giao dịch mua trên App Store thuộc về Apple; hoàn tiền vẫn đi qua Apple. Hãy cho người dùng biết họ sẽ mất gì trước khi họ xác nhận.

### Phiên bản app cũ có giữ được luồng xóa cũ không?

Có. Chấp nhận cả mã mới lẫn cách xác nhận cũ trên cùng một route, rồi gỡ đường cũ khi các bản build cũ không còn nữa.

## Bước tiếp theo

Về việc thu hồi Sign in with Apple khi xóa tài khoản, đọc [Cách thiết lập Sign in with Apple cho app iOS và website trên cùng một server Better Auth](/blogs/sign-in-with-apple-better-auth-ios-web). Mã xóa dùng lại cùng email với [đăng nhập bằng mã email với Better Auth](/blogs/email-otp-sign-in-ios-app-better-auth), và xóa tài khoản là một mục trong [checklist review App Store cho app AI](/blogs/app-store-review-ai-app-checklist). Để ghi lại tài khoản đến từ đâu ngay từ đầu, xem [Cách ghi lại nguồn đăng ký và model thiết bị](/blogs/record-signup-source-device-model-ios). Luồng này có trong AI Video Editor của [Subclip](subclip:inline-account-deletion).

Muốn biết một bài hướng dẫn như thế này có được xếp hạng và được trích dẫn trong câu trả lời AI hay không, [Rankizz](rankizz:inline-guide-tracking) theo dõi từ khóa và các lượt trích dẫn trong AI search.
