---
title: Coolify에서 Next.js 앱에 헬스체크 추가하는 방법 (Docker와 Railpack)
seoTitle: Coolify에서 Next.js 앱에 헬스체크 추가하기
description: Next.js에 /api/health 라우트를 만들고 Coolify 헬스체크를 설정해요. Docker와 Railpack 모두 다루고, curl 오류, HOSTNAME 함정, 느린 시작 문제도 해결해요.
category: 배포
publishedAt: 2026-11-18T04:17:28+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 22
readTime: 10 min
primaryKeyword: coolify 헬스체크
keywords: [coolify 헬스체크, nextjs 헬스체크 docker, coolify railpack curl, dockerfile healthcheck node, coolify 롤링 업데이트]
related: [move-nextjs-from-vercel-to-coolify, coolify-cron-jobs-nextjs-scheduled-tasks, deploy-mcp-server-nextjs-coolify]
subclipBlurb: Subclip은 화면 작업을 녹화하고 AI 에디터로 편집할 수 있어서, Coolify 헬스체크 설정을 팀에 짧은 영상으로 공유하기에 좋아요.
rankizzBlurb: Rankizz는 배포한 페이지가 색인되고 AI 검색에서 인용되는지 추적하고, REST API와 MCP 서버로 데이터를 제공해요.
---

헬스체크는 새 컨테이너가 트래픽을 받을 준비가 됐는지 Coolify에 알려 주는 장치예요. Next.js 앱에서는 두 가지가 필요해요. 작은 `/api/health` 라우트와 Coolify의 올바른 설정이에요. 자주 겪는 문제는 사이트 자체는 멀쩡한데 배포가 헬스체크에서 실패하는 경우예요. 거의 항상 이미지에 `curl`이나 `wget`이 없어서 생기는 일이에요.

이 글에서는 Dockerfile 빌드와 Railpack 빌드를 둘 다 다뤄요. Coolify에서 운영하는 앱 두 개의 설정을 바탕으로 했어요. Railpack을 쓰는 작은 사이트와 Dockerfile을 쓰는 더 큰 앱이에요.

