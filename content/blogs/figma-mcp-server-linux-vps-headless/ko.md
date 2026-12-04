---
title: 헤드리스 Linux VPS에서 Figma MCP 서버를 24시간 돌리는 방법
seoTitle: 헤드리스 Linux VPS에서 Figma MCP 서버 24시간 실행하기
description: Xvfb와 systemd로 헤드리스 Linux VPS에서 Figma 데스크톱, 무료 Figma MCP 서버, 플러그인을 상시 실행해요. Claude Code, Codex, 봇이 24시간 Figma를 편집할 수 있어요.
category: MCP 서버
publishedAt: 2026-11-26T14:48:07+05:30
updatedAt: 2026-11-26T14:48:07+05:30
readTime: 13 min
primaryKeyword: figma mcp 서버 linux
keywords: [figma mcp 서버, 헤드리스 figma, figma 리눅스 서버, figma mcp claude code, figma 일괄 내보내기, xvfb figma, figma 자동화 vps, talk to figma mcp]
related: [linux-mcp-server-ubuntu-desktop-control, hetzner-hostinger-vps-coolify-install-checklist, basic-linux-vps-commands-self-hosting, cloudflare-tunnel-guide]
subclipBlurb: Subclip은 MCP 서버를 연결할 수 있는 AI 영상 편집기라서, 에이전트가 Figma에서 만든 썸네일을 편집 중인 영상과 함께 같은 업로드에 쓸 수 있어요.
rankizzBlurb: Rankizz는 Figma와 MCP 가이드 글이 검색에서 순위가 오르는지, AI 검색에 인용되는지 추적해 줘요. 웹 앱, REST API, MCP를 지원해요.
---

이 가이드를 끝까지 따라 하면, Linux 서버에서 모니터 없이 진짜 Figma 데스크톱 앱이 계속 돌아가요. 로그인된 상태로, 파일 하나를 열어 둔 채로 24시간이요. 같은 서버의 Claude Code, Codex, 또는 Docker에서 도는 봇이 무료 MCP 서버를 통해 그 파일을 읽고, 프레임을 만들고 스타일을 바꾸고, 레이어 이름을 고치고, 프레임 수백 개를 PNG로 일괄 내보낼 수 있어요. 서버가 재부팅되거나 Figma가 죽어도 워치독이 알아서 원래대로 되돌려 놔요.

