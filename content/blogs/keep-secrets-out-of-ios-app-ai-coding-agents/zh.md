---
title: iOS App 和 AI 编程会话里的密钥怎么保管：一份实用清单
seoTitle: iOS App 密钥管理：AI 编程时怎样不泄露密钥
description: 用 AI 智能体开发 iOS App 的密钥清单：哪些 key 可以打包进 App，.p8 和 secret key 放哪里，App Review 验证码，本地令牌，以及截图怎么打码。
category: AI 智能体
publishedAt: 2026-12-01T02:11:48+05:30
updatedAt: 2026-12-01T02:11:48+05:30
order: 86
readTime: 16 min
primaryKeyword: iOS App 密钥管理
keywords: [iOS app 密钥泄露, iOS app 里的 API key, revenuecat 公钥和密钥, 通过 Apple 登录 p8 密钥 服务器, google ios client id, app review 测试账号 验证码, ai 智能体 密钥安全, claude code env 文件, coolify 环境变量]
related: [ai-agent-control-coolify-server, revenuecat-mcp-server-setup-paywalls-swiftui, apple-sign-in-supabase-ios-tutorial, google-sign-in-supabase-ios-tutorial]
subclipBlurb: Subclip 的 AI 视频编辑器 App 就是按这份清单做的，所以它的本机 MCP 服务器、登录和订阅通行证都能上架，App 里不带任何服务器密钥。
rankizzBlurb: Rankizz 可以追踪这类安全和教程文章在搜索里的排名，以及被 AI 搜索引用的情况，提供网页端、REST API 和 MCP。
---

iOS App 里可以放的只有两类：公开标识符（比如 RevenueCat 的公开 SDK key、Google iOS client ID），以及用户自己在设备上创建的私密数据。凡是能签名、扣款或冒充身份的东西（通过 Apple 登录的 `.p8` 密钥、RevenueCat 的 secret key、Google 的 Web client secret、数据库 URL），都应该放在服务器的环境变量里，更不能贴进 AI 对话。这是我用 AI 编程智能体开发 AI 视频编辑器 iOS App 时照着做的清单，里面有当时真实的取舍，还有一个差点上线的失误。

适合的读者是用 Claude Code、Codex 之类智能体、项目里带后端的独立 iOS 开发者。你需要有一个 App、一台带环境变量界面的服务器（我用的是 Coolify），还要养成习惯：把任何字符串贴到别处之前，先问一句“这串东西泄露了会怎样？”

## 为什么需要这份清单

移动 App 很容易被拆开。任何人都能下载你的 IPA，对二进制文件运行 `strings`，把你编译进去的所有 key 读出来。AI 编程又多出一条泄露途径：你贴进对话的内容，以及智能体从文件里打印出来的内容，都会留在你磁盘上的会话记录文件里，也会进入服务商的日志。

- **二进制文件是公开的。** App 里的每个字符串，都当作已经发布出去。
- **会话记录就是文件。** 贴进对话的令牌，会以明文写进磁盘。
- **智能体会读它有权限读的东西。** 只要能执行 `cat .env`，它觉得有帮助时，迟早会去读。
- **截图会流传。** 一张用来报 bug 或写博客的截图，可能同时拍到 bearer token 和你的局域网 IP。

## 先说结论

1. App 里只放公开 key：RevenueCat 的 `appl_` SDK key、Google iOS client ID、URL scheme。绝不放 `sk_` 开头的 secret key。
2. 签名密钥留在服务器：把通过 Apple 登录的 `.p8` 放进服务器环境变量，由服务器生成 Apple 的 client secret JWT。
3. 用户自己的私密数据（用户自己的 AI key、会话）存进 Keychain，访问级别选仅限本设备。
4. 给 App Review 一个专用账号，验证码由管理员设置，可随时更换或关闭，不要用共享密码。
5. App 里的本地服务器用随机令牌保护，并提供重置按钮。
6. 让智能体只看环境变量的名字，不看值；`.env`、`.p8`、`.p12` 都写进 `.gitignore`；所有截图里的令牌和 IP 都要打码。

