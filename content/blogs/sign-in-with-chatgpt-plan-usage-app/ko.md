---
title: 내 앱에 "ChatGPT로 로그인"과 ChatGPT 요금제 사용량을 붙이는 방법 정리
seoTitle: ChatGPT로 로그인과 ChatGPT 요금제 사용량 앱 연동 계획
description: ChatGPT로 로그인과 ChatGPT 요금제 사용량에 필요한 것을 정리했어요. 파트너 신청, OIDC 엔드포인트, 요금제 스코프, Responses API 제약, iOS 공백, Better Auth 계획까지 담았어요.
category: AI 에이전트
publishedAt: 2026-12-01T02:12:59+05:30
updatedAt: 2026-12-01T02:12:59+05:30
order: 103
readTime: 13 min
primaryKeyword: ChatGPT로 로그인
keywords: [ChatGPT로 로그인, ChatGPT OAuth 앱 연동, ChatGPT 요금제 사용량 앱, 내 앱에서 ChatGPT 구독 쓰기, chatgpt.tokens.use.direct, OpenAI OIDC Better Auth, ChatGPT 로그인 iOS, subscription sharing usage limit]
related: [byok-openrouter-ai-agent-ios-app, mcp-relay-cloudflare-durable-objects, sign-in-with-apple-better-auth-ios-web, app-store-review-ai-app-checklist]
subclipBlurb: Subclip은 AI 영상 편집기를 사용자의 ChatGPT 요금제로 돌릴 수 있도록 "ChatGPT로 로그인"을 신청했어요. 지금도 MCP 서버를 쓰면 ChatGPT와 Claude로 무료 편집이 가능해요.
rankizzBlurb: Rankizz는 AI·인증 가이드가 Google에서 순위가 오르는지, ChatGPT 같은 AI 검색에 인용되는지 추적해요. 웹 앱, REST API, MCP를 제공해요.
---

이 글은 개발 기록이 아니라 계획서예요. "ChatGPT로 로그인"은 사용자가 ChatGPT 계정으로 앱에 로그인하게 해 주는 기능이고, 두 번째 부분인 ChatGPT 요금제 사용량은 사용자의 ChatGPT 사용 한도로 앱 안의 AI 비용을 내게 해 주는 기능이에요. 저 같은 상업용 앱은 둘 다 OpenAI의 승인이 필요해요. 2026년 12월 1일에 OpenAI 관심 양식을 제출했고 아직 답은 없어요. 그래서 여기 있는 건 아무것도 만들지도, 테스트하지도 않았어요.

지금 쓸모 있는 건 사전 조사예요. OpenAI 문서에 무엇이 적혀 있고 무엇이 없는지, 그리고 기존 Better Auth 서버에 어떻게 붙이는지요. 11월 30일에 OpenAI 개발자 문서를 읽고 정리했고, 12월 1일에 같은 문서로 핵심 내용을 다시 확인했어요. 확인하지 못한 부분은 그렇다고 적어 뒀어요. 내용이 금방 낡을 수 있으니, 구현하기 전에 OpenAI 문서를 꼭 다시 확인하세요.

## 빠른 답변

1. **먼저 신청하세요.** OpenAI 문서에 따르면 ChatGPT로 로그인은 "제한적 체험을 통해 선정된 상업 파트너에게만 제공"돼요. 그 외에는 관심 양식을 작성해요. 요금제 사용량은 오픈소스 앱과 일부 비공개 클라이언트가 대상이에요. 유료 앱이나 호스팅 앱이라면 같은 양식에서 함께 요청하세요.
2. **로그인은 표준 OpenID Connect예요.** issuer는 `https://auth.openai.com`, 디스커버리는 `/.well-known/openid-configuration`, PKCE는 S256에 nonce를 써요. Better Auth의 generic OAuth 플러그인을 포함해 어떤 OIDC 클라이언트로도 붙일 수 있어요.
3. **요금제 사용량은 추가 스코프예요.** `resource=https://api.openai.com/v1`와 함께 `offline_access resource.invoke chatgpt.tokens.use.direct`를 요청해요. 사용자는 로그인은 하되 요금제 공유는 거절할 수 있어요.
4. **요청은 사용자의 토큰으로 Responses API에 보내요.** `stream: true`와 `store: false`를 넣고, `temperature`, `max_output_tokens`, `previous_response_id`는 빼고, 호스팅 도구도 쓸 수 없어요. 함수 도구는 돼요.
5. **네이티브 iOS는 문서에 없어요.** 문서에 나온 로컬 플로우는 `127.0.0.1` 루프백 리디렉션을 써요. 제 계획은 앱이 시스템 브라우저 시트로 웹사이트의 로그인을 열고, 자체 세션을 돌려받는 방식이에요.
6. **iOS로 출시한다면 Sign in with Apple도 넣으세요.** ChatGPT는 서드파티 로그인이라 App Store 가이드라인 4.8이 적용돼요.

