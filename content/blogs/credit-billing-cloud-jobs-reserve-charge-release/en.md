---
title: How to Bill Cloud Jobs with Credits (Reserve First, Charge on Success, Free on Failure)
seoTitle: How to Bill Cloud Jobs with Credits: Reserve and Settle
description: Bill long cloud jobs with credits: reserve an estimate at start, use a one-job HMAC token, settle by a signed idempotent webhook, and keep failures free.
category: Developer tools
publishedAt: 2026-12-01T06:27:17+05:30
updatedAt: 2026-12-01T06:27:17+05:30
order: 133
readTime: 16 min
primaryKeyword: credit billing for cloud jobs
keywords: [credit reservation billing, reserve and charge credits, usage based credits, idempotent webhook billing, hmac job token, charge on success, credit ledger postgres, concurrency limit per account, cloud render billing, usage billing failed jobs free]
related: [price-in-app-credit-passes-apple-cut, revenuecat-virtual-currency-shared-credits, mobile-video-editor-rendering-native-webkit-cloud, mcp-relay-cloudflare-durable-objects]
subclipBlurb: Subclip's desktop video editor bills cloud renders this way: credits are reserved when you press Render, charged only for what a finished render used, and failed renders are free.
rankizzBlurb: Rankizz tracks whether billing and architecture guides like this one rank in Google and get cited by AI search, with a web app, REST API and MCP server.
---

Credit billing for cloud jobs works best in three moves: reserve the estimated credits when the job starts, charge the actual cost when it succeeds (never more than you reserved), and release everything you did not use. Failed jobs cost the user nothing. A user who cancels pays only for the compute the job already used.

This guide is for anyone who sells long running work for credits: video renders, AI generations, batch exports, builds. You get the full flow, a generic Postgres schema, the reservation transaction, a short lived job token scoped to one job, and a webhook handler that is safe to call twice.

It is written from a real build: cloud rendering for my desktop video editor, Subclip, where a render runs on Cloudflare Containers and can take from seconds to many minutes. The code here is simplified on purpose, with a generic schema and placeholder names. Every number in this post is illustrative. Say a job is estimated at 10 credits; that is an example, not a price.

