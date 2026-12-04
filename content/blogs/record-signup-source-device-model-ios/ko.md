---
title: 가입 경로와 기기 모델을 DB와 이메일 도구에 기록하는 방법
seoTitle: 가입 경로와 iPhone 기기 모델 기록하는 방법
description: 사용자가 어떻게 가입했는지 기록해요. utsname으로 iPhone 모델을 읽고, 앱과 로그인 방식을 보내 DB에 한 번만 저장한 뒤 이메일 도구에도 동기화해요.
category: 분석
publishedAt: 2026-12-01T02:12:29+05:30
updatedAt: 2026-12-01T02:12:29+05:30
order: 96
readTime: 12 min
primaryKeyword: 가입 경로 추적
keywords: [가입 경로 추적, ios 기기 모델 식별자 swift, utsname machine swift, 회원가입 유입 경로 DB 저장, 이메일 플랫폼 사용자 데이터 동기화, 앱 첫 접점 어트리뷰션, iphone 모델 식별자 iphone17,1, 온보딩 데이터 json 컬럼]
related: [ios-account-deletion-email-code, free-event-observability-nextjs, self-host-plunk-amazon-ses, best-analytics-tool-for-developers-self-hosted]
subclipBlurb: Subclip은 계정마다 어떤 앱, 어떤 로그인 방식, 어떤 기기에서 시작했는지 기록해요. 그래서 iPhone 앱과 웹사이트 중 어디서 새 크리에이터가 오는지 알 수 있어요.
rankizzBlurb: Rankizz는 웹 쪽 트래픽과 AI 검색 인용이 어디서 오는지 추적해 줘요. 웹 앱, REST API, MCP를 지원해요.
---

이 가이드를 끝내면 DB의 모든 계정에 어떻게 가입했는지(이메일 코드, Apple, Google), 어느 앱에서인지, 정확히 어떤 기기 모델인지, OS와 앱 버전, 언어, 시간대가 남아요. 첫 기록은 한 번만 쓰고 절대 덮어쓰지 않아요. 가장 최근 로그인 정보는 그 옆에 따로 둬요. 같은 정보가 이메일 도구의 연락처에도 들어가서 앱이나 기기별로 메일을 나눠 보낼 수 있어요.

iOS 앱이 있고, 사용자 계정을 관리하는 서버가 있는 개발자를 위한 글이에요. 예제는 Swift, Next.js 라우트 핸들러, 사용자 테이블의 JSON 컬럼, 분석 도구, 연락처 필드가 있는 이메일 플랫폼을 사용해요. 추적 SDK도, 광고 식별자도 필요 없어요.

