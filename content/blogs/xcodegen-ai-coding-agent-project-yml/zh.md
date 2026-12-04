---
title: 如何让 AI 编程助手用 XcodeGen 管理 iOS 项目（project.yml、DEBUG 标志、启动参数与签名）
seoTitle: AI 编程助手如何用 XcodeGen：project.yml 与签名
description: 让 Claude Code 或 Codex 改 iOS 应用：用 XcodeGen 管理 project.yml、补上缺失的 DEBUG 标志，配置 entitlements、启动参数，并用 API key 完成签名。
category: Apple App Store
publishedAt: 2026-12-01T02:13:54+05:30
updatedAt: 2026-12-01T02:13:54+05:30
order: 100
readTime: 13 min
primaryKeyword: xcodegen 教程
keywords: [xcodegen debug 标志, xcodegen project.yml 示例, swift_active_compilation_conditions xcodegen, xcodegen entitlements, xcodegen swift package, xcodebuild allowprovisioningupdates api key, claude code ios 开发, codex xcode 项目, xcodegen cannot find in scope, xcodebuild generic platform ios]
related: [test-iphone-app-from-mac-debug-api-devicectl, sign-in-with-apple-better-auth-ios-web, launch-ios-app-app-store-connect-api-agent, build-video-editor-app-iphone-swiftui]
subclipBlurb: Subclip 的 iPhone 版 AI Video Editor 全部由一份 project.yml 生成，所以 Claude Code 添加文件、依赖包和 capability 时，完全不用手动改 Xcode 项目。
rankizzBlurb: Rankizz 帮你追踪 iOS 和 Xcode 教程在 Google 的排名，以及是否被 AI 搜索引用，提供网页端、REST API 和 MCP 服务器。
---

AI 编程助手擅长改文本，却不擅长改 `project.pbxproj`。XcodeGen 正好解决这个问题：整个 Xcode 项目由一份很短的 `project.yml` 生成，助手只需要改 YAML 和 Swift 文件，运行 `xcodegen generate`，再在终端里构建。读完这篇文章，你会得到一份可用的 SwiftUI 应用 `project.yml`，涵盖 Swift 包、文件夹资源、entitlements 和 Info.plist 键;还会知道 XcodeGen 不会替你加的那个 Debug 设置，以及在 Xcode 没登录任何账号时，如何用 App Store Connect API key 自动签名构建。

这套配置来自 Subclip 的 AI Video Editor，Claude Code 用三天时间做完了它。下面的每个报错都是那次构建里真实出现的。ID 和 bundle 名称均为占位符。

