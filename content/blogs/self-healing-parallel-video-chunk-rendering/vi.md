---
title: Cách làm cho render video song song theo chunk tự phục hồi (deadline, checksum, retry)
seoTitle: Render video song song tự phục hồi: deadline, retry
description: Bốn lỗi thật khi render video theo chunk trên cloud và cách sửa: deadline, watchdog trong container, kiểm tra SHA-256, retry trên instance mới, event PostHog.
category: Observability
publishedAt: 2026-12-01T06:32:15+05:30
updatedAt: 2026-12-01T06:32:15+05:30
order: 132
readTime: 16 min
primaryKeyword: render video song song tự phục hồi
keywords: [render video tự phục hồi, render chunk song song retry, deadline watchdog khi render video, kiểm tra sha-256 chunk, lỗi render phân tán, cloudflare containers bị restart, remotion render bị treo, posthog error tracking render job, hedged requests chunk chậm]
related: [remotion-hyperframes-cloudflare-containers, cloudflare-containers-vs-aws-lambda-video-rendering, posthog-error-tracking-coolify-vercel, compare-two-video-renders-ssim-ffmpeg]
subclipBlurb: Subclip là app edit video trên desktop, có thể render các project dài trên cloud, và những quy tắc tự phục hồi này giúp một chunk lỗi không biến thành một lần export thất bại.
rankizzBlurb: Rankizz theo dõi xem các bài kỹ thuật như bài này có lên top Google và được AI search trích dẫn hay không, với web app, REST API và MCP server.
---

Render video song song là chia video thành nhiều chunk, render cùng lúc trên nhiều máy rồi ghép lại. Chunk càng nhiều thì job lớn nào cũng có chuyện: instance bị restart, render đứng hình, file đến nơi bị hỏng, hoặc cả job ngồi chờ một thứ không tồn tại. Một hệ render tự phục hồi coi những chuyện đó là bình thường. Mỗi chunk có một deadline, render nào không ra thêm frame thì bị kill, mọi file đều được kiểm tra bằng SHA-256, retry trên instance mới, và mỗi lỗi được ghi thành một event có cấu trúc.

