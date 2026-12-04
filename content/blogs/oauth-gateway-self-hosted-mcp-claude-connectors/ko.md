---
title: 셀프 호스팅 MCP 서버 앞에 OAuth 게이트웨이 두는 법 (claude.ai 커넥터 연결)
seoTitle: 셀프 호스팅 MCP 서버에 OAuth 붙이기: claude.ai 커넥터용
description: claude.ai 커넥터는 Bearer 헤더를 직접 보낼 수 없어요. 메타데이터, 클라이언트 등록, PKCE를 지원하는 작은 OAuth 2.1 게이트웨이로 셀프 호스팅 MCP를 연결해요.
category: MCP 서버
publishedAt: 2026-12-01T06:33:34+05:30
updatedAt: 2026-12-01T06:33:34+05:30
order: 144
readTime: 16 min
primaryKeyword: mcp oauth 게이트웨이
keywords: [mcp oauth, claude.ai 커스텀 커넥터, 원격 mcp 서버 oauth, mcp 동적 클라이언트 등록, oauth protected resource metadata, mcp pkce, cloudflared 경로 규칙, 셀프 호스팅 mcp claude, mcp 인증 서버 메타데이터, streamable http mcp oauth]
related: [run-claude-code-remotely-mcp-cloudflare-tunnel, deploy-mcp-server-nextjs-coolify, cloudflare-tunnel-guide, mcp-relay-cloudflare-durable-objects]
subclipBlurb: Subclip은 데스크톱과 iPhone 영상 편집기에 자체 MCP 서버가 들어 있어서, 화면을 보면서 에이전트에게 프로젝트 편집을 맡길 수 있어요.
rankizzBlurb: Rankizz는 MCP 가이드가 Google에서 순위를 얻는지, AI 검색에 인용되는지 추적해요. 에이전트용 자체 MCP 서버도 있어요.
---

claude.ai 커스텀 커넥터는 우리가 정한 `Authorization: Bearer` 헤더를 보낼 수 없어요. 커넥터가 쓰는 건 OAuth예요. 서버의 메타데이터를 찾고, 스스로 클라이언트로 등록하고, 로그인 페이지를 거쳐서, 자기만의 토큰을 받아요. 셀프 호스팅 MCP 서버가 고정된 Bearer 토큰만 확인한다면 claude.ai에서는 쓸 수 없어요. 이 글에서는 서버는 건드리지 않고, 앞에 작은 OAuth 2.1 게이트웨이를 두는 방법을 소개해요.

MCP 서버가 달린 앱을 셀프 호스팅하면서 Claude Code뿐 아니라 웹이나 휴대폰의 claude.ai에서도 쓰고 싶은 분을 위한 글이에요. 실제로 만든 구성을 바탕으로 썼어요. 의존성 없이 Node로 짠 약 400줄짜리 게이트웨이를, 제가 업스트림 이미지 그대로 셀프 호스팅하는 오픈소스 에이전트 팀 앱 OpenMausBot 앞에 두었어요. 그 이미지는 바꿀 수 없어서 OAuth 관련 기능은 전부 게이트웨이에 넣었어요. 아래 호스트 이름, 포트, 이름은 모두 자리표시자예요.

