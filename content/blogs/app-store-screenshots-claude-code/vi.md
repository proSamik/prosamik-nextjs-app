---
title: Cách mình làm screenshot App Store, header và video search results bằng Claude Code
seoTitle: Screenshot, header và video App Store bằng Claude Code
description: Claude Code làm screenshot App Store, video header và video search results cho bốn app bằng Figma và HyperFrames, rồi upload bằng API.
category: Apple App Store
publishedAt: 2026-12-13T23:30:00+05:30
updatedAt: 2026-12-14T20:00:00+05:30
order: 177
readTime: 36 min
primaryKeyword: app store screenshot generator
keywords: [app store screenshot generator, app store header image, app store search results video, app store screenshots claude code, figma mcp app store screenshots, app store connect api screenshots, ai app store screenshots, app store product page header, app store screenshot sizes 2026, tạo screenshot app store, kích thước screenshot app store 2026, làm screenshot app store bằng ai, ảnh header app store, video kết quả tìm kiếm app store]
related: [app-store-connect-api-screenshots-header-search-assets, how-to-create-app-store-screenshots-figma, design-app-mockups-figma-ai-agent-mcp, ai-agent-test-app-real-iphone-android]
subclipBlurb: Subclip là AI video editor có app macOS và MCP tool, nên agent có thể tạo những bàn tay AI, chân dung và video avatar biết nói mà screenshot và preview App Store cần.
rankizzBlurb: Rankizz theo dõi thứ hạng keyword trên App Store và cách các bài hướng dẫn về app của bạn xếp hạng, được AI search trích dẫn, rất hợp để kiểm tra sau khi trang app mới lên sóng.
---

Mình giao cho Claude Code đúng một việc: làm toàn bộ trang App Store cho version 2.0 của app iOS Viral Captions của [Subclip](subclip:inline-viral-captions). Tức là 6 screenshot iPhone, 6 screenshot iPad, ảnh header trang sản phẩm mới và một video search results dài 5 giây, tất cả upload lên bản nháp 2.0. Nó làm hết trong một phiên terminal, điều khiển Figma qua một MCP server, dùng màn hình thật từ app, ảnh AI và một avatar biết nói, ImageMagick, HyperFrames và App Store Connect API. Sau đó mình chạy cùng pipeline đó cho thêm ba app nữa, AI Video Editor, Mirror Howl và Panda Stream, lần này mỗi app có thêm một video header và một video search results.

Bài này là toàn bộ lần chạy đó, theo đúng thứ tự, kể cả những chỗ bị hỏng. Bài dành cho các indie dev muốn một "app store screenshot generator" dùng chính app thật của mình thay vì template, và sẵn lòng để agent làm phần click chuột. Bạn cần một máy Mac, Figma, Claude Code (hoặc một agent khác hỗ trợ MCP) và một tài khoản App Store Connect.

![Sáu screenshot iPhone App Store cuối cùng của Viral Captions 2.0 đặt cạnh nhau trên nền gradient từ trắng sang tím nhạt. 1: logo Subclip, "Add viral captions in one tap" với "in one tap" viết tay màu xanh navy, và một bàn tay cầm iPhone đang hiện một người đàn ông với caption "Dynamic Captions". 2: "12 caption styles that keep them watching" với lưới Styles và thẻ Spotlight bật ra. 3: "Every word perfectly timed" với trình sửa, một người phụ nữ mặc áo len màu mù tạt và timeline caption bật ra. 4: "Captions in 99 languages" với các chip ngôn ngữ bật ra. 5: "Export in 1080p ready for every feed" với thẻ cài đặt export (Size 1080x1920, Frame rate 30 fps, Format MP4, Save to Photos) bật ra. 6: "Make it yours fonts and colors" với các hàng màu bật ra.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/iphone-screenshots-set-20261213.webp)

![Sơ đồ: pipeline gồm tám bước. 1 Tham khảo, các bảng của đối thủ, cho ra phong cách cho 2 Thiết kế trong Figma qua Talk to Figma MCP, cho ra các layer cho 3 Màn hình thật từ app, lấp vào layer Screen cho 4 Làm sạch, 9:41 và không có giá. Các vùng crop bật ra dẫn tới 5 Avatar AI và bàn tay, slide bìa từ đó dẫn tới 6 Ảnh header 3840x1646, cùng thương hiệu dẫn tới 7 Video search 1920x1280, 5 s, và các file PNG, MP4 dẫn tới 8 Upload, qua UI hoặc API.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/pipeline-overview-20261213.webp)

## Trả lời nhanh

