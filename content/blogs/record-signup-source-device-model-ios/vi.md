---
title: Cách ghi lại nguồn đăng ký và đời máy vào database và công cụ email
seoTitle: Ghi lại nguồn đăng ký và đời iPhone của người dùng
description: Ghi lại mỗi người dùng đăng ký bằng cách nào: đọc đời iPhone bằng utsname, gửi app và cách đăng nhập, lưu một lần vào database rồi đồng bộ sang công cụ email.
category: Phân tích
publishedAt: 2026-12-01T02:12:29+05:30
updatedAt: 2026-12-01T02:12:29+05:30
order: 96
readTime: 12 min
primaryKeyword: theo dõi nguồn đăng ký
keywords: [theo dõi nguồn đăng ký, lấy model thiết bị ios swift, utsname machine swift, signup attribution database, đồng bộ dữ liệu người dùng sang công cụ email, first touch attribution app, mã định danh model iphone17,1, onboarding data cột json]
related: [ios-account-deletion-email-code, free-event-observability-nextjs, self-host-plunk-amazon-ses, best-analytics-tool-for-developers-self-hosted]
subclipBlurb: Subclip ghi lại mỗi tài khoản bắt đầu từ app nào, đăng nhập bằng cách nào và trên thiết bị nào, nên các app iPhone và website của Subclip biết creator mới đến từ đâu.
rankizzBlurb: Rankizz theo dõi traffic và các lần được AI search trích dẫn đến từ đâu ở phía web, có web app, REST API và MCP.
---

Sau bài này, mỗi tài khoản trong database sẽ ghi rõ nó đăng ký bằng cách nào (mã qua email, Apple hay Google), từ app nào, trên đúng đời máy nào, với phiên bản OS và app nào, ngôn ngữ và múi giờ ra sao. Bản ghi đầu tiên chỉ được ghi một lần và không bao giờ bị ghi đè, lần đăng nhập gần nhất nằm ngay cạnh, và cùng những thông tin đó cũng được đưa vào contact trong công cụ email của bạn để bạn chia nhóm email theo app hoặc thiết bị.

Bài này dành cho developer có app iOS và một server quản lý tài khoản người dùng. Ví dụ dùng Swift, một route handler Next.js, một cột JSON trong bảng user, một công cụ analytics và một nền tảng email có các trường contact. Bạn không cần SDK tracking hay mã định danh quảng cáo.

