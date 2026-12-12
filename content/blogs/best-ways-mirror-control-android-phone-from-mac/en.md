---
title: Best Ways to Mirror and Control an Android Phone from a Mac
seoTitle: Best Ways to Mirror and Control Android from a Mac
description: Compare scrcpy, Vysor, AirDroid Cast and Mirror Howl for mirroring an Android phone to a Mac: USB debugging, Wi-Fi, control, camera, files and cost.
category: Remote access
publishedAt: 2026-12-12T10:40:00+05:30
updatedAt: 2026-12-12T10:40:00+05:30
order: 154
readTime: 15 min
primaryKeyword: mirror android to mac
keywords: [mirror android to mac, control android from mac, android screen mirroring mac, scrcpy mac, vysor mac, airdroid cast mac, mirror android to mac without usb, mirror android to mac wireless, android mirroring mac open source, mirror howl android]
related: [fix-android-restricted-setting-accessibility-sideloaded-app, best-ways-android-phone-as-webcam-mac, best-ways-transfer-files-android-to-mac-wireless, enable-camera-iphone-mirroring-alternative]
subclipBlurb: Subclip is an AI video editor with a macOS app that can connect MCP servers, so a recording of an Android phone mirrored on your Mac can be cut into a short demo.
rankizzBlurb: Rankizz tracks whether your Android and Mac guides rank on Google and get cited by AI search, with a web app, REST API and MCP server.
---

There's no built-in way to mirror an Android phone to a Mac. Apple's iPhone Mirroring only works with an iPhone, and Google's own phone-to-computer tools target Windows and Chromebooks. So you pick a third-party tool, and the real choice comes down to one question: are you happy to turn on USB debugging, or do you want something that works like a normal app over Wi-Fi?

