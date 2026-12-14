---
title: Cách cài macOS MCP server để AI điều khiển máy Mac
seoTitle: Cài macOS MCP server cho AI computer use trên Mac
description: Cài macOS MCP server, cấp quyền Accessibility và Screen Recording, kết nối với Claude Code hoặc Cursor, và xem có nhúng được vào app Electron không.
category: MCP server
publishedAt: 2026-11-18T01:33:39+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 6
readTime: 11 min
primaryKeyword: macos mcp server
keywords: [mac mcp server, macos computer use mcp, cài mcp server cho mac, macos accessibility api mcp, peekaboo mcp, electron mcp server]
related: [utm-mcp-server-macos-test-automation, virtual-machine-mcp-server-macos-test-automation, windows-mcp-server-for-mac-utm-vm, linux-mcp-server-ubuntu-desktop-control]
subclipBlurb: Subclip là trình edit video bằng AI, kết nối được với MCP server và có app macOS, nên bạn có thể cắt bản quay màn hình lúc agent chạy thành clip demo hoặc clip báo lỗi gọn gàng.
rankizzBlurb: Rankizz theo dõi từ khóa và cho biết bài hướng dẫn như thế này có lên top và được AI search trích dẫn không, qua web app, REST API và MCP.
---

Làm xong bài này, bạn sẽ có một macOS MCP server chạy trên máy Mac, đã cấp đúng quyền riêng tư và kết nối với Claude Code hoặc Cursor, để agent có thể đọc màn hình, click, gõ phím và xem giao diện của app. Bạn cũng sẽ biết các server này dừng lại ở đâu, và có nhúng được một cái vào app Electron hay không.

Nói rõ về nguồn: mình chưa tự chạy đúng bộ cài đặt này. Các lệnh bên dưới lấy từ README gốc của từng dự án, kiểm tra ngày 2026-11-17. Chỗ nào tài liệu gốc không nói, mình sẽ ghi rõ.

