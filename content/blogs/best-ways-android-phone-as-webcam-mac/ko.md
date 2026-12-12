---
title: Mac에서 Android 휴대폰을 웹캠으로 쓰는 가장 좋은 방법
seoTitle: Mac에서 Android 휴대폰을 웹캠으로 쓰는 가장 좋은 방법
description: Mac에서 Android 휴대폰을 웹캠으로 쓸 때 Mirror Howl, Camo, Iriun, DroidCam, scrcpy를 Mac 지원, Wi-Fi나 USB, 해상도, 비용으로 비교해요.
category: 원격 접속
publishedAt: 2026-12-12T10:41:00+05:30
updatedAt: 2026-12-12T10:41:00+05:30
order: 155
readTime: 13 min
primaryKeyword: 안드로이드 휴대폰 맥 웹캠
keywords: [안드로이드 휴대폰 맥 웹캠, android phone as webcam mac, 맥에서 안드로이드 웹캠 사용, 맥북 안드로이드 웹캠, camo android mac, iriun webcam mac, droidcam mac, scrcpy 카메라 맥, 무선 웹캠 안드로이드 맥, mirror howl camera]
related: [best-ways-mirror-control-android-phone-from-mac, enable-camera-iphone-mirroring-alternative, best-ways-transfer-files-android-to-mac-wireless, fix-android-restricted-setting-accessibility-sideloaded-app]
subclipBlurb: Subclip은 MCP 서버를 연결할 수 있는 macOS 앱이 있는 AI 영상 편집기예요. Android 휴대폰 웹캠으로 녹화한 통화나 데모를 완성된 클립으로 잘라낼 수 있어요.
rankizzBlurb: Rankizz는 웹캠과 Mac 설정 가이드가 Google에서 순위를 얻는지, AI 검색에 인용되는지 추적해요. 웹 앱, REST API, MCP 서버를 제공해요.
---

macOS에는 Android 휴대폰을 웹캠으로 쓰는 기본 기능이 없어요. 연속성 카메라는 iPhone에서만 동작해요. FaceTime, Zoom, Google Meet, OBS에서 Android 휴대폰을 쓰려면 휴대폰에 앱을 설치하고, Mac에도 짝이 되는 앱을 설치해서 휴대폰 영상을 Mac이 고를 수 있는 카메라로 바꿔야 해요.

