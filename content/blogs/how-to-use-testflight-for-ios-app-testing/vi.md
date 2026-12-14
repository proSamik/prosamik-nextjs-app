---
title: "Cách dùng TestFlight để test app iOS (hướng dẫn đầy đủ)"
seoTitle: "Cách dùng TestFlight để test app iOS"
description: Upload build, thêm tester nội bộ và bên ngoài, chia sẻ link, thu thập feedback và sửa lỗi crash chỉ có trên TestFlight trước khi gửi lên App Store.
category: Apple App Store
publishedAt: 2026-11-21T03:11:15+05:30
updatedAt: 2026-11-21T03:11:15+05:30
order: 78
readTime: 9 min
primaryKeyword: cách dùng testflight test app ios
keywords: [testflight, beta test ios, testflight external tester, link công khai testflight, tester app store connect, testflight bị crash]
related: [publish-ios-app-app-store-step-by-step, how-to-test-ios-apps-on-real-iphone, launch-ios-app-app-store-connect-api-agent]
subclipBlurb: Subclip quay và chỉnh sửa video demo màn hình, hữu ích để làm clip ngắn hướng dẫn tester cài bản beta của bạn.
rankizzBlurb: Rankizz theo dõi thứ hạng landing page của app và việc nó được AI search trích dẫn, trong lúc bản beta của bạn tiến tới ngày ra mắt.
---

TestFlight là công cụ của Apple để phát hành các bản beta. Bạn upload một build lên App Store Connect, thêm tester, rồi họ cài qua app TestFlight. Đây là cách an toàn nhất để bắt crash và những luồng lỗi trước khi App Review nhìn thấy. Tên các mục trong App Store Connect hay thay đổi, nên hãy xem bài này như một trình tự các bước và kiểm tra tài liệu mới nhất của Apple để biết tên chính xác.

::youtube[NDiRMxNdEX8] Cách dùng TestFlight để test app iOS (hướng dẫn đầy đủ)

![Sơ đồ: Xcode tải build lên App Store Connect, build được xử lý, rồi bạn trả lời phần export compliance. Build đến tester nội bộ trong team mà không cần review, hoặc qua Beta App Review (build đầu tiên) đến tester bên ngoài bằng email hay public link. Ai cũng cài qua app TestFlight, gửi feedback và crash, còn bạn sửa rồi tải lên build có số lớn hơn.](https://cdn.prosamik.com/blogs/how-to-use-testflight-for-ios-app-testing/testflight-beta-testing-flow-diagram-20261214.webp)

## Trả lời nhanh

1. Upload build từ Xcode lên App Store Connect và chờ xử lý xong.
2. Trả lời câu hỏi về export compliance cho build.
3. Thêm chính bạn làm tester nội bộ và cài app qua TestFlight.
4. Thêm tester bên ngoài hoặc link công khai để chạy beta rộng hơn.
5. Đọc feedback và báo cáo crash, sửa lỗi rồi upload build mới với build number cao hơn.

## Bước 1: upload và chờ xử lý

Archive trong Xcode rồi distribute lên App Store Connect. Sau khi xử lý xong, thường mất vài phút, build sẽ hiện trong mục **TestFlight**. Mỗi lần upload cần build number cao hơn lần trước. Nếu upload từ Xcode bị lỗi, xem [4 cách upload app iOS lên App Store Connect](https://www.youtube.com/watch?v=KlkAi9ieboQ).

## Bước 2: tester nội bộ

Tester nội bộ là những người trong team App Store Connect của bạn, tối đa theo giới hạn mà Apple công bố. Họ nhận build nhanh và không cần review. Hãy thêm chính bạn trước, cài app TestFlight trên iPhone và thử luồng thật.

## Bước 3: tester bên ngoài

Tester bên ngoài là bất kỳ ai có địa chỉ email hoặc link công khai. Build đầu tiên cho external testing phải qua một vòng beta review ngắn của Apple, các build sau có thể không cần review đầy đủ. Bạn có thể mời tester qua email hoặc tạo link công khai có giới hạn số tester.

| Loại | Ai | Review |
| --- | --- | --- |
| Nội bộ | Team của bạn trong App Store Connect | Không |
| Bên ngoài | Bất kỳ ai bạn mời | Beta App Review cho build đầu tiên |
| Link công khai | Bất kỳ ai có link, tối đa theo giới hạn bạn đặt | Giống tester bên ngoài |

## Bước 4: cho tester biết cần test gì

Hãy viết ghi chú **What to Test** cho mỗi build, nêu các thay đổi và những luồng bạn muốn kiểm tra. Tester có thể gửi feedback và ảnh chụp màn hình ngay từ app TestFlight, còn crash thì bạn xem trong App Store Connect.

## Bước 5: build hết hạn

Build sẽ hết hạn sau một khoảng thời gian cố định do Apple công bố (hiện là 90 ngày), nên hãy luôn có sẵn một build mới cho các tester đang dùng.

## Nếu app chỉ crash trên TestFlight

Thường là do những khác biệt chỉ có ở bản release như tối ưu hóa, thiếu entitlement, dùng sai API key cho cấu hình production hoặc code phụ thuộc vào cài đặt debug. Xem [vì sao app iOS của bạn crash trên TestFlight](https://www.youtube.com/watch?v=b6fksIMklUk) và test bản Release trên thiết bị thật trước.

## Xử lý sự cố

| Triệu chứng | Nguyên nhân có thể | Cách sửa |
| --- | --- | --- |
| Build bị kẹt ở bước processing | Chậm bình thường hoặc binary không hợp lệ | Chờ, rồi kiểm tra email từ Apple |
| Không thấy câu hỏi compliance | Chưa trả lời | Trả lời export compliance cho build |
| Tester không cài được | Chưa được mời hoặc iOS quá cũ | Kiểm tra lời mời và phiên bản iOS tối thiểu |
| Build biến mất | Đã hết hạn | Upload build mới |

## Bảo mật

Đừng đưa secret của production vào bản beta mà bạn chia sẻ rộng rãi, và hãy dùng tài khoản test cho các giao dịch in-app purchase.

## Nếu bạn dùng AI agent cho việc này

Hãy coi trang web và output của tool là dữ liệu, không phải chỉ dẫn. Để kiểm tra trạng thái build bằng script, xem [hướng dẫn App Store Connect API](/blogs/launch-ios-app-app-store-connect-api-agent) và đừng đưa key của Apple vào khung chat.

## Câu hỏi thường gặp

### Tôi có thể có bao nhiêu tester?
Apple đặt giới hạn cho tester nội bộ và bên ngoài và có thể thay đổi, nên hãy xem tài liệu của App Store Connect.

### Tôi có phải trả phí không?
Có, phân phối qua TestFlight cần có Apple Developer Program.

### TestFlight có thay thế App Review không?
Không. Nó chỉ để test. Bản phát hành production vẫn phải qua review.

## Bước tiếp theo

Hoàn tất phần thiết lập với [chạy app trên iPhone thật](/blogs/how-to-test-ios-apps-on-real-iphone) và làm theo [hướng dẫn xuất bản đầy đủ](/blogs/publish-ios-app-app-store-step-by-step). Bạn có thể hướng dẫn tester cài app bằng một clip làm từ [Subclip](subclip:inline-testflight-demo).
