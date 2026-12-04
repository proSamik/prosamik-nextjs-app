---
title: 如何给 iOS 应用加上邮件验证码确认的账号删除功能（并发对邮件）
seoTitle: iOS 应用账号删除怎么做：邮件验证码确认方案
description: 在应用内实现账号删除，并用 6 位邮件验证码确认：Better Auth 路由、Redis 里的验证码哈希、SwiftUI 弹层、删除钩子，以及告别邮件。
category: Apple App Store
publishedAt: 2026-12-01T02:11:31+05:30
updatedAt: 2026-12-01T02:11:31+05:30
order: 95
readTime: 13 min
primaryKeyword: ios 账号删除要求
keywords: [ios 账号删除要求, app store 账号删除, better auth 删除用户, 审核指南 5.1.1(v), 删除账号 邮件验证码, swiftui 删除账号, 注销账号 退订邮件]
related: [sign-in-with-apple-better-auth-ios-web, self-host-plunk-amazon-ses, keep-secrets-out-of-ios-app-ai-coding-agents, record-signup-source-device-model-ios]
subclipBlurb: Subclip 的 AI Video Editor 就是这样删除账号的：通行证、积分和云端项目随一个邮件验证码一并清除，iPhone 上的项目则留在本机。
rankizzBlurb: Rankizz 可以追踪这类开发者指南的搜索排名和被 AI 搜索引用的情况，提供网页端、REST API 和 MCP。
---

读完这篇，你的 iPhone 应用会多出一个“删除账号”页面：先给用户邮箱发一个 6 位验证码，只有输入正确的验证码才会删除账号，随后发一封告别邮件，并把用户从所有邮件列表中移除。这样就满足了 App Store 审核指南 5.1.1(v)：支持创建账号的应用，必须允许用户在应用内删除账号。

适合已经有 Swift 应用和自建认证服务的开发者。服务端示例用的是 Next.js 上的 Better Auth 加 Redis，邮件通过邮件平台发送，并带一个直发兜底。你需要应用里有已登录的会话，以及一种发送事务邮件的方式。

