---
title: Cách thiết kế mockup app trong Figma bằng AI agent (Talk to Figma MCP)
seoTitle: Thiết kế mockup app trong Figma bằng AI agent (MCP)
description: Cho Claude Code thiết kế mockup iPhone trong Figma qua Talk to Figma MCP: channel, section, image fill, tự kiểm tra bằng export, sub-agent, giới hạn plugin.
category: MCP server
publishedAt: 2026-12-01T02:10:46+05:30
updatedAt: 2026-12-01T06:18:44+05:30
order: 110
readTime: 17 min
primaryKeyword: figma mcp claude code
keywords: [figma mcp claude code, talk to figma mcp, ai tạo mockup figma, figma mcp design, claude code figma, figma mcp set_image_fill, figma mcp export ảnh, mockup onboarding app bằng ai, giới hạn figma mcp, ai agent thiết kế ui figma]
related: [figma-mcp-server-linux-vps-headless, how-to-create-app-store-screenshots-figma, claude-mcp-add-claude-code-scopes, generate-app-icon-codex-cli-figma]
subclipBlurb: Subclip là trình edit video bằng AI mà các mockup này được thiết kế cho. App iPhone và Viral Captions của nó dùng những màn hình do agent dựng trong Figma.
rankizzBlurb: Rankizz theo dõi xem bài hướng dẫn về Figma và AI design của bạn có lên top Google và được AI search trích dẫn không, có web app, REST API và MCP server.
---

AI agent có thể thiết kế màn hình app thật trong Figma: frame, text, ảnh và flow mà bạn mở ra sửa được và giao cho developer. Đọc xong bài này, bạn sẽ biết cách cài với Claude Code và MCP server Talk to Figma miễn phí, cách để agent không phá file dùng chung, cách nó tự kiểm tra việc mình làm, và chỗ nào plugin hết đường.

Mình viết dựa trên hai đợt thiết kế trong file Figma cho các app iPhone của mình. Claude Code dựng flow onboarding cho AI Video Editor by Subclip, rồi sau đó một sub-agent thiết kế 16 màn hình cho Viral Captions v2. Cả hai lần đều qua nhiều vòng mình chỉnh lại, và chính những lần chỉnh đó hóa ra lại hữu ích nhất, nên mình ghi hết ở dưới.

