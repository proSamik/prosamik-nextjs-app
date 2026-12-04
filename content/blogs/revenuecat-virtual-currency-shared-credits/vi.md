---
title: Cách dùng chung một số dư credit cho hai app iOS và web với RevenueCat Virtual Currency
seoTitle: Dùng chung credit giữa app iOS với RevenueCat
description: Dùng chung một số dư credit cho hai app iOS và website bằng RevenueCat virtual currency: một project, grant theo app, webhook mapping, sửa lỗi rc CLI.
category: Apple App Store
publishedAt: 2026-12-01T02:12:45+05:30
updatedAt: 2026-12-01T03:20:33+05:30
order: 94
readTime: 15 min
primaryKeyword: revenuecat virtual currency
keywords: [revenuecat virtual currency, revenuecat cli, dùng chung credit giữa các app, revenuecat nhiều app một project, revenuecat webhook credit, virtual_currency_transaction webhook, revenuecat product grants, revenuecat test store]
related: [price-in-app-credit-passes-apple-cut, revenuecat-mcp-server-setup-paywalls-swiftui, revenuecat-tutorial-for-ios-dashboard-setup, build-video-editor-app-iphone-swiftui]
subclipBlurb: AI Video Editor và Viral Captions của Subclip dùng chung một project RevenueCat theo cách này, nên credit mua ở app iPhone nào hay trên website đều về cùng một tài khoản Subclip.
rankizzBlurb: Rankizz theo dõi cách các bài hướng dẫn cho developer như bài này lên hạng và được AI search trích dẫn, có web app, REST API và MCP.
---

Làm xong bài này, hai app iPhone và một website bán credit vào chung một số dư của tài khoản. Pass mua ở app A, pass mua ở app B và gói mua trên web đều cộng vào cùng một số credit, và người dùng tiêu ở đâu cũng được miễn là đã đăng nhập. Mỗi app vẫn có thể tặng số lượng riêng cho cùng một loại pass.

Bài dành cho developer có nhiều app dùng chung một hệ thống tài khoản, và bán pass consumable hoặc gói credit qua RevenueCat. Bạn cần một project RevenueCat, các sản phẩm trong App Store Connect, một server có tài khoản người dùng và endpoint webhook, và nếu được thì thêm `rc` CLI. Đây là cách mình setup cho AI Video Editor của Subclip và Viral Captions.

