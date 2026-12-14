---
title: App Store Connect API로 App Store 스크린샷, 헤더, 검색 결과 에셋 올리는 법
seoTitle: API로 App Store 헤더와 스크린샷 올리는 법
description: App Store Connect API로 iPhone, iPad 스크린샷, iOS 27 제품 페이지 헤더, 검색 결과 동영상을 올리는 방법을 실제로 쓴 Node 스크립트와 함께 정리했어요.
category: Apple App Store
publishedAt: 2026-12-13T23:35:00+05:30
updatedAt: 2026-12-14T20:00:00+05:30
order: 178
readTime: 21 min
primaryKeyword: app store header image
keywords: [app store header image, app store connect api screenshots, upload screenshots app store connect api, app store search results asset, appAssetLibraryPlacements, product page header asset, app store connect asset library api, appScreenshotSets api, ios 27 product page header, app store search results video, APP_IPHONE_67 display type, app store connect openapi spec, app store 헤더 이미지, app store connect api 스크린샷, app store connect api 스크린샷 업로드, app store 검색 결과 에셋, ios 27 제품 페이지 헤더, app store 검색 결과 동영상]
related: [app-store-screenshots-claude-code, launch-ios-app-app-store-connect-api-agent, app-store-connect-api-automation-use-cases, how-to-create-app-store-screenshots-figma]
subclipBlurb: 이 가이드의 앱은 Subclip의 iPhone, iPad용 Viral Captions예요. Subclip으로 짧은 화면 영상을 녹화하고 편집해서 검색 결과 에셋으로 만들 수도 있어요.
rankizzBlurb: Rankizz는 새 스크린샷과 헤더를 출시한 뒤 앱 랜딩 페이지와 스토어 관련 가이드가 Google에서 어떤 순위에 오르고 AI 검색에 인용되는지 추적해요.
---

App Store 제품 페이지의 모든 이미지와 영상은 App Store Connect API로 올릴 수 있어요. iPhone과 iPad 스크린샷은 스크린샷 세트로, 새로 생긴 iOS 27 제품 페이지 헤더와 검색 결과 에셋은 App Asset Library와 placement로요. 이 가이드는 두 흐름을 모두 보여 줘요. 2026년 12월 13일에 저희 iOS 앱 [Subclip](subclip:inline-viral-captions)의 Viral Captions(버전 2.0)에 iPhone 스크린샷 6장, iPad 스크린샷 6장, 3840x1646 헤더 이미지, 5초짜리 검색 결과 동영상을 올릴 때 실제로 쓴 Node 스크립트 그대로예요. 전부 처리가 끝났고, 스크립트가 심사에 제출한 건 없어요.

App Store Connect API 키가 이미 있거나, 이 일을 AI 에이전트에게 맡기고 싶은 iOS 개발자를 위한 글이에요. Mac이나 Node 18 이상이 깔린 컴퓨터, API 키, Prepare for Submission 상태의 버전, 완성된 이미지와 동영상 파일이 필요해요. 아래의 ID와 키는 플레이스홀더예요(`MY_APP_ID`, `MY_LOCALIZATION_ID`, `MY_KEY_ID`, `MY_ISSUER_ID`).

## 빠른 답변

스크린샷과 새 크리에이티브 에셋은 API에서 서로 다른 부분을 써요.

1. **스크린샷**: 버전 localization을 찾고, 디스플레이 유형(1290x2796은 `APP_IPHONE_67`, 2732x2048은 `APP_IPAD_PRO_3GEN_129`)에 맞는 `appScreenshotSets` 항목을 찾거나 만들어요. `POST /v1/appScreenshots`로 파일마다 자리를 예약하고, `uploadOperations`의 모든 URL에 바이트를 `PUT`한 다음, `uploaded: true`와 MD5 `sourceFileChecksum`으로 스크린샷을 `PATCH`해요. `assetDeliveryState`가 `COMPLETE`가 될 때까지 기다려요.
2. **헤더와 검색 결과 에셋**: `GET /v1/apps/{id}/assetLibrary`를 호출하고, `category: "CREATIVE_ASSETS"`로 `appAssetLibraryImages`나 `appAssetLibraryVideos` 레코드를 만들어요. 파트를 올리고, `uploaded: true`로 `PATCH`하고, 에셋 `state`를 폴링한 뒤, `placementType`을 `PRODUCT_PAGE_HEADER_ASSET`이나 `APP_STORE_SEARCH_RESULTS_ASSET`으로 하고 `appStoreVersionLocalization` 관계를 넣어 `POST /v1/appAssetLibraryPlacements`를 보내요.

둘 다 버전과 함께 App Review에 들어가요. 이 글의 모든 엔드포인트와 enum은 Apple의 App Store Connect OpenAPI 스펙 4.6.1 버전과 대조해 확인했어요.

![각 에셋이 App Store 어디에 보이는지 나타낸 그림이에요. 검색 결과 에셋(APP_STORE_SEARCH_RESULTS_ASSET, 3:2 이미지 또는 5~30초 동영상)은 검색에 나오고, 앱을 누르면 제품 페이지 헤더(PRODUCT_PAGE_HEADER_ASSET, 3840x1646 이미지 또는 동영상)가 열려요. 아래로 스크롤하면 iPhone 6.9인치와 iPad 13인치 스크린샷 세트가 보이고, App Store 버전 localization이 placement와 스크린샷 세트를 담고 있어요](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/where-assets-show-20261213.webp)

## iOS 27에서 바뀐 점: 헤더와 검색 결과 에셋

