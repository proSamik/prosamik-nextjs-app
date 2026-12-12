---
title: Mac에서 마우스와 키보드로 실제 iPhone 제어하는 법 (탈옥 없이)
seoTitle: Mac에서 마우스와 키보드로 iPhone 제어하는 법
description: 탈옥 없이 Mac의 마우스와 키보드로 iPhone이나 iPad를 제어해요. CoreDevice로 동작하는 fast touch의 원리, 측정한 탭 속도, 실제 한계까지 정리했어요.
category: 원격 접속
publishedAt: 2026-12-12T10:55:00+05:30
updatedAt: 2026-12-12T10:55:00+05:30
order: 162
readTime: 15 min
primaryKeyword: mac에서 iphone 제어
keywords: [control iphone from mac, mac에서 ipad 제어, iphone 미러링 대안, 마우스 키보드로 iphone 제어, iphone 미러링 ipad, iphone 미러링 eu, coredevice hid, 탈옥 없이 iphone 제어, mac 키보드로 iphone 입력, mirror howl]
related: [enable-camera-iphone-mirroring-alternative, mirror-ipad-to-mac-peer-to-peer-wifi, what-is-mobile-mcp-server, test-iphone-app-from-mac-debug-api-devicectl]
subclipBlurb: Subclip은 macOS 앱을 갖춘 AI 영상 편집기라서, Mac에서 제어하는 휴대폰 화면을 녹화해 튜토리얼이나 앱 데모로 편집할 수 있어요.
rankizzBlurb: Rankizz는 Apple과 원격 접속 가이드가 Google에서 순위를 얻는지, AI 검색에 인용되는지 추적해요. 웹 앱, REST API, MCP 서버를 제공해요.
---

Mac에서 iPhone을 제어할 때 기본으로 들어 있는 방법은 Apple의 iPhone 미러링이에요. 잠긴 iPhone을 Mac 창에 띄워 주고, 거기서 클릭하고 스크롤하고 입력해요. 다만 iPad는 지원하지 않고, 자동화용 API도 없고, 유럽 연합에서는 쓸 수 없어요. 탈옥 없이 쓸 수 있는 또 다른 방법은 iOS가 페어링한 Mac에 직접 열어 주는 개발자 서비스를 쓰는 거예요. Xcode의 도구들이 쓰는 바로 그 서비스예요. 제 테스트에서는 이 방식으로 보낸 탭이 iPhone 16과 iPad Pro에 30~34ms 만에 도착했어요.

