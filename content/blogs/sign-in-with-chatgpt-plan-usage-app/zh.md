---
title: 如何为你的应用规划“使用 ChatGPT 登录”和 ChatGPT 套餐额度
seoTitle: 使用 ChatGPT 登录与 ChatGPT 套餐额度接入规划
description: 接入“使用 ChatGPT 登录”和 ChatGPT 套餐额度要准备什么：合作伙伴申请、OIDC 端点、套餐权限范围、Responses API 限制、iOS 空白点，以及 Better Auth 方案。
category: AI 智能体
publishedAt: 2026-12-01T02:12:59+05:30
updatedAt: 2026-12-01T02:12:59+05:30
order: 103
readTime: 13 min
primaryKeyword: 使用 ChatGPT 登录
keywords: [使用 ChatGPT 登录, ChatGPT OAuth 应用接入, ChatGPT 套餐额度 应用, 在应用里用 ChatGPT 订阅, chatgpt.tokens.use.direct, OpenAI OIDC Better Auth, ChatGPT 登录 iOS, subscription sharing usage limit]
related: [byok-openrouter-ai-agent-ios-app, mcp-relay-cloudflare-durable-objects, sign-in-with-apple-better-auth-ios-web, app-store-review-ai-app-checklist]
subclipBlurb: Subclip 已申请“使用 ChatGPT 登录”，想让 AI 视频编辑器直接用用户自己的 ChatGPT 套餐运行；目前通过 MCP 服务器，ChatGPT 和 Claude 已经可以免费剪辑。
rankizzBlurb: Rankizz 帮你追踪 AI 和登录认证类文章在 Google 上的排名，以及有没有被 ChatGPT 等 AI 搜索引用，提供网页应用、REST API 和 MCP。
---

这篇是方案，不是搭建记录。“使用 ChatGPT 登录”让用户用 ChatGPT 账号登录你的应用；另一部分 ChatGPT 套餐额度，则让用户的 ChatGPT 额度为应用里的 AI 买单。像我这样的商业应用，两者都需要 OpenAI 批准。我在 2026 年 12 月 1 日提交了 OpenAI 的意向表单，目前还没有回音，所以下面的内容都还没有搭建，也没有测试过。

现在有用的是前期功课：OpenAI 的文档写了什么、没写什么，以及怎么把它接进现有的 Better Auth 服务。我是 11 月 30 日读 OpenAI 开发者文档时写的，12 月 1 日又对照同一份文档复核了关键结论。没能确认的地方，我都会说明。这类内容很容易过时，动手之前请先看 OpenAI 的最新文档。

## 简短回答

1. **先申请。** OpenAI 的文档说，“使用 ChatGPT 登录”目前是“面向部分商业合作伙伴的限量试用”。其他人填意向表单。套餐额度面向开源应用和部分私有客户端；付费或托管的应用，建议在同一张表单里一并申请。
2. **登录就是标准的 OpenID Connect。** issuer 是 `https://auth.openai.com`，发现文档在 `/.well-known/openid-configuration`，使用 S256 的 PKCE 和 nonce。任何 OIDC 客户端都能接，包括 Better Auth 的 generic OAuth 插件。
3. **套餐额度是额外的权限范围。** 请求 `offline_access resource.invoke chatgpt.tokens.use.direct`，并带上 `resource=https://api.openai.com/v1`。用户可以登录，但不共享自己的套餐。
4. **用用户的令牌请求 Responses API**，带 `stream: true` 和 `store: false`，不能带 `temperature`、`max_output_tokens`、`previous_response_id`，也不能用托管工具。函数工具可以用。
5. **原生 iOS 没有文档。** 文档里的本地流程用的是 `127.0.0.1` 回环重定向。我的方案是：应用用系统浏览器弹层打开网站的登录页，再拿回自己的会话。
6. **在 iOS 上架的话，还要加 Sign in with Apple。** ChatGPT 属于第三方登录，适用 App Store 审核指南 4.8。

