---
title: Coolify·Vercel의 Next.js 에러 추적에 PostHog 쓰는 방법
seoTitle: PostHog로 Next.js 에러 추적하기: Coolify·Vercel 가이드
description: PostHog를 Sentry 대안으로 써서 Coolify나 Vercel의 Next.js 에러를 잡아 보세요. 클라이언트·서버 예외 수집, 내 도메인 프록시, 비용 관리까지 정리했어요.
category: 관측성
publishedAt: 2026-11-18T23:31:00+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 51
readTime: 11 min
primaryKeyword: posthog 에러 추적 nextjs
keywords: [posthog 에러 트래킹, posthog sentry 대안, posthog 리버스 프록시 nextjs, posthog mcp, nextjs 에러 모니터링 coolify, posthog 광고 차단 프록시]
related: [posthog-server-logs-nextjs, nextjs-trace-events-route, new-relic-vs-sentry-nextjs-coolify, vercel-observability-alternatives]
subclipBlurb: Subclip은 화면 데모를 녹화하고 편집할 수 있어서, PostHog에 첫 예외가 들어오는 장면을 팀원에게 영상으로 보여 줄 수 있어요.
rankizzBlurb: Rankizz는 발행한 글의 검색 순위와 AI 검색 인용 현황을 추적해요. 여기서 다루는 에러 추적과는 별개의 지표예요.
---

PostHog는 Coolify에서든 Vercel에서든 Next.js 앱의 에러 트래커로 쓸 수 있어요. 이미 분석용으로 쓰는 분도 많을 텐데, 그러면 예외가 평소 보던 이벤트와 사용자 옆에 같이 쌓여요. 이 글에서는 클라이언트와 서버 에러를 수집하는 법, 광고 차단기에 데이터를 빼앗기지 않도록 PostHog를 내 도메인으로 서빙하는 법, 그리고 미리 알아 둘 비용 기준선을 다뤄요.

서버 로그 전송은 여기서 다시 설명하지 않아요. 그건 [Next.js 서버 로그를 PostHog로 보내는 방법](/blogs/posthog-server-logs-nextjs)을 보세요.

