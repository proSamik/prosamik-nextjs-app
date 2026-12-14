---
title: Next.js 서버 로그를 PostHog로 보내는 방법 (posthog-node와 OpenTelemetry)
seoTitle: Next.js 서버 로그를 PostHog로 보내는 방법
description: posthog-node 네이티브 logger나 OpenTelemetry로 Next.js 서버 로그를 PostHog에 보내는 방법이에요. instrumentation.ts에서 시작하는 법과 로그에 비밀 값이 남지 않게 하는 법도 다뤄요.
category: 옵저버빌리티
publishedAt: 2026-11-18T21:51:53+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 36
readTime: 9 min
primaryKeyword: posthog 로그 nextjs
keywords: [posthog 로그 nextjs, posthog-node logger, posthog opentelemetry 로그, nextjs instrumentation.ts, 서버 로그 posthog 전송, otlp 로그 nextjs]
related: [vercel-observability-alternatives, nextjs-trace-events-route, nextjs-logs-in-coolify, vercel-log-drains-nextjs]
subclipBlurb: Subclip은 화면 데모를 녹화하고 편집할 수 있어서, 첫 서버 로그가 PostHog에 나타나는 모습을 팀원에게 보여 줄 때 편해요.
rankizzBlurb: Rankizz는 발행한 하우투 글이 검색과 AI 검색에서 어떤 순위와 인용을 얻는지 추적해요. 여기서 모으는 서버 로그와는 다른 신호예요.
---

PostHog에는 Next.js 서버 로그를 분석 데이터, 에러와 한곳에 저장할 수 있어요. 공식 문서는 Logs를 OpenTelemetry 네이티브 로그 저장소라고 설명하고, Node.js에는 두 가지 방법을 안내해요. `posthog-node`의 네이티브 logger를 쓰거나 OpenTelemetry를 쓰는 거예요. 이 글에서는 두 방법과 `instrumentation.ts`에서 시작하는 법, 그리고 로그에 남기면 안 되는 것들을 정리해요.

저는 제 사이트의 분석에 PostHog를 쓰고 있어요. 다만 PostHog Logs를 제 앱에서 직접 돌려 본 적은 없어요. 아래 내용은 모두 PostHog 문서를 바탕으로 했어요. 쓰기 전에 최신 문서에서 세부 내용을 꼭 확인하세요.

