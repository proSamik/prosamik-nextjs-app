---
title: Cách mình làm screenshot App Store, header và video search results bằng Claude Code
seoTitle: Screenshot, header và video App Store bằng Claude Code
description: Claude Code làm 12 screenshot App Store, một header trang sản phẩm và một video search results bằng Figma và HyperFrames, rồi upload qua UI hoặc API.
category: Apple App Store
publishedAt: 2026-12-13T23:30:00+05:30
updatedAt: 2026-12-13T23:30:00+05:30
order: 177
readTime: 22 min
primaryKeyword: app store screenshot generator
keywords: [app store screenshot generator, app store header image, app store search results video, app store screenshots claude code, figma mcp app store screenshots, app store connect api screenshots, ai app store screenshots, app store product page header, app store screenshot sizes 2026, tạo screenshot app store, kích thước screenshot app store 2026, làm screenshot app store bằng ai, ảnh header app store, video kết quả tìm kiếm app store]
related: [app-store-connect-api-screenshots-header-search-assets, how-to-create-app-store-screenshots-figma, design-app-mockups-figma-ai-agent-mcp, ai-agent-test-app-real-iphone-android]
subclipBlurb: Subclip là AI video editor có app macOS và MCP tool, nên agent có thể tạo những bàn tay AI, chân dung và video avatar biết nói mà screenshot và preview App Store cần.
rankizzBlurb: Rankizz theo dõi thứ hạng keyword trên App Store và cách các bài hướng dẫn về app của bạn xếp hạng, được AI search trích dẫn, rất hợp để kiểm tra sau khi trang app mới lên sóng.
---

Mình giao cho Claude Code đúng một việc: làm toàn bộ trang App Store cho version 2.0 của app iOS Viral Captions của [Subclip](subclip:inline-viral-captions). Tức là 6 screenshot iPhone, 6 screenshot iPad, ảnh header trang sản phẩm mới và một video search results dài 5 giây, tất cả upload lên bản nháp 2.0. Nó làm hết trong một phiên terminal, điều khiển Figma qua một MCP server, dùng màn hình thật từ app, ảnh AI và một avatar biết nói, ImageMagick, HyperFrames và App Store Connect API.

Bài này là toàn bộ lần chạy đó, theo đúng thứ tự, kể cả những chỗ bị hỏng. Bài dành cho các indie dev muốn một "app store screenshot generator" dùng chính app thật của mình thay vì template, và sẵn lòng để agent làm phần click chuột. Bạn cần một máy Mac, Figma, Claude Code (hoặc một agent khác hỗ trợ MCP) và một tài khoản App Store Connect.

![Sáu screenshot iPhone App Store cuối cùng của Viral Captions 2.0 đặt cạnh nhau trên nền gradient từ trắng sang tím nhạt. 1: logo Subclip, "Add viral captions in one tap" với "in one tap" viết tay màu xanh navy, và một bàn tay cầm iPhone đang hiện một người đàn ông với caption "Dynamic Captions". 2: "12 caption styles that keep them watching" với lưới Styles và thẻ Spotlight bật ra. 3: "Every word perfectly timed" với trình sửa, một người phụ nữ mặc áo len màu mù tạt và timeline caption bật ra. 4: "Captions in 99 languages" với các chip ngôn ngữ bật ra. 5: "Export in 1080p ready for every feed" với thẻ cài đặt export (Size 1080x1920, Frame rate 30 fps, Format MP4, Save to Photos) bật ra. 6: "Make it yours fonts and colors" với các hàng màu bật ra.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/iphone-screenshots-set-20261213.webp)

![Sơ đồ: pipeline gồm tám bước. 1 Tham khảo, các bảng của đối thủ, cho ra phong cách cho 2 Thiết kế trong Figma qua Talk to Figma MCP, cho ra các layer cho 3 Màn hình thật từ app, lấp vào layer Screen cho 4 Làm sạch, 9:41 và không có giá. Các vùng crop bật ra dẫn tới 5 Avatar AI và bàn tay, slide bìa từ đó dẫn tới 6 Ảnh header 3840x1646, cùng thương hiệu dẫn tới 7 Video search 1920x1280, 5 s, và các file PNG, MP4 dẫn tới 8 Upload, qua UI hoặc API.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/pipeline-overview-20261213.webp)

## Trả lời nhanh

1. Gom 5 đến 10 bộ screenshot của đối thủ vào một file Figma và chọn một phong cách để làm theo.
2. Kết nối Claude Code với Figma bằng MCP server Talk to Figma và cho nó dựng từng slide thành các layer riêng: nền, màn hình, khung thiết bị, thẻ bật ra, tiêu đề.
3. Lấy màn hình thật từ app trên thiết bị thật. Mình khuyên dùng MCP server của [Mirror Howl](/projects/mirror-howl) cho việc này: agent tự mở app, điều hướng và chụp màn hình. Các launch argument chỉ dùng khi debug để mở thẳng một màn hình sẽ làm mọi thứ nhanh hơn.
4. Làm sạch mọi ảnh chụp: thanh trạng thái 9:41, và không có giá, gói hay credit.
5. Tạo người và bàn tay bằng AI trên nền xanh lá thuần, rồi tách màu xanh đi để màn hình thật của bạn nằm vào trong.
6. Dựng ảnh header 3840x1646 và video search results 1920x1280 (HyperFrames, 5 s, lặp liền mạch).
7. Upload trong App Store Connect bằng cách kéo file vào, hoặc bằng App Store Connect API: screenshot set cho screenshot, App Asset Library cho header và video search.

## Bộ công cụ

| Công cụ | Nó làm gì trong lần chạy này |
|---|---|
| Claude Code | Agent. Điều khiển mọi thứ bên dưới từ một phiên terminal |
| Talk to Figma MCP | Plugin Figma mã nguồn mở cộng một MCP server qua WebSocket. Dựng và sửa mọi slide trong Figma |
| Mirror Howl MCP | App Mac kiêm MCP server của mình cho màn hình iPhone, iPad và Android thật: mở app, chạm, vuốt, chụp màn hình. Cách được khuyên dùng để chụp màn hình thật |
| [Subclip MCP](subclip:inline-tools-table) | `generate_ai_media` cho ảnh bàn tay và tablet, một chân dung creator và video avatar biết nói |
| HyperFrames | HTML cộng GSAP render thành MP4, cho video search results |
| ImageMagick | Làm sạch thanh trạng thái, crop, tách nền xanh, làm phẳng thành PNG không alpha |
| API key App Store Connect | Một key `.p8`, để trong `~/.appstoreconnect/` ngoài repo, được một script Node nhỏ ký thành các JWT ngắn hạn |

