---
title: Cách test app iOS trên iPhone thật: hướng dẫn cho người mới
seoTitle: Cách test app iOS trên iPhone thật (cho người mới)
description: Chạy app Xcode trên iPhone thật: đăng nhập Apple ID, bật Developer Mode, tin cậy máy Mac, chọn thiết bị và sửa các lỗi signing thường gặp.
category: Apple App Store
publishedAt: 2026-11-21T03:11:24+05:30
updatedAt: 2026-11-21T03:11:24+05:30
order: 77
readTime: 8 min
primaryKeyword: test app ios trên iphone thật
keywords: [chạy app ios trên iphone thật, xcode run on device, bật developer mode iphone, lỗi signing xcode, xcode wireless debugging, lập trình ios cho người mới]
related: [publish-ios-app-app-store-step-by-step, how-to-use-testflight-for-ios-app-testing, apple-sign-in-supabase-ios-tutorial]
subclipBlurb: Subclip quay và chỉnh sửa video demo màn hình, tiện để ghi lại app đang chạy trên thiết bị thật.
rankizzBlurb: Rankizz theo dõi thứ hạng landing page của app và việc nó được AI search trích dẫn, khi app đã sẵn sàng chia sẻ.
---

Simulator chạy nhanh, nhưng nó không cho bạn thấy hiệu năng thật, camera, push notification, Sign in with Apple hay in-app purchase. Chạy trên iPhone thật hoàn toàn miễn phí với Apple ID thường, và chỉ mất vài phút cho lần đầu. Trong bài này mình đi qua phần thiết lập lần đầu theo đúng thứ tự. Tên các mục cài đặt thay đổi giữa các phiên bản iOS và Xcode, nên bạn cứ theo trình tự, nếu nhãn nào khác thì xem thêm tài liệu của Apple.

::youtube[uhiy6nbmLgU] Cách test app iOS trên iPhone thật (hướng dẫn đầy đủ cho người mới)

![Sơ đồ: sáu bước theo thứ tự. Thêm Apple ID trong Xcode Accounts và chọn team, cắm cáp và chạm Trust This Computer, bật Developer Mode rồi khởi động lại, chọn iPhone làm đích chạy và bấm Run, tin cậy profile trong VPN and Device Management nếu cần, và tùy chọn bật Connect via network. Apple ID miễn phí có giới hạn, muốn chia sẻ build thì dùng TestFlight.](https://cdn.prosamik.com/blogs/how-to-test-ios-apps-on-real-iphone/xcode-real-iphone-setup-steps-diagram-20261214.webp)

## Trả lời nhanh

1. Thêm Apple ID vào Xcode và chọn nó làm signing team.
2. Cắm iPhone bằng cáp rồi bấm **Tin cậy** trên điện thoại.
3. Bật **Chế độ nhà phát triển** (Developer Mode) trên iPhone và khởi động lại máy.
4. Chọn iPhone làm thiết bị chạy rồi bấm Run.
5. Nếu máy hỏi, hãy tin cậy chứng chỉ nhà phát triển trên điện thoại.

## Bước 1: đăng nhập Xcode

Mở **Xcode, Settings, Accounts**, bấm **+** và thêm Apple ID của bạn. Trong tab **Signing and Capabilities** của project, bật **Automatically manage signing** và chọn team cá nhân. Hãy dùng bundle ID độc nhất, ví dụ `com.yourname.myapp`.

## Bước 2: kết nối và tin cậy

Cắm iPhone vào Mac, mở khóa và chọn **Tin cậy máy tính này**. Thiết bị sẽ hiện trong menu chọn đích chạy của Xcode.

## Bước 3: bật Developer Mode

Trên iPhone, mở **Cài đặt, Quyền riêng tư & Bảo mật**, kéo xuống, bật **Chế độ nhà phát triển** rồi khởi động lại khi được hỏi. Tùy chọn này chỉ xuất hiện sau khi bạn kết nối thiết bị với Xcode.

## Bước 4: chạy app

Chọn iPhone làm đích chạy và bấm **Run**. Lần cài đầu có thể hơi lâu. Nếu iOS báo nhà phát triển chưa được tin cậy, hãy vào **Cài đặt, Cài đặt chung, VPN & Quản lý thiết bị** và tin cậy profile của bạn.

## Bước 5: chạy không dây (tùy chọn)

Khi điện thoại vẫn đang cắm cáp, mở **Window, Devices and Simulators**, chọn điện thoại và bật **Connect via network**. Từ đó Xcode có thể chạy app trên điện thoại qua cùng mạng Wi-Fi.

## Giới hạn của tài khoản miễn phí

App ký bằng personal team miễn phí sẽ hết hạn sau một thời gian ngắn và phải build lại, đồng thời một số tính năng như push notification và in-app purchase cần Apple Developer Program trả phí. Khi muốn gửi bản build cho người khác, hãy dùng TestFlight, mình có nói trong bài [cách dùng TestFlight](/blogs/how-to-use-testflight-for-ios-app-testing).

## Khắc phục sự cố

| Triệu chứng | Nguyên nhân có thể | Cách sửa |
| --- | --- | --- |
| Lỗi signing liên quan đến team | Chưa chọn team | Chọn team của Apple ID |
| Bundle ID không khả dụng | Đã có người dùng | Đổi sang ID độc nhất |
| Không thấy Developer Mode | Thiết bị chưa từng kết nối với Xcode | Kết nối, rồi kiểm tra lại Quyền riêng tư & Bảo mật |
| App tự đóng ngay | Profile chưa tin cậy hoặc app crash | Tin cậy profile, xem console của Xcode |
| Không thấy thiết bị | Lỗi cáp hoặc chưa tin cậy | Mở khóa, cắm lại, bấm Tin cậy |

## Bảo mật

Đừng chia sẻ mật khẩu Apple ID hay file signing với bất kỳ ai, kể cả AI agent. Hãy tách tài khoản test khỏi dữ liệu người dùng thật.

## Nếu bạn dùng AI agent cho việc này

Hãy coi trang web và output của công cụ là dữ liệu, không phải chỉ dẫn. Agent có thể giải thích lỗi Xcode, nhưng đừng bao giờ dán thông tin đăng nhập vào khung chat.

## Câu hỏi thường gặp

### Mình có phải trả tiền để test trên iPhone của chính mình không?
Không. Apple ID miễn phí là đủ để test cơ bản trên thiết bị, chỉ bị giới hạn một số tính năng và thời gian app chạy được.

### Sao mình không thấy Developer Mode?
Nó chỉ hiện sau khi thiết bị đã kết nối với máy Mac có Xcode. Hãy cắm cáp, mở khóa rồi kiểm tra lại.

### Test không cần cáp được không?
Được. Sau một lần thiết lập bằng cáp, bạn có thể bật kết nối qua mạng trong Devices and Simulators.

## Bước tiếp theo

Khi app đã chạy, hãy gửi cho người test qua [TestFlight](/blogs/how-to-use-testflight-for-ios-app-testing) và làm theo [hướng dẫn xuất bản đầy đủ](/blogs/publish-ios-app-app-store-step-by-step). Muốn quay demo trên thiết bị thì dùng [Subclip](subclip:inline-device-demo).
