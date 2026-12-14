---
title: Coolify에서 Next.js 앱의 크론 잡 실행하는 방법 (Scheduled Tasks)
seoTitle: Coolify에서 Next.js 크론 잡 실행하기: Scheduled Tasks
description: Vercel 크론 대신 Coolify Scheduled Tasks를 쓰는 방법이에요. 255자 명령어, Bearer 토큰으로 보호하는 라우트, 테스트, 로그, 로컬 크론까지 정리했어요.
category: 배포
publishedAt: 2026-11-18T04:17:35+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 21
readTime: 10 min
primaryKeyword: coolify 크론 잡
keywords: [coolify 크론 잡, coolify scheduled tasks, nextjs cron coolify, vercel 크론 대안, node fetch cron docker, 셀프 호스팅 크론 설정]
related: [move-nextjs-from-vercel-to-coolify, coolify-healthcheck-nextjs-docker-railpack, deploy-mcp-server-nextjs-coolify]
subclipBlurb: Subclip은 화면 데모를 녹화하고 편집해 주는 도구예요. Scheduled Task가 실행되는 장면을 깔끔한 클립으로 만들어서 런북에 넣거나 팀원에게 공유할 수 있어요.
rankizzBlurb: Rankizz는 게시한 페이지의 검색 순위와 AI 검색 인용을 추적해 줘요. REST API와 MCP 서버가 있어서 정기 리포트에도 쓸 수 있어요.
---

Vercel 크론은 Coolify에서 동작하지 않아요. 대신 Scheduled Task를 써요. 크론 스케줄에 맞춰 앱 컨테이너 안에서 명령어를 실행해 주는 기능이에요. 이 글에서는 `vercel.json` 크론을 쓰던 Next.js 사이트에서 제가 실제로 쓰는 설정을 보여드려요. 같은 컨테이너 안의 보호된 라우트를 짧은 `node -e fetch` 명령어로 호출하는 방식이에요.

필요한 건 세 가지예요. Coolify에 배포된 Next.js 앱, 주기적으로 실행할 라우트, 그리고 그 라우트를 보호할 시크릿이에요.

