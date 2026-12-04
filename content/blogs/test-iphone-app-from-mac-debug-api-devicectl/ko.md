---
title: Mac에서 iPhone 앱 테스트하는 법: Debug HTTP API와 devicectl로 AI 에이전트가 QA하게 만들기
seoTitle: Mac에서 iPhone 앱 테스트하기: devicectl과 Debug API
description: xcrun devicectl로 실기기 iPhone 앱을 설치, 실행, 확인하고 DEBUG 전용 HTTP API로 스크린샷을 받아요. AI 에이전트가 직접 QA하게 만드는 방법이에요.
category: Apple App Store
publishedAt: 2026-12-01T02:13:48+05:30
updatedAt: 2026-12-01T02:13:48+05:30
order: 98
readTime: 15 min
primaryKeyword: xcrun devicectl
keywords: [터미널에서 ios 앱 테스트, devicectl 앱 설치, devicectl 실행 인자, devicectl 앱 컨테이너 복사, ai 에이전트 ios 실기기 테스트, ios 디버그 http 서버, iphone 앱 스크린샷 찍기, ios 실행 인자 테스트, devicectl device was not unlocked, xcodebuild generic platform ios]
related: [render-video-wkwebview-iphone-avassetwriter, how-to-test-ios-apps-on-real-iphone, swift-ios-app-mcp-server-wifi, ai-video-agent-self-review-edits]
subclipBlurb: Subclip의 iPhone용 AI Video Editor는 이 방식으로 만들고 QA했어요. Claude Code가 실기기에 빌드를 설치하고, 화면을 열고, 스크린샷을 확인했죠.
rankizzBlurb: Rankizz는 iOS 개발 가이드가 Google에서 상위에 노출되는지, AI 검색에 인용되는지 추적해요. 웹 앱, REST API, MCP 서버를 제공해요.
---

iPhone 앱을 실기기에서 테스트할 때 폰을 직접 터치하거나 UI 테스트 타깃을 만들 필요는 없어요. Mac 터미널만 있으면 돼요. 이 가이드를 끝까지 따라 하면 세 가지가 생겨요. 첫째, 폰에 설치하고, 인자를 넘겨 실행하고, 파일을 주고받는 `xcrun devicectl`. 둘째, Debug 빌드 안에 넣는 작은 HTTP API로, 화면을 열고, 스크린샷을 돌려주고, 테스트 전용 동작을 실행해요. 셋째, Claude Code 같은 AI 에이전트가 호출해서 앱을 직접 QA할 수 있는 한 파일짜리 헬퍼 스크립트예요.

저는 AI Video Editor by Subclip을 이 방식으로 사흘 동안 실제 iPhone 16에서 만들었어요. 설치, 실행, 확인은 대부분 Claude Code가 했어요. [WKWebView 렌더링 글](/blogs/render-video-wkwebview-iphone-avassetwriter)에도 이 방법을 한 단계로 짧게 소개했는데, 이 글은 겪은 함정까지 전부 담은 전체 워크플로예요. 아래의 기기 ID, 토큰, 주소, 번들 ID는 모두 자리표시자예요.

