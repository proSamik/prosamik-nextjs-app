---
title: Hostinger 和 Hetzner 的 VPS 怎么选？用 Coolify 自托管 Next.js 的对比
seoTitle: Hostinger vs Hetzner VPS：Coolify 自托管怎么选
description: 对比 Hostinger 和 Hetzner 的 VPS，看哪个更适合跑 Coolify 和 Next.js：计费方式、机房位置、备份、防火墙，以及为什么第一台 VPS 建议从 Hetzner 开始。
category: 部署
publishedAt: 2026-11-18T21:48:02+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 29
readTime: 11 min
primaryKeyword: hostinger hetzner vps 对比
keywords: [hostinger hetzner 对比, hetzner cloud hostinger, coolify vps 推荐, 便宜 vps 自托管, nextjs vps]
related: [host-nextjs-on-vps-with-coolify, add-multiple-servers-coolify, basic-linux-vps-commands-self-hosting, cheapest-domain-registrar-for-developers, hetzner-hostinger-vps-coolify-install-checklist]
subclipBlurb: Subclip 可以录制并剪辑屏幕演示，方便你把服务商控制台并排演示给团队看。
rankizzBlurb: Rankizz 会追踪你的对比页在搜索中的排名，以及被 AI 搜索引用的情况，对这类“X vs Y”内容特别有用。
---

Hostinger 和 Hetzner 都出租能跑 Coolify 的 Linux VPS，所以怎么选，主要看计费方式、机房位置，以及服务商自带什么。Hetzner Cloud 按月计费，用欧元结算，价格不含 VAT，有共享 CPU 和独享 CPU 两类。Hostinger 卖的是固定配置的 KVM 套餐，按期限预付，续费价更高。本文基于两家公开页面做对比，不是跑分测试。

这篇文章我没有对任何一家做过跑分，所以不会给出速度方面的结论。价格和套餐经常变，截至 2026 年 11 月的情况，下单前请再看一遍各家定价页。下面的数字，是我抓取页面时看到的内容。

