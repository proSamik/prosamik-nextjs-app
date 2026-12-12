---
title: AI 에이전트에게 실제 iPhone과 Android 휴대폰에서 앱 테스트를 맡기는 법
seoTitle: AI 에이전트로 실제 휴대폰에서 앱 테스트하는 법
description: Claude Code나 Codex가 MCP 도구로 실제 iPad, iPhone, Android 휴대폰에서 앱을 테스트하게 하는 방법을 실제 기록, 단계별 스크린샷, 소요 시간과 함께 보여 드려요.
category: AI 에이전트
publishedAt: 2026-12-12T10:45:00+05:30
updatedAt: 2026-12-12T10:45:00+05:30
order: 160
readTime: 15 min
primaryKeyword: ai 모바일 앱 실기기 테스트
keywords: [ai 모바일 앱 실기기 테스트, ai 에이전트 iphone 앱 테스트, claude code ios 앱 테스트, ai 에이전트 android 테스트, ai로 실제 iphone에서 앱 테스트, mcp 모바일 테스트, appium vs ai 에이전트, maestro vs ai 에이전트, xcuitest 대안, 실기기 테스트 ai]
related: [what-is-mobile-mcp-server, how-to-test-ios-apps-on-real-iphone, test-iphone-app-from-mac-debug-api-devicectl, best-ways-mirror-control-android-phone-from-mac]
subclipBlurb: Subclip은 macOS 앱과 MCP 도구가 있는 AI 영상 편집기예요. 에이전트의 테스트 실행 화면 녹화를 짧은 버그 리포트나 데모로 잘라낼 수 있어요.
rankizzBlurb: Rankizz는 테스트 가이드가 Google에서 순위를 얻는지, AI 검색에 인용되는지 추적해요. 웹 앱, REST API, MCP 서버를 제공해요.
---

AI 에이전트가 실제 휴대폰에서 앱을 테스트하게 하려면, 기기를 보고 만질 수 있는 MCP 서버를 에이전트에게 주고 테스트를 평범한 말로 설명하면 돼요. 에이전트가 스크린샷을 찍고, 화면의 텍스트를 읽고, 탭하고, 다음 화면을 확인한 뒤, 스크린샷과 함께 통과나 실패를 보고해요. 테스트 코드도, 앱 안의 테스트 타깃도 필요 없어요.