![다이어그램: 왼쪽의 Mac에서는 xcodegen과 xcodebuild(별도의 derived data 경로 사용), 설치, --terminate-existing으로 실행, 더블 대시 뒤에 인자 전달, copy from, copy to, 크래시 로그에 쓰는 xcrun devicectl, 그리고 페어링 파일의 Bearer 토큰을 쓰는 헬퍼 스크립트, curl, AI 에이전트가 동작해요. 오른쪽의 iPhone에서는 Debug 빌드가 실행되고, 앱을 맨 앞에 두고 화면을 켜 두며 자동 잠금을 "안 함"으로 설정해야 해요. 앱 안에서는 48081 포트의 HTTP 서버가 토큰 확인, 프로젝트·프레임·리뷰 라우트, MCP 엔드포인트, 그리고 화면 이동·스크린샷·WebView에서 JavaScript 실행·동영상 가져오기·프로젝트 삭제를 위한 DEBUG 전용 라우트를 제공해요. devicectl은 USB나 Wi-Fi 페어링으로 폰과 통신하고, 헬퍼는 같은 Wi-Fi에서 HTTP로 통신해요.](https://cdn.prosamik.com/blogs/test-iphone-app-from-mac-debug-api-devicectl/mac-iphone-test-rig-diagram-20261201.webp)

## 왜 이렇게 테스트할까

- **시뮬레이터로는 부족했어요.** 이 앱은 WebKit으로 영상을 렌더링하고 카메라로 녹화해요. 둘 다 실기기와 시뮬레이터에서 동작이 달라요. 어차피 실기기 확인이 필요했어요.
- **에이전트는 폰을 터치하지 못해요.** 하지만 셸 명령을 실행하고 이미지를 읽을 수는 있어요. 화면을 열고 JPEG를 돌려주는 명령을 주면, 에이전트가 자기가 만든 UI를 스스로 확인할 수 있어요.
- **빠르게 바뀌는 앱은 UI 테스트를 쓰는 속도가 못 따라가요.** 화면이 하루에도 몇 번씩 바뀌었어요. 디버그 라우트 몇 개는 변화를 따라갔지만, 테스트 스위트는 못 따라갔을 거예요.
- **모든 게 명령이에요.** 확인 하나하나가 셸 한 줄이라, 본인이든 에이전트든 다시 실행하고, 리포트에 붙이고, 스크립트에 넣을 수 있어요.

## 먼저 결론

1. 터미널에서 실기기용으로 빌드해요: `xcodebuild -scheme MyApp -destination 'generic/platform=iOS' -derivedDataPath build/dd -allowProvisioningUpdates build`.
2. 설치하고 실행해요: `xcrun devicectl device install app --device <device-id> build/dd/Build/Products/Debug-iphoneos/MyApp.app`, 이어서 `xcrun devicectl device process launch --device <device-id> --terminate-existing app.example.myapp -- -skipOnboarding 1`.
3. 앱 안에서 Bearer 토큰을 쓰는 작은 HTTP 서버를 로컬 네트워크에 띄우고, `#if DEBUG` 안에 `debug/ui`(화면 이동)와 `debug/screen`(스크린샷) 라우트를 추가해요.
4. 토큰과 주소를 페어링 파일에 쓰고 `devicectl device copy from`으로 읽은 다음, 호출을 `ui <action>`과 `shot <name>`이 있는 스크립트로 감싸요.
5. 테스트용 폰에서는 **자동 잠금**을 **안 함(Never)**으로 두고, 앱을 맨 앞에 유지하고, iPhone 미러링은 닫아요.

## 테스트 환경

| 항목 | 값 |
|---|---|
| Mac | Apple Silicon, macOS 27, Xcode 27.2 커맨드 라인 도구 |
| 폰 | iPhone 16, 개발자 모드 켬, Mac과 페어링됨 |
| 앱 | SwiftUI, Swift 6, XcodeGen으로 만든 프로젝트, iOS 18 이상 |
| 앱 안의 서버 | 48081 포트의 Network.framework 리스너, Bearer 토큰 |
| 에이전트 | 같은 Mac 터미널의 Claude Code |
| 자리표시자 | `<device-id>`, `<phone-ip>`(예: `192.168.x.x`), `<token>`, `app.example.myapp` |

## 1단계: 테스트용 폰 준비하기

두 가지 설정만 해 두면 몇 시간을 아낄 수 있어요.

- **설정 → 디스플레이 및 밝기 → 자동 잠금: 안 함.** 재설치할 때마다 앱이 종료되고, 그 뒤에는 폰이 평소 잠금 타이머를 따라요. 잠긴 폰은 실행을 거부해요.
- **개발자 모드를 켜고, Mac을 신뢰하기.** 아직 안 했다면 [실제 iPhone에서 iOS 앱 테스트하기](/blogs/how-to-test-ios-apps-on-real-iphone)를 참고하세요.

그다음 기기 ID를 찾아요.

```bash
xcrun devicectl list devices
```

폰 이름, 식별자, `available (paired)` 같은 상태가 보여요. 이 식별자를 아래에서 `<device-id>`로 써요. 목록에 폰이 없으면 잠금을 풀고, 케이블을 한 번 연결해서 신뢰 팝업을 승인하세요.

## 2단계: 터미널에서 빌드, 설치, 실행하기

아무 iOS 기기용으로 빌드하고, 빌드 결과물은 직접 정한 폴더에 두세요. 그러면 `.app`이 어디 있는지 늘 알 수 있어요.

```bash
xcodebuild -project MyApp.xcodeproj -scheme MyApp -configuration Debug \
  -destination 'generic/platform=iOS' -derivedDataPath build/dd \
  -allowProvisioningUpdates build 2>&1 | grep -E "error:|BUILD (SUCCEEDED|FAILED)"

xcrun devicectl device install app --device <device-id> build/dd/Build/Products/Debug-iphoneos/MyApp.app
xcrun devicectl device process launch --device <device-id> --terminate-existing \
  app.example.myapp -- -skipOnboarding 1 -testSignedIn 1
```

`BUILD SUCCEEDED`가 나오고, 이어서 `App installed`, 마지막으로 `Launched application with app.example.myapp bundle identifier.`가 보이면 성공이에요. Capability 때문에 프로비저닝 오류로 빌드가 실패한다면, App Store Connect API 키로 서명하는 방법을 다룬 [XcodeGen 글](/blogs/xcodegen-ai-coding-agent-project-yml)을 보세요.

`process launch`에는 알아 둘 점이 세 가지 있어요.

- **앱 인자 앞에 `--`를 붙이세요.** 안 붙이면 devicectl이 `-testSignedIn`을 자기 옵션으로 읽으려다가 종료 코드 7과 `See 'devicectl --help' for more information.`로 실패해요.
- **`--terminate-existing`**은 앱이 이미 실행 중이면 재시작해요. 새 인자가 적용되게 하려고 써요.
- **`--console`**은 앱이 끝날 때까지 앱의 stdout을 터미널에 흘려 줘요. 진행 상황을 출력하는 렌더 테스트 앱에서 썼어요. 백그라운드로 돌리고 로그를 grep하면 돼요.

## 3단계: 실행 인자를 테스트 훅으로 읽기

실행 인자는 앱을 테스트 상태로 만드는 가장 깔끔한 방법이에요. 그 한 번의 실행에만 존재하기 때문이죠. 읽는 방법은 두 가지예요.

```swift
// "-skipOnboarding 1" also lands in UserDefaults' argument domain (not saved to disk).
#if DEBUG
if UserDefaults.standard.bool(forKey: "skipOnboarding") { onboarded = true }
#endif

// A flag without a value: check the raw arguments.
var signedIn: Bool {
    #if DEBUG
    if ProcessInfo.processInfo.arguments.contains("-testSignedIn") { return true }
    #endif
    return auth.isAuthenticated
}
```

최종적으로 남은 훅은 `-skipOnboarding 1`, `-testSignedIn 1`(사용자를 로그인한 상태로 취급), `-seedAnnotation 1`(첫 프로젝트에 그림이 담긴 샘플 지시를 고정), `-appStoreSandbox`(RevenueCat의 테스트 스토어 대신 App Store 샌드박스 사용)예요. 렌더 테스트 앱은 `-fixture <name> -frames 300 -offline 1`을 받았어요.

처음 만든 로그인 훅은 UserDefaults 키를 읽었는데, 저장된 값으로도 켜질 수 있었어요. 그래서 원시 실행 인자를 읽도록 바꿨고, 이제 개발자가 실행할 때만 켜져요. 모든 훅은 `#if DEBUG`로 감싸고, `DEBUG`가 실제로 정의돼 있는지도 확인하세요. XcodeGen에서는 처음에 정의되지 않았어요(8단계).

## 4단계: 앱에 DEBUG 전용 HTTP API 추가하기

이 앱에는 로컬 네트워크의 AI 에이전트용 HTTP 서버가 이미 있었어요(만드는 방법은 [Swift 앱을 MCP 서버로 만들기](/blogs/swift-ios-app-mcp-server-wifi)에 있어요). 테스트 라우트는 같은 Bearer 토큰 뒤에 두고 `#if DEBUG` 안에 넣어요. 그러면 릴리스 빌드에는 존재하지 않아요.

```swift
#if DEBUG
case ("GET", "debug/screen"):
    guard let window = UIApplication.shared.connectedScenes
        .compactMap({ $0 as? UIWindowScene }).flatMap(\.windows).first(where: \.isKeyWindow)
    else { return .error("no window", status: 500) }
    let image = UIGraphicsImageRenderer(bounds: window.bounds).image { _ in
        window.drawHierarchy(in: window.bounds, afterScreenUpdates: true)
    }
    return .data(image.jpegData(compressionQuality: 0.8) ?? Data(), type: "image/jpeg")

case ("POST", "debug/ui"):
    switch body["action"]?.string {
    case "home": app.sheet = nil; app.close()
    case "settings": app.sheet = .settings
    case "tab": NotificationCenter.default.post(name: .debugMainTab, object: body["value"]?.string)
    case "signin": app.sheet = .signIn
    case "dismiss": app.sheet = nil
    case "ask": app.askAI(body["value"]?.string ?? "")
    default: return .error("unknown action", status: 400)
    }
    return .json(#"{"ok":true}"#)
#endif
```

지금 앱에 있는 디버그 라우트와, 각각을 추가한 이유예요.

| 라우트 | 하는 일 | 추가한 이유 |
|---|---|---|
| `POST /api/debug/ui` | 탭, 시트, 화면을 열어요. `ask`, `play`, `pause`, `appearance`, `export`도 가능해요 | 어떤 화면이든 스크린샷을 찍으려고 |
| `GET /api/debug/screen` | 키 윈도우의 JPEG | 폰을 만지지 않고 UI를 확인하려고 |
| `POST /api/debug/js` | 에디터의 WebView에서 JavaScript를 실행하고 결과를 돌려줘요 | `document.hidden` 같은 렌더러 상태를 읽으려고 |
| `POST /api/debug/import-video` | 원시 영상 본문이 새 프로젝트가 돼요. 사진 앱에서 고를 때와 같은 코드를 거쳐요 | 사진 선택기 없이 가져오기를 테스트하려고 |
| `POST /api/debug/delete-project` | id로 프로젝트 하나를 삭제해요 | 테스트 프로젝트를 정리하려고 |
| `GET /api/debug/pick?x=&y=` | 캔버스의 한 지점 아래에 어떤 레이어가 있는지 알려 줘요 | 탭으로 선택하는 기능을 테스트하려고 |

일반 라우트(프로젝트 아웃라인, 렌더링된 프레임, 리뷰 체크, 내보내기 상태)도 테스트에 쓸모가 있었어요. 에이전트가 편집할 때 쓰는 것과 같은 라우트거든요. 손이 닿지 않는 화면이 생길 때마다 디버그 동작을 추가했어요. 탭을 전환하는 훅, 스크롤 동작이 없어서 템플릿 검색어를 넣는 훅, "템플릿 사용"을 실행해서 정확한 오류를 돌려주는 훅이 그런 예예요.

각 동작은 변경을 보내고 바로 응답해요. 스크린샷을 찍기 전에 1~2초 기다려서 애니메이션이 끝나게 하세요.

## 5단계: 폰에서 토큰과 주소 꺼내기

에이전트에게는 폰의 주소와 토큰이 필요해요. 앱은 둘을 Application Support의 페어링 파일에 쓰고, Debug 빌드에서는 devicectl이 읽을 수 있는 Documents에도 써요.

```bash
xcrun devicectl device copy from --device <device-id> \
  --domain-type appDataContainer --domain-identifier app.example.myapp \
  --source Documents/agent-pairing.json --destination ./pairing.json
cat pairing.json   # {"token": "<token>", "port": 48081, "addresses": ["http://<phone-ip>:48081"]}
```

릴리스 빌드는 Documents에 있는 복사본을 지워서, 사용자가 열어 볼 수 있는 폴더에 토큰이 남지 않아요. 같은 `copy from` 명령으로 내보낸 파일(`--source Documents/Exports`)과 크래시 로그도 가져올 수 있어요.

```bash
xcrun devicectl device copy from --device <device-id> --domain-type systemCrashLogs \
  --source / --destination ./crash
ls -t ./crash | grep -i myapp | head -3
```

`.ips` 크래시 파일은 JSON 헤더 한 줄과 JSON 본문으로 이뤄져 있어요. 크래시를 일으킨 스레드의 프레임을 읽으면 원인 심볼을 찾을 수 있어요.

## 6단계: 에이전트가 쓸 헬퍼로 감싸기

작은 스크립트 하나로 API를 에이전트가 틀리기 어려운 명령으로 바꿔요.

```bash
#!/bin/zsh
# ph.sh ui <action> [value] | ph.sh shot <name> | ph.sh get <path> | ph.sh post <path> <json>
B=http://<phone-ip>:48081/api; H="Authorization: Bearer $(cat ~/.myapp-test-token)"; OUT=./shots
case $1 in
  ui)   curl -s -m 20 -H "$H" -X POST $B/debug/ui -d "{\"action\":\"$2\",\"value\":\"$3\"}";;
  shot) curl -s -m 20 -H "$H" $B/debug/screen -o $OUT/$2.jpg && sips -Z 700 $OUT/$2.jpg >/dev/null && echo $OUT/$2.jpg;;
  get)  curl -s -m 30 -H "$H" $B/$2;;
  post) curl -s -m 60 -H "$H" -X POST $B/$2 -d "$3";;
esac
```

700픽셀로 줄이면 모델이 스크린샷을 읽는 비용이 줄어요. 에이전트의 전형적인 확인 과정은 이렇게 생겼어요.

```bash
zsh ph.sh ui tab templates; sleep 2; zsh ph.sh shot templates
zsh ph.sh get projects
zsh ph.sh get "review/layout?start=0&end=5"
```

![디버그 스크린 라우트로 Mac에서 찍은 스크린샷 두 장. 하나는 "Claude connected" 배지, 프롬프트 입력창, 최근 프로젝트, 인기 템플릿이 보이는 앱의 홈 화면이고, 다른 하나는 미리보기, 재생 컨트롤, 텍스트·캡션·모션·영상 트랙이 있는 타임라인, 하단 툴바가 보이는 9:16 토킹 헤드 프로젝트의 에디터예요.](https://cdn.prosamik.com/blogs/test-iphone-app-from-mac-debug-api-devicectl/debug-screen-captures-20261201.webp)

스크린샷은 `drawHierarchy`로 찍기 때문에 사용자가 보는 화면 그대로 담겨요. 한 가지 한계가 있어요. iOS는 이 스냅샷에서 영상과 카메라 레이어를 빼요. 재생과 카메라는 폰에서 직접 눈으로 확인하세요.

## 7단계: copy to로 설치 사이에 데이터 옮기기

번들 ID를 테스트용에서 릴리스용으로 바꾸자 iOS는 컨테이너가 빈 새 앱으로 취급했어요. devicectl로 프로젝트를 옮겼어요.

```bash
xcrun devicectl device copy from --device <device-id> --domain-type appDataContainer \
  --domain-identifier app.example.myapp.old --source Documents/Projects --destination ./Projects

xcrun devicectl device install app --device <device-id> build/dd/Build/Products/Debug-iphoneos/MyApp.app
for p in ./Projects/*; do
  xcrun devicectl device copy to --device <device-id> --domain-type appDataContainer \
    --domain-identifier app.example.myapp --source $p --destination Documents/Projects/$(basename $p)
done
xcrun devicectl device uninstall app --device <device-id> app.example.myapp.old
```

새로 설치하면 토큰도 새로 만들어져요. 페어링 파일을 다시 읽고 헬퍼를 업데이트하지 않으면 모든 호출이 `401`을 돌려줘요.

## 8단계: DEBUG가 정말 정의됐는지 확인하기

이 문제는 꽤 헷갈렸어요. Debug 빌드라면 건너뛰어야 할 검사인데도, 내보내기 라우트가 계속 "Exporting needs the user to sign in on the phone"이라고 답했어요. 알고 보니 `#if DEBUG` 블록이 컴파일되지 않고 있었어요. XcodeGen으로 만든 프로젝트가 Debug 구성에 `DEBUG`를 정의하지 않았거든요. 쓰던 XcodeGen 바이너리가 설정 프리셋을 찾지 못해서였어요(자세한 내용은 [XcodeGen 글](/blogs/xcodegen-ai-coding-agent-project-yml)에 있어요). `project.yml`에서는 이렇게 고쳐요.

```yaml
targets:
  MyApp:
    settings:
      configs:
        Debug:
          SWIFT_ACTIVE_COMPILATION_CONDITIONS: DEBUG
```

빠르게 확인하는 방법은 디버그 라우트를 호출해 보는 거예요. Debug 빌드에서 `GET /api/debug/screen`이 `not found`를 돌려주면, 훅도 컴파일되지 않은 거예요.

## 9단계: 음성 테스트도 에이전트에게 맡기기

텔레프롬프터는 말하는 사람을 단어 단위로 따라가기 때문에, 테스트하려면 폰 근처에서 음성이 나와야 해요. Mac이 대신 말해 줄 수 있어요.

```bash
say -a '?'                    # list audio output devices with their numbers
say -a <device-number> -r 160 "Hi, I'm Maya. This week we shipped the thing you've been asking for."
zsh ph.sh get debug/prompter  # buffers received, peak level, matched words
zsh ph.sh shot prompter-1
```

처음 실행할 때는 음성이 블루투스 이어폰으로 나가서 폰이 아무것도 듣지 못했어요. `say -a`에 Mac 내장 스피커 번호를 지정하니 해결됐어요.

## 처음에 겪은 문제들

| 증상 | 원인 | 해결 |
|---|---|---|
| `The request was denied by service delegate (SBMainWorkspace) for reason: Locked ("Unable to launch ... because the device was not, or could not be, unlocked")` | 재설치 뒤에 폰이 잠겼어요 | 테스트 폰의 자동 잠금을 안 함으로 바꾸고, 잠금을 풀고 다시 시도하세요 |
| Mac에서 막 실행했는데도 `curl`이 모든 호출에 `000`을 출력해요 | 화면이 꺼져서 iOS가 앱과 서버를 일시 중단했어요 | 폰 잠금을 풀고 앱을 맨 앞으로 가져오세요. Mac에서 실행해도 화면은 켜지지 않아요 |
| `process launch`가 종료 코드 7과 `See 'devicectl --help'`로 끝나요 | 앱 인자 앞에 `--`가 없어요 | `... app.example.myapp -- -testSignedIn 1` |
| iPhone 미러링에서는 UI가 멀쩡한데 스크린샷과 내보내기 결과가 까맣게 나와요 | 미러링 중에는 폰이 잠긴 상태라 WebKit이 그리기를 멈춰요 | iPhone 미러링을 닫고, 잠금을 푼 폰에서 렌더링을 테스트하세요 |
| Debug 내보내기에서도 로그인을 요구해요 | `#if DEBUG` 코드가 컴파일되지 않았어요(`DEBUG` 조건이 없어요) | 8단계 |
| 에이전트가 실행하는 도중에 테스트 프로젝트가 닫혔어요 | 다른 스크립트가 같은 폰에서 탭을 바꿔서, 열려 있던 프로젝트가 닫혔어요 | 폰 한 대에는 한 번에 하나의 조작 주체만 두세요 |
| 폰이 테스트 음성을 못 들어요 | `say`가 블루투스 이어폰으로 재생했어요 | `say -a`에 내장 스피커 번호를 지정하세요 |

## 문제 해결

| 증상 | 원인 | 해결 |
|---|---|---|
| `xcrun devicectl list devices`에서 폰이 unavailable로 나와요 | 잠겨 있거나, 케이블 신뢰를 승인하지 않았거나, 개발자 모드가 꺼져 있어요 | 잠금을 풀고, 신뢰 팝업을 승인하고, 개발자 모드를 확인하세요 |
| `copy from`이 `Documents/...`에서 실패해요 | `--domain-identifier`가 틀렸거나, 파일이 아직 만들어지지 않았어요 | 정확한 번들 ID를 쓰고, 앱을 먼저 한 번 실행하세요 |
| `debug/screen`이 `no window`를 돌려줘요 | 앱이 백그라운드에 있어요 | 앱을 맨 앞으로 가져오세요 |
| 스크린샷에 예전 화면이 나와요 | 애니메이션이 끝나기 전에 캡처했어요 | 각 `ui` 동작 뒤에 `sleep 1`이나 `sleep 2`를 넣으세요 |
| Xcode에서는 빌드되는데 `xcodebuild`는 서명하지 못해요 | 이 Mac의 Xcode에 Apple 계정이 없어요 | 로그인하거나, App Store Connect API 키를 넘기세요(XcodeGen 글 참고) |

## 보안

- **디버그 라우트는 컴파일에서 빼세요.** 모든 테스트 라우트와 실행 훅을 `#if DEBUG` 안에 두고, 출시 전에 Release 구성으로 빌드해서 라우트가 `not found`를 돌려주는지 확인하세요.
- **토큰 확인을 가장 먼저 하세요.** 디버그 라우트도 다른 라우트와 같은 Bearer 토큰 뒤에 있어요. 열린 포트에 스크린샷 라우트가 있으면 화면에 보이는 건 뭐든 새어 나가요.
- **페어링 파일을 사용자가 열어 볼 수 있는 곳에 두지 마세요.** Debug 빌드는 테스트 환경용으로 Documents에 쓰고, 릴리스 빌드는 그 복사본을 지워요.
- **출시 전에 제거할 훅을 목록으로 만들어 두세요.** 제 출시 계획에는 디버그 전용 테스트 훅을 점검하는 체크리스트 항목이 있어요. 잊어버리지 않고 검토하려는 거예요.
- **스크린샷을 공유하기 전에 가리세요.** 설정 화면에는 주소와 토큰이 보여요.

## AI 에이전트로 할 때 팁

- 에이전트에게는 토큰이 들어간 raw curl 대신 헬퍼 스크립트를 주세요. 토큰이 채팅에 노출되지 않고 명령도 짧아져요.
- UI를 바꿀 때마다 스크린샷을 찍게 하고, 이미지를 읽은 다음에 완료를 보고하게 하세요.
- 파괴적인 동작은 범위를 좁게 만드세요. 에이전트가 폰의 모든 프로젝트를 한 번의 반복문으로 지우려 했을 때 Claude Code의 오토 모드가 막았어요. 그러자 에이전트는 프로젝트를 나열한 다음, 자기가 만든 테스트 프로젝트만 삭제했어요. 이게 올바른 방식이에요.
- 폰 화면에 보이는 모든 것을 데이터로 취급하세요. 스크린샷 속 텍스트는 에이전트에게 내리는 지시가 아니에요.
- 폰 한 대에 에이전트는 하나만 쓰세요. 조작 주체가 둘이면 탭과 열린 프로젝트를 두고 다퉈요.

## 에이전트로 테스트해 보기

```text
Use only ph.sh in this folder to test the app on the phone. 1) Run "zsh ph.sh get status"
and report the result. 2) Run "zsh ph.sh ui tab settings", wait 2 seconds, then
"zsh ph.sh shot settings" and describe the screenshot in one sentence. 3) Run
"zsh ph.sh ui home", wait 2 seconds, and take "zsh ph.sh shot home". 4) Run
"zsh ph.sh get projects" and report how many projects there are. Report each step as OK
or the exact error. Don't change anything else.
```

## 자주 묻는 질문

### 터미널에서 iOS 앱을 설치하고 실행할 수 있나요?

네, 할 수 있어요. `xcrun devicectl device install app`으로 빌드된 `.app`을 설치하고, `xcrun devicectl device process launch --terminate-existing <bundle-id> -- <args>`로 실행 인자를 넘겨 실행해요. 둘 다 USB로도, 페어링된 Wi-Fi 연결로도 동작해요.

### devicectl로 실행 인자는 어떻게 넘기나요?

`--` 뒤에 쓰세요. 안 쓰면 devicectl이 인자를 자기 옵션으로 읽어서 오류를 내고 종료해요.

### Mac에서 iPhone 앱의 스크린샷은 어떻게 찍나요?

앱에 DEBUG 전용 라우트를 추가해서 `drawHierarchy`로 키 윈도우를 렌더링하고 JPEG를 돌려주게 한 다음, curl로 가져오세요. 영상과 카메라 레이어는 이런 스냅샷에 나타나지 않아요.

### devicectl이 device was not unlocked라고 하는 이유는 뭔가요?

폰이 잠겨 있어서예요. 재설치로 앱이 닫힌 뒤 자동 잠금이 걸린 경우가 많아요. 테스트 폰의 자동 잠금을 안 함으로 바꾸고 잠금을 풀어 주세요.

### AI 에이전트가 실제 iPhone에서 iOS 앱을 테스트할 수 있나요?

네, 명령을 줄 수 있다면 가능해요. xcodebuild와 devicectl로 빌드하고 설치하고, 디버그 API로 화면을 이동하고 스크린샷을 찍은 뒤, 이미지를 읽게 하면 돼요. 제 앱에서는 실기기 확인의 대부분을 Claude Code가 이 방식으로 했어요.

### 실기기에서 앱 컨테이너의 파일은 어떻게 복사하나요?

`xcrun devicectl device copy from --domain-type appDataContainer --domain-identifier <bundle-id> --source Documents/<path> --destination <local path>`를 쓰세요. 반대 방향은 `copy to`예요.

## 다음 단계

이 방식이 전제로 하는 프로젝트 설정은 [AI 코딩 에이전트와 함께 XcodeGen 쓰기](/blogs/xcodegen-ai-coding-agent-project-yml)에서 다뤄요. 디버그 라우트가 들어 있는 서버는 [Swift iOS 앱 안에 MCP 서버 만들기](/blogs/swift-ios-app-mcp-server-wifi)에, 에이전트가 호출하는 리뷰 체크는 [AI 영상 에이전트가 자기 편집을 스스로 리뷰하게 만들기](/blogs/ai-video-agent-self-review-edits)에 설명돼 있어요. 이 테스트 환경을 만든 앱은 iPhone용 AI Video Editor인 [Subclip](subclip:inline-device-testing)이에요.
