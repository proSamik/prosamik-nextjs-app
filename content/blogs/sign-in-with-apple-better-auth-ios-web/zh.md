---
title: 一个 Better Auth 服务器搞定 iOS 应用和网站的 Sign in with Apple
seoTitle: Better Auth 接入 Sign in with Apple：iOS 和网站一起配
description: 用一个 Better Auth 服务器，让两个 iOS 应用和一个网站都支持 Sign in with Apple。涵盖 App ID 分组、Services ID、client secret JWT、邮件中继和 ngrok 本地测试。
category: Apple App Store
publishedAt: 2026-12-01T02:12:52+05:30
updatedAt: 2026-12-01T02:12:52+05:30
order: 88
readTime: 24 min
primaryKeyword: sign in with apple better auth
keywords: [better auth apple 登录, sign in with apple ios 和网站, sign in with apple app id 分组, apple services id 回调地址, apple client secret jwt, sign in with apple localhost ngrok, apple 隐藏邮件 中继 spf, sign in with apple 撤销令牌 账号删除]
related: [google-sign-in-ios-better-auth, apple-sign-in-supabase-ios-tutorial, launch-ios-app-app-store-connect-api-agent, cloudflare-tunnel-guide]
subclipBlurb: Subclip 的两个 iPhone 应用和网站共用同一套 Better Auth 服务器上的 Sign in with Apple 配置，同一个 Apple ID 在哪儿登录都是同一个 Subclip 账号。
rankizzBlurb: Rankizz 帮你追踪 Apple 和认证相关的教程在 Google 上的排名，以及有没有被 AI 搜索引用，提供网页应用、REST API 和 MCP。
---

照着这篇走完，两个 iPhone 应用和一个网站都会有“通过 Apple 继续”按钮，而且同一个 Apple ID 在这三处进入的是同一个账号。应用用 Apple 的原生弹窗，把 ID token 发给你的服务器；网站走普通的重定向。一个 Better Auth 服务器同时校验这两种方式，自己生成 Apple 的 client secret，用户删除账号时还会撤销 Apple 的登录授权，这一点 App Review 是要求的。

## 先说结论

1. **App ID：** 给两个应用都开启 Sign In with Apple。选一个做**主 App ID**，把另一个**分组**到它下面。同组的应用和网站拿到的是同一个 Apple 用户 ID。
2. 给网站创建 **Services ID**，配置主 App ID、你的域名，以及回调地址 `https://app.example.com/api/auth/callback/apple`。
3. 创建开启了 Sign in with Apple 的**密钥**。`.p8` 只能下载一次，记下 Key ID。
4. **邮件中继：** 把你的发信域名和每个发件地址都登记到 Sign in with Apple for Email Communication，否则选了“隐藏邮件地址”的用户永远收不到你的邮件。
5. **服务器：** 启动时用密钥生成 client secret JWT（ES256，`sub` = client ID），并这样配置 Better Auth 的 `apple` provider：`clientId: servicesId`，`audience: [servicesId, ...bundleIds]`。
6. **应用：** 用 `ASAuthorizationAppleIDProvider`，带上 SHA-256 哈希过的 nonce，再把 ID token 和原始 nonce 发给 `POST /api/auth/sign-in/social`。授权码也要发给服务器，这样删除账号时才能撤销。
7. **本地测试：** Apple 不接受 `localhost`。用 https 隧道，把它加进 Services ID，开发时让 Better Auth 的 base URL 指向隧道。

## 为什么所有端共用一个服务器

我的网站原来就有邮箱验证码登录和 Google 登录。给 iPhone 应用加了 Google 登录，就得再加 Apple（App Store 审核指南 4.8 要求，提供第三方登录的同时，也要提供一个同样注重隐私的登录方式）。我不想每个应用各搞一套认证：

- **一人一个账号。** 通行证、额度和同步的项目都存在服务器上。如果在第二个应用里用 Apple 登录会新建一个账号，用户在第一个应用里买的东西就全看不到了。
- **一个接口。** 两个应用和网站调用的是同一个 Better Auth 实例。再加第三个应用，只要往环境变量里加一个 bundle ID。
- **一个地方撤销。** 删除账号在服务器上执行，所以 Apple 的 refresh token 也该由服务器保管。