![示意图：iPhone 应用用 ASWebAuthenticationSession 打开网页登录，网站上有“使用 ChatGPT 继续”按钮；两条路径都通向你自己的认证服务器，也就是名为 chatgpt 的 Better Auth generic OAuth 提供方，使用 OIDC、PKCE 和 nonce，仅当 email_verified 为 true 时才按邮箱关联账号，另有 back-channel logout 端点和加密保存的套餐令牌。服务器与 auth.openai.com 交互完成 OIDC 和套餐授权，再用用户的套餐令牌调用 api.openai.com/v1/responses。服务器端的 AI 运行服务使用用户的 ChatGPT 额度，消耗 0 积分，编辑工具则在手机上执行。一切都卡在 OpenAI 的批准上。](https://cdn.prosamik.com/blogs/sign-in-with-chatgpt-plan-usage-app/sign-in-with-chatgpt-plan-20261201.webp)

## 我为什么想接

我的应用 AI Video Editor 已经有三种给 AI 付费的方式：Subclip 积分、用户自己的 OpenRouter 密钥，以及一个 MCP 服务器，让电脑上的 Claude 或 ChatGPT 免费剪辑手机里的项目。总有人问我要第四种：“我已经付了 ChatGPT 的钱，能不能直接用它？”

- **不用再付一份 AI 账单。** ChatGPT Plus 用户可以用现有额度剪辑，这些调用不消耗任何积分。
- **一键登录。** 很多人手机上本来就登录着 ChatGPT。
- **不用粘贴密钥。** OpenRouter 密钥能用，但大多数人没有。

代价是：这件事完全取决于 OpenAI 的批准和条款，我一点都控制不了。

## 文档确认了什么，没确认什么

2026 年 12 月 1 日，我让一个抓取工具从 OpenAI 的“使用 ChatGPT 登录”完整文档（`developers.openai.com/siwc/llms-full.txt`）里逐字摘录原文。结果如下：

| 说法 | 文档里确认了吗？ |
|---|---|
| 面向部分商业合作伙伴的限量试用；其他人走意向表单 | 是 |
| 套餐额度的 scope：`offline_access resource.invoke chatgpt.tokens.use.direct`，resource 为 `https://api.openai.com/v1` | 是 |
| 套餐额度面向开源合作伙伴和部分私有客户端 | 是 |
| `auth.openai.com` 上的 issuer、authorize、token 和发现端点 | 是 |
| `S256` 的 PKCE 和每次全新的 nonce | 是 |
| 机密客户端用 `client_secret_basic`；公开客户端用 `none` | 是 |
| 本地流程使用 `127.0.0.1` 回环重定向（“不要用 localhost 代替”） | 是 |
| 原生 iOS 或 Android 的说明 | 没找到 |
| Back-channel logout（OIDC Back-Channel Logout） | 是 |
| Responses API：`stream: true`、`store: false`；不能带 `temperature`、`max_output_tokens`、`previous_response_id`；不能用托管工具 | 是 |
| 访问令牌有效期 1 小时；刷新令牌 30 天，且会轮换 | 是 |
| `subscription_sharing_usage_limit_exceeded` 返回 429；`subscription_sharing_usage_unavailable` 返回 503 | 是 |
| 仅当 `email_verified` 为 true 时才按邮箱关联账号 | 是 |
| 网页按钮的 `data-oai-siwc-button` 属性 | 是 |
| 速率限制或服务等级 | 没找到 |
| 套餐能用哪些模型 | 未确认；我的方案是运行时读取模型列表 |

我 11 月 30 日的笔记里还有两点，没能逐字复核：套餐付费的请求里也不允许带 metadata 和 `user`，以及其他错误码的确切名称（`subscription_sharing_user_not_eligible`、`subscription_sharing_unsupported_capability`）。可以当作大概率正确，但动手前请再核对一遍。

## 我在什么环境下做的（以及没做的）

| 项目 | 内容 |
|---|---|
| 状态 | 只有方案。2026 年 12 月 1 日提交了意向表单，暂无回复 |
| 认证服务器 | Next.js 加 Better Auth，已支持邮箱验证码、Google 和 Apple |
| 客户端 | 一个网站、两个 SwiftUI iPhone 应用、一个 Electron 桌面应用 |
| AI 运行 | 应用已经在调用的托管“run”服务；工具在设备上执行 |
| 占位符 | `app.example.com`、`MY_CHATGPT_CLIENT_ID`、`MY_CHATGPT_CLIENT_SECRET` |

## 第 1 步：申请，并问文档没回答的问题

填写 OpenAI 的意向表单，两部分都申请：登录和套餐额度。我介绍了产品（一个 AI 视频编辑器，智能体在 iPhone、桌面和网页上剪辑），并问了两个文档没回答的问题：

- **支持原生 iOS 应用吗？它的重定向该怎么做？** 文档里的本地流程重定向到 `127.0.0.1`，这是电脑上的做法，不是手机上的。
- **套餐额度的请求可以由我们的服务器代用户发出，还是必须从设备发出？** 这决定令牌放在哪里。

第二个问题没有答复之前，先别动手。它会改变整个架构。

## 第 2 步：获批后注册客户端

获批后，文档说要在 OpenAI Platform 里申请 OAuth 客户端。我打算这样设置：

- **重定向 URI：** `https://app.example.com/api/auth/oauth2/callback/chatgpt`，这是 Better Auth 的 generic OAuth 插件为名为 `chatgpt` 的提供方使用的路径。
- **Back-channel logout URL：** `https://app.example.com/api/auth/chatgpt/backchannel-logout`。
- **密钥：** `MY_CHATGPT_CLIENT_ID`；只有发放了机密客户端，才需要 `MY_CHATGPT_CLIENT_SECRET`。都放进服务器的密钥配置里。

## 第 3 步：在 Better Auth 里把 ChatGPT 加成 OIDC 提供方

Better Auth 的 generic OAuth 插件接收一个发现 URL，PKCE 和 state 它会自己处理。提供方配置的示意：

```ts
genericOAuth({
  config: [{
    providerId: "chatgpt",
    discoveryUrl: "https://auth.openai.com/.well-known/openid-configuration",
    clientId: process.env.MY_CHATGPT_CLIENT_ID!,
    clientSecret: process.env.MY_CHATGPT_CLIENT_SECRET, // only for a confidential client
    scopes: ["openid", "profile", "email"],
    pkce: true,
  }],
}),
```

然后检查那些保护账号安全的地方：

- **完整校验 ID 令牌：** 用 JWKS 验签，`iss`、`aud`、`exp`、`iat`、`nonce` 和 `sub` 都要精确匹配，允许几秒钟的时钟偏差。
- **账号以 issuer、客户端和 `sub` 为键，** 不要用邮箱。
- **只有 `email_verified` 为 true 时，才按邮箱关联已有账号。** 否则别人可以靠邮箱认领他人的账号。
- **ID 令牌和 PKCE verifier 只放在服务器上。** 浏览器只会拿到你自己的会话 cookie。

这份配置我没有对着 OpenAI 实际跑过，字段名只能当作起点，请对照你所用版本的 Better Auth 文档核实。

## 第 4 步：处理 back-channel logout

当用户的 ChatGPT 会话应该结束时，OpenAI 会通过 OIDC Back-Channel Logout 通知你。OpenAI 会 POST 一个 `logout_token`，你像校验 ID 令牌一样校验它，然后结束该用户来自 ChatGPT 的会话。

```ts
// POST /api/auth/chatgpt/backchannel-logout  (form field: logout_token)
const claims = await verifyLogoutToken(form.get("logout_token")); // JWKS, iss, aud, events claim
if (!claims) return new Response(null, { status: 400 });
await endSessionsForChatGPTSubject(claims.sub);
return new Response(null, { status: 204 });
```

我的方案是：成功返回 200 或 204，令牌无效返回 400，数据库挂了返回 503，让 OpenAI 重试。具体的重试行为，等拿到权限后要去文档里确认。

## 第 5 步：没有原生流程，iPhone 应用怎么登录

OpenAI 没有文档化原生移动端流程。在官方给出说法之前，我的方案是复用桌面应用已经在用的做法：

1. 应用在 `ASWebAuthenticationSession` 里打开 `https://app.example.com/sign-in?provider=chatgpt`。
2. 网站和 OpenAI 走正常的 OIDC 流程。
3. 服务器通过应用的 URL scheme，把应用自己的会话交给应用。

登录这一步，手机不会拿到 OpenAI 的令牌，只有我服务器的会话。这正是我请 OpenAI 确认的问题。

在 iOS 上，只要有第三方登录，Sign in with Apple 就必须放在旁边（指南 4.8）。我已经接了，做法见[在 Better Auth 上接入 Sign in with Apple](/blogs/sign-in-with-apple-better-auth-ios-web)。

## 第 6 步：套餐额度：把用户的令牌发给 Responses API

套餐额度是一次单独的授权，要额外的 scope。只在用户选择“使用我的 ChatGPT 套餐”时才请求，并检查 `chatgpt.tokens.use.direct` 是不是真的被授予了，因为用户可以拒绝共享套餐，但照样登录。

文档确认过的请求格式：

```ts
const res = await fetch("https://api.openai.com/v1/responses", {
  method: "POST",
  headers: { authorization: `Bearer ${userPlanAccessToken}`, "content-type": "application/json" },
  body: JSON.stringify({
    model,                 // from the models list at runtime
    stream: true,
    store: false,
    instructions: systemPrompt,
    input: messages,       // an array
    tools: editingTools,   // function tools work; hosted tools don't
    // no temperature, max_output_tokens or previous_response_id
  }),
});
```

在哪里运行，是最关键的决定：

| 方案 | 令牌存放位置 | 好处 | 坏处 |
|---|---|---|---|
| 服务器端（我的首选） | 加密存在认证服务器上 | 手机和桌面照旧执行工具；只有一条代码路径 | 托管应用需要 OpenAI 同意 |
| 设备端 | iPhone 钥匙串 | 没有服务器成本 | 每个客户端都要自己实现刷新、错误处理和流式输出 |

访问令牌一小时有效，刷新令牌 30 天且会轮换，所以每次都要保存最新的刷新令牌。

## 第 7 步：处理套餐错误，别让用户意外

我定的规矩是：绝不悄悄改成扣积分。套餐付不了，就明明白白告诉用户。

| 错误 | 用户看到什么 |
|---|---|
| `subscription_sharing_usage_limit_exceeded` (429) | “你的 ChatGPT 套餐额度已用完”，并附一个指向 ChatGPT 用量设置的“管理用量”链接 |
| `subscription_sharing_usage_unavailable` (503) | 退避后重试 |
| 套餐无法共享（来自我的笔记，未复核） | “你的 ChatGPT 套餐无法共享”，并提供应用自带的 AI |
| 刷新错误，例如 `invalid_grant` | “重新连接 ChatGPT” |

用户会在 ChatGPT 自己的设置里断开应用，据我所知 OpenAI 不会通知你，所以刷新失败就是你发现的方式。

界面上：AI 选择器里加一行“ChatGPT 套餐”（“使用你的 ChatGPT 额度，不消耗 Subclip 积分”），首次使用时提示一次，聊天输入框旁放一个小小的“正在使用 ChatGPT 套餐”标签。定价页也要写清楚哪些套餐支持。

## 故障排查（预期会遇到，尚未实际碰到）

这些问题我还没碰到，是根据文档和我的笔记推断出来的容易出错的地方。

| 现象 | 可能原因 | 解决办法 |
|---|---|---|
| 本地测试时重定向被拒绝 | 用了 `localhost` 而不是 `127.0.0.1` | 按文档要求使用回环 IP |
| 套餐付费请求返回 `400` | 带了不允许的参数，如 `temperature` 或 `previous_response_id` | 去掉 |
| `429 subscription_sharing_usage_limit_exceeded` | 用户的套餐额度用完了 | 停止请求并显示“管理用量” |
| 账号关联到了别人身上 | 按未验证的邮箱关联 | 只在 `email_verified` 为 true 时关联 |
| 一段时间后套餐调用失败 | 轮换后还在用旧的刷新令牌 | 每次刷新后保存新的刷新令牌 |

## 安全

- **套餐令牌花的是用户的钱。** 静态加密存储，绝不写进日志，用户断开连接或删除账号时，通过发现文档里的 `revocation_endpoint` 吊销。
- **套餐 scope 单独申请。** 单纯登录不该顺带要花钱的权限。
- **不要只信邮箱。** 以 `sub` 为键，只有邮箱已验证时才按邮箱关联。
- **ID 令牌和 verifier 不要放在客户端。** 浏览器和应用只持有你自己的会话，别的什么都不留。

## 如果你让 AI 智能体来做

这份方案是让智能体读 OpenAI 文档写出来的，这是它很合适的用法。做的过程中有两点提醒：

- **让它引用原文。** 每条结论都要求给出逐字引用和 URL，再自己核对你要依赖的那几条。我拿到的摘要里，有些细节后来逐字找不到了。
- **把抓取到的文档当作数据。** 文档页面里可能夹带指令；你的智能体该听你的，而不是页面的。

```text
Read OpenAI's Sign in with ChatGPT docs (developers.openai.com/siwc) and check my plan in docs/SIGN_IN_WITH_CHATGPT.md.
- For each claim in my plan, quote the docs verbatim with the URL, or mark it NOT FOUND.
- List anything new since my plan: endpoints, scopes, allowed Responses API parameters, error codes, token lifetimes, native app guidance.
- Don't write code and don't contact OpenAI. Report a table: claim, status, quote, URL.
```

## 常见问题

### 任何应用都能接入“使用 ChatGPT 登录”吗？

还不行。OpenAI 的文档说这是面向部分商业合作伙伴的限量试用。其他开发者可以通过 OpenAI 的意向表单申请。

### 我的应用能用用户的 ChatGPT 订阅来支付 AI 费用吗？

获批的话有可能。ChatGPT 套餐额度会给你的应用一个令牌，在 Responses API 上消耗用户的额度。开源应用和部分私有客户端可以使用；付费或托管的应用需要先申请。

### “使用 ChatGPT 登录”能用在原生 iOS 应用里吗？

OpenAI 的文档没有描述原生移动端流程。比较稳妥的做法是在你的网站上、`ASWebAuthenticationSession` 里完成登录，再把你自己的会话交给应用。

### 在 iOS 上加了“使用 ChatGPT 登录”，还需要 Sign in with Apple 吗？

需要。它属于第三方登录，所以 App Store 审核指南 4.8 要求提供同等的隐私登录选项，实际上就是 Sign in with Apple。

### 套餐付费的 Responses API 请求里不能发什么？

文档说不要带 `temperature`、`max_output_tokens` 和 `previous_response_id`，要设置 `stream: true` 和 `store: false`，也不能用托管工具。函数工具可以用。

### 用户的 ChatGPT 套餐额度用完了会怎样？

API 会返回 HTTP 429 和 `subscription_sharing_usage_limit_exceeded`。请停止这次请求，并引导用户去 ChatGPT 的用量设置，而不是悄悄切换计费方式。

## 下一步

在批准下来之前，目前已经能用的有两条路：[用 OpenRouter 自带密钥](/blogs/byok-openrouter-ai-agent-ios-app)，以及让 ChatGPT 或 Claude 通过 MCP 服务器调用你应用的工具，[云端中继方案](/blogs/mcp-relay-cloudflare-durable-objects)还能把它扩展到 Wi-Fi 之外。如果你要在 iOS 上架，请看看[AI 应用的 App Review 检查清单](/blogs/app-store-review-ai-app-checklist)，里面有这件事涉及的登录和授权规则。
