---
title: UTM MCP 서버로 macOS 앱 테스트를 자동화하는 방법
seoTitle: UTM MCP 서버로 macOS 앱 테스트 자동화하는 방법
description: UTM에서 macOS 게스트를 돌리고 SSH를 켠 뒤 macOS MCP 서버를 설치해요. 권한은 처음에 한 번만 직접 허용하면 호스트의 에이전트로 앱 테스트를 돌릴 수 있어요.
category: VM 테스트 자동화
publishedAt: 2026-11-18T01:32:30+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 2
readTime: 11 min
primaryKeyword: utm mcp 서버
keywords: [utm macos 가상머신, 맥에서 macos 가상머신, utm macos 게스트, vm macos mcp, apple virtualization framework, utm ssh macos]
related: [macos-mcp-server-computer-use, virtual-machine-mcp-server-macos-test-automation, utm-mcp-server-windows-test-automation, utm-mcp-server-linux-test-automation]
subclipBlurb: Subclip은 MCP 서버를 연결할 수 있는 AI 영상 편집기이고 macOS 앱도 있어요. 에이전트가 테스트한 화면을 녹화해서 실패한 단계만 짧은 클립으로 만들고 싶을 때 유용해요.
rankizzBlurb: Rankizz는 기술 가이드가 "utm macos vm" 같은 키워드에서 몇 위인지, AI 검색이 어떻게 인용하는지 추적해 줘요. 웹 앱, REST API, MCP로 쓸 수 있어요.
---

이 글에서는 Apple Silicon Mac에서 UTM으로 macOS를 실행하고, 그 게스트에 macOS MCP 서버를 설치해서, 호스트의 에이전트가 안에 있는 앱을 테스트하게 하는 방법을 소개해요. 에이전트는 쓰고 버릴 수 있는 macOS 안에서만 클릭하니까 내 진짜 데스크톱은 건드리지 않아요.

이 구성을 그대로 돌려 본 적은 아직 없어요. UTM, Apple, MCP 서버에 관한 내용은 업스트림 문서를 바탕으로 했고, 2026-11-17에 확인했어요. 대신 Windows 버전(macOS 호스트, UTM, Windows 11 ARM64 게스트)은 직접 테스트해 봤고, 호스트와 게스트를 연결하는 방식은 똑같아요. 그 이야기는 [UTM MCP server for Windows test automation](/blogs/utm-mcp-server-windows-test-automation)에 있어요.

