---
title: Ubuntu 데스크톱을 제어하는 Linux MCP 서버 설정 방법
seoTitle: Linux MCP 서버 설정법: Ubuntu 데스크톱 제어 가이드
description: Ubuntu에 데스크톱 제어용 Linux MCP 서버를 설치하고, 실제로 쓸 수 있는 선택지를 비교해요. Wayland 대신 X11을 고르고, Mac의 에이전트에서 SSH 터널로 접속하는 방법까지 정리했어요.
category: MCP 서버
publishedAt: 2026-11-18T01:34:40+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 5
readTime: 11 min
primaryKeyword: linux mcp 서버
keywords: [linux mcp, ubuntu mcp 서버, linux 데스크톱 mcp 서버, linux computer use, linux computer use mcp, xdotool mcp]
related: [utm-mcp-server-linux-test-automation, ssh-into-linux-vm-from-mac, windows-mcp-server-for-mac-utm-vm, macos-mcp-server-computer-use]
subclipBlurb: Subclip은 MCP 서버를 연결할 수 있는 AI 영상 편집기예요. 에이전트가 Linux 데스크톱을 조작하는 모습을 깔끔한 클립으로 잘라 버그 리포트나 데모에 쓸 수 있어요.
rankizzBlurb: Rankizz는 웹 앱, REST API, MCP로 키워드 순위와 AI 검색 인용을 추적해요. 이런 가이드가 검색에서 발견되는지 확인할 때 쓸 수 있어요.
---

이 가이드를 끝까지 따라 하면 Ubuntu 데스크톱에서 MCP 서버가 돌아가고, AI 에이전트가 스크린샷을 찍고, 접근성 트리를 읽고, 클릭하고, 입력하고, 창을 전환할 수 있어요. Mac에서 안전하게 접속하는 방법도 알게 돼요. 이미 에이전트로 Windows나 macOS를 다루고 있고, Linux 버전이 필요한 분께 맞는 글이에요.

먼저 솔직하게 말씀드릴게요. 이 글은 조사해서 쓴 설정 가이드예요. 명령어는 업스트림 README와 문서에서 가져왔고, 2026-11-17에 확인했어요. 이 Linux 구성을 그대로 실행해 본 적은 아직 없어요. 제가 실제로 돌려 본 건 Windows 버전이에요(UTM의 Windows 11 ARM64 게스트에서 `windows-mcp`를 HTTP 8000번 포트로 띄웠어요). Linux도 구조는 같아요. 에이전트는 Mac에 있고, MCP 서버는 제어하려는 머신 안에 있어요. 업스트림에서 확인하지 못한 부분은 그때그때 밝혀 둘게요.

