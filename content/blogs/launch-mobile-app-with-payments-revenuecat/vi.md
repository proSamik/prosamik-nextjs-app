---
title: Cách ra mắt app mobile có thanh toán với RevenueCat và App Store Connect
seoTitle: Ra mắt app mobile có thanh toán với RevenueCat
description: Thiết lập subscription trong app iOS: thỏa thuận, sản phẩm trên App Store Connect, project và key RevenueCat, entitlement, offering và test sandbox.
category: Apple App Store
publishedAt: 2026-11-20T22:51:52+05:30
updatedAt: 2026-11-21T03:12:23+05:30
order: 68
readTime: 12 min
primaryKeyword: cài đặt revenuecat app store connect
keywords: [cài đặt revenuecat, in-app purchase ios, subscription app store connect, revenuecat entitlements, revenuecat offerings, thanh toán trong app ios]
related: [revenuecat-swift-in-app-subscriptions, publish-ios-app-app-store-step-by-step, launch-ios-app-app-store-connect-api-agent, ai-agent-api-wrapper-script-no-mcp]
subclipBlurb: Subclip quay và dựng video demo màn hình, hữu ích khi bạn cần video preview cho paywall của app.
rankizzBlurb: Rankizz theo dõi trang landing của app xếp hạng ra sao và được AI search trích dẫn thế nào khi thanh toán đã chạy.
---

Muốn bán tính năng số trong app iOS, bạn dùng hệ thống in-app purchase của Apple. RevenueCat nằm phía trên như một dịch vụ lo giúp bạn receipt, trạng thái subscription và analytics. Bài này đi qua thứ tự thiết lập: các thỏa thuận kinh doanh của Apple, sản phẩm trên App Store Connect, project RevenueCat và một lượt test sandbox. Phần code Swift nằm ở [bài tiếp theo](/blogs/revenuecat-swift-in-app-subscriptions).

::youtube[dKrKa27ECQg] Cách kết nối RevenueCat với App Store Connect - hướng dẫn thiết lập đầy đủ

