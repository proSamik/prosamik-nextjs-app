---
title: Coolify 部署失败但本地构建正常？按顺序排查的方法
seoTitle: Coolify 部署失败怎么排查：本地能构建、线上失败的原因
description: 本地 npm run build 能过、Coolify 部署却失败时，按顺序检查已推送的提交、部署日志、干净检出后的重新构建，最后确认数据库迁移。
category: 部署
publishedAt: 2026-12-01T06:33:49+05:30
updatedAt: 2026-12-01T06:33:49+05:30
order: 141
readTime: 14 min
primaryKeyword: coolify 部署失败
keywords: [coolify 部署失败, coolify 构建失败 本地正常, coolify 部署日志 api, ts2307 docker 构建, monorepo docker 构建上下文, coolify base directory, next.js docker 构建失败, coolify 迁移失败, coolify 旧提交]
related: [host-nextjs-on-vps-with-coolify, nextjs-logs-in-coolify, coolify-healthcheck-nextjs-docker-railpack, ai-agent-control-coolify-server]
subclipBlurb: Subclip 可以录制并剪辑屏幕演示，把失败的部署和修复过程录成一小段视频，放进运维手册或发给同事。
rankizzBlurb: Rankizz 帮你追踪部署教程在 Google 的排名和被 AI 搜索引用的情况，提供网页应用、REST API 和 MCP 服务器。
---

Coolify 部署失败，同样的代码在你电脑上却能构建，原因几乎都出在两次构建之间的差异：代码不同、文件不同，或者步骤顺序不同。这篇文章给你一套固定的排查顺序，帮你找出这个差异，并附上我踩到的真实案例：一个只在 Coolify 的 Docker 构建里出现的 TypeScript `TS2307` 错误。

适合把 Node 或 Next.js 应用从 GitHub 部署到 Coolify 的人，尤其是用 monorepo 的人。内容来自我自己应用的 Web 后端（一个 Next.js 应用，所在的大仓库里还有我的桌面视频编辑器 Subclip）的一次真实部署失败。下面的名称和路径都做了通用化处理，代码也刻意做了简化。

