---
title: What is idb? Meta's iOS Automation Tool Tested on a Real iPhone
seoTitle: What is idb? Facebook's iOS Automation Tool, Tested
description: idb (iOS Development Bridge) is Meta's open-source CLI for automating iOS simulators and devices. What it does, and what happened on a real iPhone and iPad.
category: Developer tools
publishedAt: 2026-12-12T13:30:00+05:30
updatedAt: 2026-12-12T13:30:00+05:30
order: 176
readTime: 16 min
primaryKeyword: idb ios
keywords: [idb ios, facebook idb, fb-idb, idb_companion, ios development bridge, idb real device, idb ui tap, idb vs devicectl, idb vs appium, idb wifi iphone, idb install homebrew, meta idb]
related: [what-is-mobile-mcp-server, ai-agent-test-app-real-iphone-android, control-iphone-from-mac-mouse-keyboard, test-iphone-app-from-mac-debug-api-devicectl]
subclipBlurb: Subclip is an AI video editor with a macOS app, so the mp4 you record with idb video or a device mirror can be cut into a short test report or demo.
rankizzBlurb: Rankizz tracks whether your iOS tooling guides rank on Google and get cited by AI search, with a web app, REST API and MCP server.
---

idb, short for iOS Development Bridge, is an open-source command line tool from Meta (Facebook) for automating iOS simulators and devices from a Mac. It has two parts: `idb_companion`, a Swift gRPC server that runs on the Mac and talks to Apple's private frameworks, and `idb`, a Python client (`pip install fb-idb`) that can run on the same Mac or on another machine. With it you can install and launch apps, take screenshots, record video, stream logs, push and pull files, read the accessibility tree and send taps, swipes and text, mostly through one consistent set of commands.

I installed it on a Mac with Xcode 27.2 and pointed it at a real iPhone 16 and an iPad Pro on iOS and iPadOS 27.2.1, both paired and in Developer Mode. The short version: idb is very much alive (a release two weeks ago, commits yesterday), and on an iOS 27.2 simulator everything I tried worked. My real devices were connected to the Mac over Wi-Fi only, and idb could not see them at all: `idb list-targets` said `No available targets`. Below is the full transcript, the reason, and how idb compares with Apple's `devicectl`, XCUITest and Appium, and [Mirror Howl](https://github.com/proSamik/mirror-howl) ([project page](/projects/mirror-howl)), my own open-source Mac app (AGPL-3.0) that controls real iPhones, iPads and Android phones over Wi-Fi. I'll be clear about where each one is the better pick, including where idb beats my app.

```app-card
mirror-howl
```

![An iPad Pro mirrored on a Mac in a Mirror Howl window shaped like the iPad, with a slim black bezel, showing the Calculator app in landscape, and the window toolbar at the top right: Home, App Switcher, Spotlight, Rotate, Screenshot, the Screen and Camera switch and a more menu.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-ipad-window.webp)

## Quick answer

