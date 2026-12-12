---
title: Cách sửa build TestFlight bị kẹt ở Processing trong App Store Connect (làm gì, theo thứ tự)
seoTitle: Cách sửa build TestFlight bị kẹt Processing nhiều ngày
description: Build kẹt ở Processing nhiều ngày? Kiểm tra app, chờ 24 giờ, liên hệ Apple, rồi bisect. Lỗi của mình là một thư mục tên payload nằm trong app.
category: Apple App Store
publishedAt: 2026-12-11T23:30:00+05:30
updatedAt: 2026-12-12T22:30:00+05:30
order: 151
readTime: 16 min
primaryKeyword: build testflight bị kẹt processing
keywords: [app store connect build kẹt processing, testflight kẹt processing, testflight processing lâu, testflight processing bao lâu, build không hiện trên app store connect, build không hiện trong testflight, app store connect processing nhiều ngày, buildUploads PROCESSING, upload succeeded nhưng không có build, xcode upload thành công nhưng không thấy build, altool build status, processing app store connect không xong, ipa thư mục payload, bisect build ios, STATE_ERROR.INVALID_STATE build upload]
related: [launch-ios-app-app-store-connect-api-agent, how-to-use-testflight-for-ios-app-testing, xcodegen-ai-coding-agent-project-yml, offline-web-renderer-ios-app-wkwebview, publish-ios-app-app-store-step-by-step]
subclipBlurb: Cả hai app trong câu chuyện này là app iPhone của Subclip, và thư mục làm kẹt processing chứa preset phụ đề và font cho renderer offline của Subclip.
rankizzBlurb: Rankizz theo dõi xem các bài hướng dẫn xử lý lỗi iOS của bạn có lên top Google và được AI search trích dẫn không, để người bị kẹt build giống bạn tìm thấy chúng.
---

Suốt mười ngày, mọi build TestFlight mình upload đều nằm ở "Processing" trong App Store Connect và không bao giờ ra khỏi đó. Hai app, một tài khoản, hàng chục lần upload. Lần upload nào cũng báo thành công. Không lỗi, không cảnh báo, không email. Apple Support, Developer Forums và Feedback Assistant đều không nói được vì sao.

Nguyên nhân là một thư mục trong app của mình tên là `payload`. Đổi tên thành `bundle-data` là cả hai app chạy lại bình thường.

