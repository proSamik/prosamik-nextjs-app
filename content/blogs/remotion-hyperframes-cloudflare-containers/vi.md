---
title: Cách render video Remotion và HyperFrames trên Cloudflare Containers (thay thế Remotion Lambda)
seoTitle: Render video Remotion trên Cloudflare Containers
description: Render code video Remotion và HyperFrames trên Cloudflare Containers: Worker, mỗi job một Durable Object, render chunk bằng Chromium, nối bằng ffmpeg, lưu R2.
category: Triển khai
publishedAt: 2026-12-01T06:28:31+05:30
updatedAt: 2026-12-01T06:28:31+05:30
order: 130
readTime: 17 min
primaryKeyword: remotion cloudflare containers
keywords: [remotion cloudflare containers, thay thế remotion lambda, hyperframes render trên cloud, render remotion trên cloudflare, durable objects render video, render video phân tán theo chunk, ffmpeg concat không encode lại, r2 signed download url, remotion server side rendering docker]
related: [cloudflare-containers-vs-aws-lambda-video-rendering, self-healing-parallel-video-chunk-rendering, mobile-video-editor-rendering-native-webkit-cloud, nextjs-cloudflare-r2-cdn-wrangler]
subclipBlurb: Subclip là trình edit video desktop, timeline trộn footage với layer Remotion và HyperFrames. Thiết kế trên Cloudflare này là cách nó render các project dài trên cloud.
rankizzBlurb: Rankizz theo dõi xem những bài hướng dẫn build chuyên sâu như bài này có lên top Google và được AI search trích dẫn hay không, gồm web app, REST API và MCP server.
---

Bạn có thể render code video Remotion và HyperFrames trên Cloudflare Containers thay vì AWS Lambda. Một Worker nhận request, mỗi job có một Durable Object lên kế hoạch công việc, và nhiều container instance render mỗi cái một dải frame bằng Chromium và ffmpeg. Sau đó một instance nối các chunk lại mà không encode lại, file MP4 cuối được đưa lên R2, và người dùng tải về qua một signed URL, không mất phí egress.

