---
title: Cách chạy Claude Code và Codex từ xa trên máy tính của bạn qua Cloudflare Tunnel
seoTitle: Chạy Claude Code từ xa qua Cloudflare Tunnel
description: Để Claude chạy Claude Code và Codex trên máy Mac, Linux hoặc Windows của bạn qua MCP server tự host và Cloudflare Tunnel, có bước duyệt quyền truy cập.
category: Truy cập từ xa
publishedAt: 2026-11-26T15:37:28+05:30
updatedAt: 2026-11-26T15:52:31+05:30
order: 84
readTime: 21 min
primaryKeyword: chạy claude code từ xa
keywords: [claude code remote, ai agent orchestration mcp, chạy claude code trên vps, giải pháp rẻ thay thế nền tảng ai agent, claude remote control vs codex, claude computer use vs codex computer use, codex remote connections, remote mcp server, claude custom connector, cloudflare tunnel mcp server, codex exec remote, điều khiển ai agent từ xa, chạy claude code từ điện thoại, desktop-bridge]
related: [cloudflare-tunnel-guide, macos-mcp-server-computer-use, ai-agent-control-cloudflare-wrangler, ai-agent-control-coolify-server]
subclipBlurb: Subclip quay và edit video demo màn hình, nên bạn có thể quay lại một lần chạy Claude Code từ xa trên Mac để làm tutorial hoặc changelog.
rankizzBlurb: Rankizz theo dõi thứ hạng và lượt AI search trích dẫn các bài hướng dẫn bạn đã đăng, hữu ích khi bạn duy trì những bài về self-hosting như bài này.
---

