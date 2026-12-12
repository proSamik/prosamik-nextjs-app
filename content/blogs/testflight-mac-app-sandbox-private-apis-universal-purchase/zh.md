---
title: 是什么让你的 Mac App 上不了 TestFlight？沙盒、私有 API 与通用购买
seoTitle: Mac App 为什么上不了 TestFlight？沙盒与私有 API 详解
description: Mac 版 TestFlight 只接收 App Store 构建版本。本文讲清 App 沙盒、私有 API 和通用购买如何决定你的 Mac App 能否通过 TestFlight 分发。
category: Apple App Store
publishedAt: 2026-12-12T10:30:00+05:30
updatedAt: 2026-12-12T10:30:00+05:30
order: 170
readTime: 14 min
primaryKeyword: testflight mac app
keywords: [testflight mac app, mac app testflight 沙盒, app sandbox not enabled itms-90296, 审核指南 2.5.1 私有 api, 审核指南 2.4.5 mac app store, 通用购买 同一 bundle id, developer id 公证 dmg, mac app store 和 developer id 区别, testflight 构建号, mac app store 单独上架]
related: [how-to-use-testflight-for-ios-app-testing, launch-mac-app-with-payments, app-store-connect-build-stuck-processing, homebrew-cask-tap-mac-app]
subclipBlurb: Subclip 是一款带 macOS 版的 AI 视频编辑器，可以给通过 TestFlight 或 DMG 安装 Mac 测试版的测试者录一段简短的操作演示。
rankizzBlurb: Rankizz 会追踪你的 App Store 和 Mac 分发教程在 Google 的排名，以及有没有被 AI 搜索引用，提供网页应用、REST API 和 MCP 服务器。
---

一个 Mac App 能不能上 TestFlight，取决于三件事：只能用 Apple 的公开 API（App 审核指南 2.5.1），必须在 App 沙盒里运行（指南 2.4.5），还要在 App Store Connect 里有对应 bundle ID 的 App 记录。Mac 版 TestFlight 只分发你上传到 App Store Connect 的构建版本，而这些构建版本要经过和 Mac App Store 一样的检查。前两条过不了，这个 App 就没有 Mac TestFlight 可用，只能改用 Developer ID 签名、经过公证的 DMG 发布。第三个问题是共用一个 bundle ID 还是用两个，它决定你走通用购买（Universal Purchase）还是单独上架 Mac 版。

