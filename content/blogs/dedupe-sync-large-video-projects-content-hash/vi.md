---
title: Cách đồng bộ project video lớn mà không phải upload lại (khử trùng lặp bằng content hash)
seoTitle: Đồng bộ project video không cần upload lại
description: Lưu mỗi file media một lần theo SHA-256, hỏi server file nào còn thiếu trước khi push, dùng lại bản local khi pull và chỉ render lại các đoạn frame đã đổi.
category: Công cụ cho developer
publishedAt: 2026-12-01T06:29:44+05:30
updatedAt: 2026-12-01T06:29:44+05:30
order: 139
readTime: 15 min
primaryKeyword: content hash deduplication sync
keywords: [content addressed storage, khử trùng lặp file sha256, đồng bộ file lớn không upload lại, đồng bộ project video, cache hash theo mtime và size, chỉ upload file còn thiếu, kiểm tra file tải về bằng sha256, vô hiệu hóa cache render, fingerprint đoạn frame, đồng bộ media kiểu git]
related: [mobile-video-editor-rendering-native-webkit-cloud, nextjs-cloudflare-r2-cdn-wrangler, compare-two-video-renders-ssim-ffmpeg]
subclipBlurb: Trình chỉnh sửa video AI trên desktop của Subclip đồng bộ và render project trên cloud theo đúng cách này, nên sửa nhỏ chỉ upload lại file project nhỏ chứ không phải mọi video.
rankizzBlurb: Rankizz theo dõi xem các bài hướng dẫn kỹ thuật như bài này có lên hạng trên Google và được AI search trích dẫn hay không, có web app, REST API và MCP server.
---

Để đồng bộ project video lớn mà không phải upload lại, bạn tách mỗi project thành một file project nhỏ và các file media nặng. Mỗi file media chỉ lưu đúng một lần cho mỗi tài khoản, dưới mã SHA-256 của nó. Trước khi push, bạn gửi danh sách hash và để server trả lời nó còn thiếu file nào. Chỉ upload những file đó. Khi pull, bạn bỏ qua file đã có, copy file đang có sẵn dưới tên khác, và kiểm tra mọi file tải về theo hash.

Bài này dành cho developer đang làm app desktop hoặc mobile mà project trỏ tới hàng GB media: trình dựng video, công cụ thiết kế, game editor, phần mềm âm thanh. Bài viết từ một dự án thật: đồng bộ project và render cloud trong trình dựng video desktop của mình, Subclip. Định dạng project bên dưới mang tính tổng quát, còn các đoạn code mình cố ý đơn giản hóa.

