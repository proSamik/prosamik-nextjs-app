---
title: AI 应用如何通过 App Store 审核（用户同意、账号删除、通过 Apple 登录与中国大陆）
seoTitle: AI 应用如何通过 App Store 审核：提交前清单
description: iOS AI 应用提交前自查清单：AI 数据授权（5.1.2(i)）、带 Apple 撤销的账号删除、4.8 登录规则、中国 ICP 备案，以及给审核员的备注怎么写。
category: Apple App Store
publishedAt: 2026-12-01T02:10:14+05:30
updatedAt: 2026-12-01T05:50:55+05:30
order: 102
readTime: 15 min
primaryKeyword: app store 审核指南 ai 应用
keywords: [app store 审核 ai 应用, app store ai 授权 5.1.2, 第三方 ai 用户同意 ios, ios 账号删除 要求, 通过 apple 登录 必须 google 4.8, app store 中国 icp 备案, app store aigc 声明, app 审核备注 演示账号, 隐私清单 ai 应用]
related: [sign-in-with-apple-better-auth-ios-web, byok-openrouter-ai-agent-ios-app, email-otp-sign-in-ios-app-better-auth, publish-ios-app-app-store-step-by-step]
subclipBlurb: Subclip 的 AI 视频编辑器在把画面或提示词发给 AI 服务商之前，一定会先征得同意，不登录也能在手机上直接导出。
rankizzBlurb: Rankizz 可以追踪你的 App Store 和 AI 应用指南在 Google 上的排名，以及有没有被 AI 搜索引用，提供网页应用、REST API 和 MCP。
---

AI 应用走的是和其他应用一样的 App 审核，只是多了几条对 AI 应用特别严的规则：个人数据发给第三方 AI 之前要明确同意，要能在应用内删除账号，Google 登录旁边要有同等的隐私登录方式，还得让审核员真正登录进去。这篇是我给自己的 iPhone 应用 AI Video Editor 做的清单，每一条都写了对应的条款、Apple 会查什么，以及我是怎么做的。

## 快速回答

1. **5.1.2(i)：** 第一次发起 AI 请求之前，弹出一个界面，说清数据发到哪里（服务商和它背后的 AI 公司）、发什么（提示词、带人像的画面、项目数据）。按服务商分别保存用户的选择，并允许随时撤销。
2. **5.1.1(v)：** 只要用户能创建账号，就必须能在应用内删除账号。如果提供了通过 Apple 登录，删除时要撤销用户的 Apple 令牌。
3. **4.8：** 加了 Google（或任何第三方登录），就必须同时提供一个同等的隐私登录方式。实际上就是通过 Apple 登录。
4. **5.1.1：** 不需要账号的功能，不要强制登录。我的导出是在手机上渲染的，所以不登录也能用。
5. **2.1：** 给审核员一个能用的登录凭据。只能用验证码登录的话，要给审核员一个能用的验证码。
6. **中国大陆：** 没有 ICP 备案和中国的 AI 备案，就先不上架中国大陆。App Store Connect 现在还会要求提交 AIGC 声明和安全评估。
7. **隐私：** 随应用提交与实际收集内容一致的隐私清单，App Store Connect 里的“App 隐私”也要照实填写。

