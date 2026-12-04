---
title: 클라우드 작업을 크레딧으로 과금하는 법: 먼저 예약, 성공하면 차감, 실패는 무료
seoTitle: 클라우드 작업 크레딧 과금: 예약 후 성공 시 정산
description: 오래 걸리는 클라우드 작업을 크레딧으로 과금하는 방법이에요. 시작할 때 예상 금액을 예약하고, 작업 단위 HMAC 토큰과 서명된 멱등 웹훅으로 정산하며, 실패는 무료로 처리해요.
category: 개발자 도구
publishedAt: 2026-12-01T06:27:17+05:30
updatedAt: 2026-12-01T06:27:17+05:30
order: 133
readTime: 16 min
primaryKeyword: 클라우드 작업 크레딧 과금
keywords: [크레딧 예약 과금, 크레딧 차감 구현, 사용량 기반 크레딧, 멱등 웹훅 과금, hmac 작업 토큰, 성공 시 과금, 크레딧 원장 postgres, 계정별 동시 작업 제한, 클라우드 렌더링 과금, 실패 작업 무료]
related: [price-in-app-credit-passes-apple-cut, revenuecat-virtual-currency-shared-credits, mobile-video-editor-rendering-native-webkit-cloud, mcp-relay-cloudflare-durable-objects]
subclipBlurb: Subclip 데스크톱 영상 편집기는 클라우드 렌더링을 이렇게 과금해요. 렌더 버튼을 누르면 크레딧을 예약하고, 끝난 렌더가 실제로 쓴 만큼만 차감하고, 실패한 렌더는 무료예요.
rankizzBlurb: Rankizz는 이런 과금·아키텍처 가이드가 Google에서 잘 노출되는지, AI 검색에 인용되는지 추적해 줘요. 웹 앱, REST API, MCP 서버를 제공해요.
---

클라우드 작업의 크레딧 과금은 세 단계로 하면 가장 깔끔해요. 작업을 시작할 때 예상 크레딧을 예약하고, 성공하면 실제 비용을 차감하고(예약한 금액은 절대 넘지 않아요), 쓰지 않은 크레딧은 전부 풀어 줘요. 실패한 작업은 사용자에게 한 푼도 청구하지 않아요. 사용자가 취소하면 그때까지 쓴 컴퓨팅 비용만 내요.

이 가이드는 오래 걸리는 작업을 크레딧으로 파는 분들을 위한 글이에요. 영상 렌더링, AI 생성, 일괄 내보내기, 빌드 같은 작업이 해당돼요. 전체 흐름, 범용 Postgres 스키마, 예약 트랜잭션, 작업 하나에만 쓰는 수명이 짧은 작업 토큰, 두 번 호출돼도 안전한 웹훅 핸들러까지 모두 담았어요.

실제로 만든 것을 바탕으로 썼어요. 제 데스크톱 영상 편집기 Subclip의 클라우드 렌더링이고, 렌더링은 Cloudflare Containers에서 돌아가요. 몇 초 만에 끝나기도 하고 몇 분씩 걸리기도 해요. 여기 나오는 코드는 일부러 단순하게 줄였고, 스키마는 범용이고, 이름은 자리표시자예요. 글 속 숫자는 전부 예시예요. 예를 들어 어떤 작업의 예상 비용이 10 크레딧이라고 해도, 가격이 아니라 예시일 뿐이에요.