iOS 27은 App Store에 앱을 보여 주는 크리에이티브 에셋을 두 개 추가해요. 제품 페이지 맨 위의 넓은 **제품 페이지 헤더**, 그리고 App Store 검색에서 내 앱에 보이는 **검색 결과 에셋**이에요. 둘 다 이미지나 동영상이 될 수 있고, 중요한 요소는 모두 안전 영역 안에 있어야 하고, 스크린샷처럼 버전 localization마다 붙여요.

저희가 맞춰 만들었고 App Store Connect가 받아 준 사양이에요.

| 에셋 | 크기 | 형식 | 안전 영역 | 참고 |
| --- | --- | --- | --- | --- |
| 제품 페이지 헤더 | 3840x1646 | 이미지 또는 동영상 | x 1097, y 493에서 1646x661 | 유니버설 에셋은 PNG여야 해요 |
| 검색 결과 에셋 | 3:2, 최소 1920x1280, 최대 3840x2560 | 이미지 또는 동영상 | x 836, y 765에서 2168x1030(최대 크기 기준) | 동영상은 5~30초, 30 또는 60fps이고 검색에서는 음소거로 재생돼요 |
| iPhone 스크린샷 | 1290x2796(6.9인치) | PNG 또는 JPEG | 해당 없음 | 디스플레이 유형 `APP_IPHONE_67` |
| iPad 스크린샷 | 2732x2048(13인치, 가로) | PNG 또는 JPEG | 해당 없음 | 디스플레이 유형 `APP_IPAD_PRO_3GEN_129` |

어떤 파일도 알파 채널이 있으면 안 돼요. 올리기 전에 모든 PNG를 단색 배경 위로 합쳐 주세요(ImageMagick의 `-background white -alpha remove -alpha off`로 돼요).

저희 헤더에는 Subclip 로고와 워드마크, "Add viral captions in one tap" 문구, 캡션 스타일 카드 7장, 그리고 "tap"이라는 단어를 누르는 손가락이 들어갔어요. 중요한 건 전부 가운데 1646x661 안전 영역 안에 있어요.

![Viral Captions의 3840x1646 App Store 제품 페이지 헤더를 축소해 보여 줘요. 위쪽에 Subclip 로고와 파란색과 청록색 워드마크, "Add viral captions in one tap" 헤드라인이 있고, 크리에이터가 말하는 세로형 캡션 스타일 카드 7장이 한 줄로 놓여 있어요. 가운데 카드의 "Dynamic Captions"를 비롯해 "moments people REMEMBER", "right captions can", "If your videos", "building with Subclip", "that already look good feel native"가 보이고, 노란 3D 손가락이 "tap"이라는 단어를 누르고 있어요](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/header-asset-20261213.webp)

그 정지 헤더는 첫 버전이었어요. 하루 뒤에 6초짜리 헤더 동영상으로 바꿨어요. 손이 "tap"을 누르는 동안 로고와 헤드라인이 가운데에서 시작하고, 텍스트가 위쪽으로 미끄러지듯 올라가고, 캡션 동영상 7개가 하나씩 나타나고, 마지막에 모든 카드가 함께 반짝여요. 올리는 방법은 같은 App Asset Library 흐름이었어요. 예전 헤더 placement를 지운 다음, 새 `referenceName`을 단 `appAssetLibraryVideos` 에셋으로 올렸어요(아래 "이미 배치한 헤더나 검색 에셋 교체하기" 참고).

![Viral Captions 헤더 동영상 애니메이션이에요. 노란 3D 손가락이 물결과 함께 "tap"을 누르는 동안 Subclip 로고와 "Add viral captions in one tap"이 가운데에 있고, 텍스트가 위쪽으로 미끄러지듯 올라가고, 크리에이터가 나오는 세로형 캡션 스타일 동영상 7개가 왼쪽에서 오른쪽으로 하나씩 나타나고, 마지막에 모든 카드가 함께 반짝여요.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/viral-captions-header-video-20261213.webp)

검색 결과 에셋은 1920x1280, 30fps, 정확히 5.0초짜리 동영상이고 오디오 트랙이 없어요. 위에는 로고와 헤드라인이 있고, 아래에는 캡션 카드 7열이 벽처럼 세로로 스크롤돼요. 열마다 번갈아 위아래로 움직여요. 각 열은 5초 동안 정확히 한 주기만큼 움직여서, 마지막 프레임이 첫 프레임과 같아지고 루프가 끊김 없이 이어져요.

![1920x1280 검색 결과 동영상의 0초, 1.25초, 2.5초 프레임 세 장이에요. 각 프레임 위쪽 흰 배경에 Subclip 로고와 "Add viral captions in one tap" 헤드라인이 있고, 그 아래에 크리에이터가 나오는 캡션 스타일 카드 7열이 프레임마다 위아래로 움직여요](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/search-video-frames-20261213.webp)

## 사용한 환경

| 항목 | 값 |
| --- | --- |
| 컴퓨터 | Mac, Node 18+(내장 `fetch`와 `crypto`, 패키지 없음) |
| API | App Store Connect API, OpenAPI 스펙 4.6.1 |
| 앱 | iOS 앱 하나, Prepare for Submission 상태의 버전 2.0, localization 하나(영어) |
| 파일 | iPhone PNG 6장 1290x2796, iPad PNG 6장 2732x2048, 헤더 PNG 3840x1646, 검색 MP4 1920x1280 |
| 날짜 | 2026년 12월 13일 |

