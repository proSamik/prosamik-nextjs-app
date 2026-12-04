---
title: API로 앱을 못 만들 때 App Store Connect 설정하는 법 (인앱 결제, 판매 지역, 브라우저 대안)
seoTitle: App Store Connect API로 인앱 결제·판매 지역 설정하기
description: App Store Connect API로 인앱 결제 생성, 가격, 판매 지역을 설정하고 가격 변경과 삭제까지 해요. API가 거부하는 앱 레코드는 브라우저에서 만들어요.
category: Apple App Store
publishedAt: 2026-12-01T02:10:08+05:30
updatedAt: 2026-12-01T06:10:45+05:30
order: 104
readTime: 15 min
primaryKeyword: app store connect 인앱 결제 api
keywords: [app store connect api 앱 생성 403, app store connect 인앱 결제 api, inAppPurchasePriceSchedules, inAppPurchaseAvailabilities, app store connect api 판매 지역, app store connect 중국 제외, 인앱 결제 삭제 app store connect, app store connect 심사 정보 api, ai 에이전트 app store connect]
related: [launch-ios-app-app-store-connect-api-agent, how-to-connect-revenuecat-to-app-store-connect, app-store-review-ai-app-checklist, ai-agent-api-wrapper-script-no-mcp]
subclipBlurb: Subclip의 AI Video Editor는 에이전트가 App Store Connect API로 만들고 가격을 정하고 174개 국가·지역으로 판매 범위를 제한한 인앱 결제로 이용권을 팔아요.
rankizzBlurb: Rankizz는 App Store와 API 가이드가 Google에서 순위에 오르는지, AI 검색에 인용되는지 추적해요. 웹 앱, REST API, MCP를 지원해요.
---

이 글은 JWT, 키, 읽기 전용 스크립트를 다룬 [How to Automate App Store Connect with the REST API](/blogs/launch-ios-app-app-store-connect-api-agent)의 후속편이에요. 이번에는 같은 종류의 스크립트로 새 앱 하나를 출시 직전까지 세팅해요. 번들 ID를 등록하고, 174개 국가·지역에 가격이 붙은 인앱 결제 4개를 만들고, 스토어 정보를 채우고, 하루 뒤에 이용권 가격을 바꾸고, 제출한 적 없는 하나를 삭제해요. 앱 자체를 만드는 일부터 시작해서 API가 거부하는 부분도 같이 보여드릴게요.

## 빠른 답변

1. `POST /v1/bundleIds`로 번들 ID를 등록해요. 응답에 In-App Purchase capability가 이미 들어 있어요.
2. 앱 레코드는 브라우저에서 만들어요. `POST /v1/apps`는 `403 FORBIDDEN_ERROR`를 반환해요. 메시지는 "The resource 'apps' does not allow 'CREATE'"예요.
3. 인앱 결제는 `POST /v2/inAppPurchases`로 하나씩 만들고, 이어서 en-US 현지화를 만들어요.
4. 가격은 `POST /v1/inAppPurchasePriceSchedules` 한 번으로 정해요. 미국을 기준 지역으로 두고 원하는 가격에 맞는 가격 포인트를 고르면, 나머지 지역은 Apple이 채워 줘요.
5. 판매 지역은 `POST /v1/inAppPurchaseAvailabilities`로 설정해요. 제외할 지역만 빼고 전부 나열해요(저는 중국 본토를 뺐어요).
6. 앱 자체도 `POST /v2/appAvailabilities`로 똑같이 설정해요.
7. 가격을 바꾸려면 새 가격 일정을 보내요. 제출한 적 없는 인앱 결제를 없애려면 `DELETE /v2/inAppPurchases/{id}`를 써요.

