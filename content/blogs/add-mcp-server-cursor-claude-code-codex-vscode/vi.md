---
title: Cách thêm nút Connect một click cho Claude Code, Codex, Cursor và VS Code
seoTitle: Cách thêm MCP server vào Cursor, Codex, VS Code chỉ một click
description: Claude Code, Codex, Cursor, VS Code và Claude Desktop lưu MCP server ở đâu, và cách làm nút Connect merge, gỡ và test config an toàn.
category: MCP server
publishedAt: 2026-12-12T10:50:00+05:30
updatedAt: 2026-12-12T10:50:00+05:30
order: 161
readTime: 16 min
primaryKeyword: thêm mcp server vào cursor
keywords: [thêm mcp server vào cursor, add mcp server to cursor, cursor mcp.json, vscode mcp.json servers, codex config.toml mcp_servers, claude mcp add scope user, claude desktop mcp-remote header, cài mcp server một click, file config mcp server trên mac, nút connect mcp server, merge config mcp]
related: [claude-mcp-add-claude-code-scopes, codex-mcp-server-setup, what-is-mobile-mcp-server, oauth-gateway-self-hosted-mcp-claude-connectors]
subclipBlurb: Subclip là trình edit video bằng AI có app macOS và MCP server, nên một luồng Connect một click như thế này chính là cách các tool của nó đến được Claude Code và Cursor.
rankizzBlurb: Rankizz theo dõi xem các bài hướng dẫn cài MCP của bạn có lên top Google và được AI search trích dẫn không, với web app, REST API và MCP server.
---

Để thêm MCP server vào Cursor, bạn đặt một entry dưới `"mcpServers"` trong `~/.cursor/mcp.json` (cho mọi project) hoặc `.cursor/mcp.json` (cho một project). Server remote cần `"url"` và, nếu dùng token, thêm `"headers"`. Claude Code, Codex, VS Code và Claude Desktop đều giữ cùng ý tưởng đó nhưng mỗi tool một file và một định dạng khác nhau, và đó là lý do một nút "Connect" trong app của bạn rất đáng làm: một click là AI tool của người dùng dùng được server của bạn.