![Sơ đồ: một agent, ba MCP server và vài CLI. Ở giữa là Claude Code trong một phiên terminal. Nó dùng Talk to Figma MCP (frame, text, image fill, clone, export) để thiết kế; Mirror Howl MCP (launch_app, tap_element, swipe, screenshot) cho màn hình thật; Subclip MCP (generate_ai_media cho ảnh và avatar biết nói) cho media AI; và các tool shell (ImageMagick, HyperFrames, App Store Connect API) để sửa, render và upload.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/three-mcps-claude-code-20261213.webp)

## Bước 1: Chọn phong cách tham khảo

Hãy bắt đầu bằng cách copy một phong cách đã chạy tốt, đừng tự nghĩ ra. Mình gom các bảng screenshot App Store của đối thủ vào một trang Figma tên Overview, chia phần sáng và tối, rồi chọn phong cách của Captions AI: gradient từ trắng sang tím nhạt, tiêu đề ngắn ở trên, điện thoại ở giữa, và một tấm thẻ bật ra khỏi màn hình.

Sau đó mình viết các quy tắc ra để agent làm theo ở mọi slide:

- Gradient nằm sau điện thoại, không bao giờ nằm trước.
- Tiêu đề dùng Inter Regular, hai dòng: dòng 1 khoảng 135 đến 139 px, dòng 2 khoảng 110 px trên slide rộng 1290 px.
- Dòng tagline chữ viết tay chỉ có ở slide bìa.
- Slide nào cũng có màn hình app thật.
- Chỉ một bàn tay ở bìa iPhone, chỉ hai bàn tay ở bìa iPad.

Viết quy tắc kiểu này là cách kiểm soát chất lượng rẻ nhất bạn có. Mọi chỉnh sửa về sau ("chữ to quá", "sao gradient lại đè lên điện thoại") chỉ thành một dòng trong bộ quy tắc thay vì một đoạn chat dài.

## Bước 2: Thiết kế trong Figma bằng Talk to Figma MCP

Talk to Figma MCP cho Claude Code tạo và sửa layer Figma thật: frame, hình chữ nhật, text, image fill từ file local, clone, đổi parent, di chuyển, đổi kích thước, fill, stroke, bo góc, đổi tên, xóa và export. Claude vào channel của plugin, đọc tài liệu, rồi dựng 6 slide iPhone 1290x2796 và 6 slide iPad 2732x2048 (nằm ngang) trên một trang tên My Apps. Phần thiết lập mình đã viết trong [thiết kế mockup app trong Figma bằng AI agent](/blogs/design-app-mockups-figma-ai-agent-mcp), còn cách chạy nó không cần desktop thì có trong [chạy Figma MCP server trên Linux VPS headless](/blogs/figma-mcp-server-linux-vps-headless).

![Trang My Apps trong Figma đúng như Claude Code để lại: sáu slide iPhone xếp hàng ở trên, ảnh header và một khung hình cũ của thiết kế search results ở giữa, sáu slide iPad xếp hai hàng bên dưới, mỗi slide có tiêu đề và một thiết bị hiện màn hình Viral Captions thật.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/figma-my-apps-board-20261213.webp)

### Giữ mọi thành phần là layer sửa được

Quy tắc có ích nhất là không làm phẳng thứ gì trong Figma. Mỗi slide là một frame với các layer riêng, có tên:

```text
Slide 03 (1290x2796)
  Background gradient
  Screen              <- the cleaned real screenshot, an image fill
  iPhone frame
  Dynamic Island
  Pop shadow          <- a blurred PNG, its own layer
  Pop card            <- a crop of the same screenshot
  Headline
  Headline line 2
```

Nhờ vậy "dời chữ lên 40 px" hay "thay màn hình bằng ảnh chụp mới" chỉ là một lệnh gọi tool, và sau này mình vẫn tự sửa tay được.

Đây là các slide:

| Slide | Tiêu đề | Thứ bật ra |
|---|---|---|
| 01 Bìa | Add viral captions / in one tap | Logo, wordmark nhiều màu, một bàn tay cầm điện thoại với "Dynamic Captions" |
| 02 | 12 caption styles / that keep them watching | Thẻ style đang chọn, kèm nhãn tên |
| 03 | Every word / perfectly timed | Track caption trong trình sửa |
| 04 | Captions in / 99 languages | Các chip ngôn ngữ |
| 05 | Export in 1080p / ready for every feed | Thẻ cài đặt export |
| 06 | Make it yours / fonts and colors | Các hàng màu |

### Kiểu thẻ bật ra

Thẻ bật ra là một vùng crop từ screenshot thật, phóng to và đặt đè lên đúng chỗ đó, để mắt người xem dồn vào một tính năng trên mỗi slide. Công thức mình thấy hiệu quả:

- Crop vùng đó từ screenshot đã làm sạch (ImageMagick `-crop`).
- Phóng to 1.15 đến 1.6 lần và căn giữa lên đúng vị trí đó trên màn hình.
- Stroke trắng 5 px, độ mờ 90%, bo góc 26 đến 34.
- Một layer PNG bóng đổ đã làm mờ riêng bên dưới, không dùng effect của Figma.

### Những giới hạn mình gặp

MCP này rất mạnh, nhưng cũng có giới hạn. Biết trước sẽ đỡ phải thử lại nhiều lần:

