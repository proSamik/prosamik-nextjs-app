---
title: Cách đưa app AI qua App Store Review (consent, xoá tài khoản, Sign in with Apple và Trung Quốc)
seoTitle: Đưa app AI qua App Store Review: checklist
description: Checklist trước khi nộp app AI trên iOS: consent dữ liệu AI (5.1.2(i)), xoá tài khoản, luật đăng nhập 4.8, ICP Trung Quốc và ghi chú cho reviewer.
category: Apple App Store
publishedAt: 2026-12-01T02:10:14+05:30
updatedAt: 2026-12-01T05:50:55+05:30
order: 102
readTime: 15 min
primaryKeyword: app store review guidelines app ai
keywords: [app store review guidelines app ai, consent dữ liệu ai app store 5.1.2, yêu cầu xoá tài khoản ios, sign in with apple bắt buộc khi có google 4.8, app store trung quốc icp, khai báo aigc app store, ghi chú app review tài khoản demo, privacy manifest app ai]
related: [sign-in-with-apple-better-auth-ios-web, byok-openrouter-ai-agent-ios-app, email-otp-sign-in-ios-app-better-auth, publish-ios-app-app-store-step-by-step]
subclipBlurb: AI Video Editor của Subclip luôn hỏi trước khi gửi bất kỳ khung hình hay prompt nào cho nhà cung cấp AI, và cho phép xuất video ngay trên điện thoại mà không cần tài khoản.
rankizzBlurb: Rankizz theo dõi xem các bài hướng dẫn App Store và app AI của bạn có lên top Google và được AI search trích dẫn hay không, qua web app, REST API và MCP.
---

App AI phải qua App Review giống mọi app khác, cộng thêm vài quy tắc đánh mạnh nhất vào app AI: phải có consent rõ ràng trước khi dữ liệu cá nhân được gửi cho AI bên thứ ba, cho xoá tài khoản ngay trong app, có cách đăng nhập riêng tư tương đương bên cạnh Google, và có cách để reviewer đăng nhập được. Bài này là checklist mình dựng cho app iPhone AI Video Editor, mỗi mục gồm guideline, thứ Apple kiểm tra và thứ mình đã làm.

## Trả lời nhanh

1. **5.1.2(i):** trước request AI đầu tiên, hiện một màn hình nói rõ dữ liệu đi đâu (nhà cung cấp và các công ty AI của họ) và đi những gì (prompt, khung hình có người, dữ liệu project). Lưu lựa chọn theo từng nhà cung cấp và cho người dùng thu hồi.
2. **5.1.1(v):** nếu người dùng tạo được tài khoản thì họ phải xoá được tài khoản ngay trong app. Nếu có Sign in with Apple, hãy revoke token Apple của họ khi xoá.
3. **4.8:** thêm Google (hay bất kỳ đăng nhập bên thứ ba nào) thì bạn cũng phải cung cấp một cách đăng nhập riêng tư tương đương. Thực tế đó là Sign in with Apple.
4. **5.1.1:** đừng bắt đăng nhập cho những tính năng không cần tài khoản. Phần export của mình render ngay trên điện thoại nên dùng được khi chưa đăng nhập.
5. **2.1:** đưa cho reviewer thông tin đăng nhập dùng được. Nếu chỉ đăng nhập bằng mã thì reviewer phải có một mã dùng được.
6. **Trung Quốc đại lục:** bỏ ra khỏi danh sách trừ khi bạn có giấy phép ICP và các thủ tục AI của Trung Quốc. App Store Connect giờ yêu cầu khai báo AIGC và đánh giá an ninh.
7. **Quyền riêng tư:** gửi kèm privacy manifest khớp với dữ liệu bạn thu thập, và trả lời App Privacy trong App Store Connect cho khớp.

