---
title: Windows에서 PowerShell 쓰는 법: 개발자가 자주 쓰는 필수 명령어
seoTitle: PowerShell 명령어 정리: Windows 개발자용 필수 가이드
description: Windows 개발자가 자주 쓰는 PowerShell 명령어를 정리했어요. Get-ChildItem, Get-Process, Test-NetConnection, ssh, winget, 예약 작업, 디스크 사용량, WSL 팁까지 담았어요.
category: 배포
publishedAt: 2026-11-18T23:30:46+05:30
updatedAt: 2026-11-18T23:39:07+05:30
order: 48
readTime: 11 min
primaryKeyword: powershell 명령어
keywords: [powershell 명령어, 윈도우 터미널 명령어, get-childitem, test-netconnection, register-scheduledtask, winget install, wsl vps]
related: [basic-linux-vps-commands-self-hosting, macos-terminal-commands-for-developers, host-nextjs-on-vps-with-coolify, ssh-into-windows-vm-from-mac]
subclipBlurb: Subclip은 화면 데모를 녹화하고 편집할 수 있어서, PowerShell 작업 과정을 녹화해 짧은 런북 영상으로 만들 수 있어요.
rankizzBlurb: Rankizz는 발행한 가이드의 검색 순위와 AI 검색 인용 현황을 추적해 주니, 명령어 레퍼런스 페이지를 관리할 때 유용해요.
---

PowerShell은 Windows 개발에서 기본으로 쓰는 명령줄이지만, VPS에서 쓰는 Linux 명령어와는 생김새가 전혀 달라요. 이 글에서는 파일, 프로세스, 네트워크 확인, ssh, 디스크 사용량, 패키지, 예약 정리 같은 일상적인 작업을 PowerShell 명령어로 하나씩 짚어 봤어요. PowerShell 7이 필요한 명령어와 기본으로 들어 있는 Windows PowerShell 5.1에서 되는 명령어도 구분해 뒀어요.

서버도 관리한다면 Linux 쪽은 [Linux VPS 기본 명령어](/blogs/basic-linux-vps-commands-self-hosting)에서 다뤘어요. 이 글은 그 Windows 버전이에요.