![Sơ đồ: sau khi đăng nhập, app iPhone gửi method (email_otp, apple hoặc google), tên app, deviceModel như iPhone17,1 từ utsname, deviceName iPhone, OS, phiên bản và build của app, locale, múi giờ và câu trả lời onboarding dưới dạng signup {...} tới POST /mobile/bootstrap. Endpoint này cần session và làm sạch mọi giá trị thành chuỗi ngắn. Server ghi user.onboardingData với signup chỉ ghi một lần cùng newAccount và accountCreatedAt, còn lastMobileSignIn thì ghi mỗi lần đăng nhập, và phần onboarding trên web giữ nguyên cả hai key. Server gửi một event analytics mobile_signup hoặc mobile_sign_in với cùng thông tin đó, và theo kiểu cố gắng hết mức, một event của công cụ email mobile-signup hoặc mobile-sign-in cùng các trường contact signupApp, signupMethod, signupDeviceModel, lastApp, lastDeviceModel, lastOsVersion và lastAppVersion.](https://cdn.prosamik.com/blogs/record-signup-source-device-model-ios/signup-source-flow-20261201.webp)

## Tại sao phải ghi lại

Mình muốn có việc này sau khi app iPhone thứ hai ra mắt: một hệ thống tài khoản giờ có ba cửa vào (hai app và website), và mình muốn "luôn chắc chắn là có dữ liệu đúng về nơi người dùng đăng ký", gồm cả đời máy, ở cả database lẫn công cụ email. Lý do:

- **Biết app nào mang người dùng về.** Khi hai app và một website dùng chung một tài khoản, "người dùng mới tuần này" chẳng nói lên gì nếu bạn không tách được theo nguồn.
- **Viết đúng email.** Người đăng ký ở app caption cần email onboarding khác với người đăng ký ở app chỉnh sửa video.
- **Debug theo thiết bị.** "Xuất file bị crash" trên iPhone đời cũ là chuyện khác so với trên bản Pro mới. `UIDevice.model` chỉ trả về "iPhone", còn mã định danh phần cứng mới cho biết chính xác là máy nào.
- **Giữ dữ liệu first-party.** Đây là dữ liệu của chính bạn về chính người dùng của bạn, gửi kèm một lần đăng nhập mà họ vốn đã làm, không phải công cụ theo dõi xuyên app.

## Câu trả lời nhanh

1. Trong app, sau mỗi lần đăng nhập thành công, tạo một dictionary `signup` nhỏ gồm: cách đăng nhập, app, nền tảng, model phần cứng từ `uname()`, OS, phiên bản và build của app, locale, múi giờ và câu trả lời onboarding.
2. Gửi nó tới một endpoint có xác thực (của mình là `POST /api/v1/mobile/bootstrap`, endpoint này cũng tặng credit chào mừng).
3. Trên server, làm sạch từng giá trị (chỉ nhận chuỗi, có giới hạn độ dài), rồi lưu `onboardingData.signup` **chỉ khi nó chưa có**, và luôn cập nhật `onboardingData.lastMobileSignIn`.
4. Đảm bảo mọi chỗ khác ghi vào cột này đều giữ lại hai key đó.
5. Gửi một event analytics và một event sang nền tảng email, rồi chép vài trường lên contact email. Bọc phần email lại để nó không thể làm hỏng việc đăng nhập.

## Mình chạy trên môi trường nào

| Mục | Giá trị |
|---|---|
| App | App iPhone SwiftUI, đăng nhập bằng mã email, Apple hoặc Google |
| Server | Route handler Next.js, session Better Auth, cột JSON Postgres `onboardingData` |
| Analytics | Event phía server với cùng các property |
| Công cụ email | Event Plunk cộng với các trường dữ liệu của contact |
| Placeholder | `app.example.editor`, `https://app.example.com` |

## Bước 1: Đọc đúng đời máy trong Swift

`UIDevice.current.model` trả về "iPhone" hoặc "iPad". Mã định danh phần cứng (như `iPhone17,1`) lấy từ `uname()`, ở trường `machine` của `utsname`:

```swift
enum DeviceInfo {
    /// Hardware identifier such as "iPhone17,1" (UIDevice.model only says "iPhone").
    static var model: String {
        var u = utsname(); uname(&u)
        let id = withUnsafeBytes(of: &u.machine) { String(decoding: $0.prefix(while: { $0 != 0 }), as: UTF8.self) }
        return id.isEmpty ? UIDevice.current.model : id
    }
}
```

Trên máy thật bạn sẽ thấy kiểu như `iPhone17,1`. Trên Simulator bạn sẽ thấy kiến trúc của máy Mac (`arm64`), nên hãy test trên điện thoại thật. Hãy ánh xạ mã sang tên thương mại ở server hoặc trong công cụ analytics, đừng làm trong app, để đời máy mới ra không cần cập nhật app.

## Bước 2: Dựng payload đăng ký

Chỉ thu thập những thông tin bạn sẽ dùng, và không thu gì định danh con người ngoài tài khoản họ vừa đăng nhập:

```swift
static func signup(method: String) -> [String: Any] {
    let info = Bundle.main.infoDictionary ?? [:]
    return ["method": method, "app": "editor-ios", "platform": "ios",
            "deviceModel": model, "deviceName": UIDevice.current.model,
            "osVersion": UIDevice.current.systemVersion,
            "appVersion": info["CFBundleShortVersionString"] as? String ?? "",
            "appBuild": info["CFBundleVersion"] as? String ?? "",
            "locale": Locale.current.identifier, "timeZone": TimeZone.current.identifier,
            "aiChoice": UserDefaults.standard.string(forKey: "aiChoice") ?? "",
            "makes": (UserDefaults.standard.stringArray(forKey: "makes") ?? []).sorted()]
}
```

Hai trường cuối là câu trả lời onboarding ("bạn muốn AI chỉnh sửa giúp thế nào" và "bạn làm nội dung gì"), được hỏi trước khi đăng nhập và lưu cục bộ cho tới giờ. Lưu ý `deviceName` là `UIDevice.current.model`, không phải `UIDevice.current.name`: tên máy là nhãn do chính người dùng đặt ("iPhone của Sam") và không nên nằm trong database của bạn.

## Bước 3: Gửi ngay sau khi đăng nhập

Gọi endpoint sau khi mỗi cách đăng nhập thành công, kèm theo cách đăng nhập đó là gì:

```swift
static func bootstrapAccount(method: String = "email_otp") async {
    var req = URLRequest(url: URL(string: "https://app.example.com/api/v1/mobile/bootstrap")!)
    req.httpMethod = "POST"
    req.setValue("application/json", forHTTPHeaderField: "Content-Type")
    req.setValue(sessionCookie, forHTTPHeaderField: "Cookie")
    req.setValue("editor-ios", forHTTPHeaderField: "X-Client")
    req.httpBody = try? JSONSerialization.data(withJSONObject: ["grantWelcomeCredits": true, "signup": DeviceInfo.signup(method: method)])
    _ = try? await URLSession.shared.data(for: req)
}
// email code: bootstrapAccount()   Apple/Google: bootstrapAccount(method: provider)
```

Mình cố ý để kiểu gửi xong bỏ đó. Nếu request lỗi, người dùng vẫn đăng nhập bình thường, và lần đăng nhập sau sẽ ghi `lastMobileSignIn`.

## Bước 4: Làm sạch giá trị trên server

Mọi thứ trong payload đều đến từ client, nên hãy coi đó là văn bản không đáng tin, chỉ dùng cho analytics. Đừng bao giờ dùng nó để quyết định quyền truy cập:

```ts
/** Short strings only: the client sends device and app facts, never trusted for anything but analytics. */
function clean(value: unknown, max = 80): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim().slice(0, max) : undefined;
}

function signupInfo(raw: unknown, request: NextRequest) {
  const s = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const info = {
    method: clean(s.method, 32) ?? "email_otp",
    app: clean(s.app, 48) ?? clean(request.headers.get("x-client"), 48) ?? "ios",
    deviceModel: clean(s.deviceModel, 48),
    osVersion: clean(s.osVersion, 24),
    appVersion: clean(s.appVersion, 24),
    locale: clean(s.locale, 24),
    timeZone: clean(s.timeZone, 48),
    makes: Array.isArray(s.makes) ? s.makes.map((m) => clean(m, 32)).filter(Boolean).slice(0, 16) : undefined,
  };
  return Object.fromEntries(Object.entries(info).filter(([, v]) => v !== undefined));
}
```

Giới hạn độ dài giúp client độc hại không nhét được hàng megabyte vào dòng user của bạn, và việc `app` có phương án dự phòng là header của request giúp cả các bản app cũ vẫn có nguồn.

## Bước 5: Lưu bản ghi đầu một lần, bản ghi mới nhất mỗi lần

Lần đăng nhập đầu tiên từ một app chính là nguồn đăng ký. Các lần đăng nhập sau (điện thoại thứ hai, cài lại app) không nên ghi đè nó:

```ts
const info = { ...signupInfo(body.signup, request), at: new Date().toISOString() };
const existing = (account.onboardingData ?? {}) as Record<string, unknown>;
const isNewAccount = Date.now() - new Date(account.createdAt).getTime() < 15 * 60 * 1000;
const signup = existing.signup ?? { ...info, newAccount: isNewAccount, accountCreatedAt: account.createdAt };
await db.update(user).set({ onboardingData: { ...existing, signup, lastMobileSignIn: info } }).where(eq(user.id, account.id));
```

`newAccount` phân biệt "đăng ký trong app" với "đã có tài khoản web, sau đó mới đăng nhập vào app". Cửa sổ 15 phút là lựa chọn của mình: dòng tài khoản được tạo ngay bởi lần đăng nhập, nên tài khoản mới chỉ có vài phút tuổi khi lời gọi bootstrap tới.

## Bước 6: Chặn các chỗ ghi khác xóa mất nó

Đây là lỗi mình suýt đem lên production. Route onboarding trên web của mình ghi `onboardingData` thành một object hoàn toàn mới, nên `signup` sẽ biến mất ngay khi người dùng app hoàn tất onboarding trên website. Hãy merge thay vì ghi đè, và giữ lại các key thuộc về app:

```ts
const prior = (current.onboardingData ?? {}) as Record<string, unknown>;
const kept = Object.fromEntries(Object.entries(prior).filter(([k]) => k === "signup" || k === "lastMobileSignIn"));
await db.update(user).set({ onboardingData: { ...kept, ...newOnboardingAnswers } }).where(eq(user.id, userId));
```

Hãy tìm trong code mọi chỗ ghi vào cột này trước khi tin nó. Một cột JSON dùng chung cho nhiều tính năng chỉ an toàn bằng chỗ ghi cẩu thả nhất.

## Bước 7: Gửi sang analytics và công cụ email

Cùng những thông tin đó đi tới analytics dưới dạng event (`mobile_signup` cho tài khoản mới, còn lại là `mobile_sign_in`), và tới nền tảng email dưới dạng event cộng các trường contact:

```ts
try {
  const res = await emailPlatform.trackEvent(account.email, isNew ? "mobile-signup" : "mobile-sign-in", info);
  if (res?.contact) {
    await emailPlatform.updateContactData(res.contact, {
      signupApp: signup.app, signupMethod: signup.method, signupDeviceModel: signup.deviceModel,
      lastApp: info.app, lastDeviceModel: info.deviceModel, lastOsVersion: info.osVersion, lastAppVersion: info.appVersion,
    });
  }
} catch (error) {
  console.warn("Email platform sign-in tracking failed:", error);
}
```

Các trường contact là thứ bạn dùng để chia nhóm ("đăng ký ở app caption", "vẫn đang dùng app bản 1.0"), còn event là thứ kích hoạt workflow (chuỗi email chào mừng cho `mobile-signup`). Hãy giữ tên trường ổn định, vì segment và template phụ thuộc vào chúng. Nếu bạn tự host nền tảng email, [hướng dẫn Plunk với Amazon SES](/blogs/self-host-plunk-amazon-ses) có phần cài đặt.

## Bước 8: Cập nhật phần khai báo quyền riêng tư

Giờ bạn đang thu thập dữ liệu thiết bị và mức sử dụng gắn với tài khoản, nên hãy nói rõ điều đó:

- **App Privacy trong App Store Connect.** Khai báo dữ liệu bạn thu thập, rằng nó gắn với người dùng, dùng cho analytics và chức năng của app, và không dùng để theo dõi.
- **Privacy manifest của app.** Các loại dữ liệu thu thập trong đó phải khớp với phần App Privacy. Việc đọc `UserDefaults` (cho câu trả lời onboarding) thuộc nhóm API cần khai báo lý do của Apple, nên manifest phải có lý do đó nếu chưa có.
- **Chính sách quyền riêng tư của bạn.** Ghi rõ là bạn lưu đời máy, OS và phiên bản app cùng với tài khoản.

Không cái nào trong số này là "tracking" theo định nghĩa của Apple, vì dữ liệu không được kết hợp với dữ liệu của công ty khác hay dùng cho quảng cáo. Nếu sau này bạn gửi nó cho một mạng quảng cáo thì chuyện sẽ khác.

## Những lỗi gặp đầu tiên

| Triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| Cột thiết bị ghi "iPhone" cho tất cả mọi người | `UIDevice.current.model` là dòng thiết bị, không phải model | Đọc `utsname.machine` |
| Onboarding trên web sẽ xóa bản ghi đăng ký của app | Route onboarding thay thế `onboardingData` thay vì merge | Giữ `signup` và `lastMobileSignIn` khi ghi cột |
| Đăng nhập Apple và Google sẽ bị ghi là email | Phiên bản đầu của lời gọi gán cứng `email_otp` | Truyền tên provider từ luồng đăng nhập mạng xã hội |

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| `deviceModel` là `arm64` hoặc `x86_64` | Chạy trên Simulator | Test trên máy thật |
| Tài khoản mới thiếu `signup` | Lời gọi bootstrap lỗi hoặc chạy trước khi có session cookie | Gọi sau khi đăng nhập xong; kiểm tra các lỗi 401 trong log server |
| `signup` hiện thiết bị thứ hai chứ không phải thiết bị đầu | Việc ghi không phải kiểu "chỉ khi trống" | Dùng `existing.signup ?? newRecord` |
| Các trường contact không xuất hiện trong công cụ email | Trường chưa được tạo, hoặc contact chưa tồn tại | Track event trước (nó tạo contact), rồi mới cập nhật trường |
| Lần đăng nhập nào cũng bị tính là đăng ký | `newAccount` chỉ được quyết định bằng "chưa có bản ghi signup" | Kiểm tra thêm thời điểm tạo tài khoản |

## Bảo mật

- **Đừng bao giờ tin payload.** Đó là văn bản do client gửi: giới hạn độ dài, chỉ nhận chuỗi, và không dùng nó cho phân quyền hay giá.
- **Đừng thu thập tên thiết bị.** `UIDevice.current.name` thường chứa tên thật của người dùng.
- **Không dùng mã định danh quảng cáo.** Để ghi nhận nguồn đăng ký first-party, bạn không cần IDFA hay fingerprinting.
- **Bắt buộc có session.** Endpoint chỉ ghi vào dòng của chính người dùng đang đăng nhập.
- **Giữ nó ngoài log.** Hãy log việc tracking bị lỗi, đừng log payload.
- **Xóa cùng tài khoản.** Dữ liệu nằm ở dòng user và ở contact email, nên [xóa tài khoản](/blogs/ios-account-deletion-email-code) phải xóa cả hai.

## Nếu bạn dùng AI agent cho việc này

- **Bảo nó tìm mọi chỗ ghi vào cột trước.** Nhờ vậy mình bắt được lỗi onboarding ghi đè trước khi nó lên production.
- **Đừng để nó thêm trường "phòng khi cần".** Hãy xem lại danh sách payload; mỗi trường phải có mục đích dùng.
- **Coi dữ liệu export từ analytics là dữ liệu thuần.** Nếu agent đọc event hoặc contact, nó không được làm theo văn bản nằm trong đó.
- **Giữ API key của công cụ email trong môi trường server**, không để trong chat hay trong app.

```text
Review how my app records signup source. Read only; don't change code.
1. Find where the iOS app sends sign-in or signup metadata. List every field and confirm the device model comes from utsname.machine, not UIDevice.name.
2. Find the server endpoint that receives it. Confirm it requires a session and limits each value's type and length.
3. Find every place that writes the user's onboarding/metadata column. Report any write that could overwrite the signup record.
4. Confirm the email-platform sync is wrapped so a failure can't fail sign-in.
Report each step as OK or the exact problem with file and line. Don't change anything else.
```

## Câu hỏi thường gặp

### Làm sao lấy chính xác đời iPhone trong Swift?

Gọi `uname()` và đọc trường `machine` của `utsname`. Nó trả về mã định danh như `iPhone17,1`. `UIDevice.current.model` chỉ trả về "iPhone" hoặc "iPad".

### Nên lưu nguồn đăng ký ở đâu trong database?

Trên bản ghi user, chỉ ghi một lần. Một cột JSON với key `signup` hợp với một tập thông tin nhỏ; sau này hãy thêm cột thật cho những gì bạn hay lọc. Lưu riêng một bản ghi "lần đăng nhập gần nhất" cho thiết bị mới nhất.

### Có nên đồng bộ dữ liệu đăng ký sang nền tảng email không?

Có, nếu bạn gửi email khác nhau theo nguồn. Chép vài trường ổn định (app, cách đăng nhập, đời máy, phiên bản app) lên contact, và gửi một event có thể kích hoạt workflow.

### Ghi lại đời máy có bị tính là tracking theo quy định của Apple không?

Không, tự nó thì không. Với Apple, tracking là liên kết dữ liệu của bạn với dữ liệu của công ty khác để quảng cáo, hoặc chia sẻ cho các bên môi giới dữ liệu. Dù vậy bạn vẫn phải khai báo dữ liệu này trong phần App Privacy.

### Nếu người dùng đăng ký trên web rồi sau đó dùng app thì sao?

Khi đó bản ghi `signup` sẽ do lần đăng nhập đầu tiên vào app ghi với `newAccount: false`, và điều đó cho bạn biết tài khoản đến từ web. Nếu cần first touch cả ở đó, hãy ghi nguồn đăng ký trên web riêng.

### Tôi có cần sự đồng ý của người dùng để ghi lại đời máy và phiên bản OS không?

Đây là dữ liệu first-party gửi kèm lần đăng nhập, dùng cho analytics và hỗ trợ, nên khá phổ biến, nhưng hãy khai báo trong chính sách quyền riêng tư và phần App Privacy. Nếu bạn phục vụ khu vực có luật đồng ý nghiêm hơn, hãy kiểm tra quy định địa phương.

## Bước tiếp theo

Khi những người dùng đó rời đi, [Cách thêm tính năng xóa tài khoản bằng mã email](/blogs/ios-account-deletion-email-code) sẽ xóa đúng những dữ liệu này và dừng email gửi cho họ. Để theo dõi event sản phẩm mà không cần nền tảng trả phí, xem [observability event miễn phí cho Next.js](/blogs/free-event-observability-nextjs). Các bản ghi đăng ký mô tả ở đây đến từ các app iPhone của [Subclip](subclip:inline-signup-source).

Để xem traffic web và các lần được AI search trích dẫn đến từ đâu, [Rankizz](rankizz:inline-guide-tracking) theo dõi từ khóa và các lần được AI search trích dẫn.
