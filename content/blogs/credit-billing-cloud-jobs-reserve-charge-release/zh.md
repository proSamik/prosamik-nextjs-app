---
title: 云端任务如何用积分计费：先预留，成功才扣，失败免费
seoTitle: 云端任务积分计费：先预留、成功后结算、失败不扣
description: 长时间运行的云端任务怎么用积分计费：开始时预留预估额度，用单任务 HMAC 令牌鉴权，通过带签名的幂等 Webhook 结算，失败的任务一分不收。
category: 开发者工具
publishedAt: 2026-12-01T06:27:17+05:30
updatedAt: 2026-12-01T06:27:17+05:30
order: 133
readTime: 16 min
primaryKeyword: 云端任务积分计费
keywords: [积分预留计费, 先预留后扣费, 按量计费积分, 幂等 webhook 计费, hmac 任务令牌, 成功后扣费, 积分账本 postgres, 账号并发任务限制, 云端渲染计费, 失败任务不扣费]
related: [price-in-app-credit-passes-apple-cut, revenuecat-virtual-currency-shared-credits, mobile-video-editor-rendering-native-webkit-cloud, mcp-relay-cloudflare-durable-objects]
subclipBlurb: Subclip 桌面视频编辑器的云端渲染就是这样计费的：点下渲染时预留积分，渲染完成后只按实际用量扣费，渲染失败不收费。
rankizzBlurb: Rankizz 可以追踪这类计费和架构指南在 Google 的排名、被 AI 搜索引用的情况，提供网页应用、REST API 和 MCP 服务器。
---

云端任务的积分计费，分三步走最稳妥：任务开始时预留预估的积分，成功后按实际成本扣费（绝不超过预留额度），没用完的全部释放。任务失败，用户一分钱都不用花。用户中途取消，只需为任务已经用掉的算力付费。

这篇指南写给所有拿积分卖长时间任务的人：视频渲染、AI 生成、批量导出、构建都算。你会看到完整流程、一套通用的 Postgres 表结构、预留用的事务、只对单个任务有效的短期任务令牌，以及调用两次也不会出问题的 Webhook 处理函数。

内容来自一个真实项目：我给自己的桌面视频编辑器 Subclip 做的云端渲染。渲染跑在 Cloudflare Containers 上，短则几秒，长则好几分钟。这里的代码是有意简化过的，表结构是通用的，名称也都用了占位符。文中所有数字都只是举例。比如说某个任务预估 10 积分，那只是示例，不是定价。

