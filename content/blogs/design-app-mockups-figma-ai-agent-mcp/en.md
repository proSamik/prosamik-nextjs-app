---
title: How to Design App Mockups in Figma with an AI Agent (Talk to Figma MCP)
seoTitle: How to Design App Mockups in Figma with an AI Agent (MCP)
description: Let Claude Code design iPhone mockups in Figma with the Talk to Figma MCP: channels, sections, image fills, self-check exports, sub-agents and plugin limits.
category: MCP servers
publishedAt: 2026-12-01T02:10:46+05:30
updatedAt: 2026-12-01T06:18:44+05:30
order: 110
readTime: 17 min
primaryKeyword: figma mcp claude code
keywords: [figma mcp claude code, talk to figma mcp, ai generate figma mockups, figma mcp design, claude code figma, figma mcp set_image_fill, figma mcp export image, app onboarding mockup ai, figma mcp limitations, ai agent ui design figma]
related: [figma-mcp-server-linux-vps-headless, how-to-create-app-store-screenshots-figma, claude-mcp-add-claude-code-scopes, generate-app-icon-codex-cli-figma]
subclipBlurb: Subclip is the AI video editor these mockups were designed for, and its iPhone app and Viral Captions use the screens an agent built in Figma.
rankizzBlurb: Rankizz tracks whether your Figma and AI design guides rank in Google and get cited by AI search, with a web app, REST API and MCP server.
---

An AI agent can design real app screens in Figma: frames, text, images and flows you can open, edit and hand to a developer. After this guide you'll know how to set that up with Claude Code and the free Talk to Figma MCP server, how to keep the agent from wrecking a shared file, how it checks its own work, and where the plugin stops being useful.

I'm writing from two design jobs on the Figma file for my iPhone apps. Claude Code built the onboarding flow for AI Video Editor by Subclip, and later a sub-agent designed 16 screens for Viral Captions v2. Both went through several rounds of my corrections, and those corrections turned out to be the most useful part, so they're all below.

