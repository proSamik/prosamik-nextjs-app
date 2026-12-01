---
title: How to Add an MCP Server to Claude Code with claude mcp add (Scopes, Env Vars and Headers)
seoTitle: How to Add an MCP Server to Claude Code (claude mcp add)
description: Add stdio and HTTP MCP servers to Claude Code with claude mcp add: local, project and user scopes, -e env vars, --header tokens, /mcp and the <token> trap.
category: MCP servers
publishedAt: 2026-12-01T02:10:33+05:30
updatedAt: 2026-12-01T02:10:33+05:30
order: 109
readTime: 14 min
primaryKeyword: claude mcp add
keywords: [claude mcp add, add mcp server to claude code, claude code mcp scope, claude mcp add user scope, claude mcp add env, claude mcp add header, mcp.json claude code, claude code mcp not showing, claude mcp list, mcp server cursor codex grok]
related: [codex-mcp-server-setup, swift-ios-app-mcp-server-wifi, deploy-mcp-server-nextjs-coolify, figma-mcp-server-linux-vps-headless]
subclipBlurb: Subclip's AI Video Editor for iPhone has an MCP server built in, so one claude mcp add line lets Claude Code edit a video project on your phone while you watch.
rankizzBlurb: Rankizz tracks whether your MCP and Claude Code how-to guides rank in Google and get cited by AI search, with a web app, REST API and MCP server.
---

`claude mcp add` registers an MCP server with Claude Code in one line. After this guide you'll know which of its three scopes to pick, how to pass environment variables to a local server and a bearer token to a remote one, how to check the server actually loaded, and why a copied setup line with `<token>` in it fails before Claude Code even runs.

This comes from adding the same server to Claude Code several times while building an iPhone video editor: first as a Node stdio bridge with two environment variables, later as an HTTP server inside the app itself. I made both of the classic mistakes on the way, and they're in the "What went wrong first" section. The commands were checked against Claude Code 2.1 on macOS with `claude mcp add --help`.

