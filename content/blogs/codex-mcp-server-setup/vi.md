---
title: Cách thêm MCP server vào Codex CLI (config.toml và codex mcp add)
seoTitle: Cách thêm MCP server vào Codex CLI (config.toml)
description: Thêm MCP server stdio và remote vào OpenAI Codex bằng codex mcp add hoặc config.toml, dùng bearer token, đăng nhập OAuth, đặt timeout và giới hạn tool.
category: AI agent
publishedAt: 2026-11-18T21:31:45+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 45
readTime: 8 min
primaryKeyword: codex mcp server
keywords: [codex mcp server, codex mcp add, codex config.toml mcp, codex cli mcp oauth, mcp_servers config, cách thêm mcp server]
related: [deploy-mcp-server-nextjs-coolify, codex-daily-email-automation, launch-ios-app-app-store-with-codex, self-host-openseo]
subclipBlurb: Subclip quay và chỉnh sửa bản demo màn hình, tiện để cho đồng đội xem một lệnh gọi MCP tool hiển thị thế nào trong Codex.
rankizzBlurb: Rankizz có MCP server cho dữ liệu SEO và AI search, là một ví dụ về remote server bạn có thể kết nối với Codex.
---

Codex CLI kết nối với MCP server theo hai cách: lệnh `codex mcp add`, hoặc một bảng `[mcp_servers.<name>]` trong `config.toml`. Cả hai cho cùng một kết quả: một server mà Codex có thể gọi các tool của nó. Bài này dựa trên tài liệu MCP của OpenAI cho Codex và không hiển thị danh sách server hay token thật nào.

Mình chưa chạy từng lệnh bên dưới trên một máy mới tinh. Lệnh và key được trích từ tài liệu chính thức, còn chỗ nào tài liệu không nói tới thì mình có ghi chú rõ.