Bài này đi qua file config và định dạng của từng tool (đã đối chiếu với docs của chúng), rồi chỉ cách một nút Connect ghi vào các file đó mà không làm hỏng gì: merge thay vì ghi đè, backup, từ chối file không parse được, gỡ sạch sẽ, và test bằng một MCP handshake thật. Code lấy từ [Mirror Howl](https://github.com/proSamik/mirror-howl), app Mac mã nguồn mở của mình (AGPL-3.0), nơi pane Settings, Agent làm đúng việc này cho MCP server có sẵn trong app. Các file là `MirrorHowlKit/Sources/MirrorHowlKit/AgentClients.swift`, `ConfigJSON.swift` và `Apps/MirrorHowlMac/AgentClientsView.swift`. [Trang project Mirror Howl](/projects/mirror-howl) có ảnh chụp màn hình, tính năng và mọi bản tải về ở cùng một chỗ.

```app-card
mirror-howl
```

![Danh sách thiết bị của Mirror Howl trên Mac: một iPhone đã ghép nối đang chia sẻ màn hình, một iPad đã kết nối, và hai điện thoại Android realme narzo N53, một chưa kết nối và một đang chia sẻ màn hình và hiển thị, mỗi máy có công tắc Webcam, Start hoặc Stop Sharing và Open, với Pair New Device và bánh răng cài đặt ở trên cùng.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-device-list.webp)

![Sơ đồ: Connect một click. Settings, Agent với Connect, Test, Remove và New Token đi tới năm tool. Claude Code: chạy claude mcp add --transport http --scope user. Codex: ~/.codex/config.toml với bảng [mcp_servers.mirror-howl] chứa url và http_headers. Cursor: ~/.cursor/mcp.json với mcpServers, url và headers. VS Code: User/mcp.json với servers, type http, url và headers. Claude Desktop: claude_desktop_config.json với cầu nối npx mcp-remote qua stdio. Mọi lần ghi đều an toàn: các server và key khác được giữ lại, một file .mirror-howl-backup được lưu, file được thay thế atomic với mode 600, và JSON có comment không bao giờ bị ghi. Test chạy initialize và tools/list với URL và token đã lưu.](https://cdn.prosamik.com/blogs/add-mcp-server-cursor-claude-code-codex-vscode/one-click-connect-flow-20261212.webp)

## Trả lời nhanh

Thêm một MCP server remote (HTTP) có bearer token vào từng tool như sau. Thay `my-server`, URL và `<token>`.

**Cursor**, `~/.cursor/mcp.json`:

```json
{
  "mcpServers": {
    "my-server": {
      "url": "http://127.0.0.1:48300/mcp",
      "headers": { "Authorization": "Bearer <token>" }
    }
  }
}
```

**VS Code**, file `mcp.json` cấp user (Command Palette, **MCP: Open User Configuration**):

```json
{
  "servers": {
    "my-server": {
      "type": "http",
      "url": "http://127.0.0.1:48300/mcp",
      "headers": { "Authorization": "Bearer <token>" }
    }
  }
}
```

**Codex**, `~/.codex/config.toml`:

```toml
[mcp_servers.my-server]
url = "http://127.0.0.1:48300/mcp"
http_headers = { Authorization = "Bearer <token>" }
```

**Claude Code**, qua CLI của nó (user scope = mọi project):

```bash
claude mcp add --transport http --scope user my-server http://127.0.0.1:48300/mcp --header "Authorization: Bearer <token>"
```

**Claude Desktop**, `~/Library/Application Support/Claude/claude_desktop_config.json`, qua cầu nối `mcp-remote`:

```json
{
  "mcpServers": {
    "my-server": {
      "command": "npx",
      "args": ["-y", "mcp-remote", "http://127.0.0.1:48300/mcp", "--header", "Authorization:${MY_SERVER_AUTH}"],
      "env": { "MY_SERVER_AUTH": "Bearer <token>" }
    }
  }
}
```

Sau đó khởi động lại hoặc reload tool (chi tiết từng tool ở bên dưới).

## Mình đã chạy thử trên môi trường nào

| Mục | Giá trị |
|---|---|
| Mac | MacBook Air (Mac14,2), macOS 27.2.1 |
| App | Mirror Howl 0.4.0, MCP server tại `http://127.0.0.1:48300/mcp` |
| Claude Code | 2.1.346 (kết nối qua nút Connect) |
| Các tool khác | Codex, Claude Desktop, Cursor và VS Code hiện là Not connected trên Mac này; định dạng của chúng lấy từ code, unit test của nó và docs của từng tool |
| Placeholder | `<token>`, `my-server`, `MY_SERVER_AUTH` |

Mình không bấm Connect cho Cursor, VS Code, Codex hay Claude Desktop trên Mac này, vì làm vậy sẽ thay đổi file config của chính người dùng. Cách chúng hoạt động ở bên dưới lấy từ source code và unit test trong `AgentClientsTests.swift`, chạy trên một thư mục home tạm.

## Mỗi tool lưu MCP server ở đâu

| Tool | File (macOS) | Key cấp cao nhất | Entry cho server remote | Reload |
|---|---|---|---|---|
| Cursor | `~/.cursor/mcp.json` (global), `.cursor/mcp.json` (project) | `mcpServers` | `url`, `headers` tùy chọn | Settings, MCP; bật lên ở đó nếu đang tắt |
| VS Code | `mcp.json` cấp user (MCP: Open User Configuration), `.vscode/mcp.json` (workspace) | `servers` | `type: "http"`, `url`, `headers` tùy chọn | MCP: List Servers, rồi start nó |
| Codex | `~/.codex/config.toml` (hoặc `$CODEX_HOME/config.toml`) | các bảng `[mcp_servers.<name>]` | `url`, cộng `http_headers` hoặc `bearer_token_env_var` | Session mới; `/mcp` sẽ liệt kê nó |
| Claude Code | `~/.claude.json` (local và user scope), `.mcp.json` (project scope) | do `claude mcp` quản lý | `--transport http <name> <url> --header` | Session mới; `/mcp` sẽ liệt kê nó |
| Claude Desktop | `~/Library/Application Support/Claude/claude_desktop_config.json` | `mcpServers` | một command (stdio); server remote đi qua cầu nối như `mcp-remote` | Thoát rồi mở lại |

Vài ghi chú từ docs của từng tool, để nút của bạn khớp với chúng:

- **Cursor**: docs bảo tạo `~/.cursor/mcp.json` trong thư mục home để có tool ở mọi nơi, hoặc `.cursor/mcp.json` trong một project. Server remote dùng `url` với object `headers` tùy chọn.
- **VS Code**: định dạng do editor quản lý dùng `"servers"`, với `"type": "http"`, `"url"` và `"headers"` tùy chọn. **MCP: Open User Configuration** mở file `mcp.json` của profile; trên Mac với profile mặc định thì đó là `~/Library/Application Support/Code/User/mcp.json`, cũng là chỗ Mirror Howl ghi vào. Docs MCP của VS Code đang thay đổi nhanh: bản reference hiện tại còn mô tả các file config Copilot mới hơn (`~/.copilot/mcp-config.json` và `.mcp.json`, dùng `mcpServers`) và nói rằng harness local đọc `.vscode/mcp.json` đã bị deprecate với các setup Copilot mới. Hãy xem bản reference hiện tại trước khi ship.
- **Codex**: mỗi server là một bảng `[mcp_servers.<server-name>]`. Server Streamable HTTP cần `url`; `bearer_token_env_var` là tên một biến môi trường chứa bearer token cho `Authorization`, còn `http_headers` chứa giá trị header cố định. `CODEX_HOME` dời cả thư mục đi chỗ khác. `codex mcp add <name> --url <url>` thêm một server từ command line.
- **Claude Code**: `claude mcp add --transport http <name> <url> --header "Authorization: Bearer ..."`. Local scope (mặc định) và user scope được lưu trong `~/.claude.json`; project scope vào `.mcp.json` trong project. Mình đã viết về scope trong bài [claude mcp add và các scope của nó](/blogs/claude-mcp-add-claude-code-scopes).
- **Claude Desktop**: file config là `~/Library/Application Support/Claude/claude_desktop_config.json` (Settings, Developer, Edit Config), với các entry `mcpServers` khởi chạy command local. Với server remote, package `mcp-remote` làm cầu nối từ stdio sang HTTP. README của nó đặt header trong một biến môi trường, không có dấu cách quanh dấu hai chấm (`"Authorization:${AUTH_HEADER}"`), vì một số client không escape dấu cách bên trong `args` khi khởi chạy `npx`.

Muốn tìm hiểu kỹ hơn về Codex, xem [cài MCP server cho Codex](/blogs/codex-mcp-server-setup).

## Nút Connect trông như thế nào

Pane Settings, Agent của Mirror Howl liệt kê năm tool, mỗi tool có trạng thái và một nút: **Connect** khi chưa kết nối, **Test** và **Remove** khi đã kết nối, **Update** khi token đã lưu bị cũ.

![Pane Settings, Agent của Mirror Howl: MCP server Running tại http://127.0.0.1:48300/mcp; Connect AI tools với Claude Code Connected kèm nút Test và Remove, còn Codex, Claude Desktop, Cursor và VS Code Not connected kèm nút Connect; một ghi chú nói rằng Connect ghi server này và token của nó vào settings của chính tool, giữ nguyên mọi thứ khác ở đó và lưu một bản backup cạnh file (.mirror-howl-backup), và New Token cập nhật mọi tool đã kết nối.](https://cdn.prosamik.com/blogs/add-mcp-server-cursor-claude-code-codex-vscode/agent-settings-connect-20261212.webp)

Trạng thái của mỗi dòng đến từ một lần kiểm tra cho mỗi tool:

| Trạng thái | Ý nghĩa | Nút |
|---|---|---|
| Connected | Đã có entry cho server này và đang dùng token hiện tại | Test, Remove |
| Connected, cần token mới | Có entry nhưng với token cũ | Update, Remove |
| Not connected | Tool đã được cài, chưa có entry | Connect |
| Not installed | Không tìm thấy app, CLI hay thư mục config | Connect (bị tắt với Claude Code nếu không có CLI) |
| Config not readable | File có comment hoặc không phải JSON hợp lệ | không có, kèm thông báo lỗi |

"Đã cài" được nhận biết theo từng tool: CLI `claude` cho Claude Code; `codex`, `Codex.app` hoặc `~/.codex` cho Codex; `Claude.app` hoặc thư mục Application Support của nó cho Claude Desktop; `Cursor.app` hoặc `~/.cursor` cho Cursor; `Visual Studio Code.app` hoặc `~/Library/Application Support/Code` cho VS Code.

## Quy tắc 1: tìm entry "của mình" theo tên hoặc theo địa chỉ

Người dùng hay tự tay thêm server dưới cái tên họ đặt. Nếu nút của bạn chỉ tìm `my-server`, nó sẽ thêm một entry thứ hai bên cạnh entry `phone` của người dùng, trỏ tới cùng URL. Mirror Howl coi một entry là của nó khi tên nằm trong danh sách tên quen thuộc, hoặc khi nội dung entry trỏ tới địa chỉ local của nó, với bất kỳ cách viết loopback nào:

```swift
public static let knownNames = ["mirror-howl", "mirror_howl", "mirrorhowl"]

func pointsHere(_ text: String) -> Bool {
    guard let port = URL(string: url)?.port else { return false }
    return ["127.0.0.1:\(port)/mcp", "localhost:\(port)/mcp", "[::1]:\(port)/mcp"].contains { text.contains($0) }
}

func ours(name: String, text: String) -> Bool { Self.knownNames.contains(name) || pointsHere(text) }
```

Khi Connect, entry khớp đầu tiên giữ nguyên tên và nhận URL cùng token mới; các bản trùng sẽ bị xóa. Unit test `anEntryUnderAnotherNameIsUpdatedNotDuplicated` bắt đầu với hai entry, `phone` (localhost, token cũ) và `mirror_howl`, và kết thúc với một entry duy nhất, `phone`, có token hiện tại.

Cũng chính phép kiểm tra này tạo ra trạng thái "Connected, cần token mới": một entry chỉ được coi là mới nhất nếu nội dung của nó chứa token hiện tại.

## Quy tắc 2: merge, giữ thứ tự, giữ số đúng như đã viết

File config là của người dùng. Nút của bạn nên thay đổi đúng một entry và để yên mọi byte khác ở mức có thể. `ConfigJSON` của Mirror Howl là một kiểu JSON nhỏ làm việc này:

- Object giữ nguyên thứ tự key (một mảng các cặp, không phải dictionary).
- Số giữ đúng text gốc, nên `1.50` vẫn là `1.50` và `1e3` vẫn là `1e3`.
- Đây là JSON nghiêm ngặt: file có comment (JSONC) sẽ không được đọc, và vì vậy không bao giờ bị ghi lại.
- Output được pretty-print với hai dấu cách và một dòng trống ở cuối, giống cách các tool này tự ghi.

Unit test `cursorKeepsOtherServersAndSettingsInOrder` bắt đầu từ file `~/.cursor/mcp.json` này:

```json
{
  "theme": "dark",
  "mcpServers": {
    "other": { "command": "node", "args": ["x.js"], "timeout": 1.50 }
  },
  "zeta": 1e3
}
```

Sau Connect, các key cấp cao nhất vẫn là `theme`, `mcpServers`, `zeta` theo đúng thứ tự đó, các server là `other` rồi `mirror-howl`, `"timeout": 1.50` và `"zeta": 1e3` không đổi, và file vẫn parse được bằng `JSONSerialization` của chính Apple. Sau Remove, `mcpServers` lại chỉ còn `other`.

Với Codex, ý tưởng tương tự áp dụng cho TOML. Mirror Howl không parse cả file; nó tìm các bảng `[mcp_servers.NAME]` (và các bảng con như `[mcp_servers.NAME.env]`) dưới dạng khoảng dòng và chỉ đụng vào chúng. Test `codexTomlKeepsEverythingElse` dùng file này:

```toml
model = "gpt-5"

[mcp_servers.other]
command = "npx"
args = ["-y", "thing"]

[mcp_servers.other.env]
KEY = "x"

[profiles.fast]
model = "mini"
```

Connect nối thêm khối này vào cuối và để nguyên mọi thứ phía trên (test kiểm tra rằng file mới bắt đầu bằng đúng text gốc):

```toml
[mcp_servers.mirror-howl]
url = "http://127.0.0.1:48300/mcp"
http_headers = { Authorization = "Bearer <token>" }
```

Token mới sẽ thay thế khối này chứ không thêm khối thứ hai, và Remove trả lại file gốc cộng một dòng trống ở cuối.

## Quy tắc 3: backup, ghi atomic, giữ quyền file

Mọi lần ghi đều đi qua một hàm:

```swift
func write(_ text: String, to url: URL, existed: Bool) throws {
    let fm = FileManager.default
    let real = url.resolvingSymlinksInPath()
    try fm.createDirectory(at: real.deletingLastPathComponent(), withIntermediateDirectories: true)
    var permissions = 0o600
    if existed {
        let backup = URL(fileURLWithPath: real.path + ".mirror-howl-backup")
        try? fm.removeItem(at: backup)
        try fm.copyItem(at: real, to: backup)
        if let p = (try? fm.attributesOfItem(atPath: real.path))?[.posixPermissions] as? Int { permissions = p }
    }
    try Data(text.utf8).write(to: real, options: .atomic)
    try fm.setAttributes([.posixPermissions: permissions], ofItemAtPath: real.path)
}
```

Mỗi dòng bảo vệ khỏi điều gì:

- **Config là symlink** (repo dotfiles) được ghi vào đúng chỗ link trỏ tới, nên link vẫn còn nguyên.
- **Một bản backup cạnh file** (`mcp.json.mirror-howl-backup`) cho người dùng tự hoàn tác bằng tay.
- **Thay thế atomic** nghĩa là crash cũng không bao giờ để lại nửa file.
- **Quyền file:** file đã có giữ nguyên mode; file mới là `0600`, chỉ chủ sở hữu đọc được, vì nó chứa token. Test `vsCodeUsesServersWithTypeHTTP` kiểm tra mode của file mới là `0o600`.

## Quy tắc 4: từ chối thứ bạn không đọc được

Người dùng VS Code hay để comment trong `mcp.json`, và settings của Cursor có thể được sửa bằng tay. Nếu parser của bạn bỏ mất comment, bạn vừa xóa ghi chú của người dùng. Mirror Howl thì từ chối:

```text
~/Library/Application Support/Code/User/mcp.json has comments or is not valid JSON, so Mirror Howl left it unchanged. Add the entry by hand (below).
```

Dòng đó hiện "Config not readable" và phần Set up by hand có sẵn đúng đoạn JSON để dán. Test `aFileWithCommentsIsNeverWritten` kiểm tra file giống hệt từng byte sau đó và không có bản backup nào được tạo.

## Quy tắc 5: để CLI của chính tool quản lý file của nó

Claude Code giữ nhiều thứ hơn MCP server rất nhiều trong `~/.claude.json`, và nó ghi lại file đó trong lúc chạy. Vì vậy Mirror Howl không bao giờ ghi trực tiếp vào file này. Connect xóa mọi entry của chính nó ở user scope bằng `claude mcp remove <name> --scope user`, rồi chạy:

```bash
claude mcp add --transport http --scope user mirror-howl http://127.0.0.1:48300/mcp --header "Authorization: Bearer <token>"
```

Remove chạy `claude mcp remove mirror-howl --scope user`. Phần trạng thái vẫn đọc `~/.claude.json` để hiển thị. CLI được tìm qua `PATH` của login shell (app mở từ Finder không có nó), cộng thêm các thư mục cài đặt quen thuộc như `~/.local/bin`, `~/.claude/local`, `/opt/homebrew/bin` và `/usr/local/bin`. Nếu không có `claude`, dòng đó hiện Not installed và Connect bị tắt. Trên Mac của mình, sau khi Connect:

```bash
claude mcp list
```

```text
mirror-howl: http://127.0.0.1:48300/mcp (HTTP) - ✔ Connected
```

## Quy tắc 6: Claude Desktop cần một cầu nối

Claude Desktop khởi chạy server local dưới dạng command, nên một HTTP server cần cầu nối stdio. Mirror Howl ghi một entry `mcp-remote` với đường dẫn đầy đủ tới `npx` mà nó tìm được, header nằm trong biến môi trường, và không có dấu cách sau dấu hai chấm, đúng như `mcp-remote` hướng dẫn:

```json
"mirror-howl": {
  "command": "/opt/homebrew/bin/npx",
  "args": ["-y", "mcp-remote", "http://127.0.0.1:48300/mcp", "--header", "Authorization:${MIRROR_HOWL_AUTH}"],
  "env": { "MIRROR_HOWL_AUTH": "Bearer <token>" }
}
```

Nếu không tìm thấy `npx`, dòng đó cảnh báo "Claude Desktop starts the connection with Node.js (npx), which was not found. Install Node.js first." Sau khi Connect, người dùng phải thoát rồi mở lại Claude Desktop.

## Quy tắc 7: test bằng handshake thật, dùng đúng những gì đã lưu

Chữ "Connected" màu xanh chỉ chứng minh một file đã được ghi. **Test** đọc lại URL và header `Authorization` từ config của chính tool (bảng TOML với Codex, `args` và `env` của `mcp-remote` với Claude Desktop, `url` và `headers` với các tool còn lại) rồi làm đúng việc tool sẽ làm:

1. `initialize` với protocol version `2025-06-18` và client name `mirror-howl-connection-test`.
2. `tools/list`, đếm số tool.

Các thông báo nó có thể hiện ra đều rất cụ thể:

- "Works: Claude Code can use 29 Mirror Howl tools."
- "The saved token is old. Click Update to save the current one." (HTTP 401 hoặc 403)
- "Mirror Howl did not answer at http://127.0.0.1:48300/mcp. If the port changed, click Update."
- "Node.js is missing, so Claude Desktop cannot start the connection. Install Node.js, then test again."
- "Not connected yet. Click Connect first."

Đây là kết quả Test trên Mac của mình. Dòng trạng thái của chính server cũng nhận ra client test, "mirror-howl-connection-test connected, last tool: launch_app":

![Pane Settings, Agent của Mirror Howl sau khi bấm Test cho Claude Code: dòng server ghi mirror-howl-connection-test connected, last tool launch_app, và dưới Claude Code, Connected, là thông báo Works: Claude Code can use 29 Mirror Howl tools.](https://cdn.prosamik.com/blogs/add-mcp-server-cursor-claude-code-codex-vscode/agent-settings-test-works-20261212.webp)

Bạn có thể tự kiểm tra tương tự bằng `curl`. Không có token, server trả về 401 kèm thông báo chỉ cho người dùng chỗ lấy token:

```text
HTTP/1.1 401 Unauthorized
Content-Type: application/json

{"error":"Missing or wrong token. Copy it from Mirror Howl on the Mac (Agent panel)."}
```

## Quy tắc 8: đổi token ở mọi nơi

Khi người dùng bấm **New Token** (hoặc port thay đổi), mọi tool đã kết nối bằng giá trị cũ sẽ được kết nối lại với giá trị mới, và dòng của nó hiện "Updated with the new token." Không có bước này, việc đổi một token bị lộ sẽ âm thầm làm hỏng mọi agent. Test `codexTomlKeepsEverythingElse` kiểm tra rằng token mới thay thế khối Codex chứ không thêm khối thứ hai.

## Quy tắc 9: luôn có "Set up by hand"

Không phải người dùng nào cũng chạy một trong năm tool này, và có người giữ config trong repo. Bên dưới các nút, Set up by hand có một bộ chọn (năm tool cộng "Other (stdio)") và đúng đoạn text để dán. Token được che trên màn hình thành `<token>` cho đến khi bấm **Show Token**, còn **Copy** luôn copy giá trị thật. Với client chỉ hỗ trợ stdio, nó đưa ra Node proxy không phụ thuộc gì trong repository:

```bash
claude mcp add mirror-howl -e MIRROR_HOWL_TOKEN=<token> -- node /path/to/mirror-howl/mcp/mirror-howl-mcp.mjs
```

README liệt kê tất cả những thứ này ở mục [Connect an agent](https://github.com/proSamik/mirror-howl#8-connect-an-agent).

## Tự làm nút của bạn: checklist

1. Mỗi tool một hàm trả về đường dẫn config, tôn trọng các giá trị ghi đè như `CODEX_HOME`.
2. Một phép kiểm tra trạng thái: đã cài, đã kết nối (theo tên hoặc theo địa chỉ), mới nhất (token khớp), đọc được.
3. Connect: đọc, parse nghiêm ngặt, cập nhật entry khớp đầu tiên hoặc thêm mới, xóa bản trùng, ghi kèm backup, thay thế atomic và quyền file an toàn.
4. Dùng CLI của tool ở chỗ nó sở hữu file (Claude Code).
5. Remove: gỡ mọi entry của bạn, không đụng gì khác.
6. Test: đọc lại những gì đã lưu, `initialize`, `tools/list`.
7. Kết nối lại mọi thứ khi token hoặc port thay đổi.
8. Unit test trên một thư mục home tạm cho mọi định dạng, gồm cả file có comment, symlink và entry trùng.
9. Một đoạn hướng dẫn cài tay cho mọi trường hợp còn lại.

## Xử lý sự cố

| Lỗi hoặc triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| `... has comments or is not valid JSON, so Mirror Howl left it unchanged. Add the entry by hand (below).` | JSONC hoặc lỗi cú pháp trong config | Dán entry từ Set up by hand, hoặc xóa comment |
| `Claude Code is not installed on this Mac. Install it, then click Connect again.` | Không có `claude` trong `PATH` của login shell hay các thư mục quen thuộc | Cài Claude Code, rồi Refresh |
| `Claude Code could not add the server: ...` | CLI trả về lỗi | Chạy đúng lệnh `claude mcp add` đó trong Terminal để xem thông báo đầy đủ |
| `The saved token is old. Click Update to save the current one.` | Token đã bị thay | Bấm Update |
| `Node.js is missing, so Claude Desktop cannot start the connection.` | Không có `npx` | Cài Node.js |
| Dòng hiện Connected nhưng tool không liệt kê server | Tool chưa reload | Mở session Claude Code hoặc Codex mới; mở lại Claude Desktop; trong Cursor, Settings, MCP; trong VS Code, MCP: List Servers |
| `{"error":"Missing or wrong token. ..."}` từ `curl` | Thiếu hoặc sai header `Authorization` | Copy token từ Settings, Agent |

## Bảo mật

- **Config chứa token.** File mới là `0600`. Đừng commit `mcp.json`, `.mcp.json` hay `config.toml` có token bên trong; với file của project, nên dùng biến môi trường (`bearer_token_env_var` trong Codex, `${input:...}` hoặc tham chiếu env ở những tool hỗ trợ).
- **Chỉ loopback.** Server của Mirror Howl lắng nghe trên `127.0.0.1`. Nút Connect cho một server trong mạng nên dùng HTTPS và một token có phạm vi giới hạn.
- **Backup và báo cho người dùng.** Ghi chú dưới danh sách nói rõ Connect ghi gì và bản backup nằm ở đâu.
- **Đổi token khi bị lộ.** New Token cập nhật mọi tool đã kết nối chỉ trong một click.

## Nếu bạn dùng AI agent cho việc này

Agent sửa mấy file này rất giỏi, và phá chúng cũng rất giỏi. Hãy yêu cầu cách làm an toàn:

- "Cho mình xem diff trước khi ghi `~/.cursor/mcp.json`; giữ nguyên mọi server và key khác."
- "Nếu file có comment, dừng lại và đưa mình entry để tự dán."
- "Để token trong biến môi trường, không để trong file của project."
- Đừng bao giờ dán chính token vào chat; hãy để app hoặc CLI ghi nó.

```text
Add my MCP server to Cursor and Codex without changing anything else:
- URL http://127.0.0.1:48300/mcp, token in the environment variable MY_SERVER_TOKEN.
- Cursor: ~/.cursor/mcp.json, key mcpServers, name my-server, url plus headers.
- Codex: ~/.codex/config.toml, table [mcp_servers.my-server] with url and bearer_token_env_var = "MY_SERVER_TOKEN".
Back up each file first, show me the diff, and write only after I say yes.
```

## Câu hỏi thường gặp

### Làm sao thêm MCP server vào Cursor?

Thêm một entry dưới `"mcpServers"` trong `~/.cursor/mcp.json` cho mọi project, hoặc `.cursor/mcp.json` cho một project. Server remote cần `"url"` và, nếu có token, `"headers": {"Authorization": "Bearer <token>"}`. Sau đó kiểm tra trong phần cài đặt MCP của Cursor.

### File mcp.json của VS Code nằm ở đâu trên Mac?

Mở nó bằng Command Palette, MCP: Open User Configuration. Với profile mặc định, nó nằm ở `~/Library/Application Support/Code/User/mcp.json`. Server cho workspace nằm trong `.vscode/mcp.json`. VS Code dùng key `servers` và `"type": "http"` cho server remote.

### Làm sao thêm HTTP MCP server vào Codex?

Thêm một bảng `[mcp_servers.<name>]` vào `~/.codex/config.toml` với `url`, và `bearer_token_env_var` hoặc `http_headers` cho token. Hoặc chạy `codex mcp add <name> --url <url>`.

### Sao không ghi thẳng vào ~/.claude.json cho nhanh?

Claude Code sở hữu file đó và giữ trong đó nhiều thứ hơn MCP server rất nhiều. Hãy dùng `claude mcp add --scope user` và `claude mcp remove`, và chỉ đọc file để hiển thị trạng thái.

### Claude Desktop có hỗ trợ MCP server remote trong file config không?

File config khởi chạy command local. Để kết nối tới HTTP server từ đó, hãy dùng một cầu nối như `mcp-remote` chạy bằng `npx`, với header truyền qua biến môi trường.

### Làm sao để không làm hỏng config của người dùng?

Parse nghiêm ngặt và từ chối file có comment, chỉ thay đổi entry của chính bạn, giữ thứ tự key và text của số, backup file cũ, thay thế atomic và giữ nguyên quyền file. Sau đó test bằng `initialize` và `tools/list` thật.

## Bước tiếp theo

Xem toàn bộ MCP server của Mirror Howl trong bài [Mobile MCP server là gì?](/blogs/what-is-mobile-mcp-server), và tải app từ [bản release mới nhất](https://github.com/proSamik/mirror-howl/releases/latest) hoặc [trang project](/projects/mirror-howl). Muốn đi sâu vào từng tool, đọc [claude mcp add và các scope của nó](/blogs/claude-mcp-add-claude-code-scopes) và [cài MCP server cho Codex](/blogs/codex-mcp-server-setup).

Nếu bạn làm một bản demo ngắn cho nút Connect của mình, [Subclip](subclip:inline-demo-recording) là trình edit video bằng AI có app macOS để biến bản quay màn hình thành một clip. Và nếu bạn viết tài liệu cài đặt cho MCP server của mình, [Rankizz](rankizz:inline-guide-tracking) có thể theo dõi xem bài hướng dẫn có lên top cho các từ khóa như "add mcp server to cursor" và có được AI search trích dẫn không.
