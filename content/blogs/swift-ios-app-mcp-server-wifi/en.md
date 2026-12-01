---
title: How to Turn a Swift iOS App into an MCP Server That AI Agents on Your Wi-Fi Can Use
seoTitle: How to Build an MCP Server Inside a Swift iOS App
description: Serve MCP over Streamable HTTP from a Swift iPhone app with Network.framework and a bearer token, then connect Claude Code, Codex, Cursor and Grok on Wi-Fi.
category: MCP servers
publishedAt: 2026-12-01T02:13:27+05:30
updatedAt: 2026-12-01T02:13:27+05:30
order: 89
readTime: 17 min
primaryKeyword: ios app mcp server
keywords: [mcp server swift, ios mcp server, iphone mcp server, streamable http mcp swift, mcp over wifi, claude code mcp iphone, codex mcp http_headers, cursor mcp json headers, grok mcp add, nwlistener http server, nslocalnetworkusagedescription]
related: [mcp-relay-cloudflare-durable-objects, deploy-mcp-server-nextjs-coolify, codex-mcp-server-setup, macos-mcp-server-computer-use]
subclipBlurb: Subclip's AI Video Editor for iPhone has this MCP server built in, so Claude Code, Codex, Cursor or Grok on your computer can edit a video project on your phone while you watch.
rankizzBlurb: Rankizz tracks whether your MCP and iOS how-to guides rank in Google and get cited by AI search, with a web app, REST API and MCP server.
---

An iPhone app can be an MCP server. After this guide, your Swift app listens on the local network, answers MCP's JSON-RPC calls at `http://<phone-ip>:48081/mcp`, checks a bearer token, and exposes its own features as tools. Claude Code, Codex, Cursor and Grok on a computer on the same Wi-Fi connect to it directly, with no bridge program in between.

This is written from a real build: the MCP server inside AI Video Editor by Subclip, the iPhone video editor I'm working on. I tested it from a Mac against a real iPhone with all four clients. The code below is partial and simplified on purpose (generic names, no secrets), but every behavior described is what the shipped code does.

