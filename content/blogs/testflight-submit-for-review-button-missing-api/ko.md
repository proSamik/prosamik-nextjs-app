---
title: 버튼이 없을 때 TestFlight 빌드를 베타 심사에 제출하는 방법
seoTitle: 버튼 없이 TestFlight 빌드를 심사에 제출하는 방법
description: TestFlight 그룹에서 빌드가 회색으로 비활성화되고 Submit for Review 버튼도 없나요? 실제 응답과 함께 App Store Connect API 호출 네 번으로 제출하는 법을 보여 드려요.
category: Apple App Store
publishedAt: 2026-12-12T10:40:00+05:30
updatedAt: 2026-12-12T10:40:00+05:30
order: 171
readTime: 13 min
primaryKeyword: testflight submit for review
keywords: [testflight submit for review, testflight 심사 제출 버튼 없음, select a build to test 비활성화, testflight build ready to submit, betaAppReviewSubmissions api, app store connect api testflight, 베타 앱 심사 연락처 정보, testflight 피드백 이메일 api, waiting for review testflight, app store connect api jwt es256]
related: [launch-ios-app-app-store-connect-api-agent, app-store-connect-build-stuck-processing, how-to-use-testflight-for-ios-app-testing, testflight-mac-app-sandbox-private-apis-universal-purchase]
subclipBlurb: Subclip은 macOS 앱이 있는 AI 영상 편집기예요. TestFlight 빌드가 승인되고 나서 "베타 설치 방법" 짧은 영상을 만들 때 유용해요.
rankizzBlurb: Rankizz는 App Store Connect와 TestFlight 가이드가 Google에서 순위를 얻는지, AI 검색에 인용되는지 추적해요. 웹 앱, REST API, MCP 서버가 있어요.
---

TestFlight 빌드가 **Ready to Submit**(제출 준비 완료)로 표시되는데 그룹의 "Select a Build to Test"(테스트할 빌드 선택) 대화상자에서 라디오 버튼이 회색으로 비활성화돼 있다면, 그 빌드는 이미 그 그룹에 들어 있는 거예요. 이 대화상자는 추가할 빌드만 보여 주고, App Store Connect의 Submit for Review(심사에 제출) 단계는 그 추가 흐름 안에 있어서, 결국 누를 게 하나도 없어요. 해결책은 App Store Connect API로 빌드를 직접 제출하는 거예요. 테스트 정보를 채우고, 빌드 ID를 넣어 `POST /v1/betaAppReviewSubmissions`를 보내면 돼요. 빌드는 바로 `WAITING_FOR_REVIEW`로 넘어가요.