## 인증 간단 정리

API는 `.p8` 키로 ES256 서명한 수명 짧은 JWT를 받아요. 전체 설정(키 만들기, 역할 고르기, 에이전트용 문서 파일)은 [REST API와 AI 에이전트 스크립트로 App Store Connect 자동화하는 법](/blogs/launch-ios-app-app-store-connect-api-agent)에 있어요. 아래는 이 글의 모든 스크립트가 같이 쓰는 작은 헬퍼예요. 패키지가 필요 없어요.

많이들 걸려 넘어지는 부분이 하나 있어요. Node의 `crypto.sign`은 기본으로 DER 서명을 반환하는데, JWT에는 64바이트 raw 형식이 필요해요. 그래서 `dsaEncoding: "ieee-p1363"`을 넘겨야 해요.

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

키 ID와 issuer ID는 환경 변수나 홈 폴더의 env 파일에 두고, `.p8` 파일은 어떤 저장소에도 넣지 마세요.

## 1단계: 버전과 localization 찾기

스크린샷, 헤더, 검색 결과 에셋은 모두 **App Store 버전 localization**에 매달려 있어요. 그래서 먼저 그 ID를 알아내야 해요. 읽기 전용 호출 세 번이면 돼요.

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

출력을 보면 어떤 디스플레이 크기에 이미 스크린샷이 있는지 알 수 있어요. 저희는 2.0 초안에 버전 1.x의 예전 `APP_IPHONE_65` 세트(스크린샷 4장)와 예전 스크린샷 4장이 든 iPad 세트가 넘어와 있었어요. 원하는 localization ID를 복사해서 업로드 스크립트의 `MY_LOCALIZATION_ID`에 넣으세요.

## 2단계: 스크린샷 세트에 스크린샷 올리기

스크린샷 업로드는 네 단계예요. 세트를 찾거나 만들고, 스크린샷 자리를 예약하고, 파트를 올리고, 체크섬과 함께 커밋해요. Apple은 파일을 여러 파트로 나누고, 파트마다 서명된 URL, 메서드, 헤더, 오프셋, 길이를 `uploadOperations`에 담아 줘요.

![App Store Connect API로 스크린샷 하나를 올리는 과정이에요. localization의 appScreenshotSets에 GET을 보내 세트를 찾고, fileName과 fileSize로 POST /v1/appScreenshots를 보내 예약하고, uploadOperation마다 PUT으로 파트를 올리고, uploaded true와 MD5 체크섬으로 PATCH해 커밋한 뒤, assetDeliveryState가 COMPLETE가 될 때까지 폴링해요](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/screenshot-upload-flow-20261213.webp)

### 디스플레이 유형과 크기

디스플레이 유형에 따라 Apple이 받아 주는 픽셀 크기가 정해져요. 요즘 iPhone, iPad 앱이라면 이 두 개면 충분해요.

| 기기 | 디스플레이 유형 | 올린 크기 |
| --- | --- | --- |
| iPhone 6.9인치 | `APP_IPHONE_67` | 1290x2796 세로 |
| iPhone 6.1인치 | `APP_IPHONE_61` | 1179x2556 세로(제출하면서 만난 문제들 참고) |
| iPad 13인치 | `APP_IPAD_PRO_3GEN_129` | 2732x2048 가로 |

6.9인치 iPhone 세트만 올리면 App Store Connect가 더 작은 iPhone에 맞게 줄여 줘요. 다만 더 작은 세트가 없을 때만 그래요. 그래서 저희는 예전 6.5인치 세트를 지워서(4단계) 새 6.9인치 슬라이드가 모든 iPhone에 보이게 했어요.

### 업로드 스크립트

iPhone용 스크립트를 읽기 좋게 줄이고 다듬었어요. 폴더 안의 PNG를 파일 이름 순서대로 모두 올리니까, 파일 이름을 `01-cover.png`, `02-styles.png`처럼 지어 주세요.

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

### assetDeliveryState 확인하기

`assetDeliveryState.state`는 `AWAITING_UPLOAD`, `UPLOAD_COMPLETE`를 거쳐 `COMPLETE`나 `FAILED`로 끝나요. 실패하면 `assetDeliveryState.errors`에 이유가 나와요(디스플레이 유형과 크기가 안 맞는 경우가 제일 흔해요). 저희 스크린샷 12장은 첫 확인에서 모두 `COMPLETE`였어요.

![최종 iPhone 스크린샷 6장(각 1290x2796)이 한 줄로 놓여 있어요. Subclip 로고와 "Dynamic Captions"가 보이는 iPhone을 든 손이 있는 "Add viral captions in one tap", Styles 탭이 있는 "12 caption styles that keep them watching", 캡션 타임라인이 있는 "Every word perfectly timed", 언어 칩이 있는 "Captions in 99 languages", 내보내기 설정 카드가 있는 "Export in 1080p ready for every feed", 색상 패널이 있는 "Make it yours fonts and colors"예요](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/iphone-screenshots-set-20261213.webp)

iPad 스크립트는 `TYPE = 'APP_IPAD_PRO_3GEN_129'`로 바꾼 것만 빼면 같아요. 다만 멈추는 대신 세트 안의 예전 스크린샷을 먼저 지워요.

```js
for (const r of set.relationships?.appScreenshots?.data || []) {
  await api('DELETE', `/v1/appScreenshots/${r.id}`);
  console.log('deleted old', r.id);
}
```

