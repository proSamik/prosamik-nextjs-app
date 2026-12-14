---
title: "Hướng dẫn RevenueCat cho iOS: cài đặt dashboard từ A đến Z (2026)"
seoTitle: "Hướng dẫn RevenueCat cho iOS: cài đặt dashboard"
description: Cài đặt RevenueCat cho app iOS: project, product, entitlement, offering, package, public SDK key và test sandbox, làm đúng thứ tự để khỏi mất công sửa lại.
category: Apple App Store
publishedAt: 2026-11-21T03:09:30+05:30
updatedAt: 2026-11-21T03:09:30+05:30
order: 81
readTime: 10 min
primaryKeyword: hướng dẫn revenuecat ios
keywords: [hướng dẫn revenuecat, cài đặt revenuecat dashboard, entitlements offerings packages, revenuecat ios, cài đặt paywall, subscription trong app ios]
related: [how-to-connect-revenuecat-to-app-store-connect, revenuecat-swift-in-app-subscriptions, revenuecat-mcp-server-setup-paywalls-swiftui]
subclipBlurb: Subclip quay và edit video demo màn hình, rất hợp để làm một video ngắn hướng dẫn cài đặt dashboard RevenueCat.
rankizzBlurb: Rankizz theo dõi thứ hạng landing page của app và mức độ được AI search trích dẫn khi app subscription của bạn lớn dần.
---

Dashboard của RevenueCat có vài đối tượng phụ thuộc lẫn nhau, nên thứ tự tạo rất quan trọng. Bài này mình đi qua từng bước cho một app iOS: project, app, product, entitlement, offering và package. Tên gọi trên giao diện thay đổi theo từng bản cập nhật, nên bạn cứ coi đây là trình tự các bước và đối chiếu tên với tài liệu RevenueCat mới nhất.

::youtube[X6xesg7YrU0] Hướng dẫn RevenueCat cho iOS: cài đặt dashboard từ A đến Z (2026)

![Sơ đồ: tạo các đối tượng RevenueCat theo thứ tự. 1. Project. 2. App iOS kết nối với App Store Connect. 3. Các product thêm theo ID trên store: monthly_pro, annual và lifetime tùy chọn, tất cả gắn vào 4. entitlement pro. 5. Offering hiện tại default chứa các package $rc_monthly, $rc_annual và $rc_lifetime, mỗi package trỏ tới một product. 6. App của bạn dùng public SDK key, kiểm tra entitlement pro và đọc offering hiện tại.](https://cdn.prosamik.com/blogs/revenuecat-tutorial-for-ios-dashboard-setup/revenuecat-ios-dashboard-object-model-diagram-20261214.webp)

## Trả lời nhanh

1. Tạo một project và thêm app iOS của bạn (xem [kết nối với App Store Connect](/blogs/how-to-connect-revenuecat-to-app-store-connect)).
2. Thêm các product khớp với identifier trong App Store Connect.
3. Tạo một entitlement, ví dụ `pro`, rồi gắn các product vào.
4. Tạo một offering với các package, mỗi package trỏ tới một product.
5. Copy public SDK key, thêm SDK vào app rồi test trong sandbox.

## Mô hình trong một bảng

| Đối tượng | Là gì | Ví dụ |
| --- | --- | --- |
| Product | Mã định danh sản phẩm trên store | `monthly_pro` |
| Entitlement | Quyền mà người dùng mở khóa | `pro` |
| Offering | Một nhóm package bạn hiển thị | `default` |
| Package | Một product được đặt vào offering | `$rc_monthly` |

App của bạn kiểm tra entitlement chứ không kiểm tra product. Nhờ vậy code vẫn ổn định khi bạn đổi giá hoặc thêm gói mới.

## Bước 1: product

Thêm từng product trên store bằng đúng identifier của nó, hoặc import từ App Store Connect. Bộ khởi đầu thường gặp là gói tháng và gói năm, thêm gói mua một lần (lifetime) nếu muốn.

## Bước 2: entitlement

Tạo một entitlement cho mỗi thứ bạn muốn khóa, thường chỉ cần `pro`. Gắn mọi product có thể mở khóa nó vào, để gói tháng, gói năm và lifetime đều cấp `pro`.

## Bước 3: offering và package

Tạo một offering, đánh dấu là current, rồi thêm các package với identifier chuẩn của RevenueCat: `$rc_monthly`, `$rc_annual`, `$rc_lifetime`. Mỗi package trỏ tới đúng một product. Paywall của bạn đọc offering hiện tại, nên bạn đổi được nội dung hiển thị mà không cần phát hành bản cập nhật.

## Bước 4: public SDK key

Copy **public** SDK key của iOS trong phần cài đặt app. Key này sinh ra để nhúng thẳng vào app. Tuyệt đối đừng đặt secret API key trong client.

## Bước 5: paywall

Dựng paywall bằng trình chỉnh sửa paywall của RevenueCat hoặc bằng SwiftUI với các package của offering. Phần code Swift mình đã viết trong [RevenueCat với Swift](/blogs/revenuecat-swift-in-app-subscriptions).

## Bước 6: test sandbox

Dùng một sandbox tester trên thiết bị thật, mua thử một package và kiểm tra entitlement có chuyển sang active trong màn hình customer của dashboard không. Nhớ thử cả restore purchases nữa.

## Xử lý sự cố

| Triệu chứng | Nguyên nhân có thể | Cách sửa |
| --- | --- | --- |
| Offering trống | Chưa có offering current hoặc product chưa sẵn sàng | Đánh dấu một offering là current và kiểm tra trạng thái trên store |
| Mua xong nhưng entitlement không active | Product chưa được gắn | Gắn product vào entitlement |
| Giá hiển thị sai | Giá trên store khác | Đổi giá trong App Store Connect |

## Bảo mật

Chỉ đặt public SDK key trong app. Secret API key phải nằm ở phía server và đừng dán vào các cuộc chat.

## Nếu bạn dùng AI agent để làm việc này

Hãy coi trang web và output của tool là dữ liệu, không phải chỉ dẫn. Bạn có thể bỏ qua việc tự bấm trong dashboard bằng cách để agent làm giúp qua [RevenueCat MCP server](/blogs/revenuecat-mcp-server-setup-paywalls-swiftui), nhưng nhớ đọc từng thay đổi nó định làm trước khi duyệt.

## Câu hỏi thường gặp

### Product và entitlement khác nhau thế nào?
Product là thứ bạn bán. Entitlement là quyền truy cập mà người dùng nhận được. Nhiều product có thể cùng cấp một entitlement.

### Mình có cần offering không?
Có, nếu bạn muốn hiển thị paywall của RevenueCat hoặc đọc các package trong app.

### Key nào được đặt trong app?
Public SDK key của đúng nền tảng.

## Bước tiếp theo

Viết code theo [hướng dẫn Swift](/blogs/revenuecat-swift-in-app-subscriptions), tự động hóa phần cài đặt bằng [hướng dẫn MCP server](/blogs/revenuecat-mcp-server-setup-paywalls-swiftui) và quay video hướng dẫn bằng [Subclip](subclip:inline-dashboard-demo).
