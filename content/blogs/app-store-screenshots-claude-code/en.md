---
title: How I Made App Store Screenshots, a Header and a Search Video with Claude Code
seoTitle: App Store Screenshots, Header and Video with Claude Code
description: How Claude Code made App Store screenshots, header videos and search results videos for four apps with Figma and HyperFrames, then uploaded them by API.
category: Apple App Store
publishedAt: 2026-12-13T23:30:00+05:30
updatedAt: 2026-12-14T20:00:00+05:30
order: 177
readTime: 36 min
primaryKeyword: app store screenshot generator
keywords: [app store screenshot generator, app store header image, app store search results video, app store screenshots claude code, figma mcp app store screenshots, app store connect api screenshots, ai app store screenshots, app store product page header, app store screenshot sizes 2026]
related: [app-store-connect-api-screenshots-header-search-assets, how-to-create-app-store-screenshots-figma, design-app-mockups-figma-ai-agent-mcp, ai-agent-test-app-real-iphone-android]
subclipBlurb: Subclip is an AI video editor with a macOS app and MCP tools, so an agent can generate the AI hands, portraits and talking avatar videos that App Store screenshots and previews need.
rankizzBlurb: Rankizz tracks App Store keyword rankings and how your app's guides rank and get cited by AI search, a good check after a new listing goes live.
---

I gave Claude Code one job: make the whole App Store listing for version 2.0 of my iOS app, Viral Captions by [Subclip](subclip:inline-viral-captions). That meant 6 iPhone screenshots, 6 iPad screenshots, the new product page header image and a 5-second search results video, all uploaded to the 2.0 draft. It did all of it from one terminal session, driving Figma through an MCP server, real screens from the app, AI images and a talking avatar, ImageMagick, HyperFrames and the App Store Connect API. Then I ran the same pipeline for three more apps, AI Video Editor, Mirror Howl and Panda Stream, this time with a header video and a search results video for each.

This post is the whole run, in order, with the parts that broke. It's for indie developers who want an "app store screenshot generator" that uses their real app instead of a template, and who are happy to let an agent do the clicking. You need a Mac, Figma, Claude Code (or another agent with MCP support) and an App Store Connect account.

![The six final iPhone App Store screenshots for Viral Captions 2.0 side by side on a white-to-periwinkle gradient. 1: Subclip logo, "Add viral captions in one tap" with "in one tap" in navy script, and a hand holding an iPhone showing a man with the caption "Dynamic Captions". 2: "12 caption styles that keep them watching" with the Styles grid and the Spotlight card popping out. 3: "Every word perfectly timed" with the editor, a woman in a mustard sweater and the caption timeline popping out. 4: "Captions in 99 languages" with the language chips popping out. 5: "Export in 1080p ready for every feed" with the export settings card (Size 1080x1920, Frame rate 30 fps, Format MP4, Save to Photos) popping out. 6: "Make it yours fonts and colors" with the colour rows popping out.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/iphone-screenshots-set-20261213.webp)

![Diagram: the pipeline in eight steps. 1 Reference, competitor boards, gives the style to 2 Design in Figma via Talk to Figma MCP, which gives the layers to 3 Real screens from the app, which fill the Screen layer for 4 Clean-up, 9:41 and no pricing. Pop-out crops lead to 5 AI avatar and hands, whose cover slides lead to 6 Header image 3840x1646, the same brand to 7 Search video 1920x1280, 5 s, and the PNG and MP4 files to 8 Upload, by UI or API.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/pipeline-overview-20261213.webp)

## Quick answer

1. Collect 5 to 10 competitor screenshot sets in a Figma file and pick one style to follow.
2. Connect Claude Code to Figma with the Talk to Figma MCP server and have it build each slide as separate layers: background, screen, device frame, pop-out card, headline.
3. Get real screens from the app on a real device. I recommend [Mirror Howl](/projects/mirror-howl)'s MCP server for this ([latest release](https://github.com/proSamik/mirror-howl/releases/latest), [TestFlight beta](https://testflight.apple.com/join/3zDd4t7f)): the agent opens the app, navigates and takes screenshots itself. Debug-only launch arguments that open a screen directly make it fast.
4. Clean every capture: a 9:41 status bar, and no prices, plans or credits.
5. Generate the people and hands with AI on a pure green screen, then key the green out so your real screen sits inside.
6. Build the header (3840x1646, about 6 s) and the search results video (1920x1280, 5 s) in HyperFrames: show what the app produces, not its UI, keep key text in the safe box, and make every motion loop seamlessly.
7. Upload in App Store Connect by dragging files in, or with the App Store Connect API: screenshot sets for screenshots, the App Asset Library for the header and search video.

## The setup

