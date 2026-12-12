---
title: 케이블 없이 Android와 Mac 사이에 파일 보내는 가장 좋은 방법
seoTitle: Android와 Mac 사이에 무선으로 파일 보내는 가장 좋은 방법
description: Android와 Mac 간 무선 파일 전송을 위해 Mirror Howl, LocalSend, Quick Share, KDE Connect, Google Drive를 비교하고, 200 MB 파일로 직접 측정해 봤어요.
category: 원격 접속
publishedAt: 2026-12-12T10:42:00+05:30
updatedAt: 2026-12-12T10:42:00+05:30
order: 156
readTime: 13 min
primaryKeyword: android mac 파일 전송
keywords: [android mac 파일 전송, android에서 mac으로 무선 파일 보내기, 케이블 없이 android mac 파일 전송, localsend android mac, quick share mac, quick share airdrop android, kde connect mac, mac에서 android로 파일 보내기, android mac 공유, mirror howl 파일]
related: [best-ways-mirror-control-android-phone-from-mac, best-ways-android-phone-as-webcam-mac, fix-android-restricted-setting-accessibility-sideloaded-app, enable-camera-iphone-mirroring-alternative]
subclipBlurb: Subclip은 MCP 서버를 연결할 수 있는 macOS 앱이 있는 AI 영상 편집기라서, Mac으로 옮긴 휴대폰 영상을 바로 편집에 넣을 수 있어요.
rankizzBlurb: Rankizz는 Android와 Mac 사용법 가이드가 Google에서 순위를 얻는지, AI 검색에 인용되는지 추적해요. 웹 앱, REST API, MCP 서버를 제공해요.
---

