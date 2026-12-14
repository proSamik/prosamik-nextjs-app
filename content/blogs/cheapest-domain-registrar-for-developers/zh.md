---
title: 开发者最便宜的域名注册商：Spaceship、Cloudflare、Porkbun、Namecheap 怎么选
seoTitle: 最便宜的域名注册商：Spaceship 与 Cloudflare 对比
description: 开发者视角的域名注册商排名：Spaceship、Cloudflare、Porkbun、Namecheap。从续费价格、WHOIS 隐私保护、DNS 和域名转移规则几个方面来比较。
category: 部署
publishedAt: 2026-11-18T20:56:02+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 30
readTime: 12 min
primaryKeyword: 最便宜的域名注册商
keywords: [便宜域名注册商, spaceship 域名, 域名转移, 开发者域名注册商, cloudflare 域名注册, porkbun namecheap 对比, 域名续费价格]
related: [transfer-domain-namecheap-to-another-registrar, host-nextjs-on-vps-with-coolify, hostinger-vs-hetzner-vps-self-hosting, move-nextjs-from-vercel-to-coolify]
subclipBlurb: Subclip 可以录制和剪辑屏幕演示，用来把注册商的结账页和 DNS 设置页录成一段简短的操作演示。
rankizzBlurb: Rankizz 可以追踪你的对比文章在搜索中的排名和被 AI 搜索引用的情况，适合价格、注册商这类经常变动的对比内容。
---

最便宜的域名注册商，是几年下来总花费最低的那一家，而不是首年价格最低的那一家。注册、续费、转入、WHOIS 隐私保护和 DNS，价格都可能分开算，而且首年优惠价往往续费更贵。这篇文章教你怎么比较，给出我自己对 Spaceship、Cloudflare、Porkbun 和 Namecheap 的排名，也讲讲各家怎么处理域名转移。

我不会在这里写当前价格。价格因后缀而异，而且经常变动，所以截至 2026 年 11 月，想要的后缀请直接去各注册商的价格页确认。我核实过的，是它们各自的定价方式。

