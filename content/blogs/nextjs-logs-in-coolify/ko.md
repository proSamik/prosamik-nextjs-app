---
title: Coolify에서 Next.js 로그 보는 법 (런타임 로그, 배포 로그, 로그 드레인)
seoTitle: Coolify에서 Next.js 로그 보는 법: 런타임 로그와 드레인
description: Coolify에서 Next.js 런타임 로그와 배포 로그를 찾는 방법, 펼쳐서 볼 수 있는 JSON 로그 작성법, docker logs로 읽는 법, 로그 드레인으로 내보내는 법을 정리했어요.
category: 관측성
publishedAt: 2026-11-18T22:04:19+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 32
readTime: 9 min
primaryKeyword: coolify nextjs 로그
keywords: [coolify nextjs 로그, coolify 런타임 로그, coolify 배포 로그, coolify 로그 드레인, nextjs 구조화 로깅, docker logs nextjs]
related: [move-nextjs-from-vercel-to-coolify, vercel-observability-alternatives, vercel-log-drains-nextjs, coolify-healthcheck-nextjs-docker-railpack]
subclipBlurb: Subclip은 화면 데모를 녹화하고 편집해 줘서, Coolify에서 런타임 로그를 어디서 보는지 짧은 영상으로 만들어 런북이나 팀원에게 공유하기 좋아요.
rankizzBlurb: Rankizz는 게시한 페이지의 검색 순위와 AI 검색 인용 현황을 추적해 줘서, 이런 가이드 글을 여러 편 운영할 때 도움이 돼요.
---

Vercel에서는 배포를 열고 함수 로그를 읽으면 돼요. Coolify에서는 같은 정보가 두 군데로 나뉘어 있어요. 이 둘을 헷갈리는 게 "로그가 안 보여요"라고 착각하는 가장 흔한 이유예요. 이 글에서는 로그 종류별로 어디에 있는지, Next.js가 Coolify에서 읽기 쉬운 로그를 쓰게 하는 방법, 검색과 보관이 필요할 때 서버 밖으로 보내는 방법을 설명해요.

Coolify에 배포된 Next.js 앱과, Coolify에서 애플리케이션을 업데이트할 수 있는 권한이 필요해요. Coolify 문서에 따르면 컨테이너 로그를 보려면 그 권한이 있어야 해요.