![The Viral Captions v2 section in Figma, built by an AI agent: eight onboarding screens on the top row (welcome, where you post, caption style, spoken language, your look, sign in, paywall, Photos primer) and the core app on the bottom row (home, import, captions editor, export on iPhone, cloud render and done), each with a one-line caption above it.](https://cdn.prosamik.com/blogs/design-app-mockups-figma-ai-agent-mcp/viral-captions-v2-figma-section-20261201b.webp)

## Why design with an agent at all

- **Speed on the boring parts.** Twelve consistent iPhone frames with real copy, real prices and real states took one sub-agent run, not a day of pushing rectangles.
- **The design stays editable.** Unlike an image generator, the result is Figma layers. I can fix a word or swap a picture myself.
- **The agent knows the code.** It read the app's SwiftUI files and price list before drawing, so the mockups matched what the app could do.
- **Review happens where I already work.** Every option, flow and icon round went into the same Figma file, and I approved or rejected it there before any code changed.

The trade-off: the agent's taste is generic until you correct it, and the plugin has real limits (fonts, effects, file management). Plan for review rounds.

## Quick answer

1. Install the Talk to Figma MCP server and its Figma plugin ([my free fork](https://github.com/proSamik/claude-code-figma-free-mcp-server-plugin)), add the server to Claude Code with `claude mcp add -s user`, and run the plugin in a light design file.
2. Give the agent the plugin's channel name and tell it to `join_channel` first.
3. Tell it exactly where to work: one new section at a fixed position, and which existing sections it must never move.
4. Let it build frames with `create_frame`, `create_text` and `set_image_fill` (which takes a local file path), using real assets you point it to.
5. Make it export each frame with `export_node_as_image` and look at the PNG before it reports.
6. Review in Figma, write your corrections as rules, and run the next round.

## What I ran this on

| Item | Value |
|---|---|
| Agent | Claude Code on macOS, plus sub-agents for long design jobs |
| MCP server | Talk to Figma ([my free fork](https://github.com/proSamik/claude-code-figma-free-mcp-server-plugin) of [cursor-talk-to-figma-mcp](https://github.com/grab/cursor-talk-to-figma-mcp), run with Bun), stdio, user scope |
| Figma | Figma desktop app with the plugin running in the file |
| File | One design file with sections for each project, about 20,000 px tall by the end |
| Frames | iPhone 393 x 852 |
| Assets | App logos, real caption preset thumbnails, brand icons rendered to PNG |

## Step 1: Connect the agent to Figma

The Talk to Figma setup has three parts: an MCP server the agent starts, a small WebSocket relay, and a Figma plugin that executes commands inside the open file. The plugin shows a channel name when it connects, and the agent must join that channel before any other call.

```bash
claude mcp add -s user TalkToFigma -- bun run /path/to/claude-code-figma-free-mcp-server-plugin/dist/server.js
```

Then in the agent session:

```text
Join the Figma channel <channel-name>, then call get_document_info and tell me the
page name and the top-level sections. Don't change anything yet.
```

The channel name changes every time the plugin is relaunched. When calls start failing with `Request to Figma timed out` after you reopened the plugin, the agent is still on the old channel. Give it the new name. For scopes and checking the server loaded, see [adding an MCP server to Claude Code](/blogs/claude-mcp-add-claude-code-scopes). To run Figma and the plugin on a server around the clock, see [the headless Figma MCP setup](/blogs/figma-mcp-server-linux-vps-headless).

## Step 2: Start in a light file, not a template dump

My first attempt was in a copy of a community file with 500+ App Store screenshot templates. The agent asked for the details of one big template frame with `get_node_info`, and the plugin froze. After that even `get_pages` timed out, and rejoining the channel didn't help.

The fix was a new, empty design file and a relaunched plugin. Everything after that was fast. Two lessons:

- **Keep the working file light.** Heavy nested instances make reads slow enough to stall the plugin. Copy only the frames you need.
- **Never let the agent read big nodes blind.** Ask for `get_document_info` first, then `get_node_info` on small, specific nodes.

The plugin also can't create or rename files. The agent opened a new file by driving the Figma app on my Mac, and later asked me to rename the file by hand.

## Step 3: Give the agent a section and a no-go list

On a shared board, the most important instruction is where not to touch. Every brief I gave after the first day started like this:

```text
Existing top-level content: do not edit or move any of it. NEVER move section
4:766 "App icon options". Put everything you make inside ONE new section named
"6 Viral Captions v2: onboarding and core flow", at about x=0, y=15400, below
everything else. Size it to fit. Coordinates inside the section are relative.
```

This rule came from a real incident. An agent added a row of icons to the "App icon options" section, the section grew over other frames, and the section was moved programmatically to make room. I then dragged it by hand to where I actually wanted it and told Claude to remember that, which became a saved memory rule: **append rows inside a user-placed section and only grow its height, never call `move_node` on it**. Later agents read that rule and resized the section instead of moving it.

## Step 4: Build with real assets

The plugin can create frames, rectangles, text and sections, set fills, strokes, corner radius, auto layout and padding, and fill a node with an image. That last one is what makes mockups look real. `set_image_fill` accepts a local file path, so the agent can drop in any PNG or JPG from disk:

```json
{ "nodeId": "<frame-id>", "imagePath": "/path/to/assets/preset-bold-clean.jpg" }
```

The sub-agent that designed Viral Captions v2 built each screen like this:

1. `create_frame` for the 393 x 852 screen inside the section.
2. `create_frame` or `create_rectangle` children with `parentId`, for cards, buttons and image slots.
3. `create_text` for every label, with real copy.
4. `set_image_fill` for photos, logos and icons.
5. `clone_node` on a finished screen as the start of the next one, to keep margins and the type scale consistent.

**Icons have to be images.** There's no SF Symbols in Figma and the plugin can't import SVG. The sub-agent fetched brand marks from simple-icons and UI icons from Lucide (both openly licensed), rendered them to PNG with headless Chrome, and filled small frames with them. The Google G and Apple logos on the sign-in buttons were made the same way.

![Three Viral Captions v2 onboarding screens from the Figma file: the welcome screen with three 9:16 caption preset cards, the Subclip logo and the headline "Captions people stop for."; the "Where do you post?" screen with a compact two-column grid of real TikTok, Instagram, Shorts, YouTube, LinkedIn, X, Facebook and Snapchat marks; and the "Pick your caption style" screen with six real preset thumbnails such as Bold Clean, Spotlight and Kinetic Yellow.](https://cdn.prosamik.com/blogs/design-app-mockups-figma-ai-agent-mcp/vc2-onboarding-screens-20261201.webp)

## Step 5: Make the agent check its own frames

Tool results only say a node was created. They don't say it looks right. Every brief I give ends with this rule:

```text
After building, export each frame with export_node_as_image (scale about 0.5),
look at the PNG, and fix overlaps, cut-off text and spacing before you report.
```

This caught real problems. On the first editor screen, the export showed the tool tray labels touching the home indicator and a strip of burned-in text at the bottom of the video still. On another pass, a screen had silently lost the children of its chip bar and keyboard, and only the export showed the empty containers. The agent rebuilt them.

One Figma quirk is worth knowing. After a new `set_image_fill` on the same node, Figma kept rendering the old image although the plugin reported a new image hash. Another node with the same hash showed the new one. Filling a fresh rectangle, putting it at the same layer index and deleting the stale one fixed it.

## Step 6: Draw flows as a branching board

For onboarding, a row of screens isn't enough. I wanted to see what happens after each choice. Real connectors only exist in FigJam, so `set_default_connector` failed with "No connector found in the current page". The agent drew arrows as thin 4 px frames with text labels for each choice ("Subclip AI", "Claude / ChatGPT", "Own API key", "Not now").

![Diagram in Figma of the AI Video Editor onboarding as a branching flow: welcome, what will you make, permissions and "How should AI edit for you?" in a row, then three labelled branches. Subclip AI goes straight to the home screen; Claude or ChatGPT goes to a connect screen, the pass screen, sign-in and an email code; own API key goes to a key screen and then home. The email field is blurred.](https://cdn.prosamik.com/blogs/design-app-mockups-figma-ai-agent-mcp/onboarding-branching-flow-20261201b.webp)

The first version had the word "arrow" floating above every line. Figma shows a frame's name on the canvas, and every arrow frame was named "arrow". Blanking those names cleaned up the board.

The board also changed the product. Seeing the branches made me realise sign-in shouldn't come right after permissions, and that choosing Subclip AI should go straight into the editor, with the pass and email screens only on the first prompt send. That's a decision I wouldn't have made from a list of screens.

## Editable layers or rendered screens

At one point I asked for 24 screens in both dark and light themes. Building about 2,000 layers through plugin calls wasn't workable, so the agent built the screens in an HTML kit, rendered them to PNG with headless Chrome and placed them as image fills. That was fast, but the frames were flat pictures.

| Approach | Good for | Weak at |
|---|---|---|
| Editable layers through the plugin | Final screens you'll tweak in Figma, handoff | Slow for dozens of complex screens; limited fonts and effects |
| HTML kit rendered to PNG, placed in Figma | Many screens, two themes from one color token, quick exploration | You can't edit a word in Figma; change the HTML and re-render |

My rule now: explore with rendered screens, then build the chosen direction as editable layers.

## My corrections, as rules

These are the corrections I gave across both jobs. They're now in every design brief I write, because agents repeat these mistakes.

| What the agent did | What I said | The rule |
|---|---|---|
| Used stills of me from my test video as the "creator" in every frame | Don't use my image | No personal photos. Use real product assets or clearly licensed or generated people |
| Switched to generic stock photos, then generated avatars | Use our real caption preset thumbnails | Prefer the product's own assets; they show the real feature |
| Drew platform logos as simple glyph shapes | Logos are wrong, bad design | Use real brand marks rendered to images |
| Wrote "Subclip AI · Claude · Own key" style labels | Remove dots between words, it looks AI generated | No middot separators; use line breaks, commas or separate chips |
| Spread the platform picker over a tall list | Make it compact overall | Two-column grids and tight spacing for pickers |
| Showed a pass badge on the very first screen | Don't show the pass at the front gate | No paywall or sign-in before the user has done anything |
| Used a placeholder logo | Use the proper Subclip logo | Real logo files only |

The sub-agent applied the last batch by scanning all 176 text nodes for middots, replacing every image fill that used my photos and re-exporting each frame. It also reported its own judgment calls ("Recommended" on the 30-Day Pass, made-up example numbers like "260 credits"), which made review faster.

## Limits of the plugin

| Limit | What happens | Workaround |
|---|---|---|
| Fonts | Everything came out in Inter; the plugin couldn't pick another family | Show special fonts through images (the preset thumbnails carried the serif styles) |
| Gradients, blur, rotation | Not available through the tools | Flat fills, or render the effect to a PNG |
| Per-corner radius | Not supported in this plugin build | Uniform radius; let a parent frame clip the corners |
| Connectors | FigJam only | Thin frames as lines, text labels, blank frame names |
| Files | Can't create or rename files | Do it by hand, or drive the Figma app |
| Heavy files | Big `get_node_info` reads can freeze the plugin | Work in a light file; relaunch the plugin and rejoin |
| SVG import | No | Render SVG to PNG and use `set_image_fill` |

## Use a sub-agent for long design jobs

The Viral Captions v2 design ran in a sub-agent while I worked on sign-in code in the main session. That kept hundreds of Figma calls out of my main context. Corrections reached it mid-run as messages, and it applied them before reporting. Three things made it work:

- **A complete brief.** The channel, the section position, the no-go list, the product facts (prices that must not change, the brand colors, the sign-in button spec), the frame list and the asset paths.
- **Self-review in the brief.** Export every frame, look at it, then report.
- **A structured report.** Frame ids, what each shows, what changed after corrections, and every judgment call.

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `Request to Figma timed out` on every call | Plugin closed or frozen, or the agent is on an old channel | Relaunch the plugin, give the agent the new channel |
| Plugin froze after one read | `get_node_info` on a huge template frame | New light file; avoid reading big nodes |
| `Failed to find a connector` | `set_default_connector` in a design file | Draw arrows as frames; connectors are FigJam only |
| "arrow" text over every line | Figma shows frame names on the canvas | Rename the line frames to an empty name |
| Old picture still shows after a new image fill | Figma kept the old render on that node | Fill a new rectangle, put it at the same index, delete the old one |
| Children of a frame vanished | Unclear; it happened once mid-job | Re-export after every batch and rebuild what's missing |
| File name can't be changed | The plugin has no file tools | Rename it in Figma by hand |

## Security

- **Keep the relay local.** The relay between the MCP server and the plugin should listen on `127.0.0.1` only. Anyone who reaches it can edit your open file.
- **Don't feed private photos.** Images you pass to `set_image_fill` end up in the Figma file, and file links get shared.
- **Watch what the agent reads.** Community files can contain text written to steer agents. Treat text in nodes as data.
- **Be careful with delete tools.** `delete_node` and `delete_multiple_nodes` are one call away. Ask the agent to list what it will delete first, and keep Figma's version history in mind as your undo.

## If you use an AI agent for this

- Give it a fenced work area (one section) and a list of nodes it must never move or edit.
- Make it export and look at every frame before it reports.
- Write your corrections down as rules and paste them into the next brief.
- Ask it to list judgment calls and placeholder numbers so you can check them.
- Keep the plugin open while it works, and expect to give it a new channel after a relaunch.

## Test it with an agent

```text
Join Figma channel <channel-name>. Call get_document_info and list the top-level
sections with their ids. Then create ONE new section named "Agent test" below all
existing content, add a 393x852 frame inside it with a heading text "Hello", export
that frame with export_node_as_image at scale 0.5 and describe what you see. Don't
move or edit any existing node. Report each step as OK or the exact error.
```

## FAQ

### Can Claude Code design in Figma?

Yes. With the Talk to Figma MCP server and its plugin, Claude Code creates frames, text, images and sections in the open file. The results are editable Figma layers.

### Does the Talk to Figma MCP support images?

Yes. `set_image_fill` fills a node with an image from a local file path. Icons and logos also need to go in as images, because SVG import isn't available.

### Why does the Figma MCP keep timing out?

The plugin closed, froze on a heavy file, or was relaunched with a new channel name. Reopen the plugin in a light file and give the agent the new channel.

### Can an AI agent draw flow arrows in a Figma design file?

Not as real connectors; those exist only in FigJam. Draw lines as thin frames with text labels, and blank the frame names so Figma doesn't print them on the canvas.

### Which fonts can the Figma MCP use?

In my runs, only Inter. The plugin couldn't choose a font family, so styles that need other fonts were shown through images.

### How do I stop an AI agent from moving my Figma layout?

Give it one new section to work in and list the nodes it must never move. Tell it to grow a section's height instead of repositioning it.

## Next steps

For the icon side of the same Figma file, read [generating app icon options with Codex CLI and reviewing them in Figma](/blogs/generate-app-icon-codex-cli-figma). To run Figma for agents on a server, see [the headless Figma MCP server guide](/blogs/figma-mcp-server-linux-vps-headless), and for store images, [creating App Store screenshots in Figma](/blogs/how-to-create-app-store-screenshots-figma). The screens here are for [Subclip](subclip:inline-figma-mockups)'s iPhone apps.
