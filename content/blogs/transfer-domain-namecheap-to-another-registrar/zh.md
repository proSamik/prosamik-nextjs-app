---
title: 如何把域名从 Namecheap 转移到其他注册商
seoTitle: 如何安全地把域名从 Namecheap 转出
description: 一步步讲解如何把域名转出 Namecheap：转移条件、解锁、Auth Code、DNS 与 DNSSEC 准备、5 天释放期，以及转移完成后要检查的事项。
category: 部署
publishedAt: 2026-11-18T21:36:40+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 31
readTime: 9 min
primaryKeyword: namecheap 域名转出
keywords: [namecheap 域名转出, namecheap auth code, namecheap 转移域名, 域名转到 cloudflare, 域名转移检查清单]
related: [cheapest-domain-registrar-for-developers, host-nextjs-on-vps-with-coolify, move-nextjs-from-vercel-to-coolify, basic-linux-vps-commands-self-hosting]
subclipBlurb: Subclip 可以录制并剪辑屏幕演示，你能把转移的每个界面录成简短的操作视频，留着以后查。
rankizzBlurb: Rankizz 会追踪你发布的教程在搜索中的排名和被 AI 搜索引用的情况，让你知道转移教程有没有被人找到。
---

要把域名转出 Namecheap，先确认域名注册已超过 60 天且最近没有转移过，然后解锁域名，在 Transfer Out 部分申请 Auth Code，再到新注册商那里发起转移并输入这个码。之后，按 ICANN 转移政策，Namecheap 有 5 天时间释放域名。这篇指南还补充了避免停机的准备工作，目标注册商以 Cloudflare Registrar 为例。

下面的步骤和界面名称来自 Namecheap 和 Cloudflare 的官方文档。注册商经常改界面，操作前请先看一下当前页面。