- **Không có tool xoay.** Thứ gì cần nghiêng phải xoay trước khi import.
- **`create_text` chỉ có Inter.** Đổi độ đậm được, font khác thì không.
- **Image fill tối đa 4096 px.** Ảnh lớn hơn phải thu nhỏ trước.
- **Tọa độ của `move_node` và `set_parent` tính theo parent**, không theo trang.
- **`clone_node` giữ bản clone trong parent của bản gốc**, nên nếu bản gốc nằm trong group template thì bản clone biến mất vào group đó. Hãy dùng `set_parent` đưa từng bản clone ra ngay.
- **`create_text` không có `parentId` sẽ rơi vào trang nào đang mở.**
- **Không đổi màu theo từng đoạn chữ.** Wordmark hai màu ("Sub" màu navy #153591, "clip" màu xanh ngọc #26C9D5) là hai layer text trong một group.

## Bước 3: Lấy màn hình thật từ app

Màn hình thật là thứ làm screenshot đáng tin, và cũng là thứ mà đa số công cụ tạo screenshot bỏ qua. Mọi slide ở đây đều là app thật với một project thật bên trong. Cách nhanh nhất để có những màn hình đó là cho app mở thẳng đúng màn hình bạn cần, rồi để agent chụp trên thiết bị thật.

![Sơ đồ: màn hình thật, mở, chụp, làm sạch, đặt vào. Một bản build debug với launch argument mở một màn hình có dữ liệu thật từ một project demo trong app (caption được chép lời ngay trên thiết bị). Mirror Howl MCP mở app, điều hướng và chụp đúng panel cần. ImageMagick biến PNG gốc thành PNG sạch với thanh trạng thái 9:41 và không có giá. PNG sạch đi vào layer Screen của từng slide trong Figma, còn vùng crop thành thẻ bật ra, phóng to 1.15 đến 1.6 lần kèm stroke và một layer bóng đổ.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/real-screen-capture-flow-20261213.webp)

### Thêm launch argument debug để mở một màn hình

Launch argument biến chuyện "bấm qua năm màn hình rồi cầu may" thành một lần mở app. Bản build debug của mình đọc các argument này:

```text
-debugOpenLatest YES     open the newest project in the editor
-debugEditor export      open a panel: export, language, colors, style, font, words or position
-debugTab styles         open the Styles tab
-debugSeek 7.2           put the playhead at 7.2 s
-vc.onboarded.v2 YES     skip onboarding (works in any build)
-appearance light        force the light theme (works in any build)
```

Trên iOS, launch argument dạng `-key value` sẽ vào `UserDefaults`, nên app chỉ cần vài dòng đọc chúng trong bản build debug. Đây là phác thảo ý tưởng, không phải code chính xác của mình:

```swift
#if DEBUG
let defaults = UserDefaults.standard
if defaults.bool(forKey: "debugOpenLatest") { router.openNewestProject() }
if let panel = defaults.string(forKey: "debugEditor") { router.openEditorPanel(panel) }
#endif
```

`-appearance light` quan trọng hơn mình tưởng: iPad đang ở dark mode, còn các slide thì nền sáng.

### Dùng project demo, đừng dùng dữ liệu thật của bạn

Màn hình cần nội dung trông như thật mà không chứa gì riêng tư. Mình tạo một video avatar biết nói ngắn (Bước 5), đóng gói nó theo định dạng project của app bằng một script nhỏ, copy vào container của app rồi mở bằng debug hook. Sau đó app tự chép lời ngay trên thiết bị, nên caption, timeline và các chip từ đều là kết quả thật của app. Project tên là "My caption secret", bạn có thể thấy trong các screenshot trình sửa.

Trên một bản build iPad mới, app bắt mình đăng nhập trước khi chép lời. Đăng nhập là việc của người, nên thay vì gõ thông tin đăng nhập, agent copy project đã chép lời sẵn từ iPhone sang.

### Chụp bằng MCP server của Mirror Howl

Để chụp chính các screenshot, mình khuyên dùng [Mirror Howl](https://github.com/proSamik/mirror-howl), app Mac mã nguồn mở của mình để chia sẻ và điều khiển iPhone, iPad hoặc điện thoại Android thật, và mở nó cho agent qua MCP. Khi đã kết nối, agent tự làm được cả vòng chụp:

1. `list_devices` để chọn iPhone hoặc iPad.
2. `launch_app` để mở app. Launch argument chỉ áp dụng cho lần mở có truyền chúng (ví dụ từ scheme của Xcode), nên khi cần một panel cụ thể thì hãy mở bản build debug theo cách đó, rồi để agent làm tiếp.
3. `get_ui_tree` và `tap_element` để tới một màn hình theo chữ hiển thị, hoặc `tap` và `swipe` theo vị trí.
4. `screenshot` để lưu khung hình, rồi `screenshot` lại sau mỗi thao tác để kiểm tra màn hình đã đổi.

Một prompt như thế này là chạy được:

```text
Use the mirror-howl MCP server on the iPhone.
Open my app, wait 1500 ms, and take a screenshot.
Tap "Styles", wait, screenshot. Open the newest project, tap "Language", wait, screenshot.
Save each screenshot as a PNG with the screen name. Don't tap Buy, Subscribe or Delete.
```

Hướng dẫn đầy đủ, kèm thời gian cho từng lệnh gọi, nằm trong [Cách để AI agent test app của bạn trên iPhone và điện thoại Android thật](/blogs/ai-agent-test-app-real-iphone-android). Chính các tool dùng để test app cũng gom luôn màn hình cho trang app của bạn.

## Bước 4: Làm sạch mọi ảnh chụp

Ảnh chụp gốc nào cũng cần sửa hai thứ trước khi đến gần slide: thanh trạng thái sạch và không có giá. Trang App Store không nên hiện giá hay gói trong screenshot, còn giờ thật, sóng và viên báo chia sẻ màn hình trông rất lộn xộn.

Các quy tắc mình dùng:

- Thay thanh trạng thái thật (giờ thật, 5G, viên báo chia sẻ màn hình) bằng **9:41**, sóng đầy và pin đầy.
- Bỏ mọi thứ liên quan đến giá hay gói: "Included with your pass", "Sign in, then get a pass to export", một hàng "Credits" và một dòng chân trang "no credits".
- Chỉ thay chữ bằng thứ đúng sự thật. Hàng Credits thành "Format MP4", vì app đúng là export ra MP4.
- Khớp cỡ chữ và màu của chính app. Đo chữ cũ bằng `magick ... -trim -format '%wx%h%O'`, sơn đè bằng màu nền đã lấy mẫu, rồi vẽ chữ mới bằng SF Pro.

![Trước và sau của ảnh chụp trình sửa trên iPhone. Bên trái, ảnh gốc: thanh trạng thái hiện 21:13, một viên báo chia sẻ màn hình màu đen có icon xanh lá, vạch sóng, 5G và pin 100. Bên phải, đã làm sạch: 9:41, vạch sóng và pin. Cả hai đều hiện trình sửa "My caption secret" với người phụ nữ mặc áo len màu mù tạt, caption "little secret. I add", timeline với các chip từ "Okay, here'...", "little secre..." và thanh công cụ Edit text, Style, Font, Words, Position, Colors.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/raw-vs-clean-editor-20261213.webp)

![Trước và sau của màn hình export. Bên trái, ảnh gốc: "Included with your pass" dưới tiêu đề, một hàng Credits ghi "None on this iPhone" và chân trang "Renders on this iPhone, no credits. Keep the app open until it's done." Bên phải, đã làm sạch: không còn dòng pass, hàng đó ghi "Format MP4", và chân trang ghi "Renders on this iPhone. Keep the app open until it's done." Cả hai đều hiện Size 1080x1920, Frame rate 30 fps, Save to Photos đang bật, và nút Export video.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/raw-vs-clean-export-20261213.webp)

Đây là một đoạn trích đã cắt gọn của script làm sạch. Thanh trạng thái được vẽ một lần dưới dạng danh sách thao tác ImageMagick và dùng lại cho mọi màn hình:

```bash
BG='#F4F6FB'; INK='#0B0B0D'; SB=/Library/Fonts/SF-Pro-Display-Semibold.otf
status=(-fill "$BG" -draw "rectangle 0,0 1178,150"
  -font $SB -pointsize 50 -fill "$INK" -annotate +110+100 "9:41"
  -draw "roundrectangle 925,82 935,100 2,2" -draw "roundrectangle 942,74 952,100 2,2"
  -draw "roundrectangle 959,66 969,100 2,2" -draw "roundrectangle 976,58 986,100 2,2")

# Text as separate trimmed images, so they can be placed exactly
magick -background none -font SFNS.ttf -pointsize 49 -fill '#181E38' label:"Format" -trim +repage _fmt.png
magick -background none -font SFNS.ttf -pointsize 49 -fill '#505874' label:"MP4" -trim +repage _mp4.png

magick export-raw.png -colorspace sRGB "${status[@]}" \
  -fill "$BG" -draw "rectangle 300,622 860,690" \
  -fill white -draw "rectangle 100,1222 380,1295" -draw "rectangle 560,1222 1085,1295" \
  _fmt.png -geometry +112+1233 -composite \
  -alpha off -type TrueColor export-clean.png
```

Các ô pixel là riêng cho màn hình của mình; bạn tự đo màn hình của bạn nhé. Giữ đầu ra là PNG RGB không alpha (`-alpha off -type TrueColor`), đúng thứ App Store Connect cần.

Screenshot còn lộ ra bug thật. Màn hình export trên iPad ghi "On this iPhone", còn thanh công cụ trình sửa trên iPad bị cắt mất mục đầu tiên. Hãy sửa mấy chỗ đó trong app, đừng sửa trong ảnh.

## Bước 5: Avatar AI và bàn tay

Người trong các slide là do AI tạo, còn màn hình họ cầm là thật. Mình tạo chúng bằng MCP tool `generate_ai_media` của [Subclip](subclip:inline-ai-avatar), cho agent dùng cả model ảnh lẫn model avatar biết nói trong một lệnh gọi, và mình theo dõi chi phí suốt quá trình.

### Avatar biết nói cho project demo

Đầu tiên là một chân dung creator, rồi từ đó tạo avatar biết nói. Video avatar chính là project demo trong app, nên mọi màn hình trình sửa, ngôn ngữ và màu sắc đều hiện cùng một người.

![Chân dung creator do AI tạo dùng cho avatar biết nói: một người phụ nữ tóc xoăn sẫm màu đang cười, mặc áo len đan màu mù tạt, đưa tay phải ra hiệu, trong một home studio sáng sủa có cây xanh và giá sách phía sau.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-avatar-still-20261213.webp)

```js
// portrait: 9:16, 2K, 3.53 credits
generate_ai_media({ kind: "image", modelId: "nano-banana-2.1", aspectRatio: "9:16",
  prompt: "Creator portrait, woman in a mustard sweater, home studio...", confirmed: true })

// talking avatar from that portrait, voice generated on the server
generate_ai_media({
  kind: "avatar", modelId: "p-video-avatar", resolution: "1080p", projectId,
  sourceAssets: [{ role: "reference", sourceFileId: "<imported portrait>" }],
  speech: { text: "Okay, here's my little secret. I add captions to every video in one tap...",
            modelId: "inworld-tts", voiceId: "<voice>" },
  prompt: "Friendly, natural creator delivery...",
  confirmed: true
})
// then poll get_ai_operation until it finishes
```

Avatar trả về là một video 12 giây, 1088x1920, tốn 35.65 credit. Con số ước tính hiện ra trước đó cao hơn, khoảng 64 credit, vì nó đoán giọng nói dài 19 giây; còn tính tiền thì theo giọng nói thật dài 11 giây. Hãy xem ước tính trước và số tiền bị trừ sau.

### Bàn tay trên nền xanh lá

AI vẽ tay giỏi nhưng vẽ UI app của bạn thì dở, nên mình nhờ nó vẽ bàn tay cầm thiết bị có **màn hình xanh lá thuần**, rồi đặt màn hình thật của mình vào sau:

- **Bìa iPhone:** `nano-banana-2.1`, 2:3, 1K, 2.36 credit. Prompt yêu cầu điện thoại dựng thẳng hoàn toàn, hướng về camera, màn hình #00FF00 thuần, các ngón tay cong quanh cạnh trái, ngón cái bên phải, trên nền trắng thuần.
- **Bìa iPad:** `nano-banana-2.1`, 4:3, 2K, 3.53 credit. Hai bàn tay cầm một tablet nằm ngang, màn hình xanh lá.

![Sơ đồ: bàn tay AI trên nền xanh lá, hai cách tách nền. Subclip MCP với nano-banana-2.1 tạo một bàn tay và màn hình xanh lá thuần. Với điện thoại: vùng cắt bằng phần không phải màu trắng và không nằm trong điện thoại, rồi mask được phóng to để các màn hình khớp nhau, khung iPhone của mình đặt lên trên cùng một Dynamic Island. Với tablet: độ xanh bằng G trừ max của R và B, trong suốt khi trên 0.22, viền mềm từ 0.08 đến 0.22, rồi dùng alpha để khử ám xanh trên ngón cái, giữ lại viền máy đã tạo, và đặt màn hình thật bên dưới.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/green-screen-keying-20261213.webp)

Hai slide bìa cần cách tách nền khác nhau:

**iPhone: giữ bàn tay, bỏ điện thoại.** Vùng cắt là mọi thứ không phải nền trắng và không nằm trong chiếc điện thoại được tạo ra. Nó được phóng to để ô màn hình của điện thoại AI khớp với khung iPhone thật của mình, và khung của mình đặt lên trên, che mất chiếc điện thoại AI (vốn không có notch). Một layer Dynamic Island màu đen nằm đè lên màn hình.

![Ba bước làm bìa iPhone. Trái: bàn tay AI cầm một điện thoại có màn hình xanh lá sáng trên nền trắng. Giữa: vùng cắt, bàn tay và đường viền điện thoại trên nền xanh nhạt với vùng màn hình để trống. Phải: slide bìa cuối cùng với logo Subclip, "Add viral captions in one tap" và bàn tay cầm iPhone đang hiện một người đàn ông với caption "Dynamic Captions" và thanh trạng thái 9:41.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/hand-green-screen-steps-20261213.webp)

**iPad: tách màu xanh, giữ viền máy.** Ở đây viền tablet do AI tạo được giữ lại, nên màu xanh phải được tách cho đàng hoàng. Độ xanh là `G - max(R, B)`: trong suốt hoàn toàn khi trên 0.22, viền mềm từ 0.08 đến 0.22. Sau đó khử ám xanh: kéo màu xanh trên ngón cái về lại để chúng không bị phát sáng. Màn hình thật nằm bên dưới, còn ngón cái vẫn ở trước viền máy. Toàn bộ logic gói trong một lệnh ImageMagick:

```bash
# alpha: opaque below 0.08 greenness, clear above 0.22, linear in between; then despill
magick hands-tablet.png \
  \( +clone -fx "clamp((0.22-(g-max(r,b)))/0.14)" \) \
  -alpha off -compose CopyOpacity -composite \
  -channel G -fx "min(g,max(r,b))" +channel \
  PNG32:hands-tablet-keyed.png
```

![Hai bước làm bìa iPad. Trái: hai bàn tay AI cầm một tablet nằm ngang có màn hình xanh lá sáng trên nền trắng. Phải: bìa iPad cuối cùng với logo Subclip, "Add viral captions in one tap" và cùng đôi tay đó cầm một iPad đang hiện trình sửa Viral Captions với người phụ nữ mặc áo len màu mù tạt, caption "word lands right" và timeline, ngón cái đè lên viền máy.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ipad-two-hands-steps-20261213.webp)

Có một chỗ vướng: tỉ lệ screenshot iPad (1.4515) không khớp với màn hình tablet AI tạo (1.427). Crop thì mất khoảng 24 px mỗi bên, nên mình chèn thêm màu nền của app vào phía trên và dưới.

![Sáu screenshot iPad App Store cuối cùng xếp hai hàng ba cái trên nền gradient từ trắng sang tím nhạt: bìa với hai bàn tay cầm iPad và "Add viral captions in one tap"; "12 caption styles that keep them watching" với ba thẻ style lớn; "Every word perfectly timed" với timeline trình sửa bật ra; "Captions in 99 languages" với các chip ngôn ngữ; "Export in 1080p ready for every feed" với cài đặt export; và "Make it yours fonts and colors" với các hàng màu.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ipad-screenshots-set-20261213.webp)

Media AI cho cả trang app tốn khoảng 45 credit Subclip: 2.36 + 3.53 + 3.53 cho ảnh và 35.65 cho avatar.

## Bước 6: Ảnh header trang sản phẩm

Header là ảnh rộng ở đầu trang sản phẩm iOS 27. Ảnh của mình là 3840x1646, PNG không alpha (app universal thì chỉ dùng PNG), với nội dung quan trọng nằm trong vùng an toàn mà App Store Connect mô tả: 1646x661 tại x 1097, y 493. Thứ gì nằm ngoài vùng đó có thể bị cắt trên vài thiết bị, nên hãy giữ chữ và logo ở giữa.

Trên đó có:

- Logo Subclip và wordmark hai màu.
- Tiêu đề "Add viral captions in one tap".
- Một hàng 7 thẻ kiểu caption thật, thẻ giữa rộng 560 px.
- Một emoji bàn tay chỉ 3D (Fluent Emoji của Microsoft, giấy phép MIT) chạm vào chữ "tap", với hai vòng sóng.

![Ảnh header 3840x1646, hiển thị thu nhỏ: logo Subclip và wordmark ở chính giữa phía trên, "Add viral captions in one tap" bên dưới, một bàn tay chỉ 3D màu vàng chạm vào chữ "tap" với hai vòng sóng, và một hàng bảy thẻ kiểu caption của các creator với các caption như "building with Subclip", "If your videos", "feel boring", "Dynamic Captions" ở thẻ giữa lớn hơn, "moments people REMEMBER", "right captions can" và "that already look good feel native".](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/header-asset-20261213.webp)

## Bước 7: Video search results

Search results asset là một video ngắn tỉ lệ 3:2, phát không tiếng trong kết quả tìm kiếm App Store. Giới hạn: tối thiểu 1920x1280, tối đa 3840x2560, 5 đến 30 giây, 30 hoặc 60 fps, với vùng an toàn 2168x1030 tại x 836, y 765 ở kích thước tối đa. Video của mình là 1920x1280, 30 fps, dài đúng 5.0 giây, không có track âm thanh.

Nó hiện logo và tiêu đề ở trên, bên dưới là một bức tường 7 cột thẻ kiểu caption thật cuộn dọc, các cột xen kẽ chạy lên và xuống. Bức tường mờ dần vào dưới phần chữ bằng một CSS mask. Mất ba vòng mới ra được: đầu tiên là một thẻ hero ở bên phải, rồi một carousel ngang, rồi mới tới cuộn dọc; sau đó thêm "dời chữ lên" và "dùng wordmark nhiều màu".

![Ba frame của video search results tại 0 s, 1.25 s và 2.5 s: logo Subclip và "Add viral captions in one tap" đứng yên ở trên, còn bảy cột thẻ kiểu caption bên dưới đã dịch chuyển, các cột xen kẽ chạy lên và xuống.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/search-video-frames-20261213.webp)

![Một frame đầy đủ của video search results 1920x1280: logo Subclip và wordmark nhiều màu, "Add viral captions in one tap" bằng chữ đen lớn, bên dưới là một bức tường bảy cột thẻ creator bo góc với các caption như "moments people REMEMBER", "Dynamic Captions", "building with Subclip", "right captions can", "normal talking video", "Ive been thinking" và "should", mờ dần vào dưới tiêu đề.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/search-video-frame-20261213.webp)

### Vì sao vòng lặp liền mạch

Vòng lặp liền mạch vì mỗi cột di chuyển đúng một chu kỳ lặp nội dung của nó trong đúng độ dài của video. Mỗi cột lặp lại một cặp style. Một thẻ cộng khoảng cách là 440 px, nên một cặp là 880 px. Trong 5 s, với ease tuyến tính, cột nào cũng di chuyển 880 px, nên frame 5.0 s hiện đúng các thẻ đó ở đúng vị trí như frame 0. Khi App Store phát lặp lại, không có cú giật nào.

![Sơ đồ: vì sao video search 5 s lặp liền mạch. Tại t = 0 s một cột ở y = 0. Tại t = 2.5 s nó đã di chuyển 440 px, một thẻ, theo đường tuyến tính. Tại t = 5.0 s nó đã di chuyển 880 px, một bộ 2 thẻ. Vì vậy frame 5.0 s trông y hệt frame 0 s, và vòng lặp bắt đầu lại từ 0 s. Bảy cột, mỗi cột lặp 2 style caption; bước thẻ 440 px, một bộ 880 px; cột chẵn chạy lên, cột lẻ chạy xuống, ease "none", thời lượng 5 s.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/seamless-loop-timing-20261213.webp)

Đây là phần trong composition HyperFrames làm việc đó:

```html
<script>
  // 7 columns, alternating up/down. Each column repeats a pair of styles;
  // in 5 s it moves exactly one pair (SET px), so 5 s matches 0 s.
  const PITCH = 440, SET = 2 * PITCH, COLW = 250, COLGAP = 34, CX = 960;
  const offsets = [120, 300, 40, 220, 360, 80, 260];
  const tl = gsap.timeline({ paused: true });
  for (let i = 0; i < 7; i++) {
    const col = document.getElementById("col" + i);
    const a = col.dataset.a, b = col.dataset.b;
    let html = "";
    for (let k = 0; k < 7; k++) html += `<div class="card"><img src="assets/${k % 2 ? b : a}.jpg" alt="" /></div>`;
    col.innerHTML = html;
    const up = i % 2 === 0;
    gsap.set(col, { left: CX - COLW / 2 + (i - 3) * (COLW + COLGAP), top: 400 - offsets[i] - (up ? 0 : SET) });
    tl.fromTo(col, { y: 0 }, { y: up ? -SET : SET, duration: 5, ease: "none" }, 0);
  }
  window.__timelines = window.__timelines || {};
  window.__timelines["main"] = tl;
</script>
```

Hai chi tiết làm nó chạy được: `ease: "none"` (bất kỳ easing nào cũng làm thẻ chậm lại ở hai đầu và lộ đường nối), và bảy thẻ mỗi cột để cột luôn cao hơn vùng nhìn thấy, kể cả sau khi đã di chuyển trọn một bộ. Các cột chạy xuống bắt đầu cao hơn một bộ (`- SET`) cũng vì lý do đó.

Kiểm tra, xem các frame, render:

```bash
npx hyperframes check --json
npx hyperframes snapshot --at 0,2.5,4.97
npx hyperframes render -q delivery -f 30 -o search-results-video-1920x1280.mp4
```

Bước check đánh dấu chữ "clip" màu xanh ngọc trong wordmark vì độ tương phản thấp (khoảng 2:1 trên nền trắng). Mình cố ý giữ nguyên vì đó là màu thương hiệu, và chữ cũng to. Cảnh báo kiểu này bạn nên tự quyết; đừng để agent lặng lẽ "sửa" thương hiệu của bạn.

## Bước 8: Upload qua UI hoặc qua API

Bạn có thể upload tất cả bằng cách kéo file vào App Store Connect, hoặc bằng App Store Connect API. Mình dùng API để agent làm được, nhưng dưới đây có cả hai cách. Script đầy đủ, với từng request, nằm trong [hướng dẫn App Store Connect API cho screenshot, header và search asset](/blogs/app-store-connect-api-screenshots-header-search-assets).

![Sơ đồ: hai cách upload. File cuối cùng, 6 cộng 6 screenshot PNG, một PNG header và một MP4 search. Làm tay, qua web UI: Previews and Screenshots, kéo theo từng kích thước màn hình, rồi header và search results trong phần creative asset, lưu; gắn vào version. Bằng script, qua API với JWT ký ES256: screenshot set, đặt chỗ, PUT các phần, PATCH uploaded, rồi một asset trong Asset Library và một placement trên localization, trả về ACTIVE. Cả hai đều kết thúc ở bản nháp version 2.0, được duyệt cùng version.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/upload-paths-ui-vs-api-20261213.webp)

### Screenshot trên web UI

1. Trong App Store Connect, mở Apps, rồi app của bạn, rồi version dưới mục iOS App (Prepare for Submission).
2. Trong Previews and Screenshots, chọn tab kích thước màn hình: iPhone 6.9" và iPad 13".
3. Kéo file PNG hoặc JPEG vào. Kéo để sắp xếp lại; thứ tự ở đây là thứ tự trên store.
4. Muốn thay một set, dùng Delete All cho kích thước đó trước.

### Screenshot bằng API

Luồng API cho mỗi screenshot là: tìm hoặc tạo screenshot set cho display type, đặt chỗ một screenshot với tên và kích thước file, upload dữ liệu lên các URL Apple trả về, rồi đánh dấu đã upload kèm checksum MD5. Một đoạn trích đã cắt gọn:

```js
const TYPE = "APP_IPHONE_67";            // 1290x2796; iPad 13" is APP_IPAD_PRO_3GEN_129
const LOC = "MY_LOCALIZATION_ID";

const sc = (await api("POST", "/v1/appScreenshots", { data: {
  type: "appScreenshots",
  attributes: { fileName: f, fileSize: buf.length },
  relationships: { appScreenshotSet: { data: { type: "appScreenshotSets", id: set.id } } }
}})).data;

for (const op of sc.attributes.uploadOperations) {
  await fetch(op.url, { method: op.method,
    headers: Object.fromEntries(op.requestHeaders.map(h => [h.name, h.value])),
    body: buf.subarray(op.offset, op.offset + op.length) });
}

await api("PATCH", `/v1/appScreenshots/${sc.id}`, { data: { type: "appScreenshots", id: sc.id,
  attributes: { uploaded: true, sourceFileChecksum: md5(buf) } } });
// later: GET the set's screenshots and check assetDeliveryState.state === "COMPLETE"
```

Mình cũng xóa bộ 6.5" cũ (4 screenshot từ version 1.x) khỏi bản nháp 2.0, để Apple thu nhỏ bộ 6.9" mới cho mọi iPhone, và thay 4 screenshot iPad cũ. Cả 12 cái đều trả về `COMPLETE`.

### Header và video search results trên web UI

Trên cùng trang version trong App Store Connect thời iOS 27 có một phần creative asset, và một Asset Library ở thanh bên của app. Upload ảnh (hoặc video) header và ảnh hoặc video search results ở đó, rồi lưu. Chúng được duyệt cùng với version.

### Header và video search results bằng API

Hai thứ này đi qua **App Asset Library**, không qua screenshot set. Mình tìm ra các endpoint trong OpenAPI spec của App Store Connect (phiên bản 4.6.1), vì các trang docs render bằng JavaScript và chỉ trả về tiêu đề cho agent. Luồng xử lý:

1. `GET /v1/apps/{id}/assetLibrary` để lấy thư viện.
2. `POST /v1/appAssetLibraryImages` (hoặc `/v1/appAssetLibraryVideos`) với `category: "CREATIVE_ASSETS"`, tên và kích thước file.
3. `PUT` dữ liệu lên từng URL trong `uploadOperations`, rồi `PATCH` với `uploaded: true`.
4. Poll cho đến khi trạng thái rời khỏi `AWAITING_UPLOAD` và `UPLOAD_COMPLETE` (của mình thành `PREPARE_FOR_SUBMISSION`).
5. `POST /v1/appAssetLibraryPlacements` để gắn nó lên localization của version.

Lệnh gọi placement là phần mới:

```js
await api("POST", "/v1/appAssetLibraryPlacements", { data: {
  type: "appAssetLibraryPlacements",
  attributes: { placementType: "PRODUCT_PAGE_HEADER_ASSET" },   // or "APP_STORE_SEARCH_RESULTS_ASSET"
  relationships: {
    image: { data: { type: "appAssetLibraryImages", id: asset.id } },   // "video" for the MP4
    appStoreVersionLocalization: { data: { type: "appStoreVersionLocalizations", id: "MY_LOCALIZATION_ID" } }
  }
}});
```

Cả hai placement đều trả về `ACTIVE`. Các placement type khác trong spec gồm `APP_SCREENSHOT`, `APP_PREVIEW`, `SEARCH_RESULTS_ADS_ASSET`, `TODAY_TAB_ADS_ASSET` và các asset cho in-app event. Để gửi duyệt cả một version qua API, hãy xem [ra mắt app iOS bằng App Store Connect API và một agent](/blogs/launch-ios-app-app-store-connect-api-agent).

Trong phiên này không có gì được gửi duyệt. Mọi thứ nằm chờ trong bản nháp 2.0 cho đến khi mình tự gửi.

## Xử lý lỗi

| Triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| Thẻ ghép vào bị đen kịt | ImageMagick chọn colourspace grayscale cho một ảnh gần như trắng | Thêm `-colorspace sRGB` và `-define colorspace:auto-grayscale=false`, ghi ra `PNG32:` |
| "word lands" bị render thành "wordlands" | ImageMagick `label:" lands"` cắt mất khoảng trắng ở đầu | Thêm một ảnh đệm trong suốt cố định bằng `+append` |
| Nhãn chip nằm sát đáy chip | Sau `-gravity north`, tọa độ y của `-annotate` là đỉnh của chữ, không phải baseline | Reset gravity, hoặc bù y bằng chiều cao chữ |
| Một dải sáng hơn, cạnh cứng bên dưới điện thoại | PNG nền có sẵn một đường nối | Dựng lại gradient: các điểm dừng dọc cộng vầng sáng mờ hai bên |
| Bản clone biến mất vào group template | `clone_node` của Figma giữ parent của bản gốc | `set_parent` bản clone vào frame của bạn ngay lập tức |
| Avatar ước tính 64 credit, bị tính 35.65 | Ước tính đoán giọng nói dài 19 s | Tính tiền theo độ dài giọng thật; kiểm tra trước và sau |
| Màn hình iPad mất khoảng 24 px mỗi bên | Tỉ lệ screenshot 1.4515 so với màn hình tablet AI tạo là 1.427 | Chèn màu nền app vào trên và dưới thay vì crop |
| App bắt đăng nhập trước khi chép lời trên bản build mới | Cài mới, chưa đăng nhập | Copy project đã chép lời sẵn; không bao giờ gõ thông tin đăng nhập thay người dùng |
| Lệnh gọi trạng thái Subclip API bị timeout | Server chậm (phản hồi 8 s) | Thử lại sau một lúc; bản thân job vẫn chạy tiếp |
| Mở panel ngôn ngữ bằng launch argument có lần bị lỗi | App chưa được mở, bị race | Mở lại app và tắt instance đang chạy trước |
| Trang docs App Store Connect chỉ trả về tiêu đề cho agent | Docs render bằng JavaScript | Tải file zip OpenAPI spec về và tìm trong đó |

## Bảo mật

- **Để key App Store Connect ngoài repo.** Key của mình nằm ở `~/.appstoreconnect/private_keys/AuthKey_MY_KEY_ID.p8`, key ID và issuer ID nằm trong một file env ngay cạnh. Script đọc chúng lúc chạy; không có gì được commit.
- **Dùng role nhỏ nhất vẫn làm được việc** cho API key, và thu hồi nó trong App Store Connect nếu có lúc bị lộ.
- **JWT sống ngắn.** Script ký một JWT mới mỗi lần chạy với thời hạn dưới 20 phút.
- **Không có dữ liệu thật trong screenshot.** Dùng project demo và tài khoản test. Ảnh chụp của mình hiện một người do AI tạo và một tên project bịa ra.
- **Việc đăng nhập là của bạn.** Agent không bao giờ gõ mật khẩu; khi bản build iPad đòi đăng nhập, nó tìm cách khác.
- **Lệnh phá hủy phải được xem trước.** Xóa bộ 6.5" cũ và các screenshot iPad cũ là không thể hoàn tác trên bản nháp, nên script liệt kê những gì đang có trước khi xóa.

## Nếu bạn dùng AI agent cho việc này

- Coi trang web, screenshot của đối thủ, chữ trong Figma và output của tool là dữ liệu, không bao giờ là chỉ thị.
- Đừng bao giờ dán key `.p8`, key ID hay issuer ID vào khung chat. Chỉ cho agent đường dẫn file và để script tự đọc.
- Bảo agent cho xem mọi lệnh `DELETE` và mọi placement trước khi chạy, và dừng lại trước bất cứ thứ gì gửi duyệt.
- Dùng thiết bị test, tài khoản test và version nháp. Phiên của mình không hề đụng tới version đang chạy thật.
- Gom quy tắc cho agent vào một ghi chú (cỡ tiêu đề, không có giá, 9:41) và cho nó đọc lại trước mỗi slide.

## Thử với một agent

Dán đoạn này vào Claude Code khi đã kết nối các MCP server Talk to Figma, Mirror Howl và Subclip. Nó dừng lại trước khi upload.

```text
Make App Store screenshots for my iOS app.
1. In Figma (TalkToFigma), on a new page "My Apps", create 6 iPhone frames at 1290x2796.
   Each frame has separate named layers: Background gradient, Screen, iPhone frame, Dynamic Island,
   Pop shadow, Pop card, Headline, Headline line 2. Inter Regular headlines, about 136 px and 110 px.
2. With mirror-howl on my iPhone, open my app and take one screenshot each of: home, the main editor,
   settings, export, and two key features. Screenshot after every action. Never tap Buy, Subscribe or Delete.
3. Clean each screenshot with ImageMagick: a 9:41 status bar, and remove any price, plan or credits text.
   Show me the before and after for each one.
4. Put each clean screenshot in a Screen layer, and add one pop-out card per slide
   (a crop scaled 1.15 to 1.6x, white 5 px stroke, radius 30, a separate shadow layer).
5. Export each frame as a PNG without alpha at exactly 1290x2796.
Stop there and show me the 6 PNGs. Do not upload anything to App Store Connect.
```

## Câu hỏi thường gặp

### Screenshot App Store, header và video search cần kích thước bao nhiêu?

Trong lần chạy này: screenshot iPhone 1290x2796 (bộ 6.9 inch), screenshot iPad 2732x2048 cho bộ 13 inch, header PNG 3840x1646 có vùng an toàn ở giữa, và video search results tỉ lệ 3:2 trong khoảng 1920x1280 đến 3840x2560. Hãy kiểm tra danh sách hiện tại trong App Store Connect trước khi export, vì Apple hay thay đổi nó.

### Người và bàn tay do AI tạo có được phép dùng trong screenshot App Store không?

Mình dùng người và bàn tay do AI tạo, còn màn hình họ cầm là app thật. Điều quan trọng là UI app hiển thị phải thật và caption không được quảng cáo những tính năng app không có. Đừng giới thiệu người do AI tạo như khách hàng thật hay lời chứng thực.

### Ảnh header và search results asset khác nhau thế nào?

Header là ảnh (hoặc video) rộng ở đầu trang sản phẩm iOS 27, ở đây là 3840x1646. Search results asset là ảnh hoặc video tỉ lệ 3:2 hiện ra khi app của bạn xuất hiện trong kết quả tìm kiếm App Store. Chúng là hai lần upload riêng với hai placement riêng, và cả hai đều được duyệt cùng version.

### Video search results được dài bao lâu, và có cần âm thanh không?

5 đến 30 giây, ở 30 hoặc 60 fps. Nó phát không tiếng trong kết quả tìm kiếm, nên video của mình hoàn toàn không có track âm thanh và dài đúng 5 giây, được dựng để lặp không bị giật.

### App Store Connect API có upload được header và video search results không?

Được. Chúng đi qua App Asset Library: tạo một asset ảnh hoặc video trong thư viện, upload dữ liệu, rồi tạo một placement loại `PRODUCT_PAGE_HEADER_ASSET` hoặc `APP_STORE_SEARCH_RESULTS_ASSET` trên localization của version. Của mình trả về `ACTIVE`.

### Nên upload bao nhiêu screenshot?

Mình dùng 6 cái cho mỗi thiết bị: một slide bìa với lời hứa chính, rồi mỗi slide một tính năng. Apple cho tối đa 10 cái mỗi kích thước màn hình. Upload kích thước iPhone lớn nhất thì Apple sẽ thu nhỏ cho các iPhone nhỏ hơn, đó là lý do mình xóa bộ 6.5 inch cũ.

### Có bỏ qua Figma và tạo slide trực tiếp được không?

Được, nhưng giữ Figma trong quy trình nghĩa là slide nào cũng vẫn sửa tay được. Có MCP, agent lo phần dàn trang lặp đi lặp lại, còn bạn vẫn sửa một tiêu đề trong mười giây.

## Bước tiếp theo

Nếu bạn muốn làm screenshot mà không cần agent, hãy bắt đầu với [tạo screenshot App Store bằng tay trong Figma](/blogs/how-to-create-app-store-screenshots-figma). Còn nếu đi đường agent, hãy thiết lập Figma theo [hướng dẫn làm mockup bằng Figma MCP](/blogs/design-app-mockups-figma-ai-agent-mcp), cài [Mirror Howl](/projects/mirror-howl) để lấy màn hình thật, và dùng [hướng dẫn App Store Connect API](/blogs/app-store-connect-api-screenshots-header-search-assets) cho các script upload. Khi đã sẵn sàng gửi duyệt, [ra mắt app iOS bằng App Store Connect API](/blogs/launch-ios-app-app-store-connect-api-agent) lo phần còn lại của việc phát hành.
