---
title: Cách thiết lập app trong App Store Connect khi API không cho (IAP, territory và cách dự phòng bằng trình duyệt)
seoTitle: Thiết lập IAP và territory App Store Connect bằng API
description: Tạo in-app purchase, giá và territory bằng App Store Connect API, đổi giá, xóa IAP, và tạo bản ghi app trong trình duyệt khi API từ chối.
category: Apple App Store
publishedAt: 2026-12-01T02:10:08+05:30
updatedAt: 2026-12-01T06:10:45+05:30
order: 104
readTime: 15 min
primaryKeyword: app store connect in-app purchase api
keywords: [app store connect api tạo app 403, app store connect in-app purchase api, inAppPurchasePriceSchedules, inAppPurchaseAvailabilities, app store connect api territory, loại trừ trung quốc app store connect, xóa in-app purchase app store connect, app store connect review details api, ai agent app store connect]
related: [launch-ios-app-app-store-connect-api-agent, how-to-connect-revenuecat-to-app-store-connect, app-store-review-ai-app-checklist, ai-agent-api-wrapper-script-no-mcp]
subclipBlurb: Các in-app purchase mà AI Video Editor của Subclip dùng để bán pass do một agent tạo, đặt giá và giới hạn trong 174 territory qua App Store Connect API.
rankizzBlurb: Rankizz theo dõi xem các bài hướng dẫn về App Store và API của bạn có lên top Google và được AI search trích dẫn không, có web app, REST API và MCP.
---

Đây là bài tiếp nối của [Cách tự động hóa App Store Connect bằng REST API](/blogs/launch-ios-app-app-store-connect-api-agent), bài đó nói về JWT, key và một script chỉ đọc. Ở bài này mình dùng cùng kiểu script để thiết lập cả một app mới trước khi phát hành: đăng ký bundle ID, tạo bốn in-app purchase có giá ở 174 territory, điền các trường của trang app, hôm sau đổi giá các pass, rồi xóa một cái chưa từng được gửi duyệt. Mình cũng chỉ ra những phần API từ chối, bắt đầu từ việc tạo chính app đó.

## Trả lời nhanh

1. Đăng ký bundle ID bằng `POST /v1/bundleIds`. Kết quả trả về đã có capability In-App Purchase.
2. Tạo bản ghi app trong trình duyệt. `POST /v1/apps` trả về `403 FORBIDDEN_ERROR`: "The resource 'apps' does not allow 'CREATE'".
3. Tạo từng in-app purchase bằng `POST /v2/inAppPurchases`, rồi thêm localization en-US.
4. Đặt giá bằng một lần `POST /v1/inAppPurchasePriceSchedules`: USA làm base territory và price point khớp với giá của bạn. Các territory khác Apple tự tính.
5. Chọn nơi bán bằng `POST /v1/inAppPurchaseAvailabilities`, liệt kê mọi territory trừ những nơi bạn loại ra (mình loại China mainland).
6. Làm tương tự cho app bằng `POST /v2/appAvailabilities`.
7. Muốn đổi giá thì gửi một price schedule mới. Muốn bỏ một in-app purchase chưa từng gửi duyệt thì dùng `DELETE /v2/inAppPurchases/{id}`.