![최종 iPad 스크린샷 6장(2732x2048 가로)이 세 장씩 두 줄로 놓여 있어요. 캡션 편집기가 보이는 iPad를 두 손으로 든 표지 "Add viral captions in one tap", "12 caption styles that keep them watching", "Every word perfectly timed", "Captions in 99 languages", "Export in 1080p ready for every feed", "Make it yours fonts and colors"예요](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/ipad-screenshots-set-20261213.webp)

### 스크린샷 순서 정하기

스크린샷은 추가한 순서대로 보여요. 스크립트가 파일 이름 순으로 올리는 이유예요. 나중에 다시 올리지 않고 순서만 바꾸려면, `PATCH /v1/appScreenshotSets/{id}/relationships/appScreenshots`에 원하는 순서대로 ID를 넣어 세트의 스크린샷 목록을 교체하세요.

```json
{
  "data": [
    { "type": "appScreenshots", "id": "SCREENSHOT_ID_1" },
    { "type": "appScreenshots", "id": "SCREENSHOT_ID_2" }
  ]
}
```

## 3단계: App Asset Library로 헤더와 검색 결과 에셋 올리기

헤더와 검색 결과 에셋은 스크린샷 세트를 쓰지 않아요. 앱의 **App Asset Library**에 들어가요. 이미지나 동영상을 라이브러리에 한 번 올리고, 어디에(`PRODUCT_PAGE_HEADER_ASSET` 또는 `APP_STORE_SEARCH_RESULTS_ASSET`) 어떤 버전 localization으로 보일지 정하는 **placement**를 만들어요.

![App Asset Library로 헤더와 검색 결과 에셋을 올리는 과정이에요. 1. GET /v1/apps/{id}/assetLibrary로 라이브러리 가져오기, 2. POST appAssetLibraryImages 또는 appAssetLibraryVideos로 에셋 만들기, 3. uploadOperation마다 PUT으로 파트 올리기, 4. uploaded true로 PATCH해 커밋하고 상태 폴링, 5. POST appAssetLibraryPlacements와 버전 localization으로 배치, 6. 버전과 함께 App Review로 가요](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/asset-library-flow-20261213.webp)

### 흐름

1. `GET /v1/apps/{id}/assetLibrary`가 라이브러리 ID(유형 `appAssetLibraries`)를 돌려줘요.
2. `category: "CREATIVE_ASSETS"`, `fileName`, `fileSize`, `referenceName`, 그리고 `assetLibrary` 관계를 넣어 `POST /v1/appAssetLibraryImages`나 `POST /v1/appAssetLibraryVideos`를 보내요. 응답에 `uploadOperations`가 들어 있어요. `referenceName`은 다시 쓸 수 없으니, 업로드마다 새 이름을 주세요.
3. 스크린샷과 똑같이 파트마다 `PUT`해요.
4. `uploaded: true`로 `PATCH /v1/appAssetLibraryImages/{id}`(또는 `Videos`)를 보내요. 이 레코드에는 체크섬 필드가 없어요.
5. `state`가 `AWAITING_UPLOAD`와 `UPLOAD_COMPLETE`를 벗어날 때까지 에셋에 `GET`을 보내 폴링해요. 저희는 두 파일 모두 `PREPARE_FOR_SUBMISSION`이 됐어요. `FAILED`에는 `stateDetails`가 같이 와요.
6. `placementType`과 두 관계(`image` 또는 `video`, 그리고 `appStoreVersionLocalization`)를 넣어 `POST /v1/appAssetLibraryPlacements`를 보내요.

### 전체 스크립트

실제로 돌린 스크립트를 읽기 좋게 다듬었어요. 루프 하나가 헤더 이미지와 검색 결과 동영상을 모두 처리해요.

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

### 실제로 본 상태값

| 레코드 | 본 상태 | 의미 |
| --- | --- | --- |
| 업로드 후 이미지와 동영상 에셋 | `PREPARE_FOR_SUBMISSION` | 처리가 끝나 준비된 상태로, 버전을 기다려요 |
| 두 placement | `ACTIVE` | localization에 붙었어요 |

솔직하게 짚고 갈 점이 하나 있어요. 스펙 4.6.1의 placement 상태 enum에는 `ASSET_PROCESSING`, `FAILED`, 그리고 `PARENT_*` 상태(`PARENT_PREPARE_FOR_SUBMISSION`, `PARENT_READY_FOR_REVIEW`, `PARENT_WAITING_FOR_REVIEW`, `PARENT_IN_REVIEW`, `PARENT_APPROVED`)만 있고 `ACTIVE`는 없어요. 그런데도 저희 응답에는 `ACTIVE`라고 나왔어요. 그러니 `FAILED`가 아닌 placement 상태는 성공으로 보고, 원래 값을 로그로 남겨 두세요.

헤더와 검색 결과 에셋은 버전과 함께 심사를 받아요. 따로 제출하는 절차는 없고, 저희 스크립트도 아무것도 제출하지 않았어요. 이후 단계의 에셋 상태(`READY_FOR_REVIEW`, `WAITING_FOR_REVIEW`, `IN_REVIEW`, `ACCEPTED`, `APPROVED`, `REJECTED`)는 심사 중인 버전을 따라가요.

### 이미 배치한 헤더나 검색 에셋 교체하기

버전의 헤더나 검색 결과 에셋을 바꾸려면(예: 디자인을 새로 한 뒤), 새 것을 추가하기 전에 같은 유형의 예전 placement를 지우세요. 예전 파일은 에셋 라이브러리에 남고, placement만 사라져요. 스크립트의 6단계 전에 이걸 실행하세요.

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

