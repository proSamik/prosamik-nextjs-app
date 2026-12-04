---
title: RevenueCat 가상 화폐로 iOS 앱 두 개와 웹이 크레딧 잔액 하나를 같이 쓰는 방법
seoTitle: RevenueCat 가상 화폐로 iOS 앱 간 크레딧 공유하기
description: RevenueCat 가상 화폐로 iOS 앱 두 개와 웹사이트가 크레딧 잔액 하나를 같이 쓰는 방법이에요. 프로젝트 하나, 앱별 지급량, 웹훅 매핑, rc CLI 오류 해결까지 정리했어요.
category: Apple App Store
publishedAt: 2026-12-01T02:12:45+05:30
updatedAt: 2026-12-01T03:20:33+05:30
order: 94
readTime: 15 min
primaryKeyword: revenuecat 가상 화폐
keywords: [revenuecat 가상 화폐, revenuecat cli, 앱 간 크레딧 공유, revenuecat 앱 여러 개 프로젝트 하나, revenuecat 웹훅 크레딧, virtual_currency_transaction 웹훅, revenuecat 상품 지급, revenuecat test store]
related: [price-in-app-credit-passes-apple-cut, revenuecat-mcp-server-setup-paywalls-swiftui, revenuecat-tutorial-for-ios-dashboard-setup, build-video-editor-app-iphone-swiftui]
subclipBlurb: Subclip의 AI Video Editor와 Viral Captions는 이 방식으로 RevenueCat 프로젝트 하나를 같이 써요. 어느 iPhone 앱에서 사든 웹사이트에서 사든 크레딧은 같은 Subclip 계정에 들어가요.
rankizzBlurb: Rankizz는 이런 개발자 가이드가 검색에서 어떤 순위인지, AI 검색에 얼마나 인용되는지를 웹 앱, REST API, MCP로 추적해요.
---

이 가이드를 따라 하면 iPhone 앱 두 개와 웹사이트가 계정 하나의 잔액에 크레딧을 팔게 돼요. 앱 A에서 산 패스, 앱 B에서 산 패스, 웹에서 산 플랜이 모두 같은 크레딧에 더해지고, 사용자는 로그인만 하면 어디서든 쓸 수 있어요. 같은 종류의 패스라도 앱마다 지급량은 다르게 줄 수 있어요.

계정 시스템 하나에 앱이 여러 개 있고, RevenueCat으로 소비성 패스나 크레딧 팩을 파는 개발자를 위한 글이에요. RevenueCat 프로젝트, App Store Connect의 상품, 사용자 계정과 웹훅 엔드포인트가 있는 서버, 그리고 가능하면 `rc` CLI가 필요해요. Subclip의 AI Video Editor와 Viral Captions가 바로 이 구성이에요.

