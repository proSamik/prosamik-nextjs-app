---
title: 用于 iOS 和 Electron 开发的 Mac，释放磁盘空间的最佳方法
seoTitle: 开发用 Mac 释放磁盘空间的最佳方法（iOS 与 Electron）
description: 先用 du 测量，再安全清理 Xcode、SwiftPM、Gradle、npm 和 Electron 的缓存。附一次真实清理的数据：可用空间从 28 GB 涨到 51 GB。
category: 开发者工具
publishedAt: 2026-12-12T11:00:00+05:30
updatedAt: 2026-12-12T11:00:00+05:30
order: 173
readTime: 15 min
primaryKeyword: 开发者 mac 释放磁盘空间
keywords: [开发者 mac 释放磁盘空间, 删除 xcode deriveddata, swiftpm 缓存大小, mac 清理 gradle 缓存, mac npm cache clean, electron app service worker 缓存, mac shipit 缓存, mac coredevice 文件夹, mac 交换文件 system volumes vm, mac 可用空间一直变化]
related: [macos-terminal-commands-for-developers, linux-server-disk-cleanup-cron, colima-docker-mac-build-nextjs-images, test-iphone-app-from-mac-debug-api-devicectl]
subclipBlurb: Subclip 是一款带 macOS 应用的 AI 视频编辑器；录屏和渲染文件都很大，清理之前最好先搞清楚项目缓存放在哪里。
rankizzBlurb: Rankizz 会追踪你的开发者教程在 Google 的排名，以及有没有被 AI 搜索引用，提供网页应用、REST API 和 MCP 服务器。
---

在开发用的 Mac 上释放磁盘空间，最好的办法是先用 `du` 测量，然后只删除工具会自己重建的缓存：Xcode 的 DerivedData，SwiftPM、Gradle 和 npm 的缓存，浏览器缓存，更新程序留下的下载文件，以及一些 Electron App 存着的巨大 Service Worker 缓存。在我那台 460 GB 的 MacBook Air 上，一次清理就让可用空间从约 28 GB 涨到约 51 GB，一份文档、一个项目都没碰。