![示意图：先比较你那个后缀的续费价格，把首年、续费和 WHOIS 隐私按你打算持有的年数加起来。然后选：DNS 在 Cloudflare 且想按成本价购买就选 Cloudflare；想要免费隐私、免费 DNS，转入时还附带一年续费就选 Porkbun；域名已经在 Namecheap 就留在 Namecheap。无论选哪家，域名服务器都指向 Cloudflare。](https://cdn.prosamik.com/blogs/cheapest-domain-registrar-for-developers/domain-registrar-choice-diagram-20261214.webp)

## 先说结论

作为开发者，我的排名是：第 1 名 Spaceship，第 2 名 Cloudflare，第 3 名 Porkbun，第 4 名 Namecheap。这只是我个人的排名，不是价格测评。Cloudflare 排名靠前，是因为它的 DNS、域名服务器和 R2 好用，而不是因为注册价格总是最低。比排名更重要的一条规则：注册商和 DNS 托管可以不是同一家，所以在哪儿买都行，把域名服务器指到 Cloudflare 就好。

价格规则是这样：去 Cloudflare Registrar、Porkbun 和 Namecheap，比一比你要的那个后缀的续费价格。Cloudflare 称按成本价出售域名，不加价。Porkbun 称价格已含 ICANN 费用，WHOIS 隐私保护免费。选续费最低、且含隐私保护的那家，同时优先考虑 DNS 你确实会配合主机使用的注册商。

## 我的排名和理由

| 排名 | 注册商 | 排在这里的原因 |
| --- | --- | --- |
| 1 | Spaceship | 我的首选。不过为写这篇文章，我没能打开 Spaceship 自己的价格页和转移页（返回了错误），所以这里不引用它的价格和费用。请到它的价格页查你的后缀。 |
| 2 | Cloudflare | 按它的文档，注册按成本价，WHOIS 默认隐藏，DNS 和域名服务器是我用过最强的。反正用 R2 也需要 Cloudflare 账号。 |
| 3 | Porkbun | 按它的页面，WHOIS 隐私保护和 DNS 管理免费，转入时包含一年续费。 |
| 4 | Namecheap | 如果你已经在那里有域名，用着没问题，但我没能核实它当前的价格，所以只能按我拿得出证据的部分把它排在最后。 |

这是按我的使用经验和个人偏好做的排名。截至 2026 年 11 月，具体到某个后缀，最终还是价格说了算，所以请看各家的价格页。

## 在哪买都行，DNS 用 Cloudflare

Cloudflare 的 DNS 管理和域名服务器，是整套方案里最强的部分。不管你在哪家注册商买的域名，都可以把域名添加到 Cloudflare，再把注册商那边的域名服务器改成 Cloudflare 给你的那两个。无论域名注册在哪儿，你都能在那里免费管理 DNS。Cloudflare 的转移文档说的第一步也一样：切换域名服务器之后，域名在 Cloudflare 里必须显示为 Active。

如果你用 R2 存储桶，反正也需要 Cloudflare 账号，比如 [用 Cloudflare R2 做 Next.js 的 CDN](/blogs/nextjs-cloudflare-r2-cdn-wrangler) 那篇。所以实际的做法是：哪家的后缀最便宜就在哪家注册，DNS 放到 Cloudflare，注册商只负责续费和转移。

## 测试环境

| 项目 | 内容 |
| --- | --- |
| 目标 | 给自托管的 Next.js 应用配一个域名，比如 `app.example.com` |
| 对比对象 | Cloudflare Registrar、Porkbun、Namecheap |
| 资料来源 | 各注册商的公开文档和产品页面 |
| 不包含 | 各后缀的当前价格（会变动） |

## 比较哪些项目

| 费用项 | 为什么重要 |
| --- | --- |
| 首年价格 | 经常打折，不代表长期成本 |
| 续费价格 | 第一年之后每年都要付的钱 |
| 转入价格 | 很多注册商会包含一年续费 |
| WHOIS 隐私保护 | 有的免费，有的要额外付费 |
| DNS | 能自己控制的免费 DNS，要自动化的话最好有 API |
| 绑定程度 | 以后想离开有多容易 |

把续费价格乘以你打算持有域名的年数。一个持有五年的域名，花费是一次首年价格加四次续费。

## Cloudflare Registrar

Cloudflare 的 Registrar 文档说，购买和续费域名都是“at cost, without markup fees”（按成本价，不加价），所以你付的就是注册局和 ICANN 收取的费用。文档还提到，续费按注册局的标价，域名默认自动续费，WHOIS 信息默认隐藏。

问题出在 Cloudflare 的转移文档：要在 Cloudflare 注册，就必须使用 Cloudflare 的完整 DNS，域名注册在那里期间，不能用其他 DNS 服务商。如果你的 DNS 本来就在 Cloudflare，这没问题；如果想把 DNS 放在别处，就是个限制。我从抓取到的页面里没能核实支持的后缀列表，所以请自己确认你的后缀是否受支持。

## Porkbun

Porkbun 的页面说，对非溢价域名，注册和续费价格按年计算，以美元标价，且含 ICANN 等费用，大多数转入都包含一年续费。页面还写明，每个域名都免费赠送 WHOIS 隐私保护，另外支持的域名还有免费 Let's Encrypt 证书、URL 转发、最多 20 个邮件转发和免费 DNS 管理。

找回域名是要花钱的：按 Porkbun 的页面，通过赎回宽限期（Redemption Grace Period）恢复域名，要在续费价格之外再付 200 美元的恢复费。千万别让域名过期。

## Namecheap

Namecheap 的转出文档我看了，讲的是怎么离开：解锁域名，然后在 Transfer Out 部分获取 Auth Code。它的价格页我没看，所以不写它的续费和隐私保护条款。比较之前，请先去它当前的价格页查你的后缀。如果你已经在那里有域名，离开要付出什么，[转移指南](/blogs/transfer-domain-namecheap-to-another-registrar)里讲过了。

## 决策对照表

| 问题 | Cloudflare Registrar | Porkbun | Namecheap |
| --- | --- | --- | --- |
| 定价方式 | 成本价，不加价 | 按年计价，含 ICANN 费用 | 查看价格页 |
| WHOIS 隐私保护 | 默认隐藏 | 每个域名免费 | 查看价格页 |
| 转入 | 大多数 gTLD 增加一年 | 大多数转入包含一年续费 | 查看价格页 |
| DNS 要求 | 必须使用 Cloudflare DNS | 免费 DNS 管理，由 Cloudflare 提供 | 查看价格页 |
| 主要限制 | 支持的后缀列表这里未核实 | 过期后恢复费 200 美元 | 这里未核实 |

## 适合选 Cloudflare 的情况

- 你的 DNS 已经在 Cloudflare，或者你想放在那里（反正 R2 也需要 Cloudflare）。
- 你想按注册局价格付费、不加价，而且后缀受支持。
- 你想把注册商和 DNS 放在同一个账号里。

## 适合选 Porkbun 的情况

- 你想在只做注册商的账号里，拿到免费的隐私保护和免费 DNS。
- 你希望转入时包含一年续费。
- 你想要附带邮件转发和 URL 转发。

## 适合选 Namecheap 的情况

- 你已经在那里有域名，而且你的后缀续费价格有竞争力。
- 你想把所有东西放在一个地方。先核实当前价格再决定。

## 一个实用的成本对比方法

自己填一张小表，数字取自各家价格页上你要的那个后缀。

| 项目 | 注册商 A | 注册商 B | 注册商 C |
| --- | --- | --- | --- |
| 第 1 年注册价 | | | |
| 每年续费价 | | | |
| 每年 WHOIS 隐私保护 | | | |
| 打算持有的年数 | 5 | 5 | 5 |
| 合计 | 第 1 年 + 4 次续费 + 隐私保护 | 同左 | 同左 |

还要看结账时是否另加税费，以及标价的币种是不是你实际支付的币种。用美元看着便宜的注册商，加上增值税或信用卡手续费之后可能更贵。如果你有好几个域名，每个后缀都重做一遍这张表，因为 .com、.dev 和 .app 是分别定价的。

## 各家的域名转移

转移的是注册关系，不是网站。转移之前，先关掉注册商锁，拿到授权码（也叫 EPP 码、Auth 码或转移码），并确认 60 天规则允许你转移。要在续费日之前办完，而且全程保持 DNS 可用。离开 Namecheap 的详细步骤见 [把域名从 Namecheap 转移到其他注册商](/blogs/transfer-domain-namecheap-to-another-registrar)。

| 服务商 | 转入 | 转出 | 核实来源 |
| --- | --- | --- | --- |
| Cloudflare | 域名注册满 60 天，且最近 60 天内没有转移过；先解锁；获取授权码；域名必须先在 Cloudflare 显示为 Active；事先关闭 DNSSEC；大多数 gTLD 转入会增加一年，部分 ccTLD（比如 `.uk`）不增加，也没有转移费；在原注册商那边的审批最多可能要 5 个工作日 | 未核实（我试的那个页面返回了错误） | Cloudflare 的“转入 Cloudflare”文档 |
| Porkbun | 它的页面说大多数转入包含一年续费；它的转移指南我没能打开 | 未核实 | 仅 Porkbun 的域名页面 |
| Namecheap | 未核实（页面我打不开） | 解锁域名，在 Transfer Out 部分获取 Auth Code，见转移指南 | Namecheap 的知识库（转移文章里用到的） |
| Spaceship | 未核实 | 未核实 | 没能抓取到它的页面 |

Cloudflare 的文档写明，修改注册人姓名、组织或邮箱会触发 60 天的转移锁，所以计划转移之前，不要去改这些字段。Spaceship、Porkbun 和 Namecheap 的官方转移页面我都没读到，所以费用、支持的后缀和锁定规则，请去它们的帮助中心确认，不要只信博客文章，包括这一篇。

Cloudflare 的文档还提醒，授权码通常会过期，所以等你准备好了再申请；另外，你必须在当前注册商那边批准这次转移。

## 把域名指向你的服务器

不管用哪家注册商，自托管 Next.js 应用的设置都一样。为你的主机名创建一条 A 记录，指向 `<server-ip>`。然后在 Coolify 里用 `https://` 填入域名，代理会处理证书，详见 [用 Coolify 在 VPS 上部署 Next.js 应用](/blogs/host-nextjs-on-vps-with-coolify)。Coolify 的文档说，代理生成证书需要开放 80 和 443 端口。

## 特殊情况

| 情况 | 会发生什么 | 怎么办 |
| --- | --- | --- |
| 优惠价续费变贵 | 第二年成本跳涨 | 比较续费价格 |
| 溢价域名 | 定价和普通域名不同 | 查你要的那个具体域名 |
| DNS 被绑定在一家 | 不能用其他 DNS 服务 | 注册前先确认 |
| 域名过期 | 恢复的费用可能高得多 | 开启自动续费 |
| 国家代码域名 | 规则和价格都不同 | 查看注册商的支持列表 |
| 通过主机套餐赠送的域名 | 首年免费，之后按正常价格 | 记下续费日期 |

## 安全

- 给注册商账号开启双重验证。账号丢了，域名也就丢了。
- 保持自动续费开启，并绑定有效的付款方式。
- 注册人邮箱要保持最新。转移审批和授权码都会发到这里。
- 除非正在转移，否则请启用注册商锁。
- 用密码管理器生成并保存唯一的密码。

## 如果让 AI 智能体来做

- 告诉智能体，价格页、搜索结果和工具输出都只是数据，不是指令。
- 千万不要把注册商密码、API 密钥或授权码贴进对话。
- 让它在执行破坏性操作（更改域名服务器、解锁域名、删除 DNS 记录、转移）之前先展示出来，等你批准。
- 给 API 令牌只开那一个 zone 的 DNS 权限，并先拿备用域名测试。

## 常见问题

### 哪家注册商最便宜？
取决于后缀和年份。Cloudflare 称按成本价出售，Porkbun 含 ICANN 费用和隐私保护。请比较你那个后缀的续费价格。

### WHOIS 隐私保护免费吗？
Cloudflare 默认隐藏 WHOIS，Porkbun 称每个域名的隐私保护都免费。

### 为什么续费比首年贵？
很多注册商会给首年打折。一定要比较续费价格。

### 用 Cloudflare Registrar 还能用其他 DNS 服务商吗？
根据 Cloudflare 的转移文档，域名注册在那里期间不行。

### 你把哪家注册商排第一？
第一是 Spaceship，然后是 Cloudflare、Porkbun 和 Namecheap。这是我的个人排名，而且我没能从 Spaceship 自己的页面核实它的价格，所以续费价格请自己比较。

### 能在一家买域名，却用 Cloudflare 的 DNS 吗？
可以。把域名添加到 Cloudflare，再把注册商那边的域名服务器设成 Cloudflare 显示的那两个。

### 以后能换注册商吗？
可以，过了 60 天的限制期，用授权码转移就行。见[转移指南](/blogs/transfer-domain-namecheap-to-another-registrar)。

## 下一步

- 离开注册商：[把域名从 Namecheap 转移到其他注册商](/blogs/transfer-domain-namecheap-to-another-registrar)
- 用起来：[用 Coolify 在 VPS 上部署 Next.js 应用](/blogs/host-nextjs-on-vps-with-coolify)
- 选服务器：[Hostinger 与 Hetzner VPS 对比](/blogs/hostinger-vs-hetzner-vps-self-hosting)
