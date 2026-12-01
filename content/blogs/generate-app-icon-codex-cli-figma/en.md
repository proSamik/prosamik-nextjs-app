---
title: How to Generate App Icon Options with Codex CLI and Review Them in Figma
seoTitle: How to Generate App Icons with Codex CLI and Review in Figma
description: Generate iOS app icon options with codex exec and its built-in image tool, edit them in rounds, review them in Figma, then install the winner in Xcode.
category: AI agents
publishedAt: 2026-12-01T02:11:06+05:30
updatedAt: 2026-12-01T02:11:06+05:30
order: 111
readTime: 14 min
primaryKeyword: generate app icon with ai
keywords: [generate app icon with ai, codex cli image generation, codex exec image, app icon ideas ai, ios app icon 1024, ai app icon prompt, codex exec -i image, review app icons figma, appiconset single size, app icon home screen size]
related: [design-app-mockups-figma-ai-agent-mcp, codex-mcp-server-setup, figma-mcp-server-linux-vps-headless, how-to-create-app-store-screenshots-figma]
subclipBlurb: Subclip's AI Video Editor for iPhone wears the sitting-penguin icon from this post, picked from rounds of Codex-generated options reviewed in Figma.
rankizzBlurb: Rankizz tracks whether your app and AI tooling guides rank in Google and get cited by AI search, with a web app, REST API and MCP server.
---

Codex CLI can generate app icon options from a written brief and a reference image, and an agent can lay every option out in Figma for you to compare. After this guide you'll have a repeatable loop: brief, generate with `codex exec`, review in Figma, edit the favourite, check it at home-screen size, install it in Xcode.

This is the loop I used for AI Video Editor by Subclip. Over one afternoon it produced rounds of options lettered A to T: abstract play marks, a penguin mascot in many poses, "Sub" logo variations and finally a penguin sitting behind a curved video timeline, which is the icon the app has now. Claude Code drove Codex and Figma; I picked and corrected.

