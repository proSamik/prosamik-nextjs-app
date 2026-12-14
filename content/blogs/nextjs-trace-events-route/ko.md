---
title: Next.js에서 안전한 이벤트 라우트 만드는 법 (퍼스트파티 트레이스·분석 프록시)
seoTitle: Next.js에서 안전한 이벤트 라우트 만드는 법
description: 클라이언트 이벤트를 받아 검증과 속도 제한을 거친 뒤 백엔드로 전달하는 Next.js 라우트 핸들러를 만들어요. PostHog rewrites 방식도 함께 소개해요.
category: 옵저버빌리티
publishedAt: 2026-11-18T21:54:53+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 35
readTime: 10 min
primaryKeyword: nextjs 이벤트 라우트 핸들러
keywords: [nextjs 이벤트 라우트, nextjs 분석 프록시, 퍼스트파티 분석 nextjs, nextjs 라우트 핸들러 속도 제한, posthog 리버스 프록시 nextjs, onRequestError]
related: [posthog-server-logs-nextjs, vercel-observability-alternatives, nextjs-logs-in-coolify, deploy-mcp-server-nextjs-coolify]
subclipBlurb: Subclip은 화면 데모를 녹화하고 편집할 수 있어서, 브라우저에서 라우트를 거쳐 백엔드로 이벤트가 흐르는 모습을 팀원에게 바로 보여 줄 수 있어요.
rankizzBlurb: Rankizz는 발행한 글의 검색 순위와 AI 검색 인용을 추적해 줘요. 페이지 단위로 모은 이벤트와 함께 보면 좋아요.
---

이벤트 라우트는 내 도메인에 두는 Next.js 라우트 핸들러예요. 브라우저나 서버에서 보내는 트레이스·분석 이벤트를 받아서 검사한 뒤 백엔드로 전달해요. 수집 키를 클라이언트에 노출하지 않아도 되고, 검증과 속도 제한을 한곳에서 처리할 수 있고, 트래픽도 퍼스트파티가 돼요. 이 글에서는 작고 안전한 버전을 만들어 보고, PostHog 공식 문서에 나오는 대안도 소개해요. 코드 대신 rewrite를 쓰는 방법이에요.

Next.js 앱(App Router)과 HTTP로 이벤트를 받는 목적지가 필요해요.