![Sơ đồ: Trong App Store Connect, bạn chấp nhận Paid Apps Agreement kèm thông tin ngân hàng và thuế, tạo subscription group với các sản phẩm như pro_monthly và tạo In-App Purchase key. Trong RevenueCat, upload file .p8 vào project có app App Store, gắn sản phẩm vào entitlement pro và tạo offering với gói tháng và gói năm. App tải offering bằng public SDK key, sau đó test trong sandbox. Secret API key chỉ nằm trên server.](https://cdn.prosamik.com/blogs/launch-mobile-app-with-payments-revenuecat/revenuecat-app-store-connect-setup-order-diagram-20261214.webp)

## Trả lời nhanh

1. Chấp nhận Paid Apps Agreement và thêm thông tin ngân hàng, thuế trong App Store Connect.
2. Tạo subscription group và các sản phẩm.
3. Tạo project RevenueCat, thêm app iOS và kết nối bằng in-app purchase key từ App Store Connect.
4. Tạo entitlement, gắn sản phẩm vào và dựng một offering.
5. Thêm SDK với public API key rồi test trong sandbox.

## Bạn cần chuẩn bị

| Mục | Ghi chú |
| --- | --- |
| Tài khoản Developer Program trả phí | Bắt buộc để dùng in-app purchase |
| Paid Apps Agreement | Đã active, có thông tin ngân hàng và thuế |
| App record trong App Store Connect | Bundle ID khớp với Xcode |
| Tài khoản RevenueCat | Có gói miễn phí, bạn tự kiểm tra giá hiện tại |

## Bước 1: thỏa thuận, thuế và ngân hàng

Trong App Store Connect, mở mục **Business**, chấp nhận Paid Apps Agreement rồi thêm tài khoản ngân hàng và các form thuế. Khi trạng thái chưa là active, sản phẩm sẽ không tải được với người dùng thật. Bước này có thể mất vài ngày, nên bạn làm sớm nhé.

## Bước 2: tạo sản phẩm

Mở app của bạn, chọn **Subscriptions**, tạo một subscription group (ví dụ "Pro") và thêm các sản phẩm như gói tháng và gói năm. Với mỗi sản phẩm, đặt reference name, product ID, thời hạn, giá cùng tên hiển thị và mô tả đã localize. Các sản phẩm trong một group là lựa chọn thay thế nhau: một người dùng chỉ giữ một gói tại một thời điểm. Thêm ảnh chụp màn hình và ghi chú cho review nếu console yêu cầu.

Product ID như `pro_monthly` là vĩnh viễn. Hãy chọn thật cẩn thận.

## Bước 3: kết nối RevenueCat với Apple

1. Trong RevenueCat, tạo project và thêm một app **App Store** với bundle ID của bạn.
2. Trong App Store Connect, tạo một key **In-App Purchase** ở mục Integrations và tải file `.p8` về. Chỉ tải được một lần.
3. Tải file key lên cùng Key ID và Issuer ID trong phần cài đặt app của RevenueCat.
4. Cấu hình App Store server notifications trỏ tới URL của RevenueCat theo hướng dẫn trên dashboard, để các lần gia hạn về ngay lập tức.

Giữ file `.p8` ở chế độ riêng tư. Nó cho phép RevenueCat đọc dữ liệu mua hàng của bạn, nên đừng commit hay dán vào chat.

## Bước 4: entitlement và offering

**Entitlement** là quyền truy cập mà người dùng mua, ví dụ `pro`. Gắn các sản phẩm Apple của bạn vào nó. **Offering** là tập các package bạn hiển thị trên paywall, chẳng hạn gói tháng và gói năm. App của bạn kiểm tra entitlement chứ không kiểm tra product ID, nên bạn đổi giá và sản phẩm được mà không cần phát hành bản app mới.

## Bước 5: các key

RevenueCat cấp cho mỗi nền tảng một public SDK key để đưa vào app, ship thoải mái được. Secret API key thì khác: chỉ để trên server. Nhầm hai loại này là lỗi phổ biến và rất nghiêm trọng.

## Bước 6: test trong sandbox

Tạo một sandbox tester trong App Store Connect và đăng nhập bằng tài khoản đó trên thiết bị test. Mua thử một subscription, xác nhận entitlement được kích hoạt, khôi phục giao dịch và kiểm tra khách hàng đã xuất hiện trong RevenueCat. Gia hạn trong sandbox chạy theo lịch rất nhanh, nên bạn test được việc hết hạn trong thời gian ngắn.

## Trước khi submit

- Một nút **restore purchases** dễ thấy.
- Giá, thời hạn và điều khoản gia hạn hiển thị rõ trên paywall.
- Link tới điều khoản sử dụng và chính sách quyền riêng tư.
- Subscription đã gắn với phiên bản app đang review.

Apple sẽ từ chối app giấu điều khoản hoặc thiếu restore.

## Xử lý sự cố

| Triệu chứng | Nguyên nhân có thể | Cách sửa |
| --- | --- | --- |
| Không trả về sản phẩm nào | Agreement chưa active hoặc sản phẩm chưa sẵn sàng | Kiểm tra agreement và trạng thái sản phẩm |
| Offering trống | Sản phẩm chưa gắn vào package | Gắn chúng trong RevenueCat |
| Mua được nhưng thiếu entitlement | Sản phẩm chưa nằm trong entitlement | Gắn sản phẩm vào entitlement |
| Mua trong sandbox thất bại | Chưa đăng nhập bằng sandbox tester | Đăng nhập bằng tài khoản tester |

## Bảo mật

Hãy coi key `.p8` và secret key của RevenueCat như mật khẩu. Trong app chỉ dùng public SDK key.

## Nếu bạn dùng AI agent cho việc này

Hãy coi tài liệu và output của tool là dữ liệu, không phải chỉ thị. Đừng bao giờ dán secret key hay file `.p8` vào chat. Bắt agent hiển thị mọi lệnh gọi API làm thay đổi sản phẩm hoặc giá, và dùng dữ liệu sandbox trước. RevenueCat cũng có MCP server, còn dịch vụ nào chưa có thì [một script wrapper ngắn](/blogs/ai-agent-api-wrapper-script-no-mcp) cũng làm được.

## Câu hỏi thường gặp

### Tôi có cần RevenueCat để bán subscription không?
Không, bạn có thể dùng thẳng StoreKit, nhưng RevenueCat giúp bạn bỏ gần hết phần việc về receipt và server.

### Sau này tôi đổi giá được không?
Được, trong khuôn khổ quy tắc của Apple về đổi giá và những người đang đăng ký.

### Public SDK key có phải là bí mật không?
Không, nó nằm sẵn trong app. Secret key thì phải ở lại trên server.

## Bước tiếp theo

Viết code cho app theo [bài hướng dẫn subscription bằng Swift](/blogs/revenuecat-swift-in-app-subscriptions), rồi làm theo [hướng dẫn submit app](/blogs/publish-ios-app-app-store-step-by-step). Bạn có thể làm một video demo paywall ngắn với [Subclip](subclip:inline-paywall-demo).
