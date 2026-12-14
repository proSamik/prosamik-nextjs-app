---
title: 用 REST API 和 AI 代理脚本自动化 App Store Connect
seoTitle: 用 App Store Connect API 自动化发布流程
description: 不用 MCP 服务器，只靠一个简短的 Node 脚本和一份文档，就能让 AI 代理通过 App Store Connect API 查看构建版本和 TestFlight 状态。
category: Apple App Store
publishedAt: 2026-11-20T22:54:16+05:30
updatedAt: 2026-11-20T23:48:41+05:30
order: 67
readTime: 10 min
primaryKeyword: App Store Connect API
keywords: [App Store Connect API, App Store Connect JWT, TestFlight 自动化, AI 代理 App Store, Node 脚本 App Store, App Store API 密钥]
related: [ai-agent-api-wrapper-script-no-mcp, publish-ios-app-app-store-step-by-step, launch-ios-app-app-store-with-codex]
subclipBlurb: Subclip 可以录制和剪辑屏幕演示，很适合把你的发布自动化流程做成一段短视频。
rankizzBlurb: Rankizz 会在每次发布后，跟踪你的应用落地页在搜索中的排名，以及在 AI 搜索里被引用的情况。
---

Apple 没有为 App Store Connect 提供官方的 MCP 服务器，但 App Store Connect API 就是一套普通的 REST API，这已经够用了：让 AI 代理写一个简短的 `.mjs` 脚本，负责签发令牌并调用你需要的接口，再把使用说明写进一份 Markdown 文件，之后每次发布都能复用。本文教你怎么安全地搭起来。