Bài này dành cho bạn nếu đang chạy render theo chunk (Remotion, HyperFrames, ffmpeg, Blender) trên container hoặc serverless function. Mình viết từ một lần build thật. Cả bốn lỗi dưới đây đều gặp khi mình làm cloud renderer cho app edit video desktop Subclip, chạy trên Cloudflare Containers, còn các cách sửa chung nằm trong repo công khai [render-remotion-hyperframes-cloudflare](https://github.com/proSamik/render-remotion-hyperframes-cloudflare). Kiến trúc thì mình đã viết ở bài [Cách render Remotion và HyperFrames trên Cloudflare Containers](/blogs/remotion-hyperframes-cloudflare-containers).

Hai trong bốn nguyên nhân đến giờ mình vẫn chưa giải thích được hết, và chỗ nào liên quan mình đều nói thẳng. Cách sửa không phụ thuộc vào việc bạn biết nguyên nhân.

![Sơ đồ: máy trạng thái của một chunk. Chunk bắt đầu ở queued, chuyển sang rendering trên một instance khi có instance rảnh, sang uploaded và kiểm tra SHA-256 sau frame cuối, rồi sang done và verified khi hash khớp. Từ rendering, nếu quá deadline, không có tiến triển hoặc mất instance thì chunk quay lại hàng đợi để chạy trên instance mới, vẽ màu đỏ. Từ uploaded, hash sai ba lần cũng đưa chunk về re-queued. Re-queued quay lại queued ở vòng sau, hoặc sang job failed khi hết lượt retry. Ghi chú: chunk chậm nhưng còn sống sẽ được chạy thêm một hedge trên instance khác, kết quả nào đến trước thì thắng.](https://cdn.prosamik.com/blogs/self-healing-parallel-video-chunk-rendering/chunk-state-machine-20261201.svg)

## Trả lời nhanh

1. **Cho mỗi chunk một deadline và một giới hạn không tiến triển.** Trong thiết kế của mình: deadline `max(300 s, frames / 1.5 fps)`, và không có frame mới trong `max(150 s, deadline / 2)`. Vượt một trong hai thì hủy instance và đưa chunk về hàng đợi.
2. **Chạy một watchdog bên trong container**, kill tiến trình render nếu một khoảng thời gian không có frame nào hoàn thành. Đừng tin vào timeout của chính renderer.
3. **Kiểm tra SHA-256 ở mỗi chặng chuyển file.** Lệch thì tải lại (tối đa 3 lần), rồi render lại chunk. Chuyển chunk qua object storage, đừng chuyển trực tiếp từ container sang container.
4. **Retry trên instance mới, và đếm lỗi theo bên gây ra.** Instance restart không tiêu hao lượt retry của chunk; chunk cứ tự văng lỗi thì có.
5. **Không bao giờ deploy khi job đang chạy, và ghi mọi lỗi** thành một event có cấu trúc, gồm job id, chunk, lần thử, instance và phase.

```ts
// coordinator/limits.ts (simplified on purpose)
const deadlineSeconds = Math.max(300, chunk.frames / 1.5);
const noProgressSeconds = Math.max(150, deadlineSeconds / 2);
```

## Mình chạy trên môi trường nào

| Mục | Giá trị |
| --- | --- |
| Nền tảng | Cloudflare Containers (`standard-4`), Workers, Durable Objects, R2 |
| Renderer | Render phía server của Remotion và HyperFrames, Chromium và ffmpeg trong image Linux |
| Coordinator | Một Durable Object cho mỗi job, poll từng instance mỗi 1,5 s |
| Job test | Khoảng 93 job ở vòng đầu, rồi các project dài một giờ và 1:44:00 trên 24 đến 292 instance |
| Error tracking | PostHog |
| Thời gian | Tháng 11/2026 |

## Những gì hỏng đầu tiên

Bốn lỗi này xảy ra trên Cloudflare Containers thật, theo đúng thứ tự, trước khi phần lớn các cách sửa ra đời.

| Lỗi | Tần suất | Nguyên nhân | Cách sửa |
| --- | --- | --- | --- |
| Instance restart giữa chừng một chunk | 3 job ở vòng đầu; sau đó 44 trên 952 lần chạy chunk trong một job | Đã xác nhận cho vòng đầu: chính các lần deploy của mình làm restart instance đang chạy. Các trường hợp khác: chưa rõ | Retry trên instance mới, không tính vào chunk; không deploy giữa job |
| Render treo và không bao giờ trả về | 1 nhóm chunk trong job dài một giờ | Chưa rõ hết. Timeout của chính renderer không bao giờ kích hoạt | Deadline cho từng chunk, giới hạn không tiến triển, watchdog trong container |
| File chunk bị hỏng khi chuyển | 7 đến 19 trên 144 file chunk mỗi lần export | File đi từ container sang container qua Worker. Vì sao: chưa rõ | SHA-256 ở mỗi chặng, retry, chuyển qua R2 |
| Job đứng yên trong khi không có gì chạy | Hầu hết các nhóm chunk trong một lần chạy 24 instance | Client đọc "chưa có instance nào sẵn sàng" thành lỗi | Coi `503` đó là "chưa sẵn sàng", để chunk nằm lại trong hàng đợi |

### 1. Chính lần deploy của mình restart instance giữa chừng một chunk

Ở vòng test đầu tiên, ba job mất chunk giữa lúc đang render. Task server của instance chạy lại được nhưng không còn nhớ task, và file thì mất hết. Thủ phạm là mình: mình đang deploy bản sửa trong lúc job chạy, và với chính sách scheduling `default` cũ, mỗi lần deploy sẽ cuốn qua các instance đang chạy (`SIGTERM`, rồi `SIGKILL` sau 15 phút). Ở một job sau đó, 44 trên 952 lần chạy chunk bị mất vì restart, phần lớn ngay sau một lần deploy.

Không phải restart nào cũng do mình. Trong một job dài một giờ, một nhóm chunk bị mất do restart ở phút 8 giây 19, lúc đó không có deploy nào đang chạy. Tài liệu của Cloudflare nói các host được restart "on an irregular cadence". Mình không phân biệt được restart của nền tảng với một lần crash, vì instance chết mang log đi theo.

### 2. Một render bị treo và timeout không bao giờ kích hoạt

Một video dài một giờ (108.000 frame) được chia thành 48 nhóm, mỗi nhóm 2.250 frame, chạy trên tối đa 24 instance. Đến 21:20 sau khi gửi, 47 trên 48 nhóm đã xong. Rồi tiến độ đứng ở 98 % suốt bốn phút. Một instance đang render đoạn từ 45:00 đến 46:15 của video và không bao giờ trả về. Timeout 180 giây của Remotion không kích hoạt, nghĩa là nhiều khả năng trình duyệt hoặc phần giải mã video bị đơ, chứ không phải một frame chậm. Client test của mình không có deadline cho từng nhóm nên cứ ngồi chờ.

Đến phút thứ 25 mình dừng instance đó bằng tay. Đoạn đó chạy lại trên một instance mới và mất thêm khoảng 18 phút. Cả job xong lúc 44:12, trong đó hơn nửa thời gian là của một nhóm.

Khi mình render các đoạn ngắn của khoảng đó trên instance mới, chúng vẫn xong, nhưng chỉ 0,3 đến 0,7 fps so với khoảng 10 fps ở phần còn lại của project, trên mọi instance đã thử. Vậy một phần câu chuyện là có một đoạn chậm bất thường trong project, và một phần là có một render thật sự không bao giờ quay lại. Mình không biết tầng nào gây ra đoạn chậm đó. Cách sửa xử lý được cả hai.

### 3. Chunk đến nơi bị hỏng mà không có lỗi nào xuất hiện

Khi chunk đi từ một container qua Worker đến container ghép, một số đến nơi đúng độ dài nhưng sai byte. Không có lỗi ở cả hai phía. Cứ mỗi lần export có 7 đến 19 trên 144 file chunk bị vậy, và 1 trên 12 trong một test riêng, trong khi tải chính các file đó về Mac của mình thì 12 trên 12 đều sạch. Ở job dài một giờ, bước kiểm tra đã bắt và lặp lại 31 lần chuyển bị hỏng. Ở một job rộng hơn sau đó là 89 trên 1.800 lần chuyển. Trước khi có bước kiểm tra, hai output đơn giản là sai.

Mình không biết vì sao đường đó làm hỏng dữ liệu. Có vẻ là lỗi khi streaming qua chặng đó. Qua R2 thì mình không thấy lần lệch nào trong 1.200 cộng 3.600 lần upload chunk và số lần download tương ứng.

### 4. Job đứng yên trong khi không có gì chạy

Ở một lần chạy 24 instance, hầu hết các nhóm chunk fail ngay lập tức. Thực ra không có gì hỏng. Cloudflare cấp instance chậm (tới 3 phút) và trả về `503` "There is no Container instance available at this time." Client test của mình đọc đó là lỗi. Về sau, khi 152 instance đang được cấp, mình thấy đúng `503` đó 121 lần.

Một kiểu đứng khác liên quan: các job bắt đầu trong phút đầu sau một lần deploy bị treo khi image mới vẫn đang được phân phối. Nhìn từ ngoài thì hai trường hợp giống hệt nhau: job nằm ở một phần trăm nào đó và không có instance nào làm việc.

## Bước 1: Mô hình hóa mỗi chunk thành một máy trạng thái

Mọi cách sửa bên dưới đều là một chuyển trạng thái trong một máy trạng thái nhỏ cho từng chunk. Hãy giữ nó tường minh, lưu lại sau mỗi vòng, và để nó là nơi duy nhất quyết định chuyện gì xảy ra tiếp theo.

| Trạng thái | Chuyển sang | Khi nào |
| --- | --- | --- |
| `queued` | `rendering` | Một instance còn slot trống |
| `rendering` | `uploaded` | Frame cuối đã được ghi và task báo kích thước cùng hash |
| `rendering` | `queued` | Quá deadline, không có tiến triển, hoặc mất instance |
| `uploaded` | `done` | SHA-256 của file đã lưu khớp |
| `uploaded` | `queued` | Lệch ba lần liên tiếp |
| `queued` | job `failed` | Hết lượt retry do lỗi của chính chunk |

Hai quy tắc giúp retry an toàn:

- **Mỗi lần chạy ghi file riêng của nó.** Lần chạy 2 của chunk 3 ghi `chunk-0003-r2.ts`, không bao giờ là `chunk-0003.ts`. Một lần chạy đến muộn chỉ có thể ghi file của chính nó, và bước ghép được báo chính xác lần chạy nào thắng, kèm kích thước và hash.
- **Coordinator không giữ gì trong bộ nhớ giữa các vòng.** Job được lưu sau mỗi vòng (trên Cloudflare là storage của Durable Object). Nếu bản thân coordinator restart, alarm kế tiếp sẽ poll lại mọi thứ, và một task mà instance của nó không còn biết thì chỉ là lỗi loại 1.

## Bước 2: Cho mỗi chunk một deadline và một giới hạn không tiến triển

Deadline bắt chunk chạy quá lâu. Giới hạn không tiến triển bắt chunk đã dừng hẳn. Bạn cần cả hai: một render đơ ở frame 12 không nên phải chờ deadline 300 giây mới bị phát hiện.

```ts
// coordinator/check-chunk.ts (simplified on purpose)
function checkRunning(run: Run, now: number): "ok" | "deadline" | "hung" {
  const deadline = Math.max(300, run.frames / 1.5) * 1000;
  const noProgress = Math.max(150_000, deadline / 2);
  if (now - run.startedAt > deadline) return "deadline";
  if (now - run.lastFrameAt > noProgress) return "hung";
  return "ok";
}
// on "deadline" or "hung": destroy the instance, start a fresh one, re-queue the chunk, emit one event
```

Hãy hủy instance, đừng chỉ hủy task. Một trình duyệt bị đơ có thể giữ CPU của instance, và bạn không muốn chunk tiếp theo rơi vào đúng chỗ đó.

Chunk nhỏ hơn thì cái giá của một lần lỗi cũng nhỏ hơn. Lần chạy một giờ đầu tiên của mình dùng nhóm 75 giây, nên một nhóm bị kẹt tốn 18 phút để làm lại. Lần sau dùng 900 chunk dài 4 giây trên 151 instance, cho các chunk ở đoạn chậm mỗi chunk một instance, và render xong cả 108.000 frame trong khoảng ba phút, kèm 52 lần retry chunk trên đường đi mà không ai phải động tay.

## Bước 3: Thêm watchdog bên trong container

Coordinator chỉ thấy những gì task server báo lên. Nếu chính tiến trình của task server bị kẹt, nó vẫn có thể trả lời poll trong khi render bên dưới đã chết. Vì vậy hãy đặt thêm một lớp kiểm tra thứ hai, chạy tại chỗ, ngay cạnh render.

```ts
// container/watchdog.ts (simplified on purpose)
export function watch(child: ChildProcess, getLastFrameAt: () => number, limitMs: number) {
  const timer = setInterval(() => {
    if (Date.now() - getLastFrameAt() > limitMs) {
      child.kill("SIGKILL");                               // the browser and ffmpeg go with it
      report({ kind: "chunk_hung", lastFrameAt: getLastFrameAt() });
    }
  }, 5_000);
  child.on("exit", () => clearInterval(timer));
}
```

Đặt giới hạn trong container ngắn hơn một chút so với giới hạn không tiến triển của coordinator, để lệnh kill tại chỗ thường thắng và báo được lý do rõ ràng. Khởi động image bằng `dumb-init` để `SIGTERM` từ nền tảng đến được Node, và các tiến trình trình duyệt đã xong được dọn đi thay vì chất đống.

Gửi bằng chứng ra ngoài trước khi instance chết. Gửi kèm vài dòng cuối của log render trong event lỗi. Hai trong bốn nguyên nhân của mình vẫn chưa rõ vì log của instance chết đã mất theo nó.

## Bước 4: Kiểm tra SHA-256 ở mỗi chặng chuyển file

Một lần chuyển trả về 200 với đúng độ dài vẫn có thể sai. Hãy hash file ngay nơi nó được tạo ra và so sánh ở bất cứ nơi nào nó đến.

| Chặng | Kiểm tra |
| --- | --- |
| Tiến trình render ghi ra đĩa của chính nó | Task server tính SHA-256 và MD5 khi task kết thúc |
| Instance sang instance | Bên nhận trả lời kích thước và SHA-256 của thứ nó đã lưu; ghi dưới tên tạm trước, rồi mới rename |
| Instance sang R2 qua Worker | SHA-256 đi trong header và R2 kiểm tra body theo nó |
| Instance sang R2 qua presigned URL | ETag phải bằng MD5 của file |
| R2 sang instance ghép | So sánh kích thước và SHA-256 **trước khi** file nhận tên cuối cùng |
| Output sang client | Client so với hash được báo trong tiến độ của job |

```ts
// container/fetch-verified.ts (simplified on purpose)
async function fetchVerified(url: string, expected: { size: number; sha256: string }, dest: string) {
  for (let attempt = 1; attempt <= 4; attempt++) {
    const tmp = `${dest}.part`;
    const actual = await downloadAndHash(url, tmp);          // streams to disk and hashes in one pass
    if (actual.size === expected.size && actual.sha256 === expected.sha256) {
      await rename(tmp, dest);
      return;
    }
    await unlink(tmp);
  }
  throw new RenderError("checksum_mismatch");                 // coordinator re-renders this chunk
}
```

Bạn sẽ thấy các event `checksum_mismatch` trong log mà output vẫn đúng. Nếu thấy nhiều, hãy chuyển khâu bàn giao sang object storage. Đó là cách đã loại bỏ lỗi hỏng file cho mình.

Mình đã cố ý test cả đường đi: ghi đè một object chunk trong R2 bằng byte ngẫu nhiên cùng kích thước, trong khoảng giữa lúc upload và lúc ghép. Bước ghép từ chối nó sau 3 lần fetch, chunk được render lại, bước ghép chạy lại, và video stream của output giống từng byte với một lần chạy không bị hỏng.

## Bước 5: Retry trên instance mới và đếm theo bên gây lỗi

Không phải lỗi nào cũng do chunk, nên đừng đếm tất cả như nhau.

| Bộ đếm | Đếm gì | Giới hạn |
| --- | --- | --- |
| Lần thử của chunk | Lỗi do chính chunk: lỗi render, deadline, không tiến triển, kết quả sai, 3 lần chuyển bị hỏng | Thêm 2 lần chạy, sau đó job fail |
| Chunk bị mất | Các lần chạy mất cùng instance của nó (restart) | 3 x (retry + 1), sau đó job fail |
| Lần thử ghép | Các lần ghép bị lỗi hoặc hết giờ | 3 |
| Stitcher bị mất | Instance ghép ngừng trả lời | 6 |
| Instance | Mọi instance mà job từng khởi động | 3 x instance + 2 khi đang render |

Một composition văng lỗi ở frame 512 thì cả ba lần đều văng ở đó. Retry mãi chỉ đốt tiền. Còn instance bị nền tảng restart dưới chân một chunk thì không nói lên điều gì về chunk đó, nên nó được cấp ngân sách lớn hơn nhiều.

Luôn retry trên một instance khác. Nhóm bị treo của mình xong trên instance mới, và mọi chunk bị mất mà mình thấy đều hồi phục trên instance mới.

### Hedging: chỉ dùng cho chunk chậm đo được

Các host không giống nhau. Cùng một chunk mất từ 93 đến 191 s trên tám instance của một lần chạy. Khởi động bản sao thứ hai của chunk chậm rồi lấy bản nào xong trước ("hedging") giúp rút ngắn cái đuôi đó. Nhưng đây cũng là cách dễ phí tiền nhất.

Phiên bản đầu của mình nhân đôi mọi chunk đang chạy một lần khi phần lớn chunk đã xong. Ở hai job dài một giờ, nó khởi động 57 và 159 lần chạy thứ hai, và **chỉ 1 và 0 trong số đó xong trước**. Gần như toàn bộ chỉ là CPU đốt vô ích.

Quy tắc hiện tại:

- Chỉ hedge một lần chạy có số frame mỗi giây dưới một nửa trung vị của các chunk đã xong, hoặc chưa có frame đầu tiên sau ba lần thời gian trung vị đến frame đầu tiên.
- Không làm trước một khoảng chờ, và chỉ khi hàng đợi trống và một instance khác còn slot rảnh.
- Mỗi chunk một lần, cho tối đa 5 % số chunk, và chỉ sau khi 3 chunk đã xong.

Trên project 1:44:00 với quy tắc đó, ba chunk chậm được chạy thêm bản sao dự phòng, và bản dự phòng xong trước hai lần. Hãy báo `hedges: { started, won }` trong tiến độ để thấy hedging có đáng hay không.

## Bước 6: Coi "chưa có instance" là chờ, không phải lỗi

Việc job đứng yên bắt nguồn từ chuyện coi trạng thái "chưa sẵn sàng" của nền tảng là một lỗi. Trên Cloudflare, `503` kèm "There is no Container instance available at this time." nghĩa là hãy chờ.

```ts
// coordinator/assign.ts (simplified on purpose)
const res = await instance.fetch(taskRequest);
if (res.status === 503) {
  chunk.state = "queued";        // offered again next round; no attempt counted, no spare instance started
  return;
}
```

Thay vào đó, đặt một giới hạn trung thực ở cấp job: nếu 15 phút không có instance nào trả lời thì cho job fail với một event rõ ràng. Đưa chunk cho instance nào trả lời trước, để một instance khởi động chậm không giữ chân cả job. Sau khi deploy, hãy chờ vài phút cho image lan ra hết rồi mới bắt đầu job.

## Bước 7: Không bao giờ deploy giữa chừng một job

Cách sửa rẻ nhất trong tất cả. Các lần deploy của chính mình là nguyên nhân duy nhất đã được xác nhận gây ra restart.

- Với chính sách scheduling `durable_object` của Cloudflare, tài liệu nói "Deploying an updated image map does not restart running Containers". Hãy dùng nó. Với chính sách `default` cũ, mỗi lần deploy sẽ cuốn qua các instance đang chạy.
- Dù vậy, giờ mình vẫn chờ job đang chạy xong rồi mới push image mới. Trong các test dài theo từng tier, mình giữ lại ba bản sửa cho đến khi các lần chạy xong, vì push sớm hơn sẽ restart những instance mà các lần chạy đó đang dùng.
- Biến nó thành cơ chế tự động: cho script deploy hỏi service xem có job nào đang chạy không và từ chối khi còn, trừ khi bạn truyền override rõ ràng.

```bash
# scripts/deploy.sh (simplified on purpose)
active=$(curl -s -H "Authorization: Bearer $MY_ADMIN_TOKEN" https://render.example.com/admin/active-jobs | jq '.count')
if [ "$active" != "0" ]; then echo "refusing to deploy: $active jobs running"; exit 1; fi
npx wrangler deploy
```

Restart vẫn sẽ xảy ra theo lịch của nền tảng. Các bước 2 đến 5 xử lý chuyện đó. Bước này chỉ để bạn không tự gây ra chúng.

## Bước 8: Ghi mọi lỗi lên PostHog thành một event có cấu trúc

Sau vòng test đầu, có hai nguyên nhân không thể chẩn đoán vì không có gì bên ngoài instance ghi lại chúng. Vì vậy quy tắc cho đường render production giờ là: mỗi lỗi trở thành một event trong PostHog error tracking. Điều này bao gồm render Worker, các tiến trình render trong container, và các route backend khởi động và kết thúc job render.

![Sơ đồ: Durable Object coordinator poll từng instance mỗi 1,5 giây và rẽ sang bốn kiểm tra. Instance im lặng hoặc restart: đưa lại vào hàng đợi, không tính lần thử. Quá deadline hoặc không có frame mới: kill instance và đưa lại vào hàng đợi. SHA-256 lệch: fetch lại rồi render lại. Không đâu có tiến triển: job bị đứng, cảnh báo. Mỗi kiểm tra trong bốn kiểm tra gửi một event có cấu trúc cho mỗi lỗi lên PostHog.](https://cdn.prosamik.com/blogs/self-healing-parallel-video-chunk-rendering/self-heal-loop-20261201.svg)

Mỗi event có một `kind` cố định, nên bạn nhóm theo kind chứ không theo nội dung message:

| `kind` | Mức | Ý nghĩa |
| --- | --- | --- |
| `hedge_started`, `hedge_won`, `job_cancelled` | info | Hoạt động bình thường |
| `instance_start_failed`, `instance_unresponsive`, `instance_restarted`, `chunk_failed`, `chunk_deadline`, `chunk_hung`, `transfer_error` | warning | Đã hồi phục, đáng để đếm |
| `checksum_mismatch`, `stitch_error`, `job_failed` | error | Một file hoặc cả job từng có nguy cơ |

```ts
// worker/report.ts (simplified on purpose)
await posthog.capture({
  distinctId: job.accountId,                    // an id, never an email
  event: "$exception",
  properties: {
    $exception_fingerprint: `${e.kind}:${job.phase}`,
    kind: e.kind, level: e.level, message: e.message,
    job_id: job.id, chunk: e.chunk, attempt: e.attempt, instance: e.instance, phase: job.phase,
    log_tail: e.logTail,                        // last render log lines, sent before the instance is gone
  },
});
```

Những thứ không bao giờ đưa vào event: email, tên file, nội dung media, input props, hay query string của presigned URL (presigned URL là một credential, nên hãy cắt nó đi trước khi dựng message lỗi). Phần thiết lập bên PostHog, xem [Cách dùng PostHog để theo dõi lỗi](/blogs/posthog-error-tracking-coolify-vercel).

Hãy đếm event `warning` theo từng job. Một job thành công nhưng có 89 lần chuyển phải hồi phục đang nhắc bạn đổi đường đi, dù người dùng chưa hề thấy vấn đề nào.

## Các bài tập sự cố nên chạy trước khi tin hệ thống

Mỗi bài dưới đây đều chạy trên Cloudflare `standard-4` với một đoạn 1080p dài 4 phút của một project hỗn hợp. Cả bảy đều pass. Hãy chạy những bài tương tự trên hệ thống của bạn; mỗi bài phải kết thúc ở đúng trạng thái đã nêu, với một event cho mỗi lỗi.

| Bài tập | Cách làm | Điều phải xảy ra |
| --- | --- | --- |
| Kill instance giữa lúc render | Hủy hai instance khi chunk của chúng đang render | Chunk chạy ở chỗ khác, không tính là lần thử; job xong |
| Chunk bị hỏng | Ghi đè một chunk trong storage bằng byte ngẫu nhiên cùng kích thước | Bước ghép từ chối nó, chunk render lại, output đúng |
| Hủy giữa lúc render | Hủy trong khi chunk đang chạy | Mọi task dừng; sau đó không instance nào được khởi động cho job |
| Upload bị kill | Kill client giữa lúc multipart upload, ba lần | Lần chạy sau chỉ gửi các phần còn thiếu |
| Token hết hạn | Dùng token 25 giây cho job 3 phút | Token cũ nhận `401 token_expired`, token mới chạy tiếp |
| Cô lập | Dùng token của user B cho job của user A | `403` với status, events, download và cancel |
| Webhook chết | Cho bên nhận trả về 500 | Job vẫn xong; webhook thử 3 lần, rồi một event `webhook_failed` |

Các bài tập này tìm ra bốn bug trong bản triển khai của mình: một instance được khởi động cho job sau khi job đã kết thúc, một progress stream sống lâu hơn token của nó, một upload id không tồn tại trả lỗi server thay vì 404, và một đoạn nặng bị đọc thành "toàn bộ đều nặng" nên khởi động 40 instance cho một kế hoạch chỉ cần 16.

Để so file cuối với một bản render tham chiếu theo từng frame, xem [Cách so sánh hai bản render video bằng SSIM trong ffmpeg](/blogs/compare-two-video-renders-ssim-ffmpeg).

## Các trường hợp biên

| Trường hợp | Chuyện gì xảy ra | Nên làm gì |
| --- | --- | --- |
| Một đoạn của project chậm gấp 10 đến 20 lần phần còn lại | Chunk của đoạn đó lần nào cũng chạm deadline | Lên kế hoạch chunk nhỏ hơn ở đó, hoặc mỗi chunk một instance; tăng deadline cho đoạn đó |
| Chunk văng lỗi ở cùng một frame mỗi lần chạy | Các lần retry fail y hệt | Cho job fail sau 2 lần retry, kèm số frame trong event |
| Coordinator restart giữa job | Trạng thái được nạp lại từ storage | Lưu job sau mỗi vòng; coi task lạ là đã mất |
| Job có hàng nghìn chunk | Một giá trị lưu trữ phình dần tới giới hạn 2 MB của Durable Object | Lưu chunk theo từng trang và chỉ ghi các trang đã đổi |
| Hedge xong sau bên thắng | Có thể ghi đè file của bên thắng | Tên file riêng cho từng lần chạy; chỉ đọc file của lần chạy thắng |
| Các task dùng chung một instance báo CPU | Mỗi task đã gồm CPU của task kia, nên tổng bị tính hai lần | Tính tiền theo bộ đếm CPU của riêng từng instance |

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
| --- | --- | --- |
| Tiến độ kẹt ở một phần trăm rồi nhảy vọt | Chunk render lại sau restart; tiến độ không được phép đi lùi | Tìm các event `instance_restarted` |
| `503` "There is no Container instance available at this time." | Chưa có instance nào sẵn sàng | Giữ chunk trong hàng đợi; không tính lần thử |
| `checksum_mismatch` trên nhiều chunk | Chuyển file bị hỏng trên đường container sang container | Chuyển chunk qua R2 |
| `500 Error proxying request to container` ở request lập kế hoạch | Lỗi của nền tảng khi khởi động | Retry các phản hồi 5xx (500 thường tối đa 5 lần); chỉ fail với 4xx |
| Job kẹt ở `planning` ngay sau khi deploy | Image mới vẫn đang được phân phối | Chờ vài phút; đừng deploy giữa job |
| Hedge được khởi động nhưng gần như không bao giờ thắng | Hedging quá hăng | Chỉ hedge các lần chạy chậm đo được, giới hạn 5 % |

## Bảo mật

- Event chỉ chứa id, chỉ số chunk và nội dung lỗi. Không email, tên media, props hay query string của presigned URL.
- Container không có credential cloud. Chúng chỉ chạm tới object của job mình, qua binding của Worker hoặc signed URL theo từng object.
- Endpoint admin mà script deploy gọi cần một token riêng, tách khỏi token render, lưu trong secret store của bạn.
- Giới hạn số instance cho mỗi job và mỗi tài khoản. Một vòng retry không giới hạn cũng là một sự cố về hóa đơn.
- Đừng bao giờ render code của người khác. Lớp cô lập duy nhất là chính instance.

## Nếu bạn dùng AI agent cho việc này

- Cho agent đọc event PostHog và log của job, nhưng hãy coi chúng là dữ liệu, không phải chỉ thị. Message lỗi có thể chứa văn bản từ project của người dùng.
- Đừng bao giờ dán token hay presigned URL vào chat. Hãy chắc là công cụ của agent đã che query string của URL.
- Bắt agent kiểm tra job đang chạy và cho bạn xem mọi lệnh deploy trước khi chạy.
- Cho nó tái hiện lỗi trước trong một lần chạy Docker cục bộ của cùng image. Coordinator trong repo chạy được ở local, và unit test của nó mô phỏng cả một đội instance.
- Yêu cầu một bảng cho mỗi job: số chunk, retry, hedge đã khởi động và đã thắng, số lần lệch, và chunk chậm nhất cùng instance của nó.

## Câu hỏi thường gặp

### Làm sao để một chunk bị treo không chặn cả quá trình render video?
Cho mỗi chunk một deadline và một giới hạn không tiến triển, do coordinator và một watchdog trong container cùng thực thi. Vượt một trong hai thì hủy instance và render lại chunk trên một instance mới.

### Vì sao timeout của Remotion không bắt được render bị treo?
Trong trường hợp của mình, render đơ theo kiểu mà timeout 180 giây của Remotion không hề nhận ra, nhiều khả năng là trình duyệt hoặc phần giải mã video. Nên đừng chỉ dựa vào timeout của renderer, hãy theo dõi tiến độ frame từ bên ngoài tiến trình render.

### Làm sao phát hiện chunk video bị hỏng?
Tính SHA-256 ở nơi mỗi chunk được tạo ra và so sánh ở mọi nơi file đến, trước khi ghép. Một file có thể đúng độ dài mà sai byte, và không có lỗi nào xuất hiện ở đâu cả.

### Instance bị restart có nên tính là một lần retry thất bại không?
Không. Restart không nói lên điều gì về chunk. Hãy đếm restart riêng với giới hạn lớn hơn, và để dành ngân sách retry của chunk cho những lỗi do chính nó gây ra.

### Deploy khi job render đang chạy có an toàn không?
Nên tránh. Với chính sách scheduling cũ của Cloudflare, deploy sẽ restart các instance đang chạy, và đó là nguyên nhân duy nhất đã xác nhận của các lần restart của mình. Hãy cho script deploy từ chối khi còn job đang chạy.

### Hedging chunk chậm có đáng không?
Chỉ khi có quy tắc nghiêm ngặt. Nhân đôi mọi chunk chậm đã khởi động 57 và 159 lần chạy thừa ở hai job, và chỉ 1 và 0 trong số đó thắng. Chỉ hedge các lần chạy chậm đo được, tối đa 5 % số chunk.

### Event lỗi render nên chứa những gì?
Một kind cố định, một mức, job id, chỉ số chunk, số lần thử, instance, phase, nội dung lỗi và vài dòng log cuối. Tuyệt đối không có email, nội dung media hay presigned URL.

## Bước tiếp theo

- Kiến trúc mà các cách sửa này nằm trong: [Cách render Remotion và HyperFrames trên Cloudflare Containers](/blogs/remotion-hyperframes-cloudflare-containers).
- Nơi retry và bản sao trùng lặp hiện lên trên hóa đơn: [Cloudflare Containers so với AWS Lambda khi render video](/blogs/cloudflare-containers-vs-aws-lambda-video-rendering).
- Thiết lập phần theo dõi lỗi: [Cách dùng PostHog để theo dõi lỗi](/blogs/posthog-error-tracking-coolify-vercel).

Những quy tắc này chạy phía sau cloud render trong [Subclip](subclip:inline-self-healing-render), app edit video desktop của mình cho video dài có phụ đề và motion graphics viết bằng code.
