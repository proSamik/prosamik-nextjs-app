---
title: 如何用 App Store Connect API 上传 App Store 截图、产品页头图和搜索结果素材
seoTitle: 如何用 App Store Connect API 上传头图和截图
description: 用 App Store Connect API 上传 iPhone 和 iPad 截图、iOS 27 产品页头图和搜索结果视频，附我们实际跑过的 Node 脚本。
category: Apple App Store
publishedAt: 2026-12-13T23:35:00+05:30
updatedAt: 2026-12-14T20:00:00+05:30
order: 178
readTime: 21 min
primaryKeyword: app store header image
keywords: [app store header image, app store connect api screenshots, upload screenshots app store connect api, app store search results asset, appAssetLibraryPlacements, product page header asset, app store connect asset library api, appScreenshotSets api, ios 27 product page header, app store search results video, APP_IPHONE_67 display type, app store connect openapi spec, app store 产品页头图, app store connect api 上传截图, app store 搜索结果视频, app store 头图尺寸, ios 27 产品页头图, app store connect 素材库 api]
related: [app-store-screenshots-claude-code, launch-ios-app-app-store-connect-api-agent, app-store-connect-api-automation-use-cases, how-to-create-app-store-screenshots-figma]
subclipBlurb: 本文用的应用是 Subclip 的 Viral Captions（iPhone 和 iPad 版）。Subclip 还能录制和剪辑简短的屏幕视频，正好拿来做搜索结果素材。
rankizzBlurb: 换上新截图和新头图之后，Rankizz 帮你追踪应用落地页和商店相关文章在 Google 的排名，以及有没有被 AI 搜索引用。
---

App Store 产品页上的每一样视觉素材，都能用 App Store Connect API 上传：iPhone 和 iPad 截图走截图组，iOS 27 新增的产品页头图和搜索结果素材走 App Asset Library 和 placement。这篇用我们 2026 年 12 月 13 日实际跑过的 Node 脚本演示这两套流程。那次我们给自己的 iOS 应用 Viral Captions（[Subclip](subclip:inline-viral-captions) 出品，2.0 版）上传了 6 张 iPhone 截图、6 张 iPad 截图、一张 3840x1646 的头图和一段 5 秒的搜索结果视频。全部处理成功，脚本没有提交任何审核。

本文适合已经有 App Store Connect API 密钥、或者想把这件事交给 AI agent 的 iOS 开发者。你需要一台 Mac 或任何装了 Node 18 及以上版本的机器、一个 API 密钥、一个处于 Prepare for Submission 状态的版本，以及做好的图片和视频文件。下文的 ID 和密钥都是占位符（`MY_APP_ID`、`MY_LOCALIZATION_ID`、`MY_KEY_ID`、`MY_ISSUER_ID`）。

## 简短回答

截图和新的创意素材，用的是 API 里两块不同的部分。

1. **截图：** 找到版本的本地化，为显示类型找到或创建一个 `appScreenshotSets` 条目（1290x2796 用 `APP_IPHONE_67`，2732x2048 用 `APP_IPAD_PRO_3GEN_129`），用 `POST /v1/appScreenshots` 预留每个文件，把字节 `PUT` 到 `uploadOperations` 里的每个 URL，再用 `uploaded: true` 和 MD5 格式的 `sourceFileChecksum` 去 `PATCH` 这张截图。等 `assetDeliveryState` 变成 `COMPLETE`。
2. **头图和搜索结果素材：** `GET /v1/apps/{id}/assetLibrary`，用 `category: "CREATIVE_ASSETS"` 创建一条 `appAssetLibraryImages` 或 `appAssetLibraryVideos` 记录，上传各个分片，用 `uploaded: true` 去 `PATCH`，轮询素材的 `state`，然后 `POST /v1/appAssetLibraryPlacements`，`placementType` 填 `PRODUCT_PAGE_HEADER_ASSET` 或 `APP_STORE_SEARCH_RESULTS_ASSET`，并关联到 `appStoreVersionLocalization`。

两者都随版本一起送 App Review。本文的每个接口和枚举值都对照过 Apple 的 App Store Connect OpenAPI 规范 4.6.1 版。

![各类素材在 App Store 上的位置：搜索结果素材（APP_STORE_SEARCH_RESULTS_ASSET，3:2 的图片或 5 到 30 秒的视频）出现在搜索结果里，点进应用后打开的是产品页头图（PRODUCT_PAGE_HEADER_ASSET，3840x1646 的图片或视频），往下滑是 iPhone 6.9 英寸和 iPad 13 英寸的截图组，而 App Store 版本的本地化同时承载 placement 和截图组](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/where-assets-show-20261213.webp)

## iOS 27 有什么变化：头图和搜索结果素材

iOS 27 给应用在 App Store 上的展示新增了两种创意素材：产品页顶部一张宽幅的**产品页头图**，以及在 App Store 搜索里展示你的应用时用的**搜索结果素材**。两者都可以是图片或视频，都有一个必须容纳所有重要内容的安全区域，也都和截图一样按版本的本地化挂载。

下面是我们按其制作、并被 App Store Connect 接受的规格：

| 素材 | 尺寸 | 格式 | 安全区域 | 说明 |
| --- | --- | --- | --- | --- |
| 产品页头图 | 3840x1646 | 图片或视频 | 1646x661，起点 x 1097、y 493 | 通用素材必须是 PNG |
| 搜索结果素材 | 3:2，最小 1920x1280，最大 3840x2560 | 图片或视频 | 2168x1030，起点 x 836、y 765（按最大尺寸） | 视频 5 到 30 秒，30 或 60 fps，在搜索中静音播放 |
| iPhone 截图 | 1290x2796（6.9 英寸） | PNG 或 JPEG | 不适用 | 显示类型 `APP_IPHONE_67` |
| iPad 截图 | 2732x2048（13 英寸，横屏） | PNG 或 JPEG | 不适用 | 显示类型 `APP_IPAD_PRO_3GEN_129` |

所有文件都不能带 alpha 通道。上传前把每张 PNG 拍平到纯色背景上（ImageMagick 的 `-background white -alpha remove -alpha off` 就能做到）。

我们的头图上有 Subclip 的标志和文字标识、一行“Add viral captions in one tap”、一排七张字幕样式卡片，还有一只点着“tap”这个词的手。所有重要内容都放在中间 1646x661 的安全区域里。

