---
title: Mac에서 Windows VM으로 SSH 접속하는 방법 (Windows 11 OpenSSH Server)
seoTitle: Mac에서 Windows VM SSH 접속하기: OpenSSH Server 설정
description: Windows 11 VM에 OpenSSH Server를 설치하고, 설치가 멈추는 문제와 관리자 키 함정을 해결해요. 그다음 Mac에서 SSH로 MCP 서버를 재시작하고 로그를 확인해요.
category: 원격 접속
publishedAt: 2026-11-18T01:32:53+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 10
readTime: 9 min
primaryKeyword: mac에서 windows ssh 접속
keywords: [mac에서 windows ssh 접속, windows 11 openssh server, administrators_authorized_keys, windows vm ssh, mac windows scp, sshd 서비스를 찾을 수 없음]
related: [windows-mcp-server-for-mac-utm-vm, utm-mcp-server-windows-test-automation, ssh-into-linux-vm-from-mac, rdp-from-mac-to-linux]
subclipBlurb: Subclip은 MCP 서버를 연결할 수 있는 AI 영상 편집기예요. 원격 디버깅 과정을 녹화해서 짧은 설명 영상으로 만들고 싶을 때 쓰기 좋아요.
rankizzBlurb: Rankizz는 내가 올린 가이드의 검색 순위와 AI 검색 인용 여부를 추적해 줘요. 웹 앱, REST API, MCP 서버로 쓸 수 있어요.
---

이 글에서는 Mac 터미널에서 SSH로 Windows 11 VM에 들어가고, 키 로그인까지 설정해요. 그러면 VM 창을 열지 않고도 Windows MCP 서버를 재시작하고 로그를 볼 수 있어요. 필요한 건 Mac에서 접근할 수 있는 Windows 11 VM(제 환경은 UTM VM이고, 기본 공유 네트워크의 `192.168.x.x` 주소예요)과, VM 안의 관리자 PowerShell이에요. 솔직하게 먼저 말씀드리면, 제 VM에서는 OpenSSH Server 설치가 멈춰 버렸고, 제 메모에도 설치가 끝났다는 기록이 없어요. 그래서 설치 부분은 공식 문서에 나온 단계를 그대로 적었고, 그 뒤에 바로 이 멈춤 현상을 다루는 문제 해결 섹션을 따로 뒀어요. 명령어는 Microsoft의 OpenSSH 문서에서 가져왔어요.

