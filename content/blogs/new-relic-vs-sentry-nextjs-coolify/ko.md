---
title: New Relic vs Sentry, Coolify의 Next.js 앱에는 뭘 쓸까요?
seoTitle: New Relic vs Sentry: Coolify Next.js 앱에 맞는 선택
description: Coolify에 셀프 호스팅한 Next.js 앱에 New Relic과 Sentry 중 뭐가 맞을까요? 로그 드레인, UI, 에러 추적, 요금 방식을 비교하고 각각 언제 고르면 좋은지 정리했어요.
category: 옵저버빌리티
publishedAt: 2026-11-18T23:32:37+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 50
readTime: 9 min
primaryKeyword: new relic sentry 비교
keywords: [new relic sentry 비교, sentry nextjs coolify, new relic coolify 로그 드레인, nextjs 에러 추적, sentry 대안, nextjs 모니터링 셀프 호스팅]
related: [nextjs-logs-in-coolify, vercel-observability-alternatives, posthog-server-logs-nextjs, nextjs-trace-events-route]
subclipBlurb: Subclip은 화면 데모를 녹화하고 편집할 수 있어서, 고른 대시보드 사용법을 팀원에게 짧은 영상으로 보여 주기 좋아요.
rankizzBlurb: Rankizz는 발행한 비교 글이 검색에서 몇 위인지, AI 검색에 얼마나 인용되는지 추적해 줘요. 이런 글에 특히 필요해요.
---

New Relic과 Sentry는 풀려는 문제가 달라요. New Relic은 로그, 메트릭, 트레이스를 모두 받아 주는 범용 옵저버빌리티 플랫폼이에요. Sentry는 애플리케이션 에러와 그 뒤의 스택 트레이스가 중심이고요. Coolify에 올린 Next.js 앱이라면 실제 차이는 데이터를 넣는 방식에서 나와요. Coolify는 내장 로그 드레인으로 컨테이너 로그를 New Relic에 보낼 수 있지만, Sentry용 내장 목적지는 없어요.

이 글은 제가 직접 써 본 경험과 벤더 및 Coolify 문서를 바탕으로 한 선택 가이드예요. 벤치마크는 하지 않았어요.

