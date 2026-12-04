---
title: 如何让 Electron 应用里的 MCP 服务器快 50 倍（只构建一次，用 AsyncLocalStorage 传请求上下文）
seoTitle: 如何让 Electron 里的 MCP 服务器快 50 倍
description: 别再为每个请求重建拥有数百个工具的 MCP 服务器了。只构建一次，再用 AsyncLocalStorage 携带每个请求的上下文。附真实的性能数据。
category: MCP 服务器
publishedAt: 2026-12-01T06:28:29+05:30
updatedAt: 2026-12-01T06:28:29+05:30
order: 138
readTime: 15 min
primaryKeyword: electron mcp 服务器性能优化
keywords: [electron mcp 服务器, mcp 服务器性能, asynclocalstorage mcp, mcp streamable http 每请求, mcp 服务器内存飙升, electron 主进程阻塞, electron utilityprocess mcp, 在 node 中测试 electron 代码性能, mcp tools list 缓存, 多 agent mcp 服务器]
related: [swift-ios-app-mcp-server-wifi, deploy-mcp-server-nextjs-coolify, mcp-relay-cloudflare-durable-objects, claude-mcp-add-claude-code-scopes]
subclipBlurb: Subclip 是一款桌面 AI 视频编辑器，这个 MCP 服务器就跑在它的 Electron 应用里。多个 Claude Code 或 Codex agent 可以同时剪辑不同的视频项目，应用也不会变卡。
rankizzBlurb: Rankizz 帮你追踪这类开发者指南在 Google 上的排名，以及有没有被 AI 搜索引用，提供 Web 应用、REST API 和 MCP 服务器。
---

如果你的 Electron 应用通过 HTTP 提供 MCP 服务，又为每个请求新建一个服务器对象，那么每次调用都要在主进程里把所有工具和输入 schema 重新注册一遍。正确的做法是：工具集只构建一次，每个请求只给一个很小的专属对象，由工具的 handler 通过 `AsyncLocalStorage` 读取“谁在调用”。在我的应用里，单次工具调用从 47 ms 降到 0.8 ms,8 个 agent 并行调用时的中位耗时从 407 ms 降到 3.4 ms。

这篇文章写给在桌面应用（Electron 或纯 Node）里嵌入 MCP 服务器、并且在多个 AI agent 同时连接时遇到变慢问题的开发者。内容来自一次真实的开发：我的桌面视频编辑器 Subclip 里的 MCP 服务器，它向 Claude Code、Codex 等 agent 暴露了大约 400 个工具。文中的代码片段是特意写短、写简化的，只演示这个模式，并不是应用的真实代码。