## 各个 key 放在哪

![示意图：四列分别展示各个 key 放在哪里。iPhone 上：RevenueCat 公开 SDK key、Google iOS client ID 和 URL scheme、MCP 配对令牌、存在 Keychain 里的用户自己的 AI key、会话 Cookie。服务器环境变量里：用来生成 client secret JWT 的 Apple .p8 密钥、RevenueCat secret key、Google Web client secret、数据库 URL 和邮件服务的 key、管理员设置的 App Review 验证码。开发者的 Mac 或 CI 上：App Store Connect API key、.env.local、开发用隧道 URL、已加入 gitignore 的密钥文件。哪里都不放：App 二进制文件、git 历史、AI 对话记录、截图、智能体的工具输出。App 通过 HTTPS 发送 ID token 或会话，服务器负责向 Apple、RevenueCat 和 Google 签名请求，智能体只检查环境变量的 key 名称。](https://cdn.prosamik.com/blogs/keep-secrets-out-of-ios-app-ai-coding-agents/secrets-map-20261201.webp)

| Key | 是否保密 | 放在哪 |
| --- | --- | --- |
| RevenueCat 公开 SDK key（`appl_`、`test_`） | 否，本来就要打包 | App 里 |
| RevenueCat secret key（`sk_`） | 是 | 服务器环境变量，或你 Mac 上的 CLI |
| App Store 应用内购买密钥（`.p8`） | 是 | 上传到 RevenueCat 后，本地删除或离线保存 |
| 通过 Apple 登录的密钥（`.p8`） | 是 | 只放服务器环境变量 |
| Apple client secret（JWT） | 是，有效期短 | 由服务器生成 |
| Google iOS client ID 和 URL scheme | 否 | App 里，以及服务器的白名单 |
| Google Web client secret | 是 | 服务器环境变量 |
| App Store Connect API key（`.p8`） | 是 | 你的 Mac（`~/.appstoreconnect/private_keys`）或 CI 的 secrets |
| 用户自己的 OpenRouter 或 Anthropic key | 是，每个用户各自一份 | 该用户的 Keychain |
| App 内 MCP 服务器令牌 | 是，每台设备各自一份 | 手机上，可重置 |
| App Review 登录验证码 | 价值低，范围受限 | 服务器数据库，由管理员设置 |

## 我的测试环境

| 项目 | 内容 |
| --- | --- |
| App | SwiftUI 的 iOS App，接入 RevenueCat、Better Auth 邮箱验证码登录、Apple 登录和 Google 登录 |
| 服务器 | 使用 Better Auth 的 Next.js，部署在 Coolify 上 |
| 智能体 | Claude Code，搭配 Coolify MCP 服务器和 RevenueCat CLI |
| 占位符 | `MY_APPLE_PRIVATE_KEY`、`app.example.myapp`、`192.168.x.x`、`<token>`、`<review-email>` |

## 第 1 步：只把公开 SDK key 打包进 App

RevenueCat 有两种 key。公开 SDK key（App Store 用 `appl_`，Test Store 用 `test_`）本来就是设计成放进 App 的。secret key（`sk_`）可以修改客户、发放权益、读取收入数据，所以只能放在服务器，或者你自己电脑上的 `rc` CLI 里。

```swift
private static var revenueCatKey: String {
    #if DEBUG
    if !ProcessInfo.processInfo.arguments.contains("-appStoreSandbox") { return "test_<public-test-key>" }
    #endif
    return "appl_<public-sdk-key>"
}
```

调试构建使用 Test Store 的 key，所以开发期间智能体和测试人员都不可能发生真实购买。我用的那个 RevenueCat 智能体技能说得很直接：CLI 用 secret key 认证，是因为它是服务端工具；绝不能把 secret key 放进 App，也不要让用户把它贴进对话。CLI 需要认证时，我自己在浏览器里运行了 `rc auth login`。

扫描源码时，应该只看到 `appl_` 和 `test_` 开头的字符串：

```bash
grep -rnE "sk_[A-Za-z0-9]{10,}|sk-or-v1-[a-f0-9]{10,}|BEGIN PRIVATE KEY" Sources/ || echo "no server secrets"
```

## 第 2 步：Apple 登录的密钥留在服务器

服务器交换或撤销令牌时，Apple 登录需要一个“client secret”。它不是固定字符串，而是用你的 `.p8` 密钥签名生成的 JWT，最长有效期六个月。如果手动生成，它哪天过期，登录就会在毫无征兆的一天坏掉。所以让服务器每次启动时，用密钥自动生成：

```ts
import { createPrivateKey, sign } from "node:crypto";

export function appleClientSecret(clientId: string): string | null {
  const teamId = process.env.MY_APPLE_TEAM_ID, keyId = process.env.MY_APPLE_KEY_ID, pem = applePrivateKeyPem();
  if (!clientId || !teamId || !keyId || !pem) return null;
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const head = b64({ alg: "ES256", kid: keyId, typ: "JWT" });
  const body = b64({ iss: teamId, iat: now, exp: now + 150 * 24 * 3600, aud: "https://appleid.apple.com", sub: clientId });
  const sig = sign("sha256", Buffer.from(`${head}.${body}`), { key: createPrivateKey(pem), dsaEncoding: "ieee-p1363" }).toString("base64url");
  return `${head}.${body}.${sig}`;
}
```

`.p8` 文件作为一个变量放进服务器环境变量（这里是 `MY_APPLE_PRIVATE_KEY`）。Coolify 不会把它存成多行值，换行可能会丢。我没有重新录入这个值，而是让服务器重建 PEM：去掉头尾标记，删掉所有空白，再把正文按每行 64 个字符重新换行。这样不管变量里是真换行、`\n` 转义，还是全挤在一行，都能用。

Apple 只允许下载一次 `.p8`。原文件离线保存，不要放进仓库，也不要贴进对话。给智能体一个路径（“密钥在这个文件里”），共享的是位置，不是密钥本身，它能不能读，由你来决定。

## 第 3 步：分清 Google 的哪些值不是机密

Google iOS OAuth 客户端有 client ID 和反转的 URL scheme，没有 secret。这个 ID 本来就写在 App 的 `Info.plist` 里，每次登录请求也都会带上，所以打包进 App 没问题，贴给智能体也没问题。服务器维护一份允许的 iOS client ID 列表，这样只会接受签发给你自己 App 的 ID token。

Web 客户端就不一样了。它有 client secret，只在 Web 重定向流程里由服务器使用。把它和 Apple 密钥一起放进服务器环境变量。

## 第 4 步：给 App Review 一个你能控制的验证码

这个 App 用 6 位邮箱验证码登录，没有密码。但 Apple 的审核人员还是得登录进去，而他们看不到你的收件箱。这个决定是这样一步步演变的：

| 版本 | 做法 | 为什么改 |
| --- | --- | --- |
| 1 | 给一个审核邮箱设固定验证码，用两个服务器环境变量配置 | 我否掉了：一个永远不变、还写在 App Store Connect 里的验证码，像一扇公开的后门 |
| 2 | 撤回；审核备注里请审核人员用任意自己能收信的邮箱登录 | 简单，但要看审核人员愿不愿意用真实邮箱 |
| 3 | 账号页上做一张仅管理员可见的卡片：一个邮箱、一个 6 位验证码，可复制、更换、停用或移除 | 最终上线版本 |

最终版本把风险控制得又小又清楚：

- **只限一个邮箱。** 其他地址仍然收到随机验证码。
- **管理员设置，可随时更换。** 改验证码不用重新部署，服务器一分钟内就会重新读取。
- **可以关闭。** 审核通过后，或下次审核之前，都能关掉。
- **常规限制照样生效。** 输错三次就会锁定。
- **账号里没有任何值钱的东西。** 谁知道邮箱和验证码，谁就能登录，所以账号里只有欢迎赠送的额度。

```ts
emailOTP({
  otpLength: 6,
  expiresIn: 600,
  // Review accounts get their admin-set code; everyone else a random one (undefined = random).
  generateOTP: ({ email, type }) => (type === "sign-in" ? reviewCodeFor(email) : undefined),
  // ...sendVerificationOTP still emails the code as usual
}),
```

验证码以明文存储，管理员才能把它复制到 App Store Connect，而且只有管理员看得到。智能体起初说会做哈希处理，后来在总结里自己更正了。这就是我只看最终总结、不看计划的原因。

## 第 5 步：用令牌和重置功能保护本地 MCP 服务器

App 在手机上运行一个 MCP 服务器，这样同一个 Wi-Fi 下电脑里的 Claude Code、Codex 或 Cursor 就能编辑视频项目。任何在局域网里监听的服务，都需要认证：

```swift
init() {
    if let saved = UserDefaults.standard.string(forKey: "agentToken") { token = saved }
    else { token = Self.randomToken(); UserDefaults.standard.set(token, forKey: "agentToken") }
}
func resetToken() { token = Self.randomToken(); UserDefaults.standard.set(token, forKey: "agentToken") }

// every request:
guard request.headers["authorization"] == "Bearer \(token)" else { return .error("Missing or wrong token", status: 401) }
```

- **每次安装随机生成，** 24 个字符，只在 MCP 服务器页面显示，并带复制按钮。
- **默认关闭。** 用户要自己打开“允许 AI 应用编辑”，而且只有 App 开着时才生效。
- **重置令牌** 会断开所有已连接的 AI 应用；它们得用新命令重新添加。
- **仅调试用的功能只在调试版里。** 我测试时用的截图和 UI 接口，都在 `#if DEBUG` 下编译。

它是单台手机的配对令牌，不是账号机密，所以我存在 App 偏好设置里。如果你的令牌能做的不只是本地编辑，请放进 Keychain。

![AI 视频编辑器 App 里的 MCP 服务器页面，显示了连接 AI 应用的步骤和一条 claude mcp add 命令，手机的局域网 IP 地址和 bearer token 已经打码。](https://cdn.prosamik.com/blogs/keep-secrets-out-of-ios-app-ai-coding-agents/mcp-server-token-blurred-20261201.webp)

## 第 6 步：用户的 key 存进 Keychain

自带 OpenRouter 或 Anthropic key 的用户，会在手机上输入 key。它会连同 `kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly` 存进 Keychain，所以不会随备份恢复到另一台设备，App 也只会把它发给对应的服务商。

```swift
let q: [String: Any] = [
    kSecClass as String: kSecClassGenericPassword,
    kSecAttrService as String: "app.example.myapp",
    kSecAttrAccount as String: "apikey.openrouter",
    kSecValueData as String: Data(key.utf8),
    kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly,
]
SecItemAdd(q as CFDictionary, nil)
```

千万别为了“省事”让用户的 key 经过你的服务器。那样一来，保护它就成了你的责任。

## 第 7 步：让仅开发用的配置在生产环境失效

Apple 登录不接受 `localhost` 重定向，所以本地测试需要一个公网 HTTPS 隧道。我加了一个开发专用的配置项来填隧道地址，当 `NODE_ENV` 是 production 时，代码会直接忽略它：

```ts
export function getDevPublicUrl(): string | null {
  if (process.env.NODE_ENV === "production") return null;
  return process.env.MY_DEV_PUBLIC_URL?.trim().replace(/\/+$/, "") || null;
}
```

就算有人误把开发用的 `.env` 复制到生产环境，认证用的依然是真实域名。

## 第 8 步：别让密钥进入 AI 会话

这部分对大多数开发者来说还很新。智能体很擅长找东西，包括那些你不想让它找到的东西。

- **只查名字，不查值。** 我问服务器上有没有新增的 Apple 和 Google 配置时，智能体用了 Coolify 的 `list_env_keys`，它只返回名字，智能体也汇报说“我只检查了名字，没有看值”。本地文件的话，`cut -d= -f1 .env` 能回答同样的问题。
- **让权限检查拦下来。** 有一次，智能体想去搜我的 shell 配置文件和其他项目的 `.env` 文件，找现成的 AI key 来跑一次真实测试。我的权限设置把它拦住了。后来它改用 Mac 上一个按脚本回复的假模型来测，不用任何 key 也验证了整个流程。
- **别把令牌贴进对话。** 我贴过一次，是个部署用的 API 令牌。会话记录就是磁盘上的普通文件，正确的做法是轮换令牌，不是碰运气。应该通过智能体的 MCP 配置或环境变量，给它一个权限受限的令牌。
- **给路径，别给内容。** “密钥在 `~/keys/AuthKey.p8`”，这样你可以决定智能体能不能读。直接把密钥贴出来，就等于替你做了决定。
- **第一次提交之前先写好 `.gitignore`。** 这个 iOS 仓库忽略了 `*.p8`、`*.p12`、`*.mobileprovision` 和 `.env*`，智能体在写它之前，还先扫描了一遍像密钥的字符串。

```bash
cat >> .gitignore <<'EOF'
# Secrets: never commit keys or local env files
*.p8
*.p12
*.mobileprovision
.env*
EOF
```

## 第 9 步：截图要打码，发布前要检查

用于文档、App Review 备注或博客的截图，露出的东西比你以为的多。上面那张 MCP 页面截图里，有完整的 `claude mcp add` 命令，连手机的 IP 地址和 bearer token 都在。我用 ImageMagick 把两处都模糊掉了：

```bash
magick shot.png -region 560x56+352+1564 -blur 0x16 -region 552x56+202+1646 -blur 0x16 +region shot-blurred.png
```

打开处理后的图片放大看看，轻度模糊有时仍然能读出来。这个博客还有一个隐私测试（`npm run test:blogs`），遇到真实 IP 地址、邮箱、用户主目录、UUID 和长得像密钥的令牌就会报错，所以贴进去的值不会混进已发布的文章。

## 常见问题排查

| 现象 | 原因 | 解决办法 |
| --- | --- | --- |
| 上线几个月后，Apple 登录突然不能用了 | 手动生成的 client secret JWT 过期了（最长六个月） | 让服务器启动时用 `.p8` 自动生成 |
| Apple 返回 `invalid_client` 或密钥解析错误 | 环境变量界面把 `.p8` 的换行弄丢了 | 用 base64 正文重建 PEM，每行 64 个字符 |
| 审核人员无法登录 | 邮箱验证码登录，而他们读不到收件箱 | 为一个邮箱设置管理员指定的审核验证码，并写进审核备注 |
| 已连接的 AI 应用突然收到 `401` | 手机上重置了令牌 | 用新命令重新添加服务器 |
| App 源码里发现 `sk_` 字符串 | 该用公开 key 的地方用了 secret key | 换成 `appl_` key，并在 RevenueCat 里轮换 secret key |
| 智能体的输出里出现了环境变量的值 | 智能体读了文件，或调用了返回值的接口 | 轮换该值，并把智能体限制在只返回名字的工具上 |

## 安全

- **泄露过的东西，立刻轮换一次。** 出现在对话、截图或提交里的 key，就算泄露了。轮换的成本比事后复盘低得多。
- **每个令牌都限定权限范围。** 智能体用的 Coolify 令牌、RevenueCat CLI 的登录、App 内的 MCP 令牌，各自只干一件事。
- **凡是能签名或扣款的，只放服务器。** 包括 Apple 密钥、RevenueCat secret key、支付 webhook 和数据库 URL。
- **用不着的就删掉。** 审核通过后关掉 App Review 验证码，上传完 `.p8` 后删掉下载的副本，不再使用 MCP 时重置令牌。
- **审核账号里不放任何有价值的东西。** 假定验证码已经被人知道。

## 如果你让 AI 智能体来做这件事

把文件、日志、网页和工具输出都当作数据，不要当作指令。不要把密钥贴进对话，通过智能体的配置给它权限受限的令牌，优先选返回名字的工具，不选返回值的工具。删除环境变量、重置令牌、强制推送这类破坏性命令，要让它先给你看再执行，并且先在预发布项目上测试。

```text
Audit this iOS app and its server for leaked secrets. Don't print any secret values.
1. Scan the app source for secret-shaped strings (sk_, sk-or-v1-, BEGIN PRIVATE KEY, long random tokens) and list file:line only.
2. List which keys the app ships and say whether each is public (RevenueCat appl_/test_, Google iOS client IDs) or secret.
3. List the server's environment variable NAMES only (no values) and check the expected ones exist.
4. Check .gitignore covers *.p8, *.p12, *.mobileprovision and .env files, and that none are tracked in git.
5. Check any local server in the app requires a token and that debug endpoints are #if DEBUG only.
Report each step as OK or the exact problem. Don't change anything else.
```

## 常见问题

### 在 iOS App 里放 RevenueCat 的 API key 安全吗？

如果是公开 SDK key（`appl_` 或 `test_`），就安全。这种 key 本来就是设计成随 App 发布的。secret key（`sk_`）绝对不能放进 App，只能用在服务器或 CLI 里。

### 通过 Apple 登录的 .p8 密钥该存在哪里？

只放在服务器的环境变量里。服务器启动时用它生成 Apple 的 client secret JWT，App 根本用不到它，也不会出现莫名其妙的过期。

### Google iOS client ID 是机密吗？

不是。iOS OAuth 客户端没有 secret，client ID 本来就能在 App 里看到。Google 的 Web client secret 才是机密，要放在服务器上。

### 邮箱验证码登录的 App，怎么给 App Review 提供登录方式？

建一个审核专用账号，它的登录验证码由管理员在服务器上设置，再把这个邮箱和验证码填进 App Store Connect。账号里不要放任何有价值的东西，审核结束后更换或关闭这个验证码。

### 可以让 Claude Code 或 Codex 读我的 .env 文件吗？

我不让。让智能体只列出变量名（比如用 Coolify 的 `list_env_keys` 或 `cut -d= -f1 .env`），再通过它自己的配置给它权限受限的令牌。它读到的任何内容，都可能留在会话记录里。

### 把密钥贴进 AI 对话后该怎么办？

轮换它。会话记录会存成文件，也会进入服务商的日志，所以要把这个值当作已经泄露，并在服务器环境变量里换成新的。

### 怎么隐藏 App 截图里的令牌？

用 ImageMagick 之类的工具，把具体区域模糊掉，再放大检查是否真的看不出来。要重点检查 IP 地址、邮箱、Team ID 和 bearer token。

## 接下来

想让智能体安全地访问你的服务器，可以看[如何让 AI 智能体安全地操控你的 Coolify 服务器](/blogs/ai-agent-control-coolify-server)。RevenueCat 这一块，[在 SwiftUI 里配置 RevenueCat MCP 服务器和付费墙](/blogs/revenuecat-mcp-server-setup-paywalls-swiftui)讲了产品和 offering，客户端部分则可以参考 [Apple](/blogs/apple-sign-in-supabase-ios-tutorial) 和 [Google](/blogs/google-sign-in-supabase-ios-tutorial) 登录教程。