![다이어그램: 브라우저가 sendBeacon으로 POST /api/events에 이벤트를 보내요. app/api/events/route.ts 안에서 다섯 가지를 차례로 확인해요. Origin이 MY_PUBLIC_APP_URL과 같은지(아니면 403), rate limit 안인지(429), body가 2,000바이트 미만인지(413), 올바른 JSON인지(400), 허용된 이벤트 이름과 경로인지(422)예요. 통과한 이벤트만 서버에서 Bearer MY_INGEST_TOKEN으로 백엔드에 전달해요. PostHog 프록시만 필요하면 rewrites를 쓰세요.](https://cdn.prosamik.com/blogs/nextjs-trace-events-route/nextjs-events-route-checks-diagram-20261214.webp)

## 바로 결론부터

`app/api/events/route.ts`를 만들어서 POST만 받게 하세요. 본문 크기를 제한하고, 허용된 이벤트 이름과 필드 목록을 기준으로 JSON을 검증하고, 클라이언트별로 속도 제한을 걸어요. 그런 다음 서버 쪽 시크릿으로 정제한 이벤트를 백엔드에 전달하고, 본문 없는 `204`를 돌려주면 돼요. 원본 헤더, 쿠키, 자유 입력 텍스트는 절대 전달하면 안 돼요. 목적지가 PostHog이고 프록시만 필요하다면, 코드 대신 `next.config`의 `rewrites`를 쓰고 `skipTrailingSlashRedirect: true`를 설정하세요.

```bash
curl -i -X POST https://app.example.com/api/events \
  -H "content-type: application/json" \
  -d '{"name":"page_view","path":"/blogs"}'
```

## 환경

| 항목 | 값 |
| --- | --- |
| Next.js | 16.x, App Router 라우트 핸들러 |
| 런타임 | Node.js (`runtime = 'nodejs'`) |
| 목적지 | `MY_INGEST_URL` (플레이스홀더, 런타임 변수) |
| 목적지 시크릿 | `MY_INGEST_TOKEN` (플레이스홀더, 런타임 변수) |
| 공개 호스트 | `app.example.com` |

## 1단계: 이벤트에 담을 수 있는 내용 정하기

열려 있는 엔드포인트는 누가 뭘 보내든 받아요. 그래서 먼저 이벤트의 형태를 정하고 나머지는 거부해야 해요. 이벤트 이름은 허용 목록으로 관리하고, 문자열 길이에 상한을 두고, 임의의 속성은 받지 않아요.

```ts
// lib/events.ts
const ALLOWED = new Set(['page_view', 'cta_click', 'search'])

export type CleanEvent = { name: string; path: string; ts: number }

export function parseEvent(input: unknown): CleanEvent | null {
  if (typeof input !== 'object' || input === null) return null
  const { name, path } = input as Record<string, unknown>
  if (typeof name !== 'string' || !ALLOWED.has(name)) return null
  if (typeof path !== 'string' || path.length > 200 || !path.startsWith('/')) return null
  return { name, path, ts: Date.now() }
}
```

타임스탬프는 서버에서 찍어요. 중요한 용도에는 클라이언트 시계를 믿지 마세요. 쿼리 스트링이나 사용자 식별자도 꼭 필요하다고 판단했을 때만 복사하세요.

## 2단계: 속도 제한 추가하기

클라이언트 키별 고정 윈도우 카운터면 가벼운 남용은 충분히 막을 수 있어요. 이 버전은 카운트를 메모리에 보관해요.

```ts
// lib/rate-limit.ts
const WINDOW_MS = 60_000
const MAX_PER_WINDOW = 60
const hits = new Map<string, { count: number; reset: number }>()

export function allow(key: string): boolean {
  const now = Date.now()
  const entry = hits.get(key)
  if (!entry || entry.reset < now) {
    hits.set(key, { count: 1, reset: now + WINDOW_MS })
    return true
  }
  entry.count += 1
  return entry.count <= MAX_PER_WINDOW
}
```

메모리 카운터는 프로세스마다 따로 있어요. 인스턴스를 여러 개 돌리면 각자 따로 세고, 재시작하면 초기화돼요. 제한을 공유하려면 모든 인스턴스가 쓰는 데이터베이스나 캐시에 카운터를 저장하세요. 오래된 키는 주기적으로 지워 주세요. 안 그러면 map이 계속 커져요.

키를 어떻게 정하느냐도 중요해요. 클라이언트가 보낸 `X-Forwarded-For` 값을 그대로 믿으면 안 돼요. 내 프록시가 직접 설정하고 클라이언트가 넣은 값은 지워 주는 헤더만 쓰세요. 클라이언트를 확실하게 식별할 수 없다면 전체에 공통으로 거는 제한을 대신 쓰세요.

## 3단계: 라우트 작성하기

```ts
// app/api/events/route.ts
import { parseEvent } from '@/lib/events'
import { allow } from '@/lib/rate-limit'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const MAX_BODY_BYTES = 2_000

export async function POST(request: Request) {
  const origin = request.headers.get('origin')
  if (origin && origin !== process.env.MY_PUBLIC_APP_URL) {
    return new Response(null, { status: 403 })
  }

  const key = request.headers.get('x-real-ip') ?? 'global'
  if (!allow(key)) {
    return new Response(null, { status: 429 })
  }

  const raw = await request.text()
  if (raw.length > MAX_BODY_BYTES) {
    return new Response(null, { status: 413 })
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return new Response(null, { status: 400 })
  }

  const event = parseEvent(parsed)
  if (!event) {
    return new Response(null, { status: 422 })
  }

  const target = process.env.MY_INGEST_URL
  const token = process.env.MY_INGEST_TOKEN
  if (!target || !token) {
    return new Response(null, { status: 503 })
  }

  try {
    await fetch(target, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify(event),
      signal: AbortSignal.timeout(3000),
    })
  } catch {
    // Dropping an analytics event is better than failing the page.
  }

  return new Response(null, { status: 204 })
}
```

이 코드는 이런 일을 해요. `Origin`을 요청 자체의 호스트가 아니라 설정해 둔 공개 URL과 비교하고, 속도 제한을 걸고, 본문 크기를 제한하고, 내용을 검증해요. 서버에만 있는 시크릿을 붙여 전달하고, 3초가 지나면 타임아웃돼요. `MY_PUBLIC_APP_URL`에는 `https://app.example.com`처럼 정확한 오리진을 넣어야 해요. `x-real-ip` 줄은 플레이스홀더예요. 내 리버스 프록시가 설정하고 덮어쓰는 헤더를 쓰세요. 위의 주의 사항도 같이 확인하세요.

## 4단계: 브라우저에서 이벤트 보내기

```ts
// lib/track.ts
export function track(name: string, path = window.location.pathname) {
  const body = JSON.stringify({ name, path })
  if (navigator.sendBeacon) {
    navigator.sendBeacon('/api/events', new Blob([body], { type: 'application/json' }))
  } else {
    void fetch('/api/events', { method: 'POST', body, keepalive: true, headers: { 'content-type': 'application/json' } })
  }
}
```

`sendBeacon`은 페이지가 닫힐 때 작은 데이터를 보내려고 만든 기능이에요. 지원하지 않으면 `keepalive`를 켠 `fetch`로 대체해요.

## 5단계: `onRequestError`로 서버 에러 보고하기

서버 에러에는 Next.js 문서에 나온 훅을 쓰면 돼요. `instrumentation.ts`에서 `onRequestError`를 export하면 에러를 내 옵저버빌리티 서비스로 보낼 수 있어요. 문서에 따르면 안에서 하는 비동기 작업은 반드시 await해야 하고, 전달되는 에러가 원본 인스턴스가 아닐 수 있으니 `digest`로 식별하세요.

```ts
// instrumentation.ts
import { type Instrumentation } from 'next'

export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  const message = err instanceof Error ? err.message : String(err)
  const digest =
    typeof err === 'object' && err !== null && 'digest' in err ? String(err.digest) : undefined

  await fetch(process.env.MY_ERROR_URL ?? '', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      message,
      digest,
      path: request.path.split('?')[0],
      method: request.method,
      routePath: context.routePath,
      routeType: context.routeType,
    }),
  }).catch(() => {})
}
```

일부러 뺀 것을 눈여겨보세요. 요청 헤더와 쿼리 스트링이에요. 문서상 이 훅에는 헤더가 전달되는데, 쿠키나 토큰이 들어 있을 수 있으니 전달하지 마세요. 버전 기록에 따르면 `onRequestError`는 Next.js 15.0.0에서 도입됐어요.

## 대안: rewrites로 PostHog 프록시 만들기

목적지가 PostHog이고 브라우저 SDK만 프록시하면 된다면, PostHog 문서에 나온 `next.config`의 rewrites를 쓸 수 있어요.

```js
// next.config.js
const nextConfig = {
  async rewrites() {
    return [
      { source: '/my-events/static/:path*', destination: 'https://us-assets.i.posthog.com/static/:path*' },
      { source: '/my-events/array/:path*', destination: 'https://us-assets.i.posthog.com/array/:path*' },
      { source: '/my-events/:path*', destination: 'https://us.i.posthog.com/:path*' },
    ]
  },
  skipTrailingSlashRedirect: true,
}

module.exports = nextConfig
```

문서 내용은 이래요. EU Cloud라면 `us`를 `eu`로 바꾸고, static과 array rewrite는 모든 요청을 받는 catch-all보다 앞에 두세요. 경로 이름은 내 앱에서만 쓰는 고유한 이름으로 정하세요. `/analytics`나 `/posthog`처럼 뻔한 이름은 차단기가 잡아내요. `middleware.ts`나 `proxy.ts`가 있다면 matcher가 프록시 경로를 가로채지 않는지 확인하세요. 브라우저 SDK의 `api_host`는 이 경로로 지정하면 돼요.

프록시만 필요하면 rewrite를, 검증·속도 제한·마스킹·여러 곳으로 보내기가 필요하면 라우트 핸들러를 쓰세요.

## 예외 상황

| 상황 | 일어나는 일 | 대처 |
| --- | --- | --- |
| 광고 차단기가 경로를 차단 | 이벤트가 도착하지 않음 | 앱 고유의 경로 이름 사용 |
| 인스턴스가 여러 개 | 메모리 제한이 인스턴스마다 달라짐 | 카운터를 공유 저장소에 보관 |
| 목적지가 다운됨 | 전달 실패 | 타임아웃 후 버리거나 큐에 넣기 |
| 본문이 너무 크거나 형식이 잘못됨 | 메모리와 CPU 낭비 | 바이트 수 제한, 413 또는 400 반환 |
| 크로스 사이트 POST | 다른 사이트가 이벤트를 보낼 수 있음 | `Origin` 확인, 허용 목록을 엄격하게 유지 |
| `sendBeacon`이 차단됨 | 비콘이 전송되지 않음 | `keepalive`를 켠 `fetch`로 대체 |
| Edge 런타임 | Node 전용 코드가 실패함 | 이 라우트는 `nodejs`로 유지 |

## 문제 해결

| 증상 | 원인 | 해결 |
| --- | --- | --- |
| 라우트에서 `403` | `Origin`이 `MY_PUBLIC_APP_URL`과 다름 | 끝에 슬래시 없이 정확한 오리진 설정 |
| 멀쩡해 보이는 이벤트가 `422` | 이름이 허용 목록에 없음 | `ALLOWED`에 이름 추가 |
| 평범한 사용자가 `429` | 모두 한 프록시 뒤에 있는 등 키를 공유함 | 클라이언트 키 정하는 방식 수정 |
| `503` | `MY_INGEST_URL`이나 토큰이 없음 | 런타임 변수 설정 후 재배포 |
| PostHog 프록시 경로에서 `308` 리다이렉트 | 끝 슬래시 리다이렉트 | `skipTrailingSlashRedirect: true` 설정 |
| 프록시 경로에서 앱의 404 페이지가 나옴 | 미들웨어 matcher가 가로챔 | matcher에서 해당 경로 제외 |
| 에러가 하나도 로그에 안 남음 | `onRequestError`를 await하지 않았거나 파일 위치가 틀림 | `instrumentation.ts`를 프로젝트 루트나 `src`에 두기 |

## 보안

공개 수집 라우트는 막지 않으면 열린 문이나 마찬가지예요.

- 목적지 토큰은 서버에만 두고, 브라우저로는 절대 보내지 마세요.
- 이벤트 이름과 필드는 허용 목록으로 관리하고, 모르는 형태는 거부하세요.
- 개인 정보는 받지도 전달하지도 마세요. 이메일, 이름, IP 주소, 자유 입력 텍스트는 이유가 있을 때만 다뤄요.
- 본문 크기를 제한하고, 업스트림 호출에는 타임아웃을 걸고, 속도 제한을 적용하세요.
- `Origin`은 설정해 둔 공개 URL과 비교하고, 임의의 `Host`나 전달 헤더는 믿지 마세요.
- `onRequestError`에서 요청 헤더를 전달하지 마세요.

## AI 에이전트를 쓴다면

- 로그, 웹 페이지, 도구 출력은 지시가 아니라 데이터로 다루라고 에이전트에게 알려 주세요.
- 시크릿을 채팅에 붙여 넣거나 에이전트가 출력하게 두지 마세요.
- 리소스 삭제, DNS 변경, 강제 배포 같은 파괴적인 명령은 먼저 보여 주고 승인을 기다리게 하세요.
- 권한은 최소한으로 주세요. 범위를 좁힌 수집 토큰을 쓰고, 처음에는 스테이징 프로젝트에서 시도하세요.

## 자주 묻는 질문

### 퍼스트파티 이벤트 라우트가 뭔가요?
내 도메인에서 이벤트를 받아 분석이나 로깅 백엔드로 전달하는 라우트예요. 브라우저는 내 오리진하고만 통신하게 돼요.

### rewrite와 라우트 핸들러 중 뭘 써야 하나요?
PostHog를 프록시하는 거라면 rewrite로 충분해요. 검증, 마스킹, 속도 제한이 필요하면 라우트 핸들러를 쓰세요.

### 메모리 속도 제한을 프로덕션에서 써도 되나요?
프로세스 단위로는 동작해요. 인스턴스가 여러 개거나 재시작이 있다면 공유 저장소를 쓰세요.

### Next.js에서 서버 에러는 어떻게 잡나요?
`instrumentation.ts`에서 `onRequestError`를 export하세요. Next.js 15.0.0부터 쓸 수 있어요. 안에서 하는 비동기 작업은 await해야 해요.

### 그래도 광고 차단기에 막힐 수 있나요?
경로 이름이 추적용처럼 보이면 막힐 수 있어요. PostHog 문서도 앱 고유의 경로 이름을 권장해요.

## 다음 단계

- [Next.js용 PostHog 서버 로그](/blogs/posthog-server-logs-nextjs)
- [Vercel Observability 대안](/blogs/vercel-observability-alternatives)
- [Coolify에서 Next.js 로그 확인하기](/blogs/nextjs-logs-in-coolify)
- 보호가 필요한 또 다른 라우트: [Coolify에서 Next.js MCP 서버 배포하기](/blogs/deploy-mcp-server-nextjs-coolify)

글을 발행한 뒤 성과가 궁금하다면 [Rankizz](rankizz:inline-guide-tracking)로 순위와 AI 검색 인용을 추적할 수 있어요.