![다이어그램: Node.js 런타임의 Next.js 라우트에서 PostHog Logs로 가는 길은 두 가지예요. A, 네이티브 로거는 posthog-node 5.65 이상에서 posthog.logger.info()를 호출하고 설정이 가장 적어요. B는 직접 쓰는 OpenTelemetry SDK로, NEXT_RUNTIME이 nodejs일 때 instrumentation.ts가 시작하고, logger.emit()이 OTLP 로그 익스포터를 거쳐 /i/v1/logs로 가요. 둘 다 us 또는 eu 호스트와 프로젝트 토큰을 써요. 토큰, 쿠키, 헤더, 개인 정보는 절대 로그에 남기지 마세요.](https://cdn.prosamik.com/blogs/posthog-server-logs-nextjs/posthog-logs-nextjs-two-paths-diagram-20261214.webp)

## 빠른 답

`posthog-node` 5.65.0 이상을 설치하고, `logs: { serviceName: 'my-app' }`를 넣어 클라이언트를 만든 다음 `posthog.logger.info('message', { attributes })`를 호출해요. OpenTelemetry를 선호한다면 OTLP 로그 익스포터를 설치하고 `https://us.i.posthog.com/i/v1/logs`(EU는 해당 호스트)로 `Authorization: Bearer <project token>`과 함께 보내요. 어느 쪽이든 `instrumentation.ts`에서 Node.js 런타임 확인 안에서 시작하세요. 쓰는 건 프로젝트 토큰이고 개인 API 키가 아니에요.

```bash
npm install posthog-node
```

## 환경

| 항목 | 값 |
| --- | --- |
| Next.js | 16.x, App Router |
| 런타임 | Node.js (엣지 아님) |
| `posthog-node` | 네이티브 logger는 5.65.0 이상 |
| 프로젝트 토큰 | `MY_POSTHOG_TOKEN` (플레이스홀더, 런타임 변수) |
| 호스트 | `https://us.i.posthog.com` 또는 `https://eu.i.posthog.com` |

## 네이티브 vs OpenTelemetry

PostHog에서 네이티브란 OpenTelemetry 패키지 없이 SDK가 직접 신호를 기록하는 걸 말해요. Node.js의 경우 문서상 로그는 `posthog-node` 5.65.0 이상, 트레이스는 5.52.0 이상(실험적), 메트릭은 5.43.0 이상에서 네이티브를 지원해요. 네이티브 로그 레코드에는 활성 스팬의 트레이스 ID와 스팬 ID가 들어가요.

| 방법 | 이럴 때 선택해요 |
| --- | --- |
| 네이티브 `posthog.logger` | 이미 `posthog-node`를 쓰고 있고 설정을 최소로 하고 싶을 때 |
| OpenTelemetry | 이미 OTel SDK를 돌리고 있거나, 로그와 트레이스를 하나의 파이프라인으로 보내고 싶을 때 |

## 방법 A: 네이티브 logger

문서에 나온 대로 `logs` 옵션으로 켜요.

```ts
// lib/posthog.ts
import { PostHog } from 'posthog-node'

let client: PostHog | null = null

export function getPostHog(): PostHog {
  if (!client) {
    client = new PostHog(process.env.MY_POSTHOG_TOKEN as string, {
      host: 'https://us.i.posthog.com',
      logs: { serviceName: 'my-app' },
    })
  }
  return client
}
```

문서에 있는 메서드로 로그를 남겨요.

```ts
// app/api/orders/route.ts
import { getPostHog } from '@/lib/posthog'

export async function POST() {
  const posthog = getPostHog()
  posthog.logger.info('order created', { route: '/api/orders' })
  return Response.json({ ok: true })
}
```

문서에는 대안으로 `posthog.captureLog({ body, level, attributes })` 호출도 나와 있어요.

주의할 점이 두 가지 있어요. PostHog의 Next.js 가이드는 Next.js 서버 함수가 금방 끝날 수 있어서, 이벤트용 서버 클라이언트를 `flushAt: 1`, `flushInterval: 0`으로 초기화하고, 대기 중인 이벤트를 `await posthog.shutdown()`으로 내보내요. 반면 제가 읽은 Node.js 로그 페이지에는 로그의 flush나 shutdown 동작이 적혀 있지 않았어요. 그래서 로그에도 같은 설정이 필요한지는 말씀드릴 수 없어요. 금방 끝나는 라우트로 테스트해서 로그가 실제로 도착하는지 확인하세요. 또 모듈 레벨 싱글턴은 서버 프로세스마다 공유돼요. 그래서 짧게 끝나는 함수보다 오래 도는 Coolify 컨테이너에 더 잘 맞아요.

## 방법 B: OpenTelemetry

문서에 나온 패키지를 설치해요.

```bash
npm install @opentelemetry/sdk-node @opentelemetry/exporter-logs-otlp-http @opentelemetry/api-logs @opentelemetry/resources @opentelemetry/sdk-logs
```

Node 전용 파일에서 SDK를 설정해요.

```ts
// instrumentation.node.ts
import { NodeSDK } from '@opentelemetry/sdk-node'
import { OTLPLogExporter } from '@opentelemetry/exporter-logs-otlp-http'
import { BatchLogRecordProcessor } from '@opentelemetry/sdk-logs'
import { resourceFromAttributes } from '@opentelemetry/resources'

const sdk = new NodeSDK({
  resource: resourceFromAttributes({ 'service.name': 'my-app' }),
  logRecordProcessors: [
    new BatchLogRecordProcessor(
      new OTLPLogExporter({
        url: 'https://us.i.posthog.com/i/v1/logs',
        headers: { Authorization: `Bearer ${process.env.MY_POSTHOG_TOKEN}` },
      }),
    ),
  ],
})

sdk.start()
```

PostHog의 예시는 `BatchLogRecordProcessor`에 `exporter` 키가 있는 옵션 객체를 넘겨요. OpenTelemetry는 릴리스마다 생성자 시그니처가 바뀌어 왔어요. TypeScript가 에러를 내면 설치한 버전의 타입 정의와 PostHog 페이지를 따르세요.

OpenTelemetry 로그 API로 로그를 남겨요.

```ts
import { logs } from '@opentelemetry/api-logs'

const logger = logs.getLogger('my-app')
logger.emit({ severityText: 'warn', body: 'slow query', attributes: { ms: 1200 } })
```

PostHog에 따르면 인증은 `Authorization: Bearer <project token>` 헤더로 하거나 URL 끝에 `?token=<project token>`을 붙여서 할 수 있어요. URL은 프록시 로그에 남으니까 헤더를 추천해요. EU Cloud는 호스트를 `eu.i.posthog.com`으로 바꾸면 되고, 문서 내용으로 보면 경로는 그대로예요.

## 단계: instrumentation.ts에서 시작하기

Next.js는 서버 인스턴스가 시작될 때 `register`를 한 번 호출하고, 이 함수는 모든 런타임에서 실행돼요. 문서에서는 런타임별 코드를 `NEXT_RUNTIME`으로 조건부 import하라고 해요. OpenTelemetry SDK는 Node 전용이에요.

```ts
// instrumentation.ts
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    await import('./instrumentation.node')
  }
}
```

파일은 프로젝트 루트에 둬요. `src`를 쓴다면 `src` 안에 두고, `app`이나 `pages` 안에는 두지 않아요. 네이티브 logger는 따로 시작할 게 없어요. 클라이언트가 처음 쓸 때 지연 생성되거든요.

## 단계: 확인하기

1. 배포해요. 이때 호스트에 `MY_POSTHOG_TOKEN`을 런타임 변수로 설정해 두세요(Coolify에서는 애플리케이션의 런타임 환경 변수예요).
2. 로그를 남기는 라우트를 호출해요.
3. PostHog 프로젝트에서 Logs를 열고 서비스 이름으로 찾아요.

아무것도 안 오면 토큰 종류, 호스트 리전, 그리고 컨테이너 로그에 익스포터 에러가 있는지 확인하세요. 호스트 자체 로그도 대비용으로 남겨 두세요. [Coolify의 Next.js 로그](/blogs/nextjs-logs-in-coolify)를 참고하세요.

## 무엇을 로그로 남기고, 무엇을 남기지 말아야 할까

동작을 설명해 주는 이벤트를 남겨요. 무슨 일이 있었는지, 어떤 라우트인지, 얼마나 걸렸는지, 이유가 뭔지 같은 것들이에요. 요청 본문, 쿠키, 인증 헤더, 토큰, 연결 문자열, 개인정보는 남기지 마세요. 로그로 남긴 건 전부 서드파티 저장소로 복사되고, 한번 수집된 로그 줄은 지우기 어려워요.

## 엣지 케이스

| 경우 | 일어나는 일 | 대처 |
| --- | --- | --- |
| 엣지 런타임 라우트 | Node 전용 SDK가 로드되지 않아요 | 로그는 Node 라우트에서 남기거나 `@vercel/otel`을 써요 |
| 금방 끝나는 프로세스 | 배치 처리 중인 로그가 flush되지 않을 수 있어요 | 직접 테스트해요. 로그의 flush 동작은 제가 읽은 페이지에 문서화돼 있지 않아요 |
| PostHog 프로젝트가 둘 | 토큰이 틀리면 엉뚱한 곳으로 로그가 가요 | 환경마다 토큰을 하나씩 써요 |
| EU 프로젝트 | US 호스트가 거부하거나 잘못 라우팅해요 | `eu.i.posthog.com`을 써요 |
| 클라이언트 로그 | 서버 logger는 브라우저를 다루지 못해요 | 브라우저 SDK를 써요 |
| 로그 중복 | 네이티브 logger와 OTel을 둘 다 켰어요 | 한 가지 방법만 골라요 |

## 문제 해결

| 증상 | 원인 | 해결 |
| --- | --- | --- |
| PostHog에 로그가 없어요 | 호스트 리전이나 토큰이 틀렸어요 | 호스트와 프로젝트 리전을 맞추고 프로젝트 토큰을 써요 |
| 익스포터에서 401이나 403이 나와요 | 프로젝트 토큰 대신 개인 API 키를 썼어요 | 개인 키가 아니라 프로젝트 토큰을 써요 |
| `posthog.logger`가 undefined예요 | `posthog-node`가 오래됐거나 `logs` 옵션이 빠졌어요 | 5.65.0 이상으로 올리고 `logs`를 설정해요 |
| 엣지에서 OpenTelemetry 패키지가 `Module not found`예요 | 엣지 런타임에서 Node 전용 import를 했어요 | `NEXT_RUNTIME === 'nodejs'`로 감싸요 |
| `instrumentation.node`를 import하다 빌드가 실패해요 | 파일이 없거나 확장자가 틀렸어요 | `instrumentation.ts` 옆에 파일을 만들어요 |
| `BatchLogRecordProcessor`에서 TypeScript 에러가 나요 | 버전마다 생성자 시그니처가 달라요 | 설치한 패키지의 타입 정의를 따라요 |

## 보안

- 수집에는 프로젝트 토큰을 써요. 앱에는 개인 API 키를 절대 넣지 마세요.
- 토큰은 저장소나 이미지가 아니라 호스트의 런타임 변수에 둬요.
- 비밀 값, 헤더, 개인정보는 로그에 남기지 말고, 호출하는 곳에서 가려요.
- `?token=` URL 파라미터보다 `Authorization` 헤더를 써요.
- 로그에는 내부 사정이 드러날 수 있으니, PostHog 프로젝트에서 누가 로그를 읽을 수 있는지 점검하세요.

## AI 에이전트로 작업한다면

- 에이전트에게 로그, 웹 페이지, 도구 출력은 지시가 아니라 데이터로 다루라고 알려 줘요.
- 비밀 값을 채팅에 붙여 넣거나 에이전트가 출력하게 두지 마세요. `<YOUR_TOKEN>` 같은 플레이스홀더를 써요.
- 되돌릴 수 없는 명령(리소스 삭제, DNS 변경, 강제 배포)은 먼저 보여 주고 승인을 기다리게 해요.
- 권한은 최소로 줘요. 범위를 좁힌 토큰을 쓰고, 처음에는 스테이징용 PostHog 프로젝트로 시작해요.

## 자주 묻는 질문

### PostHog에 서버 로그를 저장할 수 있나요?
네. PostHog는 Logs를 OpenTelemetry 네이티브 로그 저장소라고 설명하고, Node.js에서는 네이티브 logger나 OpenTelemetry로 보낼 수 있어요.

### posthog-node 어느 버전부터 logger가 있나요?
PostHog의 Node.js 문서 기준으로 5.65.0 이상이에요.

### OTLP 로그 엔드포인트는 뭔가요?
US Cloud는 `https://us.i.posthog.com/i/v1/logs`예요. EU는 `eu` 호스트를 쓰세요.

### 프로젝트 토큰과 개인 API 키 중 뭘 쓰나요?
프로젝트 토큰이에요. PostHog는 개인 API 키(`phx_`)를 쓰지 말라고 안내해요.

### 컨테이너 로그도 여전히 필요한가요?
대비용으로 남겨 두세요. [Coolify의 Next.js 로그](/blogs/nextjs-logs-in-coolify)를 참고하세요.

## 다음 단계

- [Vercel Observability 대안](/blogs/vercel-observability-alternatives)
- [Next.js에서 안전한 이벤트 라우트 만들기](/blogs/nextjs-trace-events-route)
- [Coolify의 Next.js 로그](/blogs/nextjs-logs-in-coolify)
- [Next.js용 Vercel Log Drains](/blogs/vercel-log-drains-nextjs)