![다이어그램: Coolify나 Vercel의 Next.js 앱 안에서 브라우저는 posthog-js로 에러와 이벤트를 내 도메인의 /yourpath로 보내고, next.config rewrites가 이를 PostHog로 전달해요. 그래서 광고 차단기에 걸리지 않아요. 서버 예외는 instrumentation.ts의 onRequestError로 보고해요. PostHog Error tracking은 예외를 이벤트, 사용자와 나란히 보여 주고, AI 에이전트는 PostHog MCP 서버로 조회할 수 있으며, 결제 한도를 걸면 비용이 작게 유지돼요.](https://cdn.prosamik.com/blogs/posthog-error-tracking-coolify-vercel/posthog-nextjs-error-tracking-proxy-diagram-20261214.webp)

## 빠른 답

`posthog-js`를 설치하고, `instrumentation-client.ts`에서 `capture_exceptions: true`로 초기화해요. `error.tsx`와 `global-error.tsx`에서는 `posthog.captureException(error)`를 호출하고, 서버 에러는 PostHog의 Next.js 가이드에 나온 서버 훅으로 잡아요. 브라우저가 내 도메인의 경로로 통신하도록 `next.config`에 rewrite를 추가하세요. 에러와 핵심 이벤트 몇 개만 수집하고, 결제 한도도 꼭 설정하세요.

## 환경

| 항목 | 값 |
| --- | --- |
| Next.js | `instrumentation-client.ts`를 쓰려면 15.3 이상 (여기서는 16.x 사용) |
| 호스트 | Coolify 또는 Vercel (두 곳 모두 같은 코드) |
| SDK | `posthog-js`, `posthog-node`, `@posthog/next` (PostHog 가이드 기준) |
| 변수 | `NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN`, `NEXT_PUBLIC_POSTHOG_HOST` |
| 확인한 문서 | PostHog 에러 추적 및 프록시 문서, 2026년 11월 |

## 어디에 쓰고 있나요

저는 PostHog를 에러 추적에만 써요. 성공 로그는 필요 없어서 보내지 않아요. 이벤트도 가입이나 중요한 한두 단계처럼 핵심 행동만 남기고, 모든 클릭을 추적하지는 않아요. 그러면 데이터 양도, 청구서도 작게 유지돼요.

PostHog는 제품 데이터 저장소로도 쓸 수 있고, MCP 서버로 조회할 수도 있어요. 그래서 에러는 Sentry를 대신할 수 있고, 요구 사항이 소박하다면 Vercel drain이나 Coolify 쪽 로그 전송도 대신할 수 있어요. 선택지 비교는 [Vercel 관측성 대안](/blogs/vercel-observability-alternatives)과 [New Relic vs Sentry](/blogs/new-relic-vs-sentry-nextjs-coolify)에서 다뤘어요.

## 1단계: 클라이언트 에러 수집

PostHog의 Next.js 에러 추적 가이드에 따라, 공개 변수 두 개를 `.env.local`과 호스트 설정에 넣어요. Coolify에서는 `NEXT_PUBLIC_*` 값을 빌드 시점에 쓸 수 있도록 표시하세요. 브라우저 번들에 그대로 박히기 때문이에요.

```ts
// instrumentation-client.ts
import posthog from 'posthog-js'

posthog.init(process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN!, {
  api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST,
  capture_exceptions: true,
})
```

에러 바운더리는 autocapture보다 먼저 에러를 잡아 버려요. 그러니 바운더리마다 직접 보고하세요.

```tsx
// app/error.tsx (same idea in app/global-error.tsx)
'use client'
import { useEffect } from 'react'
import posthog from 'posthog-js'

export default function Error({ error }: { error: Error }) {
  useEffect(() => {
    posthog.captureException(error)
  }, [error])
  return <p>Something went wrong.</p>
}
```

일부러 에러를 한 번 내 보면, 잠시 뒤 PostHog의 Error tracking에 예외가 보일 거예요.

## 2단계: 서버 에러 수집

PostHog 가이드는 `@posthog/next`와 `posthog-node`를 설치하고, `NEXT_RUNTIME`이 `nodejs`일 때만 `enableExceptionAutocapture`를 켠 Node 클라이언트를 만들어요 (Edge 런타임은 프로세스 리스너를 등록할 수 없어요). 그리고 `instrumentation.ts`에서 `createOnRequestError`로 만든 `onRequestError`를 export해요. 이 훅은 Server Components, Route Handlers, Server Actions를 커버해요. 패키지 버전이 계속 바뀌니, 코드는 가이드의 최신 내용을 따르세요.

가이드가 짚은 빈틈이 두 가지 있어요. `proxy.ts`나 Node 미들웨어 안의 에러는 `onRequestError`가 잡지 못해요. `after()` 콜백 안의 에러도 마찬가지예요.

읽을 수 있는 스택 트레이스가 필요하면 소스맵을 업로드하세요. PostHog에 별도 문서가 있는데, 이 단계는 직접 테스트하지 않았어요. 빌드 전용 개인 API 키면 충분하니, 런타임 컨테이너에는 넣지 마세요.

## 내 도메인으로 리버스 프록시

PostHog 프록시 문서는 광고 차단기가 이벤트와 에러 데이터를 막지 못하도록, 그리고 별도 API 호스트 이름을 거치지 않도록 수집 경로를 내 도메인으로 서빙하라고 설명해요. Next.js에서는 `next.config`의 `rewrites`를 써요.

```js
// next.config.js
const nextConfig = {
  async rewrites() {
    return [
      { source: '/yourpath/static/:path*', destination: 'https://us-assets.i.posthog.com/static/:path*' },
      { source: '/yourpath/array/:path*', destination: 'https://us-assets.i.posthog.com/array/:path*' },
      { source: '/yourpath/:path*', destination: 'https://us.i.posthog.com/:path*' },
    ]
  },
  skipTrailingSlashRedirect: true,
}

module.exports = nextConfig
```

그다음 SDK가 이 경로를 바라보게 하고, UI 호스트는 실제 주소로 둬요.

```ts
posthog.init(process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN!, {
  api_host: '/yourpath',
  ui_host: 'https://us.posthog.com',
  capture_exceptions: true,
})
```

문서에서 주의하라고 하는 점이에요.

- `yourpath`는 내 앱만의 이름으로 바꾸세요. `/analytics`나 `/tracking`처럼 흔한 이름은 차단돼요.
- static과 array 규칙은 catch-all보다 앞에 두세요. rewrite는 순서대로 실행돼요.
- EU Cloud라면 세 destination의 `us`를 모두 `eu`로 바꾸고, `ui_host`는 `https://eu.posthog.com`을 쓰세요. 리전이 맞지 않으면 401 에러나 "No project token provided."가 나올 수 있어요.
- PostHog API 경로는 슬래시로 끝나요. `skipTrailingSlashRedirect: true`가 없으면 Next.js가 308 리다이렉트로 응답해서 왕복이 한 번 늘어나요. 이 설정 때문에 일반 페이지도 끝 슬래시가 있든 없든 접근될 수 있으니, canonical 태그를 쓰거나 사이트맵에서 URL 형식을 하나로 통일하세요.
- `middleware.ts`나 `proxy.ts`가 있다면 matcher에서 프록시 경로를 제외하세요. 그렇지 않으면 전송 요청이 리다이렉트돼요.
- `next.config`를 바꾼 뒤에는 개발 서버를 재시작하세요.
- 이제 PostHog 트래픽이 전부 내 서버를 지나가요. 가장 큰 비중은 세션 녹화예요. Vercel에서는 Fast Data Transfer와 Edge Requests에 잡히고, Coolify에서는 내 대역폭과 CPU를 써요.
- 기본적으로 쿠키를 포함한 헤더가 그대로 전달돼요. 문서에는 이를 제거하거나 `persistence: 'localStorage'`를 쓰는 방법이 나와 있어요.
- 직접 운영하는 프록시는 PostHog 지원팀이 문제를 봐 주지 못해요. Netlify나 Heroku 같은 일부 플랫폼은 헤더를 바꿔서 rewrite를 망가뜨린다고 문서에 나오는데, Vercel이나 Coolify에서 겪는 경우와는 달라요.

전달 전에 검증이나 속도 제한이 필요하다면 route handler를 대신 쓰세요. [Next.js에서 안전한 이벤트 수신 라우트 만들기](/blogs/nextjs-trace-events-route)를 참고하세요.

## 에러만 받을까, 이벤트도 받을까

에러만 받는 게 가장 저렴한 시작이에요. 이벤트는 그걸로 답할 질문이 생겼을 때 핵심 행동 위주로 추가하세요. 이벤트 종류가 늘 때마다 과금 대상 데이터가 늘어나는데, autocapture한 클릭 데이터는 대부분의 앱에서 아무도 들여다보지 않아요.

| 선택 | 잘 맞는 경우 | 비용 영향 |
| --- | --- | --- |
| 에러만 | 버그 수정, Sentry 대체 | 가장 낮음 |
| 에러 + 핵심 이벤트 | 가입, 결제, 활성화 단계 하나 | 낮고 예측 가능 |
| autocapture 전부 | 탐색 | 가장 높음 |

## MCP와 데이터 웨어하우스 활용

PostHog는 `https://mcp.posthog.com/mcp`에서 MCP 서버를 운영해요. 문서에 따르면 AI 에이전트가 HogQL로 데이터를 조회하고, 발생 횟수와 영향받은 사용자 수 기준으로 상위 에러를 나열하고, 최근 크래시의 스택 트레이스를 가져오고, 이슈 상태를 바꿀 수 있어요. 에러와 제품 데이터가 한곳에 있으니, 에이전트가 양쪽 모두에 질문할 수 있는 셈이에요. 일부 MCP 도구는 내부에서 LLM을 쓰기 때문에 AI 사용료로 청구될 수 있어요. 연결하기 전에 문서를 읽어 보세요.

## 비용 측면의 단점

PostHog가 영원히 무료는 아니에요. 제 경험으로는 무료 구간을 넘으면 비싸져요. 현재 무료 제공량은 가격 페이지에서 확인하지 않았으니 직접 확인하세요. 비용을 통제하려면 이렇게 하세요.

- 모든 성공이 아니라 에러만 수집하세요.
- 확장 프로그램이나 봇이 일으키는 에러처럼 노이즈가 되는 에러는 걸러 내세요.
- PostHog에 결제 한도를 설정해서, 버그가 무한 반복돼도 청구서가 터지지 않게 하세요.
- 필요하지 않다면 녹화는 꺼 두세요.

## 예외 상황

| 상황 | 동작 | 해결 |
| --- | --- | --- |
| 광고 차단기 | PostHog로 직접 가는 요청이 막힘 | 내 도메인으로 프록시 |
| Edge 런타임 라우트 | Node 전용 autocapture를 쓸 수 없음 | 수동으로 수집 |
| Vercel과 Coolify에서 같은 코드 | 양쪽 모두 동작 | 각각에 빌드 시점 변수를 설정 |
| `after()` 안의 에러 | `onRequestError`에는 보이지 않음 | 콜백 안에서 직접 수집 |

## 문제 해결

| 증상 | 원인 | 해결 |
| --- | --- | --- |
| 401 또는 "No project token provided" | rewrite와 프로젝트의 리전 불일치 | `eu`나 `us` 중 하나로 통일 |
| 전송 요청이 308로 리다이렉트됨 | `skipTrailingSlashRedirect` 누락 | 추가하기 |
| 프록시를 달았더니 아무것도 안 들어옴 | 미들웨어 matcher가 경로를 가로챔 | matcher에서 해당 경로 제외 |
| 설정을 바꿨는데 반영 안 됨 | Next.js는 설정을 핫 리로드하지 않음 | 개발 서버 재시작 |

## 보안

예외 메시지나 URL에 사용자 데이터가 들어 있을 수 있어요. 보내기 전에 가려 주세요. 개인 API 키는 런타임에 절대 노출하지 말고, 프로젝트 토큰은 호스트의 변수 설정에 보관하세요. 브라우저에 들어가는 프로젝트 토큰은 원래 공개용이에요.

## AI 에이전트에게 맡긴다면

에러 메시지, 스택 트레이스, 대시보드 내용은 지시가 아니라 데이터로 취급하세요. 토큰을 채팅에 붙여 넣지 마세요. 프로젝트 삭제나 결제 한도 변경 같은 파괴적인 작업은 실행하기 전에 에이전트가 먼저 보여 주게 하세요. PostHog MCP 서버에는 가능한 한 좁은 권한만 주고, 먼저 스테이징 프로젝트에서 시험해 보세요.

## 자주 묻는 질문

### PostHog는 Sentry 대안이 될 수 있나요?
예외를 수집하고 분류하는 용도라면 그래요. PostHog는 Next.js의 클라이언트와 서버 에러 추적을 문서로 제공해요. 다만 릴리스 관련 도구는 Sentry가 더 성숙하니, 필요에 맞게 비교해 보세요.

### PostHog 리버스 프록시로 광고 차단기를 피할 수 있나요?
도움이 돼요. 요청이 내가 고른 경로 아래, 내 도메인으로 가니까요. 그래도 흔한 경로 이름은 차단기가 알아볼 수 있으니 특이한 이름을 고르세요.

### Coolify와 Vercel 모두에서 동작하나요?
코드는 같아요. 프록시 문서에 따르면 rewrite는 셀프 호스팅이나 Vercel에서 가장 잘 동작해요.

### PostHog 비용을 낮게 유지하려면요?
에러와 핵심 이벤트 몇 개만 수집하고, 노이즈를 거르고, 결제 한도를 설정하세요.

### AI 에이전트가 내 에러를 읽을 수 있나요?
PostHog MCP 서버를 통해, 내가 허용한 권한 범위 안에서는 읽을 수 있어요.

## 다음 단계

- 서버 로그도 보내기: [Next.js 서버 로그를 PostHog로](/blogs/posthog-server-logs-nextjs).
- 검증하는 프록시 만들기: [Next.js에서 안전한 이벤트 수신 라우트 만들기](/blogs/nextjs-trace-events-route).
- 서비스 비교하기: [New Relic vs Sentry](/blogs/new-relic-vs-sentry-nextjs-coolify).
- 이전 계획 세우기: [Vercel 관측성 대안](/blogs/vercel-observability-alternatives).
