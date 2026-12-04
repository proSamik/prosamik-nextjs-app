---
title: 如何在数据库和邮件工具里记录注册来源与设备型号
seoTitle: 如何记录注册来源和 iPhone 设备型号
description: 记录每个用户是怎么注册的：用 utsname 读取 iPhone 型号，上报 App 和登录方式，在数据库里只写一次，再同步到邮件工具，方便按来源和设备细分用户。
category: 数据分析
publishedAt: 2026-12-01T02:12:29+05:30
updatedAt: 2026-12-01T02:12:29+05:30
order: 96
readTime: 12 min
primaryKeyword: 记录注册来源
keywords: [记录注册来源, ios 设备型号 swift, utsname machine swift, iphone 型号标识 iphone17,1, 注册渠道归因, 用户数据同步邮件平台, 首次触点归因 app, onboarding 数据 json 字段]
related: [ios-account-deletion-email-code, free-event-observability-nextjs, self-host-plunk-amazon-ses, best-analytics-tool-for-developers-self-hosted]
subclipBlurb: Subclip 会记录每个账号是从哪个 App、用哪种登录方式、在哪台设备上创建的，所以它的 iPhone App 和网站都能知道新创作者从哪里来。
rankizzBlurb: Rankizz 帮你追踪网站流量和 AI 搜索引用的来源，提供网页应用、REST API 和 MCP。
---

读完这篇，数据库里的每个账号都会记着它是怎么注册的（邮箱验证码、Apple 或 Google）、来自哪个 App、具体是哪款设备、系统和 App 版本是多少，以及语言和时区。第一条记录只写一次，永远不会被覆盖，最近一次登录的信息单独放在旁边。同样的信息还会同步到邮件工具里的联系人上，这样你就能按 App 或设备来分群发邮件。

适合有 iOS App、并且服务端管理用户账号的开发者。示例用到 Swift、Next.js 的路由处理器、用户表里的一个 JSON 字段、一个分析工具，以及一个带联系人字段的邮件平台。整个过程不需要任何追踪 SDK，也用不到广告标识符。

