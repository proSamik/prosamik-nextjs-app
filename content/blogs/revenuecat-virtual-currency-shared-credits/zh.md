---
title: 如何用 RevenueCat 虚拟货币，让两个 iOS 应用和网站共用一个积分余额
seoTitle: 用 RevenueCat 虚拟货币在多个 iOS 应用间共享积分
description: 用 RevenueCat 虚拟货币让两个 iOS 应用和一个网站共用同一个积分余额：一个项目、按应用设置发放量、Webhook 商品映射，以及 rc CLI 踩过的坑。
category: Apple App Store
publishedAt: 2026-12-01T02:12:45+05:30
updatedAt: 2026-12-01T03:20:33+05:30
order: 94
readTime: 15 min
primaryKeyword: revenuecat 虚拟货币
keywords: [revenuecat 虚拟货币, revenuecat cli, 多个应用共享积分, revenuecat 多个应用一个项目, revenuecat webhook 积分, virtual_currency_transaction webhook, revenuecat 商品发放, revenuecat test store]
related: [price-in-app-credit-passes-apple-cut, revenuecat-mcp-server-setup-paywalls-swiftui, revenuecat-tutorial-for-ios-dashboard-setup, build-video-editor-app-iphone-swiftui]
subclipBlurb: Subclip 的 AI Video Editor 和 Viral Captions 就是这样共用一个 RevenueCat 项目的，所以无论在哪个 iPhone 应用或网站上购买，积分都会进入同一个 Subclip 账号。
rankizzBlurb: Rankizz 可以追踪这类开发者教程在搜索中的排名，以及被 AI 搜索引用的情况，提供网页应用、REST API 和 MCP。
---

照着这篇做完，两个 iPhone 应用和一个网站就能把积分卖进同一个账号余额。在应用 A 买的通行证、在应用 B 买的通行证、在网页上买的套餐，都会加到同一份积分里，用户登录后在哪里都能花。同一种通行证，每个应用还是可以发放不同的数量。

这篇写给手上有多个应用、共用一套账号系统，并且通过 RevenueCat 卖消耗型通行证或积分包的开发者。你需要一个 RevenueCat 项目、App Store Connect 里的商品、一台带用户账号和 Webhook 接口的服务器，最好再装上 `rc` CLI。Subclip 的 AI Video Editor 和 Viral Captions 用的就是这套方案。