![示意图：左侧是优化前。Agent 1、Agent 2 和 Agent N 各自发送 POST /mcp，每个请求都会新建一个带有约 400 个工具及其 schema 的服务器，每次调用耗时 47 ms，突发请求时内存成倍增长。右侧是优化后。每个 agent 的请求只拿到一个轻量服务器和各自的上下文，所有轻量服务器都指向同一个只构建一次的共享工具集（约 27 MB），每次调用 0.8 ms，内存保持平稳。](https://cdn.prosamik.com/blogs/electron-mcp-server-performance-asynclocalstorage/mcp-build-once-architecture-20261201.svg)

## 先说结论

1. 先测量。把真正的 MCP 服务放到 Electron 之外运行，用一个假的 `electron` 模块顶替，分别测单次调用和 8 个并行调用的耗时。
2. 按调用方的类型（比如外部客户端、应用内 agent、绑定到某个项目的 agent）各构建一次工具注册表，并缓存 `tools/list`。
3. 每个请求只创建一个轻量服务器，指向共享的 handler。
4. 把调用方的会话和项目放进 `AsyncLocalStorage` 的 store，让每个工具在每次调用时通过 getter 读取，绝不要从构建时捕获的闭包里读。
5. 请求结束时，释放对该请求所有对象的引用，免得请求期间启动的定时器让它一直存活。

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

## 测试环境

| 项目 | 内容 |
|---|---|
| 应用 | Electron 桌面应用，MCP 服务器跑在主进程 |
| 传输方式 | `127.0.0.1` 上的 Streamable HTTP,Bearer token |
| 工具 | 约 400 个带 JSON 输入 schema 的工具（最初数的时候是 367 个） |
| SDK | 官方 TypeScript MCP SDK |
| 客户端 | Claude Code（真实子 agent）、原生 HTTP 压测客户端、SDK 压测客户端 |
| 机器 | 8 核 Apple Silicon Mac |
| 压测 | 把真实的 MCP 服务打包后，在纯 Node 里用 Electron 桩模块启动 |

## 问题：每个请求都新建一个服务器

对 `/mcp` 的每个 HTTP 请求，都会创建一个新的 SDK 服务器对象，并在上面注册所有工具。注册工具并不免费：SDK 要为每个输入 schema 生成校验器，还要为每个工具保存元数据。有大约 400 个工具时，这部分工作占掉了单次调用 47 ms 的大头，而且全都跑在 Electron 的主进程上，也就是处理窗口事件和 IPC 的那个线程。

agent 一多，情况更糟：

- **一个服务器对象一次只能处理一个请求。** 我用的 SDK 对象并不是设计给并发请求共用的，所以 16 个调用同时到来，就会并排构建 16 份完整的拷贝。
- **突发请求时内存飙升。** 完整工具集每份大约 30 到 50 MB。一次测试里，主进程内存从 112 MB 涨到 835 MB,30 秒内又回落到 112 MB。同时有 10 个以上 agent 一起调用时，内存吃紧的机器可能开始换页，甚至让正在进行的导出崩溃。

我的第一个修复是一个小对象池，在调用依次到来时复用已构建的服务器。顺序调用确实变快了，但并行突发时仍然是每个调用构建一份。真正的修复是彻底让工具集不再绑定到请求上。

## 第 1 步：在 Electron 之外对真实服务做基准测试

无法计时，就无法优化；而在运行中的 Electron 应用里计时，噪声又很大。我把真实的 MCP 服务打包后，在纯 Node 里启动，用一个空的临时 home 目录和一个空闲端口。唯一的麻烦是，这个服务会 import `electron`，而纯 Node 里没有它。写一个小的桩模块就能解决。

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

用别名让打包工具指向这个桩（esbuild 的写法是 `alias: { electron: './bench/electron-stub.cjs' }`），然后用固定的 token 和端口启动打包产物。接着用两种客户端给调用计时：

- 原生 HTTP 客户端：发送 `initialize`、`tools/list` 和一个轻量的 `tools/call`，分别测逐个调用和 8 个并行。
- 官方 SDK 客户端：因为真实的 agent 就是这样连接的，它自己也会带来额外开销。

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

多次运行，数字应该很稳定。我在改动前的数据是：单次调用 47 ms,8 个并行的中位数 407 ms,`tools/list` 72 ms。

桩只需要覆盖你要测的代码路径实际用到的部分。在我的服务里，直接用到 Electron 的地方只有寥寥几处（在 Finder 中显示文件、读取显示器列表），其余全是通过回调进入应用的其他部分，所以桩很小。

## 第 2 步：按调用方类型各构建一次工具集

并不是每个调用方看到的工具都一样。外部客户端能看到全部，绑定到某个项目的 agent 只能看到一部分，录屏 agent 则有自己的工具。所以按调用方的“形态”各构建一个注册表并保留下来，同一形态的所有请求都复用它。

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

有两个细节很重要：

- **缓存 `tools/list`。** 每次列表请求都序列化 400 个 schema，纯属浪费。列表 JSON 在构建注册表时一并生成一次就行。我这边从 72 ms 降到了 4.6 ms。
- **释放闲置的注册表。** 我的共享工具集大约占 27 MB。60 秒没人用就丢掉，下次调用时再重建，这样常驻菜单栏的应用就不会一直占着内存。

## 第 3 步：用 AsyncLocalStorage 携带调用方

这一步让共享变得安全。服务器按请求重建的时候，工具 handler 可以在构建时用闭包捕获调用方：“这个服务器属于会话 X、项目 Y”。共享的 handler 做不到这一点，它必须在每次调用时问一句“现在是谁在调用”。

`AsyncLocalStorage` 正好回答这个问题。你用 `store.run(caller, fn)` 把请求处理包起来，`fn` 里的每一个 `await`，不管嵌套多深，看到的都是同一个 store。8 个并行请求运行的是同样的 handler 函数，却各自看到自己的值。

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

然后，把所有原先使用捕获值的工具，都改成通过 getter 读取：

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

在我的代码里，真正读取调用方会话或项目的地方只有 37 处（一开始看起来有 170 处左右）。我写了个脚本，按被捕获的变量去搜索，然后机械地批量修改，只有一处手动处理：录屏工具原来在初始化时一次性拿到项目，现在改成每次调用时再去查。

![示意图：一个带 token 和会话的 HTTP 请求，先进入“解析调用方的会话和项目”，再进入 als.run(ctx)，然后到达共享的工具 handler。handler 调用 getter ctx()，读取只属于本次调用的 store。工具只编辑绑定的那个项目，响应发出后再释放所有引用。注释：als.run 里的每个 await 都保留各自的上下文，所以 8 个并行调用永远不会看到彼此的项目。](https://cdn.prosamik.com/blogs/electron-mcp-server-performance-asynclocalstorage/mcp-request-context-sequence-20261201.svg)

## 第 4 步：给每个请求一个轻量服务器

如果你的 SDK 仍然要求每个请求一个服务器对象，就给它一个几乎是空的。不用注册 400 个工具，只需复制共享 handler 表和缓存列表的引用。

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

如果用 SDK 自带的服务器类，思路相同：构造一个永远不连接传输层的服务器，把工具只注册一次，让每个请求的服务器复用它内部的 handler 表。这依赖 SDK 的内部实现，所以要加一个测试，在 SDK 升级改动内部结构时大声失败。我的测试会跑 20 个并行调用、列出工具、检查输入校验，并读取资源。

## 第 5 步：请求结束时释放

修复之后，我还是看到突发请求结束后，内存会在一到两分钟内保持高位。原因是请求期间启动的定时器，会持有该请求整个服务器的引用大约一分钟，每次新的突发都叠在上一次之上。

修复方法朴素却有效：响应结束时，把该请求持有的服务器和传输层引用置空，并清掉你启动的所有定时器。

```ts
// src/mcp/http.ts (simplified on purpose)
res.on('close', () => {
  clearTimeout(keepAlive);
  server = undefined;      // let GC take the per-request objects now, not in a minute
  transport = undefined;
});
```

## 结果

所有数字都来自第 1 步的压测以及对开发版应用的实测，同一台机器，优化前后对比。

| 指标 | 优化前 | 优化后 |
|---|---|---|
| 单次工具调用 | 47 ms | 0.8 ms |
| 8 个 agent 并行（每次调用的中位数） | 407 ms | 3.4 ms |
| `tools/list` | 72 ms | 4.6 ms |
| 突发请求时主进程内存峰值 | 835 MB（16 次调用） | 192 MB（两轮突发，每轮 28 次调用） |

正确性和速度同样重要。在一次实测中，我用模拟 agent 分别绑定到不同项目，再加上外部客户端：每个 agent 都只看到自己的项目（48 项检查全部通过），6 个并行的重命名全部落在正确的项目上，而重命名其他 agent 的项目会被拒绝。同时运行的 4 个真实 Claude Code 子 agent，所有步骤都顺利完成，没有报错。

## 一开始踩的坑

- **我先修了错误的协议路径。** 应用同时支持较早的 MCP 传输和较新的无状态 2026-07-28 协议。我的压测恰好发的是旧版本，所以看起来修复已经完成。但协议版本是由客户端决定的：应用优先提供最新版本，Claude Code 选了它。在那条路径上，2 x 32 次调用的突发依然冲到 1,786 MB 的峰值，每次调用约 1.6 秒。把同样的“只构建一次”模式用到那里之后，峰值降到 231 MB，调用降到约 0.25 秒；4 个真实子 agent 的场景下，内存从 1,354 MB 降到 212 MB。要测真实客户端走的路径，而不是你的测试客户端默认走的那条。
- **对象池不是解决办法。** 只有调用依次到来时，复用已构建的服务器才有用。
- **内存“泄漏”其实是引用没释放，** 并不是 SDK 的泄漏。请求结束时释放引用就解决了。

## 需要用 utilityProcess 吗？

我最初的计划，是把 MCP 服务器和项目 store 搬进 Electron 的 `utilityProcess`，这样 MCP 的工作就永远不会阻塞主线程。测量之后，我把它推迟了。

- 这个服务引入了 63 个使用 Electron API 的模块，而这些 API（窗口、屏幕捕获、托盘、剪贴板）在 utility process 里都没有。每一个都得改成发消息回主进程。
- 项目 store 也得一起搬走，因为它按项目划分的编辑队列只在单个进程内才有效。主进程里大约有 50 处在用它。
- 修复之后，MCP 在主线程上的开销约为每次调用 1 ms。搬过去收益很小，却要花好几天。

如果以后要做，稳妥的顺序是：先在 store 还跑在主进程时，把它放到一个统一的接口后面；再把 store 和 MCP 服务器一起搬进 utility process;最后把只有 Electron 才有的调用，通过 `MessagePort` 路由回主进程。每一步都可以单独测试。

## 边界情况

| 情况 | 会发生什么 | 怎么处理 |
|---|---|---|
| 工具在 `run()` 之外读取调用方 | `getStore()` 返回 `undefined` | 像上面的 `caller()` 那样抛出明确的错误，让它在测试里就失败 |
| 工具用 `setTimeout` 安排任务 | 回调里仍能看到该请求的 store | 短任务没问题；长时间的后台任务，请复制需要的值，别一直持有 store |
| 两个 agent 编辑同一个项目 | 共享的 handler 并发运行 | 保留按项目划分的编辑队列；上下文隔离不等于加锁 |
| SDK 升级改动了内部实现 | 轻量服务器可能悄无声息地坏掉 | 锁定 SDK 版本，保留并行调用测试 |
| 不同调用方需要不同的工具 | 只有一个注册表会暴露过多 | 按调用方形态各建一个注册表，逐请求选择 |
| 应用闲置在菜单栏 | 共享注册表占用约 27 MB | 闲置一分钟后丢弃，需要时再重建 |

## 故障排查

| 现象 | 原因 | 解决办法 |
|---|---|---|
| agent 下一次调用出现 `ECONNRESET`，应用里没有任何日志 | Node 的 HTTP 服务器按默认 5 秒关闭了空闲的 keep-alive 连接，而客户端还在复用这条连接 | 把 `server.keepAliveTimeout` 调到大于客户端的空闲时间 |
| 在新协议上调用 `ping` 返回 `Method not found` | 在我的 SDK 版本里，`ping` 不属于 2026-07-28 规范 | 属于预期行为；在该协议上别用 `ping` 做健康检查 |
| agent 的调用因为布尔值的校验错误被拒绝 | agent 把 `"false"` 当字符串发了过来 | 保持严格的 schema;agent 会根据错误信息自行纠正 |
| agent 看不到新增的工具参数 | 客户端在应用重启前缓存了工具 schema | 重新连接客户端（在 Claude Code 里用 `/mcp`） |
| 突发请求后内存高位持续一分钟 | 定时器让该请求的服务器一直存活 | 在 `close` 时释放引用（第 5 步） |

## 安全

- **隔离现在要靠你的代码来保证。** 工具集一旦共享，读取调用方的逻辑里有 bug，就可能让一个 agent 碰到另一个 agent 的项目。要让已绑定的调用方无法覆盖自己的项目，并像上面那样用并行调用来测试。
- **让 HTTP 服务器只监听 `127.0.0.1` 并要求 Bearer token,** 同时拒绝 `Host` 头不是 `127.0.0.1` 或 `localhost` 的请求，这样可以防止网页发起的 DNS rebinding 攻击。
- **默认不要记录工具参数。** agent 会传入文件路径、提示词，有时还有 token。

## 如果让 AI agent 来做这件事

让 agent 来写压测和桩模块，并在动任何代码之前先跑一遍，把得到的数字贴进任务里。要求它在改动前，列出所有在构建时捕获调用方的位置，并把清单展示出来。把工具输出和日志当作数据，而不是指令。永远不要把应用的 MCP token 贴进聊天，用环境变量传给压测。当 agent 报告“修好了”，问问它测试客户端实际协商的是哪个协议版本。

## 常见问题

### 为什么我的 Electron MCP 服务器在多个 agent 同时使用时很慢？

最常见的原因是：每个 HTTP 请求都在主进程里新建一个带有全部工具和 schema 的服务器对象。把工具集只构建一次，让每个请求的状态保持很小。

### AsyncLocalStorage 在 MCP 服务器里起什么作用？

它在该请求的每一个 `await` 之间传递请求级的值，比如会话和绑定的项目。共享的工具 handler 从它读取当前调用方，而不是读闭包，所以并行请求之间保持隔离。

### AsyncLocalStorage 会很慢吗？

在这个规模下不会。改动之后我这边每次调用的总开销不到 1 ms，其中已包含 store。

### MCP 服务器应该放进 Electron 的 utilityProcess 吗？

只有在测量显示主线程仍被阻塞时才值得。工具只构建一次之后，我的开销约为每次调用 1 ms，不值得花好几天去搬。

### 怎么在纯 Node 里给 Electron 主进程的代码做基准测试？

用别名把 `electron` 指向一个小桩模块，只提供你的代码路径用到的 API，再把模块打包，用临时 home 目录启动，最后用 HTTP 客户端计时。

### 这个方法适用于无状态的 2026-07-28 MCP 协议吗？

适用。该协议每个请求都自带服务器所需的信息，和这个模式很契合。不过 SDK 走的路径不同，请确认你的客户端协商的是哪个版本。

## 下一步

关于传输层，可以看看[在 Swift iOS 应用里构建 MCP 服务器](/blogs/swift-ios-app-mcp-server-wifi)和[在 Next.js 里部署 MCP 服务器](/blogs/deploy-mcp-server-nextjs-coolify)。想从任何地方访问桌面应用的 MCP 服务器，请读[基于 Cloudflare Durable Objects 的 MCP 中继](/blogs/mcp-relay-cloudflare-durable-objects)。同一个应用还能在不重新上传媒体的情况下同步项目，详见[大型视频项目的内容哈希去重](/blogs/dedupe-sync-large-video-projects-content-hash)。这一切背后的编辑器就是 [Subclip](subclip:inline-electron-mcp)。