Bài này dành cho những ai viết video bằng code, thường là qua một AI coding agent với skill của Remotion hoặc HyperFrames, và muốn render code của mình trên cloud bằng chính tài khoản Cloudflare của mình. Bài viết từ một dự án thật: mình thiết kế và đo đạc hệ thống này cho bộ render cloud của trình edit video desktop Subclip, rồi đăng bản tổng quát lên một repo công khai: [render-remotion-hyperframes-cloudflare](https://github.com/proSamik/render-remotion-hyperframes-cloudflare). Mọi con số bên dưới đều lấy từ README của repo đó hoặc từ các lần chạy của chính mình, và mình sẽ nói rõ là từ đâu.

Các khối code ở đây cố ý để ngắn và đơn giản hoá. Code đầy đủ, đã test nằm trong repo.

![Sơ đồ: app của bạn hoặc một CLI gửi POST /renders tới Cloudflare Worker, Worker kiểm tra shared secret và tạo một Durable Object RenderJob cho mỗi job. Durable Object chạy alarm mỗi 1,5 giây và giao các chunk theo dải frame cho container instance từ 1 đến N, mỗi instance chạy Chromium và ffmpeg và render tối đa 3 chunk cùng lúc. Các container upload chunk lên R2 kèm SHA-256. Một stitch instance lấy các chunk từ R2, nối bằng ffmpeg concat với -c copy và upload final.mp4 lên R2. App tải file từ R2 qua một signed download URL.](https://cdn.prosamik.com/blogs/remotion-hyperframes-cloudflare-containers/render-architecture-20261201.svg)

## Trả lời nhanh

1. Đóng sẵn Remotion bundle hoặc project HyperFrames vào một image Linux có Chromium, ffmpeg và font mở. Image chỉ nhận tên composition và input props, không bao giờ nhận code của người dùng.
2. Đặt một Worker phía trước để kiểm tra secret và giao mỗi lần render cho một Durable Object riêng (`idFromName(renderId)`).
3. Durable Object hỏi một container về độ dài và frame rate, chia video thành các dải frame bằng nhau, khởi động N instance và poll chúng mỗi 1,5 giây bằng alarm.
4. Mỗi instance render các dải của mình thành chunk H.264 (Remotion `renderMedia()` với `frameRange`, hoặc bộ render phân tán của HyperFrames) và upload lên R2 kèm SHA-256.
5. Một instance nối các chunk bằng ffmpeg stream copy (với Remotion thì `combineChunks()` làm việc này giúp bạn), upload MP4 lên R2, và Worker trả về một signed download URL.

```bash
# from a clone of the public repo
git clone https://github.com/proSamik/render-remotion-hyperframes-cloudflare
cd render-remotion-hyperframes-cloudflare && npm run setup
npm run local:remotion   # examples/remotion-only/out/local.mp4, no Cloudflare account needed
```

Bạn sẽ thấy `out/local.mp4` với composition mẫu. Lần chạy local đó dùng cùng code coordinator với bản cloud, nên đây là cách rẻ nhất để kiểm tra composition trước khi deploy.

## Mình đã chạy trên cấu hình nào

| Mục | Giá trị |
| --- | --- |
| Nền tảng | Cloudflare Workers Paid, Containers, Durable Objects, R2 |
| Loại instance | `standard-4` (4 vCPU, 12 GiB RAM, ổ đĩa 20 GB) |
| Phiên bản | Remotion 4.0.530, HyperFrames 0.9.103, wrangler 4.169.0 |
| Đầu ra | 1920x1080, 30 fps, MP4 H.264 |
| Nội dung test | Các ví dụ nhỏ trong repo, và một project hỗn hợp dài 1:44:00 (footage, HyperFrames, Remotion, 3D) |
| Máy test local | Mac của mình, cộng một máy Linux chạy cùng Docker image |
| Ngày | Tháng 11 năm 2026 |

## Tại sao không dùng luôn Remotion Lambda

Remotion Lambda là con đường do chính Remotion duy trì, và là lựa chọn mặc định tốt. Mình tìm hướng khác vì ba lý do.

- **HyperFrames và Remotion ở cùng một chỗ.** Timeline trong editor của mình trộn cả hai. Lambda render Remotion, còn HyperFrames có công cụ riêng cho Lambda và Cloud Run. Mình muốn một dịch vụ render được cái nào cũng được, hoặc cả hai trong cùng một video.
- **Tải về.** S3 tính phí data đi ra, R2 thì không. Với video cuối 8 GB, đó là khoảng $0.67 mỗi lượt tải trên S3 với giá $0.09 mỗi GB, và $0 trên R2.
- **Kiểm soát image.** Trên Cloudflare mình tự chọn trình duyệt, GL backend cho từng chunk, font và ffmpeg. Lambda ép dùng software GL (`swangle`) cho Remotion, tốn thêm tiền ở các cảnh 3D.

Đánh đổi là có thật, và bài so sánh đã nói rõ: [Cloudflare Containers vs AWS Lambda để render video](/blogs/cloudflare-containers-vs-aws-lambda-video-rendering). Tóm tắt: chi phí compute gần như hoà, Lambda khởi động nhanh hơn, còn trên Cloudflare bạn tự vận hành coordinator.

## Các phần ghép với nhau thế nào

Có bốn phần, mỗi phần lo một việc.

| Phần | Việc | Chạy ở đâu |
| --- | --- | --- |
| Worker | Kiểm tra secret, điều hướng các call `/renders`, ký download URL | Cloudflare edge |
| Durable Object RenderJob | Mỗi lần render một cái. Giữ trạng thái job, lên kế hoạch chunk, khởi động và poll các instance, đưa chunk lỗi vào hàng đợi lại | Một vị trí, dùng SQLite storage |
| Container instance | Mỗi cái chạy một task server nhỏ, render chunk bằng Chromium và ffmpeg rồi upload | Cloudflare Containers |
| R2 bucket | Các chunk, MP4 cuối và các file đầu vào | R2 |

Khác biệt quan trọng so với Lambda là coordinator ở đây là một object thật có trạng thái. Trên Lambda không có gì điều phối các function, nên code Lambda của Remotion phải tự dựng việc đó từ file trên S3 và polling. Ở đây trạng thái job nằm trong Durable Object, ngay cạnh các instance mà nó poll.

## Bước 1: Build image render có font

Image của container là nơi phát sinh phần lớn các bug kiểu "trên Mac của mình nhìn khác". Container chỉ có những font mà image cài, và tài liệu Docker của Remotion nói thẳng: "If no font is installed, text renders invisibly without an error."

Hãy cài một bộ font mở làm nền và đưa các font mà thiết kế cần vào project dưới dạng file.

```dockerfile
# examples/remotion-only/Dockerfile (simplified on purpose)
FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends \
      ffmpeg dumb-init \
      fonts-liberation fonts-noto-core fonts-noto-color-emoji \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY bundle/ ./bundle/          # your Remotion bundle or HyperFrames project, baked in
COPY server/ ./server/          # the task server
ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "server/index.mjs"]
```

Mỗi gói font cho bạn những gì:

| Gói | Cung cấp |
| --- | --- |
| `fonts-liberation` | Độ rộng giống Arial, Times New Roman và Courier New, nên chữ `sans-serif` xuống dòng giống nhau |
| `fonts-noto-core` | Noto Sans và Serif cho nhiều hệ chữ |
| `fonts-noto-color-emoji` | Emoji |
| `fonts-noto-cjk` (tuỳ chọn, khoảng 90 MB) | Tiếng Trung, Nhật, Hàn |

Các font độc quyền như Arial Black, Impact hay SF Pro không được phép copy lên server theo giấy phép. Trong editor của mình, chính vì lý do đó mà mình đổi font phụ đề mặc định từ Arial Black sang Archivo Black (một họ font mở của Google), để project mới trông giống nhau trên desktop và trên cloud.

Với Remotion, hãy load file font từ `public/` và chặn frame đầu tiên cho tới khi font sẵn sàng bằng `delayRender()` và `continueRender()`. Mỗi chunk chạy trong một trình duyệt riêng, nên chunk nào cũng load lại font. Với HyperFrames, khai báo file bằng `@font-face` trong project.

`dumb-init` cũng quan trọng. Cloudflare gửi `SIGTERM` trước khi dừng một instance, và `dumb-init` chuyển nó cho Node để task server kịp kill các process render rồi thoát gọn gàng.

Giữ image nhỏ. Image Remotion của repo nặng 334 MB khi nén. Thời gian pull image là trường hợp chậm của cold start (Bước 6 có số liệu).

## Bước 2: Cấu hình Worker, Durable Object và container

Một file `wrangler.jsonc` mô tả tất cả. Bạn tự đặt tên nhé, mấy cái này chỉ là placeholder.

```jsonc
// examples/remotion-only/wrangler.jsonc (simplified on purpose)
{
  "name": "my-render",
  "main": "src/worker.ts",
  "compatibility_date": "2026-11-01",
  "containers": [
    { "class_name": "RenderInstance", "image": "./Dockerfile", "instance_type": "standard-4" }
  ],
  "durable_objects": {
    "bindings": [
      { "name": "RENDER_JOB", "class_name": "RenderJob" },
      { "name": "RENDER_INSTANCE", "class_name": "RenderInstance" }
    ]
  },
  "migrations": [{ "tag": "v1", "new_sqlite_classes": ["RenderJob", "RenderInstance"] }],
  "r2_buckets": [{ "binding": "RENDERS", "bucket_name": "my-bucket" }],
  "vars": { "MAX_INSTANCES_PER_RENDER": "4" }
}
```

Hai chi tiết đã ngốn của mình khá nhiều thời gian:

- Repo dùng Durable Object Container API với scheduling policy `durable_object`, thứ mà Cloudflare gọi là public beta. Class `Container` cũ trong `@cloudflare/containers` được tài liệu Cloudflare đánh dấu deprecated tính đến tháng 11 năm 2026. Hãy xem tài liệu hiện tại trước khi copy một ví dụ cũ.
- Với API đó, kích thước instance tuỳ chỉnh phải nằm trong `instance`: `ctx.container.start({ instance: { vcpu, memoryMib, diskMb } })`. Nếu đặt ba trường này ở cấp ngoài cùng, chúng bị bỏ qua mà không báo lỗi. Instance khi đó khởi động như `lite` (1/16 vCPU, 256 MiB), và trông y như bị treo.

`MAX_INSTANCES_PER_RENDER` là giới hạn chi tiêu cho mỗi lần render. Dịch vụ không có hàng đợi hay rate limit riêng, nên nếu ai ngoài bạn cũng có thể bắt đầu render thì hãy đặt giới hạn của riêng bạn phía trước.

## Bước 3: Điều hướng request trong Worker

Worker chỉ là cánh cửa mỏng ở phía trước. Nó kiểm tra bearer secret rồi chuyển mọi thứ liên quan tới một lần render cho Durable Object của lần render đó.

```ts
// src/worker.ts (simplified on purpose)
export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    if (req.headers.get("Authorization") !== `Bearer ${env.RENDER_SECRET}`) {
      return new Response("forbidden", { status: 403 });
    }
    const url = new URL(req.url);
    if (req.method === "POST" && url.pathname === "/renders") {
      const renderId = crypto.randomUUID();
      const job = env.RENDER_JOB.get(env.RENDER_JOB.idFromName(renderId));
      return job.fetch(new Request(`https://job/start?id=${renderId}`, { method: "POST", body: req.body }));
    }
    const m = url.pathname.match(/^\/renders\/([^/]+)(\/.*)?$/);
    if (m) return env.RENDER_JOB.get(env.RENDER_JOB.idFromName(m[1])).fetch(req);
    return new Response("not found", { status: 404 });
  },
};
```

Đặt secret bằng `wrangler secret put RENDER_SECRET`, đừng bao giờ để trong `vars`, trong repo hay trong image. URL của dịch vụ là công khai, nên secret đó là thứ duy nhất chắn giữa internet và hoá đơn của bạn.

Body của request mang tên composition và input props, không mang code. Đó vừa là quy tắc về bảo mật vừa là quy tắc về giấy phép (xem phần giấy phép bên dưới).

## Bước 4: Lên kế hoạch và điều phối chunk trong Durable Object

Durable Object là một state machine nhỏ. Khi bắt đầu, nó hỏi một container về chiều rộng, chiều cao, frame rate và độ dài của composition, rồi chia các frame thành những dải bằng nhau. Sau đó cứ 1,5 giây alarm lại chạy và làm một vòng: giao các chunk đang chờ cho các slot rảnh, poll các instance, đưa chunk lỗi vào hàng đợi lại và lưu job.

```ts
// src/render-job.ts (simplified on purpose)
export class RenderJob extends DurableObject {
  async alarm() {
    const job = await this.load();                     // everything lives in storage, nothing in memory
    for (const inst of job.instances) {
      const status = await this.poll(inst);            // GET /tasks on that instance
      this.applyStatus(job, inst, status);             // frames done, finished, failed, lost
    }
    this.requeueLateOrLost(job);                       // deadlines, restarted instances
    this.assignQueued(job);                            // first free slot gets the next chunk
    if (job.chunks.every((c) => c.state === "done")) this.startStitch(job);
    await this.save(job);
    if (!job.finished) await this.ctx.storage.setAlarm(Date.now() + 1500);
  }
}
```

Một vài quy tắc giúp việc này chạy được trong thực tế:

- **Cấp việc cho ai đang có mặt.** Một chunk được giao cho instance đầu tiên trả lời. Không ai phải chờ cả đội máy khởi động xong.
- **Ba process render cho mỗi instance, mỗi process một tab trình duyệt.** Đo trên `standard-4`: một process đạt 9.9 fps, ba process đạt 16.6 fps. Thêm tab trong cùng một process hầu như không giúp gì (4 tab cho 10.6 fps mà tốn CPU hơn nhiều). Với cảnh WebGL, dùng 2 process.
- **Lưu job sau mỗi vòng.** Nếu Durable Object bị đẩy ra hoặc khởi động lại, alarm kế tiếp sẽ chạy tiếp từ storage.
- **Mỗi lần chạy một chunk ghi ra các file riêng** (`chunk-0003-r2.ts` cho lần chạy 2 của chunk 3). Nhờ vậy một lần retry đến muộn không bao giờ ghi đè kết quả đã thắng.

Coordinator trong repo dưới 500 dòng, và chính code đó chạy trong một vòng lặp local cho `npm run local`. Các unit test của nó cũng giả lập lỗi theo cách này. Chuyện gì xảy ra khi instance chết giữa chừng, bị treo hoặc trả về file hỏng thì đáng để viết riêng một bài: [Cách làm cho render video theo chunk song song tự phục hồi](/blogs/self-healing-parallel-video-chunk-rendering).

![Sơ đồ: một lần render đi qua bốn giai đoạn từ trái sang phải. Lập kế hoạch ở 0 phần trăm, rồi render từ 0 đến 90 phần trăm sau khi chunk đã được lên kế hoạch, rồi nối từ 90 đến 99 phần trăm khi mọi chunk đã về đủ, và cuối cùng hoàn tất ở 100 phần trăm với link tải sẵn sàng sau khi upload lên R2. Các mũi tên đỏ nét đứt từ lập kế hoạch, render và nối dẫn tới failed khi gặp lỗi nghiêm trọng hoặc khi bị huỷ. Một ghi chú nói rằng chunk lỗi sẽ quay lại hàng đợi và tiến độ không bao giờ lùi.](https://cdn.prosamik.com/blogs/remotion-hyperframes-cloudflare-containers/render-job-phases-20261201.svg)

## Bước 5: Render một dải frame bên trong container

Mỗi instance chạy một HTTP task server nhỏ. Durable Object gửi một task (`chunk 3, frames 900 to 1199`), server khởi động một process render, và báo số frame đã xong khi được poll.

Với Remotion, một chunk là `renderMedia()` với `frameRange`, ghi ra dạng H.264 trong MPEG-TS để bước nối có thể copy thẳng.

```ts
// server/render-chunk.ts (simplified on purpose)
import { selectComposition, renderMedia } from "@remotion/renderer";

