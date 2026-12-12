---
title: How to Mirror an iPad or iPhone to a Mac over Peer-to-Peer Wi-Fi, like iPhone Mirroring and AirDrop
seoTitle: How to Mirror an iPad or iPhone to a Mac over Peer-to-Peer Wi-Fi
description: Mirror an iPad or iPhone to a Mac over AWDL, the peer-to-peer Wi-Fi AirDrop uses: the ReplayKit video path, real awdl0 output, and measured latency.
category: Remote access
publishedAt: 2026-12-12T11:00:00+05:30
updatedAt: 2026-12-12T11:00:00+05:30
order: 163
readTime: 15 min
primaryKeyword: mirror ipad to mac
keywords: [mirror ipad to mac, mirror iphone to mac, awdl peer to peer wifi, mirror ipad to mac without wifi router, ipad screen mirroring mac app, replaykit broadcast extension mac, low latency screen mirroring ipad, airplay ipad to mac alternative, sidecar vs mirroring, mirror howl]
related: [control-iphone-from-mac-mouse-keyboard, enable-camera-iphone-mirroring-alternative, best-ways-mirror-control-android-phone-from-mac, what-is-mobile-mcp-server]
subclipBlurb: Subclip is an AI video editor with a macOS app, so an iPad or iPhone screen mirrored to the Mac can be recorded and edited into an app demo.
rankizzBlurb: Rankizz tracks whether your Apple how-to guides rank on Google and get cited by AI search, with a web app, REST API and MCP server.
---

To mirror an iPad to a Mac, you can use AirPlay to Mac (Control Center, Screen Mirroring, pick the Mac), or an app that sends the screen as video. The fastest path for such an app is the one AirDrop and Continuity use: AWDL, Apple's peer-to-peer Wi-Fi link, straight from the iPad to the Mac without going through your router. On the same devices, that cut the worst-case delay of a mirrored frame by about 4 times compared with the router.