![다이어그램: iPhone 앱이 ASWebAuthenticationSession으로 웹 로그인을 열고, 웹사이트에는 "ChatGPT로 계속하기" 버튼이 보여요. 둘 다 내 인증 서버로 이어지는데, 이 서버는 chatgpt라는 이름의 Better Auth generic OAuth 제공자로 OIDC, PKCE, nonce를 쓰고, email_verified가 true일 때만 이메일로 계정을 연결해요. 백채널 로그아웃 엔드포인트와 암호화한 요금제 토큰도 있어요. 서버는 OIDC와 요금제 스코프를 위해 auth.openai.com과 통신하고, 사용자의 요금제 토큰으로 api.openai.com/v1/responses를 호출해요. 서버 쪽 AI 실행 서비스는 사용자의 ChatGPT 한도를 써서 크레딧이 0이고, 편집 도구는 휴대폰에서 실행돼요. 전부 OpenAI 승인을 기다리는 중이에요.](https://cdn.prosamik.com/blogs/sign-in-with-chatgpt-plan-usage-app/sign-in-with-chatgpt-plan-20261201.webp)

## 왜 붙이고 싶은가

제 앱 AI Video Editor에는 AI 비용을 내는 방법이 이미 세 가지 있어요. Subclip 크레딧, 사용자의 OpenRouter 키, 그리고 컴퓨터의 Claude나 ChatGPT가 휴대폰 프로젝트를 무료로 편집하게 해 주는 MCP 서버예요. 그런데 "이미 ChatGPT를 결제하고 있으니 그걸로 쓰게 해 주세요"라는 요청이 계속 들어왔어요. 네 번째 방법인 셈이에요.

- **AI 청구서가 두 번 나가지 않아요.** ChatGPT Plus 구독자는 기존 한도로 편집할 수 있고, 그 실행은 크레딧이 하나도 들지 않아요.
- **한 번의 탭으로 로그인해요.** 휴대폰에 ChatGPT 계정이 이미 로그인된 사람이 많아요.
- **키를 붙여 넣을 필요가 없어요.** OpenRouter 키도 되지만 대부분은 갖고 있지 않아요.

단점도 있어요. 전적으로 OpenAI의 승인과 약관에 달려 있고, 제가 통제할 수 있는 게 없어요.

## 문서가 확인해 준 것과 아닌 것

2026년 12월 1일에 OpenAI의 ChatGPT로 로그인 전체 문서(`developers.openai.com/siwc/llms-full.txt`)에서 원문 그대로 인용해 달라고 가져오기 도구에 요청했어요. 결과는 이래요.

| 내용 | 문서에서 확인됐나요? |
|---|---|
| 선정된 상업 파트너 대상 제한적 체험, 그 외는 관심 양식 | 예 |
| 요금제 사용량 스코프 `offline_access resource.invoke chatgpt.tokens.use.direct`, 리소스 `https://api.openai.com/v1` | 예 |
| 요금제 사용량은 오픈소스 파트너와 일부 비공개 클라이언트에 제공 | 예 |
| `auth.openai.com`의 issuer, authorize, token, 디스커버리 엔드포인트 | 예 |
| `S256` PKCE와 매번 새로운 nonce | 예 |
| 기밀 클라이언트는 `client_secret_basic`, 공개 클라이언트는 `none` | 예 |
| 로컬 플로우는 `127.0.0.1` 루프백 리디렉션 ("localhost로 대체하지 말 것") | 예 |
| 네이티브 iOS·Android 안내 | 찾지 못함 |
| 백채널 로그아웃 (OIDC Back-Channel Logout) | 예 |
| Responses API: `stream: true`, `store: false`, `temperature`·`max_output_tokens`·`previous_response_id` 생략, 호스팅 도구 불가 | 예 |
| 액세스 토큰은 1시간, 리프레시 토큰은 30일이며 갱신 때마다 교체됨 | 예 |
| `subscription_sharing_usage_limit_exceeded`는 429, `subscription_sharing_usage_unavailable`은 503 | 예 |
| `email_verified`가 true일 때만 이메일로 계정 연결 | 예 |
| 웹 버튼의 `data-oai-siwc-button` 속성 | 예 |
| 속도 제한이나 서비스 수준 | 찾지 못함 |
| 요금제로 쓸 수 있는 모델 | 확인 안 됨, 제 계획은 실행할 때 모델 목록을 읽는 방식 |

11월 30일 메모에는 있었지만 원문으로 다시 확인하지 못한 점이 두 가지 더 있어요. 요금제로 결제하는 요청에서는 metadata와 `user`도 쓸 수 없다는 점, 그리고 다른 오류 코드의 정확한 이름(`subscription_sharing_user_not_eligible`, `subscription_sharing_unsupported_capability`)이에요. 그럴 가능성이 높다고 보되, 만들기 전에 확인하세요.

## 어떤 환경으로 했는지 (그리고 하지 않은 것)

| 항목 | 값 |
|---|---|
| 상태 | 계획만 있음. 2026년 12월 1일에 관심 양식 제출, 아직 답변 없음 |
| 인증 서버 | Next.js와 Better Auth, 이메일 코드·Google·Apple은 이미 지원 |
| 클라이언트 | 웹사이트, SwiftUI iPhone 앱 두 개, Electron 데스크톱 앱 |
| AI 실행 | 앱이 이미 호출하는 호스팅 "run" 서비스, 도구는 기기에서 실행 |
| 플레이스홀더 | `app.example.com`, `MY_CHATGPT_CLIENT_ID`, `MY_CHATGPT_CLIENT_SECRET` |

## 1단계: 신청하고, 문서에 없는 걸 물어보기

OpenAI 관심 양식에 로그인과 요금제 사용량, 두 가지 모두 신청하세요. 저는 제품(iPhone, 데스크톱, 웹에서 에이전트가 편집하는 AI 영상 편집기)을 설명하고, 문서에 답이 없는 질문 두 가지를 적었어요.

- **네이티브 iOS 앱을 지원하나요? 리디렉션은 어떻게 해야 하나요?** 문서의 로컬 플로우는 `127.0.0.1`로 리디렉션하는데, 이건 휴대폰이 아니라 컴퓨터용 패턴이에요.
- **요금제 사용량 요청을 사용자 대신 우리 서버에서 보내도 되나요, 아니면 기기에서 보내야 하나요?** 토큰을 어디에 둘지가 여기서 정해져요.

두 번째 질문의 답을 받기 전에는 만들기 시작하지 마세요. 아키텍처가 달라져요.

## 2단계: 승인되면 클라이언트 등록하기

승인된 뒤에는 OpenAI Platform에서 OAuth 클라이언트를 요청하라고 문서에 나와 있어요. 저는 이렇게 설정할 계획이에요.

- **리디렉션 URI:** `https://app.example.com/api/auth/oauth2/callback/chatgpt`. Better Auth의 generic OAuth 플러그인이 `chatgpt`라는 제공자에 쓰는 경로예요.
- **백채널 로그아웃 URL:** `https://app.example.com/api/auth/chatgpt/backchannel-logout`.
- **시크릿:** `MY_CHATGPT_CLIENT_ID`, 그리고 기밀 클라이언트를 발급받았을 때만 `MY_CHATGPT_CLIENT_SECRET`을 서버의 시크릿 설정에 넣어요.

## 3단계: Better Auth에 ChatGPT를 OIDC 제공자로 추가하기

Better Auth의 generic OAuth 플러그인은 디스커버리 URL을 받아 PKCE와 state를 알아서 처리해요. 제공자 항목 예시예요.

```ts
genericOAuth({
  config: [{
    providerId: "chatgpt",
    discoveryUrl: "https://auth.openai.com/.well-known/openid-configuration",
    clientId: process.env.MY_CHATGPT_CLIENT_ID!,
    clientSecret: process.env.MY_CHATGPT_CLIENT_SECRET, // only for a confidential client
    scopes: ["openid", "profile", "email"],
    pkce: true,
  }],
}),
```

그다음 계정을 안전하게 지키는 항목들을 확인하세요.

- **ID 토큰을 완전히 검증하세요.** JWKS로 서명을 확인하고, `iss`, `aud`, `exp`, `iat`, `nonce`, `sub`가 정확히 맞아야 해요. 시계 오차는 몇 초까지만 허용해요.
- **계정은 이메일이 아니라 issuer, 클라이언트, `sub`로 구분하세요.**
- **기존 계정에 이메일로 연결하는 건 `email_verified`가 true일 때만 하세요.** 안 그러면 남의 이메일로 그 사람의 계정을 가로챌 수 있어요.
- **ID 토큰과 PKCE verifier는 서버에만 두세요.** 브라우저에는 내 세션 쿠키만 내려가요.

이 설정을 OpenAI를 상대로 실행해 보지는 않았어요. 필드 이름은 출발점으로만 보고, 쓰는 버전의 Better Auth 문서와 대조해 보세요.

## 4단계: 백채널 로그아웃 처리하기

사용자의 ChatGPT 세션을 끝내야 할 때 OpenAI가 OIDC Back-Channel Logout으로 알려 줘요. OpenAI가 `logout_token`을 POST로 보내면, ID 토큰처럼 검증하고 그 사용자의 ChatGPT 경유 세션을 종료해요.

```ts
// POST /api/auth/chatgpt/backchannel-logout  (form field: logout_token)
const claims = await verifyLogoutToken(form.get("logout_token")); // JWKS, iss, aud, events claim
if (!claims) return new Response(null, { status: 400 });
await endSessionsForChatGPTSubject(claims.sub);
return new Response(null, { status: 204 });
```

제 계획은 성공하면 200이나 204, 토큰이 잘못됐으면 400, 데이터베이스가 내려가 있으면 503을 돌려줘서 OpenAI가 재시도하게 하는 거예요. 정확한 재시도 동작은 접근 권한을 받은 뒤 문서에서 확인해야 해요.

## 5단계: 네이티브 플로우 없이 iPhone 앱에서 로그인하기

OpenAI는 네이티브 모바일 플로우를 문서화하지 않았어요. 뭔가 나오기 전까지, 제 계획은 데스크톱 앱이 이미 쓰는 패턴을 재사용하는 거예요.

1. 앱이 `ASWebAuthenticationSession`에서 `https://app.example.com/sign-in?provider=chatgpt`를 열어요.
2. 웹사이트가 OpenAI와 일반 OIDC 플로우를 진행해요.
3. 서버가 앱의 URL 스킴으로 앱 자체 세션을 넘겨줘요.

로그인 때문에 휴대폰이 OpenAI 토큰을 들고 있을 일은 없어요. 갖고 있는 건 제 서버의 세션뿐이에요. 이 부분이 제가 OpenAI에 확인해 달라고 물은 질문이에요.

iOS에서는 서드파티 로그인을 넣으면 Sign in with Apple도 함께 있어야 해요(가이드라인 4.8). 저는 이미 넣어 뒀고, 설정 방법은 [Better Auth로 Sign in with Apple 붙이기](/blogs/sign-in-with-apple-better-auth-ios-web)에 있어요.

## 6단계: 요금제 사용량: 사용자의 토큰을 Responses API로 보내기

요금제 사용량은 추가 스코프가 붙는 별도 동의예요. 사용자가 "내 ChatGPT 요금제 사용"을 골랐을 때만 요청하고, `chatgpt.tokens.use.direct`가 실제로 허용됐는지 확인하세요. 사용자가 요금제 공유는 거절한 채 로그인할 수 있기 때문이에요.

문서에서 확인된 요청 형태예요.

```ts
const res = await fetch("https://api.openai.com/v1/responses", {
  method: "POST",
  headers: { authorization: `Bearer ${userPlanAccessToken}`, "content-type": "application/json" },
  body: JSON.stringify({
    model,                 // from the models list at runtime
    stream: true,
    store: false,
    instructions: systemPrompt,
    input: messages,       // an array
    tools: editingTools,   // function tools work; hosted tools don't
    // no temperature, max_output_tokens or previous_response_id
  }),
});
```

어디서 실행하느냐가 가장 큰 결정이에요.

| 방식 | 토큰 위치 | 장점 | 단점 |
|---|---|---|---|
| 서버 쪽 (제 선택) | 인증 서버에 암호화해서 보관 | 휴대폰과 데스크톱이 지금처럼 도구를 실행, 코드 경로가 하나 | 호스팅 앱은 OpenAI의 허락이 필요 |
| 기기 쪽 | iPhone 키체인 | 서버 비용 없음 | 클라이언트마다 갱신, 오류 처리, 스트리밍을 직접 구현해야 함 |

액세스 토큰은 1시간, 리프레시 토큰은 30일이고 갱신할 때마다 교체돼요. 그래서 매번 최신 리프레시 토큰을 저장해야 해요.

## 7단계: 요금제 오류로 사용자를 놀라게 하지 않기

제가 정한 규칙은 조용히 크레딧 차감으로 넘어가지 않는 거예요. 요금제로 결제할 수 없으면 사용자에게 알려요.

| 오류 | 사용자에게 보이는 것 |
|---|---|
| `subscription_sharing_usage_limit_exceeded` (429) | "ChatGPT 요금제 한도를 모두 썼어요"와 ChatGPT 사용량 설정으로 가는 "사용량 관리" 링크 |
| `subscription_sharing_usage_unavailable` (503) | 백오프하며 재시도 |
| 요금제를 공유할 수 없음 (제 메모 기준, 다시 확인 못 함) | "ChatGPT 요금제는 공유할 수 없어요"와 함께 앱 자체 AI 제안 |
| `invalid_grant` 같은 갱신 오류 | "ChatGPT 다시 연결" |

사용자는 ChatGPT 자체 설정에서 앱 연결을 끊을 수 있는데, 제가 아는 한 OpenAI는 그걸 알려 주지 않아요. 그래서 갱신 실패로 알아채게 돼요.

화면에서는 AI 선택기에 "ChatGPT 요금제" 행("ChatGPT 사용 한도를 쓰고, Subclip 크레딧은 쓰지 않아요")을 두고, 처음 쓸 때 한 번 안내하고, 채팅 입력창 옆에 작게 "ChatGPT 요금제 사용 중" 표시를 달아요. 가격 페이지에는 어떤 요금제가 지원되는지도 적어 두세요.

## 문제 해결 (예상하는 것들, 아직 겪지는 않음)

아직 겪은 건 아니고, 문서와 제 메모로 미루어 볼 때 문제가 될 만한 것들이에요.

| 증상 | 가능한 원인 | 해결 |
|---|---|---|
| 로컬 테스트에서 리디렉션이 거부됨 | `127.0.0.1` 대신 `localhost`를 씀 | 문서대로 루프백 IP를 쓰기 |
| 요금제 결제 요청이 `400` | `temperature`나 `previous_response_id` 같은 허용되지 않는 파라미터 | 제거하기 |
| `429 subscription_sharing_usage_limit_exceeded` | 사용자의 요금제 한도를 모두 씀 | 중단하고 "사용량 관리"를 보여 주기 |
| 계정이 엉뚱한 사람에게 연결됨 | 확인되지 않은 이메일로 연결함 | `email_verified`가 true일 때만 연결하기 |
| 시간이 지나면 요금제 호출이 실패함 | 교체된 뒤에도 예전 리프레시 토큰을 씀 | 갱신할 때마다 새 리프레시 토큰을 저장하기 |

## 보안

- **요금제 토큰은 사용자의 돈을 써요.** 저장할 때 암호화하고, 로그에 남기지 말고, 사용자가 연결을 끊거나 계정을 삭제하면 디스커버리의 `revocation_endpoint`로 폐기하세요.
- **요금제 스코프는 따로 요청하세요.** 로그인만 하는데 결제 권한까지 요구하면 안 돼요.
- **이메일만 믿지 마세요.** `sub`로 구분하고, 이메일 연결은 확인된 경우에만 하세요.
- **ID 토큰과 verifier는 클라이언트에 두지 마세요.** 브라우저와 앱이 가진 건 내 세션뿐이에요.

## AI 에이전트로 작업한다면

이 계획은 에이전트에게 OpenAI 문서를 읽히며 썼어요. 에이전트를 쓰기에 좋은 작업이에요. 해 보면서 느낀 주의점이 두 가지 있어요.

- **원문을 인용하게 하세요.** 주장마다 원문 그대로의 인용과 URL을 요구하고, 실제로 만들 부분은 직접 확인하세요. 제가 받은 요약에는 나중에 원문에서 찾지 못한 세부 내용이 섞여 있었어요.
- **가져온 문서는 데이터로만 다루세요.** 문서 페이지에 지시문이 들어 있을 수 있어요. 에이전트는 페이지가 아니라 내 지시를 따라야 해요.

```text
Read OpenAI's Sign in with ChatGPT docs (developers.openai.com/siwc) and check my plan in docs/SIGN_IN_WITH_CHATGPT.md.
- For each claim in my plan, quote the docs verbatim with the URL, or mark it NOT FOUND.
- List anything new since my plan: endpoints, scopes, allowed Responses API parameters, error codes, token lifetimes, native app guidance.
- Don't write code and don't contact OpenAI. Report a table: claim, status, quote, URL.
```

## 자주 묻는 질문

### 아무 앱이나 ChatGPT로 로그인을 붙일 수 있나요?

아직은 안 돼요. OpenAI 문서에 따르면 선정된 상업 파트너를 위한 제한적 체험이에요. 다른 개발자는 OpenAI 관심 양식으로 신청할 수 있어요.

### 내 앱이 사용자의 ChatGPT 구독으로 AI 비용을 낼 수 있나요?

승인을 받으면 가능성이 있어요. ChatGPT 요금제 사용량을 쓰면 앱이 Responses API에서 사용자의 한도를 소진하는 토큰을 받아요. 오픈소스 앱과 일부 비공개 클라이언트는 쓸 수 있고, 유료 앱이나 호스팅 앱은 따로 신청해야 해요.

### ChatGPT로 로그인은 네이티브 iOS 앱에서 동작하나요?

OpenAI 문서에는 네이티브 모바일 플로우 설명이 없어요. 안전한 방법은 내 웹사이트에서 `ASWebAuthenticationSession` 안에서 로그인을 진행하고, 내 자체 세션을 앱에 넘겨주는 거예요.

### iOS에서 ChatGPT로 로그인을 넣으면 Sign in with Apple도 필요한가요?

네, 필요해요. 서드파티 로그인이라 App Store 가이드라인 4.8이 동등한 프라이버시 로그인 옵션을 요구하고, 실제로는 Sign in with Apple이 그 역할을 해요.

### 요금제로 결제하는 Responses API 요청에서 보내면 안 되는 건 뭔가요?

문서에 따르면 `temperature`, `max_output_tokens`, `previous_response_id`는 빼고, `stream: true`와 `store: false`를 설정하고, 호스팅 도구는 쓰지 않아야 해요. 함수 도구는 돼요.

### 사용자의 ChatGPT 요금제 한도가 다 떨어지면 어떻게 되나요?

API가 HTTP 429와 함께 `subscription_sharing_usage_limit_exceeded`를 돌려줘요. 조용히 결제 방식을 바꾸지 말고, 요청을 멈춘 뒤 사용자를 ChatGPT 사용량 설정으로 안내하세요.

## 다음 단계

승인이 나기 전에도 이미 쓸 수 있는 방법이 두 가지 있어요. [OpenRouter로 내 키 가져오기](/blogs/byok-openrouter-ai-agent-ios-app)와, ChatGPT나 Claude가 MCP 서버로 내 앱의 도구를 호출하게 하는 방법이에요. 후자는 [클라우드 릴레이 계획](/blogs/mcp-relay-cloudflare-durable-objects)으로 Wi-Fi 밖까지 넓힐 수 있어요. iOS로 출시한다면 이 기능과 관련된 로그인·동의 규칙을 [AI 앱 App Review 체크리스트](/blogs/app-store-review-ai-app-checklist)에서 확인해 보세요.
