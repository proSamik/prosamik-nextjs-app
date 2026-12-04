---
title: API 不让建应用时怎么在 App Store Connect 配置：内购、销售地区与浏览器兜底方案
seoTitle: 用 App Store Connect API 配置内购和销售地区的方法
description: 用 App Store Connect API 创建内购项目、设置价格和销售地区，还能改价和删除。API 不允许创建的应用记录，则改在浏览器里完成。
category: Apple App Store
publishedAt: 2026-12-01T02:10:08+05:30
updatedAt: 2026-12-01T06:10:45+05:30
order: 104
readTime: 15 min
primaryKeyword: app store connect 内购 api
keywords: [app store connect api 创建应用 403, app store connect 内购 api, inAppPurchasePriceSchedules, inAppPurchaseAvailabilities, app store connect api 销售地区, app store connect 排除中国大陆, 删除内购项目 app store connect, app store connect 审核信息 api, ai agent app store connect]
related: [launch-ios-app-app-store-connect-api-agent, how-to-connect-revenuecat-to-app-store-connect, app-store-review-ai-app-checklist, ai-agent-api-wrapper-script-no-mcp]
subclipBlurb: Subclip 的 AI Video Editor 靠内购出售各类时长通行证，这些内购都是 AI agent 通过 App Store Connect API 创建、定价，并限定在 174 个国家和地区销售的。
rankizzBlurb: Rankizz 帮你追踪 App Store 和 API 相关文章在 Google 的排名，以及有没有被 AI 搜索引用，提供 Web 应用、REST API 和 MCP。
---

这是 [How to Automate App Store Connect with the REST API](/blogs/launch-ios-app-app-store-connect-api-agent) 的后续。上一篇讲了 JWT、密钥和只读脚本。这次我用同一类脚本，把一个全新的应用配置到可以发布：注册 bundle ID，创建 4 个内购项目并给 174 个国家和地区定价，填好商店信息，一天后给通行证改价，再删掉一个从未提交过的项目。我还会讲 API 拒绝做的那几件事，第一件就是创建应用本身。

## 简短回答

1. 用 `POST /v1/bundleIds` 注册 bundle ID。返回结果里已经带有 In-App Purchase 能力。
2. 应用记录要在浏览器里创建。`POST /v1/apps` 会返回 `403 FORBIDDEN_ERROR`："The resource 'apps' does not allow 'CREATE'"。
3. 用 `POST /v2/inAppPurchases` 逐个创建内购项目，再创建 en-US 本地化。
4. 定价只需一次 `POST /v1/inAppPurchasePriceSchedules`：以美国为基准地区，选中与目标价格对应的价格点，其他地区由 Apple 自动设定。
5. 用 `POST /v1/inAppPurchaseAvailabilities` 设置销售地区，列出除排除项以外的所有地区（我排除了中国大陆）。
6. 应用本身用 `POST /v2/appAvailabilities` 做同样的设置。
7. 改价就再提交一份新的价格计划。要移除从未提交过的内购项目，用 `DELETE /v2/inAppPurchases/{id}`。