![The Viral Captions v2 section in Figma, built by an AI agent: eight onboarding screens on the top row (welcome, where you post, caption style, spoken language, your look, sign in, paywall, Photos primer) and the core app on the bottom row (home, import, captions editor, export on iPhone, cloud render and done), each with a one-line caption above it.](https://cdn.prosamik.com/blogs/design-app-mockups-figma-ai-agent-mcp/viral-captions-v2-figma-section-20261201b.webp)

## Vì sao nên thiết kế với agent

- **Nhanh ở những phần nhàm chán.** Mười hai frame iPhone đồng bộ với copy thật, giá thật và trạng thái thật chỉ tốn một lần chạy sub-agent, không phải cả ngày kéo thả hình chữ nhật.
- **Thiết kế vẫn sửa được.** Khác với trình tạo ảnh, kết quả là các layer Figma. Mình tự sửa một chữ hay đổi một tấm ảnh được.
- **Agent biết code.** Nó đọc các file SwiftUI và bảng giá của app trước khi vẽ, nên mockup khớp với những gì app làm được.
- **Review ngay chỗ mình vẫn làm việc.** Mọi phương án, flow và vòng icon đều nằm trong cùng một file Figma, mình duyệt hoặc loại ngay ở đó trước khi code thay đổi.

Đổi lại: gu của agent khá chung chung cho đến khi bạn chỉnh, và plugin có giới hạn thật (font, hiệu ứng, quản lý file). Hãy tính trước vài vòng review.

## Trả lời nhanh

1. Cài Talk to Figma MCP server và plugin Figma của nó ([bản fork miễn phí của mình](https://github.com/proSamik/claude-code-figma-free-mcp-server-plugin)), thêm server vào Claude Code bằng `claude mcp add -s user`, rồi chạy plugin trong một file design nhẹ.
2. Đưa cho agent tên channel của plugin và bảo nó gọi `join_channel` trước.
3. Nói rõ chỗ nó được làm việc: một section mới ở vị trí cố định, và những section có sẵn nào tuyệt đối không được di chuyển.
4. Để nó dựng frame bằng `create_frame`, `create_text` và `set_image_fill` (nhận đường dẫn file local), dùng asset thật mà bạn chỉ cho nó.
5. Bắt nó export từng frame bằng `export_node_as_image` và xem PNG trước khi báo cáo.
6. Review trong Figma, ghi các chỉnh sửa của bạn thành quy tắc, rồi chạy vòng tiếp theo.

## Môi trường mình chạy

| Mục | Giá trị |
|---|---|
| Agent | Claude Code trên macOS, thêm sub-agent cho các job thiết kế dài |
| MCP server | Talk to Figma ([bản fork miễn phí của mình](https://github.com/proSamik/claude-code-figma-free-mcp-server-plugin) từ [cursor-talk-to-figma-mcp](https://github.com/grab/cursor-talk-to-figma-mcp), chạy bằng Bun), stdio, user scope |
| Figma | App Figma desktop, plugin chạy trong file |
| File | Một file design, mỗi dự án một section, cuối cùng cao khoảng 20.000 px |
| Frame | iPhone 393 x 852 |
| Asset | Logo app, thumbnail preset caption thật, icon thương hiệu render ra PNG |

## Bước 1: Kết nối agent với Figma

Cách cài Talk to Figma gồm ba phần: một MCP server do agent khởi chạy, một WebSocket relay nhỏ, và một plugin Figma thực thi lệnh trong file đang mở. Khi kết nối, plugin hiện một tên channel, và agent phải vào channel đó trước khi gọi bất cứ lệnh nào khác.

```bash
claude mcp add -s user TalkToFigma -- bun run /path/to/claude-code-figma-free-mcp-server-plugin/dist/server.js
```

Sau đó trong phiên làm việc với agent:

```text
Join the Figma channel <channel-name>, then call get_document_info and tell me the
page name and the top-level sections. Don't change anything yet.
```

Tên channel đổi mỗi lần bạn mở lại plugin. Khi các lệnh bắt đầu lỗi `Request to Figma timed out` sau khi bạn mở lại plugin, nghĩa là agent vẫn đang ở channel cũ. Hãy đưa cho nó tên mới. Về scope và cách kiểm tra server đã load chưa, xem [thêm MCP server vào Claude Code](/blogs/claude-mcp-add-claude-code-scopes). Nếu muốn chạy Figma và plugin trên server 24/7, xem [cách cài Figma MCP headless](/blogs/figma-mcp-server-linux-vps-headless).

## Bước 2: Bắt đầu bằng file nhẹ, đừng ôm cả đống template

Lần thử đầu tiên của mình là trong bản copy của một file cộng đồng có hơn 500 template screenshot App Store. Agent gọi `get_node_info` để lấy chi tiết một frame template lớn, và plugin bị đơ. Sau đó đến `get_pages` cũng timeout, vào lại channel cũng không giúp được gì.

Cách sửa là tạo một file design mới, trống, và mở lại plugin. Từ đó mọi thứ đều nhanh. Hai bài học:

- **Giữ file làm việc nhẹ.** Các instance lồng nhau nặng khiến việc đọc chậm đến mức plugin đứng. Chỉ copy những frame bạn cần.
- **Đừng để agent đọc node lớn một cách mù quáng.** Gọi `get_document_info` trước, rồi `get_node_info` trên các node nhỏ, cụ thể.

Plugin cũng không tạo hay đổi tên file được. Agent đã mở file mới bằng cách điều khiển app Figma trên máy Mac của mình, và sau đó nhờ mình đổi tên file bằng tay.

## Bước 3: Cho agent một section và danh sách cấm đụng vào

Trên một board dùng chung, chỉ dẫn quan trọng nhất là chỗ nào không được đụng. Mọi brief mình viết từ ngày đầu tiên đều mở đầu như thế này:

```text
Existing top-level content: do not edit or move any of it. NEVER move section
4:766 "App icon options". Put everything you make inside ONE new section named
"6 Viral Captions v2: onboarding and core flow", at about x=0, y=15400, below
everything else. Size it to fit. Coordinates inside the section are relative.
```

Quy tắc này đến từ một sự cố thật. Một agent thêm một hàng icon vào section "App icon options", section phình ra đè lên các frame khác, và nó bị di chuyển bằng code để lấy chỗ. Mình phải kéo tay nó về chỗ mình muốn rồi bảo Claude ghi nhớ, và nó thành một quy tắc lưu trong memory: **thêm hàng vào bên trong section do người dùng đặt và chỉ tăng chiều cao của nó, không bao giờ gọi `move_node` lên nó**. Các agent sau đọc quy tắc đó và chỉ resize section thay vì di chuyển.

## Bước 4: Dựng bằng asset thật

Plugin tạo được frame, hình chữ nhật, text và section, đặt được fill, stroke, bo góc, auto layout và padding, và fill một node bằng ảnh. Cái cuối cùng chính là thứ làm mockup trông thật. `set_image_fill` nhận đường dẫn file local, nên agent có thể thả vào bất kỳ file PNG hay JPG nào trên ổ đĩa:

```json
{ "nodeId": "<frame-id>", "imagePath": "/path/to/assets/preset-bold-clean.jpg" }
```

Sub-agent thiết kế Viral Captions v2 dựng mỗi màn hình như sau:

1. `create_frame` cho màn hình 393 x 852 bên trong section.
2. `create_frame` hoặc `create_rectangle` làm phần tử con với `parentId`, cho card, nút và chỗ đặt ảnh.
3. `create_text` cho mọi label, với copy thật.
4. `set_image_fill` cho ảnh, logo và icon.
5. `clone_node` trên một màn hình đã xong để làm điểm xuất phát cho màn tiếp theo, giữ lề và thang chữ nhất quán.

**Icon phải là ảnh.** Figma không có SF Symbols và plugin không import được SVG. Sub-agent lấy logo thương hiệu từ simple-icons và icon giao diện từ Lucide (cả hai đều có giấy phép mở), render ra PNG bằng Chrome headless rồi fill vào các frame nhỏ. Chữ G của Google và logo Apple trên các nút đăng nhập cũng làm theo cách đó.

![Three Viral Captions v2 onboarding screens from the Figma file: the welcome screen with three 9:16 caption preset cards, the Subclip logo and the headline "Captions people stop for."; the "Where do you post?" screen with a compact two-column grid of real TikTok, Instagram, Shorts, YouTube, LinkedIn, X, Facebook and Snapchat marks; and the "Pick your caption style" screen with six real preset thumbnails such as Bold Clean, Spotlight and Kinetic Yellow.](https://cdn.prosamik.com/blogs/design-app-mockups-figma-ai-agent-mcp/vc2-onboarding-screens-20261201.webp)

## Bước 5: Bắt agent tự kiểm tra frame của nó

Kết quả của tool chỉ cho biết một node đã được tạo, không cho biết nó có đẹp không. Brief nào của mình cũng kết thúc bằng quy tắc này:

```text
After building, export each frame with export_node_as_image (scale about 0.5),
look at the PNG, and fix overlaps, cut-off text and spacing before you report.
```

Cách này bắt được lỗi thật. Ở màn hình editor đầu tiên, bản export cho thấy label của thanh công cụ dính vào home indicator, và có một dải chữ burned-in ở dưới ảnh tĩnh của video. Ở một lượt khác, một màn hình đã âm thầm mất các phần tử con của thanh chip và bàn phím, và chỉ có bản export mới lộ ra những container rỗng. Agent đã dựng lại chúng.

Có một điểm kỳ quặc của Figma đáng biết. Sau khi `set_image_fill` mới trên cùng một node, Figma vẫn render ảnh cũ dù plugin báo image hash mới. Một node khác có cùng hash lại hiện ảnh mới. Cách sửa là fill một hình chữ nhật mới, đặt nó ở cùng layer index rồi xóa cái cũ.

## Bước 6: Vẽ flow thành board có nhánh

Với onboarding, một hàng màn hình là chưa đủ. Mình muốn thấy chuyện gì xảy ra sau mỗi lựa chọn. Connector thật chỉ có trong FigJam, nên `set_default_connector` lỗi với "No connector found in the current page". Agent vẽ mũi tên bằng các frame mỏng 4 px kèm text label cho từng lựa chọn ("Subclip AI", "Claude / ChatGPT", "Own API key", "Not now").

![Diagram in Figma of the AI Video Editor onboarding as a branching flow: welcome, what will you make, permissions and "How should AI edit for you?" in a row, then three labelled branches. Subclip AI goes straight to the home screen; Claude or ChatGPT goes to a connect screen, the pass screen, sign-in and an email code; own API key goes to a key screen and then home. The email field is blurred.](https://cdn.prosamik.com/blogs/design-app-mockups-figma-ai-agent-mcp/onboarding-branching-flow-20261201b.webp)

Bản đầu tiên có chữ "arrow" lơ lửng trên mọi đường. Figma hiện tên frame trên canvas, và frame mũi tên nào cũng tên là "arrow". Xóa trống các tên đó là board sạch ngay.

Cái board còn làm thay đổi cả sản phẩm. Nhìn các nhánh, mình nhận ra đăng nhập không nên nằm ngay sau màn quyền truy cập, và chọn Subclip AI nên vào thẳng editor, còn màn pass và màn email chỉ xuất hiện khi gửi prompt đầu tiên. Chỉ nhìn danh sách màn hình thì mình sẽ không bao giờ ra được quyết định này.

## Layer sửa được hay màn hình render sẵn

Có lần mình yêu cầu 24 màn hình ở cả theme tối và sáng. Dựng khoảng 2.000 layer qua các lệnh plugin là không khả thi, nên agent dựng màn hình trong một bộ HTML, render ra PNG bằng Chrome headless rồi đặt vào dưới dạng image fill. Cách đó nhanh, nhưng các frame chỉ là ảnh phẳng.

| Cách làm | Tốt cho | Yếu ở |
|---|---|---|
| Layer sửa được qua plugin | Màn hình cuối cùng bạn sẽ chỉnh trong Figma, handoff | Chậm với hàng chục màn hình phức tạp; ít font và hiệu ứng |
| Bộ HTML render ra PNG, đặt vào Figma | Nhiều màn hình, hai theme từ một color token, khám phá nhanh | Không sửa được một chữ trong Figma; phải đổi HTML rồi render lại |

Quy tắc của mình bây giờ: khám phá bằng màn hình render sẵn, rồi dựng hướng đã chọn thành layer sửa được.

## Những lần mình chỉnh, viết thành quy tắc

Đây là các chỉnh sửa của mình qua cả hai job. Giờ chúng nằm trong mọi design brief mình viết, vì agent hay lặp lại đúng những lỗi này.

| Agent đã làm gì | Mình nói gì | Quy tắc |
|---|---|---|
| Dùng ảnh tĩnh của mình từ video test làm "creator" trong mọi frame | Đừng dùng ảnh của tôi | Không dùng ảnh cá nhân. Dùng asset thật của sản phẩm hoặc người có giấy phép rõ ràng hay do AI tạo |
| Chuyển sang ảnh stock chung chung, rồi sang avatar do AI tạo | Dùng thumbnail preset caption thật của mình | Ưu tiên asset của chính sản phẩm, vì chúng cho thấy tính năng thật |
| Vẽ logo các nền tảng bằng hình glyph đơn giản | Logo sai, thiết kế dở | Dùng logo thương hiệu thật, render ra ảnh |
| Viết label kiểu "Subclip AI · Claude · Own key" | Bỏ dấu chấm giữa các từ đi, nhìn như AI viết | Không dùng dấu chấm giữa; dùng xuống dòng, dấu phẩy hoặc chip riêng |
| Trải bộ chọn nền tảng ra một danh sách dài | Làm cho gọn lại | Lưới hai cột và khoảng cách sát cho các bộ chọn |
| Hiện badge pass ngay màn hình đầu tiên | Đừng hiện pass ở cửa vào | Không paywall hay đăng nhập trước khi người dùng làm gì cả |
| Dùng logo placeholder | Dùng đúng logo Subclip | Chỉ dùng file logo thật |

Sub-agent áp dụng đợt chỉnh cuối bằng cách quét cả 176 text node tìm dấu chấm giữa, thay mọi image fill dùng ảnh của mình và export lại từng frame. Nó cũng tự báo cáo những chỗ nó tự quyết ("Recommended" trên 30-Day Pass, số liệu ví dụ bịa như "260 credits"), giúp việc review nhanh hơn.

## Giới hạn của plugin

| Giới hạn | Chuyện gì xảy ra | Cách xử lý |
|---|---|---|
| Font | Mọi thứ ra font Inter; plugin không chọn được họ font khác | Cho font đặc biệt hiện qua ảnh (thumbnail preset mang các kiểu serif) |
| Gradient, blur, xoay | Không có trong các tool | Fill phẳng, hoặc render hiệu ứng ra PNG |
| Bo góc riêng từng góc | Bản plugin này không hỗ trợ | Bo đều; để frame cha cắt các góc |
| Connector | Chỉ có trong FigJam | Frame mỏng làm đường, text label, để trống tên frame |
| File | Không tạo hay đổi tên file được | Làm tay, hoặc điều khiển app Figma |
| File nặng | Đọc `get_node_info` lớn có thể làm đơ plugin | Làm việc trong file nhẹ; mở lại plugin và vào lại channel |
| Import SVG | Không | Render SVG ra PNG rồi dùng `set_image_fill` |

## Dùng sub-agent cho job thiết kế dài

Thiết kế Viral Captions v2 chạy trong một sub-agent trong lúc mình code phần đăng nhập ở phiên chính. Nhờ vậy hàng trăm lệnh Figma không chiếm context chính của mình. Các chỉnh sửa tới chỗ nó dưới dạng tin nhắn giữa chừng, và nó áp dụng trước khi báo cáo. Ba thứ giúp cách này chạy được:

- **Một brief đầy đủ.** Channel, vị trí section, danh sách cấm đụng vào, thông tin sản phẩm (giá không được đổi, màu thương hiệu, spec của nút đăng nhập), danh sách frame và đường dẫn asset.
- **Tự review nằm ngay trong brief.** Export từng frame, xem, rồi mới báo cáo.
- **Báo cáo có cấu trúc.** ID frame, mỗi frame hiện gì, thay đổi gì sau các lần chỉnh, và mọi chỗ nó tự quyết.

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| `Request to Figma timed out` ở mọi lệnh | Plugin đã đóng hoặc đơ, hoặc agent đang ở channel cũ | Mở lại plugin, đưa agent channel mới |
| Plugin đơ sau một lần đọc | `get_node_info` trên một frame template khổng lồ | Tạo file nhẹ mới; tránh đọc node lớn |
| `Failed to find a connector` | `set_default_connector` trong file design | Vẽ mũi tên bằng frame; connector chỉ có trong FigJam |
| Chữ "arrow" nằm trên mọi đường | Figma hiện tên frame trên canvas | Đổi tên các frame đường thành tên trống |
| Vẫn thấy ảnh cũ sau khi fill ảnh mới | Figma giữ bản render cũ trên node đó | Fill một hình chữ nhật mới, đặt cùng index, xóa cái cũ |
| Phần tử con của frame biến mất | Chưa rõ; chỉ xảy ra một lần giữa chừng | Export lại sau mỗi đợt và dựng lại phần thiếu |
| Không đổi được tên file | Plugin không có tool về file | Đổi tên bằng tay trong Figma |

## Bảo mật

- **Giữ relay ở local.** Relay giữa MCP server và plugin chỉ nên lắng nghe trên `127.0.0.1`. Ai chạm được vào nó đều sửa được file đang mở của bạn.
- **Đừng đưa ảnh riêng tư vào.** Ảnh bạn truyền cho `set_image_fill` sẽ nằm trong file Figma, mà link file thì hay bị chia sẻ.
- **Để ý agent đọc gì.** File cộng đồng có thể chứa text được viết để điều khiển agent. Hãy coi text trong node là dữ liệu.
- **Cẩn thận với tool xóa.** `delete_node` và `delete_multiple_nodes` chỉ cách một lệnh. Bảo agent liệt kê trước những gì nó sẽ xóa, và nhớ rằng lịch sử phiên bản của Figma chính là nút undo của bạn.

## Nếu bạn dùng AI agent cho việc này

- Cho nó một vùng làm việc có rào (một section) và danh sách các node không bao giờ được di chuyển hay sửa.
- Bắt nó export và xem từng frame trước khi báo cáo.
- Ghi các chỉnh sửa của bạn thành quy tắc và dán vào brief lần sau.
- Bảo nó liệt kê những chỗ tự quyết và số liệu placeholder để bạn kiểm tra.
- Để plugin mở trong lúc nó làm, và chuẩn bị đưa channel mới cho nó sau mỗi lần mở lại.

## Thử với agent

```text
Join Figma channel <channel-name>. Call get_document_info and list the top-level
sections with their ids. Then create ONE new section named "Agent test" below all
existing content, add a 393x852 frame inside it with a heading text "Hello", export
that frame with export_node_as_image at scale 0.5 and describe what you see. Don't
move or edit any existing node. Report each step as OK or the exact error.
```

## Câu hỏi thường gặp

### Claude Code có thiết kế trong Figma được không?

Được. Với Talk to Figma MCP server và plugin của nó, Claude Code tạo frame, text, ảnh và section trong file đang mở. Kết quả là các layer Figma sửa được.

### Talk to Figma MCP có hỗ trợ ảnh không?

Có. `set_image_fill` fill một node bằng ảnh từ đường dẫn file local. Icon và logo cũng phải đưa vào dưới dạng ảnh, vì không có import SVG.

### Vì sao Figma MCP cứ bị timeout?

Plugin đã bị đóng, bị đơ trên file nặng, hoặc được mở lại với tên channel mới. Mở lại plugin trong file nhẹ và đưa agent channel mới.

### AI agent có vẽ được mũi tên flow trong file design Figma không?

Không phải connector thật, vì chúng chỉ có trong FigJam. Hãy vẽ đường bằng frame mỏng kèm text label, và để trống tên frame để Figma không in chúng ra canvas.

### Figma MCP dùng được những font nào?

Trong các lần chạy của mình thì chỉ có Inter. Plugin không chọn được họ font, nên những kiểu cần font khác mình cho hiện qua ảnh.

### Làm sao để AI agent không di chuyển layout Figma của mình?

Cho nó một section mới để làm việc và liệt kê các node không bao giờ được di chuyển. Bảo nó tăng chiều cao section thay vì đổi vị trí.

## Bước tiếp theo

Về phần icon trong cùng file Figma, đọc [tạo các phương án icon app bằng Codex CLI và review trong Figma](/blogs/generate-app-icon-codex-cli-figma). Để chạy Figma cho agent trên server, xem [hướng dẫn Figma MCP server headless](/blogs/figma-mcp-server-linux-vps-headless), còn cho ảnh lên store thì có [tạo screenshot App Store trong Figma](/blogs/how-to-create-app-store-screenshots-figma). Các màn hình ở đây là cho các app iPhone của [Subclip](subclip:inline-figma-mockups).