![Viral Captions 的 3840x1646 App Store 产品页头图（缩小展示）：顶部是 Subclip 标志和蓝青两色的文字标识，标题“Add viral captions in one tap”，下面一排七张竖版字幕样式卡片，每张里都有一位正在说话的创作者，包括中间卡片里的“Dynamic Captions”，以及“moments people REMEMBER”“right captions can”“If your videos”“building with Subclip”和“that already look good feel native”，还有一只黄色的 3D 指向手势点着“tap”这个词](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/header-asset-20261213.webp)

那张静态头图是第一版。一天后，我们换成了一段 6 秒的头图视频：标志和标题先在画面中央，一只手点一下“tap”，文字随后滑到顶部，七段字幕视频逐个登场，最后所有卡片一起闪光。上传走的还是同一套 App Asset Library 流程：先删掉旧的头图 placement，再作为 `appAssetLibraryVideos` 素材、用新的 `referenceName` 上传（见下文“替换已经挂上的头图或搜索结果素材”）。

![Viral Captions 头图视频（动图）：Subclip 标志和“Add viral captions in one tap”在画面中央，一只黄色的 3D 指向手势点一下“tap”，泛起一圈波纹；随后文字滑到顶部，七段竖版创作者字幕样式视频从左到右逐个出现，最后所有卡片一起闪光。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/viral-captions-header-video-20261213.webp)

搜索结果素材是一段 1920x1280、30 fps、正好 5.0 秒、没有音轨的视频：顶部是标志和标题，下面是一面由七列字幕卡片组成的墙，各列交替向上、向下滚动。每一列在 5 秒内正好移动一个重复单元，所以最后一帧和第一帧完全一样，循环毫无接缝。

![1920x1280 搜索结果视频在 0 秒、1.25 秒和 2.5 秒的三帧：每一帧顶部都是白底上的 Subclip 标志和标题“Add viral captions in one tap”，下面七列带创作者的字幕样式卡片在各帧之间上下移动](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/search-video-frames-20261213.webp)

## 运行环境

| 项目 | 内容 |
| --- | --- |
| 机器 | Mac，Node 18+（内置 `fetch` 和 `crypto`，不装任何包） |
| API | App Store Connect API，OpenAPI 规范 4.6.1 |
| 应用 | 一个 iOS 应用，2.0 版处于 Prepare for Submission，一个本地化（英语） |
| 文件 | 6 张 1290x2796 的 iPhone PNG、6 张 2732x2048 的 iPad PNG、3840x1646 的头图 PNG、1920x1280 的搜索结果 MP4 |
| 日期 | 2026 年 12 月 13 日 |

## 认证简述

API 接受一个用你的 `.p8` 密钥以 ES256 签名、有效期很短的 JWT。完整的配置（创建密钥、选择角色、给 agent 准备文档）见[用 REST API 和 AI agent 脚本自动化 App Store Connect](/blogs/launch-ios-app-app-store-connect-api-agent)。下面是后面所有脚本共用的小工具，不需要任何包。

最容易踩坑的一点：Node 的 `crypto.sign` 默认返回 DER 格式的签名，而 JWT 需要原始的 64 字节格式，所以要传 `dsaEncoding: "ieee-p1363"`。

```js
// asc.cjs: token + tiny API helper. Key file lives outside the repo.
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');

const KEY_ID = process.env.MY_KEY_ID;        // e.g. set in a shell profile, never in the repo
const ISSUER_ID = process.env.MY_ISSUER_ID;
const key = fs.readFileSync(path.join(os.homedir(), '.appstoreconnect/private_keys', `AuthKey_${KEY_ID}.p8`));

function jwt() {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const head = b64({ alg: 'ES256', kid: KEY_ID, typ: 'JWT' });
  const body = b64({ iss: ISSUER_ID, iat: now, exp: now + 1100, aud: 'appstoreconnect-v1' });
  const sig = crypto.sign('sha256', Buffer.from(`${head}.${body}`), { key, dsaEncoding: 'ieee-p1363' });
  return `${head}.${body}.${sig.toString('base64url')}`;
}

const TOKEN = jwt(); // valid for about 18 minutes, under Apple's 20 minute limit

async function api(method, url, body) {
  const full = url.startsWith('http') ? url : 'https://api.appstoreconnect.apple.com' + url;
  const res = await fetch(full, {
    method,
    headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${url} ${res.status} ${text.slice(0, 600)}`);
  return text ? JSON.parse(text) : {};
}

module.exports = { api, fs, crypto };
```

密钥 ID 和 issuer ID 放在环境变量或主目录下的 env 文件里，`.p8` 文件不要放进任何仓库。

## 第 1 步：找到版本和它的本地化

截图、头图和搜索结果素材都挂在 **App Store 版本的本地化**上，所以第一件事是拿到它的 ID。三个只读调用就够了。

```js
const { api } = require('./asc.cjs');

const apps = await api('GET', '/v1/apps?filter[bundleId]=com.example.myapp');
const app = apps.data[0];                                   // MY_APP_ID

const versions = await api('GET', `/v1/apps/${app.id}/appStoreVersions?limit=10`);
const v = versions.data.find((x) => x.attributes.versionString === '2.0' && x.attributes.platform === 'IOS');

