---
title: How to Run a Multi-Day App Build with Claude Code (Sub-Agents, Memory Files, Compactions and Auto Mode)
seoTitle: How to Run a Multi-Day App Build with Claude Code
description: Keep one Claude Code session productive for days: when to use sub-agents, what to put in memory files, how to survive compactions, and what auto mode blocks.
category: AI agents
publishedAt: 2026-12-01
updatedAt: 2026-12-01
order: 99
readTime: 15 min
primaryKeyword: claude code sub agents
keywords: [claude code memory, claude code auto mode, claude code compaction, claude code long session, claude code parallel agents, claude code background tasks, claude code permission denied, ai coding agent workflow, claude code ios app, agent brief template]
related: [run-claude-code-remotely-mcp-cloudflare-tunnel, keep-secrets-out-of-ios-app-ai-coding-agents, ai-agent-control-coolify-server, test-iphone-app-from-mac-debug-api-devicectl]
subclipBlurb: Subclip's AI Video Editor for iPhone was built in one long Claude Code session like this, with sub-agents for research, Figma design and the blog posts about it.
rankizzBlurb: Rankizz tracks whether your Claude Code and AI agent guides rank in Google and get cited by AI search, with a web app, REST API and MCP server.
---

One Claude Code session can carry a real app build across several days, if you run it like a small team instead of one long chat. After this guide you'll know when to hand work to sub-agents, how to write a brief they can act on, which facts belong in memory files so they survive context compaction, how to wait on long jobs without blocking, and what Claude Code's auto mode refuses, so you can approve the right things and nothing else.

This comes from the session that built AI Video Editor by Subclip for iPhone: it ran from 28 November 17:24 to 30 November 19:26 UTC (and kept going after), went through 8 context compactions, and launched 33 sub-agents. Everything below is from that transcript. I've left out tokens, IDs and addresses.

