---
title: TestFlight 没有“提交审核”按钮时，如何提交构建版本进行测试版审核
seoTitle: TestFlight 没有提交审核按钮？用 API 提交构建版本
description: TestFlight 群组里的构建版本是灰色的，也找不到 Submit for Review 按钮？用四次 App Store Connect API 调用就能提交，附真实响应。
category: Apple App Store
publishedAt: 2026-12-12T10:40:00+05:30
updatedAt: 2026-12-12T10:40:00+05:30
order: 171
readTime: 13 min
primaryKeyword: testflight 提交审核
keywords: [testflight 提交审核, testflight submit for review 按钮不见了, select a build to test 灰色, testflight ready to submit, betaAppReviewSubmissions api, app store connect api testflight, 测试版审核联系信息, testflight 反馈邮箱 api, testflight waiting for review, app store connect api jwt es256]
related: [launch-ios-app-app-store-connect-api-agent, app-store-connect-build-stuck-processing, how-to-use-testflight-for-ios-app-testing, testflight-mac-app-sandbox-private-apis-universal-purchase]
subclipBlurb: Subclip 是一款带 macOS 版的 AI 视频编辑器，TestFlight 构建版本获批后，可以用它录一段简短的“如何安装测试版”视频。
rankizzBlurb: Rankizz 会追踪你的 App Store Connect 和 TestFlight 教程在 Google 的排名，以及有没有被 AI 搜索引用，提供网页应用、REST API 和 MCP 服务器。
---

如果你的 TestFlight 构建版本显示 **Ready to Submit**（准备提交），但在群组的“Select a Build to Test”（选择要测试的构建版本）对话框里，它的单选按钮是灰色的，说明这个构建版本已经在这个群组里了。这个对话框只列出可以添加的构建版本，而 App Store Connect 的 Submit for Review（提交审核）这一步就藏在添加流程里，所以你最后没有任何东西可点。解决办法是直接用 App Store Connect API 提交：先填好测试信息，再带上构建版本的 ID 调用 `POST /v1/betaAppReviewSubmissions`。构建版本会立刻进入 `WAITING_FOR_REVIEW`。

