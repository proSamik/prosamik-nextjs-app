---
title: App Store Connect에서 TestFlight 빌드가 '처리 중'에 멈췄을 때 해결법 (순서대로)
seoTitle: TestFlight 빌드가 며칠째 '처리 중'에 멈췄을 때 해결하는 법
description: 빌드가 며칠째 '처리 중'인가요? 내 앱부터 의심하고, 24시간 기다리고, Apple에 문의한 다음 이분 탐색하세요. 제 원인은 앱 안의 payload라는 폴더였어요.
category: Apple App Store
publishedAt: 2026-12-11T23:30:00+05:30
updatedAt: 2026-12-12T22:30:00+05:30
order: 151
readTime: 16 min
primaryKeyword: testflight 처리 중 멈춤
keywords: [app store connect 빌드 처리 중 멈춤, testflight 처리 중 멈춤, testflight 처리 중 안 끝남, testflight 처리 시간, testflight 처리 얼마나 걸리나요, app store connect 빌드 안 보임, testflight 빌드 안 뜸, app store connect 처리 며칠, buildUploads PROCESSING, xcode 업로드 성공 빌드 없음, altool build status, ipa payload 폴더 이름, ios 빌드 이분 탐색, STATE_ERROR.INVALID_STATE build upload]
related: [launch-ios-app-app-store-connect-api-agent, how-to-use-testflight-for-ios-app-testing, xcodegen-ai-coding-agent-project-yml, offline-web-renderer-ios-app-wkwebview, publish-ios-app-app-store-step-by-step]
subclipBlurb: 이 글에 나오는 두 앱은 모두 Subclip의 iPhone 앱이고, 처리를 막은 폴더에는 Subclip 오프라인 렌더러용 캡션 프리셋과 폰트가 들어 있었어요.
rankizzBlurb: Rankizz는 iOS 문제 해결 가이드가 Google에서 상위에 노출되는지, AI 검색에 인용되는지 추적해요. 같은 빌드 문제로 막힌 사람이 내 글을 찾을 수 있는지 알 수 있어요.
---

열흘 동안 App Store Connect에 올린 TestFlight 빌드가 전부 "Processing"(한국어 화면에서는 '처리 중')에 멈춘 채 끝내 나오지 않았어요. 앱 두 개, 계정 하나, 업로드 수십 번. 업로드는 매번 성공했다고 나왔어요. 오류도, 경고도, 이메일도 없었어요. Apple Developer Support도, Developer Forums도, Feedback Assistant도 이유를 알려 주지 못했어요.

원인은 앱 안에 있던 `payload`라는 폴더였어요. 이름을 `bundle-data`로 바꾸자 두 앱 모두 해결됐어요.

