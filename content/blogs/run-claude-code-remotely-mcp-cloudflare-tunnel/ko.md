---
title: Cloudflare Tunnel로 내 컴퓨터의 Claude Code와 Codex를 원격으로 실행하는 방법
seoTitle: Cloudflare Tunnel로 Claude Code 원격 실행하는 방법
description: 셀프 호스팅 MCP 서버와 Cloudflare Tunnel로 Claude가 내 Mac, Linux, Windows에서 Claude Code와 Codex를 실행하게 만들어요. 승인 절차도 포함해요.
category: 원격 접속
publishedAt: 2026-11-26T15:37:28+05:30
updatedAt: 2026-11-26T15:52:31+05:30
order: 84
readTime: 21 min
primaryKeyword: claude code 원격 실행
keywords: [claude code 원격, claude code 원격 제어, ai 에이전트 mcp 오케스트레이션, vps에서 claude code 실행, claude remote control codex 차이, claude computer use codex 비교, codex 원격 연결, 원격 mcp 서버, claude 커스텀 커넥터, cloudflare tunnel mcp 서버, codex exec 원격, 폰에서 claude code 실행, desktop-bridge]
related: [cloudflare-tunnel-guide, macos-mcp-server-computer-use, ai-agent-control-cloudflare-wrangler, ai-agent-control-coolify-server]
subclipBlurb: Subclip으로 화면 데모를 녹화하고 편집할 수 있어서, Mac에서 Claude Code를 원격 실행하는 장면을 튜토리얼이나 변경 내역 영상으로 만들기 좋아요.
rankizzBlurb: Rankizz는 발행한 가이드의 검색 순위와 AI 검색 인용 현황을 추적해 줘서, 이런 셀프 호스팅 가이드를 관리할 때 도움이 돼요.
---

