---
title: Cách thiết lập MCP server cho máy ảo để tự động test macOS
seoTitle: Chạy test macOS bằng MCP server cho máy ảo
description: So sánh UTM, Tart, Parallels, VMware Fusion và Lume cho macOS guest, rồi dựng golden image và quy trình test lặp lại được cho agent dùng MCP server.
category: Tự động hóa test bằng VM
publishedAt: 2026-11-18T01:32:13+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 8
readTime: 12 min
primaryKeyword: mcp server cho máy ảo
keywords: [tart macos vm, golden image macos, lume macos vm, parallels macos vm mcp, máy ảo macos cho ci, tự động test macos bằng ai agent]
related: [utm-mcp-server-macos-test-automation, macos-mcp-server-computer-use, virtual-machine-mcp-server-windows-test-automation, virtual-machine-mcp-server-linux-test-automation]
subclipBlurb: Subclip là trình edit video bằng AI, kết nối được MCP server và có app macOS, tiện để cắt các lần agent chạy thành clip bằng chứng khi test fail.
rankizzBlurb: Rankizz theo dõi keyword và lượt trích dẫn trên AI search cho những bài hướng dẫn như bài này, có web app, REST API và MCP server.
---

Bài này hướng dẫn bạn dựng một môi trường test macOS lặp lại được cho AI agent: chọn hypervisor, chuẩn bị golden image có macOS MCP server, clone một VM mới cho mỗi lần chạy và thu thập bằng chứng. Đây là bản dành cho CI, đi cùng [bài hướng dẫn UTM](/blogs/utm-mcp-server-macos-test-automation) chỉ nói về một VM và một người dùng.

Mình chưa tự chạy thử cách dựng này. Lệnh và thông tin sản phẩm lấy từ tài liệu gốc, kiểm tra ngày 2026-11-17. Chỗ nào nguồn không nói hoặc mâu thuẫn nhau, mình sẽ ghi rõ.

