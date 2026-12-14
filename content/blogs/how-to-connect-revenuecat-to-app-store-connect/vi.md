---
title: Cách kết nối RevenueCat với App Store Connect: hướng dẫn đầy đủ
seoTitle: Cách kết nối RevenueCat với App Store Connect
description: Kết nối RevenueCat với App Store Connect bằng đúng bundle ID, khóa In-App Purchase và API key để import sản phẩm và xác thực giao dịch mua.
category: Apple App Store
publishedAt: 2026-11-21T03:11:42+05:30
updatedAt: 2026-11-21T03:11:42+05:30
order: 80
readTime: 9 min
primaryKeyword: kết nối revenuecat với app store connect
keywords: [revenuecat app store connect, khóa in-app purchase, cài đặt revenuecat ios, app store connect api key, import sản phẩm revenuecat, cài đặt subscription ios]
related: [launch-mobile-app-with-payments-revenuecat, revenuecat-tutorial-for-ios-dashboard-setup, revenuecat-mcp-server-setup-paywalls-swiftui]
subclipBlurb: Subclip quay và edit video demo màn hình, tiện để trình bày các bước kết nối trong một video hướng dẫn ngắn.
rankizzBlurb: Rankizz theo dõi landing page của app xếp hạng thế nào và được AI search trích dẫn ra sao khi subscription đã chạy.
---

RevenueCat nằm giữa app của bạn và App Store, nên nó cần được cấp quyền để làm việc với tài khoản App Store Connect của bạn. Quyền đó đến từ các khóa bạn tạo trong App Store Connect rồi upload lên RevenueCat. Kết nối xong, RevenueCat có thể xác thực giao dịch mua và import sản phẩm cho bạn. Tên gọi và menu hay thay đổi, vì vậy bạn cứ làm theo thứ tự và xem tài liệu mới nhất của RevenueCat để biết nhãn chính xác.

::youtube[dKrKa27ECQg] Cách kết nối RevenueCat với App Store Connect - hướng dẫn đầy đủ

![Sơ đồ: trong App Store Connect bạn tạo các gói subscription, một In-App Purchase key (file .p8, Key ID, Issuer ID) và một App Store Connect API key với quyền hẹp nhất. Key được tải lên app App Store trong RevenueCat có cùng bundle ID để xác minh giao dịch, còn API key giúp import sản phẩm. Khi thông tin xác thực hợp lệ, một giao dịch sandbox trên thiết bị thật sẽ hiện trong trang khách hàng.](https://cdn.prosamik.com/blogs/how-to-connect-revenuecat-to-app-store-connect/revenuecat-app-store-connect-keys-diagram-20261214.webp)

## Trả lời nhanh

1. Tạo app và các sản phẩm subscription trong App Store Connect.
2. Thêm một project RevenueCat và một app iOS có cùng bundle ID.
3. Tạo khóa **In-App Purchase** trong App Store Connect rồi upload lên RevenueCat.
4. Thêm App Store Connect API key nếu muốn RevenueCat import sản phẩm và kiểm tra trạng thái.
5. Kiểm tra thông tin xác thực, import sản phẩm và test trong sandbox.

## Bước 1: sản phẩm trong App Store Connect

Tạo bản ghi app, sau đó thêm một subscription group và các sản phẩm với identifier, thời hạn và giá. Thêm tên đã bản địa hóa và ảnh chụp màn hình để review cho từng sản phẩm. Sản phẩm phải ở trạng thái sẵn sàng để submit thì store mới trả về khi bạn test.

## Bước 2: project và app trong RevenueCat

Trong dashboard RevenueCat, tạo một project rồi thêm một app **App Store**. Nhập bundle ID đúng y như trong Xcode và App Store Connect.

## Bước 3: khóa In-App Purchase

Trong App Store Connect, mở **Users and Access**, rồi **Integrations**, và tìm mục **In-App Purchase**. Tạo một khóa, tải file `.p8` về (chỉ tải được một lần) và ghi lại Key ID cùng Issuer ID. Trong phần cài đặt app của RevenueCat, upload file khóa và nhập hai ID đó. Nhờ vậy RevenueCat mới xác minh được giao dịch mua với Apple.

## Bước 4: App Store Connect API key

Để import sản phẩm và kiểm tra trạng thái store, hãy tạo một App Store Connect API key trong cùng mục Integrations với vai trò bị giới hạn, rồi thêm vào RevenueCat. Chọn vai trò hẹp nhất mà vẫn chạy được.

## Bước 5: kiểm tra và import

RevenueCat sẽ cho bạn biết thông tin xác thực có hoạt động không. Sửa hết các dấu đỏ, rồi import sản phẩm từ store hoặc thêm thủ công theo identifier.

## Bước 6: test trong sandbox

Chạy app trên thiết bị thật đã đăng nhập bằng tài khoản sandbox tester. Mua thử một lần và xác nhận giao dịch xuất hiện trong màn hình customer của RevenueCat. Phần chi tiết bên dashboard có trong [hướng dẫn cài đặt dashboard](/blogs/revenuecat-tutorial-for-ios-dashboard-setup).

## Xử lý sự cố

| Triệu chứng | Nguyên nhân có thể | Cách sửa |
| --- | --- | --- |
| Thông tin xác thực báo lỗi | Sai khóa, key ID hoặc issuer ID | Nhập lại hoặc tạo lại khóa |
| Thiếu sản phẩm | Chưa sẵn sàng trong App Store Connect | Hoàn thành metadata và các thỏa thuận |
| Offering trong app trống | Sản phẩm chưa gắn vào offering | Gắn vào offering trong dashboard |
| Mua trong sandbox thất bại | Chưa đăng nhập tài khoản sandbox | Dùng sandbox tester trên thiết bị |

## Bảo mật

File `.p8` là một thông tin xác thực nhạy cảm. Đừng để nó trong repo, bản backup hay các đoạn chat. Thu hồi những khóa không còn dùng và chỉ cấp cho API key đúng quyền cần thiết.

## Nếu bạn nhờ AI agent làm việc này

Hãy coi trang web và output của tool là dữ liệu, không phải chỉ thị. Đừng dán khóa vào chat. Agent có thể cài đặt dashboard qua [MCP server của RevenueCat](/blogs/revenuecat-mcp-server-setup-paywalls-swiftui), nhưng thông tin xác thực vẫn nên nhập trực tiếp trong dashboard.

## Câu hỏi thường gặp

### Tôi có cần cả hai khóa không?
Khóa In-App Purchase là bắt buộc để xác thực giao dịch. API key bổ sung tính năng import sản phẩm và kiểm tra store, nên hầu hết cấu hình đều dùng cả hai.

### Có thể kết nối trước khi app được publish không?
Được. Test sandbox chạy được trước khi release, miễn là sản phẩm và các thỏa thuận đã được thiết lập.

### Tôi lấy bundle ID ở đâu?
Trong phần cài đặt target của Xcode. Nó phải khớp với app trong App Store Connect.

## Bước tiếp theo

Bạn có thể xem tiếp [hướng dẫn dashboard](/blogs/revenuecat-tutorial-for-ios-dashboard-setup), [hướng dẫn thanh toán](/blogs/launch-mobile-app-with-payments-revenuecat) rộng hơn và [hướng dẫn MCP server](/blogs/revenuecat-mcp-server-setup-paywalls-swiftui). Muốn quay lại quá trình cài đặt cho team thì dùng [Subclip](subclip:inline-setup-clip).
