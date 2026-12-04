---
title: claude mcp add로 Claude Code에 MCP 서버 추가하기 (스코프, 환경 변수, 헤더)
seoTitle: Claude Code에 MCP 서버 추가하는 법 (claude mcp add)
description: claude mcp add로 stdio와 HTTP MCP 서버를 Claude Code에 추가하는 방법이에요. local, project, user 스코프, -e 환경 변수, --header 토큰, /mcp 확인, <token> 함정까지 정리했어요.
category: MCP 서버
publishedAt: 2026-12-01T02:10:33+05:30
updatedAt: 2026-12-01T02:10:33+05:30
order: 109
readTime: 14 min
primaryKeyword: claude mcp add
keywords: [claude mcp add, claude code mcp 서버 추가, claude code mcp 스코프, claude mcp add user, claude mcp add 환경 변수, claude mcp add header, mcp.json claude code, claude code mcp 안 보임, claude mcp list, mcp 서버 cursor codex grok]
related: [codex-mcp-server-setup, swift-ios-app-mcp-server-wifi, deploy-mcp-server-nextjs-coolify, figma-mcp-server-linux-vps-headless]
subclipBlurb: Subclip의 iPhone용 AI 비디오 에디터에는 MCP 서버가 들어 있어서, claude mcp add 한 줄이면 Claude Code가 폰에 있는 영상 프로젝트를 편집하고 그 과정을 바로 볼 수 있어요.
rankizzBlurb: Rankizz는 MCP와 Claude Code 사용법 글이 Google에서 순위가 오르는지, AI 검색에 인용되는지 추적해 줘요. 웹 앱, REST API, MCP 서버를 제공해요.
---

`claude mcp add`를 쓰면 한 줄로 MCP 서버를 Claude Code에 등록할 수 있어요. 이 글을 읽으면 세 가지 스코프 중 무엇을 골라야 하는지, 로컬 서버에는 환경 변수를, 원격 서버에는 Bearer 토큰을 어떻게 넘기는지, 서버가 제대로 로드됐는지 어떻게 확인하는지 알 수 있어요. 복사한 설정 명령에 `<token>`이 그대로 들어 있으면 Claude Code가 실행되기도 전에 실패하는 이유도 설명해요.

이 글은 iPhone 영상 편집기를 만들면서 같은 서버를 Claude Code에 여러 번 추가해 본 경험에서 나왔어요. 처음에는 환경 변수 두 개를 받는 Node stdio 브리지였고, 나중에는 앱 안에 들어 있는 HTTP 서버였어요. 그 과정에서 대표적인 실수를 둘 다 해 봤는데, "처음에 막혔던 것들" 절에 적어 뒀어요. 명령어는 macOS의 Claude Code 2.1에서 `claude mcp add --help`와 맞춰 가며 확인했어요.

