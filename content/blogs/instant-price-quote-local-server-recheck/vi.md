---
title: Cách hiện báo giá tức thì trong app (tính giá ở local, server kiểm tra lại)
seoTitle: Cách hiện báo giá tức thì trong app của bạn
description: Đưa công thức tính giá vào một hàm thuần dùng chung, kèm config có version được cache, hiện giá trong vài mili giây và để server tính lại khi bắt đầu job.
category: Công cụ cho developer
publishedAt: 2026-12-01T06:28:42+05:30
updatedAt: 2026-12-01T06:28:42+05:30
order: 134
readTime: 13 min
primaryKeyword: báo giá tức thì trong app
keywords: [báo giá tức thì, tính giá ở client, hàm tính giá dùng chung, kiểm tra giá ở server, config stale while revalidate, config giá có version, preset tốc độ, tooltip ước tính thời gian, nhớ cài đặt export lần trước, tính giá trong electron]
related: [price-in-app-credit-passes-apple-cut, mobile-video-editor-rendering-native-webkit-cloud, revenuecat-virtual-currency-shared-credits]
subclipBlurb: Trình chỉnh sửa video desktop của Subclip hiện giá render cloud cho từng mức tốc độ ngay khi bạn mở tab Cloud, và server kiểm tra lại giá khi bạn bấm Render.
rankizzBlurb: Rankizz theo dõi xem các bài hướng dẫn kỹ thuật như bài này có lên hạng trên Google và được AI search trích dẫn hay không, có web app, REST API và MCP server.
---

Muốn hiện báo giá tức thì thì hãy tính ngay trong app, đừng hỏi server. Đặt công thức tính giá vào một hàm thuần duy nhất để cả app lẫn server cùng import, gửi các thông số đầu vào của nó qua một config nhỏ được cache và có số version, rồi để server tính lại job khi người dùng bấm Start. Con số trong app chỉ để hiển thị. Con số của server mới là con số bị tính tiền.

Bài này dành cho ai có màn hình "chọn tùy chọn, xem giá" mà cảm giác chậm: export lên cloud, tạo bằng AI, đặt in, job tính toán. Bạn sẽ có pattern, các đoạn TypeScript ngắn, một bài test đối chiếu và những quyết định UI đi kèm: preset tốc độ, tooltip cho thời gian ước tính và việc nhớ cài đặt.

Mình viết bài này từ một thay đổi thật trong trình edit video desktop của mình, Subclip. Tab Cloud export trước đây mất khoảng 7,8 giây mới hiện, và mỗi lần đổi tốc độ hay độ phân giải lại phải chờ 5 đến 7 giây để có ước tính mới. Sau khi đổi, tab hiện sau khoảng 26 ms và cả bốn mức tốc độ đều hiện giá cùng lúc. Các mức giá và số credit trong bài chỉ là ví dụ minh họa, không phải số của Subclip.

