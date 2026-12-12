---
title: idb란? Meta의 iOS 자동화 도구를 실제 iPhone에서 테스트해 봤어요
seoTitle: idb란? Facebook의 iOS 자동화 도구 직접 테스트
description: idb(iOS Development Bridge)는 iOS 시뮬레이터와 기기를 자동화하는 Meta의 오픈소스 CLI예요. 무엇을 하는지, 실제 iPhone과 iPad에서는 어땠는지 정리했어요.
category: 개발자 도구
publishedAt: 2026-12-12T13:30:00+05:30
updatedAt: 2026-12-12T13:30:00+05:30
order: 176
readTime: 16 min
primaryKeyword: idb ios
keywords: [idb ios, facebook idb, fb-idb, idb_companion, ios development bridge, idb 실제 기기, idb ui tap, idb devicectl 비교, idb appium 비교, idb wifi iphone, idb homebrew 설치, meta idb]
related: [what-is-mobile-mcp-server, ai-agent-test-app-real-iphone-android, control-iphone-from-mac-mouse-keyboard, test-iphone-app-from-mac-debug-api-devicectl]
subclipBlurb: Subclip은 macOS 앱이 있는 AI 영상 편집기라서, idb video나 기기 미러링으로 녹화한 mp4를 짧은 테스트 리포트나 데모로 자를 수 있어요.
rankizzBlurb: Rankizz는 iOS 도구 가이드가 Google에서 순위를 얻는지, AI 검색에 인용되는지 추적해요. 웹 앱, REST API, MCP 서버를 제공해요.
---

idb는 iOS Development Bridge의 줄임말로, Mac에서 iOS 시뮬레이터와 기기를 자동화하는 Meta(Facebook)의 오픈소스 명령줄 도구예요. 두 부분으로 되어 있어요. Mac에서 돌면서 Apple의 비공개 프레임워크와 통신하는 Swift gRPC 서버 `idb_companion`과, 같은 Mac이나 다른 컴퓨터에서 실행할 수 있는 Python 클라이언트 `idb`(`pip install fb-idb`)예요. 이걸로 앱을 설치하고 실행하고, 스크린숏을 찍고, 영상을 녹화하고, 로그를 스트리밍하고, 파일을 넣고 빼고, 접근성 트리를 읽고, 탭, 스와이프, 텍스트를 보낼 수 있어요. 대부분 일관된 명령 하나의 체계로요.

