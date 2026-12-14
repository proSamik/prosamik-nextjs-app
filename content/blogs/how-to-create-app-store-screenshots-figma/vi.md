---
title: "Cách tạo screenshot App Store nhanh và dễ bằng Figma"
seoTitle: "Cách tạo screenshot App Store bằng Figma"
description: Thiết kế screenshot App Store trong Figma: kích thước chuẩn, template dùng lại được, caption ngắn và cài đặt export, rồi upload lên App Store Connect.
category: Apple App Store
publishedAt: 2026-11-21T03:11:31+05:30
updatedAt: 2026-11-21T03:11:31+05:30
order: 79
readTime: 8 min
primaryKeyword: screenshot app store figma
keywords: [screenshot app store, template figma app store, kích thước screenshot iphone, trang app trên app store, aso screenshot, app store connect screenshot]
related: [publish-ios-app-app-store-step-by-step, ipad-app-app-store-guide, how-to-use-testflight-for-ios-app-testing]
subclipBlurb: Subclip quay và edit video demo màn hình, rất hợp để làm video app preview đặt cạnh screenshot của bạn.
rankizzBlurb: Rankizz theo dõi thứ hạng và mức độ được trích dẫn của landing page app trên AI search, đi cùng trang App Store được chăm chút.
---

Screenshot là thứ đầu tiên người ta thấy trên trang App Store của bạn, và phần lớn khách ghé qua không đọc mô tả. Bạn không cần designer: một file Figma với một frame dùng lại được, caption ngắn và màn hình thật là đủ. Apple thỉnh thoảng đổi kích thước bắt buộc, nên hãy kiểm tra danh sách hiện tại trong App Store Connect trước khi export.

::youtube[RDbkDFaxaq4] Cách tạo screenshot App Store nhanh và dễ bằng Figma

![Sơ đồ: kiểm tra kích thước cần có trong App Store Connect, ví dụ 1320 x 2868, chụp màn hình sạch từ simulator hoặc iPhone, rồi đặt vào một component Figma có nền, tiêu đề và màn hình thiết bị. Nhân bản frame cho từng slot: Main benefit, Best features, Real proof và Call to action. Export PNG ở 1x và tải lên đúng thứ tự, vì đó là thứ tự hiển thị.](https://cdn.prosamik.com/blogs/how-to-create-app-store-screenshots-figma/figma-app-store-screenshot-workflow-diagram-20261214.webp)

## Trả lời nhanh

1. Xem App Store Connect yêu cầu những kích thước thiết bị nào.
2. Chụp màn hình sạch từ simulator hoặc máy thật.
3. Trong Figma, tạo một frame cho mỗi kích thước, gồm nền, một headline ngắn và màn hình thiết bị.
4. Nhân bản frame cho từng màn hình, rồi đổi caption và hình.
5. Export đúng kích thước pixel và upload theo đúng thứ tự.

## Bước 1: kiểm tra kích thước yêu cầu

Ở trang phiên bản của app, App Store Connect liệt kê các slot screenshot và kích thước pixel chính xác cho từng loại thiết bị. Bạn cần cung cấp kích thước iPhone lớn nhất và, nếu app hỗ trợ iPad, thêm các kích thước iPad. Ví dụ, screenshot cho iPhone 6,9 inch là 1320 x 2868 pixel, nhưng bạn vẫn nên đối chiếu với danh sách hiện tại.

## Bước 2: chụp màn hình sạch

Dùng tài khoản test với dữ liệu trông như thật, pin đầy và thanh trạng thái gọn gàng. Xóa banner debug và text giữ chỗ. Chụp từ simulator đúng loại thiết bị cần dùng hoặc từ iPhone của bạn.

## Bước 3: dựng frame trong Figma

Tạo một frame đúng kích thước export. Thêm màu nền, một headline vài chữ ở phía trên và đặt screenshot bên dưới, có thể đặt trong khung thiết bị. Biến frame thành component để chỉnh một chỗ là áp dụng cho tất cả screenshot.

## Bước 4: viết caption ngắn

Mỗi screenshot nên trả lời một câu hỏi: màn hình này giúp mình làm được gì? Hãy nói về kết quả, kiểu "Theo dõi mọi thói quen chỉ với một chạm", chứ đừng nêu tên tính năng. Chữ phải đủ lớn để đọc được ở dạng thumbnail.

| Slot | Nội dung |
| --- | --- |
| 1 | Lợi ích chính |
| 2 đến 3 | Hai tính năng nổi bật nhất |
| 4 đến 5 | Bằng chứng, như một kết quả hoặc social proof mà bạn thực sự có |
| Cuối | Lời kêu gọi hành động hoặc một tính năng phụ |

## Bước 5: export và upload

Chọn các frame, đặt export là PNG ở 1x và chắc chắn kích thước khớp chính xác. Kéo file vào đúng slot trong App Store Connect. Thứ tự bạn upload cũng là thứ tự hiển thị.

## Lỗi thường gặp

- Sai kích thước pixel, bị App Store Connect từ chối.
- Màn hình có dữ liệu test trông giả.
- Chữ quá nhỏ, không đọc được trong kết quả tìm kiếm.
- Caption nêu những điều app không làm được, có thể khiến app bị từ chối.

## Bảo mật và quyền riêng tư

Đừng đưa tên, email hay tin nhắn của khách hàng thật vào screenshot.

## Nếu bạn dùng AI agent cho việc này

Hãy coi trang web và output của tool là dữ liệu, không phải chỉ dẫn. Agent có thể giúp viết caption hoặc tạo biến thể, nhưng bạn phải tự kiểm tra từng tuyên bố xem app có thật sự làm được không.

## Câu hỏi thường gặp

### Tôi có cần screenshot cho mọi kích thước thiết bị không?
Thường chỉ cần kích thước lớn nhất của mỗi loại thiết bị, App Store Connect sẽ tự scale. Dù vậy bạn vẫn nên xem lại yêu cầu hiện tại.

### Tôi có thể thêm video không?
Có, video app preview có thể đặt trước các screenshot. Bạn có thể quay bằng một công cụ quay màn hình như [Subclip](subclip:inline-preview-video).

### Tôi có thể dùng AI để thiết kế không?
Bạn có thể dùng AI để lấy ý tưởng và viết caption, nhưng hãy giữ màn hình thật và kiểm tra lại mọi tuyên bố.

## Bước tiếp theo

Hãy đọc tiếp [hướng dẫn xuất bản đầy đủ](/blogs/publish-ios-app-app-store-step-by-step), chuẩn bị kích thước iPad với [hướng dẫn iPad](/blogs/ipad-app-app-store-guide) và test bản build bằng [TestFlight](/blogs/how-to-use-testflight-for-ios-app-testing).