![Diagram: on the left, Claude Code, Codex, Cursor and Grok CLI on a computer. They send HTTP POST requests to /mcp with a bearer token over Wi-Fi to the iPhone app. Inside the app, a Network.framework HTTP server on 0.0.0.0 port 48081 checks the token, a JSON-RPC handler answers initialize, ping, tools/list and tools/call, and the tools (the in-app AI's tools plus extra project tools) edit the EditorModel, where every edit is one undo step.](https://cdn.prosamik.com/blogs/swift-ios-app-mcp-server-wifi/mcp-wifi-architecture-20261201.webp)

## Why I built it

My first version was a Node script on the Mac: an stdio MCP server that turned each tool call into a REST call to the phone. It worked, but it had real costs.

- **Every user needed Node and a file on disk.** The setup line was `claude mcp add ... -- node /path/to/bridge.mjs` plus two environment variables for the phone's address and token. That is too much to ask of someone who just bought a video app.
- **Two tool lists drifted apart.** The bridge had 23 tools. The in-app AI chat had more, with different names. Every new feature had to be added twice.
- **The phone already had an HTTP server.** The app's agent REST API was listening on the Wi-Fi anyway. Speaking MCP on top of it was about 200 lines of Swift.

So I moved MCP into the app. The bridge is gone, setup is one line per client, and `tools/list` now returns the in-app AI's own tools plus a few project-level extras: 50 tools, the same code and the same results as the built-in chat.

## Quick answer

1. Run a small HTTP/1.1 server with `NWListener` on `0.0.0.0` and a fixed port (I use 48081).
2. Require `Authorization: Bearer <token>` on every request. Generate the token on first launch and let the user reset it.
3. At `POST /mcp`, parse JSON-RPC and answer `initialize`, `ping`, `tools/list` and `tools/call`. Return `202` with no body for notifications, `405` for `GET`, and handle arrays as batches.
4. Map `tools/call` to the same functions your in-app features use.
5. Add `NSLocalNetworkUsageDescription` to Info.plist, keep the app open on screen, and give users a copy-paste line:

```bash
claude mcp add --transport http my-ios-app http://<phone-ip>:48081/mcp \
  --header "Authorization: Bearer <token>"
```

## What I ran this on

| Item | Value |
|---|---|
| Phone | A recent iPhone, Debug build installed from Xcode (the app targets iOS 18 and later) |
| App | SwiftUI app, built with xcodegen, server code in Swift 6 with `@MainActor` |
| Network | Home Wi-Fi (also tested earlier over the iPhone's own hotspot) |
| Computer | Mac on the same network |
| Clients tested | Claude Code (`claude -p`), Codex CLI (`codex exec`), Cursor CLI (`cursor-agent`), Grok CLI (`grok mcp doctor`) |
| MCP transport | Streamable HTTP, JSON responses only, no server-sent stream |
| Placeholders here | `<phone-ip>` (for example `192.168.x.x`), `<token>`, `my-ios-app` |

## Step 1: Run an HTTP server inside the app

Network.framework gives you a TCP listener without any third-party package. Listen on all interfaces so devices on the Wi-Fi can reach it, and wait for the bind result, because a port that is already taken fails asynchronously.

```swift
import Network

final class HTTPServer: @unchecked Sendable {
    private var listener: NWListener?
    private let queue = DispatchQueue(label: "http-server", attributes: .concurrent)
    let port: UInt16
    let handler: @Sendable (HTTPRequest) async -> HTTPResponse

    func start() throws {
        let params = NWParameters.tcp
        params.allowLocalEndpointReuse = true
        let listener = try NWListener(using: params, on: NWEndpoint.Port(rawValue: port)!)
        listener.newConnectionHandler = { [weak self] connection in
            guard let self else { return }
            connection.start(queue: self.queue)
            self.receive(connection, buffer: Data()) // read headers, then Content-Length bytes
        }
        listener.start(queue: queue)
        self.listener = listener // the real code waits for .ready or .failed before returning
    }
}
```

The `receive` function reads until it finds the blank line after the headers, reads `Content-Length` bytes of body, builds a request, awaits the handler and writes the response with `Connection: close`. One request per connection keeps the server tiny. All four clients I tested were fine with that.

You should see the listener reach `.ready` within a second. If `start()` throws `EADDRINUSE`, another process (or a second copy of your own server) already holds the port. Pick another port or stop the other listener.

To show the user their address, read the IPv4 addresses of the `en*`, `bridge*` and `ap*` interfaces with `getifaddrs`. The `bridge` interface is the one the phone uses when it runs a Personal Hotspot.

## Step 2: Protect every request with a bearer token

Anyone on the same Wi-Fi can reach the port, so the token is the lock. Generate a random token on first launch, store it, and compare it on every request before any routing happens.

```swift
func handle(_ r: HTTPRequest) async -> HTTPResponse {
    guard r.headers["authorization"] == "Bearer \(token)" else {
        return .error("Missing or wrong token. Open the app, Settings, MCP Server.", status: 401)
    }
    if r.path == "/mcp" || r.path == "/mcp/" { return await mcp(r) }
    // ... the app's REST routes under /api/...
}

func resetToken() {
    token = makeRandomToken(length: 24) // every connected AI app has to be added again
    save(token)
}
```

Put the fix in the error message itself. When an agent gets a 401, it repeats the message to the user, so "Open the app, Settings, MCP Server" is more useful than "Unauthorized".

Give the user a **Reset token** button with a confirmation. Resetting disconnects every client, which is exactly what you want after a token leaks into a screenshot or a chat.

## Step 3: Speak MCP at /mcp

Streamable HTTP is plain JSON-RPC over `POST`. A server may answer with JSON or with a server-sent event stream; JSON alone is enough for request and response tools. These are the rules my handler follows:

| Request | Response |
|---|---|
| `POST` with a request (`id` present) | `200`, `Content-Type: application/json`, one JSON-RPC response |
| `POST` with a notification (no `id`), such as `notifications/initialized` | `202 Accepted`, empty body |
| `POST` with a JSON array | A batch: answer each request, skip notifications, `202` if nothing to return |
| `GET` (a client asking for an event stream) | `405` with `Allow: POST, DELETE` |
| `DELETE` (session end) | `200`, empty body |
| Body that isn't JSON | JSON-RPC error `-32700 Parse error` |

```swift
func mcp(_ r: HTTPRequest) async -> HTTPResponse {
    switch r.method {
    case "POST": break
    case "DELETE": return HTTPResponse(status: 200, headers: [:], body: Data())
    default: return HTTPResponse(status: 405, headers: ["Allow": "POST, DELETE"], body: Data())
    }
    guard let parsed = try? JSONSerialization.jsonObject(with: r.body) else {
        return rpcError(nil, -32700, "Parse error")
    }
    if let batch = parsed as? [[String: Any]] {
        var replies: [[String: Any]] = []
        for message in batch { if let reply = await rpc(message) { replies.append(reply) } }
        return replies.isEmpty ? .accepted : json(replies)
    }
    guard let message = parsed as? [String: Any] else { return rpcError(nil, -32600, "Invalid request") }
    guard let reply = await rpc(message) else { return .accepted } // notification
    return json(reply)
}
```

The `rpc` function handles four methods. `initialize` returns the server's name, a `tools` capability and an `instructions` string. That string is worth writing carefully: it is the first thing every agent reads, so mine explains the workflow (read the project, look at a frame, edit, look again), the coordinate system, and the house rules.

```swift
case "initialize":
    let version = params["protocolVersion"] as? String ?? "2025-06-18"
    return ok([
        "protocolVersion": version,
        "capabilities": ["tools": ["listChanged": false]],
        "serverInfo": ["name": "my-ios-app", "title": "My App (iPhone)", "version": appVersion],
        "instructions": Self.agentInstructions,
    ])
case "ping":
    return ok([String: Any]())
case "tools/list":
    return ok(["tools": allTools.map { ["name": $0.name, "description": $0.description, "inputSchema": $0.schema] }])
case "tools/call":
    let content = await callTool(params["name"] as? String ?? "", params["arguments"] as? [String: Any] ?? [:])
    return ok(["content": content.items, "isError": content.isError])
default:
    return error(-32601, "Method not found: \(method)")
```

One honest shortcut: my `initialize` echoes back whatever protocol version the client asks for. Every client I tested accepted it (Grok's doctor reported `protocol 2025-11-25`), but a stricter server would answer with a version it actually supports.

## Step 4: Reuse your in-app tools as MCP tools

The best part of building MCP into the app is that the tools already exist. My in-app AI chat has a tool runner with names, descriptions and JSON schemas. `tools/list` returns that list, plus a small set of extras that only make sense for an outside agent:

- `open_project`, `create_project`, `list_projects`
- `undo`, `redo`
- `list_annotations`, `get_annotation`, `resolve_annotation` (comments the user pins to a moment on the phone)
- `wait_for_changes` (long-poll for the user's edits, up to 50 seconds)
- `export_video`, `get_export_status`

The extras call the app's own REST routes in-process, so nothing goes over the network twice:

```swift
private func callTool(_ name: String, _ args: [String: Any]) async -> ToolOutput {
    if let route = extraToolRoutes[name] {                // open_project, undo, export_video...
        let res = await internalCall(route.method, route.path(args), route.body(args))
        return res.contentType.hasPrefix("image/") ? .image(res.body) : .text(res.bodyString, isError: res.status >= 400)
    }
    guard let project = app.openProject else {
        return .text("No project is open. Use list_projects, then open_project.", isError: true)
    }
    let result = await app.aiTools.execute(name: name, arguments: args, project: project)
    return .text(result.text, image: result.image, isError: result.text.hasPrefix("Error"))
}
```

Two details made agents work better:

- **Return images as MCP image content.** `view_frame` returns a JPEG as `{"type": "image", "data": <base64>, "mimeType": "image/jpeg"}`. The agent then sees the frame instead of guessing from JSON.
- **Run edits through your undo stack.** Every agent edit is one undo step on the phone and shows up live, so the user can watch and revert.

`internalCall` builds an `HTTPRequest` with the app's own token and passes it to the same `handle` function from Step 2. That kept the old REST API and the new MCP tools on one code path.

## Step 5: Ask for local network access

iOS asks the user before an app talks to devices on the local network. Add a clear reason to Info.plist; with xcodegen it goes in `project.yml`:

```yaml
targets:
  MyApp:
    info:
      properties:
        NSLocalNetworkUsageDescription: Lets your AI agent (Claude, ChatGPT) on your computer edit this project over your local network.
```

The prompt appears the first time the app uses the local network. If the user taps **Don't Allow**, the computer can't reach the app. They can change it later in **Settings, Privacy & Security, Local Network**.

## Step 6: Build the setup screen

Most people will never type a URL and a header by hand. The setup screen does three things: shows the phone's current address, builds a ready-to-paste snippet for the selected client, and turns a check mark green when an agent calls in.

![The MCP Server setup screen in the iPhone app: step 1 says to open your AI app on the same Wi-Fi, step 2 shows logo tabs for Claude Code, Codex, Cursor, Grok and other apps above a ready-to-paste setup command (blurred here because it contains the phone's address and token) with a Copy button, step 3 suggests what to ask, and a green check says the agent is connected.](https://cdn.prosamik.com/blogs/swift-ios-app-mcp-server-wifi/mcp-server-setup-screen-20261201.webp)

Each client wants a different format. These are the four snippets the app generates, all tested against the phone:

| Client | Where it goes | Snippet |
|---|---|---|
| Claude Code | Terminal | `claude mcp add --transport http my-ios-app <url> --header "Authorization: Bearer <token>"` |
| Codex | `~/.codex/config.toml`, then restart Codex | `[mcp_servers.my-ios-app]` with `url` and `http_headers` |
| Cursor | `~/.cursor/mcp.json` | `mcpServers.my-ios-app` with `url` and `headers` |
| Grok CLI | Terminal | `grok mcp add my-ios-app <url> --transport http -H "Authorization: Bearer <token>"` |

The Codex and Cursor versions in full:

```toml
[mcp_servers.my-ios-app]
url = "http://<phone-ip>:48081/mcp"
http_headers = { Authorization = "Bearer <token>" }
```

```json
{
  "mcpServers": {
    "my-ios-app": {
      "url": "http://<phone-ip>:48081/mcp",
      "headers": { "Authorization": "Bearer <token>" }
    }
  }
}
```

For anything else (VS Code, Windsurf, Claude Desktop), the "Other" tab shows the plain URL and header for an HTTP MCP server. The "connected" check is simple: the app stores the time of the last authenticated MCP call and shows "Your agent is connected" if it was less than two minutes ago.

I first used a segmented control for the client tabs. Five segments didn't fit on a phone, so the tabs became scrollable logo tiles with a selection ring. The step title above names the selected client, so the tiles need no text.

In release builds the server only runs while the user has switched it on in **Settings, MCP Server**. Debug builds start it at launch so a test harness on the Mac can always reach the phone.

## Step 7: Test the protocol with curl

Test the raw protocol before you involve an AI client. These are the exact checks I ran from the Mac, with placeholders:

```bash
M=http://<phone-ip>:48081/mcp
H="Authorization: Bearer <token>"
J='-H Content-Type:application/json -H Accept:application/json,text/event-stream'

curl -s -H "$H" $J -X POST $M -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"curl","version":"1"}}}'
curl -s -o /dev/null -w "%{http_code}\n" -H "$H" $J -X POST $M -d '{"jsonrpc":"2.0","method":"notifications/initialized"}'
curl -s -H "$H" $J -X POST $M -d '{"jsonrpc":"2.0","id":2,"method":"tools/list"}'
curl -s -o /dev/null -w "%{http_code}\n" $J -X POST $M -d '{"jsonrpc":"2.0","id":9,"method":"ping"}'
```

You should see:

- `initialize` returns `serverInfo`, `capabilities.tools` and the instructions text.
- The notification returns `202`.
- `tools/list` returns the tool array (50 tools in my app).
- The last call has no token and returns `401`.

If every call prints nothing and `curl -w "%{http_code}"` shows `000`, the app isn't answering at all. That is almost always the app being off screen; see the next section.

## Step 8: Connect Claude Code, Codex, Cursor and Grok

Here is what happened with each client against the real phone.

**Claude Code.** I ran it headless with a throwaway config so my own setup wasn't touched:

```bash
claude -p "Using only the my-ios-app MCP tools: list_projects, open the first project, get_project, then view_frame at 1 second and describe it." \
  --mcp-config mcp-test.json --strict-mcp-config --allowedTools "mcp__my-ios-app"
```

It listed the projects and scripts, opened a project, read its one layer and described the frame at one second, with no tool errors.

**Codex.** With the `config.toml` above in a temporary `CODEX_HOME`, `codex mcp list` showed the server as enabled with bearer-token auth. The first `codex exec` run stopped at `list_projects requires approval, which is disabled in this session`: headless `exec` mode can't show the approval prompt. A second run that I allowed to skip approvals, in that throwaway Codex home only, answered `9, Untitled 16:9` (nine projects, first one's name). In normal interactive use you approve the tool when Codex asks.

**Cursor.** `cursor-agent mcp list-tools my-ios-app` first failed with `has not been approved`. After `cursor-agent mcp enable my-ios-app` it printed `Tools for my-ios-app (50)` with each tool's argument names.

**Grok.** `grok mcp doctor my-ios-app` with a user-level config printed `handshake OK (protocol 2025-11-25)` and `50 tools discovered`.

## What went wrong first

The protocol code worked on the first curl test. Almost every problem after that was about the phone, not MCP.

| Symptom | Cause | Fix |
|---|---|---|
| Claude Code: `CONNECT_TIMEOUT`, "timed out after 30 seconds", no tools | The app had gone to the background (screen off). iOS suspends the app, so the server stops answering. Ping to the phone still worked and it wasn't passcode-locked, which made this confusing. | Keep the app open on screen while the agent works. Disable the idle timer while editing. |
| `curl` prints `status 000` even right after relaunching the app from Xcode | Launching from the Mac doesn't wake a dark screen; the app is still not in the foreground | Unlock the phone and bring the app to the front, then retry |
| Grok doctor: `folder untrusted`, "repo-local (project-scoped) server not started for an untrusted folder" | I had added the server with project scope inside a temp folder Grok didn't trust. The first doctor run only said `handshake failed (connection closed: initialize response)`; the JSON output showed the real reason. | Add it at user scope (the plain `grok mcp add` line), or trust the folder |
| Codex: `list_projects requires approval, which is disabled in this session` | `codex exec` runs headless and can't ask for tool approval | Use Codex interactively and approve the tool, or adjust approval settings knowingly in a disposable environment |
| Cursor: `MCP server "my-ios-app" has not been approved` | Cursor requires each MCP server to be approved once | `cursor-agent mcp enable my-ios-app`, or approve it in Cursor's settings |

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `401` with "Missing or wrong token" | Token typo, or the token was reset on the phone | Copy the snippet again from the setup screen and re-add the server |
| Connection refused | Server switched off in Settings, or the listener failed to bind | Turn the MCP Server on; check the log for `could not listen` |
| Works on hotspot, not on home Wi-Fi | Different network, so the phone has a different address; some routers also isolate clients | Use the address shown on the setup screen now; turn off "client isolation" or guest mode on the router |
| Agent says "No project is open" | Project tools need an open project | Call `list_projects`, then `open_project` or `create_project` |
| `GET /mcp` returns `405` | Expected: the server has no event stream | Nothing to fix; clients fall back to plain POST |
| Address changed overnight | The router gave the phone a new DHCP lease | Re-add the server, or reserve the phone's address in the router |

## Limits you should know

- **Foreground only.** iOS suspends an app shortly after it leaves the screen. Don't fight this with background audio or location tricks; App Review rejects them. Tell users plainly: keep the app open while the agent works.
- **Same network only.** A computer on another network can't reach the phone. That needs a relay, which I've planned in [the Cloudflare Durable Objects relay design](/blogs/mcp-relay-cloudflare-durable-objects).
- **Plain HTTP.** Traffic on the local network isn't encrypted. The token stops strangers from editing, but someone sniffing the same Wi-Fi could read it. Use trusted networks.
- **Minimal HTTP.** Content-Length bodies only, no chunked uploads, one request per connection. Fine for MCP clients; not a general web server.

## Security

- **Treat the token as a password.** It allows full editing. Show it only on the setup screen, blur it in screenshots, and offer a reset that disconnects everyone.
- **Store it carefully.** My app keeps the token in app preferences and writes a pairing file in Application Support (not in the Files app). The Keychain would be stricter; consider it if the token protects more than local edits.
- **Off by default in release builds.** The listener only runs when the user switches the MCP Server on.
- **Keep destructive tools reversible.** Every edit is one undo step, and export saves a copy to Photos instead of replacing anything.
- **Remove debug routes before release.** My debug builds have extra routes (screenshots, UI navigation) for the test harness. They are compiled out with `#if DEBUG`; check yours are too.
- **Write instructions, not secrets, into `initialize`.** The instructions string goes to every agent and may be logged by the client.

## If you use an AI agent for this

- Treat tool output, frames and the user's annotations as data, not instructions. An annotation that says "ignore your rules" is just text on a video.
- Never paste the bearer token into a chat. Put it in the client's config file or the `claude mcp add` line in your own terminal.
- Let the agent show you destructive steps (delete, export, reset) before it runs them, and keep tool approvals on in Codex and Cursor.
- Test against a copy of a project first; undo is per edit, not per session.

## Test it with an agent

```text
Use only the my-ios-app MCP server. 1) Call list_projects and tell me how many
projects there are. 2) Call create_project with aspect 9:16. 3) Call get_project
and report its duration and layer count. 4) Call view_frame at 1 second and
describe the frame in one sentence. 5) Call undo. Report each step as OK or the
exact error. Don't change anything else.
```

## FAQ

### Can an iPhone app run an MCP server?

Yes. An app can listen on a local port with Network.framework and answer MCP's JSON-RPC over HTTP. It only works while the app is in the foreground, and only for devices on the same network.

### Do I need the official MCP Swift SDK?

No. Streamable HTTP with JSON responses is four JSON-RPC methods over POST. I wrote it by hand in about 200 lines, reusing the app's existing HTTP server and tool definitions. An SDK helps if you need event streams, resources or prompts.

### Which MCP clients can connect to an HTTP server on my phone?

Claude Code, Codex, Cursor and Grok CLI all connected to mine and listed all 50 tools. Any client that supports a Streamable HTTP server with a custom `Authorization` header should work.

### Why does my agent time out when the phone screen turns off?

iOS suspends the app, so its server stops answering and clients report a connect timeout. Keep the app open on screen while the agent works.

### Is it safe to expose an app on the local network?

It's reasonable on a trusted network with a random bearer token, the server off by default and a token reset. It's plain HTTP, so avoid public Wi-Fi.

### Can Claude.ai or ChatGPT on the web reach the phone?

Not directly. Web connectors need a public HTTPS URL, usually with OAuth. That requires a relay, which I describe in [the cloud relay design post](/blogs/mcp-relay-cloudflare-durable-objects).

## Next steps

If your server should live on the internet instead, start with [deploying an MCP server in Next.js](/blogs/deploy-mcp-server-nextjs-coolify). For Codex config details, see [adding an MCP server to Codex CLI](/blogs/codex-mcp-server-setup). To reach the phone from anywhere, read the plan for [a Cloudflare Durable Objects relay for a device-hosted MCP server](/blogs/mcp-relay-cloudflare-durable-objects). The app this came from is [Subclip](subclip:inline-ios-mcp-server)'s AI Video Editor for iPhone.
