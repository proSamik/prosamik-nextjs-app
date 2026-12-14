---
title: UTM MCP 서버로 Windows 앱 테스트를 자동화하는 방법
seoTitle: UTM MCP 서버로 Windows 테스트 자동화하는 방법
description: UTM을 에이전트용 Windows MCP 서버 테스트 환경으로 만드는 방법이에요. 네트워크 모드 선택, IP 확인, 스냅샷으로 초기화, Mac에서 UTM 제어까지 정리했어요.
category: VM 테스트 자동화
publishedAt: 2026-11-18T01:33:11+05:30
updatedAt: 2026-12-12T15:24:56+05:30
order: 1
readTime: 10 min
primaryKeyword: utm mcp 서버
keywords: [utm mcp 서버, utm windows 테스트 자동화, utmctl, utm 스냅샷, utm 공유 네트워크, windows 11 arm utm]
related: [windows-mcp-server-for-mac-utm-vm, virtual-machine-mcp-server-windows-test-automation, utm-mcp-server-linux-test-automation, utm-mcp-server-macos-test-automation]
subclipBlurb: Subclip은 MCP 서버를 연결할 수 있는 AI 영상 편집기예요. UTM 테스트 실행 과정을 스크린샷 더미 대신 짧은 클립으로 보여 주고 싶을 때 유용해요.
rankizzBlurb: Rankizz는 웹 앱, REST API, MCP 서버로 내가 쓴 가이드의 검색 순위와 AI 검색 인용 여부를 추적해 줘요.
---

이 글에서는 UTM의 Windows VM을 에이전트용 테스트 환경으로 만드는 방법을 알려 드려요. 적절한 네트워크 모드를 고르고, 게스트 IP를 안정적으로 찾고, 실행할 때마다 VM을 깨끗한 상태로 되돌리고, Mac 명령줄에서 UTM 자체를 제어하는 과정이에요. VM 안에서 Windows MCP 서버가 이미 돌아가고 있다고 가정해요. 아직이라면 먼저 [설치 가이드](/blogs/windows-mcp-server-for-mac-utm-vm)를 따라 하세요. 여기서는 서버가 아니라 UTM만 다뤄요.

Windows 11 ARM 게스트, 공유 네트워크, MCP 서버 부분은 제가 직접 실행해 봤어요. 아래의 `utmctl`과 AppleScript 부분은 UTM 문서를 바탕으로 썼고, 그 명령을 그대로 실행해 보지는 않았어요. 중요한 곳에서는 따로 밝혀 둘게요.