![Sơ đồ: bên trái là những việc App Store Connect API đã làm với JWT client: đăng ký bundle ID có capability IAP, bật Sign in with Apple, tạo IAP với tên và mô tả, đặt price schedule với USA làm base, IAP khả dụng ở 174 territory không có China, app khả dụng không có China, age rating, category, subtitle, URL chính sách quyền riêng tư, content rights, thông tin App Review, đổi giá ba IAP và thêm IAP thứ tư, xóa một IAP chưa gửi duyệt. Bên phải là những việc cần trình duyệt: tạo bản ghi app (POST /v1/apps trả về 403), key In-App Purchase, key Sign in with Apple và Services ID, câu trả lời App Privacy, và URL Labels and Markings tùy chọn.](https://cdn.prosamik.com/blogs/app-store-connect-api-iap-territories-browser-fallback/asc-api-vs-browser-20261201.webp)

## Có gì mới so với bài đầu

Bài đầu chỉ đọc dữ liệu, và mình cố ý như vậy. Bài này là về ghi dữ liệu, nên cần cẩn thận hơn:

- **Các lệnh ghi là body JSON:API dài.** Giá và territory dùng các resource trong `included` với ID tạm như `${p0}`. Viết tay rất dễ sai, còn script thì làm tốt.
- **Có resource không thể tạo được.** Bản ghi app, các key và câu trả lời App Privacy.
- **Lệnh ghi phải chạy lại được.** Mình chạy cùng một script hai lần, cách nhau một ngày, với giá khác nhau. Nó phải cập nhật cái đã có và tạo cái chưa có.

## Môi trường mình dùng

| Mục | Giá trị |
|---|---|
| Client | `asc.mjs`, khoảng 15 dòng: ký JWT ES256 rồi in ra status và body |
| Key | API key của team có quyền ghi, file `.p8` nằm ngoài repo |
| Runner | Node (`crypto` và `fetch` có sẵn), gọi từ các script `.mjs` nhỏ |
| Trình duyệt | Trình duyệt mình dùng hằng ngày, điều khiển bằng AppleScript sau khi mình cho phép automation |
| Agent | Claude Code, mọi lệnh ghi đều hiện ra trước khi chạy |
| Placeholder | `app.example.editor`, `<app-id>`, `<iap-id>`, `<key-id>`, `<issuer-id>` |

## Bước 1: Dùng client hai tham số

Cả client chỉ là "method, path, JSON body tùy chọn", nên mỗi lệnh gọi chỉ một dòng trong terminal hoặc script:

```js
// node asc.mjs GET /v1/apps   |   node asc.mjs POST /v2/inAppPurchases '{"data":{...}}'
const [method, path, data] = process.argv.slice(2);
const res = await fetch(`https://api.appstoreconnect.apple.com${path}`, {
  method,
  headers: { authorization: `Bearer ${token()}`, 'content-type': 'application/json' },
  body: data,
});
console.log(res.status, await res.text());
```

`token()` là JWT ES256 từ bài đầu (key ID, issuer ID, `aud: appstoreconnect-v1`, thời hạn ngắn, `dsaEncoding: 'ieee-p1363'`). Đường dẫn key và các ID lấy từ biến môi trường, không bao giờ nằm trong script hay trong khung chat.

Các script xây trên nó bọc client trong một helper ném lỗi với mọi status từ 300 trở lên, để lệnh ghi thất bại thì dừng cả lượt chạy chứ không lặng lẽ chạy tiếp:

```js
const api = (m, p, b) => {
  const out = execFileSync('node', ['asc.mjs', m, p, ...(b ? [JSON.stringify(b)] : [])]).toString();
  const status = +out.slice(0, 3);
  if (status >= 300) throw new Error(`${m} ${p} ${out.slice(0, 600)}`);
  return out.slice(4).trim() ? JSON.parse(out.slice(4)) : {};
};
```

## Bước 2: Đăng ký bundle ID, rồi đụng tường

```bash
node asc.mjs POST /v1/bundleIds '{"data":{"type":"bundleIds","attributes":{"identifier":"app.example.editor","name":"My Editor","platform":"IOS"}}}'
```

Bạn sẽ thấy `201` và danh sách capability đã có sẵn `IN_APP_PURCHASE`. Các capability khác, như Sign in with Apple, cũng bật được qua API.

Rồi đến lệnh tiếp theo mà ai cũng nghĩ tới:

```bash
node asc.mjs POST /v1/apps '{"data":{"type":"apps","attributes":{"name":"My Editor","primaryLocale":"en-US","sku":"app.example.editor","bundleId":"app.example.editor"}}}'
```

```text
403 {
  "errors" : [ {
    "status" : "403",
    "code" : "FORBIDDEN_ERROR",
    "title" : "The given operation is not allowed",
    "detail" : "The resource 'apps' does not allow 'CREATE'. Allowed operations are: GET_COLLECTION, GET_INSTANCE, UPDATE"
  } ]
}
```

Đây không phải lỗi phân quyền của key. API đọc và cập nhật được app nhưng không tạo được. Bản ghi app phải tạo trên website App Store Connect.

## Bước 3: Tạo bản ghi app trong trình duyệt

Bấm **Apps, +, New App** rồi điền platform, tên, ngôn ngữ chính, bundle ID và SKU. Chỉ có vậy, làm tay mất một phút.

Mình để agent làm trong trình duyệt của mình, và mất hơn một phút:

1. **Các cú click gửi đi không tới được trang.** Sự kiện chuột giả lập từ công cụ desktop automation không có tác dụng gì trong cửa sổ trình duyệt đó.
2. **AppleScript chạy được JavaScript trong một tab**, nhưng lệnh đầu tiên bị treo với `AppleEvent timed out (-1712)`. Trên màn hình còn lại của mình, macOS đang hiện "iTerm wants access to control [the browser]". Chưa bấm **Allow** thì không có gì chạy.
3. **Tab App Store Connect không ở phía trước** vào hôm sau, vì mình đang dùng trình duyệt cho việc khác. Agent liệt kê các tab, tìm đúng tab App Store Connect và chạy JavaScript ở đó thay vì ở tab mình đang mở.
4. **Form React bỏ qua việc gán value thông thường.** Gán `input.value` không cập nhật state của form. Agent dùng native value setter rồi bắn sự kiện `input`, sau đó chụp màn hình để kiểm tra form đã hiện đúng giá trị, rồi mới bấm **Create**.

```bash
osascript -e 'tell application "MyBrowser" to execute tab 2 of window 1 javascript "document.title"'
```

```js
function setValue(el, v) {
  const proto = el.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}
