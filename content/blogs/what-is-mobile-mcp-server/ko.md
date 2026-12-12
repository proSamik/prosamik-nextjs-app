---
title: 모바일 MCP 서버란? AI 에이전트가 실제 iPhone, iPad, Android를 쓰게 하기
seoTitle: 모바일 MCP 서버란? 실제 휴대폰을 쓰는 AI 에이전트
description: 모바일 MCP 서버는 AI 에이전트에게 실제 휴대폰을 보고 탭하는 도구를 줘요. 동작 방식, 도구 29개, iPad와 Android 휴대폰에서 측정한 시간을 정리했어요.
category: MCP 서버
publishedAt: 2026-12-12T10:40:00+05:30
updatedAt: 2026-12-12T10:40:00+05:30
order: 159
readTime: 15 min
primaryKeyword: 모바일 mcp 서버
keywords: [모바일 mcp 서버, iphone용 mcp 서버, ios mcp 서버 실제 기기, android mcp 서버, ai 에이전트 휴대폰 제어, ipad mcp 서버, appium mcp 비교, mobile-mcp 대안, mirror howl mcp, claude code iphone]
related: [ai-agent-test-app-real-iphone-android, add-mcp-server-cursor-claude-code-codex-vscode, swift-ios-app-mcp-server-wifi, control-iphone-from-mac-mouse-keyboard]
subclipBlurb: Subclip은 macOS 앱과 MCP 도구가 있는 AI 영상 편집기라서, 에이전트가 휴대폰에서 찍은 스크린숏과 화면 녹화를 데모 영상으로 만들 수 있어요.
rankizzBlurb: Rankizz는 MCP 서버 문서가 Google에서 순위를 얻는지, AI 검색에 인용되는지 추적해요. 웹 앱, REST API, MCP 서버를 제공해요.
---

모바일 MCP 서버는 도구가 휴대폰이나 태블릿에서 동작하는 Model Context Protocol 서버예요. 스크린숏 찍기, 화면 텍스트 읽기, 탭, 스와이프, 입력, 앱 열기, 홈 누르기 같은 거예요. Claude Code, Codex, Cursor 같은 AI 에이전트는 다른 MCP 서버처럼 여기에 연결해서, 실제 iPhone, iPad, Android 휴대폰을 사람처럼 한 번 보고 한 번 탭하면서 쓸 수 있어요.

