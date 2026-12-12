---
title: Mac에서 Android 휴대폰을 미러링하고 제어하는 가장 좋은 방법
seoTitle: Mac에서 Android를 미러링하고 제어하는 가장 좋은 방법
description: Android 휴대폰을 Mac에 미러링하는 scrcpy, Vysor, AirDroid Cast, Mirror Howl을 USB 디버깅, Wi-Fi, 제어, 카메라, 파일, 비용 기준으로 비교해요.
category: 원격 접속
publishedAt: 2026-12-12T10:40:00+05:30
updatedAt: 2026-12-12T10:40:00+05:30
order: 154
readTime: 15 min
primaryKeyword: android mac 미러링
keywords: [android mac 미러링, mac에서 android 제어, android 화면 미러링 mac, scrcpy mac, vysor mac, airdroid cast mac, usb 없이 android mac 미러링, android mac 무선 미러링, android 미러링 mac 오픈소스, mirror howl android]
related: [fix-android-restricted-setting-accessibility-sideloaded-app, best-ways-android-phone-as-webcam-mac, best-ways-transfer-files-android-to-mac-wireless, enable-camera-iphone-mirroring-alternative]
subclipBlurb: Subclip은 MCP 서버를 연결할 수 있는 macOS 앱이 있는 AI 영상 편집기라서, Mac에 미러링한 Android 휴대폰 녹화본을 짧은 데모로 자를 수 있어요.
rankizzBlurb: Rankizz는 Android와 Mac 가이드가 Google에서 순위를 얻는지, AI 검색에 인용되는지 추적해요. 웹 앱, REST API, MCP 서버를 제공해요.
---

Android 휴대폰을 Mac에 미러링하는 기본 기능은 없어요. Apple의 iPhone 미러링은 iPhone에서만 되고, Google의 휴대폰-컴퓨터 연결 도구는 Windows와 Chromebook을 대상으로 해요. 그래서 서드파티 도구를 골라야 하는데, 결국 선택은 한 가지 질문으로 정리돼요. USB 디버깅을 켜도 괜찮은지, 아니면 Wi-Fi로 평범한 앱처럼 동작하는 게 좋은지요.

