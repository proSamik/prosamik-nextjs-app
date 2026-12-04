---
title: Cách định giá gói credit trong app để không lỗ (Apple lấy 30%, phí và chi phí AI)
seoTitle: Cách định giá gói credit trong app để không bị lỗ
description: Định giá gói credit iOS cho app AI: Apple lấy 30%, đệm phí 10%, chi phí mỗi credit, công thức lợi nhuận, số credit mỗi đô và ví dụ tính lại giá.
category: Apple App Store
publishedAt: 2026-12-01T02:12:22+05:30
updatedAt: 2026-12-01T03:30:02+05:30
order: 93
readTime: 13 min
primaryKeyword: cách định giá in-app purchase
keywords: [cách định giá in-app purchase, định giá app ai phí apple, giá credit trong app, hoa hồng app store 30 phần trăm, công thức giá gói credit, giá gói consumable ios, chi phí ai credit mỗi người dùng, giá khi dùng hết credit]
related: [build-video-editor-app-iphone-swiftui, revenuecat-virtual-currency-shared-credits, launch-mobile-app-with-payments-revenuecat, byok-openrouter-ai-agent-ios-app]
subclipBlurb: AI Video Editor của Subclip bán các gói credit theo ngày, định giá bằng đúng phương pháp này, và mỗi credit dùng được trên các app iPhone lẫn website.
rankizzBlurb: Rankizz theo dõi các bài hướng dẫn về giá và kiếm tiền như bài này đang xếp hạng ra sao và được AI search trích dẫn thế nào, có web app, REST API và MCP.
---

Sau bài này, bạn có thể định giá gói hoặc gói credit trong app AI sao cho mỗi lần bán vẫn có lãi, kể cả khi người mua dùng hết sạch credit. Bạn sẽ có một công thức, một quy tắc credit mỗi đô tính nhẩm được, và một ví dụ về gói bị lỗ khi dùng hết credit cùng cách sửa.

Bài dành cho indie developer bán lượt dùng AI trong app iPhone (gói consumable, gói credit hoặc "số ngày truy cập kèm N credit"). Bạn cần hai con số: một credit tốn bao nhiêu để phục vụ, và bạn thực sự giữ lại bao nhiêu phần trăm giá trên App Store.

**Mọi mức giá, số credit và chi phí trong bài này chỉ là ví dụ với số tròn, không phải giá thật của mình.** Phương pháp vẫn giống hệt khi bạn dùng số của riêng mình.

