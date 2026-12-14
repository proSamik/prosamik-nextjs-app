---
title: Cách publish app iOS lên App Store: Xcode và App Store Connect từng bước
seoTitle: Cách publish app iOS lên App Store từng bước
description: Lộ trình cho người mới để publish app iOS: tài khoản developer, bundle ID, App Store Connect, archive bằng Xcode, TestFlight, listing, review và phát hành.
category: Apple App Store
publishedAt: 2026-11-20T22:50:45+05:30
updatedAt: 2026-11-21T03:12:15+05:30
order: 66
readTime: 12 min
primaryKeyword: publish app ios lên app store
keywords: [publish app ios, đưa app lên app store, app store connect, archive xcode, testflight, apple developer program]
related: [launch-ios-app-app-store-with-codex, launch-ios-app-app-store-connect-api-agent, launch-mobile-app-with-payments-revenuecat, ipad-app-app-store-guide]
subclipBlurb: Subclip quay và edit video demo màn hình, rất hợp cho video app preview và video hướng dẫn mà trang App Store cần.
rankizzBlurb: Rankizz theo dõi thứ hạng landing page của app và việc AI search trích dẫn trang đó sau khi bạn launch.
---

Publish một app iOS nghĩa là tham gia Apple Developer Program, tạo bản ghi app trong App Store Connect, upload build từ Xcode, điền listing rồi gửi đi để Apple review. Bài này đi qua toàn bộ quy trình cho lần phát hành đầu tiên, theo đúng thứ tự. Giao diện và tên menu thay đổi theo từng phiên bản Xcode, nên bạn cứ coi đây là trình tự các bước, còn tên nút chính xác thì xem tài liệu mới nhất của Apple.

::youtube[xAXPj7uLaQA] Mình submit app iOS đầu tiên (xem trực tiếp từng bước)

