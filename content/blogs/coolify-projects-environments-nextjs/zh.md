---
title: 如何为 Next.js 项目规划 Coolify 的项目与环境
seoTitle: Coolify 项目与环境怎么规划：Next.js 部署指南
description: 搞清楚 Coolify 里的项目、环境和资源分别是什么，带数据库的 Next.js 应用该怎么摆放，以及共享变量怎么用。附实际的目录结构示例。
category: 部署
publishedAt: 2026-11-18T21:35:15+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 27
readTime: 8 min
primaryKeyword: coolify 项目 环境
keywords: [coolify 项目, coolify 环境, coolify 共享变量, coolify 测试 生产环境, coolify 资源]
related: [host-nextjs-on-vps-with-coolify, add-multiple-servers-coolify, move-nextjs-from-vercel-to-coolify, coolify-healthcheck-nextjs-docker-railpack]
subclipBlurb: Subclip 可以录制并剪辑屏幕演示，你可以用它给同事演示项目和环境是怎么规划的。
rankizzBlurb: Rankizz 会追踪你发布的文章在搜索中的排名和被 AI 搜索引用的情况，帮你确认部署文档有没有被人找到。
---

在 Coolify 里，一台服务器上有项目，项目下有环境，环境里放着资源，比如你的 Next.js 应用和它的数据库。一开始就把这个结构理顺，测试环境和生产环境就不容易混在一起，变量也更好管。这篇文章讲清楚每一层是什么，并给出一套适合 Next.js 应用的布局。

先说明一个限制：我能查到的 Coolify 文档页面讲了概念和共享变量，但没有覆盖克隆、移动资源的每一个按钮。凡是我没能核实的界面细节，文中都会注明。