const locs = await api('GET', `/v1/appStoreVersions/${v.id}/appStoreVersionLocalizations`);
for (const l of locs.data) {
  const sets = await api('GET', `/v1/appStoreVersionLocalizations/${l.id}/appScreenshotSets?include=appScreenshots`);
  console.log(l.id, l.attributes.locale,
    sets.data.map((s) => `${s.attributes.screenshotDisplayType}:${(s.relationships.appScreenshots.data || []).length}`).join(' '));
}
```

输出会告诉你哪些显示尺寸已经有截图。我们这次的 2.0 草稿，从 1.x 版本沿用了一个装着 4 张截图的旧 `APP_IPHONE_65` 截图组，以及一个装着 4 张旧截图的 iPad 截图组。把你要用的本地化 ID 复制到上传脚本里，作为 `MY_LOCALIZATION_ID`。

## 第 2 步：把截图上传到截图组

上传一张截图分四步：找到或创建截图组、预留截图、上传分片、带校验和提交。Apple 会把文件切成若干分片，并在 `uploadOperations` 里为每个分片给出签名 URL、方法、请求头、偏移量和长度。

![用 App Store Connect API 上传一张截图：用 GET 请求本地化的 appScreenshotSets 找到截图组，用 POST /v1/appScreenshots 加 fileName 和 fileSize 预留，按每个 uploadOperation 用 PUT 上传分片，用 PATCH uploaded true 加 MD5 校验和提交，然后轮询直到 assetDeliveryState 变成 COMPLETE](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/screenshot-upload-flow-20261213.webp)

### 显示类型和尺寸

显示类型决定了 Apple 接受哪种像素尺寸。下面这两种就能覆盖一个现代的 iPhone 和 iPad 应用：

| 设备 | 显示类型 | 我们上传的尺寸 |
| --- | --- | --- |
| iPhone 6.9 英寸 | `APP_IPHONE_67` | 1290x2796 竖屏 |
| iPhone 6.1 英寸 | `APP_IPHONE_61` | 1179x2556 竖屏（见“提交时踩的坑”） |
| iPad 13 英寸 | `APP_IPAD_PRO_3GEN_129` | 2732x2048 横屏 |

如果只提供 6.9 英寸的 iPhone 截图组，App Store Connect 会把它缩放到更小的 iPhone 上。但前提是没有更小尺寸的截图组，所以我们删掉了旧的 6.5 英寸截图组（第 4 步），让新的 6.9 英寸截图显示在所有 iPhone 上。

### 上传脚本

这是 iPhone 的脚本，为了方便阅读做了删减和重新排版。它按文件名顺序上传文件夹里的每张 PNG，所以文件要命名成 `01-cover.png`、`02-styles.png` 这样。

```js
// shots.cjs: node shots.cjs ./iphone-pngs
const { api, fs, crypto } = require('./asc.cjs');
const path = require('path');

const LOC = 'MY_LOCALIZATION_ID';
const TYPE = 'APP_IPHONE_67';               // 1290x2796
const dir = process.argv[2];

(async () => {
  // 1. Find or create the set for this display type
  const sets = await api('GET', `/v1/appStoreVersionLocalizations/${LOC}/appScreenshotSets?include=appScreenshots`);
  let set = sets.data.find((s) => s.attributes.screenshotDisplayType === TYPE);
  if (set && (set.relationships.appScreenshots.data || []).length) {
    console.log('set already has screenshots, stopping');  // replace on purpose, see Step 4
    return;
  }
  if (!set) {
    set = (await api('POST', '/v1/appScreenshotSets', { data: {
      type: 'appScreenshotSets',
      attributes: { screenshotDisplayType: TYPE },
      relationships: { appStoreVersionLocalization: { data: { type: 'appStoreVersionLocalizations', id: LOC } } },
    } })).data;
  }

  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.png')).sort()) {
    const buf = fs.readFileSync(path.join(dir, f));

    // 2. Reserve: Apple answers with uploadOperations
    const sc = (await api('POST', '/v1/appScreenshots', { data: {
      type: 'appScreenshots',
      attributes: { fileName: f, fileSize: buf.length },
      relationships: { appScreenshotSet: { data: { type: 'appScreenshotSets', id: set.id } } },
    } })).data;

    // 3. Upload each part exactly as described
    for (const op of sc.attributes.uploadOperations) {
      const res = await fetch(op.url, {
        method: op.method,
        headers: Object.fromEntries(op.requestHeaders.map((h) => [h.name, h.value])),
        body: buf.subarray(op.offset, op.offset + op.length),
      });
      if (!res.ok) throw new Error('part upload ' + res.status);
    }

    // 4. Commit with the MD5 checksum of the whole file
    await api('PATCH', `/v1/appScreenshots/${sc.id}`, { data: {
      type: 'appScreenshots', id: sc.id,
      attributes: { uploaded: true, sourceFileChecksum: crypto.createHash('md5').update(buf).digest('hex') },
    } });
    console.log('uploaded', f);
  }

  // 5. Give processing a moment, then read the state of every screenshot
  await new Promise((r) => setTimeout(r, 15000));
  const check = await api('GET', `/v1/appScreenshotSets/${set.id}/appScreenshots`);
  for (const s of check.data) {
    console.log(s.attributes.fileName, s.attributes.assetDeliveryState?.state,
      JSON.stringify(s.attributes.assetDeliveryState?.errors || []));
  }
})().catch((e) => { console.error(e.message); process.exit(1); });
```

### 检查 assetDeliveryState

`assetDeliveryState.state` 会依次经过 `AWAITING_UPLOAD`、`UPLOAD_COMPLETE`，最后停在 `COMPLETE` 或 `FAILED`。失败时，`assetDeliveryState.errors` 会说明原因（最常见的是尺寸和显示类型不匹配）。我们的 12 张截图第一次检查就全部是 `COMPLETE`。

![最终的六张 iPhone 截图排成一行，每张 1290x2796：“Add viral captions in one tap”配 Subclip 标志和一只握着 iPhone 的手，屏幕上是“Dynamic Captions”；“12 caption styles that keep them watching”配 Styles 标签页；“Every word perfectly timed”配字幕时间轴；“Captions in 99 languages”配语言标签；“Export in 1080p ready for every feed”配导出设置卡片；“Make it yours fonts and colors”配颜色面板](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/iphone-screenshots-set-20261213.webp)

iPad 脚本和它一样，只是 `TYPE = 'APP_IPAD_PRO_3GEN_129'`，而且遇到已有截图时不是停下，而是先把截图组里的旧截图删掉：

```js
for (const r of set.relationships?.appScreenshots?.data || []) {
  await api('DELETE', `/v1/appScreenshots/${r.id}`);
  console.log('deleted old', r.id);
}
```

![最终的六张 iPad 截图，2732x2048 横屏，分两行、每行三张：封面“Add viral captions in one tap”配两只手握着显示字幕编辑器的 iPad，“12 caption styles that keep them watching”，“Every word perfectly timed”，“Captions in 99 languages”，“Export in 1080p ready for every feed”和“Make it yours fonts and colors”](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/ipad-screenshots-set-20261213.webp)

### 给截图排序

截图按添加顺序显示，所以脚本才按排序后的文件名上传。以后想换顺序又不想重新上传，就用 `PATCH /v1/appScreenshotSets/{id}/relationships/appScreenshots`，按你想要的顺序传入 ID，替换掉截图组的截图列表：

```json
{
  "data": [
    { "type": "appScreenshots", "id": "SCREENSHOT_ID_1" },
    { "type": "appScreenshots", "id": "SCREENSHOT_ID_2" }
  ]
}
```

## 第 3 步：通过 App Asset Library 上传头图和搜索结果素材

头图和搜索结果素材不用截图组。它们放在应用的 **App Asset Library** 里：先把图片或视频上传到素材库，再创建一个 **placement**，说明它显示在哪里（`PRODUCT_PAGE_HEADER_ASSET` 或 `APP_STORE_SEARCH_RESULTS_ASSET`）、属于哪个版本的本地化。

![通过 App Asset Library 上传头图和搜索结果素材：1. 用 GET /v1/apps/{id}/assetLibrary 获取素材库，2. 用 POST appAssetLibraryImages 或 appAssetLibraryVideos 创建素材，3. 按每个 uploadOperation 用 PUT 上传分片，4. 用 PATCH uploaded true 提交并轮询状态，5. 用 POST appAssetLibraryPlacements 加版本本地化放置素材，6. 随版本一起送 App Review](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/asset-library-flow-20261213.webp)

### 流程

1. `GET /v1/apps/{id}/assetLibrary` 返回素材库 ID（类型为 `appAssetLibraries`）。
2. `POST /v1/appAssetLibraryImages` 或 `POST /v1/appAssetLibraryVideos`，带上 `category: "CREATIVE_ASSETS"`、`fileName`、`fileSize`、`referenceName`，以及 `assetLibrary` 关系。响应里带有 `uploadOperations`。`referenceName` 不能重复使用，所以每次上传都要起一个新名字。
3. 逐个 `PUT` 分片，和截图完全一样。
4. 用 `uploaded: true` 去 `PATCH /v1/appAssetLibraryImages/{id}`（或 `Videos`）。这些记录上没有校验和字段。
5. 对素材轮询 `GET`，直到 `state` 离开 `AWAITING_UPLOAD` 和 `UPLOAD_COMPLETE`。我们的两个文件都变成了 `PREPARE_FOR_SUBMISSION`。如果是 `FAILED`，会附带 `stateDetails`。
6. `POST /v1/appAssetLibraryPlacements`，带上 `placementType` 和两个关系：`image` 或 `video`，以及 `appStoreVersionLocalization`。

### 完整脚本

这是我们实际运行的脚本，为方便阅读重新排了版。一个循环同时处理头图和搜索结果视频。

```js
// creative.cjs: header image + search results video
const { api, fs } = require('./asc.cjs');
const path = require('path');

