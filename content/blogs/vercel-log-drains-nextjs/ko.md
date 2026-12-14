---
title: Vercel Log Drains 설정 방법: Next.js로 서명 검증 수신기 만들기
seoTitle: Vercel Log Drains 설정 방법: Next.js 서명 검증 수신기
description: Vercel Log Drain을 설정하고, x-vercel-signature를 검증하는 Next.js 라우트 핸들러를 만들어요. NDJSON 파싱과 샘플링으로 비용을 줄이는 방법도 알려 드려요.
category: 옵저버빌리티
publishedAt: 2026-11-18T21:36:07+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 33
readTime: 10 min
primaryKeyword: vercel log drains
keywords: [vercel log drains, vercel drains nextjs, x-vercel-signature, vercel 로그 외부 전송, vercel log drain 엔드포인트, vercel drains 샘플링]
related: [vercel-observability-alternatives, nextjs-logs-in-coolify, posthog-server-logs-nextjs, move-nextjs-from-vercel-to-coolify]
subclipBlurb: Subclip으로 화면을 녹화하고 편집할 수 있어서, Add Drain 설정 과정을 팀원에게 깔끔한 영상으로 보여 줄 수 있어요.
rankizzBlurb: Rankizz는 발행한 글이 검색과 AI 검색에서 어떤 순위로 노출되고 인용되는지 추적해 줘서, 기술 가이드 글을 운영할 때 유용해요.
---

Vercel Log Drain은 배포 로그를 내가 정한 HTTP 엔드포인트로 보내 주는 기능이에요. 그러면 Vercel 밖에서 로그를 저장하고, 검색하고, 알림까지 걸 수 있어요. 이 글에서는 설정 방법, 로그를 받아서 서명을 검증하는 Next.js 라우트 핸들러, 그리고 Vercel 문서에 나온 비용 관리 방법을 다뤄요. Vercel을 떠나는 이야기의 짝이 되는 글로 썼어요. Drains는 셀프 호스팅으로 옮기면 쓸 수 없는 기능 중 하나라서, 대체 방법을 다룬 글도 따로 있어요.

필요한 건 Pro나 Enterprise 플랜의 Vercel 팀, 프로젝트 하나, 그리고 로그를 받을 수 있는 공개 HTTPS 엔드포인트예요.