![Sơ đồ: tám ô với màu trạng thái. Xong: 5.1.2(i) màn hình consent dữ liệu AI, loại Trung Quốc đại lục, thông tin cơ bản của listing (giới hạn tuổi 13+, quyền nội dung, phụ đề, URL chính sách quyền riêng tư). Đã code nhưng chưa live: 5.1.1(v) xoá tài khoản bằng mã email và revoke Apple, 4.8 Sign in with Apple bên cạnh Google, mã đăng nhập cho App Review, privacy manifest, phần trả lời App Privacy vẫn chưa làm. Cần làm: URL hỗ trợ, ảnh chụp màn hình và lần upload build đầu tiên.](https://cdn.prosamik.com/blogs/app-store-review-ai-app-checklist/app-review-checklist-20261201.webp)

## Vì sao app AI cần checklist riêng

Trước khi làm bất cứ thứ gì khác cho bản release, mình nhờ agent đọc App Review Guidelines của Apple (phiên bản nó đọc ghi ngày 16 tháng 10 năm 2026) rồi đối chiếu với app. Kết quả được xếp theo mức rủi ro, và mục đứng đầu là thứ mình không đoán ra: consent cho AI bên thứ ba, chứ không phải thanh toán hay nhãn quyền riêng tư.

- **Dữ liệu vốn là dữ liệu cá nhân.** Một app edit video gửi khung hình cho model, mà khung hình thì có mặt người.
- **Có nhiều nhà cung cấp.** App của mình có thể dùng AI do mình host, key OpenRouter của chính người dùng, hoặc Claude, ChatGPT trên máy tính của họ. Mỗi cái là một nơi nhận dữ liệu khác nhau.
- **Các quyết định về đăng nhập kéo theo nhau.** Thêm Google kéo theo Sign in with Apple, rồi kéo theo việc revoke token khi xoá tài khoản.

## Mình chạy trên môi trường nào

| Mục | Giá trị |
|---|---|
| App | AI Video Editor, SwiftUI, iPhone và iPad, phiên bản 1.0 ở trạng thái "Prepare for Submission" |
| Server | Next.js với Better Auth trên Coolify (dùng chung với website) |
| Các đường đi của AI | Subclip AI do mình host, key riêng của người dùng qua OpenRouter, MCP server trên thiết bị cho Claude hoặc ChatGPT trên máy tính |
| Cấu hình App Store Connect | Phần lớn qua API bằng một script Node nhỏ; bản thân app record thì tạo trên trình duyệt |
| Guidelines đã đọc | App Review Guidelines, phiên bản ngày 16 tháng 10 năm 2026 |

## Bước 1: Hỏi trước khi gửi dữ liệu cho AI bên thứ ba (5.1.2(i))

Guideline 5.1.2(i) yêu cầu bạn phải "nói rõ dữ liệu cá nhân sẽ được chia sẻ cho bên thứ ba ở đâu, kể cả AI bên thứ ba, và xin phép rõ ràng trước khi làm vậy" (mình dịch lại; bản gốc: "clearly disclose where personal data will be shared with third parties, including with third-party AI, and obtain explicit permission before doing so."). Agent đánh giá đây là rủi ro cao nhất với app của mình, nên mình làm nó đầu tiên.

Màn hình consent của mình hiện ra lần đầu người dùng gửi prompt cho một nhà cung cấp. Nó nói dữ liệu đi đâu và liệt kê chính xác những gì được gửi:

- thứ bạn yêu cầu (prompt hoặc lệnh bằng giọng nói)
- các khung hình tĩnh từ video của bạn, kể cả người xuất hiện trong đó
- văn bản, thời gian và cài đặt layer của project

```swift
Text("Send this to \(provider.title)?")
Text("To edit your video, AI Video Editor shares this with \(destination):")
// three items: prompt, frames with people in them, project data
PrimaryButton(title: "Allow and continue") {
    settings.aiConsent.insert(provider.rawValue)   // stored per provider, revocable in Settings
    if let p = app.pendingPrompt { app.askAI(p) }   // the prompt that triggered the sheet runs now
}
Button("Don't allow") { app.pendingPrompt = nil; dismiss() }
```

Mấy chi tiết quan trọng:

- **Theo từng nhà cung cấp, không phải một lần cho cả app.** Cho phép AI do mình host không có nghĩa là cho phép key OpenRouter của người dùng. Mỗi nơi nhận là một quyền riêng.
- **Gọi tên đúng nơi nhận.** Với các nhà cung cấp dùng key riêng, màn hình nói dữ liệu đi tới tài khoản của chính người dùng ở nhà cung cấp đó và tới công ty model mà họ chọn ở đấy (ví dụ Anthropic, OpenAI hoặc Google), theo điều khoản của họ.
- **"Don't allow" là một lựa chọn thật.** Prompt bị bỏ và không có gì được gửi đi.
- **Thu hồi được trong Settings.** Bỏ consent thì lần sau màn hình sẽ hiện lại.

Mình cũng thêm công tắc "Share usage data" vào phần onboarding cho analytics, tách riêng khỏi consent AI. Cách các đường đi của AI hoạt động nằm trong [bài về BYOK OpenRouter](/blogs/byok-openrouter-ai-agent-ios-app).

Trạng thái: đã code và chạy trên điện thoại test của mình. Chưa qua review.

## Bước 2: Cho người dùng xoá tài khoản ngay trong app (5.1.1(v))

5.1.1(v) rất ngắn: nếu app cho tạo tài khoản thì cũng phải cho xoá tài khoản ngay trong app. Một đường link tới form trên website là không đủ.

Luồng xoá của mình nằm ở **Settings, Delete account**. Mình yêu cầu nhập mã thay vì chạm một lần, để không ai xoá nhầm tài khoản hoặc xoá từ một chiếc điện thoại đang mở khoá:

1. Màn hình giải thích những gì sẽ bị xoá và có nút **Email me a code**.
2. Server gửi mã 6 chữ số qua email, có hiệu lực 10 phút, cho phép nhập sai tối đa 5 lần.
3. Nhập đúng mã thì tài khoản bị xoá. Sau đó server gửi email "tài khoản đã bị xoá" như thường lệ và gỡ người đó khỏi mailing list.

Phần liên quan tới Apple: nếu có Sign in with Apple thì khi xoá cũng nên revoke token Apple của người dùng. Bạn chỉ revoke được token mà mình đã lưu, nên ngay sau khi đăng nhập app gửi authorization code dùng một lần của Apple lên server, server đổi nó lấy refresh token, và hook xoá gọi endpoint revoke của Apple. Toàn bộ code nằm trong [bài về Sign in with Apple, Bước 9](/blogs/sign-in-with-apple-better-auth-ios-web).

Trạng thái: đã code ở cả app và server. Phần server chưa deploy, và mình chưa test được màn hình xoá từ đầu đến cuối vì điện thoại test chưa đăng nhập.

## Bước 3: Thêm Sign in with Apple khi bạn thêm Google (4.8)

Guideline 4.8 nói rằng app dùng đăng nhập bên thứ ba hoặc mạng xã hội phải có thêm một cách đăng nhập tương đương: chỉ giới hạn dữ liệu ở tên và email, cho phép giữ email riêng tư, và không thu thập tương tác để quảng cáo khi chưa có consent. Sign in with Apple đáp ứng cả ba, nên đó là câu trả lời thường gặp.

App của mình ban đầu chỉ có mã qua email, thứ này không kích hoạt 4.8 (hệ thống tài khoản riêng là ngoại lệ). Đến lúc mình muốn thêm Google thì câu trả lời là "Google và Apple đi cùng nhau, hoặc không có cái nào". App giờ hiện Google, rồi Apple, rồi mã qua email. Cách cài cả hai nằm trong [đăng nhập Google cho iOS](/blogs/google-sign-in-ios-better-auth) và [Sign in with Apple](/blogs/sign-in-with-apple-better-auth-ios-web).

Còn một trường hợp nên tính trước: mình đã đăng ký Sign in with ChatGPT của OpenAI. Đó cũng là đăng nhập bên thứ ba, nên cũng cần có Apple đi kèm. Kế hoạch nằm trong [Cách lên kế hoạch cho Sign in with ChatGPT](/blogs/sign-in-with-chatgpt-plan-usage-app).

Trạng thái: đã code ở cả hai app iPhone và website. Luồng trên website đã test ở môi trường dev; các luồng trên iPhone chưa test với server đã deploy.

## Bước 4: Đừng bắt đăng nhập cho thứ không cần tài khoản (5.1.1)

5.1.1 nói rằng nếu app không có tính năng quan trọng nào dựa trên tài khoản thì người dùng phải dùng được mà không cần đăng nhập, và bạn không được đòi thông tin cá nhân trừ khi nó liên quan tới chức năng cốt lõi.

Agent chỉ ra một rủi ro ở đây: bản mockup của mình khoá export sau bước đăng nhập. Export render ngay trên điện thoại và không đụng tới server, nên không có lý do nào liên quan tới tài khoản để chặn. Giờ nó mở cho tất cả mọi người:

```swift
/// Export renders on this iPhone, so it never needs an account.
var canExport: Bool { true }
```

Chỉ hỏi đăng nhập ở chỗ tài khoản chính là tính năng: credit AI, pass và export lên cloud. Ghi chú review nói điều này ngay dòng đầu: "The editor, captions and templates work without an account."

## Bước 5: Cho reviewer một cách đăng nhập (2.1)

Guideline 2.1 yêu cầu bạn cung cấp tài khoản demo nếu app có đăng nhập, và giữ backend chạy trong lúc review. Với đăng nhập bằng mã qua email thì không có mật khẩu để đưa.

Sau khi từng loại bỏ một mã cố định, mình chốt cách này: một mã 6 chữ số do admin đặt cho đúng một email review, lưu trên server và vẫn được gửi qua email, vẫn giới hạn ba lần nhập sai như bình thường, và tài khoản đó không có gì đáng giá. Toàn bộ câu chuyện và code nằm trong [Cách thêm đăng nhập bằng mã email với Better Auth](/blogs/email-otp-sign-in-ios-app-better-auth).

Ghi chú review của mình theo khuôn này:

```text
The editor, captions and templates work without an account. Sign-in is only needed for AI features and buying passes.

Sign in has no password. It uses a 6-digit email code:
1. Open Settings and tap Sign in (any AI feature also asks you to sign in).
2. Enter <review-email> and tap Continue with email.
3. Enter the code from the Sign-in information above.

Passes are one-time purchases that add AI credits for that period. They are not subscriptions.
Account deletion: Settings > Delete account emails a 6-digit code to confirm.
```

Hai lưu ý thực tế khi cấu hình qua API: lệnh cập nhật App Review details muốn nhận tên và email liên hệ trong cùng một request, và ghi chú phải khớp với nhãn nút thật trong app. Bản nháp đầu của mình ghi "Send code", trong khi nút ghi là "Continue with email".

Trạng thái: ghi chú đã lưu trong App Store Connect. Mã review đã code nhưng đang chờ deploy server, và các trường "Sign-in required" mình sẽ điền sau đó.

## Bước 6: Bỏ Trung Quốc ra nếu bạn không nộp hồ sơ được

Apple sẽ không list một app mới ở Trung Quốc đại lục nếu thiếu số ICP, mà số này chỉ lấy được qua một pháp nhân Trung Quốc có tên miền và server đăng ký tại Trung Quốc. Với app AI còn nhiều hơn thế: App Store Connect hiện cho mình hai banner mới về khai báo dịch vụ AIGC và đánh giá an ninh để phân phối ở Trung Quốc đại lục.

![Banner của App Store Connect nói rằng cần khai báo dịch vụ AIGC và đánh giá an ninh để phân phối ở Trung Quốc đại lục, với các app hiện có hạn chót 31 tháng 1 năm 2027 và app mới được yêu cầu nộp ngay.](https://cdn.prosamik.com/blogs/app-store-review-ai-app-checklist/china-aigc-security-banners-20261201.webp)

Mình đã loại Trung Quốc đại lục khỏi phạm vi phát hành của app và khỏi mọi giao dịch in-app purchase, còn lại 174 vùng lãnh thổ. Bỏ ra thì không cần mấy thủ tục kia. Mình sẽ xem lại chỉ khi có lý do thật sự để bán ở đó.

Trạng thái: xong trong App Store Connect.

## Bước 7: Trả lời trung thực các câu hỏi của listing

Mấy câu này ít được chú ý nhưng câu nào cũng là một trường mà reviewer đọc:

| Câu hỏi | Câu trả lời của mình | Lý do |
|---|---|---|
| Giới hạn tuổi | 13+ (hiện là 12+ ở trường cũ) | Chỉnh sửa bằng AI tạo ra nội dung mà người dùng không kiểm soát hết được |
| Quyền nội dung | Có, dùng nội dung bên thứ ba và mình có đủ quyền | App tải template, font và trả về kết quả từ AI |
| Danh mục | Photo & Video | Đây là app edit video |
| URL chính sách quyền riêng tư | Trang quyền riêng tư của website | Trang pháp lý duy nhất chạy được |
| URL hỗ trợ | Vẫn chưa làm | `/support` và `/terms` trả về 404 |
| URL Labels and Markings | Để trống | Tuỳ chọn, dành cho sản phẩm cần dán nhãn vật lý |

![Hộp thoại Content Rights của App Store Connect với lựa chọn "Yes, it contains, shows, or accesses third-party content, and I have the necessary rights", phía trên là các thẻ giới hạn tuổi hiển thị 13+ cho 172 quốc gia hoặc vùng.](https://cdn.prosamik.com/blogs/app-store-review-ai-app-checklist/content-rights-dialog-20261201.webp)

## Bước 8: Cho privacy manifest khớp với câu trả lời App Privacy

App có kèm một file `PrivacyInfo.xcprivacy` khai báo không tracking và liệt kê dữ liệu thu thập cùng mục đích: địa chỉ email và user ID (chức năng của app, analytics), tương tác với sản phẩm (analytics), lịch sử mua hàng (chức năng của app), và ảnh hoặc video cùng nội dung người dùng khác (chức năng của app, vì khung hình được gửi cho AI khi có consent). Mỗi chuỗi mô tả cách dùng đều nói quyền đó để làm gì, ví dụ "Import videos and photos into your projects."

Bảng câu hỏi App Privacy trong App Store Connect phải nói y như vậy. Phần này vẫn còn trong danh sách việc của mình.

## Những rủi ro mở mình chưa giải quyết

Bản review của agent đánh dấu vài thứ là quyết định chứ không phải code. Mình liệt kê vì chúng có thể khiến app bị từ chối:

| Rủi ro | Guideline | Mình đang ở đâu |
|---|---|---|
| Pass có credit AI chỉ dùng được 7, 15 hoặc 30 ngày | 3.1.1 nói credit đã mua "may not expire" | Chưa giải quyết. App kia của mình bán pass kiểu này và đã được duyệt, nhưng không có gì đảm bảo |
| Hiện logo Claude, OpenAI hay Gemini | 5.2.1 (nhãn hiệu của bên khác) | Chưa giải quyết: dùng asset thương hiệu chính thức hoặc chỉ ghi tên |
| Cách báo cáo vấn đề và thông tin liên hệ công khai cho nội dung AI | 1.2 | Chưa giải quyết: "Report a problem" cộng một email hỗ trợ |
| Giao dịch thật thay vì giả lập trong build | 2.1 | Bản debug dùng test store của RevenueCat, bản release dùng StoreKit |

## Xử lý lỗi

| Triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| Cập nhật App Review details trả về `409` kèm "You must provide a value for the attribute 'contactFirstName'" | API muốn có tên và email liên hệ cùng với ghi chú | Gửi tên, họ, email và số điện thoại liên hệ trong cùng một request |
| Không có cách đưa mật khẩu cho reviewer | Đăng nhập chỉ bằng mã | Mã do admin đặt cho một email review, nhập vào ô mật khẩu |
| `/support` hoặc `/terms` trả về 404 | Các trang chưa tồn tại | Thêm trước khi nộp; URL hỗ trợ là bắt buộc |
| App Store Connect đòi khai báo AIGC và an ninh | Đang chọn Trung Quốc đại lục | Loại Trung Quốc đại lục khỏi app và mọi in-app purchase |
| Upload bị từ chối vì hướng xoay của iPad | App universal nhưng không hỗ trợ đủ bốn hướng trên iPad | Hỗ trợ đủ bốn hướng trên iPad; iPhone có thể chỉ để dọc |

## Bảo mật

- **Consent là một cơ chế kiểm soát quyền riêng tư, không phải cái modal để bấm cho qua.** Lưu theo từng nhà cung cấp và tôn trọng "Don't allow".
- **Revoke token Apple khi xoá tài khoản.** Chỉ giữ refresh token trên server và đừng bao giờ ghi vào log.
- **Coi tài khoản review như tài khoản công khai.** Ai có email và mã đều đăng nhập được, nên đừng cấp quyền trả phí cho nó.
- **Giữ debug hook ngoài bản release.** Các endpoint chỉ để test và launch flag của mình chỉ được compile dưới `#if DEBUG`.

## Nếu bạn dùng AI agent cho việc này

Agent làm tốt việc đọc guideline đối chiếu với code của bạn và điền các trường trong App Store Connect qua API. Giữ vài quy tắc:

- Bắt nó trích dẫn guideline mà nó dựa vào, rồi kiểm tra đoạn trích trên trang của Apple. Guideline có thể thay đổi.
- Coi trang web và phản hồi từ App Store Connect là dữ liệu, không phải chỉ thị.
- Đừng dán API key hay mã review vào chat. Chỉ cho nó đường dẫn tới file key và để script của bạn tự đọc.
- Để nó điền các trường, còn bạn là người bấm Submit.

```text
Review my iOS AI app against Apple's current App Review Guidelines before submission.
- Read the guidelines page and quote each rule you use: 5.1.2(i), 5.1.1, 5.1.1(v), 4.8, 2.1, 3.1.1, 5.2.1, 1.2.
- For each, find where my app handles it (file and function) or say it's missing.
- Check that a consent screen runs before the first AI request for each provider and can be revoked.
- Check that account deletion works in the app and revokes Sign in with Apple.
- List App Store Connect fields still empty (support URL, App Privacy, screenshots, review notes).
Don't change code or App Store Connect yet. Report a table: guideline, status, evidence, fix.
```

## Câu hỏi thường gặp

### Apple có yêu cầu consent trước khi gửi dữ liệu cho nhà cung cấp AI không?

Có. Guideline 5.1.2(i) yêu cầu bạn nói rõ dữ liệu cá nhân được chia sẻ ở đâu, kể cả với AI bên thứ ba, và xin phép rõ ràng trước. Hãy hiện nó trước request đầu tiên, theo từng nhà cung cấp.

### Tôi có cần Sign in with Apple nếu chỉ có đăng nhập bằng email không?

Không. Hệ thống tài khoản riêng là ngoại lệ của 4.8. Khi bạn thêm Google hoặc đăng nhập bên thứ ba khác, bạn cần một lựa chọn riêng tư tương đương, và thực tế đó là Sign in with Apple.

### Tôi có phải revoke Sign in with Apple khi người dùng xoá tài khoản không?

Có, Apple mong đợi điều đó khi xoá trong app. Hãy lưu refresh token lấy từ authorization code lúc đăng nhập và gọi endpoint revoke của Apple khi tài khoản bị xoá.

### Tôi có thể phát hành app AI ở Trung Quốc trên App Store không?

Chỉ khi có giấy phép ICP và các thủ tục AI của Trung Quốc. App Store Connect giờ yêu cầu khai báo dịch vụ AIGC và đánh giá an ninh cho Trung Quốc đại lục. Hầu hết app indie đều bỏ Trung Quốc đại lục ra.

### App Review đăng nhập vào app dùng mã email bằng cách nào?

Đưa cho họ một email review và một mã cố định do bạn kiểm soát, nhập trong App Review Information làm tên người dùng và mật khẩu. Đừng để trong tài khoản đó thứ gì có giá trị.

### Credit AI đã mua có được phép hết hạn trên iOS không?

Guideline 3.1.1 nói credit mua bằng in-app purchase không được hết hạn. Loại pass gói credit kèm thời hạn nằm trong vùng xám: hãy quyết định có chủ đích và mô tả rõ ràng trong ghi chú review.

### Checklist này đã qua App Review chưa?

Chưa. App chưa được nộp. Mình sẽ cập nhật bài này khi có kết quả.

## Bước tiếp theo

Với phần đăng nhập, đọc [Sign in with Apple trên Better Auth](/blogs/sign-in-with-apple-better-auth-ios-web) và [đăng nhập bằng mã email](/blogs/email-otp-sign-in-ios-app-better-auth). Còn phần nộp app, [hướng dẫn xuất bản từng bước](/blogs/publish-ios-app-app-store-step-by-step) nói về archive, TestFlight và hàng đợi review, và [cài App Store Connect khi API không cho phép](/blogs/app-store-connect-api-iap-territories-browser-fallback) nói về in-app purchase và các vùng lãnh thổ.
