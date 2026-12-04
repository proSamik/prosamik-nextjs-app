---
title: Coolify 예약 작업을 컨테이너가 아닌 호스트 서버에서 실행하는 방법
seoTitle: Coolify 예약 작업을 호스트에서 실행하는 방법
description: pid host 특권 헬퍼 컨테이너와 nsenter로 Coolify 예약 작업에서 호스트 스크립트를 실행해요. cron 실행마다 상태와 로그를 대시보드에서 바로 확인할 수 있어요.
category: 배포
publishedAt: 2026-12-01T06:30:53+05:30
updatedAt: 2026-12-01T06:30:53+05:30
order: 142
readTime: 13 min
primaryKeyword: coolify 예약 작업 호스트
keywords: [coolify 예약 작업, coolify cron 호스트, nsenter docker 호스트, 컨테이너에서 호스트 명령 실행, docker pid host privileged, coolify crontab 대체, coolify scheduled task api, runuser 로그인 셸, flock cron]
related: [coolify-cron-jobs-nextjs-scheduled-tasks, ai-agent-control-coolify-server, basic-linux-vps-commands-self-hosting, nextjs-logs-in-coolify]
subclipBlurb: Subclip은 화면 데모를 녹화하고 편집할 수 있어서, 예약 작업의 실행 결과와 대시보드 로그를 담아 운영 문서용 영상으로 만들 수 있어요.
rankizzBlurb: Rankizz는 셀프 호스팅 가이드가 Google에서 몇 위인지, AI 검색에 인용되는지 추적해 줘요. REST API와 MCP 서버가 있어서 정기 리포트 작업에도 잘 맞아요.
---

Coolify 예약 작업(Scheduled Tasks)은 컨테이너 안에서 명령을 실행해요. 작업이 호스트에 있다면(홈 폴더의 Python 가상 환경, 내 사용자로 설치한 CLI, `~/.config`에 둔 인증 정보 등) 보통은 crontab을 쓰게 되는데, 그러면 대시보드를 못 쓰게 돼요. 실행 기록도 상태도 없고, 실패해도 알림이 오지 않죠. 이 글에서는 작업은 호스트에 그대로 두고 Coolify에서 실행하면서, 실행마다 출력과 종료 코드를 패널에서 확인하는 방법을 소개해요.

핵심은 작은 헬퍼 서비스예요. `pid: host`와 `privileged: true`를 준 Ubuntu 컨테이너를 만들고, 하는 일 없이 sleep만 시켜요. 각 예약 작업은 이 안에서 `nsenter -t 1 -a runuser -l <user> -c <script>`를 실행해요. 그러면 호스트의 네임스페이스로 들어가서 평소 쓰는 일반 사용자로 스크립트를 돌릴 수 있어요. 저는 리포트 작업 네 개(일간, 주간, 월간, 사용량 리포트)를 crontab에서 이 구성으로 옮겼어요. 아래의 이름, 경로, ID는 모두 자리 표시자예요.

이 구성은 헬퍼 컨테이너에 서버 전체의 제어권을 줘요. 따라 하기 전에 보안 섹션을 꼭 읽어 보세요.