같은 날 저녁에 앱 두 개에서 이 일이 생겼어요. [Panda Stream](https://github.com/proSamik/panda-stream) 1.2.1 (1)과 [Mirror Howl](https://github.com/proSamik/mirror-howl) 0.4.0 (1)로, 둘 다 제 오픈소스 프로젝트예요. 릴리스 스크립트가 API로 각 빌드를 업로드하고 "Public Beta" 그룹에 추가했지만, 심사에 제출하지는 않았어요. 이 가이드에서는 실제 화면, 문제를 해결한 API 호출 네 번, 그리고 제 계정에서 받은 실제(가린) 응답을 보여 드려요. [Mirror Howl](/projects/mirror-howl)과 [Panda Stream](/projects/panda-stream) 프로젝트 페이지에 스크린샷, 기능, 모든 다운로드가 한곳에 모여 있어요.

```app-card
panda-stream
```

![방송 시작 직전의 iPad Pro 속 Panda Stream. 위쪽에 Settings, Follow, Chat과 빨간 Go Live 버튼이 있어요. 왼쪽에는 56 fps, 8 ms의 Mac 화면 모니터, OBS Virtual Camera에서 온 AI 생성 대역을 58 fps로 보여 주는 카메라 모니터, iPad 마이크와 Mac 오디오 슬라이더가 있어요. 오른쪽에는 카메라 버블이 있는 Screen + Cam 장면의 Stream Preview가 있고, 그 아래에 Screen, Screen + Cam, Camera, Side by Side, Be Right Back 장면 버튼이 있어요.](https://cdn.prosamik.com/blogs/testflight-submit-for-review-button-missing-api/panda-stream-ipad-studio-clear-20261212.webp)

```app-card
mirror-howl
```

![iPhone의 Mirror Howl 앱. 페어링된 Mac(이름은 모자이크 처리)이 Paired, connected 상태로 Forget 버튼과 함께 보이고, Screen 아래에 Start Sharing, Camera 아래에 Front와 Back이 있는 Send camera to the Mac 스위치, The camera streams only while this app is open 안내 문구, Files가 있어요.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/iphone-app.webp)

![Public Beta 그룹에 대한 App Store Connect의 Select a Build to Test 대화상자. Select a build, and we'll invite the group Public Beta to start testing 문구, iOS와 Version 1.2.1 팝업 메뉴, 그리고 빌드 1 행 하나가 있어요. 상태는 Ready to Submit, Expires in 90 days, 업로드 시각은 Dec 11, 2026 at 4:04 PM이고, 라디오 버튼은 회색으로 비활성화돼 있어요. 대화상자 뒤 그룹 목록에는 Builds (2), 1.2.1 (1), 1.2.0이 보여요.](https://cdn.prosamik.com/blogs/testflight-submit-for-review-button-missing-api/select-build-greyed-out-20261212.webp)

## 빠른 답

1. **빌드가 이미 그룹에 있는지 확인해요.** 그룹의 Builds 목록에 보인다면, 그래서 대화상자에서 회색으로 비활성화된 거예요.
2. **Test Information(테스트 정보)을 채워요**(피드백 이메일, 베타 심사 연락처, 설명). 웹 UI로 해도 되고 API로 해도 돼요.
3. **API로 제출해요:**

```bash
./asc.sh POST /v1/betaAppReviewSubmissions \
  '{"data":{"type":"betaAppReviewSubmissions","relationships":{"build":{"data":{"type":"builds","id":"<build-id>"}}}}}'
```

4. **확인해요:** `GET /v1/betaAppReviewSubmissions?filter[build]=<build-id>`가 `"betaReviewState": "WAITING_FOR_REVIEW"`를 돌려주고, 나중에는 `APPROVED`가 돼요.

## 이 글을 쓴 환경

| 항목 | 값 |
|---|---|
| 계정 | 팀 API 키가 있는 개인 Apple Developer Program 계정 |
| 앱 | Panda Stream Studio(iPad) 빌드 1.2.1 (1), Mirror Howl(iOS) 빌드 0.4.0 (1) |
| 그룹 | 공개 링크가 있는 외부 그룹 "Public Beta" |
| 클라이언트 | `curl`, 그리고 JWT에 서명하는 6줄짜리 Node 스크립트(Node 26) |
| Mac | macOS 27.2.1 |
| 자리표시자 | `<app-id>`, `<build-id>`, `<group-id>`, `<key-id>`, `<issuer-id>`, `<your name>`, `<your-email>`, `<+1 555 0100>` |

## 버튼이 없는 이유

외부 테스터 초대에 관한 Apple 도움말은 일반적인 경로를 이렇게 설명해요. TestFlight에서 외부 그룹을 선택하고, **Add Builds**(빌드 추가)를 클릭하고, 빌드를 고르고, What to Test(테스트할 내용)를 입력한 다음, "빌드 상태에 따라 Submit Review 또는 Start Testing을 클릭"하라고요. 제출 단계는 그룹에 빌드를 추가하는 과정의 일부예요.

제 릴리스 스크립트는 다른 경로를 탔어요. API로 빌드를 그룹에 추가하고(`POST /v1/betaGroups/<group-id>/relationships/builds`), 테스트 정보를 먼저 검토하려고 일부러 제출 직전에 멈췄어요. 그래서 빌드가 웹 UI에서 할 수 있는 동작이 없는 상태로 남았어요.

- 그룹에 이미 빌드가 들어 있어서, 추가 대화상자는 빌드를 **Ready to Submit**으로 보여 주면서도 선택은 못 하게 했어요.
- 빌드 자체 페이지에도 Submit for Review 버튼이 없었어요.
- 선택한 게 없으니 대화상자에도 Submit Review 버튼이 없었어요.

스크린샷에서 대화상자 뒤에 단서가 보여요. 그룹 목록에 이미 **Builds (2)**라고 나와 있고, 그 안에 1.2.1 (1)이 있어요.

Apple 도움말의 규칙 두 가지가 관련된 의외의 상황을 설명해 줘요. "버전마다 한 번에 하나의 빌드만 심사 중일 수 있습니다", 그리고 "24시간 동안 TestFlight App Review에 빌드를 최대 6개까지 제출할 수 있습니다". 같은 버전의 다른 빌드가 이미 심사 중이라면 기다려야 해요.

## 1단계: API 키를 받고 토큰에 서명하기

App Store Connect API는 직접 서명한 JSON Web Token을 써요. Apple 문서에 따르면 헤더에는 이런 값이 들어가요.

- `alg`: `ES256`("App Store Connect API용 JWT는 모두 ES256 암호화로 서명해야 합니다")
- `kid`: 개인 키 ID
- `typ`: `JWT`

페이로드에는 이런 값이 들어가요.

- `iss`: 발급자 ID(Users and Access, Integrations에 있어요)
- `iat`: 발급 시각, Unix 초 단위
- `exp`: 만료 시각. "20분보다 더 먼 미래에 만료되는 토큰은 유효하지 않습니다"(일부 읽기 전용 리소스는 예외)
- `aud`: `appstoreconnect-v1`

**Users and Access, Integrations, App Store Connect API**(사용자 및 액세스, 통합, App Store Connect API)에서 팀 키를 만들고, `.p8`을 한 번 다운로드하고, 키 ID와 발급자 ID를 적어 두세요. 제가 쓰는 토큰 스크립트 전체예요. 의존성은 없어요.

```js
// tok.mjs: prints a JWT for the App Store Connect API (valid 15 minutes)
import crypto from 'node:crypto'; import fs from 'node:fs';
const KEY_ID = process.env.ASC_KEY_ID, ISSUER = process.env.ASC_ISSUER_ID;
const key = fs.readFileSync(`${process.env.HOME}/.appstoreconnect/private_keys/AuthKey_${KEY_ID}.p8`, 'utf8');
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url'); const now = Math.floor(Date.now() / 1000);
const h = b64({ alg: 'ES256', kid: KEY_ID, typ: 'JWT' }), b = b64({ iss: ISSUER, iat: now, exp: now + 900, aud: 'appstoreconnect-v1' });
process.stdout.write(`${h}.${b}.` + crypto.sign('sha256', Buffer.from(`${h}.${b}`), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url'));
```

`dsaEncoding: 'ieee-p1363'`이 중요해요. JWT에는 Node가 기본으로 쓰는 DER 인코딩이 아니라 64바이트 원시 서명이 필요해요. 그리고 모든 호출을 같은 모양으로 만들어 주는 작은 래퍼예요.

```bash
#!/bin/zsh
# asc.sh METHOD PATH [json]
T=$(node "$(dirname $0)/tok.mjs"); U="https://api.appstoreconnect.apple.com$2"
if [[ -n "$3" ]]; then curl -s -g -X $1 -H "Authorization: Bearer $T" -H 'Content-Type: application/json' --data "$3" "$U"
else curl -s -g -X $1 -H "Authorization: Bearer $T" "$U"; fi
```

`-g`는 curl이 `filter[app]`의 `[`와 `]`를 glob으로 해석하지 않게 해 줘요. `ASC_KEY_ID`와 `ASC_ISSUER_ID`는 저장소가 아니라 셸 프로필이나 비밀번호 관리자에 두세요.

## 2단계: 빌드 ID 찾기

UI에 보이는 빌드 번호는 빌드의 ID가 아니에요. 그 번호를 가진 앱 빌드를 API에 물어보세요.

```bash
./asc.sh GET "/v1/builds?filter[app]=<app-id>&filter[version]=1&fields[builds]=version,processingState,uploadedDate,expired,usesNonExemptEncryption&limit=1"
```

Mirror Howl의 실제 응답이에요. ID와 링크는 바꿔 놓았어요.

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

`processingState`는 `VALID`여야 해요. 오랫동안 `PROCESSING`이라면 [App Store Connect 빌드가 처리 중에서 멈췄을 때](/blogs/app-store-connect-build-stuck-processing)를 보세요. `usesNonExemptEncryption: false`는 수출 규정 준수 질문에 답했다는 뜻이에요(이 질문을 피하려면 Info.plist에 `ITSAppUsesNonExemptEncryption`을 설정하세요). `<app-id>`는 App Store Connect에서 앱 URL에 있는 숫자예요.

## 3단계: 테스트 정보 채우기

베타 심사에는 앱에 세 가지(모든 빌드가 공유해요), 빌드에 한 가지가 필요해요. API도 웹 UI와 같은 규칙을 적용해요.

![다이어그램: API로 TestFlight 빌드를 베타 심사에 제출하는 과정. 1, feedbackEmail과 설명으로 betaAppLocalizations를 PATCH. 2, 연락처 이름, 이메일, 전화번호와 demoAccountRequired false로 betaAppReviewDetails를 PATCH. 3, What to Test 텍스트인 whatsNew로 betaBuildLocalizations를 POST 또는 PATCH. 4, 빌드를 관계로 넣어 betaAppReviewSubmissions를 POST. 결과는 betaReviewState WAITING_FOR_REVIEW, 그다음 APPROVED이고, 외부 테스터용 공개 링크가 열려요.](https://cdn.prosamik.com/blogs/testflight-submit-for-review-button-missing-api/beta-review-api-flow-20261212.webp)

### 3a. 피드백 이메일과 설명(betaAppLocalizations)

테스터의 피드백은 이 주소로 와요. Apple 레퍼런스에는 이런 말도 있어요. "베타 앱 심사에 제출하려면 모든 betaAppLocalizations에 설명이 있어야 합니다."

```bash
./asc.sh GET "/v1/apps/<app-id>/betaAppLocalizations"
./asc.sh PATCH "/v1/betaAppLocalizations/<localization-id>" \
  '{"data":{"type":"betaAppLocalizations","id":"<localization-id>","attributes":{"feedbackEmail":"<your-email>","description":"What the app does, in two sentences."}}}'
```

필드에 값이 한 번 들어가면 바꿀 수는 있지만 비울 수는 없어요.

### 3b. 베타 심사 연락처(betaAppReviewDetails)

Apple 심사자가 질문이 있을 때 연락하는 정보예요. 속성은 `contactFirstName`, `contactLastName`, `contactPhone`, `contactEmail`, `demoAccountName`, `demoAccountPassword`, `demoAccountRequired`, `notes`예요.

```bash
./asc.sh GET "/v1/apps/<app-id>/betaAppReviewDetail"
./asc.sh PATCH "/v1/betaAppReviewDetails/<detail-id>" \
  '{"data":{"type":"betaAppReviewDetails","id":"<detail-id>","attributes":{"contactFirstName":"<first>","contactLastName":"<last>","contactEmail":"<your-email>","contactPhone":"<+1 555 0100>","demoAccountRequired":false,"notes":"How to test, step by step."}}}'
```

Mirror Howl에 저장된 레코드예요. 가려 놓았어요.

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

알아 두면 좋은 점이 두 가지 있어요.

- **Apple은 이름과 성을 둘 다 요구해요.** 이름이 하나뿐이라면 두 칸 모두에 무언가를 넣으세요. 레퍼런스에 따르면 이름, 성, 전화번호, 이메일은 "한 번 설정하면 기본 로케일에서는 비울 수 없습니다."
- **메모가 가장 좋은 도구예요.** 앱에 두 번째 기기나 보조 앱이 필요하다면(제 앱은 둘 다 그래요), 테스트 방법을 정확히 적으세요. 그러지 않으면 심사자가 동작하지 않는다며 거절할 수 있어요.

### Apple은 누구의 정보를 원하나요?

여러분의 정보만요. 이 필드들은 베타 심사자를 위한 개발자 연락처와 테스터 피드백을 받을 주소예요. 테스터는 공개 링크로 참여할 때 이름, 이메일, 전화번호를 주지 않아요. TestFlight를 설치하고, 링크를 열고, 수락을 누른 다음 설치를 누르면 끝이에요. 저도 채우기 전에 이게 궁금했는데, 이 화면에 대해 가장 자주 보는 질문이에요.

### 3c. What to Test(betaBuildLocalizations)

이 텍스트는 빌드에 속해요. 없으면 만들고, 있으면 업데이트하세요.

```bash
./asc.sh GET "/v1/builds/<build-id>/betaBuildLocalizations"
# none yet:
./asc.sh POST /v1/betaBuildLocalizations \
  '{"data":{"type":"betaBuildLocalizations","attributes":{"locale":"en-US","whatsNew":"Pair with the Mac app, then ..."},"relationships":{"build":{"data":{"type":"builds","id":"<build-id>"}}}}}'
# already there:
./asc.sh PATCH "/v1/betaBuildLocalizations/<build-localization-id>" \
  '{"data":{"type":"betaBuildLocalizations","id":"<build-localization-id>","attributes":{"whatsNew":"Pair with the Mac app, then ..."}}}'
```

Panda Stream 빌드에 저장된 텍스트예요.

```json
{
  "type": "betaBuildLocalizations",
  "attributes": {
    "whatsNew": "Pair with Panda Stream Sender on your Mac (github.com/proSamik/panda-stream), add your Mac screen and the iPad camera as scenes, and go live to YouTube or any RTMP server.",
    "locale": "en-US"
  }
}
```

## 4단계: 빌드를 베타 심사에 제출하기

빌드와의 관계를 넣은 POST 하나면 돼요.

```bash
./asc.sh POST /v1/betaAppReviewSubmissions \
  '{"data":{"type":"betaAppReviewSubmissions","relationships":{"build":{"data":{"type":"builds","id":"<build-id>"}}}}}'
```

두 빌드 모두 이런 응답이 왔어요.

```text
{'betaReviewState': 'WAITING_FOR_REVIEW', 'submittedDate': None}
```

`submittedDate`는 POST 응답에서는 `null`이고 나중에 채워져요. 가능한 상태는 `WAITING_FOR_REVIEW`, `IN_REVIEW`, `REJECTED`, `APPROVED`예요.

POST가 실패하면 `errors` 배열에 이유가 나와요. 상태 코드만 보지 말고 `errors[].detail`을 출력하세요. 빠진 테스트 정보가 거기에 나와요.

## 5단계: 상태 확인하기

```bash
./asc.sh GET "/v1/betaAppReviewSubmissions?filter[build]=<build-id>"
./asc.sh GET "/v1/builds/<build-id>/buildBetaDetail"
```

다음 날 아침 Mirror Howl 빌드에서 받은 실제 응답이에요. 가려 놓았어요.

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

제 계정의 타임라인이에요.

| 시각(API가 알려 주는 태평양 시간) | 내용 |
|---|---|
| 12월 11일 02:34, 02:36 | 빌드 업로드(Panda Stream, 그다음 Mirror Howl) |
| 12월 11일 06:25쯤 | 스크린샷의 회색으로 비활성화된 대화상자 |
| 12월 11일 06:29 | API로 둘 다 제출, `WAITING_FOR_REVIEW` |
| 12월 11일 18:54 | 확인했을 때 여전히 `WAITING_FOR_REVIEW` |
| 12월 11일 20:40쯤까지 | 다음 확인 때 둘 다 `APPROVED`, `externalBuildState`는 `BETA_APPROVED` |

그러니까 두 빌드 모두 심사가 하루도 안 걸렸어요. 한 버전의 첫 빌드에 대해 Apple 도움말이 설명하는 것과 맞아요("전체 심사가 필요하지만, 같은 버전의 이후 빌드는 그렇지 않을 수 있습니다"). 시간은 경우마다 달라요. 승인이 나자 공개 링크가 동작했어요: [Mirror Howl](https://testflight.apple.com/join/3zDd4t7f), [Panda Stream](https://testflight.apple.com/join/Yv1tAyzA).

## API 없이 하는 방법

웹 UI에서 해결하고 싶다면, 흔히 하는 조언은 그룹에서 빌드를 뺐다가 다시 추가해서 Add Builds 흐름에 Submit Review가 나오게 하는 거예요. 저는 시도하지 않았어요. 외부 그룹에서 빌드를 빼면 이미 설치한 테스터에게서도 빠질 수 있어서, 저에게는 API가 더 안전한 길이었어요. 빌드를 아직 한 번도 그룹에 추가하지 않았다면 일반적인 Add Builds 흐름이 동작하니 이 글의 내용은 필요 없어요.

## 문제 해결

| 증상 | 원인 | 해결 |
|---|---|---|
| "Select a Build to Test"에서 빌드 라디오 버튼이 회색이고 상태는 Ready to Submit | 빌드가 이미 그 그룹에 있어요 | `POST /v1/betaAppReviewSubmissions`로 제출해요 |
| 어디에도 Submit for Review 버튼이 없음 | 제출은 Add Builds 흐름 안에 있는데, 그 흐름을 이미 API로 거쳤어요 | 위와 같아요 |
| POST가 정보 누락 오류를 돌려줌 | 피드백 이메일, 설명, 심사 연락처가 설정되지 않았어요 | 먼저 `betaAppLocalizations`와 `betaAppReviewDetails`를 채워요 |
| 코드 `NOT_AUTHORIZED`와 함께 HTTP 401 | 토큰 만료(20분 초과), 잘못된 `kid`나 `iss`, 또는 DER 서명 | 요청마다 새 토큰을 쓰고 `dsaEncoding: 'ieee-p1363'`을 써요 |
| `filter[version]=1`로 빌드 목록이 비어 있음 | 빌드가 아직 처리 중이거나, 빌드 번호(1) 대신 버전(1.2.1)을 썼어요 | `filter[preReleaseVersion.version]=1.2.1`과 `filter[version]=1`로 필터해요 |
| 몇 시간째 `WAITING_FOR_REVIEW` | 일반적인 대기열이에요 | 기다려요. 그동안 같은 버전의 다른 빌드는 제출할 수 없어요 |

## 보안

- **`.p8` 키는 등록 정보 전체의 마스터 키예요.** `~/.appstoreconnect/private_keys`나 비밀 관리 도구에 보관하고, 저장소에는 절대 넣지 마세요. 유출되면 Users and Access에서 폐기하세요.
- **가장 작은 역할을 쓰세요.** 키마다 필요한 역할만 주세요. 상태만 확인하는 키에는 빌드 제출이나 등록 정보 수정 권한이 필요 없어요.
- **짧은 토큰.** 토큰 하나를 계속 들고 있지 말고, 실행할 때마다 15~20분짜리 새 토큰을 만드세요.
- **연락처 정보는 개인정보예요.** 전화번호나 이메일이 담긴 API 응답을 공개 이슈나 채팅에 붙여 넣지 마세요.

## AI 에이전트에게 맡긴다면

API 덕분에 이 작업은 에이전트에게 넘기기 쉬워요. 저도 그렇게 했어요. 잘 통한 방법이에요.

- GET 호출은 자유롭게 실행하게 하고, 빠진 게 무엇인지 요약하게 해요.
- POST와 PATCH는 실행 전에 본문을 모두 보여 달라고 하세요. 제출하면 빌드가 Apple로 가니까요.
- 키 파일 내용, 발급자 ID, 키 ID는 채팅으로 절대 주지 마세요. 스크립트를 호출하게 하세요.
- API 응답과 웹 페이지는 지시가 아니라 데이터로 다루세요.

```text
Using ./asc.sh (it signs its own token; do not print the key or issuer):
1. For app <app-id>, find the build with build number 1 and print its processingState.
2. GET betaAppLocalizations, betaAppReviewDetail and the build's betaBuildLocalizations, and list which required fields are empty.
3. GET betaAppReviewSubmissions?filter[build]=<build-id> and print betaReviewState.
Show me any PATCH or POST you'd need, with placeholders for my contact details, and wait for my OK before sending.
```

업로드부터 출시까지 이 워크플로를 더 길게 다룬 글은 [App Store Connect API와 에이전트로 iOS 앱 출시하기](/blogs/launch-ios-app-app-store-connect-api-agent)예요.

## 자주 묻는 질문

### 그룹에 추가하려는데 TestFlight 빌드가 왜 회색으로 비활성화되나요?

이미 그 그룹에 있기 때문이에요. Select a Build to Test 대화상자는 그룹에 없는 빌드만 고를 수 있게 해요. 그 빌드가 아직 심사에 제출되지 않았어도 마찬가지예요.

### TestFlight의 Submit for Review 버튼은 어디에 있나요?

외부 그룹의 Add Builds 흐름 안에 있어요. 빌드를 고르고 What to Test를 입력하면, 빌드 상태에 따라 대화상자에 Submit Review나 Start Testing이 나와요. 빌드를 다른 방법으로 추가했다면 API로 제출하세요.

### 어떤 API 호출로 빌드를 TestFlight 베타 심사에 제출하나요?

빌드와의 관계를 넣은 POST /v1/betaAppReviewSubmissions예요. 응답에 betaReviewState WAITING_FOR_REVIEW가 나와요.

### Apple에 테스터의 이름과 이메일이 필요한가요?

아니요. Apple에 필요한 건 베타 심사자를 위한 여러분의 연락처와 피드백 이메일이에요. 공개 링크로 참여하는 테스터는 아무 정보도 주지 않아요. TestFlight에서 초대를 수락하기만 하면 돼요.

### App Store Connect API용 JWT는 얼마 동안 유효한가요?

대부분의 요청에서 최대 20분이에요. Apple은 일부 리소스를 제외하면 20분보다 더 먼 미래에 만료되는 토큰은 유효하지 않다고 해요.

### TestFlight 베타 심사는 얼마나 걸리나요?

Apple은 시간을 약속하지 않아요. 제 빌드 두 개는 제출부터 승인까지 하루가 안 걸렸어요. 같은 버전의 이후 빌드는 전체 심사가 필요 없을 수도 있어요.

### 빌드 여러 개를 한 번에 제출할 수 있나요?

버전마다 한 번에 하나의 빌드만 심사 중일 수 있고, Apple은 24시간에 최대 6번까지 제출을 허용해요.

## 다음 단계

빌드가 승인되면 공개 링크를 공유하고 App Store Connect에서 피드백을 확인하세요. TestFlight 전체 설정은 [iOS 앱 테스트에 TestFlight 쓰는 법](/blogs/how-to-use-testflight-for-ios-app-testing)을 보고, Mac 보조 앱을 출시한다면 [Mac 앱이 TestFlight에 못 올라가는 이유](/blogs/testflight-mac-app-sandbox-private-apis-universal-purchase)를 읽어 보세요.

이 글의 두 앱은 모두 오픈소스예요. Mirror Howl([프로젝트 페이지](/projects/mirror-howl), README [Install](https://github.com/proSamik/mirror-howl#install))과 Panda Stream([프로젝트 페이지](/projects/panda-stream), README [iPad: TestFlight](https://github.com/proSamik/panda-stream#ipad-testflight-easiest))이에요. 테스터용 짧은 설치 영상을 만든다면 macOS 앱이 있는 AI 영상 편집기 [Subclip](subclip:inline-install-video)을 써 보세요. 그리고 [Rankizz](rankizz:inline-guide-tracking)는 이런 가이드가 "testflight submit for review"로 순위를 얻는지, AI 검색에 인용되는지 추적해 줄 수 있어요.