![Sơ đồ: Claude Code hoặc Cursor nói chuyện MCP qua stdio với macos-mcp server, chạy bằng uvx macos-mcp serve. Trong khung TCC, quyền được cấp cho app khởi chạy nó như Terminal hay Cursor, server dùng Accessibility để click, gõ và đọc cây UI, dùng Screen Recording để chụp màn hình, từ đó điều khiển các app Mac như TextEdit và Finder. Mũi tên blocked chỉ tới ô mật khẩu và hộp thoại xác thực mà nó không điều khiển được. Hãy test trên một user dùng tạm hoặc một VM.](https://cdn.prosamik.com/blogs/macos-mcp-server-computer-use/macos-mcp-server-tcc-permissions-diagram-20261214.webp)

## Trả lời nhanh

macOS MCP server là một tiến trình chạy local, đưa cho AI agent các công cụ điều khiển desktop (chụp màn hình, click, gõ phím, đọc accessibility tree) qua Model Context Protocol. Đường ngắn nhất:

1. Cài `uv` và Python 3.11 trở lên.
2. Đăng ký server: `claude mcp add macos-mcp -- uvx macos-mcp serve`.
3. Mở System Settings > Privacy & Security và bật **Accessibility** và **Screen Recording** cho app khởi chạy server (terminal, Cursor hoặc VS Code của bạn).
4. Khởi động lại app đó, rồi nhờ agent chụp màn hình và liệt kê các cửa sổ đang mở.
5. Với bất cứ việc gì ngoài lần test đầu, hãy dùng một user macOS dùng tạm hoặc một VM.

Bước 2 được dựng từ lệnh stdio của bản gốc (`uvx macos-mcp serve`). README chỉ đưa ra mục JSON cho Claude Desktop, không có mục cho Claude Code.

## macOS MCP server làm gì

Nó đưa cho agent một bộ nhỏ các công cụ desktop. Phần lớn làm ba việc: nhìn (ảnh chụp màn hình và accessibility tree), thao tác (chuột, bàn phím, điều khiển app và cửa sổ) và chạy script (shell hoặc AppleScript).

Bên dưới có hai API. **Accessibility API** cho phép một tiến trình đọc các phần tử UI và gửi input, và macOS chặn nó sau quyền Accessibility. **Screen capture** bị chặn sau quyền Screen Recording. Cả hai đều do TCC (Transparency, Consent and Control, hệ thống của Apple) kiểm soát, nên macOS mới hỏi xin phép lần đầu một công cụ chạy.

Server dựa trên accessibility ổn định hơn server chỉ dùng ảnh chụp màn hình. Agent có thể bấm vào nút tên "Save" thay vì đoán tọa độ pixel.

## Chọn macOS MCP server nào

Chưa có chuẩn chung. Đây là các lựa chọn thật mà mình xác nhận được từ bản gốc, mỗi cái phạm vi khác nhau.

| Server | Cách tiếp cận | Cài đặt (theo bản gốc) | Ghi chú |
|---|---|---|---|
| Microsoft Hybrid Computer Use (`microsoft/Hybrid-Computer-Use`) | Đa nền tảng; AXUIElement và ScreenCaptureKit trên macOS | Tên server `computer-use`, chạy bằng `computer-use mcp` | MIT. Có hai công cụ, `AX` và `GUI`. Hướng dẫn nằm ở `docs/MCP.md`; mình không xác nhận được các bước cấp quyền macOS trong đó |
| CursorTouch `MacOS-MCP` | Accessibility API | `uvx macos-mcp serve` | Python 3.11+ và uv. Công cụ gồm Snapshot, Click, Type, Scroll, Shortcut, App, Shell. Hỗ trợ stdio, SSE và streamable HTTP |
| `macos-computer-use-mcp` (PyPI) | Ảnh chụp màn hình, input, accessibility tree, OCR, công cụ riêng cho từng app | `pip install macos-computer-use-mcp` | Python 3.12+. 146 công cụ ở v0.2.0. Thiếu quyền không làm server dừng khởi động; các công cụ sẽ trả lỗi |
| Peekaboo (`steipete/Peekaboo`) | Screen capture cùng Accessibility; có cả CLI và app Mac | `brew install openclaw/tap/peekaboo` hoặc package npm `@steipete/peekaboo` (Node 22+) | MIT. MCP có cùng bộ công cụ với CLI. Cách cài ở `docs/MCP.md` |
| Server AppleScript / osascript | Viết script qua Automation của app | tùy loại | Hợp với app hỗ trợ script như Notes hoặc Finder. Yếu với app không có scripting dictionary |

Phần Apple đóng góp là nền tảng, không phải server: Accessibility API, ScreenCaptureKit, AppleScript và hệ thống cấp quyền. Mình không tìm thấy MCP server chính thức nào của Apple để giới thiệu.

Để test app, hãy bắt đầu với server ưu tiên accessibility (`macos-mcp` hoặc Hybrid Computer Use). Chỉ dùng loại nặng về ảnh chụp màn hình khi app cung cấp dữ liệu accessibility kém.

## Cài server

Cài uv trước nếu chưa có, rồi chạy server một lần để chắc là nó khởi động được.

```bash
brew install uv
uvx macos-mcp serve
```

Bạn sẽ thấy tiến trình khởi động và chờ trên stdin. Từ v0.3.10, README gốc nói việc khởi động server sẽ làm macOS hỏi quyền Accessibility. Nhấn Ctrl+C để dừng.

Để chạy nó như dịch vụ nền, tự khởi động khi đăng nhập, bản gốc có tài liệu:

```bash
macos-mcp install
macos-mcp uninstall
```

Để chạy qua HTTP trên localhost thay vì stdio:

```bash
uvx macos-mcp serve --transport streamable-http --host localhost --port 8000
```

Giữ nguyên `--host localhost`. Đừng bind nó ra mạng LAN.

## Cấp quyền Accessibility và Screen Recording

Mở System Settings > Privacy & Security, rồi bật hai mục cho app khởi chạy server.

- **Accessibility**: chuột, bàn phím và xem giao diện.
- **Screen Recording**: chụp màn hình.

macOS gắn quyền vào app đã khởi chạy tiến trình, không phải script Python. Nếu Claude Code chạy trong Terminal, hãy cấp cho Terminal. Nếu chạy trong Cursor, cấp cho Cursor. README gốc còn liệt kê thêm Python và uv cho Accessibility. Sau khi cấp, hãy thoát rồi mở lại app; macOS thường cần khởi động lại tiến trình thì quyền mới mới có hiệu lực.

Nếu không chắc chuyện gì đã xảy ra, lệnh reset là `tccutil reset ScreenCapture` (và `tccutil reset Accessibility`). Nó chỉ xóa các lựa chọn đã lưu để macOS hỏi lại. Nó không thể cấp quyền.

## Kết nối với Claude Code hoặc Cursor

Claude Code chỉ cần một dòng lệnh. Dùng `--scope user` để server có mặt ở mọi project.

```bash
claude mcp add --scope user macos-mcp -- uvx macos-mcp serve
claude mcp list
```

Cursor và Claude Desktop dùng JSON. README gốc đưa mục sau cho Claude Desktop (`~/Library/Application Support/Claude/claude_desktop_config.json`); Cursor đọc cùng cấu trúc `mcpServers` từ file cài đặt MCP của nó.

```json
{
  "mcpServers": {
    "macos-mcp": {
      "command": "uvx",
      "args": ["macos-mcp", "serve"]
    }
  }
}
```

Sửa xong thì khởi động lại client. Bạn sẽ thấy `macos-mcp` hiện là đã kết nối.

Nếu bạn còn điều khiển cả một VM Windows, hãy đặt tên từng mục theo đích đến, như `macos-local` và `windows-vm`, để agent chọn đúng cái. Phần Windows nằm trong [cách chạy Windows-MCP trong VM UTM](/blogs/windows-mcp-server-for-mac-utm-vm), còn phần Linux ở [điều khiển desktop Linux bằng MCP](/blogs/linux-mcp-server-ubuntu-desktop-control).

## Test với agent

Bắt đầu bằng các yêu cầu chỉ đọc, rồi một thao tác vô hại. Dán đoạn này:

```text
Using the macos-mcp server:
1. Take a screenshot and describe what is on screen.
2. List the open apps and windows.
3. Open TextEdit, type "hello from the agent", and read the text back from the UI.
4. Do not save the file and do not touch any other app.
Report what you did and any tool that failed.
```

Bạn sẽ nhận được mô tả ảnh chụp màn hình, danh sách cửa sổ và TextEdit hiện đúng đoạn chữ của bạn. Nếu ảnh chụp trả về trống hoặc công cụ báo lỗi, hãy xuống phần Xử lý lỗi.

Nếu muốn xem lại hoặc chia sẻ lần chạy đó, [Subclip](subclip:inline-test-recording) là trình edit video bằng AI, kết nối được với MCP server và có app macOS, rất hợp để cắt bản quay màn hình thành một clip ngắn.

## Agent làm được gì và không làm được gì

Agent điều khiển được phần lớn giao diện app thông thường: menu, nút, ô nhập chữ, quản lý cửa sổ, clipboard và các app hỗ trợ script. Chúng vấp ở vài chỗ cụ thể.

- **Ô nhập bảo mật.** Ô mật khẩu bật secure event input, và macOS chặn phím giả lập ở đó. README của `macos-mcp` nói thẳng: "Some specialized input fields may not properly receive keystrokes."
- **Hộp thoại xác thực hệ thống.** Cũng README đó viết "Cannot interact with system authentication dialogs." Chúng chạy trong một ngữ cảnh được bảo vệ. Phải có người bấm.
- **App kém hỗ trợ accessibility.** App tự vẽ giao diện hiển thị rất ít cho Accessibility API, nên agent phải quay về dùng ảnh chụp và tọa độ.
- **Các quyền khác.** `macos-computer-use-mcp` còn liệt kê Automation (điều khiển Calendar, Notes, Mail và các app tương tự bằng AppleScript) và Full Disk Access cho các công cụ về file. Chỉ cấp những gì bạn cần.

## Nhúng macOS MCP server vào app Electron

Được, bạn có thể gói một MCP server vào app Electron để nó được cài lên máy người dùng, nhưng hãy làm một server hẹp cho chính app của bạn thay vì gửi kèm server điều khiển mọi thứ. Mô hình như sau.

1. Main process của Electron chạy một MCP server đi kèm như tiến trình con. Server nói chuyện qua stdio, hoặc HTTP chỉ trên `127.0.0.1`.
2. MCP client của người dùng (Claude, Cursor, VS Code) kết nối tới nó. Với stdio, client tự chạy file binary; với HTTP, người dùng thêm URL local.
3. Các công cụ bạn mở ra là công cụ riêng cho app, như `myapp.get_ui_tree`, `myapp.click_element` và `myapp.get_logs`, không phải kiểu "click bất cứ đâu trên màn hình".

Phần khó là quyền. TCC gắn một quyền với chữ ký code, bundle identifier và đường dẫn của app. Nếu app chưa ký hoặc danh tính của nó đổi, macOS coi đó là app mới và hỏi lại. Các nguồn mình tìm được nói tiến trình con thường thừa hưởng tiến trình chịu trách nhiệm, nhưng chuỗi này có thể đứt, và bundle ID mặc định của helper trong Electron khá chung chung. Đó là báo cáo từ forum và issue tracker, nên bạn hãy tự test.

Để chạy được trong thực tế:

- Ký bằng một danh tính Developer ID ổn định và **notarize** app. Giữ bundle ID không đổi qua các bản cập nhật.
- Thêm màn hình chạy lần đầu giải thích vì sao bạn cần Accessibility và Screen Recording, trước khi macOS hiện hộp thoại của nó.
- Nếu công cụ của bạn chỉ xem giao diện của chính app mình, có thể bạn không cần quyền nào trong hai quyền đó. Ưu tiên hook trong app (renderer riêng, giao thức DevTools hoặc cầu nối IPC) hơn là điều khiển ở cấp hệ điều hành.
- Đừng bao giờ lẳng lặng gói kèm một computer-use server đa năng. Làm vậy là đưa cả máy Mac của người dùng cho mọi agent đang kết nối.

## Xử lý lỗi

| Lỗi hoặc triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| Ảnh chụp trống hoặc công cụ báo lỗi | App khởi chạy chưa được cấp Screen Recording | Bật trong Privacy & Security, thoát rồi mở lại app |
| Click và gõ phím không có tác dụng | Chưa cấp Accessibility | Bật Accessibility cho terminal hoặc editor, và cho Python/uv theo README, rồi khởi động lại |
| `permission_denied` (Hybrid Computer Use) | Thiếu quyền của hệ điều hành | Bản gốc ghi: "Restore the operating-system permission and restart the provider." |
| Kiểm tra quyền thất bại dù tiến trình cha đã có quyền | Kiểm tra sai trong `macos-mcp` | Đặt `MACOS_MCP_SKIP_PERMISSION_CHECK=1` (hạ xuống thành cảnh báo) |
| Gõ được nhưng ô nhập không hiện gì | Ô nhập bảo mật hoặc ô đặc biệt | Tự gõ, hoặc dùng ô không bảo mật để test |
| Không click được vào hộp thoại xác thực | "Cannot interact with system authentication dialogs" | Tự bấm đồng ý |
| Server không khởi động | Python hoặc uv quá cũ | `macos-mcp` cần Python 3.11+, `macos-computer-use-mcp` cần 3.12+ |
| Hộp thoại xin quyền quay lại sau khi cập nhật | Quyền đã gắn với đường dẫn hoặc chữ ký binary cũ | Dùng app đã ký ổn định, hoặc cấp lại quyền |

## Bảo mật

macOS MCP server là toàn quyền điều khiển desktop. Cái gì agent nhìn thấy thì nó click được, nên hãy coi như bạn đang đưa bàn phím cho người khác.

- Dùng một user macOS riêng, tốt hơn là một VM, cho các lần agent chạy. Xem [UTM cho tự động hóa test macOS](/blogs/utm-mcp-server-macos-test-automation).
- Đóng trình quản lý mật khẩu, tab ngân hàng và app chat trước khi bắt đầu.
- Cấp quyền tối thiểu. Bỏ qua Full Disk Access và Automation trừ khi công cụ thật sự cần.
- Tắt các công cụ shell hoặc AppleScript tùy ý khi bạn chỉ cần thao tác giao diện.
- Bind transport HTTP vào `localhost`, và đừng bao giờ mở port ra ngoài.
- Dừng server khi xong việc, và gỡ dịch vụ launchd nếu bạn đã cài.
- Xem agent định làm gì trước khi duyệt các bước có thể phá hoại.

## Câu hỏi thường gặp

### macOS MCP server là gì?
Đó là chương trình chạy local, đưa các thao tác desktop trên Mac (chụp màn hình, click, gõ phím, accessibility tree, AppleScript) cho AI agent qua Model Context Protocol. Agent gọi các công cụ đó thay cho bạn.

### macOS MCP server cần những quyền nào?
Accessibility cho input và xem giao diện, và Screen Recording để chụp màn hình. Một số server còn dùng Automation cho AppleScript và Full Disk Access cho công cụ về file. Hãy cấp quyền cho app khởi chạy server.

### Agent có gõ được vào ô mật khẩu không?
Thường là không. Ô nhập bảo mật chặn phím giả lập, và các server này không điều khiển được hộp thoại xác thực của hệ thống. Phải có người tự hoàn tất.

### Tôi có nhúng macOS MCP server vào app Electron được không?
Được. Chạy nó như tiến trình con qua stdio hoặc HTTP trên localhost, ký và notarize app, và chỉ mở các công cụ cho chính app của bạn. Hộp thoại xin quyền gắn với danh tính app đã ký của bạn, nên hãy giữ danh tính đó ổn định.

### Chạy macOS MCP server trên máy Mac chính có an toàn không?
Có rủi ro. Agent có thể hành động như bạn trong bất kỳ app nào đang mở. Hãy dùng một user dùng tạm hoặc một VM để test.

## Bước tiếp theo

Cho cùng agent đó chạy trên một guest dùng một lần, đó là cách an toàn hơn: [UTM cho tự động hóa test macOS](/blogs/utm-mcp-server-macos-test-automation), và bản hướng tới CI trong [virtual machine MCP server cho macOS](/blogs/virtual-machine-mcp-server-macos-test-automation).

Nếu bạn tự đăng một bài hướng dẫn như thế này, [Rankizz](rankizz:inline-guide-tracking) có thể theo dõi xem nó có lên top cho các từ khóa như "macos mcp" và được AI search trích dẫn hay không.