This guide shows how that works in [Mirror Howl](https://github.com/proSamik/mirror-howl), my own open-source Mac app (AGPL-3.0), which works like Apple's iPhone Mirroring (a Mac window you click and type into) but also for iPad and Android, lets AI agents use the device through a built-in MCP server, and keeps the camera working while mirrored. It covers the ReplayKit broadcast extension on the iPad, the AWDL link and how to see it on your Mac with `ifconfig`, the measured latency from the project's README, and what I saw on a real iPad Pro, including the time it quietly stayed on the router. The [Mirror Howl project page](/projects/mirror-howl) has screenshots, features and every download in one place.

```app-card
mirror-howl
```

![An iPhone mirrored on a Mac in a Mirror Howl window shaped like the iPhone, with the Dynamic Island and a slim black bezel, showing the Settings app's General page with About, Software Update, iPhone Storage, AppleCare and Warranty, AirDrop, AirPlay and Continuity, Picture in Picture and Screen Capture.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-iphone-window.webp)

![Diagram: three network paths. Direct, the default: one hop over peer-to-peer Wi-Fi, from the iPhone or iPad broadcast extension over AWDL, the AirDrop link, straight to Mirror Howl on the Mac; iPad 18 ms typical, 24 ms worst 5%; iPhone 21 ms typical, 29 ms worst 5%. Router: two hops, over the air to the Wi-Fi router, which queues and resends and is shared with every other device, then over the air again to the Mac; iPad 24 ms typical, 98 ms worst 5%; iPhone 34 ms typical, 110 ms worst 5%. Android: always two hops through the router because Android has no AWDL; realme narzo N53, Android 15, UDP: about 16 ms typical, about 60 ms worst 5%. A note says every frame crosses the air twice through the router and waits in its queue, so the worst frames are about 4 times later; the router is the fallback when the direct link is not ready in 3 seconds and the direct link is tried again every minute.](https://cdn.prosamik.com/blogs/mirror-ipad-to-mac-peer-to-peer-wifi/network-paths-20261212.webp)

## Quick answer

1. **No install:** on the iPad, open Control Center, tap Screen Mirroring and pick your Mac (AirPlay to Mac). Good for showing; no control from the Mac.
2. **With control, iPhone only:** Apple's iPhone Mirroring (macOS 15 or later, iOS 18 or later, iPhone locked). It doesn't do iPads.
3. **iPad or iPhone, peer-to-peer, with control:** Mirror Howl. Install the Mac app from the [latest release](https://github.com/proSamik/mirror-howl/releases/latest) and the device app from [TestFlight](https://testflight.apple.com/join/3zDd4t7f), pair, tap **Start Sharing**. Leave Settings, Connection on **Direct** (the default) and keep Wi-Fi on on both; they don't need to be on the same network for the video, but pairing and control use it.

Measured on an iPad Pro 11-inch (M4) over the direct link: 18 ms typical, 24 ms worst 5%, glass to glass while swiping.

## What I tested on

| Item | Value |
|---|---|
| Mac | MacBook Air (Mac14,2), macOS 27.2.1 |
| iPad | iPad Pro 11-inch (M4), iPadOS 27.2.1 |
| iPhone | iPhone 16, iOS 27.2.1 (connection path only) |
| App | Mirror Howl 0.4.0 |
| Network | home Wi-Fi router, 2.4/5 GHz, with other devices on it |
| Latency numbers | from Mirror Howl's README ([Direct link vs router](https://github.com/proSamik/mirror-howl#direct-link-vs-router)); log lines and `ifconfig` output from my session |

## What AWDL is, honestly

AWDL (Apple Wireless Direct Link) is Apple's own peer-to-peer Wi-Fi. Two Apple devices talk to each other directly over their Wi-Fi radios, without an access point, while each stays on its normal Wi-Fi network. Apple's platform security guide describes AirDrop as using Bluetooth Low Energy and "Apple-created peer-to-peer Wi-Fi technology"; AirPlay peer-to-peer and Continuity features use the same kind of link.

A few things that are true and often misunderstood:

- **It's not documented as a protocol.** Apple doesn't publish the AWDL specification. Researchers reverse-engineered it (the Open Wireless Link project), but apps never speak AWDL themselves.
- **Apps get it through the Network framework.** An app sets `includePeerToPeer = true` on its Bonjour browser, listener or connection, and the system may use AWDL. Mirror Howl's Mac listener does exactly that ("Advertise and accept over peer-to-peer Wi-Fi (AWDL) too, like Continuity"), and on the iPad the Direct setting forbids every non-peer-to-peer interface for the video connection so iOS can't pick the router instead.
- **The radio is shared.** The same Wi-Fi radio carries AWDL and your normal Wi-Fi connection, so they share air time while AWDL is active (researchers who studied it describe it switching channels on a schedule). That's also why both devices need Wi-Fi turned on, even with no network joined.
- **It's Apple-only.** Android has nothing like it, which is why Android always goes through the router.

### See AWDL on your Mac

On a Mac, AWDL is the `awdl0` network interface. Mine, with the MAC and address hidden:

```bash
ifconfig awdl0
```

```text
awdl0: flags=8863<UP,BROADCAST,SMART,RUNNING,SIMPLEX,MULTICAST> mtu 1500
	options=6460<TSO4,TSO6,CHANNEL_IO,PARTIAL_CSUM,ZEROINVERT_CSUM>
	ether <redacted>
	inet6 fe80::<redacted>%awdl0 prefixlen 64 scopeid 0xd
	nd6 options=201<PERFORMNUD,DAD>
	media: autoselect
	status: active
```

`status: active` means the link is up. It only has an IPv6 link-local address (`fe80::`), which is why peers find each other with Bonjour rather than by IP. Recent macOS versions also show an `llw0` interface next to it.

The interface's byte counters show whether anything has used it:

```bash
netstat -I awdl0 -b
```

```text
Name       Mtu   Network       Address            Ipkts Ierrs     Ibytes    Opkts Oerrs     Obytes  Coll
awdl0      1500  <Link#13>   <redacted>         6477047     0 7529875974   921139     0  739904123     0
```

About 7.5 GB had come in over `awdl0` on my Mac since it last started, which is mostly mirrored video.

And Mirror Howl's log names the interface for each connection. When I opened the app on the iPad and started sharing:

```bash
/usr/bin/log show --last 10m --info --predicate 'subsystem == "MirrorHowl" AND category == "network"' --style compact
```

```text
accepted connection from fe80::<device>%awdl0
peer connected over peer-to-peer (awdl0)
iPad app connected over peer-to-peer (awdl0)
UDP video from fe80::<device>%awdl0 gets through; using it
iPad broadcast connected over peer-to-peer (awdl0)
video latency p50 12 ms p95 18 ms (UDP p50 12 p95 18), now UDP, peer-to-peer (awdl0), HEVC, 1918x1322, 0.5 Mbps
```

(Use `/usr/bin/log` in zsh: `log` alone is a shell builtin.)

## How the video gets from the iPad to the Mac

![Diagram: the video path. On the iPhone or iPad, the broadcast extension takes a ReplayKit screen frame, encodes it with the hardware encoder (HEVC with H.264 fallback, real time, no B-frames), splits it into datagrams and signs each one with HMAC-SHA256, then sends UDP over AWDL. On the Mac, the UDP receiver checks each signature and reassembles the frame, VideoToolbox decodes it in hardware, and the newest frame is shown at once while late frames are dropped. Lost data triggers a request for a keyframe, and every second the Mac reports the loss so the bit rate adapts, over a TCP control connection that is always open for pairing, device info and clock sync. Android takes the same route from MediaProjection, an OpenGL renderer that redraws the last frame 4 times a second on a still screen, and MediaCodec, through the Wi-Fi router. Fallbacks: no UDP means video over TCP; no direct link in 3 seconds means the router, with the direct link retried every minute; more than 3 MB waiting drops frames until the next keyframe.](https://cdn.prosamik.com/blogs/mirror-ipad-to-mac-peer-to-peer-wifi/video-path-20261212.webp)

The README's [video path](https://github.com/proSamik/mirror-howl#the-video-path) section in short:

1. **ReplayKit broadcast extension.** Tapping Start Sharing opens iOS's sharing sheet ("Everything on your screen, including notifications, will be recorded") and starts Mirror Howl's broadcast extension, a small process iOS runs while the screen is shared, even when you switch apps. It gets every screen frame at the size iOS chooses. On the test iPad that's 1918 x 1322, not the panel's 2420 x 1668, and frames come only when the screen changes.
2. **Hardware encoder.** HEVC in real time with no B-frames (H.264 when HEVC can't start), low latency, adaptive bit rate. When the screen stops changing, it sends the last frame once more as a sharp keyframe so a still screen never stays blurry.
3. **Signed UDP datagrams.** Each frame is split into datagrams and each one is signed (HMAC-SHA256), so nobody else on the network can inject frames. The video is not encrypted.
4. **Mac.** Check signatures, reassemble, decode in hardware with VideoToolbox, show the newest frame at once and drop late ones. Lost data is answered with a fresh keyframe, and the bit rate follows the loss the Mac reports every second.
5. **TCP alongside.** A TCP connection stays open for pairing, device info and control messages, and carries the video when UDP can't get through.

The broadcast extension is light: Mirror Howl's log reported "broadcast extension memory 10 MB, peak 10 MB" right after it started on the iPad, and 11 MB with a 15 MB peak later on.

![The iPad's Screen Sharing panel while Mirror Howl shares the screen: the note that everything on your screen, including notifications, will be recorded, a red record icon, Screen Sharing, Mirror Howl with a 00:39 timer, and Stop Sharing.](https://cdn.prosamik.com/blogs/mirror-ipad-to-mac-peer-to-peer-wifi/ipad-screen-sharing-panel-20261212.webp)

## Measured latency: direct link vs router

From the README, measured on the same devices and network, 40 seconds of non-stop swiping, glass to glass (direct measured again for the 0.4 release; router from the earlier measurement):

| Device | Direct, typical (p50) | Direct, worst 5% (p95) | Router, typical (p50) | Router, worst 5% (p95) |
|---|---|---|---|---|
| iPad Pro 11-inch (M4) | 18 ms | 24 ms | 24 ms | 98 ms |
| iPhone 16 | 21 ms | 29 ms | 34 ms | 110 ms |

In the README's words: "Through the router the typical delay is about 1.5 times higher and the worst frames are about 4 times later, which shows as stutter while scrolling. The router is still the fallback when the direct link is not ready."

For comparison, "A realme narzo N53 with Android 15 measured about 16 ms typical and about 60 ms worst 5% over UDP (5-second windows: 11 to 18 ms and 51 to 98 ms)." That phone always uses the router because Android has no AWDL.

The worst 5% is the number to look at. A typical frame is fast either way; it's the frames stuck in the router's queue behind other traffic that make scrolling stutter.

### What I saw in my session

These aren't a benchmark (the screen was mostly still, not the 40-second swipe test), but they show the two paths on a real network:

- **Direct (awdl0), iPad, light activity:** the 5-second log windows read p50 11 to 13 ms and p95 13 to 18 ms, with occasional spikes to a p95 of 155 to 179 ms.
- **Router (en0), iPad, after the Mac app restarted:** p50 13 to 15 ms and p95 22 to 34 ms over several minutes.

The second line is the part worth knowing. When the Mac app was updated and relaunched during my session, the iPad's broadcast reconnected through the router and was still there about 15 minutes later, while the iPhone connected over the direct link. Settings, Devices showed it plainly:

![Mirror Howl's Settings, Devices pane: realme narzo N53 Connected Wi-Fi router, iPad Connected Wi-Fi router, iPhone Connected Direct (peer-to-peer), a Pair New Device button, Appearance System, Connection Direct (recommended) with a note that Direct connects the device to this Mac over peer-to-peer Wi-Fi, like AirDrop, and Router goes through your Wi-Fi network, and Start sharing when a device first connects turned on.](https://cdn.prosamik.com/blogs/mirror-ipad-to-mac-peer-to-peer-wifi/settings-devices-connection-20261212.webp)

The README says the device falls back to the router when the direct link isn't ready in 3 seconds and tries the direct link again every minute. If your device shows "Wi-Fi router" for long, stop and start sharing, which makes a fresh connection that tries the direct link first.

## Step by step: mirror an iPad to a Mac with Mirror Howl

### 1. Install

- **Mac:** `Mirror-Howl-<version>.dmg` from the [latest release](https://github.com/proSamik/mirror-howl/releases/latest), into Applications. It's signed with Developer ID and notarized. Allow Local Network access.
- **iPad or iPhone:** join the [TestFlight beta](https://testflight.apple.com/join/3zDd4t7f), or sideload `Mirror-Howl-<version>-sideload.ipa` ([Install](https://github.com/proSamik/mirror-howl#install)). Allow Local Network access when asked.

Requirements: macOS 26 or later, iOS or iPadOS 26 or later for mirroring, Wi-Fi turned on on both.

### 2. Pair

The Mac shows **Pair New Device** with a QR code. Scan it with the iPad's camera, or pick the Mac in the app and check both show the same 6-digit number, or type the code. Details in [Pair](https://github.com/proSamik/mirror-howl#4-pair). You don't need the same Apple Account.

### 3. Start sharing

Tap **Start Sharing** in the iPad app, or click it in the Mac's device list. iOS always shows its sharing sheet; with fast touch (iPadOS 27 with Developer Mode) the Mac taps the sheet's Start button for you. The Mac also starts sharing by itself once when a device first connects, unless you turned that off ([Share the screen](https://github.com/proSamik/mirror-howl#6-share-the-screen)).

### 4. Use the window

The iPad gets a window shaped like it, with its real corners and a slim black bezel, at real size (1 Mac point per device point) or the largest that fits. It turns with the device.

![An iPad Pro mirrored on a Mac in a Mirror Howl window shaped like the iPad, showing the Calculator app in landscape.](https://cdn.prosamik.com/blogs/mirror-ipad-to-mac-peer-to-peer-wifi/ipad-mirrored-on-mac-20261212.webp)

Move the pointer to the top for the toolbar: Home (⌃⌘H), App Switcher (⌃⌘A), Spotlight (⌃⌘K), Rotate (⌃⌘R), Screenshot (⌃⌘S) and the Screen or Camera switch (⌃⌘C). Controlling the iPad from the Mac is a separate topic: [How to control a real iPhone from your Mac](/blogs/control-iphone-from-mac-mouse-keyboard).

### 5. Check the path

Settings, Devices shows "Direct (peer-to-peer)" or "Wi-Fi router" per device. Debug builds also have an overlay (⌥⌘D) with codec, size, frame rate, bit rate, decode time, latency p50 and p95, the path and the transport. In release builds, the log lines above give the same numbers every 5 seconds.

## Other ways to put an iPad on a Mac

| | AirPlay to Mac | Sidecar | iPhone Mirroring | Mirror Howl |
|---|---|---|---|---|
| Direction | iPad or iPhone to Mac | Mac to iPad (iPad as a second display) | iPhone to Mac | iPad, iPhone or Android to Mac |
| iPad | Yes | It's the target, not the source | No | Yes |
| Control from the Mac | No | Not applicable | Yes | Yes (iOS/iPadOS 27, Developer Mode) |
| Install | None | None | None | Mac app and device app |
| Network | AirPlay, peer-to-peer or network | Wireless or USB | Wireless | AWDL direct, router fallback |
| Automation | No | No | No | Built-in MCP server |

Sidecar is often suggested in search results for this, but it does the opposite: it extends the Mac's screen onto the iPad. If you want the iPad's own screen on the Mac, it's AirPlay to Mac, an app like Mirror Howl, or a cable with QuickTime's movie recording (which shows an iPhone or iPad screen as a camera source).

Mirror Howl also goes past the screen. The iPad's camera is sent as its own stream next to the screen, so while you mirror you can switch the window to Camera or pick **Mirror Howl Camera** as your webcam in FaceTime or Zoom ([Camera](https://github.com/proSamik/mirror-howl#camera)). Files, links and text move both ways over the same pairing, and an iPhone and iPad can even send to each other over peer-to-peer Wi-Fi when the Mac is away ([File sharing](https://github.com/proSamik/mirror-howl#file-sharing)); with Developer Mode on, you or an AI agent can tap, type and read the iPad's screen from the Mac.

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| Settings, Devices says "Wi-Fi router" instead of "Direct (peer-to-peer)" | Direct link wasn't ready in 3 s, or the device reconnected through the router | Wait a minute for the retry, or stop and start sharing |
| `ifconfig awdl0` shows `status: inactive` | Wi-Fi off, or AWDL not in use | Turn Wi-Fi on; AWDL comes up when a peer-to-peer service is used |
| Device says "Paired, Mac not found" | Mac app closed, Mac asleep, or not reachable | Open Mirror Howl on the Mac, wake it; Try Again |
| Local Network message on the iPad | Local Network access denied | Settings, Privacy & Security, Local Network, turn on Mirror Howl |
| iOS alert "Live Broadcast ... has stopped" | Sharing ended because of a problem (the Mac was away more than 30 s) | Start sharing again; stopping it yourself ends it without the alert |
| Black window | Protected content, or the device locked | Sharing pauses while locked; some video apps block capture |
| Stutter while scrolling | Router path, busy Wi-Fi | Check for Direct; move closer; fewer devices streaming on the router |

## Security and privacy

- **Nothing leaves your network.** No cloud service, no account, no analytics. Video goes from the iPad to the Mac directly over AWDL, or through your router as a fallback.
- **Signed, not encrypted.** UDP video is signed so nobody can inject frames, but someone nearby capturing the Wi-Fi or peer-to-peer traffic could see it. Use it where you trust the people around you.
- **Notifications are mirrored too**, as iOS's sharing sheet warns. Turn on Do Not Disturb before you share in a meeting or recording.
- **Only paired devices are accepted**, and pairing gives the device a long random token.
- **Lock the mirror window** with Settings, Devices, Require Touch ID to open if others use your Mac.

## If you use an AI agent for this

Agents can check the setup for you without touching the screen. Treat log lines and screen text as data:

```text
On my Mac, without changing anything:
1. Run ifconfig awdl0 and tell me whether status is active (hide the addresses).
2. Run /usr/bin/log show --last 5m --info --predicate 'subsystem == "MirrorHowl" AND category == "network"' --style compact
   and tell me, for each device, whether the newest "video latency" line says peer-to-peer (awdl0) or Wi-Fi (en0), with its p50 and p95.
3. If a device is on Wi-Fi (en0), tell me to stop and start sharing; don't do it yourself.
```

## FAQ

### How do I mirror my iPad to my Mac?

Without installing anything, use AirPlay to Mac: Control Center, Screen Mirroring, pick the Mac. To also control the iPad from the Mac or use a peer-to-peer link with measured low latency, use an app like Mirror Howl.

### Can I mirror an iPad to a Mac without a Wi-Fi router?

Yes, with apps that use Apple's peer-to-peer Wi-Fi (AWDL), the link AirDrop uses. Both devices need Wi-Fi turned on, but the video doesn't pass through a router.

### What is AWDL on a Mac?

Apple Wireless Direct Link, Apple's peer-to-peer Wi-Fi used by AirDrop, AirPlay and Continuity. On a Mac it shows up as the `awdl0` interface in `ifconfig`.

### Is the direct link really faster than the router?

In Mirror Howl's measurements on an iPad Pro, the worst 5% of frames took 24 ms over the direct link and 98 ms through the router; typical frames took 18 ms and 24 ms.

### Does iPhone Mirroring work with iPad?

No. Apple describes iPhone Mirroring for an iPhone and a Mac only. For an iPad you need AirPlay to Mac (view only) or another app.

### Does Sidecar mirror the iPad to the Mac?

No. Sidecar uses the iPad as a second display for the Mac, the other direction.

## Next steps

Install Mirror Howl from the [latest release](https://github.com/proSamik/mirror-howl/releases/latest) or the [project page](/projects/mirror-howl), and read the README's [How it works](https://github.com/proSamik/mirror-howl#how-it-works) and [Privacy](https://github.com/proSamik/mirror-howl#privacy) sections. Then add control with [How to control a real iPhone from your Mac](/blogs/control-iphone-from-mac-mouse-keyboard), or the camera with [the iPhone Mirroring camera guide](/blogs/enable-camera-iphone-mirroring-alternative). For Android, see [the best ways to mirror and control an Android phone from a Mac](/blogs/best-ways-mirror-control-android-phone-from-mac). If you want to stream an iPad Pro with your Mac screen instead, my other app [Panda Stream](/projects/panda-stream) ([GitHub](https://github.com/proSamik/panda-stream)) does that.

If you record app demos from a mirrored iPad, [Subclip](subclip:inline-demo-recording) is an AI video editor with a macOS app for turning the recording into a short video. And if you write Apple how-tos, [Rankizz](rankizz:inline-guide-tracking) can track whether they rank for terms like "mirror ipad to mac" and get cited by AI search.
