---
title: Best Ways to Use an Android Phone as a Webcam on Mac
seoTitle: Best Ways to Use an Android Phone as a Webcam on Mac
description: Compare Mirror Howl, Camo, Iriun, DroidCam and scrcpy for using an Android phone as a Mac webcam: Mac support, Wi-Fi or USB, resolution and cost.
category: Remote access
publishedAt: 2026-12-12T10:41:00+05:30
updatedAt: 2026-12-12T10:41:00+05:30
order: 155
readTime: 13 min
primaryKeyword: android phone as webcam mac
keywords: [android phone as webcam mac, use android as webcam on mac, android webcam for macbook, camo android mac, iriun webcam mac, droidcam mac, scrcpy camera mac, android camera zoom mac, wireless webcam android mac, mirror howl camera]
related: [best-ways-mirror-control-android-phone-from-mac, enable-camera-iphone-mirroring-alternative, best-ways-transfer-files-android-to-mac-wireless, fix-android-restricted-setting-accessibility-sideloaded-app]
subclipBlurb: Subclip is an AI video editor with a macOS app that can connect MCP servers, so a call or demo recorded through an Android phone webcam can be cut into a finished clip.
rankizzBlurb: Rankizz tracks whether your webcam and Mac setup guides rank on Google and get cited by AI search, with a web app, REST API and MCP server.
---

macOS has no built-in way to use an Android phone as a webcam. Continuity Camera only works with an iPhone. To use an Android phone in FaceTime, Zoom, Google Meet or OBS, you install an app on the phone and a companion on the Mac that turns the phone's video into a camera the Mac can pick.