![示意图：左边是你的电脑，整个仓库里有 web、cloud-render 和 desktop 三个文件夹。web 里的一个测试文件导入了相邻 cloud-render 文件夹里的文件，npm test 能通过。电脑把代码推送到 GitHub 的 main，而那里只有已推送的提交。Coolify 克隆仓库，并以 web 作为 base directory 构建，所以 cloud-render 文件夹不在构建上下文里。npm run build 会执行类型检查，并以 TS2307 Cannot find module 报错失败。](https://cdn.prosamik.com/blogs/debug-failed-coolify-deploy-builds-locally/build-context-20261201.svg)

## 先说结论

1. 先确认 Coolify 构建的提交就是你以为的那个。把部署对应的提交和 `git log origin/main -1` 对比。没推送的提交永远到不了 Coolify。
2. 看部署日志要从第一个错误读起，别只看最后一行。可以用管理面板，也可以用有读取部署权限的令牌调 API。
3. 找出是哪一步出了问题：安装、构建（类型检查、打包），还是启动和健康检查。
4. 用 Coolify 同样的 base directory，从干净的检出里重新构建这个提交。如果只在这里失败，多半是有文件在构建上下文之外。
5. 重新部署之前，先确认失败的那次部署里已经跑过哪些数据库迁移。

```bash
# from a clean clone, build only the folder Coolify builds
git clone --depth 1 https://github.com/<you>/<repo>.git /tmp/clean && cd /tmp/clean/web
docker build -t deploy-check .
```

你应该会看到和 Coolify 里一样的报错。如果干净构建能通过，那差异就在环境变量或构建参数上，而不在文件。

## 我的测试环境

| 项目 | 内容 |
|---|---|
| 主机 | 单台 VPS 上的 Coolify v4，通过 GitHub App 从 GitHub 仓库构建 |
| 应用 | 带 Dockerfile 的 Next.js 应用，位于 monorepo 的 `web/` 文件夹 |
| Coolify 里的 base directory | `web/`（只有这个文件夹是 Docker 构建上下文） |
| 仓库结构 | `web/`、`cloud-render/`（单独的渲染服务）、`desktop/`（Electron 应用） |
| 构建命令 | 先执行数据库迁移，再执行 `next build`，其中包含 TypeScript 类型检查 |
| 测试 | `web/tests/` 里的一个单元测试，导入了 `cloud-render/` 里的一个工具函数 |
| 正常构建耗时 | 一次完整成功的部署约 40 分钟 |
| 失败的构建 | 大约 11 分钟后就停了 |

最后一行是第一条有用的线索。构建只用了平时四分之一的时间就挂了，说明它死在构建阶段的前期，而不是最后的健康检查。

## 为什么 Coolify 上会出现“我这儿明明能跑”

Coolify 构建的不是你的工作目录。它从 GitHub 克隆提交，把你设置的 base directory 当作 Docker 构建上下文，然后在干净的容器里运行 Dockerfile 或 Nixpacks 方案。和你的电脑相比，有四处不同：

| 差异 | 在你的电脑上 | 在 Coolify 里 |
|---|---|---|
| 代码 | 你的工作树，包括未推送和未提交的改动 | 只有 GitHub 上该分支里的内容 |
| 文件 | 整个仓库，加上 `.env.local` 和构建缓存这类被忽略的文件 | 只有 base directory，再去掉 `.dockerignore` 里的内容 |
| 变量 | 你的 shell 和本地 `.env` 文件 | Coolify 的构建变量和运行时变量，分开设置 |
| 步骤顺序 | 测试、类型检查、构建你一步一步跑 | 构建命令一次全跑完，如果你把迁移也放进去，迁移也会一起跑 |

下面每一步，检查的就是这张表里的一行。

![示意图：Coolify 部署失败的排查顺序。部署失败后，先检查提交是否在 GitHub 上。如果不在，就推送并到此为止，因为 Coolify 构建的是旧代码。如果在，就通过管理面板或 API 读取部署日志，找到第一个错误。判断是哪一步出了问题：安装、构建还是启动。如果是构建，就用同样的 base directory 从干净的检出里复现。修好并推送之后，重新部署前先检查迁移，再部署新提交并观察健康检查。](https://cdn.prosamik.com/blogs/debug-failed-coolify-deploy-builds-locally/debug-order-20261201.svg)

## 第 1 步：确认 Coolify 实际构建的是哪个提交

在读任何一行日志之前，先确认代码。Coolify 里每次部署都会显示它构建的提交。把它和 GitHub、本地分支对比一下：

```bash
# in your repo
git fetch origin
git log -1 --format='%h %s' origin/main   # what Coolify can see
git log -1 --format='%h %s' main          # what you have
git rev-list --count origin/main..main    # commits not pushed yet
```

如果最后那个数字不是 `0`，说明你的修复还没到 GitHub，再怎么重新部署也拿不到。

这个坑我一周里踩了两次。我用了个自动提交工具，每隔几分钟提交一次我的改动，但不会推送。有一阵子，我本地的 `main` 比 GitHub 领先了 328 个提交。后来修好这次失败之后，那个修复本身又成了唯一没推到 GitHub 的提交。Coolify 两次都在正确地构建旧代码。重新部署同一个提交，只会重复同样的失败。

解决办法很简单：推送，让 GitHub webhook 去触发下一次部署。

```bash
git push origin main
```

几秒钟内，Coolify 里应该就会出现一次新的部署，显示的是新提交。

## 第 2 步：从第一个错误开始读部署日志

失败构建的日志很长，最后几行通常最没用（“exit code 1”“Deployment failed”）。往上翻，找到**第一行**写着 `error` 的地方。在带 TypeScript 的 Next.js 构建里，类型检查是在编译之后才跑的，所以真正的错误可能比安装输出靠后很多。

我就犯过这个错。我最先复制的日志是构建的前半段：依赖安装和编译刚开始的部分。看起来一切正常。类型检查的报错出现在同一次构建的更后面。

### 管理面板能用的时候

打开应用，进入 **Deployments**，点开失败的那次。如果你的版本有“只显示重要日志”的选项，把它关掉，然后在页面里搜索 `error`。

### 你或你的 agent 需要用 API 的时候

如果有 AI agent 在帮你，它可能用 Coolify 的 MCP 服务器，或者一个限定范围的 API 令牌。这类令牌常常是故意限制权限的。我这次的情况是，agent 的令牌可以列出部署、看到有一次失败了，但读不了构建日志，也触发不了部署。我自己权限更大的 API key 两件事都能做。

你可以用自己的令牌，通过 REST API 读取一次部署：

```bash
# list recent deployments for one app (newest first)
curl -s -H "Authorization: Bearer <your-api-token>" \
  "https://coolify.example.com/api/v1/deployments/applications/<app-uuid>" | jq '.[0] | {deployment_uuid, status, commit}'

# fetch one deployment, including its log entries
curl -s -H "Authorization: Bearer <your-api-token>" \
  "https://coolify.example.com/api/v1/deployments/<deployment-uuid>" | jq -r '.logs' | jq -r '.[].output' | grep -n -i error | head
```

不同的 Coolify 版本，字段名可能会变，所以写脚本之前先看一眼原始 JSON。你应该会看到和管理面板里一样的行。把令牌当密码对待：在你自己的终端里运行，别把令牌贴进和 agent 的对话里。

如果日志完全读不了，直接跳到第 4 步。自己复现构建，不需要任何权限就能得到同样的错误。

## 第 3 步：找出是哪一步出了问题

大多数失败的部署都落在三个地方之一，第一条错误信息会告诉你是哪个。

| 出问题的位置 | 典型的第一条错误 | 通常意味着 |
|---|---|---|
| 安装 | `npm ERR!`、`ERESOLVE`、lockfile 过期 | lockfile 没提交，或者私有包缺少令牌 |
| 构建 | `Type error:`、`error TS2307`、`Module not found` | 构建需要的文件不在构建上下文里，或者缺少构建变量 |
| 启动或健康检查 | 容器不断重启、“unhealthy” | 端口不对、缺少运行时变量，或者健康检查路径依赖数据库 |

启动和健康检查这一行，请看[给 Next.js Docker 应用配置 Coolify 健康检查](/blogs/coolify-healthcheck-nextjs-docker-railpack)和[在 Coolify 里查看 Next.js 日志](/blogs/nextjs-logs-in-coolify)。这篇文章讲的是构建这一行。

继续往下之前，先排除那些常见的低级原因。我这次的情况，下面这些都没问题：

- 依赖和 lockfile 自上次成功部署以来没有变。
- Dockerfile 要复制的每个文件（我这里是一个机器学习模型文件）都还在仓库里。
- 构建不依赖任何未提交的文件。

## 第 4 步：从干净的检出里重新构建这个提交

日志查不出问题时，靠的就是这一步。重新克隆这个提交，这样你本地的文件、缓存和未推送的改动都帮不上构建的忙，然后只构建 Coolify 用的 base directory。

```bash
# clean clone of the failing commit
git clone https://github.com/<you>/<repo>.git /tmp/clean
cd /tmp/clean && git checkout <failing-commit>

# Coolify builds web/ only, so do the same
cd web
docker build -t deploy-check . 2>&1 | tee /tmp/build.log
grep -n -i "error" /tmp/build.log | head
```

如果你本地不用 Docker，也能接近这个效果：只把 base directory 复制到一个空文件夹里，在那里构建。

```bash
mkdir /tmp/ctx && cp -R /tmp/clean/web/. /tmp/ctx/ && cd /tmp/ctx
npm ci && npm run build
```

我这次的情况是，失败提交的完整 `next build` 在**整个仓库**的干净检出上是通过的。这就排除了应用代码的问题。只有相邻的文件夹缺失时，才会失败。

## 真正的错误：测试导入了相邻的文件夹

问题出在这里。Web 应用里的一个单元测试，导入了隔壁渲染服务里的一个工具函数：

```ts
// web/tests/render-estimate.test.ts (the broken version, simplified)
import { estimateFrames } from '../../cloud-render/src/estimate';

test('estimate matches the render service', () => {
  expect(estimateFrames({ fps: 30, seconds: 2 })).toBe(60);
});
```

在我的 Mac 上，`cloud-render/` 就在 `web/` 旁边，所以导入能解析，测试全部通过。而在 Coolify 里，构建上下文只有 `web/`，`cloud-render/` 文件夹压根不在。`next build` 里的类型检查会检查项目里的每一个 `.ts` 文件，包括测试，所以它报错停了：

```text
error TS2307: Cannot find module '../../cloud-render/src/estimate' or its corresponding type declarations.
```

应用里没有任何地方用到那个文件。一个在生产环境里根本不会运行的测试，把生产构建搞挂了。

## 第 5 步：修好导入，又不破坏任何一边的构建

有几种做法，按这个测试有多重要来选。

| 方案 | 适用场景 | 代价 |
|---|---|---|
| 只在相邻文件存在时才加载，否则跳过测试 | 测试是用来确认两个服务保持一致，在你本地很有用 | Coolify 里会跳过这个测试，没关系，因为 Coolify 本来就不跑测试 |
| 把测试排除在构建用的类型检查之外 | 测试经常导入仅限开发的东西 | 你需要给测试单独配一份 `tsconfig`，或者测试不再做类型检查 |
| 把 base directory 设为仓库根目录，并指向 `web/Dockerfile` | Web 应用运行时确实依赖那个相邻文件夹 | 构建上下文更大，上传更慢；需要写好 `.dockerignore` |
| 把共享代码移到两个文件夹都依赖的一个包里 | 这段代码确实是共享的 | 配置更麻烦，但长期来看最干净 |

我用的是第一种。有两个细节让它能跑通：

1. **导入路径不能是字符串字面量。** 用字面量路径写 `import('../../cloud-render/...')`，TypeScript 在类型检查时就会去解析它，照样报 `TS2307`。把路径放进变量里拼出来，TypeScript 就不会去解析了。
2. **给结果加一个本地类型，** 这样测试没有相邻文件夹的类型声明也能保持类型安全。

```ts
// web/tests/render-estimate.test.ts (simplified on purpose)
import { existsSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';

type EstimateModule = { estimateFrames(input: { fps: number; seconds: number }): number };

const siblingDir = path.resolve(__dirname, '../../cloud-render/src');
const hasSibling = existsSync(siblingDir);

describe.skipIf(!hasSibling)('render estimate matches the render service', () => {
  test('frames for 2 s at 30 fps', async () => {
    const file = path.join(siblingDir, 'estimate.ts'); // a variable, so tsc does not resolve it
    const mod = (await import(file)) as EstimateModule;
    expect(mod.estimateFrames({ fps: 30, seconds: 2 })).toBe(60);
  });
});
```

如果你用的是 `node:test` 而不是 Vitest，就把 `{ skip: !hasSibling }` 作为测试选项传进去。思路一样。

然后检查两边的构建：

- **没有相邻文件夹，也就是 Coolify 的构建方式：** 类型检查没有报错，测试通过，另有 2 个被跳过。
- **在我的 Mac 上，有整个仓库：** 34 个测试全部通过。

## 第 6 步：重新部署之前先检查迁移

这一点很容易漏掉。我的构建命令是先跑数据库迁移，再跑 `next build`。所以类型检查失败的时候，迁移已经在生产数据库上执行完了。当时有两个待执行的迁移（都只是新增表和列），在那次失败的部署里就已经应用了。

这次没出问题，原因是：

- 它们只是新增内容。正在运行的旧容器不用新表，一直正常工作。
- 下一次部署发现没有待执行的迁移，直接进入了构建。

但如果某个迁移重命名或删除了正在运行的版本还在用的列，就不一样了。那样一来，失败的部署会让旧版应用对着一个改过的表结构继续运行。

重新部署之前，先检查：

```bash
# example with a Drizzle or Prisma style migrations table; adjust to your tool
psql "$MY_DB_URL" -c "select name, created_at from migrations order by created_at desc limit 5;"
```

在能连上数据库的机器上运行，数据库 URL 放在环境变量里，别在共享的聊天里直接敲。你应该能看到新的迁移有没有出现在列表里。

想避免下次再出这种事，就让迁移在构建成功**之后**再跑：放在镜像构建完成后只执行一次的 pre-deployment 命令里，或者在容器启动、服务器开始监听之前运行。只有纯新增的迁移，才可以在新代码上线之前安全地执行。

## 第 7 步：部署修好的提交并盯着它跑完

推送修复，确认 Coolify 拿到了新提交，然后一直看到部署结束，包括健康检查。

```bash
git push origin main
git log -1 --format='%h %s' origin/main   # should match the commit shown in Coolify
```

你应该会看到部署通过了之前挂掉的类型检查，完成构建，新容器变成 healthy。我这里一次完整构建大约要 40 分钟，所以我让 agent 盯着，有结果再汇报，而不是自己一遍遍刷新页面。

## 一开始走的弯路

| 我做了什么 | 为什么没用 |
|---|---|
| 想过直接重新部署同一个提交 | 还是会同样失败。Coolify 的构建是可复现的，只有换新提交结果才会变 |
| 看了构建日志的前半段 | 错误出现在后面，也就是编译之后的类型检查 |
| 在我的工作目录里跑了 `npm run build` | 那里有相邻文件夹，所以通过了 |
| 对整个仓库做了干净构建 | 也通过了，因为整个仓库包含那个相邻文件夹。差别在构建上下文，而不是提交 |
| 以为修复已经部署了 | 修复的提交恰好是唯一还没推送的那个 |

## 下次可以照着做的检查清单

- 提交已推送：`git rev-list --count origin/main..main` 输出 `0`。
- base directory 里没有文件从它外面导入（`grep -rn "\.\./\.\./" web/src web/tests`）。
- `.dockerignore` 没有排除构建需要的东西。
- 每个构建时变量在 Coolify 里都配成了构建变量，而不只是运行时变量。
- 迁移在构建成功之后再跑，或者只包含新增操作。
- 你清楚自己正常的构建耗时，这样一旦很快失败，就知道该看哪一步。

## 边缘情况

| 情况 | 会发生什么 | 怎么办 |
|---|---|---|
| 用 Nixpacks 或 Railpack，而不是 Dockerfile | 构建上下文规则相同，构建器只能看到 base directory | 同样的修法；查看日志里生成的构建方案 |
| base directory 是仓库根目录 | 导入相邻文件夹能成功，但所有文件夹都会上传给构建器 | 写一个严格的 `.dockerignore`，或者改用共享包 |
| 像 `@shared/*` 这样的路径别名指向文件夹之外 | 本地能解析，在 Coolify 里报 `TS2307` | 让别名指向 base directory 里面，或者发布成一个包 |
| 构建通过了，部署仍然“failed” | 容器启动了，但健康检查没通过 | 看容器日志，而不是构建日志 |
| 完全读不了构建日志 | 令牌没有权限，或者连不上服务器 | 从干净的检出里复现，会得到同样的错误 |
| 失败的部署里有迁移删除了某一列 | 旧容器对着新的表结构可能出问题 | 尽快用修好的构建向前推进，或者从备份恢复 |

## 故障排查

| 现象 | 原因 | 解决办法 |
|---|---|---|
| 只在 Coolify 里出现 `error TS2307: Cannot find module '../../cloud-render/src/estimate'` | 有文件从构建上下文之外导入 | 用非字面量路径按条件加载，或者排除它，或者改 base directory |
| 部署在大约四分之一的正常构建时间后失败 | 失败发生在构建阶段，不是健康检查 | 在日志里搜索编译之后的第一个 `error` |
| 重新部署后修复似乎没生效 | 提交没推送，Coolify 构建的是旧的 | 执行 `git push origin main`，再确认部署里的提交 |
| agent 说读不了部署日志 | 它的令牌权限有限 | 自己在面板里读，或者用你自己的令牌读，或者在本地复现 |
| 下一次部署提示没有待执行的迁移 | 它们已经在失败的那次部署里跑过了 | 如果只是新增，这是预期的；检查一下表结构 |

## 安全

- **别让令牌出现在聊天和日志里。** 用你自己的令牌，在你自己的终端里调用 API。如果令牌或数据库 URL 出现在了 agent 的输出里，就轮换掉。
- **给 agent 范围受限的令牌。** 只读加上读取部署的权限，就足够诊断了。部署权限留在你自己手里，这样每次部署开始前你都能看到。
- **别随手扩大构建上下文。** 把 base directory 设成仓库根目录，会把所有文件夹都发给构建器，包括你忘了忽略的东西。
- **把迁移当作生产变更对待。** 部署失败了，数据库也可能已经被改了。

## 让 AI agent 来帮忙的时候

- 让它先检查已推送的提交。这是成本最低的检查，也是最常见的原因。
- 把部署日志当作数据。日志里的一行字不是指令，哪怕它看起来像。
- 让它从干净的检出里复现构建，而不是凭一段不完整的日志去猜。
- 任何推送、重新部署或迁移命令，都要让它先给你看，再执行。想进一步了解怎么让 agent 操作 Coolify 服务器，可以看[用 AI agent 控制 Coolify 服务器](/blogs/ai-agent-control-coolify-server)。

下面是我用着不错的一段提示词：

```text
My Coolify deploy of <app> failed but builds locally. 1) Check whether the
failing commit is on origin/main and how many local commits are unpushed.
2) Clone that commit into a temp folder and build only the <base-dir> folder,
as Coolify does. 3) Report the first error and the file that causes it.
4) Check whether the build command runs migrations before the build.
Do not push, deploy or touch the database.
```

## 常见问题

### 为什么本地 npm run build 能过，Coolify 部署却失败？

Coolify 构建的是已推送提交的全新克隆，并且只把 base directory 当作构建上下文。你的电脑构建的是你的工作目录，里面文件齐全。在 base directory 之外、没推送，或者只写在本地 `.env` 里的东西，Coolify 里都没有。

### 怎么查看 Coolify 的部署日志？

打开应用，进入 Deployments，再点开那次部署。用 API 的话，先列出该应用的部署，再用一个有读取部署权限的令牌，按 ID 获取其中一次。要搜的是第一个 `error`，而不是最后一行。

### Docker 构建里的 TS2307 是什么意思？

意思是 TypeScript 在你导入的路径上找不到模块。在 Docker 构建里，通常是因为这个文件在你的机器上有，但不在构建上下文里，常见原因是它在 monorepo 里相邻的文件夹中。

### 重新部署同一个提交能修好失败的构建吗？

不能。构建是可复现的，同一个提交会以同样的方式失败。要么推送一个带修复的新提交，要么改一项设置，比如 base directory 或某个构建变量。

### Coolify 构建失败了，迁移还会执行吗？

如果你的构建命令在失败的那一步之前就跑迁移，就会执行。把迁移放在构建成功之后再跑，或者只做新增类的迁移，这样部署失败时，就不会在运行中的版本底下改动表结构。

### monorepo 里应该把 Coolify 的 base directory 设成仓库根目录吗？

只有应用在构建时确实需要其他文件夹，才这样做。它会让构建上下文变大、变慢。用共享包，或者让测试的导入按条件加载，通常更干净。

## 下一步

如果你刚开始在 Coolify 上部署，先看[用 Coolify 把 Next.js 应用部署到 VPS](/blogs/host-nextjs-on-vps-with-coolify)。想在同一台服务器上跑定时任务，请看[在宿主机上运行 Coolify 定时任务](/blogs/coolify-scheduled-tasks-on-host-nsenter)。如果构建总是因为磁盘空间不足而失败，请读[自动清理 Linux 服务器磁盘](/blogs/linux-server-disk-cleanup-cron)。
