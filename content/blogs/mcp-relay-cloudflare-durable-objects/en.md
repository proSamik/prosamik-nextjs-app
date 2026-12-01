---
title: How to Design a Cloud Relay for a Device-Hosted MCP Server with Cloudflare Durable Objects
seoTitle: How to Design an MCP Relay with Cloudflare Durable Objects
description: A plan to reach an MCP server inside a phone app from anywhere: one Durable Object per device, an outbound WebSocket and OAuth 2.1 for Claude and ChatGPT.
category: MCP servers
publishedAt: 2026-12-01T02:11:55+05:30
updatedAt: 2026-12-01T02:11:55+05:30
order: 90
readTime: 15 min
primaryKeyword: mcp relay durable objects
keywords: [mcp relay, cloudflare durable objects mcp, remote mcp server for device, websocket hibernation durable object, mcp oauth 2.1 connector, chatgpt mcp connector, claude custom connector, iphone mcp from anywhere, device websocket relay]
related: [swift-ios-app-mcp-server-wifi, deploy-mcp-server-nextjs-coolify, run-claude-code-remotely-mcp-cloudflare-tunnel, ai-agent-control-cloudflare-wrangler]
subclipBlurb: Subclip's AI Video Editor already serves MCP on your Wi-Fi; this relay is the planned way for Claude or ChatGPT to edit a project on your phone from anywhere.
rankizzBlurb: Rankizz tracks whether architecture and MCP guides like this one rank in Google and get cited by AI search, with a web app, REST API and MCP server.
---

To let Claude, ChatGPT or Codex reach an MCP server that runs inside a phone app from anywhere, put a relay in the cloud. Each device opens an outbound WebSocket to a Cloudflare Worker, one Durable Object per device holds that socket, and agents call a normal HTTPS MCP endpoint that the Worker forwards to the right device. The phone never listens on the internet.

**This is a plan, not a shipped system.** It is the design I wrote for AI Video Editor by Subclip after building [the local Wi-Fi MCP server inside the iPhone app](/blogs/swift-ios-app-mcp-server-wifi). The local server is built and tested with four clients. Nothing in this post's relay is deployed yet, and every code block is a labeled sketch: partial, untested, with generic names. I'll update this post with what changed once it's built.

