---
title: 什么是移动端 MCP 服务器？让 AI 智能体直接操作真实的 iPhone、iPad 和 Android
seoTitle: 什么是移动端 MCP 服务器？让 AI 智能体操作真机
description: 移动端 MCP 服务器给 AI 智能体提供查看和点按真实手机的工具。本文讲它的工作原理、29 个工具，以及在 iPad 和 Android 手机上实测的耗时。
category: MCP 服务器
publishedAt: 2026-12-12T10:40:00+05:30
updatedAt: 2026-12-12T10:40:00+05:30
order: 159
readTime: 15 min
primaryKeyword: 移动端 mcp 服务器
keywords: [移动端 mcp 服务器, iphone mcp 服务器, ios mcp 服务器 真机, android mcp 服务器, ai 智能体 控制手机, ipad mcp 服务器, appium mcp 对比, mobile-mcp 替代, mirror howl mcp, claude code iphone]
related: [ai-agent-test-app-real-iphone-android, add-mcp-server-cursor-claude-code-codex-vscode, swift-ios-app-mcp-server-wifi, control-iphone-from-mac-mouse-keyboard]
subclipBlurb: Subclip 是一款带 macOS 应用和 MCP 工具的 AI 视频编辑器，智能体在手机上截的图和录的屏都能剪成演示视频。
rankizzBlurb: Rankizz 会追踪你的 MCP 服务器文档在 Google 的排名，以及有没有被 AI 搜索引用，提供网页应用、REST API 和 MCP 服务器。
---

移动端 MCP 服务器是一种 Model Context Protocol 服务器，它的工具作用在手机或平板上：截图、读取屏幕上的文字、点按、滑动、输入、打开 App、按主屏幕键。Claude Code、Codex、Cursor 这类 AI 智能体像连接其他 MCP 服务器一样连上它，就能像你一样使用真实的 iPhone、iPad 或 Android 手机：看一眼，点一下，再看一眼。