| Tool | What it did in this run |
|---|---|
| Claude Code | The agent. Drove everything below from one terminal session |
| [Talk to Figma MCP](https://github.com/proSamik/claude-code-figma-free-mcp-server-plugin/releases/latest) | Open-source Figma plugin plus a WebSocket MCP server. Built and edited every slide in Figma |
| Mirror Howl MCP | My Mac app and MCP server for real iPhone, iPad and Android screens: launch, tap, swipe, screenshot. The recommended way to capture real screens |
| [Subclip MCP](subclip:inline-tools-table) | `generate_ai_media` for the hand and tablet images, a creator portrait and the talking avatar video |
| HyperFrames | HTML plus GSAP rendered frame by frame to MP4, for the header and search results videos |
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

The Talk to Figma MCP lets Claude Code create and edit real Figma layers: frames, rectangles, text, image fills from a local file, clones, parenting, moves, resizes, fills, strokes, corner radius, renames, deletes and exports. Claude joined the plugin's channel, read the document, and built 6 iPhone slides at 1290x2796 and 6 iPad slides at 2732x2048 (landscape) on a page called My Apps, then the same rows for the other three apps. I covered the setup in [designing app mockups in Figma with an AI agent](/blogs/design-app-mockups-figma-ai-agent-mcp), and how to run it without a desktop in [running the Figma MCP server on a headless Linux VPS](/blogs/figma-mcp-server-linux-vps-headless).

![The Figma My Apps page with all four apps, one block per app. Viral Captions at the top: six iPhone slides, the header and an older search results design, and six iPad slides. Then AI Video Editor ("Edit videos with AI, just say what you want", Edit on a timeline, Animated captions, Style captions, Motion graphics, Motion templates), Mirror Howl ("Your iPhone on your Mac's screen", Share your screen, Your camera, Control it, Send files, Stays on your local network) and Panda Stream (iPad only: "Your iPad is the streaming studio", Five scenes, Auto-zoom clicks, Magnify any detail, Any camera, Light on your Mac). On the right of each block, the header and search results video posters with a link to the editable project.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/figma-my-apps-four-apps-20261213.webp)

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

The MCP had a few edges while I built these. All of them are fixed now in my fork of the Talk to Figma MCP, and the new tools ship in its [latest GitHub release](https://github.com/proSamik/claude-code-figma-free-mcp-server-plugin/releases/latest): `set_rotation`, `set_text_style`, `set_text_range_fill`, `set_hyperlink`, absolute coordinates, cloning into a parent, `pageId`, and image downscaling. Here's what each limit was and what to use instead:

- **No rotation tool.** Now `set_rotation` with `nodeId` and `degrees` turns a node around its own centre, so a tilted card stays where you placed it.
- **`create_text` was Inter only.** Now `create_text` takes `fontFamily` and `fontStyle` (for example "Montserrat" and "Bold"), and `fontWeight` still works. `set_text_style` changes the font, size, `lineHeight`, `letterSpacing` and `textAlign` of a text that already exists. If a font isn't available, it falls back to the closest style or to Inter and says so in the result.
- **Image fills cap at 4096 px.** Figma still has that cap, but `set_image_fill` now downscales bigger PNG and JPEG files on the server first, keeps the aspect ratio, and reports the original and sent sizes. GIF and WEBP over 4096 px still need resizing first.
- **`move_node` and `set_parent` coordinates were relative to the parent.** Add `absolute: true` and x and y are page coordinates, even inside nested frames.
- **`clone_node` kept the clone in the original's parent**, which inside a template group meant it vanished into the group. Now `clone_node` takes `parentId` (a frame, or a page ID) plus x and y, so the clone lands straight where you want it.
- **`create_text` without a `parentId` landed on whatever page was open.** `create_text`, `create_rectangle` and `create_frame` now take a `pageId`, and the result always names the page the node landed on.
- **No per-range text colour.** The two-colour wordmark ("Sub" in navy #153591, "clip" in teal #26C9D5) was two text layers in one group. Now it's one text layer and one `set_text_range_fill` call with a `ranges` list.
- **No links on text.** `set_hyperlink` now puts a URL on a text layer (or a range of it). That's how each app's block on the board links to its editable video project.

These changes need the updated MCP server and Figma plugin from the [latest release](https://github.com/proSamik/claude-code-figma-free-mcp-server-plugin/releases/latest), so restart the server and re-run the plugin after you update.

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

To take the screenshots themselves, I recommend [Mirror Howl](https://github.com/proSamik/mirror-howl), my open-source Mac app that shares and controls a real iPhone, iPad or Android phone and exposes it to agents over MCP. Get the Mac app from the [latest GitHub release](https://github.com/proSamik/mirror-howl/releases/latest) and the iPhone and iPad app from the [TestFlight public beta](https://testflight.apple.com/join/3zDd4t7f). With it connected, the agent can do the whole capture loop by itself:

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

### Three more apps, same pipeline

After Viral Captions I ran the same steps for three more of my apps: the same Figma layer pattern, real captures, the 9:41 clean-up, and the AI hands on the covers. Each app got its own colour theme and headlines, and only what the app really does.

| App | Devices | Headlines (line 1 / line 2) |
|---|---|---|
| AI Video Editor | iPhone, iPad | Edit videos with AI / just say what you want; Edit on a timeline / trim, layer and arrange; Animated captions / pick a style, see it live; Style captions / fonts, colors and size; Motion graphics / add them to any video; Motion templates / product demos, titles and more |
| Mirror Howl | iPhone, iPad | Your iPhone / on your Mac's screen; Share your screen / live on your Mac; Your camera / as your Mac's webcam; Control it / from your Mac; Send files / to and from your Mac; Stays on your / local network |
| Panda Stream | iPad only | Your iPad / is the streaming studio; Five scenes / one tap to switch; Auto-zoom clicks / or follow the cursor; Magnify any detail / with a lens on the cursor; Any camera / Mac, iPhone, webcam or iPad; Light on your Mac / the iPad mixes the show |

![The six AI Video Editor iPhone App Store screenshots in a row on a white-to-blue gradient: the cover with a hand holding an iPhone and "Edit videos with AI, just say what you want"; "Edit on a timeline, trim, layer and arrange" with the timeline popping out; "Animated captions, pick a style, see it live" with caption style cards; "Style captions, fonts, colors and size" with the font list; "Motion graphics, add them to any video" with the motion graphics panel; and "Motion templates, product demos, titles and more" with the template gallery.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-video-editor-iphone-set-20261213.webp)

![The six AI Video Editor iPad App Store screenshots in two rows of three: the cover with two hands holding an iPad that shows the editor with the AI avatar, then the timeline, animated captions, caption styles, motion graphics and motion templates slides, each with its two-line headline above a real iPad screen.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-video-editor-ipad-set-20261213.webp)

![The six Mirror Howl iPhone App Store screenshots in a row on a light grey gradient: the cover with a hand holding an iPhone and "Your iPhone on your Mac's screen"; "Share your screen live on your Mac"; "Your camera as your Mac's webcam"; "Control it from your Mac"; "Send files to and from your Mac"; and "Stays on your local network", each with a real Mirror Howl screen and a card popping out.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/mirror-howl-iphone-set-20261213.webp)

![The six Mirror Howl iPad App Store screenshots in two rows of three, in dark mode on a light grey gradient: the cover with two hands holding an iPad and "Your iPad on your Mac's screen", then share your screen with the mirrored Calculator popping out, your camera, control it, send files and stays on your local network.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/mirror-howl-ipad-set-20261213.webp)

![The six Panda Stream iPad App Store screenshots in two rows of three on a light grey gradient: the cover with two hands holding an iPad and "Your iPad is the streaming studio", then "Five scenes, one tap to switch", "Auto-zoom clicks or follow the cursor", "Magnify any detail with a lens on the cursor", "Any camera, Mac, iPhone, webcam or iPad" and "Light on your Mac, the iPad mixes the show", each showing the Panda Stream studio with a Mac screen and the AI avatar as the camera.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/panda-stream-ipad-set-20261213.webp)

Mirror Howl and Panda Stream are open source. To try them: Mirror Howl from its [GitHub releases](https://github.com/proSamik/mirror-howl/releases/latest) and [TestFlight beta](https://testflight.apple.com/join/3zDd4t7f), Panda Stream from its [GitHub releases](https://github.com/proSamik/panda-stream/releases/latest) and [TestFlight beta](https://testflight.apple.com/join/Yv1tAyzA).

## Step 6: Plan the header and search results videos

The product page header and the search results asset can be a still image or a short video. I made videos for all four apps: a 6-second header at 3840x1646 and a 5-second search results video at 1920x1280. Viral Captions shipped first with a still header and a search video; once the other three apps had header videos, its still header was replaced with a video too.

### Show the outcome, not the UI

The rule that made these work: **show what the app produces, not the app's screens.** My first versions for AI Video Editor, Mirror Howl and Panda Stream were "UI cards", framed screenshots of the app floating on a gradient. I rejected all three. Screenshots already show the UI two scrolls further down; the header and the search tile are where someone decides whether they want the result. So each video now shows finished outcomes: captioned clips and motion graphics for AI Video Editor, a Mac desktop where an agent drives a phone for Mirror Howl, live stream frames for Panda Stream, and caption styles for Viral Captions.

### Sizes and format

| | Header video | Search results video |
|---|---|---|
| Size | 3840x1646 | 1920x1280 (3:2; up to 3840x2560) |
| Length | about 6 s | 5 s (5 to 30 s allowed) |
| Frame rate | 30 fps | 30 fps |
| Codec | H.264, yuv420p | H.264, yuv420p |
| Audio | No audio track (`ffmpeg -an`) | No audio track (`ffmpeg -an`) |
| Must stay visible | The safe box: x 1097 to 2743, y 493 to 1154 | Safe area 2168x1030 at x 836, y 765 at 3840x2560 |

The header gets cropped on narrow screens, so the app name, the headline and the one thing you want seen go inside the safe box (1646x661 in the middle). Everything outside it is decoration that can disappear. Both videos play muted, so I dropped the audio track entirely instead of shipping silence.

### Real content only

Every pixel in these videos comes from something real: captures of the real apps, real template previews and real exports from AI Video Editor, the real scene layouts of Panda Stream, and the same AI avatar from Step 5 as the only person. No stock people, no AI-generated app UI, no features the app doesn't have, and no prices.

### The four results

Viral Captions taps "tap", then its caption styles arrive; its search video is the wall of caption styles:

![The Viral Captions header video, animated: the Subclip logo and "Add viral captions in one tap" start in the centre while a yellow 3D pointing hand taps the word "tap" with a ripple; the text glides to the top, seven vertical caption-style videos of creators arrive one by one from left to right ("building with Subclip", "If your videos", "feel boring", "Dynamic Captions" in the larger centre card, "moments people REMEMBER", "right captions can", "that already look good feel native"), and at the end all cards shine together with a small scale up and back.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/viral-captions-header-video-20261213.webp)

![The Viral Captions search results video, animated: the Subclip logo and "Add viral captions in one tap" stay fixed at the top while seven columns of real caption-style cards scroll below, alternate columns up and down, in a seamless 5-second loop.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/viral-captions-search-video-20261213.webp)

AI Video Editor shows a prompt being typed and the edited video it produces:

![The AI Video Editor header video, animated: the app icon, "AI Video Editor" and the tagline "Edit videos with AI, just say what you want" at the top, a row of seven vertical cards below (a pie chart, the AI avatar woman in a mustard sweater with captions, a growth chart, motion graphics such as "4 HOOK MISTAKES" with a hook drawing and a numbered roadmap). A prompt bar types "Add captions and a punchy title", and the centre card gets a "my little SECRET" title and word-by-word captions.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-video-editor-header-video-20261213.webp)

![The AI Video Editor search results video, animated: the app icon and "Edit videos with AI, just say what you want" on the left; on the right a large card of the AI avatar between a chart card and a "4 HOOK MISTAKES" card. Under it, a prompt bar types "Add captions and a punchy title", the send button turns into a check, and the avatar card zooms in slightly as the "my little SECRET" title and the captions "I add captions" and "in one tap" appear.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-video-editor-search-video-20261213.webp)

Mirror Howl shows an agent on a Mac driving a real device:

![The Mirror Howl header video, animated: an iPhone on the left showing the AI avatar, the Mirror Howl icon with "Your iPhone and iPad live on your Mac's screen" in the middle, and a Mac desktop on the right with a webcam window, an agent panel whose log lines type out, and the mirrored iPad Calculator. The agent taps 9, times, 8 and equals so the display shows 72, then the mouse cursor taps AC, and a photo flies from the iPhone into the Mirror Howl folder on the Mac.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/mirror-howl-header-video-20261213.webp)

![The Mirror Howl search results video, animated: the iPhone with the AI avatar on the left, the Mirror Howl brand and "Your iPhone and iPad live on your Mac's screen", and a Mac desktop where a cursor clicks 9, times, 8 and equals on the mirrored Calculator to show 72, then AC, while a photo flies from the iPhone into the Mac's Mirror Howl folder.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/mirror-howl-search-video-20261213.webp)

Panda Stream shows the live streams the iPad produces:

![The Panda Stream header video, animated: the Panda Stream icon and "Your iPad is the streaming studio" at the top, and a row of five live stream frames below: a camera shot of the AI avatar, a side-by-side scene with the Mac screen and the camera, a large centre stream that switches between picture-in-picture, full screen, camera and "Be right back" scenes with an auto-zoom on clicks and a magnifier lens, and a "Be right back" card at the far right.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/panda-stream-header-video-20261213.webp)

![The Panda Stream search results video, animated: the Panda Stream icon, "Your iPad" in large type and "is the streaming studio" on the left; on the right two columns of live stream cards with red LIVE badges scroll up endlessly: Mac screens with the camera in a corner, side-by-side scenes, close-ups of the AI avatar, a magnifier lens over a Mac screen and "Be right back" cards.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/panda-stream-search-video-20261213.webp)

Each one is also a small MP4 if you want to step through the frames: AI Video Editor [header](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-video-editor-header-video-20261213.mp4) and [search](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-video-editor-search-video-20261213.mp4), Mirror Howl [header](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/mirror-howl-header-video-20261213.mp4) and [search](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/mirror-howl-search-video-20261213.mp4), Panda Stream [header](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/panda-stream-header-video-20261213.mp4) and [search](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/panda-stream-search-video-20261213.mp4), and Viral Captions [header](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/viral-captions-header-video-20261213.mp4) and [search](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/viral-captions-search-video-20261213.mp4).

### Open them as editable projects

Each app's header and search results videos are also an editable [Subclip](subclip:inline-showcase-projects) project, with every HyperFrames composition as its own layer, so you can open one, change the headline or swap a card, and export your own:

- [Viral Captions](https://www.subclip.app/showcase/o66Hn37)
- [AI Video Editor](https://www.subclip.app/showcase/1QjBf6T)
- [Mirror Howl](https://www.subclip.app/showcase/A1PvV3N)
- [Panda Stream](https://www.subclip.app/showcase/EhfTAfV)

## Step 7: Build the videos in HyperFrames

HyperFrames turns an HTML page with a paused GSAP timeline into video: it seeks the timeline to each frame, takes a screenshot, and encodes the frames. Because every frame is computed from the time, a render is deterministic, and the same file opens in a browser for a quick look.

### Start a project

```bash
npx hyperframes init search --example blank --non-interactive
cd search
# put your real captures, clips and icon in assets/, then edit index.html
npx hyperframes preview        # optional: scrub it in the studio
```

### The composition skeleton

This is a trimmed but working `index.html` for a 1920x1280, 5-second search results video: one composition root with its timing attributes, a video clip with its own timing, and a paused GSAP timeline registered on `window.__timelines`. Every tween returns to its start by the end, so it loops. For the header, change the size to 3840x1646 and the duration to 6.

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1920, height=1280" />
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { width: 1920px; height: 1280px; overflow: hidden; background: #fdfeff; }
      #root { position: relative; width: 1920px; height: 1280px; overflow: hidden; font-family: "Inter", system-ui, sans-serif; }
      #brand { position: absolute; left: 130px; top: 452px; font-size: 50px; font-weight: 600; color: #0b0b0d; }
      #line1 { position: absolute; left: 130px; top: 590px; font-size: 74px; color: #0b0b0d; white-space: nowrap; }
      .card { position: absolute; width: 330px; height: 587px; border-radius: 28px; overflow: hidden;
        border: 3px solid rgba(255, 255, 255, 0.92); box-shadow: 0 28px 60px rgba(42, 63, 102, 0.26); }
      .card video { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="5" data-width="1920" data-height="1280">
      <div id="brand">My App</div>
      <div id="line1">The result, in one line</div>
      <div id="hero" class="card" style="left: 1150px; top: 300px">
        <video id="hero-v" class="clip" src="assets/result.mp4" muted playsinline
               data-start="0" data-duration="5" data-track-index="1"></video>
      </div>
    </div>
    <script>
      const D = 5;
      const tl = gsap.timeline({ paused: true });
      // drift down and back up: at t = D the card is exactly where it was at t = 0
      tl.fromTo("#hero", { y: 0 }, { y: 14, duration: D / 2, ease: "sine.inOut", immediateRender: false }, 0)
        .to("#hero", { y: 0, duration: D / 2, ease: "sine.inOut" }, D / 2);
      tl.set({}, {}, D); // pin the timeline length to the composition length
      window.__timelines = window.__timelines || {};
      window.__timelines["main"] = tl;
    </script>
  </body>
</html>
```

The parts HyperFrames relies on: `data-composition-id`, `data-start`, `data-duration`, `data-width` and `data-height` on the root; `data-start`, `data-duration` (and optionally `data-media-start`) on each `<video>` clip, which HyperFrames seeks frame by frame itself (every `<video>` needs an `id`, or it renders frozen); and a timeline that is created `paused` and registered under the composition's ID. Don't call `tl.play()` and don't use `setTimeout` or CSS animations: anything not driven by the timeline won't be in the render.

### Make it loop seamlessly

The App Store loops these videos, so the last frame has to flow into the first. Three rules cover it:

1. **Every tween returns to its start by the end.** A card that drifts down drifts back; a zoom that pushes in eases out; text that appears is gone again (or back in its t = 0 state) before `D`.
2. **Scrolls move exactly one period.** A column that repeats its content every `P` pixels moves exactly `P` in `D` seconds with `ease: "none"`, so the frame at `D` equals the frame at 0. The diagram below is the Viral Captions wall: a 2-card set of 880 px per 5 s.
3. **Videos inside a card crossfade into their own first frame.** A clip doesn't loop at 5 s on its own, so I lay a second copy of it on top for the last 0.5 s, starting 0.5 s earlier in the source, and fade it in. At `D` the copy shows the exact frame the main clip showed at 0.

![Diagram: why the 5 s search video loops seamlessly. At t = 0 s a column is at y = 0. At t = 2.5 s it has moved 440 px, one card, linearly. At t = 5.0 s it has moved 880 px, one 2-card set. So frame 5.0 s looks exactly like frame 0 s, and the loop restarts at 0 s. Seven columns each repeat 2 caption styles; card pitch 440 px, set 880 px; even columns move up, odd columns move down, ease "none", duration 5 s.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/seamless-loop-timing-20261213.webp)

The crossfade trick for a clip in a 6-second header:

```html
<div id="c0" class="card">
  <video id="c0-v" class="clip" src="assets/avatar.mp4" muted playsinline
         data-start="0" data-duration="6" data-media-start="0.9"></video>
  <!-- the same clip, 0.5 s earlier in the source, on top for the last 0.5 s -->
  <div id="c0-xw" style="position: absolute; inset: 0; opacity: 0">
    <video id="c0-x" class="clip" src="assets/avatar.mp4" muted playsinline
           data-start="5.5" data-duration="0.5" data-media-start="0.4"></video>
  </div>
</div>
<script>
  // at t = 6 the copy shows source time 0.4 + 0.5 = 0.9 s, the frame the main clip shows at t = 0
  tl.fromTo("#c0-xw", { opacity: 0 }, { opacity: 1, duration: 0.5, ease: "none", immediateRender: false }, 5.5);
</script>
```

### Pattern 1: the prompt types, then the edited result appears

AI Video Editor's whole pitch is "say what you want", so the search video shows exactly that: a prompt bar types "Add captions and a punchy title", the send button presses, and the card above it becomes the edited video, with a title and word-by-word captions. Each character is its own span, revealed on the timeline; the result follows the send.

```js
// <div id="pp-typed"></div> sits inside the prompt bar
const PROMPT = "Add captions and a punchy title";
document.getElementById("pp-typed").innerHTML = [...PROMPT]
  .map((c, i) => `<span id="pp-c${i}" style="opacity:0">${c === " " ? "&#160;" : c}</span>`).join("");

const T0 = 0.25, T1 = 1.27, SEND = 1.42, BACK = 4.35;
[...PROMPT].forEach((_, i) => tl.fromTo("#pp-c" + i, { opacity: 0 },
  { opacity: 1, duration: 0.01, immediateRender: false }, T0 + (T1 - T0) * i / PROMPT.length));

tl.fromTo("#pp-send", { scale: 1 }, { scale: 0.84, duration: 0.09, ease: "power2.in", immediateRender: false }, SEND)
  .to("#pp-send", { scale: 1, duration: 0.25, ease: "back.out(3)" }, SEND + 0.09);

// the result: the card pushes in a little and the title lands
tl.fromTo("#hero-zoom", { scale: 1 }, { scale: 1.1, duration: 0.6, ease: "power3.out", immediateRender: false }, SEND + 0.13);
tl.fromTo("#hero-title", { opacity: 0 }, { opacity: 1, duration: 0.35, ease: "power3.out", immediateRender: false }, SEND + 0.33);

// back to the empty prompt and the plain card before the loop ends
tl.to("#hero-zoom", { scale: 1, duration: 0.6, ease: "power2.inOut" }, BACK);
tl.to(["#pp-typed", "#hero-title"], { opacity: 0, duration: 0.25 }, BACK);
```

The header uses the same beat across a row of seven cards, each a real template preview or a real export: charts, "4 HOOK MISTAKES", a roadmap and the avatar.

### Pattern 2: captions and pills never cover a face

Captions are the product here, so they have to look like the app's own output, and a caption over someone's mouth looks broken. I checked where the face sits in each source clip and placed text around it: captions in the lower third, under the chin; the title tag above the head; the prompt pill under the card, not over it.

```css
.cap   { position: absolute; left: 6%; right: 6%; top: 67%; text-align: center; } /* under the chin */
.title { position: absolute; left: 7%; top: 4%; }                                   /* above the head */
#pill  { position: absolute; left: 50%; top: calc(100% + 24px); transform: translateX(-50%); } /* under the card */
```

If a face moves within a clip, check a few frames with `npx hyperframes snapshot` and move the text for that clip, rather than picking one position for the whole video.

### Pattern 3: hard cuts between caption lines

Caption lines switch with a hard cut: the outgoing line disappears on the same frame the next one starts, the way captions behave in a real export. Crossfading two caption lines makes both unreadable for a few frames. Words inside a line still pop in on their spoken times, which come from the transcript of the avatar clip.

```js
const pages = [
  { id: "#p0", start: 2.0, end: 3.45, words: [2.0, 2.0, 2.04, 2.76, 2.82, 3.0] }, // "I add captions to every video"
  { id: "#p1", start: 3.45, end: 5.3, words: [3.45, 3.57, 3.81] },               // "in one tap"
];
pages.forEach((p, k) => {
  tl.fromTo(p.id, { opacity: 0 }, { opacity: 1, duration: 0.01, immediateRender: false }, p.start);
  p.words.forEach((t, j) => tl.fromTo(`${p.id}-w${j}`, { opacity: 0, y: 10 },
    { opacity: 1, y: 0, duration: 0.12, ease: "power2.out", immediateRender: false }, t));
  if (k < pages.length - 1) tl.set(p.id, { opacity: 0 }, p.end); // hard cut to the next line
  else tl.to(p.id, { opacity: 0, duration: 0.25 }, p.end);       // the last line clears before the loop
});
```

### Pattern 4: an endless vertical scroll of outcome cards

Panda Stream's search video is two columns of live stream frames scrolling up forever. Each column holds 9 cards of 3 kinds (picture in picture with a follow zoom, side by side, "Be right back" in one column; magnifier lens, camera, screen with click zooms in the other), so the content repeats every 3 cards. Each stream frame is rebuilt from the app's real scene geometry with the real Mac capture and the avatar as the camera, including the app's own zoom spring and 300 ms crossfade. The composition is built at 3840x2560 and scaled to 1920x1280 at the end, which keeps the small text in the frames sharp.

```js
// one card is 630 px tall plus a 56 px gap; the content repeats every 3 cards
const CH = 630, GAP = 56, PITCH = CH + GAP, PERIOD = 3 * PITCH; // 2058 px
const D = 5, yA = -120, yB = yA - PERIOD / 2;                    // column B runs half a period ahead
tl.fromTo("#colA", { y: yA }, { y: yA - PERIOD, duration: D, ease: "none" }, 0);
tl.fromTo("#colB", { y: yB }, { y: yB - PERIOD, duration: D, ease: "none" }, 0);
```

Give each column more cards than the visible height needs, even after it has moved one full period (here 9 cards for 3 kinds), or a gap opens at the bottom near the end of the loop. A CSS mask that fades the columns at the top and bottom hides where the cards enter and leave.

### Pattern 5: a desktop scene where an agent drives the device

Mirror Howl's pitch is "your iPhone and iPad live on your Mac's screen", and the strongest outcome is an agent using that. The header shows an iPhone, and a Mac desktop with the mirrored iPad Calculator: an agent panel types its steps while the matching keys flash and the display goes 9, then 72; then the mouse takes over and taps AC; and a photo flies from the iPhone into the Mac's Mirror Howl folder. All of it is built from real captures of the app windows; only the timing is composed.

```js
function press(flash, t, show, hide) {   // a key flashes; the display swaps digits
  tl.fromTo(flash, { opacity: 0 }, { opacity: 0.38, duration: 0.06, immediateRender: false }, t)
    .to(flash, { opacity: 0, duration: 0.3, ease: "power1.out" }, t + 0.1);
  if (show) tl.set(show, { opacity: 1 }, t + 0.05);
  if (hide) tl.set(hide, { opacity: 0 }, t + 0.05);
}
const line = (id, t) => tl.fromTo(id, { opacity: 0, x: -6 }, { opacity: 1, x: 0, duration: 0.25, immediateRender: false }, t);

// the agent drives the iPad: 9 x 8 =
line("#l2", 1.0); press("#f9", 1.08, "#d9", "#d0");
line("#l3", 1.4); press("#fx", 1.48);
line("#l4", 1.8); press("#f8", 1.88, "#d8", "#d9");
line("#l5", 2.2); press("#feq", 2.28, "#d72", "#d8");

// then you take over with the mouse: AC puts the display back to 0, the t = 0 state
tl.to("#cursor", { x: 3041, y: 910, duration: 0.55, ease: "power2.inOut" }, 3.85);
press("#fac", 4.45, "#d0", "#d72");
tl.to("#cursor", { x: 3220, y: 1203, duration: 0.7, ease: "power2.inOut" }, 4.65);
tl.to(["#l2", "#l3", "#l4", "#l5"], { opacity: 0, duration: 0.45 }, 4.9);
```

Pressing AC at the end isn't only a nice beat: it's what resets the display to its first-frame state, so the loop joins.

### Pattern 6: tap, then the cards arrive one by one, then shine

The Viral Captions header tells "in one tap" as a tiny story. For the first second the logo and the headline sit in the centre, and a hand taps the word "tap" with a ripple. Then the text glides up to the top, the seven caption videos come in one by one from left to right, and at the end all cards shine together with a small scale up and back. It's a story rather than a seamless loop: when the App Store plays it again, it starts over from the tap.

A trimmed sketch of the timeline (not the exact layer source):

```js
const CARDS = ["#c0", "#c1", "#c2", "#c3", "#c4", "#c5", "#c6"]; // left to right
tl.fromTo("#hand", { scale: 1 }, { scale: 0.9, duration: 0.12, yoyo: true, repeat: 1, immediateRender: false }, 0.5);
tl.fromTo("#ripple", { scale: 0.6, opacity: 0.8 }, { scale: 1.6, opacity: 0, duration: 0.5, immediateRender: false }, 0.6);
tl.to("#hand", { opacity: 0, duration: 0.2 }, 1.0);
tl.to("#title", { y: -340, duration: 0.6, ease: "power3.inOut" }, 1.0);             // text glides to the top
CARDS.forEach((c, i) => tl.fromTo(c, { opacity: 0, y: 60, scale: 0.92 },           // cards arrive one by one
  { opacity: 1, y: 0, scale: 1, duration: 0.45, ease: "power3.out", immediateRender: false }, 1.5 + i * 0.25));
tl.to(CARDS, { scale: 1.04, duration: 0.3, ease: "sine.out" }, 4.9)                 // shine together
  .to(CARDS, { scale: 1, duration: 0.4, ease: "sine.inOut" }, 5.2);
tl.fromTo(CARDS.map((c) => c + " .sheen"), { x: "-120%" }, { x: "220%", duration: 0.7, ease: "power2.inOut", immediateRender: false }, 4.9);
tl.set({}, {}, 6);
```

I built it by editing the HyperFrames layer inside the shared [Viral Captions project](https://www.subclip.app/showcase/o66Hn37), which is 3840x2160, rendered it at 4K and cropped the header band out of the middle:

```bash
ffmpeg -i render-4k.mp4 -vf crop=3840:1646:0:257 -an -c:v libx264 -preset slow -crf 16 \
  -pix_fmt yuv420p -movflags +faststart header-video-3840x1646.mp4
```

### Iterate with feedback

None of these was right the first time. The feedback rounds, all one line each:

- "UI cards": rejected, outcomes only (above).
- Bigger cards.
- A tagline in the header, not only the app name: "Edit videos with AI, just say what you want", "Your iPhone and iPad live on your Mac's screen", "Your iPad is the streaming studio".
- No empty whitespace on the left. Layouts that left a blank band were rebalanced so the content fills the frame.
- For Viral Captions: a hero card on the right, then a horizontal carousel, then the vertical scroll; then "move the text up" and "use the coloured wordmark".

Look at frames after every round (`npx hyperframes snapshot --at 0,1,2.5,4`) instead of rendering the whole thing.

### Check, render and encode

```bash
npx hyperframes check --json                     # lint, runtime and layout checks in one gate
npx hyperframes snapshot --at 0,1.5,3,4.5        # look at stills before rendering
npx hyperframes render -q delivery -f 30 -o render.mp4

# App Store file: H.264, yuv420p, no audio track
ffmpeg -i render.mp4 -an -c:v libx264 -preset slow -crf 16 -pix_fmt yuv420p \
  -movflags +faststart search-results-video-1920x1280.mp4

# Built at 2x (Panda Stream's 3840x2560 search composition)? Scale it on the way
ffmpeg -i render.mp4 -vf scale=1920:1280:flags=lanczos -an -c:v libx264 -preset slow -crf 16 \
  -pix_fmt yuv420p -movflags +faststart search-results-video-1920x1280.mp4

# Confirm what you ship
ffprobe -v error -show_entries stream=codec_type,codec_name,width,height,r_frame_rate,pix_fmt:format=duration \
  -of compact search-results-video-1920x1280.mp4
```

The `ffprobe` line should print one video stream (h264, your size, 30/1, yuv420p), no audio stream, and a duration of exactly 5.000000 (or 6.000000 for the header).

The check flagged the teal "clip" in the Subclip wordmark for contrast (about 2:1 on white). I kept it on purpose because it's the brand colour, and the word is large. Decide that kind of warning yourself; don't let the agent silently "fix" your brand.

### Check the loop with numbers

Look at the first and last frames side by side, and measure them. First, the composition itself: the frame at 0 and the frame at `D` should be the same picture.

```bash
npx hyperframes snapshot --at 0,5 --no-end -o loopchk
ffmpeg -i loopchk/frame-00-at-0s.png -i loopchk/frame-01-at-5s.png \
  -lavfi "[0]split[a][b];[1]split[c][d];[a][c]ssim;[b][d]psnr" -f null - 2>&1 | grep -E "SSIM|PSNR"
```

Then the rendered file, first frame against last frame:

```bash
F=search-results-video-1920x1280.mp4
N=$(ffprobe -v error -count_frames -select_streams v -show_entries stream=nb_read_frames -of csv=p=0 "$F")
ffmpeg -v error -y -i "$F" -vf "select=eq(n\,0)" -frames:v 1 first.png
ffmpeg -v error -y -i "$F" -vf "select=eq(n\,$((N-1)))" -frames:v 1 last.png
ffmpeg -i first.png -i last.png \
  -lavfi "[0]split[a][b];[1]split[c][d];[a][c]ssim;[b][d]psnr" -f null - 2>&1 | grep -E "SSIM|PSNR"
```

What I got: Panda Stream's 0 s and 5 s stills scored SSIM 0.987 and PSNR 38 dB (the only differences were the avatar clips playing inside the camera tiles). For the rendered files, first against last frame: Mirror Howl's header 0.997 and 44 dB, its search video 0.991 and 39 dB. The last frame is one frame before the loop point, so it's never identical, and a fast scroll scores lower on this second test even when the loop is perfect; there, trust the snapshot test and look at the pair. A broken loop, like a card that ends 40 px off or text that never clears, shows up as a clear drop and is obvious when you look.

## Step 8: Upload by UI or by API

You can upload all of this by dragging files into App Store Connect, or with the App Store Connect API. I used the API so the agent could do it for all four apps, but here are both. The full scripts, with every request, are in [the App Store Connect API guide for screenshots, header and search assets](/blogs/app-store-connect-api-screenshots-header-search-assets).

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

The other three apps went the same way. When I redid slides later, the script deleted the screenshots in that display type's set first, then uploaded the folder's PNGs in name order, so the file names (`01-cover.png`, `02-...`) set the order on the store.

### Header and search results video in the web UI

On the same version page in iOS 27-era App Store Connect there's a creative assets section, and an Asset Library in the app's sidebar. Upload the header image (or video) and the search results image or video there, then save. They're reviewed together with the version.

### Header and search results videos with the API

These go through the **App Asset Library**, not screenshot sets. I found the endpoints in the App Store Connect OpenAPI spec (version 4.6.1), because the documentation pages are rendered with JavaScript and returned only titles to the agent. The flow for one file:

1. `GET /v1/apps/{id}/assetLibrary` to get the app's library.
2. `POST /v1/appAssetLibraryVideos` (or `/v1/appAssetLibraryImages` for a still) with `category: "CREATIVE_ASSETS"`, the file name, the size and a `referenceName`.
3. `PUT` each part to its `uploadOperations` URL, then `PATCH` the asset with `uploaded: true`.
4. Poll until the state leaves `AWAITING_UPLOAD` and `UPLOAD_COMPLETE`. Mine became `PREPARE_FOR_SUBMISSION`; `FAILED` comes with `stateDetails`.
5. `POST /v1/appAssetLibraryPlacements` with `placementType` `PRODUCT_PAGE_HEADER_ASSET` or `APP_STORE_SEARCH_RESULTS_ASSET` on the version's en-US `appStoreVersionLocalization`.

**Replacing** a header or search video you placed before takes one more step. A localization holds one placement per type, so list its placements first and delete the old one of the same type: `GET /v1/appStoreVersionLocalizations/{id}/placements`, then `DELETE /v1/appAssetLibraryPlacements/{id}`. The old asset stays in the library; only its placement goes.

**One gotcha:** a `referenceName` can't be reused. My second upload with the same name as the first was rejected, so give every upload a new name, for example with the version and a date or a "v2" in it.

This is the script I ran for all four apps, generalised. It finds the app's draft iOS version, replaces any existing placement of the same type on the en-US localization, uploads the file and places it:

```js
// asc-asset.cjs: upload a header or search results video (or image) and place it on the draft version
// usage: node asc-asset.cjs <bundleId> <file.mp4|png> <PRODUCT_PAGE_HEADER_ASSET|APP_STORE_SEARCH_RESULTS_ASSET> "<new reference name>"
// env: ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_PATH (path to the AuthKey .p8, kept outside the repo)
const crypto = require("crypto"), fs = require("fs"), path = require("path");

function jwt() {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const head = b64({ alg: "ES256", kid: process.env.ASC_KEY_ID, typ: "JWT" });
  const body = b64({ iss: process.env.ASC_ISSUER_ID, iat: now, exp: now + 1100, aud: "appstoreconnect-v1" });
  const sig = crypto.sign("sha256", Buffer.from(head + "." + body),
    { key: fs.readFileSync(process.env.ASC_KEY_PATH), dsaEncoding: "ieee-p1363" });
  return `${head}.${body}.${sig.toString("base64url")}`;
}
const TOKEN = jwt();
async function api(method, url, body) {
  const res = await fetch("https://api.appstoreconnect.apple.com" + url, {
    method, headers: { Authorization: "Bearer " + TOKEN, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${url} ${res.status} ${text.slice(0, 500)}`);
  return text ? JSON.parse(text) : {};
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const [bundleId, file, placementType, referenceName] = process.argv.slice(2);

(async () => {
  // the draft iOS version and its en-US localization
  const app = (await api("GET", `/v1/apps?filter[bundleId]=${bundleId}`)).data[0];
  const version = (await api("GET", `/v1/apps/${app.id}/appStoreVersions?limit=10`)).data
    .find((v) => v.attributes.platform === "IOS" && v.attributes.appStoreState === "PREPARE_FOR_SUBMISSION");
  const loc = (await api("GET", `/v1/appStoreVersions/${version.id}/appStoreVersionLocalizations`)).data
    .find((l) => l.attributes.locale === "en-US");
  const lib = (await api("GET", `/v1/apps/${app.id}/assetLibrary`)).data;

  // replace: remove this localization's existing placement of the same type
  const old = (await api("GET", `/v1/appStoreVersionLocalizations/${loc.id}/placements?limit=50`)).data
    .filter((p) => p.attributes.placementType === placementType);
  for (const p of old) {
    await api("DELETE", `/v1/appAssetLibraryPlacements/${p.id}`);
    console.log("removed old placement", p.id);
  }

  // create the asset (video or image) with a new reference name
  const isVideo = /\.(mp4|mov)$/i.test(file);
  const T = isVideo ? "appAssetLibraryVideos" : "appAssetLibraryImages";
  const buf = fs.readFileSync(file);
  const asset = (await api("POST", `/v1/${T}`, { data: {
    type: T,
    attributes: { category: "CREATIVE_ASSETS", fileName: path.basename(file), fileSize: buf.length, referenceName },
    relationships: { assetLibrary: { data: { type: "appAssetLibraries", id: lib.id } } },
  } })).data;

  // upload the parts, then commit
  for (const op of asset.attributes.uploadOperations || []) {
    const res = await fetch(op.url, {
      method: op.method,
      headers: Object.fromEntries((op.requestHeaders || []).map((h) => [h.name, h.value])),
      body: buf.subarray(op.offset, op.offset + op.length),
    });
    if (!res.ok) throw new Error("part " + res.status);
  }
  await api("PATCH", `/v1/${T}/${asset.id}`, { data: { type: T, id: asset.id, attributes: { uploaded: true } } });

  // poll until Apple has processed it (up to 6 minutes)
  let a;
  for (let i = 0; i < 60; i++) {
    await sleep(6000);
    a = (await api("GET", `/v1/${T}/${asset.id}`)).data;
    if (!["AWAITING_UPLOAD", "UPLOAD_COMPLETE"].includes(a.attributes.state)) break;
  }
  console.log(path.basename(file), "asset", a.attributes.state, JSON.stringify(a.attributes.stateDetails || []));
  if (a.attributes.state === "FAILED") process.exit(2);

  // place it on the localization
  const p = (await api("POST", "/v1/appAssetLibraryPlacements", { data: {
    type: "appAssetLibraryPlacements",
    attributes: { placementType },
    relationships: {
      [isVideo ? "video" : "image"]: { data: { type: T, id: asset.id } },
      appStoreVersionLocalization: { data: { type: "appStoreVersionLocalizations", id: loc.id } },
    },
  } })).data;
  console.log("placement", p.attributes.placementType, p.attributes.state);
})().catch((e) => { console.error(e.message); process.exit(1); });
```

Run it once per file:

```bash
export ASC_KEY_ID=MY_KEY_ID ASC_ISSUER_ID=MY_ISSUER_ID
export ASC_KEY_PATH=~/.appstoreconnect/private_keys/AuthKey_MY_KEY_ID.p8
node asc-asset.cjs com.example.myapp header-video-3840x1646.mp4 PRODUCT_PAGE_HEADER_ASSET "My App 1.0 header v2"
node asc-asset.cjs com.example.myapp search-results-video-1920x1280.mp4 APP_STORE_SEARCH_RESULTS_ASSET "My App 1.0 search results v2"
```

All placements came back `ACTIVE`, and the videos sat at `PREPARE_FOR_SUBMISSION` until the version goes to review. Other placement types in the spec include `APP_SCREENSHOT`, `APP_PREVIEW`, `SEARCH_RESULTS_ADS_ASSET`, `TODAY_TAB_ADS_ASSET` and the in-app event assets. The sister guide, [the App Store Connect API guide for screenshots, header and search assets](/blogs/app-store-connect-api-screenshots-header-search-assets), goes deeper: the states you'll see, the rest of the library, and how to read the spec. For submitting a whole version through the API, see [launching an iOS app with the App Store Connect API and an agent](/blogs/launch-ios-app-app-store-connect-api-agent).

Nothing was submitted for review in this session. Everything waits in the 2.0 draft until I submit it myself.

## Submission quirks

Making the visuals was one day. Getting the four apps (Viral Captions, AI Video Editor, Mirror Howl and Panda Stream) ready for App Review on 14 December 2026 took another day of small fixes. Here is each one with what fixed it. The API calls behind them, with scripts, are in [the App Store Connect API guide](/blogs/app-store-connect-api-screenshots-header-search-assets).

### The Media Manager wants a 6.1" iPhone set too

The newer Media Manager in App Store Connect shows the "iPhone with Dynamic Island (medium display)" slot as empty when you only uploaded the 6.7" set (`APP_IPHONE_67`). I resized the same slides to 1179x2556 and uploaded them as `APP_IPHONE_61`:

```bash
mkdir -p iphone-61
for f in iphone/*.png; do
  magick "$f" -resize 1179x2556! -alpha off "iphone-61/$(basename "$f")"
done
```

After that the asset library shows the placement groups `IPHONE_DYNAMIC_ISLAND_MEDIUM_PROFILE`, `IPHONE_DYNAMIC_ISLAND_LARGE_PROFILE` and `IPAD_13_PROFILE`. The new display type had no screenshot set yet, so a replace script has to create the set when it's missing instead of assuming it exists. An iPad-only app (`TARGETED_DEVICE_FAMILY = 2`, like Panda Stream) can leave the iPhone tabs empty.

### TestFlight: every build needs its own beta review

- Each build needs its own Beta App Review approval. An approved older build doesn't carry over to the new one, and TestFlight builds expire after 90 days anyway.
- `POST /v1/betaAppReviewSubmissions` answered `422 ENTITY_UNPROCESSABLE` with "Please try again later" and no reason. We checked the usual causes: "What to Test" was empty for one build, so we filled it; the feedback email and contact were set; `usesNonExemptEncryption` was false; and the builds were made with the release Xcode. It still refused.
- The newer web layout has no Submit button on the TestFlight group page. Check for a pending agreement banner first, then submit in App Store Connect, which shows the real reason instead of a bare 422.

### Support URL, marketing URL and What's New

- **The Support URL can't be a `mailto:` link.** The PATCH answered 409. Put a Support section with your support email on a real page (we added `#support` to each app's GitHub Pages site) and point the Support URL there. The marketing URL can be a different page; ours are the project pages on prosamik.com.
- **What's New can't be set on a first version 1.0.** `whatsNew` answered `409 STATE_ERROR`. Leave it empty until the first update.

### Fields to fill before Add for Review

App Store Connect asks for all of these before Add for Review, and the API can set every one:

- `copyright` on the App Store version.
- The primary and secondary category on the app info. If the secondary already holds the category you want as primary, you get "You may not select the same category twice", so move the secondary first.
- `contentRightsDeclaration` on the app.
- The full age rating declaration. It has about 26 questions, and a new app starts with most of them unset.
- The review contact and the notes for App Review. We copied the contact from the app's TestFlight beta review details.

### App Privacy is web UI only

The App Privacy answers can't be set by API, so do them in App Store Connect:

- An app with no analytics and no server: "Data Not Collected".
- An app with PostHog: Email, User ID, Product Interaction and Diagnostics for "Analytics", plus Coarse Location (from GeoIP) and Device ID (the analytics install ID). All linked to the user, none used for tracking.
- Each data type publishes on its own when you finish its dialog. There is no single publish at the end.
- Adding a purpose to a data type you already saved flipped "Linked to user" back to No for us. Open each type again at the end and check it.

### Review notes for apps that need a companion

Mirror Howl needs Mirror Howl for Mac, and its control feature needs iOS 27 Developer Mode. A reviewer who doesn't know that will reject it, so the App Review notes say:

- how to get the Mac app (a link to the GitHub releases);
- how to test it, step by step;
- that the iOS app uses only public APIs, and that control comes from macOS developer device services, the same ones Xcode uses;
- that everything else works without Developer Mode.

Panda Stream's notes explain where to download the Mac sender and how to pair it, and that going live is optional because it needs a stream key.

### A review-risk checklist

Before submitting I went through each app for the things that commonly get apps rejected:

- **Time-limited passes sold as consumables.** Access that runs out should be a subscription or a non-renewing subscription.
- **Competitor trademarks in keywords**, for example "tiktok editor". Remove them.
- **"Beta" or TestFlight in the App Store description.** The store listing describes the released app.
- **GPL or AGPL code** in an App Store build. Check your own licence and every dependency's.
- **Sign in with Apple** when the app offers Google sign-in.
- **Account deletion** inside the app when it has accounts.
- **Restore Purchases** when it sells anything.

### Two bugs of our own

**HyperFrames video froze in Subclip exports.** A video inside a HyperFrames layer showed its first frame for the whole clip. The renderer only fetched video frames from public HTTPS addresses, and project media was handed to it as a `127.0.0.1` address. A second capture path, used for segment exports and `view_frame` stills, never injected video frames at all. The fix, in the AI Editor code and shipping with the next app build, links project video into the render folder as local files and uses the HyperFrames engine's video frame injector. Inside a HyperFrames layer, project media is referenced like this:

```html
<video id="hero-v" class="clip" src="subclip-media://asset/<ASSET_ID>" muted playsinline
       data-start="0" data-duration="5" data-track-index="1"></video>
```

A shared Subclip project only plays a video on its showcase page when it has a finished full export of its current version. After an edit, export again so the page has a video of the current version.

**The iOS editor rounded the project length up to whole seconds.** A clip ending at 12.03 s gave a 13 s project. Now the length always equals the end of the last item, grows live while you drag, and snaps back when the drag ends. Whatever made your video, check its real length before you upload: the `ffprobe` line in Step 7 prints it.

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
| A second header or search upload with the same `referenceName` was rejected | Reference names can't be reused in the asset library | Give every upload a new `referenceName` (add "v2" or a date) |
| A new header or search video has to replace one that's already placed | The localization already has a placement of that type | `GET /v1/appStoreVersionLocalizations/{id}/placements`, `DELETE /v1/appAssetLibraryPlacements/{id}` for the same type, then place the new asset |
| A visible jump when the video loops | A tween doesn't return to its start, or a scroll moves more or less than one period | End every tween where it started, move scrolls exactly one period with `ease: "none"`, and compare the 0 s and end stills |
| A clip inside a card jumps at the loop point | The clip isn't on its first frame at the end | Crossfade a second copy over the last 0.5 s so it lands on the first frame |
| First versions of three videos were rejected | They showed the app's UI, not what it makes | Show outcomes: finished videos, streams, a device being driven |
| The Media Manager shows the 6.1" iPhone slot as empty | Only the 6.7" set (`APP_IPHONE_67`) was uploaded | Upload 1179x2556 copies as `APP_IPHONE_61`, creating the set if it doesn't exist |
| `POST /v1/betaAppReviewSubmissions` answers 422 "Please try again later" | No reason given; not the empty What to Test, the contact or encryption in our case | Check for a pending agreement banner, then submit in App Store Connect to see the real reason |
| Saving the Support URL answers 409 | A `mailto:` link isn't accepted | Point it at a real page with a Support section |
| Setting What's New answers `409 STATE_ERROR` | The version is the app's first, 1.0 | Skip What's New until the first update |
| "You may not select the same category twice" | The secondary category already holds the category you want as primary | Change the secondary first, then the primary |
| "Linked to user" is No again in App Privacy | Adding a purpose to a saved data type reset it | Reopen each data type at the end and set it again |
| A video in a HyperFrames layer is frozen on its first frame in a Subclip export | Older app builds passed project media to the renderer as a `127.0.0.1` address | Update the app; reference media as `subclip-media://asset/<id>` |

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

In this run: iPhone screenshots at 1290x2796 (the 6.9-inch set), iPad screenshots at 2732x2048 for the 13-inch set, a 3840x1646 header (a 6-second video for all four apps; Viral Captions started with a PNG) with key content inside the safe box at x 1097 to 2743, y 493 to 1154, and a 3:2 search results video at 1920x1280 (up to 3840x2560). The videos are H.264, yuv420p, 30 fps, with no audio track. Confirm the current list in App Store Connect before you export, because Apple changes it.

### Are AI-generated people and hands allowed in App Store screenshots?

I used AI-generated people and hands, and the screens they hold are the real app. The important part is that the app UI shown is real and that captions don't claim features the app doesn't have. Don't present AI people as real customers or testimonials.

### What's the difference between the header image and the search results asset?

The header is the wide image (or video) at the top of the iOS 27 product page, 3840x1646 here. The search results asset is a 3:2 image or video that shows when your app appears in App Store search. They're separate uploads with separate placements, and both are reviewed with the version.

### How long can the search results video be, and does it need sound?

5 to 30 seconds, at 30 or 60 fps. It plays muted, so mine have no audio track at all (`ffmpeg -an`). Each search results video is exactly 5 seconds and each header video about 6 seconds, at 30 fps, built to loop without a jump.

### Can the App Store Connect API upload the header and search results video?

Yes. They go through the App Asset Library: create an image or video asset in the library with a new `referenceName`, upload the bytes, then create a placement of type `PRODUCT_PAGE_HEADER_ASSET` or `APP_STORE_SEARCH_RESULTS_ASSET` on the version's localization. To replace one, delete the old placement of the same type first. Mine came back `ACTIVE`.

### How many screenshots should I upload?

I used 6 per device: a cover with the main promise, then one feature per slide. Apple allows up to 10 per display size. Upload the largest iPhone size and Apple scales it down for smaller iPhones, which is why I deleted the old 6.5-inch set. The newer Media Manager still shows the 6.1-inch "iPhone with Dynamic Island (medium display)" slot as empty, so I also uploaded 1179x2556 copies as `APP_IPHONE_61`.

### What does App Store Connect need before Add for Review works?

Besides screenshots and a build: the copyright, a primary and a secondary category, the content rights declaration, the full age rating questionnaire, a review contact with notes, a Support URL that is a real web page (not `mailto:`), and the App Privacy answers. All but App Privacy can be set with the App Store Connect API; App Privacy is web UI only.

### Can I skip Figma and generate the slides directly?

You can, but keeping Figma in the loop means every slide stays editable by hand. With the MCP, the agent does the repetitive layout and you still fix a headline in ten seconds.

## Next steps

If you want the screenshots without an agent, start with [creating App Store screenshots in Figma by hand](/blogs/how-to-create-app-store-screenshots-figma). For the agent route, set up Figma with [the Figma MCP mockup guide](/blogs/design-app-mockups-figma-ai-agent-mcp), install [Mirror Howl](/projects/mirror-howl) for real screens ([latest release](https://github.com/proSamik/mirror-howl/releases/latest), [TestFlight](https://testflight.apple.com/join/3zDd4t7f)), build the videos in HyperFrames or start from one of the [editable showcase projects](https://www.subclip.app/showcase/1QjBf6T), and use [the App Store Connect API guide](/blogs/app-store-connect-api-screenshots-header-search-assets) for the upload scripts. When you're ready to submit, [launching an iOS app with the App Store Connect API](/blogs/launch-ios-app-app-store-connect-api-agent) covers the rest of the release.
