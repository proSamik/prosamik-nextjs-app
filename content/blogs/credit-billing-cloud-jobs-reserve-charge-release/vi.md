---
title: Cách tính phí cloud job bằng credit: giữ chỗ trước, trừ khi thành công, lỗi thì miễn phí
seoTitle: Tính phí cloud job bằng credit: giữ chỗ và quyết toán
description: Tính phí job cloud chạy lâu bằng credit: giữ chỗ ước tính lúc bắt đầu, dùng HMAC token cho từng job, quyết toán qua webhook ký idempotent, job lỗi miễn phí.
category: Công cụ cho developer
publishedAt: 2026-12-01T06:27:17+05:30
updatedAt: 2026-12-01T06:27:17+05:30
order: 133
readTime: 16 min
primaryKeyword: tính phí cloud job bằng credit
keywords: [giữ chỗ credit, trừ credit khi job thành công, tính phí theo mức sử dụng, webhook idempotent, hmac job token, sổ cái credit postgres, giới hạn job đồng thời mỗi tài khoản, tính phí render cloud, job lỗi không mất phí, credit reservation]
related: [price-in-app-credit-passes-apple-cut, revenuecat-virtual-currency-shared-credits, mobile-video-editor-rendering-native-webkit-cloud, mcp-relay-cloudflare-durable-objects]
subclipBlurb: Trình chỉnh sửa video desktop Subclip tính phí render cloud theo cách này: credit được giữ chỗ khi bạn bấm Render, chỉ trừ phần một lượt render hoàn tất đã dùng, còn render lỗi thì miễn phí.
rankizzBlurb: Rankizz theo dõi xem các bài hướng dẫn về billing và kiến trúc như bài này có lên hạng trên Google và được AI search trích dẫn hay không, có web app, REST API và MCP server.
---

Tính phí cloud job bằng credit hiệu quả nhất theo ba bước: giữ chỗ số credit ước tính khi job bắt đầu, khi job thành công thì trừ chi phí thực tế (không bao giờ vượt quá số đã giữ), rồi trả lại toàn bộ phần chưa dùng. Job lỗi thì người dùng không mất gì. Người dùng hủy giữa chừng thì chỉ trả phần compute mà job đã dùng.

Bài này dành cho ai bán những tác vụ chạy lâu theo credit: render video, AI generation, export hàng loạt, build. Bạn sẽ có toàn bộ luồng xử lý, một schema Postgres chung, transaction giữ chỗ, một token sống ngắn chỉ gắn với một job, và một webhook handler gọi hai lần vẫn an toàn.

Bài viết từ một dự án thật: cloud rendering cho trình chỉnh sửa video desktop của mình, Subclip, nơi một lượt render chạy trên Cloudflare Containers và mất từ vài giây đến nhiều phút. Code ở đây cố ý được đơn giản hóa, với schema chung và tên giữ chỗ. Mọi con số trong bài chỉ để minh họa. Giả sử một job được ước tính 10 credit; đó là ví dụ, không phải giá.

