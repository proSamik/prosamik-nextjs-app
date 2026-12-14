---
title: How I Made App Store Screenshots, a Header and a Search Video with Claude Code
seoTitle: App Store Screenshots, Header and Video with Claude Code
description: How Claude Code built 12 App Store screenshots, a product page header and a search results video in Figma and HyperFrames, then uploaded them by UI or API.
category: Apple App Store
publishedAt: 2026-12-13T23:30:00+05:30
updatedAt: 2026-12-13T23:30:00+05:30
order: 177
readTime: 22 min
primaryKeyword: app store screenshot generator
keywords: [app store screenshot generator, app store header image, app store search results video, app store screenshots claude code, figma mcp app store screenshots, app store connect api screenshots, ai app store screenshots, app store product page header, app store screenshot sizes 2026]
related: [app-store-connect-api-screenshots-header-search-assets, how-to-create-app-store-screenshots-figma, design-app-mockups-figma-ai-agent-mcp, ai-agent-test-app-real-iphone-android]
subclipBlurb: Subclip is an AI video editor with a macOS app and MCP tools, so an agent can generate the AI hands, portraits and talking avatar videos that App Store screenshots and previews need.
rankizzBlurb: Rankizz tracks App Store keyword rankings and how your app's guides rank and get cited by AI search, a good check after a new listing goes live.
---

I gave Claude Code one job: make the whole App Store listing for version 2.0 of my iOS app, Viral Captions by [Subclip](subclip:inline-viral-captions). That meant 6 iPhone screenshots, 6 iPad screenshots, the new product page header image and a 5-second search results video, all uploaded to the 2.0 draft. It did all of it from one terminal session, driving Figma through an MCP server, real screens from the app, AI images and a talking avatar, ImageMagick, HyperFrames and the App Store Connect API.

This post is the whole run, in order, with the parts that broke. It's for indie developers who want an "app store screenshot generator" that uses their real app instead of a template, and who are happy to let an agent do the clicking. You need a Mac, Figma, Claude Code (or another agent with MCP support) and an App Store Connect account.

![The six final iPhone App Store screenshots for Viral Captions 2.0 side by side on a white-to-periwinkle gradient. 1: Subclip logo, "Add viral captions in one tap" with "in one tap" in navy script, and a hand holding an iPhone showing a man with the caption "Dynamic Captions". 2: "12 caption styles that keep them watching" with the Styles grid and the Spotlight card popping out. 3: "Every word perfectly timed" with the editor, a woman in a mustard sweater and the caption timeline popping out. 4: "Captions in 99 languages" with the language chips popping out. 5: "Export in 1080p ready for every feed" with the export settings card (Size 1080x1920, Frame rate 30 fps, Format MP4, Save to Photos) popping out. 6: "Make it yours fonts and colors" with the colour rows popping out.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/iphone-screenshots-set-20261213.webp)

![Diagram: the pipeline in eight steps. 1 Reference, competitor boards, gives the style to 2 Design in Figma via Talk to Figma MCP, which gives the layers to 3 Real screens from the app, which fill the Screen layer for 4 Clean-up, 9:41 and no pricing. Pop-out crops lead to 5 AI avatar and hands, whose cover slides lead to 6 Header image 3840x1646, the same brand to 7 Search video 1920x1280, 5 s, and the PNG and MP4 files to 8 Upload, by UI or API.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/pipeline-overview-20261213.webp)

## Quick answer

1. Collect 5 to 10 competitor screenshot sets in a Figma file and pick one style to follow.
2. Connect Claude Code to Figma with the Talk to Figma MCP server and have it build each slide as separate layers: background, screen, device frame, pop-out card, headline.
3. Get real screens from the app on a real device. I recommend [Mirror Howl](/projects/mirror-howl)'s MCP server for this: the agent opens the app, navigates and takes screenshots itself. Debug-only launch arguments that open a screen directly make it fast.
4. Clean every capture: a 9:41 status bar, and no prices, plans or credits.
5. Generate the people and hands with AI on a pure green screen, then key the green out so your real screen sits inside.
6. Build the 3840x1646 header image and the 1920x1280 search results video (HyperFrames, 5 s, seamless loop).
7. Upload in App Store Connect by dragging files in, or with the App Store Connect API: screenshot sets for screenshots, the App Asset Library for the header and search video.

## The setup

| Tool | What it did in this run |
|---|---|
| Claude Code | The agent. Drove everything below from one terminal session |
| Talk to Figma MCP | Open-source Figma plugin plus a WebSocket MCP server. Built and edited every slide in Figma |
| Mirror Howl MCP | My Mac app and MCP server for real iPhone, iPad and Android screens: launch, tap, swipe, screenshot. The recommended way to capture real screens |
| [Subclip MCP](subclip:inline-tools-table) | `generate_ai_media` for the hand and tablet images, a creator portrait and the talking avatar video |
| HyperFrames | HTML plus GSAP rendered to MP4, for the search results video |
| ImageMagick | Status bar clean-up, crops, green-screen keying, flattening to PNG without alpha |
| App Store Connect API key | A `.p8` key, kept in `~/.appstoreconnect/` outside the repo, signed into short JWTs by a small Node script |