1. Gom 5 đến 10 bộ screenshot của đối thủ vào một file Figma và chọn một phong cách để làm theo.
2. Kết nối Claude Code với Figma bằng MCP server Talk to Figma và cho nó dựng từng slide thành các layer riêng: nền, màn hình, khung thiết bị, thẻ bật ra, tiêu đề.
3. Lấy màn hình thật từ app trên thiết bị thật. Mình khuyên dùng MCP server của [Mirror Howl](/projects/mirror-howl) cho việc này ([bản phát hành mới nhất](https://github.com/proSamik/mirror-howl/releases/latest), [bản beta TestFlight](https://testflight.apple.com/join/3zDd4t7f)): agent tự mở app, điều hướng và chụp màn hình. Các launch argument chỉ dùng khi debug để mở thẳng một màn hình sẽ làm mọi thứ nhanh hơn.
4. Làm sạch mọi ảnh chụp: thanh trạng thái 9:41, và không có giá, gói hay credit.
5. Tạo người và bàn tay bằng AI trên nền xanh lá thuần, rồi tách màu xanh đi để màn hình thật của bạn nằm vào trong.
6. Dựng header (3840x1646, khoảng 6 s) và video search results (1920x1280, 5 s) bằng HyperFrames: cho thấy thứ app tạo ra chứ không phải UI của nó, giữ chữ quan trọng trong vùng an toàn, và cho mọi chuyển động lặp liền mạch.
7. Upload trong App Store Connect bằng cách kéo file vào, hoặc bằng App Store Connect API: screenshot set cho screenshot, App Asset Library cho header và video search.

## Bộ công cụ

| Công cụ | Nó làm gì trong lần chạy này |
|---|---|
| Claude Code | Agent. Điều khiển mọi thứ bên dưới từ một phiên terminal |
| [Talk to Figma MCP](https://github.com/proSamik/claude-code-figma-free-mcp-server-plugin/releases/latest) | Plugin Figma mã nguồn mở cộng một MCP server qua WebSocket. Dựng và sửa mọi slide trong Figma |
| Mirror Howl MCP | App Mac kiêm MCP server của mình cho màn hình iPhone, iPad và Android thật: mở app, chạm, vuốt, chụp màn hình. Cách được khuyên dùng để chụp màn hình thật |
| [Subclip MCP](subclip:inline-tools-table) | `generate_ai_media` cho ảnh bàn tay và tablet, một chân dung creator và video avatar biết nói |
| HyperFrames | HTML cộng GSAP render từng frame thành MP4, cho video header và video search results |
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

Talk to Figma MCP cho Claude Code tạo và sửa layer Figma thật: frame, hình chữ nhật, text, image fill từ file local, clone, đổi parent, di chuyển, đổi kích thước, fill, stroke, bo góc, đổi tên, xóa và export. Claude vào channel của plugin, đọc tài liệu, rồi dựng 6 slide iPhone 1290x2796 và 6 slide iPad 2732x2048 (nằm ngang) trên một trang tên My Apps, rồi làm các hàng tương tự cho ba app còn lại. Phần thiết lập mình đã viết trong [thiết kế mockup app trong Figma bằng AI agent](/blogs/design-app-mockups-figma-ai-agent-mcp), còn cách chạy nó không cần desktop thì có trong [chạy Figma MCP server trên Linux VPS headless](/blogs/figma-mcp-server-linux-vps-headless).

![Trang My Apps trong Figma với cả bốn app, mỗi app một khối. Viral Captions ở trên cùng: sáu slide iPhone, header và một thiết kế search results cũ, và sáu slide iPad. Tiếp theo là AI Video Editor ("Edit videos with AI, just say what you want", Edit on a timeline, Animated captions, Style captions, Motion graphics, Motion templates), Mirror Howl ("Your iPhone on your Mac's screen", Share your screen, Your camera, Control it, Send files, Stays on your local network) và Panda Stream (chỉ iPad: "Your iPad is the streaming studio", Five scenes, Auto-zoom clicks, Magnify any detail, Any camera, Light on your Mac). Bên phải mỗi khối là poster của video header và video search results, kèm link tới project sửa được.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/figma-my-apps-four-apps-20261213.webp)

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

MCP này có vài chỗ còn thiếu khi mình làm các slide này. Giờ tất cả đã được sửa trong bản fork Talk to Figma MCP của mình, và các tool mới có trong [bản phát hành mới nhất trên GitHub](https://github.com/proSamik/claude-code-figma-free-mcp-server-plugin/releases/latest): `set_rotation`, `set_text_style`, `set_text_range_fill`, `set_hyperlink`, tọa độ tuyệt đối, clone vào một parent, `pageId`, và tự thu nhỏ ảnh. Đây là từng giới hạn và thứ nên dùng thay thế:

- **Không có tool xoay.** Giờ `set_rotation` với `nodeId` và `degrees` xoay một node quanh tâm của chính nó, nên thẻ nghiêng vẫn nằm đúng chỗ bạn đặt.
- **`create_text` từng chỉ có Inter.** Giờ `create_text` nhận `fontFamily` và `fontStyle` (ví dụ "Montserrat" và "Bold"), và `fontWeight` vẫn dùng được. `set_text_style` đổi font, cỡ chữ, `lineHeight`, `letterSpacing` và `textAlign` của một text có sẵn. Nếu font không có, nó dùng style gần nhất hoặc Inter và báo lại trong kết quả.
- **Image fill tối đa 4096 px.** Figma vẫn giới hạn như vậy, nhưng giờ `set_image_fill` tự thu nhỏ file PNG và JPEG lớn hơn trên server trước, giữ nguyên tỉ lệ, và báo cả kích thước gốc lẫn kích thước đã gửi. GIF và WEBP trên 4096 px thì vẫn phải thu nhỏ trước.
- **Tọa độ của `move_node` và `set_parent` từng tính theo parent.** Thêm `absolute: true` thì x và y là tọa độ trên trang, kể cả bên trong các frame lồng nhau.
- **`clone_node` từng giữ bản clone trong parent của bản gốc**, nên nếu bản gốc nằm trong group template thì bản clone biến mất vào group đó. Giờ `clone_node` nhận `parentId` (một frame hoặc ID của một trang) cùng x và y, nên bản clone nằm ngay chỗ bạn muốn.
- **`create_text` không có `parentId` từng rơi vào trang nào đang mở.** Giờ `create_text`, `create_rectangle` và `create_frame` nhận `pageId`, và kết quả luôn ghi rõ node nằm ở trang nào.
- **Không đổi màu theo từng đoạn chữ.** Wordmark hai màu ("Sub" màu navy #153591, "clip" màu xanh ngọc #26C9D5) từng là hai layer text trong một group. Giờ nó là một layer text và một lệnh gọi `set_text_range_fill` với danh sách `ranges`.
- **Không gắn link vào chữ được.** Giờ `set_hyperlink` gắn một URL vào layer text (hoặc một đoạn trong đó). Nhờ vậy khối của từng app trên bảng có link tới project video sửa được của nó.

Các thay đổi này cần MCP server và plugin Figma mới từ [bản phát hành mới nhất](https://github.com/proSamik/claude-code-figma-free-mcp-server-plugin/releases/latest), nên hãy khởi động lại server và chạy lại plugin sau khi cập nhật.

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

Để chụp chính các screenshot, mình khuyên dùng [Mirror Howl](https://github.com/proSamik/mirror-howl), app Mac mã nguồn mở của mình để chia sẻ và điều khiển iPhone, iPad hoặc điện thoại Android thật, và mở nó cho agent qua MCP. Lấy app Mac từ [bản phát hành mới nhất trên GitHub](https://github.com/proSamik/mirror-howl/releases/latest) và app iPhone, iPad từ [bản beta công khai trên TestFlight](https://testflight.apple.com/join/3zDd4t7f). Khi đã kết nối, agent tự làm được cả vòng chụp:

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

### Ba app nữa, cùng một pipeline

Sau Viral Captions, mình chạy đúng các bước đó cho thêm ba app nữa của mình: cùng kiểu layer trong Figma, ảnh chụp thật, làm sạch 9:41, và bàn tay AI ở slide bìa. Mỗi app có tông màu và tiêu đề riêng, và chỉ nói những gì app thật sự làm được.

| App | Thiết bị | Tiêu đề (dòng 1 / dòng 2) |
|---|---|---|
| AI Video Editor | iPhone, iPad | Edit videos with AI / just say what you want; Edit on a timeline / trim, layer and arrange; Animated captions / pick a style, see it live; Style captions / fonts, colors and size; Motion graphics / add them to any video; Motion templates / product demos, titles and more |
| Mirror Howl | iPhone, iPad | Your iPhone / on your Mac's screen; Share your screen / live on your Mac; Your camera / as your Mac's webcam; Control it / from your Mac; Send files / to and from your Mac; Stays on your / local network |
| Panda Stream | Chỉ iPad | Your iPad / is the streaming studio; Five scenes / one tap to switch; Auto-zoom clicks / or follow the cursor; Magnify any detail / with a lens on the cursor; Any camera / Mac, iPhone, webcam or iPad; Light on your Mac / the iPad mixes the show |

![Sáu screenshot iPhone App Store của AI Video Editor xếp thành một hàng trên nền gradient từ trắng sang xanh: bìa với một bàn tay cầm iPhone và "Edit videos with AI, just say what you want"; "Edit on a timeline, trim, layer and arrange" với timeline bật ra; "Animated captions, pick a style, see it live" với các thẻ style caption; "Style captions, fonts, colors and size" với danh sách font; "Motion graphics, add them to any video" với panel motion graphics; và "Motion templates, product demos, titles and more" với thư viện template.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-video-editor-iphone-set-20261213.webp)

![Sáu screenshot iPad App Store của AI Video Editor xếp hai hàng ba cái: bìa với hai bàn tay cầm iPad đang hiện trình sửa với avatar AI, rồi các slide timeline, animated captions, style caption, motion graphics và motion templates, mỗi slide có tiêu đề hai dòng phía trên một màn hình iPad thật.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-video-editor-ipad-set-20261213.webp)

![Sáu screenshot iPhone App Store của Mirror Howl xếp thành một hàng trên nền gradient xám nhạt: bìa với một bàn tay cầm iPhone và "Your iPhone on your Mac's screen"; "Share your screen live on your Mac"; "Your camera as your Mac's webcam"; "Control it from your Mac"; "Send files to and from your Mac"; và "Stays on your local network", mỗi slide có một màn hình Mirror Howl thật và một thẻ bật ra.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/mirror-howl-iphone-set-20261213.webp)

![Sáu screenshot iPad App Store của Mirror Howl xếp hai hàng ba cái, ở dark mode trên nền gradient xám nhạt: bìa với hai bàn tay cầm iPad và "Your iPad on your Mac's screen", rồi chia sẻ màn hình với ứng dụng Calculator được mirror bật ra, camera, điều khiển, gửi file và chỉ chạy trong mạng nội bộ.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/mirror-howl-ipad-set-20261213.webp)

![Sáu screenshot iPad App Store của Panda Stream xếp hai hàng ba cái trên nền gradient xám nhạt: bìa với hai bàn tay cầm iPad và "Your iPad is the streaming studio", rồi "Five scenes, one tap to switch", "Auto-zoom clicks or follow the cursor", "Magnify any detail with a lens on the cursor", "Any camera, Mac, iPhone, webcam or iPad" và "Light on your Mac, the iPad mixes the show", mỗi slide hiện studio của Panda Stream với màn hình Mac và avatar AI làm camera.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/panda-stream-ipad-set-20261213.webp)

Mirror Howl và Panda Stream là mã nguồn mở. Muốn thử: Mirror Howl từ [GitHub releases](https://github.com/proSamik/mirror-howl/releases/latest) và [bản beta TestFlight](https://testflight.apple.com/join/3zDd4t7f), Panda Stream từ [GitHub releases](https://github.com/proSamik/panda-stream/releases/latest) và [bản beta TestFlight](https://testflight.apple.com/join/Yv1tAyzA).

## Bước 6: Lên kế hoạch cho video header và video search results

Header trang sản phẩm và search results asset có thể là ảnh tĩnh hoặc một video ngắn. Mình làm video cho cả bốn app: header 6 giây ở 3840x1646 và video search results 5 giây ở 1920x1280. Viral Captions lên trước với header ảnh tĩnh và một video search; khi ba app còn lại đã có video header, header ảnh tĩnh của nó cũng được thay bằng video.

### Cho thấy kết quả, không phải UI

Quy tắc giúp mấy video này hiệu quả: **cho thấy thứ app tạo ra, không phải các màn hình của app.** Bản đầu tiên của mình cho AI Video Editor, Mirror Howl và Panda Stream là "thẻ UI", tức screenshot app đóng khung trôi trên nền gradient. Mình loại cả ba. Screenshot đã cho thấy UI ngay bên dưới, cách hai lần cuộn; header và ô search là chỗ người ta quyết định có muốn kết quả đó hay không. Vì vậy giờ mỗi video cho thấy kết quả đã hoàn thiện: clip có caption và motion graphics cho AI Video Editor, một desktop Mac nơi agent điều khiển điện thoại cho Mirror Howl, các khung hình livestream cho Panda Stream, và các style caption cho Viral Captions.

### Kích thước và định dạng

| | Video header | Video search results |
|---|---|---|
| Kích thước | 3840x1646 | 1920x1280 (3:2; tối đa 3840x2560) |
| Độ dài | khoảng 6 s | 5 s (cho phép 5 đến 30 s) |
| Frame rate | 30 fps | 30 fps |
| Codec | H.264, yuv420p | H.264, yuv420p |
| Âm thanh | Không có track âm thanh (`ffmpeg -an`) | Không có track âm thanh (`ffmpeg -an`) |
| Phải luôn hiển thị | Vùng an toàn: x 1097 đến 2743, y 493 đến 1154 | Vùng an toàn 2168x1030 tại x 836, y 765 ở 3840x2560 |

Header bị cắt trên màn hình hẹp, nên tên app, tiêu đề và thứ bạn muốn người ta thấy phải nằm trong vùng an toàn (1646x661 ở giữa). Mọi thứ bên ngoài là trang trí, có thể biến mất. Cả hai video đều phát không tiếng, nên mình bỏ hẳn track âm thanh thay vì gửi kèm một track im lặng.

### Chỉ dùng nội dung thật

Mọi pixel trong các video này đều đến từ thứ có thật: ảnh chụp app thật, preview template thật và bản export thật từ AI Video Editor, bố cục scene thật của Panda Stream, và cùng avatar AI ở Bước 5 là người duy nhất. Không có người từ kho ảnh, không có UI app do AI tạo, không có tính năng app không có, và không có giá.

### Bốn kết quả

Viral Captions chạm vào chữ "tap", rồi các style caption của nó lần lượt xuất hiện; video search của nó là bức tường style caption:

![Video header của Viral Captions, dạng động: logo Subclip và "Add viral captions in one tap" bắt đầu ở giữa trong khi một bàn tay chỉ 3D màu vàng chạm vào chữ "tap" kèm một vòng sóng; phần chữ trượt lên trên, bảy video kiểu caption dọc của các creator lần lượt xuất hiện từ trái sang phải ("building with Subclip", "If your videos", "feel boring", "Dynamic Captions" ở thẻ giữa lớn hơn, "moments people REMEMBER", "right captions can", "that already look good feel native"), và cuối cùng tất cả các thẻ cùng lóe sáng với một nhịp phóng to nhẹ rồi trở lại.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/viral-captions-header-video-20261213.webp)

![Video search results của Viral Captions, dạng động: logo Subclip và "Add viral captions in one tap" đứng yên ở trên, còn bảy cột thẻ style caption thật cuộn bên dưới, các cột xen kẽ chạy lên và xuống, trong một vòng lặp 5 giây liền mạch.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/viral-captions-search-video-20261213.webp)

AI Video Editor cho thấy một prompt đang được gõ và video đã sửa mà nó tạo ra:

![Video header của AI Video Editor, dạng động: icon app, "AI Video Editor" và tagline "Edit videos with AI, just say what you want" ở trên, bên dưới là một hàng bảy thẻ dọc (một biểu đồ tròn, người phụ nữ avatar AI mặc áo len màu mù tạt có caption, một biểu đồ tăng trưởng, các motion graphics như "4 HOOK MISTAKES" với hình vẽ cái móc và một lộ trình đánh số). Một thanh prompt gõ "Add captions and a punchy title", và thẻ ở giữa có thêm tiêu đề "my little SECRET" cùng caption hiện từng chữ.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-video-editor-header-video-20261213.webp)

![Video search results của AI Video Editor, dạng động: icon app và "Edit videos with AI, just say what you want" ở bên trái; bên phải là một thẻ lớn của avatar AI giữa một thẻ biểu đồ và một thẻ "4 HOOK MISTAKES". Bên dưới, một thanh prompt gõ "Add captions and a punchy title", nút gửi chuyển thành dấu tích, và thẻ avatar phóng to nhẹ khi tiêu đề "my little SECRET" cùng các caption "I add captions" và "in one tap" hiện ra.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-video-editor-search-video-20261213.webp)

Mirror Howl cho thấy một agent trên Mac điều khiển thiết bị thật:

![Video header của Mirror Howl, dạng động: một iPhone bên trái hiện avatar AI, icon Mirror Howl cùng "Your iPhone and iPad live on your Mac's screen" ở giữa, và một desktop Mac bên phải với cửa sổ webcam, một panel agent có các dòng log tự gõ ra, và ứng dụng Calculator của iPad được mirror. Agent bấm 9, nhân, 8 và bằng để màn hình hiện 72, rồi con trỏ chuột bấm AC, và một tấm ảnh bay từ iPhone vào thư mục Mirror Howl trên Mac.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/mirror-howl-header-video-20261213.webp)

![Video search results của Mirror Howl, dạng động: iPhone với avatar AI bên trái, thương hiệu Mirror Howl và "Your iPhone and iPad live on your Mac's screen", và một desktop Mac nơi con trỏ bấm 9, nhân, 8 và bằng trên Calculator được mirror để hiện 72, rồi AC, trong khi một tấm ảnh bay từ iPhone vào thư mục Mirror Howl của Mac.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/mirror-howl-search-video-20261213.webp)

Panda Stream cho thấy các livestream mà iPad tạo ra:

![Video header của Panda Stream, dạng động: icon Panda Stream và "Your iPad is the streaming studio" ở trên, bên dưới là một hàng năm khung hình livestream: một cảnh quay camera avatar AI, một scene đặt cạnh nhau màn hình Mac và camera, một stream lớn ở giữa chuyển qua lại giữa các scene picture-in-picture, toàn màn hình, camera và "Be right back" với auto-zoom khi click và một kính lúp, và một thẻ "Be right back" ở ngoài cùng bên phải.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/panda-stream-header-video-20261213.webp)

![Video search results của Panda Stream, dạng động: icon Panda Stream, "Your iPad" chữ lớn và "is the streaming studio" bên trái; bên phải là hai cột thẻ livestream có huy hiệu LIVE màu đỏ cuộn lên không ngừng: màn hình Mac có camera ở góc, các scene đặt cạnh nhau, cận cảnh avatar AI, một kính lúp trên màn hình Mac và các thẻ "Be right back".](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/panda-stream-search-video-20261213.webp)

Mỗi video cũng có bản MP4 nhỏ nếu bạn muốn xem từng frame: AI Video Editor [header](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-video-editor-header-video-20261213.mp4) và [search](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-video-editor-search-video-20261213.mp4), Mirror Howl [header](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/mirror-howl-header-video-20261213.mp4) và [search](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/mirror-howl-search-video-20261213.mp4), Panda Stream [header](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/panda-stream-header-video-20261213.mp4) và [search](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/panda-stream-search-video-20261213.mp4), và Viral Captions [header](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/viral-captions-header-video-20261213.mp4) và [search](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/viral-captions-search-video-20261213.mp4).

### Mở chúng dưới dạng project sửa được

Video header và video search results của mỗi app cũng là một project [Subclip](subclip:inline-showcase-projects) sửa được, mỗi composition HyperFrames là một layer riêng, nên bạn có thể mở một project, đổi tiêu đề hoặc thay một thẻ, rồi export bản của riêng mình:

- [Viral Captions](https://www.subclip.app/showcase/o66Hn37)
- [AI Video Editor](https://www.subclip.app/showcase/1QjBf6T)
- [Mirror Howl](https://www.subclip.app/showcase/A1PvV3N)
- [Panda Stream](https://www.subclip.app/showcase/EhfTAfV)

## Bước 7: Dựng video bằng HyperFrames

HyperFrames biến một trang HTML có GSAP timeline đang tạm dừng thành video: nó tua timeline tới từng frame, chụp màn hình, rồi encode các frame lại. Vì frame nào cũng được tính từ thời gian, mỗi lần render đều cho kết quả giống hệt nhau, và cùng file đó mở được trong trình duyệt để xem nhanh.

### Tạo project

```bash
npx hyperframes init search --example blank --non-interactive
cd search
# put your real captures, clips and icon in assets/, then edit index.html
npx hyperframes preview        # optional: scrub it in the studio
```

### Khung sườn của composition

Đây là một `index.html` đã cắt gọn nhưng chạy được cho video search results 1920x1280 dài 5 giây: một gốc composition với các thuộc tính thời gian, một video clip có thời gian riêng, và một GSAP timeline tạm dừng được đăng ký trên `window.__timelines`. Tween nào cũng quay về điểm xuất phát trước khi kết thúc, nên video lặp được. Với header, đổi kích thước thành 3840x1646 và thời lượng thành 6.

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1920, height=1280" />
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { width: 1920px; height: 1280px; overflow: hidden; background: #fdfeff; }
      #root { position: relative; width: 1920px; height: 1280px; overflow: hidden; font-family: "Inter", system-ui, sans-serif; }
      #brand { position: absolute; left: 130px; top: 452px; font-size: 50px; font-weight: 600; color: #0b0b0d; }
      #line1 { position: absolute; left: 130px; top: 590px; font-size: 74px; color: #0b0b0d; white-space: nowrap; }
      .card { position: absolute; width: 330px; height: 587px; border-radius: 28px; overflow: hidden;
        border: 3px solid rgba(255, 255, 255, 0.92); box-shadow: 0 28px 60px rgba(42, 63, 102, 0.26); }
      .card video { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="5" data-width="1920" data-height="1280">
      <div id="brand">My App</div>
      <div id="line1">The result, in one line</div>
      <div id="hero" class="card" style="left: 1150px; top: 300px">
        <video id="hero-v" class="clip" src="assets/result.mp4" muted playsinline
               data-start="0" data-duration="5" data-track-index="1"></video>
      </div>
    </div>
    <script>
      const D = 5;
      const tl = gsap.timeline({ paused: true });
      // drift down and back up: at t = D the card is exactly where it was at t = 0
      tl.fromTo("#hero", { y: 0 }, { y: 14, duration: D / 2, ease: "sine.inOut", immediateRender: false }, 0)
        .to("#hero", { y: 0, duration: D / 2, ease: "sine.inOut" }, D / 2);
      tl.set({}, {}, D); // pin the timeline length to the composition length
      window.__timelines = window.__timelines || {};
      window.__timelines["main"] = tl;
    </script>
  </body>
</html>
```

Những phần HyperFrames dựa vào: `data-composition-id`, `data-start`, `data-duration`, `data-width` và `data-height` trên gốc; `data-start`, `data-duration` (và tùy chọn `data-media-start`) trên mỗi clip `<video>`, thứ HyperFrames tự tua từng frame (mỗi `<video>` cần có `id`, nếu không nó sẽ render ra hình đứng yên); và một timeline được tạo ở trạng thái `paused` rồi đăng ký dưới ID của composition. Đừng gọi `tl.play()` và đừng dùng `setTimeout` hay CSS animation: thứ gì không do timeline điều khiển sẽ không có trong bản render.

### Cho video lặp liền mạch

App Store phát lặp các video này, nên frame cuối phải nối liền vào frame đầu. Ba quy tắc là đủ:

1. **Tween nào cũng quay về điểm xuất phát trước khi kết thúc.** Thẻ trôi xuống thì trôi lên lại; zoom vào thì zoom ra; chữ đã hiện thì phải biến mất (hoặc về lại trạng thái t = 0) trước `D`.
2. **Cuộn đúng một chu kỳ.** Một cột lặp nội dung sau mỗi `P` pixel thì di chuyển đúng `P` trong `D` giây với `ease: "none"`, nên frame ở `D` bằng frame ở 0. Sơ đồ bên dưới là bức tường của Viral Captions: một bộ 2 thẻ, 880 px mỗi 5 s.
3. **Video trong thẻ crossfade về đúng frame đầu của nó.** Clip tự nó không lặp ở 5 s, nên mình đặt một bản sao đè lên trong 0.5 s cuối, bắt đầu sớm hơn 0.5 s trong nguồn, rồi cho nó hiện dần. Tại `D` bản sao hiện đúng frame mà clip chính hiện ở 0.

![Sơ đồ: vì sao video search 5 s lặp liền mạch. Tại t = 0 s một cột ở y = 0. Tại t = 2.5 s nó đã di chuyển 440 px, một thẻ, theo đường tuyến tính. Tại t = 5.0 s nó đã di chuyển 880 px, một bộ 2 thẻ. Vì vậy frame 5.0 s trông y hệt frame 0 s, và vòng lặp bắt đầu lại từ 0 s. Bảy cột, mỗi cột lặp 2 style caption; bước thẻ 440 px, một bộ 880 px; cột chẵn chạy lên, cột lẻ chạy xuống, ease "none", thời lượng 5 s.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/seamless-loop-timing-20261213.webp)

Mẹo crossfade cho một clip trong header 6 giây:

```html
<div id="c0" class="card">
  <video id="c0-v" class="clip" src="assets/avatar.mp4" muted playsinline
         data-start="0" data-duration="6" data-media-start="0.9"></video>
  <!-- the same clip, 0.5 s earlier in the source, on top for the last 0.5 s -->
  <div id="c0-xw" style="position: absolute; inset: 0; opacity: 0">
    <video id="c0-x" class="clip" src="assets/avatar.mp4" muted playsinline
           data-start="5.5" data-duration="0.5" data-media-start="0.4"></video>
  </div>
</div>
<script>
  // at t = 6 the copy shows source time 0.4 + 0.5 = 0.9 s, the frame the main clip shows at t = 0
  tl.fromTo("#c0-xw", { opacity: 0 }, { opacity: 1, duration: 0.5, ease: "none", immediateRender: false }, 5.5);
</script>
```

### Mẫu 1: prompt được gõ, rồi kết quả đã sửa hiện ra

Toàn bộ lời chào hàng của AI Video Editor là "cứ nói bạn muốn gì", nên video search cho thấy đúng điều đó: một thanh prompt gõ "Add captions and a punchy title", nút gửi được bấm, và thẻ phía trên biến thành video đã sửa, có tiêu đề và caption hiện từng chữ. Mỗi ký tự là một span riêng, hiện ra theo timeline; kết quả đến ngay sau lần gửi.

```js
// <div id="pp-typed"></div> sits inside the prompt bar
const PROMPT = "Add captions and a punchy title";
document.getElementById("pp-typed").innerHTML = [...PROMPT]
  .map((c, i) => `<span id="pp-c${i}" style="opacity:0">${c === " " ? "&#160;" : c}</span>`).join("");

const T0 = 0.25, T1 = 1.27, SEND = 1.42, BACK = 4.35;
[...PROMPT].forEach((_, i) => tl.fromTo("#pp-c" + i, { opacity: 0 },
  { opacity: 1, duration: 0.01, immediateRender: false }, T0 + (T1 - T0) * i / PROMPT.length));

tl.fromTo("#pp-send", { scale: 1 }, { scale: 0.84, duration: 0.09, ease: "power2.in", immediateRender: false }, SEND)
  .to("#pp-send", { scale: 1, duration: 0.25, ease: "back.out(3)" }, SEND + 0.09);

// the result: the card pushes in a little and the title lands
tl.fromTo("#hero-zoom", { scale: 1 }, { scale: 1.1, duration: 0.6, ease: "power3.out", immediateRender: false }, SEND + 0.13);
tl.fromTo("#hero-title", { opacity: 0 }, { opacity: 1, duration: 0.35, ease: "power3.out", immediateRender: false }, SEND + 0.33);

// back to the empty prompt and the plain card before the loop ends
tl.to("#hero-zoom", { scale: 1, duration: 0.6, ease: "power2.inOut" }, BACK);
tl.to(["#pp-typed", "#hero-title"], { opacity: 0, duration: 0.25 }, BACK);
```

Header dùng cùng nhịp đó trên một hàng bảy thẻ, mỗi thẻ là một preview template thật hoặc một bản export thật: biểu đồ, "4 HOOK MISTAKES", một lộ trình và avatar.

### Mẫu 2: caption và pill không bao giờ che mặt

Ở đây caption chính là sản phẩm, nên chúng phải trông như output thật của app, và một caption đè lên miệng ai đó thì trông như bị lỗi. Mình kiểm tra khuôn mặt nằm ở đâu trong từng clip nguồn rồi đặt chữ xung quanh: caption ở một phần ba dưới, dưới cằm; nhãn tiêu đề phía trên đầu; pill prompt nằm dưới thẻ, không đè lên.

```css
.cap   { position: absolute; left: 6%; right: 6%; top: 67%; text-align: center; } /* under the chin */
.title { position: absolute; left: 7%; top: 4%; }                                   /* above the head */
#pill  { position: absolute; left: 50%; top: calc(100% + 24px); transform: translateX(-50%); } /* under the card */
```

Nếu khuôn mặt di chuyển trong một clip, hãy kiểm tra vài frame bằng `npx hyperframes snapshot` và dời chữ cho riêng clip đó, thay vì chọn một vị trí cho cả video.

### Mẫu 3: cắt cứng giữa các dòng caption

Các dòng caption chuyển bằng cắt cứng: dòng cũ biến mất đúng frame dòng tiếp theo bắt đầu, giống cách caption hoạt động trong một bản export thật. Crossfade hai dòng caption làm cả hai không đọc được trong vài frame. Các chữ trong một dòng vẫn bật ra đúng thời điểm được nói, lấy từ bản chép lời của clip avatar.

```js
const pages = [
  { id: "#p0", start: 2.0, end: 3.45, words: [2.0, 2.0, 2.04, 2.76, 2.82, 3.0] }, // "I add captions to every video"
  { id: "#p1", start: 3.45, end: 5.3, words: [3.45, 3.57, 3.81] },               // "in one tap"
];
pages.forEach((p, k) => {
  tl.fromTo(p.id, { opacity: 0 }, { opacity: 1, duration: 0.01, immediateRender: false }, p.start);
  p.words.forEach((t, j) => tl.fromTo(`${p.id}-w${j}`, { opacity: 0, y: 10 },
    { opacity: 1, y: 0, duration: 0.12, ease: "power2.out", immediateRender: false }, t));
  if (k < pages.length - 1) tl.set(p.id, { opacity: 0 }, p.end); // hard cut to the next line
  else tl.to(p.id, { opacity: 0, duration: 0.25 }, p.end);       // the last line clears before the loop
});
```

### Mẫu 4: cuộn dọc không dứt các thẻ kết quả

Video search của Panda Stream là hai cột khung hình livestream cuộn lên mãi. Mỗi cột có 9 thẻ thuộc 3 loại (picture in picture có zoom bám theo, đặt cạnh nhau, "Be right back" ở một cột; kính lúp, camera, màn hình có zoom khi click ở cột kia), nên nội dung lặp lại sau mỗi 3 thẻ. Mỗi khung hình stream được dựng lại từ hình học scene thật của app với ảnh chụp Mac thật và avatar làm camera, kể cả hiệu ứng zoom lò xo và crossfade 300 ms của chính app. Composition được dựng ở 3840x2560 và thu về 1920x1280 ở cuối, nhờ vậy chữ nhỏ trong các khung hình vẫn sắc nét.

```js
// one card is 630 px tall plus a 56 px gap; the content repeats every 3 cards
const CH = 630, GAP = 56, PITCH = CH + GAP, PERIOD = 3 * PITCH; // 2058 px
const D = 5, yA = -120, yB = yA - PERIOD / 2;                    // column B runs half a period ahead
tl.fromTo("#colA", { y: yA }, { y: yA - PERIOD, duration: D, ease: "none" }, 0);
tl.fromTo("#colB", { y: yB }, { y: yB - PERIOD, duration: D, ease: "none" }, 0);
```

Cho mỗi cột nhiều thẻ hơn chiều cao hiển thị cần, kể cả sau khi đã di chuyển trọn một chu kỳ (ở đây là 9 thẻ cho 3 loại), nếu không sẽ hở một khoảng trống ở dưới gần cuối vòng lặp. Một CSS mask làm mờ các cột ở trên và dưới sẽ che chỗ thẻ đi vào và đi ra.

### Mẫu 5: một cảnh desktop nơi agent điều khiển thiết bị

Lời chào hàng của Mirror Howl là "iPhone và iPad của bạn hiện trực tiếp trên màn hình Mac", và kết quả thuyết phục nhất là một agent dùng chính điều đó. Header cho thấy một iPhone, và một desktop Mac với ứng dụng Calculator của iPad được mirror: một panel agent gõ ra từng bước trong khi các phím tương ứng nháy sáng và màn hình chuyển thành 9, rồi 72; sau đó chuột tiếp quản và bấm AC; và một tấm ảnh bay từ iPhone vào thư mục Mirror Howl trên Mac. Tất cả được dựng từ ảnh chụp thật của các cửa sổ app; chỉ có thời gian là được dàn dựng.

```js
function press(flash, t, show, hide) {   // a key flashes; the display swaps digits
  tl.fromTo(flash, { opacity: 0 }, { opacity: 0.38, duration: 0.06, immediateRender: false }, t)
    .to(flash, { opacity: 0, duration: 0.3, ease: "power1.out" }, t + 0.1);
  if (show) tl.set(show, { opacity: 1 }, t + 0.05);
  if (hide) tl.set(hide, { opacity: 0 }, t + 0.05);
}
const line = (id, t) => tl.fromTo(id, { opacity: 0, x: -6 }, { opacity: 1, x: 0, duration: 0.25, immediateRender: false }, t);

// the agent drives the iPad: 9 x 8 =
line("#l2", 1.0); press("#f9", 1.08, "#d9", "#d0");
line("#l3", 1.4); press("#fx", 1.48);
line("#l4", 1.8); press("#f8", 1.88, "#d8", "#d9");
line("#l5", 2.2); press("#feq", 2.28, "#d72", "#d8");

// then you take over with the mouse: AC puts the display back to 0, the t = 0 state
tl.to("#cursor", { x: 3041, y: 910, duration: 0.55, ease: "power2.inOut" }, 3.85);
press("#fac", 4.45, "#d0", "#d72");
tl.to("#cursor", { x: 3220, y: 1203, duration: 0.7, ease: "power2.inOut" }, 4.65);
tl.to(["#l2", "#l3", "#l4", "#l5"], { opacity: 0, duration: 0.45 }, 4.9);
```

Bấm AC ở cuối không chỉ là một nhịp đẹp: chính nó đưa màn hình về trạng thái của frame đầu, nên vòng lặp nối liền.

### Mẫu 6: chạm, rồi các thẻ lần lượt xuất hiện, rồi lóe sáng

Header của Viral Captions kể "in one tap" thành một câu chuyện nhỏ. Trong giây đầu tiên, logo và tiêu đề nằm ở giữa, và một bàn tay chạm vào chữ "tap" kèm một vòng sóng. Sau đó phần chữ trượt lên trên cùng, bảy video caption lần lượt xuất hiện từ trái sang phải, và cuối cùng tất cả các thẻ cùng lóe sáng với một nhịp phóng to nhẹ rồi trở lại. Đây là một câu chuyện chứ không phải vòng lặp liền mạch: khi App Store phát lại, nó bắt đầu lại từ cú chạm.

Phác thảo đã cắt gọn của timeline (không phải source chính xác của layer):

```js
const CARDS = ["#c0", "#c1", "#c2", "#c3", "#c4", "#c5", "#c6"]; // left to right
tl.fromTo("#hand", { scale: 1 }, { scale: 0.9, duration: 0.12, yoyo: true, repeat: 1, immediateRender: false }, 0.5);
tl.fromTo("#ripple", { scale: 0.6, opacity: 0.8 }, { scale: 1.6, opacity: 0, duration: 0.5, immediateRender: false }, 0.6);
tl.to("#hand", { opacity: 0, duration: 0.2 }, 1.0);
tl.to("#title", { y: -340, duration: 0.6, ease: "power3.inOut" }, 1.0);             // text glides to the top
CARDS.forEach((c, i) => tl.fromTo(c, { opacity: 0, y: 60, scale: 0.92 },           // cards arrive one by one
  { opacity: 1, y: 0, scale: 1, duration: 0.45, ease: "power3.out", immediateRender: false }, 1.5 + i * 0.25));
tl.to(CARDS, { scale: 1.04, duration: 0.3, ease: "sine.out" }, 4.9)                 // shine together
  .to(CARDS, { scale: 1, duration: 0.4, ease: "sine.inOut" }, 5.2);
tl.fromTo(CARDS.map((c) => c + " .sheen"), { x: "-120%" }, { x: "220%", duration: 0.7, ease: "power2.inOut", immediateRender: false }, 4.9);
tl.set({}, {}, 6);
```

Mình dựng nó bằng cách sửa layer HyperFrames bên trong [project Viral Captions](https://www.subclip.app/showcase/o66Hn37) đã chia sẻ, có kích thước 3840x2160, render ở 4K rồi cắt dải header ở giữa ra:

```bash
ffmpeg -i render-4k.mp4 -vf crop=3840:1646:0:257 -an -c:v libx264 -preset slow -crf 16 \
  -pix_fmt yuv420p -movflags +faststart header-video-3840x1646.mp4
```

### Lặp lại theo phản hồi

Không cái nào đúng ngay từ lần đầu. Các vòng phản hồi, mỗi vòng chỉ một dòng:

- "Thẻ UI": bị loại, chỉ dùng kết quả (ở trên).
- Thẻ to hơn.
- Một tagline trong header, không chỉ tên app: "Edit videos with AI, just say what you want", "Your iPhone and iPad live on your Mac's screen", "Your iPad is the streaming studio".
- Không để khoảng trắng trống bên trái. Bố cục nào chừa một dải trống đều được cân lại để nội dung lấp đầy khung hình.
- Với Viral Captions: đầu tiên là một thẻ hero ở bên phải, rồi một carousel ngang, rồi mới tới cuộn dọc; sau đó thêm "dời chữ lên" và "dùng wordmark nhiều màu".

Xem các frame sau mỗi vòng (`npx hyperframes snapshot --at 0,1,2.5,4`) thay vì render cả video.

### Kiểm tra, render và encode

```bash
npx hyperframes check --json                     # lint, runtime and layout checks in one gate
npx hyperframes snapshot --at 0,1.5,3,4.5        # look at stills before rendering
npx hyperframes render -q delivery -f 30 -o render.mp4

# App Store file: H.264, yuv420p, no audio track
ffmpeg -i render.mp4 -an -c:v libx264 -preset slow -crf 16 -pix_fmt yuv420p \
  -movflags +faststart search-results-video-1920x1280.mp4

# Built at 2x (Panda Stream's 3840x2560 search composition)? Scale it on the way
ffmpeg -i render.mp4 -vf scale=1920:1280:flags=lanczos -an -c:v libx264 -preset slow -crf 16 \
  -pix_fmt yuv420p -movflags +faststart search-results-video-1920x1280.mp4

# Confirm what you ship
ffprobe -v error -show_entries stream=codec_type,codec_name,width,height,r_frame_rate,pix_fmt:format=duration \
  -of compact search-results-video-1920x1280.mp4
```

Dòng `ffprobe` phải in ra một video stream (h264, đúng kích thước của bạn, 30/1, yuv420p), không có audio stream, và thời lượng đúng 5.000000 (hoặc 6.000000 với header).

Bước check đánh dấu chữ "clip" màu xanh ngọc trong wordmark Subclip vì độ tương phản thấp (khoảng 2:1 trên nền trắng). Mình cố ý giữ nguyên vì đó là màu thương hiệu, và chữ cũng to. Cảnh báo kiểu này bạn nên tự quyết; đừng để agent lặng lẽ "sửa" thương hiệu của bạn.

### Kiểm tra vòng lặp bằng con số

Đặt frame đầu và frame cuối cạnh nhau, rồi đo. Trước hết là chính composition: frame ở 0 và frame ở `D` phải là cùng một hình.

```bash
npx hyperframes snapshot --at 0,5 --no-end -o loopchk
ffmpeg -i loopchk/frame-00-at-0s.png -i loopchk/frame-01-at-5s.png \
  -lavfi "[0]split[a][b];[1]split[c][d];[a][c]ssim;[b][d]psnr" -f null - 2>&1 | grep -E "SSIM|PSNR"
```

Sau đó là file đã render, frame đầu so với frame cuối:

```bash
F=search-results-video-1920x1280.mp4
N=$(ffprobe -v error -count_frames -select_streams v -show_entries stream=nb_read_frames -of csv=p=0 "$F")
ffmpeg -v error -y -i "$F" -vf "select=eq(n\,0)" -frames:v 1 first.png
ffmpeg -v error -y -i "$F" -vf "select=eq(n\,$((N-1)))" -frames:v 1 last.png
ffmpeg -i first.png -i last.png \
  -lavfi "[0]split[a][b];[1]split[c][d];[a][c]ssim;[b][d]psnr" -f null - 2>&1 | grep -E "SSIM|PSNR"
```

Kết quả của mình: ảnh tĩnh 0 s và 5 s của Panda Stream đạt SSIM 0.987 và PSNR 38 dB (khác biệt duy nhất là các clip avatar đang chạy trong ô camera). Với file đã render, frame đầu so với frame cuối: header của Mirror Howl 0.997 và 44 dB, video search của nó 0.991 và 39 dB. Frame cuối nằm trước điểm lặp một frame, nên không bao giờ giống hệt, và một đoạn cuộn nhanh sẽ cho điểm thấp hơn ở phép thử thứ hai này kể cả khi vòng lặp hoàn hảo; khi đó hãy tin phép thử bằng snapshot và tự nhìn cặp ảnh. Một vòng lặp bị lỗi, như một thẻ kết thúc lệch 40 px hay chữ không bao giờ biến mất, sẽ hiện ra thành một mức tụt rõ rệt và nhìn là thấy ngay.

## Bước 8: Upload qua UI hoặc qua API

Bạn có thể upload tất cả bằng cách kéo file vào App Store Connect, hoặc bằng App Store Connect API. Mình dùng API để agent làm được cho cả bốn app, nhưng dưới đây có cả hai cách. Script đầy đủ, với từng request, nằm trong [hướng dẫn App Store Connect API cho screenshot, header và search asset](/blogs/app-store-connect-api-screenshots-header-search-assets).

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

Ba app còn lại cũng làm y như vậy. Khi mình làm lại slide về sau, script xóa các screenshot trong set của display type đó trước, rồi upload các PNG trong thư mục theo thứ tự tên, nên tên file (`01-cover.png`, `02-...`) quyết định thứ tự trên store.

### Header và video search results trên web UI

Trên cùng trang version trong App Store Connect thời iOS 27 có một phần creative asset, và một Asset Library ở thanh bên của app. Upload ảnh (hoặc video) header và ảnh hoặc video search results ở đó, rồi lưu. Chúng được duyệt cùng với version.

### Header và video search results bằng API

Hai thứ này đi qua **App Asset Library**, không qua screenshot set. Mình tìm ra các endpoint trong OpenAPI spec của App Store Connect (phiên bản 4.6.1), vì các trang docs render bằng JavaScript và chỉ trả về tiêu đề cho agent. Luồng xử lý cho một file:

1. `GET /v1/apps/{id}/assetLibrary` để lấy thư viện của app.
2. `POST /v1/appAssetLibraryVideos` (hoặc `/v1/appAssetLibraryImages` cho ảnh tĩnh) với `category: "CREATIVE_ASSETS"`, tên file, kích thước và một `referenceName`.
3. `PUT` từng phần lên URL tương ứng trong `uploadOperations`, rồi `PATCH` asset với `uploaded: true`.
4. Poll cho đến khi trạng thái rời khỏi `AWAITING_UPLOAD` và `UPLOAD_COMPLETE`. Của mình thành `PREPARE_FOR_SUBMISSION`; `FAILED` thì đi kèm `stateDetails`.
5. `POST /v1/appAssetLibraryPlacements` với `placementType` là `PRODUCT_PAGE_HEADER_ASSET` hoặc `APP_STORE_SEARCH_RESULTS_ASSET` trên `appStoreVersionLocalization` en-US của version.

**Thay** một video header hoặc video search đã gắn trước đó cần thêm một bước. Mỗi localization chỉ giữ một placement cho mỗi loại, nên hãy liệt kê các placement của nó trước rồi xóa cái cũ cùng loại: `GET /v1/appStoreVersionLocalizations/{id}/placements`, rồi `DELETE /v1/appAssetLibraryPlacements/{id}`. Asset cũ vẫn nằm trong thư viện; chỉ placement của nó bị gỡ.

**Một chỗ dễ vấp:** `referenceName` không dùng lại được. Lần upload thứ hai của mình trùng tên với lần đầu nên bị từ chối, vì vậy hãy đặt tên mới cho mỗi lần upload, ví dụ kèm version và ngày hoặc "v2".

Đây là script mình đã chạy cho cả bốn app, viết lại cho dùng chung. Nó tìm version iOS nháp của app, thay mọi placement cùng loại đang có trên localization en-US, upload file và gắn nó vào:

```js
// asc-asset.cjs: upload a header or search results video (or image) and place it on the draft version
// usage: node asc-asset.cjs <bundleId> <file.mp4|png> <PRODUCT_PAGE_HEADER_ASSET|APP_STORE_SEARCH_RESULTS_ASSET> "<new reference name>"
// env: ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_PATH (path to the AuthKey .p8, kept outside the repo)
const crypto = require("crypto"), fs = require("fs"), path = require("path");

function jwt() {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const head = b64({ alg: "ES256", kid: process.env.ASC_KEY_ID, typ: "JWT" });
  const body = b64({ iss: process.env.ASC_ISSUER_ID, iat: now, exp: now + 1100, aud: "appstoreconnect-v1" });
  const sig = crypto.sign("sha256", Buffer.from(head + "." + body),
    { key: fs.readFileSync(process.env.ASC_KEY_PATH), dsaEncoding: "ieee-p1363" });
  return `${head}.${body}.${sig.toString("base64url")}`;
}
const TOKEN = jwt();
async function api(method, url, body) {
  const res = await fetch("https://api.appstoreconnect.apple.com" + url, {
    method, headers: { Authorization: "Bearer " + TOKEN, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${url} ${res.status} ${text.slice(0, 500)}`);
  return text ? JSON.parse(text) : {};
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const [bundleId, file, placementType, referenceName] = process.argv.slice(2);

(async () => {
  // the draft iOS version and its en-US localization
  const app = (await api("GET", `/v1/apps?filter[bundleId]=${bundleId}`)).data[0];
  const version = (await api("GET", `/v1/apps/${app.id}/appStoreVersions?limit=10`)).data
    .find((v) => v.attributes.platform === "IOS" && v.attributes.appStoreState === "PREPARE_FOR_SUBMISSION");
  const loc = (await api("GET", `/v1/appStoreVersions/${version.id}/appStoreVersionLocalizations`)).data
    .find((l) => l.attributes.locale === "en-US");
  const lib = (await api("GET", `/v1/apps/${app.id}/assetLibrary`)).data;

  // replace: remove this localization's existing placement of the same type
  const old = (await api("GET", `/v1/appStoreVersionLocalizations/${loc.id}/placements?limit=50`)).data
    .filter((p) => p.attributes.placementType === placementType);
  for (const p of old) {
    await api("DELETE", `/v1/appAssetLibraryPlacements/${p.id}`);
    console.log("removed old placement", p.id);
  }

  // create the asset (video or image) with a new reference name
  const isVideo = /\.(mp4|mov)$/i.test(file);
  const T = isVideo ? "appAssetLibraryVideos" : "appAssetLibraryImages";
  const buf = fs.readFileSync(file);
  const asset = (await api("POST", `/v1/${T}`, { data: {
    type: T,
    attributes: { category: "CREATIVE_ASSETS", fileName: path.basename(file), fileSize: buf.length, referenceName },
    relationships: { assetLibrary: { data: { type: "appAssetLibraries", id: lib.id } } },
  } })).data;

  // upload the parts, then commit
  for (const op of asset.attributes.uploadOperations || []) {
    const res = await fetch(op.url, {
      method: op.method,
      headers: Object.fromEntries((op.requestHeaders || []).map((h) => [h.name, h.value])),
      body: buf.subarray(op.offset, op.offset + op.length),
    });
    if (!res.ok) throw new Error("part " + res.status);
  }
  await api("PATCH", `/v1/${T}/${asset.id}`, { data: { type: T, id: asset.id, attributes: { uploaded: true } } });

  // poll until Apple has processed it (up to 6 minutes)
  let a;
  for (let i = 0; i < 60; i++) {
    await sleep(6000);
    a = (await api("GET", `/v1/${T}/${asset.id}`)).data;
    if (!["AWAITING_UPLOAD", "UPLOAD_COMPLETE"].includes(a.attributes.state)) break;
  }
  console.log(path.basename(file), "asset", a.attributes.state, JSON.stringify(a.attributes.stateDetails || []));
  if (a.attributes.state === "FAILED") process.exit(2);

  // place it on the localization
  const p = (await api("POST", "/v1/appAssetLibraryPlacements", { data: {
    type: "appAssetLibraryPlacements",
    attributes: { placementType },
    relationships: {
      [isVideo ? "video" : "image"]: { data: { type: T, id: asset.id } },
      appStoreVersionLocalization: { data: { type: "appStoreVersionLocalizations", id: loc.id } },
    },
  } })).data;
  console.log("placement", p.attributes.placementType, p.attributes.state);
})().catch((e) => { console.error(e.message); process.exit(1); });
```

Chạy một lần cho mỗi file:

```bash
export ASC_KEY_ID=MY_KEY_ID ASC_ISSUER_ID=MY_ISSUER_ID
export ASC_KEY_PATH=~/.appstoreconnect/private_keys/AuthKey_MY_KEY_ID.p8
node asc-asset.cjs com.example.myapp header-video-3840x1646.mp4 PRODUCT_PAGE_HEADER_ASSET "My App 1.0 header v2"
node asc-asset.cjs com.example.myapp search-results-video-1920x1280.mp4 APP_STORE_SEARCH_RESULTS_ASSET "My App 1.0 search results v2"
```

Mọi placement đều trả về `ACTIVE`, và các video nằm ở `PREPARE_FOR_SUBMISSION` cho đến khi version được gửi duyệt. Các placement type khác trong spec gồm `APP_SCREENSHOT`, `APP_PREVIEW`, `SEARCH_RESULTS_ADS_ASSET`, `TODAY_TAB_ADS_ASSET` và các asset cho in-app event. Bài hướng dẫn đi kèm, [hướng dẫn App Store Connect API cho screenshot, header và search asset](/blogs/app-store-connect-api-screenshots-header-search-assets), đi sâu hơn: các trạng thái bạn sẽ gặp, phần còn lại của thư viện, và cách đọc spec. Để gửi duyệt cả một version qua API, hãy xem [ra mắt app iOS bằng App Store Connect API và một agent](/blogs/launch-ios-app-app-store-connect-api-agent).

Trong phiên này không có gì được gửi duyệt. Mọi thứ nằm chờ trong bản nháp 2.0 cho đến khi mình tự gửi.

## Những điểm lắt léo khi gửi duyệt

Làm phần hình ảnh mất một ngày. Chuẩn bị bốn app (Viral Captions, AI Video Editor, Mirror Howl và Panda Stream) để gửi App Review vào ngày 14 tháng 12 năm 2026 mất thêm một ngày nữa với nhiều chỗ sửa nhỏ. Dưới đây là từng chỗ, kèm cách đã sửa. Các lệnh gọi API đằng sau, kèm script, nằm trong [hướng dẫn App Store Connect API](/blogs/app-store-connect-api-screenshots-header-search-assets).

### Media Manager cũng cần một bộ iPhone 6.1"

Media Manager mới trong App Store Connect hiện ô "iPhone with Dynamic Island (medium display)" là trống khi bạn chỉ upload bộ 6.7" (`APP_IPHONE_67`). Mình resize chính các slide đó về 1179x2556 và upload dưới dạng `APP_IPHONE_61`:

```bash
mkdir -p iphone-61
for f in iphone/*.png; do
  magick "$f" -resize 1179x2556! -alpha off "iphone-61/$(basename "$f")"
done
```

Sau đó asset library hiện các nhóm placement `IPHONE_DYNAMIC_ISLAND_MEDIUM_PROFILE`, `IPHONE_DYNAMIC_ISLAND_LARGE_PROFILE` và `IPAD_13_PROFILE`. Display type mới chưa có screenshot set nào, nên script thay thế phải tạo set khi nó chưa có thay vì giả định là nó đã tồn tại. App chỉ dành cho iPad (`TARGETED_DEVICE_FAMILY = 2`, như Panda Stream) có thể để trống các tab iPhone.

### TestFlight: build nào cũng cần beta review riêng

- Mỗi build cần được Beta App Review duyệt riêng. Một build cũ đã được duyệt không áp dụng sang build mới, và dù sao build TestFlight cũng hết hạn sau 90 ngày.
- `POST /v1/betaAppReviewSubmissions` trả về `422 ENTITY_UNPROCESSABLE` kèm "Please try again later" mà không nói lý do. Mình đã kiểm tra các nguyên nhân thường gặp: "What to Test" bị trống ở một build, nên mình đã điền vào; email feedback và thông tin liên hệ đã có; `usesNonExemptEncryption` là false; và các build được làm bằng Xcode bản release. Nó vẫn từ chối.
- Giao diện web mới không có nút Submit trên trang nhóm TestFlight. Hãy kiểm tra xem có banner thỏa thuận (agreement) nào đang chờ không trước, rồi gửi trong App Store Connect, nơi hiện lý do thật thay vì chỉ một lỗi 422 trơn.

### Support URL, marketing URL và What's New

- **Support URL không được là link `mailto:`.** Lệnh PATCH trả về 409. Hãy đặt một mục Support có email hỗ trợ của bạn trên một trang thật (mình thêm `#support` vào trang GitHub Pages của từng app) và trỏ Support URL vào đó. Marketing URL có thể là một trang khác; của mình là các trang project trên prosamik.com.
- **Không đặt được What's New cho version đầu tiên 1.0.** `whatsNew` trả về `409 STATE_ERROR`. Để trống cho đến bản cập nhật đầu tiên.

### Các trường cần điền trước khi Add for Review

App Store Connect đòi tất cả những thứ này trước khi Add for Review, và API đặt được từng cái:

- `copyright` trên App Store version.
- Category chính và category phụ trong app info. Nếu category phụ đang giữ đúng category bạn muốn làm category chính, bạn sẽ gặp "You may not select the same category twice", nên hãy đổi category phụ trước.
- `contentRightsDeclaration` trên app.
- Toàn bộ khai báo age rating. Nó có khoảng 26 câu hỏi, và app mới bắt đầu với phần lớn câu hỏi chưa được trả lời.
- Thông tin liên hệ cho review và ghi chú cho App Review. Mình chép thông tin liên hệ từ phần beta review details của app trên TestFlight.

### App Privacy chỉ làm được trên web UI

Các câu trả lời App Privacy không đặt được bằng API, nên hãy làm trong App Store Connect:

- App không có analytics và không có server: "Data Not Collected".
- App có PostHog: Email, User ID, Product Interaction và Diagnostics cho mục "Analytics", cộng thêm Coarse Location (từ GeoIP) và Device ID (install ID của analytics). Tất cả đều liên kết với người dùng, không cái nào dùng để tracking.
- Mỗi loại dữ liệu được publish riêng khi bạn hoàn tất hộp thoại của nó. Không có một lần publish chung ở cuối.
- Với mình, thêm một mục đích (purpose) vào loại dữ liệu đã lưu làm "Linked to user" bị đổi lại thành No. Cuối cùng hãy mở lại từng loại và kiểm tra.

### Ghi chú review cho app cần app đi kèm

Mirror Howl cần Mirror Howl for Mac, và tính năng điều khiển cần Developer Mode của iOS 27. Reviewer không biết điều đó sẽ từ chối app, nên phần ghi chú App Review nói rõ:

- cách lấy app Mac (link đến GitHub releases);
- cách test, từng bước;
- app iOS chỉ dùng public API, và việc điều khiển đến từ các developer device service của macOS, chính là những service mà Xcode dùng;
- mọi thứ khác đều chạy được mà không cần Developer Mode.

Ghi chú của Panda Stream giải thích nơi tải sender cho Mac và cách ghép đôi (pair), và rằng việc lên live là tùy chọn vì nó cần stream key.

### Checklist rủi ro khi review

Trước khi gửi, mình rà từng app để tìm những thứ hay khiến app bị từ chối:

- **Gói truy cập có thời hạn bán dưới dạng consumable.** Quyền truy cập có hết hạn nên là subscription hoặc non-renewing subscription.
- **Thương hiệu của đối thủ trong keyword**, ví dụ "tiktok editor". Hãy bỏ chúng đi.
- **"Beta" hoặc TestFlight trong mô tả App Store.** Trang app trên store mô tả app đã phát hành.
- **Code GPL hoặc AGPL** trong bản build App Store. Kiểm tra license của chính bạn và của mọi dependency.
- **Sign in with Apple** khi app có đăng nhập bằng Google.
- **Xóa tài khoản** ngay trong app khi app có tài khoản.
- **Restore Purchases** khi app bán bất cứ thứ gì.

### Hai bug của chính mình

**Video HyperFrames bị đứng hình trong bản export của Subclip.** Một video bên trong layer HyperFrames hiện frame đầu tiên suốt cả clip. Renderer chỉ lấy frame video từ địa chỉ HTTPS công khai, trong khi media của project được đưa cho nó dưới dạng địa chỉ `127.0.0.1`. Một đường capture thứ hai, dùng cho export từng đoạn và ảnh tĩnh `view_frame`, thì hoàn toàn không chèn frame video. Bản sửa, nằm trong code AI Editor và sẽ có trong bản build app tiếp theo, link video của project vào thư mục render dưới dạng file local và dùng video frame injector của engine HyperFrames. Bên trong một layer HyperFrames, media của project được tham chiếu như sau:

```html
<video id="hero-v" class="clip" src="subclip-media://asset/<ASSET_ID>" muted playsinline
       data-start="0" data-duration="5" data-track-index="1"></video>
```

Một project Subclip được chia sẻ chỉ phát video trên trang showcase khi nó có một bản export đầy đủ đã hoàn tất của version hiện tại. Sau khi sửa, hãy export lại để trang có video của version hiện tại.

**Editor iOS làm tròn độ dài project lên thành số giây chẵn.** Một clip kết thúc ở 12.03 s cho ra project 13 s. Giờ độ dài luôn bằng điểm kết thúc của item cuối cùng, tăng ngay khi bạn kéo, và trở về đúng chỗ khi bạn thả. Dù video của bạn được làm bằng gì, hãy kiểm tra độ dài thật trước khi upload: dòng `ffprobe` ở Bước 7 in ra con số đó.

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
| Lần upload header hoặc search thứ hai với cùng `referenceName` bị từ chối | Reference name trong asset library không dùng lại được | Đặt `referenceName` mới cho mỗi lần upload (thêm "v2" hoặc ngày) |
| Video header hoặc search mới cần thay cái đã gắn | Localization đã có một placement cùng loại | `GET /v1/appStoreVersionLocalizations/{id}/placements`, `DELETE /v1/appAssetLibraryPlacements/{id}` của placement cùng loại, rồi gắn asset mới |
| Thấy giật khi video lặp lại | Có tween không quay về điểm xuất phát, hoặc đoạn cuộn di chuyển nhiều hơn hay ít hơn một chu kỳ | Kết thúc mọi tween ở chỗ nó bắt đầu, cuộn đúng một chu kỳ với `ease: "none"`, và so ảnh tĩnh ở 0 s với ở cuối |
| Clip trong thẻ bị giật ở điểm lặp | Clip không ở frame đầu khi kết thúc | Crossfade một bản sao đè lên trong 0.5 s cuối để nó dừng đúng ở frame đầu |
| Bản đầu tiên của ba video bị loại | Chúng cho thấy UI của app, không phải thứ app làm ra | Cho thấy kết quả: video hoàn chỉnh, livestream, một thiết bị đang được điều khiển |
| Media Manager hiện ô iPhone 6.1" là trống | Chỉ upload bộ 6.7" (`APP_IPHONE_67`) | Upload bản 1179x2556 dưới dạng `APP_IPHONE_61`, tạo set nếu chưa có |
| `POST /v1/betaAppReviewSubmissions` trả về 422 "Please try again later" | Không có lý do; trong trường hợp của mình không phải do What to Test trống, thông tin liên hệ hay encryption | Kiểm tra banner thỏa thuận đang chờ, rồi gửi trong App Store Connect để xem lý do thật |
| Lưu Support URL trả về 409 | Link `mailto:` không được chấp nhận | Trỏ nó vào một trang thật có mục Support |
| Đặt What's New trả về `409 STATE_ERROR` | Version là bản đầu tiên của app, 1.0 | Bỏ qua What's New cho đến bản cập nhật đầu tiên |
| "You may not select the same category twice" | Category phụ đang giữ category bạn muốn làm category chính | Đổi category phụ trước, rồi đến category chính |
| "Linked to user" lại thành No trong App Privacy | Thêm purpose vào loại dữ liệu đã lưu làm nó bị reset | Mở lại từng loại dữ liệu ở cuối và đặt lại |
| Video trong layer HyperFrames đứng ở frame đầu trong bản export Subclip | Các bản build app cũ đưa media của project cho renderer dưới dạng địa chỉ `127.0.0.1` | Cập nhật app; tham chiếu media bằng `subclip-media://asset/<id>` |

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

Trong lần chạy này: screenshot iPhone 1290x2796 (bộ 6.9 inch), screenshot iPad 2732x2048 cho bộ 13 inch, header 3840x1646 (video 6 giây cho cả bốn app; Viral Captions lúc đầu dùng PNG) với nội dung chính nằm trong vùng an toàn tại x 1097 đến 2743, y 493 đến 1154, và video search results tỉ lệ 3:2 ở 1920x1280 (tối đa 3840x2560). Các video là H.264, yuv420p, 30 fps, không có track âm thanh. Hãy kiểm tra danh sách hiện tại trong App Store Connect trước khi export, vì Apple hay thay đổi nó.

### Người và bàn tay do AI tạo có được phép dùng trong screenshot App Store không?

Mình dùng người và bàn tay do AI tạo, còn màn hình họ cầm là app thật. Điều quan trọng là UI app hiển thị phải thật và caption không được quảng cáo những tính năng app không có. Đừng giới thiệu người do AI tạo như khách hàng thật hay lời chứng thực.

### Ảnh header và search results asset khác nhau thế nào?

Header là ảnh (hoặc video) rộng ở đầu trang sản phẩm iOS 27, ở đây là 3840x1646. Search results asset là ảnh hoặc video tỉ lệ 3:2 hiện ra khi app của bạn xuất hiện trong kết quả tìm kiếm App Store. Chúng là hai lần upload riêng với hai placement riêng, và cả hai đều được duyệt cùng version.

### Video search results được dài bao lâu, và có cần âm thanh không?

5 đến 30 giây, ở 30 hoặc 60 fps. Nó phát không tiếng, nên video của mình hoàn toàn không có track âm thanh (`ffmpeg -an`). Mỗi video search results dài đúng 5 giây và mỗi video header khoảng 6 giây, ở 30 fps, được dựng để lặp không bị giật.

### App Store Connect API có upload được header và video search results không?

Được. Chúng đi qua App Asset Library: tạo một asset ảnh hoặc video trong thư viện với một `referenceName` mới, upload dữ liệu, rồi tạo một placement loại `PRODUCT_PAGE_HEADER_ASSET` hoặc `APP_STORE_SEARCH_RESULTS_ASSET` trên localization của version. Muốn thay một cái, hãy xóa placement cũ cùng loại trước. Của mình trả về `ACTIVE`.

### Nên upload bao nhiêu screenshot?

Mình dùng 6 cái cho mỗi thiết bị: một slide bìa với lời hứa chính, rồi mỗi slide một tính năng. Apple cho tối đa 10 cái mỗi kích thước màn hình. Upload kích thước iPhone lớn nhất thì Apple sẽ thu nhỏ cho các iPhone nhỏ hơn, đó là lý do mình xóa bộ 6.5 inch cũ. Media Manager mới vẫn hiện ô 6.1 inch "iPhone with Dynamic Island (medium display)" là trống, nên mình upload thêm bản 1179x2556 dưới dạng `APP_IPHONE_61`.

### App Store Connect cần gì trước khi Add for Review hoạt động?

Ngoài screenshot và một build: copyright, một category chính và một category phụ, khai báo content rights, toàn bộ bảng câu hỏi age rating, thông tin liên hệ cho review kèm ghi chú, một Support URL là trang web thật (không phải `mailto:`), và các câu trả lời App Privacy. Tất cả trừ App Privacy đều đặt được bằng App Store Connect API; App Privacy chỉ làm được trên web UI.

### Có bỏ qua Figma và tạo slide trực tiếp được không?

Được, nhưng giữ Figma trong quy trình nghĩa là slide nào cũng vẫn sửa tay được. Có MCP, agent lo phần dàn trang lặp đi lặp lại, còn bạn vẫn sửa một tiêu đề trong mười giây.

## Bước tiếp theo

Nếu bạn muốn làm screenshot mà không cần agent, hãy bắt đầu với [tạo screenshot App Store bằng tay trong Figma](/blogs/how-to-create-app-store-screenshots-figma). Còn nếu đi đường agent, hãy thiết lập Figma theo [hướng dẫn làm mockup bằng Figma MCP](/blogs/design-app-mockups-figma-ai-agent-mcp), cài [Mirror Howl](/projects/mirror-howl) để lấy màn hình thật ([bản phát hành mới nhất](https://github.com/proSamik/mirror-howl/releases/latest), [TestFlight](https://testflight.apple.com/join/3zDd4t7f)), dựng video bằng HyperFrames hoặc bắt đầu từ một trong các [project showcase sửa được](https://www.subclip.app/showcase/1QjBf6T), và dùng [hướng dẫn App Store Connect API](/blogs/app-store-connect-api-screenshots-header-search-assets) cho các script upload. Khi đã sẵn sàng gửi duyệt, [ra mắt app iOS bằng App Store Connect API](/blogs/launch-ios-app-app-store-connect-api-agent) lo phần còn lại của việc phát hành.