![다이어그램: Mac에서는 ed25519 키와 ~/.ssh/config의 winvm 항목으로 ssh winvm이 포트 22에 접속해요. Windows 11 VM에서는 OpenSSH-Server-In-TCP 방화벽 규칙을 지나 sshd 서비스에 닿고, 기본 셸인 PowerShell로 windows-mcp-server 작업을 다시 시작하고 server.log를 읽어요. 공개 키는 관리자 계정이면 administrators_authorized_keys에, 아니면 사용자의 authorized_keys에 넣어요.](https://cdn.prosamik.com/blogs/ssh-into-windows-vm-from-mac/ssh-windows-vm-openssh-keys-diagram-20261214.webp)

## 빠른 답변

1. Windows의 관리자 PowerShell에서 `Add-WindowsCapability -Online -Name OpenSSH.Server~~~~0.0.1.0`을 실행해요.
2. `Start-Service sshd`를 실행한 다음 `Set-Service -Name sshd -StartupType 'Automatic'`을 실행해요.
3. 방화벽 규칙 `OpenSSH-Server-In-TCP`가 있는지 확인해요(설치할 때 보통 자동으로 만들어져요).
4. Mac에서 `ssh <windows-user>@<vm-ip>`를 실행하고, 호스트 키를 수락한 뒤 비밀번호를 입력해요.
5. 키 로그인으로 바꿔요. 관리자 계정이라면 공개 키를 `C:\ProgramData\ssh\administrators_authorized_keys`에 넣고, `icacls`로 권한을 잠가요.
6. `~/.ssh/config`에 항목을 추가해서 `ssh winvm`만 입력하면 접속되게 해요.

## 환경

| 항목 | 값 |
|---|---|
| 호스트 | MacBook, macOS, 기본 OpenSSH 클라이언트 |
| 게스트 | UTM의 Windows 11 ARM64, 공유 네트워크(`192.168.x.x` 주소) |
| Windows OpenSSH | 선택적 기능 `OpenSSH.Server~~~~0.0.1.0` |
| MCP 서버 | windows-mcp, 예약 작업 `windows-mcp-server` |

## 1단계: 설치된 항목 확인하기

먼저 OpenSSH Server가 이미 있는지 확인해요. 관리자 권한 PowerShell에서 실행해요.

```powershell
Get-WindowsCapability -Online | Where-Object Name -like 'OpenSSH*'
```

제 VM에서는 클라이언트는 설치돼 있고 서버는 없다고 나왔어요.

```text
Name  : OpenSSH.Client~~~~0.0.1.0
State : Installed

Name  : OpenSSH.Server~~~~0.0.1.0
State : NotPresent
```

## 2단계: OpenSSH Server 설치하기

서버는 Windows 기능으로 설치해요. Microsoft 문서에 나온 명령어는 이거예요.

```powershell
Add-WindowsCapability -Online -Name OpenSSH.Server~~~~0.0.1.0
```

문서에 나온 예상 출력이에요.

```text
Path          :
Online        : True
RestartNeeded : False
```

제 VM에서는 이 명령어가 진행률 표시줄에서 오랫동안 멈춰 있었어요. 이 기능은 Windows Update로 내려받기 때문에 멈출 수 있어요. GUI로 하려면 **설정, 시스템, 선택적 기능, 기능 보기, OpenSSH Server, 추가** 순서로 들어가요(Microsoft 문서는 Windows 11에서 "선택적 기능"으로 검색하라고 안내해요). 멈췄다면 "문제 해결"로 가세요. 1단계 확인에서 `Installed`가 나올 때까지는 다음으로 넘어가지 마세요.

## 3단계: sshd 시작하고 방화벽 열기

기능이 설치되기 전에 서비스를 시작하면 실패해요. 저는 `Start-Service sshd`를 너무 일찍 실행해서 아래 오류를 봤는데, 설치가 아직 끝나지 않았다는 뜻일 뿐이에요.

```text
Cannot find any service with service name 'sshd'
```

설치가 끝났다면 Microsoft 문서의 명령어를 실행해요.

```powershell
Start-Service sshd
Set-Service -Name sshd -StartupType 'Automatic'

if (!(Get-NetFirewallRule -Name "OpenSSH-Server-In-TCP" -ErrorAction SilentlyContinue)) {
    New-NetFirewallRule -Name 'OpenSSH-Server-In-TCP' -DisplayName 'OpenSSH Server (sshd)' -Enabled True -Direction Inbound -Protocol TCP -Action Allow -LocalPort 22
}
```

문서에 따르면 서버를 설치할 때 22번 포트용 규칙이 자동으로 만들어져요. `if` 블록은 규칙이 없을 때를 대비한 안전장치예요.

## 4단계: Mac에서 비밀번호로 접속하기

먼저 비밀번호로 접속해서 서비스가 잘 동작하는지 확인해요. Windows 계정 이름과 VM IP를 사용해요(IP는 Windows에서 `ipconfig`로 볼 수 있어요).

```bash
ssh <windows-user>@<vm-ip>
```

호스트 키를 신뢰할지 묻고, 그다음 비밀번호를 물어봐요. 문서에 따르면 기본 셸은 Windows 명령 프롬프트라서 `<user>@<pc-name> C:\Users\<user>>` 같은 프롬프트가 보여요. Microsoft 계정을 쓰면 사용자 이름이 이메일과 다를 수 있으니, Windows에서 `whoami`로 확인하세요.

## 5단계: PowerShell을 기본 셸로 바꾸기

`Get-Content` 같은 명령어를 바로 쓰고 싶다면 SSH 기본 셸을 PowerShell로 바꿔요. 문서에서는 `HKLM:\SOFTWARE\OpenSSH` 아래에 문자열 값 `DefaultShell`을 설정하라고 해요. 관리자 PowerShell에서 실행해요.

```powershell
New-ItemProperty -Path "HKLM:\SOFTWARE\OpenSSH" -Name DefaultShell -Value "C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe" -PropertyType String -Force
```

서버에만 적용되는 설정이고, 새 세션부터 반영돼요.

## 6단계: 키 로그인 설정하기

키를 쓰면 비밀번호를 입력하지 않아도 되고, 스크립트에서도 접속할 수 있어요. Mac에서 키가 없다면 하나 만들어요.

```bash
ssh-keygen -t ed25519
```

공개 키를 어디에 두느냐는 계정 종류에 따라 달라요. 일반 사용자는 `C:\Users\<user>\.ssh\authorized_keys`를 써요. Administrators 그룹 구성원은 달라요. Microsoft 문서에 따르면 관리자용 파일은 `C:\ProgramData\ssh\administrators_authorized_keys`이고, 사용자별 파일에 둔 키는 관리자에게는 무시돼요. 키 로그인이 조용히 비밀번호 입력으로 돌아가는 이유는 대개 이거예요.

Mac에서 키를 복사해요.

```bash
scp ~/.ssh/id_ed25519.pub <windows-user>@<vm-ip>:C:/Users/<windows-user>/mykey.pub
```

그다음 Windows의 관리자 PowerShell에서 키를 추가하고 권한을 고쳐요. 문서의 명령어를 로컬 파일에 맞게 바꾼 거예요.

```powershell
Add-Content -Force -Path "$env:ProgramData\ssh\administrators_authorized_keys" -Value (Get-Content "$env:USERPROFILE\mykey.pub")
icacls.exe "$env:ProgramData\ssh\administrators_authorized_keys" /inheritance:r /grant "Administrators:F" /grant "SYSTEM:F"
Remove-Item "$env:USERPROFILE\mykey.pub"
```

문서에 따르면 이 파일에는 `SYSTEM`과 `Administrators` 항목만 있어야 하고, `SYSTEM`에는 모든 권한이 있어야 해요. 영어가 아닌 Windows에서는 그룹 이름이 다르기 때문에, 문서는 Administrators에 SID 형식인 `*S-1-5-32-544`를 쓰라고 권해요. 참고로 제 VM은 설치가 끝나지 않아서, 이 키 설정은 직접 실행해 보지 못했어요.

## 7단계: SSH config 항목 추가하기

config 항목을 만들어 두면 명령어가 짧아져요. Mac에서 `~/.ssh/config`를 편집해요.

```text
Host winvm
    HostName <vm-ip>
    User <windows-user>
    IdentityFile ~/.ssh/id_ed25519
```

이제 `ssh winvm`이 되고, `scp file.txt winvm:C:/Users/<windows-user>/`도 돼요. 부팅할 때마다 VM IP가 바뀐다면 여기 `HostName`을 업데이트하세요.

## 8단계: SSH로 MCP 서버 관리하기

제가 SSH를 쓰고 싶었던 이유가 바로 이거예요. Mac에서 Windows MCP 서버를 재시작하고 로그를 읽는 거죠. 기본 셸이 PowerShell이라면 아래 명령어를 그대로 실행할 수 있어요. 작업 이름과 로그 경로는 제 VM에서 `windows-mcp install` 명령어가 만든 것들이에요.

```bash
ssh winvm 'Get-ScheduledTask -TaskName "windows-mcp-server"'
ssh winvm 'Stop-ScheduledTask -TaskName "windows-mcp-server"; Start-ScheduledTask -TaskName "windows-mcp-server"'
ssh winvm 'Get-Content "$env:USERPROFILE\.windows-mcp\server.log" -Tail 50'
ssh winvm 'Get-Content "$env:USERPROFILE\.windows-mcp\server.error.log" -Tail 50'
```

그다음 Mac에서 확인해요. `curl -v http://<vm-ip>:8000/mcp`가 `400 Bad Request: Missing session ID`를 돌려주면 정상이에요. 서버 설정 전체는 [Windows MCP 서버 가이드](/blogs/windows-mcp-server-for-mac-utm-vm)에 있어요. 문서에서 하나 주의할 점이 있어요. 키 인증으로 연 세션에는 사용자 자격 증명이 없어서, 그 세션에서 외부로 내 계정으로 인증할 수는 없어요. 위 명령어들에는 문제없어요. 예약 작업은 대화형 세션과 다르게 동작할 수 있으니, 결과는 `curl`로 확인하세요.

## 문제 해결

| 증상 | 원인 | 해결 방법 |
|---|---|---|
| `Add-WindowsCapability`가 진행률 표시줄에서 멈춤 | 선택적 기능이 Windows Update로 내려받아져서 멈추거나 느려질 수 있음 | 몇 분 기다려 보세요. 대신 선택적 기능 화면에서 설치해 보세요. `Test-NetConnection windowsupdate.microsoft.com -Port 443`으로 연결을 확인해요. 계속 실패하면 업데이트 서비스를 초기화하거나 아래 포터블 버전을 써요. |
| `Cannot find any service with service name 'sshd'` | 서버 기능이 아직 설치되지 않음 | 1단계 확인을 다시 실행해요. `Installed`가 나온 뒤에 서비스를 시작하세요. |
| Mac에서 `Connection refused` | `sshd`가 실행 중이 아님 | Windows에서 `Start-Service sshd`를 실행해요. |
| `ssh`가 멈췄다가 시간 초과 | 방화벽 규칙이 없거나 IP가 틀림 | `OpenSSH-Server-In-TCP` 규칙을 확인하고, `ipconfig`로 IP를 확인해요. |
| 키를 설정했는데도 비밀번호를 물어봄(관리자 계정) | 키가 사용자 파일에 있거나 `icacls` 권한이 잘못됨 | `C:\ProgramData\ssh\administrators_authorized_keys`를 쓰고 `icacls` 명령어를 실행해요. |
| 명령어가 `'Get-Content' is not recognized`를 출력 | 기본 셸이 아직 `cmd.exe`임 | 5단계처럼 `DefaultShell`을 설정해요. |

마지막 네 줄은 Microsoft 문서와 일반적인 경험에서 가져온 내용이고, 제가 직접 겪은 오류는 아니에요.

선택적 기능이 끝내 설치되지 않는다면 다른 방법도 있어요. Microsoft가 관리하는 포터블 OpenSSH인 [Win32-OpenSSH](https://github.com/PowerShell/Win32-OpenSSH/releases)예요. 릴리스 페이지에 `OpenSSH-ARM64.zip`과 `OpenSSH-Win64.zip`, 그리고 MSI 설치 파일이 있어요. 저는 설치해 보지 않았어요. 쓰기 전에 프로젝트 위키에서 서비스 등록 방법을 확인하세요.

## 보안

SSH는 VM의 셸 전체에 접근할 수 있게 해서, MCP 서버보다 훨씬 강한 권한을 줘요. 22번 포트는 UTM 공유 네트워크 안에만 두고, 공유기에서 포트 포워딩하지 마세요. 키 로그인을 쓰고, 키로 접속이 되면 `C:\ProgramData\ssh\sshd_config`에서 비밀번호 로그인을 끄는 것도 고려해 보세요(편집한 뒤에는 `sshd`를 재시작해요). 평소 쓰는 계정 말고 일회용 Windows 사용자를 쓰세요. 뭔가 바꾸기 전에는 스냅숏을 찍어 두고요. 끄고 싶다면 `Stop-Service sshd`, `Set-Service -Name sshd -StartupType 'Disabled'`를 실행하고, `Disable-NetFirewallRule -Name 'OpenSSH-Server-In-TCP'`로 방화벽 규칙도 비활성화해요. 그리고 다른 글에서 다룬 MCP 서버는 8000번이라는 별도 포트를 쓰고, `--allow-insecure-remote`로 시작했다면 인증이 전혀 없다는 점도 기억하세요.

## 에이전트로 테스트하기

에이전트가 Mac에서 셸 명령어를 실행할 수 있다면, SSH config 항목을 넘겨줄 수 있어요. 아래를 붙여 넣으세요.

```text
Using only the shell and the SSH host alias "winvm":
1. Run: ssh winvm 'Get-ScheduledTask -TaskName "windows-mcp-server"' and report its State.
2. Run: ssh winvm 'Get-Content "$env:USERPROFILE\.windows-mcp\server.error.log" -Tail 20' and summarise any errors.
3. If the task is not Running, run Start-ScheduledTask for it over SSH, wait 10 seconds,
   then run: curl -s -o /dev/null -w "%{http_code}" http://<vm-ip>:8000/mcp
   and report whether the code is 400.
Do not change any other setting on the VM.
```

## 자주 묻는 질문

### Windows 11에서 SSH는 어떻게 켜나요?

OpenSSH Server 선택적 기능을 설치한 다음, `sshd` 서비스를 시작하고 자동 시작으로 설정해요. PowerShell에서는 `Add-WindowsCapability -Online -Name OpenSSH.Server~~~~0.0.1.0`을 실행하고 이어서 `Start-Service sshd`를 실행하면 돼요.

### Windows에서 키 로그인인데 왜 계속 비밀번호를 물어보나요?

관리자 계정이라면 Windows는 사용자 폴더의 파일이 아니라 `C:\ProgramData\ssh\administrators_authorized_keys`를 읽어요. 이 파일은 권한도 `Administrators`와 `SYSTEM`으로만 제한해야 하고, `icacls`로 설정해요.

### sshd 서비스를 왜 찾을 수 없나요?

OpenSSH Server 기능이 설치되지 않았기 때문이에요. `Get-WindowsCapability -Online | Where-Object Name -like 'OpenSSH*'`로 확인해 보세요. 서버가 `Installed`로 나와야 해요.

### Mac에서 Windows로 scp로 파일을 복사할 수 있나요?

네, 돼요. SSH가 연결되면 `scp file.txt winvm:C:/Users/<user>/`로 파일을 복사할 수 있어요. Windows 경로에는 슬래시를 쓰세요.

### Windows의 SSH를 인터넷에 공개해도 되나요?

아니요. 호스트 전용 또는 공유 VM 네트워크 안에서만 쓰세요. 일회용 테스트 VM이라도 22번 포트를 포워딩하면 안 돼요.

## 다음 단계

SSH가 되면 Mac에서 MCP 서버를 재시작하고 디버깅할 수 있어요. 서버 설정은 [Mac에서 Windows MCP 서버 설정하는 방법](/blogs/windows-mcp-server-for-mac-utm-vm)에, 테스트 워크플로는 [UTM 테스트 자동화 가이드](/blogs/utm-mcp-server-windows-test-automation)에 있어요. Linux 게스트라면 [Mac에서 Linux VM으로 SSH 접속하기](/blogs/ssh-into-linux-vm-from-mac)와 [Mac에서 Linux로 RDP 접속하기](/blogs/rdp-from-mac-to-linux)를 참고하세요.
