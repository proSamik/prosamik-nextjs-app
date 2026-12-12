---
title: iPad를 Mac 웹캠으로 쓰는 법
seoTitle: iPad를 Mac 웹캠으로 쓰는 법 (연속성 카메라로는 안 돼요)
description: 연속성 카메라는 iPhone에서만 돼요. Mirror Howl이나 Camo로 iPad를 Mac 웹캠으로 쓰는 법과 EpocCam이 어떻게 됐는지 정리했어요.
category: 원격 접속
publishedAt: 2026-12-12T11:10:00+05:30
updatedAt: 2026-12-12T11:10:00+05:30
order: 174
readTime: 12 min
primaryKeyword: ipad mac 웹캠
keywords: [ipad as webcam for mac, ipad 카메라 mac에서 쓰기, ipad 연속성 카메라, ipad 웹캠 zoom mac, ipad 웹캠 facetime mac, camo ipad 웹캠, epoccam 지원 종료, mirror howl camera, ipad 카메라 확장 프로그램 mac, ipad 웹캠 무료 앱]
related: [enable-camera-iphone-mirroring-alternative, ipad-app-app-store-guide, test-iphone-app-from-mac-debug-api-devicectl, fix-android-restricted-setting-accessibility-sideloaded-app]
subclipBlurb: Subclip은 macOS 앱이 있는 AI 영상 편집기예요. iPad 웹캠으로 녹화한 통화나 데모를 짧은 클립으로 잘라 낼 수 있어요.
rankizzBlurb: Rankizz는 Apple과 원격 접속 가이드가 Google에서 순위를 얻는지, AI 검색에 인용되는지 추적해요. 웹 앱, REST API, MCP 서버를 제공해요.
---

