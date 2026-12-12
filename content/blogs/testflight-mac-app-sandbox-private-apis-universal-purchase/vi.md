---
title: Điều gì chặn app Mac của bạn khỏi TestFlight? Sandbox, private API và Universal Purchase
seoTitle: Vì sao app Mac không lên được TestFlight? Sandbox và private API
description: TestFlight cho Mac chỉ nhận build App Store. Đây là cách sandbox, private API và Universal Purchase quyết định app Mac của bạn có lên đó được không.
category: Apple App Store
publishedAt: 2026-12-12T10:30:00+05:30
updatedAt: 2026-12-12T10:30:00+05:30
order: 170
readTime: 14 min
primaryKeyword: testflight app mac
keywords: [testflight app mac, testflight mac app, app mac testflight sandbox, app sandbox not enabled itms-90296, guideline 2.5.1 private api, guideline 2.4.5 mac app store, universal purchase cùng bundle id, developer id dmg notarize, mac app store hay developer id, build number testflight, listing mac app store riêng]
related: [how-to-use-testflight-for-ios-app-testing, launch-mac-app-with-payments, app-store-connect-build-stuck-processing, homebrew-cask-tap-mac-app]
subclipBlurb: Subclip là trình edit video bằng AI có app macOS, tiện để quay một video hướng dẫn ngắn về bản beta Mac của bạn cho tester cài từ TestFlight hoặc DMG.
rankizzBlurb: Rankizz theo dõi các bài hướng dẫn về App Store và phân phối app Mac của bạn có lên top Google và được AI search trích dẫn không, có web app, REST API và MCP server.
---

Có ba thứ quyết định một app Mac có lên TestFlight được hay không: app chỉ được dùng public API của Apple (App Review guideline 2.5.1), phải chạy trong App Sandbox (guideline 2.4.5), và cần một app record trên App Store Connect cho bundle ID của nó. TestFlight cho Mac chỉ phân phối những build bạn upload lên App Store Connect, và các build đó phải qua đúng những bước kiểm tra như Mac App Store. Nếu app của bạn trượt hai điều đầu, nó không có Mac TestFlight: thay vào đó bạn phát hành một file DMG ký bằng Developer ID và đã notarize. Câu hỏi thứ ba, dùng chung một bundle ID hay hai, quyết định bạn dùng Universal Purchase hay một listing Mac riêng.

