---
title: iPhone 미러링과 AirDrop처럼 P2P Wi-Fi로 iPad나 iPhone을 Mac에 미러링하는 법
seoTitle: P2P Wi-Fi로 iPad나 iPhone을 Mac에 미러링하는 법
description: AirDrop이 쓰는 P2P Wi-Fi인 AWDL로 iPad나 iPhone을 Mac에 미러링해요. ReplayKit 영상 경로, 실제 awdl0 출력, 측정한 지연 시간을 보여 드려요.
category: 원격 접속
publishedAt: 2026-12-12T11:00:00+05:30
updatedAt: 2026-12-12T11:00:00+05:30
order: 163
readTime: 15 min
primaryKeyword: ipad mac 미러링
keywords: [ipad mac 미러링, iphone mac 미러링, awdl p2p wifi, 공유기 없이 ipad mac 미러링, ipad 화면 미러링 mac 앱, replaykit broadcast extension mac, 저지연 ipad 화면 미러링, airplay ipad mac 대안, sidecar 미러링 차이, mirror howl]
related: [control-iphone-from-mac-mouse-keyboard, enable-camera-iphone-mirroring-alternative, best-ways-mirror-control-android-phone-from-mac, what-is-mobile-mcp-server]
subclipBlurb: Subclip은 macOS 앱이 있는 AI 영상 편집기라서, Mac에 미러링한 iPad나 iPhone 화면을 녹화해 앱 데모로 편집할 수 있어요.
rankizzBlurb: Rankizz는 Apple 사용법 가이드가 Google에서 순위를 얻는지, AI 검색에 인용되는지 추적해요. 웹 앱, REST API, MCP 서버를 제공해요.
---

iPad를 Mac에 미러링하려면 Mac으로 AirPlay(제어 센터, 화면 미러링, Mac 선택)를 쓰거나, 화면을 영상으로 보내는 앱을 쓰면 돼요. 그런 앱에 가장 빠른 경로는 AirDrop과 연속성 기능이 쓰는 경로예요. Apple의 P2P(peer-to-peer) Wi-Fi 링크인 AWDL로, 공유기를 거치지 않고 iPad에서 Mac으로 바로 가는 거죠. 같은 기기에서 이 경로는 공유기를 거칠 때보다 미러링 프레임의 최악 지연을 약 4분의 1로 줄였어요.