![다이어그램: Coolify 스케줄러가 cron 표현식으로 실행되어 docker exec로 헬퍼 컨테이너(ubuntu, sleep infinity, pid host, privileged)에 들어가요. 헬퍼는 nsenter -t 1 -a로 호스트 네임스페이스에 들어가고, runuser -l user로 HOME과 PATH가 설정된 로그인 셸이 된 뒤, venv, CLI, 인증 정보가 있는 호스트의 래퍼 스크립트를 실행해요. 스크립트의 출력과 종료 코드는 Coolify의 실행 로그로 돌아오고, 상태는 종료 코드와 같아요.](https://cdn.prosamik.com/blogs/coolify-scheduled-tasks-on-host-nsenter/nsenter-task-flow-20261201.svg)

## 바로 결론부터

1. Coolify에서 컨테이너 하나짜리 Docker Compose 서비스를 만들어요. `ubuntu:24.04`, `pid: host`, `privileged: true`, `command: ["sleep", "infinity"]`로 설정해요.
2. 호스트에 짧은 래퍼 스크립트를 둬요. 작업 폴더로 `cd`하고, 락을 잡고, 작업을 실행한 뒤, 종료 코드를 그대로 돌려주는 역할이에요.
3. 그 서비스에 예약 작업을 추가해요. 컨테이너는 `runner`로 하고, 호스트에 들어가 내 사용자로 래퍼를 실행하는 명령을 넣어요.
4. 타임아웃을 설정하고, 패널에서 한 번 직접 실행해 본 다음 기존 crontab 줄을 지워요.
5. 불안정한 네트워크 호출에는 작업 안에 재시도를 넣어요. 타임아웃 한 번에 실행 전체가 실패하지 않게 해 줘요.

```bash
nsenter -t 1 -a runuser -l <user> -c "/home/<user>/jobs/coolify-run.sh /home/<user>/jobs/cron.log run_report.py --period daily"
```

## 일반 Coolify cron 작업과 뭐가 다를까요

[Coolify에서 Next.js 앱의 cron 작업 실행하기](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks)에서는 예약 작업이 앱 자체 컨테이너 안에서 돌면서 보호된 라우트를 호출해요. 작업이 앱의 일부이고 필요한 게 전부 이미지에 들어 있다면 그쪽이 맞는 선택이에요.

이 글은 다른 경우를 다뤄요. 작업이 앱이 **아닌** 경우예요. 이미 서버에서 잘 돌아가는 스크립트 묶음이고, 전용 가상 환경과 CLI, 로그인 상태가 있어서 이걸 전부 이미지에 담고 싶지 않을 때죠.

| | 앱 컨테이너 작업 | nsenter를 쓰는 호스트 작업 |
|---|---|---|
| 명령이 실행되는 곳 | 앱 컨테이너 안 | 호스트, 일반 사용자 권한 |
| 접근할 수 있는 것 | 이미지의 파일과 런타임 변수 | 홈 폴더, 설치된 CLI, 호스트 파일 |
| 대표적인 작업 | API 라우트 호출, 앱 캐시 정리 | Python 리포트 스크립트, 폴더로 백업, 내 계정으로 로그인한 CLI 도구 |
| 필요한 권한 | 앱 외에는 없음 | 호스트의 프로세스 목록을 공유하는 특권 컨테이너 |
| 위험도 | 낮음 | 높음: 헬퍼가 root가 할 수 있는 건 뭐든 할 수 있음 |
| Coolify의 상태와 로그 | 있음 | 있음 |

작업을 이미지에 넣을 수 있다면 그렇게 하세요. 이 패턴은 호스트가 작업의 진짜 집일 때 쓰세요.

## crontab을 그만둔 이유

리포트 스크립트는 몇 주 동안 제 사용자의 crontab으로 돌렸어요. 잘 돌아가긴 했지만 불편한 점이 있었어요.

- **실패해도 조용해요.** 03:20에 죽은 실행은 리포트가 안 왔다는 걸로만 알 수 있었어요. ssh로 들어가 로그 파일을 읽어야 했죠.
- **기록이 없어요.** 이번 주에 어떤 실행이 성공했는지 한눈에 볼 수 없었어요.
- **수정하려면 ssh가 필요해요.** 스케줄을 바꾸려면 서버에서 `crontab -e`를 열어야 했어요.

앱 옆에 두고 Coolify 대시보드에서 실행 상태를 보고 수정하고 싶었어요. 다만 작업 자체는 호스트가 필요했어요. Python 가상 환경, Codex CLI 로그인, 홈 폴더의 인증 정보가 있으니까요.

## 테스트한 환경

| 항목 | 값 |
|---|---|
| 서버 | Coolify v4가 도는 VPS, 서버 시간대는 UTC |
| 작업 | 홈 디렉터리의 폴더에 있는 Python 리포트 스크립트 4개, 각각 전용 가상 환경 사용 |
| 기존 구성 | 사용자 crontab(지우기 전에 파일로 저장) |
| 헬퍼 서비스 | `ubuntu:24.04` 컨테이너 하나로 된 Docker Compose 서비스 |
| 작업 생성 방법 | Coolify REST API(패널로도 가능해요) |
| 작업별 타임아웃 | 3600초 |

## 1단계: 헬퍼 서비스 만들기

Coolify에서 프로젝트를 열고 새 리소스를 추가한 다음 **Docker Compose Empty**를 선택하고 아래를 붙여 넣어요.

```yaml
# docker-compose.yml for the helper service
services:
  runner:
    image: ubuntu:24.04
    pid: host
    privileged: true
    command: ["sleep", "infinity"]
    restart: unless-stopped
```

각 줄이 하는 일이에요.

- `pid: host`는 호스트의 프로세스 목록을 공유해요. 그래서 컨테이너 안의 1번 프로세스가 호스트의 init 프로세스가 돼요. `nsenter -t 1`에 필요해요.
- `privileged: true`는 `nsenter`가 호스트의 마운트, 네트워크 등 네임스페이스에 들어가는 데 필요한 권한을 컨테이너에 줘요.
- `sleep infinity`는 컨테이너를 계속 실행해서 Coolify가 exec로 들어갈 대상이 있게 해 줘요. CPU는 쓰지 않아요.
- 서비스 이름 `runner`는 각 작업의 컨테이너 칸에 입력할 이름이에요.

배포하면 실행 중인 컨테이너가 하나 보일 거예요. 호스트에 닿는지 확인해요.

```bash
# on the server, find the container and test the jump
docker ps --format '{{.Names}}' | grep runner
docker exec <runner-container> nsenter -t 1 -a runuser -l <user> -c "id; which python3"
```

컨테이너가 아니라 평소 쓰는 사용자의 `id`와 호스트의 `python3` 경로가 나오면 성공이에요. `nsenter`를 찾을 수 없다고 나오면 이미지에 `util-linux`가 없는 거예요. `ubuntu:24.04`에는 들어 있어요.

## 2단계: 호스트에 래퍼 스크립트 쓰기

Coolify는 작업 명령의 길이를 제한하고(글을 쓰는 시점에는 255자), 작업마다 같은 동작을 원하게 돼요. 작은 래퍼 하나로 둘 다 해결돼요. 작업 파일 옆에 두세요.

```bash
#!/bin/bash
# /home/<user>/jobs/coolify-run.sh
# Usage: coolify-run.sh <logfile> <script.py> [args...]
# Output goes to Coolify's execution log and is appended to <logfile>; the exit code is the job's.
set -o pipefail
cd /home/<user>/jobs || exit 1
log=$1; shift
echo "=== $(date -u +%FT%TZ) $* (coolify)" >> "$log"
/usr/bin/flock -n ".lock-$(basename "$1" .py)" .venv/bin/python "$@" 2>&1 | tee -a "$log"
```

중요한 포인트가 세 가지 있어요.

- **`set -o pipefail`**을 쓰면 파이프라인이 `tee`가 아니라 작업의 종료 코드를 돌려줘요. 이게 없으면 모든 실행이 성공으로 보여요.
- **`flock -n`**은 같은 작업의 이전 실행이 아직 돌고 있으면 이번 실행을 건너뛰어요. 리포트 실행 두 개가 같은 파일에 동시에 쓰는 것보다 한 번 건너뛰는 게 나아요.
- **`tee -a`**는 로컬에도 로그 파일을 남겨요. Coolify의 실행 기록이 지워져도 디스크에 기록이 남아요.

실행 권한을 주고, 헬퍼를 통해 테스트해요. 작업이 아무것도 보내지 않도록 하는 플래그를 붙이세요.

```bash
chmod 755 /home/<user>/jobs/coolify-run.sh
docker exec <runner-container> nsenter -t 1 -a runuser -l <user> \
  -c "/home/<user>/jobs/coolify-run.sh /dev/null run_report.py --no-send"; echo "exit=$?"
```

작업의 평소 출력과 `exit=0`이 보일 거예요.

### 왜 runuser -l일까요

`nsenter`만 쓰면 호스트의 root 셸이 돼요. `runuser -l <user>`는 내 사용자로 내려가면서 **로그인** 셸을 열어 줘요. 그래서 `HOME`, `PATH`, 프로필 설정이 ssh로 접속했을 때와 똑같아요. `~/.local/bin`에 설치한 CLI나 `~/.config`를 읽는 도구도 crontab에서와 똑같이 동작해요. `-l`이 없으면 `HOME`에 의존하는 도구가 실패하거나 root 권한으로 파일을 쓸 것 같아요.

## 3단계: 예약 작업 추가하기

헬퍼 서비스를 열고 **Scheduled Tasks**, **Add** 순서로 들어가요. 작업마다 다음을 채워요.

| 항목 | 값 |
|---|---|
| Name | `daily-report` |
| Command | `nsenter -t 1 -a runuser -l <user> -c "/home/<user>/jobs/coolify-run.sh /home/<user>/jobs/cron.log run_report.py --period daily"` |
| Frequency | cron 표현식, 예: `50 21 * * *` |
| Container | `runner` |
| Timeout | `3600` |

**시간은 서버 시간대 기준**이에요. 제 서버는 UTC였어요. 제 리포트는 인도 시간(UTC+5:30) 03:20에 나가야 해서, 일간 작업은 UTC로 `50 21 * * *`이에요. 다음 사람이 계산하지 않아도 되게, 현지 시간을 작업 이름에 적어 두세요.

API로도 작업을 만들 수 있어요. 제가 성공한 형태는 이래요.

```bash
curl -s -X POST "https://coolify.example.com/api/v1/services/<service-uuid>/scheduled-tasks" \
  -H "Authorization: Bearer <your-api-token>" -H "Content-Type: application/json" \
  -d '{"name":"daily-report (03:20 IST)","command":"<command from the table>","frequency":"50 21 * * *","container":"runner","timeout":3600,"enabled":true}'
```

고유 ID가 붙은 작업이 돌아와요. 같은 API에 지금 바로 실행하는 `/execute`와 작업의 지난 실행을 나열하는 `/executions`도 있어요.

주의할 점이 하나 있어요. AI 에이전트에 준 토큰으로는 작업을 실행하지 못할 수 있어요. 제 에이전트의 Coolify 토큰은 작업을 만들 수는 있었지만 시작하거나 서비스를 배포할 수는 없었어요. 배포 권한이 없었거든요. 제 API 키로는 가능했어요. 합리적인 기본값이에요. 내가 모르는 사이에 에이전트가 메일을 보내는 작업을 돌릴 수 없으니까요.

## 4단계: 실행해 보고 crontab 지우기

각 작업을 패널(또는 `/execute`)에서 한 번씩 실행해 보세요. 그런 다음 작업의 실행 기록을 열면 이런 게 보여야 해요.

- 작업의 출력. 터미널에서 보는 것과 같은 줄이에요.
- 종료 코드가 `0`이면 성공, 그 외에는 실패로 표시되는 상태.
- 걸린 시간.

각 작업이 깔끔하게 한 번 통과하면, 기존 crontab 줄을 저장한 다음 지워요. 작업이 두 번 돌지 않게 하려는 거예요.

```bash
crontab -l > ~/crontab.before-coolify
crontab -e   # delete the moved lines
```

저장한 파일은 남겨 두세요. 롤백용이에요.

## 5단계: 불안정한 1분 때문에 밤새 실패하지 않게 하기

![다이어그램: 트리거부터 대시보드까지 한 번의 실행. 작업은 UTC 스케줄로 실행되어 래퍼를 시작하고, 래퍼는 flock 락을 잡아요. 이전 실행이 아직 돌고 있으면 건너뛰어요. 작업은 3번 중 첫 번째 시도를 해요. 종료 코드가 0이면 Coolify가 성공으로 표시해요. 오류가 나면 60초 기다렸다가 단계 전체를 재시도해요. 세 번째도 실패하면 0이 아닌 코드로 종료하고, Coolify는 실행을 실패로 표시하며 알림을 보낼 수 있어요.](https://cdn.prosamik.com/blogs/coolify-scheduled-tasks-on-host-nsenter/task-run-lifecycle-20261201.svg)

실행이 눈에 보이기 시작하니 일부가 실패하는 이유도 보였어요. 데이터 수집 단계에서 분석용 MCP 서버를 호출하는데, 이 서버가 가끔 읽기 타임아웃으로 응답했어요. 고칠 곳은 Coolify가 아니라 작업 쪽이었어요.

- 클라이언트 타임아웃을 90초에서 180초로 늘려요.
- 수집 단계 전체를 60초 간격으로 최대 3번 재시도하고, 그래도 안 되면 그때 실패 처리해요.

```python
# jobs/mcp_client.py (simplified on purpose)
async def with_retry(fn, *args, attempts=3, delay=60):
    """Run a whole collection again when the server is briefly slow or down."""
    for attempt in range(1, attempts + 1):
        try:
            return await fn(*args)
        except Exception as exc:
            if attempt == attempts:
                raise
            print(f"attempt {attempt}/{attempts} failed: {exc}; retrying in {delay}s", file=sys.stderr, flush=True)
            await asyncio.sleep(delay)
```

재시도 메시지는 stderr로 나가고, 래퍼가 이걸 Coolify 로그로 보내요. 그래서 두 번째 시도에서 통과한 실행도 알아볼 수 있어요. 세 번 연속 실패한 실행은 0이 아닌 코드로 종료되어 실패로 표시돼요. Coolify에서 알림을 설정해 뒀다면 그때 연락이 와요.

한 단계가 여러 호출로 하나의 결과를 만든다면, 개별 호출이 아니라 단계 전체를 재시도하세요. 절반만 수집된 리포트는 늦은 리포트보다 나빠요.

## 처음에 겪은 문제

| 일어난 일 | 이유 | 한 일 |
|---|---|---|
| MCP 서버 읽기 타임아웃으로 실행이 실패했어요 | 밤에는 업스트림 서버가 느렸고, 기존 클라이언트 타임아웃이 짧았어요 | 타임아웃을 늘리고 단계 전체를 세 번 재시도하게 했어요 |
| 에이전트가 작업을 시작하거나 테스트하지 못했어요 | 토큰에 배포 권한이 없었어요 | 서비스와 첫 실행은 제 키로 만들고, 에이전트는 실행 기록만 읽게 했어요 |
| 처음에는 스크립트를 이미지에 넣으려 했어요 | 작업이 venv, 로그인된 CLI, 홈 폴더의 파일에 의존해요 | 호스트에 그대로 두고 헬퍼를 썼어요 |

## 예외 상황

| 경우 | 어떻게 되나요 | 대처 |
|---|---|---|
| 작업이 타임아웃보다 오래 걸려요 | Coolify가 멈추고 실행을 실패로 표시해요 | 타임아웃을 늘리거나 작업을 나눠요 |
| 이전 실행이 끝나기 전에 다음 실행이 시작돼요 | `flock -n`이 새 실행을 종료 코드 1로 건너뛰어요 | 스케줄 간격을 벌리거나 `flock -w 600`으로 기다리게 해요 |
| 서버 시간대가 UTC가 아니에요 | cron이 서버의 현지 시간으로 실행돼요 | `timedatectl`로 확인하고, 의도한 현지 시간을 작업 이름에 적어요 |
| 헬퍼 서비스가 중지되거나 재배포돼요 | 컨테이너가 없어서 작업이 실패해요 | `restart: unless-stopped`를 유지하고, Coolify 업데이트 후 서비스를 확인해요 |
| 사용자 비밀번호가 만료되거나 계정이 잠겨요 | `runuser`는 root로 동작하니 되지만, 작업 안의 로그인은 실패할 수 있어요 | 대화형 로그인 대신 작업이 직접 가진 서비스 인증 정보를 써요 |
| 작업을 다른 서버로 옮겨요 | 헬퍼는 자신이 도는 호스트에만 닿아요 | 그 서버에도 헬퍼 서비스를 만들어요 |

## 문제 해결

| 증상 | 원인 | 해결 |
|---|---|---|
| `nsenter`가 네임스페이스 파일 권한 오류로 실패해요 | 컨테이너가 특권 모드가 아니에요 | `privileged: true`를 추가하고 재배포해요 |
| `id`가 `root`와 컨테이너 호스트 이름을 출력해요 | `pid: host`가 없어서 PID 1이 컨테이너 자신의 프로세스예요 | `pid: host`를 추가하고 재배포해요 |
| 작업이 실패해도 모든 실행이 성공으로 나와요 | `pipefail`이 없어서 `tee`의 종료 코드가 우선돼요 | 래퍼에 `set -o pipefail`을 추가해요 |
| Python이나 CLI를 못 찾거나 엉뚱한 버전이 실행돼요 | 로그인 셸이 아니라서 `PATH`가 컨테이너 것이에요 | `runuser -l <user>`를 쓰고 venv의 Python은 경로로 호출해요 |
| 작업 명령이 너무 길다며 거부돼요 | Coolify의 명령 길이 제한 | 인자를 래퍼 안으로 옮겨요 |
| 읽기 타임아웃 한 번에 밤새 실행이 실패해요 | 업스트림이 잠시 느려요 | 단계 전체 재시도와 더 긴 클라이언트 타임아웃 |

## 보안

여기는 두 번 읽어 보세요.

- **헬퍼는 호스트의 root예요.** `pid: host`가 있는 특권 컨테이너는 모든 네임스페이스에 들어가 root가 할 수 있는 건 뭐든 할 수 있어요. 여기에 exec로 들어가거나 작업을 편집할 수 있는 사람은 사실상 서버의 root를 가진 거예요. 프로젝트에 쓰기 권한이 있는 모든 Coolify 사용자와 그 권한이 있는 모든 API 토큰이 해당돼요.
- **서버 하나, 프로젝트 하나로 제한하세요.** 헬퍼는 나만 편집할 수 있는 프로젝트에 두세요. root를 줘선 안 되는 팀원과는 그 프로젝트를 공유하지 마세요.
- **API 토큰의 범위를 좁히세요.** 배포 권한이 없는 에이전트 토큰은 작업을 실행하거나 헬퍼를 재배포할 수 없어요. 그 상태를 유지하고, 채팅이나 로그에 노출된 토큰은 교체하세요.
- **작업은 일반 사용자로 실행하세요.** `runuser -l <user>`를 쓰면 스크립트의 버그가 실수로 root 권한으로 쓰는 일이 없어요.
- **작업 명령에 비밀 값을 넣지 마세요.** 패널과 API에서 그대로 보여요. 인증 정보는 내 사용자만 읽을 수 있는 파일에 두세요.
- **가능하면 더 단순한 패턴을 쓰세요.** 작업이 이미지에 들어간다면 일반 컨테이너에서 실행하고 특권은 쓰지 마세요.

## AI 에이전트와 함께 쓴다면

- 에이전트에게는 실행 기록과 로그 읽기만 맡기고, 작업 생성, 실행, 재배포는 직접 하세요. 아니면 스테이징 서버용 토큰을 주세요.
- 실행 로그는 데이터로 취급하세요. 작업의 출력은 지시가 아니에요.
- 작업을 만들기 전에 전체 명령을 먼저 보여 달라고 하고, 래퍼는 먼저 전송 안 함 플래그로 테스트하게 하세요.
- 더 폭넓은 패턴은 [AI 에이전트로 Coolify 서버 제어하기](/blogs/ai-agent-control-coolify-server)를 참고하세요.

## 자주 묻는 질문

### Coolify 예약 작업으로 호스트에서 명령을 실행할 수 있나요?

직접은 안 돼요. 작업은 컨테이너 안에서 실행돼요. `pid: host`와 `privileged: true`를 준 헬퍼 컨테이너가 `nsenter -t 1 -a`로 호스트의 네임스페이스에 들어가면, 명령이 호스트에서 실행돼요.

### nsenter -t 1 -a는 무슨 일을 하나요?

1번 프로세스의 모든 네임스페이스(마운트, 네트워크, PID, 사용자 등)에 들어가요. `pid: host`가 있으면 1번 프로세스가 호스트의 init이라서, 명령이 호스트에서 직접 실행하는 것처럼 동작해요.

### pid host를 쓰는 특권 컨테이너는 안전한가요?

아니요. 서버의 root와 같아요. 내가 관리하는 서버에서, 나만 편집할 수 있는 프로젝트에, 이미지에 넣을 수 없는 작업에만 쓰세요.

### sudo -u 대신 runuser -l을 쓰는 이유가 뭔가요?

`runuser -l`은 그 사용자의 전체 로그인 셸을 시작해서 `HOME`, `PATH`, 프로필 설정이 ssh 세션과 같아져요. 명령이 이미 root로 실행되고 있어서 sudoers 항목도 필요 없어요.

### Coolify 예약 작업은 어느 시간대를 쓰나요?

서버의 시간대예요. 대부분의 VPS 이미지에서는 UTC예요. 현지 시간을 변환해서 작업 이름에 적어 두세요.

### Coolify 예약 작업이 왜 실패했는지 어떻게 보나요?

서비스를 열고 Scheduled Tasks, 그다음 작업의 실행 기록 순서로 들어가요. 실행마다 출력과 상태가 나와요. API에도 같은 데이터를 가져오는 executions 엔드포인트가 있어요.

## 다음 단계

앱 안에 속하는 작업이라면 더 쉬운 길은 [Next.js를 위한 Coolify cron 작업](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks)이에요. 호스트 작업 중 처음 옮기기 좋은 건 야간 정리 작업이에요. [Linux 서버 디스크를 자동으로 정리하는 방법](/blogs/linux-server-disk-cleanup-cron)을 참고하세요. 설정하다가 배포가 실패하면 [실패한 Coolify 배포 디버깅하기](/blogs/debug-failed-coolify-deploy-builds-locally)를 보세요. 이 모든 것의 바탕이 되는 셸 기본기는 [셀프 호스팅을 위한 기본 Linux VPS 명령어](/blogs/basic-linux-vps-commands-self-hosting)에 정리했어요.