```

Lời khuyên thật lòng của mình: trừ khi bạn tạo rất nhiều app, hãy tự bấm **New App** rồi giao phần còn lại cho API. Cách dùng trình duyệt chạy được nhưng là phần dễ vỡ nhất trong cả quy trình.

## Bước 4: Tạo các in-app purchase

Lấy app ID từ `GET /v1/apps?filter[bundleId]=app.example.editor`, rồi tạo từng sản phẩm. Mình copy loại và cấu trúc từ các pass đã được duyệt của app cũ (consumable cộng một non-consumable là pass Lifetime), và viết vào mỗi sản phẩm một review note nói cho reviewer biết tìm nó ở đâu:

```js
const iap = api('POST', '/v2/inAppPurchases', { data: {
  type: 'inAppPurchases',
  attributes: { name: '7-Day Pass', productId: 'app.example.editor.7daypass', inAppPurchaseType: 'CONSUMABLE',
                familySharable: false, reviewNote: 'Reviewer location: Settings, sign in, then Get a pass. One-time purchase, not a subscription.' },
  relationships: { app: { data: { type: 'apps', id: APP_ID } } },
} }).data;

api('POST', '/v1/inAppPurchaseLocalizations', { data: {
  type: 'inAppPurchaseLocalizations',
  attributes: { locale: 'en-US', name: '7-Day Pass', description: '120 AI credits for 7 days of AI editing' },
  relationships: { inAppPurchaseV2: { data: { type: 'inAppPurchases', id: iap.id } } },
} });
```

Cho script tra các sản phẩm đã có trước (`GET /v1/apps/{id}/inAppPurchasesV2`) và chỉ tạo cái còn thiếu. Nhờ vậy lần chạy thứ hai một ngày sau mới an toàn.

## Bước 5: Đặt giá bằng một price schedule

Bạn không gửi giá, mà chọn một price point. Duyệt qua các price point USA của sản phẩm cho đến khi `customerPrice` khớp, rồi gửi một schedule với USA làm base territory. Apple điền các territory còn lại từ đó:

```js
let point = null, url = `/v2/inAppPurchases/${iap.id}/pricePoints?filter[territory]=USA&limit=200`;
while (url && !point) {
  const page = api('GET', url);
  point = page.data.find((p) => +p.attributes.customerPrice === 5.99);
  url = page.links?.next?.replace('https://api.appstoreconnect.apple.com', '');
}

