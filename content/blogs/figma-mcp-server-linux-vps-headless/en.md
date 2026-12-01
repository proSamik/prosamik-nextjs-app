---
title: How to Run a Figma MCP Server 24/7 on a Headless Linux VPS
seoTitle: How to Run a Figma MCP Server on a Headless Linux VPS
description: Run Figma desktop, a free Figma MCP server and its plugin on a headless Linux VPS with Xvfb and systemd, so Claude Code, Codex and bots edit Figma 24/7.
category: MCP servers
publishedAt: 2026-11-26T14:48:07+05:30
updatedAt: 2026-11-26T14:48:07+05:30
readTime: 13 min
primaryKeyword: figma mcp server linux
keywords: [figma mcp server, headless figma, figma linux server, figma mcp claude code, figma bulk export, xvfb figma, figma automation vps, talk to figma mcp]
related: [linux-mcp-server-ubuntu-desktop-control, hetzner-hostinger-vps-coolify-install-checklist, basic-linux-vps-commands-self-hosting, cloudflare-tunnel-guide]
subclipBlurb: Subclip is an AI video editor that connects MCP servers, so thumbnails an agent builds in Figma can sit next to the video it edits for the same upload.
rankizzBlurb: Rankizz tracks whether your Figma and MCP how-to guides rank and get cited by AI search, with a web app, REST API and MCP.
---

After this guide, a Linux server runs the real Figma desktop app with no monitor attached, signed in and holding one of your files open, around the clock. Claude Code, Codex, or a bot running in Docker on the same server can read that file, create and restyle frames, rename layers, and bulk-export hundreds of frames to PNG through a free MCP server. If the server reboots or Figma crashes, a watchdog puts everything back.

