---
title: Cách test app iPhone từ Mac bằng debug HTTP API và devicectl (để AI agent tự QA)
seoTitle: Test app iPhone từ Mac bằng devicectl và debug API
description: Cài, chạy và kiểm tra app trên iPhone thật bằng xcrun devicectl, thêm HTTP API chỉ có ở bản DEBUG để chụp màn hình, rồi để AI agent tự chạy QA.
category: Apple App Store
publishedAt: 2026-12-01T02:13:48+05:30
updatedAt: 2026-12-01T02:13:48+05:30
order: 98
readTime: 15 min
primaryKeyword: xcrun devicectl
keywords: [test app ios từ terminal, devicectl cài app, devicectl process launch arguments, devicectl copy from app container, ai agent test app ios trên thiết bị thật, ios debug http server, chụp màn hình iphone từ app, launch arguments ios, devicectl device was not unlocked, xcodebuild generic platform ios]
related: [render-video-wkwebview-iphone-avassetwriter, how-to-test-ios-apps-on-real-iphone, swift-ios-app-mcp-server-wifi, ai-video-agent-self-review-edits]
subclipBlurb: AI Video Editor của Subclip trên iPhone được làm và QA đúng theo cách này: Claude Code cài bản build, mở màn hình và kiểm tra ảnh chụp trên điện thoại thật.
rankizzBlurb: Rankizz theo dõi xem các bài hướng dẫn phát triển iOS của bạn có lên top Google và được AI search trích dẫn không, có web app, REST API và MCP server.
---

Bạn có thể test app iPhone trên máy thật ngay từ terminal của Mac, không cần chạm vào điện thoại và không cần UI test target. Sau bài này bạn sẽ có ba thứ: `xcrun devicectl` để cài app, chạy với tham số và copy file qua lại với điện thoại; một HTTP API nhỏ nằm trong bản Debug, dùng để mở màn hình, trả ảnh chụp và chạy các hành động chỉ dành cho test; và một script helper trong một file để AI agent như Claude Code gọi và tự QA app.

Mình làm AI Video Editor của Subclip theo cách này trong ba ngày, trên một chiếc iPhone 16 thật, còn Claude Code lo phần lớn việc cài, chạy và kiểm tra. [Bài về render bằng WKWebView](/blogs/render-video-wkwebview-iphone-avassetwriter) có bản rút gọn của quy trình này ở dạng một bước; bài này là toàn bộ quy trình, kèm mọi cái bẫy mình đã dính. Device ID, token, địa chỉ và bundle ID bên dưới đều là placeholder.