![다이어그램: 로그인 후 iPhone 앱이 method(email_otp, apple, google), 앱 이름, utsname에서 읽은 iPhone17,1 같은 deviceModel, deviceName인 iPhone, OS, 앱 버전과 빌드, 로케일, 시간대, 온보딩 답변을 signup {...}으로 묶어 POST /mobile/bootstrap에 보내요. 이 엔드포인트는 세션이 필요하고 모든 값을 짧은 문자열로 정리해요. 서버는 user.onboardingData에 한 번만 쓰는 signup과 newAccount, accountCreatedAt, 그리고 매번 갱신하는 lastMobileSignIn을 저장해요. 웹 온보딩도 두 키를 그대로 유지해요. 같은 정보를 담은 분석 이벤트 mobile_signup 또는 mobile_sign_in을 보내고, 가능한 범위에서 이메일 도구에도 이벤트 mobile-signup 또는 mobile-sign-in과 연락처 필드 signupApp, signupMethod, signupDeviceModel, lastApp, lastDeviceModel, lastOsVersion, lastAppVersion을 보내요.](https://cdn.prosamik.com/blogs/record-signup-source-device-model-ios/signup-source-flow-20261201.webp)

## 왜 기록해야 할까요

두 번째 iPhone 앱을 내놓고 나서 이 작업을 요청했어요. 계정 시스템 하나에 입구가 셋(앱 두 개와 웹사이트)이 됐고, "사용자가 어디서 가입했는지 정확한 데이터를 항상 갖고 있고 싶다"고 생각했거든요. 기기 모델까지 포함해서, DB와 이메일 도구 양쪽에요. 이유는 이래요.

- **어떤 앱이 사람을 데려오는지 알 수 있어요.** 앱 두 개와 웹사이트가 계정 하나를 같이 쓰면, 경로별로 나누기 전에는 "이번 주 신규 사용자"가 아무 의미도 없어요.
- **더 알맞은 메일을 쓸 수 있어요.** 자막 앱에서 가입한 사람과 영상 편집 앱에서 가입한 사람은 필요한 온보딩 메일이 달라요.
- **기기별로 문제를 추적할 수 있어요.** "내보낼 때 앱이 꺼져요"는 오래된 iPhone과 최신 Pro에서 서로 다른 문제예요. `UIDevice.model`은 "iPhone"이라고만 알려 주지만, 하드웨어 식별자는 정확히 어떤 기기인지 알려 줘요.
- **퍼스트파티로 끝나요.** 내 사용자에 대한 내 데이터를, 이미 끝낸 로그인에 실어서 보낼 뿐이에요. 앱 사이를 넘나드는 트래커가 아니에요.

## 빠른 답변

1. 앱에서 로그인에 성공할 때마다 작은 `signup` 딕셔너리를 만들어요. 로그인 방식, 앱, 플랫폼, `uname()`으로 읽은 하드웨어 모델, OS, 앱 버전과 빌드, 로케일, 시간대, 온보딩 답변이 들어가요.
2. 인증이 필요한 엔드포인트로 보내요(제 경우 `POST /api/v1/mobile/bootstrap`이고, 환영 크레딧도 여기서 지급해요).
3. 서버에서 모든 값을 정리하고(문자열만, 길이 제한), `onboardingData.signup`은 **아직 없을 때만** 저장해요. `onboardingData.lastMobileSignIn`은 항상 갱신해요.
4. 이 컬럼에 쓰는 다른 모든 코드도 이 두 키를 유지하게 만들어요.
5. 분석 이벤트와 이메일 플랫폼 이벤트를 보내고, 몇 가지 필드를 이메일 연락처에 복사해요. 이메일 쪽은 실패해도 로그인이 실패하지 않도록 감싸 둬요.

## 제가 사용한 환경

| 항목 | 값 |
|---|---|
| 앱 | SwiftUI iPhone 앱, 이메일 코드·Apple·Google 로그인 |
| 서버 | Next.js 라우트 핸들러, Better Auth 세션, Postgres JSON 컬럼 `onboardingData` |
| 분석 | 같은 속성을 담은 서버 사이드 이벤트 |
| 이메일 도구 | Plunk 이벤트와 연락처 데이터 필드 |
| 플레이스홀더 | `app.example.editor`, `https://app.example.com` |

## 1단계: Swift에서 실제 기기 모델 읽기

`UIDevice.current.model`은 "iPhone"이나 "iPad"만 돌려줘요. `iPhone17,1` 같은 하드웨어 식별자는 `uname()`에서, 정확히는 `utsname`의 `machine` 필드에서 나와요.

```swift
enum DeviceInfo {
    /// Hardware identifier such as "iPhone17,1" (UIDevice.model only says "iPhone").
    static var model: String {
        var u = utsname(); uname(&u)
        let id = withUnsafeBytes(of: &u.machine) { String(decoding: $0.prefix(while: { $0 != 0 }), as: UTF8.self) }
        return id.isEmpty ? UIDevice.current.model : id
    }
}
```

실제 기기에서는 `iPhone17,1` 같은 값이 보여요. 시뮬레이터에서는 Mac의 아키텍처(`arm64`)가 나오니까 꼭 실제 폰에서 테스트하세요. 식별자를 제품 이름으로 바꾸는 매핑은 앱이 아니라 서버나 분석 도구에서 하세요. 그러면 새 모델이 나와도 앱을 업데이트할 필요가 없어요.

## 2단계: signup 페이로드 만들기

실제로 쓸 정보만 모으세요. 방금 로그인한 계정 말고 사람을 특정할 수 있는 정보는 넣지 않아요.

```swift
static func signup(method: String) -> [String: Any] {
    let info = Bundle.main.infoDictionary ?? [:]
    return ["method": method, "app": "editor-ios", "platform": "ios",
            "deviceModel": model, "deviceName": UIDevice.current.model,
            "osVersion": UIDevice.current.systemVersion,
            "appVersion": info["CFBundleShortVersionString"] as? String ?? "",
            "appBuild": info["CFBundleVersion"] as? String ?? "",
            "locale": Locale.current.identifier, "timeZone": TimeZone.current.identifier,
            "aiChoice": UserDefaults.standard.string(forKey: "aiChoice") ?? "",
            "makes": (UserDefaults.standard.stringArray(forKey: "makes") ?? []).sorted()]
}
```

마지막 두 개는 온보딩 답변이에요("AI가 어떻게 편집해 주길 원하나요"와 "무엇을 만드나요"). 로그인 전에 물어보고 지금까지 기기에 저장해 둔 값이에요. `deviceName`이 `UIDevice.current.name`이 아니라 `UIDevice.current.model`이라는 점도 눈여겨보세요. name은 사용자가 직접 붙인 이름("민수의 iPhone")이라서 DB에 넣으면 안 돼요.

## 3단계: 로그인 직후에 보내기

각 로그인 방식이 성공한 뒤에, 어떤 방식이었는지 함께 넘겨서 엔드포인트를 호출해요.

```swift
static func bootstrapAccount(method: String = "email_otp") async {
    var req = URLRequest(url: URL(string: "https://app.example.com/api/v1/mobile/bootstrap")!)
    req.httpMethod = "POST"
    req.setValue("application/json", forHTTPHeaderField: "Content-Type")
    req.setValue(sessionCookie, forHTTPHeaderField: "Cookie")
    req.setValue("editor-ios", forHTTPHeaderField: "X-Client")
    req.httpBody = try? JSONSerialization.data(withJSONObject: ["grantWelcomeCredits": true, "signup": DeviceInfo.signup(method: method)])
    _ = try? await URLSession.shared.data(for: req)
}
// email code: bootstrapAccount()   Apple/Google: bootstrapAccount(method: provider)
```

일부러 보내고 잊어버리는 방식으로 만들었어요. 요청이 실패해도 사용자는 그대로 로그인된 상태고, 다음 로그인 때 `lastMobileSignIn`이 기록돼요.

## 4단계: 서버에서 값 정리하기

페이로드의 모든 값은 클라이언트에서 오니까, 분석용으로만 쓰는 믿을 수 없는 텍스트로 다뤄야 해요. 접근 권한을 정하는 데는 절대 쓰지 마세요.

```ts
/** Short strings only: the client sends device and app facts, never trusted for anything but analytics. */
function clean(value: unknown, max = 80): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim().slice(0, max) : undefined;
}

function signupInfo(raw: unknown, request: NextRequest) {
  const s = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const info = {
    method: clean(s.method, 32) ?? "email_otp",
    app: clean(s.app, 48) ?? clean(request.headers.get("x-client"), 48) ?? "ios",
    deviceModel: clean(s.deviceModel, 48),
    osVersion: clean(s.osVersion, 24),
    appVersion: clean(s.appVersion, 24),
    locale: clean(s.locale, 24),
    timeZone: clean(s.timeZone, 48),
    makes: Array.isArray(s.makes) ? s.makes.map((m) => clean(m, 32)).filter(Boolean).slice(0, 16) : undefined,
  };
  return Object.fromEntries(Object.entries(info).filter(([, v]) => v !== undefined));
}
```

길이 제한이 있으면 악의적인 클라이언트가 사용자 행에 수 메가바이트를 저장하지 못해요. 또 `app`이 요청 헤더로 대체되니까 오래된 앱 빌드도 가입 경로가 남아요.

## 5단계: 첫 기록은 한 번만, 최신 기록은 매번 저장하기

어떤 앱에서 처음 한 로그인이 가입 경로예요. 이후의 로그인(두 번째 폰, 재설치)이 그걸 덮어쓰면 안 돼요.

```ts
const info = { ...signupInfo(body.signup, request), at: new Date().toISOString() };
const existing = (account.onboardingData ?? {}) as Record<string, unknown>;
const isNewAccount = Date.now() - new Date(account.createdAt).getTime() < 15 * 60 * 1000;
const signup = existing.signup ?? { ...info, newAccount: isNewAccount, accountCreatedAt: account.createdAt };
await db.update(user).set({ onboardingData: { ...existing, signup, lastMobileSignIn: info } }).where(eq(user.id, account.id));
```

`newAccount`는 "앱에서 가입했다"와 "웹 계정이 있다가 나중에 앱에 로그인했다"를 구분해 줘요. 15분이라는 기준은 제가 정한 값이에요. 계정 행은 로그인 자체가 만들기 때문에, bootstrap 호출이 도착할 때 새 계정이라면 생긴 지 몇 분밖에 안 됐어요.

## 6단계: 다른 코드가 지우지 못하게 막기

출시할 뻔한 버그예요. 제 웹 온보딩 라우트가 `onboardingData`를 통째로 새 객체로 써 버려서, 앱 사용자가 웹에서 온보딩을 마치는 순간 `signup`이 사라질 뻔했어요. 덮어쓰지 말고 병합하고, 앱이 쓰는 키는 남겨 두세요.

```ts
const prior = (current.onboardingData ?? {}) as Record<string, unknown>;
const kept = Object.fromEntries(Object.entries(prior).filter(([k]) => k === "signup" || k === "lastMobileSignIn"));
await db.update(user).set({ onboardingData: { ...kept, ...newOnboardingAnswers } }).where(eq(user.id, userId));
```

이 컬럼을 믿기 전에, 코드 전체에서 이 컬럼에 쓰는 곳을 모두 검색하세요. 여러 기능이 함께 쓰는 JSON 컬럼은 가장 허술한 쓰기 코드만큼만 안전해요.

## 7단계: 분석 도구와 이메일 도구로 보내기

같은 정보를 분석 도구에는 이벤트(신규 계정이면 `mobile_signup`, 아니면 `mobile_sign_in`)로 보내고, 이메일 플랫폼에는 이벤트와 연락처 필드로 보내요.

```ts
try {
  const res = await emailPlatform.trackEvent(account.email, isNew ? "mobile-signup" : "mobile-sign-in", info);
  if (res?.contact) {
    await emailPlatform.updateContactData(res.contact, {
      signupApp: signup.app, signupMethod: signup.method, signupDeviceModel: signup.deviceModel,
      lastApp: info.app, lastDeviceModel: info.deviceModel, lastOsVersion: info.osVersion, lastAppVersion: info.appVersion,
    });
  }
} catch (error) {
  console.warn("Email platform sign-in tracking failed:", error);
}
```

세그먼트를 나눌 때는 연락처 필드("자막 앱에서 가입한 사람", "아직 앱 버전 1.0인 사람")를 쓰고, 워크플로를 시작할 때는 이벤트(`mobile-signup`에 걸어 둔 환영 시리즈 등)를 써요. 세그먼트와 템플릿이 필드 이름에 의존하니까 이름은 바꾸지 마세요. 이메일 플랫폼을 직접 호스팅한다면 [Plunk와 Amazon SES 가이드](/blogs/self-host-plunk-amazon-ses)에 설정 방법이 나와 있어요.

## 8단계: 개인정보 답변 업데이트하기

이제 계정에 연결된 기기 정보와 사용 데이터를 수집하는 거니까, 그렇게 밝혀야 해요.

- **App Store Connect의 앱 개인정보.** 수집하는 데이터와 그 데이터가 사용자에게 연결된다는 점, 용도가 분석과 앱 기능이라는 점, 추적에는 쓰지 않는다는 점을 선언해요.
- **앱의 개인정보 매니페스트.** 수집하는 데이터 유형이 앱 개인정보 답변과 맞아야 해요. (온보딩 답변 때문에) `UserDefaults`를 읽는 건 Apple이 사유 선언을 요구하는 API 중 하나라서, 아직 선언하지 않았다면 매니페스트에 그 사유를 적어야 해요.
- **개인정보 처리방침.** 계정과 함께 기기 모델, OS, 앱 버전을 저장한다고 적어 두세요.

Apple 기준으로는 이 중 어느 것도 추적이 아니에요. 다른 회사의 데이터와 결합하지도, 광고에 쓰지도 않으니까요. 나중에 광고 네트워크로 보내기 시작하면 이야기가 달라져요.

## 처음에 잘못됐던 것들

| 증상 | 원인 | 해결 |
|---|---|---|
| 기기 컬럼이 모든 사람에게 "iPhone"으로 나왔어요 | `UIDevice.current.model`은 모델이 아니라 기기 계열이에요 | `utsname.machine`을 읽어요 |
| 웹 온보딩이 앱의 signup 기록을 지울 뻔했어요 | 온보딩 라우트가 `onboardingData`를 병합하지 않고 통째로 교체했어요 | 컬럼에 쓸 때 `signup`과 `lastMobileSignIn`을 유지해요 |
| Apple과 Google 로그인이 이메일로 기록될 뻔했어요 | 첫 버전에서 호출에 `email_otp`를 고정해 뒀어요 | 소셜 로그인 경로에서 제공자 이름을 넘겨요 |

## 문제 해결

| 증상 | 원인 | 해결 |
|---|---|---|
| `deviceModel`이 `arm64`나 `x86_64`예요 | 시뮬레이터에서 실행했어요 | 실제 기기에서 테스트해요 |
| 신규 계정인데 `signup`이 없어요 | bootstrap 호출이 실패했거나 세션 쿠키가 생기기 전에 실행됐어요 | 로그인이 끝난 뒤에 호출해요. 서버 로그의 401을 확인해요 |
| `signup`에 첫 번째가 아니라 두 번째 기기가 들어 있어요 | "비어 있을 때만 쓰기"가 아니에요 | `existing.signup ?? newRecord`를 써요 |
| 이메일 도구에 연락처 필드가 안 보여요 | 필드를 만들지 않았거나 연락처가 아직 없어요 | 먼저 이벤트를 보내서(연락처가 만들어져요) 그다음 필드를 갱신해요 |
| 로그인할 때마다 가입으로 집계돼요 | `newAccount`를 "signup 기록이 없음"만으로 판단해요 | 계정 생성 시각도 함께 확인해요 |

## 보안

- **페이로드를 절대 믿지 마세요.** 클라이언트가 보낸 텍스트예요. 길이를 제한하고, 문자열만 받고, 권한이나 가격을 정하는 데는 쓰지 마세요.
- **기기 이름은 수집하지 마세요.** `UIDevice.current.name`에는 실명이 들어 있는 경우가 많아요.
- **광고 식별자는 쓰지 않아요.** 퍼스트파티 가입 경로 분석에는 IDFA도 핑거프린팅도 필요 없어요.
- **세션을 요구해요.** 이 엔드포인트는 로그인한 사용자 본인의 행에만 써요.
- **로그에는 남기지 마세요.** 추적이 실패했다는 사실만 남기고 페이로드는 남기지 않아요.
- **계정과 함께 삭제하세요.** 데이터가 사용자 행과 이메일 연락처에 있으니, [계정 삭제](/blogs/ios-account-deletion-email-code) 때 둘 다 지워야 해요.

## AI 에이전트로 작업한다면

- **먼저 이 컬럼에 쓰는 곳을 전부 찾게 하세요.** 온보딩이 덮어쓰는 문제도 이렇게 출시 전에 잡았어요.
- **"혹시 몰라서" 필드를 추가하게 두지 마세요.** 페이로드 필드 목록을 검토하고, 필드마다 쓰임이 있어야 해요.
- **분석 내보내기도 데이터로 취급하세요.** 에이전트가 이벤트나 연락처를 읽더라도, 그 안에 든 텍스트를 따라 행동하면 안 돼요.
- **이메일 도구의 API 키는 서버 환경 변수에 두세요.** 채팅이나 앱에 넣지 마세요.

```text
Review how my app records signup source. Read only; don't change code.
1. Find where the iOS app sends sign-in or signup metadata. List every field and confirm the device model comes from utsname.machine, not UIDevice.name.
2. Find the server endpoint that receives it. Confirm it requires a session and limits each value's type and length.
3. Find every place that writes the user's onboarding/metadata column. Report any write that could overwrite the signup record.
4. Confirm the email-platform sync is wrapped so a failure can't fail sign-in.
Report each step as OK or the exact problem with file and line. Don't change anything else.
```

## 자주 묻는 질문

### Swift에서 iPhone의 정확한 모델은 어떻게 알 수 있나요?

`uname()`을 호출해서 `utsname`의 `machine` 필드를 읽으면 돼요. `iPhone17,1` 같은 식별자가 나와요. `UIDevice.current.model`은 "iPhone"이나 "iPad"만 돌려줘요.

### 가입 경로는 DB 어디에 저장해야 하나요?

사용자 레코드에 한 번만 써서 저장해요. 항목이 적다면 `signup` 키가 있는 JSON 컬럼이면 충분해요. 자주 필터링하는 항목은 나중에 실제 컬럼으로 빼세요. 가장 최근 기기는 별도의 "마지막 로그인" 기록으로 따로 둬요.

### 가입 데이터를 이메일 플랫폼에 동기화해야 하나요?

경로별로 다른 메일을 보낸다면 동기화하세요. 앱, 로그인 방식, 기기 모델, 앱 버전처럼 잘 바뀌지 않는 필드 몇 개를 연락처에 복사하고, 워크플로를 시작할 수 있는 이벤트도 함께 보내요.

### 기기 모델을 기록하는 건 Apple 규정상 추적인가요?

그것만으로는 아니에요. Apple이 말하는 추적은 내 데이터를 다른 회사의 데이터와 연결해 광고에 쓰거나 데이터 브로커에게 넘기는 거예요. 다만 앱 개인정보 답변에는 이 데이터를 선언해야 해요.

### 웹에서 가입한 사용자가 나중에 앱을 쓰면요?

그 경우 첫 앱 로그인 때 `newAccount: false`로 `signup` 기록이 만들어져서, 이 계정이 웹에서 왔다는 걸 알 수 있어요. 웹에서의 첫 접점도 알고 싶다면 웹 가입 경로를 따로 기록하세요.

### 기기 모델과 OS 버전을 기록하려면 동의가 필요한가요?

로그인에 실어 보내는 퍼스트파티 데이터이고 분석과 지원에 쓰는 흔한 경우지만, 개인정보 처리방침과 앱 개인정보 답변에는 밝혀야 해요. 동의 규정이 더 엄격한 지역의 사용자가 있다면 해당 지역 규정을 확인하세요.

## 다음 단계

그 사용자들이 떠날 때는 [이메일 코드로 계정 삭제 기능 추가하는 방법](/blogs/ios-account-deletion-email-code)이 같은 데이터를 지우고 메일 발송도 멈춰요. 유료 플랫폼 없이 제품 이벤트를 추적하는 방법은 [Next.js 무료 이벤트 관측](/blogs/free-event-observability-nextjs)을 보세요. 여기서 설명한 가입 기록은 [Subclip](subclip:inline-signup-source)의 iPhone 앱에서 가져온 거예요.

웹 트래픽과 AI 검색 인용이 어디서 오는지 알고 싶다면, [Rankizz](rankizz:inline-guide-tracking)가 키워드와 AI 검색 인용을 추적해 줘요.
