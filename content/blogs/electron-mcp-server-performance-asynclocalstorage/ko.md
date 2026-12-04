---
title: Electron 앱의 MCP 서버를 50배 빠르게 만드는 법 (한 번만 만들고 AsyncLocalStorage로 요청 정보 전달하기)
seoTitle: Electron MCP 서버를 50배 빠르게 만드는 방법
description: 도구가 수백 개인 MCP 서버를 요청마다 새로 만들지 마세요. 한 번만 만들고 요청별 정보는 AsyncLocalStorage로 전달해요. 실제 측정 수치도 함께 정리했어요.
category: MCP 서버
publishedAt: 2026-12-01T06:28:29+05:30
updatedAt: 2026-12-01T06:28:29+05:30
order: 138
readTime: 15 min
primaryKeyword: electron mcp 서버 성능
keywords: [electron mcp 서버, mcp 서버 성능 최적화, asynclocalstorage mcp, mcp streamable http 요청별, mcp 서버 메모리 급증, electron 메인 프로세스 블로킹, electron utilityprocess mcp, electron 코드 node 벤치마크, mcp tools list 캐시, 멀티 에이전트 mcp 서버]
related: [swift-ios-app-mcp-server-wifi, deploy-mcp-server-nextjs-coolify, mcp-relay-cloudflare-durable-objects, claude-mcp-add-claude-code-scopes]
subclipBlurb: Subclip은 데스크톱 AI 영상 편집기인데, 이 MCP 서버를 Electron 앱 안에서 돌려요. 그래서 여러 Claude Code나 Codex 에이전트가 앱을 느리게 하지 않고 서로 다른 영상 프로젝트를 동시에 편집할 수 있어요.
rankizzBlurb: Rankizz는 이런 개발자 가이드가 Google에서 순위에 오르는지, AI 검색에 인용되는지 추적해 줘요. 웹 앱, REST API, MCP 서버를 제공해요.
---

Electron 앱에서 MCP를 HTTP로 서비스하면서 요청마다 새 서버 객체를 만들고 있다면, 호출할 때마다 모든 도구와 입력 스키마를 메인 프로세스에서 다시 등록하는 셈이에요. 도구 세트는 한 번만 만들고, 요청마다 작은 전용 객체만 주세요. "지금 누가 호출하는지"는 도구 핸들러가 `AsyncLocalStorage`에서 읽으면 돼요. 제 앱에서는 도구 호출 한 번이 47 ms에서 0.8 ms로 줄었고, 에이전트 8개가 동시에 호출할 때 중앙값은 407 ms에서 3.4 ms로 줄었어요.

이 글은 데스크톱 앱(Electron이든 순수 Node든)에 MCP 서버를 넣었는데, AI 에이전트가 여러 개 붙으면 느려지는 개발자를 위한 글이에요. 실제로 만든 경험을 바탕으로 썼어요. 제 데스크톱 영상 편집기 Subclip 안에 있는 MCP 서버가 대상인데, Claude Code, Codex 같은 에이전트에 도구를 약 400개 제공해요. 코드 조각은 패턴만 보이도록 일부러 짧게 단순화했어요. 앱의 실제 코드는 아니에요.

