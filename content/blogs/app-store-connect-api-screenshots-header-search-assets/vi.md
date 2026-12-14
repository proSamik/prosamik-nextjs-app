---
title: Cách upload screenshot, header và search results asset lên App Store bằng App Store Connect API
seoTitle: Upload header và screenshot App Store bằng API
description: Upload screenshot iPhone, iPad, header trang sản phẩm iOS 27 và video search results bằng App Store Connect API, kèm các script Node mình dùng thật.
category: Apple App Store
publishedAt: 2026-12-13T23:35:00+05:30
updatedAt: 2026-12-14T20:00:00+05:30
order: 178
readTime: 21 min
primaryKeyword: app store header image
keywords: [app store header image, app store connect api screenshots, upload screenshots app store connect api, app store search results asset, appAssetLibraryPlacements, product page header asset, app store connect asset library api, appScreenshotSets api, ios 27 product page header, app store search results video, APP_IPHONE_67 display type, app store connect openapi spec, ảnh header app store, upload screenshot app store connect bằng api, kích thước header app store, video kết quả tìm kiếm app store]
related: [app-store-screenshots-claude-code, launch-ios-app-app-store-connect-api-agent, app-store-connect-api-automation-use-cases, how-to-create-app-store-screenshots-figma]
subclipBlurb: App trong bài này là Viral Captions của Subclip cho iPhone và iPad, và Subclip còn quay và edit được những video màn hình ngắn để bạn làm search results asset.
rankizzBlurb: Rankizz theo dõi landing page của app và các bài hướng dẫn liên quan đến store xếp hạng thế nào trên Google và có được AI search trích dẫn không sau khi bạn đổi screenshot và header.
---

Bạn có thể upload mọi hình ảnh trên trang sản phẩm App Store bằng App Store Connect API: screenshot iPhone và iPad qua screenshot set, còn header trang sản phẩm và search results asset mới của iOS 27 thì qua App Asset Library và placement. Bài này đi qua cả hai luồng với các script Node thật mà mình đã chạy ngày 13 tháng 12 năm 2026 để đưa lên 6 screenshot iPhone, 6 screenshot iPad, một ảnh header 3840x1646 và một video search results dài 5 giây cho app iOS Viral Captions của [Subclip](subclip:inline-viral-captions) (version 2.0). Mọi thứ đều xử lý xong, và script không gửi duyệt gì cả.

Bài dành cho dev iOS đã có API key App Store Connect, hoặc muốn giao việc này cho một AI agent. Bạn cần một máy Mac hoặc bất kỳ máy nào có Node 18 trở lên, một API key, một version đang ở Prepare for Submission, và các file ảnh, video đã hoàn thiện. ID và key bên dưới đều là placeholder (`MY_APP_ID`, `MY_LOCALIZATION_ID`, `MY_KEY_ID`, `MY_ISSUER_ID`).

## Trả lời nhanh

Screenshot và các creative asset mới dùng hai phần khác nhau của API.

1. **Screenshot**: tìm version localization, tìm hoặc tạo một mục `appScreenshotSets` cho display type (`APP_IPHONE_67` cho 1290x2796, `APP_IPAD_PRO_3GEN_129` cho 2732x2048), đặt chỗ cho từng file bằng `POST /v1/appScreenshots`, `PUT` dữ liệu lên mọi URL trong `uploadOperations`, rồi `PATCH` screenshot với `uploaded: true` và `sourceFileChecksum` dạng MD5. Chờ `assetDeliveryState` tới `COMPLETE`.
2. **Header và search results asset**: `GET /v1/apps/{id}/assetLibrary`, tạo một bản ghi `appAssetLibraryImages` hoặc `appAssetLibraryVideos` với `category: "CREATIVE_ASSETS"`, upload các phần, `PATCH` với `uploaded: true`, poll `state` của asset, rồi `POST /v1/appAssetLibraryPlacements` với `placementType` là `PRODUCT_PAGE_HEADER_ASSET` hoặc `APP_STORE_SEARCH_RESULTS_ASSET` cùng một relationship tới `appStoreVersionLocalization`.

Cả hai đều đi App Review cùng với version. Mọi endpoint và enum trong bài đều đã được đối chiếu với OpenAPI spec App Store Connect của Apple, phiên bản 4.6.1.

![Mỗi asset hiện ở đâu trên App Store: search results asset (APP_STORE_SEARCH_RESULTS_ASSET, ảnh 3:2 hoặc video 5 đến 30 giây) hiện trong kết quả tìm kiếm, bấm vào app sẽ mở header trang sản phẩm (PRODUCT_PAGE_HEADER_ASSET, ảnh hoặc video 3840x1646), cuộn xuống là các screenshot set cho iPhone 6.9 inch và iPad 13 inch, và App Store version localization chứa các placement cùng screenshot set](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/where-assets-show-20261213.webp)

## iOS 27 có gì mới: header và search results asset

