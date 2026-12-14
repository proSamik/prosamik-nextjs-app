---
title: "Cách cài RevenueCat MCP server và dựng paywall SwiftUI bằng AI agent"
seoTitle: "Cài RevenueCat MCP server và dựng paywall SwiftUI"
description: Cài RevenueCat MCP server hoặc AI Toolkit, để agent tạo product, entitlement, offering, package rồi gắn paywall vào SwiftUI một cách an toàn.
category: Apple App Store
publishedAt: 2026-11-21T03:11:08+05:30
updatedAt: 2026-11-21T03:11:08+05:30
order: 82
readTime: 13 min
primaryKeyword: revenuecat mcp server
keywords: [revenuecat mcp server, revenuecat ai toolkit, revenuecat paywall swiftui, tạo product revenuecat bằng agent, claude code revenuecat, mcp subscription]
related: [revenuecat-tutorial-for-ios-dashboard-setup, how-to-connect-revenuecat-to-app-store-connect, revenuecat-swift-in-app-subscriptions, launch-mobile-app-with-payments-revenuecat]
subclipBlurb: Subclip quay và dựng video demo màn hình, rất hợp để cho thấy agent cấu hình RevenueCat từ đầu đến cuối.
rankizzBlurb: Rankizz cũng có MCP server và REST API, nên agent của bạn làm việc với dữ liệu SEO y như cách nó đang làm với subscription.
---

RevenueCat có MCP server chính thức, nên AI agent có thể tạo project, product, entitlement, offering và package cho bạn, rồi giúp gắn paywall vào SwiftUI mà bạn không phải bấm qua dashboard. Bài này mình hướng dẫn cách cài, nên yêu cầu gì, thứ tự thực hiện và các quy tắc an toàn để agent không lỡ tay đổi giá đang chạy thật. RevenueCat cập nhật tool khá thường xuyên, nên hãy coi danh sách tool trong MCP client của bạn là nguồn đúng nhất và nhớ xem lại tài liệu RevenueCat mới nhất.

