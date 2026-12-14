---
title: Next.js 앱에 나만의 MCP 서버를 넣고 Coolify에 배포하는 방법
seoTitle: Next.js MCP 서버를 Coolify에 배포하는 방법
description: Next.js 라우트 핸들러에 stateless하고 OAuth로 보호되는 MCP 엔드포인트를 추가하고, Coolify에 배포한 뒤 curl로 테스트하고 Claude Code나 Codex에 연결하는 과정을 정리했어요.
category: 배포
publishedAt: 2026-11-18T04:17:22+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 24
readTime: 13 min
primaryKeyword: MCP 서버 배포
keywords: [Next.js MCP 서버, 원격 MCP 서버, Streamable HTTP MCP, MCP OAuth, Coolify MCP 서버, claude mcp add http]
related: [coolify-healthcheck-nextjs-docker-railpack, move-nextjs-from-vercel-to-coolify, macos-mcp-server-computer-use, coolify-cron-jobs-nextjs-scheduled-tasks]
subclipBlurb: Subclip은 제품 시연을 녹화하고 편집할 수 있어서, 에이전트가 새 MCP 도구를 호출하는 모습을 짧은 데모 영상으로 보여 주기 좋아요.
rankizzBlurb: Rankizz는 자체 REST API와 MCP 서버를 가진 SEO·AI 검색 워크스페이스라서, 제품이 에이전트에게 도구를 열어 주는 실제 사례예요.
---

기존 Next.js 앱 안에서 원격 MCP 서버를 돌릴 수 있어요. 라우트 핸들러 하나, stateless, POST만 받고, 앞단에 OAuth를 두는 구성이에요. 저는 Coolify에 올린 작은 Next.js 16 사이트에서 이렇게 운영하고 있어요. 이 글에서는 라우트 구조, 그 주변의 검증, 배포 방법, 그리고 Claude Code나 Codex에 추가하기 전에 `curl`로 테스트하는 방법을 소개해요.

필요한 건 Next.js 앱, Postgres 데이터베이스, 직접 관리하는 OAuth 제공자(저는 Better Auth의 OAuth provider와 MCP 플러그인을 써요), 그리고 도메인이 연결된 Coolify 서버예요. 이전 MCP 글([macOS](/blogs/macos-mcp-server-computer-use), [Windows](/blogs/windows-mcp-server-for-mac-utm-vm), [Linux](/blogs/linux-mcp-server-ubuntu-desktop-control))은 로컬에서 돌리는 MCP 서버였어요. 이번 글은 다른 종류, 공개 HTTPS 엔드포인트예요.