**Cập nhật ngày 12/12: Apple đã xác nhận.** Team App Store của Apple trả lời rằng processing sẽ lỗi nội bộ khi app bundle có một thư mục tên `payload`, viết hoa hay viết thường gì cũng vậy, nằm cạnh file thực thi, vì quy trình xử lý của họ nhầm thư mục đó với cấu trúc của chính file nén. Cách sửa của họ cũng giống cách mình tìm ra: đổi tên thư mục (họ gợi ý kiểu như `web-assets`), cập nhật mọi chỗ trong app còn dùng tên cũ, rồi upload build mới. Chi tiết ở phần [Câu trả lời của Apple](#câu-trả-lời-của-apple).

Bài này gồm hai phần. Phần đầu là thứ tự mình sẽ làm vào lần tới khi build bị kẹt ở Processing, để bạn không mất mười ngày như mình. Phần sau là câu chuyện debug: làm sao một app tối giản và một lần bisect tìm ra lỗi chỉ nằm ở một chữ mà không ai khác nhìn thấy. ID và key đều là placeholder.

![Làm gì khi build TestFlight bị kẹt ở Processing, theo thứ tự: kiểm tra app của bạn, chờ 24 giờ, liên hệ Apple Developer Support, đăng bài trên Developer Forums, gửi Feedback Assistant, rồi bisect bằng một app tối giản](https://cdn.prosamik.com/blogs/app-store-connect-build-stuck-processing/todo-order-20261211b.webp)

## Trả lời nhanh

1. **Hãy nghĩ rằng lỗi có thể nằm ở app của bạn.** Xem những gì đã thay đổi từ build gần nhất được xử lý xong: resource mới, package mới, script signing mới. Nếu bundle của bạn gây ra lỗi, Apple không thể nói cho bạn biết, và bạn phải tự tìm.
2. **Chờ 24 giờ.** Processing thường mất vài phút, đôi khi vài giờ. Trang [Upload builds](https://developer.apple.com/help/app-store-connect/manage-builds/upload-builds) của Apple nói build phải được xử lý xong mới hiện trong App Store Connect, và bạn sẽ nhận email khi xong. Cả ngày không có email nghĩa là có gì đó sai.
3. **Liên hệ Apple Developer Support** trên [trang Contact Us](https://developer.apple.com/contact/), mục Distribution, rồi TestFlight. Có mẫu email bên dưới.
4. **Đăng bài trên Apple Developer Forums**, để người gặp cùng lỗi có thể tìm thấy.
5. **Gửi report qua Feedback Assistant** cho App Store Connect.
6. **Tự bisect.** Upload một app tối giản một màn hình, cùng bundle ID và cùng signing. Nếu nó được xử lý, thêm lại một nửa app thật, upload, và lặp lại đến khi có một build bị kẹt.

Của mình: một folder reference tên `payload` ở cấp trên cùng của `.app`. File `.ipa` nào cũng đã có sẵn một thư mục cấp trên cùng `Payload/` chứa app. Sau đó Apple đã xác nhận rằng một thư mục tên `payload` (viết hoa hay thường đều vậy) nằm cạnh file thực thi của app sẽ làm processing lỗi. Đổi tên nó và cập nhật các chỗ tham chiếu.

## Mình đã chạy thử trên môi trường nào

| Mục | Giá trị |
|---|---|
| App | Hai app iOS trên một tài khoản: Viral Captions by Subclip, và app chỉnh sửa video bằng AI giờ tên là Studio App |
| Xcode | 27.2, build từ terminal bằng `xcodebuild` |
| Project | Sinh bằng XcodeGen từ một file `project.yml` |
| Công cụ upload | Xcode Organizer, `xcodebuild -exportArchive`, Transporter và `altool` (tất cả đều giống nhau) |
| Kiểm tra | App Store Connect API với API key (`.p8`) |
| Placeholder | `<app-id>`, `<key-id>`, `<issuer-id>`, `<delivery-uuid>`, `<upload-id>`, `app.example.myapp` |

## Chuyện gì đã xảy ra, từng ngày

Khoảng ngày 30 tháng 11 và 1 tháng 12 năm 2026, mình build lại cả hai app trên một web renderer offline dùng chung (cách dựng có trong bài [xây dựng web renderer offline cho app iOS bằng WKWebView](/blogs/offline-web-renderer-ios-app-wkwebview)). Việc này thêm hai folder reference, được copy vào `.app` dưới dạng resource:

- `web`: renderer đã build, khoảng 47 MB và khoảng 2.000 file JS.
- `payload`: khoảng 1,6 MB, 35 file. Một project trống, preset phụ đề, GSAP, runtime của HyperFrames, một stylesheet font và các file font.

Code Swift tìm thư mục này như sau:

```swift
let root = Bundle.main.url(forResource: "payload", withExtension: nil)
```

Từ ngày 1 tháng 12, mọi lần upload của cả hai app đều nằm ở Processing. Mãi mãi.

| Ngày | Mình đã làm gì | Kết quả |
|---|---|---|
| Từ 1/12 trở đi | Upload build mới của cả hai app, version mới và build number mới | "UPLOAD SUCCEEDED", `altool` validation qua, build kẹt ở Processing |
| 2, 4 và 6/12 | Ba lượt email với Apple Developer Support trong một case Distribution / TestFlight | Không sửa được |
| 6/12 | Bài trên forum: "Builds stuck in Processing since Dec 1, 2026 on all apps (Xcode, Transporter and altool)" | 25 lượt xem, 0 trả lời |
| 7/12 | Feedback Assistant: "All App Store Connect builds stuck in Processing for 6 days" | Bị đóng: "Unable to diagnose with current information" |
| 10/12 | Bundle ID mới và một app record hoàn toàn mới trên App Store Connect | Vẫn kẹt |
| 11/12 | Bisect bằng một app tối giản | Tìm ra trong một buổi tối |

Vài chi tiết khiến mình tưởng lỗi là của Apple, không phải của mình:

- App Store Connect API hiện upload trong `buildUploads` với state `PROCESSING`, và build không bao giờ xuất hiện trong `/v1/builds`.
- Xóa một upload bị kẹt thì trả về `409 STATE_ERROR.INVALID_STATE`.
- Chính app Viral Captions đó đã xử lý build bình thường vào tháng 7 năm 2026.
- Công cụ upload nào cũng cho kết quả như nhau, nên không phải do Xcode.

Tất cả đều đúng, nhưng không cái nào có nghĩa là "không phải do app của bạn". Các build tháng 7 không có những thư mục mới. Đó là manh mối mình lẽ ra phải lần theo ngay từ ngày đầu.

## Bước 0: hãy nghĩ rằng lỗi có thể nằm ở app của bạn

Đây là bước mình đã bỏ qua. Mình thấy "kẹt ở mọi app, mọi công cụ" và kết luận App Store Connect bị hỏng. Không phải vậy. Cả hai app đã nhận cùng một thay đổi trong cùng một ngày, nên dĩ nhiên cả hai cùng hỏng.

Trước khi viết cho ai, hãy trả lời mấy câu này:

- Build cuối cùng được xử lý xong được upload khi nào? Từ đó đến giờ project đã thay đổi gì?
- Bạn có thêm resource, folder reference, bundle, framework, Swift package hay app extension nào không?
- Bạn có đổi signing, script build phase hay export options không?
- Tất cả app của bạn đều lỗi, hay chỉ những app có chung thay đổi? Một app khỏe mạnh trên cùng tài khoản sẽ loại trừ được lỗi ở cấp tài khoản.

Nếu các build bị kẹt có chung một thay đổi, hãy nhớ nó trong các bước tiếp theo. Có thể cuối cùng bạn vẫn phải đến Bước 5, nhưng bạn sẽ biết cần nhìn vào đâu.

## Bước 1: chờ 24 giờ

Processing bình thường chỉ mất vài phút. Hôm mình sửa được lỗi, các build nhỏ mất từ 3 đến 15 phút. Apple cũng có những ngày chậm, nên hãy cho nó trọn một ngày trước khi báo lỗi. Trang [Upload builds](https://developer.apple.com/help/app-store-connect/manage-builds/upload-builds) của Apple không hứa thời gian cụ thể: chỉ nói build phải được xử lý xong mới hiện trong App Store Connect, và bạn sẽ nhận email khi processing hoàn tất. Nếu một ngày trôi qua mà không có email, không có build, đừng chờ nữa.

Trong lúc chờ, hãy kiểm tra upload có thật sự đến nơi không. Các bản `altool` gần đây in ra một delivery UUID sau khi upload và có thể báo trạng thái của nó:

```bash
xcrun altool --upload-app -f App.ipa -t ios --apple-id <app-id> \
  --api-key <key-id> --api-issuer <issuer-id>

xcrun altool --build-status --delivery-id <delivery-uuid> \
  --api-key <key-id> --api-issuer <issuer-id>
```

Ở đây `--apple-id` là Apple ID dạng số của app trong App Store Connect, không phải tài khoản đăng nhập của bạn. API key đặt ở `~/.appstoreconnect/private_keys/AuthKey_<key-id>.p8`, chỗ `altool` sẽ tìm thấy.

## Bước 2: liên hệ Apple Developer Support

Vào [trang Contact Us](https://developer.apple.com/contact/) của Apple (bạn sẽ đăng nhập bằng Apple ID developer), chọn **Distribution**, rồi **TestFlight**, và chọn email. Đưa hết thông tin ngay từ đầu để lần trả lời đầu tiên đã có ích. Apple Support làm việc bằng tiếng Anh nên mẫu dưới đây mình để nguyên tiếng Anh. Nó gần giống những gì mình đã gửi, với placeholder:

```text
Subject: Builds stuck in Processing since <date> (<app name>, Apple ID <app-id>)

Hello,

Since <date>, every build I upload for <app name> (Apple ID <app-id>, bundle ID
<bundle-id>) stays in Processing in App Store Connect. The oldest has been there
<n> days.

- Upload succeeds every time ("UPLOAD SUCCEEDED"), with Xcode, Transporter and altool.
- No error, no warning and no email from App Store Connect.
- The App Store Connect API shows the buildUploads in state PROCESSING. The build
  never appears under /v1/builds.
- Deleting a stuck upload returns 409 STATE_ERROR.INVALID_STATE.
- Last build that processed normally: <version> (<build>) on <date>.
- What changed since then: <your list>.

Stuck uploads (version, build number, upload time, delivery UUID):
- <version> (<build>), <time>, <delivery-uuid>
- <version> (<build>), <time>, <delivery-uuid>

Could you check why processing doesn't finish, and whether anything in the
binary is blocking it?

Thanks,
<name>
<team ID>
```

![Case Apple Developer Support về build TestFlight bị kẹt ở Processing, với ba email hỗ trợ vào ngày 2, 4 và 6 tháng 12 năm 2026 và không có cách sửa](https://cdn.prosamik.com/blogs/app-store-connect-build-stuck-processing/support-case-20261211.webp)

Ba lượt email, không sửa được. Mình cũng không trách họ nhiều: nhìn từ bên ngoài, upload của mình trông hoàn toàn bình thường.

## Bước 3: đăng bài trên Developer Forums

Đăng vào mục [App Store Distribution & Marketing, App Store Connect](https://developer.apple.com/forums/topics/app-store-distribution-and-marketing/app-store-distribution-and-marketing-app-store-connect) trên [Apple Developer Forums](https://developer.apple.com/forums/). Nói rõ chuyện gì đang xảy ra, bạn đã thử gì và API hiện gì. Forum là công khai, nên đừng ghi những app ID bạn không muốn bị index.

![Bài đăng trên Apple Developer Forums về build App Store Connect bị kẹt ở Processing từ ngày 1 tháng 12 năm 2026, với 25 lượt xem và không có trả lời](https://cdn.prosamik.com/blogs/app-store-connect-build-stuck-processing/forum-post-20261211.webp)

25 lượt xem, 0 trả lời. Vẫn đáng làm: nếu bài này đã có từ lúc đó, người đến sau sẽ tìm thấy.

## Bước 4: gửi report qua Feedback Assistant

Mở [Feedback Assistant](https://feedbackassistant.apple.com/) (Apple giải thích trên [trang bug reporting](https://developer.apple.com/bug-reporting/)), chọn **App Store Connect** và **Incorrect/Unexpected Behavior**. Thêm tên app, Apple ID, build number của các build bị kẹt và các delivery UUID.

![Report Feedback Assistant về build App Store Connect bị kẹt ở Processing, bị Apple đóng với lý do "Unable to diagnose with current information"](https://cdn.prosamik.com/blogs/app-store-connect-build-stuck-processing/feedback-report-20261211.webp)

"Recent Similar Reports: None" là câu trả lời thật lòng. Không ai khác gặp bug của mình, vì bug của mình nằm trong app của mình.

## Đường vòng: một bundle ID mới

Đến ngày thứ mười, mình tạo một bundle ID hoàn toàn mới và một app record mới tinh trên App Store Connect, rồi upload cùng app đó lên. Kẹt.

Phép thử này chỉ cho biết một điều: lỗi không gắn với app record cũ. Nếu lỗi nằm trong binary, bundle ID mới chỉ mang cùng binary đó sang chỗ khác. Bỏ qua bước này, trừ khi bạn có lý do để nghi chính app record.

## Bước 5: tự debug

Đây là bước đã tìm ra lỗi, vào ngày 11 tháng 12. Đây là thứ tự mình sẽ làm lại.

### Kiểm tra upload có thật sự đến nơi

Trước tiên, loại trừ khâu upload. App Store Connect API liệt kê các file của mỗi lần upload:

```text
GET /v1/apps/{app-id}/buildUploads                 # state: PROCESSING or COMPLETE
GET /v1/buildUploads/{upload-id}/buildUploadFiles  # assetDeliveryState per file
GET /v1/builds?filter[app]={app-id}                # the build only appears after processing
```

Mọi file trong các upload bị kẹt của mình (file `.ipa`, một file zip `DTAppAnalyzerExtractorOutput` và một file XML mô tả asset) đều có `assetDeliveryState` là `COMPLETE`, đúng bộ file giống như một app khỏe mạnh. Vậy là file đã đến Apple. Chỗ treo nằm ở sau, bên trong processing.

Một script Python nhỏ sẽ poll giúp bạn. Nó cần `pip install pyjwt cryptography`:

```python
import time, jwt, requests

KEY_ID, ISSUER, APP_ID = "<key-id>", "<issuer-id>", "<app-id>"
KEY = open("<path-to>/AuthKey_<key-id>.p8").read()

def token():
    now = int(time.time())
    return jwt.encode({"iss": ISSUER, "iat": now, "exp": now + 1200, "aud": "appstoreconnect-v1"},
                      KEY, algorithm="ES256", headers={"kid": KEY_ID})

def get(path):
    r = requests.get("https://api.appstoreconnect.apple.com" + path,
                     headers={"Authorization": f"Bearer {token()}"})
    r.raise_for_status()
    return r.json()

while True:
    for u in get(f"/v1/apps/{APP_ID}/buildUploads?limit=5")["data"]:
        a = u["attributes"]
        print(a.get("cfBundleShortVersionString"), a.get("cfBundleVersion"), a.get("state"))
    time.sleep(60)
```

Một build xử lý xong sẽ chuyển sang `COMPLETE` và hiện trong `/v1/builds` với `processingState` là `VALID`. Thêm về API, key và token trong bài [tự động hóa App Store Connect bằng API](/blogs/launch-ios-app-app-store-connect-api-agent).

### Dùng một app khỏe mạnh làm đối chứng

Các app khác trên cùng tài khoản, không có Swift package và không có mấy thư mục này, được xử lý trong khoảng 4 phút ngay hôm đó. Điều này loại trừ cùng lúc tài khoản, agreement, certificate và sự cố phía Apple. Nếu bạn chỉ có một app, app tối giản ở bên dưới làm được việc tương tự.

### Những thứ mình đã sửa nhưng không phải nguyên nhân

**Signing của bundle trong Swift package.** Mình phát hiện resource bundle của bốn Swift package (RevenueCat, PostHog, ZIPFoundation và PLCrashReporter) được ký bằng certificate **Apple Development** ngay trong build App Store. Một script post-build ký chúng lúc archive bằng identity development, và bước export không bao giờ ký lại. Mình chuyển Release sang ký bằng Apple Distribution ngay từ đầu:

```yaml
    settings:
      configs:
        Release:
          CODE_SIGN_STYLE: Manual
          CODE_SIGN_IDENTITY: Apple Distribution
          PROVISIONING_PROFILE_SPECIFIER: <profile-name>
```

Đáng sửa. Build vẫn kẹt. Bỏ hẳn script thì upload lỗi ngay với `ITMS-90035`, "Code object is not signed at all", nên các bundle đó đúng là cần được ký; chỉ là phải ký bằng đúng identity.

**Bỏ từng thứ một.** Mình bỏ PostHog: vẫn kẹt. Bỏ thư mục `web`: vẫn kẹt. Bỏ bốn font thương mại khỏi `payload`: vẫn kẹt. Đoán từng mảnh một rất chậm khi mỗi lần thử tốn một lần upload và một lần chờ. Đến lúc dùng phương pháp đàng hoàng.

### Bisect bằng một app tối giản

Phương pháp: làm một app SwiftUI một màn hình thật nhỏ với **cùng bundle ID và cùng signing**. Upload nó. Nếu nó được xử lý, tài khoản và app record đều ổn. Sau đó thêm lại một nửa app thật, upload, và xem nửa nào bị kẹt. Cứ thế chia tiếp.

Với XcodeGen, app tối giản chỉ vài dòng. Thêm bớt thư mục trong `sources` rồi generate lại:

```yaml
name: MinimalProbe
options:
  bundleIdPrefix: app.example
  deploymentTarget:
    iOS: "18.0"
targets:
  MinimalProbe:
    type: application
    platform: iOS
    sources:
      - path: Sources                 # one ContentView with a Text
      - path: Resources/payload       # the folder under test
        type: folder
        buildPhase: resources
    info:
      path: Info.plist
      properties:
        CFBundleDisplayName: Probe
        UILaunchScreen: {}
        ITSAppUsesNonExemptEncryption: false
    settings:
      base:
        PRODUCT_BUNDLE_IDENTIFIER: app.example.myapp   # the real app's bundle ID
        DEVELOPMENT_TEAM: <team-id>
        CURRENT_PROJECT_VERSION: "1000"                 # a new, higher build number each upload
        MARKETING_VERSION: "1.0"
```

Nếu bạn chưa dùng XcodeGen, bài [dùng XcodeGen với AI coding agent](/blogs/xcodegen-ai-coding-agent-project-yml) nói về `project.yml`, folder reference và signing từ terminal.

Đây là mọi build thử trong buổi tối hôm đó:

| Build thử | Kết quả |
|---|---|
| App tối giản, một màn hình | Xử lý xong (khoảng 15 phút tối hôm đó; trong ngày dao động từ 3 đến 15 phút) |
| Tối giản, không có Sign in with Apple | Xử lý xong |
| Tối giản + mọi Swift package + script signing | Xử lý xong (khoảng 7 phút) |
| Tối giản + key Info.plist, privacy manifest, asset catalog | Xử lý xong (khoảng 11 phút) |
| Tối giản + toàn bộ resource thật (web, payload, plist, assets) | **Kẹt** |
| Tối giản + chỉ thư mục `web` | Xử lý xong |
| Tối giản + chỉ thư mục `payload` | **Kẹt** |
| Tối giản + chỉ font trong payload | **Kẹt** |
| Tối giản + payload không có font | **Kẹt** |
| Tối giản + toàn bộ nội dung payload, thư mục đổi tên thành `bundle-data` | Xử lý xong trong khoảng 4 phút |
| Tối giản + một thư mục tên `payload` chứa một file text | **Kẹt** |

Mình cũng upload một build tối giản dưới app Viral Captions. Nó xử lý xong trong khoảng 3 phút, nên app record đó cũng khỏe mạnh.

![Cây bisect các build thử TestFlight: package, Info.plist và thư mục web đều xử lý xong, còn mọi build có thư mục tên payload đều kẹt ở Processing](https://cdn.prosamik.com/blogs/app-store-connect-build-stuck-processing/bisect-tree-20261211.webp)

Hai lần chia đôi "payload" là chỗ thú vị nhất. Chỉ riêng font thì kẹt, và mọi thứ trừ font cũng kẹt. Khi cả hai nửa của một thứ đều lỗi, vấn đề thường nằm ở điểm chung của chúng, không phải ở thứ bên trong. Ở đây điểm chung là tên thư mục. Hai lần thử cuối xác nhận điều đó từ cả hai phía: cùng 35 file dưới tên khác thì xử lý xong, còn một file text dưới tên `payload` thì kẹt.

## Vì sao lại là thư mục tên payload

File `.ipa` là một file zip. Bên trong có một thư mục cấp trên cùng tên `Payload/` chứa `.app` của bạn. Folder reference của mình đặt thêm một thư mục thứ hai cùng tên (viết thường) ngay bên trong app:

```text
App.ipa
  Payload/
    App.app/
      payload/        <- mine
      web/
      ...
```

![File .ipa chứa Payload/App.app, nên một thư mục tên payload bên trong app bị kẹt ở Processing, còn cùng các file đó đổi tên thành bundle-data thì xử lý xong trong vài phút](https://cdn.prosamik.com/blogs/app-store-connect-build-stuck-processing/ipa-payload-clash-20261211.webp)

Lúc đầu đây chỉ là suy luận của mình từ kết quả bisect. Giờ Apple đã xác nhận.

### Câu trả lời của Apple

Vài ngày sau khi sửa xong, team App Store của Apple gửi email cho mình về mấy build bị kẹt. Phần kỹ thuật, trích nguyên văn:

> Each app bundle contains a folder of web assets named "payload" next to the executable. Our processing fails on a folder with that name in any capitalization, because it mistakes the folder for an archive layout.
>
> Please rename the folder in both apps, e.g. to web-assets. You also need to update anything in the app that refers to the old name. You can then upload new builds.

Trên thực tế, điều đó có nghĩa là:

- **Vấn đề nằm ở cái tên, không phải nội dung.** Khớp với kết quả bisect: chỉ một file text trong thư mục tên `payload` cũng kẹt, còn cả 35 file dưới tên khác thì xử lý xong.
- **Viết hoa hay thường đều tính.** `payload`, `Payload` và `PAYLOAD` nằm cạnh file thực thi đều gây lỗi, nên chỉ đổi chữ hoa chữ thường là không đủ.
- **Lỗi xảy ra bên trong pipeline của Apple.** Build cứ nằm ở Processing; công cụ upload báo thành công và bạn không nhận được email lỗi nào. Vì vậy phía mình không thấy dấu hiệu gì.
- **Đổi tên là sửa xong.** Chọn tên nào khác cũng được, rồi cập nhật đoạn code tìm thư mục theo tên.

## Cách sửa

Đổi tên thư mục và cập nhật chỗ code tìm nó. Trong `project.yml`:

```yaml
    sources:
      - path: Resources/bundle-data     # was Resources/payload
        type: folder
        buildPhase: resources
```

Trong Swift:

```swift
let root = Bundle.main.url(forResource: "bundle-data", withExtension: nil)
let presets = Bundle.main.url(forResource: "bundle-data/caption-presets", withExtension: "json")
```

Sau đó `xcodegen generate`, archive, export và upload như bình thường. Mình build lại cả hai app thật với tên mới và upload. App chỉnh sửa video, bản đầy đủ với mọi package, web renderer và toàn bộ font, đi từ lúc upload đến một build TestFlight hợp lệ trong khoảng 2 phút, sau mười ngày không có gì.

Để kiểm tra build trước khi upload, liệt kê những gì nằm ở cấp trên cùng của app:

```bash
unzip -l App.ipa | awk '{print $4}' | grep -E '^Payload/[^/]+\.app/[^/]+/?$' | sort -u
```

Nếu bạn thấy `Payload/App.app/payload/` (hoặc bất kỳ tên nào trông giống thư mục đóng gói), hãy đổi tên nó.

## Những thứ khác có thể làm treo processing

Nguyên nhân của mình khá hiếm. Những thứ dưới đây được báo nhiều hơn, nên cũng kiểm tra luôn. Coi chúng là chỗ cần xem, không phải chắc chắn đúng:

- **Agreement chưa chấp nhận.** Mở Business trong App Store Connect và chấp nhận các agreement Paid Apps hoặc agreement chương trình mới. Account Holder phải là người làm việc này.
- **Build number bị trùng hoặc thấp hơn** build đã upload cho cùng version.
- **Thiếu export compliance.** Đặt `ITSAppUsesNonExemptEncryption` trong Info.plist, nếu không build sẽ chờ bạn trả lời trong App Store Connect (trường hợp này hiện "Missing Compliance", không phải Processing).
- **Sai signing identity** ở code lồng bên trong: framework, extension hoặc package bundle được ký cho development.
- **Thứ lạ trong bundle:** symlink, số lượng file rất lớn, tên file có ký tự bất thường, hoặc tên thư mục trùng với tên dùng khi đóng gói, như của mình.
- **App extension hoặc app Watch** có bundle ID hoặc version không khớp với app chính.
- **Sự cố phía Apple.** Xem trang System Status của Apple cho App Store Connect và TestFlight.
- **Chẳng có gì sai cả.** Có những ngày đông. Đó là lý do phải chờ 24 giờ.

## Bài học thêm: TestFlight thay thế bản cài dev của bạn

Một bất ngờ trong lúc bisect: vài build thử được cài qua TestFlight trên điện thoại của mình và thay thế bản build dev mình đã cài từ Xcode. Build TestFlight có build number cao hơn sẽ thắng bản cài local có cùng bundle ID. Nếu bạn chạy build thử dưới bundle ID thật, hãy cho build dev local một build number ít nhất bằng build thử mới nhất, hoặc tắt tự động cập nhật trong TestFlight cho app đó. Cách thêm tester có trong bài [dùng TestFlight để test app iOS](/blogs/how-to-use-testflight-for-ios-app-testing).

## Những gì đã sai lúc đầu

| Mình đã làm gì | Vì sao không giúp được |
|---|---|
| Cho rằng App Store Connect bị hỏng vì hai app cùng lỗi | Cả hai app có chung một thư mục mới |
| Chờ Support, forum và Feedback Assistant | Nhìn từ ngoài, upload trông bình thường; không ai khác gặp bug này |
| Tạo bundle ID và app record mới | Lỗi nằm trong binary, mà binary thì đi theo |
| Bỏ từng phần một (PostHog, thư mục web, font) | Chậm, và lần nào tên thư mục cũng vẫn vậy |
| Bỏ script ký package | Upload lỗi với `ITMS-90035`, các bundle đó bắt buộc phải được ký |

## Xử lý sự cố

| Triệu chứng | Nguyên nhân có thể | Cách làm |
|---|---|---|
| "UPLOAD SUCCEEDED" nhưng sau nhiều giờ không có build trong TestFlight | Vẫn đang xử lý, hoặc bị kẹt | Kiểm tra state của `buildUploads` và chờ trọn một ngày |
| `buildUploads` mãi ở `PROCESSING`, file ở `COMPLETE` | Đã giao, nhưng processing bị treo | Bisect bằng app tối giản dưới cùng bundle ID |
| Xóa thì trả về `409 STATE_ERROR.INVALID_STATE` | Không hủy được upload đang processing | Để đó, upload build number mới |
| Mọi app trên tài khoản đều kẹt | Agreement, sự cố, hoặc một thay đổi mà mọi app đều có | Xem Business, System Status, rồi xem cái gì đã thay đổi |
| Chỉ những app có thay đổi gần đây bị kẹt | Có gì đó trong binary | Bisect thay đổi đó |
| `ITMS-90035` "Code object is not signed at all" | Bundle lồng bên trong chưa được ký | Ký chúng, bằng Apple Distribution cho build App Store |
| Bundle ID mới cũng kẹt | Lỗi đi theo binary | Đừng đổi record nữa, bắt đầu bisect |
| Build TestFlight thay thế bản cài dev | Build number từ TestFlight cao hơn | Tăng build number local |

## Bảo mật

- **Đừng để key `.p8` trong repo hay dán vào chat.** Cho script trỏ tới đường dẫn; thêm `*.p8` vào `.gitignore`.
- **Làm mờ ID trước khi đăng.** Case ID, số Feedback và app ID không cần công khai. Mình đã làm mờ chúng trong các ảnh chụp màn hình ở trên.
- **Build thử cũng là build thật.** Một app tối giản upload dưới bundle ID thật có thể được thêm vào TestFlight. Đừng thêm tester và đừng gửi nó đi review.
- **Đừng phát hành với identity debug.** Kiểm tra certificate nào đã ký từng bundle lồng bên trong build App Store: chạy `codesign -dvv` trên mỗi `.bundle` và `.framework`.

## Nếu bạn dùng AI agent cho việc này

Bisect rất hợp để giao cho agent, vì nó nhàm chán và cần chính xác:

- Đưa cho nó file `project.yml` tối giản, danh sách những thứ cần thêm lại, và một quy tắc: mỗi lần upload một thay đổi, mỗi lần một build number mới.
- Để nó upload bằng `altool` với các flag API key, rồi poll `buildUploads` bằng script ở trên.
- Bảo nó cập nhật bảng kết quả sau mỗi build, cùng dạng với bảng của mình.
- Dặn nó dừng lại và báo ngay khi cả hai nửa đều lỗi, vì khi đó cần xem điểm chung của chúng.
- Để đường dẫn key trong biến môi trường để nó không bao giờ in key ra.

## Thử với một agent

```text
My App Store Connect builds are stuck in Processing. In this repo:
1) List what changed in the Xcode project, resources and signing since the git
   tag <last-good-tag>. 2) Archive and export the app, then list the top level of
   the .app inside the .ipa with unzip -l, and flag any folder whose name matches
   an .ipa packaging folder (Payload, payload, Symbols, SwiftSupport).
3) Run codesign -dvv on every .bundle and .framework inside the .app and report
   which certificate signed each one. 4) Don't upload anything. Report each step
   as OK or the exact problem.
```

## Câu hỏi thường gặp

### Processing trên App Store Connect thường mất bao lâu?

Thường là vài phút. Các build thử nhỏ của mình mất từ 3 đến 15 phút trong cùng một ngày. Apple không công bố giới hạn; trang [Upload builds](https://developer.apple.com/help/app-store-connect/manage-builds/upload-builds) chỉ nói bạn sẽ nhận email khi processing xong. Qua trọn một ngày không có email thì coi như bị kẹt.

### Vì sao upload báo thành công mà build không bao giờ hiện trong TestFlight?

Upload và processing là hai bước riêng. "Upload succeeded" chỉ có nghĩa là Apple đã nhận được file. Kiểm tra `GET /v1/apps/{id}/buildUploads`: nếu state vẫn là `PROCESSING`, file đã đến nơi và processing chưa xong. Build chỉ hiện trong `/v1/builds` sau khi processing.

### Có hủy hoặc xóa được build đang kẹt ở Processing không?

Mình chưa tìm ra cách. Xóa một upload bị kẹt qua API trả về `409 STATE_ERROR.INVALID_STATE`. Thay vào đó, hãy upload build mới với build number cao hơn.

### Bundle ID mới có sửa được build bị kẹt ở Processing không?

Chỉ khi lỗi nằm ở app record. Nếu lỗi nằm trong binary, bundle ID mới sẽ nhận đúng build bị kẹt đó. Của mình là vậy.

### Tên thư mục thật sự có thể làm dừng processing của App Store Connect sao?

Có, và Apple đã xác nhận. Một thư mục tên `payload`, viết hoa hay thường đều vậy, nằm cạnh file thực thi của app sẽ làm processing lỗi, vì quy trình của Apple nhầm nó với cấu trúc file nén. Trường hợp của mình, nó làm kẹt mọi build kể cả khi chỉ có một file text bên trong, còn cùng các file đó dưới `bundle-data` thì xử lý xong trong khoảng 4 phút.

### Apple Developer Support có tìm ra nguyên nhân giúp mình không?

Cuối cùng thì có thể. Trong mười ngày đó, Support không chỉ ra được nguyên nhân và Feedback Assistant đóng report của mình với lý do không chẩn đoán được. Vài ngày sau khi mình tự sửa xong, team App Store của Apple mới email báo đúng nguyên nhân. Nên cứ liên hệ họ, nhưng song song hãy bắt đầu bisect; tự bisect có khi còn nhanh hơn chờ câu trả lời.

## Bước tiếp theo

Nếu build của bạn đang kẹt ngay lúc này, hãy làm Bước 0 ngay hôm nay, đừng đợi đến ngày thứ mười. Để viết script upload và kiểm tra trạng thái, đọc [tự động hóa App Store Connect bằng API](/blogs/launch-ios-app-app-store-connect-api-agent); với app thử tối giản, xem [dùng XcodeGen với AI coding agent](/blogs/xcodegen-ai-coding-agent-project-yml); còn khi build chạy lại bình thường, đọc [dùng TestFlight để test app iOS](/blogs/how-to-use-testflight-for-ios-app-testing). Thư mục khởi đầu mọi chuyện thuộc về renderer offline đằng sau các app iPhone của [Subclip](subclip:inline-asc-processing).