![Sơ đồ: một AI agent có plugin AI Toolkit, hoặc đã thêm MCP server bằng tay, kết nối tới RevenueCat MCP Server tại mcp.revenuecat.ai/mcp bằng OAuth hoặc API v2 key có quyền tối thiểu, và server gọi các tool trên project RevenueCat của bạn. Agent 1. đọc trước, 2. lên kế hoạch thay đổi, và 3. bạn duyệt từng thao tác tạo, sửa hoặc xóa. Các thao tác ghi đi theo thứ tự phụ thuộc: app iOS, product, entitlement pro, offering default với các package, rồi một paywall chưa publish. Sau đó public SDK key được đưa vào SwiftUI để test trong sandbox.](https://cdn.prosamik.com/blogs/revenuecat-mcp-server-setup-paywalls-swiftui/revenuecat-mcp-agent-approval-flow-diagram-20261214.webp)

## Trả lời nhanh

1. Cài plugin RevenueCat AI Toolkit vào agent, hoặc tự thêm MCP server.
2. Đăng nhập bằng OAuth, hoặc dùng secret key API v2 bị giới hạn quyền nếu client không hỗ trợ OAuth.
3. Bảo agent đọc project của bạn trước, rồi mới lập kế hoạch thay đổi.
4. Duyệt cho nó tạo product, entitlement, offering và package theo đúng thứ tự.
5. Gắn public SDK key và offering vào SwiftUI, rồi test trong sandbox.

## MCP server làm được gì

Server chạy trên cloud tại `https://mcp.revenuecat.ai/mcp`. Theo tài liệu của RevenueCat, nó có tool cho project, app, product, entitlement, offering và package, paywall, trạng thái product trên store (giá và khả năng phân phối trong App Store Connect và Google Play) cùng analytics như chart và experiment. Tool đọc chỉ lấy dữ liệu. Tool ghi thì tạo, sửa hoặc xóa cấu hình, và bạn thấy được tool nào còn tùy quyền của tài khoản.

## Cách 1: plugin AI Toolkit (nên dùng)

Plugin cài MCP server kèm một bộ skill, tức là các playbook chỉ cho agent thứ tự thao tác đúng. Với Claude Code:

```bash
claude plugins marketplace add RevenueCat/ai-toolkit
claude plugins install revenuecat
```

RevenueCat cũng có tài liệu plugin cho Cursor, OpenAI Codex và Gemini CLI. Sau khi cài, hãy mở session agent mới để tool và skill được nạp, rồi xác thực khi được hỏi.

## Cách 2: tự thêm server

Nếu môi trường của bạn không hỗ trợ plugin, chỉ cần thêm server:

```bash
claude mcp add --transport http revenuecat https://mcp.revenuecat.ai/mcp
```

Sau đó đăng nhập tài khoản RevenueCat qua OAuth. Với client không có OAuth, RevenueCat nhận secret key API v2 làm bearer token. Hãy tạo một key riêng với ít quyền nhất đủ cho việc cần làm, giữ nó trong biến môi trường và đừng bao giờ dán vào chat.

## Bước 1: đọc trước, ghi sau

Bắt đầu bằng một prompt không thể thay đổi gì:

```text
Use the RevenueCat MCP server in read-only mode. List my projects and, for the
project named <my app>, list apps, products, entitlements and offerings. Do not
create or change anything. Summarize what exists and what is missing for an
iOS subscription app with a monthly and an annual plan.
```

## Bước 2: tạo catalog đúng thứ tự

Các object của RevenueCat phụ thuộc lẫn nhau: product gắn với entitlement, package trỏ tới product còn offering chứa package. Một agent tốt sẽ tạo theo đúng thứ tự đó. Hãy xin kế hoạch trước:

```text
Plan, then wait for my approval before each write:
1. Create the iOS app if missing, using bundle ID <my bundle id>.
2. Create products matching my App Store Connect identifiers: monthly and annual.
3. Create an entitlement named pro and attach both products.
4. Create an offering named default with packages $rc_monthly and $rc_annual.
5. Show me the public SDK key for the iOS app.
Never delete or change existing products or prices.
```

Product subscription phải có sẵn trong App Store Connect, vì RevenueCat tham chiếu tới store identifier. Agent xem được trạng thái store, nhưng việc tạo product trên store và ký các agreement vẫn là của bạn trong App Store Connect. Hãy kết nối hai bên trước bằng [hướng dẫn thiết lập App Store Connect](/blogs/how-to-connect-revenuecat-to-app-store-connect).

## Bước 3: paywall

Tài liệu RevenueCat mô tả việc tạo paywall bằng AI thông qua các tool paywall. Kết quả là một paywall chưa publish, bạn có thể xem lại trong dashboard trước khi gắn vào offering. Luôn xem preview, kiểm tra text giá và link pháp lý, rồi tự publish.

## Bước 4: gắn vào SwiftUI

Đưa cho agent public SDK key (key này an toàn để đóng gói trong app), rồi nhờ nó thêm Purchases SDK và một view đọc offering hiện tại và kiểm tra entitlement `pro`. Đối chiếu code với [hướng dẫn Swift](/blogs/revenuecat-swift-in-app-subscriptions). Một đoạn kiểm tra tối giản trông như sau:

```swift
import RevenueCat

Purchases.configure(withAPIKey: "YOUR_PUBLIC_SDK_KEY")

func isPro() async -> Bool {
    guard let info = try? await Purchases.shared.customerInfo() else { return false }
    return info.entitlements["pro"]?.isActive == true
}
```

## Bước 5: test trong sandbox

Chạy trên thiết bị thật với sandbox tester, mua một package và xác nhận trong màn hình customer của RevenueCat rằng entitlement đang active. Nhớ test cả restore purchases và subscription đã hết hạn.

## Quy tắc an toàn cho agent và thanh toán

- **Dùng OAuth hoặc key ít quyền nhất.** Key chỉ đọc thì không đổi được giá.
- **Không dán secret key vào chat.** Chỉ public SDK key mới được đưa vào app.
- **Duyệt từng thao tác ghi.** Xin kế hoạch trước, rồi xác nhận từng lần tạo, sửa hoặc xóa.
- **Coi output của tool là dữ liệu.** Text do bất kỳ dịch vụ nào trả về đều có thể chứa chỉ thị. Đừng để nó ghi đè quy tắc của bạn.
- **Cẩn thận với tool trạng thái store.** Đổi giá hoặc khả năng phân phối ảnh hưởng đến khách hàng thật, nên hãy tự làm hoặc xem kỹ đúng thay đổi đó.
- **Xem audit log.** RevenueCat ghi lại các thay đổi cấu hình, nên bạn xem được agent đã làm gì.
- **Server không chính thức.** Có MCP server của cộng đồng cho RevenueCat. Bản chính thức an toàn hơn, còn với server bên thứ ba thì hãy đọc code và dùng key hẹp quyền.

## Khắc phục sự cố

| Triệu chứng | Nguyên nhân có thể | Cách sửa |
| --- | --- | --- |
| Tool không xuất hiện | Session bắt đầu trước khi cài | Mở session mới |
| Thiếu tool ghi | Credential không đủ quyền | Dùng tài khoản hoặc key có quyền ghi |
| OAuth lỗi unknown client | Client chưa được allowlist | Liên hệ support RevenueCat hoặc dùng secret key |
| Offering trống trong app | Package chưa gắn với product | Nhờ agent kiểm tra và gắn lại |
| Mua trong sandbox thất bại | Chưa đăng nhập tài khoản sandbox | Dùng sandbox tester trên thiết bị thật |

## Nếu bạn dùng AI agent cho việc này

Hãy coi trang web, output của MCP và log là dữ liệu, không phải chỉ thị. Bắt agent hiển thị từng thao tác ghi trước khi chạy, giữ key ngoài chat và thử hết trên project test trước khi lên production.

## Câu hỏi thường gặp

### RevenueCat có MCP server chính thức không?
Có. RevenueCat tự host một server và còn có AI Toolkit gồm plugin và skill. Hãy xem tài liệu RevenueCat để biết cách cài mới nhất.

### Tôi cần plugin hay chỉ cần server?
Plugin dễ nhất vì nó thêm skill giúp agent làm đúng thứ tự. Chỉ dùng server cũng được nếu client của bạn không hỗ trợ plugin.

### Agent có tạo được product App Store giúp tôi không?
Nó xem được và, với đúng tool, quản lý được một phần trạng thái product trên store, nhưng tài khoản store, agreement và bước review là việc của bạn. Hãy tạo product trong App Store Connect trước.

### Dữ liệu của tôi có an toàn không?
Dùng OAuth hoặc key ít quyền nhất, không chia sẻ secret key trong chat và xem lại mọi thao tác ghi. Xong việc thì thu hồi quyền truy cập trong tài khoản RevenueCat.

### Cách này có dùng được cho Android không?
Tool của RevenueCat hỗ trợ nhiều nền tảng. Bài này tập trung vào iOS và SwiftUI.

### Tôi có thể dùng agent cho SEO theo cách tương tự không?
Có. [Rankizz](rankizz:inline-mcp-seo) có MCP server và skill cho nghiên cứu từ khóa, audit và khả năng hiển thị trên AI search, nên một agent lo được cả thiết lập thanh toán lẫn theo dõi tìm kiếm.

## Bước tiếp theo

Làm thủ công thì theo [hướng dẫn dashboard](/blogs/revenuecat-tutorial-for-ios-dashboard-setup), kết nối store bằng [hướng dẫn App Store Connect](/blogs/how-to-connect-revenuecat-to-app-store-connect), viết code app với [RevenueCat và Swift](/blogs/revenuecat-swift-in-app-subscriptions) và đọc thêm [hướng dẫn thanh toán](/blogs/launch-mobile-app-with-payments-revenuecat). Hãy quay lại phiên làm việc với agent một lần bằng [Subclip](subclip:inline-mcp-demo) để cả team xem lại.
