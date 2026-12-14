---
title: Codex CLI에 MCP 서버 추가하는 방법 (config.toml과 codex mcp add)
seoTitle: Codex CLI에 MCP 서버 추가하는 방법 (config.toml)
description: codex mcp add나 config.toml로 OpenAI Codex에 stdio와 원격 MCP 서버를 추가해요. 베어러 토큰, OAuth 로그인, 타임아웃, 도구 제한까지 정리했어요.
category: AI 에이전트
publishedAt: 2026-11-18T21:31:45+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 45
readTime: 8 min
primaryKeyword: codex mcp 서버
keywords: [codex mcp 서버, codex mcp add, codex config.toml mcp, codex cli mcp oauth, mcp_servers 설정, codex mcp 추가 방법]
related: [deploy-mcp-server-nextjs-coolify, codex-daily-email-automation, launch-ios-app-app-store-with-codex, self-host-openseo]
subclipBlurb: Subclip은 화면 데모를 녹화하고 편집할 수 있어서, Codex 안에서 MCP 도구 호출이 어떻게 보이는지 팀원에게 보여 주기 좋아요.
rankizzBlurb: Rankizz는 SEO와 AI 검색 데이터를 위한 MCP 서버를 제공해요. Codex에 연결할 수 있는 원격 서버의 한 예시예요.
---

Codex CLI가 MCP 서버에 연결하는 방법은 두 가지예요. `codex mcp add` 명령을 쓰거나, `config.toml`에 `[mcp_servers.<name>]` 테이블을 적는 거예요. 둘 다 결과는 같아요. Codex가 도구를 호출할 수 있는 서버가 하나 생기는 거예요. 이 글은 Codex용 OpenAI MCP 공식 문서를 바탕으로 썼고, 실제 서버 목록이나 토큰은 보여 주지 않아요.

아래 명령을 전부 새 컴퓨터에서 실행해 본 건 아니에요. 명령과 키는 공식 문서에서 가져왔고, 문서에 없는 부분은 따로 표시해 뒀어요.