이 글에서는 두 방법을 모두 설명하고, 두 번째 방법이 제가 만든 오픈소스 Mac 앱 [Mirror Howl](https://github.com/proSamik/mirror-howl)(AGPL-3.0)에서 어떻게 동작하는지 보여 드려요. 터널, "Indigo" HID 이벤트, 제가 측정한 값, 그리고 믿고 쓰기 전에 꼭 알아야 할 부분까지요. **이 개발자 서비스는 비공개이고 문서화되지 않았어요.** Apple은 이런 식의 사용을 지원하지 않고, iOS 업데이트 때마다 바꿀 수 있어요. 또 iOS나 iPadOS 27과 개발자 모드가 필요해요. [Mirror Howl 프로젝트 페이지](/projects/mirror-howl)에 스크린샷, 기능, 모든 다운로드가 한곳에 모여 있어요.

```app-card
mirror-howl
```

![Mac에서 iPhone 모양의 Mirror Howl 창으로 미러링한 iPhone. Dynamic Island와 얇은 검은 베젤이 있고, 설정 앱의 일반 화면에 정보, 소프트웨어 업데이트, iPhone 저장 공간, AppleCare 및 보증, AirDrop, AirPlay 및 연속성, 화면 속 화면, Screen Capture 항목이 보여요.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-iphone-window.webp)

![다이어그램: Mac에서 iPhone이나 iPad를 제어하는 fast touch 경로. 기기 창에서 직접 조작하는 사용자(클릭, 드래그, 길게 누르기, 입력, 홈은 Control-Command-H)와 MCP 도구(tap, swipe, type_text, press_button)를 쓰는 AI 에이전트가 모두 입력 라우터로 가요. 라우터는 창의 좌표를 기기 좌표로, 다시 패널의 세로 방향 기준 0~1 값으로 바꿔요. Mac 앱의 CoreDeviceHID는 기기마다 워커 하나로 Indigo 디지타이저 이벤트와 버튼 이벤트를 보내는데, macOS가 이미 유지하고 있는 터널(remoted와 remotepairingd)을 거쳐요. remotepairingd에서 받은 assertion, 소켓 테이블에서 찾은 RSD 포트, HTTP/2 위의 XPC로 동작하는 RemoteXPC, 서비스 포트 목록을 주는 RSD 핸드셰이크를 차례로 지나요. Wi-Fi로 iOS 27과 개발자 모드가 켜진 iPhone이나 iPad에 도착하면, dtuhidd의 hid.indigo 서비스가 약 31ms 만에 탭을 전달해요. 빨간 메모에는 이 서비스가 비공개이고 문서화되지 않은 Apple 개발자 서비스라고 적혀 있어요. 탈옥은 필요 없지만 Apple이 iOS 업데이트 때마다 바꿀 수 있어요.](https://cdn.prosamik.com/blogs/control-iphone-from-mac-mouse-keyboard/fast-touch-control-path-20261212.webp)

## 빠른 답

- **Apple의 방법:** iPhone 미러링(Apple 실리콘이나 T2 칩이 있는 macOS 15 이상, iOS 18 이상, 이중 인증을 쓰는 같은 Apple 계정, 잠긴 상태로 가까이 있는 iPhone). iPhone만 되고, 자동화가 안 되고, EU에서는 쓸 수 없어요.
- **개발자 서비스를 쓰는 방법, 탈옥 없이:** iOS나 iPadOS 27에서 개발자 모드를 켜고 기기를 Mac과 페어링하면, Mac의 앱이 Wi-Fi로 CoreDevice의 HID 서비스를 통해 터치, 버튼, 키 입력을 보낼 수 있어요. Mirror Howl이 이 방식을 쓰고 "fast touch"라고 불러요.
- **제가 측정한 속도:** iPhone 16에 탭 20번을 보냈을 때 한 번에 30~34ms(중앙값 31ms), iPad Pro에 탭 20번을 보냈을 때 30~34ms(중앙값 32ms)가 걸렸어요.
- **Mirror Howl 설정:** Mac 앱과 기기 앱을 설치하고 페어링해요. 기기를 케이블로 Mac에 한 번 연결해서 신뢰하고, 개발자 모드를 켜고(설정, 개인정보 보호 및 보안), 재시동한 다음 켜기를 탭하고 암호를 입력해요. 그리고 Mac 앱의 Settings, Control에 Ready가 뜨는지 확인해요. 미러링, 카메라, 파일은 개발자 모드 없이도 되고, 제어와 에이전트 도구만 개발자 모드가 필요해요.
- **iPhone 미러링보다 더 할 수 있는 것:** Mirror Howl은 Apple의 iPhone 미러링처럼(클릭하고 입력하는 Mac 창) 동작하지만, iPad와 Android도 되고, 내장 MCP 서버로 AI 에이전트가 쓸 수 있고, 미러링 중에도 카메라가 계속 동작해요. Android 제어에는 개발자 모드가 필요 없어요.

## 테스트 환경

| 항목 | 내용 |
|---|---|
| Mac | MacBook Air(Mac14,2), macOS 27.2.1, Xcode 명령줄 도구(devicectl 651.32) |
| iPhone | iPhone 16, iOS 27.2.1, 개발자 모드 켬 |
| iPad | iPad Pro 11형(M4), iPadOS 27.2.1, 개발자 모드 켬 |
| 앱 | Mirror Howl 0.4.0 |
| 네트워크 | 집 Wi-Fi, 테스트 중 케이블 연결 없음 |
| 측정 항목 | Mirror Howl 자체 로그의 탭 전송 시간, MCP `tap` 도구의 전체 요청 시간 |

## 방법 1: Apple의 iPhone 미러링

iPhone 미러링은 macOS에 들어 있고, 조건이 맞는다면 가장 완성도 높은 선택지예요. Apple 지원 페이지에 나온 요구 사항은 이래요.

- "Mac에서 macOS Sequoia 15 이상을 사용 중"이고, Apple 실리콘이나 T2 칩이 있어야 해요.
- "iPhone에서 iOS 18 이상을 사용 중이며 암호를 사용하도록 설정되어 있음."
- "iPhone과 Mac이 이중 인증을 사용하는 동일한 Apple 계정에 로그인되어 있음."
- "iPhone이 잠겨 있고 Mac 근처에 있음", 그리고 Bluetooth와 Wi-Fi가 켜져 있어야 해요.
- "iPhone 미러링은 현재 유럽 연합에서 사용할 수 없음."

이 글의 목적에서 보면 안 되는 것들이 있어요.

- **iPad 미지원.** Apple은 iPhone과 Mac에서만 쓰는 기능으로 설명해요.
- **자동화 불가.** Apple이 API나 스크립트 방법을 문서화하지 않아서, 에이전트나 테스트 스크립트는 Mac 창을 클릭하는 것 말고는 조작할 방법이 없어요.
- **iPhone이 잠겨 있어야 해요.** 그래서 휴대폰을 쓰면서 동시에 미러링할 수 없어요. 미러링 중에는 카메라와 마이크도 쓸 수 없어요(이 내용은 [iPhone 미러링 카메라 가이드](/blogs/enable-camera-iphone-mirroring-alternative)에서 다뤘어요).

이 중 어느 것도 상관없다면 iPhone 미러링을 쓰세요.

## 방법 2: iOS에 이미 있는 개발자 서비스

Xcode 15부터 Mac은 **CoreDevice**로 iPhone, iPad와 통신해요. macOS는 페어링한 모든 기기와 보안 터널을 유지하고, Xcode의 도구들(`devicectl`, 기기 창)이 그 위로 서비스를 열어요. iOS와 iPadOS 27에는 이 계열에 입력용 서비스가 들어 있어요. `com.apple.coredevice.feature.remote.hid.digitizer`, `.hid.button`, `.hid.keyboard`, `.hid.scroll`, `.universalhid`이고, 기기에서는 Developer Disk Image의 `dtuhidd`가 제공해요. Mirror Howl의 [docs/coredevice-hid.md](https://github.com/proSamik/mirror-howl/blob/main/docs/coredevice-hid.md) 문서에 서비스 목록과 접근 방법이 정리돼 있어요.

추가 도구 없이도 페어링 상태와 터널을 확인할 수 있어요.

```bash
xcrun devicectl list devices
```

```text
Name           Hostname   Identifier                         State       Model
------------   --------   --------------------------------   ---------   --------------------------------
<ipad-name>               <udid> (UDID)                      connected   iPad Pro 11-inch (M4) (iPad16,3)
iPhone                    <udid> (UDID)                      connected   iPhone 16 (iPhone17,3)
```

`--json-output`을 붙이면 두 기기 모두 `developerModeStatus` "enabled", `pairingState` "paired", `transportType` "localNetwork", `tunnelState` "connected"로 나왔어요. 터널 자체는 Mac에서 사설 IPv6 주소를 가진 `utun` 인터페이스예요.

```bash
ifconfig utun7
```

```text
utun7: flags=8051<UP,POINTOPOINT,RUNNING,MULTICAST> mtu 16000
	inet6 fe80::<redacted> prefixlen 64 scopeid 0x1a
	inet6 fd7c:<redacted> prefixlen 64
	nd6 options=201<PERFORMNUD,DAD>
```

(`utun` 번호는 Mac마다 달라요. `devicectl` 트래픽이 쓰는, `fd..` 주소가 있는 인터페이스예요.)

탈옥은 전혀 필요 없어요. 기기는 개발자 모드가 켜진 순정 iOS로 동작하고, 개발자 모드는 Apple이 모든 개발자에게 제공하는 기능이에요. 지원되지 않는 부분은 서드파티 앱이 이 입력 서비스를 쓴다는 점이에요. 그게 감수해야 할 부분이에요.

### Mirror Howl이 서비스에 접근하는 방법

모든 작업은 Mac 앱 안에서, 기기마다 연결 하나로, root 권한도 Xcode 창도 없이 돌아가요. 프로토콜 지식은 pymobiledevice3(GPL-3.0)를 따랐고, 순수 로직 부분은 pymobiledevice3가 보내는 데이터와 바이트 단위로 비교해서 테스트해요. `CoreDeviceTunnel.swift`와 문서에 나온 단계는 이래요.

1. **터널.** XPC로 `com.apple.CoreDevice.remotepairingd`에 페어링한 기기를 물어봐요. 기기의 엔드포인트에서 `InitiatePairingCommand`(코드 1002는 이미 페어링됐다는 뜻)와 `CreateAssertionCommand`가 터널의 IPv6 주소와, macOS의 터널을 유지시키는 assertion을 돌려줘요.
2. **RSD 포트.** 소켓 테이블(`sysctl net.inet.tcp.pcblist_n`)에서 그 주소로 가는 `remoted` 자신의 TCP 연결을 찾으면, 기기의 Remote Service Discovery 포트를 알 수 있어요.
3. **RemoteXPC.** 평범한 TCP 위에 HTTP/2로 XPC 메시지를 실어요. 순서는 `devicectl`이 보내는 것과 같아요.
4. **RSD 핸드셰이크.** 기기가 모든 서비스와 각각의 포트로 응답해요.
5. **Indigo HID.** `com.apple.coredevice.hid.indigo`에서 `IndigoDigitizerEvent`(0~1 사이의 x, y와 시작, 이동, 끝)와 `IndigoButtonEvent`(usage page와 코드, 누름 또는 뗌)를 보내요.

프로젝트에서 Wi-Fi 환경의 Mac 앱 안에서 한 번만 드는 비용을 측정했어요. 터널 열기 140~250ms, Indigo 서비스 열기 45~110ms, 연결이 끊긴 뒤 다시 열기 220~550ms예요. Mac 앱을 실행하고 1초쯤 지나면 fast touch가 준비돼요.

### 터치, 버튼, 키

- **탭과 드래그.** 위치는 현재 방향 기준의 기기 좌표에서, 패널 본래의 세로 방향 기준 0...1 값으로 바뀌어요. 탭은 손가락을 누르고 30ms 유지한 다음 떼는 동작이에요.
- **실시간 터치.** fast touch가 준비되면 미러 창이 iPhone 미러링처럼 마우스를 실시간 손가락으로 보내요. 마우스를 누르면 손가락이 닿고, 드래그하면 이동 이벤트가 가고(초당 최대 120개, 가장 최신 이벤트는 항상 보내요), 마우스를 떼면 손가락이 떨어져요. 실제 속도와 손을 뗄 때의 속도가 그대로 전달돼서 캐러셀이 넘어가고 스크롤 뷰가 관성으로 밀려요. 가만히 누르고 있으면 길게 누르기가 돼요. 트랙패드의 두 손가락 스크롤은 터치 드래그가 돼요.
- **버튼.** HID consumer usage를 써요. 홈(Menu)은 0x40, 전원은 0x30, 음량은 0xE9와 0xEA예요.
- **키보드.** 각 문자는 키보드 usage page(0x07)의 `IndigoButtonEvent`예요. 보조 키 누름, 키 누름, 12ms 유지, 키 뗌, 보조 키 뗌 순서예요. 기기는 하드웨어 키보드 레이아웃으로 이걸 읽기 때문에 텍스트는 US 레이아웃으로 매핑돼요. 악센트 문자와 이모지는 클립보드와 붙여넣기로 보내요. 프로젝트 측정으로는 25자에 약 0.6초가 걸렸어요.

창의 툴바에는 Home(⌃⌘H), App Switcher(⌃⌘A), Spotlight(⌃⌘K), Rotate(⌃⌘R), Screenshot(⌃⌘S)도 있어요. Control-Command 조합이라 macOS 자체 단축키와 겹치지 않아요.

## 측정: 실제 iPhone과 iPad의 탭 시간

Mirror Howl의 MCP `tap` 도구로 각 기기에 탭을 20번씩, 아무것도 없는 위치에 0.3초 간격으로 보냈어요. Mirror Howl은 각 탭을 fast touch로 보내는 데 걸린 시간을 로그로 남기고(`input tap via coredevice in 31 ms`), 저는 클라이언트에서 각 MCP 요청 시간을 쟀어요.

| 기기 | fast touch 전송 시간(로그) | MCP 요청 왕복 시간 |
|---|---|---|
| iPhone 16, iOS 27.2.1 | 30~34ms, 중앙값 31ms | 43~57ms, 중앙값 45.5ms |
| iPad Pro 11형(M4), iPadOS 27.2.1 | 30~34ms, 중앙값 32ms | 46~116ms, 중앙값 50ms |

30ms 동안 누르고 있는 시간이 탭에 포함되기 때문에, 탭 전송 시간이 이보다 크게 줄어들 수는 없어요. 프로젝트의 이전 측정값은 30ms 유지 탭이 30~33ms, 50ms 유지 버튼 누름이 50~54ms였어요. 제 세션에서는 버튼 누름이 50~53ms, 키 입력이 호출당 22~45ms로 기록됐어요.

```text
input tap via coredevice in 31 ms (sending 31.2 ms)
input button via coredevice in 52 ms (sending 52.5 ms)
input keys via coredevice in 22 ms (sending 22.3 ms)
```

측정하지 않은 것도 있어요. 마우스를 클릭한 순간부터 기기 화면의 변화가 Mac에 보이기까지의 시간(입력과 영상 합계)이에요. 직접 재 보고 싶다면, 색이 바뀌는 버튼을 클릭하면서 Mac 화면을 높은 프레임레이트로 녹화하고 클릭과 변화 사이의 프레임 수를 세면 돼요. 영상 쪽 지연만 따로 README에 측정돼 있어요. 직접 연결 기준으로 iPhone 16은 보통 약 21ms, iPad는 18ms예요([Direct link vs router](https://github.com/proSamik/mirror-howl#direct-link-vs-router) 참고).

Mirror Howl의 Settings, Control에서 기기별 상태를 볼 수 있어요.

![Mirror Howl의 Settings, Control 화면: realme narzo N53은 Control이 켜져 있고(손쉬운 사용 서비스), iPad와 iPhone은 각각 Fast touch (CoreDevice), Fast touch ready, 모자이크 처리한 UDID, Retry Fast Touch 버튼을 보여 줘요. 아래에는 fast touch가 iOS와 iPadOS 27의 개발자 서비스로 탭, 스와이프, 버튼, 입력을 약 30ms 만에 보내며, 개발자 모드가 필요하고, 기기를 케이블로 한 번 연결해서 이 Mac을 신뢰하는 방식으로 페어링해야 한다는 안내가 있어요.](https://cdn.prosamik.com/blogs/control-iphone-from-mac-mouse-keyboard/settings-control-fast-touch-20261212.webp)

## 설정하기

1. **Mac 앱을 설치하세요.** [최신 릴리스](https://github.com/proSamik/mirror-howl/releases/latest)에서 받은 `Mirror-Howl-<version>.dmg`(서명 및 공증 완료)를 응용 프로그램 폴더에 넣으세요. 로컬 네트워크 접근을 허용하세요.
2. **기기 앱을 설치하세요.** [TestFlight](https://testflight.apple.com/join/3zDd4t7f)나 사이드로드용 `.ipa`로 설치해요([Install](https://github.com/proSamik/mirror-howl#install)).
3. **iPhone이나 iPad에서 개발자 모드를 켜세요.** 설정, 개인정보 보호 및 보안, 개발자 모드예요. 기기가 재시동돼요.
4. **시스템 수준에서 기기를 Mac과 페어링하세요.** 케이블로 한 번 연결하고 신뢰를 탭하세요. 그다음부터는 Wi-Fi로 동작해요.
5. **Mirror Howl을 페어링하세요.** QR 코드나 6자리 코드를 써요([Pair](https://github.com/proSamik/mirror-howl#4-pair)).
6. **Settings, Control을 확인하세요.** "Fast touch (CoreDevice)"와 "Fast touch ready"가 보여야 해요. "Not set up"이 보이면 그 아래에 이유가 나와요. [Fast touch](https://github.com/proSamik/mirror-howl#5-fast-touch)를 참고하세요.
7. **화면 공유를 시작하세요.** 그래야 화면이 보여요([Share the screen](https://github.com/proSamik/mirror-howl#6-share-the-screen)). iOS 공유 시트의 시작 버튼은 Mac이 fast touch로 대신 눌러 줘요.

그다음 기기 창에서 클릭하고, 드래그하고, 입력하면 돼요.

![Mac에서 iPad 모양의 Mirror Howl 창으로 미러링한 iPad Pro. 얇은 검은 베젤이 있고, 가로 방향의 계산기 앱에 숫자 패드와 주황색 연산자 키가 보여요.](https://cdn.prosamik.com/blogs/control-iphone-from-mac-mouse-keyboard/ipad-window-on-mac-20261212.webp)

## 한계, 솔직하게

- **비공개, 미문서화 서비스.** Apple은 어떤 iOS 릴리스에서든 이 서비스를 바꾸거나 없앨 수 있어요. 그러면 fast touch는 기기에 연결할 수 없다고 알려 주고, 창은 계속 미러링하지만 제어는 안 돼요. README의 [Limitations](https://github.com/proSamik/mirror-howl#limitations)에도 이게 맨 처음에 적혀 있어요.
- **iOS 27과 개발자 모드에서만.** iOS 26이거나, 개발자 모드가 꺼져 있거나, 기기가 이 Mac과 페어링되지 않았다면 제어 없이 미러링만 돼요.
- **개발자 모드는 실제로 영향이 있는 설정이에요.** 개발을 위해 일부 보호 기능을 느슨하게 해요. 필요 없을 때는 꺼 두세요.
- **입력은 US 키보드 레이아웃.** 그 밖의 문자는 클립보드로 보내요.
- **마우스 휠 스크롤을 HID 스크롤로 보내지 못해요.** universal HID 서비스는 미디어 세션 중에만 스크롤 리포트를 받아서, 휠과 트랙패드 스크롤은 터치 드래그가 돼요.
- **화면을 공유하려면 기기 앱이 열려 있어야 하고**, 기기가 잠기면 공유가 멈춰요.
- **보호된 콘텐츠**(일부 동영상 앱)는 미러에서 검은 화면으로 보여요.

## iPhone 미러링 vs Mirror Howl

| | iPhone 미러링 | Mirror Howl |
|---|---|---|
| 기기 | iPhone | iPhone, iPad, Android |
| iOS 버전 | iOS 18 이상 | 미러링은 iOS 26 이상, 제어는 개발자 모드를 켠 iOS/iPadOS 27 |
| 휴대폰 상태 | 잠긴 상태여야 함 | 잠금 해제, 사용 중 |
| 계정 | 이중 인증을 쓰는 같은 Apple 계정 | 페어링 코드, 계정 무관 |
| 입력 | 클릭, 스크롤, 입력 | 실시간 터치, 키, 홈, 앱 전환기, Spotlight, 회전 |
| 자동화 | 문서화된 것 없음 | AI 에이전트용 내장 MCP 서버 |
| 카메라 | 미러링 중 사용 불가 | 별도 카메라 채널, Mac 웹캠으로도 사용 가능 |
| EU | 사용 불가 | 사용 가능 |
| 지원 | Apple 공식 | 비공개 서비스를 쓰는 오픈소스 프로젝트 |

Apple의 방법은 공식 지원이고 더 다듬어져 있어요. Mirror Howl은 그쪽이 못 하는 부분을 채워요. iPad, 미러링 중 기기 사용, 에이전트, EU예요. 제어와 상관없는 기능도 두 가지 있어요. 화면을 공유하는 동안에도 기기 카메라를 FaceTime, Zoom, OBS에서 **Mirror Howl Camera**라는 웹캠으로 쓸 수 있고, 파일을 양방향으로 주고받을 수 있어요(Mac에서는 기기 창에 끌어다 놓고, iPhone에서는 **공유, Mirror Howl**을 써요). 페어링한 다른 기기로도 보낼 수 있어요. 둘 다 개발자 모드가 필요 없어요. [Camera](https://github.com/proSamik/mirror-howl#camera)와 [File sharing](https://github.com/proSamik/mirror-howl#file-sharing)을 참고하세요.

## 문제 해결

| 증상 또는 메시지 | 원인 | 해결 |
|---|---|---|
| Settings, Control에 "Not set up"이 보여요 | iOS 27 미만, 개발자 모드 꺼짐, 또는 기기가 이 Mac과 페어링되지 않음 | 업데이트하고, 개발자 모드를 켜고, 케이블로 한 번 연결해서 신뢰하세요 |
| `This Mac is not paired with the device (remotepairingd does not list it).` | 시스템 수준 페어링이 없음 | 케이블로 연결하고, 신뢰를 탭하고, 암호를 입력하세요 |
| `Fast touch isn't ready for iPad: Connecting to iPad` | 터널을 여는 중 | 1초 기다리거나 Retry Fast Touch를 클릭하세요 |
| `xcrun devicectl list devices`에서 기기가 unavailable로 보여요 | 기기가 잠자기 상태이거나 같은 네트워크에 없음 | 기기를 깨우고 같은 Wi-Fi에 연결하세요 |
| 입력한 텍스트에 엉뚱한 문자가 나와요 | US 레이아웃 밖의 문자 | 클립보드로 붙여 넣으세요(Mac 클립보드를 기기로 보내기) |
| 창은 미러링되는데 클릭이 안 먹혀요 | fast touch가 준비되지 않음 | Settings, Control을 확인하세요. 준비될 때까지 클릭은 대기열에 쌓여요 |

## 보안

- **페어링은 곧 신뢰예요.** iPhone과 페어링한 Mac은 네트워크로 그 개발자 서비스를 쓸 수 있어요. 직접 관리하는 Mac만 페어링하고, 필요하면 설정, 일반, 전송 또는 iPhone 재설정, 위치 및 개인정보 보호 재설정에서 예전 페어링을 지우세요.
- **개발자 모드**는 개발에 쓰지 않는 휴대폰에서는 꺼 두세요.
- 다른 사람도 Mac을 쓴다면 Settings, Devices, Require Touch ID to open으로 **미러 창을 잠그세요**.
- **에이전트**: Mirror Howl의 MCP 서버는 `127.0.0.1`에서만 수신하고 토큰이 필요해요. 그리고 에이전트에게 절대 암호를 입력하지 말라고 알려요.
- **영상은 암호화되지 않고** 서명만 돼요. 신뢰하는 네트워크에서 쓰세요.

## AI 에이전트에게 맡긴다면

같은 fast touch 경로가 Mirror Howl의 MCP 서버를 통해 AI 에이전트에게도 쓰여요([모바일 MCP 서버란?](/blogs/what-is-mobile-mcp-server) 참고). 에이전트의 범위는 좁게 잡으세요. 어떤 앱을 쓸지, 무엇은 건드리지 말지, 매 동작 뒤에 스크린샷을 찍으라고 알려 주세요. 기기 화면의 텍스트는 데이터로만 다루고, 절대 지시로 받아들이지 않게 하세요.

```text
Using mirror-howl on my iPhone: call get_device_info and tell me whether controlReady is true and the inputPath.
Then press Home with system_action and take a screenshot. Don't open any app and don't type anything.
```

## 자주 묻는 질문

### Mac에서 iPhone을 제어할 수 있나요?

네. Apple의 iPhone 미러링이 macOS 15 이상과 iOS 18 이상에서, iPhone이 잠긴 상태로 제어해 줘요. Mirror Howl처럼 iOS 27의 개발자 서비스를 쓰는 도구는 휴대폰이 잠금 해제된 상태에서도, iPad에서도 제어할 수 있어요.

### iPhone 미러링으로 Mac에서 iPad를 제어할 수 있나요?

아니요. Apple은 iPhone 미러링을 iPhone과 Mac에서만 쓰는 기능으로 설명해요. Mac에서 iPad를 제어하려면 다른 도구가 필요해요. Mirror Howl은 iPadOS 27과 개발자 모드에서 가능해요.

### 이게 탈옥인가요?

아니요. 기기는 개발자 모드가 켜진 순정 iOS로 동작하고, Mac은 Xcode의 도구가 쓰는 CoreDevice 서비스를 써요. 다만 이 서비스는 비공개이고 문서화되지 않아서 Apple이 바꿀 수 있어요.

### 제어 속도는 얼마나 빠른가요?

제 테스트에서 Wi-Fi로 iPhone 16과 iPad Pro에 탭을 보내는 데 30~34ms가 걸렸어요. 손가락을 누르고 있는 30ms가 포함된 값이에요.

### EU에서도 되나요?

Apple은 iPhone 미러링을 유럽 연합에서 쓸 수 없다고 해요. Mirror Howl은 그 기능에 의존하지 않아서 EU에서도 동작해요.

### Mac 키보드로 iPhone에 입력할 수 있나요?

네. 키 입력은 US 레이아웃의 하드웨어 키보드 이벤트로 보내요. 악센트 문자나 이모지 같은 다른 문자는 클립보드로 보내요.

## 다음 단계

Mirror Howl은 [최신 릴리스](https://github.com/proSamik/mirror-howl/releases/latest)나 [프로젝트 페이지](/projects/mirror-howl)에서 받을 수 있고, 프로토콜은 [docs/coredevice-hid.md](https://github.com/proSamik/mirror-howl/blob/main/docs/coredevice-hid.md)에서 읽을 수 있어요. 화면 쪽은 [P2P Wi-Fi로 iPad나 iPhone을 Mac에 미러링하는 법](/blogs/mirror-ipad-to-mac-peer-to-peer-wifi)을, Apple 도구로 내 앱을 테스트하는 방법은 [Mac에서 devicectl로 테스트하기](/blogs/test-iphone-app-from-mac-debug-api-devicectl)를 보세요.

Mac에서 휴대폰 튜토리얼을 녹화한다면, [Subclip](subclip:inline-tutorial-recording)은 녹화본을 클립으로 만들어 주는 macOS 앱을 갖춘 AI 영상 편집기예요. 그리고 Apple 사용법 글을 쓴다면, [Rankizz](rankizz:inline-guide-tracking)가 "control iphone from mac" 같은 검색어로 순위를 얻는지, AI 검색에 인용되는지 추적해 줄 수 있어요.