![Sơ đồ: app iPhone A và app iPhone B cùng gửi giao dịch mua về một project RevenueCat chứa cả hai app App Store cùng một Test Store, các sản phẩm, package, offering, entitlement premium và các virtual currency WEEK_CREDITS, HALF_CREDITS, MONTH_CREDITS, LIFE_CREDITS với product grant (100 đơn vị = 1 credit). RevenueCat gọi webhook của server, server kiểm tra header Authorization, xử lý sự kiện VIRTUAL_CURRENCY_TRANSACTION từ giao dịch in-app, yêu cầu mapping sản phẩm với currency phải khớp, lưu khoảng thời gian của pass và cộng credit đúng một lần cho mỗi event ID vào một số dư tài khoản. Trang thanh toán riêng của website ghi vào cùng tài khoản đó, còn các app đọc số dư qua GET /billing/access.](https://cdn.prosamik.com/blogs/revenuecat-virtual-currency-shared-credits/shared-credits-architecture-20261201b.webp)

## Vì sao dùng một project cho cả hai app

Khi mình thêm app iPhone thứ hai, agent đã đặt nó vào project RevenueCat sẵn có, cạnh app đầu tiên. Sau đó mình để ý và hỏi vì sao không tạo project mới, có nên tạo không. Câu trả lời của nó thuyết phục mình giữ một project:

- **Một số dư credit.** Người dùng mua gì ở app nào cũng vào đúng một tài khoản, đăng nhập app nào cũng dùng được.
- **Không phải dựng lại gì.** Webhook biến giao dịch mua thành credit đã phủ cả hai app, entitlement, offering và danh sách khách hàng cũng vậy.
- **Một dashboard.** Doanh thu của cả hai app ở một chỗ, vẫn lọc được theo từng app.
- **Ít việc bảo trì hơn.** Sản phẩm, grant và cài đặt webhook chỉ sửa ở một nơi.

Hai project nghĩa là phải sao chép từng sản phẩm, entitlement và offering, thêm webhook thứ hai, rồi sửa server để nhận nó. Cho đến khi deploy xong, giao dịch mua ở app mới sẽ không thành credit. Tách project hợp lý khi các app có tài khoản hoặc thanh toán riêng. App của mình thì không.

Điều duy nhất mình sẽ đổi là cái tên: project vẫn mang tên của app đầu tiên.

## Trả lời nhanh

1. Đặt mọi app dùng chung tài khoản vào **một project RevenueCat**, và dùng ID tài khoản của bạn làm RevenueCat app user ID ở mọi app.
2. Tạo **một virtual currency cho mỗi thời hạn pass** (ví dụ pass 7 ngày, 15 ngày, 30 ngày và lifetime). Lưu số lượng theo phần trăm (100 đơn vị = 1 credit) để chi phí lẻ vẫn chạy được.
3. Cho mỗi currency **product grant**: mỗi grant ứng với một nhóm sản phẩm cần nhận cùng một số lượng. Hai app có thể bán "pass 7 ngày" với số credit khác nhau trong cùng một currency.
4. Trỏ **webhook** của project về server của bạn. Xử lý sự kiện `VIRTUAL_CURRENCY_TRANSACTION` từ giao dịch in-app, đối chiếu mapping sản phẩm với currency và chỉ cộng credit một lần cho mỗi event ID.
5. **Thêm mọi product ID mới vào mapping trên server** trước khi phát hành. Sản phẩm không có trong mapping thì mua xong cũng không làm gì cả.
6. Test bằng **Test Store** của RevenueCat ở bản debug, và giữ một launch argument để ép dùng sandbox App Store thật.

## Môi trường mình đã chạy

| Mục | Giá trị |
|---|---|
| App | Hai app iPhone (SwiftUI) cộng một app Test Store, trong một project RevenueCat |
| Loại pass | Consumable 7-Day, 15-Day, 30-Day; non-consumable Lifetime |
| Credit | Virtual currency `WEEK_CREDITS`, `HALF_CREDITS`, `MONTH_CREDITS`, `LIFE_CREDITS` (cộng thêm một currency pass theo ngày đã ngừng bán) |
| Server | Next.js với Better Auth, Postgres, một route webhook RevenueCat |
| Công cụ | `rc` CLI (dòng lệnh của RevenueCat), do Claude Code điều khiển |
| Placeholder | `<project-id>`, `prod_<id>`, `pkg_<id>`, `app.example.editor` |

## Bước 1: Dùng cùng một app user ID ở mọi nơi

Hãy cấu hình RevenueCat bằng ID tài khoản của chính bạn, đừng dùng ID ẩn danh, ở mọi app. Như vậy giao dịch mua nào cũng thuộc về tài khoản, bất kể app nào tạo ra.

```swift
// After sign-in. The public SDK key is the only key in the app.
Purchases.configure(withAPIKey: publicSDKKey, appUserID: account.id)
Purchases.shared.attribution.setAttributes(["app": "editor-ios"])
```

Sau lần mua đầu tiên, bạn sẽ thấy khách hàng trong RevenueCat dưới ID tài khoản của mình. Nếu thấy `$RCAnonymousID:...` nghĩa là giao dịch xảy ra trước khi đăng nhập. Server của mình bỏ qua ID ẩn danh, nên hãy bắt đăng nhập trước khi hiện paywall.

## Bước 2: Tạo một currency cho mỗi thời hạn pass

Virtual currency là một số dư RevenueCat giữ cho từng khách hàng, được nạp bằng **product grant**: "khi mua sản phẩm X thì cộng N đơn vị". Mình tạo một currency cho mỗi thời hạn pass, vì server đọc mã currency để biết pass kéo dài bao lâu:

```ts
const PASS_DURATION_MS = {
  WEEK_CREDITS: 7 * DAY,
  HALF_CREDITS: 15 * DAY,
  MONTH_CREDITS: 30 * DAY,
}; // LIFE_CREDITS never expires
```

Khi thêm pass 15-Day, mình phải tạo một currency mới, bằng lệnh raw API của CLI:

```bash
rc api POST /projects/<project-id>/virtual_currencies --body '{
  "code": "HALF_CREDITS",
  "name": "15-Day Pass Credits",
  "description": "15-Day Pass credits in hundredths; 100 units equals one displayed credit.",
  "product_grants": [
    { "product_ids": ["prod_<editor-15day>", "prod_<test-15day>"], "amount": 18000, "expire_at_cycle_end": false }
  ]
}'
```

Bạn sẽ nhận lại currency dưới dạng JSON với `"state":"active"`. `18000` đơn vị là 180 credit.

## Bước 3: Cho mỗi app một số lượng riêng bằng các grant tách biệt

Sau khi [định giá lại các pass](/blogs/price-in-app-credit-passes-apple-cut), pass 7-Day của app mới tặng 90 credit, còn app cũ vẫn tặng 250 (số liệu ví dụ, không phải số thật của mình). Cả hai đều là "credit của pass 7 ngày", nên cùng nằm trong `WEEK_CREDITS`, dưới dạng hai grant:

![Sơ đồ với số liệu ví dụ: bốn currency cùng product grant của chúng. WEEK_CREDITS có sản phẩm 7-Day và sản phẩm test của app A ở mức 25000 đơn vị (250 credit) và 7-Day của app B ở mức 9000 (90). HALF_CREDITS, mới thêm cho pass 15-Day, có 15-Day và sản phẩm test của app B ở mức 18000 (180 credit). MONTH_CREDITS có 30-Day và sản phẩm test của app A ở mức 25000 (250 credit) và 30-Day của app B ở mức 27000 (270). LIFE_CREDITS có Lifetime của cả hai app và sản phẩm test ở mức 120000 (1.200 credit). Mã currency cho server biết pass kéo dài bao lâu; grant cho RevenueCat biết cộng bao nhiêu credit. Thời hạn pass mới thì có currency mới; số lượng khác cho một app thì có grant mới trong cùng currency.](https://cdn.prosamik.com/blogs/revenuecat-virtual-currency-shared-credits/product-grants-per-app-20261201b.webp)

```bash
rc api POST /projects/<project-id>/virtual_currencies/WEEK_CREDITS --body '{
  "product_grants": [
    { "product_ids": ["prod_<appA-7day>", "prod_<test-7day>"], "amount": 25000, "expire_at_cycle_end": false },
    { "product_ids": ["prod_<appB-7day>"], "amount": 9000, "expire_at_cycle_end": false }
  ]
}'
```

**Lệnh cập nhật sẽ thay toàn bộ danh sách grant.** Hãy đọc các grant hiện tại trước (`rc api GET /projects/<project-id>/virtual_currencies`), thêm thay đổi của bạn rồi gửi lại tất cả. Nếu chỉ gửi grant mới, sản phẩm của app còn lại sẽ ngừng cộng credit.

Quy tắc mình rút ra: **thời hạn** pass mới thì có currency mới; **số lượng** khác cho một app thì có grant mới trong cùng currency.

## Bước 4: Nối sản phẩm, package và entitlement

Mỗi sản phẩm còn cần nằm trong một package của offering mà app hiển thị, và được gắn vào entitlement. Với `rc` chỉ cần vài lệnh:

```bash
P=<project-id>
rc products create --project-id $P --store-id app.example.editor.15daypass \
  --type consumable --app-id <app-B-id> --display-name "15-Day Pass" --json --no-input
rc packages create <offering-id> --project-id $P --lookup-key '$rc_custom_15_day_pass' \
  --display-name "15-Day Pass" --json --no-input
rc packages attach <package-id> prod_<editor-15day> prod_<test-15day> --project-id $P --json --no-input
rc entitlements attach <entitlement-id> prod_<editor-15day> prod_<test-15day> --project-id $P --json --no-input
```

Để bỏ một sản phẩm khỏi một app mà không xóa package mà các app khác đang dùng, hãy detach nó: `rc packages detach <package-id> prod_<old-day-pass> --project-id $P`. Đó là cách app mới mất pass theo ngày trong khi app cũ vẫn tiếp tục bán pass của mình.

## Bước 5: Biến sự kiện webhook thành credit trên server

Trong RevenueCat, thêm một webhook trỏ về server với giá trị authorization header. Server kiểm tra nó, bỏ qua mọi thứ trừ giao dịch mua, và chỉ tin một grant khi sản phẩm ánh xạ về cùng currency:

```ts
if (!authorized(request)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
const event = payload.event;
if (event.type !== "VIRTUAL_CURRENCY_TRANSACTION" || event.source !== "in_app_purchase") {
  return NextResponse.json({ received: true, ignored: true });
}
for (const adj of event.adjustments ?? []) {
  const code = adj.currency?.code;
  if (adj.amount > 0 && passCurrencyForProduct(event.product_id) === code) {
    await recordPassPurchase({ eventId: `${event.id}:${code}`, userId, currencyCode: code, productId: event.product_id });
  }
}
// then grant adj.amount / 100 credits, keyed on `${event.id}:${code}` so a retry can't double-grant
```

Vài chi tiết đáng chú ý:

- **So sánh secret theo thời gian không đổi** (`timingSafeEqual`), và từ chối khi thiếu header.
- **Bỏ qua sự kiện hết hạn.** Credit trong app của mình được cộng dồn, nên chỉ `source: in_app_purchase` mới cộng quyền truy cập và credit.
- **Xử lý hoàn tiền.** Hoàn tiền đến dưới dạng `CANCELLATION` với lý do `CUSTOMER_SUPPORT` kèm một điều chỉnh currency âm. Hãy cho pass của giao dịch đó hết hạn thay vì xóa dòng, để một sự kiện mua bị phát lại không ghi nó lần nữa.
- **Làm mọi thao tác ghi idempotent** theo event ID. RevenueCat sẽ gửi lại các lần giao thất bại.

Mapping chỉ là một danh sách thường gồm product ID (cả ID `prod_` của RevenueCat lẫn store identifier) ứng với mã currency:

```ts
const PASS_PRODUCTS: ReadonlyArray<readonly [string, PassCurrency]> = [
  ["prod_<appB-7day>", "WEEK_CREDITS"],
  ["app.example.editor.7daypass", "WEEK_CREDITS"],
  ["prod_<appB-15day>", "HALF_CREDITS"],
  ["app.example.editor.15daypass", "HALF_CREDITS"],
  // ... every product in every app, plus Test Store products
];
```

Để an toàn hơn, server còn đối soát: khi kiểm tra số dư (tối đa năm phút một lần cho mỗi người dùng), nó liệt kê các giao dịch của khách hàng bằng REST API của RevenueCat và ghi lại những cái bị sót. Nó vẫn cần mapping, nên cách này không cứu bạn khỏi Bước 6.

## Bước 6: Thêm sản phẩm mới vào mapping trước khi phát hành

Đây là lỗi mình thực sự đã mắc. Sau khi tạo sản phẩm và grant cho app mới, agent báo: "the server's product-to-pass list needs the new iPhone product IDs, that goes into the same change you'll deploy". Nó liệt kê các dòng cần thêm, nhưng chưa bao giờ thêm.

Hôm sau mình deploy server, và kiểm tra sau deploy cho thấy product ID của app mới vẫn chưa có trong file mapping. Agent đã viết chúng vào báo cáo chứ không phải vào code. Mình bảo nó sửa. Trước đó, pass mua ở app mới sẽ trừ tiền người dùng, RevenueCat sẽ cấp currency, còn server của mình bỏ qua vì sản phẩm không có trong danh sách. Cách sửa là tám dòng trong file mapping, rồi deploy.

Từ đó, checklist của mình cho bất kỳ sản phẩm mới nào là:

1. Sản phẩm trong App Store Connect.
2. Sản phẩm trong RevenueCat, nằm trong một package và gắn vào entitlement.
3. Sản phẩm trong một grant của currency với số lượng đúng.
4. **Product ID và store identifier trong mapping trên server, đã deploy.**
5. Một giao dịch sandbox cho thấy credit về đúng.

## Bước 7: Test bằng Test Store, rồi tới sandbox

Test Store của RevenueCat cho phép bạn test giao dịch mà không cần App Store Connect: hiện hộp thoại mua, không bị trừ tiền. Bản debug dùng key Test Store, bản release dùng key App Store, kèm một launch argument để ép dùng sandbox thật trong debug:

```swift
private static var apiKey: String {
    #if DEBUG
    if !ProcessInfo.processInfo.arguments.contains("-appStoreSandbox") { return testStorePublicKey }
    #endif
    return appStorePublicKey
}
```

Sản phẩm Test Store là các sản phẩm riêng, nên chúng cần grant riêng và dòng riêng trong mapping trên server (vì vậy các sơ đồ ghi "sản phẩm test" trong từng grant). Sau khi mua, hãy đọc lại số dư từ server vài lần, vì webhook đến chậm một chút.

## Những lỗi gặp đầu tiên

| Triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| `http_error: upstream returned a non-JSON HTTP 405 response (Method Not Allowed)` | Cập nhật currency bằng `rc api PATCH` | Gửi `POST` tới cùng đường dẫn của currency |
| Lỗi parse JSON, rồi `rc api --help` | Dùng `--data` cho request body | `rc api` nhận `--body` (một chuỗi JSON, `@file` hoặc `@-` cho stdin) |
| `parameter_error: '' is too short` | Trong zsh, `set -- $pair` không tách chuỗi thành các từ, nên package ID bị rỗng | Dùng `set -- ${=pair}` trong zsh, hoặc một mảng bash |
| `unknown flag: --product-id` | Đoán flag cho `rc packages attach` | ID là đối số vị trí: `rc packages attach <package-id> <product-id>...` |
| `requires at least 2 arg(s), only received 1` | Cùng lỗi tách từ của zsh | Lại dùng `${=pair}` |
| Pass mua ở app mới sẽ không cộng credit | Product ID nằm trong báo cáo nhưng chưa vào mapping trên server, và bản deploy đã đi mà thiếu chúng | Thêm vào, deploy lại và test một giao dịch sandbox |
| "Sao không có project mới?" | App thứ hai được thêm vào project của app đầu tiên có chủ ý | Một project cho một hệ thống tài khoản; đổi tên nếu tên gây nhầm |

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| Mua thành công nhưng không có credit | Sản phẩm không nằm trong grant nào của currency | Kiểm tra product ID bằng `rc api GET /projects/<project-id>/virtual_currencies` |
| Credit được cấp trong RevenueCat nhưng không có trên server của bạn | Sản phẩm không có trong mapping trên server, hoặc xác thực webhook thất bại | Kiểm tra mapping và log giao webhook trong RevenueCat |
| Webhook trả 500 "did not map to a user" | Giao dịch mua dưới một app user ID ẩn danh | Cấu hình RevenueCat bằng ID tài khoản sau khi đăng nhập |
| Pass của app còn lại ngừng cộng credit | Lệnh cập nhật currency đã thay danh sách grant của nó | Gửi lại toàn bộ danh sách grant, gồm sản phẩm của mọi app |
| Credit bị nhân đôi | Webhook gửi lại bị xử lý hai lần | Đặt khóa cho mọi thao tác ghi bằng event ID cộng currency |
| Giao dịch debug không bao giờ tới sandbox App Store | Bản debug dùng key Test Store | Chạy với `-appStoreSandbox` (hoặc cách tương đương của bạn) |

## Bảo mật

- **Chỉ đưa public SDK key vào app.** App giữ public key của RevenueCat; secret của REST API và secret của webhook nằm trên server. Xem [cách giữ secret ra khỏi app iOS](/blogs/keep-secrets-out-of-ios-app-ai-coding-agents).
- **Xác thực webhook.** Kiểm tra authorization header theo thời gian không đổi và trả 401 nếu thiếu.
- **Tin mapping, đừng chỉ tin sự kiện.** Chỉ cấp pass khi sản phẩm ánh xạ về đúng currency mà sự kiện đã điều chỉnh.
- **Giữ credit ở phía server.** App đọc số dư từ server của bạn và không bao giờ tự quyết định nó.
- **Giới hạn phạm vi CLI.** Dùng key RevenueCat chỉ giới hạn trong project mà agent đang làm.

## Nếu bạn dùng AI agent cho việc này

- **Bắt nó đọc trạng thái trước.** Liệt kê sản phẩm, package và currency trước khi đổi gì, và in ra toàn bộ danh sách grant nó định gửi.
- **Bắt nó cho xem các lệnh phá hủy.** Detach sản phẩm, xóa package hay thay grant nên được hiện ra và duyệt trước.
- **Yêu cầu nó sửa mapping, đừng chỉ mô tả.** "Thêm các dòng này" và "cho mình xem diff" tốt hơn "các dòng này cần được thêm".
- **Đừng bao giờ dán secret key của RevenueCat vào chat.** Hãy đăng nhập CLI bằng luồng xác thực riêng của nó.

```text
Check my RevenueCat setup for shared credits. Read only; don't change anything.
1. With the rc CLI, list the project's apps, products, packages per offering and virtual currencies with their product grants.
2. For every product in an offering, confirm it is in exactly one currency grant and report the amount in credits (units / 100).
3. Open my server's product-to-currency mapping at <path>. Report every RevenueCat product ID or store identifier that is in a grant but missing from the mapping, and every mapped product whose currency differs from its grant.
4. Report anything sold under an anonymous app user ID if the API shows it.
Report each step as OK or the exact problem. Don't change anything else.
```

## Câu hỏi thường gặp

### Hai app iOS có dùng chung một project RevenueCat được không?

Được. Thêm cả hai app App Store vào một project và dùng cùng một app user ID (ID tài khoản của bạn) ở cả hai. Khi đó giao dịch mua từ app nào cũng thuộc về cùng một khách hàng.

### Nhiều app nên dùng một hay hai project RevenueCat?

Một, nếu các app dùng chung tài khoản và credit. Chỉ dùng hai khi tài khoản hoặc thanh toán tách biệt, vì hai project nghĩa là sản phẩm, entitlement, offering bị nhân đôi và có thêm một webhook thứ hai.

### Một virtual currency có thể cộng số lượng khác nhau cho mỗi app không?

Được. Một currency có danh sách product grant, mỗi grant có product ID và số lượng riêng. Hãy đặt sản phẩm của từng app vào grant riêng.

### Cập nhật virtual currency bằng rc CLI như thế nào?

Dùng `rc api POST /projects/<project-id>/virtual_currencies/<CODE> --body '<json>'`. `PATCH` trả về 405 với mình. `product_grants` trong body sẽ thay danh sách hiện có, nên hãy đưa vào mọi grant.

### Vì sao giao dịch mua không cộng credit?

Thường là vì sản phẩm không nằm trong grant của currency, hoặc không có trong mapping sản phẩm trên server của bạn. Kiểm tra cả hai, rồi xem log giao webhook trong RevenueCat.

### RevenueCat Test Store là gì?

Một store của RevenueCat để test giao dịch mà không cần App Store Connect: bạn thấy hộp thoại mua và không bị trừ tiền. Nó có key riêng và sản phẩm riêng, cần grant riêng và mục mapping riêng.

### Credit nên nằm ở RevenueCat hay trên server của mình?

Số dư có thể nằm trong virtual currency của RevenueCat, nhưng server của bạn nên quyết định giao dịch mua cộng gì và một hành động tốn bao nhiêu. Server của mình ghi lại từng pass và phản chiếu credit, nên web và cả hai app đọc cùng một con số từ nó.

## Bước tiếp theo

Để quyết định mỗi pass nên tặng bao nhiêu credit, hãy đọc [cách định giá pass credit trong app để không bị lỗ](/blogs/price-in-app-credit-passes-apple-cut). Để tạo chính các giao dịch in-app, xem [thiết lập app trong App Store Connect khi API không cho phép](/blogs/app-store-connect-api-iap-territories-browser-fallback). Phần cơ bản về RevenueCat có trong [hướng dẫn thiết lập dashboard RevenueCat](/blogs/revenuecat-tutorial-for-ios-dashboard-setup) và [bài về RevenueCat MCP server](/blogs/revenuecat-mcp-server-setup-paywalls-swiftui). Các app dùng cách setup này thuộc [Subclip](subclip:inline-shared-credits).

Muốn biết một bài hướng dẫn như thế này có lên hạng và được trích dẫn trong câu trả lời của AI không, [Rankizz](rankizz:inline-guide-tracking) theo dõi từ khóa và các lượt trích dẫn trên AI search.