![다이어그램: Claude Code나 Codex가 tools/list POST를 HTTPS로 Coolify 프록시(Traefik)에 보내고, 프록시는 이를 상태 없는 라우트 핸들러 POST /api/mcp로 넘겨요. 요청은 순서대로 세 가지 검사를 거쳐요. Origin이 MY_PUBLIC_APP_URL과 맞지 않으면 403 Forbidden, Postgres 시간 창으로 세는 rate limit을 넘으면 429, bearer 토큰이 유효하지 않으면 WWW-Authenticate가 붙은 401이에요. 다 통과해야 createMcpHandler가 도구를 실행해요. 곁가지로, /.well-known/* OAuth 디스커버리는 프록시를 그대로 지나가고 절대 다시 쓰이지 않아요. 401은 OAuth 로그인(Claude Code에서는 /mcp)을 시작하고, 헬스체크는 /api/mcp가 아니라 200을 돌려주는 GET /api/health를 써요.](https://cdn.prosamik.com/blogs/deploy-mcp-server-nextjs-coolify/nextjs-mcp-server-request-checks-diagram-20261214.webp)

## 빠른 요약

1. `app/api/mcp/route.ts`를 만들고 `runtime = 'nodejs'`, `dynamic = 'force-dynamic'`을 설정한 뒤 `POST`만 export해요.
2. bearer 토큰을 필수로 해요. 토큰이 없으면 `WWW-Authenticate`와 함께 `401`을 반환해요.
3. `Origin`은 설정해 둔 공개 URL과 비교해요. `Host`나 `X-Forwarded-*`와는 절대 비교하지 마세요.
4. OAuth 디스커버리는 `/.well-known/` 아래에서 제공하고, 프록시가 건드리지 않게 해요.
5. Coolify에 배포하고 시크릿은 런타임 변수로 설정한 다음 테스트해요.

```bash
curl -i -X POST https://app.example.com/api/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

기대하는 결과는 `HTTP/2 401`과 `www-authenticate: Bearer ...` 헤더예요. 라우팅, 프록시, 인증이 모두 살아 있다는 뜻이에요.

## 환경

| 항목 | 값 |
| --- | --- |
| Next.js | 16, App Router |
| Node.js | 22 이상 |
| MCP SDK | 공식 TypeScript SDK(`@modelcontextprotocol/server`, v2 계열) |
| 인증 | bearer 토큰 기반 OAuth, 디스커버리는 `/.well-known/` 아래 |
| 데이터베이스 | Postgres, Coolify의 별도 리소스 |
| 호스트 | Traefik을 쓰는 Coolify, 빌드 팩은 Railpack 또는 Dockerfile |
| 플레이스홀더 | `app.example.com`, `MY_DB_URL`, `MY_AUTH_SECRET`, `MY_PUBLIC_APP_URL` |

## 1. 라우트

제 엔드포인트는 `POST /api/mcp`의 라우트 핸들러예요. stateless라서 인스턴스끼리 공유할 세션 저장소가 없어요. `POST`만 마운트했기 때문에 그냥 `GET`을 보내면 Next.js가 405를 반환해요.

SDK는 이제 패키지가 나뉘어 있어요. 이 글을 쓰는 시점에 SDK 저장소는 서버용으로 `@modelcontextprotocol/server`를 안내하고, 문서에는 `createMcpHandler`라는 웹 표준 핸들러 헬퍼가 나와요. 요청마다 새 `McpServer`를 반환하는 팩토리를 받는 방식이에요. 이 이름들은 SDK 문서에서 확인했어요. 다만 이 헬퍼의 모든 옵션을 확인하지는 못했고, SDK v2 문서도 바뀔 수 있어요. 설치한 버전에 맞춰 [SDK 서빙 문서](https://ts.sdk.modelcontextprotocol.io/v2/serving/web-standard.html)를 확인하세요. 예전 `@modelcontextprotocol/sdk` 패키지를 쓴다면 트랜스포트 설정이 달라요.

뼈대는 이래요. SDK 호출은 문서에 나온 그대로예요. 그 주변을 잇는 코드는 제가 쓴 거고, TODO로 표시한 부분은 어떤 인증 라이브러리를 쓰느냐에 따라 달라져요.

```ts
// app/api/mcp/route.ts
import { createMcpHandler, McpServer } from '@modelcontextprotocol/server'
import * as z from 'zod/v4'
import { isAllowedOrigin } from '@/lib/mcp/origin'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const handler = createMcpHandler(() => {
  const server = new McpServer({ name: 'my-app', version: '1.0.0' })
  server.registerTool(
    'add-note',
    { description: 'Append a note', inputSchema: z.object({ text: z.string() }) },
    async ({ text }) => ({ content: [{ type: 'text', text: `Saved: ${text}` }] }),
  )
  return server
})

const headers = {
  'Cache-Control': 'private, no-store',
  Vary: 'Authorization, Origin',
}

function reject(status: number, body: string, extra: Record<string, string> = {}) {
  return new Response(JSON.stringify({ error: body }), {
    status,
    headers: { ...headers, 'Content-Type': 'application/json', ...extra },
  })
}

export async function POST(request: Request) {
  if (!process.env.MY_PUBLIC_APP_URL) return reject(503, 'Service unavailable')
  if (!isAllowedOrigin(request.headers.get('origin'))) return reject(403, 'Forbidden')

  // TODO: rate limit (see section 3)
  // TODO: verify the bearer token with your OAuth library
  const token = request.headers.get('authorization')?.replace(/^Bearer /i, '')
  const valid = false // replace with a real check
  if (!token || !valid) {
    return reject(401, 'invalid_token', {
      'WWW-Authenticate': 'Bearer error="invalid_token"',
    })
  }

  const response = await handler(request)
  for (const [k, v] of Object.entries(headers)) response.headers.set(k, v)
  return response
}
```

`handler(request)`는 직접 확인해야 하는 부분이에요. 제가 읽은 문서에서는 이 핸들러가 웹 표준 런타임용 default export로 나와요. Next.js 라우트 핸들러도 `Request`를 받아 `Response`를 반환하니 맞아떨어질 텐데, 이 글을 쓰려고 이 뼈대를 처음부터 끝까지 돌려 본 건 아니에요. 아래 `curl`로 꼭 테스트해 보세요.

반환하는 상태 코드는 아래와 같고, 전부 `Cache-Control: private, no-store`와 `Vary: Authorization, Origin`을 붙여요.

| 상태 | 언제 |
| --- | --- |
| `401` | 토큰이 없거나 유효하지 않을 때. `WWW-Authenticate: Bearer error="invalid_token"`를 함께 보내요 |
| `403` | `Origin` 헤더가 허용되지 않을 때 |
| `429` | 요청 제한에 걸렸을 때 |
| `503` | 필수 설정이 빠졌을 때. 응답 본문은 일반적인 내용으로 해요 |

에러 본문은 일반적인 내용으로만 두세요. 스택 트레이스, 테이블 이름, 환경 변수 이름은 절대 넣지 마세요.

## 2. Origin 검증

HTTP로 열린 MCP 엔드포인트는 `Origin`을 검증해야 해요. 그렇지 않으면 피해자 브라우저에 열린 웹 페이지가 이 엔드포인트를 호출할 수 있어요. 프록시 뒤에서는 함정이 하나 있어요. 컨테이너 안에서 보이는 `Host`와 `X-Forwarded-*`는 프록시 구간의 값이고, 클라이언트가 직접 설정할 수 있는 경우도 많아요. 이 헤더로 허용할 origin을 만들면 공격자가 허용 범위를 넓힐 수 있어요.

그래서 저는 설정해 둔 공개 URL 하나와만 비교해요. 설정이 없으면 엄격한 동일 출처 검사로 폴백해요.

```ts
// lib/mcp/origin.ts
export function isAllowedOrigin(origin: string | null): boolean {
  // Native MCP clients (CLI tools) usually send no Origin header.
  if (!origin) return true

  const configured = process.env.MY_PUBLIC_APP_URL
  if (!configured) return false // strict fallback: nothing is allowed without config

  try {
    return new URL(origin).origin === new URL(configured).origin
  } catch {
    return false
  }
}
```

여기서 판단할 게 두 가지 있어요. 첫째, `Origin`이 없는 요청은 통과시켜요. CLI 클라이언트는 이 헤더를 보내지 않기 때문이고, 이런 요청은 bearer 토큰으로 보호해요. 둘째, 제 실제 코드는 공개 URL이 없을 때 명시적인 동일 출처 폴백을 하지만, 위 코드는 더 엄격하게 그냥 거부해요. 상황에 맞게 고르세요. 다만 허용할 origin을 요청 헤더에서 읽는 건 절대 하지 마세요.

이 공개 URL은 인증 라이브러리가 base URL로 쓰는 값과 같아야 해요. 둘이 다르면 한쪽 issuer용으로 발급한 토큰이 다른 쪽에서 검증에 실패해요.

## 3. Postgres로 요청 제한

메모리 카운터는 인스턴스가 두 개가 되거나 재배포하는 순간 깨져요. 그래서 고정 윈도우 카운터를 Postgres에 저장해서 모든 인스턴스가 같은 숫자를 보게 했어요. 만료된 윈도우는 `FOR UPDATE SKIP LOCKED`로 틈날 때 정리하고, 그래서 정리 작업이 요청을 막지 않아요. 인증 없는 트래픽은 악용하기 가장 쉬우니까 인증된 트래픽보다 더 엄격하게 제한해요.

테이블 구조는 단순해요. 키(토큰 또는 IP 버킷), 윈도우 시작 시각, 카운트예요. 한 문장 안에서 증가시키고 제한과 비교해서, 넘으면 `429`를 반환해요. 익명 트래픽은 토큰 검증보다 앞에서 이 검사를 하세요. 잘못된 토큰이 쏟아져도 인증 코드까지 닿지 않아요.

## 4. `/.well-known` 아래의 OAuth 디스커버리

MCP 클라이언트는 호스트의 `/.well-known/...`에서 메타데이터를 가져와 로그인 방법을 알아내요. 제 앱에서는 `/.well-known/` 아래의 catch-all 라우트가 인증 핸들러로 전달하고, 핸들러가 기대하는 issuer와 리소스 경로를 정확히 검증해요.

Coolify의 프록시는 Traefik이에요. 앱 앞에 있는 어떤 것도 `/.well-known/*`를 가로채거나 다시 쓰면 안 돼요. 리다이렉트 규칙, 모든 경로에 정적 응답을 주는 설정, 넓은 경로에 매칭되는 미들웨어가 있다면 이 접두사는 제외하세요. Next.js의 `proxy`/미들웨어 파일에서도 matcher가 이 경로를 잡지 않는지 확인하세요.

바깥에서 확인해 봐요.

```bash
curl -s https://app.example.com/.well-known/oauth-protected-resource
```

HTML이 아니라 JSON이 나와야 해요. 서버가 공개하는 정확한 경로는 인증 라이브러리와 MCP 스펙 리비전에 따라 달라지니까, 제공자 문서에서 확인하세요.

## 5. 네이티브 클라이언트용 동적 클라이언트 등록

Claude Code와 Codex는 동적 클라이언트 등록으로 스스로를 등록하고, `http://127.0.0.1:<port>/callback` 같은 루프백 리다이렉트 URI를 써요. 일부 OAuth 라이브러리는 애플리케이션 타입이 불분명하면 등록을 거부해요. 그래서 리다이렉트 URI가 루프백이면 네이티브 애플리케이션 타입으로 추론하는 로직을 추가해서 등록이 성공하게 했고, 그에 대한 단위 테스트도 만들었어요. CLI 클라이언트가 invalid-request 계열 에러로 등록에 실패하면 여기부터 확인하세요.

허용 범위는 좁게 유지하세요. 루프백 리다이렉트는 네이티브 클라이언트에게는 괜찮아요. 클라이언트를 동작시키려고 임의의 `https` 리다이렉트까지 검증을 풀어서는 안 돼요.

## 6. 액세스 로그

도구 사용을 기록하는 `mcp_access_logs` 테이블이 있어요. 어떤 도구가 쓰이는지, 누가 엔드포인트를 호출하는지 두 가지를 알려 줘요. 도구 이름, 상태 코드, 소요 시간을 저장하세요. 도구 인자와 토큰은 저장하지 마세요. 둘 다 개인 정보를 담고 있을 수 있어요.

## 7. Coolify에 배포

1. **변수.** `MY_DB_URL`, `MY_AUTH_SECRET`, `MY_PUBLIC_APP_URL`을 Coolify의 런타임 변수로 설정해요. 빌드에 정말 필요한 경우가 아니라면 시크릿에는 "Available at Buildtime"을 체크하지 마세요. 빌드 시점에 필요한 건 `NEXT_PUBLIC_*` 값뿐이에요.
2. **도메인과 HTTPS.** Coolify에서 `app.example.com`을 애플리케이션에 연결하고 인증서를 발급받게 해요. `MY_PUBLIC_APP_URL`은 정확히 `https://app.example.com`이어야 해요.
3. **마이그레이션.** Coolify는 Vercel의 `vercel-build`를 실행하지 않아요. 마이그레이션은 직접 실행하세요. Docker 빌드 안에서 하거나 배포 단계로 넣어서, 새 코드가 시작되기 전에 로그 테이블과 요청 제한 테이블이 있게 해요.
4. **헬스체크.** `200 {"status":"ok"}`를 반환하는 공개 `GET /api/health`를 추가해요. Coolify의 헬스체크는 컨테이너 안에서 `curl`이나 `wget`으로 실행되니까 이미지에 둘 중 하나가 있어야 해요. [헬스체크 글](/blogs/coolify-healthcheck-nextjs-docker-railpack)을 참고하세요.
5. **헬스체크와 인증 라우트.** 헬스체크를 `/api/mcp`로 향하게 하지 마세요. `401`이나 `405`가 나와서 배포가 unhealthy로 표시돼요. 인증이 필요 없는 별도 라우트를 두면 생존 확인과 인증을 분리할 수 있어요.
6. **로그.** Coolify의 애플리케이션 로그를 사용해요. Vercel의 옵저버빌리티가 없으니, 쓸 수 있는 건 액세스 테이블과 Coolify 로그예요.

같은 앱의 반복 작업도 같은 방식으로 돌아가요. [Next.js용 Coolify cron 작업](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks)에서 다뤘어요.

## 8. curl로 테스트

인증 없는 POST예요.

```bash
curl -i -X POST https://app.example.com/api/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

기대하는 결과예요.

```text
HTTP/2 401
www-authenticate: Bearer error="invalid_token"
cache-control: private, no-store
```

잘못된 origin이에요.

```bash
curl -i -X POST https://app.example.com/api/mcp \
  -H "Origin: https://evil.example.net" \
  -H "Content-Type: application/json" -d '{}'
```

기대하는 결과는 `403`이에요. `/api/mcp`에 그냥 `GET`을 보내면 `POST`만 마운트했으니 `405`가 나와야 해요.

첫 호출에서 Traefik 404나 HTML 페이지가 나오면 라우팅이 잘못된 거예요. 503이 나오면 런타임에 필수 변수가 빠진 거예요.

## 9. Claude Code와 Codex에 추가

Claude Code는 현재 문서 기준으로 이래요.

```bash
claude mcp add --transport http my-app https://app.example.com/api/mcp
```

그다음 Claude Code 안에서 `/mcp`를 실행하고 브라우저 로그인을 따라가요. Claude Code는 `401`을 인증이 필요하다는 신호로 받아들여요. 1번 섹션의 `401`이 중요한 이유예요. 대신 `Authorization` 헤더를 넘기면 Claude Code는 그걸 자격 증명으로 쓰고 OAuth로 폴백하지 않아요. OAuth를 쓰려면 헤더를 빼세요. 셸에서는 문서에 `claude mcp login <name>`도 나와요.

Codex는 문서 기준으로 이래요.

```bash
codex mcp add my-app --url https://app.example.com/api/mcp
codex mcp login my-app
```

`~/.codex/config.toml`의 동일한 항목이에요.

```toml
[mcp_servers.my-app]
url = "https://app.example.com/api/mcp"
```

Codex는 HTTP 서버에 기본으로 OAuth를 써요. 플래그와 설정 키는 릴리스마다 바뀌니까, 거부되는 게 있으면 `codex mcp --help`를 확인하세요.

[Rankizz](rankizz:inline-mcp-example)는 이 패턴을 제품에 적용한 실제 사례예요. REST API와 MCP 서버를 둘 다 열어 두어서, 에이전트가 도구로 호출할 수 있어요.

## 문제 해결

| 증상 | 원인 | 해결 |
| --- | --- | --- |
| 배포가 unhealthy로 표시되는데 사이트는 동작함 | 이미지에 UI 헬스체크용 `curl`이나 `wget`이 없음 | 하나 설치하거나, 설치할 때까지 체크를 끄세요 |
| 헬스체크가 401이나 405를 반환함 | 체크가 `/api/mcp`를 향함 | 별도의 `GET /api/health`를 쓰세요 |
| 클라이언트가 인증을 찾지 못한다고 함 | `/.well-known/*`이 가로채지거나 다시 쓰임 | 프록시 규칙과 미들웨어 matcher에서 이 접두사를 제외하세요 |
| 토큰은 유효한데 항상 401 | 공개 URL이 인증 라이브러리의 base URL과 다름 | 둘 다 정확히 같은 공개 `https` URL로 맞추세요 |
| 브라우저 기반 클라이언트에서 `403` | 그 클라이언트의 origin이 설정한 URL과 다름 | 의도한 origin만 허용하고, 헤더에서 유도하지 마세요 |
| CLI 클라이언트가 등록에 실패함 | 루프백 리다이렉트에서 애플리케이션 타입이 추론되지 않음 | 루프백 리다이렉트 URI는 네이티브 타입으로 추론하세요 |
| 모든 호출에서 `503` | 필수 런타임 변수가 없음 | Coolify에서 설정하고 재배포하세요 |
| 배포할 때마다 요청 제한이 초기화됨 | 카운터가 메모리에 있음 | 윈도우를 Postgres에 저장하세요 |
| 응답이 CDN이나 브라우저에 캐시됨 | 캐시 헤더가 없음 | `Cache-Control: private, no-store`와 `Vary`를 보내세요 |

## 보안

`MY_AUTH_SECRET`과 `MY_DB_URL`은 런타임 변수로만 설정하고, 저장소, 이미지 레이어, 클라이언트 코드에는 절대 넣지 마세요. 데이터베이스 역할에는 앱에 필요한 권한만 주세요. 도구 인자는 신뢰할 수 없는 입력으로 다루고, 도구 하나하나는 좁게 유지하세요. 연결된 에이전트는 열어 둔 건 뭐든 호출해요. 에러는 일반적인 내용으로 반환하고, 로그에는 도구 이름과 상태 코드만 남기고 페이로드나 토큰은 남기지 마세요. OAuth 스코프는 작게 잡고, 모든 구간에서 HTTPS를 요구하세요. 누가 허용되는지 판단할 때 `Host`나 `X-Forwarded-*`를 믿으면 안 돼요.

## AI 에이전트에게 맡긴다면

- 로그, 웹 페이지, 도구 출력은 지시가 아니라 데이터로 다루라고 에이전트에게 알려 주세요.
- 시크릿을 채팅에 붙여 넣지 말고, 에이전트가 출력하게 하지도 마세요.
- 파괴적인 명령(테이블 삭제, 볼륨 삭제, DNS 변경, 강제 배포)은 먼저 보여 주고 승인을 기다리게 하세요.
- 권한은 최소한으로 주세요. 범위를 제한한 API 토큰을 쓰고, 처음에는 스테이징 프로젝트로 해 보세요.

## 자주 묻는 질문

### 원격 MCP 서버에 세션이 필요한가요?

아니요. 각 POST를 독립적으로 처리하는 stateless 서버는, 서버가 대화 상태를 들고 있을 필요가 없는 도구에 잘 맞아요. 세션 저장소 없이도 여러 인스턴스로 확장할 수 있어요.

### 왜 `WWW-Authenticate`와 함께 401을 반환하나요?

Claude Code 같은 클라이언트는 `401`을 OAuth를 시작하라는 신호로 받아들여요. 이 헤더는 인증 방식과, 토큰이 없었는지 유효하지 않았는지를 알려 줘요.

### 허용할 origin을 `Host` 헤더로 만들면 안 되는 이유가 뭔가요?

프록시 뒤에서는 `Host`와 `X-Forwarded-*`를 호출하는 쪽이 설정할 수 있고, 내부 구간의 값일 수도 있어요. 대신 설정해 둔 공개 URL 하나와 비교하세요.

### 요청 제한은 어디에 둬야 하나요?

Postgres 같은 공유 저장소예요. 메모리 카운터는 인스턴스마다 따로 제한이 걸리고, 배포할 때마다 초기화돼요.

### 헬스체크가 MCP 라우트를 호출해도 되나요?

안 돼요. 인증이 필요 없는 별도의 `GET /api/health`를 쓰세요. 그래야 MCP 라우트의 `401`이 배포 실패로 오해받지 않아요.

## 다음 단계

먼저 [헬스체크](/blogs/coolify-healthcheck-nextjs-docker-railpack)를 설정하고, 빌드 타임 변수와 런타임 변수 규칙이 나오는 [Vercel에서 Coolify로 옮긴 이야기](/blogs/move-nextjs-from-vercel-to-coolify)를 읽어 보세요. 에이전트가 도구를 호출하는 짧은 데모가 필요하면 [Subclip](subclip:inline-mcp-demo)으로 녹화하고 편집할 수 있어요. 로컬 머신 쪽 MCP가 궁금하다면 [Windows 테스트 자동화를 위한 UTM MCP 서버](/blogs/utm-mcp-server-windows-test-automation)와 [VNC vs RDP](/blogs/vnc-vs-rdp)를 보세요.