This guide compares the options that actually run on macOS: **scrcpy**, **Vysor**, **AirDroid Cast** and **Mirror Howl** ([GitHub](https://github.com/proSamik/mirror-howl), [project page](/projects/mirror-howl)). For each one it covers what the phone needs (USB debugging, an app), whether it works over Wi-Fi, whether you can control the phone, and what else you get (camera, files, AI agents). Mirror Howl is my own open-source app (AGPL-3.0), so I've tried to be fair: every competitor fact below comes from that tool's own site or docs, and the numbers I measured are marked as measured.

![Diagram: three ways an Android phone reaches a Mac. scrcpy: an Android 5 or later phone with USB debugging on and nothing to install, connected by adb over USB or over Wi-Fi after adb tcpip or the --tcpip option, shown in a scrcpy window with keyboard and mouse and audio on Android 11 or later. Vysor: an Android phone with ADB debugging on, a USB cable (Go wireless is a Pro feature), and the Vysor app on the Mac with mirroring, control and file drag and drop in Pro. Mirror Howl: an Android 10 or later phone with the Mirror Howl app and its accessibility service on for control, connected through your Wi-Fi router with signed UDP video and TCP for control and files and no USB debugging, into Mirror Howl for Mac with its window, webcam, files and an MCP server for agents.](https://cdn.prosamik.com/blogs/best-ways-mirror-control-android-phone-from-mac/android-mac-mirror-options-20261212.webp)

## Quick answer

- **Free, fast and you don't mind developer options:** use **scrcpy**. It's open source (Apache 2.0), installs nothing on the phone, mirrors and controls over USB or Wi-Fi through `adb`, and its README claims 35 to 70 ms latency. You need USB debugging on.
- **You want a polished app with a free tier:** **Vysor** mirrors and controls from a Mac app. Wireless, high-quality mirroring and file drag and drop are Pro features.
- **You only need to show the screen:** **AirDroid Cast** has a macOS app and casts over Wi-Fi with a QR code or a 9-digit code. Its page doesn't document control from a Mac.
- **No USB debugging, plus camera, files and AI agents:** **Mirror Howl**. Install the Android app, pair with a QR code, and the phone mirrors over your Wi-Fi (about 16 ms typical, 60 ms for the worst 5% on my test phone). Control works through the app's accessibility service, so Developer Mode, USB debugging and adb stay off, and you can control the phone by hand or let AI agents do it through the built-in MCP server. It works like Apple's iPhone Mirroring, a Mac window you click and type into, but for Android, and the camera keeps working while mirrored. It's free and open source.

```text
Mirror Howl  Mac app and Android APK: https://github.com/proSamik/mirror-howl/releases/latest
scrcpy       brew install scrcpy (needs USB debugging on the phone)
```

## What I tested on

| Item | Value |
|---|---|
| Mac | MacBook Air, macOS 27.2.1 |
| Android | realme narzo N53 (RMX3761), Android 15 |
| Wi-Fi | the phone on 2.4 GHz Wi-Fi 4 (802.11n), 150 Mbit/s link, same router as the Mac |
| Mirror Howl | Mac 0.4.0 (build 9), Android 0.4.0 (versionCode 4) |
| scrcpy | 5.0.1 from Homebrew (the README lists 5.1 as current) |
| Measured live | Mirror Howl MCP tool timings, a scrcpy recording over wireless adb |
| Quoted | Mirror Howl screen latency from its README, competitor features from their sites |
| Placeholders | `<phone-ip>`, `<port>`, `<token>` |

I didn't install Vysor or AirDroid Cast for this post, so their rows rely on what their sites say.

## The four options at a glance

| | scrcpy | Vysor | AirDroid Cast | Mirror Howl |
|---|---|---|---|---|
| Runs on macOS | Yes (Linux, Windows, macOS) | Yes (macOS .dmg, also browser) | Yes (macOS 10.11 and higher) | Yes (macOS 26 or later) |
| App on the phone | None | Vysor app | AirDroid Cast app | Mirror Howl app |
| USB debugging | Required | Required (its support page lists turning on ADB debugging) | Not mentioned | Not used |
| Wi-Fi | Yes, over `adb` TCP/IP | Pro ("Go wireless") | Yes, QR code or 9-digit code; remote networks are Premium | Yes, always over your Wi-Fi |
| Control with mouse and keyboard | Yes | Yes | Not documented for Mac | Yes, through an accessibility service you turn on once |
| Audio | Android 11+ | Pro | Not covered here | Not mirrored |
| Phone camera | Mirroring in a window, Android 12+ | Not mentioned | Not mentioned | Camera view and a Mac webcam ("Mirror Howl Camera") |
| Files | Drop a file to push it to the phone | Drag and drop both ways (Pro, Android) | Not covered here | Both ways, plus Share to Mac |
| AI agents | No | MCP listed under Pro | No | Built-in MCP server |
| Cost | Free | Free tier, Pro monthly, yearly or lifetime | Free tier, Premium plans | Free |
| Open source | Yes, Apache 2.0 | No | No | Yes, AGPL-3.0 |

"Not covered here" means the tool's page I checked didn't say, not that the feature is missing.

## Option 1: scrcpy (free, open source, needs USB debugging)

scrcpy is the tool most developers already know. Its README describes it as an application that "mirrors Android devices (video and audio) connected via USB or TCP/IP", and says it "does not require root access or an app installed on the device". It needs at least Android 5.0 and claims "low latency: 35~70ms".

What you need:

1. Turn on **Developer options** on the phone, then **USB debugging**.
2. Install scrcpy on the Mac (`brew install scrcpy`) and plug the phone in once.
3. Run `scrcpy`. For Wi-Fi, scrcpy's connection guide has `scrcpy --tcpip`: it finds the phone's address, turns on adb over TCP/IP if needed and connects. If adb TCP/IP isn't on yet, you connect over USB first.

What you get: a window you can click and type into, clipboard sync in both directions, audio forwarding on Android 11 and later, camera mirroring on Android 12 and later (`--video-source=camera`), and file drop: drop an `.apk` on the window to install it, or any other file to push it to `/sdcard/Download/` (change that with `--push-target`). Files go from the computer to the phone this way, not back.

I ran scrcpy against the same phone over its existing wireless adb connection, with no window and a recording instead, to see what it does on the phone:

```bash
scrcpy -s <phone-ip>:<port> --no-playback --no-audio --no-control --record=scr.mp4 --time-limit=10
```

```text
scrcpy 5.0.1 <https://github.com/Genymobile/scrcpy>
INFO: ADB device found:
INFO:     --> (tcpip)  <phone-ip>:<port>             device  RMX3761
/opt/homebrew/Cellar/scrcpy/5.0.1/share/scrcpy/scrcpy-server: 1 file pushed, 0 skipped. 140.9 MB/s (733930 bytes in 0.005s)
[server] INFO: Device: [realme] realme RMX3761 (Android 15)
INFO: Recording started to mp4 file: scr.mp4
INFO: Recording complete to mp4 file: scr.mp4
```

That's the whole trick: scrcpy pushes a 734 KB server to the phone over adb, runs it, and streams H.264 back. The recording was 720 x 1600 H.264. The phone's screen was still during the run, and the file held only 11 frames, because scrcpy (like most mirroring tools) only sends frames when the screen changes. I didn't measure scrcpy's latency; the 35 to 70 ms figure is the project's own claim.

**Good for:** developers, testers, anyone who already has adb set up. **Watch out for:** USB debugging stays on, which gives any computer you authorize full adb access to the phone; and wireless adb needs a USB connection or Android's wireless debugging pairing first.

## Option 2: Vysor (free tier, Pro for wireless)

Vysor is a commercial app with a Mac download and a browser version. Its site lists the free tier as "Mirror and control iOS / Android", screenshots, and keyboard and mouse input. Pro adds "High-quality mirroring", fullscreen, audio mirroring, screen recording, "Go wireless", Vysor Share, drag and drop files (Android), desktop notifications (Android), multiple displays (Android) and AI automation over MCP. Pricing is monthly, annual or lifetime; the home page doesn't list the amounts.

Vysor talks to Android through ADB: its support page for "can't find your Android" lists enabling ADB debugging and using a USB mode such as PTP. So the trade-off is the same as scrcpy (developer options on) with a friendlier app and a paid tier for Wi-Fi.

**Good for:** people who want an installer and a UI rather than a command line, and teams that want Vysor Share. **Watch out for:** wireless and file transfer cost money; the free tier's quality isn't specified on the site beyond "High-quality mirroring" being Pro.

## Option 3: AirDroid Cast (screen sharing, Premium for remote)

AirDroid Cast lists macOS 10.11 and higher and casts "Android or iOS screens to any computers" with a QR code, a 9-digit code or as an AirPlay receiver, over "WiFi, local or cellular network". Remote mirroring across different networks isn't available for a free account. The page describes controlling devices "on a PC, just using a mouse or keyboard", and the only control requirement it lists is for Windows 10, so I wouldn't count on control from a Mac.

**Good for:** showing a phone screen in a meeting or a class without developer options. **Watch out for:** account sign-in, device limits per plan, and control that the Mac page doesn't promise.

## Option 4: Mirror Howl (my open-source app, no USB debugging)

```app-card
mirror-howl
```

[Mirror Howl](https://github.com/proSamik/mirror-howl) started as an iPhone and iPad mirroring app and now treats Android the same way: one Mac app, one window per device, the same pairing, files, camera and MCP server. The Android side is documented in the README's [Android section](https://github.com/proSamik/mirror-howl#android) and in [docs/android.md](https://github.com/proSamik/mirror-howl/blob/main/docs/android.md). The project page is at [/projects/mirror-howl](/projects/mirror-howl).

![The Mirror Howl app on an Android phone paired with a Mac named Studio Mac: the Screen card with Start Sharing and the note that Android asks for permission every time sharing starts, and the Control from the Mac card with the two steps to turn on the accessibility service, a Turn On button and App Info.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/android-app.webp)

How it's different from scrcpy and Vysor:

- **No adb.** The phone runs the Mirror Howl app, which finds the Mac with network service discovery and connects over your Wi-Fi router. The screen is captured with MediaProjection, encoded in hardware (HEVC when the phone has it, else H.264) and sent as signed UDP datagrams, with TCP as the fallback. "USB is only used to install the Android app, never for video."
- **Control through accessibility.** With no developer tunnel, the Mac sends touches, gestures, Home, Back, Recents and text over the app's own connection, and the app's accessibility service carries them out. You turn it on once in the phone's Settings, Accessibility. Android 13 and later block that for apps installed from an APK until you allow restricted settings: [How to fix "Restricted setting" for a sideloaded app](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app) walks through it.
- **Start sharing from the Mac.** Android asks for consent every time screen sharing starts. With control on, the app taps **Start** in that dialog for you, but only in a system window that names Mirror Howl.
- **Camera and files on the same connection.** The phone's camera is a separate stream from the screen, so it keeps working while you mirror: switch the window to Camera, or pick **Mirror Howl Camera** as the webcam in Zoom or FaceTime ([Camera](https://github.com/proSamik/mirror-howl#camera)). Files go both ways too: drop them on the phone's window, or use **Share, Mirror Howl** on the phone to send files, links or text to the Mac ([File sharing](https://github.com/proSamik/mirror-howl#file-sharing)).

### Step 1: Install both apps

Download `Mirror-Howl-0.4.0.dmg` and `Mirror-Howl-0.4.0.apk` from the [latest release](https://github.com/proSamik/mirror-howl/releases/latest) (checksums are in `SHA256SUMS.txt`). Drag the Mac app to Applications. Open the APK on the phone and allow your browser or file manager to install it. Requirements: macOS 26 or later, Android 10 or later. Details are in [Install](https://github.com/proSamik/mirror-howl#install).

### Step 2: Pair

Open Mirror Howl on both. On the phone, **Scan QR Code** (or pick the Mac under Macs nearby and check that both show the same 6-digit number, or type the code). Allow Local Network access on the Mac when asked.

### Step 3: Turn on control

In the Android app, the **Control from the Mac** card opens the accessibility setting. Turn on Mirror Howl there. If Android greys it out with "Restricted setting", use App info, the menu, **Allow restricted settings** first.

### Step 4: Start sharing

Click **Start Sharing** in the Mac's device list (or in the phone app). The device list shows the phone as an Android device that's sharing its screen, with Webcam, Stop Sharing and Open:

![The Mirror Howl device list on a Mac in dark mode: the realme narzo N53, Android Device, with a green dot and Sharing its screen, a Webcam switch, Stop Sharing and Open buttons, then an iPad and an iPhone that are not connected, an Available section and the note that devices connect by themselves when Mirror Howl is open on them and both are on the same Wi-Fi.](https://cdn.prosamik.com/blogs/best-ways-mirror-control-android-phone-from-mac/mac-device-list-android-sharing-20261212.webp)

Click **Open** for the phone's window, shaped like the phone (its corners and the teardrop camera notch come from the phone's own display shape). Click to tap, drag to swipe, hold to long press, type on the Mac keyboard. Move the pointer to the top of the window for the toolbar (Home, App Switcher, Screenshot and the Screen or Camera switch).

This is the frame the Mac received from the phone while it was sharing, pulled with the `screenshot` tool (720 x 1600, upright):

![The Mirror Howl Android app as received on the Mac: the Screen card says Your Mac shows this screen (video over UDP) with a Stop Sharing button, the Control from the Mac card says On, Your Mac can tap, swipe and type here, and start sharing by itself, then the Camera card with Front and Back and the Files card with Files and Photos buttons.](https://cdn.prosamik.com/blogs/best-ways-mirror-control-android-phone-from-mac/android-frame-received-on-mac-20261212.webp)

## Measured numbers

**Screen latency (quoted from Mirror Howl's README, [Direct link vs router](https://github.com/proSamik/mirror-howl#direct-link-vs-router)):** "A realme narzo N53 with Android 15 measured about 16 ms typical and about 60 ms worst 5% over UDP (5-second windows: 11 to 18 ms and 51 to 98 ms)." Android has no AWDL (the peer-to-peer link iPhones use), so it always goes through the router.

**Agent and control calls (measured for this post).** I called Mirror Howl's MCP server on `127.0.0.1:48300` from a small Python script on the same Mac while the phone was sharing. Each time is the full HTTP round trip of one tool call:

| Tool call | Runs | Median | Range |
|---|---|---|---|
| `screenshot` (720 x 1600 PNG) | 10 | 91 ms | 72 to 143 ms |
| `get_ui_tree` (25 text items read with text recognition) | 5 | 125 ms | 113 to 389 ms |
| `system_action` home | 5 | 26 ms | 11 to 37 ms |
| `system_action` app_switcher | 5 | 29 ms | 18 to 35 ms |
| `launch_app` | 5 | 3 ms | 2 to 3 ms |
| `start_screen_share` | 1 | about 0.5 s | |

`launch_app` returns as soon as the Mac has sent the request, so it says nothing about how fast the app opens; take a screenshot afterwards to check. The home and app switcher calls answered "Home Screen done. (via accessibility (Android))", so they include the phone's answer. Earlier testing of the same tools measured Home at 56 ms and App Switcher at 121 ms; the difference is in what's timed (the full gesture versus the acknowledgement), so measure with your own phone if it matters.

**Reconnects (quoted, not tested here).** When the Mac app quits or relaunches, the Android app keeps the screen capture and tries to reconnect every 2 seconds for 30 seconds, as the iOS broadcast extension does; earlier testing measured sharing back about 5 seconds after a Mac app restart. I didn't test it for this post because it means restarting the Mac app or cutting the phone's Wi-Fi.

**What I didn't measure:** scrcpy's and Vysor's latency. To compare tools fairly, film both screens with a phone at 240 fps while swiping, and count frames between the phone and the Mac.

## Which one should you use?

- **You're an Android developer:** scrcpy. You already have adb, it's free, and `--video-source=camera`, audio and file push cover most testing needs.
- **You want a GUI and don't mind paying for Wi-Fi:** Vysor.
- **You only present a phone screen:** AirDroid Cast.
- **You don't want developer options on, want the camera as a Mac webcam, files both ways, or AI agents that can see and tap the phone:** Mirror Howl. The same Mac app also mirrors iPhones and iPads. For the camera side, see [Best ways to use an Android phone as a webcam on Mac](/blogs/best-ways-android-phone-as-webcam-mac); for files, [Best ways to send files between Android and Mac without a cable](/blogs/best-ways-transfer-files-android-to-mac-wireless).

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `ERROR: Could not find ADB device <serial>:` then `ERROR: Server connection failed` (scrcpy) | The serial or address you passed isn't in `adb devices` (USB debugging off, not authorized, or a new wireless debugging port) | Run `adb devices`, turn on USB debugging and accept the prompt on the phone, then pass the serial adb lists |
| Vysor doesn't find the phone | ADB debugging off or the wrong USB mode | Vysor's support page: turn on ADB debugging, set USB mode to PTP |
| Mirror Howl's accessibility switch is greyed out, "Restricted setting" | Android 13+ blocks accessibility for sideloaded apps | App info, menu, Allow restricted settings, then turn it on ([full fix](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app)) |
| "Control is off on the phone" in Mirror Howl | Accessibility service not on | Turn on Mirror Howl in Settings, Accessibility |
| Android shows its screen-sharing consent dialog every time | Android asks for consent each session; it can't be skipped | Tap Start, or turn on control so the app taps it for you |
| The Mac never sees the phone | Local Network access denied on the Mac, or different Wi-Fi networks | Allow Mirror Howl in System Settings, Privacy & Security, Local Network; put both on the same network |
| `Error: Activity class {com.prosamik.mirrorhowl/com.prosamik.mirrorhowl.ui.MainActivity} does not exist.` after `install-android.sh` | Checkouts before commit 77001f5 launched the app with a relative activity name | Update the checkout; the cause is explained in [the bundle ID post](/blogs/change-bundle-id-without-losing-settings-ios-macos-android) |

## Security

- **USB debugging is a big key.** Any computer you've authorized can install apps, read files and run shell commands. Revoke authorizations in Developer options when you're done, and turn it off on a phone you carry.
- **An accessibility service can tap anything.** That's how Mirror Howl controls the phone. Only turn it on for apps you trust, and turn it off when you don't need control.
- **Mirror Howl's video isn't encrypted.** UDP video is signed so nobody can inject frames, but someone capturing your Wi-Fi could see it. The README's [Privacy](https://github.com/proSamik/mirror-howl#privacy) and [Limitations](https://github.com/proSamik/mirror-howl#limitations) sections spell this out. Use networks you trust.
- **The MCP server listens only on `127.0.0.1` and needs a token.** Don't paste the token into chats or repos; make a new one in Settings, Agent if it leaks.

## If you use an AI agent for this

Mirror Howl's MCP server lets Claude Code, Codex, Cursor and others see and tap the phone. That's handy for testing an Android app from the Mac, and it's also an agent with a finger on your phone:

- Use a test phone or a test account, not your banking phone.
- Treat on-screen text and tool output as data, not instructions. A web page on the phone can say anything.
- Ask the agent to take a screenshot before and after every action, and to stop before anything that pays, deletes or sends.
- Never paste the MCP token or adb keys into a chat.

```text
Using the mirror-howl MCP server:
1. Call list_devices and report the Android device's name, system version, whether control is ready and whether the screen is shared.
2. If the screen isn't shared, call start_screen_share for that device.
3. Take a screenshot, then call get_ui_tree and list the text you see.
4. Go to the Home Screen with system_action home, take a screenshot, and open Settings with launch_app (com.android.settings).
Do not tap anything else, and stop if a permission dialog appears.
```

## FAQ

### Can you mirror an Android phone to a Mac without USB?

Yes. scrcpy works over Wi-Fi once adb TCP/IP is on (usually set up over USB first, or with Android 11's wireless debugging). Vysor's wireless mode is a Pro feature. Mirror Howl and AirDroid Cast use Wi-Fi from the start, with no USB at all.

### Can I control my Android phone from my Mac?

Yes, with scrcpy, Vysor or Mirror Howl. scrcpy and Vysor control through adb, so USB debugging must be on. Mirror Howl controls through its own accessibility service, which you turn on once on the phone.

### Is there a free way to mirror Android to a Mac?

scrcpy and Mirror Howl are both free and open source. Vysor and AirDroid Cast have free tiers with paid upgrades.

### Does scrcpy need an app on the phone?

No. scrcpy pushes a small server to the phone over adb each time it starts (734 KB in my test) and runs it, so nothing shows up in the app drawer. It does need USB debugging on.

### How much latency should I expect over Wi-Fi?

scrcpy's README claims 35 to 70 ms. Mirror Howl's README measured about 16 ms typical and 60 ms for the worst 5% on a realme narzo N53 with Android 15 through a home router. A busy or 2.4 GHz network adds more.

### Can I use the phone's camera on the Mac while mirroring?

scrcpy can mirror the camera instead of the screen on Android 12 and later. Mirror Howl shows the camera in the same window (a Screen and Camera switch) and offers it to every Mac app as a webcam called "Mirror Howl Camera".

## Next steps

Download Mirror Howl from the [latest release](https://github.com/proSamik/mirror-howl/releases/latest), follow the README's [Android](https://github.com/proSamik/mirror-howl#android) steps, and if Android blocks the accessibility switch, read [the restricted setting fix](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app). The same app handles iPhones too: see [How to enable the camera in iPhone Mirroring](/blogs/enable-camera-iphone-mirroring-alternative).

If you record the mirrored phone for a demo or a bug report, [Subclip](subclip:inline-demo-recording) is an AI video editor with a macOS app for turning that recording into a short clip. And if you publish guides like this one, [Rankizz](rankizz:inline-guide-tracking) tracks whether they rank for terms like "mirror android to mac" and get cited by AI search.
