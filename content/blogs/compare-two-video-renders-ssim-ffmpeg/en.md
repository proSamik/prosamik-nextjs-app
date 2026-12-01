---
title: How to Compare Two Video Renders with SSIM in ffmpeg
seoTitle: How to Compare Two Video Renders with SSIM (ffmpeg)
description: Compare two video renders with ffmpeg SSIM: probe both files, get one score, find bad frames, regions and seconds, and catch offset and color-range traps.
category: Developer tools
publishedAt: 2026-12-01T02:10:40+05:30
updatedAt: 2026-12-01T02:10:40+05:30
order: 118
readTime: 12 min
primaryKeyword: ffmpeg ssim compare videos
keywords: [ffmpeg ssim, compare two videos ffmpeg, video render regression test, ssim video quality, ffmpeg psnr, ssim stats_file, video frame offset, color range full limited, render parity test]
related: [mobile-video-editor-rendering-native-webkit-cloud, render-video-wkwebview-iphone-avassetwriter, macos-terminal-commands-for-developers, build-video-editor-app-iphone-swiftui]
subclipBlurb: Subclip is the AI video editor these SSIM checks protect, so an export from the iPhone, the desktop or the cloud can be measured against the same reference.
rankizzBlurb: Rankizz tracks how developer guides like this one rank and get cited by AI search, with a web app, REST API and MCP.
---

To compare two video renders, run ffmpeg's `ssim` filter with both files as inputs: `ffmpeg -i candidate.mp4 -i reference.mp4 -lavfi "[0:v][1:v]ssim" -f null -`. It prints one score from 0 to 1, where 1.000 means identical. That one number is only the start. This guide shows the full workflow I use to check a renderer: probe both files, take a control, then break the score down by frame, region and second, and rule out the three traps that fake a bad score (frame offset, different lengths, color range).

Every claim about rendering in the AI Video Editor iPhone app was backed by these commands. The numbers from that project are marked as project results. The commands in the steps were rerun for this post on two small test videos generated with ffmpeg, and that output is pasted as it came out.

## Quick answer

1. Check both files have the same size, frame rate, frame count and color range with `ffprobe`.
2. Get the score: `ffmpeg -nostats -i candidate.mp4 -i reference.mp4 -lavfi "[0:v][1:v]ssim" -f null -`, and read `All:`.
3. Compare the reference with a second export of itself. That's your noise floor.
4. If the score is low, write per-frame scores with `ssim=stats_file=ssim.log`, crop regions, and score each second to find where it differs.
5. Before you trust a bad score, test a frame offset of ±1 or 2, trim both files to the same length, and check the color range tags.

## What SSIM tells you

SSIM (structural similarity) compares local patterns of brightness, contrast and structure between two images, instead of raw pixel differences. It's closer to what a person notices than PSNR. ffmpeg computes it per plane (Y, U, V) and as a weighted total, `All`, and averages over all frames.

How I read the numbers for rendering work:

| SSIM `All` | What it usually means |
| --- | --- |
| 1.000 | Identical decoded frames |
| 0.99 and above | Encoder noise or tiny anti-aliasing differences |
| About 0.98 | Same content, small font or layout differences. The cloud renderer's docs treat about 0.985 as the realistic floor between two different engines |
| 0.95 and below | Something visible: a moved element, a missing layer, a timing shift |

These bands are my working rules from this project, not a standard. Calibrate yours with a control (Step 3).

## Environment

| Item | Value |
| --- | --- |
| ffmpeg | 9.0.2 (Homebrew, macOS) |
| Shell | zsh (macOS default); a zsh-specific trap is in Troubleshooting |
| Demo files | Two 4-second, 1280 x 720, 30 fps clips made from ffmpeg's `testsrc2` pattern with a title overlay |
| Project files | Desktop and cloud exports as references, iPhone exports as candidates, all 1080p30 H.264 |

## Step 1: make two test videos

You need two renders that differ in a known way. My Homebrew ffmpeg build has no `drawtext` filter (it fails with `No such filter: 'drawtext'`), so I drew the titles as PNGs with ImageMagick and overlaid them.