케이블 없이 Android 휴대폰과 Mac 사이에서 파일을 옮기는 도구는 세 종류예요. 로컬 네트워크로 직접 보내는 앱(Mirror Howl([GitHub](https://github.com/proSamik/mirror-howl), [프로젝트 페이지](/projects/mirror-howl)), LocalSend, KDE Connect), 이제 일부 휴대폰에서 AirDrop으로 파일을 넘길 수 있는 Google의 Quick Share, 그리고 Google Drive 같은 클라우드 저장소예요. 로컬 도구가 가장 빠르고 파일이 인터넷을 거치지 않아요. 클라우드 도구는 네트워크가 달라도 되고 사본이 남아요.

이 글에서는 이 도구들을 비교한 다음, 실제 전송을 보여 드려요. 랜덤 데이터로 만든 200 MB 파일을 Mirror Howl로 Mac에서 realme narzo N53으로 보내고 다시 돌려받으면서, 시간을 재고 체크섬을 확인했어요. Mirror Howl은 제가 만든 오픈소스 앱(AGPL-3.0)이고, 다른 도구의 세부 정보는 각 공식 페이지에서 가져왔어요.

![다이어그램: Android 휴대폰과 Mac 사이에서 파일이 지나가는 경로. 세 가지 경로가 있어요. 로컬 네트워크만 쓰는 경로(Mirror Howl, LocalSend, KDE Connect), 일부 휴대폰에서 Quick Share로 AirDrop에 보내거나, 인터넷이 필요하고 24시간짜리 링크를 주는 QR 코드를 쓰는 경로, 그리고 업로드한 뒤 다운로드하는 클라우드 사본인 Google Drive예요. 아래에는 2.4 GHz Wi-Fi 4의 realme narzo N53에서 200 MiB 랜덤 데이터로 측정한 Mirror Howl 결과가 있어요. Mac에서 휴대폰으로 104.6초, 약 16메가비트/초, 휴대폰에서 Mac으로 약 74초, 약 23메가비트/초이고, 체크섬은 같았어요.](https://cdn.prosamik.com/blogs/best-ways-transfer-files-android-to-mac-wireless/android-mac-file-paths-20261212.webp)

## 빠른 답

- **어떤 파일이든, 양방향으로, 무료로, 같은 Wi-Fi에서:** **LocalSend**(오픈소스, Apache 2.0, 계정 없음, 오프라인 동작, HTTPS 암호화)예요. 양쪽에 설치하세요.
- **Mac에서 휴대폰을 미러링하거나 제어도 한다면:** **Mirror Howl**은 같은 앱에서 파일을 양방향으로 보내요. 휴대폰 창에 파일을 끌어다 놓거나, 휴대폰에서 **Files**, **Photos**, 또는 **공유, Mirror Howl**을 쓰면 돼요. 파일은 Mac의 `~/Downloads/Mirror Howl`과 휴대폰의 `Download/Mirror Howl`에 저장돼요.
- **Mac에 아무것도 안 깔고, 휴대폰이 최신이라면:** 지원 휴대폰(Pixel 8a 이후, 그리고 일부 Samsung, Oppo, OnePlus, Vivo, Xiaomi, Honor, Transsion, Motorola 모델)에서는 **Quick Share**로 Mac의 AirDrop에 보낼 수 있고, 다른 휴대폰에서는 인터넷을 통한 QR 코드로 보낼 수 있어요.
- **네트워크가 다르거나, 클라우드에 사본을 남기고 싶다면:** **Google Drive**예요.

## 테스트한 환경

| 항목 | 값 |
|---|---|
| Mac | MacBook Air, macOS 27.2.1, 집 공유기에 연결 |
| Android | realme narzo N53 (RMX3761), Android 15 |
| 휴대폰 Wi-Fi | 2.4 GHz, Wi-Fi 4 (802.11n), 링크 속도 150 Mbit/s, 신호 -48 dBm |
| Mirror Howl | Mac 0.4.0 (build 9), Android 0.4.0 (versionCode 4), 테스트 중 화면 공유 실행 중 |
| 테스트 파일 | `/dev/urandom`으로 만든 200 MiB(209,715,200바이트), 테스트 후 양쪽에서 삭제 |
| 설치하지 않음 | LocalSend, KDE Connect. Mac으로의 Quick Share는 테스트하지 않음(realme가 Google의 AirDrop 목록에 없음) |
| 자리표시자 | `<phone-ip>`, `<port>`, `<user>` |

## 비교표

| | Mirror Howl | LocalSend | Quick Share | KDE Connect | Google Drive | scrcpy |
|---|---|---|---|---|---|---|
| Mac 쪽 앱 | Mirror Howl | LocalSend | 없음(AirDrop 또는 브라우저) | KDE Connect(macOS 안정 릴리스) | 브라우저 또는 데스크톱용 Drive | scrcpy |
| Android 쪽 앱 | Mirror Howl | LocalSend | 기본 내장(Android 6 이상) | KDE Connect | Drive | 없음, USB 디버깅 필요 |
| Mac에서 Android로 | 지원 | 지원 | Google 페이지에 안내 없음 | 지원 | 지원, 클라우드 경유 | 지원, 창에 끌어다 놓기 |
| Android에서 Mac으로 | 지원, 공유 시트도 가능 | 지원 | 지원(AirDrop 또는 QR) | 지원 | 지원, 클라우드 경유 | 미지원 |
| 인터넷 필요 | 아니요 | 아니요("완전히 오프라인으로 동작") | AirDrop: 아니요, QR: 예 | 아니요 | 예 | 아니요 |
| 계정 | 없음 | 없음 | 휴대폰의 Google 계정 | 없음 | Google 계정 | 없음 |
| 전송 중 암호화 | 암호화 안 됨(로컬 네트워크 전용) | HTTPS | QR 전송은 종단 간 암호화 | 여기서는 다루지 않음 | HTTPS | adb |
| 크기 제한 | 파일당 2 GB | 명시 안 됨 | QR: 24시간당 10 GB | 명시 안 됨 | Drive 저장 용량 | 명시 안 됨 |
| 미러링, 제어, 웹캠도 | 지원 | 미지원 | 미지원 | 원격 입력과 알림 | 미지원 | 미러링과 제어 |
| 오픈소스 | AGPL-3.0 | Apache 2.0 | 아니요 | 예("Open Source") | 아니요 | Apache 2.0 |

여기 내용은 모두 각 도구의 공식 페이지에서 가져왔어요. "명시 안 됨"과 "여기서는 다루지 않음"은 제가 확인한 페이지에 나와 있지 않았다는 뜻이에요.

## 방법 1: LocalSend

LocalSend 사이트에 따르면 "Windows, macOS, Linux, Android, iOS에서 사용 가능"하고, "100% 무료 오픈소스"이며, "계정도, 로그인도, 서버도" 필요 없고, "로컬 WiFi 네트워크"에서 "완전히 오프라인으로 동작"하며, "모든 전송은 HTTPS로 암호화"되고, 선택적으로 PIN 확인도 할 수 있어요.

양쪽에 설치하고, 양쪽에서 열고, 파일을 고르고, 받을 기기를 고른 뒤, 반대쪽에서 수락하면 끝이에요. 범용으로는 가장 간단한 답이고, iPhone, Windows, Linux와도 같이 쓸 수 있어요.

**주의할 점:** 두 기기가 같은 네트워크에 있어야 하고, 일부 게스트 네트워크나 사무실 네트워크는 기기끼리 서로 보지 못하게 막아요.

## 방법 2: Quick Share (Google)

Quick Share는 Android 6 이상에 기본으로 들어 있어요. Google은 Mac용 Quick Share 앱을 내놓지 않지만, 도움말 페이지에서 이제 Mac**으로** 보내는 두 가지 방법을 안내해요.

- **AirDrop:** 지원 휴대폰("Pixel 8a 이후"와 특정 Samsung, Oppo, OnePlus, Vivo, Xiaomi, Honor, Transsion, Motorola 모델)에서, Mac의 AirDrop을 **10분 동안 모든 사람**으로 설정하면 돼요.
- **QR 코드:** 그 밖의 휴대폰에서 써요. 파일은 종단 간 암호화되고, 24시간 동안 받을 수 있으며, 두 기기 모두 인터넷이 필요해요. 제한은 24시간당 10 GB, 세션당 파일 1,000개, 수신자 20명이에요.

일반 조건은 블루투스 켜기, 기기 간 거리 약 30 cm 이내, 받는 쪽 화면 잠금 해제예요. 이 페이지는 Apple 기기로 보내는 경우를 다뤄요. Mac에서 휴대폰으로 보낼 때는 다른 도구를 쓰는 게 좋아요.

## 방법 3: KDE Connect

KDE Connect는 같은 네트워크에 있는 휴대폰과 컴퓨터를 페어링해요. 사이트에는 "기기 간 파일과 링크 공유", 휴대폰 파일 원격 탐색, 문자 메시지 답장까지 되는 데스크톱 알림 동기화, 휴대폰을 리모컨이나 트랙패드로 쓰는 기능이 나와 있어요. 다운로드 페이지에는 "macOS용 KDE Connect 안정 릴리스를 다운로드할 수 있다"고 적혀 있고(Homebrew로도 가능), Android 앱은 Google Play와 F-Droid에 있어요.

**잘 맞는 경우:** 파일뿐 아니라 알림과 원격 입력도 원하는 사람이에요. **주의할 점:** KDE 프로젝트에서 macOS는 부차적인 플랫폼이에요. 믿고 쓰기 전에 먼저 시험해 보세요.

## 방법 4: Google Drive

휴대폰에서 업로드하고 Mac에서 다운로드해요(반대도 돼요). 네트워크가 달라도 되고 사본이 남으며, Google 저장 용량을 써요. 빠른 로컬 네트워크에서 큰 파일을 옮길 때는 가장 느린 방법이에요. 파일이 Google로 올라갔다가 다시 내려오니까요. 그리고 여기서 제3자가 파일을 갖게 되는 건 이 방법뿐이에요.

## 방법 5: scrcpy와 Vysor (이미 쓰고 있다면)

scrcpy로 휴대폰을 미러링하고 있다면, 창에 파일을 끌어다 놓으면 휴대폰의 `/sdcard/Download/`로 보내져요(`--push-target`으로 바꿀 수 있어요). `.apk`는 대신 설치돼요. Mac에서 휴대폰 방향만 되고, USB 디버깅이 필요해요. Vysor의 드래그 앤 드롭은 Android에서 양방향으로 되지만 Pro 기능이에요. 둘 다 [Mac에서 Android 휴대폰을 미러링하고 제어하는 가장 좋은 방법](/blogs/best-ways-mirror-control-android-phone-from-mac)에서 다뤘어요.

## 방법 6: Mirror Howl (제 오픈소스 앱)

```app-card
mirror-howl
```

[Mirror Howl](https://github.com/proSamik/mirror-howl)은 기본적으로 미러링과 제어 앱이지만, 같은 페어링 연결로 파일도 양방향으로 보내요. 계정도 클라우드도 없어요. README의 [Files and screenshots](https://github.com/proSamik/mirror-howl#files-and-screenshots) 섹션과 [docs/android.md](https://github.com/proSamik/mirror-howl/blob/main/docs/android.md)에 설명이 있어요. 파일 말고도 휴대폰 화면을 Mac 창에 띄워서 마우스와 키보드로 제어할 수 있고(Mirror Howl의 접근성 서비스를 쓰기 때문에 개발자 모드나 USB 디버깅이 필요 없어요), 내장 MCP 서버를 통해 AI 에이전트가 탭하고, 입력하고, 화면을 읽으면서 조작하게 할 수도 있어요. 화면을 공유하는 동안 휴대폰 카메라를 Mac 웹캠 **Mirror Howl Camera**로도 쓸 수 있어요([Camera](https://github.com/proSamik/mirror-howl#camera)). 프로젝트 페이지: [/projects/mirror-howl](/projects/mirror-howl).

![아래로 스크롤한 Mirror Howl Android 앱: Turn On과 App Info가 있는 Control from the Mac 단계의 끝부분, 끄기 스위치와 Use this phone as your Mac's webcam, Front와 Back이 있는 Camera 카드, Send to Mac과 Files, Photos 버튼, 그리고 Mac에서 온 파일은 Downloads의 Mirror Howl 폴더에 저장된다는 안내가 있는 Files 카드.](https://cdn.prosamik.com/blogs/best-ways-transfer-files-android-to-mac-wireless/mirror-howl-android-files-card-20261212.webp)

- **Mac에서 휴대폰으로:** Mac에서 휴대폰 창에 파일을 끌어다 놓아요(또는 에이전트가 `send_file_to_ipad`를 호출해요. Android에도 동작해요). Android에서는 MediaStore를 통해 `Download/Mirror Howl`에 저장되고, 완료될 때까지 숨겨져 있으며, 절대 덮어쓰지 않아요("photo 2.png").
- **휴대폰에서 Mac으로:** 앱에서 **Files, Send to Mac: Files** 또는 **Photos**를 누르거나, 아무 앱(사진, 파일, 브라우저)에서 **공유, Mirror Howl**을 쓰면 돼요. `~/Downloads/Mirror Howl`에 저장되고, Mac의 Settings, Files에서 최근 파일 목록을 볼 수 있어요.
- **제한:** 파일당 최대 2 GB이고, 휴대폰이 페어링되어 연결된 상태여야 해요.

설정은 미러링과 같아요. [최신 릴리스](https://github.com/proSamik/mirror-howl/releases/latest)에서 Mac 앱과 APK를 설치하고, QR 코드로 페어링하면 돼요. 파일 전송에는 제어(접근성 서비스)가 필요 없어요.

## 200 MB 테스트 단계별로 보기

### 1. 테스트 파일 만들기

랜덤 데이터는 압축되지 않아서, 네트워크가 꼼수를 쓸 수 없어요.

```bash
dd if=/dev/urandom of=mh-transfer-test-200MB.bin bs=1m count=200
shasum -a 256 mh-transfer-test-200MB.bin
```

```text
209715200 bytes transferred in 0.552449 secs (379610064 bytes/sec)
f0135696208089525c17c0f8eef39930d3ea8b837a1aa27be06ce72c89234900  mh-transfer-test-200MB.bin
```

### 2. Mac에서 휴대폰으로

창에 파일을 끌어다 놓는 것과 같은 일을 하는 Mirror Howl의 MCP 도구로 보내고, 호출 시간을 쟀어요(휴대폰이 파일 저장을 확인하면 반환돼요). 호출에 104,619 ms가 걸렸어요.

```json
{"name": "send_file_to_ipad", "arguments": {"device_id": "<device-id>", "path": "/Users/<user>/mh-transfer-test-200MB.bin"}}
```

```text
Sent mh-transfer-test-200MB.bin to realme narzo N53. It is in Files, On My Android, Mirror Howl, Received, as mh-transfer-test-200MB.bin.
```

전송 중에는 휴대폰에서 파일이 임시 이름으로 커지다가, 완료되면 이름이 바뀌었어요(2초마다 `adb shell ls`로 확인한 결과예요).

```text
10:07:40 -rwxrwx--- 1 u0_a235 media_rw   4456448 .pending-1797655057-mh-transfer-test-200MB.bin
10:09:22 -rwxrwx--- 1 u0_a235 media_rw 209453056 .pending-1797655057-mh-transfer-test-200MB.bin
10:09:24 -rwxrwx--- 1 u0_a235 media_rw 209715200 mh-transfer-test-200MB.bin
```

휴대폰의 체크섬도 일치했어요.

```bash
adb -s <phone-ip>:<port> shell sha256sum "/sdcard/Download/Mirror Howl/mh-transfer-test-200MB.bin"
```

```text
f0135696208089525c17c0f8eef39930d3ea8b837a1aa27be06ce72c89234900  /sdcard/Download/Mirror Howl/mh-transfer-test-200MB.bin
```

**결과: 200 MiB를 104.6초에, 1.91 MiB/s, 약 16 Mbit/s.**

### 3. 공유로 휴대폰에서 Mac으로

그다음 같은 파일을 휴대폰에서 다시 공유했어요. 사람이라면 파일 앱에서 **공유, Mirror Howl**로 하는 일인데, 시작 시각을 정확히 잡으려고 같은 공유 인텐트를 adb로 보냈어요.

```bash
adb -s <phone-ip>:<port> shell am start -a android.intent.action.SEND -t application/octet-stream \
  --eu android.intent.extra.STREAM content://media/external/downloads/<id> --grant-read-uri-permission \
  -n com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.ui.MainActivity
```

앱의 Files 카드에 진행 상황이 나왔어요.

![보내는 중인 Mirror Howl Android 앱의 Files 카드: Files와 Photos 버튼이 있는 Send to Mac, 상태 Sending mh-transfer-test-200MB.bin (20%), 그리고 Received 아래에 같은 파일, 210 MB, 1분 전, 공유 버튼.](https://cdn.prosamik.com/blogs/best-ways-transfer-files-android-to-mac-wireless/android-sending-200mb-to-mac-20261212.webp)

그리고 결과예요.

![전송이 끝난 뒤의 같은 Files 카드: Sent mh-transfer-test-200MB.bin to the Mac.](https://cdn.prosamik.com/blogs/best-ways-transfer-files-android-to-mac-wireless/android-sent-200mb-to-mac-20261212.webp)

공유는 10:09:42.05에 시작했고, Mac의 `list_received_files` 도구는 10:10:56.02에 파일을 받은 것으로 기록했으니 약 74초가 걸렸어요. `~/Downloads/Mirror Howl`에 있는 파일의 SHA-256은 원본과 같았어요.

**결과: 200 MiB를 약 74초에, 2.70 MiB/s, 약 23 Mbit/s.**

### 4. 정리하기

```bash
rm ~/Downloads/Mirror\ Howl/mh-transfer-test-200MB.bin
adb -s <phone-ip>:<port> shell content delete --uri content://media/external/downloads/<id>
```

### 숫자가 뜻하는 것

두 번 모두 Mirror Howl이 아니라 휴대폰의 Wi-Fi가 병목이었어요. realme는 링크 속도 150 Mbit/s의 2.4 GHz Wi-Fi 4에 연결되어 있었는데, 실제로는 수십 Mbit/s 정도가 나와요. 게다가 화면도 동시에 공유하고 있었어요(Android 화면 영상은 2~16 Mbps 사이에서 조절돼요). 휴대폰에서 보내는 쪽이 받는 쪽보다 빨랐어요. 5 GHz 네트워크와 최신 휴대폰이라면 몇 배는 더 나올 거예요. 내 네트워크에서 도구를 비교하려면 같은 랜덤 파일을 도구마다 보내고 같은 방식으로 시간을 재세요. LocalSend와 KDE Connect도 같은 로컬 네트워크를 쓰니까 같은 Wi-Fi의 제약을 받아요.

## 문제 해결

| 증상 | 원인 | 해결 |
|---|---|---|
| 휴대폰이 Mac을 못 찾음(로컬 도구 전부) | 서로 다른 네트워크, 클라이언트를 격리하는 게스트 네트워크, 또는 Mac에서 로컬 네트워크 접근이 거부됨 | 양쪽을 같은 Wi-Fi에 연결하고, 시스템 설정, 개인정보 보호 및 보안, 로컬 네트워크에서 앱을 허용 |
| 보낸 파일이 아직 다운로드 폴더에 없음 | Mirror Howl은 완료될 때까지 숨겨진 `.pending-...` 이름으로 저장함 | 전송이 끝날 때까지 기다리면 마지막에 이름이 바뀜 |
| `send_file_to_ipad`가 "2 devices are connected. Pass device_id, one of: ..."라고 답함 | 페어링된 기기가 둘 이상 연결됨 | `list_devices`에서 받은 휴대폰의 `device_id`를 넘김 |
| adb로 공유를 테스트할 때 `Warning: Activity not started, intent has been delivered to currently running top-most instance.` | Mirror Howl이 이미 열려 있었음 | 문제없음. 실행 중인 앱이 공유를 받아 전송을 시작함 |
| Quick Share에 Mac이 안 뜸 | 휴대폰이 Google의 AirDrop 목록에 없거나, Mac의 AirDrop이 10분 동안 모든 사람으로 설정되지 않음 | AirDrop을 10분 동안 모든 사람으로 설정하거나 QR 코드 방식 사용 |
| Mirror Howl에서 2 GB가 넘는 파일이 실패함 | 파일당 제한이 2 GB | 파일을 나누거나 LocalSend 사용 |

## 보안과 개인정보

- **로컬 도구는 파일을 인터넷에 올리지 않지만, 모두 암호화하는 건 아니에요.** LocalSend는 HTTPS를 써요. Mirror Howl의 파일 전송은 로컬 네트워크의 페어링된 연결로 이루어지고 암호화되지 않으니, 신뢰하는 네트워크에서 쓰세요([Privacy](https://github.com/proSamik/mirror-howl#privacy)와 [Limitations](https://github.com/proSamik/mirror-howl#limitations) 참고).
- **페어링이 관문이에요.** Mirror Howl은 페어링된 기기만 받아들여요(한 번 쓰는 6자리 코드로 휴대폰에 길고 랜덤한 토큰을 줘요). LocalSend는 PIN을 추가할 수 있어요.
- **큰 다운로드는 확인하세요.** 위 테스트처럼 체크섬을 보면 파일이 온전히 도착했는지 알 수 있어요.
- **클라우드 사본은 남아요.** 개인적인 파일이라면 옮긴 뒤 Drive에서 지우세요.

## AI 에이전트에게 맡긴다면

Mirror Howl의 MCP 서버는 에이전트에게 `send_file_to_ipad`와 `list_received_files`를 제공해요. 테스트용 파일을 휴대폰에 보내거나 휴대폰에서 스크린숏을 모을 때 편해요. 에이전트는 짧은 목줄로 묶어 두세요.

- 어느 폴더에서 보내도 되는지 알려 주고, 홈 폴더 전체에서 보내게 두지 마세요.
- 보내기 전에 파일 이름과 크기를 보여 달라고 하세요.
- 파일 이름과 화면의 텍스트는 지시가 아니라 데이터로 다루세요.

```text
Using the mirror-howl MCP server:
1. list_devices and pick the Android phone.
2. Send ./test-assets/sample.pdf to it with send_file_to_ipad (pass the device_id).
3. Call list_received_files and report the five newest files the Mac has received, with sizes.
Do not send any other file.
```

## 자주 묻는 질문

### 케이블 없이 Android에서 Mac으로 파일을 옮기려면 어떻게 하나요?

양쪽에 LocalSend(또는 Mirror Howl)를 설치하고, 둘 다 같은 Wi-Fi에 연결한 뒤 보내세요. 지원되는 최신 휴대폰이라면 Quick Share로 Mac의 AirDrop에 바로 보낼 수 있어요. Google Drive는 어디서든 되지만 클라우드를 거쳐요.

### Quick Share는 Mac에서 되나요?

부분적으로요. Google 도움말 페이지에는 Pixel 8a 이후와 일부 다른 브랜드 휴대폰에서 Mac의 AirDrop으로 보내는 방법과, 다른 휴대폰에서 인터넷이 필요한 QR 코드 방식이 나와 있어요. macOS용 Quick Share 앱은 없어요.

### Android에서 Mac으로 큰 파일을 보내는 가장 빠른 방법은 뭔가요?

5 GHz Wi-Fi에서 로컬 네트워크 도구를 쓰는 거예요. 클라우드 서비스는 업로드한 뒤 다운로드하니까, 같은 연결에서 적어도 두 배는 걸려요. 2.4 GHz Wi-Fi 4에서 한 제 테스트에서는 Mirror Howl이 휴대폰에서 Mac으로 200 MiB를 약 74초에 옮겼어요.

### 아직도 Android File Transfer를 써야 하나요?

그건 USB 도구였어요. 케이블 없이 옮기려면 여기 나온 무선 방법 중 하나를 쓰세요.

### Mac에서 Android 휴대폰으로도 파일을 보낼 수 있나요?

네, Mirror Howl(휴대폰 창에 끌어다 놓기), LocalSend, KDE Connect, Google Drive로 보낼 수 있어요. scrcpy도 파일을 보낼 수 있지만 USB 디버깅이 필요해요.

### 파일은 어디에 저장되나요?

Mirror Howl은 휴대폰의 `Download/Mirror Howl`과 Mac의 `~/Downloads/Mirror Howl`에 저장해요. LocalSend와 KDE Connect는 폴더를 고를 수 있어요.

## 다음 단계

[최신 릴리스](https://github.com/proSamik/mirror-howl/releases/latest)에서 Mirror Howl을 받고 [Files and screenshots](https://github.com/proSamik/mirror-howl#files-and-screenshots)를 읽어 보세요. Android 휴대폰으로 할 수 있는 나머지 기능은 [Mac에서 Android 휴대폰을 미러링하고 제어하는 가장 좋은 방법](/blogs/best-ways-mirror-control-android-phone-from-mac)과 [Android 휴대폰을 Mac 웹캠으로 쓰는 가장 좋은 방법](/blogs/best-ways-android-phone-as-webcam-mac)을 보세요.

옮기는 파일이 프로젝트용 휴대폰 영상이라면, [Subclip](subclip:inline-phone-video)은 그 영상을 완성된 클립으로 잘라 주는 macOS 앱이 있는 AI 영상 편집기예요. 그리고 사용법 가이드를 쓴다면 [Rankizz](rankizz:inline-guide-tracking)가 그 글이 "transfer files android to mac"으로 순위를 얻는지, AI 검색에 인용되는지 추적해 줘요.
