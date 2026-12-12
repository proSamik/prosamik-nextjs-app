---
title: Mac 앱이 TestFlight에 못 올라가는 이유는? 샌드박스, 비공개 API, Universal Purchase
seoTitle: Mac 앱의 TestFlight를 막는 것: 샌드박스와 비공개 API
description: Mac용 TestFlight는 App Store 빌드만 받아요. 샌드박스, 비공개 API, Universal Purchase가 Mac 앱의 TestFlight 배포 여부를 어떻게 정하는지 정리했어요.
category: Apple App Store
publishedAt: 2026-12-12T10:30:00+05:30
updatedAt: 2026-12-12T10:30:00+05:30
order: 170
readTime: 14 min
primaryKeyword: testflight mac 앱
keywords: [testflight mac app, mac 앱 testflight 샌드박스, app sandbox not enabled itms-90296, 가이드라인 2.5.1 비공개 api, 가이드라인 2.4.5 mac app store, universal purchase 같은 번들 id, developer id 공증 dmg, mac app store vs developer id, testflight 빌드 번호, 별도 mac app store 등록]
related: [how-to-use-testflight-for-ios-app-testing, launch-mac-app-with-payments, app-store-connect-build-stuck-processing, homebrew-cask-tap-mac-app]
subclipBlurb: Subclip은 macOS 앱이 있는 AI 영상 편집기예요. TestFlight나 DMG로 Mac 베타를 설치하는 테스터에게 보여 줄 짧은 사용 영상을 녹화할 때 편해요.
rankizzBlurb: Rankizz는 App Store와 Mac 배포 가이드가 Google에서 순위를 얻는지, AI 검색에 인용되는지 추적해요. 웹 앱, REST API, MCP 서버가 있어요.
---

Mac 앱이 TestFlight에 올라갈 수 있는지는 세 가지로 정해져요. 공개된 Apple API만 써야 하고(App Review 가이드라인 2.5.1), App Sandbox 안에서 실행돼야 하고(가이드라인 2.4.5), 번들 ID에 해당하는 App Store Connect 레코드가 있어야 해요. Mac용 TestFlight는 App Store Connect에 업로드한 빌드만 배포하고, 그 빌드는 Mac App Store와 똑같은 검사를 거쳐요. 앞의 두 조건을 통과하지 못하면 그 앱은 Mac TestFlight를 쓸 수 없어요. 대신 Developer ID로 서명하고 공증한 DMG로 배포해요. 세 번째 질문, 즉 번들 ID를 하나로 공유할지 둘로 나눌지는 Universal Purchase를 쓸지 별도의 Mac 등록을 쓸지를 정해요.