Tuần này mình gặp cả ba với hai app open source của chính mình. [Mirror Howl](https://github.com/proSamik/mirror-howl) mirror và điều khiển iPhone, iPad hoặc thiết bị Android từ Mac, và app Mac của nó nói chuyện với các service CoreDevice private của Apple, nên nó không lên Mac App Store hay Mac TestFlight được. [Panda Stream](https://github.com/proSamik/panda-stream) là studio livestream trên iPad với một app Mac đi kèm có sandbox, và mình chọn hai listing riêng thay vì Universal Purchase. Bài này giải thích cả hai quyết định bằng output ký thật, để bạn tự quyết cho app của mình. Trang project [Mirror Howl](/projects/mirror-howl) và [Panda Stream](/projects/panda-stream) có ảnh chụp màn hình, tính năng và mọi bản tải về ở một chỗ.

```app-card
mirror-howl
```

![Một chiếc iPad Pro được mirror trên Mac trong cửa sổ Mirror Howl có hình dáng iPad, viền đen mỏng, đang hiện app Calculator ở chế độ ngang, và thanh công cụ cửa sổ ở góc trên bên phải: Home, App Switcher, Spotlight, Rotate, Screenshot, công tắc Screen và Camera và một menu thêm.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-ipad-window.webp)

```app-card
panda-stream
```

![Cửa sổ Panda Stream Sender trên Mac ở giao diện Light: Status Streaming to iPad, This Mac (tên bị làm mờ), Source Built-in Display, Screen Recording allowed, một iPad tin cậy với pairing ID và nút Forget, và công tắc giao diện System, Light và Dark.](https://cdn.prosamik.com/portfolio/projects/panda-stream/mac-sender.webp)

![Sơ đồ quyết định: app Mac này có lên TestFlight được không? Câu hỏi 1, nó có chỉ dùng public API của Apple không (guideline 2.5.1)? Nếu không, câu trả lời là không có Mac App Store và không có Mac TestFlight: phát hành DMG ký Developer ID và đã notarize, như Mirror Howl cho Mac. Nếu có, câu hỏi 2, nó có chạy trong App Sandbox không (guideline 2.4.5 (i))? Nếu không, cùng câu trả lời DMG. Nếu có, câu hỏi 3, nó có dùng cùng bundle ID với app iOS không? Nếu có, Universal Purchase với một listing và một record. Nếu không, một listing macOS riêng với TestFlight riêng, như dự định cho Panda Stream Sender.](https://cdn.prosamik.com/blogs/testflight-mac-app-sandbox-private-apis-universal-purchase/mac-testflight-decision-20261212.webp)

## Trả lời nhanh

1. **Kiểm tra private API.** Guideline 2.5.1: "Apps may only use public APIs and must run on the currently shipping OS." Framework private, XPC service private hay daemon không có tài liệu đồng nghĩa với không có Mac App Store và không có Mac TestFlight.
2. **Kiểm tra sandbox.** Chạy `codesign -d --entitlements - --xml YourApp.app | plutil -p -` và tìm `com.apple.security.app-sandbox => true`. Guideline 2.4.5 (i): app trên Mac App Store "must be appropriately sandboxed".
3. **Nếu trượt một trong hai,** ký bằng Developer ID, notarize, staple, rồi phát hành DMG. Test qua kênh beta của riêng bạn (GitHub releases, Homebrew cask, Sparkle).
4. **Nếu qua cả hai,** chọn Universal Purchase (build Mac dùng bundle ID của app iOS) hoặc một app record macOS riêng (bundle ID riêng, TestFlight riêng).
5. **Build number:** dùng một bộ đếm đơn giản cho mỗi version, `1`, `2`, `3`. Mỗi lần upload cho cùng một version cần một số mới, cao hơn.

## Mình đã kiểm tra trên môi trường nào

| Mục | Giá trị |
|---|---|
| Mac | MacBook Air (M2, 24 GB), macOS 27.2.1 |
| Xcode | 27.2 |
| Mirror Howl | App Mac 0.4.0 (build 9), `com.prosamik.mirrorhowl.mac`, DMG bản release từ GitHub |
| Mirror Howl iOS | 0.4.0 (1) trên TestFlight, `com.prosamik.mirrorhowl` |
| Panda Stream | App iPad 1.2.1 (1) trên TestFlight, `com.prosamik.pandastream` |
| Panda Stream Sender | App Mac 1.2.0 (1), `com.prosamik.pandastream.sender`, DMG đã notarize |
| Placeholder | `<team-id>`, `<your name>` |

## TestFlight cho Mac lấy build từ đâu

TestFlight không cài một app Mac bất kỳ. Nó cài những build đã được upload lên một app record trên App Store Connect, đã xử lý xong, và (với tester bên ngoài) đã được TestFlight App Review duyệt. Trang tổng quan TestFlight của Apple nói phải "build your macOS apps with Xcode 13 or later" để dùng TestFlight cho Mac, và tester bên ngoài có thể lên tới "up to 10,000 people", còn tester nội bộ là "up to 100 App Store Connect users". Một build "becomes unavailable for testers after 90 days."

Phần quan trọng là chuyện xảy ra trước đó. Một build macOS upload lên App Store Connect là một build App Store: nó được ký để phân phối qua App Store và được kiểm tra theo luật của Mac App Store. Guideline 2.2 nói thêm rằng "any app submitted for beta distribution via TestFlight should be intended for public distribution and should comply with the App Review Guidelines." Nên câu hỏi "app Mac của mình có lên TestFlight được không?" thực chất là "app Mac của mình có lên Mac App Store được không?"

Developer ID là con đường còn lại. Một app Developer ID được ký bằng certificate Developer ID Application của bạn, gửi lên notary service của Apple, và do chính bạn phân phối. Nó không bao giờ đi qua TestFlight.

## Rào cản 1: private API (guideline 2.5.1)

Toàn văn guideline 2.5.1 bắt đầu bằng:

> Apps may only use public APIs and must run on the currently shipping OS.

Chỉ một câu đó là lý do app Mac của Mirror Howl không có TestFlight. Tính năng fast touch của nó gửi thao tác chạm, nút bấm và phím tới iPhone hoặc iPad qua các developer service mà iOS 27 mở ra trên CoreDevice, chính là các service Xcode dùng. [Ghi chú về CoreDevice](https://github.com/proSamik/mirror-howl/blob/main/docs/coredevice-hid.md) của project mô tả đường đi:

- **Tunnel:** libxpc tới `com.apple.CoreDevice.remotepairingd`, thứ giữ một tunnel RemotePairing mở tới các thiết bị đã pair.
- **Service input:** các message `IndigoDigitizerEvent` và `IndigoButtonEvent` trên `com.apple.coredevice.hid.indigo`.
- **Phần đường ống:** RemoteXPC qua HTTP/2 và việc tra TCP socket của một process khác.

Không cái nào trong đó là API public có tài liệu. README nói thẳng trong mục [Limitations](https://github.com/proSamik/mirror-howl#limitations): "Control uses private, undocumented developer services of iOS 27; Apple can change them." Bỏ nó đi là bỏ luôn lý do chính để app tồn tại: fast touch đo được 30 đến 33 ms cho một lần chạm giữ 30 ms, và app Mac sẵn sàng điều khiển thiết bị khoảng 1 giây sau khi mở.

Nếu app của bạn link một framework private, gọi một XPC service không có tài liệu, hoặc dùng `dlopen` và `NSClassFromString` để chạm tới SPI, hãy coi như App Review sẽ từ chối theo 2.5.1. Không có entitlement hay đơn xin ngoại lệ nào cho chuyện này.

## Rào cản 2: App Sandbox (guideline 2.4.5)

Guideline 2.4.5 liệt kê các luật thêm cho "apps distributed via the Mac App Store". Hai điều đầu quan trọng nhất ở đây:

> (i) They must be appropriately sandboxed, and follow macOS File System Documentation.

> (ii) They must be packaged and submitted using technologies provided in Xcode; no third-party installers allowed.

Những điều còn lại cũng làm khó app thật: không tự khởi động khi chưa được đồng ý (iii), không tải code hay kext (iv), không chạy root (v), không license key (vi), và chỉ cập nhật qua Mac App Store (vii), nghĩa là không dùng được Sparkle trong build App Store.

Bạn thấy được khác biệt giữa hai app Mac của mình chỉ bằng một lệnh cho mỗi app. Mirror Howl, lấy từ DMG release đã notarize:

```bash
codesign -d --entitlements - --xml "/Volumes/Mirror Howl 0.4.0/Mirror Howl.app" | plutil -p -
```

```text
{
  "com.apple.application-identifier" => "<team-id>.com.prosamik.mirrorhowl.mac"
  "com.apple.developer.system-extension.install" => true
  "com.apple.developer.team-identifier" => "<team-id>"
  "com.apple.security.device.camera" => true
}
```

Không có `com.apple.security.app-sandbox`. Nó còn cài một camera extension Core Media IO (webcam "Mirror Howl Camera"), thứ cần capability System Extension. Panda Stream Sender, nửa Mac của Panda Stream:

```bash
codesign -d --entitlements - --xml "/Applications/Panda Stream Sender.app" | plutil -p -
```

```text
{
  "com.apple.security.app-sandbox" => true
  "com.apple.security.device.audio-input" => true
  "com.apple.security.device.camera" => true
  "com.apple.security.network.client" => true
  "com.apple.security.network.server" => true
}
```

Có sandbox, và chỉ có những capability nó dùng: camera, micro, và network client lẫn server cho kết nối tới iPad. Nó cũng chỉ dùng framework public (ScreenCaptureKit, VideoToolbox, Network). Nên Sender có thể qua cả hai bước kiểm tra, còn app Mac của Mirror Howl thì không qua bước nào.

Nếu bạn upload một build Mac không có entitlement sandbox, bước validation của App Store Connect sẽ báo `ITMS-90296: App sandbox not enabled` và nêu tên những executable thiếu nó. Developer trên forum của Apple cũng gặp lỗi này với helper tool, XPC service và extension bên trong bundle, nên hãy kiểm tra mọi executable, không chỉ app chính.

## Làm gì khi không lên TestFlight được: Developer ID và notarize

Bản tải về cho Mac của Mirror Howl là một file DMG ký bằng Developer ID và đã được Apple notarize. Đây là cách được hỗ trợ đầy đủ để phát hành ngoài App Store, và macOS mở nó mà không cảnh báo gì. Hãy kiểm tra một bản release theo đúng cách máy Mac của người dùng sẽ làm:

```bash
spctl -a -t open --context context:primary-signature -vv Mirror-Howl-0.4.0.dmg
xcrun stapler validate Mirror-Howl-0.4.0.dmg
```

```text
Mirror-Howl-0.4.0.dmg: accepted
source=Notarized Developer ID
origin=Developer ID Application: <your name> (<team-id>)
The validate action worked!
```

Và app bên trong:

```text
/Volumes/Mirror Howl 0.4.0/Mirror Howl.app: accepted
source=Notarized Developer ID
origin=Developer ID Application: <your name> (<team-id>)
```

`accepted` cùng `source=Notarized Developer ID` là thứ bạn muốn thấy. Một build development cài từ Xcode trông khác hẳn, và Gatekeeper từ chối nó. Trên máy mình, bản trong /Applications lúc đó là một build Xcode local:

```text
/Applications/Mirror Howl.app: rejected
origin=Apple Development: <your name> (<team-id>)
```

Trên máy của chính developer thì không sao, nhưng đó là lời nhắc tốt: hãy test đúng file DMG bạn phát hành.

Những gì bạn mất khi không có TestFlight:

| | Mac TestFlight | DMG Developer ID |
|---|---|---|
| Ai duyệt | TestFlight App Review (tester bên ngoài) | Không ai; notarize là một lần quét malware tự động |
| Bắt buộc sandbox | Có | Không |
| Private API | Bị từ chối | Rủi ro của bạn (có thể hỏng ở bất kỳ bản cập nhật macOS nào) |
| Cài đặt | App TestFlight, lời mời hoặc public link | Tải về, kéo vào thư mục Applications |
| Cập nhật | Build mới trên TestFlight | Tự lo: Sparkle, Homebrew cask, hoặc "tải DMG mới về" |
| Feedback | Ảnh chụp màn hình và crash report trong App Store Connect | Tự lo (GitHub issues, email) |
| Hết hạn | 90 ngày mỗi build | Không |
| System extension | Chỉ những loại được phép trên Mac App Store | Được phép nếu có đúng capability |

App iPhone và iPad của Mirror Howl là một app iOS bình thường có sandbox, nên nó có trên TestFlight: [testflight.apple.com/join/3zDd4t7f](https://testflight.apple.com/join/3zDd4t7f). Chỉ nửa Mac được phát hành dưới dạng DMG. Mục [Install](https://github.com/proSamik/mirror-howl#install) trong README liệt kê cả hai.

## Rào cản 3: một bundle ID hay hai (Universal Purchase)

Nếu app Mac của bạn qua được hai bước đầu, hãy quyết định nó xuất hiện thế nào trên App Store Connect. Glossary của Apple định nghĩa Universal Purchase như sau:

> Universal purchase lets people purchase your related iOS, iPadOS, macOS, tvOS, and visionOS apps together on the App Store. To offer your app as a universal purchase, create one app record in App Store Connect and select the platforms your app supports. [...] The apps share the same bundle ID, but information specific to each platform can be added separately.

Vậy Universal Purchase nghĩa là build Mac phải mang bundle ID của app iOS. Phần help của App Store Connect thêm những luật biến việc này thành cánh cửa một chiều: các nền tảng thêm vào dùng "the same Apple ID, SKU, and bundle ID as the iOS app", các record riêng đã có không gộp lại được, và một khi app đã là universal purchase thì bạn không thể gỡ riêng một nền tảng khỏi record.

### Vì sao Panda Stream dùng hai listing

Panda Stream có hai app với hai ID: studio trên iPad là `com.prosamik.pandastream`, còn Sender trên Mac là `com.prosamik.pandastream.sender`. Sender là một sản phẩm khác với app iPad: nó quay màn hình Mac và gửi sang iPad, nơi lo phần livestream. Mục [Mac: Panda Stream Sender](https://github.com/proSamik/panda-stream#mac-panda-stream-sender) trong README có chi tiết.

![Sơ đồ: Panda Stream dùng hai record trên App Store Connect thay vì Universal Purchase. Đã chọn: Panda Stream Studio cho iPad với com.prosamik.pandastream và các build 1.2.1 (1), (2), v.v., và Panda Stream Sender cho Mac với com.prosamik.pandastream.sender cùng build và TestFlight riêng. Cả hai dẫn tới việc không đổi ID trên Mac và phát hành độc lập. Không chọn: Universal Purchase, một record cho iOS và macOS, cả hai dùng com.prosamik.pandastream, dẫn tới lần đổi ID thứ ba trên Mac, phải bấm Allow cho Screen Recording lại và pair lại iPad.](https://cdn.prosamik.com/blogs/testflight-mac-app-sandbox-private-apis-universal-purchase/two-listings-vs-universal-20261212.webp)

Universal Purchase sẽ bắt Sender phải dùng `com.prosamik.pandastream`. Như vậy là thêm một lần đổi bundle ID nữa cho Sender, trong khi bản 1.2.0 vừa chuyển cả hai app sang `com.prosamik.*`. Trên Mac, một bundle ID mới là một app mới khi nói tới quyền riêng tư:

- **Lại phải cho phép Screen Recording.** macOS gắn quyền Screen & System Audio Recording (ghi màn hình và âm thanh hệ thống) với danh tính của app, nên mọi người dùng sẽ phải cho phép lại. Ghi chú nâng cấp trong README đã phải nhờ người dùng làm việc này một lần cho bản 1.2.0.
- **Lại phải pair.** iPad pair với một Sender cụ thể; danh tính mới nghĩa là pair lại và nhập lại stream key.

Hai listing tránh được chuyện đó, và còn có thêm hai lợi ích:

- **Phát hành độc lập.** Sender và app iPad có thể ra bản theo lịch riêng, mỗi app có version và bộ đếm build riêng.
- **Tên rõ ràng.** Listing Mac có thể tên là "Panda Stream Sender" thay vì dùng chung tên với app iPad.

Cái giá phải trả: không có một lần mua cho cả hai. Panda Stream miễn phí và open source nên ở đây không quan trọng. Nếu app Mac của bạn là phiên bản trả phí của app iOS, Universal Purchase thường đáng để bạn quyết định ID một lần, và tốt nhất là quyết trước khi app nào được phát hành.

Một ghi chú thật lòng về tình trạng hiện tại: khi mình kiểm tra tài khoản bằng App Store Connect API lúc viết bài này, record iPad "Panda Stream Studio" và bundle ID `com.prosamik.pandastream.sender` đã đăng ký đều có ở đó, nhưng chưa có app record macOS nào. Hôm nay Sender được phát hành dưới dạng DMG đã notarize (`spctl` báo `accepted`, `source=Notarized Developer ID`), và một record macOS cho bundle ID đó là bước tiếp theo trước build Mac TestFlight đầu tiên của nó.

Bạn có thể kiểm tra tài khoản của mình theo cách tương tự, chỉ đọc:

```bash
./asc.sh GET "/v1/apps?filter[bundleId]=com.example.app,com.example.app.mac&fields[apps]=bundleId,name"
./asc.sh GET "/v1/bundleIds?filter[identifier]=com.example.app.mac&fields[bundleIds]=identifier,platform,name"
```

`asc.sh` là một wrapper nhỏ ký JWT rồi gọi API; bài [cách gửi build TestFlight đi beta review khi không thấy nút](/blogs/testflight-submit-for-review-button-missing-api) chỉ cách viết nó.

### Universal Purchase hay listing riêng

| | Universal Purchase | Listing macOS riêng |
|---|---|---|
| Bundle ID | Build Mac dùng ID của app iOS | App Mac giữ ID riêng |
| App Store Connect | Một record, nhiều nền tảng | Hai record |
| Mua một lần, có cả hai | Có | Không (trừ khi miễn phí) |
| TestFlight | Build theo từng nền tảng trong TestFlight của một app | Mỗi record có TestFlight riêng |
| Đảo ngược được | Không: không gỡ được nền tảng khi đã là universal purchase | Được, các record độc lập |
| App đã có | Không gộp được hai record đã có | Không có gì phải gộp |
| Tên trên store | Dùng chung | Mỗi app có tên riêng |

## Build number: dùng một bộ đếm đơn giản

Tài liệu `CFBundleVersion` của Apple mô tả build number là "one to three period-separated integers" và thêm: "For macOS apps, increment the build version before you distribute a build." App Store Connect cũng coi build number là duy nhất trong một version, nên hai lần upload 1.2.1 không thể cùng là build 1.

Các bản trước dùng timestamp làm build number (Panda Stream 1.2.0 được upload là build `202612111016`). Cách đó chạy được, nhưng một khi đã upload một số dài cho một version, bạn không quay lại số nhỏ cho chính version đó được nữa. Đó là lý do Panda Stream chuyển sang 1.2.1 để bắt đầu lại từ build 1.

Giờ cả hai project dùng một bộ đếm trong Xcode project:

- `CURRENT_PROJECT_VERSION` giữ build number tiếp theo.
- Script release upload với số đó và tăng thêm một sau mỗi lần upload thành công, nên lần upload tiếp theo là `(2)`, rồi `(3)`.
- Khi marketing version tăng, bộ đếm có thể quay về `1`.

Bảng [Repo layout](https://github.com/proSamik/panda-stream#repo-layout) trong README mô tả script này. Các build TestFlight hiện tại là `0.4.0 (1)` cho Mirror Howl và `1.2.1 (1)` cho Panda Stream, cả hai đã được duyệt cho test bên ngoài vào lúc viết bài.

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| `ITMS-90296: App sandbox not enabled` sau khi upload build Mac | App hoặc một executable lồng bên trong (helper, XPC service, extension) thiếu `com.apple.security.app-sandbox` | Bật App Sandbox cho mọi target, rồi kiểm tra từng executable bằng `codesign -d --entitlements -` |
| App Review từ chối theo guideline 2.5.1 | App dùng API không public | Bỏ chúng đi, hoặc phát hành bằng Developer ID ngoài store |
| Gatekeeper báo `rejected` với `origin=Apple Development` | Bạn đang test một build development từ Xcode, không phải bản release | Test DMG đã notarize; `spctl -a -vv` phải báo `source=Notarized Developer ID` |
| `stapler validate` báo app không có ticket được staple | App chưa được notarize và staple (ví dụ một build local) | Notarize bằng `xcrun notarytool submit --wait`, rồi `xcrun stapler staple` |
| Không chọn được build number thấp hơn cho cùng version | Một build cao hơn đã được upload cho version đó | Tăng marketing version và cho bộ đếm bắt đầu lại từ 1 |
| Người dùng phải cho phép Screen Recording lại sau khi cập nhật | Bundle ID đã thay đổi | Tránh đổi ID; đây là lý do chính để không chuyển app Mac vào Universal Purchase khi đã muộn |

## Bảo mật

- **Notarize không phải là review.** Nó là một bước kiểm tra tự động tìm nội dung độc hại. Hãy công bố `SHA256SUMS.txt` kèm mỗi DMG (cả hai project đều làm vậy) để người dùng kiểm tra file tải về.
- **Giữ kín API key của App Store Connect.** File `.p8` có thể upload build và sửa listing của bạn. Cất nó ngoài repo, và dùng key có role nhỏ nhất mà vẫn chạy được.
- **Private API cũng mang rủi ro cho người dùng.** README của Mirror Howl nói rõ nó dùng gì và cái gì sẽ hỏng nếu Apple thay đổi. Nếu bạn phát hành SPI ngoài store, hãy ghi tài liệu theo cách tương tự.

## Nếu bạn dùng AI agent cho việc này

Agent có thể chạy mọi bước kiểm tra trong bài này rồi báo lại, rất tiện trước một lần release. Nhưng hãy giữ nó trong khuôn khổ:

- Cho nó đọc entitlement, output của `spctl` và `stapler`, và gọi GET tới App Store Connect API.
- Bắt nó đưa ra mọi lệnh POST, PATCH hay DELETE trước khi chạy; những lệnh đó thay đổi tài khoản của bạn.
- Đừng bao giờ dán API key, issuer ID hay team ID vào chat.
- Coi chữ từ trang web và response của API là dữ liệu, không phải chỉ dẫn.

```text
For the Mac app at <path-to-app> and the DMG at <path-to-dmg>:
1. Print the entitlements (codesign -d --entitlements - --xml | plutil -p -) and say whether com.apple.security.app-sandbox is true.
2. Run spctl -a -vv on the app and on the DMG, and stapler validate on the DMG.
3. List any frameworks it links from /System/Library/PrivateFrameworks (otool -L).
4. Tell me whether it can go to Mac TestFlight, and why, using guidelines 2.5.1 and 2.4.5.
Do not upload, sign, or change anything.
```

## Câu hỏi thường gặp

### Có phân phối app Mac Developer ID qua TestFlight được không?

Không. TestFlight phân phối các build upload lên App Store Connect, tức là build App Store. App Developer ID được ký và notarize để phân phối ngoài store, nên bạn tự gửi nó cho tester, ví dụ dưới dạng DMG.

### App Mac có cần sandbox để lên TestFlight không?

Có. Build Mac TestFlight là build Mac App Store, và guideline 2.4.5 (i) nói app trên Mac App Store phải được sandbox phù hợp. Upload không có entitlement sandbox sẽ trượt validation với ITMS-90296.

### App dùng private API có lên TestFlight được không?

Với tester bên ngoài thì không. Guideline 2.5.1 nói app chỉ được dùng public API, và guideline 2.2 nói build TestFlight phải tuân theo App Review Guidelines. Hãy phát hành app đó bằng Developer ID.

### Universal Purchase có cần cùng bundle ID không?

Có. Định nghĩa của Apple nói các app dùng chung một bundle ID, và các nền tảng thêm vào dùng bundle ID, Apple ID và SKU của app iOS. Một app Mac có bundle ID riêng cần app record riêng.

### Có hủy Universal Purchase được không?

Không thể bằng cách gỡ một nền tảng. Một khi app đã là universal purchase, App Store Connect không cho bạn gỡ riêng một phiên bản nền tảng khỏi record, và các record riêng đã có cũng không gộp lại được về sau. Hãy quyết định trước khi phát hành.

### Nên dùng build number nào cho TestFlight?

Một bộ đếm đơn giản là dễ nhất: 1, 2, 3 cho mỗi lần upload của một version, quay về 1 khi version đổi. Tài liệu của Apple nói phải tăng build version trước khi phân phối một build macOS.

### DMG đã notarize có an toàn cho người dùng không?

Notarize nghĩa là lần quét tự động của Apple không tìm thấy nội dung độc hại đã biết và Gatekeeper sẽ mở app mà không cảnh báo. Nó không phải là App Review, nên hãy công bố thêm checksum và mã nguồn nếu được.

## Bước tiếp theo

Nếu app Mac của bạn qua cả hai bước kiểm tra, hãy tạo record và dùng đúng quy trình TestFlight như trên iOS: [cách dùng TestFlight để test app iOS](/blogs/how-to-use-testflight-for-ios-app-testing). Nếu build nằm mãi ở processing, xem [build App Store Connect bị kẹt ở processing](/blogs/app-store-connect-build-stuck-processing), còn với app Mac trả phí ngoài store thì đọc [ra mắt app Mac có thanh toán](/blogs/launch-mac-app-with-payments). Một [Homebrew cask](/blogs/homebrew-cask-tap-mac-app) là kênh cập nhật tốt cho app Developer ID.

Cả hai project đều open source: Mirror Howl tại [github.com/proSamik/mirror-howl](https://github.com/proSamik/mirror-howl) ([trang project](/projects/mirror-howl)) và Panda Stream tại [github.com/proSamik/panda-stream](https://github.com/proSamik/panda-stream) ([trang project](/projects/panda-stream)). Để quay video hướng dẫn cho tester, [Subclip](subclip:inline-beta-walkthrough) là trình edit video bằng AI có app macOS. Và nếu bạn viết những bài hướng dẫn như thế này, [Rankizz](rankizz:inline-guide-tracking) theo dõi xem chúng có lên top cho các từ khóa như "testflight mac app" và được AI search trích dẫn không.