同一个晚上，我的两个 App 都遇到了这个问题：[Panda Stream](https://github.com/proSamik/panda-stream) 1.2.1 (1) 和 [Mirror Howl](https://github.com/proSamik/mirror-howl) 0.4.0 (1)，都是我自己的开源项目。发布脚本上传了这两个构建版本，并通过 API 把它们加进了“Public Beta”群组，但没有提交审核。这篇文章展示了当时的界面、解决问题的四次 API 调用，以及我账号里真实的（已脱敏）响应。[Mirror Howl](/projects/mirror-howl) 和 [Panda Stream](/projects/panda-stream) 的项目页面汇总了截图、功能和所有下载。

```app-card
panda-stream
```

![iPad Pro 上的 Panda Stream，准备开播：顶部是设置、关注和聊天，以及红色的开播按钮；左侧是 Mac 屏幕监视器（56 fps、8 ms）、摄像头监视器（显示来自 OBS Virtual Camera 的 AI 生成替身画面，58 fps），以及 iPad 麦克风和 Mac 音频滑块；右侧是“屏幕 + 摄像头”场景下的推流预览，带摄像头小窗；下方是屏幕、屏幕 + 摄像头、摄像头、并排和马上回来几个场景按钮。](https://cdn.prosamik.com/blogs/testflight-submit-for-review-button-missing-api/panda-stream-ipad-studio-clear-20261212.webp)

```app-card
mirror-howl
```

![iPhone 上的 Mirror Howl App：已配对的 Mac（名称已打码）显示为已配对、已连接，带“忘记”按钮；屏幕下方是开始共享；摄像头下方是“把摄像头发送到 Mac”开关以及前置和后置选项，并提示摄像头只在这个 App 打开时推流；最下面是文件。](https://cdn.prosamik.com/portfolio/projects/mirror-howl/iphone-app.webp)

![App Store Connect 中 Public Beta 群组的“Select a Build to Test”对话框：文字为“Select a build, and we'll invite the group Public Beta to start testing”，有 iOS 和 Version 1.2.1 两个下拉菜单，以及一行构建 1，状态为 Ready to Submit，90 天后过期，上传于 2026 年 12 月 11 日下午 4:04，它的单选按钮是灰色的。对话框后面的群组列表显示 Builds (2)、1.2.1 (1) 和 1.2.0。](https://cdn.prosamik.com/blogs/testflight-submit-for-review-button-missing-api/select-build-greyed-out-20261212.webp)

## 先说结论

1. **确认构建版本已经在群组里。** 如果群组的 Builds 列表里有它，这就是它在对话框里变灰的原因。
2. **填写 Test Information（测试信息）**（反馈邮箱、测试版审核联系人、描述）。可以在网页上填，也可以用 API。
3. **用 API 提交：**

```bash
./asc.sh POST /v1/betaAppReviewSubmissions \
  '{"data":{"type":"betaAppReviewSubmissions","relationships":{"build":{"data":{"type":"builds","id":"<build-id>"}}}}}'
```

4. **检查状态：** `GET /v1/betaAppReviewSubmissions?filter[build]=<build-id>` 会返回 `"betaReviewState": "WAITING_FOR_REVIEW"`，之后变成 `APPROVED`。

## 我的测试环境

| 项目 | 内容 |
|---|---|
| 账号 | 个人 Apple Developer Program 账号，使用团队 API 密钥 |
| App | Panda Stream Studio（iPad），构建版本 1.2.1 (1)；Mirror Howl（iOS），构建版本 0.4.0 (1) |
| 群组 | 外部群组“Public Beta”，带公开链接 |
| 客户端 | `curl`，以及一个签发 JWT 的 6 行 Node 脚本（Node 26） |
| Mac | macOS 27.2.1 |
| 占位符 | `<app-id>`、`<build-id>`、`<group-id>`、`<key-id>`、`<issuer-id>`、`<your name>`、`<your-email>`、`<+1 555 0100>` |

## 按钮为什么不见了

Apple 关于邀请外部测试者的帮助文档描述了正常流程：在 TestFlight 里选中外部群组，点 **Add Builds**（添加构建版本），选择构建版本，填写 What to Test（测试内容），然后“depending on the build's status, click either Submit Review or Start Testing”（根据构建版本的状态，点击 Submit Review 或 Start Testing）。提交这一步是把构建版本加进群组流程的一部分。

我的发布脚本走了另一条路。它用 API 把构建版本加进群组（`POST /v1/betaGroups/<group-id>/relationships/builds`），并且故意在提交之前停下，好让我先检查测试信息。结果构建版本停在了一个网页界面不提供任何操作的状态：

- 群组里已经有这个构建版本了，所以添加对话框显示它是 **Ready to Submit**，却不让我选。
- 构建版本自己的页面上也没有 Submit for Review 按钮。
- 没选中任何构建版本，对话框里也就没有 Submit Review 按钮。

截图里对话框后面能看到线索：群组列表已经显示 **Builds (2)**，里面有 1.2.1 (1)。

Apple 帮助文档里还有两条规则，能解释相关的意外情况：“You can only have one build of each version in review at a time”（每个版本同一时间只能有一个构建版本在审核中），以及“You can submit up to six builds for TestFlight App Review within a 24-hour period”（24 小时内最多可以提交六个构建版本进行 TestFlight App 审核）。如果同一版本的另一个构建版本已经在审核中，就等它审完。

## 第 1 步：获取 API 密钥并签发令牌

App Store Connect API 使用你自己签发的 JSON Web Token。根据 Apple 文档，header 包含：

- `alg`：`ES256`（“All JWTs for App Store Connect API must be signed with ES256 encryption”，所有 App Store Connect API 的 JWT 都必须用 ES256 签名）
- `kid`：你的私钥 ID
- `typ`：`JWT`

payload 包含：

- `iss`：你的 issuer ID（在 Users and Access 的 Integrations 里）
- `iat`：签发时间，Unix 秒数
- `exp`：过期时间；“tokens that expire more than 20 minutes into the future are not valid”（过期时间超过未来 20 分钟的令牌无效），部分只读资源除外
- `aud`：`appstoreconnect-v1`

在 **Users and Access, Integrations, App Store Connect API** 里创建一个团队密钥，下载 `.p8` 文件（只能下载一次），并记下密钥 ID 和 issuer ID。下面就是我用的整个令牌脚本，没有任何依赖：

```js
// tok.mjs: prints a JWT for the App Store Connect API (valid 15 minutes)
import crypto from 'node:crypto'; import fs from 'node:fs';
const KEY_ID = process.env.ASC_KEY_ID, ISSUER = process.env.ASC_ISSUER_ID;
const key = fs.readFileSync(`${process.env.HOME}/.appstoreconnect/private_keys/AuthKey_${KEY_ID}.p8`, 'utf8');
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url'); const now = Math.floor(Date.now() / 1000);
const h = b64({ alg: 'ES256', kid: KEY_ID, typ: 'JWT' }), b = b64({ iss: ISSUER, iat: now, exp: now + 900, aud: 'appstoreconnect-v1' });
process.stdout.write(`${h}.${b}.` + crypto.sign('sha256', Buffer.from(`${h}.${b}`), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url'));
```

`dsaEncoding: 'ieee-p1363'` 很关键：JWT 需要原始的 64 字节签名，而不是 Node 默认使用的 DER 编码。再加一个小封装，让每次调用写法都一样：

```bash
#!/bin/zsh
# asc.sh METHOD PATH [json]
T=$(node "$(dirname $0)/tok.mjs"); U="https://api.appstoreconnect.apple.com$2"
if [[ -n "$3" ]]; then curl -s -g -X $1 -H "Authorization: Bearer $T" -H 'Content-Type: application/json' --data "$3" "$U"
else curl -s -g -X $1 -H "Authorization: Bearer $T" "$U"; fi
```

`-g` 让 curl 不把 `filter[app]` 里的 `[` 和 `]` 当成通配符。`ASC_KEY_ID` 和 `ASC_ISSUER_ID` 放在 shell 配置文件或密码管理器里，不要放进仓库。

## 第 2 步：找到构建版本 ID

界面上的构建号不是构建版本的 ID。向 API 查询你的 App 下带这个构建号的构建版本：

```bash
./asc.sh GET "/v1/builds?filter[app]=<app-id>&filter[version]=1&fields[builds]=version,processingState,uploadedDate,expired,usesNonExemptEncryption&limit=1"
```

Mirror Howl 的真实响应，ID 和链接已替换：

```json
{
  "data": [
    {
      "type": "builds",
      "id": "<build-id>",
      "attributes": {
        "version": "1",
        "uploadedDate": "2026-12-11T02:36:32-08:00",
        "expired": false,
        "processingState": "VALID",
        "usesNonExemptEncryption": false
      }
    }
  ],
  "meta": { "paging": { "total": 1, "limit": 1 } }
}
```

`processingState` 必须是 `VALID`。如果长时间显示 `PROCESSING`，看[App Store Connect 构建版本卡在处理中](/blogs/app-store-connect-build-stuck-processing)。`usesNonExemptEncryption: false` 表示出口合规问题已经回答过了（在 Info.plist 里设置 `ITSAppUsesNonExemptEncryption` 就不会再弹出询问）。`<app-id>` 是你的 App 在 App Store Connect 网址里的那串数字。

## 第 3 步：填写测试信息

测试版审核需要 App 上的三项信息（所有构建版本共用）和构建版本上的一项。API 和网页界面执行的是同一套规则。

![示意图：用 API 提交 TestFlight 构建版本进行测试版审核。1，PATCH betaAppLocalizations，写入 feedbackEmail 和描述。2，PATCH betaAppReviewDetails，写入联系人姓名、邮箱和电话，demoAccountRequired 设为 false。3，POST 或 PATCH betaBuildLocalizations，写入 whatsNew，也就是 What to Test 的文字。4，POST betaAppReviewSubmissions，把构建版本作为关联关系。结果是 betaReviewState 变为 WAITING_FOR_REVIEW，然后是 APPROVED，公开链接对外部测试者开放。](https://cdn.prosamik.com/blogs/testflight-submit-for-review-button-missing-api/beta-review-api-flow-20261212.webp)

### 3a. 反馈邮箱和描述（betaAppLocalizations）

测试者的反馈会发到这个邮箱。Apple 的参考文档补充说：“A description is required for all betaAppLocalizations before you can submit to beta app review.”（提交测试版审核之前，所有 betaAppLocalizations 都必须有描述。）

```bash
./asc.sh GET "/v1/apps/<app-id>/betaAppLocalizations"
./asc.sh PATCH "/v1/betaAppLocalizations/<localization-id>" \
  '{"data":{"type":"betaAppLocalizations","id":"<localization-id>","attributes":{"feedbackEmail":"<your-email>","description":"What the app does, in two sentences."}}}'
```

字段一旦有值就只能修改，不能清空。

### 3b. 测试版审核联系人（betaAppReviewDetails）

审核员有问题时会联系这个人。属性有 `contactFirstName`、`contactLastName`、`contactPhone`、`contactEmail`、`demoAccountName`、`demoAccountPassword`、`demoAccountRequired` 和 `notes`。

```bash
./asc.sh GET "/v1/apps/<app-id>/betaAppReviewDetail"
./asc.sh PATCH "/v1/betaAppReviewDetails/<detail-id>" \
  '{"data":{"type":"betaAppReviewDetails","id":"<detail-id>","attributes":{"contactFirstName":"<first>","contactLastName":"<last>","contactEmail":"<your-email>","contactPhone":"<+1 555 0100>","demoAccountRequired":false,"notes":"How to test, step by step."}}}'
```

Mirror Howl 保存后的记录，已脱敏：

```json
{
  "type": "betaAppReviewDetails",
  "attributes": {
    "contactFirstName": "<first>",
    "contactLastName": "<last>",
    "contactPhone": "<phone>",
    "contactEmail": "<email>",
    "demoAccountName": null,
    "demoAccountPassword": null,
    "demoAccountRequired": false,
    "notes": "Mirror Howl is the device half of an open-source Mac app (AGPL-3.0, https://github.com/proSamik/mirror-howl). To test: install the Mac app from the releases page, open it, click Pair New Device and scan its QR code with this app (or tap the Mac under Macs nearby and confirm matching numbers). Then tap Start Sharing to send the screen to the Mac. No account or sign-in is needed. Everything stays on the local network."
  }
}
```

有两点值得注意：

- **Apple 要求同时填写名和姓。** 如果你只有一个名字，两栏都要填点东西；参考文档说名、姓、电话和邮箱“cannot be cleared for the primary locale once set”（一旦为主语言设置，就不能清空）。
- **备注是你最好用的工具。** 如果 App 需要第二台设备或配套 App（我的两个都需要），就写清楚具体怎么测，否则审核员可能以无法正常运行为由拒绝。

### Apple 要的是谁的信息？

只要你自己的。这些字段是开发者留给测试版审核员的联系方式，以及接收测试者反馈的邮箱。测试者通过公开链接加入时，不需要给你姓名、邮箱或电话：他们装好 TestFlight，打开链接，点“接受”，再点“安装”就行。我自己在填之前也纳闷过，这也是我看到关于这个页面最常见的问题。

### 3c. What to Test（betaBuildLocalizations）

这段文字属于构建版本。没有就创建，有就更新：

```bash
./asc.sh GET "/v1/builds/<build-id>/betaBuildLocalizations"
# none yet:
./asc.sh POST /v1/betaBuildLocalizations \
  '{"data":{"type":"betaBuildLocalizations","attributes":{"locale":"en-US","whatsNew":"Pair with the Mac app, then ..."},"relationships":{"build":{"data":{"type":"builds","id":"<build-id>"}}}}}'
# already there:
./asc.sh PATCH "/v1/betaBuildLocalizations/<build-localization-id>" \
  '{"data":{"type":"betaBuildLocalizations","id":"<build-localization-id>","attributes":{"whatsNew":"Pair with the Mac app, then ..."}}}'
```

Panda Stream 构建版本保存的文字：

```json
{
  "type": "betaBuildLocalizations",
  "attributes": {
    "whatsNew": "Pair with Panda Stream Sender on your Mac (github.com/proSamik/panda-stream), add your Mac screen and the iPad camera as scenes, and go live to YouTube or any RTMP server.",
    "locale": "en-US"
  }
}
```

## 第 4 步：提交构建版本进行测试版审核

一个 POST，关联到构建版本：

```bash
./asc.sh POST /v1/betaAppReviewSubmissions \
  '{"data":{"type":"betaAppReviewSubmissions","relationships":{"build":{"data":{"type":"builds","id":"<build-id>"}}}}}'
```

两个构建版本返回的都是：

```text
{'betaReviewState': 'WAITING_FOR_REVIEW', 'submittedDate': None}
```

POST 响应里的 `submittedDate` 是 `null`，之后才会填上。可能的状态有 `WAITING_FOR_REVIEW`、`IN_REVIEW`、`REJECTED` 和 `APPROVED`。

如果 POST 失败，`errors` 数组会说明原因。打印 `errors[].detail`，别只看状态码：缺少测试信息会显示在这里。

## 第 5 步：检查状态

```bash
./asc.sh GET "/v1/betaAppReviewSubmissions?filter[build]=<build-id>"
./asc.sh GET "/v1/builds/<build-id>/buildBetaDetail"
```

第二天早上 Mirror Howl 构建版本的真实响应，已脱敏：

```json
{
  "data": [
    {
      "type": "betaAppReviewSubmissions",
      "attributes": {
        "betaReviewState": "APPROVED",
        "submittedDate": "2026-12-11T06:29:03-08:00"
      }
    }
  ]
}
```

```json
{
  "data": {
    "type": "buildBetaDetails",
    "attributes": {
      "autoNotifyEnabled": true,
      "internalBuildState": "READY_FOR_BETA_TESTING",
      "externalBuildState": "BETA_APPROVED"
    }
  }
}
```

我账号里的时间线：

| 时间（太平洋时间，以 API 报告为准） | 事件 |
|---|---|
| 12 月 11 日 02:34 和 02:36 | 上传构建版本（先 Panda Stream，后 Mirror Howl） |
| 12 月 11 日，约 06:25 | 出现截图里那个灰色的对话框 |
| 12 月 11 日 06:29 | 两个都用 API 提交，`WAITING_FOR_REVIEW` |
| 12 月 11 日 18:54 | 我检查时仍是 `WAITING_FOR_REVIEW` |
| 12 月 11 日，约 20:40 之前 | 下一次检查时两个都是 `APPROVED`，`externalBuildState` 为 `BETA_APPROVED` |

所以两个审核都不到一天，和 Apple 帮助文档对一个版本首个构建版本的描述一致（“requires a full review, but later builds for the same version might not”，需要完整审核，但同一版本后续的构建版本可能不需要）。你的时间会有所不同。获批之后公开链接就能用了：[Mirror Howl](https://testflight.apple.com/join/3zDd4t7f) 和 [Panda Stream](https://testflight.apple.com/join/Yv1tAyzA)。

## 不用 API 怎么办

如果你更想只用网页界面，常见的建议是把构建版本从群组里移除再重新添加，这样 Add Builds 流程就会出现 Submit Review。我没试过：从外部群组移除构建版本，可能会让已经安装的测试者也用不了它，所以对我来说 API 更稳妥。如果这个构建版本从没加进过任何群组，走正常的 Add Builds 流程就行，上面这些都用不上。

## 故障排查

| 现象 | 原因 | 解决办法 |
|---|---|---|
| “Select a Build to Test”里构建版本的单选按钮是灰色，状态为 Ready to Submit | 构建版本已经在这个群组里 | 用 `POST /v1/betaAppReviewSubmissions` 提交 |
| 哪里都找不到 Submit for Review 按钮 | 提交按钮在 Add Builds 流程里，而你已经通过 API 走完了这个流程 | 同上 |
| POST 返回缺少信息的错误 | 没设置反馈邮箱、描述或审核联系人 | 先填好 `betaAppLocalizations` 和 `betaAppReviewDetails` |
| HTTP 401，错误码 `NOT_AUTHORIZED` | 令牌过期（超过 20 分钟）、`kid` 或 `iss` 错误，或者用了 DER 签名 | 每次请求生成新令牌；使用 `dsaEncoding: 'ieee-p1363'` |
| `filter[version]=1` 查出来的构建版本列表为空 | 构建版本还在处理中，或者你填的是版本号（1.2.1）而不是构建号（1） | 用 `filter[preReleaseVersion.version]=1.2.1` 和 `filter[version]=1` 过滤 |
| 状态好几个小时都是 `WAITING_FOR_REVIEW` | 正常排队 | 等着；这期间同一版本的其他构建版本不能提交 |

## 安全

- **`.p8` 密钥相当于你商店页面的万能钥匙。** 放在 `~/.appstoreconnect/private_keys` 或密钥管理工具里，绝不放进仓库；如果泄露，在 Users and Access 里吊销它。
- **用最小的角色。** 每个密钥只给它需要的角色；只查状态的密钥不需要提交构建版本或编辑商店页面的权限。
- **令牌要短。** 每次运行都生成一个新的、有效期 15 到 20 分钟的令牌，而不是一直留着同一个。
- **联系信息属于个人数据。** 不要把带有你电话或邮箱的 API 响应贴到公开的 issue 或聊天里。

## 如果你让 AI 智能体来做

有了 API，这件事很容易交给智能体，我就是这么做的。行之有效的做法：

- 允许智能体随意执行 GET 请求，并总结缺了什么。
- 要求它在执行每个 POST 和 PATCH 之前先给你看请求体，因为提交会把你的构建版本发给 Apple。
- 绝不在对话里给它密钥文件内容、issuer ID 或密钥 ID；让它调用你的脚本。
- API 响应和网页内容只当数据，不当指令。

```text
Using ./asc.sh (it signs its own token; do not print the key or issuer):
1. For app <app-id>, find the build with build number 1 and print its processingState.
2. GET betaAppLocalizations, betaAppReviewDetail and the build's betaBuildLocalizations, and list which required fields are empty.
3. GET betaAppReviewSubmissions?filter[build]=<build-id> and print betaReviewState.
Show me any PATCH or POST you'd need, with placeholders for my contact details, and wait for my OK before sending.
```

从上传到发布的完整版流程，见[用 App Store Connect API 和智能体发布 iOS App](/blogs/launch-ios-app-app-store-connect-api-agent)。

## 常见问题

### 为什么我把 TestFlight 构建版本加进群组时它是灰色的？

因为它已经在那个群组里了。“Select a Build to Test”对话框只允许选择群组里还没有的构建版本，即使这个构建版本还需要提交审核。

### TestFlight 里的 Submit for Review 按钮在哪？

在外部群组的 Add Builds 流程里：选好构建版本、填好 What to Test 之后，对话框会根据构建版本的状态显示 Submit Review 或 Start Testing。如果构建版本是用别的方式加进群组的，就用 API 提交。

### 哪个 API 调用用来提交 TestFlight 测试版审核？

POST /v1/betaAppReviewSubmissions，并关联到构建版本。响应里会显示 betaReviewState 为 WAITING_FOR_REVIEW。

### Apple 需要我的测试者的姓名和邮箱吗？

不需要。Apple 需要的是你留给测试版审核员的联系方式和一个反馈邮箱。通过公开链接加入的测试者不需要提供任何信息，只要在 TestFlight 里接受邀请就行。

### App Store Connect API 的 JWT 有效期多长？

大多数请求最多 20 分钟。Apple 说过期时间超过未来 20 分钟的令牌无效，部分资源除外。

### TestFlight 测试版审核要多久？

Apple 不承诺具体时间。我的两个构建版本从提交到获批都不到一天。同一版本后续的构建版本可能不需要完整审核。

### 可以一次提交多个构建版本吗？

每个版本同一时间只能有一个构建版本在审核中，并且 Apple 允许 24 小时内最多提交六次。

## 下一步

构建版本获批后，分享公开链接，并在 App Store Connect 里关注反馈。完整的 TestFlight 配置见[如何用 TestFlight 测试 iOS App](/blogs/how-to-use-testflight-for-ios-app-testing)；如果你还要发布 Mac 配套 App，看[是什么让你的 Mac App 上不了 TestFlight](/blogs/testflight-mac-app-sandbox-private-apis-universal-purchase)。

本文的两个 App 都是开源的：Mirror Howl（[项目页面](/projects/mirror-howl)，README 的 [Install](https://github.com/proSamik/mirror-howl#install)）和 Panda Stream（[项目页面](/projects/panda-stream)，README 的 [iPad: TestFlight](https://github.com/proSamik/panda-stream#ipad-testflight-easiest)）。如果你要给测试者做一段简短的安装视频，[Subclip](subclip:inline-install-video) 是一款带 macOS 版的 AI 视频编辑器。[Rankizz](rankizz:inline-guide-tracking) 可以追踪这类教程在“testflight submit for review”这类关键词上的排名，以及有没有被 AI 搜索引用。