![示意图：左侧是用 JWT 客户端通过 App Store Connect API 完成的事项：注册带 IAP 能力的 bundle ID、开启 Sign in with Apple、创建带名称和描述的 IAP、以美国为基准设置价格计划、在不含中国的 174 个地区设置 IAP 销售地区和应用销售地区、年龄分级、分类、副标题、隐私政策 URL、内容版权、App Review 信息、给三个 IAP 改价并新增第四个、删除未提交的 IAP。右侧是必须在浏览器里完成的事项：创建应用记录（POST /v1/apps 返回 403）、In-App Purchase 密钥、Sign in with Apple 的密钥和 Services ID、App 隐私问卷，以及可选的 Labels and Markings URL。](https://cdn.prosamik.com/blogs/app-store-connect-api-iap-territories-browser-fallback/asc-api-vs-browser-20261201.webp)

## 和上一篇相比有什么不同

上一篇特意只做读取。这篇讲写入，需要更小心：

- **写入请求是很长的 JSON:API 请求体。** 价格和地区要用 `included` 资源，配上 `${p0}` 这样的临时 ID。手写很容易出错，交给脚本就简单了。
- **有些资源根本创建不了。** 应用记录、密钥和 App 隐私问卷都是这样。
- **写入必须可以重复执行。** 我隔了一天，用不同的价格把同一个脚本跑了两遍。已有的要更新，没有的要创建。

## 我的运行环境

| 项目 | 内容 |
|---|---|
| 客户端 | `asc.mjs`，约 15 行：签发 ES256 JWT，并打印状态码和响应体 |
| 密钥 | 有写入权限的团队 API 密钥，`.p8` 放在仓库之外 |
| 运行环境 | Node（内置 `crypto` 和 `fetch`），由小的 `.mjs` 脚本调用 |
| 浏览器 | 我平时用的浏览器，允许自动化后通过 AppleScript 操控 |
| Agent | Claude Code，每次写入前都先展示给我看 |
| 占位符 | `app.example.editor`、`<app-id>`、`<iap-id>`、`<key-id>`、`<issuer-id>` |

## 第 1 步：用只有两个参数的客户端

整个客户端就是“方法、路径、可选的 JSON 请求体”，所以每次调用不管在终端还是脚本里都只要一行：

```js
// node asc.mjs GET /v1/apps   |   node asc.mjs POST /v2/inAppPurchases '{"data":{...}}'
const [method, path, data] = process.argv.slice(2);
const res = await fetch(`https://api.appstoreconnect.apple.com${path}`, {
  method,
  headers: { authorization: `Bearer ${token()}`, 'content-type': 'application/json' },
  body: data,
});
console.log(res.status, await res.text());
```

`token()` 就是上一篇里的 ES256 JWT（密钥 ID、issuer ID、`aud: appstoreconnect-v1`、较短的有效期、`dsaEncoding: 'ieee-p1363'`）。密钥路径和各种 ID 都从环境变量读取，绝不写进脚本，也不贴进聊天。

基于它的脚本再包了一层辅助函数：状态码大于等于 300 就抛错。这样写入失败时会直接停下，不会悄悄接着往下跑：

```js
const api = (m, p, b) => {
  const out = execFileSync('node', ['asc.mjs', m, p, ...(b ? [JSON.stringify(b)] : [])]).toString();
  const status = +out.slice(0, 3);
  if (status >= 300) throw new Error(`${m} ${p} ${out.slice(0, 600)}`);
  return out.slice(4).trim() ? JSON.parse(out.slice(4)) : {};
};
```

## 第 2 步：注册 bundle ID，然后碰壁

```bash
node asc.mjs POST /v1/bundleIds '{"data":{"type":"bundleIds","attributes":{"identifier":"app.example.editor","name":"My Editor","platform":"IOS"}}}'
```

你应该会看到 `201`，能力列表里已经有 `IN_APP_PURCHASE`。Sign in with Apple 等其他能力也可以通过 API 开启。

接下来就是显而易见的那一步：

```bash
node asc.mjs POST /v1/apps '{"data":{"type":"apps","attributes":{"name":"My Editor","primaryLocale":"en-US","sku":"app.example.editor","bundleId":"app.example.editor"}}}'
```

```text
403 {
  "errors" : [ {
    "status" : "403",
    "code" : "FORBIDDEN_ERROR",
    "title" : "The given operation is not allowed",
    "detail" : "The resource 'apps' does not allow 'CREATE'. Allowed operations are: GET_COLLECTION, GET_INSTANCE, UPDATE"
  } ]
}
```

这不是密钥权限的问题。API 能读取和更新应用，但不能创建。应用记录必须在 App Store Connect 网站上建。

## 第 3 步：在浏览器里创建应用记录

点击 **Apps、+、New App**，填写平台、名称、主要语言、bundle ID 和 SKU。事情就这么多，手动做一分钟就够了。

我让 agent 在我的浏览器里代劳，结果花了不止一分钟：

1. **模拟的点击没有传到页面上。** 桌面自动化工具发出的合成鼠标事件，在那个浏览器窗口里毫无反应。
2. **AppleScript 可以在标签页里执行 JavaScript，** 但第一次调用就卡住了，报 `AppleEvent timed out (-1712)`。原来 macOS 在我的另一块屏幕上弹出了“iTerm 想要控制 [浏览器]”的提示。点了 **允许** 之后才恢复正常。
3. **第二天 App Store Connect 的标签页不在最前面，** 因为我在用浏览器做别的事。agent 列出所有标签页，找到 App Store Connect 那个，在它里面执行 JavaScript，没有动我当前的标签页。
4. **React 表单会忽略直接给 value 赋值。** 设置 `input.value` 不会更新表单状态。agent 改用原生的 value setter 并触发 `input` 事件，再截图确认表单里确实有值，才按下 **Create**。

```bash
osascript -e 'tell application "MyBrowser" to execute tab 2 of window 1 javascript "document.title"'
```

```js
function setValue(el, v) {
  const proto = el.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}