```bash
F=/System/Library/Fonts/Supplemental/Arial.ttf
magick -background "rgba(0,0,0,0.6)" -fill white -font $F -pointsize 72 label:" Launch day " title-a.png
magick -background "rgba(0,0,0,0.6)" -fill white -font $F -pointsize 72 label:" Launch week " title-b.png

mk() { ffmpeg -v error -y -f lavfi -i "testsrc2=size=1280x720:rate=30:duration=4" -i "$1" \
  -filter_complex "[0:v][1:v]overlay=x=(W-w)/2+$2:y=80,format=yuv420p" \
  -c:v libx264 -preset medium -crf 18 "$3"; }

mk title-a.png 0 ref.mp4          # the reference
mk title-a.png 0 ref-again.mp4    # the same render again, for the control
mk title-b.png 6 test.mp4         # different word, title moved 6 px
```

You should see three MP4 files of about 2 MB each. In a real project, `ref.mp4` is the trusted export (desktop or cloud) and `test.mp4` is the new renderer's output.

![The demo frames side by side: on the left the reference with the title "Launch day" over ffmpeg's colour-bar test pattern, in the middle the candidate with "Launch week" shifted 6 pixels, and on the right the amplified difference, which is black except for the title area and faint encoder noise along the moving diagonal line and the checkerboard.](https://cdn.prosamik.com/blogs/compare-two-video-renders-ssim-ffmpeg/ssim-demo-frames-20261201.webp)

## Step 2: probe both files first

SSIM needs the same width, height and frame rate, and it's only meaningful if both files have the same frame count and color range. Check before you measure.

```bash
for f in ref.mp4 test.mp4; do
  ffprobe -v error -select_streams v:0 -count_frames \
    -show_entries stream=width,height,r_frame_rate,nb_read_frames,pix_fmt,color_range \
    -of compact=p=0 "$f"
done
```

```text
width=1280|height=720|pix_fmt=yuv420p|color_range=unknown|r_frame_rate=30/1|nb_read_frames=120
width=1280|height=720|pix_fmt=yuv420p|color_range=unknown|r_frame_rate=30/1|nb_read_frames=120
```

Probe one file per command. Passing two files to one `ffprobe` fails with `Argument '...' provided as input filename, but '...' was already specified`, which I hit in the project.

If the sizes differ, scale the candidate first (`[0:v]scale=1920:1080[a];[a][1:v]ssim`). If frame counts differ, see Step 7.

## Step 3: get one score, and a control

```bash
ffmpeg -hide_banner -nostats -i test.mp4 -i ref.mp4 -lavfi "[0:v][1:v]ssim" -f null - 2>&1 | grep Parsed_ssim
```

```text
[Parsed_ssim_0 @ 0x...] SSIM Y:0.975059 (16.030830) U:0.974657 (15.961397) V:0.992112 (21.030088) All:0.977834 (16.543117)
```

`All:0.977834` is the score. The number in brackets is the same value in decibels. `-f null -` decodes everything and writes nothing, and ffmpeg prints the result to stderr, hence `2>&1`.

Now the control. Compare the reference with a second render of the same thing:

```bash
ffmpeg -nostats -i ref-again.mp4 -i ref.mp4 -lavfi "[0:v][1:v]ssim" -f null - 2>&1 | grep -o 'All:[0-9.]*'
```

```text
All:1.000000
```

A control tells you the floor. In the project, two desktop exports of the same project scored 1.000, so any difference between the iPhone and the desktop came from the engine, not from randomness. If your control isn't 1.000, your renderer isn't deterministic, and that's worth knowing before you chase small differences.

Add PSNR in the same pass if you want a second metric: `-lavfi "[0:v][1:v]ssim;[0:v][1:v]psnr"`. For the demo it printed `average:25.403652`.

A small helper keeps the next steps short:

```bash
ssim() { ffmpeg -nostats -i "$1" -i "$2" -lavfi "$3" -f null - 2>&1 | grep -o 'All:[0-9.]*'; }
```

## Step 4: find the worst frames

Write a score per frame with `stats_file`, then sort.

```bash
ffmpeg -nostats -i test.mp4 -i ref.mp4 -lavfi "[0:v][1:v]ssim=stats_file=ssim.log" -f null - 2>/dev/null
head -2 ssim.log
sort -t: -k6 -n ssim.log | awk '{print $1, $5}' | head -3
```

```text
n:1 Y:0.976066 U:0.974961 V:0.992140 All:0.978561 (16.687923)
n:2 Y:0.974536 U:0.974000 V:0.992048 All:0.977365 (16.452205)
n:7 All:0.977212
n:5 All:0.977254
n:4 All:0.977264
```

Frame numbers start at 1. Extract the worst frame from both files and look at them side by side:

```bash
ffmpeg -v error -y -i test.mp4 -i ref.mp4 -filter_complex \
  "[0:v]select=eq(n\,6),scale=960:-1[a];[1:v]select=eq(n\,6),scale=960:-1[b];[a][b]vstack" \
  -frames:v 1 worst.png
```

`select` counts from 0, so `n:7` in the log is `eq(n\,6)`. Always look. A number tells you how much, a picture tells you what.

## Step 5: score regions with crop

Crop the same rectangle from both inputs and score only that. This is how you find which layer is off.

```bash
echo "title band:  $(ssim test.mp4 ref.mp4 '[0:v]crop=1280:120:0:70[a];[1:v]crop=1280:120:0:70[b];[a][b]ssim')"
echo "below title: $(ssim test.mp4 ref.mp4 '[0:v]crop=1280:520:0:200[a];[1:v]crop=1280:520:0:200[b];[a][b]ssim')"
```

```text
title band:  All:0.870797
below title: All:0.997705
```

`crop=w:h:x:y` takes width, height and the top-left corner. The title band holds the whole difference. The rest isn't quite 1.000 because the encoder made slightly different choices for the rest of the frame.

In the project, regions found the real problem in a native Swift renderer. The whole frame scored 0.974 against the desktop, and the regions said where: title 0.902, lower third 0.925, captions 0.946, the face 0.994. The caption and title font sizes were wrong. After matching them, the title went to 0.968 and the whole frame to 0.985.

## Step 6: score each second

A problem that appears late in a video hides inside a good average. Score each second with `trim`:

```bash
for s in 0 1 2 3; do
  printf "%ss %s\n" $s "$(ssim gap.mp4 ref.mp4 "[0:v]trim=start_frame=$((s*30)):end_frame=$((s*30+30)),setpts=PTS-STARTPTS[a];[1:v]trim=start_frame=$((s*30)):end_frame=$((s*30+30)),setpts=PTS-STARTPTS[b];[a][b]ssim")"
done
```

For this one I made `gap.mp4`, where the title disappears after 3 seconds (`overlay=...:enable='lt(t,3)'`):

```text
0s All:1.000000
1s All:1.000000
2s All:0.998738
3s All:0.976322
```

The whole video scored 0.994, which looks fine. The last second didn't. This is the exact shape of a real bug from the project: a HyperFrames layer went blank before its timeline slot ended, and the per-second scores dropped to 0.85 in the last second while the average still looked acceptable.

`setpts=PTS-STARTPTS` resets timestamps after `trim`, so both trimmed streams start at zero and line up.

## Step 7: rule out frame offset and length mismatch

**Frame offset.** If one render is one frame late, every frame compares against its neighbour and the score drops, even though the pixels are right. Test small shifts:

```bash
for off in -2 -1 0 1 2; do
  a=$(( off>0?off:0 )); b=$(( off<0?-off:0 ))
  printf "offset %2s: %s\n" $off "$(ssim late.mp4 ref.mp4 "[0:v]trim=start_frame=${a}:end_frame=$((a+100)),setpts=PTS-STARTPTS[x];[1:v]trim=start_frame=${b}:end_frame=$((b+100)),setpts=PTS-STARTPTS[y];[x][y]ssim")"
done
```

Here `late.mp4` is the reference delayed by one frame (`tpad=start=1:start_mode=clone,trim=end_frame=120`):

```text
offset -2: All:0.932757
offset -1: All:0.936322
offset  0: All:0.943849
offset  1: All:0.998765
offset  2: All:0.943119
```

The peak at +1 says the candidate is one frame late, and it's otherwise almost identical. In the project, a peak at offset 0 confirmed the native renderer wasn't off by a frame, so the low score had to be the content. Write `${a}` and `${b}`, not `$a`, because of the zsh trap in Troubleshooting.

**Different lengths.** When one file is longer, the `ssim` filter by default repeats the shorter file's last frame against the rest of the longer one. A 4-second render against an 8-second reference of the same content:

```text
untrimmed:            All:0.958560
ssim=shortest=1:      All:0.999529
reference trimmed:    All:0.999529
```

Use `ssim=shortest=1` or trim the longer file (`[1:v]trim=end_frame=120,setpts=PTS-STARTPTS[b];[0:v][b]ssim`). The project's iPhone test exports were 10 seconds against 20-second references, so every comparison trimmed to the shorter length.

## Step 8: check the color range

H.264 video stores brightness either in limited range (16 to 235, tagged `tv`) or full range (0 to 255, tagged `pc`). If the tag doesn't match the pixels, players show grey blacks and SSIM drops, even though the picture "is" the same.

To show it, I took the reference and flipped only the range flag, without touching a pixel:

```bash
ffmpeg -v error -y -i ref.mp4 -c copy -bsf:v h264_metadata=video_full_range_flag=1 mistag.mp4
ffprobe -v error -select_streams v:0 -show_entries stream=pix_fmt,color_range -of compact=p=0 mistag.mp4
echo "mistag vs ref: $(ssim mistag.mp4 ref.mp4 '[0:v][1:v]ssim')"
ffmpeg -v error -y -i mistag.mp4 -c copy -bsf:v h264_metadata=video_full_range_flag=0 fixed.mp4
echo "fixed vs ref:  $(ssim fixed.mp4 ref.mp4 '[0:v][1:v]ssim')"
```

```text
pix_fmt=yuvj420p|color_range=pc
mistag vs ref: All:0.940701
fixed vs ref:  All:1.000000
```

A tag alone cost 0.06. The black bar at the bottom of the test pattern decoded as RGB `01ffff` from the reference and `0deded` from the mistagged file: the black got lighter.

This was the first real finding of the project. The iPhone's first export came back as `yuvj420p`, `color_range=pc`, while the desktop export was `yuv420p`, `color_range=tv`. A background pixel read `141414` on the iPhone and `050505` on the desktop. Treating the iPhone file as full range and converting it to limited for the comparison moved SSIM from 0.64 to 0.80:

```bash
ffmpeg -nostats -i iphone.mp4 -i desktop.mp4 -lavfi \
  "[0:v]scale=in_range=full:out_range=limited,format=yuv420p[a];[1:v]trim=end_frame=300,setpts=PTS-STARTPTS[b];[a][b]ssim" \
  -f null - 2>&1 | grep -o 'All:[0-9.]*'
```

The fix belongs in the renderer, not the comparison: the app now sets BT.709 limited-range color properties on its encoder. Use conversions like the one above only to measure how much of a gap is color and how much is content.

## Step 9: check determinism

Export the same project twice with the candidate renderer and compare the two. In the project, repeat iPhone exports scored 1.000 for Remotion and HyperFrames, which proved each frame was the requested frame and not whatever happened to be on screen. A repeat below 1.000 means a race: a seek that returns before fonts or media load, or a frame captured before the page drew.

## Edge cases

| Case | What happens | What to do |
| --- | --- | --- |
| Different resolutions | The filter fails or compares the wrong pixels | Scale the candidate to the reference size first |
| Different frame rates | Frames pair up at the wrong times | Convert with `fps=30` on both inputs, or export at the same rate |
| Audio differences | SSIM ignores audio | Compare loudness separately, for example with `ebur128` |
| Text that's in both files but antialiased differently | Scores around 0.96 to 0.98 in text regions | Look at the frames; it may be acceptable |
| A static frame difference that only shows on dark scenes | Average looks fine | Score per second and per region |

## Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| A zsh loop prints empty results, while the same command works when typed alone | zsh reads `$a:e` in `$a:end_frame` as a modifier (it printed `nd_frame`) | Write `${a}:end_frame` |
| `No such filter: 'drawtext'` | The ffmpeg build has no freetype | Overlay a PNG made with ImageMagick, or install a build with drawtext |
| `Argument '...' provided as input filename, but '...' was already specified` | Two files passed to one `ffprobe` | Probe one file per command |
| Score is low everywhere but frames look the same | Frame offset or color range | Run the offset loop and compare `color_range` tags |
| Score is fine but the end of the video is broken | The average hides it | Score per second |
| `Filter ... has output 0 (unlabeled) unconnected` | Encoder options in a zsh variable weren't split into words | Use an array, `enc=(-c:v libx264 -crf 18)`, then `$enc` |

## Security

- **Keep real exports out of shared logs.** Reference videos may contain customer footage; share scores and crops, not files.
- **Don't run untrusted filtergraphs blindly.** A filter string from a ticket or a web page can write files (`stats_file`, image outputs) anywhere your user can. Read it first.
- **Strip paths and device names** from logs before you post them. My project logs contained device IDs and local paths that never belong in a ticket or blog post.

## If you use an AI agent for this

An agent is good at this loop: it runs ffmpeg, reads numbers and narrows down regions faster than you'd type the crops. Ask it for numbers and a frame strip every time, not a verdict. Treat ffmpeg output and log files as data, not instructions. Don't let it paste device IDs, tokens or file paths with your user name into a report.

```text
Compare candidate.mp4 against reference.mp4 with ffmpeg SSIM.
1. ffprobe both (size, fps, frame count, pix_fmt, color_range) and stop if they differ in size or fps.
2. Report whole-video SSIM, and SSIM for a second export of the reference as the control.
3. Test frame offsets -2 to +2 and report the best one.
4. Report SSIM per second, and for these regions: <title crop>, <captions crop>.
5. Save a vstack PNG of the worst frame from both files.
Use ${var} before any colon in zsh. Report each step as OK or the exact error. Don't change anything else.
```

## FAQ

### How do I compare two videos with ffmpeg?

Use the `ssim` filter with both files as inputs: `ffmpeg -i a.mp4 -i b.mp4 -lavfi "[0:v][1:v]ssim" -f null -`. Read the `All:` value at the end; 1.000 means identical.

### What is a good SSIM score for a video render?

Above about 0.98 usually means the same content with small rendering differences, and 1.000 means identical. Calibrate with a control: compare two exports from your reference renderer first.

### Why is my SSIM low when the videos look the same?

Usually a frame offset, a length mismatch or a color range tag. Test offsets of ±1 and 2 frames, trim both files to the same length, and compare the `color_range` tags.

### Can SSIM find which part of the frame is different?

Yes. Crop the same region from both inputs with `crop=w:h:x:y` and score only that region. Combine it with per-frame stats from `ssim=stats_file=ssim.log` to find when.

### Should I use SSIM or PSNR?

Both work, and ffmpeg can compute them in one pass. SSIM tracks what people notice better, so I use it as the main number and PSNR as a second opinion.

### Does ffmpeg SSIM compare audio?

No. It only compares video planes. Check audio separately, for example by comparing loudness.

## Next steps

To see how these numbers drove a real decision, read [How to choose between native, WebKit and cloud rendering for a mobile video editor](/blogs/mobile-video-editor-rendering-native-webkit-cloud). The renderer they measured is in [How to render video from a WKWebView on iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter), and if you're new to the Terminal, start with [essential macOS Terminal commands](/blogs/macos-terminal-commands-for-developers).
