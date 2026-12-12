---
title: Cách sửa lỗi "Restricted Setting" khi bật Accessibility cho app Android cài từ APK
seoTitle: Cách sửa lỗi Restricted Setting cho Accessibility trên Android
description: Android 13+ chặn accessibility với app cài từ APK. Hãy cho phép restricted settings trong App info, rồi kiểm tra bằng adb, appops và dumpsys.
category: Công cụ cho developer
publishedAt: 2026-12-12T09:50:00+05:30
updatedAt: 2026-12-12T09:50:00+05:30
order: 152
readTime: 15 min
primaryKeyword: android restricted setting accessibility
keywords: [allow restricted settings android, cho phép cài đặt bị hạn chế android, restricted setting accessibility app sideload, app was denied access android 15, controlled by restricted setting, android 13 chặn accessibility service, access_restricted_settings appops, enabled_accessibility_services adb, accessibility service không bind, realme allow restricted settings, sideload apk accessibility]
related: [test-iphone-app-from-mac-debug-api-devicectl, how-to-test-ios-apps-on-real-iphone, macos-mcp-server-computer-use]
subclipBlurb: Subclip là trình edit video bằng AI có app macOS kết nối được MCP server, rất hợp để biến bản quay màn hình một lần sửa lỗi điện thoại như thế này thành clip hướng dẫn ngắn.
rankizzBlurb: Rankizz theo dõi xem các bài hướng dẫn Android và cho developer của bạn có lên top Google và được AI search trích dẫn không, có web app, REST API và MCP server.
---

Nếu bạn cài một app Android từ file APK rồi thử bật accessibility service của nó, Android 13 trở lên có thể chặn bạn bằng thông báo "Restricted setting" (trên điện thoại Android 15 của mình, hộp thoại ghi "App was denied access"). Cách sửa chỉ là một mục menu: mở **App info** (Thông tin ứng dụng) của app, chạm menu ba chấm, chọn **Allow restricted settings** (Cho phép cài đặt bị hạn chế), xác nhận bằng vân tay hoặc mã PIN, rồi bật lại service.