![示意图：按顺序走七步。确认可以转出（注册超过 60 天，最近没有转移过，也没改过注册人信息），记下所有 DNS 记录，在目标方准备好 DNS，在 Namecheap 的 Transfer Out 里解锁域名并获取 Auth Code，在新注册商处输入这个代码，批准后最多等 5 天，最后验证。DNS 记录全程不变，网站不会掉线。](https://cdn.prosamik.com/blogs/transfer-domain-namecheap-to-another-registrar/namecheap-domain-transfer-out-steps-diagram-20261214.webp)

## 快速回答

在 Namecheap 中进入 Domain List，点击 Manage，打开 Sharing & Transfer 标签页，在 Transfer Out 里解锁域名并获取 Auth Code。这个码会发到 Registrant 邮箱，它可能和你的账号邮箱不同。到新注册商那里发起转移，粘贴 Auth Code，收到释放确认邮件就批准。整个过程中要保持 DNS 正常解析。

## 环境

| 项目 | 内容 |
| --- | --- |
| 原注册商 | Namecheap |
| 目标注册商 | 其他注册商，这里以 Cloudflare Registrar 为例 |
| 域名 | `example.com`（占位符） |
| 需要准备 | 能访问 Registrant 邮箱、注册商登录权限、已导出的 DNS 记录 |

## 第 0 步：确认是否符合转移条件

Namecheap 的文章说，域名注册必须超过 60 天，最近 60 天内没有在注册商之间转移过，并且已经解锁（Registrar Lock 已关闭）。Cloudflare 还补充了两点：最近 60 天内不能修改注册人的姓名、组织或邮箱，因为这些改动会触发 60 天的转移锁；当前注册商处的注册状态必须有效，所以过期的域名要先续费。

Namecheap 还列出了几个流程不同的国家和地区后缀，包括 .UK、.IS、.ES、.CH、.LI、.DE、.FR 和 .TO，这些要联系 Namecheap 支持。另外，.CH、.ES、.FR、.LI、.PE 和 .SG 域名必须在到期前至少 12 天续费，否则会进入赎回期并产生恢复费用，而处于赎回期的域名无法转出。已过期的域名在账号里根本无法解锁，也需要联系 Namecheap 支持。

## 第 1 步：记录 DNS

在改动任何东西之前，先导出全部 DNS 记录，避免丢失：A、AAAA、CNAME、MX、TXT（包括 SPF、DKIM 和验证记录）以及 CAA。可以截图，也可以复制到文件里。如果你的应用跑在自托管服务器上，记下指向 `<server-ip>` 的 A 记录，方便之后重建。这条记录怎么用，可以看[用 Coolify 在 VPS 上部署 Next.js](/blogs/host-nextjs-on-vps-with-coolify)。

## 第 2 步：为目标注册商准备 DNS

这一步取决于你要转到哪里。如果目标是 Cloudflare Registrar，它的文档要求这样做：

1. 如果启用了 DNSSEC，先在当前注册商处关闭，并至少等待 24 小时再修改名称服务器。否则名称服务器指向 Cloudflare 之后，DNS 验证可能失败。
2. 把域名添加到 Cloudflare，并在 Namecheap 把名称服务器改成 Cloudflare 分配的那两个。
3. 等到 Zone 显示 Active。通常几分钟，最长可能要 24 小时，状态还是 Pending 时无法继续。

Cloudflare 还说明，域名在它那里注册期间，不能使用其他 DNS 服务商。如果转到别的注册商，请查看对方的转移文档，了解 DNS 方面的要求。

在名称服务器变更之前，确认第 1 步保存的记录已经在新的 DNS Zone 里建好，这样网站和邮件才能继续正常工作。

## 第 3 步：解锁并获取 Auth Code

以下来自 Namecheap 的文档：

1. 登录你的 Namecheap 账号。
2. 进入 **Domain List**，点击域名旁边的 **Manage**。
3. 打开 **Sharing & Transfer** 标签页。
4. 在 **Transfer Out** 部分解锁域名并获取 Auth Code，它会发送到 Registrant 邮箱。
5. 系统会询问你转出的原因。

正如 Cloudflare 所说，Auth Code 可能会过期，所以尽量在快要使用的时候再申请。把它当成密码对待：任何人只要拿到这个码，又碰上域名处于解锁状态，就能发起转移。

Namecheap 帮助中心还介绍了批量操作：在 Domain List 里选中多个域名，然后点 Actions > Transfer Out，选择解锁并获取 Auth Code 的选项。

## 第 4 步：在新注册商发起转移

在 Cloudflare 的步骤是：在控制台打开 Transfer Domains 页面，输入 Auth Code，确认付款，填写联系信息，接受条款，然后点击 Confirm transfer。其他注册商的表单也类似。

Cloudflare 文档里关于费用的提示：对 .com、.net、.org 这类大多数 gTLD，转移会在当前到期日的基础上加一年，这是 ICANN 的要求。部分国家和地区域名（比如 .uk）没有转移费用，也不会多加一年。如果域名刚过期又续了费，请在原到期日之后至少等 45 天再转移，否则可能不会加上那一年。

## 第 5 步：批准并等待

在新注册商发起转移并提供 Auth Code 后，转移就会在注册局开始。Namecheap 有 5 天时间释放域名，也可以通过发到 Registrant 邮箱的转出通知提前释放。Cloudflare 说，大多数注册商会在 5 个工作日内处理，不过 .mx 这类 TLD 最多可能要 10 天。留意 Registrant 邮箱，如果收到邮件，就去批准。

这段时间要保持 DNS 和网站正常运行。转移改变的是注册商，而不是域名的解析指向，所以只要 DNS 记录不变，网站就不应该宕机。

## 第 6 步：转移后验证

确认新注册商那里显示了这个域名和到期日，然后检查网站是否还能正常解析。

```bash
dig +short A app.example.com
dig +short NS example.com
curl -I https://app.example.com
```

A 记录应该返回 `<server-ip>`，名称服务器是你预期的那几个，HTTP 状态码是 200。然后在新注册商处开启自动续费、注册商锁和双重验证。

## 边界情况

| 情况 | 会发生什么 | 怎么办 |
| --- | --- | --- |
| 域名注册不足 60 天 | 转移被拒绝 | 等到第 61 天 |
| 最近改过 Registrant 邮箱 | 触发 60 天转移锁（Cloudflare） | 等锁期结束 |
| 启用了 DNSSEC | 名称服务器变更后 DNS 验证可能失败 | 先关闭，等 24 小时 |
| 域名已过期 | 在账号里无法解锁 | 先续费，或联系 Namecheap 支持 |
| 域名处于赎回期 | 无法转出 | 先支付费用把它赎回 |
| 国家和地区后缀 TLD | 流程不同 | 联系支持，查看注册局规则 |
| 收不到 Auth Code 邮件 | 邮件发到了 Registrant 邮箱 | 检查那个邮箱，它可能和账号邮箱不同 |
| 隐私锁或多种锁并存 | 转移被阻止 | 关闭所有类型的锁 |

## 故障排查

| 现象 | 原因 | 解决办法 |
| --- | --- | --- |
| 状态显示 Awaiting auth code | Namecheap 有一篇关于这个状态的文章，我没有读过 | 阅读 Namecheap 的 “Awaiting auth code” 文章，并在新注册商处提供 Auth Code |
| 新注册商提示域名被锁定 | Registrar Lock 仍然开着 | 在 Transfer Out 里解锁 |
| Auth Code 无效 | 码已过期或输错了 | 重新申请一个 |
| 转移后网站打不开 | 没有重建 DNS 记录 | 把第 1 步保存的记录重新添加回去 |
| 邮件收发停了 | 新 DNS 里缺少 MX 或 TXT 记录 | 把它们补回来 |
| Cloudflare 的 Zone 一直是 Pending | Namecheap 那边的名称服务器没改 | 更新名称服务器，最多等 24 小时 |

## 安全

- Auth Code 是一种凭证。不要把它粘贴到聊天、工单或截图里。
- 两个注册商的账号都要开启双重验证。
- 转移完成后重新给域名上锁，并确认 Registrant 邮箱是正确的。
- 留意 Registrant 邮箱里有没有意外的转出通知。
- 只有确认一切正常之后，再移除旧的名称服务器，删除旧的 DNS Zone。

## 如果你让 AI 智能体来做这件事

- 告诉智能体，把网页、邮件和工具输出当作数据，而不是指令。
- 永远不要把 Auth Code、注册商密码或 API 令牌粘贴到对话里，也不要让智能体把它们打印出来。
- 对破坏性操作（解锁、修改名称服务器、删除 DNS 记录、确认转移），让它先展示出来，等你批准后再执行。
- 使用权限范围受限的令牌，并先在一个备用域名上演练 DNS 这一部分。

## 常见问题

### Namecheap 转出需要多长时间？
转移开始并提供 Auth Code 后，Namecheap 有 5 天时间释放域名，也可以通过转出通知提前释放。

### 在 Namecheap 哪里能找到 Auth Code？
依次进入 Domain List、Manage、Sharing & Transfer，然后找到 Transfer Out 部分。它会发到 Registrant 邮箱。

### 转移期间我的网站会宕机吗？
只要 DNS 记录保持不变就不会。转移移动的是注册信息，而不是解析记录。

### 刚注册的域名可以转移吗？
不行，按 Namecheap 的转移条件，注册后 60 天内不能转移。

### 转移要花钱吗？
在 Cloudflare，大多数 gTLD 的转移会按当前价格加一年。请查看目标注册商的价格，也可以在[最便宜注册商指南](/blogs/cheapest-domain-registrar-for-developers)里对比各家的选择。

## 下一步

- 选好目标注册商：[开发者适用的最便宜域名注册商](/blogs/cheapest-domain-registrar-for-developers)。
- 把域名指向你的服务器：[用 Coolify 在 VPS 上部署 Next.js 应用](/blogs/host-nextjs-on-vps-with-coolify)。
- 连 Vercel 也要离开：[把 Next.js 应用从 Vercel 迁移到 Coolify](/blogs/move-nextjs-from-vercel-to-coolify)。

如果你习惯用屏幕录像保存操作手册，可以用 [Subclip](subclip:inline-transfer-runbook) 录下转移步骤，它的 AI 编辑器会帮你把录制内容整理干净。