![다이어그램: iPhone 앱 A와 iPhone 앱 B가 구매를 하나의 RevenueCat 프로젝트로 보내요. 프로젝트에는 App Store 앱 두 개와 Test Store, 상품, 패키지, 오퍼링, premium 엔타이틀먼트, 가상 화폐 WEEK_CREDITS, HALF_CREDITS, MONTH_CREDITS, LIFE_CREDITS와 상품별 지급량(100 단위 = 1 크레딧)이 있어요. RevenueCat이 서버의 웹훅을 호출하면, 서버는 Authorization 헤더를 확인하고 인앱 구매에서 온 VIRTUAL_CURRENCY_TRANSACTION 이벤트를 처리해요. 상품과 화폐 매핑이 일치해야 하고, 패스 기간을 기록한 뒤 이벤트 ID당 한 번만 크레딧을 하나의 계정 잔액에 지급해요. 웹사이트의 자체 결제도 같은 계정에 기록하고, 앱은 GET /billing/access에서 잔액을 읽어요.](https://cdn.prosamik.com/blogs/revenuecat-virtual-currency-shared-credits/shared-credits-architecture-20261201b.webp)

## 앱 두 개에 프로젝트 하나를 쓰는 이유

두 번째 iPhone 앱을 추가했을 때, 제 에이전트는 기존 RevenueCat 프로젝트에 첫 번째 앱 옆으로 그 앱을 넣었어요. 나중에 이걸 알아채고 왜 새 프로젝트를 만들지 않았는지, 만들어야 하는지 물어봤어요. 돌아온 답이 설득력 있어서 하나만 쓰기로 했어요.

- **크레딧 잔액이 하나예요.** 어느 앱에서 사든 사용자의 계정 하나에 들어가고, 어느 앱에 로그인해도 쓸 수 있어요.
- **다시 만들 게 없어요.** 구매를 크레딧으로 바꾸는 웹훅이 이미 두 앱을 모두 처리하고, 엔타이틀먼트와 오퍼링, 고객 목록도 마찬가지예요.
- **대시보드가 하나예요.** 두 앱의 매출을 한곳에서 보고, 앱별로 필터링도 할 수 있어요.
- **관리할 게 줄어요.** 상품, 지급량, 웹훅 설정을 바꾸는 곳이 한 군데예요.

프로젝트가 둘이면 상품, 엔타이틀먼트, 오퍼링을 전부 복사하고, 웹훅을 하나 더 추가하고, 서버가 그걸 받도록 바꿔야 해요. 그게 배포되기 전까지는 새 앱의 구매가 크레딧이 되지 않아요. 앱마다 계정이나 결제가 따로라면 프로젝트를 나누는 게 맞아요. 제 앱은 그렇지 않아요.

바꾸고 싶은 건 이름뿐이에요. 프로젝트 이름이 아직 첫 번째 앱 이름이었거든요.

## 빠른 답

1. 계정을 공유하는 모든 앱을 **RevenueCat 프로젝트 하나**에 넣고, 모든 앱에서 RevenueCat app user ID로 내 계정 ID를 써요.
2. **패스 기간마다 가상 화폐를 하나씩** 만들어요(예: 7일, 15일, 30일, 평생). 소수 단위 비용도 다룰 수 있게 수량은 100분의 1 단위로 저장해요(100 단위 = 1 크레딧).
3. 각 화폐에 **상품 지급(product grants)**을 만들어요. 같은 양을 줄 상품 그룹마다 지급 항목 하나예요. 두 앱이 같은 화폐 안에서 "7일 패스"를 서로 다른 크레딧 양으로 팔 수 있어요.
4. 프로젝트의 **웹훅**을 서버로 연결해요. 인앱 구매에서 온 `VIRTUAL_CURRENCY_TRANSACTION` 이벤트를 처리하고, 상품과 화폐 매핑을 확인하고, 이벤트 ID당 한 번만 크레딧을 지급해요.
5. 출시 전에 **새 상품 ID를 전부 서버 매핑에 추가**해요. 매핑에 없는 상품은 구매해도 아무 일도 일어나지 않아요.
6. 디버그 빌드에서는 RevenueCat의 **Test Store**로 테스트하고, 진짜 App Store 샌드박스를 강제하는 실행 인자도 남겨 둬요.

## 실행 환경

| 항목 | 값 |
|---|---|
| 앱 | iPhone 앱 두 개(SwiftUI)와 Test Store 앱, 모두 RevenueCat 프로젝트 하나 안에 있어요 |
| 패스 종류 | 소비성 7일, 15일, 30일, 비소비성 평생 |
| 크레딧 | 가상 화폐 `WEEK_CREDITS`, `HALF_CREDITS`, `MONTH_CREDITS`, `LIFE_CREDITS`(폐기한 1일 패스 화폐도 있어요) |
| 서버 | Next.js, Better Auth, Postgres, RevenueCat 웹훅 라우트 |
| 도구 | `rc` CLI(RevenueCat의 명령줄 도구)를 Claude Code로 실행 |
| 자리 표시자 | `<project-id>`, `prod_<id>`, `pkg_<id>`, `app.example.editor` |

## 1단계: 모든 앱에서 같은 app user ID 쓰기

모든 앱에서 RevenueCat을 익명 ID가 아니라 내 계정 ID로 설정해요. 그러면 어느 앱에서 구매하든 구매가 계정에 귀속돼요.

```swift
// After sign-in. The public SDK key is the only key in the app.
Purchases.configure(withAPIKey: publicSDKKey, appUserID: account.id)
Purchases.shared.attribution.setAttributes(["app": "editor-ios"])
```

첫 구매 뒤에 RevenueCat에서 내 계정 ID로 된 고객이 보여야 해요. `$RCAnonymousID:...`가 보인다면 로그인 전에 구매가 일어난 거예요. 제 서버는 익명 ID를 무시하니까, 페이월을 보여 주기 전에 로그인을 필수로 하세요.

## 2단계: 패스 기간마다 화폐 하나 만들기

가상 화폐는 RevenueCat이 고객별로 들고 있는 잔액이고, **product grants**로 채워져요. "상품 X를 사면 N 단위를 더한다"는 규칙이에요. 저는 패스 기간마다 화폐를 하나씩 만들었어요. 서버가 화폐 코드를 보고 패스가 얼마나 지속되는지 알기 때문이에요.

```ts
const PASS_DURATION_MS = {
  WEEK_CREDITS: 7 * DAY,
  HALF_CREDITS: 15 * DAY,
  MONTH_CREDITS: 30 * DAY,
}; // LIFE_CREDITS never expires
```

15일 패스를 추가할 때는 새 화폐가 필요했고, CLI의 raw API 명령으로 만들었어요.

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

화폐가 JSON으로 돌아오고 `"state":"active"`가 보여야 해요. `18000` 단위는 180 크레딧이에요.

## 3단계: 지급 항목을 나눠서 앱마다 다른 양 주기

[패스 가격을 다시 정한](/blogs/price-in-app-credit-passes-apple-cut) 뒤에, 새 앱의 7일 패스는 90 크레딧을 주고 이전 앱은 여전히 250 크레딧을 줘요(예시 금액이고 실제 숫자는 아니에요). 둘 다 "7일 패스 크레딧"이라서 `WEEK_CREDITS`에 그대로 두고 지급 항목을 둘로 나눠요.

![다이어그램(금액은 예시): 화폐 네 개와 각각의 상품 지급. WEEK_CREDITS는 앱 A의 7일 상품과 테스트 상품이 25000 단위(250 크레딧), 앱 B의 7일 상품이 9000(90 크레딧)이에요. 15일 패스용으로 새로 만든 HALF_CREDITS는 앱 B의 15일 상품과 테스트 상품이 18000(180 크레딧)이에요. MONTH_CREDITS는 앱 A의 30일 상품과 테스트 상품이 25000(250 크레딧), 앱 B의 30일 상품이 27000(270 크레딧)이에요. LIFE_CREDITS는 두 앱의 평생 상품과 테스트 상품이 120000(1,200 크레딧)이에요. 화폐 코드는 서버에 패스가 얼마나 지속되는지 알려 주고, 지급 항목은 RevenueCat에 크레딧을 얼마나 줄지 알려 줘요. 새 패스 기간에는 새 화폐를 만들고, 앱마다 양이 다르면 같은 화폐 안에 지급 항목을 새로 추가해요.](https://cdn.prosamik.com/blogs/revenuecat-virtual-currency-shared-credits/product-grants-per-app-20261201b.webp)

```bash
rc api POST /projects/<project-id>/virtual_currencies/WEEK_CREDITS --body '{
  "product_grants": [
    { "product_ids": ["prod_<appA-7day>", "prod_<test-7day>"], "amount": 25000, "expire_at_cycle_end": false },
    { "product_ids": ["prod_<appB-7day>"], "amount": 9000, "expire_at_cycle_end": false }
  ]
}'
```

**업데이트하면 지급 목록 전체가 교체돼요.** 먼저 현재 지급 항목을 읽고(`rc api GET /projects/<project-id>/virtual_currencies`), 바꿀 내용을 더해서 전부 다시 보내세요. 새 지급 항목만 보내면 다른 앱의 상품이 크레딧을 주지 않게 돼요.

제가 정리한 규칙은 이래요. 새 패스 **기간**이면 새 화폐를 만들고, 앱마다 **양**이 다르면 같은 화폐 안에 지급 항목을 추가해요.

## 4단계: 상품, 패키지, 엔타이틀먼트 연결하기

각 상품은 앱이 보여 주는 오퍼링의 패키지에 들어가야 하고, 엔타이틀먼트에도 연결돼야 해요. `rc`로는 명령 몇 개면 돼요.

```bash
P=<project-id>
rc products create --project-id $P --store-id app.example.editor.15daypass \
  --type consumable --app-id <app-B-id> --display-name "15-Day Pass" --json --no-input
rc packages create <offering-id> --project-id $P --lookup-key '$rc_custom_15_day_pass' \
  --display-name "15-Day Pass" --json --no-input
rc packages attach <package-id> prod_<editor-15day> prod_<test-15day> --project-id $P --json --no-input
rc entitlements attach <entitlement-id> prod_<editor-15day> prod_<test-15day> --project-id $P --json --no-input
```

다른 앱이 쓰는 패키지를 지우지 않고 앱 하나에서만 상품을 빼려면 detach해요. `rc packages detach <package-id> prod_<old-day-pass> --project-id $P`예요. 이렇게 해서 새 앱은 1일 패스를 뺐고, 이전 앱은 자기 1일 패스를 계속 팔았어요.

## 5단계: 웹훅 이벤트를 서버에서 크레딧으로 바꾸기

RevenueCat에서 인증 헤더 값과 함께 서버로 웹훅을 추가해요. 서버는 헤더를 확인하고, 구매 외의 이벤트는 전부 무시하고, 상품이 같은 화폐에 매핑될 때만 지급을 믿어요.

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

중요한 부분이 몇 가지 있어요.

- **시크릿은 상수 시간으로 비교해요**(`timingSafeEqual`). 헤더가 없으면 거부해요.
- **만료는 무시해요.** 제 앱에서는 크레딧이 이월되니까, 접근 권한과 크레딧을 늘리는 건 `source: in_app_purchase`뿐이에요.
- **환불도 처리해요.** 환불은 사유가 `CUSTOMER_SUPPORT`인 `CANCELLATION`과 음수 화폐 조정으로 들어와요. 행을 지우지 말고 그 거래의 패스를 만료시키세요. 그래야 구매 이벤트가 다시 재생돼도 한 번 더 기록되지 않아요.
- **모든 쓰기를 이벤트 ID로 멱등하게 만들어요.** RevenueCat은 실패한 전달을 재시도해요.

매핑은 상품 ID(RevenueCat의 `prod_` ID와 스토어 식별자 둘 다)를 화폐 코드에 연결한 단순한 목록이에요.

```ts
const PASS_PRODUCTS: ReadonlyArray<readonly [string, PassCurrency]> = [
  ["prod_<appB-7day>", "WEEK_CREDITS"],
  ["app.example.editor.7daypass", "WEEK_CREDITS"],
  ["prod_<appB-15day>", "HALF_CREDITS"],
  ["app.example.editor.15daypass", "HALF_CREDITS"],
  // ... every product in every app, plus Test Store products
];
```

안전망으로 서버는 대조 작업도 해요. 잔액을 확인할 때(사용자당 최대 5분에 한 번) RevenueCat REST API로 고객의 구매를 조회하고, 놓친 게 있으면 기록해요. 그래도 매핑은 필요해서, 6단계를 대신해 주지는 않아요.

## 6단계: 출시 전에 새 상품을 매핑에 추가하기

제가 실제로 저지른 실수예요. 새 앱의 상품과 지급 항목을 만든 뒤에 에이전트가 "서버의 상품-패스 목록에 새 iPhone 상품 ID가 필요해요. 배포하실 같은 변경에 들어가요"라고 말했어요. 추가할 줄도 나열했는데, 실제로는 추가하지 않았어요.

다음 날 서버를 배포했는데, 배포 뒤에 확인해 보니 새 앱의 상품 ID가 아직 매핑 파일에 없었어요. 에이전트는 그 줄을 보고서에만 적고 코드에는 쓰지 않았던 거예요. 바로 고치라고 시켰어요. 그때까지는 새 앱에서 패스를 사면 사용자에게 결제가 되고, RevenueCat은 화폐를 지급하는데, 제 서버는 상품이 목록에 없어서 무시했을 거예요. 수정은 매핑 파일에 여덟 줄을 추가하고 다시 배포하는 게 전부였어요.

그 뒤로 새 상품을 추가할 때의 체크리스트는 이래요.

1. App Store Connect에 상품이 있어요.
2. RevenueCat에 상품이 있고, 패키지에 들어 있고, 엔타이틀먼트에 연결돼 있어요.
3. 화폐 지급 항목에 올바른 양으로 상품이 들어 있어요.
4. **서버 매핑에 상품 ID와 스토어 식별자가 들어 있고, 배포까지 끝났어요.**
5. 샌드박스 구매로 크레딧이 들어오는 걸 확인했어요.

## 7단계: Test Store로 테스트하고, 그다음 샌드박스

RevenueCat의 Test Store를 쓰면 App Store Connect 없이도 구매를 테스트할 수 있어요. 구매 창이 뜨지만 결제는 되지 않아요. 디버그 빌드는 Test Store 키를, 릴리스 빌드는 App Store 키를 쓰고, 디버그에서도 진짜 샌드박스를 강제하는 실행 인자를 둬요.

```swift
private static var apiKey: String {
    #if DEBUG
    if !ProcessInfo.processInfo.arguments.contains("-appStoreSandbox") { return testStorePublicKey }
    #endif
    return appStorePublicKey
}
```

Test Store 상품은 별도의 상품이라서 자기만의 지급 항목과 서버 매핑의 자기만의 줄이 필요해요(그래서 다이어그램의 각 지급 항목에 "테스트 상품"이 들어 있어요). 구매한 뒤에는 웹훅이 조금 늦게 도착하니까, 서버에서 잔액을 몇 번 다시 읽어 보세요.

## 처음에 잘못된 것들

| 증상 | 원인 | 해결 |
|---|---|---|
| `http_error: upstream returned a non-JSON HTTP 405 response (Method Not Allowed)` | `rc api PATCH`로 화폐를 업데이트했어요 | 같은 화폐 경로로 `POST`를 보내요 |
| JSON 파싱 오류가 나서 `rc api --help`를 봤어요 | 요청 본문에 `--data`를 썼어요 | `rc api`는 `--body`를 받아요(JSON 문자열, `@file`, 표준 입력은 `@-`) |
| `parameter_error: '' is too short` | zsh에서는 `set -- $pair`가 문자열을 단어로 나누지 않아서 패키지 ID가 비었어요 | zsh에서는 `set -- ${=pair}`를 쓰거나 bash 배열을 써요 |
| `unknown flag: --product-id` | `rc packages attach`의 플래그를 짐작으로 썼어요 | ID는 위치 인자예요: `rc packages attach <package-id> <product-id>...` |
| `requires at least 2 arg(s), only received 1` | 같은 zsh 단어 분리 문제예요 | 다시 `${=pair}`를 써요 |
| 새 앱에서 산 패스에 크레딧이 더해지지 않을 뻔했어요 | 상품 ID가 보고서에만 적혀 있었고 서버 매핑에는 추가되지 않은 채 배포됐어요 | 추가하고 다시 배포한 뒤, 샌드박스 구매를 한 번 테스트해요 |
| "왜 새 프로젝트가 없어요?" | 두 번째 앱은 일부러 첫 번째 앱의 프로젝트에 추가했어요 | 계정 시스템 하나에 프로젝트 하나를 쓰고, 이름이 헷갈리면 바꿔요 |

## 문제 해결

| 증상 | 원인 | 해결 |
|---|---|---|
| 구매는 되는데 크레딧이 없어요 | 상품이 화폐 지급 항목에 없어요 | `rc api GET /projects/<project-id>/virtual_currencies`에서 상품 ID를 확인해요 |
| RevenueCat에서는 크레딧이 지급됐는데 서버에는 없어요 | 상품이 서버 매핑에 없거나 웹훅 인증이 실패했어요 | 매핑과 RevenueCat의 웹훅 전달 로그를 확인해요 |
| 웹훅이 500 "did not map to a user"를 반환해요 | 익명 app user ID로 구매했어요 | 로그인 뒤에 계정 ID로 RevenueCat을 설정해요 |
| 다른 앱의 패스가 더 이상 지급되지 않아요 | 화폐 업데이트가 그 앱의 지급 목록을 교체했어요 | 모든 앱의 상품을 포함한 전체 지급 목록을 다시 보내요 |
| 크레딧이 두 배가 됐어요 | 재시도된 웹훅이 두 번 처리됐어요 | 모든 쓰기를 이벤트 ID와 화폐 코드를 키로 해서 처리해요 |
| 디버그 구매가 App Store 샌드박스에 닿지 않아요 | 디버그 빌드는 Test Store 키를 써요 | `-appStoreSandbox`(또는 같은 역할의 인자)로 실행해요 |

## 보안

- **공개 SDK 키만 앱에 넣어요.** 앱에는 RevenueCat의 공개 키만 두고, REST API 시크릿과 웹훅 시크릿은 서버에 둬요. [iOS 앱에서 시크릿 빼 두기](/blogs/keep-secrets-out-of-ios-app-ai-coding-agents)도 참고하세요.
- **웹훅을 인증해요.** 인증 헤더를 상수 시간으로 확인하고, 없으면 401을 반환해요.
- **이벤트만 믿지 말고 매핑을 믿어요.** 상품이 이벤트가 조정한 화폐와 같은 화폐에 매핑될 때만 패스를 지급해요.
- **크레딧은 서버에서 관리해요.** 앱은 서버에서 잔액을 읽기만 하고, 직접 정하지 않아요.
- **CLI 권한을 좁혀요.** 에이전트가 작업 중인 프로젝트로 범위를 제한한 RevenueCat 키를 써요.

## AI 에이전트로 할 때

- **먼저 상태를 읽게 해요.** 무엇이든 바꾸기 전에 상품, 패키지, 화폐를 나열하게 하고, 보내려는 전체 지급 목록을 출력하게 해요.
- **파괴적인 명령은 보여 주게 해요.** 상품 detach, 패키지 삭제, 지급 목록 교체는 먼저 보여 주고 승인받게 해요.
- **매핑은 설명하지 말고 직접 수정하게 해요.** "이 줄들을 추가해야 해요"보다 "이 줄들을 추가하고 diff를 보여 줘"가 나아요.
- **RevenueCat 시크릿 키를 채팅에 붙여 넣지 마세요.** CLI는 자체 인증 흐름으로 로그인해요.

```text
Check my RevenueCat setup for shared credits. Read only; don't change anything.
1. With the rc CLI, list the project's apps, products, packages per offering and virtual currencies with their product grants.
2. For every product in an offering, confirm it is in exactly one currency grant and report the amount in credits (units / 100).
3. Open my server's product-to-currency mapping at <path>. Report every RevenueCat product ID or store identifier that is in a grant but missing from the mapping, and every mapped product whose currency differs from its grant.
4. Report anything sold under an anonymous app user ID if the API shows it.
Report each step as OK or the exact problem. Don't change anything else.
```

## 자주 묻는 질문

### iOS 앱 두 개가 RevenueCat 프로젝트 하나를 같이 쓸 수 있나요?

네, 가능해요. App Store 앱 두 개를 한 프로젝트에 추가하고, 둘 다 같은 app user ID(내 계정 ID)를 쓰세요. 그러면 어느 앱에서 한 구매든 같은 고객의 구매가 돼요.

### 앱이 여러 개면 RevenueCat 프로젝트를 하나로 할까요, 둘로 할까요?

앱들이 계정과 크레딧을 공유한다면 하나예요. 계정이나 결제가 따로일 때만 둘로 나눠요. 프로젝트가 둘이면 상품, 엔타이틀먼트, 오퍼링이 중복되고 웹훅도 하나 더 필요하거든요.

### 같은 가상 화폐로 앱마다 다른 양을 줄 수 있나요?

네. 화폐에는 상품 지급 목록이 있고, 항목마다 자기 상품 ID와 양을 가져요. 앱별 상품을 각자의 지급 항목에 넣으면 돼요.

### rc CLI로 가상 화폐를 어떻게 업데이트하나요?

`rc api POST /projects/<project-id>/virtual_currencies/<CODE> --body '<json>'`을 써요. 제 환경에서는 `PATCH`가 405를 반환했어요. 본문의 `product_grants`가 기존 목록을 교체하니까 모든 지급 항목을 포함하세요.

### 구매했는데 왜 크레딧이 안 더해졌을까요?

대부분 상품이 화폐 지급 항목에 없거나, 서버의 상품 매핑에 없어서예요. 둘 다 확인하고, 그다음 RevenueCat의 웹훅 전달 로그를 보세요.

### RevenueCat Test Store가 뭔가요?

App Store Connect 없이 구매를 테스트할 수 있는 RevenueCat의 스토어예요. 구매 창이 뜨지만 결제는 되지 않아요. 자체 키와 자체 상품을 쓰기 때문에, 그 상품에도 자기만의 지급 항목과 매핑 항목이 필요해요.

### 크레딧은 RevenueCat에 둘까요, 내 서버에 둘까요?

잔액은 RevenueCat 가상 화폐에 둘 수 있지만, 구매로 무엇을 지급할지와 동작에 얼마를 차감할지는 내 서버가 정해야 해요. 제 서버는 패스를 하나씩 기록하고 크레딧을 미러링해서, 웹과 두 앱이 서버에서 같은 숫자를 읽어요.

## 다음 단계

패스마다 크레딧을 몇 개씩 줄지 정하려면 [인앱 크레딧 패스 가격을 손해 보지 않게 정하는 방법](/blogs/price-in-app-credit-passes-apple-cut)을 읽어 보세요. 인앱 구매 자체를 만들려면 [API가 안 될 때 App Store Connect에서 앱 설정하기](/blogs/app-store-connect-api-iap-territories-browser-fallback)를 참고하세요. RevenueCat 기본기는 [RevenueCat 대시보드 설정 튜토리얼](/blogs/revenuecat-tutorial-for-ios-dashboard-setup)과 [RevenueCat MCP 서버 가이드](/blogs/revenuecat-mcp-server-setup-paywalls-swiftui)에 있어요. 이 구성을 쓰는 앱들은 [Subclip](subclip:inline-shared-credits)의 일부예요.

이런 가이드가 검색에서 순위가 오르는지, AI 답변에 인용되는지 보려면 [Rankizz](rankizz:inline-guide-tracking)로 키워드와 AI 검색 인용을 추적할 수 있어요.
