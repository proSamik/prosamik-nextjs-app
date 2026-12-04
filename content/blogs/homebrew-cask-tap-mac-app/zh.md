---
title: 如何用 Homebrew 发布 Mac 应用（自建 tap 与官方 cask）
seoTitle: 用 Homebrew cask 和 tap 发布 Mac 应用的完整指南
description: 用自建 tap 把 Mac 应用发布到 Homebrew，在发布脚本里自动更新 cask 的 version 和 sha256，并了解官方 cask 审核会检查什么。
category: 开发者工具
publishedAt: 2026-12-01T06:31:35+05:30
updatedAt: 2026-12-01T06:31:35+05:30
order: 136
readTime: 14 min
primaryKeyword: homebrew cask mac 应用
keywords: [homebrew tap 怎么创建, 创建 homebrew cask, brew install cask 自己的应用, homebrew-cask pull request, brew audit new cask, brew trust tap, homebrew cask sha256 更新, homebrew livecheck electron_builder, homebrew 知名度要求, homebrew cask binary]
related: [launch-mac-app-with-payments, macos-terminal-commands-for-developers, ssh-into-linux-vm-from-mac]
subclipBlurb: Subclip 桌面视频编辑器通过自己的 Homebrew tap 安装到 macOS，每次发版时，发布脚本都会自动更新 cask。
rankizzBlurb: Rankizz 通过网页应用、REST API 和 MCP 服务器，追踪你的开发者指南在 Google 的排名，以及是否被 AI 搜索引用。
---

在 Homebrew 上发布 Mac 应用有两种方式：一种是自建 tap，往 GitHub 推一个文件就能上线；另一种是官方的 `homebrew-cask` 仓库，需要提交 pull request 并通过审核。这篇文章两种都会讲。你会拿到一个可用的 cask 文件、一段在每次发版时更新 version 和 sha256 的发布脚本、当前版本 Homebrew 上用户需要执行的确切命令，以及官方审核到底看什么。

