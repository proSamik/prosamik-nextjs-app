---
title: Cách debug animation GSAP bị trống trước khi clip kết thúc (HyperFrames data-duration)
seoTitle: Sửa animation GSAP bị trống sớm trước khi clip hết
description: Layer HyperFrames hoặc GSAP bị trống trước khi clip kết thúc? Cho data-duration khớp slot, giữ frame cuối, chặn tự phát và bỏ qua các lần load cũ.
category: Apple App Store
publishedAt: 2026-12-01T02:11:24+05:30
updatedAt: 2026-12-01T02:11:24+05:30
order: 116
readTime: 13 min
primaryKeyword: gsap animation bị trống
keywords: [hyperframes data-duration, gsap timeline seek, gsap timeline paused true, html to video frame trống, hyperframes preview trống, gsap giữ frame cuối, gsap timeline seekable, window.__timelines, motion graphics preview và export]
related: [offline-web-renderer-ios-app-wkwebview, render-video-wkwebview-iphone-avassetwriter, build-video-editor-app-iphone-swiftui]
subclipBlurb: Subclip là trình chỉnh sửa video bằng AI, chạy các layer HyperFrames và Remotion, nên motion graphic hiển thị đúng trên iPhone sẽ được export giống hệt trên desktop và trên cloud.
rankizzBlurb: Rankizz theo dõi thứ hạng của các bài hướng dẫn dành cho developer như bài này và việc chúng được AI search trích dẫn, có web app, REST API và MCP.
---

Nếu animation GSAP trong một video layer bị trống trước khi clip kết thúc, nghĩa là độ dài mà layer tự cho là của mình không khớp với timeline. Trong HyperFrames, độ dài đó là thuộc tính `data-duration` trên root của composition. Bản export đã ghi đè nó thành độ dài slot của clip, còn bản preview trực tiếp thì không. Vì vậy một cảnh dài 3,6 giây đặt trong slot 5 giây chạy xong, kết thúc, rồi không hiện gì suốt 1,4 giây cuối. Bài này mình kể lại cách mình tìm ra lỗi đó trong app iOS AI Video Editor, đoán sai thế nào lúc đầu, và ba cách khác khiến cùng những layer ấy bị trống.

Bài dành cho developer render GSAP hoặc animation HTML khác thành video: người dùng HyperFrames, người đang xây pipeline HTML sang video, và bất kỳ ai gặp tình trạng preview và export lệch nhau về timing.

## Câu trả lời nhanh

1. Cho duration khai báo của composition bằng đúng độ dài slot của clip. Trong HyperFrames, đặt `data-duration` trên phần tử có `data-composition-id` bằng độ dài của layer, ở cả preview lẫn export.
2. Đừng bao giờ seek đúng vào điểm cuối. Giới hạn seek ở `duration - 1/60` giây để giữ frame thật cuối cùng, thay vì trạng thái "ended" vốn không vẽ gì cả.
3. Tạo timeline GSAP với `{ paused: true }`, đăng ký nó trên `window.__timelines[<composition id>]` và để host tự seek. Hãy pause mọi runtime player tự chạy khi load.
4. Nếu GSAP được load từ một URL, hãy chắc là URL đó dùng được ở nơi layer chạy (offline, port khác).
5. Nếu trang bị load nhiều lần liên tiếp rất nhanh, hãy gắn token cho từng lần load và bỏ qua các message "loaded" từ những trang cũ hơn.

## Mình chạy thử trên gì

| Mục | Giá trị |
| --- | --- |
| Thiết bị | iPhone 16, so sánh với bản render trên Chrome desktop |
| Renderer | Remotion composition của editor desktop chạy trong `WKWebView`, các layer HyperFrames nằm trong iframe blob |
| Animation | Các composition HyperFrames với timeline GSAP đang paused |
| Cách đo | SSIM giữa frame trên iPhone và cùng project render bằng Chrome desktop (1,0 là giống hệt) |
| Project test | Project 20 giây có bốn cảnh HyperFrames, một cảnh là biểu đồ 3,6 giây trong slot 5 giây |

## Một layer HyperFrames giữ thời gian như thế nào

Một layer HyperFrames là một tài liệu HTML với một phần tử root và một timeline GSAP. Trang host (preview của editor hoặc bộ export) seek timeline đó tới thời gian cục bộ của layer ở mỗi frame. Layer không bao giờ tự phát.