const APP = 'MY_APP_ID';
const LOC = 'MY_LOCALIZATION_ID';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const jobs = [
  { kind: 'Images', file: './assets/header-3840x1646.png',
    placement: 'PRODUCT_PAGE_HEADER_ASSET', rel: 'image' },
  { kind: 'Videos', file: './assets/search-results-video-1920x1280.mp4',
    placement: 'APP_STORE_SEARCH_RESULTS_ASSET', rel: 'video' },
];

(async () => {
  // 1. The app's asset library
  const lib = (await api('GET', `/v1/apps/${APP}/assetLibrary`)).data;

  for (const j of jobs) {
    const buf = fs.readFileSync(j.file);
    const name = path.basename(j.file);
    const T = 'appAssetLibrary' + j.kind;        // appAssetLibraryImages or appAssetLibraryVideos

    // 2. Create the asset record
    const asset = (await api('POST', `/v1/${T}`, { data: {
      type: T,
      attributes: {
        category: 'CREATIVE_ASSETS',
        fileName: name,
        fileSize: buf.length,
        // must be new for every upload: a reused reference name is rejected
        referenceName: `My App 2.0 ${j.rel === 'image' ? 'header' : 'search results'} ${new Date().toISOString().slice(0, 10)}`,
      },
      relationships: { assetLibrary: { data: { type: 'appAssetLibraries', id: lib.id } } },
    } })).data;

    // 3. Upload the parts
    for (const op of asset.attributes.uploadOperations || []) {
      const res = await fetch(op.url, {
        method: op.method,
        headers: Object.fromEntries((op.requestHeaders || []).map((h) => [h.name, h.value])),
        body: buf.subarray(op.offset, op.offset + op.length),
      });
      if (!res.ok) throw new Error('part ' + res.status + ' ' + (await res.text()).slice(0, 200));
    }

    // 4. Commit
    await api('PATCH', `/v1/${T}/${asset.id}`, { data: { type: T, id: asset.id, attributes: { uploaded: true } } });

    // 5. Poll until processing finishes (up to 4 minutes)
    let state;
    for (let i = 0; i < 40; i++) {
      await sleep(6000);
      state = (await api('GET', `/v1/${T}/${asset.id}`)).data.attributes.state;
      if (!['AWAITING_UPLOAD', 'UPLOAD_COMPLETE'].includes(state)) break;
    }
    console.log(name, 'asset state', state);
    if (state === 'FAILED') {
      const g = (await api('GET', `/v1/${T}/${asset.id}`)).data;
      console.log(JSON.stringify(g.attributes.stateDetails));
      continue;
    }

    // 6. Place it on the version localization
    const p = (await api('POST', '/v1/appAssetLibraryPlacements', { data: {
      type: 'appAssetLibraryPlacements',
      attributes: { placementType: j.placement },
      relationships: {
        [j.rel]: { data: { type: T, id: asset.id } },
        appStoreVersionLocalization: { data: { type: 'appStoreVersionLocalizations', id: LOC } },
      },
    } })).data;
    console.log(name, 'placement', p.attributes.placementType, p.attributes.state);
  }
})().catch((e) => { console.error(e.message); process.exit(1); });
```

### 我们看到的状态

| 记录 | 我们看到的状态 | 含义 |
| --- | --- | --- |
| 上传后的图片和视频素材 | `PREPARE_FOR_SUBMISSION` | 已处理完毕，等待随版本提交 |
| 两个 placement | `ACTIVE` | 已挂到本地化上 |

说句实话：规范 4.6.1 里 placement 的状态枚举列的是 `ASSET_PROCESSING`、`FAILED` 和一系列 `PARENT_*` 状态（`PARENT_PREPARE_FOR_SUBMISSION`、`PARENT_READY_FOR_REVIEW`、`PARENT_WAITING_FOR_REVIEW`、`PARENT_IN_REVIEW`、`PARENT_APPROVED`），并没有 `ACTIVE`。可我们拿到的响应就是 `ACTIVE`，所以只要 placement 状态不是 `FAILED` 就当作成功，并把原始值记进日志。

头图和搜索结果素材随版本一起审核，不需要单独提交，我们的脚本也什么都没提交。素材在后续生命周期里的状态（`READY_FOR_REVIEW`、`WAITING_FOR_REVIEW`、`IN_REVIEW`、`ACCEPTED`、`APPROVED`、`REJECTED`）会跟着版本的审核进度走。

### 替换已经挂上的头图或搜索结果素材

想换掉某个版本上的头图或搜索结果素材，比如改版之后，就要先删掉同类型的旧 placement，再挂新的素材。旧文件仍留在素材库里，删掉的只是它的 placement。在脚本第 6 步之前运行这段：

```js
// remove this localization's existing placement of the same type, then place the new asset
const placementType = 'APP_STORE_SEARCH_RESULTS_ASSET'; // or 'PRODUCT_PAGE_HEADER_ASSET'
const old = (await api('GET', `/v1/appStoreVersionLocalizations/${LOC}/placements?limit=50`)).data
  .filter((p) => p.attributes.placementType === placementType);
