---
title: "如何在 Mac 上用 Colima Docker 构建 Next.js 镜像（不用 Docker Desktop）"
seoTitle: "如何在 Mac 上用 Colima Docker 构建 Next.js 镜像"
description: 我怎么把 Next.js 构建从 Coolify VPS 挪到家里的 Linux 旧电脑，再挪到装了 Docker Desktop 和 Colima 的 Mac。附上踩过的每个坑，以及每种方案的构建耗时。
category: 部署
publishedAt: 2026-12-05T04:30:00+05:30
updatedAt: 2026-12-05T04:30:00+05:30
order: 150
readTime: 15 min
primaryKeyword: colima docker
keywords: [colima docker, docker desktop 替代品, colima 和 docker desktop 对比, ghcr, github container registry, nextjs docker, docker build platform linux/amd64, docker rosetta, lima 虚拟机, orbstack 和 docker desktop 对比]
related: [nextjs-memory-limits-vps-coolify, nextjs-heap-out-of-memory-coolify-watchdog, coolify-healthcheck-nextjs-docker-railpack, debug-failed-coolify-deploy-builds-locally]
subclipBlurb: Subclip 是一款桌面视频编辑器，官网跑在 Next.js 和 Coolify 上，用的就是这些构建以前拖慢的那台 VPS。
rankizzBlurb: Rankizz 会追踪你的页面在 Google 上的排名，以及有没有被 AI 搜索引用，所以部署搞挂网站这种事，会直接反映在你的数据里。
---

现在我在 Mac 上用 **Colima Docker** 构建 Next.js 的 Docker 镜像，推送到 GitHub Container Registry（GHCR），Coolify 只负责拉取和运行。Colima 是免费的命令行工具，可以替代 Docker Desktop。我的 VPS 再也不跑 `next build` 了。走到这一步经历了三个阶段：先是家里一台装了 Linux 的旧笔记本，然后是 Mac 上的 Docker Desktop，最后是 Colima。这篇文章讲完整的过程，包括具体数字、各方案的取舍，以及我犯过的每个错误。

为什么要折腾？Coolify 会在运行应用的同一台服务器上构建应用。我的服务器只有 2 个 vCPU 和 8 GB 内存，还跑着不止一个应用。在上面构建一次 Next.js，要占大约 3.3 GB 内存和大部分 CPU，一跑就是 20 多分钟，期间同一台服务器上的另一个应用内存耗尽，一直返回 503。解决办法说起来很简单：换个地方构建，只给服务器一个现成的镜像。