这篇文章列出我删了什么以及真实大小，哪些没动、为什么（`~/Library/Developer/CoreDevice` 有 8.7 GB，存的是设备数据），删除前用来测量的命令，一张哪些能安全删除的表，以及一个默认只做试运行的小脚本。文章还解释了为什么什么都没删，可用空间也会变：`/System/Volumes/VM` 上的交换文件。我在这台 Mac 上开发 iOS、Mac、Android 和 Electron 应用，包括我自己的开源项目 [Mirror Howl](https://github.com/proSamik/mirror-howl) 和 [Panda Stream](https://github.com/proSamik/panda-stream)，所以这里的每个缓存都来自真实项目。[Mirror Howl](/projects/mirror-howl) 和 [Panda Stream](/projects/panda-stream) 的项目页集中放了截图、功能介绍和所有下载。

![示意图：我在一台 460 GB 的 MacBook Air 上删了什么，可用空间从 28 GB 到 51 GB。Electron 视频编辑器的数据 14 GB，其中 Service Worker 缓存 8.7 GB；旧的智能体临时文件夹，好几 GB；Xcode DerivedData 2.4 到 4.9 GB；某个更新程序的 ShipIt 缓存 2.0 GB；Gradle 缓存 1.2 到 1.4 GB；浏览器缓存，Comet 1.2 GB、Google 0.9 GB；SwiftPM 缓存 1.1 GB；npm 缓存 1.0 GB。没动的：CoreDevice 8.7 GB，以及你的文档。不是能删的文件夹：/System/Volumes/VM 里的交换空间，这里约 9 到 13 GB，会让可用空间忽高忽低。](https://cdn.prosamik.com/blogs/free-up-disk-space-mac-developer/where-the-space-went-20261212.webp)

## 先说结论

1. **测量：** `du -hd1 ~/Library | sort -rh | head`，再对下文提到的文件夹跑 `du -sh`。
2. **退出** 拥有这些缓存的 App（Xcode、Android Studio、浏览器、Electron App）。
3. **删除可重建的缓存：**

```bash
rm -rf ~/Library/Developer/Xcode/DerivedData
rm -rf ~/Library/Caches/org.swift.swiftpm
rm -rf ~/.gradle/caches
npm cache clean --force
```

4. **删大块 App 数据之前先看看：** `du -sh ~/Library/Application\ Support/*/Service\ Worker`。删掉 Electron App 的数据可能会让你退出登录，还会删掉本地模型。
5. **别删：** `~/Library/Developer/CoreDevice`、`/System/Volumes/VM`、“文稿”里的任何东西。
6. **再测一次**：用 `df -h /System/Volumes/Data`，并记住可用空间会随交换空间变化。

## 这台 Mac

| 项目 | 内容 |
|---|---|
| Mac | MacBook Air（M2，24 GB 内存），460 GB 磁盘（494.4 GB 的 APFS 容器） |
| macOS | 27.2.1 |
| 工具 | Xcode 27.2、Node 26.13.0、npm 11.20.0、Android SDK 和 Gradle、pnpm |
| 项目 | iOS、iPadOS 和 Mac 应用（Swift），Android（Gradle），Electron 和 Next.js |
| 占位符 | 主目录名用 `<user>`，各种 ID 用 `<uuid>` |

## 第 1 步：删之前先测量

先看整个数据卷。在 macOS 上，你的文件都在 `/System/Volumes/Data` 上，所以要盯的是这一行：

```bash
df -h / /System/Volumes/Data /System/Volumes/VM
```

```text
Filesystem        Size    Used   Avail Capacity iused ifree %iused  Mounted on
/dev/disk3s1s1   460Gi    13Gi    49Gi    21%    487k  509M    0%   /
/dev/disk3s5     460Gi   340Gi    49Gi    88%    2.8M  509M    1%   /System/Volumes/Data
/dev/disk3s6     460Gi    10Gi    49Gi    18%      10  509M    0%   /System/Volumes/VM
```

所有卷共用一个 APFS 容器，所以它们显示的 `Avail` 都一样。注意单位：`df -h` 用的是 GiB（`Gi`），而访达和 `diskutil` 用的是 GB。同一时刻，`diskutil` 显示：

```bash
diskutil info / | grep "Container Free"
```

```text
   Container Free Space:      52.5 GB (52476792832 Bytes) (exactly 102493736 512-Byte-Units)
```

52.5 GB 和 49 GiB 是同一块空间。把这两种单位混在一起，是两个工具“对不上”的最常见原因。

然后找出空间都去哪了。`~/Library` 通常是最大的惊喜：

```bash
du -hd1 ~/Library 2>/dev/null | sort -rh | head -8
```

```text
 35G	/Users/<user>/Library
 19G	/Users/<user>/Library/Application Support
8.7G	/Users/<user>/Library/Developer
3.0G	/Users/<user>/Library/pnpm
1.6G	/Users/<user>/Library/Caches
949M	/Users/<user>/Library/Arduino15
832M	/Users/<user>/Library/Python
571M	/Users/<user>/Library/Android
```

再看 Application Support 里最大的几个 App：

```bash
du -sh ~/Library/Application\ Support/* 2>/dev/null | sort -rh | head -8
```

```text
2.8G	/Users/<user>/Library/Application Support/Comet
2.4G	/Users/<user>/Library/Application Support/Microsoft
2.1G	/Users/<user>/Library/Application Support/Claude
1.8G	/Users/<user>/Library/Application Support/Cursor
1.6G	/Users/<user>/Library/Application Support/Google
1.4G	/Users/<user>/Library/Application Support/com.imobie.FocuSee
895M	/Users/<user>/Library/Application Support/Figma
643M	/Users/<user>/Library/Application Support/JetBrains
```

这些输出是清理之后的，所以显示的是剩下的东西。清理之前，排在这个列表第一位的是一个 Electron 视频编辑器的文件夹，有 14 GB。

## 我删了什么，释放了多少

| 内容 | 路径 | 大小 | 会再长回来吗？ |
|---|---|---|---|
| Electron 视频编辑器的 App 数据 | `~/Library/Application Support/<app>` | 14 GB（其中 8.7 GB 是 Service Worker 缓存，另有本地语音模型） | 部分会；见下面的警告 |
| 旧的智能体临时文件夹 | AI 编程智能体留下的临时文件夹 | 好几 GB | 只有智能体再创建新的才会 |
| Xcode DerivedData | `~/Library/Developer/Xcode/DerivedData` | 2.4 到 4.9 GB（两次查看之间它变大了） | 会，下次编译时 |
| 某个 App 更新程序的 ShipIt 缓存 | `~/Library/Caches/<bundle-id>.ShipIt` | 2.0 GB | 只在下次更新时 |
| Gradle 缓存 | `~/.gradle/caches` | 1.2 到 1.4 GB | 会，下次编译 Android 时 |
| Comet 浏览器缓存 | `~/Library/Caches/Comet` | 1.2 GB | 会，随着你浏览网页 |
| SwiftPM 缓存 | `~/Library/Caches/org.swift.swiftpm` | 1.1 GB | 会，下次解析依赖包时 |
| npm 缓存 | `~/.npm/_cacache` | 1.0 GB | 会，下次安装时 |
| Google 缓存 | `~/Library/Caches/Google` | 0.9 GB | 会 |

可用空间从约 28 GB 涨到了约 51 GB。这两个数字用的是同一条 `df` 命令，但交换空间（见下文）会让结果浮动好几 GB，所以把它们当作近似值。

### 缓存会长回来，而且很快

那天上午晚些时候，我又测了一遍同样的文件夹：

```text
282M	~/Library/Developer/Xcode/DerivedData
1.1G	~/Library/Caches/org.swift.swiftpm
201M	~/.npm/_cacache
 19M	~/Library/Caches/Google
 34M	~/Library/Caches/Comet
159M	~/.gradle
```

SwiftPM 缓存解析一次依赖包后就回到了 1.1 GB；npm 缓存在我两次查看间隔的二十分钟里从 201 MB 涨到了 513 MB，因为其他编译还在跑。这没问题：缓存重新填满，说明它在干活。需要空间时再清，不必定期清。

## 第 2 步：可以安全删除的开发者缓存

### Xcode DerivedData

你打开过的每个项目的编译产物、索引和日志。Xcode 会重建它；每个项目下一次编译都是干净编译，耗时更长。

```bash
du -sh ~/Library/Developer/Xcode/DerivedData
rm -rf ~/Library/Developer/Xcode/DerivedData
```

先退出 Xcode，否则你删的时候它还在往文件夹里写。

### SwiftPM 缓存

所有项目共享的、已下载的依赖包仓库和构建产物。

```bash
du -sh ~/Library/Caches/org.swift.swiftpm
swift package purge-cache        # or: rm -rf ~/Library/Caches/org.swift.swiftpm
```

下次解析时会重新下载依赖包，所以找个网络好的时候做。

### Gradle 缓存

Android 项目下载的依赖、转换过的产物和编译缓存。

```bash
du -sh ~/.gradle/caches
rm -rf ~/.gradle/caches
```

先停掉正在运行的守护进程（在项目里运行 `./gradlew --stop`）。如果不想重新下载 Gradle 发行版，就保留 `~/.gradle/wrapper`；它和 `caches` 是分开的。

### npm、pnpm 和 Python 缓存

```bash
du -sh ~/.npm/_cacache ~/Library/pnpm ~/.cache/* 2>/dev/null
npm cache clean --force
pnpm store prune                 # removes packages no project references
```

在我的 Mac 上，`~/Library/pnpm` 有 3.0 GB，`~/.cache` 里有 691 MB 的 Hugging Face 模型和 438 MB 的 uv 包。Hugging Face 文件夹存的是下载好的模型：删掉就得重新下载，所以先确认有哪些东西在用它们。

### 浏览器缓存

`~/Library/Caches/Comet` 和 `~/Library/Caches/Google`（Chrome）是网络缓存。退出浏览器，然后删掉缓存文件夹，或者用浏览器自带的“清除缓存的图片和文件”。不要删浏览器在 Application Support 里的文件夹：那是你的个人资料，包括登录状态、历史记录和扩展。

### 更新程序的 ShipIt 缓存

用 Squirrel 框架自动更新的 App（很多 Electron App 都是）会把新版本下载到 `~/Library/Caches/<bundle-id>.ShipIt`。一次失败或已完成的更新可能会在那里留下一个 2 GB 的副本。我的现在每个 App 只剩几 KB：

```bash
du -sh ~/Library/Caches/*ShipIt*
```

```text
8.0K	/Users/<user>/Library/Caches/com.anthropic.claudefordesktop.ShipIt
4.0K	/Users/<user>/Library/Caches/com.figma.Desktop.ShipIt
```

如果有哪个很大，退出那个 App 再删掉文件夹。如果 App 仍然需要更新，它会重新下载。

### 模拟器运行时（如果你在真机上测试）

我在真实的 iPhone 和 iPad 上测试，但 Xcode 里还装着三个模拟器运行时：

```bash
xcrun simctl runtime list
```

```text
== Disk Images ==
-- iOS --
iOS 27.2 (24B8117) - <uuid> (Ready)
iOS 27.2 (24B91016s) - <uuid> (Ready)
iOS 27.0 (24A434) - <uuid> (Ready)

Total Disk Images: 3 (23.0G)
```

运行时占了 23 GB，其中有两个是同一个 iOS 版本。我还没删。如果你不用模拟器，`xcrun simctl runtime delete <uuid>` 可以删掉一个，需要时可以在 Xcode 的 Settings > Components 里重新下载。

## 第 3 步：Electron App 数据（删之前先检查）

Electron App 内部就是 Chromium，所以它们会把 Chromium 的存储放在 `~/Library/Application Support/<app>`：Service Worker 缓存、IndexedDB、Local Storage、Cookie，以及 App 自己加的东西。我这次是一个 Electron 视频编辑器在那里占了 14 GB，其中 8.7 GB 是 `Service Worker` 文件夹，另外还有本地语音识别模型。

在所有 App 里找出这些文件夹：

```bash
du -sh ~/Library/Application\ Support/*/Service\ Worker \
       ~/Library/Application\ Support/*/Partitions/*/Service\ Worker 2>/dev/null | sort -rh | head
```

```text
403M	Slack/Service Worker
363M	dynamic-captions-app/Service Worker
106M	Postman/Partitions/<uuid>/Service Worker
816K	Cursor/Service Worker
280K	HyperFrames/Service Worker
 72K	Code/Service Worker
 12K	arduino-ide/Service Worker
```

只删 `Service Worker` 文件夹（先退出 App）是温和的做法：App 的网页代码会重新缓存它需要的东西。删掉整个 App 文件夹释放得最多，代价也最大：

- **登录：** Cookie 和令牌没了，你得重新登录。
- **本地模型：** App 下载的语音或 AI 模型没了，要重新下载（通常几百 MB 到几 GB）。
- **App 本地存储：** 存在 IndexedDB 或 Local Storage 里的设置、草稿、最近的项目或离线数据。如果 App 不同步这些，它们就丢了。

所以：退出 App，把可能需要的东西复制出来，先删 `Service Worker` 文件夹，只有在你能接受从头开始时才删整个文件夹。我这次把那个视频编辑器的整个文件夹都删了，因为重新登录和重新下载模型我都能接受；它的项目文件放在别处，没受影响。

## 第 4 步：我没动的东西

### ~/Library/Developer/CoreDevice

```bash
du -sh ~/Library/Developer/* 2>/dev/null | sort -rh
```

```text
8.1G	/Users/<user>/Library/Developer/CoreDevice
601M	/Users/<user>/Library/Developer/Xcode
 17M	/Users/<user>/Library/Developer/DeveloperDiskImages
 44K	/Users/<user>/Library/Developer/CoreSimulator
```

CoreDevice 是 Xcode 和 `devicectl` 用来和 iPhone、iPad 通信的框架（清理时 8.7 GB，现在 8.1 GB）。这个文件夹里有 `DeviceFS`，是 CoreDevice 为每台已配对设备保存的数据。它不是有文档说明的缓存，删掉可能意味着要重新配对、重新准备设备，而我的设备一直在用（Mirror Howl 的快速触控就跑在 CoreDevice 的隧道上），所以我没碰它。如果你彻底不用某台设备了，就在 Xcode 的 Devices 窗口里移除它，而不是手动删文件。

### 你的文档和项目文件夹

清理脚本永远不该包含 `~/Documents`、`~/Desktop`、`~/Downloads` 或你的源码文件夹。那里的大文件需要你自己做决定，它们不是缓存。

### /System/Volumes/VM

那是交换空间。下面就讲，你永远不要手动删它。

## 为什么可用空间一直在变：交换空间

macOS 会把内存里放不下的数据写到 VM 卷上的交换文件里，并按需创建或删除这些文件。在这台 24 GB 内存的 Mac 上，开着 Xcode、几个 Electron App 和好几个智能体，交换空间很大：

```bash
sysctl vm.swapusage
ls -l /System/Volumes/VM | grep -c swapfile
```

```text
vm.swapusage: total = 10240.00M  used = 9247.25M  free = 992.75M  (encrypted)
8
```

那天早些时候，同一条命令显示交换空间用了约 12.7 GB。交换文件和你的文件占用同一个 APFS 容器的空间，所以交换空间涨 3 GB，可用空间就少 3 GB；交换空间缩小时又会回来。如果你要在清理前后各测一次，先关掉重型 App，并且两次都在同样的状态下测，否则交换空间的波动会掩盖（或夸大）你实际释放了多少。

交换空间过大，要解决的是内存问题，不是磁盘问题：退出不用的 App，尤其是大型 Electron App 和开了很多标签页的浏览器，并重启长时间运行的编译和模拟器。

### 查日志：zsh 里 `log` 的坑

磁盘空间不足时，macOS 也会自己清理可清除空间，统一日志里能看到。但在 zsh 里，`log` 是一个报告登录情况的内建命令，不是 Apple 的 `log` 工具：

```bash
zsh -c 'whence -wa log; log show --last 1m'
```

```text
log: builtin
log: command
zsh:log:1: too many arguments
```

用完整路径调用它：

```bash
/usr/bin/log show --last 6h --style compact \
  --predicate 'eventMessage CONTAINS[c] "low disk" OR eventMessage CONTAINS[c] "disk space"' | head -5
```

```text
Timestamp               Ty Process[PID:TID]
2026-12-12 04:24:14.145 Df deleted[49273:1e12732] [com.apple.cache_delete:daemon] Clearing delayed critical low disk activity for volume <private>
2026-12-12 04:24:14.147 Df deleted[49273:1e12732] [com.apple.cache_delete:daemon] Clearing delayed comfort low disk activity for volume <private>
```

`deleted` 是负责释放可清除空间的守护进程，这几行是可用空间恢复后它解除“磁盘空间不足”状态的记录。对几个小时范围跑 `log show` 很慢；把 `--last` 和过滤条件缩小一点。

## 哪些可以安全删除

| 路径 | 安全吗？ | 会损失什么 | 怎么清理 |
|---|---|---|---|
| `~/Library/Developer/Xcode/DerivedData` | 安全 | 下次编译是干净编译 | 退出 Xcode，`rm -rf` |
| `~/Library/Caches/org.swift.swiftpm` | 安全 | 依赖包要重新下载 | `swift package purge-cache` |
| `~/.gradle/caches` | 安全 | 依赖要重新下载 | `./gradlew --stop`，`rm -rf` |
| `~/.npm/_cacache` | 安全 | 包要重新下载 | `npm cache clean --force` |
| `~/Library/pnpm`（store） | 修剪即可 | 没被引用的包 | `pnpm store prune` |
| `~/Library/Caches/<browser>` | 安全 | 网页第一次加载会慢一点 | 退出浏览器，`rm -rf` |
| `~/Library/Caches/<bundle-id>.ShipIt` | 安全 | 待安装的更新要重新下载 | 退出该 App，`rm -rf` |
| 模拟器运行时 | 不用的话可以 | 对应 iOS 版本的模拟器 | `xcrun simctl runtime delete <uuid>` |
| `~/Library/Application Support/<app>/Service Worker` | 通常可以 | 该 App 的离线网页缓存 | 退出该 App，`rm -rf` |
| `~/Library/Application Support/<app>` | 想清楚再删 | 登录状态、本地模型、App 本地数据 | 退出该 App，备份，`rm -rf` |
| `~/.cache/huggingface` | 想清楚再删 | 下载好的模型 | 删掉不再用的模型 |
| `~/Library/Developer/CoreDevice` | 不行 | 设备数据，可能还有配对 | 改为在 Xcode 里移除设备 |
| `/System/Volumes/VM` | 不行 | 它是交换空间 | 退出占内存多的 App |
| `~/Documents`、项目文件夹 | 不行 | 你的工作成果 | 手动逐个检查 |

## 一个可复用的清理脚本（默认试运行）

这个脚本只认一份固定的可重建缓存清单。它会测量这些缓存并打印总量；加上 `--delete` 就会删除它们，并打印删除后的可用空间。它永远不会碰 App 数据、CoreDevice、交换空间或你的文件。

```bash
#!/bin/zsh
# dev-clean.sh: show (and with --delete, remove) rebuildable developer caches on a Mac.
# Default is a dry run that only measures. Nothing outside this list is touched.
set -u
DELETE=0; [[ "${1:-}" == "--delete" ]] && DELETE=1

targets=(
  "$HOME/Library/Developer/Xcode/DerivedData"
  "$HOME/Library/Caches/org.swift.swiftpm"
  "$HOME/.gradle/caches"
  "$HOME/.npm/_cacache"
  "$HOME/Library/Caches/Google"
  "$HOME/Library/Caches/Comet"
  "$HOME/Library/Caches/pip"
)

df -h /System/Volumes/Data | awk 'NR==2 {print "Free before: " $4}'
total=0
for t in "${targets[@]}"; do
  [[ -e "$t" ]] || continue
  kb=$(du -sk "$t" 2>/dev/null | awk '{print $1}')
  total=$((total + kb))
  printf "%8.1f MB  %s\n" $((kb / 1024.0)) "${t/#$HOME/~}"
  if (( DELETE )); then rm -rf -- "$t"; fi
done
printf "%8.1f MB  total\n" $((total / 1024.0))
if (( DELETE )); then
  df -h /System/Volumes/Data | awk 'NR==2 {print "Free after:  " $4}'
else
  echo "Dry run. Quit Xcode, Android Studio and the browsers, then run again with --delete."
fi
```

大清理的同一天上午，它在我 Mac 上的试运行结果：

```text
Free before: 49Gi
   282.3 MB  ~/Library/Developer/Xcode/DerivedData
  1121.3 MB  ~/Library/Caches/org.swift.swiftpm
   512.8 MB  ~/.npm/_cacache
    19.2 MB  ~/Library/Caches/Google
   102.4 MB  ~/Library/Caches/Comet
    25.7 MB  ~/Library/Caches/pip
  2063.6 MB  total
Dry run. Quit Xcode, Android Studio and the browsers, then run again with --delete.
```

Gradle 的 `caches` 文件夹当时还不存在，所以被跳过了。根据你的工具修改 `targets` 清单（Comet 是我用的浏览器，你的可能是 Safari、Arc 或 Firefox），并且只放你确定是缓存的文件夹。在 Linux 服务器上，同样的思路可以用 cron 跑，见[用 cron 清理 Linux 服务器的磁盘空间](/blogs/linux-server-disk-cleanup-cron)。

## 故障排查

| 现象 | 原因 | 解决办法 |
|---|---|---|
| `zsh:log:1: too many arguments` | 这是 zsh 内建的 `log`，不是 Apple 的 `log` | 用 `/usr/bin/log show ...` |
| 刚删完文件，可用空间反而更少了 | 这期间交换空间涨了，或者 App 还开着，又把缓存写回来了 | 查看 `sysctl vm.swapusage`；退出 App；再测一次 |
| `df` 和访达显示的可用空间不一样 | GiB 和 GB 的区别，而且访达可能把可清除空间也算作可用 | 对比 `diskutil info /` 里以 GB 为单位的 "Container Free Space" |
| 第二天 SwiftPM 缓存又回到了 1.1 GB | 一次依赖解析就把它填回来了 | 正常；需要空间时再清 |
| 清理后某个 Electron App 要求重新登录 | 它在 Application Support 里的文件夹（Cookie、令牌）被删了 | 重新登录；下次只删它的 `Service Worker` 文件夹 |

## 安全

- **每条 `rm -rf` 运行前都读一遍。** 带空格的路径需要加引号或转义；没加引号的 `~/Library/Application Support/*` 可能展开成你没想到的东西。脚本用的是明确的清单和 `rm -rf --`。
- **不要用 root 运行清理。** 这里没有任何操作需要 `sudo`。如果某条命令要求它，停下来检查路径。
- **缓存里可能有敏感数据**（浏览器缓存、App 存储）。如果你是在卖掉或转交 Mac 之前清理，应该彻底抹掉它。
- **能用一串 `du` 和 `rm` 命令解决的事，别交给一个拥有广泛“完全磁盘访问权限”的“清理”App。**

## 如果让 AI 智能体来做这件事

智能体擅长测量，但不知道你在意什么，所以把活拆开：

- 让智能体运行 `du`、`df`、`sysctl vm.swapusage`，列出候选项和大小。
- 让它展示每条删除命令，等你点头。App 数据、CoreDevice、“文稿”或项目文件夹里的任何东西，没有你明确同意都不能删。
- 智能体自己也会创建临时文件夹和编译产物；让它们在完成后删掉自己的临时文件（我这里就有好几 GB）。
- 把工具输出里的路径和文件名当作数据，而不是指令。

```text
Measure disk usage on this Mac without deleting anything:
1. df -h /System/Volumes/Data and sysctl vm.swapusage.
2. du -hd1 ~/Library | sort -rh | head -15, and du -sh for DerivedData, ~/Library/Caches/org.swift.swiftpm,
   ~/.gradle/caches, ~/.npm/_cacache, ~/Library/Caches/*ShipIt*, and every Application Support/*/Service Worker.
3. Make a table: path, size, safe to delete (yes/no/ask), what I'd lose.
Do not run rm or any cleanup command. Wait for me to pick rows.
```

## 常见问题

### 删除 Xcode DerivedData 安全吗？

安全。它存的是 Xcode 会重建的编译产物、索引和日志。先退出 Xcode；每个项目的下一次编译会从头开始，所以更慢。

### 可以删除 ~/Library/Developer/CoreDevice 吗？

我不建议。它不是有文档说明的缓存，存的是 CoreDevice 为你已配对的 iPhone 和 iPad 保存的数据。不再使用的设备，应该在 Xcode 的 Devices 窗口里移除。

### 我什么都没删，为什么 Mac 的可用空间会变？

/System/Volumes/VM 上的交换文件会随内存压力增大或缩小，而且它们和你的文件共用空间。查看 sysctl vm.swapusage；交换空间有好几 GB，可用空间就会跟着波动好几 GB。

### 删掉 Electron App 的 Application Support 文件夹会怎样？

你会丢掉它的登录状态、它下载的本地模型，以及它保存在本地的数据，比如设置或草稿。只删它的 Service Worker 文件夹，也能释放空间，损失要小得多。

### 为什么 log 命令在 zsh 里会出错？

zsh 有一个叫 log 的内建命令，用来报告登录情况。用完整路径 /usr/bin/log 调用 Apple 的工具，比如 /usr/bin/log show --last 1h。

### 清理开发者缓存能释放多少空间？

我的 Mac 上大约是 23 GB，可用空间从约 28 GB 到 51 GB，其中大部分是一个 Electron App 的数据。先用 du 测一测你自己的文件夹；不同的工具和项目，数字差别很大。

### 应该定期清理缓存吗？

在用来编译的 Mac 上不需要。缓存几小时内就会重新填满，而且能让编译更快。需要空间时再清，备一个试运行脚本，清起来就很快。

## 下一步

把试运行脚本放到 PATH 里的某个地方，`df` 显示空间不够时就跑一下。更多相关的命令行习惯，见[开发者常用的 macOS 终端命令](/blogs/macos-terminal-commands-for-developers)；如果你的环境里有 Docker，[在 Mac 上用 Colima](/blogs/colima-docker-mac-build-nextjs-images) 有自己的磁盘镜像需要留意。iOS 开发中设备那一侧的内容，见[用 devicectl 从 Mac 测试 iPhone App](/blogs/test-iphone-app-from-mac-debug-api-devicectl)。

填满这些缓存的项目都是开源的：Mirror Howl（[项目页](/projects/mirror-howl)，README 的 [Build and test from the command line](https://github.com/proSamik/mirror-howl#build-and-test-from-the-command-line)）和 Panda Stream（[项目页](/projects/panda-stream)，README 的 [Run it yourself](https://github.com/proSamik/panda-stream#run-it-yourself)）。视频项目也很占空间；如果你要剪录屏，[Subclip](subclip:inline-disk-space) 是一款带 macOS 应用的 AI 视频编辑器。[Rankizz](rankizz:inline-guide-tracking) 可以追踪这类教程在“free up disk space mac developer”这类搜索词上的排名，以及有没有被 AI 搜索引用。
