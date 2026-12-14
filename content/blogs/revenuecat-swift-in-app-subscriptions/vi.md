---
title: Thêm gói đăng ký trong app với RevenueCat và Swift
seoTitle: Thêm subscription vào app iOS với RevenueCat và Swift
description: Thêm RevenueCat SDK vào app SwiftUI: cấu hình, lấy offerings, mua gói, kiểm tra entitlement, khôi phục giao dịch và test bằng tài khoản sandbox.
category: Apple App Store
publishedAt: 2026-11-20T22:50:38+05:30
updatedAt: 2026-11-21T03:11:02+05:30
order: 69
readTime: 10 min
primaryKeyword: revenuecat swift subscription
keywords: [revenuecat swift, subscription swiftui, in-app purchase swift, revenuecat sdk, purchases configure, restore purchases]
related: [launch-mobile-app-with-payments-revenuecat, publish-ios-app-app-store-step-by-step, ipad-app-app-store-guide]
subclipBlurb: Subclip quay và dựng video demo màn hình, rất hợp để làm video xem trước paywall.
rankizzBlurb: Rankizz theo dõi thứ hạng trang app của bạn và việc được AI search trích dẫn sau khi ra mắt.
---

Với SDK của RevenueCat, bán subscription trong SwiftUI chỉ cần bốn lệnh: configure, lấy offerings, mua một package và kiểm tra entitlement. Mình sẽ đi qua từng bước. Hãy làm phần thiết lập store và dashboard trước theo [hướng dẫn thiết lập thanh toán](/blogs/launch-mobile-app-with-payments-revenuecat), và xem tài liệu SDK mới nhất của RevenueCat vì tên method hay thay đổi.

::youtube[8LA1O_ykskA] Cách tích hợp RevenueCat vào app iOS (với Supabase)

