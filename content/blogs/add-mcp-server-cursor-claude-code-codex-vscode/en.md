---
title: How to Add a One-Click Connect Button for Claude Code, Codex, Cursor and VS Code
seoTitle: How to Add an MCP Server to Cursor, Codex, VS Code in One Click
description: Where Claude Code, Codex, Cursor, VS Code and Claude Desktop keep MCP servers, and how to build a Connect button that merges, removes and tests safely.
category: MCP servers
publishedAt: 2026-12-12T10:50:00+05:30
updatedAt: 2026-12-12T10:50:00+05:30
order: 161
readTime: 16 min
primaryKeyword: add mcp server to cursor
keywords: [add mcp server to cursor, cursor mcp.json, vscode mcp.json servers, codex config.toml mcp_servers, claude mcp add scope user, claude desktop mcp-remote header, one click mcp install, mcp server config location mac, connect mcp server button, merge mcp config]
related: [claude-mcp-add-claude-code-scopes, codex-mcp-server-setup, what-is-mobile-mcp-server, oauth-gateway-self-hosted-mcp-claude-connectors]
subclipBlurb: Subclip is an AI video editor with a macOS app and MCP server, so a one-click Connect flow like this one is how its own tools reach Claude Code and Cursor.
rankizzBlurb: Rankizz tracks whether your MCP setup guides rank on Google and get cited by AI search, with a web app, REST API and MCP server.
---

To add an MCP server to Cursor, put an entry under `"mcpServers"` in `~/.cursor/mcp.json` (all projects) or `.cursor/mcp.json` (one project). A remote server needs a `"url"` and, if it uses a token, `"headers"`. Claude Code, Codex, VS Code and Claude Desktop each keep the same idea in a different file and format, which is why a "Connect" button in your app is worth building: one click, and the user's AI tool can use your server.