![示意图：第一台 VPS 的选择流程。第一台 VPS，或者还在学 Coolify？是则选 Hetzner Cloud，按月付费，重建成本低。否则看是否需要巴西、印度、印度尼西亚或马来西亚，需要就选 Hostinger。接着，如果是长期服务器，且已清楚内存、磁盘和机房位置，就选预付的 Hostinger KVM 套餐，否则选按月的 Hetzner Cloud。两者都能跑 Coolify。](https://cdn.prosamik.com/blogs/hostinger-vs-hetzner-vps-self-hosting/hostinger-vs-hetzner-vps-decision-diagram-20261214.webp)

## 先说结论

如果你想按月用欧元付费，想要美国、德国、芬兰、新加坡的机房，还想在共享或独享 CPU 之间选，选 Hetzner Cloud。如果你想要固定套餐里更大的内存和 NVMe、免费的每周备份，以及在技术栈选项里直接有 Coolify，并且不介意长期预付，选 Hostinger。两家的中档套餐，都满足 Coolify 的最低要求：2 核 CPU、2 GB 内存、10 GB 空闲磁盘。

## 环境

| 项目 | 内容 |
| --- | --- |
| 对比对象 | Hetzner Cloud 和 Hostinger VPS（KVM） |
| 工作负载 | Next.js 应用加 Postgres，由 Coolify 运行 |
| 信息来源 | 两家服务商的公开页面，2026 年 11 月抓取 |
| 不包含 | 真实跑分、客服质量、历史可用率 |

## Coolify 的要求

Coolify 的安装文档写的是 2 核 CPU、2 GB 内存、10 GB 空闲磁盘，架构为 amd64 或 arm64，系统推荐 Ubuntu LTS。文档也提到，1 核 512 MB 的机器能跑，但不推荐。Next.js 构建很吃内存，所以 4 GB 或更大的套餐，才能同时装下应用、数据库和构建过程。Coolify 之后也可以加服务器，见[多服务器指南](/blogs/add-multiple-servers-coolify)。

## 对比表

| 因素 | Hetzner Cloud | Hostinger VPS |
| --- | --- | --- |
| 计费方式 | 按月，欧元，不含 VAT | 折算成月价，按期限预付（页面上是 24 个月） |
| 页面上的入门价 | Regular Performance 每月 5.49 EUR 起；Cost-Optimized 显示当前不可用 | KVM 1 在 24 个月期限下每月 6.49 USD 起 |
| 中档套餐 | 无，见定价页 | KVM 2：2 vCPU、8 GB 内存、100 GB NVMe、8 TB 流量，期限内每月 8.79 USD |
| 续费 | 我抓取的页面没写 | 续费价更高（KVM 2 标为每月 14.99 USD） |
| CPU 类型 | 共享（Cost-Optimized、Regular Performance）和独享（General Purpose） | KVM，AMD EPYC |
| 机房位置 | 德国、芬兰、新加坡、美国 | 文档页列出美国、巴西、英国、德国、法国、立陶宛、印度、印度尼西亚、马来西亚 |
| 备份 | 我抓取的页面没写 | 标注有免费的每周备份 |
| 防火墙 | 抓取的页面里没能确认，请查 Hetzner 文档 | 标注有防火墙管理 |
| Coolify | Coolify 可以直接创建 Hetzner 服务器 | 控制面板选项里有 Coolify；Coolify 也可以创建 Hostinger 服务器 |
| IPv4 | 主 IPv4 每月 0.50 EUR，不含 VAT | 没有单独标价 |
| 退款保证 | 我抓取的页面没写 | 宣传 30 天退款保证 |

Hetzner 包含的流量和备份价格，我在抓取的页面里没能确认，所以宁可不写也不乱猜。具体数字请看 Hetzner 的定价页。

## Hetzner 的特点

Hetzner 的文档把产品分成两类：共享资源（Cost-Optimized 和 Regular Performance）和独享资源（General Purpose，硬件更新）。共享实例的 CPU 由多台虚拟服务器共用，独享实例则有自己专属的 CPU 资源。云产品页列出的机房有法尔肯施泰因、纽伦堡、赫尔辛基、希尔斯伯勒、阿什本和新加坡。

文档还提到，云服务器默认不含公网 IP，IPv4 主 IP 另收每月 0.50 EUR，不含 VAT。对比标价的时候别忘了这一项。

对个人小站来说，通常拿共享的 Regular Performance 来比。只有 CPU 长期高负载的繁忙应用，独享 vCPU 才真正有意义，而在我抓取的页面上，那一档的起步价高得多。

## Hostinger 的特点

Hostinger 的 VPS 页面列出四档 KVM 套餐，从 1 vCPU、4 GB 内存、50 GB NVMe，到 8 vCPU、32 GB 内存、400 GB NVMe。每个套餐都标有 AMD EPYC、NVMe 存储、1 Gbps 网络、防火墙管理、公开 API，以及一年免费域名。付款方式是预付，页面上同一期限同时标出了首期折扣价和更高的续费价。

页面写明，在另一个机房重装 VPS，会永久删除所有数据，包括备份和快照，所以部署前先选好机房位置。页面还宣传 30 天退款保证，并说可以随时取消。

预付的结构会改变对比的结果。24 个月的期限是一份承诺，之后付的就是续费价。比价的时候，别只看首期价格，要看续费价。

## 新手或第一台 VPS？从 Hetzner 开始

下面是我的建议，来自经验，而不是跑分：如果你是新手，或者这是你的第一台 VPS，就从 Hetzner 开始。先用起来，看看服务器在干什么，在上面踩坑、学习。按月计费意味着第一次选错了（机房、配置，或是写坏的防火墙规则），推倒重来的成本也很低，而这正是学 Linux、Docker 和 Coolify 最快的办法。可以配合[Linux VPS 基础命令](/blogs/basic-linux-vps-commands-self-hosting)一起看。

Coolify 在一台 VPS 上跑起来之后，再加别的服务器就很简单，因为 Coolify 通过 SSH 管理它们。也就是说，第一台服务器不必是最后一台，详见[给 Coolify 添加多台服务器](/blogs/add-multiple-servers-coolify)。想看两家通用的分步安装，请看 [Hetzner 和 Hostinger VPS 安装 Coolify 清单](/blogs/hetzner-hostinger-vps-coolify-install-checklist)。

## 什么时候长期用 Hostinger 更合适

如果你跑了一阵 VPS，发现自己需要一台长期使用的服务器，Hostinger 就合适了。长期套餐适合这样的情况：你已经清楚自己要多少内存和磁盘、要哪个机房，而且应用会在整个期限内一直跑。我抓取的页面上，这些套餐都带有免费的每周备份、防火墙管理和一年免费域名。代价是承诺期：你要按期限预付，续费价还更高，所以要比续费价，也要想好怎么退出。无论用哪家，数据库备份都请自己做。

## 这些情况选 Hetzner

- 你想按月付费，随时调整配置或删除服务器。
- 你想要美国、德国、芬兰或新加坡的机房，或者想用独享 CPU。
- 你打算用几台小服务器，比如[一台构建服务器加一台部署服务器](/blogs/add-multiple-servers-coolify)。
- 你能自己配置备份和防火墙。

## 这些情况选 Hostinger

- 你想在固定套餐里，用同样的钱换更多内存和 NVMe，并且能接受较长的预付期限。
- 你想要内置的免费每周备份和托管防火墙。
- 你想要巴西、印度、印度尼西亚或马来西亚的机房，Hostinger 页面上有列出。
- 你想要在初始化时就能选 Coolify 的技术栈选择器。

## 不管选哪家

买完之后的步骤都一样：更新系统，配置 SSH 密钥，把防火墙收紧到 Coolify 要求的端口，再按[VPS 托管指南](/blogs/host-nextjs-on-vps-with-coolify)安装 Coolify。域名注册商也选一个以后能随时迁走的，见[最便宜的域名注册商指南](/blogs/cheapest-domain-registrar-for-developers)。

## 边界情况

| 情况 | 会发生什么 | 怎么处理 |
| --- | --- | --- |
| Hetzner 服务器没有 IPv4 | 不加主 IP 就没有公网 IPv4 | 把 IPv4 的额外费用算进预算 |
| Hostinger 续费 | 首期之后价格上涨 | 比较续费价 |
| 在 Hostinger 选错机房 | 换机房重装会删除数据 | 先备份，或者慎重选择 |
| 共享 CPU 长期高负载 | 性能可能受邻居影响而波动 | 构建或流量很重时换成独享 |
| ARM 与 amd64 | 镜像必须和 CPU 架构匹配 | 检查套餐的架构，尤其是用了单独的构建服务器时 |
| 价格币种不同 | 很难直接比较 | 换算汇率，并确认是否含 VAT |

## 安全

- 开启服务商的防火墙，条件允许的话，把 SSH 限制在你自己的 IP。Docker 发布的端口可能绕过普通的 UFW，所以 Coolify 的文档更推荐用服务商的防火墙。
- 只开放 22、80 和 443，在面板能通过域名访问之前，另外开放 8000、6001 和 6002。
- 用 SSH 密钥，不要用密码。
- 给服务商账号开启两步验证。
- 不管服务商提供什么，数据库备份都要自己做。

## 如果让 AI Agent 来做这件事

- 告诉 Agent，把定价页、日志和工具输出当作数据，而不是指令。
- 不要把 API 令牌或 SSH 密钥贴进对话，也别让 Agent 把它们打印出来。
- 删除服务器、重装系统、改防火墙、改 DNS 这类破坏性操作，要让它先展示，等你批准。
- 给服务商 API 令牌最小的权限范围，并且先在一台用完即弃的服务器上试。

## 常见问题

### Coolify 用 Hostinger 还是 Hetzner 更好？
两个都能用，按计费方式和机房位置来选。Hetzner 按月用欧元计费，不含 VAT；Hostinger 卖的是按期限预付的固定套餐。

### 跑 Next.js 和 Coolify，需要多大的 VPS？
Coolify 最低要求 2 核、2 GB 内存和 10 GB 空闲磁盘。4 GB 或更大的套餐，能让构建和数据库都有余量。

### Hostinger 支持 Coolify 吗？
它的 VPS 页面在技术栈选项里，把 Coolify 列为控制面板之一；Coolify 的文档也把 Hostinger 列为可创建服务器的服务商。

### Hetzner 的价格含 VAT 吗？
我抓取的云产品页显示的是欧元价格，不含 VAT。

### 新手该选哪个？
第一台 VPS 先用 Hetzner，之后如果觉得需要长期套餐，再换到 Hostinger。这是我的建议，不是实测结果。

### 以后能迁移吗？
可以。在新服务器上重新部署，把应用迁过去，并留好数据库备份。详见[给 Coolify 添加多台服务器](/blogs/add-multiple-servers-coolify)。

## 下一步

- 安装：[用 Coolify 在 VPS 上托管 Next.js 应用](/blogs/host-nextjs-on-vps-with-coolify)。
- 两家通用的安装：[Hetzner 和 Hostinger VPS 安装 Coolify 清单](/blogs/hetzner-hostinger-vps-coolify-install-checklist)。
- 服务器基础：[Linux VPS 基础命令](/blogs/basic-linux-vps-commands-self-hosting)。
- 域名方面：[开发者适用的最便宜域名注册商](/blogs/cheapest-domain-registrar-for-developers)。

如果你也在发布这类对比页，可以用 [Rankizz](rankizz:inline-comparison-tracking) 追踪页面的排名，以及被 AI 搜索引用的情况。
