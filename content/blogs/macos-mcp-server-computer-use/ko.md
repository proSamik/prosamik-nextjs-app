---
title: macOS MCP 서버 설정 방법: AI가 Mac을 직접 조작하게 만들기
seoTitle: macOS MCP 서버 설정 방법: AI가 Mac을 조작하게 하기
description: macOS MCP 서버를 설치하고 손쉬운 사용과 화면 기록 권한을 허용한 뒤 Claude Code나 Cursor에 연결해요. Electron 앱에 넣어서 배포할 수 있는지도 알아봐요.
category: MCP 서버
publishedAt: 2026-11-18T01:33:39+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 6
readTime: 11 min
primaryKeyword: macos mcp
keywords: [맥 mcp 서버, macos 컴퓨터 사용 mcp, mac용 mcp 서버, macos 접근성 api mcp, peekaboo mcp, electron mcp 서버]
related: [utm-mcp-server-macos-test-automation, virtual-machine-mcp-server-macos-test-automation, windows-mcp-server-for-mac-utm-vm, linux-mcp-server-ubuntu-desktop-control]
subclipBlurb: Subclip은 MCP 서버를 연결할 수 있는 AI 영상 편집기이고 macOS 앱도 있어요. 에이전트가 실행하는 화면을 녹화해서 깔끔한 데모나 버그 영상으로 잘라 낼 수 있어요.
rankizzBlurb: Rankizz는 키워드 순위를 추적하고, 이런 가이드가 검색에서 상위에 오르는지, AI 검색에 인용되는지 보여 줘요. 웹 앱, REST API, MCP로 쓸 수 있어요.
---

이 가이드를 끝내면 Mac에서 macOS MCP 서버가 돌아가고, 필요한 개인정보 보호 권한도 설정되어 있고, Claude Code나 Cursor에 연결된 상태가 돼요. 그러면 에이전트가 화면을 읽고, 클릭하고, 입력하고, 앱 UI를 살펴볼 수 있어요. 이런 서버가 어디서 막히는지, Electron 앱 안에 넣을 수 있는지도 같이 알려 드릴게요.

먼저 출처를 밝혀 둘게요. 이 구성을 그대로 끝까지 실행해 본 건 아니에요. 아래 명령어는 각 프로젝트의 공식 README에서 가져온 것이고, 확인한 날짜는 2026-11-17이에요. 공식 문서에 없던 부분은 없다고 적어 뒀어요.