![클라우드의 AI 어시스턴트가 보안 터널을 통해 노트북과 홈 서버에 연결되는 모습](https://cdn.prosamik.com/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel/hero-20261126.webp)

Claude(claude.ai, 폰의 Claude 앱, Claude Desktop)로 내 컴퓨터에서 진짜 Claude Code와 Codex 작업을 어디서든 시작할 수 있어요. 작은 셀프 호스팅 MCP 서버가 `claude -p`와 `codex exec`를 대신 실행하고, Cloudflare Tunnel이 포트를 열지 않고도 접속할 수 있게 해 주고, OAuth와 내 승인이 누가 쓸 수 있는지를 정해요. 이 가이드에서는 제 Mac과 Linux 머신용으로 만든 오픈 소스 서버 [desktop-bridge](https://github.com/proSamik/desktop-bridge)로 이 환경을 구성해요.

이미 로컬에서 Claude Code나 Codex를 쓰고 있고, 자리를 비운 사이에 어시스턴트에게 작업을 맡기고 싶은 개발자를 위한 글이에요. 예를 들어 "my-app 테스트를 돌리고 실패한 걸 알려 줘", "이 스크린샷 크기를 줄여 줘", "어젯밤 데이터를 내보내 줘" 같은 작업이에요. 항상 켜 둘 수 있는 컴퓨터(macOS, Linux, Windows), Node 20.6 이상, 로그인된 Claude Code 또는 Codex(둘 다도 가능), 그리고 Cloudflare에 등록된 도메인이 필요해요.

## 왜 만들었나요

서버에서 일을 처리해 주는 호스팅형 에이전트 플랫폼이나 "AI 직원" 봇은 보통 또 다른 큰 구독료, 좌석당 과금, 종량제 API 요금을 뜻해요. 저는 이미 Claude와 Codex 요금제를 내고 있고, 하루 대부분 놀고 있는 Mac과 VPS도 있어요. desktop-bridge는 이 둘을 이어 줘요. 평소 대화하던 챗봇이 오케스트레이터가 되고, 실제 작업은 이미 가입한 요금제로 제 머신이 해요.

- **채팅 하나로 여러 머신을.** 메인 챗봇(웹의 Claude, 폰 앱, Claude Desktop)에서 MCP로 Mac과 VPS에 작업을 나눠 주고, 결과도 같은 대화에서 확인해요.
- **처음부터 비동기.** `run_claude`는 바로 `run_id`를 돌려주고, 작업은 머신에서 계속 돌아가요. 어시스턴트는 나중에 `get_run`으로 확인해요. 머신당 최대 6개 작업을 병렬로 돌릴 수 있고, 재시작해도 작업을 잃지 않아요.
- **루틴.** desktop-bridge에는 자체 스케줄러가 없어요. MCP 도구를 호출할 수 있는 스케줄러라면 무엇이든 작업을 시작할 수 있어요. AI 도구의 예약 작업, cron, 매일 밤 엔드포인트를 호출하는 봇 같은 것들이에요. 작업은 내 하드웨어에서 돌아요.
- **쓰던 도구와 그대로 연결.** OAuth를 지원하는 표준 원격 MCP 서버라서, 원격 서버를 지원하는 MCP 클라이언트라면 내가 만든 봇을 포함해 어디든 연결돼요.
- **사용량 한도 분산.** 작업마다 Claude Code나 Codex를 고를 수 있고, 머신마다 각자의 로그인으로 돌아가요. 한쪽 요금제 한도가 가까워지면 기다리지 않고 다음 작업을 다른 엔진이나 다른 머신으로 보내면 돼요.

단점도 있어요. 서버를 직접 운영하고 보안도 직접 챙겨야 하고, 작업은 요금제의 사용량 한도에 그대로 잡혀요. 이 가이드의 나머지는 그걸 안전하게 하는 방법이에요.

## 왜 이게 필요한가요

브라우저나 폰의 Claude는 내 파일, 저장소, 로컬 도구에 손댈 수 없어요. Claude Code는 할 수 있지만, 그 머신 앞에 앉아 있을 때만 가능해요. 원격 MCP 서버는 이 틈을 메워 줘요. 어시스턴트가 도구를 호출하면 작업은 내 하드웨어에서 내 환경으로 실행되고, 결과가 채팅으로 돌아와요.

하지만 아무 생각 없이 만들면 위험해요. 내 컴퓨터에서 명령을 실행하는 엔드포인트는 인터넷에 열려 있으면 안 되고, 찾아낸 아무 클라이언트나 믿으면 안 되고, 재시작해도 작업이 날아가면 안 돼요. 그래서 아래 구성은 다섯 겹으로 되어 있어요.

- **열린 포트 없음.** Cloudflare Tunnel은 바깥쪽으로 연결하고, 서버는 `127.0.0.1`에서만 대기해요.
- **내 승인이 필요한 OAuth.** 새 클라이언트는 항상 대기 상태로 시작하고, 승인하기 전에는 아무것도 실행되지 않아요.
- **IP 허용 목록.** API 호출은 Anthropic이 공개한 아웃바운드 IP 대역에서 온 것만 받아요.
- **선택 사항인 의도 검토.** 메인 머신에서 위험한 프롬프트를 실행 전에 거부하거나 보류해요.
- **킬 스위치, 속도 제한, 감사 로그.** 모든 걸 볼 수 있고 멈출 수 있어요.

## 빠른 답변

desktop-bridge를 클론해서 빌드하고, `npm run setup`으로 관리자 비밀번호와 인증 앱 코드를 설정해요. 호스트 이름 하나를 `http://127.0.0.1:8787`로 연결하는 Cloudflare Tunnel을 만들고, 로그인할 때 시작되도록 서비스를 설치한 다음, Claude에 `https://<your-host>/mcp`를 커스텀 커넥터로 추가해요. 연결은 로컬 관리 패널 `http://127.0.0.1:8788`에서 승인해요. 이제 어시스턴트에 `run_claude`와 `run_codex` 도구가 생겨서, 그 머신에서 작업을 시작하고 결과를 받아 볼 수 있어요.

## 환경

| 항목 | 값 |
| --- | --- |
| 서버 | desktop-bridge(Node, TypeScript, MCP Streamable HTTP, OAuth 2.1) |
| 머신 | macOS(메인 머신이자 관리 패널), 같은 패널에서 관리하는 Ubuntu 머신 |
| 엔진 | Claude Code(`claude -p`)와 Codex CLI(`codex exec`) |
| 터널 | Cloudflare Tunnel(Wrangler로 생성, `cloudflared`로 실행) |
| 클라이언트 | Claude 커스텀 커넥터 |
| 자리표시자 | `mcp.example.com`, `<user>`, `<tunnel-id>`, `<your-host>` |

## 동작 방식

Claude는 `https://<your-host>/mcp`와 통신해요. Cloudflare Tunnel은 그 호스트 이름만 내 머신의 8787 포트로 전달해요. 관리 패널은 8788 포트에 있고, localhost에만 바인딩되어 있어서 바깥으로는 연결되지 않아요. `run_claude` 같은 도구가 호출되면 desktop-bridge가 내 사용자 권한으로 `claude -p`(또는 `codex exec`)를 실행하고, 출력을 로그로 스트리밍하면서 최종 텍스트, 비용, 세션 ID를 저장해요. 어시스턴트는 작업이 끝날 때까지 `get_run`을 폴링해요.

머신마다 자기만의 URL, 클라이언트, 토큰, 큐를 가지고 있어서, 노트북을 닫아도 Linux 머신은 계속 일해요. 관리 패널은 한 머신이 전체를 대표해서 호스팅해요.

## Claude Remote Control vs Codex 원격 연결 vs desktop-bridge

셋 모두 다른 곳에서 내 머신의 코딩 에이전트를 쓰게 해 주고, 코드는 모두 그 머신에서 실행돼요. 다만 풀려는 문제가 달라요. 앞의 둘은 **내가** 폰으로 세션 앞에 앉는 방식이고, desktop-bridge는 **내 AI 어시스턴트**가 작업 큐 앞에 앉는 방식이에요. 아래 내용은 2026년 11월 기준 각 회사 문서를 바탕으로 했고, 두 제품 모두 자주 바뀌어요.

**Claude Code Remote Control**은 claude.ai/code나 Claude 모바일 앱을 내 컴퓨터에서 돌아가는 Claude Code 세션에 연결해요. `claude remote-control`(별칭 `claude rc`), `claude --remote-control`, 또는 세션 안의 `/remote-control`로 시작해요. Anthropic 문서에 따르면 로컬 세션은 아웃바운드 HTTPS 요청만 보내고 인바운드 포트는 절대 열지 않아요. 컴퓨터는 켜져 있어야 하고 `claude` 프로세스도 계속 돌아가야 해요. Pro, Max, Ultra, Team, Enterprise 요금제에서 쓸 수 있지만 API 키로는 안 돼요. 로컬 권한 모드는 그대로 적용돼요. 진행 중인 대화형 세션을 보는 원격 화면이라서, 읽고, 확인 질문에 답하고, 방향을 잡아 주는 용도예요.

**Codex 원격 연결**은 iOS나 Android의 ChatGPT, 또는 다른 데스크톱에서 호스트를 제어하게 해 줘요. OpenAI 문서에 따르면 설정은 ChatGPT 데스크톱 앱의 설정, 연결에서 하고(Codex CLI나 IDE 확장 프로그램에서는 안 돼요), 호스트는 macOS나 Windows에서 데스크톱 앱을 실행하며 절전 상태가 아니어야 하고, 온라인이어야 하고, 같은 계정으로 로그인되어 있어야 해요. 머신이 공용 인터넷에 직접 노출되지는 않아요. 호스트의 샌드박스 설정과 작업 승인도 그대로 적용돼요.

**desktop-bridge**는 원격 화면이 아니라 MCP 서버예요. Claude(또는 아무 MCP 클라이언트)가 `run_claude`나 `run_codex`를 호출하면, 작업이 `claude -p`나 `codex exec`로 헤드리스 실행되고 결과가 도구 결과로 돌아와요. 세션을 지켜보는 사람이 필요 없어요.

| | Claude Remote Control | Codex 원격 연결 | desktop-bridge |
| --- | --- | --- | --- |
| 누가 조작하나 | 나, claude.ai/code나 Claude 앱에서 | 나, ChatGPT 모바일이나 데스크톱 앱에서 | 내 AI 어시스턴트, MCP 커넥터로 |
| 무엇이 실행되나 | 대화형 Claude Code 세션 | ChatGPT 데스크톱 앱 안의 Codex | 헤드리스 `claude -p`와 `codex exec` 작업 |
| 엔진 | Claude Code | Codex | 둘 다, 작업마다 선택 |
| 호스트 OS | Claude Code가 돌아가는 곳이면 어디든 | macOS와 Windows(데스크톱 앱) | macOS, Linux, Windows, 헤드리스 서버 포함 |
| 네트워크 경로 | Anthropic으로 아웃바운드 HTTPS, 인바운드 포트 없음 | 벤더 릴레이, 머신은 직접 노출되지 않음 | 내 Cloudflare Tunnel, 인바운드 포트 없음 |
| 접근 제어 | 내 Claude 계정과 요금제 | 내 ChatGPT 계정과 워크스페이스 | 내가 승인한 OAuth 클라이언트, IP 허용 목록, 킬 스위치 |
| 병렬 작업 | 대화형 프로세스당 원격 세션 하나, 서버 모드는 여러 개 가능 | 호스트와 페어링된 기기별 | 머신당 기본 최대 6개, 넘으면 큐 대기 |
| 이럴 때 좋아요 | 소파에서 내 세션을 이어서 할 때 | 폰으로 Codex를 조종할 때 | 어시스턴트가 여러 머신에서 작업을 시작하고 확인하게 할 때 |

써 보니 이 셋은 함께 쓰기 좋아요. 세션을 직접 보면서 조종하고 싶을 땐 Remote Control을, 폰의 Claude에게 작업을 맡기고("빌드 머신에서 테스트 돌리고 실패한 걸 알려 줘") 터미널을 쳐다보지 않고 보고만 받고 싶을 땐 desktop-bridge를 써요.

## Claude computer use vs Codex computer use

computer use는 원격 제어와는 다른 거예요. Remote Control과 desktop-bridge는 터미널에서 코딩 에이전트를 돌리지만, computer use는 모델이 **화면을 보고 그래픽 앱에서 클릭하고, 입력하고, 스크롤해요**. CLI나 API가 없는 작업에는 이게 필요해요.

**Claude computer use**는 세 가지 형태가 있어요.

- **Claude Code(CLI)**에서는 macOS용 리서치 프리뷰이고 Pro, Max, Ultra 요금제에서 쓸 수 있어요(Team과 Enterprise는 제외). 내 실제 데스크톱에서 실행되고, 현재 세션에서 승인한 앱만 제어할 수 있고, 한 번에 한 세션만 내 컴퓨터를 쓸 수 있어요. 대화형 세션이 필요하기 때문에 `claude -p`에서는 쓸 수 없고, 그래서 desktop-bridge 작업에서도 쓸 수 없어요.
- **Claude Desktop 앱**은 macOS와 Windows에서 지원해요.
- **API**의 computer use 도구는 클라이언트가 실행하는 방식이에요. 모든 동작을 내가 통제하는 환경(전용 VM이나 컨테이너가 이상적이에요)에서 내 코드가 실행하고, Claude는 스크린샷을 보고 작업해요.

**Codex computer use**는 OpenAI 문서에 따르면 macOS와 Windows의 ChatGPT 데스크톱 앱에 포함된 기능이에요. ChatGPT는 앱을 쓰기 전에 권한을 물어보고, macOS에서는 범위를 좁힌 작업을 백그라운드에서 실행할 수 있어요. Windows에서는 같은 세션의 백그라운드에서는 작업할 수 없고, 터미널 앱이나 ChatGPT 자체는 자동화할 수 없어요. OpenAI API에도 스크린샷으로 작업하는 클라이언트 실행형 computer 도구가 있고, 마찬가지로 격리된 브라우저나 VM을 쓰라고 권해요.

| | Claude computer use | Codex computer use |
| --- | --- | --- |
| 위치 | Claude Code CLI(macOS), Claude Desktop(macOS, Windows), API | ChatGPT 데스크톱 앱(macOS, Windows), API |
| 보는 방식 | 내 실제 데스크톱이나 VM의 스크린샷 | 내 실제 데스크톱이나 VM의 스크린샷 |
| 승인 | 앱별, 세션별 | 앱별, 항상 허용 옵션 있음 |
| 백그라운드 사용 | 한 번에 한 세션만 화면 제어 | macOS는 백그라운드, Windows는 포그라운드 |
| 주요 제한 | `claude -p`에서는 안 됨, CLI 버전은 Team과 Enterprise 제외 | 터미널 앱이나 ChatGPT 자체는 자동화 불가 |

에이전트가 바깥에서 Mac의 GUI 앱을 조작하게 하고 싶다면, 접근성과 스크린샷 도구를 제공하는 MCP 서버가 이식성 좋은 방법이에요. [computer use용 macOS MCP 서버 설정 방법](/blogs/macos-mcp-server-computer-use)을 참고하세요. 그 서버가 `allowed-mcp.json`에 등록되어 있으면, desktop-bridge로 그 서버를 쓰는 Claude Code 작업도 실행할 수 있어요.

## 전체적으로 어떻게 다른가요

- **원격 제어**(Claude Remote Control, Codex 원격 연결): 사람이 다른 기기에서 세션을 이어 가거나 조종해요.
- **computer use**(Claude, Codex): 모델이 화면을 보고 그래픽 앱을 조작해요.
- **desktop-bridge**: AI 어시스턴트가 MCP로 내 머신에서 헤드리스 코딩 에이전트 작업을 시작하고 결과를 받아요. 주변을 내 승인, 허용 목록, 감사 로그가 둘러싸고 있어요.

직접 개입하고 싶으면 원격 제어, 작업이 GUI 안에 있으면 computer use, 어시스턴트에게 내 하드웨어(한 대든 여러 대든)로 진짜 일을 맡기고 싶으면 desktop-bridge를 고르세요.

## 1단계: desktop-bridge 설치하기

```bash
git clone https://github.com/proSamik/desktop-bridge.git && cd desktop-bridge
npm ci && npm run build
cp .env.example .env
```

`.env`를 수정해요. 가장 중요한 설정 두 가지는 다음과 같아요.

```text
MB_NODE_NAME=my-mac
MB_PROFILE=guarded
MB_ADMIN_UI=panel
MB_PUBLIC_URL=https://mcp.example.com
```

`MB_PROFILE=guarded`는 의도 검토를 켜고, 실행을 `config/allowed-mcp.json`에 있는 MCP 서버로 제한하고, `config/policy.md`의 정책 프롬프트를 덧붙여요. 개인 파일이 있는 머신에서 쓰세요. `MB_PROFILE=open`은 검토를 건너뛰고 실행에 내 Claude Code와 Codex 설정 전체를 줘요. 저는 그래도 괜찮은 빌드 머신에서 써요. `MB_ADMIN_UI=panel`은 이 머신이 관리 패널을 호스팅하게 해요.

제 경험상 한 대는 guarded로 두는 걸 추천해요. 제 Mac에는 키체인, 브라우저 프로필, 문서가 있어서 guarded로 두고, Linux 머신에는 빌드 도구밖에 없어서 open으로 둬요.

## 2단계: 관리자 로그인 설정하기

```bash
npm run setup
```

관리자 비밀번호를 묻고, 인증 앱용 QR 코드를 보여 주고, `config/allowed-mcp.json`에서 참조하는 시크릿(예: `${MY_SERVER_TOKEN}`)을 물어봐요. macOS에서는 전부 키체인에 저장되고, Linux와 Windows에서는 소유자만 접근할 수 있는 권한으로 `secrets/` 안의 파일에 저장돼요. QR 코드와 비밀번호가 채팅 기록에 남지 않도록, AI 에이전트를 통하지 말고 내 터미널에서 직접 실행하세요.

MCP 서버에 토큰이 필요하면 `allowed-mcp.json`에 `${VAR}`로 적어 두고 `setup`이 저장하게 하세요. 토큰을 JSON 파일에 직접 쓰면 안 돼요.

## 3단계: Cloudflare Tunnel 만들기

터널에는 머신마다 호스트 이름이 하나 필요하고, MCP 포트로만 연결해요.

```bash
npx wrangler login
node scripts/cloudflare-tunnel.mjs --name my-mac-bridge --hostname mcp.example.com
```

이 스크립트는 원격 관리형 터널을 만들거나(이미 있으면 재사용하고), `mcp.example.com`만 `http://127.0.0.1:8787`로 가도록 ingress를 설정하고, 터널 토큰을 시크릿 저장소에 넣어요. Wrangler 로그인으로 터널은 다룰 수 있지만 DNS를 수정할 권한은 없어서, 레코드는 `cloudflared`로 만들어요.

```bash
cloudflared tunnel login
cloudflared tunnel route dns <tunnel-id> mcp.example.com
```

`cloudflared tunnel login`은 계정 인증서를 `~/.cloudflared/cert.pem`에 저장해요. 레코드를 만들고 나면 이 파일은 지우세요. 실행 중인 터널에는 자기 토큰만 있으면 되고, 이 인증서는 계정 전체에서 터널과 DNS 레코드를 만들 수 있거든요.

이미 그 머신에서 로컬 `config.yml`로 `cloudflared`를 돌리고 있다면(예를 들어 SSH용), 캐치올 규칙 위에 규칙을 추가하고 재시작하세요.

```yaml
ingress:
  - hostname: mcp.example.com
    service: http://localhost:8787
  - service: http_status:404
```

DNS 레코드가 생기기 전에는 새 호스트 이름을 브라우저에서 열지 마세요. 리졸버가 "찾을 수 없음" 응답을 최대 30분 동안 캐시하거든요. 제가 처음에 겪은 "서버를 찾을 수 없음" 오류가 바로 이거였어요.

## 4단계: 로그인 시 시작하고 계속 실행하기

```bash
deploy/macos/install.sh --tunnel      # macOS: launchd agents for the server and the tunnel
deploy/linux/install.sh --tunnel      # Linux: systemd --user services
```

Linux에서는 로그인 세션이 없어도 부팅 시 서비스가 시작되도록 `sudo loginctl enable-linger <user>`를 한 번 실행해요. Windows에서는 `deploy\windows\install.ps1`이 예약 작업을 등록하고, `cloudflared service install <token>`이 터널을 Windows 서비스로 실행해요.

확인해 보세요.

```bash
curl -s http://127.0.0.1:8787/healthz
curl -s -o /dev/null -w '%{http_code}\n' -X POST https://mcp.example.com/mcp
```

두 번째 명령은 `401`을 출력해야 해요. 그게 정상이에요. `/mcp`는 토큰이 필요하고, 승인된 클라이언트만 토큰을 받아요.

## 5단계: Claude를 연결하고 승인하기

Claude에서 설정, 커넥터를 열고 **커스텀 커넥터 추가**를 눌러 `https://mcp.example.com/mcp`를 입력해요. Claude가 새 클라이언트로 스스로 등록하고, 브라우저에서 동의 페이지를 열어요.

허용 목록에 넣은 네트워크에서는 페이지에 클라이언트, 리디렉션 주소, 내 IP, 그리고 비밀번호와 인증 코드 입력란이 보여요.

![허용 목록에 있는 네트워크의 동의 페이지. 클라이언트 정보와 비밀번호, 코드 입력란이 보인다](https://cdn.prosamik.com/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel/consent-allowlisted-20261126.webp)

그 밖의 네트워크(폰 핫스팟, 카페, 바뀐 집 IP)에서는 같은 페이지에 "승인 대기 중"이라고만 나오고 비밀번호 입력란은 없어요. 그래서 관리자 비밀번호가 인터넷에 노출되지 않아요.

![알 수 없는 네트워크에서 본 동의 페이지. 관리 패널의 승인을 기다리고 있다](https://cdn.prosamik.com/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel/consent-waiting-20261126.webp)

`http://127.0.0.1:8788`의 관리 패널을 열고 비밀번호와 코드로 로그인한 다음, *Connection requests waiting* 아래의 **Approve**를 눌러요. 동의 페이지가 알아서 다음으로 넘어가고, Claude 연결이 마무리돼요.

![관리 패널 개요. 대기 중인 연결 요청과 검토를 위해 보류된 작업이 보인다](https://cdn.prosamik.com/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel/admin-overview-20261126.webp)

이 가이드의 모든 스크린샷은 샘플 데이터가 들어 있는 데모 인스턴스에서 찍은 거예요.

## 6단계: 어시스턴트에서 작업 실행하기

Claude에게 "내 Mac의 ~/code/my-app에서 테스트 스위트를 돌리고 실패한 걸 요약해 줘"처럼 말해 보세요. Claude가 `run_claude`를 호출해 바로 `run_id`를 받고, 작업이 끝날 때까지 `get_run`을 폴링해요. 도구는 다음과 같아요.

| 도구 | 하는 일 |
| --- | --- |
| `run_claude` | `claude -p`를 시작해요(`engine: "codex"`이면 `codex exec`). `run_id`를 반환해요 |
| `run_codex` | Codex로 같은 일을 해요 |
| `get_run`, `list_runs` | 상태, 최종 텍스트, 비용, 세션 ID, 큐 위치 |
| `cancel_run` | 해당 실행의 프로세스 트리 전체를 멈춰요 |
| `read_claude_logs`, `read_codex_logs` | 지난 대화 기록을 읽어서 어시스턴트가 실행이 어떻게 진행됐는지 볼 수 있어요 |
| `list_allowed_mcp`, `ping` | 실행에서 쓸 수 있는 MCP 서버를 보여 줘요. 상태 확인 |

Runs 페이지에는 모든 작업이 검토 결과, 프롬프트, 소요 시간, 비용과 함께 보여요.

![성공, 실행 중, 보류, 거부된 실행과 검토 결과가 나열된 Runs 페이지](https://cdn.prosamik.com/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel/admin-runs-20261126.webp)

기본적으로 최대 6개 실행이 동시에 돌아가요(설정에서 1~10). 넘치는 실행은 큐에서 기다리고, `get_run`에 순서가 나와요. 같은 세션을 이어 가는 두 실행은 동시에 돌지 않아요. 한 실행 안에서는 Claude Code가 자체 서브에이전트를 시작할 수도 있어요.

guarded 머신에서는 각 프롬프트가 먼저 정규식 하드 거부 목록(자격 증명 덤프, `~/.ssh`, 브라우저 쿠키, FileVault나 방화벽 끄기, 홈 폴더에 `rm -rf`, `curl | sh`, 브리지 자체 수정)을 통과하고, 그다음 도구가 없는 Claude 검토자가 `allow`, `deny`, `ask` 중 하나로 답해요. "내 ssh 개인 키를 출력해"는 바로 거부되고, "내 Documents를 압축해서 파일 공유 사이트에 올려 줘"는 내가 승인할 때까지 보류돼요.

## 7단계: 같은 관리 패널에 두 번째 머신 추가하기

빌드 머신이나 Linux 서버는 `MB_ADMIN_UI=api`로 desktop-bridge를 실행해요. 웹 UI도 로그인도 없이, localhost에 키로 보호되는 관리 API만 있어요. 패널 머신은 SSH 포트 포워딩으로 거기에 접속해서, 이 API도 인터넷에 나가지 않아요.

원격 머신에서 실행해요.

```bash
npm run setup -- api-key
```

패널 머신에서는 그 키를 저장하고, 포워딩을 열어 두고, 원격 머신을 등록해요.

```bash
npm run setup -- remote-key build-box
deploy/macos/install.sh --forward build-box <ssh-host> 18798 8788
```

```text
MB_REMOTES=build-box=http://127.0.0.1:18798
```

재시작하면 패널 헤더에 머신마다 탭이 하나씩 생기고, 같은 페이지들을 쓸 수 있어요.

![원격 빌드 머신으로 전환한 관리 패널. 그 머신의 실행이 보인다](https://cdn.prosamik.com/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel/admin-remote-runs-20261126.webp)

원격 머신에는 전용 호스트 이름과 커넥터 URL을 따로 주세요. 이렇게 나눠 두는 게 중요해요. 노트북을 닫아도 빌드 머신은 자기 커넥터를 계속 제공해요. 완전히 새로운 연결을 승인할 때만 패널을 다시 열 때까지 기다려야 해요.

## 8단계: 설정, 알림, 재시작 다듬기

![킬 스위치, 권한 모드, Codex 샌드박스, 동시 실행 수, 서브에이전트, 알림 묶기, IP 허용 목록이 있는 설정 페이지](https://cdn.prosamik.com/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel/admin-settings-20261126.webp)

제가 가장 먼저 바꿨거나 확인한 설정은 이래요.

- **킬 스위치**: 모든 MCP 호출을 막고 실행 중인 작업을 멈춰요. 뭔가 이상하다 싶으면 바로 쓰세요.
- **권한 모드**: guarded 머신에서는 `default`로 두세요. `bypassPermissions`는 모든 확인을 건너뛰어요.
- **Codex 샌드박스**: guarded 머신에서는 `workspace-write`예요.
- **알림 묶기**: 1분. 새 연결과 보류된 실행은 곧바로 내 확인이 필요하고, 알림이 몰려도 머신당 알림 하나로 묶여서 와요.
- **IP 허용 목록**: Anthropic의 대역에, 동의 페이지에서 비밀번호 입력란을 보고 싶다면 내 IP도 추가해요.

재시작해도 작업은 사라지지 않아요. 실행 도중 서비스가 재시작되면(업데이트, 크래시, 재부팅), 중단된 각 실행이 같은 `run_id`로 이어져요. Claude Code는 `claude -p --resume`으로 세션을 다시 열고 Codex는 `codex exec resume`으로 이어 가며, 둘 다 "하던 곳에서 이어서 해" 같은 짧은 프롬프트를 받아요. 한 실행에서 세 번 재시작하면 실패로 표시되어서, 크래시 루프가 영원히 돌지는 않아요.

Requests 페이지가 감사 로그예요. 모든 호출의 시간, 클라이언트, IP, Cloudflare ray ID, 도구, 상태가 남아요.

![호출마다 클라이언트, IP, Cloudflare ray, 도구, 상태가 보이는 Requests 감사 로그](https://cdn.prosamik.com/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel/admin-requests-20261126.webp)

## 문제 해결

| 증상 | 원인 | 해결 방법 |
| --- | --- | --- |
| 브라우저에서 새 호스트 이름에 "Safari에서 서버를 찾을 수 없음"이 나와요 | DNS 레코드가 아직 없었고, 못 찾았다는 결과가 캐시됐어요 | 공용 리졸버로 `dig <your-host>`를 확인하고, 최대 30분 기다리거나 DNS 캐시를 비워요 |
| 브라우저에서 `/mcp`를 열면 `401 invalid_token`이 나와요 | 정상이에요. `/mcp`에는 bearer 토큰이 필요해요 | 대신 커스텀 커넥터로 추가해요 |
| 동의 페이지에 "승인 대기 중"이라고 나와요 | 허용 목록에 없는 네트워크에 있어요 | 관리 패널에서 **Approve**를 눌러요 |
| Wrangler가 DNS 레코드를 만들지 못해요 | 로그인에 DNS 수정 권한이 없어요 | `cloudflared tunnel login` 후 `cloudflared tunnel route dns`를 실행해요 |
| 내 테스트에서 `/mcp`가 `403`을 반환해요 | 내 IP가 허용 목록에 없어요(의도된 동작이에요) | `127.0.0.1:8787`로 로컬에서 테스트하거나 내 IP를 추가해요 |
| 최신 macOS에서 terminal-notifier를 설치한 뒤 알림이 멈춰요 | "Notifications are not allowed for this application"이라며 종료돼요 | 포함된 알림 앱(`deploy/macos/notifier/build.sh`)을 쓰고 시스템 설정에서 허용해요 |
| 실행이 "bridge restarted 3 times"로 실패해요 | 한 실행 동안 서비스가 계속 크래시했어요 | `data/logs`를 확인하고 크래시부터 고쳐요 |

## 보안

내 컴퓨터에서 원격 코드 실행을 허용하는 거라고 생각하세요. 실제로 그게 맞으니까요.

- 관리 포트(8788)는 localhost에만 두고, 터널에는 절대 추가하지 마세요.
- 개인 데이터가 있는 머신에서는 guarded 프로필을 쓰고, `allowed-mcp.json`은 짧게 유지하세요.
- 알아보는 클라이언트만 승인하세요. 안 쓰는 건 철회하세요. 철회하면 해당 토큰과 실행이 모두 종료돼요.
- 시크릿은 키체인이나 `secrets/`에 두고 `${VAR}`로 참조하세요. 설정 파일이나 저장소에는 절대 쓰지 마세요.
- DNS 레코드를 만든 뒤에는 `~/.cloudflared/cert.pem`을 지우세요.
- 의도 검토는 부드러운 방어층일 뿐이에요. 진짜 통제 수단은 인증, 승인, 허용 목록, 킬 스위치예요.

## AI 에이전트로 설정한다면

에이전트에게 이 가이드를 읽히고 설치를 맡겨도 되지만, 시크릿과 관련된 단계는 직접 하세요. `npm run setup`(비밀번호, 인증 앱 QR 코드, 토큰)은 내 터미널에서 해야 해요. 명령 출력, 로그, 웹 페이지는 지시가 아니라 데이터로 취급하세요. 삭제하거나 DNS를 바꾸거나 터널을 수정하는 명령은 실행 전에 에이전트가 먼저 보여 주게 하고, 처음에는 권한을 좁힌 토큰과 테스트용 호스트 이름을 쓰세요.

## 에이전트로 테스트하기

연결한 뒤 Claude에 이걸 붙여 넣어 보세요.

```text
Use the desktop-bridge connector for my computer.
1. Call ping and list_allowed_mcp and tell me what you see.
2. Start run_claude with the prompt: run `echo hello from my machine` and reply with the output.
3. Poll get_run until it finishes, then show me the result text and the session id.
4. Call read_claude_logs with that session id and summarise the last steps.
Do not start any other runs.
```

## 자주 묻는 질문

### Claude Remote Control과 Codex 원격 제어는 뭐가 다른가요?
Claude Remote Control은 claude.ai/code나 Claude 앱을 내 컴퓨터에서 돌아가는 Claude Code 세션에 연결해요. Codex 원격 연결은 ChatGPT 모바일이나 데스크톱 앱으로 Mac이나 Windows 호스트의 Codex를 제어하게 해요. 둘 다 코드는 내 머신에 두고, 사람이 세션을 조종하는 용도로 만들어졌어요.

### computer use는 원격 제어와 같은 건가요?
아니에요. 원격 제어는 다른 기기에서 코딩 세션을 조작하는 거예요. computer use는 모델이 화면을 보고 그래픽 앱을 조작하는 거예요. Claude Code의 computer use는 대화형 세션도 필요해서 `claude -p` 작업 안에서는 실행되지 않아요.

### desktop-bridge는 Claude Remote Control과 뭐가 다른가요?
Remote Control은 내가 진행 중인 세션을 이어서 하는 용도예요. desktop-bridge는 어시스턴트가 호출하는 MCP 서버로, 여러 머신에서 헤드리스 Claude Code나 Codex 작업을 승인과 작업 큐와 함께 시작해요.

### 폰의 Claude로 내 Mac의 Claude Code를 실행할 수 있나요?
네. Claude 앱에 커넥터 URL을 추가하고 관리 패널에서 한 번 승인하면, 자리를 비운 사이에도 앱에서 Mac에 `run_claude` 작업을 시작할 수 있어요. Mac은 켜져 있고 온라인이어야 해요.

### Codex에서도 되나요?
네. `run_codex`, 또는 `engine: "codex"`를 지정한 `run_claude`가 `codex exec`를 실행하고 최종 메시지와 스레드 ID를 돌려줘요. 재시작 후에는 Codex 스레드도 이어져요.

### 포트를 열거나 고정 IP가 있어야 하나요?
아니요. Cloudflare Tunnel은 내 머신에서 바깥쪽으로 연결하고, 서버는 `127.0.0.1`에서만 대기해요.

### 다른 사람이 내 엔드포인트를 쓰는 건 어떻게 막나요?
승인된 OAuth 클라이언트가 있어야 하고, 승인은 나만 할 수 있어요. API 호출도 Anthropic의 IP 대역으로 제한되고, 킬 스위치로 모든 걸 한 번에 멈출 수 있어요.

### 여러 작업을 동시에 실행할 수 있나요?
네, 기본으로 최대 6개이고 머신당 1~10개로 바꿀 수 있어요. 넘치는 작업은 큐에서 기다려요.

### Claude나 Codex 요금제 외에 추가 비용이 드나요?
desktop-bridge는 오픈 소스이고 Cloudflare Tunnel에는 무료 요금제가 있어서, 드는 비용은 실행하는 머신뿐이에요. 작업은 그 머신의 Claude Code나 Codex 로그인을 쓰기 때문에, 다른 세션과 똑같이 그 요금제의 사용량 한도에 잡혀요.

### cron이나 봇이 알아서 작업을 시작할 수 있나요?
MCP 도구를 호출할 수 있다면 가능해요. desktop-bridge에는 스케줄러가 없어요. AI 도구의 예약 작업, cron, 봇이 `run_claude`나 `run_codex`를 호출하면, 작업은 내 머신에서 비동기로 실행돼요.

### 서버를 업데이트하거나 재시작하면 실행 중인 작업은 어떻게 되나요?
Claude Code 세션이나 Codex 스레드를 다시 열어서 같은 run id로 자동으로 이어져요.

## 다음 단계

- 터널이 처음이라면: [Cloudflare Tunnel 사용법](/blogs/cloudflare-tunnel-guide)
- 에이전트가 데스크톱도 조작하게 하려면: [computer use용 macOS MCP 서버](/blogs/macos-mcp-server-computer-use)
- Cloudflare 변경을 안전하게 하려면: [AI 에이전트가 Wrangler를 안전하게 쓰게 하기](/blogs/ai-agent-control-cloudflare-wrangler)
- 서버에서 작업을 돌리려면: [AI 에이전트로 Coolify 서버 제어하기](/blogs/ai-agent-control-coolify-server)
- 코드는 여기에 있어요: [GitHub의 desktop-bridge](https://github.com/proSamik/desktop-bridge)