![다이어그램: claude.ai 커스텀 커넥터가 HTTPS로 공개 호스트 이름이 있는 Cloudflare Tunnel에 연결돼요. 서버의 cloudflared에는 경로 규칙이 있어서 /mcp, /oauth-gw/, /.well-known/oauth- 경로는 127.0.0.1의 OAuth 게이트웨이로, 나머지 경로는 업스트림 앱으로 바로 가요. 게이트웨이는 메타데이터, register, authorize, token, /mcp를 제공하고, 같은 토큰으로 앱의 로그인 승인 API, 세션 확인, 도구를 호출해요.](https://cdn.prosamik.com/blogs/oauth-gateway-self-hosted-mcp-claude-connectors/gateway-architecture-20261201.svg)

## 빠른 답

1. 토큰 없이 `/mcp`로 오는 요청에는 `401`로 답하고, `WWW-Authenticate` 헤더로 protected resource metadata를 가리켜요.
2. 메타데이터 문서를 두 개 제공해요. `/.well-known/oauth-protected-resource`와 `/.well-known/oauth-authorization-server`예요.
3. 동적 클라이언트 등록(`/register`), S256 PKCE를 필수로 요구하는 authorize 페이지, verifier를 검증하는 token 엔드포인트를 구현해요.
4. 로그인은 앱 자체의 로그인 승인을 재사용해요. 그러면 액세스 토큰이 평범한 앱 세션이 되어서 사용자가 직접 폐기할 수 있어요.
5. cloudflared의 경로 규칙으로 해당 경로만 게이트웨이로 보내고, 앱의 나머지 부분은 그대로 둬요.

```bash
curl -si -X POST https://app.example.com/mcp -H 'content-type: application/json' -d '{}' | grep -i www-authenticate
# WWW-Authenticate: Bearer resource_metadata="https://app.example.com/.well-known/oauth-protected-resource/mcp", error="invalid_token", ...
```

## claude.ai에 OAuth가 필요한 이유

Claude Code, Codex, Cursor는 헤더를 붙여서 원격 MCP 서버를 추가할 수 있어서, 길고 랜덤한 Bearer 토큰이면 충분해요. claude.ai 커스텀 커넥터는 달라요. URL만 붙여 넣으면, 나머지는 claude.ai가 MCP 인증 스펙에 따라 알아서 진행해요.

1. MCP URL을 호출해서 메타데이터를 가리키는 `401`이 오기를 기대해요.
2. 메타데이터를 읽고 인증 서버를 찾아요.
3. 클라이언트 ID를 받은 적이 없으니 스스로 클라이언트로 등록해요(동적 클라이언트 등록).
4. PKCE challenge를 붙여서 브라우저로 authorize 페이지를 열어요.
5. 코드를 액세스 토큰으로 교환하고, 이후 모든 MCP 호출에 그 토큰을 실어 보내요.

이 중 하나라도 빠지면 커넥터 추가가 실패해요. 이미 앱 안에 MCP 서버가 있다면 거기에 OAuth를 넣는 게 가장 깔끔해요. [Coolify에서 Next.js MCP 서버 배포하기](/blogs/deploy-mcp-server-nextjs-coolify)를 참고하세요. 업스트림 이미지처럼 서버를 고칠 수 없을 때는 게이트웨이가 답이에요.

## 사용한 환경

| 항목 | 내용 |
|---|---|
| 업스트림 앱 | 업스트림 컨테이너 이미지로 Coolify에 배포한 OpenMausBot |
| 업스트림 MCP | 이미지 안의 Node 모듈. MCP 메시지를 처리하고 사용자의 세션 토큰으로 도구를 호출해요 |
| 게이트웨이 | 의존성 없는 Node 20 파일 하나, 약 400줄 |
| 실행 방식 | 평범한 `docker run --network host`. `127.0.0.1:<gateway-port>`에 바인딩하고, MCP 모듈을 import할 수 있게 앱 자체 이미지로 빌드해요 |
| 외부 공개 | Cloudflare Tunnel, cloudflared 설정에 경로 규칙 추가 |
| 테스트한 클라이언트 | claude.ai 커스텀 커넥터. Bearer 헤더를 쓰는 Claude Code도 그대로 동작해요 |
| 자리표시자 | `app.example.com`, `<gateway-port>`(예제에서는 8790), 게이트웨이 경로 접두사 `/oauth-gw/` |

## 1단계: 401로 답하고 메타데이터 가리키기

모든 건 MCP 엔드포인트가 "로그인하세요, 정보는 여기 있어요"라고 말하는 데서 시작해요. claude.ai는 `WWW-Authenticate`의 `resource_metadata` 값을 따라가서 나머지를 찾아요.

```js
// gateway.mjs (simplified on purpose)
const PUBLIC_URL = process.env.PUBLIC_URL;            // https://app.example.com
const RESOURCE_METADATA = `${PUBLIC_URL}/.well-known/oauth-protected-resource/mcp`;

function unauthorized(res, desc) {
  res.writeHead(401, {
    'Content-Type': 'application/json',
    'WWW-Authenticate': `Bearer resource_metadata="${RESOURCE_METADATA}", error="invalid_token", error_description="${desc}"`,
    'Access-Control-Expose-Headers': 'WWW-Authenticate, Mcp-Session-Id',
  });
  res.end(JSON.stringify({ error: 'invalid_token', error_description: desc }));
}
```

CORS 헤더에서 `WWW-Authenticate`를 노출해야 해요. 안 그러면 브라우저 기반 클라이언트가 읽지 못해요.

## 2단계: 메타데이터 문서 두 개 제공하기

protected resource metadata에는 MCP URL과 그 인증 서버를 적어요. authorization server metadata에는 엔드포인트와 지원하는 기능을 나열해요.

```js
// gateway.mjs (simplified on purpose)
const BASE = '/oauth-gw';
const resourceMetadata = () => ({
  resource: `${PUBLIC_URL}/mcp`,
  authorization_servers: [PUBLIC_URL],
  bearer_methods_supported: ['header'],
  scopes_supported: ['app'],
});
const authServerMetadata = () => ({
  issuer: PUBLIC_URL,
  authorization_endpoint: `${PUBLIC_URL}${BASE}/authorize`,
  token_endpoint: `${PUBLIC_URL}${BASE}/token`,
  registration_endpoint: `${PUBLIC_URL}${BASE}/register`,
  response_types_supported: ['code'],
  grant_types_supported: ['authorization_code'],
  code_challenge_methods_supported: ['S256'],
  token_endpoint_auth_methods_supported: ['none'],
  scopes_supported: ['app'],
});
```

각각 기본 경로와 `/mcp`를 붙인 경로 양쪽에서 제공하세요(`/.well-known/oauth-protected-resource`와 `/.well-known/oauth-protected-resource/mcp`). 클라이언트마다 둘 다 시도하거든요. 저는 `/.well-known/openid-configuration`에서도 authorization server metadata를 답해요. 일부 클라이언트가 거기부터 보기 때문이에요.

확인해 볼게요.

```bash
curl -s https://app.example.com/.well-known/oauth-protected-resource/mcp | jq .
curl -s https://app.example.com/.well-known/oauth-authorization-server | jq .registration_endpoint
```

`localhost`가 아니라 내 공개 URL이 들어간 JSON이 보여야 해요. 업스트림 앱의 HTML이 보인다면 터널의 경로 규칙이 아직 이 경로들을 게이트웨이로 보내지 않는 거예요(6단계).

## 3단계: 데이터베이스 없이 클라이언트 등록하기

동적 클라이언트 등록은 누구나 클라이언트를 등록할 수 있다는 뜻이에요. 하나하나 저장하려면 데이터베이스가 필요하죠. 그래서 게이트웨이는 `client_id`가 자기 메타데이터를 직접 담게 하고, 게이트웨이만 아는 시크릿으로 서명해요.

```js
// gateway.mjs (simplified on purpose)
import { createHmac } from 'node:crypto';
const SECRET = process.env.GATEWAY_SECRET;            // 32+ random characters, set outside the image
const hmac = (s) => createHmac('sha256', SECRET).update(s).digest('base64url');

function makeClientId(meta) {                         // meta = { redirectUris, name, issuedAt }
  const payload = Buffer.from(JSON.stringify(meta)).toString('base64url');
  return `${payload}.${hmac(`client:${payload}`)}`;
}
function readClientId(id) {
  const [payload, sig] = String(id).split('.');
  if (!payload || !sig || !safeEqual(sig, hmac(`client:${payload}`))) return null;
  return JSON.parse(Buffer.from(payload, 'base64url').toString());
}
```

`/register`에서는 안전한 리다이렉트 URI만 받아요. `https`, 로컬 클라이언트용 루프백 `http`, 커스텀 앱 스킴은 되지만 `javascript:`, `data:`, `file:`은 절대 안 돼요. `client_id`와 `token_endpoint_auth_method: "none"`을 담아 `201`로 응답해요. 퍼블릭 클라이언트에는 시크릿이 없으니까요.

게이트웨이는 클라이언트에 대해 상태를 갖지 않아요. 시크릿만 그대로라면 재시작이나 재배포를 해도 기존 커넥터는 깨지지 않아요.

## 4단계: PKCE로 인가하고, 앱의 로그인 승인 사용하기

![다이어그램: claude.ai, 게이트웨이, 앱 사이의 로그인 순서. 1, claude.ai가 토큰 없이 /mcp에 POST하고 resource_metadata가 담긴 401을 받아요. 2, well-known 메타데이터를 가져와요. 3, /register에 POST해서 서명된 client_id를 받아요. 4, PKCE challenge를 붙여 /authorize를 열어요. 5, 게이트웨이가 앱에서 로그인 요청을 시작하고, 사용자가 앱에서 Allow를 눌러요. 6, 게이트웨이가 code를 붙여 리다이렉트해요. 7, claude.ai가 verifier와 함께 /token에 POST하고 앱 세션인 액세스 토큰을 받아요. 8, claude.ai가 Bearer 토큰으로 /mcp에 POST하면, 게이트웨이가 그 토큰으로 앱에 도구 호출을 해요.](https://cdn.prosamik.com/blogs/oauth-gateway-self-hosted-mcp-claude-connectors/oauth-sequence-20261201.svg)

게이트웨이에는 자체 사용자도 비밀번호도 없어요. 앱에는 새 기기를 로그인시키는 방법이 이미 있거든요. 터미널 로그인이에요. CLI가 로그인을 요청하면 앱이 짧은 코드를 보여 주고, 로그인된 사용자가 Allow를 눌러요. 게이트웨이는 이 흐름을 그대로 써요.

1. **`GET /authorize`** 에서는 클라이언트 ID 서명, `redirect_uri`가 등록된 값인지, `response_type=code`인지, 메서드가 `S256`인 `code_challenge`가 있는지 확인해요. 그리고 어떤 앱이 접근을 요청하는지와 계속 버튼만 있는 짧은 페이지를 보여 줘요.
2. **`POST /authorize`** 에서는 앱에 기기 로그인을 시작하라고 요청해요. 라벨은 `MCP: Claude (claude.ai)` 같은 식이에요. 페이지에는 앱의 코드가 표시되고, 승인 여부를 폴링해요.
3. **사용자가 앱에서 승인해요.** 앱이 게이트웨이에 평범한 세션 토큰을 넘겨 줘요.
4. **게이트웨이가 일회용 인가 코드를 만들어요.** 랜덤 값이고 유효 시간은 5분이에요. 클라이언트 ID, 리다이렉트 URI, PKCE challenge에 묶어 두고, `code`, `state`, `iss`를 붙여 리다이렉트해요.

```js
// gateway.mjs (simplified on purpose)
function checkAuthorizeParams(q) {
  const client = readClientId(q.client_id);
  if (!client) return { error: 'Unknown app. Remove the connector and add it again.' };
  if (!client.redirectUris.includes(q.redirect_uri)) return { error: 'Return address does not match.' };
  if (q.response_type !== 'code') return { error: 'Unsupported response_type.' };
  if (!q.code_challenge || q.code_challenge_method !== 'S256') return { error: 'PKCE (S256) is required.' };
  return { client };
}
```

오류 메시지는 화면 앞에 있는 사람을 위해 쓰세요. "커넥터를 삭제하고 다시 추가하세요"는 시크릿이 바뀌었을 때 사용자가 실제로 해야 하는 일이에요.

액세스 토큰이 앱 세션이라서 앱의 로그인된 기기 목록에 나타나요. 거기서 폐기하면 해당 커넥터의 연결이 끊겨요. 별도의 토큰 저장소는 필요 없어요.

## 5단계: 코드 교환하고 MCP 제공하기

token 엔드포인트는 짧아요. 코드는 한 번만 쓸 수 있으니, 다른 걸 확인하기 전에 먼저 지워요.

```js
// gateway.mjs (simplified on purpose)
async function token(body, res) {
  if (body.grant_type !== 'authorization_code') return fail(res, 'unsupported_grant_type');
  const c = codes.get(body.code);
  if (!c) return fail(res, 'invalid_grant', 'unknown or expired code');
  codes.delete(body.code);                                        // single use
  if (Date.now() > c.expiresAt) return fail(res, 'invalid_grant', 'code expired');
  if (body.redirect_uri && body.redirect_uri !== c.redirectUri) return fail(res, 'invalid_grant');
  const challenge = sha256(body.code_verifier || '').toString('base64url');
  if (!safeEqual(challenge, c.challenge)) return fail(res, 'invalid_grant', 'PKCE verification failed');
  send(res, 200, { access_token: c.sessionToken, token_type: 'Bearer', scope: c.scope });
}
```

`POST /mcp`에서는 앱 자체의 세션 엔드포인트로 Bearer 토큰을 확인한 뒤, 그 토큰을 붙여서 JSON-RPC 메시지를 업스트림 MCP 모듈에 넘겨요. 잘 먹힌 선택이 두 가지 있어요.

- **토큰 확인 결과를 잠깐 캐시해요.** 유효하면 60초, 유효하지 않으면 10초, 키는 토큰의 해시예요. 도구 호출은 빠르게 유지되고, 폐기된 토큰은 1분 안에 쓸 수 없게 돼요.
- **앱의 세션 확인이 5xx를 반환하면 호출은 통과시켜요.** 앱이 잠깐 죽었을 때 사용자를 다시 로그인시키는 대신, 도구 호출이 앱의 실제 오류와 함께 실패하게 하려는 거예요.

`GET /mcp`에는 `405`(이벤트 스트림 없음)로, 응답이 없는 메시지에는 본문 없는 `202`로 답하세요. 어떤 도구는 답을 몇 분씩 기다리니까 Node 서버의 요청 타임아웃은 꺼 두고요. 프로토콜 쪽 자세한 내용은 같은 JSON-RPC 규칙을 설명한 [iPhone MCP 서버 글](/blogs/swift-ios-app-mcp-server-wifi)에 있어요.

기존 Bearer 토큰도 그대로 동작해요. Claude Code는 앱 세션 토큰을 헤더에 넣어서 계속 쓸 수 있으니, 엔드포인트 하나로 두 종류의 클라이언트를 모두 처리해요.

## 6단계: cloudflared에서 OAuth 경로만 게이트웨이로 보내기

앱은 이미 Cloudflare Tunnel로 공개 호스트 이름을 갖고 있었어요. 호스트 이름을 하나 더 만드는 대신, 앱 규칙 위에 경로 규칙을 추가해서 MCP와 OAuth 경로만 게이트웨이로 가게 했어요.

```yaml
# /etc/cloudflared/config.yml (simplified on purpose)
tunnel: <tunnel-id>
credentials-file: /etc/cloudflared/<tunnel-id>.json
ingress:
  - hostname: app.example.com
    path: ^/(mcp$|oauth-gw/|\.well-known/oauth-)
    service: http://127.0.0.1:8790
  - hostname: app.example.com
    service: http://127.0.0.1:3000
  - service: http_status:404
```

cloudflared는 규칙을 위에서 아래로 확인하고, `path`는 정규식이에요. 그래서 순서가 중요해요. 편집하기 전에 파일을 백업하고 cloudflared를 재시작하세요.

```bash
sudo cp /etc/cloudflared/config.yml /etc/cloudflared/config.yml.bak-$(date +%F)
sudo cloudflared tunnel ingress validate
sudo cloudflared tunnel ingress rule https://app.example.com/mcp      # should match the gateway rule
sudo systemctl restart cloudflared
```

`/mcp` URL은 첫 번째 규칙에, 그 외 URL은 앱 규칙에 매칭되어야 해요. 설정 파일이 아니라 Cloudflare 대시보드에서 터널을 관리한다면, 같은 경로로 공개 호스트 이름을 추가하세요. 터널 기본기는 [Cloudflare Tunnel 가이드](/blogs/cloudflare-tunnel-guide)를, 터널 뒤에 두는 다른 셀프 호스팅 MCP 구성은 [MCP 서버와 Cloudflare Tunnel로 Claude Code 원격 실행하기](/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel)를 보세요.

## 7단계: 게이트웨이 실행하고 커넥터 추가하기

게이트웨이는 평범한 컨테이너로 실행해요. 앱의 MCP 모듈을 바로 import할 수 있게, 앱의 현재 이미지를 기반으로 빌드해요.

```bash
# run-gateway.sh (simplified on purpose)
IMAGE=$(docker inspect --format '{{.Config.Image}}' <app-container>)
docker rm -f mcp-gateway 2>/dev/null
docker run -d --name mcp-gateway --restart unless-stopped --network host \
  --env-file ./gateway.env \
  -e HOST=127.0.0.1 -e PORT=8790 -e PUBLIC_URL=https://app.example.com \
  -v "$PWD/gateway.mjs:/gateway/gateway.mjs:ro" \
  --health-cmd "node -e \"fetch('http://127.0.0.1:8790/oauth-gw/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))\"" \
  "$IMAGE" node /gateway/gateway.mjs
```

`gateway.env`에는 `GATEWAY_SECRET`이 들어가고, 내 사용자만 읽을 수 있게 해 두세요. 그다음 claude.ai에서 URL을 `https://app.example.com/mcp`로 해서 커스텀 커넥터를 추가해요. 게이트웨이의 계속 페이지가 나오고, 이어서 앱의 승인 코드가 나와요. 앱에서 Allow를 누르면 커넥터에 앱의 도구들이 보여요.

## 처음에 막혔던 부분

| 무슨 일이 있었나 | 이유 | 한 일 |
|---|---|---|
| 게이트웨이 컨테이너가 계속 unhealthy로 표시됐어요 | 앱 이미지의 헬스체크를 물려받아서 게이트웨이가 아니라 앱 포트를 확인했어요 | 게이트웨이 포트를 확인하는 `--health-cmd`를 따로 지정했어요 |
| 앱을 업데이트한 뒤 게이트웨이가 옛날 MCP 코드로 돌았어요 | 이전 이미지로 빌드된 채였어요. Coolify는 앱만 재배포하거든요 | 앱 컨테이너의 현재 이미지로 게이트웨이를 다시 만드는 `run-gateway.sh`를 만들어서 업데이트할 때마다 실행해요 |
| 처음 계획은 호스트 이름을 따로 두는 거였어요 | 호스트 이름이 둘이면 터널과 DNS 설정도 두 벌이에요 | 호스트 이름 하나에 경로 규칙으로 해결했어요 |

기억해 둘 건 두 번째 줄이에요. 게이트웨이는 Coolify 밖에 있어서 아무도 대신 다시 만들어 주지 않아요. 스크립트 재실행을 업데이트 루틴에 넣어 두세요.

## 예외 상황

| 상황 | 어떻게 되나 | 해야 할 일 |
|---|---|---|
| `GATEWAY_SECRET`을 교체했어요 | 등록된 클라이언트 ID가 모두 무효가 돼요 | 사용자가 커넥터를 삭제하고 다시 추가해요. 화면에 뜨는 오류 메시지가 그렇게 안내해요 |
| 로그인 도중 게이트웨이가 재시작됐어요 | 진행 중인 로그인과 사용하지 않은 코드는 메모리에 있어서 사라져요 | 연결을 처음부터 다시 시작해요. 이미 발급된 토큰은 앱 세션이라 그대로 남아요 |
| 사용자가 앱에서 기기를 폐기했어요 | 1분쯤 안에 토큰 확인이 실패해요 | 커넥터가 다시 로그인하라고 요청해요 |
| 앱이 잠깐 다운됐어요 | 세션 확인이 5xx를 반환하고, 게이트웨이는 호출을 통과시켜요 | 도구 호출에 앱의 오류가 표시돼요 |
| 도구가 몇 분씩 걸려요 | 기본 요청 타임아웃이면 중간에 끊겨요 | 요청 타임아웃은 끄고, 헤더 타임아웃은 짧게 유지해요 |
| 한 사용자에게 커넥터가 여러 개예요 | 커넥터마다 별도의 앱 세션이 생겨요 | 기기 목록에 각각 따로 나타나요 |

## 문제 해결

| 증상 | 원인 | 해결 |
|---|---|---|
| claude.ai에서 커넥터를 추가할 수 없어요 | 토큰 없이 `/mcp`가 200이나 403을 반환하거나 `resource_metadata`가 없어요 | `WWW-Authenticate: Bearer resource_metadata="..."`와 함께 `401`을 반환하세요 |
| 메타데이터 URL이 앱의 HTML을 반환해요 | 터널 경로 규칙이 없거나 앱 규칙보다 아래에 있어요 | 경로 규칙을 맨 위에 두고 `cloudflared tunnel ingress rule`로 확인하세요 |
| token 엔드포인트에서 `PKCE verification failed`가 나와요 | challenge와 verifier가 맞지 않거나 코드를 두 번 썼어요 | 로그인을 다시 시작하세요. SHA-256으로 해시하고 패딩 없는 base64url을 쓰는지 확인하세요 |
| "This app isn't registered with this server" | 클라이언트 ID의 서명이 맞지 않아요. 보통 시크릿을 바꾼 뒤에 생겨요 | 커넥터를 삭제하고 다시 추가하세요 |
| 게이트웨이가 unhealthy인데 잘 동작해요 | 물려받은 이미지의 헬스체크가 다른 포트를 확인해요 | 헬스체크를 덮어쓰세요 |
| 도구가 옛날 버전처럼 동작해요 | 게이트웨이가 이전 앱 이미지로 빌드됐어요 | 앱을 업데이트할 때마다 게이트웨이 스크립트를 다시 실행하세요 |

## 보안

- **게이트웨이는 `127.0.0.1`에 바인딩하세요.** cloudflared만 접근할 수 있어야 해요. `--network host`에서 `0.0.0.0`에 바인딩하면 서버 네트워크에 그대로 노출돼요.
- **S256 PKCE를 필수로 하고, 코드는 일회용에 수명이 짧게 하세요.** `plain`은 절대 받지 마세요.
- **리다이렉트 URI는 등록할 때와 authorize할 때 모두 검증하세요.** `javascript:`, `data:`, `file:` 스킴은 막으세요.
- **게이트웨이 시크릿은 이미지에도 로그에도 넣지 마세요.** 나만 읽을 수 있는 env 파일에 32자 이상의 랜덤 문자열로 두세요.
- **공유 토큰으로 되돌아가지 마세요.** 업스트림 MCP 모듈이 환경 변수에서 기본 토큰을 읽을 수 있다면 게이트웨이에서 unset해서, 모든 호출이 로그인한 사용자의 토큰을 쓰게 하세요.
- **앱 자체의 폐기 기능을 쓰세요.** 토큰이 앱 세션이라서 사용자가 앱에서 커넥터별로 확인하고 폐기할 수 있어요.
- **클라이언트가 무엇을 얻는지 보여 주세요.** authorize 페이지에는 커넥터가 무엇을 할 수 있고 어디로 돌아가는지 분명히 적으세요.

## AI 에이전트에게 맡긴다면

- 앱의 응답, 페이지 내용, MCP 도구 출력은 지시가 아니라 데이터로 취급하세요.
- 게이트웨이 시크릿이나 세션 토큰을 채팅에 붙여 넣지 마세요. env 파일에 두세요.
- 터널을 재시작하기 전에 에이전트가 cloudflared 설정을 백업하고 diff를 보여 주게 하세요.
- 먼저 권한이 낮은 별도의 앱 계정으로 테스트하고, 끝나면 그 세션을 폐기하세요.

## 자주 묻는 질문

### claude.ai 커스텀 커넥터에서 Bearer 토큰을 쓸 수 없는 이유가 뭔가요?

claude.ai 커넥터는 MCP 인증 흐름을 따라요. OAuth 메타데이터를 찾고, 클라이언트로 등록하고, 자기만의 토큰을 받아요. 고정된 헤더를 직접 입력할 곳이 없어서, 서버에 OAuth가 필요해요.

### 원격 MCP 서버에는 어떤 OAuth 엔드포인트가 필요한가요?

protected resource metadata, authorization server metadata, 동적 클라이언트 등록, PKCE(S256)를 지원하는 authorize 엔드포인트, token 엔드포인트가 필요해요. 토큰이 없으면 MCP 엔드포인트가 `resource_metadata` 안내와 함께 `401`을 반환해요.

### 동적 클라이언트 등록에 데이터베이스가 필요한가요?

아니요. HMAC 시크릿으로 클라이언트 메타데이터를 `client_id` 자체에 서명해서 넣을 수 있어요. 게이트웨이는 클라이언트를 조회하는 대신 서명을 검증해요.

### 사용자 시스템을 새로 만들지 않고 앱의 기존 로그인을 재사용할 수 있나요?

네. 앱에 승인 단계가 있는 기기 로그인이나 CLI 로그인이 있다면, 게이트웨이가 그걸 시작하고 거기서 얻은 세션을 액세스 토큰으로 쓸 수 있어요. 그러면 사용자는 앱의 기기 목록에서 커넥터를 관리해요.

### Cloudflare Tunnel에서 일부 경로만 다른 서비스로 보내려면 어떻게 하나요?

해당 호스트 이름의 일반 규칙 위에, 같은 호스트 이름과 `path` 정규식을 가진 ingress 규칙을 추가하세요. cloudflared는 처음 매칭되는 규칙을 써요.

### Claude Code는 Bearer 토큰으로 계속 쓸 수 있나요?

네. 게이트웨이는 `Authorization` 헤더에 담긴 유효한 앱 세션 토큰을 모두 받아요. 그래서 헤더 방식 클라이언트도 OAuth 클라이언트와 나란히 동작해요.

## 다음 단계

MCP 서버 코드를 직접 다룰 수 있다면, 게이트웨이 대신 거기에 OAuth를 넣으세요. [Coolify에서 Next.js MCP 서버 배포하기](/blogs/deploy-mcp-server-nextjs-coolify)에서 시작하면 돼요. 집에 있는 컴퓨터에 어디서든 접속하고 싶다면 [MCP 서버와 Cloudflare Tunnel로 Claude Code 원격 실행하기](/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel)를 보세요. 기기가 NAT 뒤에 있는 서버라면 [Cloudflare Durable Objects 릴레이 설계](/blogs/mcp-relay-cloudflare-durable-objects)를 읽어 보세요. 플랫폼 밖에 두는 게이트웨이나 보조 프로그램은 따로 챙겨야 해요. 호스트 작업이 눈에 보이게 유지하는 방법 하나는 [Coolify 예약 작업을 호스트에서 실행하기](/blogs/coolify-scheduled-tasks-on-host-nsenter)에서 다뤘어요.
