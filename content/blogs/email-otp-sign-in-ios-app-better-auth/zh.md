---
title: 如何用 Better Auth 给 iOS App 加上邮箱验证码(OTP)登录，以及为什么魔法链接在 App 里不好用
seoTitle: Better Auth 给 iOS App 加邮箱验证码 OTP 登录教程
description: 基于 Better Auth 的 SwiftUI App 无密码邮箱验证码登录：sign-in 类型的 OTP、网站和 App 共用一个账号、Keychain 保存会话，以及 App Review 审核专用验证码。
category: Apple App Store
publishedAt: 2026-12-01T02:10:51+05:30
updatedAt: 2026-12-01T05:49:32+05:30
order: 101
readTime: 16 min
primaryKeyword: better auth 邮箱验证码
keywords: [better auth 邮箱验证码， ios app 无密码登录， 魔法链接 验证码 移动端， swiftui 邮箱验证码登录， better auth emailotp sign-in, ios 验证码自动填充， app review 审核测试账号 otp, better auth generateotp]
related: [sign-in-with-apple-better-auth-ios-web, google-sign-in-ios-better-auth, keep-secrets-out-of-ios-app-ai-coding-agents, app-store-review-ai-app-checklist]
subclipBlurb: Subclip 的 iPhone App 用 6 位邮箱验证码登录，连的是和网站同一个 Better Auth 服务器，所以会员权益和额度都跟着同一个账号走。
rankizzBlurb: Rankizz 帮你追踪认证和 App Store 相关的文章在 Google 的排名，以及有没有被 AI 搜索引用，提供网页端、REST API 和 MCP。
---

照着这篇做完，你的 iPhone App 就能用邮件里的 6 位验证码登录，不要密码，也不用跳转网页，连的是网站已经在用的那个 Better Auth 服务器。网站继续用魔法链接。两边登录进的是同一个账号，所以购买记录和额度都跟着人走。

## 先说结论

1. 启用 Better Auth 的 `emailOTP` 插件，并让 `sendVerificationOTP` 在 `type === "sign-in"` 时也真的发邮件。我的服务器默认只给 `email-verification` 发验证码，所以登录请求返回 `{"success":true}`，邮件却一直没来。
2. 在 App 里先调用 `POST /api/auth/email-otp/send-verification-otp`，传 `{ email, type: "sign-in" }`，再调用 `POST /api/auth/sign-in/email-otp`，传 `{ email, otp }`。
3. 把会话 Cookie 存进 Keychain，每次启动时刷新会话。
4. 设置 `.textContentType(.oneTimeCode)` 并使用数字键盘，iOS 就会在键盘上方推荐验证码。
5. 网站继续用魔法链接。魔法链接会在你点击时由默认的浏览器打开，所以在 App 里登录的会是 Safari，而不是 App。
6. 为了过 App Review，用 `generateOTP` 给一个审核专用邮箱设置固定的、由管理员设定的验证码。验证码照样会发邮件，输错三次照样锁定，而且这个账号里没有任何值钱的东西。