![Sơ đồ: VM gốc có macOS, một user dùng tạm, Remote Login, macos-mcp, và quyền Accessibility với Screen Recording đã cấp một lần. Mỗi lần chạy sẽ sao chép nó bằng tart clone, khởi động bằng tart run, lấy IP bằng tart ip, mở SSH tunnel tới cổng 8000, chạy test của agent qua server macos-vm, rồi xoá bản clone bằng tart stop và tart delete. VM gốc giữ nguyên.](https://cdn.prosamik.com/blogs/virtual-machine-mcp-server-macos-test-automation/macos-vm-golden-clone-loop-diagram-20261214.webp)

## Trả lời nhanh

1. Chọn hypervisor hỗ trợ macOS guest trên Apple Silicon. Tart dễ viết script nhất, UTM là GUI dễ dùng nhất.
2. Dựng một VM golden: macOS, một user dùng một lần, bật SSH, cài một macOS MCP server.
3. Cấp quyền Accessibility và Screen Recording một lần trong GUI của guest, rồi lưu VM đó làm golden image.
4. Mỗi lần chạy, clone golden image, boot lên, lấy IP và kết nối agent qua SSH tunnel.
5. Chạy một prompt test có phạm vi rõ ràng, lưu screenshot làm bằng chứng rồi xóa bản clone.

## Những giới hạn áp dụng cho mọi macOS guest

Các giới hạn này đúng với mọi hypervisor, vì chúng đến từ Apple chứ không phải từ công cụ.

- **Host Apple Silicon.** Tài liệu UTM ghi macOS guest cần host Apple Silicon. Tart cũng yêu cầu Apple Silicon (macOS 13 trở lên).
- **Hai VM macOS chạy cùng lúc trên mỗi Mac.** Một kỹ sư Apple DTS cho biết trên diễn đàn developer rằng Virtualization framework giới hạn cứng ở hai, VM thứ ba sẽ không khởi động được. Nghĩa là mỗi máy chỉ chạy song song tối đa hai lượt agent. Nếu bạn mở rộng quy mô, hãy đối chiếu lại với giấy phép hiện hành.
- **Mục đích của giấy phép.** Giấy phép macOS cho phép bản sao ảo để phát triển phần mềm, test trong lúc phát triển, macOS Server và dùng cá nhân. Mình chưa đọc nguyên văn bản hiện tại, và các nguồn nói việc dùng thương mại là vùng xám. Hãy đọc giấy phép của Apple cho đúng phiên bản macOS của bạn.
- **Quyền phải cấp thủ công.** Xem phần golden image bên dưới.

## Chọn hypervisor

Với macOS guest, thực tế bạn chọn giữa bốn công cụ, cộng thêm một cái nên tránh. Đây là những gì mình xác nhận được.

| Công cụ | macOS guest trên Apple Silicon | Khả năng tự động hóa | Chi phí và giấy phép |
|---|---|---|---|
| UTM | Có, qua Apple Virtualization (cần host Apple Silicon, macOS 12+) | Ưu tiên GUI. Snapshot và chế độ disposable cho macOS guest cần macOS 27+ | Chưa kiểm chứng ở đây, xem trang UTM |
| Tart (cirruslabs/tart) | Có. Image OCI từ registry | `tart clone`, `tart run`, `tart ip`; cài bằng `brew install openai/tools/tart` | Giấy phép đã đổi. Điều khoản Fair Source cũ giới hạn 100 core; có thông tin về giấy phép mới nhưng mình không xác nhận được. Hãy đọc LICENSE trong repo |
| Parallels Desktop | Có | Dòng lệnh `prlctl` cần bản Pro hoặc Business | Thuê bao trả phí |
| VMware Fusion | Yếu. KB của Broadcom nói VMware không cam kết hỗ trợ các bản macOS mới làm guest | Không khuyến nghị cho macOS guest | Nghe nói miễn phí cho cá nhân, chưa kiểm chứng |
| Lume (trycua/cua) | Có, xây trên Apple Virtualization.Framework | CLI để tạo, chạy và SSH vào VM macOS | MIT cho Lume theo README của repo |

Chọn theo cách làm việc:

- **Chạy cục bộ, thỉnh thoảng, cần GUI:** UTM.
- **Lặp lại được, có script, kiểu CI:** Tart hoặc Lume.
- **Bạn đã trả tiền Parallels và muốn dùng `prlctl`:** Parallels Pro.
- **Fusion:** chỉ khi bạn cần loại guest khác. Đừng tính chuyện chạy macOS guest trên đó.

## Thiết kế kiến trúc

Agent nằm trên host. macOS MCP server chạy trong guest. Hai bên nói chuyện qua SSH tunnel.

```text
Host Mac
├── agent (Claude Code / Cursor)
├── hypervisor (Tart / UTM / Lume)
└── ssh -L 8000:localhost:8000 admin@<guest-ip>
        │
        ▼
Guest macOS (fresh clone)
├── macos-mcp serve --host localhost --port 8000
└── app under test
```

Giữ server bind vào `localhost` bên trong guest. Tunnel là đường duy nhất để vào. Đây là mô hình giống bản Windows trong [MCP server cho máy ảo Windows](/blogs/virtual-machine-mcp-server-windows-test-automation), chỉ khác là ở đó server truy cập được qua địa chỉ của VM, nên việc khóa lại mới quan trọng.

## Dựng golden image

Golden image là một VM macOS đã cài đủ mọi thứ và đã cấp sẵn quyền, để mỗi lần chạy đều bắt đầu từ trạng thái đã biết.

Với Tart, các bước trong tài liệu như sau:

```bash
brew install openai/tools/tart
tart clone ghcr.io/cirruslabs/macos-tahoe-base:latest golden
tart run golden
```

Image ví dụ trong README nặng khoảng 25 GB. Tài liệu Tart nói mọi image đều dùng user `admin` với mật khẩu `admin` để đăng nhập GUI và SSH. Hãy đổi cái này ở bất kỳ image nào bạn giữ lại, vì thông tin đăng nhập đó là công khai.

Trong guest, bật Remote Login (System Settings > General > Sharing), rồi cài server:

```bash
ssh admin@$(tart ip golden)
curl -LsSf https://astral.sh/uv/install.sh | sh
uvx macos-mcp serve
```

`tart ip` trả về địa chỉ của guest khi nó đang chạy và nhận SSH, còn `ssh admin@$(tart ip tahoe-base)` là mẫu trong phần quick start của Tart.

### Cái gì cấp trước được, cái gì không

Accessibility và Screen Recording phải được duyệt một lần trong GUI của guest. Làm trong cửa sổ VM hoặc qua Screen Sharing: mở System Settings > Privacy & Security và bật cả hai cho app khởi chạy MCP server.

Những gì mình kiểm chứng được:

- macOS lưu các quyền này trong TCC và gắn với chữ ký và danh tính của app.
- Profile quyền riêng tư MDM (PPPC) có thể duyệt trước một số dịch vụ như Accessibility. Theo các nguồn mình tìm thấy, Screen Recording chỉ cho phép "standard user approval", nên không cấp âm thầm được.
- Mình không tìm thấy lệnh command line nào được hỗ trợ để cấp một trong hai quyền. `tccutil` chỉ reset.
- Sửa database TCC bằng script được ghi nhận cho camera và microphone, không phải Screen Recording, và mình sẽ không xây dựng trên đó.

Vậy cách hợp lý là: cấp thủ công một lần rồi lưu VM. Mỗi bản clone sẽ thừa hưởng quyền. Nếu bạn đổi app khởi chạy (terminal khác hoặc binary được ký lại), quyền có thể không còn hiệu lực và bạn cần golden image mới.

Một cái bẫy khi chạy headless, theo FAQ của Tart: từ macOS 15, VM sẽ không khởi động nếu keychain đăng nhập chưa được mở khóa. Hai cách xử lý của họ là đăng nhập qua GUI một lần (bằng Screen Sharing), hoặc tạo và mở khóa keychain từ terminal bằng các lệnh `security`.

## Mỗi test một bản clone

Clone, boot, tunnel, test, xóa. Đây là vòng lặp nên viết thành script.

```bash
tart clone golden run-001
tart run run-001 &
sleep 30
IP=$(tart ip run-001)
ssh -N -f -L 8000:localhost:8000 admin@$IP
```

Sau đó chạy server trong guest và đăng ký nó với agent:

```bash
ssh admin@$IP 'uvx macos-mcp serve --transport streamable-http --host localhost --port 8000' &
claude mcp add --transport http macos-vm http://localhost:8000/mcp
```

Trong các trang tài liệu Tart mình đã đọc không mô tả cờ headless, nên hãy xem `tart run --help` để biết tùy chọn đồ họa trước khi chạy cái này trên server không có màn hình. `sleep` cố định chỉ là chỗ giữ chỗ; hãy poll `tart ip` thay vào đó.

Khi lần chạy kết thúc:

```bash
tart stop run-001
tart delete run-001
```

Bạn sẽ thấy bản clone biến mất còn golden image vẫn nguyên vẹn. Tài liệu Tart không nói về `stop` và `delete` trong các trang mình đọc, nên hãy xác nhận bằng `tart --help`.

## Thiết kế test mà agent chạy được

Một test tốt cho agent thì ngắn, có phạm vi rõ ràng và điều kiện pass không mơ hồ. Test dài, mở thì là nơi sinh ra flaky.

- Một mục tiêu mỗi test: "tạo một project và thấy banner thành công", không phải "khám phá app".
- Nêu tên server trong prompt, để agent không đụng vào host.
- Nêu tín hiệu pass bằng chữ mà UI hiển thị ("một banner có dòng Project saved").
- Yêu cầu chụp screenshot ở mỗi bước kiểm tra, không chỉ ở cuối.
- Bảo agent dừng lại khi gặp hộp thoại mật khẩu hoặc xác thực. Các MCP server này không điều khiển được chúng.

```text
Use only the macos-vm MCP server.
1. Take a screenshot and list windows.
2. Launch MyApp, create a project named "run-001", and save it.
3. Verify the text "Project saved" is visible. Screenshot it.
4. Report PASS or FAIL per step with what you saw.
If a system dialog blocks you, stop and say which one.
```

## Thu thập bằng chứng

Coi screenshot và log từng bước của agent là artifact của bài test, và lưu chúng ra ngoài VM trước khi xóa. Copy file ra bằng `scp` hoặc ghi vào một thư mục trên host mà agent kiểm soát.

Nếu muốn có video, hãy quay cửa sổ VM trên host. [Subclip](subclip:inline-test-recording) là trình edit video bằng AI, kết nối được MCP server và có app macOS, nên một lần chạy đã quay có thể cắt gọn xuống đúng bước bị fail.

## Giảm flaky

Phần lớn test agent chập chờn là do timing và trạng thái, không phải do model.

- Luôn bắt đầu từ bản clone mới, đừng dùng lại bản cũ.
- Chờ theo text, không chờ theo độ trễ cố định. Bảo agent xác nhận phần tử đã có rồi mới thao tác.
- Ghim phiên bản macOS và bản build của app trong golden image.
- Cố định độ phân giải màn hình, vì thao tác click theo tọa độ phụ thuộc vào nó.
- Tắt screen saver và chế độ ngủ trong guest.
- Chạy lại lần fail một lần nữa trên bản clone mới trước khi kết luận là regression.

## Xử lý sự cố

| Lỗi hoặc triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| VM macOS thứ ba không khởi động | Giới hạn hai VM của Virtualization framework | Chỉ chạy tối đa hai bản clone cùng lúc |
| `tart ip` không trả về gì | VM chưa boot xong hoặc Remote Login đang tắt | Chờ boot xong, bật Remote Login trong guest |
| `Permission denied` khi SSH | Sai user hoặc mật khẩu | Image Tart dùng `admin` / `admin`; với image của bạn thì dùng key |
| VM không khởi động headless trên macOS 15+ | Keychain đăng nhập chưa được mở khóa | Đăng nhập qua GUI một lần hoặc mở khóa keychain bằng `security` (FAQ của Tart) |
| Screenshot trống hoặc click bị bỏ qua trong bản clone | Chưa cấp quyền trước khi lưu image | Cấp quyền trong GUI của guest, rồi lưu lại golden image |
| Quyền biến mất sau khi cập nhật server | App khởi chạy hoặc chữ ký đã đổi | Cấp quyền lại và dựng lại image |
| `permission_denied` từ server | Thiếu quyền của hệ điều hành | Khôi phục quyền rồi khởi động lại server |
| Guest Fusion không hỗ trợ macOS mới | Broadcom không cam kết hỗ trợ macOS guest mới | Dùng UTM, Tart, Parallels hoặc Lume |

## Bảo mật

Bản clone dùng một lần là bỏ, nhưng golden image và host thì không, nên hãy bảo vệ chúng.

- Không bao giờ để Apple ID, tài khoản thật hay secret trong golden image.
- Đổi mật khẩu `admin` mặc định ở bất kỳ image nào bạn giữ lại.
- Bind MCP server vào `localhost` trong guest và dùng SSH tunnel. Đừng bao giờ mở port ra ngoài.
- Đừng chia sẻ thư mục host hay clipboard trừ khi test cần.
- Giới hạn Remote Login cho một user dùng xác thực bằng key.
- Xóa bản clone sau mỗi lần chạy để không còn dữ liệu test sót lại.
- Giữ danh sách server của agent thật gọn, để một prompt không thể chạm tới host của bạn.

## Câu hỏi thường gặp

### Nên dùng hypervisor nào để tự động test macOS?
Tart hoặc Lume cho các lần chạy có script và lặp lại được, UTM cho cách dựng thao tác bằng GUI, Parallels nếu bạn đã có bản Pro để dùng `prlctl`. VMware Fusion là lựa chọn kém cho macOS guest.

### Có cấp trước Accessibility và Screen Recording trong golden image được không?
Bạn có thể cấp thủ công một lần trong GUI của guest rồi lưu image, khi đó các bản clone sẽ thừa hưởng. Mình không tìm thấy lệnh command line nào được hỗ trợ, và profile MDM không thể cấp Screen Recording một cách âm thầm.

### Một Mac chạy song song được bao nhiêu VM macOS?
Hai. Virtualization framework từ chối VM thứ ba, theo một kỹ sư Apple DTS trên diễn đàn developer.

### Mỗi phiên bản macOS có cần một golden image riêng không?
Có. Dựng một cái cho mỗi phiên bản macOS và bản build app bạn test, và cấp lại quyền trong từng cái.

### Cách dựng này test được app Windows và Linux không?
Cấu trúc giống nhau, chỉ khác MCP server cho mỗi guest. Xem các bản [Windows](/blogs/virtual-machine-mcp-server-windows-test-automation) và [Linux](/blogs/virtual-machine-mcp-server-linux-test-automation).

## Bước tiếp theo

Bắt đầu với một VM trong [UTM](/blogs/utm-mcp-server-macos-test-automation), rồi nâng nó lên thành golden image. Về bản thân server, xem [cách thiết lập macOS MCP server](/blogs/macos-mcp-server-computer-use). Khi bài viết của bạn lên sóng, [Rankizz](rankizz:inline-guide-tracking) có thể theo dõi xem nó có lên hạng và được AI search trích dẫn hay không.