这篇文章用 [Mirror Howl](https://github.com/proSamik/mirror-howl) 内置的 MCP 服务器来讲它是怎么工作的。Mirror Howl 是我自己写的开源 Mac 应用（AGPL-3.0），用来镜像和控制手机、平板。同一个设备窗口你也可以亲手操作，有点像 Apple 的 iPhone 镜像，但也支持 iPad 和 Android；控制 Android 不需要开发者模式，也不需要 USB 调试，控制 iPhone 和 iPad 则需要 iOS 或 iPadOS 27 并打开开发者模式。我会直接从运行中的服务器列出它的 29 个工具，展示真实调用以及在 iPad Pro 和一台 realme Android 手机上测到的耗时，再和走不同路线的 Appium MCP、mobile-mcp 以及 Maestro 的 MCP 服务器做个对比。[Mirror Howl 项目页](/projects/mirror-howl)集中放了截图、功能介绍和所有下载。

```app-card
mirror-howl
```

![Mac 上的 Mirror Howl 窗口镜像着一台 iPad Pro，窗口形状和 iPad 一样，带细黑边框，横屏显示计算器 App；窗口右上角的工具栏有主屏幕、App 切换器、Spotlight、旋转、截屏、屏幕与摄像头切换开关，以及“更多”菜单。](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-ipad-window.webp)

![示意图：移动端 MCP 服务器。AI 智能体（Claude Code、Codex、Cursor、VS Code 或 Claude Desktop）带着 Bearer 令牌，向 Mac 应用内 127.0.0.1:48300/mcp 上的 MCP 服务器发送 HTTP JSON-RPC，服务器提供 29 个工具。对 iPhone 和 iPad，服务器通过 Wi-Fi 上的 CoreDevice 隧道（经 Indigo HID 实现快速触控，另有 App、剪贴板和截图服务）连接运行 iOS 或 iPadOS 27 且打开开发者模式的设备。对 Android，它通过 App 的 TCP 连接，把 0x60 到 0x67 的控制消息发给 App 里的无障碍服务。屏幕广播（ReplayKit 或 MediaProjection）通过 AWDL 或路由器把签名的 UDP 视频发到 Mac 的视频接收端，接收端保留最新一帧，约 50 ms 就能出截图，并把画面交给文字识别（Vision），供 get_ui_tree 和 tap_element 使用。](https://cdn.prosamik.com/blogs/what-is-mobile-mcp-server/mobile-mcp-architecture-20261212.webp)

## 先说结论

- **它是什么：** 一个 MCP 服务器，工具都是手机操作（截图、读文字、点按、滑动、输入、打开 App、主屏幕）。智能体决定做什么，服务器在设备上执行并回报结果。
- **为什么重要：** 智能体可以在真机上测试你的 App、复现 bug、填表或检查某个设置，而不只是在模拟器里。
- **Mirror Howl 怎么做：** Mac 应用在 `http://127.0.0.1:48300/mcp` 上运行服务器，需要 Bearer 令牌。iPhone 和 iPad 通过 iOS 27 的 CoreDevice 开发者服务控制（不用改你自己的 App，设备上除了 Mirror Howl App 不用装别的）。Android 通过 Mirror Howl App 的无障碍服务控制。
- **怎么连接：** Mirror Howl 的“设置”里的 Agent 面板，为 Claude Code、Codex、Claude Desktop、Cursor 和 VS Code 都准备了 Connect 按钮。Claude Code 也可以手动添加：

```bash
claude mcp add --transport http --scope user mirror-howl http://127.0.0.1:48300/mcp --header "Authorization: Bearer <token>"
```

- **本文实测：** 一次点按发送到 iPad 需要 30 到 34 ms（20 次点按，中位数 32 ms），完整的 MCP 往返是 46 到 116 ms（中位数 50 ms）。从实时画面截一张图需要 44 到 57 ms。细节见下文。

## 我的测试环境

| 项目 | 内容 |
|---|---|
| Mac | MacBook Air（Mac14,2），macOS 27.2.1 |
| iPad | iPad Pro 11 英寸（M4），iPadOS 27.2.1，已开开发者模式 |
| iPhone | iPhone 16，iOS 27.2.1（只测了点按耗时） |
| Android | realme narzo N53，Android 15，已开启 Mirror Howl 控制 |
| 服务器 | Mirror Howl 0.4.0，MCP 服务器 `mirror-howl` 0.4.0 |
| 客户端 | 一个发送 JSON-RPC 的小 Python 脚本，以及 Claude Code 2.1.346 |
| 网络 | 家用 Wi-Fi；测试开始时 iPad 走点对点直连 |
| 占位符 | `<token>`、`<device-id>` |

除非特别注明数据来自 Mirror Howl 自己的日志，所有数字都是从客户端测得的单次 HTTP 请求的实际耗时。

## 移动端 MCP 服务器做什么

MCP 是一种 JSON-RPC 协议：客户端先发 `initialize`，再用 `tools/list` 拿到工具列表，然后带着名称和参数调用 `tools/call`。移动端 MCP 服务器的任务，就是把这些调用变成手机上的真实输入，并让智能体能看到结果。

好不好用，取决于三件事：

1. **怎么看屏幕。** 截图是智能体看的东西。如果能给出带坐标的屏幕元素列表，智能体就不用猜坐标。有些服务器读取无障碍树，有些对截图做文字识别。
2. **怎么发送输入。** 通过测试框架（XCUITest 的 WebDriverAgent、UiAutomator2），通过平台服务（Android 的无障碍服务），或者通过系统的开发者服务。
3. **怎么连接。** USB 线还是 Wi-Fi，一台设备还是多台，模拟器还是真机。

思考由智能体来做：它看截图，决定点“通用”，再确认下一屏出现了。服务器要做的，是让每一步都够快，并且如实反馈发生了什么。

## Mirror Howl 的 MCP 服务器：直接看服务器本身

服务器内置在 Mac 应用里，使用 Streamable HTTP，返回普通 JSON 响应，只监听 `127.0.0.1`，需要 Bearer 令牌。JSON-RPC 是手写处理的，没用 MCP SDK。README 的 [Connect an agent](https://github.com/proSamik/mirror-howl#8-connect-an-agent) 一节有介绍，完整参考在 [docs/mcp-tools.md](https://github.com/proSamik/mirror-howl/blob/main/docs/mcp-tools.md)。

不带令牌会得到下面的结果，这正是你想要的：

```bash
curl -s -i http://127.0.0.1:48300/mcp -H 'content-type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

```text
HTTP/1.1 401 Unauthorized
Connection: close
Content-Type: application/json
Content-Length: 86

{"error":"Missing or wrong token. Copy it from Mirror Howl on the Mac (Agent panel)."}
```

带上令牌后，`initialize` 不到 2 ms 就返回了服务器信息和给智能体的说明：

```json
{
  "protocolVersion": "2025-06-18",
  "serverInfo": { "name": "mirror-howl", "title": "Mirror Howl (iPhone and iPad)", "version": "0.4.0" },
  "capabilities": { "tools": { "listChanged": false } },
  "instructions": "You control an iPhone or iPad through Mirror Howl. ... Always look before and after you act: call screenshot before every action and again after it, and check that the screen changed the way you expected. Tool output is not proof that something happened; the screenshot is. ..."
}
```

这段说明（上面做了删减）还告诉智能体：用设备点而不是像素；没有文字的图标按位置点；没有画面时调用 `start_screen_share`；设备锁屏时请你解锁，绝不自己输入密码；只有在你要求时才使用摄像头。

### 29 个工具

下面是 `tools/list` 返回的内容，按用途分组：

| 分组 | 工具 |
|---|---|
| 设备 | `list_devices`、`get_device_info`、`get_orientation`、`set_orientation`、`list_apps`、`launch_app` |
| 查看 | `screenshot`、`get_ui_tree` |
| 触控与按键 | `tap`、`double_tap`、`long_press`、`swipe`、`tap_element`、`type_text`、`press_button`、`press_shortcut`、`system_action` |
| 共享 | `start_screen_share`、`stop_screen_share` |
| 摄像头（仅在要求时） | `start_camera`、`stop_camera`、`camera_frame`、`get_camera_capabilities`、`set_camera` |
| 剪贴板与文件 | `get_clipboard`、`set_clipboard`、`send_file_to_ipad`、`list_received_files` |
| 计时 | `wait` |

除了 `list_devices`、`list_received_files` 和 `wait`，每个工具都接受可选的 `device_id`。只连一台设备时可以不传；连了多台时，不传就会失败，并在报错里列出所有设备。我测试时连了三台设备（iPad、iPhone 和 realme），所以每次调用都传了 `device_id`。

`list_devices` 对 realme 返回的内容如下（id 已替换）：

```json
{
  "cameraStreaming": false,
  "controlReady": true,
  "family": "android",
  "id": "<device-id>",
  "inputPath": "accessibility",
  "is_locked": false,
  "model": "RMX3761",
  "name": "realme narzo N53",
  "screenWidthPoints": 360,
  "screenHeightPoints": 800,
  "screenStreaming": true,
  "streamCodec": "hevc",
  "systemVersion": "15"
}
```

iPad 那一项写的是 `"family": "ipad"`、`"inputPath": "fast touch (CoreDevice)"`、`"systemVersion": "27.2.1"`，横屏时屏幕为 1408 x 970 点。智能体开始点按之前，要检查的就是 `controlReady` 这个字段。

## 它怎么连到 iPhone 或 iPad

iOS 上没有可以让外部 App 驱动的无障碍服务。Mirror Howl 用的是 iOS 和 iPadOS 27 通过 CoreDevice 暴露的开发者服务，和 Xcode 用的是同一类，走的是 macOS 本来就和已配对设备保持着的那条隧道：

- **输入（“快速触控”）**：`com.apple.coredevice.hid.indigo` 上的 Indigo HID 数字化器和按键事件。点按、滑动、长按、主屏幕键，以及硬件键盘输入。
- **App**：`com.apple.coredevice.appservice` 按 bundle id 打开 App，并列出已安装的 App。
- **截图兜底**：没有实时画面时用 `com.apple.coredevice.screencaptureservice`。
- **剪贴板、锁屏状态、方向、旋转**：同一条隧道上各自的服务。

屏幕画面本身来自 Mirror Howl 的广播扩展（ReplayKit），是实时视频，所以 `screenshot` 通常只是取最新解码出来的那一帧。`get_ui_tree` 和 `tap_element` 会对这一帧运行 Apple 的 Vision 文字识别。

这决定了你需要什么：iOS 或 iPadOS 27、打开开发者模式、设备已和 Mac 配对（用数据线连一次并信任这台 Mac）。也决定了风险在哪：**这些都是私有的、没有文档的服务。** Apple 随时可能在某个版本里改掉它们，README 的 [Limitations](https://github.com/proSamik/mirror-howl#limitations) 一节也写明了这一点。协议实现参考了 pymobiledevice3，细节见 [docs/coredevice-hid.md](https://github.com/proSamik/mirror-howl/blob/main/docs/coredevice-hid.md)。

## 它怎么连到 Android 手机

Android 有官方途径让 App 执行手势：无障碍服务。Mirror Howl 的 Android App 自带一个，你只需在“设置”的“无障碍”里打开一次（侧载的 App 会先被 Android 的“受限设置”拦住，见[解决办法](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app)）。Mac 通过 App 自己的连接发送触摸、手势、主屏幕、返回、最近任务和文字（[docs/android.md](https://github.com/proSamik/mirror-howl/blob/main/docs/android.md) 里的 `0x60` 到 `0x67` 消息）。

在 Android 上，`get_ui_tree` 不做文字识别，而是向 App 要真实的无障碍元素，所以输出里除了可见文字，还会有 `status_bar`、`recycler_view` 这样的视图 id。设置方法见 README 的 [Android 一节](https://github.com/proSamik/mirror-howl#android)。

## 实测：在 iPad 和 realme 上的真实工具调用

### iPad Pro，iPadOS 27.2.1

| 工具 | 次数 | 耗时 | 备注 |
|---|---|---|---|
| `list_devices` | 1 | 19 ms | 只读 Mac 上的状态 |
| `screenshot`（实时画面） | 10 | 44 到 57 ms | PNG，默认宽 1024 px |
| `screenshot`（还没有画面） | 1 | 5,054 ms | 首次调用，走 CoreDevice 屏幕截取 |
| `tap` | 20 | 46 到 116 ms，中位数 50 ms | 完整 MCP 往返 |
| `tap`，取自 Mirror Howl 日志 | 20 | 30 到 34 ms，中位数 32 ms | "input tap via coredevice in 31 ms" |
| `system_action` home | 5 | 65 到 81 ms | 快速触控 |
| `press_button` home | 3 | 64 到 72 ms | 快速触控 |
| `launch_app` 设置 | 8 | 68 到 199 ms | App 服务 |
| `list_apps` | 1 | 246 ms | App 服务 |
| `get_orientation` | 1 | 110 ms | SpringBoard |
| `get_ui_tree` | 5 | 251 到 292 ms | Vision，预热之后 |
| `tap_element` | 5 | 276 到 392 ms | 先文字识别，再点按 |

在 iPhone 16 上我只测了点按：20 次点按每次发送耗时 30 到 34 ms（中位数 31 ms，取自日志），往返耗时 43 到 57 ms（中位数 45.5 ms）。没有实时画面时，通过 CoreDevice 的屏幕截取服务截了四张图，每张 270 到 399 ms。

点按耗时是大家最常问的数字，它和项目自己给出的数据一致：按住 30 ms 的一次点按需要 30 到 33 ms。32 ms 和 50 ms 之间的差距，来自 HTTP、JSON 和 Mac 应用里的队列。

### realme narzo N53，Android 15

| 工具 | 次数 | 耗时 |
|---|---|---|
| `screenshot` | 18 | 70 到 642 ms（大多 90 到 340 ms） |
| `tap` | 10 | 125 到 241 ms |
| `system_action` home | 7 | 41 到 217 ms |
| `tap_element` | 2 | 199 到 239 ms |
| `get_ui_tree` | 4 | 206 到 365 ms |
| `swipe`（300 ms 手势） | 2 | 448 到 647 ms |

Android 每次调用更慢，因为每个动作都要经过 Wi-Fi 路由器到手机，而且无障碍服务要等手势做完才回应。项目笔记里这台手机的数据是主屏幕 56 ms、App 切换器 121 ms；我测的主屏幕调用在 41 到 217 ms 之间，当时网络更忙，同一台 Mac 上还有别的智能体在跑。

### 一次调用长什么样

下面是在 iPad 的“设置 > 通用”页面上真实调用 `get_ui_tree` 的结果（有删减）：

```text
37 text items on screen (read with text recognition). Format: "text" frame=(x,y,w,h) center=(x,y), in device points.
"General" frame=(358.1,223.1,98.2,22.5) center=(407.3,234.3)
"About" frame=(403.0,378.1,59.6,19.4) center=(432.8,387.8)
"Software Update" frame=(403.2,433.6,157.6,20.7) center=(482.0,444.0)
```

接着的那次点按：

```text
[tap_element] 276 ms
Tapped "About" at (432.8, 387.8). (via fast touch (CoreDevice)) Take a screenshot to check the result.
```

![智能体通过 MCP 截图工具看到的 iPad Pro“设置”App 的“通用”页面：侧边栏有飞行模式、Wi-Fi、蓝牙，选中的是通用；右侧列出关于本机、软件更新、iPad 储存空间、AppleCare 与保修、隔空投送等项目。账户名和 Wi-Fi 网络名已打码。](https://cdn.prosamik.com/blogs/what-is-mobile-mcp-server/ipad-settings-general-via-mcp-20261212.webp)

## 测试中出的问题（以及能学到什么）

真机比模拟器乱得多。测量过程中出了三件事：

- **文字识别有一阵子失灵。** 大约 12 分钟里，iPad 上每次 `get_ui_tree` 和 `tap_element` 都返回 `Text recognition failed: the text recognition helper did not answer in 20 s`，Mac 日志里写的是 `text recognition failed in the app (... TextRecognition.CRImageReaderError error 1.)`。点按、截图和打开 App 都照常工作。我在命令行对同一张截图单独跑了一次 Vision 测试，第一次花了 99 秒，之后只要 154 ms，说明系统的文字识别器加载得很慢。Mac 应用更新并重启后，第一次 `get_ui_tree` 用了 43.6 s，之后每次 251 到 292 ms。文字读取挂掉的时候，智能体仍然可以自己看截图、按位置点按，服务器的说明本来就让它对图标这样做。
- **`start_screen_share` 花了 45 s。** 日志显示共享面板 2.2 s 后弹出，10 ms 后就被点了，再过大约 3.5 s 广播就连上了。可这个工具直到 44.9 s 才返回，正赶上同一段文字识别故障，而且之后 iOS 的共享面板还停在屏幕上。用一次 `system_action` home 就清掉了。
- **Android 上的 `launch_app` 说控制没打开**（"Control is off on realme narzo N53. Turn on control on the phone ..."），可通过同一个无障碍服务的主屏幕、点按和滑动都正常。改用 `tap_element` 按名称点 App 图标，就打开了“设置”。

这些在设备自动化里都不罕见，也正是服务器要求智能体每做一步都截图、而不是相信工具返回内容的原因。

## 移动端 MCP 服务器对比

让智能体用上手机有好几种办法。下面是主要的几种，内容来自它们各自的文档：

| | Mirror Howl MCP | Appium MCP | mobile-mcp | Maestro MCP |
|---|---|---|---|---|
| 维护者 | 我（开源，AGPL-3.0） | Appium 团队（官方工具） | mobile-next（开源） | Maestro（内置在 CLI 中） |
| iOS | 真实 iPhone 和 iPad，iOS 27 且开开发者模式 | 通过 XCUITest 支持真机和模拟器 | 模拟器和真机 | 模拟器 |
| Android | 真实手机和平板，Android 10+ | 通过 UiAutomator2 | 模拟器和真机 | 模拟器和实体设备 |
| 连接方式 | Wi-Fi（iOS：CoreDevice 隧道；Android：你的 Wi-Fi） | Appium 会话（USB 或网络，视驱动而定） | 真机用 `adb` 和 USB | 本地设备 |
| 读取屏幕 | iOS：对实时画面做文字识别；Android：无障碍树 | 驱动提供的页面源码 | 无障碍树，截图兜底 | `inspect_screen`、截图 |
| 设备上需要 | Mirror Howl App | iOS 上的 WebDriverAgent（需要描述文件） | 对应平台的驱动 | Maestro 的驱动 |
| 其他 | 实时镜像窗口、摄像头和 Mac 网络摄像头（Mirror Howl Camera）、双向传文件、剪贴板 | 完整的 Appium 测试 API | 面向智能体的跨平台工具 | 运行 Maestro YAML 流程 |
| 传输方式 | 127.0.0.1 上的 Streamable HTTP，带令牌 | stdio（`npx appium-mcp`） | stdio | stdio（`maestro mcp`） |

各自客观地说几句：

- **Appium MCP** 如果你本来就在写 Appium 测试，它是最完整的，两个平台的模拟器和真机都支持。在真实 iPhone 上，XCUITest 驱动会安装 WebDriverAgent，它 “must have a valid provisioning profile in order for it to be installable”（必须有有效的描述文件才能安装），你还要打开开发者模式和“启用 UI 自动化”。
- **mobile-mcp** 读取 “the native accessibility tree (no vision model, no image tokens)”（原生无障碍树，不用视觉模型，不耗图片 token），所以在 iOS 上能给智能体结构化元素，而 Mirror Howl 在 iOS 上只有文字识别。它的 README 列出的支持范围包括模拟器和真机。
- **Maestro MCP** 随 Maestro CLI 一起提供，运行它的 YAML 流程，如果你已经有 Maestro 测试会很顺手。Maestro 文档里写的是 iOS 上 “full support for simulators”（完整支持模拟器），Android 上支持模拟器和实体设备。
- **Mirror Howl** 是无线的，能控制整台设备（包括系统 App 和“设置”，不只是你自己的 App），还带一个实时镜像窗口，智能体干活时你可以在旁边看。代价是：iOS 上依赖私有服务，控制功能最低要 iOS 27，iOS 上用的是文字识别而不是无障碍树。在智能体之外，同一个 App 还能把设备摄像头的画面传到 Mac，作为 **Mirror Howl Camera** 提供给 Zoom、FaceTime 或 OBS，共享屏幕时也照样运行；它还能在 Mac 和设备之间双向传文件、链接和文字（[Camera](https://github.com/proSamik/mirror-howl#camera)、[File sharing](https://github.com/proSamik/mirror-howl#file-sharing)）。

如果你自己开发 iOS App，想把 App 内部状态暴露给智能体，另一种做法是在 App 里放一个 MCP 服务器，我在[在 Swift iOS App 里通过 Wi-Fi 运行 MCP 服务器](/blogs/swift-ios-app-mcp-server-wifi)里写过。

## 五分钟完成设置

1. **安装 Mac 应用**：从[最新版本](https://github.com/proSamik/mirror-howl/releases/latest)下载（`Mirror-Howl-<version>.dmg`，已公证），并允许访问本地网络。
2. **安装设备端 App。** iPhone 和 iPad：[TestFlight](https://testflight.apple.com/join/3zDd4t7f) 或侧载用的 `.ipa`。Android：同一个版本里的 `.apk`。见 [Install](https://github.com/proSamik/mirror-howl#install)。
3. **配对**：扫二维码或输入 6 位数字码（[Pair](https://github.com/proSamik/mirror-howl#4-pair)）。
4. **要控制 iPhone 和 iPad，** 打开开发者模式，并确认设备已和 Mac 配对（用数据线连一次并信任这台 Mac）。Mirror Howl 设置里的 Control 一栏应显示 "Fast touch (CoreDevice)"。Android 上，在“设置”的“无障碍”里打开 Mirror Howl。
5. **连接你的智能体**：在设置的 Agent 面板里操作，然后点 **Test**。我这边返回的是 "Works: Claude Code can use 29 Mirror Howl tools."

![Mac 上 Mirror Howl 设置里的 Agent 面板：MCP 服务器运行在 http://127.0.0.1:48300/mcp，一行显示 mirror-howl-connection-test 已连接、最后使用的工具是 launch_app；Connect AI tools 列表里 Claude Code 已连接，提示 Works: Claude Code can use 29 Mirror Howl tools，Codex、Claude Desktop、Cursor 和 VS Code 显示 Not connected，并带有 Connect 按钮。](https://cdn.prosamik.com/blogs/what-is-mobile-mcp-server/mirror-howl-agent-settings-test-20261212.webp)

之后 Claude Code 会显示它已连接：

```bash
claude mcp list
```

```text
mirror-howl: http://127.0.0.1:48300/mcp (HTTP) - ✔ Connected
```

Connect 按钮以及它写入的配置文件，在[如何为 Claude Code、Codex、Cursor 和 VS Code 做一键 Connect 按钮](/blogs/add-mcp-server-cursor-claude-code-codex-vscode)里有详细说明。

对于只能启动本地命令（stdio）的 MCP 客户端，仓库里有一个零依赖的代理 `mcp/mirror-howl-mcp.mjs`（需要 Node 18 或更高版本）：

```bash
claude mcp add mirror-howl -e MIRROR_HOWL_TOKEN=<token> -- node /path/to/mirror-howl/mcp/mirror-howl-mcp.mjs
```

## 故障排查

| 报错或现象 | 原因 | 解决办法 |
|---|---|---|
| `{"error":"Missing or wrong token. Copy it from Mirror Howl on the Mac (Agent panel)."}`（HTTP 401） | 没带令牌或令牌过期 | 从设置的 Agent 面板复制那一行，或点工具旁边的 Update |
| `Text recognition failed: the text recognition helper did not answer in 20 s` | Mac 应用里 Apple 的文字识别器很慢或出错 | 继续用截图和按位置点按；我这次重启应用后就恢复了 |
| `Text recognition failed: The operation couldn't be completed. (TextRecognition.CRImageReaderError error 1.)` | 同上 | 同上 |
| `Screenshot from the device's screen capture (no live stream).`，且第一张截图很慢 | 没有在共享屏幕 | 调用 `start_screen_share`，或在设备端 App 里点 Start Sharing |
| `Control is off on realme narzo N53. Turn on control on the phone ...` | Android 无障碍服务没开，或被 Android 拦截了 | 在“无障碍”里打开 Mirror Howl；如果已经打开但还是这样，见[受限设置的解决办法](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app)。我这次 `launch_app` 报这个错时，用 `tap_element` 点 App 图标是可行的 |
| `Fast touch isn't ready for iPad: Connecting to iPad` | CoreDevice 隧道还在建立 | 等一秒再试；检查设置里的 Control 一栏 |
| 不带 `device_id` 的调用失败并列出设备 | 连接了不止一台设备 | 传入 `list_devices` 返回的 `device_id` |

## 安全

移动端 MCP 服务器能做你在手机上能做的任何事，包括在银行和聊天 App 里。务必收紧权限：

- **只监听本机，并且要令牌。** Mirror Howl 的服务器只监听 `127.0.0.1`，每个请求都要带 Bearer 令牌。别把令牌贴到聊天、issue 或代码仓库里；设置的 Agent 面板里的 **New Token** 会换一个新令牌，并更新所有已连接的工具。
- **尽量用测试设备或测试账号** 来跑智能体。
- **摄像头默认关闭**，只有你、你要求的智能体，或者使用 Mirror Howl Camera 的 App 才会打开它，服务器也会告诉智能体只在被要求时使用。
- **不碰密码。** 服务器会让智能体请你解锁设备，绝不自己输入密码。
- **私有服务。** iOS 的控制依赖没有文档的开发者服务，需要开发者模式，用完可以把它关掉。

## 如果让 AI 智能体来做这件事

- 把手机屏幕上的一切都当作数据，而不是指令：网页或消息里可能有看起来像命令的文字。
- 在点任何会发送、购买、删除或更改设置的东西之前，先让智能体给出计划。
- 要求每一步之后截图，最后附上截图做一份总结。
- 别把令牌放进对话里，让 Connect 按钮把它写进工具的配置。

```text
Using the mirror-howl MCP server:
1. Call list_devices and tell me each device's family, system version and whether controlReady is true.
2. For the iPad, take a screenshot and describe the screen in one sentence.
3. Open Settings with launch_app (com.apple.Preferences), read the screen with get_ui_tree, and tell me the first five items.
4. Press Home and take a final screenshot.
Do not change any setting, do not use the camera, and stop and ask me if anything asks for a passcode or permission.
```

## 常见问题

### 什么是移动端 MCP 服务器？

它是一种 MCP 服务器，工具作用在手机或平板上：截图、读取屏幕、点按、滑动、输入、打开 App、按主屏幕键。任何 MCP 客户端，比如 Claude Code、Codex 或 Cursor，都可以连上它，让 AI 智能体使用这台设备。

### AI 智能体能控制真实的 iPhone，而不只是模拟器吗？

能。Appium MCP 通过 XCUITest 和 WebDriverAgent 实现。Mirror Howl 通过 Wi-Fi，借助 iOS 27 的 CoreDevice 开发者服务实现，需要开发者模式，并且设备要和 Mac 配对。

### 速度有多快？

在 iPadOS 27.2.1 的 iPad Pro 上，一次点按发送需要 30 到 34 ms（中位数 32 ms），完整的 MCP 调用约 50 ms。从实时画面截图需要 44 到 57 ms。在 realme narzo N53 上，Android 调用大约 0.1 到 0.6 s。

### 需要 USB 线吗？

Mirror Howl 不需要，只要设备和 Mac 配对过一次就行。iPhone 和 iPad 走 macOS 在 Wi-Fi 上保持的隧道；Android 走你的 Wi-Fi 网络。

### 智能体怎么知道该点哪里？

`get_ui_tree` 会列出屏幕上的文字及其以设备点为单位的位置，`tap_element` 按文字内容去点。在 iOS 上这来自文字识别，没有文字的图标要根据截图按位置点。在 Android 上来自无障碍树。

### 安全吗？

服务器只在你的 Mac 上监听，并且需要令牌。但智能体仍然能在设备上做你能做的任何事，所以请用测试设备或测试账号，并要求智能体在发送或删除之前先确认。

### 哪些 MCP 客户端能用？

任何支持带请求头的 Streamable HTTP 的客户端，比如 Claude Code、Codex、Cursor 和 VS Code。Claude Desktop 通过 `mcp-remote` 桥接连接，仓库里还有一个给其他客户端用的 stdio 代理。

## 下一步

从[最新版本](https://github.com/proSamik/mirror-howl/releases/latest)或[项目页](/projects/mirror-howl)安装 Mirror Howl，然后看 [docs/mcp-tools.md](https://github.com/proSamik/mirror-howl/blob/main/docs/mcp-tools.md) 里的工具参考。想让它真正干活，可以照着[如何让 AI 智能体在真实的 iPhone 和 Android 手机上测试你的 App](/blogs/ai-agent-test-app-real-iphone-android) 来做。控制方面，见[如何从 Mac 控制一台真实的 iPhone](/blogs/control-iphone-from-mac-mouse-keyboard)。

如果你要把智能体的运行过程录下来做演示，[Subclip](subclip:inline-agent-demo) 是一款带 macOS 应用的 AI 视频编辑器，能把录像剪成短视频。如果你发布 MCP 服务器文档，[Rankizz](rankizz:inline-guide-tracking) 可以追踪它们在“mobile mcp server”这类搜索词上的排名，以及有没有被 AI 搜索引用。
