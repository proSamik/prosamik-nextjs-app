---
title: 如何搭建可续跑的多系统 Electron 发布流水线(签名、公证、测试、上传)
seoTitle: 如何搭建可续跑的 Electron 发布流水线
description: 用一个 Node 脚本并行完成 macOS、Windows、Linux 的构建、签名、公证、冒烟测试和上传，失败后能从中断处接着跑。附完整思路和精简示例代码。
category: 部署
publishedAt: 2026-12-01T06:26:17+05:30
updatedAt: 2026-12-01T06:26:17+05:30
order: 135
readTime: 17 min
primaryKeyword: electron 发布流程
keywords: [electron 发布脚本, electron-builder 多平台打包, 可续跑发布流水线, electron 公证 上传, electron 冒烟测试, ssh 断点续传, electron-updater latest.yml, 发布状态文件, ssh 上传卡住 超时, electron 打包 mac windows linux]
related: [launch-mac-app-with-payments, ssh-into-linux-vm-from-mac, ssh-into-windows-vm-from-mac, nextjs-cloudflare-r2-cdn-wrangler]
subclipBlurb: 桌面视频编辑器 Subclip 就是用本文介绍的发布流水线同时发布到 macOS、Windows 和 Linux，每个安装包上传前都在真机上做过冒烟测试。
rankizzBlurb: Rankizz 帮你追踪开发者指南在 Google 上的排名，以及有没有被 AI 搜索引用，提供网页应用、REST API 和 MCP 服务器。
---

Electron 应用的发布脚本要做好四件事：一次构建所有系统，在坏包到达用户之前拦住它，扛得住不稳定的网络，失败后从中断的地方接着跑，而不是从头再来。这篇文章用一个朴素的 Node 脚本把这几件事都做出来：macOS、Windows、Linux 三条并行的流水线，每个版本一个状态文件，在真机上跑测试关卡，可续传的上传，以及永远最后才写入的更新源。

内容来自真实项目：我的桌面视频编辑器 Subclip 的发布流水线，它用 Electron 同时发布到三个系统。文中的代码片段很短，通用，而且有意做了简化。它们展示的是思路，不是生产环境的原代码。没有亲自验证过的地方，我会明说。

