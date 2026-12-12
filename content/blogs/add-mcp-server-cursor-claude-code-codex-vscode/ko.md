---
title: Claude Code, Codex, Cursor, VS Code에 원클릭 연결 버튼을 만드는 법
seoTitle: Cursor, Codex, VS Code에 MCP 서버를 원클릭으로 추가하는 법
description: Claude Code, Codex, Cursor, VS Code, Claude Desktop이 MCP 서버를 어디에 저장하는지, 그리고 안전하게 병합, 제거, 테스트하는 Connect 버튼을 만드는 방법을 알려 드려요.
category: MCP 서버
publishedAt: 2026-12-12T10:50:00+05:30
updatedAt: 2026-12-12T10:50:00+05:30
order: 161
readTime: 16 min
primaryKeyword: cursor mcp 서버 추가
keywords: [cursor mcp 서버 추가, cursor mcp.json, vscode mcp.json servers, codex config.toml mcp_servers, claude mcp add scope user, claude desktop mcp-remote 헤더, 원클릭 mcp 설치, mac mcp 설정 파일 위치, mcp 서버 연결 버튼, mcp 설정 병합]
related: [claude-mcp-add-claude-code-scopes, codex-mcp-server-setup, what-is-mobile-mcp-server, oauth-gateway-self-hosted-mcp-claude-connectors]
subclipBlurb: Subclip은 macOS 앱과 MCP 서버가 있는 AI 영상 편집기예요. Subclip의 도구도 이런 원클릭 Connect 흐름으로 Claude Code와 Cursor에 연결돼요.
rankizzBlurb: Rankizz는 MCP 설정 가이드가 Google에서 순위를 얻는지, AI 검색에 인용되는지 추적해요. 웹 앱, REST API, MCP 서버를 제공해요.
---

Cursor에 MCP 서버를 추가하려면 `~/.cursor/mcp.json`(모든 프로젝트) 또는 `.cursor/mcp.json`(한 프로젝트)의 `"mcpServers"` 아래에 항목을 넣으면 돼요. 원격 서버에는 `"url"`이 필요하고, 토큰을 쓴다면 `"headers"`도 필요해요. Claude Code, Codex, VS Code, Claude Desktop도 같은 개념을 각자 다른 파일과 형식으로 저장해요. 그래서 앱에 "Connect" 버튼을 만들 가치가 있어요. 클릭 한 번이면 사용자의 AI 도구가 내 서버를 쓸 수 있으니까요.

