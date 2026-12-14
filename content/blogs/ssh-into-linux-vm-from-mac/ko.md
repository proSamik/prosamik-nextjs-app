---
title: Mac에서 Linux VM으로 SSH 접속하는 방법
seoTitle: Mac에서 Linux VM SSH 접속 방법: 키 인증부터 터널까지
description: Ubuntu에 OpenSSH를 설치하고 VM IP를 확인한 뒤, macOS에서 ed25519 키로 로그인해요. sshd 보안 설정과 localhost MCP 서버로 터널링하는 방법까지 정리했어요.
category: 원격 접속
publishedAt: 2026-11-18T01:33:18+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 11
readTime: 8 min
primaryKeyword: mac ssh linux 접속
keywords: [mac에서 linux vm ssh 접속, ubuntu openssh-server 설치, ssh-copy-id mac, ssh 터널 mcp, utm ubuntu ssh, ssh config mac]
related: [linux-mcp-server-ubuntu-desktop-control, utm-mcp-server-linux-test-automation, ssh-into-windows-vm-from-mac, rdp-from-mac-to-linux]
subclipBlurb: Subclip은 MCP 서버를 연결할 수 있는 AI 영상 편집기예요. 원격 Linux 세션의 터미널과 데스크톱 화면 녹화를 짧은 설명 영상으로 만들 때 유용해요.
rankizzBlurb: Rankizz는 웹 앱, REST API, MCP로 키워드 순위와 AI 검색 인용을 추적해요. 이런 가이드가 검색에 잘 노출되는지 확인할 수 있어요.
---

이 글에서는 갓 설치한 Ubuntu 머신에서 시작해 Mac에서 `ssh linux-vm` 한 줄로 접속하는 데까지 가요. 비밀번호 없이 키로 로그인하고, localhost에서만 열려 있는 MCP 서버까지 SSH 터널로 연결해요. UTM 게스트, 다른 VM, 전용 Ubuntu 머신 모두 똑같이 적용돼요.

명령어는 Ubuntu의 OpenSSH 문서와 표준 OpenSSH 도구를 기준으로 했고, 2026-11-17에 확인했어요. Linux VM에서 직접 실행해 보지는 않았어요. 제가 실제로 해본 건 Windows 11 UTM 게스트에 SSH로 접속하는 거였고, 그 내용은 [Mac에서 Windows VM으로 SSH 접속하는 방법](/blogs/ssh-into-windows-vm-from-mac)에 있어요.

