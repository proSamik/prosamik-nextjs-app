---
title: Mac에서 RDP로 Linux 원격 제어하는 방법
seoTitle: Mac에서 Linux 원격 데스크톱 연결, RDP로 Ubuntu 제어하기
description: Ubuntu에 xrdp와 XFCE를 설치하고 macOS의 Windows App으로 접속하는 방법을 정리했어요. 검은 화면 해결법과 GNOME Remote Desktop, VNC가 맞는 경우도 알려드려요.
category: 원격 접속
publishedAt: 2026-11-18T01:33:26+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 12
readTime: 10 min
primaryKeyword: 맥 리눅스 원격 데스크톱
keywords: [맥에서 리눅스 rdp, xrdp ubuntu, windows app mac linux, xrdp xfce, xrdp 검은 화면, gnome remote desktop]
related: [vnc-vs-rdp, ssh-into-linux-vm-from-mac, linux-mcp-server-ubuntu-desktop-control, virtual-machine-mcp-server-linux-test-automation]
subclipBlurb: Subclip은 MCP 서버를 연결할 수 있는 AI 영상 편집기예요. 원격 Linux 데스크톱 세션을 녹화해서 짧은 데모나 버그 클립으로 편집할 수 있어요.
rankizzBlurb: Rankizz는 웹 앱, REST API, MCP로 키워드 순위와 AI 검색 인용을 추적해요. 원격 접속 가이드가 검색에서 잘 발견되는지 확인할 수 있어요.
---

이 글에서는 Mac에서 RDP로 Ubuntu 데스크톱을 보고 쓰는 방법을 알려드려요. Ubuntu에 `xrdp`와 XFCE를 설치하고, Microsoft의 Windows App으로 접속한 다음, 자주 겪는 검은 화면까지 해결해요. 화면이 없는 Ubuntu 서버에 데스크톱을 만들어서, 에이전트가 MCP 서버로 제어하게 하고 싶을 때도 가장 쉬운 방법이에요.

명령어는 Ubuntu와 xrdp 문서, 그리고 커뮤니티 글을 바탕으로 했고 2026-11-17에 확인했어요. 다만 이 구성을 Linux에서 직접 돌려 보지는 않았어요. 확인하지 못한 부분은 그렇다고 적어 뒀어요.