저희는 이 방법으로 앱 세 개의 첫 검색 결과 동영상과 헤더 동영상을 새 버전으로 바꿨어요. 새 파일은 새 `referenceName`으로 올리세요. 예전 이름을 다시 쓰면 거부돼요. 초안 버전을 찾고 placement 교체까지 한 번에 하는, 실제로 돌린 전체 스크립트는 [Claude Code로 App Store 스크린샷, 헤더, 검색 동영상을 만든 방법](/blogs/app-store-screenshots-claude-code)에 있어요.

### 같은 API로 할 수 있는 다른 것들

App Asset Library는 이 두 에셋만을 위한 게 아니에요. 스펙 4.6.1에는 이런 것도 있어요.

- **다른 placement 유형**: `APP_SCREENSHOT`, `APP_PREVIEW`, `IMESSAGE_APP_SCREENSHOT`, `SEARCH_RESULTS_ADS_ASSET`, `TODAY_TAB_ADS_ASSET`, `EVENT_CARD_ASSET`, `EVENT_DETAILS_PAGE_ASSET`, `RETENTION_MESSAGE_ASSET`.
- **에셋 카테고리**: `CREATIVE_ASSETS`, `APP_SCREENSHOTS_AND_PREVIEWS`.
- **라이브러리 기능**: `APP_STORE_VERSIONS`, `CUSTOM_PRODUCT_PAGES`, `PRODUCT_PAGE_OPTIMIZATIONS`, `IN_APP_EVENTS`, `IN_APP_PURCHASES`, `SUBSCRIPTIONS`, `RETENTION_MESSAGING`, `GAME_CENTER`, `APP_CLIPS`, `APPLE_ADS`.
- **placement의 다른 대상**: `appStoreVersionLocalization` 말고도 `appCustomProductPageLocalization`, `appStoreVersionExperimentTreatmentLocalization`(제품 페이지 최적화), `appEventLocalization`, `retentionMessageVersion`을 가리킬 수 있어요.
- **순서 정하기**: `POST /v1/appAssetLibraryPlacementOrderingRequests`로 그룹 안의 placement 순서를 정해요.
- **API로 사양 확인**: `GET /v1/appAssetLibraryRefData`가 이미지와 동영상 사양(크기, 화면비, `alphaAllowed`, 프레임 레이트, 길이, `universalAsset`, 호환되는 placement 유형)을 알려 줘요. 저희는 위의 공개된 사양을 썼지만, 코드에서 크기를 확인하려면 여기를 보면 돼요.

## 4단계: 예전 스크린샷 세트 교체하거나 지우기

세트를 교체하려면 스크린샷을 지우고 새로 올려요. 디스플레이 크기 하나를 통째로 빼려면 스크린샷을 지운 다음 세트를 지워요. 아래는 예전 6.5인치 세트를 지워서 6.9인치 슬라이드가 모든 iPhone에 맞게 줄어들게 한 스크립트예요.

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

삭제는 초안 버전에만 영향을 주지만, 그래도 삭제는 삭제예요. 무엇이 지워질지 출력해서 확인한 다음 실행하세요.

## App Store Connect 웹 UI에서 하는 방법

클릭이 편하다면 위의 작업은 모두 App Store Connect 웹사이트에서도 할 수 있어요.

1. **Apps**를 열고 앱을 고른 다음, **iOS App** 아래에서 Prepare for Submission 상태인 버전을 선택해요.
2. **Previews and Screenshots**에서 디스플레이 크기 탭(iPhone 6.9", iPad 13")을 고르고, PNG나 JPEG 파일을 끌어다 놓고, 끌어서 순서를 바꿔요. **Delete All**을 누르면 세트가 비워져요.
3. 헤더와 검색 결과 에셋은 같은 버전 페이지의 크리에이티브 에셋 섹션이나, 앱 사이드바의 **Asset Library**에서 해요. 헤더 이미지나 동영상, 검색 결과 이미지나 동영상을 거기에 올리고 저장해요.
4. 평소처럼 버전을 제출해요. 헤더와 검색 결과 에셋도 함께 심사를 받아요.

한 번만 할 거라면 UI가 더 빨라요. localization이 여러 개이거나, 출시 때마다 슬라이드를 새로 만들거나, 업로드를 에이전트에게 맡긴다면 API가 나아요.

## 엔드포인트를 찾은 방법

Apple의 App Store Connect API 문서 페이지는 JavaScript로 렌더링돼요. 그래서 그냥 fetch하면(에이전트 웹 도구도 대부분) 페이지 제목만 받아 와요. 믿을 만한 출처는 Apple이 zip으로 배포하는 OpenAPI 스펙이에요. 한 번 내려받아서 검색하세요.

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

`/v1/apps/{id}/assetLibrary`, `CREATIVE_ASSETS` 카테고리, 두 placement 유형도 이렇게 찾았어요. 에이전트에게는 기억에 의존해 추측하지 말고 스펙 파일을 읽으라고 하세요.

## 올리기 전에 실기기 화면 확인하기

