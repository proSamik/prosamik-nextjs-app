---
title: Cách đổi bundle ID của app mà không làm mất cài đặt của người dùng (iOS, macOS, Android)
seoTitle: Cách đổi bundle ID mà không mất cài đặt của người dùng
description: Đổi bundle ID là tạo ra một app mới. Cách Mirror Howl 0.4.0 giữ cài đặt trên Mac, tìm App Group lúc chạy và sửa lỗi applicationId trên Android.
category: Developer tools
publishedAt: 2026-12-12T10:43:00+05:30
updatedAt: 2026-12-12T10:43:00+05:30
order: 157
readTime: 15 min
primaryKeyword: đổi bundle id ios
keywords: [đổi bundle id ios, change bundle identifier xcode, đổi bundle id macos giữ cài đặt, migrate userdefaults sang bundle id mới, app group sideload resign, embedded.mobileprovision app group, android applicationid và namespace, đổi applicationid android, activity class does not exist, đổi bundle id system extension]
related: [notarized-dmg-sideload-ipa-apk-github-release, best-ways-mirror-control-android-phone-from-mac, publish-ios-app-app-store-step-by-step, test-iphone-app-from-mac-debug-api-devicectl]
subclipBlurb: Subclip là trình edit video bằng AI có app macOS kết nối được với MCP server, rất hợp để quay video hướng dẫn cập nhật như thế này cho người dùng của bạn.
rankizzBlurb: Rankizz theo dõi xem các bài hướng dẫn cho developer của bạn có lên top Google và được AI search trích dẫn không, với web app, REST API và MCP server.
---

Với hệ điều hành, bundle ID mới là một app mới. Trên iOS và macOS, ID mới có preferences riêng, container riêng, quyền truy cập Keychain riêng và quyền riêng tư riêng; trên Android, một `applicationId` mới sẽ cài song song bên cạnh app cũ chứ không cập nhật nó, còn App Store Connect và Google Play coi nó là một sản phẩm khác. Không có gì được mang sang trừ khi bạn tự mang sang.

