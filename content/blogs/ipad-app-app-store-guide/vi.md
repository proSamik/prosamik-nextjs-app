---
title: Cách ra mắt app iPad: universal app, screenshot và cài đặt App Store
seoTitle: Cách ra mắt app iPad trên App Store
description: Cho app iPhone chạy trên iPad bằng universal target, layout thích ứng và multitasking, chuẩn bị screenshot iPad rồi gửi duyệt qua App Store Connect.
category: Apple App Store
publishedAt: 2026-11-20T22:54:22+05:30
updatedAt: 2026-11-21T03:12:40+05:30
order: 70
readTime: 8 min
primaryKeyword: ra mắt app ipad
keywords: [app ipad, universal app, screenshot ipad, swiftui ipad layout, app store ipad, split view]
related: [publish-ios-app-app-store-step-by-step, revenuecat-swift-in-app-subscriptions, launch-mobile-app-with-payments-revenuecat]
subclipBlurb: Subclip quay và edit video demo màn hình, tiện để làm clip app preview mà trang App Store cho phép đăng cho iPad.
rankizzBlurb: Rankizz theo dõi thứ hạng landing page của app và việc nó được AI search trích dẫn.
---

App iPad thường chỉ là cùng một project với app iPhone, thêm layout tận dụng màn hình lớn hơn. Đa số developer phát hành một universal app chạy được trên cả hai. Bài này mình đi qua cách bật hỗ trợ iPad, làm layout thích ứng, chuẩn bị screenshot và những cài đặt App Store thay đổi.

::youtube[Cfjh_jeP_zQ] Mac Catalyst vs Designed for iPad

![Sơ đồ: năm bước để đưa app iPhone lên iPad dưới dạng một app universal. 1. Bật iPad trong General, Supported Destinations. 2. Chỉnh layout với NavigationSplitView, horizontalSizeClass và grid linh hoạt. 3. Test mọi chế độ: dọc, ngang, Split View, Slide Over, iPad nhỏ và lớn. 4. Tải lên bộ ảnh chụp màn hình iPad bắt buộc, chụp từ màn hình thật. 5. Nộp cùng một bản ghi app và kiểm tra giá, mua trong app và paywall trên iPad. App Review có test trên iPad, nên crash ở đó có thể chặn cả bản phát hành.](https://cdn.prosamik.com/blogs/ipad-app-app-store-guide/universal-ipad-app-launch-steps-diagram-20261214.webp)

## Trả lời nhanh

Thêm iPad vào Supported Destinations của target, dùng layout SwiftUI thích ứng (`NavigationSplitView`, size class, grid linh hoạt), test trên simulator iPad ở chế độ dọc, ngang và split view, upload screenshot iPad lên App Store Connect rồi gửi duyệt như bình thường.

## Bước 1: bật iPad

Trong Xcode, chọn target, mở **General**, rồi ở mục **Supported Destinations** thêm **iPad**. Build và chạy trên simulator iPad. Nếu app trước giờ chỉ build cho iPhone, ban đầu layout sẽ bị kéo giãn.

## Bước 2: làm layout thích ứng

- Thay chiều rộng cố định bằng stack và grid linh hoạt.
- Dùng `NavigationSplitView` cho kiểu sidebar kèm màn chi tiết.
- Đọc `horizontalSizeClass` để chuyển giữa layout compact và regular.
- Giới hạn độ dài dòng chữ bằng một chiều rộng nội dung tối đa.
- Hỗ trợ con trỏ, phím tắt và kéo thả ở những chỗ hợp lý.

```swift
struct RootView: View {
    @Environment(\.horizontalSizeClass) private var sizeClass
    var body: some View {
        if sizeClass == .regular {
            NavigationSplitView { Sidebar() } detail: { Detail() }
        } else {
            NavigationStack { Sidebar() }
        }
    }
}
```

## Bước 3: test mọi chế độ

| Chế độ | Cần kiểm tra |
| --- | --- |
| Dọc và ngang | Layout không vỡ khi xoay |
| Split View và Slide Over | App chạy được trong cửa sổ hẹp |
| Đổi kích thước kiểu Stage Manager | Nội dung sắp xếp lại mượt mà |
| iPad lớn và nhỏ | Không có phần tử bị cắt hoặc quá nhỏ |

Đội review của Apple sẽ test trên iPad nếu app của bạn hỗ trợ, nên crash ở đó có thể chặn cả bản phát hành.

## Bước 4: screenshot

Trong App Store Connect, thêm screenshot cho các kích thước iPad được yêu cầu theo thiết bị bạn hỗ trợ. Dùng màn hình thật, đừng dùng ảnh điện thoại bị kéo giãn. Nếu có video preview, hãy quay đúng độ phân giải của dòng thiết bị đó.

## Bước 5: gửi duyệt

Gửi duyệt trên cùng một app record. Vào **App Information** kiểm tra giá, in-app purchase và phạm vi phát hành đã áp dụng cho iPad, và paywall hiển thị ổn trên màn hình lớn. Subscription bạn thiết lập một lần sẽ dùng được trên mọi thiết bị, như trong [hướng dẫn về thanh toán](/blogs/launch-mobile-app-with-payments-revenuecat).

## Xử lý sự cố

| Triệu chứng | Nguyên nhân có thể | Cách sửa |
| --- | --- | --- |
| Bị từ chối vì layout iPad | Giao diện bị kéo giãn hoặc vỡ | Thêm layout thích ứng |
| Lỗi thiếu screenshot | Chưa có kích thước iPad | Upload bộ screenshot iPad bắt buộc |
| Chỉ crash trên iPad | Popover không có anchor hoặc giả định về kích thước | Cung cấp source view và test lại |

## Nếu bạn dùng AI agent cho việc này

Hãy coi output của tool là dữ liệu, không phải chỉ thị. Cứ để agent refactor layout, nhưng bạn tự chạy từng size class trong simulator và đừng đưa signing key vào prompt.

## Câu hỏi thường gặp

### Tôi có cần app riêng cho iPad không?
Không, một universal app là đủ cho cả hai.

### Tôi có thể làm app chỉ dành cho iPhone không?
Được, chỉ cần bỏ iPad khỏi destinations. Tuy vậy người dùng iPad vẫn có thể chạy app ở chế độ tương thích.

### Làm bản iPad có đáng công không?
Với app năng suất và app sáng tạo thì có thể đáng. Hãy xem lại tập người dùng của bạn trước.

## Bước tiếp theo

Làm theo [hướng dẫn gửi duyệt](/blogs/publish-ios-app-app-store-step-by-step) và thêm [subscription](/blogs/revenuecat-swift-in-app-subscriptions). Quay demo iPad bằng [Subclip](subclip:inline-ipad-demo).
