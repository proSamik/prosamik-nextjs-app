---
title: 如何解决侧载 Android App 开启无障碍服务时提示“受限制的设置”
seoTitle: 如何解决 Android 无障碍服务的“受限制的设置”
description: Android 13 及以上版本会阻止通过 APK 安装的 App 使用无障碍服务。在“应用信息”里允许受限制的设置，再用 adb、appops 和 dumpsys 确认。
category: 开发者工具
publishedAt: 2026-12-12T09:50:00+05:30
updatedAt: 2026-12-12T09:50:00+05:30
order: 152
readTime: 15 min
primaryKeyword: android 受限制的设置 无障碍
keywords: [android 允许受限制的设置, 侧载 app 无障碍 受限制的设置, android 15 app was denied access, controlled by restricted setting, android 13 无障碍服务被阻止, access_restricted_settings appops, enabled_accessibility_services adb, 无障碍服务未绑定, realme 允许受限制的设置, 侧载 apk 无障碍]
related: [test-iphone-app-from-mac-debug-api-devicectl, how-to-test-ios-apps-on-real-iphone, macos-mcp-server-computer-use]
subclipBlurb: Subclip 是一款可以连接 MCP 服务器的 AI 视频编辑器，带 macOS 应用，很适合把这类手机问题的录屏剪成一段简短的教程。
rankizzBlurb: Rankizz 会追踪你的 Android 和开发者教程在 Google 的排名，以及有没有被 AI 搜索引用，提供网页应用、REST API 和 MCP 服务器。
---

如果你通过 APK 文件安装了一个 Android App，然后想打开它的无障碍服务，Android 13 及更高版本可能会弹出 "Restricted setting"（受限制的设置）提示来阻止你（在我的 Android 15 手机上，对话框标题是 "App was denied access"，意思是“已拒绝该应用的访问权限”）。解决办法只是一个菜单项：打开这个 App 的 **App info**（应用信息），点右上角的三点菜单，选择 **Allow restricted settings**（允许受限制的设置），用指纹或 PIN 码确认，然后重新打开服务的开关。

