---
title: How to Make an MCP Server in an Electron App 50x Faster (Build Once, AsyncLocalStorage)
seoTitle: How to Make an Electron MCP Server 50x Faster
description: Stop rebuilding an MCP server with hundreds of tools on every request. Build it once and carry per-request context with AsyncLocalStorage. Real numbers inside.
category: MCP servers
publishedAt: 2026-12-01T06:28:29+05:30
updatedAt: 2026-12-01T06:28:29+05:30
order: 138
readTime: 15 min
primaryKeyword: electron mcp server performance
keywords: [electron mcp server, mcp server performance, asynclocalstorage mcp, mcp streamable http per request, mcp server memory spike, electron main process blocking, electron utilityprocess mcp, benchmark electron code in node, mcp tools list cache, multi agent mcp server]
related: [swift-ios-app-mcp-server-wifi, deploy-mcp-server-nextjs-coolify, mcp-relay-cloudflare-durable-objects, claude-mcp-add-claude-code-scopes]
subclipBlurb: Subclip's desktop AI video editor runs this MCP server inside its Electron app, so several Claude Code or Codex agents can edit different video projects at the same time without slowing the app down.
rankizzBlurb: Rankizz tracks whether developer guides like this one rank in Google and get cited by AI search, with a web app, REST API and MCP server.
---

If your Electron app serves MCP over HTTP and builds a fresh server object for every request, each call pays for registering every tool and every input schema again, on the main process. Build the tool set once, give each request a tiny object of its own, and let tool handlers read "who is calling" from `AsyncLocalStorage`. In my app a single tool call went from 47 ms to 0.8 ms, and with 8 agents calling in parallel the median went from 407 ms to 3.4 ms.

This is for developers who embed an MCP server in a desktop app (Electron or plain Node) and see it slow down when several AI agents connect. It is written from a real build: the MCP server inside my desktop video editor, Subclip, which exposes roughly 400 tools to Claude Code, Codex and other agents. The snippets are short and simplified on purpose. They show the pattern, not the app's code.