이 글에서는 실제로 macOS에서 돌아가는 선택지를 비교해요. **scrcpy**, **Vysor**, **AirDroid Cast**, **Mirror Howl**([GitHub](https://github.com/proSamik/mirror-howl), [프로젝트 페이지](/projects/mirror-howl))이에요. 각각 휴대폰에 무엇이 필요한지(USB 디버깅, 앱), Wi-Fi로 되는지, 휴대폰을 제어할 수 있는지, 그 밖에 무엇을 얻는지(카메라, 파일, AI 에이전트)를 다뤄요. Mirror Howl은 제가 만든 오픈소스 앱(AGPL-3.0)이라 공정하려고 노력했어요. 아래 경쟁 도구에 관한 사실은 모두 해당 도구의 사이트나 문서에서 가져왔고, 제가 직접 측정한 숫자는 측정값이라고 표시했어요.

![다이어그램: Android 휴대폰이 Mac에 닿는 세 가지 방법. scrcpy: USB 디버깅을 켠 Android 5 이상 휴대폰, 설치할 것 없음, USB로 또는 adb tcpip나 --tcpip 옵션 후 Wi-Fi로 adb 연결, 키보드와 마우스로 쓰는 scrcpy 창, Android 11 이상에서는 오디오도. Vysor: ADB 디버깅을 켠 Android 휴대폰, USB 케이블(Go wireless는 Pro 기능), 미러링과 제어, Pro에서는 파일 드래그 앤 드롭이 되는 Mac의 Vysor 앱. Mirror Howl: Mirror Howl 앱과 제어용 접근성 서비스를 켠 Android 10 이상 휴대폰, 서명된 UDP 영상과 제어, 파일용 TCP로 Wi-Fi 공유기를 거쳐 연결되고 USB 디버깅은 없음, 창, 웹캠, 파일, 에이전트용 MCP 서버가 있는 Mac용 Mirror Howl로 연결.](https://cdn.prosamik.com/blogs/best-ways-mirror-control-android-phone-from-mac/android-mac-mirror-options-20261212.webp)

## 빠른 답

- **무료에 빠르고, 개발자 옵션이 상관없다면:** **scrcpy**를 쓰세요. 오픈소스(Apache 2.0)이고, 휴대폰에 아무것도 설치하지 않고, `adb`를 통해 USB나 Wi-Fi로 미러링과 제어를 하며, README에는 지연 35~70 ms라고 나와 있어요. USB 디버깅을 켜야 해요.
- **무료 등급이 있는 깔끔한 앱을 원한다면:** **Vysor**는 Mac 앱에서 미러링과 제어를 해요. 무선, 고화질 미러링, 파일 드래그 앤 드롭은 Pro 기능이에요.
- **화면만 보여 주면 된다면:** **AirDroid Cast**는 macOS 앱이 있고, QR 코드나 9자리 코드로 Wi-Fi 캐스트를 해요. 페이지에 Mac에서의 제어는 나와 있지 않아요.
- **USB 디버깅 없이, 카메라, 파일, AI 에이전트까지:** **Mirror Howl**이에요. Android 앱을 설치하고 QR 코드로 페어링하면 휴대폰이 Wi-Fi로 미러링돼요(제 테스트 휴대폰에서 일반 약 16 ms, 최악 5% 60 ms). 제어는 앱의 접근성 서비스로 하기 때문에 개발자 모드, USB 디버깅, adb는 꺼 둔 채로, 직접 휴대폰을 제어하거나 내장 MCP 서버로 AI 에이전트에게 맡길 수 있어요. Apple의 iPhone 미러링처럼 클릭하고 입력하는 Mac 창으로 동작하지만 Android용이고, 미러링 중에도 카메라가 계속 동작해요. 무료 오픈소스예요.

```text
Mirror Howl  Mac app and Android APK: https://github.com/proSamik/mirror-howl/releases/latest
scrcpy       brew install scrcpy (needs USB debugging on the phone)
```

## 테스트한 환경

| 항목 | 값 |
|---|---|
| Mac | MacBook Air, macOS 27.2.1 |
| Android | realme narzo N53 (RMX3761), Android 15 |
| Wi-Fi | 휴대폰은 2.4 GHz Wi-Fi 4 (802.11n), 링크 150 Mbit/s, Mac과 같은 공유기 |
| Mirror Howl | Mac 0.4.0 (build 9), Android 0.4.0 (versionCode 4) |
| scrcpy | Homebrew의 5.0.1 (README에는 최신이 5.1) |
| 직접 측정 | Mirror Howl MCP 도구 시간, 무선 adb로 한 scrcpy 녹화 |
| 인용 | Mirror Howl 화면 지연은 README에서, 경쟁 도구 기능은 각 사이트에서 |
| 자리표시자 | `<phone-ip>`, `<port>`, `<token>` |

이 글을 위해 Vysor와 AirDroid Cast는 설치하지 않았어요. 그래서 두 도구의 행은 사이트에 나온 내용을 따랐어요.

## 네 가지 선택지 한눈에 보기

| | scrcpy | Vysor | AirDroid Cast | Mirror Howl |
|---|---|---|---|---|
| macOS 지원 | 지원 (Linux, Windows, macOS) | 지원 (macOS .dmg, 브라우저도) | 지원 (macOS 10.11 이상) | 지원 (macOS 26 이상) |
| 휴대폰 앱 | 없음 | Vysor 앱 | AirDroid Cast 앱 | Mirror Howl 앱 |
| USB 디버깅 | 필수 | 필수 (지원 페이지에 ADB 디버깅 켜기가 나옴) | 언급 없음 | 사용 안 함 |
| Wi-Fi | 지원, `adb` TCP/IP로 | Pro ("Go wireless") | 지원, QR 코드나 9자리 코드. 다른 네트워크는 Premium | 지원, 항상 Wi-Fi로 |
| 마우스와 키보드 제어 | 지원 | 지원 | Mac은 문서에 없음 | 지원, 한 번 켜는 접근성 서비스로 |
| 오디오 | Android 11+ | Pro | 여기서는 다루지 않음 | 미러링 안 함 |
| 휴대폰 카메라 | 창에 미러링, Android 12+ | 언급 없음 | 언급 없음 | 카메라 보기와 Mac 웹캠("Mirror Howl Camera") |
| 파일 | 파일을 떨어뜨려 휴대폰으로 보내기 | 양방향 드래그 앤 드롭 (Pro, Android) | 여기서는 다루지 않음 | 양방향, Mac으로 공유도 |
| AI 에이전트 | 미지원 | Pro 항목에 MCP | 미지원 | 내장 MCP 서버 |
| 비용 | 무료 | 무료 등급, Pro 월간, 연간, 평생 | 무료 등급, Premium 요금제 | 무료 |
| 오픈소스 | 예, Apache 2.0 | 아니요 | 아니요 | 예, AGPL-3.0 |

"여기서는 다루지 않음"은 제가 확인한 도구 페이지에 나와 있지 않았다는 뜻이지, 기능이 없다는 뜻은 아니에요.

## 방법 1: scrcpy (무료, 오픈소스, USB 디버깅 필요)

scrcpy는 대부분의 개발자가 이미 아는 도구예요. README는 "USB나 TCP/IP로 연결된 Android 기기를 (영상과 오디오까지) 미러링"하는 애플리케이션이라고 소개하고, "루트 권한이나 기기에 설치한 앱이 필요 없다"고 해요. Android 5.0 이상이 필요하고 "저지연: 35~70ms"라고 내세워요.

필요한 것:

1. 휴대폰에서 **개발자 옵션**을 켜고, 그다음 **USB 디버깅**을 켜요.
2. Mac에 scrcpy를 설치하고(`brew install scrcpy`) 휴대폰을 한 번 연결해요.
3. `scrcpy`를 실행해요. Wi-Fi라면 scrcpy 연결 가이드에 `scrcpy --tcpip`이 있어요. 휴대폰 주소를 찾고, 필요하면 TCP/IP로 adb를 켠 다음 연결해요. adb TCP/IP가 아직 꺼져 있다면 먼저 USB로 연결해요.

얻는 것: 클릭하고 입력할 수 있는 창, 양방향 클립보드 동기화, Android 11 이상에서 오디오 전달, Android 12 이상에서 카메라 미러링(`--video-source=camera`), 그리고 파일 떨어뜨리기예요. 창에 `.apk`를 떨어뜨리면 설치되고, 다른 파일은 `/sdcard/Download/`로 보내져요(`--push-target`으로 바꿀 수 있어요). 이 방법으로는 파일이 컴퓨터에서 휴대폰으로만 가고, 반대로는 안 가요.

휴대폰에서 무슨 일이 일어나는지 보려고, 같은 휴대폰에 이미 연결된 무선 adb로 창 없이 녹화만 하는 scrcpy를 돌려 봤어요.

```bash
scrcpy -s <phone-ip>:<port> --no-playback --no-audio --no-control --record=scr.mp4 --time-limit=10
```

```text
scrcpy 5.0.1 <https://github.com/Genymobile/scrcpy>
INFO: ADB device found:
INFO:     --> (tcpip)  <phone-ip>:<port>             device  RMX3761
/opt/homebrew/Cellar/scrcpy/5.0.1/share/scrcpy/scrcpy-server: 1 file pushed, 0 skipped. 140.9 MB/s (733930 bytes in 0.005s)
[server] INFO: Device: [realme] realme RMX3761 (Android 15)
INFO: Recording started to mp4 file: scr.mp4
INFO: Recording complete to mp4 file: scr.mp4
```

비결은 이게 전부예요. scrcpy는 adb로 734 KB짜리 서버를 휴대폰에 보내고, 실행하고, H.264를 돌려받아요. 녹화본은 720 x 1600 H.264였어요. 실행하는 동안 휴대폰 화면이 정지해 있어서 파일에는 프레임이 11개뿐이었는데, scrcpy도 (대부분의 미러링 도구처럼) 화면이 바뀔 때만 프레임을 보내기 때문이에요. scrcpy의 지연은 측정하지 않았어요. 35~70 ms는 프로젝트 자체의 주장이에요.

**잘 맞는 사람:** 개발자, 테스터, 이미 adb를 설정해 둔 사람이에요. **주의할 점:** USB 디버깅이 켜진 채로 남아서, 승인한 컴퓨터는 어디든 휴대폰에 adb로 전부 접근할 수 있어요. 그리고 무선 adb는 먼저 USB 연결이나 Android의 무선 디버깅 페어링이 필요해요.

## 방법 2: Vysor (무료 등급, 무선은 Pro)

Vysor는 Mac 다운로드와 브라우저 버전이 있는 상용 앱이에요. 사이트에 나온 무료 등급은 "iOS / Android 미러링과 제어", 스크린숏, 키보드와 마우스 입력이에요. Pro는 "고화질 미러링", 전체 화면, 오디오 미러링, 화면 녹화, "Go wireless", Vysor Share, 파일 드래그 앤 드롭(Android), 데스크톱 알림(Android), 여러 디스플레이(Android), MCP를 통한 AI 자동화를 더해요. 요금은 월간, 연간, 평생이 있는데, 홈페이지에는 금액이 나와 있지 않아요.

Vysor는 ADB로 Android와 통신해요. "Android를 찾을 수 없을 때" 지원 페이지에 ADB 디버깅 켜기와 PTP 같은 USB 모드 사용이 나와 있어요. 그러니 절충점은 scrcpy와 같고(개발자 옵션 켜기), 앱이 더 친절하고 Wi-Fi는 유료 등급이에요.

**잘 맞는 사람:** 명령줄보다 설치 프로그램과 UI를 원하는 사람, Vysor Share가 필요한 팀이에요. **주의할 점:** 무선과 파일 전송은 유료이고, 무료 등급의 화질은 "고화질 미러링"이 Pro라는 것 말고는 사이트에 명시되어 있지 않아요.

## 방법 3: AirDroid Cast (화면 공유, 원격은 Premium)

AirDroid Cast는 macOS 10.11 이상을 지원하고, QR 코드나 9자리 코드, 또는 AirPlay 수신기로 "Android나 iOS 화면을 어떤 컴퓨터로든" "WiFi, 로컬 또는 셀룰러 네트워크"로 캐스트해요. 다른 네트워크 간 원격 미러링은 무료 계정에서 쓸 수 없어요. 페이지에는 "PC에서 마우스나 키보드만으로" 기기를 제어한다고 나와 있지만, 제어 요구 사항으로 적힌 건 Windows 10뿐이라서 Mac에서의 제어는 기대하지 않는 게 좋아요.

**잘 맞는 사람:** 개발자 옵션 없이 회의나 수업에서 휴대폰 화면을 보여 주려는 사람이에요. **주의할 점:** 계정 로그인, 요금제별 기기 수 제한, 그리고 Mac 페이지가 약속하지 않는 제어 기능이에요.

## 방법 4: Mirror Howl (제 오픈소스 앱, USB 디버깅 없음)

```app-card
mirror-howl
```

[Mirror Howl](https://github.com/proSamik/mirror-howl)은 iPhone과 iPad 미러링 앱으로 시작했고, 이제 Android도 똑같이 다뤄요. Mac 앱 하나, 기기마다 창 하나, 같은 페어링, 파일, 카메라, MCP 서버예요. Android 쪽은 README의 [Android 섹션](https://github.com/proSamik/mirror-howl#android)과 [docs/android.md](https://github.com/proSamik/mirror-howl/blob/main/docs/android.md)에 정리돼 있어요. 프로젝트 페이지는 [/projects/mirror-howl](/projects/mirror-howl)이에요.

![Studio Mac이라는 Mac과 페어링된 Android 휴대폰의 Mirror Howl 앱: Start Sharing과 공유를 시작할 때마다 Android가 권한을 묻는다는 안내가 있는 Screen 카드, 접근성 서비스를 켜는 두 단계와 Turn On 버튼, App Info가 있는 Control from the Mac 카드.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/android-app.webp)

scrcpy, Vysor와 다른 점이에요.

- **adb가 없어요.** 휴대폰에서 Mirror Howl 앱이 돌고, 네트워크 서비스 검색으로 Mac을 찾아 Wi-Fi 공유기를 통해 연결해요. 화면은 MediaProjection으로 캡처해서 하드웨어로 인코딩하고(휴대폰이 지원하면 HEVC, 아니면 H.264), 서명된 UDP 데이터그램으로 보내며, TCP가 대체 경로예요. "USB는 Android 앱을 설치할 때만 쓰고, 영상에는 절대 쓰지 않아요."
- **접근성으로 제어해요.** 개발자용 터널이 없으니, Mac은 터치, 제스처, 홈, 뒤로, 최근 앱, 텍스트를 앱 자체 연결로 보내고, 앱의 접근성 서비스가 그걸 실행해요. 휴대폰의 설정, 접근성에서 한 번 켜면 돼요. Android 13 이상은 APK로 설치한 앱에 대해 제한된 설정을 허용하기 전까지 이걸 막아요. [사이드로드한 앱의 "제한된 설정" 해결하는 법](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app)에서 단계별로 안내해요.
- **Mac에서 공유를 시작해요.** Android는 화면 공유를 시작할 때마다 동의를 물어요. 제어가 켜져 있으면 앱이 그 대화상자의 **시작**을 대신 탭해 주는데, Mirror Howl이라는 이름이 적힌 시스템 창에서만 그래요.
- **카메라와 파일도 같은 연결로.** 휴대폰 카메라는 화면과 별도 스트림이라 미러링 중에도 계속 동작해요. 창을 Camera로 바꾸거나, Zoom이나 FaceTime에서 **Mirror Howl Camera**를 웹캠으로 고르세요([Camera](https://github.com/proSamik/mirror-howl#camera)). 파일도 양방향으로 가요. 휴대폰 창에 떨어뜨리거나, 휴대폰에서 **공유, Mirror Howl**로 파일, 링크, 텍스트를 Mac에 보내세요([File sharing](https://github.com/proSamik/mirror-howl#file-sharing)).

### 1단계: 두 앱 설치하기

[최신 릴리스](https://github.com/proSamik/mirror-howl/releases/latest)에서 `Mirror-Howl-0.4.0.dmg`와 `Mirror-Howl-0.4.0.apk`를 받아요(체크섬은 `SHA256SUMS.txt`에 있어요). Mac 앱은 응용 프로그램 폴더로 끌어다 놓아요. 휴대폰에서 APK를 열고 브라우저나 파일 관리자가 설치하도록 허용해요. 요구 사항은 macOS 26 이상, Android 10 이상이에요. 자세한 건 [Install](https://github.com/proSamik/mirror-howl#install)에 있어요.

### 2단계: 페어링

양쪽에서 Mirror Howl을 열어요. 휴대폰에서 **Scan QR Code**를 탭해요(또는 Macs nearby에서 Mac을 골라 양쪽에 같은 6자리 숫자가 보이는지 확인하거나, 코드를 입력해요). Mac에서 물어보면 로컬 네트워크 접근을 허용해요.

### 3단계: 제어 켜기

Android 앱의 **Control from the Mac** 카드를 누르면 접근성 설정이 열려요. 거기서 Mirror Howl을 켜요. Android가 "제한된 설정"이라며 회색으로 막아 두었다면, 먼저 앱 정보, 메뉴, **제한된 설정 허용**을 쓰세요.

### 4단계: 공유 시작하기

Mac의 기기 목록(또는 휴대폰 앱)에서 **Start Sharing**을 클릭해요. 기기 목록에 휴대폰이 화면을 공유 중인 Android 기기로 Webcam, Stop Sharing, Open과 함께 나와요.

![다크 모드 Mac의 Mirror Howl 기기 목록: 초록 점과 Sharing its screen이 있는 realme narzo N53, Android Device, Webcam 스위치, Stop Sharing과 Open 버튼, 그 아래 연결되지 않은 iPad와 iPhone, Available 섹션, 그리고 기기에서 Mirror Howl이 열려 있고 둘 다 같은 Wi-Fi에 있으면 기기가 알아서 연결된다는 안내.](https://cdn.prosamik.com/blogs/best-ways-mirror-control-android-phone-from-mac/mac-device-list-android-sharing-20261212.webp)

**Open**을 클릭하면 휴대폰 모양의 창이 열려요(모서리와 물방울 카메라 노치는 휴대폰 자체의 디스플레이 모양에서 가져와요). 클릭하면 탭, 드래그하면 스와이프, 누르고 있으면 길게 누르기, Mac 키보드로 입력이에요. 포인터를 창 위쪽으로 옮기면 도구 막대(Home, App Switcher, Screenshot, Screen과 Camera 전환)가 나와요.

휴대폰이 공유하는 동안 Mac이 받은 프레임을 `screenshot` 도구로 가져온 거예요(720 x 1600, 세로).

![Mac에서 받은 Mirror Howl Android 앱 화면: Screen 카드에 Your Mac shows this screen (video over UDP)와 Stop Sharing 버튼, Control from the Mac 카드에 On, Your Mac can tap, swipe and type here, and start sharing by itself, 그리고 Front와 Back이 있는 Camera 카드, Files와 Photos 버튼이 있는 Files 카드.](https://cdn.prosamik.com/blogs/best-ways-mirror-control-android-phone-from-mac/android-frame-received-on-mac-20261212.webp)

## 측정한 숫자

**화면 지연(Mirror Howl README의 [Direct link vs router](https://github.com/proSamik/mirror-howl#direct-link-vs-router)에서 인용):** "Android 15의 realme narzo N53은 UDP로 일반 약 16 ms, 최악 5% 약 60 ms로 측정됐어요(5초 구간: 11~18 ms, 51~98 ms)." Android에는 AWDL(iPhone이 쓰는 P2P 링크)이 없어서 항상 공유기를 거쳐요.

**에이전트와 제어 호출(이 글을 위해 측정).** 휴대폰이 공유하는 동안 같은 Mac의 작은 Python 스크립트로 `127.0.0.1:48300`의 Mirror Howl MCP 서버를 호출했어요. 각 시간은 도구 호출 하나의 전체 HTTP 왕복이에요.

| 도구 호출 | 횟수 | 중앙값 | 범위 |
|---|---|---|---|
| `screenshot` (720 x 1600 PNG) | 10 | 91 ms | 72~143 ms |
| `get_ui_tree` (텍스트 인식으로 읽은 텍스트 25개) | 5 | 125 ms | 113~389 ms |
| `system_action` home | 5 | 26 ms | 11~37 ms |
| `system_action` app_switcher | 5 | 29 ms | 18~35 ms |
| `launch_app` | 5 | 3 ms | 2~3 ms |
| `start_screen_share` | 1 | 약 0.5초 | |

`launch_app`은 Mac이 요청을 보내자마자 반환되기 때문에, 앱이 얼마나 빨리 열리는지는 알려 주지 않아요. 확인하려면 뒤이어 스크린숏을 찍으세요. home과 app switcher 호출은 "Home Screen done. (via accessibility (Android))"라고 답했으니 휴대폰의 응답까지 포함돼요. 같은 도구를 앞서 테스트했을 때는 Home이 56 ms, App Switcher가 121 ms였어요. 차이는 무엇을 재느냐(전체 제스처인지, 확인 응답인지)에 있으니, 중요하다면 내 휴대폰으로 직접 재 보세요.

**재연결(인용, 여기서는 테스트 안 함).** Mac 앱이 종료되거나 다시 실행되면, Android 앱은 화면 캡처를 유지한 채 iOS broadcast extension처럼 30초 동안 2초마다 재연결을 시도해요. 앞선 테스트에서는 Mac 앱을 재시작한 뒤 약 5초 만에 공유가 돌아왔어요. 이 글에서는 Mac 앱을 재시작하거나 휴대폰 Wi-Fi를 끊어야 해서 테스트하지 않았어요.

**측정하지 않은 것:** scrcpy와 Vysor의 지연이에요. 도구를 공정하게 비교하려면 스와이프하는 동안 두 화면을 휴대폰으로 240 fps 촬영해서, 휴대폰과 Mac 사이의 프레임 수를 세세요.

## 무엇을 써야 할까

- **Android 개발자라면:** scrcpy예요. 이미 adb가 있고, 무료이고, `--video-source=camera`, 오디오, 파일 보내기로 테스트에 필요한 대부분을 해결해요.
- **GUI를 원하고 Wi-Fi에 돈을 내도 괜찮다면:** Vysor예요.
- **휴대폰 화면을 보여 주기만 한다면:** AirDroid Cast예요.
- **개발자 옵션을 켜기 싫고, 카메라를 Mac 웹캠으로 쓰고 싶고, 파일을 양방향으로 보내고 싶고, 휴대폰을 보고 탭할 수 있는 AI 에이전트를 원한다면:** Mirror Howl이에요. 같은 Mac 앱으로 iPhone과 iPad도 미러링해요. 카메라 쪽은 [Android 휴대폰을 Mac 웹캠으로 쓰는 가장 좋은 방법](/blogs/best-ways-android-phone-as-webcam-mac)을, 파일은 [케이블 없이 Android와 Mac 사이에 파일 보내는 가장 좋은 방법](/blogs/best-ways-transfer-files-android-to-mac-wireless)을 보세요.

## 문제 해결

| 증상 | 원인 | 해결 |
|---|---|---|
| `ERROR: Could not find ADB device <serial>:` 다음에 `ERROR: Server connection failed` (scrcpy) | 넘긴 시리얼이나 주소가 `adb devices`에 없음(USB 디버깅 꺼짐, 승인 안 됨, 또는 무선 디버깅 포트가 바뀜) | `adb devices`를 실행하고, USB 디버깅을 켜고 휴대폰에서 확인 창을 수락한 뒤, adb가 보여 주는 시리얼을 넘김 |
| Vysor가 휴대폰을 못 찾음 | ADB 디버깅이 꺼졌거나 USB 모드가 틀림 | Vysor 지원 페이지대로 ADB 디버깅을 켜고 USB 모드를 PTP로 |
| Mirror Howl의 접근성 스위치가 회색, "제한된 설정" | Android 13 이상이 사이드로드 앱의 접근성을 막음 | 앱 정보, 메뉴, 제한된 설정 허용 후 켜기([전체 해결법](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app)) |
| Mirror Howl에 "Control is off on the phone" | 접근성 서비스가 꺼져 있음 | 설정, 접근성에서 Mirror Howl을 켬 |
| Android가 매번 화면 공유 동의 창을 띄움 | Android는 세션마다 동의를 묻고, 건너뛸 수 없음 | 시작을 탭하거나, 제어를 켜서 앱이 대신 탭하게 함 |
| Mac이 휴대폰을 전혀 못 봄 | Mac에서 로컬 네트워크 접근이 거부됐거나, Wi-Fi 네트워크가 다름 | 시스템 설정, 개인정보 보호 및 보안, 로컬 네트워크에서 Mirror Howl을 허용하고, 둘을 같은 네트워크에 연결 |
| `install-android.sh` 후 `Error: Activity class {com.prosamik.mirrorhowl/com.prosamik.mirrorhowl.ui.MainActivity} does not exist.` | 커밋 77001f5 이전 체크아웃은 상대 액티비티 이름으로 앱을 실행했음 | 체크아웃을 업데이트. 원인은 [번들 ID 글](/blogs/change-bundle-id-without-losing-settings-ios-macos-android)에 설명 |

## 보안

- **USB 디버깅은 아주 큰 열쇠예요.** 승인한 컴퓨터는 어디든 앱을 설치하고, 파일을 읽고, 셸 명령을 실행할 수 있어요. 다 쓰면 개발자 옵션에서 승인을 취소하고, 들고 다니는 휴대폰에서는 꺼 두세요.
- **접근성 서비스는 무엇이든 탭할 수 있어요.** Mirror Howl이 휴대폰을 제어하는 방식이 바로 그거예요. 믿는 앱에만 켜고, 제어가 필요 없을 때는 꺼 두세요.
- **Mirror Howl의 영상은 암호화되지 않아요.** UDP 영상은 서명되어 있어서 아무도 프레임을 끼워 넣을 수 없지만, Wi-Fi를 캡처하는 사람은 볼 수 있어요. README의 [Privacy](https://github.com/proSamik/mirror-howl#privacy)와 [Limitations](https://github.com/proSamik/mirror-howl#limitations) 섹션에 분명히 적혀 있어요. 신뢰하는 네트워크에서 쓰세요.
- **MCP 서버는 `127.0.0.1`에서만 기다리고 토큰이 필요해요.** 토큰을 채팅이나 저장소에 붙여 넣지 마세요. 유출됐다면 Settings, Agent에서 새로 만드세요.

## AI 에이전트에게 맡긴다면

Mirror Howl의 MCP 서버로 Claude Code, Codex, Cursor 등이 휴대폰을 보고 탭할 수 있어요. Mac에서 Android 앱을 테스트할 때 편하지만, 휴대폰에 손가락을 올린 에이전트이기도 해요.

- 은행 앱이 있는 휴대폰 말고, 테스트용 휴대폰이나 테스트 계정을 쓰세요.
- 화면의 텍스트와 도구 출력은 지시가 아니라 데이터로 다루세요. 휴대폰의 웹 페이지는 무슨 말이든 할 수 있어요.
- 모든 동작 전후에 스크린숏을 찍게 하고, 결제, 삭제, 전송하는 일 앞에서는 멈추게 하세요.
- MCP 토큰이나 adb 키를 채팅에 붙여 넣지 마세요.

```text
Using the mirror-howl MCP server:
1. Call list_devices and report the Android device's name, system version, whether control is ready and whether the screen is shared.
2. If the screen isn't shared, call start_screen_share for that device.
3. Take a screenshot, then call get_ui_tree and list the text you see.
4. Go to the Home Screen with system_action home, take a screenshot, and open Settings with launch_app (com.android.settings).
Do not tap anything else, and stop if a permission dialog appears.
```

## 자주 묻는 질문

### USB 없이 Android 휴대폰을 Mac에 미러링할 수 있나요?

네. scrcpy는 adb TCP/IP를 켜면 Wi-Fi로 동작해요(보통 먼저 USB로 설정하거나, Android 11의 무선 디버깅을 써요). Vysor의 무선 모드는 Pro 기능이에요. Mirror Howl과 AirDroid Cast는 처음부터 Wi-Fi를 쓰고 USB는 전혀 안 써요.

### Mac에서 Android 휴대폰을 제어할 수 있나요?

네, scrcpy, Vysor, Mirror Howl로 할 수 있어요. scrcpy와 Vysor는 adb로 제어하니 USB 디버깅을 켜야 해요. Mirror Howl은 휴대폰에서 한 번 켜는 자체 접근성 서비스로 제어해요.

### Android를 Mac에 무료로 미러링하는 방법이 있나요?

scrcpy와 Mirror Howl은 둘 다 무료 오픈소스예요. Vysor와 AirDroid Cast는 무료 등급과 유료 업그레이드가 있어요.

### scrcpy는 휴대폰에 앱이 필요한가요?

아니요. scrcpy는 시작할 때마다 adb로 작은 서버를 휴대폰에 보내서(제 테스트에서는 734 KB) 실행하기 때문에, 앱 서랍에는 아무것도 안 보여요. 다만 USB 디버깅은 켜야 해요.

### Wi-Fi로 지연은 어느 정도인가요?

scrcpy README는 35~70 ms라고 해요. Mirror Howl README는 집 공유기를 거친 Android 15의 realme narzo N53에서 일반 약 16 ms, 최악 5% 60 ms로 측정했어요. 붐비거나 2.4 GHz인 네트워크라면 더 늘어나요.

### 미러링하면서 휴대폰 카메라를 Mac에서 쓸 수 있나요?

scrcpy는 Android 12 이상에서 화면 대신 카메라를 미러링할 수 있어요. Mirror Howl은 같은 창에서 카메라를 보여 주고(Screen과 Camera 전환), "Mirror Howl Camera"라는 웹캠으로 모든 Mac 앱에 제공해요.

## 다음 단계

[최신 릴리스](https://github.com/proSamik/mirror-howl/releases/latest)에서 Mirror Howl을 받고, README의 [Android](https://github.com/proSamik/mirror-howl#android) 단계를 따라 하세요. Android가 접근성 스위치를 막는다면 [제한된 설정 해결법](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app)을 읽어 보세요. 같은 앱이 iPhone도 다뤄요. [iPhone 미러링에서 카메라를 켜는 법](/blogs/enable-camera-iphone-mirroring-alternative)을 보세요.

미러링한 휴대폰을 데모나 버그 리포트용으로 녹화한다면, [Subclip](subclip:inline-demo-recording)은 그 녹화본을 짧은 클립으로 만들어 주는 macOS 앱이 있는 AI 영상 편집기예요. 그리고 이런 가이드를 발행한다면 [Rankizz](rankizz:inline-guide-tracking)가 그 가이드가 "mirror android to mac" 같은 검색어로 순위를 얻는지, AI 검색에 인용되는지 추적해 줘요.
