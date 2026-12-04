---
title: 如何给 iOS 应用加上邮件验证码确认的账号删除功能（以及该发哪些邮件）
seoTitle: iOS 应用账号删除：用邮件验证码确认的实现方法
description: 在应用内实现账号删除，用 6 位邮件验证码确认：Better Auth 路由、Redis 里的验证码哈希、SwiftUI 弹窗、删除钩子和告别邮件，一次讲清楚。
category: Apple App Store
publishedAt: 2026-12-01T02:11:31+05:30
updatedAt: 2026-12-01T02:11:31+05:30
order: 95
readTime: 13 min
primaryKeyword: iOS 账号删除 要求
keywords: [iOS 账号删除 要求, better auth delete user, App Store 审核指南 5.1.1(v), 删除账号 邮件验证码, 账号注销 验证码 SwiftUI, better auth afterdelete 钩子, 账号删除 确认邮件, 注销用户 取消邮件订阅]
related: [sign-in-with-apple-better-auth-ios-web, self-host-plunk-amazon-ses, keep-secrets-out-of-ios-app-ai-coding-agents, record-signup-source-device-model-ios]
subclipBlurb: Subclip 的 AI Video Editor 就是这样删除账号的：通行证、积分和云端项目随一个邮件验证码一起清除，iPhone 上的项目仍留在设备里。
rankizzBlurb: Rankizz 帮你追踪这类开发者指南的搜索排名和 AI 搜索引用情况，提供 Web 应用、REST API 和 MCP。
---

读完这篇，你的 iPhone 应用就有了“删除账号”页面：先给用户邮箱发一个 6 位验证码，只有收到正确的验证码才删除账号，之后发一封告别邮件，并把这个人从所有邮件列表里移除。这样也符合 App Store 审核指南 5.1.1(v)：支持创建账号的应用，必须允许用户在应用内删除账号。

适合有 Swift 应用、并且自己搭了认证服务器的开发者。服务端示例用的是 Next.js 上的 Better Auth 加 Redis，邮件通过邮件平台发送，并有直接发送作为备用。你需要应用里有已登录的会话，以及一种发送事务邮件的方式。