Bài này kể lại những gì mình đã làm khi chuyển hai app mã nguồn mở của mình khỏi prefix cũ vào tháng 12 năm 2026: **Mirror Howl** 0.4.0 (Mac, iPhone và iPad, Android) và **Panda Stream** 1.2.0 (iPad và Mac). App Mac giữ được mọi cài đặt, mọi thiết bị đã ghép đôi và token mà các công cụ AI dùng. App iPhone và iPad học cách tự tìm App Group lúc chạy, nhờ vậy cũng sửa được các bản sideload. Còn thay đổi trên Android thì ra mắt kèm một bug nhỏ đáng để biết: sự khác nhau giữa `applicationId` và `namespace`. Toàn bộ code là code thật, lấy từ hai repo. Trang project của [Mirror Howl](/projects/mirror-howl) ([GitHub](https://github.com/proSamik/mirror-howl)) và [Panda Stream](/projects/panda-stream) ([GitHub](https://github.com/proSamik/panda-stream)) có ảnh chụp màn hình, tính năng và mọi bản tải về ở cùng một chỗ.

```app-card
mirror-howl
```

![Mục Settings, Devices của Mirror Howl trên Mac: iPhone đã ghép đôi kết nối Direct (peer-to-peer), iPad kết nối qua router Wi-Fi, và hai điện thoại realme narzo N53, một chiếc chưa kết nối và một chiếc kết nối qua router Wi-Fi, mỗi thiết bị có nút Forget, tiếp theo là Pair New Device, Appearance đặt là Light và Connection đặt là Direct (recommended).](https://cdn.prosamik.com/blogs/change-bundle-id-without-losing-settings-ios-macos-android/mirror-howl-mac-paired-devices-20261212.webp)

```app-card
panda-stream
```

![Cửa sổ Panda Stream Sender trên Mac ở giao diện Light: Status Streaming to iPad, This Mac (tên đã làm mờ), Source Built-in Display, Screen Recording đã cho phép, một iPad tin cậy với pairing ID và nút Forget, cùng công tắc giao diện System, Light và Dark.](https://cdn.prosamik.com/portfolio/projects/panda-stream/mac-sender.webp)

![Sơ đồ: những gì được chuyển theo bundle ID mới của Mirror Howl 0.4.0. Phía trên là Mac: app cũ app.subclip.mirrorhowl.mac với thiết bị đã ghép đôi, MCP token, danh tính của Mac và cài đặt đi qua LegacyMigration copyOldDefaults, chạy một lần trước khi có gì đọc dữ liệu và giữ các key đã có, sang app mới com.prosamik.mirrorhowl.mac với cùng thiết bị và token; bước thứ hai, retireOldCamera, gửi yêu cầu vô hiệu hóa camera extension cũ. Phía dưới, iPhone và iPad tìm App Group lúc chạy: đầu tiên là MirrorAppGroup group.prefix.mirrorhowl trong Info.plist, sau đó là application-groups trong embedded.mobileprovision cho các bản re-sign, rồi chọn group đầu tiên có container, group này trở thành UserDefaults suite dùng chung giữa app và các extension.](https://cdn.prosamik.com/blogs/change-bundle-id-without-losing-settings-ios-macos-android/bundle-id-migration-20261212.webp)

## Trả lời nhanh

1. **Đặt prefix ở một chỗ duy nhất.** Mirror Howl và Panda Stream tạo mọi ID từ `BUNDLE_ID_PREFIX` (một giá trị xcconfig), nên việc đổi chỉ là một dòng cộng với các hậu tố.
2. **macOS (không sandbox):** ở lần mở đầu tiên, trước khi có gì đọc `UserDefaults`, copy preferences domain cũ bằng `CFPreferencesCopyKeyList` và `CFPreferencesCopyMultiple`, chỉ một lần, không ghi đè các key mà app mới đã có. Yêu cầu macOS vô hiệu hóa các system extension cũ.
3. **iOS và iPadOS:** bạn không đọc được dữ liệu của app cũ; đó là một sandbox khác. Hãy bảo người dùng ghép đôi hoặc đăng nhập lại, rồi xóa app cũ. Tra App Group lúc chạy thay vì hard-code.
4. **Android:** đổi `applicationId`, giữ nguyên `namespace` (package của code bạn), và nhớ rằng tên class tương đối (`.ui.MainActivity`) trong `am start` được hiểu theo application ID. Người dùng phải tự gỡ app cũ.
5. **Ở mọi nền tảng:** quyền riêng tư (Screen Recording, Camera), các mục Keychain và hồ sơ trên store đều ở lại với ID cũ. Hãy ghi rõ điều đó trong release notes.

## Mình đã làm trên môi trường nào

| Mục | Giá trị |
|---|---|
| Repo | `proSamik/mirror-howl` (tag v0.4.0), `proSamik/panda-stream` (tag v1.2.0) |
| Mac | MacBook Air, macOS 27.2.1, Mirror Howl 0.4.0 (build 9) cài đè lên 0.3.3 |
| Android | realme narzo N53, Android 15, Mirror Howl 0.4.0 (versionCode 4) |
| Công cụ | Xcode với XcodeGen, Gradle với Android build tools 37, adb, `systemextensionsctl` |
| Placeholder | `<team-id>`, `<prefix>` |

## Mỗi app đã thay đổi những gì

| Target | Trước | Sau |
|---|---|---|
| Mirror Howl cho Mac | `app.subclip.mirrorhowl.mac` | `com.prosamik.mirrorhowl.mac` |
| Mirror Howl Camera (system extension) | `app.subclip.mirrorhowl.mac.camera` | `com.prosamik.mirrorhowl.mac.camera` |
| Mirror Howl cho iPhone và iPad | `app.subclip.mirrorhowl` | `com.prosamik.mirrorhowl` (+ `.broadcast`, `.share`) |
| App Group của Mirror Howl | `group.app.subclip.mirrorhowl` | `group.com.prosamik.mirrorhowl` |
| Mirror Howl cho Android | `io.github.prosamik.mirrorhowl` | `com.prosamik.mirrorhowl` |
| Panda Stream cho iPad | `app.subclip.PandaStream` | `com.prosamik.pandastream` |
| Panda Stream Sender cho Mac | `app.subclip.PandaStream` (dùng chung với app iPad) | `com.prosamik.pandastream.sender` |

Ở cả hai project, prefix nằm trong `Config/Signing.local.xcconfig` (bị git ignore; file mẫu thì được commit), nên người đóng góp build dưới prefix của riêng họ. `project.yml` (XcodeGen) của Mirror Howl tạo mọi ID từ đó:

```yaml
# project.yml (Mirror Howl), trimmed
PRODUCT_BUNDLE_IDENTIFIER: $(BUNDLE_ID_PREFIX).mirrorhowl            # iPhone and iPad app
MirrorAppGroup: group.$(BUNDLE_ID_PREFIX).mirrorhowl                 # Info.plist key, read at run time
PRODUCT_BUNDLE_IDENTIFIER: $(BUNDLE_ID_PREFIX).mirrorhowl.broadcast  # screen broadcast extension
PRODUCT_BUNDLE_IDENTIFIER: $(BUNDLE_ID_PREFIX).mirrorhowl.mac.camera # camera system extension
PRODUCT_NAME: $(PRODUCT_BUNDLE_IDENTIFIER)                           # macOS finds a system extension by this name
PRODUCT_BUNDLE_IDENTIFIER: $(BUNDLE_ID_PREFIX).mirrorhowl.mac        # Mac app
```

Thay đổi của Panda Stream đúng nghĩa chỉ là một dòng trong commit `e1f16d8`:

```diff
-BUNDLE_ID_PREFIX = app.subclip
+BUNDLE_ID_PREFIX = com.prosamik
```

cộng với các hậu tố (`.PandaStream` thành `.pandastream`, và một `.pandastream.sender` riêng cho app Mac) trong các Xcode project.

## macOS: copy preferences domain cũ một lần

Một app Mac không sandbox có thể đọc preferences của app khác bằng Core Foundation. App Mac của Mirror Howl lưu các thiết bị đã ghép đôi, danh tính của Mac, MCP token và mọi cài đặt trong `UserDefaults`, nên chỉ cần copy domain cũ là bản cập nhật đã có cảm giác đúng là một bản cập nhật. Đây là `Apps/MirrorHowlMac/LegacyMigration.swift` (commit `908c0b0`), đã rút gọn:

```swift
enum LegacyMigration {
    static let oldAppIDs = ["app.subclip.mirrorhowl.mac"]
    private static let doneKey = "migratedFromLegacyBundleID"

    /// Copies the old preferences domain into this app's, once, before anything reads UserDefaults.
    /// Keys this app already has are kept.
    static func copyOldDefaults() {
        let defaults = UserDefaults.standard
        guard defaults.object(forKey: doneKey) == nil else { return }
        for old in oldAppIDs where old != Bundle.main.bundleIdentifier {
            let user = kCFPreferencesCurrentUser, host = kCFPreferencesAnyHost
            guard let keys = CFPreferencesCopyKeyList(old as CFString, user, host) as? [String], !keys.isEmpty,
                  let values = CFPreferencesCopyMultiple(keys as CFArray, old as CFString, user, host) as? [String: Any]
            else { continue }
            var copied = 0
            for (key, value) in values where defaults.object(forKey: key) == nil {
                defaults.set(value, forKey: key)
                copied += 1
            }
            migrationLog.info("copied \(copied) settings from \(old, privacy: .public)")
            defaults.set(old, forKey: doneKey)
            return
        }
        defaults.set("", forKey: doneKey)
    }
}
```

Có ba chi tiết quan trọng:

- **Chạy nó đầu tiên.** Commit `147cde8` gọi nó trong initializer của app, trước lần đọc `UserDefaults` đầu tiên và trước khi model của app được tạo. Nếu có gì đó đọc trước, nó sẽ cache giá trị mặc định rồi ghi ngược lại.
- **Chạy đúng một lần.** `doneKey` ghi lại domain đã copy từ đâu (hoặc chuỗi rỗng khi không có gì), nên người dùng đổi cài đặt sau này sẽ không bao giờ bị giá trị cũ ghi đè.
- **Không bao giờ ghi đè.** `where defaults.object(forKey: key) == nil` giữ lại mọi thứ app mới đã có, cho những ai đã thử build mới trước khi cập nhật.

Trên Mac của mình, sau khi cài 0.4.0 đè lên 0.3.3:

```bash
defaults read com.prosamik.mirrorhowl.mac migratedFromLegacyBundleID
```

```text
app.subclip.mirrorhowl.mac
```

iPhone và iPad đã ghép đôi vẫn còn trong danh sách, và kết nối MCP của Claude Code tới `127.0.0.1:48300` vẫn chạy vì token đã được chuyển sang.

**Nếu app Mac của bạn có sandbox**, nó không đọc được preferences của app khác theo cách này. Hãy phát hành một bản cập nhật cuối cho app cũ để xuất cài đặt ra một App Group dùng chung hoặc một file mà app mới được phép đọc, hoặc bảo người dùng tự export rồi import.

### Phần không thể migrate: system extension

Một system extension trên macOS được nhận diện bằng bundle ID của nó, và chỉ app đã cài nó mới được gỡ nó. Camera extension của Mirror Howl chuyển từ `app.subclip.mirrorhowl.mac.camera` sang `com.prosamik.mirrorhowl.mac.camera`, nên sau khi cập nhật, macOS có hai camera tên "Mirror Howl Camera" cho đến khi cái cũ biến mất. App mới yêu cầu một lần (commit `3edb70e`, chỉ khi app chạy từ `/Applications`):

```swift
@MainActor static func retireOldCamera() {
    let doneKey = "retiredLegacyCamera"
    guard !UserDefaults.standard.bool(forKey: doneKey) else { return }
    UserDefaults.standard.set(true, forKey: doneKey)
    for old in oldAppIDs {
        let id = old + ".camera"
        guard id != CameraExtensionInstaller.extensionID else { continue }
        let request = OSSystemExtensionRequest.deactivationRequest(forExtensionWithIdentifier: id, queue: .main)
        request.delegate = RetireDelegate.shared
        OSSystemExtensionManager.shared.submitRequest(request)
    }
}
```

macOS có thể từ chối, vì extension thuộc về một app khác, nên mục [Install](https://github.com/proSamik/mirror-howl#install) trong README bảo người dùng bấm **Uninstall** trong Settings, Mac Camera của app cũ trước khi cập nhật. Đây là danh sách extension trên một chiếc Mac đã trải qua rất nhiều build (team ID đã được thay):

```bash
systemextensionsctl list | grep -i camera
```

```text
*	*	<team-id>	com.prosamik.mirrorhowl.mac.camera (0.4.0/9)	Mirror Howl Camera	[activated enabled]
		<team-id>	app.subclip.mirrorhowl.mac.camera (0.3.2/7)	Mirror Howl Camera	[terminated waiting to uninstall on reboot]
		<team-id>	app.subclip.mirrorhowl.mac.camera (0.3.3/8)	Mirror Howl Camera	[terminated waiting to uninstall on reboot]
		<team-id>	app.subclip.devicemirroring.MirrorMac.Camera (0.1.0/4)	Device Mirroring Camera	[terminated waiting to uninstall on reboot]
```

Các extension cũ đã bị vô hiệu hóa và sẽ biến mất ở lần khởi động lại tiếp theo. (Danh sách thật có mười một dòng cũ, bao gồm cả tên đầu tiên của project, "Device Mirroring".)

## iPhone và iPad: tìm App Group lúc chạy

App iOS không đọc được container của app khác, nên không có bước copy: Mirror Howl mới cài như một app mới, người dùng ghép đôi nó một lần rồi xóa app cũ. Thứ mình có thay đổi là cách app và các extension tìm vùng lưu trữ dùng chung.

Mirror Howl có ba target dùng chung dữ liệu: app, screen broadcast extension và Share extension. Chúng dùng chung pairing token qua một App Group. Code cũ đọc group ID từ Info.plist (`MirrorAppGroup`). Cách này hỏng ở các bản sideload: AltStore và Sideloadly re-sign app bằng Apple ID của bạn và cấp cho app, các extension và App Group của nó **ID mới**, mà Info.plist thì không biết. Lúc đó tính năng chia sẻ màn hình không đọc được thông tin ghép đôi.

Cách sửa (commit `17295a7`, `Apps/MirrorHowlShared/SharedSettings.swift`) thử Info.plist trước, sau đó đến các group mà app thực sự được ký cùng, và dùng group đầu tiên mà iOS có container:

```swift
static let appGroup: String? = {
    let fromInfo = Bundle.main.object(forInfoDictionaryKey: "MirrorAppGroup") as? String
    let candidates = (fromInfo.map { [$0] } ?? []) + provisionedAppGroups().filter { $0 != fromInfo }
    let usable = candidates.first { FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: $0) != nil }
    return usable ?? fromInfo
}()

/// App Groups listed in this bundle's embedded.mobileprovision (none in App Store and TestFlight builds).
static func provisionedAppGroups() -> [String] {
    guard let url = Bundle.main.url(forResource: "embedded", withExtension: "mobileprovision"),
          let data = try? Data(contentsOf: url),
          let start = data.range(of: Data("<?xml".utf8)),
          let end = data.range(of: Data("</plist>".utf8), in: start.lowerBound..<data.endIndex),
          let plist = try? PropertyListSerialization.propertyList(from: data[start.lowerBound..<end.upperBound], format: nil),
          let entitlements = (plist as? [String: Any])?["Entitlements"] as? [String: Any],
          let groups = entitlements["com.apple.security.application-groups"] as? [String] else { return [] }
    return groups.filter { !$0.contains("*") }
}
```

Vì sao cách này chạy được:

- `embedded.mobileprovision` là một blob CMS đã ký, bên trong chứa một property list XML thuần, nên chỉ cần cắt từ `<?xml` đến `</plist>` là đọc được mà không cần CMS parser.
- Mỗi bản re-sign đều mang theo profile mà công cụ sideload tạo ra, cùng với group nó đã đăng ký. Mỗi target (app và các extension) đọc profile của chính nó và đều ra cùng một group.
- `containerURL(forSecurityApplicationGroupIdentifier:)` trả về nil với group mà app không có entitlement, nên giá trị Info.plist đã cũ sẽ được bỏ qua an toàn.
- Build App Store và TestFlight không có `embedded.mobileprovision`, nên chúng vẫn dùng Info.plist như trước.

README ghi là đã "tested with a re-signed copy using a different App Group" (thử với một bản re-sign dùng App Group khác). Các Darwin notification giữa app và extension dùng chính group đó làm prefix, nên chúng cũng đi theo.

Với IPA phát hành, script build ký ad hoc cho app và các extension **kèm** entitlement App Group, để công cụ sideload biết các target dùng chung một group (xem [Cách phát hành DMG đã notarize, IPA sideload và APK trong một GitHub release](/blogs/notarized-dmg-sideload-ipa-apk-github-release)):

```bash
codesign -d --entitlements - --xml Payload/MirrorHowl.app | plutil -p -
```

```text
{
  "com.apple.security.application-groups" => [
    0 => "group.com.prosamik.mirrorhowl"
  ]
}
```

## Android: applicationId đổi, namespace thì không

![Sơ đồ: applicationId của Android đã đổi còn namespace thì không. build.gradle.kts có namespace io.github.prosamik.mirrorhowl và applicationId com.prosamik.mirrorhowl. applicationId trở thành package trên điện thoại, dùng để cài, cập nhật và gỡ; namespace là nơi chứa code và class R, nên activity là io.github.prosamik.mirrorhowl.ui.MainActivity. am start với $PACKAGE/.ui.MainActivity được hiểu thành com.prosamik.mirrorhowl.ui.MainActivity, một class không tồn tại; am start với tên class đầy đủ io.github.prosamik.mirrorhowl.ui.MainActivity thì chạy, đây là cách sửa trong commit 77001f5.](https://cdn.prosamik.com/blogs/change-bundle-id-without-losing-settings-ios-macos-android/android-applicationid-namespace-20261212.webp)

Android có hai cái tên trông giống nhau. Trang [Configure the app module](https://developer.android.com/build/configure-app-module) của Google giải thích thế này: application ID "uniquely identifies your app on the device and in the Google Play Store" (nhận diện duy nhất app của bạn trên thiết bị và trên Google Play Store), còn namespace "is used as the Kotlin or Java package name for its generated R and BuildConfig classes" (được dùng làm tên package Kotlin hoặc Java cho các class R và BuildConfig được sinh ra). Trang này cũng cảnh báo: "Once you publish your app, you should never change the application ID" (một khi đã phát hành app, bạn đừng bao giờ đổi application ID), vì store coi đó là một app khác.

App Android của Mirror Howl không có trên Google Play (nó được phát hành dưới dạng APK trên GitHub), nên đổi ID là chấp nhận được, với cái giá là người dùng phải cài app mới và gỡ app cũ. Commit `6d6975b` chỉ đổi ID và version:

```diff
 android {
     namespace = "io.github.prosamik.mirrorhowl"
     defaultConfig {
-        applicationId = "io.github.prosamik.mirrorhowl"
+        applicationId = "com.prosamik.mirrorhowl"
-        versionCode = 3
-        versionName = "0.3.2"
+        versionCode = 4
+        versionName = "0.4.0"
```

Giữ nguyên `namespace` nghĩa là không file Kotlin nào phải di chuyển và không import nào phải sửa. APK build ra xác nhận sự tách biệt này: package là ID mới, còn activity giữ tên package cũ:

```bash
aapt2 dump badging Mirror-Howl-0.4.0.apk | grep -E "^package|launchable-activity"
```

```text
package: name='com.prosamik.mirrorhowl' versionCode='4' versionName='0.4.0' platformBuildVersionName='17' platformBuildVersionCode='37' compileSdkVersion='37' compileSdkVersionCodename='17'
launchable-activity: name='io.github.prosamik.mirrorhowl.ui.MainActivity'  label='' icon=''
```

### Bug: tên activity tương đối

`scripts/install-android.sh` build, cài và mở app. Commit `4a712b8` đã cập nhật tên package của nó, nhưng dòng khởi chạy vẫn dùng tên class tương đối:

```bash
PACKAGE="com.prosamik.mirrorhowl"
"$ADB" -s "$DEVICE" shell am start -n "$PACKAGE/.ui.MainActivity" >/dev/null
```

Trong `am start -n`, class bắt đầu bằng `.` được hiểu theo package, mà giờ package là application ID, nên Android đi tìm `com.prosamik.mirrorhowl.ui.MainActivity`. Class đó không tồn tại. Trên điện thoại:

```bash
adb shell am start -n com.prosamik.mirrorhowl/.ui.MainActivity
```

```text
Starting: Intent { cmp=com.prosamik.mirrorhowl/.ui.MainActivity }
Error type 3
Error: Activity class {com.prosamik.mirrorhowl/com.prosamik.mirrorhowl.ui.MainActivity} does not exist.
```

Script đẩy output vào `/dev/null`, nên bước cài trông vẫn ổn, chỉ là app không mở lên. Commit `77001f5` dùng tên class đầy đủ:

```diff
-"$ADB" -s "$DEVICE" shell am start -n "$PACKAGE/.ui.MainActivity" >/dev/null
+"$ADB" -s "$DEVICE" shell am start -n "$PACKAGE/io.github.prosamik.mirrorhowl.ui.MainActivity" >/dev/null
```

Một cách còn chắc hơn là hỏi Android launcher activity là gì thay vì hard-code:

```bash
adb shell cmd package resolve-activity --brief -a android.intent.action.MAIN -c android.intent.category.LAUNCHER com.prosamik.mirrorhowl
```

```text
priority=0 preferredOrder=0 match=0x108000 specificIndex=-1 isDefault=false
com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.ui.MainActivity
```

Bên trong `AndroidManifest.xml`, các tên tương đối như `.ui.MainActivity` được hiểu theo **namespace**, nên manifest không có vấn đề gì. Chỉ những công cụ bên ngoài dùng package (adb, deep link với component chỉ định rõ, intent từ app khác) mới cần tên đầy đủ.

**Vì sao người dùng Android phải gỡ app cũ:** application ID khác là một app khác, nên APK mới cài song song bên cạnh app cũ; nó không cập nhật được app cũ cũng không đọc được dữ liệu của app cũ.

## Panda Stream: khi không migrate được, hãy nói rõ

Panda Stream 1.2.0 đổi ID của cả hai app và cố ý không migrate gì cả:

- **iPad:** stream key, key danh tính của thiết bị và các thiết bị tin cậy nằm trong Keychain (`KeychainStore` trong `StudioSecurity/SecureStore.swift`). Các mục Keychain thuộc về access group của app, được tạo từ team và bundle ID, nên app mới không thấy chúng.
- **Mac:** Panda Stream Sender cần quyền Screen Recording, mà macOS cấp theo từng app. ID mới sẽ phải xin lại.
- **Đăng nhập YouTube:** OAuth client của Google cho iOS gắn với một bundle ID, nên 1.2.0 chuyển phần đăng nhập sang một client mà người dùng tự tạo cho bundle ID họ đang chạy.

Vì vậy mục [Download](https://github.com/proSamik/panda-stream#download) trong README nói thẳng: "from 1.2.0 the apps have new bundle IDs (`com.prosamik.pandastream` on the iPad, `com.prosamik.pandastream.sender` on the Mac), so they install as new apps. Allow Screen Recording again, pair the iPad with the Mac again once, enter your stream key again, and then delete the old copies." (từ 1.2.0 các app có bundle ID mới, nên chúng cài như app mới; hãy cho phép Screen Recording lại, ghép đôi iPad với Mac lại một lần, nhập lại stream key, rồi xóa các bản cũ). Các bước nâng cấp rõ ràng tốt hơn một bản migration chạy được nửa vời. Trang project ở [/projects/panda-stream](/projects/panda-stream).

## Checklist khi bạn tự đổi bundle ID

1. **Liệt kê mọi thứ gắn với ID:** preferences, container, App Group, Keychain access group, iCloud container, push topic, URL scheme và universal link, system extension, quyền riêng tư, OAuth client, hồ sơ trên store, các project crash và analytics.
2. **Đặt prefix trong một biến duy nhất** và tạo mọi target và group từ nó.
3. **Mac, không sandbox:** copy preferences domain cũ một lần, ngay đầu tiên, không ghi đè. Log lại số key đã copy.
4. **System extension trên Mac:** yêu cầu vô hiệu hóa các extension cũ, và bảo người dùng gỡ chúng từ app cũ trước.
5. **iOS:** tra App Group lúc chạy; chuẩn bị cho việc ghép đôi lại hoặc đăng nhập lại; cân nhắc một bản cập nhật cuối cho app cũ để báo người dùng chuyển sang app mới.
6. **Android:** đổi `applicationId`, giữ `namespace`, grep các script tìm tên activity dạng `/.`, và tăng `versionCode`.
7. **Tăng version** (Mirror Howl từ 0.3.3 lên 0.4.0, Panda Stream từ 1.1.1 lên 1.2.0) và viết các bước nâng cấp trong release notes và README.

## Xử lý sự cố

| Lỗi hoặc triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| `Error: Activity class {com.prosamik.mirrorhowl/com.prosamik.mirrorhowl.ui.MainActivity} does not exist.` | Tên class tương đối bị hiểu theo application ID mới | Dùng tên class đầy đủ, hoặc `cmd package resolve-activity` |
| Script cài Android chạy thành công nhưng app không mở | Lỗi của `am start` bị đẩy vào `/dev/null` | Đừng giấu nó đi; kiểm tra output khi thoát |
| Có hai thiết bị "Mirror Howl Camera" sau khi cập nhật | System extension của app cũ vẫn còn cài | Gỡ nó từ app cũ, rồi cài từ app mới |
| `[terminated waiting to uninstall on reboot]` trong `systemextensionsctl list` | Các phiên bản extension cũ đã bị vô hiệu hóa | Khởi động lại Mac |
| Chia sẻ màn hình trong IPA sideload không đọc được thông tin ghép đôi | App Group ID bị hard-code và đã bị công cụ re-sign đổi | Tra group từ `embedded.mobileprovision` lúc chạy |

## Nếu bạn dùng AI agent cho việc này

Agent rất giỏi đổi tên identifier trong cả project nhưng rất tệ trong việc nhận ra việc đổi tên đã làm hỏng gì bên ngoài project. Hãy bắt nó kiểm tra:

- Yêu cầu một danh sách mọi chỗ ID xuất hiện (`grep -rn "old.prefix"` trên code, script, tài liệu, CI), không chỉ trong Xcode project.
- Bắt nó chạy các script cài đặt trên thiết bị thật và đọc output; đừng để nó giấu lỗi.
- Đừng bao giờ để nó commit file signing, profile hay giá trị trong `Signing.local.xcconfig`. Giữ team ID và key ngoài cuộc chat.

```text
We are changing the bundle ID prefix from <old-prefix> to <new-prefix>.
1. List every file and line that contains <old-prefix> (code, project files, scripts, docs, CI), grouped by platform.
2. For Android, show applicationId and namespace and every `am start` or component name in scripts.
3. Propose the changes, but do not edit signing files, profiles or local xcconfig files.
4. Write the user-facing upgrade steps: what carries over and what users must redo.
```

## Câu hỏi thường gặp

### Có đổi được bundle ID của app đã lên App Store không?

Không, với cùng một app record. Bundle ID khác là một app khác trong App Store Connect, nên người dùng sẽ phải cài nó riêng. Đổi ID hợp lý trước lần phát hành đầu tiên lên store, hoặc với các app phân phối ngoài store.

### Người dùng có mất cài đặt nếu mình đổi bundle ID không?

Có, trừ khi bạn migrate chúng. App Mac không sandbox có thể copy preferences domain cũ ở lần mở đầu tiên. App iOS không đọc được dữ liệu của app cũ, nên hãy chuẩn bị cho việc người dùng đăng nhập hoặc ghép đôi lại.

### applicationId và namespace trên Android khác nhau thế nào?

Application ID nhận diện app trên thiết bị và trên Google Play. Namespace là package của code bạn và các class R và BuildConfig được sinh ra. Bạn có thể đổi ID và giữ nguyên namespace, như Mirror Howl đã làm.

### Vì sao am start báo "Activity class does not exist" sau khi mình đổi applicationId?

Tên class bắt đầu bằng dấu chấm được hiểu theo application ID. Nếu code của bạn vẫn nằm trong package cũ, hãy truyền tên class đầy đủ, hoặc hỏi Android launcher activity bằng `cmd package resolve-activity`.

### App iOS sideload làm sao vẫn chạy được khi App Group thay đổi?

Đọc App Group từ `embedded.mobileprovision` của app lúc chạy và dùng group đầu tiên có container, thay vì một ID cố định trong Info.plist.

### Có cần tăng version khi đổi bundle ID không?

Hệ điều hành không bắt buộc, nhưng người dùng và release notes của bạn thì cần. Hãy coi đây là một breaking change và dùng một version minor hoặc major mới.

## Bước tiếp theo

Đọc ghi chú nâng cấp đầy đủ trong mục [Install](https://github.com/proSamik/mirror-howl#install) của Mirror Howl và mục [Download](https://github.com/proSamik/panda-stream#download) của Panda Stream, và xem code trong [repo Mirror Howl](https://github.com/proSamik/mirror-howl). Phần phát hành (signing, notarize, IPA sideload và APK) có trong [Cách phát hành DMG đã notarize, IPA sideload và APK trong một GitHub release](/blogs/notarized-dmg-sideload-ipa-apk-github-release). Nếu bạn phát hành lên App Store, xem [Cách đăng app iOS lên App Store](/blogs/publish-ios-app-app-store-step-by-step).

Nếu bạn quay video hướng dẫn cập nhật cho người dùng, [Subclip](subclip:inline-update-walkthrough) là trình edit video bằng AI có app macOS để biến bản ghi thành một clip ngắn. Còn nếu bạn viết hướng dẫn cho developer như bài này, [Rankizz](rankizz:inline-guide-tracking) theo dõi xem chúng có lên top cho "change bundle id ios" và được AI search trích dẫn không.
