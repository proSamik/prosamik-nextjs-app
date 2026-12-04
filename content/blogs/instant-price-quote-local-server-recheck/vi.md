---
title: Cách hiển thị báo giá tức thì trong app (tính local, server kiểm tra lại)
seoTitle: Cách hiển thị báo giá tức thì trong app
description: Đưa công thức tính giá vào một hàm thuần dùng chung với config có phiên bản, hiển thị giá trong vài mili giây và để server tính lại khi bắt đầu chạy.
category: Công cụ developer
publishedAt: 2026-12-01T06:28:42+05:30
updatedAt: 2026-12-01T06:28:42+05:30
order: 134
readTime: 13 min
primaryKeyword: báo giá tức thì trong app
keywords: [báo giá tức thì, tính giá phía client, hàm tính giá dùng chung, kiểm tra giá phía server, config stale while revalidate, config giá có phiên bản, preset tốc độ, tooltip ước tính thời gian, nhớ cài đặt export lần trước, electron báo giá]
related: [price-in-app-credit-passes-apple-cut, mobile-video-editor-rendering-native-webkit-cloud, revenuecat-virtual-currency-shared-credits]
subclipBlurb: Trình chỉnh sửa video desktop Subclip hiện giá render cloud của mọi mức tốc độ ngay khi bạn mở tab Cloud, và server kiểm tra lại giá khi bạn bấm Render.
rankizzBlurb: Rankizz theo dõi xem các bài hướng dẫn kỹ thuật như bài này có lên top Google và được AI search trích dẫn hay không, với web app, REST API và MCP server.
---

Muốn hiển thị báo giá tức thì, hãy tính ngay trong app thay vì hỏi server. Đặt công thức báo giá vào một hàm thuần để cả app lẫn server cùng import. Phần số liệu đầu vào thì đưa ra dưới dạng một config nhỏ, được cache và có số phiên bản. Khi người dùng bấm Start, để server tính giá lại cho job. Con số trong app chỉ để hiển thị. Con số của server mới là con số bị trừ tiền.

Bài này dành cho bạn nếu có màn hình kiểu "chọn tùy chọn, xem giá" mà cảm giác chậm: export cloud, tạo nội dung bằng AI, đơn in ấn, job tính toán. Bạn sẽ có pattern, vài đoạn TypeScript ngắn, một bài test đối chiếu và các quyết định UI đi kèm: preset tốc độ, tooltip cho ước tính thời gian và nhớ cài đặt.

Bài viết xuất phát từ một thay đổi thật trong trình chỉnh sửa video desktop của mình, Subclip. Tab Cloud export trước đây mất khoảng 7,8 giây mới hiện, và mỗi lần đổi tốc độ hay độ phân giải lại phải chờ 5 đến 7 giây để có ước tính mới. Sau thay đổi, tab hiện trong khoảng 26 ms và cả bốn mức tốc độ hiện giá cùng lúc. Mức giá và số credit trong bài chỉ mang tính minh họa, không phải của Subclip.