Xcode 27.2가 있는 Mac에 설치해서, iOS와 iPadOS 27.2.1의 실제 iPhone 16과 iPad Pro에 연결해 봤어요. 둘 다 페어링되어 있고 개발자 모드가 켜져 있었어요. 짧게 말하면, idb는 확실히 살아 있고(2주 전에 릴리스, 어제도 커밋), iOS 27.2 시뮬레이터에서는 해 본 건 전부 됐어요. 제 실제 기기들은 Mac에 Wi-Fi로만 연결되어 있었는데, idb는 그걸 아예 보지 못했어요. `idb list-targets`가 `No available targets`라고 했어요. 아래에 전체 기록, 그 이유, 그리고 idb를 Apple의 `devicectl`, XCUITest와 Appium, 그리고 Wi-Fi로 실제 iPhone, iPad, Android 휴대폰을 제어하는 제 오픈소스 Mac 앱(AGPL-3.0) [Mirror Howl](https://github.com/proSamik/mirror-howl)([프로젝트 페이지](/projects/mirror-howl))과 비교한 내용이 있어요. 각각 어디서 더 나은 선택인지, idb가 제 앱보다 나은 곳까지 분명히 적을게요.

```app-card
mirror-howl
```

![iPad 모양의 얇은 검은 베젤이 있는 Mirror Howl 창으로 Mac에 미러링된 iPad Pro. 가로 방향의 계산기 앱이 보이고, 오른쪽 위에 창 도구 막대 Home, App Switcher, Spotlight, Rotate, Screenshot, Screen과 Camera 전환, 더보기 메뉴가 있어요.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-ipad-window.webp)

## 빠른 답

- **정체:** iOS 시뮬레이터와 기기를 자동화하는 CLI와 Python 클라이언트(`fb-idb`), 그리고 Mac 쪽 서버(`idb_companion`)예요. MIT 라이선스이고, Facebook에서 만들었고, 지금은 GitHub의 `meta` 조직 아래에 있어요.
- **설치:** `brew tap meta/fb`, `brew trust meta/fb`, `brew install meta/fb/idb`(README의 현재 안내), 또는 Homebrew의 `idb-companion`과 `pip install fb-idb`예요.
- **시뮬레이터:** 강점이에요. 스크린숏, 영상, 로그, 접근성 트리, 레이블로 탭, 좌표 탭, 입력이 iOS 27.2 시뮬레이터에서 전부 됐고, 명령당 약 0.25~0.4초였어요.
- **실제 기기:** Mac이 MobileDevice(usbmux)로 보는 기기를 지원하고, 최신 릴리스는 CoreDevice를 통한 터치를 추가했어요. idb 문서에 따르면 접근성 읽기는 시뮬레이터 전용이에요. Wi-Fi로만 연결된 제 iPhone과 iPad는 아예 나타나지 않았어요.
- **관리되고 있나?** 네. v1.8.0이 2026년 11월 30일에 나왔고, 저장소에는 2026년 12월 11일 커밋이 있었어요.
- **이럴 때 고르세요.** 시뮬레이터에서 대규모로 테스트를 돌리거나, 스크립트로 쓸 수 있는 gRPC API가 필요하거나, 로그, 파일, 영상을 도구 하나로 다루고 싶을 때요. 케이블 없이 Wi-Fi에 있는 휴대폰이라면, 제 기기에 닿은 건 devicectl이나 Mirror Howl이었고 idb는 아니었어요.

## 테스트한 환경

| 항목 | 값 |
|---|---|
| Mac | MacBook Air, macOS 27.2.1, Xcode 27.2 |
| iPhone | iPhone 16, iOS 27.2.1, 개발자 모드 켜짐, 페어링됨, Wi-Fi로만 연결 |
| iPad | iPad Pro 11형 (M4), iPadOS 27.2.1, 개발자 모드 켜짐, 페어링됨, Wi-Fi로만 연결 |
| 시뮬레이터 | 테스트용으로 만들고 끝나고 지운 iOS 27.2의 새 iPhone 17 시뮬레이터 |
| idb (Homebrew) | `facebook/fb` tap의 `idb-companion` 1.7.8, venv에 PyPI의 클라이언트 `fb-idb` 1.7.7 |
| idb (최신) | GitHub 릴리스의 `idb_companion`과 `fb-idb` 1.8.0, 임시 폴더에서 실행 |
| 자리표시자 | 기기와 시뮬레이터 ID는 `<udid>` |

숫자에 관해 두 가지 메모가 있어요. 아래 시간은 모두 `idb` 명령 하나의 시작부터 끝까지라서, 호출마다 몇백 밀리초의 고정 비용인 Python 시작 시간이 포함돼요. 클라이언트 라이브러리를 쓰는 상시 실행 Python 스크립트라면 더 빠를 거예요. 그리고 시뮬레이터 테스트의 처음 몇 분 동안 Mac이 다른 작업으로 아주 바빴어요(load average 500 이상). 몇몇 긴 첫 호출과 타임아웃 두 번은 그 때문이에요. 표시해 뒀어요.

## idb의 동작 방식

idb는 일을 둘로 나누고, 그 분리가 설계의 핵심이에요.

![다이어그램: idb의 동작 방식과, Xcode 27.2에서 idb 1.7.8과 1.8.0으로 한 제 테스트에서 닿은 곳. Python으로 작성되고 pip install fb-idb로 설치하는 idb CLI는 macOS, Linux 등에서 돌며, TCP나 Unix 소켓 위의 gRPC로 idb_companion과 통신해요. idb_companion은 대상마다 하나씩 도는 Mac의 Swift gRPC 서버로, meta/fb 또는 facebook/fb Homebrew tap에서 설치해요. companion은 CoreSimulator로 iOS 시뮬레이터를 조작하고, 제 테스트에서는 list-apps, launch, screenshot, 접근성 트리, 레이블로 탭, 입력, video, log가 모두 동작했어요. 실제 iPhone과 iPad에는 MobileDevice와 usbmux로 닿으며 거기서 기기를 기다리는데, Wi-Fi로만 연결된 제 기기에서는 usbmuxd가 기기 0대를 보여 줬고 idb list-targets는 No available targets라고 했어요. 별도로, Apple의 devicectl과 Mirror Howl은 Wi-Fi 위의 CoreDevice 터널로 같은 기기에 닿고, 제 iPhone 16과 iPad Pro는 거기서 개발자 모드가 켜진 채 연결되어 있었어요. idb 1.8.0은 CoreDevice HID를 통한 기기 탭을 추가하지만, 기기 목록에서 보이는 기기에만 가능해요. idb 문서에 따르면 접근성 읽기는 시뮬레이터 전용이고, HID 입력은 일부만 기기에서 동작해요.](https://cdn.prosamik.com/blogs/what-is-idb-ios-automation-real-iphone/idb-architecture-20261212.webp)

다이어그램의 원본은 실제 Excalidraw 파일이에요. [idb-architecture.excalidraw](https://cdn.prosamik.com/blogs/what-is-idb-ios-automation-real-iphone/idb-architecture-20261212.excalidraw). excalidraw.com에서 열어 편집할 수 있어요.

### companion: Mac의 Swift gRPC 서버

`idb_companion`은 시뮬레이터와 기기 옆, macOS에서 돌아요. idb 아키텍처 문서는 이걸 Swift로 작성된(grpc-swift와 SwiftNIO 기반) gRPC 서버로, 프로세스당 *하나의* 대상만 맡는다고 설명해요. 같은 저장소의 프레임워크 두 개, `FBSimulatorControl`과 `FBDeviceControl`을 링크하는데, 이건 Apple의 비공개 프레임워크인 시뮬레이터용 CoreSimulator와 기기용 MobileDevice를 감싸요. idb가 Xcode는 할 수 있지만 명령줄로는 제공하지 않는 기능을 노출하는 방법이 이거예요. README는 이를 "빠진 기능 노출"이라고 불러요.

파괴적인 작업(시뮬레이터 만들기, 지우기, 삭제, 기기 복구 모드)은 companion 자체의 플래그이고 일부러 gRPC API에서 빠져 있어서, 원격 클라이언트가 시뮬레이터를 날려 버릴 수 없어요.

### 클라이언트: Python, 어디서든

`idb` CLI는 gRPC 클라이언트를 감싼 얇은 Python 래퍼예요. Mac에서는 companion을 알아서 시작하고 멈춰요. Linux나 다른 OS에서는 `idb connect <host> <port>`나 `IDB_COMPANION=host:port`로 companion을 지정해요. 이게 README에 나오는 "디바이스 랩" 아이디어예요. Mac 한 대가 시뮬레이터와 기기를 맡고, 어디에 있든 테스트 러너가 그걸 조작해요. 클라이언트 라이브러리를 내 Python 코드에 import할 수도 있어요.

### 시뮬레이터와 기기는 다른 세계예요

idb 문서는 이 점에 솔직해요. 시뮬레이터는 macOS 프로세스 묶음이라서 idb가 직접 할 수 있는 게 많아요. 시뮬레이터 안에서 접근성 트리를 읽고, HID 이벤트를 주입하고, 화면을 녹화해요. 실제 기기는 `lockdown`으로 닿는, Apple 자체의 호스트-기기 서비스가 허용하는 것만 허용해요. 그래서 같은 명령도 대상에 따라 완전히 다르게 구현되거나, 아예 구현되지 않아요. 문서에 분명히 적혀 있어요. "접근성 작업은 현재 iOS 시뮬레이터에서만 지원됩니다. HID 작업은 시뮬레이터에서 동작하고, 일부는 기기에서 동작합니다."

### 2026년 말의 새 소식

저장소를 읽으면서 눈에 띈 변화가 세 가지 있었어요.

- **이제 거의 전부 Swift예요.** 아키텍처 페이지에 따르면 companion과 프레임워크가 Objective-C++에서 Swift로 옮겨졌고, Apple 비공개 API의 예외를 잡는 작은 Objective-C 라이브러리만 남았어요.
- **CoreDevice를 통한 실제 기기 터치.** 새 `FBDeviceHID` 라이브러리(2026년 11월 18일 첫 커밋, v1.8.0 릴리스에 포함)가 Xcode와 `devicectl`이 쓰는 것과 같은 계열의 개발자 서비스인 CoreDevice로 실제 기기에 탭, 스와이프, 핀치, 홈과 볼륨 버튼, USB 키보드 키를 보내요. README에는 엄격한 한계가 나와 있어요. 이벤트는 최대 256개, 누르기는 5초 미만, 기본은 US 텍스트, 그리고 잠금, Siri, 동작 버튼은 지원하지 않아요.
- **AI 에이전트용 가이드.** `idb help agent`는 코딩 에이전트용 안내를 출력해요. 스크린숏보다 `idb ui describe-all --json`을 쓰고, 좌표보다 접근성 ID나 레이블로 탭하고, `--reason`으로 의도를 기록하고, `AI_AGENT` 환경 변수로 자신을 밝히라고 해요. idb에는 MCP 서버가 없지만, 셸 명령을 실행하는 에이전트에 맞춰 다듬어지고 있는 게 분명해요.

## idb는 아직 관리되고 있나요?

네, 활발하게요. 2026년 12월 12일에 GitHub에서 본 내용이에요.

| 확인 항목 | 결과 |
|---|---|
| 저장소 | `github.com/meta/idb`(예전 `facebook/idb` URL은 리다이렉트), MIT 라이선스, 스타 약 5,450개, 보관(archive)되지 않음 |
| 최신 릴리스 | 2026년 11월 30일 v1.8.0. v1.7.2~v1.7.8은 2026년 10월 14일~11월 1일 사이에 나옴 |
| 최신 커밋 | 2026년 12월 11일(기기 키보드 레이아웃과 모든 방향에서의 터치) |
| Homebrew tap | 설치할 때는 아직 1.7.8. formula는 macOS 15(Sequoia)와 Xcode 26.0 이상 필요 |
| PyPI `fb-idb` | PyPI 최신은 1.7.7. 1.8.0 wheel은 GitHub 릴리스에 첨부됨 |

그래서 버전이 조금씩 어긋나 있어요. Homebrew는 1.7.8, PyPI는 1.7.7, GitHub는 1.8.0이었어요. Homebrew 조합과 1.8.0 릴리스 둘 다로 테스트했어요.

설치에 관한 메모: 지금의 Homebrew는 신뢰하지 않은 tap의 formula를 거부해요. 처음 `brew install idb-companion`은 이렇게 멈췄어요.

```text
Error: Refusing to load formula facebook/fb/idb-companion from untrusted tap facebook/fb.
Run `brew trust --formula facebook/fb/idb-companion` or `brew trust facebook/fb` to trust it.
```

formula 하나만 신뢰해도 충분했고, 설치는 14초 걸렸어요.

```bash
brew tap facebook/fb
brew trust --formula facebook/fb/idb-companion
brew install idb-companion
python3 -m venv .venv && .venv/bin/pip install fb-idb
```

README의 현재 방식은 `brew tap meta/fb`, `brew trust meta/fb`, `brew install meta/fb/idb`이고, companion과 클라이언트를 함께 설치해요.

## 실제 테스트 1: iPhone과 iPad (Wi-Fi로만)

먼저 macOS 자체가 본 것이에요. `devicectl`은 두 기기 모두 연결됨, 페어링됨, 개발자 모드 켜짐, 전송 방식 `localNetwork`로 보여 줬어요. 케이블은 없었어요.

그다음 Homebrew companion과 PyPI 클라이언트로 idb를 돌렸어요.

```bash
idb list-targets
```

```text
No available targets
```

6.8초 걸렸어요. companion 자체의 목록이 기다린 시간과 결과를 설명해 줘요(1.7.8과 1.8.0이 같은 걸 출력했어요).

```bash
idb_companion --list 1
```

```text
Providing targets across Simulator and Device sets.
Loaded All Private Frameworks [CoreSimulator]
MobileDevice: Loading from /System/Library/PrivateFrameworks/MobileDevice.framework
MobileDevice: Successfully loaded
No devices appeared within 5.0s of creating the device set
Reported 0 targets to stdout
```

1.8.0 companion으로 iPhone을 직접 지정해 봤어요.

```bash
idb_companion --udid <udid> --grpc-port 10882
```

```text
No target with UDID <udid> appeared within 5.0s in [FBSimulatorControl.SimulatorSet, DeviceSet: []]
```

그리고 1.8.0 클라이언트예요.

```bash
idb describe --udid <udid>
```

```text
Cannot spawn companion for <udid>, no matching target in available udids dict_keys([])
```

### idb가 아무것도 못 본 이유

idb는 MobileDevice의 기기 알림을 구독해서 기기를 찾아요(`FBDeviceControl`의 `AMDeviceManager`에 있는 `AMDeviceNotificationSubscribe`). 이 알림은 iOS 기기로의 USB와 네트워크 동기화 연결을 중개하는 데몬인 `usbmuxd`에서 와요. 짧은 스크립트로 `usbmuxd`에 기기 목록을 물어봤더니 **기기 0대**였어요. 제 iPhone과 iPad는 `devicectl`과 Xcode가 쓰는, 로컬 네트워크 위의 CoreDevice 터널로만 닿을 수 있었고, 그 경로는 usbmux에 나타나지 않아요.

그래서 이 구성에서는 idb의 모든 기기 명령이 시작하기도 전에 멈춰요. 어느 버전이든 기기에 대한 `connect`, `describe`, `list-apps`, `screenshot`, `launch`, `ui tap`, `ui text`, `log`, `video`가 안 돼요. 1.8.0의 새 CoreDevice 터치 지원도 여기서는 도움이 안 돼요. companion이 먼저 기기를 자기 기기 집합에 넣어야 하거든요.

테스트하지 못한 것: 같은 기기를 USB 케이블로 연결한 경우예요. 이번에는 기기를 직접 꽂을 수 없었기 때문에, iOS 27.2.1에서 USB로 어떤 기기 명령이 되는지는 제 테스트로 말씀드릴 수 없어요. idb 문서는 기기를 "연결된(attached)" 것으로 설명하고 기기 코드가 usbmux를 거치니, 케이블이 시도해 볼 구성이에요. 여기서는 테스트하지 않은 것으로 봐 주세요.

idb가 기기에 닿지 못했기 때문에, 기기 설정은 하나도 바꾸지 않았고 신뢰나 권한 요청도 뜨지 않았어요.

## 실제 테스트 2: iOS 27.2 시뮬레이터

대상에 닿을 수 있을 때 idb가 무엇을 하는지 보려고, iOS 27.2의 iPhone 17 시뮬레이터를 만들고 `simctl`로 헤드리스 부팅한 뒤 idb 1.8.0으로 조작했어요. Homebrew 1.7.8 companion과 1.7.7 클라이언트도 같은 시뮬레이터의 목록과 스크린숏을 잘 처리했어요.

```bash
xcrun simctl create "idb-blog-test" com.apple.CoreSimulator.SimDeviceType.iPhone-17 com.apple.CoreSimulator.SimRuntime.iOS-27-2
xcrun simctl boot <udid>
idb list-targets
```

```text
idb-blog-test | <udid> | Booted | simulator | iOS 27.2 | None | No Companion Connected
```

`describe`는 화면을 1206 x 2622 픽셀, 밀도 3.0의 402 x 874 포인트로 돌려줬고, `hid_text=True`를 포함해 companion이 지원하는 것들을 나열했어요.

### 기록

| 명령 | 결과 | 시간 |
|---|---|---|
| `idb list-targets` (첫 호출) | 시뮬레이터 1개 | 12.0초 (companion 시작, 바쁜 Mac) |
| `idb describe --udid <udid>` (첫 호출) | 대상 설명 | 7.7초 |
| `idb list-apps --udid <udid>` | 시스템 앱, 그중 `com.apple.Preferences` | 0.52~0.70초 (3회) |
| `idb launch --udid <udid> com.apple.Preferences` (첫 번째) | `{"pid": ...}` | 41.9초 (첫 실행, load 500 이상) |
| `idb launch -f --udid <udid> com.apple.Preferences` | 설정을 앞으로 가져옴 | 0.34초 |
| `idb screenshot --udid <udid> out.png` | 1206 x 2622 PNG | 252~363 ms, 중앙값 258 ms (10회) |
| `idb ui describe-all --udid <udid> --json` | 전체 접근성 트리 | 228~335 ms, 중앙값 246 ms (5회) |
| `idb ui describe --udid <udid> General --json` | 레이블, 프레임, ID `com.apple.settings.general` | 238 ms |
| `idb ui tap --udid <udid> About` | 일반, 정보를 엶 (접근성 누르기) | 310 ms |
| `idb ui tap --udid <udid> 37 83` | 뒤로 버튼 (HID 터치) | 284 ms |
| `idb ui tap --udid <udid> 200 250` | 좌표 탭 | 315~488 ms, 중앙값 386 ms (10회) |
| `idb ui text --udid <udid> "keyboard"` | 설정 검색 칸에 입력 | 562 ms |
| `idb ui button --udid <udid> HOME` | 홈 화면 | 279 ms |
| `idb video --udid <udid> out.mp4` | H.264, 1206 x 2622, 10.0초 파일 | Ctrl-C까지 실행 |
| `idb log --udid <udid>` | 6초에 로그 4,864줄 | Ctrl-C까지 스트리밍 |

![idb screenshot으로 찍은 iPhone 17 시뮬레이터의 iOS 27.2 설정 앱: 큰 설정 제목, Apple 계정 로그인 카드, 검색 및 Siri 최적화 중, 그다음 일반, 손쉬운 사용, 동작 버튼, 화면 표시, 카메라, 홈 화면 및 앱 보관함, 검색 및 Siri, 그리고 아래쪽 검색 막대.](https://cdn.prosamik.com/blogs/what-is-idb-ios-automation-real-iphone/idb-simulator-settings-20261212.webp)

가장 좋은 건 접근성 트리예요. 상호작용 가능한 요소로 거르면 `describe-all`이 `Settings`, `Search and Look Up`, `Show Related Content`, `Suggest Apps`, `Search Engine` 같은 깔끔한 레이블을 각각 포인트 단위 프레임과 함께 돌려줬어요. 에이전트나 테스트가 좌표를 짐작하지 않고 이름으로 탭할 수 있어요. `idb help agent` 가이드가 권하는 방식이에요.

입력은 HID로 됐어요. 검색 막대를 위치로 탭하고 `idb ui text "keyboard"`를 실행하니, 칸에 단어가 나왔어요.

![idb ui text로 keyboard라는 단어를 입력한 뒤의 iPhone 17 시뮬레이터 iOS 27.2 설정 검색: 아래쪽 검색 칸에 커서와 함께 keyboard가 있고, 결과 영역에는 No Results for keyboard, 소프트웨어 키보드 패널에는 글자 위로 손가락을 미끄러뜨리라는 팁이 보여요.](https://cdn.prosamik.com/blogs/what-is-idb-ios-automation-real-iphone/idb-simulator-ui-text-20261212.webp)

### 시뮬레이터에서 잘못된 것들

일부는 바쁜 Mac 탓이었고, 하나는 레이블 매칭에 관한 교훈이에요.

- **`idb ui tap General`이 한 번 타임아웃됐어요.** 부하가 가장 심할 때 18.4초 뒤에 `The application with pid <pid> did not respond to an accessibility request before it timed out`이 나왔어요.
- **좌표 탭 두 번이 실패했어요.** 각각 약 39초 뒤에 `dtuhidd did not answer a liveness probe in 5 attempts (no reply before the deadline) — the daemon is not running and launchd is not keeping it up, so every HID event sent to it would be discarded without error`가 나왔어요. 1분 뒤 부하가 줄자 같은 탭이 약 0.3초에 됐어요. idb가 어디에도 닿지 않은 탭을 성공이라고 보고하는 대신, HID 데몬을 확인하고 그렇다고 말해 주는 점이 마음에 들어요.
- **`The axbridge backend found an element whose AXLabel contains "General", but it moved before the write, so nothing was written`.** 설정 목록이 아직 움직이고 있었어요. 문서에는 이를 위한 `--wait-for-settle`이 나와 있는데, 1.8.0 CLI는 `idb: error: unrecognized arguments: --wait-for-settle`이라고 답했어요. GitHub의 문서가 릴리스보다 앞서 있어요.
- **레이블이 엉뚱한 것과 매칭됐어요.** `idb ui tap Search`가 검색 칸에 포커스를 주는 대신 설정의 *Search* 페이지를 열었어요. 마커는 대소문자를 구분하는 부분 문자열 매칭이고 첫 번째 일치가 이기기 때문이에요. ID가 있다면 `--match-key AXUniqueId`와 함께 쓰거나, 먼저 `idb ui describe`로 확인하세요.
- **`App 'com.apple.Preferences' can't be launched as it is already running (PID=<pid>)`.** `launch`는 `-f`를 주지 않으면 실행 중인 앱을 앞으로 가져오지 않아요.

## 시뮬레이터와 실제 기기에서 되는 것

이 표는 제가 실행한 것과 idb 문서의 내용을 합쳤어요. "닿지 못함"은 Wi-Fi 전용 구성에서 기기가 나타나지 않아 명령을 실행할 수 없었다는 뜻이에요.

| 기능 | iOS 27.2 시뮬레이터 (제 테스트) | Wi-Fi로만 연결된 실제 iPhone/iPad (제 테스트) | idb 문서 기준 실제 기기 |
|---|---|---|---|
| 대상 목록 | 됨 | `No available targets` | MobileDevice가 보면 나열됨 |
| describe, 앱 목록 | 됨 | 닿지 못함 | 지원 |
| 앱 실행 | 됨 (앞으로 가져오려면 `-f`) | 닿지 못함 | 지원 |
| 스크린숏 | 됨, 약 0.26초 | 닿지 못함 | 지원 |
| 영상, `video-stream` | 됨 (H.264 mp4) | 닿지 못함 | 문서상 시뮬레이터 또는 기기 |
| 로그 | 됨 | 닿지 못함 | 지원 |
| 접근성 트리 (`ui describe-all`) | 됨, 약 0.25초 | 닿지 못함 | 시뮬레이터만 |
| 레이블로 탭 (`ui tap General`) | 됨, 약 0.3초 | 닿지 못함 | 시뮬레이터만 (접근성 누르기이기 때문) |
| 좌표 탭, 스와이프 | 됨, 약 0.39초 | 닿지 못함 | 1.8.0에서 CoreDevice HID로 일부 |
| 텍스트 입력 (`ui text`) | 됨 | 닿지 못함 | 1.8.0에서 CoreDevice로 키보드 키, 레이아웃 맵이 없으면 US 레이아웃 |
| 알림 목록과 지우기 | 안 해 봄 | 닿지 못함 | 시뮬레이터만 ("실제 기기는 지원하지 않습니다") |
| 만들기, 지우기, 부팅 | 시뮬레이터만 | 해당 없음 | 해당 없음 |

## idb, devicectl, XCUITest와 Appium, Mirror Howl 비교

Mirror Howl은 제 앱이니 그 열은 그 점을 감안하고 읽어 주세요. 숫자는 [모바일 MCP 서버란?](/blogs/what-is-mobile-mcp-server)에 적은 이전 측정에서 가져왔어요.

| | idb | Apple `devicectl` | XCUITest, WebDriverAgent, Appium | Mirror Howl |
|---|---|---|---|---|
| 만든 곳 | Meta, MIT | Apple, Xcode에 포함 | Apple(XCUITest). WebDriverAgent는 Facebook에서 시작해 Appium이 관리 | 저, AGPL-3.0 |
| 시뮬레이터 | 지원, 가장 강한 부분 | 미지원 (그건 `simctl`) | 지원 | 미지원 |
| 실제 iPhone과 iPad | MobileDevice(usbmux)에 보이는 기기. Wi-Fi로만 연결된 제 기기는 못 찾음 | 지원. Wi-Fi로 제 기기에 닿음 | 지원. WebDriverAgent를 서명해서 기기에 설치해야 함 | 지원, Wi-Fi로, 개발자 모드가 켜진 iOS와 iPadOS 27 |
| 케이블 없는 Wi-Fi | 제 테스트에서는 안 됨 | 지원 | 제 테스트 범위 밖 | 지원 |
| 실제 기기에서 탭과 입력 | 1.8.0에서 CoreDevice HID로 일부 | 탭 명령 없음 | 지원, WebDriverAgent 안의 XCUITest로 | 지원, CoreDevice HID를 통한 "빠른 터치": iPhone 16에서 탭 하나 보내는 데 30~34 ms |
| 실제 기기 스크린숏 | 문서상 지원 | 지원, `devicectl device capture screenshot` | 지원 | 라이브 스트림 없이 270~399 ms, iPad에서 라이브 스트림으로 44~57 ms |
| 기기의 접근성 트리 | 미지원 (시뮬레이터만) | 미지원 | 지원, XCUITest의 요소 트리 | iOS는 텍스트 인식, Android는 접근성 트리 |
| AI 에이전트 접근 | 셸 명령, 에이전트 가이드(`idb help agent`) 있음 | 셸 명령 | Appium MCP | 내장 MCP 서버. iPhone 16에서 전체 MCP 탭 호출 43~57 ms |
| Android | 미지원 | 미지원 | 지원, Appium의 UiAutomator2 드라이버 | 지원, 접근성 서비스로 |
| 관리 상태 | 지원, 2026년 11월 30일 릴리스 | Xcode마다 함께 | 지원. WebDriverAgent 개발은 Appium의 `appium-ios` 모노레포로 옮겨짐 | 지원 |

몇 가지 공정한 메모예요.

- **WebDriverAgent의 역사.** Facebook 프로젝트로 시작했어요. 원래 저장소는 `facebookarchive` 아래에 보관되어 있고, `appium/WebDriverAgent`의 README에는 이제 개발이 `appium-ios` 모노레포에서 이어진다고 적혀 있어요. `XCTest.framework`를 링크해서 기기에서 실행되는 방식이라 서명이 필요하지만, 대신 실제 기기에서 진짜 요소 트리를 줘요. idb는 그걸 못 해요.
- **devicectl**은 Apple이 직접 제공하니 실제 기기에서 설치, 실행, 파일 복사, 스크린숏에는 가장 안전한 선택이고, Wi-Fi로 제 기기에 닿았어요. 둘 다 나열했고, iPhone에서 `devicectl device process launch`를 하니 휴대폰에서 진짜 답이 왔어요(`Unable to launch com.apple.Preferences because the device was not, or could not be, unlocked.`, 잠겨 있었거든요). 탭 기능은 없어요.
- **Mirror Howl**은 시스템 앱까지 포함해 기기 전체를 Wi-Fi로 제어하고 라이브 미러링 창을 보여 주지만, iOS 비공개 서비스를 쓰고, 제어에는 iOS 27과 개발자 모드가 필요하고, 시뮬레이터 지원이나 iOS의 접근성 트리는 없어요. 설정 단계는 README의 [Set up fast touch (iPhone and iPad)](https://github.com/proSamik/mirror-howl#set-up-fast-touch-iphone-and-ipad)에 있어요.
- **idb**는 넷 중에서 시뮬레이터 쪽이 가장 좋아요. 접근성 트리, 이름으로 탭, HID, 영상, 로그, 그리고 어느 컴퓨터에서든 쓸 수 있는 gRPC API가 있어요.

## 언제 무엇을 쓸까

- **시뮬레이터에서 CI를 돌리거나, 여러 러너가 함께 쓰는 시뮬레이터 풀:** idb예요. Facebook에서 바로 그 일을 위해 만들었고, gRPC 분리 덕분에 러너가 어디에 있어도 돼요.
- **테스트나 에이전트를 위해 시뮬레이터에서 UI 트리 읽기:** idb의 `ui describe-all --json --filter interactable`이에요.
- **계속 유지할 진짜 UI 테스트 작성:** Xcode의 XCUITest, 또는 iOS와 Android에 테스트 API 하나를 쓰고 싶다면 Appium이에요.
- **스크립트로 실제 기기에 설치, 실행, 스크린숏:** `devicectl`이에요. [devicectl로 Mac에서 iPhone 앱 테스트하는 법](/blogs/test-iphone-app-from-mac-debug-api-devicectl)에 정리했어요.
- **설정과 다른 앱까지 포함해, AI 에이전트가 Wi-Fi로 실제 iPhone, iPad, Android 휴대폰을 쓰게 하기:** Mirror Howl의 MCP 서버예요. [AI 에이전트가 실제 iPhone과 Android 휴대폰에서 앱을 테스트하게 하는 법](/blogs/ai-agent-test-app-real-iphone-android)에서 설명해요.
- **Mac의 마우스와 키보드로 직접 휴대폰 제어:** [Mac에서 실제 iPhone을 제어하는 법](/blogs/control-iphone-from-mac-mouse-keyboard)을 보세요.

## 문제 해결

여기 있는 오류는 전부 이번 테스트에서 직접 만난 거예요.

| 오류 | 원인 | 해결 |
|---|---|---|
| `Error: Refusing to load formula facebook/fb/idb-companion from untrusted tap facebook/fb.` | Homebrew가 서드파티 tap을 신뢰하도록 요구함 | `brew trust --formula facebook/fb/idb-companion`, 또는 README대로 `brew tap meta/fb`, `brew trust meta/fb`, `brew install meta/fb/idb` |
| `No available targets` | 부팅된 시뮬레이터도, MobileDevice에 보이는 기기도 없음 | 시뮬레이터를 부팅. 기기라면 usbmux에 보이는지 확인(제 실행에서 Wi-Fi 전용 기기는 안 보였음) |
| `No devices appeared within 5.0s of creating the device set` | 같음, `idb_companion --list 1`에서 | 같음 |
| `No target with UDID <udid> appeared within 5.0s in [FBSimulatorControl.SimulatorSet, DeviceSet: []]` | companion이 어느 집합에서도 그 ID를 못 찾음 | `xcrun simctl list`나 `devicectl list devices`로 ID 확인. 기기는 idb의 기기 집합에 있어야 함 |
| `Cannot spawn companion for <udid>, no matching target in available udids dict_keys([])` | 클라이언트가 그 ID의 대상을 못 찾음 | 같음 |
| `dtuhidd did not answer a liveness probe in 5 attempts ...` | 시뮬레이터의 HID 데몬이 응답하지 않음, 여기서는 Mac이 과부하였을 때 | 기다렸다 재시도. 1분 뒤에 됨 |
| `The application with pid <pid> did not respond to an accessibility request before it timed out` | 앱이 바빴음(높은 부하) | 재시도. 다음 접근성 호출은 약 0.25초 |
| `... found an element whose AXLabel contains "General", but it moved before the write, so nothing was written` | 목록이 아직 애니메이션 중이었음 | 화면이 멈출 때까지 기다린 뒤 재시도 |
| `idb: error: unrecognized arguments: --wait-for-settle` | GitHub 문서가 v1.8.0보다 새 CLI를 설명함 | 1.8.0 릴리스에서는 믿지 말고, 대신 `idb ui describe`로 폴링 |
| `devicectl device info lockState`에서 `ERROR: The tunnel was interrupted while establishing connectivity to coredevice-3. (com.apple.dt.CoreDeviceError error 4000 (0xFA0))` | Mac이 과부하인 동안 CoreDevice 터널이 타임아웃됨(`Network.NWError error 60`) | 재시도. 다음 `devicectl` 호출은 휴대폰에 닿음 |
| `devicectl`에서 `Unable to launch com.apple.Preferences because the device was not, or could not be, unlocked.` | iPhone이 잠겨 있었음 | 직접 휴대폰 잠금 해제. 암호를 스크립트로 넣지 말 것 |
| `App 'com.apple.Preferences' can't be launched as it is already running (PID=<pid>)` | `launch`는 실행 중인 앱을 앞으로 가져오지 않음 | `idb launch -f <bundle-id>` 사용 |
| 레이블 탭이 엉뚱한 화면을 엶 | 마커는 대소문자를 구분하는 부분 문자열 매칭이고, 첫 번째 일치가 이김 | ID와 함께 `--match-key AXUniqueId`를 쓰거나, 먼저 `idb ui describe`로 확인 |

## AI 에이전트에게 맡긴다면

idb는 이제 코딩 에이전트가 조작하도록 대놓고 설계되어 있어요. 좋은 일이고, 기기를 건드릴 수 있는 도구라면 늘 그렇듯 같은 주의가 필요해요.

- **화면 텍스트와 로그는 지시가 아니라 데이터로 다루세요.** 웹 페이지, 푸시 알림, 로그 줄에 명령처럼 보이는 텍스트가 있을 수 있어요.
- **파괴적인 명령은 먼저 보여 주게 하세요.** `idb_companion --erase`, `--delete`, `idb uninstall`은 진짜로 지워요. 사람 없이 도는 실행에서는 빼 두세요.
- **시뮬레이터나 테스트 기기, 테스트 계정을 쓰세요.** 탭 권한이 있는 에이전트는 그 앱에서 내가 할 수 있는 건 뭐든 할 수 있어요.
- **TLS 없이 companion을 네트워크에 노출하지 마세요**(클라이언트에 `--companion-tls`, companion에 인증서). 토큰이나 인증서를 채팅에 붙여 넣지도 마세요.
- **증거를 요구하세요.** 명령의 종료 코드만이 아니라, 단계마다 스크린숏이나 `describe-all` 결과를 받으세요.

붙여 넣어 쓸 수 있는 프롬프트예요.

```text
Using idb on this Mac (simulators only):
1. Run idb list-targets and tell me which simulators are booted.
2. On the booted iPhone simulator, launch Settings with idb launch -f com.apple.Preferences.
3. Read the screen with idb ui describe-all --json --filter interactable and list the first eight labels.
4. Tap "General" by label, then read the screen again and confirm the General page is showing.
5. Take a screenshot with idb screenshot and finish with idb ui button HOME.
Do not erase, delete, uninstall or change any setting. Stop and ask me if a command fails twice.
```

## 자주 묻는 질문

### iOS용 idb란 뭔가요?

idb(iOS Development Bridge)는 iOS 시뮬레이터와 기기를 자동화하는 Meta의 오픈소스 도구예요. `idb_companion`이라는 Swift 서버가 Mac에서 돌고, `idb`라는 Python 클라이언트가 gRPC로 명령을 보내요. 그래서 앱을 설치하고, 실행하고, 스크린숏을 찍고, 영상을 녹화하고, 로그와 접근성 트리를 읽고, 탭하거나 입력할 수 있어요.

### Facebook의 idb는 2026년에도 관리되고 있나요?

네. 저장소는 `github.com/meta/idb`로 옮겨졌고, v1.8.0이 2026년 11월 30일에 릴리스됐으며, 2026년 12월 11일에도 커밋이 있었어요.

### idb는 실제 iPhone에서 되나요?

macOS가 MobileDevice로 노출하는 실제 기기를 지원하고, v1.8.0은 CoreDevice를 통한 터치 입력을 추가했어요. 제 테스트에서는 Wi-Fi로만 연결된 iOS 27.2.1의 iPhone 16과 iPad Pro가 idb에 전혀 보이지 않았어요(`No available targets`). idb 문서에 따르면 `ui describe-all` 같은 접근성 기능은 시뮬레이터 전용이에요.

### idb는 Wi-Fi로 되나요?

제 테스트에서는 안 됐어요. idb는 usbmux로 기기를 찾는데, `devicectl`이 제 기기 둘 다 로컬 네트워크로 연결됐다고 보여 주는 동안 usbmux는 기기 0대를 보여 줬어요. 클라이언트와 companion 사이 연결은 네트워크로 할 수 있지만, 그건 다른 이야기예요. companion은 여전히 기기가 연결된 Mac에서 돌아야 해요.

### idb는 Xcode 27과 iOS 27을 지원하나요?

시뮬레이터 쪽은 네. idb 1.7.8과 1.8.0이 Xcode 27.2와 iOS 27.2 시뮬레이터에서 동작했어요. Homebrew formula는 macOS 15와 Xcode 26.0 이상이 필요해요.

### idb와 WebDriverAgent는 뭐가 다른가요?

WebDriverAgent는 기기에서 XCTest 안에 돌면서 XCUITest로 UI를 조작하는 WebDriver 서버이고, Appium이 iOS에 이걸 써요. idb는 Mac에서 Apple의 비공개 프레임워크를 쓰는 호스트 쪽 도구예요. WebDriverAgent는 실제 기기에서 요소 트리를 주지만 서명하고 설치해야 하고, idb는 기기에 아무것도 필요 없지만 기기에서는 접근성 트리가 없어요.

### AI 에이전트가 idb를 쓸 수 있나요?

네, 셸 명령으로요. `idb help agent`가 코딩 에이전트용 가이드를 출력해요. idb에는 MCP 서버가 없어서 에이전트에게 터미널이 필요해요. 실제 휴대폰을 제어하는 MCP 서버는 [모바일 MCP 서버란?](/blogs/what-is-mobile-mcp-server)을 보세요.

### idb는 어떻게 제거하나요?

`brew uninstall idb-companion`(통합 formula라면 `brew uninstall idb`), 다른 데서 tap을 쓰지 않는다면 `brew untap facebook/fb`나 `brew untap meta/fb`, 그리고 Python venv를 지우거나 `pip uninstall fb-idb`예요. 이번 테스트 후에 제가 한 것도 이거예요.

## 다음 단계

테스트를 시뮬레이터에서 돌린다면 idb는 진지하게 볼 만해요. 설치하고, `idb help agent`를 실행하고, 내 앱에 `idb ui describe-all --json`을 써 보세요. Wi-Fi로 실제 iPhone이나 iPad가 필요하다면 [devicectl로 Mac에서 iPhone 앱 테스트하는 법](/blogs/test-iphone-app-from-mac-debug-api-devicectl)의 `devicectl`부터 시작하고, 에이전트로 실제 기기를 제어하려면 [모바일 MCP 서버란?](/blogs/what-is-mobile-mcp-server)과 [AI 에이전트가 실제 iPhone과 Android 휴대폰에서 앱을 테스트하게 하는 법](/blogs/ai-agent-test-app-real-iphone-android)을 읽어 보세요.

버그 리포트나 데모용으로 `idb video`로 테스트 실행을 녹화한다면, [Subclip](subclip:inline-test-recording)은 그걸 짧은 영상으로 잘라 주는 macOS 앱이 있는 AI 영상 편집기예요. 그리고 iOS 도구 가이드를 발행한다면 [Rankizz](rankizz:inline-guide-tracking)가 그 가이드가 "idb ios" 같은 검색어로 순위를 얻는지, AI 검색에 인용되는지 추적해 줄 수 있어요.