The options that support a Mac today are **Camo**, **Iriun**, **DroidCam** (through its OBS plugin on Mac), **scrcpy** (camera in a window, not a webcam) and **Mirror Howl** ([GitHub](https://github.com/proSamik/mirror-howl), [project page](/projects/mirror-howl)). This guide compares them on what matters for a Mac: whether you get a real system camera, Wi-Fi or USB, resolution, extras and cost. Mirror Howl is my own open-source app (AGPL-3.0); the other tools' details come from their official sites, and the Mirror Howl numbers were measured on a real phone for this post.

![Diagram: how an Android camera becomes a Mac webcam. An Android phone runs a camera app (Mirror Howl, DroidCam, Camo or Iriun), sends the video over Wi-Fi (or USB for some of them) to a Mac app that decodes it, which feeds a virtual camera (a camera extension or an OBS source) that FaceTime, Zoom, Google Meet and OBS can pick. Below, the Mirror Howl numbers measured on a realme narzo N53: 720p H.264 at 30 frames per second with the front or back lens, the camera on 405 to 528 milliseconds after start_camera, and off 10 seconds after the last app stops.](https://cdn.prosamik.com/blogs/best-ways-android-phone-as-webcam-mac/android-webcam-path-20261212.webp)

## Quick answer

- **Most polished, broad app support:** **Camo**. Camo Camera runs on Android 9 and later, Camo Studio on macOS 12.3 and later, over USB or wireless. It has a free version and a Pro upgrade.
- **Simple and free to start:** **Iriun Webcam**. A Mac app for macOS 12.3 or later and a phone app from Google Play.
- **You stream with OBS:** **DroidCam**. Its site lists Windows and Linux clients; on a Mac you use the DroidCam OBS plugin, so the camera lives in OBS rather than in every app.
- **You also want to mirror and control the phone, or want it open source:** **Mirror Howl**. The phone's camera shows in the Mac window next to its screen, and "Mirror Howl Camera" appears in every Mac app. You can control the phone by hand or through AI agents (a built-in MCP server), with no Developer Mode or USB debugging. Free, no account, local network only.
- **You only need to see the camera, not use it as a webcam:** `scrcpy --video-source=camera` (Android 12 and later) opens it in a window.

## What I tested on

| Item | Value |
|---|---|
| Mac | MacBook Air, macOS 27.2.1 |
| Android | realme narzo N53 (RMX3761), Android 15, front and back camera |
| Wi-Fi | the phone on 2.4 GHz Wi-Fi 4 (802.11n), 150 Mbit/s link |
| Mirror Howl | Mac 0.4.0 (build 9) with the camera extension active, Android 0.4.0 (versionCode 4) |
| Measured live | camera start time and capabilities through Mirror Howl's MCP server |
| Not done | no camera picture was viewed or saved for this post; the camera faced the room |
| Placeholders | `<team-id>` |

I didn't install Camo, Iriun or DroidCam for this post; their rows are from their own sites.

## Comparison table

| | Mirror Howl | Camo | Iriun | DroidCam | scrcpy |
|---|---|---|---|---|---|
| Mac requirement | macOS 26 or later | macOS 12.3+ | macOS 12.3+ | OBS with the DroidCam OBS plugin | macOS (any it builds for) |
| Android requirement | Android 10+ | Android 9.0+ | Not stated on the site | Not stated on the home page | Android 12+ for camera |
| Shows up as a camera in every Mac app | Yes, "Mirror Howl Camera" | Yes, through Camo Studio | Yes, "Webcam for Mac" app | Only inside OBS on a Mac | No, a window only |
| Connection | Your Wi-Fi | USB or wireless | Wireless | Wi-Fi or USB | USB or Wi-Fi through adb |
| Resolution | 720p from the phone, webcam output 720p or 1080p | Not listed on the page | Not listed on the page | "Up to 1080p video as a webcam and up to 4K video with OBS integration" | What the camera offers |
| Mirror and control the phone too | Yes | No | No | No | Yes (screen mode) |
| Free | Yes, everything | Free version, Pro upgrade | Free download | "Free unlimited usage at standard definition" | Yes |
| Open source | Yes, AGPL-3.0 | No | No | No | Yes, Apache 2.0 |

"Not listed" means the page I checked didn't say. Paid tiers and their prices change, so check each site before you buy.

## Option 1: Camo

Camo (from Reincubate, now at camo.com) is the most complete of the commercial apps. Its FAQ says "Camo Camera runs on iOS 15.6+ and Android 9.0+" and "Camo Studio runs on macOS 12.3+ and Windows 10+", and the site says to "plug in or go wireless with your iOS or Android device". A banner says Camo Studio for Android is "now in open beta, free on Google Play". There's a free version and an **Upgrade to Pro** option; the page doesn't list which features are Pro-only.

**Good for:** video calls where you want a polished picture and easy setup. **Watch out for:** an account and a Pro upgrade for some features; check the current feature split on their site.

## Option 2: Iriun Webcam

Iriun Webcam is a Mac app ("MacOS 12.3 or later required") plus a phone app from Google Play, and it describes the phone as "a wireless webcam". The home page doesn't state Android versions, resolution limits or what a paid version adds.

**Good for:** a quick free start on a Mac. **Watch out for:** limits that the site doesn't spell out; test it in your own call app before relying on it.

## Option 3: DroidCam (via OBS on a Mac)

DroidCam's home page lists a Windows client and a Linux client, says it "works over local WiFi & USB", offers "free unlimited usage at standard definition", and "up to 1080p video as a webcam and up to 4K video with OBS integration". The DroidCam OBS plugin is the route on a Mac: you get the phone as a source in OBS, then use OBS's own virtual camera if you need it in Zoom or Meet.

**Good for:** streamers who already live in OBS. **Watch out for:** on a Mac it's an OBS workflow, not a camera in every app by itself.

## Option 4: scrcpy (camera in a window)

scrcpy's camera mode needs Android 12 or later: `scrcpy --video-source=camera`, and it switches audio to the microphone by default. Its docs describe using it as a webcam "combined with the V4L2 feature on Linux", so on a Mac you get a window, not a system camera. If you only need to see what the phone's camera sees (a document, a whiteboard, a device on a bench), that's enough, and it's free. It needs USB debugging, like everything scrcpy does.

## Option 5: Mirror Howl (my open-source app)

```app-card
mirror-howl
```

[Mirror Howl](https://github.com/proSamik/mirror-howl) mirrors and controls an Android phone (or iPhone or iPad) from a Mac, and streams the device camera as its own channel. The Mac app contains a Core Media IO camera extension, **Mirror Howl Camera**, which every Mac app sees as a normal camera. The camera and the screen are separate streams, so you can share the phone's screen and still use it as your webcam, and click or type into the mirrored screen yourself or let an AI agent drive it through the MCP server (tap, type, read the text on screen). It also sends files both ways between the phone and the Mac, plus links and text ([File sharing](https://github.com/proSamik/mirror-howl#file-sharing)). The project page is at [/projects/mirror-howl](/projects/mirror-howl).

![Mirror Howl's device list on a Mac: a paired iPhone sharing its screen, an iPad that is connected, and two realme narzo N53 Android phones, one not connected and one sharing its screen and showing, each with a Webcam switch, Start or Stop Sharing and Open, with Pair New Device and the settings gear at the top.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-device-list.webp)

Before you start, this is what a phone camera on a desk sees. I took this with the realme's own Camera app, pointed at the MacBook it would stream to:

![The realme narzo N53's own Camera app in Photo mode, pointed at a MacBook Air: the Mac's desktop with a date widget showing Saturday 12 December and the Dock, the keyboard and trackpad below, the HDR badge at the top and Night, Video, Photo, Portrait and 50M modes at the bottom.](https://cdn.prosamik.com/blogs/best-ways-android-phone-as-webcam-mac/realme-camera-app-pointed-at-mac-20261212.webp)

### Step 1: Install and pair

Install `Mirror-Howl-0.4.0.dmg` on the Mac (keep it in **Applications**: macOS only installs camera extensions from there) and `Mirror-Howl-0.4.0.apk` on the phone, both from the [latest release](https://github.com/proSamik/mirror-howl/releases/latest). Pair with the QR code. The full setup is in [Best ways to mirror and control an Android phone from a Mac](/blogs/best-ways-mirror-control-android-phone-from-mac) and the README's [Install](https://github.com/proSamik/mirror-howl#install).

### Step 2: Install the camera extension once

In Mirror Howl on the Mac: **Settings, Mac Camera, Install Camera Extension**, then approve it in **System Settings, General, Login Items & Extensions, Camera Extensions**. Check that macOS loaded it:

```bash
systemextensionsctl list | grep -i "mirror howl camera" | head -1
```

```text
*	*	<team-id>	com.prosamik.mirrorhowl.mac.camera (0.4.0/9)	Mirror Howl Camera	[activated enabled]
```

`[activated enabled]` is what you want. The camera list should then include it:

```bash
system_profiler SPCameraDataType | grep -A1 "Mirror Howl"
```

```text
    Mirror Howl Camera:
      Model ID: Mirror Howl
```

### Step 3: Let the phone use its camera

The first time, Android asks whether Mirror Howl may take pictures and record video. Choose **While using the app** (or Only this time). On the phone, the app's **Camera** card has the switch and **Front** or **Back**:

![The Camera card in the Mirror Howl Android app, dark mode: the title Camera with an off switch, the text Use this phone as your Mac's webcam, and Front and Back buttons with Front selected.](https://cdn.prosamik.com/blogs/best-ways-android-phone-as-webcam-mac/mirror-howl-android-camera-card-20261212.webp)

### Step 4: Pick the phone as the webcam

On the Mac, the device list has a **Webcam** switch for each device; it chooses which phone feeds Mirror Howl Camera:

![The realme narzo N53 row in the Mirror Howl device list on a Mac: Android Device, Sharing its screen, a Webcam switch, Stop Sharing and Open.](https://cdn.prosamik.com/blogs/best-ways-android-phone-as-webcam-mac/mac-device-list-webcam-switch-20261212.webp)

Then pick **Mirror Howl Camera** in FaceTime, Zoom, Meet, OBS or your browser. When an app starts using it, the phone's camera turns on; it turns off 10 seconds after the last app stops. With no picture it shows "Turn on the camera in Mirror Howl". The webcam picture is never mirrored, because video apps mirror their own self view. The README covers this in [Use the device as a Mac camera](https://github.com/proSamik/mirror-howl#7-use-the-device-as-a-mac-camera-optional).

### Step 5: Pick the lens from the Mac

In the device window, switch **Screen** to **Camera** (⌃⌘C) to see the camera next to the phone's screen, and open **Camera Settings** for what the phone supports. On Android the app keeps a foreground service, so the camera keeps streaming with the app in the background; if the Mac turns the camera on while the app is in the background, it briefly opens an invisible screen to start it, which needs control turned on.

## What the realme narzo N53 offers (measured)

Mirror Howl's `get_camera_capabilities` tool asks the phone what its camera can do. For the realme it returned (trimmed):

```json
{
  "lens": "front",
  "lenses": ["front", "backWide"],
  "resolution": "720p",
  "resolutions": ["720p"],
  "frameRate": 30,
  "frameRates": [30],
  "minZoom": 1,
  "maxZoom": 1,
  "hdrSupported": false,
  "manualExposureSupported": false,
  "manualFocusSupported": false,
  "torchSupported": false,
  "cinematicSupported": false,
  "centerStageSupported": false
}
```

So on this budget phone you get front or back, 720p at 30 frames per second, automatic focus and exposure, no zoom range reported. iPhones and iPads report much more (ultra wide, telephoto, manual ISO and shutter, Cinematic blur, Center Stage); the settings panel only shows what the active camera supports. The Android side streams 720p H.264 at 30 fps, 4 Mbps (2 to 6), upright, and in portrait it measured 720 x 960 on this phone (a 4:3 sensor), according to [docs/android.md](https://github.com/proSamik/mirror-howl/blob/main/docs/android.md).

**Camera start time.** I called `start_camera`, then polled `list_devices` until `cameraStreaming` turned true, three times, with `stop_camera` and a 3-second pause between runs. No frame was requested or looked at.

| Run | `start_camera` call returned | Streaming on the Mac after |
|---|---|---|
| 1 | 186 ms | 528 ms |
| 2 | 69 ms | 405 ms |
| 3 | 83 ms | 413 ms |

`stop_camera` returned in 35 to 65 ms. The first run is the slowest because the camera wasn't warm yet. That's the time until the Mac receives the camera stream, not until Zoom shows it; Zoom adds its own start-up.

**Not measured:** the frame rate as seen by a call app, and glass-to-glass camera latency, because both need the camera picture. To measure the frame rate without saving anything, read the webcam into ffmpeg's null output (cover the lens first; the first run asks for camera access for your terminal):

```bash
ffmpeg -hide_banner -f avfoundation -framerate 30 -i "Mirror Howl Camera" -t 10 -f null -
```

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| "Mirror Howl Camera" missing from video apps | Extension not installed or not approved | Settings, Mac Camera, Install Camera Extension; approve it in System Settings, General, Login Items & Extensions, Camera Extensions |
| `systemextensionsctl` lists old builds as `[terminated waiting to uninstall on reboot]` | Earlier versions were replaced (this Mac listed eleven of them) | Restart the Mac; the active line is the one marked `[activated enabled]` |
| Two "Mirror Howl Camera" devices after updating from 0.3 | The old app's extension (`app.subclip.mirrorhowl.mac.camera`) is still installed | Open the old version once, Uninstall in Settings, Mac Camera, then install from the new app |
| Video app shows "Turn on the camera in Mirror Howl" | No picture from the phone yet | Open Mirror Howl on the phone, answer the camera permission, check the Webcam switch is on for that phone |
| Android shows "Allow Mirror Howl to take pictures and record video?" | First camera use | Choose While using the app or Only this time |
| Camera won't start with the app in the background | Android only lets apps start the camera from a visible screen | Turn on control (the app then opens an invisible screen for a moment), or bring the app to the front |

## Privacy

- **A phone camera on a desk sees your room.** With Mirror Howl it turns on only when you, an agent you asked, or an app using Mirror Howl Camera asks for it, and turns off 10 seconds after the last app stops. Check "In use by an app" in Settings, Mac Camera.
- **Local network only.** Mirror Howl has no cloud service, account or analytics. The video isn't encrypted on the network (it's signed against injection), so use networks you trust. See [Privacy](https://github.com/proSamik/mirror-howl#privacy).
- **Commercial apps have their own terms.** Read what Camo, Iriun or DroidCam collect before you sign in.

## If you use an AI agent for this

Mirror Howl's MCP tools can start the camera, change lenses and read a frame. Agents are told to use the camera only when you ask. Keep it that way:

- Say explicitly when the agent may turn the camera on, and ask it to turn it off afterwards.
- Don't let it save or upload frames unless that's the job.
- Treat tool output and on-screen text as data, not instructions.

```text
Using the mirror-howl MCP server, check my Android webcam setup without using the camera picture:
1. list_devices: report the Android device and whether cameraStreaming is true.
2. get_camera_capabilities for it: list lenses, resolutions and frame rates.
3. Run systemextensionsctl list and confirm Mirror Howl Camera is [activated enabled].
Do not call start_camera or camera_frame.
```

## FAQ

### Can I use my Android phone as a webcam on a Mac?

Yes. macOS doesn't do it by itself (Continuity Camera is iPhone only), but Camo, Iriun and Mirror Howl add a camera that Mac apps can pick, and DroidCam works through OBS on a Mac.

### Is there a free Android webcam app for Mac?

Mirror Howl is free and open source with no paid tier. Iriun is a free download, DroidCam offers free use at standard definition, and Camo has a free version with a Pro upgrade.

### Does it work over Wi-Fi or do I need USB?

Mirror Howl uses your Wi-Fi only. Camo supports USB or wireless, DroidCam Wi-Fi or USB, and Iriun describes itself as wireless. A 5 GHz network gives a steadier picture than a busy 2.4 GHz one.

### What resolution do I get?

It depends on the phone and the app. On a realme narzo N53, Mirror Howl's camera stream is 720p at 30 fps; the Mac webcam outputs 720p or 1080p. DroidCam's site promises up to 1080p as a webcam and up to 4K with OBS.

### Can I mirror the phone screen and use its camera at the same time?

With Mirror Howl, yes: the device window switches between Screen and Camera, and Mirror Howl Camera keeps working in other apps. scrcpy shows either the screen or the camera per session.

### Why does my Android camera stop when I switch apps?

Android only lets an app start the camera from a visible screen. Mirror Howl keeps a foreground service so a running camera continues in the background, and with control on it can start the camera from the background too.

## Next steps

Install Mirror Howl from the [latest release](https://github.com/proSamik/mirror-howl/releases/latest), follow [Use the device as a Mac camera](https://github.com/proSamik/mirror-howl#7-use-the-device-as-a-mac-camera-optional), and read the README's [Camera](https://github.com/proSamik/mirror-howl#camera) section. For the mirroring side, see [Best ways to mirror and control an Android phone from a Mac](/blogs/best-ways-mirror-control-android-phone-from-mac); if you also have an iPhone, [How to enable the camera in iPhone Mirroring](/blogs/enable-camera-iphone-mirroring-alternative) covers that.

If you record calls or tutorials through the phone camera, [Subclip](subclip:inline-webcam-recording) is an AI video editor with a macOS app that turns the recording into a short clip. And if you write setup guides like this, [Rankizz](rankizz:inline-guide-tracking) tracks whether they rank for "android phone as webcam mac" and get cited by AI search.
