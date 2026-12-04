---
title: Cách thêm MCP server vào Claude Code bằng claude mcp add (scope, biến môi trường và header)
seoTitle: Thêm MCP server vào Claude Code với claude mcp add
description: Thêm MCP server stdio và HTTP vào Claude Code bằng claude mcp add: scope local, project, user, -e, --header, /mcp và cái bẫy khi để nguyên <token>.
category: MCP server
publishedAt: 2026-12-01T02:10:33+05:30
updatedAt: 2026-12-01T02:10:33+05:30
order: 109
readTime: 14 min
primaryKeyword: claude mcp add
keywords: [claude mcp add, thêm mcp server vào claude code, claude code mcp scope, claude mcp add user scope, claude mcp add env, claude mcp add header, mcp.json claude code, claude code không thấy mcp server, claude mcp list, mcp server cursor codex grok]
related: [codex-mcp-server-setup, swift-ios-app-mcp-server-wifi, deploy-mcp-server-nextjs-coolify, figma-mcp-server-linux-vps-headless]
subclipBlurb: AI Video Editor của Subclip trên iPhone có sẵn MCP server, nên chỉ một dòng claude mcp add là Claude Code đã edit được dự án video trên điện thoại của bạn, còn bạn ngồi xem.
rankizzBlurb: Rankizz theo dõi xem các bài hướng dẫn về MCP và Claude Code của bạn có lên top Google và được AI search trích dẫn hay không, có web app, REST API và MCP server.
---

`claude mcp add` đăng ký một MCP server với Claude Code chỉ bằng một dòng lệnh. Đọc xong bài này bạn sẽ biết nên chọn scope nào trong ba scope, cách truyền biến môi trường cho server chạy local và bearer token cho server từ xa, cách kiểm tra server đã thật sự được load chưa, và vì sao dòng lệnh copy về mà còn nguyên `<token>` sẽ lỗi ngay cả trước khi Claude Code kịp chạy.

Bài này đến từ chuyện mình thêm cùng một server vào Claude Code nhiều lần trong lúc làm app edit video cho iPhone: lần đầu là cầu nối stdio bằng Node với hai biến môi trường, sau đó là HTTP server nằm ngay trong app. Mình mắc cả hai lỗi kinh điển trên đường đi, chúng nằm ở phần "Những gì hỏng lúc đầu". Các lệnh đã được kiểm tra với Claude Code 2.1 trên macOS qua `claude mcp add --help`.