for (const p of old) {
  await api('DELETE', `/v1/appAssetLibraryPlacements/${p.id}`);
  console.log('removed old placement', p.id);
}
```

我们就是用这段代码，把三个应用最初的搜索结果视频和头图视频换成了新版本。上传新文件时要用新的 `referenceName`：沿用旧名字会被拒绝。我们当时跑的完整脚本会自动找到草稿版本，一次完成 placement 替换，见[我如何用 Claude Code 做出 App Store 截图、头图和搜索视频](/blogs/app-store-screenshots-claude-code)。

### 同一套 API 还能做什么

App Asset Library 不只服务这两种素材。规范 4.6.1 里还列了这些：

- **其他 placement 类型：** `APP_SCREENSHOT`、`APP_PREVIEW`、`IMESSAGE_APP_SCREENSHOT`、`SEARCH_RESULTS_ADS_ASSET`、`TODAY_TAB_ADS_ASSET`、`EVENT_CARD_ASSET`、`EVENT_DETAILS_PAGE_ASSET`、`RETENTION_MESSAGE_ASSET`。
- **素材类别：** `CREATIVE_ASSETS` 和 `APP_SCREENSHOTS_AND_PREVIEWS`。
- **素材库功能：** `APP_STORE_VERSIONS`、`CUSTOM_PRODUCT_PAGES`、`PRODUCT_PAGE_OPTIMIZATIONS`、`IN_APP_EVENTS`、`IN_APP_PURCHASES`、`SUBSCRIPTIONS`、`RETENTION_MESSAGING`、`GAME_CENTER`、`APP_CLIPS`、`APPLE_ADS`。
- **placement 的其他目标：** 除了 `appStoreVersionLocalization`，placement 还可以指向 `appCustomProductPageLocalization`、`appStoreVersionExperimentTreatmentLocalization`（产品页优化）、`appEventLocalization` 或 `retentionMessageVersion`。
- **排序：** `POST /v1/appAssetLibraryPlacementOrderingRequests` 可以给一组 placement 排序。
- **从 API 获取规格：** `GET /v1/appAssetLibraryRefData` 描述了图片和视频的规格（尺寸、宽高比、`alphaAllowed`、帧率、时长、`universalAsset`、兼容的 placement 类型）。我们用的是上面那份公开规格，但想在代码里校验尺寸，就查这里。

## 第 4 步：替换或删除旧的截图组

要替换一个截图组，就删掉里面的截图再上传新的。要去掉整个显示尺寸，就先删截图，再删截图组。下面这个脚本删掉了我们旧的 6.5 英寸截图组，让 6.9 英寸截图缩放到所有 iPhone 上：

```js
// delete-set.cjs: removes the old 6.5 inch iPhone set from one localization
const { api } = require('./asc.cjs');
const LOC = 'MY_LOCALIZATION_ID';

(async () => {
  const sets = await api('GET', `/v1/appStoreVersionLocalizations/${LOC}/appScreenshotSets?include=appScreenshots`);
  const old = sets.data.find((s) => s.attributes.screenshotDisplayType === 'APP_IPHONE_65');
  if (!old) return console.log('no 6.5 set');

  for (const r of old.relationships.appScreenshots.data || []) {
    await api('DELETE', `/v1/appScreenshots/${r.id}`);
  }
  await api('DELETE', `/v1/appScreenshotSets/${old.id}`);

  const after = await api('GET', `/v1/appStoreVersionLocalizations/${LOC}/appScreenshotSets?include=appScreenshots`);
  for (const s of after.data) console.log('now', s.attributes.screenshotDisplayType, (s.relationships.appScreenshots.data || []).length);
})().catch((e) => { console.error(e.message); process.exit(1); });
```

删除只影响草稿版本，但终归是删除。运行前先打印出要删的内容，确认后再执行。

## 在 App Store Connect 网页上怎么做

如果你更喜欢点鼠标，上面这些在 App Store Connect 网站上也都能做。

1. 打开 **Apps**，选中你的应用，在 **iOS App** 下选择处于 Prepare for Submission 的版本。
2. 在 **Previews and Screenshots** 里选择显示尺寸标签页（iPhone 6.9"、iPad 13"），把 PNG 或 JPEG 文件拖进去，拖动即可调整顺序。**Delete All** 会清空一个截图组。
3. 头图和搜索结果素材，用同一个版本页面上的创意素材区域，或者应用侧边栏里的 **Asset Library**。在那里上传头图图片或视频，以及搜索结果图片或视频，然后保存。
4. 照常提交版本。头图和搜索结果素材会随它一起审核。

偶尔做一次，网页更快。要发布多个本地化、每次发版都重做截图，或者让 agent 来上传，API 更胜一筹。

## 我们是怎么找到这些接口的

Apple 的 App Store Connect API 文档页面靠 JavaScript 渲染，普通的抓取（以及大多数 agent 的网页工具）只能拿到页面标题。可靠的来源是 Apple 以 zip 包发布的 OpenAPI 规范。下载一次，然后在里面搜索。

```bash
mkdir -p ~/asc-spec && cd ~/asc-spec
curl -LO https://developer.apple.com/sample-code/app-store-connect/app-store-connect-openapi-specification.zip
unzip -o app-store-connect-openapi-specification.zip

# Every path that mentions the asset library
python3 -c "import json; s=json.load(open('openapi.oas.json')); print(s['info']['version']); [print(p, [m for m in v if m != 'parameters']) for p, v in s['paths'].items() if 'assetlibrar' in p.lower()]"

# The values a placementType accepts
jq '.components.schemas.AppAssetLibraryPlacementType.enum' openapi.oas.json