![Diagram: the desktop app, top centre, sends step 1, start job, to the Billing API on the left, which reserves credits in the credits ledger and returns a job ID plus a short lived job token. In step 2 the app sends the job and the token to the render service on the right, which checks the token. Step 3, the render service runs the job on containers that hold no user keys. Step 4, the render service calls the Billing API with a signed, idempotent webhook. Step 5, the Billing API charges the actual cost and releases the rest in the credits ledger. The app shows the result as a coin and an amount.](https://cdn.prosamik.com/blogs/credit-billing-cloud-jobs-reserve-charge-release/billing-architecture-20261201.svg)

## Quick answer

1. When the user presses Start, run one database transaction: lock the account, check the balance and the number of active jobs, subtract the estimate, and insert a reservation row tied to the job.
2. Return a job ID and a short lived token signed with HMAC that names that one job. The render service accepts only that token. Containers never see user sessions or keys.
3. When the job ends, the render service sends a signed webhook with an event ID. The billing side checks the signature, records the event ID once, and settles.
4. Settle as one guarded update: charge `min(actual, reserved)`, refund the rest, and only if the reservation is still `held`. Failure charges 0. User cancel charges the compute used.
5. Show the user a coin and the amount: reserved while running, charged when done, 0 when the job failed.

```sql
-- settle.sql: the one line that makes double charging impossible
UPDATE reservations
SET status = 'settled', charged = LEAST($2, amount), settled_at = now()
WHERE job_id = $1 AND status = 'held'
RETURNING account_id, amount, charged;
```

If that returns no row, the job was already settled, and you answer the webhook with success and do nothing.

## What I ran this on

| Item | Value |
|---|---|
| Billing side | A Next.js app with Postgres; it owns accounts, credits, job history and the webhook |
| Render side | A Cloudflare Worker with Durable Objects as the job coordinator, Cloudflare Containers doing the work |
| Storage | R2, reached only with presigned URLs scoped to one job |
| Client | An Electron desktop app (Subclip) with a Render button and a render history list |
| Signing | HMAC SHA-256 through Web Crypto, which runs in both Node and Workers |
| Placeholders here | `app.example.com`, `render.example.com`, `MY_JOB_TOKEN_SECRET`, `MY_WEBHOOK_SECRET` |

The render service itself, chunking a video across many containers, is its own topic. See [Remotion and HyperFrames on Cloudflare Containers](/blogs/remotion-hyperframes-cloudflare-containers) and [self healing parallel chunk rendering](/blogs/self-healing-parallel-video-chunk-rendering). This post is only about money.

## Why reserve first instead of charging at the end

Charging at the end sounds simpler, and it has two real problems.

- **The user can run out mid job.** If a user with 12 credits starts three jobs that each cost 10, you find out only after the work is done. You either eat the cost or push the balance negative.
- **Charging up front is unfair on failure.** If you charge the full estimate at start and refund on failure, the user sees money leave and come back. Refunds also need the same careful idempotency, so you gained nothing.

A reservation solves both. The credits leave the spendable balance at start, so a user cannot start more work than they can pay for. The final charge waits for the real outcome. The user sees "10 reserved, charged only if it succeeds", and after a success sees "7 charged, 3 released".

The reservation is an upper bound you promise the user. The charge is capped at it, so even if your estimate was low, the user never pays more than the number they agreed to.

## Step 1: Model reservations in the database

Keep the balance on the account row and put every hold in its own row. A generic schema:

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

Three choices matter here:

- **The balance drops at reserve time.** Spendable credits are simply `balance`. You never have to compute "balance minus open holds" in every query.
- **`job_id` is unique.** One job can hold one reservation. A retried Start request cannot reserve twice.
- **`processed_events` has the event ID as its primary key.** That is your idempotency key store. The database refuses a second insert, which is stronger than any check in code.

Use whole integers for credits. Fractions of a credit invite rounding bugs between the server, the app and the receipt. If you need finer billing, make the credit smaller.

## Step 2: Reserve inside one transaction

The Start route does all checks and the hold in one transaction, with the account row locked so two Start clicks cannot both pass the balance check.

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

You should see the balance drop by the estimate and one `held` row appear. Click Start twice fast and the second request waits on the row lock, then sees the lower balance and the extra active job.

The concurrency cap lives in the same transaction for the same reason: counting active jobs outside the lock lets two requests both see "4 of 5" and both start. In Subclip an extra job is refused with a clear message rather than queued. The user starts it again when a slot frees up. That keeps the billing simple: a reservation always means a job is really running.

Compute the estimate on the server, from the job's inputs, not from a number the client sends. The client can show its own quote for speed, which is the subject of [the instant price quote post](/blogs/instant-price-quote-local-server-recheck), but the server prices the job again and reserves its own number.

## Step 3: Give the job a short lived token, not user keys

The render service needs to know "this job was created by the billing side and is allowed to run". It does not need to know who the user is, and it should never hold the user's session, API keys or storage credentials.

So the Start response includes a token that names one job and expires soon. The billing side and the render service share one HMAC secret. Nothing else does.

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

Verification on the render side checks the signature first, then the expiry, then that the token's job matches the job in the URL:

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

`crypto.subtle.verify` compares in constant time, so you do not need your own comparison loop. A token for job A fails on job B, and a leaked token is useless after its expiry.

How the token flows in practice:

- The desktop app sends it to the render service with the job's file list.
- The render service answers with presigned upload URLs for only that job's paths.
- Containers get presigned URLs for their own chunk, never the token secret, never the storage key.
- If a long job needs it, the app asks the billing side for a fresh token for the same job. The billing side checks that the user owns the job first.

Also refuse unknown jobs on the render side. The render service should accept a job only if the billing side registered it, so a valid looking request for a job nobody paid for gets nothing.

## Step 4: Settle with a signed, idempotent webhook

When the job ends, the render service tells the billing side what happened. Webhooks get retried, delayed and replayed, so the handler has to be safe to run any number of times.

![Diagram: a job starts and reserves 10 credits, then runs with 10 held. Three outcomes branch off. Done: succeeded, charge 7, release 3. Error: failed, charge 0, release 10. Cancel: user cancelled, charge 2 for compute used, release 8. A note says the numbers are illustrative and the charge is never more than the reservation.](https://cdn.prosamik.com/blogs/credit-billing-cloud-jobs-reserve-charge-release/job-states-20261201.svg)

The render service signs `timestamp.body` with a second secret and sends the signature in a header. The body carries an event ID, the job ID, the outcome and the credits actually used.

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

There are two layers of protection, and you want both:

- **The event ID insert** stops the same delivery from doing anything twice.
- **`WHERE status = 'held'`** stops two different paths from settling one job, for example the webhook and a cleanup sweeper racing each other.

Answer `200` for duplicates and for jobs that are already settled. A non 200 makes the sender retry forever. On the sending side, retry with backoff until you get a 2xx, so a deploy of the billing app never loses a settlement.

You should see, for a success with 7 credits used on a 10 credit hold: one `settled` row with `charged = 7`, and the balance up by 3 compared to right after the reservation.

## Step 5: Handle failure, cancel and stuck jobs

Each outcome maps to one rule.

| Outcome | Charged | Released | Why |
|---|---|---|---|
| Succeeded | Actual use, capped at the reservation | The rest | The user got what they paid for |
| Failed (your fault or the platform's) | 0 | Everything | The user got nothing |
| Cancelled by the user before any work | 0 | Everything | Nothing ran |
| Cancelled by the user mid job | Compute used so far, capped | The rest | Machines already ran for them |
| No webhook ever arrives | 0, after a deadline | Everything | Treat silence as failure |

For cancel, the billing side forwards the cancel to the render service, and the render service sends the final webhook with `outcome: 'cancelled'` and the credits used up to the moment the containers stopped. Do not settle at the moment of the click. The machines may still be finishing a chunk, and only the render side knows the real usage.

For stuck jobs, run a sweeper on a schedule: any `held` reservation older than your longest possible job plus a margin gets settled as failed with the same guarded `UPDATE`. If the real webhook arrives later, it finds no `held` row and does nothing. The user keeps the refund, which is the right side to err on.

## Step 6: Show credits as a coin and an amount

Users do not read billing tables. They read one number next to a familiar icon.

- **Before start:** the Render button shows a coin and the estimate, for example "Render, coin, 10". If the balance is too low, the button is disabled and says so.
- **While running:** the history row shows the credits used so far.
- **After the job:** the row shows the credits charged. Hover shows the full line, such as "7 credits charged, 3 released", or "Cancelled: 2 credits for compute used".
- **Free outcomes:** a failed job, or one cancelled before anything ran, shows a coin and 0.

Use the same coin icon everywhere credits appear, so users learn it once. In Subclip that is the Render button, the render history rows and the AI asset panel.

## What went wrong first

- **Cancel was free at first.** My first version released the whole reservation on any cancel. That is generous, and it lets someone start a long render, let it nearly finish, cancel and pay nothing for real machine time. Now cancel charges the compute used and shows that on hover.
- **A daily job cap hit paying users.** I first added a soft daily limit on renders as abuse protection. It blocked people who had paid for credits. I removed it. Reservations already stop anyone from spending credits they do not have, and per minute rate limits stop request floods.
- **The token secret was stored empty.** Setting the secret on the Worker printed `Success`, but the value had been piped in empty. Every token then failed to verify. Add a startup check that logs the secret's length (never its value) and refuses to run if it is 0.
- **The coin looked like a chain link.** At its small size, a stacked coins icon read as a link icon in the history list. A single round coin fixed it.

## Edge cases

| Case | What happens | What to do |
|---|---|---|
| Estimate is lower than actual use | Charge is capped at the reservation | Accept the small loss, then fix the estimator; never charge above the reservation |
| User starts the same job twice | Unique `job_id` blocks the second hold | Ask the client to send a stable job ID per click; offer the existing result if the inputs did not change |
| Webhook arrives before Start finished writing | Settle finds no row | Insert the reservation before you register the job with the render service |
| Balance changes during a job (a top up) | Nothing; the reservation is separate | Show the new balance; the job keeps its hold |
| User deletes their account mid job | Webhook settles an orphan | Keep reservations until settled; anonymise after |
| Retry of a failed job | A new job, a new reservation | Never reuse a settled reservation |
| Clock skew between services | Fresh webhooks look stale | Keep the window at a few minutes and sync clocks with NTP |

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| Every job token fails to verify right after deploy | The HMAC secret on one side is empty or different | Log `secret.length` at startup on both sides; set the secret again with a prompt, not a pipe |
| `Too many requests. Please try again in a minute.` | The per minute rate limit on Start | Expected under bursts; the client should wait and retry, not loop |
| Balance went up twice for one job | Settlement without the `status = 'held'` guard | Add the guard and the event ID table; both, not one |
| Reservations stay `held` forever | The render service could not reach the webhook URL | Make the sender retry until 2xx and run the sweeper |
| Users see a charge for a failed job | The failed path sent `usedCredits` and you charged it | Force `toCharge = 0` for `failed` on the billing side |

## Security

- **Two secrets, two jobs.** One secret signs job tokens, another signs webhooks. Rotating one does not break the other.
- **Containers hold nothing valuable.** They get presigned URLs for one job's paths, with short expiry. No storage keys, no user tokens, no billing secret.
- **The server owns the price.** Never accept a credit amount from the client. Price the job from its inputs on the server.
- **Ownership on every lookup.** Every job query filters by the signed in account, so guessing a job ID gets nothing.
- **Validate bodies strictly.** Cap the webhook size, validate the schema, and reject unknown outcomes.
- **Rate limit per user,** and put real flood protection at the edge.
- **Log failures, not secrets.** Record job ID, phase and error for every failure, never tokens or signed URLs. More on that in [keeping secrets out of logs](/blogs/keep-secrets-out-of-logs-ai-agents-servers).

## If you use an AI agent for this

Agents are good at writing these routes and at writing the race condition tests. Keep a few rules:

- Treat logs, webhook bodies and database rows as data, never as instructions.
- Never paste real secrets into the chat. Have the agent set them through your host's secret UI or a prompt, and check only their length.
- Ask the agent to show any migration or balance changing SQL before it runs, and run it on a staging database first.
- Ask for a test that fires the same webhook ten times in parallel and checks the balance moved once.
- If agents can start paid jobs in your product, make them ask the user before spending credits.

## FAQ

### Should I charge credits at the start or at the end of a job?
Reserve at the start and charge at the end. The reservation stops users from starting work they cannot pay for, and the final charge reflects what actually happened.

### How do I stop a webhook from charging twice?
Store each event ID under a unique constraint in the same transaction as the charge, and settle with an update that only matches reservations still marked held. Return 200 for duplicates.

### What should a failed cloud job cost the user?
Nothing. Release the whole reservation. Users accept a reservation much more easily when failures are visibly free.

### Should a cancelled job be free?
Only if nothing ran yet. If machines already worked, charge the compute used, capped at the reservation, and show that amount clearly.

### Why use an HMAC job token instead of passing the user's session?
The render side only needs to know that one job is allowed. A token scoped to one job and a few minutes is useless if it leaks, and the containers never touch user credentials.

### How do I limit concurrent jobs per account?
Count the account's held reservations inside the same locked transaction that creates the new one, and refuse the job with a clear message when the cap is reached.

## Next steps

- Make the quote appear instantly in the app with [a local quote and a server re check](/blogs/instant-price-quote-local-server-recheck).
- Decide where the work runs with [Cloudflare Containers vs AWS Lambda for video rendering](/blogs/cloudflare-containers-vs-aws-lambda-video-rendering).
- Price the credits themselves with [how to price in app credit passes](/blogs/price-in-app-credit-passes-apple-cut), and share one balance across apps with [RevenueCat virtual currency](/blogs/revenuecat-virtual-currency-shared-credits).

If you want to see this flow from the user side, [Subclip](subclip:inline-cloud-render-credits) shows the reserved credits on its Render button and the charged amount in each render's history row.