```

我的真心建议：除非你要批量建很多应用，否则 **New App** 自己点一下，剩下的交给 API。浏览器这条路能走通，但它是整套流程里最脆弱的一环。

## 第 4 步：创建内购项目

用 `GET /v1/apps?filter[bundleId]=app.example.editor` 拿到应用 ID 后，逐个创建商品。我照搬了自己另一个应用里已通过审核的通行证的类型和结构（几个消耗型项目，加一个非消耗型的 Lifetime 通行证），并在每个项目里写好审核备注，告诉审核员去哪里找到它：

```js
const iap = api('POST', '/v2/inAppPurchases', { data: {
  type: 'inAppPurchases',
  attributes: { name: '7-Day Pass', productId: 'app.example.editor.7daypass', inAppPurchaseType: 'CONSUMABLE',
                familySharable: false, reviewNote: 'Reviewer location: Settings, sign in, then Get a pass. One-time purchase, not a subscription.' },
  relationships: { app: { data: { type: 'apps', id: APP_ID } } },
} }).data;

api('POST', '/v1/inAppPurchaseLocalizations', { data: {
  type: 'inAppPurchaseLocalizations',
  attributes: { locale: 'en-US', name: '7-Day Pass', description: '120 AI credits for 7 days of AI editing' },
  relationships: { inAppPurchaseV2: { data: { type: 'inAppPurchases', id: iap.id } } },
} });
```

让脚本先查询已有的商品（`GET /v1/apps/{id}/inAppPurchasesV2`），只创建缺的。一天后第二次运行之所以安全，靠的就是这个。

## 第 5 步：用一份价格计划设置价格

你不用直接传价格，而是选一个价格点。翻页查看该商品在美国的价格点，直到 `customerPrice` 对上，然后以美国为基准地区提交价格计划，其他地区由 Apple 据此填好：

```js
let point = null, url = `/v2/inAppPurchases/${iap.id}/pricePoints?filter[territory]=USA&limit=200`;
while (url && !point) {
  const page = api('GET', url);
  point = page.data.find((p) => +p.attributes.customerPrice === 5.99);
  url = page.links?.next?.replace('https://api.appstoreconnect.apple.com', '');
}

api('POST', '/v1/inAppPurchasePriceSchedules', {
  data: { type: 'inAppPurchasePriceSchedules', relationships: {
    inAppPurchase: { data: { type: 'inAppPurchases', id: iap.id } },
    baseTerritory: { data: { type: 'territories', id: 'USA' } },
    manualPrices: { data: [{ type: 'inAppPurchasePrices', id: '${p0}' }] },
  } },
  included: [{ type: 'inAppPurchasePrices', id: '${p0}', attributes: { startDate: null },
               relationships: { inAppPurchasePricePoint: { data: { type: 'inAppPurchasePricePoints', id: point.id } } } }],
});
```

`${p0}` 是字面字符串：一个临时 ID，用来把 `included` 里的价格关联到价格计划。注意 JavaScript 里用的是单引号，这样它就不会被当成模板字符串。

如果没有匹配的价格点，就停下来。Apple 只按固定档位售价，`9.0` 可能有，但你想要的那个数不一定有。

## 第 6 步：为每个内购和应用选择销售地区

列出所有地区，去掉不想要的，再提交销售范围。我排除了中国大陆（`CHN`），因为新应用在那里上架需要 ICP 备案，AI 应用还要更多备案，原因写在 [AI 应用的 App Review 检查清单](/blogs/app-store-review-ai-app-checklist)里。

```js
const all = []; let next = '/v1/territories?limit=200';
while (next) { const p = api('GET', next); all.push(...p.data.map((t) => t.id)); next = p.links?.next?.replace('https://api.appstoreconnect.apple.com', ''); }
const territories = all.filter((t) => t !== 'CHN');   // 174 in my run

