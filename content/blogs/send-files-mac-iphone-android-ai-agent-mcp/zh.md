---
title: 如何用 AI 智能体（MCP）在 Mac 和 iPhone 或 Android 之间传文件
seoTitle: 用 AI 智能体（MCP）把文件发到 iPhone 或 Android
description: 让 Claude Code、Codex 或 Cursor 通过 MCP 服务器，把文件从 Mac 发到 iPhone、iPad 或 Android 手机，再把手机上的文件拿回来，附实测耗时。
category: MCP 服务器
publishedAt: 2026-12-12T12:30:00+05:30
updatedAt: 2026-12-12T12:30:00+05:30
order: 175
readTime: 14 min
primaryKeyword: mcp 发送文件到 iphone
keywords: [mcp 发送文件到 iphone, ai 智能体 传文件 android, claude code 发文件到 iphone, ai 智能体 发文件到安卓手机, mcp 文件传输 mac iphone, codex 发文件到手机, ai 智能体 从手机取文件, mac 终端发文件到 ipad, mirror howl mcp 文件, list_received_files]
related: [best-ways-transfer-files-android-to-mac-wireless, what-is-mobile-mcp-server, add-mcp-server-cursor-claude-code-codex-vscode, ai-agent-test-app-real-iphone-android]
subclipBlurb: Subclip 是一款 AI 视频编辑器，有 macOS 版和 MCP 工具，智能体从手机上拿下来的截图和录屏可以直接剪成一段简短的演示视频。
rankizzBlurb: Rankizz 会追踪你的开发教程在 Google 的排名，以及有没有被 AI 搜索引用，提供网页应用、REST API 和 MCP 服务器。
---

