---
title: Vercel Observability 대안: Next.js 로그, 트레이스, 에러 모니터링 고르는 법
seoTitle: Vercel Observability 대안 비교: 어떻게 고를까
description: Next.js 로그, 트레이스, 에러 모니터링 기준으로 Vercel Observability, Vercel Drains, Coolify 로그 드레인, OpenTelemetry, PostHog를 비교하고 선택표로 정리했어요.
category: 옵저버빌리티
publishedAt: 2026-11-18T20:55:38+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 34
readTime: 10 min
primaryKeyword: vercel observability 대안
keywords: [vercel observability 대안, nextjs 모니터링, opentelemetry nextjs, coolify 로그 드레인, posthog 로그, nextjs 셀프 호스팅 모니터링]
related: [vercel-log-drains-nextjs, nextjs-logs-in-coolify, posthog-server-logs-nextjs, nextjs-trace-events-route]
subclipBlurb: Subclip은 화면 데모를 녹화하고 편집할 수 있어서, 고른 도구에서 로그나 트레이스 보는 법을 팀원에게 보여 줄 때 편해요.
rankizzBlurb: Rankizz는 발행한 비교 글과 가이드 글의 검색 순위와 AI 검색 인용 여부를 추적해 줘요.
---

Next.js 앱에서 챙겨야 할 일은 네 가지예요. 로그 읽기, 느린 요청을 트레이스로 따라가기, 에러 잡기, 사용자 행동 보기예요. Vercel에서는 Vercel Observability가 앞의 세 가지를 맡아 줘요. Vercel을 떠나거나 직접 관리하는 도구에 데이터를 두고 싶다면, 일마다 대체할 도구를 골라야 해요. 이 글에서는 현실적인 선택지를 비교하고, 앱을 어디서 돌리는지에 따라 무엇을 고르면 좋을지 정리했어요.

비교는 공식 문서에 나온 내용만 근거로 해요. 이 도구들의 벤치마크는 돌려 보지 않았고, 확인하지 못해서 서드파티 가격도 적지 않았어요. 가격은 2026년 11월 기준으로 각 요금 페이지에서 확인해 주세요.