![Sơ đồ với số liệu minh họa: giá của một gói đi đâu nếu dùng hết credit. Gói Starter $6 với 250 credit chia thành 30% của Apple ($1,80), 10% phí ($0,60) và $5,00 chi phí AI, vượt qua đường giá $6, tức lỗ $1,40. Gói 7-Day đã sửa giá $5,99 với 90 credit chia thành Apple $1,80, phí $0,60, chi phí AI $1,80 và lãi $1,79. Lợi nhuận = 0,6 x giá - $0,02 x credit.](https://cdn.prosamik.com/blogs/price-in-app-credit-passes-apple-cut/pass-price-breakdown-20261201b.webp)

## Vì sao mình phải định giá lại

Mình đang thêm gói 15-Day cho AI Video Editor của Subclip và hỏi coding agent của mình nên bán giá bao nhiêu. Trước khi đề xuất giá, nó liệt kê mỗi gói hiện có và mỗi gói web đang cho những gì. Sau đó mình đưa nó con số duy nhất quan trọng: một credit AI tốn mình bao nhiêu để phục vụ. Trong bài này mình lấy ví dụ tròn là **$0,02 mỗi credit**.

Câu trả lời đầu tiên vẫn cho rằng Apple lấy 15% (mức của Small Business Program). Mình sửa lại: hãy tính như thể Apple lấy **30%**, rồi để dành thêm **10%** cho phí xử lý thanh toán và các khoản phí khác. Đây là đúng loại vấn đề mình gặp, minh họa bằng các gói ví dụ:

| Gói (trước, ví dụ) | Giá | Credit | Chi phí AI nếu dùng hết | Mình giữ (60%) | Lợi nhuận khi dùng hết |
|---|---|---|---|---|---|
| Day | $3 | 40 | $0,80 | $1,80 | $1,00 (33%) |
| Starter (7-Day) | $6 | 250 | $5,00 | $3,60 | **-$1,40 (lỗ)** |
| 30-Day | $12 | 250 | $5,00 | $7,20 | $2,20 (18%) |
| Lifetime | $50 | 1.200 | $24,00 | $30,00 | $6,00 (12%) |

Gói Starter lỗ với mọi người mua dùng hết 250 credit. Nó còn cho đúng 250 credit như gói 30-Day mà rẻ hơn $6, nên ưu đãi tốt nhất trong app lại là gói đang lỗ tiền.

## Trả lời nhanh

1. Tìm chi phí mỗi credit (chi phí model cho mỗi credit, lấy trung bình theo những thứ credit được dùng để mua). Ví dụ dùng $0,02.
2. Quyết định bạn giữ lại bao nhiêu: giá trừ hoa hồng Apple trừ khoản đệm phí. Mình dùng 60% (30% Apple, 10% phí).
3. Lợi nhuận khi dùng hết = `keep × price − cost_per_credit × credits`. Trong ví dụ: `0.6 × price − 0.02 × credits`.
4. Điểm hòa vốn là `keep ÷ cost_per_credit` credit mỗi đô. Với 0,6 và $0,02, đó là **30 credit mỗi đô**.
5. Với biên lợi nhuận mục tiêu `m`, hãy cho `(keep − m) ÷ cost_per_credit` credit mỗi đô. Với lãi 30%, đó là **15 credit mỗi đô**.
6. Định giá theo mức dùng hết, không phải mức dùng trung bình. Đa số người mua sẽ không dùng hết; đó là phần lời thêm của bạn, không phải kế hoạch.

## Mình đã chạy tính toán này trên gì

| Mục | Giá trị |
|---|---|
| App | AI Video Editor của Subclip (iPhone), gói bán qua RevenueCat |
| Loại gói | Consumable (7, 15, 30 ngày) và non-consumable (Lifetime), không phải subscription |
| Chi phí mỗi credit | $0,02 trong ví dụ này (hãy đo chi phí AI thật của bạn) |
| Phần Apple giả định | 30% |
| Khoản đệm phí | 10% |
| App thứ hai | Cùng hệ thống credit, giữ nguyên giá |
| Gói web | Bán trên website qua checkout riêng, không bị Apple lấy hoa hồng |

## Bước 1: Tính chi phí mỗi credit

Credit là đơn vị chi tiêu AI của bạn. Hãy ghi ra một credit tốn bao nhiêu phí model và render, lấy trung bình theo những việc mọi người dùng credit để làm. Nếu có tác vụ đắt hơn hẳn các tác vụ khác tính theo credit, hoặc tính nó nhiều credit hơn, hoặc lấy tác vụ đắt nhất làm con số của bạn.

Ví dụ dùng $0,02 mỗi credit. Mọi con số bên dưới đều phụ thuộc vào nó, nên nếu chưa chắc thì cứ làm tròn lên.

## Bước 2: Xác định bạn thực sự giữ lại bao nhiêu

Bạn không nhận được mức giá mà người mua nhìn thấy. Mình trừ ba thứ:

- **Hoa hồng Apple: 30%.** Small Business Program có thể giảm xuống 15%, nhưng còn tùy vào việc bạn đã đăng ký chưa và có nằm dưới ngưỡng doanh thu không. Mức giá chỉ chạy được khi Apple lấy 15% sẽ hỏng ngay ngày điều đó thay đổi, nên mình tính theo 30%.
- **Khoản đệm 10% cho xử lý thanh toán và các loại phí.** Ngoài ra, ở nhiều nước giá trên App Store đã gồm VAT hoặc thuế bán hàng, thường 15% đến 30% tùy nước, trung bình khoảng 20%, và nó bị trừ trước khi bạn được trả tiền. Luôn tính sẵn khoản này, nếu không bạn sẽ phát hiện ra ở lần nhận tiền đầu tiên.
- **Phần còn lại: 60%.** Tức là `keep = 0.6`.

Thuế tính riêng, không nằm trong khoản đệm 10%, nên hãy chừa thêm cho nó. Đó là một lý do để nhắm lãi khoảng 30% khi dùng hết thay vì chỉ hòa vốn: trong ví dụ bên dưới, các gói đã sửa vẫn lãi khoảng 20% khi dùng hết sau khi trừ khoảng 20% thuế khỏi giá.

## Bước 3: Dùng công thức lợi nhuận

```text
profit at full use = keep × price − cost_per_credit × credits
                   = 0.6 × price − 0.02 × credits
```

Hãy chạy nó cho mọi gói bạn bán. Gói Starter trong ví dụ: `0.6 × 6 − 0.02 × 250 = 3.60 − 5.00 = −1.40`. Cách sửa là tăng giá hoặc giảm số credit. Hy vọng người ta sẽ không dùng hết credit thì không phải cách sửa.

## Bước 4: Đổi thành credit mỗi đô

Công thức cho ra một quy tắc bạn kiểm tra được trong một cái nhìn. Đặt lợi nhuận bằng một tỷ lệ mục tiêu `m` của giá rồi giải ra số credit:

```text
credits = (keep − m) × price ÷ cost_per_credit

break-even (m = 0):    0.6 ÷ 0.02        = 30 credits per $
30% profit (m = 0.3):  (0.6 − 0.3) ÷ 0.02 = 15 credits per $
```

Các gói ví dụ cho khoảng 42 (Starter), 21 (30-Day) và 24 (Lifetime) credit mỗi đô. Trên 30 là lỗ khi dùng hết, còn quanh 25 thì gần như không lãi gì.

![Biểu đồ với số liệu minh họa: lợi nhuận mỗi gói khi người mua dùng nhiều credit hơn. Gói Starter bắt đầu với lãi $3,60, xuống dưới 0 ở mức 180 credit và kết thúc ở -$1,40 tại 250 credit. Gói 30-Day cũ giảm từ $7,20 xuống $2,20. Gói 7-Day đã sửa giảm từ $3,59 xuống $1,79 ở 90 credit và không bao giờ âm. Khung quy tắc nhanh: giữ 60% giá; ở $0,02 mỗi credit, 30 credit mỗi đô là hòa vốn và 15 credit mỗi đô là khoảng 30% lãi khi dùng hết.](https://cdn.prosamik.com/blogs/price-in-app-credit-passes-apple-cut/profit-vs-credits-used-20261201b.webp)

## Bước 5: Lập bảng giá mới

Ở mức khoảng 15 credit mỗi đô, các gói ví dụ trở thành:

| Gói (sau, ví dụ) | Giá | Credit | Chi phí AI nếu dùng hết | Mình giữ (60%) | Lợi nhuận khi dùng hết |
|---|---|---|---|---|---|
| 7-Day | $5,99 | 90 | $1,80 | $3,59 | $1,79 (30%) |
| 15-Day | $11,99 | 180 | $3,60 | $7,19 | $3,59 (30%) |
| 30-Day | $17,99 | 270 | $5,40 | $10,79 | $5,39 (30%) |
| Lifetime | $84,99 | 1.200 | $24,00 | $50,99 | $26,99 (32%) |

Vài lựa chọn đằng sau bảng này:

- **Credit tăng theo thời hạn.** Gói dài hơn cho nhiều credit hơn, nên gói 30-Day không còn là cùng một món hời với gói 7-Day.
- **Gói Day đã bị bỏ.** Nó có lãi, nhưng chọn giữa bốn gói dễ hơn giữa năm gói. Nó chưa từng được gửi duyệt, nên mình xóa được hẳn trong App Store Connect thay vì chỉ gỡ khỏi danh sách bán.
- **Lifetime có ít credit mỗi đô hơn (14,1).** Credit của nó không hết hạn và quyền truy cập không bao giờ kết thúc, nên chi phí dài hạn cao hơn các gói có thời hạn.
- **Giá kết thúc bằng .99.** Chúng khớp gọn với các mức giá của App Store.

Trước khi chốt, hãy chạy vài tổ hợp qua công thức (trong ví dụ, $11,99 với 250 credit ra 18%, $17,99 với 400 credit ra 16%). Nên viết script cho việc này, vì một bảng mười phương án dễ đánh giá hơn là đoán từng giá một.

## Bước 6: So với giá trên web

Trên web không có hoa hồng Apple, nên cùng số credit có thể rẻ hơn với người mua. Các gói web ví dụ, chưa tính phí của bên xử lý thanh toán:

| Gói web (ví dụ) | Giá | Credit | Credit mỗi $ | Chi phí AI nếu dùng hết | Biên lợi nhuận |
|---|---|---|---|---|---|
| Creator | $20 / tháng | 500 | 25 | $10,00 | 50% |
| Pro | $40 / tháng | 900 | 22,5 | $18,00 | 55% |
| Business | $80 / tháng | 2.200 | 27,5 | $44,00 | 45% |
| Gói credit | $20 | 800 | 40 | $16,00 | **20% (mỏng)** |

Từ một bảng như thế có hai bài học. Gói trong app nên cho ít credit mỗi đô hơn web, vì 40% giá không bao giờ về tới bạn. Và một gói credit trông hào phóng có thể hóa ra mỏng kể cả khi không có phần của Apple, nên hãy chạy công thức cho cả giá web.

## Bước 7: Quyết định xử lý app cũ thế nào

Cùng số credit đó được bán trong app thứ hai của mình, và một gói ở đó cũng bị lỗ kiểu tương tự khi dùng hết. Mình chọn tạm giữ nguyên giá của nó; các gói đã được duyệt và đang bán, và việc đổi giá là một quyết định riêng, không liên quan đến việc ra mắt app mới.

Vì số credit được đặt theo từng sản phẩm (xem [hướng dẫn virtual currency của RevenueCat](/blogs/revenuecat-virtual-currency-shared-credits)), app mới có thể có số credit riêng mà không đụng tới app cũ. Nếu bạn làm như vậy, hãy ghi lại app nào vẫn đang dùng số cũ để khỏi quên.

## Bước 8: Ghi quy tắc ra

Mình lưu quy tắc, cả hai bảng giá và một checklist ai làm gì trong file `LAUNCH_PLAN.md` ở repo của app, còn agent thì lưu quy tắc vào memory của nó để từ đó dùng 30% cộng 10%. Lần sau khi ai đó (hoặc cái gì đó) đề xuất giá, nó sẽ được kiểm tra bằng cùng công thức. Với số liệu ví dụ:

```text
Pricing rule (in-app):
- 1 credit costs us about $0.02
- Apple takes 30%, set aside 10% for fees: we keep 60%
- VAT or sales tax (about 20% on average) comes off on top: keep margin for it
- profit at full use = 0.6 × price − 0.02 × credits
- target: about 15 credits per dollar (~30% profit at full use)
```

## Những gì sai lúc đầu

| Triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| Gói Starter trông gần hòa vốn (biên 2%) | Phép tính đầu tiên giả định Apple giữ 15% | Tính theo 30% cộng khoản đệm 10%; cùng gói đó hóa ra lỗ $1,40 |
| Gói Starter và 30-Day đều cho 250 credit | Credit được đặt theo loại gói, không theo số ngày | Tăng credit theo thời hạn (90, 180, 270) |
| Gợi ý đầu tiên cho gói 15-Day có quá nhiều credit so với giá | Agent chưa biết chi phí mỗi credit | Đưa chi phí mỗi credit trước khi hỏi giá |
| Gói web 800 credit chỉ lãi 20% | Ở 40 credit mỗi đô thì còn rất ít dư địa, kể cả không có phần Apple | Đánh dấu là mỏng trong kế hoạch; chạy công thức cho mọi sản phẩm, không chỉ sản phẩm mới |

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| Doanh thu trông ổn nhưng chi phí AI tăng nhanh hơn | Người dùng nhiều dùng hết credit, người dùng ít mua thưa hơn | Định giá theo mức dùng hết; xem lợi nhuận trên mỗi người mua, không phải mỗi lần bán |
| Tiền nhận thấp hơn 70% doanh số | VAT hoặc thuế bán hàng (thường 15% đến 30%) bị trừ trước khi Apple trả bạn | Tính thuế riêng, tách khỏi khoản đệm 10%, và giữ biên lợi nhuận cao hơn mức hòa vốn |
| Một gói rẻ hơn gói web tính theo credit | Giá iOS bị copy từ web | Cho ít credit mỗi đô hơn trong app |
| Đổi giá nhưng app không hiện | Thay đổi giá và cache của App Store cần thời gian | Kiểm tra giá trong App Store Connect và trong danh sách sản phẩm của paywall |

## Bảo mật

- **Đừng đặt con số chi phí trong app.** Số credit và giá thuộc về server và App Store Connect; app chỉ hiển thị những gì server trả về.
- **Giữ credit trên server.** Số dư và chi phí mỗi tác vụ nên do server quyết định, để app bị sửa đổi không thể tự cấp credit cho mình.
- **Review thay đổi giá như review code.** Một con số sai trong cấu hình sản phẩm là một khoản lỗ thật ở mỗi lần bán cho đến khi có người phát hiện.

## Nếu bạn dùng AI agent cho việc này

- **Đưa cho nó chi phí mỗi credit và mức hoa hồng ngay từ đầu.** Đề xuất đầu tiên của agent mình sai chỉ vì nó không có hai con số đó.
- **Hãy yêu cầu bảng, không phải một mức giá.** Một script in ra lợi nhuận và biên lợi nhuận cho mười phương án giúp bạn chọn khi thấy rõ các đánh đổi.
- **Tự duyệt giá.** Để agent đề xuất, rồi chỉ áp dụng thay đổi trong App Store Connect hoặc RevenueCat sau khi bạn đồng ý. Agent của mình đã hỏi trước khi đổi bất cứ thứ gì.
- **Đừng bao giờ dán API key của store vào chat.** Hãy đưa cho agent các key có phạm vi hạn chế qua phần cấu hình của nó.

```text
Price my in-app credit passes. One AI credit costs me $<cost>. Assume Apple takes 30% and set aside 10% for fees, so I keep 60%. VAT or sales tax comes off on top, so leave margin for it.
1. List every product I sell (in-app and web) with price and credits, from <where they are defined>.
2. For each, print: AI cost if all credits are used, what I keep, profit at full use and margin.
3. Flag any product under <target>% margin at full use.
4. Propose new prices and credits at about <target>% margin, priced at .99 points, credits scaling with duration.
Don't change any product or price. Report a table and wait for my OK.
```

## Câu hỏi thường gặp

### Apple lấy bao nhiêu từ các giao dịch in-app?

Hoa hồng tiêu chuẩn của Apple là 30%. Developer trong Small Business Program trả 15%, nhưng còn tùy vào việc đăng ký và doanh thu. Khi định giá, hãy giả định 30% trừ khi bạn chắc chắn mức thấp hơn sẽ được giữ.

### Nên định giá credit AI theo mức dùng trung bình hay dùng hết?

Theo mức dùng hết. Hãy định giá để mỗi gói vẫn có lãi nếu toàn bộ credit được dùng. Mức dùng trung bình thấp hơn, nên lợi nhuận thực tế sẽ cao hơn, và người dùng nhiều không bao giờ kéo bạn xuống âm.

### Một gói trong app nên cho bao nhiêu credit mỗi đô?

Tính bằng `(keep − margin) ÷ cost per credit`. Trong ví dụ của bài này (giữ 60%, $0,02 mỗi credit), 30 credit mỗi đô là hòa vốn và khoảng 15 credit mỗi đô cho lãi khoảng 30% khi dùng hết.

### Giá trong app có nên cao hơn giá web không?

Có, tính theo mỗi credit. Bán trong app mất 30% cho Apple cộng phí, nên cùng một mức giá mua được ít credit hơn trong app so với trên web. Trong ví dụ, các gói web cho khoảng 25 credit mỗi đô còn các gói trong app khoảng 15.

### Có nên đổi giá ở app cũ cùng lúc không?

Không nhất thiết. Nếu số credit được đặt theo từng sản phẩm, app mới có thể có giá mới trong khi app cũ giữ giá riêng. Hãy coi app cũ là một quyết định riêng và ghi lại cái gì vẫn đang dùng số cũ.

### Khoản đệm phí 10% có cần thiết không?

Đó là lựa chọn của mình, không phải quy định của Apple. Hoàn tiền và xử lý thanh toán bị trừ trước khi bạn nhận tiền, và khoản đệm giúp giá không phụ thuộc vào kịch bản tốt nhất. VAT hoặc thuế bán hàng (trung bình khoảng 20%) tính riêng, nên bạn cũng cần chừa cho nó.

## Bước tiếp theo

Để xem các gói này trở thành một số dư credit dùng chung cho hai app và web như thế nào, đọc [Cách dùng chung một số dư credit cho hai app iOS và web với RevenueCat virtual currency](/blogs/revenuecat-virtual-currency-shared-credits). Về app mà các gói này thuộc về, xem [Cách làm app video editor cho iPhone](/blogs/build-video-editor-app-iphone-swiftui), còn khi người dùng tự mang key AI của họ thay vì mua credit thì có [hướng dẫn BYOK với OpenRouter](/blogs/byok-openrouter-ai-agent-ios-app). Các gói này được bán trong AI Video Editor của [Subclip](subclip:inline-pricing-passes).

Để biết một bài như thế này có xếp hạng và được trích dẫn trong câu trả lời của AI hay không, [Rankizz](rankizz:inline-guide-tracking) theo dõi từ khóa và trích dẫn trên AI search.