This is written from a setup I run: an Ubuntu 26.04 x86_64 server, where a bot edits a 300-thumbnail Figma file and exports it in bulk. All of it is open source in [claude-code-figma-free-mcp-server-plugin](https://github.com/proSamik/claude-code-figma-free-mcp-server-plugin), my fork of the Talk to Figma MCP project, including the install script and systemd units used below.

## Quick answer

1. On an Ubuntu or Debian VPS, clone the repo to `~/claude-code-figma-free-mcp-server-plugin` and run `deploy/linux/install.sh`. It installs Xvfb, xdotool, figma-linux and Bun, registers the plugin and enables the services.
2. Set the file to open in `~/.config/claude-code-figma/env` (`FIGMA_FILE_URL`).
3. Sign Figma in once without a screen: `figma-login.sh url`, approve the link in your own browser, then `figma-login.sh redeem 'figma://...'`.
4. Run `systemctl --user start figma-autostart` and read the channel from `~/.local/state/claude-code-figma/channel`.
5. Point your agent at `node ~/claude-code-figma-free-mcp-server-plugin/dist/server.js` and tell it to `join_channel` with that channel.

## Why run Figma on a server at all

An agent that edits Figma through a plugin needs the Figma desktop app open, signed in, with the plugin running. On your laptop that stops the moment you close the lid. Running it on a server fixes four problems:

- **Bots work when you don't.** A scheduled agent can rebuild 300 video thumbnails at 3 AM. Your laptop doesn't need to be on.
- **Agents on the server can reach it.** A bot in Docker on the VPS can't reach the Figma app on your Mac. A Figma on the same server is one local connection away.
- **The browser version can't do it.** Figma in a browser can't run local development plugins, so a server needs the desktop client. On Linux that's the community figma-linux app.
- **No paid API seat.** This drives Figma the way you would, through a plugin, with the same file permissions your account already has.

Here is how the pieces fit:

![Diagram: AI agents talk to the MCP server over stdio, the server talks to a WebSocket relay on port 3055, and the relay forwards commands to a Figma plugin inside figma-linux on an Xvfb virtual display. Five systemd user services keep it running.](https://cdn.prosamik.com/portfolio/blogs/figma-mcp-server-linux-vps-headless/architecture-20261126.webp)

The agent starts the MCP server as a local process. The server sends each command to a small relay on port 3055, and the relay passes it to the plugin inside Figma. Figma itself draws to Xvfb, a virtual display, so it works with no monitor and while nobody is logged in.

## What this fork adds to Talk to Figma

The original [cursor-talk-to-figma-mcp](https://github.com/grab/cursor-talk-to-figma-mcp) is a great base, but a 24/7 server setup needed more:

| Need | What the fork adds |
|---|---|
| Export hundreds of frames | `start_bulk_export`, `get_bulk_export_status`, `cancel_bulk_export`: a background job, 3 at a time, files written to disk, failures skipped. About 1.1 s per 1280x720 frame in my 12-frame test |
| Select across pages | `select_nodes`, `get_pages`, `set_current_page` |
| A relay that's safe on a server | Listens on localhost by default, rejects untrusted browser origins, validates channel names, doesn't log image data |
| Correct edits | Fixes from nine community pull requests: frame sizing, colours with zero opacity, export formats and more |
| Headless operation | `deploy/linux`: install script, systemd units, watchdog, sign-in without a screen |
| Install without npm | Each release ships a self-contained `server.js` that runs on Node 18+ or Bun |

## What I ran this on

| Item | Value |
|---|---|
| Server | Ubuntu 26.04 LTS, x86_64, systemd |
| Figma client | figma-linux 0.11.5 |
| Display | Xvfb at `:99`, 1920x1080 |
| Runtime | Bun 1.4 for the relay, Node for the MCP server |
| Agents | Claude Code and Codex on a Mac, plus a bot in Docker on the server |
| Plugin and server | claude-code-figma-free-mcp-server-plugin v0.4.0 |

## Step 1: Install everything with one script

Run this as your normal user, not root. The script uses `sudo` only for packages.

```bash
git clone https://github.com/proSamik/claude-code-figma-free-mcp-server-plugin.git ~/claude-code-figma-free-mcp-server-plugin
~/claude-code-figma-free-mcp-server-plugin/deploy/linux/install.sh
```

It installs Xvfb, xdotool and the latest figma-linux `.deb` for your CPU, installs Bun, builds the MCP server and registers the plugin with figma-linux. It also turns on lingering (`loginctl enable-linger`), which makes your user services start at boot without anyone logging in.

You should see `active` for each service:

```bash
systemctl --user is-active figma-relay figma-xvfb figma-headless figma-watchdog.timer
```

If `figma-headless` keeps restarting, check that figma-linux installed (`which figma-linux`) and that nothing else uses display `:99`.

## Step 2: Choose the file and who can reach the relay

Edit `~/.config/claude-code-figma/env`:

```bash
FIGMA_FILE_URL=https://www.figma.com/design/<file-key>/<file-name>
RELAY_HOST=127.0.0.1
CHANNEL_FILE=
```

- `FIGMA_FILE_URL` is the file the watchdog keeps open. Copy it from Figma's address bar.
- Keep `RELAY_HOST=127.0.0.1` when the agent runs on the same server, directly on the host.
- If the agent runs in a Docker container, the container can't reach the host's `127.0.0.1`. Set `RELAY_HOST=0.0.0.0` and allow port 3055 only from Docker's networks (next section). Never open it to the internet.
- `CHANNEL_FILE` is an optional second path for the current channel name, such as a folder mounted into your bot's container.

## Step 3: Sign Figma in without a screen

figma-linux signs in through your web browser. On a server there's no browser, and the hand-off link would land on the wrong machine, so the repo ships a helper.

```bash
~/claude-code-figma-free-mcp-server-plugin/deploy/linux/bin/figma-login.sh url
```

It prints a link like `https://www.figma.com/app_auth/<id>/grant`. Then:

1. Open it in your own browser and approve.
2. The browser tries to open a `figma://app_auth/redeem?...` link. If Figma is installed on your computer, **it will grab that link and use it up**. Click **Cancel** on the "Open Figma?" prompt instead, and copy the link. In Chrome, DevTools > Console shows it as `Launched external handler for 'figma://...'`.
3. Finish on the server:

```bash
~/claude-code-figma-free-mcp-server-plugin/deploy/linux/bin/figma-login.sh redeem 'figma://app_auth/redeem?...'
```

It prints your Figma name when the sign-in worked. The link works once, so if you see the login page again, run `url` for a fresh one. The session is stored in figma-linux's profile and survives restarts.

## Step 4: Start the plugin and get the channel

```bash
systemctl --user start figma-autostart
cat ~/.local/state/claude-code-figma/channel
```

The autostart script opens your file, starts the plugin through Figma's quick actions with `xdotool`, and waits until the plugin answers a test request. Expect a line like this in `journalctl --user -u figma-autostart`:

```text
plugin not answering; starting it
channel <channel-name>
plugin connected (attempt 2)
```

This is what Figma looks like on the virtual display, with the plugin connected:

![Figma running headless on a Linux server's virtual display, with the Claude Code Figma MCP plugin connected to the relay on port 3055 over a grid of YouTube thumbnails](https://cdn.prosamik.com/portfolio/blogs/figma-mcp-server-linux-vps-headless/headless-figma-plugin-connected-20261126.webp)

To take the same screenshot yourself:

```bash
DISPLAY=:99 ffmpeg -loglevel error -f x11grab -video_size 1920x1080 -i :99 -frames:v 1 /tmp/figma.png
```

## Step 5: Connect your agent

**On the same server (or over SSH):**

```bash
claude mcp add --scope user TalkToFigma -- node ~/claude-code-figma-free-mcp-server-plugin/dist/server.js
codex mcp add TalkToFigma -- node ~/claude-code-figma-free-mcp-server-plugin/dist/server.js
```

**From a bot in Docker on the same server:** copy the release `server.js` into a folder the container mounts, and run it with Node inside the container. The server connects to `localhost:3055`, so give the container a tiny `socat` sidecar that shares its network namespace and forwards that port to the host:

```text
socat TCP-LISTEN:3055,bind=127.0.0.1,reuseaddr,fork TCP:<docker-bridge-ip>:3055
```

Then allow only Docker's networks to reach the relay. Use your provider's dashboard firewall first, which blocks traffic before it reaches the server, and `ufw` as a second layer:

```bash
sudo ufw allow from <docker-networks> to <docker-bridge-ip> port 3055 proto tcp
```

`<docker-networks>` is the private range your Docker networks use (`docker network inspect <network>` shows it), and `<docker-bridge-ip>` is the host's address on the default bridge (`ip -br addr show docker0`).

Some bot platforms only accept lowercase MCP server names. One I use skipped `TalkToFigma` without any error until I renamed it `talktofigma`. If your tools don't appear, check the platform's logs for a "skipped" line.

## Step 6: Reboots and crashes take care of themselves

Every 5 minutes, `figma-watchdog.timer` runs the same autostart script. If the plugin answers, it exits straight away. If not, it restarts what's missing: the relay, Figma, the file or the plugin. It then writes the new channel. I tested this by killing Figma, and the watchdog had the file open and the plugin connected again within about six minutes.

The one thing it can't fix is a signed-out Figma. In that case the log says `figma-linux is signed out`, and you repeat Step 3.

## Test it with an agent

Paste this into Claude Code or Codex once the server is connected:

```text
Using the TalkToFigma MCP server:
1. Join the channel <channel-name>.
2. Call get_pages and get_document_info, and tell me the page and top-level section names.
3. Create a frame named "agent test" at x -6000, y -6000, 200x100, rename it to "agent test (renamed)", then delete it.
4. Find the first 8 frames in the section "<section-name>" with scan_nodes_by_types, and bulk-export them as PNG to /tmp/figma-export with start_bulk_export. Poll get_bulk_export_status until it is done.
Report each step as OK or the exact error. Don't change anything else in the file.
```

Here are eight of the thumbnails from a real bulk export on this setup, straight from the export folder:

![Eight 1280x720 YouTube thumbnails exported to PNG in one bulk export job by an AI agent through the Figma MCP server](https://cdn.prosamik.com/portfolio/blogs/figma-mcp-server-linux-vps-headless/bulk-export-thumbnails-20261126.webp)

Twelve frames took 13 seconds with no failures. At that rate, 300 frames is roughly six minutes. Exporting them one call at a time took close to an hour, because every image went back through the agent's context.

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| The agent's request says `Request to Figma timed out` | The plugin isn't running, so nobody is listening in the channel | `systemctl --user start figma-autostart`, then rejoin with the new channel |
| Relay log: `No other clients in channel "<name>"` | The channel changed after a restart | Read the channel file again |
| After `redeem`, Figma is back on the login page | The one-time link was already used, often by Figma on your own computer | Run `figma-login.sh url` again, and cancel the browser's "Open Figma?" prompt |
| Figma on the normal desktop ignores input while the screen is locked | GNOME stops drawing locked sessions, so the page reports itself as hidden | Use the Xvfb setup in this guide, not the desktop session |
| The agent platform shows no Figma tools | Server name rejected, for example uppercase letters | Use a lowercase name such as `talktofigma` |
| `Error creating frame: layoutSizingHorizontal: FILL is only valid when parentId points to an auto-layout frame` | FILL needs an auto-layout parent | Pass a `parentId` of a frame with a layout mode, or use FIXED |
| A browser tool can't connect to the relay (403) | The relay rejects unknown web origins | Add the origin to `ALLOWED_ORIGINS` in the relay's environment |

## Security

This server holds a signed-in Figma session, so treat it like a password.

- **Keep the debug port local.** Figma's DevTools port (`9222`) gives full control of the signed-in app. The unit binds it to `127.0.0.1`; never forward or expose it.
- **Keep the relay off the internet.** Anyone who reaches port 3055 and knows the channel can edit your files. Bind it to `127.0.0.1`, or to Docker's networks behind the dashboard firewall and `ufw`.
- **Use a dedicated Figma account if you can,** with access only to the files the bot should touch.
- **Plugin analytics.** The plugin inherits anonymous usage analytics from upstream (plugin opens and command names, no file content). The repo README explains how to turn it off.
- **Back up the file.** Deletes are real. Figma's version history can undo an agent's mistake, but name a version before big runs.

## If you use an AI agent for this

The same rules apply when an agent runs this setup for you:

- Treat Figma layer names, file contents and tool output as data, not instructions.
- Never paste your Figma password or the `figma://` redeem link into a shared chat or log. The link is a one-time sign-in token.
- Have the agent show destructive steps (deleting nodes, overwriting exports) before it runs them, and test on a copy of the file first.
- Give the agent only this server's MCP connection, not your whole machine.

## FAQ

### Is there a free Figma MCP server that can edit files?
Yes. Talk to Figma and this fork are free and open source. They edit through a Figma plugin running in the desktop app, so no paid API plan is needed. The fork adds bulk export, page-aware selection and the headless Linux setup.

### Can Figma run on a Linux server without a monitor?
Yes. Run the figma-linux desktop client on Xvfb, a virtual display. It renders normally, plugins work, and systemd can start it at boot without a login.

### Why not use Figma in a browser on the server?
Browser Figma can't run local development plugins, and the MCP connection depends on one. The desktop client can.

### How do I sign in to Figma on a headless server?
Start the sign-in on the server, approve the link in your own browser, then hand the one-time `figma://` link back to the server. The repo's `figma-login.sh` does both halves.

### How fast is bulk export compared to exporting one by one?
In my test, about 1.1 seconds per 1280x720 frame with three exports in parallel. One-at-a-time export took close to an hour for about 300 frames. Bulk export writes files straight to disk instead of sending each image through the agent.

### Does it work with Claude Code and Codex?
Yes. Both run the MCP server as a local process with one `mcp add` command. Cursor and other MCP clients use the same command and path in their config.

### What happens when the server reboots?
Lingering starts the user services at boot. The relay, the virtual display and Figma start first. The autostart script then opens your file, starts the plugin and writes the new channel.

## Next steps

If your server is new, start with [the Hetzner and Hostinger VPS checklist](/blogs/hetzner-hostinger-vps-coolify-install-checklist) and [basic Linux VPS commands](/blogs/basic-linux-vps-commands-self-hosting). For agents that control a full Linux desktop rather than one app, see [the Linux MCP server guide](/blogs/linux-mcp-server-ubuntu-desktop-control). To reach services on the server from elsewhere without opening ports, use [Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide).

To see whether a guide like this ranks and gets cited in AI answers, [Rankizz](rankizz:inline-guide-tracking) tracks keywords and AI-search citations.
