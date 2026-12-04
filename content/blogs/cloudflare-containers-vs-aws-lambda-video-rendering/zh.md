---
title: Cloudflare Containers 和 AWS Lambda 渲染视频怎么选？成本、出站流量、冷启动对比
seoTitle: Cloudflare Containers 对比 AWS Lambda：视频渲染成本
description: 视频渲染选 Cloudflare Containers 还是 AWS Lambda？对比官方定价、R2 零出站费用、实测冷启动、实例规格、并发上限，以及 Lambda 更合适的场景。
category: 部署
publishedAt: 2026-12-01T06:29:56+05:30
updatedAt: 2026-12-01T06:29:56+05:30
order: 131
readTime: 14 min
primaryKeyword: cloudflare containers 对比 aws lambda
keywords: [cloudflare containers 对比 aws lambda, 视频渲染成本, remotion lambda 价格, r2 免出站流量, s3 出站流量费用, cloudflare containers 定价, lambda 冷启动 视频渲染, remotion lambda 替代方案]
related: [remotion-hyperframes-cloudflare-containers, self-healing-parallel-video-chunk-rendering, nextjs-cloudflare-r2-cdn-wrangler, hostinger-vs-hetzner-vps-self-hosting]
subclipBlurb: Subclip 是一款桌面视频编辑器，长项目可以在云端渲染，这篇对比就是我选择用 Cloudflare 来跑它的依据。
rankizzBlurb: Rankizz 可以追踪这类对比文章在 Google 的排名和被 AI 搜索引用的情况，提供网页应用、REST API 和 MCP 服务器。
---

用代码渲染视频，Cloudflare Containers 和 AWS Lambda 的计算成本差不多，差别在周边的所有东西上。R2 没有出站流量费，所以用户要下载成品时，Cloudflare 明显更划算。Lambda 启动更快，闲置不花钱，还有 Remotion 官方维护，所以更适合零散的短渲染任务，也适合想走官方支持路线的团队。