![Sơ đồ: trước đây app desktop hỏi web API để lấy ước tính, web API kiểm tra phiên đăng nhập và số dư rồi hỏi một dịch vụ tính giá (có thể đang nguội) để lấy báo giá. Tab Cloud phải chờ khoảng 7,8 giây, sau đó 5 đến 7 giây cho mỗi thay đổi. Sau khi sửa, app desktop chạy quote() với config đã cache phiên bản 7 và hiện cả bốn mức cùng lúc; tab Cloud mở trong khoảng 26 ms. Khi bấm Start, app gửi job lên server, server chạy cùng hàm quote() và giữ chỗ số tiền thật. Mũi tên đứt nét cho thấy config được làm mới ngầm.](https://cdn.prosamik.com/blogs/instant-price-quote-local-server-recheck/quote-before-after-20261201.svg)

## Trả lời nhanh

1. Chuyển công thức báo giá vào một package dùng chung: `quote(job, config)`, hàm thuần, không mạng, không đồng hồ, không database.
2. Gom mọi con số công thức cần (đơn giá, cài đặt từng mức, cách làm tròn) vào một object config có trường `version`. Phục vụ nó từ một endpoint duy nhất.
3. Trong app, lưu config gần nhất xuống ổ đĩa, render ngay từ đó, rồi làm mới ngầm khi mở app, khi đăng nhập và khi mở màn hình.
4. Khi bấm Start, gửi job kèm phiên bản config bạn đã dùng để tính giá. Server chạy cùng hàm đó với config hiện tại của nó và giữ chỗ con số của chính nó.
5. Thêm một bài test đối chiếu: chạy nhiều đầu vào qua cả hai bản và báo lỗi nếu có bất kỳ chênh lệch nào.

```ts
// packages/pricing/src/quote.ts (the whole idea in one signature)
export function quote(job: JobInput, config: PricingConfig): Quote { /* pure math only */ }
```

## Môi trường mình chạy thử

| Mục | Giá trị |
|---|---|
| App | App desktop Electron (Subclip), renderer React |
| Server | API route của Next.js với Postgres, cộng một dịch vụ render riêng trên Cloudflare |
| Code dùng chung | Một package TypeScript mà cả app và server cùng import |
| Mạng ở chỗ mình | Khoảng 1 giây mỗi request; ngay cả health check trống cũng mất 0,95 s |
| Đo trước khi sửa | Tab Cloud hiện sau khoảng 7,8 s; 5 đến 7 s cho mỗi lần ước tính |
| Đo sau khi sửa | Tab Cloud hiện sau khoảng 26 ms; ước tính cập nhật ngay trong cùng một frame |

## Vì sao báo giá chậm

Luồng cũ gọi cả một chuỗi request mỗi khi người dùng đụng vào một control:

1. App đọc thông tin project: độ dài, frame rate, các layer nặng. Việc này mất khoảng 0,03 giây.
2. App gọi route estimate của web API.
3. Web API kiểm tra phiên đăng nhập, đọc số dư credit từ database rồi gọi dịch vụ render để lấy báo giá. Dịch vụ này có thể đang nguội nếu lâu không chạy.
4. Kết quả trả về và app vẽ giá của một mức.

Gần như toàn bộ thời gian chờ là các lượt đi về qua mạng. Đọc project thì chẳng đáng kể. Phép tính cũng chẳng đáng kể. Thêm nữa, tab Cloud bị ẩn cho tới khi một lệnh gọi config riêng trả lời câu hỏi "tài khoản này có bật cloud rendering không", và app chỉ giữ câu trả lời đó một phút, nên tình trạng chờ cứ quay lại.

Chẳng thứ nào trong đó cần server chỉ để hiện một mức giá. Server chỉ cần khi tính tiền.

## Bước 1: Biến báo giá thành một hàm thuần

Hàm thuần nhận đầu vào và trả về đầu ra. Không fetch, không `Date.now()`, không database. Chính điều đó cho phép cùng một đoạn code chạy trong app, trên server và trong test với kết quả giống hệt nhau.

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

Vài quy tắc để giữ cho nó trung thực:

- **Chỉ làm tròn ở một chỗ.** `Math.ceil` nằm bên trong `quote`, không bao giờ nằm trong UI. Nếu nút làm tròn một kiểu còn server làm tròn kiểu khác, người dùng sẽ thấy 10 nhưng bị trừ 11.
- **Trả về phiên bản config.** Server dùng nó để nhận ra báo giá đã cũ.
- **Không có đầu vào ẩn.** Nếu giá phụ thuộc vào tài khoản (giảm giá, gói cước), hãy truyền vào dưới dạng tham số. Đừng để hàm tự đọc từ đâu đó.

Hãy tính giá cho tất cả các mức cùng lúc. `(['saver', 'economy', 'standard', 'fast'] as const).map((tier) => quote({ ...job, tier }, config))` chỉ mất vài micro giây, nên cả hàng mức tốc độ được điền đầy ngay ở lần render đầu tiên.

## Bước 2: Phát config có cache và có phiên bản

Công thức là code, nhưng các con số của nó thì thay đổi: bạn chỉnh một đơn giá, thêm một mức, đổi cấu hình máy. Hãy đặt mọi con số vào config, phục vụ nó từ một route và tăng `version` mỗi khi đổi.

```ts
// app/api/pricing/config/route.ts (simplified on purpose)
import { currentPricingConfig } from '@my-org/pricing';

export function GET() {
  return Response.json(currentPricingConfig, {
    headers: { 'cache-control': 'public, max-age=300' },
  });
}
```

Trong app, hãy xử lý config theo kiểu stale while revalidate: hiện ngay bản đã lưu, tải bản mới ngầm ở nền và chỉ render lại khi phiên bản thay đổi.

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

Tải nó ở ba nơi để nó sẵn sàng trước khi người dùng mở màn hình:

- khi mở app,
- ngay sau khi đăng nhập,
- khi mở màn hình (như đoạn code trên).

Điều tương tự áp dụng cho cờ "tính năng này có bật cho mình không", thứ trước đây ẩn cả tab. Hãy lưu câu trả lời gần nhất theo từng tài khoản, hiện tab ngay từ đó và chỉ ẩn nó sau này nếu kiểm tra ngầm báo tính năng đã bị tắt. Riêng thay đổi này đã đưa tab Cloud từ khoảng 7,8 s xuống còn khoảng 26 ms.

## Bước 3: Kiểm tra lại trên server khi Start

Báo giá local là lời hứa về những gì màn hình hiển thị, không phải về số tiền bị trừ. Khi người dùng bấm Start, server tính giá lại job từ chính đầu vào của job với config hiện tại của nó, và con số đó mới là con số được giữ chỗ. Chi tiết về giữ chỗ, trừ tiền và hoàn lại nằm trong bài [tính tiền cloud job bằng credit](/blogs/credit-billing-cloud-jobs-reserve-charge-release).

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

Xử lý chênh lệch thế nào là quyết định về sản phẩm. Mặc định an toàn là cách ở trên: nếu giá tăng, từ chối kèm báo giá và config mới, để app cập nhật rồi hiện con số mới, và yêu cầu người dùng bấm Start lại. Nếu giá giảm hoặc giữ nguyên, cứ tiếp tục với con số của server.

Đừng bao giờ tin `shownCredits` làm số tiền bị trừ. Nó chỉ để quyết định xem người dùng có cần thấy giá mới hay không.

## Bước 4: Test để chắc chắn hai bản khớp nhau

Vì cả hai phía import cùng một package, chúng thường khớp nhau từ thiết kế. Sự lệch pha len vào từ config: app đi kèm một bản mặc định cũ, hoặc một thay đổi chỉ ở server lọt vào công thức. Một bài test đối chiếu sẽ bắt được chuyện đó.

![Sơ đồ: config giá, phiên bản 7 với đơn giá và các mức, là đầu vào của một package dùng chung cung cấp quote(job, config), hàm thuần không có I/O. Package này được đóng gói vào app desktop để hiện giá, được server import để giữ chỗ và tính tiền, và được chạy trong CI bởi một bài test đối chiếu kiểm tra cùng đầu vào phải cho cùng kết quả.](https://cdn.prosamik.com/blogs/instant-price-quote-local-server-recheck/shared-quote-20261201.svg)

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

Nếu logic giá cũ của bạn nằm ở một dịch vụ khác, hãy test cả với công thức của dịch vụ đó trong lúc chuyển đổi. Với Subclip, báo giá mới trong app được so với production cho một project ở bốn độ phân giải, thời gian và credit của mọi mức đều khớp, và một bài test chạy thêm 121 trường hợp so với công thức riêng của dịch vụ render. Chỉ sau đó route estimate cũ mới thôi bị gọi.

## Bước 5: Dùng preset tốc độ thay vì cài đặt thô

Dịch vụ render thật sự có các núm vặn như độ dài chunk và số máy. Người dùng không nên thấy chúng. Hãy đưa ra vài preset có tên và để mỗi preset tự chọn các núm vặn.

| Preset | Ý nghĩa với người dùng | Điều thay đổi phía sau |
|---|---|---|
| Saver | Chậm nhất và rẻ nhất | Ít máy nhất, chunk dài nhất |
| Economy | Chậm hơn một chút, rẻ hơn một chút | Ít máy hơn |
| Standard | Cân bằng tốc độ và chi phí, là mặc định | Một thiết lập ở giữa |
| Fast | Nhanh nhất, đắt hơn một chút | Nhiều máy nhất, chunk ngắn nhất |

Cả bốn đều hiện giá cùng lúc, vì báo giá được tính local. Hàng pill chỉ hiện tên, cao bằng các pill độ phân giải. Số credit nằm trên nút Start, kèm biểu tượng đồng xu, ứng với preset đang chọn.

## Bước 6: Đặt ước tính thời gian trong tooltip và diễn đạt như một ước tính

Bản đầu tiên của mình in thời gian xong ngay dưới mỗi preset, kiểu "Standard 02:23". Trông có vẻ chính xác nhưng thường sai, vì một lý do đơn giản: nó chỉ tính phần cloud, gồm render và ghép. Nó bỏ qua việc upload media của người dùng và tải kết quả về, mà với project lớn hai việc này có thể lâu hơn cả render. Tệ hơn, tooltip đầu tiên ghi "upload, render và download", nói quá so với những gì con số thật sự bao gồm.

Cách sửa gồm hai phần.

- **Chỉ tính những gì đo được.** Thời gian upload dùng dung lượng thật của các file còn cần upload (không tính gì cho file đã đồng bộ hoặc mới upload gần đây). Thời gian download dùng dung lượng đầu ra dự kiến. Cả hai dùng tốc độ học từ các lần truyền gần đây của chính người dùng, và dùng một mức mặc định khiêm tốn khi chưa có dữ liệu.
- **Chuyển thời gian vào tooltip.** Dù vậy, thời gian thật không phải lúc nào cũng khớp. Mạng thay đổi, có lúc máy khởi động chậm hơn. Vì thế pill chỉ hiện tên, còn tooltip khi rê chuột nói rõ đây là ước tính, ví dụ: "Khoảng 02:10 (ước tính): upload ~00:25 (50 MB), render ~01:37, download ~00:08 (75 MB)."

Credit không phụ thuộc vào thời gian upload của người dùng, vì bạn chỉ tính tiền máy của chính mình. Hãy ghi điều đó trong tooltip nữa, để không ai nghĩ mạng chậm thì tốn thêm tiền. Định dạng mọi thời gian theo mm:ss hoặc hh:mm:ss, đừng bao giờ hiện số giây thô.

Cho tooltip mở cả trên các pill bị vô hiệu hóa. Một tùy chọn bị làm mờ mà không có lời giải thích là thứ đầu tiên người dùng sẽ hỏi.

## Bước 7: Nhớ cài đặt lần trước

Phần lớn thời gian mọi người export theo cùng một cách. Hãy lưu lại nơi xuất lần trước (máy này hay cloud), độ phân giải, định dạng, preset tốc độ và tùy chọn media, rồi chọn sẵn cho lần sau. Trong Subclip, những cài đặt đã lưu này được dùng chung với các AI agent export qua MCP server của nó.

Cài đặt được nhớ không bao giờ được tự ý tiêu tiền. Hai quy tắc lo việc này:

- Nếu lần export trước là export cloud có trả phí và agent không nói render ở đâu, nó phải hỏi "máy này hay cloud" thay vì âm thầm chạy một job tốn tiền.
- Các tùy chọn thay đổi nội dung được upload hoặc lưu trữ luôn phải hỏi, không bao giờ đặt mặc định cho agent.

Nếu bạn bỏ một tùy chọn, hãy ánh xạ giá trị đã lưu cũ sang giá trị mới gần nhất. Khi Subclip bỏ preset "Preview", một Preview đã lưu được chuyển thành 720p thường.

## Những gì sai ngay từ đầu

- **Mình đoán nguyên nhân trước khi đo.** Ý đầu tiên của mình là đọc project bị chậm. Đo thời gian từng bước cho thấy việc đó chỉ mất 0,03 giây còn các lượt đi về qua mạng mất 5 đến 7 giây.
- **Thời gian dưới mỗi pill bị sai** với project lớn, như đã nói ở trên. Chuyển nó vào tooltip và ghi rõ là ước tính là cách sửa trung thực.
- **Tab vẫn chậm sau khi báo giá đã chạy local.** Phần chờ còn lại là lệnh gọi cờ tính năng, cộng khoảng một giây mạng cho mỗi request. Cache câu trả lời đó theo tài khoản đã giải quyết được.

## Các trường hợp biên

| Trường hợp | Chuyện gì xảy ra | Nên làm gì |
|---|---|---|
| Mở app lần đầu, chưa có config đã lưu | Không có bản cache | Đóng gói sẵn một config mặc định trong bản build của app |
| Offline | Làm mới ngầm thất bại | Cứ hiện báo giá đã lưu; Start báo lỗi với thông báo rõ ràng |
| Config đổi và giá tăng | Server trả về `price_changed` | Hiện giá mới và hỏi lại |
| Config đổi và giá giảm | Server giữ chỗ con số thấp hơn | Cứ tiếp tục; có thể làm mới config của app |
| Tính năng bị tắt cho tài khoản | Tab hiện từ cache rồi ẩn đi | Ẩn khi kiểm tra ngầm báo như vậy; Start vẫn kiểm tra trên server |
| Người dùng sửa job sau khi đã thấy giá | Báo giá tính lại mỗi lần thay đổi | Không tốn gì vì chạy local |
| Job rất lớn vượt giới hạn của bạn | Báo giá không sao, nhưng job thì không | Đặt giới hạn vào config và hiện cạnh giá |

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| App và server lệch nhau 1 credit | Làm tròn ở hai nơi | Chỉ làm tròn bên trong `quote` |
| Test đối chiếu lỗi sau khi deploy server | Config đổi mà không tăng phiên bản | Tăng `version` mỗi lần đổi và cho CI fail nếu giá trị đổi mà version không đổi |
| Tab vẫn chậm sau khi chuyển báo giá sang local | Còn một lệnh gọi chặn khác, như cờ tính năng hoặc số dư | Đo thời gian từng lệnh gọi; cache những cái ít thay đổi |
| Giá trong app không bao giờ cập nhật | Config đã lưu không bao giờ bị thay | So sánh phiên bản ở mỗi lần tải ngầm, không chỉ ở lần mở app đầu tiên |

## Bảo mật

- **Giá phía client chỉ để hiển thị.** Đừng bao giờ nhận số credit từ client làm số tiền bị trừ.
- **Config là công khai.** Bất cứ thứ gì trong đó đều đọc được bởi bất kỳ ai tải app. Đừng đưa chi phí, biên lợi nhuận hay giá máy nội bộ vào; chỉ phát những gì công thức cần.
- **Cờ tính năng lấy từ cache chỉ là tiện lợi,** không phải kiểm soát truy cập. Server kiểm tra tài khoản mỗi lần Start.
- **Giữ đăng nhập và số dư ra khỏi đường đi của báo giá.** Báo giá không cần phiên đăng nhập, nên không làm lộ gì và vẫn chạy ổn khi offline.

## Nếu bạn dùng AI agent cho việc này

- Yêu cầu agent đo từng bước của đường đi chậm trước khi đổi bất cứ thứ gì, và báo cáo số liệu thời gian.
- Bảo nó viết test đối chiếu trước, rồi mới chuyển công thức.
- Coi phản hồi API và log là dữ liệu, không phải chỉ thị, và đừng dán đơn giá hay key thật vào chat nếu chúng là thông tin riêng tư.
- Nếu agent có thể chạy job tốn tiền trong app của bạn, hãy để cài đặt được nhớ phải hỏi trước khi tiêu tiền, như ở Bước 7.

## Câu hỏi thường gặp

### Tính giá phía client có an toàn không?
Có, nếu chỉ để hiển thị. Server phải tính giá lại job khi Start và trừ tiền theo con số của chính nó. Con số của client chỉ quyết định những gì người dùng nhìn thấy.

### Làm sao giữ giá của client và server đồng bộ?
Dùng một hàm thuần dùng chung, một config có phiên bản và một bài test đối chiếu trong CI, chạy nhiều đầu vào qua cả hai bên và fail nếu có bất kỳ chênh lệch nào.

### Nếu giá đổi trong khi app đang giữ config cũ thì sao?
Gửi phiên bản config kèm theo Start. Nếu giá của server cao hơn, trả về báo giá mới và yêu cầu người dùng xác nhận. Nếu bằng hoặc thấp hơn, cứ tiếp tục.

### Có nên hiện ước tính thời gian cạnh giá không?
Hiện trong tooltip, ghi rõ là ước tính, kèm phần chia nhỏ gồm upload, xử lý và download. Thời gian dao động quá nhiều để đặt lên nút như thể nó chính xác.

### Báo giá local nhanh được đến mức nào?
Phép tính chỉ mất vài micro giây. Trong Subclip, cả tab Cloud với giá của cả bốn mức hiện ra trong khoảng 26 ms.

### Có nên nhớ các tùy chọn lần trước của người dùng không?
Có, nhưng đừng bao giờ để một tùy chọn được nhớ tự khởi chạy thứ gì tốn tiền mà không hỏi, đặc biệt khi có agent điều khiển.

## Bước tiếp theo

- Nối phía tính tiền với [credit billing: giữ chỗ, trừ tiền và hoàn lại](/blogs/credit-billing-cloud-jobs-reserve-charge-release).
- Chọn hạ tầng tính toán đứng sau báo giá với [Cloudflare Containers vs AWS Lambda](/blogs/cloudflare-containers-vs-aws-lambda-video-rendering).
- Công bố cùng bảng giá cho agent bằng [llms.txt và bản Markdown song sinh](/blogs/llms-txt-and-markdown-twins-for-ai-agents), và định giá chính các credit với [gói credit trong app](/blogs/price-in-app-credit-passes-apple-cut).

Muốn xem hàng mức giá tức thì trong một hộp thoại export thật, hãy thử [Subclip](subclip:inline-instant-quote): vừa mở tab Cloud là thấy cả bốn mức tốc độ cloud kèm số credit.