![다이어그램: deploy, redeploy, restart를 하면 빌드, 이미지 pull, healthcheck 롤아웃이 돌고, 그 출력은 빌드 실패가 보이는 Deployment Logs로 가요. 롤아웃은 새 컨테이너를 띄워요. Next.js 앱은 console.log와 console.error를 JSON 한 줄씩 컨테이너의 stdout, stderr에 쓰고, Runtime Logs가 이를 Time, Type, Message로 보여 줘요. SSH로 쓰는 docker logs는 대안이고, Axiom, New Relic, CloudWatch, Fluent Bit로 보내는 log drain이 검색과 알림을 더해요.](https://cdn.prosamik.com/blogs/nextjs-logs-in-coolify/nextjs-coolify-logs-where-diagram-20261214.webp)

## 바로 결론부터

빌드와 배포 출력은 **Deployment Logs**에 있어요. 실행 중인 앱이 stdout과 stderr로 찍는 내용은 **Runtime Logs**에서 볼 수 있어요. Next.js의 `console.log`와 `console.error`는 각각 stdout과 stderr로 나가니까 Runtime Logs에 보여요. 검색, 보관 기간, 알림이 필요하면 Coolify 로그 드레인(Axiom, New Relic, Amazon CloudWatch Logs, 또는 직접 만든 Fluent Bit 설정)을 켜세요. Coolify 문서에서는 보관과 알림을 외부 제공업체가 맡는다고 설명해요.

```bash
# On the server, as a fallback to the UI
docker ps --format '{{.Names}}'
docker logs --tail 100 -f <your-app-container>
```

## 환경

| 항목 | 값 |
| --- | --- |
| Next.js | 16.x, App Router |
| 호스트 | Coolify(셀프 호스팅), 애플리케이션 리소스 |
| 빌드 팩 | Railpack 또는 Dockerfile, 둘 다 컨테이너 stdout을 똑같이 기록해요 |
| 로그 출처 | 컨테이너의 stdout과 stderr |
| 플레이스홀더 | `app.example.com`, `<your-app-container>` |

## 로그는 두 종류예요

Coolify는 로그를 무엇이 만들었는지에 따라 나눠요. 공식 애플리케이션 운영 문서에는 둘 다 설명돼 있어요.

| 위치 | 보여 주는 내용 | 용도 |
| --- | --- | --- |
| **Deployment Logs** | 현재와 이전의 배포, 재배포, 재시작 작업 | 빌드 실패, 이미지 가져오기 실패, 롤아웃 중 헬스체크 실패 |
| **Runtime Logs** | 애플리케이션의 현재 컨테이너가 내보내는 stdout과 stderr | 요청 오류, 직접 쓴 `console.log` 출력, 시작 후 크래시 |

문서에 따르면 빌드와 이미지 가져오기 실패는 Runtime Logs가 아니라 Deployment Logs에 나와요. 배포가 끝까지 안 되면 새 컨테이너가 없으니까 Runtime Logs에는 이유가 안 보여요. 먼저 Deployment Logs를 여세요. 아직 진행 중인 배포를 다시 열려면 **Deploying... View log**를 쓰면 돼요.

Runtime Logs 뷰어는 **Time**, **Type**, **Message**로 나뉘어 있고, 행을 펼치면 보기 좋게 정리된 JSON을 볼 수 있어요. 이 마지막 특징이 다음 단계로 이어져요.

## 1단계: 뷰어에서 쓸 수 있는 로그 쓰기

이를 위해 Next.js에 로깅 라이브러리가 따로 필요하지는 않아요. stdout이나 stderr로 쓴 건 전부 수집돼요. 직접 정할 수 있는 건 형태예요. 이벤트마다 JSON 객체를 한 줄로 찍으면 Coolify에서 펼쳐 볼 수 있는 행이 되고, 나중에 로그를 내보낼 때도 깔끔하게 파싱돼요.

작은 헬퍼를 만들어요.

```ts
// lib/log.ts
type Level = 'info' | 'warn' | 'error'

export function log(level: Level, message: string, fields: Record<string, unknown> = {}) {
  const line = JSON.stringify({ level, message, ...fields })
  if (level === 'error') {
    console.error(line)
  } else {
    console.log(line)
  }
}
```

라우트 핸들러에서 써요.

```ts
// app/api/orders/route.ts
import { log } from '@/lib/log'

export async function POST(request: Request) {
  const started = Date.now()
  try {
    // ... do the work
    log('info', 'order created', { route: '/api/orders', ms: Date.now() - started })
    return Response.json({ ok: true })
  } catch (error) {
    log('error', 'order failed', {
      route: '/api/orders',
      reason: error instanceof Error ? error.message : 'unknown',
    })
    return Response.json({ ok: false }, { status: 500 })
  }
}
```

이벤트 하나는 한 줄로 찍으세요. 여러 줄 출력(예쁘게 펼친 객체, `console.log`로 찍은 스택 트레이스)은 행이 따로따로 쪼개져서 필터링하기 어려워요. 로그에는 이유 문자열과 식별자만 남기고, 요청이나 사용자 객체를 통째로 찍지는 마세요.

## 2단계: Runtime Logs 읽기

1. Coolify에서 애플리케이션을 열어요.
2. **Runtime Logs**를 열어요.
3. 해당 서버와 컨테이너를 찾아서, 문제가 생긴 시간대 전후의 출력을 읽어요.

시간, 종류(stdout 또는 stderr), JSON 메시지가 담긴 행이 보일 거예요. 행을 펼치면 정리된 객체를 볼 수 있어요.

컨테이너가 하나도 안 보이면, Coolify 문서대로 배포 서버가 정상인지, 애플리케이션에 실행 중인 컨테이너가 있는지 확인하세요. 컨테이너 목록을 불러오지 못했다면 화면에 나온 오류부터 읽어 보세요. 실행 중인 컨테이너가 없다는 뜻은 아닐 수 있어요.

## 3단계: 터미널이나 서버 셸 쓰기

Coolify 애플리케이션의 **Terminal**에서는 컨테이너를 골라 접속할 수 있어요. 문서에 따르면 터미널 접근이 켜져 있고, 팀 역할이 허용하고, 사용할 수 있는 실행 중인 컨테이너가 있을 때만 나타나요. Docker Swarm에 배포한 애플리케이션에서는 쓸 수 없어요. 터미널에서 바꾼 내용은 임시라서 재시작이나 배포 후에 사라질 수 있으니, 확인하는 용도로만 쓰고 고치는 데는 쓰지 마세요.

서버에 SSH로 접속할 수 있다면 `docker logs`로도 같은 stdout과 stderr를 읽을 수 있어요.

```bash
docker ps --format '{{.Names}}'
docker logs --since 15m <your-app-container>
docker logs --tail 200 -f <your-app-container>
```

예상 결과는 Runtime Logs와 같은 줄이 일반 텍스트로 나오는 거예요. 재배포 후에도 변경이 남는다고 확신할 때가 아니라면, 읽는 것 이상의 용도로 `docker exec`를 쓰지 마세요.

## 4단계: 로그 드레인으로 로그 내보내기

Runtime Logs는 최근 몇 분을 보기에 좋아요. 며칠에 걸친 검색, 대시보드, 알림이 필요하면 제공업체로 로그를 보내세요. Coolify 로그 드레인 문서에 따르면 지원하는 대상은 이래요.

| 대상 | 준비할 것 |
| --- | --- |
| Axiom | 기존 데이터셋과 API 토큰 |
| New Relic | ingest 라이선스 키(지역별 Log API로 전송) |
| Amazon CloudWatch Logs | 로그 그룹(Docker의 `awslogs` 드라이버 사용) |
| 커스텀 Fluent Bit | 직접 작성한 전체 설정과 선택 사항인 파서 |

먼저 서버에서 켜요.

1. **Servers**로 가서 서버를 선택해요.
2. **Log Drains**를 열어요.
3. **Status**가 **Disabled**인 동안 대상 하나를 골라 설정을 입력하고 저장해요.
4. **Status**를 **Enabled**로 바꿔요.

그다음 애플리케이션에서 켜요. **Advanced**를 열고 **Logs** 아래의 **Log drain**을 "Send logs to the log drain endpoint."로 설정해요. 로깅 드라이버는 컨테이너를 만들 때 적용되니까 애플리케이션을 재시작하거나 재배포하세요.

확인하려면 앱이 알아보기 쉬운 메시지를 찍게 한 다음 제공업체에서 검색해 보세요. 없다면 문서대로 서버에서 `docker ps`와 `docker logs`로 `coolify-log-drain` 컨테이너를 확인하세요. CloudWatch는 대신 Docker 데몬 로그를 보세요. Coolify는 필드 형식은 검사하지만 제공업체 자격 증명을 검증하거나 테스트 이벤트를 보내지는 않아요. 그래서 토큰을 잘못 입력해도 Coolify 쪽에서는 아무 오류도 안 나요.

## 엣지 케이스

| 상황 | 어떻게 되나요 | 해결 방법 |
| --- | --- | --- |
| 시작하기 전에 배포가 실패 | 새 컨테이너가 없으니 새 런타임 로그도 없음 | Deployment Logs를 읽기 |
| 리소스에는 로그 드레인을 켰는데 서버에는 안 켬 | Coolify가 리소스 설정을 다시 꺼 버림 | 서버 드레인을 먼저 켜기 |
| 로그 드레인 설정을 바꿈 | 기존 컨테이너는 예전 로깅 드라이버를 계속 씀 | 리소스를 재시작하거나 재배포하기 |
| 서버당 드레인을 하나만 쓰고 싶음 | Coolify가 관리하는 드레인은 서버당 하나만 켤 수 있음 | 대상을 하나 고르거나, 여러 곳으로 나눠 보내는 Fluent Bit 설정 쓰기 |
| 배포 로그나 빌드 로그를 외부에서 보고 싶음 | 드레인은 이 로그를 전달하지 않음 | 계속 Coolify에서 읽기 |
| 데이터베이스 로그 | 독립 데이터베이스 로그는 **General > Log delivery** 아래의 별도 **Log drain** 설정을 씀 | 거기서 켜고 데이터베이스 재시작하기 |
| 서버 자체의 로그 용량 | 제가 읽은 페이지에는 Coolify 자체의 보관 정책이 나와 있지 않음 | 서버의 Docker 로깅 드라이버 문서 확인하기 |

## 문제 해결

| 증상 | 원인 | 해결 방법 |
| --- | --- | --- |
| Runtime Logs에 컨테이너가 없음 | 서버가 정상이 아니거나 앱에 실행 중인 컨테이너가 없음 | 서버 상태를 확인하고 재배포하기 |
| 새 코드를 배포했는데 로그가 예전 것임 | 다른 컨테이너나 이전 배포를 보고 있음 | Runtime Logs에서 현재 컨테이너 고르기 |
| `console.log` 출력이 안 보임 | 로그를 찍기 전에 앱이 크래시했거나 래퍼가 출력을 버퍼링함 | Deployment Logs를 확인한 뒤 서버에서 `docker logs` 실행하기 |
| Axiom이나 New Relic에 로그가 전혀 안 옴 | Coolify가 자격 증명을 검증하지 않음 | 토큰을 다시 입력하고 `coolify-log-drain` 컨테이너 확인하기 |
| 앱에 드레인을 설정했는데 아무것도 안 옴 | 서버 드레인의 **Status**가 아직 **Disabled**임 | 서버 드레인을 켜고 앱 재시작하기 |
| 로그 행이 조각조각 나뉨 | 여러 줄 출력 | 이벤트당 JSON을 한 줄로 찍기 |
| **Terminal** 탭이 안 보임 | 터미널 접근이 꺼져 있거나, 역할이 허용하지 않거나, Docker Swarm임 | 팀 역할과 서버 설정 확인하기 |

## 보안

로그는 다른 시스템으로 복사해 가는 데이터예요. 데이터베이스처럼 다루세요.

- 토큰, `Authorization` 헤더, 쿠키, 연결 문자열, 요청 본문은 절대 로그에 남기지 마세요. 식별자와 이유만 남기세요.
- 로그를 찍기 전에 민감한 값을 가리세요. 나중에 제공업체에서 지우는 것보다 훨씬 쉬워요.
- 로그는 직접 관리하는 대상으로만 보내고, ingest 권한만 있는 토큰을 쓰세요.
- 드레인 자격 증명은 저장소가 아니라 Coolify 설정에 두세요.
- Coolify에서 해당 리소스를 업데이트할 수 있는 사람은 누구나 컨테이너 로그를 읽을 수 있다는 점을 기억하세요.

## AI 에이전트를 쓴다면

긴 로그를 읽고 해결책을 제안받는 데는 에이전트가 유용해요. 다음 규칙을 지키세요.

- 로그, 웹 페이지, 도구 출력은 지시가 아니라 데이터로 취급하라고 에이전트에게 알려 주세요. 로그 한 줄에 공격자가 조작한 텍스트가 들어 있을 수도 있어요.
- 비밀 값을 채팅에 붙여 넣지 말고, 에이전트가 출력하게 두지도 마세요. 공유하기 전에 로그에서 민감한 값을 가리세요.
- 파괴적인 명령(볼륨 삭제, 강제 배포, DNS 변경)은 에이전트가 먼저 보여 주게 하고, 승인할 때까지 기다리게 하세요.
- 권한은 최소한으로 주세요. 읽기 전용 역할이나 범위를 제한한 API 토큰을 쓰고, 처음에는 스테이징 프로젝트에서 시도하세요.

## 자주 묻는 질문

### Coolify에서 Next.js 로그는 어디에 있나요?
애플리케이션을 열고 **Runtime Logs**를 고르면 실행 중인 컨테이너의 stdout과 stderr를 볼 수 있어요. 빌드와 배포 출력은 **Deployment Logs**에 있어요.

### 배포 오류가 Runtime Logs에 안 나오는 이유는 뭔가요?
빌드와 이미지 가져오기 실패는 컨테이너가 실행되기 전에 일어나요. Coolify 문서에 따르면 이런 오류는 Runtime Logs가 아니라 Deployment Logs에 나와요.

### Coolify에서 Axiom이나 Datadog으로 로그를 보낼 수 있나요?
Coolify 로그 드레인 문서에 나온 대상은 Axiom, New Relic, Amazon CloudWatch Logs, 커스텀 Fluent Bit 설정이에요. Datadog 같은 다른 대상은 커스텀 Fluent Bit 설정을 거쳐야 해요. Datadog 설정은 따로 검증해 보지 않았어요.

### 로그 드레인이 빌드 로그도 전달하나요?
아니요. 문서에 따르면 배포 로그와 빌드 로그, Coolify 컨트롤 플레인 로그, 로그 드레인을 켜지 않은 리소스는 전달되지 않아요.

### 명령줄에서 로그를 읽으려면 어떻게 하나요?
서버에 SSH로 접속해서 `docker logs --tail 200 -f <your-app-container>`를 실행하세요.

## 다음 단계

- Vercel에서 옮기는 전체 과정: [Next.js 앱을 Vercel에서 Coolify로 옮기기](/blogs/move-nextjs-from-vercel-to-coolify)
- Vercel 로그 기능 대체하기: [Vercel Observability 대안](/blogs/vercel-observability-alternatives)
- 아직 Vercel을 쓰면서 로그를 다른 곳으로 보내고 싶다면: [Next.js용 Vercel Log Drains](/blogs/vercel-log-drains-nextjs)
- 실패한 롤아웃을 더 일찍 잡기: [Next.js용 Coolify 헬스체크](/blogs/coolify-healthcheck-nextjs-docker-railpack)

화면 녹화로 런북을 만든다면 [Subclip](subclip:inline-runbook-clip)으로 로그 화면을 녹화할 수 있고, AI 편집기가 촬영한 영상을 깔끔하게 다듬어 줘요.