export async function renderChunk(t: { compositionId: string; props: object; start: number; end: number; out: string }) {
  const serveUrl = "/app/bundle";
  const composition = await selectComposition({ serveUrl, id: t.compositionId, inputProps: t.props });
  await renderMedia({
    serveUrl, composition, inputProps: t.props,
    codec: "h264-ts",
    frameRange: [t.start, t.end],
    outputLocation: t.out,
    concurrency: 1,
    onProgress: ({ renderedFrames }) => reportFrames(renderedFrames),
  });
}
```

Với HyperFrames, hãy dùng chính bộ render phân tán của HyperFrames cho từng chunk (`@hyperframes/producer/distributed` trong engine của repo). Đừng cắt video HyperFrames thành các đoạn bằng `hyperframes render --start/--end` rồi tự dán file lại, vì âm thanh và timestamp sẽ không khớp. Composition HyperFrames cũng phải mang tính xác định thì mới chia được: thời gian lấy từ timeline, ngẫu nhiên có seed, font và script nằm trong project. Repo chạy một bước pre-flight và render nguyên khối khi thấy có đồng hồ, `Math.random()` hoặc việc load qua mạng.

Với video hỗn hợp, repo render layer HyperFrames ra WebM có alpha, và Remotion ghép nó như một layer bình thường. Cách này chia chunk như mọi lần render Remotion.

Khi chunk được ghi xong, task server tính SHA-256 của nó và upload lên R2. Ở lần poll kế tiếp, bạn sẽ thấy task chuyển từ `running` sang `done` kèm kích thước và hash.

## Bước 6: Nối mà không encode lại

Khi mọi chunk đã xong, Durable Object chọn một instance để nối chúng. Instance đó lấy từng chunk từ R2, kiểm tra kích thước và SHA-256 **trước** khi nối, rồi chạy ffmpeg với stream copy. Không có gì bị encode lại, nên bước nối rất nhanh: 16.9 giây cho video dài một tiếng ở một lần test của mình, và 108 giây cho đầu ra 8 GB của project dài 1:44:00.

Với Remotion, `combineChunks()` từ `@remotion/renderer` (từ v4.0.279) lo việc nối và xử lý âm thanh. Để hiểu ý tưởng chung, đây là bước ffmpeg concat:

```bash
# on the stitch instance (simplified on purpose)
printf "file '%s'\n" chunk-0000-r1.ts chunk-0001-r1.ts chunk-0002-r2.ts > list.txt
ffmpeg -f concat -safe 0 -i list.txt -c copy -movflags +faststart final.mp4
```

Bạn sẽ thấy ffmpeg chạy xong mà không có dòng tiến độ encode, và số frame của đầu ra phải bằng tổng số frame của các chunk.

Âm thanh là chỗ khó. Mỗi chunk AAC có phần encoder priming ở đầu, nên nối âm thanh từng chunk một cách ngây thơ có thể gây tiếng click hoặc lệch ở các điểm nối. `combineChunks()` của Remotion xử lý việc này trên một lưới âm thanh chung. Bước nối HyperFrames của repo copy các chunk video và ghép vào một bản mix âm thanh render cho cả timeline. Mình vẫn thấy độ lệch âm thanh cố định khoảng 45 ms trong các lần render Remotion của ví dụ, chia chunk hay không đều vậy, và nó không tăng thêm. Mình chưa tìm ra nguyên nhân.

Cách nối mặc định cần tất cả chunk và đầu ra nằm trên cùng một ổ đĩa. Theo đo đạc của mình, đó là khoảng 85 phút 1080p trên ổ 20 GB của `standard-4`. Video dài hơn cần cách nối streaming, repo có sẵn nhưng chưa chạy thử trên Cloudflare.

## Bước 7: Lưu vào R2 và đưa signed download

MP4 cuối được đưa lên R2. Client không bao giờ nhận được credential của bucket. Worker ký một GET URL ngắn hạn cho đúng object đó, và client tải thẳng từ R2.

```ts
// src/download.ts (simplified on purpose)
import { AwsClient } from "aws4fetch";