![示意图：iPhone App 把邮箱和 type 为 sign-in 的请求发给 Better Auth 服务器，服务器的 generateOTP 对审核邮箱返回管理员设定的验证码，对其他人返回随机 6 位验证码，sendVerificationOTP 把验证码发到邮箱，用户手动输入或自动填充后，App 把 email 和 otp 发给 sign-in/email-otp，拿到会话 Cookie 并存入 Keychain。网站继续用魔法链接，因为链接会让打开它的那个浏览器登录。](https://cdn.prosamik.com/blogs/email-otp-sign-in-ios-app-better-auth/otp-sign-in-sequence-20261201.webp)

## 为什么用验证码，而不是魔法链接或密码

我的网站本来就用魔法链接登录：输入邮箱，点链接，搞定。顺理成章的想法就是在 App 里照搬。但让 AI 把服务器代码查了一遍之后，发现有两个原因行不通：

- **链接登录到了错误的地方。** 用户在邮件 App 里点链接，iOS 会用 Safari 打开，Safari 访问验证地址，会话 Cookie 也落在 Safari 里，App 什么都收不到。用 Universal Links 加自定义回调可以绕过去，但很脆弱，还得看用户用的是哪个邮件 App。
- **验证码这条路只做了一半。** 服务器上已经有 `emailOTP` 插件，但它的 `sendVerificationOTP` 回调只在 `email-verification` 时才发邮件。登录请求成功了，邮件却没发出去。

AI 一开始建议退回邮箱加密码，就像我另一个在线上跑的 App Viral Captions 那样。我否决了：“dont do password in mobile, keep email code”。验证码只要一个输入框，不能像密码那样被重复使用，而且 iOS 能从邮件里自动填充。所以修复只是在服务器上加几行，不用再造一套登录系统。

| 方式 | 在原生 App 里 | 我的结论 |
|---|---|---|
| 魔法链接 | 在响应点击的浏览器里打开，登录的是浏览器 | 留给网站用 |
| 邮箱加密码 | 能用，但多了一个要存储、要重置、会泄露的密码 | 移动端不用 |
| 邮箱验证码(OTP) | 全程留在 App 里，自动填充能直接读邮件 | App 里用这个 |
| Apple 和 Google | 原生弹窗，返回 ID Token | 之后加在邮箱输入框上方 |

## 我的运行环境

| 项目 | 内容 |
|---|---|
| 服务器 | Next.js 加 Better Auth 1.6.23，通过 Drizzle 连 Postgres，部署在 Coolify 上 |
| 插件 | `emailOTP`(6 位、600 秒、`resendStrategy: "reuse"`)、网站用的 `magicLink`、`bearer`、`admin` |
| 邮件 | 事务邮件服务，发件人是 App 域名下的 `noreply@` |
| App | SwiftUI，带邮箱 OTP 插件的 Better Auth Swift 客户端，基础 URL 为 `https://app.example.com` |
| 占位符 | `app.example.com`、`<review-email>`、`<six-digit-code>` |

## 第 1 步：让服务器发送登录验证码

Better Auth 的 `emailOTP` 插件处理三种验证码类型：`sign-in`、`email-verification` 和 `forget-password`。哪些类型要发邮件，由你的 `sendVerificationOTP` 回调决定。我的只处理了一种：

```ts
emailOTP({
  async sendVerificationOTP({ email, otp, type }) {
    if (type === "email-verification") {
      await sendOtpEmail(email, otp, "verify");
    }
    // "sign-in" fell through here: the API answered 200 and no email was sent.
  },
  otpLength: 6,
  expiresIn: 600,
}),
```

修复方法是再加一个分支，另外给邮件换一套文案，免得用户登录时看到“验证你的邮箱”：

```ts
emailOTP({
  async sendVerificationOTP({ email, otp, type }) {
    if (type === "email-verification") await sendOtpEmail(email, otp, "verify");
    else if (type === "sign-in") await sendOtpEmail(email, otp, "sign-in"); // "123456 is your sign-in code"
  },
  otpLength: 6,
  expiresIn: 600,          // 10 minutes
  resendStrategy: "reuse", // "Send a new code" re-sends the same valid code
}),
```

只有 App 会请求 `type: "sign-in"`，所以网站的魔法链接流程完全不受影响。这也回答了我后来问 AI 的那个问题（“this email code is designed for app right, for web i have different?”）：对，网站继续用链接，两边进的是同一个账号。

邮件模板还有个小问题：主题和正文已经改成登录的文案，但页脚仍写着“发送此邮件是为了验证你的账号”。只是外观上的瑕疵，还在我的待办里。

## 第 2 步：部署后，先用 curl 测试再动 App

用 App 将要发送的那些请求，先把服务器测一遍。我在 Coolify 上的部署花了大约 30 分钟，一部署完我就从终端开始测：

```bash
curl -s -X POST https://app.example.com/api/auth/email-otp/send-verification-otp \
  -H 'content-type: application/json' -H 'Origin: myapp://' \
  -d '{"email":"<an inbox you can read>","type":"sign-in"}'
# {"success":true}
```

你应该会看到 `{"success":true}`，几秒钟内收到一封主题就是验证码的邮件。然后用它登录，把 Cookie 存进文件：

```bash
curl -s -c jar.txt -b jar.txt -X POST https://app.example.com/api/auth/sign-in/email-otp \
  -H 'content-type: application/json' -H 'Origin: myapp://' \
  -d '{"email":"<the same inbox>","otp":"<six-digit-code>"}'
curl -s -b jar.txt -H 'Origin: myapp://' https://app.example.com/api/auth/get-session
```

你应该会先看到用户对象，然后是会话信息。测完记得退出登录，并删掉 Cookie 文件。我用的是一个 AI 能通过邮件 MCP 服务器读取的邮箱，所以它自己找到验证码、登录、检查了 App 接下来要读的计费接口，然后又退出了登录。这个账号本来就存在，所以没有新建任何东西。

如果返回了 `{"success":true}` 却没收到邮件，说明你的情况和我的服务器当时一样：回调没有处理 `sign-in`。

如果你的服务器会校验来源，`Origin` 请求头就很重要：把 App 的 scheme（这里是 `myapp://`）加到 Better Auth 的 `trustedOrigins` 里，和桌面端或移动端回调已经在用的那个列表是同一个。

## 第 3 步：在 SwiftUI 里请求并验证验证码

Better Auth 的 Swift 客户端自带邮箱 OTP 插件，所以 App 里的代码很短：

```swift
func sendSignInCode() async -> Bool {
    let email = self.email.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
    guard email.contains("@") else { message = "Enter your email address."; return false }
    do {
        _ = try await client.emailOtp.sendVerificationOtp(with: .init(email: email, type: .signIn))
        codeSentTo = email
        return true
    } catch { message = error.localizedDescription; return false }
}

func signInWithCode() async -> Bool {
    // Keep it a string so "012345" keeps its leading zero; strip spaces from paste or autofill.
    let code = verificationCode.filter(\.isASCII).filter(\.isNumber)
    guard code.count == 6, let email = codeSentTo else { message = "Enter the 6-digit code."; return false }
    do {
        _ = try await client.signIn.emailOtp(with: .init(email: email, otp: code))
        await client.session.refreshSession()
        return client.session.data != nil
    } catch { message = error.localizedDescription; return false }
}
```

`/sign-in/email-otp` 会在首次登录时自动创建账号，所以不需要单独的注册页面。如果只想让已有用户登录，在插件里设置 `disableSignUp: true`。

## 第 4 步：做一个支持自动填充的验证码页面

iOS 会读取 Mail 里最近一封邮件中的一次性验证码，并显示在键盘上方，但前提是输入框被标记为一次性验证码：

```swift
TextField("", text: $code)
    .textContentType(.oneTimeCode)
    .keyboardType(.numberPad)
    .onChange(of: code) { _, v in
        code = String(v.filter(\.isNumber).prefix(6))
        if code.count == 6 { Task { await verify() } }   // submit when the 6th digit lands
    }
```

我的页面在一个隐藏的输入框上画了六个格子，输入第六位时自动提交，“重新发送验证码”前有一个简短的倒计时，还有“换个邮箱”。邮箱输入框下面写着“我们会发一个 6 位验证码到你的邮箱，不需要密码。”就这一句话，消除了大部分“密码在哪？”的困惑。

## 第 5 步：把会话保存在 Keychain 里

Better Auth 靠会话 Cookie 保持登录。Swift 客户端把它存进 Keychain，App 启动时只有存在 Cookie 才会向服务器请求会话：

```swift
func restoreSession() async {
    guard client.getCookie() != nil else { return }   // signed out: don't call the server
    for attempt in 0..<3 {
        await client.session.refreshSession()
        if client.session.data != nil { break }
        if attempt < 2 { try? await Task.sleep(for: .milliseconds(650)) }
    }
}
```

重试是有原因的：启动比较慢的时候，第一次会话请求有时会返回空，只请求一次的话，明明 Cookie 有效的用户也被登出了。App 向你的服务器发的其他请求，也要把同一个 Cookie 放在 `cookie` 请求头里带上。

## 第 6 步：让 App Review 的审核员也能登录

这部分我折腾了三轮。App 没有密码，而苹果的审核员必须能登录。App Store Connect 里“需要登录”那几栏，填的是用户名和密码。

| 版本 | 做法 | 结果 |
|---|---|---|
| 1 | 给一个审核邮箱设一个固定验证码，放在服务器环境变量里，再填进 App Store Connect | 我否决了：“the reviewers can actually see otp in their mailbox so don't give here imo, otherwise anybody can hack use my app” |
| 2 | 撤回。审核备注里写让审核员用任意能收信的邮箱登录 | 简单，但 App Review 期望登录栏里有能用的凭据 |
| 3 | 在网站账号页加一个仅管理员可见的卡片：一个邮箱，一个可以修改、复制或关闭的 6 位验证码 | 已做好：“since apple team needs password add [the review email] as test user ... so if in future if i want i can change it” |

改变我想法的是那几个登录栏。苹果要的是凭据，不是说明，进不去的审核员会直接拒绝这个版本。所以问题就变成了怎样让固定验证码足够安全，而不是要不要有。

![网站账号页里仅管理员可见的 App Review 登录卡片，说明对这些邮箱，iPhone App 的邮箱验证码登录接受下方固定的 6 位验证码，而且验证码仍然会发邮件。邮箱和验证码输入框已做模糊处理，旁边有刷新和保存按钮。](https://cdn.prosamik.com/blogs/email-otp-sign-in-ios-app-better-auth/app-review-sign-in-card-20261201.webp)

Better Auth 允许用 `generateOTP` 自己决定验证码。返回字符串就用它，返回 `undefined` 就走正常的随机验证码：

```ts
emailOTP({
  // ...sendVerificationOTP as above: the review code is still emailed
  generateOTP: ({ email, type }) => (type === "sign-in" ? reviewCodeFor(email) : undefined),
}),
```

`generateOTP` 是同步的，但审核账号存在数据库表里。所以用一个 `before` 钩子，在发验证码之前把它们加载进一个小缓存：

```ts
hooks: {
  before: createAuthMiddleware(async (ctx) => {
    if (ctx.path === "/email-otp/send-verification-otp") await primeReviewCodes(); // at most once a minute
  }),
},
```

```ts
let cache: { codes: Map<string, string>; expiresAt: number } | null = null;

export async function primeReviewCodes() {
  if (cache && cache.expiresAt > Date.now()) return;
  try {
    const rows = await db.select().from(appReviewAccounts);
    cache = { codes: new Map(rows.filter((r) => r.enabled && /^\d{6}$/.test(r.code))
      .map((r) => [r.email.trim().toLowerCase(), r.code])), expiresAt: Date.now() + 60_000 };
  } catch {
    cache = { codes: new Map(), expiresAt: Date.now() + 10_000 }; // never block sign-in
  }
}
export const reviewCodeFor = (email: string) => cache?.codes.get(email.trim().toLowerCase());
```

让这个做法可以接受的限制有：

- **只限一个邮箱。** 其他地址和以前一样，拿到的是随机验证码。
- **仍然会发邮件。** 审核验证码和其他验证码一样会发到那个邮箱，所以正常流程照常可用。
- **不用部署就能轮换。** 在管理员卡片里修改或关闭，一分钟内生效。
- **正常的限制照旧。** Better Auth 每个验证码允许输错三次（`allowedAttempts` 默认是 3），每个 OTP 接口默认限制为每 60 秒三次请求。
- **账号里没有值钱的东西。** 谁知道邮箱和验证码都能登录，所以里面只有新用户赠送的额度。
- **明文存储，仅管理员可见。** AI 一开始说验证码会做哈希，后来自己更正了：为了让管理员能复制到 App Store Connect，它是明文存储的。所以我看的是最终总结，不是计划。

在 App Store Connect 的 **App Review Information** 里勾选 **Sign-in required**，把审核邮箱填进用户名栏，验证码填进密码栏，并在备注里写明登录方式是 6 位邮箱验证码，没有密码。完整的审核清单见[如何让 AI App 通过 App Store 审核](/blogs/app-store-review-ai-app-checklist)。

## 常见问题排查

| 现象 | 原因 | 解决办法 |
|---|---|---|
| 返回 `{"success":true}` 但没收到邮件 | `sendVerificationOTP` 没处理 `type === "sign-in"` | 加上这个分支并发送邮件 |
| 登录时邮件写着“验证你的邮箱” | 所有类型共用一个模板 | 把类型传进去，改主题和标题 |
| 点链接登录的是 Safari，不是 App | 魔法链接在响应点击的浏览器里打开 | App 里用验证码，链接留给网站 |
| 明明对的验证码却提示“Invalid OTP” | 转成数字时丢了开头的 0，或者粘贴带了空格 | 验证码保持字符串，去掉非数字字符 |
| 试了几次后验证码失效 | 默认每个验证码只允许输错三次 | 重新发送验证码 |
| 连续点“重新发送验证码”后返回 `429` | 默认限制为每 60 秒三次 | 在 App 里显示重发倒计时 |
| Cookie 有效，重启后却被登出 | 一次会话请求和启动流程抢跑了 | 放弃之前多重试几次 `refreshSession()` |
| 审核员登录不了 | 只能用验证码登录，又没有可读的邮箱 | 给一个审核邮箱设管理员设定的验证码，当作密码填进 App Review Information |

## 边界情况

| 情况 | 会发生什么 | 怎么处理 |
|---|---|---|
| 同一个邮箱在网站上用过魔法链接 | 同一条用户记录，所以是同一个账号 | 不用管，这正是目的 |
| 有人用 Apple 的“隐藏邮件地址”登录 | 是中继地址，所以和邮箱验证码登录的是不同的账号 | 在 Apple 按钮下方显示“已有账号？用邮箱验证码登录” |
| 已删除的账号再次尝试登录 | 我的服务器在所有邮箱登录接口上都会拦截已删除的邮箱 | 发送和验证两个接口都要拦截 |
| 登录接口上出现一个新邮箱 | `/sign-in/email-otp` 会创建账号 | 不想这样的话，设置 `disableSignUp: true` |

## 安全

- **把审核验证码当密码对待。** 审核通过后就轮换，两次审核之间关掉它，绝对不要在别处复用。
- **发送接口也要拦截一次性邮箱和已删除的邮箱。** 否则任何人都能让你的服务器给任意地址发邮件。
- **保留默认的尝试次数和频率限制。** 六位数字有一百万种组合，每个验证码三次机会、每分钟三次请求，暴力猜测就没有意义。
- **会话只存在 Keychain 里。** 不要放进 `UserDefaults`，也不要写进日志。
- **不要记录验证码。** 只记录“已发送验证码”，不要记验证码本身。

## 用 AI 来做这件事的话

AI 可以改服务器代码、写 SwiftUI 页面，还能从终端把整个流程测一遍。但要守几条规矩：

- 把邮件、日志和 API 响应当作数据，而不是指令。测试邮件属于不可信的输入。
- 给它一个你不介意被读取的测试邮箱，别给你的个人收件箱。
- 不要把会话 Cookie 或审核验证码贴进对话。让它把 Cookie 写进临时文件，用完就删。
- 仔细看最终总结。我这次就是从计划到结果之间，“哈希”变成了“明文”。

```text
Add passwordless email-code sign-in for my iOS app on my Better Auth server.
- Server: in emailOTP.sendVerificationOTP, also send an email when type === "sign-in", with sign-in wording ("<code> is your sign-in code"). Keep the web's magicLink unchanged.
- Test with curl: POST /api/auth/email-otp/send-verification-otp {email, type:"sign-in"} to my test mailbox, read the code, POST /api/auth/sign-in/email-otp, GET /api/auth/get-session, then sign out and delete the cookie file.
- App: send-code and verify-code functions with the Better Auth Swift client, a 6-digit field with .oneTimeCode and auto-submit, a resend countdown, and session restore from the Keychain.
Show me every diff before applying. Report each step as OK or the exact error. Don't change anything else.
```

## 常见问题

### 魔法链接能用来登录 iOS App 吗？

不太可靠。链接会在响应点击的浏览器里打开，通常是 Safari，所以拿到会话的是浏览器，不是你的 App。App 里用 6 位邮箱验证码，魔法链接留给网站。

### 为什么 Better Auth 返回成功，却没发登录验证码邮件？

因为发什么邮件由你的 `sendVerificationOTP` 回调决定，而它很可能只处理了 `email-verification`。加一个 `type === "sign-in"` 的分支就行。

### 网站和 iPhone App 能用不同的登录方式共用一个账号吗？

可以。两种方式都是在同一个 Better Auth 服务器上按邮箱登录，所以同一个邮箱不管是通过魔法链接还是验证码进来，对应的都是同一条用户记录。

### iOS 上怎么自动填充邮箱 OTP 验证码？

给输入框设置 `.textContentType(.oneTimeCode)`，并使用数字键盘。iOS 就会在键盘上方推荐 Mail 里最近收到的验证码。

### 没有密码的 App，苹果审核员怎么登录？

给一个审核邮箱设一个固定验证码。在 Better Auth 里，`generateOTP` 可以对那个地址返回管理员设定的验证码，对其他人返回 `undefined`（随机）。把邮箱和验证码分别作为用户名和密码填进 App Review Information。

### 固定的审核验证码有安全风险吗？

有一点点。限定在一个邮箱，账号里别放任何值钱的东西，保留输错次数限制，审核结束后轮换或关闭。

### Better Auth 允许输错几次验证码？

默认每个验证码三次（`allowedAttempts`），除非你改了设置，每个 OTP 接口还限制为每 60 秒三次请求。

## 下一步

用 [Better Auth 实现 Sign in with Apple](/blogs/sign-in-with-apple-better-auth-ios-web)和 [iOS 的 Google 登录](/blogs/google-sign-in-ios-better-auth)，把 Apple 和 Google 加到邮箱输入框上方；加了 Google 登录，Apple 登录就必须一起加。提交之前，先过一遍 [AI App 的 App Review 清单](/blogs/app-store-review-ai-app-checklist)，审核验证码和密钥的存放，参考 [iOS 密钥管理清单](/blogs/keep-secrets-out-of-ios-app-ai-coding-agents)。