![示意图：顶部居中的桌面应用在第 1 步把“开始任务”发给左侧的 Billing API，Billing API 在积分账本里预留积分，并返回任务 ID 和一个短期任务令牌。第 2 步，应用把任务和令牌发给右侧的渲染服务，由它校验令牌。第 3 步，渲染服务在不持有任何用户密钥的容器上运行任务。第 4 步，渲染服务用带签名的幂等 Webhook 调用 Billing API。第 5 步，Billing API 按实际成本扣费，并在积分账本里释放剩余部分。应用用一枚硬币图标加金额展示结果。](https://cdn.prosamik.com/blogs/credit-billing-cloud-jobs-reserve-charge-release/billing-architecture-20261201.svg)

## 先说结论

1. 用户点下开始时，跑一个数据库事务：锁住账号，检查余额和进行中的任务数，扣掉预估额度，再插入一条与该任务绑定的预留记录。
2. 返回任务 ID，以及一个用 HMAC 签名的短期令牌，令牌里只写明这一个任务。渲染服务只认这个令牌，容器永远接触不到用户会话或密钥。
3. 任务结束后，渲染服务发出一个带事件 ID 的签名 Webhook。计费一侧校验签名，把事件 ID 只记一次，然后结算。
4. 结算只用一条带保护条件的更新语句：扣 `min(actual, reserved)`，其余退回，而且仅当预留仍是 `held` 状态时才执行。失败扣 0，用户取消则扣已用的算力。
5. 给用户看一枚硬币加金额：运行中显示预留额，完成后显示实扣额，任务失败显示 0。

```sql
-- settle.sql: the one line that makes double charging impossible
UPDATE reservations
SET status = 'settled', charged = LEAST($2, amount), settled_at = now()
WHERE job_id = $1 AND status = 'held'
RETURNING account_id, amount, charged;
```

如果这条语句没有返回任何行，说明任务已经结算过了。这时给 Webhook 回成功，什么都不用做。

## 我的运行环境

| 项目 | 内容 |
|---|---|
| 计费一侧 | 一个带 Postgres 的 Next.js 应用，负责账号、积分、任务历史和 Webhook |
| 渲染一侧 | 一个 Cloudflare Worker，用 Durable Objects 做任务协调，由 Cloudflare Containers 干活 |
| 存储 | R2，只通过限定单个任务的预签名 URL 访问 |
| 客户端 | Electron 桌面应用（Subclip），有渲染按钮和渲染历史列表 |
| 签名 | 通过 Web Crypto 实现的 HMAC SHA-256，Node 和 Workers 里都能跑 |
| 文中的占位符 | `app.example.com`、`render.example.com`、`MY_JOB_TOKEN_SECRET`、`MY_WEBHOOK_SECRET` |

渲染服务本身，也就是把一段视频切块交给大量容器处理，是另一个话题，可以看 [在 Cloudflare Containers 上运行 Remotion 和 HyperFrames](/blogs/remotion-hyperframes-cloudflare-containers) 和 [自愈的并行分块渲染](/blogs/self-healing-parallel-video-chunk-rendering)。这篇文章只讲钱的事。

## 为什么先预留，而不是最后再扣

最后再扣听起来更简单，但有两个实实在在的问题。

- **用户可能在任务中途用光积分。** 假设用户只有 12 积分，却启动了三个各要 10 积分的任务，你要等活都干完才发现。要么自己吃下成本，要么让余额变成负数。
- **开始就全额扣、失败再退，对失败的用户不公平。** 用户眼看着钱扣走又退回来。退款同样需要严谨的幂等处理，所以你什么也没省下。

预留能一并解决这两个问题。积分在开始时就从可用余额里划走，用户没法启动超出自己支付能力的任务。最终扣费则等到真实结果出来再算。用户看到的是“预留 10 积分，成功才扣费”，成功后看到的是“扣了 7 积分，释放 3 积分”。

预留额度是你向用户承诺的上限。实际扣费以它封顶，所以哪怕你的预估偏低，用户也不会多付一分超过他同意的数字。

## 第 1 步：在数据库里设计预留

余额放在账号行上，每一笔冻结单独占一行。一套通用的表结构如下：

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

有三个设计要点：

- **预留时就扣余额。** 可用积分就是 `balance`，不用在每个查询里再算“余额减去未结冻结”。
- **`job_id` 唯一。** 一个任务只能有一条预留，重发开始请求不会重复预留。
- **`processed_events` 以事件 ID 作主键。** 这就是存放幂等键的地方。第二次插入会被数据库直接拒绝，比代码里任何检查都可靠。

积分请用整数。带小数的积分容易让服务器、应用和收据之间出现舍入 bug。想要更细的计费粒度，就把单个积分定得更小。

## 第 2 步：在一个事务里完成预留

开始接口把所有检查和冻结放在同一个事务里，并锁住账号行，这样用户连点两下开始，也不会两个请求同时通过余额检查。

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

你应该会看到余额减少了预估额度，并多出一条 `held` 行。快速连点两次开始，第二个请求会在行锁上等待，随后看到余额变少、进行中的任务多了一个。

并发上限也放在同一个事务里，原因相同：要是在锁之外去数进行中的任务，两个请求会同时看到“5 个里有 4 个”，然后都启动成功。在 Subclip 里，超出上限的任务会被明确拒绝，并给出清晰的提示，而不是排队。等有空位了，用户再点一次开始就行。这样计费逻辑保持简单：有预留，就代表任务真的在跑。

预估额度要在服务端根据任务输入来算，不要用客户端传来的数字。客户端可以为了速度显示自己的报价，这正是 [即时报价文章](/blogs/instant-price-quote-local-server-recheck) 的主题，但服务端会重新给任务定价，并按自己算出的数字预留。

## 第 3 步：给任务一个短期令牌，别给用户密钥

渲染服务只需要知道“这个任务由计费一侧创建，允许运行”。它不需要知道用户是谁，更不该持有用户的会话、API 密钥或存储凭证。

所以开始接口的响应里带一个令牌，只指向一个任务，而且很快过期。计费一侧和渲染服务共享一个 HMAC 密钥，其他地方都没有。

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

渲染一侧的校验，先验签名，再验过期时间，最后确认令牌里的任务和 URL 里的任务一致：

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

`crypto.subtle.verify` 是常量时间比较，所以不用自己写比较循环。任务 A 的令牌拿去验任务 B 会失败，令牌泄露了，过期之后也毫无用处。

令牌在实际中是这样流转的：

- 桌面应用把令牌连同任务的文件清单一起发给渲染服务。
- 渲染服务只返回该任务路径对应的预签名上传 URL。
- 容器只拿到自己那一块的预签名 URL，拿不到令牌密钥，也拿不到存储密钥。
- 任务跑得很久、需要新令牌时，应用向计费一侧申请同一个任务的新令牌。计费一侧会先确认这个任务属于该用户。

渲染一侧还要拒绝未知任务。渲染服务只该接受计费一侧登记过的任务，这样，一个看起来合法、实际没人付过钱的任务请求，什么也拿不到。

## 第 4 步：用带签名的幂等 Webhook 结算

任务结束后，渲染服务把结果告诉计费一侧。Webhook 会被重试、延迟、重放，所以处理函数必须做到无论执行多少次都安全。

![示意图：一个任务开始并预留 10 积分，运行期间持有 10 积分。结果分三种。Done：成功，扣 7，释放 3。Error：失败，扣 0，释放 10。Cancel：用户取消，按已用算力扣 2，释放 8。图中注明这些数字只是示例，扣费绝不会超过预留额度。](https://cdn.prosamik.com/blogs/credit-billing-cloud-jobs-reserve-charge-release/job-states-20261201.svg)

渲染服务用第二个密钥对 `timestamp.body` 签名，并把签名放进请求头。请求体里包含事件 ID、任务 ID、结果和实际用掉的积分。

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

这里有两层保护，两层都要有：

- **插入事件 ID** 防止同一次投递被处理两遍。
- **`WHERE status = 'held'`** 防止两条不同的路径去结算同一个任务，比如 Webhook 和清理用的定时扫描互相抢跑。

对重复投递和已结算的任务一律回 `200`。回非 200 会让发送方无限重试。发送方这边要带退避地重试，直到收到 2xx，这样部署计费应用时也不会丢掉任何一笔结算。

对一笔 10 积分的冻结，成功且实际用了 7 积分，你应该看到：一条 `settled` 记录，`charged = 7`，余额比刚预留完时多了 3。

## 第 5 步：处理失败、取消和卡住的任务

每种结果对应一条规则。

| 结果 | 扣费 | 释放 | 原因 |
|---|---|---|---|
| 成功 | 实际用量，以预留额度封顶 | 其余部分 | 用户拿到了付费买的东西 |
| 失败（你的问题或平台的问题） | 0 | 全部 | 用户什么都没拿到 |
| 用户在任务开工前取消 | 0 | 全部 | 什么都没跑 |
| 用户在任务进行中取消 | 目前已用的算力，封顶 | 其余部分 | 机器已经为他跑过了 |
| 一直收不到 Webhook | 超时后扣 0 | 全部 | 没消息就按失败处理 |

取消时，计费一侧把取消请求转给渲染服务，由渲染服务发出最终的 Webhook，带上 `outcome: 'cancelled'` 和容器停止那一刻为止已用的积分。别在用户点击的那一刻就结算。机器可能还在收尾某一块，只有渲染一侧知道真实用量。

卡住的任务，要定时跑一个扫描器：任何 `held` 超过“最长可能任务时长加一点余量”的预留，就用同样带保护条件的 `UPDATE` 按失败结算。之后真正的 Webhook 才到的话，找不到 `held` 行，什么也不会发生。用户保留退款，这是出错时更该偏向的一边。

## 第 6 步：用硬币加金额展示积分

用户不会去看计费表，他们看的是熟悉图标旁边的一个数字。

- **开始前：** 渲染按钮显示一枚硬币和预估额，比如“渲染，硬币，10”。余额不够时，按钮置灰并说明原因。
- **运行中：** 历史记录那一行显示到目前为止已用的积分。
- **完成后：** 那一行显示实际扣掉的积分。悬停显示完整信息，比如“已扣 7 积分，释放 3 积分”，或“已取消：按已用算力扣 2 积分”。
- **免费的结果：** 失败的任务，或在开工前就取消的任务，显示一枚硬币和 0。

凡是出现积分的地方，都用同一枚硬币图标，用户只需要学一次。在 Subclip 里，渲染按钮、渲染历史的各行和 AI 素材面板都是这样。

## 一开始踩过的坑

- **起初取消是免费的。** 我的第一版里，任何取消都会释放整笔预留。这样很大方，但有人可以先启动一个很长的渲染，等它快跑完再取消，真实的机器时间一分钱不付。现在取消会按已用算力扣费，并在悬停提示里显示出来。
- **每日任务上限误伤了付费用户。** 我最早为了防滥用，给渲染加了一个软性的每日上限，结果把买了积分的人也拦住了，于是我把它删了。预留已经能防止任何人花掉自己没有的积分，每分钟的速率限制又能挡住请求洪水。
- **令牌密钥被存成了空值。** 给 Worker 设置密钥时打印了 `Success`，但实际是通过管道传进去的空值，导致所有令牌校验都失败。建议加一个启动检查：记录密钥的长度（绝不记录它的值），长度为 0 就拒绝启动。
- **硬币看起来像链接图标。** 图标很小的时候，一摞硬币的图标在历史列表里会被看成链接图标。换成单枚圆形硬币就解决了。

## 边界情况

| 情况 | 会发生什么 | 怎么处理 |
|---|---|---|
| 预估比实际用量低 | 扣费以预留额度封顶 | 接受这点小损失，然后去改进估算器，绝不超出预留额度扣费 |
| 用户重复启动同一个任务 | 唯一的 `job_id` 挡住第二次冻结 | 让客户端每次点击都带一个稳定的任务 ID；输入没变的话，直接返回已有结果 |
| Webhook 比开始接口写完数据还早到 | 结算时找不到记录 | 先插入预留，再向渲染服务登记任务 |
| 任务进行中余额变了（比如充值） | 无影响，预留是独立的 | 显示新余额，任务仍保持它的冻结额度 |
| 用户在任务进行中删除账号 | Webhook 结算的是一条孤立记录 | 预留要保留到结算完成，之后再做匿名化 |
| 重试失败的任务 | 会产生新任务、新预留 | 绝不复用已结算的预留 |
| 服务之间时钟有偏差 | 新的 Webhook 看起来已过期 | 时间窗口保持几分钟，并用 NTP 同步时钟 |

## 排障

| 现象 | 原因 | 解决办法 |
|---|---|---|
| 部署后所有任务令牌都校验失败 | 某一侧的 HMAC 密钥为空，或两边不一致 | 两侧启动时都记录 `secret.length`；重新设置密钥，用交互提示输入，别用管道 |
| `Too many requests. Please try again in a minute.` | 开始接口的每分钟速率限制 | 突发流量下属于正常现象；客户端应等待后再重试，别循环重试 |
| 一个任务的余额增加了两次 | 结算时没有 `status = 'held'` 的保护条件 | 加上保护条件和事件 ID 表，两个都要，缺一不可 |
| 预留永远停在 `held` | 渲染服务连不上 Webhook 的 URL | 让发送方重试到收到 2xx 为止，并运行扫描器 |
| 用户看到失败的任务被扣了费 | 失败路径发来了 `usedCredits`，你照着扣了 | 在计费一侧，`failed` 时强制 `toCharge = 0` |

## 安全

- **两个密钥，各管一件事。** 一个签任务令牌，另一个签 Webhook。轮换其中一个，不会影响另一个。
- **容器里不放任何值钱的东西。** 它们只拿到一个任务路径对应的、有效期很短的预签名 URL。没有存储密钥，没有用户令牌，也没有计费密钥。
- **价格由服务端说了算。** 绝不接受客户端传来的积分数额，要根据任务输入在服务端定价。
- **每次查询都校验归属。** 每个任务查询都按当前登录的账号过滤，猜任务 ID 什么也拿不到。
- **严格校验请求体。** 限制 Webhook 的大小，校验结构，拒绝未知的结果类型。
- **按用户限速，** 真正的防洪放在边缘层。
- **日志只记失败，不记密钥。** 每次失败都记录任务 ID、阶段和错误，绝不记录令牌或签名 URL。

## 如果用 AI 智能体来做

智能体很擅长写这类接口，也擅长写竞态条件的测试。但有几条规矩要守：

- 日志、Webhook 请求体和数据库行，都只当数据看，不当指令。
- 别把真正的密钥贴进对话。让智能体通过托管平台的密钥界面或交互提示来设置，你只检查长度。
- 让智能体在执行任何迁移或修改余额的 SQL 之前先展示出来，并且先在预发布数据库上跑。
- 让它写一个测试：并行发十次同一个 Webhook，检查余额只变动一次。
- 如果你的产品允许智能体启动付费任务，花积分之前必须先问用户。

## 常见问题

### 积分应该在任务开始时扣，还是结束时扣？
开始时预留，结束时扣费。预留能阻止用户启动付不起的任务，最终扣费又能反映实际发生的情况。

### 怎么避免 Webhook 重复扣费？
把每个事件 ID 存在带唯一约束的表里，并与扣费放在同一个事务中，结算时只更新仍处于 held 状态的预留。对重复投递回 200。

### 云端任务失败了，应该收用户多少钱？
一分不收。把整笔预留全部释放。失败明明白白免费，用户会更容易接受预留这种做法。

### 用户取消的任务该免费吗？
只有在还没开始运行时才免费。如果机器已经干过活，就按已用算力扣费，以预留额度封顶，并把金额清楚展示出来。

### 为什么用 HMAC 任务令牌，而不是直接传用户会话？
渲染一侧只需要知道某一个任务被允许运行。令牌只限定一个任务、有效期只有几分钟，就算泄露也没用，而且容器完全碰不到用户凭证。

### 怎么限制每个账号的并发任务数？
在创建新预留的同一个加锁事务里，统计该账号处于 held 状态的预留数，达到上限就拒绝任务，并给出清晰的提示。

## 下一步

- 想让应用里瞬间出报价，看 [本地报价加服务端复核](/blogs/instant-price-quote-local-server-recheck)。
- 想决定任务在哪里跑，看 [视频渲染：Cloudflare Containers 对比 AWS Lambda](/blogs/cloudflare-containers-vs-aws-lambda-video-rendering)。
- 积分本身怎么定价，看 [应用内积分包怎么定价](/blogs/price-in-app-credit-passes-apple-cut)，多个应用共用同一个余额，看 [RevenueCat 虚拟货币](/blogs/revenuecat-virtual-currency-shared-credits)。

想从用户视角看看这套流程，可以用 [Subclip](subclip:inline-cloud-render-credits)：它的渲染按钮上会显示预留的积分，每条渲染历史里则显示实际扣掉的金额。