![다이어그램: Mac의 Windows App이 <vm-ip>로 PC를 추가하고 TCP 3389의 RDP로 Ubuntu의 xrdp 서비스에 연결해요. xrdp는 xfce4-session이 적힌 ~/.xsession을 읽고 로그인마다 새 X11 XFCE 세션을 시작하고, 거기서 데스크톱 제어 MCP 서버를 실행할 수 있어요. 참고로 다른 네트워크에서는 ssh -N -L 3390:127.0.0.1:3389로 터널을 쓰고, 검은 화면이 나오면 GNOME 대신 XFCE를 쓰고 로컬 세션에서 로그아웃해요.](https://cdn.prosamik.com/blogs/rdp-from-mac-to-linux/rdp-mac-ubuntu-xrdp-xfce-diagram-20261214.webp)

## 빠른 요약

1. Ubuntu에서 `sudo apt install -y xfce4 xfce4-goodies xrdp`를 실행해요.
2. `echo "xfce4-session" > ~/.xsession`
3. `sudo adduser xrdp ssl-cert && sudo systemctl enable --now xrdp && sudo systemctl restart xrdp`
4. `ufw`가 켜져 있을 때만 3389 포트를 열어요. `sudo ufw allow 3389/tcp`
5. Mac에서 Windows App을 열고 Add PC를 선택한 뒤, Ubuntu IP를 입력하고 Ubuntu 사용자 이름과 비밀번호로 로그인해요.
6. 그 사용자가 물리 화면이나 콘솔에 동시에 로그인해 있지 않은지 확인해요.

## 준비물

비밀번호가 설정된 사용자가 있는 Ubuntu 머신, 그 머신의 IP 주소(`ip -br addr`로 확인해요), 같은 네트워크에 있는 Mac이 필요해요. UTM 게스트를 Shared Network로 쓰면 보통 `192.168.x.x` 주소를 받아요. SSH로 먼저 접속해 두면([Mac에서 Linux VM에 SSH로 접속하기](/blogs/ssh-into-linux-vm-from-mac)) Mac 터미널에서 명령어를 붙여 넣을 수 있어서 설정이 훨씬 편해요.

클립보드와 동적 해상도까지 지원하는, 일반 앱 같은 창이 필요하다면 RDP가 잘 맞아요. 이미 로컬에서 열려 있는 세션을 그대로 봐야 한다면 아래 VNC 부분을 읽어 보세요.

## 1단계: xrdp와 가벼운 데스크톱 설치하기

xrdp는 Linux용 오픈 소스 RDP 서버예요. 로그인할 때마다 새 X11 데스크톱 세션을 시작해요. 그래서 XFCE처럼 가벼운 데스크톱이 안정적이에요. Microsoft의 Ubuntu 원격 데스크톱 안내도 XFCE와 xrdp 조합을 써요.

```bash
sudo apt update
sudo apt install -y xfce4 xfce4-goodies xrdp
```

설치 중에 `lightdm`과 `gdm3` 중에 고르라고 하면 아무거나 골라도 괜찮아요. xrdp는 원격 세션에서 로그인 매니저를 쓰지 않아요.

## 2단계: xrdp가 XFCE를 시작하게 하기

```bash
echo "xfce4-session" > ~/.xsession
```

root가 아니라, 원격으로 로그인할 사용자로 실행하세요. xrdp의 기본 `startwm.sh`는 `~/.xsession`을 먼저 찾아요. GNOME을 쓰고 싶다면 Xorg 기반 세션을 써야 해요. 다만 xrdp에서 GNOME은 검은 화면과 불필요한 대화상자가 가장 많이 나오는 원인이라서, XFCE가 먼저 동작한 다음에 시도해 보시길 권해요.

## 3단계: 인증서 권한을 고치고 서비스 시작하기

xrdp는 `/etc/ssl/private` 아래의 TLS 키를 읽어요. `xrdp` 사용자를 `ssl-cert` 그룹에 추가하는 게 표준적인 해결법이고, 대부분의 Ubuntu xrdp 가이드도 같은 방법을 써요.

```bash
sudo adduser xrdp ssl-cert
sudo systemctl enable --now xrdp
sudo systemctl restart xrdp
systemctl status xrdp --no-pager
```

`active (running)`이 보이면 정상이에요. 서버는 TCP 3389에서 대기해요.

## 4단계: 방화벽이 켜져 있으면 포트 열기

```bash
sudo ufw status
sudo ufw allow 3389/tcp
```

`ufw`가 `inactive`라고 나오면 두 번째 명령어는 건너뛰세요. 가능하면 `sudo ufw allow from <mac-ip> to any port 3389 proto tcp`처럼 Mac 주소만 허용하도록 제한하는 게 좋아요. UTM의 Shared Network에서는 Mac이 가상 네트워크의 호스트 쪽이지만, 그 주소는 확인하지 못했어요. 쓰기 전에 Mac에서 `ipconfig getifaddr` 같은 명령어로 실제 주소를 확인하세요.

## 5단계: Mac의 Windows App으로 접속하기

Windows App은 Microsoft Remote Desktop을 대체한 macOS 앱이에요. Microsoft 개요 페이지에는 macOS용 Windows App으로 원격 PC에 연결할 수 있고, 원격 PC는 로그인 없이도 쓸 수 있다고 나와 있어요. 다만 Microsoft가 문서로 안내하는 대상은 Windows 기기예요. Linux의 xrdp에 접속하는 건 표준적인 RDP 사용법이지만 Microsoft가 문서화하지는 않았어요. 공식 지원이 아니라 커뮤니티에서 동작이 확인된 방식이라고 보세요.

1. Mac App Store에서 Windows App을 설치해요.
2. `+`를 누르고 Add PC를 선택해요.
3. PC name에 Ubuntu IP를 입력해요(`ip -br addr`로 찾은 `<vm-ip>`예요).
4. 저장한 뒤 항목을 더블 클릭해요.
5. 처음 접속할 때 나오는 인증서 경고를 수락해요.
6. xrdp 로그인 화면에서 `Xorg`를 고르고, Ubuntu 사용자 이름과 비밀번호를 입력해요.

XFCE 데스크톱이 보이면 성공이에요. 첫 로그인은 몇 초 걸릴 수 있어요.

## 6단계: 클립보드와 해상도 맞추기

클립보드와 동적 해상도는 RDP 채널이 처리해요. Windows App의 기기 설정에서 클립보드 리디렉션과 동적 해상도 같은 해상도 옵션을 확인하세요. Microsoft 개요 페이지에도 사용자 지정 화면 해상도와 동적 해상도가 Windows App 기능으로 나와 있어요. 클립보드가 갑자기 안 되면 로그아웃했다가 다시 로그인하세요. 클립보드 도우미가 세션마다 실행되기 때문이에요.

## 대신 GNOME Remote Desktop 쓰기(Ubuntu 24.04 이상)

최신 Ubuntu에는 `gnome-remote-desktop`이 들어 있어요. 지금 쓰는 데스크톱을 공유할 수도 있고, 원격 로그인을 제공할 수도 있어요. GNOME 46의 업스트림 설정 경로는 Settings, System, Remote Desktop이에요. Remote Login 옵션은 시스템 서비스로 실행되고 RDP로만 쓸 수 있어요.

화면 없는(headless) 원격 로그인은 아직 매끄럽지 않아요. Launchpad에는 gnome-remote-desktop에서 Windows `mstsc`로 headless RDP에 접속하면 검은 화면으로 끝난다는 버그(LP #2141992)와, 24.04에서 빈 화면이 나온다는 버그(LP #2089611)가 올라와 있어요. 2026년 1월 패키지 업데이트 `gnome-remote-desktop 46.3-0ubuntu1.2`에서 지속되는 headless 세션을 백포트했다는 보고도 있어요. 이건 하나도 직접 테스트하지 않았어요. 서버라면 지금은 xrdp와 XFCE 조합이 더 예측하기 쉬워요.

## VNC가 더 나은 경우

물리 화면에 떠 있는 내용을 그대로 봐야 하거나, 대상이 Wayland라서 바꿀 수 없다면 VNC를 고르세요. xrdp를 쓰는 RDP는 기본적으로 사용자마다 별도 세션을 주고, VNC는 보통 하나의 데스크톱을 그대로 미러링해요. 둘의 차이는 [VNC와 RDP 비교](/blogs/vnc-vs-rdp)에서 정리했어요.

## 에이전트로 테스트하기

로그인이 되면, 같은 세션에서 데스크톱 제어용 MCP 서버를 돌릴 수 있어요. 디스플레이가 xrdp 세션 안에 있으니, 서버도 그 세션 안의 터미널에서 시작하세요([Linux MCP 서버 설정](/blogs/linux-mcp-server-ubuntu-desktop-control)). 그런 다음 에이전트에게 이렇게 시켜요.

```text
Using the linux-vm MCP server:
1. Call get_app_state and take a screenshot.
2. List windows and tell me which desktop environment is running.
3. Open the file manager and create a folder named rdp-test on the Desktop.
4. Take a screenshot and report pass or fail.
```

버그 리포트용으로 실행 과정을 녹화하고 싶다면 [Subclip](subclip:inline-remote-session-clip)이 있어요. MCP 서버를 연결할 수 있는 AI 영상 편집기라서 화면 녹화를 짧은 클립으로 편집할 수 있어요.

## 문제 해결

| 증상 | 원인 | 해결 방법 |
|---|---|---|
| 로그인 후 검은 화면이 나오고 연결이 끊김 | 세션 시작에 실패했거나 데스크톱이 GNOME임 | `~/.xsession`으로 XFCE 사용, `~/.xsession-errors`와 `/var/log/xrdp-sesman.log` 확인 |
| 로컬에도 로그인해 있을 때만 검은 화면 | 같은 사용자가 이미 콘솔에 로그인해 있음 | 로컬 세션에서 로그아웃하거나 다른 사용자 사용 |
| 연결이 안 되거나 시간 초과 | xrdp가 안 돌고 있거나, IP가 틀렸거나, `ufw`가 3389를 막음 | `systemctl status xrdp`, `sudo ufw allow 3389/tcp` |
| 로그인 화면은 뜨는데 자격 증명을 계속 다시 물어봄 | 비밀번호가 틀렸거나 `~/.xsession` 소유자가 다른 사용자임 | 올바른 사용자로 `.xsession` 단계를 다시 실행 |
| `Oh no! Something has gone wrong`(GNOME) | xrdp 환경에서 GNOME 세션을 시작할 수 없음 | XFCE 사용. 이 문구는 자주 보고되지만 직접 재현하지는 않았음 |
| "Authentication required to create a color managed device" 프롬프트가 계속 뜸 | polkit colord 규칙 | Ubuntu의 xrdp에서 흔히 보고됨. polkit 규칙으로 해결된다는데 직접 확인하지 못함 |
| xrdp 로그에 인증서 또는 키 권한 오류 | `xrdp`가 TLS 키를 읽지 못함 | `sudo adduser xrdp ssl-cert` 실행 후 xrdp 재시작 |
| 클립보드가 동기화되지 않음 | 세션 도우미가 멈춤 | 로그아웃했다가 다시 로그인, Windows App의 클립보드 설정 확인 |

## 보안

RDP는 완전한 대화형 로그인을 열어 두는 거예요. 그 안에서 돌아가는 데스크톱 제어용 MCP 서버는 클릭하고, 입력하고, 파일을 읽을 수 있어요. 둘 다 외부에 노출하지 마세요.

- 복원할 수 있는 스냅샷을 만든 VM에서, 쓰고 버릴 Ubuntu 사용자를 쓰세요.
- 공유기에서 3389 포트를 포워딩하거나 인터넷에 열지 마세요. RDP는 흔한 공격 대상이에요.
- 다른 네트워크에서 접속해야 한다면 터널을 쓰세요. `ssh -N -L 3390:127.0.0.1:3389 user@IP`를 실행한 다음, Windows App에서 `127.0.0.1:3390`으로 접속해요.
- 강한 비밀번호를 쓰고, VM에는 SSH 키, 브라우저 세션, 토큰을 두지 마세요.
- 세션 안의 MCP 서버는 `127.0.0.1`에 바인딩하세요.

## 자주 묻는 질문

### Mac에서 Linux로 원격 데스크톱 연결은 어떻게 하나요?
Ubuntu에 `xrdp`를 설치하고 XFCE 세션을 설정한 다음, Mac의 Windows App에서 Ubuntu IP로 접속하세요. Ubuntu 사용자 이름과 비밀번호로 로그인해요.

### Windows App은 xrdp와 같이 쓸 수 있나요?
Windows App은 RDP로 원격 PC에 접속하고, xrdp도 RDP를 지원해요. Microsoft는 Windows 대상으로만 문서화했기 때문에, Linux에서 쓰는 건 공식 문서가 아니라 커뮤니티에서 확인된 방식이에요.

### xrdp에서 검은 화면이 나오는 이유는 뭔가요?
흔한 원인은 xrdp 안에서 데스크톱이 시작되지 않는 경우(대개 GNOME)이거나, 같은 사용자가 로컬에도 로그인해 있는 경우예요. `~/.xsession`으로 XFCE를 쓰고, 콘솔 세션에서는 로그아웃하세요.

### xrdp에는 XFCE와 GNOME 중 뭘 쓰는 게 좋나요?
XFCE로 시작하세요. 더 가볍고 xrdp에서도 더 예측하기 쉬워요. GNOME도 되는 환경이 있지만, 검은 화면 사례는 대부분 GNOME에서 나와요.

### xrdp는 어떤 포트를 쓰나요?
TCP 3389예요. `ufw`에서는 신뢰할 수 있는 주소에만 열거나, SSH로 터널링하세요.

## 다음 단계

안전한 접속을 위해 [Mac에서 Linux VM에 SSH로 접속하기](/blogs/ssh-into-linux-vm-from-mac)를 함께 보시고, 에이전트가 데스크톱을 직접 조작하게 하려면 [Linux MCP 서버 가이드](/blogs/linux-mcp-server-ubuntu-desktop-control)를 읽어 보세요. headless 테스트 대상은 [가상 머신 가이드](/blogs/virtual-machine-mcp-server-linux-test-automation)에, 프로토콜 선택은 [VNC와 RDP 비교](/blogs/vnc-vs-rdp)에 정리해 뒀어요.

원격 접속 가이드를 발행하고 있다면 [Rankizz](rankizz:inline-guide-tracking)로 순위와 AI 검색 인용을 추적할 수 있어요.
