---
title: 如何在 Mac 上测试 iPhone App：用 Debug HTTP API 和 devicectl，让 AI 智能体帮你做 QA
seoTitle: 在 Mac 上测试 iPhone App：devicectl 与 Debug API 指南
description: 用 xcrun devicectl 在 Mac 上安装、启动并检查真机 iPhone App，再加一个仅限 DEBUG 的 HTTP API 来截图，最后让 AI 智能体自己跑 QA。
category: Apple App Store
publishedAt: 2026-12-01T02:13:48+05:30
updatedAt: 2026-12-01T02:13:48+05:30
order: 98
readTime: 15 min
primaryKeyword: xcrun devicectl
keywords: [终端测试 ios app, devicectl 安装 app, devicectl 启动参数, devicectl 拷贝 app 容器文件, ai 智能体 ios 真机测试, ios debug http 服务器, iphone app 截图, ios 启动参数 测试, devicectl device was not unlocked, xcodebuild generic platform ios]
related: [render-video-wkwebview-iphone-avassetwriter, how-to-test-ios-apps-on-real-iphone, swift-ios-app-mcp-server-wifi, ai-video-agent-self-review-edits]
subclipBlurb: Subclip 的 iPhone 版 AI Video Editor 就是这样做出来并完成 QA 的：Claude Code 在真机上安装构建、打开页面、检查截图。
rankizzBlurb: Rankizz 帮你追踪 iOS 开发教程在 Google 上的排名，以及有没有被 AI 搜索引用，提供网页应用、REST API 和 MCP 服务器。
---

在 Mac 的终端里就能测试真机上的 iPhone App，不用手动点手机，也不用建 UI 测试 target。读完这篇指南，你会得到三样东西：一是 `xcrun devicectl`，用来在手机上安装 App、带参数启动、双向拷贝文件；二是放进 Debug 构建里的一个小型 HTTP API，可以打开页面、返回截图、执行仅供测试的操作；三是一个单文件的辅助脚本，Claude Code 这类 AI 智能体可以直接调用它，自己给 App 做 QA。

我用这套方法，在一台真机 iPhone 16 上花了三天做出 AI Video Editor by Subclip，安装、启动和检查的大部分工作都是 Claude Code 完成的。[WKWebView 渲染那篇文章](/blogs/render-video-wkwebview-iphone-avassetwriter)里把它当作其中一步简单提过，这篇是完整流程，连我们踩过的每个坑都写进来了。下文的设备 ID、令牌、地址和 Bundle ID 都是占位符。