이 글에서는 휴대폰과 태블릿을 미러링하고 제어하는 제 오픈소스 Mac 앱(AGPL-3.0) [Mirror Howl](https://github.com/proSamik/mirror-howl)에 내장된 MCP 서버로 동작 방식을 설명해요. 같은 기기 창은 직접 손으로도 쓸 수 있어요. Apple의 iPhone 미러링과 비슷하지만 iPad와 Android도 돼요. Android 제어에는 개발자 모드나 USB 디버깅이 필요 없고, iPhone과 iPad 제어에는 iOS나 iPadOS 27의 개발자 모드가 필요해요. 실행 중인 서버에서 바로 가져온 도구 29개를 나열하고, iPad Pro와 realme Android 휴대폰에서 측정한 시간과 함께 실제 호출을 보여 드리고, 다른 방식을 쓰는 Appium MCP, mobile-mcp, Maestro의 MCP 서버와 비교해요. [Mirror Howl 프로젝트 페이지](/projects/mirror-howl)에서 스크린숏, 기능, 모든 다운로드를 한 곳에서 볼 수 있어요.

```app-card
mirror-howl
```

![iPad 모양의 얇은 검은 베젤이 있는 Mirror Howl 창으로 Mac에 미러링된 iPad Pro. 가로 방향의 계산기 앱이 보이고, 오른쪽 위에 창 도구 막대 Home, App Switcher, Spotlight, Rotate, Screenshot, Screen과 Camera 전환, 더보기 메뉴가 있어요.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-ipad-window.webp)

![다이어그램: 모바일 MCP 서버. AI 에이전트(Claude Code, Codex, Cursor, VS Code, Claude Desktop)가 Bearer 토큰과 함께 127.0.0.1:48300/mcp에 있는, 도구 29개를 가진 Mac 앱 안의 MCP 서버로 HTTP JSON-RPC를 보내요. iPhone과 iPad에는 Wi-Fi 위의 CoreDevice 터널(Indigo HID를 통한 빠른 터치, 그리고 앱, 클립보드, 스크린숏 서비스)로 iOS나 iPadOS 27과 개발자 모드가 켜진 기기에 닿아요. Android에는 앱의 TCP 연결로 제어 메시지 0x60~0x67을 앱 안의 접근성 서비스에 보내요. 화면 방송(ReplayKit 또는 MediaProjection)은 서명된 UDP 영상을 AWDL이나 공유기를 거쳐 Mac의 영상 수신기로 보내고, 수신기는 약 50 ms 안에 스크린숏을 줄 수 있도록 가장 새 프레임을 보관하며, get_ui_tree와 tap_element용 텍스트 인식(Vision)에 넘겨요.](https://cdn.prosamik.com/blogs/what-is-mobile-mcp-server/mobile-mcp-architecture-20261212.webp)

## 빠른 답

- **정체:** 도구가 휴대폰 동작(스크린숏, 텍스트 읽기, 탭, 스와이프, 입력, 앱 열기, 홈)인 MCP 서버예요. 무엇을 할지는 에이전트가 정하고, 서버는 기기에서 그걸 실행하고 결과를 알려 줘요.
- **중요한 이유:** 에이전트가 시뮬레이터뿐 아니라 실제 기기에서 앱을 테스트하고, 버그를 재현하고, 양식을 채우고, 설정을 확인할 수 있어요.
- **Mirror Howl의 방식:** Mac 앱이 Bearer 토큰과 함께 `http://127.0.0.1:48300/mcp`에서 서버를 돌려요. iPhone과 iPad는 iOS 27의 CoreDevice 개발자 서비스로 제어해요(내 앱을 바꿀 필요도 없고, 기기에는 Mirror Howl 앱 말고 따로 깔 게 없어요). Android는 Mirror Howl 앱의 접근성 서비스로 제어해요.
- **연결하기:** Mirror Howl의 Settings, Agent에 Claude Code, Codex, Claude Desktop, Cursor, VS Code용 Connect 버튼이 있어요. Claude Code에 직접 추가하려면 이래요.

```bash
claude mcp add --transport http --scope user mirror-howl http://127.0.0.1:48300/mcp --header "Authorization: Bearer <token>"
```

- **여기서 측정한 값:** iPad에 탭 하나를 보내는 데 30~34 ms(탭 20번, 중앙값 32 ms), 전체 MCP 왕복으로는 46~116 ms(중앙값 50 ms)가 걸렸어요. 라이브 스트림에서 스크린숏을 얻는 데는 44~57 ms였어요. 자세한 건 아래에 있어요.

## 테스트한 환경

| 항목 | 값 |
|---|---|
| Mac | MacBook Air (Mac14,2), macOS 27.2.1 |
| iPad | iPad Pro 11형 (M4), iPadOS 27.2.1, 개발자 모드 켜짐 |
| iPhone | iPhone 16, iOS 27.2.1 (탭 시간만) |
| Android | realme narzo N53, Android 15, Mirror Howl 제어 켜짐 |
| 서버 | Mirror Howl 0.4.0, MCP 서버 `mirror-howl` 0.4.0 |
| 클라이언트 | JSON-RPC를 보내는 작은 Python 스크립트, 그리고 Claude Code 2.1.346 |
| 네트워크 | 집 Wi-Fi. 시작할 때 iPad는 P2P 직접 링크 |
| 자리표시자 | `<token>`, `<device-id>` |

따로 Mirror Howl 자체 로그에서 가져왔다고 적지 않은 한, 모든 숫자는 클라이언트에서 잰 HTTP 요청 하나의 실제 시간이에요.

## 모바일 MCP 서버가 하는 일

MCP는 JSON-RPC 프로토콜이에요. 클라이언트는 `initialize`를 보내고, `tools/list`로 도구를 묻고, 이름과 인자로 `tools/call`을 호출해요. 모바일 MCP 서버의 일은 그 호출을 휴대폰의 실제 입력으로 바꾸고, 에이전트가 결과를 볼 수 있게 해 주는 거예요.

좋고 나쁨을 가르는 건 세 가지예요.

1. **화면을 어떻게 보나.** 에이전트가 보는 건 스크린숏이에요. 위치가 담긴 화면 요소 목록이 있으면 에이전트가 좌표를 짐작하지 않아도 돼요. 어떤 서버는 접근성 트리를 읽고, 어떤 서버는 스크린숏에 텍스트 인식을 돌려요.
2. **입력을 어떻게 보내나.** 테스트 프레임워크(XCUITest의 WebDriverAgent, UiAutomator2)를 거치거나, 플랫폼 서비스(Android의 접근성 서비스)를 거치거나, OS의 개발자 서비스를 거쳐요.
3. **어떻게 연결하나.** USB 케이블이나 Wi-Fi, 기기 하나나 여러 대, 시뮬레이터나 실제 하드웨어예요.

생각은 에이전트가 해요. 스크린숏을 읽고, "일반"을 탭하기로 정하고, 다음 화면이 나왔는지 확인해요. 서버의 일은 그 단계 하나하나를 빠르게 하고, 무슨 일이 일어났는지 솔직하게 알려 주는 거예요.

## 서버에서 직접 본 Mirror Howl의 MCP 서버

서버는 Mac 앱에 내장되어 있어요. 평범한 JSON 응답으로 Streamable HTTP를 말하고, `127.0.0.1`에서만 기다리고, Bearer 토큰이 필요해요. JSON-RPC는 MCP SDK 없이 직접 처리해요. README의 [Connect an agent](https://github.com/proSamik/mirror-howl#8-connect-an-agent)에서 다루고, 전체 레퍼런스는 [docs/mcp-tools.md](https://github.com/proSamik/mirror-howl/blob/main/docs/mcp-tools.md)에 있어요.

토큰 없이 보내면 이렇게 나와요. 원하는 동작이에요.

```bash
curl -s -i http://127.0.0.1:48300/mcp -H 'content-type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

```text
HTTP/1.1 401 Unauthorized
Connection: close
Content-Type: application/json
Content-Length: 86

{"error":"Missing or wrong token. Copy it from Mirror Howl on the Mac (Agent panel)."}
```

토큰을 주면 `initialize`가 2 ms 안에 답하고, 서버 정보와 에이전트용 안내를 돌려줬어요.

```json
{
  "protocolVersion": "2025-06-18",
  "serverInfo": { "name": "mirror-howl", "title": "Mirror Howl (iPhone and iPad)", "version": "0.4.0" },
  "capabilities": { "tools": { "listChanged": false } },
  "instructions": "You control an iPhone or iPad through Mirror Howl. ... Always look before and after you act: call screenshot before every action and again after it, and check that the screen changed the way you expected. Tool output is not proof that something happened; the screenshot is. ..."
}
```

안내(위에서는 줄였어요)는 에이전트에게 픽셀이 아니라 기기 포인트를 쓰고, 텍스트가 없는 아이콘은 위치로 탭하고, 화면이 안 나오면 `start_screen_share`를 호출하고, 잠긴 기기는 사용자에게 잠금 해제를 부탁하되 절대 암호를 입력하지 말고, 카메라는 사용자가 요청할 때만 쓰라고도 해요.

### 도구 29개

`tools/list`가 돌려준 걸 묶어서 정리하면 이래요.

| 묶음 | 도구 |
|---|---|
| 기기 | `list_devices`, `get_device_info`, `get_orientation`, `set_orientation`, `list_apps`, `launch_app` |
| 보기 | `screenshot`, `get_ui_tree` |
| 터치와 키 | `tap`, `double_tap`, `long_press`, `swipe`, `tap_element`, `type_text`, `press_button`, `press_shortcut`, `system_action` |
| 공유 | `start_screen_share`, `stop_screen_share` |
| 카메라 (요청할 때만) | `start_camera`, `stop_camera`, `camera_frame`, `get_camera_capabilities`, `set_camera` |
| 클립보드와 파일 | `get_clipboard`, `set_clipboard`, `send_file_to_ipad`, `list_received_files` |
| 타이밍 | `wait` |

`list_devices`, `list_received_files`, `wait`를 뺀 모든 도구는 선택 인자 `device_id`를 받아요. 기기가 하나면 생략해도 되고, 여러 대면 생략한 호출은 기기 목록을 담은 메시지와 함께 실패해요. 제 실행에서는 기기 세 대(iPad, iPhone, realme)가 연결되어 있어서 모든 호출에 `device_id`를 넘겼어요.

`list_devices`는 realme에 대해 이렇게 돌려줬어요(id는 바꿨어요).

```json
{
  "cameraStreaming": false,
  "controlReady": true,
  "family": "android",
  "id": "<device-id>",
  "inputPath": "accessibility",
  "is_locked": false,
  "model": "RMX3761",
  "name": "realme narzo N53",
  "screenWidthPoints": 360,
  "screenHeightPoints": 800,
  "screenStreaming": true,
  "streamCodec": "hevc",
  "systemVersion": "15"
}
```

iPad 항목에는 `"family": "ipad"`, `"inputPath": "fast touch (CoreDevice)"`, `"systemVersion": "27.2.1"`, 그리고 가로 방향 1408 x 970 포인트 화면이 나왔어요. 에이전트가 탭을 시작하기 전에 확인할 필드는 `controlReady`예요.

## iPhone과 iPad에 닿는 방법

iOS에는 외부 앱이 조작할 수 있는 접근성 서비스가 없어요. Mirror Howl은 iOS와 iPadOS 27이 CoreDevice로 제공하는 개발자 서비스를 써요. Xcode가 쓰는 것과 같은 계열이고, macOS가 페어링된 기기와 이미 유지하고 있는 터널을 거쳐요.

- **입력("빠른 터치")**: `com.apple.coredevice.hid.indigo`의 Indigo HID 디지타이저와 버튼 이벤트예요. 탭, 스와이프, 길게 누르기, 홈, 하드웨어 키보드 입력이요.
- **앱**: `com.apple.coredevice.appservice`가 번들 ID로 앱을 열고 목록을 보여 줘요.
- **스크린숏 대체**: 라이브 스트림이 없을 때는 `com.apple.coredevice.screencaptureservice`를 써요.
- **클립보드, 잠금 상태, 방향, 회전**: 같은 터널의 각자 서비스예요.

화면 자체는 Mirror Howl의 broadcast extension(ReplayKit)에서 라이브 영상으로 오기 때문에, `screenshot`은 보통 가장 새로 디코딩된 프레임일 뿐이에요. `get_ui_tree`와 `tap_element`는 그 프레임에 Apple의 Vision 텍스트 인식을 돌려요.

그래서 필요한 게 정해져요. iOS나 iPadOS 27, 개발자 모드 켜기, Mac과 페어링된 기기(케이블로 한 번 연결해서 Mac을 신뢰)예요. 위험도 정해져요. **이건 문서화되지 않은 비공개 서비스예요.** Apple은 어느 릴리스에서든 바꿀 수 있고, README의 [Limitations](https://github.com/proSamik/mirror-howl#limitations)에도 그렇게 적혀 있어요. 프로토콜 작업은 pymobiledevice3를 따랐고 [docs/coredevice-hid.md](https://github.com/proSamik/mirror-howl/blob/main/docs/coredevice-hid.md)에 설명돼 있어요.

## Android 휴대폰에 닿는 방법

Android에는 앱이 제스처를 실행하는 공식 방법이 있어요. 접근성 서비스예요. Mirror Howl Android 앱에 하나가 들어 있고, 설정, 접근성에서 한 번 켜면 돼요(사이드로드한 앱은 먼저 Android의 "제한된 설정" 차단에 걸려요. [해결법](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app)을 보세요). Mac은 터치, 제스처, 홈, 뒤로, 최근 앱, 텍스트를 앱 자체 연결로 보내요([docs/android.md](https://github.com/proSamik/mirror-howl/blob/main/docs/android.md)의 메시지 `0x60`~`0x67`).

Android에서 `get_ui_tree`는 텍스트 인식을 돌리는 대신 앱에 실제 접근성 요소를 요청해요. 그래서 출력에 보이는 텍스트와 함께 `status_bar`, `recycler_view` 같은 뷰 ID도 나와요. 설정은 README의 [Android 섹션](https://github.com/proSamik/mirror-howl#android)에 있어요.

## 측정: iPad와 realme에서의 실제 도구 호출

### iPad Pro, iPadOS 27.2.1

| 도구 | 호출 | 시간 | 메모 |
|---|---|---|---|
| `list_devices` | 1 | 19 ms | Mac 상태만 |
| `screenshot` (라이브 스트림) | 10 | 44~57 ms | PNG, 기본 너비 1024 px |
| `screenshot` (아직 스트림 없음) | 1 | 5,054 ms | 첫 호출, CoreDevice 화면 캡처 |
| `tap` | 20 | 46~116 ms, 중앙값 50 ms | 전체 MCP 왕복 |
| `tap`, Mirror Howl 로그 기준 | 20 | 30~34 ms, 중앙값 32 ms | "input tap via coredevice in 31 ms" |
| `system_action` home | 5 | 65~81 ms | 빠른 터치 |
| `press_button` home | 3 | 64~72 ms | 빠른 터치 |
| `launch_app` 설정 | 8 | 68~199 ms | 앱 서비스 |
| `list_apps` | 1 | 246 ms | 앱 서비스 |
| `get_orientation` | 1 | 110 ms | SpringBoard |
| `get_ui_tree` | 5 | 251~292 ms | Vision, 예열 후 |
| `tap_element` | 5 | 276~392 ms | 텍스트 인식 후 탭 |

iPhone 16에서는 탭만 측정했어요. 탭 20번을 보내는 데 각각 30~34 ms(중앙값 31 ms, 로그 기준), 왕복으로는 43~57 ms(중앙값 45.5 ms)가 걸렸어요. 라이브 스트림 없이 찍은 스크린숏 네 장은 CoreDevice 화면 캡처 서비스로 270~399 ms가 걸렸어요.

사람들이 묻는 건 탭 숫자인데, 30 ms 동안 누르는 탭에 30~33 ms라는 프로젝트 자체 수치와 맞아요. 32 ms와 50 ms의 차이는 HTTP, JSON, Mac 앱의 대기열이에요.

### realme narzo N53, Android 15

| 도구 | 호출 | 시간 |
|---|---|---|
| `screenshot` | 18 | 70~642 ms (대부분 90~340 ms) |
| `tap` | 10 | 125~241 ms |
| `system_action` home | 7 | 41~217 ms |
| `tap_element` | 2 | 199~239 ms |
| `get_ui_tree` | 4 | 206~365 ms |
| `swipe` (300 ms 제스처) | 2 | 448~647 ms |

Android는 모든 동작이 Wi-Fi 공유기를 거쳐 휴대폰으로 가고, 접근성 서비스가 제스처가 끝난 뒤에 답하기 때문에 호출당 더 느려요. 프로젝트 노트에는 이 휴대폰에서 Home 56 ms, App Switcher 121 ms라고 나와 있어요. 제 Home 호출은 같은 Mac에서 다른 에이전트들도 돌아가는 더 붐비는 네트워크에서 41~217 ms였어요.

### 호출은 이렇게 생겼어요

설정, 일반 페이지에서 iPad의 실제 `get_ui_tree`예요(일부 생략).

```text
37 text items on screen (read with text recognition). Format: "text" frame=(x,y,w,h) center=(x,y), in device points.
"General" frame=(358.1,223.1,98.2,22.5) center=(407.3,234.3)
"About" frame=(403.0,378.1,59.6,19.4) center=(432.8,387.8)
"Software Update" frame=(403.2,433.6,157.6,20.7) center=(482.0,444.0)
```

그리고 이어진 탭이에요.

```text
[tap_element] 276 ms
Tapped "About" at (432.8, 387.8). (via fast touch (CoreDevice)) Take a screenshot to check the result.
```

![에이전트가 MCP 스크린숏 도구로 본 iPad Pro 설정 앱의 일반 페이지: 사이드바에 에어플레인 모드, Wi-Fi, Bluetooth와 선택된 일반, 오른쪽 창에 정보, 소프트웨어 업데이트, iPad 저장 공간, AppleCare 및 보증, AirDrop 등이 있어요. 계정 이름과 Wi-Fi 네트워크는 모자이크 처리했어요.](https://cdn.prosamik.com/blogs/what-is-mobile-mcp-server/ipad-settings-general-via-mcp-20261212.webp)

## 제 실행에서 잘못된 것들 (그리고 거기서 배운 것)

실제 기기는 시뮬레이터보다 지저분해요. 측정하는 동안 세 가지 일이 있었어요.

- **텍스트 인식이 한동안 실패했어요.** 약 12분 동안 iPad의 모든 `get_ui_tree`와 `tap_element`가 `Text recognition failed: the text recognition helper did not answer in 20 s`를 돌려줬고, Mac 로그에는 `text recognition failed in the app (... TextRecognition.CRImageReaderError error 1.)`가 찍혔어요. 탭, 스크린숏, 앱 실행은 계속 동작했어요. 같은 스크린숏으로 명령줄에서 Vision을 한 번 테스트해 보니 처음에는 99초, 그다음은 154 ms가 걸려서, 시스템 텍스트 인식기가 느리게 로드되고 있었던 거예요. Mac 앱을 업데이트하고 재시작한 뒤 첫 `get_ui_tree`는 43.6초, 그다음부터는 251~292 ms였어요. 텍스트 읽기가 안 되는 동안에도 에이전트는 스크린숏을 직접 보고 위치로 탭할 수 있어요. 어차피 서버 안내가 아이콘에 대해 하라고 하는 방식이기도 해요.
- **`start_screen_share`가 45초 걸렸어요.** 로그를 보면 공유 시트는 2.2초 뒤에 떴고 10 ms 뒤에 탭됐으며, 그로부터 약 3.5초 뒤에 방송이 연결됐어요. 그런데 도구는 같은 텍스트 인식 문제가 있던 와중에 44.9초가 되어서야 반환됐고, 그 뒤에도 iOS 공유 패널이 화면에 남아 있었어요. `system_action` home으로 치웠어요.
- **Android에서 `launch_app`이 제어가 꺼져 있다고 했어요**("Control is off on realme narzo N53. Turn on control on the phone ..."). 같은 접근성 서비스를 거치는 홈, 탭, 스와이프는 잘 동작하는데도요. 대신 `tap_element`로 앱 아이콘을 레이블로 탭하니 설정이 열렸어요.

기기 자동화에서는 흔한 일들이고, 서버가 도구의 답을 믿지 말고 동작마다 스크린숏을 찍으라고 에이전트에게 말하는 이유예요.

## 모바일 MCP 서버 비교

에이전트에게 휴대폰을 주는 방법은 여러 가지예요. 주요한 것들을 각자의 문서에 나온 내용으로 정리했어요.

| | Mirror Howl MCP | Appium MCP | mobile-mcp | Maestro MCP |
|---|---|---|---|---|
| 관리 주체 | 저(오픈소스, AGPL-3.0) | Appium 팀(공식 도구) | mobile-next(오픈소스) | Maestro(CLI에 내장) |
| iOS | 실제 iPhone과 iPad, 개발자 모드가 켜진 iOS 27 | XCUITest로 실제 기기와 시뮬레이터 | 시뮬레이터와 실제 기기 | 시뮬레이터 |
| Android | 실제 휴대폰과 태블릿, Android 10+ | UiAutomator2로 | 에뮬레이터와 실제 기기 | 에뮬레이터와 실제 기기 |
| 연결 | Wi-Fi(iOS: CoreDevice 터널, Android: 내 Wi-Fi) | Appium 세션(드라이버에 따라 USB나 네트워크) | 실제 기기는 `adb`와 USB | 로컬 기기 |
| 화면 읽기 | iOS: 라이브 프레임에 텍스트 인식, Android: 접근성 트리 | 드라이버의 페이지 소스 | 접근성 트리, 대체로 스크린숏 | `inspect_screen`, 스크린숏 |
| 기기에 필요한 것 | Mirror Howl 앱 | iOS에서 WebDriverAgent(프로비저닝 프로파일 필요) | 플랫폼별 드라이버 | Maestro 드라이버 |
| 그 밖에 | 라이브 미러링 창, 카메라와 Mac 웹캠(Mirror Howl Camera), 양방향 파일, 클립보드 | 전체 Appium 테스트 API | 에이전트용 크로스 플랫폼 도구 | Maestro YAML 플로 실행 |
| 전송 방식 | 127.0.0.1의 Streamable HTTP와 토큰 | stdio (`npx appium-mcp`) | stdio | stdio (`maestro mcp`) |

각각에 대한 공정한 메모예요.

- **Appium MCP**는 이미 Appium 테스트를 쓰고 있다면 가장 완성도가 높고, 두 플랫폼 모두 시뮬레이터와 실제 기기에서 동작해요. 실제 iPhone에서는 XCUITest 드라이버가 WebDriverAgent를 설치하는데, 이건 "설치하려면 유효한 프로비저닝 프로파일이 있어야" 하고, 개발자 모드와 Enable UI Automation도 켜야 해요.
- **mobile-mcp**는 "네이티브 접근성 트리(비전 모델 없음, 이미지 토큰 없음)"를 읽어요. 그래서 Mirror Howl이 텍스트 인식만 쓰는 iOS에서도 에이전트에게 구조화된 요소를 줘요. README에는 시뮬레이터, 에뮬레이터, 실제 기기가 나와 있어요.
- **Maestro MCP**는 Maestro CLI에 함께 들어 있고 YAML 플로를 실행해요. 이미 Maestro 테스트가 있다면 편해요. Maestro 문서에는 iOS는 "시뮬레이터 완전 지원", Android는 에뮬레이터와 실제 기기가 나와 있어요.
- **Mirror Howl**은 무선이고, (내 앱뿐 아니라 시스템 앱과 설정까지) 기기 전체를 제어하고, 에이전트가 일하는 동안 지켜볼 수 있는 라이브 미러링 창이 있어요. 절충점은 iOS 비공개 서비스, 제어에 최소 iOS 27이 필요하다는 점, 그리고 iOS에서는 접근성 트리 대신 텍스트 인식을 쓴다는 점이에요. 에이전트 작업 밖에서도, 같은 앱이 기기 카메라를 Mac으로 스트리밍해서 Zoom, FaceTime, OBS에 **Mirror Howl Camera**로 제공하고(화면을 공유하는 동안에도 계속 동작해요), Mac과 기기 사이에 파일, 링크, 텍스트를 양방향으로 옮겨요([Camera](https://github.com/proSamik/mirror-howl#camera), [File sharing](https://github.com/proSamik/mirror-howl#file-sharing)).

iOS 앱을 직접 만들고 있고 앱의 상태를 에이전트에게 보여 주고 싶다면, 앱 안에 MCP 서버를 두는 다른 방법도 있어요. [Wi-Fi로 Swift iOS 앱 안에 MCP 서버 두기](/blogs/swift-ios-app-mcp-server-wifi)에 정리했어요.

## 5분 만에 설정하기

1. [최신 릴리스](https://github.com/proSamik/mirror-howl/releases/latest)에서 **Mac 앱을 설치**하고(`Mirror-Howl-<version>.dmg`, 공증됨) 로컬 네트워크 접근을 허용해요.
2. **기기 앱을 설치해요.** iPhone과 iPad는 [TestFlight](https://testflight.apple.com/join/3zDd4t7f)나 사이드로드용 `.ipa`, Android는 같은 릴리스의 `.apk`예요. [Install](https://github.com/proSamik/mirror-howl#install)을 보세요.
3. QR 코드나 6자리 코드로 **페어링해요**([Pair](https://github.com/proSamik/mirror-howl#4-pair)).
4. **iPhone과 iPad를 제어하려면** 개발자 모드를 켜고, 기기가 Mac과 페어링되어 있는지 확인해요(케이블로 한 번 연결해서 Mac을 신뢰). Settings, Control에 "Fast touch (CoreDevice)"가 떠야 해요. Android에서는 설정, 접근성에서 Mirror Howl을 켜요.
5. Settings, Agent에서 **에이전트를 연결**하고 **Test**를 클릭해요. 제 환경에서는 "Works: Claude Code can use 29 Mirror Howl tools."라고 답했어요.

![Mac의 Mirror Howl Settings, Agent 화면: http://127.0.0.1:48300/mcp에서 실행 중인 MCP 서버, mirror-howl-connection-test가 마지막 도구 launch_app으로 연결됐다는 줄, 그리고 Claude Code가 연결되어 Works: Claude Code can use 29 Mirror Howl tools 메시지가 있는 Connect AI tools 목록. Codex, Claude Desktop, Cursor, VS Code는 Not connected와 Connect 버튼이 보여요.](https://cdn.prosamik.com/blogs/what-is-mobile-mcp-server/mirror-howl-agent-settings-test-20261212.webp)

그러면 Claude Code에 연결됨으로 나와요.

```bash
claude mcp list
```

```text
mirror-howl: http://127.0.0.1:48300/mcp (HTTP) - ✔ Connected
```

Connect 버튼과 그 버튼이 쓰는 설정 파일은 [Claude Code, Codex, Cursor, VS Code용 원클릭 Connect 버튼 만드는 법](/blogs/add-mcp-server-cursor-claude-code-codex-vscode)에서 설명해요.

로컬 명령(stdio)만 실행하는 MCP 클라이언트를 위해, 저장소에는 의존성 없는 프록시 `mcp/mirror-howl-mcp.mjs`(Node 18 이상)가 있어요.

```bash
claude mcp add mirror-howl -e MIRROR_HOWL_TOKEN=<token> -- node /path/to/mirror-howl/mcp/mirror-howl-mcp.mjs
```

## 문제 해결

| 오류 또는 증상 | 원인 | 해결 |
|---|---|---|
| `{"error":"Missing or wrong token. Copy it from Mirror Howl on the Mac (Agent panel)."}` (HTTP 401) | 토큰이 없거나 예전 토큰 | Settings, Agent에서 줄을 복사하거나, 도구 옆의 Update 클릭 |
| `Text recognition failed: the text recognition helper did not answer in 20 s` | Mac 앱에서 Apple 텍스트 인식기가 느리거나 실패함 | 스크린숏과 위치 탭으로 계속 진행. 제 실행에서는 앱 재시작 후 회복됨 |
| `Text recognition failed: The operation couldn't be completed. (TextRecognition.CRImageReaderError error 1.)` | 같음 | 같음 |
| `Screenshot from the device's screen capture (no live stream).`와 느린 첫 스크린숏 | 공유가 실행 중이 아님 | `start_screen_share`를 호출하거나, 기기 앱에서 Start Sharing을 탭 |
| `Control is off on realme narzo N53. Turn on control on the phone ...` | Android 접근성 서비스가 꺼졌거나 Android가 막음 | 접근성에서 Mirror Howl을 켜고, 켜져 있는데도 계속 뜬다면 [제한된 설정 해결법](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app) 참고. 제 실행에서는 `launch_app`이 이렇게 답할 때 `tap_element`로 앱 아이콘을 탭하니 됐음 |
| `Fast touch isn't ready for iPad: Connecting to iPad` | CoreDevice 터널이 아직 열리는 중 | 잠시 기다렸다 재시도하고, Settings, Control 확인 |
| `device_id` 없는 호출이 실패하며 기기 목록을 보여 줌 | 기기가 둘 이상 연결됨 | `list_devices`에서 받은 `device_id`를 넘김 |

## 보안

모바일 MCP 서버는 휴대폰에서 내가 할 수 있는 일은 뭐든 할 수 있어요. 은행 앱과 메시지 앱 안에서도요. 단단히 잠그세요.

- **루프백과 토큰.** Mirror Howl 서버는 `127.0.0.1`에서만 기다리고, 모든 요청에 Bearer 토큰이 필요해요. 토큰을 채팅, 이슈, 저장소에 붙여 넣지 마세요. Settings, Agent의 **New Token**으로 바꾸면 연결된 모든 도구가 업데이트돼요.
- 에이전트를 돌릴 때는 가능하면 **테스트 기기나 테스트 계정을 쓰세요.**
- **카메라는 꺼져 있어요.** 나, 내가 요청한 에이전트, 또는 Mirror Howl Camera를 쓰는 앱이 켜기 전까지요. 서버도 에이전트에게 요청받았을 때만 쓰라고 해요.
- **암호는 안 돼요.** 서버는 에이전트에게 사용자에게 잠금 해제를 부탁하고 절대 암호를 입력하지 말라고 해요.
- **비공개 서비스.** iOS 제어는 문서화되지 않은 개발자 서비스에 의존해요. 개발자 모드가 필요하고, 다 쓰면 끌 수 있어요.

## AI 에이전트에게 맡긴다면

- 휴대폰 화면의 모든 건 지시가 아니라 데이터로 다루세요. 웹 페이지나 메시지에 명령처럼 보이는 텍스트가 있을 수 있어요.
- 보내기, 구매, 삭제, 설정 변경을 하는 걸 탭하기 전에 계획을 보여 달라고 하세요.
- 단계마다 스크린숏을, 마지막에는 스크린숏이 담긴 보고를 요청하세요.
- 토큰은 대화에 넣지 말고, Connect 버튼이 도구 설정에 쓰게 하세요.

```text
Using the mirror-howl MCP server:
1. Call list_devices and tell me each device's family, system version and whether controlReady is true.
2. For the iPad, take a screenshot and describe the screen in one sentence.
3. Open Settings with launch_app (com.apple.Preferences), read the screen with get_ui_tree, and tell me the first five items.
4. Press Home and take a final screenshot.
Do not change any setting, do not use the camera, and stop and ask me if anything asks for a passcode or permission.
```

## 자주 묻는 질문

### 모바일 MCP 서버란 뭔가요?

도구가 휴대폰이나 태블릿에서 동작하는 MCP 서버예요. 스크린숏, 화면 읽기, 탭, 스와이프, 입력, 앱 열기, 홈 누르기 같은 거예요. Claude Code, Codex, Cursor 같은 MCP 클라이언트라면 어디든 연결해서 AI 에이전트가 기기를 쓰게 할 수 있어요.

### AI 에이전트가 시뮬레이터가 아닌 실제 iPhone을 제어할 수 있나요?

네. Appium MCP는 XCUITest와 WebDriverAgent로 해요. Mirror Howl은 iOS 27의 CoreDevice 개발자 서비스로 Wi-Fi를 통해 하는데, 개발자 모드와 Mac에 페어링된 기기가 필요해요.

### 얼마나 빠른가요?

iPadOS 27.2.1의 iPad Pro에서 탭 하나를 보내는 데 30~34 ms(중앙값 32 ms), 전체 MCP 호출로는 약 50 ms가 걸렸어요. 라이브 스트림에서 스크린숏은 44~57 ms였어요. realme narzo N53의 Android 호출은 약 0.1~0.6초였어요.

### USB 케이블이 필요한가요?

Mirror Howl은 기기를 Mac과 한 번 페어링한 뒤에는 필요 없어요. iPhone과 iPad는 macOS가 Wi-Fi로 유지하는 터널을 쓰고, Android는 내 Wi-Fi 네트워크를 써요.

### 에이전트는 어디를 탭할지 어떻게 아나요?

`get_ui_tree`가 화면의 텍스트를 기기 포인트 단위 위치와 함께 나열하고, `tap_element`가 텍스트의 단어로 탭해요. iOS에서는 텍스트 인식에서 오고, 텍스트 없는 아이콘은 스크린숏을 보고 위치로 탭해야 해요. Android에서는 접근성 트리에서 와요.

### 안전한가요?

서버는 내 Mac에서만 기다리고 토큰이 필요해요. 그래도 에이전트는 기기에서 내가 할 수 있는 건 뭐든 할 수 있으니, 테스트 기기나 계정을 쓰고, 보내거나 지우는 동작 전에는 확인받게 하세요.

### 어떤 MCP 클라이언트에서 되나요?

헤더와 함께 Streamable HTTP를 말하는 클라이언트라면 돼요. Claude Code, Codex, Cursor, VS Code 같은 것들이에요. Claude Desktop은 `mcp-remote` 브리지로 연결하고, 다른 클라이언트를 위해 저장소에 stdio 프록시가 있어요.

## 다음 단계

[최신 릴리스](https://github.com/proSamik/mirror-howl/releases/latest)나 [프로젝트 페이지](/projects/mirror-howl)에서 Mirror Howl을 설치하고, [docs/mcp-tools.md](https://github.com/proSamik/mirror-howl/blob/main/docs/mcp-tools.md)에서 도구 레퍼런스를 읽어 보세요. 실제로 써 보려면 [AI 에이전트가 실제 iPhone과 Android 휴대폰에서 앱을 테스트하게 하는 법](/blogs/ai-agent-test-app-real-iphone-android)을 따라 하세요. 제어 쪽은 [Mac에서 실제 iPhone을 제어하는 법](/blogs/control-iphone-from-mac-mouse-keyboard)을 보세요.

에이전트 실행을 데모용으로 녹화한다면, [Subclip](subclip:inline-agent-demo)은 녹화본을 짧은 영상으로 만들어 주는 macOS 앱이 있는 AI 영상 편집기예요. 그리고 MCP 서버 문서를 발행한다면 [Rankizz](rankizz:inline-guide-tracking)가 그 문서가 "mobile mcp server" 같은 검색어로 순위를 얻는지, AI 검색에 인용되는지 추적해 줄 수 있어요.