api('POST', '/v1/inAppPurchaseAvailabilities', { data: {
  type: 'inAppPurchaseAvailabilities', attributes: { availableInNewTerritories: true },
  relationships: { inAppPurchase: { data: { type: 'inAppPurchases', id: iap.id } },
                   availableTerritories: { data: territories.map((id) => ({ type: 'territories', id })) } },
} });
```

应用本身用 `POST /v2/appAvailabilities`，在 `included` 里给每个地区放一条 `territoryAvailabilities`，各自标明 `available: true` 或 `false`。脚本应该输出 `availability set ... 174 territories`，应用的“价格与销售范围”页面也应列出除中国大陆以外的所有地区。

四个通行证第一次运行的输出：

```text
created app.example.editor.daypass <iap-id>
 price 5.0
 availability 174
created app.example.editor.7daypass <iap-id>
 price 9.0
 availability 174
...
```

## 第 7 步：填写 API 允许填写的商店信息

下面这些都能用普通的 `PATCH` 完成，对象是应用的 `appInfos`、`appInfoLocalizations` 和应用本身：

| 字段 | 资源 | 说明 |
|---|---|---|
| 分类 | `appInfos` 的关系 `primaryCategory` | 例如 `PHOTO_AND_VIDEO` |
| 年龄分级 | `ageRatingDeclarations` | 我照抄了另一个应用的答案，并把覆盖项设为 13+ |
| 副标题和隐私政策 URL | `appInfoLocalizations` | 副标题最多 30 个字符 |
| 内容版权 | `apps` 的属性 `contentRightsDeclaration` | `USES_THIRD_PARTY_CONTENT` |
| 审核备注和登录信息 | `appStoreReviewDetails` | 同一个请求里必须带上联系人姓名和邮箱（见“常见问题排查”） |

RevenueCat 用来验证购买的 In-App Purchase 密钥是另一回事：这个 API 不能创建密钥。我是在 App Store Connect 里创建，下载一次，再通过 RevenueCat 自己的 API 上传到 RevenueCat。具体设置见[把 RevenueCat 连接到 App Store Connect](/blogs/how-to-connect-revenuecat-to-app-store-connect)。

## 第 8 步：第二天改价、加一个商品、删一个商品

一天后我调整了定价（原因是 Apple 抽成 30%，以及每个 credit 的 AI 成本）：去掉 Day 通行证，新增一个 15-Day 通行证，其余的改成新价格并减少 credits（方法见[credit 通行证定价指南](/blogs/price-in-app-credit-passes-apple-cut)，下面的价格只是示例）。还是同一个脚本，换一份新清单就处理完了：

- **已有商品：** 更新审核备注和本地化描述，再用新价格点提交新的价格计划。提交价格计划会替换原来的手动价格。
- **新商品：** 像其他商品一样创建、定价、设置销售地区。
- **要移除的商品：** 删除。

```js
const day = existing.find((e) => e.attributes.productId === 'app.example.editor.daypass');
if (day) api('DELETE', `/v2/inAppPurchases/${day.id}`);   // works because it was never submitted
```

```text
exists app.example.editor.7daypass <iap-id>
 note
 desc
 price 5.99
 availability 174
created app.example.editor.15daypass <iap-id>
 price 11.99
 availability 174