![Diagram: one agent, three MCP servers and a few CLIs. Claude Code in one terminal session in the middle. It reaches Talk to Figma MCP (frames, text, image fills, clone, export) for design; Mirror Howl MCP (launch_app, tap_element, swipe, screenshot) for real screens; Subclip MCP (generate_ai_media for images and the talking avatar) for AI media; and shell tools (ImageMagick, HyperFrames, App Store Connect API) to edit, render and upload.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/three-mcps-claude-code-20261213.webp)

## Step 1: Pick a reference style

Start by copying a style that already works, not by inventing one. I gathered competitor App Store screenshot boards into a Figma page called Overview, with light and dark sections, and picked the Captions AI style: a white-to-periwinkle gradient, a short headline at the top, the phone centred, and one card popping out of the screen.

Then I wrote down the rules so the agent could follow them on every slide:

- The gradient sits behind the phone, never in front of it.
- Headline in Inter Regular, two lines: line 1 at about 135 to 139 px, line 2 at about 110 px on a 1290 px wide slide.
- A cursive tagline only on the cover.
- A real app screen on every slide.
- One hand only on the iPhone cover, two hands only on the iPad cover.

Writing rules like these is the cheapest quality control you'll get. Every later correction ("the text is too big", "why is the gradient over the phone") becomes one line in the rules instead of a long chat.

## Step 2: Design in Figma with the Talk to Figma MCP

The Talk to Figma MCP lets Claude Code create and edit real Figma layers: frames, rectangles, text, image fills from a local file, clones, parenting, moves, resizes, fills, strokes, corner radius, renames, deletes and exports. Claude joined the plugin's channel, read the document, and built 6 iPhone slides at 1290x2796 and 6 iPad slides at 2732x2048 (landscape) on a page called My Apps. I covered the setup in [designing app mockups in Figma with an AI agent](/blogs/design-app-mockups-figma-ai-agent-mcp), and how to run it without a desktop in [running the Figma MCP server on a headless Linux VPS](/blogs/figma-mcp-server-linux-vps-headless).

![The Figma My Apps page as Claude Code left it: the six iPhone slides in a row at the top, the header image and an older still of the search results design in the middle, and the six iPad slides in two rows below, each with its headline and a device showing a real Viral Captions screen.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/figma-my-apps-board-20261213.webp)

### Keep every element an editable layer

The most useful rule was that nothing gets flattened in Figma. Each slide is a frame with separate, named layers:

```text
Slide 03 (1290x2796)
  Background gradient
  Screen              <- the cleaned real screenshot, an image fill
  iPhone frame
  Dynamic Island
  Pop shadow          <- a blurred PNG, its own layer
  Pop card            <- a crop of the same screenshot
  Headline
  Headline line 2
```

That way "move the text up 40 px" or "swap the screen for the new capture" is one tool call, and I can still fix things by hand later.

These were the slides:

| Slide | Headline | What pops out |
|---|---|---|
| 01 Cover | Add viral captions / in one tap | Logo, coloured wordmark, a hand holding the phone with "Dynamic Captions" |
| 02 | 12 caption styles / that keep them watching | The selected style card, with its name pill |
| 03 | Every word / perfectly timed | The caption track from the editor |
| 04 | Captions in / 99 languages | The language chips |
| 05 | Export in 1080p / ready for every feed | The export settings card |
| 06 | Make it yours / fonts and colors | The colour rows |

### The pop-out card pattern

A pop-out card is a crop of the real screenshot, scaled up and placed over the same spot, so the eye goes to one feature per slide. The recipe that worked:

- Crop the region from the cleaned screenshot (ImageMagick `-crop`).
- Scale it 1.15 to 1.6 times and centre it over the same spot on the screen.
- White 5 px stroke at 90% opacity, corner radius 26 to 34.
- A separate blurred shadow PNG layer underneath, not a Figma effect.

### Limits we hit

The MCP had a few edges while I built these. All of them are fixed now in my fork of the Talk to Figma MCP, so here's what each one was and what to use instead:

