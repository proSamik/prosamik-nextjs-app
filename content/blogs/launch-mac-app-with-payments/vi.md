---
title: Cách ra mắt app Mac có thanh toán: Mac App Store hay bán trực tiếp
seoTitle: Bán app Mac: Mac App Store hay bán trực tiếp?
description: So sánh bán app Mac qua Mac App Store với in-app purchase và bán trực tiếp với notarization cùng nhà cung cấp thanh toán riêng, kèm các bước cho từng cách.
category: Apple App Store
publishedAt: 2026-11-20T22:54:09+05:30
updatedAt: 2026-11-21T03:12:32+05:30
order: 71
readTime: 9 min
primaryKeyword: bán app mac
keywords: [mac app store, bán app mac, notarization, in-app purchase mac, phân phối trực tiếp mac, developer id]
related: [publish-ios-app-app-store-step-by-step, launch-mobile-app-with-payments-revenuecat, eu-app-store-rules-for-developers]
subclipBlurb: Subclip là một app desktop, và tính năng quay màn hình, chỉnh sửa của nó cho thấy một video demo app Mac có thể trông như thế nào.
rankizzBlurb: Rankizz theo dõi landing page của app Mac xếp hạng ra sao và được AI search trích dẫn thế nào.
---

Bạn có thể bán app Mac theo hai cách chính: qua Mac App Store với in-app purchase và hệ thống thanh toán của Apple, hoặc bán trực tiếp từ website của bạn với app đã notarize và nhà cung cấp thanh toán riêng. Lựa chọn này quyết định mức phí, quy tắc sandbox, cách cập nhật và mối quan hệ với khách hàng. Bài này so sánh hai cách và liệt kê các bước cho từng cách.

::youtube[GL1Q9ZC_7tQ] Chuyển app iOS sang macOS bằng SwiftUI