![The "App icon options" section in Figma: rows of icon candidates, from abstract play marks and early penguins with a headset, through penguins holding a play button or "AI" triangle, six "Sub" logo variations, full-body penguins holding the Sub logo, penguins with the editor on a phone, and the T1 to T3 sitting penguins with a curved timeline, plus a white-background T3W and three rounded 3D layer marks.](https://cdn.prosamik.com/blogs/generate-app-icon-codex-cli-figma/app-icon-options-figma-section-20261201.webp)

## Why generate options instead of one icon

- **You can't describe an icon you haven't seen.** My early briefs were reasonable and the results were still wrong. Seeing ten options at once told me what I wanted ("the 4th one, but with a simple play button").
- **Edits are cheap.** Codex can edit an attached image, so "same penguin, white background" is one more run, not a new design.
- **Figma keeps the history.** Every round stays on the board, so I could go back to an option from three rounds earlier (K became K2, K3 and then the T series).
- **Nothing ships unseen.** My rule for the agent became: always show options in Figma before installing one.

## Quick answer

1. Write the brief in a file (`BRIEF.md`): what to draw, exact file names, 1024 x 1024, full-bleed square, no transparency, and a list of things that are not allowed.
2. Run `codex exec --skip-git-repo-check -s workspace-write "Read BRIEF.md and do exactly what it says." -i reference.png < /dev/null`. Prompt before `-i`, and stdin closed.
3. Check each PNG with `sips` (1024 wide, `hasAlpha: no`) and look at it.
4. Put every option in one Figma section as 450 x 450 image frames with captions, using `set_image_fill` with the local path.
5. Pick one, edit it in another Codex run with the favourite attached, and check it at 60 to 180 px.
6. Copy the winner to `AppIcon.appiconset/AppIcon-1024.png` and rebuild.

## What I ran this on

| Item | Value |
|---|---|
| Image generation | Codex CLI 0.172 (`codex exec`), its built-in image generation tool (no `OPENAI_API_KEY` needed for the built-in tool) |
| Driver | Claude Code, running Codex in the background and placing results in Figma |
| Figma | Talk to Figma MCP and plugin, one "App icon options" section |
| App | SwiftUI iPhone app, asset catalog with a single 1024 x 1024 app icon |
| Brand | Cyan `#26C9D6`, navy `#153592`, white, and a penguin mascot from the website's 404 page |

## Step 1: Write the brief as a file

Long prompts on the command line break on quotes and get cut off in logs. I wrote each round's brief to a file in the output folder and told Codex to follow it. The first penguin round looked like this (shortened):

```text
Design 4 iOS app icon options for "AI Video Editor by Subclip" using the SAME mascot
and art style as the attached penguin-404.png: cute soft-3D cartoon penguin, navy back,
white face and belly, orange beak and feet. Must NOT look like Linux Tux.
Use your built-in image_gen tool. Save each as an exact 1024x1024 PNG, full-bleed
square (no rounded corners, no transparency), in this directory.
STRICT: NO headset, NO stars, NO sparkles, NO text. Show "AI" through the ideas below.
Bold simple composition readable at 60px, penguin large and centered.
1. icon-k-penguin-phone-timeline.png: penguin holding a phone showing a tiny timeline.
2. icon-l-penguin-ai-glasses.png: penguin with round glasses whose lenses glow cyan.
3. icon-m-penguin-talk-bubble.png: penguin with a speech bubble holding a play triangle.
4. icon-n-penguin-neural-play.png: penguin next to a play triangle made of nodes.
Do not stop until all 4 PNG files exist. Then list them.
```

What made briefs work:

- **Exact file names**, so the agent can wait for them and place them without guessing.
- **"Full-bleed square, no rounded corners, no transparency."** iOS masks the corners itself, and App Store icons can't have an alpha channel.
- **A "STRICT" list of banned things.** Each item on it is a correction I gave in an earlier round.
- **"Readable at 60px".** It pushes the model toward big, simple shapes.
- **"Do not stop until the files exist".** Without it, a run sometimes ended after describing the plan.

## Step 2: Run codex exec without the two traps

This is the command that worked, from the folder with the brief and the reference image:

```bash
codex exec --skip-git-repo-check -s workspace-write -C "$PWD" \
  "Read BRIEF.md in the current directory and do exactly what it says. penguin-404.png is attached." \
  -i penguin-404.png < /dev/null > codex.log 2>&1
```

I hit two traps on the way:

| Symptom | Cause | Fix |
|---|---|---|
| Codex exits at once with `Reading prompt from stdin...` and `No prompt provided via stdin.` | `-i` takes a list of files (`-i, --image <FILE>...`). With `-i ref.png "prompt"`, the prompt was read as a second image, so Codex had no prompt | Put the prompt before `-i` |
| The run sits forever after `Reading additional input from stdin...`, no images appear | Run in the background, `codex exec` waited for more input on stdin | Close stdin with `< /dev/null` |

Then wait for the files instead of guessing a time:

```bash
until [ $(ls icon-*.png 2>/dev/null | wc -l) -ge 4 ] || ! pgrep -f "codex exec" >/dev/null; do sleep 8; done
for f in icon-*.png; do sips -g pixelWidth -g hasAlpha "$f" | tail -2; done
```

You should see `pixelWidth: 1024` and `hasAlpha: no` for each file. If an image has an alpha channel, ask for a regeneration with "no transparency", or flatten it onto the background colour.

The logs also showed MCP errors at Codex startup (servers in my Codex config that need sign-in). They didn't affect image generation, but a lean Codex config makes the log easier to read.

## Step 3: Edit the favourite instead of starting over

When I picked an option, the next brief attached that image and changed one thing. This kept the character and style stable across rounds:

```text
Edit the attached icon-n-penguin-neural-play.png with your built-in image_gen tool and
save the result as icon-n2-penguin-play.png (exact 1024x1024 PNG, full-bleed square,
no rounded corners, no transparency).
Keep EVERYTHING the same (same penguin, pose, lighting, cyan background, composition,
size and position) except the object the penguin is holding: replace the neural-network
triangle with a simple, solid, rounded PLAY BUTTON triangle. No nodes, no lines, no stars.
```

"Keep everything the same except" is the key phrase. My rounds, in order, with what I said:

| Round | What it tried | My feedback |
|---|---|---|
| A to D | Abstract play marks and a first mascot | D installed for a while |
| I | Penguin with a headset | "Don't use headset" |
| K to N | Penguin with a phone, glasses, speech bubble, neural play button | "I like the 4th, but use a simple play button" |
| N2 to N6 | Simple play button, "AI" inside it, centered, white and gradient backgrounds | "Penguin to the center, looking at the camera"; "use white background" |
| S1 to S6 | The "Sub" logo without a penguin | "Show other options than the penguin" |
| P1 to P3 | Full-body penguin holding the Sub logo | Kept as options |
| K2, K3 | Back to K, with the real editor on the phone screen | "Use this image but with our editor interface" |
| T1 to T3 | Penguin sitting behind a curved timeline, from a thumbnail I liked | T3 installed |
| T3W | T3 on white | Kept as an option |

Two rules came out of this. Never use stars or sparkles to say "AI" (they look like every other AI app). And always show the image before it goes into the app.

## Step 4: Lay every round out in Figma

A grid of options beats a folder of files. I had Claude Code place every round in one Figma section through the Talk to Figma MCP, one row per round:

- 450 x 450 frames, 600 px apart, rows 700 px apart.
- Each frame filled with `set_image_fill` and a local `imagePath`; no base64 needed.
- A caption under each ("T3 Timeline, close crop") and a row title ("Full penguin holding Sub logo"), Inter 28.
- Corner radius on abstract marks to preview the iOS mask; none on the penguin images.
- After each row, export the section at 0.25 scale and look at it.

One rule matters more than the layout: **the agent never moves the section**. I placed it by hand, so new rows go below the last one and the section only grows taller. I learned that after an agent repositioned it once. How the agent works in Figma in general is in [designing app mockups in Figma with an AI agent](/blogs/design-app-mockups-figma-ai-agent-mcp).

## Step 5: Check the icon at home-screen size

A 1024 px image hides problems that show up at 60 px. I didn't check this during the session; I made the comparison below while writing this post, with ImageMagick and the iOS-style rounded mask:

```bash
mk() { magick "$1" -alpha set -resize ${2}x${2} \( -size ${2}x${2} xc:none -fill white \
  -draw "roundrectangle 0,0,$(($2-1)),$(($2-1)),$(($2*225/1000)),$(($2*225/1000))" \) \
  -compose DstIn -composite "$3"; }
for s in 180 120 60; do mk sit-c.png $s t3-$s.png; done
```

![The final candidates at 180, 120 and 60 pixels on a light and a dark background: K3 (penguin with a phone), T1, T2, T3 (installed) and T3W. At 60 pixels the penguin's face and the coloured timeline bars of T1 and T3 still read, while the phone screen in K3 turns into noise.](https://cdn.prosamik.com/blogs/generate-app-icon-codex-cli-figma/icon-size-check-light-dark-20261201.webp)

What it shows: the T designs keep a readable face and coloured bars at 60 px, while the phone screen in K3 becomes a smudge. T3's closer crop makes the face the largest, which is why it reads best. T3W's white background disappears against a light home screen. Do this check before you pick, not after.

## Step 6: Install the winner

Recent Xcode versions accept a single 1024 x 1024 app icon and generate the smaller sizes. My `Contents.json` has one entry:

```json
{"images":[{"filename":"AppIcon-1024.png","idiom":"universal","platform":"ios","size":"1024x1024"}],
 "info":{"author":"xcode","version":1}}
```

Installing is a copy, with a backup of the old icon:

```bash
cd Sources/Assets.xcassets/AppIcon.appiconset
cp AppIcon-1024.png ../../../mockups/icons/previous-installed-icon.png
cp ../../../mockups/icons/v7/sit-c.png AppIcon-1024.png
sips -g hasAlpha -g pixelWidth AppIcon-1024.png   # hasAlpha: no, pixelWidth: 1024
```

I also put a 256 px copy in a separate image set (`sips -Z 256`) for the logo inside the app's header, so the in-app mascot matches the home screen. Rebuild and install, and the new icon shows on the device. If it doesn't, delete the app from the phone once; the home screen caches icons.

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `No prompt provided via stdin.` | Prompt placed after `-i`, read as an image | Prompt first, then `-i file.png` |
| Run hangs at `Reading additional input from stdin...` | stdin left open | Add `< /dev/null` |
| Fewer files than asked for | The run stopped after one or two images | Add "Do not stop until all N files exist" and wait on the file count |
| `hasAlpha: yes` | Transparent background | Ask for "no transparency", or flatten onto the background colour |
| Stars or sparkles keep appearing | The model's default way to say "AI" | List them under STRICT in every brief |
| The character changes between rounds | New prompt without the reference | Attach the favourite with `-i` and say "keep everything the same except" |
| Old icon still shows on the phone | Home screen icon cache | Delete and reinstall the app |

## Security

- **Don't attach private images to a cloud model.** References go to the image service. Use brand assets you own, not photos of people.
- **Leave out other companies' logos.** My timeline idea came from a thumbnail with editor-brand logos on it. The brief said to take only the layout. App Review and trademark law both care.
- **Run Codex in a narrow sandbox.** `-s workspace-write` with `-C` set to the icons folder keeps it from writing elsewhere. Don't use bypass flags for image jobs.
- **Keep the previous icon.** Back it up before every install so you can roll back in one copy.

## If you use an AI agent for this

- Have it write the brief to a file and show you the file before running Codex.
- Make it place every option in Figma and wait for your choice. Installing an icon you haven't seen is a waste of a build.
- Give it the banned list from your earlier feedback each round.
- Tell it the Figma section's position is yours, so it only adds rows and grows the height.
- Ask it to check size, alpha and the 60 px preview before reporting.

## Test it with an agent

```text
In the folder icons/test, write BRIEF.md asking for 2 iOS app icon options for my app
(1024x1024 PNG, full-bleed square, no transparency, no text, no stars or sparkles,
readable at 60px), saved as test-a.png and test-b.png. Show me the brief. Then run
codex exec with the prompt before any -i flag and with < /dev/null, wait until both
files exist, and report each file's pixelWidth and hasAlpha from sips. Don't install
anything. Report each step as OK or the exact error.
```

## FAQ

### Can Codex CLI generate images?

Yes. `codex exec` can use Codex's built-in image generation tool. In my setup it needed no separate API key, and it can also edit an image you attach with `-i`.

### Why does codex exec say "No prompt provided via stdin"?

The prompt came after `-i`. That flag takes a list of files, so the prompt was read as another image. Put the prompt first.

### Why does codex exec hang in a script?

It waits for input on stdin. Add `< /dev/null` to the command when you run it in the background or from another agent.

### What size should an AI-generated iOS app icon be?

1024 x 1024 pixels, square, with no rounded corners and no transparency. iOS applies the rounded mask, and current Xcode makes the smaller sizes from the single image.

### How do I review app icon options with my team?

Put every option in one Figma section with captions, one row per round. People can compare them side by side and comment, and the history of rounds stays visible.

### How do I make an AI icon readable on the home screen?

Ask for big, simple shapes "readable at 60px", then actually preview it at 60 to 180 px with the rounded mask on light and dark backgrounds before you choose.

## Next steps

For the rest of the design work in the same file, read [designing app mockups in Figma with an AI agent](/blogs/design-app-mockups-figma-ai-agent-mcp). To use Codex with other tools, see [adding an MCP server to Codex CLI](/blogs/codex-mcp-server-setup), and for store images, [creating App Store screenshots in Figma](/blogs/how-to-create-app-store-screenshots-figma). The penguin lives on [Subclip](subclip:inline-app-icon)'s AI Video Editor for iPhone.
