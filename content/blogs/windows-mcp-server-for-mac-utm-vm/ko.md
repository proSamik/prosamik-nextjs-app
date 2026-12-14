---
title: Mac에서 Windows MCP 서버 설정하는 방법 (UTM Windows 11 VM)
seoTitle: Mac에서 Windows MCP 서버 설정하기 (UTM VM)
description: UTM의 Windows 11 ARM VM을 Windows MCP 서버로 만들어 Mac의 에이전트가 HTTP로 제어하게 해요. 실제 명령어와 제가 만난 빌드 오류, 해결법을 정리했어요.
category: MCP 서버
publishedAt: 2026-11-18T01:30:06+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 4
readTime: 11 min
primaryKeyword: windows mcp
keywords: [windows mcp, windows mcp 서버, windows용 mcp 서버, utm windows 가상머신, mac windows mcp, uvx windows-mcp]
related: [utm-mcp-server-windows-test-automation, ssh-into-windows-vm-from-mac, macos-mcp-server-computer-use, linux-mcp-server-ubuntu-desktop-control]
subclipBlurb: Subclip은 MCP 서버를 연결할 수 있는 AI 영상 편집기예요. Windows VM에서 녹화한 에이전트 테스트 실행에서 실패한 단계만 짧은 클립으로 만들 수 있어요.
rankizzBlurb: Rankizz는 웹 앱, REST API, MCP 서버로 내가 올린 가이드가 검색에서 순위에 오르는지, AI 검색에 인용되는지 추적해 줘요.
---

이 가이드를 끝까지 따라 하면 Mac의 에이전트(저는 Claude Code를 써요)가 UTM에서 돌아가는 Windows 11 VM의 스크린샷을 찍고, 클릭하고, 입력하고, 앱을 실행할 수 있어요. 서버도 Windows에 로그인할 때마다 알아서 시작돼요. 필요한 건 Mac, Windows 11이 이미 설치된 UTM, 그리고 20분 정도예요. 아래는 제가 실제로 거친 과정이고, 시간을 가장 많이 잡아먹은 빌드 오류 두 개도 담았어요.