이 글에서는 도구별 설정 파일과 형식을 정리하고(각 도구의 문서와 대조해 확인했어요), Connect 버튼이 아무것도 망가뜨리지 않고 파일을 쓰는 방법을 보여 드려요. 덮어쓰지 않고 병합하기, 백업하기, 파싱할 수 없는 파일은 거부하기, 깔끔하게 제거하기, 실제 MCP 핸드셰이크로 테스트하기예요. 코드는 제가 만든 오픈소스 Mac 앱(AGPL-3.0)인 [Mirror Howl](https://github.com/proSamik/mirror-howl)에서 가져왔어요. Mirror Howl의 Settings, Agent 패널이 내장 MCP 서버를 위해 바로 이 일을 해요. 해당 파일은 `MirrorHowlKit/Sources/MirrorHowlKit/AgentClients.swift`, `ConfigJSON.swift`, `Apps/MirrorHowlMac/AgentClientsView.swift`예요. [Mirror Howl 프로젝트 페이지](/projects/mirror-howl)에서 스크린샷, 기능, 모든 다운로드를 한곳에서 볼 수 있어요.

```app-card
mirror-howl
```

![Mac의 Mirror Howl 기기 목록: 화면을 공유 중인 페어링된 iPhone, 연결된 iPad, realme narzo N53 Android 휴대폰 두 대(하나는 연결되지 않았고 하나는 화면을 공유하며 표시 중)가 보여요. 각 기기에는 Webcam 스위치, Start 또는 Stop Sharing, Open 버튼이 있고, 맨 위에 Pair New Device와 설정 톱니바퀴가 있어요.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-device-list.webp)

![다이어그램: 원클릭 Connect. Connect, Test, Remove, New Token이 있는 Settings, Agent에서 다섯 가지 도구로 이어져요. Claude Code: claude mcp add --transport http --scope user를 실행해요. Codex: url과 http_headers를 담은 [mcp_servers.mirror-howl] 테이블이 있는 ~/.codex/config.toml. Cursor: mcpServers, url, headers가 있는 ~/.cursor/mcp.json. VS Code: servers, type http, url, headers가 있는 User/mcp.json. Claude Desktop: stdio로 npx mcp-remote 브리지를 쓰는 claude_desktop_config.json. 모든 쓰기는 안전해요. 다른 서버와 키는 유지되고, .mirror-howl-backup이 저장되고, 파일은 모드 600으로 원자적으로 교체되고, 주석이 있는 JSON은 절대 쓰지 않아요. Test는 저장된 URL과 토큰으로 initialize와 tools/list를 실행해요.](https://cdn.prosamik.com/blogs/add-mcp-server-cursor-claude-code-codex-vscode/one-click-connect-flow-20261212.webp)

## 빠른 답

Bearer 토큰을 쓰는 원격(HTTP) MCP 서버는 도구별로 이렇게 추가해요. `my-server`, URL, `<token>`은 바꿔서 쓰세요.

**Cursor**, `~/.cursor/mcp.json`:

```json
{
  "mcpServers": {
    "my-server": {
      "url": "http://127.0.0.1:48300/mcp",
      "headers": { "Authorization": "Bearer <token>" }
    }
  }
}
```

**VS Code**, 사용자 `mcp.json`(명령 팔레트에서 **MCP: Open User Configuration**):

```json
{
  "servers": {
    "my-server": {
      "type": "http",
      "url": "http://127.0.0.1:48300/mcp",
      "headers": { "Authorization": "Bearer <token>" }
    }
  }
}
```

**Codex**, `~/.codex/config.toml`:

```toml
[mcp_servers.my-server]
url = "http://127.0.0.1:48300/mcp"
http_headers = { Authorization = "Bearer <token>" }
```

**Claude Code**, CLI로 추가(user 스코프 = 모든 프로젝트):

```bash
claude mcp add --transport http --scope user my-server http://127.0.0.1:48300/mcp --header "Authorization: Bearer <token>"
```

**Claude Desktop**, `~/Library/Application Support/Claude/claude_desktop_config.json`, `mcp-remote` 브리지 사용:

```json
{
  "mcpServers": {
    "my-server": {
      "command": "npx",
      "args": ["-y", "mcp-remote", "http://127.0.0.1:48300/mcp", "--header", "Authorization:${MY_SERVER_AUTH}"],
      "env": { "MY_SERVER_AUTH": "Bearer <token>" }
    }
  }
}
```

그다음 도구를 재시작하거나 다시 불러오세요(도구별 방법은 아래에 있어요).

## 테스트한 환경

| 항목 | 내용 |
|---|---|
| Mac | MacBook Air (Mac14,2), macOS 27.2.1 |
| 앱 | Mirror Howl 0.4.0, MCP 서버는 `http://127.0.0.1:48300/mcp` |
| Claude Code | 2.1.346 (Connect 버튼으로 연결) |
| 다른 도구 | Codex, Claude Desktop, Cursor, VS Code 행은 이 Mac에서 Not connected로 표시돼요. 이 도구들의 형식은 코드, 코드의 단위 테스트, 각 도구의 문서를 바탕으로 했어요 |
| 자리표시자 | `<token>`, `my-server`, `MY_SERVER_AUTH` |

이 Mac에서는 Cursor, VS Code, Codex, Claude Desktop의 Connect를 누르지 않았어요. 누르면 사용자 자신의 설정 파일이 바뀌니까요. 아래 동작 설명은 소스 코드와 `AgentClientsTests.swift`의 단위 테스트에서 가져왔어요. 이 테스트는 임시 홈 폴더를 대상으로 실행돼요.

## 도구별 MCP 서버 저장 위치

| 도구 | 파일 (macOS) | 최상위 키 | 원격 서버 항목 | 다시 불러오기 |
|---|---|---|---|---|
| Cursor | `~/.cursor/mcp.json`(전역), `.cursor/mcp.json`(프로젝트) | `mcpServers` | `url`, 선택 사항 `headers` | 설정, MCP. 꺼져 있으면 거기서 켜요 |
| VS Code | 사용자 `mcp.json`(MCP: Open User Configuration), `.vscode/mcp.json`(워크스페이스) | `servers` | `type: "http"`, `url`, 선택 사항 `headers` | MCP: List Servers에서 시작해요 |
| Codex | `~/.codex/config.toml`(또는 `$CODEX_HOME/config.toml`) | `[mcp_servers.<name>]` 테이블 | `url`, 그리고 `http_headers` 또는 `bearer_token_env_var` | 새 세션. `/mcp`에 표시돼요 |
| Claude Code | `~/.claude.json`(local, user 스코프), `.mcp.json`(project 스코프) | `claude mcp`가 관리 | `--transport http <name> <url> --header` | 새 세션. `/mcp`에 표시돼요 |
| Claude Desktop | `~/Library/Application Support/Claude/claude_desktop_config.json` | `mcpServers` | 명령(stdio). 원격 서버는 `mcp-remote` 같은 브리지로 연결 | 종료 후 다시 열기 |

버튼이 각 도구와 맞도록, 도구별 문서에서 확인한 내용이에요.

- **Cursor**: 문서에 따르면 어디서나 도구를 쓰려면 홈 폴더에 `~/.cursor/mcp.json`을, 한 프로젝트에서만 쓰려면 `.cursor/mcp.json`을 만들어요. 원격 서버는 `url`과 선택 사항인 `headers` 객체를 써요.
- **VS Code**: 에디터가 관리하는 형식은 `"servers"`를 쓰고, `"type": "http"`, `"url"`, 선택 사항인 `"headers"`를 넣어요. **MCP: Open User Configuration**을 실행하면 프로필의 `mcp.json`이 열려요. 기본 프로필을 쓰는 Mac에서는 `~/Library/Application Support/Code/User/mcp.json`이고, Mirror Howl도 여기에 써요. VS Code의 MCP 문서는 빠르게 바뀌고 있어요. 현재 레퍼런스에는 더 새로운 Copilot 설정 파일(`mcpServers`를 쓰는 `~/.copilot/mcp-config.json`과 `.mcp.json`)도 나오고, `.vscode/mcp.json`을 읽는 로컬 하네스는 새 Copilot 설정에서 deprecated라고 적혀 있어요. 배포하기 전에 최신 레퍼런스를 확인하세요.
- **Codex**: 서버마다 `[mcp_servers.<server-name>]` 테이블을 하나씩 둬요. Streamable HTTP 서버에는 `url`이 필요해요. `bearer_token_env_var`는 `Authorization` Bearer 토큰이 담긴 환경 변수의 이름이고, `http_headers`에는 고정 헤더 값을 넣어요. `CODEX_HOME`으로 폴더 전체를 옮길 수 있어요. 명령줄에서는 `codex mcp add <name> --url <url>`로 추가해요.
- **Claude Code**: `claude mcp add --transport http <name> <url> --header "Authorization: Bearer ..."`. local 스코프(기본값)와 user 스코프는 `~/.claude.json`에 저장되고, project 스코프는 프로젝트의 `.mcp.json`에 들어가요. 스코프는 [claude mcp add와 스코프](/blogs/claude-mcp-add-claude-code-scopes)에서 다뤘어요.
- **Claude Desktop**: 설정 파일은 `~/Library/Application Support/Claude/claude_desktop_config.json`이에요(Settings, Developer, Edit Config). `mcpServers` 항목은 로컬 명령을 실행해요. 원격 서버에는 `mcp-remote` 패키지가 stdio와 HTTP 사이를 이어 줘요. README에서는 헤더를 환경 변수에 넣고 콜론 주위에 공백을 두지 않아요(`"Authorization:${AUTH_HEADER}"`). 일부 클라이언트가 `npx`를 실행할 때 `args` 안의 공백을 이스케이프하지 않기 때문이에요.

Codex를 더 자세히 알고 싶다면 [Codex MCP 서버 설정](/blogs/codex-mcp-server-setup)을 보세요.

## Connect 버튼의 모습

Mirror Howl의 Settings, Agent 패널에는 다섯 가지 도구가 상태와 버튼 하나씩과 함께 나열돼요. 연결되지 않았으면 **Connect**, 연결됐으면 **Test**와 **Remove**, 저장된 토큰이 오래됐으면 **Update**가 보여요.

![Mirror Howl의 Settings, Agent 패널: MCP 서버가 http://127.0.0.1:48300/mcp에서 Running 상태예요. Connect AI tools 아래에 Claude Code는 Connected이고 Test, Remove 버튼이 있고, Codex, Claude Desktop, Cursor, VS Code는 Not connected이고 Connect 버튼이 있어요. Connect는 이 서버와 토큰을 도구 자체 설정에 쓰고, 나머지는 그대로 두고, 파일 옆에 백업(.mirror-howl-backup)을 저장하며, New Token은 연결된 모든 도구를 업데이트한다는 안내가 있어요.](https://cdn.prosamik.com/blogs/add-mcp-server-cursor-claude-code-codex-vscode/agent-settings-connect-20261212.webp)

행의 상태는 도구별 상태 확인 한 번으로 정해져요.

| 상태 | 의미 | 버튼 |
|---|---|---|
| Connected | 이 서버의 항목이 있고 현재 토큰을 가지고 있어요 | Test, Remove |
| Connected, needs the new token | 항목은 있지만 토큰이 오래됐어요 | Update, Remove |
| Not connected | 도구는 설치돼 있지만 항목이 없어요 | Connect |
| Not installed | 앱, CLI, 설정 폴더를 찾지 못했어요 | Connect (Claude Code는 CLI가 없으면 비활성화) |
| Config not readable | 파일에 주석이 있거나 유효한 JSON이 아니에요 | 없음, 오류 표시 |

"설치됨"은 도구별로 감지해요. Claude Code는 `claude` CLI, Codex는 `codex`, `Codex.app` 또는 `~/.codex`, Claude Desktop은 `Claude.app` 또는 그 Application Support 폴더, Cursor는 `Cursor.app` 또는 `~/.cursor`, VS Code는 `Visual Studio Code.app` 또는 `~/Library/Application Support/Code`예요.

## 규칙 1: "내" 항목은 이름이나 주소로 찾기

사람들은 서버를 직접 자기가 정한 이름으로 추가해요. 버튼이 `my-server`만 찾는다면, 같은 URL을 가리키는 사용자의 `phone` 항목 옆에 두 번째 항목을 추가하게 돼요. Mirror Howl은 이름이 알려진 이름 중 하나이거나, 항목의 텍스트가 로컬 주소를 가리키면(루프백 표기 방식은 상관없이) 자기 항목으로 취급해요.

```swift
public static let knownNames = ["mirror-howl", "mirror_howl", "mirrorhowl"]

func pointsHere(_ text: String) -> Bool {
    guard let port = URL(string: url)?.port else { return false }
    return ["127.0.0.1:\(port)/mcp", "localhost:\(port)/mcp", "[::1]:\(port)/mcp"].contains { text.contains($0) }
}

func ours(name: String, text: String) -> Bool { Self.knownNames.contains(name) || pointsHere(text) }
```

Connect를 누르면 처음 일치한 항목은 이름을 유지한 채 새 URL과 토큰을 받고, 중복 항목은 제거돼요. 단위 테스트 `anEntryUnderAnotherNameIsUpdatedNotDuplicated`는 `phone`(localhost, 오래된 토큰)과 `mirror_howl` 두 항목으로 시작해서, 현재 토큰을 가진 `phone` 항목 하나로 끝나요.

같은 확인 로직이 "Connected, needs the new token" 상태도 판단해요. 항목의 텍스트에 현재 토큰이 들어 있어야만 최신 상태로 봐요.

## 규칙 2: 병합하고, 순서를 지키고, 숫자는 적힌 그대로 두기

설정 파일은 사용자의 것이에요. 버튼은 정확히 항목 하나만 바꾸고, 가능한 한 나머지 바이트는 모두 그대로 둬야 해요. Mirror Howl의 `ConfigJSON`은 이를 위한 작은 JSON 타입이에요.

- 객체는 키 순서를 유지해요(딕셔너리가 아니라 쌍의 배열이에요).
- 숫자는 원래 텍스트를 그대로 유지해요. `1.50`은 `1.50`, `1e3`은 `1e3`으로 남아요.
- 엄격한 JSON이에요. 주석이 있는 파일(JSONC)은 읽지 않고, 그래서 다시 쓰지도 않아요.
- 출력은 이 도구들이 쓰는 방식처럼 공백 두 칸으로 들여쓰고 마지막에 줄바꿈을 넣어요.

단위 테스트 `cursorKeepsOtherServersAndSettingsInOrder`는 이 `~/.cursor/mcp.json`에서 시작해요.

```json
{
  "theme": "dark",
  "mcpServers": {
    "other": { "command": "node", "args": ["x.js"], "timeout": 1.50 }
  },
  "zeta": 1e3
}
```

Connect 후에도 최상위 키는 여전히 `theme`, `mcpServers`, `zeta` 순서이고, 서버는 `other` 다음에 `mirror-howl`이 오고, `"timeout": 1.50`과 `"zeta": 1e3`은 바뀌지 않으며, 파일은 Apple의 `JSONSerialization`으로도 여전히 파싱돼요. Remove 후에는 `mcpServers`에 다시 `other`만 남아요.

Codex에는 같은 원칙을 TOML에 적용해요. Mirror Howl은 파일 전체를 파싱하지 않아요. `[mcp_servers.NAME]` 테이블(그리고 `[mcp_servers.NAME.env]` 같은 하위 테이블)을 줄 범위로 찾아서 그 부분만 건드려요. 테스트 `codexTomlKeepsEverythingElse`는 이 파일을 써요.

```toml
model = "gpt-5"

[mcp_servers.other]
command = "npx"
args = ["-y", "thing"]

[mcp_servers.other.env]
KEY = "x"

[profiles.fast]
model = "mini"
```

Connect는 아래 블록을 끝에 추가하고 그 위의 내용은 전혀 건드리지 않아요(테스트는 새 파일이 원래 텍스트로 시작하는지 확인해요).

```toml
[mcp_servers.mirror-howl]
url = "http://127.0.0.1:48300/mcp"
http_headers = { Authorization = "Bearer <token>" }
```

새 토큰이 생기면 블록을 하나 더 추가하지 않고 기존 블록을 교체해요. Remove하면 원래 파일에 마지막 줄바꿈만 더해진 상태로 돌아가요.

## 규칙 3: 백업하고, 원자적으로 쓰고, 권한 유지하기

모든 쓰기는 함수 하나를 거쳐요.

```swift
func write(_ text: String, to url: URL, existed: Bool) throws {
    let fm = FileManager.default
    let real = url.resolvingSymlinksInPath()
    try fm.createDirectory(at: real.deletingLastPathComponent(), withIntermediateDirectories: true)
    var permissions = 0o600
    if existed {
        let backup = URL(fileURLWithPath: real.path + ".mirror-howl-backup")
        try? fm.removeItem(at: backup)
        try fm.copyItem(at: real, to: backup)
        if let p = (try? fm.attributesOfItem(atPath: real.path))?[.posixPermissions] as? Int { permissions = p }
    }
    try Data(text.utf8).write(to: real, options: .atomic)
    try fm.setAttributes([.posixPermissions: permissions], ofItemAtPath: real.path)
}
```

각 줄이 막아 주는 문제예요.

- **심볼릭 링크로 된 설정**(dotfiles 저장소)은 링크가 가리키는 곳에 쓰여서 링크가 유지돼요.
- **파일 옆의 백업**(`mcp.json.mirror-howl-backup`)으로 사용자가 직접 되돌릴 수 있어요.
- **원자적 교체** 덕분에 크래시가 나도 반쯤 쓰인 파일이 남지 않아요.
- **권한:** 기존 파일은 원래 모드를 유지하고, 새 파일은 토큰이 들어 있으니 소유자만 읽을 수 있는 `0600`이에요. 테스트 `vsCodeUsesServersWithTypeHTTP`가 새 파일의 모드가 `0o600`인지 확인해요.

## 규칙 4: 읽을 수 없는 파일은 거부하기

VS Code 사용자는 `mcp.json`에 주석을 남겨 두는 경우가 많고, Cursor 설정도 직접 편집할 수 있어요. 파서가 주석을 버린다면 사용자의 메모를 지워 버린 셈이에요. Mirror Howl은 대신 거부해요.

```text
~/Library/Application Support/Code/User/mcp.json has comments or is not valid JSON, so Mirror Howl left it unchanged. Add the entry by hand (below).
```

행에는 "Config not readable"이 표시되고, Set up by hand 섹션에 붙여 넣을 정확한 JSON이 나와요. 테스트 `aFileWithCommentsIsNeverWritten`은 이후에도 파일이 바이트 단위로 같고 백업이 만들어지지 않았는지 확인해요.

## 규칙 5: 도구의 파일은 도구의 CLI에 맡기기

Claude Code는 `~/.claude.json`에 MCP 서버 말고도 훨씬 많은 걸 저장하고, 실행 중에 그 파일을 다시 써요. 그래서 Mirror Howl은 이 파일에 직접 쓰지 않아요. Connect는 먼저 `claude mcp remove <name> --scope user`로 user 스코프의 자기 항목을 지우고, 다음을 실행해요.

```bash
claude mcp add --transport http --scope user mirror-howl http://127.0.0.1:48300/mcp --header "Authorization: Bearer <token>"
```

Remove는 `claude mcp remove mirror-howl --scope user`를 실행해요. 상태를 보여 줄 때는 여전히 `~/.claude.json`을 읽어요. CLI는 로그인 셸의 `PATH`(Finder에서 연 앱은 이걸 받지 못해요)와 `~/.local/bin`, `~/.claude/local`, `/opt/homebrew/bin`, `/usr/local/bin` 같은 일반적인 설치 폴더에서 찾아요. `claude`가 없으면 행에 Not installed가 표시되고 Connect가 비활성화돼요. 제 Mac에서 Connect 후 결과예요.

```bash
claude mcp list
```

```text
mirror-howl: http://127.0.0.1:48300/mcp (HTTP) - ✔ Connected
```

## 규칙 6: Claude Desktop에는 브리지가 필요해요

Claude Desktop은 로컬 서버를 명령으로 실행하기 때문에, HTTP 서버를 쓰려면 stdio 브리지가 필요해요. Mirror Howl은 찾아낸 `npx`의 전체 경로, 환경 변수에 담은 헤더, 콜론 뒤 공백 없음까지 `mcp-remote` 문서대로 `mcp-remote` 항목을 써요.

```json
"mirror-howl": {
  "command": "/opt/homebrew/bin/npx",
  "args": ["-y", "mcp-remote", "http://127.0.0.1:48300/mcp", "--header", "Authorization:${MIRROR_HOWL_AUTH}"],
  "env": { "MIRROR_HOWL_AUTH": "Bearer <token>" }
}
```

`npx`를 찾지 못하면 행에 "Claude Desktop starts the connection with Node.js (npx), which was not found. Install Node.js first."(Claude Desktop은 Node.js(npx)로 연결을 시작하는데 찾지 못했어요. 먼저 Node.js를 설치하세요)라는 경고가 떠요. Connect 후에는 사용자가 Claude Desktop을 종료했다가 다시 열어야 해요.

## 규칙 7: 저장된 값으로 실제 핸드셰이크를 해서 테스트하기

초록색 "Connected"는 파일이 쓰였다는 것만 증명해요. **Test**는 도구 자체 설정에서 URL과 `Authorization` 헤더를 다시 읽어서(Codex는 TOML 테이블, Claude Desktop은 `mcp-remote`의 args와 env, 나머지는 `url`과 `headers`) 도구가 할 일을 그대로 해 봐요.

1. 프로토콜 버전 `2025-06-18`, 클라이언트 이름 `mirror-howl-connection-test`로 `initialize`.
2. `tools/list`로 도구 개수 세기.

보여 줄 수 있는 메시지는 구체적이에요.

- "Works: Claude Code can use 29 Mirror Howl tools."(동작해요: Claude Code가 Mirror Howl 도구 29개를 쓸 수 있어요)
- "The saved token is old. Click Update to save the current one."(저장된 토큰이 오래됐어요. Update를 눌러 현재 토큰을 저장하세요) (HTTP 401 또는 403)
- "Mirror Howl did not answer at http://127.0.0.1:48300/mcp. If the port changed, click Update."(Mirror Howl이 응답하지 않았어요. 포트가 바뀌었다면 Update를 누르세요)
- "Node.js is missing, so Claude Desktop cannot start the connection. Install Node.js, then test again."(Node.js가 없어서 Claude Desktop이 연결을 시작할 수 없어요. Node.js를 설치하고 다시 테스트하세요)
- "Not connected yet. Click Connect first."(아직 연결되지 않았어요. 먼저 Connect를 누르세요)

제 Mac에서 Test를 눌렀을 때 화면이에요. 서버 자체 상태 줄에도 테스트 클라이언트가 잡혀서 "mirror-howl-connection-test connected, last tool: launch_app"이라고 나왔어요.

![Claude Code의 Test를 누른 뒤 Mirror Howl의 Settings, Agent 패널: 서버 줄에는 mirror-howl-connection-test connected, last tool launch_app이라고 나오고, Claude Code의 Connected 아래에 Works: Claude Code can use 29 Mirror Howl tools라는 메시지가 보여요.](https://cdn.prosamik.com/blogs/add-mcp-server-cursor-claude-code-codex-vscode/agent-settings-test-works-20261212.webp)

`curl`로 직접 같은 확인을 할 수도 있어요. 토큰 없이 요청하면 서버가 401로 답하면서 토큰을 어디서 찾는지 알려 줘요.

```text
HTTP/1.1 401 Unauthorized
Content-Type: application/json

{"error":"Missing or wrong token. Copy it from Mirror Howl on the Mac (Agent panel)."}
```

## 규칙 8: 토큰은 모든 곳에서 함께 교체하기

사용자가 **New Token**을 누르면(또는 포트가 바뀌면), 예전 값으로 연결돼 있던 모든 도구가 새 값으로 다시 연결되고, 행에 "Updated with the new token."이 표시돼요. 이게 없으면 유출된 토큰을 교체하는 순간 모든 에이전트가 조용히 망가져요. 테스트 `codexTomlKeepsEverythingElse`는 교체된 토큰이 Codex 블록을 두 번째로 추가하지 않고 기존 블록을 바꾸는지 확인해요.

## 규칙 9: 항상 "Set up by hand"를 제공하기

모든 사용자가 다섯 도구 중 하나를 쓰는 건 아니고, 설정을 저장소에 두는 사람도 있어요. 버튼 아래의 Set up by hand에는 선택기(다섯 도구와 "Other (stdio)")와 붙여 넣을 정확한 텍스트가 있어요. 토큰은 **Show Token**을 누르기 전까지 화면에 `<token>`으로 가려지고, **Copy**는 항상 실제 값을 복사해요. stdio만 지원하는 클라이언트를 위해 저장소에 있는 의존성 없는 Node 프록시도 제공해요.

```bash
claude mcp add mirror-howl -e MIRROR_HOWL_TOKEN=<token> -- node /path/to/mirror-howl/mcp/mirror-howl-mcp.mjs
```

README의 [Connect an agent](https://github.com/proSamik/mirror-howl#8-connect-an-agent)에 이 내용이 모두 정리돼 있어요.

## 직접 만들기: 체크리스트

1. 도구마다 설정 경로를 돌려주는 함수 하나. `CODEX_HOME` 같은 재정의를 존중해요.
2. 상태 확인: 설치 여부, 연결 여부(이름 또는 주소로), 최신 여부(토큰 일치), 읽을 수 있는지.
3. Connect: 읽고, 엄격하게 파싱하고, 처음 일치한 항목을 업데이트하거나 새로 추가하고, 중복을 지우고, 백업, 원자적 교체, 안전한 권한으로 쓰기.
4. 도구가 파일을 소유하는 경우(Claude Code)에는 그 도구의 CLI를 쓰기.
5. Remove: 내 항목은 모두 지우고, 그 밖에는 아무것도 건드리지 않기.
6. Test: 저장된 값을 다시 읽고, `initialize`, `tools/list`.
7. 토큰이나 포트가 바뀌면 모두 다시 연결하기.
8. 모든 형식에 대해 임시 홈 폴더로 단위 테스트하기. 주석이 있는 파일, 심볼릭 링크, 중복 항목도 포함해요.
9. 그 밖의 모든 경우를 위한 수동 설정 텍스트.

## 문제 해결

| 오류 또는 증상 | 원인 | 해결 |
|---|---|---|
| `... has comments or is not valid JSON, so Mirror Howl left it unchanged. Add the entry by hand (below).` | 설정에 JSONC나 문법 오류가 있어요 | Set up by hand의 항목을 붙여 넣거나 주석을 지우세요 |
| `Claude Code is not installed on this Mac. Install it, then click Connect again.` | 로그인 `PATH`나 일반 폴더에 `claude`가 없어요 | Claude Code를 설치한 뒤 Refresh하세요 |
| `Claude Code could not add the server: ...` | CLI가 오류를 반환했어요 | 터미널에서 같은 `claude mcp add`를 실행해 전체 메시지를 확인하세요 |
| `The saved token is old. Click Update to save the current one.` | 토큰이 교체됐어요 | Update를 누르세요 |
| `Node.js is missing, so Claude Desktop cannot start the connection.` | `npx`가 없어요 | Node.js를 설치하세요 |
| 행은 Connected인데 도구 목록에 서버가 없어요 | 도구가 다시 불러오지 않았어요 | Claude Code나 Codex는 새 세션, Claude Desktop은 다시 열기, Cursor는 설정, MCP, VS Code는 MCP: List Servers |
| `curl`에서 `{"error":"Missing or wrong token. ..."}` | `Authorization` 헤더가 없거나 틀렸어요 | Settings, Agent에서 토큰을 복사하세요 |

## 보안

- **설정에 토큰이 들어 있어요.** 새 파일은 `0600`이에요. 토큰이 들어 있는 `mcp.json`, `.mcp.json`, `config.toml`은 커밋하지 마세요. 프로젝트 파일에서는 환경 변수를 쓰세요(Codex의 `bearer_token_env_var`, 도구가 지원한다면 `${input:...}`이나 env 참조).
- **루프백 전용.** Mirror Howl의 서버는 `127.0.0.1`에서만 수신해요. 네트워크에 있는 서버를 위한 Connect 버튼이라면 HTTPS와 범위가 제한된 토큰을 써야 해요.
- **백업하고 사용자에게 알리기.** 목록 아래의 안내문에 Connect가 무엇을 쓰고 백업이 어디 있는지 정확히 적혀 있어요.
- **유출되면 교체하기.** New Token 한 번으로 연결된 모든 도구가 업데이트돼요.

## AI 에이전트에게 맡긴다면

에이전트는 이런 파일을 잘 편집하지만, 망가뜨리는 것도 잘해요. 안전한 방식을 요청하세요.

- "`~/.cursor/mcp.json`을 쓰기 전에 diff를 보여 줘. 다른 서버와 키는 모두 그대로 둬."
- "파일에 주석이 있으면 멈추고 붙여 넣을 항목을 줘."
- "토큰은 프로젝트 파일이 아니라 환경 변수에 넣어 줘."
- 토큰 자체를 채팅에 붙여 넣지 마세요. 앱이나 CLI가 쓰게 하세요.

```text
Add my MCP server to Cursor and Codex without changing anything else:
- URL http://127.0.0.1:48300/mcp, token in the environment variable MY_SERVER_TOKEN.
- Cursor: ~/.cursor/mcp.json, key mcpServers, name my-server, url plus headers.
- Codex: ~/.codex/config.toml, table [mcp_servers.my-server] with url and bearer_token_env_var = "MY_SERVER_TOKEN".
Back up each file first, show me the diff, and write only after I say yes.
```

## 자주 묻는 질문

### Cursor에 MCP 서버를 어떻게 추가하나요?

모든 프로젝트에 쓰려면 `~/.cursor/mcp.json`, 한 프로젝트에만 쓰려면 `.cursor/mcp.json`의 `"mcpServers"` 아래에 항목을 추가하세요. 원격 서버에는 `"url"`이 필요하고, 토큰을 쓴다면 `"headers": {"Authorization": "Bearer <token>"}`도 넣어요. 그다음 Cursor의 MCP 설정에서 확인하세요.

### Mac에서 VS Code의 mcp.json은 어디에 있나요?

명령 팔레트에서 MCP: Open User Configuration으로 열 수 있어요. 기본 프로필이라면 `~/Library/Application Support/Code/User/mcp.json`에 있어요. 워크스페이스 서버는 `.vscode/mcp.json`에 들어가요. VS Code는 `servers` 키를 쓰고, 원격 서버에는 `"type": "http"`를 써요.

### Codex에 HTTP MCP 서버를 어떻게 추가하나요?

`~/.codex/config.toml`에 `url`이 있는 `[mcp_servers.<name>]` 테이블을 추가하고, 토큰에는 `bearer_token_env_var`나 `http_headers`를 쓰세요. 아니면 `codex mcp add <name> --url <url>`을 실행해도 돼요.

### 그냥 ~/.claude.json에 직접 쓰면 안 되나요?

그 파일은 Claude Code가 관리하고, MCP 서버 말고도 훨씬 많은 내용이 들어 있어요. `claude mcp add --scope user`와 `claude mcp remove`를 쓰고, 파일은 상태를 보여 줄 때만 읽으세요.

### Claude Desktop은 설정 파일에서 원격 MCP 서버를 지원하나요?

설정 파일은 로컬 명령을 실행해요. 여기서 HTTP 서버에 연결하려면 `npx`로 실행하는 `mcp-remote` 같은 브리지를 쓰고, 헤더는 환경 변수로 넘기세요.

### 사용자의 설정을 망가뜨리지 않으려면 어떻게 하나요?

엄격하게 파싱하고 주석이 있는 파일은 거부하고, 내 항목만 바꾸고, 키 순서와 숫자 텍스트를 유지하고, 이전 파일을 백업하고, 원자적으로 교체하고, 권한을 유지하세요. 그다음 실제 `initialize`와 `tools/list`로 테스트하세요.

## 다음 단계

Mirror Howl MCP 서버 전체는 [모바일 MCP 서버란 무엇인가요?](/blogs/what-is-mobile-mcp-server)에서 볼 수 있고, 앱은 [최신 릴리스](https://github.com/proSamik/mirror-howl/releases/latest)나 [프로젝트 페이지](/projects/mirror-howl)에서 받을 수 있어요. 도구별로 더 깊이 알고 싶다면 [claude mcp add와 스코프](/blogs/claude-mcp-add-claude-code-scopes)와 [Codex MCP 서버 설정](/blogs/codex-mcp-server-setup)을 읽어 보세요.

Connect 버튼의 짧은 데모를 만든다면, [Subclip](subclip:inline-demo-recording)은 화면 녹화를 클립으로 만들어 주는 macOS 앱이 있는 AI 영상 편집기예요. MCP 서버 설정 문서를 쓴다면 [Rankizz](rankizz:inline-guide-tracking)로 그 가이드가 "add mcp server to cursor" 같은 검색어로 순위를 얻는지, AI 검색에 인용되는지 추적할 수 있어요.
