---
title: iPhone 미러링에서 카메라를 켜는 법 (그리고 실제로 되는 대안)
seoTitle: Mac의 iPhone 미러링에서 카메라를 켜는 법
description: iPhone 미러링에서는 iPhone 카메라도 연속성 카메라도 쓸 수 없어요. Apple이 지원하는 방법과, 미러링하면서 카메라를 같이 쓰는 방법을 정리했어요.
category: 원격 접속
publishedAt: 2026-12-12T09:55:00+05:30
updatedAt: 2026-12-12T09:55:00+05:30
order: 153
readTime: 14 min
primaryKeyword: iphone 미러링 카메라
keywords: [iphone 미러링 카메라 사용 불가, 미러링 중 iphone 카메라 사용, iphone 미러링 연속성 카메라, 미러링 중 iphone 웹캠, 카메라와 함께 iphone mac 미러링, mirror howl camera, iphone 미러링 대안, mac에서 iphone 카메라 제어, android 카메라 mac 웹캠, iphone 미러링 ipad]
related: [test-iphone-app-from-mac-debug-api-devicectl, how-to-test-ios-apps-on-real-iphone, fix-android-restricted-setting-accessibility-sideloaded-app, macos-mcp-server-computer-use]
subclipBlurb: Subclip은 MCP 서버를 연결할 수 있는 macOS 앱이 있는 AI 영상 편집기라서, Mac 웹캠으로 녹화한 휴대폰 카메라 영상을 완성된 클립으로 자를 수 있어요.
rankizzBlurb: Rankizz는 Apple과 원격 접속 가이드가 Google에서 순위를 얻는지, AI 검색에 인용되는지 추적해요. 웹 앱, REST API, MCP 서버를 제공해요.
---

Apple의 iPhone 미러링에서는 카메라를 켤 수 없어요. Apple 지원 페이지에 그대로 적혀 있어요. "iPhone 미러링에서는 Face ID나 전화 통화를 포함해 iPhone 카메라와 마이크에 접근할 수 없습니다." Mac 사용 설명서에는 "iPhone 미러링을 사용하는 동안에는 연속성 카메라와 AirPlay 같은 일부 연속성 기능을 Mac에서 사용할 수 없습니다"라고 덧붙여 있어요. 바꿀 설정은 없어요. 기능이 원래 그렇게 만들어졌어요.