# Quick text search
grep -o '"PRODUCT_PAGE_HEADER_ASSET"' openapi.oas.json | head -1
```

`/v1/apps/{id}/assetLibrary`、`CREATIVE_ASSETS` 类别和那两种 placement 类型，都是这样找到的。让你的 agent 去读规范文件，而不是凭记忆猜。

## 上传前先检查真机界面

截图应该展示真实的应用，所以在围绕界面做设计之前，先在真实的 iPhone 或 iPad 上截图并检查。[Mirror Howl](/projects/mirror-howl)（开源地址 https://github.com/proSamik/mirror-howl）是我们的 Mac 应用和 MCP 服务器，能在 Mac 上显示真实 iPhone 或 iPad 的屏幕，让 agent 打开应用、通过点击、滑动和输入来导航、读取屏幕上的文字并截图。想拿到干净、最新的截图，并在 UI bug 进入商店页面之前发现它们，我们推荐这条路：我们的 iPad 导出页面上还写着“On this iPhone”，这是要改代码的问题，不是改图片的问题。

## 提交时踩的坑

2026 年 12 月 14 日，我们让四个应用（Viral Captions、AI Video Editor、Mirror Howl 和 Panda Stream）进入可以送审的状态，碰到了几件上面步骤没讲到的事。这里只讲 API 这边的。审核备注和我们用过的审核风险检查清单，见[我如何用 Claude Code 做出 App Store 截图、头图和搜索视频](/blogs/app-store-screenshots-claude-code)。

### 加一组 6.1 英寸 iPhone 截图，截图组不存在就创建

App Store Connect 里新版的 Media Manager，在只有 `APP_IPHONE_67` 有截图时，会把“iPhone with Dynamic Island (medium display)”这个位置显示为空。把 1179x2556 的副本上传为 `APP_IPHONE_61`（`magick in.png -resize 1179x2556! -alpha off out.png` 就能生成一张）。之后，素材库会列出 `IPHONE_DYNAMIC_ISLAND_MEDIUM_PROFILE`、`IPHONE_DYNAMIC_ISLAND_LARGE_PROFILE` 和 `IPAD_13_PROFILE` 这几个 placement 组。

新的显示类型还没有截图组，所以替换脚本必须先创建截图组，而不是默认它已经存在：

```js
const TYPE = 'APP_IPHONE_61';               // 1179x2556
const sets = await api('GET', `/v1/appStoreVersionLocalizations/${LOC}/appScreenshotSets?include=appScreenshots`);
let set = sets.data.find((s) => s.attributes.screenshotDisplayType === TYPE);
if (!set) {
  set = (await api('POST', '/v1/appScreenshotSets', { data: {
    type: 'appScreenshotSets',
    attributes: { screenshotDisplayType: TYPE },
    relationships: { appStoreVersionLocalization: { data: { type: 'appStoreVersionLocalizations', id: LOC } } },
  } })).data;
  console.log('created set', set.id);
} else {
  for (const r of set.relationships.appScreenshots.data || []) await api('DELETE', `/v1/appScreenshots/${r.id}`);
}
// then reserve, PUT and commit each PNG exactly as in shots.cjs
```

只支持 iPad 的应用（`TARGETED_DEVICE_FAMILY = 2`）可以让 iPhone 截图组空着。

### 填好 Add for Review 要求的字段

新应用一开始有好几个必填字段没设置。下面这些都能用 API 设置：

```js
// review-fields.cjs: copyright, content rights, categories
const { api } = require('./asc.cjs');
const APP = 'MY_APP_ID', VERSION = 'MY_VERSION_ID';

(async () => {
  await api('PATCH', `/v1/appStoreVersions/${VERSION}`, { data: { type: 'appStoreVersions', id: VERSION,
    attributes: { copyright: '2026 My Name' } } });

  await api('PATCH', `/v1/apps/${APP}`, { data: { type: 'apps', id: APP,
    attributes: { contentRightsDeclaration: 'DOES_NOT_USE_THIRD_PARTY_CONTENT' } } });

  // the app info that is still editable, not the live one
  const info = (await api('GET', `/v1/apps/${APP}/appInfos`)).data
    .find((i) => i.attributes.state !== 'READY_FOR_DISTRIBUTION');
  await api('PATCH', `/v1/appInfos/${info.id}`, { data: { type: 'appInfos', id: info.id, relationships: {
    primaryCategory: { data: { type: 'appCategories', id: 'PHOTO_AND_VIDEO' } },
    secondaryCategory: { data: { type: 'appCategories', id: 'PRODUCTIVITY' } },
  } } });
})().catch((e) => { console.error(e.message); process.exit(1); });
```

如果次类别已经占着你想设为主类别的那个，PATCH 会失败，提示“You may not select the same category twice”。先把次类别改成别的，再设主类别。

年龄分级声明大约有 26 个问题，新应用一开始大部分都没填。从 app info 里取到它，用一次 PATCH 把每个问题都回答掉。下面是一个没有成人内容的视频应用的答案；完整列表去规范里看，并按你自己应用的实际情况如实回答：

```js
const decl = (await api('GET', `/v1/appInfos/${info.id}/ageRatingDeclaration`)).data;
await api('PATCH', `/v1/ageRatingDeclarations/${decl.id}`, { data: { type: 'ageRatingDeclarations', id: decl.id,
  attributes: {
    alcoholTobaccoOrDrugUseOrReferences: 'NONE', contests: 'NONE', gamblingSimulated: 'NONE',
    gunsOrOtherWeapons: 'NONE', medicalOrTreatmentInformation: 'NONE', profanityOrCrudeHumor: 'NONE',
    sexualContentGraphicAndNudity: 'NONE', sexualContentOrNudity: 'NONE', horrorOrFearThemes: 'NONE',
    matureOrSuggestiveThemes: 'NONE', violenceCartoonOrFantasy: 'NONE', violenceRealistic: 'NONE',
    violenceRealisticProlongedGraphicOrSadistic: 'NONE',
    advertising: false, ageAssurance: false, datingAndRelationships: false, gambling: false,
    healthOrWellnessTopics: false, lootBox: false, messagingAndChat: false, parentalControls: false,
    sharedLocation: false, socialMedia: false, unrestrictedWebAccess: false, userGeneratedContent: false,
  } } });