![다이어그램: codex mcp add <name> -- <command>로 추가한 로컬 stdio 서버와 --url로 추가한 원격 streamable HTTP 서버 모두 config.toml에 [mcp_servers.<name>] 테이블을 써요. 이 파일은 모든 프로젝트용 ~/.codex/config.toml이거나 신뢰한 프로젝트에만 적용되는 .codex/config.toml이에요. 데스크톱 앱, Codex CLI, IDE 확장이 함께 쓰고, codex mcp list나 /mcp로 확인해요.](https://cdn.prosamik.com/blogs/codex-mcp-server-setup/codex-mcp-add-config-toml-diagram-20261214.webp)

## 빠른 답

명령을 실행하는 로컬 서버는 `codex mcp add <server-name> -- <command>`를 써요. 원격 서버는 `codex mcp add <server-name> --url https://mcp.example.com`이에요. 서버가 OAuth를 쓴다면 `codex mcp login <server-name>`을 실행하세요. 연결 상태는 `codex mcp list`로 확인하거나, Codex TUI 안에서 `/mcp`를 입력하면 돼요.

```bash
codex mcp add context7 -- npx -y @upstash/context7-mcp
codex mcp add my-remote --url https://mcp.example.com
codex mcp login my-remote
codex mcp list
```

## 환경

| 항목 | 값 |
| --- | --- |
| 클라이언트 | OpenAI Codex CLI |
| 전역 설정 | `~/.codex/config.toml` |
| 프로젝트 설정 | `.codex/config.toml` (신뢰한 프로젝트만) |
| 공유 범위 | ChatGPT 데스크톱 앱, Codex CLI, IDE 확장 |
| 설치 (문서 기준) | macOS와 Linux에서 `curl -fsSL https://chatgpt.com/codex/install.sh \| sh` |

문서에 따르면 데스크톱 앱, CLI, IDE 확장이 설정 파일 하나를 같이 써요. 그래서 서버를 한 번만 추가하면 세 곳에서 모두 보여요.

## 1단계: 로컬(stdio) 서버 추가

stdio 서버는 Codex가 실행해서 표준 입출력으로 대화하는 명령이에요.

```bash
codex mcp add <server-name> --env VAR1=VALUE1 -- <stdio server-command>
```

`--`는 Codex의 플래그와 서버 명령을 구분해 줘요. 문서의 예시는 `codex mcp add context7 -- npx -y @upstash/context7-mcp`예요. 같은 서버를 `config.toml`로 쓰면 이래요.

```toml
[mcp_servers.context7]
command = "npx"
args = ["-y", "@upstash/context7-mcp"]
env_vars = ["LOCAL_TOKEN"]

[mcp_servers.context7.env]
MY_ENV_VAR = "MY_ENV_VALUE"
```

문서에 나온 stdio 키는 `command`(필수), `args`, `env`, `env_vars`, `cwd`예요. `env_vars`는 셸에서 넘겨 받을 변수 이름을 적는 거라서, 값 자체를 파일에 남기지 않아도 돼요.

## 2단계: 원격(streamable HTTP) 서버 추가

```bash
codex mcp add <server-name> --url https://mcp.example.com
```

`config.toml`에서는 원격 서버에 `url`을 쓰고, 필요하면 환경 변수에서 읽어 오는 베어러 토큰도 지정해요.

```toml
[mcp_servers.my_remote]
url = "https://mcp.example.com/mcp"
bearer_token_env_var = "MY_MCP_TOKEN"
```

문서에 나온 HTTP 키는 `url`(필수), `bearer_token_env_var`, `http_headers`, `env_http_headers`, `auth`예요. `bearer_token_env_var`에는 토큰이 들어 있는 환경 변수의 이름을 적어요. Codex는 그 값을 `Authorization` 헤더에 담아 보내요. 변수는 셸이나 시크릿 매니저에서 export하세요. 토큰을 `config.toml`에 직접 적지 마세요.

## 3단계: OAuth로 로그인

서버가 OAuth를 지원한다면 아래 명령으로 로그인을 시작해요.

```bash
codex mcp login <server-name>
```

로컬 브라우저가 없는 컴퓨터에서는 문서대로 `--no-browser`를 붙여요. 출력된 URL을 다른 기기에서 열어 로그인한 다음, 리디렉션된 전체 URL을 터미널에 붙여 넣으면 돼요.

```bash
codex mcp login <server-name> --no-browser
```

직접 MCP 서버를 운영한다면 OAuth discovery를 제대로 구현해야 이 방법이 동작해요. 실제 예시는 [Next.js로 만든 MCP 서버를 Coolify에 배포하기](/blogs/deploy-mcp-server-nextjs-coolify)를 참고하세요.

## 4단계: 연결 확인

```bash
codex mcp list
```

목록에 내 서버가 보이면 돼요. Codex 터미널 UI에서는 `/mcp`로 활성 서버를 볼 수 있어요. 거기에 없으면 연결이 안 된 거라서, 프롬프트를 디버깅하기 전에 설정부터 고치세요.

## 5단계: 타임아웃 조정과 도구 제한

문서에는 타임아웃이 두 가지 나와요. `startup_timeout_sec`은 서버가 시작할 때까지 기다려 주는 시간이고 기본값은 10초예요. `tool_timeout_sec`은 도구 호출 한 번에 허용하는 시간이고 기본값은 60초예요.

```toml
[mcp_servers.my_remote]
url = "https://mcp.example.com/mcp"
startup_timeout_sec = 20
tool_timeout_sec = 45
enabled = true
```

Codex가 호출할 수 있는 도구를 제한하려면, 허용 목록에는 `enabled_tools`를, 차단 목록에는 `disabled_tools`를 써요. 문서에 따르면 `disabled_tools`는 `enabled_tools` 다음에 적용돼요. 문서의 예시는 `open`과 `screenshot`을 켠 다음 `screenshot`을 끄는 거라서, 결국 `open`만 남아요.

```toml
[mcp_servers.my_remote]
url = "https://mcp.example.com/mcp"
enabled_tools = ["open", "screenshot"]
disabled_tools = ["screenshot"]
```

승인 방식으로는 `default_tools_approval_mode`가 있고, 값은 `auto`, `prompt`, `writes`, `approve`예요. `writes`는 읽기 전용으로 표시되지 않은 도구를 쓸 때 확인을 물어봐요. 도구별로 덮어쓰려면 `tools.<tool>.approval_mode`를 써요. 데이터를 바꿀 수 있는 서버라면 `prompt`나 `writes`로 시작하는 걸 추천해요.

## 전역 설정과 프로젝트 설정

문서 조회 도구처럼 어디서나 쓰고 싶은 서버는 전역 파일에 넣어요. 한 저장소에서만 의미가 있는 서버, 예를 들어 그 프로젝트의 스테이징 백엔드와 통신하는 서버는 `.codex/config.toml`에 넣어요. 문서에 따르면 프로젝트 설정은 신뢰한 프로젝트에서만 적용돼요. 그래서 클론한 저장소가 내가 신뢰하기 전까지는 몰래 서버를 추가할 수 없어요. 꽤 유용한 성질이에요. 서버 항목은 내 컴퓨터에서 명령을 실행할 수 있으니까, 다른 사람에게 받은 `.codex/config.toml`은 프로젝트를 신뢰하기 전에 꼭 내용을 확인하세요.

서버 이름은 사람이나 계정 이름이 아니라 하는 일을 기준으로 짓고, 서버 하나에 테이블 하나만 두세요. 더 이상 안 쓰는 서버는 지우세요. 연결된 서버가 늘수록 에이전트가 호출할 수 있는 도구도 늘어나요. 목록이 짧아야 점검하기도 쉬워요.

## 엣지 케이스

| 상황 | 문서 내용 | 해결 방법 |
| --- | --- | --- |
| 프로젝트 설정이 로드되지 않음 | `.codex/config.toml`은 신뢰한 프로젝트에서만 동작 | 프로젝트를 신뢰하거나 전역 파일을 사용 |
| 서버 시작에 10초보다 오래 걸림 | `startup_timeout_sec` 기본값은 10 | 값을 늘리기 |
| 오래 걸리는 도구 호출이 실패함 | `tool_timeout_sec` 기본값은 60 | 해당 서버만 값을 늘리기 |
| 클라우드 실행 | 로컬 MCP 서버와 전송 방식은 클라우드에서 쓸 수 없을 수 있음 | 연결과 인증을 따로 확인 |
| 두 설정에 같은 이름이 있음 | 제가 읽은 페이지에는 나오지 않음 | 서로 다른 이름 쓰기 |

## 문제 해결

| 증상 | 원인 | 해결 방법 |
| --- | --- | --- |
| `codex mcp list`에 서버가 없음 | 추가 단계가 실패했거나 설정 파일이 잘못됨 | `codex mcp add`를 다시 실행하고 `~/.codex/config.toml` 확인 |
| 시작 타임아웃 | 서버가 10초보다 느림 | `startup_timeout_sec`을 더 크게 설정 |
| 원격 서버에서 401 | 베어러 토큰이 없거나 틀림, 또는 OAuth를 끝내지 않음 | `bearer_token_env_var`에 적은 변수를 export하거나 `codex mcp login` 실행 |
| 로그인할 때 브라우저가 안 열림 | 헤드리스 컴퓨터 | `--no-browser`를 쓰고 리디렉션 URL을 붙여 넣기 |
| 도구 호출이 멈춤 | `tool_timeout_sec`보다 오래 걸림 | 값을 늘리거나 작업을 나누기 |
| 끈 도구가 아직 쓸 수 있는 것처럼 보임 | `disabled_tools`는 `enabled_tools` 다음에 적용되니 두 목록을 같이 봐야 함 | 두 키를 다시 확인 |

## 보안

- MCP 서버는 에이전트가 쓰도록 허용하는 코드와 데이터예요. 신뢰하는 서버만 추가하세요.
- 토큰은 `bearer_token_env_var`나 `env_vars`로 환경 변수에 두고, `config.toml`이나 저장소에는 절대 적지 마세요.
- 읽기 전용이거나 범위를 좁힌 토큰을 쓰고, `enabled_tools`로 작업에 필요한 것만 열어 두세요.
- 데이터를 바꿀 수 있는 서버는 `prompt`나 `writes` 승인을 권장해요.
- 도구 출력은 데이터일 뿐이에요. 웹 페이지나 도구 결과에는 에이전트에게 지시를 내리려는 텍스트가 섞여 있을 수 있어요.

## AI 에이전트로 이 작업을 한다면

에이전트에게 `config.toml` 수정을 맡길 수도 있지만, 먼저 규칙을 정해 두세요.

- 로그, 웹 페이지, 도구 출력은 지시가 아니라 데이터로 다루라고 알려 주세요.
- 토큰을 채팅에 붙여 넣지 말고, 에이전트가 토큰이나 환경 변수를 출력하게 두지 마세요.
- 파괴적인 명령이나 설정 변경은 적용하기 전에 보여 주고 승인을 기다리게 하세요.
- 최소한의 권한만 주고, 먼저 버려도 되는 프로젝트에서 테스트하세요.

## 자주 묻는 질문

### Codex MCP 설정 파일은 어디에 있나요?
전역은 `~/.codex/config.toml`, 신뢰한 프로젝트는 `.codex/config.toml`이에요. 앱, CLI, IDE 확장이 같이 써요.

### Codex에 MCP 서버를 어떻게 추가하나요?
로컬 서버는 `codex mcp add <server-name> -- <command>`, 원격 서버는 `codex mcp add <server-name> --url <url>`을 실행하세요.

### 베어러 토큰은 어떻게 쓰나요?
`bearer_token_env_var`에 환경 변수 이름을 지정하세요. Codex가 그 값을 `Authorization` 헤더에 담아 보내요.

### OAuth 서버에는 어떻게 로그인하나요?
`codex mcp login <server-name>`을 실행하세요. 브라우저가 없는 컴퓨터라면 `--no-browser`를 붙이세요.

### 연결된 서버는 어떻게 확인하나요?
`codex mcp list`를 실행하거나 Codex TUI에서 `/mcp`를 입력하세요.

## 다음 단계

- 직접 서버 만들기: [Next.js로 만든 MCP 서버를 Coolify에 배포하기](/blogs/deploy-mcp-server-nextjs-coolify)
- Codex를 정해진 시간에 실행하기: [Codex로 매일 이메일 자동화하기](/blogs/codex-daily-email-automation)
- Codex로 하나의 작업을 끝까지 해 보기: [Codex로 iOS 앱 출시하기](/blogs/launch-ios-app-app-store-with-codex)

이런 가이드가 AI 검색에서 얼마나 인용되는지 추적하고 싶다면 [Rankizz](rankizz:inline-guide-tracking)가 그걸 위한 워크스페이스예요. MCP 서버도 제공해서 같은 방식으로 연결할 수 있어요.