![示意图：八个用颜色标注状态的方框。已完成：5.1.2(i) AI 数据授权页、排除中国大陆、商店信息基础项（年龄分级 13+、内容版权、副标题、隐私政策网址）。已做好但未上线：带邮箱验证码和 Apple 撤销的 5.1.1(v) 账号删除、与 Google 并列的 4.8 通过 Apple 登录、App 审核用的登录验证码、App 隐私答案仍待填写的隐私清单。待办：支持网址、截图和首个构建版本的上传。](https://cdn.prosamik.com/blogs/app-store-review-ai-app-checklist/app-review-checklist-20261201.webp)

## 为什么 AI 应用需要单独的清单

发布前，我先让 Agent 对照应用读了一遍 Apple 的 App 审核指南（它读到的版本日期是 2026 年 10 月 16 日），然后才去做其他发布准备。结果按风险从高到低排序，排第一的出乎我的意料：不是支付，也不是隐私标签，而是第三方 AI 的授权同意。

- **数据天然就是个人数据。** 视频编辑器会把画面发给模型，而画面里有人脸。
- **服务商不止一个。** 我的应用可以用自己托管的 AI、用户自己的 OpenRouter 密钥，或者电脑上的 Claude 或 ChatGPT。每一个都是不同的去向。
- **登录方式的决定会连锁反应。** 加了 Google，就得加通过 Apple 登录，接着又得在删除账号时撤销令牌。

## 我的测试环境

| 项目 | 内容 |
|---|---|
| 应用 | AI Video Editor，SwiftUI，iPhone 和 iPad，1.0 版本，状态为“准备提交” |
| 服务端 | Next.js 加 Better Auth，部署在 Coolify 上（与网站共用） |
| AI 通道 | 托管的 Subclip AI、通过 OpenRouter 的用户自有密钥、给电脑上 Claude 或 ChatGPT 用的设备端 MCP 服务器 |
| App Store Connect 设置 | 大部分通过 API 和一个小 Node 脚本完成，应用记录本身在浏览器里创建 |
| 读过的指南 | App 审核指南，版本日期 2026 年 10 月 16 日 |

## 第 1 步：数据发给第三方 AI 之前先征得同意（5.1.2(i)）

指南 5.1.2(i) 要求你“清楚披露个人数据会在哪里与第三方共享，包括第三方 AI，并在此之前获得明确许可”。Agent 把它评为我这个应用风险最高的一项，所以我最先做了它。

授权页会在用户第一次向某个服务商发送提示词时出现。它会说明数据发往哪里，并逐项列出具体内容：

- 你的请求（提示词或语音指令）
- 视频中的静态画面，包括画面里出现的人
- 项目的文字、时间轴和图层设置

```swift
Text("Send this to \(provider.title)?")
Text("To edit your video, AI Video Editor shares this with \(destination):")
// three items: prompt, frames with people in them, project data
PrimaryButton(title: "Allow and continue") {
    settings.aiConsent.insert(provider.rawValue)   // stored per provider, revocable in Settings
    if let p = app.pendingPrompt { app.askAI(p) }   // the prompt that triggered the sheet runs now
}
Button("Don't allow") { app.pendingPrompt = nil; dismiss() }
```

几个要注意的细节：

- **按服务商分别授权，而不是整个应用授权一次。** 允许托管 AI，不等于允许用户自己的 OpenRouter 密钥。每个去向都是单独的许可。
- **写清真实的去向。** 对于用户自带密钥的服务商，页面会说明数据会发到用户在该服务商的自有账号，以及用户在那里选择的模型公司（例如 Anthropic、OpenAI 或 Google），并适用它们各自的条款。
- **“不允许”要是真的选项。** 提示词会被丢弃，什么都不会发出去。
- **可以在设置里撤销。** 撤销授权后，下次会再次弹出这个页面。

我还在引导页加了一个“分享使用数据”的开关，用于分析统计，和 AI 授权是分开的。AI 通道的工作方式见[BYOK OpenRouter 那篇文章](/blogs/byok-openrouter-ai-agent-ios-app)。

状态：已做好，并且在我的测试手机上跑通。还没有送审。

## 第 2 步：让用户能在应用内删除账号（5.1.1(v)）

5.1.1(v) 很简短：只要应用支持创建账号，就必须同时提供应用内的账号删除功能。只放一个跳转到网页表单的链接是不够的。

我的删除流程在**设置，删除账号**里。我选择让用户输入验证码，而不是点一下就删，这样就不会有人误删账号，也不会有人拿着解锁的手机把账号删了：

1. 弹窗会说明哪些内容会被删除，并提供**给我发验证码**按钮。
2. 服务端发送一个 6 位验证码到邮箱，10 分钟内有效，最多可以输错 5 次。
3. 输入验证码后账号即被删除。随后服务端发出常规的“账号已删除”邮件，并把这个人从邮件列表中移除。

Apple 这部分：如果提供了通过 Apple 登录，删除时还应该撤销用户的 Apple 令牌。你只能撤销自己保存过的令牌，所以应用在登录后会马上把 Apple 的一次性授权码发给服务端，服务端用它换到刷新令牌，删除钩子再去调用 Apple 的撤销接口。完整代码在[通过 Apple 登录那篇文章的第 9 步](/blogs/sign-in-with-apple-better-auth-ios-web)。

状态：应用和服务端都已做好。服务端部分还没部署，而且因为测试手机没登录，我没法把删除页面完整测一遍。

## 第 3 步：加了 Google，就要加通过 Apple 登录（4.8）

指南 4.8 规定，使用第三方或社交账号登录的应用，还必须提供一个同等的登录方式：只收集姓名和邮箱，允许用户隐藏邮箱，并且未经同意不为广告收集用户行为。通过 Apple 登录三条都满足，所以通常的答案就是它。

我的应用一开始只有邮箱验证码，这不会触发 4.8（自有账号体系属于例外）。可我一想加 Google，答案就变成了“Google 和 Apple 一起上，或者都不上”。现在应用依次显示 Google、Apple，然后是邮箱验证码。两者的设置见 [iOS 上的 Google 登录](/blogs/google-sign-in-ios-better-auth)和[通过 Apple 登录](/blogs/sign-in-with-apple-better-auth-ios-web)。

还有一种情况值得提前规划：我已经申请了 OpenAI 的 Sign in with ChatGPT。它同样是第三方登录，所以也得和 Apple 登录并列。方案见[如何规划 Sign in with ChatGPT](/blogs/sign-in-with-chatgpt-plan-usage-app)。

状态：两个 iPhone 应用和网站都已做好。网站流程在开发环境测过，iPhone 流程还没有对着已部署的服务端测试。

## 第 4 步：用不到账号的功能，别让人登录（5.1.1）

5.1.1 说，如果应用没有重要的账号类功能，就应该允许用户不登录直接使用，而且除非与核心功能相关，否则不能强制要求提供个人信息。

Agent 在这里指出了一个风险：我的设计稿把导出放在了登录后面。导出是在手机上渲染的，不碰任何服务端，所以根本没有必要用账号来限制。现在它对所有人开放：

```swift
/// Export renders on this iPhone, so it never needs an account.
var canExport: Bool { true }
```

只有账号本身就是功能的地方才要求登录：AI 额度、通行证和云端导出。审核备注第一行就写明了这点：“The editor, captions and templates work without an account.”

## 第 5 步：给审核员一个登录的办法（2.1）

指南 2.1 要求，如果应用有登录，就要提供演示账号信息，并在审核期间保持后端正常运行。邮箱验证码登录没有密码可给。

我曾经因为固定验证码被拒过一次，后来定下的做法是：为一个审核专用邮箱由管理员设置一个 6 位验证码，存在服务端，邮件照常发送，仍然保留“最多输错 3 次”的限制，而且这个账号里没有任何值钱的东西。完整的来龙去脉和代码见[如何用 Better Auth 实现邮箱验证码登录](/blogs/email-otp-sign-in-ios-app-better-auth)。

我的审核备注大致是这样的格式：

```text
The editor, captions and templates work without an account. Sign-in is only needed for AI features and buying passes.

Sign in has no password. It uses a 6-digit email code:
1. Open Settings and tap Sign in (any AI feature also asks you to sign in).
2. Enter <review-email> and tap Continue with email.
3. Enter the code from the Sign-in information above.

Passes are one-time purchases that add AI credits for that period. They are not subscriptions.
Account deletion: Settings > Delete account emails a 6-digit code to confirm.
```

通过 API 设置时有两点实际经验：更新 App 审核详情的接口要求联系人姓名和邮箱与备注放在同一个请求里；备注里写的必须和应用里真实的按钮文字一致。我的第一版草稿写的是“Send code”，而按钮实际叫“Continue with email”。

状态：备注已保存在 App Store Connect。审核验证码已做好，但要等服务端部署，“需要登录”相关字段等部署后再填。

## 第 6 步：没法备案，就先别上架中国大陆

没有 ICP 备案号，Apple 不会把新应用上架到中国大陆，而备案只能通过中国境内的主体，并配有在中国注册的域名和服务器。AI 应用的要求还更多：App Store Connect 给我显示了两个新横幅，提示中国大陆分发需要提交 AIGC 服务声明和安全评估。

![App Store Connect 的横幅提示：中国大陆分发需要提交 AIGC 服务声明和安全评估，现有应用须在 2027 年 1 月 31 日前完成，新应用需立即提交。](https://cdn.prosamik.com/blogs/app-store-review-ai-app-checklist/china-aigc-security-banners-20261201.webp)

我把中国大陆从应用的可销售地区和所有 App 内购买项目中都排除了，剩下 174 个国家和地区。不上架，这些备案就都不适用。以后真有必要在那边销售，我再回头考虑。

状态：已在 App Store Connect 中完成。

## 第 7 步：如实填写商店信息的各项问题

这些问题不太引人注意，但每一项审核员都会看：

| 问题 | 我的回答 | 原因 |
|---|---|---|
| 年龄分级 | 13+（旧版字段里显示为 12+） | AI 编辑生成的内容，用户无法完全掌控 |
| 内容版权 | 是，使用了第三方内容，并且我有相应权利 | 应用会加载模板和字体，并返回 AI 生成的内容 |
| 类别 | 摄影与录像 | 它是视频编辑器 |
| 隐私政策网址 | 网站的隐私页面 | 唯一能打开的法律页面 |
| 支持网址 | 还没做 | `/support` 和 `/terms` 返回 404 |
| 标签与标识网址 | 留空 | 可选项，针对需要实体标识的产品 |

![App Store Connect 的“内容版权”对话框，选中了“是，它包含、显示或访问第三方内容，并且我拥有必要的权利”，下方的年龄分级卡片显示 172 个国家或地区为 13+。](https://cdn.prosamik.com/blogs/app-store-review-ai-app-checklist/content-rights-dialog-20261201.webp)

## 第 8 步：让隐私清单和“App 隐私”的答案保持一致

应用附带一份 `PrivacyInfo.xcprivacy`，声明不做跟踪，并列出收集了什么、用来做什么：邮箱地址和用户 ID（用于应用功能、分析），产品交互（用于分析），购买记录（用于应用功能），照片或视频以及其他用户内容（用于应用功能，因为画面会在用户同意后发给 AI）。每一条权限使用说明都写清了用途，比如“Import videos and photos into your projects.”

App Store Connect 里的“App 隐私”问卷也必须回答得一致。这一部分还在我的待办上。

## 尚未解决的风险

Agent 的审查指出了几件属于“决策”而不是“代码”的事。我把它们列出来，因为这些都可能导致被拒：

| 风险 | 条款 | 我的现状 |
|---|---|---|
| AI 额度只有 7、15 或 30 天有效期的通行证 | 3.1.1 规定购买的额度“不得过期” | 未解决。我另一个应用卖的是同样形式的通行证，已经过审，但这不是保证 |
| 展示 Claude、OpenAI 或 Gemini 的标志 | 5.2.1（他人商标） | 未解决：用官方品牌素材，或者只写名称 |
| 举报问题的渠道，以及 AI 内容的公开联系方式 | 1.2 | 未解决：加一个“报告问题”入口和支持邮箱 |
| 构建版本里用真实购买而不是模拟购买 | 2.1 | 调试版用 RevenueCat 的测试商店，发布版用 StoreKit |

## 故障排查

| 现象 | 原因 | 解决办法 |
|---|---|---|
| 更新 App 审核详情时返回 `409`，提示 “You must provide a value for the attribute 'contactFirstName'” | 接口要求备注和联系人姓名、邮箱一起提交 | 在同一个请求里带上联系人的名、姓、邮箱和电话 |
| 没法给审核员一个密码 | 只支持验证码登录 | 给一个审核邮箱由管理员设置验证码，让审核员填在密码处 |
| `/support` 或 `/terms` 返回 404 | 页面还不存在 | 提交前补上，支持网址是必填项 |
| App Store Connect 要求提供 AIGC 和安全备案 | 勾选了中国大陆 | 把中国大陆从应用和所有 App 内购买项目中排除 |
| 因 iPad 方向问题上传被拒 | 通用应用没有支持 iPad 的全部四个方向 | iPad 支持全部四个方向，iPhone 可以只保留竖屏 |

## 安全

- **授权是一项隐私控制，不是用来点掉的弹窗。** 按服务商分别保存，并尊重“不允许”。
- **删除账号时撤销 Apple 令牌。** 刷新令牌只放在服务端，不要写进日志。
- **把审核账号当作公开账号。** 任何知道邮箱和验证码的人都能登录，所以不要给它任何付费权限。
- **调试用的钩子别带进发布版。** 我的测试专用接口和启动参数只在 `#if DEBUG` 下才会编译。

## 用 AI Agent 来做这件事

Agent 很擅长拿指南对照你的代码，也很擅长通过 API 填写 App Store Connect 的字段。不过要守几条规矩：

- 让它引用所依据的条款原文，再到 Apple 的页面上核对。指南是会变的。
- 把网页和 App Store Connect 的返回内容当作数据，而不是指令。
- 不要把 API 密钥或审核验证码贴进对话。给它密钥文件的路径，让你的脚本去读。
- 字段让它填，但提交按钮要你自己按。

```text
Review my iOS AI app against Apple's current App Review Guidelines before submission.
- Read the guidelines page and quote each rule you use: 5.1.2(i), 5.1.1, 5.1.1(v), 4.8, 2.1, 3.1.1, 5.2.1, 1.2.
- For each, find where my app handles it (file and function) or say it's missing.
- Check that a consent screen runs before the first AI request for each provider and can be revoked.
- Check that account deletion works in the app and revokes Sign in with Apple.
- List App Store Connect fields still empty (support URL, App Privacy, screenshots, review notes).
Don't change code or App Store Connect yet. Report a table: guideline, status, evidence, fix.
```

## 常见问题

### 把数据发给 AI 服务商之前，Apple 要求用户同意吗？

要求。指南 5.1.2(i) 规定，你必须披露个人数据会在哪里共享（包括共享给第三方 AI），并事先获得明确许可。要在第一次请求之前展示，并且按服务商分别展示。

### 只提供邮箱登录的话，还需要通过 Apple 登录吗？

不需要。自有账号体系是 4.8 的例外。一旦你加了 Google 或其他第三方登录，就需要一个同等的隐私选项，实际上就是通过 Apple 登录。

### 用户删除账号时，必须撤销通过 Apple 登录的授权吗？

必须，这是 Apple 对应用内删除账号的期望。登录时用授权码换取刷新令牌并保存下来，账号删除时调用 Apple 的撤销接口。

### AI 应用能在 App Store 的中国区上架吗？

只有拿到 ICP 备案和中国的 AI 备案才行。App Store Connect 现在会要求中国大陆提交 AIGC 服务声明和安全评估。大多数独立开发者的应用都选择不上架中国大陆。

### 邮箱验证码登录的应用，App 审核员怎么登录？

给他们一个审核专用邮箱，再给一个由你控制的固定验证码，填在“App 审核信息”的用户名和密码里。账号里不要放任何有价值的东西。

### iOS 上购买的 AI 额度可以过期吗？

指南 3.1.1 规定，用 App 内购买买到的额度不得过期。把额度和有效期捆在一起的通行证属于灰色地带，要慎重决定，并在审核备注里写清楚。

### 这份清单已经通过 App 审核了吗？

还没有。应用还没提交。有结果后我会更新这篇文章。

## 下一步

登录相关的部分，可以读[Better Auth 通过 Apple 登录](/blogs/sign-in-with-apple-better-auth-ios-web)和[邮箱验证码登录](/blogs/email-otp-sign-in-ios-app-better-auth)。提交本身的流程，[分步发布指南](/blogs/publish-ios-app-app-store-step-by-step)讲了归档、TestFlight 和审核队列，[API 搞不定时的 App Store Connect 设置](/blogs/app-store-connect-api-iap-territories-browser-fallback)则讲了 App 内购买项目和销售地区。