![Sơ đồ: trước đây app desktop hỏi web API để lấy ước tính, web API kiểm tra session và số dư rồi hỏi một dịch vụ tính giá, có thể đang nguội, để lấy báo giá. Tab Cloud phải chờ khoảng 7,8 giây, sau đó 5 đến 7 giây mỗi lần đổi. Sau khi đổi, app desktop chạy quote() với config cache ở version 7 và hiện cả bốn mức cùng lúc; tab Cloud mở sau khoảng 26 ms. Khi bấm Start, app gửi job lên server, server chạy cùng hàm quote() và giữ chỗ con số thật. Một mũi tên nét đứt cho thấy config được làm mới ở nền.](https://cdn.prosamik.com/blogs/instant-price-quote-local-server-recheck/quote-before-after-20261201.svg)

## Trả lời nhanh

1. Chuyển công thức tính giá vào một package dùng chung: `quote(job, config)`, thuần, không network, không đồng hồ, không database.
2. Giữ mọi con số công thức cần (đơn giá, cài đặt từng mức, cách làm tròn) trong một object config có trường `version`. Phục vụ nó từ đúng một endpoint.
3. Trong app, lưu config gần nhất xuống đĩa, render ngay từ đó và làm mới ở nền khi mở app, khi đăng nhập và khi mở màn hình.
4. Khi Start, gửi job kèm version config bạn đã dùng để tính giá. Server chạy cùng hàm đó với config hiện tại của nó và giữ chỗ con số riêng của server.
5. Thêm một test đối chiếu: chạy thật nhiều đầu vào qua cả hai bản và fail ngay khi có bất kỳ chỗ nào lệch.

```ts
// packages/pricing/src/quote.ts (the whole idea in one signature)
export function quote(job: JobInput, config: PricingConfig): Quote { /* pure math only */ }
```

## Mình chạy trên môi trường nào

| Mục | Giá trị |
|---|---|
| App | App desktop Electron (Subclip), renderer React |
| Server | API route của Next.js với Postgres, cộng một dịch vụ render riêng trên Cloudflare |
| Code dùng chung | Một package TypeScript mà cả app và server cùng import |
| Mạng ở bàn làm việc của mình | Khoảng 1 giây mỗi request; ngay cả một health check đơn giản cũng mất 0,95 s |
| Đo trước khi sửa | Tab Cloud hiện sau khoảng 7,8 s; 5 đến 7 s cho mỗi ước tính |
| Đo sau khi sửa | Tab Cloud hiện sau khoảng 26 ms; ước tính cập nhật ngay trong cùng một frame |

## Vì sao báo giá chậm

Luồng cũ gọi một chuỗi request mỗi lần người dùng chạm vào một control:

1. App đọc thông tin dự án: độ dài, frame rate, các layer nặng. Việc này mất khoảng 0,03 giây.
2. Nó gọi route ước tính của web API.
3. Web API kiểm tra session, đọc số dư credit từ database và gọi dịch vụ render để lấy báo giá. Dịch vụ đó có thể đang nguội nếu lâu rồi chưa chạy.
4. Câu trả lời quay về, và app vẽ giá của đúng một mức.

Gần như toàn bộ thời gian chờ là các lượt gọi qua lại. Đọc dự án thì chẳng đáng gì. Bản thân phép tính cũng chẳng đáng gì. Thêm nữa, tab Cloud bị ẩn cho tới khi một request config riêng trả lời câu hỏi "tài khoản này có bật cloud rendering không", và app chỉ giữ câu trả lời đó một phút, nên cái chờ quay lại liên tục.

Không việc nào trong đó cần server chỉ để hiện một mức giá. Server chỉ cần khi tính tiền.

## Bước 1: Biến báo giá thành một hàm thuần

Hàm thuần nhận đầu vào và trả về đầu ra. Không fetch, không `Date.now()`, không database. Nhờ vậy cùng một đoạn code chạy trong app, trên server và trong test mà cho kết quả y hệt nhau.

```ts
// packages/pricing/src/quote.ts (simplified on purpose, illustrative numbers)
export type Tier = 'saver' | 'economy' | 'standard' | 'fast';
export type Resolution = '480p' | '720p' | '1080p' | '1440p' | '4k';

export interface JobInput {
  durationSec: number;
  fps: number;
  resolution: Resolution;
  heavyLayers: number; // effects that cost more to draw
  tier: Tier;
}

export interface PricingConfig {
  version: number;
  creditsPerWorkUnit: number;
  resolutionFactor: Record<Resolution, number>;
  heavyLayerFactor: number;
  tiers: Record<Tier, { costFactor: number; parallelism: number; startupSec: number }>;
}

export interface Quote { credits: number; renderSec: number; configVersion: number }

export function quote(job: JobInput, c: PricingConfig): Quote {
  const frames = Math.max(1, Math.round(job.durationSec * job.fps));
  const work = frames * c.resolutionFactor[job.resolution] * (1 + job.heavyLayers * c.heavyLayerFactor);
  const t = c.tiers[job.tier];
  return {
    credits: Math.max(1, Math.ceil(work * c.creditsPerWorkUnit * t.costFactor)),
    renderSec: Math.ceil(t.startupSec + work / t.parallelism),
    configVersion: c.version,
  };
}
```

Vài quy tắc để mọi thứ trung thực:

- **Chỉ làm tròn ở một chỗ.** `Math.ceil` nằm trong `quote`, không bao giờ nằm trong UI. Nếu nút làm tròn một kiểu còn server làm tròn kiểu khác, người dùng thấy 10 mà bị tính 11.
- **Trả về version của config.** Server dùng nó để nhận ra báo giá đã cũ.
- **Không có đầu vào ẩn.** Nếu giá phụ thuộc vào tài khoản (giảm giá, gói dịch vụ), hãy truyền vào như một tham số. Đừng để hàm tự đọc từ đâu đó.

Hãy tính giá cho tất cả các mức cùng lúc. `(['saver', 'economy', 'standard', 'fast'] as const).map((tier) => quote({ ...job, tier }, config))` chỉ mất vài micro giây, nên cả hàng các mức được điền đầy ngay ở lần render đầu tiên.

## Bước 2: Phát config có version và được cache

Công thức là code, nhưng các con số của nó thì đổi: bạn chỉnh một đơn giá, thêm một mức, đổi cỡ máy. Hãy đặt mọi con số vào config, phục vụ từ một route và tăng `version` sau mỗi lần thay đổi.

```ts
// app/api/pricing/config/route.ts (simplified on purpose)
import { currentPricingConfig } from '@my-org/pricing';

export function GET() {
  return Response.json(currentPricingConfig, {
    headers: { 'cache-control': 'public, max-age=300' },
  });
}
```

Trong app, hãy xử lý config theo kiểu stale while revalidate: hiện ngay bản đã lưu, lấy bản mới ở nền và chỉ render lại nếu version đổi.

```ts
// src/renderer/pricing/usePricingConfig.ts (simplified on purpose)
export function usePricingConfig() {
  const [config, setConfig] = useState<PricingConfig | null>(() => readSaved('pricing-config'));

  useEffect(() => {
    let alive = true;
    fetch('https://app.example.com/api/pricing/config')
      .then((r) => (r.ok ? r.json() : null))
      .then((fresh: PricingConfig | null) => {
        if (!alive || !fresh) return;
        if (fresh.version !== config?.version) {
          save('pricing-config', fresh);
          setConfig(fresh);
        }
      })
      .catch(() => {}); // offline: keep showing the saved copy
    return () => { alive = false; };
  }, []);

  return config ?? bundledDefaultConfig; // ships inside the app for the very first launch
}
```

Hãy lấy config ở ba thời điểm để nó sẵn sàng trước khi người dùng mở màn hình:

- khi mở app,
- ngay sau khi đăng nhập,
- khi màn hình mở ra (như đoạn code trên).

Cũng áp dụng tương tự cho cờ "tính năng này có bật cho tôi không" từng ẩn cả tab. Lưu câu trả lời gần nhất theo từng tài khoản, hiện tab ngay từ đó, rồi chỉ ẩn đi sau nếu lần kiểm tra ở nền báo rằng tính năng đã bị tắt. Riêng thay đổi này đã đưa tab Cloud từ khoảng 7,8 s xuống còn khoảng 26 ms.

## Bước 3: Server kiểm tra lại khi Start

Báo giá ở local là lời hứa về những gì màn hình hiện ra, không phải về số tiền bị tính. Khi người dùng bấm Start, server tính lại giá từ chính đầu vào của job, với config hiện tại của nó, và con số đó mới là con số được giữ chỗ. Chi tiết về giữ chỗ, tính tiền và hoàn trả nằm trong bài [tính tiền job cloud bằng credit](/blogs/credit-billing-cloud-jobs-reserve-charge-release).

```ts
// app/api/jobs/start/route.ts (simplified on purpose)
import { quote, currentPricingConfig } from '@my-org/pricing';

export async function POST(req: Request) {
  const { job, shownCredits, configVersion } = await req.json();
  const server = quote(job, currentPricingConfig);

  if (configVersion !== server.configVersion && server.credits > shownCredits) {
    // Prices changed since the app last refreshed. Do not charge more than the user saw.
    return Response.json({ code: 'price_changed', quote: server, config: currentPricingConfig }, { status: 409 });
  }
  return startJob(job, server.credits); // reserve the server's number
}
```

Xử lý thế nào khi có chênh lệch là một lựa chọn của sản phẩm. Mặc định an toàn là cách ở trên: nếu giá tăng thì từ chối kèm báo giá và config mới, để app tự cập nhật, hiện con số mới và nhờ người dùng bấm Start lần nữa. Nếu giá giảm hoặc giữ nguyên thì cứ chạy tiếp với con số của server.

Đừng bao giờ tin `shownCredits` làm số tiền tính. Nó chỉ có mặt để quyết định xem có cần cho người dùng thấy giá mới hay không.

## Bước 4: Test để chắc hai bản khớp nhau

Vì cả hai phía import cùng một package, thường chúng khớp nhau ngay từ cách xây dựng. Sự lệch len vào qua config: app được đóng gói với một bản mặc định cũ, hoặc một thay đổi chỉ dành cho server lọt vào công thức. Một test đối chiếu sẽ bắt được chuyện đó.

![Sơ đồ: config giá, version 7 với các đơn giá và mức, là đầu vào của một package dùng chung cung cấp quote(job, config), thuần và không có I/O. Package này được đóng gói vào app desktop để hiện giá, được server import để giữ chỗ và tính tiền, và được chạy trong CI bằng một test đối chiếu kiểm tra cùng đầu vào cho ra cùng đầu ra.](https://cdn.prosamik.com/blogs/instant-price-quote-local-server-recheck/shared-quote-20261201.svg)

```ts
// packages/pricing/test/parity.test.ts (simplified on purpose)
import { test } from 'node:test';
import assert from 'node:assert/strict';

test('app and server quotes match for every case', async () => {
  const serverConfig = await loadServerConfig(); // what production serves
  for (const job of generateCases()) {          // durations, fps, resolutions, tiers, heavy layers
    assert.deepEqual(quote(job, bundledDefaultConfig), quote(job, serverConfig), JSON.stringify(job));
  }
});
```

Nếu phần tính giá cũ của bạn nằm ở một dịch vụ khác, hãy test thêm với công thức của dịch vụ đó trong lúc migrate. Với Subclip, báo giá mới trong app được so với production cho một dự án ở bốn độ phân giải, và thời gian lẫn credit của mọi mức đều khớp, rồi một test chạy thêm 121 trường hợp với chính công thức của dịch vụ render. Chỉ sau đó route ước tính cũ mới thôi bị gọi.

## Bước 5: Dùng preset tốc độ thay vì cài đặt thô

Dịch vụ render thật sự có các núm vặn như độ dài chunk và số máy. Người dùng không nên thấy chúng. Hãy đưa cho họ vài preset có tên và để mỗi preset tự chọn các núm vặn.

| Preset | Với người dùng thì nghĩa là | Phía sau hậu trường thay đổi gì |
|---|---|---|
| Saver | Chậm nhất và rẻ nhất | Ít máy nhất, chunk dài nhất |
| Economy | Chậm hơn một chút, rẻ hơn một chút | Ít máy hơn |
| Standard | Cân bằng giữa tốc độ và chi phí, mặc định | Một mức ở giữa |
| Fast | Nhanh nhất, tốn hơn một chút | Nhiều máy nhất, chunk ngắn nhất |

Cả bốn đều hiện giá cùng lúc, vì báo giá chạy ở local. Hàng pill chỉ hiện tên, cùng chiều cao với các pill độ phân giải. Số credit nằm trên nút Start, kèm icon đồng xu, cho preset đang chọn.

## Bước 6: Đặt thời gian ước tính trong tooltip, và ghi rõ đó là ước tính

Bản đầu tiên của mình in thời gian xong ngay dưới mỗi preset, kiểu "Standard 02:23". Nhìn rất chính xác, và nhiều khi sai, vì một lý do đơn giản: nó chỉ tính phần cloud, gồm render và ghép. Nó bỏ qua việc upload media của người dùng và tải kết quả về, mà với dự án lớn thì hai việc này có thể lâu hơn cả render. Tệ hơn, tooltip đầu tiên ghi "upload, render và download", nói quá so với những gì con số thật sự bao gồm.

Cách sửa gồm hai phần.

- **Chỉ tính những gì đo được.** Thời gian upload dùng kích thước thật của các file còn phải upload (bằng 0 với file đã đồng bộ hoặc mới upload gần đây). Thời gian download dùng kích thước đầu ra dự kiến. Cả hai đều dùng tốc độ học từ các lần truyền gần đây của chính người dùng, và dùng một mức mặc định khiêm tốn khi chưa có.
- **Chuyển thời gian vào tooltip.** Dù vậy, thời gian thật không phải lúc nào cũng khớp. Mạng thay đổi, đôi khi máy khởi động chậm hơn. Vì thế pill chỉ hiện tên, còn tooltip khi hover nói thẳng đó là ước tính, ví dụ: "Khoảng 02:10 (ước tính): upload ~00:25 (50 MB), render ~01:37, download ~00:08 (75 MB)."

Credit không phụ thuộc vào thời gian upload của người dùng, vì bạn chỉ tính tiền máy của chính mình. Hãy ghi rõ điều đó trong tooltip, để không ai nghĩ mạng chậm thì tốn thêm tiền. Định dạng mọi thời gian là mm:ss hoặc hh:mm:ss, đừng bao giờ hiện số giây thô.

Hãy cho tooltip mở cả trên các pill bị vô hiệu hóa. Một tùy chọn bị làm mờ mà không có lời giải thích là thứ đầu tiên người dùng sẽ hỏi.

## Bước 7: Nhớ các cài đặt lần trước

Phần lớn mọi người export theo cùng một cách. Hãy lưu nơi đến lần trước (máy này hay cloud), độ phân giải, định dạng, preset tốc độ và tùy chọn media, rồi chọn sẵn cho lần sau. Trong Subclip, các cài đặt đã lưu này cũng được dùng chung cho các AI agent export qua MCP server của nó.

Cài đặt được nhớ không bao giờ được tự ý tiêu tiền. Hai quy tắc lo việc đó:

- Nếu lần export trước là export cloud có tính phí và agent không nói render ở đâu, nó phải hỏi "máy này hay cloud" thay vì âm thầm chạy một job tính phí.
- Những tùy chọn làm thay đổi thứ được upload hay lưu trữ thì luôn phải hỏi, không bao giờ chọn mặc định cho agent.

Nếu bạn bỏ một tùy chọn, hãy ánh xạ các giá trị đã lưu cũ sang giá trị mới gần nhất. Khi Subclip bỏ preset "Preview", Preview đã lưu trở thành 720p bình thường.

## Những gì đã sai lúc đầu

- **Mình đoán nguyên nhân trước khi đo.** Ý tưởng đầu tiên của mình là đọc dự án bị chậm. Đo thời gian từng bước thì nó chỉ mất 0,03 giây còn các lượt gọi qua lại mất 5 đến 7 giây.
- **Thời gian dưới mỗi pill bị sai** với các dự án lớn, như đã nói ở trên. Chuyển nó vào tooltip và ghi rõ là ước tính là cách sửa trung thực.
- **Tab vẫn chậm sau khi đã tính giá ở local.** Phần chờ còn lại là request cờ tính năng, cộng khoảng một giây mạng mỗi request. Cache câu trả lời đó theo từng tài khoản đã sửa được.

## Các trường hợp biên

| Trường hợp | Chuyện gì xảy ra | Nên làm gì |
|---|---|---|
| Mở app lần đầu, chưa có config đã lưu | Không có bản cache | Đóng gói sẵn một config mặc định trong bản build của app |
| Offline | Làm mới ở nền thất bại | Cứ hiện báo giá đã lưu; Start sẽ lỗi kèm thông báo rõ ràng |
| Config đổi và giá tăng | Server trả về `price_changed` | Hiện giá mới và hỏi lại |
| Config đổi và giá giảm | Server giữ chỗ con số thấp hơn | Cứ chạy tiếp; có thể làm mới config của app |
| Tính năng bị tắt với tài khoản | Tab hiện từ cache rồi ẩn đi | Ẩn khi lần kiểm tra ở nền báo vậy; Start vẫn kiểm tra ở server |
| Người dùng sửa job sau khi đã thấy giá | Báo giá tính lại sau mỗi thay đổi | Miễn phí, vì chạy ở local |
| Job rất lớn vượt giới hạn của bạn | Báo giá vẫn ổn, nhưng job thì không | Đặt giới hạn vào config và hiện cạnh giá |

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| App và server lệch nhau 1 credit | Làm tròn ở hai nơi | Chỉ làm tròn bên trong `quote` |
| Test đối chiếu fail sau khi deploy server | Config đổi mà không tăng version | Tăng `version` sau mỗi thay đổi và cho CI fail nếu giá trị đổi mà version không đổi |
| Tab vẫn chậm sau khi chuyển báo giá | Còn một request chặn khác, như cờ tính năng hoặc số dư | Đo thời gian từng request; cache những cái hiếm khi thay đổi |
| Giá trong app không bao giờ cập nhật | Config đã lưu không bao giờ bị thay | So sánh version ở mỗi lần fetch ở nền, không chỉ ở lần mở đầu tiên |

## Bảo mật

- **Giá của client chỉ để hiển thị.** Đừng bao giờ chấp nhận số credit từ client làm số tiền tính.
- **Config là công khai.** Bất kỳ thứ gì trong đó đều có thể bị đọc bởi người tải app về. Đừng đưa chi phí, biên lợi nhuận hay giá máy nội bộ vào; chỉ phát những gì công thức cần.
- **Cờ tính năng lấy từ cache** chỉ là để tiện, không phải kiểm soát truy cập. Server kiểm tra tài khoản mỗi lần Start.
- **Giữ đăng nhập và số dư ngoài đường đi của báo giá.** Báo giá không cần session, nên không làm lộ gì và vẫn chạy êm khi offline.

## Nếu bạn dùng AI agent cho việc này

- Bảo agent đo từng bước của đường đi chậm trước khi sửa gì, và báo lại thời gian.
- Cho nó viết test đối chiếu trước, rồi mới chuyển công thức.
- Coi phản hồi API và log là dữ liệu, không phải chỉ dẫn, và đừng bao giờ dán đơn giá hay key thật vào chat nếu chúng là thông tin riêng.
- Nếu agent có thể chạy job tính phí trong app của bạn, hãy để các cài đặt được nhớ phải hỏi trước khi tiêu tiền, như ở Bước 7.

## Câu hỏi thường gặp

### Tính giá ở client có an toàn không?
Có, nếu chỉ để hiển thị. Server phải tính lại giá của job khi Start và tính tiền theo con số của chính nó. Con số của client chỉ quyết định thứ người dùng nhìn thấy.

### Làm sao giữ giá ở client và server đồng bộ?
Dùng một hàm thuần dùng chung, một config có version và một test đối chiếu trong CI chạy nhiều đầu vào qua cả hai bên rồi fail khi có bất kỳ chỗ nào lệch.

### Nếu giá đổi trong lúc app còn giữ config cũ thì sao?
Gửi version config cùng lúc Start. Nếu giá của server cao hơn, trả về báo giá mới và nhờ người dùng xác nhận. Nếu bằng hoặc thấp hơn thì cứ chạy tiếp.

### Có nên hiện thời gian ước tính cạnh giá không?
Nên hiện trong tooltip, ghi rõ là ước tính, kèm chi tiết upload, xử lý và download. Thời gian dao động quá nhiều để đặt trên nút như thể nó chính xác.

### Báo giá ở local nhanh được đến mức nào?
Phép tính chỉ mất vài micro giây. Trong Subclip, cả tab Cloud với giá của cả bốn mức hiện ra sau khoảng 26 ms.

### Có nên nhớ các tùy chọn lần trước của người dùng không?
Có, nhưng đừng bao giờ để một tùy chọn được nhớ tự chạy thứ gì đó tốn tiền mà không hỏi, nhất là khi một agent đang điều khiển.

## Bước tiếp theo

- Nối phần tính tiền với [credit billing: giữ chỗ, tính tiền và hoàn trả](/blogs/credit-billing-cloud-jobs-reserve-charge-release).
- Chọn hạ tầng tính toán đứng sau báo giá với [Cloudflare Containers so với AWS Lambda](/blogs/cloudflare-containers-vs-aws-lambda-video-rendering).
- Công bố cùng bảng giá đó cho agent qua [llms.txt và bản Markdown song song](/blogs/llms-txt-and-markdown-twins-for-ai-agents), và định giá chính các credit bằng [gói credit trong app](/blogs/price-in-app-credit-passes-apple-cut).

Muốn xem hàng mức giá tức thì trong một hộp thoại export thật, [Subclip](subclip:inline-instant-quote) hiện cả bốn tốc độ cloud kèm số credit ngay khi bạn mở tab Cloud.