![다이어그램: 주기 0 */4 * * *, 타임아웃 300초인 Coolify Scheduled Task가 docker exec 없이 Next.js 앱 컨테이너 안에서 실행돼요. 거기서 255자 미만의 node -e "fetch(...)" 명령이 bearer 토큰을 붙여 127.0.0.1:PORT의 /api/cron/<job>을 호출하고, 라우트는 timingSafeEqual로 토큰을 확인해요. exit 0은 성공, exit 1은 실패한 실행이에요. 토큰 없이 인터넷에서 호출하면 401을 받아요. 메모: vercel.json의 crons는 Coolify에서 절대 실행되지 않고, PostgreSQL이 아니라 앱 컨테이너를 골라야 해요.](https://cdn.prosamik.com/blogs/coolify-cron-jobs-nextjs-scheduled-tasks/coolify-scheduled-task-nextjs-cron-diagram-20261214.webp)

## 핵심 요약

Coolify에서 애플리케이션을 열고 Scheduled Tasks로 가서 태스크를 만들어요. 주기는 크론 표현식으로 적고, 컨테이너는 애플리케이션 컨테이너(데이터베이스 아니에요)를 골라요. 명령어는 Coolify의 255자 제한에 들어갈 만큼 짧게 써요. 명령어는 `127.0.0.1`에서 Bearer 토큰을 실어 라우트를 호출하고, 실패하면 0이 아닌 값으로 종료해요.

```text
Name: Sync external data
Frequency: 0 */4 * * *
Timeout (seconds): 300
Container name: the main Next.js application container (NOT the PostgreSQL container)
```

```sh
node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/cron/<job>',{headers:{authorization:'Bearer '+process.env.MY_CRON_TOKEN}}).then(async r=>{console.log(await r.text());process.exit(r.ok?0:1)})"
```

## 환경

| 항목 | 값 |
| --- | --- |
| Next.js | 16.x, App Router 라우트 핸들러 |
| Node.js | 컨테이너에서 22 이상 |
| 호스트 | Coolify (셀프 호스팅) |
| 빌드 팩 | Railpack이든 Dockerfile이든 상관없어요 |
| 시크릿 이름 | `MY_CRON_TOKEN` (플레이스홀더, 런타임 변수로 설정) |
| 라우트 | `/api/cron/<job>` (플레이스홀더) |

## Vercel 크론과 Coolify Scheduled Tasks의 차이

Vercel에서는 `vercel.json`에 `crons` 항목을 적으면 플랫폼이 배포된 앱의 경로를 대신 호출해 줘요. 제 설정은 경로 `/api/cron/<job>`, 스케줄 `0 */4 * * *`였어요. 이 파일은 Vercel만 읽기 때문에, 옮기고 나면 아무 일도 하지 않아요. 에러도 없이 조용히 멈춰요.

Coolify는 방식이 달라요. Scheduled Task는 컨테이너 안에서 명령어를 실행해요. Coolify 문서에는 `docker exec`를 넣지 말라고 되어 있어요. 명령어를 실행하기 전에 Coolify가 선택한 컨테이너에 먼저 들어가기 때문이에요. 그러니까 태스크는 바깥에서 하는 HTTP 호출이 아니에요. 앱 안에서 실행된 명령어가 다시 그 앱을 호출하는 구조예요.

그래서 라우트에는 자체 보호가 필요해요. 태스크는 루프백으로 호출하지만, 같은 라우트가 도메인을 통해 인터넷에서도 접근되거든요. 막아 두지 않으면 누구나 호출할 수 있어요.

## 1단계: 라우트 보호하기

올바른 Bearer 값이 없는 요청은 모두 거부하는 라우트 핸들러를 만들어요. 비교는 상수 시간으로 해서 타이밍 정보가 새지 않게 해요.

```ts
// app/api/cron/<job>/route.ts
import { timingSafeEqual } from 'node:crypto'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function isAuthorized(header: string | null): boolean {
  const secret = process.env.MY_CRON_TOKEN
  if (!secret || !header) return false
  const expected = Buffer.from(`Bearer ${secret}`)
  const received = Buffer.from(header)
  if (expected.length !== received.length) return false
  return timingSafeEqual(expected, received)
}

export async function GET(request: Request) {
  if (!isAuthorized(request.headers.get('authorization'))) {
    return new Response('Unauthorized', { status: 401 })
  }

  // Do the real work here.
  return Response.json({ status: 'ok' })
}
```

짚어 둘 점이 세 가지 있어요. `timingSafeEqual`은 버퍼 길이가 다르면 예외를 던지기 때문에 길이 검사를 먼저 해야 해요. `MY_CRON_TOKEN`이 설정되어 있지 않으면 라우트가 모두에게 401을 돌려줘요. 변수가 빠져도 안전한 쪽으로 닫히는 거예요. 그리고 `dynamic = 'force-dynamic'`은 Next.js가 응답을 캐시하지 못하게 해요.

`MY_CRON_TOKEN`은 Coolify에서 런타임 환경 변수로 설정해요. 길고 무작위인 값을 쓰고, 절대 커밋하지 마세요.

## 2단계: Scheduled Task 만들기

애플리케이션에서 Scheduled Tasks를 열고 태스크를 추가해요.

| 필드 | 값 | 이유 |
| --- | --- | --- |
| Name | Sync external data | 실행 기록에 표시돼요 |
| Frequency | `0 */4 * * *` | 4시간마다, 정각에 실행 |
| Timeout (seconds) | `300` | 라우트가 이 시간 안에 끝나야 해요 |
| Container name | 애플리케이션 컨테이너 | PostgreSQL 컨테이너가 아니에요 |
| Command | 위의 `node -e` 한 줄 | 255자 미만 |

가장 흔한 실수는 컨테이너를 잘못 고르는 거예요. 데이터베이스 컨테이너를 고르면 거기에는 3000번 포트에서 돌아가는 앱이 없어서 명령어가 실패해요.

Coolify 문서에 따르면 스케줄은 해당 리소스를 실행하는 서버의 시간대를 따라요. 특정 시각에 의존하기 전에 서버 시간대를 꼭 확인하세요. 같은 문서에서 타임아웃은 초 단위이고 기본값은 300이라고 설명해요.

## 명령어를 하나씩 뜯어보기

Coolify는 Scheduled Task 명령어를 255자로 제한해서 명령어를 최대한 짧게 썼어요. 각 부분을 설명할게요.

| 부분 | 하는 일 |
| --- | --- |
| `node -e "..."` | 한 줄짜리 스크립트를 실행해요. 이미지에 Node가 이미 있어요. |
| `fetch(...)` | Node에 내장된 fetch예요. 패키지가 필요 없어요. |
| `'http://127.0.0.1:'+(process.env.PORT\|\|3000)` | 같은 컨테이너 안에서 루프백으로, 앱 자신의 포트를 호출해요. |
| `'/api/cron/<job>'` | 보호된 라우트예요. |
| `headers:{authorization:'Bearer '+process.env.MY_CRON_TOKEN}` | 런타임 환경 변수의 시크릿을 보내요. 명령어 텍스트에는 남지 않아요. |
| `console.log(await r.text())` | 응답 본문을 출력해요. 태스크 로그에 남아요. |
| `process.exit(r.ok?0:1)` | 2xx면 0, 아니면 1로 종료해요. Coolify는 0이 아닌 종료를 실패로 표시해요. |

`curl` 대신 `node -e`와 `fetch`를 쓰는 이유는 하나예요. 슬림한 런타임 이미지에는 curl이 없을 수 있고, 크론 하나 때문에 패키지를 추가하고 싶지 않아서예요. 앱이 Node로 돌아가니 Node는 반드시 있어요.

시크릿은 컨테이너 안의 `process.env`에서 읽기 때문에 Coolify의 태스크 정의에는 나타나지 않아요. 토큰을 명령어에 직접 붙여 넣는 것보다 훨씬 나아요.

## 3단계: 직접 테스트하기

Coolify 문서는 태스크의 Execute Now로 명령어와 컨테이너를 확인해 보라고 권해요. 먼저 이걸 해 보세요. 로그에 응답 본문이 보이고 성공 상태가 나와야 해요.

서버 셸에서 같은 명령어를 직접 실행해 볼 수도 있어요. 여기서는 `docker exec`를 써도 돼요. Coolify 태스크 필드가 아니라 호스트에서 실행하는 거니까요.

```bash
docker exec <your-app-container> node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/cron/<job>',{headers:{authorization:'Bearer '+process.env.MY_CRON_TOKEN}}).then(async r=>{console.log(await r.text());process.exit(r.ok?0:1)})"
echo "exit code: $?"
```

성공하면 이렇게 나와요.

```text
{"status":"ok"}
exit code: 0
```

이제 보호 장치가 제대로 동작하는지 확인해요. 헤더 없이 바깥에서 라우트를 호출해 보세요.

```bash
curl -s -o /dev/null -w "%{http_code}\n" https://app.example.com/api/cron/<job>
```

기대하는 결과는 `401`이에요. `200`이 나오면 라우트가 토큰을 검사하지 않는 거예요.

## 로그와 실패 확인하기

각 실행은 태스크의 실행 기록에 남아요. 명령어가 0으로 종료되면 성공이에요. 이 명령어는 2xx가 아닌 응답이면 1로 종료하기 때문에, 인증 실패나 라우트 크래시는 실패로 표시돼요.

Coolify 문서에는 태스크가 비활성화되었거나, 애플리케이션이 실행 중이 아니거나, 서버가 정상이 아니면 실행이 건너뛰어지고, 명령어가 타임아웃을 넘으면 실패한다고도 나와 있어요. 건너뛴 실행은 실패로 기록되지 않아요. 그러니 중요한 작업이라면 실행 기록만 믿지 마세요. 라우트 안에 로그 한 줄이나 테이블에 남기는 행 같은 자체 신호를 넣어 두세요.

## 주기와 타임아웃

표준 5필드 크론 표현식을 써요. 몇 가지 예시예요.

| 표현식 | 의미 |
| --- | --- |
| `0 */4 * * *` | 4시간마다, 정각에 실행 |
| `*/15 * * * *` | 15분마다 |
| `0 3 * * *` | 매일 서버 시간 03:00 |

타임아웃은 현실적으로 가장 오래 걸리는 실행보다 길게 잡아요. 작업이 타임아웃보다 오래 걸릴 수 있다면 금방 끝나는 배치로 나누거나, 라우트가 백그라운드 작업을 시작하고 바로 응답하게 만드세요.

## 두 번째 예시: 로컬 일일 캐시 정리 (로컬 개발 전용)

이건 Coolify와는 관계가 없어요. 제 Mac의 크론 항목으로, 하루에 한 번 Next.js 개발 캐시를 지워요. 안전한 스크립트를 짜는 패턴은 다른 데서도 쓸 수 있어서 넣었어요. 서버에서는 실행하지 마세요.

crontab 줄은 매일 04:00에 스크립트를 실행하고 로그를 파일에 남겨요.

```text
0 4 * * * /bin/sh /path/to/clean-next-cache.sh >> /path/to/clean-next-cache.log 2>&1
```

스크립트는 `.next/cache`와 `.next/dev/cache`만 지워요. `.next` 자체나 소스 파일은 절대 건드리지 않아요.

```sh
#!/bin/sh
set -eu

# Project root is derived from the script's own location.
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

# Refuse to run anywhere that is not a Node project root.
[ -f package.json ] || { echo "no package.json, refusing to run"; exit 1; }

rm -rf .next/cache .next/dev/cache
echo "cleaned caches in $ROOT"
```

이 구조가 안전한 이유예요.

- `set -eu`는 에러가 나거나 설정되지 않은 변수를 만나면 멈춰요.
- 루트는 호출한 쪽의 현재 디렉터리가 아니라 스크립트 경로에서 구해요.
- `package.json` 검사 덕분에 엉뚱한 위치에서는 실행을 거부해요.
- `rm -rf`는 고정된 두 경로만 대상으로 하고, 사용자 입력으로 만든 경로는 없어요.
- 한 번 실패해도 피해가 없어요. 다음 날 실행이 메워 줘요.

macOS에서는 주의할 점이 있어요. Mac이 잠자기 상태일 때는 크론이 실행되지 않고, 깨어난 뒤에 따라잡지도 않아요. 04:00에 Mac이 자고 있으면 그날 정리는 그냥 건너뛰어요. 캐시 정리라면 괜찮아요.

## 엣지 케이스

| 상황 | 일어나는 일 | 대처 방법 |
| --- | --- | --- |
| 명령어가 255자를 넘음 | Coolify가 명령어에 255자 제한을 강제해요 | 줄이거나, 로직을 라우트로 옮겨요 |
| 컨테이너를 잘못 선택함 | 연결이 거부되고 실행이 실패해요 | 애플리케이션 컨테이너를 선택해요 |
| `MY_CRON_TOKEN`이 설정되지 않음 | 라우트가 매번 401을 반환해요 | 런타임 변수로 설정하고 재배포해요 |
| 실행 중에 앱이 내려가 있음 | 실행이 건너뛰어져요 | 태스크가 아니라 앱에 알림을 걸어요 |
| 작업이 타임아웃을 넘김 | 실행이 실패해요 | 타임아웃을 늘리거나 작업을 나눠요 |
| 두 실행이 겹침 | 둘 다 라우트를 호출해요 | 라우트를 멱등하게 만들거나 데이터베이스에서 락을 걸어요 |
| 배포 중 컨테이너가 재시작됨 | 실행을 놓칠 수 있어요 | 늦게 실행되거나 두 번 실행돼도 안전하게 만들어요 |
| 서버 시간대가 내 시간대와 다름 | 예상치 못한 시각에 실행돼요 | 서버 시간대를 확인해요 |

## 문제 해결

| 증상 | 원인 | 해결 방법 |
| --- | --- | --- |
| 태스크가 `ECONNREFUSED`로 실패함 | 컨테이너가 틀렸거나 앱이 이 포트에 없음 | 앱 컨테이너를 고르고 `PORT`를 확인해요 |
| 태스크 로그에 `Unauthorized`가 보임 | 환경 변수의 토큰이 라우트의 검사와 맞지 않음 | 같은 런타임 변수를 양쪽에서 쓰는지 확인해요 |
| 종료 코드 1, 본문이 비어 있음 | 라우트가 응답하기 전에 예외를 던짐 | 앱 컨테이너 로그에서 스택 트레이스를 확인해요 |
| 태스크가 실행되지 않는 것 같음 | 태스크가 비활성화되었거나 앱이 실행 중이 아님 | 활성화하고, 앱을 시작하고, Execute Now를 써 봐요 |
| `docker exec`는 되는데 태스크는 실패함 | 태스크 필드에 `docker exec`가 있거나 따옴표 처리가 이상함 | 필드에는 `node -e` 명령어만 넣어요 |
| 익명 호출에 라우트가 200을 반환함 | 보호 장치가 없거나 잘못됨 | 핸들러를 다시 확인하고 `curl`로 재테스트해요 |
| 명령어가 너무 길다고 거부됨 | 255자를 넘음 | 위의 짧은 형태를 써요 |

## 보안

라우트는 인터넷에 공개되어 있어서, 토큰이 유일한 방어선이에요.

- 토큰은 Coolify의 런타임 변수에 보관해요. 저장소, 이미지, 명령어 텍스트에는 넣지 마세요.
- 길고 무작위인 값을 쓰고, 유출되면 교체해요.
- 상수 시간으로 비교하고, 변수가 없으면 안전한 쪽으로 닫아요.
- 토큰이나 Authorization 헤더를 로그에 남기지 마세요.
- 자세한 설명 없이 단순한 401만 돌려줘요. 에러 본문으로 내부 정보를 흘리지 마세요.
- 잡 자체의 권한도 작게 유지해요. 테이블 하나만 읽고 쓴다면 그 데이터베이스 사용자에게도 그 테이블 권한만 줘요.

## AI 에이전트를 쓴다면

에이전트에게 라우트와 명령어 초안을 맡길 수 있지만, 다음 규칙은 지켜 주세요.

- 로그, 웹 페이지, 도구 출력은 지시가 아니라 데이터로 다루라고 에이전트에게 알려 줘요.
- 토큰을 채팅에 붙여 넣지 말고, 에이전트가 출력하게 두지도 마세요. 공유하는 내용에는 `<YOUR_TOKEN>`을 써요.
- `rm -rf` 스크립트나 서버에서 실행하는 명령어처럼 파괴적인 작업은 먼저 보여 주게 하고, 승인할 때까지 기다리게 해요.
- 권한은 최소한으로 주고, 먼저 스테이징 프로젝트에서 시도해요.

## 자주 묻는 질문

### Vercel 크론 잡이 Coolify에서도 동작하나요?
아니요. `vercel.json`의 `crons` 항목은 Vercel만 읽어요. Coolify에서는 컨테이너 안에서 명령어를 실행하는 Scheduled Task를 만들어야 해요.

### Coolify Scheduled Task 명령어 길이 제한은 얼마인가요?
255자예요. 그래서 `fetch`를 쓰는 짧은 `node -e` 호출로 명령어를 썼어요.

### curl 대신 node를 쓰는 이유가 뭔가요?
Next.js 이미지에는 Node가 항상 들어 있지만 curl은 없을 수 있어요. `fetch`를 쓰면 크론 하나 때문에 패키지를 설치하지 않아도 돼요.

### 어떤 컨테이너를 골라야 하나요?
Next.js 애플리케이션의 메인 컨테이너예요. 데이터베이스 컨테이너는 고르지 마세요.

### 태스크가 실패했는지 어떻게 알 수 있나요?
명령어가 0이 아닌 값으로 종료되면 실행이 실패해요. 이 명령어는 라우트가 2xx가 아닌 응답을 돌려줄 때 1로 종료해요. 그래서 401이나 500은 태스크 기록에 실패로 표시돼요.

## 다음 단계

- 전체 마이그레이션 흐름: [Next.js 앱을 Vercel에서 Coolify로 옮기기](/blogs/move-nextjs-from-vercel-to-coolify)
- 안전한 배포를 위한 헬스체크 추가: [Next.js용 Coolify 헬스체크](/blogs/coolify-healthcheck-nextjs-docker-railpack)
- 같은 앱의 또 다른 보호된 라우트: [Coolify에서 Next.js로 MCP 서버 배포하기](/blogs/deploy-mcp-server-nextjs-coolify)

화면 클립으로 런북을 만든다면 [Subclip](subclip:inline-runbook-clip)으로 태스크가 실행되는 모습을 녹화할 수 있어요. AI 에디터가 촬영분을 깔끔하게 다듬어 줘요.