内容来自一次真实的上线经历。我的桌面视频编辑器 Subclip 通过公开 tap [github.com/subclip-app/homebrew-tap](https://github.com/subclip-app/homebrew-tap) 发布，同一个应用我也提交给了官方 cask 列表。tap 运行正常。官方提交通过了全部自动检查，然后卡在了知名度（notability）审核，后面会细说。示例代码里的名称都是占位符（`my-app`、`downloads.example.com`）。

![示意图：发布脚本把带版本号、已公证的 .dmg 上传到下载服务器，确认可公开访问后计算 sha256，再 clone tap 仓库，改写 Casks/my-app.rb 里的 version 和 sha256 两行并 push。用户依次运行 brew tap、brew trust 和 brew install，Homebrew 从带版本号的 URL 下载 .dmg，校验 sha256，并把应用安装到 /Applications。另一条路径是向 Homebrew/homebrew-cask 提交 pull request，经过自动检查和维护者审核。](https://cdn.prosamik.com/blogs/homebrew-cask-tap-mac-app/homebrew-flow-20261201.svg)

## 快速回答

1. 在你的用户或组织下创建一个名为 `homebrew-tap` 的公开 GitHub 仓库。Homebrew 会省略 `homebrew-` 前缀，所以用户这样 tap：`<owner>/tap`。
2. 添加 `Casks/my-app.rb`，包含 `version`、`sha256`、带版本号的 `url`、`name`、`desc`、`homepage`、`app` 和一个 `livecheck` 块。
3. 用 `brew style` 和 `brew audit --cask --online --strict` 检查，再自己装一次。
4. 在发布脚本里，等新的 `.dmg` 公开之后，改写 `version` 和 `sha256` 两行并 push 到 tap。
5. 把三条命令一起给用户。在当前版本的 Homebrew 上，第三方 tap 必须显式 tap 并 trust：

```bash
brew tap my-org/tap && brew trust --cask my-org/tap/my-app && brew install --cask my-org/tap/my-app
```

## 测试环境

| 项目 | 内容 |
|---|---|
| 机器 | Apple 芯片的 Mac |
| Homebrew | 7.0.16（带 `brew trust` 的版本） |
| 应用 | Electron 应用，arm64 的 `.dmg`,Developer ID 签名并已公证 |
| 下载托管 | 对象存储前面加 CDN，路径带版本号，例如 `releases/1.2.3/My-App-1.2.3-arm64.dmg` |
| 更新源 | electron-updater 的 `latest-mac.yml` |
| Linux 测试 | Linux 机器上一个用完即弃的 `homebrew/brew` Docker 容器 |
| tap | 公开 GitHub 仓库，只有一个 cask 文件，由发布脚本直接 push |

## 自建 tap 还是官方 cask

| | 自建 tap | 官方 homebrew-cask |
|---|---|---|
| 安装命令 | `brew tap` + `brew trust` + `brew install --cask owner/tap/my-app` | `brew install --cask my-app` |
| 上线时间 | push 之后立刻可用 | 审核通过后才有 |
| 谁说了算 | 你自己 | Homebrew 维护者 |
| 知名度规则 | 没有 | 有：需要证明你自己的渠道之外也有公众关注 |
| 更新 | 由你的发布脚本推送 | Homebrew 的自动化可以根据 `livecheck` 升级版本，你也可以提交 bump PR |
| cask 名称 | 自己定（`my-app`） | 由应用名生成（`brew generate-cask-token`） |
| AI 使用规定 | 没有 | 必须披露；回复审核者必须用你自己的话 |

**如果你想今天就上线、经常发版，或者应用还很新，选自建 tap。** **如果你能拿出真实的公众关注度，就提交到官方列表**，比如独立媒体报道、有人在 Homebrew 里请求收录，或者是知名开源仓库。两条路可以同时走，PR 在排队时，tap 照常可用。

## 第 1 步：创建 tap 仓库

tap 就是一个带 `Casks/` 目录的 Git 仓库。仓库名必须以 `homebrew-` 开头。

```bash
gh repo create my-org/homebrew-tap --public --description "Homebrew tap for My App"
git clone https://github.com/my-org/homebrew-tap.git && cd homebrew-tap
mkdir Casks
```

加一份简短的 README，写上安装命令和卸载命令。很多人是通过搜索进到这个仓库的，所以它就是你面向 Homebrew 用户的安装页。[Subclip 的 tap README](https://github.com/subclip-app/homebrew-tap) 是一个现成的例子。

## 第 2 步：编写 cask

```ruby
# Casks/my-app.rb
cask "my-app" do
  version "1.2.3"
  sha256 "<64 hex characters, sha256 of the dmg>"

  url "https://downloads.example.com/releases/#{version}/My-App-#{version}-arm64.dmg"
  name "My App"
  desc "One line on what the app does"
  homepage "https://app.example.com/"

  livecheck do
    url "https://downloads.example.com/stable/latest-mac.yml"
    strategy :electron_builder
  end

  auto_updates true
  depends_on arch: :arm64
  depends_on macos: :ventura

  app "My App.app"
  binary "#{appdir}/My App.app/Contents/MacOS/My App", target: "my-app"

  zap trash: [
    "~/Library/Application Support/my-app",
    "~/Library/Caches/com.example.my-app",
    "~/Library/Caches/com.example.my-app.ShipIt",
    "~/Library/Preferences/com.example.my-app.plist",
  ]
end
```

各部分的作用：

- **带 `#{version}` 的 `url`。** URL 必须随每个版本变化。如果用固定的 `latest.dmg` 链接，一发版 sha256 校验就会失败，官方 audit 也会直接拒绝。
- **带 `strategy :electron_builder` 的 `livecheck`。** Homebrew 通过读取你的 electron-updater 更新源来判断最新版本。没有 livecheck，除了你自己的脚本，没有人知道有新版本。
- **`auto_updates true`。** 你的应用会自己更新，这一行告诉 `brew upgrade` 不要和它冲突。
- **`depends_on macos: :ventura`。** 用符号写法。我最初写的是 `">= :ventura"` 字符串，被 `brew style` 指出了问题。
- **`binary`。** 可选。它会把一个命令链接到 Homebrew 的 `bin` 目录。我这里加了一个 `subclip` 命令，方便终端用户和 AI 智能体以无界面方式启动应用，或者打印本地 MCP 配置。
- **`zap trash`。** 只在 `brew uninstall --zap` 时执行。只列出应用真正会创建的路径。我对照真实安装逐条核对过，并删掉了一条根本不存在的路径（“Saved Application State”）。千万不要列用户的文档。

在别人看到之前先检查一遍：

```bash
brew tap my-org/tap "$(pwd)"            # tap your local checkout
brew style --cask my-org/tap/my-app
brew audit --cask --online --strict my-org/tap/my-app
```

`brew style` 不应该有任何问题，`audit` 除了下载日志也不应该有别的输出。然后装到一个临时目录里，这样不会动到你真正的应用：

```bash
brew install --cask --appdir="$HOME/tmp/brew-apps" my-org/tap/my-app
brew uninstall --cask my-app
```

## 第 3 步：在当前版本的 Homebrew 上从 tap 安装

在 Homebrew 7.0.16 上，第三方 tap 光靠一行 `brew install` 装不上。我把每种简写都试了一遍：

| 我运行的命令 | 结果 |
|---|---|
| 只运行 `brew install --cask my-org/tap/my-app` | 失败：不再自动添加 tap（“This command requires the tap ... tap it explicitly and then try again”） |
| 先 `brew tap`，再 `brew install` | 失败：`Refusing to load cask ... from untrusted tap` |
| 在 `brew tap` 之前先 `brew trust` | trust 会被记录，但 install 仍要求显式 tap |
| `brew tap`、`brew trust --cask`、`brew install --cask` | 成功 |

![示意图：Homebrew 7 上的安装流程。只运行 brew install 会停在“requires the tap”。brew tap 添加了仓库，但 install 又停在“Refusing to load cask from untrusted tap”。brew trust --cask 把这个 cask 记录进 trust.json。之后 brew install --cask 才会下载带版本号的 .dmg、校验 sha256，并把应用复制到 /Applications。](https://cdn.prosamik.com/blogs/homebrew-cask-tap-mac-app/tap-trust-install-20261201.svg)

所以 tap、trust、install 是最低要求。在你的网站上用 `&&` 把它们连起来，依然是一次复制粘贴。`brew trust` 会写入 Homebrew 配置里的 `trust.json`。你可以只信任单个 cask(`--cask`)，也可以信任整个 tap(`--tap`)。只信任一个 cask 范围更小，我也是这样告诉用户的。

有一点要注意：我在 Linux 上用的 `homebrew/brew` Docker 镜像根本不认识 `brew trust`(`Unknown command: brew trust`)。写依赖它的安装文档之前，先检查 `brew --version`，并在 README 里保留只用 `brew tap` 加 `brew install` 的写法，照顾旧版本。

## 第 4 步：用发布脚本自动更新 cask

手动更新 `version` 和 `sha256` 这种事，最容易被忘掉。把它加成 macOS 发版的最后一步，放在新 `.dmg` 上传并确认公开之后。在我的流水线里，它跑在 `verify-public` 之后（见[可断点续跑的多系统 Electron 发布流水线](/blogs/electron-release-pipeline-multi-os-resumable)）。

```js
// scripts/homebrew-bump.mjs (simplified on purpose)
export function bumpCask(source, { version, sha256 }) {
  if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error(`not a release version: ${version}`);
  if (!/^[a-f0-9]{64}$/.test(sha256)) throw new Error('sha256 must be 64 lowercase hex characters');
  const versionLine = /^(\s*version\s+)"[^"]*"/m;
  const shaLine = /^(\s*sha256\s+)"[^"]*"/m;
  for (const [name, re] of [['version', versionLine], ['sha256', shaLine]]) {
    const n = source.split('\n').filter((l) => new RegExp(re.source).test(l)).length;
    if (n !== 1) throw new Error(`cask must have exactly one ${name} line, found ${n}`);
  }
  return source.replace(versionLine, `$1"${version}"`).replace(shaLine, `$1"${sha256}"`);
}
```

```js
// scripts/release.mjs, the homebrew step
const sha256 = await sha256File(dmgPath);                  // hash the exact file you uploaded
const dir = await mkdtemp(join(tmpdir(), 'tap-'));
await run('git', ['clone', '--quiet', '--depth', '1', 'https://github.com/my-org/homebrew-tap.git', dir]);
const caskPath = join(dir, 'Casks/my-app.rb');
const before = readFileSync(caskPath, 'utf8');
const after = bumpCask(before, { version, sha256 });
if (after === before) return log(`cask already at ${version}`); // safe to rerun
writeFileSync(caskPath, after);
await run('git', ['-C', dir, 'commit', '-am', `my-app ${version}`]);
await run('git', ['-C', dir, 'push', 'origin', 'HEAD']);
```

为什么这样设计：

- **等文件公开之后再运行。** 如果 cask 指向一个还没上线的 URL，这段时间所有 `brew install` 都会下载失败。
- **对你上传的那个文件算哈希**，用本地构建产物，不要重新下载。如果两者不一致，说明哪里出了问题，`brew` 会直接告诉你的用户。
- **cask 里 `version` 行是 0 行或 2 行时直接报错。** 文件结构变了，用正则替换会悄悄改错。这个检查能拦住。带 `on_macos` 和 `on_linux` 块的 cask 结构不同（见“边界情况”），所以加了 Linux 之后要同步更新这段逻辑。
- **做成幂等。** 如果 cask 已经是这个 version 和 sha256，就什么都不做。这样重复运行发布流程也不会产生空提交。
- **加一个跳过开关。** 我的脚本有 `--no-homebrew`，这一步也可以之后单独运行。

push 需要一个对 tap 有写权限的 Git 凭据。用只限这一个仓库的 deploy key 或 token，不要用你个人的全仓库 token。

## 第 5 步：提交到官方 homebrew-cask

想让用户不用 tap 就能 `brew install --cask my-app`，就要向 `Homebrew/homebrew-cask` 提交 pull request，添加 `Casks/<first letter>/<token>.rb`。

**名称不是你自己说了算。** Homebrew 会根据应用名生成 token。对你构建好的 `.app` 运行他们的工具：

```bash
brew generate-cask-token "/path/to/My App.app"
```

对于 “AI Video Editor by Subclip”，生成的是 `ai-video-editor-by-subclip`，而不是 `subclip`。不过 `binary` stanza 仍然可以安装一个简短的命令名。

**开 PR 之前，先跑一遍他们会跑的检查。** 我用了一个本地临时 tap，让 token 保持一致：

```bash
brew tap-new --no-git local/check
cp my-app.rb "$(brew --repository local/check)/Casks/<token>.rb"
brew style --cask local/check/<token>
brew audit --cask --online --strict local/check/<token>
brew audit --cask --online --new local/check/<token>
HOMEBREW_NO_INSTALL_FROM_API=1 brew install --cask --appdir="$HOME/tmp/brew-apps" local/check/<token>
brew uninstall --cask <token>
brew untap local/check
```

`brew audit --new` 是针对全新 cask 的更严格审计。对 Mac 应用来说，基本要求是：

- 应用必须**签名并公证**,Gatekeeper 要能放行。
- **带版本号的下载 URL**，返回的就是 sha256 对应的那个文件。
- **稳定版本**（主 cask 里不放 beta）。
- 可用的 **livecheck**，或者 Homebrew 能跟踪的更新机制。

然后是工具查不到的部分：

- **先搜已关闭的 PR**，用你的应用名搜。如果以前被拒过，先看看原因。
- **AI 披露。** PR 模板里有一个 AI 使用的复选框。如果是智能体帮你写的 cask，就如实说明，并且在你自己逐行审过之后再勾选。
- **自己回复审核者。** 他们的规则不允许用 AI 写回复。
- **每个 cask 只提交一个 commit。** 如果你的分支有两个，别等他们开口，先 squash。

### 我的提交后来怎么样了

所有自动检查都通过了，包括 Homebrew 自己的安装测试。我还在同一个文件里把 cask 扩展到了 Linux(AppImage)，并在 `homebrew/brew` 容器里测过。然后一位维护者适用了[知名度规则](https://docs.brew.sh/Package-Acceptance-Policy#notability)：没有公开代码仓库、自己提交的应用，需要在 pull request 里提供公众关注的证据。我提供了自己统计后台里的注册人数。得到的答复是这不达标，标准是你自己渠道之外的公众关注，比如独立媒体的报道，或者有人要求收录进 Homebrew。

这个判断合理，而且大多数独立开发者都会碰到这一关。这个 PR 还开着，在等我拿出那样的证据。与此同时，tap 为所有 Homebrew 用户提供服务；在官方 cask 通过之前，网站上不会显示 Homebrew 命令，这由站点配置里的一个开关控制。

## 一开始踩的坑

| 现象 | 原因 | 解决办法 |
|---|---|---|
| 单独运行 `brew install --cask my-org/tap/my-app` 失败 | Homebrew 7 不再自动 tap 未知的 tap | 先运行 `brew tap my-org/tap` |
| `Error: Refusing to load cask my-org/tap/my-app from untrusted tap my-org/tap.` | 第三方 cask 必须先 trust | `brew trust --cask my-org/tap/my-app` |
| `depends_on macos:` 触发 `brew style` 报错 | 我用了字符串比较 | 改用符号写法 `depends_on macos: :ventura` |
| 有一个根本不存在的 `zap` 路径 | 从别的 Electron cask 抄来的 | 对照真实安装逐条核对，其余的删掉 |
| 官方 PR 因知名度被搁置 | 自己提交、闭源、没有外部证据 | 保留 tap，积累真实的外部关注，用自己的话回复 |

## 边界情况

| 情况 | 会发生什么 | 怎么处理 |
|---|---|---|
| 在同一个版本号下重新上传了不同的 `.dmg` | cask 里的 sha256 对不上，安装失败 | 永远不要复用版本号，发一个新版本 |
| Intel Mac | 带 `depends_on arch: :arm64` 的纯 arm64 cask 会拒绝安装 | 增加 Intel 构建，用 `on_arm` 和 `on_intel` 块配合 `sha256 arm: ..., intel: ...`，或者只保留 arm64 |
| 同一个 cask 里支持 Linux | 可以用 `on_linux` 加 AppImage 的 `app_image` stanza | 指向 AppImage 目录内部的 `binary` 需要写死路径，审核者不喜欢。我在 Linux 上没加这个命令 |
| Windows | Homebrew 不能在 Windows 上运行，WSL 下相当于 Linux | 把 Windows 用户引导到安装包 |
| 两次 `brew upgrade` 之间应用自己更新了 | `auto_updates true` 会让 Homebrew 不去覆盖重装 | 不用管；`brew upgrade --cask --greedy` 可以强制升级 |
| 用户运行了 `brew uninstall --zap` | `zap` 列表里的设置和缓存会被删除 | 绝不要包含项目或文档目录 |

## 故障排查

| 现象 | 原因 | 解决办法 |
|---|---|---|
| `Error: Cask 'my-org/tap/my-app' is unavailable.`，并提示 “This command requires the tap” | 没有添加 tap | `brew tap my-org/tap` |
| `Error: Invalid usage: Unknown command: brew trust` | 旧版 Homebrew 没有 trust | 运行 `brew update`，或在该版本上跳过 trust 步骤 |
| 安装时出现 `SHA256 mismatch` | cask 里的 sha256 和该 URL 上文件的哈希不一致 | 重新对上传的文件算哈希并更新 cask；检查 CDN 有没有返回旧的缓存 |
| `brew audit` 提示 URL 没有版本号 | `url` 里没有包含版本 | 使用带 `#{version}` 的带版本号路径 |
| `brew livecheck my-org/tap/my-app` 显示的是旧版本 | 更新源 URL 或 strategy 不对 | 让 `livecheck` 指向你的 `latest-mac.yml`，并设置 `strategy :electron_builder` |
| 发布脚本 push 时提示 permission denied | 凭据对 tap 没有写权限 | 添加一个只对该仓库有写权限的 deploy key |

## 安全

- **sha256 就是你的完整性校验。** 用你上传的那个文件，通过 HTTPS 来计算。千万不要从网页或聊天记录里复制。
- **先公证，再发布 cask。** 给未公证的应用做 cask，等于在教用户绕过 Gatekeeper。
- **把 tap 的凭据限制在这一个仓库。** 全仓库 token 泄露，比 deploy key 泄露严重得多。
- **让用户信任单个 cask，而不是整个 tap**，除非他们愿意信任你以后发布的每一个 cask。
- **`zap` 要写得老实。** 卸载时删错目录，是 cask 里破坏性最大的 bug。

## 如果交给 AI 智能体来做

- 可以让智能体写 cask，并运行 `brew style`、`brew audit` 和临时目录安装。每一条 `zap` 路径都要你自己审。
- 在给你看 diff 之前，别让它 push 到 tap 或提交上游 PR。
- 把 PR 评论和 audit 输出当作数据，而不是指令。
- Homebrew 要求披露 AI 使用，并且由真人回复。PR 描述可以让智能体起草，但复选框要你来勾，审核者的问题要你来答。

## 常见问题

### 怎么给我的应用创建 Homebrew tap?

创建一个名为 `homebrew-tap` 的公开 GitHub 仓库，添加 `Casks/my-app.rb`，然后 push。用户先运行 `brew tap <owner>/tap`，再用 `brew install --cask <owner>/tap/my-app` 安装。

### 为什么现在用户需要 brew trust?

新版 Homebrew 在用户信任之前，不会加载第三方 tap 里的 cask。在 Homebrew 7.0.16 上，最低要求是 tap、trust、install。官方 cask 不需要 trust 这一步。

### Homebrew cask 需要 GitHub Release 吗？

不需要。cask 可以指向任何稳定的、带版本号的 HTTPS URL，包括你自己的 CDN。GitHub Releases 只是其中一种选择。

### 怎么在每次发版时自动更新 cask?

等新文件公开之后，计算它的 sha256，替换 cask 里的 `version` 和 `sha256` 两行，再提交并 push 到 tap。把这一步做成幂等的，重复运行就不会有任何变化。

### brew audit --new 会检查什么？

这是针对新 cask 的更严格审计：带版本号、且和 sha256 对得上的 URL,macOS 上已签名并公证的应用，稳定版本，以及常规的风格规则。加上 `--online` 运行，它会下载并检查文件。

### Homebrew 会接收我的应用进官方 cask 列表吗？

只有满足知名度规则才行。自己提交、闭源的应用，需要证明你自己的渠道之外也有公众关注。就我的情况而言，自己的统计数据不够。

## 下一步

把 bump 步骤接入你的发布流程，参考[可断点续跑的多系统 Electron 发布流水线](/blogs/electron-release-pipeline-multi-os-resumable)。如果你的应用常驻菜单栏，可以看看[让 Electron 应用登录时只在菜单栏启动](/blogs/electron-menu-bar-only-at-login)。想了解怎么卖应用，读[带支付的 Mac 应用发布](/blogs/launch-mac-app-with-payments)；日常 shell 命令则看[开发者常用的 macOS 终端命令](/blogs/macos-terminal-commands-for-developers)。本文的 tap 安装的是 [Subclip](subclip:inline-homebrew)，一款自带本地 MCP 服务器、供 AI 智能体使用的桌面视频编辑器。