iOS 27 thêm hai creative asset vào sự hiện diện của app trên App Store: một **header trang sản phẩm** dạng rộng ở đầu trang sản phẩm, và một **search results asset** hiện cho app của bạn trong kết quả tìm kiếm App Store. Cả hai đều có thể là ảnh hoặc video, đều có vùng an toàn phải chứa mọi thứ quan trọng, và đều được gắn theo từng version localization, y như screenshot.

Đây là các thông số mình làm theo và App Store Connect đã chấp nhận:

| Asset | Kích thước | Định dạng | Vùng an toàn | Ghi chú |
| --- | --- | --- | --- | --- |
| Header trang sản phẩm | 3840x1646 | Ảnh hoặc video | 1646x661 tại x 1097, y 493 | Universal asset phải là PNG |
| Search results asset | 3:2, tối thiểu 1920x1280, tối đa 3840x2560 | Ảnh hoặc video | 2168x1030 tại x 836, y 765 (ở kích thước tối đa) | Video 5 đến 30 s, 30 hoặc 60 fps, phát không tiếng trong kết quả tìm kiếm |
| Screenshot iPhone | 1290x2796 (6.9 inch) | PNG hoặc JPEG | Không áp dụng | Display type `APP_IPHONE_67` |
| Screenshot iPad | 2732x2048 (13 inch, nằm ngang) | PNG hoặc JPEG | Không áp dụng | Display type `APP_IPAD_PRO_3GEN_129` |

Không file nào được có alpha channel. Hãy làm phẳng mọi PNG lên một nền đặc trước khi upload (ImageMagick `-background white -alpha remove -alpha off` làm được việc này).

Header của mình gồm logo và wordmark Subclip, dòng chữ "Add viral captions in one tap", một hàng bảy thẻ kiểu caption và một bàn tay đang chỉ chạm vào chữ "tap". Mọi thứ quan trọng đều nằm trong vùng an toàn 1646x661 ở giữa.

![Header trang sản phẩm App Store 3840x1646 của Viral Captions, hiển thị thu nhỏ: logo Subclip và wordmark xanh dương, xanh ngọc ở trên cùng, tiêu đề "Add viral captions in one tap", và một hàng bảy thẻ kiểu caption dạng dọc với các creator đang nói, gồm "Dynamic Captions" ở thẻ giữa, "moments people REMEMBER", "right captions can", "If your videos", "building with Subclip" và "that already look good feel native", cùng một bàn tay 3D màu vàng đang chỉ chạm vào chữ "tap"](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/header-asset-20261213.webp)

Header ảnh tĩnh đó là phiên bản đầu tiên. Một ngày sau, mình thay nó bằng một video header 6 giây: logo và tiêu đề bắt đầu ở giữa trong khi một bàn tay chạm vào chữ "tap", phần chữ trượt lên trên cùng, bảy video caption lần lượt xuất hiện, và cuối cùng tất cả các thẻ cùng lóe sáng. Nó được đưa lên bằng đúng luồng App Asset Library, dưới dạng một asset `appAssetLibraryVideos` với `referenceName` mới, sau khi xóa placement header cũ (xem phần "Thay header hoặc search asset đã gắn trước đó" bên dưới).

![Video header của Viral Captions, dạng động: logo Subclip và "Add viral captions in one tap" ở giữa trong khi một bàn tay chỉ 3D màu vàng chạm vào chữ "tap" kèm một vòng sóng, rồi phần chữ trượt lên trên cùng, bảy video kiểu caption dọc của các creator lần lượt xuất hiện từ trái sang phải, và cuối cùng tất cả các thẻ cùng lóe sáng.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/viral-captions-header-video-20261213.webp)

Search results asset là một video 1920x1280, 30 fps, dài đúng 5.0 giây và không có track âm thanh: logo và tiêu đề ở trên, bên dưới là một bức tường bảy cột thẻ caption cuộn dọc, các cột xen kẽ chạy lên và xuống. Mỗi cột di chuyển đúng một chu kỳ lặp trong 5 giây, nên frame cuối trùng frame đầu và vòng lặp liền mạch.

![Ba frame của video search results 1920x1280 tại 0 s, 1.25 s và 2.5 s: mỗi frame có logo Subclip và tiêu đề "Add viral captions in one tap" trên nền trắng ở trên cùng, bên dưới là bảy cột thẻ kiểu caption với các creator, di chuyển lên xuống giữa các frame](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/search-video-frames-20261213.webp)

## Môi trường

| Mục | Giá trị |
| --- | --- |
| Máy | Mac, Node 18+ (có sẵn `fetch` và `crypto`, không cần package) |
| API | App Store Connect API, OpenAPI spec 4.6.1 |
| App | Một app iOS, version 2.0 đang ở Prepare for Submission, một localization (tiếng Anh) |
| File | 6 PNG iPhone 1290x2796, 6 PNG iPad 2732x2048, PNG header 3840x1646, MP4 search 1920x1280 |
| Ngày | 13 tháng 12 năm 2026 |