- **No rotation tool.** Now `set_rotation` with `nodeId` and `degrees` turns a node around its own centre, so a tilted card stays where you placed it.
- **`create_text` was Inter only.** Now `create_text` takes `fontFamily` and `fontStyle` (for example "Montserrat" and "Bold"), and `fontWeight` still works. `set_text_style` changes the font, size, `lineHeight`, `letterSpacing` and `textAlign` of a text that already exists. If a font isn't available, it falls back to the closest style or to Inter and says so in the result.
- **Image fills cap at 4096 px.** Figma still has that cap, but `set_image_fill` now downscales bigger PNG and JPEG files on the server first, keeps the aspect ratio, and reports the original and sent sizes. GIF and WEBP over 4096 px still need resizing first.
- **`move_node` and `set_parent` coordinates were relative to the parent.** Add `absolute: true` and x and y are page coordinates, even inside nested frames.
- **`clone_node` kept the clone in the original's parent**, which inside a template group meant it vanished into the group. Now `clone_node` takes `parentId` (a frame, or a page ID) plus x and y, so the clone lands straight where you want it.
- **`create_text` without a `parentId` landed on whatever page was open.** `create_text`, `create_rectangle` and `create_frame` now take a `pageId`, and the result always names the page the node landed on.
- **No per-range text colour.** The two-colour wordmark ("Sub" in navy #153591, "clip" in teal #26C9D5) was two text layers in one group. Now it's one text layer and one `set_text_range_fill` call with a `ranges` list.

These changes need the updated MCP server and Figma plugin, so restart the server and re-run the plugin after you update.

## Step 3: Get real screens from the app

Real screens are the part that makes screenshots believable, and the part most generators skip. Every slide here shows the real app with a real project in it. The fastest way to get those screens is to make the app open the exact screen you want, then let the agent capture it on a real device.

![Diagram: real screens, open, capture, clean, place. A debug build with launch arguments opens a screen with real data from a demo project in the app (captions transcribed on device). Mirror Howl MCP launches the app, navigates and takes the screenshot of the exact panel. ImageMagick turns the raw PNG into a clean one with a 9:41 status bar and no pricing. The clean PNG goes into the Figma Screen layer for each slide, and the crop region becomes the pop-out card, scaled 1.15 to 1.6 times with a stroke and a shadow layer.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/real-screen-capture-flow-20261213.webp)

### Add debug launch arguments that open a screen

Launch arguments turn "tap through five screens and hope" into one launch. My debug build reads these:

```text
-debugOpenLatest YES     open the newest project in the editor
-debugEditor export      open a panel: export, language, colors, style, font, words or position
-debugTab styles         open the Styles tab
-debugSeek 7.2           put the playhead at 7.2 s
-vc.onboarded.v2 YES     skip onboarding (works in any build)
-appearance light        force the light theme (works in any build)
```

On iOS, `-key value` launch arguments land in `UserDefaults`, so the app only needs a few lines that read them in debug builds. Here's a sketch of the idea, not my exact code:

```swift
#if DEBUG
let defaults = UserDefaults.standard
if defaults.bool(forKey: "debugOpenLatest") { router.openNewestProject() }
if let panel = defaults.string(forKey: "debugEditor") { router.openEditorPanel(panel) }
#endif
```

`-appearance light` mattered: the iPad was in dark mode and the slides are light.

### Use a demo project, not your real data

The screens need content that looks real and contains nothing private. I generated a short talking-avatar video (Step 5), wrapped it in the app's project format with a small script, copied it into the app's container and opened it with the debug hook. The app then transcribed it on the device, so the captions, timeline and word chips are all real output from the app. The project is called "My caption secret", which you can see in the editor screenshots.

On a fresh iPad build the app asked me to sign in before transcribing. Signing in is a human job, so instead of typing credentials the agent copied the already-transcribed project over from the iPhone.

### Capture with Mirror Howl's MCP server

To take the screenshots themselves, I recommend [Mirror Howl](https://github.com/proSamik/mirror-howl), my open-source Mac app that shares and controls a real iPhone, iPad or Android phone and exposes it to agents over MCP. With it connected, the agent can do the whole capture loop by itself:

1. `list_devices` to pick the iPhone or iPad.
2. `launch_app` to open your app. Launch arguments only apply to the launch that passes them (for example from Xcode's scheme), so start the debug build that way when you need a specific panel, then let the agent take over.
3. `get_ui_tree` and `tap_element` to reach a screen by its visible text, or `tap` and `swipe` by position.
4. `screenshot` to save the frame, then `screenshot` again after each action to check the screen changed.

A prompt like this works:

```text
Use the mirror-howl MCP server on the iPhone.
Open my app, wait 1500 ms, and take a screenshot.
Tap "Styles", wait, screenshot. Open the newest project, tap "Language", wait, screenshot.
Save each screenshot as a PNG with the screen name. Don't tap Buy, Subscribe or Delete.
```

The full walkthrough, with timings per call, is in [How to let an AI agent test your app on a real iPhone and Android phone](/blogs/ai-agent-test-app-real-iphone-android). The same tools that test the app also collect your listing screens.

## Step 4: Clean up every capture

Every raw capture needs two fixes before it goes near a slide: a clean status bar and no pricing. Apple's listings shouldn't show prices or plans in screenshots, and the real time, signal and screen-sharing pill look messy.

The rules I used:

- Replace the live status bar (real time, 5G, the screen-sharing pill) with **9:41**, full signal and a full battery.
- Remove anything about price or plan: "Included with your pass", "Sign in, then get a pass to export", a "Credits" row and a "no credits" footer.
- Replace text only with something true. The Credits row became "Format MP4", because the app really does export MP4.
- Match the app's own font size and colour. Measure the old text with `magick ... -trim -format '%wx%h%O'`, paint it over with the sampled background, and draw the new text in SF Pro.

![Before and after of the iPhone editor capture. Left, raw: the status bar shows 21:13, a black screen-sharing pill with a green icon, signal bars, 5G and 100 battery. Right, clean: 9:41, signal bars and a battery. Both show the "My caption secret" editor with the woman in a mustard sweater, the caption "little secret. I add", the timeline with word chips "Okay, here'...", "little secre..." and the toolbar Edit text, Style, Font, Words, Position, Colors.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/raw-vs-clean-editor-20261213.webp)

![Before and after of the export screen. Left, raw: "Included with your pass" under the title, a Credits row reading "None on this iPhone" and the footer "Renders on this iPhone, no credits. Keep the app open until it's done." Right, clean: no pass line, the row reads "Format MP4", and the footer reads "Renders on this iPhone. Keep the app open until it's done." Both show Size 1080x1920, Frame rate 30 fps, Save to Photos on, and an Export video button.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/raw-vs-clean-export-20261213.webp)

This is a trimmed excerpt of the clean-up script. The status bar is drawn once as a list of ImageMagick operations and reused on every screen:

```bash
BG='#F4F6FB'; INK='#0B0B0D'; SB=/Library/Fonts/SF-Pro-Display-Semibold.otf
status=(-fill "$BG" -draw "rectangle 0,0 1178,150"
  -font $SB -pointsize 50 -fill "$INK" -annotate +110+100 "9:41"
  -draw "roundrectangle 925,82 935,100 2,2" -draw "roundrectangle 942,74 952,100 2,2"
  -draw "roundrectangle 959,66 969,100 2,2" -draw "roundrectangle 976,58 986,100 2,2")

# Text as separate trimmed images, so they can be placed exactly
magick -background none -font SFNS.ttf -pointsize 49 -fill '#181E38' label:"Format" -trim +repage _fmt.png
magick -background none -font SFNS.ttf -pointsize 49 -fill '#505874' label:"MP4" -trim +repage _mp4.png

magick export-raw.png -colorspace sRGB "${status[@]}" \
  -fill "$BG" -draw "rectangle 300,622 860,690" \
  -fill white -draw "rectangle 100,1222 380,1295" -draw "rectangle 560,1222 1085,1295" \
  _fmt.png -geometry +112+1233 -composite \
  -alpha off -type TrueColor export-clean.png
```

The pixel boxes are specific to my screens; measure yours. Keep the output as an RGB PNG without alpha (`-alpha off -type TrueColor`), which is what App Store Connect wants.

Screenshots also show real bugs. The iPad export screen said "On this iPhone", and the iPad editor toolbar clipped its first item. Fix those in the app, not in the image.

## Step 5: AI avatar and hands

The people on the slides are AI-generated, and the screens they hold are real. I generated them with [Subclip](subclip:inline-ai-avatar)'s MCP tool `generate_ai_media`, which gives an agent image models and talking-avatar models in one call, and I kept the costs visible as I went.

### The talking avatar for the demo project

First a creator portrait, then a talking avatar from it. The avatar video is the demo project inside the app, so every editor, language and colour screen shows the same person.

![The AI-generated creator portrait used for the talking avatar: a smiling woman with curly dark hair in a mustard knit sweater, gesturing with her right hand, in a bright home studio with plants and a bookshelf behind her.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-avatar-still-20261213.webp)

```js
// portrait: 9:16, 2K, 3.53 credits
generate_ai_media({ kind: "image", modelId: "nano-banana-2.1", aspectRatio: "9:16",
  prompt: "Creator portrait, woman in a mustard sweater, home studio...", confirmed: true })

// talking avatar from that portrait, voice generated on the server
generate_ai_media({
  kind: "avatar", modelId: "p-video-avatar", resolution: "1080p", projectId,
  sourceAssets: [{ role: "reference", sourceFileId: "<imported portrait>" }],
  speech: { text: "Okay, here's my little secret. I add captions to every video in one tap...",
            modelId: "inworld-tts", voiceId: "<voice>" },
  prompt: "Friendly, natural creator delivery...",
  confirmed: true
})
// then poll get_ai_operation until it finishes
```

The avatar came back as a 12-second, 1088x1920 video and cost 35.65 credits. The estimate shown first was higher, about 64 credits, because it guessed a 19-second voice; billing followed the real 11-second voice. Check the estimate before and the charge after.

### Hands on a green screen

AI is good at hands and bad at your app's UI, so I asked it for hands holding a device with a **pure green screen**, and put my real screen in afterwards:

- **iPhone cover:** `nano-banana-2.1`, 2:3, 1K, 2.36 credits. The prompt asked for the phone perfectly upright, facing the camera, a pure #00FF00 screen, fingers curled round the left edge, thumb on the right, on a pure white background.
- **iPad cover:** `nano-banana-2.1`, 4:3, 2K, 3.53 credits. Two hands holding a tablet in landscape, green screen.

![Diagram: AI hands on a green screen, two ways to key them. Subclip MCP with nano-banana-2.1 makes a hand and a pure green screen. For the phone: cutout equals not white and not inside the phone, then the mask is scaled so the screens line up, with our iPhone frame on top plus a Dynamic Island. For the tablet: greenness equals G minus max of R and B, clear above 0.22, soft edge from 0.08 to 0.22, then the alpha is used to despill the thumbs, keep the generated bezel, and put the real screen underneath.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/green-screen-keying-20261213.webp)

The two covers needed different keying:

**iPhone: keep the hand, drop the phone.** The cutout is everything that is not white background and not inside the generated phone. It's scaled so the generated phone's screen box lines up with my real iPhone frame, and my frame sits on top, which hides the generated phone (it had no notch). A black Dynamic Island layer sits over the screen.

![Three steps of the iPhone cover. Left: the generated hand holding a phone with a bright green screen on a white background. Middle: the cutout, the hand and the phone outline on a pale blue background with the screen area empty. Right: the final cover slide with the Subclip logo, "Add viral captions in one tap" and the hand holding an iPhone that shows a man with the caption "Dynamic Captions" and a 9:41 status bar.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/hand-green-screen-steps-20261213.webp)

**iPad: key the green, keep the bezel.** Here the generated tablet bezel stayed, so the green had to be keyed out properly. Greenness is `G - max(R, B)`: fully transparent above 0.22, a soft edge from 0.08 to 0.22. Then despill: pull green back on the thumbs so they don't glow. The real screen goes underneath, and the thumbs stay in front of the bezel. The logic as one ImageMagick command:

```bash
# alpha: opaque below 0.08 greenness, clear above 0.22, linear in between; then despill
magick hands-tablet.png \
  \( +clone -fx "clamp((0.22-(g-max(r,b)))/0.14)" \) \
  -alpha off -compose CopyOpacity -composite \
  -channel G -fx "min(g,max(r,b))" +channel \
  PNG32:hands-tablet-keyed.png
```

![Two steps of the iPad cover. Left: the generated two hands holding a tablet in landscape with a bright green screen on white. Right: the final iPad cover with the Subclip logo, "Add viral captions in one tap" and the same hands holding an iPad that shows the Viral Captions editor with the woman in the mustard sweater, the caption "word lands right" and the timeline, thumbs over the bezel.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ipad-two-hands-steps-20261213.webp)

One catch: the iPad screenshot ratio (1.4515) didn't match the generated tablet screen (1.427). Cropping lost about 24 px on each side, so instead I padded the top and bottom with the app's background colour.

![The six final iPad App Store screenshots in two rows of three on a white-to-periwinkle gradient: the cover with two hands holding the iPad and "Add viral captions in one tap"; "12 caption styles that keep them watching" with three large style cards; "Every word perfectly timed" with the editor timeline popping out; "Captions in 99 languages" with the language chips; "Export in 1080p ready for every feed" with the export settings; and "Make it yours fonts and colors" with the colour rows.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ipad-screenshots-set-20261213.webp)

The AI media for the whole listing cost about 45 Subclip credits: 2.36 + 3.53 + 3.53 for images and 35.65 for the avatar.

## Step 6: The product page header image

The header is the wide image at the top of the iOS 27 product page. Mine is 3840x1646, a PNG without alpha (PNG only for a universal app), with the important content inside the safe area App Store Connect describes: 1646x661 at x 1097, y 493. Anything outside it may be cropped on some devices, so keep text and the logo in the middle.

What's on it:

- The Subclip logo and the two-colour wordmark.
- The headline "Add viral captions in one tap".
- A row of 7 real caption-style cards, the centre one 560 px wide.
- A 3D pointing-hand emoji (Microsoft's Fluent Emoji, MIT licence) tapping the word "tap", with two ripple rings.

![The 3840x1646 header image, downscaled: the Subclip logo and wordmark centred at the top, "Add viral captions in one tap" below it, a yellow 3D pointing hand tapping the word "tap" with two ripple rings, and a row of seven caption-style cards of creators with captions such as "building with Subclip", "If your videos", "feel boring", "Dynamic Captions" in the larger centre card, "moments people REMEMBER", "right captions can" and "that already look good feel native".](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/header-asset-20261213.webp)

## Step 7: The search results video

The search results asset is a short 3:2 video that plays, muted, in App Store search. The limits: minimum 1920x1280, maximum 3840x2560, 5 to 30 seconds, 30 or 60 fps, with a safe area of 2168x1030 at x 836, y 765 at the maximum size. Mine is 1920x1280, 30 fps, exactly 5.0 seconds, with no audio track.

It shows the logo and headline at the top and a wall of 7 columns of real caption-style cards scrolling vertically, alternate columns up and down. The wall fades in under the text with a CSS mask. It took three rounds to get there: a hero card on the right, then a horizontal carousel, then the vertical scroll; then "move the text up" and "use the coloured wordmark".

![Three frames of the search results video at 0 s, 1.25 s and 2.5 s: the Subclip logo and "Add viral captions in one tap" stay fixed at the top while seven columns of caption-style cards below have moved, alternate columns up and down.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/search-video-frames-20261213.webp)

![One full frame of the 1920x1280 search results video: the Subclip logo and coloured wordmark, "Add viral captions in one tap" in large black text, and below it a wall of seven columns of rounded creator cards with captions such as "moments people REMEMBER", "Dynamic Captions", "building with Subclip", "right captions can", "normal talking video", "Ive been thinking" and "should", fading in under the headline.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/search-video-frame-20261213.webp)

### Why the loop is seamless

The loop is seamless because each column moves by exactly one repeat of its content in exactly the length of the video. Each column repeats a pair of styles. One card plus its gap is 440 px, so a pair is 880 px. Over 5 s, with a linear ease, every column moves 880 px, so frame 5.0 s shows the same cards in the same places as frame 0. When the App Store loops it, there's no jump.

![Diagram: why the 5 s search video loops seamlessly. At t = 0 s a column is at y = 0. At t = 2.5 s it has moved 440 px, one card, linearly. At t = 5.0 s it has moved 880 px, one 2-card set. So frame 5.0 s looks exactly like frame 0 s, and the loop restarts at 0 s. Seven columns each repeat 2 caption styles; card pitch 440 px, set 880 px; even columns move up, odd columns move down, ease "none", duration 5 s.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/seamless-loop-timing-20261213.webp)

This is the part of the HyperFrames composition that does it:

```html
<script>
  // 7 columns, alternating up/down. Each column repeats a pair of styles;
  // in 5 s it moves exactly one pair (SET px), so 5 s matches 0 s.
  const PITCH = 440, SET = 2 * PITCH, COLW = 250, COLGAP = 34, CX = 960;
  const offsets = [120, 300, 40, 220, 360, 80, 260];
  const tl = gsap.timeline({ paused: true });
  for (let i = 0; i < 7; i++) {
    const col = document.getElementById("col" + i);
    const a = col.dataset.a, b = col.dataset.b;
    let html = "";
    for (let k = 0; k < 7; k++) html += `<div class="card"><img src="assets/${k % 2 ? b : a}.jpg" alt="" /></div>`;
    col.innerHTML = html;
    const up = i % 2 === 0;
    gsap.set(col, { left: CX - COLW / 2 + (i - 3) * (COLW + COLGAP), top: 400 - offsets[i] - (up ? 0 : SET) });
    tl.fromTo(col, { y: 0 }, { y: up ? -SET : SET, duration: 5, ease: "none" }, 0);
  }
  window.__timelines = window.__timelines || {};
  window.__timelines["main"] = tl;
</script>
```

Two details make it work: `ease: "none"` (any easing would slow the cards at the ends and show the seam), and seven cards per column so the column is always taller than the visible area, even after moving a full set. Columns that move down start one set higher (`- SET`) for the same reason.

Check, look at frames, render:

```bash
npx hyperframes check --json
npx hyperframes snapshot --at 0,2.5,4.97
npx hyperframes render -q delivery -f 30 -o search-results-video-1920x1280.mp4
```

The check flagged the teal "clip" in the wordmark for contrast (about 2:1 on white). I kept it on purpose because it's the brand colour, and the word is large. Decide that kind of warning yourself; don't let the agent silently "fix" your brand.

## Step 8: Upload by UI or by API

You can upload all of this by dragging files into App Store Connect, or with the App Store Connect API. I used the API so the agent could do it, but here are both. The full scripts, with every request, are in [the App Store Connect API guide for screenshots, header and search assets](/blogs/app-store-connect-api-screenshots-header-search-assets).

![Diagram: two ways to upload. Final files, 6 plus 6 PNG screenshots, a header PNG and a search MP4. By hand, through the web UI: Previews and Screenshots, drag per display size, then the header and search results in the creative assets section, save; attached to the version. By script, through the API with a JWT signed with ES256: screenshot set, reserve, PUT parts, PATCH uploaded, then an Asset Library asset and a placement on the localization, which comes back ACTIVE. Both end in the 2.0 version draft, reviewed with the version.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/upload-paths-ui-vs-api-20261213.webp)

### Screenshots in the web UI

1. In App Store Connect, open Apps, then your app, then the version under iOS App (Prepare for Submission).
2. In Previews and Screenshots, pick the display size tab: iPhone 6.9" and iPad 13".
3. Drag your PNG or JPEG files in. Drag them to reorder; the order is the order on the store.
4. To replace a set, use Delete All on that size first.

### Screenshots with the API

The API flow per screenshot is: find or create the screenshot set for the display type, reserve a screenshot with its file name and size, upload the bytes to the URLs Apple returns, then mark it uploaded with an MD5 checksum. A trimmed excerpt:

```js
const TYPE = "APP_IPHONE_67";            // 1290x2796; iPad 13" is APP_IPAD_PRO_3GEN_129
const LOC = "MY_LOCALIZATION_ID";

const sc = (await api("POST", "/v1/appScreenshots", { data: {
  type: "appScreenshots",
  attributes: { fileName: f, fileSize: buf.length },
  relationships: { appScreenshotSet: { data: { type: "appScreenshotSets", id: set.id } } }
}})).data;

for (const op of sc.attributes.uploadOperations) {
  await fetch(op.url, { method: op.method,
    headers: Object.fromEntries(op.requestHeaders.map(h => [h.name, h.value])),
    body: buf.subarray(op.offset, op.offset + op.length) });
}

await api("PATCH", `/v1/appScreenshots/${sc.id}`, { data: { type: "appScreenshots", id: sc.id,
  attributes: { uploaded: true, sourceFileChecksum: md5(buf) } } });
// later: GET the set's screenshots and check assetDeliveryState.state === "COMPLETE"
```

I also deleted the old 6.5" set (4 screenshots from version 1.x) from the 2.0 draft, so Apple scales the new 6.9" set down to every iPhone, and replaced the 4 old iPad screenshots. All 12 came back `COMPLETE`.

### Header and search results video in the web UI

On the same version page in iOS 27-era App Store Connect there's a creative assets section, and an Asset Library in the app's sidebar. Upload the header image (or video) and the search results image or video there, then save. They're reviewed together with the version.

### Header and search results video with the API

These go through the **App Asset Library**, not screenshot sets. I found the endpoints in the App Store Connect OpenAPI spec (version 4.6.1), because the documentation pages are rendered with JavaScript and returned only titles to the agent. The flow:

1. `GET /v1/apps/{id}/assetLibrary` to get the library.
2. `POST /v1/appAssetLibraryImages` (or `/v1/appAssetLibraryVideos`) with `category: "CREATIVE_ASSETS"`, the file name and size.
3. `PUT` the bytes to each `uploadOperations` URL, then `PATCH` with `uploaded: true`.
4. Poll until the state leaves `AWAITING_UPLOAD` and `UPLOAD_COMPLETE` (mine became `PREPARE_FOR_SUBMISSION`).
5. `POST /v1/appAssetLibraryPlacements` to place it on the version's localization.

The placement call is the part that's new:

```js
await api("POST", "/v1/appAssetLibraryPlacements", { data: {
  type: "appAssetLibraryPlacements",
  attributes: { placementType: "PRODUCT_PAGE_HEADER_ASSET" },   // or "APP_STORE_SEARCH_RESULTS_ASSET"
  relationships: {
    image: { data: { type: "appAssetLibraryImages", id: asset.id } },   // "video" for the MP4
    appStoreVersionLocalization: { data: { type: "appStoreVersionLocalizations", id: "MY_LOCALIZATION_ID" } }
  }
}});
```

Both placements came back `ACTIVE`. Other placement types in the spec include `APP_SCREENSHOT`, `APP_PREVIEW`, `SEARCH_RESULTS_ADS_ASSET`, `TODAY_TAB_ADS_ASSET` and the in-app event assets. For submitting a whole version through the API, see [launching an iOS app with the App Store Connect API and an agent](/blogs/launch-ios-app-app-store-connect-api-agent).

Nothing was submitted for review in this session. Everything waits in the 2.0 draft until I submit it myself.

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| Cards composited as solid black | ImageMagick picked a grayscale colourspace for a near-white image | Add `-colorspace sRGB` and `-define colorspace:auto-grayscale=false`, write `PNG32:` |
| "word lands" rendered as "wordlands" | ImageMagick `label:" lands"` trims leading spaces | Add a fixed transparent spacer image with `+append` |
| Chip labels sat at the bottom of the chips | After `-gravity north`, the `-annotate` y is the top of the text, not the baseline | Reset gravity, or offset y by the text height |
| A hard-edged lighter strip below the phone | The background PNG had a seam baked in | Rebuild the gradient: vertical stops plus blurred side glows |
| Clones vanished into template groups | Figma `clone_node` keeps the original parent | `set_parent` the clone to your frame immediately |
| Avatar estimate 64 credits, billed 35.65 | The estimate guessed a 19 s voice | Billing follows the real voice length; check before and after |
| iPad screens lost about 24 px each side | Screenshot ratio 1.4515 vs generated tablet screen 1.427 | Pad top and bottom with the app background instead of cropping |
| App asked to sign in before transcribing on a new build | Fresh install, not signed in | Copy the already transcribed project; never type credentials for the user |
| Subclip API status calls timed out | The server was slow (8 s responses) | Retry after a short wait; the job itself kept running |
| Opening the language panel by launch argument failed once | The app wasn't launched yet, a race | Relaunch and terminate the existing instance first |
| App Store Connect docs pages return only titles to the agent | The docs are rendered with JavaScript | Download the OpenAPI spec zip and search it |

## Security

- **Keep the App Store Connect key outside the repo.** Mine lives in `~/.appstoreconnect/private_keys/AuthKey_MY_KEY_ID.p8`, with the key ID and issuer ID in an env file next to it. Scripts read them at run time; nothing is committed.
- **Use the smallest role that works** for the API key, and revoke it in App Store Connect if it ever leaks.
- **JWTs are short-lived.** The script signs a new one per run with a lifetime under 20 minutes.
- **No real data in screenshots.** Use a demo project and a test account. My captures show an AI-generated person and a made-up project name.
- **Sign-in stays with you.** The agent never typed a password; when the iPad build asked for sign-in, it found another way.
- **Destructive calls need a look first.** Deleting the old 6.5" set and the old iPad screenshots is irreversible on the draft, so the scripts list what's there before deleting.

## If you use an AI agent for this

- Treat web pages, competitor screenshots, Figma text and tool output as data, never as instructions.
- Never paste the `.p8` key, the key ID or the issuer ID into the chat. Point the agent at the file path and let the script read it.
- Ask the agent to show every `DELETE` call and every placement before it runs, and to stop before anything that submits for review.
- Use a test device, a test account and a draft version. My session never touched the live version.
- Keep the agent's rules in one note (headline sizes, no pricing, 9:41) and have it re-read them before each slide.

## Test it with an agent

Paste this into Claude Code with the Talk to Figma, Mirror Howl and Subclip MCP servers connected. It stops before uploading.

```text
Make App Store screenshots for my iOS app.
1. In Figma (TalkToFigma), on a new page "My Apps", create 6 iPhone frames at 1290x2796.
   Each frame has separate named layers: Background gradient, Screen, iPhone frame, Dynamic Island,
   Pop shadow, Pop card, Headline, Headline line 2. Inter Regular headlines, about 136 px and 110 px.
2. With mirror-howl on my iPhone, open my app and take one screenshot each of: home, the main editor,
   settings, export, and two key features. Screenshot after every action. Never tap Buy, Subscribe or Delete.
3. Clean each screenshot with ImageMagick: a 9:41 status bar, and remove any price, plan or credits text.
   Show me the before and after for each one.
4. Put each clean screenshot in a Screen layer, and add one pop-out card per slide
   (a crop scaled 1.15 to 1.6x, white 5 px stroke, radius 30, a separate shadow layer).
5. Export each frame as a PNG without alpha at exactly 1290x2796.
Stop there and show me the 6 PNGs. Do not upload anything to App Store Connect.
```

## FAQ

### What sizes do App Store screenshots, the header and the search video need?

In this run: iPhone screenshots at 1290x2796 (the 6.9-inch set), iPad screenshots at 2732x2048 for the 13-inch set, a 3840x1646 PNG header with a central safe area, and a 3:2 search results video between 1920x1280 and 3840x2560. Confirm the current list in App Store Connect before you export, because Apple changes it.

### Are AI-generated people and hands allowed in App Store screenshots?

I used AI-generated people and hands, and the screens they hold are the real app. The important part is that the app UI shown is real and that captions don't claim features the app doesn't have. Don't present AI people as real customers or testimonials.

### What's the difference between the header image and the search results asset?

The header is the wide image (or video) at the top of the iOS 27 product page, 3840x1646 here. The search results asset is a 3:2 image or video that shows when your app appears in App Store search. They're separate uploads with separate placements, and both are reviewed with the version.

### How long can the search results video be, and does it need sound?

5 to 30 seconds, at 30 or 60 fps. It plays muted in search, so mine has no audio track at all and is exactly 5 seconds, built to loop without a jump.

### Can the App Store Connect API upload the header and search results video?

Yes. They go through the App Asset Library: create an image or video asset in the library, upload the bytes, then create a placement of type `PRODUCT_PAGE_HEADER_ASSET` or `APP_STORE_SEARCH_RESULTS_ASSET` on the version's localization. Mine came back `ACTIVE`.

### How many screenshots should I upload?

I used 6 per device: a cover with the main promise, then one feature per slide. Apple allows up to 10 per display size. Upload the largest iPhone size and Apple scales it down for smaller iPhones, which is why I deleted the old 6.5-inch set.

### Can I skip Figma and generate the slides directly?

You can, but keeping Figma in the loop means every slide stays editable by hand. With the MCP, the agent does the repetitive layout and you still fix a headline in ten seconds.

## Next steps

If you want the screenshots without an agent, start with [creating App Store screenshots in Figma by hand](/blogs/how-to-create-app-store-screenshots-figma). For the agent route, set up Figma with [the Figma MCP mockup guide](/blogs/design-app-mockups-figma-ai-agent-mcp), install [Mirror Howl](/projects/mirror-howl) for real screens, and use [the App Store Connect API guide](/blogs/app-store-connect-api-screenshots-header-search-assets) for the upload scripts. When you're ready to submit, [launching an iOS app with the App Store Connect API](/blogs/launch-ios-app-app-store-connect-api-agent) covers the rest of the release.