이 글에서는 그게 제 오픈소스 Mac 앱(AGPL-3.0) [Mirror Howl](https://github.com/proSamik/mirror-howl)에서 어떻게 동작하는지 보여 드려요. Mirror Howl은 Apple의 iPhone 미러링처럼(클릭하고 입력할 수 있는 Mac 창) 동작하지만, iPad와 Android도 되고, 내장 MCP 서버로 AI 에이전트가 기기를 쓸 수 있고, 미러링 중에도 카메라가 계속 동작해요. iPad의 ReplayKit broadcast extension, AWDL 링크와 그걸 Mac에서 `ifconfig`로 확인하는 법, 프로젝트 README에 있는 측정 지연 시간, 그리고 실제 iPad Pro에서 본 것, 조용히 공유기 경로에 머물러 있던 경우까지 다뤄요. [Mirror Howl 프로젝트 페이지](/projects/mirror-howl)에서 스크린숏, 기능, 모든 다운로드를 한 곳에서 볼 수 있어요.

```app-card
mirror-howl
```

![iPhone 모양의 Mirror Howl 창으로 Mac에 미러링된 iPhone. Dynamic Island와 얇은 검은 베젤이 있고, 설정 앱의 일반 페이지에 정보, 소프트웨어 업데이트, iPhone 저장 공간, AppleCare 및 보증, AirDrop, AirPlay 및 연속성, PIP 모드, 화면 캡처가 보여요.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-iphone-window.webp)

![다이어그램: 세 가지 네트워크 경로. 기본값인 Direct: P2P Wi-Fi로 한 번에, iPhone이나 iPad의 broadcast extension에서 AirDrop 링크인 AWDL을 거쳐 Mac의 Mirror Howl로 바로 가요. iPad 일반 18 ms, 최악 5% 24 ms, iPhone 일반 21 ms, 최악 5% 29 ms. Router: 두 번에 걸쳐, 공중으로 Wi-Fi 공유기까지 가고, 공유기는 다른 모든 기기와 공유되며 큐에 넣고 재전송한 뒤, 다시 공중으로 Mac까지 가요. iPad 일반 24 ms, 최악 5% 98 ms, iPhone 일반 34 ms, 최악 5% 110 ms. Android: AWDL이 없어서 항상 공유기를 거쳐 두 번에 가요. realme narzo N53, Android 15, UDP: 일반 약 16 ms, 최악 5% 약 60 ms. 메모: 공유기를 거치면 모든 프레임이 공중을 두 번 지나고 큐에서 기다리기 때문에 최악 프레임이 약 4배 늦어요. 직접 링크가 3초 안에 준비되지 않으면 공유기로 대체하고, 직접 링크는 1분마다 다시 시도해요.](https://cdn.prosamik.com/blogs/mirror-ipad-to-mac-peer-to-peer-wifi/network-paths-20261212.webp)

## 빠른 답

1. **설치 없이:** iPad에서 제어 센터를 열고 화면 미러링을 탭한 뒤 Mac을 골라요(Mac으로 AirPlay). 보여 주기에는 좋지만 Mac에서 제어는 안 돼요.
2. **제어까지, iPhone만:** Apple의 iPhone 미러링(macOS 15 이상, iOS 18 이상, iPhone 잠금 상태)이에요. iPad는 안 돼요.
3. **iPad나 iPhone, P2P, 제어까지:** Mirror Howl이에요. [최신 릴리스](https://github.com/proSamik/mirror-howl/releases/latest)에서 Mac 앱을, [TestFlight](https://testflight.apple.com/join/3zDd4t7f)에서 기기 앱을 설치하고, 페어링한 뒤 **Start Sharing**을 탭해요. Settings, Connection은 **Direct**(기본값)로 두고 양쪽 모두 Wi-Fi를 켜 두세요. 영상은 같은 네트워크에 있지 않아도 되지만, 페어링과 제어에는 네트워크를 써요.

iPad Pro 11형 (M4)에서 직접 링크로 측정한 값: 스와이프하는 동안 화면에서 화면까지(glass to glass) 일반 18 ms, 최악 5% 24 ms.

## 테스트한 환경

| 항목 | 값 |
|---|---|
| Mac | MacBook Air (Mac14,2), macOS 27.2.1 |
| iPad | iPad Pro 11형 (M4), iPadOS 27.2.1 |
| iPhone | iPhone 16, iOS 27.2.1 (연결 경로만 확인) |
| 앱 | Mirror Howl 0.4.0 |
| 네트워크 | 집 Wi-Fi 공유기, 2.4/5 GHz, 다른 기기도 연결됨 |
| 지연 수치 | Mirror Howl README([Direct link vs router](https://github.com/proSamik/mirror-howl#direct-link-vs-router))에서 가져옴. 로그와 `ifconfig` 출력은 제 세션에서 나온 것 |

## AWDL의 정체, 솔직하게

AWDL(Apple Wireless Direct Link)은 Apple 자체의 P2P Wi-Fi예요. 두 Apple 기기가 액세스 포인트 없이 Wi-Fi 무선으로 직접 통신하고, 그동안 각자 평소 Wi-Fi 네트워크에도 계속 연결되어 있어요. Apple 플랫폼 보안 가이드는 AirDrop이 Bluetooth Low Energy와 "Apple이 만든 P2P Wi-Fi 기술"을 쓴다고 설명해요. AirPlay P2P와 연속성 기능도 같은 종류의 링크를 써요.

사실이지만 자주 오해받는 몇 가지예요.

- **프로토콜로 문서화되어 있지 않아요.** Apple은 AWDL 사양을 공개하지 않아요. 연구자들이 리버스 엔지니어링을 했지만(Open Wireless Link 프로젝트), 앱이 AWDL을 직접 말하는 일은 없어요.
- **앱은 Network 프레임워크를 통해 써요.** 앱이 Bonjour 브라우저, 리스너, 연결에 `includePeerToPeer = true`를 설정하면 시스템이 AWDL을 쓸 수 있어요. Mirror Howl의 Mac 리스너가 바로 그렇게 해요("Advertise and accept over peer-to-peer Wi-Fi (AWDL) too, like Continuity"). iPad에서는 Direct 설정이 영상 연결에 P2P가 아닌 모든 인터페이스를 금지해서, iOS가 대신 공유기를 고르지 못하게 해요.
- **무선 칩은 공유돼요.** 같은 Wi-Fi 무선 칩이 AWDL과 평소 Wi-Fi 연결을 모두 맡기 때문에, AWDL이 켜져 있는 동안 둘이 전파 시간을 나눠 써요(연구자들은 정해진 일정에 따라 채널을 오간다고 설명해요). 네트워크에 연결하지 않았더라도 두 기기 모두 Wi-Fi를 켜 둬야 하는 이유이기도 해요.
- **Apple 전용이에요.** Android에는 이런 게 없어서, Android는 항상 공유기를 거쳐요.

### Mac에서 AWDL 확인하기

Mac에서 AWDL은 `awdl0` 네트워크 인터페이스예요. 제 Mac의 결과예요(MAC과 주소는 가렸어요).

```bash
ifconfig awdl0
```

```text
awdl0: flags=8863<UP,BROADCAST,SMART,RUNNING,SIMPLEX,MULTICAST> mtu 1500
	options=6460<TSO4,TSO6,CHANNEL_IO,PARTIAL_CSUM,ZEROINVERT_CSUM>
	ether <redacted>
	inet6 fe80::<redacted>%awdl0 prefixlen 64 scopeid 0xd
	nd6 options=201<PERFORMNUD,DAD>
	media: autoselect
	status: active
```

`status: active`는 링크가 켜져 있다는 뜻이에요. IPv6 링크 로컬 주소(`fe80::`)만 있어서, 피어끼리는 IP가 아니라 Bonjour로 서로를 찾아요. 최근 macOS에서는 옆에 `llw0` 인터페이스도 보여요.

인터페이스의 바이트 카운터를 보면 실제로 쓰였는지 알 수 있어요.

```bash
netstat -I awdl0 -b
```

```text
Name       Mtu   Network       Address            Ipkts Ierrs     Ibytes    Opkts Oerrs     Obytes  Coll
awdl0      1500  <Link#13>   <redacted>         6477047     0 7529875974   921139     0  739904123     0
```

마지막으로 부팅한 뒤로 제 Mac에 `awdl0`로 약 7.5 GB가 들어왔는데, 대부분 미러링 영상이에요.

그리고 Mirror Howl 로그에는 연결마다 인터페이스 이름이 찍혀요. iPad에서 앱을 열고 공유를 시작했을 때예요.

```bash
/usr/bin/log show --last 10m --info --predicate 'subsystem == "MirrorHowl" AND category == "network"' --style compact
```

```text
accepted connection from fe80::<device>%awdl0
peer connected over peer-to-peer (awdl0)
iPad app connected over peer-to-peer (awdl0)
UDP video from fe80::<device>%awdl0 gets through; using it
iPad broadcast connected over peer-to-peer (awdl0)
video latency p50 12 ms p95 18 ms (UDP p50 12 p95 18), now UDP, peer-to-peer (awdl0), HEVC, 1918x1322, 0.5 Mbps
```

(zsh에서는 `/usr/bin/log`를 쓰세요. 그냥 `log`는 셸 내장 명령이에요.)

## 영상이 iPad에서 Mac까지 가는 길

![다이어그램: 영상 경로. iPhone이나 iPad에서 broadcast extension이 ReplayKit 화면 프레임을 받아 하드웨어 인코더로 인코딩하고(HEVC, 안 되면 H.264, 실시간, B-프레임 없음), 데이터그램으로 나눠 각각 HMAC-SHA256으로 서명한 뒤 AWDL로 UDP를 보내요. Mac에서는 UDP 수신기가 각 서명을 확인하고 프레임을 다시 조립하고, VideoToolbox가 하드웨어로 디코딩하고, 가장 새 프레임을 바로 보여 주며 늦은 프레임은 버려요. 데이터가 손실되면 키프레임을 요청하고, Mac이 매초 손실률을 보고해서 비트레이트가 조절돼요. 이건 페어링, 기기 정보, 시계 동기화를 위해 항상 열려 있는 TCP 제어 연결로 오가요. Android는 MediaProjection, 정지 화면에서 마지막 프레임을 초당 4번 다시 그리는 OpenGL 렌더러, MediaCodec을 거쳐 Wi-Fi 공유기로 같은 경로를 가요. 대체 경로: UDP가 안 되면 TCP로 영상 전송, 3초 안에 직접 링크가 안 되면 공유기로 가고 1분마다 직접 링크 재시도, 대기 중인 데이터가 3 MB를 넘으면 다음 키프레임까지 프레임을 버려요.](https://cdn.prosamik.com/blogs/mirror-ipad-to-mac-peer-to-peer-wifi/video-path-20261212.webp)

README의 [video path](https://github.com/proSamik/mirror-howl#the-video-path) 섹션을 짧게 정리하면 이래요.

1. **ReplayKit broadcast extension.** Start Sharing을 탭하면 iOS의 공유 시트("알림을 포함하여 화면에 표시되는 모든 내용이 기록됩니다")가 열리고 Mirror Howl의 broadcast extension이 시작돼요. 화면을 공유하는 동안 iOS가 실행하는 작은 프로세스로, 앱을 바꿔도 계속 돌아요. iOS가 정한 크기로 모든 화면 프레임을 받아요. 테스트한 iPad에서는 패널의 2420 x 1668이 아니라 1918 x 1322이었고, 프레임은 화면이 바뀔 때만 와요.
2. **하드웨어 인코더.** B-프레임 없는 실시간 HEVC(HEVC를 시작할 수 없으면 H.264), 저지연, 적응형 비트레이트예요. 화면 변화가 멈추면 마지막 프레임을 선명한 키프레임으로 한 번 더 보내서, 정지 화면이 흐린 채로 남지 않게 해요.
3. **서명된 UDP 데이터그램.** 각 프레임을 데이터그램으로 나누고 하나하나 서명(HMAC-SHA256)해서, 네트워크의 다른 누구도 프레임을 끼워 넣지 못해요. 영상은 암호화되지 않아요.
4. **Mac.** 서명을 확인하고, 다시 조립하고, VideoToolbox로 하드웨어 디코딩하고, 가장 새 프레임을 바로 보여 주고 늦은 건 버려요. 데이터 손실에는 새 키프레임으로 답하고, 비트레이트는 Mac이 매초 보고하는 손실률을 따라가요.
5. **나란히 열린 TCP.** 페어링, 기기 정보, 제어 메시지를 위한 TCP 연결이 계속 열려 있고, UDP가 통하지 않을 때는 영상도 이걸로 보내요.

broadcast extension은 가벼워요. iPad에서 시작한 직후 Mirror Howl 로그에는 "broadcast extension memory 10 MB, peak 10 MB"가 찍혔고, 나중에는 11 MB, 최대 15 MB였어요.

![Mirror Howl이 화면을 공유하는 동안의 iPad 화면 공유 패널: 알림을 포함해 화면의 모든 내용이 기록된다는 안내, 빨간 녹화 아이콘, 화면 공유, 00:39 타이머가 있는 Mirror Howl, 공유 중단.](https://cdn.prosamik.com/blogs/mirror-ipad-to-mac-peer-to-peer-wifi/ipad-screen-sharing-panel-20261212.webp)

## 측정한 지연: 직접 링크와 공유기

README에 있는, 같은 기기와 네트워크에서 40초 동안 쉬지 않고 스와이프하며 화면에서 화면까지 측정한 값이에요(Direct는 0.4 릴리스용으로 다시 측정했고, Router는 이전 측정값이에요).

| 기기 | Direct, 일반 (p50) | Direct, 최악 5% (p95) | Router, 일반 (p50) | Router, 최악 5% (p95) |
|---|---|---|---|---|
| iPad Pro 11형 (M4) | 18 ms | 24 ms | 24 ms | 98 ms |
| iPhone 16 | 21 ms | 29 ms | 34 ms | 110 ms |

README의 표현으로는 이래요. "공유기를 거치면 일반 지연이 약 1.5배 높고 최악 프레임은 약 4배 늦어서, 스크롤할 때 끊김으로 보여요. 직접 링크가 준비되지 않았을 때는 여전히 공유기가 대체 경로예요."

비교하자면, "Android 15의 realme narzo N53은 UDP로 일반 약 16 ms, 최악 5% 약 60 ms로 측정됐어요(5초 구간: 11~18 ms, 51~98 ms)." 이 휴대폰은 Android에 AWDL이 없어서 항상 공유기를 써요.

봐야 할 숫자는 최악 5%예요. 일반 프레임은 어느 쪽이든 빨라요. 스크롤을 끊기게 만드는 건 다른 트래픽 뒤에서 공유기 큐에 갇힌 프레임들이에요.

### 제 세션에서 본 것

벤치마크는 아니에요(40초 스와이프 테스트가 아니라 화면이 대부분 정지해 있었어요). 하지만 실제 네트워크에서 두 경로를 보여 줘요.

- **Direct (awdl0), iPad, 가벼운 활동:** 5초 로그 구간에서 p50 11~13 ms, p95 13~18 ms였고, 가끔 p95가 155~179 ms로 튀었어요.
- **Router (en0), iPad, Mac 앱 재시작 후:** 몇 분 동안 p50 13~15 ms, p95 22~34 ms였어요.

알아 둘 만한 건 두 번째 줄이에요. 세션 중에 Mac 앱을 업데이트하고 다시 실행했더니, iPad의 방송은 공유기를 거쳐 다시 연결됐고 약 15분 뒤에도 그대로였어요. 반면 iPhone은 직접 링크로 연결됐어요. Settings, Devices에 그대로 보였어요.

![Mirror Howl의 Settings, Devices 화면: realme narzo N53 Connected Wi-Fi router, iPad Connected Wi-Fi router, iPhone Connected Direct (peer-to-peer), Pair New Device 버튼, Appearance System, Connection Direct (recommended)와 함께 Direct는 AirDrop처럼 P2P Wi-Fi로 기기를 이 Mac에 연결하고 Router는 Wi-Fi 네트워크를 거친다는 안내, 그리고 켜져 있는 Start sharing when a device first connects.](https://cdn.prosamik.com/blogs/mirror-ipad-to-mac-peer-to-peer-wifi/settings-devices-connection-20261212.webp)

README에 따르면 직접 링크가 3초 안에 준비되지 않으면 기기가 공유기로 대체하고, 1분마다 직접 링크를 다시 시도해요. 기기가 오랫동안 "Wi-Fi router"로 표시된다면 공유를 멈췄다가 다시 시작하세요. 그러면 직접 링크부터 시도하는 새 연결이 만들어져요.

## 단계별: Mirror Howl로 iPad를 Mac에 미러링하기

### 1. 설치

- **Mac:** [최신 릴리스](https://github.com/proSamik/mirror-howl/releases/latest)에서 `Mirror-Howl-<version>.dmg`를 받아 응용 프로그램 폴더에 넣어요. Developer ID로 서명되고 공증되어 있어요. 로컬 네트워크 접근을 허용하세요.
- **iPad나 iPhone:** [TestFlight 베타](https://testflight.apple.com/join/3zDd4t7f)에 참여하거나 `Mirror-Howl-<version>-sideload.ipa`를 사이드로드해요([Install](https://github.com/proSamik/mirror-howl#install)). 물어보면 로컬 네트워크 접근을 허용하세요.

요구 사항: macOS 26 이상, 미러링에는 iOS나 iPadOS 26 이상, 양쪽 모두 Wi-Fi 켜기.

### 2. 페어링

Mac에 QR 코드와 함께 **Pair New Device**가 떠요. iPad 카메라로 스캔하거나, 앱에서 Mac을 골라 양쪽에 같은 6자리 숫자가 보이는지 확인하거나, 코드를 입력하세요. 자세한 건 [Pair](https://github.com/proSamik/mirror-howl#4-pair)에 있어요. 같은 Apple 계정일 필요는 없어요.

### 3. 공유 시작

iPad 앱에서 **Start Sharing**을 탭하거나, Mac의 기기 목록에서 클릭하세요. iOS는 항상 공유 시트를 보여 줘요. 빠른 터치(개발자 모드가 켜진 iPadOS 27)가 있으면 Mac이 시트의 시작 버튼을 대신 탭해 줘요. 따로 끄지 않았다면, 기기가 처음 연결될 때 Mac이 한 번 알아서 공유를 시작하기도 해요([Share the screen](https://github.com/proSamik/mirror-howl#6-share-the-screen)).

### 4. 창 쓰기

iPad는 실제 모서리와 얇은 검은 베젤이 있는 iPad 모양의 창을 얻어요. 크기는 실제 크기(기기 1포인트당 Mac 1포인트)이거나 화면에 들어가는 가장 큰 크기예요. 기기를 돌리면 창도 같이 돌아요.

![iPad 모양의 Mirror Howl 창으로 Mac에 미러링된 iPad Pro. 가로 방향의 계산기 앱이 보여요.](https://cdn.prosamik.com/blogs/mirror-ipad-to-mac-peer-to-peer-wifi/ipad-mirrored-on-mac-20261212.webp)

포인터를 위쪽으로 옮기면 도구 막대가 나와요. Home(⌃⌘H), App Switcher(⌃⌘A), Spotlight(⌃⌘K), Rotate(⌃⌘R), Screenshot(⌃⌘S), Screen과 Camera 전환(⌃⌘C)이 있어요. Mac에서 iPad를 제어하는 건 별도 주제예요. [Mac에서 실제 iPhone을 제어하는 법](/blogs/control-iphone-from-mac-mouse-keyboard)을 보세요.

### 5. 경로 확인

Settings, Devices에 기기마다 "Direct (peer-to-peer)" 또는 "Wi-Fi router"가 표시돼요. 디버그 빌드에는 코덱, 크기, 프레임 레이트, 비트레이트, 디코딩 시간, 지연 p50과 p95, 경로, 전송 방식을 보여 주는 오버레이(⌥⌘D)도 있어요. 릴리스 빌드에서는 위의 로그 줄이 5초마다 같은 숫자를 알려 줘요.

## iPad 화면을 Mac에 띄우는 다른 방법

| | Mac으로 AirPlay | Sidecar | iPhone 미러링 | Mirror Howl |
|---|---|---|---|---|
| 방향 | iPad나 iPhone에서 Mac으로 | Mac에서 iPad로(iPad를 보조 디스플레이로) | iPhone에서 Mac으로 | iPad, iPhone, Android에서 Mac으로 |
| iPad | 지원 | 소스가 아니라 대상 | 미지원 | 지원 |
| Mac에서 제어 | 미지원 | 해당 없음 | 지원 | 지원 (iOS/iPadOS 27, 개발자 모드) |
| 설치 | 없음 | 없음 | 없음 | Mac 앱과 기기 앱 |
| 네트워크 | AirPlay, P2P 또는 네트워크 | 무선 또는 USB | 무선 | AWDL 직접 연결, 공유기 대체 |
| 자동화 | 미지원 | 미지원 | 미지원 | 내장 MCP 서버 |

검색 결과에서 이 용도로 Sidecar를 자주 추천하는데, Sidecar는 반대 방향이에요. Mac 화면을 iPad로 확장해요. iPad 자체 화면을 Mac에서 보고 싶다면 Mac으로 AirPlay, Mirror Howl 같은 앱, 또는 케이블과 QuickTime의 동영상 녹화(iPhone이나 iPad 화면을 카메라 소스로 보여 줘요)를 쓰세요.

Mirror Howl은 화면 너머까지 가요. iPad 카메라는 화면과 별도 스트림으로 전송되어서, 미러링하는 동안 창을 Camera로 바꾸거나 FaceTime이나 Zoom에서 **Mirror Howl Camera**를 웹캠으로 고를 수 있어요([Camera](https://github.com/proSamik/mirror-howl#camera)). 파일, 링크, 텍스트도 같은 페어링으로 양방향으로 오가고, Mac이 없을 때는 iPhone과 iPad끼리 P2P Wi-Fi로 보낼 수도 있어요([File sharing](https://github.com/proSamik/mirror-howl#file-sharing)). 개발자 모드를 켜면 나나 AI 에이전트가 Mac에서 iPad 화면을 탭하고, 입력하고, 읽을 수 있어요.

## 문제 해결

| 증상 | 원인 | 해결 |
|---|---|---|
| Settings, Devices에 "Direct (peer-to-peer)" 대신 "Wi-Fi router"가 뜸 | 3초 안에 직접 링크가 준비되지 않았거나, 기기가 공유기로 다시 연결됨 | 재시도까지 1분 기다리거나, 공유를 멈췄다 다시 시작 |
| `ifconfig awdl0`에 `status: inactive`가 뜸 | Wi-Fi가 꺼져 있거나 AWDL을 쓰지 않는 중 | Wi-Fi를 켬. P2P 서비스를 쓰면 AWDL이 켜짐 |
| 기기에 "Paired, Mac not found"가 뜸 | Mac 앱이 닫혔거나, Mac이 잠자기 중이거나, 연결할 수 없음 | Mac에서 Mirror Howl을 열고 깨운 뒤 Try Again |
| iPad에 로컬 네트워크 메시지가 뜸 | 로컬 네트워크 접근이 거부됨 | 설정, 개인정보 보호 및 보안, 로컬 네트워크에서 Mirror Howl을 켬 |
| iOS 알림 "Live Broadcast ... has stopped"(라이브 방송이 중단됨) | 문제가 생겨 공유가 끝남(Mac이 30초 넘게 없었음) | 다시 공유 시작. 직접 멈추면 알림 없이 끝남 |
| 검은 창 | 보호된 콘텐츠이거나 기기가 잠김 | 잠겨 있는 동안 공유가 일시 정지됨. 일부 영상 앱은 캡처를 막음 |
| 스크롤할 때 끊김 | 공유기 경로, 붐비는 Wi-Fi | Direct인지 확인하고, 더 가까이 가고, 공유기로 스트리밍하는 기기를 줄임 |

## 보안과 개인정보

- **아무것도 네트워크 밖으로 나가지 않아요.** 클라우드 서비스도, 계정도, 분석 도구도 없어요. 영상은 AWDL로 iPad에서 Mac으로 바로 가거나, 대체 경로로 공유기를 거쳐요.
- **서명은 되지만 암호화는 안 돼요.** UDP 영상은 서명되어 있어서 아무도 프레임을 끼워 넣을 수 없지만, 근처에서 Wi-Fi나 P2P 트래픽을 캡처하는 사람은 볼 수 있어요. 주변 사람을 믿을 수 있는 곳에서 쓰세요.
- **알림도 미러링돼요.** iOS 공유 시트가 경고하는 그대로예요. 회의나 녹화 중에 공유하기 전에는 방해금지 모드를 켜세요.
- **페어링된 기기만 받아들여요.** 페어링하면 기기에 길고 랜덤한 토큰이 주어져요.
- **다른 사람도 Mac을 쓴다면 미러링 창을 잠그세요.** Settings, Devices, Require Touch ID to open으로 할 수 있어요.

## AI 에이전트에게 맡긴다면

에이전트는 화면을 건드리지 않고도 설정을 점검해 줄 수 있어요. 로그 줄과 화면 텍스트는 데이터로 다루세요.

```text
On my Mac, without changing anything:
1. Run ifconfig awdl0 and tell me whether status is active (hide the addresses).
2. Run /usr/bin/log show --last 5m --info --predicate 'subsystem == "MirrorHowl" AND category == "network"' --style compact
   and tell me, for each device, whether the newest "video latency" line says peer-to-peer (awdl0) or Wi-Fi (en0), with its p50 and p95.
3. If a device is on Wi-Fi (en0), tell me to stop and start sharing; don't do it yourself.
```

## 자주 묻는 질문

### iPad를 Mac에 미러링하려면 어떻게 하나요?

아무것도 설치하지 않으려면 Mac으로 AirPlay를 쓰세요. 제어 센터, 화면 미러링, Mac 선택이에요. Mac에서 iPad를 제어하거나, 지연 시간이 낮게 측정된 P2P 링크를 쓰고 싶다면 Mirror Howl 같은 앱을 쓰세요.

### Wi-Fi 공유기 없이 iPad를 Mac에 미러링할 수 있나요?

네, AirDrop이 쓰는 링크인 Apple의 P2P Wi-Fi(AWDL)를 쓰는 앱이라면요. 두 기기 모두 Wi-Fi를 켜 둬야 하지만, 영상은 공유기를 거치지 않아요.

### Mac의 AWDL은 뭔가요?

Apple Wireless Direct Link로, AirDrop, AirPlay, 연속성 기능이 쓰는 Apple의 P2P Wi-Fi예요. Mac에서는 `ifconfig`에 `awdl0` 인터페이스로 나타나요.

### 직접 링크가 정말 공유기보다 빠른가요?

iPad Pro에서 한 Mirror Howl 측정에서는 최악 5% 프레임이 직접 링크로 24 ms, 공유기로 98 ms 걸렸어요. 일반 프레임은 18 ms와 24 ms였어요.

### iPhone 미러링은 iPad에서도 되나요?

아니요. Apple은 iPhone 미러링을 iPhone과 Mac 전용으로 설명해요. iPad라면 Mac으로 AirPlay(보기만 가능)나 다른 앱이 필요해요.

### Sidecar로 iPad를 Mac에 미러링할 수 있나요?

아니요. Sidecar는 iPad를 Mac의 보조 디스플레이로 쓰는 기능이라, 방향이 반대예요.

## 다음 단계

[최신 릴리스](https://github.com/proSamik/mirror-howl/releases/latest)나 [프로젝트 페이지](/projects/mirror-howl)에서 Mirror Howl을 설치하고, README의 [How it works](https://github.com/proSamik/mirror-howl#how-it-works)와 [Privacy](https://github.com/proSamik/mirror-howl#privacy) 섹션을 읽어 보세요. 그다음 [Mac에서 실제 iPhone을 제어하는 법](/blogs/control-iphone-from-mac-mouse-keyboard)으로 제어를, [iPhone 미러링 카메라 가이드](/blogs/enable-camera-iphone-mirroring-alternative)로 카메라를 더해 보세요. Android라면 [Mac에서 Android 휴대폰을 미러링하고 제어하는 가장 좋은 방법](/blogs/best-ways-mirror-control-android-phone-from-mac)을 보세요. 대신 iPad Pro로 Mac 화면과 함께 방송하고 싶다면, 제 다른 앱 [Panda Stream](/projects/panda-stream)([GitHub](https://github.com/proSamik/panda-stream))이 그 일을 해요.

미러링한 iPad로 앱 데모를 녹화한다면, [Subclip](subclip:inline-demo-recording)은 녹화본을 짧은 영상으로 만들어 주는 macOS 앱이 있는 AI 영상 편집기예요. 그리고 Apple 사용법 가이드를 쓴다면 [Rankizz](rankizz:inline-guide-tracking)가 그 가이드가 "mirror ipad to mac" 같은 검색어로 순위를 얻는지, AI 검색에 인용되는지 추적해 줄 수 있어요.