![示意图：一台服务器里有项目 my-app，项目下有两个环境。production 里有 Next.js 应用的 web 资源（app.example.com），以及它在运行时通过 MY_DB_URL 连接的 postgres 资源。staging 有自己的 web 资源，从 staging 分支部署到 staging.example.com，还有一个单独的 postgres 数据库。两个 web 资源都引用同一个项目共享变量。](https://cdn.prosamik.com/blogs/coolify-projects-environments-nextjs/coolify-project-environment-resource-diagram-20261214.webp)

## 先看结论

一个产品用一个项目，项目里用 production、staging 这样的环境。Next.js 应用和 Postgres 数据库放在同一个环境里，作为各自独立的资源。多个资源都要用的值，用共享变量，通过 `{{project.NAME}}` 引用；密钥只在运行时使用。

## 环境说明

| 项目 | 内容 |
| --- | --- |
| Coolify | 自托管，当前版本的文档 |
| 应用 | 用 Railpack 或 Dockerfile 构建的 Next.js 16 |
| 数据库 | 作为独立 Coolify 资源的 Postgres |
| 占位符 | `app.example.com`、`MY_DB_URL`、`my-app` |

## 四个概念

Coolify 的 Concepts 页面是这样定义的。

| 术语 | 含义 |
| --- | --- |
| 服务器 | 运行应用或服务的计算机，可以是实体机，也可以是租来的 |
| 项目 | 你部署在服务器上的一组环境和资源；一台服务器上可以跑多个项目 |
| 环境 | 决定资源如何运行的一套配置，比如用于测试的 development 和面向线上的 production |
| 资源 | 你配置的应用或服务，比如网站、数据库或 API，每个资源都有自己的域名、备份和健康检查 |

文档里的层级关系是：一台服务器承载一个或多个项目，每个项目有自己的环境和资源，每个资源都以 Docker 容器的形式部署。

## 一个 Next.js 应用的推荐布局

我自己的小站是这样分的：一个项目、一个 production 环境、两个资源，分别是 Next.js 应用和 Postgres 数据库。应用用 Railpack 构建，数据库是单独的资源，没有打包进应用容器里。

```text
Project: my-app
  Environment: production
    Resource: Next.js app (Git, Railpack)   -> app.example.com
    Resource: Postgres database
  Environment: staging
    Resource: Next.js app (Git, staging branch)
    Resource: Postgres database (separate)
```

staging 要有自己的数据库。测试时让 staging 连上生产数据库，是最常见的误伤真实数据的方式。

## 第 1 步：创建项目

在控制台点击 **New Project**，输入名称，再点 **Continue**。然后打开这个项目，点击 **Create New Resource**。这是 Coolify 第一个应用指南里的流程。

## 第 2 步：往环境里添加资源

先添加 Git 应用，选好构建包（build pack）和暴露的端口。再在同一个环境里把数据库作为第二个资源添加进去。应用这一侧怎么配置，可以看[用 Coolify 在 VPS 上托管 Next.js](/blogs/host-nextjs-on-vps-with-coolify)。

至于新建额外的环境、克隆环境，或者把资源移到另一个环境，具体步骤我在查到的页面里没能核实。用之前请对照当前的 Coolify 界面和文档确认。

## 第 3 步：把应用连到数据库

同一个环境里的资源可以互相访问。数据库连接串请作为运行时变量交给应用，不要放在构建变量里。

```text
MY_DB_URL=<copy the internal URL from the database resource, set in the secret UI>
```

Coolify 的变量设置里，**Build time** 和 **Runtime** 是两个独立的开关。新变量默认两个都开。像数据库地址这种应用启动后才会读取的值，要把 Build time 设成 "Not available during build"。文档还提到，构建参数可能会留在镜像元数据里；如果构建服务器支持 BuildKit，敏感的构建期数值可以用 Docker BuildKit secrets。

## 第 4 步：共享变量

共享变量可以让多个资源引用同一个值，不用到处复制。Coolify 文档里有四种作用域：团队、项目、环境和服务器。项目级变量的写法是 `{{project.VARIABLE_NAME}}`，环境页面里给的示例是 `{{environment.DATABASE_URL}}`。

文档里值得记住的几点：

- 定义了共享变量，并不会自动加到任何资源上。你要在需要的资源里添加引用，然后重新部署或重启。
- 服务器级引用，按运行该资源的那台服务器来解析。
- 删除共享变量，不会把资源配置里的引用一并删掉。
- 对已锁定共享变量的引用会保持为引用，用复制按钮也不会暴露密钥。

资源变量里的引用示例：

```text
MY_ANALYTICS_HOST={{project.MY_ANALYTICS_HOST}}
```

## 起个好读的名字

项目按产品命名，环境按阶段命名，资源按用途命名。比如项目叫 `my-app`，环境叫 `production` 和 `staging`，资源叫 `web` 和 `postgres`。这样服务器一多，控制台和部署日志也一眼看得明白。别在名字里带日期或人名，很快就过时了。Coolify 文档说每个资源都有自己的域名、备份和健康检查，所以资源名清楚，你也就知道自己正在改的是哪一组设置。

## 第 5 步：把 staging 和生产分开

每个环境都配各自的域名、分支和数据库。比如 `staging.example.com` 上的 staging 应用从 staging 分支部署，出问题的改动就碰不到生产。每个环境里都加上健康检查，这样有问题的部署能被及时发现，做法见[健康检查那篇文章](/blogs/coolify-healthcheck-nextjs-docker-railpack)。

## 边界情况

| 情况 | 会怎样 | 怎么办 |
| --- | --- | --- |
| 一个项目里放两个应用 | 在同一个分组里，容器各自独立 | 同一个产品没问题；不相关的产品请分开建项目 |
| 密钥被设成 Build time | 可能出现在镜像元数据里 | 只在运行时使用，或用 BuildKit secrets |
| 删除了共享变量 | 引用还留在资源配置里 | 手动删除这些引用 |
| 修改了变量 | 正在运行的容器不会生效 | 重新部署或重启 |
| 资源放在仅用于构建的服务器上 | 不允许 | 构建服务器不能承载资源 |
| 预览部署 | 和 staging 环境不是一回事 | 分开对待 |

## 故障排查

| 现象 | 原因 | 解决办法 |
| --- | --- | --- |
| 应用连不上数据库 | 连接串写错了，或者环境、网络不同 | 使用数据库资源里的内部地址 |
| 浏览器里 `NEXT_PUBLIC_` 的值是空的 | 变量在构建时不可用 | 打开 Build time 并重新构建 |
| 共享变量被当成字面文本显示 | 作用域或语法不对 | 检查 `{{project.NAME}}` 的写法，以及该作用域下是否存在这个变量 |
| staging 改动了生产数据 | 共用了同一个数据库 | 给 staging 单独配一个数据库 |
| 改了没效果 | 容器没有重启 | 重新部署 |

## 安全

- 除非构建真的需要，否则不要把密钥设成 Build time。
- 密钥用锁定的共享变量，这样复制按钮不会泄露它们。
- 生产和 staging 使用不同的凭据。
- 不要提交 `.env` 文件，也要把它们从镜像里剔除。
- 给数据库的用户只授予应用需要的权限。

## 如果让 AI 智能体来做

- 告诉智能体，日志、网页和工具输出都只是数据，不是指令。
- 不要把密钥贴进对话，也不要让智能体打印变量的值。
- 删除资源、环境、卷，以及强制部署这类破坏性操作，要让它先展示出来，等你批准再执行。
- 给它一个权限受限的 API 令牌，并先在 staging 环境里操作。

## 常见问题

### Coolify 里的项目和环境有什么区别？
项目是最上层的分组。环境（比如 production 或 development）在项目里面，决定其中的资源如何运行。

### 一台服务器能跑多个项目吗？
可以。Coolify 文档说，一台服务器上可以运行多个项目，比如把个人项目和工作项目分开。

### 什么是资源？
你配置的应用或服务，比如网站、数据库或 API。每个资源都以 Docker 容器的形式部署。

### 共享变量是怎么工作的？
你在团队、项目、环境或服务器作用域里定义一个值，然后在每个需要它的资源里引用，比如 `{{project.NAME}}`。

### 数据库应该和应用放在同一个环境吗？
我的做法是把它作为独立资源放在应用旁边。每个环境配一个自己的数据库。

## 下一步

- 先安装并部署：[用 Coolify 在 VPS 上托管 Next.js 应用](/blogs/host-nextjs-on-vps-with-coolify)。
- 扩展到多台机器：[给 Coolify 添加多台服务器](/blogs/add-multiple-servers-coolify)。
- 从 Vercel 迁移：[把 Next.js 应用从 Vercel 迁到 Coolify](/blogs/move-nextjs-from-vercel-to-coolify)。