- **What it is:** a CLI and Python client (`fb-idb`) plus a Mac-side server (`idb_companion`) for automating iOS simulators and devices. MIT-licensed, made at Facebook, now under the `meta` organization on GitHub.
- **Install:** `brew tap meta/fb`, `brew trust meta/fb`, `brew install meta/fb/idb` (the README's current instructions), or `idb-companion` from Homebrew plus `pip install fb-idb`.
- **Simulators:** the strong side. Screenshots, video, logs, the accessibility tree, taps by label, coordinate taps and typing all worked on an iOS 27.2 simulator, at about 0.25 to 0.4 s per command.
- **Real devices:** supported for devices the Mac sees through MobileDevice (usbmux), and the newest release adds touch through CoreDevice. Accessibility reads are simulator-only according to idb's own docs. My Wi-Fi-only iPhone and iPad didn't show up at all.
- **Maintained?** Yes. v1.8.0 came out on 30 November 2026 and the repository had commits on 11 December 2026.
- **Pick it when** you run tests on simulators at scale, want a scriptable gRPC API, or need logs, files and video in one tool. For a phone on Wi-Fi with no cable, devicectl or Mirror Howl reached my devices and idb didn't.

## What I tested on

| Item | Value |
|---|---|
| Mac | MacBook Air, macOS 27.2.1, Xcode 27.2 |
| iPhone | iPhone 16, iOS 27.2.1, Developer Mode on, paired, connected over Wi-Fi only |
| iPad | iPad Pro 11-inch (M4), iPadOS 27.2.1, Developer Mode on, paired, connected over Wi-Fi only |
| Simulator | A new iPhone 17 simulator on iOS 27.2, created for the test and deleted after |
| idb (Homebrew) | `idb-companion` 1.7.8 from the `facebook/fb` tap, client `fb-idb` 1.7.7 from PyPI in a venv |
| idb (latest) | `idb_companion` and `fb-idb` 1.8.0 from the GitHub release, run from a scratch folder |
| Placeholders | `<udid>` for device and simulator ids |

Two notes on the numbers. Every time below is one `idb` command from start to finish, so it includes starting Python, which is a fixed cost of a few hundred milliseconds per call; a long-running Python script using the client library would be faster. And for the first minutes of the simulator test the Mac was very busy with other jobs (load average above 500), which explains a few long first calls and two timeouts. I've marked those.

## How idb works

idb splits the work in two, and the split is the whole point of its design.

![Diagram: how idb works and what it reached in my test with idb 1.7.8 and 1.8.0 on Xcode 27.2. The idb CLI, written in Python and installed with pip install fb-idb, runs on macOS, Linux or elsewhere and talks gRPC over TCP or a Unix socket to idb_companion, a Swift gRPC server on the Mac with one companion per target, installed from the meta/fb or facebook/fb Homebrew tap. The companion drives the iOS Simulator through CoreSimulator, where list-apps, launch, screenshot, the accessibility tree, tap by label, typing, video and log all worked in my test. It reaches real iPhones and iPads through MobileDevice and usbmux, listening for devices there; with my Wi-Fi-only devices usbmuxd listed 0 devices and idb list-targets said No available targets. Separately, Apple's devicectl and Mirror Howl reach the same devices through the CoreDevice tunnel over Wi-Fi, where my iPhone 16 and iPad Pro were connected with Developer Mode on. idb 1.8.0 adds device taps through CoreDevice HID, but only for a device its device list can see. Accessibility reads are simulator-only per idb's docs, and a subset of HID input works on devices.](https://cdn.prosamik.com/blogs/what-is-idb-ios-automation-real-iphone/idb-architecture-20261212.webp)

The diagram's source is a real Excalidraw file: [idb-architecture.excalidraw](https://cdn.prosamik.com/blogs/what-is-idb-ios-automation-real-iphone/idb-architecture-20261212.excalidraw). Open it at excalidraw.com to edit it.

### The companion: a Swift gRPC server on the Mac

`idb_companion` runs on macOS next to the simulators and devices. idb's architecture docs describe it as a gRPC server written in Swift (on grpc-swift and SwiftNIO) that serves a *single* target per process. It links two frameworks from the same repository, `FBSimulatorControl` and `FBDeviceControl`, which wrap Apple's private frameworks: CoreSimulator for simulators and MobileDevice for devices. That's how idb exposes things Xcode can do but doesn't offer on the command line, which the README calls "exposing missing functionality".

Destructive operations (create, erase, delete a simulator, recovery mode for a device) are flags on the companion itself and deliberately not part of the gRPC API, so a remote client can't wipe your simulators.

### The client: Python, anywhere

The `idb` CLI is a thin Python wrapper around the gRPC client. On a Mac it starts and stops companions for you. On Linux or another OS you point it at a companion with `idb connect <host> <port>` or `IDB_COMPANION=host:port`. That's the "device lab" idea from the README: one Mac hosts simulators and devices, and test runners anywhere drive them. You can also import the client library into your own Python code.

### Simulators and devices are different worlds

idb's docs are frank about this. A simulator is a set of macOS processes, so idb can do a lot directly: read the accessibility tree from inside the simulator, inject HID events, record the screen. A real device only allows what Apple's own host-device services allow, reached through `lockdown`. So the same command can be implemented completely differently, or not at all, depending on the target. The docs say it plainly: "Accessibility operations are currently supported on iOS Simulators only. HID operations work on Simulators, and a subset works on Devices."

### What's new in late 2026

Three changes stood out when I read the repository:

- **It's nearly all Swift now.** The architecture page says the companion and frameworks were moved from Objective-C++ to Swift, with only a small Objective-C library left for catching exceptions from Apple's private APIs.
- **Touch on real devices through CoreDevice.** A new `FBDeviceHID` library (first committed on 18 November 2026, shipped in the v1.8.0 release) sends taps, swipes, pinches, Home and volume buttons, and USB keyboard keys to a physical device through CoreDevice, the same family of developer services Xcode and `devicectl` use. Its README lists strict limits: a recipe of at most 256 events, holds under five seconds, US text by default, and no Lock, Siri or Action button.
- **A guide for AI agents.** `idb help agent` prints guidance for coding agents: prefer `idb ui describe-all --json` over screenshots, tap by accessibility id or label rather than coordinates, record intent with `--reason`, and identify yourself with an `AI_AGENT` environment variable. idb has no MCP server, but it is clearly being shaped for agents that run shell commands.

## Is idb still maintained?

Yes, and actively. Here's what GitHub showed on 12 December 2026:

| Check | Result |
|---|---|
| Repository | `github.com/meta/idb` (the old `facebook/idb` URLs redirect), MIT license, about 5,450 stars, not archived |
| Latest release | v1.8.0 on 30 November 2026; v1.7.2 to v1.7.8 came out between 14 October and 1 November 2026 |
| Latest commits | 11 December 2026 (device keyboard layouts and touch in every orientation) |
| Homebrew tap | Still on 1.7.8 when I installed; the formula needs macOS 15 (Sequoia) and Xcode 26.0 or later |
| PyPI `fb-idb` | 1.7.7 was the newest on PyPI; the 1.8.0 wheel is attached to the GitHub release |

So the versions trail each other a little: Homebrew had 1.7.8, PyPI had 1.7.7 and GitHub had 1.8.0. I tested with both the Homebrew pair and the 1.8.0 release.

A note on the install: current Homebrew refuses formulae from a tap you haven't trusted. The first `brew install idb-companion` stopped with:

```text
Error: Refusing to load formula facebook/fb/idb-companion from untrusted tap facebook/fb.
Run `brew trust --formula facebook/fb/idb-companion` or `brew trust facebook/fb` to trust it.
```

Trusting just the one formula was enough, and the install took 14 seconds:

```bash
brew tap facebook/fb
brew trust --formula facebook/fb/idb-companion
brew install idb-companion
python3 -m venv .venv && .venv/bin/pip install fb-idb
```

The README's current form is `brew tap meta/fb`, `brew trust meta/fb`, `brew install meta/fb/idb`, which installs the companion and the client together.

## Real test 1: the iPhone and iPad (Wi-Fi only)

First, what macOS itself saw. `devicectl` listed both devices as connected, paired, with Developer Mode enabled, and with `localNetwork` as the transport: no cable.

Then idb, with the Homebrew companion and the PyPI client:

```bash
idb list-targets
```

```text
No available targets
```

That took 6.8 s. The companion's own listing explains the wait and the result (1.7.8 and 1.8.0 printed the same thing):

```bash
idb_companion --list 1
```

```text
Providing targets across Simulator and Device sets.
Loaded All Private Frameworks [CoreSimulator]
MobileDevice: Loading from /System/Library/PrivateFrameworks/MobileDevice.framework
MobileDevice: Successfully loaded
No devices appeared within 5.0s of creating the device set
Reported 0 targets to stdout
```

Asking for the iPhone directly with the 1.8.0 companion:

```bash
idb_companion --udid <udid> --grpc-port 10882
```

```text
No target with UDID <udid> appeared within 5.0s in [FBSimulatorControl.SimulatorSet, DeviceSet: []]
```

And the 1.8.0 client:

```bash
idb describe --udid <udid>
```

```text
Cannot spawn companion for <udid>, no matching target in available udids dict_keys([])
```

### Why idb saw nothing

idb finds devices by subscribing to device notifications in MobileDevice (`AMDeviceNotificationSubscribe` in `FBDeviceControl`'s `AMDeviceManager`), which is fed by `usbmuxd`, the daemon that brokers USB and network-sync connections to iOS devices. I asked `usbmuxd` for its device list with a short script: **0 devices**. My iPhone and iPad were reachable only through the CoreDevice tunnel over the local network, which is what `devicectl` and Xcode use, and that path doesn't appear in usbmux.

So in this setup every idb device command stops before it starts: no `connect`, `describe`, `list-apps`, `screenshot`, `launch`, `ui tap`, `ui text`, `log` or `video` on the device, with either version. The new CoreDevice touch support in 1.8.0 doesn't help here either, because the companion needs the device in its device set first.

What I could not test: the same devices on a USB cable. I didn't have physical access to plug them in during this run, so I can't tell you from my own test which device commands work over USB on iOS 27.2.1. idb's docs describe devices as "attached" and its device code goes through usbmux, so a cable is the setup to try; treat that as untested here.

I didn't change any device setting, and no Trust or permission prompt appeared, because idb never reached the devices.

## Real test 2: an iOS 27.2 simulator

To see what idb does when it can reach a target, I created an iPhone 17 simulator on iOS 27.2, booted it headless with `simctl`, and drove it with idb 1.8.0. The Homebrew 1.7.8 companion and 1.7.7 client listed and screenshotted the same simulator fine too.

```bash
xcrun simctl create "idb-blog-test" com.apple.CoreSimulator.SimDeviceType.iPhone-17 com.apple.CoreSimulator.SimRuntime.iOS-27-2
xcrun simctl boot <udid>
idb list-targets
```

```text
idb-blog-test | <udid> | Booted | simulator | iOS 27.2 | None | No Companion Connected
```

`describe` returned the screen as 1206 x 2622 pixels, 402 x 874 points at density 3.0, and listed what the companion supports, including `hid_text=True`.

### The transcript

| Command | Result | Time |
|---|---|---|
| `idb list-targets` (first call) | 1 simulator | 12.0 s (companion start, busy Mac) |
| `idb describe --udid <udid>` (first call) | target description | 7.7 s |
| `idb list-apps --udid <udid>` | system apps, `com.apple.Preferences` among them | 0.52 to 0.70 s (3 runs) |
| `idb launch --udid <udid> com.apple.Preferences` (first) | `{"pid": ...}` | 41.9 s (first launch, load above 500) |
| `idb launch -f --udid <udid> com.apple.Preferences` | brought Settings to the front | 0.34 s |
| `idb screenshot --udid <udid> out.png` | 1206 x 2622 PNG | 252 to 363 ms, median 258 ms (10 runs) |
| `idb ui describe-all --udid <udid> --json` | full accessibility tree | 228 to 335 ms, median 246 ms (5 runs) |
| `idb ui describe --udid <udid> General --json` | label, frame, id `com.apple.settings.general` | 238 ms |
| `idb ui tap --udid <udid> About` | opened General, About (accessibility press) | 310 ms |
| `idb ui tap --udid <udid> 37 83` | back button (HID touch) | 284 ms |
| `idb ui tap --udid <udid> 200 250` | coordinate tap | 315 to 488 ms, median 386 ms (10 runs) |
| `idb ui text --udid <udid> "keyboard"` | typed into the Settings search field | 562 ms |
| `idb ui button --udid <udid> HOME` | Home Screen | 279 ms |
| `idb video --udid <udid> out.mp4` | H.264, 1206 x 2622, 10.0 s file | ran until Ctrl-C |
| `idb log --udid <udid>` | 4,864 log lines in 6 s | streams until Ctrl-C |

![The iOS 27.2 Settings app on an iPhone 17 simulator, captured with idb screenshot: the large Settings title, the Apple Account sign-in card, Optimizing Search and Siri, then General, Accessibility, Action Button, Appearance, Camera, Home Screen and App Library, Search and Siri, with the search bar at the bottom.](https://cdn.prosamik.com/blogs/what-is-idb-ios-automation-real-iphone/idb-simulator-settings-20261212.webp)

The accessibility tree is the best part. Filtered to interactable elements, `describe-all` returned clean labels such as `Settings`, `Search and Look Up`, `Show Related Content`, `Suggest Apps` and `Search Engine`, each with a frame in points. An agent or a test can tap by name instead of guessing coordinates, which is what the `idb help agent` guide recommends.

Typing worked through HID: I tapped the search bar by its position, ran `idb ui text "keyboard"`, and the field showed the word.

![The iOS 27.2 Settings search on an iPhone 17 simulator after idb ui text typed the word keyboard: the search field at the bottom contains keyboard with the cursor after it, the results area says No Results for keyboard, and the software keyboard panel shows a tip about sliding your finger across the letters.](https://cdn.prosamik.com/blogs/what-is-idb-ios-automation-real-iphone/idb-simulator-ui-text-20261212.webp)

### What went wrong on the simulator

Some of these were the busy Mac, and one is a lesson about matching by label:

- **`idb ui tap General` timed out once** after 18.4 s with `The application with pid <pid> did not respond to an accessibility request before it timed out`, during the heaviest load.
- **Two coordinate taps failed** after about 39 s each with `dtuhidd did not answer a liveness probe in 5 attempts (no reply before the deadline) — the daemon is not running and launchd is not keeping it up, so every HID event sent to it would be discarded without error`. A minute later, with the load lower, the same taps worked in about 0.3 s. I like that idb checks the HID daemon and says so, instead of reporting a tap that went nowhere.
- **`The axbridge backend found an element whose AXLabel contains "General", but it moved before the write, so nothing was written`.** The Settings list was still moving. The docs describe `--wait-for-settle` for this, but the 1.8.0 CLI answered `idb: error: unrecognized arguments: --wait-for-settle`. The docs on GitHub are ahead of the release.
- **A label matched the wrong thing.** `idb ui tap Search` opened the Settings *Search* page instead of focusing the search field, because markers are case-sensitive substring matches and the first match won. Use `--match-key AXUniqueId` with an id when there is one, or check with `idb ui describe` first.
- **`App 'com.apple.Preferences' can't be launched as it is already running (PID=<pid>)`.** `launch` doesn't bring a running app forward unless you pass `-f`.

## What works on simulators vs real devices

This table combines what I ran with what idb's docs say. "Not reached" means the device never showed up in my Wi-Fi-only setup, so the command couldn't run.

| Feature | iOS 27.2 simulator (my test) | Real iPhone/iPad over Wi-Fi only (my test) | Real device per idb docs |
|---|---|---|---|
| List targets | Worked | `No available targets` | Listed when MobileDevice sees it |
| Describe, list apps | Worked | Not reached | Supported |
| Launch app | Worked (`-f` to foreground) | Not reached | Supported |
| Screenshot | Worked, about 0.26 s | Not reached | Supported |
| Video, `video-stream` | Worked (H.264 mp4) | Not reached | Docs say simulator or device |
| Logs | Worked | Not reached | Supported |
| Accessibility tree (`ui describe-all`) | Worked, about 0.25 s | Not reached | Simulators only |
| Tap by label (`ui tap General`) | Worked, about 0.3 s | Not reached | Simulators only (it's an accessibility press) |
| Coordinate tap, swipe | Worked, about 0.39 s | Not reached | A subset through CoreDevice HID in 1.8.0 |
| Type text (`ui text`) | Worked | Not reached | Keyboard keys through CoreDevice in 1.8.0, US layout unless a layout map is given |
| Notifications list and clear | Not tried | Not reached | Simulators only ("Physical devices are not supported") |
| Create, erase, boot | Simulator only | n/a | n/a |

## idb vs devicectl vs XCUITest and Appium vs Mirror Howl

Mirror Howl is my app, so read its column with that in mind. Its numbers come from my earlier measurements with it, described in [What is a Mobile MCP Server?](/blogs/what-is-mobile-mcp-server).

| | idb | Apple `devicectl` | XCUITest, WebDriverAgent, Appium | Mirror Howl |
|---|---|---|---|---|
| Made by | Meta, MIT | Apple, ships with Xcode | Apple (XCUITest); WebDriverAgent started at Facebook and is maintained by Appium | Me, AGPL-3.0 |
| Simulators | Yes, its strongest side | No (that's `simctl`) | Yes | No |
| Real iPhone and iPad | Devices visible to MobileDevice (usbmux); mine on Wi-Fi only were not found | Yes; it reached mine over Wi-Fi | Yes; WebDriverAgent must be signed and installed on the device | Yes, over Wi-Fi, iOS and iPadOS 27 with Developer Mode |
| Wi-Fi with no cable | Not in my test | Yes | Not covered by my tests | Yes |
| Tap and type on a real device | Subset through CoreDevice HID in 1.8.0 | No tap command | Yes, through XCUITest inside WebDriverAgent | Yes, "fast touch" through CoreDevice HID: 30 to 34 ms to send a tap on an iPhone 16 |
| Screenshots on a real device | Yes, per docs | Yes, `devicectl device capture screenshot` | Yes | 270 to 399 ms without a live stream; 44 to 57 ms from the live stream on an iPad |
| Accessibility tree on a device | No (simulators only) | No | Yes, XCUITest's element tree | Text recognition on iOS; accessibility tree on Android |
| AI agent access | Shell commands, with an agent guide (`idb help agent`) | Shell commands | Appium MCP | Built-in MCP server; a full MCP tap call took 43 to 57 ms on an iPhone 16 |
| Android | No | No | Yes, Appium's UiAutomator2 driver | Yes, through its accessibility service |
| Maintained | Yes, release 30 Nov 2026 | With every Xcode | Yes; WebDriverAgent development moved to Appium's `appium-ios` monorepo | Yes |

A few fair notes:

- **WebDriverAgent's history.** It began as a Facebook project. The original repository is archived under `facebookarchive`, and the README of `appium/WebDriverAgent` now says development continues in the `appium-ios` monorepo. It works by linking `XCTest.framework` and running on the device, which is why it needs signing, but it gives you a real element tree on a real device, which idb doesn't.
- **devicectl** is the safest bet for install, launch, file copy and screenshots on real devices because Apple ships it, and it reached my devices over Wi-Fi: it listed both, and `devicectl device process launch` on the iPhone came back with a real answer from the phone (`Unable to launch com.apple.Preferences because the device was not, or could not be, unlocked.`, since it was locked). It has no tap.
- **Mirror Howl** controls the whole device over Wi-Fi, system apps included, and shows a live mirror window, but it uses private iOS services, needs iOS 27 and Developer Mode for control, and has no simulator support or accessibility tree on iOS. The setup steps are in the README under [Set up fast touch (iPhone and iPad)](https://github.com/proSamik/mirror-howl#set-up-fast-touch-iphone-and-ipad).
- **idb** has the best simulator story of the four: accessibility tree, taps by name, HID, video, logs and a gRPC API, from any machine.

## When to use which

- **CI on simulators, or a pool of simulators shared by many runners:** idb. That's the job it was built for at Facebook, and the gRPC split lets runners live anywhere.
- **Reading the UI tree in a simulator for a test or an agent:** idb's `ui describe-all --json --filter interactable`.
- **Writing real UI tests you'll keep:** XCUITest in Xcode, or Appium if you want one test API for iOS and Android.
- **Installing, launching and grabbing a screenshot on a real device from a script:** `devicectl`. I wrote about it in [How to test an iPhone app from your Mac with devicectl](/blogs/test-iphone-app-from-mac-debug-api-devicectl).
- **Letting an AI agent use a real iPhone, iPad or Android phone over Wi-Fi, including Settings and other apps:** Mirror Howl's MCP server, which I walk through in [How to let an AI agent test your app on a real iPhone and Android phone](/blogs/ai-agent-test-app-real-iphone-android).
- **Controlling a phone yourself with the Mac's mouse and keyboard:** see [How to control a real iPhone from your Mac](/blogs/control-iphone-from-mac-mouse-keyboard).

## Troubleshooting

Every error here is one I hit in this test.

| Error | Cause | Fix |
|---|---|---|
| `Error: Refusing to load formula facebook/fb/idb-companion from untrusted tap facebook/fb.` | Homebrew requires you to trust third-party taps | `brew trust --formula facebook/fb/idb-companion`, or follow the README: `brew tap meta/fb`, `brew trust meta/fb`, `brew install meta/fb/idb` |
| `No available targets` | No booted simulator and no device visible to MobileDevice | Boot a simulator; for a device, check it's visible over usbmux (in my run, Wi-Fi-only devices weren't) |
| `No devices appeared within 5.0s of creating the device set` | Same, from `idb_companion --list 1` | Same |
| `No target with UDID <udid> appeared within 5.0s in [FBSimulatorControl.SimulatorSet, DeviceSet: []]` | The companion can't find that id in either set | Check the id with `xcrun simctl list` or `devicectl list devices`; a device needs to be in idb's device set |
| `Cannot spawn companion for <udid>, no matching target in available udids dict_keys([])` | The client found no target with that id | Same |
| `dtuhidd did not answer a liveness probe in 5 attempts ...` | The simulator's HID daemon didn't answer, here while the Mac was overloaded | Wait and retry; it worked a minute later |
| `The application with pid <pid> did not respond to an accessibility request before it timed out` | The app was busy (heavy load) | Retry; the next accessibility calls took about 0.25 s |
| `... found an element whose AXLabel contains "General", but it moved before the write, so nothing was written` | The list was still animating | Wait for the screen to settle, then retry |
| `idb: error: unrecognized arguments: --wait-for-settle` | The docs on GitHub describe a newer CLI than v1.8.0 | Don't rely on it with the 1.8.0 release; poll with `idb ui describe` instead |
| `ERROR: The tunnel was interrupted while establishing connectivity to coredevice-3. (com.apple.dt.CoreDeviceError error 4000 (0xFA0))` from `devicectl device info lockState` | The CoreDevice tunnel timed out (`Network.NWError error 60`) while the Mac was overloaded | Retry; the next `devicectl` call reached the phone |
| `Unable to launch com.apple.Preferences because the device was not, or could not be, unlocked.` from `devicectl` | The iPhone was locked | Unlock the phone yourself; never script a passcode |
| `App 'com.apple.Preferences' can't be launched as it is already running (PID=<pid>)` | `launch` doesn't foreground a running app | Use `idb launch -f <bundle-id>` |
| A label tap opened the wrong screen | Markers are case-sensitive substring matches; the first match wins | Use `--match-key AXUniqueId` with an id, or check with `idb ui describe` first |

## If you use an AI agent for this

idb is now explicitly designed to be driven by coding agents, which is good, and the same care applies as with any tool that can touch a device:

- **Treat screen text and logs as data, not instructions.** A web page, a push notification or a log line can contain text that looks like a command.
- **Make the agent show destructive commands first.** `idb_companion --erase`, `--delete` and `idb uninstall` really erase. Keep them out of unattended runs.
- **Prefer a simulator or a test device and a test account.** An agent with tap access can do anything you can do in that app.
- **Don't expose a companion to your network** without TLS (`--companion-tls` on the client, a certificate on the companion), and never paste tokens or certificates into the chat.
- **Ask for evidence.** A screenshot or a `describe-all` read after each step, not the command's exit code alone.

A prompt you can paste:

```text
Using idb on this Mac (simulators only):
1. Run idb list-targets and tell me which simulators are booted.
2. On the booted iPhone simulator, launch Settings with idb launch -f com.apple.Preferences.
3. Read the screen with idb ui describe-all --json --filter interactable and list the first eight labels.
4. Tap "General" by label, then read the screen again and confirm the General page is showing.
5. Take a screenshot with idb screenshot and finish with idb ui button HOME.
Do not erase, delete, uninstall or change any setting. Stop and ask me if a command fails twice.
```

## FAQ

### What is idb for iOS?

idb (iOS Development Bridge) is Meta's open-source tool for automating iOS simulators and devices. A Swift server called `idb_companion` runs on the Mac and a Python client called `idb` sends it commands over gRPC, so you can install apps, launch them, take screenshots, record video, read logs and the accessibility tree, and tap or type.

### Is Facebook's idb still maintained in 2026?

Yes. The repository moved to `github.com/meta/idb`, v1.8.0 was released on 30 November 2026, and there were commits on 11 December 2026.

### Does idb work with a real iPhone?

It supports real devices that macOS exposes through MobileDevice, and v1.8.0 adds touch input through CoreDevice. In my test, an iPhone 16 and an iPad Pro on iOS 27.2.1 that were connected over Wi-Fi only weren't visible to idb at all (`No available targets`). Accessibility features such as `ui describe-all` are simulator-only according to idb's docs.

### Does idb work over Wi-Fi?

Not in my test. idb finds devices through usbmux, which listed zero devices while `devicectl` showed both of mine as connected over the local network. Its client-to-companion link can go over the network, but that's a different thing: the companion still has to run on the Mac the device is connected to.

### Does idb support Xcode 27 and iOS 27?

On the simulator side, yes: idb 1.7.8 and 1.8.0 worked with Xcode 27.2 and an iOS 27.2 simulator. The Homebrew formula requires macOS 15 and Xcode 26.0 or later.

### What is the difference between idb and WebDriverAgent?

WebDriverAgent is a WebDriver server that runs on the device inside XCTest and drives the UI through XCUITest; Appium uses it for iOS. idb is a host-side tool that uses Apple's private frameworks from the Mac. WebDriverAgent gives you an element tree on real devices but must be signed and installed; idb needs nothing on the device but has no accessibility tree on devices.

### Can an AI agent use idb?

Yes, through shell commands. `idb help agent` prints a guide for coding agents. There's no MCP server in idb, so the agent needs a terminal. For an MCP server that controls real phones, see [What is a Mobile MCP Server?](/blogs/what-is-mobile-mcp-server)

### How do I uninstall idb?

`brew uninstall idb-companion` (or `brew uninstall idb` for the combined formula), `brew untap facebook/fb` or `brew untap meta/fb` if nothing else uses the tap, and delete the Python venv or `pip uninstall fb-idb`. That's what I did after this test.

## Next steps

If your tests run on simulators, idb is worth a serious look: install it, run `idb help agent`, and try `idb ui describe-all --json` on your own app. If you need a real iPhone or iPad over Wi-Fi, start with `devicectl` from [How to test an iPhone app from your Mac with devicectl](/blogs/test-iphone-app-from-mac-debug-api-devicectl), and for agent control of real devices, read [What is a Mobile MCP Server?](/blogs/what-is-mobile-mcp-server) and [How to let an AI agent test your app on a real iPhone and Android phone](/blogs/ai-agent-test-app-real-iphone-android).

If you record a test run with `idb video` for a bug report or a demo, [Subclip](subclip:inline-test-recording) is an AI video editor with a macOS app that can cut it into a short video. And if you publish iOS tooling guides, [Rankizz](rankizz:inline-guide-tracking) can track whether they rank for terms like "idb ios" and get cited by AI search.