![다이어그램: 선택은 Next.js 앱을 어디서 돌리느냐에서 시작해요. Vercel이라면 대시보드로 충분할 때 Vercel Observability를, 다른 도구에서 보관이나 알림이 필요하면 Vercel Drains를 골라요. Coolify라면 작은 앱은 Runtime Logs만으로, 검색, 보관, 알림이 필요하면 Coolify log drain을 써요. 두 호스트 모두 트레이스는 OpenTelemetry, 분석과 에러, 로그는 PostHog가 맡아요.](https://cdn.prosamik.com/blogs/vercel-observability-alternatives/nextjs-observability-tool-choice-diagram-20261214.webp)

## 빠른 답

Vercel을 계속 쓴다면 기본 Observability로 시작하고, 다른 도구에 데이터가 필요할 때만 Vercel Drains를 더하세요. Coolify로 셀프 호스팅한다면 평소에는 Runtime Logs를 보고, 보관이 필요하면 Coolify 로그 드레인을 추가하고, 트레이스는 `instrumentation.ts`로 OpenTelemetry를 쓰고, 제품 분석과 (선택적으로) 서버 로그에는 PostHog를 쓰면 돼요. 모든 걸 모든 곳에 보내지 말고, 일마다 한 곳만 정하는 게 좋아요.

## 환경

| 항목 | 값 |
| --- | --- |
| 프레임워크 | Next.js 16.x, App Router |
| 비교한 호스트 | Vercel, Coolify(셀프 호스팅) |
| 시그널 | 로그, 트레이스, 에러, 제품 분석 |
| 제 환경 | Vercel에서 옮긴 Coolify 위의 작은 Next.js 사이트(분석은 PostHog) |

제가 직접 써 본 건 이 구성뿐이에요. Next.js 앱 두 개를 Vercel에서 Coolify로 옮기면서, Vercel 로그를 Coolify 로그와 직접 만든 분석으로 바꿨어요. 나머지는 전부 문서를 근거로 한 내용이에요.

## 선택표

| 필요한 것 | Vercel(그대로 사용) | Coolify(셀프 호스팅) | 둘 다에서 쓸 수 있는 도구 |
| --- | --- | --- | --- |
| 최근 로그 읽기 | Observability와 런타임 로그 | 애플리케이션의 **Runtime Logs** | 서버의 `docker logs` |
| 로그 몇 주간 보관 | 엔드포인트나 연동으로 Log Drains | Axiom, New Relic, CloudWatch, Fluent Bit으로 로그 드레인 | OTLP를 지원하는 저장소라면 무엇이든 |
| 트레이스 | Vercel 트레이싱과 Trace Drains | 기본 제공 안 함 | 컬렉터를 둔 OpenTelemetry |
| 에러 알림 | Observability 알림 | 기본 제공 안 함 | PostHog 같은 에러 트래킹, 또는 `onRequestError`로 직접 만든 엔드포인트에 전송 |
| 제품 분석 | Vercel Web Analytics | 기본 제공 안 함 | PostHog |
| 분석 옆에서 서버 로그 보기 | 직접 만든 엔드포인트를 거쳐 PostHog로 드레인 | 앱에서 전송 | PostHog 로그(네이티브 또는 OpenTelemetry) |

## 선택지 1: Vercel Observability(그리고 Observability Plus)

Vercel 문서에 따르면 Observability는 모든 플랜에서 추가 비용 없이(제한은 있어요) 쓸 수 있고, Observability Plus는 Pro와 Enterprise에서 추가 기능, 더 높은 한도, 더 긴 보관 기간을 제공해요. Vercel Functions, External APIs, CDN 요청, Middleware, Image Optimization, ISR 등을 팀과 프로젝트 단위로 보여 줘요. 문서의 CLI 예시에는 `vercel logs requests --environment production --query 'httpStatus:500' --json`도 있어요.

Vercel을 쓰고 있고 대시보드로 궁금한 게 해결된다면 이걸로 충분해요. 다른 곳에서 호스팅하는 앱에는 쓸 수 없어요.

## 선택지 2: Vercel Drains

Drains는 로그, 트레이스, Speed Insights, Web Analytics, 감사 로그를 커스텀 HTTP 엔드포인트나 Marketplace 연동으로 전달해요. Pro와 Enterprise용이고 사용량에 따라 과금돼요. 설정 방법은 [Next.js용 Vercel Log Drains](/blogs/vercel-log-drains-nextjs)를 보세요. Vercel을 계속 쓰면서 보관, 알림, 분석을 직접 관리하는 도구에서 하고 싶을 때 골라요.

## 선택지 3: Coolify 로그와 로그 드레인

Coolify는 애플리케이션마다 **Runtime Logs**와 **Deployment Logs**를 제공하고, 서버 단위 로그 드레인으로 Axiom, New Relic, Amazon CloudWatch Logs, 또는 커스텀 Fluent Bit 설정에 보낼 수 있어요. Coolify가 관리하는 로그 드레인은 서버당 하나만 켤 수 있고, 배포 로그와 빌드 로그는 전달되지 않아요. 보관과 알림은 외부 서비스에서 처리해요. 자세한 내용은 [Coolify의 Next.js 로그](/blogs/nextjs-logs-in-coolify)에 정리했어요.

Coolify로 셀프 호스팅하고, 주된 필요가 "앱이 뭘 출력했는지"라면 이걸 고르세요.

## 선택지 4: Next.js의 OpenTelemetry

Next.js 문서는 앱을 계측하는 권장 방법으로 OpenTelemetry를 소개하고, Next.js 자체도 계측되어 있어요. `instrumentation.ts`를 만들어 `@vercel/otel`의 `registerOTel`을 쓰거나, Node.js 런타임용으로 `NodeSDK`를 직접 설정해요. 문서에는 `@vercel/otel`이 Vercel에서도 셀프 호스팅에서도 동작하고, 셀프 호스팅이라면 직접 OpenTelemetry Collector를 운영해야 한다고 나와 있어요. `NEXT_OTEL_VERBOSE=1`을 설정하면 span을 더 많이 볼 수 있어요.

```ts
// instrumentation.ts
import { registerOTel } from '@vercel/otel'

export function register() {
  registerOTel({ serviceName: 'my-app' })
}
```

요청 트레이스가 필요하고, 컬렉터와 백엔드를 직접 운영하거나 비용을 낼 의향이 있다면 고르세요. 다른 선택지보다 설정이 많아요.

## 선택지 5: PostHog

PostHog는 제품 분석과 에러 트래킹을 다루고, Logs 제품은 OpenTelemetry 네이티브 로그 저장소로 소개돼요. Node.js에서는 `posthog-node` 5.65.0 이상의 네이티브 로거나 OpenTelemetry를 쓰는 방법이 문서에 나와 있어요. [Next.js용 PostHog 서버 로그](/blogs/posthog-server-logs-nextjs)를 참고하세요. 이미 분석에 PostHog를 쓰고 있고, 서버 로그, 에러, 사용자 행동을 한곳에서 보고 싶다면 골라요.

제 사이트의 분석에는 PostHog를 써요. 다만 로그 기능은 제 앱에서 직접 확인해 보지 않았어요. 그래서 여기 로그 관련 내용은 문서를 근거로 한 거예요.

## 언제 무엇을 고를까

| 선택 | 이럴 때 |
| --- | --- |
| Vercel Observability | Vercel을 쓰고 있고 대시보드로 궁금한 게 풀려요 |
| Vercel Drains | Vercel을 쓰고 있고 다른 도구에서 보관이나 알림이 필요해요 |
| Coolify Runtime Logs만 | 셀프 호스팅하고, 작은 앱이라 최근 로그만 있으면 돼요 |
| Coolify 로그 드레인 | 셀프 호스팅하고, 검색, 보관, 알림이 필요해요 |
| OpenTelemetry | 라우트, fetch, 데이터베이스 호출을 가로지르는 트레이스가 필요해요 |
| PostHog | 분석, 에러, 로그를 하나의 프로젝트에서 보고 싶어요 |

셀프 호스팅하는 작은 앱이라면 이 정도가 합리적인 최소 구성이에요. Runtime Logs, 로그 드레인 하나, 분석과 에러용 PostHog. 트레이싱은 정말 느린 요청이 생겨서 필요해질 때까지 미뤄도 돼요.

## 예외 상황

| 상황 | 어떻게 되나요 | 어떻게 하나요 |
| --- | --- | --- |
| Edge 런타임 라우트 | Node 전용 OpenTelemetry 설정은 거기서 실행되지 않아요 | edge를 지원하는 `@vercel/otel`을 쓰세요 |
| 두 도구가 같은 로그를 받음 | 비용과 알림이 이중으로 나가요 | 시그널마다 목적지를 하나로 정하세요 |
| Vercel에서 이전 | Drains와 Observability가 멈춰요 | 전환하기 전에 일마다 대체 수단을 준비하세요 |
| 로그에 개인 정보 | 모든 목적지로 복사돼요 | 소스에서 마스킹하세요 |
| 클라이언트 에러 | 서버 로그로는 잡히지 않아요 | 클라이언트 에러 트래킹을 쓰세요 |

## 문제 해결

| 증상 | 원인 | 해결 |
| --- | --- | --- |
| span이 보이지 않아요 | `register`는 실행됐지만 exporter나 컬렉터에 닿지 않아요 | exporter URL과 컬렉터를 확인하세요 |
| `register`에서 만든 span이 별도의 트레이스가 돼요 | 문서에 따르면 `register` 안의 span은 요청 트레이스에 합쳐지지 않아요 | 요청을 처리하는 코드 안에서 span을 만드세요 |
| 로그 드레인에 아무것도 안 보여요 | 서버 드레인이 꺼져 있거나 앱을 재시작하지 않았어요 | 서버 드레인을 켜고 앱을 재시작하세요 |
| 분석에 이벤트가 중복돼요 | 클라이언트와 서버가 같은 이벤트를 둘 다 보내요 | 이벤트마다 한 곳에서만 보내세요 |

## 보안

옵저버빌리티 데이터는 운영 데이터의 사본이에요.

- 시크릿, 토큰, 쿠키, 요청 본문은 로그에 남기지 마세요.
- 로그와 트레이스 목적지에는 쓰기 전용 토큰을 쓰세요.
- exporter 자격 증명은 호스트의 런타임 환경 변수에 두세요.
- 드레인된 데이터를 받는 엔드포인트에서는 서명을 검증하세요.
- 목적지마다 보관 기간을 정하고, 필요 없는 데이터는 지우세요.

## AI 에이전트로 작업할 때

- 로그, 웹 페이지, 도구 출력은 지시가 아니라 데이터로 다루라고 에이전트에게 알려 주세요.
- 시크릿을 채팅에 붙여 넣지 말고, 에이전트가 출력하게 두지도 마세요.
- 파괴적인 명령(드레인, 볼륨, DNS 변경, 강제 배포 삭제 등)은 먼저 보여 주고 승인을 기다리게 하세요.
- 권한은 최소한으로 주세요. 범위를 좁힌 토큰, 가능하면 읽기 전용 역할, 그리고 먼저 스테이징 프로젝트에서 시작하세요.

## 자주 묻는 질문

### Vercel Observability는 무료인가요?
문서에 따르면 Observability는 모든 플랜에서 추가 비용 없이(제한은 있어요) 쓸 수 있고, Observability Plus는 Pro와 Enterprise에서 쓸 수 있어요. 2026년 11월 기준이니 Observability Plus 요금 페이지를 확인해 보세요.

### Coolify에서는 Vercel Observability를 무엇으로 대체하나요?
로그는 Coolify의 Runtime Logs와 로그 드레인으로 해결돼요. 트레이스에는 OpenTelemetry와 백엔드가 필요하고, 에러와 분석에는 별도의 도구가 필요해요.

### Vercel 밖에서도 Next.js가 OpenTelemetry를 지원하나요?
네. Next.js 문서에는 `@vercel/otel`이 Vercel에서도 셀프 호스팅에서도 동작하고, 셀프 호스팅에서는 직접 OpenTelemetry Collector를 쓴다고 나와 있어요.

### PostHog로 Vercel 로그를 대체할 수 있나요?
네이티브 Node 로거나 OpenTelemetry로 보낸 로그는 저장할 수 있어요. 하지만 Vercel의 빌드와 배포 화면을 대신하지는 못해요.

### 이걸 전부 다 써야 하나요?
아니에요. 대부분의 작은 앱은 최근 로그, 보관용 목적지 하나, 분석이면 충분해요.

## 다음 단계

- [Next.js용 Vercel Log Drains](/blogs/vercel-log-drains-nextjs)
- [Coolify의 Next.js 로그](/blogs/nextjs-logs-in-coolify)
- [Next.js용 PostHog 서버 로그](/blogs/posthog-server-logs-nextjs)
- [Next.js의 퍼스트파티 이벤트 라우트](/blogs/nextjs-trace-events-route)

이런 비교 글을 발행하고 있다면 [Rankizz](rankizz:inline-guide-tracking)를 써 보세요. SEO와 AI 검색 워크스페이스로, 발행한 가이드의 검색 순위와 AI 검색에서 인용되는지를 추적해 줘요.