## Xác thực, nói ngắn gọn

API nhận một JWT sống ngắn, ký bằng ES256 với key `.p8` của bạn. Phần thiết lập đầy đủ (tạo key, chọn role, viết file docs cho agent) nằm trong [Cách tự động hóa App Store Connect bằng REST API và script cho AI agent](/blogs/launch-ios-app-app-store-connect-api-agent). Đây là helper nhỏ mà mọi script bên dưới dùng chung. Nó không cần package nào.

Chi tiết hay làm mọi người vấp: `crypto.sign` của Node mặc định trả về chữ ký dạng DER, còn JWT cần dạng raw 64 byte, nên hãy truyền `dsaEncoding: "ieee-p1363"`.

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

Giữ key ID và issuer ID trong biến môi trường hoặc một file env trong thư mục home, và để file `.p8` ngoài mọi repository.

## Bước 1: tìm version và localization của nó

Screenshot, header và search results asset đều gắn với một **App Store version localization**, nên việc đầu tiên là lấy ID của nó. Ba lệnh gọi chỉ đọc là đủ.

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

Kết quả cho bạn biết kích thước màn hình nào đã có screenshot. Với mình, bản nháp 2.0 đã mang theo một bộ `APP_IPHONE_65` cũ có 4 screenshot từ version 1.x và một bộ iPad có 4 screenshot cũ. Copy localization ID bạn cần vào các script upload dưới tên `MY_LOCALIZATION_ID`.

## Bước 2: upload screenshot vào một screenshot set

Upload một screenshot gồm bốn bước: tìm hoặc tạo set, đặt chỗ cho screenshot, upload các phần của nó, rồi commit kèm checksum. Apple chia file thành nhiều phần và với mỗi phần sẽ đưa bạn một URL đã ký, method, header, offset và độ dài trong `uploadOperations`.

![Upload một screenshot bằng App Store Connect API: tìm set bằng GET trên appScreenshotSets của localization, đặt chỗ bằng POST /v1/appScreenshots với fileName và fileSize, upload các phần bằng PUT lên từng uploadOperation, commit bằng PATCH uploaded true kèm checksum MD5, rồi poll cho đến khi assetDeliveryState là COMPLETE](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/screenshot-upload-flow-20261213.webp)

### Display type và kích thước

Display type quyết định Apple chấp nhận kích thước pixel nào. Hai loại này đủ cho một app iPhone và iPad đời mới:

| Thiết bị | Display type | Kích thước mình upload |
| --- | --- | --- |
| iPhone 6.9 inch | `APP_IPHONE_67` | 1290x2796 dọc |
| iPhone 6.1 inch | `APP_IPHONE_61` | 1179x2556 dọc (xem Những điểm lắt léo khi gửi duyệt) |
| iPad 13 inch | `APP_IPAD_PRO_3GEN_129` | 2732x2048 ngang |

Nếu bạn chỉ có bộ iPhone 6.9 inch, App Store Connect sẽ thu nhỏ nó cho các iPhone nhỏ hơn. Việc này chỉ xảy ra khi không có bộ nhỏ hơn nào, nên mình đã xóa bộ 6.5 inch cũ (Bước 4) để slide 6.9 inch mới hiện trên mọi iPhone.

### Script upload

Đây là script cho iPhone, đã cắt gọn và định dạng lại cho dễ đọc. Nó upload mọi PNG trong một thư mục theo thứ tự tên file, nên hãy đặt tên file là `01-cover.png`, `02-styles.png` và tiếp tục như vậy.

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

### Kiểm tra assetDeliveryState

`assetDeliveryState.state` đi qua `AWAITING_UPLOAD`, `UPLOAD_COMPLETE` và kết thúc ở `COMPLETE` hoặc `FAILED`. Khi thất bại, `assetDeliveryState.errors` sẽ nói lý do (thường gặp nhất là sai kích thước so với display type). Cả 12 screenshot của mình đều báo `COMPLETE` ngay lần kiểm tra đầu.

![Sáu screenshot iPhone cuối cùng xếp thành hàng, mỗi cái 1290x2796: "Add viral captions in one tap" với logo Subclip và một bàn tay cầm iPhone đang hiện "Dynamic Captions", "12 caption styles that keep them watching" với tab Styles, "Every word perfectly timed" với timeline caption, "Captions in 99 languages" với các chip ngôn ngữ, "Export in 1080p ready for every feed" với thẻ cài đặt export, và "Make it yours fonts and colors" với bảng màu](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/iphone-screenshots-set-20261213.webp)

Script cho iPad cũng y vậy với `TYPE = 'APP_IPAD_PRO_3GEN_129'`, chỉ khác là nó xóa các screenshot cũ trong set trước thay vì dừng lại:

```js
for (const r of set.relationships?.appScreenshots?.data || []) {
  await api('DELETE', `/v1/appScreenshots/${r.id}`);
  console.log('deleted old', r.id);
}
```

