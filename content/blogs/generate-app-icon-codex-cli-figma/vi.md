---
title: Tạo nhiều phương án icon app bằng Codex CLI và chọn trong Figma
seoTitle: Tạo icon app bằng Codex CLI và chọn trong Figma
description: Tạo icon app iOS bằng codex exec và công cụ tạo ảnh có sẵn, chỉnh sửa theo từng vòng, so sánh trong Figma rồi cài bản thắng vào Xcode.
category: AI agent
publishedAt: 2026-12-01T02:11:06+05:30
updatedAt: 2026-12-01T02:11:06+05:30
order: 111
readTime: 14 min
primaryKeyword: tạo icon app bằng ai
keywords: [tạo icon app bằng ai, codex cli tạo ảnh, codex exec image, ý tưởng icon app ai, icon app ios 1024, prompt tạo icon app, codex exec -i image, so sánh icon app trong figma, appiconset một kích thước, kích thước icon trên màn hình chính]
related: [design-app-mockups-figma-ai-agent-mcp, codex-mcp-server-setup, figma-mcp-server-linux-vps-headless, how-to-create-app-store-screenshots-figma]
subclipBlurb: AI Video Editor của Subclip trên iPhone đang dùng icon chú chim cánh cụt ngồi trong bài này, chọn ra từ nhiều vòng phương án do Codex tạo và được xem lại trong Figma.
rankizzBlurb: Rankizz theo dõi xem các bài hướng dẫn về app và công cụ AI của bạn có lên top Google và được AI search trích dẫn không, có web app, REST API và MCP server.
---

Codex CLI có thể tạo các phương án icon app từ một bản brief viết sẵn và một ảnh tham chiếu, còn agent sẽ xếp tất cả phương án vào Figma để bạn so sánh. Đọc xong bài này, bạn sẽ có một quy trình lặp lại được: brief, tạo bằng `codex exec`, xem trong Figma, chỉnh phương án yêu thích, kiểm tra ở kích thước màn hình chính, cài vào Xcode.

Mình đã dùng đúng quy trình này cho AI Video Editor của Subclip. Trong một buổi chiều, nó cho ra nhiều vòng phương án đánh chữ từ A đến T: các dấu play trừu tượng, linh vật chim cánh cụt với nhiều tư thế, các biến thể logo "Sub" và cuối cùng là chú chim cánh cụt ngồi sau một timeline video cong, chính là icon app đang dùng. Claude Code điều khiển Codex và Figma, còn mình chọn và sửa.

