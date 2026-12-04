---
title: Dùng XcodeGen với AI coding agent: project.yml, cờ DEBUG, launch argument và signing
seoTitle: Dùng XcodeGen với AI coding agent: hướng dẫn
description: Để Claude Code hoặc Codex sửa app iOS bằng XcodeGen: project.yml, cờ DEBUG bị thiếu, entitlements, launch argument và signing bằng API key.
category: Apple App Store
publishedAt: 2026-12-01T02:13:54+05:30
updatedAt: 2026-12-01T02:13:54+05:30
order: 100
readTime: 13 min
primaryKeyword: hướng dẫn xcodegen
keywords: [xcodegen debug flag, xcodegen project.yml ví dụ, swift_active_compilation_conditions xcodegen, xcodegen entitlements, xcodegen swift package, xcodebuild allowprovisioningupdates api key, claude code app ios, codex xcode project, xcodegen cannot find in scope, xcodebuild generic platform ios]
related: [test-iphone-app-from-mac-debug-api-devicectl, sign-in-with-apple-better-auth-ios-web, launch-ios-app-app-store-connect-api-agent, build-video-editor-app-iphone-swiftui]
subclipBlurb: AI Video Editor của Subclip trên iPhone được sinh ra từ một file project.yml duy nhất, nên Claude Code thêm được file, package và capability mà không phải đụng tay vào project Xcode.
rankizzBlurb: Rankizz theo dõi xem các bài hướng dẫn iOS và Xcode của bạn có lên top Google và được AI search trích dẫn không, có web app, REST API và MCP server.
---

AI coding agent sửa text rất tốt nhưng sửa `project.pbxproj` rất tệ. XcodeGen giải quyết chuyện đó: cả project Xcode được sinh ra từ một file `project.yml` ngắn, nên agent chỉ sửa YAML và file Swift, chạy `xcodegen generate` rồi build từ terminal. Đọc xong bài này bạn sẽ có một `project.yml` chạy được cho app SwiftUI với Swift package, resource dạng folder, entitlements và key Info.plist, một setting Debug mà XcodeGen không tự thêm cho bạn, và một bản build tự ký bằng App Store Connect API key khi không có ai đăng nhập trong Xcode.

Đây là setup phía sau AI Video Editor của Subclip, app mà Claude Code đã build trong ba ngày. Mọi lỗi bên dưới đều đã xảy ra thật trong lần build đó. ID và tên bundle chỉ là placeholder.