스크린샷은 실제 앱을 보여 줘야 해요. 그러니 화면을 중심으로 디자인하기 전에 실제 iPhone이나 iPad에서 캡처하고 확인하세요. [Mirror Howl](/projects/mirror-howl)(https://github.com/proSamik/mirror-howl 에서 오픈 소스로 공개)은 실제 iPhone이나 iPad 화면을 Mac에 띄우는 저희 Mac 앱이자 MCP 서버예요. 에이전트가 앱을 열고, 탭, 스와이프, 입력으로 이동하고, 화면 텍스트를 읽고, 스크린샷을 찍을 수 있어요. 깔끔한 최신 캡처를 얻고, UI 버그가 스토어에 올라가기 전에 잡을 때 저희가 추천하는 방법이에요. 저희 iPad 내보내기 화면에는 아직 "On this iPhone"이라고 적혀 있었는데, 이건 이미지가 아니라 코드에서 고칠 문제예요.

## 제출하면서 만난 문제들

2026년 12월 14일에 앱 네 개(Viral Captions, AI Video Editor, Mirror Howl, Panda Stream)를 App Review에 낼 수 있게 준비하다가, 위 단계에서 다루지 않은 몇 가지에 부딪혔어요. 여기에는 API 쪽 문제만 모았어요. 심사 메모와 직접 돌린 심사 위험 체크리스트는 [Claude Code로 App Store 스크린샷, 헤더, 검색 동영상을 만든 방법](/blogs/app-store-screenshots-claude-code)에 있어요.

### 6.1인치 iPhone 세트를 추가하고, 세트가 없으면 만들기

App Store Connect의 새 Media Manager는 `APP_IPHONE_67`에만 스크린샷이 있으면 "iPhone with Dynamic Island (medium display)" 칸을 비어 있다고 보여 줘요. 1179x2556 복사본을 `APP_IPHONE_61`로 올리세요(`magick in.png -resize 1179x2556! -alpha off out.png`로 하나 만들 수 있어요). 그러고 나면 에셋 라이브러리에 placement 그룹 `IPHONE_DYNAMIC_ISLAND_MEDIUM_PROFILE`, `IPHONE_DYNAMIC_ISLAND_LARGE_PROFILE`, `IPAD_13_PROFILE`이 나와요.

새 디스플레이 유형에는 아직 스크린샷 세트가 없어요. 그래서 교체 스크립트는 세트가 있다고 가정하지 말고 만들어야 해요.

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

iPad 전용 앱(`TARGETED_DEVICE_FAMILY = 2`)은 iPhone 세트를 비워 둬도 돼요.

### Add for Review가 요구하는 항목 채우기

새 앱은 필수 항목 여러 개가 설정되지 않은 상태로 시작해요. 아래 항목은 전부 API로 설정할 수 있어요.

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

기본으로 쓰려는 카테고리가 이미 보조 카테고리에 들어 있으면 PATCH가 "You may not select the same category twice"로 실패해요. 보조 카테고리를 먼저 다른 것으로 바꾸고, 그다음 기본 카테고리를 설정하세요.

연령 등급 설문은 질문이 26개쯤 되고, 새 앱은 대부분이 설정되지 않은 상태로 시작해요. 앱 정보에서 가져와서 PATCH 한 번으로 모든 질문에 답하세요. 아래는 성인용 콘텐츠가 없는 동영상 앱의 답이에요. 스펙에서 전체 목록을 읽고 내 앱에 맞게 사실대로 답하세요.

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

### 심사 연락처와 메모

심사 연락처와 App Review 메모는 `appStoreReviewDetails`에 있어요. 저희는 연락처를 앱의 TestFlight 베타 심사 정보에서 복사해서 둘이 같은 내용이 되게 했어요.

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

### Support URL과 What's New가 409를 돌려줘요

- **`supportUrl`은 `mailto:` 링크가 될 수 없어요.** 버전 localization에 PATCH하면 409가 나와요. 지원 이메일을 담은 Support 섹션을 실제 페이지에 추가하고(저희는 앱마다 GitHub Pages 사이트에 `#support`를 추가했어요) 그 URL을 쓰세요. `marketingUrl`은 다른 곳을 가리켜도 돼요. 저희는 저희 사이트의 프로젝트 페이지를 써요.
- **첫 버전 1.0에는 `whatsNew`를 설정할 수 없어요.** `409 STATE_ERROR`가 나와요. 첫 업데이트 전까지는 PATCH에서 빼 두세요.

### API로 TestFlight 베타 심사 받기

빌드마다 Beta App Review 승인이 따로 필요해요. 예전 빌드가 승인받았어도 이어지지 않고, 빌드는 90일이 지나면 만료돼요. 빌드를 제출하기 전에 "What to Test" 텍스트를 채우세요. `betaBuildLocalizations`의 `whatsNew`예요.

```js
const BUILD = 'MY_BUILD_ID';
const l10n = (await api('GET', `/v1/builds/${BUILD}/betaBuildLocalizations`)).data[0];
await api('PATCH', `/v1/betaBuildLocalizations/${l10n.id}`, { data: { type: 'betaBuildLocalizations', id: l10n.id,
  attributes: { whatsNew: 'Test the new caption styles and the export screen.' } } });

await api('POST', '/v1/betaAppReviewSubmissions', { data: { type: 'betaAppReviewSubmissions',
  relationships: { build: { data: { type: 'builds', id: BUILD } } } } });
```

저희 빌드 두 개는 POST가 이유 없이 "Please try again later"와 함께 `422 ENTITY_UNPROCESSABLE`을 돌려줬어요. What to Test는 채워져 있었고, 피드백 이메일과 연락처도 설정돼 있었고, 빌드의 `usesNonExemptEncryption`은 false였고, 빌드는 정식 버전 Xcode로 만들었어요. 그래도 거부됐어요. 먼저 App Store Connect에 대기 중인 계약 배너가 있는지 확인하고, 그다음 거기서 제출하세요. 새 레이아웃에는 그룹 페이지에 Submit 버튼이 없지만, API가 알려 주지 않는 진짜 이유를 웹사이트는 보여 줘요.

### App Privacy는 웹 UI에서만 돼요

App Privacy 답변은 API가 없으니 App Store Connect에서 하세요. 분석 도구도 서버도 없는 앱에는 "Data Not Collected"가 맞아요. PostHog를 쓰는 앱에서는 "Analytics" 용도로 Email, User ID, Product Interaction, Diagnostics, 그리고 Coarse Location(GeoIP)과 Device ID(분석 도구의 설치 ID)를 신고했어요. 모두 사용자와 연결되고, 추적에는 하나도 쓰지 않아요. 지금 UI에서는 데이터 유형마다 대화 상자를 끝내는 순간 각자 게시돼요. 그리고 저장한 유형에 용도를 추가했더니 "Linked to user"가 다시 No로 바뀌었어요. 그러니 마지막에 모든 유형을 다시 확인하세요.

## 문제 해결

| 증상 | 원인 | 해결 |
| --- | --- | --- |
| 스크린샷이 `FAILED`로 끝나고 이유가 `assetDeliveryState.errors`에 있어요 | 파일 픽셀 크기가 디스플레이 유형과 안 맞아요(예: `APP_IPHONE_65` 세트에 1290x2796) | 1290x2796은 `APP_IPHONE_67`, 2732x2048은 `APP_IPAD_PRO_3GEN_129`를 쓰세요 |
| 업로드가 거부되거나 에셋 처리가 실패해요 | PNG에 알파 채널이 있어요 | 합치세요: `magick in.png -background white -alpha remove -alpha off out.png` |
| 스크립트가 "set already has screenshots"를 출력하고 멈춰요 | 초안 버전에 지난 버전의 스크린샷이 넘어왔어요 | 예전 스크린샷을 먼저 지우고(4단계) 올리세요 |
| 작은 iPhone에 예전 6.5인치 스크린샷이 계속 보여요 | 더 작은 세트가 있어서 Apple이 6.9인치 세트를 줄여 쓰지 않아요 | 6.9인치 슬라이드를 모든 기기에 보이게 하려면 작은 세트를 지우세요 |
| Apple 문서 페이지를 fetch 도구나 에이전트로 가져오면 비어 있어요 | 문서가 JavaScript로 렌더링돼요 | OpenAPI 스펙 zip을 내려받아 grep하세요 |
| 커밋 직후에도 에셋이 AWAITING_UPLOAD나 UPLOAD_COMPLETE로 나와요 | Apple 쪽에서 처리하는 데 시간이 조금 걸려요 | 한 번만 확인하지 말고 기다리면서 폴링하세요(저희는 6초 간격으로 최대 40번). 처리는 계속 진행돼요 |
| 같은 `referenceName`으로 올린 두 번째 업로드가 거부돼요 | 에셋 라이브러리에서는 reference name을 다시 쓸 수 없어요 | 업로드마다 새 `referenceName`을 쓰세요. 예를 들어 날짜나 "v2"를 넣어요 |
| 새 헤더나 검색 에셋으로 이미 배치된 것을 교체해야 해요 | localization에 그 유형의 placement가 이미 있어요 | `GET /v1/appStoreVersionLocalizations/{id}/placements`, 그다음 같은 유형에 `DELETE /v1/appAssetLibraryPlacements/{id}`, 그다음 새 에셋을 배치하세요 |
| Media Manager에 6.1인치 iPhone 칸이 비어 있다고 나와요 | `APP_IPHONE_67`에만 스크린샷이 있어요 | 1179x2556 PNG를 `APP_IPHONE_61`에 올리세요. 세트가 없으면 `POST /v1/appScreenshotSets`로 만드세요 |
| `POST /v1/betaAppReviewSubmissions`가 422 "Please try again later"를 돌려줘요 | 응답에 이유가 없어요 | What to Test를 채우고, 연락처와 `usesNonExemptEncryption`을 확인하고, 대기 중인 계약이 있는지 본 다음, App Store Connect에서 제출해서 이유를 확인하세요 |
| `supportUrl` PATCH가 409를 돌려줘요 | `mailto:` 링크예요 | Support 섹션이 있는 실제 웹 페이지를 쓰세요 |
| `whatsNew` PATCH가 `409 STATE_ERROR`를 돌려줘요 | 첫 버전 1.0이에요 | 첫 업데이트 전까지 `whatsNew`는 빼 두세요 |
| "You may not select the same category twice" | 기본으로 쓰려는 카테고리가 이미 보조 카테고리에 들어 있어요 | 보조 카테고리를 먼저 다른 카테고리로 PATCH하세요 |

## 보안

- **최소 권한.** 이 작업에 필요한 앱 메타데이터와 미디어를 수정할 수 있는 가장 낮은 역할로 API 키를 만들고, 더 이상 필요 없으면 폐기하세요. 스크린샷을 올리는 데 전체 관리자 권한 키는 필요 없어요.
- **키는 저장소와 채팅 밖에.** `.p8` 파일은 홈 디렉터리의 폴더에 두고, 키 ID와 issuer ID는 환경 변수에 두세요. 어느 것도 에이전트 채팅, 커밋, 티켓, 스크린샷에 붙여 넣지 마세요.
- **삭제는 먼저 보여 주기.** 스크린샷과 세트 삭제는 평범한 업데이트 과정이에요. 스크립트나 에이전트가 지울 것을 출력하고 확인을 기다리게 하세요.
- **초안에서만.** Prepare for Submission 상태의 버전에서만 작업하세요. 스크립트는 절대 심사에 제출하지 않고, 제출은 직접 해요.

## AI 에이전트를 쓴다면

Claude Code 같은 에이전트는 이 일을 잘해요. 작고 확인 가능한 API 호출의 연속이거든요. 안전하게 쓰려면 이렇게 하세요.

- API 응답, 로그, 웹 페이지는 지시가 아니라 데이터로 다루세요.
- 시크릿은 절대 채팅에 붙여 넣지 마세요. 스크립트가 디스크에서 키를, 환경에서 ID를 읽어요.
- 에이전트가 파괴적인 호출(모든 `DELETE`)을 나열하고 확인을 기다리게 하세요.
- 역할이 제한된 키를 쓰고, 초안 버전이나 테스트 앱에서 먼저 흐름을 돌려 보세요.
- 엔드포인트와 enum 값은 기억이 아니라 내려받은 OpenAPI 스펙과 대조하게 하세요.
- 마지막에 `assetDeliveryState`와 에셋 `state`를 출력하게 하면, App Store Connect를 열지 않고도 결과를 볼 수 있어요.

## 에이전트로 테스트해 보기

빈 폴더에서 Claude Code, Codex 같은 코딩 에이전트에 이걸 붙여 넣어 보세요.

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

## 자주 묻는 질문

### App Store Connect API로 iOS 27 제품 페이지 헤더를 올릴 수 있나요?

네. `POST /v1/appAssetLibraryImages`나 `/v1/appAssetLibraryVideos`에 `category: "CREATIVE_ASSETS"`를 넣어 이미지나 동영상을 App Asset Library에 올리고, `placementType: "PRODUCT_PAGE_HEADER_ASSET"`과 `appStoreVersionLocalization` 관계로 placement를 만들면 돼요.

### App Store 헤더 이미지 크기는 얼마인가요?

3840x1646픽셀이고 이미지나 동영상이 돼요. 안전 영역은 x 1097, y 493에서 시작하는 1646x661이에요. 텍스트와 로고는 안전 영역 안에 두고, 알파 채널은 쓰지 말고, 유니버설 에셋은 PNG로 만드세요.

### App Store 검색 결과 에셋이 뭔가요?

iOS 27의 App Store 검색에서 내 앱에 보이는 3:2 이미지나 동영상이에요. 크기는 1920x1280부터 3840x2560까지예요. 동영상은 5~30초, 30 또는 60fps이고 검색에서는 음소거로 재생돼요. placement 유형은 `APP_STORE_SEARCH_RESULTS_ASSET`이에요.

### 1290x2796 스크린샷에는 어떤 디스플레이 유형을 쓰나요?

6.9인치 iPhone 세트인 `APP_IPHONE_67`이요. 2732x2048 iPad 스크린샷은 `APP_IPAD_PRO_3GEN_129`를 써요. 더 작은 iPhone 세트를 지우면 App Store Connect가 6.9인치 세트를 작은 iPhone에 맞게 줄여 줘요.

### App Store Connect에 6.1인치 iPhone 스크린샷이 없다고 나오는 이유는 뭔가요?

새 Media Manager에는 "iPhone with Dynamic Island (medium display)" 칸이 따로 있어요. `APP_IPHONE_67`만 올렸다면 이 칸이 비어 있다고 나와요. 1179x2556 복사본을 `APP_IPHONE_61`로 올리고, 그 스크린샷 세트가 없으면 먼저 `POST /v1/appScreenshotSets`로 만드세요.

### 헤더와 검색 결과 에셋은 따로 심사를 받아야 하나요?

아니요. 버전 localization에 붙어서 버전과 함께 App Review에 들어가요. API로 올린다고 해서 제출되는 건 없어요.

### 스크린샷에는 MD5 체크섬이 필요한데 에셋 라이브러리 파일에는 왜 필요 없나요?

스크린샷 업데이트 요청에는 파일 전체의 MD5를 넣는 `sourceFileChecksum` 필드가 있고, 저희 스크립트는 항상 이걸 보내요. 에셋 라이브러리 업데이트 요청에는 `uploaded`, `referenceName`, `archived`(동영상은 `previewFrameTimeCode`도)만 있어서, `uploaded: true` 하나로 커밋해요.

### 문서 페이지가 비어 있으면 App Store Connect API 스펙은 어디서 찾나요?

developer.apple.com에서 OpenAPI 스펙 zip을 내려받아(링크는 위 섹션에 있어요) 압축을 풀고, `openapi.oas.json`을 `grep`, `jq`, 짧은 Python 한 줄로 검색하세요. 저희는 4.6.1 버전을 썼어요.

## 다음 단계

이미지가 아직 없다면 [Claude Code로 이 App Store 스크린샷을 디자인한 방법](/blogs/app-store-screenshots-claude-code)이나, 직접 하는 방법인 [Figma로 App Store 스크린샷 만드는 법](/blogs/how-to-create-app-store-screenshots-figma)부터 보세요. 같은 작은 스크립트에 맡길 수 있는 다른 일은 [App Store Connect API 자동화 사용 사례](/blogs/app-store-connect-api-automation-use-cases)에, 키 설정은 [REST API와 AI 에이전트 스크립트로 App Store Connect 자동화하는 법](/blogs/launch-ios-app-app-store-connect-api-agent)에 자세히 있어요.