Apple의 연속성 카메라는 iPad에서 쓸 수 없어요. Apple의 요구 사항에는 iPhone 모델(iOS 16을 쓰는 iPhone XR 이상)만 나와 있어요. iPad를 Mac 웹캠으로 쓰려면 iPad 카메라를 Mac으로 스트리밍하고 Mac에 가상 카메라를 추가해 주는 앱이 필요해요. 지금 쓸 수 있는 건 두 가지예요. 하나는 Mirror Howl([GitHub](https://github.com/proSamik/mirror-howl), [프로젝트 페이지](/projects/mirror-howl))로, 어떤 앱에서든 고를 수 있는 "Mirror Howl Camera" 장치를 Mac에 설치해요. 다른 하나는 Camo로, iPad 카메라를 Mac의 Camo Studio로 보내요. 한때 흔한 답이었던 EpocCam은 Elgato가 지원을 종료했어요.

Mirror Howl은 제가 만든 오픈소스 앱(AGPL-3.0)이니까 그 점을 감안하고 비교를 읽어 주세요. 웹캠 말고도 iPad를 Mac에 미러링해서 마우스와 키보드로, 또는 AI 에이전트로 조작할 수 있어요. 화면을 미러링하는 동안에도 카메라가 계속 동작하는데, Apple의 iPhone 미러링은 iPhone에서 이걸 허용하지 않아요. 이 글은 iPad Pro를 Mirror Howl로 Mac에 연결한 상태에서 썼고, Camo와 EpocCam에 관한 내용은 각자의 공식 사이트와 도움말 페이지에 나온 것만 적었어요.

![다이어그램: iPad 카메라를 Mac 웹캠으로 쓸 수 있는 도구들. iPad 전면 카메라에서 출발해요. 연속성 카메라는 안 돼요, iPhone 전용이에요. iPad의 Mirror Howl 앱에서 Mac의 카메라 확장 프로그램으로 가는 길, iPad의 Camo Camera에서 Mac의 Camo Studio로 가는 길이 있고, EpocCam은 Elgato가 지원을 종료했어요. Mirror Howl과 Camo는 FaceTime, Zoom, Meet, OBS로 이어지고, 거기서 Mirror Howl Camera나 Camo를 골라요.](https://cdn.prosamik.com/blogs/ipad-as-webcam-for-mac/ipad-webcam-paths-20261212.webp)

## 빠른 답

1. **연속성 카메라로는 안 돼요.** iPhone 전용이에요. iPad에서 켤 설정 자체가 없어요.
2. **Mirror Howl(무료, 오픈소스)로 하기:** [최신 릴리스](https://github.com/proSamik/mirror-howl/releases/latest)에서 Mac 앱을, [TestFlight](https://testflight.apple.com/join/3zDd4t7f)에서 iPad 앱을 설치하고 페어링해요. 그다음 Mac 앱에서 **Settings, Mac Camera, Install Camera Extension**을 열고 시스템 설정에서 승인해요. FaceTime, Zoom, Meet, OBS에서 **Mirror Howl Camera**를 고르면 돼요. 스크린샷, 기능, 모든 다운로드는 [Mirror Howl 프로젝트 페이지](/projects/mirror-howl)에 모아 뒀어요.
3. **Camo로 하기:** iPad에 Camo Camera를, Mac에 Camo Studio를 설치하고 USB나 Wi-Fi로 연결한 다음 카메라로 Camo를 골라요. 무료 플랜은 720p까지예요.
4. **스트리밍하는 동안 iPad 앱을 열어 두고,** iPad를 세워 두고, 긴 통화라면 전원을 연결해요.

## 이 글을 쓴 환경

| 항목 | 내용 |
|---|---|
| Mac | MacBook Air(M2), macOS 27.2.1 |
| iPad | iPad Pro(`iPad16,3`), iPadOS 27.2.1, Mirror Howl 앱 페어링 및 연결됨 |
| Mac 앱 | Mirror Howl 0.4.0(빌드 9), 카메라 확장 프로그램 `com.prosamik.mirrorhowl.mac.camera` 0.4.0 |
| Mac에 함께 있던 것 | FaceTime HD 카메라(내장), OBS Virtual Camera |
| 직접 테스트하지 않음 | Camo, EpocCam(공식 페이지에 나온 사실만 적음) |

이 글을 위해 카메라 화면을 찍거나 저장하지 않았어요. 스크린샷에는 앱 화면만 나와요.

## iPad가 연속성 카메라가 안 되는 이유

Apple의 연속성 카메라 페이지에 나온 요구 사항은 iOS 16 이상, "iPhone XR or later (all iPhone models introduced in 2018 or later)"(iPhone XR 이상, 2018년 이후 출시된 모든 iPhone 모델), macOS Ventura 13 이상이에요. 목록에 iPad 모델은 없고, 이 기능의 iPadOS 버전도 없어요.

Mac에서 직접 확인할 수 있어요. iPad Pro를 책상에 두고 Mirror Howl로 Mac에 연결한 상태에서, macOS가 알고 있던 카메라는 이게 전부였어요.

```bash
system_profiler SPCameraDataType | grep -E "^    [A-Za-z].*:$|Model ID"
```

```text
    FaceTime HD Camera:
      Model ID: FaceTime HD Camera
    OBS Virtual Camera:
      Model ID: OBS Camera Extension
    Mirror Howl Camera:
      Model ID: Mirror Howl
```

"iPad Camera"는 없어요. iPad 카메라는 가상 카메라를 통해서만 Mac 앱에 닿아요. 여기서는 Mirror Howl Camera예요. (조건에 맞는 iPhone이 근처에 있으면 연속성 카메라가 `iPhone Camera` 같은 항목을 추가해요. 이번에는 iPhone이 목록에 없었어요.)

Sidecar도 도움이 안 돼요. Sidecar는 iPad를 카메라가 아니라 Mac의 보조 디스플레이로 쓰는 기능이고, Apple의 연속성 카메라 페이지에는 무선 연속성 카메라를 쓰려면 Mac이 Sidecar를 사용 중이면 안 된다고 나와 있어요.

## 방법 1: Mirror Howl(오픈소스)

```app-card
mirror-howl
```

Mirror Howl은 iPhone, iPad, Android용 짝꿍 앱이 있는 Mac 앱이에요. 기기 화면을 Mac 창에 미러링하고, 기기를 조작하게 해 주고, 기기 카메라를 별도 채널로 스트리밍해요. Mac에서는 Core Media IO 카메라 확장 프로그램이 그 스트림을 **Mirror Howl Camera**라는 웹캠으로 바꿔서, 어떤 앱에서든 고를 수 있어요. 통화할 때가 아니면 같은 앱으로 Mac에서 클릭과 타이핑으로 iPad를 다루거나, MCP 서버를 통해 AI 에이전트에게 맡겨서 탭하고, 입력하고, 화면 내용을 읽게 할 수 있어요(조작하려면 iPad에서 개발자 모드가 필요해요. [Set up fast touch](https://github.com/proSamik/mirror-howl#set-up-fast-touch-iphone-and-ipad)를 참고하세요. 웹캠에는 필요 없어요). 파일도 양방향으로 옮겨요. iPad 창에 끌어다 놓거나, iPad에서 **공유, Mirror Howl**로 Mac에 보내면 돼요. 모든 게 로컬 네트워크 안에 머물러요. iPhone과 iPad는 직접 P2P Wi-Fi 링크(AirDrop이 쓰는 링크)로 Mac에 연결되고, 계정도 클라우드도 필요 없어요.

![Mac의 Mirror Howl 창에 미러링된 iPad Pro. 창은 iPad 모양이고 얇은 검은 베젤이 있어요. 가로 방향의 계산기 앱이 보이고, 오른쪽 위 창 도구 막대에 Home, App Switcher, Spotlight, Rotate, Screenshot, Screen과 Camera 전환 스위치, 더보기 메뉴가 있어요.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-ipad-window.webp)

README에 나온 요구 사항은 macOS 26 이상인 Mac과 iPadOS 26 이상인 iPad예요. Mac 앱은 /Applications(응용 프로그램)에 두세요. macOS는 거기 있는 앱의 시스템 확장 프로그램만 설치해요.

### 1단계: Mac 앱 설치하기

[최신 릴리스](https://github.com/proSamik/mirror-howl/releases/latest)에서 `Mirror-Howl-<version>.dmg`를 내려받아 열고, Mirror Howl을 **응용 프로그램**으로 끌어다 놓아요. Developer ID로 서명돼 있고 Apple의 공증을 받았어요. 물어보면 **로컬 네트워크** 접근을 허용해요. 자세한 내용과 체크섬은 README의 [Install](https://github.com/proSamik/mirror-howl#install) 섹션에 있어요.

### 2단계: iPad 앱 설치하고 페어링하기

iPad에서 [testflight.apple.com/join/3zDd4t7f](https://testflight.apple.com/join/3zDd4t7f)로 TestFlight 베타에 참여하거나(먼저 App Store에서 TestFlight를 설치하세요), 같은 릴리스의 `.ipa`를 사이드로드해요. 앱을 열고 페어링해요. Mac의 **Pair New Device** 창에 있는 QR 코드를 스캔하거나, 앱에서 내 Mac을 탭하고 양쪽에 같은 숫자가 보이는지 확인한 다음 Mac에서 **Allow**를 클릭해요. [Pair](https://github.com/proSamik/mirror-howl#4-pair)를 참고하세요.

페어링이 끝나면 iPad 앱에 Mac이 연결됨으로 표시되고, **Send camera to the Mac**과 **Front**, **Back**이 있는 **Camera** 카드가 생겨요.

![다크 모드의 iPad Pro에서 본 Mirror Howl 앱: 페어링된 Mac(이름은 모자이크 처리)이 Paired, connected로 표시되고 Forget 버튼이 있어요. Stop Sharing이 있는 Screen 섹션, Send camera to the Mac이 꺼져 있고 Front와 Back 버튼 중 Front가 선택된 Camera 섹션, The camera streams only while this app is open이라는 안내, Files 행, Everything stays on your local network 문구가 보여요.](https://cdn.prosamik.com/blogs/ipad-as-webcam-for-mac/mirror-howl-ipad-app-live-20261212.webp)

웹캠으로 쓰려고 여기서 카메라를 켤 필요는 없어요. 영상 앱이 Mirror Howl Camera를 쓰기 시작하면 Mac이 알아서 카메라를 요청해요.

### 3단계: Mac에 카메라 확장 프로그램 설치하기

1. Mirror Howl에서 **Settings**(⌘,)를 열고 **Mac Camera**로 가서 **Install Camera Extension**을 클릭해요.
2. **시스템 설정, 일반, 로그인 항목 및 확장 프로그램, 카메라 확장 프로그램**에서 승인해요.
3. 로드됐는지 확인해요.

```bash
systemextensionsctl list | grep -i "mirror howl"
```

```text
*	*	<team-id>	com.prosamik.mirrorhowl.mac.camera (0.4.0/9)	Mirror Howl Camera	[activated enabled]
		<team-id>	app.subclip.mirrorhowl.mac.camera (0.3.3/9)	Mirror Howl Camera	[terminated waiting to uninstall on reboot]
```

중요한 건 `[activated enabled]`인 항목이에요. 목록은 줄였어요. 제 Mac에는 앱 ID를 바꾸기 전의 예전 빌드 6개가 더 있었는데, 전부 `terminated waiting to uninstall on reboot` 상태였고 재시동하면 사라져요.

설정 페이지에서 상태와 어떤 기기가 영상을 보내고 있는지 볼 수 있어요.

![다크 모드의 Mirror Howl Mac Camera 설정: Use iPhone or iPad as Mac camera가 켜져 있고, Camera extension은 Active, In use by an app은 No예요. 기기를 고르는 Picture from 메뉴, Sending now iPhone, 흐리게 표시된 Install Camera Extension 버튼과 Uninstall 버튼이 있고, 앱이 Mirror Howl Camera를 쓰기 시작하면 기기 카메라가 켜지고 마지막 앱이 쓰기를 멈추고 10초 뒤에 꺼진다는 안내가 있어요.](https://cdn.prosamik.com/blogs/ipad-as-webcam-for-mac/mirror-howl-mac-camera-live-20261212.webp)

제 Mac에서는 iPhone도 연결돼 있어서 **Sending now: iPhone**으로 나왔어요. 기기가 여러 대라면 **Picture from**에서 iPad를 고르세요. iPad만 연결돼 있으면 iPad가 쓰여요.

### 4단계: 영상 앱에서 Mirror Howl Camera 고르기

FaceTime에서는 메뉴 막대의 **비디오**에서 **Mirror Howl Camera**를 골라요. Zoom, Meet, Teams, 브라우저에서는 앱의 카메라 설정에서 고르고, OBS에서는 비디오 캡처 장치 소스를 추가해요. 그다음 일어나는 일은 README의 [Use the device as a Mac camera](https://github.com/proSamik/mirror-howl#7-use-the-device-as-a-mac-camera-optional)에 나와 있어요.

- 앱이 Mirror Howl Camera를 쓰기 시작하면 iPad 전면 카메라가 켜져요.
- 마지막 앱이 쓰기를 멈추고 10초 뒤에 꺼져요.
- 아직 화면이 없으면 웹캠에 "Turn on the camera in Mirror Howl"이 표시돼요.
- 영상 앱이 셀프 뷰를 직접 좌우 반전하기 때문에 화면은 절대 좌우 반전하지 않아요.
- 출력은 720p나 1080p예요.

### 5단계: Mac에서 렌즈와 카메라 설정 바꾸기

Mirror Howl의 Camera Settings 창(기기 창의 "..." 메뉴, 또는 **Device, Camera Settings**)에는 현재 카메라가 지원하는 항목만 나와요. 아무것도 켜기 전에 MCP 도구 `get_camera_capabilities`는 iPad Pro의 렌즈를 `"front"`와 `"backWide"`로 보여 줬어요. 다른 값은 카메라가 돌아가는 동안 채워지기 때문에 여기 옮기지 않았어요. README의 [Camera](https://github.com/proSamik/mirror-howl#camera) 섹션에는 카메라가 지원할 때 나타나는 컨트롤이 나와 있어요. 화면을 클릭해서 맞추는 초점과 노출, ISO, 셔터, 화이트 밸런스, 시네마틱 블러, 센터 스테이지, 그리고 iPad 자체의 인물 사진, 스튜디오 조명, 반응, 배경 패널을 여는 **Video Effects...** 버튼이에요(이 효과들은 앱이 직접 켤 수 없어요).

### 앱을 열어 두기

iPad 앱 자체의 안내에 "The camera streams only while this app is open."(이 앱이 열려 있는 동안에만 카메라가 스트리밍돼요)이라고 나와요. 그러니 통화할 때는 iPad에서 Mirror Howl을 앞에 띄워 두거나, 백그라운드에서 쓰기 전에 먼저 확인해 보세요. 통화 중에 다른 일은 Mac에서 하면 돼요.

## 방법 2: Camo

Reincubate의 Camo는 가장 잘 알려진 상용 웹캠 앱이에요. 사이트에 따르면 Camo Camera는 "runs on iOS, Android, iPadOS and visionOS devices, and forwards video from their cameras to Camo Studio"(iOS, Android, iPadOS, visionOS 기기에서 실행되고 카메라 영상을 Camo Studio로 보내요)이고, FAQ에는 Camo Camera가 "runs on iPhone and iPad with iOS 15.6 or later"(iOS 15.6 이상인 iPhone과 iPad에서 실행돼요)라고 나와요. Camo Studio는 macOS 12.3 이상(또는 Windows 10)이 필요해요. "plug in or go wireless"(유선으로 연결하거나 무선으로) 쓸 수 있어요.

Camo 가격 페이지에 나온 플랜은 이래요.

- **Free:** "720p (HD) and below"(720p(HD) 이하), "no watermark, no ads, no spam"(워터마크, 광고, 스팸 없음).
- **Pro:** 최대 4K, 최대 120 fps 출력, 수동 초점, 배경 흐림과 교체, 컴퓨터 최대 2대.

Camo는 직접 테스트하지 않아서 지연 시간이나 화질 수치는 드릴 수 없어요. 기능 목록을 보면 장점은 분명해요. USB 연결, 이미지 컨트롤이 있는 잘 다듬어진 Mac 앱, Windows 지원, Pro의 더 높은 해상도예요.

## EpocCam은 어떻게 됐나

EpocCam은 2020년에 Corsair가 인수해서 Elgato의 일부가 됐어요. 지금 Elgato 고객 센터에는 EpocCam이 더 이상 제공되지 않으며 업데이트나 지원도 없다고 나와 있고, EpocCam 앱은 레거시 제품 목록에 올라 있어요. 대안을 찾는 사람에게는 Camo를 안내해요. 이미 설치된 사본은 한동안 동작할 수도 있지만, 지금 새로 시작한다면 저는 권하지 않아요.

## 비교

| | 연속성 카메라 | Mirror Howl | Camo | EpocCam |
|---|---|---|---|---|
| iPad를 카메라로 | 안 돼요, iPhone 전용 | 돼요 | 돼요 | 지원 종료 |
| Mac 요구 사항 | macOS 13 이상 | macOS 26 이상 | macOS 12.3 이상 | 레거시 |
| 기기 요구 사항 | iPhone XR 이상, iOS 16 | iPadOS 또는 iOS 26 이상, Android 10 이상 | iOS 15.6 이상(iPhone과 iPad), Android | |
| 앱에 보이는 이름 | "iPhone Camera" | "Mirror Howl Camera"(Core Media IO 확장 프로그램) | Camo | |
| 연결 | 무선(또는 USB) | iPhone과 iPad는 직접 P2P Wi-Fi | USB 또는 무선 | |
| 해상도 | 시스템이 정함 | 720p 또는 1080p | Free는 720p까지, Pro는 4K까지 | |
| Mac에서 렌즈와 수동 컨트롤 | 비디오 효과, 데스크 뷰 | 지원될 때 렌즈, 초점, 노출, ISO, 셔터, 화이트 밸런스 등 | 이미지 컨트롤, Pro는 수동 초점 | |
| 기기 미러링과 조작도 | 안 돼요 | 돼요, AI 에이전트용 MCP 서버도 있어요 | 안 돼요 | 안 돼요 |
| 같은 Apple 계정 필요 | 필요, 이중 인증 포함 | 필요 없음, 코드로 페어링 | 필요 없음 | |
| 비용 | macOS와 iOS에 포함 | 무료, 오픈소스(AGPL-3.0) | 무료 플랜, Pro는 유료 | |

Apple 기능이 가장 매끄럽지만 iPad 사용자에게는 소용이 없어요. Camo는 USB와 높은 해상도를 지원하는 성숙한 상용 제품이에요. Mirror Howl은 더 새롭고, 무료이고, 웹캠 이상의 일(미러링, 조작, 파일 전송, 에이전트 도구)을 하지만 베타예요. iPad 앱은 TestFlight나 사이드로드로, Mac 앱은 GitHub에서 받아야 해요. 나머지는 README의 [Limitations](https://github.com/proSamik/mirror-howl#limitations)에 정리돼 있어요.

## iPad 웹캠 화면을 잘 나오게 하는 팁

- **전면 카메라를 눈높이에 맞춰요.** 최근 iPad는 전면 카메라가 긴 쪽 가장자리에 있어서, 스탠드에 가로로 세우면 얼굴이 가운데 와요.
- **iPad 전원을 연결해요.** 긴 통화에서는 카메라 스트림과 Wi-Fi가 배터리를 빨리 닳게 해요.
- **빛은 앞에서 비추게 해요.** 화면 뒤에 있는 창문이나 조명이 어떤 설정보다 효과가 커요.
- **iPad에서 다른 카메라 앱은 닫아요.** 카메라는 한 번에 한 앱만 쓸 수 있어요.
- **회의에 들어가기 전에 Photo Booth나 FaceTime에서 먼저 화면을 확인해요.**

## 내 환경 직접 측정하기

이 글을 위해 iPad 웹캠의 지연 시간이나 프레임 레이트는 재지 않았어요. Mirror Howl README에는 같은 iPad Pro를 직접 링크로 연결했을 때의 화면 지연 수치(보통 약 18 ms, 최악 5%는 24 ms)가 있지만, 카메라 경로는 다르기 때문에 그 수치를 가져다 쓰지 않았어요. 화면을 저장하지 않고 웹캠을 측정하려면 ffmpeg로 읽어서 null 출력으로 보내면 돼요.

```bash
ffmpeg -hide_banner -f avfoundation -list_devices true -i ""
ffmpeg -hide_banner -f avfoundation -framerate 30 -i "Mirror Howl Camera" -t 10 -f null -
```

첫 번째 명령은 카메라 이름을 보여 주고, 두 번째 명령은 ffmpeg가 10초 동안 받은 해상도와 프레임 레이트를 출력하며 디스크에는 아무것도 쓰지 않아요. 처음 실행하면 터미널 앱이 카메라 접근 권한을 요청해요. 출력을 공유할 거라면 카메라를 가려 두세요.

## 문제 해결

| 증상 | 원인 | 해결 |
|---|---|---|
| FaceTime에 iPad가 카메라로 나타나지 않아요 | 연속성 카메라는 iPad를 지원하지 않아요 | Mirror Howl이나 Camo 같은 가상 카메라 앱을 써요 |
| 영상 앱에 "Mirror Howl Camera"가 없어요 | 확장 프로그램이 설치되지 않았거나 승인되지 않았어요 | Settings, Mac Camera, Install Camera Extension을 누르고, 시스템 설정, 일반, 로그인 항목 및 확장 프로그램, 카메라 확장 프로그램에서 승인해요 |
| Install Camera Extension을 눌러도 반응이 없어요 | 앱이 /Applications에 없어요 | Mirror Howl을 응용 프로그램 폴더로 옮기고 다시 시도해요 |
| `systemextensionsctl`에 예전 빌드가 `terminated waiting to uninstall on reboot`로 나와요 | 예전 버전이 교체됐어요 | Mac을 재시동해요 |
| 웹캠에 "Turn on the camera in Mirror Howl"이 보여요 | 기기에서 아직 화면이 오지 않았어요 | iPad에서 Mirror Howl을 열고 앞에 띄워 둬요 |
| 웹캠에 iPad 대신 iPhone이 나와요 | 다른 기기가 소스로 잡혀 있어요 | Settings, Mac Camera, Picture from에서 iPad를 골라요 |
| iPad가 끝내 연결되지 않아요 | 로컬 네트워크 접근이 거부됐어요 | Mac(시스템 설정, 개인정보 보호 및 보안, 로컬 네트워크)과 iPad(설정, 개인정보 보호 및 보안, 로컬 네트워크)에서 허용해요 |

## 보안과 개인정보

- **웹캠은 방 안에 있는 카메라예요.** Mirror Howl은 앱이 Mirror Howl Camera를 쓸 때, 내가 직접 켤 때, 내가 요청한 에이전트가 켤 때만 iPad 카메라를 켜요. Settings, Mac Camera에서 "In use by an app"을 볼 수 있어요.
- **영상은 암호화되지 않아요.** Mirror Howl은 누구도 프레임을 끼워 넣지 못하게 UDP 영상에 서명하지만, 근처에서 트래픽을 캡처하는 사람은 영상을 볼 수 있어요. 믿을 수 있는 네트워크와 공간에서 쓰세요(README [Privacy](https://github.com/proSamik/mirror-howl#privacy)).
- **쓰지 않는 건 지워요.** 더 이상 쓰지 않는 카메라 확장 프로그램은 앱 설정이나 시스템 설정의 카메라 확장 프로그램에서 제거하세요.

## AI 에이전트에게 맡긴다면

Mirror Howl의 MCP 서버를 쓰면 에이전트가 설정을 확인하고 카메라 설정을 바꿔 줄 수 있어요("후면 카메라로 바꿔 줘"). 대신 고삐는 쥐고 있어야 해요.

- 언제 카메라를 써도 되는지 알려 주고, 다 쓰면 카메라를 끄라고 하세요.
- 그게 작업 내용이 아니라면 카메라 프레임을 저장하거나 업로드하지 못하게 하세요.
- 화면의 텍스트와 도구 출력은 지시가 아니라 데이터로 다뤄요.

```text
Using the mirror-howl MCP server, check my iPad webcam setup without using the camera picture:
1. list_devices and report the iPad's family, system version and whether it is connected.
2. get_camera_capabilities for the iPad and list its lenses.
3. Run systemextensionsctl list and check that Mirror Howl Camera is [activated enabled].
Do not call start_camera or camera_frame. Tell me anything that isn't ready and how to fix it.
```

## 자주 묻는 질문

### 연속성 카메라로 iPad를 웹캠으로 쓸 수 있나요?

아니요. Apple의 연속성 카메라 요구 사항에는 iOS 16 이상인 iPhone XR 이상의 iPhone 모델만 나와 있어요. iPad는 지원되지 않으니 서드파티 앱이 필요해요.

### iPad를 Mac 웹캠으로 쓰는 가장 좋은 무료 방법은 뭔가요?

Mirror Howl은 무료 오픈소스이고, Mac에 Mirror Howl Camera 장치를 추가해요. Camo의 무료 플랜도 iPad에서 720p까지 돼요. Mirror Howl은 제가 만든 앱이니, 가능하면 둘 다 써 보세요.

### EpocCam은 아직 iPad에서 되나요?

Elgato가 EpocCam 지원을 종료했어요. 고객 센터에 더 이상 제공되지 않고 업데이트나 지원도 없다고 나와 있고, 대안으로 Camo를 안내해요.

### iPad 웹캠이 Zoom, Teams, Google Meet에서 되나요?

앱이 시스템 카메라를 추가해 준다면 돼요. Mirror Howl Camera는 Core Media IO 카메라 확장 프로그램이라서 FaceTime, Zoom, 브라우저의 Meet, OBS 등 카메라 목록을 보여 주는 모든 Mac 앱에 나타나요.

### iPad와 Mac에 같은 Apple 계정이 필요한가요?

Mirror Howl은 필요 없어요. QR 코드나 6자리 코드로 페어링해요. iPhone만 지원하는 연속성 카메라는 이중 인증을 켠 같은 Apple 계정이 필요해요.

### iPad 후면 카메라를 웹캠으로 쓸 수 있나요?

Mirror Howl이라면 돼요. iPad 앱의 Camera 카드나 Mac의 Camera Settings에서 Back을 고르세요. 웹캠은 기본으로 전면 카메라를 켜요.

### iPad에서 Mirror Howl 앱을 계속 열어 둬야 하나요?

네. iPad 앱 자체의 안내에 앱이 열려 있는 동안에만 카메라가 스트리밍된다고 나와 있어요. 통화하는 동안 앱을 앞에 띄워 두고, iPad는 스탠드에 세워 전원을 연결해 두세요.

## 다음 단계

[Mirror Howl 릴리스](https://github.com/proSamik/mirror-howl/releases/latest)와 [TestFlight 베타](https://testflight.apple.com/join/3zDd4t7f)를 받고, README의 [Camera](https://github.com/proSamik/mirror-howl#camera) 섹션과 [프로젝트 페이지](/projects/mirror-howl)를 읽어 보세요. iPhone도 있다면 [iPhone 미러링에서 카메라 쓰는 법](/blogs/enable-camera-iphone-mirroring-alternative)에서 연속성 카메라와 그 한계를 다뤄요. 통화 대신 iPad로 방송을 하고 싶다면, 제 또 다른 오픈소스 앱 [Panda Stream](https://github.com/proSamik/panda-stream)([프로젝트 페이지](/projects/panda-stream))이 Mac 화면을 장면으로 쓰는 라이브 스트리밍 스튜디오로 iPad Pro를 바꿔 줘요.

iPad 카메라로 통화나 데모를 녹화한다면 [Subclip](subclip:inline-camera-recording)은 macOS 앱이 있는 AI 영상 편집기예요. 그리고 [Rankizz](rankizz:inline-guide-tracking)는 이런 가이드가 "ipad as webcam for mac"으로 순위를 얻는지, AI 검색에 인용되는지 추적해 줘요.