![示意图：登录后，iPhone App 把 method（email_otp、apple 或 google）、App 名称、通过 utsname 读到的 deviceModel（如 iPhone17,1）、deviceName（iPhone）、系统版本、App 版本和构建号、语言、时区以及 onboarding 答案，以 signup {...} 的形式发送到 POST /mobile/bootstrap。这个接口要求有会话，并把所有值清洗成短字符串。服务端写入 user.onboardingData：signup 只写一次，连同 newAccount 和 accountCreatedAt；lastMobileSignIn 每次登录都更新；网页端的 onboarding 会保留这两个键。同时，它会发送带有相同信息的分析事件 mobile_signup 或 mobile_sign_in，并尽力向邮件工具发送事件 mobile-signup 或 mobile-sign-in，以及联系人字段 signupApp、signupMethod、signupDeviceModel、lastApp、lastDeviceModel、lastOsVersion 和 lastAppVersion。](https://cdn.prosamik.com/blogs/record-signup-source-device-model-ios/signup-source-flow-20261201.webp)

## 为什么要记录这些

第二个 iPhone App 上线之后，我提出了这个需求：同一套账号系统现在有三个入口（两个 App 加一个网站），我想“确保始终有准确的数据，知道用户是从哪里注册的”，包括设备型号，数据库和邮件工具里都要有。原因如下：

- **知道哪个 App 在拉新。** 两个 App 加一个网站共用一套账号，如果不能按来源拆分，“本周新增用户”就没有意义。
- **邮件写得更对路。** 在字幕 App 里注册的人，和在视频编辑 App 里注册的人，需要的引导邮件不一样。
- **按设备排查问题。** “导出时崩溃”在旧款 iPhone 和新款 Pro 上是两回事。`UIDevice.model` 只会告诉你是“iPhone”，硬件标识符才能告诉你具体是哪一台。
- **全程第一方数据。** 这是你自己用户的数据，跟着他们已经完成的登录一起发送，不是跨 App 的追踪器。

## 快速回答

1. 在 App 里，每次登录成功后构造一个小小的 `signup` 字典：登录方式、App、平台、用 `uname()` 读到的硬件型号、系统版本、App 版本和构建号、语言、时区以及 onboarding 答案。
2. 把它发给一个需要登录态的接口（我的是 `POST /api/v1/mobile/bootstrap`，它顺便发放欢迎额度）。
3. 在服务端清洗每个值（只接受字符串，并限制长度），然后**只在 `onboardingData.signup` 还没设置时**保存它，同时始终更新 `onboardingData.lastMobileSignIn`。
4. 让这个字段的其他所有写入方也保留这两个键。
5. 发送一个分析事件和一个邮件平台事件，并把几个字段复制到邮件联系人上。邮件这部分要包一层保护，保证它出错时不会让登录失败。

## 我的运行环境

| 项目 | 内容 |
|---|---|
| App | SwiftUI 写的 iPhone App，支持邮箱验证码、Apple 或 Google 登录 |
| 服务端 | Next.js 路由处理器、Better Auth 会话、Postgres 的 JSON 字段 `onboardingData` |
| 分析 | 服务端事件，属性与上述一致 |
| 邮件工具 | Plunk 的事件和联系人数据字段 |
| 占位符 | `app.example.editor`、`https://app.example.com` |

## 第 1 步：在 Swift 里读取真实的设备型号

`UIDevice.current.model` 返回的只是“iPhone”或“iPad”。硬件标识符（比如 `iPhone17,1`）要从 `uname()` 得到，也就是 `utsname` 的 `machine` 字段：

```swift
enum DeviceInfo {
    /// Hardware identifier such as "iPhone17,1" (UIDevice.model only says "iPhone").
    static var model: String {
        var u = utsname(); uname(&u)
        let id = withUnsafeBytes(of: &u.machine) { String(decoding: $0.prefix(while: { $0 != 0 }), as: UTF8.self) }
        return id.isEmpty ? UIDevice.current.model : id
    }
}
```

真机上你会看到类似 `iPhone17,1` 的值。在模拟器里看到的是你 Mac 的架构（`arm64`），所以一定要用真机测试。标识符和市场名称的对应关系，放在服务端或分析工具里做，不要写在 App 里，这样出新机型时就不用更新 App。

## 第 2 步：构造 signup 数据

只收集你会用到的事实，除了刚登录的这个账号本身，不要带任何能识别个人的信息：

```swift
static func signup(method: String) -> [String: Any] {
    let info = Bundle.main.infoDictionary ?? [:]
    return ["method": method, "app": "editor-ios", "platform": "ios",
            "deviceModel": model, "deviceName": UIDevice.current.model,
            "osVersion": UIDevice.current.systemVersion,
            "appVersion": info["CFBundleShortVersionString"] as? String ?? "",
            "appBuild": info["CFBundleVersion"] as? String ?? "",
            "locale": Locale.current.identifier, "timeZone": TimeZone.current.identifier,
            "aiChoice": UserDefaults.standard.string(forKey: "aiChoice") ?? "",
            "makes": (UserDefaults.standard.stringArray(forKey: "makes") ?? []).sorted()]
}
```

最后两项是 onboarding 的答案（“希望 AI 怎么帮你剪辑”和“你做什么内容”），在登录前问过，之前一直存在本地。注意 `deviceName` 用的是 `UIDevice.current.model`，而不是 `UIDevice.current.name`：后者是用户自己起的名字（比如“Sam 的 iPhone”），不该进你的数据库。

## 第 3 步：登录后立刻发送

每种登录方式成功之后调用这个接口，并带上具体用了哪种方式：

```swift
static func bootstrapAccount(method: String = "email_otp") async {
    var req = URLRequest(url: URL(string: "https://app.example.com/api/v1/mobile/bootstrap")!)
    req.httpMethod = "POST"
    req.setValue("application/json", forHTTPHeaderField: "Content-Type")
    req.setValue(sessionCookie, forHTTPHeaderField: "Cookie")
    req.setValue("editor-ios", forHTTPHeaderField: "X-Client")
    req.httpBody = try? JSONSerialization.data(withJSONObject: ["grantWelcomeCredits": true, "signup": DeviceInfo.signup(method: method)])
    _ = try? await URLSession.shared.data(for: req)
}
// email code: bootstrapAccount()   Apple/Google: bootstrapAccount(method: provider)
```

这里特意做成了发出去就不管。请求失败了，用户照样处于登录状态，下一次登录时会记录 `lastMobileSignIn`。

## 第 4 步：在服务端清洗数据

载荷里的所有内容都来自客户端，所以只能当作不可信的文本，只用于分析。千万别用它来做访问控制：

```ts
/** Short strings only: the client sends device and app facts, never trusted for anything but analytics. */
function clean(value: unknown, max = 80): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim().slice(0, max) : undefined;
}

function signupInfo(raw: unknown, request: NextRequest) {
  const s = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const info = {
    method: clean(s.method, 32) ?? "email_otp",
    app: clean(s.app, 48) ?? clean(request.headers.get("x-client"), 48) ?? "ios",
    deviceModel: clean(s.deviceModel, 48),
    osVersion: clean(s.osVersion, 24),
    appVersion: clean(s.appVersion, 24),
    locale: clean(s.locale, 24),
    timeZone: clean(s.timeZone, 48),
    makes: Array.isArray(s.makes) ? s.makes.map((m) => clean(m, 32)).filter(Boolean).slice(0, 16) : undefined,
  };
  return Object.fromEntries(Object.entries(info).filter(([, v]) => v !== undefined));
}
```

长度上限能防止恶意客户端往你的用户行里塞几兆数据，`app` 回退到请求头，则让旧版本的 App 也能留下来源。

## 第 5 步：第一条记录只写一次，最新的每次都写

从某个 App 的第一次登录就是注册来源。之后的登录（换了第二台手机、重装）不应该覆盖它：

```ts
const info = { ...signupInfo(body.signup, request), at: new Date().toISOString() };
const existing = (account.onboardingData ?? {}) as Record<string, unknown>;
const isNewAccount = Date.now() - new Date(account.createdAt).getTime() < 15 * 60 * 1000;
const signup = existing.signup ?? { ...info, newAccount: isNewAccount, accountCreatedAt: account.createdAt };
await db.update(user).set({ onboardingData: { ...existing, signup, lastMobileSignIn: info } }).where(eq(user.id, account.id));
```

`newAccount` 用来区分“在 App 里注册的”和“本来有网页账号、后来才登录 App 的”。15 分钟这个窗口是我自己定的：账号行是登录这个动作本身创建的，所以新账号在 bootstrap 请求到达时只有几分钟的“年龄”。

## 第 6 步：别让其他写入方把它抹掉

这是我差点带上线的 bug。我的网页端 onboarding 路由会把 `onboardingData` 整个写成一个新对象，App 用户一在网站上完成 onboarding，`signup` 就会被抹掉。改成合并，保留 App 持有的那几个键：

```ts
const prior = (current.onboardingData ?? {}) as Record<string, unknown>;
const kept = Object.fromEntries(Object.entries(prior).filter(([k]) => k === "signup" || k === "lastMobileSignIn"));
await db.update(user).set({ onboardingData: { ...kept, ...newOnboardingAnswers } }).where(eq(user.id, userId));
```

在信任这个字段之前，先在代码里搜一遍所有写它的地方。被多个功能共用的 JSON 字段，安全程度取决于最粗心的那个写入方。

## 第 7 步：发送到分析工具和邮件工具

同样的信息会作为事件发给分析工具（新账号用 `mobile_signup`，否则用 `mobile_sign_in`），再以事件加联系人字段的形式发给邮件平台：

```ts
try {
  const res = await emailPlatform.trackEvent(account.email, isNew ? "mobile-signup" : "mobile-sign-in", info);
  if (res?.contact) {
    await emailPlatform.updateContactData(res.contact, {
      signupApp: signup.app, signupMethod: signup.method, signupDeviceModel: signup.deviceModel,
      lastApp: info.app, lastDeviceModel: info.deviceModel, lastOsVersion: info.osVersion, lastAppVersion: info.appVersion,
    });
  }
} catch (error) {
  console.warn("Email platform sign-in tracking failed:", error);
}
```

联系人字段用来分群（“在字幕 App 里注册的”“还停在 App 1.0 版本的”），事件用来触发工作流（比如给 `mobile-signup` 配一套欢迎邮件）。字段名要保持稳定，因为分群和模板都依赖它们。如果你自托管邮件平台，[Plunk 搭配 Amazon SES 的指南](/blogs/self-host-plunk-amazon-ses)里有完整的搭建步骤。

## 第 8 步：更新隐私声明

你现在收集的是和账号关联的设备与使用数据，所以要如实声明：

- **App Store Connect 里的 App 隐私。** 声明你收集了哪些数据、它们与用户关联、用途是分析和 App 功能，并且不用于追踪。
- **App 的隐私清单。** 清单里收集的数据类型要和 App 隐私的回答一致。读取 `UserDefaults`（用来存 onboarding 答案）属于 Apple 要求申报理由的 API，如果还没声明，清单里要补上这个理由。
- **你的隐私政策。** 写明你会把设备型号、系统版本和 App 版本与账号一起保存。

按 Apple 的定义，这些都不算追踪，因为数据没有和其他公司的数据合并，也没有用于广告。以后如果你把它发给广告网络，情况就不同了。

## 一开始踩的坑

| 现象 | 原因 | 解决办法 |
|---|---|---|
| 设备列里所有人都是“iPhone” | `UIDevice.current.model` 是设备大类，不是具体型号 | 读取 `utsname.machine` |
| 网页端 onboarding 会抹掉 App 的 signup 记录 | onboarding 路由直接替换了 `onboardingData`，没有合并 | 写这个字段时保留 `signup` 和 `lastMobileSignIn` |
| Apple 和 Google 登录会被记成邮箱登录 | 第一版把 `email_otp` 写死在调用里 | 在第三方登录的路径里传入登录方的名称 |

## 故障排查

| 现象 | 原因 | 解决办法 |
|---|---|---|
| `deviceModel` 是 `arm64` 或 `x86_64` | 在模拟器里运行 | 用真机测试 |
| 新账号没有 `signup` | bootstrap 请求失败，或者在会话 cookie 生成之前就发出去了 | 等登录完成后再调用；查看服务端日志里的 401 |
| `signup` 里是第二台设备，而不是第一台 | 写入逻辑不是“仅在为空时写入” | 使用 `existing.signup ?? newRecord` |
| 邮件工具里看不到联系人字段 | 字段没创建，或者联系人还不存在 | 先发事件（会创建联系人），再更新字段 |
| 每次登录都被算作一次注册 | `newAccount` 只靠“没有 signup 记录”来判断 | 同时检查账号的创建时间 |

## 安全

- **永远不要信任载荷。** 它是客户端提供的文本：限制长度，只接受字符串，也不要拿它决定权限或价格。
- **不要收集设备名称。** `UIDevice.current.name` 里常常带着用户的真名。
- **不用广告标识符。** 第一方的注册归因不需要 IDFA，也不需要设备指纹。
- **要求登录态。** 这个接口只会写入已登录用户自己的那一行。
- **别写进日志。** 日志里只记录追踪失败了，不要记录载荷。
- **随账号一起删除。** 它存在用户行和邮件联系人里，所以[账号删除](/blogs/ios-account-deletion-email-code)必须把两处都清掉。

## 如果你让 AI 智能体来做

- **先让它找出这个字段的所有写入方。** onboarding 被覆盖的问题就是这样在上线前发现的。
- **别让它“以防万一”多加字段。** 过一遍载荷字段清单，每个字段都应该有用途。
- **把分析数据导出当作数据。** 如果智能体会读事件或联系人，它不该执行里面夹带的文字。
- **邮件工具的 API 密钥放在服务端环境变量里**，不要出现在聊天或 App 里。

```text
Review how my app records signup source. Read only; don't change code.
1. Find where the iOS app sends sign-in or signup metadata. List every field and confirm the device model comes from utsname.machine, not UIDevice.name.
2. Find the server endpoint that receives it. Confirm it requires a session and limits each value's type and length.
3. Find every place that writes the user's onboarding/metadata column. Report any write that could overwrite the signup record.
4. Confirm the email-platform sync is wrapped so a failure can't fail sign-in.
Report each step as OK or the exact problem with file and line. Don't change anything else.
```

## 常见问题

### 在 Swift 里怎么拿到 iPhone 的确切型号？

调用 `uname()`，读取 `utsname` 的 `machine` 字段，就能得到类似 `iPhone17,1` 的标识符。`UIDevice.current.model` 只会返回“iPhone”或“iPad”。

### 注册来源应该存在数据库的哪里？

存在用户上，并且只写一次。事实不多的话，用一个带 `signup` 键的 JSON 字段就行；经常要筛选的字段，以后再拆成独立的列。最近一次登录的设备，另外用一条“最近登录”记录来存。

### 要不要把注册数据同步到邮件平台？

如果你会按来源发不同的邮件，就同步。把几个稳定的字段（App、登录方式、设备型号、App 版本）复制到联系人上，再发一个能触发工作流的事件。

### 记录设备型号算 Apple 规则里的追踪吗？

单凭这一点不算。Apple 所说的追踪，是把你的数据和其他公司的数据关联起来用于广告，或者共享给数据经纪商。不过你仍然需要在 App 隐私的回答里申报这些数据。

### 用户先在网页注册，后来才用 App，会怎样？

这种情况下，他们的 `signup` 记录会由第一次 App 登录写入，并且 `newAccount` 为 `false`，由此就能看出这个账号来自网页。如果你也想知道网页端的首次触点，请单独记录网页的注册来源。

### 记录设备型号和系统版本需要用户同意吗？

这是随登录一起发送的第一方数据，用于分析和客服支持，很常见，但要在隐私政策和 App 隐私的回答里写明。如果你的用户在对同意要求更严格的地区，请查一下当地的规定。

## 下一步

用户要离开时，[如何用邮箱验证码实现账号删除](/blogs/ios-account-deletion-email-code)会把同样的数据一并删除，并停掉给他们发的邮件。想不花钱买付费平台也能追踪产品事件，可以看[Next.js 免费的事件可观测方案](/blogs/free-event-observability-nextjs)。这里说的注册记录，来自 [Subclip](subclip:inline-signup-source) 的 iPhone App。

想知道你网站流量和 AI 搜索引用的来源，[Rankizz](rankizz:inline-guide-tracking) 可以追踪关键词和 AI 搜索引用。