This guide covers each tool's config file and format (checked against their docs), then shows how a Connect button can write them without breaking anything: merge instead of overwrite, back up, refuse files it can't parse, remove cleanly, and test with a real MCP handshake. The code is from [Mirror Howl](https://github.com/proSamik/mirror-howl), my own open-source Mac app (AGPL-3.0), whose Settings, Agent pane does this for its built-in MCP server. The files are `MirrorHowlKit/Sources/MirrorHowlKit/AgentClients.swift`, `ConfigJSON.swift` and `Apps/MirrorHowlMac/AgentClientsView.swift`. The [Mirror Howl project page](/projects/mirror-howl) has screenshots, features and every download in one place.

```app-card
mirror-howl
```

![Mirror Howl's device list on a Mac: a paired iPhone sharing its screen, an iPad that is connected, and two realme narzo N53 Android phones, one not connected and one sharing its screen and showing, each with a Webcam switch, Start or Stop Sharing and Open, with Pair New Device and the settings gear at the top.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-device-list.webp)

![Diagram: one-click Connect. Settings, Agent with Connect, Test, Remove and New Token goes to five tools. Claude Code: runs claude mcp add --transport http --scope user. Codex: ~/.codex/config.toml with a [mcp_servers.mirror-howl] table holding url and http_headers. Cursor: ~/.cursor/mcp.json with mcpServers, url and headers. VS Code: User/mcp.json with servers, type http, url and headers. Claude Desktop: claude_desktop_config.json with an npx mcp-remote bridge over stdio. Every write is safe: other servers and keys are kept, a .mirror-howl-backup is saved, the file is replaced atomically with mode 600, and JSON with comments is never written. Test runs initialize and tools/list with the saved URL and token.](https://cdn.prosamik.com/blogs/add-mcp-server-cursor-claude-code-codex-vscode/one-click-connect-flow-20261212.webp)

## Quick answer

Add a remote (HTTP) MCP server with a bearer token to each tool like this. Replace `my-server`, the URL and `<token>`.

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

**VS Code**, the user `mcp.json` (Command Palette, **MCP: Open User Configuration**):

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

**Claude Code**, through its CLI (user scope = all projects):

```bash
claude mcp add --transport http --scope user my-server http://127.0.0.1:48300/mcp --header "Authorization: Bearer <token>"
```

**Claude Desktop**, `~/Library/Application Support/Claude/claude_desktop_config.json`, through the `mcp-remote` bridge:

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

Then restart or reload the tool (details per tool below).

## What I tested on

| Item | Value |
|---|---|
| Mac | MacBook Air (Mac14,2), macOS 27.2.1 |
| App | Mirror Howl 0.4.0, MCP server on `http://127.0.0.1:48300/mcp` |
| Claude Code | 2.1.346 (connected through the Connect button) |
| Other tools | Codex, Claude Desktop, Cursor and VS Code rows shown as Not connected on this Mac; their formats are from the code, its unit tests and each tool's docs |
| Placeholders | `<token>`, `my-server`, `MY_SERVER_AUTH` |

I didn't click Connect for Cursor, VS Code, Codex or Claude Desktop on this Mac, because that would change the user's own config files. Their behaviour below comes from the source and its unit tests in `AgentClientsTests.swift`, which run against a temporary home folder.

## Where each tool keeps MCP servers

| Tool | File (macOS) | Top-level key | Remote server entry | Reload |
|---|---|---|---|---|
| Cursor | `~/.cursor/mcp.json` (global), `.cursor/mcp.json` (project) | `mcpServers` | `url`, optional `headers` | Settings, MCP; turn it on there if off |
| VS Code | user `mcp.json` (MCP: Open User Configuration), `.vscode/mcp.json` (workspace) | `servers` | `type: "http"`, `url`, optional `headers` | MCP: List Servers, start it |
| Codex | `~/.codex/config.toml` (or `$CODEX_HOME/config.toml`) | `[mcp_servers.<name>]` tables | `url`, plus `http_headers` or `bearer_token_env_var` | New session; `/mcp` lists it |
| Claude Code | `~/.claude.json` (local and user scope), `.mcp.json` (project scope) | managed by `claude mcp` | `--transport http <name> <url> --header` | New session; `/mcp` lists it |
| Claude Desktop | `~/Library/Application Support/Claude/claude_desktop_config.json` | `mcpServers` | a command (stdio); remote servers through a bridge such as `mcp-remote` | Quit and reopen |

Notes from each tool's docs, so your button matches them:

- **Cursor**: the docs say to create `~/.cursor/mcp.json` in your home folder for tools everywhere, or `.cursor/mcp.json` in a project. Remote servers use `url` with an optional `headers` object.
- **VS Code**: the editor-managed format uses `"servers"`, with `"type": "http"`, `"url"` and optional `"headers"`. **MCP: Open User Configuration** opens the profile's `mcp.json`; on a Mac with the default profile that's `~/Library/Application Support/Code/User/mcp.json`, which is where Mirror Howl writes. VS Code's MCP docs are changing quickly: the current reference also describes newer Copilot config files (`~/.copilot/mcp-config.json` and `.mcp.json`, which use `mcpServers`) and says the local harness that reads `.vscode/mcp.json` is deprecated for new Copilot setups. Check the current reference before you ship.
- **Codex**: each server is a `[mcp_servers.<server-name>]` table. Streamable HTTP servers need `url`; `bearer_token_env_var` names an environment variable for the `Authorization` bearer token, and `http_headers` holds static header values. `CODEX_HOME` moves the whole folder. `codex mcp add <name> --url <url>` adds one from the command line.
- **Claude Code**: `claude mcp add --transport http <name> <url> --header "Authorization: Bearer ..."`. Local scope (the default) and user scope are stored in `~/.claude.json`; project scope goes to `.mcp.json` in the project. I covered scopes in [claude mcp add and its scopes](/blogs/claude-mcp-add-claude-code-scopes).
- **Claude Desktop**: the config file is `~/Library/Application Support/Claude/claude_desktop_config.json` (Settings, Developer, Edit Config), with `mcpServers` entries that start local commands. For a remote server, the `mcp-remote` package bridges stdio to HTTP. Its README puts the header in an environment variable with no spaces around the colon (`"Authorization:${AUTH_HEADER}"`), because some clients don't escape spaces inside `args` when they start `npx`.

For Codex in more depth, see [Codex MCP server setup](/blogs/codex-mcp-server-setup).

## What the Connect button looks like

Mirror Howl's Settings, Agent pane lists the five tools, each with its state and one button: **Connect** when it's not connected, **Test** and **Remove** when it is, **Update** when the saved token is old.

![Mirror Howl's Settings, Agent pane: MCP server Running on http://127.0.0.1:48300/mcp; Connect AI tools with Claude Code Connected and Test and Remove buttons, and Codex, Claude Desktop, Cursor and VS Code Not connected with Connect buttons; a note that Connect writes this server and its token into the tool's own settings, keeps everything else there, and saves a backup next to the file (.mirror-howl-backup), and New Token updates every connected tool.](https://cdn.prosamik.com/blogs/add-mcp-server-cursor-claude-code-codex-vscode/agent-settings-connect-20261212.webp)

The row states come from one status check per tool:

| State | Meaning | Button |
|---|---|---|
| Connected | An entry for this server exists and has the current token | Test, Remove |
| Connected, needs the new token | An entry exists with an old token | Update, Remove |
| Not connected | The tool is installed, no entry | Connect |
| Not installed | No app, CLI or config folder found | Connect (disabled for Claude Code without its CLI) |
| Config not readable | The file has comments or isn't valid JSON | none, plus the error |

"Installed" is detected per tool: the `claude` CLI for Claude Code; `codex`, `Codex.app` or `~/.codex` for Codex; `Claude.app` or its Application Support folder for Claude Desktop; `Cursor.app` or `~/.cursor` for Cursor; `Visual Studio Code.app` or `~/Library/Application Support/Code` for VS Code.

## Rule 1: find "our" entry by name or by address

People add servers by hand under their own names. If your button only looks for `my-server`, it will add a second entry next to the user's `phone` entry that points at the same URL. Mirror Howl treats an entry as its own when the name is one of its known names or the entry's text points at its local address, in any loopback spelling:

```swift
public static let knownNames = ["mirror-howl", "mirror_howl", "mirrorhowl"]

func pointsHere(_ text: String) -> Bool {
    guard let port = URL(string: url)?.port else { return false }
    return ["127.0.0.1:\(port)/mcp", "localhost:\(port)/mcp", "[::1]:\(port)/mcp"].contains { text.contains($0) }
}

func ours(name: String, text: String) -> Bool { Self.knownNames.contains(name) || pointsHere(text) }
```

On Connect, the first matching entry keeps its name and gets the new URL and token; any duplicates are removed. The unit test `anEntryUnderAnotherNameIsUpdatedNotDuplicated` starts with two entries, `phone` (localhost, old token) and `mirror_howl`, and ends with one entry, `phone`, with the current token.

The same check powers "Connected, needs the new token": an entry is current only if its text contains the current token.

## Rule 2: merge, keep order, keep numbers as written

A config file is the user's. Your button should change exactly one entry and leave every other byte alone where it can. Mirror Howl's `ConfigJSON` is a small JSON type for this:

- Objects keep their key order (an array of pairs, not a dictionary).
- Numbers keep their exact text, so `1.50` stays `1.50` and `1e3` stays `1e3`.
- It's strict JSON: a file with comments (JSONC) is not read, and so never rewritten.
- Output is pretty-printed with two spaces and a final newline, like these tools write it.

The unit test `cursorKeepsOtherServersAndSettingsInOrder` starts from this `~/.cursor/mcp.json`:

```json
{
  "theme": "dark",
  "mcpServers": {
    "other": { "command": "node", "args": ["x.js"], "timeout": 1.50 }
  },
  "zeta": 1e3
}
```

After Connect, the top-level keys are still `theme`, `mcpServers`, `zeta` in that order, the servers are `other` then `mirror-howl`, `"timeout": 1.50` and `"zeta": 1e3` are unchanged, and the file still parses with Apple's own `JSONSerialization`. After Remove, `mcpServers` holds only `other` again.

For Codex the same idea applies to TOML. Mirror Howl doesn't parse the whole file; it finds the `[mcp_servers.NAME]` tables (and their sub-tables such as `[mcp_servers.NAME.env]`) as line ranges and only touches those. The test `codexTomlKeepsEverythingElse` uses this file:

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

Connect appends this block and leaves everything above it untouched (the test checks that the new file starts with the original text):

```toml
[mcp_servers.mirror-howl]
url = "http://127.0.0.1:48300/mcp"
http_headers = { Authorization = "Bearer <token>" }
```

A new token replaces the block instead of adding a second one, and Remove gives back the original file plus a final newline.

## Rule 3: back up, write atomically, keep permissions

Every write goes through one function:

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

What each line protects against:

- **Symlinked configs** (dotfiles repos) are written where the link points, so the link survives.
- **A backup next to the file** (`mcp.json.mirror-howl-backup`) lets the user undo by hand.
- **Atomic replace** means a crash never leaves half a file.
- **Permissions:** an existing file keeps its mode; a new file is `0600`, readable by its owner only, because it contains a token. The test `vsCodeUsesServersWithTypeHTTP` checks the new file's mode is `0o600`.

## Rule 4: refuse what you can't read

VS Code users often keep comments in `mcp.json`, and Cursor's settings can be edited by hand. If your parser drops comments, you've just deleted the user's notes. Mirror Howl refuses instead:

```text
~/Library/Application Support/Code/User/mcp.json has comments or is not valid JSON, so Mirror Howl left it unchanged. Add the entry by hand (below).
```

The row shows "Config not readable" and the Set up by hand section has the exact JSON to paste. The test `aFileWithCommentsIsNeverWritten` checks the file is byte-for-byte the same afterwards and that no backup was created.

## Rule 5: let the tool's own CLI own its file

Claude Code keeps a lot more than MCP servers in `~/.claude.json`, and it rewrites that file while running. So Mirror Howl never writes it directly. Connect removes any entries of its own at user scope with `claude mcp remove <name> --scope user`, then runs:

```bash
claude mcp add --transport http --scope user mirror-howl http://127.0.0.1:48300/mcp --header "Authorization: Bearer <token>"
```

Remove runs `claude mcp remove mirror-howl --scope user`. Status still reads `~/.claude.json` to show the state. The CLI is found through the login shell's `PATH` (apps opened from the Finder don't get it), plus the usual install folders like `~/.local/bin`, `~/.claude/local`, `/opt/homebrew/bin` and `/usr/local/bin`. If there's no `claude`, the row says Not installed and Connect is disabled. On my Mac, after Connect:

```bash
claude mcp list
```

```text
mirror-howl: http://127.0.0.1:48300/mcp (HTTP) - ✔ Connected
```

## Rule 6: Claude Desktop needs a bridge

Claude Desktop starts local servers as commands, so an HTTP server needs a stdio bridge. Mirror Howl writes an `mcp-remote` entry with the full path to `npx` it found, the header in an environment variable, and no space after the colon, as `mcp-remote` documents:

```json
"mirror-howl": {
  "command": "/opt/homebrew/bin/npx",
  "args": ["-y", "mcp-remote", "http://127.0.0.1:48300/mcp", "--header", "Authorization:${MIRROR_HOWL_AUTH}"],
  "env": { "MIRROR_HOWL_AUTH": "Bearer <token>" }
}
```

If `npx` isn't found, the row warns "Claude Desktop starts the connection with Node.js (npx), which was not found. Install Node.js first." After Connect, the user has to quit and reopen Claude Desktop.

## Rule 7: Test with a real handshake, using what was saved

A green "Connected" only proves a file was written. **Test** reads the URL and `Authorization` header back from the tool's own config (the TOML table for Codex, the `mcp-remote` args and env for Claude Desktop, `url` and `headers` for the rest) and does what the tool will do:

1. `initialize` with protocol version `2025-06-18` and client name `mirror-howl-connection-test`.
2. `tools/list`, counting the tools.

The messages it can show are specific:

- "Works: Claude Code can use 29 Mirror Howl tools."
- "The saved token is old. Click Update to save the current one." (HTTP 401 or 403)
- "Mirror Howl did not answer at http://127.0.0.1:48300/mcp. If the port changed, click Update."
- "Node.js is missing, so Claude Desktop cannot start the connection. Install Node.js, then test again."
- "Not connected yet. Click Connect first."

This is what Test showed on my Mac. The server's own status line also noticed the test client, "mirror-howl-connection-test connected, last tool: launch_app":

![Mirror Howl's Settings, Agent pane after clicking Test for Claude Code: the server line says mirror-howl-connection-test connected, last tool launch_app, and under Claude Code, Connected, the message Works: Claude Code can use 29 Mirror Howl tools.](https://cdn.prosamik.com/blogs/add-mcp-server-cursor-claude-code-codex-vscode/agent-settings-test-works-20261212.webp)

You can do the same check by hand with `curl`. Without a token, the server answers 401 with a message telling the user where to find it:

```text
HTTP/1.1 401 Unauthorized
Content-Type: application/json

{"error":"Missing or wrong token. Copy it from Mirror Howl on the Mac (Agent panel)."}
```

## Rule 8: rotate tokens everywhere

When the user clicks **New Token** (or the port changes), every tool that was connected with the old values is connected again with the new ones, and its row says "Updated with the new token." Without this, rotating a leaked token silently breaks every agent. The test `codexTomlKeepsEverythingElse` checks that a rotated token replaces the Codex block rather than adding a second one.

## Rule 9: always offer "Set up by hand"

Not every user runs one of the five tools, and some keep their configs in a repo. Under the buttons, Set up by hand has a picker (the five tools plus "Other (stdio)") and the exact text to paste. The token is hidden on screen as `<token>` until **Show Token** is clicked, and **Copy** always copies the real value. For stdio-only clients it offers the zero-dependency Node proxy from the repository:

```bash
claude mcp add mirror-howl -e MIRROR_HOWL_TOKEN=<token> -- node /path/to/mirror-howl/mcp/mirror-howl-mcp.mjs
```

The README lists all of this under [Connect an agent](https://github.com/proSamik/mirror-howl#8-connect-an-agent).

## Build your own: a checklist

1. One function per tool that returns the config path, honouring overrides like `CODEX_HOME`.
2. A status check: installed, connected (by name or by address), current (token matches), readable.
3. Connect: read, parse strictly, update the first matching entry or add one, remove duplicates, write with backup, atomic replace and safe permissions.
4. Use the tool's CLI where it owns the file (Claude Code).
5. Remove: take out every entry of yours, nothing else.
6. Test: read back what was saved, `initialize`, `tools/list`.
7. Re-connect everything on token or port change.
8. Unit tests against a temporary home folder for every format, including a file with comments, a symlink and a duplicate entry.
9. A manual setup text for everything else.

## Troubleshooting

| Error or symptom | Cause | Fix |
|---|---|---|
| `... has comments or is not valid JSON, so Mirror Howl left it unchanged. Add the entry by hand (below).` | JSONC or a syntax error in the config | Paste the entry from Set up by hand, or remove the comments |
| `Claude Code is not installed on this Mac. Install it, then click Connect again.` | No `claude` on the login `PATH` or the usual folders | Install Claude Code, then Refresh |
| `Claude Code could not add the server: ...` | The CLI returned an error | Run the same `claude mcp add` in Terminal to see the full message |
| `The saved token is old. Click Update to save the current one.` | The token was replaced | Click Update |
| `Node.js is missing, so Claude Desktop cannot start the connection.` | No `npx` | Install Node.js |
| Row says Connected but the tool doesn't list the server | The tool hasn't reloaded | New Claude Code or Codex session; reopen Claude Desktop; in Cursor, Settings, MCP; in VS Code, MCP: List Servers |
| `{"error":"Missing or wrong token. ..."}` from `curl` | No or wrong `Authorization` header | Copy the token from Settings, Agent |

## Security

- **The config holds a token.** New files are `0600`. Don't commit `mcp.json`, `.mcp.json` or `config.toml` with a token in it; for project files, prefer environment variables (`bearer_token_env_var` in Codex, `${input:...}` or env references where the tool supports them).
- **Loopback only.** Mirror Howl's server listens on `127.0.0.1`. A Connect button for a server on the network should use HTTPS and a scoped token.
- **Back up and tell the user.** The note under the list says exactly what Connect writes and where the backup is.
- **Rotate on leaks.** New Token updates every connected tool in one click.

## If you use an AI agent for this

Agents are good at editing these files, and also good at clobbering them. Ask for the safe version:

- "Show me the diff before writing `~/.cursor/mcp.json`; keep every other server and key."
- "If the file has comments, stop and give me the entry to paste."
- "Put the token in an environment variable, not in a project file."
- Never paste the token itself into the chat; let the app or CLI write it.

```text
Add my MCP server to Cursor and Codex without changing anything else:
- URL http://127.0.0.1:48300/mcp, token in the environment variable MY_SERVER_TOKEN.
- Cursor: ~/.cursor/mcp.json, key mcpServers, name my-server, url plus headers.
- Codex: ~/.codex/config.toml, table [mcp_servers.my-server] with url and bearer_token_env_var = "MY_SERVER_TOKEN".
Back up each file first, show me the diff, and write only after I say yes.
```

## FAQ

### How do I add an MCP server to Cursor?

Add an entry under `"mcpServers"` in `~/.cursor/mcp.json` for all projects, or `.cursor/mcp.json` in one project. A remote server needs `"url"` and, for a token, `"headers": {"Authorization": "Bearer <token>"}`. Then check it in Cursor's MCP settings.

### Where is VS Code's mcp.json on a Mac?

Open it with the Command Palette, MCP: Open User Configuration. With the default profile it's in `~/Library/Application Support/Code/User/mcp.json`. Workspace servers go in `.vscode/mcp.json`. VS Code uses the key `servers` and `"type": "http"` for remote servers.

### How do I add an HTTP MCP server to Codex?

Add a `[mcp_servers.<name>]` table to `~/.codex/config.toml` with `url`, and either `bearer_token_env_var` or `http_headers` for the token. Or run `codex mcp add <name> --url <url>`.

### Why not just write ~/.claude.json directly?

Claude Code owns that file and keeps much more than MCP servers in it. Use `claude mcp add --scope user` and `claude mcp remove`, and read the file only to show status.

### Does Claude Desktop support remote MCP servers in its config file?

The config file starts local commands. To reach an HTTP server from it, use a bridge such as `mcp-remote` started with `npx`, with the header passed through an environment variable.

### How do I avoid breaking a user's config?

Parse strictly and refuse files with comments, change only your own entry, keep key order and number text, back up the old file, replace atomically and keep permissions. Then test with a real `initialize` and `tools/list`.

## Next steps

See the whole Mirror Howl MCP server in [What is a mobile MCP server?](/blogs/what-is-mobile-mcp-server), and get the app from the [latest release](https://github.com/proSamik/mirror-howl/releases/latest) or the [project page](/projects/mirror-howl). For tool-specific depth, read [claude mcp add and its scopes](/blogs/claude-mcp-add-claude-code-scopes) and [Codex MCP server setup](/blogs/codex-mcp-server-setup).

If you make a short demo of your Connect button, [Subclip](subclip:inline-demo-recording) is an AI video editor with a macOS app for turning the screen recording into a clip. And if you document your MCP server's setup, [Rankizz](rankizz:inline-guide-tracking) can track whether the guide ranks for terms like "add mcp server to cursor" and gets cited by AI search.