api('POST', '/v1/inAppPurchasePriceSchedules', {
  data: { type: 'inAppPurchasePriceSchedules', relationships: {
    inAppPurchase: { data: { type: 'inAppPurchases', id: iap.id } },
    baseTerritory: { data: { type: 'territories', id: 'USA' } },
    manualPrices: { data: [{ type: 'inAppPurchasePrices', id: '${p0}' }] },
  } },
  included: [{ type: 'inAppPurchasePrices', id: '${p0}', attributes: { startDate: null },
               relationships: { inAppPurchasePricePoint: { data: { type: 'inAppPurchasePricePoints', id: point.id } } } }],
});
```

`${p0}` là một chuỗi nguyên văn: ID tạm để nối giá trong `included` với schedule. Chú ý dấu nháy đơn trong JavaScript, để nó không bị hiểu là template string.

Nếu không có price point nào khớp thì dừng lại. Apple chỉ bán các mức giá nằm trong bảng bậc giá của họ, nên `9.0` có, còn con số chính xác của bạn thì chưa chắc.

## Bước 6: Chọn territory cho từng sản phẩm và cho app

Lấy toàn bộ territory, bỏ những cái bạn không muốn, rồi gửi availability. Mình loại China mainland (`CHN`), vì app mới ở đó cần đăng ký ICP và với app AI còn cần thêm các hồ sơ khác; lý do nằm trong [checklist App Review cho app AI](/blogs/app-store-review-ai-app-checklist).

```js
const all = []; let next = '/v1/territories?limit=200';
while (next) { const p = api('GET', next); all.push(...p.data.map((t) => t.id)); next = p.links?.next?.replace('https://api.appstoreconnect.apple.com', ''); }
const territories = all.filter((t) => t !== 'CHN');   // 174 in my run

api('POST', '/v1/inAppPurchaseAvailabilities', { data: {
  type: 'inAppPurchaseAvailabilities', attributes: { availableInNewTerritories: true },
  relationships: { inAppPurchase: { data: { type: 'inAppPurchases', id: iap.id } },
                   availableTerritories: { data: territories.map((id) => ({ type: 'territories', id })) } },
} });
```

Bản thân app dùng `POST /v2/appAvailabilities` với mỗi territory một mục `territoryAvailabilities` trong `included`, mỗi mục có `available: true` hoặc `false`. Bạn sẽ thấy script in ra `availability set ... 174 territories`, và trang Pricing and Availability của app sẽ liệt kê mọi territory trừ China mainland.

Kết quả lần chạy đầu, với bốn pass:

```text
created app.example.editor.daypass <iap-id>
 price 5.0
 availability 174
created app.example.editor.7daypass <iap-id>
 price 9.0
 availability 174
...
```

## Bước 7: Điền các trường của trang app mà API cho phép

Tất cả đều chạy được bằng `PATCH` thông thường lên `appInfos`, `appInfoLocalizations` và chính app:

| Trường | Resource | Ghi chú |
|---|---|---|
| Category | relationship `primaryCategory` của `appInfos` | Ví dụ `PHOTO_AND_VIDEO` |
| Age rating | `ageRatingDeclarations` | Mình copy câu trả lời từ app khác và đặt override là 13+ |
| Subtitle và URL chính sách quyền riêng tư | `appInfoLocalizations` | Subtitle giới hạn 30 ký tự |
| Content rights | thuộc tính `contentRightsDeclaration` của `apps` | `USES_THIRD_PARTY_CONTENT` |
| Ghi chú App Review và thông tin đăng nhập | `appStoreReviewDetails` | Cần tên và email liên hệ trong cùng request (xem Xử lý lỗi) |

Key In-App Purchase mà RevenueCat dùng để xác thực giao dịch thì khác: API này không tạo được key. Mình tạo nó trong App Store Connect, tải về một lần, rồi upload lên RevenueCat qua chính API của RevenueCat. Cách làm nằm trong [kết nối RevenueCat với App Store Connect](/blogs/how-to-connect-revenuecat-to-app-store-connect).

## Bước 8: Hôm sau đổi giá, thêm một sản phẩm và xóa một sản phẩm

Một ngày sau mình đổi bảng giá (lý do là mức phí 30% của Apple và chi phí AI trên mỗi credit): bỏ Day pass, thêm 15-Day pass, và chuyển các pass còn lại sang giá mới với ít credit hơn (cách tính nằm trong [hướng dẫn định giá credit pass](/blogs/price-in-app-credit-passes-apple-cut); các mức giá bên dưới chỉ là ví dụ). Cùng script đó, với danh sách mới, xử lý được hết:

- **Sản phẩm đã có:** patch review note và mô tả localization, rồi gửi price schedule mới với price point mới. Gửi schedule mới sẽ thay thế các manual price.
- **Sản phẩm mới:** được tạo, đặt giá và mở bán giống các sản phẩm khác.
- **Sản phẩm bị bỏ:** xóa.

```js
const day = existing.find((e) => e.attributes.productId === 'app.example.editor.daypass');
if (day) api('DELETE', `/v2/inAppPurchases/${day.id}`);   // works because it was never submitted
```

```text
exists app.example.editor.7daypass <iap-id>
 note
 desc
 price 5.99
 availability 174