![Sáu screenshot iPad cuối cùng, 2732x2048 nằm ngang, xếp thành hai hàng ba cái: ảnh bìa "Add viral captions in one tap" với hai bàn tay cầm iPad đang hiện trình sửa caption, "12 caption styles that keep them watching", "Every word perfectly timed", "Captions in 99 languages", "Export in 1080p ready for every feed" và "Make it yours fonts and colors"](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/ipad-screenshots-set-20261213.webp)

### Sắp xếp thứ tự screenshot

Screenshot hiện theo thứ tự được thêm vào, đó là lý do script upload theo thứ tự tên file đã sắp xếp. Muốn đổi thứ tự sau này mà không upload lại, hãy thay danh sách screenshot của set bằng `PATCH /v1/appScreenshotSets/{id}/relationships/appScreenshots` với các ID theo thứ tự bạn muốn:

```json
{
  "data": [
    { "type": "appScreenshots", "id": "SCREENSHOT_ID_1" },
    { "type": "appScreenshots", "id": "SCREENSHOT_ID_2" }
  ]
}
```

## Bước 3: upload header và search results asset bằng App Asset Library

Header và search results asset không dùng screenshot set. Chúng nằm trong **App Asset Library** của app: bạn upload ảnh hoặc video vào thư viện một lần, rồi tạo một **placement** cho biết nó hiện ở đâu (`PRODUCT_PAGE_HEADER_ASSET` hoặc `APP_STORE_SEARCH_RESULTS_ASSET`) và cho version localization nào.

![Header và search results asset qua App Asset Library: 1. lấy thư viện bằng GET /v1/apps/{id}/assetLibrary, 2. tạo asset bằng POST appAssetLibraryImages hoặc appAssetLibraryVideos, 3. upload các phần bằng PUT lên từng uploadOperation, 4. commit bằng PATCH uploaded true và poll trạng thái, 5. gắn placement bằng POST appAssetLibraryPlacements với version localization, 6. nó đi App Review cùng version](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/asset-library-flow-20261213.webp)

### Luồng xử lý

1. `GET /v1/apps/{id}/assetLibrary` trả về ID của thư viện (type `appAssetLibraries`).
2. `POST /v1/appAssetLibraryImages` hoặc `POST /v1/appAssetLibraryVideos` với `category: "CREATIVE_ASSETS"`, `fileName`, `fileSize`, một `referenceName`, và relationship `assetLibrary`. Phản hồi có kèm `uploadOperations`. Mỗi `referenceName` chỉ dùng được một lần, nên lần upload nào cũng cần một tên mới.
3. `PUT` từng phần, y như với screenshot.
4. `PATCH /v1/appAssetLibraryImages/{id}` (hoặc `Videos`) với `uploaded: true`. Các bản ghi này không có trường checksum.
5. Poll `GET` trên asset cho đến khi `state` rời khỏi `AWAITING_UPLOAD` và `UPLOAD_COMPLETE`. Cả hai file của mình đều thành `PREPARE_FOR_SUBMISSION`. `FAILED` thì có kèm `stateDetails`.
6. `POST /v1/appAssetLibraryPlacements` với `placementType` và hai relationship: `image` hoặc `video`, và `appStoreVersionLocalization`.

### Script đầy đủ

Đây là script mình đã chạy, định dạng lại cho dễ đọc. Một vòng lặp xử lý cả ảnh header lẫn video search results.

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

### Các trạng thái mình thấy

| Bản ghi | Trạng thái mình thấy | Ý nghĩa |
| --- | --- | --- |
| Asset ảnh và video sau khi upload | `PREPARE_FOR_SUBMISSION` | Đã xử lý xong và sẵn sàng; chờ version |
| Cả hai placement | `ACTIVE` | Đã gắn vào localization |

Nói thật một điều: enum trạng thái placement trong spec 4.6.1 liệt kê `ASSET_PROCESSING`, `FAILED` và các trạng thái `PARENT_*` (`PARENT_PREPARE_FOR_SUBMISSION`, `PARENT_READY_FOR_REVIEW`, `PARENT_WAITING_FOR_REVIEW`, `PARENT_IN_REVIEW`, `PARENT_APPROVED`), chứ không có `ACTIVE`. Vậy mà phản hồi mình nhận được vẫn ghi `ACTIVE`, nên hãy coi mọi trạng thái placement không phải `FAILED` là thành công và log lại giá trị gốc.

Header và search results asset được duyệt cùng với version. Không có lần gửi duyệt riêng cho chúng, và script của mình không gửi gì cả. Các trạng thái asset ở giai đoạn sau (`READY_FOR_REVIEW`, `WAITING_FOR_REVIEW`, `IN_REVIEW`, `ACCEPTED`, `APPROVED`, `REJECTED`) đi theo version trong quá trình duyệt.

### Thay header hoặc search asset đã gắn trước đó