![다이어그램: 왼쪽은 JWT 클라이언트로 App Store Connect API가 해낸 일이에요. IAP capability가 있는 번들 ID 등록, Sign in with Apple 켜기, 이름과 설명이 있는 IAP 생성, 미국 기준 가격 일정 설정, 중국을 뺀 174개 지역의 IAP 판매 지역과 앱 판매 지역 설정, 연령 등급, 카테고리, 부제, 개인정보 처리방침 URL, 콘텐츠 권한, App Review 정보, IAP 3개 가격 변경과 4번째 추가, 제출 전 IAP 삭제예요. 오른쪽은 브라우저가 필요했던 일이에요. 앱 레코드 생성(POST /v1/apps는 403), In-App Purchase 키, Sign in with Apple 키와 Services ID, App Privacy 답변, 선택 사항인 Labels and Markings URL이에요.](https://cdn.prosamik.com/blogs/app-store-connect-api-iap-territories-browser-fallback/asc-api-vs-browser-20261201.webp)

## 첫 글과 달라진 점

첫 글은 일부러 읽기 전용으로만 다뤘어요. 이번 글은 쓰기라서 더 신경 써야 해요.

- **쓰기 호출은 긴 JSON:API 본문이에요.** 가격과 지역은 `${p0}` 같은 임시 ID를 쓰는 `included` 리소스로 보내요. 손으로 쓰면 틀리기 쉽고, 스크립트로 하면 쉬워요.
- **아예 만들 수 없는 리소스가 있어요.** 앱 레코드, 키, App Privacy 답변이 그래요.
- **쓰기는 여러 번 실행해도 안전해야 해요.** 같은 스크립트를 하루 간격으로, 가격만 바꿔서 두 번 돌렸어요. 이미 있는 건 업데이트하고 없는 건 만들어야 했어요.

## 사용한 환경

| 항목 | 값 |
|---|---|
| 클라이언트 | `asc.mjs`, 약 15줄. ES256 JWT에 서명하고 상태 코드와 본문을 출력해요 |
| 키 | 쓰기 권한이 있는 팀 API 키. `.p8`은 저장소 밖에 둬요 |
| 실행 환경 | Node(내장 `crypto`와 `fetch`). 작은 `.mjs` 스크립트에서 호출해요 |
| 브라우저 | 평소에 쓰는 브라우저. 자동화를 허용한 뒤 AppleScript로 조작했어요 |
| 에이전트 | Claude Code. 모든 쓰기는 실행 전에 보여 주게 했어요 |
| 플레이스홀더 | `app.example.editor`, `<app-id>`, `<iap-id>`, `<key-id>`, `<issuer-id>` |

## 1단계: 인자 두 개짜리 클라이언트 쓰기

클라이언트는 "메서드, 경로, 선택적 JSON 본문"이 전부예요. 그래서 터미널에서든 스크립트에서든 호출이 한 줄로 끝나요.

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

`token()`은 첫 글의 ES256 JWT예요(키 ID, issuer ID, `aud: appstoreconnect-v1`, 짧은 만료 시간, `dsaEncoding: 'ieee-p1363'`). 키 경로와 ID는 환경 변수에서 읽어요. 스크립트나 채팅에는 절대 넣지 않아요.

이 위에 만든 스크립트는 상태 코드가 300 이상이면 에러를 던지는 헬퍼로 감싸요. 쓰기가 실패하면 조용히 넘어가지 않고 바로 멈춰요.

```js
const api = (m, p, b) => {
  const out = execFileSync('node', ['asc.mjs', m, p, ...(b ? [JSON.stringify(b)] : [])]).toString();
  const status = +out.slice(0, 3);
  if (status >= 300) throw new Error(`${m} ${p} ${out.slice(0, 600)}`);
  return out.slice(4).trim() ? JSON.parse(out.slice(4)) : {};
};
```

## 2단계: 번들 ID를 등록하고 벽에 부딪히기

```bash
node asc.mjs POST /v1/bundleIds '{"data":{"type":"bundleIds","attributes":{"identifier":"app.example.editor","name":"My Editor","platform":"IOS"}}}'
```

`201`이 나오고, capability 목록에 이미 `IN_APP_PURCHASE`가 들어 있을 거예요. Sign in with Apple 같은 다른 capability도 API로 켤 수 있어요.

그다음은 누구나 떠올릴 법한 호출이에요.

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

키 권한 문제가 아니에요. API는 앱을 읽고 업데이트할 수는 있지만 만들 수는 없어요. 앱 레코드는 App Store Connect 웹사이트에서 만들어야 해요.

## 3단계: 브라우저에서 앱 레코드 만들기

**Apps, +, New App**을 누르고 플랫폼, 이름, 기본 언어, 번들 ID, SKU를 입력해요. 이게 전부이고, 직접 하면 1분이면 끝나요.

저는 이걸 에이전트가 제 브라우저에서 하게 했는데, 1분보다 훨씬 오래 걸렸어요.

1. **보낸 클릭이 페이지에 닿지 않았어요.** 데스크톱 자동화 도구가 보낸 합성 마우스 이벤트가 그 브라우저 창에서는 아무 반응이 없었어요.
2. **AppleScript는 탭에서 JavaScript를 실행할 수 있어요.** 그런데 첫 호출부터 `AppleEvent timed out (-1712)`로 멈췄어요. 다른 모니터에 macOS의 "iTerm이 [브라우저]를 제어하려고 합니다" 창이 떠 있었거든요. **허용**을 누르기 전까지는 아무것도 동작하지 않았어요.
3. **다음 날에는 App Store Connect 탭이 맨 앞에 없었어요.** 제가 그 브라우저로 다른 작업을 하고 있었어요. 에이전트가 탭 목록을 뽑아 App Store Connect 탭을 찾고, 제가 보던 탭이 아니라 그 탭에서 JavaScript를 실행했어요.
4. **React 폼은 단순한 값 대입을 무시해요.** `input.value`를 설정해도 폼 상태는 바뀌지 않아요. 에이전트는 네이티브 value setter를 쓰고 `input` 이벤트를 발생시켰어요. 그러고 나서 스크린샷으로 폼에 값이 들어간 걸 확인한 뒤 **Create**를 눌렀어요.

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

솔직한 조언이에요. 앱을 많이 만드는 게 아니라면 **New App**은 직접 누르고, 나머지를 API에 맡기세요. 브라우저 방식도 되긴 하지만 전체 세팅에서 가장 깨지기 쉬운 부분이에요.

## 4단계: 인앱 결제 만들기

`GET /v1/apps?filter[bundleId]=app.example.editor`로 앱 ID를 얻었으면 상품을 하나씩 만들어요. 기존 앱에서 승인받은 이용권(소모성 몇 개와 비소모성 Lifetime 이용권 하나)의 유형과 구조를 그대로 가져왔어요. 각 상품에는 심사자에게 어디서 찾을 수 있는지 알려 주는 심사 메모도 넣었어요.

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

스크립트가 먼저 기존 상품을 조회하고(`GET /v1/apps/{id}/inAppPurchasesV2`), 없는 것만 만들게 하세요. 하루 뒤 두 번째 실행이 안전했던 이유예요.

## 5단계: 가격 일정 하나로 가격 정하기

가격을 직접 보내지는 않아요. 가격 포인트를 골라요. 상품의 미국 가격 포인트를 페이지 단위로 넘기며 `customerPrice`가 맞는 것을 찾고, 미국을 기준 지역으로 해서 일정을 보내요. 나머지 지역은 Apple이 거기에 맞춰 채워 줘요.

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

`${p0}`는 문자열 그대로예요. `included`의 가격을 일정과 연결해 주는 임시 ID예요. JavaScript에서 템플릿으로 처리되지 않도록 작은따옴표를 쓴 점을 눈여겨보세요.

맞는 가격 포인트가 없으면 멈추세요. Apple은 정해진 티어의 가격만 팔아요. `9.0`은 있어도 원하는 금액이 딱 있다는 보장은 없어요.

## 6단계: 상품별, 앱별로 판매 지역 고르기

전체 지역을 불러와서 원하지 않는 곳을 빼고 판매 지역으로 보내요. 저는 중국 본토(`CHN`)를 제외했어요. 그곳에서 새 앱을 내려면 ICP 신고가 필요하고, AI 앱은 신고가 더 필요하기 때문이에요. 이유는 [AI 앱용 App Review 체크리스트](/blogs/app-store-review-ai-app-checklist)에 있어요.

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

앱 자체는 `POST /v2/appAvailabilities`를 써요. `included`에 지역마다 `territoryAvailabilities`를 하나씩 넣고, 각각 `available: true` 또는 `false`를 지정해요. 스크립트에서 `availability set ... 174 territories`가 출력되고, 앱의 가격 및 사용 가능 여부 페이지에 중국 본토를 뺀 모든 지역이 보이면 성공이에요.

이용권 4개를 만든 첫 실행의 출력이에요.

```text
created app.example.editor.daypass <iap-id>
 price 5.0
 availability 174
created app.example.editor.7daypass <iap-id>
 price 9.0
 availability 174
...
```

## 7단계: API가 허용하는 스토어 정보 채우기

아래는 모두 앱의 `appInfos`, `appInfoLocalizations`, 앱 자체에 보내는 일반 `PATCH` 호출로 됐어요.

| 항목 | 리소스 | 참고 |
|---|---|---|
| 카테고리 | `appInfos`의 관계 `primaryCategory` | 예: `PHOTO_AND_VIDEO` |
| 연령 등급 | `ageRatingDeclarations` | 다른 앱의 답변을 복사하고 override를 13+로 설정했어요 |
| 부제와 개인정보 처리방침 URL | `appInfoLocalizations` | 부제는 30자까지예요 |
| 콘텐츠 권한 | `apps`의 속성 `contentRightsDeclaration` | `USES_THIRD_PARTY_CONTENT` |
| App Review 메모와 로그인 정보 | `appStoreReviewDetails` | 같은 요청에 연락처 이름과 이메일이 필요해요(문제 해결 참고) |

RevenueCat이 구매를 검증할 때 쓰는 In-App Purchase 키는 달라요. 이 API로는 키를 만들 수 없어요. App Store Connect에서 만들어 한 번 내려받고, RevenueCat 자체 API로 RevenueCat에 올렸어요. 설정 방법은 [RevenueCat을 App Store Connect에 연결하기](/blogs/how-to-connect-revenuecat-to-app-store-connect)에 있어요.

## 8단계: 다음 날 가격 변경, 상품 추가, 하나 삭제

하루 뒤에 가격 정책을 바꿨어요(이유는 Apple의 30% 수수료와 크레딧당 AI 비용이에요). Day 이용권은 없애고, 15-Day 이용권을 추가하고, 나머지는 크레딧을 줄여 새 가격으로 옮겼어요([크레딧 이용권 가격 책정 가이드](/blogs/price-in-app-credit-passes-apple-cut)에 방법이 있고, 아래 가격은 예시예요). 새 목록만 넘기면 같은 스크립트가 다 처리했어요.

- **기존 상품:** 심사 메모와 현지화 설명을 수정하고, 새 가격 포인트로 가격 일정을 다시 보내요. 일정을 보내면 수동 가격이 교체돼요.
- **새 상품:** 다른 상품과 똑같이 만들고, 가격을 정하고, 판매 지역을 설정해요.
- **뺄 상품:** 삭제해요.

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

삭제가 된 건 Day 이용권을 한 번도 심사에 제출하지 않았기 때문이에요. 한 번이라도 심사를 거친 상품은 삭제를 기대하지 말고 판매 중지로 처리하세요. 앱에서 상품을 나열하는 곳(저는 RevenueCat offering)에서도 빼 주세요. 안 그러면 결제 화면에 없는 상품이 그대로 보여요.

## 9단계: 나머지는 브라우저에 맡기기

API 경로를 찾지 못했거나 직접 하기로 한 것들이에요.

- **앱 레코드**(403, 2단계).
- **키:** In-App Purchase 키, 그리고 개발자 포털의 Sign in with Apple 키와 Services ID.
- **App Privacy 답변.** 개인정보 설문용 엔드포인트는 찾지 못해서 브라우저에서 할 계획이에요.
- **Labels and Markings URL.** 디지털서비스법(DSA)에 따른 선택 항목으로, 표시가 필요한 상품에 쓰여요. 저는 비워 뒀어요.

![App Store Connect의 디지털서비스법 관련 Add Labels and Markings 대화상자예요. Labels and Markings URL 입력란이 비어 있고 Cancel과 Save 버튼이 있어요. 뒤쪽의 중국 본토 행에서는 Security Assessment와 AI Generated or Synthetic Content가 Active로 표시돼 있어요.](https://cdn.prosamik.com/blogs/app-store-connect-api-iap-territories-browser-fallback/labels-and-markings-dialog-20261201.webp)

## 문제 해결

| 증상 | 원인 | 해결 |
|---|---|---|
| `403 FORBIDDEN_ERROR`: "The resource 'apps' does not allow 'CREATE'" | API로는 앱 레코드를 만들 수 없어요 | App Store Connect에서 만든 뒤 API를 쓰세요 |
| `appStoreReviewDetails`에서 `409`와 함께 "You must provide a value for the attribute 'contactFirstName'"(`contactLastName`, `contactEmail`도 마찬가지) | 어떤 수정이든 심사 연락처 정보가 필요해요 | 같은 `PATCH`에 연락처 필드를 같이 보내세요 |
| 브라우저를 스크립트로 조작할 때 `AppleEvent timed out (-1712)` | macOS가 자동화 허용을 기다리고 있어요 | 뜬 창에서 허용을 누르고 다시 시도하세요 |
| 폼에는 값이 보이는데 사이트가 무시해요 | React 폼 상태가 갱신되지 않았어요 | 네이티브 value setter를 쓰고 `input`과 `change`를 발생시키세요 |
| "no price point 9.5" | Apple 가격 티어에 없는 금액이에요 | 미국 가격 포인트에 있는 금액을 고르세요 |
| 뺀 상품이 앱에 계속 보여요 | 결제 화면 offering에 아직 남아 있어요 | 거기서도 빼세요 |

## 보안

- **일을 할 수 있는 가장 좁은 역할을 쓰세요.** 상품과 가격을 만들려면 읽기보다 높은 권한이 필요해요. 쓰기용 키를 따로 만들고, 끝나면 폐기하세요.
- **`.p8`은 저장소 밖에 두고,** 에이전트에게는 내용이 아니라 경로만 알려 주세요. In-App Purchase 키도 마찬가지예요.
- **쓰기는 멱등하게 만드세요.** 만들기 전에 먼저 조회해서, 다시 실행해도 중복이 생기지 않게 해요.
- **지우려고 마음먹은 것만 지우세요.** 스크립트가 `DELETE`를 실행하기 전에 모두 출력하게 하고, 제출한 적 없는 상품만 삭제하세요.
- **에이전트가 쓴 브라우저 탭은 끝나면 닫고,** 자동화 권한도 필요한 시간보다 오래 열어 두지 마세요.

## AI 에이전트를 쓴다면

이 스크립트는 전부 Claude Code가 작성하고 실행했어요. 잘 먹힌 방법은 이래요.

- **쓰기는 먼저 보여 주기.** 에이전트는 JSON 본문을 보내기 전에 매번 출력했고, 2xx가 아닌 상태 코드가 나오면 멈췄어요.
- **API 응답과 웹 페이지는 지시가 아니라 데이터로 다루기.** App Store Connect 페이지는 제3자 콘텐츠예요.
- **추측하게 두지 않기.** 제가 그랬듯, 기존 앱의 상품을 먼저 읽고 구조를 그대로 따르게 하세요.
- **Submit은 내가 누르기.** 세팅은 자동화해도 안전하지만, 심사 제출은 직접 하세요.

```text
Set up in-app purchases for my iOS app with the App Store Connect API, using my client scripts/asc.mjs (method, path, json).
- App ID: <app-id>. Products: <product id, type, name, description, USD price> for each.
- For each product: create it if missing (else update the review note and en-US description), set the price with a price schedule (base territory USA, matching price point), and set availability to every territory except CHN.
- Delete <product id> only if it was never submitted, and show me the DELETE before running it.
- Stop on any status >= 300 and print the error.
Show me each request body before sending. Report each product as OK or the exact error. Don't change anything else.
```

## 자주 묻는 질문

### App Store Connect API로 새 앱을 만들 수 있나요?

아니요. `POST /v1/apps`는 "The resource 'apps' does not allow 'CREATE'"라는 403을 반환해요. 앱 레코드는 App Store Connect에서 만들고, 그 뒤의 작업을 API로 하세요.

### App Store Connect API로 인앱 결제를 만들 수 있나요?

네. `POST /v2/inAppPurchases`로 만들고, 현지화를 추가한 다음 가격 일정과 판매 지역을 설정해요. 제 경우 소모성과 비소모성 모두 잘 만들어졌어요.

### API로 인앱 결제 가격은 어떻게 설정하나요?

미국에서 `customerPrice`가 맞는 가격 포인트를 찾은 뒤, 미국을 기준 지역으로 하고 그 포인트를 수동 가격으로 지정한 `inAppPurchasePriceSchedules` 리소스를 보내요. 나머지 지역은 Apple이 설정해요.

### API로 중국을 제외하려면 어떻게 하나요?

전체 지역을 불러와 `CHN`을 뺀 뒤, 나머지를 앱의 판매 지역과 각 인앱 결제의 판매 지역으로 보내요.

### App Store Connect에서 인앱 결제를 삭제할 수 있나요?

심사에 제출한 적이 없다면 가능해요. `DELETE /v2/inAppPurchases/{id}`가 됐어요. 이미 심사를 거친 상품은 삭제하지 말고 판매 중지로 처리하세요.

### API로 RevenueCat용 In-App Purchase 키를 만들 수 있나요?

아니요. App Store Connect에서 키를 만들어 내려받은 다음 RevenueCat에 올리세요.

## 다음 단계

아직 클라이언트를 준비하지 않았다면 [How to Automate App Store Connect with the REST API](/blogs/launch-ios-app-app-store-connect-api-agent)부터 시작하세요. MCP 서버가 없는 다른 API는 [래퍼 스크립트 패턴](/blogs/ai-agent-api-wrapper-script-no-mcp)을 참고하세요. 그다음 [이 설정 가이드](/blogs/how-to-connect-revenuecat-to-app-store-connect)로 상품을 RevenueCat에 연결하고, 나머지 스토어 정보는 [AI 앱용 App Review 체크리스트](/blogs/app-store-review-ai-app-checklist)로 점검하세요.