![Mục "App icon options" trong Figma: các hàng icon ứng viên, từ dấu play trừu tượng và những chú chim cánh cụt đeo headset ban đầu, đến chim cánh cụt cầm nút play hoặc tam giác "AI", sáu biến thể logo "Sub", chim cánh cụt toàn thân cầm logo Sub, chim cánh cụt cùng trình chỉnh sửa trên điện thoại, và các chú chim ngồi T1 đến T3 với timeline cong, cộng thêm T3W nền trắng và ba dấu 3D layer bo tròn.](https://cdn.prosamik.com/blogs/generate-app-icon-codex-cli-figma/app-icon-options-figma-section-20261201.webp)

## Vì sao nên tạo nhiều phương án thay vì một icon

- **Bạn không thể mô tả một icon mình chưa thấy.** Mấy bản brief đầu của mình khá hợp lý mà kết quả vẫn sai. Phải nhìn mười phương án cùng lúc mình mới biết mình muốn gì ("cái thứ 4, nhưng dùng nút play đơn giản").
- **Chỉnh sửa rất rẻ.** Codex sửa được ảnh đính kèm, nên "cùng chú chim cánh cụt đó, nền trắng" chỉ là chạy thêm một lần, không phải thiết kế lại.
- **Figma giữ lại lịch sử.** Mỗi vòng đều nằm trên board, nên mình quay lại được phương án từ ba vòng trước (K thành K2, K3 rồi đến series T).
- **Không có gì lên app mà chưa được xem.** Quy tắc mình đặt cho agent: luôn cho xem các phương án trong Figma trước khi cài bất kỳ cái nào.

## Trả lời nhanh

1. Viết brief vào một file (`BRIEF.md`): vẽ gì, tên file chính xác, 1024 x 1024, ảnh vuông tràn viền, không trong suốt, và danh sách những thứ không được có.
2. Chạy `codex exec --skip-git-repo-check -s workspace-write "Read BRIEF.md and do exactly what it says." -i reference.png < /dev/null`. Prompt đặt trước `-i`, stdin đóng lại.
3. Kiểm tra từng file PNG bằng `sips` (rộng 1024, `hasAlpha: no`) và nhìn tận mắt.
4. Xếp mọi phương án vào một section Figma dưới dạng frame ảnh 450 x 450 có chú thích, dùng `set_image_fill` với đường dẫn cục bộ.
5. Chọn một cái, chỉnh nó ở một lượt Codex khác với phương án yêu thích đính kèm, rồi kiểm tra ở 60 đến 180 px.
6. Copy bản thắng vào `AppIcon.appiconset/AppIcon-1024.png` và build lại.

## Mình đã làm việc này trên gì

| Mục | Giá trị |
|---|---|
| Tạo ảnh | Codex CLI 0.172 (`codex exec`), công cụ tạo ảnh có sẵn (công cụ có sẵn này không cần `OPENAI_API_KEY`) |
| Người điều khiển | Claude Code, chạy Codex ở nền và đặt kết quả vào Figma |
| Figma | Talk to Figma MCP và plugin, một section "App icon options" |
| App | App iPhone viết bằng SwiftUI, asset catalog chỉ có một icon 1024 x 1024 |
| Thương hiệu | Xanh cyan `#26C9D6`, xanh navy `#153592`, trắng, và linh vật chim cánh cụt từ trang 404 của website |

## Bước 1: Viết brief thành một file

Prompt dài trên dòng lệnh rất dễ hỏng vì dấu nháy và bị cắt trong log. Nên mình viết brief của mỗi vòng vào một file trong thư mục kết quả rồi bảo Codex làm theo file đó. Brief vòng chim cánh cụt đầu tiên trông như sau (rút gọn):

```text
Design 4 iOS app icon options for "AI Video Editor by Subclip" using the SAME mascot
and art style as the attached penguin-404.png: cute soft-3D cartoon penguin, navy back,
white face and belly, orange beak and feet. Must NOT look like Linux Tux.
Use your built-in image_gen tool. Save each as an exact 1024x1024 PNG, full-bleed
square (no rounded corners, no transparency), in this directory.
STRICT: NO headset, NO stars, NO sparkles, NO text. Show "AI" through the ideas below.
Bold simple composition readable at 60px, penguin large and centered.
1. icon-k-penguin-phone-timeline.png: penguin holding a phone showing a tiny timeline.
2. icon-l-penguin-ai-glasses.png: penguin with round glasses whose lenses glow cyan.
3. icon-m-penguin-talk-bubble.png: penguin with a speech bubble holding a play triangle.
4. icon-n-penguin-neural-play.png: penguin next to a play triangle made of nodes.
Do not stop until all 4 PNG files exist. Then list them.
```

Những điều giúp brief hoạt động tốt:

- **Tên file chính xác**, để agent chờ được file và đặt chúng đúng chỗ mà không phải đoán.
- **"Full-bleed square, no rounded corners, no transparency."** iOS tự bo góc, và icon App Store không được có kênh alpha.
- **Danh sách "STRICT" những thứ bị cấm.** Mỗi mục trong đó là một lần mình sửa ở vòng trước.
- **"Readable at 60px".** Câu này đẩy model về các hình lớn và đơn giản.
- **"Do not stop until the files exist".** Thiếu câu này, có lần Codex dừng ngay sau khi mô tả xong kế hoạch.

## Bước 2: Chạy codex exec và tránh hai cái bẫy

Đây là lệnh chạy được, chạy từ thư mục có brief và ảnh tham chiếu:

```bash
codex exec --skip-git-repo-check -s workspace-write -C "$PWD" \
  "Read BRIEF.md in the current directory and do exactly what it says. penguin-404.png is attached." \
  -i penguin-404.png < /dev/null > codex.log 2>&1
```

Trên đường đi mình dính hai cái bẫy:

| Triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| Codex thoát ngay với `Reading prompt from stdin...` và `No prompt provided via stdin.` | `-i` nhận một danh sách file (`-i, --image <FILE>...`). Với `-i ref.png "prompt"`, prompt bị đọc như ảnh thứ hai nên Codex không còn prompt | Đặt prompt trước `-i` |
| Lượt chạy treo mãi sau `Reading additional input from stdin...`, không có ảnh nào xuất hiện | Chạy ở nền, `codex exec` chờ thêm input từ stdin | Đóng stdin bằng `< /dev/null` |

Sau đó hãy chờ file xuất hiện thay vì đoán thời gian:

```bash
until [ $(ls icon-*.png 2>/dev/null | wc -l) -ge 4 ] || ! pgrep -f "codex exec" >/dev/null; do sleep 8; done
for f in icon-*.png; do sips -g pixelWidth -g hasAlpha "$f" | tail -2; done
```

Mỗi file phải hiện `pixelWidth: 1024` và `hasAlpha: no`. Nếu ảnh có kênh alpha, hãy yêu cầu tạo lại với "no transparency", hoặc làm phẳng nó lên màu nền.

Log cũng có lỗi MCP lúc Codex khởi động (các server trong config Codex của mình cần đăng nhập). Chúng không ảnh hưởng việc tạo ảnh, nhưng config Codex gọn nhẹ thì log dễ đọc hơn.

## Bước 3: Sửa phương án yêu thích thay vì làm lại từ đầu

Khi mình chọn được một phương án, brief tiếp theo đính kèm ảnh đó và chỉ đổi một thứ. Nhờ vậy nhân vật và phong cách giữ ổn định qua các vòng:

```text
Edit the attached icon-n-penguin-neural-play.png with your built-in image_gen tool and
save the result as icon-n2-penguin-play.png (exact 1024x1024 PNG, full-bleed square,
no rounded corners, no transparency).
Keep EVERYTHING the same (same penguin, pose, lighting, cyan background, composition,
size and position) except the object the penguin is holding: replace the neural-network
triangle with a simple, solid, rounded PLAY BUTTON triangle. No nodes, no lines, no stars.
```

"Keep everything the same except" là cụm quan trọng nhất. Các vòng của mình theo thứ tự, kèm nhận xét của mình:

| Vòng | Thử gì | Nhận xét của mình |
|---|---|---|
| A đến D | Dấu play trừu tượng và linh vật đầu tiên | D được cài một thời gian |
| I | Chim cánh cụt đeo headset | "Don't use headset" |
| K đến N | Chim cánh cụt cầm điện thoại, đeo kính, có bong bóng thoại, nút play kiểu neural | "I like the 4th, but use a simple play button" |
| N2 đến N6 | Nút play đơn giản, "AI" bên trong, căn giữa, nền trắng và nền gradient | "Penguin to the center, looking at the camera"; "use white background" |
| S1 đến S6 | Logo "Sub" không có chim cánh cụt | "Show other options than the penguin" |
| P1 đến P3 | Chim cánh cụt toàn thân cầm logo Sub | Giữ lại làm phương án |
| K2, K3 | Quay lại K, với trình chỉnh sửa thật trên màn hình điện thoại | "Use this image but with our editor interface" |
| T1 đến T3 | Chim cánh cụt ngồi sau timeline cong, lấy từ một thumbnail mình thích | Cài T3 |
| T3W | T3 trên nền trắng | Giữ lại làm phương án |

Từ đây có hai quy tắc. Đừng bao giờ dùng ngôi sao hay tia lấp lánh để nói "AI" (nhìn y như mọi app AI khác). Và luôn cho xem ảnh trước khi nó vào app.

## Bước 4: Xếp từng vòng vào Figma

Một lưới phương án hơn hẳn một thư mục đầy file. Mình cho Claude Code đặt mỗi vòng vào một section Figma qua Talk to Figma MCP, mỗi vòng một hàng:

- Frame 450 x 450, cách nhau 600 px, các hàng cách nhau 700 px.
- Mỗi frame được lấp bằng `set_image_fill` với `imagePath` cục bộ, không cần base64.
- Chú thích dưới mỗi frame ("T3 Timeline, close crop") và tiêu đề cho mỗi hàng ("Full penguin holding Sub logo"), font Inter 28.
- Bo góc cho các dấu trừu tượng để xem trước mặt nạ iOS, ảnh chim cánh cụt thì không bo.
- Sau mỗi hàng, xuất section ở tỉ lệ 0.25 và xem lại.

Có một quy tắc quan trọng hơn cả bố cục: **agent không bao giờ được di chuyển section**. Mình tự đặt nó bằng tay, nên các hàng mới nằm dưới hàng cuối và section chỉ cao thêm. Mình rút ra điều này sau lần agent dời section đi chỗ khác. Cách agent làm việc trong Figma nói chung nằm ở bài [thiết kế mockup app trong Figma với AI agent](/blogs/design-app-mockups-figma-ai-agent-mcp).

## Bước 5: Kiểm tra icon ở kích thước màn hình chính

Ảnh 1024 px che giấu những lỗi chỉ lộ ra ở 60 px. Mình không kiểm tra điều này trong buổi làm việc; phần so sánh dưới đây mình làm lúc viết bài, bằng ImageMagick và mặt nạ bo góc kiểu iOS:

```bash
mk() { magick "$1" -alpha set -resize ${2}x${2} \( -size ${2}x${2} xc:none -fill white \
  -draw "roundrectangle 0,0,$(($2-1)),$(($2-1)),$(($2*225/1000)),$(($2*225/1000))" \) \
  -compose DstIn -composite "$3"; }
for s in 180 120 60; do mk sit-c.png $s t3-$s.png; done
```

![Các ứng viên cuối ở 180, 120 và 60 pixel trên nền sáng và nền tối: K3 (chim cánh cụt cầm điện thoại), T1, T2, T3 (đã cài) và T3W. Ở 60 pixel, khuôn mặt chim cánh cụt và các thanh timeline nhiều màu của T1 và T3 vẫn đọc được, còn màn hình điện thoại trong K3 biến thành nhiễu.](https://cdn.prosamik.com/blogs/generate-app-icon-codex-cli-figma/icon-size-check-light-dark-20261201.webp)

Ảnh cho thấy: các thiết kế T giữ được khuôn mặt dễ đọc và các thanh màu ở 60 px, trong khi màn hình điện thoại ở K3 thành một vệt mờ. T3 cắt sát hơn nên khuôn mặt to nhất, vì vậy nó dễ đọc nhất. Nền trắng của T3W biến mất trên màn hình chính sáng màu. Hãy kiểm tra trước khi chọn, đừng đợi đến sau.

## Bước 6: Cài bản thắng

Các bản Xcode gần đây nhận một icon duy nhất 1024 x 1024 và tự tạo các kích thước nhỏ hơn. `Contents.json` của mình chỉ có một mục:

```json
{"images":[{"filename":"AppIcon-1024.png","idiom":"universal","platform":"ios","size":"1024x1024"}],
 "info":{"author":"xcode","version":1}}
```

Cài đặt chỉ là copy file, kèm bản sao lưu của icon cũ:

```bash
cd Sources/Assets.xcassets/AppIcon.appiconset
cp AppIcon-1024.png ../../../mockups/icons/previous-installed-icon.png
cp ../../../mockups/icons/v7/sit-c.png AppIcon-1024.png
sips -g hasAlpha -g pixelWidth AppIcon-1024.png   # hasAlpha: no, pixelWidth: 1024
```

Mình cũng đặt một bản 256 px vào một image set riêng (`sips -Z 256`) cho logo ở header trong app, để linh vật trong app khớp với icon ngoài màn hình chính. Build lại và cài, icon mới sẽ hiện trên thiết bị. Nếu chưa hiện, hãy xóa app khỏi điện thoại một lần, vì màn hình chính có cache icon.

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| `No prompt provided via stdin.` | Prompt đặt sau `-i` nên bị đọc như ảnh | Prompt trước, rồi mới `-i file.png` |
| Lượt chạy treo ở `Reading additional input from stdin...` | stdin bị để mở | Thêm `< /dev/null` |
| Ra ít file hơn yêu cầu | Lượt chạy dừng sau một hai ảnh | Thêm "Do not stop until all N files exist" và chờ theo số file |
| `hasAlpha: yes` | Nền trong suốt | Yêu cầu "no transparency", hoặc làm phẳng lên màu nền |
| Ngôi sao hay tia lấp lánh cứ xuất hiện | Đó là cách mặc định của model để nói "AI" | Ghi chúng vào mục STRICT trong mọi brief |
| Nhân vật thay đổi giữa các vòng | Prompt mới không có ảnh tham chiếu | Đính kèm phương án yêu thích bằng `-i` và ghi "keep everything the same except" |
| Điện thoại vẫn hiện icon cũ | Cache icon của màn hình chính | Xóa app rồi cài lại |

## Bảo mật

- **Đừng đính kèm ảnh riêng tư cho model đám mây.** Ảnh tham chiếu được gửi tới dịch vụ tạo ảnh. Hãy dùng tài sản thương hiệu của chính bạn, đừng dùng ảnh người thật.
- **Bỏ logo của công ty khác ra.** Ý tưởng timeline của mình đến từ một thumbnail có logo các hãng editor. Brief chỉ yêu cầu lấy bố cục. Cả App Review lẫn luật nhãn hiệu đều để ý chuyện này.
- **Chạy Codex trong sandbox hẹp.** `-s workspace-write` cùng `-C` trỏ vào thư mục icon giúp nó không ghi ra chỗ khác. Đừng dùng các flag bỏ qua bảo vệ cho việc tạo ảnh.
- **Giữ lại icon trước đó.** Sao lưu trước mỗi lần cài để bạn quay lại được chỉ bằng một lệnh copy.

## Nếu bạn dùng AI agent cho việc này

- Bảo nó viết brief vào file và cho bạn xem file đó trước khi chạy Codex.
- Bắt nó đặt mọi phương án vào Figma và chờ bạn chọn. Cài một icon bạn chưa thấy chỉ phí một lượt build.
- Mỗi vòng, đưa cho nó danh sách cấm từ các nhận xét trước của bạn.
- Nói với nó rằng vị trí section Figma là của bạn, nó chỉ thêm hàng và để section cao thêm.
- Yêu cầu nó kiểm tra kích thước, alpha và bản xem trước 60 px trước khi báo cáo.

## Thử với một agent

```text
In the folder icons/test, write BRIEF.md asking for 2 iOS app icon options for my app
(1024x1024 PNG, full-bleed square, no transparency, no text, no stars or sparkles,
readable at 60px), saved as test-a.png and test-b.png. Show me the brief. Then run
codex exec with the prompt before any -i flag and with < /dev/null, wait until both
files exist, and report each file's pixelWidth and hasAlpha from sips. Don't install
anything. Report each step as OK or the exact error.
```

## Câu hỏi thường gặp

### Codex CLI có tạo được ảnh không?

Có. `codex exec` dùng được công cụ tạo ảnh có sẵn của Codex. Trong setup của mình, nó không cần API key riêng, và nó cũng sửa được ảnh bạn đính kèm bằng `-i`.

### Vì sao codex exec báo "No prompt provided via stdin"?

Prompt đứng sau `-i`. Flag này nhận một danh sách file, nên prompt bị đọc như một ảnh nữa. Hãy đặt prompt lên trước.

### Vì sao codex exec bị treo trong script?

Nó đang chờ input từ stdin. Thêm `< /dev/null` vào lệnh khi bạn chạy ở nền hoặc từ một agent khác.

### Icon app iOS do AI tạo nên có kích thước bao nhiêu?

1024 x 1024 pixel, hình vuông, không bo góc và không trong suốt. iOS tự áp mặt nạ bo góc, và Xcode hiện tại tạo các kích thước nhỏ hơn từ một ảnh duy nhất đó.

### Làm sao để xem các phương án icon app cùng team?

Đặt mọi phương án vào một section Figma có chú thích, mỗi vòng một hàng. Mọi người so sánh cạnh nhau và để lại comment được, lịch sử các vòng vẫn nhìn thấy.

### Làm sao để icon AI dễ đọc trên màn hình chính?

Yêu cầu hình lớn, đơn giản, "readable at 60px", rồi xem thử thật ở 60 đến 180 px với mặt nạ bo góc trên nền sáng và nền tối trước khi chọn.

## Bước tiếp theo

Phần thiết kế còn lại trong cùng file, bạn đọc bài [thiết kế mockup app trong Figma với AI agent](/blogs/design-app-mockups-figma-ai-agent-mcp). Muốn dùng Codex với các công cụ khác, xem [thêm MCP server vào Codex CLI](/blogs/codex-mcp-server-setup), còn ảnh cho store thì có [tạo ảnh chụp màn hình App Store trong Figma](/blogs/how-to-create-app-store-screenshots-figma). Chú chim cánh cụt đang sống trong AI Video Editor cho iPhone của [Subclip](subclip:inline-app-icon).