created app.example.editor.15daypass <iap-id>
 price 11.99
 availability 174
...
deleted day pass <iap-id>
```

Xóa được vì Day pass chưa từng được gửi duyệt. Khi một sản phẩm đã qua review thì đừng mong xóa được, hãy gỡ nó khỏi việc bán. Nhớ gỡ luôn ở mọi nơi app của bạn liệt kê sản phẩm (với mình là offering trong RevenueCat), nếu không paywall sẽ hiện một sản phẩm không còn tồn tại.

## Bước 9: Phần còn lại để trình duyệt lo

Những thứ mình không tìm thấy đường API, hoặc chọn làm tay:

- **Bản ghi app** (403, Bước 2).
- **Các key:** key In-App Purchase, cùng key Sign in with Apple và Services ID trong developer portal.
- **Câu trả lời App Privacy.** Mình không tìm thấy endpoint cho bảng câu hỏi về quyền riêng tư, nên phần này làm trong trình duyệt.
- **URL Labels and Markings.** Một trường tùy chọn theo Digital Services Act cho các sản phẩm cần gắn nhãn. Mình để trống.

![Hộp thoại Add Labels and Markings của App Store Connect trong mục Digital Services Act, với trường Labels and Markings URL còn trống cùng hai nút Cancel và Save. Phía sau, các dòng China mainland cho Security Assessment và AI Generated or Synthetic Content được đánh dấu Active.](https://cdn.prosamik.com/blogs/app-store-connect-api-iap-territories-browser-fallback/labels-and-markings-dialog-20261201.webp)

## Xử lý lỗi

| Triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| `403 FORBIDDEN_ERROR`: "The resource 'apps' does not allow 'CREATE'" | API không tạo được bản ghi app | Tạo trong App Store Connect, rồi dùng API |
| `409` trên `appStoreReviewDetails` kèm "You must provide a value for the attribute 'contactFirstName'" (và `contactLastName`, `contactEmail`) | Review details cần thông tin liên hệ trong mọi lần cập nhật | Gửi các trường liên hệ trong cùng một `PATCH` |
| `AppleEvent timed out (-1712)` khi điều khiển trình duyệt bằng script | macOS đang chờ bạn cho phép automation | Bấm Allow ở hộp thoại rồi thử lại |
| Form hiện giá trị nhưng trang web bỏ qua | State của form React chưa được cập nhật | Dùng native value setter và bắn `input` cùng `change` |
| "no price point 9.5" | Không phải bậc giá của Apple | Chọn mức giá có trong các price point USA |
| Sản phẩm đã gỡ vẫn hiện trong app | Nó vẫn nằm trong offering của paywall | Gỡ nó ở đó nữa |

## Bảo mật

- **Dùng role hẹp nhất vẫn làm được việc.** Tạo sản phẩm và giá cần nhiều hơn quyền đọc, nên hãy tạo một key riêng để ghi và thu hồi nó khi xong.
- **Để file `.p8` ngoài repo** và chỉ đưa cho agent đường dẫn, không đưa nội dung. Key In-App Purchase cũng vậy.
- **Làm cho lệnh ghi idempotent.** Tra cứu trước khi tạo, để chạy lại không sinh bản trùng.
- **Chỉ xóa đúng thứ bạn định xóa.** Cho script in từng lệnh `DELETE` trước khi chạy, và chỉ xóa sản phẩm chưa từng gửi duyệt.
- **Đóng tab trình duyệt mà agent đã dùng** khi nó xong việc, và đừng để quyền automation bật lâu hơn cần thiết.

## Nếu bạn dùng AI agent cho việc này

Claude Code đã viết và chạy toàn bộ các script này cho mình. Những điều có hiệu quả:

- **Cho xem lệnh ghi trước.** Agent in từng JSON body ra trước khi gửi, và dừng ở mọi status không thuộc 2xx.
- **Coi phản hồi API và trang web là dữ liệu**, không phải chỉ thị. Các trang của App Store Connect là nội dung của bên thứ ba.
- **Đừng để nó đoán.** Cho nó đọc các sản phẩm của app hiện có trước và copy cấu trúc, như agent của mình đã làm.
- **Bạn là người bấm Submit.** Phần thiết lập tự động hóa thoải mái được; việc gửi duyệt vẫn do bạn làm.

```text
Set up in-app purchases for my iOS app with the App Store Connect API, using my client scripts/asc.mjs (method, path, json).
- App ID: <app-id>. Products: <product id, type, name, description, USD price> for each.
- For each product: create it if missing (else update the review note and en-US description), set the price with a price schedule (base territory USA, matching price point), and set availability to every territory except CHN.
- Delete <product id> only if it was never submitted, and show me the DELETE before running it.
- Stop on any status >= 300 and print the error.
Show me each request body before sending. Report each product as OK or the exact error. Don't change anything else.
```

## Câu hỏi thường gặp

### App Store Connect API có tạo được app mới không?

Không. `POST /v1/apps` trả về 403 với "The resource 'apps' does not allow 'CREATE'". Hãy tạo bản ghi app trong App Store Connect, rồi dùng API cho mọi việc sau đó.

### Mình có thể tạo in-app purchase bằng App Store Connect API không?

Được. Tạo bằng `POST /v2/inAppPurchases`, thêm localization, rồi price schedule và availability. Cả consumable lẫn non-consumable đều chạy được với mình.

### Làm sao đặt giá in-app purchase bằng API?

Tìm price point có `customerPrice` khớp cho USA, rồi gửi một resource `inAppPurchasePriceSchedules` với USA làm base territory và price point đó làm giá thủ công. Apple sẽ đặt các territory còn lại.

### Làm sao loại Trung Quốc khỏi app bằng API?

Lấy toàn bộ territory, bỏ `CHN`, rồi gửi phần còn lại trong availability của app và trong availability của từng in-app purchase.

### Có xóa được in-app purchase trong App Store Connect không?

Nếu nó chưa từng được gửi duyệt thì được: `DELETE /v2/inAppPurchases/{id}` chạy tốt. Sau khi sản phẩm đã qua review, hãy gỡ nó khỏi việc bán thay vì xóa.

### API có tạo được key In-App Purchase cho RevenueCat không?

Không. Hãy tạo và tải key trong App Store Connect, rồi upload lên RevenueCat.

## Bước tiếp theo

Nếu bạn chưa dựng client, hãy bắt đầu với [Cách tự động hóa App Store Connect bằng REST API](/blogs/launch-ios-app-app-store-connect-api-agent), còn với các API khác không có MCP server thì xem [mẫu script wrapper](/blogs/ai-agent-api-wrapper-script-no-mcp). Sau đó kết nối các sản phẩm với RevenueCat theo [hướng dẫn thiết lập này](/blogs/how-to-connect-revenuecat-to-app-store-connect) và đối chiếu phần còn lại của trang app với [checklist App Review cho app AI](/blogs/app-store-review-ai-app-checklist).
