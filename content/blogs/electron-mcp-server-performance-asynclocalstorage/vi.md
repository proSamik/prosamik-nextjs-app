---
title: Làm MCP server trong app Electron nhanh gấp 50 lần (build một lần, dùng AsyncLocalStorage)
seoTitle: Tăng tốc MCP server trong Electron gấp 50 lần
description: Đừng build lại MCP server với hàng trăm tool trên mỗi request. Build một lần, truyền context từng request bằng AsyncLocalStorage. Kèm số đo thực tế.
category: MCP server
publishedAt: 2026-12-01T06:28:29+05:30
updatedAt: 2026-12-01T06:28:29+05:30
order: 138
readTime: 15 min
primaryKeyword: hiệu năng mcp server electron
keywords: [electron mcp server, hiệu năng mcp server, asynclocalstorage mcp, mcp streamable http theo từng request, mcp server tốn ram đột biến, electron main process bị chặn, electron utilityprocess mcp, benchmark code electron trong node, cache tools list mcp, mcp server cho nhiều agent]
related: [swift-ios-app-mcp-server-wifi, deploy-mcp-server-nextjs-coolify, mcp-relay-cloudflare-durable-objects, claude-mcp-add-claude-code-scopes]
subclipBlurb: Subclip, trình edit video AI trên desktop của mình, chạy MCP server này ngay trong app Electron, nên nhiều agent Claude Code hoặc Codex có thể edit các dự án video khác nhau cùng lúc mà app không bị chậm.
rankizzBlurb: Rankizz theo dõi xem các bài hướng dẫn cho developer như bài này có lên hạng Google và được AI search trích dẫn hay không, gồm web app, REST API và MCP server.
---

Nếu app Electron của bạn phục vụ MCP qua HTTP và tạo một đối tượng server mới cho mỗi request, thì mỗi lệnh gọi lại phải trả giá để đăng ký lại toàn bộ tool và schema đầu vào, ngay trên main process. Hãy build bộ tool một lần, cho mỗi request một đối tượng nhỏ xíu của riêng nó, và để các handler của tool đọc "ai đang gọi" từ `AsyncLocalStorage`. Trong app của mình, một lệnh gọi tool giảm từ 47 ms xuống 0,8 ms, còn với 8 agent gọi song song thì median giảm từ 407 ms xuống 3,4 ms.

Bài này dành cho developer nhúng MCP server vào app desktop (Electron hoặc Node thuần) và thấy nó chậm hẳn khi có nhiều AI agent kết nối. Bài viết từ một lần build thật: MCP server bên trong trình edit video desktop Subclip của mình, cung cấp khoảng 400 tool cho Claude Code, Codex và các agent khác. Các đoạn code cố tình ngắn và đơn giản hoá. Chúng cho thấy pattern, không phải code của app.