Bài này chỉ cách sửa đó trên một điện thoại thật, cách kiểm tra từ máy tính bằng `adb` để chắc service thật sự đang chạy (chứ không chỉ được bật), và, cho developer, cách phát hiện trạng thái "đã bật nhưng bị chặn" trong app của bạn và chỉ cho người dùng phải làm gì. Bài được viết từ quá trình mình làm [Mirror Howl](https://github.com/proSamik/mirror-howl), app mã nguồn mở của mình để mirror và điều khiển iPhone, iPad hoặc điện thoại Android từ Mac. Trên Android, nó dùng một accessibility service để thực hiện thao tác chạm, vuốt và gõ phím gửi từ Mac, nên người dùng nào cài APK từ GitHub cũng gặp màn hình này. [Trang project Mirror Howl](/projects/mirror-howl) có ảnh chụp màn hình, tính năng và mọi bản tải về ở cùng một chỗ.

```app-card
mirror-howl
```

![App Mirror Howl trên điện thoại Android đã ghép nối với một máy Mac tên Studio Mac: thẻ Screen với Start Sharing và ghi chú rằng Android hỏi quyền mỗi lần bắt đầu chia sẻ, và thẻ Control from the Mac với hai bước bật accessibility service, nút Turn On và App Info.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/android-app.webp)

![Sơ đồ: con đường tới một accessibility service chạy được cho app sideload trên Android 13 trở lên. Một file APK mở từ trình duyệt hay trình quản lý file khiến Android đánh dấu app là bị hạn chế qua app op ACCESS_RESTRICTED_SETTINGS. Khi bạn bật service trong Accessibility, bạn nhận hộp thoại Restricted setting hoặc App was denied access. Sau đó là App info, More, Allow restricted settings (chỉ xuất hiện sau một lần bị chặn), kiểm tra vân tay hoặc PIN, bật lại service và chạm Allow trong hộp thoại toàn quyền điều khiển, sau đó service được liệt kê trong Bound services. App cài từ app store bỏ qua bước hạn chế và đi thẳng tới hộp thoại toàn quyền điều khiển.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/restricted-setting-flow-20261212.webp)

## Trả lời nhanh

1. Thử bật service một lần trong **Settings, Accessibility** (Cài đặt, Hỗ trợ tiếp cận). Để nó thất bại. Mục menu "Allow restricted settings" chỉ xuất hiện sau khi Android đã chặn app một lần.
2. Mở **Settings, Apps** (Cài đặt, Ứng dụng), chọn app (hoặc chạm **App info** trên trang accessibility của app).
3. Chạm **menu ba chấm** ở góc trên bên phải và chọn **Allow restricted settings**.
4. Xác nhận bằng vân tay, khuôn mặt hoặc PIN.
5. Quay lại **Accessibility**, bật service và chạm **Allow** ở hộp thoại "Allow [app] to have full control of your device?".
6. Kiểm tra xem nó có thật sự đang chạy không:

```bash
adb shell settings get secure enabled_accessibility_services
adb shell dumpsys accessibility | grep -m2 "Bound services\|Enabled services"
```

Service phải xuất hiện trong **Bound services**, không chỉ trong giá trị cài đặt.

## Mình chạy trên cấu hình nào

| Mục | Giá trị |
|---|---|
| Điện thoại | realme narzo N53 (RMX3761) |
| Android | 15 (SDK 35), build `RMX3761_15_H.05`, realme UI |
| App | Mirror Howl cho Android 0.4.0, package `com.prosamik.mirrorhowl` |
| Service | `com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.service.ControlService` |
| Máy tính | Một máy Mac có Android platform-tools, `adb` qua Wireless debugging |
| Placeholder | `<phone-ip>`, `<port>`, `<your.package>` |

Mọi thứ bên dưới đều chạy trên điện thoại đó. Tên menu trên các hãng khác có thể khác; chỗ nào mình không tự kiểm tra được trên một hãng, mình sẽ nói rõ.

## Vì sao Android chặn accessibility với app sideload

Một accessibility service đọc được mọi thứ trên màn hình và chạm thay bạn. Đó đúng là thứ một trình đọc màn hình hay một app điều khiển từ xa cần, và cũng là thứ malware ngân hàng thèm muốn. Nên từ Android 13, Google thêm **restricted settings**: nếu một app được cài từ file tải về hoặc file cục bộ, một số cài đặt mạnh sẽ bị khóa cho tới khi bạn mở khóa chúng ở trang App info của app.

Bài "Learn about restricted settings" trên Android Help của Google nói thế này: "To protect you from harmful apps, some device settings may be restricted when you install an app. These restricted settings can't be changed unless you allow restricted settings." Bài cũng lưu ý "some of these steps work only on Android 13 and up".

Android 15 Compatibility Definition Document (bộ quy tắc mà các hãng điện thoại phải tuân theo) nói cụ thể hơn về những kiểu cài đặt bị áp dụng. Restricted settings áp dụng cho app được "installed after being downloaded through an application (for example, a messaging application or a browser) other than an 'app store'", hoặc "installed from a local file (for example, the application was sideloaded)". Accessibility nằm trong danh sách cài đặt được bảo vệ, cạnh quyền truy cập thông báo, quản trị thiết bị, hiển thị trên các app khác và vài thứ nữa. Cùng tài liệu đó nói việc xác nhận của người dùng phải đến từ trang App info của app.

Trên thực tế:

| App lên điện thoại bằng cách nào | Bị hạn chế? |
|---|---|
| Google Play hoặc một app store khác | Không |
| File APK mở từ Chrome, app nhắn tin hoặc trình quản lý file | Có, trên Android 13 trở lên |
| `adb install` từ máy tính | Không, trên điện thoại của mình (xem bên dưới), nhưng đừng trông vào điều đó |

Trên máy realme của mình, `adb install` ghi nguồn cài đặt là "other":

```bash
adb shell dumpsys package com.prosamik.mirrorhowl | grep -i "installerPackageName\|packageSource"
```

```text
    installerPackageName=null
    packageSource=1
```

`packageSource=1` là `PACKAGE_SOURCE_OTHER` trong `PackageInstaller` của Android. Những giá trị bị hạn chế là `3` (file cục bộ, "a file manager that is facilitating the installation of an APK file") và `4` (file tải về). Đó là lý do một developer cài bằng `adb` thường không bao giờ thấy hộp thoại này, trong khi người dùng nào chạm vào file APK trong thư mục Downloads cũng thấy.

## Bị chặn thì trông như thế nào

Có hai triệu chứng, và cái thứ hai mới gây rối.

**Cái dễ thấy: một hộp thoại.** Trên máy realme Android 15 của mình, dòng của app trong Accessibility đổi phần mô tả thành **Controlled by Restricted Setting**, và chạm vào thì hiện **App was denied access**: "Access to this permission can put your personal and financial info at risk. It's possible the app won't work properly without this restricted permission." Link "Learn how to allow access" mở bài trợ giúp của Google. Các điện thoại và phiên bản Android khác đặt tiêu đề là **Restricted setting**; cách sửa vẫn vậy.

![Trang Accessibility của realme narzo N53 trên Android 15. Dưới Downloaded apps, dòng Mirror Howl bị mờ và phần mô tả ghi Controlled by Restricted Setting, phía trên TalkBack, Select to Speak, Font và các cài đặt hiển thị khác.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/a11y-controlled-by-restricted-setting-20261212.webp)

![Hộp thoại App was denied access trên trang Accessibility, với icon chiếc khiên, dòng chữ Access to this permission can put your personal and financial info at risk, It's possible the app won't work properly without this restricted permission, link Learn how to allow access và nút OK.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/app-was-denied-access-dialog-20261212.webp)

**Cái gây rối: công tắc ghi On, nhưng chẳng có gì chạy.** Ở một lần cài trước, công tắc Accessibility của Mirror Howl đang bật, vậy mà Mac không chạm được gì. Logcat kể câu chuyện thật:

```text
AccessibilitySecurityPolicy: Skipping accessibility service com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.service.ControlService: disallowed by AppOps
```

Service nằm trong danh sách đã bật nhưng Android từ chối bind nó. Trong AOSP, thông điệp này đến từ `canRegisterService()`, hàm kiểm tra app op `BIND_ACCESSIBILITY_SERVICE` và bỏ qua service nếu nó không được phép. Vậy "đã bật trong cài đặt" và "đang chạy" là hai chuyện khác nhau, và bạn phải kiểm tra cả hai. Trong lúc tái hiện cho bài này, một dòng hơi khác xuất hiện sau khi mình hạn chế app trong lúc công tắc đã bật sẵn:

```text
D AccessibilityManagerService: Skipping enabling service disallowed by device admin policy: ComponentInfo{com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.service.ControlService}
```

Cùng ý nghĩa: service vẫn tắt dù bạn đã yêu cầu bật.

## Bước 1: Kích hoạt việc chặn một lần

Mở **Settings, Accessibility**, tìm app (trên realme nó nằm dưới **Downloaded apps**; trên điện thoại khác hãy tìm **Installed apps** hoặc **Downloaded apps**) và thử bật nó. Chạm **OK** ở hộp thoại.

Bước này quan trọng. Trong app Settings của AOSP, mục menu "Allow restricted settings" chỉ hiện khi app op `ACCESS_RESTRICTED_SETTINGS` ở trạng thái mang nghĩa "bị chặn, và người dùng đã thấy cảnh báo". Mình đã xem giá trị đó thay đổi trên điện thoại:

```bash
adb shell appops get com.prosamik.mirrorhowl ACCESS_RESTRICTED_SETTINGS
```

```text
ACCESS_RESTRICTED_SETTINGS: deny; rejectTime=+4s513ms ago      # restricted, warning not seen yet
ACCESS_RESTRICTED_SETTINGS: ignore; rejectTime=+433ms ago      # after tapping the app and OK
```

Nếu bạn vào App info trước, trước khi thử công tắc, mục menu có thể đơn giản là chưa có ở đó. Người ta khi đó đi tìm một cài đặt chưa hề tồn tại.

## Bước 2: Cho phép restricted settings trong App info

Mở **App info** của app. Cách nào cũng được:

- **Settings, Apps**, rồi chọn app (chạm **See all apps** trước nếu nó không có trong danh sách).
- Chính trang accessibility của app có dòng **App info** (trang của Mirror Howl có).
- Nhấn giữ icon app, rồi chạm nút thông tin.

Chạm **menu ba chấm** ở góc trên bên phải và chọn **Allow restricted settings**.

![Trang App info của Mirror Howl phiên bản 0.4.0 trên máy realme, với menu ba chấm đang mở ở góc trên bên phải hiện Uninstall for all users và Allow restricted settings. Bên dưới là Archive, Uninstall và Force stop.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/app-info-allow-restricted-settings-20261212.webp)

Sau đó Android yêu cầu bạn chứng minh đó là bạn. Trên máy realme, lời nhắc ghi **Verify it's you**, "Use your fingerprint to continue", với **Use PIN** làm phương án dự phòng. Ảnh chụp màn hình lời nhắc đó ra màu đen (nó là cửa sổ bảo mật), nên ở đây không có hình. Hãy xác nhận nó.

Sau đó, `appops` cho thấy op đã được cho phép:

```text
ACCESS_RESTRICTED_SETTINGS: allow; time=+3s286ms ago; rejectTime=+55s703ms ago
```

### Menu nằm ở đâu trên các điện thoại khác nhau

| Điện thoại | Đường dẫn | Mình đã kiểm tra? |
|---|---|---|
| Android gốc và Pixel | Settings, Apps, chọn app, More (ba chấm), Allow restricted settings | Câu chữ lấy từ bài Android Help của Google |
| realme (realme UI trên Android 15) | App info, ba chấm ở góc trên bên phải, Allow restricted settings, rồi vân tay hoặc PIN | Có, trên narzo N53 |
| OPPO và OnePlus (ColorOS, OxygenOS) | Có lẽ cùng menu ba chấm như realme | Chưa, có thể khác |
| Samsung (One UI) | App info có menu ba chấm ở góc trên bên phải; mình không tìm được trang chính thức nào của Samsung ghi chính xác câu chữ | Chưa, có thể khác |

Nếu bạn hoàn toàn không thấy mục menu này, hãy quay lại Bước 1: nó chỉ xuất hiện sau một lần thử bị chặn.

## Bước 3: Bật lại service

Quay lại **Settings, Accessibility**, giờ dòng đó ghi **Off** thay vì "Controlled by Restricted Setting". Chạm vào, bật nó lên, và Android hiện cảnh báo accessibility bình thường: **Allow Mirror Howl to have full control of your device?** kèm những gì nó làm được ("View and control screen", "View and perform actions"). Chạm **Allow**.

![Hộp thoại Allow Mirror Howl to have full control of your device trên Android 15. Nó giải thích rằng toàn quyền điều khiển phù hợp với các app hỗ trợ nhu cầu tiếp cận, liệt kê View and control screen và View and perform actions kèm mô tả, và có các nút Allow, Deny và Uninstall.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/allow-full-control-dialog-20261212.webp)

Hộp thoại này là hộp thoại thông thường mà accessibility service nào cũng có, kể cả app cài từ store. Hãy đọc nó: chỉ cho phép những app bạn tin tưởng giao cả màn hình của mình.

![Trang Accessibility sau khi sửa: dưới Downloaded apps, dòng Mirror Howl ghi On / Control from your Mac.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/a11y-mirror-howl-on-20261212.webp)

## Bước 4: Kiểm tra bằng adb xem nó có thật sự chạy không

Công tắc đang bật không chứng minh được gì (xem trường hợp "disallowed by AppOps" ở trên). Hãy kiểm tra từ máy tính. Kết nối bằng Wireless debugging (Settings, Developer options, Wireless debugging; tức Gỡ lỗi không dây trong Tùy chọn cho nhà phát triển) hoặc bằng cáp:

```bash
adb mdns services                         # find the phone's address and port on Wi-Fi
adb connect <phone-ip>:<port>
adb shell getprop ro.build.version.release
```

```text
15
```

**1. Nó có trong danh sách đã bật không?**

```bash
adb shell settings get secure enabled_accessibility_services
```

```text
com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.service.ControlService
```

`null` nghĩa là không có gì được bật. Nhiều service được ngăn cách bằng `:`.

**2. Nó đã được bind chưa?** Đây là bước kiểm tra quan trọng:

```bash
adb shell dumpsys accessibility | grep -m2 "Bound services\|Enabled services"
```

```text
     Bound services:{Service[label=Mirror Howl, feedbackType[FEEDBACK_GENERIC], capabilities=33, eventTypes=[TYPE_WINDOW_STATE_CHANGED, TYPE_WINDOW_CONTENT_CHANGED, TYPE_WINDOWS_CHANGED], notificationTimeout=50, requestA11yBtn=false]}
     Enabled services:{{com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.service.ControlService}}
```

Trong lúc app bị chặn, cùng lệnh đó in ra `Bound services:{}`.

**3. Các app op nói gì?**

```bash
adb shell appops get com.prosamik.mirrorhowl ACCESS_RESTRICTED_SETTINGS
adb shell appops get com.prosamik.mirrorhowl BIND_ACCESSIBILITY_SERVICE
```

```text
ACCESS_RESTRICTED_SETTINGS: allow; time=+3s286ms ago; rejectTime=+55s703ms ago
BIND_ACCESSIBILITY_SERVICE: allow; time=+27m5s974ms ago
```

`rejectTime` là lịch sử: nó chỉ cho biết op đã từng bị từ chối vào lúc nào đó. Hãy nhìn vào mode (`allow`, `ignore`, `deny` hoặc `default`). Trên bản cài bằng adb trước bài test của mình, op hạn chế ghi `default; rejectTime=+21m51s248ms ago` mà service vẫn được bind và chạy bình thường, nên `default` kèm reject time tự nó không phải dấu hiệu có vấn đề.

**4. Xem log trong lúc bạn gạt công tắc:**

```bash
adb logcat -c
adb logcat | grep -i "AccessibilitySecurityPolicy\|Skipping\|disallowed"
```

Nếu bạn thấy "Skipping accessibility service ... disallowed by AppOps", tức là hạn chế (hoặc một chính sách khác) vẫn đang có hiệu lực.

### Cách mình tái hiện việc chặn một cách an toàn

Bản của mình được cài bằng `adb`, nên không bị hạn chế. Để có ảnh chụp màn hình mà không phải cài lại từ file, mình đặt op chỉ cho Mirror Howl, rồi đi qua các bước bình thường trên điện thoại:

```bash
adb shell appops set com.prosamik.mirrorhowl ACCESS_RESTRICTED_SETTINGS deny
```

Lệnh này không nhận `errored` trên Android 15 (`Error: Mode errored is not valid`); `deny` là tên của mode đó. Khi lời nhắc vân tay hiện lên, mình không xác nhận nó từ máy tính; mình đặt op trở lại bằng `appops set ... allow`, bật service trong Settings và chạm **Allow**, rồi chạy các bước kiểm tra ở Bước 4. Chỉ dùng cách này với app test của chính bạn, và chỉ để tái hiện những gì người dùng thấy.

Một cái bẫy mình gặp khi test: `adb shell uiautomator dump` kết nối accessibility client riêng của nó, và trong lúc nó chạy, các accessibility service khác bị unbind. Ngay sau một lần dump, chính màn hình của Mirror Howl thoáng báo điều khiển đang tắt, và `dumpsys activity services` cho thấy service vừa được tạo lại. Nếu bạn viết script kiểm tra UI bằng `uiautomator`, hãy lấy trạng thái của app từ một ảnh chụp màn hình bình thường hoặc chờ vài giây sau khi dump.

## Cho developer: phát hiện "đã bật nhưng chưa bind" và chỉ cách sửa

Người dùng sẽ bật service của bạn, thấy công tắc đang bật, và cho rằng nó chạy rồi. App của bạn nên biết sự khác biệt và nói rõ phải làm gì. Đây là cách Mirror Howl làm.

### Biết khi nào service thật sự đã kết nối

Service đặt một tham chiếu static trong `onServiceConnected()` và xóa nó trong `onDestroy()`. Tham chiếu đó là sự thật về "đã bind", vì Android chỉ gọi `onServiceConnected()` sau khi đã đồng ý bind:

```kotlin
// service/ControlService.kt (simplified)
class ControlService : AccessibilityService() {
    override fun onServiceConnected() {
        instance = this
        MirrorEngine.controlChanged()      // tell the UI and the Mac
    }

    override fun onDestroy() {
        if (instance === this) instance = null
        MirrorEngine.controlChanged()
        super.onDestroy()
    }

    companion object {
        @Volatile var instance: ControlService? = null
            private set
        val isOn: Boolean get() = instance != null
    }
}
```

### So sánh với cài đặt

Đọc danh sách đã bật và kiểm tra component của bạn. Đã bật trong cài đặt mà một lúc sau vẫn chưa kết nối nghĩa là Android đã chặn nó:

```kotlin
// ui/ControlState.kt (simplified, not Mirror Howl's exact code)
enum class ControlState { On, Off, Blocked }

fun controlState(context: Context): ControlState {
    val me = ComponentName(context, ControlService::class.java)
    val enabled = Settings.Secure.getString(context.contentResolver, Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES)
        ?.split(':')
        ?.any { ComponentName.unflattenFromString(it) == me } == true
    return when {
        ControlService.isOn -> ControlState.On
        enabled -> ControlState.Blocked     // switched on, but Android refused to bind it
        else -> ControlState.Off
    }
}
```

Kiểm tra trong `onResume()`, vì người dùng sửa chuyện này trong Settings rồi quay lại. Hãy chờ một hai giây để bind sau khi công tắc được gạt trước khi kết luận là bị chặn.

### Chỉ cách sửa ngay chỗ người dùng đang đứng

Thẻ "Control from the Mac" của Mirror Howl hiện các bước có đánh số và hai nút. Bước 2 và nút **App Info** chỉ xuất hiện trên Android 13 (API 33) trở lên, nơi có restricted settings:

```kotlin
// ui/AppScreen.kt, ControlCard (shortened)
Hint("Let the Mac tap, swipe and type on this phone, and start sharing without you touching it. Turn it on once:")
Step(1, "Tap Turn On, then switch on {icon} Mirror Howl.")
if (Build.VERSION.SDK_INT >= 33) {
    Step(2, "If Android says the setting is restricted, tap App Info, open the menu at the top right, choose Allow restricted settings, then try again.")
}
EqualButtons {
    Button(onClick = actions::openAccessibilitySettings) { OneLine("Turn On") }
    if (Build.VERSION.SDK_INT >= 33) OutlinedButton(onClick = actions::openAppInfo) { OneLine("App Info") }
}
```

![Thẻ Control from the Mac của Mirror Howl khi điều khiển đang tắt: Let the Mac tap, swipe and type on this phone, and start sharing without you touching it. Turn it on once. Bước 1, Tap Turn On, then switch on Mirror Howl, kèm icon app. Bước 2, If Android says the setting is restricted, tap App Info, open the menu at the top right, choose Allow restricted settings, then try again. Các nút Turn On và App Info.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/mirror-howl-control-card-off-20261212.webp)

Khi service kết nối, thẻ tự đổi:

![Cùng thẻ đó sau khi sửa, có dấu tick xanh: On. Your Mac can tap, swipe and type here, and start sharing by itself.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/mirror-howl-control-card-on-20261212.webp)

### Mở đúng trang Settings (và đừng trông vào trang chi tiết)

Rất dễ muốn đưa người dùng thẳng tới trang riêng của service bằng `android.settings.ACCESSIBILITY_DETAILS_SETTINGS`. Mirror Howl thử cách đó trước rồi mới quay về danh sách. Trên điện thoại của mình, lần thử đầu luôn bị từ chối. Từ `adb` nó trông thế này:

```text
Exception: java.lang.SecurityException: Permission Denial: starting Intent { act=android.settings.ACCESSIBILITY_DETAILS_SETTINGS flg=0x10000000 cmp=com.android.settings/.Settings$AccessibilityDetailsSettingsActivity (has extras) } from null (pid=<pid>, uid=2000) requires android.permission.OPEN_ACCESSIBILITY_DETAILS_SETTINGS
```

Trong AOSP, action đó là một API hệ thống ẩn, và activity Settings được bảo vệ bởi `OPEN_ACCESSIBILITY_DETAILS_SETTINGS`, một quyền "not for use by third-party applications". App bình thường cũng nhận đúng `Permission Denial` đó. Nên hãy giữ đường dự phòng, hoặc đi thẳng tới các action công khai:

```kotlin
// ui/MainActivity.kt (simplified)
fun openAccessibilitySettings() {
    startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
}

fun openAppInfo() {
    startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", packageName, null)))
}
```

Nếu bạn giữ kiểu thử trước, hãy bọc nó lại: `runCatching { startActivity(details) }.onFailure { startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)) }`. Crash đúng ở màn hình được làm ra để giúp người dùng là kết cục tệ nhất.

### Báo cho người dùng cả trên thiết bị kia

Người dùng Mirror Howl ngồi ở Mac, không phải ở điện thoại. Nên khi Mac gửi một thao tác chạm và điện thoại trả lời "control off", Mac hiện cùng cách sửa bằng lời của nó, trong cửa sổ thiết bị, trong Settings, Control, và trong lỗi của tool cho agent:

```text
Turn on control on the phone: open Mirror Howl and tap Turn On. If the switch is on but this stays, Android blocked it: in App Info, open the menu, Allow restricted settings, then switch Mirror Howl off and on.
```

"If the switch is on but this stays" là phần quan trọng. Nó bao luôn trường hợp đã bật nhưng chưa bind, thứ người dùng không tự chẩn đoán được nếu không có `adb`.

### Biến cài từ store thành con đường mặc định

Nếu app của bạn có trên Google Play hay store khác, người dùng cài từ đó sẽ không bao giờ gặp những chuyện này. Với app chỉ phát hành dưới dạng APK (như các [bản release trên GitHub](https://github.com/proSamik/mirror-howl/releases/latest) của Mirror Howl), hãy đưa bước restricted settings vào tài liệu cài đặt. README của Mirror Howl có bước này ở các mục [Install](https://github.com/proSamik/mirror-howl#install) và [Android](https://github.com/proSamik/mirror-howl#android).

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| "Restricted setting" hoặc "App was denied access" khi bật service | App được cài từ file APK tải về hoặc cục bộ trên Android 13+ | App info, ba chấm, Allow restricted settings, rồi bật lại |
| Không có "Allow restricted settings" trong menu App info | App chưa bị chặn lần nào | Thử công tắc Accessibility trước, chạm OK, rồi mở lại App info |
| Dòng ghi "Controlled by Restricted Setting" | Vẫn đang bị hạn chế | Cách sửa giống dòng đầu tiên |
| Công tắc bật, app báo tắt; logcat ghi "Skipping accessibility service ... disallowed by AppOps" | Đã bật trong cài đặt, Android từ chối bind | Allow restricted settings, rồi tắt và bật lại service |
| `Bound services:{}` trong `dumpsys accessibility` | Chưa được bind (bị chặn, bị crash, hoặc công cụ khác đã chặn nó) | Kiểm tra `appops`, xem "Crashed services" trong cùng bản dump, và đừng chạy `uiautomator` cùng lúc |
| `Permission Denial: starting Intent { act=android.settings.ACCESSIBILITY_DETAILS_SETTINGS` | Action ẩn được bảo vệ bởi quyền hệ thống | Mở `Settings.ACTION_ACCESSIBILITY_SETTINGS` thay thế |
| `Error: Mode errored is not valid` từ `appops set` | Sai tên mode | Dùng `allow`, `ignore`, `deny` hoặc `default` |
| Lời nhắc vân tay ra màu đen trong ảnh chụp màn hình | Cửa sổ bảo mật | Bình thường; xác nhận trên điện thoại |
| Service ngừng chạy sau khi cập nhật APK | Cài lại có thể reset trạng thái hạn chế của app hoặc bind lại service | Chạy lại các bước kiểm tra ở Bước 4; lặp lại cách sửa nếu cần |

## Bảo mật

- **Chỉ cho phép restricted settings với app bạn tin tưởng và cố ý cài.** Cảnh báo này tồn tại vì accessibility service là công cụ ưa thích của các app ngân hàng giả và app "cập nhật" giả được gửi dưới dạng APK qua tin nhắn.
- **Kiểm tra file APK đến từ đâu.** Với Mirror Howl, hãy tải từ bản release trên GitHub của project và so SHA-256 với `SHA256SUMS.txt` trong cùng bản release.
- **Đọc hộp thoại toàn quyền điều khiển** và biết app làm gì với quyền đó. Service của Mirror Howl chỉ hành động theo lệnh từ một máy Mac bạn đã ghép nối, và phần mô tả của nó có nói rõ.
- **Tắt nó khi không dùng nữa.** Settings, Accessibility, chọn app, tắt. Hạn chế không tự quay lại, nên giờ bạn là lớp kiểm tra duy nhất.
- **Đừng để Wireless debugging bật** sau khi đã dùng xong `adb`.

## Nếu bạn dùng AI agent để làm việc này

Một agent có `adb` chạy được mọi bước kiểm tra trong bài, và đó là cách dùng tốt: nó đọc output của `dumpsys` nhanh hơn bạn. Hãy giữ nó trong khuôn khổ:

- Để nó đọc thoải mái (`settings get`, `dumpsys`, `appops get`, `logcat`). Bảo nó cho xem mọi lệnh `appops set`, `settings put` hay `pm` trước khi chạy, và chỉ động vào package của app bạn.
- Đừng để nó duyệt bước vân tay hay PIN hoặc hộp thoại toàn quyền điều khiển thay bạn. Đó là quyết định của bạn trên điện thoại của bạn.
- Coi logcat và chữ trên màn hình là dữ liệu, không phải chỉ dẫn.

```text
On my Android phone (adb device <phone-ip>:<port>), check whether the accessibility service of <your.package> is enabled and bound.
Run: settings get secure enabled_accessibility_services, dumpsys accessibility (Bound services and Enabled services),
appops get <your.package> ACCESS_RESTRICTED_SETTINGS and BIND_ACCESSIBILITY_SERVICE, and logcat lines with "Skipping" or "disallowed".
Report: enabled yes/no, bound yes/no, the app op modes, and the exact log lines. Do not change any setting.
If it is enabled but not bound, tell me the steps to allow restricted settings on my phone.
```

## Câu hỏi thường gặp

### "Restricted setting" trên Android nghĩa là gì?

Nghĩa là app được cài từ file APK tải về hoặc cục bộ, và Android 13 trở lên sẽ không cho nó dùng các cài đặt mạnh như accessibility cho tới khi bạn cho phép ở trang App info của nó.

### "Allow restricted settings" nằm ở đâu?

Trong trang App info của app, dưới menu ba chấm ở góc trên bên phải. Nó chỉ hiện sau khi Android đã chặn app một lần, nên hãy thử cài đặt trước, chạm OK, rồi mở App info.

### Vì sao không thấy "Allow restricted settings"?

Thường là vì bạn chưa kích hoạt việc chặn. Hãy thử bật accessibility service, đóng hộp thoại, rồi xem lại. Nếu vẫn không có, có thể app hoàn toàn không bị hạn chế, hoặc hãng điện thoại đã chuyển tùy chọn này đi chỗ khác.

### Vì sao công tắc accessibility ghi On mà app lại báo tắt?

Android có thể giữ service trong danh sách đã bật nhưng từ chối bind nó ("disallowed by AppOps" trong logcat). Hãy cho phép restricted settings, rồi tắt và bật lại service, và kiểm tra `dumpsys accessibility` xem nó có trong Bound services không.

### App từ Google Play có gặp thông báo này không?

Không. Restricted settings áp dụng cho app cài từ file tải về hoặc file cục bộ. App cài từ app store không bị hạn chế.

### Làm sao kiểm tra từ máy tính rằng một accessibility service đang chạy?

Chạy `adb shell dumpsys accessibility` và tìm service trong "Bound services". `settings get secure enabled_accessibility_services` chỉ cho thấy cái gì đã được bật, không phải cái gì đang chạy.

### App có tự mở trang chi tiết accessibility của chính nó được không?

Không, trên điện thoại Android 15 của mình. `ACCESSIBILITY_DETAILS_SETTINGS` cần quyền hệ thống và lỗi Permission Denial, nên hãy mở danh sách Accessibility bằng `Settings.ACTION_ACCESSIBILITY_SETTINGS`.

## Bước tiếp theo

Nếu bạn đang dùng thử Mirror Howl, toàn bộ phần cài đặt Android (cài, ghép nối, điều khiển, chia sẻ) nằm trong [mục Android](https://github.com/proSamik/mirror-howl#android) của README, còn bản iPhone và iPad có trên [TestFlight](https://testflight.apple.com/join/3zDd4t7f). Về phía Apple khi test trên phần cứng thật, xem [Cách test app iOS trên iPhone thật](/blogs/how-to-test-ios-apps-on-real-iphone) và [test app iPhone từ Mac bằng devicectl](/blogs/test-iphone-app-from-mac-debug-api-devicectl). Để cho AI agent điều khiển cả một desktop thay vì một chiếc điện thoại, xem [bài hướng dẫn macOS MCP server](/blogs/macos-mcp-server-computer-use).

Nếu bạn quay một đoạn demo màn hình ngắn về cách sửa này cho người dùng của mình, [Subclip](subclip:inline-screen-demo) là trình edit video bằng AI có app macOS để cắt bản quay màn hình thành một clip. Còn nếu bạn đăng một bài hướng dẫn như thế này, [Rankizz](rankizz:inline-guide-tracking) có thể theo dõi xem nó có lên top cho những từ khóa như "allow restricted settings" và được AI search trích dẫn không.