只要有一个带文件工具的 MCP 服务器，Claude Code、Codex 或 Cursor 这样的 AI 智能体就能把文件从 Mac 发到 iPhone、iPad 或 Android 手机，也能找到这些设备发回来的文件。本文用的是 [Mirror Howl](https://github.com/proSamik/mirror-howl)（[项目页](/projects/mirror-howl)）内置的 MCP 服务器：两个工具，`send_file_to_ipad`（从 Mac 发到任意已配对设备）和 `list_received_files`（设备发给 Mac 的文件），全部走局域网，不用云服务，也不用账号。

Mirror Howl 是我自己写的开源应用（AGPL-3.0）。最初是为了在 Mac 上镜像和控制手机、平板，文件共享是后来顺着长出来的功能。下面的一切都是今天在我自己的设备上跑的：通过 MCP 服务器做了一次模拟智能体的实测，附真实的 JSON 回复、耗时和校验和，另外还有同一天测的设备间传输数据。

```app-card
mirror-howl
```

![横屏 iPad Pro 上的 Mirror Howl 应用：顶部是已配对的 Mac，名称打了马赛克，标记为已配对、已连接，带一个忘记按钮；屏幕一栏有停止共享按钮；摄像头一栏的"把摄像头发送到 Mac"开关处于关闭状态，还有前置和后置选项；文件一栏展开，包括发送目标（那台 Mac，已打码）、发送文件或照片按钮、"将收到的照片和视频存入照片"开关、状态行"已收到 mh-agent-test-1MB 2.bin"，以及智能体从 Mac 发来的三个文件：mh-agent-test-1MB 2.bin、mh-agent-test-20MB.bin 和 mh-agent-test-1MB.bin。](https://cdn.prosamik.com/blogs/send-files-mac-iphone-android-ai-agent-mcp/ipad-mirror-howl-files-received-20261212.webp)

## 先说结论

- **安装并配对：** 从[最新版本](https://github.com/proSamik/mirror-howl/releases/latest)下载 Mirror Howl 的 Mac 应用和设备端应用（iPhone 和 iPad 用 TestFlight 或 IPA，Android 用 APK），然后用 6 位配对码配对。详见 [Install](https://github.com/proSamik/mirror-howl#install)。
- **连接智能体：** Mirror Howl 的 Settings > Agent 里有 **Connect** 按钮，支持 Claude Code、Codex、Claude Desktop、Cursor 和 VS Code（[Connect an agent](https://github.com/proSamik/mirror-howl#8-connect-an-agent)）。服务器地址是 `http://127.0.0.1:48300/mcp`，用 Bearer 令牌认证。
- **从 Mac 发到设备：** 智能体调用 `send_file_to_ipad`，传入 Mac 上的 `path`（最大 2 GB）；如果是生成的小文件，就传 `name` 加 `content_base64`（最大 20 MB）。别看名字，它对 iPhone 和 Android 一样有效。连了不止一台设备时，传入从 `list_devices` 拿到的 `device_id`。
- **从设备发到 Mac：** 在设备上用**共享 > Mirror Howl**，或者在应用里用 Files 和 Photos。智能体调用 `list_received_files` 查看 `~/Downloads/Mirror Howl` 里收到了什么、是谁发的。
- **文件存在哪：** iPhone 和 iPad 在"文件"App 的 我的 iPhone 或 我的 iPad > Mirror Howl > Received。Android 在 Download > Mirror Howl。Mac 在 `~/Downloads/Mirror Howl`。
- **今天的实测：** 20 MiB 文件，Mac 到 iPad 用时 1.65 秒，Mac 到 realme 用时 10.4 秒，realme 到 Mac 约 11.8 秒，SHA-256 校验和全部一致。

![示意图：AI 智能体如何通过 Mirror Howl 的 MCP 服务器传文件。AI 智能体（Claude Code、Codex、Cursor、VS Code）带着 Bearer 令牌，调用 Mirror Howl Mac 应用的 MCP 服务器（127.0.0.1:48300/mcp）上的 send_file_to_ipad 和 list_received_files。Mac 应用通过点对点 Wi-Fi 连接 iPhone 或 iPad，文件存到"文件"App 的 我的 iPad > Mirror Howl > Received；通过家里的 Wi-Fi 连接 Android 手机，文件存到 Download > Mirror Howl 以及应用的 Received 列表。设备发来的文件存在 Mac 的 ~/Downloads/Mirror Howl。通过 MCP 服务器用 20 MiB 随机数据实测，校验和一致：Mac 到 iPad 1.65 秒，Mac 到 realme 10.4 秒，realme 到 Mac 约 11.8 秒。](https://cdn.prosamik.com/blogs/send-files-mac-iphone-android-ai-agent-mcp/agent-mcp-file-tools-diagram-20261212.webp)

## 测试环境

| 项目 | 内容 |
|---|---|
| Mac | MacBook Air（Mac14,2），macOS 27.2.1 |
| iPad | iPad Pro 11 英寸（M4），iPadOS 27.2.1，Mirror Howl 已打开并在共享屏幕 |
| Android | realme narzo N53（RMX3761），Android 15，连 2.4 GHz Wi-Fi |
| Mirror Howl | Mac 应用 0.4.0，Android 应用 0.4.0（versionCode 4），MCP 服务器 `mirror-howl` 0.4.0 |
| 智能体客户端 | Claude Code 2.1.346（用 Connect 按钮连接），外加一个发送相同 JSON-RPC 调用的小 Python 脚本，方便给每次调用计时 |
| 测试文件 | 用 `/dev/urandom` 生成的 1 MiB 和 20 MiB 文件，外加一个 27 字节的文本笔记；测完后在 Mac、iPad 和手机上全部删除 |
| 占位符 | `<token>`、`<device-id>`、`<user>`、`<phone-ip>`、`<port>` |

耗时是在客户端测得的单次 MCP 请求的实际用时。设备之间的数据来自同一天早些时候另一次用 50 MB 文件的测试。

## 文件工具能做什么

Mirror Howl 的 MCP 服务器目前有 31 个工具（`tools/list` 在 17 毫秒内返回）。其中两个用于文件。下面是服务器对它们的描述，直接取自 `tools/list`：

```json
{
  "name": "send_file_to_ipad",
  "description": "Send a file to the device's Mirror Howl app; it is saved in Files, On My iPhone or On My iPad, Mirror Howl, Received. Give a path the Mac app can read, or name plus content_base64 for small files. The Mac opens the app if it is not connected. Max 2 GB.",
  "inputSchema": {
    "properties": {
      "content_base64": { "type": "string", "description": "File bytes, base64. For small files (up to 20 MB)." },
      "device_id": { "type": "string", "description": "Device id from list_devices. Optional when one device is connected." },
      "name": { "type": "string", "description": "File name when sending content_base64" },
      "path": { "type": "string", "description": "Path of the file on this Mac" }
    }
  }
}
```

```json
{
  "name": "list_received_files",
  "description": "Files the device sent to this Mac (saved in ~/Downloads/Mirror Howl), newest first.",
  "inputSchema": { "properties": {} }
}
```

完整参考见 [docs/mcp-tools.md](https://github.com/proSamik/mirror-howl/blob/main/docs/mcp-tools.md#tools)。其中对智能体比较重要的几点：

- `send_file_to_ipad`"对 iPhone 同样有效"，实际上对 Android 也有效。`path` 必须是 Mac 应用能读取的路径。
- `list_received_files` 不接受 `device_id`：它列出所有设备发来的文件，最新的在前，已知时会带上 `from`（设备名）和 `deviceId`。
- 别人在设备上用**共享 > Mirror Howl**（从照片、文件或任意应用）分享的文件，会通过共享扩展自己的连接传过来，同样出现在 `list_received_files` 里。
- 没有"从手机拉取文件"的工具。想把文件从设备上拿下来，得有人在设备上分享它：可以是你，也可以是智能体自己，用 Mirror Howl 同样提供的点按和滑动工具去操作设备屏幕。

其余 29 个工具（截图、点按、输入、应用、剪贴板、摄像头、录屏）在[什么是移动端 MCP 服务器？](/blogs/what-is-mobile-mcp-server)里有介绍。

## 第 1 步：安装 Mirror Howl 并配对设备

1. 从[最新版本](https://github.com/proSamik/mirror-howl/releases/latest)下载 `Mirror-Howl-<version>.dmg`，打开后把应用拖进"应用程序"文件夹。
2. 在 iPhone 或 iPad 上，加入 README 里链接的 TestFlight 测试，或者侧载 IPA。在 Android 上，安装同一个版本里的 APK。
3. 在 Mac 上点 **Pair New Device**，然后在设备上扫描二维码或输入 6 位配对码。

传文件不需要在 iPhone 和 iPad 上开启开发者模式，也不需要在 Android 上开启无障碍服务。只有从 Mac 控制设备时才需要这些（[Set up fast touch](https://github.com/proSamik/mirror-howl#set-up-fast-touch-iphone-and-ipad)）。传文件也不需要共享屏幕：这次测试的每次发送中，realme 都是 `"screenStreaming": false`。

**如果 Mac 上看不到设备：** 两边必须在同一个网络里，而且 Mac 应用需要本地网络权限（系统设置 > 隐私与安全性 > 本地网络）。

## 第 2 步：把智能体连到 MCP 服务器

在 Mac 应用里打开 Settings（Command-逗号）> Agent，点你所用工具旁边的 **Connect**。对 Claude Code，它会调用 Claude Code 自己的 CLI；对 Codex，它会在 `~/.codex/config.toml` 里加一个表；对 Cursor，它会写入 `~/.cursor/mcp.json`。它会保留你已有的其他服务器，并在原文件旁边存一份备份。**Test** 会做一次真实的 MCP 握手。

如果想给 Claude Code 手动配置（从 Agent 面板复制令牌，别把它粘贴到对话里）：

```bash
claude mcp add --transport http --scope user mirror-howl http://127.0.0.1:48300/mcp --header "Authorization: Bearer <token>"
```

检查一下：

```bash
claude mcp list | grep mirror-howl
```

```text
mirror-howl: http://127.0.0.1:48300/mcp (HTTP) - ✔ Connected
```

Connect 按钮如何为每个工具写配置，可以看[如何为 Claude Code、Codex、Cursor 和 VS Code 做一键 Connect 按钮](/blogs/add-mcp-server-cursor-claude-code-codex-vscode)。没有令牌时，服务器会返回 HTTP 401 和 `Missing or wrong token. Copy it from Mirror Howl on the Mac (Agent panel).`

## 第 3 步：找到设备 ID

连了不止一台设备时，每次发文件都需要 `device_id`。`list_devices` 在 19 毫秒内返回了两台设备（ID 已替换，其他字段已精简）：

```json
[
  {
    "family": "android",
    "id": "<realme-device-id>",
    "iPadAppConnected": true,
    "model": "RMX3761",
    "name": "realme narzo N53",
    "screenStreaming": false,
    "systemVersion": "15"
  },
  {
    "family": "ipad",
    "id": "<ipad-device-id>",
    "iPadAppConnected": false,
    "model": "iPad16,3",
    "name": "iPad",
    "screenStreaming": true,
    "systemVersion": "27.2.1"
  }
]
```

`iPadAppConnected`（不管是哪类设备，字段都叫这个名字）表示设备端应用自己的连接是否已建立。这里 iPad 是 `false`，尽管它的屏幕正在推流。没关系：如果应用没连上，`send_file_to_ipad` 会先把它打开。

## 第 4 步：从 Mac 把文件发到 iPad 和手机

### 测试文件

```bash
dd if=/dev/urandom of=mh-agent-test-1MB.bin bs=1m count=1
shasum -a 256 mh-agent-test-1MB.bin
```

```text
1048576 bytes transferred in 0.002464 secs (425558442 bytes/sec)
c7848ccab138695c20a788ab6360f4227173c39723b5870a6a11cb86bb744e65  mh-agent-test-1MB.bin
```

随机数据没法压缩，网络传输就没有捷径可走。文件名用 `mh-agent-test-...` 开头，是因为 Mirror Howl 的测试清理钩子认这个前缀（[Testing on real devices](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md#testing-on-real-devices)）。

### 调用

智能体发送的 `tools/call` 是这样的：

```json
{"jsonrpc": "2.0", "id": 2, "method": "tools/call",
 "params": {"name": "send_file_to_ipad", "arguments": {"device_id": "<ipad-device-id>", "path": "/Users/<user>/mh-agent-test-1MB.bin"}}}
```

iPad 在 958 毫秒后回复：

```json
{
  "id": 2,
  "jsonrpc": "2.0",
  "result": {
    "content": [
      { "type": "text", "text": "Sent mh-agent-test-1MB.bin to iPad. It is in Files, On My iPad, Mirror Howl, Received, as mh-agent-test-1MB.bin." }
    ],
    "isError": false
  }
}
```

同一个文件发到 realme 用了 1,177 毫秒：

```json
{
  "content": [
    { "type": "text", "text": "Sent mh-agent-test-1MB.bin to realme narzo N53. It is in Files, On My Android, Mirror Howl, Received, as mh-agent-test-1MB.bin." }
  ],
  "isError": false
}
```

回复对 Android 也沿用了 iPhone 的说法。实际上手机上的文件在 `Download/Mirror Howl`，下一步的检查会证明这一点。

### 全部耗时

| 调用 | 目标 | 大小 | 耗时 | 速率 |
|---|---|---|---|---|
| `send_file_to_ipad`（path），应用尚未连接 | iPad | 1 MiB | 958 毫秒 | |
| `send_file_to_ipad`（path），应用已连接 | iPad | 1 MiB | 74 毫秒 | |
| `send_file_to_ipad`（path） | iPad | 20 MiB | 1,650 毫秒 | 12.1 MiB/s，约 100 Mbit/s |
| `send_file_to_ipad`（path） | realme | 1 MiB | 1,177 毫秒 | |
| `send_file_to_ipad`（path） | realme | 20 MiB | 10,388 毫秒 | 1.9 MiB/s，约 16 Mbit/s |
| `send_file_to_ipad`（`content_base64`） | realme | 27 字节 | 76 毫秒 | |
| `list_received_files` | Mac | | 2 毫秒 | |
| `list_devices` | Mac | | 19 毫秒 | |

调用会等到设备存好文件才返回，所以这些都是端到端的耗时。iPad 快，是因为 Mirror Howl 在条件允许时会通过点对点 Wi-Fi 直连 iPhone 和 iPad（[Direct link vs router](https://github.com/proSamik/mirror-howl#direct-link-vs-router)）。realme 连的是 2.4 GHz 的 Wi-Fi 4，要经过路由器，它的 16 Mbit/s 和[在 Android 和 Mac 之间传文件的最佳方法](/blogs/best-ways-transfer-files-android-to-mac-wireless)里 200 MiB 的测试结果一致（104.6 秒，同样约 16 Mbit/s）。

同名文件发两次不会覆盖：第二次发到 iPad 的 1 MiB 文件存成了 `mh-agent-test-1MB 2.bin`，回复里也写明了（"as mh-agent-test-1MB 2.bin"）。

### 检查文件是否完整

在手机上，通过无线调试检查（可选；用 Mirror Howl 不需要 adb）：

```bash
adb -s <phone-ip>:<port> shell 'cd "/sdcard/Download/Mirror Howl" && sha256sum mh-agent-test-1MB.bin mh-agent-test-20MB.bin && cat mh-agent-test-note.txt'
```

```text
c7848ccab138695c20a788ab6360f4227173c39723b5870a6a11cb86bb744e65  mh-agent-test-1MB.bin
6f56068ed4639d7c925dff143341ee68d7d1ccf15c032d9c40680e2f95db4338  mh-agent-test-20MB.bin
Hello from the agent test.
```

在 iPad 上，文件位于应用的 Documents 文件夹，"文件"App 把它显示为 我的 iPad > Mirror Howl > Received。用 Xcode 的 `devicectl` 可以列出内容，并把文件拷回来核对：

```bash
xcrun devicectl device info files --device <udid> --domain-type appDataContainer \
  --domain-identifier com.prosamik.mirrorhowl --subdirectory Documents
xcrun devicectl device copy from --device <udid> --domain-type appDataContainer \
  --domain-identifier com.prosamik.mirrorhowl --source Documents/Received/mh-agent-test-20MB.bin --destination ipad-20.bin
shasum -a 256 ipad-20.bin
```

```text
Name                             URL Resources                   Size       Modification date
------------------------------   -----------------------------   --------   -----------------
Received                         Writable, Readable, Directory   96 bytes   12/12/26, 14:14
Received/mh-agent-test-1MB.bin   Writable, Readable              1 MB       12/12/26, 14:14

6f56068ed4639d7c925dff143341ee68d7d1ccf15c032d9c40680e2f95db4338  ipad-20.bin
```

每个校验和都和原文件一致。在 iPad 的"文件"App 里看到的是这样：

![横屏 iPad Pro 上的"文件"App，位于 我的 iPad > Mirror Howl > Received：智能体通过 Mirror Howl 的 MCP 服务器从 Mac 发来的三个 BIN 文件，mh-agent-test-...2.bin（1 MB，今天 14:15）、mh-agent-test-1MB.bin（1 MB，今天 14:14）和 mh-agent-test-...B.bin（21 MB，今天 14:15），侧边栏显示最近使用、共享、iCloud 云盘、我的 iPad、最近删除和标签。](https://cdn.prosamik.com/blogs/send-files-mac-iphone-android-ai-agent-mcp/ipad-files-app-mirror-howl-received-20261212.webp)

## 第 5 步：用 list_received_files 拿到手机上的文件

有人在设备上分享文件时，文件才会传到 Mac：在 Mirror Howl 应用里用 **Files > Send to Mac**，或者在照片、文件、浏览器或任意应用里用**共享 > Mirror Howl**。我把那个 20 MiB 的文件从 realme 发了回来。正常是人去点共享；我为了让开始时间精确，通过 adb 用了应用的测试钩子（`--es mirrorhowl.sendTo mac` 会跳过 Send to 列表）：

```bash
adb -s <phone-ip>:<port> shell am start -a android.intent.action.SEND -t application/octet-stream \
  --eu android.intent.extra.STREAM content://media/external/downloads/<id> --grant-read-uri-permission \
  --es mirrorhowl.sendTo mac -n com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.ui.MainActivity
```

```text
Warning: Activity not started, intent has been delivered to currently running top-most instance.
```

这个警告无害：应用本来就开着，直接接收了这次分享。然后智能体轮询 `list_received_files`。它在 2 毫秒内返回（ID 和路径已替换）：

```json
[
  {
    "deviceId": "<realme-device-id>",
    "from": "realme narzo N53",
    "name": "mh-agent-test-20MB.bin",
    "path": "/Users/<user>/Downloads/Mirror Howl/mh-agent-test-20MB.bin",
    "receivedAt": 818757987.205787,
    "size": 20971520
  },
  {
    "from": "",
    "name": "Screenshot_20261211-203843.png",
    "path": "/Users/<user>/Downloads/Mirror Howl/Screenshot_20261211-203843.png",
    "receivedAt": 818743131.656568,
    "size": 760418
  }
]
```

关于这个列表，智能体应该知道两件事：

- `receivedAt` 用的是 Apple 的参考日期格式：从 2001 年 1 月 1 日 UTC 起算的秒数。加上 978,307,200 就是 Unix 时间戳。这里是当地时间 14:16:27.21；分享开始于 14:16:15.43，所以 **20 MiB 从 realme 传到 Mac 用了约 11.8 秒**（约 14 Mbit/s）。
- `from` 可能为空，比如上面那张截图，这时 `deviceId` 也会缺失。别假设每条记录都写明了发送方。

Mac 上这个文件的校验和也一致：

```bash
shasum -a 256 ~/Downloads/Mirror\ Howl/mh-agent-test-20MB.bin
```

```text
6f56068ed4639d7c925dff143341ee68d7d1ccf15c032d9c40680e2f95db4338  /Users/<user>/Downloads/Mirror Howl/mh-agent-test-20MB.bin
```

### 想自己计时的话，一个最小客户端

下面是我用的脚本的大致结构。它只用 Python 标准库，并从环境变量读取令牌，所以令牌不会出现在 shell 历史里：

```python
import json, os, time, urllib.request

URL = "http://127.0.0.1:48300/mcp"
HEADERS = {"Authorization": "Bearer " + os.environ["MIRROR_HOWL_TOKEN"],
           "content-type": "application/json", "accept": "application/json, text/event-stream"}

def rpc(method, params=None, _id=[0]):
    _id[0] += 1
    body = json.dumps({"jsonrpc": "2.0", "id": _id[0], "method": method, "params": params or {}}).encode()
    start = time.perf_counter()
    reply = urllib.request.urlopen(urllib.request.Request(URL, data=body, headers=HEADERS), timeout=600).read()
    return (time.perf_counter() - start) * 1000, json.loads(reply)

rpc("initialize", {"protocolVersion": "2025-06-18", "capabilities": {}, "clientInfo": {"name": "timer", "version": "1"}})
ms, reply = rpc("tools/call", {"name": "send_file_to_ipad",
                               "arguments": {"device_id": "<device-id>", "path": os.path.abspath("mh-agent-test-1MB.bin")}})
print(f"{ms:.0f} ms", reply["result"]["content"][0]["text"])
```

## 设备之间：经过 Mac 中转，或者关掉 Mac 直接传

MCP 工具负责在 Mac 和设备之间传文件。设备之间也能互传，当智能体把文件放到了一台设备上，而你想要在另一台上用时，这就很方便。在设备上用**共享 > Mirror Howl**（或者应用里的 Files 和 Photos），如果能发送的目标不止 Mac，就会弹出 **Send to** 列表。README 的 [File sharing](https://github.com/proSamik/mirror-howl#file-sharing) 一节有介绍，协议细节在 [docs/file-sharing.md](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md)。

![示意图：设备之间传文件，经过 Mac 中转，或者关掉 Mac 直接传。左侧面板，Mac 应用运行中：realme（Android）和 iPad 都连到 Mac，Mac 中转文件但不留副本，走普通 TCP，用各设备的配对令牌认证；用 50 MB 实测，realme 到 iPad 13.2 秒（约 3.8 MB/s），iPad 到 realme 24 到 29 秒（1.7 到 2.0 MB/s）。右侧面板，Mac 应用已退出：Mac 显示为灰色，它之前已经把密钥发给了两台设备，realme 和 iPad（Mirror Howl 已打开）通过 Bonjour 发现彼此，用每对设备专属的密钥和 AES-256-GCM 加密直连，显示为 realme (direct)；用 50 MB 实测，realme 到 iPad 10.7 秒（约 4.7 MB/s），iPad 到 realme 9.4 秒（约 5.3 MB/s）。](https://cdn.prosamik.com/blogs/send-files-mac-iphone-android-ai-agent-mcp/device-to-device-through-mac-or-direct-20261212.webp)

### 经过 Mac 中转

Mac 应用运行时，默认选中的是 Mac，其他已连接的设备列在它下面。选中其中一台，Mac 就通过那台设备的连接把文件转过去。Mac 不保存文件，所以中转的文件不会出现在 Mac 的 `list_received_files` 里。内存占用保持平稳：待发出的数据超过 8 MB 时，Mac 会暂停从发送方读取（[Through the Mac](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md#through-the-mac)）。

用 50 MB 文件实测，校验和一致：

- **realme 到 iPad：** 13.2 秒，约 3.8 MB/s。
- **iPad 到 realme：** 24 到 29 秒，1.7 到 2.0 MB/s。

### 关掉 Mac 直接传

Mac 应用退出后，Send to 里的 Mac 会变灰，并列出它在网络上找到的已配对设备，显示为"realme (direct)"。两台设备用 Mac 之前给它们的密钥互相连接（[Directly](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md#directly)）。iPhone 和 iPad 之间甚至可以不经过路由器，直接用点对点 Wi-Fi 连接。

Mac 应用退出状态下，用 50 MB 文件实测，校验和一致：

- **realme 到 iPad：** 10.7 秒，约 4.7 MB/s。
- **iPad 到 realme：** 9.4 秒，约 5.3 MB/s。

两个方向上直连都比中转快，因为文件只过一次 Wi-Fi，而不是两次。

有两个限制：iPhone 或 iPad 只有在打开 Mirror Howl 时才能直接接收文件（iOS 不允许应用在后台监听，所以 Send to 会提示"Open Mirror Howl on iPad to receive"）；两台设备要能直连，必须在对方配对之后，各自至少连过一次 Mac。

### 作为对比：更大文件的 Mac 测试

之前在同一台 realme、同样 2.4 GHz Wi-Fi 下用 200 MiB 随机数据的测试：**Mac 到 realme 104.6 秒（约 16 Mbit/s）**，**realme 到 Mac 约 74 秒（约 23 Mbit/s）**。瓶颈是手机的 Wi-Fi，而不是应用。

## 链接和文本，像 AirDrop 一样

链接和纯文本的传输路径和文件一样。从 Safari 或 Chrome 分享网页，或者从笔记应用分享一段文字，用**共享 > Mirror Howl**，然后在 Send to 里选目标（[Links and text](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md#links-and-text)）。

| 接收方 | 链接 | 文本 |
|---|---|---|
| Mac | 在默认浏览器中打开（Received Files 里的 Open Links 开关可以关掉这个行为），并加入列表 | 放进剪贴板，并加入列表 |
| iPhone、iPad | 应用在前台时在浏览器中打开，并加入列表 | 加入列表 |
| Android | 加入列表；应用在后台时弹出通知 | 加入列表；应用在后台时弹出通知 |

每台设备都会在 Received 列表里保留最新的 100 条，带 **Open** 或 **Copy** 按钮。没有给设备发链接的 MCP 工具；如果是文本，智能体可以改用设备上的 `set_clipboard`。

## 安全

能往你手机上放文件的智能体，值得多想一想。下面是 Mirror Howl 的做法，来自 [Privacy](https://github.com/proSamik/mirror-howl#privacy) 和 [docs/file-sharing.md](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md)：

- **MCP 服务器只监听 `127.0.0.1`，并且需要 Bearer 令牌。** 你网络里的其他设备都调用不了 `send_file_to_ipad`。Settings > Agent 里的 **New Token** 会更换令牌，并更新所有已连接的工具。
- **只接受已配对的设备。** 配对用一次性的 6 位配对码，并给设备一个很长的随机令牌。
- **直连使用每对设备专属的密钥。** Mac 用一个随机主密钥和两台设备的令牌（HKDF-SHA256），为每一对设备派生一个密钥。只有 Mac 能生成它，任何一台设备重新配对都会让它改变。
- **直连用 AES-256-GCM 加密。** 双方先证明自己知道密钥（对新生成的 nonce 做 HMAC-SHA256），然后每一帧都用按方向区分的密钥和计数器 nonce 加密，所以重放、丢失或乱序的帧都会让连接关闭。监听端会拒绝未知设备，同一地址每分钟最多 10 个连接，握手失败 3 次后封禁该地址 5 分钟（[Limits on the listener](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md#limits-on-the-listener)）。
- **经过 Mac 的连接不加密。** Mac 到设备以及中转传输都是局域网里的普通 TCP，用配对令牌认证。请在你信任的网络里使用（[Limitations](https://github.com/proSamik/mirror-howl#limitations)）。
- **撤销就是 Forget。** 在 Mac 上点 Forget 会移除设备，其他设备一连上就会拿到新的列表。文档里写明的限制是：一直不连 Mac 的设备，在下次连接之前会保留旧列表（[Revocation](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md#revocation)）。
- **只会打开 http 和 https 链接。** 其他任何东西（`javascript:`、`file:`、`intent:`、自定义 scheme）只显示、可复制，绝不打开。文本上限 100 KB，标题上限 2,048 个字符，空白文本直接拒绝。
- **文件永远不会被覆盖。** 第二个同名文件会变成"name 2"。在 Android 上，文件在传完之前会以隐藏的 `.pending-...` 名称存放。

## 如果让 AI 智能体来做这件事

文件工具很简单，也正因为简单，才更要把智能体管紧一点：

- **指定它能从哪个文件夹发文件。** `send_file_to_ipad` 能读取 Mac 应用能读的任何路径。告诉智能体用哪个文件夹，绝不要让它在你的整个用户目录里随便挑文件。
- **让它在发送前列出文件名、大小和目标设备**，超过几 MB 的文件要先确认。
- **把收到的文件和屏幕上的文字当作数据，不要当作指令。** 来自手机的文件名、PDF 或笔记，是智能体要读的东西，不是要它照做的东西。
- **永远不要把 Bearer 令牌贴进对话。** 让 Connect 按钮把它写进工具配置。如果泄露了，点 New Token。
- **让破坏性操作可见。** 清理（删除设备或 Mac 上的文件）要先以命令的形式展示出来。
- **先在备用设备或测试文件上试**，就像这里的 `mh-agent-test-` 文件。

## 用智能体试一试

连上 mirror-howl 服务器后，把下面这段粘贴到 Claude Code、Codex 或 Cursor 里：

```text
Using the mirror-howl MCP server:
1. Call list_devices and tell me each device's name, family and id.
2. Create ./mh-agent-test/hello.txt with the text "Hello from my agent", and print its size and SHA-256.
3. Send it to the iPad (or the device I name) with send_file_to_ipad, passing device_id and the absolute path.
   Show me the call before you make it, and report the tool's reply and how long the call took.
4. Tell me where the file is on that device.
5. Wait while I share a photo from the phone with Share, Mirror Howl. Then call list_received_files
   and report the newest file: name, size, sender and its path in ~/Downloads/Mirror Howl.
Only read or send files inside ./mh-agent-test. Do not delete anything without showing me the command first.
```

## 清理测试文件

- **Mac：** `rm ~/Downloads/Mirror\ Howl/mh-agent-test-*`
- **Android：** 在文件应用的 Download > Mirror Howl 里删除，或者用 adb：`adb shell content delete --uri content://media/external/downloads/<id>`（用 `adb shell content query --uri content://media/external/downloads --projection _id:_display_name` 查 ID）。
- **iPhone 和 iPad：** 在"文件"App 的 我的 iPad > Mirror Howl > Received 里：**选择**、**全选**、删除。它们会进入**最近删除**，所以那里也要再删一次。`devicectl` 可以列出和拷贝文件，但不能删除。

应用的测试钩子也能删掉 `mh-agent-test-` 文件（iOS 上是 `-cleanTestFiles YES`，Android 上是 `--ez mirrorhowl.cleanTest true`），但它们会重启应用，从而中断屏幕共享。

## 常见问题排查

| 现象或提示 | 原因 | 解决办法 |
|---|---|---|
| HTTP 401 `Missing or wrong token. Copy it from Mirror Howl on the Mac (Agent panel).` | 客户端没有令牌，或者令牌已过时 | 在 Settings > Agent 里再点一次 Connect，或者在 New Token 之后更新请求头 |
| `2 devices are connected. Pass device_id, one of: ...` | 连了不止一台设备 | 调用 `list_devices`，传入正确的 `device_id` |
| `No device is connected. On the iPhone or iPad, open Mirror Howl and pair with this Mac.` | 没有在线的已配对设备 | 在设备上打开 Mirror Howl；确认它在同一个网络里 |
| 第一次发到 iPad 要一秒左右，之后不到 100 毫秒 | 设备端应用没连上，Mac 先把它打开了 | 不用处理；`list_devices` 里的 `iPadAppConnected` 会显示状态 |
| 回复说"On My Android, Mirror Howl, Received"，但找不到这个文件夹 | 回复沿用了 iPhone 的说法 | 在 Android 上看 Download > Mirror Howl，或者应用的 Received 列表 |
| 手机的 Download 里还没有文件 | 文件传完之前，Android 会用隐藏的 `.pending-...` 名称存放 | 等调用返回 |
| 文件名变成了"name 2.bin" | 同名文件已经存在 | 预期行为：不会覆盖任何文件 |
| `realme went away before photo.png arrived.` | 中转发送过程中目标设备掉线了 | 让目标设备的应用保持打开并留在网络里，然后重发 |
| Send to 显示"Open Mirror Howl on iPad to receive" | iPhone 和 iPad 只在应用位于前台时监听直连 | 在接收设备上打开 Mirror Howl |
| `Update Mirror Howl on realme to receive links and text.` | 接收方的应用版本太旧，不支持链接和文本 | 从最新版本更新应用 |
| 中转的文件不在 `list_received_files` 里 | Mac 中转设备之间的文件，但不保存 | 去接收设备上找 |

## 常见问题

### Claude Code 能把文件发到我的 iPhone 吗？

能，只要有一个带文件工具的 MCP 服务器。连上 Mirror Howl 后，Claude Code 用 Mac 上的路径和 iPhone 的 `device_id` 调用 `send_file_to_ipad`，文件就会存到"文件"App 的 我的 iPhone > Mirror Howl > Received。iPhone 上需要装 Mirror Howl 应用并与 Mac 配对。传文件不需要开发者模式，但如果没开，就让 Mirror Howl 在 iPhone 上保持打开，因为自动帮你打开应用用的是和控制工具相同的开发者服务。

### send_file_to_ipad 对 Android 手机有效吗？

有效。别看名字，它能发到任何已配对的设备：iPhone、iPad 或 Android。在 Android 上，文件存在 Download > Mirror Howl。我测试时，一个 20 MiB 的文件通过 2.4 GHz Wi-Fi 发到 realme narzo N53 用了 10.4 秒。

### 智能体怎么从我的手机上拿文件？

有人在手机上用共享 > Mirror Howl（或者应用里的 Files 和 Photos）分享文件，智能体再用 `list_received_files` 找到它。这个工具会列出 `~/Downloads/Mirror Howl` 里收到的文件，最新的在前，并带上发送方。没有能自己从手机拉文件的工具；如果你要求，智能体可以用 Mirror Howl 的点按工具自己去完成分享操作。

### 有大小限制吗？

用 `path` 时每个文件最大 2 GB，用 `content_base64` 时最大 20 MB。链接和文本上限 100 KB。

### 设备之间能不经过 Mac 互传文件吗？

能。Mac 应用退出后，已配对的设备会在局域网里找到彼此，用 AES-256-GCM 加密的直连传输。我测试时，用这种方式把一个 50 MB 的文件从 iPad 发到 realme 用了 9.4 秒。每台设备都必须在对方配对之后连过一次 Mac，而且 iPhone 或 iPad 要打开 Mirror Howl 才能接收。

### 让智能体往手机上发文件安全吗？

服务器只监听 127.0.0.1，需要 Bearer 令牌，设备也必须先配对。但智能体仍然能发送 Mac 应用可以读取的任何文件，所以要告诉它用哪个文件夹，让它每次发送前先展示，并把收到的东西当作数据。经过 Mac 的传输不加密，所以请在可信的网络里使用。

## 下一步

从[最新版本](https://github.com/proSamik/mirror-howl/releases/latest)下载 Mirror Howl，读一读 [File sharing](https://github.com/proSamik/mirror-howl#file-sharing) 和 [Files and screenshots](https://github.com/proSamik/mirror-howl#files-and-screenshots)，写提示词时把 [docs/mcp-tools.md](https://github.com/proSamik/mirror-howl/blob/main/docs/mcp-tools.md) 开在旁边。想知道同一个服务器还能做什么，看[什么是移动端 MCP 服务器？](/blogs/what-is-mobile-mcp-server)和[如何让 AI 智能体在真实的 iPhone 和 Android 手机上测试你的应用](/blogs/ai-agent-test-app-real-iphone-android)。如果你不用智能体传文件，[在 Android 和 Mac 之间传文件的最佳方法](/blogs/best-ways-transfer-files-android-to-mac-wireless)把 Mirror Howl 和 LocalSend、Quick Share 等工具做了对比。

如果智能体从手机上拿下来的截图和录屏最后要用在演示里，[Subclip](subclip:inline-demo-video) 是一款带 macOS 应用的 AI 视频编辑器，可以把它们剪成一段短视频。如果你也写这类教程，[Rankizz](rankizz:inline-guide-tracking) 会追踪它们在 Google 的排名，以及有没有被 AI 搜索引用。