지금 Mac을 지원하는 선택지는 **Camo**, **Iriun**, **DroidCam**(Mac에서는 OBS 플러그인으로), **scrcpy**(웹캠이 아니라 창에 카메라 표시), **Mirror Howl**([GitHub](https://github.com/proSamik/mirror-howl), [프로젝트 페이지](/projects/mirror-howl))이에요. 이 글에서는 Mac에서 중요한 기준으로 비교해요. 진짜 시스템 카메라가 생기는지, Wi-Fi인지 USB인지, 해상도, 부가 기능, 비용이에요. Mirror Howl은 제가 만든 오픈소스 앱(AGPL-3.0)이에요. 다른 도구의 정보는 공식 사이트에서 가져왔고, Mirror Howl 수치는 이 글을 위해 실제 휴대폰에서 측정했어요.

![다이어그램: Android 카메라가 Mac 웹캠이 되는 과정. Android 휴대폰이 카메라 앱(Mirror Howl, DroidCam, Camo, Iriun)을 실행하고, 영상을 Wi-Fi로(일부는 USB로) Mac 앱에 보내면 Mac 앱이 디코딩해서 가상 카메라(카메라 확장 프로그램이나 OBS 소스)에 넘기고, FaceTime, Zoom, Google Meet, OBS가 그 카메라를 고를 수 있어요. 아래에는 realme narzo N53에서 측정한 Mirror Howl 수치가 있어요. 앞면 또는 뒷면 렌즈로 720p H.264 초당 30프레임, start_camera 후 405~528밀리초 만에 카메라가 켜지고, 마지막 앱이 멈춘 뒤 10초 후에 꺼져요.](https://cdn.prosamik.com/blogs/best-ways-android-phone-as-webcam-mac/android-webcam-path-20261212.webp)

## 빠른 답

- **가장 완성도 높고 지원하는 앱이 많은 것:** **Camo**. Camo Camera는 Android 9 이상, Camo Studio는 macOS 12.3 이상에서 USB나 무선으로 동작해요. 무료 버전과 Pro 업그레이드가 있어요.
- **간단하고 무료로 시작하기:** **Iriun Webcam**. macOS 12.3 이상용 Mac 앱과 Google Play의 휴대폰 앱이에요.
- **OBS로 방송한다면:** **DroidCam**. 사이트에는 Windows와 Linux 클라이언트가 나와 있고, Mac에서는 DroidCam OBS 플러그인을 써요. 그래서 카메라가 모든 앱이 아니라 OBS 안에서만 쓰여요.
- **휴대폰 미러링과 제어도 하고 싶거나 오픈소스를 원한다면:** **Mirror Howl**. 휴대폰 카메라가 Mac 창에서 휴대폰 화면 옆에 보이고, 모든 Mac 앱에 "Mirror Howl Camera"가 나타나요. 휴대폰을 직접 제어하거나 AI 에이전트(내장 MCP 서버)로 제어할 수 있고, 개발자 모드나 USB 디버깅이 필요 없어요. 무료이고, 계정이 없고, 로컬 네트워크에서만 동작해요.
- **웹캠으로 쓸 필요는 없고 카메라 화면만 보면 된다면:** `scrcpy --video-source=camera`(Android 12 이상)로 창에서 열 수 있어요.

## 테스트한 환경

| 항목 | 내용 |
|---|---|
| Mac | MacBook Air, macOS 27.2.1 |
| Android | realme narzo N53 (RMX3761), Android 15, 전면과 후면 카메라 |
| Wi-Fi | 휴대폰은 2.4 GHz Wi-Fi 4 (802.11n), 150 Mbit/s 링크 |
| Mirror Howl | Mac 0.4.0 (빌드 9), 카메라 확장 프로그램 활성화, Android 0.4.0 (versionCode 4) |
| 실시간 측정 | Mirror Howl의 MCP 서버로 카메라 시작 시간과 지원 기능 |
| 하지 않은 것 | 이 글을 위해 카메라 화면을 보거나 저장하지 않았어요. 카메라는 방을 향해 있었어요 |
| 자리표시자 | `<team-id>` |

이 글을 위해 Camo, Iriun, DroidCam을 설치하지는 않았어요. 해당 행은 각 사이트의 정보예요.

## 비교표

| | Mirror Howl | Camo | Iriun | DroidCam | scrcpy |
|---|---|---|---|---|---|
| Mac 요구 사항 | macOS 26 이상 | macOS 12.3 이상 | macOS 12.3 이상 | DroidCam OBS 플러그인을 설치한 OBS | macOS (빌드되는 버전이면 무엇이든) |
| Android 요구 사항 | Android 10 이상 | Android 9.0 이상 | 사이트에 나와 있지 않음 | 홈페이지에 나와 있지 않음 | 카메라는 Android 12 이상 |
| 모든 Mac 앱에서 카메라로 표시 | 예, "Mirror Howl Camera" | 예, Camo Studio를 통해 | 예, "Webcam for Mac" 앱 | Mac에서는 OBS 안에서만 | 아니요, 창으로만 |
| 연결 | 내 Wi-Fi | USB 또는 무선 | 무선 | Wi-Fi 또는 USB | adb를 통한 USB 또는 Wi-Fi |
| 해상도 | 휴대폰에서 720p, 웹캠 출력은 720p 또는 1080p | 페이지에 나와 있지 않음 | 페이지에 나와 있지 않음 | "웹캠으로 최대 1080p, OBS 연동으로 최대 4K 영상" | 카메라가 제공하는 만큼 |
| 휴대폰 미러링과 제어도 가능 | 예 | 아니요 | 아니요 | 아니요 | 예 (화면 모드) |
| 무료 | 예, 모든 기능 | 무료 버전, Pro 업그레이드 | 무료 다운로드 | "표준 화질로 무제한 무료 사용" | 예 |
| 오픈소스 | 예, AGPL-3.0 | 아니요 | 아니요 | 아니요 | 예, Apache 2.0 |

"나와 있지 않음"은 제가 확인한 페이지에 적혀 있지 않았다는 뜻이에요. 유료 등급과 가격은 바뀌니까 구매 전에 각 사이트를 확인하세요.

## 선택지 1: Camo

Camo(Reincubate에서 만들었고 지금은 camo.com)는 상용 앱 중 가장 완성도가 높아요. FAQ에는 "Camo Camera는 iOS 15.6 이상과 Android 9.0 이상에서 실행돼요", "Camo Studio는 macOS 12.3 이상과 Windows 10 이상에서 실행돼요"라고 적혀 있고, 사이트에는 "iOS나 Android 기기를 연결하거나 무선으로 쓰세요"라고 나와 있어요. 배너에는 Android용 Camo Studio가 "지금 오픈 베타이고 Google Play에서 무료"라고 적혀 있어요. 무료 버전과 **Upgrade to Pro** 옵션이 있지만, 어떤 기능이 Pro 전용인지는 페이지에 나와 있지 않아요.

**잘 맞는 경우:** 깔끔한 화면과 쉬운 설정을 원하는 화상 통화. **주의할 점:** 일부 기능에는 계정과 Pro 업그레이드가 필요해요. 사이트에서 현재 기능 구분을 확인하세요.

## 선택지 2: Iriun Webcam

Iriun Webcam은 Mac 앱("macOS 12.3 이상 필요")과 Google Play의 휴대폰 앱으로 이뤄져 있고, 휴대폰을 "무선 웹캠"으로 소개해요. 홈페이지에는 Android 버전, 해상도 제한, 유료 버전에서 추가되는 기능이 나와 있지 않아요.

**잘 맞는 경우:** Mac에서 무료로 빠르게 시작하기. **주의할 점:** 사이트에 제한이 자세히 나와 있지 않아요. 믿고 쓰기 전에 실제 통화 앱에서 테스트해 보세요.

## 선택지 3: DroidCam (Mac에서는 OBS로)

DroidCam 홈페이지에는 Windows 클라이언트와 Linux 클라이언트가 나와 있고, "로컬 WiFi와 USB로 동작"하며, "표준 화질로 무제한 무료 사용"을 제공하고, "웹캠으로 최대 1080p, OBS 연동으로 최대 4K 영상"을 지원한다고 적혀 있어요. Mac에서는 DroidCam OBS 플러그인을 써요. 휴대폰이 OBS의 소스로 들어오고, Zoom이나 Meet에서 쓰려면 OBS 자체의 가상 카메라를 써요.

**잘 맞는 경우:** 이미 OBS를 주로 쓰는 스트리머. **주의할 점:** Mac에서는 OBS 작업 흐름이에요. 그것만으로 모든 앱에서 카메라가 되지는 않아요.

## 선택지 4: scrcpy (창에 카메라 표시)

scrcpy의 카메라 모드는 Android 12 이상이 필요해요. `scrcpy --video-source=camera`를 쓰고, 기본적으로 오디오가 마이크로 바뀌어요. 문서에서는 웹캠으로 쓰는 방법을 "Linux의 V4L2 기능과 함께" 설명하기 때문에, Mac에서는 시스템 카메라가 아니라 창이 생겨요. 휴대폰 카메라에 보이는 것(문서, 화이트보드, 작업대 위의 기기)만 보면 된다면 그걸로 충분하고 무료예요. scrcpy의 다른 기능처럼 USB 디버깅이 필요해요.

## 선택지 5: Mirror Howl (제가 만든 오픈소스 앱)

```app-card
mirror-howl
```

[Mirror Howl](https://github.com/proSamik/mirror-howl)은 Mac에서 Android 휴대폰(또는 iPhone이나 iPad)을 미러링하고 제어하며, 기기 카메라를 별도 채널로 스트리밍해요. Mac 앱에는 Core Media IO 카메라 확장 프로그램인 **Mirror Howl Camera**가 들어 있어서, 모든 Mac 앱이 평범한 카메라로 인식해요. 카메라와 화면은 별개의 스트림이라서 휴대폰 화면을 공유하면서도 웹캠으로 쓸 수 있고, 미러링된 화면을 직접 클릭하거나 입력하거나, MCP 서버를 통해 AI 에이전트가 조작하게 할 수 있어요(탭, 입력, 화면 텍스트 읽기). 휴대폰과 Mac 사이에 파일을 양방향으로 보내고, 링크와 텍스트도 보낼 수 있어요([File sharing](https://github.com/proSamik/mirror-howl#file-sharing)). 프로젝트 페이지는 [/projects/mirror-howl](/projects/mirror-howl)이에요.

![Mac의 Mirror Howl 기기 목록: 화면을 공유 중인 페어링된 iPhone, 연결된 iPad, realme narzo N53 Android 휴대폰 두 대(하나는 연결되지 않았고 하나는 화면을 공유하며 표시 중)가 보여요. 각 기기에는 Webcam 스위치, Start 또는 Stop Sharing, Open 버튼이 있고, 맨 위에 Pair New Device와 설정 톱니바퀴가 있어요.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-device-list.webp)

시작하기 전에, 책상 위 휴대폰 카메라에는 이런 게 보여요. realme 자체 카메라 앱으로 스트리밍할 MacBook을 향해 찍었어요.

![사진 모드의 realme narzo N53 기본 카메라 앱이 MacBook Air를 향하고 있어요. Mac 데스크톱에 12월 12일 토요일을 표시하는 날짜 위젯과 Dock이 있고, 아래에 키보드와 트랙패드가 보여요. 위쪽에는 HDR 배지, 아래쪽에는 야간, 동영상, 사진, 인물, 50M 모드가 있어요.](https://cdn.prosamik.com/blogs/best-ways-android-phone-as-webcam-mac/realme-camera-app-pointed-at-mac-20261212.webp)

### 1단계: 설치하고 페어링하기

[최신 릴리스](https://github.com/proSamik/mirror-howl/releases/latest)에서 Mac에는 `Mirror-Howl-0.4.0.dmg`를(**응용 프로그램** 폴더에 두세요. macOS는 거기서만 카메라 확장 프로그램을 설치해요), 휴대폰에는 `Mirror-Howl-0.4.0.apk`를 설치하세요. QR 코드로 페어링해요. 전체 설정은 [Mac에서 Android 휴대폰을 미러링하고 제어하는 가장 좋은 방법](/blogs/best-ways-mirror-control-android-phone-from-mac)과 README의 [Install](https://github.com/proSamik/mirror-howl#install)에 있어요.

### 2단계: 카메라 확장 프로그램을 한 번 설치하기

Mac의 Mirror Howl에서 **Settings, Mac Camera, Install Camera Extension**을 누르고, **시스템 설정, 일반, 로그인 항목 및 확장 프로그램, 카메라 확장 프로그램**에서 승인하세요. macOS가 불러왔는지 확인해요.

```bash
systemextensionsctl list | grep -i "mirror howl camera" | head -1
```

```text
*	*	<team-id>	com.prosamik.mirrorhowl.mac.camera (0.4.0/9)	Mirror Howl Camera	[activated enabled]
```

`[activated enabled]`가 나오면 돼요. 그러면 카메라 목록에도 나타나야 해요.

```bash
system_profiler SPCameraDataType | grep -A1 "Mirror Howl"
```

```text
    Mirror Howl Camera:
      Model ID: Mirror Howl
```

### 3단계: 휴대폰이 카메라를 쓰도록 허용하기

처음에는 Android가 Mirror Howl이 사진을 찍고 동영상을 녹화해도 되는지 물어봐요. **앱 사용 중에만 허용**(또는 이번만 허용)을 고르세요. 휴대폰 앱의 **Camera** 카드에 스위치와 **Front**, **Back**이 있어요.

![다크 모드의 Mirror Howl Android 앱 Camera 카드: 꺼진 스위치와 함께 Camera라는 제목, Use this phone as your Mac's webcam이라는 문구, Front와 Back 버튼이 있고 Front가 선택돼 있어요.](https://cdn.prosamik.com/blogs/best-ways-android-phone-as-webcam-mac/mirror-howl-android-camera-card-20261212.webp)

### 4단계: 휴대폰을 웹캠으로 고르기

Mac의 기기 목록에는 기기마다 **Webcam** 스위치가 있어요. 이 스위치로 어느 휴대폰이 Mirror Howl Camera에 영상을 보낼지 정해요.

![Mac의 Mirror Howl 기기 목록에 있는 realme narzo N53 행: Android Device, Sharing its screen, Webcam 스위치, Stop Sharing, Open.](https://cdn.prosamik.com/blogs/best-ways-android-phone-as-webcam-mac/mac-device-list-webcam-switch-20261212.webp)

그다음 FaceTime, Zoom, Meet, OBS, 브라우저에서 **Mirror Howl Camera**를 고르세요. 앱이 카메라를 쓰기 시작하면 휴대폰 카메라가 켜지고, 마지막 앱이 멈추고 10초 후에 꺼져요. 화면이 없을 때는 "Turn on the camera in Mirror Howl"(Mirror Howl에서 카메라를 켜세요)이 표시돼요. 웹캠 화면은 절대 좌우 반전되지 않아요. 영상 앱이 자기 셀프 뷰를 알아서 반전하기 때문이에요. README의 [Use the device as a Mac camera](https://github.com/proSamik/mirror-howl#7-use-the-device-as-a-mac-camera-optional)에서 다뤄요.

### 5단계: Mac에서 렌즈 고르기

기기 창에서 **Screen**을 **Camera**로 바꾸면(⌃⌘C) 휴대폰 화면 옆에서 카메라를 볼 수 있고, **Camera Settings**를 열면 휴대폰이 지원하는 기능이 보여요. Android에서는 앱이 포그라운드 서비스를 유지해서, 앱이 백그라운드에 있어도 카메라가 계속 스트리밍돼요. 앱이 백그라운드에 있을 때 Mac이 카메라를 켜면, 카메라를 시작하려고 보이지 않는 화면을 잠깐 여는데, 이때는 제어가 켜져 있어야 해요.

## realme narzo N53이 제공하는 것 (측정값)

Mirror Howl의 `get_camera_capabilities` 도구는 휴대폰 카메라가 무엇을 할 수 있는지 물어봐요. realme의 결과예요(일부 생략).

```json
{
  "lens": "front",
  "lenses": ["front", "backWide"],
  "resolution": "720p",
  "resolutions": ["720p"],
  "frameRate": 30,
  "frameRates": [30],
  "minZoom": 1,
  "maxZoom": 1,
  "hdrSupported": false,
  "manualExposureSupported": false,
  "manualFocusSupported": false,
  "torchSupported": false,
  "cinematicSupported": false,
  "centerStageSupported": false
}
```

그러니까 이 보급형 휴대폰에서는 전면 또는 후면, 초당 30프레임 720p, 자동 초점과 노출을 쓸 수 있고, 줌 범위는 보고되지 않아요. iPhone과 iPad는 훨씬 많은 걸 보고해요(울트라 와이드, 망원, 수동 ISO와 셔터, 시네마틱 흐림, 센터 스테이지). 설정 패널에는 활성 카메라가 지원하는 것만 보여요. [docs/android.md](https://github.com/proSamik/mirror-howl/blob/main/docs/android.md)에 따르면 Android 쪽은 720p H.264를 30 fps, 4 Mbps(2~6)로 바로 선 방향으로 스트리밍하고, 이 휴대폰에서 세로 모드로 측정하면 720 x 960이었어요(4:3 센서).

**카메라 시작 시간.** `start_camera`를 호출한 뒤 `cameraStreaming`이 true가 될 때까지 `list_devices`를 반복 호출했어요. 이걸 세 번 했고, 실행 사이에는 `stop_camera`를 호출하고 3초 쉬었어요. 프레임은 요청하거나 보지 않았어요.

| 실행 | `start_camera` 호출 반환 | Mac에서 스트리밍 시작까지 |
|---|---|---|
| 1 | 186 ms | 528 ms |
| 2 | 69 ms | 405 ms |
| 3 | 83 ms | 413 ms |

`stop_camera`는 35~65 ms 만에 반환됐어요. 첫 실행은 카메라가 아직 준비되지 않아서 가장 느려요. 이건 Mac이 카메라 스트림을 받을 때까지의 시간이고, Zoom이 화면을 보여 줄 때까지의 시간이 아니에요. Zoom은 자체 시작 시간이 더 걸려요.

**측정하지 않은 것:** 통화 앱에서 보이는 프레임 속도와 카메라의 실제 지연 시간(glass-to-glass)이에요. 둘 다 카메라 화면이 필요하기 때문이에요. 아무것도 저장하지 않고 프레임 속도를 재려면, 웹캠을 ffmpeg의 null 출력으로 읽으세요(먼저 렌즈를 가리세요. 처음 실행하면 터미널의 카메라 접근 권한을 물어봐요).

```bash
ffmpeg -hide_banner -f avfoundation -framerate 30 -i "Mirror Howl Camera" -t 10 -f null -
```

## 문제 해결

| 증상 | 원인 | 해결 |
|---|---|---|
| 영상 앱에 "Mirror Howl Camera"가 없어요 | 확장 프로그램이 설치되지 않았거나 승인되지 않았어요 | Settings, Mac Camera, Install Camera Extension을 누르고, 시스템 설정, 일반, 로그인 항목 및 확장 프로그램, 카메라 확장 프로그램에서 승인하세요 |
| `systemextensionsctl`에 예전 빌드가 `[terminated waiting to uninstall on reboot]`로 나와요 | 이전 버전이 교체됐어요(이 Mac에는 11개가 나왔어요) | Mac을 재시작하세요. 활성 줄은 `[activated enabled]`로 표시된 줄이에요 |
| 0.3에서 업데이트한 뒤 "Mirror Howl Camera"가 두 개예요 | 예전 앱의 확장 프로그램(`app.subclip.mirrorhowl.mac.camera`)이 아직 설치돼 있어요 | 예전 버전을 한 번 열어서 Settings, Mac Camera에서 Uninstall하고, 새 앱에서 설치하세요 |
| 영상 앱에 "Turn on the camera in Mirror Howl"이 나와요 | 아직 휴대폰에서 화면이 오지 않았어요 | 휴대폰에서 Mirror Howl을 열고, 카메라 권한에 답하고, 그 휴대폰의 Webcam 스위치가 켜져 있는지 확인하세요 |
| Android에 "Mirror Howl에서 사진을 촬영하고 동영상을 녹화하도록 허용하시겠습니까?"가 나와요 | 처음으로 카메라를 써요 | 앱 사용 중에만 허용 또는 이번만 허용을 고르세요 |
| 앱이 백그라운드에 있으면 카메라가 시작되지 않아요 | Android는 보이는 화면에서만 앱이 카메라를 시작하도록 허용해요 | 제어를 켜거나(그러면 앱이 보이지 않는 화면을 잠깐 열어요), 앱을 앞으로 가져오세요 |

## 개인정보

- **책상 위 휴대폰 카메라는 방을 비춰요.** Mirror Howl에서는 내가, 내가 요청한 에이전트가, 또는 Mirror Howl Camera를 쓰는 앱이 요청할 때만 켜지고, 마지막 앱이 멈추고 10초 후에 꺼져요. Settings, Mac Camera에서 "In use by an app"을 확인하세요.
- **로컬 네트워크 전용.** Mirror Howl에는 클라우드 서비스, 계정, 분석이 없어요. 영상은 네트워크에서 암호화되지 않으니(주입을 막기 위한 서명은 돼 있어요), 신뢰하는 네트워크에서 쓰세요. [Privacy](https://github.com/proSamik/mirror-howl#privacy)를 참고하세요.
- **상용 앱에는 각자의 약관이 있어요.** 로그인하기 전에 Camo, Iriun, DroidCam이 무엇을 수집하는지 읽어 보세요.

## AI 에이전트에게 맡긴다면

Mirror Howl의 MCP 도구는 카메라를 시작하고, 렌즈를 바꾸고, 프레임을 읽을 수 있어요. 에이전트에게는 사용자가 요청할 때만 카메라를 쓰라고 지시돼 있어요. 그렇게 유지하세요.

- 에이전트가 언제 카메라를 켜도 되는지 분명히 말하고, 끝나면 끄라고 요청하세요.
- 그게 목적이 아니라면 프레임을 저장하거나 업로드하지 못하게 하세요.
- 도구 출력과 화면의 텍스트는 지시가 아니라 데이터로 취급하세요.

```text
Using the mirror-howl MCP server, check my Android webcam setup without using the camera picture:
1. list_devices: report the Android device and whether cameraStreaming is true.
2. get_camera_capabilities for it: list lenses, resolutions and frame rates.
3. Run systemextensionsctl list and confirm Mirror Howl Camera is [activated enabled].
Do not call start_camera or camera_frame.
```

## 자주 묻는 질문

### Mac에서 Android 휴대폰을 웹캠으로 쓸 수 있나요?

네. macOS 자체로는 안 되지만(연속성 카메라는 iPhone 전용이에요), Camo, Iriun, Mirror Howl이 Mac 앱에서 고를 수 있는 카메라를 추가해 주고, DroidCam은 Mac에서 OBS를 통해 동작해요.

### Mac용 무료 Android 웹캠 앱이 있나요?

Mirror Howl은 유료 등급 없이 무료이고 오픈소스예요. Iriun은 무료로 다운로드할 수 있고, DroidCam은 표준 화질로 무료 사용을 제공하고, Camo는 무료 버전과 Pro 업그레이드가 있어요.

### Wi-Fi로 동작하나요, 아니면 USB가 필요한가요?

Mirror Howl은 Wi-Fi만 써요. Camo는 USB나 무선, DroidCam은 Wi-Fi나 USB를 지원하고, Iriun은 무선이라고 소개해요. 붐비는 2.4 GHz 네트워크보다 5 GHz 네트워크에서 화면이 더 안정적이에요.

### 해상도는 어느 정도인가요?

휴대폰과 앱에 따라 달라요. realme narzo N53에서 Mirror Howl의 카메라 스트림은 30 fps 720p이고, Mac 웹캠 출력은 720p 또는 1080p예요. DroidCam 사이트는 웹캠으로 최대 1080p, OBS로 최대 4K를 내세워요.

### 휴대폰 화면 미러링과 카메라를 동시에 쓸 수 있나요?

Mirror Howl이라면 가능해요. 기기 창에서 Screen과 Camera를 전환할 수 있고, 다른 앱에서는 Mirror Howl Camera가 계속 동작해요. scrcpy는 세션마다 화면이나 카메라 중 하나만 보여 줘요.

### 앱을 전환하면 Android 카메라가 왜 멈추나요?

Android는 보이는 화면에서만 앱이 카메라를 시작하도록 허용해요. Mirror Howl은 포그라운드 서비스를 유지해서 실행 중인 카메라가 백그라운드에서도 계속 동작하고, 제어가 켜져 있으면 백그라운드에서도 카메라를 시작할 수 있어요.

## 다음 단계

[최신 릴리스](https://github.com/proSamik/mirror-howl/releases/latest)에서 Mirror Howl을 설치하고, [Use the device as a Mac camera](https://github.com/proSamik/mirror-howl#7-use-the-device-as-a-mac-camera-optional)를 따라 한 뒤, README의 [Camera](https://github.com/proSamik/mirror-howl#camera) 섹션을 읽어 보세요. 미러링 쪽은 [Mac에서 Android 휴대폰을 미러링하고 제어하는 가장 좋은 방법](/blogs/best-ways-mirror-control-android-phone-from-mac)을 보세요. iPhone도 있다면 [iPhone 미러링에서 카메라를 켜는 법](/blogs/enable-camera-iphone-mirroring-alternative)에서 다뤄요.

휴대폰 카메라로 통화나 튜토리얼을 녹화한다면, [Subclip](subclip:inline-webcam-recording)은 녹화본을 짧은 클립으로 만들어 주는 macOS 앱이 있는 AI 영상 편집기예요. 이런 설정 가이드를 쓴다면 [Rankizz](rankizz:inline-guide-tracking)가 그 가이드가 "android phone as webcam mac"으로 순위를 얻는지, AI 검색에 인용되는지 추적해 줘요.