![示意图：iPhone 应用 A 和 iPhone 应用 B 都把购买发到同一个 RevenueCat 项目。项目里有两个 App Store 应用和一个 Test Store、商品、套餐、offering、一个 premium 权益，以及虚拟货币 WEEK_CREDITS、HALF_CREDITS、MONTH_CREDITS、LIFE_CREDITS 和各自的商品发放（100 单位 = 1 积分）。RevenueCat 调用服务器的 Webhook，服务器校验 Authorization 请求头，处理应用内购买产生的 VIRTUAL_CURRENCY_TRANSACTION 事件，要求商品与货币的映射一致，记录通行证有效期，并按事件 ID 只发放一次积分，写入同一个账号余额。网站自己的结账流程也写入同一个账号，应用通过 GET /billing/access 读取余额。](https://cdn.prosamik.com/blogs/revenuecat-virtual-currency-shared-credits/shared-credits-architecture-20261201b.webp)

## 为什么两个应用用同一个项目

加第二个 iPhone 应用时，我的 agent 直接把它放进了现有的 RevenueCat 项目，和第一个应用并排。后来我发现了，就问它为什么没有新建项目，是不是应该建一个。它的回答说服了我，所以保留了一个项目：

- **一个积分余额。** 无论在哪个应用买的，都进用户的同一个账号，登录任何一个应用都能用。
- **不用重做。** 把购买变成积分的 Webhook 已经覆盖了两个应用，权益、offering 和客户列表也一样。
- **一个后台。** 两个应用的收入放在一处，仍然可以按应用筛选。
- **维护更省事。** 商品、发放和 Webhook 设置，只需要在一个地方改。

两个项目就意味着要把每个商品、权益和 offering 都复制一遍，再加第二个 Webhook，还要改服务器去接收它。在部署之前，新应用里的购买不会变成积分。只有当应用的账号或计费彼此独立时，才适合拆成多个项目。我的应用不是这样。

我唯一想改的是名字：这个项目的名字还是第一个应用的名字。

## 快速答案

1. 把所有共用账号的应用放进**同一个 RevenueCat 项目**，并且在每个应用里都用你自己的账号 ID 作为 RevenueCat 的 app user ID。
2. **每种通行证时长建一个虚拟货币**（比如 7 天、15 天、30 天和永久各一个）。数量按百分之一存储（100 单位 = 1 积分），这样小数消耗也能表示。
3. 给每个货币设置**商品发放（product grants）**：每一组应该发放相同数量的商品，对应一条发放。两个应用可以在同一个货币里卖「7 天通行证」，但积分数量不同。
4. 把项目的 **Webhook** 指向你的服务器。处理应用内购买产生的 `VIRTUAL_CURRENCY_TRANSACTION` 事件，检查商品到货币的映射，并且按事件 ID 只发放一次积分。
5. 上线前，**把每个新商品 ID 都加进服务器的映射**。没有映射的商品，购买后什么也不会发生。
6. 调试版本用 RevenueCat 的 **Test Store** 测试，同时保留一个启动参数，用来强制使用真正的 App Store 沙盒。

## 我的运行环境

| 项目 | 内容 |
|---|---|
| 应用 | 两个 iPhone 应用（SwiftUI）加一个 Test Store 应用，都在同一个 RevenueCat 项目里 |
| 通行证类型 | 消耗型 7 天、15 天、30 天；非消耗型永久 |
| 积分 | 虚拟货币 `WEEK_CREDITS`、`HALF_CREDITS`、`MONTH_CREDITS`、`LIFE_CREDITS`（另有一个已停用的日卡货币） |
| 服务器 | Next.js、Better Auth、Postgres，加一个 RevenueCat Webhook 路由 |
| 工具 | `rc` CLI（RevenueCat 的命令行工具），由 Claude Code 驱动 |
| 占位符 | `<project-id>`、`prod_<id>`、`pkg_<id>`、`app.example.editor` |

## 第 1 步：所有应用使用同一个 app user ID

在每个应用里，都用你自己的账号 ID 配置 RevenueCat，不要用匿名 ID。这样无论哪个应用发起的购买，都归属于这个账号。

```swift
// After sign-in. The public SDK key is the only key in the app.
Purchases.configure(withAPIKey: publicSDKKey, appUserID: account.id)
Purchases.shared.attribution.setAttributes(["app": "editor-ios"])
```

第一次购买后，你应该能在 RevenueCat 里看到以你的账号 ID 命名的客户。如果看到的是 `$RCAnonymousID:...`，说明购买发生在登录之前。我的服务器会忽略匿名 ID，所以显示付费墙之前一定要先要求登录。

## 第 2 步：每种通行证时长建一个货币

虚拟货币是 RevenueCat 为每个客户保存的余额，通过 **product grants** 充值：「买了商品 X，就加 N 个单位」。我按通行证时长各建了一个货币，因为服务器要靠货币代码判断通行证能用多久：

```ts
const PASS_DURATION_MS = {
  WEEK_CREDITS: 7 * DAY,
  HALF_CREDITS: 15 * DAY,
  MONTH_CREDITS: 30 * DAY,
}; // LIFE_CREDITS never expires
```

我新增 15 天通行证时，就需要一个新货币，用 CLI 的原始 API 命令创建：

```bash
rc api POST /projects/<project-id>/virtual_currencies --body '{
  "code": "HALF_CREDITS",
  "name": "15-Day Pass Credits",
  "description": "15-Day Pass credits in hundredths; 100 units equals one displayed credit.",
  "product_grants": [
    { "product_ids": ["prod_<editor-15day>", "prod_<test-15day>"], "amount": 18000, "expire_at_cycle_end": false }
  ]
}'
```

你应该会拿到 JSON 格式的货币信息，其中有 `"state":"active"`。`18000` 单位就是 180 积分。

## 第 3 步：用独立的发放，让每个应用有自己的数量

[重新定价通行证](/blogs/price-in-app-credit-passes-apple-cut)之后，新应用的 7 天通行证发放 90 积分，老应用的还是 250 积分（数字只是示例，不是我的真实数据）。两者都是「7 天通行证积分」，所以都留在 `WEEK_CREDITS` 里，拆成两条发放：

![示意图（数字为示例）：四个货币及各自的商品发放。WEEK_CREDITS 里，应用 A 的 7 天商品和测试商品是 25000 单位（250 积分），应用 B 的 7 天商品是 9000（90 积分）。为 15 天通行证新建的 HALF_CREDITS 里，应用 B 的 15 天商品和测试商品是 18000（180 积分）。MONTH_CREDITS 里，应用 A 的 30 天商品和测试商品是 25000（250 积分），应用 B 的 30 天商品是 27000（270 积分）。LIFE_CREDITS 里，两个应用的永久商品和测试商品都是 120000（1,200 积分）。货币代码告诉服务器通行证能用多久，发放告诉 RevenueCat 给多少积分。新的通行证时长要新建货币；同一个应用想用不同数量，就在同一个货币里加一条新发放。](https://cdn.prosamik.com/blogs/revenuecat-virtual-currency-shared-credits/product-grants-per-app-20261201b.webp)

```bash
rc api POST /projects/<project-id>/virtual_currencies/WEEK_CREDITS --body '{
  "product_grants": [
    { "product_ids": ["prod_<appA-7day>", "prod_<test-7day>"], "amount": 25000, "expire_at_cycle_end": false },
    { "product_ids": ["prod_<appB-7day>"], "amount": 9000, "expire_at_cycle_end": false }
  ]
}'
```

**更新会替换整个发放列表。** 先读取当前的发放（`rc api GET /projects/<project-id>/virtual_currencies`），加上你的改动，再把完整列表发回去。如果只发新增的那条，另一个应用的商品就不会再发放积分了。

我最后总结出的规则是：新的通行证**时长**对应新货币；同一个应用想用不同的**数量**，就在同一个货币里加一条新发放。

## 第 4 步：连接商品、套餐和权益

每个商品还要放进应用展示的 offering 里的某个套餐，并关联到权益上。用 `rc` 只要几条命令：

```bash
P=<project-id>
rc products create --project-id $P --store-id app.example.editor.15daypass \
  --type consumable --app-id <app-B-id> --display-name "15-Day Pass" --json --no-input
rc packages create <offering-id> --project-id $P --lookup-key '$rc_custom_15_day_pass' \
  --display-name "15-Day Pass" --json --no-input
rc packages attach <package-id> prod_<editor-15day> prod_<test-15day> --project-id $P --json --no-input
rc entitlements attach <entitlement-id> prod_<editor-15day> prod_<test-15day> --project-id $P --json --no-input
```

如果想只从一个应用里去掉某个商品，又不想删掉其他应用在用的套餐，就用 detach：`rc packages detach <package-id> prod_<old-day-pass> --project-id $P`。新应用就是这样去掉了日卡，而老应用还在继续卖自己的日卡。

## 第 5 步：在服务器上把 Webhook 事件变成积分

在 RevenueCat 里给你的服务器添加一个 Webhook，并设置一个 authorization 请求头的值。服务器先校验它，忽略购买以外的所有事件，只有当商品映射到同一个货币时，才信任这次发放：

```ts
if (!authorized(request)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
const event = payload.event;
if (event.type !== "VIRTUAL_CURRENCY_TRANSACTION" || event.source !== "in_app_purchase") {
  return NextResponse.json({ received: true, ignored: true });
}
for (const adj of event.adjustments ?? []) {
  const code = adj.currency?.code;
  if (adj.amount > 0 && passCurrencyForProduct(event.product_id) === code) {
    await recordPassPurchase({ eventId: `${event.id}:${code}`, userId, currencyCode: code, productId: event.product_id });
  }
}
// then grant adj.amount / 100 credits, keyed on `${event.id}:${code}` so a retry can't double-grant
```

有几个细节很重要：

- **用常数时间比较密钥**（`timingSafeEqual`），请求头缺失就直接拒绝。
- **忽略过期事件。** 我的应用里积分会结转，所以只有 `source: in_app_purchase` 才会增加权限和积分。
- **处理退款。** 退款会以 `CANCELLATION`（原因为 `CUSTOMER_SUPPORT`）加一个负的货币调整的形式到达。要让这笔交易对应的通行证过期，而不是删除那一行，这样重放的购买事件就不会再次把它记录进去。
- **每次写入都按事件 ID 做幂等。** RevenueCat 会重试失败的投递。

映射就是一份普通的列表，把商品 ID（既有 RevenueCat 的 `prod_` ID，也有商店标识符）对应到货币代码：

```ts
const PASS_PRODUCTS: ReadonlyArray<readonly [string, PassCurrency]> = [
  ["prod_<appB-7day>", "WEEK_CREDITS"],
  ["app.example.editor.7daypass", "WEEK_CREDITS"],
  ["prod_<appB-15day>", "HALF_CREDITS"],
  ["app.example.editor.15daypass", "HALF_CREDITS"],
  // ... every product in every app, plus Test Store products
];
```

作为兜底，服务器还会做对账：每次查询余额时（每个用户最多每五分钟一次），用 RevenueCat REST API 列出该客户的购买记录，把漏掉的补记上。但它仍然依赖映射，所以代替不了第 6 步。

## 第 6 步：发布前，把新商品加进映射

这是我真正犯过的错。新应用的商品和发放创建好之后，agent 对我说：「服务器的商品到通行证列表需要加上新 iPhone 商品的 ID，这会放进你要部署的同一个改动里。」它把要加的几行列了出来，却从来没有真的加进去。

我第二天部署了服务器，部署后检查才发现，新应用的商品 ID 还是不在映射文件里。agent 只是把它们写在了报告里，没有写进代码。我让它去改。在那之前，如果有人在新应用里买了通行证，用户会被扣款，RevenueCat 会发放货币，但我的服务器会因为商品不在列表里而直接忽略。修复只是在映射文件里加八行，然后重新部署。

从那以后，任何新商品我都按这个清单检查：

1. 商品已在 App Store Connect 创建。
2. 商品已在 RevenueCat 里，放进套餐，并关联到权益。
3. 商品已放进某个货币的发放里，数量正确。
4. **商品 ID 和商店标识符已加进服务器映射，并且已部署。**
5. 用沙盒购买一次，确认积分到账。

## 第 7 步：先用 Test Store 测试，再用沙盒

RevenueCat 的 Test Store 让你不用 App Store Connect 也能测试购买：会弹出购买对话框，但不会扣款。调试版本使用 Test Store 的密钥，发布版本使用 App Store 的密钥，另外加一个启动参数，在调试时强制使用真正的沙盒：

```swift
private static var apiKey: String {
    #if DEBUG
    if !ProcessInfo.processInfo.arguments.contains("-appStoreSandbox") { return testStorePublicKey }
    #endif
    return appStorePublicKey
}
```

Test Store 的商品是独立的商品，所以需要自己的发放，以及服务器映射里自己的几行（这就是上面两张图的每条发放里都列出「测试商品」的原因）。购买之后，要从你的服务器多读几次余额，因为 Webhook 会晚一点才到。

## 我最先踩的坑

| 现象 | 原因 | 解决办法 |
|---|---|---|
| `http_error: upstream returned a non-JSON HTTP 405 response (Method Not Allowed)` | 用 `rc api PATCH` 更新货币 | 向同一个货币路径发送 `POST` |
| JSON 解析错误，然后去看了 `rc api --help` | 请求体用了 `--data` | `rc api` 用的是 `--body`（JSON 字符串、`@file`，或用 `@-` 读标准输入） |
| `parameter_error: '' is too short` | 在 zsh 里，`set -- $pair` 不会把字符串拆成单词，所以套餐 ID 是空的 | 在 zsh 里用 `set -- ${=pair}`，或者用 bash 数组 |
| `unknown flag: --product-id` | 凭猜测给 `rc packages attach` 加了参数 | ID 是位置参数：`rc packages attach <package-id> <product-id>...` |
| `requires at least 2 arg(s), only received 1` | 同样是 zsh 的分词问题 | 再用一次 `${=pair}` |
| 在新应用里买的通行证不会加积分 | 商品 ID 只写在了报告里，没有加进服务器映射，而且部署时没带上它们 | 加上去，重新部署，再用沙盒买一次来验证 |
| 「为什么没有新项目？」 | 第二个应用是特意加进第一个应用的项目里的 | 一套账号系统用一个项目；名字容易混淆就改名 |

## 故障排查

| 现象 | 原因 | 解决办法 |
|---|---|---|
| 购买成功，但没有积分 | 商品不在任何货币的发放里 | 用 `rc api GET /projects/<project-id>/virtual_currencies` 检查商品 ID |
| RevenueCat 里发放了积分，但服务器上没有 | 商品不在服务器映射里，或者 Webhook 认证失败 | 检查映射，以及 RevenueCat 里的 Webhook 投递日志 |
| Webhook 返回 500「did not map to a user」 | 购买是在匿名 app user ID 下完成的 | 登录后用账号 ID 配置 RevenueCat |
| 另一个应用的通行证不再发放 | 更新货币时替换了它的发放列表 | 把完整的发放列表重新发一遍，包含每个应用的商品 |
| 积分翻倍 | 重试的 Webhook 被处理了两次 | 每次写入都以事件 ID 加货币作为键 |
| 调试购买一直到不了 App Store 沙盒 | 调试版本用的是 Test Store 密钥 | 用 `-appStoreSandbox`（或你自己的等效参数）启动 |

## 安全

- **只在应用里放公开的 SDK 密钥。** 应用里只放 RevenueCat 的公开密钥；REST API 密钥和 Webhook 密钥都放在服务器上。可以看看[如何不把密钥放进 iOS 应用](/blogs/keep-secrets-out-of-ios-app-ai-coding-agents)。
- **给 Webhook 做认证。** 用常数时间校验 authorization 请求头，没有就返回 401。
- **信映射，不要只信事件。** 只有当商品映射到事件所调整的同一个货币时，才发放通行证。
- **积分放在服务器端。** 应用只从你的服务器读取余额，从不自己决定余额。
- **限制 CLI 的权限。** 使用只限定在 agent 正在处理的那个项目上的 RevenueCat 密钥。

## 如果让 AI agent 来做

- **先让它读取状态。** 改动任何东西之前，先列出商品、套餐和货币，并打印出它打算发送的完整发放列表。
- **让它把破坏性命令先展示出来。** detach 商品、删除套餐、替换发放，都应该先展示并经你批准。
- **让它直接改映射，而不只是描述。**「把这几行加上」和「给我看 diff」比「这几行需要加上」更靠谱。
- **永远不要把 RevenueCat 的密钥贴进对话。** 让 CLI 通过它自己的认证流程登录。

```text
Check my RevenueCat setup for shared credits. Read only; don't change anything.
1. With the rc CLI, list the project's apps, products, packages per offering and virtual currencies with their product grants.
2. For every product in an offering, confirm it is in exactly one currency grant and report the amount in credits (units / 100).
3. Open my server's product-to-currency mapping at <path>. Report every RevenueCat product ID or store identifier that is in a grant but missing from the mapping, and every mapped product whose currency differs from its grant.
4. Report anything sold under an anonymous app user ID if the API shows it.
Report each step as OK or the exact problem. Don't change anything else.
```

## 常见问题

### 两个 iOS 应用可以共用一个 RevenueCat 项目吗？

可以。把两个 App Store 应用都加进同一个项目，并在两边使用相同的 app user ID（你的账号 ID）。这样任何一个应用里的购买，都属于同一个客户。

### 多个应用该用一个 RevenueCat 项目，还是两个？

如果应用共用账号和积分，就用一个。只有账号或计费彼此独立时才用两个，因为两个项目意味着商品、权益、offering 都要重复一遍，还要多一个 Webhook。

### 同一个虚拟货币能不能给不同应用发放不同的数量？

可以。一个货币有一份商品发放列表，每条发放都有自己的商品 ID 和数量。把每个应用的商品放进各自的发放里就行。

### 怎么用 rc CLI 更新虚拟货币？

用 `rc api POST /projects/<project-id>/virtual_currencies/<CODE> --body '<json>'`。我这边用 `PATCH` 返回的是 405。请求体里的 `product_grants` 会替换现有列表，所以要包含所有发放。

### 为什么购买之后没有加积分？

通常是因为商品不在货币的发放里，或者不在服务器的商品映射里。两个都检查一遍，然后看 RevenueCat 里的 Webhook 投递日志。

### RevenueCat 的 Test Store 是什么？

它是 RevenueCat 提供的一个测试商店，不用 App Store Connect 也能测试购买：会弹出购买对话框，但不会扣款。它用自己的密钥和自己的商品，这些商品也需要自己的发放和映射条目。

### 积分应该放在 RevenueCat 里，还是放在我自己的服务器上？

余额可以放在 RevenueCat 的虚拟货币里，但一次购买发放多少、一次操作消耗多少，应该由你的服务器决定。我的服务器会记录每张通行证并同步积分，所以网站和两个应用读到的都是它给出的同一个数字。

## 下一步

想决定每种通行证该发多少积分，可以读[如何给应用内积分通行证定价，才不会亏钱](/blogs/price-in-app-credit-passes-apple-cut)。想创建应用内购买本身，可以看[API 不好用时，如何在 App Store Connect 里设置应用](/blogs/app-store-connect-api-iap-territories-browser-fallback)。RevenueCat 的基础内容，可以看 [RevenueCat 后台设置教程](/blogs/revenuecat-tutorial-for-ios-dashboard-setup)和 [RevenueCat MCP 服务器指南](/blogs/revenuecat-mcp-server-setup-paywalls-swiftui)。用上这套方案的应用，都属于 [Subclip](subclip:inline-shared-credits)。

想知道这样的教程在搜索里排得怎么样、有没有被 AI 回答引用，可以用 [Rankizz](rankizz:inline-guide-tracking) 追踪关键词和 AI 搜索中的引用。