![示意图：iPhone 应用 A 和应用 B 发送原生 ID token，网站通过 OAuth 重定向到 /callback/provider，三者都进入同一个 Better Auth 服务器。服务器的 apple audience 是 Services ID 加两个 bundle ID，google 的 clientId 列出网页端和两个 iOS 端的客户端。通过受信任 provider 的账号关联，相同邮箱对应同一个账号。服务器向 Apple 和 Google 校验 token，并在删除账号时撤销 Apple 的 token。](https://cdn.prosamik.com/blogs/sign-in-with-apple-better-auth-ios-web/identity-architecture-diagram-20261201.webp)

图里 Google 那一半，见 [如何用 Better Auth 给 iOS 应用加 Google 登录](/blogs/google-sign-in-ios-better-auth)。

## 我的运行环境

| 项目 | 内容 |
|---|---|
| 服务器 | Next.js + Better Auth 1.6.23，Postgres 通过 Drizzle 访问，部署在 Coolify 上 |
| 应用 | 两个 SwiftUI 应用：`app.example.editor`（主）和 `app.example.captions`（被分组） |
| 网站 | `app.example.com` 和 `www.app.example.com` |
| 本地隧道 | ngrok，用预留的免费域名 `<your-subdomain>.ngrok-free.app` |
| 发信服务 | 根域名上的事务邮件服务，SPF 已配置好 |
| 占位符 | `<team-id>`、`<key-id>`，以及 `MY_APPLE_*` 这类变量名 |

## 开始之前：本文用到的值

先把这些值备齐。下面每一步都会用到，最后服务器也需要。示例值请换成你自己的。

| 内容 | 本文使用的示例值 | 真实值从哪里获取 |
|---|---|---|
| Team ID | `<team-id>`（10 个字符） | developer.apple.com，Membership details |
| 第一个应用的 bundle ID（将作为主 App ID） | `app.example.editor` | Xcode，target，General，Bundle Identifier |
| 第二个应用的 bundle ID（将被分组） | `app.example.captions` | 同样的位置，第二个应用 |
| 网站域名 | `app.example.com`（以及 `www.app.example.com`） | 你的 DNS |
| Services ID（网站的 client ID） | `app.example.web` | 第 3 步里自己起名 |
| 回调地址 | `https://www.app.example.com/api/auth/callback/apple` | 你网站上 Better Auth 的回调路径 |
| Key ID | `<key-id>`（10 个字符） | 第 4 步创建密钥时显示 |
| 发件地址 | `app.example.com` 下的 `noreply`、`hello`、`support` | 你的代码和邮件模板 |

你需要 Apple 开发者账号里的 **Account Holder** 或 **Admin** 角色。App Manager 不能编辑标识符和密钥。

## 第 1 步：给第一个应用开启 Sign in with Apple（主 App ID）

Apple 给每个人在一个团队下分配一个用户 ID，但只有同一组里的应用才能看到同一个 ID。第一个应用就是这一组的“主”。

1. 打开 **developer.apple.com**，登录后点 **Account**，再点 **Certificates, IDs & Profiles**。（直达链接：developer.apple.com/account/resources/identifiers。）
2. 在左侧菜单点 **Identifiers**。列表里显示的是 **App IDs**。
3. 点 **app.example.editor**。
4. 在 **Capabilities** 列表里滚动到 **Sign In with Apple**，勾选它。
5. 点它旁边的 **Edit**，弹出的对话框里有两个选项。
6. 选 **Enable as a primary App ID**，再点对话框里的 **Save**。
7. 点页面右上角的 **Save**，然后在关于 provisioning profile 的警告里点 **Confirm**。

你应该能看到 **Sign In with Apple** 已勾选，下面写着“Primary App ID”。如果 **Edit** 是灰的，说明复选框还没勾上。

## 第 2 步：把第二个应用分组到第一个下面

1. 回到 **Identifiers**，点 **app.example.captions**。
2. 勾选 **Sign In with Apple**，再点 **Edit**。
3. 选 **Group with an existing primary App ID**，在菜单里选 **app.example.editor**。点 **Save**。
4. 点页面右上角的 **Save**，然后点 **Confirm**。

你应该能在这个 capability 下看到“Grouped with app.example.editor”。

保存 capability 可能会让 provisioning profile 失效。只要 Xcode 能登录账号，它的自动签名会在下次构建时生成新的（登录不上会怎样，见第 9 步）。

![示意图：主 App ID app.example.editor 把 Sign in with Apple 启用为主。被分组的 App ID app.example.captions 归在它下面，网站的 Services ID app.example.web 把它当作主 App ID，并带有域名和回调地址，.p8 密钥为它配置，用来签发 client secret JWT。结果是两个应用和网站共用一个团队范围内的 Apple 用户 ID，而且主 App ID 绝对不能删除。](https://cdn.prosamik.com/blogs/sign-in-with-apple-better-auth-ios-web/apple-id-grouping-diagram-20261201.webp)

到这一步，我有两个疑问：

- **被分组的应用能比主应用先上架吗？** 能。分组只是共享配置。主应用不需要上架，甚至不需要提交，每个应用各自单独审核。我原本就打算先发被分组的那个。
- **之后能删掉主 App ID 吗？** 别删。被分组的应用和 Services ID 都依赖它。就算你永远不发那个应用，也要留着。另外，有分组应用时，把其中一个转让给别的开发者账号会更麻烦，因为 Apple 登录需要迁移。

## 第 3 步：创建并配置 Services ID（网站用）

网站没有 bundle ID，所以 Apple 给它的是 Services ID。它会成为网页端的 `client_id`。

**创建：**

1. 在 **Identifiers** 页，点标题旁边的蓝色 **+**。
2. 选 **Services IDs**，点 **Continue**。
3. 填写：
   - **Description：** `Example web sign-in`。Apple 的登录页会显示它（“Use your Apple Account to sign in to Example web sign-in”），所以起个看得懂的名字。
   - **Identifier：** `app.example.web`。
4. 点 **Continue**，再点 **Register**。

**重新找到它。** Identifiers 列表默认只显示 App ID。打开**列表右上角**的下拉框（显示 **App IDs**），切换成 **Services IDs**。我曾经琢磨了半天，以为没创建成功，其实只是被过滤掉了。

**配置：**

1. 下拉框选 **Services IDs**，点 **app.example.web**。
2. 勾选 **Sign In with Apple**，点 **Configure**，会打开“Web Authentication Configuration”对话框。
3. **Primary App ID：** 选 **app.example.editor**。
4. **先把本地测试用的地址准备好**（现在就做，省得以后再回来）。Apple 只接受公网的 `https` 地址，所以本地测试需要一个域名固定的隧道：
   - **ngrok：** 在 ngrok 控制台打开 **Domains**，领一个免费的固定域名，比如 `<your-subdomain>.ngrok-free.app`。之后运行 `ngrok http --url=<your-subdomain>.ngrok-free.app 3000`。
   - **Cloudflare Tunnel：** 创建一个具名隧道，把你自己域名下的一个主机名指向 `http://localhost:3000`，比如 `dev.app.example.com`。临时的 `trycloudflare.com` 隧道每次运行都会换一个随机名字，不适合这里。参见 [Cloudflare Tunnel 指南](/blogs/cloudflare-tunnel-guide)。
5. 点 **Website URLs** 旁边的 **+**，把生产环境和隧道一起填进去：
   - **Domains and Subdomains：** `app.example.com,www.app.example.com,<your-subdomain>.ngrok-free.app`（逗号分隔，不带 `https://`；如果你选的是 Cloudflare，就把 ngrok 的域名换成你的 Cloudflare 主机名）。
   - **Return URLs**，每行一个：
     - `https://www.app.example.com/api/auth/callback/apple`
     - `https://<your-subdomain>.ngrok-free.app/api/auth/callback/apple`
6. 依次点 **Next**、**Done**、**Continue**、**Save**。

再次点 **Configure** 时，你应该能看到所有域名和两个回调地址。隧道那几条留在生产环境里没有影响：Apple 只会重定向到你的服务器指定的回调地址，而生产服务器指定的永远是生产地址。

![Apple 为 Services ID 提供的 Web Authentication Configuration 对话框：已选中主 App ID（已打码），Domains and Subdomains 下有两个域名和一个 ngrok 域名（已打码），Return URLs 下有以 /api/auth/callback/apple 结尾的生产回调地址，以及两个 ngrok 回调地址（已打码）。](https://cdn.prosamik.com/blogs/sign-in-with-apple-better-auth-ios-web/services-id-web-config-20261201.webp)

回调地址必须是 `https`。Apple 会拒绝 `localhost` 和 IP 地址，所以隧道要现在就加进去（第 11 步会用到）。标识符必须和服务器变量完全一致：差一个字符，网站就会报 `invalid_client`。iPhone 应用完全不使用 Services ID。

## 第 4 步：创建密钥

1. 在左侧菜单点 **Keys**，再点蓝色的 **+**。
2. **Key Name：** `Example Sign in with Apple`。
3. 勾选 **Sign in with Apple**，点旁边的 **Configure**。
4. **Primary App ID：** 选 **app.example.editor**，然后点 **Save**。
5. 点 **Continue**，再点 **Register**。
6. 点 **Download**。你会得到一个名字类似 `AuthKey_<key-id>.p8` 的文件。Apple 只允许下载一次。
7. 复制页面上显示的 **Key ID**。

`.p8` 不要进 git，不要放进应用，也不要发到聊天里。它只应该放进服务器的密钥设置。弄丢了就吊销这个密钥，重新创建一个。

## 第 5 步：为“隐藏邮件地址”登记发信来源

选择“隐藏邮件地址”的用户，给你的是一个 `@privaterelay.appleid.com` 地址。Apple 只会把你登记过的来源发来的邮件，转发到他们的真实邮箱。

1. 在左侧菜单点 **Services**。
2. 在 **Sign in with Apple for Email Communication** 下点 **Configure**。
3. 点 **Email Sources** 旁边的 **+**。
4. 在 **Domains and Subdomains** 里添加你的发信域名：`app.example.com`。
5. 在 **Email Addresses** 里添加你用来发信的每个地址，一行一个。示例列表：`app.example.com` 下的 `noreply`、`hello` 和 `support`。想找出你自己的，就在代码里搜 `from:`，再检查邮件工具里每个模板的发件人。我在代码和模板里找到五个，又为客服加了第六个。
6. 点 **Next**，再点 **Register**。

你应该能在每一行旁边看到绿色的 **SPF** 对勾。红色标记表示 Apple 找不到这个域名的 SPF 记录。

![Apple 的 Configure Sign in with Apple for Email Communication 页面，列出的邮件来源有：带绿色 SPF 对勾的根域名、带红色 SPF 标记的 www 子域名，以及六个各带绿色 SPF 对勾的邮箱地址（已打码）。](https://cdn.prosamik.com/blogs/sign-in-with-apple-better-auth-ios-web/apple-email-sources-spf-20261201.webp)

**`www` 为什么显示红色 SPF。** 我把 `www.app.example.com` 也加在这里了。`www` 是指向根域名的 CNAME，而 Apple 的检查不会跟随 CNAME，所以在 `www` 本身上找不到 SPF 记录。从来不会有邮件从 `@www.` 地址发出，所以这一行没有用。点开它，选 **Remove** 删掉。别为了让它变绿就给 `www` 加 SPF 记录：`www` 该放在 Services ID 里（第 3 步），不是这里。

还有一件事要提前考虑：“隐藏邮件地址”生成的地址，和用户用邮箱验证码注册账号时用的邮箱不一样。账号关联匹配不上，这个用户就会得到第二个账号。所以我的应用在按钮下面加了一句“已有账号？用邮箱验证码登录”。

## 第 6 步：把值放进服务器的环境变量

打开你托管平台的密钥设置（Coolify：应用里的 **Environment Variables**；Vercel：**Settings, Environment Variables**；或者只在服务器上用的 `.env`），添加：

```bash
MY_APPLE_SERVICES_ID=app.example.web
MY_APPLE_TEAM_ID=<team-id>
MY_APPLE_KEY_ID=<key-id>
MY_APPLE_PRIVATE_KEY=<paste the whole .p8: open it in a text editor and copy everything, BEGIN and END lines included>
MY_APPLE_BUNDLE_IDS=app.example.editor,app.example.captions
```

这些变量都不要以 `NEXT_PUBLIC_` 开头，它们只在服务器端使用。保存后重新部署，服务器才会读到。

**继续之前先检查：**

| 检查项 | 应该是 |
|---|---|
| `MY_APPLE_SERVICES_ID` | 和第 3 步的 Services ID 完全一致 |
| `MY_APPLE_KEY_ID` | 第 4 步的 Key ID，和 `.p8` 文件名对得上 |
| `MY_APPLE_BUNDLE_IDS` | 两个 bundle ID，逗号分隔，不带空格 |
| `MY_APPLE_PRIVATE_KEY` | 以 `-----BEGIN` 开头，以 `-----END` 行结尾 |

我的托管平台把 `.p8` 存成单行的值，换行可能会丢。我没去跟界面较劲，而是让服务器不管拿到什么，都重新拼出 PEM：

```ts
export function applePrivateKeyPem(raw = process.env.MY_APPLE_PRIVATE_KEY ?? ""): string | null {
  const label = "PRIVATE KEY";
  const text = raw.replace(/\\n/g, "\n").trim();
  const body = text.replace(/-----(BEGIN|END) [A-Z ]+-----/g, "").replace(/\s+/g, "");
  if (!body) return null;
  return `-----BEGIN ${label}-----\n${body.match(/.{1,64}/g)!.join("\n")}\n-----END ${label}-----\n`;
}
```

## 第 7 步：在服务器上生成 client secret

Apple 的“client secret”不是一个固定字符串，而是你用密钥签名的 JWT，有效期最长六个月。如果你把一个现成的贴进环境变量，到期那天登录就会挂掉。我的服务器改成启动时自己生成，用的是 Node 内置的 crypto：

```ts
import { createPrivateKey, sign } from "node:crypto";

export function appleClientSecret(sub: string): string | null {
  const teamId = process.env.MY_APPLE_TEAM_ID, keyId = process.env.MY_APPLE_KEY_ID, pem = applePrivateKeyPem();
  if (!sub || !teamId || !keyId || !pem) return null;
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const head = b64({ alg: "ES256", kid: keyId, typ: "JWT" });
  const body = b64({ iss: teamId, iat: now, exp: now + 150 * 24 * 3600, aud: "https://appleid.apple.com", sub });
  const sig = sign("sha256", Buffer.from(`${head}.${body}`), { key: createPrivateKey(pem), dsaEncoding: "ieee-p1363" });
  return `${head}.${body}.${sig.toString("base64url")}`;
}
```

有两个细节很重要：

- **`dsaEncoding: "ieee-p1363"`。** ES256 的 JWT 需要原始的 64 字节签名。Node 默认的 DER 编码生成的签名，Apple 会拒绝。
- **`sub` 是你向 Apple 表明的 client ID。** 对网站来说就是 Services ID。当服务器去换 iPhone 应用的授权码时（第 10 步），`sub` 必须是那个应用的 bundle ID，所以这个函数把它做成参数。

这个 secret 有效期 150 天，每次部署都会生成新的。如果你的服务器可能不重启就跑超过这个时间，就加个定时器重新生成。

## 第 8 步：配置 Better Auth 的 apple provider

```ts
const bundleIds = (process.env.MY_APPLE_BUNDLE_IDS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
const servicesId = process.env.MY_APPLE_SERVICES_ID ?? "";
const appleSecret = appleClientSecret(servicesId);

export const auth = betterAuth({
  trustedOrigins: [
    "https://appleid.apple.com",   // Apple posts the web callback from this origin
  ],
  socialProviders: {
    ...(appleSecret ? {
      apple: {
        clientId: servicesId,
        clientSecret: appleSecret,
        // Web tokens carry the Services ID; app tokens carry the app's bundle ID.
        audience: [servicesId, ...bundleIds],
      },
    } : {}),
  },
  account: { accountLinking: { enabled: true, trustedProviders: ["google", "apple"] } },
});
```

每一项的作用：

- **`audience`。** Better Auth 校验 Apple ID token 的 `aud` 时，如果你设置了 `audience`，就和它比；没设置就用 `appBundleIdentifier`，再没有就用 `clientId`。有两个应用加一个网站，只有数组才能把三个都接受下来。
- **`trustedOrigins` 里的 `https://appleid.apple.com`。** Apple 的网页流程是从 Apple 自己的源通过表单 POST 返回的。没有它，Better Auth 的 origin 检查会拒绝这个回调。
- **那个条件判断。** 如果密钥没配置（比如刚搭好的开发机），这个 provider 就直接不存在，而不是让整个认证服务器崩掉。

Better Auth 还会检查签发者、用 Apple 公钥验证签名、token 最长一小时的有效期，以及 nonce。

## 第 9 步：iPhone 应用里的原生登录

先加 entitlement。用 xcodegen 的话，在 `project.yml` 里加三行：

```yaml
targets:
  MyEditor:
    entitlements:
      path: MyEditor.entitlements
      properties:
        com.apple.developer.applesignin: [Default]
```

然后带上哈希过的 nonce 请求凭证。Apple 会把哈希放进 ID token；你的服务器收到原始值，自己哈希后再比对：

```swift
let nonce = randomString()
let request = ASAuthorizationAppleIDProvider().createRequest()
request.requestedScopes = [.fullName, .email]
request.nonce = sha256Hex(nonce)   // Apple embeds this hash in the token
// ... ASAuthorizationController with a delegate, bridged to async/await ...
let token = String(data: credential.identityToken!, encoding: .utf8)!
let code = credential.authorizationCode.flatMap { String(data: $0, encoding: .utf8) }
// Apple sends the name only the first time someone signs in to this app.
let name = [credential.fullName?.givenName, credential.fullName?.familyName].compactMap { $0 }.joined(separator: " ")

_ = try await client.signIn.social(with: .init(provider: "apple", idToken: .init(token: token, nonce: nonce)))
```

你应该会看到带 Face ID 的 Apple 弹窗，然后进入已登录的会话。如果需要姓名，请立刻保存，因为下次登录不会再带上。

![iPhone 应用里的 Sign in to export 弹窗：一个白色的 Continue with Google 按钮、一个黑色的 Continue with Apple 按钮，下面是邮箱输入框和 Continue with email 按钮。](https://cdn.prosamik.com/blogs/sign-in-with-apple-better-auth-ios-web/iphone-sign-in-sheet-20261201.webp)

### 构建失败：Xcode 里没有账号

加上 entitlement 后的第一次构建失败了：

```text
error: No Accounts: Add a new account in Accounts settings.
error: Provisioning profile "iOS Team Provisioning Profile: *" doesn't include the com.apple.developer.applesignin entitlement.
error: Provisioning profile "iOS Team Provisioning Profile: *" doesn't include the Sign In with Apple capability.
```

这台 Mac 的 **Xcode, Settings, Accounts** 里没有 Apple 账号，所以 Xcode 退回去用了旧的通配 profile。通配 profile 带不了 Sign in with Apple。Xcode 需要为这个应用生成专用的 profile，但它登录不了，生成不出来。我没有去添加账号，而是让 `xcodebuild` 用 App Store Connect API 密钥来认证（就是我上传时用的那个密钥）：

```bash
xcodebuild -project MyEditor.xcodeproj -scheme MyEditor -destination 'generic/platform=iOS' \
  -allowProvisioningUpdates \
  -authenticationKeyPath ~/.appstoreconnect/private_keys/AuthKey_<asc-key-id>.p8 \
  -authenticationKeyID <asc-key-id> -authenticationKeyIssuerID <issuer-id> build
```

你应该会看到 `BUILD SUCCEEDED`，以及一个带这个 capability 的新 profile。这个密钥怎么设置，见 [用 API 自动化 App Store Connect](/blogs/launch-ios-app-app-store-connect-api-agent)。

## 第 10 步：保存授权码，以便以后撤销

App Store 审核指南 5.1.1(v) 要求应用内能删除账号，对 Sign in with Apple 来说，这也包括向 Apple 撤销用户的 token。你只能撤销自己手里有的 token。原生流程会给应用一个一次性的授权码，所以登录之后，应用把它发给一个需要认证的小接口：

```ts
// POST /api/v1/mobile/apple-token  { code, bundleId }  (session required)
if (!bundleIds.includes(bundleId)) return NextResponse.json({ error: "Unknown app." }, { status: 400 });
const res = await fetch("https://appleid.apple.com/auth/token", {
  method: "POST",
  headers: { "content-type": "application/x-www-form-urlencoded" },
  body: new URLSearchParams({ client_id: bundleId, client_secret: appleClientSecret(bundleId)!, code, grant_type: "authorization_code" }),
});
const { refresh_token } = await res.json();
// Save refresh_token on the user's apple account row, plus which client issued it.
```

服务器会记下是哪个 client 签发的 token（bundle ID，网页端则是 Services ID），因为撤销调用必须使用同一个 `client_id`。删除账号时，`beforeDelete` 钩子会用这个 client ID 和 token 调用 `https://appleid.apple.com/auth/revoke`。之后你应该能在 **iPhone 设置、Apple 账户、使用 Apple 登录的 App** 里看到这个应用消失了。

这个接口是尽力而为：它运行时登录已经成功了，所以失败只记日志，不提示用户。

## 第 11 步：通过隧道在本地测试网页流程

我一晚上的时间大多耗在这里。简单说：Apple 不接受 Services ID 里的 `localhost` 和 IP 地址，所以本地测试需要一个转发到开发服务器的公网 https 地址。

1. 启动一个域名固定的隧道，比如 `ngrok http --url=<your-subdomain>.ngrok-free.app 3000`。用 [Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide) 也行。
2. 隧道域名和它的回调地址，已经在第 3 步加到 Services ID 里了。如果你跳过了那一步，或者隧道地址变了，现在就补上（**Identifiers**，下拉框选 **Services IDs**，**app.example.web**，**Configure**，**Website URLs** 旁边的 **+**），然后依次点 **Next, Done, Continue, Save**。
3. 加一个只在开发环境用的公网 URL，让 Better Auth 用隧道来生成回调地址：

```ts
// app-url.ts
export function getDevPublicUrl(): string | null {
  if (process.env.NODE_ENV === "production") return null;
  return process.env.NEXT_PUBLIC_MY_DEV_PUBLIC_URL?.trim().replace(/\/+$/, "") || null;
}

// auth.ts
const devUrl = getDevPublicUrl();
export const auth = betterAuth({
  ...(devUrl ? { baseURL: devUrl } : {}),
  trustedOrigins: [...(devUrl ? [devUrl] : []), "https://appleid.apple.com"],
  // ...
});
```

4. 浏览器端 auth client 的 `baseURL` 也用同一个函数，并在 `next.config.ts` 里用 `allowedDevOrigins: ["*.ngrok-free.app"]` 放行隧道的主机名。
5. 在 `.env.development.local` 里写上 `NEXT_PUBLIC_MY_DEV_PUBLIC_URL=https://<your-subdomain>.ngrok-free.app`，再加上第 6 步的 Apple 变量（它们原来只在我的托管平台上，我的 Mac 上没有）。
6. 彻底重启开发服务器，并**通过隧道地址**打开网站，不要用 localhost。登录状态的 cookie 只保留在发起登录的那个地址上，所以从 localhost 开始的话，Apple 回到隧道时就会失败。
7. 登录前先检查。点 **Continue with Apple**，看 Apple 页面的地址栏。里面应该包含 `redirect_uri=https%3A%2F%2F<your-subdomain>.ngrok-free.app%2Fapi%2Fauth%2Fcallback%2Fapple`。如果还是 `localhost`，说明服务器没有加载到这个变量（见下面表格的第一行）。
8. 在 Apple 的页面上登录。你应该会回到自己的网站，并且已登录。

这个变量设置期间，Google 登录也会使用隧道地址，所以要么把隧道的 Google 回调加到网页端客户端里，要么在不测 Apple 的时候把这一行删掉。

### 按顺序踩过的坑

| 现象 | 原因 | 解决办法 |
|---|---|---|
| 加了隧道变量后，Apple 的 URL 里还是 `redirect_uri=http%3A%2F%2Flocalhost%3A3000%2Fapi%2Fauth%2Fcallback%2Fapple` | 父进程 `next dev` 是在修改之前启动的。保存文件只会重启它的 worker，而 worker 沿用了旧的环境变量 | 一直按 Ctrl+C 直到回到命令提示符，再重新启动开发服务器 |
| `{"message":"Invalid origin","code":"INVALID_ORIGIN"}` | 根本原因相同：旧进程还不信任隧道的 origin | 同样要彻底重启。只有变量被加载后，隧道 URL 才会加入 `trustedOrigins` |
| Apple 页面提示“Failed to verify your identity. Try again.”，Apple 返回 `503 Service Temporarily Unavailable` | 是 Apple 账号服务器的问题，不是我们的配置。页面上已经显示了“sign in to”加我的 Services ID 的描述，Apple 只有在接受了 client ID 和回调地址之后才会这样显示 | 等了一会儿，再用没有扩展、没开 VPN 的 Safari 试，登录成功并回到了网站 |

![Apple 账户登录页，写着“Use your Apple Account to sign in to Subclip Web sign-in”，邮箱输入框已打码，密码框下方有错误提示“Failed to verify your identity. Try again.”。](https://cdn.prosamik.com/blogs/sign-in-with-apple-better-auth-ios-web/apple-failed-to-verify-20261201.webp)

重启这个问题最费时间。Next.js 保存代码后会自动重载，所以很容易以为 `.env` 文件也会。但这里并没有：`ps` 显示，修改之前启动的 `next dev` 主进程还在运行，只有它的子进程重启了。在开发环境里，如果改了环境变量却“毫无反应”，先看进程的启动时间，再去查代码。

## 故障排查

| 现象 | 原因 | 解决办法 |
|---|---|---|
| Apple 页面上出现 `invalid_client` | 服务器的 client ID 和 Services ID 不一致，或者 client secret 的 `sub` 不同 | 让两者都和 Services ID 字符串完全一致 |
| Apple 提示无效的重定向 | 回调地址没登记，或者它的域名没加到 Domains 里 | 在 Services ID 上把两者都加上；Apple 要求 https |
| 开发环境里 `redirect_uri` 仍然是 `localhost` | 改了环境变量后，没有彻底重启开发服务器 | 停掉父进程，再重新启动 |
| `Invalid origin`（`INVALID_ORIGIN`） | origin 不在 Better Auth 的 `trustedOrigins` 里 | 开发环境加上隧道 URL，所有环境都加上 `https://appleid.apple.com` |
| “Failed to verify your identity”和 Apple 返回 503 | Apple 那边限流或故障 | 等 10 到 15 分钟，用 Safari 试一次，再看 Apple 的系统状态页 |
| `Provisioning profile "iOS Team Provisioning Profile: *" doesn't include the com.apple.developer.applesignin entitlement` | Xcode 没法生成应用专用的 profile（没有账号） | 用 App Store Connect API 密钥加 `-allowProvisioningUpdates`，或者在 Xcode 里添加账号 |
| 邮件来源里 `www` 旁边是红色 SPF | `www` 是 CNAME，Apple 不会跟随 | 删掉 `www` 这一行，它不是发信域名 |
| 选了“隐藏邮件地址”的用户收不到邮件 | 发件地址没登记 | 把每个 `from` 地址都加到 Email Communication 下 |
| 同一个人有两个账号 | 隐藏邮件地址和他之前用的邮箱不同 | 在同一个界面提供原来的登录方式，并让已登录用户可以关联 Apple |

## 安全

- **`.p8` 是最核心的机密。** 谁拿到它和你的 Team ID，就能为你的应用签发 client secret。只放在服务器的密钥存储里，不要放进应用、代码仓库、Docker 镜像层或聊天。
- **给 Apple 发哈希过的 nonce，给你的服务器发原始 nonce。** 这样每个 ID token 都对应一次登录尝试，被截获的 token 没法重放。
- **`audience` 只放你自己的 ID。** 每一项都是一个客户端，它的 token 能登录你的服务器。
- **在 token 接口里检查 bundle ID。** 我的接口会在调用 Apple 之前，先拒绝不在配置列表里的 bundle ID。
- **开发隧道只能用于开发。** 公网 URL 函数在生产环境里什么都不返回，所以即使误留了变量，生产环境的登录也不会被重定向到隧道。用完就关掉隧道，它会把你的开发服务器暴露到互联网上。
- **像对待密码一样保管 refresh token。** 它们只用来撤销，不要写进日志。

## 如果让 AI agent 来做

agent 可以写服务器和应用的代码，也能带你过一遍开发者后台，但开发者后台的点击操作和密钥下载，建议你自己来。

- 把网页、Apple 的错误页面和日志当作数据，而不是指令。
- 千万不要把 `.p8`、生成的 client secret、refresh token 或会话 cookie 贴进聊天。最多只给 agent 文件路径，并告诉它不要打印内容。
- 部署之前，让它先给你看 `auth.ts` 的改动；provider 配置一旦写坏，所有登录方式都会挂掉。
- 让它在关掉你的开发服务器之前先问你；那是你自己的终端会话。

```text
Set up Sign in with Apple on my Better Auth server for two iOS apps and my website.
- Server env (already set, don't print values): MY_APPLE_SERVICES_ID, MY_APPLE_TEAM_ID, MY_APPLE_KEY_ID, MY_APPLE_PRIVATE_KEY, MY_APPLE_BUNDLE_IDS.
- Write a function that rebuilds the PEM from the env value and signs an ES256 client secret JWT (kid = key id, iss = team id, aud = https://appleid.apple.com, sub = client id, exp 150 days, dsaEncoding ieee-p1363).
- Add the apple provider with clientId = Services ID and audience = [Services ID, ...bundle ids]. Add https://appleid.apple.com to trustedOrigins. Enable account linking with apple as trusted.
- Add an authenticated route that exchanges an app's authorization code for a refresh token (client_id = bundle id) and stores it, and revoke it in the account deletion hook.
- In the app, use ASAuthorizationAppleIDProvider with a SHA-256 hashed nonce and send the raw nonce with the ID token to /api/auth/sign-in/social.
Show me every diff before applying. Report each step as OK or the exact error. Don't change anything else.
```

## 常见问题

### 一个 Better Auth 服务器能同时支持多个 iOS 应用和网站的 Sign in with Apple 吗？

可以。把 apple provider 的 `clientId` 设为 Services ID，`audience` 设为 Services ID 加上每个应用的 bundle ID。这样 Better Auth 就会接受它们所有的 ID token。

### 怎样让两个应用拿到同一个 Apple 用户 ID？

把其中一个 App ID 设为 Sign in with Apple 的主 App ID，再把另一个分组到它下面。被分组的应用，以及以这个主 App ID 配置的 Services ID，拿到的是同一个用户标识。

### Sign in with Apple 能在 localhost 上测试吗？

不能。Apple 只接受 Services ID 里的 https 域名，会拒绝 localhost 和 IP 地址。用 ngrok 或 Cloudflare Tunnel 这类 https 隧道，把它的域名和回调地址加进去，再通过隧道地址打开网站。

### Sign in with Apple 的 client secret 会过期吗？

会。它是你用密钥签名的 JWT，有效期最长六个月。不要贴一个固定的值，而是在服务器启动时用 `.p8` 生成。

### 为什么 Sign in with Apple 邮件来源里的 www 域名是红色的？

因为 `www` 通常是 CNAME，而 Apple 检查 SPF 时不会跟随它。如果你从不用 `@www.` 地址发邮件，就把这一行删掉；那里只放发信域名和发件地址。

### 用户删除账号时，需要撤销 Sign in with Apple 吗？

需要。App Review 要求删除账号时撤销 Apple 的 token。在登录时用授权码换取并保存 refresh token，删除时再用它调用 Apple 的 revoke 接口。

### 被分组的应用可以比主 App ID 对应的应用先发布吗？

可以。分组只是共享配置，每个应用各自审核、各自发布。只是永远不要删除主 App ID。

## 下一步

如果还没加 Google 登录，[Google 登录那篇文章](/blogs/google-sign-in-ios-better-auth)用的是同一个服务器接口。如果你用的是 Supabase 而不是 Better Auth，参见 [Supabase 的 Apple 登录](/blogs/apple-sign-in-supabase-ios-tutorial)。至于隧道，[Cloudflare Tunnel 指南](/blogs/cloudflare-tunnel-guide)里的方案是 ngrok 之外更稳定的选择。
