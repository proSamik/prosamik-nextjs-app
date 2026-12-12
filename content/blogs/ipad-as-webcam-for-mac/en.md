---
title: How to Use an iPad as a Mac Webcam
seoTitle: How to Use an iPad as a Mac Webcam (Continuity Camera Won't)
description: Continuity Camera only works with an iPhone. Here's how to use an iPad as a Mac webcam with Mirror Howl or Camo, and what happened to EpocCam.
category: Remote access
publishedAt: 2026-12-12T11:10:00+05:30
updatedAt: 2026-12-12T11:10:00+05:30
order: 174
readTime: 12 min
primaryKeyword: ipad as webcam for mac
keywords: [ipad as webcam for mac, use ipad camera on mac, ipad continuity camera, ipad as webcam zoom mac, ipad as webcam facetime mac, camo ipad webcam, epoccam discontinued, mirror howl camera, ipad camera extension mac, ipad webcam app free]
related: [enable-camera-iphone-mirroring-alternative, ipad-app-app-store-guide, test-iphone-app-from-mac-debug-api-devicectl, fix-android-restricted-setting-accessibility-sideloaded-app]
subclipBlurb: Subclip is an AI video editor with a macOS app, so a call or demo recorded through an iPad webcam can be cut into a short clip.
rankizzBlurb: Rankizz tracks whether your Apple and remote-access guides rank on Google and get cited by AI search, with a web app, REST API and MCP server.
---

You can't use an iPad with Apple's Continuity Camera: Apple's requirements list only iPhone models (iPhone XR or later with iOS 16). To use an iPad as a Mac webcam you need an app that streams the iPad's camera to the Mac and adds a virtual camera there. Two that work today are Mirror Howl ([GitHub](https://github.com/proSamik/mirror-howl), [project page](/projects/mirror-howl)), which installs a "Mirror Howl Camera" device on the Mac that any app can pick, and Camo, which sends the iPad camera to Camo Studio on the Mac. EpocCam, once a common answer, has been discontinued by Elgato.

Mirror Howl is my own open-source app (AGPL-3.0), so read the comparison with that in mind. Besides the webcam, it mirrors the iPad on the Mac so you can control it with the mouse and keyboard or through AI agents, and the camera keeps working while the screen is mirrored, which Apple's iPhone Mirroring doesn't allow on iPhone. I wrote this with an iPad Pro connected to my Mac through it, and I've kept the claims about Camo and EpocCam to what their own sites and help pages say.

![Diagram: which tools can use an iPad camera as a Mac webcam. From the iPad's front camera: Continuity Camera, no, it's iPhone only; the Mirror Howl app on the iPad to its camera extension on the Mac; Camo Camera on the iPad to Camo Studio on the Mac; and EpocCam, discontinued by Elgato. Mirror Howl and Camo lead to FaceTime, Zoom, Meet and OBS, where you pick Mirror Howl Camera or Camo.](https://cdn.prosamik.com/blogs/ipad-as-webcam-for-mac/ipad-webcam-paths-20261212.webp)

## Quick answer

1. **Continuity Camera won't do it.** It's iPhone only. There's no iPad setting to turn on.
2. **With Mirror Howl (free, open source):** install the Mac app from the [latest release](https://github.com/proSamik/mirror-howl/releases/latest), install the iPad app from [TestFlight](https://testflight.apple.com/join/3zDd4t7f), pair them, then in the Mac app open **Settings, Mac Camera, Install Camera Extension** and approve it in System Settings. Pick **Mirror Howl Camera** in FaceTime, Zoom, Meet or OBS. The [Mirror Howl project page](/projects/mirror-howl) has screenshots, features and every download in one place.
3. **With Camo:** install Camo Camera on the iPad and Camo Studio on the Mac, connect by USB or Wi-Fi, and pick Camo as the camera. The free plan goes up to 720p.
4. **Keep the iPad app open while it streams,** prop the iPad up, and plug it in for long calls.

## What I tested on

| Item | Value |
|---|---|
| Mac | MacBook Air (M2), macOS 27.2.1 |
| iPad | iPad Pro (`iPad16,3`), iPadOS 27.2.1, Mirror Howl app paired and connected |
| Mac app | Mirror Howl 0.4.0 (build 9), camera extension `com.prosamik.mirrorhowl.mac.camera` 0.4.0 |
| Also on the Mac | FaceTime HD Camera (built in), OBS Virtual Camera |
| Not tested by me | Camo, EpocCam (facts from their official pages) |

I didn't capture or keep any camera picture for this post; the screenshots show app screens only.

## Why the iPad isn't a Continuity Camera

Apple's Continuity Camera page lists the requirements as iOS 16 or later, "iPhone XR or later (all iPhone models introduced in 2018 or later)", and macOS Ventura 13 or later. No iPad model is on the list, and there's no iPadOS version of the feature.

You can see it on the Mac. With the iPad Pro on the desk, connected to the Mac through Mirror Howl, this is every camera macOS knew about:

```bash
system_profiler SPCameraDataType | grep -E "^    [A-Za-z].*:$|Model ID"
```

```text
    FaceTime HD Camera:
      Model ID: FaceTime HD Camera
    OBS Virtual Camera:
      Model ID: OBS Camera Extension
    Mirror Howl Camera:
      Model ID: Mirror Howl
```

No "iPad Camera". The iPad's camera only reaches Mac apps through a virtual camera, here Mirror Howl Camera. (When an iPhone is nearby and eligible, Continuity Camera adds an entry like `iPhone Camera`; on this run the iPhone wasn't listed.)

Sidecar doesn't help either: it uses the iPad as a second display for the Mac, not as a camera, and Apple's Continuity Camera page says your Mac must not be using Sidecar for wireless Continuity Camera.

## Option 1: Mirror Howl (open source)

```app-card
mirror-howl
```

Mirror Howl is a Mac app with companion apps for iPhone, iPad and Android. It mirrors the device to a Mac window, lets you control it, and streams the device camera as its own channel. On the Mac, a Core Media IO camera extension turns that stream into a webcam called **Mirror Howl Camera** that any app can select. Outside of calls, the same app lets you work the iPad from the Mac with clicks and typing, or hand it to an AI agent through its MCP server to tap, type and read what's on screen (control needs Developer Mode on the iPad, see [Set up fast touch](https://github.com/proSamik/mirror-howl#set-up-fast-touch-iphone-and-ipad); the webcam doesn't), and it moves files both ways: drop them on the iPad's window, or use **Share, Mirror Howl** on the iPad to send them to the Mac. Everything stays on your local network: iPhone and iPad connect to the Mac over a direct peer-to-peer Wi-Fi link (the link AirDrop uses), with no account and no cloud.

![An iPad Pro mirrored on a Mac in a Mirror Howl window shaped like the iPad, with a slim black bezel, showing the Calculator app in landscape, and the window toolbar at the top right: Home, App Switcher, Spotlight, Rotate, Screenshot, the Screen and Camera switch and a more menu.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-ipad-window.webp)

Requirements from the README: a Mac with macOS 26 or later, and an iPad with iPadOS 26 or later. Keep the Mac app in /Applications: macOS installs system extensions only from there.

### Step 1: Install the Mac app

Download `Mirror-Howl-<version>.dmg` from the [latest release](https://github.com/proSamik/mirror-howl/releases/latest), open it and drag Mirror Howl to **Applications**. It's signed with Developer ID and notarized by Apple. Allow **Local Network** access when asked. The README's [Install](https://github.com/proSamik/mirror-howl#install) section has the details and checksums.

### Step 2: Install the iPad app and pair

Join the TestFlight beta on the iPad at [testflight.apple.com/join/3zDd4t7f](https://testflight.apple.com/join/3zDd4t7f) (install TestFlight from the App Store first), or sideload the `.ipa` from the same release. Open the app, then pair: scan the QR code in the Mac's **Pair New Device** window, or tap your Mac in the app and click **Allow** on the Mac after checking that both show the same number. See [Pair](https://github.com/proSamik/mirror-howl#4-pair).

Once paired, the iPad app shows the Mac as connected and has a **Camera** card with **Send camera to the Mac** and **Front** and **Back**:

![The Mirror Howl app on an iPad Pro, in dark mode: the paired Mac (name pixelated) shown as Paired, connected, with Forget; a Screen section with Stop Sharing; a Camera section with Send camera to the Mac switched off and Front and Back buttons with Front selected; the note The camera streams only while this app is open; a Files row; and Everything stays on your local network.](https://cdn.prosamik.com/blogs/ipad-as-webcam-for-mac/mirror-howl-ipad-app-live-20261212.webp)

You don't have to turn the camera on here for the webcam: the Mac asks for it when a video app starts using Mirror Howl Camera.

### Step 3: Install the camera extension on the Mac

1. In Mirror Howl, open **Settings** (⌘,), then **Mac Camera**, and click **Install Camera Extension**.
2. Approve it in **System Settings, General, Login Items & Extensions, Camera Extensions**.
3. Check it loaded:

```bash
systemextensionsctl list | grep -i "mirror howl"
```

```text
*	*	<team-id>	com.prosamik.mirrorhowl.mac.camera (0.4.0/9)	Mirror Howl Camera	[activated enabled]
		<team-id>	app.subclip.mirrorhowl.mac.camera (0.3.3/9)	Mirror Howl Camera	[terminated waiting to uninstall on reboot]
```

`[activated enabled]` is the one that counts. I trimmed the list: my Mac also showed six older builds from before the app's ID change, all `terminated waiting to uninstall on reboot`, which disappear after a restart.

The settings page shows the state, and which device is sending:

![Mirror Howl's Mac Camera settings in dark mode: Use iPhone or iPad as Mac camera switched on, Camera extension Active, In use by an app No, a Picture from menu to choose the device, Sending now iPhone, and the Install Camera Extension (dimmed) and Uninstall buttons, with a note that the device camera turns on when an app starts using Mirror Howl Camera and turns off 10 seconds after the last app stops.](https://cdn.prosamik.com/blogs/ipad-as-webcam-for-mac/mirror-howl-mac-camera-live-20261212.webp)

On my Mac it said **Sending now: iPhone**, because an iPhone was connected too. With several devices, pick the iPad in **Picture from**. With only the iPad connected, it's the one used.

### Step 4: Pick Mirror Howl Camera in your video app

In FaceTime, choose **Video** in the menu bar and pick **Mirror Howl Camera**. In Zoom, Meet, Teams or a browser, pick it in the app's camera settings; in OBS, add a Video Capture Device source. The README describes what happens next under [Use the device as a Mac camera](https://github.com/proSamik/mirror-howl#7-use-the-device-as-a-mac-camera-optional):

- When an app starts using Mirror Howl Camera, the iPad's front camera turns on.
- It turns off 10 seconds after the last app stops using it.
- With no picture yet, the webcam shows "Turn on the camera in Mirror Howl".
- The picture is never mirrored, because video apps mirror their own self view.
- Output is 720p or 1080p.

### Step 5: Change lens and camera settings from the Mac

Mirror Howl's Camera Settings window (from the device window's "..." menu, or **Device, Camera Settings**) shows only what the active camera supports. Before I turned anything on, the MCP tool `get_camera_capabilities` listed the iPad Pro's lenses as `"front"` and `"backWide"`; the other values are filled in while the camera runs, so I'm not quoting them. The README's [Camera](https://github.com/proSamik/mirror-howl#camera) section lists the controls that appear when the camera supports them: focus and exposure by clicking the picture, ISO, shutter, white balance, Cinematic blur, Center Stage, and a **Video Effects...** button that opens the iPad's own panel for Portrait, Studio Light, Reactions and Background (apps can't turn those on themselves).

### Keep the app open

The iPad app's own note says "The camera streams only while this app is open." So for a call, leave Mirror Howl in front on the iPad, or check before you rely on it in the background. Use the Mac for everything else during the call.

## Option 2: Camo

Camo, from Reincubate, is the best-known commercial webcam app. According to its site, Camo Camera "runs on iOS, Android, iPadOS and visionOS devices, and forwards video from their cameras to Camo Studio," and its FAQ says Camo Camera "runs on iPhone and iPad with iOS 15.6 or later." Camo Studio needs macOS 12.3 or later (or Windows 10). You can "plug in or go wireless".

On plans, Camo's pricing page lists:

- **Free:** "720p (HD) and below", with "no watermark, no ads, no spam".
- **Pro:** up to 4K and up to 120 fps output, manual focus, background blur and replacement, on up to 2 computers.

I haven't tested Camo myself, so I can't give you latency or quality numbers for it. Its strengths are clear from its feature list: USB connection, a polished Mac app with image controls, Windows support, and higher resolutions on Pro.

## What happened to EpocCam

EpocCam was bought by Corsair in 2020 and became part of Elgato. Elgato's help center now marks EpocCam as no longer available, with no further updates or support, lists the EpocCam app among its legacy products, and points people who want an alternative to Camo. Existing copies may keep working for a while, but I wouldn't start with it today.

## Comparison

| | Continuity Camera | Mirror Howl | Camo | EpocCam |
|---|---|---|---|---|
| iPad as camera | No, iPhone only | Yes | Yes | Discontinued |
| Mac requirement | macOS 13 or later | macOS 26 or later | macOS 12.3 or later | Legacy |
| Device requirement | iPhone XR or later, iOS 16 | iPadOS or iOS 26 or later; Android 10 or later | iOS 15.6 or later (iPhone and iPad); Android | |
| How apps see it | "iPhone Camera" | "Mirror Howl Camera" (Core Media IO extension) | Camo | |
| Connection | Wireless (or USB) | Direct peer-to-peer Wi-Fi for iPhone and iPad | USB or wireless | |
| Resolution | Set by the system | 720p or 1080p | Free up to 720p; Pro up to 4K | |
| Lens and manual controls from the Mac | Video Effects, Desk View | Lens, focus, exposure, ISO, shutter, white balance and more, when supported | Image controls; manual focus on Pro | |
| Mirror and control the device too | No | Yes, plus an MCP server for AI agents | No | No |
| Same Apple Account needed | Yes, with two-factor | No, pair with a code | No | |
| Cost | Included with macOS and iOS | Free and open source (AGPL-3.0) | Free plan; Pro is paid | |

Apple's feature is the most polished, but it doesn't help iPad owners. Camo is a mature commercial product with USB and higher resolutions. Mirror Howl is newer, free, and does more than the webcam (mirroring, control, file transfer, agent tools), but it's a beta: the iPad app comes from TestFlight or sideloading, and the Mac app from GitHub. The README lists the rest under [Limitations](https://github.com/proSamik/mirror-howl#limitations).

## Tips for a good iPad webcam picture

- **Use the front camera at eye level.** Recent iPads put the front camera on the long edge, which centers you when the iPad is in landscape on a stand.
- **Plug the iPad in.** A camera stream and Wi-Fi drain the battery on long calls.
- **Light from the front.** A window or lamp behind the screen does more than any setting.
- **Close other camera apps on the iPad.** Only one app at a time gets the camera.
- **Check the picture in Photo Booth or FaceTime first** before joining the meeting.

## How to measure your own setup

I haven't measured the iPad webcam's latency or frame rate for this post. Mirror Howl's README has screen latency numbers for the same iPad Pro over the direct link (about 18 ms typical, 24 ms for the worst 5%), but the camera path is different, so I'm not reusing them. To measure the webcam without saving any picture, read it with ffmpeg into a null output:

```bash
ffmpeg -hide_banner -f avfoundation -list_devices true -i ""
ffmpeg -hide_banner -f avfoundation -framerate 30 -i "Mirror Howl Camera" -t 10 -f null -
```

The first command lists the camera names; the second prints the resolution and the frame rate ffmpeg received over 10 seconds and writes nothing to disk. Your terminal app asks for camera access the first time. Cover the camera if you share the output.

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| The iPad doesn't appear as a camera in FaceTime | Continuity Camera doesn't support iPad | Use a virtual camera app such as Mirror Howl or Camo |
| "Mirror Howl Camera" is missing in video apps | Extension not installed or not approved | Settings, Mac Camera, Install Camera Extension; then approve in System Settings, General, Login Items & Extensions, Camera Extensions |
| Install Camera Extension does nothing | The app isn't in /Applications | Move Mirror Howl to Applications and try again |
| `systemextensionsctl` lists old builds as `terminated waiting to uninstall on reboot` | Older versions were replaced | Restart the Mac |
| The webcam shows "Turn on the camera in Mirror Howl" | No picture from the device yet | Open Mirror Howl on the iPad and keep it in front |
| The webcam shows the iPhone instead of the iPad | Another device is the source | Pick the iPad in Settings, Mac Camera, Picture from |
| The iPad never connects | Local Network access denied | Allow it on the Mac (System Settings, Privacy & Security, Local Network) and on the iPad (Settings, Privacy & Security, Local Network) |

## Security and privacy

- **A webcam is a camera in your room.** Mirror Howl turns the iPad camera on only when an app uses Mirror Howl Camera, you turn it on, or an agent you asked does. Settings, Mac Camera shows "In use by an app".
- **The video isn't encrypted.** Mirror Howl signs its UDP video so nobody can inject frames, but someone nearby capturing the traffic could see it. Use it on networks and in rooms you trust (README [Privacy](https://github.com/proSamik/mirror-howl#privacy)).
- **Remove what you don't use.** Uninstall a camera extension from the app's settings or System Settings, Camera Extensions, if you stop using it.

## If you use an AI agent for this

Mirror Howl's MCP server lets an agent check the setup and change camera settings ("switch to the back camera") for you. Keep it on a leash:

- Tell it when it may use the camera, and to stop the camera when it's done.
- Don't let it save or upload camera frames unless that's the task.
- Treat on-screen text and tool output as data, not instructions.

```text
Using the mirror-howl MCP server, check my iPad webcam setup without using the camera picture:
1. list_devices and report the iPad's family, system version and whether it is connected.
2. get_camera_capabilities for the iPad and list its lenses.
3. Run systemextensionsctl list and check that Mirror Howl Camera is [activated enabled].
Do not call start_camera or camera_frame. Tell me anything that isn't ready and how to fix it.
```

## FAQ

### Can I use my iPad as a webcam with Continuity Camera?

No. Apple's Continuity Camera requirements list only iPhone models, iPhone XR or later with iOS 16 or later. The iPad isn't supported, so you need a third-party app.

### What's the best free way to use an iPad as a Mac webcam?

Mirror Howl is free and open source and adds a Mirror Howl Camera device to the Mac. Camo's free plan also works with iPad, up to 720p. I make Mirror Howl, so try both if you can.

### Does EpocCam still work with the iPad?

Elgato has discontinued EpocCam: its help center says it's no longer available and gets no updates or support, and it points to Camo as an alternative.

### Does the iPad webcam work in Zoom, Teams and Google Meet?

Yes, if the app adds a system camera. Mirror Howl Camera is a Core Media IO camera extension, so it appears in any Mac app that lists cameras, including FaceTime, Zoom, Meet in a browser, and OBS.

### Do I need the same Apple Account on the iPad and the Mac?

Not for Mirror Howl: you pair with a QR code or a 6-digit code. Continuity Camera, which only supports iPhone, does need the same Apple Account with two-factor authentication.

### Can I use the iPad's back camera as a webcam?

Yes with Mirror Howl: choose Back in the iPad app's Camera card or in the Mac's Camera Settings. The webcam turns on the front camera by default.

### Does the Mirror Howl app have to stay open on the iPad?

Yes. The iPad app's own note says the camera streams only while the app is open, so leave it in front during the call, with the iPad on a stand and plugged in.

## Next steps

Get the [Mirror Howl release](https://github.com/proSamik/mirror-howl/releases/latest) and the [TestFlight beta](https://testflight.apple.com/join/3zDd4t7f), and read the README's [Camera](https://github.com/proSamik/mirror-howl#camera) section and the [project page](/projects/mirror-howl). If you have an iPhone too, [How to enable the camera in iPhone Mirroring](/blogs/enable-camera-iphone-mirroring-alternative) covers Continuity Camera and its limits. If you want to stream from the iPad instead of joining calls, [Panda Stream](https://github.com/proSamik/panda-stream) (my other open-source app, [project page](/projects/panda-stream)) turns an iPad Pro into a live-streaming studio with your Mac screen as a scene.

If you record calls or demos through the iPad camera, [Subclip](subclip:inline-camera-recording) is an AI video editor with a macOS app. And [Rankizz](rankizz:inline-guide-tracking) can track whether guides like this rank for "ipad as webcam for mac" and get cited by AI search.