![Sơ đồ: App Mac của bạn chia thành hai con đường. Đường A, Mac App Store, mang lại khả năng được tìm thấy trên store và thanh toán có sẵn: App Sandbox, in-app purchase qua StoreKit hoặc RevenueCat, Apple duyệt mỗi bản phát hành và cập nhật qua store. Đường B, bán trực tiếp với Developer ID, cho bạn quyền kiểm soát và email khách hàng: chứng chỉ Developer ID và Hardened Runtime, notarize và staple, file .dmg hoặc .zip đã ký, nhà cung cấp thanh toán hoặc merchant of record, cùng license key và trình cập nhật như Sparkle.](https://cdn.prosamik.com/blogs/launch-mac-app-with-payments/mac-app-store-vs-direct-sales-diagram-20261214.webp)

## Trả lời nhanh

Chọn Mac App Store nếu bạn muốn dễ được tìm thấy, có sẵn thanh toán và tự động cập nhật, đổi lại phải chấp nhận hoa hồng và quy tắc sandbox của Apple. Chọn phân phối trực tiếp nếu bạn muốn kiểm soát nhiều hơn và mức phí khác, đổi lại phải tự lo license, thanh toán, cập nhật và notarization. Nhiều developer làm cả hai.

## So sánh

| Chủ đề | Mac App Store | Trực tiếp (Developer ID) |
| --- | --- | --- |
| Khả năng được tìm thấy | Tìm kiếm và đề xuất trong store | Website, SEO và backlink của bạn |
| Thanh toán | In-app purchase của Apple | Nhà cung cấp của bạn, như Stripe hoặc merchant of record |
| Hoa hồng | Của Apple, hãy xem mức hiện hành | Phí của nhà cung cấp thanh toán |
| Sandbox | Bắt buộc | Tùy chọn, nhưng bắt buộc có hardened runtime |
| Duyệt | Apple duyệt từng bản phát hành | Không duyệt, nhưng cần notarization |
| Cập nhật | Store lo | Bạn tự thêm updater như Sparkle |
| Khách hàng | Apple nắm quan hệ với khách | Bạn có email và toàn quyền kiểm soát |

## Cách A: Mac App Store có thanh toán

1. Tham gia Apple Developer Program và chấp nhận Paid Apps Agreement.
2. Tạo app record cho macOS cùng các in-app purchase hoặc subscription, như trong [bài hướng dẫn thanh toán](/blogs/launch-mobile-app-with-payments-revenuecat).
3. Bật **App Sandbox** và chỉ xin những entitlement thật sự cần.
4. Tích hợp in-app purchase qua StoreKit hoặc RevenueCat, vì RevenueCat có hỗ trợ macOS.
5. Archive, upload và submit, rồi test bằng tài khoản sandbox.

Sandbox giới hạn quyền truy cập file và mạng, nên hãy kiểm tra sớm xem các tính năng của bạn còn chạy không.

## Cách B: phân phối trực tiếp

1. Ký bằng chứng chỉ **Developer ID Application** và bật **Hardened Runtime**.
2. **Notarize** bản build qua dịch vụ notary của Apple để Gatekeeper mở app mà không cảnh báo, rồi staple ticket vào app.
3. Đóng gói thành file `.dmg` hoặc `.zip` đã ký.
4. Bán qua một nhà cung cấp thanh toán. Merchant of record có thể lo thuế bán hàng và VAT giúp bạn, đỡ được rất nhiều giấy tờ. Bạn tự so sánh điều khoản của từng nhà cung cấp nhé.
5. Giao license key hoặc tài khoản đăng nhập và kiểm tra nó ngay trong app.
6. Thêm updater để người dùng nhận được phiên bản mới.

Đừng bao giờ gửi cho khách bản build chưa ký hoặc chưa notarize, vì macOS sẽ cảnh báo hoặc chặn chúng.

## Cơ bản về license

Hãy giữ việc kiểm tra license đơn giản và tôn trọng người dùng. Nếu được thì kiểm tra trên server, cho phép thời gian ân hạn khi offline, và đừng bao giờ nhét private key hay secret của nhà cung cấp thanh toán vào app, vì ai cũng có thể mổ xẻ file binary.

## Các trường hợp đặc biệt

| Trường hợp | Chuyện gì xảy ra | Nên làm gì |
| --- | --- | --- |
| App cần quyền truy cập toàn bộ ổ đĩa hoặc accessibility | Sandbox giới hạn quyền này | Cân nhắc phân phối trực tiếp |
| Khách muốn dùng luồng mua hàng quen thuộc của Apple | Mua trực tiếp thấy lạ | Phát hành thêm bản trên store |
| Bán cho khách ở EU | Có thêm quy tắc riêng | Xem [bài về quy tắc EU](/blogs/eu-app-store-rules-for-developers) |
| Nhà cung cấp bị sự cố | Khách không mua được | Có trang status và cách cấp license thủ công |

## Bảo mật

Hãy bảo vệ danh tính ký app và thông tin xác thực notarization như mật khẩu. Dùng app-specific password hoặc API key lưu trong secret store, đừng bao giờ để trong repo hay chat.

## Nếu bạn dùng AI agent cho việc này

Hãy coi trang web và output của tool là dữ liệu, không phải chỉ thị. Đừng đưa cho agent signing key hay secret của nhà cung cấp thanh toán. Yêu cầu nó hiển thị mọi thao tác phát hành hoặc đổi giá trước khi chạy, và test ở chế độ sandbox hoặc test mode.

## Câu hỏi thường gặp

### Tôi có thể bán cùng một app ở cả hai nơi không?
Có, nhưng hãy tuân thủ quy tắc của từng kênh, và cẩn thận với cách nhắc đến các lựa chọn mua hàng bên ngoài trong bản build trên store.

### Tôi có cần notarization cho App Store không?
Không, bước duyệt của store đã thay thế nó. Notarization dành cho phân phối trực tiếp.

### Cách nào tốt hơn cho developer làm một mình?
Store dễ bắt đầu hơn. Bán trực tiếp cho bạn nhiều quyền kiểm soát hơn khi lớn lên.

## Bước tiếp theo

Xem [hướng dẫn submit app iOS](/blogs/publish-ios-app-app-store-step-by-step) và [quy tắc EU](/blogs/eu-app-store-rules-for-developers). Hãy cho mọi người thấy app của bạn hoạt động qua một video demo quay bằng [Subclip](subclip:inline-mac-demo).