![示意图：一条发布命令先启动共用的准备步骤（类型检查、编译、单元测试），然后三条流水线并行运行。mac 流水线依次是构建、签名并公证、校验、在本机冒烟测试、上传、链接、更新源、校验公开地址、Homebrew。win 流水线依次是确认证书、构建并签名、校验、通过 SSH 在 Windows 测试虚拟机上冒烟测试、上传、链接、更新源、校验公开地址。linux 流水线依次是 deb、rpm、AppImage、给校验和文件签名、校验、通过 SSH 在 Linux 机器上冒烟测试、上传、链接、更新源、校验公开地址。每一步都把状态写入这个版本的状态文件。某条流水线失败时，只会停下它自己。](https://cdn.prosamik.com/blogs/electron-release-pipeline-multi-os-resumable/release-lanes-20261201.svg)

## 快速回答

1. 把发布拆成**流水线**（mac、win、linux）。同一条流水线内的步骤按顺序执行，几条流水线并行，某一条失败只会停下它自己。
2. 用**每个版本一个状态文件**（`.release/state-1.2.3.json`）记录每一步。重新运行发布时，会跳过已经 `done` 的步骤。再加一个 `step <lane:step>` 命令单独重跑某一步，一个 `reset <lane>` 命令清掉某条流水线的记录。
3. 上传之前设置**测试关卡**：单元测试只跑一次，然后对每条流水线实际打出的安装包做冒烟测试，并且要在对应系统的真机上跑（macOS 在本机，Windows 和 Linux 通过 SSH）。
4. 给每个子进程加上**总超时和无输出超时**，这样卡住的步骤会带着原因失败，而不是一直挂着。
5. 按固定顺序发布：**先传带版本号的文件，再传“latest”链接，最后才写更新源**，然后拉取公开的更新源做验证。

```bash
node scripts/release.mjs                 # everything, resumes from the state file
node scripts/release.mjs status          # what is done, failed or pending
node scripts/release.mjs step linux:smoke  # run exactly one step again
node scripts/release.mjs reset win       # forget the win lane and rebuild it next run
```

## 我的运行环境

| 项目 | 内容 |
|---|---|
| 构建机器 | Apple 芯片的 Mac（三个系统都在它上面构建） |
| 打包工具 | electron-builder，`--publish never`（上传由脚本负责，不用打包工具） |
| macOS | arm64 的 `.dmg` 和 `.zip`，用 Developer ID 证书签名，并通过 Apple 公证 |
| Windows | x64 的 NSIS 安装包，用自签名的 Authenticode 证书签名 |
| Linux | `.deb`、`.rpm` 和 AppImage，外加一个用 Ed25519 密钥签名的 `SHA256SUMS` 文件 |
| 测试机器 | 这台 Mac、一台 Windows 11 测试虚拟机，以及一台通过 SSH 连接的 Linux 机器（不在家时，有时要走 websocket 隧道转发的 SSH） |
| 存储 | CDN 后面的 S3 兼容存储桶（文中用 `my-bucket` 和 `downloads.example.com` 代替） |
| 更新客户端 | electron-updater，读取 `latest-mac.yml`、`latest.yml` 和 `latest-linux.yml` |
| 语言 | 一个 Node.js 脚本，不用 CI 服务 |

## 第 1 步：把流水线写成数据

把发布写成一张步骤表，而不是一个很长的函数。续跑、查看状态、`step` 和 `reset` 都因为这张表变得简单，因为每一步都有一个稳定的 id，比如 `win:build`。

```js
// scripts/release.mjs (simplified on purpose)
const LANES = {
  mac:   ['build', 'verify', 'smoke', 'upload', 'links', 'feed', 'verify-public', 'homebrew'],
  win:   ['ensure-cert', 'build', 'verify', 'smoke', 'upload', 'links', 'feed', 'verify-public'],
  linux: ['build-deb', 'build-rpm', 'build-appimage', 'sign', 'verify', 'smoke',
          'upload', 'links', 'feed', 'verify-public'],
};
const SHARED = ['shared:prepare', 'shared:test']; // compile once, unit tests once

const NETWORK = new Set(['upload', 'links', 'feed', 'verify-public', 'homebrew']);
const retriesFor = (step) =>
  step === 'smoke' ? 1 : NETWORK.has(step) ? 3 : step.startsWith('build') ? 1 : 0;
```

几次真实运行之后，我定下了这几条规则：

- **共用的工作只跑一次。** 类型检查和编译放在 `shared:prepare` 里，三条流水线共用它的产物。单元测试也只在 `shared:test` 里跑一次。
- **网络步骤会重试，测试关卡基本不重试。** 因为连接断了而失败的上传，值得再试三次。单元测试失败就不值得。冒烟测试允许重试一次，因为在虚拟机里启动图形界面应用，有时只是慢。
- **每个 Linux 目标格式单独跑一次 electron-builder。** 把 deb、rpm 和 AppImage 放在一次调用里，会互相踩到共用的文件，所以每个格式单独一步。AppImage 放在最后，这样磁盘上留下的是它的更新源文件。

mac 流水线末尾的 `homebrew` 步骤会更新 Homebrew cask。这部分我另外写过一篇：[用 Homebrew 发布 Mac 应用](/blogs/homebrew-cask-tap-mac-app)。

## 第 2 步：每个版本一个状态文件

每一步都写一条记录：状态、尝试次数、耗时、最近一次错误，以及它的日志文件路径。文件以版本号命名，所以新版本从干净状态开始，旧版本的运行记录也还在，随时可以翻。

```js
// scripts/release.mjs
import { readFileSync, writeFileSync, renameSync, mkdirSync } from 'node:fs';

const statePath = `.release/state-${version}.json`;
const state = load() ?? { version, steps: {} };

function load() {
  try { return JSON.parse(readFileSync(statePath, 'utf8')); } catch { return null; }
}
function save() {
  mkdirSync('.release', { recursive: true });
  writeFileSync(statePath + '.tmp', JSON.stringify(state, null, 2));
  renameSync(statePath + '.tmp', statePath); // atomic: a crash never leaves half a file
}

// A step left "running" by a runner that died (Ctrl-C, crash) is not running.
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
for (const r of Object.values(state.steps)) {
  if (r.status === 'running' && !alive(r.pid)) r.status = 'interrupted';
}
```

有两个细节比看上去重要：

- **先写临时文件，再重命名。** 三条流水线会同时保存状态。重命名是原子操作，所以永远不会读到写了一半的 JSON 文件。
- **保存运行脚本的进程 pid。** 没有它，用 Ctrl-C 停掉的那次运行会留下一些永远显示 `running` 的步骤，下次运行要么跳过它们，要么拒绝启动。

跑到一半中断后，你会看到类似这样的文件：

```json
{
  "version": "1.2.3",
  "steps": {
    "mac:build": { "status": "done", "attempts": 1, "durationMs": 512000 },
    "linux:smoke": { "status": "failed", "attempts": 2, "error": "payload-transfer: ssh exit 255", "log": ".release/logs/linux-smoke.log" }
  }
}
```

## 第 3 步：流水线并行，故障互相隔离

每条流水线就是一个遍历自己步骤的异步循环。几条流水线用 `Promise.allSettled` 运行，所以一条被拒绝（reject）不会取消其他的。在一条流水线内，某一步失败只会停下这一条。

```js
// scripts/release.mjs
async function runLane(lane) {
  for (const step of LANES[lane]) {
    const id = `${lane}:${step}`;
    const rec = (state.steps[id] ??= { status: 'pending', attempts: 0 });
    if (rec.status === 'done' && !force) continue;          // resume: skip finished work
    for (let attempt = 0; ; attempt++) {
      Object.assign(rec, { status: 'running', pid: process.pid, attempts: rec.attempts + 1 });
      save();
      try { await STEPS[id](ctx(id)); rec.status = 'done'; save(); break; }
      catch (e) {
        rec.error = String(e.message);
        if (attempt >= retriesFor(step)) { rec.status = 'failed'; save(); throw e; }
      }
    }
  }
}

await runShared();                                   // prepare + unit tests, once
const results = await Promise.allSettled(lanes.map(runLane));
printGateReport(results);                            // what failed, per lane, with log paths
```

然后再加两个命令，让脚本在失败之后也好用：

- `step win:build` 只运行这一步，不管它记录的状态是什么。修好原因之后，由你（或者 AI 代理）来跑它。
- `reset win` 把所有 `win:*` 记录改回 `pending`。`reset win:build` 只重置一步，`reset all` 清空整个文件。

`status` 命令会根据状态文件打印一张表。加一个每隔几秒重新打印的 `--watch` 参数，就足够当实时看板用了。再加一个 `--json` 参数，代理就能直接读取，不用解析文本。

## 第 4 步：在构建步骤里完成签名和公证

签名应该放在构建步骤里面，这样流水线里就不会留下一个没签名的包，被后面的步骤误传出去。

| 系统 | 构建步骤做什么 | 密钥存放在哪里 |
|---|---|---|
| macOS | electron-builder 用钥匙串里的 Developer ID 证书签名，提交到 Apple 的公证服务，然后把公证票据装订（staple）到包里 | 钥匙串，加上放在 shell 变量里的 Apple 凭据（`MY_APPLE_ID`、`MY_APPLE_APP_PASSWORD`、`MY_APPLE_TEAM_ID`） |
| Windows | 一次性的 `ensure-cert` 步骤，在还没有证书时创建自签名的代码签名证书，之后 electron-builder 用它给安装包签名 | 仓库之外的密钥目录，密码放在 shell 变量里 |
| Linux | `sign` 步骤为每个安装包写出 `SHA256SUMS`，再用 Ed25519 密钥给这个文件签名。公钥和文件一起发布 | 同样是仓库之外的密钥目录 |

```bash
# Linux: sign the checksum file, users verify with the published public key
sha256sum *.deb *.rpm *.AppImage > SHA256SUMS
openssl pkeyutl -sign -rawin -inkey release-key.pem -in SHA256SUMS -out SHA256SUMS.sig
# user side
openssl pkeyutl -verify -pubin -inkey release-public.pem -rawin -in SHA256SUMS -sigfile SHA256SUMS.sig
```

自签名的 Windows 证书并不能消除 SmartScreen 的警告。它只能证明安装包在你构建之后没有被改动，同时让签名这一步先留在流程里，等你买了正式证书就能直接用。在下载页上请如实说明这一点。

接着是 `verify` 步骤，在测试或上传之前检查文件：预期的产物都在，并且它们的大小和 sha512 与 electron-builder 写出的更新源一致。如果不一致，说明文件在构建之后被重新构建或改动过，这条流水线应该重新构建。

## 第 5 步：上传之前，先用真实安装包过一遍测试

单元测试证明的是你的代码，不能证明打好的应用能打开。我的第一道关卡，是在一次 Windows 版本漏打了一个原生模块、所有用户一启动就崩溃之后才加的。对真实安装包做一次冒烟测试，一分钟就能发现。

冒烟测试会在对应的系统上运行每条流水线的真实安装包：

- **先做静态检查：** 包里有该平台的原生二进制文件，捆绑的工具 CPU 架构正确，主进程运行时加载的每个模块都已打包；在 macOS 上还要通过 `codesign --verify --deep --strict`、`spctl` 和 `stapler validate`。
- **启动：** 用全新的、隔离的 `--user-data-dir` 和独立端口启动应用，绝不使用真实的用户数据目录。
- **存活：** 存在窗口进程，并且应用能响应它的本地 API（我的应用带一个本地 MCP 服务器，所以检查会调用 `tools/list` 和几个只读工具）。
- **日志：** 没有“Cannot find module”，没有未捕获的错误，没有崩溃转储。
- **退出：** 应用收到退出请求后会退出，并且不留下任何残留进程。
- **安装路径（Windows 和 Linux）：** 安装这个包，对已安装的应用跑同样的检查，然后卸载。

![示意图：Mac 上的发布脚本用三种方式运行冒烟测试。在 Mac 上，直接启动打包好的 .app。对 Windows，通过 SSH 把构建产物复制到 Windows 测试虚拟机，再用一次性的交互式计划任务启动应用，因为 SSH 会话没法打开窗口。对 Linux，通过 SSH 把 tar 包断点续传到 Linux 机器上，解包后在虚拟的 Xvfb 显示器上启动应用。三种情况下，脚本都通过 SSH 端口转发调用应用的本地 API，最后由 report.json 记录每项检查是通过还是失败。](https://cdn.prosamik.com/blogs/electron-release-pipeline-multi-os-resumable/smoke-gate-20261201.svg)

让这道关卡保持可信的几条规则：

- **连不上的测试机器，关卡就算失败。** “没能测试”不等于“通过”。运行最后会给出一份关卡报告，由你来决定。
- **唯一的绕过方式是显式参数**（`--skip-tests` 或 `--no-smoke`），这时报告里会写 `SKIPPED by flag`。Windows 虚拟机宕机的时候，我确实跳过关卡发布过 Windows 和 Linux 版本。有了这个参数，那是一次决定，而不是一次意外。
- **绝不杀掉不是自己启动的进程。** 测试通过本次运行独有的 `--user-data-dir` 找到自己的进程。
- **拒绝替换真实的安装。** 如果测试机器上已经装了这个包，安装器检查会停下来并说明原因。我的 Linux 机器上还在为别的事情运行真正的应用，测试不能悄悄把它卸掉。

至于我是怎么通过 SSH 连上这些虚拟机的，见[从 Mac 通过 SSH 连接 Linux 虚拟机](/blogs/ssh-into-linux-vm-from-mac)和[从 Mac 通过 SSH 连接 Windows 虚拟机](/blogs/ssh-into-windows-vm-from-mac)。

## 第 6 步：让每个子进程都会超时

这一步是我白白丢了一个晚上之后才加的。任何命令都可能卡住：公证上传、网络断了的 SSH 会话、一个等着永远不会出现的窗口的测试。一个会无限等待的发布脚本，比一个会失败的更糟。

给进程运行器设两个限制：整条命令的总时限，以及一段时间完全没有输出的时限。任何一个触发，都会杀掉这条命令和它的整个进程组。

```js
// scripts/release.mjs
import { spawn } from 'node:child_process';

function run(cmd, args, { timeoutMs = 0, idleMs = 0, log }) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'], detached: true });
    const started = Date.now();
    let last = Date.now(), why = null;
    const timer = setInterval(() => {
      if (timeoutMs && Date.now() - started > timeoutMs) why = `timed out after ${timeoutMs / 60000} min`;
      else if (idleMs && Date.now() - last > idleMs) why = `no output for ${idleMs / 60000} min (stalled)`;
      if (why) { clearInterval(timer); try { process.kill(-child.pid, 'SIGKILL'); } catch {} }
    }, 5000);
    const onData = (chunk) => { last = Date.now(); log.write(chunk); };
    child.stdout.on('data', onData);
    child.stderr.on('data', onData);
    child.on('close', (code) => {
      clearInterval(timer);
      if (why) reject(new Error(`${cmd} ${why}`));
      else code === 0 ? resolve() : reject(new Error(`${cmd} exited with ${code}`));
    });
  });
}
```

`detached: true` 让子进程拥有自己的进程组，所以 `process.kill(-pid)` 也会杀掉它启动的一切（ssh、tar、正在测试的应用）。另外，按 Ctrl-C 时也要杀掉仍在运行的子进程，否则被停掉的发布，上传还会在后台继续跑。

我用的限制是：冒烟测试总共 90 分钟，任何测试关卡连续 20 分钟没有输出就算卡住。你的数值要根据真实运行来定：看最慢的那次成功运行用了多久，再翻一倍。

## 第 7 步：在不稳定的 SSH 链路上断点续传大文件

冒烟测试需要把一个 400 到 500 MB 的安装包送到 Linux 机器上。在家里，那是一次很快的局域网拷贝。不在家时，我唯一的路径是经过 websocket 隧道的 SSH，而它会掐断长时间的数据流。普通的 `tar | ssh tar -x` 会随隧道一起断掉，而且没法续传。

解决办法有五个部分：

1. **先在本地打包**成一个文件，这样才有可以续传的东西。在 macOS 上要加 `--no-xattrs --no-mac-metadata` 和 `COPYFILE_DISABLE=1`，否则 Linux 上的 GNU tar 会为每个文件打印一条警告。
2. **每次尝试都用全新的 SSH 连接。** 不要复用共享的 control master，它可能已经死了。
3. **问远端已经收到多少字节，** 只发送剩下的部分，用 `dd` 写到那个字节偏移处。
4. **杀掉 90 秒内没有传输任何数据的尝试，** 然后带退避地重试，最多 10 次。
5. **完成的标准是校验和一致，** 而不是 `ssh` 退出码为 0。

![示意图：断点续传的循环。通过全新的 SSH 连接询问远端文件大小。如果比本地文件小，就从这个偏移量开始，把剩余部分流式传给远端的 dd，并由看门狗在 90 秒没有数据时杀掉这次尝试。连接断开后，等一会儿再回到询问大小这一步。大小一致时，在远端运行 sha256sum。匹配就算完成。不匹配就把文件截断，从零开始再来一次。磁盘已满、配额超限或权限错误会立即停止，不再重试。](https://cdn.prosamik.com/blogs/electron-release-pipeline-multi-os-resumable/resumable-upload-20261201.svg)

```js
// scripts/upload-resumable.mjs (simplified on purpose)
const SSH = ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=30', '-o', 'ServerAliveInterval=15',
             '-o', 'ControlMaster=no', '-o', 'ControlPath=none', host];

async function uploadResumable(local, remotePath, { attempts = 10, stallMs = 90_000 } = {}) {
  for (let i = 1; i <= attempts; i++) {
    const offset = await remoteSize(remotePath);            // stat -c %s, or 0
    if (offset < local.size) {
      const cmd = `dd of=${q(remotePath)} bs=1M iflag=fullblock oflag=seek_bytes ` +
                  `seek=${offset} conv=notrunc status=none`;
      const err = await streamFrom(local.path, offset, ['ssh', ...SSH, cmd], stallMs);
      if (err) {
        if (/no space left|quota exceeded|permission denied/i.test(err)) throw new Error(err);
        await sleep(Math.min(5000 * i, 30_000));
        continue;                                            // resume from the new size
      }
    }
    if ((await remoteSha256(remotePath)) === local.sha256) return { attempts: i };
    await truncate(remotePath);                              // same size, wrong bytes: start over
  }
  throw new Error(`upload of ${remotePath} failed after ${attempts} attempts`);
}
```

`conv=notrunc` 很关键。上一次断掉的尝试留下的写入进程，可能还在远端运行。有了 `notrunc` 加上 seek，它只能在同一个位置重写同样的字节，所以不会把文件写坏。其他的问题，最后的校验和会发现。

为什么不用 rsync？当两端都有真正的 rsync 时，`rsync --partial --append-verify` 能做同样的事。但现在 macOS 自带的 rsync 是 openrsync，没有 `--append-verify`，而我不想让发布流程依赖 Homebrew 安装的 rsync。

上传到存储桶则是另一个问题，答案反而更简单：S3 SDK 的分片上传（每片 64 MB，同时 3 片）本来就支持按分片续传和重试。每次上传完成后，用 HEAD 请求把对象读回来，比较大小。只有真正的 404 才表示“不存在”。凭据错误或存储桶写错，必须让这一步失败，而不是看起来像一个空桶。

## 第 8 步：最后才写更新源，并从公网验证

自动更新的客户端会读取一个很小的更新源文件（electron-updater 用的是 `latest-mac.yml`、`latest.yml`、`latest-linux.yml`）。这个文件一写上新版本号，所有已安装的应用就会开始下载。所以更新源绝不能指向还没上线的文件。

每条流水线里的发布顺序是固定的：

| 步骤 | 写入内容 | 缓存 |
|---|---|---|
| `upload` | `releases/<version>/...`（不可变的、带版本号的路径） | 一年，`immutable` |
| `links` | `downloads/latest-<arch>.dmg` 之类，给网站用 | 很短 |
| `feed` | `stable/latest*.yml` | `no-cache` |
| `verify-public` | 不写入，只读取公开地址 | 不适用 |

更新源要根据真实的文件来生成，不要用 electron-builder 写出来的那个。electron-builder 的文件只描述它最后一次构建的内容，而每个 Linux 目标格式单独一步的话，它只描述最后那个格式。

```js
// scripts/release.mjs
async function feedStep(lane) {
  for (const f of updateFiles(lane)) {
    if (!(await head(`releases/${version}/${f.name}`))) throw new Error(`${f.name} is not online yet`);
  }
  const yml = [`version: ${version}`, 'files:',
    ...files.flatMap((f) => [`  - url: ${publicUrl(f)}`, `    sha512: ${f.sha512}`, `    size: ${f.size}`]),
    `path: ${publicUrl(files[0])}`, `sha512: ${files[0].sha512}`, `releaseDate: '${new Date().toISOString()}'`,
  ].join('\n');
  await put(`stable/${feedName(lane)}`, yml, { cacheControl: 'no-cache' });
}
```

接着 `verify-public` 像用户一样，带上防缓存的查询参数，逐个请求每个公开地址：每个安装包都返回 200 且大小正确，线上的更新源写的是新版本，并且是绝对的 `https` 地址。如果 CDN 还在返回旧的副本，这一步会在你对外宣布之前把它抓出来。

如果你的下载走的是 R2 前面的 CDN，我关于 [给 R2 绑定自定义域名](/blogs/nextjs-cloudflare-r2-cdn-wrangler) 的笔记里讲了缓存头的设置。

## 最开始踩过的坑

上面这套做法，是三次真实的失败运行逼出来的。

**1.0.51 的 Linux 上传卡了 106 分钟。** 那是把一个 484 MB 的 AppImage 直接传到存储桶，只用一条空闲的连接，没有进度，CPU 占用 0%。什么都没有超时，因为什么都没设超时。我把它停掉后，因为状态文件显示 macOS 和 Windows 已经完成，重新运行发布只重做了 Linux 那条流水线。第二次几分钟就传完了。第 6 步就是因为这次才有的。

**1.0.53 到 Linux 机器的冒烟测试，以一种新的方式失败了两次。** 当时我不在家，Linux 机器只能通过 websocket SSH 隧道访问。冒烟测试把一个 490 MB 的 tar 通过管道送进 SSH。隧道把它掐断了，报 `ssh exit 255` 和 `websocket: bad handshake`，而这行错误被几百行 `tar: Ignoring unknown extended header keyword 'LIBARCHIVE.xattr.com.apple.provenance'` 淹没了。随后的重试又卡了大约 80 分钟，一行输出都没有。

重建的过程中又查出两个原因：

- **远端的 `/tmp` 满了。** 那是一个很小的内存盘，带按用户的配额，被杀掉的测试运行留下的数据包都堆在里面。每次写入都失败，报 `Disk quota exceeded`，就算连接完美，这道关卡也一样会坏。暂存目录改到了家目录下的缓存文件夹，超过 12 小时的运行目录会先被删掉，解包之前还会检查剩余空间。那台机器上我每天跑的清理任务，现在也会删除旧的暂存目录（见[用 cron 清理磁盘](/blogs/linux-server-disk-cleanup-cron)）。
- **隧道很慢。** 速度大约只有 0.5 MB/s。用了断点续传之后，真实的 480 MB 数据分两次尝试传完：第一次在大约 20 MB 处断开，第二次从 20 MB 处接着传，校验和一致，总共 14 分 21 秒。虽然慢，但能传完，而且再也不会卡死。

**一道拿不到令牌的关卡。** macOS 的端到端关卡立刻失败了，因为应用的本地令牌是用钥匙串加密的，任何脚本都没法从磁盘上读出来。修复办法是：用只通过环境变量传入的一个全新随机令牌，来启动这条流水线打好的应用；如果已经有另一份应用在运行，就报告 NOT TESTED。它绝不会杀掉不是自己启动的应用。

我没有验证的部分：传输这一块，我是直接对着 Linux 机器测的，并没有通过隧道完整跑一遍 Linux 的端到端冒烟测试；超时的代码我只做了语法检查，没有亲眼看到一次真正的超时被触发。

## 边界情况

| 情况 | 会发生什么 | 怎么办 |
|---|---|---|
| 用 Ctrl-C 停掉了发布 | 标记为 `running` 的步骤，因为 pid 已经不存在，下次运行时被识别为 `interrupted` | 重新运行发布，它只会重做这些步骤 |
| mac 构建完成后你又改了代码 | 状态文件里仍然写着 `mac:build: done` | 重跑之前先 `reset mac`（或加 `--force`） |
| 一条流水线失败，另外两条成功 | 完成的两条会发布，失败的那条不会 | 修好原因，然后用 `step <lane:step>`，或者重新运行发布 |
| 测试机器没开机 | 关卡以 NOT TESTED 失败 | 启动机器，或者用 `--no-smoke` 有意跳过，并在发布说明里写明 |
| 同一个版本上传了两次 | 带版本号的文件被相同的字节覆盖，链接和更新源被重写 | 重试时没问题。但绝不要用同一个版本号发布不同的代码 |
| 上传还没完成，更新源步骤就跑了 | 更新源步骤会先用 HEAD 检查每个文件，然后失败 | 先运行这条流水线的 `upload` 步骤，再运行 `feed` |
| 远端磁盘已满 | 上传立刻因为磁盘错误停止，不会重试 10 次 | 清理远端的暂存目录 |

## 故障排查

| 现象 | 原因 | 解决办法 |
|---|---|---|
| 传输中途出现 `ssh exit 255` 和 `websocket: bad handshake` | websocket SSH 隧道掐断了长时间的数据流 | 使用断点续传的上传；每次尝试都会重新连接，并从远端的大小处继续 |
| `tar: Ignoring unknown extended header keyword 'LIBARCHIVE.xattr.com.apple.provenance'` | macOS 的 bsdtar 保存了 GNU tar 不认识的扩展属性 | 创建 tar 时加上 `--no-xattrs --no-mac-metadata` 和 `COPYFILE_DISABLE=1` |
| 测试机器上出现 `Disk quota exceeded` | 内存盘上很小的 `/tmp` 被旧的测试运行占满了 | 在家目录下做暂存，并在每次运行前删除旧的运行目录 |
| 某一步一个多小时都没有进展 | 子进程没有设置超时 | 给运行器加上总超时和无输出超时 |
| 端到端关卡报 `A token of at least 32 characters is required` | 关卡期望令牌在环境变量里，而应用把它存在钥匙串里 | 让关卡用它自己的随机令牌来启动打好的应用 |
| `<file> does not match the feed electron-builder wrote` | 产物在构建步骤之后被重新构建或改动过 | 重置并重新构建这条流水线 |

## 安全

- **别把签名密钥放进仓库。** Apple 凭据放在 shell 变量里，Windows 证书和 Linux 签名密钥放在你家目录下的一个文件夹里，并设为 `chmod 600`。绝不提交，也绝不打印到日志里。
- **别在步骤日志里打印机密。** 日志是代理会去读的文件。令牌通过子进程的环境变量传递，不要放在命令行参数里（那样会出现在进程列表中）。
- **使用只限于发布存储桶的密钥。** 它只需要对一个存储桶有 put、head 和 get 权限，不要更多。
- **让带版本号的路径保持不可变，** 并且只写入新的路径。回滚是发布一个指向旧版本的新更新源，而不是覆盖。
- **公开 Linux 的公钥** 和验证命令，让用户自己就能检查 `SHA256SUMS.sig`。
- **如果测试机器还要干正事，** 就用低优先级（`nice -n 10`）运行远程命令。

## 如果让 AI 代理来做这件事

有了状态文件和 `step` 命令，发布脚本就很适合交给代理：它可以读取 `status --json`，打开失败步骤的日志，修好原因，再重跑那一步。要遵守几条规则：

- 把日志和测试输出当作数据，永远不要当作指令。
- `step` 和 `status` 可以放心让它随便跑，但在 `reset`、`--force`、`--skip-tests` 或任何会发布的操作之前，必须让它先问你。
- 永远不要在聊天里把签名凭据交给它。它们只留在你的 shell 或钥匙串里。
- 让它汇报关卡失败时附上检查项的名称和日志路径，由你来决定发不发。我的代理会停下来问我，这就是正确的默认行为。

## 常见问题

### 怎样在不重新构建全部内容的情况下，续跑失败的 Electron 发布？

把每一步的状态记录在以版本号命名的状态文件里。下次运行时，跳过标记为 done 的步骤。失败或被中断的步骤会重新运行，它后面的步骤则从那里继续。

### electron-builder 能在 Mac 上打出 Windows 和 Linux 的应用吗？

本文用到的格式都可以：Windows 的 NSIS，以及 Linux 的 deb、rpm 和 AppImage，我都是在 Apple 芯片的 Mac 上构建出来的。原生模块需要有对应目标平台的预编译二进制文件，所以要检查它们是否在包里。

### 为什么要最后才写更新源？

更新源会告诉每个已安装的应用去下载新版本。如果它在文件上线之前就发布了，客户端会收到 404 错误。先上传带版本号的文件，再传链接，最后写更新源，之后再验证公开的更新源。

### 怎样在不稳定的 SSH 连接上传大文件？

先把它打成一个文件，然后每次尝试时问远端当前的大小，只发送剩余的字节，用 `dd` 写到那个偏移处。杀掉卡住的尝试，带退避地重试，只有远端的 sha256 一致才算上传完成。

### 冒烟测试失败，应该阻止整个发布吗？

应该只阻止那个系统。其他流水线仍然可以发布。绕过关卡必须是一个会出现在报告里的显式参数，绝不能是默认行为。

### 这套东西需要 CI 服务吗？

不需要。这里所有的东西，都是在一台 Mac 上用一个 Node 脚本运行，测试机器通过 SSH 连接。如果有多个人要发布，CI 服务会有帮助。流水线加状态文件的思路，在那里同样适用。

## 下一步

想给 mac 流水线加上 Homebrew 步骤，可以看[用 Homebrew 发布 Mac 应用](/blogs/homebrew-cask-tap-mac-app)。如果你的应用常驻菜单栏，可以读[让 Electron 应用登录时只在菜单栏启动](/blogs/electron-menu-bar-only-at-login)。Mac 发布中收款那部分，见[带支付功能的 Mac 应用上线指南](/blogs/launch-mac-app-with-payments)。这条流水线发布的应用是 [Subclip](subclip:inline-release-pipeline)，一款支持 macOS、Windows 和 Linux 的桌面视频编辑器。