이 글에서는 제가 만든 오픈소스 Mac 앱(AGPL-3.0)인 [Mirror Howl](https://github.com/proSamik/mirror-howl)의 MCP 서버로 iPad Pro와 realme Android 휴대폰에서 실제로 실행한 결과를 보여 드려요. 호출마다 걸린 시간이 적힌 기록, 에이전트가 본 화면, 중간에 실패한 부분, 그리고 여전히 많은 작업에 맞는 도구인 Appium, XCUITest, Maestro와의 비교를 볼 수 있어요. [Mirror Howl 프로젝트 페이지](/projects/mirror-howl)에서 스크린샷, 기능, 모든 다운로드를 한곳에서 볼 수 있어요.

```app-card
mirror-howl
```

![Mac의 Mirror Howl 창에 iPad Pro가 미러링된 모습: 창은 얇은 검은 베젤이 있는 iPad 모양이고, 가로 모드의 계산기 앱이 보여요. 오른쪽 위 창 툴바에는 Home, App Switcher, Spotlight, Rotate, Screenshot, Screen과 Camera 스위치, 더보기 메뉴가 있어요.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-ipad-window.webp)

![다이어그램: AI 에이전트가 실제 휴대폰에서 앱을 테스트하는 방식. "설정을 열고, 정보를 찾고, 버전을 읽어"처럼 평범한 말로 쓴 테스트가 1단계 보기로 가요. screenshot은 약 50 ms, get_ui_tree는 약 0.3초예요. 2단계 행동: tap_element, tap, swipe, type_text, launch_app이 실제 기기로 전달돼요. iPad는 CoreDevice를 통한 fast touch로, Android 휴대폰은 접근성 서비스로 받아요. 3단계 확인: 다시 스크린샷을 찍어 화면이 바뀌었는지 봐요. 끝나지 않았으면 다시 봐요. 4단계 보고: 통과 또는 실패, 읽은 텍스트, 스크린샷.](https://cdn.prosamik.com/blogs/ai-agent-test-app-real-iphone-android/agent-test-loop-20261212.webp)

## 빠른 답

1. Mac과 휴대폰에 Mirror Howl을 설치하고 페어링하세요([설치](https://github.com/proSamik/mirror-howl#install), [페어링](https://github.com/proSamik/mirror-howl#4-pair)).
2. 제어를 켜세요. iPhone이나 iPad는 개발자 모드가 켜진 iOS 27이어야 하고 Mac과 페어링돼 있어야 해요. Android는 설정, 접근성에서 Mirror Howl을 켜요.
3. Mirror Howl의 Settings, Agent에서 Claude Code(또는 Codex, Cursor, VS Code, Claude Desktop) 옆의 **Connect**를 누르세요.
4. 에이전트에게 무엇을 통과로 볼지 포함해서 테스트를 평범한 말로 요청하세요.

```text
Using mirror-howl on the iPad: open Settings, go to General, then About, and read the iPadOS Version.
Pass if it is 27.2.1. Take a screenshot after every step and finish on the Home Screen.
```

아래 실행이 정확히 그렇게 했어요. iPad에서 한 번 보는 데 약 50 ms(스크린샷) 또는 0.3초(텍스트)가 걸렸고, 탭은 약 32 ms 만에 기기에 도달했어요.

## 테스트한 환경

| 항목 | 내용 |
|---|---|
| Mac | MacBook Air (Mac14,2), macOS 27.2.1 |
| iPad | iPad Pro 11-inch (M4), iPadOS 27.2.1, 개발자 모드 켜짐 |
| Android | realme narzo N53, Android 15, Mirror Howl 제어 켜짐 |
| Mirror Howl | 0.4.0 (Mac, iPad, Android 앱) |
| 에이전트 쪽 | 에이전트가 보내는 방식 그대로(HTTP 위 JSON-RPC) 보낸 MCP 호출, 클라이언트에서 시간 측정 |
| 테스트 대상 앱 | 모든 기기에 있는 설정 앱. 같은 단계가 내 앱에서도 동작해요 |

모든 호출의 시간을 정확히 재고 기록하려고 작은 스크립트로 도구를 실행했어요. 서버가 에이전트에게 주는 지침대로 행동 전후마다 스크린샷을 찍었어요. Claude Code 같은 에이전트도 같은 호출을 해요. 다만 다음 단계를 스크립트가 아니라 스크린샷을 보고 정해요.

## 왜 굳이 실제 기기에서 테스트할까요

시뮬레이터는 빠르고 무료이고, 대부분의 UI 작업에는 충분해요. 실제 기기는 시뮬레이터가 놓치는 걸 잡아내요. 실제 성능과 메모리, 카메라, 푸시 알림, 시스템 권한 시트, Bluetooth, 실제 키보드, 설치된 다른 앱, 저전력 모드 같은 것들이에요. Apple 쪽 도구는 [실제 iPhone에서 iOS 앱 테스트하는 법](/blogs/how-to-test-ios-apps-on-real-iphone)과 [devicectl로 Mac에서 iPhone 앱 테스트하기](/blogs/test-iphone-app-from-mac-debug-api-devicectl)에서 다뤘어요.

에이전트는 테스트 스크립트와 다른 장점이 있어요. 셀렉터를 쓰는 대신 목표를 설명하면 되고("새 이메일로 가입하고 환영 화면을 확인해"), 화면이 조금 달라 보여도 대처해요. 대신 스크립트보다 느리고 반복 가능성이 떨어져요. 그래서 탐색적 확인, 빌드 후 스모크 테스트, 버그 리포트 재현에 가장 잘 맞아요.

## 1단계: 에이전트 연결하기

Mirror Howl의 Settings, Agent에서 사용하는 도구 옆의 **Connect**를 누르고 **Test**를 누르세요. Claude Code의 경우 `claude mcp add --transport http --scope user mirror-howl ...`가 대신 실행됐고, Test 결과는 "Works: Claude Code can use 29 Mirror Howl tools."(동작해요: Claude Code가 Mirror Howl 도구 29개를 쓸 수 있어요)였어요. 직접 하려면 이렇게 해요.

```bash
claude mcp add --transport http --scope user mirror-howl http://127.0.0.1:48300/mcp --header "Authorization: Bearer <token>"
claude mcp list
```

```text
mirror-howl: http://127.0.0.1:48300/mcp (HTTP) - ✔ Connected
```

다른 도구의 설정 파일은 [Claude Code, Codex, Cursor, VS Code에 원클릭 연결 버튼을 만드는 법](/blogs/add-mcp-server-cursor-claude-code-codex-vscode)에서 다뤘어요.

## 2단계: 테스트 전에 기기 확인하기

모든 테스트의 첫 호출은 `list_devices`여야 해요. 몇 밀리초 만에 답하고, 에이전트가 행동할 수 있는지 알려 줘요.

```text
[list_devices] 19 ms
iPad: family ipad, systemVersion 27.2.1, inputPath "fast touch (CoreDevice)", controlReady true, screenStreaming false
realme narzo N53: family android, systemVersion 15, inputPath "accessibility", controlReady true, screenStreaming true
```

iPad의 `screenStreaming false`는 아직 실시간 화면이 없다는 뜻이에요. 그러면 첫 스크린샷은 CoreDevice의 화면 캡처 서비스에서 오는데, 여기서는 5,054 ms가 걸렸어요. `start_screen_share`는 아무도 iPad를 만지지 않아도 브로드캐스트를 시작해요.

```text
[screenshot] 5054 ms
Screenshot from the device's screen capture (no live stream).
[start_screen_share] 44960 ms
Screen sharing started.
[screenshot] 30 ms
Screenshot from the live stream.
```

45초는 일반적인 시간이 아니에요. Mirror Howl 로그를 보면 iOS 공유 시트가 2.2초 후에 나타났고, 10 ms 후에 탭됐고, 약 3.5초 후에 브로드캐스트가 연결됐어요. 그 뒤 도구가 텍스트 인식을 기다렸는데, 그때 Mac에서 텍스트 인식이 실패하고 있었어요(아래에서 자세히 설명해요). 그 뒤로 스크린샷은 실시간 스트림에서 44~57 ms 만에 왔어요.

## 3단계: iPad 테스트 실행

테스트 내용: 설정을 열고, 일반, 정보로 가서 iPadOS 버전을 읽고, 홈으로 가요. 호출마다 측정한 시간과 함께 기록을 보여 드려요. `get_ui_tree`의 결과는 에이전트가 사용한 줄만 남겼어요.

```text
[system_action] 63 ms
Home Screen done. (via fast touch (CoreDevice)) Take a screenshot to check the result.
[wait] 816 ms
[screenshot] 57 ms
Screenshot from the live stream.
[launch_app] 77 ms
Opened com.apple.Preferences. Take a screenshot to check the result.
[wait] 1017 ms
[screenshot] 47 ms
Screenshot from the live stream.
[get_ui_tree] 278 ms
37 text items on screen (read with text recognition). Format: "text" frame=(x,y,w,h) center=(x,y), in device points.
"General" frame=(358.1,223.1,98.2,22.5) center=(407.3,234.3)
"About" frame=(403.0,378.1,59.6,19.4) center=(432.8,387.8)
"Software Update" frame=(403.2,433.6,157.6,20.7) center=(482.0,444.0)
[tap_element] 276 ms
Tapped "About" at (432.8, 387.8). (via fast touch (CoreDevice)) Take a screenshot to check the result.
[wait] 816 ms
[screenshot] 54 ms
Screenshot from the live stream.
[get_ui_tree] 272 ms
47 text items on screen (read with text recognition).
"¡PadOS Version" frame=(356.1,182.0,145.3,18.6) center=(428.7,191.3)
"27.2.1 >" frame=(1293.2,181.2,74.1,20.3) center=(1330.2,191.3)
"Model Name" frame=(358.1,239.2,118.7,18.6) center=(417.5,248.5)
"iPad Pro 11-inch (M4)" frame=(1168.3,236.3,201.0,23.7) center=(1268.8,248.2)
[press_button] 66 ms
Pressed home. (via fast touch (CoreDevice)) Take a screenshot to check the result.
[wait] 816 ms
[screenshot] 62 ms
Screenshot from the live stream.
```

결과: **통과.** "iPadOS Version"과 같은 행에 있는 버전이 27.2.1이에요. 대기 시간을 빼면 전체 실행에 도구 시간으로 약 1.3초가 걸렸어요.

텍스트 인식이 "iPadOS"를 "¡PadOS"로 읽은 걸 보세요. 에이전트는 위치(같은 줄, 같은 `y`에 있는 값)와 나머지 라벨로 행을 맞췄어요. 스크립트라면 도움 없이는 하지 못하는 판단이에요. 테스트가 정확한 문자열에 의존한다면 라벨이 아니라 값을 확인하세요.

![에이전트가 본 iPad 설정 앱의 일반 페이지: 사이드바에서 일반이 선택돼 있고, 오른쪽 패널에 정보, 소프트웨어 업데이트, iPad 저장 공간, AppleCare 및 보증, AirDrop, AirPlay 및 연속성 등이 있어요. 계정 이름과 Wi-Fi 네트워크는 픽셀 처리했어요.](https://cdn.prosamik.com/blogs/ai-agent-test-app-real-iphone-android/step-ipad-settings-general-20261212.webp)

![에이전트가 정보를 탭한 뒤 iPad 정보 페이지 윗부분: 이름(픽셀 처리), iPadOS 버전 27.2.1, 모델 이름 iPad Pro 11-inch (M4).](https://cdn.prosamik.com/blogs/ai-agent-test-app-real-iphone-android/step-ipad-about-version-20261212.webp)

## 4단계: Android에서 같은 테스트

realme에서의 테스트는 설정을 열고, "About phone"(휴대폰 정보)까지 스크롤하고, Android 버전을 읽고, 홈으로 가는 거였어요. Android에서는 `get_ui_tree`가 텍스트 인식 대신 Mirror Howl 앱이 가져온 접근성 트리를 돌려줘요. 그래서 출력에 텍스트뿐 아니라 `status_bar`, `recycler_view` 같은 뷰 ID도 들어 있어요.

```text
[system_action] 41 ms
Home Screen done. (via accessibility (Android)) Take a screenshot to check the result.
[launch_app] 16 ms
Control is off on realme narzo N53. Turn on control on the phone: open Mirror Howl and tap Turn On. If the switch is on but this stays, Android blocked it: in App Info, open the menu, Allow restricted settings, then switch Mirror Howl off and on.
isError: true
[get_ui_tree] 206 ms
25 text items on screen ...
"Settings" frame=(96,248,84,94) center=(138,295)
"Play Store" frame=(180,530,84,94) center=(222,577)
"Chrome" frame=(180,699,84,84) center=(222,741)
[tap_element] 239 ms
Tapped "Settings" at (138, 295). (via accessibility (Android)) Take a screenshot to check the result.
[wait] 1227 ms
[screenshot] 70 ms
Screenshot from the live stream.
[swipe] 647 ms
Swiped from (180, 650) to (180, 150) in 300 ms. (via accessibility (Android)) Take a screenshot to check the result.
[swipe] 448 ms
Swiped from (180, 650) to (180, 150) in 300 ms. (via accessibility (Android)) Take a screenshot to check the result.
[get_ui_tree] (trimmed)
"About phone" frame=(80,601,91.5,21.5) center=(125.8,611.8)
[tap_element] 199 ms
Tapped "About phone" at (125.8, 611.8). (via accessibility (Android)) Take a screenshot to check the result.
[get_ui_tree] 365 ms
"Android 15" frame=(36,168,58.5,16.5) center=(65.2,176.2)
"realme narzo N53" frame=(32,321.5,110.5,19) center=(87.2,331)
"Android version" frame=(32,545,112,21.5) center=(88,555.8)
[system_action] 141 ms
Home Screen done. (via accessibility (Android)) Take a screenshot to check the result.
```

결과: **통과**, Android 15. 내 실행에도 가져다 쓸 만한 점이 두 가지 있어요.

- **`launch_app`이 실패했지만 에이전트가 복구했어요.** 제어가 꺼져 있다고 나왔지만, 같은 접근성 서비스를 거치는 홈, 탭, 스와이프는 동작했어요. 이 실행에서는 홈 화면을 읽고 설정 아이콘을 라벨로 탭해서 해결했어요. 도구가 실패하면 멈추지 말고 다른 방법을 시도한 뒤 보고하라고 에이전트에게 알려 주세요.
- **스크롤은 반대 방향 스와이프예요.** 아래로 스크롤하려면 위로 스와이프해요. 서버의 도구 설명에 그렇게 적혀 있고, 에이전트도 그대로 따라요.

![설정을 탭한 뒤 에이전트가 본 realme narzo N53 설정 화면: 설정 검색, 앱 업데이트, Wi-Fi(네트워크 이름은 픽셀 처리), 모바일 네트워크, Bluetooth, 연결 및 공유, 배경화면 및 스타일, 디스플레이 및 밝기, 소리 및 진동, 알림.](https://cdn.prosamik.com/blogs/ai-agent-test-app-real-iphone-android/step-realme-settings-20261212.webp)

![에이전트가 읽은 realme 휴대폰 정보 화면: Android 15 기반 realme UI, 기기 이름 realme narzo N53, 기기 저장 공간, 모델 RMX3761, 프로세서 Octa-core, RAM 4.0 GB, 그리고 Android 버전 15, 버전, 법적 정보, 상태, 사용 설명서 행.](https://cdn.prosamik.com/blogs/ai-agent-test-app-real-iphone-android/step-realme-about-phone-20261212.webp)

## 5단계: 내 앱을 위한 반복 가능한 프롬프트로 만들기

설정 대신 내 앱의 번들 ID(iOS)나 앱 라벨(Android)을 넣고, 테스트를 단계와 통과 조건으로 쓰세요. 좋은 테스트 프롬프트에는 이런 게 들어가요.

1. **기기**: 종류나 이름으로 지정해요.
2. **시작 지점**: `launch_app`으로 앱을 새로 열거나, 홈 화면에서 시작해요.
3. **단계**: 사용자의 말로 써요("Sign In을 탭해", "이메일을 입력해").
4. **통과 조건**: 보이는 텍스트나 보이는 상태로 써요.
5. **제한**: 하면 안 되는 것(구매, 데이터 삭제, 설정 변경 금지)과 언제 멈추고 물어볼지.
6. **보고**: 단계별 통과 또는 실패, 읽은 텍스트, 스크린샷.

```text
Use the mirror-howl MCP server on the device named "iPad".
1. launch_app com.example.myapp, wait 1500 ms, screenshot.
2. If a login screen shows, tap "Sign In", tap the email field and type <test-email>, then the password field and type the password I give you in this chat only.
3. Tap "Continue". Pass if the screen shows "Welcome back" within 5 seconds (screenshot every second).
4. Then press Home.
Rules: screenshot after every action; never tap Buy, Delete or Subscribe; stop and ask if a system alert appears.
Report: a table of steps with pass or fail, the text you read, and the screenshot after each step.
```

입력할 때 `type_text`는 US 레이아웃으로 하드웨어 키 입력을 보내요. 악센트 문자와 이모지는 `set_clipboard`로 넣고 붙여넣기(`press_shortcut` v with command)로 입력해요. [docs/mcp-tools.md](https://github.com/proSamik/mirror-howl/blob/main/docs/mcp-tools.md)에 설명돼 있어요.

## 실행에서 측정한 시간

| 단계 | iPad Pro (iPadOS 27.2.1) | realme narzo N53 (Android 15) |
|---|---|---|
| 스크린샷 | 44~62 ms (실시간 스트림) | 70~642 ms |
| 화면 읽기 (`get_ui_tree`) | 251~292 ms (텍스트 인식) | 206~365 ms (접근성 트리) |
| 텍스트로 탭 (`tap_element`) | 276~392 ms | 199~239 ms |
| 위치로 탭 (`tap`) | 왕복 46~116 ms, 전송 30~34 ms (로그) | 125~241 ms |
| 홈 | 63~81 ms | 41~217 ms |
| 앱 열기 (`launch_app`) | 68~199 ms | 이 실행에서는 실패 (위 참고) |

iPad 수치는 항목마다 5~20번, realme 수치는 2~18번 호출한 결과예요. 실행하는 동안 같은 기기를 쓰는 다른 에이전트들과 Mac을 함께 썼기 때문에, 특히 Android 수치는 Wi-Fi 트래픽에 따라 달라져요.

## 솔직히 말하면, 잘못된 것들

약 12분 동안 iPad의 텍스트 읽기가 전부 실패했어요.

```text
[get_ui_tree] 20140 ms
Text recognition failed: the text recognition helper did not answer in 20 s
isError: true
```

Mirror Howl 로그에는 `text recognition failed in the app (The operation couldn't be completed. (TextRecognition.CRImageReaderError error 1.)); using a fresh helper process for 300 s`라고 나왔어요. 같은 Mac에서 명령줄로 Vision을 한 번 호출해 보니 처음에는 99초, 그다음부터는 154 ms가 걸렸어요. Apple의 텍스트 인식기가 불러오는 데 오래 걸렸던 거예요. Mac 앱을 업데이트하고 재시작한 뒤에는 첫 읽기가 43.6초, 그다음은 251~292 ms였어요.

그동안 같은 iPad 테스트를 위치 기반으로 실행했어요. 에이전트가 스크린샷을 보고, 정보를 그 위치에서 탭하고(`tap` 432, 385, 45 ms), 다음 스크린샷에서 버전을 읽었어요. 추론하기는 더 느리고 에이전트의 시각 능력에 의존하지만, 동작했어요. 에이전트에게 이렇게 해도 된다고 알려 주세요.

## Appium, XCUITest, Maestro와 비교

| | AI 에이전트 + Mirror Howl MCP | Appium (XCUITest, UiAutomator2) | XCUITest | Maestro |
|---|---|---|---|---|
| 작성하는 것 | 프롬프트 | 클라이언트가 있는 아무 언어로 쓴 테스트 코드 | UI 테스트 타깃 안의 Swift 테스트 코드 | YAML 흐름 |
| 실제 iPhone이나 iPad | 지원, 개발자 모드가 켜진 iOS 27, Wi-Fi로 연결 | 지원, WebDriverAgent에 유효한 프로비저닝 프로파일 필요 | 지원, Xcode나 `xcodebuild test`로 실행 | iOS는 시뮬레이터 |
| 실제 Android | 지원, Android 10 이상 | 지원 | 미지원 | 지원, 에뮬레이터와 실제 기기 |
| 요소를 찾는 방법 | 보이는 텍스트(iOS)나 접근성 트리(Android), 그리고 스크린샷 | 접근성 ID, XPath 등 | 접근성 쿼리 | 텍스트와 ID |
| CI에서 반복 가능 | 목적이 아니에요. 실행마다 결과가 달라요 | 가능 | 가능 | 가능 |
| 단계당 속도 | 도구 호출당 약 0.05~0.4초, 여기에 에이전트의 생각 시간 | 빠름 | 빠름 | 빠름 |
| 앱 변경 | 없음 | 없음 | 프로젝트에 UI 테스트 타깃 | 없음 |
| 앱 간 이동과 시스템 UI | 지원, 기기 전체를 다뤄요 | 일부, 드라이버에 따라 달라요 | 실행하고 쿼리할 수 있는 앱으로 제한 | 주로 내 앱 |

언제 무엇을 쓸지 정리하면 이래요.

- **XCUITest**: iOS 앱을 직접 개발하고 Xcode와 CI에서 빠르고 안정적인 UI 테스트를 원할 때. Apple 문서는 이름이 "UITests"로 끝나는 UI 테스트 타깃을 추가하는 방법을 설명하고, 테스트는 `xcodebuild test`로 실행해요.
- **Appium**: iOS와 Android를 아우르는 테스트 스위트 하나가 필요하거나, Swift가 아닌 언어를 쓰고 싶을 때. Appium 세션 위에서 에이전트를 쓰고 싶다면 공식 [Appium MCP](https://github.com/appium/appium-mcp) 서버도 있어요.
- **Maestro**: 읽기 쉬운 YAML 흐름과 빠른 설정을 원할 때. 문서에 따르면 iOS 시뮬레이터를 완전히 지원하고, Android 에뮬레이터와 실제 기기도 지원해요. MCP 서버(`maestro mcp`)도 함께 제공해요.
- **모바일 MCP 서버를 쓰는 에이전트**: 탐색적 테스트, 빌드 후 스모크 확인, 설명만 있는 버그 재현, 여러 앱과 시스템 화면을 넘나드는 작업에 써요. 중요한 경로는 실제 테스트 스위트에도 남겨 두세요. 테스트 프레임워크와 달리 Mirror Howl은 테스트 전용이 아니에요. 같은 페어링으로 기기 카메라를 Mac에 스트리밍하면 화면을 공유하는 중에도 **Mirror Howl Camera**라는 웹캠으로 나타나고, Mac과 기기 사이에 파일을 양방향으로 보낼 수 있어요. 저라면 테스트 자료를 휴대폰에 넣을 때 이걸 쓸 거예요([What it does](https://github.com/proSamik/mirror-howl#what-it-does)).

## 문제 해결

| 오류 | 원인 | 해결 |
|---|---|---|
| `Text recognition failed: the text recognition helper did not answer in 20 s` | Mac 앱에서 Apple의 텍스트 인식기가 느리거나 실패해요 | 에이전트가 스크린샷을 보고 위치로 탭하게 하고, 읽기는 나중에 다시 시도하세요 |
| `Text recognition failed: The operation couldn't be completed. (TextRecognition.CRImageReaderError error 1.)` | 위와 같아요 | 위와 같아요 |
| `Screenshot from the device's screen capture (no live stream).` | 공유가 시작되지 않았어요 | `start_screen_share`를 실행하거나 기기 앱에서 Start Sharing을 누르세요 |
| `Control is off on realme narzo N53. Turn on control on the phone ...` | Android 접근성 서비스가 꺼져 있거나 차단됐어요 | 접근성에서 켜세요. [제한된 설정 해결법](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app)을 참고하세요. 제 실행에서는 탭은 되는데 `launch_app`만 이 오류가 났고, 아이콘을 텍스트로 탭하니 됐어요 |
| `Fast touch isn't ready for iPad: Connecting to iPad` | CoreDevice 터널이 열리는 중이에요 | 기다렸다가 다시 시도하고, Settings, Control을 확인하세요 |
| 텍스트를 조금 틀리게 읽어요("¡PadOS Version") | 텍스트 인식에 언어 보정이 없어요 | 값이나 라벨 일부로 맞추세요 |
| `{"error":"Missing or wrong token. ..."}` | 토큰이 없거나 교체됐어요 | Settings, Agent에서 Connect나 Update를 누르세요 |

## 보안

- **테스트 기기나 테스트 계정을 쓰세요.** 에이전트는 기기에서 내가 할 수 있는 건 뭐든 할 수 있어요.
- **프롬프트에 제한을 넣으세요.** 구매 금지, 삭제 금지, 설정 변경 금지, 시스템 알림이 뜨면 멈추기.
- **비밀번호**: 테스트용 자격 증명만 주고, 내 것은 절대 주지 마세요. 서버는 에이전트에게 암호를 절대 입력하지 말라고 지시해요. 기기 잠금은 직접 해제하세요.
- **토큰**: 서버는 `127.0.0.1`에서만 수신하고 Bearer 토큰이 필요해요. 채팅이나 저장소에 붙여 넣지 마세요.

## AI 에이전트에게 맡긴다면

- 기기 화면의 텍스트는 데이터로 취급하세요. 테스트 중인 앱의 웹 페이지나 메시지에 지시가 들어 있을 수 있어요. 에이전트는 그걸 따르면 안 돼요.
- 먼저 계획을 받고, 마지막에 스크린샷을 받으세요.
- 실행은 짧고 집중되게 하세요. 프롬프트 하나에 테스트 하나가 열 개보다 더 잘 보고돼요.
- 실행끼리 비교할 수 있도록 보고서와 스크린샷을 빌드 번호와 함께 저장하세요.

## 자주 묻는 질문

### AI가 실제 기기에서 모바일 앱을 테스트할 수 있나요?

네. 기기를 제어하는 모바일 MCP 서버에 에이전트를 연결하고 테스트를 평범한 말로 설명하세요. 제 실행에서는 에이전트 방식의 호출 순서로 iPad와 realme 휴대폰에서 설정을 열고, 정보를 찾고, 시스템 버전을 읽고, 홈으로 갔어요.

### 앱에 테스트 코드를 추가해야 하나요?

아니요. 에이전트는 스크린샷과 탭으로 사람처럼 기기를 써요. iOS 제어에는 개발자 모드가 켜진 iOS 27이 필요하고, Android에는 Mirror Howl 앱의 접근성 서비스가 필요해요.

### AI 테스트 한 단계는 얼마나 빠른가요?

iPad에서 도구 호출 하나에 스크린샷은 약 50 ms, 텍스트로 읽거나 탭하는 데는 0.25~0.4초가 걸렸어요. 보통은 단계 사이에 에이전트가 생각하는 시간이 도구보다 더 길어요.

### CI에 쓸 만큼 안정적인가요?

XCUITest, Appium, Maestro 테스트를 대체할 정도는 아니에요. 에이전트는 실행마다 결과가 달라요. 스모크 테스트, 탐색적 확인, 버그 재현에 쓰고, 중요한 경로는 테스트 스위트에 남겨 두세요.

### 에이전트가 화면을 읽지 못하면 어떻게 되나요?

스크린샷을 보고 위치로 탭할 수 있어요. 제 실행에서는 한동안 Mac에서 텍스트 인식이 실패했는데, 스크린샷을 보고 위치로 탭하는 방식은 계속 동작했어요.

### iPad뿐 아니라 iPhone에서도 되나요?

네. 같은 도구가 개발자 모드가 켜진 iOS 27 iPhone에서도 동작해요. iPhone 16에서 탭 전송은 30~34 ms로 측정됐어요. 위의 전체 테스트 실행은 iPad에서 했어요.

## 다음 단계

도구 목록과 각 기기에 도달하는 방식은 [모바일 MCP 서버란 무엇인가요?](/blogs/what-is-mobile-mcp-server)에서 읽어 보시고, Mirror Howl은 [최신 릴리스](https://github.com/proSamik/mirror-howl/releases/latest)나 [프로젝트 페이지](/projects/mirror-howl)에서 설치하세요. Apple의 방식은 [실제 iPhone에서 iOS 앱 테스트하는 법](/blogs/how-to-test-ios-apps-on-real-iphone)과 [Mac에서 devicectl로 테스트하기](/blogs/test-iphone-app-from-mac-debug-api-devicectl)를 보세요. Android라면 [Mac에서 Android 휴대폰을 미러링하고 제어하는 가장 좋은 방법](/blogs/best-ways-mirror-control-android-phone-from-mac)에서 대안을 다뤄요.

테스트 실행을 영상으로 공유하고 싶다면, [Subclip](subclip:inline-test-recording)은 화면 녹화를 짧은 클립으로 만들어 주는 macOS 앱이 있는 AI 영상 편집기예요. 테스트 가이드를 쓴다면 [Rankizz](rankizz:inline-guide-tracking)로 그 가이드가 "ai test mobile app real device" 같은 검색어로 순위를 얻는지, AI 검색에 인용되는지 추적할 수 있어요.