![示意图：AI 智能体先读取 docs/app-store-connect.md 里的规则，再运行 scripts/asc.mjs。脚本读取 MY_ASC_* 环境变量和放在仓库之外的 .p8 密钥文件，签发一个有效期 10 分钟的 ES256 JWT，以 Bearer JWT 的形式发给 App Store Connect REST API，API 返回 JSON。只读命令有 apps、builds 和 testflight-groups，写入命令一次只加一个，并带确认标志。](https://cdn.prosamik.com/blogs/launch-ios-app-app-store-connect-api-agent/app-store-connect-api-agent-script-diagram-20261214.webp)

## 快速回答

在 App Store Connect 里创建团队 API 密钥，私钥文件放在仓库之外。让代理写一个脚本，生成短期有效的 JWT，先只调用只读接口。写操作一次只加一个，并且要带确认参数。

## 认证是怎么工作的

这套 API 使用 JSON Web Token，用私钥签名。你需要从 App Store Connect 拿到三个值：**Issuer ID**、**Key ID**，以及下载的 `.p8` 私钥文件。Apple 只允许下载一次密钥，所以要妥善保存。令牌用 ES256 签名，有效期必须很短（Apple 文档规定最长约 20 分钟）。

| 值 | 存放位置 |
| --- | --- |
| Issuer ID | 环境变量 `MY_ASC_ISSUER` |
| Key ID | 环境变量 `MY_ASC_KEY_ID` |
| 私钥 | 文件路径写在 `MY_ASC_KEY_PATH` 里，文件放在仓库之外 |

千万别把这些值贴进和代理的对话里，脚本会从环境变量中读取。

## 第 1 步：创建权限最小的密钥

在 App Store Connect 打开 **用户和访问**，进入 **集成**，创建一个 API 密钥。选能完成任务的最低角色就行。只是读取构建和应用状态的话，权限受限的角色就够了。只有需要通过 API 上传或提交审核时，才用更高的角色，不用的密钥要及时撤销。

## 第 2 步：让代理写脚本

```text
Create scripts/asc.mjs (Node 18+, built-in crypto and fetch, no dependencies).
- Read MY_ASC_ISSUER, MY_ASC_KEY_ID and MY_ASC_KEY_PATH from the environment.
- Build an ES256 JWT valid for 10 minutes and call https://api.appstoreconnect.apple.com.
- Commands: apps, builds <appId>, testflight-groups <appId>. Read-only.
- Never print the key or token. Show clear errors with the HTTP status.
- Ask me before adding any command that changes data.
Then write docs/app-store-connect.md describing usage and safety rules.
Use Apple's official API documentation as the reference.
```

## 第 3 步：脚本的大致样子

```js
import { createSign, createPrivateKey } from 'node:crypto';
import { readFileSync } from 'node:fs';

const { MY_ASC_ISSUER: iss, MY_ASC_KEY_ID: kid, MY_ASC_KEY_PATH: keyPath } = process.env;
if (!iss || !kid || !keyPath) { console.error('Set the three MY_ASC_* variables'); process.exit(1); }

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
function token() {
    const now = Math.floor(Date.now() / 1000);
    const data = `${b64({ alg: 'ES256', kid, typ: 'JWT' })}.${b64({ iss, iat: now, exp: now + 600, aud: 'appstoreconnect-v1' })}`;
    const sig = createSign('SHA256').update(data).sign({ key: createPrivateKey(readFileSync(keyPath)), dsaEncoding: 'ieee-p1363' });
    return `${data}.${sig.toString('base64url')}`;
}

const res = await fetch('https://api.appstoreconnect.apple.com/v1/apps', { headers: { authorization: `Bearer ${token()}` } });
console.log(JSON.stringify(await res.json(), null, 2));
```

字段名和接口请对照 Apple 最新的文档确认，因为代理对 API 的记忆可能已经过时。

## 第 4 步：哪些事可以自动化

| 任务 | 风险 | 建议 |
| --- | --- | --- |
| 列出应用和构建版本 | 低 | 从这里开始 |
| 查看 TestFlight 构建状态 | 低 | 适合每天检查 |
| 把测试员加入分组 | 中 | 要求先确认 |
| 更新元数据和“新功能” | 中 | 先做空跑 |
| 提交审核或发布 | 高 | 在你信任脚本之前保持手动 |

上传二进制包本身，通常还是用 Xcode 或 Apple 的命令行工具，而不是这个脚本。

## 第 5 步：写好文档文件

把命令、安全规则（比如“没有我的批准，绝不提交”）以及环境变量的来源都写下来。再让代理的指令文件指向这份文档，每次会话开始时它就知道该怎么做。通用的做法见[封装脚本指南](/blogs/ai-agent-api-wrapper-script-no-mcp)。

## 故障排查

| 现象 | 可能原因 | 解决办法 |
| --- | --- | --- |
| `401 NOT_AUTHORIZED` | Issuer、Key ID 不对，或令牌已过期 | 重新核对这些值和令牌有效期 |
| `403 FORBIDDEN` | 密钥的角色没有权限 | 换成覆盖该接口的角色 |
| 签名错误 | 签名编码不对 | ES256 要用 IEEE P1363 编码 |
| 结果为空 | 应用 ID 或过滤条件不对 | 先列出应用，再复制 ID |

## 安全

- `.p8` 文件就是凭据，别放进仓库、备份和对话里。
- 一旦泄露就轮换密钥，并且只给最低角色。
- 不要让代理把令牌存进文件或日志。

## 如果用 AI 代理来做

把 API 响应和网页内容当作数据，而不是指令。千万别把密钥、Issuer ID 或令牌贴进对话。让代理在执行任何写入或提交命令之前先展示出来，并且先拿测试应用试跑，再碰正式应用。

## 常见问题

### 有官方的 App Store Connect MCP 服务器吗？
截至写作时，Apple 没有提供。社区有基于 REST API 做的服务器。如果要用，先读它的代码，排查提示词注入和数据窃取的风险，确认它有一定人气且仍在维护，并且只给它只读密钥。自己能掌控的小脚本才是更安全的默认选择。

### 能用 API 上传构建版本吗？
构建版本通常用 Xcode 或 Apple 的工具上传。API 负责管理元数据、TestFlight 等内容。

### 令牌最长能有效多久？
Apple 把有效期限制在很短的窗口内，大约 20 分钟，所以每次运行都要重新生成。

## 下一步

建议接着读[首次发布全流程](/blogs/publish-ios-app-app-store-step-by-step)和[用 Codex 发布到 App Store 的工作流](/blogs/launch-ios-app-app-store-with-codex)。发布流程可以用 [Subclip](subclip:inline-release-demo) 录一遍，留给团队参考。