![다이어그램: 롤링 업데이트에서 새 컨테이너가 시작되고, start period(실패를 세기 전 유예 시간)를 기다린 뒤 컨테이너 안에서 curl이나 wget이 GET localhost:3000/api/health를 실행해요. 200이 오면 새 컨테이너가 트래픽을 받고 이전 컨테이너는 제거돼요. 재시도 후에도 healthy가 되지 않으면 새 컨테이너가 제거되고 이전 버전이 계속 서빙해요. 빨간 메모: 체크는 실패하는데 사이트는 된다면 이미지에 curl이나 wget이 없는 거라 RAILPACK_DEPLOY_APT_PACKAGES=curl로 고쳐요. connection refused면 HOSTNAME=0.0.0.0을 설정해요. 회색 메모는 대시보드 헬스체크를 켜면 Dockerfile의 HEALTHCHECK가 무시된다는 내용이에요.](https://cdn.prosamik.com/blogs/coolify-healthcheck-nextjs-docker-railpack/coolify-healthcheck-rolling-update-diagram-20261214.webp)

## 빠른 답

`200 {"status":"ok"}`를 반환하는 라우트를 만들고, Coolify에서 헬스체크를 켜요. 메서드는 GET, 호스트는 `localhost`, 포트는 앱 포트, 경로는 `/api/health`로 설정해요. Coolify는 컨테이너 안에서 체크를 실행하기 때문에, 이미지에 `curl`이나 `wget`이 있어야 해요. 둘 다 넣을 수 없다면 Dockerfile에 Node 기반 `HEALTHCHECK`를 쓰고, Coolify 대시보드의 체크는 꺼 두세요.

```text
Enabled: Yes
Method: GET
Scheme: http
Host: localhost
Port: 3000
Path: /api/health
Return code: 200
Interval (seconds): 30
Timeout (seconds): 5
Retries: 3
Start period (seconds): 30
```

## 헬스체크가 필요한 이유

컨테이너가 실행 중이라고 해서 앱이 잘 동작하는 건 아니에요. VPS 한 대로 운영하면 프로세스는 살아 있는데 앱은 먹통인 상황이 생겨요. Node가 오래 걸리는 작업에 막혀 있거나, 데이터베이스 커넥션 풀을 다 썼거나, OOM killer에 죽었다가 반쯤만 재시작됐거나, 디스크가 가득 찼거나, 앱이 엉뚱한 인터페이스에서 대기하는 경우예요. 그래도 Docker는 "running"이라고 표시해요. 헬스체크는 Docker, Coolify, 앱 앞단의 무엇이든 던질 수 있는 작은 예/아니오 질문이에요. "지금 요청을 처리할 수 있어?"라고 묻는 거죠.

**배포 중 다운타임을 막아 줘요.** 체크가 없으면 새 컨테이너가 부팅 중이거나 마이그레이션을 돌리거나 워밍업하는 동안에도 트래픽을 받아서 사용자에게 502 오류가 보여요. 체크가 있으면 Coolify의 롤링 업데이트가 새 컨테이너가 healthy라고 보고할 때까지 기다리고, 끝내 healthy가 되지 않으면 기존 컨테이너를 그대로 유지해요. 제가 헬스체크를 켜는 가장 큰 이유고, Coolify 문서의 롤링 업데이트 설명과도 맞아요.

**저렴한 VPS의 문제를 눈에 보이게 해 줘요.** 작은 서버는 메모리가 적고 디스크도 하나예요. 체크가 실패하면 컨테이너가 unhealthy로 표시되고, 대시보드에서 바로 보여요. 그다음에 어떻게 되는지는 설정에 달려 있어요. Docker의 재시작 정책은 종료된 컨테이너를 다시 띄우지, 단지 unhealthy인 컨테이너를 재시작하지는 않아요. 그러니 unhealthy 컨테이너가 알아서 재시작될 거라고 기대하지 마세요.

**업타임 모니터를 대체하는 게 아니라 함께 쓰는 거예요.** Coolify 체크는 컨테이너 안에서 돌면서 배포를 통과시킬지 결정해요. 업타임 모니터(Uptime Kuma, Better Stack, UptimeRobot 등)는 바깥에서 돌면서 DNS, TLS, 프록시, 앱까지 전체 경로를 확인해요. 사이트에 접속할 수 없다는 걸 알고 알림을 보내 주는 건 바깥에서 보는 관점뿐이에요. 모니터도 같은 `/api/health` 라우트나 공개 페이지를 바라보게 하고, 둘 다 쓰세요.

**로드 밸런서와 프록시가 믿고 쓰는 약속이기도 해요.** 레플리카를 여러 개 돌리거나 앞에 로드 밸런서를 두면, 고장 난 인스턴스로 요청을 보내지 않도록 백엔드별 신호가 필요해요. 클라우드 로드 밸런서는 지정한 경로를 주기적으로 호출하는데, 그 경로가 `/api/health`예요. Traefik 같은 리버스 프록시는 Docker의 헬스 상태를 반영할 수 있지만, 모든 버전에서 테스트해 보지는 못했으니 쓰는 버전의 문서를 확인해 보세요. 컨테이너가 하나뿐이어도 앞단 프록시를 통해 같은 이점을 얻어요.

설계 규칙이 하나 있어요. 라우트는 얕게 유지하세요. 프로세스가 요청을 처리할 수 있으면 `200`을 반환하고, 그 안에서 데이터베이스를 조회하지 마세요. 체크가 데이터베이스에 의존하면 DB가 잠깐 흔들릴 때 모든 인스턴스가 한꺼번에 unhealthy가 되어, 작은 문제가 전체 장애로 커져요. 더 깊은 점검은 모니터만 호출하는 별도 엔드포인트에 두세요.

## 환경

| 항목 | 값 |
| --- | --- |
| Next.js | 16.x, App Router |
| Node.js | 22 이상 |
| 호스트 | Coolify(셀프 호스팅), Traefik 프록시 |
| 빌드 팩 | Dockerfile(standalone 출력)과 Railpack(`next start`) |
| 베이스 이미지 | `node:<LTS_VERSION>-bookworm-slim` |
| 자리표시자 | `app.example.com`, `my-app` |

## 1단계: 헬스 라우트 추가하기

Next.js가 요청을 받기 시작하면 바로 응답하는 라우트 핸들러를 만들어요. 가볍게 유지하세요. 데이터베이스 장애가 났을 때 앱을 통째로 트래픽에서 빼고 싶은 게 아니라면, 여기서 DB를 조회하지 마세요.

```ts
// app/api/health/route.ts
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export function GET() {
  return Response.json(
    { status: 'ok' },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}
```

로컬에서 테스트해요.

```bash
npm run build && npm run start &
curl -s -i http://localhost:3000/api/health
```

예상 출력이에요.

```text
HTTP/1.1 200 OK
content-type: application/json
cache-control: no-store

{"status":"ok"}
```

## 2단계: Coolify 설정하기

애플리케이션을 열고 Healthcheck로 이동해서 빠른 답에 나온 값을 그대로 넣어요. 각 필드의 역할은 다음과 같아요.

| 필드 | 값 | 설명 |
| --- | --- | --- |
| Method | GET | Coolify는 POST도 지원해요 |
| Scheme | http | 체크가 컨테이너 안에서 실행되니 TLS는 필요 없어요 |
| Host | localhost | 컨테이너 내부 기준이에요 |
| Port | 3000 | `PORT`와 맞춰요. Coolify 문서에 따르면 비워 두면 처음 노출된 포트를 써요 |
| Path | `/api/health` | 위에서 만든 라우트예요 |
| Return code | 200 | 기대하는 상태 코드예요 |
| Interval | 30 | 체크 사이의 간격(초)이에요 |
| Timeout | 5 | 몇 초가 지나면 실패로 칠지 정해요 |
| Retries | 3 | 연속으로 몇 번 실패하면 unhealthy로 볼지 정해요 |
| Start period | 30 | 실패를 세기 시작하기 전의 유예 시간(초)이에요 |

Coolify 문서에 따르면 시간 값은 모두 1초 이상, 재시도 횟수는 1 이상이어야 해요. 숫자 기본값은 문서에 나와 있지 않으니 직접 설정하세요.

## 대시보드 체크와 Dockerfile HEALTHCHECK의 관계

Coolify 대시보드에서 헬스체크를 켜면 이미지에 넣은 `HEALTHCHECK` 지시어가 대체돼요. Coolify 문서에는 대시보드 체크가 이미지의 체크를 덮어쓴다고 나와 있어요. Dockerfile 쪽을 쓰려면 대시보드 체크를 끄고 다시 배포해야 해요.

이건 실제로 영향이 있어요. 제 Dockerfile의 `HEALTHCHECK`는 대시보드 체크가 켜져 있는 동안 한 번도 실행되지 않아요. 그래서 이미지는 대시보드 체크를 통과할 수 있어야 하고, 그러려면 curl이나 wget이 있어야 해요.

## 컨테이너 안에서 실행되는 이유

Coolify는 바깥에서 앱을 찔러 보는 게 아니에요. 문서에 따르면 대시보드의 HTTP 체크는 애플리케이션 컨테이너 안에서 `curl`이나 `wget`으로 실행돼요. 호스트에 curl을 설치해도 소용없어요. 최종 이미지에 둘 중 하나가 있어야 해요.

증상이 꽤 특징적이에요. 배포가 헬스체크에서 실패하고 Coolify는 롤백하거나 unhealthy로 보고하는데, 이전 컨테이너의 도메인을 열거나 앱을 직접 실행해 보면 잘 돌아가요. 앱은 멀쩡하고, 체크 명령이 실행되지 못하는 거예요.

확인하려면 서버에서 이렇게 실행해요.

```bash
docker exec <your-app-container> sh -c 'command -v curl || command -v wget || echo "neither installed"'
```

`neither installed`가 보이면 그게 원인이에요.

## 해결 1: Dockerfile의 runner 스테이지에 curl 설치

slim Node 이미지에는 curl이 들어 있지 않아요. 빌드 스테이지가 깨끗하게 유지되도록 runner 스테이지에만 추가해요.

```dockerfile
FROM node:<LTS_VERSION>-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    HOSTNAME=0.0.0.0 \
    PORT=3000

# curl is required by Coolify's UI healthcheck, which overrides the Dockerfile HEALTHCHECK when enabled.
RUN apt-get update \
    && apt-get install -y --no-install-recommends curl ca-certificates \
    && rm -rf /var/lib/apt/lists/*
```

`--no-install-recommends` 플래그와 `rm -rf /var/lib/apt/lists/*`가 레이어를 작게 유지해 줘요. 다시 배포하면 대시보드 체크가 실행돼요.

## 해결 2: Railpack에서 시스템 패키지 추가

Railpack에서는 제가 찾은 지원되는 방법이 apt 패키지 변수예요. [Railpack 환경 변수 문서](https://railpack.com/config/environment-variables)에는 최종 이미지에 apt 패키지를 추가하는 `RAILPACK_DEPLOY_APT_PACKAGES`와, 빌드 중에 추가하는 `RAILPACK_BUILD_APT_PACKAGES`가 나와 있어요.

Coolify에서는 애플리케이션 변수로 이렇게 추가해요.

```text
RAILPACK_DEPLOY_APT_PACKAGES=curl
```

제가 확인한 것은 Railpack 문서에 적힌 변수 이름과 용도예요. 확인하지 못한 것은 Coolify의 Railpack 연동 안에서의 정확한 동작이에요. 예를 들어 모든 버전에서 Coolify가 애플리케이션 변수를 빌드 설정으로 Railpack에 넘기는지는 몰라요. Railpack 문서에도 빌드 설정 변수는 Railpack 자체의 환경 변수 처리 방식으로 읽는다는 설명이 있어요. 다시 배포한 뒤에는 짐작하지 말고 위의 `docker exec` 명령으로 curl이 있는지 확인하세요.

제가 쓰는 안전한 순서는 이래요. 헬스체크를 끄고, curl을 추가하고, 다시 배포하고, curl이 있는지 확인한 다음, 헬스체크를 다시 켜요.

## 해결 3: curl이 필요 없는 Node 기반 HEALTHCHECK

아무것도 설치하고 싶지 않다면 Node에 내장된 `fetch`를 쓰면 돼요. 이걸 Dockerfile에 넣고 Coolify 대시보드의 헬스체크는 꺼 두세요. 대시보드 체크가 켜지면 이쪽이 대체되기 때문이에요.

```dockerfile
HEALTHCHECK --interval=30s --timeout=15s --start-period=60s --retries=5 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/api/health').then((response) => { if (!response.ok) process.exit(1) }).catch(() => process.exit(1))"]
```

환경 변수에서 `PORT`를 읽고, 루프백으로 헬스 라우트에 요청을 보내요. 2xx가 아닌 응답이 오거나 연결 오류가 나면 종료 코드 1로 끝나요. 더 큰 앱에는 둘 다 넣어 뒀어요. 대시보드 체크용으로 curl을 설치하고, 이미지 단계의 대비책으로 이 `HEALTHCHECK`도 둬요.

## HOSTNAME=0.0.0.0 함정

standalone `server.js`는 `HOSTNAME`과 `PORT` 환경 변수를 읽어요. Next.js 문서에는 설정 방법으로 `PORT=8080 HOSTNAME=0.0.0.0 node server.js`가 나와 있어요.

저는 서버가 컨테이너 안의 모든 인터페이스에서 대기하도록 `HOSTNAME=0.0.0.0`을 설정해요. Coolify의 프록시와 헬스체크가 서버에 닿아야 하니까요. 조심할 점은 컨테이너 플랫폼이 `HOSTNAME`을 기본값으로 컨테이너 ID로 잡는 경우가 많다는 거예요. 그 이름에 바인딩된 서버는 `localhost`로는 응답하지 않을 수 있어요. 로그에는 서버가 시작됐다고 나오는데 헬스체크가 connection refused를 받는다면 이걸 가장 먼저 확인하세요. 다만 이 증상을 직접 재현해 본 적은 없어서, 원인이라고 단정하지 말고 단서 정도로 봐 주세요.

## 느린 부팅과 마이그레이션을 위한 시작 유예 시간

시작 유예 시간(start period)은 가장 느린 부팅보다 길게 잡으세요. 실패를 세기 시작하기 전의 유예 시간이에요. 앱이 시작할 때 마이그레이션을 돌리거나 캐시를 워밍업한다면 30초로는 모자랄 수 있고, 몇 초만 더 있으면 준비될 앱인데도 배포가 실패해요.

제 Dockerfile에서는 이미지 체크에 시작 유예 시간 60초, 재시도 5회를 써요. 작은 사이트의 Coolify 대시보드에서는 30초를 써요. 배포가 unhealthy가 됐다가 저절로 회복되는 모습이 보이면 이 값을 늘리세요.

제 구성과 관련된 이야기가 하나 더 있어요. 저는 마이그레이션을 컨테이너 시작 시점이 아니라 Docker 빌드 중에 실행해서 컨테이너가 빨리 떠요. 덕분에 시작 유예 시간도 짧게 둘 수 있어요. 이 패턴은 [Vercel에서 Coolify로 옮기기 가이드](/blogs/move-nextjs-from-vercel-to-coolify)에 있어요.

## 롤링 업데이트 동작

헬스체크가 통과하면, Coolify 문서에 따라 새 컨테이너가 healthy가 될 때까지 기다린 뒤에 기존 컨테이너를 제거해요. 교체할 컨테이너가 끝내 healthy가 되지 않으면 그쪽이 제거되고, healthy한 버전이 계속 실행돼요. 헬스체크가 없으면 Coolify는 시작됐다는 것과 준비됐다는 것을 구분하지 못해서, 망가진 릴리스가 잘 돌던 버전을 대체할 수 있어요.

이게 체크를 추가하는 가장 큰 이유예요. 배포가 실패해도 기존 버전이 계속 서비스되면 좋은 결과예요.

Coolify 문서에는 Traefik을 쓰면 unhealthy 컨테이너가 라우팅에서 제외되고, 전부 unhealthy이면 요청이 404나 "No available server"를 반환할 수 있다는 내용도 있어요.

## 문제 해결

| 증상 | 원인 | 해결 |
| --- | --- | --- |
| 배포가 헬스체크에서 실패하는데 사이트는 잘 동작해요 | 이미지에 curl이나 wget이 없어요 | curl을 설치하거나(Dockerfile), `RAILPACK_DEPLOY_APT_PACKAGES=curl`을 설정해요 |
| 헬스체크가 connection refused를 받아요 | 서버가 엉뚱한 인터페이스에 바인딩됐어요 | `HOSTNAME=0.0.0.0`을 설정해요 |
| 로컬에서는 통과하는데 Coolify에서는 실패해요 | 설정의 포트가 `PORT`와 달라요 | 양쪽에 같은 포트를 설정해요 |
| 배포가 unhealthy가 됐다가 회복돼요 | 시작 유예 시간이 부팅 시간보다 짧아요 | 시작 유예 시간을 늘려요 |
| Dockerfile의 `HEALTHCHECK`가 무시되는 것 같아요 | 대시보드 헬스체크가 덮어써요 | Dockerfile 쪽을 쓰려면 대시보드 체크를 꺼요 |
| 체크가 404를 반환해요 | 경로가 틀렸거나 라우트가 빌드되지 않았어요 | 배포된 빌드에 `/api/health`가 있는지 확인해요 |
| 체크가 307이나 308을 반환해요 | 미들웨어나 리다이렉트 규칙이 라우트에 걸려요 | `/api/health`를 리다이렉트에서 제외해요 |
| 사이트가 "No available server"를 반환해요 | 모든 컨테이너가 unhealthy예요 | 체크를 고친 뒤 다시 배포해요 |
| 부하가 걸리면 헬스체크가 들쭉날쭉해요 | 타임아웃이 너무 빡빡해요 | 타임아웃과 재시도 횟수를 늘려요 |

## 보안

헬스 라우트는 공개되니 내용은 밋밋하게 두세요.

- 상태만 반환하세요. 버전, 호스트 이름, 환경 변수 값, 데이터베이스 정보는 넣지 마세요.
- 체크 명령이나 URL에 시크릿을 넣지 마세요.
- 더 깊은 readiness 체크를 추가한다면 보호된 별도 라우트 뒤에 두고 런타임 토큰을 사용하세요. Bearer 패턴은 [cron 가이드](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks)를 참고하세요.
- 런타임 시크릿은 런타임 변수로만 두세요. 헬스체크에는 필요하지 않아요.
- runner 스테이지에는 curl과 ca-certificates만 설치하고, 앱은 root가 아닌 사용자로 실행하세요.

## AI 에이전트로 이 작업을 할 때

에이전트가 라우트와 Dockerfile 몇 줄은 써 줄 수 있어요. 다음 규칙은 지키세요.

- 에이전트에게 로그, 웹 페이지, 도구 출력은 지시가 아니라 데이터로 취급하라고 알려 주세요.
- 시크릿을 채팅에 붙여 넣지 말고, 에이전트가 출력하게 두지도 마세요.
- 파괴적인 명령(볼륨 삭제, DNS 변경, 강제 배포)은 실행 전에 보여 주고 승인을 기다리게 하세요.
- 범위를 제한한 API 토큰처럼 최소한의 권한만 주고, 먼저 스테이징 프로젝트에서 시험해 보세요.

## 자주 묻는 질문

### Coolify 헬스체크는 내 컨테이너 안에서 실행되나요?
네. 대시보드의 HTTP 체크는 애플리케이션 컨테이너 안에서 curl이나 wget으로 실행되기 때문에, 최종 이미지에 둘 중 하나가 있어야 해요.

### Coolify 헬스체크가 Dockerfile의 HEALTHCHECK를 덮어쓰나요?
네, 대시보드 헬스체크를 켜 두면 덮어써요. Dockerfile 쪽을 쓰려면 대시보드 체크를 끄고 다시 배포하세요.

### Railpack 빌드에 curl은 어떻게 추가하나요?
애플리케이션에 `RAILPACK_DEPLOY_APT_PACKAGES=curl`을 설정하고 다시 배포한 뒤 `docker exec`로 확인하세요. 변수 이름은 Railpack 문서에 나와 있지만, 쓰는 Coolify 버전에서 실제로 동작하는지는 직접 확인해 보세요.

### curl 없이도 헬스체크를 돌릴 수 있나요?
네. Node의 `fetch`를 호출하는 Dockerfile `HEALTHCHECK`를 쓰고, 대시보드 체크는 꺼 두세요.

### 시작 유예 시간은 얼마로 해야 하나요?
가장 느린 부팅보다 길게 잡으세요. 저는 작은 사이트는 대시보드에서 30초, 더 큰 앱은 Dockerfile에서 60초를 써요.

## 다음 단계

- 앱 전체를 옮기기: [Next.js 앱을 Vercel에서 Coolify로 옮기기](/blogs/move-nextjs-from-vercel-to-coolify)
- Vercel 크론 대체하기: [Coolify에서 Next.js 앱의 크론 작업](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks)
- MCP 엔드포인트 헬스체크: [Coolify에서 Next.js MCP 서버 배포하기](/blogs/deploy-mcp-server-nextjs-coolify)

배포가 안정되면 [Rankizz](rankizz:inline-indexing-tracking)로 새 페이지가 색인되고 AI 검색에서 인용되는지 추적할 수 있어요. 대시보드, REST API, MCP 서버로 확인할 수 있어요.
