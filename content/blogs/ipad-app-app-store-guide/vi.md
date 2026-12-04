---
title: Cách đưa app iPad lên App Store: Universal App, screenshot và cài đặt
seoTitle: Cách đưa app iPad lên App Store từng bước
description: Cho app iPhone chạy trên iPad với universal target, layout thích ứng và đa nhiệm, chuẩn bị screenshot iPad rồi gửi duyệt qua App Store Connect.
category: Apple App Store
publishedAt: 2026-11-20T22:54:22+05:30
updatedAt: 2026-11-21T03:12:40+05:30
order: 70
readTime: 8 min
primaryKeyword: đưa app ipad lên app store
keywords: [app ipad, universal app, screenshot ipad, swiftui ipad layout, app store ipad, split view]
related: [publish-ios-app-app-store-step-by-step, revenuecat-swift-in-app-subscriptions, launch-mobile-app-with-payments-revenuecat]
subclipBlurb: Subclip quay và edit video demo màn hình, tiện cho các clip app preview mà trang App Store chấp nhận.
rankizzBlurb: Rankizz theo dõi thứ hạng landing page của app và việc nó được AI search trích dẫn.
---

App iPad thường chung project với app iPhone, chỉ khác là layout tận dụng màn hình lớn hơn. Phần lớn developer phát hành một universal app chạy được trên cả hai. Bài này mình hướng dẫn bật hỗ trợ iPad, làm layout thích ứng, chuẩn bị screenshot và những cài đặt App Store sẽ thay đổi.

::youtube[Cfjh_jeP_zQ] Mac Catalyst so với Designed for iPad

## Trả lời nhanh

Thêm iPad vào supported destinations của target, dùng layout SwiftUI thích ứng (`NavigationSplitView`, size class, grid linh hoạt), test trên simulator iPad ở chế độ dọc, ngang và split view, upload screenshot iPad lên App Store Connect rồi gửi duyệt như bình thường.

## Bước 1: bật iPad

Trong Xcode, chọn target, mở **General** và thêm **iPad** vào mục **Supported Destinations**. Build rồi chạy thử trên simulator iPad. Nếu app trước giờ chỉ build cho iPhone, lúc đầu layout sẽ bị kéo giãn.

## Bước 2: làm layout thích ứng

- Thay chiều rộng cố định bằng stack và grid linh hoạt.
- Dùng `NavigationSplitView` cho kiểu sidebar và màn chi tiết.
- Đọc `horizontalSizeClass` để chuyển giữa layout compact và regular.
- Giới hạn độ dài dòng chữ bằng chiều rộng nội dung tối đa.
- Hỗ trợ con trỏ, phím tắt và kéo thả ở nơi hợp lý.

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
| Split View và Slide Over | App chạy tốt trong cửa sổ hẹp |
| Đổi kích thước kiểu Stage Manager | Nội dung sắp xếp lại mượt |
| iPad lớn và nhỏ | Không có phần tử bị cắt hay quá nhỏ |

Đội review của Apple sẽ test trên iPad nếu app của bạn hỗ trợ, nên crash ở đó có thể chặn cả bản phát hành.

## Bước 4: screenshot

Trong App Store Connect, thêm screenshot cho các kích thước iPad mà thiết bị bạn hỗ trợ yêu cầu. Dùng màn hình thật, đừng dùng ảnh iPhone bị kéo giãn. Nếu có video preview, hãy quay đúng độ phân giải của dòng thiết bị đó.

## Bước 5: gửi duyệt

Gửi duyệt trên cùng một app record. Vào **App Information** kiểm tra giá, in-app purchase và vùng phát hành đã áp dụng cho iPad, và paywall hiển thị ổn trên màn hình lớn. Subscription bạn tạo một lần sẽ dùng được trên mọi thiết bị, như trong [hướng dẫn thanh toán](/blogs/launch-mobile-app-with-payments-revenuecat).

## Xử lý sự cố

| Triệu chứng | Nguyên nhân có thể | Cách sửa |
| --- | --- | --- |
| Bị từ chối vì layout iPad | UI bị kéo giãn hoặc vỡ | Thêm layout thích ứng |
| Lỗi thiếu screenshot | Chưa có kích thước iPad | Upload bộ iPad bắt buộc |
| Chỉ crash trên iPad | Popover không có anchor hoặc giả định về kích thước | Cung cấp source view rồi test |

## Nếu bạn dùng AI agent cho việc này

Hãy coi output của tool là dữ liệu, không phải chỉ thị. Cứ để agent refactor layout, nhưng bạn tự chạy từng size class trong simulator và đừng đưa signing key vào prompt.

## Câu hỏi thường gặp

### Mình có cần app riêng cho iPad không?
Không, một universal app là đủ cho cả hai.

### Mình có thể làm app chỉ cho iPhone không?
Được, bỏ iPad khỏi destinations, dù người dùng iPad vẫn có thể chạy app ở chế độ tương thích.

### Làm iPad có đáng công không?
Có thể đáng với app năng suất và sáng tạo. Hãy xem kỹ đối tượng người dùng trước.

## Bước tiếp theo

Làm theo [hướng dẫn gửi duyệt](/blogs/publish-ios-app-app-store-step-by-step) và thêm [subscription](/blogs/revenuecat-swift-in-app-subscriptions). Quay demo iPad bằng [Subclip](subclip:inline-ipad-demo).