![示意图：project.yml（targets、packages、entitlements、Info.plist，以及 Debug 下的 SWIFT_ACTIVE_COMPILATION_CONDITIONS 设置）交给 xcodegen generate，每次新增文件或修改 YAML 后都要运行，它会写出 .xcodeproj，这是生成产物，从不手动编辑。xcodebuild 针对 generic/platform=iOS 构建，使用独立的 derived data 路径、-allowProvisioningUpdates 和 App Store Connect API key;devicectl 负责安装，并通过双破折号之后的参数启动应用。助手只编辑 Swift 源码和 project.yml;新增文件后必须重新生成，否则构建会报“cannot find X in scope”。](https://cdn.prosamik.com/blogs/xcodegen-ai-coding-agent-project-yml/xcodegen-loop-diagram-20261201.webp)

## 为什么 XcodeGen 适合交给 AI 助手

- **项目可读。** 真实应用的 `project.yml` 只有 84 行。助手能读完整份文件，你审查它的改动时也能一眼看全。
- **改动是可审查的 diff。** 添加一个 capability 只要三行 YAML，而不是 `.pbxproj` 里一大段生成的 ID。
- **项目文件不再产生合并噪音。** 两个助手同时添加文件，不会为同一个项目文件冲突，各自重新生成就行。
- **一条命令就能恢复。** Xcode 项目要是进了奇怪的状态，重新生成一遍即可。

代价是 Xcode 的界面不再是唯一的事实来源。你在 Xcode 编辑器里改的设置，会在下次 `xcodegen generate` 时丢失。要告诉助手，也提醒自己：只改 `project.yml`。

## 快速回答

1. 运行 `brew install xcodegen`，写好 `project.yml`（示例见第 1 步），运行 `xcodegen generate`。
2. 检查 `xcodegen generate` 有没有输出 `No "debug config" settings found`。如果有，就在 Debug 配置下自己加上 `SWIFT_ACTIVE_COMPILATION_CONDITIONS: DEBUG`，否则 `#if DEBUG` 里的代码不会被编译进去。
3. entitlements 和 Info.plist 的键写进 `project.yml`（`entitlements.properties`、`info.properties`）。
4. 每新增一个 Swift 文件就重新生成，然后用 `xcodebuild -destination 'generic/platform=iOS' -derivedDataPath <dir> -allowProvisioningUpdates` 构建。如果这台 Mac 的 Xcode 里没有 Apple 账号，再加上 `-authenticationKeyPath`、`-authenticationKeyID` 和 `-authenticationKeyIssuerID`。
5. 在 `#if DEBUG` 里从启动参数读取测试钩子，用 `devicectl ... -- -flag 1` 传入。

## 我的运行环境

| 项目 | 内容 |
|---|---|
| XcodeGen | 2.44.1，`/usr/local/bin` 里的独立二进制文件（这点很关键，见第 2 步） |
| Xcode | 27.2，大部分工作只用命令行构建 |
| 应用 | SwiftUI、Swift 6、iOS 18 及以上、iPhone 和 iPad |
| 依赖包 | 一个本地 Swift 包，外加四个远程包（认证、统计、ZIP、内购） |
| 助手 | 终端里的 Claude Code |
| 占位符 | `app.example`、`MyApp`、`<team-id>`、`<asc-key-id>`、`<issuer-id>`、`<device-id>` |

## 第 1 步：写 project.yml

这是真实文件的精简版，包含一个应用通常会用到的各个部分：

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

然后运行：

```bash
xcodegen generate
```

几秒内会看到 `Created project at .../MyApp.xcodeproj`，后面不应该再有 `No "... config" settings found` 这样的行（见第 2 步）。XcodeGen 会根据 YAML 写出 `.xcodeproj`、`Info.plist` 和 `.entitlements` 文件，所以这三个都当作生成产物。为了方便，我仍然把生成的项目提交到 git（`.gitignore` 里有注释说明），但没有人会手动编辑它。

有几个选择值得解释一下：

- **Web 资源用 `type: folder`。** 应用内置了一个带多层目录的 Web 渲染器。作为文件夹引用，它会保留原有路径；如果当作普通源文件，所有文件都会被打平到 bundle 根目录。
- **iPad 的方向。** 设置 `TARGETED_DEVICE_FAMILY: "1,2"` 后，iPad 版必须声明全部四个方向，否则上传 App Store 会被拒。iPhone 可以只保留竖屏。
- **权限说明文案也写在这里。** 相机、麦克风、相册、语音识别和本地网络的文案都在 `info.properties` 里，审核时在一个地方就能看完所有权限提示。

## 第 2 步：让 DEBUG 真正生效

这是这次构建里最让我困惑的 bug。我的 Debug 构建本该在导出时跳过登录检查，代码是这样的：

```swift
#if DEBUG
if ProcessInfo.processInfo.arguments.contains("-testSignedIn") { return true }
#endif
```

结果它从来没生效过。导出接口一直返回“导出需要用户在手机上登录”。原因是：生成的 Debug 配置里没有定义 `DEBUG` 编译条件，所以每一个 `#if DEBUG` 代码块都被悄悄排除在构建之外。

正常情况下，XcodeGen 会从内置的设置预设里添加 `DEBUG`（以及其他常见的 Debug 默认值），这些预设放在二进制文件旁边的 `share/xcodegen` 文件夹里。我的 `xcodegen` 是直接复制到 `/usr/local/bin` 的独立二进制文件，没有带上这个文件夹，所以找不到预设。它其实有提示，只是输出很容易被一眼扫过去：

```text
Created project at .../MyApp.xcodeproj
No "base" settings found
No "debug config" settings found
No "release config" settings found
No "iOS" settings found
```

写这篇文章时我验证过：用那个二进制文件生成一份最小的 `project.yml`，输出里一条 `SWIFT_ACTIVE_COMPILATION_CONDITIONS` 都没有。干净的修复办法是用 Homebrew 重装 XcodeGen，它会连预设一起装上。显式设置这个条件则适用于任何安装方式，我的应用就是这么做的：

```yaml
    settings:
      configs:
        Debug:
          SWIFT_ACTIVE_COMPILATION_CONDITIONS: DEBUG
```

验证的办法是构建 Debug 版本，然后调用一个只存在于 `#if DEBUG` 里的东西。在我的应用里是一个截图接口，如果返回 `not found`，说明标志没设上。基于这些接口搭的真机测试环境，见[用调试 API 和 devicectl 从 Mac 测试 iPhone 应用](/blogs/test-iphone-app-from-mac-debug-api-devicectl)。

## 第 3 步：每新增文件都重新生成

XcodeGen 在生成时扫描 `Sources/`。之后才创建的文件，构建根本看不到：

```text
/.../Sources/UI/EditorView.swift:125:25: error: cannot find 'CanvasOverlay' in scope
** BUILD FAILED **
```

`CanvasOverlay.swift` 明明在磁盘上，只是还没进项目。运行 `xcodegen generate`，再构建一次就好。把这条写进助手的指令里当作规则，因为这个报错看起来像代码 bug，不写的话助手会去“修”调用处：

```text
After creating, renaming or deleting any Swift file, or editing project.yml,
run `xcodegen generate` before building. Never edit the .xcodeproj directly.
```

## 第 4 步：在固定的位置从终端构建

针对任意 iOS 设备构建，用自己指定的 derived data 目录，只保留有用的几行：

```bash
xcodegen generate
xcodebuild -project MyApp.xcodeproj -scheme MyApp -configuration Debug \
  -destination 'generic/platform=iOS' -derivedDataPath build/dd \
  -allowProvisioningUpdates build 2>&1 | grep -E "error:|BUILD (SUCCEEDED|FAILED)" | sort -u
```

- **`generic/platform=iOS`** 面向真机编译，不需要连接某一台具体的手机，很适合只做编译检查。
- **`-derivedDataPath`** 让 `.app` 出现在你知道的路径（`build/dd/Build/Products/Debug-iphoneos/MyApp.app`），安装命令就不依赖 Xcode 带哈希的目录。项目搬到新文件夹后，构建输出进了全新的 derived data 目录，旧的构建产物也就混不进来。
- **grep** 把几百行构建日志挡在助手的上下文之外。助手只需要错误信息和最终结果。

如果编辑器里显示 `No such module` 之类的错误，而终端构建成功，那是 Xcode 的索引问题，不是构建问题。依赖包解析完成后就会消失。以 `BUILD SUCCEEDED` 为准。

## 第 5 步：留意与 SwiftUI 的命名冲突

生成的项目不会改变 Swift 的规则，但助手添加类型的速度很快。我的应用有一个自己的 `TimelineView`（编辑器时间线）。后来助手为了做动画用了 SwiftUI 的 `TimelineView(.animation)`，编译器却选中了应用自己的类型：

```text
error: missing argument label 'model:' in call
error: missing arguments for parameters 'pps', 'onSelect', 'onAnnotation' in call
```

修复办法是加上模块前缀：

```swift
SwiftUI.TimelineView(.animation) { context in
    // ...
}
```

更好的做法是，别用 SwiftUI 的视图名（`TimelineView`、`Canvas`、`Layout`）给自己的类型命名，因为助手每写一个新页面都可能撞上同样的冲突。

## 第 6 步：在 YAML 里加 capability，再用 API key 签名

添加 Sign in with Apple 只需要在 `entitlements.properties` 下加三行。可接下来的构建失败了：

```text
error: No Accounts: Add a new account in Accounts settings.
error: Provisioning profile "iOS Team Provisioning Profile: *" doesn't include the com.apple.developer.applesignin entitlement.
```

这台 Mac 的 **Xcode、Settings、Accounts** 里没有 Apple 账号，所以 Xcode 退回到通配符团队描述文件，而通配符描述文件带不了 Sign in with Apple。我没有去登录 Xcode，而是让 `xcodebuild` 用我上传时一直在用的 App Store Connect API key 来认证：

```bash
xcodebuild -project MyApp.xcodeproj -scheme MyApp -configuration Debug \
  -destination 'generic/platform=iOS' -derivedDataPath build/dd -allowProvisioningUpdates \
  -authenticationKeyPath ~/.appstoreconnect/private_keys/AuthKey_<asc-key-id>.p8 \
  -authenticationKeyID <asc-key-id> -authenticationKeyIssuerID <issuer-id> build
```

你会看到 `BUILD SUCCEEDED`，Xcode 会创建一个带该 capability 的专属描述文件。之后这个会话里的每次构建都用同样的三个参数，我把它们放在一个 shell 变量里，助手不用反复输入。Sign in with Apple 这部分（App ID、密钥、服务器）见[在同一个 Better Auth 服务器上配置 Sign in with Apple](/blogs/sign-in-with-apple-better-auth-ios-web)，创建 API key 的方法见[用 API 自动化 App Store Connect](/blogs/launch-ios-app-app-store-connect-api-agent)。

`.p8` 文件要放在仓库之外（我的在 `~/.appstoreconnect/private_keys/`），并在 `.gitignore` 里忽略 `*.p8`、`*.p12` 和 `*.mobileprovision`。只把密钥的路径告诉助手，不要把密钥内容贴进对话。

## 第 7 步：用启动参数做测试钩子

测试状态应该放在启动参数里，它只在这一次启动中存在，也不会随应用发布。在 `#if DEBUG` 里读取：

```swift
#if DEBUG
// "-skipOnboarding 1" also appears in UserDefaults' argument domain for this launch only.
if UserDefaults.standard.bool(forKey: "skipOnboarding") { onboarded = true }
#endif
```

在终端里用 `--` 之后的部分传入：

```bash
xcrun devicectl device install app --device <device-id> build/dd/Build/Products/Debug-iphoneos/MyApp.app
xcrun devicectl device process launch --device <device-id> --terminate-existing \
  app.example.myapp -- -skipOnboarding 1 -testSignedIn 1
```

没有 `--` 的话，devicectl 会把 `-skipOnboarding` 当成自己的选项，然后报错。用 Xcode 的话，同样的参数可以填在 scheme 里。XcodeGen 也能生成 scheme 参数，不过我还是放在命令行上，让助手按每次测试自己设置。

## 第 8 步：把整个流程放进一个脚本

助手把同样的四条命令跑了几十遍。写成脚本后，整个流程只要一行，失败也一目了然：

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

`ASC_KEY_FLAGS` 和 `TEST_DEVICE` 设置在你的 shell 配置文件里，不要放进仓库。

## 一开始踩过的坑

| 现象 | 原因 | 解决办法 |
|---|---|---|
| `#if DEBUG` 钩子没有作用，Debug 导出仍然要求登录 | XcodeGen 找不到设置预设，Debug 配置里没有 `DEBUG` 条件 | 在 `configs: Debug` 下加 `SWIFT_ACTIVE_COMPILATION_CONDITIONS: DEBUG`，或带预设重装 XcodeGen |
| 文件明明存在，却报 `cannot find 'CanvasOverlay' in scope` | 新文件创建后没有重新生成项目 | 每新增文件就运行 `xcodegen generate` |
| `TimelineView(.animation)` 报 `missing argument label 'model:' in call` | 应用自己的 `TimelineView` 遮住了 SwiftUI 的 | 写成 `SwiftUI.TimelineView`，或给自己的类型改名 |
| `No Accounts` 和 `Provisioning profile "iOS Team Provisioning Profile: *" doesn't include the com.apple.developer.applesignin entitlement` | Xcode 里没有 Apple 账号，所以没有应用专属描述文件 | 用 `-allowProvisioningUpdates` 搭配 App Store Connect API key |
| 上传 iPad 版会被拒 | 通用应用，但 iPad 只声明了竖屏 | 补全 `UISupportedInterfaceOrientations~ipad` 的四个方向 |
| 编辑器显示 `No such module`，终端构建却成功 | Xcode 的索引还没解析完依赖包 | 不用管，以构建结果为准 |

## 故障排查

| 现象 | 原因 | 解决办法 |
|---|---|---|
| `xcodegen generate` 输出 `No "debug config" settings found` | 二进制文件旁边没有设置预设 | 用 Homebrew 重装，或自己写 `SWIFT_ACTIVE_COMPILATION_CONDITIONS` 等 Debug 值 |
| 你在 Xcode 里改的设置不见了 | 被 `xcodegen generate` 覆盖了 | 写进 `project.yml` |
| 手动加的 `Info.plist` 键没了 | XcodeGen 根据 `info.properties` 写出 `Info.plist` | 在 YAML 里加这些键 |
| 把包加进 YAML 后仍然找不到 | target 的 `dependencies` 里没有列出它 | 加上 `- package: Name`（有多个产品时再加 `product:`） |
| 运行时资源路径不对 | 当成源文件添加，目录被打平了 | 用 `type: folder` 加 `buildPhase: resources` |
| 构建很慢，日志淹没助手上下文 | 打印了完整日志 | 用 grep 过滤 `error:` 和 `BUILD` |

## 安全

- **签名密钥不要放进仓库，也不要贴进对话。** `.p8` 的路径写在命令行里，文件留在你的用户目录下，`.gitignore` 要覆盖 `*.p8`、`*.p12` 和 `*.mobileprovision`。
- **测试钩子要在编译时去掉。** 所有钩子和调试接口都放在 `#if DEBUG` 里，并确认 `DEBUG` 只在 Debug 下定义。发布前构建一次 Release，检查钩子是否已经不在了。
- **审查 YAML 的 diff。** capability 或权限文案会改变应用能做的事。它们在 YAML 里很短，务必看一眼。
- **不要把密钥写进 `info.properties`。** 那里的所有内容都会进入应用包，任何下载应用的人都能读到。更多内容见[如何让密钥远离 iOS 应用和 AI 编程会话](/blogs/keep-secrets-out-of-ios-app-ai-coding-agents)。

## 如果你让 AI 助手来做

- 告诉它：只改 `project.yml` 和 Swift 文件，文件变动后重新生成，绝不直接编辑 `.xcodeproj`。
- 给它构建脚本，这样每次构建它的上下文里只有两行输出，而不是几百行。
- 让它读密钥的路径，不要读密钥本身。签名参数可以放在环境变量里，它能直接使用而不必打印出来。
- 构建报错提到的符号明明存在时，让它先重新生成，再去动代码。
- 每当它添加 capability、依赖包或权限文案，都要求它在汇报里附上 YAML 的 diff。

## 让助手来测试

```text
In this repo: 1) Show me the Debug settings in project.yml and confirm that
SWIFT_ACTIVE_COMPILATION_CONDITIONS includes DEBUG. 2) Run xcodegen generate. 3) Build
with xcodebuild for generic/platform=iOS into build/dd and print only error lines and the
BUILD result. 4) Tell me the path of the built .app. Report each step as OK or the exact
error. Don't change anything else.
```

## 常见问题

### XcodeGen 会自动设置 DEBUG 标志吗?

通常会，靠的是它的设置预设。如果 XcodeGen 找不到预设（我的是没带 `share/xcodegen` 文件夹的独立二进制文件），它会输出 `No "debug config" settings found`，Debug 配置里就没有 `DEBUG` 条件。用 Homebrew 重装，或者自己在 `configs: Debug` 下添加 `SWIFT_ACTIVE_COMPILATION_CONDITIONS: DEBUG`。

### 文件明明存在，为什么构建还报“cannot find X in scope”?

因为这个文件是在项目生成之后才创建的。运行 `xcodegen generate`，让新文件加入 target，再构建一次。

### 生成的 .xcodeproj 要提交到 git 吗?

两种做法都行。我为了方便提交了它，但把它当作生成产物；`project.yml` 才是事实来源，没有人手动编辑这个项目。

### 怎样用 XcodeGen 添加 entitlements?

在 target 下设置 `entitlements.path`，并在 `entitlements.properties` 里列出各个键，例如 `com.apple.developer.applesignin: [Default]`。`.entitlements` 文件由 XcodeGen 写出。

### Xcode 里没有 Apple 账号，xcodebuild 怎么创建描述文件?

加上 `-allowProvisioningUpdates`，并传入 App Store Connect API key：`-authenticationKeyPath`、`-authenticationKeyID` 和 `-authenticationKeyIssuerID`。Xcode 就会创建所需的应用专属描述文件。

### XcodeGen 适合 AI 编程助手吗?

适合。助手编辑的是一份很短的 YAML，而不是生成出来的项目文件，改动容易审查，一条命令就能从头重建项目。

## 下一步

想在真机上从终端运行并检查构建，请读[用调试 API 和 devicectl 从 Mac 测试 iPhone 应用](/blogs/test-iphone-app-from-mac-debug-api-devicectl)。这份 `project.yml` 所属的完整应用，见 [Subclip AI Video Editor 的架构](/blogs/build-video-editor-app-iphone-swiftui)，想用脚本上传和发布 TestFlight，请看[用 API 自动化 App Store Connect](/blogs/launch-ios-app-app-store-connect-api-agent)。这个应用就是 [Subclip](subclip:inline-xcodegen) 的 iPhone 版 AI Video Editor。