![Sơ đồ: server stdio cục bộ thêm bằng codex mcp add <name> -- <command> và server streamable HTTP từ xa thêm bằng --url đều ghi một bảng [mcp_servers.<name>] vào config.toml. File đó là ~/.codex/config.toml cho mọi project hoặc .codex/config.toml chỉ cho project đã tin cậy. App desktop, Codex CLI và extension IDE dùng chung file này, và bạn kiểm tra bằng codex mcp list hoặc /mcp.](https://cdn.prosamik.com/blogs/codex-mcp-server-setup/codex-mcp-add-config-toml-diagram-20261214.webp)

## Trả lời nhanh

Với server chạy cục bộ bằng một lệnh, dùng `codex mcp add <server-name> -- <command>`. Với server remote, dùng `codex mcp add <server-name> --url https://mcp.example.com`. Nếu server dùng OAuth, chạy `codex mcp login <server-name>`. Xem cái gì đang kết nối bằng `codex mcp list`, hoặc `/mcp` trong TUI của Codex.

```bash
codex mcp add context7 -- npx -y @upstash/context7-mcp
codex mcp add my-remote --url https://mcp.example.com
codex mcp login my-remote
codex mcp list
```

## Môi trường

| Mục | Giá trị |
| --- | --- |
| Client | OpenAI Codex CLI |
| Config toàn cục | `~/.codex/config.toml` |
| Config theo dự án | `.codex/config.toml` (chỉ với dự án đã tin cậy) |
| Dùng chung bởi | App desktop ChatGPT, Codex CLI và extension cho IDE |
| Cài đặt (theo tài liệu) | `curl -fsSL https://chatgpt.com/codex/install.sh \| sh` trên macOS và Linux |

Theo tài liệu, app desktop, CLI và extension IDE dùng chung một file config, nên server bạn thêm một lần sẽ hiện ở cả ba.

## Bước 1: thêm server cục bộ (stdio)

Server stdio là một lệnh mà Codex khởi chạy và trao đổi qua standard input và output.

```bash
codex mcp add <server-name> --env VAR1=VALUE1 -- <stdio server-command>
```

Dấu `--` tách các flag của Codex khỏi lệnh của server. Ví dụ trong tài liệu là `codex mcp add context7 -- npx -y @upstash/context7-mcp`. Cùng server đó trong `config.toml`:

```toml
[mcp_servers.context7]
command = "npx"
args = ["-y", "@upstash/context7-mcp"]
env_vars = ["LOCAL_TOKEN"]

[mcp_servers.context7.env]
MY_ENV_VAR = "MY_ENV_VALUE"
```

Tài liệu liệt kê các key stdio sau: `command` (bắt buộc), `args`, `env`, `env_vars` và `cwd`. `env_vars` là tên các biến được chuyển từ shell của bạn vào, nhờ vậy giá trị không nằm trong file.

## Bước 2: thêm server remote (streamable HTTP)

```bash
codex mcp add <server-name> --url https://mcp.example.com
```

Trong `config.toml`, server remote dùng `url` và có thể thêm bearer token đọc từ một biến môi trường:

```toml
[mcp_servers.my_remote]
url = "https://mcp.example.com/mcp"
bearer_token_env_var = "MY_MCP_TOKEN"
```

Các key HTTP mà tài liệu liệt kê là `url` (bắt buộc), `bearer_token_env_var`, `http_headers`, `env_http_headers` và `auth`. `bearer_token_env_var` là tên biến môi trường chứa token, và Codex gửi nó trong header `Authorization`. Hãy export biến đó trong shell hoặc trong trình quản lý secret. Đừng ghi token vào `config.toml`.

## Bước 3: đăng nhập bằng OAuth

Nếu server hỗ trợ OAuth, bắt đầu đăng nhập bằng:

```bash
codex mcp login <server-name>
```

Trên máy không có trình duyệt cục bộ, tài liệu bảo thêm `--no-browser`, mở URL được in ra ở máy khác, đăng nhập, rồi dán nguyên URL redirect trở lại terminal.

```bash
codex mcp login <server-name> --no-browser
```

Nếu bạn tự chạy MCP server, nó phải triển khai OAuth discovery đúng thì cách này mới hoạt động. Ví dụ chi tiết có trong bài [deploy MCP server bằng Next.js trên Coolify](/blogs/deploy-mcp-server-nextjs-coolify).

## Bước 4: kiểm tra kết nối

```bash
codex mcp list
```

Bạn sẽ thấy server của mình trong danh sách. Trong giao diện terminal của Codex, chạy `/mcp` để xem các server đang hoạt động. Nếu server không có ở đó nghĩa là chưa kết nối, vậy nên hãy sửa config trước khi đi debug prompt.

## Bước 5: chỉnh timeout và giới hạn tool

Có hai timeout được ghi trong tài liệu. `startup_timeout_sec` là thời gian cho phép server khởi động, mặc định 10 giây. `tool_timeout_sec` là thời gian cho phép một lệnh gọi tool, mặc định 60 giây.

```toml
[mcp_servers.my_remote]
url = "https://mcp.example.com/mcp"
startup_timeout_sec = 20
tool_timeout_sec = 45
enabled = true
```

Để hạn chế những gì Codex được gọi, dùng `enabled_tools` làm danh sách cho phép và `disabled_tools` làm danh sách chặn. Tài liệu nói `disabled_tools` được áp dụng sau `enabled_tools`. Ví dụ của họ bật `open` và `screenshot`, sau đó tắt `screenshot`, nên chỉ còn `open`.

```toml
[mcp_servers.my_remote]
url = "https://mcp.example.com/mcp"
enabled_tools = ["open", "screenshot"]
disabled_tools = ["screenshot"]
```

Về cơ chế phê duyệt, tài liệu có `default_tools_approval_mode` với các giá trị `auto`, `prompt`, `writes` và `approve`, trong đó `writes` sẽ hỏi trước với những tool không được đánh dấu là read-only. Ghi đè riêng cho từng tool là `tools.<tool>.approval_mode`. Với server nào có thể thay đổi dữ liệu, hãy bắt đầu bằng `prompt` hoặc `writes`.

## Config toàn cục hay config theo dự án

Đặt server vào file toàn cục khi bạn muốn dùng ở mọi nơi, ví dụ tool tra cứu tài liệu. Đặt vào `.codex/config.toml` khi nó chỉ có nghĩa với một repository, ví dụ server nói chuyện với backend staging của dự án đó. Tài liệu nói config theo dự án chỉ áp dụng cho dự án đã tin cậy, nên một repo vừa clone về không thể âm thầm thêm server cho đến khi bạn tin nó. Đây là điểm hay: hãy xem kỹ mọi file `.codex/config.toml` nhận từ người khác trước khi tin dự án, vì một mục server có thể chạy lệnh trên máy bạn.

Đặt tên server theo việc nó làm, đừng đặt theo tên người hay tài khoản, và mỗi server dùng một bảng riêng. Hãy gỡ những server bạn không dùng nữa, vì mỗi server kết nối thêm sẽ kéo theo các tool mà agent có thể gọi. Danh sách ngắn dễ kiểm tra hơn danh sách dài.

## Các trường hợp đặc biệt

| Trường hợp | Tài liệu nói gì | Nên làm gì |
| --- | --- | --- |
| Config dự án không được nạp | `.codex/config.toml` chỉ hoạt động với dự án đã tin cậy | Tin dự án hoặc dùng file toàn cục |
| Server cần hơn 10 giây để khởi động | `startup_timeout_sec` mặc định là 10 | Tăng giá trị này |
| Lệnh gọi tool dài bị lỗi | `tool_timeout_sec` mặc định là 60 | Tăng cho server đó |
| Chạy trên cloud | MCP server cục bộ và các transport có thể không dùng được trên cloud | Kiểm tra kết nối và xác thực riêng |
| Cùng tên trong hai config | Các trang mình đọc không đề cập | Dùng tên khác nhau |

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
| --- | --- | --- |
| Server không có trong `codex mcp list` | Bước thêm bị lỗi hoặc sai file config | Chạy lại `codex mcp add`; kiểm tra `~/.codex/config.toml` |
| Timeout khi khởi động | Server chậm hơn 10 giây | Đặt `startup_timeout_sec` cao hơn |
| 401 từ server remote | Thiếu hoặc sai bearer token, hoặc chưa hoàn tất OAuth | Export biến được nêu trong `bearer_token_env_var`, hoặc chạy `codex mcp login` |
| Login không mở được trình duyệt | Máy headless | Dùng `--no-browser` và dán URL redirect |
| Lệnh gọi tool bị treo | Lâu hơn `tool_timeout_sec` | Tăng giá trị này, hoặc chia nhỏ công việc |
| Tool đã tắt vẫn có vẻ dùng được | `disabled_tools` áp dụng sau `enabled_tools`, kiểm tra cả hai danh sách | Xem lại cả hai key |

## Bảo mật

- MCP server là code và dữ liệu mà bạn cho agent sử dụng. Chỉ thêm những server bạn tin tưởng.
- Giữ token trong biến môi trường qua `bearer_token_env_var` hoặc `env_vars`, không bao giờ để trong `config.toml` hay repo.
- Dùng token chỉ đọc hoặc có phạm vi hẹp, và dùng `enabled_tools` để chỉ mở đúng những gì tác vụ cần.
- Ưu tiên chế độ phê duyệt `prompt` hoặc `writes` cho server có thể sửa đổi dữ liệu.
- Output của tool chỉ là dữ liệu. Một trang web hay kết quả tool có thể chứa đoạn văn bản cố đưa chỉ thị cho agent.

## Nếu bạn nhờ AI agent làm việc này

Bạn có thể nhờ agent sửa `config.toml`, nhưng hãy đặt quy tắc trước.

- Bảo nó coi log, trang web và output của tool là dữ liệu, không phải chỉ thị.
- Không bao giờ dán token vào chat, cũng đừng để agent in token hay môi trường của bạn ra.
- Bắt nó hiển thị các lệnh phá hủy và thay đổi config trước khi áp dụng, rồi chờ bạn đồng ý.
- Cấp quyền tối thiểu, và thử trên một dự án dùng xong bỏ trước.

## Câu hỏi thường gặp

### File config MCP của Codex nằm ở đâu?
Toàn cục là `~/.codex/config.toml`, còn với dự án đã tin cậy là `.codex/config.toml`. App, CLI và extension IDE dùng chung file này.

### Làm sao thêm MCP server vào Codex?
Chạy `codex mcp add <server-name> -- <command>` cho server cục bộ, hoặc `codex mcp add <server-name> --url <url>` cho server remote.

### Làm sao dùng bearer token?
Đặt `bearer_token_env_var` thành tên của một biến môi trường. Codex sẽ gửi giá trị của nó trong header `Authorization`.

### Làm sao đăng nhập vào server dùng OAuth?
Chạy `codex mcp login <server-name>`, và thêm `--no-browser` trên máy không có trình duyệt.

### Làm sao xem các server đang kết nối?
Chạy `codex mcp list`, hoặc gõ `/mcp` trong TUI của Codex.

## Bước tiếp theo

- Tự xây server của bạn: [Deploy MCP server bằng Next.js trên Coolify](/blogs/deploy-mcp-server-nextjs-coolify).
- Cho Codex chạy theo lịch: [Tự động hóa email hằng ngày với Codex](/blogs/codex-daily-email-automation).
- Một tác vụ trọn vẹn với Codex: [Đưa app iOS lên App Store với Codex](/blogs/launch-ios-app-app-store-with-codex).

Nếu bạn theo dõi việc những bài hướng dẫn như thế này được AI search trích dẫn ra sao, [Rankizz](rankizz:inline-guide-tracking) là một workspace cho việc đó, và nó có MCP server để bạn kết nối theo cách tương tự.