![Sơ đồ: project.yml (target, package, entitlements, Info.plist và setting Debug SWIFT_ACTIVE_COMPILATION_CONDITIONS) đi vào xcodegen generate, chạy sau mỗi file mới và mỗi lần sửa YAML, rồi ghi ra .xcodeproj, thứ được sinh tự động và không bao giờ sửa tay. xcodebuild build nó cho generic/platform=iOS với derived data path riêng, -allowProvisioningUpdates và một App Store Connect API key, còn devicectl cài và chạy app với các argument đặt sau dấu gạch ngang đôi. Agent chỉ sửa source Swift và project.yml; có file mới thì phải generate lại, nếu không build sẽ báo "cannot find X in scope".](https://cdn.prosamik.com/blogs/xcodegen-ai-coding-agent-project-yml/xcodegen-loop-diagram-20261201.webp)

## Vì sao XcodeGen hợp với agent

- **Project đọc được.** `project.yml` của app thật dài 84 dòng. Agent đọc hết được, và bạn cũng vậy khi review thay đổi của nó.
- **Thay đổi là diff dễ review.** Thêm một capability chỉ là ba dòng YAML, không phải một đống ID sinh tự động trong `.pbxproj`.
- **Không còn merge conflict ở file project.** Hai agent cùng thêm file không giành nhau file project, cả hai chỉ việc generate lại.
- **Một lệnh cứu tất cả.** Nếu project Xcode rơi vào trạng thái lạ, cứ generate lại.

Đổi lại: giao diện Xcode không còn là nguồn sự thật. Setting bạn đổi trong trình chỉnh sửa của Xcode sẽ mất ở lần `xcodegen generate` kế tiếp. Hãy dặn agent (và dặn cả chính mình) chỉ sửa `project.yml`.

## Trả lời nhanh

1. `brew install xcodegen`, viết `project.yml` (ví dụ ở bước 1), chạy `xcodegen generate`.
2. Kiểm tra `xcodegen generate` không in ra `No "debug config" settings found`. Nếu có, tự thêm `SWIFT_ACTIVE_COMPILATION_CONDITIONS: DEBUG` vào config Debug, nếu không code trong `#if DEBUG` sẽ không được biên dịch vào.
3. Đặt entitlements và key Info.plist trong `project.yml` (`entitlements.properties`, `info.properties`).
4. Generate lại sau mỗi file Swift mới, rồi build bằng `xcodebuild -destination 'generic/platform=iOS' -derivedDataPath <dir> -allowProvisioningUpdates`, thêm `-authenticationKeyPath`, `-authenticationKeyID` và `-authenticationKeyIssuerID` nếu máy Mac chưa đăng nhập tài khoản Apple trong Xcode.
5. Đọc test hook từ launch argument bên trong `#if DEBUG`, và truyền chúng bằng `devicectl ... -- -flag 1`.

## Mình đã chạy thử trên môi trường nào

| Mục | Giá trị |
|---|---|
| XcodeGen | 2.44.1, binary độc lập trong `/usr/local/bin` (chi tiết này quan trọng, xem bước 2) |
| Xcode | 27.2, phần lớn công việc chỉ build bằng command line |
| App | SwiftUI, Swift 6, iOS 18 trở lên, iPhone và iPad |
| Package | Một Swift package local cộng bốn package remote (auth, analytics, ZIP, purchase) |
| Agent | Claude Code trong terminal |
| Placeholder | `app.example`, `MyApp`, `<team-id>`, `<asc-key-id>`, `<issuer-id>`, `<device-id>` |

## Bước 1: viết project.yml

Đây là bản rút gọn của file thật. Nó bao gồm những phần mà một app thường cần:

```yaml
name: MyApp
options:
  bundleIdPrefix: app.example
  deploymentTarget:
    iOS: "18.0"
settings:
  base:
    DEVELOPMENT_TEAM: <team-id>
    CODE_SIGN_STYLE: Automatic
    SWIFT_VERSION: "6.0"
    TARGETED_DEVICE_FAMILY: "1,2"        # iPhone and iPad
packages:
  MyCore:
    path: MyCore                          # local Swift package
  RevenueCat:
    url: https://github.com/RevenueCat/purchases-ios-spm.git
    from: 5.43.0
targets:
  MyApp:
    type: application
    platform: iOS
    sources:
      - path: Sources
      - path: Resources/web               # copied as a folder, not as loose files
        type: folder
        buildPhase: resources
    dependencies:
      - package: MyCore
      - package: RevenueCat
        product: RevenueCat
    entitlements:
      path: MyApp.entitlements
      properties:
        com.apple.developer.applesignin: [Default]
    info:
      path: Info.plist
      properties:
        CFBundleDisplayName: My App
        UILaunchScreen: {}
        ITSAppUsesNonExemptEncryption: false
        UISupportedInterfaceOrientations: [UIInterfaceOrientationPortrait]
        UISupportedInterfaceOrientations~ipad: [UIInterfaceOrientationPortrait, UIInterfaceOrientationPortraitUpsideDown, UIInterfaceOrientationLandscapeLeft, UIInterfaceOrientationLandscapeRight]
        NSAppTransportSecurity:
          NSAllowsLocalNetworking: true
        NSCameraUsageDescription: Record yourself with the teleprompter.
    settings:
      base:
        PRODUCT_BUNDLE_IDENTIFIER: app.example.myapp
        GENERATE_INFOPLIST_FILE: NO
        SWIFT_STRICT_CONCURRENCY: minimal
      configs:
        Debug:
          SWIFT_ACTIVE_COMPILATION_CONDITIONS: DEBUG
```

Sau đó:

```bash
xcodegen generate
```

Chỉ vài giây sau bạn sẽ thấy `Created project at .../MyApp.xcodeproj`, và không có dòng `No "... config" settings found` nào theo sau (bước 2). XcodeGen ghi `.xcodeproj`, `Info.plist` và file `.entitlements` từ YAML, nên hãy coi cả ba là file sinh tự động. Mình vẫn để project sinh ra trong git cho tiện (`.gitignore` có comment nói về chuyện này), nhưng không ai sửa tay nó.

Vài lựa chọn đáng giải thích:

- **`type: folder` cho web asset.** App có kèm một web renderer với các folder lồng nhau. Khi là folder reference, nó giữ nguyên đường dẫn; nếu là source thường thì mọi file sẽ bị dồn phẳng vào bundle.
- **Hướng xoay trên iPad.** Với `TARGETED_DEVICE_FAMILY: "1,2"`, bản build iPad cần đủ cả bốn orientation, nếu không bản upload lên App Store sẽ bị từ chối. iPhone thì cứ để chỉ portrait.
- **Usage description nằm ở đây.** Các câu về camera, microphone, ảnh, giọng nói và mạng local đều nằm trong `info.properties`, để reviewer đọc mọi chuỗi quyền ở một chỗ.

## Bước 2: làm cho DEBUG có nghĩa thật

Đây là con bug khó hiểu nhất của lần build này. Bản Debug của mình lẽ ra phải bỏ qua bước đăng nhập khi export, nhờ đoạn code như sau:

```swift
#if DEBUG
if ProcessInfo.processInfo.arguments.contains("-testSignedIn") { return true }
#endif
```

Nó chưa bao giờ chạy. Route export cứ trả lời "Exporting needs the user to sign in on the phone". Lý do: config Debug được sinh ra không định nghĩa compilation condition `DEBUG`, nên mọi block `#if DEBUG` lặng lẽ bị bỏ khỏi bản build.

Bình thường XcodeGen tự thêm `DEBUG` (và các mặc định Debug thông dụng khác) từ các setting preset có sẵn, nằm trong folder `share/xcodegen` cạnh binary. `xcodegen` của mình là binary độc lập copy vào `/usr/local/bin` mà không có folder đó, nên nó không tìm thấy preset. Nó có báo, nhưng trong đoạn output rất dễ lướt qua:

```text
Created project at .../MyApp.xcodeproj
No "base" settings found
No "debug config" settings found
No "release config" settings found
No "iOS" settings found
```

Mình đã kiểm chứng lúc viết bài: một `project.yml` tối giản, generate bằng binary đó, có số mục `SWIFT_ACTIVE_COMPILATION_CONDITIONS` bằng không. Cách sửa gọn nhất là cài lại XcodeGen bằng Homebrew, vì nó cài kèm preset. Đặt condition tường minh thì dùng được với mọi cách cài, và app của mình làm đúng như vậy:

```yaml
    settings:
      configs:
        Debug:
          SWIFT_ACTIVE_COMPILATION_CONDITIONS: DEBUG
```

Để kiểm tra, hãy build Debug rồi gọi thứ chỉ tồn tại dưới `#if DEBUG`. Trong app của mình đó là route chụp screenshot; nếu nó trả về `not found` thì cờ chưa được đặt. Bộ test trên thiết bị thật xây trên các route này nằm trong bài [test app iPhone từ Mac bằng debug API và devicectl](/blogs/test-iphone-app-from-mac-debug-api-devicectl).

## Bước 3: generate lại sau mỗi file mới

XcodeGen quét `Sources/` lúc generate. File tạo ra sau đó sẽ vô hình với bản build:

```text
/.../Sources/UI/EditorView.swift:125:25: error: cannot find 'CanvasOverlay' in scope
** BUILD FAILED **
```

`CanvasOverlay.swift` có trên ổ đĩa. Nó chỉ chưa nằm trong project. Chạy `xcodegen generate` rồi build lại. Hãy ghi điều này thành quy tắc trong hướng dẫn của agent, vì lỗi trông như bug trong code và nếu không agent sẽ bắt đầu "sửa" chỗ gọi:

```text
After creating, renaming or deleting any Swift file, or editing project.yml,
run `xcodegen generate` before building. Never edit the .xcodeproj directly.
```

## Bước 4: build từ terminal vào một chỗ dễ đoán

Build cho thiết bị iOS bất kỳ, với folder derived data riêng, và chỉ giữ lại những dòng quan trọng:

```bash
xcodegen generate
xcodebuild -project MyApp.xcodeproj -scheme MyApp -configuration Debug \
  -destination 'generic/platform=iOS' -derivedDataPath build/dd \
  -allowProvisioningUpdates build 2>&1 | grep -E "error:|BUILD (SUCCEEDED|FAILED)" | sort -u
```

- **`generic/platform=iOS`** biên dịch cho thiết bị mà không cần cắm một chiếc điện thoại cụ thể, nên rất hợp để kiểm tra biên dịch nhanh.
- **`-derivedDataPath`** đặt `.app` ở đường dẫn bạn biết trước (`build/dd/Build/Products/Debug-iphoneos/MyApp.app`), nên lệnh cài không phụ thuộc vào các folder mã băm của Xcode. Sau khi project chuyển sang folder mới, build đi vào một folder derived data mới, nên sản phẩm build cũ không lẫn vào được.
- **Lệnh grep** giữ hàng trăm dòng build log ra khỏi context của agent. Agent chỉ cần lỗi và kết luận.

Nếu editor báo lỗi kiểu `No such module` trong khi build ở terminal thành công, đó là lỗi index của Xcode chứ không phải của build. Nó hết khi các package được resolve xong. Cứ tin `BUILD SUCCEEDED`.

## Bước 5: coi chừng trùng tên với SwiftUI

Project sinh tự động không đổi luật của Swift, nhưng agent thêm rất nhiều type trong thời gian ngắn. App của mình có `TimelineView` riêng (timeline của editor). Khi agent về sau dùng `TimelineView(.animation)` của SwiftUI cho một animation, compiler lại chọn type của app:

```text
error: missing argument label 'model:' in call
error: missing arguments for parameters 'pps', 'onSelect', 'onAnnotation' in call
```

Cách sửa là chỉ rõ module:

```swift
SwiftUI.TimelineView(.animation) { context in
    // ...
}
```

Tốt hơn nữa là đừng đặt tên type của mình giống view của SwiftUI (`TimelineView`, `Canvas`, `Layout`), vì mỗi màn hình mới agent viết đều có thể vấp lại đúng lỗi trùng tên này.

## Bước 6: thêm capability trong YAML, rồi ký bằng API key

Thêm Sign in with Apple chỉ tốn ba dòng dưới `entitlements.properties`. Lần build kế tiếp thất bại:

```text
error: No Accounts: Add a new account in Accounts settings.
error: Provisioning profile "iOS Team Provisioning Profile: *" doesn't include the com.apple.developer.applesignin entitlement.
```

Máy Mac chưa có tài khoản Apple trong **Xcode, Settings, Accounts**, nên Xcode rơi về wildcard team profile, mà wildcard profile không chứa được Sign in with Apple. Thay vì đăng nhập vào Xcode, mình cho `xcodebuild` tự xác thực bằng App Store Connect API key mà mình vẫn dùng để upload:

```bash
xcodebuild -project MyApp.xcodeproj -scheme MyApp -configuration Debug \
  -destination 'generic/platform=iOS' -derivedDataPath build/dd -allowProvisioningUpdates \
  -authenticationKeyPath ~/.appstoreconnect/private_keys/AuthKey_<asc-key-id>.p8 \
  -authenticationKeyID <asc-key-id> -authenticationKeyIssuerID <issuer-id> build
```

Bạn sẽ thấy `BUILD SUCCEEDED`, và Xcode tạo một profile riêng cho app kèm capability đó. Sau đó mọi bản build trong phiên đều dùng đúng ba flag này, lưu trong một biến shell để agent khỏi gõ lại. Phần Sign in with Apple (App ID, key, server) nằm trong bài [cài Sign in with Apple trên một server Better Auth](/blogs/sign-in-with-apple-better-auth-ios-web), còn cách tạo API key nằm trong bài [tự động hóa App Store Connect bằng API](/blogs/launch-ios-app-app-store-connect-api-agent).

Hãy để file `.p8` ngoài repo (của mình nằm ở `~/.appstoreconnect/private_keys/`) và ignore `*.p8`, `*.p12` cùng `*.mobileprovision` trong `.gitignore`. Chỉ đưa cho agent đường dẫn tới key, đừng bao giờ dán nội dung key vào chat.

## Bước 7: dùng launch argument cho test hook

Trạng thái để test nên nằm trong launch argument, thứ chỉ tồn tại cho một lần chạy và không bao giờ được ship. Đọc chúng bên trong `#if DEBUG`:

```swift
#if DEBUG
// "-skipOnboarding 1" also appears in UserDefaults' argument domain for this launch only.
if UserDefaults.standard.bool(forKey: "skipOnboarding") { onboarded = true }
#endif
```

Truyền chúng từ terminal, sau `--`:

```bash
xcrun devicectl device install app --device <device-id> build/dd/Build/Products/Debug-iphoneos/MyApp.app
xcrun devicectl device process launch --device <device-id> --terminate-existing \
  app.example.myapp -- -skipOnboarding 1 -testSignedIn 1
```

Thiếu `--` thì devicectl sẽ hiểu `-skipOnboarding` là option của chính nó và báo lỗi. Nếu bạn dùng Xcode, các argument tương tự đặt trong scheme. XcodeGen cũng sinh được scheme argument, nhưng mình để chúng ở command line, nơi agent đặt riêng cho từng lần test.

## Bước 8: gom cả vòng lặp vào một script

Agent chạy đi chạy lại cùng bốn lệnh hàng chục lần. Một script biến vòng lặp thành một dòng và làm lỗi lộ ra rõ ràng:

```bash
#!/bin/zsh
# dev.sh [launch args...]   regenerate, build, install and launch on the test phone
set -e
xcodegen generate >/dev/null
xcodebuild -project MyApp.xcodeproj -scheme MyApp -configuration Debug \
  -destination 'generic/platform=iOS' -derivedDataPath build/dd -allowProvisioningUpdates \
  $ASC_KEY_FLAGS build 2>&1 | grep -E "error:|BUILD (SUCCEEDED|FAILED)" | sort -u
xcrun devicectl device install app --device $TEST_DEVICE build/dd/Build/Products/Debug-iphoneos/MyApp.app >/dev/null
xcrun devicectl device process launch --device $TEST_DEVICE --terminate-existing app.example.myapp -- "$@"
```

Hãy đặt `ASC_KEY_FLAGS` và `TEST_DEVICE` trong shell profile, không đặt trong repo.

## Những gì đã hỏng lúc đầu

| Triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| Hook `#if DEBUG` không làm gì, export bản Debug vẫn đòi đăng nhập | XcodeGen không tìm thấy setting preset, nên config Debug không có condition `DEBUG` | `SWIFT_ACTIVE_COMPILATION_CONDITIONS: DEBUG` dưới `configs: Debug`, hoặc cài lại XcodeGen kèm preset |
| `cannot find 'CanvasOverlay' in scope` cho một file có thật | File mới, chưa generate lại project | `xcodegen generate` sau mỗi file mới |
| `missing argument label 'model:' in call` ở `TimelineView(.animation)` | `TimelineView` riêng của app che mất cái của SwiftUI | `SwiftUI.TimelineView`, hoặc đổi tên type của bạn |
| `No Accounts` và `Provisioning profile "iOS Team Provisioning Profile: *" doesn't include the com.apple.developer.applesignin entitlement` | Không có tài khoản Apple trong Xcode nên không có profile riêng cho app | `-allowProvisioningUpdates` kèm App Store Connect API key |
| Bản upload sẽ bị từ chối vì iPad | App universal nhưng iPad chỉ có orientation portrait | Đủ bốn giá trị `UISupportedInterfaceOrientations~ipad` |
| Editor báo `No such module`, build ở terminal thành công | Index của Xcode chưa resolve xong package | Bỏ qua, tin vào kết quả build |

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| `xcodegen generate` in ra `No "debug config" settings found` | Setting preset không nằm cạnh binary | Cài lại bằng Homebrew, hoặc tự đặt các giá trị Debug như `SWIFT_ACTIVE_COMPILATION_CONDITIONS` |
| Một setting bạn đổi trong Xcode biến mất | Nó bị `xcodegen generate` ghi đè | Đưa nó vào `project.yml` |
| Key `Info.plist` thêm bằng tay biến mất | XcodeGen ghi `Info.plist` từ `info.properties` | Thêm key trong YAML |
| Không tìm thấy package sau khi thêm vào YAML | Target chưa liệt kê nó trong `dependencies` | Thêm `- package: Name` (và `product:` nếu package có nhiều product) |
| Resource load sai đường dẫn lúc chạy | Được thêm như source nên folder bị dồn phẳng | `type: folder` kèm `buildPhase: resources` |
| Build chậm và log tràn vào agent | In ra toàn bộ log | Lọc bằng grep theo `error:` và `BUILD` |

## Bảo mật

- **Giữ signing key ngoài repo và ngoài chat.** Đường dẫn `.p8` đi vào command line, file nằm trong thư mục home của bạn, còn `.gitignore` chặn `*.p8`, `*.p12` và `*.mobileprovision`.
- **Loại test hook khỏi bản build thật.** Mọi hook và debug route đều đặt trong `#if DEBUG`, và xác nhận `DEBUG` chỉ được định nghĩa cho Debug. Hãy build Release một lần trước khi ship và kiểm tra các hook đã biến mất.
- **Review diff YAML.** Một capability hay một usage string thay đổi những gì app làm được. Trong YAML chúng ngắn, nên hãy đọc.
- **Đừng để secret trong `info.properties`.** Mọi thứ ở đó đều nằm trong app bundle, ai tải app về cũng đọc được. Xem thêm trong bài [giữ secret ngoài app iOS và các phiên làm việc với AI coding](/blogs/keep-secrets-out-of-ios-app-ai-coding-agents).

## Nếu bạn dùng AI agent cho việc này

- Dặn nó: chỉ sửa `project.yml` và file Swift, generate lại sau khi đổi file, không bao giờ sửa `.xcodeproj`.
- Đưa cho nó script build, để context của nó chỉ thấy hai dòng output mỗi lần build thay vì hàng trăm dòng.
- Cho nó đọc đường dẫn tới key, đừng cho đọc key. Các flag signing có thể nằm trong một biến môi trường mà nó dùng mà không in ra.
- Khi lỗi build nhắc tới một symbol có thật, bảo nó generate lại trước khi đụng tới code.
- Mỗi khi nó thêm capability, package hay chuỗi quyền, hãy yêu cầu nó đưa diff YAML vào báo cáo.

## Thử với một agent

```text
In this repo: 1) Show me the Debug settings in project.yml and confirm that
SWIFT_ACTIVE_COMPILATION_CONDITIONS includes DEBUG. 2) Run xcodegen generate. 3) Build
with xcodebuild for generic/platform=iOS into build/dd and print only error lines and the
BUILD result. 4) Tell me the path of the built .app. Report each step as OK or the exact
error. Don't change anything else.
```

## Câu hỏi thường gặp

### XcodeGen có tự đặt cờ DEBUG không?

Bình thường là có, thông qua các setting preset. Nếu XcodeGen không tìm thấy chúng (của mình là binary độc lập không có folder `share/xcodegen`), nó in `No "debug config" settings found` và config Debug không có condition `DEBUG`. Hãy cài lại bằng Homebrew, hoặc tự thêm `SWIFT_ACTIVE_COMPILATION_CONDITIONS: DEBUG` dưới `configs: Debug`.

### Sao build báo "cannot find X in scope" trong khi file có thật?

File được tạo sau khi project đã được generate. Chạy `xcodegen generate` để file mới vào target, rồi build lại.

### Có nên commit file .xcodeproj được sinh ra không?

Cách nào cũng được. Mình để nó trong git cho tiện nhưng coi nó là output sinh tự động; `project.yml` mới là nguồn sự thật, và không ai sửa tay project.

### Thêm entitlements với XcodeGen thế nào?

Trong target, đặt `entitlements.path` và liệt kê key trong `entitlements.properties`, ví dụ `com.apple.developer.applesignin: [Default]`. XcodeGen sẽ ghi file `.entitlements`.

### xcodebuild tạo provisioning profile thế nào khi Xcode chưa đăng nhập tài khoản Apple?

Truyền `-allowProvisioningUpdates` cùng một App Store Connect API key: `-authenticationKeyPath`, `-authenticationKeyID` và `-authenticationKeyIssuerID`. Khi đó Xcode sẽ tạo profile riêng cho app mà nó cần.

### XcodeGen có tốt cho AI coding agent không?

Có. Agent sửa một file YAML ngắn thay vì file project sinh tự động, thay đổi dễ review, và một lệnh là dựng lại project từ đầu.

## Bước tiếp theo

Để chạy và kiểm tra bản build trên điện thoại thật từ terminal, hãy đọc [test app iPhone từ Mac bằng debug API và devicectl](/blogs/test-iphone-app-from-mac-debug-api-devicectl). Toàn bộ app mà `project.yml` này thuộc về nằm trong [kiến trúc của AI Video Editor của Subclip](/blogs/build-video-editor-app-iphone-swiftui), còn về upload và TestFlight bằng script thì xem [tự động hóa App Store Connect bằng API](/blogs/launch-ios-app-app-store-connect-api-agent). App này là AI Video Editor cho iPhone của [Subclip](subclip:inline-xcodegen).