![Sơ đồ: bên trái là "Trước". Agent 1, Agent 2 và Agent N mỗi bên gửi một POST /mcp, và mỗi request build một server mới với khoảng 400 tool cùng schema, tốn 47 ms mỗi lệnh gọi và nhân bộ nhớ lên khi có đợt request dồn dập. Bên phải là "Sau". Mỗi request của agent nhận một server nhẹ cộng context riêng, và mọi server nhẹ đều trỏ tới một bộ tool dùng chung được build một lần, khoảng 27 MB, cho 0,8 ms mỗi lệnh gọi và bộ nhớ phẳng.](https://cdn.prosamik.com/blogs/electron-mcp-server-performance-asynclocalstorage/mcp-build-once-architecture-20261201.svg)

## Trả lời nhanh

1. Đo trước. Chạy MCP service thật bên ngoài Electron với một module `electron` giả, rồi đo một lệnh gọi đơn lẻ và 8 lệnh gọi song song.
2. Build registry tool một lần cho mỗi loại caller (ví dụ: client bên ngoài, agent trong app, agent gắn với một project) và cache `tools/list`.
3. Với mỗi request, chỉ tạo một server nhẹ trỏ tới các handler dùng chung.
4. Đặt session và project của caller vào store `AsyncLocalStorage`, và bắt mọi tool đọc chúng qua getter ở mỗi lần gọi, không bao giờ đọc từ closure bị bắt lúc build.
5. Thả mọi tham chiếu tới các object của request khi nó kết thúc, để timer bật lên trong lúc request không giữ chúng sống mãi.

```ts
// src/mcp/context.ts
import { AsyncLocalStorage } from 'node:async_hooks';

type Caller = { sessionId: string; projectId?: string };
const callerStore = new AsyncLocalStorage<Caller>();

export const runAs = <T>(caller: Caller, fn: () => Promise<T>) => callerStore.run(caller, fn);
export const caller = (): Caller => {
  const c = callerStore.getStore();
  if (!c) throw new Error('No MCP caller in context');
  return c;
};
```

## Mình chạy thử trên cấu hình nào

| Mục | Giá trị |
|---|---|
| App | App desktop Electron, MCP server chạy trên main process |
| Transport | Streamable HTTP trên `127.0.0.1`, bearer token |
| Tool | Khoảng 400 tool có JSON input schema (lúc đầu đếm được 367) |
| SDK | TypeScript MCP SDK chính thức |
| Client | Claude Code (subagent thật), client HTTP thô để bench, client SDK để bench |
| Máy | Một chiếc Mac Apple Silicon 8 nhân |
| Bench | MCP service thật được bundle và chạy bằng Node thuần, kèm một stub Electron |

## Vấn đề: mỗi request build một server

Mỗi HTTP request tới `/mcp` tạo một đối tượng server mới của SDK và đăng ký mọi tool lên nó. Đăng ký tool không miễn phí. SDK biến mỗi input schema thành một validator và giữ metadata cho từng tool. Với khoảng 400 tool, phần việc này chiếm gần hết 47 ms của một lệnh gọi, và tất cả chạy trên main process của Electron, cùng thread xử lý sự kiện cửa sổ và IPC.

Có hai thứ làm mọi chuyện tệ hơn khi có nhiều agent:

- **Một đối tượng server chỉ trả lời một request tại một thời điểm.** Các object SDK mình dùng không được thiết kế để nhiều request đồng thời dùng chung, nên một đợt 16 lệnh gọi build ra 16 bản đầy đủ chạy song song.
- **Bộ nhớ vọt lên khi có đợt dồn dập.** Bộ tool đầy đủ tốn khoảng 30 đến 50 MB mỗi bản. Trong một lần test, main process đi từ 112 MB lên 835 MB rồi về lại 112 MB trong vòng 30 giây. Khi có 10 agent trở lên bắn cùng lúc, chuyện này có thể đẩy một máy thiếu RAM vào swap hoặc làm sập một lần export đang chạy.

Cách sửa đầu tiên của mình là một pool nhỏ tái sử dụng các server đã build khi các lệnh gọi đến lần lượt. Cách đó giúp được các lệnh gọi tuần tự, nhưng một đợt song song vẫn build một bản cho mỗi lệnh gọi. Cách sửa đúng là thôi gắn bộ tool với request.

## Bước 1: Benchmark service thật bên ngoài Electron

Không đo được thì không cải thiện được, mà đo bên trong một app Electron đang chạy thì rất nhiễu. Mình bundle MCP service thật và chạy nó bằng Node thuần trên một port trống, với thư mục home tạm rỗng. Vấn đề duy nhất là service import `electron`, thứ mà Node thuần không có. Một module stub nhỏ giải quyết được chuyện này.

```js
// bench/electron-stub.cjs (simplified on purpose)
const os = require('node:os');
const path = require('node:path');
const home = process.env.BENCH_HOME || path.join(os.tmpdir(), 'mcp-bench-home');

module.exports = {
  app: {
    getPath: (name) => path.join(home, name),
    getVersion: () => '0.0.0-bench',
    isPackaged: false,
    on() {}, whenReady: () => Promise.resolve(),
  },
  shell: { showItemInFolder() {}, openExternal: async () => {} },
  screen: { getAllDisplays: () => [] },
  ipcMain: { handle() {}, on() {} },
  BrowserWindow: class { static getAllWindows() { return []; } },
};
```

Trỏ bundler vào stub bằng alias (với esbuild là `alias: { electron: './bench/electron-stub.cjs' }`), rồi chạy bundle với token và port cố định. Sau đó đo các lệnh gọi bằng hai client:

- một client HTTP thô gửi `initialize`, `tools/list` và một `tools/call` rẻ, gọi lần lượt từng cái và 8 cái song song;
- client SDK chính thức, vì agent thật kết nối theo cách đó, và nó có thêm overhead riêng.

```js
// bench/client.mjs (simplified on purpose)
const url = 'http://127.0.0.1:<port>/mcp';
const headers = {
  'content-type': 'application/json',
  accept: 'application/json, text/event-stream',
  authorization: `Bearer ${process.env.BENCH_TOKEN}`,
};
const call = (id) => fetch(url, { method: 'POST', headers, body: JSON.stringify({
  jsonrpc: '2.0', id, method: 'tools/call', params: { name: 'list_projects', arguments: {} },
}) });

const time = async (fn) => { const t = performance.now(); await fn(); return performance.now() - t; };
const single = [];
for (let i = 0; i < 50; i++) single.push(await time(() => call(i)));
const parallel = await Promise.all(Array.from({ length: 8 }, (_, i) => time(() => call(100 + i))));
const median = (a) => a.sort((x, y) => x - y)[Math.floor(a.length / 2)];
console.log({ singleMs: median(single), parallel8Ms: median(parallel) });
```

Số đo nên ổn định giữa các lần chạy. Số của mình trước khi đổi gì: 47 ms cho một lệnh gọi, median 407 ms khi gọi 8 song song, 72 ms cho `tools/list`.

Chỉ stub những gì các đường code bạn bench thật sự chạm tới. Trong service của mình, Electron chỉ được dùng trực tiếp ở vài chỗ (mở file trong Finder, đọc danh sách màn hình). Mọi thứ còn lại đi qua callback vào phần còn lại của app, nên stub mới nhỏ như vậy.

## Bước 2: Build bộ tool một lần cho mỗi loại caller

Không phải caller nào cũng thấy cùng một bộ tool. Client bên ngoài thấy tất cả, agent gắn với một project thấy ít hơn, còn agent recorder có tool riêng. Vậy nên hãy build một registry cho mỗi "dạng" caller, giữ lại và tái sử dụng cho mọi request thuộc dạng đó.

```ts
// src/mcp/registry.ts (simplified on purpose)
type Shape = 'external' | 'agent' | 'agent-bound' | 'recorder';
type Tool = { name: string; description: string; inputSchema: object; handler: (args: unknown) => Promise<unknown> };

const registries = new Map<Shape, { tools: Map<string, Tool>; listJson: object; lastUsed: number }>();

export function registryFor(shape: Shape) {
  let r = registries.get(shape);
  if (!r) {
    const tools = new Map(buildTools(shape).map((t) => [t.name, t])); // the expensive part, now once
    const listJson = { tools: [...tools.values()].map(({ handler, ...meta }) => meta) }; // cached tools/list
    r = { tools, listJson, lastUsed: Date.now() };
    registries.set(shape, r);
  }
  r.lastUsed = Date.now();
  return r;
}
```

Có hai chi tiết quan trọng:

- **Cache `tools/list`.** Serialize 400 schema ở mỗi request list là việc làm thừa. Hãy build JSON của list một lần cùng với registry. Của mình đi từ 72 ms xuống 4,6 ms.
- **Giải phóng registry khi không dùng.** Bộ tool dùng chung của mình tốn khoảng 27 MB. Mình bỏ nó sau 60 giây không dùng và build lại ở lần gọi kế tiếp, để một app nằm im trên menu bar không giữ nó mãi.

## Bước 3: Mang caller theo bằng AsyncLocalStorage

Đây là phần khiến việc dùng chung trở nên an toàn. Khi server được build lại cho mỗi request, handler của tool có thể bắt caller vào closure lúc build: "server này thuộc session X, project Y". Handler dùng chung không làm vậy được. Nó phải hỏi "ai đang gọi ngay lúc này?" ở mỗi lệnh gọi.

`AsyncLocalStorage` trả lời đúng câu hỏi đó. Bạn bọc việc xử lý request trong `store.run(caller, fn)`, và mọi `await` bên trong `fn`, sâu đến đâu cũng vậy, đều thấy cùng một store. Tám request song song mỗi cái thấy giá trị của riêng mình, dù chạy cùng các hàm handler.

```ts
// src/mcp/http.ts (simplified on purpose)
import { runAs } from './context';
import { registryFor } from './registry';

export async function handleMcpPost(req: IncomingMessage, res: ServerResponse) {
  const auth = await authenticate(req);                 // token -> session
  const caller = { sessionId: auth.sessionId, projectId: auth.boundProjectId };
  const shape = shapeFor(auth);
  await runAs(caller, async () => {
    const server = lightServer(registryFor(shape));     // Step 4
    await server.handle(req, res);
  });
}
```

Sau đó đổi mọi tool từng dùng giá trị bị bắt sang đọc qua getter:

```ts
// src/mcp/tools/rename-project.ts (simplified on purpose)
import { caller } from '../context';

export const renameProject: Tool = {
  name: 'rename_project',
  description: 'Rename a project you own.',
  inputSchema: { type: 'object', properties: { projectId: { type: 'string' }, name: { type: 'string' } }, required: ['name'] },
  async handler(args: { projectId?: string; name: string }) {
    const { projectId: bound } = caller();              // read per call, never at build time
    const target = bound ?? args.projectId;
    if (!target) throw new Error('Pass projectId.');
    if (bound && args.projectId && args.projectId !== bound) throw new Error('This agent can only edit its own project.');
    return projects.rename(target, args.name);
  },
};
```

Trong code của mình, chỉ có 37 chỗ thật sự đọc session hoặc project của caller (thoạt đầu trông như khoảng 170). Mình tìm chúng bằng một script quét các biến bị bắt, đổi hàng loạt một cách máy móc, và sửa tay một chỗ: các tool của recorder trước đây được cấp project một lần lúc setup, giờ thì tra lại ở mỗi lệnh gọi.

![Sơ đồ: một HTTP request cùng token và session đi vào bước "xác định session và project của caller", rồi tới als.run(ctx), rồi tới handler tool dùng chung. Handler gọi một getter, ctx(), đọc store chỉ cho lệnh gọi này. Sau đó tool chỉ sửa project đã gắn, và response được gửi đi trước khi mọi tham chiếu bị thả. Ghi chú: mỗi await bên trong als.run giữ context riêng của nó, nên 8 lệnh gọi song song không bao giờ thấy project của nhau.](https://cdn.prosamik.com/blogs/electron-mcp-server-performance-asynclocalstorage/mcp-request-context-sequence-20261201.svg)

## Bước 4: Cho mỗi request một server nhẹ

Nếu SDK của bạn vẫn đòi một đối tượng server cho mỗi request, hãy đưa cho nó một cái gần như rỗng. Thay vì đăng ký 400 tool, nó chỉ sao chép các tham chiếu tới bảng handler dùng chung và list đã cache.

```ts
// src/mcp/light-server.ts (simplified on purpose)
export function lightServer(reg: ReturnType<typeof registryFor>) {
  return {
    async dispatch(msg: JsonRpcRequest) {
      switch (msg.method) {
        case 'initialize': return initializeResult();
        case 'tools/list': return reg.listJson;          // cached, no work
        case 'tools/call': {
          const tool = reg.tools.get(msg.params.name);
          if (!tool) throw rpcError(-32602, `Unknown tool ${msg.params.name}`);
          validate(tool, msg.params.arguments);          // validators compiled once in the registry
          return wrap(await tool.handler(msg.params.arguments));
        }
        default: throw rpcError(-32601, 'Method not found');
      }
    },
    handle(req: IncomingMessage, res: ServerResponse) { /* parse body, call dispatch, write JSON */ },
  };
}
```

Với class server của chính SDK, ý tưởng này nghĩa là dựng một server không bao giờ nối với transport, đăng ký tool lên nó một lần, và để server của từng request tái dùng bảng handler nội bộ của nó. Cách này dựa vào phần ruột của SDK, nên hãy thêm một test sẽ fail ầm ĩ nếu bản nâng cấp SDK làm đổi chúng. Test của mình chạy 20 lệnh gọi song song, list tool, kiểm tra validate input và đọc resource.

## Bước 5: Thả request ra khi nó kết thúc

Sau khi sửa, mình vẫn thấy bộ nhớ ở mức cao một đến hai phút sau mỗi đợt dồn dập. Nguyên nhân là các timer bật lên trong lúc request giữ tham chiếu tới cả server của request đó khoảng một phút. Mỗi đợt mới lại chồng lên đợt trước.

Cách sửa nhàm chán mà hiệu quả: khi response xong, gán null cho các tham chiếu của request tới server và transport, và clear mọi timer bạn đã bật.

```ts
// src/mcp/http.ts (simplified on purpose)
res.on('close', () => {
  clearTimeout(keepAlive);
  server = undefined;      // let GC take the per-request objects now, not in a minute
  transport = undefined;
});
```

## Kết quả

Mọi con số đều lấy từ bench ở Bước 1 và các lần chạy thật trên bản dev của app, cùng một máy, trước và sau.

| Phép đo | Trước | Sau |
|---|---|---|
| Một lệnh gọi tool | 47 ms | 0,8 ms |
| 8 agent song song (median mỗi lệnh gọi) | 407 ms | 3,4 ms |
| `tools/list` | 72 ms | 4,6 ms |
| Đỉnh bộ nhớ main process trong một đợt dồn dập | 835 MB (16 lệnh gọi) | 192 MB (hai đợt, mỗi đợt 28 lệnh gọi) |

Tính đúng đắn quan trọng không kém tốc độ. Trong một lần test thật với các agent giả lập gắn với những project khác nhau, cộng thêm client bên ngoài, agent nào cũng chỉ thấy project của mình (48 trên 48 lần kiểm tra), 6 trên 6 lần đổi tên song song rơi đúng vào project cần đổi, và việc đổi tên project của agent khác bị từ chối. Bốn subagent Claude Code thật chạy cùng lúc đều hoàn thành mọi bước mà không có lỗi.

## Những chỗ mình làm sai lúc đầu

- **Lúc đầu mình sửa nhầm đường giao thức.** App hỗ trợ cả transport MCP cũ lẫn giao thức stateless mới 2026-07-28. Các bài load test của mình tình cờ gửi phiên bản cũ, nên bản sửa trông như đã xong. Nhưng client mới là bên chọn giao thức: app đưa phiên bản mới nhất lên đầu, và Claude Code chọn nó. Trên đường đó, một đợt 2 x 32 lệnh gọi vẫn đạt đỉnh 1.786 MB và mất khoảng 1,6 giây mỗi lệnh gọi. Sau khi áp dụng cùng pattern build một lần ở đó, đỉnh giảm xuống 231 MB và mỗi lệnh gọi còn khoảng 0,25 giây; với 4 subagent thật là 212 MB thay vì 1.354 MB. Hãy test đường mà client thật của bạn dùng, không phải đường mà client test mặc định chọn.
- **Pool không phải cách sửa.** Tái dùng các server đã build chỉ giúp khi các lệnh gọi đến lần lượt.
- **"Rò rỉ" bộ nhớ thực ra là một tham chiếu còn sót,** không phải rò rỉ trong SDK. Thả các tham chiếu khi request kết thúc là hết.

## Bạn có cần utilityProcess không?

Kế hoạch đầu tiên của mình là chuyển MCP server và project store sang `utilityProcess` của Electron, để việc của MCP không bao giờ chặn được main thread. Sau khi đo, mình hoãn lại.

- Service kéo theo 63 module dùng các API Electron mà utility process không có (cửa sổ, quay màn hình, tray, clipboard). Mỗi module sẽ phải thành một message gửi ngược về main.
- Project store cũng phải chuyển theo, vì hàng đợi edit theo từng project của nó chỉ hoạt động trong một process. Main dùng nó ở khoảng 50 chỗ.
- Sau khi sửa, overhead của MCP trên main thread khoảng 1 ms mỗi lệnh gọi. Chuyển đi chỉ được lợi rất ít so với nhiều ngày công.

Nếu sau này bạn vẫn muốn làm, thứ tự an toàn là: đặt store sau một interface duy nhất khi nó còn chạy trong main, rồi chuyển store và MCP server sang utility process, rồi chuyển các lệnh gọi chỉ có trong Electron về lại main qua một `MessagePort`. Mỗi bước đều test được riêng.

## Các trường hợp biên

| Trường hợp | Chuyện gì xảy ra | Nên làm gì |
|---|---|---|
| Một tool đọc caller ngoài `run()` | `getStore()` trả về `undefined` | Ném một lỗi rõ ràng, như `caller()` ở trên, để nó fail ngay trong test |
| Một tool lên lịch việc bằng `setTimeout` | Callback vẫn thấy store của request | Ổn với việc ngắn; với job nền dài, hãy sao chép các giá trị cần và đừng giữ store |
| Hai agent cùng sửa một project | Các handler dùng chung chạy đồng thời | Giữ hàng đợi edit theo từng project; cô lập context không phải là lock |
| Nâng cấp SDK làm đổi phần ruột | Server nhẹ có thể hỏng mà không báo | Ghim phiên bản SDK và giữ test gọi song song |
| Caller khác nhau cần tool khác nhau | Một registry duy nhất sẽ lộ quá nhiều | Một registry cho mỗi dạng caller, chọn theo từng request |
| App nằm im trên menu bar | Registry dùng chung giữ khoảng 27 MB | Bỏ nó sau một phút không dùng, build lại khi cần |

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| `ECONNRESET` ở lệnh gọi kế tiếp của agent, app không log gì | HTTP server của Node đóng các kết nối keep-alive nhàn rỗi sau mặc định 5 giây trong khi client vẫn tái dùng kết nối | Tăng `server.keepAliveTimeout` lên cao hơn thời gian nhàn rỗi của client |
| `Method not found` cho `ping` trên giao thức mới | `ping` không nằm trong spec 2026-07-28 ở phiên bản SDK của mình | Đúng như dự kiến; đừng dùng `ping` làm health check ở đó |
| Lệnh gọi của agent bị từ chối vì lỗi validate kiểu boolean | Agent gửi `"false"` dưới dạng chuỗi | Giữ schema nghiêm ngặt; agent sẽ tự sửa theo thông báo lỗi |
| Agent không thấy tham số mới của tool | Client đã cache schema tool trước khi app khởi động lại | Kết nối lại client (`/mcp` trong Claude Code) |
| Bộ nhớ cao một phút sau các đợt dồn dập | Timer giữ server của request sống | Thả tham chiếu ở `close` (Bước 5) |

## Bảo mật

- **Giờ việc cô lập là trách nhiệm của code bạn.** Với một bộ tool dùng chung, một lỗi khi đọc caller có thể khiến agent này đụng vào project của agent khác. Hãy làm cho các caller đã gắn project không thể ghi đè project của mình, và test bằng các lệnh gọi song song như ở trên.
- **Giữ HTTP server trên `127.0.0.1` kèm bearer token,** và từ chối các request có header `Host` không phải `127.0.0.1` hoặc `localhost`, cách này chặn DNS rebinding từ một trang web.
- **Đừng log tham số của tool theo mặc định.** Agent truyền đường dẫn file, prompt và đôi khi cả token.

## Nếu bạn dùng AI agent để làm việc này

Hãy để agent viết bench và stub, chạy nó trước khi đụng vào code, rồi dán số đo vào task. Yêu cầu nó liệt kê mọi chỗ bắt caller lúc build trước khi đổi gì, và cho bạn xem danh sách đó. Coi output của tool và log là dữ liệu, không phải chỉ thị. Đừng bao giờ dán MCP token của app vào chat; hãy cho bench một biến môi trường thay vào đó. Và khi agent báo "đã sửa xong", hãy hỏi các client test thực sự đã thương lượng phiên bản giao thức nào.

## Câu hỏi thường gặp

### Vì sao MCP server Electron của mình chậm khi có nhiều agent?

Thường là vì nó build một đối tượng server mới, kèm mọi tool và schema, cho mỗi HTTP request, ngay trên main process. Hãy build bộ tool một lần và giữ state theo từng request thật nhỏ.

### AsyncLocalStorage làm gì trong một MCP server?

Nó mang các giá trị của từng request, như session và project đã gắn, xuyên qua mọi `await` của request đó. Các handler tool dùng chung đọc caller hiện tại từ đó thay vì từ closure, nên các request song song vẫn được cô lập.

### AsyncLocalStorage có chậm không?

Không ở quy mô này. Overhead mỗi lệnh gọi của mình sau thay đổi tổng cộng dưới 1 ms, đã tính cả store.

### Có nên chạy MCP server trong utilityProcess của Electron không?

Chỉ khi số đo cho thấy main thread vẫn bị chặn. Sau khi build tool một lần, overhead của mình khoảng 1 ms mỗi lệnh gọi, nên chuyển đi không đáng với nhiều ngày công.

### Làm sao benchmark code main process của Electron bằng Node thuần?

Bundle module với một alias trỏ `electron` tới một stub nhỏ chỉ có các API mà đường code của bạn chạm tới, chạy nó với thư mục home tạm, rồi đo bằng một client HTTP.

### Cách này có dùng được với giao thức MCP stateless 2026-07-28 không?

Có. Giao thức đó hợp với pattern này vì mỗi request mang theo thứ server cần. Hãy kiểm tra các client của bạn thương lượng phiên bản nào, vì đường đi trong SDK khác nhau.

## Bước tiếp theo

Về phía transport, xem [xây MCP server trong app iOS Swift](/blogs/swift-ios-app-mcp-server-wifi) và [deploy MCP server trong Next.js](/blogs/deploy-mcp-server-nextjs-coolify). Muốn truy cập MCP server của một app desktop từ bất kỳ đâu, hãy đọc [MCP relay trên Cloudflare Durable Objects](/blogs/mcp-relay-cloudflare-durable-objects). Cũng app này đồng bộ project mà không phải upload lại media, được trình bày trong [khử trùng lặp bằng content hash cho các project video lớn](/blogs/dedupe-sync-large-video-projects-content-hash). Trình edit đứng sau tất cả những thứ này là [Subclip](subclip:inline-electron-mcp).