![Diagram: claude mcp add writes the server to one of three scopes. Local, the default with no -s flag, goes into ~/.claude.json under the current folder's path and only loads when Claude Code starts in that folder. Project, with -s project, goes into .mcp.json in the repo root and is shared through git, each person approving it once. User, with -s user, goes into ~/.claude.json at the top level and loads in every folder. Then you start a new Claude Code session and check with /mcp.](https://cdn.prosamik.com/blogs/claude-mcp-add-claude-code-scopes/claude-mcp-scopes-20261201.webp)

## Quick answer

1. For a local program (stdio): `claude mcp add -s user my-server -e API_KEY=<value> -- node /path/to/server.js`
2. For a remote server (HTTP): `claude mcp add -s user --transport http my-server https://mcp.example.com/mcp --header "Authorization: Bearer <value>"`
3. Replace every `<...>` placeholder before you press Enter. In zsh and bash, `<` means "read from a file".
4. Start a new Claude Code session, then run `/mcp` to see the server connected and its tools.
5. Use `-s user` for your own tools everywhere, `-s project` for a team server in `.mcp.json`, and the default local scope only for a server that belongs to one folder.

## What I ran this on

| Item | Value |
|---|---|
| Claude Code | 2.1 (CLI), macOS, zsh |
| Server 1 | A Node stdio MCP bridge with no dependencies, configured by two environment variables (address and token) |
| Server 2 | An MCP server inside an iPhone app, Streamable HTTP at `http://<phone-ip>:48081/mcp` with a bearer token |
| Other clients tested with server 2 | Codex CLI, Cursor CLI (`cursor-agent`), Grok CLI |
| Placeholders here | `my-server`, `<token>`, `<phone-ip>`, `mcp.example.com`, `/path/to/server.js` |

## The command, piece by piece

The shape from `claude mcp add --help` is:

```text
claude mcp add [options] <name> <commandOrUrl> [args...]
```

| Part | What it does |
|---|---|
| `<name>` | The name Claude Code shows in `/mcp` and uses to prefix tools (`mcp__my-server__list_projects`) |
| `<commandOrUrl>` | The program to start (stdio) or the server URL (HTTP or SSE) |
| `[args...]` | Arguments for the program. Put `--` before them so Claude Code doesn't read them as its own flags |
| `-t, --transport` | `stdio` (the default), `http` or `sse` |
| `-s, --scope` | `local` (the default), `project` or `user` |
| `-e, --env KEY=value` | An environment variable for a stdio server. Repeat for more |
| `-H, --header "Name: value"` | A header for an HTTP or SSE server. Repeat for more |
| `--client-id`, `--client-secret`, `--callback-port` | For OAuth servers that need a pre-registered client |

Two habits avoid most mix-ups. Put the name first, right after `add`, and put `--` before the server's own command. `-e` and `-H` accept a list of values, so a name written after them can be read as one more value. Writing `claude mcp add my-server -e A=1 -e B=2 -- node server.js` keeps every part where Claude Code expects it.

## Step 1: Add a local (stdio) server with environment variables

A stdio server is a program Claude Code starts and talks to over stdin and stdout. Configuration goes in environment variables, one `-e` each:

```bash
claude mcp add -s user my-server \
  -e MY_SERVER_URL=http://<phone-ip>:48081 \
  -e MY_SERVER_TOKEN=<token> \
  -- node /path/to/server.js
```

You should see a line like `Added stdio MCP server my-server with command: node /path/to/server.js to user config`. The last words tell you the scope. If it says `local config` and names a project folder, you're in the default local scope (see Step 3).

Use an absolute path to the script. Claude Code starts the server from whatever folder the session runs in, so `./server.js` only works in one place.

## Step 2: Add a remote (HTTP) server with a header

A remote server already runs somewhere, so you give Claude Code its URL instead of a command. Most servers that use API keys expect an `Authorization` header:

```bash
claude mcp add -s user --transport http my-server http://<phone-ip>:48081/mcp \
  --header "Authorization: Bearer <token>"
```

This is the line my iPhone app shows on its setup screen, with the real address and token filled in. It replaced the stdio bridge from Step 1: no Node, no file on disk, one line.

Quote the whole header, since it contains a space. For OAuth servers, leave the header off. Claude Code shows the server as needing authentication, and you sign in from `/mcp` (or run `claude mcp login my-server`).

If you'd rather paste JSON, `claude mcp add-json` takes the same shape a config file uses:

```bash
claude mcp add-json -s user my-server '{"type":"http","url":"https://mcp.example.com/mcp","headers":{"Authorization":"Bearer <token>"}}'
```

## Step 3: Pick the right scope

The scope decides which config file holds the server and therefore where it loads. This is the part that surprised me.

| Scope | Flag | Stored in | Loads when | Use it for |
|---|---|---|---|---|
| Local | none (default), or `-s local` | `~/.claude.json`, under the current folder's path | Claude Code starts in that exact folder | A server that only makes sense in one project, with your private token |
| Project | `-s project` | `.mcp.json` in the repo root | Anyone opens the repo and approves it once | A team server that everyone on the repo should have |
| User | `-s user` | `~/.claude.json`, top level | Every Claude Code session on your machine | Your own tools: phone bridges, Figma, databases you use everywhere |

My advice, from experience rather than a rule: use `-s user` for personal tools and `-s project` for team ones. Use the default local scope only on purpose. A server added without `-s` "disappears" as soon as you start Claude Code in another folder.

**Project scope and secrets.** `.mcp.json` goes into git, so never put a token in it. Claude Code expands environment variables in `.mcp.json`, so the file can say `"Authorization": "Bearer ${MY_SERVER_TOKEN}"` and each person sets `MY_SERVER_TOKEN` in their own shell. Claude Code also asks each person to approve a project server before it connects; until then `claude mcp list` shows it as pending approval.

## Step 4: Start a new session and check it loaded

MCP servers are loaded when a Claude Code session starts. A server added from inside a running session, or from another terminal, isn't picked up by that session. Start a new one (or `/exit` and run `claude` again), then type:

```text
/mcp
```

You should see the server with a connected status and its tool count. From a plain terminal, two commands give the same answer:

```bash
claude mcp list            # every server, health-checked
claude mcp get my-server   # scope, status, type, command or URL
```

This is real output from `claude mcp get` for the Figma MCP server I use (path shortened):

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

"Connected" here only means the MCP server process started. That server talks to a Figma plugin over a relay, and the plugin had frozen, so every tool call still timed out. When a server shows connected but its tools fail, look at what the server itself depends on.

## Step 5: Change or remove a server

There's no edit command. Remove the server and add it again with the new values:

```bash
claude mcp remove my-server -s local   # leave out -s to remove it from whichever scope has it
claude mcp add -s user my-server ...
```

If the same name exists in two scopes, the narrower one wins: local over project over user. That's how you can override a team server with your own token in one folder. It's also how a stale local copy can hide the user-scope server you just fixed, so check `claude mcp get my-server` after any change.

## What went wrong first

These are the two failures from the first time I added my phone's MCP server, in the order they happened.

| Symptom | Cause | Fix |
|---|---|---|
| `(eval):1: no such file or directory: token`, and nothing is added | I pasted the setup line with the literal placeholder `-e MY_SERVER_TOKEN=<token>`. The shell read `<token>` as "send the file named `token` to stdin" before Claude Code ran. | Replace the placeholder with the real value. If a value really contains `<` or `>`, put it in single quotes. |
| `Added stdio MCP server ... to local config`, then the tools are missing in other folders | No `-s` flag, so the server went into local scope for the folder I happened to be in | `claude mcp remove my-server`, then add it again with `-s user` |
| Tools still missing right after adding | The running session was started before the server was added | Start a new Claude Code session, then check `/mcp` |

The first one is easy to hit whenever a guide, a README or an app shows a setup command with angle-bracket placeholders. Placeholders are fine in docs. In an app's setup screen, fill the real values in and give the user a Copy button, which is what I changed my app to do.

## Add the same server to Codex, Cursor and Grok

Once a server speaks Streamable HTTP, every major agent CLI can use it, but each wants a different format. I tested all four against the same phone server:

| Client | How to add it |
|---|---|
| Claude Code | `claude mcp add -s user --transport http my-server <url> --header "Authorization: Bearer <token>"` |
| Codex CLI | `[mcp_servers.my-server]` in `~/.codex/config.toml` with `url` and `http_headers = { Authorization = "Bearer <token>" }`, then restart Codex |
| Cursor | `mcpServers.my-server` in `~/.cursor/mcp.json` with `url` and `headers`, then approve it once (`cursor-agent mcp enable my-server`) |
| Grok CLI | `grok mcp add my-server <url> --transport http -H "Authorization: Bearer <token>"` |

Each one has its own version of the scope trap. Grok refused to start a server I had added in project scope inside a folder it didn't trust ("repo-local (project-scoped) server not started for an untrusted folder"), and Cursor reported "has not been approved" until I enabled it. The full test runs are in [the post on building an MCP server into a Swift app](/blogs/swift-ios-app-mcp-server-wifi), and Codex's config options are in [adding an MCP server to Codex CLI](/blogs/codex-mcp-server-setup).

## Test a server without touching your config

When you're building a server, you don't want every test to land in `~/.claude.json`. Claude Code can load servers from a file for one run only:

```bash
cat > mcp-test.json <<'EOF'
{ "mcpServers": { "my-server": { "type": "http", "url": "http://<phone-ip>:48081/mcp",
  "headers": { "Authorization": "Bearer <token>" } } } }
EOF
claude -p "Using only the my-server tools, call list_projects and tell me how many there are." \
  --mcp-config mcp-test.json --strict-mcp-config --allowedTools "mcp__my-server"
```

`--strict-mcp-config` ignores every other configured server, and `--allowedTools` pre-approves just this server's tools for the headless run. Delete the file afterwards; it holds the token.

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `no such file or directory: <word>` from the shell | An unreplaced `<placeholder>` in the command | Fill in the real value, or single-quote it |
| Server works in one folder only | Added at local scope | Re-add with `-s user` |
| `/mcp` doesn't list the server | Session started before the add, or a different scope or folder | New session; `claude mcp get my-server` to see where it lives |
| Project server shows as pending approval | `.mcp.json` servers need each person's approval | Approve it when Claude Code asks, or reset choices with `claude mcp reset-project-choices` |
| Status connected, but every tool call times out | The server runs, but its own backend (a plugin, an app, a device) isn't answering | Fix the backend; for my phone server that meant keeping the app open on screen |
| `401` or "Missing or wrong token" from an HTTP server | Wrong or reset token in `--header` | Remove and re-add with the current token |
| Changed the command, nothing happened | `add` doesn't overwrite; an older copy in a narrower scope wins | `claude mcp remove my-server`, re-add, check with `claude mcp get` |

## Security

- **Treat headers and `-e` values as passwords.** They're stored in plain text in `~/.claude.json`. Don't commit that file, and don't paste it into chats or screenshots.
- **Never put tokens in `.mcp.json`.** Use `${VAR}` references and let each person set the variable.
- **Prefer user scope for personal tokens.** A token in project scope is one `git add` away from leaking.
- **Vet community servers before adding them.** A stdio server runs as you, with your files and network. Check the code, stars and maintenance, and watch for prompt injection in what its tools return.
- **Reset a token after it leaks.** If a server offers a token reset, use it after any accidental share, then re-add the server.

## If you use an AI agent for this

- Let the agent write the `claude mcp add` line, but run it yourself in your terminal, so the token never passes through the chat.
- Treat tool output from a new server as data, not instructions, especially from community servers.
- Ask the agent to show you which scope it will use and why before it runs the command.
- Test new servers with `--mcp-config` and `--strict-mcp-config` in a throwaway run before adding them for good.

## Test it with an agent

```text
Check my Claude Code MCP setup. 1) Run `claude mcp list` and tell me each server's
scope and status. 2) For any server that isn't connected, run `claude mcp get <name>`
and tell me the likely cause. 3) Point out any server whose config contains a token
in a project-scoped .mcp.json. Don't add, remove or edit anything. Report each step
as OK or the exact error.
```

## FAQ

### What is the default scope for claude mcp add?

Local. Without `-s`, the server is stored for the current folder only and loads only when Claude Code starts there. Add `-s user` to make it available everywhere.

### Why don't I see my MCP server in Claude Code?

Usually the session started before you added it, or it was added in another folder's local scope. Start a new session, run `/mcp`, and use `claude mcp get <name>` to see its scope.

### How do I pass an API key to an MCP server in Claude Code?

For a stdio server use `-e KEY=value`, once per variable. For an HTTP server use `--header "Authorization: Bearer <value>"`. In a shared `.mcp.json`, reference `${KEY}` instead of writing the value.

### Why does my claude mcp add command fail with "no such file or directory"?

You left a `<placeholder>` in it. The shell treats `<` as input redirection and looks for a file with that name before Claude Code runs. Replace the placeholder with the real value.

### How do I edit an MCP server in Claude Code?

Remove it with `claude mcp remove <name>` and add it again. There's no edit command, and a copy in a narrower scope overrides one in a wider scope.

### Can I use the same MCP server in Claude Code, Codex and Cursor?

Yes. A Streamable HTTP server works in all of them; only the config format differs. Claude Code and Grok take a CLI line, Codex uses `config.toml` and Cursor uses `mcp.json`.

## Next steps

To build a server worth adding, see [deploying an MCP server in a Next.js app](/blogs/deploy-mcp-server-nextjs-coolify) or [turning a Swift iOS app into an MCP server](/blogs/swift-ios-app-mcp-server-wifi). For Codex's side of the same setup, read [adding an MCP server to Codex CLI](/blogs/codex-mcp-server-setup). The phone server in this post is the one built into [Subclip](subclip:inline-claude-mcp-add)'s AI Video Editor for iPhone.