![다이어그램: 왼쪽은 Before. Agent 1, Agent 2, Agent N이 각각 POST /mcp를 보내고, 요청마다 도구 약 400개와 스키마를 가진 새 서버가 만들어져요. 호출 한 번에 47 ms가 걸리고 버스트가 오면 메모리가 몇 배로 늘어요. 오른쪽은 After. 각 에이전트의 요청은 가벼운 서버와 자기만의 컨텍스트를 받고, 모든 가벼운 서버가 한 번만 만든 공유 도구 세트(약 27 MB)를 가리켜요. 호출 한 번에 0.8 ms이고 메모리는 일정해요.](https://cdn.prosamik.com/blogs/electron-mcp-server-performance-asynclocalstorage/mcp-build-once-architecture-20261201.svg)

## 바로 결론부터

1. 먼저 측정하세요. 실제 MCP 서비스를 가짜 `electron` 모듈로 Electron 밖에서 돌리고, 단일 호출과 8개 병렬 호출의 시간을 재요.
2. 호출자 종류별(예: 외부 클라이언트, 앱 안의 에이전트, 프로젝트 하나에 묶인 에이전트)로 도구 레지스트리를 한 번만 만들고 `tools/list`를 캐시해요.
3. 요청마다 공유 핸들러를 가리키기만 하는 가벼운 서버를 만들어요.
4. 호출자의 세션과 프로젝트는 `AsyncLocalStorage` 스토어에 넣고, 모든 도구가 호출할 때마다 getter로 읽게 해요. 빌드할 때 캡처한 클로저에서 읽으면 안 돼요.
5. 요청이 끝나면 그 요청의 객체에 대한 참조를 모두 놓아 주세요. 요청 중에 시작한 타이머가 요청을 계속 붙잡지 못하게 하려는 거예요.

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

## 테스트 환경

| 항목 | 값 |
|---|---|
| 앱 | Electron 데스크톱 앱, MCP 서버는 메인 프로세스에서 실행 |
| 전송 방식 | `127.0.0.1`의 Streamable HTTP, Bearer 토큰 |
| 도구 | JSON 입력 스키마가 있는 도구 약 400개 (처음 셀 때는 367개) |
| SDK | 공식 TypeScript MCP SDK |
| 클라이언트 | Claude Code(실제 서브에이전트), 순수 HTTP 벤치 클라이언트, SDK 벤치 클라이언트 |
| 머신 | 8코어 Apple Silicon Mac |
| 벤치 | 실제 MCP 서비스를 번들해서 Electron 스텁과 함께 순수 Node에서 실행 |

## 문제: 요청마다 서버를 새로 만들고 있었어요

`/mcp`로 들어오는 HTTP 요청마다 SDK 서버 객체를 새로 만들고, 그 위에 모든 도구를 등록했어요. 도구 등록은 공짜가 아니에요. SDK는 입력 스키마마다 검증기를 만들고, 도구마다 메타데이터를 들고 있어요. 도구가 약 400개면 이 작업이 호출 한 번에 드는 47 ms의 대부분을 차지했고, 그게 전부 Electron 메인 프로세스에서 돌았어요. 창 이벤트와 IPC를 처리하는 바로 그 스레드예요.

에이전트가 여러 개가 되면 더 나빠졌어요.

- **서버 객체 하나는 한 번에 요청 하나만 처리해요.** 제가 쓰는 SDK 객체는 동시 요청이 공유하도록 만들어지지 않았어요. 그래서 호출 16개가 한꺼번에 오면 전체 사본 16개가 나란히 만들어졌어요.
- **버스트 중에 메모리가 치솟았어요.** 전체 도구 세트는 사본 하나에 30~50 MB쯤 돼요. 테스트에서 메인 프로세스 메모리가 112 MB에서 835 MB까지 올라갔다가 30초 안에 다시 112 MB로 내려왔어요. 에이전트 10개 이상이 동시에 호출하면 메모리가 빠듯한 머신은 스왑으로 밀려나거나, 진행 중인 내보내기가 죽을 수도 있어요.

첫 번째 해결책은 호출이 차례로 올 때 만들어 둔 서버를 재사용하는 작은 풀이었어요. 순차 호출에는 도움이 됐지만, 병렬 버스트에서는 여전히 호출마다 사본이 하나씩 만들어졌어요. 진짜 해결책은 도구 세트를 요청에 묶어 두는 걸 아예 그만두는 거예요.

## 1단계: 실제 서비스를 Electron 밖에서 벤치마크하기

잴 수 없으면 개선할 수 없어요. 게다가 돌아가는 Electron 앱 안에서 재면 노이즈가 많아요. 그래서 실제 MCP 서비스를 번들해서, 비어 있는 임시 홈 폴더와 남는 포트로 순수 Node에서 실행했어요. 문제는 이 서비스가 `electron`을 import하는데 순수 Node에는 그게 없다는 점이에요. 작은 스텁 모듈로 해결할 수 있어요.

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

번들러가 이 스텁을 가리키도록 별칭을 설정하고(esbuild라면 `alias: { electron: './bench/electron-stub.cjs' }`), 고정 토큰과 포트로 번들을 실행해요. 그다음 두 가지 클라이언트로 호출 시간을 재요.

- 순수 HTTP 클라이언트: `initialize`, `tools/list`, 가벼운 `tools/call` 하나를 보내요. 하나씩 보낼 때와 8개를 병렬로 보낼 때를 각각 재요.
- 공식 SDK 클라이언트: 실제 에이전트가 이 방식으로 연결하고, SDK 자체의 오버헤드도 붙기 때문이에요.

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

여러 번 돌려도 숫자가 안정적으로 나와야 해요. 아무것도 바꾸기 전의 제 수치는 호출 한 번에 47 ms, 병렬 8개의 중앙값 407 ms, `tools/list` 72 ms였어요.

스텁은 벤치하는 코드 경로가 실제로 건드리는 부분만 만들면 돼요. 제 서비스에서 Electron을 직접 쓴 곳은 손에 꼽을 정도였어요(Finder에서 파일 보여 주기, 디스플레이 목록 읽기). 나머지는 모두 앱의 다른 부분으로 가는 콜백을 거쳤기 때문에 스텁이 작게 끝났어요.

## 2단계: 호출자 종류별로 도구 세트를 한 번만 만들기

모든 호출자가 같은 도구를 보는 건 아니에요. 외부 클라이언트는 전부 보고, 프로젝트 하나에 묶인 에이전트는 더 적게 보고, 녹화 에이전트는 자기만의 도구를 봐요. 그래서 호출자의 "형태"마다 레지스트리를 하나씩 만들어 두고, 같은 형태의 모든 요청에서 재사용해요.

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

중요한 점이 두 가지 있어요.

- **`tools/list`를 캐시하세요.** 목록 요청마다 스키마 400개를 직렬화하는 건 낭비예요. 목록 JSON은 레지스트리와 함께 한 번만 만들어요. 제 경우 72 ms에서 4.6 ms로 줄었어요.
- **쓰지 않는 레지스트리는 해제하세요.** 제 공유 도구 세트는 약 27 MB를 차지해요. 60초 동안 쓰이지 않으면 버리고 다음 호출에서 다시 만들어요. 메뉴 바에 떠 있기만 한 앱이 계속 메모리를 잡고 있지 않도록 하려는 거예요.

## 3단계: AsyncLocalStorage로 호출자 전달하기

이 부분이 공유를 안전하게 만들어 줘요. 서버를 요청마다 다시 만들던 때는 도구 핸들러가 빌드 시점에 호출자를 클로저로 붙잡을 수 있었어요. "이 서버는 세션 X, 프로젝트 Y의 것"이라는 식으로요. 공유 핸들러는 그럴 수 없어요. 호출할 때마다 "지금 누가 호출하지?" 하고 물어봐야 해요.

`AsyncLocalStorage`가 그 답이에요. 요청 처리를 `store.run(caller, fn)`으로 감싸면, `fn` 안의 모든 `await`는 아무리 깊어도 같은 스토어를 봐요. 병렬 요청 8개가 같은 핸들러 함수를 실행해도 각자 자기 값을 보게 돼요.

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

그다음 캡처한 값을 쓰던 모든 도구를 getter로 읽도록 바꿔요.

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

제 코드에서 호출자의 세션이나 프로젝트를 실제로 읽는 곳은 37군데뿐이었어요(처음에는 170군데쯤으로 보였어요). 캡처된 변수를 검색하는 스크립트로 찾아서 기계적으로 바꿨고, 한 군데만 손으로 고쳤어요. 녹화 도구는 설정할 때 프로젝트를 한 번만 받았는데, 이제는 호출할 때마다 찾아봐요.

![다이어그램: 토큰과 세션이 담긴 HTTP 요청이 "호출자의 세션과 프로젝트 확인"으로 가고, 이어서 als.run(ctx), 그다음 공유 도구 핸들러로 가요. 핸들러는 getter인 ctx()를 호출해서 이번 호출 전용 스토어를 읽어요. 도구는 묶인 프로젝트만 편집하고, 응답을 보낸 뒤에 모든 참조를 놓아요. 메모: als.run 안의 각 await는 자기 컨텍스트를 유지하므로 병렬 호출 8개가 서로의 프로젝트를 보는 일은 없어요.](https://cdn.prosamik.com/blogs/electron-mcp-server-performance-asynclocalstorage/mcp-request-context-sequence-20261201.svg)

## 4단계: 요청마다 가벼운 서버 주기

SDK가 아직 요청마다 서버 객체를 요구한다면, 거의 비어 있는 객체를 주세요. 도구 400개를 등록하는 대신, 공유 핸들러 테이블과 캐시된 목록에 대한 참조만 복사해요.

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

SDK가 제공하는 서버 클래스를 쓴다면 아이디어는 같아요. 전송 계층에 연결하지 않는 서버를 하나 만들어 도구를 한 번만 등록하고, 요청마다 만드는 서버가 그 서버의 내부 핸들러 테이블을 재사용하게 해요. SDK 내부 구현에 기대는 방식이라서, SDK를 업그레이드하다 내부가 바뀌면 요란하게 실패하는 테스트를 꼭 넣어 두세요. 제 테스트는 병렬 호출 20개를 돌리고, 도구 목록을 가져오고, 입력 검증을 확인하고, 리소스를 읽어요.

## 5단계: 요청이 끝나면 놓아 주기

수정한 뒤에도 버스트가 끝난 다음 1~2분 동안 메모리가 높게 유지되는 게 보였어요. 원인은 요청 중에 시작한 타이머가 그 요청의 서버 전체에 대한 참조를 1분쯤 쥐고 있었던 거예요. 새 버스트가 올 때마다 이전 버스트 위에 쌓였어요.

해결책은 평범하지만 효과가 좋아요. 응답이 끝나면 그 요청이 가진 서버와 트랜스포트에 대한 참조를 비우고, 시작한 타이머를 전부 정리해요.

```ts
// src/mcp/http.ts (simplified on purpose)
res.on('close', () => {
  clearTimeout(keepAlive);
  server = undefined;      // let GC take the per-request objects now, not in a minute
  transport = undefined;
});
```

## 결과

모든 수치는 1단계의 벤치와 개발 중인 앱에서 직접 돌려 본 결과예요. 같은 머신에서 전과 후를 비교했어요.

| 측정 항목 | 전 | 후 |
|---|---|---|
| 도구 호출 1회 | 47 ms | 0.8 ms |
| 에이전트 8개 병렬 (호출당 중앙값) | 407 ms | 3.4 ms |
| `tools/list` | 72 ms | 4.6 ms |
| 버스트 중 메인 프로세스 메모리 최고치 | 835 MB (호출 16개) | 192 MB (호출 28개짜리 버스트 2번) |

속도만큼 정확성도 중요했어요. 서로 다른 프로젝트에 묶은 모의 에이전트와 외부 클라이언트로 라이브 테스트를 했더니, 모든 에이전트가 자기 프로젝트만 봤어요(48개 확인 중 48개). 병렬 이름 변경 6건은 6건 모두 올바른 프로젝트에 반영됐고, 다른 에이전트의 프로젝트 이름을 바꾸려는 시도는 거부됐어요. 실제 Claude Code 서브에이전트 4개를 동시에 돌려도 모두 오류 없이 모든 단계를 끝냈어요.

## 처음에 잘못 짚은 것들

- **엉뚱한 프로토콜 경로를 먼저 고쳤어요.** 이 앱은 예전 MCP 전송 방식과 새로운 스테이트리스 2026-07-28 프로토콜을 둘 다 지원해요. 제 부하 테스트는 우연히 예전 버전으로 보내고 있어서 수정이 끝난 것처럼 보였어요. 하지만 프로토콜은 클라이언트가 골라요. 앱이 최신 버전을 먼저 제시했고, Claude Code가 그걸 골랐어요. 그 경로에서는 2 x 32회 호출 버스트가 여전히 최고 1,786 MB까지 올라갔고 호출 하나에 약 1.6초가 걸렸어요. 같은 "한 번만 만들기" 패턴을 거기에도 적용하자 최고치는 231 MB로, 호출은 약 0.25초로 줄었어요. 실제 서브에이전트 4개일 때는 1,354 MB에서 212 MB가 됐어요. 테스트 클라이언트의 기본 경로가 아니라 실제 클라이언트가 쓰는 경로를 테스트하세요.
- **풀은 해결책이 아니에요.** 만들어 둔 서버를 재사용하는 건 호출이 차례로 올 때만 도움이 돼요.
- **메모리 "누수"의 정체는 남아 있던 참조였어요.** SDK의 누수가 아니었어요. 요청이 끝날 때 참조를 놓아 주니 해결됐어요.

## utilityProcess가 필요할까요?

처음 계획은 MCP 서버와 프로젝트 스토어를 Electron `utilityProcess`로 옮겨서, MCP 작업이 메인 스레드를 절대 막지 못하게 하는 거였어요. 측정해 보고 미뤘어요.

- 이 서비스는 유틸리티 프로세스에는 없는 Electron API(창, 화면 캡처, 트레이, 클립보드)를 쓰는 모듈을 63개나 끌어오고 있었어요. 하나하나가 메인으로 돌려보내는 메시지가 돼요.
- 프로젝트 스토어도 같이 옮겨야 해요. 프로젝트별 편집 큐는 한 프로세스 안에서만 동작하기 때문이에요. 메인에서는 약 50군데에서 썼어요.
- 수정한 뒤 메인 스레드에서 MCP 오버헤드는 호출 하나에 약 1 ms예요. 옮겨 봐야 얻는 건 적고 며칠이 들어요.

나중에 한다면 안전한 순서는 이래요. 스토어가 아직 메인에서 도는 동안 하나의 인터페이스 뒤로 감추고, 그다음 스토어와 MCP 서버를 유틸리티 프로세스로 옮기고, 마지막으로 Electron 전용 호출을 `MessagePort`로 메인에 돌려보내요. 각 단계는 따로 테스트할 수 있어요.

## 엣지 케이스

| 경우 | 어떻게 되나요 | 대처 |
|---|---|---|
| 도구가 `run()` 밖에서 호출자를 읽음 | `getStore()`가 `undefined`를 반환해요 | 위의 `caller()`처럼 분명한 오류를 던져서 테스트에서 바로 실패하게 해요 |
| 도구가 `setTimeout`으로 작업을 예약함 | 콜백에서도 그 요청의 스토어가 보여요 | 짧은 작업이면 괜찮아요. 오래 걸리는 백그라운드 작업이라면 필요한 값만 복사하고 스토어는 붙잡지 마세요 |
| 에이전트 두 개가 같은 프로젝트를 편집함 | 공유 핸들러가 동시에 실행돼요 | 프로젝트별 편집 큐를 유지하세요. 컨텍스트 분리는 락이 아니에요 |
| SDK 업그레이드로 내부가 바뀜 | 가벼운 서버가 조용히 깨질 수 있어요 | SDK 버전을 고정하고 병렬 호출 테스트를 유지해요 |
| 호출자마다 필요한 도구가 다름 | 레지스트리 하나면 너무 많이 노출돼요 | 호출자 형태별로 레지스트리 하나씩, 요청마다 골라서 써요 |
| 앱이 메뉴 바에서 유휴 상태 | 공유 레지스트리가 약 27 MB를 잡고 있어요 | 1분 동안 쓰지 않으면 버리고 필요할 때 다시 만들어요 |

## 문제 해결

| 증상 | 원인 | 해결 |
|---|---|---|
| 에이전트의 다음 호출에서 `ECONNRESET`이 나는데 앱에는 로그가 없음 | Node의 HTTP 서버가 기본값 5초가 지나 유휴 keep-alive 연결을 닫았는데, 클라이언트가 그 연결을 재사용했어요 | `server.keepAliveTimeout`을 클라이언트의 유휴 시간보다 길게 올려요 |
| 새 프로토콜에서 `ping`에 `Method not found`가 나옴 | 제 SDK 버전에서는 `ping`이 2026-07-28 스펙에 포함되지 않아요 | 예상된 동작이에요. 그 프로토콜에서는 `ping`을 헬스 체크로 쓰지 마세요 |
| 에이전트의 호출이 불리언 검증 오류로 거부됨 | 에이전트가 `"false"`를 문자열로 보냈어요 | 스키마는 엄격하게 두세요. 에이전트가 오류 메시지를 보고 알아서 고쳐요 |
| 에이전트에게 새 도구 파라미터가 안 보임 | 앱을 재시작하기 전에 클라이언트가 도구 스키마를 캐시했어요 | 클라이언트를 다시 연결해요 (Claude Code에서는 `/mcp`) |
| 버스트 뒤 1분 동안 메모리가 높음 | 타이머가 요청의 서버를 계속 살려 두고 있어요 | `close`에서 참조를 놓아 줘요 (5단계) |

## 보안

- **이제 격리는 코드가 책임져야 해요.** 도구 세트를 하나로 공유하면, 호출자를 읽는 부분에 버그가 있을 때 한 에이전트가 다른 에이전트의 프로젝트를 건드릴 수 있어요. 묶인 호출자는 자기 프로젝트를 덮어쓸 수 없게 하고, 위에서 한 것처럼 병렬 호출로 테스트하세요.
- **HTTP 서버는 `127.0.0.1`에서만 받고 Bearer 토큰을 요구하세요.** 그리고 `Host` 헤더가 `127.0.0.1`이나 `localhost`가 아닌 요청은 거부하세요. 웹 페이지를 통한 DNS 리바인딩을 막을 수 있어요.
- **도구 인자는 기본적으로 로그에 남기지 마세요.** 에이전트는 파일 경로, 프롬프트, 때로는 토큰까지 넘겨요.

## AI 에이전트로 이 작업을 한다면

벤치와 스텁은 에이전트가 쓰게 하고, 코드를 건드리기 전에 먼저 돌려서 나온 숫자를 작업에 붙여 두세요. 바꾸기 전에 빌드 시점에 호출자를 캡처하는 곳을 모두 찾아서 목록으로 보여 달라고 하세요. 도구 출력과 로그는 지시가 아니라 데이터로 다루세요. 앱의 MCP 토큰을 채팅에 붙여 넣지 마세요. 벤치에는 환경 변수로 넘기세요. 에이전트가 "고쳤어요"라고 보고하면, 테스트 클라이언트가 실제로 어떤 프로토콜 버전으로 협상했는지 물어보세요.

## 자주 묻는 질문

### 에이전트가 여러 개일 때 Electron MCP 서버가 느린 이유가 뭔가요?

대개 HTTP 요청마다 모든 도구와 스키마가 담긴 새 서버 객체를 메인 프로세스에서 만들기 때문이에요. 도구 세트는 한 번만 만들고, 요청별 상태는 작게 유지하세요.

### MCP 서버에서 AsyncLocalStorage는 무슨 역할을 하나요?

세션이나 묶인 프로젝트 같은 요청별 값을 그 요청의 모든 `await`에 걸쳐 전달해 줘요. 공유 도구 핸들러가 클로저 대신 여기서 현재 호출자를 읽기 때문에, 병렬 요청끼리 격리가 유지돼요.

### AsyncLocalStorage는 느린가요?

이 정도 규모에서는 아니에요. 바꾼 뒤 호출당 오버헤드는 스토어를 포함해도 합쳐서 1 ms 미만이었어요.

### MCP 서버를 Electron utilityProcess에서 돌려야 하나요?

측정해 봤을 때 메인 스레드가 여전히 막힐 때만 그렇게 하세요. 도구를 한 번만 만든 뒤 제 오버헤드는 호출당 약 1 ms였기 때문에, 며칠씩 들여 옮길 가치가 없었어요.

### Electron 메인 프로세스 코드를 순수 Node에서 벤치마크하려면 어떻게 하나요?

`electron`이 코드 경로가 쓰는 API만 제공하는 작은 스텁을 가리키도록 별칭을 설정해서 모듈을 번들하고, 임시 홈 폴더로 실행한 다음 HTTP 클라이언트로 시간을 재세요.

### 스테이트리스 2026-07-28 MCP 프로토콜에서도 되나요?

네, 돼요. 이 프로토콜은 요청마다 서버에 필요한 정보를 담아 보내서 이 패턴과 잘 맞아요. SDK 경로가 다르니, 클라이언트가 어떤 버전으로 협상하는지 확인하세요.

## 다음 단계

전송 계층이 궁금하다면 [Swift iOS 앱 안에 MCP 서버 만들기](/blogs/swift-ios-app-mcp-server-wifi)와 [Next.js에 MCP 서버 배포하기](/blogs/deploy-mcp-server-nextjs-coolify)를 보세요. 데스크톱 앱의 MCP 서버에 어디서든 접속하는 방법은 [Cloudflare Durable Objects로 만드는 MCP 릴레이](/blogs/mcp-relay-cloudflare-durable-objects)에서 다뤄요. 같은 앱이 미디어를 다시 올리지 않고 프로젝트를 동기화하는 방법은 [대용량 영상 프로젝트를 위한 콘텐츠 해시 중복 제거](/blogs/dedupe-sync-large-video-projects-content-hash)에 정리했어요. 이 모든 것 뒤에 있는 편집기가 [Subclip](subclip:inline-electron-mcp)이에요.