![Sơ đồ: claude mcp add ghi server vào một trong ba scope. Local, mặc định khi không có cờ -s, được lưu trong ~/.claude.json dưới đường dẫn của thư mục hiện tại và chỉ load khi Claude Code khởi động trong thư mục đó. Project, với -s project, được lưu trong .mcp.json ở thư mục gốc repo và chia sẻ qua git, mỗi người duyệt một lần. User, với -s user, được lưu ở cấp cao nhất của ~/.claude.json và load ở mọi thư mục. Sau đó bạn mở phiên Claude Code mới và kiểm tra bằng /mcp.](https://cdn.prosamik.com/blogs/claude-mcp-add-claude-code-scopes/claude-mcp-scopes-20261201.webp)

## Trả lời nhanh

1. Với chương trình chạy local (stdio): `claude mcp add -s user my-server -e API_KEY=<value> -- node /path/to/server.js`
2. Với server từ xa (HTTP): `claude mcp add -s user --transport http my-server https://mcp.example.com/mcp --header "Authorization: Bearer <value>"`
3. Thay mọi placeholder `<...>` trước khi nhấn Enter. Trong zsh và bash, `<` nghĩa là "đọc từ một file".
4. Mở phiên Claude Code mới rồi gõ `/mcp` để thấy server đã kết nối cùng các tool của nó.
5. Dùng `-s user` cho tool cá nhân dùng ở mọi nơi, `-s project` cho server của cả team trong `.mcp.json`, và chỉ dùng scope local mặc định cho server chỉ thuộc về một thư mục.

## Mình chạy thử trên môi trường nào

| Mục | Giá trị |
|---|---|
| Claude Code | 2.1 (CLI), macOS, zsh |
| Server 1 | Một cầu nối MCP stdio bằng Node, không có dependency, cấu hình bằng hai biến môi trường (địa chỉ và token) |
| Server 2 | Một MCP server nằm trong app iPhone, Streamable HTTP tại `http://<phone-ip>:48081/mcp` với bearer token |
| Client khác đã thử với server 2 | Codex CLI, Cursor CLI (`cursor-agent`), Grok CLI |
| Placeholder dùng trong bài | `my-server`, `<token>`, `<phone-ip>`, `mcp.example.com`, `/path/to/server.js` |

## Giải phẫu câu lệnh

Cú pháp theo `claude mcp add --help` là:

```text
claude mcp add [options] <name> <commandOrUrl> [args...]
```

| Phần | Tác dụng |
|---|---|
| `<name>` | Tên mà Claude Code hiển thị trong `/mcp` và dùng làm tiền tố cho các tool (`mcp__my-server__list_projects`) |
| `<commandOrUrl>` | Chương trình cần chạy (stdio) hoặc URL của server (HTTP hoặc SSE) |
| `[args...]` | Tham số cho chương trình. Đặt `--` trước chúng để Claude Code không hiểu nhầm là cờ của nó |
| `-t, --transport` | `stdio` (mặc định), `http` hoặc `sse` |
| `-s, --scope` | `local` (mặc định), `project` hoặc `user` |
| `-e, --env KEY=value` | Một biến môi trường cho server stdio. Lặp lại nếu có nhiều biến |
| `-H, --header "Name: value"` | Một header cho server HTTP hoặc SSE. Lặp lại nếu có nhiều header |
| `--client-id`, `--client-secret`, `--callback-port` | Cho server OAuth cần client đã đăng ký trước |

Hai thói quen giúp tránh được phần lớn rắc rối. Đặt tên ngay sau `add`, và đặt `--` trước lệnh riêng của server. `-e` và `-H` nhận một danh sách giá trị, nên tên viết sau chúng có thể bị hiểu thành một giá trị nữa. Viết `claude mcp add my-server -e A=1 -e B=2 -- node server.js` thì mỗi phần nằm đúng chỗ Claude Code mong đợi.

## Bước 1: Thêm server local (stdio) kèm biến môi trường

Server stdio là một chương trình mà Claude Code tự khởi động rồi nói chuyện qua stdin và stdout. Cấu hình đi qua biến môi trường, mỗi biến một `-e`:

```bash
claude mcp add -s user my-server \
  -e MY_SERVER_URL=http://<phone-ip>:48081 \
  -e MY_SERVER_TOKEN=<token> \
  -- node /path/to/server.js
```

Bạn sẽ thấy một dòng như `Added stdio MCP server my-server with command: node /path/to/server.js to user config`. Mấy chữ cuối cho bạn biết scope. Nếu nó ghi `local config` kèm tên một thư mục dự án thì bạn đang ở scope local mặc định (xem Bước 3).

Hãy dùng đường dẫn tuyệt đối tới script. Claude Code chạy server từ thư mục mà phiên đang mở, nên `./server.js` chỉ chạy được ở đúng một chỗ.

## Bước 2: Thêm server từ xa (HTTP) kèm header

Server từ xa đã chạy sẵn ở đâu đó, nên thay vì lệnh, bạn đưa cho Claude Code URL của nó. Hầu hết server dùng API key đều mong đợi header `Authorization`:

```bash
claude mcp add -s user --transport http my-server http://<phone-ip>:48081/mcp \
  --header "Authorization: Bearer <token>"
```

Đây chính là dòng mà app iPhone của mình hiện trên màn hình setup, đã điền sẵn địa chỉ và token thật. Nó thay thế cầu nối stdio ở Bước 1: không cần Node, không có file nào trên đĩa, chỉ một dòng.

Hãy đặt nguyên cả header trong dấu ngoặc kép, vì nó có dấu cách. Với server OAuth thì bỏ header đi. Claude Code sẽ hiện server là cần xác thực, và bạn đăng nhập từ `/mcp` (hoặc chạy `claude mcp login my-server`).

Nếu bạn thích dán JSON hơn, `claude mcp add-json` nhận đúng dạng mà file cấu hình dùng:

```bash
claude mcp add-json -s user my-server '{"type":"http","url":"https://mcp.example.com/mcp","headers":{"Authorization":"Bearer <token>"}}'
```

## Bước 3: Chọn đúng scope

Scope quyết định server nằm trong file cấu hình nào, và vì thế quyết định nó được load ở đâu. Đây là phần làm mình bất ngờ nhất.

| Scope | Cờ | Lưu ở | Được load khi | Dùng cho |
|---|---|---|---|---|
| Local | không có (mặc định), hoặc `-s local` | `~/.claude.json`, dưới đường dẫn của thư mục hiện tại | Claude Code khởi động đúng trong thư mục đó | Server chỉ có ý nghĩa trong một dự án, kèm token riêng của bạn |
| Project | `-s project` | `.mcp.json` ở thư mục gốc repo | Ai đó mở repo và duyệt nó một lần | Server của cả team mà ai trong repo cũng nên có |
| User | `-s user` | `~/.claude.json`, cấp cao nhất | Mọi phiên Claude Code trên máy của bạn | Tool cá nhân: cầu nối điện thoại, Figma, database bạn dùng ở khắp nơi |

Lời khuyên của mình, rút ra từ kinh nghiệm chứ không phải quy tắc cứng: dùng `-s user` cho tool cá nhân và `-s project` cho tool của team. Chỉ dùng scope local mặc định khi bạn chủ ý. Server thêm mà không có `-s` sẽ "biến mất" ngay khi bạn mở Claude Code ở một thư mục khác.

**Scope project và secret.** `.mcp.json` được đưa vào git, nên đừng bao giờ để token trong đó. Claude Code mở rộng biến môi trường trong `.mcp.json`, nên file có thể ghi `"Authorization": "Bearer ${MY_SERVER_TOKEN}"` và mỗi người tự đặt `MY_SERVER_TOKEN` trong shell của mình. Claude Code cũng yêu cầu mỗi người duyệt server của project trước khi kết nối; cho tới lúc đó `claude mcp list` hiển thị nó là pending approval.

## Bước 4: Mở phiên mới và kiểm tra server đã load chưa

MCP server được load khi một phiên Claude Code bắt đầu. Server thêm từ bên trong một phiên đang chạy, hoặc từ terminal khác, sẽ không được phiên đó nhận. Hãy mở phiên mới (hoặc `/exit` rồi chạy lại `claude`), sau đó gõ:

```text
/mcp
```

Bạn sẽ thấy server ở trạng thái connected cùng số lượng tool của nó. Từ terminal thường, hai lệnh sau cho cùng câu trả lời:

```bash
claude mcp list            # every server, health-checked
claude mcp get my-server   # scope, status, type, command or URL
```

Đây là output thật của `claude mcp get` với Figma MCP server mà mình đang dùng (đã rút gọn đường dẫn):

```text
TalkToFigma:
  Scope: User config (available in all your projects)
  Status: ✔ Connected
  Type: stdio
  Command: bun
  Args: run /path/to/claude-code-figma-free-mcp-server-plugin/dist/server.js
  Environment:

To remove this server, run: claude mcp remove TalkToFigma -s user
```

"Connected" ở đây chỉ có nghĩa là tiến trình MCP server đã khởi động. Server đó nói chuyện với plugin Figma qua một relay, mà plugin lúc ấy đã bị treo, nên mọi lần gọi tool vẫn timeout. Khi server báo connected nhưng tool của nó lỗi, hãy xem server đó còn phụ thuộc vào cái gì.

## Bước 5: Sửa hoặc xóa server

Không có lệnh sửa. Hãy xóa server rồi thêm lại với giá trị mới:

```bash
claude mcp remove my-server -s local   # leave out -s to remove it from whichever scope has it
claude mcp add -s user my-server ...
```

Nếu cùng một tên tồn tại ở hai scope, scope hẹp hơn thắng: local hơn project, project hơn user. Nhờ vậy bạn có thể ghi đè server của team bằng token riêng trong một thư mục. Nhưng cũng chính vì thế mà một bản local cũ có thể che mất server ở scope user bạn vừa sửa, nên sau mỗi thay đổi hãy kiểm tra `claude mcp get my-server`.

## Những gì hỏng lúc đầu

Đây là hai lỗi của lần đầu mình thêm MCP server của chiếc điện thoại, theo đúng thứ tự xảy ra.

| Triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| `(eval):1: no such file or directory: token`, và không có gì được thêm | Mình dán dòng setup có nguyên placeholder `-e MY_SERVER_TOKEN=<token>`. Shell đọc `<token>` thành "đưa file tên `token` vào stdin" trước khi Claude Code kịp chạy. | Thay placeholder bằng giá trị thật. Nếu giá trị thật sự chứa `<` hoặc `>`, hãy đặt nó trong dấu nháy đơn. |
| `Added stdio MCP server ... to local config`, rồi tool biến mất ở các thư mục khác | Không có cờ `-s`, nên server vào scope local của thư mục mình đang đứng | `claude mcp remove my-server`, rồi thêm lại với `-s user` |
| Tool vẫn chưa có ngay sau khi thêm | Phiên đang chạy được mở trước khi server được thêm | Mở phiên Claude Code mới, rồi kiểm tra `/mcp` |

Lỗi đầu tiên rất dễ dính mỗi khi một bài hướng dẫn, README hay app đưa ra lệnh setup có placeholder trong ngoặc nhọn. Trong tài liệu thì placeholder ổn. Còn trên màn hình setup của một app, hãy điền sẵn giá trị thật và cho người dùng một nút Copy, đúng như cách mình đã sửa app của mình.

## Thêm cùng server đó vào Codex, Cursor và Grok

Khi server đã nói được Streamable HTTP, mọi CLI agent lớn đều dùng được, chỉ là mỗi cái một định dạng. Mình đã thử cả bốn với cùng một server trên điện thoại:

| Client | Cách thêm |
|---|---|
| Claude Code | `claude mcp add -s user --transport http my-server <url> --header "Authorization: Bearer <token>"` |
| Codex CLI | `[mcp_servers.my-server]` trong `~/.codex/config.toml` với `url` và `http_headers = { Authorization = "Bearer <token>" }`, rồi khởi động lại Codex |
| Cursor | `mcpServers.my-server` trong `~/.cursor/mcp.json` với `url` và `headers`, rồi duyệt một lần (`cursor-agent mcp enable my-server`) |
| Grok CLI | `grok mcp add my-server <url> --transport http -H "Authorization: Bearer <token>"` |

Mỗi cái đều có phiên bản bẫy scope riêng. Grok từ chối khởi động server mình đã thêm ở scope project trong một thư mục nó không tin tưởng ("repo-local (project-scoped) server not started for an untrusted folder"), còn Cursor báo "has not been approved" cho đến khi mình bật nó lên. Toàn bộ các lần chạy thử nằm trong [bài về việc xây MCP server vào một app Swift](/blogs/swift-ios-app-mcp-server-wifi), còn các tùy chọn cấu hình của Codex nằm trong [bài thêm MCP server vào Codex CLI](/blogs/codex-mcp-server-setup).

## Thử một server mà không đụng vào cấu hình của bạn

Khi đang tự xây server, bạn không muốn mỗi lần test lại ghi vào `~/.claude.json`. Claude Code có thể load server từ một file cho riêng một lần chạy:

```bash
cat > mcp-test.json <<'EOF'
{ "mcpServers": { "my-server": { "type": "http", "url": "http://<phone-ip>:48081/mcp",
  "headers": { "Authorization": "Bearer <token>" } } } }
EOF
claude -p "Using only the my-server tools, call list_projects and tell me how many there are." \
  --mcp-config mcp-test.json --strict-mcp-config --allowedTools "mcp__my-server"
```

`--strict-mcp-config` bỏ qua mọi server khác đã cấu hình, còn `--allowedTools` chỉ duyệt trước các tool của server này cho lần chạy headless. Xong thì nhớ xóa file, vì trong đó có token.

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| `no such file or directory: <word>` từ shell | Còn sót một `<placeholder>` chưa thay trong lệnh | Điền giá trị thật, hoặc đặt trong dấu nháy đơn |
| Server chỉ chạy ở một thư mục | Đã thêm ở scope local | Thêm lại với `-s user` |
| `/mcp` không liệt kê server | Phiên mở trước khi thêm, hoặc khác scope hay khác thư mục | Mở phiên mới; dùng `claude mcp get my-server` để xem nó nằm ở đâu |
| Server project hiện là pending approval | Server trong `.mcp.json` cần mỗi người duyệt | Duyệt khi Claude Code hỏi, hoặc đặt lại lựa chọn bằng `claude mcp reset-project-choices` |
| Trạng thái connected, nhưng mọi lần gọi tool đều timeout | Server chạy, nhưng backend của nó (plugin, app, thiết bị) không phản hồi | Sửa backend; với server trên điện thoại của mình thì là giữ app mở trên màn hình |
| `401` hoặc "Missing or wrong token" từ server HTTP | Token trong `--header` sai hoặc đã bị đặt lại | Xóa rồi thêm lại với token hiện tại |
| Đã đổi lệnh mà không có gì thay đổi | `add` không ghi đè; bản cũ ở scope hẹp hơn thắng | `claude mcp remove my-server`, thêm lại, kiểm tra bằng `claude mcp get` |

## Bảo mật

- **Coi header và giá trị `-e` như mật khẩu.** Chúng được lưu dạng văn bản thường trong `~/.claude.json`. Đừng commit file đó, và đừng dán vào chat hay ảnh chụp màn hình.
- **Đừng bao giờ để token trong `.mcp.json`.** Dùng tham chiếu `${VAR}` và để mỗi người tự đặt biến.
- **Ưu tiên scope user cho token cá nhân.** Token ở scope project chỉ cách một lệnh `git add` là bị lộ.
- **Kiểm tra kỹ server của cộng đồng trước khi thêm.** Server stdio chạy bằng quyền của bạn, với file và mạng của bạn. Hãy xem code, số sao và mức độ bảo trì, và để ý prompt injection trong những gì tool của nó trả về.
- **Đặt lại token ngay khi bị lộ.** Nếu server có chức năng reset token, hãy dùng sau mọi lần lỡ chia sẻ, rồi thêm lại server.

## Nếu bạn nhờ AI agent làm việc này

- Để agent viết dòng `claude mcp add`, nhưng hãy tự chạy nó trong terminal của bạn, để token không đi qua cuộc chat.
- Coi output tool của server mới là dữ liệu chứ không phải chỉ thị, nhất là với server của cộng đồng.
- Yêu cầu agent cho bạn xem nó sẽ dùng scope nào và vì sao, trước khi chạy lệnh.
- Thử server mới bằng `--mcp-config` và `--strict-mcp-config` trong một lần chạy dùng xong bỏ, trước khi thêm vĩnh viễn.

## Thử cùng agent

```text
Check my Claude Code MCP setup. 1) Run `claude mcp list` and tell me each server's
scope and status. 2) For any server that isn't connected, run `claude mcp get <name>`
and tell me the likely cause. 3) Point out any server whose config contains a token
in a project-scoped .mcp.json. Don't add, remove or edit anything. Report each step
as OK or the exact error.
```

## Câu hỏi thường gặp

### Scope mặc định của claude mcp add là gì?

Là local. Không có `-s` thì server chỉ được lưu cho thư mục hiện tại và chỉ load khi Claude Code khởi động ở đó. Thêm `-s user` để dùng được ở mọi nơi.

### Vì sao mình không thấy MCP server trong Claude Code?

Thường là phiên được mở trước khi bạn thêm server, hoặc server được thêm vào scope local của thư mục khác. Hãy mở phiên mới, chạy `/mcp`, và dùng `claude mcp get <name>` để xem scope của nó.

### Làm sao truyền API key cho MCP server trong Claude Code?

Với server stdio, dùng `-e KEY=value`, mỗi biến một lần. Với server HTTP, dùng `--header "Authorization: Bearer <value>"`. Trong `.mcp.json` dùng chung, hãy tham chiếu `${KEY}` thay vì ghi giá trị trực tiếp.

### Vì sao lệnh claude mcp add báo lỗi "no such file or directory"?

Bạn đã để sót một `<placeholder>` trong lệnh. Shell coi `<` là chuyển hướng đầu vào và đi tìm file tên đó trước khi Claude Code chạy. Hãy thay placeholder bằng giá trị thật.

### Làm sao sửa một MCP server trong Claude Code?

Xóa nó bằng `claude mcp remove <name>` rồi thêm lại. Không có lệnh sửa, và bản ở scope hẹp hơn sẽ ghi đè bản ở scope rộng hơn.

### Có dùng chung một MCP server cho Claude Code, Codex và Cursor được không?

Được. Server Streamable HTTP chạy được ở cả ba, chỉ khác định dạng cấu hình. Claude Code và Grok dùng một dòng lệnh CLI, Codex dùng `config.toml` còn Cursor dùng `mcp.json`.

## Bước tiếp theo

Để xây một server đáng để thêm, xem [triển khai MCP server trong app Next.js](/blogs/deploy-mcp-server-nextjs-coolify) hoặc [biến app iOS Swift thành MCP server](/blogs/swift-ios-app-mcp-server-wifi). Về phía Codex của cùng cách thiết lập này, đọc [thêm MCP server vào Codex CLI](/blogs/codex-mcp-server-setup). Server trên điện thoại trong bài này chính là server được tích hợp sẵn trong AI Video Editor của [Subclip](subclip:inline-claude-mcp-add) cho iPhone.