Windows MCP 서버는 Windows 안에서 돌면서 데스크톱 동작을 MCP 도구로 노출하는 프로그램이에요. 에이전트가 Windows를 직접 만지는 건 아니에요. `Screenshot`, `Click`, `Type` 같은 도구를 네트워크로 호출하면 서버가 대신 실행해요. 제가 쓴 서버는 오픈소스 프로젝트인 [Windows-MCP](https://github.com/CursorTouch/Windows-MCP)예요.

![다이어그램: Mac의 Claude Code에 등록한 windows-vm 항목이 포트 8000의 /mcp로 HTTP 요청을 보내요. UTM 위 Windows 11 ARM VM 안에서 요청은 TCP 8000을 허용한 Windows Firewall 규칙을 지나 windows-mcp serve에 닿고, 서버가 Windows 데스크톱을 조작해요. 예약 작업 windows-mcp-server가 로그인할 때 서버를 띄우고, curl에서 400 Missing session ID가 나오면 Mac에서 접속된다는 뜻이에요.](https://cdn.prosamik.com/blogs/windows-mcp-server-for-mac-utm-vm/windows-mcp-server-utm-vm-diagram-20261214.webp)

## 빠른 답변

Windows VM에서 이 순서대로 하면 돼요.

1. UTM 네트워크 모드를 공유 네트워크로 바꾸고 Windows를 시작해요.
2. uv를 설치해요. `powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"`를 실행하고 PowerShell을 새로 열어요.
3. 서버를 실행해요. `uvx --python 3.12 --no-build-package cryptography windows-mcp serve --transport streamable-http --host 0.0.0.0 --port 8000 --allow-insecure-remote`
4. 방화벽에서 8000번 포트를 허용해요(관리자 권한 PowerShell).
5. `ipconfig`로 VM의 IP를 확인하고, Mac에서 `curl -v http://<ip>:8000/mcp`를 실행해요. `400 Bad Request: Missing session ID`가 나오면 성공이에요.
6. `http://<ip>:8000/mcp`를 HTTP MCP 서버로 Mac의 에이전트에 추가해요.
7. `windows-mcp install`을 실행해서 로그인할 때 자동으로 시작되게 해요.

3번 전에 꼭 보안 섹션을 읽어 보세요. 이 서버에는 인증이 없어요.

## 제가 쓴 환경

| 항목 | 값 |
|---|---|
| 호스트 | MacBook, macOS |
| 하이퍼바이저 | UTM, 네트워크 모드는 공유 네트워크 |
| 게스트 | Windows 11 ARM64 |
| 게스트 IP | `192.168.x.x` 대역의 주소 (본인 것은 `ipconfig`로 확인) |
| uv | 0.13.9, 공식 PowerShell 설치 스크립트로 설치 |
| windows-mcp | 0.8.9 (fastmcp에 의존) |
| Mac 에이전트 | Claude Code, 서버 항목 이름은 `windows-vm` |

공식 문서에는 Windows-MCP에 Python 3.14 이상이 필요하다고 나와 있어요. 저는 uv로 Python 3.12를 써서 돌렸고 잘 됐어요. 그래서 ARM64에서는 필수 조건이라기보다 기본값에 가깝다고 봐요. x86 Windows에서는 결과가 다를 수 있어요.

## 1단계: UTM을 공유 네트워크로 설정하기

공유 네트워크 모드를 쓰면 돼요. UTM 문서에 따르면 호스트가 트래픽을 중계하고 게스트가 Mac과 같은 네트워크를 쓰기 때문에, 별도 설정 없이 서로 접근할 수 있어요. UTM에서 VM 설정을 열고 네트워크로 가서 공유 네트워크를 고른 다음 Windows를 시작하세요. 제 VM은 이미 그렇게 되어 있어서 아무것도 바꾸지 않았어요. 다른 모드와 언제 쓰는지는 [UTM 테스트 자동화 글](/blogs/utm-mcp-server-windows-test-automation)에 있어요.

## 2단계: Windows에 uv 설치하기

제 VM에는 `pip`이 없어서 `pip install uv`가 `The term 'pip' is not recognized`로 실패했어요. pip은 필요 없어요. PowerShell에서 공식 설치 스크립트를 실행하세요.

```powershell
powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"
```

출력은 이랬어요.

```text
downloading uv 0.13.9 (aarch64-pc-windows-msvc)
installing to C:\Users\<user>\.local\bin
  uv.exe
  uvx.exe
  uvw.exe
everything's installed!
```

설치가 끝나면 PowerShell 창을 새로 여세요. 새로 열 수 없다면 현재 창에서만 PATH에 uv를 추가하면 돼요.

```powershell
$env:Path = "C:\Users\<user>\.local\bin;$env:Path"
uv --version
```

## 3단계: 서버 시작하기 (ARM64 빌드 오류 우회)

README에 나온 기본 명령 `uvx windows-mcp serve`는 제 VM에서 동작하지 않았어요. uv가 Python 3.15를 골랐는데 `pyyaml`의 Windows ARM64 빌드 패키지가 없어서 직접 컴파일을 시도했거든요.

```text
Microsoft Visual C++ 14.0 or greater is required
```

Python을 3.12로 고정하니 `pyyaml`은 해결됐지만, 이번엔 `cryptography` 50.0.2에서 실패했어요. Rust와 MSVC 링커가 필요한데, 갓 설치한 Windows에는 둘 다 없어요(`link.exe` 없음). winget으로 Visual Studio Build Tools를 설치해 봤지만 런처만 깔리고 C++ 워크로드는 설치되지 않아서 링커는 여전히 없었어요. 거기서 포기했어요. 결국 통한 방법은 uv에게 `cryptography`를 아예 빌드하지 말고 빌드된 패키지를 쓰라고 알려 주는 거였어요.

```powershell
uvx --python 3.12 --no-build-package cryptography windows-mcp serve --transport streamable-http --host 0.0.0.0 --port 8000 --allow-insecure-remote
```

이 창은 열어 두세요. `--host 0.0.0.0`은 서버가 모든 인터페이스에서 요청을 받게 하는 옵션이고, Mac에서 접속하려면 필요해요. `--allow-insecure-remote`는 제 버전에서 인증 없이 로컬이 아닌 주소에 바인딩하려면 필요했던 플래그예요. 공식 README에는 없고, README에는 대신 `--auth-key`가 나와 있어요. 보안 섹션을 보세요.

## 4단계: Windows 방화벽에서 8000번 포트 열기

Mac에서 접속이 안 되면 포트를 허용하세요. 관리자 권한 PowerShell에서 실행해요.

```powershell
New-NetFirewallRule -DisplayName "Windows MCP 8000" -Direction Inbound -Protocol TCP -LocalPort 8000 -Action Allow
```

## 5단계: Mac에서 확인하기

Windows의 `ipconfig`에서 게스트 IP(IPv4 줄)를 확인하세요. UTM 공유 네트워크에서 제 IP는 `192.168.x.x` 대역이었어요. 그다음 Mac에서 실행해요.

```bash
curl -v http://<vm-ip>:8000/mcp
```

예상 출력이에요(일부 생략).

```text
* Connected to <vm-ip> (<vm-ip>) port 8000
> GET /mcp HTTP/1.1
< HTTP/1.1 400 Bad Request
{"jsonrpc":"2.0","id":null,"error":{"code":-32600,"message":"Bad Request: Missing session ID"}}
```

이 오류는 오히려 좋은 신호예요. 그냥 GET은 올바른 MCP 요청이 아니라서 서버가 거부하는데, 그건 Mac이 서버까지 도달했다는 증거예요. 반대로 `curl`이 멈춰 있다면 서버가 안 돌고 있거나 방화벽이 막고 있는 거예요. 문제 해결 섹션을 보세요.

## 6단계: Mac 에이전트 연결하기

VM을 HTTP MCP 서버로 추가해요. Claude Code 문서대로 하면 이래요.

```bash
claude mcp add --transport http windows-vm http://<vm-ip>:8000/mcp
```

`.mcp.json`에 직접 쓸 수도 있어요.

```json
{
  "mcpServers": {
    "windows-vm": {
      "type": "http",
      "url": "http://<vm-ip>:8000/mcp"
    }
  }
}
```

다른 클라이언트는 전송 방식을 지정하는 키가 다르지만, 중요한 건 URL이에요. Claude Code에서 `/mcp`를 실행하면 서버가 연결됐는지 볼 수 있어요.

### 에이전트가 쓸 수 있는 도구

공식 README에는 도구 21개가 나와 있어요. `Click`, `Type`, `Scroll`, `Shortcut`, `Screenshot`, `Snapshot`, `App`, `PowerShell`, `FileSystem`, `Clipboard`, `Process`, `Registry` 등이에요. `Snapshot`은 에이전트가 조작할 수 있는 UI 설명을 돌려줘요. 위험한 건 `PowerShell`과 `Registry`예요. README에 따르면 `--exclude-tools`로 목록을 제한할 수 있는데, 이 플래그는 제가 직접 실행해 보지 않았어요.

## 7단계: 로그인할 때 자동으로 시작하기

PowerShell 창을 계속 열어 두고 싶지는 않았어요. Windows-MCP에는 `install` 명령이 있어서 사용자별 예약 작업 `windows-mcp-server`를 만들어 줘요. 저는 이렇게 실행했어요.

```powershell
uvx --python 3.12 --no-build-package cryptography windows-mcp install --transport streamable-http --host 0.0.0.0 --port 8000
```

처음에는 `--allow-insecure-remote`도 붙였는데 `install`이 이 플래그를 거부했어요. 그러니 빼세요. 없어도 동작했고, curl로 확인해도 같은 400 응답이 나왔어요. 만들어진 것은 이래요.

- 예약 작업 `windows-mcp-server`
- `C:\Users\<user>\.windows-mcp\start-server.cmd`의 래퍼 스크립트
- 같은 폴더의 `server.log`, `server.error.log` 로그

확인하고 관리하는 명령이에요.

```powershell
Get-ScheduledTask -TaskName "windows-mcp-server"
Get-NetTCPConnection -LocalPort 8000 -State Listen
Get-Content "$env:USERPROFILE\.windows-mcp\server.log" -Tail 50
Stop-ScheduledTask -TaskName "windows-mcp-server"
Start-ScheduledTask -TaskName "windows-mcp-server"
```

지우려면 같은 `uvx ... windows-mcp uninstall`을 실행하세요. 로그인할 때 시작되는 작업은 누군가 로그인한 뒤에야 돌아요. 그래서 무인 테스트 VM이라면 Windows 자동 로그인도 필요해요. 저는 거기까지는 설정하지 않았어요.

## 문제 해결

| 증상 | 원인 | 해결 |
|---|---|---|
| `pip : The term 'pip' is not recognized` | Python과 pip이 설치되어 있지 않음 | pip은 건너뛰고 uv PowerShell 설치 스크립트를 쓰세요. |
| 설치 직후 `uv`를 찾을 수 없음 | 설치 스크립트가 PATH를 바꿨지만 열려 있는 셸은 다시 읽지 않음 | PowerShell을 새로 열거나 위처럼 `$env:Path`를 설정하세요. |
| `pyyaml` 빌드 중 `Microsoft Visual C++ 14.0 or greater is required` | uv가 Python 3.15를 골랐고 ARM64 빌드 패키지가 없음 | `--python 3.12`를 추가하세요. |
| `cryptography` 50.0.2 빌드 실패, maturin, `link.exe` 없음 | Windows에 Rust와 MSVC 툴체인이 없음 | `--no-build-package cryptography`를 추가하세요. |
| Mac에서 `curl`이 멈춤 | 서버가 안 돌고 있거나 8000번 포트가 막힘 | 서버 창을 확인하고 방화벽 규칙을 추가하세요. |
| `400 Bad Request: Missing session ID` | 오류가 아니에요. 그냥 GET은 올바른 MCP 호출이 아님 | 대신 MCP 클라이언트로 연결하세요. |
| `install`이 `--allow-insecure-remote`를 거부함 | 제 버전에서는 이 플래그가 `serve`에만 적용됨 | `install` 명령에서 빼세요. |

## 보안

`--allow-insecure-remote`를 쓰면 8000번 포트에 접근할 수 있는 누구나 비밀번호 없이 VM을 제어할 수 있어요. 클릭, 입력, 화면 읽기는 물론이고, 도구가 켜져 있으면 PowerShell 실행까지 돼요. 원격 데스크톱을 열어 둔 것과 똑같다고 생각하세요.

제가 하는 방법이고, 추천하는 방법이에요.

- VM은 UTM 공유 네트워크에 두세요. 공유기나 터널로 8000번 포트를 포워딩하지 마세요.
- 개인 계정, 브라우저 세션, 비밀 정보가 없는 일회용 Windows 사용자를 쓰세요.
- 에이전트를 돌리기 전에 UTM 스냅샷을 찍어 두면 언제든 되돌릴 수 있어요.
- 공식 문서에는 `--auth-key`(Bearer 토큰), `--ip-allowlist`, `--tools`, `--exclude-tools`가 있어요. 이건 README 내용이고 제가 직접 실행해 보지는 않았어요. 믿고 쓰기 전에 먼저 테스트해 보세요. README에는 `install`용 인증 플래그가 없다는 점도 알아 두세요.
- 멈추려면 `Stop-ScheduledTask -TaskName "windows-mcp-server"`를 실행하거나 `windows-mcp uninstall`을 실행하고, 방화벽 규칙은 `Remove-NetFirewallRule -DisplayName "Windows MCP 8000"`으로 닫으세요.

## 에이전트로 테스트하기

서버가 연결되면 이걸 Mac 에이전트에 붙여 넣어 보세요. 실제 앱 이름을 쓰고, 되돌릴 수 있는 스냅샷을 준비해 두세요.

```text
Using the windows-vm MCP server:
1. Take a screenshot of the desktop and list the apps you can see.
2. Open Notepad, type "mcp test 1", and take a screenshot.
3. Close Notepad without saving.
4. Report PASS if the screenshot in step 2 showed the text, otherwise FAIL
   with the exact error. Do not run PowerShell or touch the registry.
```

실행이 실패했을 때는 실패한 단계를 화면 녹화로 남겨 두면 설명할 일이 훨씬 줄어요. [Subclip](subclip:inline-test-recording)은 MCP 서버를 연결할 수 있는 AI 영상 편집기라서, 에이전트 작업 흐름에서 벗어나지 않고 그 클립을 짧게 다듬을 수 있어요.

## 자주 묻는 질문

### Windows MCP 서버가 뭔가요?

Windows에서 돌면서 스크린샷, 클릭, 입력, 앱 실행 같은 데스크톱 동작을 MCP 도구로 노출하는 프로그램이에요. 다른 컴퓨터에 있는 에이전트가 stdio나 HTTP로 호출해요.

### VM 없이 Mac에서 바로 돌릴 수 있나요?

아니요. 서버는 자기가 실행되는 Windows 데스크톱을 제어하기 때문에 Windows가 필요해요. Apple 실리콘 Mac에서는 UTM 같은 VM이나 별도의 Windows 컴퓨터를 써야 해요.

### Python을 설치해야 하나요?

저는 안 했어요. `--python 3.12`를 넘기면 uv가 필요할 때 Python 3.12를 내려받아요. Python이나 pip을 직접 설치한 적은 없어요.

### ARM64 VM에서 서버 빌드가 실패한 이유가 뭔가요?

제 경우 `pyyaml`과 `cryptography`가 uv가 고른 Python 버전용 Windows ARM64 빌드 패키지가 없었어요. 그래서 uv가 C++ 툴체인도 없이 직접 컴파일하려 했던 거예요. Python을 3.12로 고정하고 `--no-build-package cryptography`를 쓰세요.

### `--allow-insecure-remote`는 안전한가요?

격리된 네트워크에서 일회용 VM으로만 쓸 때 괜찮아요. 인증을 없애는 옵션이거든요. 그 이상이 필요하면 `--auth-key`를 쓰고, 먼저 제대로 동작하는지 확인하세요.

## 다음 단계

테스트를 정기적으로 돌리기 시작하면 UTM의 네트워크 모드, 스냅샷, 명령줄 제어가 중요해져요. 자세한 내용은 [UTM MCP 서버로 Windows 테스트를 자동화하는 방법](/blogs/utm-mcp-server-windows-test-automation)에 있어요. VM 창을 열지 않고 서버를 재시작하거나 로그를 읽고 싶다면 [Mac에서 Windows VM으로 SSH 접속](/blogs/ssh-into-windows-vm-from-mac)을 설정해 두세요. 다른 게스트 OS도 같은 방식으로 할 수 있어요. [macOS](/blogs/macos-mcp-server-computer-use)와 [Linux](/blogs/linux-mcp-server-ubuntu-desktop-control)를 보세요.