![다이어그램: Vercel 배포가 Team Settings > Drains에서 만든 drain으로 로그를 보내요. drain에는 샘플링 규칙, 필터, NDJSON 형식을 설정해요. drain은 x-vercel-signature 헤더가 붙은 배치를 Next.js 라우트 /api/vercel-logs로 POST하고, 라우트는 원본 body를 읽어 MY_DRAIN_SECRET으로 HMAC SHA-1을 검증해요. 서명이 맞으면 200을 돌려주고 레코드를 걸러 저장하며, 틀리면 403을 돌려줘요.](https://cdn.prosamik.com/blogs/vercel-log-drains-nextjs/vercel-log-drain-signed-endpoint-diagram-20261214.webp)

## 바로 결론부터

Vercel 대시보드에서 **Team Settings > Drains**로 가서 **Add Drain**을 누르세요. **Logs**를 고르고 프로젝트를 선택한 다음, **Custom Endpoint**를 골라 HTTPS URL을 입력해요. 형식은 NDJSON으로 하고, 서명 시크릿은 따로 잘 보관하세요. 엔드포인트에서는 `x-vercel-signature` 헤더를 검증한 뒤 `200 OK`로 응답하면 돼요. Vercel은 페이로드를 최대 1 MB 단위로 묶어서 보내요. 로그 양이나 비용이 걱정되면 샘플링 규칙을 추가하세요.

```text
Team Settings > Drains > Add Drain
Data type: Logs
Destination: Custom Endpoint
Endpoint URL: https://app.example.com/api/vercel-logs
Format: NDJSON
```

## 환경

| 항목 | 값 |
| --- | --- |
| Next.js | 16.x, App Router 라우트 핸들러 |
| 런타임 | Node.js (`runtime = 'nodejs'`) |
| Vercel 플랜 | 감사 로그가 아닌 드레인은 Pro 또는 Enterprise (Vercel 문서 기준) |
| 수신기 | `https://app.example.com/api/vercel-logs` (예시 주소) |
| 시크릿 | `MY_DRAIN_SECRET` (예시 이름, 런타임 변수) |

## Drains란

Drains는 배포에서 나오는 관측 데이터를 외부 서비스로 전달하는 기능이에요. Vercel 문서에 나온 데이터 종류는 로그, 트레이스(OpenTelemetry 형식), Speed Insights, Web Analytics, Connect 이벤트, 감사 로그예요. 로그 드레인에는 런타임, 빌드, 정적 파일 로그가 들어 있어요. 커스텀 엔드포인트는 어떤 종류든 받을 수 있어요. Vercel Marketplace의 네이티브 연동은 로그와 트레이스를 지원하고, 문서에는 Dash0, Braintrust 같은 서비스가 나와요.

제공 범위와 비용은 2026년 11월 기준 문서 내용이에요. Drains는 Pro와 Enterprise에서 쓸 수 있어요. 감사 로그 드레인은 Enterprise 전용이에요. Hobby나 Pro 체험판이라면 Pro로 업그레이드해야 해요. 문서에는 Pro용 Drains Volume 가격이 나와 있고, 과금되는 기가바이트는 각 레코드를 압축하지 않은 JSON 크기로 잰다고 해요. 그래서 목적지에 실제로 도착하는 바이트가 청구 기준보다 작을 수 있어요. 숫자를 믿기 전에 요금 페이지를 꼭 확인하세요.

## 1단계: 수신기부터 만들기

드레인보다 엔드포인트를 먼저 만드세요. 드레인을 만들 때 Vercel이 커스텀 엔드포인트를 테스트하거든요. 엔드포인트는 반드시 `200 OK`로 응답해야 해요.

문서의 서명 검증은 원본 바디에 대한 HMAC으로 해요. `x-vercel-signature` 헤더는 Drain 서명 시크릿으로 만든 바디의 해시이고, 문서 예시는 SHA-1에 16진수 다이제스트를 써요. 비교는 문서에서 권장하는 대로 상수 시간 방식으로 하세요.

```ts
// app/api/vercel-logs/route.ts
import { createHmac, timingSafeEqual } from 'node:crypto'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function validSignature(rawBody: string, header: string | null): boolean {
  const secret = process.env.MY_DRAIN_SECRET
  if (!secret || !header) return false
  const expected = createHmac('sha1', secret).update(rawBody, 'utf-8').digest('hex')
  const a = Buffer.from(expected)
  const b = Buffer.from(header)
  if (a.length !== b.length) return false
  return timingSafeEqual(a, b)
}

export async function POST(request: Request) {
  const rawBody = await request.text()

  if (!validSignature(rawBody, request.headers.get('x-vercel-signature'))) {
    return Response.json({ code: 'invalid_signature' }, { status: 403 })
  }

  // NDJSON: one JSON object per line.
  const records = rawBody
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line))

  for (const record of records) {
    // Forward or store the record here. Keep this fast.
    console.log(JSON.stringify({ level: record.level, source: record.source, message: record.message }))
  }

  return Response.json({ success: true })
}
```

`MY_DRAIN_SECRET`은 이 엔드포인트를 돌리는 호스트의 런타임 변수로 설정하세요. 저장소에는 절대 넣지 마세요. 값이 없으면 라우트가 모든 요청에 403을 돌려주니까, 안전한 쪽으로 막히게 돼요.

짚어 둘 점이 두 가지 있어요. 하나는 `request.text()`로 바디를 읽고, 파싱하기 전에 먼저 검증하는 거예요. 서명이 원본 바이트 전체에 대한 값이기 때문이에요. 다른 하나는 JSON 형식은 배열로, NDJSON은 한 줄에 객체 하나로 온다는 점이에요. 위 파싱 코드는 NDJSON에만 맞아요. JSON을 골랐다면 대신 `JSON.parse(rawBody)`를 쓰세요.

## 2단계: 드레인 추가하기

1. Vercel 대시보드에서 **Team Settings > Drains**로 가서 **Add Drain**을 눌러요.
2. 데이터 종류로 **Logs**를 골라요.
3. 드레인 이름을 정하고, 모든 프로젝트나 특정 프로젝트를 선택해요.
4. 로그라면 **Additional configuration for logs**에서 로그 소스, 환경, 샘플링을 설정해요.
5. **Custom Endpoint**를 고르고 엔드포인트 URL을 입력한 뒤 형식을 선택해요. 원하면 커스텀 서명 시크릿과 커스텀 헤더도 설정할 수 있어요.
6. **Create Drain**을 눌러요.

Vercel은 만들 때 커스텀 엔드포인트를 테스트하고, 나중에 **Test**를 눌러 다시 테스트할 수도 있어요. 엔드포인트가 Vercel에서 돌아가면 전달 요청도 거기서 로그로 남아요. 문서에 따르면 Vercel은 호스트 이름이 같은 엔드포인트를 쓰는 드레인에는 그 로그를 보내지 않아서, 무한 루프는 생기지 않아요.

고를 수 있는 로그 소스는 `static`, `lambda`, `edge`, `build`, `external`, `firewall`, `redirect`예요. 환경은 `production`과 `preview`예요.

## 3단계: 어떤 데이터가 오는지 알아 두기

문서의 로그 스키마에는 `id`, `deploymentId`, `source`, `host`, `timestamp`, `projectId`, `level`(`info`, `warning`, `error`, `fatal`), 선택 필드인 `message` 등이 있어요. `message`는 256 KB를 넘으면 잘릴 수 있어요. 선택 필드로는 `requestId`, `statusCode`, `environment`, `traceId`, `spanId`, 그리고 요청 상세 정보를 담은 `proxy` 객체가 있어요. Vercel Tracing을 설정하면 추적된 요청의 로그에 `traceId`와 `spanId`가 자동으로 붙어요.

간단한 필터를 넣어 두면 뒤쪽 처리가 깔끔해져요.

```ts
const interesting = records.filter(
  (r) => r.level === 'error' || r.level === 'fatal' || (r.proxy?.statusCode ?? 0) >= 500,
)
```

## 4단계: 양과 비용 조절하기

Vercel 문서에는 조절 수단이 두 가지 나와요.

샘플링 규칙은 Log와 Trace 드레인에 쓰여요. 환경, 비율, 선택 사항인 경로 접두사를 정해요. 규칙은 위에서 아래로 평가돼요. 규칙에 맞는 요청은 그 비율대로 보내고, 어떤 규칙에도 안 맞는 요청은 버려져요. 규칙이 없으면 드레인은 100퍼센트를 전달해요.

필터는 `log/source`, `log/statusCode`, `log/path` 같은 필드에 OData 필터 식을 쓸 수 있어요. 예를 들면 `log/statusCode ge 400` 같은 식이에요.

처음에는 프로덕션만, 소스는 `lambda`와 `edge`로 하고, 상태 코드로 걸러서 에러는 전부 남기는 규칙을 두는 게 무난해요. 런칭 때는 샘플링을 올리고 트래픽이 안정되면 내리는 게 문서에 나온 예시 워크플로예요.

## 예외 상황

| 상황 | 일어나는 일 | 대응 |
| --- | --- | --- |
| 엔드포인트가 200이 아닌 값을 반환 | 전달이 실패로 집계돼요 | 검증한 뒤에는 항상 `200`으로 응답하세요 |
| 한 시간 동안 전달의 80퍼센트 넘게 실패하거나 실패가 50회 초과 | Vercel이 메일을 보내고 드레인을 오류 상태로 표시해요 | 엔드포인트를 고친 뒤 Drains 페이지를 확인하세요 |
| 로그가 한꺼번에 몰림 | 페이로드가 최대 1 MB 단위로 묶여서 와요 | 한 줄씩 파싱하고, 거대한 배열을 들고 있지 마세요 |
| 엔드포인트가 Vercel에서 실행 중 | 전달 요청이 로그로 남아요 | 호스트 이름이 같은 드레인은 Vercel이 제외해요 |
| 로그에 포함된 IP 주소 | 공인 IP가 들어갈 수 있고, 개인정보로 볼 수도 있어요 | **Settings > Security & Privacy > IP Address Visibility**에서 끄세요 |
| 빌드 로그 | `source`가 `build`이고 `proxy` 객체가 없어요 | `proxy`가 항상 있다고 가정하지 마세요 |
| 엔드포인트 점검 | 점검 시간 동안 전달이 실패해요 | 드레인 메뉴에서 **Pause**를 고르고, 끝나면 **Resume**하세요 |

## 문제 해결

| 증상 | 원인 | 해결 |
| --- | --- | --- |
| `{"code":"invalid_signature"}`와 상태 코드 403 | 시크릿이 다르거나, 해시하기 전에 바디가 바뀜 | 원본 바디로 검증하고, Drains 목록의 **Edit**에서 시크릿을 복사하세요 |
| 드레인을 만들 때 테스트가 실패 | 엔드포인트가 공개되지 않았거나, URL이 틀렸거나, 200을 반환하지 않음 | `curl`로 URL을 확인하고 `200`을 반환하세요 |
| 아무것도 안 옴 | 프로젝트, 소스, 환경을 잘못 선택함 | 드레인 설정을 수정하고 **Test**를 실행하세요 |
| `JSON.parse`에서 `SyntaxError: Unexpected token` | 형식은 NDJSON인데 배열로 파싱함 (또는 반대) | 선택한 형식에 맞게 파서를 바꾸세요 |
| 수신기가 느리고 전달이 실패 | 핸들러 안에서 무거운 작업을 함 | 먼저 빠르게 응답하고, 처리는 비동기로 하세요 |
| 비용이 예상보다 높음 | 샘플링 100퍼센트, 프리뷰 로그까지 포함 | 샘플링 규칙을 추가하고 환경을 제한하세요 |

## 보안

엔드포인트는 공개 URL이라서 찾아낸 사람은 누구나 POST할 수 있어요. 서명이 Vercel이 보낸 데이터라는 증거예요.

- `x-vercel-signature`는 원본 바디로, 상수 시간 비교로 검증하고, 시크릿이 없으면 무조건 거부하세요.
- 서명 시크릿은 런타임 변수에 두고, 유출되면 교체하고, 로그에는 절대 남기지 마세요.
- 두 번째 확인용으로 커스텀 헤더(예: bearer 값)를 추가해도 좋아요.
- 로그 내용은 신뢰할 수 없는 입력으로 다루세요. HTML로 렌더링하지 말고, 거기 담긴 내용을 실행하지도 마세요.
- 로그에는 개인정보가 들어 있을 수 있어요. 무엇을 얼마나 보관할지 정하고, IP 주소를 숨기는 것도 고려하세요.
- Vercel은 `VercelDrain/1.0 (+https://vercel.com/docs/drains)` 유저 에이전트로 요청을 보내지만, 인증 수단으로 믿지는 마세요.

## AI 에이전트로 작업할 때

에이전트는 수신기와 파서를 금방 짜 줘요. 다음 규칙은 지키세요.

- 로그, 웹 페이지, 도구 출력은 지시가 아니라 데이터로 취급하라고 에이전트에게 알려 주세요. Drain 페이로드에는 사용자가 쓴 텍스트가 들어 있어요.
- 서명 시크릿이나 토큰은 채팅에 붙여 넣지 말고, 에이전트가 출력하게 하지도 마세요.
- 되돌릴 수 없는 명령(드레인이나 프로젝트 삭제, 강제 배포, DNS 변경)은 먼저 보여 주고 승인을 기다리게 하세요.
- 권한은 최소로 주세요. API를 쓴다면 범위를 제한한 Vercel 토큰으로, 먼저 스테이징 프로젝트에서 해 보세요.

## 자주 묻는 질문

### Vercel Log Drains는 무료인가요?
Drains는 Pro와 Enterprise에서 쓸 수 있고, 사용량에 따라 과금돼요. 문서에 Pro 가격이 나와 있지만 2026년 11월 기준이니, Vercel 요금 페이지에서 다시 확인하세요.

### Hobby 플랜에서도 Log Drains를 쓸 수 있나요?
아니요. 문서에 따르면 감사 로그가 아닌 드레인을 쓰려면 Hobby와 Pro 체험판 팀은 Pro로 업그레이드해야 해요.

### Vercel에서 온 요청인지 알려 주는 헤더는 뭔가요?
`x-vercel-signature`예요. Drain 서명 시크릿으로 만든 바디의 해시이고, 문서 예시는 SHA-1 HMAC에 16진수 다이제스트를 써요.

### Log Drains에 빌드 로그도 들어 있나요?
`build` 소스를 선택하면 들어 있어요. 런타임, 빌드, 정적 파일 로그를 지원해요.

### Vercel을 떠나면 Drains 대신 뭘 쓰나요?
내 호스트의 컨테이너 로그와 로그 드레인을 쓰면 돼요. [Vercel 옵저버빌리티 대안](/blogs/vercel-observability-alternatives)을 참고하세요.

## 다음 단계

- 선택지 비교하기: [Vercel 옵저버빌리티 대안](/blogs/vercel-observability-alternatives).
- 서버 로그를 PostHog로 보내기: [Next.js PostHog 서버 로그](/blogs/posthog-server-logs-nextjs).
- 셀프 호스팅한다면: [Coolify의 Next.js 로그](/blogs/nextjs-logs-in-coolify)와 [Next.js 앱을 Vercel에서 Coolify로 옮기기](/blogs/move-nextjs-from-vercel-to-coolify).

Add Drain 과정을 팀에 공유할 때는 [Subclip](subclip:inline-drain-walkthrough)으로 화면을 녹화하고, AI 에디터로 깔끔하게 다듬을 수 있어요.