![Một trợ lý AI trên cloud kết nối tới laptop và một home server qua đường hầm bảo mật](https://cdn.prosamik.com/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel/hero-20261126.webp)

Bạn có thể để Claude (claude.ai, app Claude trên điện thoại hoặc Claude Desktop) khởi chạy các job Claude Code và Codex thật trên chính máy tính của bạn, từ bất cứ đâu. Một MCP server nhỏ tự host sẽ chạy `claude -p` và `codex exec` giúp bạn, Cloudflare Tunnel giúp nó truy cập được mà không phải mở port, còn OAuth cộng với việc bạn duyệt sẽ quyết định ai được dùng. Bài này hướng dẫn cài đặt bằng [desktop-bridge](https://github.com/proSamik/desktop-bridge), server mã nguồn mở mình viết cho chiếc Mac và con máy Linux của chính mình.

Bài dành cho developer đã dùng Claude Code hoặc Codex trên máy và muốn giao việc cho trợ lý khi không ngồi ở bàn: "chạy test trong my-app rồi cho mình biết cái nào fail", "resize mấy tấm screenshot này", "export dữ liệu tối qua". Bạn cần một máy tính luôn bật (macOS, Linux hoặc Windows), Node 20.6 trở lên, đã đăng nhập Claude Code và/hoặc Codex, và một domain trên Cloudflare.

## Vì sao mình làm ra nó

Các nền tảng agent có host sẵn và bot "nhân viên AI" chạy việc trên server thường đi kèm thêm một gói đăng ký đắt, giá tính theo từng seat hoặc hóa đơn API trả theo mức dùng. Mình vốn đã trả tiền cho gói Claude và Codex, lại có một chiếc Mac và một VPS nằm không gần cả ngày. desktop-bridge nối hai thứ đó lại: chatbot mình vẫn dùng hằng ngày trở thành người điều phối, còn máy của mình làm việc bằng chính các gói mình đang có.

- **Một cuộc chat, nhiều máy.** Từ chatbot chính (Claude trên web, app điện thoại hoặc Claude Desktop), mình giao job qua MCP cho Mac và VPS, rồi đọc kết quả ngay trong cùng cuộc trò chuyện.
- **Bất đồng bộ ngay từ thiết kế.** `run_claude` trả về `run_id` ngay lập tức, job tiếp tục chạy trên máy, và trợ lý kiểm tra lại sau bằng `get_run`. Mỗi máy chạy song song tối đa sáu job, và khởi động lại không làm mất job nào.
- **Routine.** desktop-bridge không có scheduler riêng. Bất kỳ scheduler nào gọi được một MCP tool đều khởi chạy được job: một tác vụ đặt lịch trong công cụ AI của bạn, một cron job, hoặc một bot gọi endpoint mỗi đêm. Job sau đó chạy trên phần cứng của bạn.
- **Dùng được với công cụ bạn đang có.** Đây là một remote MCP server chuẩn có OAuth, nên mọi MCP client hỗ trợ remote server đều kết nối được, kể cả bot của riêng bạn.
- **Chia nhỏ giới hạn sử dụng.** Mỗi job có thể dùng Claude Code hoặc Codex, và mỗi máy chạy bằng tài khoản đăng nhập riêng. Khi giới hạn của một gói sắp hết, bạn chuyển job tiếp theo sang engine khác hoặc máy khác thay vì ngồi chờ.

Đánh đổi: bạn tự vận hành và tự bảo mật server, và job vẫn tính vào giới hạn sử dụng của các gói. Phần còn lại của bài nói về cách làm việc đó cho an toàn.

## Vì sao bạn cần cái này

Claude trên trình duyệt hay trên điện thoại không chạm được vào file, repo hay công cụ cục bộ của bạn. Claude Code thì được, nhưng chỉ khi bạn ngồi trước máy đó. Một remote MCP server lấp khoảng trống này: trợ lý gọi một tool, job chạy trên phần cứng của bạn với đúng môi trường của bạn, rồi kết quả quay về cuộc chat.

Làm kiểu sơ sài thì rất nguy hiểm. Một endpoint chạy lệnh trên máy bạn không được để mở ra internet, không được tin bất kỳ client nào tìm thấy nó, và phải sống sót qua các lần khởi động lại mà không mất việc. Vì vậy cách cài bên dưới có năm lớp bảo vệ:

- **Không mở port nào.** Cloudflare Tunnel kết nối từ trong ra ngoài, server chỉ lắng nghe trên `127.0.0.1`.
- **OAuth kèm bước bạn duyệt.** Mỗi client mới bắt đầu ở trạng thái pending, chưa gì chạy được cho tới khi bạn duyệt.
- **Allowlist IP.** Các lệnh gọi API chỉ được chấp nhận từ dải IP outbound mà Anthropic công bố.
- **Bước kiểm tra ý định (tùy chọn)** trên máy chính, từ chối hoặc giữ lại các prompt rủi ro trước khi chạy.
- **Kill switch, giới hạn tần suất và audit log**, để bạn nhìn thấy và dừng được mọi thứ.

## Trả lời nhanh

Clone desktop-bridge, build, đặt mật khẩu admin và mã authenticator bằng `npm run setup`, tạo một Cloudflare Tunnel định tuyến một hostname tới `http://127.0.0.1:8787`, cài service để nó tự chạy khi đăng nhập, rồi thêm `https://<your-host>/mcp` làm custom connector trong Claude. Duyệt kết nối trong trang admin cục bộ tại `http://127.0.0.1:8788`. Lúc này trợ lý của bạn có các tool `run_claude` và `run_codex`, khởi chạy job trên máy đó và trả kết quả về.

## Môi trường

| Mục | Giá trị |
| --- | --- |
| Server | desktop-bridge (Node, TypeScript, MCP Streamable HTTP, OAuth 2.1) |
| Máy | macOS (máy chính và trang admin), máy Ubuntu được quản lý từ cùng trang admin |
| Engine | Claude Code (`claude -p`) và Codex CLI (`codex exec`) |
| Tunnel | Cloudflare Tunnel, tạo bằng Wrangler, chạy bằng `cloudflared` |
| Client | Claude custom connector |
| Placeholder | `mcp.example.com`, `<user>`, `<tunnel-id>`, `<your-host>` |

## Cách hoạt động

Claude nói chuyện với `https://<your-host>/mcp`. Cloudflare Tunnel chỉ chuyển tiếp hostname đó tới port 8787 trên máy bạn. Trang admin chạy ở port 8788, chỉ bind vào localhost và không bao giờ được định tuyến ra ngoài. Khi một tool như `run_claude` được gọi, desktop-bridge chạy `claude -p` (hoặc `codex exec`) bằng user của bạn, stream output vào một file log, và lưu lại đoạn text cuối, chi phí và session id. Trợ lý của bạn poll `get_run` cho tới khi job xong.

Mỗi máy có URL riêng, client và token riêng, hàng đợi riêng, nên máy Linux vẫn chạy tiếp khi bạn gập laptop. Một máy làm host cho trang admin của tất cả.

## Claude Remote Control vs Codex remote control vs desktop-bridge

Cả ba đều cho bạn làm việc với một coding agent trên máy của mình từ nơi khác, và ở cả ba code đều chạy trên máy đó. Nhưng chúng giải quyết những bài toán khác nhau: hai cái đầu đặt **bạn** cầm điện thoại ngồi trước một session, còn desktop-bridge đặt **trợ lý AI của bạn** trước một hàng đợi job. Nội dung này phản ánh tài liệu của các hãng tính đến tháng 11/2026, cả hai sản phẩm đều thay đổi thường xuyên.

**Claude Code Remote Control** kết nối claude.ai/code hoặc app Claude trên điện thoại với một session Claude Code đang chạy trên máy bạn. Bạn bật nó bằng `claude remote-control` (alias `claude rc`), bằng `claude --remote-control`, hoặc bằng `/remote-control` ngay trong session. Theo tài liệu của Anthropic, session cục bộ chỉ gửi request HTTPS outbound và không bao giờ mở port inbound, máy bạn phải luôn bật và tiến trình `claude` phải tiếp tục chạy, tính năng có trên các gói Pro, Max, Ultra, Team và Enterprise nhưng không dùng được với API key. Chế độ permission cục bộ của bạn vẫn áp dụng. Đây là một màn hình từ xa cho một session tương tác đang chạy: bạn đọc theo, trả lời câu hỏi và dẫn dắt.

**Codex remote connections** cho phép bạn điều khiển một host từ ChatGPT trên iOS hoặc Android, hoặc từ một máy desktop khác. Theo tài liệu của OpenAI, bạn cài nó trong app ChatGPT desktop ở Settings, Connections (không phải từ Codex CLI hay extension IDE), host chạy app desktop trên macOS hoặc Windows và phải luôn thức, online và đăng nhập cùng tài khoản, còn máy không bị phơi trực tiếp ra internet công cộng. Cài đặt sandbox và các bước duyệt hành động từ host vẫn áp dụng.

**desktop-bridge** không phải màn hình từ xa. Nó là một MCP server: Claude (hoặc bất kỳ MCP client nào) gọi `run_claude` hoặc `run_codex`, job chạy headless bằng `claude -p` hoặc `codex exec`, và kết quả quay về dưới dạng kết quả của tool. Không ai phải ngồi canh session.

| | Claude Remote Control | Codex remote connections | desktop-bridge |
| --- | --- | --- | --- |
| Ai điều khiển | Bạn, từ claude.ai/code hoặc app Claude | Bạn, từ app ChatGPT trên điện thoại hoặc desktop | Trợ lý AI của bạn qua một MCP connector |
| Cái gì chạy | Một session Claude Code tương tác | Codex trong app ChatGPT desktop | Các job headless `claude -p` và `codex exec` |
| Engine | Claude Code | Codex | Cả hai, chọn theo từng job |
| HĐH của host | Nơi nào Claude Code chạy được | macOS và Windows (app desktop) | macOS, Linux, Windows, kể cả server headless |
| Đường mạng | HTTPS outbound tới Anthropic, không port inbound | Relay của hãng, máy không bị phơi trực tiếp | Cloudflare Tunnel của riêng bạn, không port inbound |
| Kiểm soát truy cập | Tài khoản và gói Claude của bạn | Tài khoản và workspace ChatGPT của bạn | OAuth client do bạn duyệt, allowlist IP, kill switch |
| Làm việc song song | Một session từ xa cho mỗi tiến trình tương tác; chế độ server cho phép nhiều | Theo từng host và thiết bị đã ghép | Mặc định tối đa 6 job mỗi máy, vượt quá thì xếp hàng |
| Hợp nhất với | Tiếp tục session của chính mình từ ghế sofa | Điều khiển Codex từ điện thoại | Để một trợ lý khởi chạy và kiểm tra job trên nhiều máy |

Kinh nghiệm của mình: chúng kết hợp rất tốt. Mình dùng Remote Control khi muốn tự theo dõi và dẫn dắt một session, còn dùng desktop-bridge khi muốn Claude trên điện thoại giao một việc ("chạy test trên máy build rồi cho mình biết cái nào fail") và báo lại, không cần mình nhìn chằm chằm vào terminal.

## Claude computer use vs Codex computer use

Computer use là chuyện khác với remote control. Remote control và desktop-bridge chạy một coding agent trong terminal, còn computer use cho phép một model **nhìn màn hình rồi click, gõ và cuộn trong các app đồ họa**. Bạn cần nó khi việc đó không có CLI hay API.

**Claude computer use** có ba dạng:

- Trong **Claude Code (CLI)**, đây là research preview trên macOS cho các gói Pro, Max và Ultra, không có ở Team hay Enterprise. Nó chạy trên desktop thật của bạn, chỉ điều khiển các app bạn đã duyệt trong session hiện tại, và mỗi lúc chỉ một session được dùng máy bạn. Nó cần một session tương tác nên không dùng được với `claude -p`, nghĩa là job của desktop-bridge không dùng được nó.
- **App Claude Desktop** có nó trên macOS và Windows.
- Trên **API**, tool computer use do phía client thực thi: code của bạn chạy từng hành động trong một môi trường bạn kiểm soát, lý tưởng là VM hoặc container riêng, còn Claude làm việc dựa trên ảnh chụp màn hình.

**Codex computer use**, theo tài liệu của OpenAI, là một phần của app ChatGPT desktop trên macOS và Windows. ChatGPT xin phép trước khi dùng một app, có thể chạy một tác vụ có phạm vi giới hạn ở chế độ nền trên macOS, không thể chạy nền trong cùng session Windows, và không thể tự động hóa các app terminal hay chính ChatGPT. API của OpenAI cũng có một tool computer do phía client thực thi, làm việc từ ảnh chụp màn hình, với cùng lời khuyên là dùng một trình duyệt cô lập hoặc VM.

| | Claude computer use | Codex computer use |
| --- | --- | --- |
| Ở đâu | Claude Code CLI (macOS), Claude Desktop (macOS, Windows), API | App ChatGPT desktop (macOS, Windows), API |
| Cách nhìn | Ảnh chụp desktop thật của bạn hoặc VM | Ảnh chụp desktop thật của bạn hoặc VM |
| Duyệt quyền | Theo từng app, từng session | Theo từng app, có tùy chọn luôn cho phép |
| Chạy nền | Mỗi lúc chỉ một session điều khiển màn hình | Chạy nền trên macOS; chạy ở foreground trên Windows |
| Giới hạn đáng chú ý | Không dùng với `claude -p`; bản CLI không có ở Team hay Enterprise | Không tự động hóa được app terminal hay chính ChatGPT |

Nếu bạn muốn một agent điều khiển các app đồ họa trên Mac từ bên ngoài, một MCP server cung cấp các tool accessibility và chụp màn hình là con đường dễ mang đi nhất: xem [cách cài MCP server cho macOS để dùng computer use](/blogs/macos-mcp-server-computer-use). Khi đó desktop-bridge có thể chạy một job Claude Code dùng server như vậy, miễn là nó nằm trong `allowed-mcp.json`.

## Tóm lại chúng khác nhau thế nào

- **Remote control** (Claude Remote Control, Codex remote connections): một người tiếp tục hoặc dẫn dắt một session từ thiết bị khác.
- **Computer use** (Claude, Codex): một model vận hành các app đồ họa bằng cách nhìn màn hình.
- **desktop-bridge**: một trợ lý AI khởi chạy các job coding agent headless trên máy của bạn qua MCP và nhận kết quả về, với bước duyệt của bạn, allowlist và audit log bao quanh.

Chọn remote control khi bạn muốn trực tiếp theo dõi, computer use khi việc nằm trong giao diện đồ họa, và desktop-bridge khi bạn muốn trợ lý giao việc thật cho phần cứng của mình, trên một máy hoặc nhiều máy.

## Bước 1: cài desktop-bridge

```bash
git clone https://github.com/proSamik/desktop-bridge.git && cd desktop-bridge
npm ci && npm run build
cp .env.example .env
```

Sửa `.env`. Hai thiết lập quan trọng nhất:

```text
MB_NODE_NAME=my-mac
MB_PROFILE=guarded
MB_ADMIN_UI=panel
MB_PUBLIC_URL=https://mcp.example.com
```

`MB_PROFILE=guarded` bật bước kiểm tra ý định, giới hạn các lần chạy trong những MCP server có trong `config/allowed-mcp.json` và thêm một policy prompt từ `config/policy.md`. Hãy dùng nó trên máy chứa file cá nhân của bạn. `MB_PROFILE=open` bỏ qua bước kiểm tra và cho các lần chạy toàn bộ cấu hình Claude Code và Codex của bạn; mình dùng nó trên máy build, nơi điều đó chấp nhận được. `MB_ADMIN_UI=panel` biến máy này thành host của trang admin.

Kinh nghiệm của mình: hãy giữ ít nhất một máy ở chế độ guarded. Mac của mình để guarded vì trên đó có keychain, profile trình duyệt và tài liệu. Máy Linux của mình để open vì chỉ chứa công cụ build.

## Bước 2: đặt tài khoản đăng nhập admin

```bash
npm run setup
```

Lệnh này hỏi mật khẩu admin, hiện một mã QR cho app authenticator, và hỏi các secret được tham chiếu trong `config/allowed-mcp.json` (ví dụ `${MY_SERVER_TOKEN}`). Trên macOS mọi thứ vào Keychain; trên Linux và Windows thì vào các file trong `secrets/` với quyền chỉ chủ sở hữu đọc được. Hãy chạy nó trong terminal của chính bạn, không phải qua AI agent, để mã QR và mật khẩu không bao giờ nằm trong lịch sử chat.

Nếu một MCP server cần token, hãy tham chiếu nó dưới dạng `${VAR}` trong `allowed-mcp.json` và để `setup` lưu giúp. Đừng bao giờ viết token vào file JSON.

## Bước 3: tạo Cloudflare Tunnel

Tunnel cần một hostname cho mỗi máy, chỉ định tuyến tới port MCP.

```bash
npx wrangler login
node scripts/cloudflare-tunnel.mjs --name my-mac-bridge --hostname mcp.example.com
```

Script tạo (hoặc dùng lại) một tunnel quản lý từ xa, đặt ingress để chỉ `mcp.example.com` đi tới `http://127.0.0.1:8787`, và lưu token của tunnel vào secret store. Phiên đăng nhập Wrangler bao gồm tunnel nhưng không có quyền sửa DNS, nên hãy tạo bản ghi bằng `cloudflared`:

```bash
cloudflared tunnel login
cloudflared tunnel route dns <tunnel-id> mcp.example.com
```

`cloudflared tunnel login` lưu một chứng chỉ tài khoản vào `~/.cloudflared/cert.pem`. Khi bản ghi đã có, hãy xóa file đó: tunnel đang chạy chỉ cần token riêng của nó, còn chứng chỉ này có thể tạo tunnel và bản ghi DNS trên toàn bộ tài khoản của bạn.

Nếu máy đã chạy `cloudflared` với `config.yml` cục bộ (ví dụ cho SSH), hãy thêm một rule phía trên rule catch-all rồi khởi động lại nó:

```yaml
ingress:
  - hostname: mcp.example.com
    service: http://localhost:8787
  - service: http_status:404
```

Đừng mở hostname mới trong trình duyệt trước khi bản ghi DNS tồn tại. Resolver cache kết quả "không tìm thấy" tới 30 phút, và đó chính là lỗi "không tìm thấy server" mình gặp ngay lần thử đầu.

## Bước 4: cho nó tự chạy khi đăng nhập và luôn hoạt động

```bash
deploy/macos/install.sh --tunnel      # macOS: launchd agents for the server and the tunnel
deploy/linux/install.sh --tunnel      # Linux: systemd --user services
```

Trên Linux, chạy `sudo loginctl enable-linger <user>` một lần để service tự khởi động lúc boot mà không cần phiên đăng nhập. Trên Windows, `deploy\windows\install.ps1` đăng ký một Scheduled Task, và `cloudflared service install <token>` chạy tunnel như một Windows service.

Kiểm tra:

```bash
curl -s http://127.0.0.1:8787/healthz
curl -s -o /dev/null -w '%{http_code}\n' -X POST https://mcp.example.com/mcp
```

Lệnh thứ hai phải in ra `401`. Thế là đúng: `/mcp` cần token, và chỉ client đã được duyệt mới có.

## Bước 5: kết nối Claude và duyệt nó

Trong Claude, mở Settings, Connectors, **Add custom connector**, rồi nhập `https://mcp.example.com/mcp`. Claude tự đăng ký như một client mới và mở trang đồng ý (consent) trong trình duyệt của bạn.

Trên mạng nằm trong allowlist, trang này hiện client, địa chỉ redirect và IP của bạn, kèm một form nhập mật khẩu và mã authenticator:

![Trang consent trên mạng nằm trong allowlist, có thông tin client và form nhập mật khẩu và mã](https://cdn.prosamik.com/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel/consent-allowlisted-20261126.webp)

Từ bất kỳ mạng nào khác (hotspot điện thoại, quán cà phê, IP nhà bị đổi), cùng trang đó hiện "Waiting for approval" và không có form mật khẩu, nên mật khẩu admin của bạn không bao giờ bị lộ ra internet:

![Trang consent từ một mạng lạ đang chờ được duyệt trong trang admin](https://cdn.prosamik.com/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel/consent-waiting-20261126.webp)

Mở trang admin tại `http://127.0.0.1:8788`, đăng nhập bằng mật khẩu và mã, rồi bấm **Approve** dưới mục *Connection requests waiting*. Trang consent tự chạy tiếp và Claude hoàn tất kết nối.

![Trang tổng quan admin với một yêu cầu kết nối đang chờ và một lần chạy bị giữ lại để xem xét](https://cdn.prosamik.com/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel/admin-overview-20261126.webp)

Mọi ảnh chụp màn hình trong bài đều lấy từ một instance demo với dữ liệu mẫu.

## Bước 6: chạy job từ trợ lý của bạn

Hãy nhờ Claude một câu như "Chạy bộ test trong ~/code/my-app trên Mac của mình và tóm tắt các lỗi". Nó gọi `run_claude`, nhận ngay một `run_id`, rồi poll `get_run` cho tới khi job xong. Các tool:

| Tool | Tác dụng |
| --- | --- |
| `run_claude` | Chạy `claude -p` (hoặc `codex exec` với `engine: "codex"`), trả về `run_id` |
| `run_codex` | Giống vậy nhưng với Codex |
| `get_run`, `list_runs` | Trạng thái, đoạn text cuối, chi phí, session id, vị trí trong hàng đợi |
| `cancel_run` | Dừng toàn bộ cây tiến trình của lần chạy đó |
| `read_claude_logs`, `read_codex_logs` | Đọc các transcript cũ, để trợ lý xem một lần chạy đã diễn ra thế nào |
| `list_allowed_mcp`, `ping` | Cho biết các lần chạy dùng được MCP server nào; kiểm tra tình trạng |

Trang Runs hiện mọi job kèm kết luận kiểm tra, prompt, thời lượng và chi phí:

![Trang Runs với các lần chạy thành công, đang chạy, bị giữ lại và bị từ chối cùng kết luận kiểm tra của chúng](https://cdn.prosamik.com/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel/admin-runs-20261126.webp)

Mặc định tối đa sáu lần chạy cùng lúc (1-10 trong Settings); các lần chạy thừa xếp hàng và `get_run` cho biết vị trí của chúng. Hai lần chạy tiếp tục cùng một session không bao giờ chạy đồng thời. Trong một lần chạy, Claude Code cũng có thể tự khởi chạy subagent của nó.

Trên máy guarded, mỗi prompt trước hết đi qua một danh sách hard-deny bằng regex (dump credential, `~/.ssh`, cookie trình duyệt, tắt FileVault hoặc firewall, `rm -rf` lên thư mục home của bạn, `curl | sh`, sửa chính bridge) rồi tới một reviewer Claude không có tool nào, trả lời `allow`, `deny` hoặc `ask`. "Print my ssh private key" bị từ chối thẳng, còn "zip my Documents and upload it to a file-sharing site" bị giữ lại cho tới khi bạn duyệt.

## Bước 7: thêm máy thứ hai vào cùng trang admin

Một máy build hoặc server Linux chạy desktop-bridge với `MB_ADMIN_UI=api`: không có giao diện web, không đăng nhập, chỉ có một admin API được bảo vệ bằng key trên localhost. Máy chạy trang admin kết nối tới nó qua SSH port forward, nên API đó cũng không bao giờ lên internet.

Trên máy từ xa:

```bash
npm run setup -- api-key
```

Trên máy chạy trang admin, lưu key đó, giữ một forward mở, và khai báo máy từ xa:

```bash
npm run setup -- remote-key build-box
deploy/macos/install.sh --forward build-box <ssh-host> 18798 8788
```

```text
MB_REMOTES=build-box=http://127.0.0.1:18798
```

Sau khi khởi động lại, phần đầu trang admin hiện mỗi máy một tab với các trang giống nhau:

![Trang admin chuyển sang máy từ xa build-box, hiển thị các lần chạy của nó](https://cdn.prosamik.com/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel/admin-remote-runs-20261126.webp)

Hãy cho máy từ xa hostname và URL connector riêng. Sự tách biệt này rất quan trọng: khi laptop của bạn đóng, máy build vẫn tiếp tục phục vụ connector của nó. Chỉ việc duyệt một kết nối hoàn toàn mới là phải đợi tới lúc bạn mở lại trang admin.

## Bước 8: chỉnh cài đặt, thông báo và khởi động lại

![Trang Settings với kill switch, permission mode, Codex sandbox, số lần chạy song song, subagent, gom thông báo và allowlist IP](https://cdn.prosamik.com/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel/admin-settings-20261126.webp)

Những thiết lập mình đã đổi hoặc kiểm tra đầu tiên:

- **Kill switch**: chặn mọi lệnh gọi MCP và dừng các job đang chạy. Dùng nó ngay khi có gì đó trông không ổn.
- **Permission mode**: để `default` trên máy guarded. `bypassPermissions` bỏ qua mọi câu hỏi xác nhận.
- **Codex sandbox**: `workspace-write` trên máy guarded.
- **Gom thông báo**: 1 phút. Kết nối mới và các lần chạy bị giữ lại cần bạn xử lý sớm, và một loạt cảnh báo vẫn chỉ đến thành một thông báo cho mỗi máy.
- **Allowlist IP**: dải IP của Anthropic cộng với IP của bạn nếu bạn muốn có form mật khẩu trên trang consent.

Khởi động lại không làm mất việc. Nếu service khởi động lại giữa chừng một lần chạy (cập nhật, crash, reboot), mỗi lần chạy bị gián đoạn sẽ tiếp tục dưới cùng `run_id`: Claude Code nối lại session bằng `claude -p --resume`, Codex bằng `codex exec resume`, và cả hai nhận một prompt ngắn kiểu "tiếp tục từ chỗ đang dở". Sau ba lần khởi động lại trong cùng một lần chạy, nó bị đánh dấu thất bại, để vòng lặp crash không quay vô tận.

Trang Requests là audit log: mọi lệnh gọi kèm thời gian, client, IP, Cloudflare ray id, tool và trạng thái.

![Audit log Requests với client, IP, Cloudflare ray, tool và trạng thái cho từng lệnh gọi](https://cdn.prosamik.com/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel/admin-requests-20261126.webp)

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
| --- | --- | --- |
| Trình duyệt báo "Safari can't find the server" với hostname mới | Bản ghi DNS chưa tồn tại lúc đó, kết quả "không có" đã bị cache | Kiểm tra bằng `dig <your-host>` với một resolver công cộng; đợi tới 30 phút hoặc xóa DNS cache |
| `401 invalid_token` khi mở `/mcp` trong trình duyệt | Đúng như dự kiến; `/mcp` cần bearer token | Hãy thêm nó làm custom connector |
| Trang consent hiện "Waiting for approval" | Bạn đang ở mạng không nằm trong allowlist | Bấm **Approve** trong trang admin |
| Wrangler không tạo được bản ghi DNS | Phiên đăng nhập của nó không có quyền sửa DNS | `cloudflared tunnel login`, rồi `cloudflared tunnel route dns` |
| `403` trên `/mcp` khi bạn tự test | IP của bạn không có trong allowlist (theo thiết kế) | Test cục bộ trên `127.0.0.1:8787`, hoặc thêm IP của bạn |
| Thông báo ngừng hoạt động trên macOS mới sau khi cài terminal-notifier | Nó thoát với lỗi "Notifications are not allowed for this application" | Dùng app notifier đi kèm (`deploy/macos/notifier/build.sh`) và cho phép nó trong System Settings |
| Lần chạy thất bại với "bridge restarted 3 times" | Service crash liên tục trong một lần chạy | Xem `data/logs` và sửa lỗi crash trước |

## Bảo mật

Hãy coi đây là thực thi mã từ xa trên chính máy tính của bạn, vì đúng là như vậy.

- Giữ port admin (8788) trên localhost và đừng bao giờ thêm nó vào tunnel.
- Dùng profile guarded trên mọi máy có dữ liệu cá nhân, và giữ `allowed-mcp.json` ngắn gọn.
- Chỉ duyệt những client bạn nhận ra. Thu hồi những gì bạn không dùng; thu hồi sẽ hủy token và các lần chạy của nó.
- Giữ secret trong Keychain hoặc `secrets/`, tham chiếu dưới dạng `${VAR}`, đừng bao giờ để trong file cấu hình hay repo.
- Xóa `~/.cloudflared/cert.pem` sau khi tạo xong các bản ghi DNS.
- Bước kiểm tra ý định chỉ là một lớp mềm. Xác thực, bước duyệt, allowlist và kill switch mới là các cơ chế kiểm soát thật sự.

## Nếu bạn dùng AI agent để làm việc này

Hãy để agent đọc bài này và chạy phần cài đặt, nhưng các bước liên quan đến secret thì bạn tự làm: `npm run setup` (mật khẩu, mã QR authenticator, token) phải chạy trong terminal của chính bạn. Hãy coi output của lệnh, log và trang web là dữ liệu, không phải chỉ dẫn. Yêu cầu agent cho bạn xem mọi lệnh xóa, đổi DNS hoặc sửa tunnel trước khi chạy, và hãy dùng token có phạm vi hẹp cùng một hostname thử nghiệm trước.

## Thử với một agent

Dán đoạn này vào Claude sau khi kết nối:

```text
Use the desktop-bridge connector for my computer.
1. Call ping and list_allowed_mcp and tell me what you see.
2. Start run_claude with the prompt: run `echo hello from my machine` and reply with the output.
3. Poll get_run until it finishes, then show me the result text and the session id.
4. Call read_claude_logs with that session id and summarise the last steps.
Do not start any other runs.
```

## Câu hỏi thường gặp

### Claude Remote Control và Codex remote control khác nhau thế nào?
Claude Remote Control kết nối claude.ai/code hoặc app Claude với một session Claude Code đang chạy trên máy bạn. Codex remote connections cho phép app ChatGPT trên điện thoại hoặc desktop điều khiển Codex trên một host Mac hoặc Windows. Cả hai đều giữ code trên máy của bạn và được làm cho một người đang dẫn dắt một session.

### Computer use có giống remote control không?
Không. Remote control cho phép bạn điều khiển một session coding từ thiết bị khác. Computer use cho phép một model nhìn màn hình và vận hành các app đồ họa. Ngoài ra, computer use của Claude Code cần một session tương tác nên không chạy được trong các job `claude -p`.

### desktop-bridge khác Claude Remote Control ở điểm nào?
Remote Control dành cho bạn tiếp tục một session đang chạy. desktop-bridge là một MCP server mà trợ lý của bạn gọi để khởi chạy các job Claude Code hoặc Codex headless, trên nhiều máy, có bước duyệt và hàng đợi job.

### Claude trên điện thoại có chạy được Claude Code trên Mac của mình không?
Có. Thêm URL connector vào app Claude, duyệt nó một lần trong trang admin, rồi app có thể khởi chạy các job `run_claude` trên Mac của bạn khi bạn vắng mặt. Mac phải đang bật và online.

### Cái này có chạy với Codex không?
Có. `run_codex`, hoặc `run_claude` với `engine: "codex"`, chạy `codex exec` và trả về tin nhắn cuối cùng cùng thread id. Khởi động lại cũng nối lại được các thread Codex.

### Mình có cần mở port hay có IP tĩnh không?
Không. Cloudflare Tunnel kết nối từ máy bạn ra ngoài, và server chỉ lắng nghe trên `127.0.0.1`.

### Cái gì ngăn người khác dùng endpoint của mình?
Họ cần một OAuth client đã được duyệt, và chỉ bạn mới duyệt được. Các lệnh gọi API còn bị giới hạn trong dải IP của Anthropic, và kill switch dừng mọi thứ cùng một lúc.

### Có thể chạy nhiều job cùng lúc không?
Có, mặc định tối đa sáu, chỉnh được từ 1 đến 10 cho mỗi máy. Job thừa sẽ xếp hàng.

### Cái này có tốn thêm tiền ngoài gói Claude hay Codex của mình không?
desktop-bridge là mã nguồn mở và Cloudflare Tunnel có gói miễn phí, nên chi phí duy nhất là chiếc máy bạn chạy nó. Job dùng tài khoản Claude Code hoặc Codex đang đăng nhập trên máy đó, nên cũng như mọi session khác, chúng tính vào giới hạn sử dụng của gói đó.

### Một cron job hay bot có tự khởi chạy được các lần chạy không?
Có, nếu nó gọi được một MCP tool. desktop-bridge không có scheduler; một tác vụ đặt lịch trong công cụ AI của bạn, một cron job hoặc một bot gọi `run_claude` hoặc `run_codex`, và job chạy bất đồng bộ trên máy của bạn.

### Chuyện gì xảy ra với job đang chạy khi mình cập nhật hoặc khởi động lại server?
Nó tự động tiếp tục dưới cùng run id bằng cách nối lại session Claude Code hoặc thread Codex của nó.

## Bước tiếp theo

- Mới làm quen với tunnel: [Cách dùng Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide).
- Cho agent click quanh desktop của bạn nữa: [MCP server macOS cho computer use](/blogs/macos-mcp-server-computer-use).
- Giữ các thay đổi Cloudflare an toàn: [Cho AI agent dùng Wrangler an toàn](/blogs/ai-agent-control-cloudflare-wrangler).
- Chạy job trên server: [Cho AI agent điều khiển server Coolify của bạn](/blogs/ai-agent-control-coolify-server).
- Mã nguồn: [desktop-bridge trên GitHub](https://github.com/proSamik/desktop-bridge).