**12월 12일 업데이트: Apple이 확인해 줬어요.** Apple App Store 팀이 답장을 보냈는데, 앱 번들 안 실행 파일 옆에 `payload`라는 폴더가 있으면 대소문자와 상관없이 처리가 내부 오류로 실패한대요. 처리 과정이 그 폴더를 아카이브 자체의 구조로 착각하기 때문이에요. 해결 방법은 제가 찾은 것과 같아요. 폴더 이름을 바꾸고(`web-assets` 같은 이름을 제안했어요), 앱에서 옛 이름을 참조하는 부분을 모두 고친 다음, 새 빌드를 업로드하면 돼요. 자세한 내용은 [Apple의 답변](#apple의-답변)에 있어요.

이 글은 두 가지를 다뤄요. 첫째, 다음에 빌드가 Processing에 멈추면 제가 따를 순서예요. 저처럼 열흘을 날리지 않도록요. 둘째, 디버깅 이야기예요. 최소 앱과 이분 탐색으로 아무도 못 찾던 단어 하나짜리 문제를 찾아낸 과정이에요. ID와 키는 플레이스홀더로 바꿨어요.

![TestFlight 빌드가 Processing에 멈췄을 때 할 일의 순서: 앱 확인, 24시간 대기, Apple Developer Support 문의, Developer Forums 게시, Feedback Assistant 제출, 최소 앱으로 이분 탐색](https://cdn.prosamik.com/blogs/app-store-connect-build-stuck-processing/todo-order-20261211b.webp)

## 빠른 답변

1. **내 앱이 원인일 수 있다고 가정하세요.** 마지막으로 처리된 빌드 이후 무엇이 바뀌었는지 보세요. 새 리소스, 새 패키지, 새 서명 스크립트 같은 것들이요. 번들이 원인이라면 Apple은 알려 줄 수가 없으니 직접 찾아야 해요.
2. **24시간 기다리세요.** 처리는 보통 몇 분, 가끔 몇 시간 걸려요. Apple의 [Upload builds](https://developer.apple.com/help/app-store-connect/manage-builds/upload-builds) 페이지에는 빌드가 처리된 뒤에야 App Store Connect에 나타나고, 끝나면 이메일이 온다고 나와 있어요. 하루가 지나도 이메일이 없으면 뭔가 잘못된 거예요.
3. **Apple Developer Support에 문의하세요.** [Contact Us 페이지](https://developer.apple.com/contact/)에서 Distribution, TestFlight 순으로 고르면 돼요. 템플릿은 아래에 있어요.
4. **Apple Developer Forums에 글을 올리세요.** 같은 문제를 겪는 사람들이 찾을 수 있게요.
5. **App Store Connect 항목으로 Feedback Assistant 리포트를 제출하세요.**
6. **직접 이분 탐색하세요.** 같은 번들 ID와 서명으로 화면 하나짜리 최소 앱을 올려요. 처리되면 실제 앱의 절반을 다시 넣고 올리고, 빌드 하나가 멈출 때까지 반복해요.

제 경우는 `.app` 최상위에 있던 `payload`라는 폴더 참조였어요. 모든 `.ipa`에는 원래 앱을 담는 최상위 `Payload/` 폴더가 있어요. 그 뒤 Apple도 앱 실행 파일 옆에 `payload`라는 폴더(대소문자 무관)가 있으면 처리가 실패한다고 확인해 줬어요. 이름을 바꾸고 참조도 고치세요.

## 실행 환경

| 항목 | 내용 |
|---|---|
| 앱 | 한 계정의 iOS 앱 두 개: Viral Captions by Subclip, 그리고 지금은 Studio App이라는 이름의 AI 영상 편집 앱 |
| Xcode | 27.2, 터미널에서 `xcodebuild`로 빌드 |
| 프로젝트 | `project.yml`에서 XcodeGen으로 생성 |
| 업로드 도구 | Xcode Organizer, `xcodebuild -exportArchive`, Transporter, `altool` (모두 똑같이 동작) |
| 확인 방법 | API 키(`.p8`)를 쓰는 App Store Connect API |
| 플레이스홀더 | `<app-id>`, `<key-id>`, `<issuer-id>`, `<delivery-uuid>`, `<upload-id>`, `app.example.myapp` |

## 날짜별로 무슨 일이 있었나

2026년 11월 30일에서 12월 1일쯤, 두 앱을 공용 오프라인 웹 렌더러 위로 다시 만들었어요(구성은 [iOS 앱 안의 웹 렌더러를 오프라인에서 동작하게 만드는 방법](/blogs/offline-web-renderer-ios-app-wkwebview)에 정리했어요). 그러면서 리소스로 `.app`에 복사되는 폴더 참조 두 개가 생겼어요.

- `web`: 빌드된 렌더러예요. 약 47 MB, JS 파일 약 2,000개.
- `payload`: 약 1.6 MB, 파일 35개. 빈 프로젝트, 캡션 프리셋, GSAP, HyperFrames 런타임, 폰트 스타일시트와 폰트 파일이에요.

Swift 코드에서는 이렇게 찾았어요.

```swift
let root = Bundle.main.url(forResource: "payload", withExtension: nil)
```

12월 1일부터 두 앱의 모든 업로드가 Processing에 멈췄어요. 계속이요.

| 날짜 | 한 일 | 결과 |
|---|---|---|
| 12월 1일부터 | 두 앱 모두 새 빌드 업로드, 새 버전과 새 빌드 번호 | "UPLOAD SUCCEEDED", `altool` 검증 통과, 빌드는 Processing에 멈춤 |
| 12월 2일, 4일, 6일 | Distribution / TestFlight 문의로 Apple Developer Support와 이메일 세 차례 | 해결 안 됨 |
| 12월 6일 | 포럼 글: "Builds stuck in Processing since Dec 1, 2026 on all apps (Xcode, Transporter and altool)" | 조회 25회, 답글 0개 |
| 12월 7일 | Feedback Assistant: "All App Store Connect builds stuck in Processing for 6 days" | 종료: "Unable to diagnose with current information" |
| 12월 10일 | 새 번들 ID와 완전히 새로운 App Store Connect 앱 레코드 | 여전히 멈춤 |
| 12월 11일 | 최소 앱으로 이분 탐색 | 하룻저녁 만에 찾음 |

제 문제가 아니라 Apple 문제처럼 느끼게 만든 것들도 있었어요.

- App Store Connect API에서 업로드는 `buildUploads` 아래에 `PROCESSING` 상태로 보였고, 빌드는 `/v1/builds`에 끝내 나타나지 않았어요.
- 멈춘 업로드를 삭제하면 `409 STATE_ERROR.INVALID_STATE`가 돌아왔어요.
- 같은 Viral Captions 앱은 2026년 7월에 빌드가 정상적으로 처리됐어요.
- 모든 업로드 도구가 똑같이 동작했으니 Xcode 문제도 아니었어요.

전부 사실이지만, 어느 것도 "내 앱 문제가 아니다"라는 뜻은 아니었어요. 7월 빌드에는 새 폴더가 없었거든요. 첫날 쫓았어야 할 단서가 바로 그거였어요.

## 0단계: 내 앱이 원인일 수 있다고 가정하기

제가 건너뛴 단계예요. "모든 앱, 모든 도구에서 멈춤"을 보고 App Store Connect가 고장 났다고 단정했어요. 아니었어요. 두 앱이 같은 날 같은 변경을 받았으니 둘 다 고장 나는 게 당연했죠.

누군가에게 연락하기 전에 이 질문들에 답해 보세요.

- 마지막으로 처리된 빌드는 언제 올렸나요? 그 뒤로 프로젝트에서 뭐가 바뀌었나요?
- 리소스, 폴더 참조, 번들, 프레임워크, Swift 패키지, 앱 익스텐션을 추가했나요?
- 서명, Build Phase 스크립트, 내보내기 옵션을 바꿨나요?
- 모든 앱이 실패하나요, 아니면 그 변경을 공유하는 앱만 실패하나요? 같은 계정에 정상인 앱이 하나라도 있으면 계정 수준 문제는 배제할 수 있어요.

멈춘 빌드들에 공통된 변경이 있다면 다음 단계 내내 기억해 두세요. 결국 5단계까지 가게 될 수도 있지만, 어디를 봐야 할지는 알게 돼요.

## 1단계: 24시간 기다리기

처리는 보통 몇 분이면 끝나요. 제가 문제를 해결한 날 작은 빌드는 3분에서 15분 걸렸어요. Apple도 느린 날이 있으니 신고하기 전에 꼬박 하루는 기다려 보세요. Apple의 [Upload builds](https://developer.apple.com/help/app-store-connect/manage-builds/upload-builds) 페이지는 시간을 약속하지 않아요. 빌드는 처리된 뒤에야 App Store Connect에 나타나고, 처리가 끝나면 이메일이 온다고만 해요. 하루가 지나도 이메일도 빌드도 없으면 그만 기다리세요.

기다리는 동안 업로드가 실제로 도착했는지 확인하세요. 최신 `altool`은 업로드 후 delivery UUID를 출력하고, 그 상태도 알려 줘요.

```bash
xcrun altool --upload-app -f App.ipa -t ios --apple-id <app-id> \
  --api-key <key-id> --api-issuer <issuer-id>

xcrun altool --build-status --delivery-id <delivery-uuid> \
  --api-key <key-id> --api-issuer <issuer-id>
```

여기서 `--apple-id`는 로그인 계정이 아니라 App Store Connect에 있는 앱의 숫자 Apple ID예요. API 키를 `~/.appstoreconnect/private_keys/AuthKey_<key-id>.p8`에 두면 `altool`이 찾아요.

## 2단계: Apple Developer Support에 문의하기

Apple의 [Contact Us 페이지](https://developer.apple.com/contact/)로 가서(개발자 Apple ID로 로그인해요) **Distribution**, **TestFlight** 순으로 고르고 이메일을 선택하세요. 첫 답장부터 쓸모 있도록 처음에 모든 정보를 다 주세요. Apple Support와는 영어로 소통하니 템플릿도 영어 그대로 뒀어요. 제가 실제로 보낸 것과 거의 같고, 값은 플레이스홀더예요.

```text
Subject: Builds stuck in Processing since <date> (<app name>, Apple ID <app-id>)

Hello,

Since <date>, every build I upload for <app name> (Apple ID <app-id>, bundle ID
<bundle-id>) stays in Processing in App Store Connect. The oldest has been there
<n> days.

- Upload succeeds every time ("UPLOAD SUCCEEDED"), with Xcode, Transporter and altool.
- No error, no warning and no email from App Store Connect.
- The App Store Connect API shows the buildUploads in state PROCESSING. The build
  never appears under /v1/builds.
- Deleting a stuck upload returns 409 STATE_ERROR.INVALID_STATE.
- Last build that processed normally: <version> (<build>) on <date>.
- What changed since then: <your list>.

Stuck uploads (version, build number, upload time, delivery UUID):
- <version> (<build>), <time>, <delivery-uuid>
- <version> (<build>), <time>, <delivery-uuid>

Could you check why processing doesn't finish, and whether anything in the
binary is blocking it?

Thanks,
<name>
<team ID>
```

![TestFlight 빌드가 Processing에 멈춘 건에 대한 Apple Developer Support 케이스. 2026년 12월 2일, 4일, 6일에 지원 이메일 세 통이 왔지만 해결되지 않음](https://cdn.prosamik.com/blogs/app-store-connect-build-stuck-processing/support-case-20261211.webp)

이메일 세 차례, 해결은 없었어요. 크게 탓할 생각은 없어요. 밖에서 보기엔 제 업로드가 멀쩡했으니까요.

## 3단계: Developer Forums에 글 올리기

[Apple Developer Forums](https://developer.apple.com/forums/)의 [App Store Distribution & Marketing, App Store Connect](https://developer.apple.com/forums/topics/app-store-distribution-and-marketing/app-store-distribution-and-marketing-app-store-connect)에 글을 올리세요. 무슨 일이 일어나는지, 뭘 시도했는지, API에 뭐가 보이는지 쓰면 돼요. 포럼은 공개라서 검색에 노출되면 곤란한 앱 ID는 빼세요.

![2026년 12월 1일부터 App Store Connect 빌드가 Processing에 멈춘 건에 대한 Apple Developer Forums 글. 조회 25회, 답글 없음](https://cdn.prosamik.com/blogs/app-store-connect-build-stuck-processing/forum-post-20261211.webp)

조회 25회, 답글 0개. 그래도 할 가치는 있어요. 그때 이 글이 있었다면 다음 사람은 찾을 수 있었을 테니까요.

## 4단계: Feedback Assistant 리포트 제출하기

[Feedback Assistant](https://feedbackassistant.apple.com/)를 열고(Apple의 [버그 리포트 페이지](https://developer.apple.com/bug-reporting/)에 설명이 있어요) **App Store Connect**와 **Incorrect/Unexpected Behavior**를 고르세요. 앱 이름, Apple ID, 멈춘 빌드 번호, delivery UUID를 적어 주세요.

![App Store Connect 빌드가 Processing에 멈춘 건에 대한 Feedback Assistant 리포트. Apple이 "Unable to diagnose with current information"으로 종료함](https://cdn.prosamik.com/blogs/app-store-connect-build-stuck-processing/feedback-report-20261211.webp)

"Recent Similar Reports: None"은 정직한 답이었어요. 제 버그를 겪는 사람이 아무도 없었던 건, 버그가 제 앱 안에 있었기 때문이에요.

## 돌아간 길: 새 번들 ID

열흘째 되는 날, 새 번들 ID와 새 App Store Connect 앱 레코드를 만들어 같은 앱을 올렸어요. 멈췄어요.

이 테스트로 알 수 있는 건 하나뿐이에요. 문제가 예전 앱 레코드에 묶여 있지 않다는 것. 문제가 바이너리 안에 있다면 새 번들 ID는 같은 바이너리를 새 장소로 옮길 뿐이에요. 레코드 자체를 의심할 이유가 없다면 이 단계는 건너뛰세요.

## 5단계: 직접 디버깅하기

12월 11일에 원인을 찾은 게 이 단계였어요. 다음에도 이 순서대로 할 거예요.

### 업로드가 정말 도착했는지 확인하기

먼저 업로드 문제부터 배제하세요. App Store Connect API로 업로드별 파일 목록을 볼 수 있어요.

```text
GET /v1/apps/{app-id}/buildUploads                 # state: PROCESSING or COMPLETE
GET /v1/buildUploads/{upload-id}/buildUploadFiles  # assetDeliveryState per file
GET /v1/builds?filter[app]={app-id}                # the build only appears after processing
```

멈춘 업로드의 파일들(`.ipa`, `DTAppAnalyzerExtractorOutput` zip, 에셋 설명 XML)은 모두 `assetDeliveryState`가 `COMPLETE`였고, 정상 앱과 파일 구성도 똑같았어요. 즉 파일은 Apple에 도착했어요. 멈춘 건 그다음, 처리 과정 안에서였어요.

이걸 대신 폴링해 주는 작은 Python 스크립트예요. `pip install pyjwt cryptography`가 필요해요.

```python
import time, jwt, requests

KEY_ID, ISSUER, APP_ID = "<key-id>", "<issuer-id>", "<app-id>"
KEY = open("<path-to>/AuthKey_<key-id>.p8").read()

def token():
    now = int(time.time())
    return jwt.encode({"iss": ISSUER, "iat": now, "exp": now + 1200, "aud": "appstoreconnect-v1"},
                      KEY, algorithm="ES256", headers={"kid": KEY_ID})

def get(path):
    r = requests.get("https://api.appstoreconnect.apple.com" + path,
                     headers={"Authorization": f"Bearer {token()}"})
    r.raise_for_status()
    return r.json()

while True:
    for u in get(f"/v1/apps/{APP_ID}/buildUploads?limit=5")["data"]:
        a = u["attributes"]
        print(a.get("cfBundleShortVersionString"), a.get("cfBundleVersion"), a.get("state"))
    time.sleep(60)
```

처리가 끝난 빌드는 `COMPLETE`로 바뀌고 `/v1/builds`에 `processingState` `VALID`로 나타나요. API, 키, 토큰에 대한 자세한 내용은 [API로 App Store Connect 자동화하기](/blogs/launch-ios-app-app-store-connect-api-agent)에 있어요.

### 정상 앱을 대조군으로 쓰기

같은 계정에 있는, Swift 패키지도 이 폴더들도 없는 다른 앱은 같은 날 약 4분 만에 처리됐어요. 이걸로 계정, 계약, 인증서, Apple 장애를 한 번에 배제할 수 있어요. 앱이 하나뿐이라면 아래의 최소 앱이 같은 역할을 해요.

### 고쳤지만 원인은 아니었던 것들

**Swift 패키지 번들의 서명.** App Store 빌드 안에서 Swift 패키지 네 개(RevenueCat, PostHog, ZIPFoundation, PLCrashReporter)의 리소스 번들이 **Apple Development** 인증서로 서명된 걸 발견했어요. 빌드 후 스크립트가 아카이브할 때 개발용 ID로 서명했고, 내보내기 단계에서도 다시 서명하지 않았던 거예요. Release는 처음부터 Apple Distribution으로 서명하도록 바꿨어요.

```yaml
    settings:
      configs:
        Release:
          CODE_SIGN_STYLE: Manual
          CODE_SIGN_IDENTITY: Apple Distribution
          PROVISIONING_PROFILE_SPECIFIER: <profile-name>
```

고칠 가치는 있었어요. 그래도 빌드는 멈춰 있었어요. 스크립트를 통째로 빼면 업로드가 `ITMS-90035`, "Code object is not signed at all"로 바로 실패했어요. 그러니 이 번들들은 서명이 꼭 필요하고, 올바른 ID로 서명하기만 하면 돼요.

**하나씩 빼 보기.** PostHog를 뺐어요: 여전히 멈춤. `web` 폴더를 뺐어요: 여전히 멈춤. `payload`에서 상용 폰트 네 개를 뺐어요: 여전히 멈춤. 테스트할 때마다 업로드하고 기다려야 하니 하나씩 추측하는 건 너무 느려요. 제대로 된 방법이 필요했어요.

### 최소 앱으로 이분 탐색하기

방법은 이래요. **같은 번들 ID와 같은 서명**으로 화면 하나짜리 작은 SwiftUI 앱을 만들어 올려요. 처리되면 계정과 앱 레코드는 문제없어요. 그다음 실제 앱의 절반을 다시 넣어 올리고, 어느 쪽 절반이 멈추는지 봐요. 계속 반으로 나눠요.

XcodeGen을 쓰면 최소 앱은 몇 줄이면 돼요. `sources`에 폴더를 넣었다 뺐다 하면서 다시 생성하면 돼요.

```yaml
name: MinimalProbe
options:
  bundleIdPrefix: app.example
  deploymentTarget:
    iOS: "18.0"
targets:
  MinimalProbe:
    type: application
    platform: iOS
    sources:
      - path: Sources                 # one ContentView with a Text
      - path: Resources/payload       # the folder under test
        type: folder
        buildPhase: resources
    info:
      path: Info.plist
      properties:
        CFBundleDisplayName: Probe
        UILaunchScreen: {}
        ITSAppUsesNonExemptEncryption: false
    settings:
      base:
        PRODUCT_BUNDLE_IDENTIFIER: app.example.myapp   # the real app's bundle ID
        DEVELOPMENT_TEAM: <team-id>
        CURRENT_PROJECT_VERSION: "1000"                 # a new, higher build number each upload
        MARKETING_VERSION: "1.0"
```

XcodeGen을 써 본 적이 없다면 [AI 코딩 에이전트와 XcodeGen 쓰는 법](/blogs/xcodegen-ai-coding-agent-project-yml)에서 `project.yml`, 폴더 참조, 터미널 서명을 다뤄요.

그날 저녁의 테스트 빌드 전체예요.

| 테스트 빌드 | 결과 |
|---|---|
| 최소 앱, 화면 하나 | 처리됨 (그날 저녁 약 15분, 그날은 3분에서 15분 사이로 들쭉날쭉) |
| 최소 앱, Sign in with Apple 제외 | 처리됨 |
| 최소 앱 + 모든 Swift 패키지 + 서명 스크립트 | 처리됨 (약 7분) |
| 최소 앱 + Info.plist 키, 개인정보 매니페스트, 에셋 카탈로그 | 처리됨 (약 11분) |
| 최소 앱 + 실제 리소스 전부 (web, payload, plist, assets) | **멈춤** |
| 최소 앱 + `web` 폴더만 | 처리됨 |
| 최소 앱 + `payload` 폴더만 | **멈춤** |
| 최소 앱 + payload의 폰트만 | **멈춤** |
| 최소 앱 + 폰트를 뺀 payload | **멈춤** |
| 최소 앱 + payload 전체 내용, 폴더 이름을 `bundle-data`로 변경 | 약 4분 만에 처리됨 |
| 최소 앱 + 텍스트 파일 하나만 든 `payload` 폴더 | **멈춤** |

Viral Captions 앱으로도 최소 빌드를 올렸어요. 약 3분 만에 처리됐으니 그 앱 레코드도 정상이었어요.

![TestFlight 테스트 빌드의 이분 탐색 트리: 패키지, Info.plist, web 폴더는 처리됐고, payload라는 이름의 폴더가 들어간 빌드는 모두 Processing에 멈춤](https://cdn.prosamik.com/blogs/app-store-connect-build-stuck-processing/bisect-tree-20261211.webp)

흥미로운 건 "payload"를 둘로 나눈 줄이에요. 폰트만 넣어도 멈췄고, 폰트를 뺀 나머지를 넣어도 멈췄어요. 두 절반이 모두 실패하면 문제는 보통 안에 든 내용이 아니라 둘이 공유하는 것에 있어요. 여기서는 폴더 이름이었어요. 마지막 두 테스트가 양쪽에서 확인해 줬어요. 같은 35개 파일도 다른 이름이면 처리됐고, 텍스트 파일 하나라도 `payload`라는 이름이면 멈췄어요.

## 왜 payload라는 이름의 폴더일까

`.ipa`는 사실 zip이에요. 안에는 `.app`을 담은 `Payload/`라는 최상위 폴더가 있어요. 제 폴더 참조는 같은 이름(소문자)의 폴더를 앱 바로 안에 하나 더 넣고 있었어요.

```text
App.ipa
  Payload/
    App.app/
      payload/        <- mine
      web/
      ...
```

![.ipa 안에는 Payload/App.app이 있어서, 앱 안에 payload라는 폴더가 있으면 Processing에 멈추고, 같은 파일을 bundle-data로 이름만 바꾸면 몇 분 만에 처리됨](https://cdn.prosamik.com/blogs/app-store-connect-build-stuck-processing/ipa-payload-clash-20261211.webp)

처음에는 이분 탐색에서 나온 제 추론일 뿐이었어요. 이제는 Apple이 확인해 줬어요.

### Apple의 답변

수정하고 며칠 뒤, Apple App Store 팀이 멈춘 빌드에 대해 이메일을 보냈어요. 기술적인 부분을 그대로 옮기면 이래요.

> Each app bundle contains a folder of web assets named "payload" next to the executable. Our processing fails on a folder with that name in any capitalization, because it mistakes the folder for an archive layout.
>
> Please rename the folder in both apps, e.g. to web-assets. You also need to update anything in the app that refers to the old name. You can then upload new builds.

실제로 의미하는 바는 이래요.

- **문제는 내용이 아니라 이름이에요.** 이분 탐색 결과와 맞아요. `payload`라는 폴더에 텍스트 파일 하나만 넣어도 멈췄고, 다른 이름으로 바꾼 35개 파일은 모두 처리됐어요.
- **대소문자는 상관없어요.** 실행 파일 옆의 `payload`, `Payload`, `PAYLOAD` 모두 문제를 일으키니, 대소문자만 바꾸는 걸로는 안 돼요.
- **실패는 Apple 파이프라인 안에서 일어나요.** 빌드는 Processing에 머물고, 업로드 도구는 성공이라고 하고, 오류 이메일도 오지 않아요. 그래서 제 쪽에서는 아무 문제도 안 보였어요.
- **이름 변경이 수정의 전부예요.** 다른 이름 아무거나 고르고, 폴더를 이름으로 찾는 코드를 고치세요.

## 해결 방법

폴더 이름을 바꾸고 참조하는 곳을 고치세요. `project.yml`은 이렇게요.

```yaml
    sources:
      - path: Resources/bundle-data     # was Resources/payload
        type: folder
        buildPhase: resources
```

Swift는 이렇게요.

```swift
let root = Bundle.main.url(forResource: "bundle-data", withExtension: nil)
let presets = Bundle.main.url(forResource: "bundle-data/caption-presets", withExtension: "json")
```

그다음 평소처럼 `xcodegen generate`, 아카이브, 내보내기, 업로드를 하면 돼요. 이름을 바꿔서 실제 앱 두 개를 다시 빌드해 올렸어요. 모든 패키지, 웹 렌더러, 폰트 전부가 들어간 영상 편집 앱 풀 버전이, 열흘 동안 아무 반응이 없던 끝에 업로드부터 유효한 TestFlight 빌드가 되기까지 약 2분 걸렸어요.

업로드 전에 빌드를 확인하려면 앱 최상위에 뭐가 있는지 나열해 보세요.

```bash
unzip -l App.ipa | awk '{print $4}' | grep -E '^Payload/[^/]+\.app/[^/]+/?$' | sort -u
```

`Payload/App.app/payload/`(또는 패키징 폴더처럼 보이는 이름)가 보이면 이름을 바꾸세요.

## 처리를 멈추게 하는 다른 원인들

제 원인은 드문 경우였어요. 아래는 더 흔히 보고되는 원인이니 같이 확인해 보세요. 확실한 답이라기보다 살펴볼 곳으로 생각하세요.

- **대기 중인 계약.** App Store Connect의 '비즈니스'를 열고 새 유료 앱 계약이나 프로그램 계약이 있으면 동의하세요. Account Holder가 해야 해요.
- **빌드 번호 재사용**, 또는 같은 버전에 이미 올린 번호보다 낮은 번호.
- **수출 규정 준수 정보 누락.** Info.plist에 `ITSAppUsesNonExemptEncryption`을 설정하세요. 안 하면 빌드가 App Store Connect에서 답변을 기다려요(이 경우는 Processing이 아니라 "Missing Compliance"로 표시돼요).
- **중첩 코드의 잘못된 서명 ID**: 프레임워크, 익스텐션, 패키지 번들이 개발용으로 서명된 경우.
- **번들 안의 이상한 것들:** 심볼릭 링크, 엄청나게 많은 파일, 특이한 문자가 든 파일 이름, 또는 저처럼 패키징 이름과 겹치는 폴더 이름.
- **앱 익스텐션이나 Watch 앱**의 번들 ID나 버전이 메인 앱과 맞지 않는 경우.
- **Apple 장애.** Apple의 시스템 상태 페이지에서 App Store Connect와 TestFlight를 확인하세요.
- **아무 문제도 없는 경우.** 바쁜 날도 있어요. 24시간 기다리는 게 그래서예요.

## 보너스 교훈: TestFlight가 개발 빌드를 덮어써요

이분 탐색 중에 놀란 점이 하나 있었어요. 테스트 빌드 일부가 TestFlight를 통해 제 폰에 설치되면서 Xcode로 설치해 둔 개발 빌드를 대체해 버렸어요. 같은 번들 ID라면 빌드 번호가 더 높은 TestFlight 빌드가 로컬 설치를 이겨요. 실제 번들 ID로 테스트 빌드를 돌린다면 로컬 개발 빌드의 빌드 번호를 최신 테스트 빌드 이상으로 올리거나, TestFlight에서 그 앱의 자동 업데이트를 끄세요. 테스터 설정은 [TestFlight 사용법](/blogs/how-to-use-testflight-for-ios-app-testing)에 있어요.

## 처음에 막혔던 것들

| 한 일 | 도움이 안 된 이유 |
|---|---|
| 앱 두 개가 실패해서 App Store Connect가 고장 났다고 단정함 | 두 앱이 같은 새 폴더를 공유하고 있었음 |
| Support, 포럼, Feedback Assistant의 답을 기다림 | 밖에서 보면 업로드는 정상이었고, 같은 버그를 겪는 사람도 없었음 |
| 새 번들 ID와 앱 레코드를 만듦 | 문제는 바이너리 안에 있었고, 그대로 따라옴 |
| 하나씩 뺌 (PostHog, web 폴더, 폰트) | 느렸고, 이름은 매번 그대로였음 |
| 패키지 서명 스크립트를 뺌 | `ITMS-90035`로 업로드 실패, 이 번들들은 서명이 필요함 |

## 문제 해결

| 증상 | 가능한 원인 | 할 일 |
|---|---|---|
| "UPLOAD SUCCEEDED"인데 몇 시간이 지나도 TestFlight에 빌드가 없음 | 아직 처리 중이거나 멈춤 | `buildUploads` 상태를 확인하고 하루를 꼬박 기다리기 |
| `buildUploads`가 계속 `PROCESSING`, 파일은 `COMPLETE` | 전달은 됐지만 처리가 멈춤 | 같은 번들 ID의 최소 앱으로 이분 탐색 |
| 삭제하면 `409 STATE_ERROR.INVALID_STATE` | 처리 중인 업로드는 취소할 수 없음 | 그대로 두고 새 빌드 번호로 올리기 |
| 계정의 모든 앱이 멈춤 | 계약, 장애, 또는 모든 앱이 공유하는 변경 | 비즈니스, 시스템 상태, 바뀐 것 순으로 확인 |
| 최근 변경한 앱만 멈춤 | 바이너리 안의 무언가 | 그 변경을 이분 탐색 |
| `ITMS-90035` "Code object is not signed at all" | 중첩 번들이 서명되지 않음 | 서명하기, App Store 빌드는 Apple Distribution으로 |
| 새 번들 ID도 멈춤 | 문제가 바이너리와 함께 이동함 | 레코드 바꾸기는 그만, 이분 탐색 시작 |
| TestFlight 빌드가 개발 빌드를 대체함 | TestFlight의 빌드 번호가 더 높음 | 로컬 빌드 번호 올리기 |

## 보안

- **`.p8` 키는 저장소에도 채팅에도 넣지 마세요.** 스크립트에는 경로만 넘기고 `.gitignore`에 `*.p8`을 넣으세요.
- **글을 올리기 전에 ID를 가리세요.** 케이스 ID, Feedback 번호, 앱 ID는 공개할 필요가 없어요. 위 스크린샷에서도 가렸어요.
- **테스트 빌드도 진짜 빌드예요.** 실제 번들 ID로 올린 최소 앱은 TestFlight에 추가될 수 있어요. 테스터를 추가하지 말고 심사에도 제출하지 마세요.
- **개발용 ID로 출시하지 마세요.** App Store 빌드의 중첩 번들이 어떤 인증서로 서명됐는지, 각 `.bundle`과 `.framework`에 `codesign -dvv`를 돌려 확인하세요.

## AI 에이전트로 작업한다면

이분 탐색은 지루하고 정확해야 하는 일이라 에이전트에게 잘 맞아요.

- 최소 `project.yml`, 다시 넣을 항목 목록, 그리고 규칙을 주세요. 업로드 한 번에 변경 하나, 매번 새 빌드 번호.
- `altool`과 API 키 플래그로 업로드하게 하고, 위 스크립트로 `buildUploads`를 폴링하게 하세요.
- 빌드가 끝날 때마다 제 것과 같은 형태로 결과 표를 갱신하게 하세요.
- 두 절반이 모두 실패하면 바로 멈추고 보고하라고 하세요. 공통점을 봐야 한다는 신호니까요.
- 키 경로는 환경 변수에 두어서 키가 절대 출력되지 않게 하세요.

## 에이전트로 테스트하기

```text
My App Store Connect builds are stuck in Processing. In this repo:
1) List what changed in the Xcode project, resources and signing since the git
   tag <last-good-tag>. 2) Archive and export the app, then list the top level of
   the .app inside the .ipa with unzip -l, and flag any folder whose name matches
   an .ipa packaging folder (Payload, payload, Symbols, SwiftSupport).
3) Run codesign -dvv on every .bundle and .framework inside the .app and report
   which certificate signed each one. 4) Don't upload anything. Report each step
   as OK or the exact problem.
```

## 자주 묻는 질문

### App Store Connect 처리는 얼마나 걸려야 하나요?

보통 몇 분이에요. 제 작은 테스트 빌드는 같은 날 3분에서 15분 걸렸어요. Apple은 상한을 공개하지 않아요. [Upload builds](https://developer.apple.com/help/app-store-connect/manage-builds/upload-builds) 페이지에는 처리가 끝나면 이메일이 온다고만 나와 있어요. 하루가 지나도 이메일이 없으면 멈춘 걸로 보세요.

### 업로드는 성공했다는데 왜 TestFlight에 빌드가 안 나타나나요?

업로드와 처리는 별개의 단계예요. "Upload succeeded"는 Apple이 파일을 받았다는 뜻일 뿐이에요. `GET /v1/apps/{id}/buildUploads`를 확인해서 상태가 계속 `PROCESSING`이면 파일은 도착했고 처리가 아직 안 끝난 거예요. 빌드는 처리가 끝나야 `/v1/builds`에 나타나요.

### Processing에 멈춘 빌드를 취소하거나 삭제할 수 있나요?

제가 찾아본 바로는 안 돼요. API로 멈춘 업로드를 삭제하면 `409 STATE_ERROR.INVALID_STATE`가 돌아왔어요. 대신 더 높은 빌드 번호로 새 빌드를 올리세요.

### 새 번들 ID를 쓰면 Processing에 멈춘 빌드가 해결되나요?

문제가 앱 레코드에 있을 때만요. 문제가 바이너리 안에 있으면 새 번들 ID에서도 똑같이 멈춰요. 제 경우가 그랬어요.

### 폴더 이름 하나가 정말 App Store Connect 처리를 멈출 수 있나요?

네, Apple도 확인해 줬어요. 앱 실행 파일 옆에 `payload`라는 폴더가 있으면 대소문자와 상관없이 처리가 실패해요. Apple의 처리 과정이 그 폴더를 아카이브 구조로 착각하기 때문이에요. 제 경우엔 텍스트 파일 하나만 들어 있어도 모든 빌드가 멈췄고, 같은 파일을 `bundle-data`에 넣으면 약 4분 만에 처리됐어요.

### Apple Developer Support가 원인을 찾아 줄까요?

결국엔 찾아 줄 수도 있어요. 그 열흘 동안 Support는 원인을 짚지 못했고, Feedback Assistant도 진단할 수 없다며 제 리포트를 종료했어요. 제가 직접 고치고 며칠 지나서야 Apple App Store 팀이 정확한 원인을 이메일로 알려 줬어요. 그러니 문의는 하되, 동시에 이분 탐색을 시작하세요. 직접 하는 이분 탐색이 답변보다 빠를 수 있어요.

## 다음 단계

지금 빌드가 멈춰 있다면 열흘째가 아니라 오늘 0단계를 하세요. 업로드와 상태 확인을 스크립트로 하려면 [API로 App Store Connect 자동화하기](/blogs/launch-ios-app-app-store-connect-api-agent)를, 최소 테스트 앱은 [AI 코딩 에이전트와 XcodeGen 쓰는 법](/blogs/xcodegen-ai-coding-agent-project-yml)을, 빌드가 다시 잘 돌기 시작하면 [TestFlight 사용법](/blogs/how-to-use-testflight-for-ios-app-testing)을 읽어 보세요. 이 모든 일의 시작이 된 폴더는 [Subclip](subclip:inline-asc-processing) iPhone 앱 뒤에 있는 오프라인 렌더러의 것이었어요.