![다이어그램: UTM의 macOS 게스트를 에이전트가 쓸 수 있는 VM으로 만드는 6단계예요. Virtualization으로 macOS 12+ VM을 만들고, 일회용 사용자를 만들어 원격 로그인(Remote Login)을 켠 뒤, SSH로 localhost에서 macos-mcp를 띄워요. 손쉬운 사용(Accessibility)과 화면 기록(Screen Recording)은 SSH로 안 되니 게스트 GUI에서 한 번만 허용해요. VM을 스냅샷이나 클론으로 골든 카피로 만들고, 호스트에서 포트 8000을 터널링한 뒤 Claude Code에 macos-vm을 추가해요.](https://cdn.prosamik.com/blogs/utm-mcp-server-macos-test-automation/utm-macos-guest-mcp-setup-diagram-20261214.webp)

## 먼저 요약

1. UTM에서 macOS VM을 만들어요(Virtualization, macOS 12+). 최신 IPSW는 알아서 다운로드돼요.
2. 설정을 마치고 일회용 사용자를 만든 다음, System Settings > General > Sharing에서 **Remote Login**을 켜요.
3. 게스트 IP(Shared Network라면 보통 `192.168.x.x`)를 확인하고 호스트에서 SSH로 접속해요.
4. 게스트에 `uv`를 설치하고 `uvx macos-mcp serve`를 실행해요.
5. 게스트의 GUI에서 서버를 실행하는 앱에 **Accessibility**와 **Screen Recording** 권한을 줘요. 이 단계는 건너뛸 수 없고 SSH로도 할 수 없어요.
6. VM 스냅샷을 찍고, 호스트 에이전트에 서버를 등록한 다음, 테스트 프롬프트를 실행해요.

## 필요한 것

| 항목 | 요구 사항 |
|---|---|
| 호스트 | Apple Silicon Mac. UTM 문서에 따르면 macOS 게스트는 macOS 12 이상의 Apple Silicon 호스트가 필요해요 |
| 하이퍼바이저 | UTM, Apple Virtualization 백엔드 사용(macOS 게스트는 에뮬레이션되지 않아요) |
| 게스트 | macOS, UTM이 IPSW로 다운로드해요 |
| 디스크 | 수십 GB는 잡아 두세요. 비교하자면 Tart의 macOS 베이스 이미지가 약 25 GB예요 |
| 게스트 안의 MCP 서버 | `macos-mcp`(CursorTouch). Python 3.11+와 uv가 필요해요 |
| 호스트 클라이언트 | Claude Code 또는 Cursor |

시작하기 전에 제한을 확인해 두세요.

- **동시에 2대까지만.** Apple 라이선스는 개발과 테스트용으로 Mac 한 대당 macOS를 최대 두 개까지 추가로 실행할 수 있게 해요. Apple DTS 엔지니어가 개발자 포럼에서, Virtualization framework가 macOS VM을 2대로 강제 제한하고 세 번째는 시작되지 않는다고 밝혔어요. 최신 라이선스 문구는 직접 확인하지 못했어요.
- **UTM 기능 제한.** UTM의 macOS 게스트 문서에 따르면 클립보드 공유는 macOS 15+, 동적 디스플레이 해상도는 14+, 저장 상태는 14+, 스냅샷과 일회용 모드는 macOS 27+가 필요해요. 호스트가 오래됐다면 복제를 쓴다고 생각하세요.
- **확인하지 못한 것.** GPU 패스스루(없다고 보세요. 게스트는 Apple의 반가상화 그래픽을 써요)와 게스트에서 iCloud 로그인이 어떻게 동작하는지예요. 로컬 계정으로 테스트하고 Apple ID는 건너뛰세요.

## UTM에서 macOS VM 만들기

Emulate가 아니라 Virtualization으로 만들어요. UTM에서 Create a New Virtual Machine을 고르고 Virtualization, macOS 12+ 순서로 선택해요. 둘 다 안 보이면 UTM이 시스템이 macOS 게스트를 지원하지 않는다고 알려 줘요.

IPSW를 고르지 않으면 UTM이 호환되는 최신 macOS를 자동으로 내려받고, 문서에서도 이 방법을 권장해요. 서드파티 사이트의 IPSW를 쓸 수도 있지만, 그 파일은 UTM이 보증하지 않아요.

메모리와 CPU를 설정하고 VM을 켠 다음, macOS 설정을 끝까지 진행하세요. 데스크톱이 보이면 돼요. 일회용 사용자(예: `testuser`)를 만들고 Apple ID는 건너뛰어요.

## Remote Login 켜고 IP 확인하기

Remote Login은 macOS의 SSH 서버예요. 게스트에서 켜고 호스트에서 SSH로 접속하면 클릭 없이 명령을 실행할 수 있어요.

게스트에서 System Settings > General > Sharing > Remote Login을 켜고 테스트 사용자를 허용해요.

게스트 터미널에서 주소를 확인해요.

```bash
ipconfig getifaddr en0
```

UTM이 쓰는 Shared Network에서는 게스트가 보통 `192.168.x.x`에 잡혀요. 그다음 호스트에서 접속해요.

```bash
ssh testuser@<vm-ip>
```

호스트 키를 수락하면 셸 프롬프트가 떠야 해요. 에이전트가 비밀번호 없이 접속하도록 키도 복사해 두세요.

```bash
ssh-copy-id testuser@<vm-ip>
```

Windows와 Linux 쪽은 [SSH into a Windows VM from Mac](/blogs/ssh-into-windows-vm-from-mac)과 [SSH into a Linux VM from Mac](/blogs/ssh-into-linux-vm-from-mac)에서 볼 수 있어요.

## 게스트에 macOS MCP 서버 설치하기

uv를 설치하고, 먼저 stdio로 서버를 실행해서 뜨는지 확인해요. 아래 명령은 `macos-mcp`의 README에 나온 거예요.

```bash
# inside the guest, over SSH
curl -LsSf https://astral.sh/uv/install.sh | sh
uvx macos-mcp serve
```

프로세스가 시작되고 대기 상태가 되면 정상이에요. 호스트에서 접근할 수 있게 하려면 게스트의 루프백에서 streamable HTTP로 실행해요.

```bash
uvx macos-mcp serve --transport streamable-http --host localhost --port 8000
```

8000번 포트를 네트워크에 열지 말고 `localhost`로만 두고, 호스트에서 SSH 터널로 접속하세요.

```bash
ssh -N -L 8000:localhost:8000 testuser@<vm-ip>
```

그다음 호스트에서 엔드포인트를 확인해요. Windows-MCP에서는 `curl -v http://<ip>:8000/mcp`가 `400 Bad Request: Missing session ID`를 돌려줬고, 엔드포인트에 닿는다는 걸 알 수 있었어요. streamable HTTP MCP 엔드포인트라면 비슷한 4xx가 나올 거라고 예상하지만, `macos-mcp`가 정확히 어떻게 응답하는지는 아직 못 봤어요.

```bash
curl -v http://localhost:8000/mcp
```

## GUI에서 Accessibility와 Screen Recording 한 번만 허용하기

여기가 진짜 함정이에요. macOS는 스크립트로 이 두 권한을 줄 수 없게 막아 놔서, 게스트의 그래픽 데스크톱에서 한 번만 직접 허용해야 해요.

UTM에서 VM 창을 열고(또는 화면 공유로 접속해서) System Settings > Privacy & Security로 가서 다음을 켜요.

- 서버를 실행하는 앱의 **Accessibility**(터미널에서 시작한다면 Terminal, 그리고 업스트림 README에 따라 Python과 uv도).
- 같은 앱의 **Screen Recording**.

허용한 뒤에는 터미널을 다시 시작하세요. 업스트림에 따르면 `macos-mcp` v0.3.10 이상은 시작할 때 Accessibility 동의를 요청하고, 그 창은 SSH 세션이 아니라 게스트 GUI에 떠요.

헤드리스로 쓸 때 번거로운 이유는 TCC 권한이 보호된 데이터베이스에 저장되기 때문이에요. 기업용 도구는 관리 프로파일로 일부 권한을 미리 승인할 수 있지만, 제가 찾아본 자료에는 Screen Recording은 보통 이 방법으로 조용히 허용할 수 없고 사용자 승인이 필요하다고 나와 있어요. 기기 관리가 없는 일반 VM에는 그런 경로도 없어요. 두 권한 모두 명령줄로 허용하는 공식적인 방법은 찾지 못했으니, VM 이미지마다 한 번은 직접 해야 한다고 생각하세요. `tccutil reset`은 허용을 지울 뿐이고 추가해 주지는 않아요.

허용을 마쳤다면 VM을 스냅샷이나 복제로 저장해서 같은 작업을 반복하지 않게 하세요. 다음 글에서는 [하이퍼바이저 전반의 골든 이미지](/blogs/virtual-machine-mcp-server-macos-test-automation)를 다뤄요.

## VM 스냅샷 또는 복제하기

권한을 허용하고 게스트가 한가한 상태일 때 스냅샷을 찍으세요. UTM의 macOS 게스트 문서에는 스냅샷과 일회용 모드가 macOS 27부터만 지원된다고 나와 있어서, 그보다 이전 호스트라면 UTM의 VM 메뉴에서 VM을 복제하세요. 실행할 때는 복제본을 쓰고, 원본은 골든 사본으로 남겨 두면 돼요.

## 호스트 에이전트로 macOS 앱 테스트 돌리기

터널로 연결한 엔드포인트를 호스트 클라이언트에 등록해요. 무엇을 제어하는지 알 수 있는 이름으로 짓고요. 제 Windows용은 `windows-vm`이라서, 여기서는 `macos-vm`으로 할게요.

```bash
claude mcp add --transport http macos-vm http://localhost:8000/mcp
```

`--transport http`는 Claude Code에서 HTTP MCP 서버를 추가하는 표준 플래그고, URL은 위에서 만든 터널이에요. 그다음 범위를 좁힌 테스트를 에이전트에게 맡겨요.

```text
Use only the macos-vm MCP server. Do not touch my host machine.
1. Take a screenshot and list open windows.
2. Open MyApp from /Applications.
3. Create a project named "UTM macOS test", enter sample data and save it.
4. Confirm the success message appears. Take a screenshot as evidence.
5. Report PASS or FAIL per step, with the screenshot description.
Stop and report if you hit a password or system dialog.
```

호스트는 그대로인 채로 VM 창 안에서 앱이 열리는 게 보일 거예요. 실행 과정을 영상으로 남기고 싶다면 [Subclip](subclip:inline-test-recording)을 써 보세요. MCP 서버를 연결할 수 있는 AI 영상 편집기이고 macOS 앱도 있어서, UTM 창을 녹화한 영상에서 실패한 단계만 짧은 클립으로 만들 수 있어요.

## 문제 해결

| 오류 또는 증상 | 원인 | 해결 방법 |
|---|---|---|
| UTM에 "Virtualization"이나 "macOS 12+" 옵션이 없어요 | 호스트가 Apple Silicon이 아니거나 너무 오래됐어요 | UTM 문서대로 macOS 12+의 Apple Silicon Mac을 사용해요 |
| 세 번째 macOS VM이 시작되지 않아요 | Virtualization framework의 2대 제한 | 다른 macOS VM을 먼저 종료해요 |
| `ssh: connect to host ... port 22: Connection refused` | Remote Login이 꺼져 있어요 | 게스트의 Sharing에서 켜요 |
| `Permission denied (publickey,...)` | 허용되지 않은 사용자거나 키를 복사하지 않았어요 | Remote Login에서 사용자를 허용하고 `ssh-copy-id`를 실행해요 |
| 스크린샷이 빈 화면이에요 | 게스트에서 Screen Recording을 허용하지 않았어요 | 게스트 GUI에서 허용하고 터미널을 다시 시작해요 |
| 클릭해도 아무 일도 안 일어나요 | Accessibility를 허용하지 않았어요 | Terminal, Python, uv에 허용해요 |
| 권한 검사가 엉뚱하게 실패해요 | 부모 프로세스가 이미 권한을 갖고 있어요 | `MACOS_MCP_SKIP_PERMISSION_CHECK=1`(README) |
| `curl: (7) Failed to connect to localhost port 8000` | 터널이나 서버가 실행 중이 아니에요 | 서버를 먼저 켜고 `ssh -L` 터널을 열어요 |
| 스냅샷이 없어요 | UTM은 macOS 27부터만 스냅샷을 지원해요 | 대신 VM을 복제해요 |

## 보안

안전의 경계는 VM이니까, 그 경계를 지키세요. Accessibility와 Screen Recording 권한을 가진 에이전트는 그 게스트 안의 모든 걸 제어할 수 있어요.

- 실행할 때마다 스냅샷이나 복제본을 먼저 만들고, 끝나면 버려요.
- 일회용 로컬 사용자를 쓰세요. Apple ID로 로그인하거나 실제 계정을 추가하지 마세요.
- MCP 포트는 절대 노출하지 마세요. 게스트에서는 `localhost`에 바인딩하고 SSH 터널을 써요.
- 테스트에 필요하지 않다면 호스트 폴더를 마운트하거나 클립보드를 공유하지 마세요.
- Remote Login은 테스트 사용자만 허용하고 키 인증을 써요.
- 비밀번호나 인증 대화상자에서는 멈추라고 에이전트에게 알려 두세요. 어차피 이런 서버는 그 창을 조작하지 못해요.

## 자주 묻는 질문

### Apple Silicon에서 UTM으로 macOS VM을 돌릴 수 있나요?
네. 새 VM 마법사에서 Virtualization과 macOS 12+를 고르면 돼요. 최신 IPSW는 UTM이 내려받아 줘요. 호스트는 Apple Silicon이어야 해요.

### macOS VM을 동시에 몇 대까지 돌릴 수 있나요?
두 대예요. Apple 라이선스는 개발과 테스트용으로 Mac 한 대당 두 개까지 추가로 허용하고, 개발자 포럼의 Apple DTS 엔지니어 설명에 따르면 Virtualization framework도 두 대로 강제 제한해요.

### SSH로 Accessibility와 Screen Recording을 허용할 수 있나요?
제가 찾은 범위에서는 공식적으로 지원하는 방법이 없어요. 게스트 GUI의 Privacy & Security에서 한 번만 허용하고, VM을 스냅샷이나 복제로 저장해서 허용 상태를 유지하세요.

### UTM이 macOS 게스트 스냅샷을 지원하나요?
UTM 문서에 따르면 macOS 게스트의 스냅샷과 일회용 모드는 macOS 27 이상이 필요해요. 이전 버전에서는 VM을 복제하면 돼요.

### MCP 포트를 VM 네트워크에 노출해도 되나요?
안 돼요. 게스트에서는 `localhost`로 서비스하고 `ssh -L`로 터널을 연결하세요. 그 포트에 닿을 수 있는 사람은 누구나 VM을 제어할 수 있어요.

## 다음 단계

다른 게스트에서도 같은 흐름을 해 보세요. [Windows](/blogs/utm-mcp-server-windows-test-automation)와 [Linux](/blogs/utm-mcp-server-linux-test-automation)가 있어요. 호스트 쪽은 [macOS MCP 서버 설정 방법](/blogs/macos-mcp-server-computer-use)을 보세요. 직접 쓴 글을 공개하면 [Rankizz](rankizz:inline-guide-tracking)로 "utm macos vm" 순위와 AI 검색에 인용되는지 추적할 수 있어요.