![다이어그램: claude mcp add는 서버를 세 가지 스코프 중 하나에 기록해요. Local은 -s 플래그가 없을 때의 기본값으로, ~/.claude.json 안에서 현재 폴더 경로 아래에 저장되고 그 폴더에서 Claude Code를 시작할 때만 로드돼요. Project는 -s project로, 저장소 루트의 .mcp.json에 저장되어 git으로 공유되고 각자 한 번씩 승인해요. User는 -s user로, ~/.claude.json 최상위에 저장되어 모든 폴더에서 로드돼요. 그다음 새 Claude Code 세션을 시작하고 /mcp로 확인해요.](https://cdn.prosamik.com/blogs/claude-mcp-add-claude-code-scopes/claude-mcp-scopes-20261201.webp)

## 바로 결론부터

1. 로컬 프로그램(stdio)이라면: `claude mcp add -s user my-server -e API_KEY=<value> -- node /path/to/server.js`
2. 원격 서버(HTTP)라면: `claude mcp add -s user --transport http my-server https://mcp.example.com/mcp --header "Authorization: Bearer <value>"`
3. 엔터를 누르기 전에 `<...>` 자리표시자를 전부 실제 값으로 바꾸세요. zsh와 bash에서 `<`는 "파일에서 읽기"라는 뜻이에요.
4. 새 Claude Code 세션을 시작하고 `/mcp`를 실행하면 서버가 연결된 상태와 도구 목록이 보여요.
5. 내 도구는 어디서나 쓰도록 `-s user`, 팀 서버는 `.mcp.json`에 들어가는 `-s project`를 쓰세요. 기본값인 local 스코프는 폴더 하나에만 속한 서버에만 쓰세요.

## 테스트한 환경

| 항목 | 값 |
|---|---|
| Claude Code | 2.1(CLI), macOS, zsh |
| 서버 1 | 의존성 없는 Node stdio MCP 브리지. 환경 변수 두 개(주소와 토큰)로 설정 |
| 서버 2 | iPhone 앱 안에 들어 있는 MCP 서버. `http://<phone-ip>:48081/mcp`에서 Streamable HTTP, Bearer 토큰 사용 |
| 서버 2로 테스트한 다른 클라이언트 | Codex CLI, Cursor CLI(`cursor-agent`), Grok CLI |
| 이 글의 자리표시자 | `my-server`, `<token>`, `<phone-ip>`, `mcp.example.com`, `/path/to/server.js` |

## 명령어를 하나씩 뜯어보기

`claude mcp add --help`에 나오는 형태는 이래요.

```text
claude mcp add [options] <name> <commandOrUrl> [args...]
```

| 부분 | 역할 |
|---|---|
| `<name>` | Claude Code가 `/mcp`에 보여 주는 이름이고, 도구 이름 앞에 붙는 접두사예요(`mcp__my-server__list_projects`) |
| `<commandOrUrl>` | 실행할 프로그램(stdio) 또는 서버 URL(HTTP, SSE) |
| `[args...]` | 프로그램에 넘기는 인자예요. Claude Code의 옵션으로 읽히지 않게 앞에 `--`를 붙여요 |
| `-t, --transport` | `stdio`(기본값), `http`, `sse` |
| `-s, --scope` | `local`(기본값), `project`, `user` |
| `-e, --env KEY=value` | stdio 서버용 환경 변수예요. 여러 개면 반복해요 |
| `-H, --header "Name: value"` | HTTP, SSE 서버용 헤더예요. 여러 개면 반복해요 |
| `--client-id`, `--client-secret`, `--callback-port` | 미리 등록한 클라이언트가 필요한 OAuth 서버용 |

습관 두 가지만 들이면 헷갈릴 일이 대부분 사라져요. 이름은 `add` 바로 뒤에 쓰고, 서버 자체의 명령 앞에는 `--`를 붙이세요. `-e`와 `-H`는 값을 여러 개 받기 때문에, 그 뒤에 쓴 이름이 값 하나로 읽힐 수 있어요. `claude mcp add my-server -e A=1 -e B=2 -- node server.js`처럼 쓰면 모든 부분이 Claude Code가 기대하는 자리에 들어가요.

## 1단계: 환경 변수와 함께 로컬(stdio) 서버 추가하기

stdio 서버는 Claude Code가 직접 실행해서 stdin과 stdout으로 대화하는 프로그램이에요. 설정은 환경 변수로 넘기고, 변수마다 `-e`를 하나씩 써요.

```bash
claude mcp add -s user my-server \
  -e MY_SERVER_URL=http://<phone-ip>:48081 \
  -e MY_SERVER_TOKEN=<token> \
  -- node /path/to/server.js
```

`Added stdio MCP server my-server with command: node /path/to/server.js to user config` 같은 줄이 나와야 해요. 마지막 단어가 스코프를 알려 줘요. `local config`와 프로젝트 폴더 이름이 보인다면 기본값인 local 스코프에 들어간 거예요(3단계 참고).

스크립트는 절대 경로로 쓰세요. Claude Code는 세션이 열려 있는 폴더에서 서버를 실행하기 때문에, `./server.js`는 딱 한 곳에서만 동작해요.

## 2단계: 헤더와 함께 원격(HTTP) 서버 추가하기

원격 서버는 이미 어딘가에서 돌고 있으니까, 명령 대신 URL을 넘겨요. API 키를 쓰는 서버는 대부분 `Authorization` 헤더를 요구해요.

```bash
claude mcp add -s user --transport http my-server http://<phone-ip>:48081/mcp \
  --header "Authorization: Bearer <token>"
```

제 iPhone 앱의 설정 화면에 나오는 줄이 바로 이거예요. 실제 주소와 토큰이 채워져 있어요. 1단계의 stdio 브리지를 대체해서, Node도 디스크의 파일도 필요 없이 한 줄이면 끝나요.

헤더에 공백이 있으니 전체를 따옴표로 감싸세요. OAuth 서버라면 헤더를 빼세요. Claude Code가 인증이 필요한 서버로 표시해 주고, `/mcp`에서 로그인하면 돼요(`claude mcp login my-server`도 가능해요).

JSON을 그대로 붙여 넣고 싶다면 `claude mcp add-json`이 설정 파일과 같은 형태를 받아요.

```bash
claude mcp add-json -s user my-server '{"type":"http","url":"https://mcp.example.com/mcp","headers":{"Authorization":"Bearer <token>"}}'
```

## 3단계: 알맞은 스코프 고르기

스코프에 따라 서버가 어느 설정 파일에 들어가고, 그래서 어디서 로드되는지가 정해져요. 제가 가장 놀랐던 부분이에요.

| 스코프 | 플래그 | 저장 위치 | 로드되는 때 | 이럴 때 쓰세요 |
|---|---|---|---|---|
| Local | 없음(기본값) 또는 `-s local` | `~/.claude.json`의 현재 폴더 경로 아래 | 바로 그 폴더에서 Claude Code를 시작할 때 | 한 프로젝트에서만 의미 있고 내 개인 토큰을 쓰는 서버 |
| Project | `-s project` | 저장소 루트의 `.mcp.json` | 누군가 저장소를 열고 한 번 승인했을 때 | 저장소를 쓰는 모두가 가져야 하는 팀 서버 |
| User | `-s user` | `~/.claude.json` 최상위 | 내 컴퓨터의 모든 Claude Code 세션 | 내 도구: 폰 브리지, Figma, 어디서나 쓰는 데이터베이스 |

규칙이라기보다 경험에서 나온 조언인데, 개인 도구는 `-s user`, 팀 도구는 `-s project`를 쓰세요. 기본값인 local 스코프는 일부러 쓸 때만 쓰세요. `-s` 없이 추가한 서버는 다른 폴더에서 Claude Code를 시작하는 순간 "사라진" 것처럼 보여요.

**Project 스코프와 시크릿.** `.mcp.json`은 git에 들어가니까 토큰은 절대 넣지 마세요. Claude Code는 `.mcp.json` 안의 환경 변수를 펼쳐 주기 때문에, 파일에는 `"Authorization": "Bearer ${MY_SERVER_TOKEN}"`이라고 쓰고, 각자 자기 셸에 `MY_SERVER_TOKEN`을 설정하면 돼요. 또 프로젝트 서버는 연결하기 전에 각자 승인해야 해요. 승인하기 전까지 `claude mcp list`에는 승인 대기로 표시돼요.

## 4단계: 새 세션을 시작해서 로드됐는지 확인하기

MCP 서버는 Claude Code 세션이 시작될 때 로드돼요. 실행 중인 세션 안에서 추가했거나 다른 터미널에서 추가한 서버는 그 세션에 반영되지 않아요. 새 세션을 시작하고(또는 `/exit` 후 `claude`를 다시 실행하고) 이렇게 입력하세요.

```text
/mcp
```

서버가 연결된 상태로 도구 개수와 함께 보여야 해요. 일반 터미널에서는 명령 두 개로도 같은 결과를 볼 수 있어요.

```bash
claude mcp list            # every server, health-checked
claude mcp get my-server   # scope, status, type, command or URL
```

제가 쓰는 Figma MCP 서버에서 `claude mcp get`을 실행한 실제 출력이에요(경로는 줄였어요).

```text
TalkToFigma:
  Scope: User config (available in all your projects)
  Status: ✔ Connected
  Type: stdio
  Command: bun
  Args: run /path/to/claude-code-figma-free-mcp-server-plugin/dist/server.js
  Environment:

To remove this server, run: claude mcp remove TalkToFigma -s user
```

여기서 "Connected"는 MCP 서버 프로세스가 시작됐다는 뜻일 뿐이에요. 이 서버는 릴레이를 거쳐 Figma 플러그인과 통신하는데, 플러그인이 멈춰 있어서 도구를 호출할 때마다 타임아웃이 났어요. 서버는 연결됐다고 나오는데 도구가 실패한다면, 서버 자체가 의존하는 쪽을 살펴보세요.

## 5단계: 서버 수정하거나 삭제하기

수정 명령은 없어요. 서버를 삭제하고 새 값으로 다시 추가하세요.

```bash
claude mcp remove my-server -s local   # leave out -s to remove it from whichever scope has it
claude mcp add -s user my-server ...
```

같은 이름이 두 스코프에 있으면 범위가 좁은 쪽이 이겨요. local이 project보다, project가 user보다 우선이에요. 그래서 특정 폴더에서만 팀 서버를 내 토큰으로 덮어쓸 수 있어요. 반대로 오래된 local 사본이 방금 고친 user 스코프 서버를 가리기도 하니까, 뭔가 바꾼 뒤에는 `claude mcp get my-server`로 확인하세요.

## 처음에 막혔던 것들

폰의 MCP 서버를 처음 추가했을 때 겪은 두 가지 실패를, 일어난 순서대로 적었어요.

| 증상 | 원인 | 해결 |
|---|---|---|
| `(eval):1: no such file or directory: token`이 뜨고 아무것도 추가되지 않아요 | 자리표시자 `-e MY_SERVER_TOKEN=<token>`이 그대로 든 설정 명령을 붙여 넣었어요. Claude Code가 실행되기 전에 셸이 `<token>`을 "`token`이라는 파일을 stdin으로 보내라"로 읽었어요. | 자리표시자를 실제 값으로 바꾸세요. 값에 `<`나 `>`가 정말 들어 있다면 작은따옴표로 감싸세요. |
| `Added stdio MCP server ... to local config`라고 나왔는데 다른 폴더에서는 도구가 없어요 | `-s`를 안 써서, 마침 있던 폴더의 local 스코프에 서버가 들어갔어요 | `claude mcp remove my-server`로 지우고 `-s user`를 붙여 다시 추가하세요 |
| 추가한 직후인데도 도구가 안 보여요 | 실행 중인 세션이 서버를 추가하기 전에 시작됐어요 | 새 Claude Code 세션을 시작하고 `/mcp`를 확인하세요 |

가이드나 README, 앱이 꺾쇠 자리표시자가 든 설정 명령을 보여 줄 때마다 첫 번째 실수는 쉽게 나와요. 문서에서는 자리표시자가 괜찮아요. 하지만 앱의 설정 화면이라면 실제 값을 채워 넣고 복사 버튼을 달아 주세요. 제 앱도 그렇게 고쳤어요.

## 같은 서버를 Codex, Cursor, Grok에 추가하기

서버가 Streamable HTTP를 지원하면 주요 에이전트 CLI는 모두 쓸 수 있지만, 형식은 각자 달라요. 같은 폰 서버로 네 가지를 다 테스트했어요.

| 클라이언트 | 추가 방법 |
|---|---|
| Claude Code | `claude mcp add -s user --transport http my-server <url> --header "Authorization: Bearer <token>"` |
| Codex CLI | `~/.codex/config.toml`에 `[mcp_servers.my-server]`를 쓰고 `url`과 `http_headers = { Authorization = "Bearer <token>" }`를 설정한 뒤 Codex를 재시작해요 |
| Cursor | `~/.cursor/mcp.json`에 `mcpServers.my-server`를 쓰고 `url`과 `headers`를 설정한 뒤 한 번 승인해요(`cursor-agent mcp enable my-server`) |
| Grok CLI | `grok mcp add my-server <url> --transport http -H "Authorization: Bearer <token>"` |

각자 스코프 함정도 따로 있어요. Grok은 신뢰하지 않는 폴더 안에서 project 스코프로 추가한 서버를 시작하지 않았고("repo-local (project-scoped) server not started for an untrusted folder"), Cursor는 활성화할 때까지 "has not been approved"라고 알려 줬어요. 전체 테스트 기록은 [Swift 앱에 MCP 서버를 만든 글](/blogs/swift-ios-app-mcp-server-wifi)에, Codex의 설정 옵션은 [Codex CLI에 MCP 서버 추가하기](/blogs/codex-mcp-server-setup)에 있어요.

## 설정을 건드리지 않고 서버 테스트하기

서버를 만드는 중에는 테스트할 때마다 `~/.claude.json`에 기록되는 게 싫잖아요. Claude Code는 한 번 실행하는 동안만 파일에서 서버를 불러올 수 있어요.

```bash
cat > mcp-test.json <<'EOF'
{ "mcpServers": { "my-server": { "type": "http", "url": "http://<phone-ip>:48081/mcp",
  "headers": { "Authorization": "Bearer <token>" } } } }
EOF
claude -p "Using only the my-server tools, call list_projects and tell me how many there are." \
  --mcp-config mcp-test.json --strict-mcp-config --allowedTools "mcp__my-server"
```

`--strict-mcp-config`는 설정된 다른 서버를 전부 무시하고, `--allowedTools`는 헤드리스 실행에서 이 서버의 도구만 미리 승인해 줘요. 끝나면 파일은 지우세요. 토큰이 들어 있어요.

## 문제 해결

| 증상 | 원인 | 해결 |
|---|---|---|
| 셸에서 `no such file or directory: <word>`가 떠요 | 명령에 바꾸지 않은 `<placeholder>`가 남아 있어요 | 실제 값을 채우거나 작은따옴표로 감싸세요 |
| 서버가 한 폴더에서만 동작해요 | local 스코프로 추가했어요 | `-s user`로 다시 추가하세요 |
| `/mcp`에 서버가 안 나와요 | 추가하기 전에 세션이 시작됐거나, 스코프나 폴더가 달라요 | 새 세션을 시작하고, `claude mcp get my-server`로 어디에 있는지 확인하세요 |
| 프로젝트 서버가 승인 대기로 나와요 | `.mcp.json` 서버는 각자 승인해야 해요 | Claude Code가 물어볼 때 승인하거나, `claude mcp reset-project-choices`로 선택을 초기화하세요 |
| 상태는 연결됨인데 도구 호출이 전부 타임아웃돼요 | 서버는 돌고 있지만 그 뒤의 백엔드(플러그인, 앱, 기기)가 응답하지 않아요 | 백엔드를 고치세요. 제 폰 서버는 앱을 화면에 켜 둬야 했어요 |
| HTTP 서버에서 `401`이나 "Missing or wrong token"이 떠요 | `--header`의 토큰이 틀렸거나 초기화됐어요 | 삭제하고 현재 토큰으로 다시 추가하세요 |
| 명령을 바꿨는데 아무 일도 없어요 | `add`는 덮어쓰지 않아요. 더 좁은 스코프에 있는 예전 사본이 우선해요 | `claude mcp remove my-server`, 다시 추가, `claude mcp get`으로 확인하세요 |

## 보안

- **헤더와 `-e` 값은 비밀번호처럼 다루세요.** `~/.claude.json`에 평문으로 저장돼요. 이 파일을 커밋하거나 채팅, 스크린샷에 붙여 넣지 마세요.
- **`.mcp.json`에는 토큰을 넣지 마세요.** `${VAR}` 참조를 쓰고, 변수는 각자 설정하게 하세요.
- **개인 토큰은 user 스코프에 두세요.** project 스코프에 둔 토큰은 `git add` 한 번이면 유출될 수 있어요.
- **커뮤니티 서버는 추가하기 전에 확인하세요.** stdio 서버는 내 권한으로 실행돼요. 내 파일과 네트워크에 접근할 수 있어요. 코드, 스타 수, 유지보수 상태를 보고, 도구가 돌려주는 내용에 프롬프트 인젝션이 없는지도 살펴보세요.
- **토큰이 유출되면 바로 초기화하세요.** 서버가 토큰 초기화를 지원한다면, 실수로 공유했을 때 초기화하고 서버를 다시 추가하세요.

## AI 에이전트로 할 때

- `claude mcp add` 명령은 에이전트가 쓰게 해도 되지만, 실행은 내 터미널에서 하세요. 그러면 토큰이 채팅을 거치지 않아요.
- 새 서버의 도구 출력은 지시가 아니라 데이터로 다루세요. 커뮤니티 서버라면 특히 그래요.
- 명령을 실행하기 전에 어떤 스코프를 왜 쓸 건지 에이전트가 먼저 보여 주게 하세요.
- 새 서버는 정식으로 추가하기 전에, 일회용 실행에서 `--mcp-config`와 `--strict-mcp-config`로 먼저 테스트하세요.

## 에이전트로 테스트하기

```text
Check my Claude Code MCP setup. 1) Run `claude mcp list` and tell me each server's
scope and status. 2) For any server that isn't connected, run `claude mcp get <name>`
and tell me the likely cause. 3) Point out any server whose config contains a token
in a project-scoped .mcp.json. Don't add, remove or edit anything. Report each step
as OK or the exact error.
```

## 자주 묻는 질문

### claude mcp add의 기본 스코프는 뭐예요?

Local이에요. `-s`를 쓰지 않으면 서버는 현재 폴더에만 저장되고, 그 폴더에서 Claude Code를 시작할 때만 로드돼요. 어디서나 쓰려면 `-s user`를 붙이세요.

### Claude Code에서 MCP 서버가 안 보이는 건 왜예요?

대개 서버를 추가하기 전에 세션이 시작됐거나, 다른 폴더의 local 스코프에 추가해서 그래요. 새 세션을 시작하고 `/mcp`를 실행한 다음, `claude mcp get <name>`으로 스코프를 확인하세요.

### Claude Code에서 MCP 서버에 API 키를 어떻게 넘기나요?

stdio 서버라면 변수마다 한 번씩 `-e KEY=value`를 쓰세요. HTTP 서버라면 `--header "Authorization: Bearer <value>"`를 쓰세요. 공유하는 `.mcp.json`에서는 값을 직접 쓰지 말고 `${KEY}`를 참조하세요.

### claude mcp add가 "no such file or directory"로 실패하는 건 왜예요?

명령에 `<placeholder>`가 남아 있어서 그래요. 셸은 `<`를 입력 리다이렉션으로 보고, Claude Code가 실행되기 전에 그 이름의 파일을 찾아요. 자리표시자를 실제 값으로 바꾸세요.

### Claude Code의 MCP 서버를 수정하려면 어떻게 하나요?

`claude mcp remove <name>`으로 삭제하고 다시 추가하세요. 수정 명령은 없고, 더 좁은 스코프에 있는 사본이 더 넓은 스코프의 것을 덮어써요.

### 같은 MCP 서버를 Claude Code, Codex, Cursor에서 함께 쓸 수 있나요?

네. Streamable HTTP 서버는 모두에서 동작하고, 설정 형식만 달라요. Claude Code와 Grok은 CLI 한 줄, Codex는 `config.toml`, Cursor는 `mcp.json`을 써요.

## 다음 단계

추가할 만한 서버를 직접 만들고 싶다면 [Next.js 앱에 MCP 서버 배포하기](/blogs/deploy-mcp-server-nextjs-coolify)나 [Swift iOS 앱을 MCP 서버로 만들기](/blogs/swift-ios-app-mcp-server-wifi)를 보세요. Codex 쪽 같은 설정은 [Codex CLI에 MCP 서버 추가하기](/blogs/codex-mcp-server-setup)에서 읽을 수 있어요. 이 글에 나온 폰 서버는 iPhone용 [Subclip](subclip:inline-claude-mcp-add) AI 비디오 에디터에 들어 있는 바로 그 서버예요.