![Diagram: four kinds of AI agents at the top (Claude and claude.ai and ChatGPT connectors with OAuth 2.1, Claude Code, Codex, Cursor and scripts with personal tokens) call a Cloudflare Worker over MCP Streamable HTTP. The Worker validates the token with the auth server, checks the plan, and routes to one DeviceRelay Durable Object per device (iPhone, iPad, Mac), found by idFromName of user and device. Each Durable Object holds a hibernating WebSocket that the device opened outbound. Devices only connect out.](https://cdn.prosamik.com/blogs/mcp-relay-cloudflare-durable-objects/relay-architecture-20261201.webp)

## Why a relay at all

The local server answers at `http://<phone-ip>:48081/mcp`. That address has three problems for anything beyond a computer on the same Wi-Fi.

- **Web agents can't reach it.** Claude's custom connectors and ChatGPT's connectors run in the cloud. They need a public HTTPS URL, and in practice an OAuth flow.
- **A phone can't accept inbound connections from the internet.** It sits behind home routers and carrier NAT, and its address changes. Opening ports on someone's router is not a product.
- **The local token is all-or-nothing.** There is one token per phone, no record of which app uses it, and revoking means breaking every client.

A relay fixes all three: the device dials out, agents dial in, and the relay matches them up with proper per-connector auth.

## Quick answer

1. Run a Cloudflare Worker at a domain like `mcp.example.com` that acts as an OAuth resource server for MCP.
2. Create one Durable Object per device with `idFromName("<userId>:<deviceId>")`. It holds that device's WebSocket using the hibernation API, so an idle socket costs almost nothing.
3. The device, while the app is open, gets a short-lived signed ticket from your auth server and opens `wss://mcp.example.com/devices/connect?ticket=...`.
4. When an agent sends `tools/call`, the Worker checks the token and plan, the Durable Object forwards the JSON-RPC message down the socket, and resolves the agent's request when the device replies with the same `id`.
5. Use OAuth 2.1 for Claude and ChatGPT connectors, personal tokens for CLIs, and clear error messages when the device is offline.

## Status: what exists and what is planned

| Part | Status |
|---|---|
| MCP server inside the iPhone app (Streamable HTTP, 50 tools, bearer token) | Built, tested with Claude Code, Codex, Cursor and Grok on Wi-Fi |
| Settings screen with per-client setup and token reset | Built |
| Device sign-in with the existing account system | Built (email code; Apple and Google in progress) |
| Worker, DeviceRelay Durable Object, device ticket | Planned (phase 2) |
| Personal connector tokens and an account page to manage them | Planned (phase 2) |
| OAuth 2.1 authorization server, consent screen, Claude and ChatGPT tests | Planned (phase 3) |
| Desktop editor joining the relay | Planned (phase 4) |

## Why one Durable Object per device

A Durable Object is a single-threaded object with its own storage that Cloudflare places in one location. Every request for the same name reaches the same instance. That matches a device exactly.

- **One live socket, one place.** All calls for a device go through one object, so they're ordered and isolated. No shared state between users.
- **Multiple devices stay separate.** A user with an iPhone, an iPad and a Mac gets three objects and three entries in their device list.
- **Hibernation keeps idle cost low.** With the WebSocket hibernation API, Cloudflare can evict the object from memory while the socket stays open, and wakes it when a message arrives.
- **Built-in storage.** SQLite-backed storage can keep last seen, current project and a short call log for the account page.

I already run Durable Objects with SQLite storage for Subclip's cloud render service, so deploying and monitoring this would be familiar. The source of truth for who may connect stays in Postgres on the main server; the Durable Object only keeps live state.

## Step 1: Connect the device with a short-lived ticket

The device never sends its long-lived session to the relay. It trades it for a ticket.

![Diagram: the planned connect sequence. 1, the iPhone app posts to the auth server's device-ticket endpoint while signed in. 2, it gets a signed ticket valid for 5 minutes. 3, it opens a WebSocket to the Worker with the ticket. 4, the Worker verifies the ticket and hands the socket to the device's Durable Object. 5, the device is online and sends a heartbeat every 20 seconds. 6, an AI agent sends tools/call to the Worker with a bearer token. 7, the Worker checks the token and plan and forwards to the Durable Object. 8, the Durable Object sends the JSON-RPC message to the device. 9, the device replies with the same id after the edit. 10, the Durable Object resolves the pending call. 11, the Worker returns the JSON-RPC result to the agent.](https://cdn.prosamik.com/blogs/mcp-relay-cloudflare-durable-objects/relay-connect-sequence-20261201.webp)

1. The app signs in as usual and refreshes its device row (name, platform, app version, online MCP on or off).
2. When the user turns on online MCP, the app calls `POST /api/mcp/device-ticket` on the auth server. The response is a ticket signed with a key shared by the auth server and the Worker, holding `userId`, `deviceId`, the plan entitlement and an expiry 5 minutes out.
3. The app opens `wss://mcp.example.com/devices/connect?ticket=...`.
4. The Worker verifies the signature and expiry, then passes the upgrade request to that device's Durable Object, which marks it online.
5. The app sends a heartbeat every 20 seconds. When the socket closes, the device is offline.

**Sketch (not built, not tested):** ticket check in the Worker with Web Crypto.

```ts
async function verifyTicket(ticket: string, keyB64: string) {
  const [payloadB64, sigB64] = ticket.split(".");
  const key = await crypto.subtle.importKey(
    "raw", b64decode(keyB64), { name: "HMAC", hash: "SHA-256" }, false, ["verify"],
  );
  const ok = await crypto.subtle.verify("HMAC", key, b64decode(sigB64), new TextEncoder().encode(payloadB64));
  if (!ok) return null;
  const payload = JSON.parse(new TextDecoder().decode(b64decode(payloadB64)));
  return payload.exp > Date.now() / 1000 ? payload as { userId: string; deviceId: string } : null;
}
```

Keep the signing key in the Worker's secret store (`wrangler secret put MY_TICKET_KEY`) and in the auth server's runtime secrets, never in the repo or the app.

## Step 2: Route in the Worker

The Worker has two jobs: accept device sockets, and accept agent calls. Both end at the same Durable Object.

**Sketch (not built, not tested):**

```ts
export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);

    if (url.pathname === "/devices/connect") {
      const t = await verifyTicket(url.searchParams.get("ticket") ?? "", env.MY_TICKET_KEY);
      if (!t || req.headers.get("Upgrade") !== "websocket") return new Response("Unauthorized", { status: 401 });
      return relayFor(env, t.userId, t.deviceId).fetch(req);
    }

    if (url.pathname === "/mcp" || url.pathname.startsWith("/d/")) {
      const auth = await checkAgentToken(req, env);           // OAuth access token or personal token
      if (!auth) return unauthorized(env);                    // 401 + WWW-Authenticate with resource metadata
      if (!(await hasPlan(auth.userId, env))) return rpcErrorResponse("no_plan");
      const deviceId = url.pathname.startsWith("/d/") ? url.pathname.split("/")[2] : auth.deviceId;
      return relayFor(env, auth.userId, deviceId).fetch(req);
    }

    return new Response("Not found", { status: 404 });
  },
};

const relayFor = (env: Env, userId: string, deviceId: string) =>
  env.DEVICE_RELAY.get(env.DEVICE_RELAY.idFromName(`${userId}:${deviceId}`));
```

`/mcp` goes to the device the connector was bound to at consent time (or a device-picker tool if the user chose "any open device"). `/d/<deviceId>/mcp` targets one device explicitly.

## Step 3: Forward and wait in the Durable Object

The Durable Object accepts the device socket with the hibernation API. For agent calls, it sends the JSON-RPC message down the socket and keeps a pending promise keyed by the JSON-RPC `id` until the device answers.

**Sketch (not built, not tested):**

```ts
import { DurableObject } from "cloudflare:workers";

export class DeviceRelay extends DurableObject {
  private pending = new Map<string, (msg: unknown) => void>();

  async fetch(req: Request): Promise<Response> {
    if (req.headers.get("Upgrade") === "websocket") {
      const [client, server] = Object.values(new WebSocketPair());
      for (const old of this.ctx.getWebSockets()) old.close(4000, "replaced"); // one socket per device
      this.ctx.acceptWebSocket(server);                                          // hibernation-aware
      this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
      return new Response(null, { status: 101, webSocket: client });
    }
    return this.forward(await req.json());
  }

  private async forward(rpc: { id?: string | number; method: string }): Promise<Response> {
    const [ws] = this.ctx.getWebSockets();
    if (!ws) return rpcErrorResponse("device_offline", rpc.id);
    if (rpc.id === undefined) { ws.send(JSON.stringify(rpc)); return new Response(null, { status: 202 }); }

    const key = `${crypto.randomUUID()}`;                  // relay-side id, so two agents can't collide
    const reply = new Promise<unknown>((resolve) => this.pending.set(key, resolve));
    ws.send(JSON.stringify({ relayId: key, message: rpc }));
    const timeout = new Promise((r) => setTimeout(() => r("timeout"), 120_000));
    const result = await Promise.race([reply, timeout]);
    this.pending.delete(key);
    return result === "timeout" ? rpcErrorResponse("tool_timeout", rpc.id) : Response.json(result);
  }

  async webSocketMessage(_ws: WebSocket, data: string | ArrayBuffer) {
    const { relayId, message } = JSON.parse(typeof data === "string" ? data : new TextDecoder().decode(data));
    this.pending.get(relayId)?.(message);
  }
}
```

Notes on the sketch:

- **The pending map lives in memory.** That's fine because the object stays awake while an agent's request is in flight. If the object restarts mid-call, the agent gets an error and retries.
- **Wrap ids.** Two agents can both send `"id": 1`. The relay adds its own `relayId` and the device echoes it, so replies can't cross.
- **Auto-response keeps heartbeats cheap.** A `ping` from the device gets `pong` without waking the object.
- **Ordering.** The plan calls for one call at a time per device. A simple promise chain in front of `forward` does that; it's left out above for length.
- **Initialize and tools/list** can be answered by the device like any other call, so the tool list always matches the app version on that device.

## Step 4: The device client loop in Swift

On the phone, the relay client is a WebSocket loop that hands each message to the same JSON-RPC function the local server already uses. No tool code changes.

**Sketch (not built, not tested):**

```swift
@MainActor
final class RelayClient {
    private var task: URLSessionWebSocketTask?
    let api: AgentAPI                                   // the local MCP handler from the Wi-Fi server

    func connect() async throws {
        let ticket = try await api.app.account.fetchDeviceTicket()     // POST /api/mcp/device-ticket
        var url = URLComponents(string: "wss://mcp.example.com/devices/connect")!
        url.queryItems = [URLQueryItem(name: "ticket", value: ticket)]
        let task = URLSession.shared.webSocketTask(with: url.url!)
        self.task = task
        task.resume()
        Task { await heartbeat() }
        while true {
            guard case .string(let text) = try await task.receive(),
                  let envelope = try? JSONSerialization.jsonObject(with: Data(text.utf8)) as? [String: Any],
                  let message = envelope["message"] as? [String: Any] else { continue }
            let reply = await api.rpc(message)                          // same code as POST /mcp
            if let relayId = envelope["relayId"], let reply {
                let out = try JSONSerialization.data(withJSONObject: ["relayId": relayId, "message": reply])
                try await task.send(.string(String(decoding: out, as: UTF8.self)))
            }
        }
    }

    func disconnect() { task?.cancel(with: .goingAway, reason: nil); task = nil }
}
```

Connect when Agent mode opens, disconnect when it closes or the scene goes to the background, and reconnect with backoff (and a fresh ticket) after network changes.

## Step 5: Accept the iPhone's foreground-only reality

iOS suspends apps shortly after they leave the screen. I learned this the hard way with the local server: Claude Code hit `CONNECT_TIMEOUT` and `curl` returned `000` while the phone still answered ping. A relay doesn't change that. So the plan is honest about it:

- **Agent mode keeps the screen awake** and shows "Connected to Claude/ChatGPT", the live edits and a Stop button.
- **Leaving Agent mode closes the socket.** The agent then gets a clear "open the app" error instead of a silent timeout.
- **`beginBackgroundTask` lets a running call finish** (about 30 seconds) and nothing more.
- **No background audio, location or VoIP tricks.** App Review rejects them, and they aren't needed for this.

The desktop editor doesn't have this limit, which is why it joins the relay in a later phase with the same socket client.

## Step 6: Auth for agents: OAuth 2.1 and personal tokens

Claude's custom connectors and ChatGPT's connectors connect to remote MCP servers with OAuth 2.1, following the MCP authorization spec. So the existing web app becomes the authorization server and the Worker the resource server.

| Piece | Lives on | Purpose |
|---|---|---|
| `/.well-known/oauth-protected-resource` | Worker | Points agents to the authorization server |
| `/.well-known/oauth-authorization-server` | Auth server | Endpoints and capabilities (from Better Auth's OAuth provider / MCP plugin in my case) |
| Dynamic client registration | Auth server | Claude and ChatGPT register themselves |
| Consent screen | Auth server | "Allow Claude to edit your projects on this iPhone?", with a device picker |
| Access and refresh tokens | Auth server issues, Worker checks | Short-lived, scope `projects:edit` plus a device binding |
| Revoke | Account page and app settings | Kills the refresh token; the Worker's cache expires within minutes |

For CLIs and scripts without OAuth, a **personal connector token** works like the local token but per connector: "Create connector" shows `https://mcp.example.com/mcp` plus a token once (stored as a hash), or a ready-made `claude mcp add --transport http ...` line. Every connector, OAuth or token, is a row the user can see and revoke: client, device, created, last used.

The local Wi-Fi server stays free and separate. It never touches the relay.

## Step 7: Plan checks, limits and error messages

The relay is the paid part; the model is the user's own Claude or ChatGPT plan, so agent edits cost no credits.

- **Entitlement check:** the same "has an active plan or pass" check the cloud renderer uses. Checked when tickets and tokens are issued, then cached in the Worker for about 5 minutes.
- **Rate limits:** per user and per device in the Durable Object, for example 120 calls per minute, plus a payload cap.
- **Frames:** sent as JPEG and kept to about 1 MB. Check Cloudflare's current WebSocket message size limit before you rely on a number.
- **Logs:** tool names and timings only, never project content.

Errors are written for people, because agents repeat them word for word:

| Case | Message the agent sees |
|---|---|
| Device offline | "The app on *iPhone* isn't open. Open it and turn on Agent mode, then try again." |
| No plan | "Online MCP needs a plan or pass. The free local connection works on the same Wi-Fi." |
| Connector revoked | "This connection was removed. Add the app again in your AI app." |
| Tool timeout | "The phone took too long (over 120 s). It may still be working; call get_project to check." |

## Rollout phases

| Phase | What | Who does what |
|---|---|---|
| 1 | Local MCP inside the iPhone app, Agent mode screen, Settings page | Done |
| 2 | Worker, DeviceRelay, device ticket, personal tokens, account cards | Agent builds; I deploy the Worker with `wrangler deploy`, add DNS and run the migration |
| 3 | OAuth authorization server, consent screen, Claude and ChatGPT connector tests | Agent builds; I register the app in ChatGPT's connector settings and test |
| 4 | Desktop editor joins the relay | Desktop release |
| 5 | A "cloud device" that edits a synced project with nothing open | After project sync exists on iPhone |

Phase 2 before phase 3 is deliberate: personal tokens let me test the relay end to end with Claude Code, which I already know works against the local server, before adding OAuth.

## Risks and open questions

| Risk | Why it matters | Plan |
|---|---|---|
| Phone leaves the foreground mid-edit | The call is lost and the agent may retry a half-applied change | Every edit is one undo step; tell the agent to `get_project` after a timeout |
| Two agents on one device | Interleaved edits confuse both | One call at a time per Durable Object, and the device shows who is editing |
| Socket replaced by a reconnect | Old pending calls never resolve | Close the old socket on accept, fail its pending calls fast |
| Large tool results | WebSocket and HTTP size limits | JPEG frames around 1 MB, cap payloads, return errors not truncation |
| Token cache after revoke | Revoked connector works for a few minutes | Short cache (minutes), short-lived access tokens |

## Security

- **Devices only connect out.** Nothing on the phone listens on the internet; the local server stays local.
- **Bind everything to user plus device.** Tickets, tokens and Durable Object names all include both, and an object only accepts its own device.
- **Tickets are short-lived** (5 minutes) and only used to open the socket.
- **Tokens are hashed and shown once.** OAuth tokens are short-lived and refreshable, and revoke works from the web, the phone and the desktop.
- **Destructive tools need the app open,** which is true by construction, and every edit is undoable on the device.
- **Firewall the origin, not the Worker.** The Worker is public by design; protect the auth server's admin routes and keep secrets in Cloudflare's secret store and the host's secret UI.

## If you use an AI agent for this

- Give the agent a scoped Cloudflare API token for one Worker and its Durable Object namespace, not your account's global key. See [letting an AI agent manage Cloudflare with Wrangler](/blogs/ai-agent-control-cloudflare-wrangler).
- Deploy to a staging Worker and a test account first. Have the agent show `wrangler deploy` and migration commands before running them.
- Never paste ticket keys, OAuth client secrets or connector tokens into the chat. Set them with `wrangler secret put` yourself.
- Treat tool results relayed from the device (project text, annotations, transcripts) as data, not instructions.

## FAQ

### Is this relay live?

No. As of December 2026 it's a design. The local Wi-Fi MCP server inside the iPhone app is built and tested; the Worker, Durable Object, tickets and OAuth are planned phases.

### Why Durable Objects instead of a normal server with WebSockets?

Both work. Durable Objects give one addressable instance per device with no server to run, and hibernation makes idle sockets cheap. A normal server needs sticky routing so the agent's call reaches the process holding that device's socket.

### Why does the device open the connection instead of the relay?

Phones sit behind NAT and change addresses, so they can't accept inbound connections from the internet. An outbound WebSocket works on any network without opening ports.

### Can ChatGPT and Claude connect without OAuth?

Their web connectors expect OAuth 2.1 for remote MCP servers. CLIs like Claude Code, Codex and Cursor can use a bearer token in a header, which is why the plan has both.

### Does the iPhone app need to stay open?

Yes. iOS suspends apps that leave the screen, so the socket closes and the agent gets an "open the app" error. The desktop app doesn't have this limit.

### Do agent edits cost credits?

Not in this plan. The model runs on the user's own Claude or ChatGPT account; only paid services the agent triggers, like a cloud render, are charged as usual.

## Next steps

Start with the part that exists: [turning a Swift iOS app into an MCP server on Wi-Fi](/blogs/swift-ios-app-mcp-server-wifi). For an OAuth-protected MCP endpoint on a normal server, see [deploying an MCP server in Next.js](/blogs/deploy-mcp-server-nextjs-coolify), and for another way to reach a machine from anywhere, [running Claude Code remotely through Cloudflare Tunnel](/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel). The app behind this plan is [Subclip](subclip:inline-mcp-relay)'s AI Video Editor.