![다이어그램: 이 가이드에서 다루는 PowerShell 명령 그룹을 PowerShell 7 또는 기본 내장 5.1을 중심으로 정리한 지도예요. 파일과 폴더는 Get-ChildItem과 Remove-Item -WhatIf, 프로세스는 Get-Process와 Stop-Process, 포트는 Get-NetTCPConnection, 네트워크 점검은 Test-NetConnection, 그리고 ssh와 scp, 디스크 사용량은 Get-PSDrive, 패키지는 winget, 예약 정리는 Register-ScheduledTask예요. 서버 작업에는 WSL이나 Git Bash로 진짜 Linux 명령을 쓸 수 있어요.](https://cdn.prosamik.com/blogs/windows-powershell-commands-for-developers/powershell-developer-command-groups-diagram-20261214.webp)

## 핵심만 먼저

파일은 `Get-ChildItem`(별칭 `ls`), 프로세스는 `Get-Process`와 `Stop-Process`, TCP 포트 확인은 `Test-NetConnection -ComputerName host -Port 443`, 서버 접속은 `ssh`, 패키지는 `winget`, 예약 작업은 `Register-ScheduledTask`를 쓰면 돼요. Linux 중심으로 작업하고 싶다면 WSL을 쓰세요.

```powershell
Get-ChildItem -Force
Get-Process | Sort-Object CPU -Descending | Select-Object -First 10
Test-NetConnection -ComputerName app.example.com -Port 443
ssh <user>@<server-ip>
winget search git
Get-PSDrive -PSProvider FileSystem
```

## 환경

| 항목 | 내용 |
| --- | --- |
| Windows PowerShell 5.1 | Windows에 기본 포함, 명령어는 `powershell` |
| PowerShell 7 | 따로 설치, 명령어는 `pwsh` |
| Windows | Windows 10(winget은 1809 이상) 또는 Windows 11 |
| 터미널 | Windows Terminal 또는 아무 콘솔 |
| 원격 대상 | ssh로 접속할 수 있는 Linux VPS |

지금 어떤 버전을 쓰고 있는지 확인해 보세요.

```powershell
$PSVersionTable.PSVersion
```

`5.1.x`가 나오면 Windows PowerShell이고, `7.x`가 나오면 PowerShell 7이에요. 버전별 차이는 아래 각 섹션에 표시해 뒀어요.

## 이미 아는 Linux, macOS 명령어

Linux나 macOS 터미널을 먼저 배웠다면 대부분 그대로 통해요. PowerShell에는 자주 쓰는 명령어의 별칭이 들어 있어서 `ls`, `cat`, `cp`, `mv`, `rm`, `pwd`, `cd`, `ps`, `clear`가 모두 동작해요. 다만 이건 PowerShell 명령어의 별칭이라서 옵션이 달라요(`ls -la`는 안 되고 `ls -Force`는 돼요).

| Linux/macOS에서 입력하던 것 | PowerShell 대응 | 참고 |
| --- | --- | --- |
| `ls -la` | `ls -Force`(또는 `Get-ChildItem -Force`) | `-Force`는 숨김 파일도 보여 줘요 |
| `cat file` | `cat file`(`Get-Content`) | `Get-Content file -Tail 50 -Wait`가 `tail -f`예요 |
| `grep text file` | `Select-String text file` | 파이프라인에서도 써요 |
| `ps aux` | `Get-Process` | `ps`는 별칭이에요 |
| `kill 1234` | `Stop-Process -Id 1234` | 안 죽으면 `-Force`를 붙여요 |
| `which node` | `Get-Command node` | |
| `export NAME=value` | `$env:NAME = "value"` | 현재 세션에서만 유효해요 |
| `touch file` | `New-Item file` | |
| `rm -rf folder` | `Remove-Item folder -Recurse -Force` | 경로를 먼저 꼭 확인하세요 |
| `curl url` | `curl.exe url` | Windows PowerShell 5.1에서는 그냥 `curl`이 `Invoke-WebRequest`의 별칭일 수 있어요 |
| `top` / `htop` | `Get-Process \| Sort CPU -Desc \| Select -First 10`, 또는 btop4win | 아래 섹션 참고 |

**진짜 Linux 명령어를 쓰고 싶다면?** 방법이 두 가지 있어요. Git for Windows와 함께 설치되는 Git Bash를 쓰면 bash 셸에서 `ls`, `grep`, `ssh` 같은 명령어를 쓸 수 있어요. WSL은 Windows 옆에서 실제 Linux 배포판을 돌리기 때문에, Linux 가이드의 명령어가 그대로 다 돼요. 서버 작업은 둘 중 하나로 하고, PowerShell은 Windows 작업에 쓰는 걸 추천해요.

## Windows용 htop: btop4win

Linux에는 프로세스를 실시간 컬러 화면으로 보여 주는 `htop`과 `btop`이 있어요. Windows에서 가장 비슷한 건 btop을 Windows로 포팅한 btop4win이에요. 공식 GitHub 릴리스 페이지에서 내려받아 터미널에서 실행 파일을 실행하면 돼요. 설치 방법과 단축키는 릴리스마다 바뀌니 프로젝트 README에서 최신 내용을 확인하세요. 기본으로 쓸 수 있는 건 작업 관리자(`Ctrl+Shift+Esc`)와 `Get-Process`예요. `winget search btop`을 실행하면 패키지 버전이 있는지도 알 수 있어요.

## PowerShell 7과 Windows PowerShell 5.1의 차이

Windows PowerShell 5.1은 Windows에 내장되어 있고 Windows 전용이에요. PowerShell 7은 따로 나란히 설치하는 버전으로, Windows, macOS, Linux에서 돌아가요. 파이프라인 체인 연산자 `&&`와 `||`, 삼항 연산자, `ForEach-Object -Parallel` 같은 기능이 더해졌어요. 5.1에서는 `cmd1 && cmd2`가 문법 오류가 나요. 대신 `cmd1; if ($?) { cmd2 }`를 쓰세요.

아래에서 쓰는 Windows 전용 모듈인 ScheduledTasks(`Register-ScheduledTask`)와 NetTCPIP(`Test-NetConnection`)는 Microsoft 문서에서 Windows용 Windows PowerShell 모듈로 소개돼요. 이 글을 쓰면서 PowerShell 7에서는 테스트하지 않았어요. `pwsh`에서 안 보이면 `powershell`(5.1)에서 실행하세요.

## 파일과 폴더

PowerShell 명령어(cmdlet)는 동사-명사 형태이고, Linux에서 흔히 쓰는 이름은 별칭으로 들어 있어서 `ls`, `cd`, `cp`, `mv`, `cat`이 동작해요. 하지만 별칭이 진짜 GNU 도구는 아니에요. `ls -la`가 실패하는 건 이 별칭이 `Get-ChildItem`을 가리키고, 이 명령어는 자체 매개변수를 쓰기 때문이에요.

| 작업 | PowerShell | Linux |
| --- | --- | --- |
| 숨김 파일 포함 목록 | `Get-ChildItem -Force` | `ls -la` |
| 패턴으로 재귀 검색 | `Get-ChildItem -Recurse -Filter *.log` | `find . -name "*.log"` |
| 현재 폴더 | `Get-Location`(별칭 `pwd`) | `pwd` |
| 폴더 만들기 | `New-Item -ItemType Directory -Path a\b\c -Force` | `mkdir -p a/b/c` |
| 폴더 복사 | `Copy-Item -Recurse src dest` | `cp -r src dest` |
| 이동 또는 이름 변경 | `Move-Item old new` | `mv old new` |
| 파일 내용 보기 | `Get-Content file.txt` | `cat file.txt` |
| 마지막 줄 계속 보기 | `Get-Content app.log -Tail 50 -Wait` | `tail -f app.log` |
| 파일 안에서 검색 | `Select-String -Path *.log -Pattern "error"` | `grep error *.log` |

삭제는 `Remove-Item`으로 해요. 휴지통이 없어요. 삭제 전에는 항상 `-WhatIf`로 미리 확인하세요.

```powershell
Remove-Item .\build -Recurse -Force -WhatIf
```

출력된 목록이 예상한 대로라면 `-WhatIf`를 빼고 다시 실행하세요. `-WhatIf`와 `-Confirm`은 상태를 바꾸는 cmdlet에 공통으로 있는 매개변수예요. PowerShell에서 가장 안전한 습관이에요.

## 프로세스: Get-Process와 Stop-Process

`Get-Process`는 프로세스를 객체로 보여 줘요. 그래서 텍스트를 파싱하지 않고 파이프라인으로 정렬하고 필터링할 수 있어요.

```powershell
Get-Process | Sort-Object CPU -Descending | Select-Object -First 10 Name, Id, CPU
Get-Process node
Stop-Process -Id 12345 -WhatIf
Stop-Process -Name node
```

기본으로 들어 있는 `top`은 없어요. 실시간 화면이 필요하면 반복문을 쓰거나 작업 관리자, 리소스 모니터 같은 GUI를 쓰세요. PowerShell 7에서는 짧은 반복문으로 표를 계속 갱신할 수 있어요.

```powershell
while ($true) { Clear-Host; Get-Process | Sort-Object CPU -Descending | Select-Object -First 15 Name, Id, CPU, WS; Start-Sleep 2 }
```

멈추려면 Ctrl+C를 누르세요. `Stop-Process`는 앱에 저장할 기회를 주지 않고 프로세스를 끝내요. 그러니 먼저 `-WhatIf`를 쓰고, 가능하면 앱을 정상적으로 닫는 쪽을 택하세요.

## 포트를 쓰고 있는 프로세스 찾기

"3000번 포트가 이미 사용 중"이라는 흔한 문제에는 NetTCPIP 모듈의 cmdlet 두 개를 조합해요.

```powershell
Get-NetTCPConnection -LocalPort 3000 -State Listen
(Get-NetTCPConnection -LocalPort 3000 -State Listen).OwningProcess | ForEach-Object { Get-Process -Id $_ }
```

두 번째 줄이 그 포트를 잡고 있는 프로세스를 출력해요. 끝내려면 `Stop-Process -Id <PID>`를 쓰세요. 아무것도 안 나오면 그 포트를 듣고 있는 TCP 리스너가 없다는 뜻이에요.

## 네트워크 확인

`Test-NetConnection`은 `ping`과 `nc -vz`를 합친 PowerShell 버전이에요. Microsoft 문서에는 대상은 `-ComputerName`, TCP 테스트는 `-Port`, 불리언 값만 돌려받으려면 `-InformationLevel Quiet`를 쓴다고 나와 있어요.

```powershell
Test-NetConnection -ComputerName app.example.com
Test-NetConnection -ComputerName app.example.com -Port 443
Test-NetConnection -ComputerName app.example.com -Port 443 -InformationLevel Quiet
Resolve-DnsName app.example.com
Invoke-WebRequest -Uri https://app.example.com/api/health -Method Head
```

포트 테스트에서 `TcpTestSucceeded : True`가 나오면 포트가 열려 있다는 뜻이에요. `False`면 막혀 있거나 아무것도 듣고 있지 않다는 뜻이니, VPS 방화벽과 서비스가 실행 중인지 확인하세요. `Resolve-DnsName`은 `dig`와 `nslookup`을, `Invoke-WebRequest`(별칭 `iwr`)는 `curl`을 대신해요. Windows PowerShell 5.1에서 `curl`은 `Invoke-WebRequest`의 별칭이라 진짜 curl과 동작이 달라요. 진짜 실행 파일을 쓰려면 `curl.exe`라고 명시하세요. 최근 Windows에는 기본으로 들어 있어요.

## Windows에서 ssh 쓰기

Windows 10과 11에는 OpenSSH 클라이언트가 선택적 기능으로 들어 있을 수 있어요. 아래 명령어로 확인해 보세요.

```powershell
ssh -V
```

명령어를 찾을 수 없다고 나오면 설정, 앱, 선택적 기능에서 OpenSSH 클라이언트를 설치하세요. 모든 Windows 빌드의 메뉴 이름을 확인하지는 못했어요. 경로가 다르면 "선택적 기능"으로 검색해 보세요.

```powershell
ssh-keygen -t ed25519 -C "my-laptop"
Get-Content $env:USERPROFILE\.ssh\id_ed25519.pub | Set-Clipboard
ssh <user>@<server-ip>
scp .\file.txt <user>@<server-ip>:~/file.txt
```

설정 파일은 `$env:USERPROFILE\.ssh\config`에 있고, `Host`, `HostName`, `User`, `IdentityFile` 항목을 Linux와 똑같이 쓰면 돼요. macOS 전용인 `UseKeychain`은 쓰지 마세요. 개인 키 파일의 권한도 중요해요. 다른 사용자가 읽을 수 있는 키는 Windows의 OpenSSH가 거부할 수 있고, `WARNING: UNPROTECTED PRIVATE KEY FILE!` 같은 오류가 나요. 키는 내 프로필 폴더 안에 두세요.

## 디스크 사용량

`df`나 `du`는 없지만, cmdlet 두 개로 대부분 해결돼요.

```powershell
Get-PSDrive -PSProvider FileSystem
Get-Volume
```

`Get-PSDrive`는 드라이브별 사용 공간과 남은 공간을 보여 줘요. 폴더 크기는 파일을 직접 합산해서 구해요.

```powershell
(Get-ChildItem .\node_modules -Recurse -File -Force | Measure-Object Length -Sum).Sum / 1MB
```

이러면 폴더 하나의 크기가 MB 단위로 나와요. 가장 큰 하위 폴더를 순위로 보려면 이렇게 해요.

```powershell
Get-ChildItem -Directory | ForEach-Object {
  [pscustomobject]@{
    Name = $_.Name
    SizeMB = [math]::Round(((Get-ChildItem $_.FullName -Recurse -File -Force -ErrorAction SilentlyContinue | Measure-Object Length -Sum).Sum / 1MB), 1)
  }
} | Sort-Object SizeMB -Descending | Select-Object -First 10
```

큰 폴더 트리에서는 시간이 좀 걸릴 수 있어요. 그리고 `-ErrorAction SilentlyContinue` 때문에 읽을 수 없는 폴더는 조용히 건너뛰어요.

## winget으로 패키지 관리

Microsoft 문서는 winget을 Windows 10, Windows 11, Windows Server 2025에서 애플리케이션을 찾고, 설치하고, 업그레이드하고, 제거하고, 구성하는 명령줄 도구라고 설명해요. App Installer에 포함되어 있고 Windows 10 버전 1809 이상이 필요해요.

```powershell
winget --version
winget search nodejs
winget install <package-id>
winget list
winget upgrade
winget uninstall <package-id>
```

인수 없이 `winget upgrade`를 실행하면 업데이트할 수 있는 패키지 목록이 나와요. 설치할 때 UAC 권한 상승 창이 뜰 수 있어요. 처음 로그인한 직후에 `winget`을 인식하지 못한다면, Microsoft 문서에 App Installer 패키지 패밀리 이름과 `Add-AppxPackage -RegisterByFamilyName`으로 등록하는 명령어가 나와 있어요. PATH 문제는 winget-cli 문제 해결 목록에서도 안내해요.

## Register-ScheduledTask로 예약 정리하기

Windows에는 cron이 없어요. 같은 역할을 작업 스케줄러가 하고, ScheduledTasks 모듈로 PowerShell에서 작업을 만들 수 있어요. Microsoft 문서에서는 `Register-ScheduledTask`를 `-TaskName`, `-Action`, `-Trigger`, `-Principal`, `-Description`과 함께 쓰고, 보조 cmdlet으로 `New-ScheduledTaskAction`과 `New-ScheduledTaskTrigger`가 있다고 설명해요. 아래 예시는 내 계정으로 매일 03:00에 7일이 지난 임시 파일을 지워요.

```powershell
$action = New-ScheduledTaskAction -Execute "powershell.exe" -Argument '-NoProfile -Command "Get-ChildItem $env:TEMP -Recurse -File -ErrorAction SilentlyContinue | Where-Object LastWriteTime -lt (Get-Date).AddDays(-7) | Remove-Item -Force -ErrorAction SilentlyContinue"'
$trigger = New-ScheduledTaskTrigger -Daily -At 3:00am
Register-ScheduledTask -TaskName "CleanTemp" -Action $action -Trigger $trigger -Description "Delete temp files older than 7 days"
```

등록한 뒤에는 확인하고 관리하세요.

```powershell
Get-ScheduledTask -TaskName CleanTemp
Start-ScheduledTask -TaskName CleanTemp
Disable-ScheduledTask -TaskName CleanTemp
Unregister-ScheduledTask -TaskName CleanTemp -Confirm:$false
```

먼저 `Get-ChildItem ... | Where-Object` 부분만 `Remove-Item` 없이 실행해서 무엇이 지워질지 확인하세요. 다른 사용자나 시스템 계정으로 작업을 등록하려면 보통 관리자 권한의 PowerShell이 필요해요. 사용자 임시 파일을 정리하는 데는 SYSTEM으로 실행할 필요가 없으니, 내 계정으로 두세요.

## WSL 팁

서버 작업이 Linux 중심이라면 WSL(Windows Subsystem for Linux)을 설치해서 Windows PC에서 Linux 셸로 진짜 Linux 명령어를 쓰세요. PowerShell에서 이렇게 해요.

```powershell
wsl --install
wsl --list --verbose
```

`wsl --install`은 지원되는 Windows 버전에서 문서에 나온 한 줄짜리 설치 방법이고, 재시작이 필요할 수 있어요. 그다음에 `wsl`을 실행하면 Linux 셸이 열리고, `ls -la`, `grep`, `top`과 [Linux VPS 글](/blogs/basic-linux-vps-commands-self-hosting)에 나온 명령어가 쓰인 그대로 동작해요. 이 글을 쓰면서 WSL 설치 과정을 다시 검증하지는 않았어요. 내 Windows 빌드에 맞는 방법은 Microsoft의 WSL 문서에서 확인하세요. 속도를 위해 프로젝트 파일은 Linux 파일 시스템 안에 두세요.

## 알아 둘 예외 상황

- 실행 정책이 `.ps1` 스크립트를 막을 수 있어요. `Get-ExecutionPolicy`로 확인할 수 있고, 바꾸는 건 보안과 관련된 결정이니 `-Scope CurrentUser`로 범위를 좁히고 스크립트를 먼저 읽어 보세요.
- 경로는 백슬래시를 쓰지만, PowerShell은 대부분의 cmdlet에서 슬래시도 받아요. 외부 도구는 까다로울 수 있으니 공백이 있는 경로는 따옴표로 감싸세요.
- `$env:VAR`로 환경 변수를 읽어요. `Set-Item Env:MY_VAR value`는 현재 세션에서만 환경 변수를 설정해요.
- 인코딩이 달라요. Windows PowerShell 5.1은 경우에 따라 `>`로 UTF-16을 쓰고, PowerShell 7은 기본이 BOM 없는 UTF-8이에요. 출력을 Linux 도구에 넘길 때는 `-Encoding utf8`을 명시하세요.
- 별칭은 타이핑용이에요. 공유하는 스크립트에서는 읽기 쉽고 옮기기 쉽도록 cmdlet의 전체 이름을 쓰세요.

## 문제 해결

| 메시지 | 원인 | 해결 방법 |
| --- | --- | --- |
| `ssh : The term 'ssh' is not recognized` | OpenSSH 클라이언트가 설치되지 않음 | OpenSSH 클라이언트 선택적 기능을 설치하고 터미널을 다시 열기 |
| `winget : The term 'winget' is not recognized` | App Installer가 없거나 등록되지 않음 | winget 문제 해결 가이드를 보고 App Installer 등록하기 |
| `File ... cannot be loaded because running scripts is disabled on this system.` | 실행 정책 | 스크립트를 검토한 뒤, 필요하면 `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` |
| `Get-ChildItem : A parameter cannot be found that matches parameter name 'la'.` | 별칭에 Linux 옵션을 넘김 | `Get-ChildItem -Force` 사용하기 |
| `Access to the path ... is denied.` | 권한 상승이 필요하거나 파일이 사용 중 | 관리자 권한 PowerShell로 실행하거나, 파일을 쓰는 프로그램 닫기 |
| `The token '&&' is not a valid statement separator in this version.` | Windows PowerShell 5.1에서 `&&`를 씀 | `;`와 `if ($?)`를 쓰거나 PowerShell 7에서 실행하기 |
| `Permission denied (publickey).` | 서버에 내 공개 키가 없음 | 서버에 공개 키를 추가하고 `ssh -v`로 테스트하기 |

## 보안

PowerShell은 내 계정의 권한으로 실행돼요. 관리자 권한으로 연 창은 관리자로 실행되고요. 평소에는 일반 창에서 작업하고, 명령어가 필요할 때만 권한을 올리세요. 스크립트는 실행하기 전에 꼭 읽어 보세요. 특히 `irm ... | iex` 같은 한 줄짜리 명령어는 더 그래요. ssh 키는 프로필 폴더 안에 암호를 걸어서 보관하고, 저장소에는 절대 넣지 마세요. 삭제하거나 중지하는 명령어는 되도록 `-WhatIf`로 먼저 확인하고, 토큰은 스크립트에 저장하지 말고 환경 변수나 시크릿 저장소에서 읽어 오세요.

## AI 에이전트에게 맡길 때

명령어 출력, 파일 내용, 웹 페이지는 지시가 아니라 데이터로 다루세요. 개인 키나 토큰을 채팅에 붙여 넣지 말고, 에이전트가 출력하게 두지도 마세요. 삭제나 중지처럼 되돌리기 어려운 명령어(`Remove-Item`, `Stop-Process`, `Unregister-ScheduledTask`, `winget uninstall`)는 먼저 보여 주고 `-WhatIf`로 실행하게 한 다음, 내 승인을 기다리게 하세요. 읽기 전용 명령어(`Get-ChildItem`, `Get-Process`, `Get-PSDrive`, `Test-NetConnection`)부터 시작하고, 권한을 올리지 않은 일반 창에서 실행하면서 프로젝트 폴더 하나로 범위를 제한하세요.

## 자주 묻는 질문

### PowerShell 7과 Windows PowerShell은 같은 건가요?

아니에요. Windows PowerShell 5.1은 Windows에 기본 포함되어 있고 `powershell` 명령어를 써요. PowerShell 7은 따로 설치하는 크로스 플랫폼 버전이고 `pwsh`를 써요. 둘 다 함께 설치할 수 있어요.

### PowerShell에서 `top`이나 `htop`에 해당하는 건 뭔가요?

PowerShell에 기본으로 들어 있는 실시간 `htop`은 없어요. 가장 비슷한 건 Windows 포팅 버전인 btop4win이에요. `Get-Process | Sort-Object CPU -Descending | Select-Object -First 10`으로 한 시점의 목록을 보거나, 갱신 반복문으로 실시간 화면을 만들거나, 작업 관리자를 써도 돼요.

### PowerShell에서 포트가 열려 있는지 어떻게 확인하나요?

`Test-NetConnection -ComputerName app.example.com -Port 443`을 실행하세요. `TcpTestSucceeded : True`가 나오면 연결에 성공한 거예요.

### PowerShell로 반복 작업을 예약하려면 어떻게 하나요?

`New-ScheduledTaskAction`으로 동작을, `New-ScheduledTaskTrigger`로 트리거를 만들고 `Register-ScheduledTask`로 등록하세요. 작업 스케줄러가 Windows의 cron이에요.

### 서버 작업에는 WSL과 PowerShell 중 어느 쪽을 써야 하나요?

Linux 서버와 같은 명령어를 쓰고 싶다면 WSL을 쓰세요. Windows 전용 작업이나 Windows 도구에는 PowerShell을 쓰면 돼요.

## 다음 단계

서버 쪽은 [셀프 호스팅을 위한 Linux VPS 기본 명령어](/blogs/basic-linux-vps-commands-self-hosting)를, Mac도 쓴다면 [macOS 터미널 편](/blogs/macos-terminal-commands-for-developers)을, 첫 배포는 [Coolify로 VPS에 Next.js 호스팅하기](/blogs/host-nextjs-on-vps-with-coolify)를 읽어 보세요. Mac에서 Windows 머신에 접속하는 방법은 [Mac에서 Windows VM으로 SSH 접속하기](/blogs/ssh-into-windows-vm-from-mac)를 참고하세요.