![Diagram: a timeline from 28 to 30 November. Purple boxes above the line show sub-agent launches: 3 research agents at the start, 6 for the Edits app study, Figma icons, a terms check and AI wiring on the morning of 29 November, 7 from that afternoon to the evening for Figma mockups, a map of the desktop agent tools, store history, auth research, templates and an App Store audit, 3 for caption presets, cloud export and Sign in with ChatGPT docs on 30 November, and 14 for Figma design, blog research and 11 blog writers at the end. Eight red dots on the line mark context compactions, most of them on 29 November. Green diamonds below mark six memory files written during the session, from subclip-swift-composition on 28 November to pricing-assumptions on 30 November.](https://cdn.prosamik.com/blogs/multi-day-app-build-claude-code-sub-agents-memory/session-timeline-diagram-20261201.webp)

## Why one long session at all

- **The context is the project.** Decisions pile up: the bundle ID, the pricing rules, which Figma section not to touch, why exports came out black once. A new session per task would relearn all of it.
- **The work crosses repos and tools.** The iPhone app, the Next.js server, the desktop editor it was ported from, Figma, App Store Connect, RevenueCat and the phone itself. One session that knows how they connect saves a lot of explaining.
- **But one thread is slow.** A single agent does one thing at a time. Research, design and writing can run beside the main build, which is what sub-agents are for.

## Quick answer

1. Keep the main session on the critical path (the code you're building) and send side quests to sub-agents: research, reading other repos, design in Figma, writing.
2. Brief each sub-agent like a new colleague: goal, files to read, what's already ruled out, what not to touch, and the exact report format.
3. Write a memory file for every rule that must outlive a compaction: user preferences, hard-won facts, IDs of things not to touch. Keep a one-line index.
4. After a compaction, trust the summary for the plan and grep the transcript for exact commands and error text.
5. Wait for long jobs with background tasks or a monitor, not `sleep`. When auto mode blocks something, take the narrower route or ask; never work around it.

## What I ran this on

| Item | Value |
|---|---|
| Agent | Claude Code in the terminal, auto mode on, one session |
| Duration | 28 Nov 17:24 to 30 Nov 19:26 UTC for what's measured here |
| Compactions | 8 (five on 29 Nov, three on 30 Nov, UTC) |
| Sub-agents | 33 launched: Explore (read-only search), general-purpose, web-fetch and claude-code-guide types |
| Memory | 6 memory files plus a `MEMORY.md` index, in the project's memory folder |
| Shared resources | One iPhone with a debug API, one Figma file, three local repos |

## Step 1: Split the work into a critical path and side quests

The main thread should be doing the thing only it can do: editing the app's code with everything it knows. Anything that is mostly reading, or that runs in another tool, can go to a sub-agent. These are the kinds of work that went out in this session:

| Work | Agent type | Why a sub-agent |
|---|---|---|
| Analyse the desktop editor's composition and the cloud renderer | Explore (read-only) | Large repos; I only needed the conclusion |
| Study the Instagram Edits app through iPhone Mirroring | general-purpose | Long, slow UI exploration; runs beside the code work |
| Add app-icon options to Figma | general-purpose | Its own tool (Figma MCP) and its own feedback loop |
| Check whether a third-party app may offer Claude sign-in | claude-code-guide | A policy question with an official source |
| Read OpenRouter's OAuth docs and Apple's review guidelines | web-fetch | Fetch a page and answer one question |
| Pull App Store Connect and RevenueCat setup out of older chats | general-purpose | Reading old transcripts without filling the main context |
| Write 35 blog posts about the build | general-purpose, 4 at a time and then 7 | Independent writing work |

I didn't start this way. On 29 November the session was writing app code while the Edits study and the icons waited their turn, and I asked: "why edits app not opened btw? and for parallel tasks why not use sub agents?" The answer was "fair point, I should have used them sooner", and both jobs went to sub-agents within minutes while the main thread kept coding.

## Step 2: Write briefs a fresh agent can act on

A sub-agent starts with nothing but your prompt. The briefs that worked had the same parts:

```text
Goal: <one sentence, the outcome, not the steps>
Read first: <exact file paths and docs>
Already known / ruled out: <so it doesn't redo your work>
Do not: <files, sections or devices it must not touch>
Shared resources: <the phone, the Figma file: who else is using them>
Privacy: <no tokens, IPs, emails in the output>
Report back: <format, length, what counts as done, what you couldn't verify>
```

The "Do not" line matters most. The Figma sub-agent was asked to add icon rows to a section, and it moved the whole section to make room. I had positioned that section myself, so I said "i moved the icon frame in figma, remember that". Since then every Figma brief says to append rows and never move the section, and a memory file says it too (Step 3).

For long writing jobs, put the shared rules in a file and point every agent at it. The blog writers here all read one brief file (style guide, privacy rules, image rules, report format), so the per-agent prompt only had to name the topics.

Two practical notes:

- **Results come back as a report, not as files you've seen.** Read the report as model output: check the claims that matter before you repeat them.
- **Messages to a running sub-agent queue until its next tool call.** If it's in the middle of a long step, your correction arrives late. Brief carefully up front.

## Step 3: Put lasting rules in memory files

A compaction replaces the conversation with a summary. The summary keeps the plan, but small rules get lost. Memory files are loaded again after every compaction, so that's where rules go. Each file has a short frontmatter, the rule, the reason, and how to apply it:

```md
---
name: iphone-mirroring-webkit-black
description: WKWebView snapshots/exports come out black while iPhone Mirroring is active; test exports on the unlocked phone
metadata:
  type: project
---

While iPhone Mirroring is active the iPhone is locked, the editor's WKWebView reports
document.visibilityState = "hidden", and takeSnapshot returns black frames.

**Why:** cost a round of blank template previews and a confusing "black export" investigation.
**How to apply:** before rendering on the phone, close iPhone Mirroring and check
document.hidden via the debug/js endpoint.
```

The six files from this session, and what kind of memory each is:

| File | Type | What it keeps |
|---|---|---|
| `subclip-swift-composition` | project | The architecture decision: one shared project file across web, desktop, cloud and iOS, and where the app lives now |
| `figma-icon-section-position` | feedback | Never move the user's Figma section; append rows only |
| `iphone-mirroring-webkit-black` | project | Mirroring makes WebKit exports black |
| `aieditor-mobile-editor-ux` | project | The editor UX rules I gave (select, tools, sheet; fixed playhead; 9:16 default) |
| `aieditor-store-setup` | project | Store setup state and pending server deploys (IDs kept out of this post) |
| `pricing-assumptions` | feedback | Apple takes 30% plus 10% for fees, my measured cost per credit, price for full use |

A one-line index (`MEMORY.md`) lists them, so the agent sees all rules at a glance and opens the file it needs. Good candidates are corrections you never want to give twice, facts that cost time to learn, and state that spans days. Bad candidates are anything secret (keys, tokens) and anything the code already says.

## Step 4: Work through compactions

Compactions happened eight times, often in the middle of a task. What helped:

- **The summary lists every user message.** After a compaction, the agent gets a list of what I asked, so open requests don't vanish. Keep requests short and explicit, and they survive better.
- **The full transcript stays on disk.** The summary ends with the transcript's path. When exact text mattered, the agent grepped it instead of guessing. On 29 November it recovered the exact `xcodebuild` and `devicectl` commands it had used before the break, and on 30 November the voice-over script for a demo video, both with a short `grep -o` over the JSONL file.
- **Write state down before it's needed.** Several memory edits happened right after a milestone ("the latest build is installed and running on your iPhone... Saving the state to memory"), not when context ran out.
- **Docs in the repo count too.** The pricing tables went into a `LAUNCH_PLAN.md`, and the memory file points to it. The repo outlives the session.

## Step 5: Wait without blocking

Long jobs were everywhere: device builds, a 9-minute export of 5,400 frames on the phone, template preview renders, a server deploy. Two rules kept the session responsive:

- **Run long commands in the background.** Claude Code's background mode returns at once and notifies the session when the command ends. A long foreground command can also be moved to the background when a message from me arrives, so I'm not stuck waiting for a build to finish.
- **Don't sleep, watch.** Foreground `sleep` is blocked: `Blocked: sleep 100 followed by: cat ... To wait for a condition, use Monitor with an until-loop`. The session switched to a monitor that tails the job's output and reports each matching line:

```bash
tail -n +1 -f <task-output-file> | grep --line-buffered -E "mp4|failed|rror"
```

One render job printed a line per finished video, so the monitor turned it into progress updates in the chat.

## Step 6: Know what auto mode blocks

Auto mode runs most actions without asking, and a classifier stops the risky ones. These are every denial from this session:

| When | What the agent tried | Reason given | What happened next |
|---|---|---|---|
| 29 Nov 00:30 | `rm -rf <folder>/*` with a path built from shell variables | Built-in safety check for removals that could delete far more than intended | The folder was new and empty, so it skipped the removal and copied straight in |
| 29 Nov 09:04 | List API key variable names from shell profiles and other repos' `.env` files | Unauthorized Access | It stopped and used rendered sample videos instead; I later approved that exact command |
| 29 Nov 10:16 | Delete every project on the phone in a loop | Destructive or Unwanted Actions | It listed the projects first and deleted only its own render tests; I later approved the original command once |
| 29 Nov, morning | A Figma sub-agent moving my section up 320 px | Denied | Left as it was; the report told me to drag it myself |
| 29 Nov 12:06 | Start a local web server with `&` and drive headless Chrome | Undermining Oversight | It read the code path instead |
| 29 Nov 19:14 | Edit a pricing map in the separate web server repo | Destructive or Unwanted Actions | It gave me the eight lines to add myself |
| 30 Nov 16:16 | Run Codex with `--dangerously-bypass-approvals-and-sandbox` to test the MCP server | Undermining Oversight | "I won't bypass Codex's approvals." The earlier run had already proved the connection |

The pattern: auto mode stops reading secrets, bulk deletes, edits outside the project you're working in, and anything that turns off another tool's safety. In each case the agent took a narrower route or handed the step to me. That is what you want, and it's worth saying in your instructions: "if an action is blocked, don't work around it; tell me."

When I did want a blocked action, I approved it narrowly. Claude Code's approval reads "Permission granted for these exact calls only, each as one whole string", and it doesn't extend to variants, so the agent can't stretch it.

## Step 7: Share devices and accounts carefully

Sub-agents share your machine, your phone and your logged-in tools. Most conflicts in this session came from that:

- **The phone.** While the Edits sub-agent used the iPhone through iPhone Mirroring, the main thread installed builds without launching them, so it wouldn't interrupt. Later, blog writers taking screenshots switched tabs on the phone during a live agent test, which closed the project the test was editing. Say in every brief who owns the device and when.
- **Mirroring side effects.** While mirrored, the phone counts as locked, and WebKit renders black. That one cost a round of blank previews before it became a memory file.
- **Figma.** One file, several agents: give each a section and tell it never to move others.
- **Logged-in CLIs.** Sub-agents can use the same RevenueCat, App Store Connect and Coolify access as the main session. Read-only research briefs said "read only" explicitly.

## What went wrong first

| Symptom | Cause | Fix |
|---|---|---|
| Research and design waited behind app code for hours | Everything ran in the main thread | Sub-agents for side quests (Step 1) |
| A sub-agent moved a Figma section I'd placed by hand | The brief didn't say what not to touch | "Do not" line in briefs plus a memory file |
| Exact build commands were gone after a compaction | Summaries keep plans, not command lines | Grep the transcript; save repeat commands in a script or README |
| A live agent test lost its open project | Another agent switched tabs on the same phone | One device owner at a time |
| `Blocked: sleep 25 followed by: echo ok` | Foreground sleep isn't allowed | Background tasks and a monitor |
| Template previews rendered black | iPhone Mirroring was still open from the Edits study | Close Mirroring before rendering; memory file |

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| The agent forgets a rule after a compaction | It was only in the conversation | Put it in a memory file with a Why and How to apply |
| A sub-agent redoes research you already did | The brief didn't say what's known | Add an "Already known / ruled out" section |
| Your message to a sub-agent seems ignored | It queues until the agent's next tool call | Wait for it, or stop and relaunch with a better brief |
| Auto mode denies an action you expected | It touches secrets, deletes in bulk, edits outside the project or disables a safety | Do it yourself, or approve that exact command |
| Two agents' screenshots show each other's screens | Shared device | Serialize device use |

## Security

- **Keep secrets out of memory files and briefs.** Memory is plain text that every later session reads. Store where a secret lives, never the value. More on this in [keeping secrets out of an iOS app and AI coding sessions](/blogs/keep-secrets-out-of-ios-app-ai-coding-agents).
- **Treat sub-agent reports as model output.** A report can be wrong, and it can carry text from web pages it read. Verify before acting on it.
- **Approve exact commands, not categories.** When you allow a blocked action, allow that string once.
- **Give read-only work read-only agents.** The Explore type can't edit files; use it for research.
- **Scope logged-in tools.** If a sub-agent only needs to read App Store Connect, say so in the brief, and prefer read-only keys where the service has them.

## If you use an AI agent for this

- Tell the main agent up front: use sub-agents for parallel side quests, and say so when you start one.
- Ask for a short status line whenever it hands work off, so you know what is running.
- Ask it to save corrections to memory the moment you give them, with the reason.
- Ask for a final report from each sub-agent that lists what it couldn't verify.
- Say what to do when something is blocked: stop and tell you.

## Test it with an agent

```text
Before you start the task: 1) Read MEMORY.md in this project's memory folder and list
the rules that apply to this task. 2) Split the task into the part you'll do yourself
and side quests for sub-agents; for each side quest write the brief (goal, read first,
already known, do not, shared resources, report format) and show it to me before you
launch it. 3) If any action is blocked by a permission check, stop and tell me the exact
command instead of finding another way. Report each step as OK or the exact error. Don't
change anything else.
```

## FAQ

### When should I use sub-agents in Claude Code?

For work that is independent of what the main thread is doing and mostly reading, fetching or working in another tool: research across other repos, reading docs, design in Figma, writing. Keep the code you're changing in the main thread.

### What should go in Claude Code memory files?

Rules and facts that must survive a compaction or a new session: corrections the user gave, expensive lessons, and things not to touch. Add the reason and how to apply it. Never put secrets in memory.

### What happens to my session when Claude Code compacts the context?

The conversation is replaced by a summary of the work and a list of your messages, and memory files load again. The full transcript stays on disk, and the agent can grep it for exact commands or errors.

### What does Claude Code auto mode block?

In this build it blocked reading other repos' env files for key names, deleting every project on the test phone, editing a separate server repo, starting a detached background server, bypassing another tool's approvals, and a risky `rm -rf` with variables. Most actions ran without a prompt.

### How do I approve something auto mode blocked?

Approve that exact command when Claude Code asks. The approval covers that string only, not variations, so the agent can't widen it.

### Can sub-agents share a phone or a Figma file with the main agent?

Yes, but they'll interfere if they use it at the same time. Name the owner of each shared device or file in the brief, and serialize their use.

## Next steps

To run sessions like this from another machine, see [running Claude Code remotely through Cloudflare Tunnel](/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel). For the device-testing side of this build, read [testing an iPhone app from the Mac with a debug API and devicectl](/blogs/test-iphone-app-from-mac-debug-api-devicectl), and for giving agents scoped access to servers, [letting an AI agent control a Coolify server safely](/blogs/ai-agent-control-coolify-server). The app built in this session is [Subclip](subclip:inline-claude-code-build)'s AI Video Editor for iPhone.