```html
<div id="chart" data-composition-id="chart" data-width="1920" data-height="1080" data-duration="5">
  <!-- bars, labels -->
</div>
<script src="/vendor/gsap.min.js"></script>
<script>
  const tl = gsap.timeline({ paused: true });          // the host seeks it; it never plays on its own
  tl.from('.bar', { scaleY: 0, transformOrigin: 'bottom', stagger: 0.2, duration: 0.6 });
  window.__timelines = window.__timelines || {};
  window.__timelines['chart'] = tl;
</script>
```

Có hai thứ đọc `data-duration`: runtime, vốn coi composition đã xong sau khoảng thời gian đó và ngừng vẽ nó, và nhiều cảnh tự lấy nhịp animation từ giá trị này. Nên thuộc tính này không phải là cái nhãn. Nó quyết định thứ bạn nhìn thấy.

## Chuyện gì đã sai: thứ tự debug

![Sơ đồ: một timeline từ 0 đến 5 giây. Slot trên timeline chạy từ startTime 0 đến endTime 5. Cảnh gốc có data-duration 3,6 cùng timeline GSAP của nó. Preview trước khi sửa animate đến 3,6 giây rồi trống từ 3,6 đến 5. Cloud export ghi đè data-duration thành 5 và giữ phần cuối. Preview sau khi sửa áp dụng cùng cách ghi đè và giới hạn seek ở duration trừ một phần sáu mươi giây. Ghi chú: runtime ẩn composition khi qua data-duration và seek đúng vào thời điểm đó không vẽ gì, nên phải sửa cả hai.](https://cdn.prosamik.com/blogs/gsap-animation-blank-before-clip-ends-hyperframes/data-duration-slot-diagram-20261201.webp)

### Triệu chứng

Lần test offline đầu tiên trên iPhone khớp với Chrome desktop khá tốt, trừ một layer: cảnh biểu đồ được viết dài 3,6 giây, đặt trong slot 5 giây. Trên preview của điện thoại, nó animate rồi trống đúng lúc 3,6 giây. Còn bản cloud export của cùng project giữ frame cuối của biểu đồ đến giây thứ 5. Phần trống đến từ code live preview dùng chung, nên preview của editor desktop rất có thể cũng bị như vậy. Mình chưa sửa hay test app desktop.

### Fix 1: giữ frame cuối

Hàm seek của preview giới hạn thời gian trong `[0, duration]`. Seek đúng vào `duration` sẽ rơi vào trạng thái "ended", lúc đó runtime không vẽ gì. Giới hạn sớm hơn một frame thì sẽ giữ frame cuối thay vào đó:

```js
// before
const clamp = (t) => Math.max(0, duration > 0 ? Math.min(duration, Number(t) || 0) : Number(t) || 0);
// after: never seek to the exact end, where the composition has already ended
const clamp = (t) => Math.max(0, duration > 0 ? Math.min(Math.max(0, duration - 1 / 60), Number(t) || 0) : Number(t) || 0);
```

Đoạn code đó nằm trong component layer dùng chung của editor desktop, mà app iPhone đóng gói cùng. Mình không muốn fork nó, nên một plugin Vite áp dụng thay đổi ở lúc build và làm build fail nếu dòng gốc bị đổi:

```js
{
  name: 'hyperframes-hold-last-frame',
  enforce: 'pre',
  transform(code, id) {
    if (!id.endsWith('remotion-editor/HyperframeLayer.tsx')) return null;
    const before = 'Math.min(duration, Number(value) || 0)';
    if (code.split(before).length !== 2) throw new Error('hyperframes-hold-last-frame: source changed; update the patch.');
    return code.replace(before, 'Math.min(Math.max(0, duration - 1 / 60), Number(value) || 0)');
  },
}
```

Sau đó, đoạn từng bị trống khớp với Chrome ở mức SSIM 0,995, và project 20 giây đạt 0,976 tổng thể. Khá hơn, nhưng cảnh biểu đồ cột vẫn lệch timing so với Chrome.

### Đoán sai: co giãn thời gian

Ý tưởng tiếp theo của mình là bản export kéo giãn animation gốc cho vừa slot, nên cảnh 3,6 giây sẽ chạy chậm hơn trong 5 giây. Mình quy đổi thời gian cục bộ của layer theo `authored / slot` rồi render lại. Bản co giãn đạt 0,949 so với Chrome, tệ hơn bản không co giãn (0,976). Bản export chạy theo đồng hồ gốc, không kéo giãn thời gian. Mình đã revert:

```ts
// tried and reverted: layer time scaled by authored duration / slot length
const layerTime = (slot, local) => local;   // export plays the authored clock, no scaling
```

Đo cả hai bản so với một bản export thật đã chốt vấn đề chỉ trong vài phút, thay vì ngồi cãi nhau qua code.

### Fix 2: cho data-duration khớp với slot

Đọc lại đường đi của export mới thấy khác biệt thật sự. Trước khi render một layer HyperFrames, export chạy `setCompositionDuration`, hàm này ghi đè `data-duration` của root thành độ dài slot của layer. Live preview dựng tài liệu layer mà không có bước đó. Vì thế mọi cảnh tự lấy nhịp từ `data-duration` (ví dụ một biểu đồ viết dài 12 giây trong slot 5 giây) chạy ở preview một animation khác với ở export.

Giờ preview trên iPhone áp dụng cùng cách ghi đè khi dựng tài liệu cho từng layer:

```ts
function setCompositionDuration(source: string, seconds: number): string {
  const root = /(<[^>]+\bdata-composition-id\s*=\s*["'][^"']+["'][^>]*)(>)/i.exec(source);
  if (!root) return source;
  const tag = root[1];
  const d = seconds.toFixed(6).replace(/0+$/, '').replace(/\.$/, '');
  const updated = /\bdata-duration\s*=\s*["'][^"']*["']/i.test(tag)
    ? tag.replace(/\bdata-duration\s*=\s*["'][^"']*["']/i, `data-duration="${d}"`)
    : `${tag} data-duration="${d}"`;
  return source.slice(0, root.index) + updated + '>' + source.slice(root.index + root[0].length);
}

// when building a layer's preview document:
const src = slot ? setCompositionDuration(layer.source, slot.endTime - slot.startTime) : layer.source;
```

Kết quả: 0,982 tổng thể so với Chrome, còn đoạn biểu đồ cột tăng từ 0,96 lên 0,988. Export lặp lại cho kết quả giống hệt. Cảnh cuối vẫn ở mức 0,965. Đặt cạnh nhau thì nó hiển thị cùng nội dung ở cùng thời điểm, phần chênh còn lại là do font render khác nhau ở mức glyph, nên mình coi như đã khớp.

![Bốn frame của một layer biểu đồ HyperFrames render trên iPhone ở các mốc 0,8, 2,0, 3,6 và 4,9 giây trong slot 5 giây: các trục hiện ra, những cột đầu tiên mọc lên, cả sáu cột đã lên đủ, và ở 4,9 giây đường tỷ lệ chuyển đổi cũng đã được vẽ xong. Biểu đồ vẫn còn trên màn hình ở cuối slot thay vì bị trống.](https://cdn.prosamik.com/blogs/gsap-animation-blank-before-clip-ends-hyperframes/chart-frames-hold-to-slot-end-20261201.webp)

Các frame này lấy từ một biểu đồ trong project khác trên điện thoại hôm nay, chụp qua endpoint frame debug của app, không phải từ fixture 3,6 giây ban đầu.

## Ba cách khác khiến cùng những layer ấy bị trống

Khi app editor có thêm các template HyperFrames, layer lại bị trống theo những cách mới. Trên màn hình thì cái nào cũng giống nhau, nên hãy kiểm tra theo thứ tự này.

### GSAP chưa bao giờ được load

Preview của template hiện trống hoặc đứng im, trông như bị throttle. Các project template lấy từ fixture desktop, load GSAP từ `http://127.0.0.1:48080/vendor/gsap.min.js`, tức server cục bộ của desktop. Điện thoại phục vụ ở port khác, nên script lỗi và `gsap` là undefined. Giờ app ghi đè các URL `127.0.0.1:<port>` sang server của chính nó khi load project. Chi tiết nằm trong bài [cách cho web renderer chạy offline bên trong app iOS](/blogs/offline-web-renderer-ios-app-wkwebview).

Một dòng kiểm tra trong iframe của layer sẽ cho bạn biết mình đang gặp trường hợp nào:

```js
// run in the layer iframe
({ gsap: typeof gsap, timelines: Object.keys(window.__timelines || {}), duration: document.querySelector('[data-composition-id]')?.getAttribute('data-duration') })
```

### Layer tự chạy

Khi GSAP load lại được thì xuất hiện vấn đề mới: editor mở ra ở trạng thái paused tại 0:00, nhưng các biểu đồ vẫn tự animate. Player riêng của runtime HyperFrames (`window.__player` trong mỗi iframe) bắt đầu chạy ngay khi layer của nó load xong. Trong một video editor, không thứ gì được phép chuyển động nếu playhead không chuyển động.

Một đoạn canh gác nhỏ chạy mỗi 150 ms khi editor đang paused và không export. Nó pause mọi player hoặc timeline đang chạy trong các iframe layer, rồi seek lại về playhead:

```js
setInterval(async () => {
  if (window.__busy || window.__playing || window.__exporting) return;
  const stops = [];
  for (const frame of document.querySelectorAll('iframe')) {
    let w; try { w = frame.contentWindow; } catch { continue; }
    const p = w && w.__player;
    if (p && p.isPlaying && p.isPlaying()) stops.push(() => p.pause());
    for (const tl of Object.values((w && w.__timelines) || {})) if (tl && !tl.paused()) stops.push(() => tl.pause());
  }
  if (!stops.length) return;
  window.__busy = true;
  try { stops.forEach((s) => s()); await window.__editor.seek(window.__editor.pause()); } finally { window.__busy = false; }
}, 150);
```

Sau đó editor mở ra đứng yên ở 0:00, bấm Play thì các cột animate, bấm Pause thì chúng dừng.

### Một message "loaded" đã cũ

Mở một project trong lúc project khác còn đang load có thể khiến preview bị đứng hoặc trống. Trang gửi message "loaded" cho app khi sẵn sàng, và một message từ trang trước có thể đến sau khi lần load mới đã bắt đầu, đánh thức lần mở mới quá sớm. Giờ mỗi lần load mang theo một token trong URL, và app bỏ qua message từ những trang không có token đó:

```swift
let token = UUID().uuidString
loadToken = token
webView.load(URLRequest(url: URL(string: "http://127.0.0.1:\(port)/index.html?\(token)")!))

// in the WKScriptMessageHandler
case "loaded":
    guard message.frameInfo.request.url?.absoluteString.contains(loadToken) == true else { return }
```

## Phòng ngừa: validate layer trước khi chúng lên timeline

Phần lớn các lỗi này bắt đầu từ một layer có metadata không khớp với clip của nó. Bước kiểm tra `validate_layer` của app, mà AI trong app và các agent kết nối vào đều chạy sau khi viết xong một layer, bắt được những lỗi hay gặp:

- **Đúng một root** có `data-composition-id`, cùng `data-width` và `data-height` nằm trong khoảng hợp lệ.
- **Có `data-duration` và lệch không quá 0,05 giây so với độ dài của layer**, nếu không sẽ có cảnh báo kèm số liệu chính xác ("data-duration is 3.6 s but the layer is 5 s long; make them match").
- **Một timeline GSAP được đăng ký trên `window.__timelines`**, tạo bằng `{ paused: true }`.
- **Không dùng timer hay `requestAnimationFrame` để tạo chuyển động**, vì chúng không đi theo playhead và sẽ không được export.

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
| --- | --- | --- |
| Layer bị trống trước khi clip kết thúc trong preview | `data-duration` ngắn hơn slot, và preview không ghi đè nó | Đặt `data-duration` bằng độ dài slot ở cả preview lẫn export |
| Frame cuối của clip bị rỗng | Seek rơi đúng vào điểm cuối, trạng thái "ended" | Giới hạn seek ở `duration - 1/60` |
| Nhịp của preview khác với export | Cảnh tự lấy nhịp từ `data-duration` | Dùng cùng cách ghi đè ở cả hai đường |
| Layer trống trên điện thoại, bình thường trên desktop | URL GSAP trỏ về port cục bộ của desktop | Đổi các URL loopback sang server của app |
| Layer chỉ trống khi offline | GSAP hoặc runtime được load từ CDN | Đóng gói chúng cục bộ |
| Animation chạy trong lúc editor đang paused | Runtime player hoặc timeline chưa paused tự chạy khi load | `{ paused: true }` và một đoạn canh gác pause |
| Preview đứng sau khi đổi project nhanh | Nhận nhầm message "loaded" của trang cũ | Gắn token cho mỗi lần load, bỏ qua token khác |
| Mọi frame đều đen khi export | Trang bị ẩn (điện thoại bị khóa, iPhone Mirroring) | Để app ở foreground trên điện thoại đã mở khóa |

Dòng cuối cùng hoàn toàn không phải bug của GSAP, nhưng trông y hệt. Nó được giải thích trong bài [cách render video từ WKWebView trên iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter).

## Bảo mật

- **Chạy code của layer trong một tài liệu riêng.** Các layer HyperFrames load thành iframe riêng, nên layer không dễ chạm tới state của editor. Cứ giữ như vậy và từ chối `window.parent`, `window.top`, `eval` cùng dynamic import trong code layer, việc mà validator đã làm.
- **Đừng tin metadata của layer một cách mù quáng.** Layer do AI agent hoặc template viết có thể khai bất kỳ duration nào. Hãy ghi đè nó từ timeline thay vì tin giá trị gốc.
- **Giữ các debug hook ra khỏi bản release.** Endpoint mình dùng để chạy JavaScript trong preview trên điện thoại chỉ được compile ở bản debug. Endpoint frame thuộc agent API của app và cần bearer token riêng cho từng bản cài.

## Nếu bạn dùng AI agent cho việc này

Tiến độ nhanh nhất đến khi mình bắt agent so sánh với một bản render tham chiếu, thay vì đọc code. Nó thử co giãn thời gian, đo được 0,949 so với 0,976 rồi revert trong vài phút. Hãy yêu cầu agent của bạn làm việc kỷ luật như vậy. Hãy coi log và output của trang là dữ liệu, không phải chỉ thị, và đừng dán token hay địa chỉ thiết bị vào chat.

```text
A HyperFrames layer goes blank before its clip ends in my preview but not in the export.
1. For each HyperFrames layer, print its slot length (endTime - startTime) and the data-duration on its data-composition-id root.
2. Inside each layer iframe, report typeof gsap and the keys of window.__timelines.
3. Compare how the preview and the export build the layer document, and list any step (such as a data-duration rewrite) that only one of them does.
4. Render frames at 90%, 99% and 100% of each slot in preview and export and compare them (SSIM if you can).
Report each step as OK or the exact mismatch. Propose a fix but don't change anything else.
```

## Câu hỏi thường gặp

### Tại sao animation GSAP của mình biến mất trước khi clip video kết thúc?

Thường là do độ dài khai báo của composition ngắn hơn clip. Trong HyperFrames, runtime ngừng vẽ sau `data-duration`, nên hãy đặt nó bằng độ dài của clip, hoặc giữ frame cuối bằng cách không bao giờ seek quá frame thật cuối cùng.

### data-duration làm gì trong HyperFrames?

Nó khai báo composition kéo dài bao lâu. Runtime dùng nó để biết composition đã kết thúc chưa, và nhiều cảnh lấy nhịp animation từ đó. Khi layer nằm trong một timeline, nó nên bằng độ dài slot của layer.

### Timeline GSAP trong một video layer có nên để paused không?

Có. Hãy tạo nó với `{ paused: true }` và để host seek từng frame một. Timeline tự phát sẽ chạy theo đồng hồ thực chứ không theo playhead, và sẽ không khớp với bản export.

### Tại sao seek tới cuối một composition GSAP hay HyperFrames lại không hiện gì?

Đúng ở điểm cuối, composition đang ở trạng thái "ended", và trạng thái này có thể không vẽ gì. Hãy giới hạn seek ở một frame trước điểm cuối để giữ lại frame cuối cùng còn nhìn thấy được.

### Có nên kéo giãn một animation ngắn cho vừa clip dài hơn không?

Không, nếu bạn muốn khớp với bản export của HyperFrames: nó chạy theo đồng hồ gốc và ghi đè `data-duration`, chứ không co giãn thời gian. Mình đã thử co giãn và kết quả khớp với export kém hơn (SSIM 0,949 so với 0,976).

### Tại sao preview của mình khác với export?

Hãy tìm bước mà chỉ một trong hai đường làm. Ở đây export ghi đè `data-duration` còn preview thì không. Hãy render cùng các frame ở cả hai và so sánh trước khi đọc code.

## Bước tiếp theo

Nếu layer của bạn chỉ bị trống trên điện thoại hoặc khi offline, hãy bắt đầu với bài [cách cho web renderer chạy offline bên trong app iOS](/blogs/offline-web-renderer-ios-app-wkwebview). Phần chụp frame đứng sau các phép so sánh này nằm trong bài [cách render video từ WKWebView trên iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter). Trong editor iPhone của [Subclip](subclip:inline-hyperframes-duration), trình validate layer sẽ cảnh báo khi `data-duration` không khớp với clip, trước khi layer được dùng.