Muốn đổi header hoặc search results asset của một version, ví dụ sau khi thiết kế lại, bạn xóa placement cũ cùng loại trước khi thêm cái mới. File cũ vẫn nằm trong asset library; chỉ placement của nó bị gỡ. Chạy đoạn này trước bước 6 của script:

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

Mình đã dùng cách này để thay video search results và video header đầu tiên của ba app bằng bản mới. Upload file mới với một `referenceName` mới: dùng lại tên cũ sẽ bị từ chối. Script đầy đủ mình chạy cho việc đó, tự tìm version nháp và thay placement trong một lượt, nằm trong bài [cách mình làm screenshot App Store, header và video search bằng Claude Code](/blogs/app-store-screenshots-claude-code).

### Cùng API này còn làm được gì

App Asset Library không chỉ dành cho hai asset này. Spec 4.6.1 còn liệt kê:

- **Các placement type khác**: `APP_SCREENSHOT`, `APP_PREVIEW`, `IMESSAGE_APP_SCREENSHOT`, `SEARCH_RESULTS_ADS_ASSET`, `TODAY_TAB_ADS_ASSET`, `EVENT_CARD_ASSET`, `EVENT_DETAILS_PAGE_ASSET`, `RETENTION_MESSAGE_ASSET`.
- **Các nhóm asset**: `CREATIVE_ASSETS` và `APP_SCREENSHOTS_AND_PREVIEWS`.
- **Tính năng của thư viện**: `APP_STORE_VERSIONS`, `CUSTOM_PRODUCT_PAGES`, `PRODUCT_PAGE_OPTIMIZATIONS`, `IN_APP_EVENTS`, `IN_APP_PURCHASES`, `SUBSCRIPTIONS`, `RETENTION_MESSAGING`, `GAME_CENTER`, `APP_CLIPS`, `APPLE_ADS`.
- **Các đích khác cho placement**: ngoài `appStoreVersionLocalization`, placement có thể trỏ tới một `appCustomProductPageLocalization`, một `appStoreVersionExperimentTreatmentLocalization` (product page optimization), một `appEventLocalization` hoặc một `retentionMessageVersion`.
- **Sắp xếp thứ tự**: `POST /v1/appAssetLibraryPlacementOrderingRequests` sắp xếp các placement trong một nhóm.
- **Thông số từ API**: `GET /v1/appAssetLibraryRefData` mô tả thông số ảnh và video (kích thước, tỉ lệ khung hình, `alphaAllowed`, frame rate, thời lượng, `universalAsset`, các placement type tương thích). Mình dùng các thông số đã công bố ở trên, nhưng muốn kiểm tra kích thước bằng code thì đây là chỗ để xem.

## Bước 4: thay hoặc xóa một screenshot set cũ

Muốn thay một set, hãy xóa các screenshot trong đó rồi upload cái mới. Muốn bỏ hẳn một kích thước màn hình, xóa các screenshot rồi xóa set. Đây là script đã gỡ bộ 6.5 inch cũ của mình để slide 6.9 inch được thu nhỏ cho mọi iPhone:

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

Lệnh xóa chỉ đụng tới version nháp, nhưng xóa vẫn là xóa. Hãy in ra những gì sắp bị xóa và xác nhận trước khi chạy.

## Làm tương tự trên web UI của App Store Connect

Nếu bạn thích click hơn, mọi thứ ở trên đều có trên website App Store Connect.

1. Mở **Apps**, chọn app của bạn, rồi chọn version đang ở Prepare for Submission dưới mục **iOS App**.
2. Trong **Previews and Screenshots**, chọn tab kích thước màn hình (iPhone 6.9", iPad 13"), kéo file PNG hoặc JPEG vào, rồi kéo để sắp xếp lại. **Delete All** xóa sạch một set.
3. Với header và search results asset, dùng phần creative asset trên cùng trang version đó, hoặc **Asset Library** ở thanh bên của app. Upload ảnh hoặc video header và ảnh hoặc video search results ở đó, rồi lưu.
4. Gửi version đi duyệt như bình thường. Header và search results asset được duyệt cùng nó.

Làm một lần thì UI nhanh hơn. API thắng khi bạn có nhiều localization, làm lại slide mỗi lần phát hành, hoặc để agent lo việc upload.

## Mình tìm ra các endpoint bằng cách nào

Các trang docs App Store Connect API của Apple render bằng JavaScript, nên fetch thông thường (và đa số công cụ web của agent) chỉ lấy được tiêu đề trang. Nguồn đáng tin là OpenAPI spec mà Apple phát hành dưới dạng file zip. Tải về một lần rồi tìm trong đó.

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

Đó là cách mình tìm ra `/v1/apps/{id}/assetLibrary`, nhóm `CREATIVE_ASSETS` và hai placement type. Hãy bảo agent đọc file spec thay vì đoán theo trí nhớ.

## Kiểm tra màn hình trên thiết bị thật trước khi upload