이 글에서는 대신 할 수 있는 것들을 다뤄요. Apple의 우회 방법 두 가지와 각각의 절충점, 그리고 같은 Mac 창에서 휴대폰을 미러링하고 제어하면서 카메라도 쓰고, 렌즈 선택과 카메라 조작까지 되고, 어떤 Mac 앱에서든 웹캠으로 쓸 수 있는 대안이에요. 그 대안은 제 오픈소스 앱(AGPL-3.0) [Mirror Howl](https://github.com/proSamik/mirror-howl)이니, 그 점을 감안하고 비교를 읽어 주세요. iPhone 미러링과 달리 iPad와 Android 휴대폰도 되고, Mac에서 직접 기기를 제어하거나 내장 MCP 서버로 AI 에이전트에게 맡길 수 있어요. Android에서는 개발자 모드나 USB 디버깅이 필요 없어요. [Mirror Howl 프로젝트 페이지](/projects/mirror-howl)에서 스크린숏, 기능, 모든 다운로드를 한 곳에서 볼 수 있어요.

![다이어그램: Mac에서 iPhone에 닿는 두 가지 방법. 위쪽, Apple의 iPhone 미러링: 잠겨 있고, 가까이 있고, 같은 Apple 계정인 iPhone이 화면, 터치, 오디오를 iPhone 미러링 앱으로 보내지만, 미러링 중에는 카메라와 마이크를 쓸 수 없고, iPhone 미러링 중에는 Mac에서 연속성 카메라도 쓸 수 없어요. 아래쪽, 오픈소스 Mirror Howl: Mirror Howl 앱이 열린 iPhone, iPad, Android 기기가 화면 채널과, 전면이나 후면 렌즈의 카메라 채널을 Mac용 Mirror Howl로 보내요. Mac 창은 Screen과 Camera 사이를 전환하고, 카메라 설정과 MCP 서버가 있어요. 거기서 영상은 FaceTime, Zoom, OBS용 Mirror Howl Camera 웹캠으로, 그리고 MCP 도구를 통해 AI 에이전트로 가요.](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/camera-paths-20261212.webp)

## 빠른 답

1. **iPhone 미러링은 카메라를 쓸 수 없어요.** Apple은 카메라와 마이크를 쓸 수 없고, 세션 중에는 Mac에서 연속성 카메라도 꺼진다고 문서에 적어 두었어요. 바꿀 설정은 없어요.
2. **Mac에서 iPhone 카메라를 쓰려면 먼저 미러링을 멈추세요.** iPhone 미러링 앱을 종료한 뒤, FaceTime, Zoom 등의 앱에서 iPhone을 카메라로 고르세요(연속성 카메라).
3. **iPhone 자체에서 카메라를 쓰려면 iPhone 잠금을 해제하세요.** 그러면 미러링 세션이 끝나요.
4. **둘 다 동시에 하려면** 카메라를 별도 채널로 스트리밍하는 도구를 쓰세요. Mirror Howl이라면 Mac 앱과 기기 앱을 설치하고, 페어링한 뒤, 기기 창을 **Screen**과 **Camera** 사이에서 전환하고(⌃⌘C), 아무 영상 앱에서 "Mirror Howl Camera"를 고르면 돼요.

```text
Mirror Howl: Mac app  https://github.com/proSamik/mirror-howl/releases/latest
             iPhone and iPad beta  https://testflight.apple.com/join/3zDd4t7f
             Android  the .apk in the same release
```

## 테스트한 환경

| 항목 | 값 |
|---|---|
| Mac | MacBook Air, macOS 27.2.1 |
| iPhone | iPhone 16, iOS 27.2.1 |
| Android | realme narzo N53, Android 15 |
| Apple 앱 | iPhone 미러링 (macOS 내장) |
| 대안 | Mirror Howl 0.4.0 (/Applications의 Mac 앱, Android 앱 0.4.0) |
| 자리표시자 | `<team-id>`, `<token>` |

## iPhone 미러링에서 일어나는 일

제 Mac에서 iPhone 미러링 앱을 열었더니 휴대폰이 바로 보이지 않았어요. 창에 먼저 **iPhone Mirroring Is Locked**(iPhone 미러링이 잠겨 있음)가 떴어요. "Touch ID or enter the Mac login for [your name] to continue"(계속하려면 Touch ID를 사용하거나 [이름]의 Mac 로그인 암호를 입력하세요)라는 문구와 **Use Password...**(암호 사용...) 버튼이 있었어요. 이 확인은 iPhone 자체의 암호와는 별개인 Mac 로그인이에요.

![Mac의 iPhone 미러링 창에 iPhone Mirroring Is Locked가 떠 있어요. 자물쇠와 Touch ID 아이콘, Touch ID or enter the Mac login for (이름 흐리게 처리) to continue라는 문구, Use Password 버튼이 있어요.](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/iphone-mirroring-locked-20261212.webp)

들어가고 나면, Apple 문서에 카메라와 관련해 중요한 규칙이 나와 있어요.

- **카메라도 마이크도 없어요.** "iPhone 미러링에서는 Face ID나 전화 통화를 포함해 iPhone 카메라와 마이크에 접근할 수 없습니다." Mac 사용 설명서는 "카메라와 마이크 같은 일부 iPhone 기능은 iPhone 미러링과 호환되지 않습니다"라고 표현해요. 세션 중에 카메라 앱이 정확히 어떤 화면을 보여 주는지는 Apple이 설명하지 않으니, 카메라 화면이 Mac으로 스트리밍되기보다는 쓸 수 없는 상태라고 생각하세요.
- **연속성 카메라도 동시에 안 돼요.** "iPhone 미러링을 사용하는 동안에는 연속성 카메라와 AirPlay 같은 일부 연속성 기능을 Mac에서 사용할 수 없습니다." 그러니 휴대폰을 미러링하면서 동시에 Mac 웹캠으로 고를 수는 없어요.
- **휴대폰은 잠긴 상태여야 해요.** 요구 사항에 "iPhone이 잠겨 있고 Mac 가까이에 있어야 합니다"가 있고, "iPhone 미러링을 중단하려면 iPhone 미러링 앱을 종료하거나 iPhone 잠금을 해제하세요"라고 해요. 미러링하는 동안 iPhone에는 "사용 중이라는 표시와 함께 사용 중인 Mac이 표시"돼요.
- **같은 Apple 계정, 이중 인증, 블루투스와 Wi-Fi 켜기,** Apple silicon이나 T2 칩이 있는 Mac의 macOS 15 이상, iPhone의 iOS 18 이상이 필요해요.
- **EU에서는 안 돼요.** "iPhone 미러링은 현재 유럽 연합에서 사용할 수 없습니다."

기기 목록을 보면 이 Mac에서 macOS가 무엇을 카메라로 취급하는지 확인할 수 있어요. iPhone은 연속성 카메라로, Mirror Howl의 카메라 확장 프로그램은 별도 기기로 나와요.

```bash
system_profiler SPCameraDataType | grep -v "Unique ID"
```

```text
Camera:

    FaceTime HD Camera:
      Model ID: FaceTime HD Camera

    OBS Virtual Camera:
      Model ID: OBS Camera Extension

    Mirror Howl Camera:
      Model ID: Mirror Howl

    iPhone Camera:
      Model ID: iPhone17,3
```

## 방법 1: 미러링을 멈추고 연속성 카메라 쓰기

통화용 웹캠으로만 iPhone이 필요하다면 Apple 자체 기능이 가장 간단해요. iPhone 미러링을 종료하고, FaceTime, Zoom, 브라우저에서 iPhone을 카메라로 고르세요. Apple이 밝힌 연속성 카메라 요구 사항이에요.

- iOS 16 이상의 iPhone XR 이후 모델과, macOS Ventura 13 이상의 Mac.
- 양쪽 모두 이중 인증을 켠 같은 Apple 계정, 서로 가까이, 블루투스와 Wi-Fi 켜기.
- iPhone이 "후면 카메라가 사용자를 향하고 가려지지 않도록 놓여" 있어야 하고, 가로 방향(앱이 자동으로 고를 수 있게)이나 세로 방향.
- iPhone의 셀룰러 연결을 공유하고 있지 않아야 하고, Mac이 AirPlay나 Sidecar를 쓰고 있지 않아야 해요.

얻지 못하는 것: 웹캠으로 쓰는 동안 Mac에서 iPhone 화면 보기, Mac의 비디오 효과가 제공하는 것 이상의 렌즈 선택, Mac에서의 수동 카메라 설정이에요.

## 방법 2: iPhone 잠금을 해제하고 거기서 카메라 쓰기

사진만 찍으면 된다면, 휴대폰 잠금을 해제하고 카메라를 여세요. 그 순간 미러링 세션은 끝나요. 다시 잠그면 Mac에서 다시 연결할 수 있어요. 동작은 하지만, 이걸 검색하는 대부분의 사람이 원하는 것과는 반대예요. 그들은 Mac에서 카메라를 보고 쓰고 싶어 하거든요.

모습은 이래요. 휴대폰 화면에 사진 모드의 iPhone 카메라 앱이 MacBook을 향하고 있어요. 모든 렌즈와 조작(.5, 1x, 2 줌, 플래시, Live Photo, 야간 모드, 셔터)이 다 있지만, Mac이 아니라 손에 든 휴대폰에만 있어요.

![잠금 해제해서 손에 든 iPhone의 사진 모드 카메라 앱이 MacBook을 향하고 있어요. 뷰파인더에는 격자와 함께 Mac의 데스크톱, Dock, 키보드가 보이고, 줌 버튼 .5, 1x, 2, 위쪽에 플래시, Live Photo, 야간 모드 아이콘, 아래쪽에 비디오, 사진, Siri 모드와 셔터 버튼이 있어요. Finder 창, 메뉴 막대, 사진 썸네일은 모자이크 처리했어요.](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/iphone-camera-app-photo-mode-20261212.webp)

## 방법 3: Mirror Howl로 미러링과 카메라를 동시에

```app-card
mirror-howl
```

Mirror Howl은 iPhone, iPad, Android용 동반 앱이 있는 오픈소스 Mac 앱이에요. 기기를 Mac 창에 미러링하고, 마우스와 키보드로 제어하게 해 주고, 기기 카메라를 별도 채널로 스트리밍하며, 그 카메라를 모든 Mac 앱에 **Mirror Howl Camera**라는 웹캠으로 제공할 수 있어요. 내장 MCP 서버로 AI 에이전트가 같은 화면과 카메라 도구를 쓸 수 있어요. 에이전트가 탭하고, 입력하고, 화면 텍스트를 읽고, 렌즈도 바꿀 수 있어요. README의 [File sharing](https://github.com/proSamik/mirror-howl#file-sharing) 섹션에 나오듯 휴대폰과 Mac 사이에 파일, 사진, 링크, 텍스트도 양방향으로 보내요(기기 창에 떨어뜨리거나, 휴대폰에서 **공유, Mirror Howl**을 쓰세요). 모든 게 로컬 네트워크 안에 머물고, 계정도 클라우드 서비스도 없어요.

![Mac의 Mirror Howl 기기 목록: 화면을 공유 중인 페어링된 iPhone, 연결된 iPad, 그리고 realme narzo N53 Android 휴대폰 두 대(하나는 연결 안 됨, 하나는 화면을 공유하며 보여 주는 중). 각각 Webcam 스위치, Start 또는 Stop Sharing, Open이 있고, 위쪽에 Pair New Device와 설정 톱니바퀴가 있어요.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-device-list.webp)

iPhone 미러링과의 차이는 설계에 있어요. iPhone 미러링은 휴대폰 화면을 보여 줘요. Mirror Howl의 기기 앱은 카메라를 직접 열고 카메라 영상을 화면 방송과 나란히 별도 스트림으로 보내기 때문에, 미러링 때문에 카메라가 막히지 않아요.

### 1단계: Mac 앱 설치하기

[최신 릴리스](https://github.com/proSamik/mirror-howl/releases/latest)에서 `Mirror-Howl-<version>.dmg`를 받아 열고 Mirror Howl을 **응용 프로그램** 폴더로 끌어다 놓아요. Developer ID로 서명되고 공증되어 있어요. 응용 프로그램 폴더에 두세요. 웹캠 확장 프로그램은 거기서만 설치돼요([Install](https://github.com/proSamik/mirror-howl#install) 참고).

macOS가 물어보면 **로컬 네트워크** 접근을 허용하세요. 없으면 Mac이 휴대폰을 찾거나 통신할 수 없어요.

### 2단계: 기기 앱 설치하기

- **iPhone이나 iPad:** [testflight.apple.com/join/3zDd4t7f](https://testflight.apple.com/join/3zDd4t7f)에서 TestFlight 베타에 참여하거나(먼저 App Store에서 TestFlight를 설치하세요), 릴리스의 `.ipa`를 사이드로드하세요.
- **Android:** 같은 릴리스의 `.apk`를 설치하세요. Mac에서 휴대폰을 제어하려면 앱의 접근성 서비스도 한 번 켜야 해요. Android가 제한된 설정이라고 하면 [사이드로드한 앱의 "제한된 설정" 해결하는 법](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app)을 따라 하세요. 나머지는 README의 [Android 섹션](https://github.com/proSamik/mirror-howl#android)에 있어요.

요구 사항: macOS 26 이상의 Mac, iOS나 iPadOS 26 이상의 iPhone이나 iPad, Android 10 이상. iPhone과 iPad에서 빠른 터치와 에이전트 도구를 쓰려면 개발자 모드를 켠 iOS나 iPadOS 27이 필요해요.

### 3단계: 페어링

Mac 창에 QR 코드와 함께 **Pair New Device**가 떠요. 휴대폰의 카메라 앱으로 스캔하거나, 기기 앱에서 Mac을 고르거나(양쪽 화면에 같은 6자리 숫자가 나오면 Mac에서 **Allow**를 클릭), 코드를 입력하세요. 양쪽이 같은 Apple 계정일 필요는 없어요. 자세한 건 [Pair](https://github.com/proSamik/mirror-howl#4-pair)에 있어요.

### 4단계: 화면을 미러링한 뒤 카메라로 전환하기

기기 목록이나 기기 앱에서 **Start Sharing**을 클릭하세요. 기기마다 기기 모양의 창이 생겨요. 포인터를 창 위쪽으로 옮기면 도구 막대가 나와요. Home, App Switcher, Spotlight, Rotate, Screenshot, 그리고 **Screen과 Camera** 전환(⌃⌘C)이에요.

![Mac의 Mirror Howl 기기 창 도구 막대: Home, App Switcher, Spotlight, Rotate, Screenshot, Screen 쪽이 선택된 Screen과 Camera 전환, 더보기 메뉴.](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/mirror-howl-toolbar-screen-camera-20261212.webp)

![휴대폰 모양의 Mirror Howl 창으로 Mac에 미러링된 iPhone 16. Dynamic Island와 얇은 베젤이 있고, 설정 앱의 일반 페이지가 보여요.](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/mirror-howl-iphone-window-20261212.webp)

스위치를 **Camera**로 바꾸면 창에 기기 카메라가 나와요. 다시 바꾸면 화면을 보고 제어할 수 있어요. 휴대폰 자체에서는 앱의 Camera 카드에 켜기/끄기 스위치와 **Front**, **Back**이 있어요.

![Mirror Howl Android 앱의 Camera 카드: 카메라를 켜는 스위치, Use this phone as your Mac's webcam이라는 문구, Front가 선택된 Front와 Back 버튼.](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/android-camera-card-front-back-20261212.webp)

### 5단계: Mac에서 렌즈를 고르고 카메라 설정 바꾸기

"..." 메뉴, 카메라 영상의 톱니바퀴, 또는 **Device, Camera Settings**에서 **Camera Settings**를 여세요. 현재 카메라가 지원하는 것만 보여요. iPhone이나 iPad라면 이런 것들이 있을 수 있어요.

- **렌즈:** 전면, 후면 광각, 초광각, 망원, 그리고 줌.
- 영상을 클릭해서 **초점과 노출** 맞추기. 시네마틱이 켜져 있으면 클릭으로 선명하게 유지할 대상을 골라요.
- 흐림 슬라이더가 있는 **시네마틱** 배경 흐림, 그리고 **센터 스테이지**.
- **수동** ISO, 셔터, 초점, 화이트 밸런스, HDR, 해상도, 프레임 레이트, 흔들림 보정.
- **Video Effects...**는 기기에서 인물 사진, 스튜디오 조명, 반응, 배경 패널을 열어요. 앱이 스스로 켤 수 없는 기능들이에요.
- 기기별 프리셋, 그리고 Mac 미리보기 도구: 격자, 히스토그램, 지브라, 포커스 피킹.

Android 휴대폰은 더 적은 항목을 알려 줘요. realme에서 Mirror Howl의 `get_camera_capabilities` 도구가 돌려준 결과예요(일부 생략).

```json
{
  "lens": "front",
  "lenses": ["front", "backWide"],
  "resolution": "720p",
  "resolutions": ["720p"],
  "frameRate": 30,
  "frameRates": [30],
  "hdrSupported": false,
  "manualExposureSupported": false,
  "manualFocusSupported": false,
  "cinematicSupported": false,
  "centerStageSupported": false
}
```

그러니 이 휴대폰에서는 전면이나 후면, 720p 초당 30프레임, 자동 노출과 초점을 쓸 수 있어요. 설정 패널은 휴대폰이 제공하지 않는 건 숨겨요.

iPhone 16을 페어링해서 Mirror Howl에 연결했을 때는, 카메라를 켜기 전에 같은 도구가 렌즈 세 개를 알려 줬어요. `"lenses": ["front", "backWide", "backUltraWide"]`(iPad Pro는 `front`와 `backWide`). 다른 값(해상도, 프레임 레이트, 수동 조작)은 카메라가 돌아가는 동안에만 채워져서 여기에 인용하지 않았어요. 이 글을 위해 카메라를 켜지는 않았어요.

### 6단계: 아무 Mac 앱에서나 휴대폰을 웹캠으로 쓰기

1. Mirror Howl에서 **Settings, Mac Camera**를 열고 **Install Camera Extension**을 클릭해요.
2. **시스템 설정, 일반, 로그인 항목 및 확장 프로그램, 카메라 확장 프로그램**에서 승인해요.
3. FaceTime, Zoom, OBS, 브라우저에서 **Mirror Howl Camera**를 골라요.

앱이 쓰기 시작하면 기기의 전면 카메라가 켜지고, 마지막 앱이 멈추고 10초 뒤에 꺼져요. 영상이 없을 때는 "Turn on the camera in Mirror Howl"이 표시돼요. 영상 앱이 자기 미리보기를 알아서 좌우 반전하기 때문에, 웹캠 영상은 절대 반전되지 않아요. 출력은 720p나 1080p예요. 같은 단계가 README의 [Use the device as a Mac camera](https://github.com/proSamik/mirror-howl#7-use-the-device-as-a-mac-camera-optional)에도 있어요.

![Mirror Howl의 Mac Camera 설정: 켜져 있는 Use iPhone or iPad as Mac camera, Camera extension Active, In use by an app No, Picture from 메뉴, Install Camera Extension과 Uninstall 버튼, 그리고 앱이 Mirror Howl Camera를 쓰기 시작하면 기기 카메라가 켜지고 마지막 앱이 멈추고 10초 뒤에 꺼진다는 안내.](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/mirror-howl-mac-camera-settings-20261212.webp)

iPhone 16이 연결된 상태에서, 다크 모드의 같은 화면에는 웹캠 영상이 어디서 오는지가 나와요. **Sending now: iPhone**이에요.

![iPhone 16이 연결된 다크 모드의 Mirror Howl Mac Camera 설정: Use iPhone or iPad as Mac camera 켜짐, Camera extension Active, In use by an app No, Picture from 메뉴, Sending now iPhone, 그리고 흐리게 표시된 Install Camera Extension과 Uninstall 버튼.](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/mirror-howl-mac-camera-iphone-source-20261212.webp)

macOS가 확장 프로그램을 불러왔는지 확인하세요.

```bash
systemextensionsctl list | grep -i "mirror howl"
```

```text
*	*	<team-id>	com.prosamik.mirrorhowl.mac.camera (0.4.0/9)	Mirror Howl Camera	[activated enabled]
```

`[activated enabled]`가 원하는 상태예요. 제 Mac에서는 같은 명령이 예전 빌드를 `[terminated waiting to uninstall on reboot]`로도 보여 줬는데, 재시동하면 사라져요.

### 7단계 (선택): AI 에이전트가 카메라를 쓰게 하기

Mac 앱은 `127.0.0.1:48300`에서 토큰과 함께 MCP 서버를 돌려요. Settings, Agent에서 클릭 한 번으로 Claude Code, Codex, Claude Desktop, Cursor, VS Code를 연결해요. 카메라 도구는 `start_camera`(전면이나 후면), `set_camera`(렌즈, 줌, 초점, 노출 등), `get_camera_capabilities`, 그리고 최신 카메라 프레임을 JPEG로 돌려주는 `camera_frame`이에요. 에이전트에게는 사용자가 요청할 때만 카메라를 쓰라고 안내되고, 카메라는 나, 내가 요청한 에이전트, 또는 Mirror Howl Camera를 쓰는 앱이 켜기 전까지 꺼져 있어요. [Connect an agent](https://github.com/proSamik/mirror-howl#8-connect-an-agent)를 보세요.

## 알아 둘 iPhone의 한계

iOS는 앱이 백그라운드로 가면 카메라를 일시 정지해요. 그래서 **iPhone**에서는 카메라를 스트리밍하는 동안 휴대폰에서 Mirror Howl을 열어 두세요. 일시 정지되면 Mac이 알려 줘요. 화면 방송은 iPhone과 iPad 모두 백그라운드에서도 계속돼요. **iPad**는 백그라운드에서도 카메라가 계속 돌아가요(멀티태스킹 카메라 접근). Apple에는 iPhone 앱이 백그라운드에서도 카메라를 유지하게 해 주는 관리형 entitlement가 있지만, 개발자 팀마다 Apple의 승인이 필요해서 공개 빌드에서는 꺼져 있어요. README의 [Background camera on iPhone](https://github.com/proSamik/mirror-howl#background-camera-on-iphone-optional)에 설명이 있어요.

iPhone에서 실제로는 이렇게 써요. 휴대폰을 미러링하고 제어하다가, 필요할 때 창을 Camera로 바꾸고(휴대폰에서 Mirror Howl을 앞에 띄운 채로), 다시 돌아와요. iPad에서는 다른 앱을 쓰는 동안에도 카메라를 계속 켜 둘 수 있어요. Android에서는 앱이 포그라운드 서비스를 유지해서, 앱이 백그라운드에 있어도 카메라 스트리밍이 계속돼요(Mirror Howl의 Android 노트에 따르면 realme에서 세로 720 x 960, 4:3 센서로 측정됐어요). 앱이 백그라운드에 있을 때 Mac이 카메라를 켜면, 앱이 그걸 시작하려고 잠깐 보이지 않는 화면을 여는데, 이건 제어가 켜져 있어야 해요.

## 비교: iPhone 미러링, 연속성 카메라, Mirror Howl

| | iPhone 미러링 | 연속성 카메라 | Mirror Howl |
|---|---|---|---|
| iPhone 화면 보기와 제어 | 지원 | 미지원 | 지원 |
| 미러링 중 카메라 | 미지원, Apple이 사용 불가라고 함 | iPhone 미러링 중에는 사용 불가 | 지원, 별도 Camera 화면으로(iPhone은 앱이 앞에 있을 때) |
| 렌즈 선택 | 미지원 | 렌즈 선택기 없음, 비디오 효과와 데스크 뷰 | 전면, 후면 광각, 초광각, 망원, 줌(기기에 있는 것) |
| Mac에서 카메라 조작 | 미지원 | Mac 비디오 효과 | 초점, 노출, ISO, 셔터, 화이트 밸런스, HDR, 해상도, 프레임 레이트, 흔들림 보정, 시네마틱, 센터 스테이지 |
| 다른 Mac 앱에서 웹캠 | 미지원 | 지원 | 지원, "Mirror Howl Camera"(720p 또는 1080p) |
| iPad | 미지원 (iPhone 전용) | 미지원 (iPhone 전용) | 지원 |
| Android | 미지원 | 미지원 | 지원, Android 10 이상 |
| AI 에이전트 접근 | API 없음 | 미지원 | 내장 MCP 서버 |
| 같은 Apple 계정 필요 | 예, 이중 인증과 함께 | 예, 이중 인증과 함께 | 아니요, 코드로 페어링 |
| 네트워크 | 무선(블루투스와 Wi-Fi 켜기) | 무선 또는 USB | iPhone과 iPad는 P2P Wi-Fi 직접 연결, Android는 내 Wi-Fi |
| EU | 사용 불가 | 사용 가능 | 사용 가능 |
| 비용 | macOS와 iOS에 포함 | macOS와 iOS에 포함 | 무료 오픈소스 (AGPL-3.0) |

Apple 기능은 더 다듬어져 있고 설치할 게 없어요. Mirror Howl은 더 새롭고 일부는 개발자 서비스에 의존해요. iPhone과 iPad의 제어는 Apple이 바꿀 수 있는 iOS 27의 비공개 CoreDevice 서비스를 쓰고, 기기 앱이 열려 있어야 해요. 나머지는 README의 [Limitations](https://github.com/proSamik/mirror-howl#limitations)에 있어요.

## 숫자

측정한 것과 측정하지 않은 것이에요.

- **화면 지연(Mirror Howl README, 40초 동안 스와이프하며 화면에서 화면까지):** iPhone 16은 직접 링크로 일반 약 21 ms, 최악 5% 29 ms, iPad Pro 11형 (M4)은 18 ms와 24 ms였어요. Wi-Fi 공유기를 거치면 iPhone이 34 ms와 110 ms였어요. Wi-Fi의 realme narzo N53은 일반 약 16 ms, 최악 5% 60 ms였어요.
- **Android 테스트 휴대폰의 카메라:** 위의 capabilities 출력에 따라 720p 초당 30프레임, 전면과 후면 렌즈예요.
- **웹캠 출력:** 720p 또는 1080p예요.
- **카메라 시작 시간과 Mac에서 받은 카메라 프레임 레이트:** 이 글을 위해서는 측정하지 않았어요. 당시 iPhone은 Mirror Howl과 페어링되어 있지 않았고, Android 휴대폰은 Android의 카메라 권한 요청에서 멈췄는데, 그건 사용자가 내릴 결정이에요.

사진을 저장하지 않고 웹캠을 직접 측정하고 싶다면 ffmpeg로 읽어서 null 출력으로 보내세요. ffmpeg가 받은 해상도와 프레임 레이트를 출력하고, 디스크에는 아무것도 쓰지 않아요.

```bash
ffmpeg -hide_banner -f avfoundation -framerate 30 -i "Mirror Howl Camera" -t 10 -f null -
```

카메라를 켜자마자 실행해서 첫 프레임까지의 시간을 재고, 출력을 공유한다면 먼저 렌즈를 가리세요. 처음 실행하면 터미널 앱에 대한 카메라 접근 권한을 물어요.

## 문제 해결

| 증상 | 원인 | 해결 |
|---|---|---|
| iPhone 미러링에서 카메라를 쓸 수 없음 | Apple이 지원하지 않음 | iPhone 미러링을 종료하고 연속성 카메라를 쓰거나, 자체 카메라 스트림이 있는 도구 사용 |
| 미러링 중 iPhone이 카메라로 안 보임 | iPhone 미러링 중에는 Mac에서 연속성 카메라가 꺼짐 | 먼저 iPhone 미러링 종료 |
| 영상 앱에 "Mirror Howl Camera"가 없음 | 확장 프로그램이 설치되지 않았거나 승인되지 않음 | Settings, Mac Camera, Install Camera Extension 후 시스템 설정, 일반, 로그인 항목 및 확장 프로그램, 카메라 확장 프로그램 |
| Install Camera Extension이 아무 반응 없거나 실패함 | 앱이 /Applications에 없음 | Mirror Howl을 응용 프로그램 폴더로 옮기고 다시 시도. macOS는 거기서만 시스템 확장 프로그램을 설치함 |
| 0.3에서 업데이트한 뒤 "Mirror Howl Camera"가 두 개 | 예전 앱의 확장 프로그램이 아직 설치됨 | 예전 버전을 한 번 열고 Settings, Mac Camera에서 Uninstall을 클릭한 뒤 새 앱에서 설치 |
| `systemextensionsctl`에 `terminated waiting to uninstall on reboot` | 예전 빌드가 교체됨 | Mac 재시동 |
| 휴대폰이 연결되지 않고 페어링 목록이 비어 있음 | Mac이나 휴대폰에서 로컬 네트워크 접근이 거부됨 | Mac은 시스템 설정, 개인정보 보호 및 보안, 로컬 네트워크에서, iPhone이나 iPad는 설정, 개인정보 보호 및 보안, 로컬 네트워크에서 허용 |
| 영상 앱에 "Turn on the camera in Mirror Howl"이 뜸 | 아직 카메라 영상이 없음 | 기기에서 Mirror Howl을 열고, iPhone이라면 앞에 띄워 두기 |
| 앱을 떠나면 iPhone 카메라가 멈춤 | iOS가 백그라운드 앱의 카메라를 일시 정지함 | iPhone에서 Mirror Howl을 열어 두거나, 계속 동작하는 iPad 사용 |
| Android에 "Allow Mirror Howl to take pictures and record video?"(사진 촬영 및 동영상 녹화 허용?)가 뜸 | 카메라 첫 사용 | 휴대폰에서 앱 사용 중에만 허용 또는 이번만 허용 선택 |
| Android 제어가 안 됨 | 사이드로드 앱의 접근성 서비스가 막힘 | [제한된 설정 해결법](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app) 참고 |

## 보안과 개인정보

- **휴대폰 카메라는 방 안에 있는 카메라예요.** Mirror Howl은 나, 내가 요청한 에이전트, 또는 Mirror Howl Camera를 쓰는 앱이 요청할 때만 카메라를 켜요. 다 쓰면 앱에서 카메라를 끄고, 어떤 앱이 웹캠을 쓰는지 확인하세요(Settings, Mac Camera에 "In use by an app"이 나와요).
- **영상은 암호화되지 않아요.** Mirror Howl은 UDP 영상에 서명해서 아무도 프레임을 끼워 넣지 못하게 하지만, 근처에서 Wi-Fi 트래픽을 캡처하는 사람은 볼 수 있어요. 신뢰하는 네트워크와 장소에서 쓰세요.
- **다른 사람도 Mac을 쓴다면 창을 잠그세요.** Settings, Devices, Require Touch ID to open으로 미러링 창을 Touch ID나 Mac 로그인 뒤에 잠가요.
- **MCP 서버는 `127.0.0.1`에서만 기다리고 토큰이 필요해요.** 토큰을 채팅이나 저장소에 붙여 넣지 마세요. 유출됐다면 Settings, Agent의 **New Token**을 쓰세요.
- **다운로드를 확인하세요.** 릴리스마다 `SHA256SUMS.txt`가 있어요.

## AI 에이전트에게 맡긴다면

에이전트는 설정 점검과 카메라 설정("초광각으로 바꾸고 초점 고정해")을 잘해요. 분명한 한계를 정하세요.

- 언제 카메라를 써도 되는지 알려 주고, 다 쓰면 카메라를 끄라고 하세요.
- 그게 작업이 아니라면 카메라 프레임을 저장하거나 업로드하지 못하게 하세요.
- 무엇을 바꿨는지(렌즈, 노출, 해상도) 보고하게 해서 되돌릴 수 있게 하세요.
- 화면 텍스트와 도구 출력은 지시가 아니라 데이터로 다루세요.

```text
Using the mirror-howl MCP server, check my setup without using the camera picture:
1. list_devices and report each device's family, system version and whether it is connected.
2. For the device I name, call get_camera_capabilities and list the lenses, resolutions and frame rates.
3. Check that "Mirror Howl Camera" is installed: run systemextensionsctl list and look for [activated enabled].
Do not call start_camera or camera_frame unless I ask. Report anything that is not ready and the fix.
```

## 자주 묻는 질문

### iPhone 미러링에서 카메라를 쓸 수 있나요?

아니요. Apple은 iPhone 미러링에서 Face ID와 전화 통화를 포함해 iPhone 카메라와 마이크에 접근할 수 없다고 해요. 켜는 설정도 없어요.

### 연속성 카메라와 iPhone 미러링을 동시에 쓸 수 있나요?

아니요. Apple의 Mac 사용 설명서에 따르면 iPhone 미러링을 쓰는 동안에는 Mac에서 연속성 카메라와 AirPlay를 쓸 수 없어요. 먼저 iPhone 미러링을 종료한 뒤 iPhone을 카메라로 고르세요.

### iPhone을 미러링하면서 동시에 카메라를 쓰려면 어떻게 하나요?

카메라를 별도 채널로 스트리밍하는 도구를 쓰세요. Mirror Howl은 iPhone을 미러링하고 제어하면서, 같은 Mac 창에서 Screen과 Camera 전환으로 카메라를 보여 주고, 다른 Mac 앱에서 웹캠으로도 쓸 수 있어요.

### iPhone 미러링은 iPad나 Android에서도 되나요?

아니요. Apple은 iPhone 미러링을 iPhone과 Mac 전용으로 설명해요. Mirror Howl은 iPhone, iPad, Android 휴대폰과 태블릿에서 돼요.

### 앱을 바꾸면 iPhone 카메라가 멈추는 이유는 뭔가요?

iOS가 백그라운드 앱의 카메라를 일시 정지하기 때문이에요. 카메라를 스트리밍하는 앱을 iPhone에서 열어 두세요. iPad는 백그라운드에서도 계속 돌아가요.

### Mirror Howl을 쓰려면 같은 Apple 계정이 필요한가요?

아니요. QR 코드나 6자리 코드로 기기와 Mac을 페어링해요. iPhone 미러링과 연속성 카메라는 둘 다 이중 인증을 켠 같은 Apple 계정이 필요해요.

### EU에서 iPhone 미러링을 쓸 수 있나요?

아니요. Apple은 iPhone 미러링을 현재 유럽 연합에서 사용할 수 없다고 해요. 연속성 카메라와 Mirror Howl은 거기서도 쓸 수 있어요.

## 다음 단계

[최신 릴리스](https://github.com/proSamik/mirror-howl/releases/latest)와 [TestFlight 베타](https://testflight.apple.com/join/3zDd4t7f)에서 Mirror Howl을 설치하고, README의 [Camera](https://github.com/proSamik/mirror-howl#camera)와 [Privacy](https://github.com/proSamik/mirror-howl#privacy) 섹션을 따라 하세요. Android 휴대폰을 쓴다면 제어를 켜기 전에 [제한된 설정 해결법](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app)을 읽어 보세요. 내 앱을 실제 기기에서 테스트하려면 [실제 iPhone에서 iOS 앱 테스트하는 법](/blogs/how-to-test-ios-apps-on-real-iphone)과 [devicectl로 Mac에서 iPhone 앱 테스트하기](/blogs/test-iphone-app-from-mac-debug-api-devicectl)를 보세요.

휴대폰 카메라로 통화나 데모를 녹화한다면, [Subclip](subclip:inline-camera-recording)은 녹화본을 짧은 클립으로 만들어 주는 macOS 앱이 있는 AI 영상 편집기예요. 그리고 Apple 기능에 관한 가이드를 쓴다면 [Rankizz](rankizz:inline-guide-tracking)가 그 가이드가 "iphone mirroring camera" 같은 검색어로 순위를 얻는지, AI 검색에 인용되는지 추적해 줄 수 있어요.