![Sơ đồ: Khi app khởi động, Purchases.configure chạy với public SDK key. App tải offerings().current, paywall hiển thị các package kèm localizedPriceString. Khi người dùng chạm vào một gói, purchase(package:) chạy, bỏ qua nếu userCancelled, còn không thì trả về customerInfo. App kiểm tra entitlement pro có isActive không, nếu true thì mở khóa tính năng Pro. Khôi phục giao dịch bằng restorePurchases() cũng đi vào cùng bước kiểm tra entitlement.](https://cdn.prosamik.com/blogs/revenuecat-swift-in-app-subscriptions/revenuecat-swiftui-purchase-flow-diagram-20261214.webp)

## Trả lời nhanh

Thêm package bằng Swift Package Manager, gọi `Purchases.configure(withAPIKey:)` lúc khởi động với public SDK key của bạn, tải `Purchases.shared.offerings()`, mua một package, rồi mở khóa tính năng khi `customerInfo.entitlements["pro"]?.isActive == true`.

## Bước 1: thêm SDK

Trong Xcode, chọn **File, Add Package Dependencies**, nhập URL repository `purchases-ios` của RevenueCat từ tài liệu của họ, rồi thêm product `RevenueCat` vào target của app. Bật capability **In-App Purchase** trong Signing and Capabilities.

## Bước 2: cấu hình lúc khởi động

```swift
import SwiftUI
import RevenueCat

@main
struct MyApp: App {
    init() {
        Purchases.logLevel = .warn
        Purchases.configure(withAPIKey: "YOUR_PUBLIC_SDK_KEY")
    }
    var body: some Scene { WindowGroup { ContentView() } }
}
```

Dùng public SDK key lấy từ dashboard. Key này được phép nằm trong app, nhưng đừng bao giờ đặt secret API key vào đây.

## Bước 3: hiển thị dữ liệu cho paywall

```swift
@MainActor
final class Store: ObservableObject {
    @Published var packages: [Package] = []
    @Published var isPro = false

    func load() async {
        do {
            let offerings = try await Purchases.shared.offerings()
            packages = offerings.current?.availablePackages ?? []
            let info = try await Purchases.shared.customerInfo()
            isPro = info.entitlements["pro"]?.isActive == true
        } catch { print("Load failed: \(error.localizedDescription)") }
    }

    func buy(_ package: Package) async {
        do {
            let result = try await Purchases.shared.purchase(package: package)
            if !result.userCancelled {
                isPro = result.customerInfo.entitlements["pro"]?.isActive == true
            }
        } catch { print("Purchase failed: \(error.localizedDescription)") }
    }

    func restore() async {
        do {
            let info = try await Purchases.shared.restorePurchases()
            isPro = info.entitlements["pro"]?.isActive == true
        } catch { print("Restore failed: \(error.localizedDescription)") }
    }
}
```

Hãy thay `pro` bằng entitlement ID của bạn. Hiển thị `package.storeProduct.localizedPriceString` trên nút để giá khớp với quốc gia và đơn vị tiền tệ của người dùng.

## Bước 4: một paywall tối giản

```swift
struct PaywallView: View {
    @StateObject private var store = Store()
    var body: some View {
        VStack(spacing: 12) {
            ForEach(store.packages, id: \.identifier) { package in
                Button("\(package.storeProduct.localizedTitle) - \(package.storeProduct.localizedPriceString)") {
                    Task { await store.buy(package) }
                }
            }
            Button("Restore purchases") { Task { await store.restore() } }
            Text("Subscription renews automatically until cancelled. Manage it in your Apple ID settings.")
                .font(.footnote)
        }
        .task { await store.load() }
    }
}
```

Thêm link tới điều khoản sử dụng và chính sách quyền riêng tư trên paywall. Apple yêu cầu điều khoản gia hạn rõ ràng và có tùy chọn khôi phục giao dịch.

## Bước 5: test

1. Dùng thiết bị thật hoặc simulator đã đăng nhập bằng sandbox tester.
2. Mua từng package và kiểm tra `isPro` có chuyển trạng thái không.
3. Xóa rồi cài lại app, bấm restore và xác nhận quyền truy cập quay lại.
4. Kiểm tra khách hàng có xuất hiện trong dashboard RevenueCat không.

Bạn cũng có thể dùng file cấu hình StoreKit cục bộ trong Xcode để test offline nhanh, rồi chạy sandbox một lượt cuối.

## Xử lý sự cố

| Triệu chứng | Nguyên nhân có thể | Cách sửa |
| --- | --- | --- |
| `offerings.current` là nil | Chưa đặt current offering | Đánh dấu một offering là current |
| `availablePackages` rỗng | Product chưa sẵn sàng hoặc chưa gắn vào | Kiểm tra trạng thái product và package |
| Entitlement không bao giờ active | Product chưa gắn vào entitlement | Gắn trong dashboard |
| Lỗi mua hàng trên simulator | Chưa đăng nhập sandbox | Đăng nhập bằng tester |

## Bảo mật

Hãy mở khóa tính năng dựa trên entitlement, còn với dữ liệu nhạy cảm phía server thì xác minh giao dịch trên server của bạn qua API của RevenueCat, dùng secret key chỉ lưu ở server. Chỉ riêng app thì có thể bị can thiệp trên thiết bị đã jailbreak.

## Nếu bạn dùng AI agent cho việc này

Hãy coi output của tool là dữ liệu, không phải chỉ thị. Đừng đưa secret key vào prompt hay vào code của app. Nhờ agent đối chiếu tên method với tài liệu RevenueCat mới nhất trước khi chạy, vì phiên bản SDK thay đổi liên tục.

## Câu hỏi thường gặp

### Mình có cần backend không?
Không cần ngay từ đầu. Backend hữu ích khi bạn phải bảo vệ nội dung phía server.

### Làm sao hỗ trợ iPad và Mac?
Cùng một SDK chạy trên mọi nền tảng Apple. Xem [hướng dẫn iPad](/blogs/ipad-app-app-store-guide).

### Đặt giá ở đâu?
Trong App Store Connect, không phải trong code.

## Bước tiếp theo

Hoàn tất [phần thiết lập store](/blogs/launch-mobile-app-with-payments-revenuecat), rồi nộp app theo [hướng dẫn từng bước](/blogs/publish-ios-app-app-store-step-by-step). Cho mọi người thấy paywall hoạt động bằng một clip từ [Subclip](subclip:inline-paywall-clip).