这篇文章会在一台真实手机上演示这个解决办法，讲怎么从电脑上用 `adb` 确认服务真的在运行（而不只是开关打开了），还会告诉开发者，怎么在自己的 App 里检测“开关已打开但被阻止”的状态，并告诉用户该怎么做。内容来自我开发 [Mirror Howl](https://github.com/proSamik/mirror-howl) 的经历。Mirror Howl 是我自己写的开源 App，可以从 Mac 镜像并控制 iPhone、iPad 或 Android 手机。在 Android 上，它用一个无障碍服务来执行从 Mac 发来的点按、滑动和输入，所以每个从 GitHub 安装 APK 的用户都会遇到这个界面。[Mirror Howl 项目页](/projects/mirror-howl)集中放了截图、功能介绍和所有下载。

```app-card
mirror-howl
```

![Android 手机上的 Mirror Howl App，已与一台名为 Studio Mac 的 Mac 配对：Screen 卡片上有 Start Sharing 按钮，并提示 Android 每次开始共享都会请求权限；Control from the Mac 卡片上列出打开无障碍服务的两个步骤，以及 Turn On 和 App Info 两个按钮。](https://cdn.prosamik.com/portfolio/projects/mirror-howl/android-app.webp)

![示意图：在 Android 13 及更高版本上，让侧载 App 的无障碍服务正常工作的路径。从浏览器或文件管理器打开 APK 安装后，Android 会通过 ACCESS_RESTRICTED_SETTINGS 这个 app op 把 App 标记为受限。你在“无障碍”里打开服务时，会看到 Restricted setting 或 App was denied access 对话框。接着依次是：应用信息、更多、允许受限制的设置（被阻止过一次后才会出现）、指纹或 PIN 验证、重新打开服务，并在“完全控制”对话框里点允许，之后服务就会出现在 Bound services 里。从应用商店安装的 App 会跳过限制，直接看到“完全控制”对话框。](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/restricted-setting-flow-20261212.webp)

## 先说结论

1. 先在 **设置 > 无障碍** 里尝试打开一次服务，让它失败。只有在 Android 阻止过这个 App 一次之后，“允许受限制的设置”这个菜单项才会出现。
2. 打开 **设置 > 应用**，选中这个 App（或者在 App 的无障碍页面里点 **App info**）。
3. 点右上角的 **三点菜单**，选择 **Allow restricted settings**（允许受限制的设置）。
4. 用指纹、面容或 PIN 码确认。
5. 回到 **无障碍**，打开服务，在 "Allow [app] to have full control of your device?"（要允许 [app] 完全控制您的设备吗？）里点 **Allow**（允许）。
6. 确认它真的在运行：

```bash
adb shell settings get secure enabled_accessibility_services
adb shell dumpsys accessibility | grep -m2 "Bound services\|Enabled services"
```

服务必须出现在 **Bound services** 下，而不只是出现在设置值里。

## 我的测试环境

| 项目 | 内容 |
|---|---|
| 手机 | realme narzo N53（RMX3761） |
| Android | 15（SDK 35），版本号 `RMX3761_15_H.05`，realme UI |
| App | Mirror Howl Android 版 0.4.0，包名 `com.prosamik.mirrorhowl` |
| 服务 | `com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.service.ControlService` |
| 电脑 | 一台装了 Android platform-tools 的 Mac，通过无线调试使用 `adb` |
| 占位符 | `<phone-ip>`、`<port>`、`<your.package>` |

下面的所有操作都是在这台手机上做的。其他品牌的菜单名称可能不同；凡是我没法亲自确认的品牌，我都会注明。

## 为什么 Android 会阻止侧载 App 使用无障碍服务

无障碍服务能读取屏幕上的一切内容，还能替你点按。这正是读屏软件或远程控制 App 需要的，也正是银行木马想要的。所以从 Android 13 开始，Google 加入了 **受限制的设置**：如果 App 是通过下载的文件或本地文件安装的，一些高权限设置会一直锁着，直到你在该 App 的“应用信息”页面里解锁。

Google 的 Android 帮助文章 "Learn about restricted settings"（了解受限制的设置）是这样说的："To protect you from harmful apps, some device settings may be restricted when you install an app. These restricted settings can't be changed unless you allow restricted settings."（为了保护你免受有害应用的侵害，安装应用时某些设备设置可能会受到限制。除非你允许受限制的设置，否则无法更改这些设置。）文章还提到 "some of these steps work only on Android 13 and up"（其中一些步骤仅适用于 Android 13 及更高版本）。

Android 15 的兼容性定义文档（手机厂商必须遵守的规则）对哪些安装方式受限说得更具体。受限制的设置适用于 "installed after being downloaded through an application (for example, a messaging application or a browser) other than an 'app store'"（通过“应用商店”以外的应用，例如聊天应用或浏览器，下载后安装）的 App，或者 "installed from a local file (for example, the application was sideloaded)"（从本地文件安装，例如侧载）的 App。无障碍就在受保护设置的名单上，旁边还有通知使用权、设备管理器、显示在其他应用上层等几项。同一份文档还规定，用户的确认必须在该 App 的“应用信息”页面里完成。

实际情况是：

| App 是怎么装到手机上的 | 会受限吗？ |
|---|---|
| Google Play 或其他应用商店 | 不会 |
| 从 Chrome、聊天 App 或文件管理器打开的 APK | 会，Android 13 及更高版本 |
| 从电脑 `adb install` | 我的手机上不会（见下文），但别指望一直这样 |

在我的 realme 上，`adb install` 记录的安装来源是“其他”：

```bash
adb shell dumpsys package com.prosamik.mirrorhowl | grep -i "installerPackageName\|packageSource"
```

```text
    installerPackageName=null
    packageSource=1
```

`packageSource=1` 就是 Android `PackageInstaller` 里的 `PACKAGE_SOURCE_OTHER`。受限的是 `3`（本地文件，"a file manager that is facilitating the installation of an APK file"，即协助安装 APK 文件的文件管理器）和 `4`（下载的文件）。这就是为什么用 `adb` 安装的开发者往往从来没见过这个对话框，而每个在“下载”文件夹里点开 APK 的用户都会遇到。

## 被阻止时是什么样子

有两种表现，第二种最让人迷惑。

**明显的一种：弹出对话框。** 在我的 Android 15 realme 上，这个 App 在“无障碍”里那一行的说明变成了 **Controlled by Restricted Setting**（受“受限制的设置”控制），点进去会弹出 **App was denied access**（已拒绝该应用的访问权限）："Access to this permission can put your personal and financial info at risk. It's possible the app won't work properly without this restricted permission."（授予此权限可能会让你的个人和财务信息面临风险。没有这项受限权限，该应用可能无法正常运行。）"Learn how to allow access"（了解如何允许访问）链接会打开 Google 的帮助文章。其他手机和 Android 版本上的标题是 **Restricted setting**（受限制的设置）；解决办法一样。

![Android 15 上 realme narzo N53 的“无障碍”页面。在 Downloaded apps（已下载的应用）下，Mirror Howl 那一行呈灰色，说明文字为 Controlled by Restricted Setting，下面是 TalkBack、随选朗读、字体和其他显示设置。](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/a11y-controlled-by-restricted-setting-20261212.webp)

![“无障碍”页面上弹出的 App was denied access 对话框：一个盾牌图标，文字为 Access to this permission can put your personal and financial info at risk、It's possible the app won't work properly without this restricted permission，一个 Learn how to allow access 链接和一个 OK 按钮。](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/app-was-denied-access-dialog-20261212.webp)

**迷惑的一种：开关显示已打开，但什么都不管用。** 之前有一次安装，Mirror Howl 在“无障碍”里的开关是打开的，可 Mac 什么都点不了。Logcat 说出了真相：

```text
AccessibilitySecurityPolicy: Skipping accessibility service com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.service.ControlService: disallowed by AppOps
```

服务在已启用列表里，但 Android 拒绝绑定它。在 AOSP 里，这条消息来自 `canRegisterService()`，它会检查 `BIND_ACCESSIBILITY_SERVICE` 这个 app op，不允许的话就跳过该服务。所以“在设置里已启用”和“正在运行”是两回事，两个都得检查。为写这篇文章复现问题时，我在开关已打开的情况下把 App 设为受限，出现了一条稍有不同的日志：

```text
D AccessibilityManagerService: Skipping enabling service disallowed by device admin policy: ComponentInfo{com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.service.ControlService}
```

意思一样：即使你要求开启，服务也保持关闭。

## 第 1 步：先触发一次阻止

打开 **设置 > 无障碍**，找到这个 App（在 realme 上它在 **Downloaded apps**（已下载的应用）下面；在其他手机上找 **已安装的应用** 或 **已下载的应用**），尝试打开它。在对话框里点 **OK**。

这一步很关键。在 AOSP 的“设置”App 里，只有当 `ACCESS_RESTRICTED_SETTINGS` 这个 app op 处于表示“已阻止，并且用户已看到警告”的状态时，“允许受限制的设置”菜单项才会显示。我在手机上看着这个值变化：

```bash
adb shell appops get com.prosamik.mirrorhowl ACCESS_RESTRICTED_SETTINGS
```

```text
ACCESS_RESTRICTED_SETTINGS: deny; rejectTime=+4s513ms ago      # restricted, warning not seen yet
ACCESS_RESTRICTED_SETTINGS: ignore; rejectTime=+433ms ago      # after tapping the app and OK
```

如果你在尝试打开开关之前就先去“应用信息”，这个菜单项可能根本不在。然后大家就会到处找一个还不存在的设置。

## 第 2 步：在应用信息里允许受限制的设置

打开这个 App 的 **App info**（应用信息）。下面任意一种方式都行：

- **设置 > 应用**，然后选这个 App（如果没列出来，先点 **查看所有应用**）。
- App 自己的无障碍页面里有一行 **App info**（Mirror Howl 的就有）。
- 长按 App 图标，再点信息按钮。

点右上角的 **三点菜单**，选择 **Allow restricted settings**（允许受限制的设置）。

![realme 上 Mirror Howl 0.4.0 版本的应用信息页面，右上角的三点菜单已展开，显示 Uninstall for all users（为所有用户卸载）和 Allow restricted settings（允许受限制的设置）。下方是 Archive（归档）、Uninstall（卸载）和 Force stop（强行停止）。](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/app-info-allow-restricted-settings-20261212.webp)

接着 Android 会要求你证明是本人操作。在 realme 上，提示写的是 **Verify it's you**（验证身份），"Use your fingerprint to continue"（使用指纹继续），备选是 **Use PIN**（使用 PIN 码）。这个提示是安全窗口，截图出来是黑的，所以这里没有它的图。确认即可。

之后，`appops` 显示这个 op 已被允许：

```text
ACCESS_RESTRICTED_SETTINGS: allow; time=+3s286ms ago; rejectTime=+55s703ms ago
```

### 不同手机上菜单在哪里

| 手机 | 路径 | 我亲自确认过吗？ |
|---|---|---|
| 原生 Android 和 Pixel | 设置 > 应用 > 该 App > 更多（三个点）> 允许受限制的设置 | 措辞来自 Google 的 Android 帮助文章 |
| realme（Android 15 上的 realme UI） | 应用信息 > 右上角三个点 > Allow restricted settings，然后用指纹或 PIN 码 | 确认过，在 narzo N53 上 |
| OPPO 和 OnePlus（ColorOS、OxygenOS） | 很可能和 realme 一样是三点菜单 | 没有，可能不同 |
| 三星（One UI） | 应用信息右上角有三点菜单；我没找到三星官方写明具体措辞的页面 | 没有，可能不同 |

如果你完全看不到这个菜单项，回到第 1 步：它只有在被阻止过一次之后才会出现。

## 第 3 步：重新打开服务

回到 **设置 > 无障碍**，那一行现在显示 **Off**（已关闭），而不是 "Controlled by Restricted Setting"。点进去打开开关，Android 会显示普通的无障碍警告：**Allow Mirror Howl to have full control of your device?**（要允许 Mirror Howl 完全控制您的设备吗？），并列出它能做什么（"View and control screen"，查看和控制屏幕；"View and perform actions"，查看和执行操作）。点 **Allow**（允许）。

![Android 15 上的 Allow Mirror Howl to have full control of your device 对话框。它说明完全控制权限适合帮助用户满足无障碍需求的应用，列出了 View and control screen 和 View and perform actions 及其说明，下方有 Allow、Deny 和 Uninstall 按钮。](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/allow-full-control-dialog-20261212.webp)

这个对话框是每个无障碍服务都会弹出的常规对话框，从应用商店安装的也一样。认真读一读：只允许你信得过、可以把整个屏幕交给它的 App。

![解决之后的“无障碍”页面：在 Downloaded apps 下，Mirror Howl 那一行显示 On / Control from your Mac。](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/a11y-mirror-howl-on-20261212.webp)

## 第 4 步：用 adb 确认它真的在运行

开关打开了并不能说明任何问题（见上面 "disallowed by AppOps" 的情况）。从电脑上检查。通过无线调试（设置 > 开发者选项 > 无线调试）或数据线连接：

```bash
adb mdns services                         # find the phone's address and port on Wi-Fi
adb connect <phone-ip>:<port>
adb shell getprop ro.build.version.release
```

```text
15
```

**1. 它在已启用列表里吗？**

```bash
adb shell settings get secure enabled_accessibility_services
```

```text
com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.service.ControlService
```

`null` 表示没有任何服务被启用。多个服务之间用 `:` 分隔。

**2. 它被绑定了吗？** 这才是关键的检查：

```bash
adb shell dumpsys accessibility | grep -m2 "Bound services\|Enabled services"
```

```text
     Bound services:{Service[label=Mirror Howl, feedbackType[FEEDBACK_GENERIC], capabilities=33, eventTypes=[TYPE_WINDOW_STATE_CHANGED, TYPE_WINDOW_CONTENT_CHANGED, TYPE_WINDOWS_CHANGED], notificationTimeout=50, requestA11yBtn=false]}
     Enabled services:{{com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.service.ControlService}}
```

App 被阻止时，同一条命令输出的是 `Bound services:{}`。

**3. app op 是什么状态？**

```bash
adb shell appops get com.prosamik.mirrorhowl ACCESS_RESTRICTED_SETTINGS
adb shell appops get com.prosamik.mirrorhowl BIND_ACCESSIBILITY_SERVICE
```

```text
ACCESS_RESTRICTED_SETTINGS: allow; time=+3s286ms ago; rejectTime=+55s703ms ago
BIND_ACCESSIBILITY_SERVICE: allow; time=+27m5s974ms ago
```

`rejectTime` 只是历史记录：它只告诉你这个 op 曾经在某个时刻被拒绝过。要看的是模式（`allow`、`ignore`、`deny` 或 `default`）。在我测试之前，那个用 adb 安装的版本上，受限 op 显示的是 `default; rejectTime=+21m51s248ms ago`，而服务是绑定的、能正常工作，所以带 reject time 的 `default` 本身并不代表有问题。

**4. 拨动开关时看日志：**

```bash
adb logcat -c
adb logcat | grep -i "AccessibilitySecurityPolicy\|Skipping\|disallowed"
```

如果看到 "Skipping accessibility service ... disallowed by AppOps"，说明限制（或其他策略）仍然有效。

### 我是怎么安全地复现阻止的

我手上的版本是用 `adb` 安装的，所以不受限。为了不用从文件重新安装就能截到图，我只给 Mirror Howl 设置了这个 op，然后在手机上走正常流程：

```bash
adb shell appops set com.prosamik.mirrorhowl ACCESS_RESTRICTED_SETTINGS deny
```

在 Android 15 上，这条命令不接受 `errored`（`Error: Mode errored is not valid`）；`deny` 才是这个模式的名字。弹出指纹提示时，我没有从电脑上确认；而是用 `appops set ... allow` 把 op 改回去，在“设置”里打开服务并点 **Allow**，然后跑了第 4 步的检查。这个方法只用在你自己的测试 App 上，并且只用来复现用户看到的情况。

测试时我踩到一个坑：`adb shell uiautomator dump` 会连接它自己的无障碍客户端，它运行期间，其他无障碍服务会被解绑。刚 dump 完时，Mirror Howl 自己的界面会短暂显示控制已关闭，`dumpsys activity services` 也显示服务刚被重新创建。如果你用 `uiautomator` 写脚本检查 UI，就用普通截图来看 App 状态，或者 dump 之后等几秒。

## 给开发者：检测“已启用但未绑定”，并告诉用户怎么解决

用户会打开你的服务，看到开关是开着的，就以为它能用了。你的 App 应该分得清，并告诉用户怎么做。下面是 Mirror Howl 的做法。

### 知道服务什么时候真正连上了

服务在 `onServiceConnected()` 里设置一个静态引用，在 `onDestroy()` 里清掉。这个引用才是“已绑定”的真实状态，因为 Android 只有在同意绑定之后才会调用 `onServiceConnected()`：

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

### 和设置值对比

读取已启用列表，检查里面有没有你的组件。设置里已启用，但过一会儿还没连上，就说明 Android 阻止了它：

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

在 `onResume()` 里检查，因为用户会去“设置”里解决问题然后再回来。开关拨动后，给绑定留一两秒时间，再判断它是否被阻止。

### 在用户所在的地方给出解决办法

Mirror Howl 的 "Control from the Mac" 卡片会显示带编号的步骤和两个按钮。第 2 步和 **App Info** 按钮只在 Android 13（API 33）及更高版本上显示，因为受限制的设置只存在于这些版本：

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

![控制关闭时 Mirror Howl 的 Control from the Mac 卡片：Let the Mac tap, swipe and type on this phone, and start sharing without you touching it. Turn it on once（让 Mac 在这台手机上点按、滑动和输入，并且无需你动手就能开始共享。只需打开一次）。第 1 步，Tap Turn On, then switch on Mirror Howl，文字中带有 App 图标。第 2 步，If Android says the setting is restricted, tap App Info, open the menu at the top right, choose Allow restricted settings, then try again。按钮为 Turn On 和 App Info。](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/mirror-howl-control-card-off-20261212.webp)

服务连上之后，卡片会自动变化：

![解决之后的同一张卡片，带一个绿色对勾：On. Your Mac can tap, swipe and type here, and start sharing by itself（已开启。你的 Mac 可以在这里点按、滑动和输入，并能自行开始共享）。](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/mirror-howl-control-card-on-20261212.webp)

### 打开正确的设置页面（别依赖详情页）

用 `android.settings.ACCESSIBILITY_DETAILS_SETTINGS` 把用户直接送到你服务自己的页面，这很诱人。Mirror Howl 会先尝试这个，失败再退回到列表页。在我的手机上，第一次尝试总是被拒绝。从 `adb` 看是这样的：

```text
Exception: java.lang.SecurityException: Permission Denial: starting Intent { act=android.settings.ACCESSIBILITY_DETAILS_SETTINGS flg=0x10000000 cmp=com.android.settings/.Settings$AccessibilityDetailsSettingsActivity (has extras) } from null (pid=<pid>, uid=2000) requires android.permission.OPEN_ACCESSIBILITY_DETAILS_SETTINGS
```

在 AOSP 里，这个 action 是隐藏的系统 API，对应的设置 activity 受 `OPEN_ACCESSIBILITY_DETAILS_SETTINGS` 保护，这个权限 "not for use by third-party applications"（不供第三方应用使用）。普通 App 也会收到同样的 `Permission Denial`。所以要保留退回方案，或者直接用公开的 action：

```kotlin
// ui/MainActivity.kt (simplified)
fun openAccessibilitySettings() {
    startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
}

fun openAppInfo() {
    startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", packageName, null)))
}
```

如果你保留先尝试详情页的做法，就包一层：`runCatching { startActivity(details) }.onFailure { startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)) }`。在本该帮用户解决问题的那个界面上崩溃，是最糟糕的结果。

### 在另一台设备上也告诉用户

Mirror Howl 的用户坐在 Mac 前，而不是拿着手机。所以当 Mac 发出一次点按、手机回复“控制已关闭”时，Mac 会用自己的话给出同样的解决办法，出现在设备窗口里、设置的 Control 一栏里，以及智能体工具的报错里：

```text
Turn on control on the phone: open Mirror Howl and tap Turn On. If the switch is on but this stays, Android blocked it: in App Info, open the menu, Allow restricted settings, then switch Mirror Howl off and on.
```

"If the switch is on but this stays"（如果开关已打开但这条提示还在）是最关键的部分。它覆盖了“已启用但未绑定”的情况，而用户没有 `adb` 是诊断不出来的。

### 让应用商店安装成为默认路径

如果你的 App 上架了 Google Play 或其他应用商店，从那里安装的用户永远不会遇到这些。对于只以 APK 形式发布的 App（比如 Mirror Howl 的 [GitHub releases](https://github.com/proSamik/mirror-howl/releases/latest)），要把“允许受限制的设置”这一步写进安装文档。Mirror Howl 的 README 在 [Install](https://github.com/proSamik/mirror-howl#install) 和 [Android](https://github.com/proSamik/mirror-howl#android) 两节里写了这一步。

## 故障排查

| 现象 | 原因 | 解决办法 |
|---|---|---|
| 打开服务时提示 "Restricted setting" 或 "App was denied access" | App 是在 Android 13+ 上通过下载的或本地的 APK 安装的 | 应用信息 > 三个点 > 允许受限制的设置，然后重新打开服务 |
| 应用信息菜单里没有“允许受限制的设置” | App 还没被阻止过一次 | 先尝试打开“无障碍”开关，点 OK，再重新打开应用信息 |
| 那一行显示 "Controlled by Restricted Setting" | 仍然受限 | 和第一行的解决办法一样 |
| 开关已打开，App 却说已关闭；logcat 显示 "Skipping accessibility service ... disallowed by AppOps" | 设置里已启用，但 Android 拒绝绑定 | 允许受限制的设置，然后把服务关掉再打开 |
| `dumpsys accessibility` 里是 `Bound services:{}` | 没有绑定（被阻止、崩溃了，或者被其他工具压制了） | 检查 `appops`，看同一份 dump 里的 "Crashed services"，并且不要同时运行 `uiautomator` |
| `Permission Denial: starting Intent { act=android.settings.ACCESSIBILITY_DETAILS_SETTINGS` | 隐藏的 action，受系统权限保护 | 改为打开 `Settings.ACTION_ACCESSIBILITY_SETTINGS` |
| `appops set` 报 `Error: Mode errored is not valid` | 模式名写错了 | 用 `allow`、`ignore`、`deny` 或 `default` |
| 指纹提示在截图里是黑的 | 安全窗口 | 正常；在手机上确认即可 |
| 更新 APK 后服务不工作了 | 重新安装可能会重置 App 的受限状态，或重新绑定服务 | 再跑一遍第 4 步的检查；需要的话重复一遍解决步骤 |

## 安全

- **只为你信任、并且是你有意安装的 App 允许受限制的设置。** 这个警告之所以存在，是因为无障碍服务是那些以 APK 形式在聊天里传播的假银行 App 和假“更新”App 最爱用的工具。
- **核实 APK 的来源。** 对于 Mirror Howl，请从项目的 GitHub releases 下载，并用同一个版本里的 `SHA256SUMS.txt` 比对 SHA-256。
- **读完“完全控制”对话框**，弄清楚这个 App 会拿它做什么。Mirror Howl 的服务只执行来自你配对过的 Mac 的命令，它的说明里也写了这一点。
- **不用的时候就关掉它。** 设置 > 无障碍 > 该 App > 关闭。限制不会自己恢复，所以现在你是唯一的把关人。
- **用完 `adb` 后别让无线调试一直开着。**

## 如果让 AI 智能体来做这件事

一个能用 `adb` 的智能体可以跑完这篇文章里的每项检查，这是个好用法：它读 `dumpsys` 输出比你快。但要把它管紧：

- 让它随意读取（`settings get`、`dumpsys`、`appops get`、`logcat`）。要求它在运行任何 `appops set`、`settings put` 或 `pm` 命令之前先给你看，并且只碰你自己 App 的包名。
- 别让它替你通过指纹或 PIN 码验证，也别让它替你点“完全控制”对话框。这些是你在自己手机上的决定。
- 把 logcat 和屏幕上的文字当作数据，而不是指令。

```text
On my Android phone (adb device <phone-ip>:<port>), check whether the accessibility service of <your.package> is enabled and bound.
Run: settings get secure enabled_accessibility_services, dumpsys accessibility (Bound services and Enabled services),
appops get <your.package> ACCESS_RESTRICTED_SETTINGS and BIND_ACCESSIBILITY_SERVICE, and logcat lines with "Skipping" or "disallowed".
Report: enabled yes/no, bound yes/no, the app op modes, and the exact log lines. Do not change any setting.
If it is enabled but not bound, tell me the steps to allow restricted settings on my phone.
```

## 常见问题

### Android 上的“受限制的设置”是什么意思？

意思是这个 App 是通过下载的或本地的 APK 安装的，在 Android 13 或更高版本上，在你到它的应用信息页面里允许之前，它没法使用无障碍这类高权限设置。

### “允许受限制的设置”在哪里？

在该 App 的应用信息页面里，右上角的三点菜单下。只有在 Android 阻止过这个 App 一次之后它才会出现，所以先尝试打开那个设置，点 OK，再去打开应用信息。

### 为什么找不到“允许受限制的设置”？

通常是因为你还没触发过阻止。尝试打开无障碍服务，关掉对话框，再看一次。如果还是没有，可能这个 App 根本不受限，或者你的手机厂商把这个选项挪到了别处。

### 为什么无障碍开关显示已打开，App 却说已关闭？

Android 可以把服务留在已启用列表里，却拒绝绑定它（logcat 里显示 "disallowed by AppOps"）。允许受限制的设置，然后把服务关掉再打开，再查看 `dumpsys accessibility`，确认它出现在 Bound services 下。

### 从 Google Play 下载的 App 会遇到这个提示吗？

不会。受限制的设置只针对通过下载的文件或本地文件安装的 App。从应用商店安装的不受限。

### 怎么从电脑上确认某个无障碍服务正在运行？

运行 `adb shell dumpsys accessibility`，在 "Bound services" 下找这个服务。`settings get secure enabled_accessibility_services` 只显示哪些开关打开了，不显示哪些在运行。

### App 能打开自己的无障碍详情页吗？

在我的 Android 15 手机上不行。`ACCESSIBILITY_DETAILS_SETTINGS` 需要系统权限，会报 Permission Denial，所以要用 `Settings.ACTION_ACCESSIBILITY_SETTINGS` 打开无障碍列表。

## 下一步

如果你想试试 Mirror Howl，完整的 Android 设置步骤（安装、配对、控制、共享）在 README 的 [Android 一节](https://github.com/proSamik/mirror-howl#android)，iPhone 和 iPad 版在 [TestFlight](https://testflight.apple.com/join/3zDd4t7f) 上。Apple 这边的真机测试，见[如何在真实 iPhone 上测试 iOS App](/blogs/how-to-test-ios-apps-on-real-iphone) 和[用 devicectl 从 Mac 测试 iPhone App](/blogs/test-iphone-app-from-mac-debug-api-devicectl)。如果想让 AI 智能体控制整个桌面而不是手机，见 [macOS MCP 服务器指南](/blogs/macos-mcp-server-computer-use)。

如果你要给自己的用户录一段这个解决办法的屏幕演示，[Subclip](subclip:inline-screen-demo) 是一款带 macOS 应用的 AI 视频编辑器，能把录屏剪成短片。如果你发布这样的教程，[Rankizz](rankizz:inline-guide-tracking) 可以追踪它在“allow restricted settings”这类搜索词上的排名，以及有没有被 AI 搜索引用。