![다이어그램: Mac에서 MCP 클라이언트나 curl이 http://127.0.0.1:5200/mcp를 호출해요. ssh -N -L이 Mac의 포트 5200을 포트 22의 SSH로 Ubuntu VM의 ssh.service에 넘기고, ssh.service는 드롭인 파일에 PasswordAuthentication no를 넣은 뒤로 키만 받아요. 터널은 VM 루프백 127.0.0.1:5200에서 끝나고, 거기서 computer-use-linux가 Bearer 토큰과 함께 대기해요. 네트워크에서 닿는 건 포트 22뿐이에요.](https://cdn.prosamik.com/blogs/ssh-into-linux-vm-from-mac/ssh-linux-vm-localhost-tunnel-diagram-20261214.webp)

## 빠른 답변

1. Ubuntu에서: `sudo apt install -y openssh-server && sudo systemctl enable --now ssh`
2. IP 확인: `ip -br addr`
3. Mac에서: `ssh-keygen -t ed25519` 실행 후 `ssh-copy-id user@IP`
4. `ssh user@IP`로 로그인
5. `/etc/ssh/sshd_config.d/`에 파일을 만들어 비밀번호 로그인 끄기
6. MCP 서버로 터널링: `ssh -N -L 5200:127.0.0.1:5200 user@IP`

## 1단계: Ubuntu에 SSH 서버 설치하기

Ubuntu Desktop에는 SSH 서버가 기본으로 들어 있지 않을 때가 있어요. 설치하고 부팅 시 자동으로 시작하게 설정해요. Ubuntu에서 서비스 이름은 `sshd`가 아니라 `ssh`예요.

```bash
sudo apt update
sudo apt install -y openssh-server
sudo systemctl enable --now ssh
systemctl status ssh --no-pager
```

`active (running)`이 보이면 정상이에요. 나중에 로그인할 때 `Connection refused`가 뜬다면 대부분 이 단계가 원인이에요.

## 2단계: VM IP 주소 확인하기

```bash
ip -br addr
```

상태가 `UP`이고 `192.168.x.x/24` 같은 주소가 붙은 줄을 찾으세요. UTM의 Shared Network에서는 보통 게스트가 `192.168.x.x` 대역을 써요. 제 Windows 게스트도 사설 `192.168.x.x` 주소였어요. Mac에서 `utmctl ip-address "Ubuntu"`를 실행해도 되는데, UTM 문서에 나와 있지만 출력 형식은 확인하지 못했어요. UTM 네트워크 문서에 따르면 Shared Network에서는 호스트와 게스트가 서로 직접 통신할 수 있어요. Host Only 네트워크는 인터넷이 막히고, Bridged는 VM을 LAN에 바로 연결해요.

## 3단계: Mac에서 SSH로 접속하기

macOS에는 `ssh`가 기본으로 들어 있어요. 사용자 이름은 Ubuntu에서 만든 걸 쓰면 돼요.

```bash
ssh <user>@<vm-ip>
```

처음 접속하면 핑거프린트 확인 메시지가 떠요. `Are you sure you want to continue connecting (yes/no/[fingerprint])?`라고 물으면 `yes`를 입력하세요. 그다음 비밀번호를 입력하면 Ubuntu 셸 프롬프트가 나와요.

## 4단계: 키 인증으로 바꾸기

키는 비밀번호보다 안전하고, 도구들이 프롬프트 없이 접속할 수 있게 해줘요. Ubuntu 문서도 ed25519를 권장해요.

Mac에서 실행하세요.

```bash
ssh-keygen -t ed25519 -C "mac-to-linux-vm"
ssh-copy-id <user>@<vm-ip>
ssh <user>@<vm-ip>
```

마지막 명령은 계정 비밀번호를 묻지 않고 바로 로그인돼야 해요. 키에 패스프레이즈를 설정했다면 그건 물어볼 수 있어요. 그래도 비밀번호를 묻는다면 VM의 `~/.ssh/authorized_keys`에 다른 사용자의 쓰기 권한이 없는지 확인하세요. `chmod go-w ~/.ssh/authorized_keys`로 해결할 수 있어요.

## 5단계: `~/.ssh/config`에 짧은 별칭 만들기

```text
Host linux-vm
    HostName <vm-ip>
    User <user>
    IdentityFile ~/.ssh/id_ed25519
    ServerAliveInterval 30
```

이제 `ssh linux-vm`만 입력하면 돼요. UTM 게스트 주소는 재부팅 후 바뀔 수 있으니, 연결이 타임아웃되면 `HostName`을 업데이트하세요.

## 6단계: scp와 rsync로 파일 복사하기

```bash
scp ./app-build.tar.gz linux-vm:~/
rsync -avz --progress ./testdata/ linux-vm:~/testdata/
scp linux-vm:~/shots/final.png ./
```

`rsync`는 바뀐 파일만 보내서 테스트 데이터를 반복해서 올릴 때 더 좋아요. 둘 다 같은 SSH 키를 써요.

## 7단계: 방화벽은 필요할 때만 열기

Ubuntu에서는 보통 `ufw`가 꺼져 있어요. 먼저 확인해 보세요.

```bash
sudo ufw status
```

`active`라면 다른 작업보다 먼저 SSH를 허용하세요. 그렇지 않으면 스스로 접속이 막힐 수 있어요.

```bash
sudo ufw allow OpenSSH
```

SSH 터널을 쓰면 MCP 포트는 전혀 열 필요가 없어요.

## 8단계: 키 로그인이 되면 비밀번호 로그인 끄기

반드시 다른 터미널에서 키 로그인이 되는지 확인한 뒤에 하세요. Ubuntu 문서는 drop-in 파일을 사용하는데, Ubuntu가 맨 위에서 `sshd_config.d/*.conf`를 포함하고 OpenSSH가 처음 읽은 값을 쓰기 때문에 `sshd_config`보다 우선해요.

```bash
echo "PasswordAuthentication no" | sudo tee /etc/ssh/sshd_config.d/50-no-password.conf
sudo sshd -t
sudo systemctl restart ssh
```

설정이 올바르면 `sshd -t`는 아무것도 출력하지 않아요. 새 로그인이 성공할 때까지 현재 세션은 닫지 마세요. 선택 사항으로 `PermitRootLogin no`와 `AllowUsers <user>` 줄도 추가할 수 있어요.

## 9단계: localhost의 MCP 서버로 터널링하기

데스크톱 제어용 MCP 서버는 VM 안의 `127.0.0.1`에서만 열어 두는 게 좋아요. 로컬 포트 포워딩을 쓰면 네트워크에 아무것도 열지 않고도 Mac에서 접근할 수 있어요. 예를 들어 `computer-use-linux`를 `--listen 127.0.0.1:5200`으로 실행 중이라면([설정 방법은 여기](/blogs/linux-mcp-server-ubuntu-desktop-control)) Mac에서 이렇게 실행해요.

```bash
ssh -N -L 5200:127.0.0.1:5200 linux-vm
```

`-N`은 원격 명령을 실행하지 않는다는 뜻이고, `-L`은 Mac의 5200번 포트를 VM 루프백의 5200번 포트로 전달해요. 이 명령은 켜 둔 채로 두세요. 다른 Mac 터미널에서 다음을 실행해요.

```bash
curl -i http://127.0.0.1:5200/mcp
```

업스트림 설명에 따르면 Bearer 토큰 없이 요청하면 `401`이 돌아오는데, 터널이 서버까지 닿았다는 뜻이에요. 그다음 MCP 클라이언트가 `http://127.0.0.1:5200/mcp`를 바라보게 하고 Bearer 헤더를 붙이세요. 한 줄로 줄이고 싶다면 `linux-vm` 호스트 항목에 `LocalForward 5200 127.0.0.1:5200`을 추가하고 `ssh -N linux-vm`으로 실행하면 돼요.

원리상으로는 `ssh user@host computer-use-linux mcp`를 stdio 실행 방식으로 쓸 수도 있어요. 하지만 데스크톱 제어 서버는 데스크톱 세션의 `DISPLAY`와 D-Bus 환경 변수가 필요해서, 실제로 동작하는지는 확인하지 못했어요.

## 문제 해결

| 증상 | 원인 | 해결 방법 |
|---|---|---|
| `ssh: connect to host <vm-ip> port 22: Connection refused` | `openssh-server`가 없거나 중지됨 | `sudo apt install openssh-server`, `sudo systemctl enable --now ssh` |
| `ssh: connect to host ... port 22: Operation timed out` | IP가 틀렸거나, VM이 꺼져 있거나, `ufw`가 막음 | `ip -br addr` 다시 확인, `sudo ufw allow OpenSSH` |
| `Unit ssh.service could not be found` | `openssh-server`가 설치되지 않음 | `sudo apt install openssh-server` (Ubuntu에서 유닛 이름은 `ssh`) |
| `Permission denied (publickey)` | 키가 설치되지 않았거나 권한이 잘못됨 | `ssh-copy-id`, `chmod 700 ~/.ssh`, `chmod 600 ~/.ssh/authorized_keys` |
| `REMOTE HOST IDENTIFICATION HAS CHANGED!` | VM을 다시 만들었거나 IP가 재사용됨 | `ssh-keygen -R <vm-ip>` 실행 후 다시 접속 |
| `bind [127.0.0.1]:5200: Address already in use` | 로컬 포트가 이미 사용 중 | 다른 로컬 포트 사용 (예: `-L 5201:127.0.0.1:5200`) |
| 터널은 되는데 `curl`이 멈춤 | MCP 서버가 실행 중이 아님 | 데스크톱 세션에서 서버 시작 |
| 보안 설정 후 접속이 막힘 | 비밀번호 인증을 껐는데 쓸 수 있는 키가 없음 | UTM의 VM 콘솔로 들어가 drop-in 파일 수정 |

## 보안

SSH는 셸 전체 권한을 주기 때문에 꼭 단단히 잠가야 해요. 그 뒤에 데스크톱 제어 MCP가 있다면 클릭, 입력, 파일 읽기까지 할 수 있어요.

- 일회용 사용자와 되돌릴 수 있는 스냅샷이나 클론을 쓰세요.
- VM에는 실제 SSH 키, 클라우드 자격 증명, 브라우저 세션을 두지 마세요.
- 키 로그인이 되면 비밀번호 로그인을 끄고, 키에는 패스프레이즈를 설정하세요.
- 22번 포트나 MCP 포트를 공유기나 인터넷으로 포워딩하지 마세요.
- MCP 서버는 `127.0.0.1`에 바인딩하고 `-L`로만 접근하세요.
- `-L 0.0.0.0:...`이나 `-g`는 쓰지 마세요. 포워딩한 포트가 네트워크에 노출돼요.

## 자주 묻는 질문

### Mac에서 Linux VM으로 SSH 접속하려면 어떻게 해요?
VM에 `openssh-server`를 설치하고 `ip -br addr`로 IP를 확인한 다음, macOS 터미널에서 `ssh user@IP`를 실행하세요. 키 로그인으로 바꾸려면 `ssh-copy-id`를 쓰면 돼요.

### Ubuntu에서 SSH 서비스 이름은 뭐예요?
`ssh`(`ssh.service`)예요. Ubuntu 공식 문서처럼 `sudo systemctl enable --now ssh`를 쓰면 돼요.

### UTM VM이 왜 192.168.x.x 주소를 쓰나요?
UTM의 Shared Network 모드는 호스트가 직접 라우팅하는 네트워크에 게스트를 두는데, 그 대역이 전형적으로 이 범위예요. UTM 문서에 모드 설명은 있지만 대역까지는 적혀 있지 않아요.

### Mac에서 localhost의 MCP 서버에 접근할 수 있나요?
네, `ssh -N -L 5200:127.0.0.1:5200 user@IP`를 실행하면 돼요. 그러면 Mac의 클라이언트는 `http://127.0.0.1:5200/mcp`를 쓰면 돼요.

### 비밀번호 로그인은 켜 둬도 되나요?
키 로그인이 되면 끄세요. `ssh`를 재시작하기 전에 새 세션에서 로그인되는지 먼저 확인하세요.

## 다음 단계

서버 설정은 [Linux MCP 서버 가이드](/blogs/linux-mcp-server-ubuntu-desktop-control)를 보거나 [UTM 가이드](/blogs/utm-mcp-server-linux-test-automation)를 따라 해 보세요. 데스크톱 화면을 직접 보고 싶다면 [Mac에서 Linux로 RDP 접속하기](/blogs/rdp-from-mac-to-linux)를 쓰면 돼요.

이런 가이드를 쓰고 있다면 [Rankizz](rankizz:inline-guide-tracking)로 순위와 AI 검색 인용을 추적해 보세요.