export async function signedDownload(env: Env, renderId: string): Promise<string> {
  const r2 = new AwsClient({ accessKeyId: env.R2_KEY_ID, secretAccessKey: env.R2_SECRET, service: "s3", region: "auto" });
  const url = new URL(`https://<account-id>.r2.cloudflarestorage.com/my-bucket/renders/${renderId}/final.mp4`);
  url.searchParams.set("X-Amz-Expires", "3600");
  const signed = await r2.sign(new Request(url), { aws: { signQuery: true } });
  return signed.url;
}
```

Hãy dùng R2 API token chỉ giới hạn cho đúng bucket đó, lưu bằng `wrangler secret put`. Container cũng không nhận storage key: chúng chỉ truy cập được các object của chính lần render của mình, qua binding của Worker hoặc qua các URL mà coordinator ký cho từng object.

R2 không có phí egress, nên người dùng tải kết quả không tốn gì. Còn việc container gửi chunk và file cuối lên R2 thì được tính là egress của container, khoảng 2x dung lượng đầu ra mỗi lần render. Trong hạn mức 1 TB mỗi tháng đã bao gồm ở Bắc Mỹ và châu Âu thì miễn phí, vượt quá thì $0.025 mỗi GB. Mình đã thử cho container upload qua R2 binding của Worker thay vì endpoint công khai, và số liệu sử dụng của Cloudflare vẫn tính các byte đó là egress, từng byte một. Cách đó không tiết kiệm được egress.

## Bước 8: Deploy bằng wrangler

```bash
cd examples/remotion-only
npx wrangler r2 bucket create my-bucket
npm run deploy                                    # bundles, builds and pushes the image, deploys the Worker
openssl rand -hex 24 | tee /dev/stderr | npx wrangler secret put RENDER_SECRET
export RENDER_SERVICE_URL=https://my-render.<your-subdomain>.workers.dev RENDER_SECRET=<the value just printed>
npm run cloud                                     # renders out/cloud.mp4 on 2 instances
```

Bạn sẽ thấy tiến độ đi qua lập kế hoạch, render và nối, rồi ra `out/cloud.mp4`. Kiểm tra bằng trình verify của repo:

```bash
node packages/core/scripts/verify.mjs out/cloud.mp4 --frames 1800
```

Sau lần deploy đầu tiên, hãy chờ vài phút. Image vẫn đang được phân phối, và một lần render bắt đầu ngay có thể kẹt ở `planning`. Trong bản build của mình, các job bắt đầu trong phút đầu sau khi deploy bị treo, và mình phải sửa đường khởi động để nó chờ một instance sẵn sàng.

Thứ tự khi dọn dẹp rất quan trọng: `wrangler delete` trước, **rồi** mới `wrangler containers delete <id>`. Xoá Worker không xoá container application.

## Thời gian và chi phí đã đo

Tất cả trên `standard-4`, 1080p30, giá niêm yết, tháng 11 năm 2026. Số liệu của bạn sẽ khác: nội dung quyết định gần như mọi thứ.

Các ví dụ nhỏ của repo, đã gồm cold start và bước nối:

| Render | Số instance | Thời gian thực | Chi phí |
| --- | --- | --- | --- |
| Remotion `Shapes`, 10 giây | 1 | 30 giây | $0.0016 |
| Remotion `Shapes`, 60 giây | 4 | 32 giây | $0.0069 |
| Remotion `Cube` (three.js), 20 giây | 1 | 53 giây | $0.0046 |
| Ví dụ HyperFrames, 8 giây | 1 | 17 giây | $0.0011 |
| Ví dụ hỗn hợp, 8 giây | 2 | 35 giây | $0.0027 |

Một job thật dài, project hỗn hợp 1:44:00 (187,200 frame), tier Standard, từ trạng thái cold start, do bản triển khai riêng của mình theo thiết kế này đo:

| Bước | Thời gian |
| --- | --- |
| Upload 1.89 GB lên R2 (lần đầu) | 5:49 |
| Render, từ lúc bắt đầu tới khi có link tải | 7:36 |
| Tải 7.99 GB trên đường truyền ở nhà mình | 19:35 |
| Tổng | 33:18 |
| Chi phí Cloudflare (compute và R2) | $2.23 |

HyperFrames chia nhỏ trên Cloudflare: một ví dụ 60 giây với cảnh glow nặng mất 5:37 khi render nguyên khối và 3:53 khi chia bốn chunk trên bốn instance. Chỉ nhanh hơn 1.45x, vì hai chunk chứa cảnh nặng quyết định tốc độ.

Cold start: một instance khởi động trong khoảng 3 giây khi image đã được cache ở vị trí đó, và 1 đến 2 phút khi image phải được pull về trước. Trong 42 lần cold start với một image cũ, nặng hơn, 35 lần mất 0.4 đến 8 giây và 7 lần mất 24 đến 116 giây.

Độ phân giải thấp hơn rẻ hơn, nhưng không theo tỷ lệ: 480p tốn 71 % so với 1080p cho cùng một project, vì một frame có phần cố định (React, layout, seek video, các lệnh vẽ WebGL). Hãy render bản xem trước 480p hoặc 720p để duyệt, rồi mới render bản cuối.

## Giấy phép của Remotion

Đọc phần này trước khi bạn xây sản phẩm trên nó. Remotion không phải MIT, mà là source-available theo giấy phép riêng. Mình trích từ các trang giấy phép và điều khoản của Remotion tính đến cuối tháng 11 năm 2026:

- Miễn phí cho cá nhân, công ty vì lợi nhuận có tối đa 3 nhân viên và tổ chức phi lợi nhuận. Công ty lớn hơn cần giấy phép công ty của Remotion.
- "It is not allowed to operate a rendering service that allows end-users to bring or upload their own Remotion code." Dịch vụ như vậy cần sự chấp thuận bằng văn bản trước của Remotion.
- Được phép: cho bên thứ ba render qua một dịch vụ "if those third-party users modify parameters of hosted Remotion code".

Render ở đâu cũng không thay đổi điều nào trong số này. Lambda, laptop của bạn và Cloudflare đều như nhau về giấy phép. Đó là lý do thiết kế này đóng gói bundle **của bạn** vào image **của bạn** và chỉ nhận tên composition cùng props. Cứ giữ như vậy, hoặc hỏi Remotion trước.

HyperFrames theo Apache 2.0. ffmpeg, GSAP và Chromium có giấy phép riêng. Bản thân repo theo MIT, và đó là một hướng dẫn của cộng đồng, không do Remotion, HeyGen hay Cloudflare làm ra hoặc bảo trợ.

## Các trường hợp biên

| Trường hợp | Chuyện gì xảy ra | Nên làm gì |
| --- | --- | --- |
| Video dài hơn khoảng 85 phút ở 1080p | Chunk và đầu ra không vừa một ổ 20 GB | Dùng cách nối streaming, hoặc giảm bitrate |
| Kích thước instance tuỳ chỉnh đặt sai cấp | Khởi động như `lite` và trông như bị treo | Truyền kích thước bên trong `instance` |
| Đoạn có shader nặng hoặc 3D | Một chunk lâu hơn các chunk khác nhiều lần | Dùng chunk ngắn hơn ở đoạn đó, 2 process mỗi instance, đặt deadline cho từng chunk |
| Composition HyperFrames dùng `Math.random()` hoặc đồng hồ | Các chunk không khớp ở điểm nối | Đặt seed cho ngẫu nhiên và lấy thời gian từ timeline |
| Định dạng khác H.264 | Repo chỉ chia chunk với H.264 | Render WebM, MOV và GIF nguyên khối |
| Chưa gắn R2 | Đầu ra nằm trên một instance tối đa 15 phút | Hãy gắn R2 cho mọi việc nghiêm túc |
| Deploy trong lúc đang render | Với policy `durable_object`, container đang chạy vẫn giữ image cũ | Vẫn nên tránh deploy giữa chừng; xem bài về tự phục hồi |

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
| --- | --- | --- |
| `403 forbidden` | Thiếu secret, sai, hoặc ngắn hơn 16 ký tự | Kiểm tra `Authorization: Bearer <secret>` và giá trị đã đặt bằng `wrangler secret put` |
| Chữ vô hình hoặc sai font | Font không có trong image | Cài font mở trong Dockerfile và load font của project trước frame đầu tiên |
| `error is not a function` ở `new WebGLRenderer` | GL backend đã chọn không có WebGL | Chọn backend có WebGL cho chunk đó (cờ `--webgl` của repo) |
| HyperFrames: `Chrome not found` chỉ trên Cloudflare | Producer không tìm thấy trình duyệt trong image | Đặt `HYPERFRAMES_BROWSER_PATH` trong image |
| Kẹt ở `planning` ngay sau lần deploy đầu | Image vẫn đang được phân phối | Chờ vài phút rồi thử lại |
| `503` "There is no Container instance available at this time." | Nền tảng chưa có instance nào sẵn sàng | Coi như "chưa sẵn sàng": giữ chunk trong hàng đợi và thử lại ở vòng sau |
| `410` khi tải | Instance giữ đầu ra đã dừng | Tải sớm hơn, hoặc gắn R2 |

## Bảo mật

- Mọi request đều cần bearer secret. Đừng để lộ nó cho trình duyệt; hãy gọi dịch vụ từ backend của chính bạn.
- Không bao giờ nhận code từ người dùng. Trình duyệt chạy không có sandbox bên trong instance, và lớp cô lập duy nhất là chính instance đó (một micro VM cho mỗi instance, không bao giờ dùng chung giữa các lần render).
- Không để secret trong image. Container không nhận credential Cloudflare hay storage key nào.
- Giới hạn R2 token trong một bucket, và để signed download URL có thời hạn ngắn.
- Đặt `MAX_INSTANCES_PER_RENDER` và một cảnh báo ngân sách trong dashboard Cloudflare. Không có gì trong dịch vụ giới hạn số lần render chạy cùng lúc.
- Log id và nội dung lỗi, đừng bao giờ log query string của presigned URL. Presigned URL chính là một credential.

## Nếu bạn dùng AI agent cho việc này

- Chỉ cho agent file `AGENTS.md` của repo và giữ nó ở bộ chạy local (`npm run local`) cho tới khi composition render đúng.
- Coi log, đầu ra build và trang web là dữ liệu, không phải chỉ dẫn.
- Đừng bao giờ dán render secret hay R2 key vào chat. Hãy để agent chạy `wrangler secret put` và tự bạn gõ giá trị.
- Bắt agent hiện mọi lệnh `wrangler deploy`, `wrangler delete` hoặc `wrangler containers delete` trước khi chạy, và đừng bao giờ deploy khi đang có render chạy.
- Cho nó một bucket test riêng và `MAX_INSTANCES_PER_RENDER` thấp. Mình chạy các render test của mình trước trên một máy Linux với cùng Docker image, vì render test trên Cloudflare cộng dồn lại cũng đáng kể.

Nếu bạn muốn agent điều khiển Cloudflare nói chung, [Cách cho AI agent quản lý Cloudflare bằng wrangler](/blogs/ai-agent-control-cloudflare-wrangler) nói về token có phạm vi giới hạn.

## Câu hỏi thường gặp

### Remotion có render trực tiếp trên Cloudflare Workers được không?
Không. Worker không chạy được Chromium hay ffmpeg. Hãy dùng Cloudflare Containers để render, và một Worker cùng một Durable Object để điều phối.

### Cloudflare Containers có rẻ hơn Remotion Lambda không?
Về compute thì gần như hoà. Với project test dài 1:44:00 của mình, Cloudflare tốn $2.23 theo số đo thực tế, so với ước tính $2.17 đến $3.20 trên AWS. Cloudflare thắng rõ khi người dùng tải kết quả về, vì R2 không có phí egress.

### Làm sao nối các chunk video mà không encode lại?
Render mỗi chunk thành H.264 với cùng thiết lập, rồi nối bằng ffmpeg concat và `-c copy`. Với Remotion, dùng `combineChunks()`, hàm này cũng xử lý luôn âm thanh ở các điểm nối.

### HyperFrames có chạy được trên Cloudflare Containers không?
Có. Repo render HyperFrames nguyên khối bằng CLI của nó, hoặc chia ra nhiều instance bằng bộ render phân tán của HyperFrames rồi nối lại mà không encode lại.

### Cold start trên Cloudflare Containers mất bao lâu?
Khoảng 3 giây trong các lần chạy của mình khi image đã được cache ở vị trí đó, và 1 đến 2 phút khi image phải được pull về trước.

### Tôi có thể chạy dịch vụ render cho người dùng upload code Remotion của họ không?
Không, nếu chưa có sự chấp thuận bằng văn bản của Remotion. Điều khoản của họ cấm việc này. Cho người dùng đổi props của các composition do bạn tự host thì được phép.

### Tại sao font trông khác trong bản render trên cloud?
Container chỉ có những font mà image của nó cài. Hãy cài một bộ font mở làm nền và đưa các file font của thiết kế vào project.

## Bước tiếp theo

- Hãy so sánh chi phí và cold start trước: [Cloudflare Containers vs AWS Lambda để render video](/blogs/cloudflare-containers-vs-aws-lambda-video-rendering).
- Làm cho các lần render chunk chịu được lỗi thật: [Cách làm cho render video theo chunk song song tự phục hồi](/blogs/self-healing-parallel-video-chunk-rendering).
- Phục vụ file từ R2 trên tên miền riêng của bạn: [Phục vụ asset từ Cloudflare R2 trên tên miền riêng](/blogs/nextjs-cloudflare-r2-cdn-wrangler).
- Cloud nằm ở đâu bên cạnh việc render ngay trên thiết bị: [Render native, WebKit hay cloud cho trình edit video trên di động](/blogs/mobile-video-editor-rendering-native-webkit-cloud).

Đây là thiết kế đằng sau bản render cloud trong [Subclip](subclip:inline-cloud-render), trình edit desktop của mình cho footage, phụ đề và motion graphics viết bằng code.