![示意图，改造前后对比。改造前：git push 让 Coolify 在生产 VPS 上运行 next build，占用约 3.3 GB 内存，持续 20 多分钟；同一台 VPS 上的另一个应用得不到资源，健康检查失败并返回 503。改造后：在 Mac 上运行 npm run deploy，用 Colima 在 Mac 上（或在家里的 Linux 机器上）构建 linux/amd64 镜像，带着提交标签和 latest 标签推送到私有的 GHCR 仓库，再调用 Coolify API；VPS 拉取镜像，新容器健康后才替换旧容器，VPS 上不再有任何构建。](https://cdn.prosamik.com/blogs/colima-docker-mac-build-nextjs-images/build-before-after-20261205.svg)

## 快速答案

1. 给 Next.js 应用写一个多阶段 Dockerfile，用 `docker build --platform linux/amd64` 构建，因为大多数 VPS 是 x86_64。
2. 在 Apple Silicon 的 Mac 上安装 Colima，并开启 Rosetta 启动：`colima start --vm-type vz --vz-rosetta --cpu 8 --memory 16`。它跑的 Docker 引擎和 Docker Desktop 一样，但没有应用，也没有菜单栏图标。
3. 把镜像推送到镜像仓库。GHCR 免费，还能设为私有；服务器登录时用只有 `read:packages` 权限的令牌。
4. 在 Coolify 里选 **Docker Image** 构建方式，关掉 push 时自动部署，用 API（`POST /api/v1/deploy`）触发部署。
5. 把 Next.js 的构建 worker 数量（`experimental.cpus`）限制在 Docker 虚拟机内存装得下的范围内，否则构建会因为 "cannot allocate memory" 而挂掉。

## 我的环境

- **生产环境：** 一台 2 vCPU、8 GB 内存的 VPS，x86_64，跑着 Coolify 和几个 Next.js 应用。
- **本文用的应用：** 就是这个网站，一个 Next.js 应用，构建时要预渲染约 4,800 个页面（博客文章有 10 种语言）。
- **构建机器 1：** 家里一台旧的 Intel MacBook Air，装了 Ubuntu：x86_64，4 核，7.3 GB 内存。
- **构建机器 2：** 我平时用的 Mac，Apple Silicon（arm64），24 GB 内存。

你的配置不一样也没关系，步骤是相同的。[我那篇 Next.js 内存限制的文章](/blogs/nextjs-memory-limits-vps-coolify)里有一节，解释了为什么构建比运行时多吃那么多内存。

## 第 1 步：在家里的 Linux 机器上构建

最省事的构建机器，是 CPU 架构和服务器一致的那台。这台旧笔记本和我的 VPS 一样是 x86_64，所以在上面构建的镜像可以直接在服务器上运行。

我 Mac 上的部署脚本做这几件事：

1. 通过 SSH 把工作目录发到那台机器上（用 `git ls-files` 配合 `tar`），所以 `node_modules`、`.next` 和 `.env` 文件都不会带过去。
2. 单独发送构建时用的 env 文件，并作为 BuildKit secret 挂载，这样它不会留在任何镜像层里。
3. 运行 `docker build`，推送两个标签（提交哈希和 `latest`），然后调用 Coolify API。

Dockerfile 就是一个常见的多阶段 Next.js Docker 配置。关键在构建阶段：

```dockerfile
FROM node:22-bookworm-slim AS build
WORKDIR /app
ARG NEXT_BUILD_CPUS=2
ENV NEXT_BUILD_CPUS=$NEXT_BUILD_CPUS
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Server-side env for the build only: mounted, never copied into a layer.
RUN --mount=type=secret,id=buildenv,target=/app/.env.production,required=false \
    npm run build && npm prune --omit=dev --no-audit --no-fund
```

构建命令：

```bash
docker build --secret id=buildenv,src=.env.build \
  --build-arg NEXT_BUILD_CPUS=3 \
  -t ghcr.io/<you>/<app>:<commit> -t ghcr.io/<you>/<app>:latest .
```

`NEXT_BUILD_CPUS` 会传给 `next.config.ts` 里的 `experimental.cpus`，决定有多少个 worker 来预渲染页面。每个 worker 都在内存里放一份完整的应用，所以构建装不装得下，就看这个数字：

```ts
experimental: {
  cpus: Number(process.env.NEXT_BUILD_CPUS) || 2,
},
```

结果：每次构建约 **25 分钟**（其中 17.5 分钟用来预渲染页面，3 个 worker），再加上从家里上传镜像的约 4 分钟。慢是慢，但 VPS 安然无恙，这才是目的。

问题在于：笔记本必须开着，还得连得上。我的脚本先走局域网，再走 Cloudflare Tunnel，因为 `.local` 主机名只能通过 mDNS 解析，而 mDNS 在我的有线和 Wi-Fi 网络之间不互通。这让我把目光转向了桌上那台更快的机器。

## 第 2 步：Mac 的难题，ARM 和 x86

我的 Mac 是 Apple Silicon，也就是 arm64。我的 VPS 是 x86_64。由此冒出两个独立的问题：

1. **macOS 根本跑不了 Linux 容器。** 容器共用宿主机的内核，而 macOS 没有 Linux 内核。Mac 上所有的 Docker 工具，都是先跑一个小型 Linux 虚拟机，再把容器放进去运行。
2. **那台虚拟机也是 arm64。** 在 Mac 上直接 `docker build`，得到的是 arm64 镜像。放到 x86 服务器上运行会报 `exec format error`。必须用 `docker build --platform linux/amd64` 指定服务器的架构。

所以这台虚拟机得能跑 x86_64 代码。有两种办法：

- **QEMU 模拟**用软件逐条翻译指令。哪里都能用，但慢很多倍，一个大型 Next.js 构建可能要跑好几个小时，或者直接内存不足。
- **Rosetta** 是 Apple 自带的 x86 翻译器，可以通过 Apple 的 Virtualization.framework 在 Linux 虚拟机里运行，快得多。Docker Desktop 和 Colima 都能用。

![Apple Silicon Mac 上各层关系的示意图：arm64 的 macOS 没有 Linux 内核，所以没有原生容器。Apple 的 Virtualization.framework 运行一个带 Docker 引擎的 arm64 Linux 虚拟机，来自 Colima（基于 Lima）或 Docker Desktop。虚拟机里的 Rosetta 把 x86_64 指令快速翻译成 ARM，所以 docker build --platform linux/amd64 能把 node、npm 和 next build 当作 x86_64 代码来运行。产物是一个 linux/amd64 镜像，可以直接在 x86_64 的 VPS 上运行；arm64 镜像放上去会报 exec format error。没有 Rosetta 时，QEMU 模拟也能用，但慢很多倍。](https://cdn.prosamik.com/blogs/colima-docker-mac-build-nextjs-images/mac-virtualization-layers-20261205.svg)

## 第 3 步：Docker Desktop

Docker Desktop 是理所当然的第一选择：`brew install --cask docker-desktop`，启动，构建。在 Apple Silicon 上 Rosetta 默认是开着的。

它能用，但一开始出了两个问题：

1. **构建在 4,803 个页面里跑到第 625 个就挂了**，报错是 `failed to receive status: rpc error: code = Unavailable desc = error reading from server: EOF`。这条信息只字不提内存，但原因就是内存：虚拟机只有 3.8 GB（之前安装时留下的旧设置），Next.js 的 worker 把它占满，虚拟机里的 Docker 引擎被杀掉了。我在 Settings > Resources 里把内存调到 15 GB 之后，同样的构建就通过了。
2. **没法用脚本改它的设置。** Docker Desktop 把设置放在 `~/Library/Group Containers/` 下的一个文件里，而 macOS 保护这个目录。在终端里读它会报 `Operation not permitted`。内存、Rosetta 和"登录时启动"都得在应用里点。

用 15 GB 内存和 3 个 worker，预渲染花了 **9.6 分钟**，整个构建约 **11 分钟**，比那台笔记本快了一倍还多，尽管每条指令都要经过 Rosetta。

我不喜欢的地方：Docker Desktop 只要在运行，菜单栏里就一直挂着那个鲸鱼图标，而且它想开机自启。我每次部署只需要用几分钟 Docker。`docker desktop start` 和 `docker desktop stop` 命令是有的，脚本可以用它们来启停，但为了一个后台任务开一个完整的桌面应用，还是太重了。

## 第 4 步：Colima，我留下的 Docker Desktop 替代品

[Colima](https://github.com/abiosoft/colima) 是一个免费的开源命令行工具，基于 [Lima](https://lima-vm.io/)（macOS 上的 Linux 虚拟机）运行一个带 Docker 引擎的 Linux 虚拟机。没有应用，没有窗口，也没有菜单栏图标。你照常用 `docker` 命令、同样的 Dockerfile 和同样的仓库登录，产出的镜像也完全一样，因为里面的引擎，和 Docker Desktop 以及你的 Linux 服务器上跑的是同一个。

你得不到的：Docker Desktop 的仪表盘、扩展、Docker Scout 和 Kubernetes 开关。构建脚本一个都用不上。

安装：

```bash
brew install colima docker docker-buildx docker-credential-helper
colima start --vm-type vz --vz-rosetta --arch aarch64 --cpu 8 --memory 16 --disk 60
docker run --rm --platform linux/amd64 alpine uname -m   # prints x86_64
colima stop
```

`--vm-type vz` 使用 Apple 的 Virtualization.framework，`--vz-rosetta` 为 x86 镜像开启 Rosetta，设置全是命令行参数，所以脚本可以直接指定。第一次 `colima start` 会创建虚拟机，之后的启动会复用它。

在我的部署脚本里，Mac 构建会先启动虚拟机，构建完再停掉，构建失败也一样：

```bash
start_vm() {
  docker info >/dev/null 2>&1 && return    # already running: leave it alone
  colima start --vm-type vz --vz-rosetta --arch aarch64 --cpu 8 --memory 16 --disk 60
  STARTED_VM=1
}
stop_vm() { [ "${STARTED_VM:-}" = 1 ] && colima stop; }
trap stop_vm EXIT
```

### Colima 构建耗时

| 配置 | Worker 数 | 预渲染 | 整个构建 |
| --- | --- | --- | --- |
| Colima，12 GB | 3 | 13.4 分钟 | 约 14 分钟 |
| Colima，16 GB | 4 | 6.6 分钟 | 8 分 22 秒 |
| Colima，16 GB | 8 | 9.5 分钟 | 约 11 分钟 |

worker 多了并不会更快：用 8 个时，worker、Next.js 主进程和 Rosetta 一起抢虚拟机的 8 个 CPU，预渲染花了 9.5 分钟，而不是 6.6 分钟。在这台 Mac 上，4 个是最合适的。

用 16 GB 和 4 个 worker，一次完整部署（构建、上传到 GHCR、Coolify 替换容器）大约要 **12 分钟**。在家里那台笔记本上要 30 分钟左右，在 VPS 上构建则要 20 多分钟，还会把另一个应用搞挂。构建期间虚拟机占用我 Mac 24 GB 内存里的 16 GB；停掉之后什么都不占。

## Colima、Docker Desktop 和 Linux 机器对比

| | 家里的 Linux 机器 | Docker Desktop | Colima |
| --- | --- | --- | --- |
| 构建 x86 镜像 | 原生 | 通过 Rosetta | 通过 Rosetta |
| 整个构建（本站） | 约 25 分钟 | 约 11 分钟（15 GB） | 约 8.5 分钟（16 GB） |
| 图形界面或菜单栏图标 | 没有 | 运行时有 | 没有 |
| 能否用脚本改设置 | 能 | 不能（文件受保护） | 能（命令行参数） |
| 是否必须开机并可访问 | 是 | 否 | 否 |
| 是否占用 Mac 内存 | 否 | 是，运行时 | 是，运行时 |
| 价格 | 手头现成的硬件 | 个人和小型企业免费 | 免费，开源 |

**OrbStack** 是另一个很受欢迎的 Docker Desktop 替代品（"orbstack vs docker desktop" 也是常见的搜索词）。它是一个打磨得很好、速度很快的 Mac 应用，支持 Rosetta，个人使用免费。我没有测试它，因为我想要完全没有图形界面，而 Colima 正好满足。

## Coolify 怎么配合

Coolify 可以直接运行现成的镜像，不必从 Git 构建。要配置四件事，每一件我都失败过一次。

**1. 私有镜像需要在服务器上登录镜像仓库。** 我的 GHCR 包是私有的，所以服务器没登录之前，Coolify 拉取镜像会失败。用一个只有 `read:packages` 权限的 GitHub 令牌，并以 Coolify 运行 Docker 所用的用户登录，标准安装下就是 root：

```bash
sudo docker login ghcr.io -u <github-user> --password-stdin < token.txt
```

我第一次用普通用户登录，报 `error saving credentials: ... permission denied`，因为那个用户的 `~/.docker` 文件夹属于 root。构建机器需要另一个有 `write:packages` 权限的令牌才能推送。

**2. 已有的应用不能切换构建方式。** 我想通过 Coolify API 把应用从 Railpack 改成 Docker Image，结果报 `The selected build pack is invalid`。新建一个 Docker Image 应用再迁移域名是可行的，代价是一分钟左右的停机，还要把所有环境变量重新复制一遍。我最后是直接在 Coolify 自己的数据库里改了这个设置，改之前先备份了那一行。这样能行，但相当于直接改生产数据库：只有在你有把握能还原的时候才这么做。

**3. Coolify 的健康检查需要容器里有 curl。** 它会在你的容器里运行 `curl`（或 `wget`）。`node:*-slim` 镜像两个都没有，所以每次部署都会被判为不健康并回滚。在运行阶段加一行：

```dockerfile
RUN apt-get update && apt-get install -y --no-install-recommends curl && rm -rf /var/lib/apt/lists/*
```

**4. 用 API 部署，并关掉 push 时自动部署。** 否则每次 `git push` 都会触发一次部署。部署接口现在要用 POST，用 GET 会返回 `405`，信息是 `This endpoint has changed to a POST request.`：

```bash
curl -X POST -H "Authorization: Bearer $COOLIFY_TOKEN" \
  "https://<your-coolify>/api/v1/deploy?uuid=<app-uuid>&force=false"
```

这个令牌只需要 **deploy** 权限。我把它放在项目里被 gitignore 忽略的 `.env` 中，`.env.example` 里用占位符说明这个变量。

## 部署脚本的执行顺序

`npm run deploy` 负责选择在哪里构建，Coolify 从不构建：

![npm run deploy 流程图：如果这台 Mac 上有 Colima 或 Docker Desktop，就在 Mac 上构建（启动虚拟机，构建 linux/amd64，失败时重试一次，推送，停止虚拟机）。如果没有，就先通过局域网尝试家里的 Linux 机器，再通过 Cloudflare Tunnel 尝试，并在那里构建（发送源码，构建，推送，清理）。如果两者都不行，就报错退出，网站继续使用当前的镜像。两种构建最后都调用 Coolify API 部署：VPS 拉取 latest，容器健康后替换旧容器。Coolify 从不构建；git push 只是备份代码。](https://cdn.prosamik.com/blogs/colima-docker-mac-build-nextjs-images/deploy-build-host-flow-20261205.svg)

`BUILD_HOST=<host>` 会强制使用那台 Linux 机器，我在 Mac 忙着录屏的时候就这么用。如果全部失败，也不会有任何损失：线上网站继续用它已有的镜像。要回滚的话，把 Coolify 里的镜像标签改成旧的提交标签，再重新部署就行。

## 我犯过的错误和对应的修复

| 发生了什么 | 原因 | 修复 |
| --- | --- | --- |
| 每次部署期间，VPS 上的另一个应用都返回 503 | 8 GB 的服务器上跑 `next build`，占了约 3.3 GB 内存和大部分 CPU，持续 20 多分钟 | 在别处构建，只拉取镜像 |
| 第一次构建失败："Google OAuth is not configured" | 构建需要服务端环境变量，而这些只存在于 Coolify | 把 `.env.build` 作为 BuildKit secret 挂载 |
| 镜像有 3 GB，全在一个层里，每次推送都要上传 3 GB | 依赖和应用放在同一个 `COPY` 里 | 单独做一个生产依赖阶段，用 `COPY --exclude=node_modules --exclude=.next/cache`：两个层分别是 649 MB 和 1.1 GB，共 2.7 GB |
| `ssh` 连不上家里的机器 | `.local` 名称只能通过 mDNS 解析 | 退而使用 Cloudflare Tunnel |
| Mac 构建挂了，报 `error reading from server: EOF` | Docker 虚拟机内存不足（3.8 GB） | 给虚拟机加内存，并限制 worker 数 |
| 没法在终端里改 Docker Desktop 的设置 | macOS 保护了它的设置文件 | 换 Colima：设置就是命令行参数 |
| 测试构建一个更大的应用时，在 "Collecting page data using 7 workers" 阶段挂了，报 `cannot allocate memory` | Next.js 按 CPU 数减一启动 worker；8 个 CPU 就是 7 份很大的服务端 bundle | 限制 `experimental.cpus`（12 GB 能装下 2 个 worker） |
| 每次启动 Colima 后的第一次构建都失败：Google Fonts 下载以 "issue establishing a connection" 结束 | 刚启动时，第一批 x86 程序在 Rosetta 下跑得很慢（翻译缓存是空的），字体下载就放弃了；再试一次总能成功 | 构建前先预热：运行一个短小的 x86 Node 容器，从 Google Fonts 拉取内容。构建本身仍会重试一次作为兜底 |
| `colima delete` 几乎没释放磁盘 | Colima 默认保留数据盘 | `colima delete --data` |
| 卸载 Docker Desktop 之后，镜像仓库登录失效 | `credsStore: desktop` 指向的辅助程序是 Docker Desktop 自带的 | `brew install docker-credential-helper`，设置 `"credsStore": "osxkeychain"`，重新登录 |
| 部署步骤返回 405 | Coolify 的部署接口现在是 POST | `curl -X POST` |

## 在 Mac 上构建的优缺点

**优点**

- 快：同样的构建，家里那台笔记本要 25 分钟，VPS 上要 20 多分钟，这里只要 8.5 分钟。
- VPS 只拉取和运行镜像，部署不会再饿死其他应用。
- 不用花 GitHub Actions 的分钟数，也不需要另一台必须开着的机器。
- 每次构建都有提交标签，回滚就是选一个旧标签。

**缺点**

- 这几分钟里 Mac 会很忙：风扇狂转，还要占 16 GB 内存。
- 磁盘：虚拟机磁盘和构建缓存会占空间。测试第二个更大的应用之后，我的可用磁盘从 46 GB 掉到了 11 GB；`colima delete --data` 把空间还了回来。
- 从家里的网络上传一个 1 GB 的层，要好几分钟。
- 流水线归你自己维护：Coolify 或 GHCR 有改动时（比如 POST 接口那次），脚本就得修。

## 先测试一个更大的应用

在把第二个应用迁到这套方案之前，我先在 Colima 上构建了一次。有两点心得：

1. **留意 worker 数量。** Next.js 在收集页面数据和预渲染时，每个 CPU 启动一个 worker，再减去一个。VPS 只有 2 个 CPU，所以它始终只用 1 个 worker。Mac 的虚拟机有 8 个 CPU，启动了 7 个，内存就不够了。用 2 个 worker 的话，构建花了 14 分钟；VPS 上则要约 40 分钟。
2. **检查你的构建除了构建还做了什么。** 那个应用在 `docker build` 期间会运行数据库迁移，并把静态资源发布到 CDN。用生产配置做测试构建，会改动生产环境。我用的是开发环境的 `.env`，并关掉了 CDN 上传，然后在本地运行镜像，检查它的健康检查接口和各个页面。

## 常见问题

### Colima 就是 Docker 吗？
Colima 在 Linux 虚拟机里运行同一个 Docker 引擎（`dockerd`），所以 `docker` 命令、Dockerfile、buildx 和镜像仓库登录的用法都一样，镜像也完全相同。它省掉的是引擎外面那层桌面应用：仪表盘、扩展和菜单栏图标。

### Colima 和 Docker Desktop 选哪个？
想要图形界面、扩展或一键开启 Kubernetes，就用 Docker Desktop。如果你在终端或脚本里用 Docker，Colima 更轻，没有图标，设置就是命令行参数。在我的构建里，16 GB 的 Colima 是我试过的方案中最快的。

### 怎么在 M1、M2 或 M3 的 Mac 上构建 linux/amd64 镜像？
在带 Rosetta 的虚拟机里运行 Docker（Colima 用 `--vz-rosetta`；Docker Desktop 用 "Use Rosetta for x86_64/amd64 emulation"），再用 `docker build --platform linux/amd64` 构建。不加 platform 参数，得到的是 arm64 镜像，放到 x86 服务器上会报 `exec format error`。

### 为什么我的 Docker 构建报 "error reading from server: EOF"？
通常是 Docker 虚拟机内存耗尽，引擎在构建中途被杀掉了。给虚拟机多分配内存，或者降低构建的并行度。对 Next.js 来说，就是调低 `experimental.cpus`。

### Coolify 能从 GHCR 拉取私有镜像吗？
能。以 Coolify 运行 Docker 的用户身份（标准安装下是 root），用有 `read:packages` 权限的令牌让服务器的 Docker 登录 `ghcr.io`，然后用 Docker Image 构建方式，填上你的镜像名和标签。

### 我还需要 GitHub Actions 吗？
不需要。镜像在你自己的机器上构建，直接推送到镜像仓库。`git push` 只是备份代码。

## 下一步

如果你的 Next.js 应用在 VPS 上总是内存不足，请读[我怎么给 Coolify 上的 Next.js 设置内存限制](/blogs/nextjs-memory-limits-vps-coolify)和[heap out of memory 看门狗](/blogs/nextjs-heap-out-of-memory-coolify-watchdog)。如果 Coolify 部署一直过不了健康检查，[这篇讲 Coolify 健康检查的文章](/blogs/coolify-healthcheck-nextjs-docker-railpack)介绍了常见原因。