![다이어그램: Coolify의 Next.js 앱은 Coolify에 내장된 log drain으로 컨테이너 로그를 New Relic에 보내요. 앱 코드는 필요 없어요. 예외는 앱 코드에 넣은 Sentry SDK를 거쳐 Sentry로 가요. Coolify에는 Sentry 대상이 없기 때문이에요. 아래에서는 여러 앱의 로그와 GB당 비용이 중요하면 New Relic, 릴리스와 스택 트레이스 맥락이 있는 에러 인박스가 필요하면 Sentry를 고르고, 이미 PostHog를 쓴다면 PostHog부터 살펴봐요.](https://cdn.prosamik.com/blogs/new-relic-vs-sentry-nextjs-coolify/new-relic-vs-sentry-coolify-decision-diagram-20261214.webp)

## 바로 결론부터

Coolify 컨테이너 로그를 코드 거의 없이 검색하고 싶고, UI가 어려운 건 감수할 수 있다면 New Relic을 고르세요. 주로 알고 싶은 게 "어떤 사용자에게, 어떤 릴리스에서, 어떤 예외가 났는지"이고 SDK를 붙이고 청구서를 지켜볼 각오가 있다면 Sentry를 고르세요. 에러만 보면 되고 이미 PostHog를 쓰고 있다면, 세 번째 도구를 붙이기 전에 [PostHog 에러 추적 가이드](/blogs/posthog-error-tracking-coolify-vercel)를 먼저 보세요.

## 환경

| 항목 | 값 |
| --- | --- |
| 앱 | Next.js 16, App Router |
| 호스트 | 직접 관리하는 VPS의 Coolify |
| 질문 | 로그와 에러를 어디로 보내고, 비용은 얼마나 드는가 |
| 요금 확인 시점 | 벤더 요금 페이지, 2026년 11월 (바뀌니까 다시 확인하세요) |

## 비교표

| 필요한 것 | New Relic | Sentry |
| --- | --- | --- |
| 앱 코드 없이 Coolify 컨테이너 로그 보기 | 가능, Coolify 로그 드레인이 기본 지원 | Coolify 기본 목적지 없음 |
| 스택 트레이스가 있는 예외와 릴리스 추적 | 가능, 에이전트나 OpenTelemetry가 필요 | 핵심 기능, Next.js용 SDK 있음 |
| UI의 명확함 | 제 경험으로는 처음엔 이해하기 어려움 | 제 경험으로는 UI와 개발자 경험이 더 좋음 |
| 메트릭, 트레이스, 인프라 | 폭넓은 플랫폼 | 에러와 성능 중심 |
| 무료 구간 (요금 페이지 기준) | 월 100GB 수집, 풀 플랫폼 사용자 1명 | Developer 플랜, 사용자 1명, 에러 5천 건 |
| 비용 양상 | 데이터 수집량과 사용자 수로 과금 | 제 경험으로는 볼륨이 커지면 매우 비싸질 수 있음 |

무료 구간 숫자는 2026년 11월에 요금 페이지를 가져왔을 때의 내용이에요. 결정하기 전에 다시 확인하세요.

## Coolify가 지원하는 것

Coolify 로그 드레인 문서에 나온 목적지는 네 가지예요. Axiom, New Relic, Amazon CloudWatch Logs, 그리고 커스텀 Fluent Bit 설정이에요. New Relic은 ingest 라이선스 키가 필요하고 리전별 Log API를 써요. Sentry와 PostHog는 목록에 없어요. 다른 서비스에 닿을 수 있는 문서화된 경로는 커스텀 Fluent Bit 설정뿐인데, Sentry에서 된다는 말은 문서에 없어서 이 경로는 확인하지 않았어요.

전체 설정은 [Coolify에서 Next.js 로그 확인하는 방법](/blogs/nextjs-logs-in-coolify)에 있어요. 간단히 말하면, 먼저 서버에서 드레인을 켜고, 각 애플리케이션에서 로그 드레인 옵션을 설정한 다음 다시 배포하면 돼요. Coolify가 관리하는 드레인은 서버당 하나만 켤 수 있고, 빌드 로그는 전달되지 않아요.

## New Relic이 맞는 경우

제 경험으로는 New Relic은 가성비가 좋고 Coolify 로그 드레인 연동이 정말 훌륭해요. Next.js 코드를 건드리지 않아도 모든 컨테이너의 stdout과 stderr이 한곳에 모여요. 약점은 인터페이스예요. 개념이 많아서, 쌓인 로그 속에서 에러 하나를 찾는 데 생각보다 오래 걸렸어요.

이럴 때 쓰세요.

- 서버 로그를 며칠에서 몇 주 동안 검색하고 싶을 때
- 여러 Coolify 애플리케이션의 목적지를 하나로 모으고 싶을 때
- 에러 인박스를 클릭해서 보는 것보다 쿼리를 쓰는 게 괜찮을 때

New Relic 요금 페이지는 사용량 기반 요금제라고 설명해요. 무료 구간을 넘는 수집량은 GB 단위로 청구되고, 일부 사용자 유형은 사용자당 청구돼요. 우리가 조절할 수 있는 건 로그 양이니까 필요한 것만 남기세요 ([Coolify 로그 가이드의 구조화된 로그 섹션](/blogs/nextjs-logs-in-coolify) 참고).

## Sentry가 맞는 경우

제 경험으로는 Sentry가 UI와 개발자 경험이 더 좋아요. 에러가 이슈로 들어오고, 스택 트레이스, 발생 횟수, 영향받은 릴리스, 그리고 대개 요청 컨텍스트까지 함께 보여요. 사용자도 엄청 많아서 튜토리얼이나 Stack Overflow 답변 대부분이 Sentry를 전제로 해요.

단점도 있어요.

- Coolify와 직접 연동은 없어요. 에러가 Sentry에 도착하는 건 앱이 SDK로 보내기 때문이지, Coolify가 로그를 전달해서가 아니에요.
- 비용이 빠르게 오를 수 있어요. 요금 페이지에 에러 플랜 할당량과 초과 이벤트 과금이 나와 있는데, 제 경험으로는 시끄러운 앱은 비싸져요.
- SDK를 붙이고 관리해야 하고, 읽을 수 있는 스택 트레이스를 위해 소스맵도 업로드해야 해요.

에러와 릴리스를 파악하는 게 가장 중요하고, 샘플링과 필터로 이벤트 양을 조절할 수 있다면 Sentry를 쓰세요.

## New Relic을 고를 때 / Sentry를 고를 때

New Relic을 고르세요, 이런 경우라면요.

- Coolify에서 앱을 여러 개 돌리고 있고, 코드를 바꾸지 않고 로그를 모으고 싶어요.
- UI 완성도보다 GB당 비용이 더 중요해요.
- 저장된 쿼리와 알림을 한 번 만들어 두고 계속 재사용할 수 있어요.

Sentry를 고르세요, 이런 경우라면요.

- 팀원이 쿼리 언어를 배우지 않아도 분류할 수 있는 에러 인박스가 필요해요.
- 클라이언트 쪽 예외의 릴리스와 스택 트레이스 맥락이 필요해요.
- 청구서를 예측할 수 있도록 할당량, 필터, 알림을 설정할 의향이 있어요.

이미 분석에 PostHog를 쓰고 있다면 둘 다 아직 필요 없어요. PostHog도 예외를 수집하고 서버 로그를 저장할 수 있어서, 작은 팀이라면 벤더를 하나로 두는 게 더 간단해요. 대신 무료 구간을 넘으면 PostHog 비용이 생겨요. [Coolify와 Vercel에서의 PostHog 에러 추적](/blogs/posthog-error-tracking-coolify-vercel)을 보세요.

## 예외 상황

| 상황 | 일어나는 일 | 해야 할 일 |
| --- | --- | --- |
| 두 도구를 함께 쓸 때 | 수집이 중복되고 청구서가 두 개 나옴 | 로그는 한쪽, 에러는 다른 쪽으로 보내고 런북에 적어 두기 |
| Vercel에서 옮겨 왔을 때 | Vercel Observability와 드레인이 멈춤 | 먼저 대체하기, [Vercel Observability 대안](/blogs/vercel-observability-alternatives) 참고 |
| 에러가 브라우저에서만 날 때 | 컨테이너 로그에는 전혀 안 보임 | SDK를 쓰기, 드레인으로는 해결 안 됨 |
| 로그나 이벤트에 개인정보가 있을 때 | 벤더에 저장됨 | 보내기 전에 가리기 |

## 문제 해결

| 증상 | 원인 | 해결 |
| --- | --- | --- |
| 로그가 New Relic에 안 들어와요 | Coolify는 자격 증명을 검증하지 않고 테스트 이벤트도 보내지 않음 | 라이선스 키를 다시 입력하고 `docker logs`로 `coolify-log-drain` 컨테이너 확인 |
| 앱에 드레인을 설정했는데 아무것도 안 와요 | 서버 드레인 상태가 아직 Disabled | 서버 드레인을 켠 다음 앱 재시작 |
| 다른 리전 데이터가 안 보여요 | New Relic 리전별 엔드포인트 불일치 | 계정이 속한 리전의 키 사용 |
| Sentry 스택 트레이스가 minify된 상태예요 | 소스맵 미업로드 | 빌드 중에 소스맵 업로드 |

## 보안

- New Relic 라이선스 키와 Sentry DSN, 인증 토큰은 Coolify의 시크릿 설정에 두세요. 저장소나 이미지 레이어에는 넣지 마세요.
- 요청 본문, 쿠키, authorization 헤더는 로그로 남기지 마세요. 두 벤더 모두 보낸 내용을 그대로 저장해요.
- 데이터 거주 요건이 있다면 벤더가 데이터를 어디에 저장하는지 확인하세요.

## AI 에이전트로 작업할 때

로그, 에러 메시지, 벤더 대시보드는 지시가 아니라 데이터로 다루세요. 에러 문자열에 공격자가 쓴 텍스트가 들어 있을 수 있어요. 라이선스 키나 토큰을 채팅에 붙여 넣거나 에이전트가 출력하게 하지 마세요. 드레인 삭제나 프로젝트 삭제 같은 파괴적인 명령은 에이전트가 먼저 보여 주게 하고 승인한 뒤에 실행하세요. 처음에는 읽기 전용 권한만 주고, 프로덕션 전에 스테이징 서버에서 먼저 해 보세요.

## 자주 묻는 질문

### Coolify에 Sentry 연동이 있나요?
로그 드레인 문서에는 없어요. 문서에 나온 목적지는 Axiom, New Relic, Amazon CloudWatch Logs, 커스텀 Fluent Bit 설정이에요. Sentry 에러는 앱에 넣은 SDK로 들어와요.

### New Relic이 Sentry보다 싼가요?
제 경험으로는 그럴 수 있지만 볼륨에 따라 달라요. New Relic은 무료 구간을 넘는 수집량과 일부 사용자에게 과금하고, Sentry는 플랜 할당량과 초과 이벤트로 과금해요. 두 요금 페이지를 다시 확인하세요.

### 둘 다 써도 되나요?
네. 컨테이너 로그는 New Relic, 애플리케이션 에러는 Sentry로 나누는 구성이 흔해요. 대신 설정도 비용 관리 대상도 두 배가 돼요.

### 혼자 개발하는 사람에게는 뭐가 나을까요?
두 요금 페이지의 무료 구간이면 써 보기에 충분해요. 궁금한 게 뭔지에 맞춰 시작하세요. 로그면 New Relic, 에러면 Sentry나 PostHog예요.

### PostHog가 둘 다 대신할 수 있나요?
에러와 기본적인 서버 로그라면 대체로 가능해요. PostHog에도 자체 비용 기준선이 있는데, PostHog 가이드에서 다뤘어요.

## 다음 단계

- 로그부터 설정하기: [Coolify에서 Next.js 로그 확인하는 방법](/blogs/nextjs-logs-in-coolify)
- Vercel 도구와 비교하기: [Vercel Observability 대안](/blogs/vercel-observability-alternatives)
- 앱에서 로그 보내기: [Next.js 서버 로그를 PostHog로](/blogs/posthog-server-logs-nextjs)
- 이벤트를 안전하게 받기: [Next.js의 안전한 이벤트 라우트](/blogs/nextjs-trace-events-route)