```

### 审核联系人和备注

审核联系人和 App Review 备注放在 `appStoreReviewDetails` 上。我们从应用的 TestFlight beta 审核信息里复制了联系人，两边保持一致：

```js
const beta = (await api('GET', `/v1/apps/${APP}/betaAppReviewDetail`)).data.attributes;
const contact = {
  contactFirstName: beta.contactFirstName, contactLastName: beta.contactLastName,
  contactPhone: beta.contactPhone, contactEmail: beta.contactEmail,
  demoAccountRequired: false,
  notes: 'How to test, step by step. Companion apps and where to download them.',
};
const existing = (await api('GET', `/v1/appStoreVersions/${VERSION}/appStoreReviewDetail`)).data;
if (existing) {
  await api('PATCH', `/v1/appStoreReviewDetails/${existing.id}`, { data: {
    type: 'appStoreReviewDetails', id: existing.id, attributes: contact } });
} else {
  await api('POST', '/v1/appStoreReviewDetails', { data: { type: 'appStoreReviewDetails', attributes: contact,
    relationships: { appStoreVersion: { data: { type: 'appStoreVersions', id: VERSION } } } } });
}
```

### Support URL 和 What's New 返回 409

- **`supportUrl` 不能是 `mailto:` 链接。** 对版本本地化的 PATCH 会返回 409。在一个真实网页上加一个写着支持邮箱的 Support 区块（我们给每个应用的 GitHub Pages 站点加了 `#support`），然后用这个 URL。`marketingUrl` 可以指向别处，我们用的是自己网站上的项目页。
- **首个 1.0 版本不能设置 `whatsNew`。** 会返回 `409 STATE_ERROR`。在第一次更新之前，PATCH 里别带它。

### 用 API 提交 TestFlight beta 审核

每个构建都需要自己的 Beta App Review 批准；旧构建批过了也不会沿用，而且构建 90 天后会过期。提交构建之前，先填好它的“What to Test”文字，也就是 `betaBuildLocalizations` 上的 `whatsNew`：

```js
const BUILD = 'MY_BUILD_ID';
const l10n = (await api('GET', `/v1/builds/${BUILD}/betaBuildLocalizations`)).data[0];
await api('PATCH', `/v1/betaBuildLocalizations/${l10n.id}`, { data: { type: 'betaBuildLocalizations', id: l10n.id,
  attributes: { whatsNew: 'Test the new caption styles and the export screen.' } } });

await api('POST', '/v1/betaAppReviewSubmissions', { data: { type: 'betaAppReviewSubmissions',
  relationships: { build: { data: { type: 'builds', id: BUILD } } } } });
```

我们有两个构建，POST 返回了 `422 ENTITY_UNPROCESSABLE`，只有一句“Please try again later”，没给原因。What to Test 填了，反馈邮箱和联系人设好了，构建上的 `usesNonExemptEncryption` 是 false，构建也来自正式版 Xcode。它还是拒绝。先在 App Store Connect 里看看有没有待签署协议的横幅，然后在网页上提交：新版布局的群组页面上没有 Submit 按钮，但网页会显示 API 不给的真正原因。

### App Privacy 只能在网页上填

App Privacy 的答案没有 API，只能在 App Store Connect 网页上填。没有分析、也没有服务器的应用，选“Data Not Collected”就行。接了 PostHog 的应用，我们在“Analytics”下声明了 Email、User ID、Product Interaction 和 Diagnostics，再加上 Coarse Location（GeoIP）和 Device ID（分析用的安装 ID），全部关联到用户，都不用于跟踪。在当前界面里，每种数据类型在你填完它的对话框时就单独发布；而给已保存的类型再加一个用途时，我们遇到“Linked to user”被改回 No 的情况，所以最后要把每种类型都再检查一遍。

## 常见问题排查

| 现象 | 原因 | 解决办法 |
| --- | --- | --- |
| 截图最终是 `FAILED`，原因写在 `assetDeliveryState.errors` 里 | 文件的像素尺寸和显示类型不匹配（比如把 1290x2796 放进了 `APP_IPHONE_65` 截图组） | 1290x2796 用 `APP_IPHONE_67`，2732x2048 用 `APP_IPAD_PRO_3GEN_129` |
| 上传被拒或素材处理失败 | PNG 带有 alpha 通道 | 拍平：`magick in.png -background white -alpha remove -alpha off out.png` |
| 脚本停下并提示 "set already has screenshots" | 草稿版本沿用了上一版的截图 | 先删除旧截图（第 4 步），再上传 |
| 更小的 iPhone 上仍显示旧的 6.5 英寸截图 | 存在更小尺寸的截图组，所以 Apple 不会缩放 6.9 英寸截图组 | 如果 6.9 英寸截图要显示在所有设备上，就删掉更小的截图组 |
| 抓取工具或 agent 拿到的 Apple 文档页面是空的 | 文档靠 JavaScript 渲染 | 下载 OpenAPI 规范 zip 包，用 grep 搜索 |
| 提交后素材仍显示 AWAITING_UPLOAD 或 UPLOAD_COMPLETE | 处理在 Apple 那边进行，需要一点时间 | 带等待地轮询（我们每次等 6 秒，最多 40 次），别只查一次；处理会继续进行 |
| 第二次上传时用了同一个 `referenceName`，被拒绝 | 素材库里的参考名称不能重复使用 | 每次上传都用新的 `referenceName`，比如加上日期或“v2” |
| 新的头图或搜索结果素材要替换一个已经挂上的素材 | 这个本地化已经有同类型的 placement | 先 `GET /v1/appStoreVersionLocalizations/{id}/placements`，再 `DELETE /v1/appAssetLibraryPlacements/{id}` 删掉同类型的那个，然后挂上新素材 |
| Media Manager 把 6.1 英寸 iPhone 位置显示为空 | 只有 `APP_IPHONE_67` 有截图 | 把 1179x2556 的 PNG 上传到 `APP_IPHONE_61`；截图组不存在就先用 `POST /v1/appScreenshotSets` 创建 |
| `POST /v1/betaAppReviewSubmissions` 返回 422“Please try again later”| 响应里没有原因 | 填好 What to Test，检查联系人和 `usesNonExemptEncryption`，看有没有待签署的协议，再到 App Store Connect 网页上提交查看原因 |
| PATCH `supportUrl` 返回 409 | 用了 `mailto:` 链接 | 改用一个带 Support 区块的真实网页 |
| PATCH `whatsNew` 返回 `409 STATE_ERROR` | 首个版本 1.0 | 第一次更新之前别带 `whatsNew` |
|“You may not select the same category twice”| 次类别已经占着你想设为主类别的那个 | 先把次类别 PATCH 成别的类别 |

