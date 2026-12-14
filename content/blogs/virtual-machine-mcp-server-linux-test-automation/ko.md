---
title: 가상 머신 MCP 서버로 Linux 테스트 자동화 설정하는 방법
seoTitle: 가상 머신 MCP 서버로 Linux GUI 테스트 자동화하기
description: 하이퍼바이저나 전용 Ubuntu 머신을 고르고 데스크톱을 붙인 뒤, 에이전트가 돌리는 Linux GUI 테스트를 설계해요. 증거 수집, 골든 이미지, 불안정한 테스트 대처법까지 다뤄요.
category: VM 테스트 자동화
publishedAt: 2026-11-18T01:32:22+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 9
readTime: 12 min
primaryKeyword: 가상 머신 mcp 서버
keywords: [vm mcp 서버, linux 테스트 자동화 에이전트, xvfb mcp, 헤드리스 ubuntu 데스크톱, 골든 이미지 vm 테스트, 전용 ubuntu 머신 mcp]
related: [utm-mcp-server-linux-test-automation, linux-mcp-server-ubuntu-desktop-control, virtual-machine-mcp-server-windows-test-automation, virtual-machine-mcp-server-macos-test-automation]
subclipBlurb: Subclip은 MCP 서버를 연결할 수 있는 AI 영상 편집기예요. 테스트 실행 녹화를 짧은 클립으로 만들어 실패한 CI 기록에 붙일 수 있어요.
rankizzBlurb: Rankizz는 웹 앱, REST API, MCP로 키워드를 조사하고 순위와 AI 검색 인용을 추적해요. 테스트 자동화 가이드가 검색에 잘 잡히는지 확인할 수 있어요.
---

이 글에서는 데스크톱 제어용 MCP 서버를 통해 AI 에이전트가 테스트할 수 있는 Linux 머신(가상이든 물리든)을 만드는 방법과, 몇 번을 돌려도 같은 결과가 나오는 테스트를 설계하는 방법을 알려 드려요. 특정 하이퍼바이저에 매이지 않는 내용이에요. UTM 기준 절차는 [UTM 가이드](/blogs/utm-mcp-server-linux-test-automation)를, 서버 설치 자체는 [Linux MCP 서버 가이드](/blogs/linux-mcp-server-ubuntu-desktop-control)를 읽어 보세요.

이 글은 자료를 조사해서 정리한 가이드이고, 2026-11-17에 업스트림 문서와 대조해서 확인했어요. Linux 구성은 아직 직접 돌려 보지 못했어요. 직접 돌려 본 건 Windows 쪽이에요. UTM의 Windows 11 ARM64 게스트를 Shared Network(`192.168.x.x` 주소)에 연결하고, `windows-mcp`를 8000번 포트에서 띄웠어요. 아래 구조는 그것과 같아요.