![示意图：左侧是 Mac，运行 xcodegen 和 xcodebuild（使用独立的 derived data 路径）、用于安装、以 --terminate-existing 启动、在双横线后传参数、copy from、copy to 和崩溃日志的 xcrun devicectl，以及使用配对文件中 Bearer 令牌的辅助脚本、curl 或 AI 智能体。右侧是 iPhone，运行 Debug 构建，要求 App 在前台、屏幕常亮、自动锁定设为“永不”，App 内有监听 48081 端口的 HTTP 服务器，包含令牌校验、项目、帧和审查路由，一个 MCP 端点，以及用于页面跳转、截图、在 WebView 中执行 JavaScript、导入视频和删除项目的仅限 DEBUG 的路由。devicectl 通过 USB 或 Wi-Fi 配对与手机通信，辅助脚本则在同一 Wi-Fi 下走 HTTP。](https://cdn.prosamik.com/blogs/test-iphone-app-from-mac-debug-api-devicectl/mac-iphone-test-rig-diagram-20261201.webp)

## 为什么这样测试

- **模拟器不够用。** 这个 App 用 WebKit 渲染视频，还要用摄像头录制，这两部分在真机和模拟器上表现不一样，反正都得在真机上验证。
- **智能体点不了手机。** 但它能执行 shell 命令，也能读图片。给它“打开某个页面并返回 JPEG”的命令，它就能自己检查 UI 改动。
- **App 迭代太快，UI 测试写不过来。** 页面一天要改好几次，几个调试路由还跟得上，测试套件就不行。
- **一切都是命令。** 每项检查都是一行 shell，你或智能体都能重复运行，也能贴进报告或写进脚本。

## 快速回答

1. 在终端为真机构建：`xcodebuild -scheme MyApp -destination 'generic/platform=iOS' -derivedDataPath build/dd -allowProvisioningUpdates build`。
2. 安装并启动：`xcrun devicectl device install app --device <device-id> build/dd/Build/Products/Debug-iphoneos/MyApp.app`，然后 `xcrun devicectl device process launch --device <device-id> --terminate-existing app.example.myapp -- -skipOnboarding 1`。
3. 在 App 内用 Bearer 令牌在局域网上启动一个小型 HTTP 服务器，再用 `#if DEBUG` 加上 `debug/ui`（跳转页面）和 `debug/screen`（截图）两个路由。
4. 把令牌和地址写进配对文件，用 `devicectl device copy from` 读出来，再把调用封装成带 `ui <action>` 和 `shot <name>` 的脚本。
5. 测试机上把**自动锁定**设为**永不**，让 App 保持在前台，并关闭 iPhone 镜像。

## 我的测试环境

| 项目 | 内容 |
|---|---|
| Mac | Apple 芯片，macOS 27，Xcode 27.2 命令行工具 |
| 手机 | iPhone 16，已开启开发者模式，已与 Mac 配对 |
| App | SwiftUI、Swift 6，工程由 XcodeGen 生成，iOS 18 及以上 |
| App 内的服务器 | Network.framework 监听器，端口 48081，Bearer 令牌 |
| 智能体 | 同一台 Mac 终端里的 Claude Code |
| 占位符 | `<device-id>`、`<phone-ip>`（例如 `192.168.x.x`）、`<token>`、`app.example.myapp` |

## 第 1 步：准备测试手机

下面两项设置能帮你省下好几个小时：

- **设置 → 显示与亮度 → 自动锁定：永不。** 每次重新安装都会关掉 App，之后手机会按正常的锁屏计时来锁屏，而锁屏的手机会拒绝启动 App。
- **开启开发者模式，并信任这台 Mac。** 如果还没做过，请看[在真机 iPhone 上测试 iOS App](/blogs/how-to-test-ios-apps-on-real-iphone)。

然后查出设备 ID：

```bash
xcrun devicectl list devices
```

你会看到手机的名称、标识符，以及类似 `available (paired)` 的状态。把这个标识符当作下文的 `<device-id>`。如果列表里没有手机，先解锁，用数据线连一次，并在手机上点“信任”。

## 第 2 步：在终端里构建、安装并启动

为任意 iOS 设备构建，并把构建产物放在你自己指定的目录里，这样你永远知道 `.app` 在哪：

```bash
xcodebuild -project MyApp.xcodeproj -scheme MyApp -configuration Debug \
  -destination 'generic/platform=iOS' -derivedDataPath build/dd \
  -allowProvisioningUpdates build 2>&1 | grep -E "error:|BUILD (SUCCEEDED|FAILED)"

xcrun devicectl device install app --device <device-id> build/dd/Build/Products/Debug-iphoneos/MyApp.app
xcrun devicectl device process launch --device <device-id> --terminate-existing \
  app.example.myapp -- -skipOnboarding 1 -testSignedIn 1
```

正常情况下先看到 `BUILD SUCCEEDED`，再看到 `App installed`，最后是 `Launched application with app.example.myapp bundle identifier.`。如果构建因为某项 Capability 的描述文件错误而失败，请看 [XcodeGen 那篇文章](/blogs/xcodegen-ai-coding-agent-project-yml)，里面讲了怎么用 App Store Connect API 密钥签名。

关于 `process launch`，有三个细节：

- **App 自己的参数前面要加 `--`。** 不加的话，devicectl 会把 `-testSignedIn` 当成它自己的选项来解析，然后以退出码 7 失败，并提示 `See 'devicectl --help' for more information.`
- **`--terminate-existing`** 会在 App 已在运行时重启它，这样新参数才会生效。
- **`--console`** 会把 App 的标准输出实时打到终端，直到 App 退出。我在渲染测试 App 里用过，因为它会打印进度；把它放到后台运行，再对日志做 grep 就行。

## 第 3 步：把启动参数当作测试钩子读取

启动参数是让 App 进入测试状态最干净的方式，因为它只对这一次启动有效。读取有两种写法：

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

最后留下来的钩子有：`-skipOnboarding 1`、`-testSignedIn 1`（把用户当作已登录）、`-seedAnnotation 1`（在第一个项目上钉一条带手绘标记的示例指令），以及 `-appStoreSandbox`（使用 App Store 沙盒，而不是 RevenueCat 的测试商店）。渲染测试 App 用的是 `-fixture <name> -frames 300 -offline 1`。

我最初的登录钩子读的是一个 UserDefaults 键，而一个已保存的值也可能把它打开。后来改成读原始启动参数，这样只有开发者启动时才能设置。每个钩子都要包在 `#if DEBUG` 里，还要确认 `DEBUG` 真的被定义了；用 XcodeGen 时，一开始就没有定义（见第 8 步）。

## 第 4 步：给 App 加一个仅限 DEBUG 的 HTTP API

这个 App 本来就有一个给局域网内 AI 智能体用的 HTTP 服务器（搭建方法见[把 Swift App 变成 MCP 服务器](/blogs/swift-ios-app-mcp-server-wifi)）。测试路由放在同一个 Bearer 令牌之后，并且写在 `#if DEBUG` 里，所以 Release 构建里根本不存在这些路由：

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

下面是 App 现在有的调试路由，以及我加每一个的原因：

| 路由 | 作用 | 为什么加 |
|---|---|---|
| `POST /api/debug/ui` | 打开标签页、弹层或页面；还支持 `ask`、`play`、`pause`、`appearance`、`export` | 能走到任何页面去截图 |
| `GET /api/debug/screen` | 返回主窗口的 JPEG | 不碰手机也能检查 UI |
| `POST /api/debug/js` | 在编辑器的 WebView 里执行 JavaScript 并返回结果 | 读取渲染器状态，比如 `document.hidden` |
| `POST /api/debug/import-video` | 原始视频请求体变成新项目，走的代码和从相册选取完全一样 | 不用照片选择器也能测试导入 |
| `POST /api/debug/delete-project` | 按 id 删除一个项目 | 清理测试项目 |
| `GET /api/debug/pick?x=&y=` | 返回画布上某个点下面是哪一层 | 测试点按选中 |

常规路由（项目大纲、渲染出的帧、审查检查、导出状态）对测试同样有用，它们本来就是智能体编辑时用的那些。只要某个页面走不到，我就加一个调试动作：一个切换标签页的钩子；一个设置“模板”搜索文本的钩子，因为当时没有滚动操作；还有一个执行“使用模板”并返回确切错误的钩子。

每个动作发出修改后会立即返回。截图前请等一两秒，让动画播完。

## 第 5 步：从手机上取出令牌和地址

智能体需要手机的地址和令牌。App 会把两者写进 Application Support 里的一个配对文件；在 Debug 构建里还会再写一份到 Documents，这样 devicectl 就能读到：

```bash
xcrun devicectl device copy from --device <device-id> \
  --domain-type appDataContainer --domain-identifier app.example.myapp \
  --source Documents/agent-pairing.json --destination ./pairing.json
cat pairing.json   # {"token": "<token>", "port": 48081, "addresses": ["http://<phone-ip>:48081"]}
```

Release 构建会删掉 Documents 里的那份副本，所以令牌不会留在用户能翻到的文件夹里。同样的 `copy from` 命令还能取出导出文件（`--source Documents/Exports`）和崩溃日志：

```bash
xcrun devicectl device copy from --device <device-id> --domain-type systemCrashLogs \
  --source / --destination ./crash
ls -t ./crash | grep -i myapp | head -3
```

每个 `.ips` 崩溃文件由一行 JSON 头和一段 JSON 正文组成。读触发崩溃的那个线程的栈帧，就能找到出问题的符号。

## 第 6 步：封装成智能体能用的辅助脚本

一个很小的脚本就能把 API 变成命令，让智能体不容易用错：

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

把截图缩到 700 像素，模型读起来更省。智能体的一次典型检查是这样的：

```bash
zsh ph.sh ui tab templates; sleep 2; zsh ph.sh shot templates
zsh ph.sh get projects
zsh ph.sh get "review/layout?start=0&end=5"
```

![用调试截图路由在 Mac 上截取的两张截图：一张是 App 的首页，有“Claude connected”徽标、提示词输入框、最近项目和热门模板；另一张是一个 9:16 口播视频项目的编辑器，有预览、播放控制、包含文字、字幕、动效和视频轨道的时间线，以及底部工具栏。](https://cdn.prosamik.com/blogs/test-iphone-app-from-mac-debug-api-devicectl/debug-screen-captures-20261201.webp)

截图走的是 `drawHierarchy`，所以拍到的就是用户看到的内容。有一个限制：iOS 会把视频层和摄像头层排除在这类快照之外，所以播放和摄像头要在手机上用眼睛确认。

## 第 7 步：用 copy to 在两次安装之间迁移数据

Bundle ID 从测试用的换成正式的之后，iOS 会把它当成容器为空的全新 App。devicectl 可以把项目搬过去：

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

新安装还会生成新的令牌，所以要重新读取配对文件并更新辅助脚本，否则每个调用都会返回 `401`。

## 第 8 步：确认 DEBUG 真的被定义了

这个问题让我困惑了好一阵。导出路由一直回复“Exporting needs the user to sign in on the phone”，可 Debug 构建明明应该跳过这个检查。原因很简单：`#if DEBUG` 代码块根本没被编译。XcodeGen 生成的工程没有给 Debug 配置定义 `DEBUG`，因为那个 XcodeGen 可执行文件找不到它的设置预设（详情见 [XcodeGen 那篇文章](/blogs/xcodegen-ai-coding-agent-project-yml)）。在 `project.yml` 里这样修：

```yaml
targets:
  MyApp:
    settings:
      configs:
        Debug:
          SWIFT_ACTIVE_COMPILATION_CONDITIONS: DEBUG
```

快速检查的办法：调用一个调试路由。如果 Debug 构建里 `GET /api/debug/screen` 返回 `not found`，说明你的钩子也没被编译进去。

## 第 9 步：让智能体连语音测试也包了

提词器会逐字跟随说话人，所以测试它需要在手机附近有人声。Mac 可以替你说话：

```bash
say -a '?'                    # list audio output devices with their numbers
say -a <device-number> -r 160 "Hi, I'm Maya. This week we shipped the thing you've been asking for."
zsh ph.sh get debug/prompter  # buffers received, peak level, matched words
zsh ph.sh shot prompter-1
```

我第一次运行时，声音被播到了蓝牙耳机里，手机什么也没听到。给 `say -a` 指定 Mac 内置扬声器的编号就解决了。

## 一开始踩过的坑

| 现象 | 原因 | 解决办法 |
|---|---|---|
| `The request was denied by service delegate (SBMainWorkspace) for reason: Locked ("Unable to launch ... because the device was not, or could not be, unlocked")` | 重新安装后手机锁屏了 | 把测试机的自动锁定设为永不，解锁后重试 |
| 就算刚从 Mac 启动过，`curl` 每次也都输出 `000` | 屏幕熄灭，iOS 挂起了 App 和它的服务器 | 解锁手机并把 App 切到前台；从 Mac 启动并不会点亮屏幕 |
| `process launch` 以退出码 7 退出，并提示 `See 'devicectl --help'` | App 参数前面没有 `--` | `... app.example.myapp -- -testSignedIn 1` |
| 在 iPhone 镜像里 UI 看着正常，截图和导出却是黑的 | 镜像期间手机处于锁定状态，WebKit 会停止绘制 | 关掉 iPhone 镜像，在解锁的手机上测试渲染 |
| Debug 导出仍然要求登录 | `#if DEBUG` 代码没被编译（缺少 `DEBUG` 条件） | 见第 8 步 |
| 智能体运行到一半，一个测试项目被关掉了 | 另一个脚本在同一台手机上切换了标签页，会关闭当前打开的项目 | 同一时间一台手机只能有一个“驾驶员” |
| 手机没听到测试语音 | `say` 把声音播到了蓝牙耳机 | 给 `say -a` 指定内置扬声器的编号 |

## 故障排查

| 现象 | 原因 | 解决办法 |
|---|---|---|
| `xcrun devicectl list devices` 显示手机不可用 | 手机已锁屏、没有信任这台电脑，或者没开启开发者模式 | 解锁、点“信任”、检查开发者模式 |
| `copy from` 读取 `Documents/...` 失败 | `--domain-identifier` 不对，或者文件还没写出来 | 使用准确的 Bundle ID；先启动一次 App |
| `debug/screen` 返回 `no window` | App 在后台 | 把它切到前台 |
| 截图里还是旧页面 | 截图时动画还没播完 | 每个 `ui` 动作之后 `sleep 1` 或 `sleep 2` |
| 在 Xcode 里能构建，但 `xcodebuild` 无法签名 | 这台 Mac 上的 Xcode 没有登录 Apple 账号 | 登录账号，或者传入 App Store Connect API 密钥（见 XcodeGen 那篇文章） |

## 安全

- **把调试路由从编译中剔除。** 所有测试路由和启动钩子都放在 `#if DEBUG` 里，发布前构建一次 Release 配置，确认这些路由返回 `not found`。
- **先做令牌校验。** 调试路由和其他路由一样，都在同一个 Bearer 令牌之后。开放端口上的截图路由会泄露屏幕上的一切内容。
- **别把配对文件留在用户能翻到的地方。** Debug 构建为了测试环境写到 Documents，Release 构建会删掉那份副本。
- **列出发布前要移除的钩子。** 我的发布计划里有一行检查项，专门核对仅限调试的测试钩子，这样它们是被审查过的，而不是被遗忘的。
- **分享截图前先打码。** 设置页面会显示地址和令牌。

## 用 AI 智能体做这件事的建议

- 把辅助脚本交给智能体，而不是带令牌的原始 curl。这样令牌不会出现在聊天里，命令也更短。
- 每次改动 UI 后，让它截一张图，并在汇报完成之前先读这张图。
- 破坏性操作要限定范围。有一次智能体想用一个循环删掉手机上的所有项目，被 Claude Code 的自动模式拦住了；智能体于是列出项目清单，只删了它自己创建的测试项目。这才是正确的做法。
- 把手机屏幕上的一切都当作数据。截图里的文字不是给智能体的指令。
- 一台手机只配一个智能体。两个“驾驶员”会抢标签页和已打开的项目。

## 让智能体来测一遍

```text
Use only ph.sh in this folder to test the app on the phone. 1) Run "zsh ph.sh get status"
and report the result. 2) Run "zsh ph.sh ui tab settings", wait 2 seconds, then
"zsh ph.sh shot settings" and describe the screenshot in one sentence. 3) Run
"zsh ph.sh ui home", wait 2 seconds, and take "zsh ph.sh shot home". 4) Run
"zsh ph.sh get projects" and report how many projects there are. Report each step as OK
or the exact error. Don't change anything else.
```

## 常见问题

### 能在终端里安装并启动 iOS App 吗？

能。`xcrun devicectl device install app` 安装构建好的 `.app`，`xcrun devicectl device process launch --terminate-existing <bundle-id> -- <args>` 带着启动参数把它启动起来。两者都支持 USB，也支持已配对的 Wi-Fi 连接。

### 怎么用 devicectl 传启动参数？

放在 `--` 后面。不加的话，devicectl 会把你的参数当成它自己的选项，然后报错退出。

### 怎么在 Mac 上给 iPhone App 截图？

在 App 里加一个仅限 DEBUG 的路由，用 `drawHierarchy` 渲染主窗口并返回 JPEG，然后用 curl 取回来。视频层和摄像头层不会出现在这种快照里。

### devicectl 为什么提示 device was not unlocked？

因为手机处于锁屏状态，常见原因是重新安装把 App 关了，之后自动锁定生效。把测试机的自动锁定设为永不，并解锁手机。

### AI 智能体能在真机 iPhone 上测试我的 iOS App 吗？

能，前提是你给它命令：用 xcodebuild 和 devicectl 构建、安装，通过调试 API 跳转页面并截图，再读这些图片。我的 App 就是这样，真机检查的大部分是 Claude Code 完成的。

### 怎么从真机上 App 的容器里拷贝文件？

用 `xcrun devicectl device copy from --domain-type appDataContainer --domain-identifier <bundle-id> --source Documents/<path> --destination <local path>`。`copy to` 则是反方向。

## 下一步

这套方法依赖的工程配置，请看[在 AI 编程智能体里使用 XcodeGen](/blogs/xcodegen-ai-coding-agent-project-yml)。调试路由所在的服务器，在[在 Swift iOS App 里搭建 MCP 服务器](/blogs/swift-ios-app-mcp-server-wifi)里有介绍；智能体调用的审查检查，则在[让 AI 视频智能体审查自己的剪辑](/blogs/ai-video-agent-self-review-edits)里。这套测试环境是为 [Subclip](subclip:inline-device-testing) 的 iPhone 版 AI Video Editor 搭建的。