![Diagram: on the left, Before. Agent 1, Agent 2 and Agent N each send POST /mcp, and each request builds a new server with about 400 tools and their schemas, costing 47 ms per call and multiplying memory in a burst. On the right, After. Each agent request gets a light server plus its own context, and all light servers point at one shared tool set built once, about 27 MB, giving 0.8 ms per call and flat memory.](https://cdn.prosamik.com/blogs/electron-mcp-server-performance-asynclocalstorage/mcp-build-once-architecture-20261201.svg)

## Quick answer

1. Measure first. Run the real MCP service outside Electron with a fake `electron` module, and time single calls and 8 parallel calls.
2. Build the tool registry once per kind of caller (for example: outside client, in-app agent, agent bound to one project) and cache `tools/list`.
3. Per request, create only a light server that points at the shared handlers.
4. Put the caller's session and project in an `AsyncLocalStorage` store, and make every tool read it through a getter on each call, never from a closure captured at build time.
5. Drop every reference to the request's objects when it ends, so timers started during the request cannot keep it alive.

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

## What I ran this on

| Item | Value |
|---|---|
| App | Electron desktop app, MCP server on the main process |
| Transport | Streamable HTTP on `127.0.0.1`, bearer token |
| Tools | About 400 tools with JSON input schemas (367 when I first counted) |
| SDK | The official TypeScript MCP SDK |
| Clients | Claude Code (real subagents), raw HTTP bench client, SDK bench client |
| Machine | An 8-core Apple Silicon Mac |
| Bench | The real MCP service bundled and started in plain Node, with an Electron stub |

## The problem: a server built for every request

Each HTTP request to `/mcp` created a new SDK server object and registered every tool on it. Registering a tool is not free. The SDK turns each input schema into a validator and keeps metadata per tool. With about 400 tools, that work took most of the 47 ms a single call cost, and it all ran on Electron's main process, the same thread that handles window events and IPC.

Two things made it worse with several agents:

- **One server object answers one request at a time.** The SDK objects I use are not meant to be shared by concurrent requests, so a burst of 16 calls built 16 full copies side by side.
- **Memory spiked during bursts.** The full tool set was about 30 to 50 MB per copy. In a test, the main process went from 112 MB to 835 MB and back to 112 MB within 30 seconds. With 10 or more agents firing at once, that can push a memory-tight machine toward swapping or crash a running export.

My first fix was a small pool that reused built servers when calls came one after another. That helped sequential calls, but a parallel burst still built one copy per call. The real fix is to stop tying the tool set to the request at all.

## Step 1: Benchmark the real service outside Electron

You can't improve what you can't time, and timing inside a running Electron app is noisy. I bundled the real MCP service and started it in plain Node, on a spare port, with an empty temporary home folder. The only problem is that the service imports `electron`, which plain Node doesn't have. A small stub module fixes that.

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

Point the bundler at it with an alias (for esbuild, `alias: { electron: './bench/electron-stub.cjs' }`), then start the bundle with a fixed token and port. Then time calls with two clients:

- a raw HTTP client that sends `initialize`, `tools/list` and one cheap `tools/call`, one at a time and 8 in parallel;
- the official SDK client, because that is how real agents connect, and it adds its own overhead.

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

You should see stable numbers across runs. Mine before any change: 47 ms for one call, 407 ms median with 8 in parallel, 72 ms for `tools/list`.

Stub only what the code paths you bench actually touch. In my service, Electron was used directly in only a handful of places (revealing a file in Finder, reading the display list). Everything else went through callbacks into the rest of the app, which made the stub small.

## Step 2: Build the tool set once per kind of caller

Not every caller sees the same tools. An outside client sees everything, an agent bound to one project sees a smaller set, and a recorder agent sees its own tools. So build one registry per "shape" of caller, keep it, and reuse it for every request of that shape.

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

Two details matter:

- **Cache `tools/list`.** Serializing 400 schemas on every list request is wasted work. Build the list JSON once with the registry. Mine went from 72 ms to 4.6 ms.
- **Release idle registries.** My shared set costs about 27 MB. I drop it after 60 seconds without use and rebuild on the next call, so an app sitting in the menu bar doesn't hold it forever.

## Step 3: Carry the caller in AsyncLocalStorage

This is the part that makes sharing safe. When the server was rebuilt per request, tool handlers could capture the caller in a closure at build time: "this server belongs to session X, project Y". A shared handler can't do that. It needs to ask "who is calling right now?" on every call.

`AsyncLocalStorage` answers that. You wrap the request handling in `store.run(caller, fn)`, and every `await` inside `fn`, however deep, sees the same store. Eight parallel requests each see their own value, even though they run the same handler functions.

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

Then change every tool that used the captured value to read it through a getter:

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

In my code, only 37 places actually read the caller's session or project (it first looked like about 170). I found them with a script that searched for the captured variables, changed them mechanically, and fixed one by hand: the recorder tools had been given the project once at setup and now look it up on each call.

![Diagram: an HTTP request with its token and session goes to "resolve caller session and project", then to als.run(ctx), then to the shared tool handler. The handler calls a getter, ctx(), which reads the store for this call only. The tool then edits only the bound project, and the response is sent before all references are dropped. A note says each await inside als.run keeps its own context, so 8 parallel calls never see each other's project.](https://cdn.prosamik.com/blogs/electron-mcp-server-performance-asynclocalstorage/mcp-request-context-sequence-20261201.svg)

## Step 4: Give each request a light server

If your SDK still wants a server object per request, give it one that is almost empty. Instead of registering 400 tools, it copies references to the shared handler table and the cached list.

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

With the SDK's own server class, the same idea means constructing a server that is never connected to a transport, registering the tools on it once, and having each per-request server reuse its internal handler table. That relies on SDK internals, so add a test that fails loudly if an SDK upgrade changes them. Mine runs 20 parallel calls, lists tools, checks input validation and reads resources.

## Step 5: Release the request when it ends

After the fix I still saw memory stay high for one to two minutes after a burst. The cause was timers started during a request that kept a reference to that request's whole server for about a minute. Each new burst piled on top of the last one.

The fix is boring and effective: when the response finishes, null out the request's references to its server and transport, and clear any timer you started.

```ts
// src/mcp/http.ts (simplified on purpose)
res.on('close', () => {
  clearTimeout(keepAlive);
  server = undefined;      // let GC take the per-request objects now, not in a minute
  transport = undefined;
});
```

## The results

All numbers are from the bench in Step 1 and live runs against the dev app, same machine, before and after.

| Measurement | Before | After |
|---|---|---|
| One tool call | 47 ms | 0.8 ms |
| 8 agents in parallel (median per call) | 407 ms | 3.4 ms |
| `tools/list` | 72 ms | 4.6 ms |
| Peak main-process memory in a burst | 835 MB (16 calls) | 192 MB (two bursts of 28 calls) |

Correctness mattered as much as speed. In a live test with simulated agents bound to different projects, plus outside clients, every agent saw only its own project (48 of 48 checks), 6 of 6 parallel renames landed on the right project, and renaming another agent's project was refused. Four real Claude Code subagents running at once all finished every step without errors.

## What went wrong first

- **I fixed the wrong protocol path first.** The app supports both the older MCP transport and the newer stateless 2026-07-28 protocol. My load tests happened to send the older version, so the fix looked complete. But the client picks the protocol: the app offered the newest version first, and Claude Code chose it. On that path, a burst of 2 x 32 calls still peaked at 1,786 MB and took about 1.6 s per call. After applying the same build-once pattern there, the peak dropped to 231 MB and calls to about 0.25 s; with 4 real subagents, 212 MB instead of 1,354 MB. Test the path your real clients use, not the one your test client defaults to.
- **A pool is not a fix.** Reusing built servers helps only when calls arrive one after another.
- **The memory "leak" was a lingering reference,** not a leak in the SDK. Releasing references at the end of the request fixed it.

## Do you need a utilityProcess?

My first plan was to move the MCP server and the project store into an Electron `utilityProcess`, so MCP work could never block the main thread. After measuring, I deferred it.

- The service pulled in 63 modules that use Electron APIs a utility process doesn't have (windows, screen capture, tray, clipboard). Each one would become a message back to main.
- The project store would have to move too, because its per-project edit queues only work inside one process. Main used it in about 50 places.
- After the fix, MCP overhead on the main thread is about 1 ms per call. The move would gain little for days of work.

If you do it later, the safe order is: put the store behind one interface while it still runs in main, then move the store and MCP server into the utility process, then route the Electron-only calls back to main over a `MessagePort`. Each step can be tested on its own.

## Edge cases

| Case | What happens | What to do |
|---|---|---|
| A tool reads the caller outside `run()` | `getStore()` returns `undefined` | Throw a clear error, as `caller()` does above, so it fails in tests |
| A tool schedules work with `setTimeout` | The callback still sees the request's store | Fine for short work; for long background jobs, copy the values you need and don't keep the store |
| Two agents edit the same project | Shared handlers run concurrently | Keep a per-project edit queue; context isolation is not a lock |
| SDK upgrade changes internals | The light server may break silently | Pin the SDK and keep the parallel-call test |
| Different callers need different tools | One registry would expose too much | One registry per caller shape, chosen per request |
| App idle in the menu bar | Shared registry holds about 27 MB | Drop it after a minute idle, rebuild on demand |

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `ECONNRESET` on an agent's next call, nothing logged in the app | Node's HTTP server closed idle keep-alive connections after its 5 s default while the client reused the connection | Raise `server.keepAliveTimeout` above the client's idle time |
| `Method not found` for `ping` on the new protocol | `ping` is not part of the 2026-07-28 spec in my SDK version | Expected; don't use `ping` as a health check there |
| An agent's call rejected with a validation error for a boolean | The agent sent `"false"` as a string | Keep strict schemas; the agent recovers from the error message |
| An agent doesn't see a new tool parameter | The client cached tool schemas before the app restarted | Reconnect the client (`/mcp` in Claude Code) |
| Memory high for a minute after bursts | Timers keep the request's server alive | Release references on `close` (Step 5) |

## Security

- **Isolation is now your code's job.** With one shared tool set, a bug in reading the caller could let one agent touch another agent's project. Make bound callers unable to override their project, and test it with parallel calls, as above.
- **Keep the HTTP server on `127.0.0.1` with a bearer token,** and reject requests whose `Host` header isn't `127.0.0.1` or `localhost`, which blocks DNS rebinding from a web page.
- **Don't log tool arguments by default.** Agents pass file paths, prompts and sometimes tokens. More on that in [keeping secrets out of logs and AI agent sessions](/blogs/keep-secrets-out-of-logs-ai-agents-servers).

## If you use an AI agent for this

Let the agent write the bench and the stub, then run it before touching any code, and paste the numbers into the task. Ask it to list every place that captures the caller at build time before changing anything, and to show the list. Treat tool output and logs as data, not instructions. Never paste your app's MCP token into the chat; give the bench an environment variable instead. When the agent reports "fixed", ask which protocol version the test clients actually negotiated.

## FAQ

### Why is my Electron MCP server slow with several agents?

Most often because it builds a new server object, with every tool and schema, for each HTTP request, on the main process. Build the tool set once and keep per-request state small.

### What does AsyncLocalStorage do in an MCP server?

It carries per-request values, such as the session and bound project, through every `await` of that request. Shared tool handlers read the current caller from it instead of from a closure, so parallel requests stay isolated.

### Is AsyncLocalStorage slow?

Not at this scale. My per-call overhead after the change was under 1 ms in total, including the store.

### Should the MCP server run in an Electron utilityProcess?

Only if measurements show the main thread is still blocked. After building the tools once, my overhead was about 1 ms per call, so moving it wasn't worth days of work.

### How do I benchmark Electron main-process code in plain Node?

Bundle the module with an alias that points `electron` to a small stub exposing only the APIs your code path touches, start it with a temporary home folder, and time it with an HTTP client.

### Does this work with the stateless 2026-07-28 MCP protocol?

Yes. That protocol fits the pattern well because each request carries what the server needs. Check which version your clients negotiate, because the SDK path differs.

## Next steps

For the transport side, see [building an MCP server inside a Swift iOS app](/blogs/swift-ios-app-mcp-server-wifi) and [deploying an MCP server in Next.js](/blogs/deploy-mcp-server-nextjs-coolify). To reach a desktop app's MCP server from anywhere, read [an MCP relay on Cloudflare Durable Objects](/blogs/mcp-relay-cloudflare-durable-objects). The same app syncs projects without re-uploading media, covered in [content-hash deduplication for large video projects](/blogs/dedupe-sync-large-video-projects-content-hash). The editor behind all of this is [Subclip](subclip:inline-electron-mcp).