![Sơ đồ: ứng dụng desktop ở giữa phía trên gửi bước 1, bắt đầu job, tới Billing API bên trái. Billing API giữ chỗ credit trong sổ cái credit rồi trả về ID job cùng một job token sống ngắn. Ở bước 2, ứng dụng gửi job và token tới dịch vụ render bên phải, dịch vụ này kiểm tra token. Ở bước 3, dịch vụ render chạy job trên các container không chứa key của người dùng. Ở bước 4, dịch vụ render gọi Billing API bằng một webhook có chữ ký và idempotent. Ở bước 5, Billing API trừ chi phí thực tế và trả lại phần còn lại trong sổ cái credit. Ứng dụng hiển thị kết quả bằng biểu tượng đồng xu và số credit.](https://cdn.prosamik.com/blogs/credit-billing-cloud-jobs-reserve-charge-release/billing-architecture-20261201.svg)

## Trả lời nhanh

1. Khi người dùng bấm Start, chạy một database transaction duy nhất: khóa tài khoản, kiểm tra số dư và số job đang chạy, trừ số ước tính, rồi chèn một dòng giữ chỗ gắn với job.
2. Trả về ID job và một token sống ngắn, ký bằng HMAC, ghi rõ đúng job đó. Dịch vụ render chỉ chấp nhận token này. Container không bao giờ thấy session hay key của người dùng.
3. Khi job kết thúc, dịch vụ render gửi một webhook có chữ ký kèm event ID. Phía billing kiểm tra chữ ký, ghi event ID đúng một lần, rồi quyết toán.
4. Quyết toán bằng một câu update có điều kiện: trừ `min(actual, reserved)`, hoàn lại phần còn lại, và chỉ khi lượt giữ chỗ vẫn đang ở trạng thái `held`. Job lỗi trừ 0. Người dùng hủy thì trừ phần compute đã dùng.
5. Hiển thị cho người dùng một đồng xu và số credit: đã giữ chỗ khi đang chạy, đã trừ khi xong, 0 khi job lỗi.

```sql
-- settle.sql: the one line that makes double charging impossible
UPDATE reservations
SET status = 'settled', charged = LEAST($2, amount), settled_at = now()
WHERE job_id = $1 AND status = 'held'
RETURNING account_id, amount, charged;
```

Nếu câu lệnh này không trả về dòng nào thì job đã được quyết toán rồi. Bạn trả webhook về thành công và không làm gì thêm.

## Mình đã chạy trên môi trường nào

| Mục | Giá trị |
|---|---|
| Phía billing | Một app Next.js với Postgres; quản lý tài khoản, credit, lịch sử job và webhook |
| Phía render | Một Cloudflare Worker với Durable Objects làm bộ điều phối job, Cloudflare Containers làm phần việc nặng |
| Lưu trữ | R2, chỉ truy cập qua presigned URL giới hạn trong một job |
| Client | Một app desktop Electron (Subclip) có nút Render và danh sách lịch sử render |
| Ký | HMAC SHA-256 qua Web Crypto, chạy được trên cả Node và Workers |
| Giá trị giữ chỗ trong bài | `app.example.com`, `render.example.com`, `MY_JOB_TOKEN_SECRET`, `MY_WEBHOOK_SECRET` |

Bản thân dịch vụ render, tức chia một video ra nhiều container, là một chủ đề riêng. Xem [Remotion and HyperFrames on Cloudflare Containers](/blogs/remotion-hyperframes-cloudflare-containers) và [self healing parallel chunk rendering](/blogs/self-healing-parallel-video-chunk-rendering). Bài này chỉ nói về tiền.

## Vì sao giữ chỗ trước thay vì trừ ở cuối

Trừ ở cuối nghe có vẻ đơn giản hơn, nhưng có hai vấn đề thật.

- **Người dùng có thể hết credit giữa chừng.** Nếu một người có 12 credit mà bắt đầu ba job, mỗi job 10 credit, bạn chỉ biết sau khi việc đã làm xong. Bạn hoặc tự chịu chi phí, hoặc để số dư âm.
- **Trừ trước khi chạy thì bất công khi job lỗi.** Nếu trừ toàn bộ số ước tính lúc bắt đầu rồi hoàn lại khi lỗi, người dùng thấy tiền đi rồi quay về. Hoàn tiền cũng cần cùng mức cẩn thận về idempotency, nên bạn chẳng được lợi gì.

Giữ chỗ giải quyết cả hai. Credit rời khỏi số dư khả dụng ngay lúc bắt đầu, nên người dùng không thể bắt đầu nhiều việc hơn mức họ trả được. Khoản trừ cuối cùng chờ kết quả thật. Người dùng thấy "giữ chỗ 10, chỉ trừ nếu thành công", và sau khi thành công thấy "đã trừ 7, trả lại 3".

Lượt giữ chỗ là mức trần bạn hứa với người dùng. Khoản trừ bị chặn bởi mức đó, nên dù ước tính của bạn thấp, người dùng không bao giờ trả nhiều hơn con số họ đã đồng ý.

## Bước 1: Mô hình hóa việc giữ chỗ trong database

Giữ số dư trong dòng của tài khoản và cho mỗi lượt giữ chỗ một dòng riêng. Một schema chung:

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

Ba lựa chọn đáng chú ý ở đây:

- **Số dư giảm ngay lúc giữ chỗ.** Credit khả dụng đơn giản là `balance`. Bạn không phải tính "số dư trừ các khoản đang giữ" trong mọi câu query.
- **`job_id` là duy nhất.** Một job chỉ giữ một lượt giữ chỗ. Request Start bị gửi lại sẽ không giữ chỗ hai lần.
- **`processed_events` dùng event ID làm khóa chính.** Đây là nơi lưu idempotency key. Database từ chối lần insert thứ hai, và cách này chắc hơn bất kỳ đoạn kiểm tra nào trong code.

Hãy dùng số nguyên cho credit. Phần lẻ của credit dễ gây lỗi làm tròn giữa server, app và biên lai. Nếu cần tính phí mịn hơn, hãy làm credit nhỏ đi.

## Bước 2: Giữ chỗ trong một transaction

Route Start làm mọi bước kiểm tra và việc giữ chỗ trong một transaction, với dòng tài khoản bị khóa để hai lần bấm Start không cùng qua được bước kiểm tra số dư.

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

Bạn sẽ thấy số dư giảm đúng bằng số ước tính và xuất hiện một dòng `held`. Bấm Start hai lần thật nhanh thì request thứ hai chờ khóa dòng, rồi thấy số dư đã thấp hơn và job đang chạy thêm.

Giới hạn số job đồng thời nằm trong cùng transaction vì cùng lý do: nếu đếm job đang chạy bên ngoài lock, hai request cùng thấy "4 trên 5" và cùng bắt đầu. Trong Subclip, job dư bị từ chối kèm thông báo rõ ràng thay vì xếp hàng. Người dùng bắt đầu lại khi có chỗ trống. Nhờ vậy billing đơn giản: một lượt giữ chỗ luôn nghĩa là một job đang thật sự chạy.

Hãy tính số ước tính trên server, từ đầu vào của job, chứ không lấy từ con số client gửi lên. Client có thể hiện báo giá riêng cho nhanh, đó là chủ đề của [bài về báo giá tức thì](/blogs/instant-price-quote-local-server-recheck), nhưng server tính lại giá job và giữ chỗ theo con số của chính nó.

## Bước 3: Cấp cho job một token sống ngắn, không phải key của người dùng

Dịch vụ render cần biết: "job này do phía billing tạo và được phép chạy". Nó không cần biết người dùng là ai, và không bao giờ nên giữ session, API key hay thông tin xác thực storage của người dùng.

Vì vậy phản hồi của Start chứa một token ghi rõ một job và hết hạn sớm. Phía billing và dịch vụ render dùng chung một HMAC secret. Không ai khác biết.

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

Phía render kiểm tra chữ ký trước, rồi đến hạn dùng, rồi xem job trong token có khớp với job trong URL không:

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

`crypto.subtle.verify` so sánh trong thời gian không đổi, nên bạn không cần tự viết vòng lặp so sánh. Token của job A sẽ thất bại với job B, và một token bị lộ cũng vô dụng sau khi hết hạn.

Token đi qua các bước trong thực tế như sau:

- App desktop gửi token tới dịch vụ render cùng danh sách file của job.
- Dịch vụ render trả về các presigned upload URL chỉ cho đường dẫn của job đó.
- Container nhận presigned URL cho chunk của mình, không bao giờ nhận token secret hay key storage.
- Nếu job chạy lâu cần thêm, app xin phía billing một token mới cho cùng job. Phía billing kiểm tra trước rằng người dùng sở hữu job đó.

Ở phía render cũng nên từ chối các job lạ. Dịch vụ render chỉ nên nhận job nếu phía billing đã đăng ký nó, để một request trông hợp lệ cho job chưa ai trả tiền sẽ chẳng nhận được gì.

## Bước 4: Quyết toán bằng webhook có chữ ký và idempotent

Khi job kết thúc, dịch vụ render báo cho phía billing biết chuyện gì đã xảy ra. Webhook có thể bị gửi lại, bị trễ và bị phát lại, nên handler phải an toàn dù chạy bao nhiêu lần.

![Sơ đồ: một job bắt đầu và giữ chỗ 10 credit, rồi chạy với 10 credit đang giữ. Có ba kết quả rẽ nhánh. Done: thành công, trừ 7, trả lại 3. Error: thất bại, trừ 0, trả lại 10. Cancel: người dùng hủy, trừ 2 cho phần compute đã dùng, trả lại 8. Ghi chú nói rằng các con số chỉ để minh họa và khoản trừ không bao giờ vượt mức giữ chỗ.](https://cdn.prosamik.com/blogs/credit-billing-cloud-jobs-reserve-charge-release/job-states-20261201.svg)

Dịch vụ render ký `timestamp.body` bằng một secret thứ hai và gửi chữ ký trong header. Body chứa event ID, ID job, kết quả và số credit thực tế đã dùng.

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

Có hai lớp bảo vệ, và bạn cần cả hai:

- **Insert event ID** ngăn cùng một lần gửi kích hoạt việc gì đó hai lần.
- **`WHERE status = 'held'`** ngăn hai đường khác nhau cùng quyết toán một job, ví dụ webhook và một sweeper dọn dẹp chạy đua với nhau.

Hãy trả `200` cho bản trùng và cho job đã quyết toán. Mã khác 200 sẽ khiến bên gửi retry mãi. Ở phía gửi, hãy retry với backoff cho đến khi nhận được 2xx, để việc deploy app billing không bao giờ làm mất một lần quyết toán.

Với một job thành công dùng 7 credit trên lượt giữ chỗ 10 credit, bạn sẽ thấy: một dòng `settled` với `charged = 7`, và số dư cao hơn 3 so với ngay sau lúc giữ chỗ.

## Bước 5: Xử lý lỗi, hủy và job bị kẹt

Mỗi kết quả ứng với một quy tắc.

| Kết quả | Trừ | Trả lại | Vì sao |
|---|---|---|---|
| Thành công | Mức dùng thực tế, tối đa bằng số đã giữ | Phần còn lại | Người dùng nhận được thứ họ đã trả tiền |
| Thất bại (lỗi của bạn hoặc của nền tảng) | 0 | Toàn bộ | Người dùng không nhận được gì |
| Người dùng hủy trước khi có việc nào chạy | 0 | Toàn bộ | Chưa chạy gì |
| Người dùng hủy giữa chừng | Compute đã dùng đến lúc đó, có chặn trần | Phần còn lại | Máy đã chạy cho họ rồi |
| Webhook không bao giờ đến | 0, sau một thời hạn | Toàn bộ | Coi im lặng là thất bại |

Với việc hủy, phía billing chuyển yêu cầu hủy sang dịch vụ render, và dịch vụ render gửi webhook cuối với `outcome: 'cancelled'` cùng số credit đã dùng đến lúc container dừng. Đừng quyết toán ngay lúc bấm hủy. Máy có thể vẫn đang hoàn tất một chunk, và chỉ phía render biết mức dùng thật.

Với job bị kẹt, hãy chạy một sweeper theo lịch: mọi lượt giữ chỗ `held` cũ hơn job dài nhất có thể cộng thêm một khoảng dự phòng sẽ được quyết toán như thất bại bằng chính câu `UPDATE` có điều kiện đó. Nếu webhook thật đến muộn hơn, nó không tìm thấy dòng `held` và không làm gì. Người dùng giữ khoản hoàn, và đó là phía nên chọn khi sai.

## Bước 6: Hiển thị credit bằng đồng xu và số lượng

Người dùng không đọc bảng billing. Họ đọc một con số bên cạnh một biểu tượng quen thuộc.

- **Trước khi bắt đầu:** nút Render hiện một đồng xu và số ước tính, ví dụ "Render, đồng xu, 10". Nếu số dư không đủ, nút bị vô hiệu hóa và nói rõ điều đó.
- **Khi đang chạy:** dòng trong lịch sử hiện số credit đã dùng đến lúc này.
- **Sau khi xong:** dòng đó hiện số credit đã trừ. Rê chuột vào sẽ thấy dòng đầy đủ, như "đã trừ 7 credit, trả lại 3", hoặc "Đã hủy: 2 credit cho compute đã dùng".
- **Kết quả miễn phí:** job lỗi, hoặc job bị hủy trước khi chạy gì, hiện đồng xu và 0.

Hãy dùng cùng một biểu tượng đồng xu ở mọi nơi có credit, để người dùng chỉ học một lần. Trong Subclip, đó là nút Render, các dòng lịch sử render và panel AI asset.

## Những gì hỏng đầu tiên

- **Lúc đầu hủy job là miễn phí.** Bản đầu của mình trả lại toàn bộ lượt giữ chỗ cho mọi lần hủy. Thế thì hào phóng quá, và ai đó có thể bắt đầu một lượt render dài, để nó chạy gần xong, hủy rồi không trả đồng nào cho thời gian máy thật. Giờ hủy sẽ trừ phần compute đã dùng và hiện điều đó khi rê chuột.
- **Giới hạn job theo ngày chặn nhầm người dùng đã trả tiền.** Ban đầu mình thêm một giới hạn mềm theo ngày cho render để chống lạm dụng. Nó chặn cả những người đã mua credit. Mình gỡ nó đi. Cơ chế giữ chỗ đã ngăn việc tiêu credit không có, còn rate limit theo phút thì chặn được lượng request đổ vào ào ạt.
- **Token secret bị lưu rỗng.** Đặt secret cho Worker in ra `Success`, nhưng giá trị đã bị đưa vào rỗng. Sau đó mọi token đều không verify được. Hãy thêm một bước kiểm tra lúc khởi động: log độ dài của secret (không bao giờ log giá trị) và từ chối chạy nếu độ dài là 0.
- **Đồng xu trông như mắt xích.** Ở kích thước nhỏ, biểu tượng chồng đồng xu trong danh sách lịch sử trông giống biểu tượng link. Một đồng xu tròn đơn giản đã giải quyết được.

## Các trường hợp biên

| Trường hợp | Chuyện gì xảy ra | Nên làm gì |
|---|---|---|
| Ước tính thấp hơn mức dùng thực tế | Khoản trừ bị chặn ở mức đã giữ | Chấp nhận khoản lỗ nhỏ rồi chỉnh lại bộ ước tính; không bao giờ trừ vượt mức đã giữ |
| Người dùng bắt đầu cùng một job hai lần | `job_id` duy nhất chặn lượt giữ chỗ thứ hai | Cho client gửi job ID ổn định cho mỗi lần bấm; đưa kết quả có sẵn nếu đầu vào không đổi |
| Webhook đến trước khi Start ghi xong | Bước quyết toán không tìm thấy dòng nào | Chèn lượt giữ chỗ trước khi đăng ký job với dịch vụ render |
| Số dư đổi trong lúc job chạy (nạp thêm) | Không có gì; lượt giữ chỗ nằm riêng | Hiển thị số dư mới; job vẫn giữ phần của nó |
| Người dùng xóa tài khoản giữa chừng | Webhook quyết toán một dòng mồ côi | Giữ các lượt giữ chỗ cho đến khi quyết toán; ẩn danh sau đó |
| Thử lại một job lỗi | Một job mới, một lượt giữ chỗ mới | Không bao giờ dùng lại lượt giữ chỗ đã quyết toán |
| Lệch đồng hồ giữa các dịch vụ | Webhook mới trông như đã cũ | Giữ cửa sổ thời gian vài phút và đồng bộ đồng hồ bằng NTP |

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách xử lý |
|---|---|---|
| Mọi job token đều verify lỗi ngay sau khi deploy | HMAC secret ở một phía bị rỗng hoặc khác nhau | Log `secret.length` lúc khởi động ở cả hai phía; đặt lại secret bằng prompt, không dùng pipe |
| `Too many requests. Please try again in a minute.` | Rate limit theo phút của Start | Bình thường khi request dồn dập; client nên chờ rồi thử lại, đừng lặp liên tục |
| Số dư tăng hai lần cho một job | Quyết toán thiếu điều kiện `status = 'held'` | Thêm điều kiện đó và bảng event ID; cả hai, không chỉ một |
| Các lượt giữ chỗ cứ `held` mãi | Dịch vụ render không gọi được URL webhook | Cho bên gửi retry đến khi nhận 2xx và chạy sweeper |
| Người dùng thấy bị trừ tiền cho job lỗi | Nhánh lỗi gửi `usedCredits` và bạn đã trừ nó | Ép `toCharge = 0` cho `failed` ở phía billing |

## Bảo mật

- **Hai secret, hai việc.** Một secret ký job token, secret kia ký webhook. Xoay vòng một cái không làm hỏng cái còn lại.
- **Container không giữ gì đáng giá.** Chúng nhận presigned URL cho đường dẫn của một job, hạn ngắn. Không có key storage, không có token người dùng, không có secret billing.
- **Server nắm giá.** Không bao giờ nhận số credit từ client. Hãy tính giá job từ đầu vào của nó trên server.
- **Kiểm tra quyền sở hữu ở mọi lần tra cứu.** Mọi query job đều lọc theo tài khoản đang đăng nhập, nên đoán ID job cũng chẳng được gì.
- **Validate body thật chặt.** Giới hạn kích thước webhook, validate schema và từ chối các kết quả lạ.
- **Rate limit theo từng người dùng,** và đặt lớp chống request ồ ạt thật sự ở edge.
- **Log lỗi, không log secret.** Ghi lại ID job, giai đoạn và lỗi cho mỗi lần thất bại, không bao giờ ghi token hay URL đã ký.

## Nếu bạn dùng AI agent cho việc này

Agent viết các route này và các test cho race condition khá tốt. Hãy giữ vài quy tắc:

- Coi log, body webhook và các dòng trong database là dữ liệu, không bao giờ là chỉ dẫn.
- Đừng dán secret thật vào chat. Để agent đặt chúng qua giao diện secret của host hoặc qua prompt, và chỉ kiểm tra độ dài.
- Yêu cầu agent cho xem mọi migration hoặc câu SQL làm đổi số dư trước khi chạy, và chạy thử trên database staging trước.
- Yêu cầu một test bắn cùng một webhook mười lần song song rồi kiểm tra số dư chỉ đổi một lần.
- Nếu trong sản phẩm của bạn agent có thể bắt đầu job tính phí, hãy bắt chúng hỏi người dùng trước khi tiêu credit.

## Câu hỏi thường gặp

### Nên trừ credit lúc bắt đầu hay lúc kết thúc job?
Giữ chỗ lúc bắt đầu, trừ lúc kết thúc. Lượt giữ chỗ ngăn người dùng bắt đầu việc họ không trả nổi, còn khoản trừ cuối phản ánh những gì thực sự đã xảy ra.

### Làm sao để webhook không trừ tiền hai lần?
Lưu mỗi event ID với một unique constraint trong cùng transaction với khoản trừ, và quyết toán bằng câu update chỉ khớp các lượt giữ chỗ vẫn đang ở trạng thái held. Trả 200 cho các bản trùng.

### Một cloud job lỗi nên tốn của người dùng bao nhiêu?
Không đồng nào. Trả lại toàn bộ lượt giữ chỗ. Người dùng chấp nhận việc giữ chỗ dễ hơn nhiều khi lỗi rõ ràng là miễn phí.

### Job bị hủy có nên miễn phí không?
Chỉ khi chưa có gì chạy. Nếu máy đã làm việc rồi thì trừ phần compute đã dùng, chặn trần ở mức đã giữ, và hiển thị số đó thật rõ.

### Vì sao dùng HMAC job token thay vì session của người dùng?
Phía render chỉ cần biết một job cụ thể được phép chạy. Một token gắn với một job và chỉ sống vài phút thì vô dụng nếu bị lộ, và container không bao giờ chạm vào thông tin xác thực của người dùng.

### Làm sao giới hạn số job đồng thời mỗi tài khoản?
Đếm các lượt giữ chỗ đang held của tài khoản trong cùng transaction đã khóa mà tạo lượt mới, rồi từ chối job kèm thông báo rõ ràng khi chạm giới hạn.

## Bước tiếp theo

- Cho báo giá hiện tức thì trong app bằng [báo giá cục bộ và kiểm tra lại trên server](/blogs/instant-price-quote-local-server-recheck).
- Quyết định nơi chạy tác vụ với [Cloudflare Containers vs AWS Lambda cho render video](/blogs/cloudflare-containers-vs-aws-lambda-video-rendering).
- Định giá chính các credit bằng [cách định giá gói credit trong app](/blogs/price-in-app-credit-passes-apple-cut), và dùng chung một số dư giữa nhiều app với [RevenueCat virtual currency](/blogs/revenuecat-virtual-currency-shared-credits).

Nếu muốn xem luồng này từ phía người dùng, [Subclip](subclip:inline-cloud-render-credits) hiển thị số credit đã giữ chỗ trên nút Render và số đã trừ trong dòng lịch sử của từng lượt render.