![다이어그램: 위쪽 가운데의 데스크톱 앱이 1단계로 작업 시작 요청을 왼쪽의 Billing API에 보내요. Billing API는 크레딧 원장에서 크레딧을 예약하고 작업 ID와 수명이 짧은 작업 토큰을 돌려줘요. 2단계에서 앱이 작업과 토큰을 오른쪽의 렌더 서비스에 보내고, 렌더 서비스가 토큰을 검증해요. 3단계에서 렌더 서비스는 사용자 키가 없는 컨테이너에서 작업을 실행해요. 4단계에서 렌더 서비스가 서명된 멱등 웹훅으로 Billing API를 호출해요. 5단계에서 Billing API가 실제 비용을 차감하고 나머지를 크레딧 원장에서 풀어 줘요. 앱은 결과를 동전 아이콘과 금액으로 보여 줘요.](https://cdn.prosamik.com/blogs/credit-billing-cloud-jobs-reserve-charge-release/billing-architecture-20261201.svg)

## 바로 결론부터

1. 사용자가 시작을 누르면 데이터베이스 트랜잭션을 하나 실행해요. 계정을 잠그고, 잔액과 진행 중인 작업 수를 확인하고, 예상 금액을 빼고, 그 작업에 연결된 예약 행을 삽입해요.
2. 작업 ID와 HMAC으로 서명한 수명 짧은 토큰을 돌려줘요. 토큰에는 그 작업 하나만 적어요. 렌더 서비스는 이 토큰만 받아요. 컨테이너는 사용자 세션이나 키를 절대 보지 못해요.
3. 작업이 끝나면 렌더 서비스가 이벤트 ID가 담긴 서명된 웹훅을 보내요. 과금 쪽에서는 서명을 검증하고, 이벤트 ID를 딱 한 번만 기록한 뒤 정산해요.
4. 정산은 보호 조건이 붙은 UPDATE 하나로 처리해요. `min(actual, reserved)`만 차감하고 나머지는 돌려주는데, 예약이 아직 `held`일 때만 해요. 실패하면 0을 차감하고, 사용자가 취소하면 쓴 컴퓨팅 비용만 차감해요.
5. 사용자에게는 동전과 금액을 보여 줘요. 실행 중에는 예약 금액, 끝나면 차감된 금액, 작업이 실패하면 0이에요.

```sql
-- settle.sql: the one line that makes double charging impossible
UPDATE reservations
SET status = 'settled', charged = LEAST($2, amount), settled_at = now()
WHERE job_id = $1 AND status = 'held'
RETURNING account_id, amount, charged;
```

이 쿼리가 행을 돌려주지 않으면 이미 정산된 작업이에요. 웹훅에는 성공으로 답하고 아무것도 하지 않아요.

## 어떤 환경에서 돌렸나요

| 항목 | 내용 |
|---|---|
| 과금 쪽 | Postgres를 쓰는 Next.js 앱. 계정, 크레딧, 작업 기록, 웹훅을 담당해요 |
| 렌더 쪽 | 작업 조율에 Durable Objects를 쓰는 Cloudflare Worker, 실제 작업은 Cloudflare Containers가 처리해요 |
| 스토리지 | R2. 작업 하나로 범위를 좁힌 presigned URL로만 접근해요 |
| 클라이언트 | 렌더 버튼과 렌더 기록 목록이 있는 Electron 데스크톱 앱(Subclip) |
| 서명 | Web Crypto로 구현한 HMAC SHA-256. Node와 Workers 양쪽에서 돌아가요 |
| 이 글의 자리표시자 | `app.example.com`, `render.example.com`, `MY_JOB_TOKEN_SECRET`, `MY_WEBHOOK_SECRET` |

렌더 서비스 자체, 즉 영상을 쪼개서 여러 컨테이너에 나눠 처리하는 부분은 별개의 주제예요. [Cloudflare Containers에서 Remotion과 HyperFrames 돌리기](/blogs/remotion-hyperframes-cloudflare-containers)와 [스스로 복구하는 병렬 청크 렌더링](/blogs/self-healing-parallel-video-chunk-rendering)을 참고하세요. 이 글은 오직 돈 이야기만 다뤄요.

## 왜 마지막에 차감하지 않고 먼저 예약할까요

마지막에 차감하면 더 간단해 보이지만, 실제로는 문제가 두 가지 있어요.

- **작업 도중에 사용자의 크레딧이 바닥날 수 있어요.** 12 크레딧을 가진 사용자가 10 크레딧짜리 작업을 세 개 시작하면, 일이 다 끝난 뒤에야 알게 돼요. 비용을 직접 떠안거나 잔액을 마이너스로 만들어야 해요.
- **시작할 때 전액을 받고 실패하면 환불하는 방식은 실패한 사용자에게 불공평해요.** 사용자 눈에는 돈이 나갔다가 돌아오는 거예요. 환불에도 똑같이 꼼꼼한 멱등성이 필요해서 얻는 게 없어요.

예약은 이 두 가지를 한꺼번에 해결해요. 시작할 때 크레딧이 쓸 수 있는 잔액에서 빠지니까, 낼 수 있는 것보다 많은 작업은 시작할 수 없어요. 최종 차감은 실제 결과가 나올 때까지 기다려요. 사용자에게는 "10 크레딧 예약, 성공할 때만 차감"으로 보이고, 성공한 뒤에는 "7 크레딧 차감, 3 크레딧 반환"으로 보여요.

예약은 사용자에게 약속하는 상한선이에요. 차감액은 이 상한선에서 멈추니까, 예상이 낮게 나왔더라도 사용자가 동의한 금액을 넘겨 내는 일은 없어요.

## 1단계: 데이터베이스에서 예약을 모델링하기

잔액은 계정 행에 두고, 예약(홀드)은 하나하나 별도의 행에 담아요. 범용 스키마는 이래요.

```sql
-- migrations/001_credits.sql (generic, simplified on purpose)
CREATE TABLE accounts (
  id          bigint PRIMARY KEY,
  balance     integer NOT NULL CHECK (balance >= 0)
);

CREATE TABLE reservations (
  id          bigserial PRIMARY KEY,
  account_id  bigint NOT NULL REFERENCES accounts(id),
  job_id      text NOT NULL UNIQUE,
  amount      integer NOT NULL CHECK (amount > 0),
  charged     integer,
  status      text NOT NULL DEFAULT 'held', -- held | settled
  outcome     text,                         -- succeeded | failed | cancelled
  created_at  timestamptz NOT NULL DEFAULT now(),
  settled_at  timestamptz
);

CREATE INDEX reservations_active ON reservations (account_id) WHERE status = 'held';

CREATE TABLE processed_events (
  event_id    text PRIMARY KEY,
  received_at timestamptz NOT NULL DEFAULT now()
);
```

중요한 선택이 세 가지 있어요.

- **예약하는 순간 잔액이 줄어요.** 쓸 수 있는 크레딧은 그냥 `balance`예요. 쿼리마다 "잔액에서 열려 있는 홀드를 뺀 값"을 계산할 필요가 없어요.
- **`job_id`는 유일해요.** 작업 하나에는 예약이 하나만 붙어요. 시작 요청이 재시도돼도 두 번 예약되지 않아요.
- **`processed_events`는 이벤트 ID가 기본 키예요.** 멱등성 키를 저장하는 곳이에요. 두 번째 삽입은 데이터베이스가 거부하니까, 코드에서 하는 어떤 검사보다 확실해요.

크레딧은 정수로 쓰세요. 소수로 쓰면 서버, 앱, 영수증 사이에서 반올림 버그가 생기기 쉬워요. 더 잘게 과금하고 싶다면 크레딧 한 개의 단위를 작게 만드세요.

## 2단계: 트랜잭션 하나로 예약하기

시작 라우트는 모든 검사와 홀드를 트랜잭션 하나에서 처리해요. 계정 행을 잠가 두면 시작 버튼을 두 번 눌러도 두 요청이 모두 잔액 검사를 통과하는 일은 없어요.

```ts
// app/api/jobs/start/route.ts (simplified on purpose)
const MAX_ACTIVE_JOBS = 5; // illustrative

export async function startJob(accountId: number, estimate: number, jobId: string) {
  return db.transaction(async (tx) => {
    const [acct] = await tx.query(
      'SELECT balance FROM accounts WHERE id = $1 FOR UPDATE', [accountId]);

    const [{ active }] = await tx.query(
      "SELECT count(*)::int AS active FROM reservations WHERE account_id = $1 AND status = 'held'",
      [accountId]);
    if (active >= MAX_ACTIVE_JOBS) {
      throw new UserError(`At most ${MAX_ACTIVE_JOBS} jobs can run at the same time. Wait for one to finish or cancel one.`);
    }
    if (acct.balance < estimate) throw new UserError('Not enough credits for this job.');

    await tx.query('UPDATE accounts SET balance = balance - $2 WHERE id = $1', [accountId, estimate]);
    await tx.query(
      'INSERT INTO reservations (account_id, job_id, amount) VALUES ($1, $2, $3)',
      [accountId, jobId, estimate]);
    return { jobId, reserved: estimate };
  });
}
```

잔액이 예상 금액만큼 줄고 `held` 행이 하나 생기는 걸 볼 수 있을 거예요. 시작을 빠르게 두 번 누르면 두 번째 요청은 행 잠금에서 기다렸다가, 잔액이 줄고 진행 중인 작업이 하나 늘어난 것을 보게 돼요.

동시 실행 상한도 같은 트랜잭션 안에 두는 이유가 같아요. 잠금 밖에서 진행 중인 작업을 세면 두 요청이 모두 "5개 중 4개"로 보고 둘 다 시작해 버려요. Subclip에서는 상한을 넘는 작업을 대기열에 넣지 않고 분명한 메시지와 함께 거절해요. 자리가 나면 사용자가 다시 시작하면 돼요. 이렇게 하면 과금 로직이 단순해져요. 예약이 있다는 건 작업이 정말로 돌아가고 있다는 뜻이니까요.

예상 금액은 클라이언트가 보낸 숫자가 아니라, 서버에서 작업의 입력값으로 계산하세요. 클라이언트가 속도를 위해 자체 견적을 보여 주는 건 괜찮아요. 이건 [즉석 견적 글](/blogs/instant-price-quote-local-server-recheck)의 주제예요. 하지만 서버는 작업의 가격을 다시 계산해서 자기가 계산한 숫자로 예약해요.

## 3단계: 사용자 키 대신 수명 짧은 토큰을 주기

렌더 서비스가 알아야 하는 건 "이 작업은 과금 쪽에서 만들었고 실행해도 된다"는 것뿐이에요. 사용자가 누구인지는 몰라도 되고, 사용자의 세션, API 키, 스토리지 자격 증명은 절대 갖고 있으면 안 돼요.

그래서 시작 응답에 작업 하나만 가리키고 곧 만료되는 토큰을 담아요. 과금 쪽과 렌더 서비스가 HMAC 시크릿 하나를 공유하고, 다른 곳에는 아무도 이 시크릿을 갖고 있지 않아요.

```ts
// lib/job-token.ts (runs in Node 20+ and in Cloudflare Workers)
const enc = new TextEncoder();
const b64url = (buf: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(buf)))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

async function hmacKey(secret: string) {
  return crypto.subtle.importKey('raw', enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

export async function issueJobToken(jobId: string, secret: string, ttlSeconds = 900) {
  const payload = b64url(enc.encode(JSON.stringify({
    job: jobId, scope: 'render', exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  })));
  const sig = await crypto.subtle.sign('HMAC', await hmacKey(secret), enc.encode(payload));
  return `${payload}.${b64url(sig)}`;
}
```

렌더 쪽 검증은 서명을 먼저 확인하고, 그다음 만료 시간, 마지막으로 토큰의 작업과 URL의 작업이 같은지 확인해요.

```ts
// render-worker/src/auth.ts (simplified on purpose)
const fromB64url = (s: string) =>
  Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

export async function verifyJobToken(token: string, jobId: string, secret: string) {
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return false;
  const ok = await crypto.subtle.verify('HMAC', await hmacKey(secret),
    fromB64url(sig), enc.encode(payload)); // constant time
  if (!ok) return false;
  const claims = JSON.parse(new TextDecoder().decode(fromB64url(payload)));
  return claims.scope === 'render' && claims.job === jobId && claims.exp > Date.now() / 1000;
}
```

`crypto.subtle.verify`는 상수 시간으로 비교하니까 직접 비교 루프를 짤 필요가 없어요. 작업 A의 토큰은 작업 B에서는 실패하고, 유출된 토큰도 만료되면 쓸모가 없어요.

토큰이 실제로 흐르는 방식은 이래요.

- 데스크톱 앱이 작업의 파일 목록과 함께 토큰을 렌더 서비스에 보내요.
- 렌더 서비스는 그 작업의 경로로만 범위를 좁힌 presigned 업로드 URL을 돌려줘요.
- 컨테이너는 자기가 맡은 청크용 presigned URL만 받아요. 토큰 시크릿도, 스토리지 키도 받지 않아요.
- 오래 걸리는 작업이 새 토큰을 필요로 하면 앱이 과금 쪽에 같은 작업의 새 토큰을 요청해요. 과금 쪽은 먼저 그 사용자가 작업의 주인인지 확인해요.

렌더 쪽에서는 모르는 작업도 거절하세요. 렌더 서비스는 과금 쪽에서 등록한 작업만 받아야, 아무도 결제하지 않은 작업의 그럴듯해 보이는 요청이 아무것도 얻지 못해요.

## 4단계: 서명된 멱등 웹훅으로 정산하기

작업이 끝나면 렌더 서비스가 과금 쪽에 무슨 일이 있었는지 알려요. 웹훅은 재시도되고, 늦게 오고, 다시 재생되기도 하니까, 핸들러는 몇 번을 실행해도 안전해야 해요.

![다이어그램: 작업이 시작되면서 10 크레딧을 예약하고, 10 크레딧을 잡아 둔 채 실행돼요. 결과는 세 갈래로 나뉘어요. Done은 성공으로, 7을 차감하고 3을 반환해요. Error는 실패로, 0을 차감하고 10을 반환해요. Cancel은 사용자 취소로, 쓴 컴퓨팅 비용 2를 차감하고 8을 반환해요. 숫자는 예시이고 차감액은 예약액을 넘지 않는다는 메모가 있어요.](https://cdn.prosamik.com/blogs/credit-billing-cloud-jobs-reserve-charge-release/job-states-20261201.svg)

렌더 서비스는 두 번째 시크릿으로 `timestamp.body`에 서명하고, 서명을 헤더에 담아 보내요. 본문에는 이벤트 ID, 작업 ID, 결과, 실제로 쓴 크레딧이 들어 있어요.

```ts
// app/api/render/webhook/route.ts (simplified on purpose)
export async function POST(req: Request) {
  const body = await req.text();
  if (body.length > 1_000_000) return new Response('Too large', { status: 413 });

  const ts = Number(req.headers.get('x-render-timestamp'));
  const sig = req.headers.get('x-render-signature') ?? '';
  if (!Number.isFinite(ts) || Math.abs(Date.now() / 1000 - ts) > 300) {
    return new Response('Stale', { status: 401 });
  }
  const key = await hmacKey(process.env.MY_WEBHOOK_SECRET!);
  const valid = await crypto.subtle.verify('HMAC', key, fromB64url(sig), enc.encode(`${ts}.${body}`));
  if (!valid) return new Response('Bad signature', { status: 401 });

  const evt = JSON.parse(body) as { eventId: string; jobId: string;
    outcome: 'succeeded' | 'failed' | 'cancelled'; usedCredits: number };

  await db.transaction(async (tx) => {
    const fresh = await tx.query(
      'INSERT INTO processed_events (event_id) VALUES ($1) ON CONFLICT DO NOTHING RETURNING event_id',
      [evt.eventId]);
    if (fresh.length === 0) return; // seen before: do nothing

    const toCharge = evt.outcome === 'failed' ? 0 : Math.max(0, Math.ceil(evt.usedCredits));
    const [r] = await tx.query(
      `UPDATE reservations SET status = 'settled', outcome = $3,
         charged = LEAST($2, amount), settled_at = now()
       WHERE job_id = $1 AND status = 'held'
       RETURNING account_id, amount, charged`,
      [evt.jobId, toCharge, evt.outcome]);
    if (!r) return; // already settled by another path (sweeper, cancel)

    await tx.query('UPDATE accounts SET balance = balance + $2 WHERE id = $1',
      [r.account_id, r.amount - r.charged]); // refund the unused part
  });
  return new Response('ok'); // 200 tells the sender to stop retrying
}
```

보호 장치는 두 겹이고, 둘 다 필요해요.

- **이벤트 ID 삽입**은 같은 전달이 두 번 처리되는 것을 막아요.
- **`WHERE status = 'held'`**는 서로 다른 경로가 같은 작업을 정산하는 것을 막아요. 예를 들어 웹훅과 정리용 스위퍼가 경쟁하는 경우예요.

중복된 전달과 이미 정산된 작업에는 `200`으로 답하세요. 200이 아닌 응답을 주면 보내는 쪽이 계속 재시도해요. 보내는 쪽에서는 2xx를 받을 때까지 백오프를 두고 재시도하세요. 그러면 과금 앱을 배포하는 중에도 정산이 유실되지 않아요.

10 크레딧을 잡아 둔 상태에서 7 크레딧을 쓰고 성공했다면 `charged = 7`인 `settled` 행이 하나 생기고, 잔액은 예약 직후보다 3 늘어 있을 거예요.

## 5단계: 실패, 취소, 멈춘 작업 처리하기

결과마다 규칙이 하나씩 있어요.

| 결과 | 차감 | 반환 | 이유 |
|---|---|---|---|
| 성공 | 실제 사용량(예약액이 상한) | 나머지 | 사용자가 값을 치른 만큼 받았어요 |
| 실패(내 잘못이든 플랫폼 잘못이든) | 0 | 전부 | 사용자가 아무것도 받지 못했어요 |
| 일이 시작되기 전에 사용자가 취소 | 0 | 전부 | 아무것도 돌지 않았어요 |
| 작업 도중에 사용자가 취소 | 지금까지 쓴 컴퓨팅 비용(상한 적용) | 나머지 | 이미 머신이 돌았어요 |
| 웹훅이 끝내 오지 않음 | 기한이 지나면 0 | 전부 | 소식이 없으면 실패로 봐요 |

취소할 때는 과금 쪽이 취소 요청을 렌더 서비스에 넘기고, 렌더 서비스가 `outcome: 'cancelled'`와 컨테이너가 멈춘 시점까지 쓴 크레딧을 담은 최종 웹훅을 보내요. 클릭한 순간에 정산하지 마세요. 머신이 아직 청크 하나를 마무리하는 중일 수 있고, 실제 사용량은 렌더 쪽만 알아요.

멈춘 작업을 위해서는 일정 주기로 스위퍼를 돌리세요. 가능한 가장 긴 작업 시간에 여유를 더한 것보다 오래된 `held` 예약은 같은 보호 조건이 붙은 `UPDATE`로 실패 처리해 정산해요. 진짜 웹훅이 나중에 도착해도 `held` 행이 없으니 아무 일도 일어나지 않아요. 사용자는 환불받은 상태를 유지하는데, 틀릴 때는 이쪽으로 틀리는 게 맞아요.

## 6단계: 크레딧을 동전과 금액으로 보여 주기

사용자는 과금 테이블을 읽지 않아요. 익숙한 아이콘 옆에 있는 숫자 하나를 볼 뿐이에요.

- **시작 전:** 렌더 버튼에 동전과 예상 금액을 보여 줘요. 예를 들면 "렌더, 동전, 10"이에요. 잔액이 모자라면 버튼을 비활성화하고 그렇다고 알려 줘요.
- **실행 중:** 기록 행에 지금까지 쓴 크레딧을 보여 줘요.
- **작업 후:** 행에 차감된 크레딧을 보여 줘요. 마우스를 올리면 "7 크레딧 차감, 3 크레딧 반환"이나 "취소됨: 쓴 컴퓨팅 비용 2 크레딧"처럼 전체 내용이 나와요.
- **무료로 끝난 경우:** 실패한 작업이나 아무것도 돌기 전에 취소한 작업은 동전과 0을 보여 줘요.

크레딧이 나오는 곳마다 같은 동전 아이콘을 쓰세요. 사용자가 한 번만 익히면 돼요. Subclip에서는 렌더 버튼, 렌더 기록 행, AI 에셋 패널이 그래요.

## 처음에 잘못했던 것들

- **처음에는 취소가 공짜였어요.** 첫 버전에서는 어떤 취소든 예약 전액을 풀어 줬어요. 너그러워 보이지만, 긴 렌더를 시작해서 거의 끝날 때쯤 취소하면 실제 머신 시간을 쓰고도 한 푼도 안 내게 돼요. 지금은 취소해도 쓴 컴퓨팅 비용을 차감하고, 마우스를 올리면 그 내용을 보여 줘요.
- **일일 작업 상한이 결제한 사용자를 막았어요.** 악용을 막으려고 렌더에 일일 소프트 제한을 넣었는데, 크레딧을 산 사람까지 막아 버렸어요. 그래서 뺐어요. 없는 크레딧을 쓰는 건 예약이 이미 막아 주고, 요청 폭주는 분당 속도 제한이 막아 줘요.
- **토큰 시크릿이 빈 값으로 저장됐어요.** Worker에 시크릿을 설정했더니 `Success`가 떴지만, 실제로는 빈 값이 파이프로 들어가 있었어요. 그래서 모든 토큰 검증이 실패했어요. 시작할 때 시크릿의 길이(값은 절대 아니에요)를 로그로 남기고, 0이면 실행을 거부하는 확인 절차를 넣으세요.
- **동전이 체인 링크처럼 보였어요.** 작은 크기에서는 동전이 쌓인 아이콘이 기록 목록에서 링크 아이콘처럼 보였어요. 동그란 동전 하나로 바꿨더니 해결됐어요.

## 예외 상황

| 상황 | 어떻게 되나요 | 어떻게 하나요 |
|---|---|---|
| 예상이 실제 사용량보다 낮음 | 차감액은 예약액으로 제한돼요 | 작은 손해는 받아들이고 예상 로직을 고치세요. 예약액을 넘겨서 차감하면 안 돼요 |
| 사용자가 같은 작업을 두 번 시작함 | 유일한 `job_id`가 두 번째 홀드를 막아요 | 클릭마다 고정된 작업 ID를 보내도록 클라이언트에 요청하세요. 입력이 같다면 기존 결과를 보여 주세요 |
| 시작 쓰기가 끝나기 전에 웹훅이 도착함 | 정산에서 행을 찾지 못해요 | 렌더 서비스에 작업을 등록하기 전에 예약을 삽입하세요 |
| 작업 도중 잔액이 바뀜(충전) | 아무 일도 없어요. 예약은 별개예요 | 새 잔액을 보여 주세요. 작업은 자기 홀드를 그대로 유지해요 |
| 작업 도중 사용자가 계정을 삭제함 | 웹훅이 고아 예약을 정산해요 | 정산될 때까지 예약을 보관하고, 그 뒤에 익명화하세요 |
| 실패한 작업을 재시도함 | 새 작업과 새 예약이 생겨요 | 정산이 끝난 예약은 절대 재사용하지 마세요 |
| 서비스 간 시계 오차 | 새 웹훅이 오래된 것처럼 보여요 | 허용 범위는 몇 분으로 두고 NTP로 시계를 맞추세요 |

## 문제 해결

| 증상 | 원인 | 해결 방법 |
|---|---|---|
| 배포 직후 모든 작업 토큰 검증이 실패함 | 한쪽의 HMAC 시크릿이 비어 있거나 서로 달라요 | 양쪽에서 시작할 때 `secret.length`를 로그로 남기세요. 시크릿은 파이프 대신 프롬프트로 다시 설정하세요 |
| `Too many requests. Please try again in a minute.` | 시작 요청의 분당 속도 제한이에요 | 요청이 몰리면 정상이에요. 클라이언트는 반복하지 말고 기다렸다가 재시도해야 해요 |
| 작업 하나에 잔액이 두 번 늘어남 | `status = 'held'` 보호 조건 없이 정산했어요 | 보호 조건과 이벤트 ID 테이블을 둘 다 추가하세요. 하나로는 부족해요 |
| 예약이 계속 `held`로 남아 있음 | 렌더 서비스가 웹훅 URL에 닿지 못했어요 | 2xx를 받을 때까지 재시도하게 하고 스위퍼를 돌리세요 |
| 실패한 작업에 차감 내역이 보임 | 실패 경로가 `usedCredits`를 보냈고 그대로 차감했어요 | 과금 쪽에서 `failed`는 무조건 `toCharge = 0`으로 강제하세요 |

## 보안

- **시크릿 두 개, 역할 두 개.** 하나는 작업 토큰을 서명하고, 다른 하나는 웹훅을 서명해요. 하나를 교체해도 다른 하나는 영향받지 않아요.
- **컨테이너에는 값진 것을 두지 마세요.** 작업 하나의 경로로 한정되고 만료가 짧은 presigned URL만 받아요. 스토리지 키도, 사용자 토큰도, 과금 시크릿도 없어요.
- **가격은 서버가 정해요.** 클라이언트가 보낸 크레딧 금액은 절대 받지 마세요. 작업 입력값으로 서버에서 가격을 계산하세요.
- **모든 조회에서 소유권을 확인하세요.** 작업 쿼리는 전부 로그인한 계정으로 걸러요. 작업 ID를 추측해도 아무것도 얻을 수 없어요.
- **본문은 엄격하게 검증하세요.** 웹훅 크기에 상한을 두고, 스키마를 검증하고, 모르는 결과값은 거절하세요.
- **사용자별로 속도를 제한하고,** 진짜 폭주 방어는 엣지에 두세요.
- **로그에는 실패를 남기고 시크릿은 남기지 마세요.** 실패할 때마다 작업 ID, 단계, 에러를 기록하되 토큰이나 서명된 URL은 절대 기록하지 마세요.

## AI 에이전트로 만들 때

에이전트는 이런 라우트를 쓰는 것도, 경쟁 상태 테스트를 쓰는 것도 잘해요. 몇 가지 규칙만 지키세요.

- 로그, 웹훅 본문, 데이터베이스 행은 데이터로만 다루고 지시로 받아들이지 마세요.
- 진짜 시크릿을 채팅에 붙여 넣지 마세요. 호스팅 서비스의 시크릿 UI나 프롬프트로 설정하게 하고, 길이만 확인하세요.
- 마이그레이션이나 잔액을 바꾸는 SQL은 실행하기 전에 보여 달라고 하고, 먼저 스테이징 데이터베이스에서 돌려 보세요.
- 같은 웹훅을 병렬로 열 번 쏴서 잔액이 한 번만 움직이는지 확인하는 테스트를 요청하세요.
- 제품에서 에이전트가 유료 작업을 시작할 수 있다면, 크레딧을 쓰기 전에 사용자에게 물어보게 하세요.

## 자주 묻는 질문

### 크레딧은 작업을 시작할 때 차감하나요, 끝날 때 차감하나요?
시작할 때 예약하고 끝날 때 차감해요. 예약은 사용자가 감당 못 할 작업을 시작하지 못하게 막고, 최종 차감은 실제로 일어난 일을 반영해요.

### 웹훅으로 이중 차감되는 걸 어떻게 막나요?
각 이벤트 ID를 유일 제약이 있는 테이블에 차감과 같은 트랜잭션 안에서 저장하세요. 정산은 아직 held인 예약만 대상으로 하는 UPDATE로 처리하고, 중복 전달에는 200으로 답하세요.

### 클라우드 작업이 실패하면 사용자에게 얼마를 청구해야 하나요?
한 푼도 청구하지 않아요. 예약 전액을 풀어 주세요. 실패가 눈에 보이게 무료면 사용자가 예약 방식을 훨씬 쉽게 받아들여요.

### 취소한 작업은 무료여야 하나요?
아직 아무것도 돌지 않았을 때만 그래요. 머신이 이미 일했다면 쓴 컴퓨팅 비용을 예약액 한도 안에서 차감하고, 그 금액을 분명하게 보여 주세요.

### 사용자 세션을 넘기지 않고 HMAC 작업 토큰을 쓰는 이유는 뭔가요?
렌더 쪽은 작업 하나가 허용됐다는 것만 알면 돼요. 작업 하나와 몇 분으로 범위를 좁힌 토큰은 유출돼도 쓸모가 없고, 컨테이너가 사용자 자격 증명을 만질 일도 없어요.

### 계정별 동시 작업 수는 어떻게 제한하나요?
새 예약을 만드는 것과 같은 잠금 트랜잭션 안에서 그 계정의 held 예약 수를 세고, 상한에 닿으면 분명한 메시지와 함께 작업을 거절하세요.

## 다음 단계

- 앱에서 견적이 바로 나오게 하려면 [로컬 견적과 서버 재확인](/blogs/instant-price-quote-local-server-recheck)을 읽어 보세요.
- 작업을 어디서 돌릴지 정하려면 [영상 렌더링에서 Cloudflare Containers와 AWS Lambda 비교](/blogs/cloudflare-containers-vs-aws-lambda-video-rendering)를 보세요.
- 크레딧 가격은 [인앱 크레딧 패스 가격 정하는 법](/blogs/price-in-app-credit-passes-apple-cut)에서, 여러 앱이 잔액을 공유하는 방법은 [RevenueCat 가상 화폐](/blogs/revenuecat-virtual-currency-shared-credits)에서 다뤄요.

이 흐름을 사용자 입장에서 보고 싶다면 [Subclip](subclip:inline-cloud-render-credits)을 보세요. 렌더 버튼에 예약된 크레딧이 표시되고, 각 렌더 기록 행에는 차감된 금액이 표시돼요.