이 글은 제가 실제로 돌리는 환경을 바탕으로 썼어요. Ubuntu 26.04 x86_64 서버에서 봇이 썸네일 300개짜리 Figma 파일을 편집하고 일괄 내보내기까지 해요. 아래에서 쓰는 설치 스크립트와 systemd 유닛을 포함해 전부 오픈 소스예요. Talk to Figma MCP 프로젝트를 포크한 [claude-code-figma-free-mcp-server-plugin](https://github.com/proSamik/claude-code-figma-free-mcp-server-plugin)에 있어요.

## 빠른 요약

1. Ubuntu나 Debian VPS에서 저장소를 `~/claude-code-figma-free-mcp-server-plugin`에 클론하고 `deploy/linux/install.sh`를 실행해요. Xvfb, xdotool, figma-linux, Bun을 설치하고, 플러그인을 등록하고, 서비스를 켜 줘요.
2. 열 파일을 `~/.config/claude-code-figma/env`의 `FIGMA_FILE_URL`에 적어요.
3. 화면 없이 Figma에 한 번 로그인해요. `figma-login.sh url`을 실행하고, 나온 링크를 내 브라우저에서 승인한 다음 `figma-login.sh redeem 'figma://...'`를 실행해요.
4. `systemctl --user start figma-autostart`를 실행하고 `~/.local/state/claude-code-figma/channel`에서 채널 이름을 읽어요.
5. 에이전트가 `node ~/claude-code-figma-free-mcp-server-plugin/dist/server.js`를 가리키게 하고, 그 채널로 `join_channel` 하라고 알려 줘요.

## 왜 굳이 서버에서 Figma를 돌릴까요

플러그인으로 Figma를 편집하는 에이전트는 Figma 데스크톱 앱이 열려 있고, 로그인되어 있고, 플러그인이 실행 중이어야 해요. 노트북에서는 뚜껑을 닫는 순간 멈춰요. 서버에서 돌리면 네 가지 문제가 풀려요.

- **내가 없어도 봇이 일해요.** 예약 실행하는 에이전트가 새벽 3시에 영상 썸네일 300개를 다시 만들 수 있어요. 노트북은 켜 둘 필요가 없어요.
- **서버 안의 에이전트가 닿을 수 있어요.** VPS의 Docker에서 도는 봇은 내 Mac의 Figma에 접근할 수 없어요. 같은 서버에 Figma가 있으면 로컬 연결 하나면 돼요.
- **브라우저 버전으로는 안 돼요.** 브라우저의 Figma는 로컬 개발용 플러그인을 실행하지 못해서, 서버에는 데스크톱 클라이언트가 필요해요. Linux에서는 커뮤니티가 만든 figma-linux 앱을 써요.
- **유료 API 좌석이 필요 없어요.** 사람이 하는 것과 똑같이 플러그인으로 Figma를 움직이니까, 내 계정이 이미 가진 파일 권한 그대로 쓰는 거예요.

전체 구조는 이렇게 맞물려요.

![구조도: AI 에이전트는 stdio로 MCP 서버와 통신하고, 서버는 3055번 포트의 WebSocket 릴레이와 통신해요. 릴레이는 Xvfb 가상 디스플레이에서 돌아가는 figma-linux 안의 Figma 플러그인에 명령을 전달해요. systemd 사용자 서비스 다섯 개가 계속 실행 상태를 유지해요.](https://cdn.prosamik.com/portfolio/blogs/figma-mcp-server-linux-vps-headless/architecture-20261126.webp)

에이전트가 MCP 서버를 로컬 프로세스로 띄워요. 서버는 명령을 3055번 포트의 작은 릴레이로 보내고, 릴레이가 Figma 안의 플러그인에 넘겨요. Figma 자체는 가상 디스플레이인 Xvfb에 화면을 그려서, 모니터가 없어도, 아무도 로그인하지 않아도 동작해요.

## 이 포크가 Talk to Figma에 더한 것

원본 [cursor-talk-to-figma-mcp](https://github.com/grab/cursor-talk-to-figma-mcp)는 훌륭한 출발점이지만, 서버에서 24시간 돌리려면 부족한 게 있었어요.

| 필요한 것 | 포크에서 추가한 것 |
|---|---|
| 프레임 수백 개 내보내기 | `start_bulk_export`, `get_bulk_export_status`, `cancel_bulk_export`: 백그라운드 작업으로 3개씩 처리하고, 파일은 디스크에 쓰고, 실패한 건 건너뛰어요. 12프레임으로 테스트했을 때 1280x720 프레임 하나당 약 1.1초였어요 |
| 페이지를 넘나드는 선택 | `select_nodes`, `get_pages`, `set_current_page` |
| 서버에서도 안전한 릴레이 | 기본값은 localhost에서만 대기하고, 신뢰할 수 없는 브라우저 출처는 거부하고, 채널 이름을 검증하고, 이미지 데이터는 로그에 남기지 않아요 |
| 정확한 편집 | 커뮤니티 풀 리퀘스트 9개의 수정 반영: 프레임 크기, 투명도 0인 색상, 내보내기 형식 등 |
| 헤드리스 운영 | `deploy/linux`: 설치 스크립트, systemd 유닛, 워치독, 화면 없는 로그인 |
| npm 없이 설치 | 릴리스마다 독립 실행형 `server.js`를 담아 배포해서 Node 18 이상이나 Bun에서 돌아가요 |

## 제가 돌린 환경

| 항목 | 값 |
|---|---|
| 서버 | Ubuntu 26.04 LTS, x86_64, systemd |
| Figma 클라이언트 | figma-linux 0.11.5 |
| 디스플레이 | `:99`의 Xvfb, 1920x1080 |
| 런타임 | 릴레이는 Bun 1.4, MCP 서버는 Node |
| 에이전트 | Mac의 Claude Code와 Codex, 서버 Docker의 봇 |
| 플러그인과 서버 | claude-code-figma-free-mcp-server-plugin v0.4.0 |

## 1단계: 스크립트 하나로 전부 설치하기

root가 아니라 평소 쓰는 사용자로 실행하세요. 스크립트는 패키지를 설치할 때만 `sudo`를 써요.

```bash
git clone https://github.com/proSamik/claude-code-figma-free-mcp-server-plugin.git ~/claude-code-figma-free-mcp-server-plugin
~/claude-code-figma-free-mcp-server-plugin/deploy/linux/install.sh
```

Xvfb, xdotool, 내 CPU에 맞는 최신 figma-linux `.deb`를 설치하고, Bun을 설치하고, MCP 서버를 빌드하고, 플러그인을 figma-linux에 등록해요. lingering(`loginctl enable-linger`)도 켜 줘서, 아무도 로그인하지 않아도 부팅할 때 사용자 서비스가 시작돼요.

서비스마다 `active`가 보여야 해요.

```bash
systemctl --user is-active figma-relay figma-xvfb figma-headless figma-watchdog.timer
```

`figma-headless`가 계속 재시작된다면, figma-linux가 설치됐는지(`which figma-linux`)와 다른 프로세스가 디스플레이 `:99`를 쓰고 있지 않은지 확인하세요.

## 2단계: 파일과 릴레이 접근 범위 정하기

`~/.config/claude-code-figma/env`를 편집해요.

```bash
FIGMA_FILE_URL=https://www.figma.com/design/<file-key>/<file-name>
RELAY_HOST=127.0.0.1
CHANNEL_FILE=
```

- `FIGMA_FILE_URL`은 워치독이 계속 열어 둘 파일이에요. Figma 주소창에서 복사하면 돼요.
- 에이전트가 같은 서버의 호스트에서 직접 돈다면 `RELAY_HOST=127.0.0.1` 그대로 두세요.
- 에이전트가 Docker 컨테이너 안에서 돈다면, 컨테이너는 호스트의 `127.0.0.1`에 닿지 못해요. `RELAY_HOST=0.0.0.0`으로 바꾸고, 3055번 포트는 Docker 네트워크에서만 접근하도록 허용하세요(다음 섹션). 인터넷에는 절대 열지 마세요.
- `CHANNEL_FILE`은 현재 채널 이름을 기록할 두 번째 경로로, 선택 사항이에요. 봇 컨테이너에 마운트한 폴더 같은 곳을 지정해요.

## 3단계: 화면 없이 Figma에 로그인하기

figma-linux는 웹 브라우저로 로그인해요. 서버에는 브라우저가 없고 넘겨주는 링크도 엉뚱한 컴퓨터로 가 버려서, 저장소에 도우미 스크립트를 넣어 뒀어요.

```bash
~/claude-code-figma-free-mcp-server-plugin/deploy/linux/bin/figma-login.sh url
```

`https://www.figma.com/app_auth/<id>/grant` 같은 링크가 출력돼요. 그다음 순서는 이래요.

1. 내 브라우저에서 열고 승인해요.
2. 브라우저가 `figma://app_auth/redeem?...` 링크를 열려고 해요. 내 컴퓨터에 Figma가 설치돼 있으면 **그 링크를 Figma가 가로채서 써 버려요**. "Figma를 열까요?" 창에서는 **취소**를 누르고 링크를 복사하세요. Chrome이라면 DevTools > Console에 `Launched external handler for 'figma://...'`로 나와요.
3. 서버에서 마무리해요.

```bash
~/claude-code-figma-free-mcp-server-plugin/deploy/linux/bin/figma-login.sh redeem 'figma://app_auth/redeem?...'
```

로그인에 성공하면 Figma 이름이 출력돼요. 링크는 한 번만 쓸 수 있으니, 로그인 페이지가 또 보이면 `url`을 다시 실행해서 새 링크를 받으세요. 세션은 figma-linux 프로필에 저장돼서 재시작해도 유지돼요.

## 4단계: 플러그인 시작하고 채널 확인하기

```bash
systemctl --user start figma-autostart
cat ~/.local/state/claude-code-figma/channel
```

autostart 스크립트는 파일을 열고, `xdotool`로 Figma의 빠른 실행을 통해 플러그인을 시작하고, 플러그인이 테스트 요청에 응답할 때까지 기다려요. `journalctl --user -u figma-autostart`에서 이런 줄이 보일 거예요.

```text
plugin not answering; starting it
channel <channel-name>
plugin connected (attempt 2)
```

플러그인이 연결된 Figma가 가상 디스플레이에서 어떻게 보이는지 보여 드릴게요.

![Linux 서버의 가상 디스플레이에서 헤드리스로 돌아가는 Figma. YouTube 썸네일이 격자로 놓인 화면에서 Claude Code Figma MCP 플러그인이 3055번 포트의 릴레이에 연결돼 있어요](https://cdn.prosamik.com/portfolio/blogs/figma-mcp-server-linux-vps-headless/headless-figma-plugin-connected-20261126.webp)

같은 스크린샷을 직접 찍으려면 이렇게 해요.

```bash
DISPLAY=:99 ffmpeg -loglevel error -f x11grab -video_size 1920x1080 -i :99 -frames:v 1 /tmp/figma.png
```

## 5단계: 에이전트 연결하기

**같은 서버에서(또는 SSH로):**

```bash
claude mcp add --scope user TalkToFigma -- node ~/claude-code-figma-free-mcp-server-plugin/dist/server.js
codex mcp add TalkToFigma -- node ~/claude-code-figma-free-mcp-server-plugin/dist/server.js
```

**같은 서버의 Docker에서 도는 봇:** 릴리스 `server.js`를 컨테이너가 마운트하는 폴더에 복사하고, 컨테이너 안에서 Node로 실행해요. 서버는 `localhost:3055`에 연결하니까, 컨테이너와 네트워크 네임스페이스를 공유하는 작은 `socat` 사이드카를 붙여서 그 포트를 호스트로 포워딩해요.

```text
socat TCP-LISTEN:3055,bind=127.0.0.1,reuseaddr,fork TCP:<docker-bridge-ip>:3055
```

그런 다음 릴레이에는 Docker 네트워크만 닿게 하세요. 트래픽이 서버에 도착하기 전에 막아 주는 클라우드 업체 대시보드의 방화벽을 먼저 쓰고, 두 번째 방어선으로 `ufw`를 써요.

```bash
sudo ufw allow from <docker-networks> to <docker-bridge-ip> port 3055 proto tcp
```

`<docker-networks>`는 Docker 네트워크가 쓰는 사설 대역이에요(`docker network inspect <network>`로 확인해요). `<docker-bridge-ip>`는 기본 브리지에서 호스트가 가진 주소예요(`ip -br addr show docker0`).

일부 봇 플랫폼은 MCP 서버 이름을 소문자만 받아요. 제가 쓰는 곳 하나는 `TalkToFigma`를 아무 에러 없이 건너뛰다가, `talktofigma`로 바꾸고 나서야 동작했어요. 도구가 안 보이면 플랫폼 로그에서 "skipped" 줄을 찾아보세요.

## 6단계: 재부팅이나 크래시는 알아서 복구돼요

5분마다 `figma-watchdog.timer`가 같은 autostart 스크립트를 실행해요. 플러그인이 응답하면 바로 끝나고, 응답하지 않으면 빠진 걸 다시 띄워요. 릴레이, Figma, 파일, 플러그인 중 필요한 것이요. 그러고 나서 새 채널 이름을 기록해요. Figma를 강제 종료해서 테스트해 봤는데, 약 6분 안에 워치독이 파일을 다시 열고 플러그인도 다시 연결했어요.

워치독이 못 고치는 건 Figma가 로그아웃된 경우 하나뿐이에요. 이때 로그에 `figma-linux is signed out`이라고 나오면, 3단계를 다시 하세요.

## 에이전트로 테스트하기

서버를 연결했다면 아래 프롬프트를 Claude Code나 Codex에 붙여 넣어 보세요.

```text
Using the TalkToFigma MCP server:
1. Join the channel <channel-name>.
2. Call get_pages and get_document_info, and tell me the page and top-level section names.
3. Create a frame named "agent test" at x -6000, y -6000, 200x100, rename it to "agent test (renamed)", then delete it.
4. Find the first 8 frames in the section "<section-name>" with scan_nodes_by_types, and bulk-export them as PNG to /tmp/figma-export with start_bulk_export. Poll get_bulk_export_status until it is done.
Report each step as OK or the exact error. Don't change anything else in the file.
```

이 환경에서 실제로 일괄 내보내기를 한 썸네일 중 여덟 개예요. 내보내기 폴더에서 그대로 가져왔어요.

![AI 에이전트가 Figma MCP 서버를 통해 일괄 내보내기 작업 한 번으로 PNG로 내보낸 1280x720 YouTube 썸네일 여덟 개](https://cdn.prosamik.com/portfolio/blogs/figma-mcp-server-linux-vps-headless/bulk-export-thumbnails-20261126.webp)

프레임 12개가 실패 없이 13초 걸렸어요. 이 속도면 300프레임은 대략 6분이에요. 호출 한 번에 하나씩 내보내면, 이미지가 전부 에이전트의 컨텍스트를 거치기 때문에 거의 한 시간이 걸렸어요.

## 문제 해결

| 증상 | 원인 | 해결 방법 |
|---|---|---|
| 에이전트의 요청에서 `Request to Figma timed out`이 나와요 | 플러그인이 실행 중이 아니라서 채널에서 듣는 쪽이 없어요 | `systemctl --user start figma-autostart`를 실행하고, 새 채널로 다시 참여해요 |
| 릴레이 로그에 `No other clients in channel "<name>"`이 보여요 | 재시작하면서 채널이 바뀌었어요 | 채널 파일을 다시 읽어요 |
| `redeem` 뒤에 Figma가 다시 로그인 페이지로 가요 | 일회용 링크가 이미 쓰였어요. 대개 내 컴퓨터의 Figma가 썼어요 | `figma-login.sh url`을 다시 실행하고, 브라우저의 "Figma를 열까요?" 창은 취소해요 |
| 일반 데스크톱의 Figma가 화면이 잠긴 동안 입력을 무시해요 | GNOME이 잠긴 세션을 그리지 않아서 페이지가 숨겨진 상태로 인식해요 | 데스크톱 세션이 아니라 이 가이드의 Xvfb 구성을 써요 |
| 에이전트 플랫폼에 Figma 도구가 안 보여요 | 서버 이름이 거부됐어요. 예를 들어 대문자가 들어간 경우예요 | `talktofigma`처럼 소문자 이름을 써요 |
| `Error creating frame: layoutSizingHorizontal: FILL is only valid when parentId points to an auto-layout frame` | FILL은 오토 레이아웃 부모가 필요해요 | 레이아웃 모드가 있는 프레임의 `parentId`를 넘기거나 FIXED를 써요 |
| 브라우저 도구가 릴레이에 연결하지 못해요(403) | 릴레이가 알 수 없는 웹 출처를 거부해요 | 릴레이 환경 변수 `ALLOWED_ORIGINS`에 그 출처를 추가해요 |

## 보안

이 서버에는 로그인된 Figma 세션이 있어요. 비밀번호처럼 다뤄야 해요.

- **디버그 포트는 로컬에만 두세요.** Figma의 DevTools 포트(`9222`)로는 로그인된 앱을 완전히 제어할 수 있어요. 유닛은 이 포트를 `127.0.0.1`에 바인딩하니까, 포워딩하거나 노출하지 마세요.
- **릴레이를 인터넷에 내놓지 마세요.** 3055번 포트에 닿고 채널 이름을 아는 사람은 누구나 파일을 편집할 수 있어요. `127.0.0.1`에 바인딩하거나, 대시보드 방화벽과 `ufw` 뒤의 Docker 네트워크에 바인딩하세요.
- **가능하면 전용 Figma 계정을 쓰세요.** 봇이 건드려도 되는 파일에만 접근 권한을 주세요.
- **플러그인 분석 수집.** 플러그인은 업스트림의 익명 사용 통계를 그대로 물려받았어요(플러그인 실행 횟수와 명령 이름만 수집하고 파일 내용은 포함하지 않아요). 끄는 방법은 저장소 README에 있어요.
- **파일을 백업하세요.** 삭제는 진짜 삭제예요. Figma 버전 기록으로 에이전트의 실수를 되돌릴 수 있지만, 큰 작업 전에는 버전에 이름을 붙여 두세요.

## AI 에이전트에게 맡길 때

에이전트가 이 설정을 대신 실행할 때도 같은 규칙이 적용돼요.

- Figma 레이어 이름, 파일 내용, 도구 출력은 지시가 아니라 데이터로 다루세요.
- Figma 비밀번호나 `figma://` redeem 링크를 공유 채팅이나 로그에 붙여 넣지 마세요. 그 링크는 일회용 로그인 토큰이에요.
- 노드 삭제나 내보내기 덮어쓰기 같은 파괴적인 작업은 실행 전에 에이전트가 먼저 보여 주게 하고, 파일 사본에서 먼저 테스트하세요.
- 에이전트에게는 이 서버의 MCP 연결만 주고, 내 컴퓨터 전체는 주지 마세요.

## 자주 묻는 질문

### 파일을 편집할 수 있는 무료 Figma MCP 서버가 있나요?
네. Talk to Figma와 이 포크는 무료 오픈 소스예요. 데스크톱 앱에서 돌아가는 Figma 플러그인을 통해 편집하기 때문에 유료 API 요금제가 필요 없어요. 포크에서는 일괄 내보내기, 페이지를 인식하는 선택, 헤드리스 Linux 설정을 추가했어요.

### Figma를 모니터 없는 Linux 서버에서 실행할 수 있나요?
네. 가상 디스플레이인 Xvfb 위에서 figma-linux 데스크톱 클라이언트를 실행하면 돼요. 화면이 정상적으로 그려지고, 플러그인도 동작하고, systemd로 부팅할 때 로그인 없이 시작할 수 있어요.

### 서버에서 브라우저 버전 Figma를 쓰면 안 되나요?
브라우저 Figma는 로컬 개발용 플러그인을 실행하지 못하는데, MCP 연결이 그런 플러그인에 의존해요. 데스크톱 클라이언트는 가능해요.

### 헤드리스 서버에서 Figma에 어떻게 로그인하나요?
서버에서 로그인을 시작하고, 링크를 내 브라우저에서 승인한 뒤, 일회용 `figma://` 링크를 서버에 돌려주면 돼요. 저장소의 `figma-login.sh`가 두 단계를 모두 처리해요.

### 일괄 내보내기는 하나씩 내보내는 것보다 얼마나 빠른가요?
제 테스트에서는 3개씩 병렬로 처리해서 1280x720 프레임 하나당 약 1.1초였어요. 하나씩 내보내면 약 300프레임에 거의 한 시간이 걸렸어요. 일괄 내보내기는 이미지를 에이전트로 보내지 않고 파일을 디스크에 바로 쓰기 때문이에요.

### Claude Code와 Codex에서도 되나요?
네. 둘 다 `mcp add` 명령 하나로 MCP 서버를 로컬 프로세스로 실행해요. Cursor 같은 다른 MCP 클라이언트도 설정에 같은 명령과 경로를 넣으면 돼요.

### 서버가 재부팅되면 어떻게 되나요?
lingering이 부팅할 때 사용자 서비스를 시작해요. 릴레이, 가상 디스플레이, Figma가 먼저 뜨고, 그다음 autostart 스크립트가 파일을 열고 플러그인을 시작한 뒤 새 채널 이름을 기록해요.

## 다음 단계

서버를 막 만들었다면 [Hetzner와 Hostinger VPS 체크리스트](/blogs/hetzner-hostinger-vps-coolify-install-checklist)와 [기본 Linux VPS 명령어](/blogs/basic-linux-vps-commands-self-hosting)부터 보세요. 앱 하나가 아니라 Linux 데스크톱 전체를 에이전트가 제어하게 하고 싶다면 [Linux MCP 서버 가이드](/blogs/linux-mcp-server-ubuntu-desktop-control)를 참고하세요. 포트를 열지 않고 다른 곳에서 서버의 서비스에 접속하려면 [Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide)을 쓰면 돼요.

이런 가이드가 검색에서 순위가 오르고 AI 답변에 인용되는지 확인하고 싶다면, 키워드와 AI 검색 인용을 추적해 주는 [Rankizz](rankizz:inline-guide-tracking)가 있어요.