![다이어그램: Windows 테스트를 돌리기 전마다 6단계 루프를 실행해요. utmctl로 VM을 멈추고, clean-with-mcp 스냅샷을 복원한 뒤 다시 시작해요. 그다음 utmctl ip-address나 arp -a로 게스트 IP를 찾고, curl로 포트 8000을 400이 나올 때까지 확인한 뒤 에이전트가 테스트 프롬프트를 실행해요. 스냅샷은 Windows에 로그인되어 있고 MCP 서버가 돌고 앱은 건드리지 않은 상태에서 한 번만 찍어요.](https://cdn.prosamik.com/blogs/utm-mcp-server-windows-test-automation/utm-windows-snapshot-test-loop-diagram-20261214.webp)

## 바로 결론부터

1. 다른 이유가 없다면 공유 네트워크(Shared Network)를 쓰세요. Mac에서 `192.168.x.x` 같은 주소로 게스트에 접속해요.
2. 로그인된 깨끗한 VM에서 Windows MCP 서버를 실행한 채로 스냅샷을 찍어요.
3. 테스트를 돌리기 전에 그 스냅샷을 복원하고, VM을 시작하고, IP를 찾은 뒤 `curl http://<ip>:8000/mcp`가 `400 Bad Request: Missing session ID`를 반환하는지 확인해요.
4. 에이전트가 `http://<ip>:8000/mcp`를 바라보게 하고 테스트 프롬프트를 실행해요.
5. Apple Silicon에서는 Windows 11 ARM을 쓰세요. x86 Windows를 에뮬레이션하면 훨씬 느려요.
6. UTM이 Mac 로그인 때 시작되고 Windows도 자동 로그인되게 해 두면 손대지 않아도 VM이 준비돼요.

## 테스트 환경

| 항목 | 값 |
|---|---|
| 호스트 | MacBook(macOS), Apple Silicon |
| 하이퍼바이저 | UTM, 공유 네트워크 |
| 게스트 | Windows 11 ARM64, 공유 네트워크(`192.168.x.x` 주소) |
| MCP 서버 | windows-mcp 0.8.9, 포트 8000의 streamable HTTP |

## UTM 네트워크 모드 고르기

기본값으로는 공유 네트워크가 가장 좋아요. Mac과 게스트가 서로 바로 닿거든요. UTM 문서에는 네 가지 모드가 나와 있어요.

| 모드 | 동작 | 이럴 때 써요 |
|---|---|---|
| Shared Network | 호스트가 트래픽을 라우팅하고, 게스트와 호스트가 설정 없이 서로 접근해요. UTM이 새 VM에 권장하는 모드예요. | Mac에 에이전트, VM에 서버가 있는 구성이에요. 저는 이걸 썼어요. |
| Host Only | Shared와 비슷하지만 게스트가 인터넷에 접속할 수 없어요. | 가장 엄격하게 격리하고 싶고 앱에 인터넷이 필요 없을 때예요. |
| Bridged | 선택한 인터페이스와 레이어 2로 브리지해서 게스트가 LAN 주소를 받아요. | 다른 기기에서 VM에 접속해야 할 때예요. 문서에는 Wi-Fi에서 추가 작업이 필요하다고 적혀 있어요. |
| Emulated VLAN | VM마다 사용자 공간의 사설 네트워크를 쓰고, 트래픽이 UTM 프로세스에서 나오는 것처럼 보여요. | Mac에서 들어오는 접속이 필요 없을 때예요. 이 용도에는 맞지 않아요. |

인증이 없는 MCP 서버라면 Shared나 Host Only가 포트를 LAN에 노출하지 않아요. Bridged는 LAN에 노출돼요. Host Only에는 한 가지 단점이 있어요. Windows에서 앱이나 업데이트를 내려받을 수 없어요. 문서에 따르면 Host Only는 별도 호스트 네트워크에 DHCP가 없어서 IP를 직접 설정해야 할 수도 있어요. Host Only는 써 보지 않았어요.

## VM 창을 열지 않고 게스트 IP 찾기

IP는 부팅할 때마다 바뀔 수 있으니 실행할 때마다 찾으세요. Windows 안에서는 `ipconfig`로 보여요. Mac에서는 UTM 문서에 따르면 `utmctl ip-address`가 VM의 주소를 나열해 줘요.

```bash
/Applications/UTM.app/Contents/MacOS/utmctl list
/Applications/UTM.app/Contents/MacOS/utmctl ip-address "Windows 11"
```

이 명령은 실행해 보지 않았어요. 문서에 따르면 `exec`에는 게스트 에이전트가 필요하고, Windows 가이드에는 SPICE 게스트 도구에 네트워크 드라이버가 들어 있다고 나와 있으니 게스트 도구를 먼저 설치하세요. 환경에 따라 `ip-address`가 아무것도 반환하지 않으면, Mac에서 `arp -a`를 실행해 `192.168.x.x` 항목을 찾거나 VM에 고정 주소를 주세요.

그다음 에이전트를 시작하기 전에 서버가 떠 있는지 확인해요. 이건 있으면 좋은 정도가 아니라 꼭 거쳐야 하는 관문이에요. 서버에 닿지 못하는 테스트는 앱에 대해 아무것도 알려 주지 않으니까요.

```bash
IP=<vm-ip>
curl -s -o /dev/null -w "%{http_code}\n" http://$IP:8000/mcp
```

제 환경에서는 그냥 GET을 보내면 `400`이 돌아왔어요. 여기서 `400`은 접속된다는 뜻이에요. 다른 값이 나오거나 타임아웃이 나면 멈추고 환경부터 고치세요.

## 스냅샷으로 테스트 상태 초기화하기

스냅샷은 매번 같은 Windows에서 시작하게 해 주는 방법이에요. Windows에 로그인하고, MCP 서버가 실행 중이고, 앱이 설치돼 있지만 손대지 않은 상태에서 한 번만 찍으세요. UTM은 VM 메뉴에서 스냅샷을 찍을 수 있어요. 문서에는 `utmctl`의 `snapshot` 명령도 나와 있어요. `create`, `list`, `restore`, `overwrite`, `rename`, `delete`, `scan`이 있고, "Ubuntu"라는 VM으로 든 예시는 이래요.

```bash
utmctl snapshot create "Ubuntu" --name "Before update"
utmctl snapshot list "Ubuntu" --json
utmctl snapshot restore "Ubuntu" --snapshot "Before update"
```

VM 이름은 본인 것으로 바꾸세요. Windows에서는 이 명령을 실행해 보지 않았고, snapshot 하위 명령은 UTM 버전에 따라 달라서 먼저 `utmctl help snapshot`을 실행해 보세요. 문서에 따르면 `delete`에는 확인 프롬프트가 없어요.

실행마다 도는 루프는 이런 모양이에요.

```bash
UTMCTL=/Applications/UTM.app/Contents/MacOS/utmctl
$UTMCTL stop "Windows 11"
$UTMCTL snapshot restore "Windows 11" --snapshot "clean-with-mcp"
$UTMCTL start "Windows 11"
# wait for Windows to boot and the MCP server to answer
until [ "$(curl -s -o /dev/null -w '%{http_code}' http://$IP:8000/mcp)" = "400" ]; do sleep 5; done
```

VM이 실행 중일 때 찍은 스냅샷을 복원하면 실행 중이던 상태가 돌아올 수 있고, 그러면 서버는 이미 떠 있어요. 이어서 실행될지 콜드 부팅될지는 스냅샷을 찍은 방식에 달려 있으니 한 번 테스트해 보세요. 설치 가이드에서 만든 예약 작업은 로그인할 때 시작되기 때문에, 콜드 부팅은 Windows가 알아서 로그인할 때만 동작해요.

## 호스트에서 UTM 제어하기

문서에 따르면 `utmctl`은 UTM의 AppleScript 인터페이스를 감싼 명령줄 래퍼예요. 제가 문서에서 확인한 명령은 `list`, `status`, `start`(`--disposable`을 붙이면 변경 사항 폐기), `suspend`, `stop`, `ip-address`, `exec`, `snapshot`이에요. VM은 이름이나 UUID로 지정해요. 문서에는 모든 기능을 자동화로 쓸 수 있는 건 아니라는 말도 있어요.

`start --disposable`은 알아 둘 만해요. 변경 사항을 저장하지 않고 VM을 실행해서, 깨끗한 상태를 얻는 또 다른 방법이에요. Windows에서는 테스트해 보지 않았어요.

## Apple Silicon에서 ARM64와 x86 중 고르기

ARM64 Windows 11 이미지를 쓰세요. UTM의 Windows 가이드에는 arm64는 Apple Silicon용, amd64는 Intel용이라고 나와 있어요. Apple Silicon에서 x86을 에뮬레이션해도 동작은 하지만, 가이드에 따르면 기본값이 코어 1개예요. 에뮬레이션된 여러 코어가 실제 코어 하나 위에서 돌기 때문에 억지로 늘리면 이상하게 죽을 수 있어요. 이 글의 모든 내용과 서버 설치는 ARM64에서 했어요.

한계는 앱이에요. 네이티브 ARM64 빌드가 가장 잘 돌아요. Windows 11 ARM은 자체 에뮬레이션으로 많은 x86 앱을 실행할 수 있지만 어떤 앱이 되는지는 테스트하지 못했으니, 내 앱은 일찍 확인해 보세요. x86 전용 드라이버가 필요하다면 ARM VM은 맞지 않는 환경이에요.

## 로그인하면 바로 테스트할 수 있게 만들기

저절로 시작돼야 하는 건 두 가지예요. VM과 그 안의 서버예요.

- Windows 안에서는 설치 가이드의 `windows-mcp-server` 예약 작업이 로그인할 때 서버를 시작해요. 그러려면 Windows가 자동으로 로그인돼야 해요. 자동 로그인은 설정해 보지 않았어요. Windows 설정이고 자격 증명이 저장되니, 일회용 계정을 쓰세요.
- Mac에서는 UTM을 로그인 항목에 추가하고, 런치 에이전트나 로그인 스크립트에서 `utmctl start "Windows 11"`로 VM을 시작해요. 이건 만들어 보지 않았어요. 위의 명령으로 어렵지 않게 할 수 있지만 꼭 테스트하세요.

들고 다니는 노트북에는 이렇게 설정하지 마세요. VM이 하루 종일 메모리를 차지해요.

## 문제 해결

| 증상 | 원인 | 해결 |
|---|---|---|
| 복원 후 게스트 IP로 `curl`이 멈춰요 | 게스트가 아직 부팅 중이거나 서버 작업이 시작되지 않았어요 | 타임아웃을 건 `until` 루프로 폴링하세요. |
| VM은 떠 있는데 `curl`이 멈춰요 | 포트 8000이 막혀 있어요 | 설치 가이드의 인바운드 방화벽 규칙을 추가하세요. |
| 오늘은 게스트 IP가 달라요 | DHCP 임대가 바뀌었어요 | 실행할 때마다 찾으세요(`ipconfig`, `utmctl ip-address`). |
| `utmctl ip-address`나 `exec`가 아무것도 반환하지 않아요 | 게스트 에이전트나 SPICE 도구가 없어요 | Windows에 SPICE 게스트 도구를 설치하세요. |
| 서버를 처음 실행할 때 `Microsoft Visual C++ 14.0 or greater is required`가 나와요 | 빌드된 ARM64 패키지가 없어요 | `--python 3.12 --no-build-package cryptography`를 쓰세요. 설치 가이드를 보세요. |
| LAN의 다른 기기에서 포트 8000에 접속돼요 | Bridged 모드예요 | Shared나 Host Only로 바꾸세요. |

## 보안

공유 네트워크에서는 인증 없는 MCP 포트에 내 Mac과 게스트만 접근할 수 있어요. 이게 공유 네트워크를 쓰는 가장 큰 이유예요. Bridged 모드는 포트를 LAN 전체에 노출하고, `--allow-insecure-remote`로 시작한 서버에는 인증이 없어요. 뭔가를 설치하거나 바꾼 테스트를 돌린 뒤에는 항상 스냅샷을 복원하세요. Windows 사용자는 일회용 계정을 쓰고, 비밀 정보는 VM에 두지 마세요. 포트 8000은 절대 포트 포워딩하지 마세요. 멈출 때는 Windows 안에서 `Stop-ScheduledTask -TaskName "windows-mcp-server"`를 실행하거나 Mac에서 `utmctl stop`을 쓰세요.

## 에이전트로 테스트하기

초기화 루프를 돌린 뒤, 서버를 `windows-vm`으로 연결한 상태에서 이 프롬프트를 실행하세요.

```text
You are testing a Windows app on a clean VM through the windows-vm MCP server.
1. Take a screenshot and confirm the desktop is visible and no other apps are open.
2. Launch Notepad, type "utm test run", take a screenshot, and close it without saving.
3. Output a table: step, expected result, actual result, PASS or FAIL.
Do not use the PowerShell or Registry tools. If any step fails, stop and report the error text.
```

실패한 장면을 누군가에게 보여 주려면 스크린샷 열 장보다 짧은 화면 녹화가 나아요. [Subclip](subclip:inline-test-recording)은 AI 영상 편집기 안에서 MCP 서버를 연결할 수 있어서, 녹화를 실패한 단계까지 빠르게 잘라 낼 수 있어요.

## 자주 묻는 질문

### UTM에도 MCP 서버가 있나요?

제가 찾아본 바로는 없어요. 이 구성에서는 MCP 서버가 Windows 안에서 돌아가고, UTM은 `utmctl`이나 AppleScript로 제어하는 VM 호스트예요. 여기서 말하는 "UTM MCP 서버"는 UTM VM에서 돌아가는 Windows MCP 서버를 가리켜요.

### MCP에는 UTM 네트워크 모드를 어떤 걸 써야 하나요?

공유 네트워크예요. Mac과 게스트가 설정 없이 서로 접근하고, 포트도 LAN에 노출되지 않아요. 다른 기기가 VM에 접속해야 할 때만 Bridged를 쓰세요.

### 테스트 실행 사이에 VM을 초기화할 수 있나요?

네, 스냅샷으로 할 수 있어요. VM이 깨끗하고 서버가 실행 중일 때 하나 찍어 두고, 실행하기 전에 복원하세요. UTM 문서에 `utmctl snapshot restore`가 나와 있지만 Windows에서는 실행해 보지 않았어요.

### Apple Silicon에서는 Windows 11 ARM과 x86 중 어느 쪽이 좋나요?

ARM64예요. UTM 자체 가이드에도 arm64는 Apple Silicon용이라고 나와 있고, x86 에뮬레이션은 기본값이 코어 1개예요. 제 설치와 테스트도 ARM64로 했어요.

### UTM이 VM을 자동으로 시작할 수 있나요?

설정해 보지 않았어요. 문서에 `utmctl start`가 나와 있으니 이걸 실행하는 로그인 스크립트나 런치 에이전트가 가장 가능성 높은 방법이에요. 서버의 로그인 작업이 돌려면 Windows도 자동 로그인돼야 해요.

## 이 시리즈에 대해

저는 Mac에서 개발하지만, 제가 내놓는 앱은 Windows와 Linux에서도 돌아가야 해요. 손으로 테스트하려면 VM을 켜고, 같은 흐름을 다시 클릭하고, 모든 단계를 기억하고 있기를 바라는 수밖에 없었어요. UTM 가상 머신 안에서 MCP 서버를 돌리면 Mac의 AI 에이전트에게 화면, 마우스, 키보드를 줄 수 있어요. 그러면 에이전트가 앱을 실행하고, 테스트 스크립트를 따라가고, 본 것을 보고할 수 있죠. 이 시리즈는 제가 이걸 어떻게 구축했는지를 정확한 명령어와 실제로 겪은 오류까지 담아 정리한 거예요.

제 테스트에서 비어 있던 부분이 Windows라서 거기서 시작했고, 처음부터 끝까지 잘 돌아가요. 제 Mac의 Windows 11 VM이 로그인할 때 MCP 서버를 시작하고, Mac은 로컬 네트워크로 거기에 접속해요. 명령어 하나로 끝나진 않았어요. 기본 Python이 Windows ARM에서 패키지를 소스에서 빌드하려다 실패했고, 이어서 두 번째 패키지가 C++ 링커가 없어서 실패했어요. Python 3.12로 고정하니 해결됐지만, 거기까지 한 시간쯤 빌드 실패를 반복했어요. OpenSSH Server 설치가 끝나지 않았을 때는 명령어 탓을 했는데, 먼저 Windows가 Windows Update에 접속할 수 있는지 확인했어야 했어요.

이 가이드들은 두 가지 교훈에서 나왔어요. 서버를 로그인 시 시작되는 예약 작업으로 돌려야 데모가 믿을 수 있는 도구가 돼요. 그리고 데스크톱을 제어하는 에이전트는 들리는 만큼 강력해요. 서버에 인증이 없으니 VM은 공유 네트워크에 두고, 매번 실행 전에 스냅샷을 찍고, 일회용 계정을 쓰고, 포트는 절대 포워딩하지 마세요. Linux와 macOS 가이드는 공식 문서를 바탕으로 조사한 것이고, 그 환경은 아직 직접 돌려 보지 않았어요.

시리즈는 이 순서로 읽어 보세요.

1. Windows: 바로 이 글이에요. 먼저 [Windows MCP 서버 설치](/blogs/windows-mcp-server-for-mac-utm-vm)를 끝내세요.
2. Linux: [UTM의 Linux](/blogs/utm-mcp-server-linux-test-automation)와 [Linux MCP 서버 설정](/blogs/linux-mcp-server-ubuntu-desktop-control).
3. macOS: [UTM의 macOS](/blogs/utm-mcp-server-macos-test-automation)와 [macOS MCP 서버 설정](/blogs/macos-mcp-server-computer-use).

## 다음 단계

하이퍼바이저를 여러 개 쓰거나 이걸 CI에 넣고 싶다면 [Windows 테스트 자동화용 가상 머신 MCP 서버 구축 방법](/blogs/virtual-machine-mcp-server-windows-test-automation)을 읽어 보세요. 이 환경의 Linux 버전과 macOS 버전은 [UTM의 Linux](/blogs/utm-mcp-server-linux-test-automation)와 [UTM의 macOS](/blogs/utm-mcp-server-macos-test-automation)예요. Windows 설치 방법은 [핵심 가이드](/blogs/windows-mcp-server-for-mac-utm-vm)에 있어요.