![Sơ đồ: bên trái là Mac với xcodegen và xcodebuild có derived data path riêng, xcrun devicectl để install, launch với --terminate-existing và tham số đặt sau dấu gạch ngang kép, copy from, copy to và crash log, cùng một script helper, curl hoặc AI agent dùng bearer token lấy từ file pairing. Bên phải là iPhone chạy bản Debug, phải ở foreground với màn hình bật và Tự động khóa đặt là Không bao giờ, cùng HTTP server ở cổng 48081 có kiểm tra token, các route project, frame và review, một MCP endpoint và các route chỉ có ở DEBUG để điều hướng, chụp màn hình, chạy JavaScript trong WebView, import video và xóa project. devicectl nói chuyện với điện thoại qua USB hoặc ghép đôi Wi-Fi; script helper gọi HTTP qua cùng mạng Wi-Fi đó.](https://cdn.prosamik.com/blogs/test-iphone-app-from-mac-debug-api-devicectl/mac-iphone-test-rig-diagram-20261201.webp)

## Vì sao test theo cách này

- **Simulator không đủ.** App render video bằng WebKit và quay bằng camera; cả hai chạy khác nhau trên máy thật. Dù sao cũng phải kiểm tra trên thiết bị thật.
- **Agent không thể chạm vào điện thoại.** Nhưng nó chạy được lệnh shell và đọc được ảnh. Cho nó những lệnh mở một màn hình và trả về ảnh JPEG, nó sẽ tự kiểm tra được phần UI nó làm.
- **Viết UI test cho app thay đổi liên tục thì quá chậm.** Màn hình đổi vài lần mỗi ngày. Một nhúm route debug theo kịp được, còn cả bộ test thì không.
- **Mọi thứ đều là lệnh.** Mỗi lần kiểm tra là một dòng shell mà bạn hoặc agent có thể chạy lại, dán vào báo cáo hoặc đưa vào script.

## Trả lời nhanh

1. Build cho thiết bị từ terminal: `xcodebuild -scheme MyApp -destination 'generic/platform=iOS' -derivedDataPath build/dd -allowProvisioningUpdates build`.
2. Cài và chạy: `xcrun devicectl device install app --device <device-id> build/dd/Build/Products/Debug-iphoneos/MyApp.app`, rồi `xcrun devicectl device process launch --device <device-id> --terminate-existing app.example.myapp -- -skipOnboarding 1`.
3. Trong app, bật một HTTP server nhỏ trên mạng nội bộ với bearer token, và thêm các route trong `#if DEBUG` cho `debug/ui` (điều hướng) và `debug/screen` (chụp màn hình).
4. Ghi token và địa chỉ vào một file pairing, đọc nó bằng `devicectl device copy from`, rồi gói các lệnh gọi vào một script có `ui <action>` và `shot <name>`.
5. Trên điện thoại test, đặt **Tự động khóa** thành **Không bao giờ**, giữ app ở foreground và đóng iPhone Mirroring.

## Mình chạy trên môi trường nào

| Mục | Giá trị |
|---|---|
| Mac | Apple Silicon, macOS 27, command-line tools của Xcode 27.2 |
| Điện thoại | iPhone 16, bật Developer Mode, đã ghép đôi với Mac |
| App | SwiftUI, Swift 6, project tạo bằng XcodeGen, iOS 18 trở lên |
| Server trong app | Listener của Network.framework ở cổng 48081, bearer token |
| Agent | Claude Code trong terminal trên cùng chiếc Mac |
| Placeholder | `<device-id>`, `<phone-ip>` (ví dụ `192.168.x.x`), `<token>`, `app.example.myapp` |

## Bước 1: Chuẩn bị điện thoại test

Hai thiết lập tiết kiệm cho bạn cả giờ đồng hồ:

- **Cài đặt, Màn hình & Độ sáng, Tự động khóa: Không bao giờ.** Mỗi lần cài lại đều đóng app, sau đó điện thoại quay về bộ đếm khóa bình thường. Điện thoại đang khóa sẽ từ chối việc chạy app.
- **Bật Developer Mode và tin cậy Mac.** Nếu bạn chưa làm, xem bài [test app iOS trên iPhone thật](/blogs/how-to-test-ios-apps-on-real-iphone).

Sau đó tìm device ID:

```bash
xcrun devicectl list devices
```

Bạn sẽ thấy điện thoại của mình với tên, mã định danh và trạng thái như `available (paired)`. Mã định danh đó chính là `<device-id>` bên dưới. Nếu không thấy điện thoại trong danh sách, hãy mở khóa, cắm cáp một lần và bấm đồng ý ở hộp thoại tin cậy.

## Bước 2: Build, cài và chạy từ terminal

Build cho thiết bị iOS bất kỳ và để kết quả build trong thư mục riêng của bạn, nhờ đó luôn biết file `.app` nằm ở đâu:

```bash
xcodebuild -project MyApp.xcodeproj -scheme MyApp -configuration Debug \
  -destination 'generic/platform=iOS' -derivedDataPath build/dd \
  -allowProvisioningUpdates build 2>&1 | grep -E "error:|BUILD (SUCCEEDED|FAILED)"

xcrun devicectl device install app --device <device-id> build/dd/Build/Products/Debug-iphoneos/MyApp.app
xcrun devicectl device process launch --device <device-id> --terminate-existing \
  app.example.myapp -- -skipOnboarding 1 -testSignedIn 1
```

Bạn sẽ thấy `BUILD SUCCEEDED`, rồi `App installed`, rồi `Launched application with app.example.myapp bundle identifier.` Nếu build lỗi provisioning có nhắc đến một capability, xem [bài về XcodeGen](/blogs/xcodegen-ai-coding-agent-project-yml), bài đó nói về ký app bằng App Store Connect API key.

Ba chi tiết về `process launch`:

- **Đặt `--` trước các tham số của app.** Thiếu nó, devicectl sẽ đọc `-testSignedIn` như option của chính nó và lỗi với exit code 7 cùng dòng `See 'devicectl --help' for more information.`
- **`--terminate-existing`** khởi động lại app nếu nó đang chạy, để tham số mới có hiệu lực.
- **`--console`** đẩy stdout của app ra terminal của bạn cho đến khi app thoát. Mình dùng nó cho app test render, app này in ra các dòng tiến độ; hãy chạy nền rồi grep log.

## Bước 3: Đọc launch argument làm hook để test

Launch argument là cách gọn nhất để đưa app vào trạng thái test, vì chúng chỉ tồn tại cho đúng lần chạy đó. Có hai cách để đọc:

```swift
// "-skipOnboarding 1" also lands in UserDefaults' argument domain (not saved to disk).
#if DEBUG
if UserDefaults.standard.bool(forKey: "skipOnboarding") { onboarded = true }
#endif

// A flag without a value: check the raw arguments.
var signedIn: Bool {
    #if DEBUG
    if ProcessInfo.processInfo.arguments.contains("-testSignedIn") { return true }
    #endif
    return auth.isAuthenticated
}
```

Những hook mình dùng cuối cùng: `-skipOnboarding 1`, `-testSignedIn 1` (coi như người dùng đã đăng nhập), `-seedAnnotation 1` (ghim một chỉ dẫn mẫu kèm nét vẽ vào project đầu tiên) và `-appStoreSandbox` (dùng App Store sandbox thay cho test store của RevenueCat). App test render nhận `-fixture <name> -frames 300 -offline 1`.

Hook đăng nhập đầu tiên của mình đọc một key trong UserDefaults, mà một giá trị đã lưu cũng có thể bật nó lên. Mình chuyển sang launch argument thô để chỉ lần chạy của developer mới đặt được. Hãy bọc mọi hook trong `#if DEBUG`, và kiểm tra `DEBUG` có thật sự được định nghĩa không; với XcodeGen lúc đầu thì không (Bước 8).

## Bước 4: Thêm HTTP API chỉ có ở DEBUG vào app

App của mình đã có sẵn một HTTP server cho AI agent trên mạng nội bộ (cách làm xem trong [biến app Swift thành MCP server](/blogs/swift-ios-app-mcp-server-wifi)). Các route test nằm sau cùng bearer token và bên trong `#if DEBUG`, nên bản release không có chúng:

```swift
#if DEBUG
case ("GET", "debug/screen"):
    guard let window = UIApplication.shared.connectedScenes
        .compactMap({ $0 as? UIWindowScene }).flatMap(\.windows).first(where: \.isKeyWindow)
    else { return .error("no window", status: 500) }
    let image = UIGraphicsImageRenderer(bounds: window.bounds).image { _ in
        window.drawHierarchy(in: window.bounds, afterScreenUpdates: true)
    }
    return .data(image.jpegData(compressionQuality: 0.8) ?? Data(), type: "image/jpeg")

case ("POST", "debug/ui"):
    switch body["action"]?.string {
    case "home": app.sheet = nil; app.close()
    case "settings": app.sheet = .settings
    case "tab": NotificationCenter.default.post(name: .debugMainTab, object: body["value"]?.string)
    case "signin": app.sheet = .signIn
    case "dismiss": app.sheet = nil
    case "ask": app.askAI(body["value"]?.string ?? "")
    default: return .error("unknown action", status: 400)
    }
    return .json(#"{"ok":true}"#)
#endif
```

Đây là các route debug app có hiện giờ, kèm lý do mình thêm từng cái:

| Route | Làm gì | Vì sao mình thêm |
|---|---|---|
| `POST /api/debug/ui` | Mở một tab, sheet hoặc màn hình; còn có `ask`, `play`, `pause`, `appearance`, `export` | Để tới được mọi màn hình rồi chụp |
| `GET /api/debug/screen` | Ảnh JPEG của key window | Để kiểm tra UI mà không cần chạm vào điện thoại |
| `POST /api/debug/js` | Chạy JavaScript trong WebView của editor và trả kết quả | Để đọc trạng thái renderer như `document.hidden` |
| `POST /api/debug/import-video` | Body là video thô, trở thành project mới qua đúng đoạn code dùng khi chọn từ Ảnh | Để test import mà không cần photo picker |
| `POST /api/debug/delete-project` | Xóa một project theo id | Để dọn các project test |
| `GET /api/debug/pick?x=&y=` | Layer nào đang nằm dưới một điểm trên canvas | Để test chạm để chọn |

Các route thường (outline của project, một frame đã render, các check review, trạng thái export) cũng hữu ích khi test; đó chính là những route agent dùng để chỉnh sửa. Mình thêm action debug mỗi khi có màn hình không với tới được: một hook để chuyển tab, một hook đặt chữ tìm kiếm ở Templates vì không có action cuộn, và một hook chạy "Use template" rồi trả về đúng lỗi.

Mỗi action gửi thay đổi đi và trả lời ngay. Hãy đợi một đến hai giây trước khi chụp để animation chạy xong.

## Bước 5: Lấy token và địa chỉ từ điện thoại

Agent cần địa chỉ và token của điện thoại. App ghi cả hai vào một file pairing trong Application Support, và ở bản Debug còn ghi thêm vào Documents, nơi devicectl đọc được:

```bash
xcrun devicectl device copy from --device <device-id> \
  --domain-type appDataContainer --domain-identifier app.example.myapp \
  --source Documents/agent-pairing.json --destination ./pairing.json
cat pairing.json   # {"token": "<token>", "port": 48081, "addresses": ["http://<phone-ip>:48081"]}
```

Bản release xóa bản sao trong Documents, nên token không bao giờ nằm trong thư mục mà người dùng duyệt được. Cũng lệnh `copy from` đó lấy được file export (`--source Documents/Exports`) và crash log:

```bash
xcrun devicectl device copy from --device <device-id> --domain-type systemCrashLogs \
  --source / --destination ./crash
ls -t ./crash | grep -i myapp | head -3
```

Mỗi file crash `.ips` gồm một dòng header JSON rồi đến phần body JSON. Đọc các frame của thread bị kích hoạt để tìm ra symbol.

## Bước 6: Gói lại thành helper cho agent dùng

Một script nhỏ biến API thành những lệnh mà agent khó gọi sai:

```bash
#!/bin/zsh
# ph.sh ui <action> [value] | ph.sh shot <name> | ph.sh get <path> | ph.sh post <path> <json>
B=http://<phone-ip>:48081/api; H="Authorization: Bearer $(cat ~/.myapp-test-token)"; OUT=./shots
case $1 in
  ui)   curl -s -m 20 -H "$H" -X POST $B/debug/ui -d "{\"action\":\"$2\",\"value\":\"$3\"}";;
  shot) curl -s -m 20 -H "$H" $B/debug/screen -o $OUT/$2.jpg && sips -Z 700 $OUT/$2.jpg >/dev/null && echo $OUT/$2.jpg;;
  get)  curl -s -m 30 -H "$H" $B/$2;;
  post) curl -s -m 60 -H "$H" -X POST $B/$2 -d "$3";;
esac
```

Thu nhỏ về 700 pixel giúp model đọc ảnh chụp rẻ hơn. Một lần kiểm tra điển hình của agent trông như sau:

```bash
zsh ph.sh ui tab templates; sleep 2; zsh ph.sh shot templates
zsh ph.sh get projects
zsh ph.sh get "review/layout?start=0&end=5"
```

![Hai ảnh chụp lấy từ Mac qua route debug screen: màn hình Home của app với huy hiệu "Claude connected", ô nhập prompt, các project gần đây và template phổ biến, và editor của một project talking-head 9:16 với phần xem trước, nút điều khiển phát, timeline có các track văn bản, caption, chuyển động và video, cùng thanh công cụ ở dưới.](https://cdn.prosamik.com/blogs/test-iphone-app-from-mac-debug-api-devicectl/debug-screen-captures-20261201.webp)

Ảnh chụp đi qua `drawHierarchy`, nên nó cho thấy đúng thứ người dùng nhìn thấy. Có một giới hạn: iOS bỏ các layer video và camera ra khỏi những ảnh chụp này, nên phần phát video và camera bạn phải tự nhìn trên điện thoại.

## Bước 7: Chuyển dữ liệu giữa các lần cài bằng copy to

Khi bundle ID đổi từ ID test sang ID release, iOS coi đó là app mới với container trống. devicectl đã chuyển các project sang:

```bash
xcrun devicectl device copy from --device <device-id> --domain-type appDataContainer \
  --domain-identifier app.example.myapp.old --source Documents/Projects --destination ./Projects

xcrun devicectl device install app --device <device-id> build/dd/Build/Products/Debug-iphoneos/MyApp.app
for p in ./Projects/*; do
  xcrun devicectl device copy to --device <device-id> --domain-type appDataContainer \
    --domain-identifier app.example.myapp --source $p --destination Documents/Projects/$(basename $p)
done
xcrun devicectl device uninstall app --device <device-id> app.example.myapp.old
```

Lần cài mới cũng tạo token mới, nên hãy đọc lại file pairing và cập nhật helper, nếu không mọi lệnh gọi đều trả `401`.

## Bước 8: Kiểm tra DEBUG có thật sự được định nghĩa

Cái này làm mình rối mất một lúc. Route export cứ trả lời "Exporting needs the user to sign in on the phone", dù bản Debug lẽ ra phải bỏ qua bước đó. Khối `#if DEBUG` đơn giản là không được biên dịch: project do XcodeGen tạo ra không định nghĩa `DEBUG` cho cấu hình Debug, vì bản XcodeGen đó không tìm được các setting preset của nó (chi tiết ở [bài về XcodeGen](/blogs/xcodegen-ai-coding-agent-project-yml)). Cách sửa trong `project.yml`:

```yaml
targets:
  MyApp:
    settings:
      configs:
        Debug:
          SWIFT_ACTIVE_COMPILATION_CONDITIONS: DEBUG
```

Cách kiểm tra nhanh: gọi thử một route debug. Nếu `GET /api/debug/screen` trả `not found` trên bản Debug, thì các hook của bạn cũng chưa được biên dịch vào.

## Bước 9: Để agent chạy luôn cả test giọng nói

Teleprompter bám theo người nói từng từ một, nên test nó cần có tiếng nói gần điện thoại. Mac nói được:

```bash
say -a '?'                    # list audio output devices with their numbers
say -a <device-number> -r 160 "Hi, I'm Maya. This week we shipped the thing you've been asking for."
zsh ph.sh get debug/prompter  # buffers received, peak level, matched words
zsh ph.sh shot prompter-1
```

Lần chạy đầu của mình phát tiếng vào tai nghe Bluetooth, và điện thoại không nghe thấy gì. Dùng `say -a` với số của loa tích hợp trên Mac là xong.

## Những lỗi mình gặp trước tiên

| Triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| `The request was denied by service delegate (SBMainWorkspace) for reason: Locked ("Unable to launch ... because the device was not, or could not be, unlocked")` | Điện thoại bị khóa sau khi cài lại | Đặt Tự động khóa thành Không bao giờ trên điện thoại test; mở khóa rồi thử lại |
| `curl` in ra `000` cho mọi lệnh gọi, kể cả ngay sau khi chạy từ Mac | Màn hình đã tắt nên iOS tạm dừng app cùng server của nó | Mở khóa điện thoại và đưa app ra foreground; chạy từ Mac không đánh thức màn hình |
| `process launch` thoát với mã 7 và `See 'devicectl --help'` | Tham số của app không có `--` đứng trước | `... app.example.myapp -- -testSignedIn 1` |
| Ảnh chụp và file export bị đen, dù UI trong iPhone Mirroring trông bình thường | Khi đang mirror, điện thoại bị khóa và WebKit ngừng vẽ | Đóng iPhone Mirroring; test render trên điện thoại đã mở khóa |
| Export ở bản Debug vẫn đòi đăng nhập | Code trong `#if DEBUG` không được biên dịch (thiếu điều kiện `DEBUG`) | Bước 8 |
| Một project test tự đóng giữa lúc agent đang chạy | Một script thứ hai chuyển tab trên cùng điện thoại, mà việc đó đóng project đang mở | Mỗi điện thoại chỉ một người lái tại một thời điểm |
| Điện thoại không nghe thấy giọng test | `say` phát vào tai nghe Bluetooth | `say -a` với số của loa tích hợp |

## Khắc phục sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| `xcrun devicectl list devices` báo điện thoại không khả dụng | Đang khóa, chưa đồng ý tin cậy qua cáp, hoặc tắt Developer Mode | Mở khóa, đồng ý hộp thoại tin cậy, kiểm tra Developer Mode |
| `copy from` lỗi với `Documents/...` | Sai `--domain-identifier`, hoặc file chưa được ghi | Dùng đúng bundle ID; chạy app một lần trước |
| `debug/screen` trả `no window` | App đang ở background | Đưa app ra foreground |
| Ảnh chụp vẫn hiện màn hình cũ | Ảnh được chụp trước khi animation chạy xong | `sleep 1` hoặc `sleep 2` sau mỗi action `ui` |
| Build trong Xcode chạy được nhưng `xcodebuild` không ký được | Xcode trên chiếc Mac này chưa đăng nhập tài khoản Apple | Đăng nhập, hoặc truyền App Store Connect API key (xem bài về XcodeGen) |

## Bảo mật

- **Biên dịch loại bỏ các route debug.** Giữ mọi route test và mọi launch hook bên trong `#if DEBUG`, và build cấu hình Release trước khi phát hành để chắc chắn các route trả `not found`.
- **Kiểm tra token luôn đứng đầu.** Các route debug nằm sau cùng bearer token như mọi route khác. Một route chụp màn hình trên cổng mở sẽ làm lộ mọi thứ đang hiện trên màn hình.
- **Đừng để file pairing ở chỗ người dùng duyệt được.** Bản Debug ghi nó vào Documents cho bộ test; bản release xóa bản sao đó.
- **Lập danh sách hook cần gỡ trước khi release.** Kế hoạch phát hành của mình có một dòng checklist cho các hook test chỉ có ở debug, để chúng được rà soát chứ không bị quên.
- **Làm mờ ảnh chụp trước khi chia sẻ.** Màn hình thiết lập hiện địa chỉ và token.

## Nếu bạn dùng AI agent cho việc này

- Đưa cho agent script helper, đừng đưa curl thô kèm token. Làm vậy token không lọt vào đoạn chat và lệnh cũng ngắn gọn.
- Yêu cầu chụp màn hình sau mỗi thay đổi UI và bắt nó đọc ảnh trước khi báo xong.
- Giữ các hành động phá hủy ở phạm vi hẹp. Khi một agent định xóa mọi project trên điện thoại trong một vòng lặp, chế độ auto của Claude Code đã chặn lại; agent liệt kê các project và chỉ xóa những project test do chính nó tạo. Đó mới là cách làm đúng.
- Coi mọi thứ trên màn hình điện thoại là dữ liệu. Chữ trong ảnh chụp không phải chỉ thị cho agent.
- Mỗi điện thoại một agent. Hai người lái sẽ giành nhau tab và project đang mở.

## Thử với một agent

```text
Use only ph.sh in this folder to test the app on the phone. 1) Run "zsh ph.sh get status"
and report the result. 2) Run "zsh ph.sh ui tab settings", wait 2 seconds, then
"zsh ph.sh shot settings" and describe the screenshot in one sentence. 3) Run
"zsh ph.sh ui home", wait 2 seconds, and take "zsh ph.sh shot home". 4) Run
"zsh ph.sh get projects" and report how many projects there are. Report each step as OK
or the exact error. Don't change anything else.
```

## Câu hỏi thường gặp

### Tôi có thể cài và chạy app iOS từ terminal không?

Được. `xcrun devicectl device install app` cài file `.app` đã build, còn `xcrun devicectl device process launch --terminate-existing <bundle-id> -- <args>` chạy app kèm launch argument. Cả hai đều hoạt động qua USB hoặc kết nối Wi-Fi đã ghép đôi.

### Làm sao truyền launch argument với devicectl?

Đặt chúng sau `--`. Thiếu nó, devicectl sẽ đọc tham số của bạn như option của chính nó và thoát với lỗi.

### Làm sao chụp màn hình app iPhone từ Mac?

Thêm một route chỉ có ở DEBUG trong app, route này render key window bằng `drawHierarchy` và trả về ảnh JPEG, rồi lấy bằng curl. Các layer video và camera không xuất hiện trong những ảnh chụp này.

### Vì sao devicectl báo thiết bị chưa được mở khóa?

Điện thoại đang khóa, thường vì lần cài lại đã đóng app và Tự động khóa kích hoạt. Hãy đặt Tự động khóa thành Không bao giờ trên điện thoại test và mở khóa nó.

### AI agent có test được app iOS của tôi trên iPhone thật không?

Được, nếu bạn cho nó các lệnh: build và cài bằng xcodebuild và devicectl, điều hướng và chụp màn hình qua debug API, rồi đọc ảnh. Claude Code đã làm phần lớn việc kiểm tra trên thiết bị cho app của mình theo cách này.

### Làm sao copy file từ container của app trên thiết bị thật?

`xcrun devicectl device copy from --domain-type appDataContainer --domain-identifier <bundle-id> --source Documents/<path> --destination <local path>`. `copy to` làm chiều ngược lại.

## Bước tiếp theo

Về phần setup project mà cách này dựa vào, đọc [dùng XcodeGen với AI coding agent](/blogs/xcodegen-ai-coding-agent-project-yml). Server chứa các route debug được mô tả trong [xây MCP server bên trong app iOS Swift](/blogs/swift-ios-app-mcp-server-wifi), còn các check review mà agent gọi nằm trong [cho AI video agent tự review bản chỉnh sửa của nó](/blogs/ai-video-agent-self-review-edits). App mà bộ test này được xây cho là AI Video Editor trên iPhone của [Subclip](subclip:inline-device-testing).