![다이어그램: Claude Code나 Cursor가 uvx macos-mcp serve로 시작한 macos-mcp 서버와 stdio로 MCP 통신을 해요. Terminal이나 Cursor처럼 서버를 실행한 앱에 권한을 주는 TCC 상자 안에서, 서버는 Accessibility로 클릭, 입력, UI 트리 읽기를 하고 Screen Recording으로 스크린샷을 찍어 TextEdit, Finder 같은 Mac 앱을 조작해요. blocked 화살표는 조작할 수 없는 비밀번호 필드와 인증 대화상자를 가리켜요. 테스트는 버려도 되는 사용자나 VM에서 해요.](https://cdn.prosamik.com/blogs/macos-mcp-server-computer-use/macos-mcp-server-tcc-permissions-diagram-20261214.webp)

## 바로 결론부터

macOS MCP 서버는 Model Context Protocol로 AI 에이전트에게 데스크톱 도구(스크린샷, 클릭, 입력, 접근성 트리 읽기)를 주는 로컬 프로세스예요. 가장 빠른 순서는 이래요.

1. `uv`와 Python 3.11 이상을 설치해요.
2. 서버를 등록해요: `claude mcp add macos-mcp -- uvx macos-mcp serve`.
3. 시스템 설정 > 개인정보 보호 및 보안에서 서버를 실행하는 앱(터미널, Cursor, VS Code)에 **손쉬운 사용**과 **화면 기록**을 켜요.
4. 그 앱을 다시 시작한 다음, 에이전트에게 스크린샷을 찍고 열려 있는 창을 나열해 달라고 해요.
5. 처음 테스트하는 단계를 넘어가면 일회용 macOS 사용자 계정이나 VM을 쓰세요.

2번은 공식 문서의 stdio 명령(`uvx macos-mcp serve`)을 바탕으로 만들었어요. README에는 Claude Desktop용 JSON만 있고 Claude Code용 명령은 없어요.

## macOS MCP 서버가 하는 일

에이전트에게 데스크톱 도구를 몇 개 열어 줘요. 대부분 하는 일은 세 가지예요. 보기(스크린샷과 접근성 트리), 동작하기(마우스, 키보드, 앱과 창 제어), 스크립트 실행하기(셸이나 AppleScript)예요.

밑바닥에는 API 두 개가 있어요. **접근성 API**는 프로세스가 UI 요소를 읽고 입력을 보내게 해 주는데, macOS는 이걸 손쉬운 사용 권한으로 막아 둬요. **화면 캡처**는 화면 기록 권한으로 막혀 있고요. 둘 다 Apple의 TCC(Transparency, Consent and Control)가 관리해서, 도구를 처음 실행할 때 macOS가 허용 여부를 물어요.

접근성 기반 서버는 스크린샷만 쓰는 서버보다 안정적이에요. 에이전트가 픽셀 좌표를 짐작해서 누르는 대신 "Save"라는 이름의 버튼을 직접 누를 수 있거든요.

## macOS MCP 서버 고르기

표준이라고 할 만한 건 없어요. 아래는 공식 저장소에서 실제로 확인한 선택지이고, 범위가 서로 달라요.

| 서버 | 방식 | 설치(공식 문서 기준) | 메모 |
|---|---|---|---|
| Microsoft Hybrid Computer Use(`microsoft/Hybrid-Computer-Use`) | 크로스 플랫폼. macOS에서는 AXUIElement와 ScreenCaptureKit 사용 | 서버 이름은 `computer-use`, `computer-use mcp`로 실행 | MIT 라이선스. 도구는 `AX`와 `GUI` 두 개예요. 설정 가이드는 `docs/MCP.md`인데, 거기서 macOS 권한 설정 단계는 확인하지 못했어요 |
| CursorTouch `MacOS-MCP` | 접근성 API | `uvx macos-mcp serve` | Python 3.11+와 uv가 필요해요. 도구는 Snapshot, Click, Type, Scroll, Shortcut, App, Shell 등이에요. stdio, SSE, streamable HTTP를 지원해요 |
| `macos-computer-use-mcp`(PyPI) | 스크린샷, 입력, 접근성 트리, OCR, 앱별 도구 | `pip install macos-computer-use-mcp` | Python 3.12+. v0.2.0 기준 도구가 146개예요. 권한이 없어도 시작은 되고, 도구가 오류를 반환해요 |
| Peekaboo(`steipete/Peekaboo`) | 화면 캡처와 접근성. CLI와 Mac 앱도 있어요 | `brew install openclaw/tap/peekaboo` 또는 npm 패키지 `@steipete/peekaboo`(Node 22+) | MIT 라이선스. MCP에서 CLI와 같은 도구를 쓸 수 있어요. 설정은 `docs/MCP.md`에 있어요 |
| AppleScript / osascript 서버 | 앱의 Automation 권한으로 스크립트 실행 | 서버마다 달라요 | 메모나 Finder처럼 스크립트를 지원하는 앱에 좋아요. 스크립트 사전이 없는 앱에는 약해요 |

Apple이 제공하는 건 서버가 아니라 밑바탕이에요. 접근성 API, ScreenCaptureKit, AppleScript, 권한 시스템이죠. 추천할 만한 Apple 공식 MCP 서버는 찾지 못했어요.

앱 테스트라면 접근성 중심 서버(`macos-mcp`나 Hybrid Computer Use)로 시작하세요. 스크린샷 위주 서버는 앱이 접근성 정보를 제대로 내보내지 않을 때만 쓰면 돼요.

## 서버 설치하기

uv가 없다면 먼저 설치하고, 서버를 한 번 실행해서 시작되는지 확인해요.

```bash
brew install uv
uvx macos-mcp serve
```

프로세스가 시작되고 stdin 입력을 기다리는 모습이 보일 거예요. 공식 README에 따르면 v0.3.10부터는 서버를 시작할 때 macOS가 손쉬운 사용 허용을 물어봐요. Ctrl+C로 멈추세요.

로그인할 때 백그라운드 서비스로 자동 실행하고 싶다면, 공식 문서에는 이렇게 나와 있어요.

```bash
macos-mcp install
macos-mcp uninstall
```

stdio 대신 localhost의 HTTP로 서비스하려면 이렇게 해요.

```bash
uvx macos-mcp serve --transport streamable-http --host localhost --port 8000
```

`--host localhost`는 그대로 두세요. LAN에 바인딩하면 안 돼요.

## 손쉬운 사용과 화면 기록 허용하기

시스템 설정 > 개인정보 보호 및 보안을 열고, 서버를 실행하는 앱에 두 항목을 켜 주세요.

- **손쉬운 사용**: 마우스, 키보드, UI 살펴보기.
- **화면 기록**: 스크린샷.

macOS는 권한을 Python 스크립트가 아니라 프로세스를 시작한 앱에 붙여요. Claude Code를 터미널 안에서 실행한다면 터미널에, Cursor 안에서 실행한다면 Cursor에 권한을 줘야 해요. 공식 README는 손쉬운 사용 항목에 Python과 uv도 적어 뒀어요. 권한을 준 뒤에는 앱을 완전히 종료했다가 다시 여세요. 새 권한이 적용되려면 프로세스를 다시 시작해야 하는 경우가 많아요.

상황을 잘 모르겠다면 `tccutil reset ScreenCapture`(그리고 `tccutil reset Accessibility`)로 초기화할 수 있어요. 이 명령은 macOS가 다시 묻게 만들 뿐이고, 권한을 대신 허용해 주지는 않아요.

## Claude Code나 Cursor에 연결하기

Claude Code는 명령어 한 줄이면 돼요. `--scope user`를 붙이면 모든 프로젝트에서 쓸 수 있어요.

```bash
claude mcp add --scope user macos-mcp -- uvx macos-mcp serve
claude mcp list
```

Cursor와 Claude Desktop은 JSON을 써요. 공식 README는 Claude Desktop(`~/Library/Application Support/Claude/claude_desktop_config.json`)용으로 아래 항목을 안내해요. Cursor도 MCP 설정 파일에서 같은 `mcpServers` 구조를 읽어요.

```json
{
  "mcpServers": {
    "macos-mcp": {
      "command": "uvx",
      "args": ["macos-mcp", "serve"]
    }
  }
}
```

수정한 뒤에는 클라이언트를 다시 시작하세요. `macos-mcp`가 연결됨으로 표시될 거예요.

Windows VM도 같이 조작한다면 `macos-local`, `windows-vm`처럼 대상별로 이름을 붙여 두세요. 에이전트가 엉뚱한 쪽을 고르지 않아요. Windows 쪽은 [UTM VM에서 Windows-MCP 실행하는 방법](/blogs/windows-mcp-server-for-mac-utm-vm)에서, Linux 쪽은 [MCP로 Linux 데스크톱 제어하기](/blogs/linux-mcp-server-ubuntu-desktop-control)에서 다뤄요.

## 에이전트로 테스트하기

읽기만 하는 요청부터 시작하고, 그다음에 해가 없는 동작을 하나만 해 봐요. 아래를 그대로 붙여 넣으세요.

```text
Using the macos-mcp server:
1. Take a screenshot and describe what is on screen.
2. List the open apps and windows.
3. Open TextEdit, type "hello from the agent", and read the text back from the UI.
4. Do not save the file and do not touch any other app.
Report what you did and any tool that failed.
```

스크린샷 설명, 창 목록, 그리고 입력한 글자가 보이는 텍스트 편집기가 나와야 해요. 스크린샷이 비어 있거나 도구에서 오류가 나면 "문제 해결"로 가세요.

실행 과정을 다시 보거나 공유하고 싶다면 [Subclip](subclip:inline-test-recording)이 잘 맞아요. MCP 서버를 연결할 수 있는 AI 영상 편집기이고 macOS 앱도 있어서, 화면 녹화를 짧은 영상으로 다듬기 좋아요.

## 에이전트가 할 수 있는 일과 못 하는 일

메뉴, 버튼, 텍스트 필드, 창 관리, 클립보드, 스크립트를 지원하는 앱처럼 일반적인 앱 UI는 대부분 에이전트가 조작할 수 있어요. 하지만 약한 지점이 몇 군데 있어요.

- **보안 입력 필드.** 비밀번호 칸은 보안 이벤트 입력을 켜서, macOS가 합성된 키 입력을 막아요. `macos-mcp` README에도 "Some specialized input fields may not properly receive keystrokes."(일부 특수 입력 필드는 키 입력을 제대로 받지 못할 수 있어요)라고 분명히 적혀 있어요.
- **시스템 인증 대화상자.** 같은 README에 "Cannot interact with system authentication dialogs."(시스템 인증 대화상자와는 상호작용할 수 없어요)라고 나와 있어요. 보호된 컨텍스트에서 실행되기 때문에 사람이 직접 눌러야 해요.
- **접근성 지원이 약한 앱.** UI를 직접 그리는 앱은 접근성 API에 내보내는 정보가 거의 없어서, 에이전트가 스크린샷과 좌표에 의존하게 돼요.
- **그 밖의 권한.** `macos-computer-use-mcp`는 Automation(캘린더, 메모, 메일 등을 AppleScript로 제어)과 파일 도구용 전체 디스크 접근 권한도 목록에 올려요. 필요한 것만 허용하세요.

## macOS MCP 서버를 Electron 앱에 넣기

네, Electron 앱 안에 MCP 서버를 넣어서 사용자의 데스크톱에 설치되게 할 수 있어요. 다만 뭐든 제어하는 서버를 넣지 말고, 내 앱 전용으로 범위를 좁힌 서버를 만드세요. 구조는 이래요.

1. Electron 메인 프로세스가 번들로 넣은 MCP 서버를 자식 프로세스로 띄워요. 서버는 stdio나 `127.0.0.1`에서만 받는 HTTP로 통신해요.
2. 사용자의 MCP 클라이언트(Claude, Cursor, VS Code)가 여기에 연결해요. stdio라면 클라이언트가 바이너리를 실행하고, HTTP라면 사용자가 로컬 URL을 추가해요.
3. 노출하는 도구는 `myapp.get_ui_tree`, `myapp.click_element`, `myapp.get_logs`처럼 내 앱 전용이어야 해요. "화면 아무 데나 클릭" 같은 도구는 안 돼요.

까다로운 건 권한이에요. TCC는 허용을 앱의 코드 서명, 번들 ID, 경로에 묶어요. 앱이 서명되어 있지 않거나 앱의 ID가 바뀌면 macOS는 새 앱으로 보고 다시 물어요. 제가 찾은 자료에는 자식 프로세스가 보통 책임 프로세스의 권한을 이어받지만 그 연결이 끊길 수도 있고, Electron의 기본 helper 번들 ID는 범용이라고 나와 있어요. 이건 포럼과 이슈 트래커에 올라온 보고라서, 직접 테스트해 보세요.

실제로 돌아가게 하려면 이렇게 하세요.

- 고정된 Developer ID로 서명하고 앱을 **공증(notarize)** 하세요. 업데이트해도 번들 ID는 그대로 유지해요.
- macOS 권한 창이 뜨기 전에, 손쉬운 사용과 화면 기록이 왜 필요한지 설명하는 첫 실행 화면을 넣어요.
- 도구가 내 앱의 UI만 살펴본다면 두 권한 다 필요 없을 수도 있어요. OS 수준 제어보다 앱 안의 훅(자체 렌더러, DevTools 프로토콜, IPC 브리지)을 우선하세요.
- 범용 컴퓨터 사용 서버를 몰래 번들로 넣지 마세요. 연결된 모든 에이전트에게 사용자의 Mac 전체를 넘기는 일이에요.

## 문제 해결

| 오류 또는 증상 | 원인 | 해결 방법 |
|---|---|---|
| 스크린샷이 비어 있거나 도구에서 오류가 나요 | 실행하는 앱에 화면 기록 권한이 없어요 | 개인정보 보호 및 보안에서 켜고, 앱을 종료했다가 다시 열어요 |
| 클릭과 입력이 아무 반응이 없어요 | 손쉬운 사용 권한이 없어요 | 터미널이나 에디터에 손쉬운 사용을 켜고, README대로 Python과 uv에도 켠 뒤 다시 시작해요 |
| `permission_denied`(Hybrid Computer Use) | OS 권한이 없어요 | 공식 문서에는 "Restore the operating-system permission and restart the provider."(OS 권한을 복구하고 provider를 다시 시작하세요)라고 나와요 |
| 이미 권한이 있는 부모 프로세스 아래인데 권한 확인이 실패해요 | `macos-mcp`의 잘못된 검사 | `MACOS_MCP_SKIP_PERMISSION_CHECK=1`로 설정해요(경고로 낮춰져요) |
| 입력은 되는데 필드에 아무것도 안 나타나요 | 보안 입력 필드 또는 특수 입력 필드 | 직접 입력하거나, 테스트에는 보안 필드가 아닌 곳을 써요 |
| 인증 프롬프트를 클릭할 수 없어요 | "Cannot interact with system authentication dialogs" | 직접 승인해요 |
| 서버가 시작되지 않아요 | Python이나 uv가 너무 오래됐어요 | `macos-mcp`는 Python 3.11+, `macos-computer-use-mcp`는 3.12+가 필요해요 |
| 업데이트 후 권한 요청이 다시 떠요 | 허용이 바뀐 바이너리 경로나 서명에 묶여 있었어요 | 서명이 안정적인 앱을 쓰거나 다시 허용해요 |

## 보안

macOS MCP 서버는 데스크톱을 통째로 제어하는 권한이에요. 에이전트가 볼 수 있는 건 뭐든 클릭할 수 있으니, 키보드를 남에게 맡긴다고 생각하세요.

- 에이전트 실행에는 별도의 macOS 사용자나, 더 좋게는 VM을 쓰세요. [macOS 테스트 자동화를 위한 UTM](/blogs/utm-mcp-server-macos-test-automation)을 참고하세요.
- 시작하기 전에 비밀번호 관리자, 인터넷 뱅킹 탭, 채팅 앱을 닫아요.
- 권한은 최소한으로 줘요. 도구가 필요로 하지 않으면 전체 디스크 접근과 Automation은 건너뛰세요.
- UI 동작만 필요하다면 임의의 셸이나 AppleScript 도구는 꺼 두세요.
- HTTP 전송은 `localhost`에 바인딩하고, 포트를 절대 외부에 열지 마세요.
- 다 쓰면 서버를 멈추고, launchd 서비스를 설치했다면 지우세요.
- 되돌릴 수 없는 단계를 승인하기 전에 에이전트가 하려는 일을 먼저 확인하세요.

## 자주 묻는 질문

### macOS MCP 서버가 뭔가요?
Model Context Protocol을 통해 Mac 데스크톱 동작(스크린샷, 클릭, 입력, 접근성 트리, AppleScript)을 AI 에이전트에게 열어 주는 로컬 프로그램이에요. 사람이 하던 일을 에이전트가 그 도구들을 호출해서 해요.

### macOS MCP 서버에는 어떤 권한이 필요한가요?
입력과 UI 살펴보기에는 손쉬운 사용, 스크린샷에는 화면 기록이 필요해요. 서버에 따라 AppleScript용 Automation이나 파일 도구용 전체 디스크 접근도 써요. 권한은 서버를 실행하는 앱에 주세요.

### 에이전트가 비밀번호 칸에 입력할 수 있나요?
대체로 안 돼요. 보안 입력 필드는 합성된 키 입력을 막고, 시스템 인증 대화상자는 이런 서버로 조작할 수 없어요. 사람이 직접 마무리해야 해요.

### macOS MCP 서버를 Electron 앱에 넣을 수 있나요?
네. stdio나 localhost HTTP로 자식 프로세스로 띄우고, 앱을 서명하고 공증하고, 내 앱 전용 도구만 노출하세요. 권한 요청은 서명된 앱의 ID에 붙으니 그 ID를 안정적으로 유지하세요.

### 메인 Mac에서 macOS MCP 서버를 돌려도 안전한가요?
위험해요. 에이전트가 열려 있는 어떤 앱에서든 나처럼 행동할 수 있거든요. 테스트에는 일회용 사용자 계정이나 VM을 쓰세요.

## 다음 단계

같은 에이전트를 일회용 게스트 환경에서 돌리는 게 더 안전한 방법이에요. [macOS 테스트 자동화를 위한 UTM](/blogs/utm-mcp-server-macos-test-automation)과, CI를 염두에 둔 [macOS용 가상 머신 MCP 서버](/blogs/virtual-machine-mcp-server-macos-test-automation)를 읽어 보세요.

이런 가이드를 발행한다면 [Rankizz](rankizz:inline-guide-tracking)로 "macos mcp" 같은 키워드에서 순위가 오르는지, AI 검색에 인용되는지 추적할 수 있어요.