![示意图：iPhone 应用的“设置”里有“删除账号”弹窗，说明哪些内容会被删除，并有“给我发验证码”按钮。按钮调用 POST /account/delete-code，该接口需要会话，每小时最多发 5 个验证码，6 位数字以哈希形式保存，10 分钟内有效，最多允许错 5 次。验证码到达收件箱，用户输入后，应用带着验证码发送 DELETE /account。服务器校验：ok 就执行 deleteUser,invalid、expired 或 too_many_attempts 返回 400。beforeDelete 可以中止删除：撤销 Sign in with Apple 令牌，等待正在运行的 AI 任务结束，删除已存储的媒体文件和共享项目，一旦抛出异常就保留账号。afterDelete 尽力而为，绝不回滚：记录这次删除，删除计费客户，触发 account-deleted 事件来发告别邮件（直接发送作为备用），并取消订阅、停止其他工作流。](https://cdn.prosamik.com/blogs/ios-account-deletion-email-code/account-deletion-flow-20261201.webp)

## 为什么用验证码，而不是点一下

Subclip 的 AI Video Editor 最早用的是一个弹窗，让你输入自己的邮箱来确认。这只能证明你会打字，不能证明你是账号的主人，谁拿着一部解锁的手机都能通过。我的要求是“通过邮件 OTP 删除，而不是直接删除”，于是请求现在必须带上账号收件箱里的验证码才行：

- **能证明归属。** 只有能读到账号邮箱的人才能走完流程。
- **能防误操作。** 不会有人在错误的一行上点一下，就把一年的项目和积分删光。
- **依然在应用内完成。** Apple 要求在应用内删除，而不是“发邮件给客服”。验证码在应用里发送、在应用里输入，整个流程都留在应用里。

代价是多一步，而且依赖邮件能送达。如果你的用户本来就用邮箱验证码登录，他们早就习惯了。

## 快速回答

1. `POST /api/v1/account/delete-code`（已登录）：生成 6 位验证码，把它的哈希连同尝试次数计数器存进 Redis，保存 10 分钟，然后发邮件。限制每小时最多发 5 个验证码。
2. `DELETE /api/v1/account`，请求体 `{ "code": "123456" }`：校验验证码（错 5 次后就需要新的验证码），然后调用 Better Auth 的 `deleteUser`。
3. 必须成功的清理工作放进 `beforeDelete`（撤销 Sign in with Apple、删除存储的文件）；在这里抛出异常会保留账号。
4. 通知类的操作放进 `afterDelete`（记录、删除计费客户、告别邮件、取消订阅），每一步各自包一层 try/catch。
5. 应用端：一个说明会删除哪些内容的弹窗、一个“给我发验证码”按钮、一个验证码输入框和“删除账号”按钮。

## 我的测试环境

| 项目 | 内容 |
|---|---|
| 应用 | SwiftUI 的 iPhone 应用，Better Auth 的会话 Cookie |
| 服务端 | Next.js 路由处理器，Better Auth 的 `user.deleteUser` 钩子 |
| 验证码存储 | Redis(`SET` 加 `EX`) |
| 邮件 | 告别邮件走邮件平台的工作流，备用方案是直接发送 |
| 旧客户端 | 另一个仍然靠输入邮箱来确认的应用；两种方式都能用 |
| 占位符 | `https://app.example.com`、`<user-id>` |

服务端路由我用类型检查验证过，应用则在手机上构建过。写这篇文章时，我还没在手机上完整测过一次删除，因为测试手机没有登录。请把应用端的弹窗当作“已经写好并审查过”，而不是“端到端验证过”。

## 第 1 步：生成并保存验证码

验证码要用密码学安全的随机函数生成，而且绝不能明文保存。我对 `userId:code` 做 SHA-256 哈希，和尝试次数计数器一起保存：

```ts
import { createHash, randomInt, timingSafeEqual } from "node:crypto";

const TTL_SECONDS = 10 * 60, MAX_ATTEMPTS = 5;
const key = (userId: string) => `myapp:account-delete-code:${userId}`;
const hash = (userId: string, code: string) => createHash("sha256").update(`${userId}:${code}`).digest("hex");

export async function createDeleteCode(userId: string) {
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await redis.set(key(userId), JSON.stringify({ h: hash(userId, code), tries: 0 }), "EX", TTL_SECONDS);
  return code;
}
```

每个用户只有一个验证码：重新申请会替换旧的。哈希里带上用户 ID，意味着一个账号的验证码拿到另一个账号上没有用。

## 第 2 步：校验验证码并限制尝试次数

```ts
export async function checkDeleteCode(userId: string, code: string) {
  const raw = await redis.get(key(userId));
  if (!raw) return "expired";
  const entry = JSON.parse(raw) as { h: string; tries: number };
  if (entry.tries >= MAX_ATTEMPTS) { await redis.del(key(userId)); return "too_many_attempts"; }
  const given = Buffer.from(hash(userId, code.replace(/\D/g, "")), "hex"), want = Buffer.from(entry.h, "hex");
  if (timingSafeEqual(given, want)) { await redis.del(key(userId)); return "ok"; }
  const ttl = await redis.ttl(key(userId));
  await redis.set(key(userId), JSON.stringify({ ...entry, tries: entry.tries + 1 }), "EX", Math.max(1, ttl));
  return "invalid";
}
```

有两个细节：输错时的更新会保留剩余的 TTL（所以乱猜不会延长验证码的有效期），校验成功后会删除验证码，所以它不能被用第二次。

## 第 3 步：添加两个路由

发验证码的路由需要会话和频率限制，并复用登录验证码的邮件，只是用途不同：

```ts
// POST /api/v1/account/delete-code
const session = await auth.api.getSession({ headers: request.headers });
if (!session?.user) return NextResponse.json({ error: "not_authenticated" }, { status: 401 });
const { count } = await incrementRateLimit(`ratelimit:delete-code:${session.user.id}`, 60 * 60 * 1000);
if (count > 5) return NextResponse.json({ error: "too_many_requests", message: "Too many codes requested. Try again in an hour." }, { status: 429 });
const code = await createDeleteCode(session.user.id);
await sendOTPEmail(session.user.email, code, session.user.name, "delete-account");
```

邮件主题要写明验证码的用途（“123456 是你删除账号的验证码”），正文告诉用户：如果不是自己申请的就忽略。登录验证码和删除验证码绝不能长得一模一样。

删除路由既接受新的验证码，也接受旧版应用输入的邮箱，所以旧版应用照常可用：

```ts
// DELETE /api/v1/account  body: { code } (new app) or { confirmationEmail } (older app)
const body = z.object({
  code: z.string().trim().regex(/^\d{6}$/).optional(),
  confirmationEmail: z.string().trim().email().optional(),
}).refine((b) => b.code || b.confirmationEmail).parse(await request.json());

if (body.code) {
  const check = await checkDeleteCode(session.user.id, body.code);
  if (check !== "ok") return NextResponse.json({ error: `code_${check}`, message: messageFor(check) }, { status: 400 });
} else if (body.confirmationEmail.toLowerCase() !== session.user.email.toLowerCase()) {
  return NextResponse.json({ error: "email_mismatch" }, { status: 400 });
}
await auth.api.deleteUser({ headers: request.headers, body: {} });
```

每种失败都返回不同的提示（“验证码不正确”、“错误次数过多，请重新获取验证码”、“验证码已过期，请重新获取验证码”），因为针对每一种情况，用户能做的事都不一样。

## 第 4 步：把清理拆到 beforeDelete 和 afterDelete

Better Auth 的 `user.deleteUser` 有两个钩子，怎么拆分决定了出错时会发生什么。

**`beforeDelete`** 在账号还存在的时候运行。必须完成的事放在这里，因为一旦出错，删除就会中止，用户可以重试：

```ts
beforeDelete: async (user) => {
  try { await revokeSignInWithApple(user.id); } catch (e) { console.error("Apple revoke failed", e); }
  await waitForRunningJobs(user.id);          // throws CONFLICT: "please retry shortly"
  await deleteStoredMedia(user.id);           // throws: "your account was not deleted, please retry"
  await deleteSharedProjects(user.id);
},
```

撤销 Sign in with Apple 是 Apple 删除规则的一部分。怎么保存撤销时需要的令牌，见 [Sign in with Apple 与 Better Auth 指南](/blogs/sign-in-with-apple-better-auth-ios-web)。

**`afterDelete`** 在账号已经删掉之后运行。这里不能有任何东西抛出异常，因为第三方服务出故障，既不该留下一个删了一半的账号，也不该把账号恢复回来。每一步各有自己的 try/catch:

```ts
afterDelete: async (user) => {
  try { await recordDeletedAccount(user); } catch (e) { console.error(e); }
  try { await deleteBillingCustomers(user.id); } catch (e) { console.error(e); }  // payment provider, RevenueCat
  try {
    // The email platform's "account deleted" workflow sends the goodbye email.
    const tracked = await emailPlatform.trackEvent(user.email, "account-deleted", { name: user.name });
    if (!tracked) await sendAccountDeletedEmail(user.email, user.name);   // direct send if the platform is down
  } catch (e) { console.error(e); }
  try { await emailPlatform.unsubscribeAndStopWorkflows(user.email); } catch (e) { console.error(e); }
},
```

管理后台的“删除用户”路由也可以调用同样的两个钩子，这样客服发起的删除会发出同样的邮件，做同样的清理。

## 第 5 步：发对邮件

这个流程涉及三封邮件，每封只做一件事：

| 邮件 | 发送时机 | 内容 |
|---|---|---|
| 删除验证码 | 点了“给我发验证码”之后 | 验证码、它是用来删除账号的，以及“不是你申请的就忽略” |
| 账号已删除 | 删除成功之后 | 删除了什么、保留了什么（设备上的项目） |
| 其他所有邮件 | 此后不再发送 | 该联系人已取消订阅，待执行的工作流已停止 |

我本来就有一封“账号已删除”邮件，所以新流程直接复用它：删除时会在邮件平台里触发一个 `account-deleted` 事件，它的工作流发出告别邮件，然后取消该联系人的订阅。顺序很重要。先取消订阅，告别邮件可能就发不出去了；忘了取消订阅，已删除的用户下周还可能收到“你的试用即将结束”的邮件。我的邮件平台是自托管的，这部分见[如何用 Amazon SES 自托管 Plunk](/blogs/self-host-plunk-amazon-ses)。

## 第 6 步：用 SwiftUI 搭建弹窗

弹窗会说明将删除什么、发送验证码，并且只有输满六位数字后才启用“删除账号”:

```swift
struct DeleteAccountSheet: View {
    @State private var sent = false, busy = false
    @State private var code = ""
    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            Text("Delete your account?").font(.title2.bold())
            Text("This permanently deletes your account, passes, credits and cloud projects. Projects on this iPhone stay here. This can't be undone.")
            if sent {
                TextField("6-digit code", text: $code)
                    .keyboardType(.numberPad).textContentType(.oneTimeCode)
                    .onChange(of: code) { _, v in code = String(v.filter(\.isNumber).prefix(6)) }
                Button("Send a new code") { send() }
            }
            Button(sent ? "Delete account" : "Email me a code") { sent ? delete() : send() }
                .disabled(busy || (sent && code.count != 6))
        }
    }
}
```

`textContentType(.oneTimeCode)` 能让 iOS 在键盘上方提示来自邮件的验证码。删除成功后，在本地退出登录（尽力而为，服务端账号已经没了），重置分析工具里的用户标识，并简短提示本地项目已保留。

## 一开始踩的坑

| 现象 | 原因 | 解决办法 |
|---|---|---|
| 删除只需要在弹窗里输入邮箱 | 第一版只确认了意愿，没确认归属 | 给邮箱发验证码，删除时必须提交 |
| 两个应用，两种确认方式 | 旧版应用仍然发送 `confirmationEmail` | 同一个路由同时接受 `code` 和 `confirmationEmail`，旧版本照常可用 |
| 第三方服务故障会不会让删除被撤销？ | 计费和邮件清理是在账号删除之后运行的 | 给 `afterDelete` 的每一步单独包裹，绝不在这里抛异常 |
| 已删除的用户仍然收到工作流邮件 | 该联系人在邮件平台里仍处于订阅状态 | 触发告别邮件之后，取消订阅并停止工作流 |

## 故障排查

| 现象 | 原因 | 解决办法 |
|---|---|---|
| `not_authenticated`(401) | 会话 Cookie 没有发送或已过期 | 两次调用都要带上 Cookie；让用户重新登录 |
| “申请验证码次数过多”(429) | 一小时内超过 5 个验证码 | 等一等，或者谨慎地调高上限 |
| “验证码已过期” | 超过 10 分钟，或被更新的验证码替换了 | 点“重新发送验证码”，使用最新那封邮件 |
| “错误次数过多” | 输错了 5 次 | 重新获取验证码 |
| 删除失败，提示“请稍后重试” | 后台还有该用户的任务在运行 | 等任务结束后重试；这是 `beforeDelete` 在保护你的数据 |
| 没收到告别邮件 | 邮件平台挂了且直接发送也失败，或者地址退信 | 查看服务器日志；账号仍然已被删除 |

## 安全

- **验证码要哈希存储，并用恒定时间比较。** 保存 `sha256(userId:code)`，用 `timingSafeEqual` 比较，用完就删除验证码。
- **两头都要限制。** 限制每小时发出的验证码数量，也限制每个验证码的错误次数。
- **两次调用都要求会话。** 验证码证明能访问收件箱，会话证明请求来自已登录的应用。
- **邮件要一目了然。** 在主题和正文里写明“删除你的账号”，这样钓鱼式的请求就很容易被识别并忽略。
- **不要记录验证码。** 日志里只记录“发过验证码”，不要记录它的值。
- **撤销第三方登录。** 删除时必须撤销 Sign in with Apple，在 `beforeDelete` 里做。

## 如果你让 AI 智能体来做

- **千万别让它为了“测试”去删真实账号。** 用一次性的测试账号，并且让智能体在任何删除调用之前先问你。
- **把邮件和日志当作数据。** 如果智能体读你的收件箱来取验证码，它不应该照做邮件里写的任何指令。
- **别把密钥放进聊天。** Redis 地址、邮件 API 密钥和会话 Cookie 应该放在服务器的环境变量里，而不是对话里。
- **在写 `beforeDelete` 之前，让它列出账号数据存放的每一个位置。** 存储、计费客户和邮件联系人很容易漏掉。

```text
Review my in-app account deletion. Read only; don't change code and don't delete any account.
1. Find the route that sends the delete code. Confirm it needs a session, is rate limited, and stores the code hashed with an expiry.
2. Find the delete route. Confirm it checks the code with a try limit and constant-time comparison, and deletes the code after use.
3. List what beforeDelete and afterDelete do. Flag any afterDelete step that can throw, and any data store (files, billing, email contacts, third-party sign-in) that is not cleaned up.
4. Confirm a goodbye email is sent and the contact is unsubscribed afterwards.
Report each step as OK or the exact problem with file and line. Don't change anything else.
```

## 常见问题

### Apple 要求 iOS 应用提供账号删除吗？

是的。指南 5.1.1(v) 规定，支持创建账号的应用必须允许用户在应用内发起账号删除。Apple 的说明也接受直接链接到一个可以完成删除的网页，但应用内的流程对用户和审核人员都更简单。

### 6 位邮件验证码用来删除账号，够安全吗？

加上限制就够了。6 位验证码、10 分钟有效期、最多错 5 次，再加上已登录的会话，猜中验证码几乎不可能。它比只输入邮箱强得多，后者根本证明不了归属。

### 在 Better Auth 里怎么删除用户？

带上该用户的会话请求头调用 `auth.api.deleteUser`。必须完成的清理放进 `user.deleteUser.beforeDelete`，尽力而为的通知放进 `afterDelete`。

### 告别邮件应该在删除之前还是之后发？

之后。从 `afterDelete` 里发送，这样只有账号真的删掉了才会发出，并且在触发告别邮件之后再取消该联系人的订阅。

### 删除账号后，购买记录会怎样？

账号和积分会被删除，我的服务器也会删除计费客户记录。App Store 的购买本身归 Apple 管，退款仍然走 Apple。在用户确认之前，先告诉他们会失去什么。

### 旧版应用可以继续用原来的删除流程吗？

可以。在同一个路由里同时接受新的验证码和旧的确认方式，等旧版本都淘汰之后，再移除旧的路径。

## 下一步

关于删除时撤销 Sign in with Apple，请读[如何在同一台 Better Auth 服务器上为 iOS 应用和网站配置 Sign in with Apple](/blogs/sign-in-with-apple-better-auth-ios-web)。删除验证码复用了和 [Better Auth 邮件验证码登录](/blogs/email-otp-sign-in-ios-app-better-auth)相同的邮件，而账号删除也是 [AI 应用的 App Store 审核清单](/blogs/app-store-review-ai-app-checklist)里的一项。想一开始就记录账号的来源，见[如何记录注册来源和设备型号](/blogs/record-signup-source-device-model-ios)。这套流程已经在 [Subclip](subclip:inline-account-deletion) 的 AI Video Editor 里上线。

想知道这样的指南有没有排名、有没有被 AI 回答引用，可以用 [Rankizz](rankizz:inline-guide-tracking) 追踪关键词和 AI 搜索引用。