![Sơ đồ: một thư mục project có project.json và hai clip đi vào bước "Hash media", dùng cache với khóa là đường dẫn, kích thước và thời gian sửa đổi. Bộ hash gửi danh sách hash SHA-256 tới server đồng bộ, server trả lời hash nào còn thiếu, ví dụ clip-b. Bộ hash cũng tạo một gói gọn gồm file project, các file nhỏ và blob manifest. Push chỉ upload các blob còn thiếu vào blob store, nơi mỗi tài khoản giữ một bản duy nhất tại blobs/<sha256>.](https://cdn.prosamik.com/blogs/dedupe-sync-large-video-projects-content-hash/content-hash-sync-architecture-20261201.svg)

## Trả lời nhanh

1. Giữ file nhỏ (JSON của project, font, thumbnail) trong gói project. Chuyển mọi file vượt một ngưỡng (mình dùng 1 MB) ra ngoài, định danh bằng SHA-256.
2. Cache hash theo đường dẫn, kích thước file và thời gian sửa đổi, để video 2 GB chỉ phải đọc một lần chứ không đọc lại mỗi lần đồng bộ.
3. Khi push, gửi manifest các hash, server trả về những hash còn thiếu, bạn chỉ upload những file đó, file lớn thì upload theo từng phần có thể tiếp tục.
4. Khi pull, bỏ qua blob đã có trong project, copy blob tìm thấy ở đường dẫn local khác, tải phần còn lại và kiểm tra kích thước cùng hash ngay trong lúc stream.
5. Đếm tham chiếu blob trên server, để dung lượng chỉ tính mỗi file một lần và chỉ xóa file khi không còn gì trỏ tới nó.

```json
// project/blob-manifest.json
{
  "files": [
    { "path": "media/interview.mp4", "sha256": "<64 hex chars>", "bytes": 1268000000 },
    { "path": "media/broll-01.mov", "sha256": "<64 hex chars>", "bytes": 84000000 }
  ]
}
```

## Mình chạy thử trên gì

| Mục | Giá trị |
|---|---|
| Client | App desktop Electron (Node `crypto` và stream trong main process) |
| Server | API của một web app cộng object storage (mình dùng Cloudflare R2) |
| Cấu trúc project | Một thư mục project với timeline JSON, asset nhỏ và file media lớn |
| Project test lớn nhất | Dài 1:44:00, 1,89 GB media, trong đó có một video 1,26 GB |
| Hash | SHA-256 trên toàn bộ file |
| Placeholder trong bài | `api.example.com`, `my-bucket`, `<token>` |

## Bước 1: Tách project thành gói và blob

Một project có hai loại dữ liệu. Timeline, cài đặt và asset nhỏ đổi gần như sau mỗi lần sửa và rất nhẹ. Video nguồn thì khổng lồ và gần như không đổi. Hãy xử lý chúng khác nhau.

- **Gói (package):** JSON của project cộng mọi file dưới ngưỡng, nén zip hoặc tar như bình thường.
- **Blob:** mọi file bằng hoặc vượt ngưỡng, liệt kê trong manifest cùng đường dẫn trong project, hash và kích thước. Phần byte của blob không nằm trong gói.

Ngưỡng khoảng 1 MB giữ font và thumbnail trong gói (một request thay vì hàng chục) và đưa mọi file media thật ra ngoài. Các phiên bản app cũ không hiểu manifest nên nhận thông báo rõ ràng như "Project này cần phiên bản app mới hơn" thay vì một lần import hỏng. Project không có file lớn có thể giữ định dạng cũ để mở được ở mọi nơi.

## Bước 2: Hash một lần rồi nhớ kết quả

Hash 1,89 GB từ ổ đĩa mất nhiều giây. Làm vậy ở mỗi lần đồng bộ sẽ khiến đồng bộ có cảm giác chậm, ngay cả khi không có gì đổi. Hãy cache kết quả theo đường dẫn, và chỉ tin nó khi kích thước và thời gian sửa đổi của file không đổi.

```ts
// src/sync/hash-cache.ts (simplified on purpose)
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { stat, readFile, writeFile, rename } from 'node:fs/promises';
import { pipeline } from 'node:stream/promises';

type Entry = { size: number; mtimeMs: number; sha256: string; usedAt: number };
let cache: Map<string, Entry> | undefined;

export async function fileSha256(path: string) {
  cache ??= await load();
  const info = await stat(path);
  const hit = cache.get(path);
  if (hit && hit.size === info.size && hit.mtimeMs === info.mtimeMs) {
    hit.usedAt = Date.now();
    return hit.sha256;                                   // no disk read
  }
  const hash = createHash('sha256');
  await pipeline(createReadStream(path), hash);          // streams, never loads the file into memory
  const sha256 = hash.digest('hex');
  cache.set(path, { size: info.size, mtimeMs: info.mtimeMs, sha256, usedAt: Date.now() });
  return sha256;
}

export async function save(file: string) {
  const newest = [...cache!.entries()].sort((a, b) => b[1].usedAt - a[1].usedAt).slice(0, 20_000);
  await writeFile(`${file}.tmp`, JSON.stringify(Object.fromEntries(newest)));
  await rename(`${file}.tmp`, file);                     // atomic replace, no half-written cache
}
```

Khi cache đã nóng, project test 1,89 GB của mình hash xong trong 1,5 giây. Hãy giới hạn kích thước cache (mình giữ 20.000 mục dùng gần nhất) và ghi nó bằng file tạm rồi rename, để một lần crash không bao giờ để lại cache hỏng.

## Bước 3: Chỉ push những gì server còn thiếu

Push gồm hai lời gọi. Đầu tiên client gửi manifest. Server so các hash với những gì tài khoản này đã lưu rồi trả lời những hash còn thiếu (và nếu bạn dùng object storage trực tiếp thì kèm presigned URL để upload riêng các file đó). Sau đó client upload các blob ấy và gói gọn của project.

```ts
// src/sync/push.ts (simplified on purpose)
const manifest = await buildManifest(projectDir);                // uses fileSha256
const plan = await api.post('/sync/plan', { projectId, baseRevision, files: manifest.files });
// -> { missing: [{ sha256, uploadUrl }], revisionOk: true }

for (const blob of plan.missing) {
  await uploadResumable(pathFor(manifest, blob.sha256), blob.uploadUrl); // parts for big files
}
await api.post('/sync/commit', { projectId, baseRevision, manifest, package: await packSmallFiles(projectDir) });
```

Trên server, hai quy tắc giữ mọi thứ đúng đắn:

- **Kiểm tra base revision.** Từ chối commit nếu base revision của nó không phải bản mới nhất, giống một lần `git push` bị từ chối. Khi đó client lấy bản mới hơn trước, hoặc lưu các chỉnh sửa của mình thành một bản sao riêng.
- **Xác nhận blob trước khi commit.** Kiểm tra mọi hash trong manifest giờ đã có trong storage rồi mới chấp nhận revision, để một lần upload lỗi không bao giờ tạo ra project trỏ vào hư không.

Hiệu quả rất lớn. Trong các lần test render cloud của mình, lần upload đầu tiên của project 1,89 GB mất 5:49. Hai lần export sau của cùng project upload 0 byte và bước upload xong trong 12 đến 17 giây, vì mọi hash đã được lưu sẵn. Sửa timeline hoặc text chỉ gửi lại file project nhỏ, còn thay một clip mới thì chỉ upload đúng clip đó.

## Bước 4: Pull có tái sử dụng và kiểm tra

Pull là nơi cộng tác viên và máy thứ hai tiết kiệm được nhiều nhất. Với mỗi blob trong manifest, chọn con đường rẻ nhất.

![Sơ đồ: với mỗi blob trong manifest, trước hết hỏi "Đã có trong project này chưa?". Nếu có thì bỏ qua. Nếu chưa, hỏi "Có cùng hash trong project local khác không?". Nếu có thì copy tại chỗ. Nếu không thì tải về, và trong lúc stream kiểm tra kích thước cùng SHA-256. Khớp thì giữ file, không khớp thì xóa và báo lỗi.](https://cdn.prosamik.com/blogs/dedupe-sync-large-video-projects-content-hash/pull-reuse-verify-flow-20261201.svg)

Hãy kiểm tra ngay lúc stream chứ không phải sau đó, để không phải đọc một file lớn hai lần:

```ts
// src/sync/download.ts (simplified on purpose)
import { createHash } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { rm, rename } from 'node:fs/promises';

export async function downloadBlob(url: string, dest: string, expected: { sha256: string; bytes: number }) {
  const res = await fetch(url);
  if (!res.ok || !res.body) throw new Error(`Download failed: ${res.status}`);
  const hash = createHash('sha256');
  const out = createWriteStream(`${dest}.part`);
  let received = 0;
  for await (const chunk of res.body) {
    hash.update(chunk);
    received += chunk.length;
    if (!out.write(chunk)) await new Promise((r) => out.once('drain', r));
  }
  await new Promise((r) => out.end(r));
  if (received !== expected.bytes || hash.digest('hex') !== expected.sha256) {
    await rm(`${dest}.part`, { force: true });
    throw new Error('A project media file did not download correctly. Try again.');
  }
  await rename(`${dest}.part`, dest);                    // only verified files get their real name
}
```

Thêm hai quy tắc pull rút ra từ thực tế:

- **Một lần pull là một thay đổi có thể hoàn tác.** Áp dụng nó như một revision được lưu duy nhất, để người dùng hoàn tác từ lịch sử project, và nhớ tải lại mọi editor đang mở.
- **Không bao giờ ghi đè chỉnh sửa local một cách im lặng.** Nếu cả hai phía đều đã đổi, hãy dừng lại và đưa ra hai lựa chọn: dùng bản online (có thể hoàn tác), hoặc giữ cả hai bằng cách lưu bản online thành một project riêng.

## Bước 5: Tính dung lượng một lần, xóa theo tham chiếu

Vì blob được định danh theo nội dung, hai project dùng chung một buổi phỏng vấn 1 GB sẽ chia sẻ một bản lưu. Hãy tính tiền và tính quota cho file đó một lần cho mỗi tài khoản, bất kể có bao nhiêu phiên bản hay bản sao dùng nó. Nhân đôi một project đã đồng bộ khi đó không tốn thêm gì. Theo dõi tham chiếu theo từng blob (các dòng revision tới blob chạy tốt) và chỉ xóa blob khi không còn revision nào trỏ tới nó.

## Bước 6: Chỉ render lại những frame đã đổi

Cùng ý tưởng này áp dụng được cho kết quả render. Chia export thành các đoạn frame và gán cho mỗi đoạn một fingerprint: hash của mọi thứ có thể làm đổi một pixel trong đoạn đó. Nếu fingerprint không đổi, dùng lại file đã render.

![Sơ đồ: một timeline 30 fps với ba đoạn. Đoạn 0 đến 10 giây đã sẵn sàng, đoạn 10 đến 20 giây đã lỗi thời vì một chỉnh sửa ở giây thứ 15, và đoạn 20 đến 25,5 giây chưa có segment. Fingerprint của mỗi đoạn là hash của các phần tử trong đoạn, danh tính media, cài đặt toàn project và cài đặt export. Kế hoạch export dùng lại 0 đến 10 và render 10 đến 25,5, rồi nối các phần theo thứ tự, copy video và mã hóa lại âm thanh. Ghi chú: chỉnh sửa ngoài một đoạn thì đoạn đó vẫn hợp lệ, còn đổi canvas hoặc phụ đề làm mọi đoạn đều lỗi thời.](https://cdn.prosamik.com/blogs/dedupe-sync-large-video-projects-content-hash/prerender-frame-range-cache-20261201.svg)

Những thứ đưa vào fingerprint của một đoạn:

- mọi phần tử timeline giao với đoạn đó (clip, audio, text, đồ họa, nền);
- media mà các phần tử ấy dùng, theo danh tính cộng kích thước và thời gian sửa đổi;
- mọi file mà một phần tử trỏ tới, ví dụ một đồ họa HTML;
- mọi thứ ở cấp toàn project: canvas, frame rate, phụ đề và bất kỳ trường nào bạn không nhận ra;
- chính đoạn đó và cài đặt export (độ phân giải, chất lượng).

```ts
// src/render/fingerprint.ts (simplified on purpose)
export function rangeFingerprint(project: Project, range: { start: number; end: number }, exportSettings: ExportSettings) {
  const items = project.items.filter((it) => it.startFrame < range.end && it.endFrame > range.start);
  const { playhead, zoom, selection, ...projectWide } = project.settings; // UI state never changes a frame
  return sha256(stableJson({ range, exportSettings, projectWide, items, media: items.map(mediaIdentity) }));
}
```

Bỏ ra mọi thứ không thể làm đổi một frame (playhead, zoom, vùng chọn). Coi các trường lạ là thuộc toàn project, để cache nghiêng về render lại chứ không bao giờ hiển thị hình đã cũ. Dùng frame nguyên thay vì giây cho ranh giới các đoạn, để các điểm nối khớp chính xác.

Lúc export, liệt kê các segment đã sẵn sàng có cùng frame rate và chất lượng, tính lại từng fingerprint theo đúng revision đang export, chỉ giữ những cái khớp, render các khoảng trống rồi nối tất cả theo thứ tự timeline. Với project test dài 25 giây, bản export cuối mất 4,7 s thay vì 13,8 s, tái sử dụng được 78%, và hình ảnh khớp với bản render mới hoàn toàn. Một watcher kiểm tra lại các segment 20 giây sau khi bạn ngừng chỉnh sửa và đưa segment cũ vào hàng đợi chạy nền, chỉ khi không có export nào đang chạy.

## Những gì hỏng đầu tiên

- **ID đổi mỗi lần mở làm hạn chế việc tái sử dụng.** Trong app của mình, một file media nhận ID mới mỗi lần mở project, do thiết kế, nên các phần đã prerender không dùng lại được sau khi mở lại. Mình chưa sửa phần này vì ID ổn định là thay đổi rộng hơn. Nếu bạn thiết kế từ đầu, hãy tính fingerprint media theo danh tính nội dung (đường dẫn, kích thước, thời gian sửa đổi hoặc hash), đừng bao giờ theo ID chỉ sống trong một phiên.
- **Output của ffprobe cần được cắt gọn.** Thời gian keyframe trả về kèm ký tự thừa ở cuối, làm hỏng việc lập kế hoạch các đoạn cho tới khi mình parse chặt chẽ.
- **Gói để lộ thông tin tài khoản.** Một gói đầu tiên mang theo bản ghi liên kết cloud, gồm cả user ID của chủ sở hữu. Hãy xóa metadata đồng bộ trước khi đóng gói bất cứ thứ gì người khác có thể tải về.

## Trường hợp biên

| Trường hợp | Chuyện gì xảy ra | Nên làm gì |
|---|---|---|
| File bị sửa tại chỗ với cùng kích thước và mtime được khôi phục | Cache hash trả về hash cũ | Hiếm gặp; hash lại theo yêu cầu trước lần push quan trọng, hoặc hash luôn lúc import |
| Hai project dùng cùng một clip | Một blob được lưu, hai tham chiếu | Tính dung lượng một lần; chỉ xóa khi còn 0 tham chiếu |
| Upload bị ngắt giữa chừng | Server thiếu blob đó | Upload theo phần có thể tiếp tục; bài test của mình ngắt ở 600 MB và tiếp tục chứ không bắt đầu lại |
| Tải về bị hỏng hoặc cụt | Kích thước hoặc hash không khớp | Xóa file `.part` và báo lỗi kèm gợi ý thử lại |
| Ai đó push xen giữa | Base revision đã cũ | Từ chối push; lấy bản mới hơn trước hoặc giữ cả hai |
| Sửa một frame trong segment dài | Cả segment bị lỗi thời | Giữ segment ở vùng hay sửa ngắn (10 đến 60 s) |
| Đổi kiểu phụ đề | Mọi segment đều lỗi thời | Đúng như mong đợi: phụ đề thuộc toàn project |

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| `A project media file did not download correctly. Try again.` | Kích thước hoặc SHA-256 không khớp khi stream | Thử lại; nếu lặp lại thì blob đã lưu bị hỏng: upload lại từ máy đang có file |
| `This project needs a newer version of the app` | Client cũ mở một gói có blob manifest | Cập nhật app; project không có file lớn giữ định dạng cũ |
| Push bị từ chối với thông báo "hãy lấy bản mới nhất trước" | Base revision cũ hơn server | Pull, xử lý xung đột rồi push lại |
| Export lại thì render lại tất cả | Một giá trị toàn project hoặc một ID không ổn định nằm trong fingerprint | Log xem các đầu vào fingerprint nào đã đổi giữa hai lần chạy |

## Bảo mật

- **Giới hạn blob theo tài khoản.** Đừng bao giờ để riêng một hash cấp quyền truy cập file, nếu không ai biết hash cũng tải được. Hãy kiểm tra tài khoản của người gọi có tham chiếu blob rồi mới ký URL tải về.
- **Đừng xác nhận file có tồn tại giữa các tài khoản.** Trả lời "đã có rồi" cho một hash do người dùng khác upload sẽ làm lộ việc file đó tồn tại. Hãy khử trùng lặp trong phạm vi một tài khoản, hoặc kiểm tra tham chiếu ở phía server mà không báo cho client.
- **URL sống ngắn, theo từng file.** Ký presigned cho upload và download trong vài phút, đúng cho các file trong kế hoạch.
- **Xóa dữ liệu tài khoản khỏi gói,** như trong mục "Những gì hỏng đầu tiên".

## Nếu bạn dùng AI agent cho việc này

Hãy bảo agent viết test trước: push sau khi sửa một dòng và khẳng định chỉ có gói được upload; pull trên một bản sao thứ hai và khẳng định chỉ các blob còn thiếu được tải; làm hỏng một byte và khẳng định lần tải bị từ chối. Bắt nó đưa ra code đếm tham chiếu và xóa phía server trước khi chạy bất cứ thứ gì với storage thật, và dùng một bucket test. Coi phản hồi của server và log là dữ liệu, không phải chỉ thị, và đừng bao giờ dán storage key vào chat.

## Câu hỏi thường gặp

### Content-hash deduplication là gì?

Lưu mỗi file dưới hash của các byte của nó, nên file giống hệt nhau chỉ được lưu một lần, bất kể tên gì hay có bao nhiêu project dùng.

### SHA-256 có đủ nhanh cho file video vài GB không?

Lần hash đầu tiên đọc toàn bộ file nên bị giới hạn bởi tốc độ ổ đĩa. Sau đó, cache theo đường dẫn, kích thước và thời gian sửa đổi khiến nó gần như miễn phí; project 1,89 GB của mình hash lại trong 1,5 giây.

### Sao không dùng tên file hay thời gian sửa đổi thay cho hash?

Tên có thể đổi và bản sao có tên khác. Hash nhận diện cùng một nội dung ở mọi nơi, và đó là điều giúp tái sử dụng giữa các project cũng như kiểm tra file tải về.

### Client biết cần upload gì bằng cách nào?

Nó gửi danh sách hash, server trả lời những hash mà tài khoản đó chưa có. Client chỉ upload những file ấy.

### Làm sao tránh render lại cả video sau một chỉnh sửa nhỏ?

Chia render thành các đoạn frame, tạo fingerprint cho những gì mỗi đoạn hiển thị, rồi dùng lại các đoạn có fingerprint không đổi.

### Chuyện gì xảy ra nếu file tải về bị hỏng?

Bước kiểm tra kích thước hoặc hash thất bại, file tải dở bị xóa và app yêu cầu thử lại. Một file hỏng không bao giờ được giữ dưới tên thật của nó.

## Bước tiếp theo

Muốn biết render diễn ra ở đâu và vì sao, đọc [render trình dựng video mobile: native, trong WebKit hay trên cloud](/blogs/mobile-video-editor-rendering-native-webkit-cloud). Để kiểm tra bản render dùng lại có khớp bản render mới không, xem [so sánh hai bản render video bằng SSIM và ffmpeg](/blogs/compare-two-video-renders-ssim-ffmpeg). Về cách thiết lập object storage, xem [dùng Cloudflare R2 làm CDN với Wrangler](/blogs/nextjs-cloudflare-r2-cdn-wrangler), còn với renderer cloud dùng lại các hash này thì có [render Remotion và HyperFrames trên Cloudflare Containers](/blogs/remotion-hyperframes-cloudflare-containers). Trình chỉnh sửa đứng sau tất cả là [Subclip](subclip:inline-content-hash-sync).