![다이어그램: 대상이 VM이든 전용 Ubuntu 머신이든 클라우드 인스턴스든, 먼저 $DISPLAY가 설정되어 있는지 확인해요. 있으면 기존 X11 세션을 써요. 없으면 XFCE와 xrdp를 설치하거나, 실험 삼아 Xvfb에 윈도 매니저와 dbus-run-session을 붙여요. computer-use-linux는 그 세션 안에서 토큰과 함께 127.0.0.1:5200으로 돌고, Mac의 에이전트는 SSH 터널로 접속해요.](https://cdn.prosamik.com/blogs/virtual-machine-mcp-server-linux-test-automation/linux-mcp-target-desktop-choice-diagram-20261214.webp)

## 빠른 답

1. 대상을 고릅니다. Mac 위의 VM이나 전용 Ubuntu 머신이에요.
2. X11 데스크톱 세션이 있는지 확인해요. 헤드리스 머신이면 XFCE와 xrdp를 추가하거나 가상 디스플레이를 써요.
3. 데스크톱 제어용 MCP 서버(`computer-use-linux`)를 설치하고, 루프백에만 바인딩하고 토큰을 걸어요.
4. Mac에서 SSH 터널로 접속해요.
5. 깨끗한 상태를 스냅샷이나 이미지로 남기고, 에이전트 테스트를 돌리고, 스크린샷을 모은 다음 복원해요.

## 구성 요소가 맞물리는 방식

에이전트는 Mac에 그대로 둬요. MCP 서버는 Linux 머신 안에서, 제어할 그래픽 세션 안에서 돌려요. 에이전트는 HTTP로 서버와 통신하는데, 보통은 터널을 거쳐요.

```text
Mac (agent, MCP client)
   |  SSH tunnel, 127.0.0.1:5200
Linux target (VM or dedicated box)
   |  computer-use-linux mcp --listen 127.0.0.1:5200
X11 desktop session + your app
```

이 구조는 대상이 뭔지 따지지 않아요. 그래서 VM, 남는 데스크톱, 클라우드 인스턴스까지 하나의 구성으로 다 되는 거예요.

## 대상 고르기

초기화 방식을 정하는 건 에이전트가 아니라 대상이에요. 각 선택지의 스냅샷과 네트워크 기능은 가능한 한 공식 문서로 확인했어요. 아래의 Parallels, VMware Fusion, VirtualBox 내용은 일반적인 지식이고 직접 테스트하지는 않았어요.

| 대상 | 초기화 | Mac과의 네트워크 | 참고 |
|---|---|---|---|
| UTM(무료) | `utmctl snapshot`, 복제 | Shared Network, `192.168.x.x` | [UTM 가이드](/blogs/utm-mcp-server-linux-test-automation)에 정리했어요 |
| Parallels, VMware Fusion | 기본 스냅샷 | NAT 또는 호스트 전용 | 유료예요. 쓰는 버전이 ARM64 Ubuntu를 지원하는지 확인하세요 |
| VirtualBox | 스냅샷 | NAT, 호스트 전용 | ARM64 Mac 호스트 지원은 비교적 최근이라 확인이 필요해요 |
| 전용 Ubuntu 머신 | 디스크 이미지나 재설치 | 같은 LAN, 일반 SSH | 실제 하드웨어와 실제 커널을 써요. 스냅샷은 없어요 |
| 클라우드 Ubuntu 인스턴스 | 이미지나 스냅샷 | 공인 IP라서 SSH 터널만 사용 | MCP 포트는 절대 열지 마세요 |

저는 Mac 말고도 Linux 커널이 돌아가는 전용 Ubuntu 머신이 있어요. 실제 하드웨어 테스트에는 잘 맞지만 초기화 비용이 더 크니까, 망가뜨리는 테스트에는 VM이 나아요.

## 1단계: 머신에 데스크톱 붙이기

데스크톱 제어용 서버에는 실행 중인 그래픽 세션이 필요해요. 먼저 확인해 보세요.

```bash
echo $XDG_CURRENT_DESKTOP
echo $DISPLAY
```

둘 다 비어 있다면 헤드리스 서버예요. 이럴 땐 방법이 두 가지 있어요.

**방법 A: XFCE와 xrdp.** 진짜 데스크톱이 생기고, RDP로 화면을 볼 수도 있어요. XFCE는 가벼운 X11 데스크톱이고, Microsoft의 Ubuntu 원격 데스크톱 안내도 이 방식을 써요.

```bash
sudo apt update
sudo apt install -y xfce4 xfce4-goodies xrdp
echo "xfce4-session" > ~/.xsession
sudo systemctl enable --now xrdp
```

[RDP from a Mac to Linux](/blogs/rdp-from-mac-to-linux)의 절차대로 Mac에서 한 번 접속한 뒤, 그 세션 안의 터미널에서 MCP 서버를 시작하세요. xrdp가 만드는 세션은 자체 X 디스플레이를 가지니까, 서버는 SSH가 아니라 그 세션 안에서 돌려야 해요.

**방법 B: 가상 디스플레이.** 아무도 화면을 보지 않는 CI라면 `Xvfb`나 `Xvnc`로 모니터 없는 디스플레이를 만들 수 있어요. 예를 들어 `Xvfb :99 -screen 0 1280x800x24 &`를 실행한 뒤 `export DISPLAY=:99`를 해요. 맨몸의 Xvfb에는 윈도우 매니저도, D-Bus 세션도, AT-SPI도 없어요. `computer-use-linux`가 의존하는 접근성 트리에는 이것들이 필요하니까, 윈도우 매니저와 세션 버스(`dbus-run-session`)도 함께 띄우세요. 이 조합은 테스트해 보지 않았고 업스트림이 지원하는지도 확인하지 못했어요. 실험이라고 생각하세요.

## 2단계: 서버 설치하고 안전하게 바인딩하기

```bash
sudo apt install -y xdotool wmctrl x11-utils nodejs npm
sudo npm install -g @agent-sh/computer-use-linux
openssl rand -hex 32 > ~/.cul-token && chmod 600 ~/.cul-token
COMPUTER_USE_LINUX_MCP_TOKEN_FILE=$HOME/.cul-token computer-use-linux mcp --listen 127.0.0.1:5200
```

업스트림 README에 따르면 엔드포인트는 `/mcp`이고, 요청에는 `Authorization: Bearer <token>`이 필요해요. 루프백이 아닌 주소에 바인딩하려면 `--allowed-host`도 있어야 해요. 먼저 `computer-use-linux doctor | jq .readiness`를 실행해서 막힌 부분이 있으면 고치세요.

Microsoft의 Hybrid Computer Use처럼 stdio만 지원하는 서버를 쓴다면 실행이나 브리지 단계가 하나 더 필요해요. `supergateway` 문서에는 `npx -y supergateway --stdio "<cmd>" --outputTransport streamableHttp --port 8000`이라고 나와 있어요. 데스크톱 서버와 함께 써 보지는 않았어요.

## 3단계: Mac에서 접속하기

```bash
ssh -N -L 5200:127.0.0.1:5200 user@TARGET_IP
```

그다음 `linux-vm`처럼 용도가 드러나는 이름으로 등록해요. SSH 기본기는 [SSH into a Linux VM from a Mac](/blogs/ssh-into-linux-vm-from-mac)에 있어요. Windows용 같은 방식은 [SSH into a Windows VM from a Mac](/blogs/ssh-into-windows-vm-from-mac)에 정리했어요.

## 4단계: 골든 이미지 만들기

골든 이미지는 OS, 데스크톱 세션, MCP 서버, 내 앱만 설치된 깨끗한 머신이에요. 다른 건 아무것도 없어요. 테스트는 매번 여기서 시작해요.

- 앱과 의존성을 설치하고, X11 세션에 한 번 로그인해 두세요.
- 화면 잠금, 화면 보호기, 알림을 꺼요. 에이전트가 데스크톱을 놓치는 가장 흔한 이유가 잠금 화면이에요.
- 해상도, 테마, 언어를 고정해요. 레이아웃이 바뀌면 좌표 기반 클릭이 깨져요.
- 스냅샷을 찍어요. 전용 머신이면 디스크 이미지를 저장해요.
- 앱이나 OS가 업데이트되면 이미지를 다시 만들고 날짜를 적어 두세요.

## 5단계: 에이전트가 실행할 수 있는 테스트 설계하기

에이전트는 모호한 목표에는 약하고, 짧고 확인 가능한 단계에는 강해요. 테스트도 그렇게 쓰세요.

- 테스트 하나에는 동작 하나만 담아요. "프로젝트를 만들고 저장한다"는 테스트지만, "앱을 써 본다"는 테스트가 아니에요.
- 단계마다 기대하는 증거를 적어요. 창 제목, 디스크의 파일, 대화상자 문구 같은 거예요.
- 앱이 지원한다면 픽셀 클릭보다 접근성 트리 동작(`perform_action`, `set_value`)을 우선해요. 서버는 둘 다 제공해요.
- 턴을 시작할 때마다 `get_app_state`를 호출하고, 그 `snapshot_id`를 요소 동작에 써요. 오래된 ID는 거부돼요.
- 단계마다 통과나 실패 줄을 남기게 하고, 첫 실패에서 멈추라고 에이전트에게 알려 주세요.

## 6단계: 증거 수집과 불안정성 관리

단계마다 스크린샷을 찍어 달라고 하세요. 서버는 스크린샷을 HTTP로 인라인 반환해요. HTTP 모드에서는 `screenshot_file_path`가 거부되니까 저장은 에이전트 클라이언트가 해야 해요.

불안정성은 이렇게 줄여요. 실행 전에 매번 골든 이미지를 복원하고, sleep 대신 창이나 파일이 나타나길 기다리고, 결과를 믿기 전에 테스트마다 세 번씩 돌려요. 가끔만 통과하는 테스트는 테스트를 고쳐야 해요. 대기를 추가하거나, 더 구체적인 셀렉터를 쓰거나, 해상도를 고정하세요. 에이전트에게 통과할 때까지 재시도하라고 시키면 안 돼요.

실패한 실행을 남기고 싶다면 [Subclip](subclip:inline-failing-run-clip)이 도움이 돼요. MCP 서버를 연결할 수 있는 AI 영상 편집기라서, 화면 녹화를 이슈에 붙일 클립으로 잘라 낼 수 있어요.

## 에이전트로 테스트하기

```text
Using the linux-vm MCP server:
1. Call get_app_state and take a screenshot of the clean desktop.
2. Launch MyApp and wait for its main window.
3. Perform the "create project" flow with the name "golden-run".
4. After each step, take a screenshot and state what you expected to see.
5. Stop at the first mismatch. Report PASS or FAIL for each step.
Do not install software or change system settings.
```

## 문제 해결

| 증상 | 원인 | 해결 |
|---|---|---|
| `Cannot open display` | `DISPLAY`가 비어 있거나 세션이 달라요 | 데스크톱 세션 안의 터미널에서 서버를 시작하세요 |
| xrdp 로그인 후 검은 화면 | 세션 시작 스크립트 실패 | [RDP from a Mac to Linux](/blogs/rdp-from-mac-to-linux)를 보세요 |
| `doctor`가 AT-SPI 없음으로 보고 | 맨몸의 Xvfb이거나 세션 버스가 없어요 | 윈도우 매니저와 `dbus-run-session`을 돌리거나 XFCE를 쓰세요 |
| `404 Session not found` | 세션이 1시간 넘게 유휴 상태였어요 | MCP 세션을 다시 초기화하세요 |
| 서버에서 `403` | `--allowed-host`가 없거나 `Origin` 헤더가 있어요 | 호스트 이름을 추가하거나, 루프백을 유지하고 터널을 쓰세요 |
| 실행 도중 에이전트가 데스크톱을 놓침 | 화면 잠금이나 화면 보호기 | 골든 이미지에서 둘 다 끄세요 |
| 실행할 때마다 결과가 달라요 | 실행 사이에 초기화하지 않았어요 | 먼저 골든 이미지를 복원하세요 |

## 보안

이 서버는 클릭하고, 입력하고, 화면을 읽을 수 있어요. 켜 두면 셸 명령도 실행할 수 있고요. 머신에 있는 건 모두 에이전트에게 노출된다고 생각하세요.

- 테스트는 VM이나 지워도 되는 머신에서 일회용 사용자로 돌리세요. 먼저 스냅샷이나 이미지를 만들어 두세요.
- 대상 머신에는 SSH 키, 브라우저 세션, 클라우드 자격 증명, 토큰을 두지 마세요.
- `COMPUTER_USE_LINUX_ENABLE_SHELL`은 설정하지 마세요.
- `127.0.0.1`에 바인딩하고, Bearer 토큰을 필수로 걸고, SSH로 터널을 만들어 접속하세요. 5200번 포트든 다른 MCP 포트든 인터넷에 노출하면 안 돼요. 클라우드 인스턴스의 공인 주소에서도 마찬가지예요.
- Microsoft의 Hybrid Computer Use README는 신뢰할 수 없는 작업을 전용 데스크톱이나 일회용 VM에서 실행하라고 안내해요.

## 자주 묻는 질문

### Linux MCP 서버에 VM이 꼭 필요한가요?
아니요. 그래픽 세션이 있다면 전용 Ubuntu 머신으로도 충분해요. VM의 가장 큰 장점은 초기화에 쓸 스냅샷이에요.

### 헤드리스 Ubuntu 서버도 쓸 수 있나요?
데스크톱을 추가해야 쓸 수 있어요. 제어할 대상이 있어야 하니까, XFCE와 xrdp를 설치하거나 윈도우 매니저와 세션 버스가 있는 가상 디스플레이를 준비하세요.

### 어떤 하이퍼바이저가 가장 좋아요?
스냅샷과 Mac으로 이어지는 사설 네트워크만 있으면 어느 것이든 괜찮아요. 이 글은 무료인 UTM 기준으로 정리했지만, MCP 설정은 Parallels, VMware Fusion, VirtualBox에서도 똑같아요.

### 에이전트 테스트를 재현 가능하게 만들려면요?
매 실행을 골든 이미지에서 시작하고, 해상도와 테마를 고정하고, 타이머 대신 조건을 기다리고, 테스트마다 여러 번 돌리세요.

### CI에서도 돌릴 수 있나요?
가상 디스플레이와 직접 관리하는 러너가 있으면 원칙적으로는 가능해요. 다만 저는 테스트해 보지 않았고, Xvfb 방식도 검증되지 않았어요.

## 다음 단계

먼저 UTM 가이드로 수동 실행을 한 번 해 보고, 그다음에 자동화하세요. [UTM 가이드](/blogs/utm-mcp-server-linux-test-automation), [Linux MCP 서버 가이드](/blogs/linux-mcp-server-ubuntu-desktop-control)와 함께, Windows와 macOS용 글도 있어요. [Windows용 가상 머신 MCP 서버](/blogs/virtual-machine-mcp-server-windows-test-automation)와 [macOS용](/blogs/virtual-machine-mcp-server-macos-test-automation)이에요.

직접 테스트 자동화 글을 발행한다면 [Rankizz](rankizz:inline-guide-tracking)로 순위와 AI 검색 인용을 추적할 수 있어요.