![다이어그램: Mac의 Claude Code에는 bearer 토큰과 함께 http://127.0.0.1:5200/mcp를 쓰는 linux-vm 항목이 있어요. ssh -N -L 5200 터널이 Ubuntu on Xorg 데스크톱 세션에서 시작한 computer-use-linux mcp --listen 127.0.0.1:5200에 닿아요. 서버는 AT-SPI 접근성 트리를 읽고, 입력과 창 관리는 xdotool, wmctrl, xprop으로 처리해서 데스크톱 앱의 스크린샷, 클릭, 입력을 해요. 토큰 없는 요청은 401을 받는데, 이게 터널이 동작한다는 증거예요. Wayland는 설정이 더 필요하니 X11로 시작해요.](https://cdn.prosamik.com/blogs/linux-mcp-server-ubuntu-desktop-control/linux-mcp-server-ssh-tunnel-x11-diagram-20261214.webp)

## 빠른 답

문서에 나온 가장 짧은 경로는 Ubuntu X11 세션에서 `computer-use-linux`를 localhost로 띄우고 SSH 터널로 접속하는 방법이에요.

1. "Ubuntu on Xorg"로 Ubuntu 24.04에 로그인해요(XFCE도 괜찮아요).
2. `sudo apt install -y xdotool wmctrl x11-utils nodejs npm`
3. `sudo npm install -g @agent-sh/computer-use-linux`
4. 토큰 파일을 만들고, 데스크톱 세션 안에서 `computer-use-linux mcp --listen 127.0.0.1:5200`을 실행해요.
5. Mac에서 `ssh -N -L 5200:127.0.0.1:5200 user@UBUNTU_IP`를 실행해요.
6. MCP 클라이언트에 `http://127.0.0.1:5200/mcp`를 Bearer 토큰과 함께 추가해요.

## Linux 데스크톱 제어 MCP 서버란

데스크톱 제어 MCP 서버는 에이전트에게 사람과 같은 입력 수단을 줘요. 화면, 마우스, 키보드, 창이에요. 명령은 실행하지만 GUI 앱을 보거나 클릭하지는 못하는 셸 계열이나 SSH 계열 MCP 서버와는 달라요. Linux GUI 애플리케이션을 테스트하려면 앞쪽이 필요해요. 패키지를 설치하고 로그를 읽는 정도라면 뒤쪽으로 충분하고, 둘을 같이 써도 돼요.

Linux 서버는 대부분 세 개의 층으로 만들어져요. AT-SPI는 버튼과 입력란의 구조화된 트리를 주고, `xdotool`, `wmctrl` 같은 X11 도구는 입력을 주입하고 창을 관리하고, 스크린샷 경로는 픽셀을 캡처해요.

## 실제로 쓸 수 있는 선택지

모두 업스트림 페이지로 확인했어요. 에이전트가 다른 머신에 있으니 전송 방식 열이 중요해요.

| 서버 | Linux 지원 | 전송 방식 | 비고 |
|---|---|---|---|
| [computer-use-linux](https://github.com/agent-sh/computer-use-linux) (agent-sh) | GNOME, KDE, Hyprland, niri, COSMIC, i3, Sway, 일반 X11 | 기본은 stdio, `--listen`을 주면 HTTP | Rust, MIT, npm과 crates.io에 있어요. X11도 되지만 주 대상은 아니에요 |
| [Hybrid Computer Use](https://github.com/microsoft/Hybrid-Computer-Use) (Microsoft) | AT-SPI2, X11, XTest를 쓰는 Linux X11, macOS와 Windows도 지원 | stdio만(문서 기준) | MIT. Linux 바이너리는 Go 소스에서 직접 빌드해요. README는 일회용 VM을 쓰라고 경고해요 |
| gui-user (Yaskawa-Global) | AT-SPI2와 xdotool을 쓰는 X11 | 확인 안 함 | Glama에 올라와 있지만 직접 검증하지는 못했어요 |
| desktop-mcp | 같은 이름의 PyPI 패키지는 Windows 전용으로 보여요 | 해당 없음 | Linux 빌드를 확인하지 못해서 뺐어요 |

다른 정리 글에서 `desktop-mcp`나 `linux-computer-use`를 봤다면 검증되지 않은 것으로 생각하세요. Linux 데스크톱용으로 확인할 수 있는 업스트림 페이지를 찾지 못했어요.

## Wayland보다 X11을 먼저

X11이 첫 시작으로 쉬운 이유는 `xdotool`, `wmctrl`, XTest가 권한을 묻지 않고 클릭하고 입력할 수 있기 때문이에요. Wayland에서는 앱이 다른 창에 입력을 주입하는 게 기본적으로 막혀 있어요. `computer-use-linux`는 `/dev/uinput`, RemoteDesktop 포털, GNOME Shell 확장으로 이 문제를 풀지만, 설정이 늘어나고 로그아웃도 해야 해요.

함정이 하나 있어요. Ubuntu 25.10부터는 GNOME Xorg 세션이 빠져서 로그인 화면에 "Ubuntu on Xorg" 항목이 없어요. Ubuntu 22.04와 24.04는 영향이 없어요. 더 새로운 릴리스라면 Xubuntu를 설치하거나 XFCE를 추가(`sudo apt install xfce4`)한 뒤 그 세션을 고르세요.

## 1단계: X11 데스크톱 세션 준비

필요한 건 셸만이 아니라 로그인된 그래픽 세션이에요. Ubuntu 24.04에서는 로그아웃하고, 사용자 이름을 클릭하고, 톱니바퀴 아이콘에서 "Ubuntu on Xorg"를 골라요. 이렇게 확인해요.

```bash
echo $XDG_SESSION_TYPE
echo $DISPLAY
```

`x11`과 `:0` 같은 값이 보여야 해요. `wayland`가 보이면 세션을 잘못 고른 거예요.

헤드리스 머신에는 아직 세션이 없어요. XFCE와 xrdp, 또는 가상 디스플레이를 쓰는 방법은 [가상 머신 MCP 서버 가이드](/blogs/virtual-machine-mcp-server-linux-test-automation)를 보세요.

## 2단계: 서버와 X11 도우미 설치

업스트림 README가 X11용으로 나열한 도우미를 설치해요. 입력에는 `xdotool`, 창에는 `wmctrl`과 `xprop`이에요. `xprop`은 `x11-utils`에 들어 있어요.

```bash
sudo apt update
sudo apt install -y xdotool wmctrl x11-utils nodejs npm
sudo npm install -g @agent-sh/computer-use-linux
computer-use-linux --help
```

`mcp`, `doctor`, `setup`이 들어 있는 하위 명령 목록이 보일 거예요. 미리 빌드된 바이너리는 glibc 2.28 이상이 필요한데, Ubuntu 22.04와 24.04는 조건을 만족해요. 모든 릴리스에 ARM64 prebuilt 바이너리가 있는지는 확인하지 못했어요. npm 설치에서 못 찾으면 `cargo install computer-use-linux`로 소스에서 빌드할 수 있어요.

예전 채팅 답변에서는 `scrot`, `imagemagick`, `zenity`도 추천했어요. 제가 읽은 README에는 필수로 나와 있지 않아서 기본 설치에서는 뺐어요.

## 3단계: 준비 상태 점검

데스크톱 세션 안에서, 로그인한 것과 같은 사용자로 실행해요.

```bash
computer-use-linux setup
computer-use-linux doctor | jq .readiness
```

업스트림에 따르면 `can_register_mcp_tools`, `can_build_accessibility_tree`, `can_send_development_input`, `can_query_windows`가 `true`이고 `blockers`가 비어 있어야 해요. `doctor` 명령은 스크린샷을 찍지 않기 때문에, 에이전트가 처음 캡처하기 전까지는 스크린샷 경로가 `unverified`로 보일 수 있어요.

## 4단계: Mac에서 닿도록 서버 시작

`computer-use-linux`는 기본이 stdio예요. 원격 에이전트용으로는 루프백에서 HTTP 모드를 시작하고 토큰을 붙여요.

```bash
openssl rand -hex 32 > ~/.cul-token && chmod 600 ~/.cul-token
COMPUTER_USE_LINUX_MCP_TOKEN_FILE=$HOME/.cul-token computer-use-linux mcp --listen 127.0.0.1:5200
```

README에 따르면 엔드포인트는 `/mcp`이고, 클라이언트는 `Authorization: Bearer <token>`을 보내요. 토큰이 없거나 틀리면 401이 돌아와요. `0.0.0.0`처럼 루프백이 아닌 주소에 바인딩하면 클라이언트 호스트 이름마다 `--allowed-host NAME`도 필요해요. `COMPUTER_USE_LINUX_ENABLE_SHELL=1`이 설정돼 있으면 HTTP 모드는 시작을 거부해요. 이 포트는 평문 HTTP이니 루프백에만 두고 터널로 접속하세요.

데스크톱 세션 안의 터미널에서 시작하세요. 서버에는 그 세션의 D-Bus와 AT-SPI가 필요한데, 그냥 SSH로 로그인하면 없어요.

## 5단계: Mac에서 접속

방법은 세 가지예요. 제가 시도할 순서대로 적었어요.

1. **HTTP 서버로 가는 SSH 터널(문서에 있는 부분만).** 바인딩은 `127.0.0.1`로 두고 포트를 포워딩해요. [Mac에서 Linux VM으로 SSH 접속하기](/blogs/ssh-into-linux-vm-from-mac)를 참고하세요.
2. **사설 네트워크에서 직접 HTTP.** VM 주소에 바인딩하고 `--allowed-host`와 토큰을 써요. Mac이 `http://<vm-ip>:8000/mcp`에 접속하던 제 Windows 구성과 같은 방식이에요.
3. **SSH 위의 stdio, 또는 브리지.** Hybrid Computer Use처럼 stdio만 되는 서버는 `ssh user@host computer-use-linux mcp` 같은 실행이나 `supergateway`, `mcp-proxy` 같은 브리지를 쓸 수 있어요. `supergateway` 업스트림 문서에는 `npx -y supergateway --stdio "<cmd>" --outputTransport streamableHttp --port 8000`이 나와 있고 엔드포인트는 `/mcp`예요. `mcp-proxy`는 `mcp-proxy --port=8080 -- <cmd>`이고 기본으로 `127.0.0.1`에 바인딩해요. 둘 다 데스크톱 제어 서버에서 동작하는지는 확인하지 못했어요. SSH로 stdio를 띄우는 방법도 검증하지 못했고, 이 경우 `DISPLAY`, `DBUS_SESSION_BUS_ADDRESS`, `XDG_RUNTIME_DIR`도 같이 넘겨야 해요.

1번 방법이라면 Mac에서 터널을 열어요.

```bash
ssh -N -L 5200:127.0.0.1:5200 user@UBUNTU_IP
```

그다음 확인해요. 토큰 없는 요청은 거부되어야 해요.

```bash
curl -i http://127.0.0.1:5200/mcp
```

README대로라면 `401`이 보여요. Windows에서 같은 확인을 했을 때는 `400 Bad Request: Missing session ID`가 나왔어요. 어느 쪽이든 HTTP 오류가 바로 돌아오면 Mac이 서버에 닿은 거예요.

## 6단계: Mac 에이전트 연결

Claude Code에서는 토큰 헤더를 붙여 HTTP로 서버를 추가해요.

```bash
claude mcp add --transport http linux-vm http://127.0.0.1:5200/mcp --header "Authorization: Bearer $(ssh user@UBUNTU_IP cat .cul-token)"
```

다른 클라이언트도 필요한 건 URL과 Bearer 헤더, 이 두 값이에요. 항목 이름은 `windows-vm`과 맞춰서 `linux-vm`으로 지었어요.

## 에이전트로 테스트하기

아래 내용을 에이전트에 붙여 넣으세요. 일회용 머신의 스냅샷에서만 실행하세요.

```text
Using the linux-vm MCP server:
1. Call get_app_state and take a screenshot.
2. List open windows.
3. Open the text editor, type "Linux MCP test", and save it as mcp-test.txt on the Desktop.
4. Check the window title shows the file name.
5. Take a final screenshot and report pass or fail with the evidence.
```

서버에는 `list_windows`, `click`, `type_text`, `press_key`, `perform_action`도 있어요. 서버 자체 안내에 나오듯이, 매 턴마다 `get_app_state`를 가장 먼저 호출해야 해요.

## 문제 해결

| 증상 | 원인 | 해결 |
|---|---|---|
| curl에서 `401` | Bearer 토큰 없음 | 정상이에요. 클라이언트에서 `Authorization: Bearer <token>`을 보내세요 |
| 서버에서 `403` | 허용되지 않은 호스트이거나 `Origin` 헤더가 있음 | `--allowed-host NAME`을 추가하세요. 브라우저 클라이언트는 지원하지 않아요 |
| `404 Session not found` | 유휴 세션이 한 시간 뒤 만료됨 | MCP 세션을 다시 초기화하세요 |
| `doctor`에 blockers가 나옴 | AT-SPI나 D-Bus가 없거나 세션이 다름 | `computer-use-linux setup`을 실행하고 데스크톱 세션에서 시작하세요 |
| HTTP 모드에서 서버가 시작하지 않음 | `COMPUTER_USE_LINUX_ENABLE_SHELL=1`이 설정됨 | 설정을 해제하거나 stdio를 쓰세요 |
| GNOME Wayland에서 `can_query_windows`가 false | Shell 확장이 없음 | `computer-use-linux setup-window-targeting`을 실행하고 로그아웃 후 다시 로그인하거나 Xorg로 바꾸세요 |
| 요소 클릭이 거부됨 | 오래된 `snapshot_id` | `get_app_state`를 다시 호출해서 새 ID를 쓰세요 |

## 보안

데스크톱 제어 서버는 클릭하고, 입력하고, 화면에 보이는 파일을 읽을 수 있고, 켜 두면 셸 명령도 실행해요. 머신은 언제든 버릴 수 있는 것으로 취급하세요.

- 일회용 Ubuntu 사용자와, 되돌릴 수 있는 스냅샷이나 클론을 쓰세요.
- SSH 키, 브라우저 세션, API 토큰은 두지 마세요.
- `run_shell`은 꺼 두세요. 서버 사용자의 전체 권한으로 실행돼요.
- `127.0.0.1`에 바인딩하고, Bearer 토큰을 쓰고, 터널로 들어오세요. 포트를 인터넷이나 공유기에 절대 노출하지 마세요.
- Microsoft의 Hybrid Computer Use README도 신뢰할 수 없는 작업은 전용 데스크톱이나 일회용 VM에서 하라고 말해요.

버그 리포트용으로 실행 과정을 녹화하려면 [Subclip](subclip:inline-agent-run-clip)을 써 보세요. MCP 서버를 연결할 수 있는 AI 영상 편집기라서, 에이전트 화면 녹화를 짧은 클립으로 만들 때 편해요.

## 자주 묻는 질문

### Linux용 MCP 서버가 있나요?
네. `computer-use-linux`와 Microsoft의 Hybrid Computer Use 둘 다 Linux 데스크톱을 제어해요. 셸 계열이나 SSH 계열 MCP 서버도 있지만 GUI를 보거나 클릭하지는 못해요.

### Linux MCP 서버는 Wayland에서 동작하나요?
`computer-use-linux`는 여러 Wayland 데스크톱을 지원하지만, 입력은 `/dev/uinput`, 포털, GNOME Shell 확장 중 하나를 거쳐요. X11이 설정이 덜 필요하니 거기서 시작하세요.

### Mac 에이전트가 stdio만 지원하는 MCP 서버를 쓸 수 있나요?
원리상으로는 가능해요. SSH로 실행하거나 stdio를 HTTP로 바꿔 주는 브리지로 감싸면 돼요. 데스크톱 제어 서버에서 이 경로는 검증하지 못했어요. `computer-use-linux`는 자체 `--listen` HTTP 모드가 있어서 이 문제를 피해요.

### computer-use-linux와 Hybrid Computer Use 중 뭘 골라야 하나요?
패키지로 설치하고 원격 HTTP 모드도 쓰고 싶다면 `computer-use-linux`를 고르세요. Linux, macOS, Windows를 MCP 서버 하나로 다루고 싶고 로컬 stdio용으로 소스 빌드해도 괜찮다면 Hybrid Computer Use를 고르세요.

### VM이 꼭 필요한가요?
아니요. 그래픽 세션만 있다면 전용 Ubuntu 머신도 돼요. VM은 스냅샷을 만들기 쉬울 뿐이에요.

## 다음 단계

Linux 머신이 UTM 게스트라면 [UTM 가이드](/blogs/utm-mcp-server-linux-test-automation)를 따라가세요. 하이퍼바이저에 상관없는 테스트 환경이 필요하면 [가상 머신 가이드](/blogs/virtual-machine-mcp-server-linux-test-automation)를 읽어 보세요. Windows 버전은 [Mac용 Windows MCP 서버](/blogs/windows-mcp-server-for-mac-utm-vm), macOS 버전은 [macOS MCP 서버 computer use](/blogs/macos-mcp-server-computer-use)예요.

이런 가이드를 공개한다면 [Rankizz](rankizz:inline-guide-tracking)로 순위와 AI 검색 인용 여부를 추적할 수 있어요.