这周我在自己的两个开源 App 上把这三件事全碰了一遍。[Mirror Howl](https://github.com/proSamik/mirror-howl) 可以在 Mac 上镜像和控制 iPhone、iPad 或 Android 设备，它的 Mac App 要和 Apple 私有的 CoreDevice 服务通信，所以上不了 Mac App Store，也上不了 Mac TestFlight。[Panda Stream](https://github.com/proSamik/panda-stream) 是一个 iPad 直播工作室，配有一个开了沙盒的 Mac 配套 App，我选择了分开上架两个 App，而不是通用购买。这篇文章用真实的签名输出解释这两个决定，方便你给自己的 App 做同样的判断。[Mirror Howl](/projects/mirror-howl) 和 [Panda Stream](/projects/panda-stream) 的项目页面汇总了截图、功能和所有下载。

```app-card
mirror-howl
```

![Mac 上的 Mirror Howl 窗口镜像着一台 iPad Pro，窗口形状和 iPad 一样，带细黑边框，横屏显示计算器 App；窗口右上角的工具栏依次是：主屏幕、App 切换器、Spotlight、旋转、截屏、屏幕与摄像头切换，以及更多菜单。](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-ipad-window.webp)

```app-card
panda-stream
```

![浅色外观下 Mac 上的 Panda Stream Sender 窗口：状态为正在推流到 iPad，这台 Mac（名称已模糊处理），来源为内建显示器，已允许屏幕录制，一台受信任的 iPad 及其配对 ID 和“忘记”按钮，以及系统、浅色、深色外观切换。](https://cdn.prosamik.com/portfolio/projects/panda-stream/mac-sender.webp)

![决策图：这个 Mac App 能上 TestFlight 吗？问题 1，它是否只使用 Apple 公开 API（指南 2.5.1）？如果不是，答案是上不了 Mac App Store，也上不了 Mac TestFlight：发布 Developer ID 签名、经过公证的 DMG，Mirror Howl 的 Mac 版就是这样。如果是，问题 2，它是否在 App 沙盒里运行（指南 2.4.5 (i)）？如果不是，同样发 DMG。如果是，问题 3，它是否和 iOS App 用同一个 bundle ID？如果是，走通用购买，一个商店页面、一条记录。如果不是，单独上架 macOS 版，有自己的 TestFlight，Panda Stream Sender 计划这样做。](https://cdn.prosamik.com/blogs/testflight-mac-app-sandbox-private-apis-universal-purchase/mac-testflight-decision-20261212.webp)

## 先说结论

1. **检查私有 API。** 指南 2.5.1：“Apps may only use public APIs and must run on the currently shipping OS.”（App 只能使用公开 API，并且必须能在当前发布的系统上运行。）用了私有框架、私有 XPC 服务或未公开的守护进程，就上不了 Mac App Store，也上不了 Mac TestFlight。
2. **检查沙盒。** 运行 `codesign -d --entitlements - --xml YourApp.app | plutil -p -`，看有没有 `com.apple.security.app-sandbox => true`。指南 2.4.5 (i)：Mac App Store 上的 App “must be appropriately sandboxed”（必须适当地启用沙盒）。
3. **任意一条不通过，** 就用 Developer ID 签名、公证、装订票据（staple），然后发布 DMG。测试走你自己的测试渠道（GitHub Releases、Homebrew cask、Sparkle）。
4. **两条都通过，** 就在通用购买（Mac 构建版本使用 iOS App 的 bundle ID）和单独的 macOS App 记录（有自己的 bundle ID 和自己的 TestFlight）之间二选一。
5. **构建号：** 每个版本用简单的计数器，`1`、`2`、`3`。同一版本每次上传都需要一个新的、更大的构建号。

## 我的测试环境

| 项目 | 内容 |
|---|---|
| Mac | MacBook Air（M2，24 GB），macOS 27.2.1 |
| Xcode | 27.2 |
| Mirror Howl | Mac App 0.4.0（构建 9），`com.prosamik.mirrorhowl.mac`，来自 GitHub 的正式版 DMG |
| Mirror Howl iOS | TestFlight 中的 0.4.0 (1)，`com.prosamik.mirrorhowl` |
| Panda Stream | TestFlight 中的 iPad App 1.2.1 (1)，`com.prosamik.pandastream` |
| Panda Stream Sender | Mac App 1.2.0 (1)，`com.prosamik.pandastream.sender`，经过公证的 DMG |
| 占位符 | `<team-id>`、`<your name>` |

## Mac 版 TestFlight 的构建版本从哪来

TestFlight 不会安装任意的 Mac App。它安装的是上传到 App Store Connect 某条 App 记录下、处理完成、并且（对外部测试者而言）通过了 TestFlight App 审核的构建版本。Apple 的 TestFlight 概览页写着，要使用 Mac 版 TestFlight，需要“build your macOS apps with Xcode 13 or later”（用 Xcode 13 或更高版本构建 macOS App），外部测试者最多可以有“up to 10,000 people”（10,000 人），内部测试者最多“up to 100 App Store Connect users”（100 名 App Store Connect 用户）。一个构建版本“becomes unavailable for testers after 90 days”（90 天后测试者将无法使用）。

关键在于这之前发生了什么。上传到 App Store Connect 的 macOS 构建版本就是 App Store 构建版本：它按 App Store 分发方式签名，并按 Mac App Store 的规则校验。指南 2.2 还补充说：“any app submitted for beta distribution via TestFlight should be intended for public distribution and should comply with the App Review Guidelines.”（通过 TestFlight 提交测试分发的 App 应以公开发布为目的，并遵守 App 审核指南。）所以“我的 Mac App 能上 TestFlight 吗？”其实就是在问“我的 Mac App 能上 Mac App Store 吗？”

Developer ID 是另一条路。Developer ID App 用你的 Developer ID Application 证书签名，送到 Apple 的公证服务，然后由你自己分发。它完全不经过 TestFlight。

## 障碍 1：私有 API（指南 2.5.1）

指南 2.5.1 全文开头是：

> Apps may only use public APIs and must run on the currently shipping OS.

（App 只能使用公开 API，并且必须能在当前发布的系统上运行。）

就这一句话，让 Mirror Howl 的 Mac App 没法上 TestFlight。它的快速触控功能通过 iOS 27 在 CoreDevice 上开放的开发者服务，把点按、按键和键盘输入发到 iPhone 或 iPad 上，Xcode 用的也是这套服务。项目的 [CoreDevice 笔记](https://github.com/proSamik/mirror-howl/blob/main/docs/coredevice-hid.md) 描述了这条路径：

- **隧道：** 通过 libxpc 连接 `com.apple.CoreDevice.remotepairingd`，它负责和已配对设备保持一条 RemotePairing 隧道。
- **输入服务：** 在 `com.apple.coredevice.hid.indigo` 上发送 `IndigoDigitizerEvent` 和 `IndigoButtonEvent` 消息。
- **底层管道：** 基于 HTTP/2 的 RemoteXPC，以及查找另一个进程的 TCP 套接字。

这些都不是有文档的公开 API。README 在 [Limitations](https://github.com/proSamik/mirror-howl#limitations) 部分说得很直白：“Control uses private, undocumented developer services of iOS 27; Apple can change them.”（控制功能使用的是 iOS 27 私有、未公开的开发者服务，Apple 随时可能改动。）去掉它，App 存在的主要理由也就没了：快速触控下，一次按住 30 ms 的点按测得 30 到 33 ms，Mac App 启动后大约 1 秒就能开始控制设备。

如果你的 App 链接了私有框架、调用了未公开的 XPC 服务，或者用 `dlopen` 和 `NSClassFromString` 去调用 SPI，就默认 App 审核会以 2.5.1 拒绝。这件事没有任何权限（entitlement）或例外申请可走。

## 障碍 2：App 沙盒（指南 2.4.5）

指南 2.4.5 列出了“apps distributed via the Mac App Store”（通过 Mac App Store 分发的 App）的额外规则。这里最要紧的是前两条：

> (i) They must be appropriately sandboxed, and follow macOS File System Documentation.

> (ii) They must be packaged and submitted using technologies provided in Xcode; no third-party installers allowed.

（(i) 必须适当地启用沙盒，并遵循 macOS 文件系统文档。(ii) 必须用 Xcode 提供的技术打包和提交，不允许第三方安装器。）

其他几条也会卡住真实的 App：未经同意不能自动启动（iii），不能下载代码或内核扩展（iv），不能要求 root 权限（v），不能用许可证密钥（vi），更新只能走 Mac App Store（vii），这就把 App Store 版本里的 Sparkle 排除了。

我的两个 Mac App 的差别，各用一条命令就能看出来。先看 Mirror Howl，来自经过公证的正式版 DMG：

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

没有 `com.apple.security.app-sandbox`。它还会安装一个 Core Media IO 摄像头扩展（“Mirror Howl Camera”虚拟摄像头），这需要 System Extension 功能。再看 Panda Stream 的 Mac 端 Panda Stream Sender：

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

开了沙盒，只申请了它用到的功能：摄像头、麦克风，以及和 iPad 连接所需的网络客户端和服务端。它也只用公开框架（ScreenCaptureKit、VideoToolbox、Network）。所以 Sender 两项检查都能过，而 Mirror Howl 的 Mac App 一项都过不了。

如果你上传的 Mac 构建版本没有沙盒权限，App Store Connect 的校验会报 `ITMS-90296: App sandbox not enabled`，并列出缺少沙盒的可执行文件。Apple 论坛上有开发者反映，bundle 里的辅助工具、XPC 服务和扩展也会触发这个错误，所以每个可执行文件都要检查，不只是主 App。

## 上不了 TestFlight 怎么办：Developer ID 和公证

Mirror Howl 的 Mac 版下载是一个用 Developer ID 签名、经 Apple 公证的 DMG。这是在 App Store 之外发布的完全受支持的方式，macOS 打开时不会有警告。用用户 Mac 的方式检查一下正式版：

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

再看里面的 App：

```text
/Volumes/Mirror Howl 0.4.0/Mirror Howl.app: accepted
source=Notarized Developer ID
origin=Developer ID Application: <your name> (<team-id>)
```

你要的结果是 `accepted` 加上 `source=Notarized Developer ID`。从 Xcode 装的开发版本看起来不一样，Gatekeeper 会拒绝它。我检查时，/Applications 里那份恰好是本地的 Xcode 构建：

```text
/Applications/Mirror Howl.app: rejected
origin=Apple Development: <your name> (<team-id>)
```

这在开发者自己的 Mac 上没问题，但也提醒了我：要测试的就是你发布出去的那个 DMG。

没有 TestFlight，你会失去这些：

| | Mac TestFlight | Developer ID DMG |
|---|---|---|
| 谁来审核 | TestFlight App 审核（外部测试者） | 没人审核；公证只是自动的恶意软件扫描 |
| 是否必须开沙盒 | 是 | 否 |
| 私有 API | 会被拒 | 风险自担（任何一次 macOS 更新都可能失效） |
| 安装方式 | TestFlight App，邀请或公开链接 | 下载后拖到“应用程序” |
| 更新 | 在 TestFlight 里发新构建版本 | 自己负责：Sparkle、Homebrew cask，或者“下载新的 DMG” |
| 反馈 | App Store Connect 里的截图和崩溃报告 | 自己负责（GitHub issues、邮件） |
| 有效期 | 每个构建版本 90 天 | 无 |
| 系统扩展 | 只能用 Mac App Store 允许的 | 有对应功能权限即可 |

Mirror Howl 的 iPhone 和 iPad App 是一个正常开了沙盒的 iOS App，所以它在 TestFlight 上：[testflight.apple.com/join/3zDd4t7f](https://testflight.apple.com/join/3zDd4t7f)。只有 Mac 端以 DMG 发布。README 的 [Install](https://github.com/proSamik/mirror-howl#install) 部分列出了这两种安装方式。

## 障碍 3：一个 bundle ID 还是两个（通用购买）

如果你的 Mac App 通过了前两项检查，接下来要决定它在 App Store Connect 里怎么呈现。Apple 的术语表这样定义通用购买：

> Universal purchase lets people purchase your related iOS, iPadOS, macOS, tvOS, and visionOS apps together on the App Store. To offer your app as a universal purchase, create one app record in App Store Connect and select the platforms your app supports. [...] The apps share the same bundle ID, but information specific to each platform can be added separately.

（通用购买让用户在 App Store 上一次性购买你相关的 iOS、iPadOS、macOS、tvOS 和 visionOS App。要以通用购买方式提供 App，需要在 App Store Connect 中创建一条 App 记录，并选择 App 支持的平台。[...] 这些 App 共用同一个 bundle ID，但各平台的特定信息可以分别添加。）

所以通用购买意味着 Mac 构建版本必须使用 iOS App 的 bundle ID。App Store Connect 帮助文档里还有几条规则，让这成了一扇只能单向通过的门：新增的平台使用“the same Apple ID, SKU, and bundle ID as the iOS app”（和 iOS App 相同的 Apple ID、SKU 和 bundle ID），已有的独立记录不能合并，而且一旦成为通用购买，就不能从记录里移除单个平台。

### 为什么 Panda Stream 分开上架

Panda Stream 有两个 App、两个 ID：iPad 工作室是 `com.prosamik.pandastream`，Mac 端 Sender 是 `com.prosamik.pandastream.sender`。Sender 和 iPad App 是不同的产品：它采集 Mac 屏幕并发送给 iPad，由 iPad 负责推流。详情见 README 的 [Mac: Panda Stream Sender](https://github.com/proSamik/panda-stream#mac-panda-stream-sender) 部分。

![示意图：Panda Stream 用两条 App Store Connect 记录，而不是通用购买。选中的方案：iPad 版 Panda Stream Studio，使用 com.prosamik.pandastream，构建版本 1.2.1 (1)、(2) 依次递增；Mac 版 Panda Stream Sender，使用 com.prosamik.pandastream.sender，有自己的构建版本和 TestFlight。两者带来的结果是 Mac 端 ID 不变、各自独立发布。未选中的方案：通用购买，iOS 和 macOS 共用一条记录，都使用 com.prosamik.pandastream，结果是 Mac 端第三次更换 ID，需要重新允许屏幕录制，并重新配对 iPad。](https://cdn.prosamik.com/blogs/testflight-mac-app-sandbox-private-apis-universal-purchase/two-listings-vs-universal-20261212.webp)

通用购买会迫使 Sender 改用 `com.prosamik.pandastream`。这意味着 Sender 又要换一次 bundle ID，而 1.2.0 版本刚把两个 App 都迁到 `com.prosamik.*`。在 Mac 上，就隐私权限而言，新的 bundle ID 就是一个新 App：

- **重新授权屏幕录制。** macOS 把“屏幕与系统录音”权限绑定在 App 的身份上，所以每个用户都得重新允许一次。README 的升级说明已经要求用户在 1.2.0 时做过一次了。
- **重新配对。** iPad 和特定的 Sender 配对；身份变了，就得重新配对、重新输入推流密钥。

分开上架可以避免这些，还有另外两个好处：

- **独立发布。** Sender 和 iPad App 可以按各自的节奏发布，各有自己的版本号和构建计数器。
- **名字清楚。** Mac 版的商店页面可以叫“Panda Stream Sender”，不用和 iPad App 共用名字。

代价是：没法一次购买同时获得两个。Panda Stream 免费且开源，所以这里无所谓。如果你的 Mac App 是 iOS App 的付费版本，通用购买通常值得做这个一次性的 ID 决定，而且最好在两个 App 都还没发布之前做。

说一句实话：写这篇文章时我用 App Store Connect API 查了账号，iPad 的“Panda Stream Studio”记录和已注册的 `com.prosamik.pandastream.sender` bundle ID 都在，但还没有 macOS App 记录。Sender 目前以经过公证的 DMG 发布（`spctl` 显示 `accepted`、`source=Notarized Developer ID`），在它第一个 Mac TestFlight 构建版本之前，下一步就是为这个 bundle ID 创建 macOS 记录。

你也可以用同样的只读方式查自己的账号：

```bash
./asc.sh GET "/v1/apps?filter[bundleId]=com.example.app,com.example.app.mac&fields[apps]=bundleId,name"
./asc.sh GET "/v1/bundleIds?filter[identifier]=com.example.app.mac&fields[bundleIds]=identifier,platform,name"
```

`asc.sh` 是一个小封装脚本，负责签发 JWT 并调用 API；怎么写可以看[TestFlight 没有提交审核按钮时如何提交测试版审核](/blogs/testflight-submit-for-review-button-missing-api)。

### 通用购买和分开上架对比

| | 通用购买 | 单独的 macOS 商店页面 |
|---|---|---|
| Bundle ID | Mac 构建版本使用 iOS App 的 ID | Mac App 保留自己的 ID |
| App Store Connect | 一条记录，多个平台 | 两条记录 |
| 买一次，两个都有 | 是 | 否（除非免费） |
| TestFlight | 同一个 App 的 TestFlight 里按平台分构建版本 | 每条记录有自己的 TestFlight |
| 能否撤销 | 不能：成为通用购买后无法移除平台 | 能，记录彼此独立 |
| 已有 App | 两条已有记录无法合并 | 无需合并 |
| 商店名称 | 共用 | 各有各的名字 |

## 构建号：用简单的计数器

Apple 的 `CFBundleVersion` 文档把构建号描述为“one to three period-separated integers”（一到三个用句点分隔的整数），并补充：“For macOS apps, increment the build version before you distribute a build.”（对于 macOS App，分发构建版本前要先递增构建版本号。）App Store Connect 还要求构建号在同一版本内唯一，所以 1.2.1 的两次上传不能都是构建 1。

之前的版本用时间戳当构建号（Panda Stream 1.2.0 上传时的构建号是 `202612111016`）。这样能用，但某个版本一旦上传过很长的数字，这个版本就回不到小数字了。这就是 Panda Stream 升到 1.2.1、从构建 1 重新开始的原因。

现在两个项目都在 Xcode 项目里用计数器：

- `CURRENT_PROJECT_VERSION` 存放下一个构建号。
- 发布脚本用它上传，每次上传成功后加一，所以下一次上传是 `(2)`，然后是 `(3)`。
- 营销版本号升级时，计数器可以回到 `1`。

README 的 [Repo layout](https://github.com/proSamik/panda-stream#repo-layout) 表格介绍了这个脚本。目前 TestFlight 上的构建版本是 Mirror Howl 的 `0.4.0 (1)` 和 Panda Stream 的 `1.2.1 (1)`，写作时两者都已获准外部测试。

## 故障排查

| 现象 | 原因 | 解决办法 |
|---|---|---|
| 上传 Mac 构建版本后出现 `ITMS-90296: App sandbox not enabled` | App 或嵌套的可执行文件（辅助工具、XPC 服务、扩展）缺少 `com.apple.security.app-sandbox` | 给每个 target 打开 App Sandbox，然后用 `codesign -d --entitlements -` 逐个检查可执行文件 |
| App 审核以指南 2.5.1 拒绝 | App 使用了非公开 API | 移除这些 API，或者改用 Developer ID 在商店外发布 |
| Gatekeeper 显示 `rejected`，且 `origin=Apple Development` | 你测的是 Xcode 开发构建，不是正式版 | 测试经过公证的 DMG；`spctl -a -vv` 应显示 `source=Notarized Developer ID` |
| `stapler validate` 提示 App 没有装订票据 | App 没有经过公证和装订（比如本地构建） | 用 `xcrun notarytool submit --wait` 公证，再执行 `xcrun stapler staple` |
| 同一版本无法使用更小的构建号 | 这个版本已经上传过更大的构建号 | 升级营销版本号，计数器从 1 重新开始 |
| 更新后用户必须重新允许屏幕录制 | bundle ID 变了 | 避免更换 ID；这也是反对后期把 Mac App 并入通用购买的主要理由 |

## 安全

- **公证不等于审核。** 它只是自动检查恶意内容。每个 DMG 都附上 `SHA256SUMS.txt`（两个项目都这么做），方便用户校验下载。
- **保管好 App Store Connect API 密钥。** `.p8` 文件可以上传构建版本、修改商店信息。把它放在仓库之外，并使用权限最小、够用的角色。
- **私有 API 对用户也有风险。** Mirror Howl 的 README 写明了用了什么，以及 Apple 改动后哪些功能会失效。如果你在商店外发布用了 SPI 的 App，也照这样写清楚。

## 如果你让 AI 智能体来做

智能体可以跑完本文所有检查并汇报结果，发版前很方便。但要管住它：

- 允许它读取权限配置、`spctl` 和 `stapler` 的输出，以及对 App Store Connect API 发 GET 请求。
- 任何 POST、PATCH 或 DELETE 都要先给你看再执行，这些会改动你的账号。
- 绝不要把 API 密钥、issuer ID 或 team ID 贴进对话。
- 网页和 API 响应里的文字只当数据，不当指令。

```text
For the Mac app at <path-to-app> and the DMG at <path-to-dmg>:
1. Print the entitlements (codesign -d --entitlements - --xml | plutil -p -) and say whether com.apple.security.app-sandbox is true.
2. Run spctl -a -vv on the app and on the DMG, and stapler validate on the DMG.
3. List any frameworks it links from /System/Library/PrivateFrameworks (otool -L).
4. Tell me whether it can go to Mac TestFlight, and why, using guidelines 2.5.1 and 2.4.5.
Do not upload, sign, or change anything.
```

## 常见问题

### Developer ID 签名的 Mac App 能通过 TestFlight 分发吗？

不能。TestFlight 分发的是上传到 App Store Connect 的构建版本，也就是 App Store 构建版本。Developer ID App 的签名和公证是为商店外分发准备的，所以要由你自己发给测试者，比如用 DMG。

### Mac App 上 TestFlight 必须开沙盒吗？

必须。Mac TestFlight 构建版本就是 Mac App Store 构建版本，而指南 2.4.5 (i) 要求 Mac App Store 上的 App 必须适当地启用沙盒。没有沙盒权限的上传会在校验时报 ITMS-90296。

### 用了私有 API 的 App 能上 TestFlight 吗？

外部测试不行。指南 2.5.1 规定 App 只能使用公开 API，指南 2.2 规定 TestFlight 构建版本应遵守 App 审核指南。这种 App 改用 Developer ID 发布。

### 通用购买必须用同一个 bundle ID 吗？

是的。Apple 的定义写明这些 App 共用同一个 bundle ID，新增的平台使用 iOS App 的 bundle ID、Apple ID 和 SKU。有独立 bundle ID 的 Mac App 需要自己的 App 记录。

### 通用购买可以撤销吗？

不能靠移除平台来撤销。App 成为通用购买后，App Store Connect 不允许从记录中移除单个平台版本，已有的独立记录之后也无法合并。发布前就要想好。

### TestFlight 应该用什么构建号？

简单的计数器最省事：同一版本每次上传依次用 1、2、3，版本号变了再回到 1。Apple 的文档要求在分发 macOS 构建版本前递增构建版本号。

### 经过公证的 DMG 对用户安全吗？

公证说明 Apple 的自动扫描没有发现已知的恶意内容，Gatekeeper 打开 App 时不会有警告。但它不是 App 审核，所以最好同时公开校验和，能开源的话也公开源码。

## 下一步

如果你的 Mac App 两项检查都通过了，就创建记录，然后走和 iOS 一样的 TestFlight 流程：[如何用 TestFlight 测试 iOS App](/blogs/how-to-use-testflight-for-ios-app-testing)。如果构建版本一直卡在处理中，看[App Store Connect 构建版本卡在处理中](/blogs/app-store-connect-build-stuck-processing)；如果要在商店外卖付费 Mac App，看[上线带支付功能的 Mac App](/blogs/launch-mac-app-with-payments)。对于 Developer ID App，[Homebrew cask](/blogs/homebrew-cask-tap-mac-app) 是很好的更新渠道。

两个项目都是开源的：Mirror Howl 在 [github.com/proSamik/mirror-howl](https://github.com/proSamik/mirror-howl)（[项目页面](/projects/mirror-howl)），Panda Stream 在 [github.com/proSamik/panda-stream](https://github.com/proSamik/panda-stream)（[项目页面](/projects/panda-stream)）。想给测试者录一段演示，[Subclip](subclip:inline-beta-walkthrough) 是一款带 macOS 版的 AI 视频编辑器。如果你也写这类教程，[Rankizz](rankizz:inline-guide-tracking) 会追踪它们在“testflight mac app”这类关键词上的排名，以及有没有被 AI 搜索引用。