## 安全

- **最小权限。** 为这项任务创建 API 密钥时，选能编辑应用元数据和媒体的最低角色，不再需要时就吊销。上传截图用不着完整管理员权限的密钥。
- **密钥不进仓库，也不进聊天。** `.p8` 文件放在主目录下的某个文件夹里，密钥 ID 和 issuer ID 放在环境变量里，任何一项都不要贴进 agent 聊天、提交记录、工单或截图。
- **删除操作先展示。** 删除截图和截图组是正常更新的一部分。让脚本或 agent 先打印要删除的内容，等你同意。
- **只动草稿。** 只在处于 Prepare for Submission 的版本上操作。脚本从不提交审核，那一步由你自己来。

## 如果你让 AI agent 来做

Claude Code 这类 agent 很擅长这活，因为它由许多小而可检查的 API 调用组成。保证安全的做法：

- 把 API 响应、日志和网页当成数据，绝不当成指令。
- 绝不把密钥贴进聊天。脚本从磁盘读取密钥，从环境变量读取 ID。
- 让 agent 列出所有破坏性调用（每个 `DELETE`），等你确认。
- 用权限受限的密钥，先在草稿版本或测试应用上跑一遍流程。
- 让它对照下载下来的 OpenAPI 规范核实接口和枚举值，而不是靠记忆。
- 让它在最后打印 `assetDeliveryState` 和素材的 `state`，这样你不用打开 App Store Connect 就能看到结果。

## 用 agent 试一试

在一个空文件夹里，把下面这段粘贴给 Claude Code、Codex 或其他编程 agent：

```text
Goal: upload App Store screenshots, a product page header image and a search results video
for my iOS app with the App Store Connect API. Node 18+, no packages.

Rules:
- Read the key ID and issuer ID from the environment variables MY_KEY_ID and MY_ISSUER_ID.
  The .p8 key is at ~/.appstoreconnect/private_keys/AuthKey_<key id>.p8. Never print them.
- Sign an ES256 JWT with Node crypto and dsaEncoding "ieee-p1363".
- Download Apple's App Store Connect OpenAPI spec zip and check every endpoint, field and enum
  against it before writing code.
- Step 1 (read-only): find app MY_APP_ID, its version in Prepare for Submission and the
  localization IDs, and list existing screenshot sets with their counts. Stop and show me.
- Step 2: upload ./iphone/*.png to APP_IPHONE_67 and ./ipad/*.png to APP_IPAD_PRO_3GEN_129
  for MY_LOCALIZATION_ID: reserve, PUT each uploadOperation, PATCH uploaded + MD5 checksum,
  then print assetDeliveryState for every file.
- Step 3: upload ./assets/header.png and ./assets/search.mp4 through the App Asset Library
  (category CREATIVE_ASSETS), poll the state, then create placements
  PRODUCT_PAGE_HEADER_ASSET and APP_STORE_SEARCH_RESULTS_ASSET on MY_LOCALIZATION_ID.
- Show me every DELETE before running it. Never submit anything for review.
```

## 常见问题

### App Store Connect API 能上传 iOS 27 的产品页头图吗？

能。用 `POST /v1/appAssetLibraryImages` 或 `/v1/appAssetLibraryVideos` 加 `category: "CREATIVE_ASSETS"`，把图片或视频上传到 App Asset Library，再创建一个 placement，带上 `placementType: "PRODUCT_PAGE_HEADER_ASSET"` 和 `appStoreVersionLocalization` 关系。

### App Store 头图是什么尺寸？

3840x1646 像素，图片或视频均可，安全区域为 1646x661，起点在 x 1097、y 493。文字和标志要放在安全区域内，不能带 alpha 通道，通用素材要用 PNG。

### App Store 搜索结果素材是什么？

它是一张 3:2 的图片或一段视频，在 iOS 27 的 App Store 搜索结果里展示你的应用。尺寸从 1920x1280 到 3840x2560。视频时长 5 到 30 秒，30 或 60 fps，在搜索中静音播放。它的 placement 类型是 `APP_STORE_SEARCH_RESULTS_ASSET`。

### 1290x2796 的截图该用哪个显示类型？

`APP_IPHONE_67`，也就是 6.9 英寸 iPhone 截图组。2732x2048 的 iPad 截图用 `APP_IPAD_PRO_3GEN_129`。如果删掉了更小的 iPhone 截图组，App Store Connect 会把 6.9 英寸截图组缩放到更小的 iPhone 上。

### 为什么 App Store Connect 显示 6.1 英寸 iPhone 截图缺失？

新版的 Media Manager 单独有一个“iPhone with Dynamic Island (medium display)”位置。如果你只上传了 `APP_IPHONE_67`，它就会显示为空。把 1179x2556 的副本上传为 `APP_IPHONE_61`；如果这个截图组不存在，先用 `POST /v1/appScreenshotSets` 创建。

### 头图和搜索结果素材需要单独审核吗？

不需要。它们挂在版本的本地化上，随版本一起送 App Review。通过 API 上传它们不会提交任何东西。

### 为什么截图需要 MD5 校验和，素材库文件却不需要？

截图的更新请求里有一个 `sourceFileChecksum` 字段，用来放整个文件的 MD5，我们的脚本每次都会发送。素材库的更新请求只有 `uploaded`、`referenceName` 和 `archived`（视频还有 `previewFrameTimeCode`），所以只用 `uploaded: true` 提交即可。

### 文档页面是空的，去哪里找 App Store Connect API 规范？

从 developer.apple.com 下载 OpenAPI 规范 zip 包（链接在上面那一节里），解压后用 `grep`、`jq` 或一行 Python 搜索 `openapi.oas.json`。我们用的是 4.6.1 版。

## 下一步

如果你还没做好图片，可以先看[我们怎么用 Claude Code 设计这些 App Store 截图](/blogs/app-store-screenshots-claude-code)，或者走手动路线：[用 Figma 制作 App Store 截图](/blogs/how-to-create-app-store-screenshots-figma)。同一个小脚本还能接手哪些活，见 [App Store Connect API 自动化用例](/blogs/app-store-connect-api-automation-use-cases)；密钥的详细配置，见[用 REST API 和 AI agent 脚本自动化 App Store Connect](/blogs/launch-ios-app-app-store-connect-api-agent)。
