---
title: 如何修改应用的 Bundle ID 而不丢失用户设置（iOS、macOS、Android）
seoTitle: 如何修改 Bundle ID 而不丢失用户设置（iOS、macOS、Android）
description: 换了 Bundle ID 就等于换了一个新应用。这里讲 Mirror Howl 0.4.0 怎么保住 Mac 上的设置、在运行时找到 App Group，以及修复一个 Android applicationId 的 bug。
category: 开发者工具
publishedAt: 2026-12-12T10:43:00+05:30
updatedAt: 2026-12-12T10:43:00+05:30
order: 157
readTime: 15 min
primaryKeyword: ios 修改 bundle id
keywords: [ios 修改 bundle id, xcode 修改 bundle identifier, macos 修改 bundle id 保留设置, userdefaults 迁移 新 bundle id, app group 侧载 重签名, embedded.mobileprovision app group, android applicationid 和 namespace 区别, android 修改 applicationid, activity class does not exist, system extension 修改 bundle id]
related: [notarized-dmg-sideload-ipa-apk-github-release, best-ways-mirror-control-android-phone-from-mac, publish-ios-app-app-store-step-by-step, test-iphone-app-from-mac-debug-api-devicectl]
subclipBlurb: Subclip 是一款 AI 视频编辑器，macOS 版可以连接 MCP 服务器，很适合给用户录一段这样的更新演示。
rankizzBlurb: Rankizz 会追踪你的开发者教程在 Google 的排名，以及有没有被 AI 搜索引用，提供网页应用、REST API 和 MCP 服务器。
---

对操作系统来说，新的 Bundle ID 就是一个新应用。在 iOS 和 macOS 上，新 ID 有自己的偏好设置、自己的容器、自己的钥匙串访问权限和自己的隐私权限；在 Android 上，新的 `applicationId` 会装在旧应用旁边，而不是覆盖更新它，App Store Connect 和 Google Play 也会把它当成另一个产品。你不主动迁移，什么都带不过去。

