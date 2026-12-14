---
title: UTM MCP 서버로 Linux 앱 테스트를 자동화하는 방법
seoTitle: UTM MCP 서버로 Linux 앱 테스트 자동화하는 방법
description: Apple Silicon Mac의 UTM에서 Ubuntu ARM64 게스트를 돌리고, 데스크톱 제어용 MCP 서버를 설치해서 Mac의 에이전트가 Linux GUI 앱을 테스트하게 만드는 방법이에요.
category: VM 테스트 자동화
publishedAt: 2026-11-18T01:32:37+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 3
readTime: 11 min
primaryKeyword: utm mcp 서버
keywords: [utm mcp, utm ubuntu 가상머신, utm linux 게스트, 애플 실리콘 ubuntu, utmctl 스냅샷, mac linux vm 테스트 자동화]
related: [linux-mcp-server-ubuntu-desktop-control, ssh-into-linux-vm-from-mac, utm-mcp-server-windows-test-automation, utm-mcp-server-macos-test-automation]
subclipBlurb: Subclip은 MCP 서버를 연결할 수 있는 AI 영상 편집기예요. 실패한 UTM 테스트 화면 녹화를 짧은 클립으로 잘라서 버그 리포트에 첨부할 수 있어요.
rankizzBlurb: Rankizz는 UTM과 MCP 가이드 글이 검색에서 몇 위인지, AI 검색에 인용되는지 추적해요. 웹 앱, REST API, MCP를 지원해요.
---

이 가이드를 따라 하면 Apple Silicon Mac의 UTM에서 Ubuntu 게스트를 띄우고, 그 안에서 데스크톱 제어용 MCP 서버를 돌리고, Mac의 에이전트가 Linux GUI 앱을 열어 흐름을 따라 클릭해 보고 통과인지 실패인지 알려 주게 만들 수 있어요. UTM에 한정된 내용이에요. 서버 설치 방법과 Linux용 MCP 선택지는 먼저 [Linux MCP 서버 가이드](/blogs/linux-mcp-server-ubuntu-desktop-control)를 읽어 보세요. 다른 하이퍼바이저는 [가상 머신 가이드](/blogs/virtual-machine-mcp-server-linux-test-automation)를 참고하세요.

직접 겪은 이야기가 아니라 조사해서 정리한 가이드예요. 명령어는 UTM 문서와 `computer-use-linux` README에서 가져왔고, 2026-11-17에 확인했어요. 이 Linux 구성은 아직 직접 돌려 보지 않았어요. 돌려 본 건 Windows 버전이에요. UTM의 Windows 11 ARM64 게스트를 Shared Network(`192.168.x.x` 주소)에 붙이고 `windows-mcp`를 8000번 포트에서 실행했어요. 아래 Linux 흐름도 그 구조를 따라가요.