这篇对比写给在云端渲染 Remotion 或 HyperFrames 视频、正在选平台的人。内容来自一次真实的搭建：我在自己的桌面视频编辑器 Subclip 的云端渲染器里跑了 Cloudflare 这一侧，并把设计公开成了一个仓库：GitHub 上的 [render-remotion-hyperframes-cloudflare](https://github.com/proSamik/render-remotion-hyperframes-cloudflare)，里面有代码、部署步骤，以及下面用到的测试数据。Cloudflare 的数字都是实测。**我没有在 AWS 上跑过任何东西**，所以 AWS 的数字全是估算，依据是公开的官方定价和 Remotion 自己公布的示例。

价格是 2026 年 12 月的官方公开定价，我在 2026 年 11 月底从各家的定价页读取。价格会变，下决定前请再看一遍定价页。

![示意图：两行展示钱花在哪里。上面一行是 Cloudflare：容器按实际使用的 CPU 计费，运行期间按内存和磁盘计费。上传到 R2 的流量算作容器出站流量，每月超过 1 TB 后收费。R2 按存储和请求计费，用户从 R2 下载免费。下面一行是 AWS：Lambda 运行期间按 GB 秒计费，同区域发送到 S3 免费，S3 按存储和请求计费，用户从 S3 下载每 GB 收费 $0.09，图中用红色标出。](https://cdn.prosamik.com/blogs/cloudflare-containers-vs-aws-lambda-video-rendering/cost-flow-20261201.svg)

## 先说结论

1. **计算成本基本打平。** 我的 1:44:00 测试项目，Cloudflare 实测花了 $2.23；同样的任务放到 Lambda，估算计算费用是 $1.47 到 $2.50，再加上 S3 的费用。
2. **大文件要看出站流量。** 一个 8 GB 的成品视频下载一次，从 S3 约 $0.70，从 R2 是 $0。下载十次：约 $7 对 $0。
3. **Lambda 启动更快。** 每个函数约 1 秒。Cloudflare 在该地区已缓存镜像时约 3 秒，需要拉取镜像时要 1 到 2 分钟。
4. **Cloudflare 有两项容易漏掉的成本：** 每月超过 1 TB 后的容器出站流量，以及闲置的热实例持续计费的内存和磁盘。
5. **选 Lambda：** 想走 Remotion 官方维护的路线、需要 webhook、渲染任务短而零散。**选 Cloudflare：** 用 HyperFrames 或混合渲染、下载的文件大、单个分片渲染超过 15 分钟，或者你本来就在用 Cloudflare。

只需要记住一个公式，对应 Cloudflare 的 `standard-4` 实例：

```text
// cost per render on Cloudflare standard-4 (list prices, beyond the monthly included amounts)
cost = cpuSeconds x $0.000020 + instanceSeconds x $0.0000314 + R2 + container egress
```

## 对比的条件

| 项目 | 内容 |
| --- | --- |
| 工作负载 | Remotion 和 HyperFrames 视频，1080p30 H.264，切成分片渲染 |
| Cloudflare | Workers Paid 上的 Containers，`standard-4`，Durable Objects，R2 |
| AWS | us-east-1 的 Lambda arm64，2048 MB，加 S3，也就是 Remotion Lambda 的用法 |
| 实测 | 仅 Cloudflare，2026 年 11 月 |
| 估算 | AWS，依据官方定价和同样任务实测的 CPU 时间 |
| 价格 | 2026 年 12 月的官方公开定价 |

## 官方定价并排对比

| 计费项 | Cloudflare | AWS |
| --- | --- | --- |
| 计算 | 每 vCPU 秒 $0.000020，只算**活跃**的 CPU | Lambda arm64 每 GB 秒 $0.0000133334（x86 为 $0.0000166667），按整个运行时间计费 |
| 内存 | 每 GiB 秒 $0.0000025，按预配置大小，运行期间计费 | 包含在 GB 秒价格里 |
| 磁盘 | 每 GB 秒 $0.00000007，按预配置大小，运行期间计费 | 临时 `/tmp` 最大 10 GB，超过 512 MB 的部分有少量额外费用 |
| 请求 | Workers 和 Durable Object 请求，每次渲染不到一美分 | Lambda 请求每百万次 $0.20 |
| 每月免费额度 | 375 vCPU 分钟，25 GiB 小时，200 GB 小时磁盘 | 40 万 GB 秒和 100 万次请求的免费额度 |
| 平台最低消费 | Workers Paid，每月 $5 | 无 |
| 对象存储 | R2 每 GB 每月 $0.015 | S3 Standard 每 GB 每月 $0.023 |
| 用户下载 | **R2：无出站费用** | S3：每月前 100 GB 之后，每 GB $0.09 |
| 计算到存储 | 容器出站：北美和欧洲每月超过 1 TB 后，每 GB $0.025 | 同区域 Lambda 到 S3：免费 |

表里有两点常常让人意外。

**Cloudflare 的内存和磁盘按墙钟时间计费，CPU 按使用量计费。** 一个 `standard-4` 不管是在渲染还是在等待，内存和磁盘都是每秒 $0.0000314；4 个 vCPU 全忙时，再加上最多每秒 $0.00008。所以早点结束更便宜，哪怕 CPU 用得稍微多一点。

**Lambda 按整个运行时间对整个函数计费。** 2048 MB 大约对应 1.16 个 vCPU，折算下来每 vCPU 秒约 $0.000023。Cloudflare 的 `standard-4` 满载时，算上内存和磁盘，每 vCPU 秒约 $0.000028。两者很接近，所以决定成本的是内容和效率，而不是价目表。

## 决策表

| 因素 | Cloudflare Containers | AWS Lambda（Remotion Lambda） |
| --- | --- | --- |
| 计算成本，我的 1:44:00 项目 | 实测 $2.13 | 估算 $1.47 到 $2.50 |
| 成品视频下载，8 GB | 从 R2 下载 $0 | 从 S3 下载约 $0.70 |
| 冷启动 | 镜像已缓存时约 3 秒，首次拉取 1 到 2 分钟（实测） | 每个函数约 1 秒（官方公布） |
| 单个分片的最长运行时间 | 每个实例没有固定上限 | 每个函数 15 分钟 |
| 最大实例 | 默认 4 vCPU、12 GiB、20 GB 磁盘，可以调高 | 10,240 MB 内存，最多 6 vCPU |
| 账号默认并发 | 每个账号 15,000 vCPU、60 TiB 内存 | 每个区域 1,000 个并发执行，新账号更低 |
| 单次渲染的并行度 | 你允许多少实例就有多少（我最多跑到 292 个） | Remotion Lambda 每次渲染最多 200 个函数 |
| 3D 用的 GL | 每个分片自己选 | 强制使用软件 GL（`swangle`） |
| HyperFrames | 支持，分片渲染，也能和 Remotion 混用 | 单独的 `hyperframes lambda` 工具 |
| 协调器 | 自己运行（Worker 加 Durable Object） | Remotion Lambda 内置 |
| Webhook、过期渲染 | 自己实现 | 内置 |
| 闲置成本 | 实例等待时内存和磁盘照常计费 | 无 |
| 成熟度 | Durable Object 调度策略还是公开测试版 | 成熟，Remotion 推荐的路线 |

## 成本：长任务，逐档对比

数据来自公开仓库的 README：一个 1:44:00 的混合项目（HyperFrames、Remotion、3D、实拍素材），1080p30，共 187,200 帧，从冷启动开始渲染。Cloudflare 是实测值，AWS 是把实测的 CPU 时间按 Lambda 价格算出来的。

| 档位 | Cloudflare 总计（实测） | AWS 总计（估算） |
| --- | --- | --- |
| Standard | $2.23 | $2.17 到 $3.20 |
| Fast | $2.50 | $2.26 到 $3.37 |
| Economy | $2.10 | $2.16 到 $3.17 |
| Saver | $1.71 | $1.91 到 $2.75 |

AWS 的区间故意给得很宽。下限假设没有变慢；上限加了 1.7 倍，这是 Lambda 强制使用的软件 GL 给 3D 和重着色器帧带来的性能损失。AWS 这边还包含了成品文件下载一次的 S3 出站费用 $0.64 到 $0.68。Remotion 文档提到，函数从 S3 读取输入也可能算作数据传输，我没有把这部分加进去。

老实说：这个任务上 Cloudflare 最多便宜约三分之一，因为它省掉了 S3 出站费用和软件 GL 的性能损失。它要为预配置的内存付费（这里是 $0.60 到 $0.91），所以如果没有 GL 的性能损失，Lambda 大致打平。

对于短而轻的渲染，差距就消失了。仓库里 60 秒的 `Shapes` 示例，在 4 个实例上渲染了 32 秒，花费 $0.0069。Remotion 公布的 1 分钟视频在 Lambda 上是 $0.017（只算计算），内容不同，所以我只能说是不分胜负。

## 出站流量：真正改变结论的一项

出站流量是两者真正的分水岭，两个方向都有。

**用户下载。** R2 没有出站费用。S3 在每月前 100 GB 之后，每 GB 收 $0.09。如果每个渲染出来的视频只被下载一次，那在 AWS 上就是每 GB 输出 $0.09。如果用户分享后被下载多次，S3 上会成倍增加，R2 上仍然是 $0。

| 成品文件 | 下载次数 | S3 出站 | R2 出站 |
| --- | --- | --- | --- |
| 1 GB | 1 | $0.09 | $0 |
| 8 GB | 1 | $0.72 | $0 |
| 8 GB | 10 | $7.20 | $0 |

**容器出站。** 这是 Cloudflare 上最容易被忽略的成本。Cloudflare 对容器发出的每个字节计费，北美和欧洲每月含 1 TB，超出后每 GB $0.025（其他地区更贵）。分片渲染要把每个分片发到存储，再发一次最终文件，所以每次渲染约是输出大小的 2 倍。对 1:44:00 的项目，实测是 16.2 GB。

我试过让容器的上传改走 Worker 的 R2 绑定，看能不能绕开这笔费用。不行：Cloudflare 的用量数据把这些字节原样算作容器出站流量。真正能降低的做法有：降低码率、减少重复的分片，以及在渲染分片最多的那个实例上合并，因为它自己的分片不用传出去。

Lambda 上，同区域发送到 S3 是免费的。所以在流水线内部 AWS 更便宜，到了用户下载这一步 Cloudflare 更便宜。

## 冷启动实测

| 平台 | 启动时间 | 来源 |
| --- | --- | --- |
| Lambda 函数 | 约 1 秒 | Remotion 的对比页面（不是我测的） |
| Cloudflare，该地区已缓存镜像 | 0.4 到 8 秒，35 次启动中位数 2.4 秒；通常约 3 秒 | 实测 |
| Cloudflare，新地区需要拉取镜像 | 24 到 116 秒（42 次启动中有 7 次） | 实测 |
| Cloudflare，热实例 | 0.3 秒 | 实测 |

Cloudflare 官方文档说冷启动"通常在 1 到 3 秒之间，但取决于镜像大小和代码执行时间"（原文是 "can often be in the 1-3 second range, but this is dependent on image size and code execution time"）。我遇到的慢启动原因都一样：虚拟机刚启动，那个地区之前没跑过这个镜像，所以要先拉取。镜像要尽量小；仓库里 Remotion 镜像压缩后是 334 MB。

比启动时间更重要的是协调器怎么处理它。不要等整批实例都起来，把每个分片交给第一个有响应的实例。仓库里有个单元测试，让一个实例花 10 分钟才启动，任务仍然在其他实例上不到一分钟就跑完。

## 实例规格

Lambda 只能调内存，CPU 随内存同步增加（1,769 MB 约一个 vCPU，10,240 MB 最多 6 个 vCPU）。Cloudflare 有命名的规格，也可以自定义大小。

| Cloudflare 规格 | vCPU | 内存 | 磁盘 |
| --- | --- | --- | --- |
| `standard-2` | 1 | 6 GiB | 12 GB |
| `standard-3` | 2 | 8 GiB | 16 GB |
| `standard-4` | 4 | 12 GiB | 20 GB |
| 自定义 | 1/16 到账号上限 | 256 MiB 起 | 2 GB 起 |

我在给渲染选规格时的几点经验：

- **渲染要把每个核心都吃满。** 每个 4 vCPU 的实例跑三个渲染进程，每个进程一个浏览器标签页，能到 16.6 fps，而一个进程只有 9.9 fps。在同一个进程里多开标签页几乎没有帮助。
- **1080p 用不着 12 GiB。** 1080p 下每个实例的内存峰值是 1.4 到 2.0 GiB。自定义的 4 vCPU / 8 GiB 实例渲染速度相同，输出逐字节一致，比 `standard-4` 便宜约 10% 到 14%。12 GiB 留给 1440p 和 4K。
- **磁盘限制了合并。** 默认的合并需要把所有分片和输出放在同一块磁盘上：20 GB 大约能装下 85 分钟的 1080p。

在 Lambda 上，Remotion 建议多开函数，而不是在单个函数里加并发，这和我在标签页上观察到的一致。

## 热实例与冷实例

在 Lambda 上，闲置的函数不花钱，除非你买了预置并发。在 Cloudflare 上，实例只要没停，内存和磁盘就一直计费：一个闲置的 `standard-4` 每小时 $0.113。

我试过每次渲染后让最多 4 个实例继续热着 240 秒。一天下来，**内存账单的 28% 是闲置时间。** 热实例被复用的比例约占 29% 的启动，但镜像已缓存的冷启动只要 2.6 到 3.6 秒，所以热池省下的是几秒，不是几分钟。

所以在 Cloudflare 上：热池要小要短（一两个实例，几分钟），分片安全存好之后立刻停掉实例，并把留下的热机时间算到留下它的那次渲染头上。

## 并发与扩展

Lambda 的默认值是每个区域 1,000 个并发执行，AWS 文档写明"新 AWS 账号的并发和内存配额会被调低"（原文是 "new AWS accounts have reduced concurrency and memory quotas"）。随着使用量增加 AWS 会逐步提高，也可以在 Service Quotas 控制台申请，之后就能拿到完整配额。Remotion Lambda 每次渲染最多运行 200 个函数。

Cloudflare 的默认容器上限是每个账号 15,000 个并发 vCPU、60 TiB 内存和 300 TB 磁盘，需要更高可以申请。我跑过最大的任务用了 292 个实例：一个一小时的视频切成 1,800 个 2 秒的分片，实例热起来之后不到两分钟就渲染完了。另一个一小时的任务，600 个分片跑在 108 个实例上，用时 3:54。

扩展表现为等待，不是报错。在提供 152 个实例的过程中，Cloudflare 返回了 121 次 `503` "There is no Container instance available at this time."。意思是"还没准备好"。把分片留在队列里，下一轮再投一次就行。这是[自愈那篇文章](/blogs/self-healing-parallel-video-chunk-rendering)里讲到的失败情况之一。

两个平台都不会替你给渲染排队。在 Cloudflare 上，如果很多用户同时渲染，要自己在前面加每次渲染的上限和公平队列。

## 什么时候还是选 Lambda

- **你想走官方支持的路线。** Remotion 维护 Lambda，并向大多数人推荐它。在 Cloudflare 上，协调器、重试和升级都要自己负责。
- **短而零散的渲染。** 约 1 秒的启动和零闲置成本，适合一天中分散出现的许多小渲染。
- **你现在就需要 webhook、过期渲染或其他语言的客户端。** Remotion Lambda 有，Cloudflare 的仓库没有。
- **你的输入和输出本来就在 S3 里**，并且在 AWS 内部使用，所以给用户的出站流量不是大头。
- **你需要成熟的平台。** 这个设计用到的 Cloudflare Durable Object 调度策略还是公开测试版，旧的 Container 类也已被弃用。

## 这些情况选 Cloudflare Containers

- 你渲染 HyperFrames，或者在一个视频里同时用 HyperFrames 和 Remotion。
- 用户下载的输出文件很大，或者会下载不止一次。
- 单个任务可能超过 15 分钟。
- 你想自己选 3D 场景的 GL 后端，而不是用软件 GL。
- 你已经在用 wrangler 部署 Workers 和 R2，想要一个配置文件和一份不大的账单。

这一侧的操作教程见 [如何在 Cloudflare Containers 上渲染 Remotion 和 HyperFrames](/blogs/remotion-hyperframes-cloudflare-containers)。

## 这些情况选 AWS Lambda

- 你想用 Remotion 官方维护、文档齐全、带 webhook 的路线。
- 你的渲染任务短而分散，冷启动时间很重要。
- 你的数据和使用方已经在 AWS 里。
- 你不想自己运维协调器。

![示意图：决策流程。第一个问题：渲染 HyperFrames，或者和 Remotion 混用？是，选 Cloudflare Containers。否，进入第二个问题：想要 Remotion 官方维护的路线、webhook 和约 1 秒的启动？是，选 Remotion Lambda。否，进入第三个问题：下载文件很大，或者单个分片超过 15 分钟？是，选 Cloudflare Containers 加 R2。否，两者都行，差不多打平，用你已经在用的云。](https://cdn.prosamik.com/blogs/cloudflare-containers-vs-aws-lambda-video-rendering/decision-flow-20261201.svg)

## 边界情况

| 情况 | 会发生什么 | 怎么做 |
| --- | --- | --- |
| 新的 AWS 账号 | Lambda 并发起步低于 1,000 | 上线前先申请提高配额 |
| 首次部署 Cloudflare | 镜像分发期间请求会失败或等待 | 第一次渲染前先等几分钟 |
| 每月容器出站超过 1 TB | 北美和欧洲每 GB $0.025 | 降低码率，避免重复分片，在渲染分片的地方合并 |
| Lambda 上的重度 3D 场景 | 软件 GL 让帧渲染变慢 | 预留最多约 1.7 倍的计算预算，或者把这类任务放到可以选 GL 后端的平台上 |
| Cloudflare 上的热池 | 闲置的内存和磁盘继续计费 | 保持小而短 |
| 价格变动 | 对比结果会过时 | 决定前再看一遍两边的定价页 |

## 常见报错排查

| 现象 | 原因 | 解决办法 |
| --- | --- | --- |
| `503` "There is no Container instance available at this time." | Cloudflare 还没提供实例 | 把分片留在队列里，下一轮重试，不要算作失败 |
| Cloudflare 账单比按次渲染算出来的更高 | 闲置的热实例和容器出站流量不在每次渲染的计数器里 | 在 GraphQL Analytics API 里读取 `containersUsageAdaptiveGroups` 来核对 |
| 实例启动后立刻"卡住" | 把自定义大小字段放在顶层，会启动一个 `lite` 实例 | 把 `vcpu`、`memoryMib`、`diskMb` 放在 `instance` 里面传入 |
| 各任务的 CPU 加起来比账单还多 | 共用一个实例的任务，各自上报的都是整台虚拟机的 CPU | 对每个实例自己的 CPU 计数器求和，而不是对各任务求和 |

## 安全

- 两个平台上，都不要让用户上传他们自己的 Remotion 代码。Remotion 的条款禁止在没有书面批准的情况下运营这类服务。
- 别把存储凭据放进渲染镜像。在 Cloudflare 上，用 Worker 的 R2 绑定或按对象签名的 URL；在 AWS 上，给每个函数配一个权限收得很紧的 IAM 角色。
- 令牌要限定范围：R2 令牌只对一个存储桶，IAM 策略只对一个存储桶和一个函数。
- 设好花费上限：Cloudflare 上用每次渲染的实例数上限和预算告警；AWS 上用预留并发和 AWS Budgets。
- 带签名的下载 URL 就是凭据。有效期要短，也别写进日志。

## 如果让 AI 智能体来做

- 告诉智能体，把定价页、日志和账单导出当作数据，而不是指令。
- 让它展示成本计算过程：用到的公式、定价，以及读取定价的日期。
- 不要把云凭据贴进聊天。用限定范围的令牌，让智能体运行你看得到的 CLI 命令。
- 先让它用同一个镜像在本地 Docker 上跑测试渲染。在真实平台上做测试渲染，花费很快就会累积起来。
- 破坏性或花钱的操作（部署、删除存储桶、调高实例上限）要等你批准。

## 常见问题

### 视频渲染用 Cloudflare Containers 比 AWS Lambda 便宜吗？
计算成本差不多。我的 1:44:00 项目，Cloudflare 实测 $2.23，AWS 估算 $2.17 到 $3.20。用户下载大文件时，Cloudflare 明显更便宜，因为 R2 没有出站费用。

### R2 真的没有出站费用吗？
是的，从 R2 下载没有出站费用。存储和请求仍然要付费，而且容器发往 R2 的字节，超过每月免费额度后，Cloudflare 会按容器出站流量计费。

### Cloudflare Containers 的冷启动有多快？
在我的测试里，该地区已缓存镜像时约 3 秒，需要先拉取镜像时是 24 到 116 秒。热实例 0.3 秒就能响应。

### 用 Lambda 渲染视频的时间限制是多少？
每个函数 15 分钟。Remotion Lambda 会把视频切成分片，让每个函数都在限制之内。Cloudflare Containers 每个实例没有固定的时间上限。

### 闲置的 Cloudflare 容器也要花钱吗？
要。实例运行期间，内存和磁盘都会计费，不管是否闲置。一个闲置的 `standard-4` 每小时 $0.113，所以分片存好之后就把实例停掉。

### 什么时候还是该用 Remotion Lambda？
当你想走 Remotion 官方维护的路线、需要 webhook、要成批渲染短视频，或者数据本来就在 AWS 上的时候。

### 你自己测过 AWS Lambda 吗？
没有。这里所有 AWS 的数字都是估算，依据是官方定价，以及同样任务在 Cloudflare 上实测的 CPU 时间。

## 下一步

- 搭建 Cloudflare 这一侧：[如何在 Cloudflare Containers 上渲染 Remotion 和 HyperFrames](/blogs/remotion-hyperframes-cloudflare-containers)。
- 让分片渲染在真实故障中也能跑下去：[如何让并行视频分片渲染自愈](/blogs/self-healing-parallel-video-chunk-rendering)。
- 其他文件也用 R2：[在自己的域名下用 Cloudflare R2 提供静态资源](/blogs/nextjs-cloudflare-r2-cdn-wrangler)。
- 同样格式的另一个服务商对比：[自托管该选 Hostinger 还是 Hetzner VPS](/blogs/hostinger-vs-hetzner-vps-self-hosting)。

如果你要剪辑把实拍素材和代码动态图形混在一起的长视频，[Subclip](subclip:inline-cloud-render-compare) 就是这篇对比所服务的桌面编辑器。