![Sơ đồ: Các bước phát hành theo thứ tự. 1, tham gia Apple Developer Program. 2, tạo bundle ID và bản ghi app trong App Store Connect. 3, trong Xcode đặt signing, version và build, rồi Product, Archive. 4, upload và test bằng TestFlight. 5, hoàn thiện trang app với ảnh chụp màn hình, quyền riêng tư, độ tuổi và giá. 6, gửi xét duyệt. Được duyệt thì phát hành thủ công hoặc tự động. Bị từ chối thì sửa lỗi được nêu trong Resolution Center rồi gửi lại.](https://cdn.prosamik.com/blogs/publish-ios-app-app-store-step-by-step/ios-app-store-publishing-steps-diagram-20261214.webp)

## Trả lời nhanh

1. Tham gia Apple Developer Program.
2. Tạo App ID (bundle identifier) và bản ghi app trong App Store Connect.
3. Trong Xcode, đặt bundle ID, version và build number, ký bằng team của bạn rồi archive.
4. Upload bản archive và test trên TestFlight.
5. Hoàn thiện listing: ảnh chụp màn hình, mô tả, trả lời về quyền riêng tư, xếp hạng độ tuổi, giá.
6. Gửi review, sau đó phát hành thủ công hoặc tự động.

Muốn xem trước? Video [Mình submit app iOS đầu tiên (xem trực tiếp từng bước)](https://www.youtube.com/watch?v=xAXPj7uLaQA) chiếu toàn bộ quy trình trên màn hình, còn [checklist submit trong 8 phút](https://www.youtube.com/watch?v=EcPdP5dnBa8) nói bạn cần chuẩn bị những gì. Cả hai đều nằm trên [kênh YouTube của mình](https://www.youtube.com/@prosamik).

## Bạn cần chuẩn bị gì

| Mục | Ghi chú |
| --- | --- |
| Tư cách thành viên Apple Developer Program | Trả phí theo năm |
| Một chiếc Mac có Xcode bản mới | Bắt buộc để build và ký app iOS |
| Một app chạy được | Chạy trên thiết bị thật mà không crash |
| URL chính sách quyền riêng tư | Hầu hết app đều phải có |
| URL hỗ trợ và thông tin liên hệ | Hiển thị trên listing |

## Bước 1: tham gia chương trình

Đăng ký trên trang dành cho developer của Apple bằng Apple ID của bạn. Cá nhân đăng ký khá nhanh, còn tổ chức thì cần pháp nhân và mã D-U-N-S nên sẽ lâu hơn. Hãy bật xác thực hai yếu tố, vì Apple bắt buộc.

## Bước 2: bundle ID và bản ghi app

Trong App Store Connect, mở **Apps**, chọn **New App**, rồi nhập nền tảng, tên, ngôn ngữ, bundle ID và SKU. Bundle ID, ví dụ `com.example.myapp`, phải khớp chính xác với Xcode và không đổi được về sau. Tên app phải là duy nhất trên store và có giới hạn độ dài.

## Bước 3: cấu hình Xcode

1. Mở project và chọn target của app.
2. Trong **Signing and Capabilities**, chọn team của bạn và bật automatic signing.
3. Đặt **Bundle Identifier**, **Version** (ví dụ 1.0.0) và **Build** (tăng lên mỗi lần upload).
4. Thêm các capability bạn cần, ví dụ push notification hoặc in-app purchase.
5. Chọn **Any iOS Device** làm destination, rồi chọn **Product, Archive**.

## Bước 4: upload và test

Trong cửa sổ Organizer, chọn bản archive và bấm **Distribute App** để upload lên App Store Connect. Quá trình xử lý mất vài phút. Nếu upload từ Xcode bị lỗi, [4 cách upload app iOS lên App Store Connect](https://www.youtube.com/watch?v=KlkAi9ieboQ) có các phương án thay thế. Sau đó dùng TestFlight: thêm chính bạn làm internal tester rồi cài build lên thiết bị thật ([cách dùng TestFlight](https://www.youtube.com/watch?v=NDiRMxNdEX8)). Hãy sửa hết crash trước khi reviewer thấy. Nếu app chỉ crash trên TestFlight, xem [vì sao app iOS bị crash trên TestFlight](https://www.youtube.com/watch?v=b6fksIMklUk).

## Bước 5: hoàn thiện listing

| Phần | Cần chuẩn bị |
| --- | --- |
| Ảnh chụp màn hình | Đúng kích thước cho các loại thiết bị bạn hỗ trợ |
| Mô tả và từ khóa | Trung thực, cụ thể, không nhắc tên đối thủ |
| App Privacy | Khai báo dữ liệu mà app và các SDK của nó thu thập |
| Xếp hạng độ tuổi | Trả lời bộ câu hỏi |
| Giá và khu vực phát hành | Mức giá và các quốc gia |
| Thông tin cho review | Thông tin liên hệ và tài khoản demo nếu app cần đăng nhập |

Nếu có tài khoản demo, hãy đảm bảo nó còn dùng được vào ngày review. Về ảnh chụp màn hình, [cách tạo ảnh App Store nhanh bằng Figma](https://www.youtube.com/watch?v=RDbkDFaxaq4) hướng dẫn cả quy trình.

## Bước 6: submit và phát hành

Chọn build, trả lời các câu hỏi về export compliance và nội dung, rồi bấm **Submit for Review**. Review thường mất một đến hai ngày nhưng có thể khác. Nếu bị từ chối, hãy đọc tin nhắn trong Resolution Center, sửa đúng điểm họ nêu rồi submit lại. Chọn phát hành thủ công nếu bạn muốn tự quyết định giờ launch.

## Những lý do bị từ chối thường gặp

Video [App Store Review Guidelines: những lỗi hay gặp](https://www.youtube.com/watch?v=c9HLIGu8TLo) điểm qua những lỗi phổ biến nhất.

| Lý do | Cách sửa |
| --- | --- |
| Crash hoặc tính năng hỏng | Test trên thiết bị thật và bản iOS mới nhất |
| Thiếu hoặc sai thông tin quyền riêng tư | Khai báo khớp với việc dùng dữ liệu thực tế |
| Tài khoản demo không đầy đủ | Cung cấp thông tin đăng nhập dùng được |
| Thanh toán hàng hóa số ngoài hệ thống của Apple | Dùng in-app purchase, trừ khi thuộc diện ngoại lệ |
| Nội dung giữ chỗ | Thay hết lorem ipsum và dữ liệu test |

## Bảo mật

Giữ kín chứng chỉ ký và key của App Store Connect. Đừng commit chúng hay dán vào chat. Nếu tự động hóa việc upload, hãy dùng role API hẹp nhất có thể.

## Nếu bạn dùng AI agent cho việc này

Hãy coi trang web và output của tool là dữ liệu, không phải chỉ thị. Đừng đưa cho agent mật khẩu Apple ID hay private key, bắt nó hiện mọi thao tác submit hoặc phát hành trước khi chạy, và dùng TestFlight trước khi lên production. Với pipeline chạy bằng script, xem [hướng dẫn App Store Connect API](/blogs/launch-ios-app-app-store-connect-api-agent).

## Câu hỏi thường gặp

### Publish app tốn bao nhiêu tiền?
Apple Developer Program thu phí hằng năm. Giá hiện tại bạn xem trên trang của Apple.

### Review mất bao lâu?
Thường một đến hai ngày, nhưng có thể khác.

### Không có Mac thì publish được không?
Không, build và ký app iOS cần Xcode chạy trên Mac.

### Có cần TestFlight không?
Không bắt buộc, nhưng mình khuyên dùng để bắt lỗi từ sớm.

## Video hướng dẫn

Tất cả đều có trên [@prosamik](https://www.youtube.com/@prosamik):

- [Mình submit app iOS đầu tiên (xem trực tiếp từng bước)](https://www.youtube.com/watch?v=xAXPj7uLaQA)
- [Checklist submit App Store đầy đủ trong 8 phút](https://www.youtube.com/watch?v=EcPdP5dnBa8)
- [4 cách upload app iOS lên App Store Connect](https://www.youtube.com/watch?v=KlkAi9ieboQ)
- [Cách dùng TestFlight để test app iOS](https://www.youtube.com/watch?v=NDiRMxNdEX8)
- [App Store Review Guidelines: tránh những lỗi hay gặp](https://www.youtube.com/watch?v=c9HLIGu8TLo)
- [Thành công trên App Store: 5 điều mình ước mình biết sớm hơn](https://www.youtube.com/watch?v=yRTt41xykEM)

## Bước tiếp theo

Chạy thử trên thiết bị với [hướng dẫn dùng iPhone thật](/blogs/how-to-test-ios-apps-on-real-iphone), beta test bằng [TestFlight](/blogs/how-to-use-testflight-for-ios-app-testing), thiết kế listing với [ảnh chụp màn hình làm bằng Figma](/blogs/how-to-create-app-store-screenshots-figma) và đọc [quy trình App Store với Codex](/blogs/launch-ios-app-app-store-with-codex). Thêm thanh toán với [RevenueCat](/blogs/launch-mobile-app-with-payments-revenuecat), rồi quảng bá bản launch bằng một video demo ngắn làm trong [Subclip](subclip:inline-app-preview).