![다이어그램: Mac에서 Claude Code의 linux-vm 항목이 Bearer 토큰을 들고 포트 5200의 ssh -N -L 터널을 지나요. UTM(QEMU 백엔드, Shared Network) 안에서는 127.0.0.1:5200에서 대기하는 computer-use-linux에 닿아요. 이 서버가 Ubuntu on Xorg 세션의 MyApp을 조작하고, 그 아래에 게스트 도구와 Ubuntu 24.04 ARM64가 있어요. 실행이 끝날 때마다 utmctl로 clean-mcp-ready 스냅샷을 복원해요.](https://cdn.prosamik.com/blogs/utm-mcp-server-linux-test-automation/utm-ubuntu-guest-mcp-stack-diagram-20261214.webp)

## 빠른 답

1. UTM에서 Shared Network를 쓰는 Ubuntu 24.04 ARM64 VM을 만들어요.
2. `spice-vdagent`, `openssh-server`, `xdotool`, `wmctrl`, `x11-utils`를 설치해요.
3. "Ubuntu on Xorg"로 로그인해요.
4. `@agent-sh/computer-use-linux`를 설치하고, 토큰을 지정해서 `computer-use-linux mcp --listen 127.0.0.1:5200`을 실행해요.
5. `utmctl`로 VM 스냅샷을 만들어요.
6. Mac에서 `ssh -N -L 5200:127.0.0.1:5200 user@VM_IP`로 터널을 열고, 클라이언트를 `http://127.0.0.1:5200/mcp`에 연결해요.

## VM을 만들기 전에 정할 것

Apple Silicon에서는 x86을 에뮬레이션하지 말고 ARM64 Ubuntu 이미지를 가상화해서 쓰세요. UTM에서는 에뮬레이션도 되지만 훨씬 느려요. GUI 테스트는 안 그래도 느리잖아요. 앱이 x86 전용이라면 먼저 ARM64 빌드로 테스트해 보세요.

UTM에는 백엔드가 두 가지 있어요. UTM 문서와 커뮤니티 후기를 바탕으로 비교하면 이래요.

| 백엔드 | 잘 맞는 경우 | 주의할 점 |
|---|---|---|
| QEMU | 디스플레이 옵션, SPICE 도구, USB 등 기능이 가장 다양함 | 설정이 조금 더 필요함 |
| Apple Virtualization | 설정이 간단하고 속도가 네이티브에 가까움 | UTM이 실험적 기능으로 표시함. QEMU 전용 장치 설정은 적용되지 않음 |

저는 QEMU로 시작할 것 같아요. UTM의 Linux 게스트 페이지를 보면 SPICE 에이전트가 QEMU에서 동적 해상도를 지원하고, 클립보드 공유는 두 백엔드 모두에서 돼요. 제가 찾은 벤치마크에서는 Ubuntu 부팅과 CPU 성능이 두 백엔드에서 비슷하게 나왔는데, 한 곳의 결과일 뿐이라 참고만 하세요.

Ubuntu Desktop ARM64 ISO는 릴리스마다 있기도 하고 없기도 해요. 쓰려는 릴리스용 ISO가 안 보이면, ARM64 Server ISO를 설치하고 `sudo apt install xfce4`를 실행하는 방법이 흔해요. 릴리스별로 지금 Desktop ARM64 ISO가 있는지는 확인하지 못했어요.

## 1단계: Ubuntu VM 만들기

UTM에서 VM을 만들고, ARM64 ISO를 마운트하고, 메모리 4 GB 이상과 디스크 40 GB 이상을 주고, 설치를 끝까지 진행해요. 사용자 이름은 `testuser` 같은 일회용으로 정하세요. 네트워크는 Shared Network 모드 그대로 두세요.

UTM의 네트워크 페이지에 따르면 Shared Network는 호스트가 트래픽을 직접 라우팅해서 게스트와 호스트의 서비스가 서로 닿고, 새 VM에는 이 모드를 권장해요. IP 대역은 적혀 있지 않지만, 실제로는 제 Windows VM과 같은 `192.168.x.x` 대역을 받아요.

## 2단계: 게스트 도구 설치

게스트 안에서 SPICE 에이전트와 SSH 서버를 설치해요.

```bash
sudo apt update
sudo apt install -y spice-vdagent qemu-guest-agent openssh-server
```

`spice-vdagent`는 UTM 문서에서 클립보드 공유용으로 안내하는 패키지예요. `qemu-guest-agent`는 시간 동기화와 스크립트 실행을 지원하고, `utmctl exec`에는 게스트 에이전트가 필요해요. 설치한 뒤 한 번 재부팅하세요. Mac에서 텍스트를 복사해서 게스트에 붙여 넣어 클립보드를 확인해 보세요.

## 3단계: 로그인할 때 Ubuntu on Xorg 선택

로그아웃한 뒤 사용자 이름을 클릭하고, 톱니바퀴 아이콘을 눌러 "Ubuntu on Xorg"를 선택해요. 그다음 확인해요.

```bash
echo $XDG_SESSION_TYPE   # expect: x11
echo $DISPLAY            # expect: :0 or similar
```

Ubuntu 25.10부터는 GNOME Xorg 세션이 없어져서 톱니바퀴 메뉴에 나오지 않아요. Ubuntu 24.04 LTS를 쓰거나, XFCE를 설치해서 그 세션을 선택하세요.

## 4단계: VM IP 확인

게스트 안에서, 또는 Mac에서 `utmctl`로 확인해요.

```bash
ip -br addr
utmctl ip-address "Ubuntu"
```

`192.168.x.x/24` 같은 주소가 보일 거예요. UTM 문서에는 `ip-address`가 나와 있지만 출력 예시는 없어서, `ip -br addr` 결과와 맞춰 보세요. 재부팅하면 주소가 바뀔 수 있으니 고정하거나 매번 다시 확인하세요.

## 5단계: MCP 서버 설치하고 실행하기

```bash
sudo apt install -y xdotool wmctrl x11-utils nodejs npm
sudo npm install -g @agent-sh/computer-use-linux
computer-use-linux setup
computer-use-linux doctor | jq .readiness
```

데스크톱 세션 안의 터미널에서 토큰 파일을 지정해 실행해요.

```bash
openssl rand -hex 32 > ~/.cul-token && chmod 600 ~/.cul-token
COMPUTER_USE_LINUX_MCP_TOKEN_FILE=$HOME/.cul-token computer-use-linux mcp --listen 127.0.0.1:5200
```

README에 따르면 엔드포인트는 `/mcp`이고, Bearer 토큰이 없는 클라이언트는 401을 받아요. 이 포트는 평문 HTTP라서 `0.0.0.0`에 바인딩하지 않고 루프백에 바인딩한 뒤 터널로 접속해요. VM 주소에 바인딩한다면 README에 따라 클라이언트 이름마다 `--allowed-host`가 필요해요.

## 6단계: 테스트 전에 스냅샷 만들기

UTM 스크립팅 문서에 나와 있는 `utmctl` 명령은 이래요.

```bash
utmctl snapshot create "Ubuntu" --name "clean-mcp-ready"
utmctl snapshot list "Ubuntu" --json
utmctl snapshot restore "Ubuntu" --snapshot "clean-mcp-ready"
```

서버가 동작하는 걸 확인한 뒤, 에이전트가 아무것도 건드리기 전에 스냅샷을 만드세요. 실행이 끝날 때마다 복원하고요. 쓰는 UTM 버전에 `utmctl snapshot`이 없다면 UTM 창의 스냅샷 기능을 쓰거나 VM을 복제하세요. 스냅샷 지원 여부가 백엔드마다 다르다고 하는데, 직접 확인하지는 못했어요. 믿고 쓰기 전에 복원을 한 번 시험해 보세요.

## 7단계: Mac에서 연결하기

Mac에서 터널을 열어요. SSH 설정은 [Mac에서 Linux VM으로 SSH 접속하기](/blogs/ssh-into-linux-vm-from-mac)에 있어요.

```bash
ssh -N -L 5200:127.0.0.1:5200 <user>@<vm-ip>
curl -i http://127.0.0.1:5200/mcp
```

`401`이 보이면 정상이에요. 제 Windows 환경에서 같은 확인의 결과는 `400 Bad Request: Missing session ID`였어요. 그다음 `linux-vm`이라는 이름으로 클라이언트를 추가해요.

```bash
claude mcp add --transport http linux-vm http://127.0.0.1:5200/mcp --header "Authorization: Bearer YOUR_TOKEN"
```

## 8단계: Linux GUI 앱 테스트 돌리기

먼저 게스트에 테스트할 앱을 설치하세요. 그다음 이 프롬프트를 붙여 넣어요.

```text
Using the linux-vm MCP server, test MyApp:
1. Call get_app_state, then launch MyApp.
2. Wait for its main window with list_windows.
3. Create a new project named "mcp-smoke".
4. Click Save and wait for the success message.
5. Take a screenshot after each step.
6. Report PASS or FAIL per step, with the screenshot taken at the failing step.
Do not open a browser, change settings, or touch files outside the project folder.
```

실행 사이마다 스냅샷을 복원하면서 세 번 돌려 보세요. 결과가 다르면 에이전트 탓이 아니라 테스트가 불안정한 거예요.

증거를 남기고 싶다면 [Subclip](subclip:inline-test-run-clip)은 AI 편집기 안에서 MCP 서버를 연결할 수 있어요. 실패한 실행을 짧은 클립으로 잘라 내는 데 AI 영상 편집기는 꽤 괜찮은 선택이에요.

## 문제 해결

| 증상 | 원인 | 해결 방법 |
|---|---|---|
| `ssh: connect to host <vm-ip> port 22: Connection refused` | `ssh` 서비스가 설치되지 않았거나 실행 중이 아님 | `sudo apt install openssh-server`를 실행한 뒤 `sudo systemctl enable --now ssh` |
| `ssh: connect to host ... Operation timed out` | IP가 틀렸거나 VM이 일시 중지됨 | 게스트에서 `ip -br addr`를 다시 실행 |
| 클립보드가 동기화되지 않음 | `spice-vdagent`가 없거나 실행 중이 아님 | 설치하고 재부팅 |
| 해상도가 작게 고정됨 | QEMU의 동적 해상도에는 SPICE 에이전트가 필요함 | `spice-vdagent`를 설치. GPU 가속 디스플레이 카드도 시도 |
| 톱니바퀴 메뉴에 "Ubuntu on Xorg"가 없음 | Ubuntu 25.10+에서 GNOME Xorg 세션이 빠짐 | 24.04 LTS나 XFCE를 사용 |
| `utmctl exec`가 실패함 | 게스트 에이전트가 없음 | `qemu-guest-agent`를 설치 |
| curl에서 `401`이 나옴 | Bearer 토큰이 없음 | 정상이에요. 클라이언트가 토큰을 보내야 해요 |
| 데스크톱 화면이 깨져 보임 | UTM의 Linux 데스크톱은 Vulkan을 지원하지 않음 | UTM 문서대로 VirGL 드라이버를 사용 |

## 보안

에이전트는 게스트 데스크톱에서 클릭하고, 입력하고, 화면에 보이는 건 뭐든 읽을 수 있어요. 샌드박스는 VM이에요. 그 전제를 깨지 마세요.

- 먼저 스냅샷을 만들고, 실행이 끝날 때마다 복원하세요.
- 일회용 사용자를 쓰세요. 게스트에 SSH 키, 브라우저 세션, 토큰을 두지 마세요.
- `COMPUTER_USE_LINUX_ENABLE_SHELL`은 켜지 마세요. 서버 사용자의 전체 권한으로 실행되고, 켜져 있으면 HTTP 모드가 시작을 거부해요.
- 서버는 게스트 안에서 루프백에만 두고 터널로 접속하세요. 포트를 공유기나 LAN으로 포워딩하지 마세요.
- 공유 폴더와 클립보드 동기화는 경계를 흐려요. 필요 없는 공유 디렉터리는 꺼 두세요.

## 자주 묻는 질문

### UTM에 MCP 서버가 있나요?
UTM 자체에는 들어 있지 않아요. `computer-use-linux` 같은 데스크톱 제어용 MCP 서버를 Linux 게스트 안에서 실행하고 Mac에서 접속해요. 시작, 중지, 스냅샷은 호스트에서 `utmctl`로 처리할 수 있어요.

### Ubuntu에는 QEMU와 Apple Virtualization 중 뭘 써야 하나요?
SPICE 도구와 디스플레이 옵션이 있는 QEMU로 시작하세요. Apple Virtualization은 더 간단하고 빠르지만, UTM이 실험적 기능으로 표시하고 QEMU 전용 설정은 적용되지 않아요.

### Ubuntu VM의 IP는 뭐가 되나요?
Shared Network에서는 보통 `192.168.x.x`예요. 게스트에서 `ip -br addr`를 실행하거나 `utmctl ip-address`로 확인하세요.

### Apple Silicon Mac에서 x86 Linux 앱을 돌릴 수 있나요?
UTM이 x86을 에뮬레이션할 수는 있지만 느려요. ARM64 게스트와 앱의 ARM64 빌드를 쓰는 게 좋아요.

### 테스트를 돌릴 때마다 VM을 어떻게 초기화하나요?
스냅샷이나 클론을 만들어 두고 `utmctl snapshot restore`로 복원해요. 의존하기 전에 복원을 한 번 시험해 보세요.

## 다음 단계

서버 선택지는 [Linux MCP 서버 가이드](/blogs/linux-mcp-server-ubuntu-desktop-control)에서, 테스트 설계는 [가상 머신 가이드](/blogs/virtual-machine-mcp-server-linux-test-automation)에서 읽어 보세요. 같은 흐름의 Windows 버전은 [Windows 테스트 자동화를 위한 UTM MCP 서버](/blogs/utm-mcp-server-windows-test-automation), macOS 버전은 [macOS 테스트 자동화를 위한 UTM MCP 서버](/blogs/utm-mcp-server-macos-test-automation)예요.

이런 가이드가 검색에서 순위가 오르고 AI 답변에 인용되는지 보고 싶다면, 키워드와 AI 검색 인용을 추적하는 [Rankizz](rankizz:inline-guide-tracking)를 써 보세요.