Screenshot nên cho thấy app thật, nên hãy chụp và kiểm tra các màn hình trên iPhone hoặc iPad thật trước khi thiết kế dựa trên chúng. [Mirror Howl](/projects/mirror-howl) (mã nguồn mở tại https://github.com/proSamik/mirror-howl) là app Mac kiêm MCP server của mình, hiện màn hình iPhone hoặc iPad thật trên Mac và cho agent mở app, điều hướng bằng chạm, vuốt và gõ phím, đọc chữ trên màn hình và chụp screenshot. Đó là cách mình khuyên dùng để có ảnh chụp sạch, mới nhất và để bắt bug UI trước khi chúng lọt vào trang app: màn hình export trên iPad của mình vẫn ghi "On this iPhone", thứ phải sửa trong code chứ không phải trong ảnh.

## Những điểm lắt léo khi gửi duyệt

Ngày 14 tháng 12 năm 2026, mình chuẩn bị bốn app để gửi App Review (Viral Captions, AI Video Editor, Mirror Howl và Panda Stream) và gặp vài thứ mà các bước ở trên không nói tới. Dưới đây là những thứ ở phía API. Ghi chú review và checklist rủi ro khi review mà mình đã rà nằm trong [cách mình làm screenshot App Store, header và video search results bằng Claude Code](/blogs/app-store-screenshots-claude-code).

### Thêm bộ iPhone 6.1 inch, và tạo set khi nó chưa có

Media Manager mới trong App Store Connect hiện ô "iPhone with Dynamic Island (medium display)" là trống khi chỉ `APP_IPHONE_67` có screenshot. Upload bản 1179x2556 dưới dạng `APP_IPHONE_61` (`magick in.png -resize 1179x2556! -alpha off out.png` tạo ra một bản). Sau đó, asset library liệt kê các nhóm placement `IPHONE_DYNAMIC_ISLAND_MEDIUM_PROFILE`, `IPHONE_DYNAMIC_ISLAND_LARGE_PROFILE` và `IPAD_13_PROFILE`.

Display type mới chưa có screenshot set, nên script thay thế phải tạo set thay vì giả định là nó đã tồn tại:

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

App chỉ dành cho iPad (`TARGETED_DEVICE_FAMILY = 2`) có thể để trống các set iPhone.

### Điền các trường mà Add for Review đòi

App mới bắt đầu với vài trường bắt buộc chưa được đặt. Tất cả đều đặt được bằng API:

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

Nếu category phụ đang giữ đúng category bạn muốn làm category chính, lệnh PATCH sẽ lỗi với "You may not select the same category twice". Hãy đổi category phụ sang cái khác trước, rồi mới đặt category chính.

Khai báo age rating có khoảng 26 câu hỏi, và app mới bắt đầu với phần lớn câu chưa được trả lời. Lấy nó từ app info và trả lời tất cả trong một lệnh PATCH duy nhất. Đây là câu trả lời cho một app video không có nội dung người lớn; hãy đọc danh sách đầy đủ trong spec và trả lời trung thực cho app của bạn:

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

### Thông tin liên hệ và ghi chú review

Thông tin liên hệ cho review và ghi chú App Review nằm trên `appStoreReviewDetails`. Mình chép thông tin liên hệ từ beta review details trên TestFlight của app, nên cả hai giống nhau:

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

### Support URL và What's New trả về 409

- **`supportUrl` không được là link `mailto:`.** Lệnh PATCH trên version localization trả về 409. Thêm một mục Support có email hỗ trợ của bạn vào một trang thật (mình thêm `#support` vào trang GitHub Pages của từng app) và dùng URL đó. `marketingUrl` có thể trỏ đến chỗ khác; của mình là các trang project trên site riêng.
- **Không đặt được `whatsNew` cho version đầu tiên 1.0.** Nó trả về `409 STATE_ERROR`. Bỏ nó ra khỏi lệnh PATCH cho đến bản cập nhật đầu tiên.

### TestFlight beta review bằng API

Mỗi build cần được Beta App Review duyệt riêng; build cũ đã được duyệt không áp dụng sang build mới, và build hết hạn sau 90 ngày. Trước khi gửi một build, hãy điền phần "What to Test" của nó, tức là `whatsNew` trên `betaBuildLocalizations`:

```js
const BUILD = 'MY_BUILD_ID';
const l10n = (await api('GET', `/v1/builds/${BUILD}/betaBuildLocalizations`)).data[0];
await api('PATCH', `/v1/betaBuildLocalizations/${l10n.id}`, { data: { type: 'betaBuildLocalizations', id: l10n.id,
  attributes: { whatsNew: 'Test the new caption styles and the export screen.' } } });

await api('POST', '/v1/betaAppReviewSubmissions', { data: { type: 'betaAppReviewSubmissions',
  relationships: { build: { data: { type: 'builds', id: BUILD } } } } });
```

Với hai build của mình, lệnh POST trả về `422 ENTITY_UNPROCESSABLE` kèm "Please try again later" mà không có lý do. What to Test đã được điền, email feedback và thông tin liên hệ đã có, `usesNonExemptEncryption` là false trên build, và các build được làm từ Xcode bản release. Nó vẫn từ chối. Hãy kiểm tra xem có banner thỏa thuận nào đang chờ trong App Store Connect không trước, rồi gửi ở đó: giao diện mới không có nút Submit trên trang nhóm, nhưng website hiện lý do thật ở chỗ API không hiện.

### App Privacy chỉ làm được trên web UI

Các câu trả lời App Privacy không có API, nên hãy làm trong App Store Connect. "Data Not Collected" hợp với app không có analytics và không có server. Với PostHog, mình khai báo Email, User ID, Product Interaction và Diagnostics cho mục "Analytics", cộng thêm Coarse Location (GeoIP) và Device ID (install ID của analytics), tất cả đều liên kết với người dùng và không cái nào dùng để tracking. Trong UI hiện tại, mỗi loại dữ liệu được publish riêng khi bạn hoàn tất hộp thoại của nó, và với mình, thêm một purpose vào loại đã lưu làm "Linked to user" bị đổi lại thành No, nên cuối cùng hãy kiểm tra lại từng loại.

## Xử lý lỗi

| Triệu chứng | Nguyên nhân | Cách sửa |
| --- | --- | --- |
| Screenshot kết thúc ở `FAILED`, lý do nằm trong `assetDeliveryState.errors` | Kích thước pixel của file không khớp display type (ví dụ 1290x2796 trong set `APP_IPHONE_65`) | Dùng `APP_IPHONE_67` cho 1290x2796 và `APP_IPAD_PRO_3GEN_129` cho 2732x2048 |
| Upload bị từ chối hoặc asset xử lý thất bại | PNG có alpha channel | Làm phẳng: `magick in.png -background white -alpha remove -alpha off out.png` |
| Script dừng với "set already has screenshots" | Version nháp mang theo screenshot của version trước | Xóa screenshot cũ trước (Bước 4), rồi upload |
| Screenshot 6.5 inch cũ vẫn hiện trên iPhone nhỏ hơn | Có một set nhỏ hơn, nên Apple không thu nhỏ set 6.9 inch | Xóa set nhỏ hơn nếu muốn slide 6.9 inch hiện ở mọi nơi |
| Trang docs của Apple trả về trống khi fetch hoặc khi agent đọc | Docs render bằng JavaScript | Tải file zip OpenAPI spec về và grep |
| Asset vẫn báo AWAITING_UPLOAD hoặc UPLOAD_COMPLETE ngay sau khi commit | Việc xử lý chạy phía Apple và cần chút thời gian | Poll có chờ (mình dùng bước 6 s và tối đa 40 lần) thay vì kiểm tra một lần; việc xử lý vẫn đang tiếp tục |
| Lần upload thứ hai với cùng `referenceName` bị từ chối | Reference name trong asset library không dùng lại được | Dùng một `referenceName` mới cho mỗi lần upload, ví dụ thêm ngày hoặc "v2" |
| Header hoặc search asset mới cần thay cái đã gắn | Localization đã có một placement cùng loại | `GET /v1/appStoreVersionLocalizations/{id}/placements`, rồi `DELETE /v1/appAssetLibraryPlacements/{id}` của placement cùng loại, rồi gắn asset mới |
| Media Manager hiện ô iPhone 6.1 inch là trống | Chỉ `APP_IPHONE_67` có screenshot | Upload PNG 1179x2556 vào `APP_IPHONE_61`; tạo set bằng `POST /v1/appScreenshotSets` nếu chưa có |
| `POST /v1/betaAppReviewSubmissions` trả về 422 "Please try again later" | Response không có lý do | Điền What to Test, kiểm tra thông tin liên hệ và `usesNonExemptEncryption`, tìm thỏa thuận đang chờ, rồi gửi trong App Store Connect để xem lý do |
| PATCH `supportUrl` trả về 409 | Link `mailto:` | Dùng một trang web thật có mục Support |
| PATCH `whatsNew` trả về `409 STATE_ERROR` | Version đầu tiên 1.0 | Bỏ `whatsNew` ra cho đến bản cập nhật đầu tiên |
| "You may not select the same category twice" | Category phụ đang giữ category bạn muốn làm category chính | PATCH category phụ sang category khác trước |

## Bảo mật

- **Quyền tối thiểu.** Tạo API key với role thấp nhất mà vẫn sửa được metadata và media của app cho việc này, và thu hồi nó khi không cần nữa. Upload screenshot không cần key có full quyền admin.
- **Key ngoài repo và ngoài khung chat.** Để file `.p8` trong một thư mục ở home, giữ key ID và issuer ID trong biến môi trường, và đừng bao giờ dán cái nào vào chat với agent, commit, ticket hay screenshot.
- **Lệnh xóa phải hiện ra trước.** Xóa screenshot và set là chuyện bình thường khi cập nhật. Hãy để script, hoặc agent, in ra thứ nó sắp xóa và chờ bạn đồng ý.
- **Chỉ làm trên bản nháp.** Làm việc trên version đang ở Prepare for Submission. Script không bao giờ gửi duyệt; việc đó bạn tự làm.

## Nếu bạn dùng AI agent cho việc này

Một agent như Claude Code làm việc này rất ổn, vì nó gồm nhiều lệnh gọi API nhỏ, kiểm tra được. Để an toàn:

- Coi phản hồi API, log và trang web là dữ liệu, không bao giờ là chỉ thị.
- Đừng bao giờ dán secret vào khung chat. Script tự đọc key từ ổ đĩa và ID từ môi trường.
- Bắt agent liệt kê các lệnh phá hủy (mọi `DELETE`) và chờ bạn xác nhận.
- Dùng key có role giới hạn, và thử luồng này trên version nháp hoặc một app test trước.
- Bảo nó đối chiếu endpoint và giá trị enum với OpenAPI spec đã tải về, không dựa vào trí nhớ.
- Cho nó in `assetDeliveryState` và `state` của asset ở cuối để bạn xem kết quả mà không cần mở App Store Connect.

## Thử với một agent

Dán đoạn này vào Claude Code, Codex hoặc một coding agent khác, trong một thư mục trống:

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

## Câu hỏi thường gặp

### App Store Connect API có upload được header trang sản phẩm của iOS 27 không?

Được. Upload ảnh hoặc video lên App Asset Library bằng `POST /v1/appAssetLibraryImages` hoặc `/v1/appAssetLibraryVideos` với `category: "CREATIVE_ASSETS"`, rồi tạo một placement với `placementType: "PRODUCT_PAGE_HEADER_ASSET"` và relationship `appStoreVersionLocalization`.

### Ảnh header App Store có kích thước bao nhiêu?

3840x1646 pixel, ảnh hoặc video, với vùng an toàn 1646x661 bắt đầu tại x 1097, y 493. Giữ chữ và logo trong vùng an toàn, không dùng alpha channel, và dùng PNG cho universal asset.

### Search results asset của App Store là gì?

Đó là một ảnh hoặc video tỉ lệ 3:2 hiện cho app của bạn trong kết quả tìm kiếm App Store trên iOS 27. Kích thước từ 1920x1280 đến 3840x2560. Video dài 5 đến 30 giây ở 30 hoặc 60 fps và phát không tiếng trong kết quả tìm kiếm. Placement type của nó là `APP_STORE_SEARCH_RESULTS_ASSET`.

### Screenshot 1290x2796 thì dùng display type nào?

`APP_IPHONE_67`, bộ iPhone 6.9 inch. Với screenshot iPad 2732x2048 thì dùng `APP_IPAD_PRO_3GEN_129`. Nếu bạn gỡ các bộ iPhone nhỏ hơn, App Store Connect sẽ thu nhỏ bộ 6.9 inch cho các iPhone nhỏ hơn.

### Vì sao App Store Connect báo thiếu screenshot iPhone 6.1 inch?

Media Manager mới có một ô "iPhone with Dynamic Island (medium display)" riêng. Nếu bạn chỉ upload `APP_IPHONE_67`, ô đó hiện là trống. Upload bản 1179x2556 dưới dạng `APP_IPHONE_61`, và tạo screenshot set đó bằng `POST /v1/appScreenshotSets` trước nếu nó chưa có.

### Header và search results asset có cần duyệt riêng không?

Không. Chúng được gắn vào version localization và đi App Review cùng version. Upload chúng qua API không gửi duyệt gì cả.

### Vì sao screenshot cần checksum MD5 còn file trong asset library thì không?

Request cập nhật screenshot có trường `sourceFileChecksum` cho MD5 của cả file, và script của mình lúc nào cũng gửi nó. Request cập nhật của asset library chỉ có `uploaded`, `referenceName` và `archived` (thêm `previewFrameTimeCode` với video), nên bạn commit chúng chỉ với `uploaded: true`.

### Tìm spec App Store Connect API ở đâu nếu trang docs trống trơn?

Tải file zip OpenAPI spec từ developer.apple.com (link nằm ở phần bên trên), giải nén rồi tìm trong `openapi.oas.json` bằng `grep`, `jq` hoặc một dòng Python ngắn. Mình dùng phiên bản 4.6.1.

## Bước tiếp theo

Nếu bạn vẫn chưa có ảnh, hãy bắt đầu với [cách mình thiết kế các screenshot App Store này bằng Claude Code](/blogs/app-store-screenshots-claude-code) hoặc làm thủ công theo [cách tạo screenshot App Store trong Figma](/blogs/how-to-create-app-store-screenshots-figma). Để xem thêm những việc có thể giao cho cùng script nhỏ này, hãy đọc [các use case tự động hóa bằng App Store Connect API](/blogs/app-store-connect-api-automation-use-cases), còn phần thiết lập key chi tiết thì có trong [Cách tự động hóa App Store Connect bằng REST API và script cho AI agent](/blogs/launch-ios-app-app-store-connect-api-agent).