2026 年 12 月，我把自己的两个开源应用从旧前缀迁走了：**Mirror Howl** 0.4.0（Mac、iPhone 和 iPad、Android）和 **Panda Stream** 1.2.0（iPad 和 Mac）。这篇文章讲我具体怎么做的。Mac 版保住了所有设置、已配对的设备，以及 AI 工具用的令牌。iPhone 和 iPad 版改成在运行时查找 App Group，顺带修好了侧载版本。Android 的改动带出了一个小 bug，值得了解一下：`applicationId` 和 `namespace` 的区别。所有代码都是真实的，来自这两个仓库。[Mirror Howl](/projects/mirror-howl)（[GitHub](https://github.com/proSamik/mirror-howl)）和 [Panda Stream](/projects/panda-stream)（[GitHub](https://github.com/proSamik/panda-stream)）的项目页集中放了截图、功能介绍和所有下载。

```app-card
mirror-howl
```

![Mac 上 Mirror Howl 的“设置”中的“设备”面板：已配对的 iPhone 以直连（点对点）方式连接，iPad 通过 Wi-Fi 路由器连接，还有两台 realme narzo N53 手机，一台未连接、一台通过 Wi-Fi 路由器连接，每台都有“忘记”按钮；下方是“配对新设备”、外观设为浅色、连接方式设为直连（推荐）。](https://cdn.prosamik.com/blogs/change-bundle-id-without-losing-settings-ios-macos-android/mirror-howl-mac-paired-devices-20261212.webp)

```app-card
panda-stream
```

![Mac 上浅色外观的 Panda Stream Sender 窗口：状态为正在推流到 iPad，本机（名称已打码），来源为内建显示器，已允许屏幕录制，一台受信任的 iPad 及其配对 ID 和“忘记”按钮，以及跟随系统、浅色、深色的外观切换。](https://cdn.prosamik.com/portfolio/projects/panda-stream/mac-sender.webp)

![示意图：Mirror Howl 0.4.0 换了新 Bundle ID 后迁移了哪些东西。上半部分是 Mac：旧应用 app.subclip.mirrorhowl.mac 带着已配对设备、MCP 令牌、Mac 身份和设置，经过 LegacyMigration copyOldDefaults（在读取任何设置之前只运行一次，保留已经设置过的键），进入新应用 com.prosamik.mirrorhowl.mac，设备和令牌不变；第二步 retireOldCamera 为旧的相机扩展发送停用请求。下半部分是 iPhone 和 iPad 在运行时查找 App Group：先看 Info.plist 里的 MirrorAppGroup group.prefix.mirrorhowl，再看重签名副本 embedded.mobileprovision 里的 application-groups，然后取第一个有容器的组，作为应用和扩展共用的 UserDefaults suite。](https://cdn.prosamik.com/blogs/change-bundle-id-without-losing-settings-ios-macos-android/bundle-id-migration-20261212.webp)

## 先说结论

1. **把前缀放在一个地方。** Mirror Howl 和 Panda Stream 的所有 ID 都由 `BUNDLE_ID_PREFIX`（一个 xcconfig 值）拼出来，所以改动只有一行，再加上后缀。
2. **macOS（非沙盒）：** 首次启动时，在任何代码读取 `UserDefaults` 之前，用 `CFPreferencesCopyKeyList` 和 `CFPreferencesCopyMultiple` 把旧的偏好设置域复制过来，只做一次，不覆盖新应用已有的键。再请 macOS 停用旧的系统扩展。
3. **iOS 和 iPadOS：** 旧应用的数据读不到，那是另一个沙盒。告诉用户重新配对或重新登录，然后删掉旧应用。App Group 改成运行时查找，不要写死。
4. **Android：** 改 `applicationId`，`namespace`（代码所在的包）保持不变；记住在 `am start` 里，相对类名（`.ui.MainActivity`）是相对 application ID 解析的。用户需要自己卸载旧应用。
5. **所有平台：** 隐私权限（屏幕录制、相机）、钥匙串条目和商店记录都留在旧 ID 上。在发布说明里讲清楚。

## 我的环境

| 项目 | 值 |
|---|---|
| 仓库 | `proSamik/mirror-howl`（tag v0.4.0）、`proSamik/panda-stream`（tag v1.2.0） |
| Mac | MacBook Air，macOS 27.2.1，Mirror Howl 0.4.0（build 9）覆盖安装在 0.3.3 上 |
| Android | realme narzo N53，Android 15，Mirror Howl 0.4.0（versionCode 4） |
| 工具 | Xcode 配 XcodeGen，Gradle 配 Android build tools 37，adb，`systemextensionsctl` |
| 占位符 | `<team-id>`、`<prefix>` |

## 每个应用改了什么

| Target | 之前 | 之后 |
|---|---|---|
| Mirror Howl Mac 版 | `app.subclip.mirrorhowl.mac` | `com.prosamik.mirrorhowl.mac` |
| Mirror Howl Camera（系统扩展） | `app.subclip.mirrorhowl.mac.camera` | `com.prosamik.mirrorhowl.mac.camera` |
| Mirror Howl iPhone 和 iPad 版 | `app.subclip.mirrorhowl` | `com.prosamik.mirrorhowl`（+ `.broadcast`、`.share`） |
| Mirror Howl App Group | `group.app.subclip.mirrorhowl` | `group.com.prosamik.mirrorhowl` |
| Mirror Howl Android 版 | `io.github.prosamik.mirrorhowl` | `com.prosamik.mirrorhowl` |
| Panda Stream iPad 版 | `app.subclip.PandaStream` | `com.prosamik.pandastream` |
| Panda Stream Sender Mac 版 | `app.subclip.PandaStream`（和 iPad 应用共用） | `com.prosamik.pandastream.sender` |

两个项目的前缀都放在 `Config/Signing.local.xcconfig` 里（被 git 忽略，仓库里提交的是示例文件），这样贡献者可以用自己的前缀构建。Mirror Howl 的 `project.yml`（XcodeGen）所有 ID 都从它拼出来：

```yaml
# project.yml (Mirror Howl), trimmed
PRODUCT_BUNDLE_IDENTIFIER: $(BUNDLE_ID_PREFIX).mirrorhowl            # iPhone and iPad app
MirrorAppGroup: group.$(BUNDLE_ID_PREFIX).mirrorhowl                 # Info.plist key, read at run time
PRODUCT_BUNDLE_IDENTIFIER: $(BUNDLE_ID_PREFIX).mirrorhowl.broadcast  # screen broadcast extension
PRODUCT_BUNDLE_IDENTIFIER: $(BUNDLE_ID_PREFIX).mirrorhowl.mac.camera # camera system extension
PRODUCT_NAME: $(PRODUCT_BUNDLE_IDENTIFIER)                           # macOS finds a system extension by this name
PRODUCT_BUNDLE_IDENTIFIER: $(BUNDLE_ID_PREFIX).mirrorhowl.mac        # Mac app
```

Panda Stream 的改动真的只有一行，在提交 `e1f16d8` 里：

```diff
-BUNDLE_ID_PREFIX = app.subclip
+BUNDLE_ID_PREFIX = com.prosamik
```

再加上 Xcode 项目里的后缀（`.PandaStream` 改成 `.pandastream`，Mac 应用单独用 `.pandastream.sender`）。

## macOS：把旧的偏好设置域复制一次

非沙盒的 Mac 应用可以用 Core Foundation 读取别的应用的偏好设置。Mirror Howl 的 Mac 版把已配对设备、Mac 的身份、MCP 令牌和所有设置都存在 `UserDefaults` 里，所以只要把旧域复制过来，用户就会觉得这只是一次普通更新。下面是 `Apps/MirrorHowlMac/LegacyMigration.swift`（提交 `908c0b0`），有删减：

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

有三个细节很关键：

- **最先运行。** 提交 `147cde8` 在应用的初始化方法里调用它，早于第一次读取 `UserDefaults`，也早于创建应用的 model。如果有代码先读了，就会缓存默认值再写回去。
- **只运行一次。** `doneKey` 记录了从哪个域复制的（什么都没有时记空字符串），这样用户之后改的设置永远不会被旧值覆盖。
- **从不覆盖。** `where defaults.object(forKey: key) == nil` 会保留新应用已有的值，照顾那些在更新前就试过新版本的人。

在我的 Mac 上，把 0.4.0 覆盖安装到 0.3.3 之后：

```bash
defaults read com.prosamik.mirrorhowl.mac migratedFromLegacyBundleID
```

```text
app.subclip.mirrorhowl.mac
```

已配对的 iPhone 和 iPad 都还在列表里，Claude Code 到 `127.0.0.1:48300` 的 MCP 连接也照常工作，因为令牌一起迁过来了。

**如果你的 Mac 应用是沙盒应用**，就没法这样读别的应用的偏好设置。可以给旧应用发最后一个更新，把设置导出到共享的 App Group 或新应用能读的文件里，或者让用户手动导出再导入。

### 迁不过去的部分：系统扩展

macOS 的系统扩展按 Bundle ID 识别，而且只有安装它的那个应用能移除它。Mirror Howl 的相机扩展从 `app.subclip.mirrorhowl.mac.camera` 换成了 `com.prosamik.mirrorhowl.mac.camera`，所以更新之后，在旧扩展消失之前，macOS 里会有两个都叫“Mirror Howl Camera”的相机。新应用会请求一次（提交 `3edb70e`，只在从 `/Applications` 运行时）：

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

macOS 可能会拒绝，因为这个扩展属于另一个应用。所以 README 的 [Install](https://github.com/proSamik/mirror-howl#install) 部分会告诉用户，更新前先在旧应用的“设置”里的“Mac 相机”中点 **Uninstall**（卸载）。下面是一台装过很多个版本的 Mac 上的扩展列表（team ID 已替换）：

```bash
systemextensionsctl list | grep -i camera
```

```text
*	*	<team-id>	com.prosamik.mirrorhowl.mac.camera (0.4.0/9)	Mirror Howl Camera	[activated enabled]
		<team-id>	app.subclip.mirrorhowl.mac.camera (0.3.2/7)	Mirror Howl Camera	[terminated waiting to uninstall on reboot]
		<team-id>	app.subclip.mirrorhowl.mac.camera (0.3.3/8)	Mirror Howl Camera	[terminated waiting to uninstall on reboot]
		<team-id>	app.subclip.devicemirroring.MirrorMac.Camera (0.1.0/4)	Device Mirroring Camera	[terminated waiting to uninstall on reboot]
```

旧的那些已经停用，下次重启就会消失。（实际列表里有十一行旧记录，包括这个项目最早的名字“Device Mirroring”。）

## iPhone 和 iPad：在运行时查找 App Group

iOS 应用读不到别的应用的容器，所以没有复制这一步：新版 Mirror Howl 作为新应用安装，用户配对一次，再删掉旧的。我真正改的是应用和扩展查找共享存储的方式。

Mirror Howl 有三个共享数据的 target：应用本身、屏幕广播扩展和共享扩展。它们通过 App Group 共享配对令牌。旧代码从 Info.plist（`MirrorAppGroup`）读取组 ID，这在侧载版本里会出问题：AltStore 和 Sideloadly 会用你的 Apple ID 重新签名，给应用、扩展和 App Group 都换上**新的 ID**，而 Info.plist 并不知道这些。结果屏幕共享读不到配对信息。

修复方法（提交 `17295a7`，`Apps/MirrorHowlShared/SharedSettings.swift`）是先试 Info.plist，再试应用实际签名时带的那些组，用第一个 iOS 为它分配了容器的组：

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

为什么可行：

- `embedded.mobileprovision` 是一个签过名的 CMS 数据块，里面是普通的 XML 属性列表，所以从 `<?xml` 截到 `</plist>` 就能读出来，不需要 CMS 解析器。
- 每个重签名的副本都带着侧载工具生成的描述文件，里面有它注册的组。每个 target（应用和扩展）读自己的描述文件，最后都落到同一个组上。
- 对于应用没有权限的组，`containerURL(forSecurityApplicationGroupIdentifier:)` 会返回 nil，所以过时的 Info.plist 值会被安全跳过。
- App Store 和 TestFlight 版本没有 `embedded.mobileprovision`，所以照旧使用 Info.plist。

README 里写着“tested with a re-signed copy using a different App Group”（已用使用不同 App Group 的重签名副本测试）。应用和扩展之间的 Darwin 通知也用同一个组作为前缀，所以也会跟着变。

对于发布用的 IPA，构建脚本会给应用和扩展做 ad hoc 签名，并且**带上** App Group 权限，这样侧载工具就知道这些 target 共用一个组（见[如何在一个 GitHub release 里发布公证过的 DMG、侧载 IPA 和 APK](/blogs/notarized-dmg-sideload-ipa-apk-github-release)）：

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

## Android：applicationId 改了，namespace 没改

![示意图：Android 的 applicationId 改了，namespace 没改。build.gradle.kts 里 namespace 是 io.github.prosamik.mirrorhowl，applicationId 是 com.prosamik.mirrorhowl。applicationId 成为手机上的包名，用于安装、更新和卸载；namespace 是代码和 R 类所在的位置，所以 activity 是 io.github.prosamik.mirrorhowl.ui.MainActivity。用 $PACKAGE/.ui.MainActivity 执行 am start 会解析成 com.prosamik.mirrorhowl.ui.MainActivity，这个类不存在；用完整类名 io.github.prosamik.mirrorhowl.ui.MainActivity 执行 am start 才行，这就是提交 77001f5 里的修复。](https://cdn.prosamik.com/blogs/change-bundle-id-without-losing-settings-ios-macos-android/android-applicationid-namespace-20261212.webp)

Android 有两个长得很像的名字。Google 的 [Configure the app module](https://developer.android.com/build/configure-app-module) 页面是这样说的：application ID“在设备上和 Google Play 商店中唯一标识你的应用”，而 namespace“用作生成的 R 和 BuildConfig 类的 Kotlin 或 Java 包名”。它还警告：“应用发布之后，就不应该再修改 application ID”，因为商店会把它当成另一个应用。

Mirror Howl 的 Android 版不在 Google Play 上（以 APK 形式在 GitHub 上发布），所以改 ID 是可以接受的，代价是用户要装新应用、卸载旧应用。提交 `6d6975b` 只改了 ID 和版本号：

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

保留 `namespace` 意味着不用移动任何 Kotlin 文件，也不用改 import。构建出的 APK 证实了这种拆分：包名是新 ID，activity 还是旧包名：

```bash
aapt2 dump badging Mirror-Howl-0.4.0.apk | grep -E "^package|launchable-activity"
```

```text
package: name='com.prosamik.mirrorhowl' versionCode='4' versionName='0.4.0' platformBuildVersionName='17' platformBuildVersionCode='37' compileSdkVersion='37' compileSdkVersionCodename='17'
launchable-activity: name='io.github.prosamik.mirrorhowl.ui.MainActivity'  label='' icon=''
```

### bug：相对的 activity 名

`scripts/install-android.sh` 负责构建、安装并打开应用。提交 `4a712b8` 更新了里面的包名，但启动那一行还在用相对类名：

```bash
PACKAGE="com.prosamik.mirrorhowl"
"$ADB" -s "$DEVICE" shell am start -n "$PACKAGE/.ui.MainActivity" >/dev/null
```

在 `am start -n` 里，以 `.` 开头的类名是相对包名解析的，而包名现在是 application ID，所以 Android 会去找 `com.prosamik.mirrorhowl.ui.MainActivity`。这个类不存在。在手机上：

```bash
adb shell am start -n com.prosamik.mirrorhowl/.ui.MainActivity
```

```text
Starting: Intent { cmp=com.prosamik.mirrorhowl/.ui.MainActivity }
Error type 3
Error: Activity class {com.prosamik.mirrorhowl/com.prosamik.mirrorhowl.ui.MainActivity} does not exist.
```

脚本把输出丢进了 `/dev/null`，所以安装看起来一切正常，只是应用没打开。提交 `77001f5` 改用完整类名：

```diff
-"$ADB" -s "$DEVICE" shell am start -n "$PACKAGE/.ui.MainActivity" >/dev/null
+"$ADB" -s "$DEVICE" shell am start -n "$PACKAGE/io.github.prosamik.mirrorhowl.ui.MainActivity" >/dev/null
```

更稳妥的做法是直接问 Android 启动器 activity 是哪个，不要写死：

```bash
adb shell cmd package resolve-activity --brief -a android.intent.action.MAIN -c android.intent.category.LAUNCHER com.prosamik.mirrorhowl
```

```text
priority=0 preferredOrder=0 match=0x108000 specificIndex=-1 isDefault=false
com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.ui.MainActivity
```

在 `AndroidManifest.xml` 里，`.ui.MainActivity` 这样的相对名是相对 **namespace** 解析的，所以 manifest 没问题。只有那些用包名的外部工具（adb、指定了明确组件的深层链接、其他应用发出的 intent）才需要完整类名。

**为什么 Android 用户必须卸载旧应用：** application ID 不同就是不同的应用，所以新 APK 会装在旧应用旁边，既不能更新它，也读不到它的数据。

## Panda Stream：迁不了，就直说

Panda Stream 1.2.0 改了两个应用的 ID，而且有意没做任何迁移：

- **iPad：** 推流密钥、设备的身份密钥和受信任设备都存在钥匙串里（`StudioSecurity/SecureStore.swift` 中的 `KeychainStore`）。钥匙串条目属于应用的访问组，访问组由 team 和 Bundle ID 决定，所以新应用看不到它们。
- **Mac：** Panda Stream Sender 需要屏幕录制权限，macOS 是按应用授予的。换了新 ID 就要重新请求。
- **YouTube 登录：** iOS 的 Google OAuth 客户端绑定了 Bundle ID，所以 1.2.0 把登录改成使用用户自己为所运行的 Bundle ID 创建的客户端。

所以 README 的 [Download](https://github.com/proSamik/panda-stream#download) 部分直接写明：“从 1.2.0 开始，两个应用换了新的 Bundle ID（iPad 上是 `com.prosamik.pandastream`，Mac 上是 `com.prosamik.pandastream.sender`），所以会作为新应用安装。请重新允许屏幕录制，重新把 iPad 和 Mac 配对一次，重新输入推流密钥，然后删除旧版本。”清楚的升级步骤，好过只能用一半的迁移。项目页在 [/projects/panda-stream](/projects/panda-stream)。

## 修改 Bundle ID 的检查清单

1. **盘点所有以 ID 为键的东西：** 偏好设置、容器、App Group、钥匙串访问组、iCloud 容器、推送主题、URL scheme 和通用链接、系统扩展、隐私权限、OAuth 客户端、商店记录、崩溃统计和分析项目。
2. **把前缀放进一个变量**，所有 target 和组都从它派生。
3. **Mac，非沙盒：** 最先执行，把旧偏好设置域复制一次，不覆盖已有值。记录复制了多少个键。
4. **Mac 系统扩展：** 请求停用旧扩展，并告诉用户先在旧应用里卸载它们。
5. **iOS：** 在运行时解析 App Group；做好用户重新配对或重新登录的准备；可以考虑给旧应用发最后一个更新，提醒用户迁移。
6. **Android：** 改 `applicationId`，保留 `namespace`，在脚本里 grep 一下 `/.` 形式的 activity 名，并增加 `versionCode`。
7. **升版本号**（Mirror Howl 从 0.3.3 升到 0.4.0，Panda Stream 从 1.1.1 升到 1.2.0），在发布说明和 README 里写清升级步骤。

## 故障排查

| 错误或现象 | 原因 | 解决方法 |
|---|---|---|
| `Error: Activity class {com.prosamik.mirrorhowl/com.prosamik.mirrorhowl.ui.MainActivity} does not exist.` | 相对类名按新的 application ID 解析了 | 用完整类名，或者用 `cmd package resolve-activity` |
| Android 安装脚本执行成功，但应用没打开 | `am start` 的错误被丢进了 `/dev/null` | 不要屏蔽输出，检查退出时的输出 |
| 更新后出现两个“Mirror Howl Camera”设备 | 旧应用的系统扩展还装着 | 在旧应用里卸载，再从新应用安装 |
| `systemextensionsctl list` 里出现 `[terminated waiting to uninstall on reboot]` | 旧版本扩展已经停用 | 重启 Mac |
| 侧载 IPA 的屏幕共享读不到配对信息 | 写死的 App Group ID 被重签名工具改掉了 | 在运行时从 `embedded.mobileprovision` 解析组 |

## 如果让 AI 智能体来做这件事

智能体很擅长在整个项目里重命名标识符，却很不擅长发现重命名在项目之外弄坏了什么。让它去检查：

- 让它列出 ID 出现的每一个地方（在代码、脚本、文档、CI 里跑 `grep -rn "old.prefix"`），不只是 Xcode 项目。
- 让它在真机上跑安装脚本并读输出，不要让它屏蔽错误。
- 绝不让它提交签名文件、描述文件或 `Signing.local.xcconfig` 里的值。team ID 和密钥不要出现在对话里。

```text
We are changing the bundle ID prefix from <old-prefix> to <new-prefix>.
1. List every file and line that contains <old-prefix> (code, project files, scripts, docs, CI), grouped by platform.
2. For Android, show applicationId and namespace and every `am start` or component name in scripts.
3. Propose the changes, but do not edit signing files, profiles or local xcconfig files.
4. Write the user-facing upgrade steps: what carries over and what users must redo.
```

## 常见问题

### 已经上架 App Store 的应用能改 Bundle ID 吗？

同一个应用记录不行。在 App Store Connect 里，Bundle ID 不同就是另一个应用，用户得单独安装。在首次上架之前，或者对于不通过商店分发的应用，改 ID 才说得通。

### 改了 Bundle ID，用户的设置会丢吗？

会，除非你做迁移。非沙盒的 Mac 应用可以在首次启动时复制旧的偏好设置域。iOS 应用读不到旧应用的数据，所以要做好用户重新登录或重新配对的准备。

### Android 的 applicationId 和 namespace 有什么区别？

application ID 在设备上和 Google Play 里标识这个应用。namespace 是你的代码以及生成的 R 和 BuildConfig 类所在的包。可以只改 ID、保留 namespace，Mirror Howl 就是这么做的。

### 改了 applicationId 之后，am start 为什么提示“Activity class does not exist”？

以点开头的类名是相对 application ID 解析的。如果代码还在旧包里，就传完整类名，或者用 `cmd package resolve-activity` 让 Android 告诉你启动器 activity。

### App Group 变了，侧载的 iOS 应用怎么继续正常工作？

在运行时从应用的 `embedded.mobileprovision` 里读取 App Group，用第一个有容器的组，不要用 Info.plist 里写死的 ID。

### 改 Bundle ID 需要升版本号吗？

系统不要求，但用户和你的发布说明需要。把它当成破坏性变更，用一个新的次版本号或主版本号。

## 下一步

完整的升级说明在 Mirror Howl 的 [Install](https://github.com/proSamik/mirror-howl#install) 部分和 Panda Stream 的 [Download](https://github.com/proSamik/panda-stream#download) 部分，代码在 [Mirror Howl 仓库](https://github.com/proSamik/mirror-howl)里。发布这一侧（签名、公证、侧载 IPA 和 APK）见[如何在一个 GitHub release 里发布公证过的 DMG、侧载 IPA 和 APK](/blogs/notarized-dmg-sideload-ipa-apk-github-release)。如果要上架 App Store，可以看[如何在 App Store 上发布 iOS 应用](/blogs/publish-ios-app-app-store-step-by-step)。

如果你要给用户录一段更新演示，[Subclip](subclip:inline-update-walkthrough) 是一款 AI 视频编辑器，macOS 版能把录屏剪成一段短视频。如果你也写这样的开发者教程，[Rankizz](rankizz:inline-guide-tracking) 会追踪它们在“change bundle id ios”这类搜索里的排名，以及有没有被 AI 搜索引用。