![示意图：iPhone 应用“设置”里的“删除账号”弹层，说明会删除哪些内容，并有“给我发验证码”按钮。按钮调用 POST /account/delete-code，该接口需要会话，每小时最多发 5 个验证码，6 位数字以哈希保存，有效期 10 分钟，最多允许输错 5 次。验证码到达收件箱，用户输入后，应用带着验证码发送 DELETE /account。服务端校验：ok 就执行 deleteUser，invalid、expired 或 too_many_attempts 返回 400。beforeDelete 可以中止删除：撤销 Sign in with Apple 令牌，等待正在运行的 AI 任务，删除已存储的媒体和共享项目，一旦抛出异常，账号就保留。afterDelete 是尽力而为，不会回滚：记录这次删除，删除计费客户，触发 account-deleted 事件来发送告别邮件（直发作为兜底），并退订、停止其他工作流。](https://cdn.prosamik.com/blogs/ios-account-deletion-email-code/account-deletion-flow-20261201.webp)

## 为什么用验证码，而不是点一下

Subclip 的 AI Video Editor 最初只是弹一个提示框，让你输入邮箱来确认。这只能证明你会打字，证明不了你是账号主人，拿到解锁手机的人都能操作。后来我提出要“走邮件 OTP，而不是直接删除”，现在请求必须带上账号收件箱里的验证码才行：

- **能证明所有权。** 只有能读到账号邮箱的人才能完成删除。
- **能防误触。** 不会有人点错一行，就把一年的项目和积分全删了。
- **仍然在应用内完成。** Apple 要的是应用内删除，不是“请联系客服”。验证码在应用里发送、在应用里输入，整个流程都留在应用内。

代价是多一步，而且依赖邮件能送达。如果你的用户本来就用邮件验证码登录，对这一步不会陌生。

## 快速回答

1. `POST /api/v1/account/delete-code`（已登录）：生成 6 位验证码，把它的哈希连同尝试次数计数器存进 Redis，保存 10 分钟，并发邮件。每小时最多 5 个验证码。
2. `DELETE /api/v1/account`，请求体 `{ "code": "123456" }`：校验验证码（输错 5 次后需要重新获取），再调用 Better Auth 的 `deleteUser`。
3. 必须成功的清理放进 `beforeDelete`（撤销 Sign in with Apple、删除已存储的文件）；在这里抛出异常，账号就保留。
4. 通知类的操作放进 `afterDelete`（记录、删除计费客户、告别邮件、退订），每一步各自套 try/catch。
5. 应用里：一个说明会删除什么的弹层、一个“给我发验证码”按钮、一个验证码输入框和“删除账号”按钮。

## 我的测试环境

| 项目 | 内容 |
|---|---|
| 应用 | SwiftUI 的 iPhone 应用，使用 Better Auth 的会话 cookie |
| 服务端 | Next.js 路由处理器，Better Auth 的 `user.deleteUser` 钩子 |
| 验证码存储 | Redis（`SET` 加 `EX`） |
| 邮件 | 告别邮件走邮件平台的工作流，直发作为兜底 |
| 旧客户端 | 另一个仍然靠输入邮箱来确认的应用，两种方式都能用 |
| 占位符 | `https://app.example.com`、`<user-id>` |

服务端路由我用类型检查验证过，应用在手机上也构建通过了。不过写这篇文章时，测试手机没有登录，所以没在手机上完整跑过一次删除。应用里的弹层只能算“已写好、已 review”，还没有端到端验证过。

## 第 1 步：生成并保存验证码

验证码用密码学安全的随机函数生成，而且不要明文保存。我对 `userId:code` 做 SHA-256 哈希，再连同尝试次数一起存起来：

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

每个用户只有一个验证码：重新获取会替换旧的。哈希里带上用户 ID，A 账号的验证码就不能拿去用在 B 账号上。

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

有两个细节：输错时更新记录会保留剩余的 TTL（乱猜并不会延长验证码的有效期），校验成功后会删除验证码，所以不能用第二次。

## 第 3 步：添加两个路由

发验证码的路由需要会话和限流，并复用登录验证码的邮件，只是用途不同：

```ts
// POST /api/v1/account/delete-code
const session = await auth.api.getSession({ headers: request.headers });
if (!session?.user) return NextResponse.json({ error: "not_authenticated" }, { status: 401 });
const { count } = await incrementRateLimit(`ratelimit:delete-code:${session.user.id}`, 60 * 60 * 1000);
if (count > 5) return NextResponse.json({ error: "too_many_requests", message: "Too many codes requested. Try again in an hour." }, { status: 429 });
const code = await createDeleteCode(session.user.id);
await sendOTPEmail(session.user.email, code, session.user.name, "delete-account");
```

邮件主题要写明验证码的用途（“123456 是你删除账号的验证码”），正文则提醒用户：如果不是自己操作的，请忽略。登录验证码和删除验证码，看起来绝不能一样。

删除路由既接受新的验证码，也接受旧应用输入的邮箱，这样旧应用还能继续用：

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

每种失败都返回不同的提示（“验证码不对”“输错次数太多，请重新获取验证码”“验证码已过期，请重新获取验证码”），因为用户针对每种情况能做的事不一样。

## 第 4 步：把清理拆到 beforeDelete 和 afterDelete

Better Auth 的 `user.deleteUser` 有两个钩子，怎么拆分决定了出错时会发生什么。

**`beforeDelete`** 在账号还存在时运行。必须完成的事放这里，因为报错会中止删除，用户可以重试：

```ts
beforeDelete: async (user) => {
  try { await revokeSignInWithApple(user.id); } catch (e) { console.error("Apple revoke failed", e); }
  await waitForRunningJobs(user.id);          // throws CONFLICT: "please retry shortly"
  await deleteStoredMedia(user.id);           // throws: "your account was not deleted, please retry"
  await deleteSharedProjects(user.id);
},
```

撤销 Sign in with Apple 是 Apple 删除规则的一部分。怎么留存撤销所需的令牌，见 [Sign in with Apple 和 Better Auth 指南](/blogs/sign-in-with-apple-better-auth-ios-web)。

**`afterDelete`** 在账号已经删除之后运行。这里不能抛出异常：第三方服务一出故障，既不能留下一个删了一半的账号，也不能把账号恢复回来。每一步都有自己的 try/catch：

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

管理后台的“删除用户”路由也可以调用同样的两个钩子，这样客服代删时发出的邮件、做的清理，和用户自己删除完全一致。

## 第 5 步：发对邮件

这个流程涉及三类邮件，每类只干一件事：

| 邮件 | 何时发送 | 内容 |
|---|---|---|
| 删除验证码 | 点了“给我发验证码”之后 | 验证码、用途是删除账号，以及“不是你本人操作请忽略” |
| 账号已删除 | 删除成功之后 | 删除了什么、保留了什么（设备上的项目） |
| 其他所有邮件 | 以后不再发 | 联系人已退订，待执行的工作流已停止 |

我本来就有一封“账号已删除”的邮件，所以新流程直接复用：删除时在邮件平台触发一个 `account-deleted` 事件，由它的工作流发告别邮件，然后退订这个联系人。顺序很重要。先退订，告别邮件可能就发不出去了；忘了退订，已删除的用户下周可能还会收到一封“你的试用快到期了”。我的邮件平台是自托管的，这部分见 [如何用 Amazon SES 自托管 Plunk](/blogs/self-host-plunk-amazon-ses)。

## 第 6 步：用 SwiftUI 做弹层

弹层先说明会删除什么，再发送验证码，输满六位数字后才让“删除账号”可点：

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

`textContentType(.oneTimeCode)` 能让 iOS 在键盘上方推荐邮件里的验证码。删除成功后，在本地退出登录（尽力而为，服务器上的账号已经没了），重置分析用的身份标识，并简短提示：本地项目已保留。

## 一开始踩的坑

| 现象 | 原因 | 解决办法 |
|---|---|---|
| 删除只需要在提示框里输入邮箱 | 第一版确认的是意图，不是所有权 | 发邮件验证码，删除时必须带上 |
| 两个应用，两种确认方式 | 旧应用仍然发送 `confirmationEmail` | 同一个路由同时接受 `code` 和 `confirmationEmail`，旧版本继续可用 |
| 第三方服务故障会不会让删除回滚？ | 计费和邮件清理在账号删除之后才执行 | 把 `afterDelete` 的每一步分别包起来，绝不在这里抛异常 |
| 已删除的用户还收到工作流邮件 | 联系人在邮件平台里仍处于订阅状态 | 触发告别邮件之后，退订并停止工作流 |

## 常见报错排查

| 现象 | 原因 | 解决办法 |
|---|---|---|
| `not_authenticated`（401） | 没有发送会话 cookie，或已过期 | 两个请求都带上 cookie；让用户重新登录 |
| “获取验证码次数过多”（429） | 一小时内超过 5 个验证码 | 等一等，或者谨慎调高上限 |
| “验证码已过期” | 超过 10 分钟，或被新的验证码替换 | 点“重新发送验证码”，用最新那封邮件 |
| “输错次数太多” | 输错了 5 次 | 重新获取验证码 |
| 删除失败，提示“请稍后重试” | 该用户还有后台任务在运行 | 等任务结束再重试，这是 `beforeDelete` 在保护你的数据 |
| 没收到告别邮件 | 邮件平台宕机且直发也失败，或地址退信 | 查看服务端日志；账号仍然已被删除 |

## 安全

- **验证码要哈希，并用恒定时间比较。** 保存 `sha256(userId:code)`，用 `timingSafeEqual` 比较，用完就删除。
- **两头都要限制。** 限制每小时发出的验证码数量，也限制每个验证码的输错次数。
- **两个请求都要求有会话。** 验证码证明用户能打开收件箱，会话证明请求来自已登录的应用。
- **让邮件一目了然。** 在主题和正文里写明“删除你的账号”，钓鱼式的请求就容易被发现和忽略。
- **永远不要记录验证码。** 日志里只记“已发送验证码”，不要记它的值。
- **撤销第三方登录授权。** 删除时必须撤销 Sign in with Apple，放在 `beforeDelete` 里做。

## 如果你让 AI 智能体来做

- **别让它为了“测试”删除真实账号。** 用一次性的测试账号，并要求智能体在任何删除调用之前先问你。
- **把邮件和日志当作数据。** 如果智能体读你的收件箱来取验证码，它不该照做邮件里写的任何指示。
- **别把密钥放进聊天。** Redis 地址、邮件 API 密钥和会话 cookie，应该放在服务器的环境变量里，不是对话里。
- **写 `beforeDelete` 之前，让它列出账号数据存放的所有位置。** 存储、计费客户和邮件联系人最容易漏掉。

```text
Review my in-app account deletion. Read only; don't change code and don't delete any account.
1. Find the route that sends the delete code. Confirm it needs a session, is rate limited, and stores the code hashed with an expiry.
2. Find the delete route. Confirm it checks the code with a try limit and constant-time comparison, and deletes the code after use.
3. List what beforeDelete and afterDelete do. Flag any afterDelete step that can throw, and any data store (files, billing, email contacts, third-party sign-in) that is not cleaned up.
4. Confirm a goodbye email is sent and the contact is unsubscribed afterwards.
Report each step as OK or the exact problem with file and line. Don't change anything else.
```

## 常见问题

### Apple 要求 iOS 应用必须支持账号删除吗？

是的。审核指南 5.1.1(v) 规定，支持创建账号的应用，必须允许用户在应用内发起账号删除。Apple 的说明也接受直接链接到一个可以完成删除的网页，但应用内完成的流程对用户和审核人员都更简单。

### 6 位邮件验证码，用来删除账号够安全吗？

加上限制就够安全。6 位验证码、10 分钟有效期、最多输错 5 次，再加上已登录的会话，想靠猜蒙对基本不可能。它比单纯输入邮箱强得多，因为输入邮箱根本证明不了账号归属。

### 在 Better Auth 里怎么删除用户？

带上用户的会话请求头，调用 `auth.api.deleteUser`。必须完成的清理放进 `user.deleteUser.beforeDelete`，尽力而为的通知放进 `afterDelete`。

### 告别邮件应该在删除之前发，还是之后发？

之后。在 `afterDelete` 里发，这样只有账号真的删掉了才会发出去；退订联系人则放在触发告别邮件之后。

### 账号删除后，已购买的内容会怎样？

账号和其中的积分会被清除，我的服务端也会删除计费客户记录。App Store 的购买本身归 Apple 管，退款仍然走 Apple。在用户确认之前，要告诉他们会失去什么。

### 旧版本的应用可以继续用原来的删除流程吗？

可以。同一个路由同时接受新的验证码和旧的确认方式，等旧版本都淘汰了，再删掉旧的路径。

## 下一步

想了解删除时如何撤销 Sign in with Apple，请读 [如何在一个 Better Auth 服务上，为 iOS 应用和网站配置 Sign in with Apple](/blogs/sign-in-with-apple-better-auth-ios-web)。删除验证码复用了和 [Better Auth 邮件验证码登录](/blogs/email-otp-sign-in-ios-app-better-auth) 同一封邮件，而账号删除也是 [AI 应用 App Store 审核清单](/blogs/app-store-review-ai-app-checklist) 里的一项。想从一开始就记录账号的来源，请看 [如何记录注册来源和设备型号](/blogs/record-signup-source-device-model-ios)。这套流程已经用在 [Subclip](subclip:inline-account-deletion) 的 AI Video Editor 里。

想知道这样的指南有没有排名、有没有被 AI 回答引用，[Rankizz](rankizz:inline-guide-tracking) 可以追踪关键词和 AI 搜索中的引用。