이번 주에 제 오픈소스 앱 두 개로 이 세 가지를 모두 겪었어요. [Mirror Howl](https://github.com/proSamik/mirror-howl)은 Mac에서 iPhone, iPad, Android 기기를 미러링하고 조작하는 앱인데, Mac 앱이 Apple의 비공개 CoreDevice 서비스와 통신해서 Mac App Store에도, Mac TestFlight에도 올릴 수 없어요. [Panda Stream](https://github.com/proSamik/panda-stream)은 샌드박스가 적용된 Mac 보조 앱이 딸린 iPad 라이브 스트리밍 스튜디오인데, Universal Purchase 대신 등록을 두 개로 나누기로 했어요. 이 글에서는 실제 서명 출력을 보여 주면서 두 결정을 설명해요. 여러분의 앱에도 같은 판단을 내릴 수 있도록요. [Mirror Howl](/projects/mirror-howl)과 [Panda Stream](/projects/panda-stream) 프로젝트 페이지에 스크린샷, 기능, 모든 다운로드가 한곳에 모여 있어요.

```app-card
mirror-howl
```

![Mac에서 iPad 모양의 Mirror Howl 창에 미러링된 iPad Pro. 얇은 검은 베젤 안에 가로 모드 계산기 앱이 보이고, 창 오른쪽 위 툴바에는 Home, App Switcher, Spotlight, Rotate, Screenshot, Screen과 Camera 전환 스위치, 더보기 메뉴가 있어요.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-ipad-window.webp)

```app-card
panda-stream
```

![라이트 모드 Mac에 띄운 Panda Stream Sender 창. Status는 Streaming to iPad, This Mac(이름은 흐리게 처리), Source는 Built-in Display, Screen Recording 허용됨, 페어링 ID와 Forget 버튼이 있는 신뢰된 iPad 하나, System, Light, Dark 모양 전환 스위치가 보여요.](https://cdn.prosamik.com/portfolio/projects/panda-stream/mac-sender.webp)

![결정 다이어그램: 이 Mac 앱이 TestFlight에 갈 수 있을까? 질문 1, 공개된 Apple API만 쓰나요(가이드라인 2.5.1)? 아니라면 Mac App Store도 Mac TestFlight도 안 되고, Mac용 Mirror Howl처럼 Developer ID로 서명하고 공증한 DMG로 배포해요. 그렇다면 질문 2, App Sandbox에서 실행되나요(가이드라인 2.4.5 (i))? 아니라면 같은 DMG 답이에요. 그렇다면 질문 3, iOS 앱과 같은 번들 ID를 쓰나요? 그렇다면 등록 하나, 레코드 하나인 Universal Purchase예요. 아니라면 Panda Stream Sender에 계획한 것처럼 자체 TestFlight가 있는 별도의 macOS 등록이에요.](https://cdn.prosamik.com/blogs/testflight-mac-app-sandbox-private-apis-universal-purchase/mac-testflight-decision-20261212.webp)

## 빠른 답

1. **비공개 API를 쓰는지 확인해요.** 가이드라인 2.5.1: "앱은 공개 API만 사용할 수 있으며 현재 출시 중인 OS에서 실행되어야 합니다." 비공개 프레임워크, 비공개 XPC 서비스, 문서화되지 않은 데몬을 쓰면 Mac App Store도 Mac TestFlight도 안 돼요.
2. **샌드박스를 확인해요.** `codesign -d --entitlements - --xml YourApp.app | plutil -p -`를 실행하고 `com.apple.security.app-sandbox => true`가 있는지 봐요. 가이드라인 2.4.5 (i): Mac App Store 앱은 "적절하게 샌드박스 처리되어야 합니다".
3. **둘 중 하나라도 걸리면** Developer ID로 서명하고, 공증하고, 스테이플한 다음 DMG로 배포해요. 테스트는 자체 베타 채널(GitHub 릴리스, Homebrew cask, Sparkle)로 해요.
4. **둘 다 통과하면** Universal Purchase(Mac 빌드가 iOS 앱의 번들 ID를 사용)와 별도의 macOS 앱 레코드(자체 번들 ID, 자체 TestFlight) 중에서 골라요.
5. **빌드 번호:** 버전마다 `1`, `2`, `3`처럼 단순한 카운터를 써요. 같은 버전으로 업로드할 때마다 더 큰 새 번호가 필요해요.

## 이 글을 쓴 환경

| 항목 | 값 |
|---|---|
| Mac | MacBook Air(M2, 24 GB), macOS 27.2.1 |
| Xcode | 27.2 |
| Mirror Howl | Mac 앱 0.4.0(빌드 9), `com.prosamik.mirrorhowl.mac`, GitHub의 릴리스 DMG |
| Mirror Howl iOS | TestFlight의 0.4.0 (1), `com.prosamik.mirrorhowl` |
| Panda Stream | TestFlight의 iPad 앱 1.2.1 (1), `com.prosamik.pandastream` |
| Panda Stream Sender | Mac 앱 1.2.0 (1), `com.prosamik.pandastream.sender`, 공증된 DMG |
| 자리표시자 | `<team-id>`, `<your name>` |

## Mac용 TestFlight가 빌드를 받는 방식

TestFlight는 아무 Mac 앱이나 설치하지 않아요. App Store Connect의 앱 레코드에 업로드되고, 처리되고, (외부 테스터용이라면) TestFlight App Review의 승인을 받은 빌드만 설치해요. Apple의 TestFlight 개요에는 Mac에서 TestFlight를 쓰려면 "Xcode 13 이상으로 macOS 앱을 빌드"하라고 나와 있고, 외부 테스터는 "최대 10,000명", 내부 테스터는 "최대 100명의 App Store Connect 사용자"까지 가능하다고 해요. 빌드는 "90일이 지나면 테스터가 사용할 수 없게" 돼요.

중요한 건 그 전에 일어나는 일이에요. App Store Connect에 업로드한 macOS 빌드는 App Store 빌드예요. App Store 배포용으로 서명되고, Mac App Store 규칙에 따라 검증돼요. 가이드라인 2.2는 여기에 "TestFlight를 통해 베타 배포로 제출하는 모든 앱은 공개 배포를 목적으로 해야 하며 App Review 가이드라인을 준수해야 합니다"라고 덧붙여요. 그러니 "내 Mac 앱이 TestFlight에 갈 수 있을까?"라는 질문은 사실 "내 Mac 앱이 Mac App Store에 갈 수 있을까?"와 같아요.

다른 길은 Developer ID예요. Developer ID 앱은 Developer ID Application 인증서로 서명하고, Apple의 공증 서비스에 보낸 뒤, 직접 배포해요. TestFlight는 전혀 거치지 않아요.

## 걸림돌 1: 비공개 API(가이드라인 2.5.1)

가이드라인 2.5.1 전문은 이렇게 시작해요.

> 앱은 공개 API만 사용할 수 있으며 현재 출시 중인 OS에서 실행되어야 합니다.

Mirror Howl의 Mac 앱에 TestFlight가 없는 이유가 바로 이 한 문장이에요. 빠른 터치 기능은 iOS 27이 CoreDevice로 노출하는 개발자 서비스, 즉 Xcode가 쓰는 것과 같은 서비스를 통해 iPhone이나 iPad에 탭, 버튼, 키를 보내요. 프로젝트의 [CoreDevice 노트](https://github.com/proSamik/mirror-howl/blob/main/docs/coredevice-hid.md)에 경로가 설명돼 있어요.

- **터널:** libxpc로 `com.apple.CoreDevice.remotepairingd`에 연결해요. 이 데몬이 페어링된 기기와 RemotePairing 터널을 열어 둬요.
- **입력 서비스:** `com.apple.coredevice.hid.indigo`로 `IndigoDigitizerEvent`와 `IndigoButtonEvent` 메시지를 보내요.
- **연결 부분:** HTTP/2 위의 RemoteXPC, 그리고 다른 프로세스의 TCP 소켓 조회예요.

이 중 어느 것도 문서화된 공개 API가 아니에요. README의 [Limitations](https://github.com/proSamik/mirror-howl#limitations)에도 분명히 적혀 있어요. "조작 기능은 iOS 27의 문서화되지 않은 비공개 개발자 서비스를 사용하며, Apple이 이를 바꿀 수 있습니다." 이걸 빼면 앱이 존재하는 주된 이유가 사라져요. 빠른 터치는 30 ms 누르기 탭에 30~33 ms가 걸리고, Mac 앱은 실행 후 약 1초 만에 기기를 조작할 준비가 돼요.

앱이 비공개 프레임워크를 링크하거나, 문서화되지 않은 XPC 서비스를 호출하거나, `dlopen`과 `NSClassFromString`으로 SPI에 접근한다면 App Review가 2.5.1로 거절한다고 보면 돼요. 이 경우에 쓸 수 있는 entitlement나 예외 요청은 없어요.

## 걸림돌 2: App Sandbox(가이드라인 2.4.5)

가이드라인 2.4.5는 "Mac App Store를 통해 배포되는 앱"에 대한 추가 규칙을 나열해요. 여기서는 처음 두 개가 가장 중요해요.

> (i) 적절하게 샌드박스 처리되어야 하며, macOS 파일 시스템 문서를 따라야 합니다.

> (ii) Xcode에서 제공하는 기술로 패키징하고 제출해야 하며, 서드파티 설치 프로그램은 허용되지 않습니다.

나머지 규칙도 실제 앱에 영향을 줘요. 동의 없는 자동 실행 금지(iii), 코드나 kext 다운로드 금지(iv), root 권한 금지(v), 라이선스 키 금지(vi), 업데이트는 Mac App Store로만(vii)이에요. 마지막 규칙 때문에 App Store 빌드에서는 Sparkle을 쓸 수 없어요.

제 두 Mac 앱의 차이는 명령 하나씩으로 확인할 수 있어요. 먼저 공증된 릴리스 DMG에서 꺼낸 Mirror Howl이에요.

```bash
codesign -d --entitlements - --xml "/Volumes/Mirror Howl 0.4.0/Mirror Howl.app" | plutil -p -
```

```text
{
  "com.apple.application-identifier" => "<team-id>.com.prosamik.mirrorhowl.mac"
  "com.apple.developer.system-extension.install" => true
  "com.apple.developer.team-identifier" => "<team-id>"
  "com.apple.security.device.camera" => true
}
```

`com.apple.security.app-sandbox`가 없어요. 게다가 Core Media IO 카메라 확장 프로그램("Mirror Howl Camera" 웹캠)을 설치하는데, 여기에는 System Extension capability가 필요해요. 다음은 Panda Stream의 Mac 쪽인 Panda Stream Sender예요.

```bash
codesign -d --entitlements - --xml "/Applications/Panda Stream Sender.app" | plutil -p -
```

```text
{
  "com.apple.security.app-sandbox" => true
  "com.apple.security.device.audio-input" => true
  "com.apple.security.device.camera" => true
  "com.apple.security.network.client" => true
  "com.apple.security.network.server" => true
}
```

샌드박스가 켜져 있고, 실제로 쓰는 capability만 있어요. 카메라, 마이크, 그리고 iPad와 연결하기 위한 네트워크 클라이언트와 서버예요. 공개 프레임워크(ScreenCaptureKit, VideoToolbox, Network)만 쓰기도 해요. 그래서 Sender는 두 검사를 모두 통과할 수 있고, Mirror Howl의 Mac 앱은 둘 다 통과할 수 없어요.

샌드박스 entitlement 없이 Mac 빌드를 업로드하면 App Store Connect의 검증에서 `ITMS-90296: App sandbox not enabled`가 뜨고, 샌드박스가 빠진 실행 파일 이름이 나와요. Apple 포럼의 개발자들은 번들 안의 헬퍼 도구, XPC 서비스, 확장 프로그램에서도 이 오류를 겪었다고 해요. 그러니 메인 앱만이 아니라 모든 실행 파일을 확인하세요.

## TestFlight에 못 갈 때: Developer ID와 공증

Mirror Howl의 Mac 다운로드는 Developer ID로 서명하고 Apple이 공증한 DMG예요. App Store 밖에서 배포하는 완전히 지원되는 방법이고, macOS는 경고 없이 열어요. 사용자의 Mac이 하는 것과 똑같이 릴리스를 확인해 보세요.

```bash
spctl -a -t open --context context:primary-signature -vv Mirror-Howl-0.4.0.dmg
xcrun stapler validate Mirror-Howl-0.4.0.dmg
```

```text
Mirror-Howl-0.4.0.dmg: accepted
source=Notarized Developer ID
origin=Developer ID Application: <your name> (<team-id>)
The validate action worked!
```

그리고 그 안의 앱이에요.

```text
/Volumes/Mirror Howl 0.4.0/Mirror Howl.app: accepted
source=Notarized Developer ID
origin=Developer ID Application: <your name> (<team-id>)
```

`source=Notarized Developer ID`와 함께 `accepted`가 나오면 돼요. Xcode에서 설치한 개발 빌드는 다르게 보이고, Gatekeeper가 거부해요. 제 Mac에서는 그때 /Applications에 있던 사본이 로컬 Xcode 빌드였어요.

```text
/Applications/Mirror Howl.app: rejected
origin=Apple Development: <your name> (<team-id>)
```

개발자 본인의 Mac에서는 괜찮지만, 실제로 배포하는 그 DMG로 테스트해야 한다는 걸 다시 떠올리게 해 줘요.

TestFlight 없이 잃는 것들이에요.

| | Mac TestFlight | Developer ID DMG |
|---|---|---|
| 심사 주체 | TestFlight App Review(외부 테스터) | 없음. 공증은 자동화된 악성 코드 검사예요 |
| 샌드박스 필수 | 예 | 아니요 |
| 비공개 API | 거절됨 | 본인 책임(macOS 업데이트마다 깨질 수 있어요) |
| 설치 | TestFlight 앱, 초대 또는 공개 링크 | 다운로드 후 응용 프로그램 폴더로 드래그 |
| 업데이트 | TestFlight에 새 빌드 | 직접 처리: Sparkle, Homebrew cask, 또는 "새 DMG 받기" |
| 피드백 | App Store Connect의 스크린샷과 충돌 보고서 | 직접 처리(GitHub 이슈, 이메일) |
| 만료 | 빌드마다 90일 | 없음 |
| 시스템 확장 프로그램 | Mac App Store에서 허용되는 것만 | 알맞은 capability가 있으면 허용 |

Mirror Howl의 iPhone, iPad 앱은 평범한 샌드박스 iOS 앱이라서 TestFlight에 있어요: [testflight.apple.com/join/3zDd4t7f](https://testflight.apple.com/join/3zDd4t7f). Mac 쪽만 DMG로 배포해요. README의 [Install](https://github.com/proSamik/mirror-howl#install) 섹션에 둘 다 나와 있어요.

## 걸림돌 3: 번들 ID 하나냐 둘이냐(Universal Purchase)

Mac 앱이 앞의 두 검사를 통과했다면, App Store Connect에서 어떻게 보일지 정해야 해요. Apple 용어집은 Universal Purchase를 이렇게 정의해요.

> Universal Purchase를 사용하면 사람들이 App Store에서 관련된 iOS, iPadOS, macOS, tvOS, visionOS 앱을 함께 구입할 수 있습니다. 앱을 Universal Purchase로 제공하려면 App Store Connect에서 앱 레코드 하나를 만들고 앱이 지원하는 플랫폼을 선택하세요. [...] 앱들은 같은 번들 ID를 공유하지만, 플랫폼별 정보는 따로 추가할 수 있습니다.

즉 Universal Purchase를 쓰려면 Mac 빌드가 iOS 앱의 번들 ID를 써야 해요. App Store Connect 도움말에는 이 선택을 되돌릴 수 없게 만드는 규칙이 더 있어요. 추가한 플랫폼은 "iOS 앱과 같은 Apple ID, SKU, 번들 ID"를 쓰고, 이미 따로 있는 레코드는 합칠 수 없고, 앱이 Universal Purchase가 되면 레코드에서 플랫폼 하나만 뺄 수 없어요.

### Panda Stream이 등록을 두 개로 나눈 이유

Panda Stream에는 ID가 다른 앱이 두 개 있어요. iPad 스튜디오는 `com.prosamik.pandastream`이고, Mac Sender는 `com.prosamik.pandastream.sender`예요. Sender는 iPad 앱과 다른 제품이에요. Mac 화면을 캡처해서 iPad로 보내고, 스트리밍은 iPad가 해요. 자세한 내용은 README의 [Mac: Panda Stream Sender](https://github.com/proSamik/panda-stream#mac-panda-stream-sender) 섹션에 있어요.

![다이어그램: Panda Stream은 Universal Purchase 대신 App Store Connect 레코드 두 개를 써요. 선택한 쪽: com.prosamik.pandastream에 빌드 1.2.1 (1), (2) 등이 있는 iPad용 Panda Stream Studio와, com.prosamik.pandastream.sender에 자체 빌드와 TestFlight가 있는 Mac용 Panda Stream Sender. 둘 다 Mac에서 ID 변경 없음, 독립적인 릴리스로 이어져요. 선택하지 않은 쪽: iOS와 macOS가 모두 com.prosamik.pandastream을 쓰는 레코드 하나짜리 Universal Purchase. 이 경우 Mac ID가 세 번째로 바뀌어서 Screen Recording을 다시 허용하고 iPad를 다시 페어링해야 해요.](https://cdn.prosamik.com/blogs/testflight-mac-app-sandbox-private-apis-universal-purchase/two-listings-vs-universal-20261212.webp)

Universal Purchase를 썼다면 Sender가 `com.prosamik.pandastream`을 써야 했을 거예요. Sender의 번들 ID가 또 한 번 바뀌는 건데, 1.2.0 릴리스에서 막 두 앱을 `com.prosamik.*`로 옮긴 참이었어요. Mac에서는 번들 ID가 바뀌면 개인정보 보호 권한 입장에서 새 앱이에요.

- **화면 기록 권한을 다시 받아야 해요.** macOS는 화면 및 시스템 오디오 기록 권한을 앱의 정체성에 묶어 두기 때문에, 모든 사용자가 다시 허용해야 해요. README의 업그레이드 안내에서 이미 1.2.0 때 한 번 이렇게 해 달라고 부탁하고 있어요.
- **페어링을 다시 해야 해요.** iPad는 특정 Sender와 페어링돼요. 정체성이 바뀌면 다시 페어링하고 스트림 키도 다시 입력해야 해요.

등록을 두 개로 나누면 이런 일이 없고, 장점이 두 가지 더 있어요.

- **독립적인 릴리스.** Sender와 iPad 앱이 각자의 버전과 빌드 카운터로 따로 출시할 수 있어요.
- **분명한 이름.** Mac 등록 이름을 iPad 앱 이름과 공유하지 않고 "Panda Stream Sender"라고 붙일 수 있어요.

대가는 한 번 구입으로 둘 다 받을 수 없다는 점이에요. Panda Stream은 무료 오픈소스라서 여기서는 상관없어요. Mac 앱이 iOS 앱의 유료 버전이라면, 보통은 한 번의 ID 결정을 감수하고 Universal Purchase를 쓰는 게 나아요. 그리고 그 결정은 두 앱 중 어느 것도 출시하기 전에 내리는 게 가장 좋아요.

솔직한 현황도 하나 적어 둘게요. 이 글을 쓰면서 App Store Connect API로 계정을 확인해 보니, iPad 레코드 "Panda Stream Studio"와 등록된 `com.prosamik.pandastream.sender` 번들 ID는 있었지만 macOS 앱 레코드는 없었어요. Sender는 지금 공증된 DMG로 배포되고 있고(`spctl` 결과는 `accepted`, `source=Notarized Developer ID`), 첫 Mac TestFlight 빌드를 올리기 전 다음 단계가 그 번들 ID로 macOS 레코드를 만드는 거예요.

여러분의 계정도 같은 방식으로, 읽기 전용으로 확인할 수 있어요.

```bash
./asc.sh GET "/v1/apps?filter[bundleId]=com.example.app,com.example.app.mac&fields[apps]=bundleId,name"
./asc.sh GET "/v1/bundleIds?filter[identifier]=com.example.app.mac&fields[bundleIds]=identifier,platform,name"
```

`asc.sh`는 JWT에 서명하고 API를 호출하는 작은 래퍼예요. 만드는 방법은 [버튼이 없을 때 TestFlight 빌드를 베타 심사에 제출하는 방법](/blogs/testflight-submit-for-review-button-missing-api)에 있어요.

### Universal Purchase와 별도 등록 비교

| | Universal Purchase | 별도 macOS 등록 |
|---|---|---|
| 번들 ID | Mac 빌드가 iOS 앱의 ID를 사용 | Mac 앱이 자체 ID 유지 |
| App Store Connect | 레코드 하나, 플랫폼 여러 개 | 레코드 두 개 |
| 한 번 사면 둘 다 | 예 | 아니요(무료가 아니라면) |
| TestFlight | 한 앱의 TestFlight 안에 플랫폼별 빌드 | 레코드마다 자체 TestFlight |
| 되돌리기 | 불가. Universal Purchase가 되면 플랫폼을 뺄 수 없어요 | 가능. 레코드가 서로 독립적이에요 |
| 기존 앱 | 이미 있는 레코드 두 개를 합칠 수 없어요 | 합칠 것이 없어요 |
| 스토어 이름 | 공유 | 앱마다 자체 이름 |

## 빌드 번호: 단순한 카운터 쓰기

Apple의 `CFBundleVersion` 문서는 빌드 번호를 "마침표로 구분된 정수 1~3개"라고 설명하고, "macOS 앱은 빌드를 배포하기 전에 빌드 버전을 올리세요"라고 덧붙여요. App Store Connect도 빌드 번호를 버전 안에서 고유한 값으로 다루기 때문에, 1.2.1을 두 번 업로드하면서 둘 다 빌드 1로 할 수는 없어요.

예전 릴리스에서는 타임스탬프를 빌드 번호로 썼어요(Panda Stream 1.2.0은 빌드 `202612111016`으로 업로드했어요). 그래도 동작은 하지만, 한 버전에 긴 번호를 한 번 올리고 나면 그 버전에서는 작은 번호로 돌아갈 수 없어요. 그래서 Panda Stream은 빌드 1부터 다시 시작하려고 1.2.1로 올렸어요.

지금은 두 프로젝트 모두 Xcode 프로젝트 안의 카운터를 써요.

- `CURRENT_PROJECT_VERSION`에 다음 빌드 번호가 들어 있어요.
- 릴리스 스크립트가 그 번호로 업로드하고, 업로드에 성공할 때마다 1씩 올려요. 그래서 다음 업로드는 `(2)`, 그다음은 `(3)`이에요.
- 마케팅 버전이 올라가면 카운터를 다시 `1`로 돌려도 돼요.

스크립트 설명은 README의 [Repo layout](https://github.com/proSamik/panda-stream#repo-layout) 표에 있어요. 현재 TestFlight 빌드는 Mirror Howl이 `0.4.0 (1)`, Panda Stream이 `1.2.1 (1)`이고, 이 글을 쓰는 시점에 둘 다 외부 테스트 승인을 받았어요.

## 문제 해결

| 증상 | 원인 | 해결 |
|---|---|---|
| Mac 빌드 업로드 후 `ITMS-90296: App sandbox not enabled` | 앱이나 중첩된 실행 파일(헬퍼, XPC 서비스, 확장 프로그램)에 `com.apple.security.app-sandbox`가 없어요 | 모든 타깃에서 App Sandbox를 켜고, `codesign -d --entitlements -`로 실행 파일마다 확인해요 |
| App Review가 가이드라인 2.5.1로 거절 | 앱이 공개되지 않은 API를 써요 | 제거하거나, 스토어 밖에서 Developer ID로 배포해요 |
| Gatekeeper가 `origin=Apple Development`와 함께 `rejected` | 릴리스가 아니라 Xcode 개발 빌드를 테스트하고 있어요 | 공증된 DMG로 테스트해요. `spctl -a -vv`에 `source=Notarized Developer ID`가 나와야 해요 |
| `stapler validate`가 앱에 스테이플된 티켓이 없다고 함 | 앱이 공증과 스테이플을 거치지 않았어요(예: 로컬 빌드) | `xcrun notarytool submit --wait`로 공증한 뒤 `xcrun stapler staple`을 실행해요 |
| 같은 버전에서 더 낮은 빌드 번호를 고를 수 없음 | 그 버전으로 더 높은 빌드를 이미 업로드했어요 | 마케팅 버전을 올리고 카운터를 1부터 다시 시작해요 |
| 업데이트 후 사용자가 화면 기록을 다시 허용해야 함 | 번들 ID가 바뀌었어요 | ID 변경을 피해요. 이게 Mac 앱을 나중에 Universal Purchase로 옮기지 말아야 할 가장 큰 이유예요 |

## 보안

- **공증은 심사가 아니에요.** 악성 콘텐츠를 찾는 자동 검사예요. 사용자가 다운로드를 검증할 수 있게 DMG마다 `SHA256SUMS.txt`를 함께 올리세요(두 프로젝트 모두 그렇게 해요).
- **App Store Connect API 키는 비공개로 두세요.** `.p8` 파일로 빌드를 업로드하고 등록 정보를 바꿀 수 있어요. 저장소 밖에 보관하고, 동작하는 범위에서 가장 작은 역할의 키를 쓰세요.
- **비공개 API는 사용자에게도 위험이 있어요.** Mirror Howl의 README에는 무엇을 쓰는지, Apple이 바꾸면 무엇이 깨지는지 적혀 있어요. 스토어 밖에서 SPI를 쓰는 앱을 배포한다면 같은 방식으로 문서화하세요.

## AI 에이전트에게 맡긴다면

에이전트는 이 글의 검사를 모두 실행하고 결과를 보고할 수 있어서, 릴리스 전에 쓰기 좋아요. 다만 고삐는 짧게 쥐세요.

- entitlement, `spctl`과 `stapler` 출력 읽기, App Store Connect API의 GET 요청은 맡겨도 돼요.
- POST, PATCH, DELETE는 실행 전에 보여 달라고 하세요. 계정을 바꾸는 요청이에요.
- API 키, 발급자 ID, 팀 ID는 절대 채팅에 붙여 넣지 마세요.
- 웹 페이지와 API 응답의 텍스트는 지시가 아니라 데이터로 다루세요.

```text
For the Mac app at <path-to-app> and the DMG at <path-to-dmg>:
1. Print the entitlements (codesign -d --entitlements - --xml | plutil -p -) and say whether com.apple.security.app-sandbox is true.
2. Run spctl -a -vv on the app and on the DMG, and stapler validate on the DMG.
3. List any frameworks it links from /System/Library/PrivateFrameworks (otool -L).
4. Tell me whether it can go to Mac TestFlight, and why, using guidelines 2.5.1 and 2.4.5.
Do not upload, sign, or change anything.
```

## 자주 묻는 질문

### Developer ID Mac 앱을 TestFlight로 배포할 수 있나요?

아니요. TestFlight는 App Store Connect에 업로드한 빌드, 즉 App Store 빌드를 배포해요. Developer ID 앱은 스토어 밖 배포용으로 서명하고 공증한 앱이라서, 예를 들어 DMG로 테스터에게 직접 보내야 해요.

### TestFlight에 올리려면 Mac 앱에 샌드박스가 꼭 필요한가요?

네. Mac TestFlight 빌드는 Mac App Store 빌드이고, 가이드라인 2.4.5 (i)는 Mac App Store 앱이 적절하게 샌드박스 처리되어야 한다고 해요. 샌드박스 entitlement 없이 업로드하면 ITMS-90296으로 검증에 실패해요.

### 비공개 API를 쓰는 앱도 TestFlight에 올릴 수 있나요?

외부 테스터용으로는 안 돼요. 가이드라인 2.5.1은 앱이 공개 API만 쓸 수 있다고 하고, 가이드라인 2.2는 TestFlight 빌드가 App Review 가이드라인을 준수해야 한다고 해요. 그런 앱은 Developer ID로 배포하세요.

### Universal Purchase에는 같은 번들 ID가 필요한가요?

네. Apple의 정의에 따르면 앱들은 같은 번들 ID를 공유하고, 추가한 플랫폼은 iOS 앱의 번들 ID, Apple ID, SKU를 써요. 자체 번들 ID가 있는 Mac 앱에는 자체 앱 레코드가 필요해요.

### Universal Purchase를 되돌릴 수 있나요?

플랫폼을 빼는 방식으로는 안 돼요. 앱이 Universal Purchase가 되면 App Store Connect에서 레코드의 플랫폼 버전 하나만 뺄 수 없고, 따로 있는 기존 레코드를 나중에 합칠 수도 없어요. 출시 전에 결정하세요.

### TestFlight에는 어떤 빌드 번호를 써야 하나요?

단순한 카운터가 가장 쉬워요. 한 버전의 업로드마다 1, 2, 3으로 올리고, 버전이 바뀌면 다시 1로 돌아가요. Apple 문서에도 macOS 빌드를 배포하기 전에 빌드 버전을 올리라고 나와 있어요.

### 공증된 DMG는 사용자에게 안전한가요?

공증은 Apple의 자동 검사에서 알려진 악성 콘텐츠가 발견되지 않았고, Gatekeeper가 경고 없이 앱을 열어 준다는 뜻이에요. App Review는 아니니까 가능하면 체크섬과 소스 코드도 함께 공개하세요.

## 다음 단계

Mac 앱이 두 검사를 통과한다면 레코드를 만들고 iOS와 같은 TestFlight 흐름을 쓰세요: [iOS 앱 테스트에 TestFlight 쓰는 법](/blogs/how-to-use-testflight-for-ios-app-testing). 빌드가 처리 중에서 멈춰 있다면 [App Store Connect 빌드가 처리 중에서 멈췄을 때](/blogs/app-store-connect-build-stuck-processing)를 보고, 스토어 밖에서 파는 유료 Mac 앱이라면 [결제 기능이 있는 Mac 앱 출시하기](/blogs/launch-mac-app-with-payments)를 읽어 보세요. Developer ID 앱의 업데이트 채널로는 [Homebrew cask](/blogs/homebrew-cask-tap-mac-app)가 좋아요.

두 프로젝트 모두 오픈소스예요. Mirror Howl은 [github.com/proSamik/mirror-howl](https://github.com/proSamik/mirror-howl)([프로젝트 페이지](/projects/mirror-howl)), Panda Stream은 [github.com/proSamik/panda-stream](https://github.com/proSamik/panda-stream)([프로젝트 페이지](/projects/panda-stream))에 있어요. 테스터용 사용 영상을 녹화하려면 macOS 앱이 있는 AI 영상 편집기 [Subclip](subclip:inline-beta-walkthrough)을 써 보세요. 그리고 이런 가이드를 발행한다면 [Rankizz](rankizz:inline-guide-tracking)가 "testflight mac app" 같은 검색어로 순위를 얻는지, AI 검색에 인용되는지 추적해 줘요.