...
deleted day pass <iap-id>
```

删除之所以成功，是因为 Day 通行证从未提交审核。商品一旦经过审核，就别指望能删，应该改为下架。另外，也要把它从你的应用列出商品的地方去掉（我这里是 RevenueCat 的 offering），否则付费墙上会出现一个已经不存在的商品。

## 第 9 步：其余的交给浏览器

这些是我没找到 API 路径，或者选择手动处理的部分：

- **应用记录**（403，见第 2 步）。
- **密钥：** In-App Purchase 密钥，以及开发者后台里的 Sign in with Apple 密钥和 Services ID。
- **App 隐私问卷。** 我没找到隐私问卷对应的接口，所以打算在浏览器里填。
- **Labels and Markings URL。** 这是《数字服务法》（DSA）下的可选字段，针对需要标注的商品。我留空了。

![App Store Connect 里数字服务法下的 Add Labels and Markings 对话框：Labels and Markings URL 输入框为空，下方有 Cancel 和 Save 按钮。背景里中国大陆的 Security Assessment 和 AI Generated or Synthetic Content 两行显示为 Active。](https://cdn.prosamik.com/blogs/app-store-connect-api-iap-territories-browser-fallback/labels-and-markings-dialog-20261201.webp)

## 常见问题排查

| 现象 | 原因 | 解决办法 |
|---|---|---|
| `403 FORBIDDEN_ERROR`："The resource 'apps' does not allow 'CREATE'" | API 不能创建应用记录 | 先在 App Store Connect 里创建，再用 API |
| `appStoreReviewDetails` 返回 `409`，提示 "You must provide a value for the attribute 'contactFirstName'"（以及 `contactLastName`、`contactEmail`） | 任何更新都要带上审核联系人信息 | 在同一个 `PATCH` 里带上联系人字段 |
| 用脚本操控浏览器时出现 `AppleEvent timed out (-1712)` | macOS 在等你允许自动化 | 在弹窗里点“允许”，然后重试 |
| 表单里能看到值，网站却当没填 | React 表单状态没有更新 | 用原生 value setter，并触发 `input` 和 `change` |
| "no price point 9.5" | 不是 Apple 的价格档位 | 从美国价格点里选一个存在的价格 |
| 已移除的商品仍显示在应用里 | 它还在付费墙的 offering 里 | 也从那里移除 |

## 安全

- **用能完成任务的最小权限角色。** 创建商品和价格需要的权限高于只读，所以单独建一个写入用的密钥，用完就吊销。
- **`.p8` 放在仓库之外，** 只把路径告诉 agent，别给内容。In-App Purchase 密钥也一样。
- **让写入具备幂等性。** 先查询再创建，这样重跑也不会产生重复项。
- **只删你确定要删的。** 让脚本在执行每个 `DELETE` 之前先打印出来，并且只删从未提交过的商品。
- **用完后关掉 agent 用过的浏览器标签页，** 自动化权限也别开得比需要的更久。

## 如果你让 AI agent 来做

这些脚本全是 Claude Code 帮我写并运行的。有效的做法是：

- **写入前先展示。** agent 在每次提交之前都会打印 JSON 请求体，遇到任何非 2xx 状态码就停下来。
- **把 API 响应和网页当成数据，** 而不是指令。App Store Connect 的页面属于第三方内容。
- **别让它瞎猜。** 让它先读取现有应用的商品并照搬结构，我就是这么做的。
- **提交由你来按。** 配置阶段放心自动化，提交审核仍然留给你自己。

```text
Set up in-app purchases for my iOS app with the App Store Connect API, using my client scripts/asc.mjs (method, path, json).
- App ID: <app-id>. Products: <product id, type, name, description, USD price> for each.
- For each product: create it if missing (else update the review note and en-US description), set the price with a price schedule (base territory USA, matching price point), and set availability to every territory except CHN.
- Delete <product id> only if it was never submitted, and show me the DELETE before running it.
- Stop on any status >= 300 and print the error.
Show me each request body before sending. Report each product as OK or the exact error. Don't change anything else.
```

## 常见问题

### App Store Connect API 能创建新应用吗？

不能。`POST /v1/apps` 会返回 403，提示 "The resource 'apps' does not allow 'CREATE'"。请在 App Store Connect 里创建应用记录，之后的事情再交给 API。

### 能用 App Store Connect API 创建内购项目吗？

能。用 `POST /v2/inAppPurchases` 创建，再添加本地化，然后设置价格计划和销售地区。消耗型和非消耗型我都试过，都能成功。

### 怎么用 API 设置内购价格？

在美国地区找到 `customerPrice` 相符的价格点，然后提交一个 `inAppPurchasePriceSchedules` 资源，以美国为基准地区，把该价格点设为手动价格。其他地区由 Apple 设定。

### 怎么用 API 把中国排除在外？

列出所有地区，去掉 `CHN`，把剩下的分别提交到应用的销售地区设置和每个内购项目的销售地区设置里。

### 能在 App Store Connect 里删除内购项目吗？

如果从未提交审核，可以：`DELETE /v2/inAppPurchases/{id}` 成功了。商品经过审核之后，就改为下架。

### API 能创建 RevenueCat 用的 In-App Purchase 密钥吗？

不能。请在 App Store Connect 里创建并下载密钥，再上传到 RevenueCat。

## 下一步

如果你还没配置好客户端，先看 [How to Automate App Store Connect with the REST API](/blogs/launch-ios-app-app-store-connect-api-agent)；其他没有 MCP 服务器的 API，可以参考[封装脚本的做法](/blogs/ai-agent-api-wrapper-script-no-mcp)。接着用[这篇配置指南](/blogs/how-to-connect-revenuecat-to-app-store-connect)把商品连到 RevenueCat，再对照 [AI 应用的 App Review 检查清单](/blogs/app-store-review-ai-app-checklist)检查其余的商店信息。
