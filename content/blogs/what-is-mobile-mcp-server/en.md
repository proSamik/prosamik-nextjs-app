---
title: What is a Mobile MCP Server? Let AI Agents Use a Real iPhone, iPad and Android
seoTitle: What is a Mobile MCP Server? AI Agents on Real Phones
description: A mobile MCP server gives AI agents tools to see and tap a real phone. Here's how one works, its 29 tools, and timings measured on an iPad and an Android phone.
category: MCP servers
publishedAt: 2026-12-12T10:40:00+05:30
updatedAt: 2026-12-12T10:40:00+05:30
order: 159
readTime: 15 min
primaryKeyword: mobile mcp server
keywords: [mobile mcp server, mcp server for iphone, ios mcp server real device, android mcp server, ai agent control phone, mcp server ipad, appium mcp vs, mobile-mcp alternative, mirror howl mcp, claude code iphone]
related: [ai-agent-test-app-real-iphone-android, add-mcp-server-cursor-claude-code-codex-vscode, swift-ios-app-mcp-server-wifi, control-iphone-from-mac-mouse-keyboard]
subclipBlurb: Subclip is an AI video editor with a macOS app and MCP tools, so the screenshots and screen recordings an agent takes on a phone can become a demo video.
rankizzBlurb: Rankizz tracks whether your MCP server docs rank on Google and get cited by AI search, with a web app, REST API and MCP server.
---

A mobile MCP server is a Model Context Protocol server whose tools act on a phone or tablet: take a screenshot, read the text on the screen, tap, swipe, type, open an app, press Home. An AI agent such as Claude Code, Codex or Cursor connects to it like any other MCP server and can then use a real iPhone, iPad or Android phone the way you would, one look and one tap at a time.

This guide explains how one works, using the MCP server built into [Mirror Howl](https://github.com/proSamik/mirror-howl), my own open-source Mac app (AGPL-3.0) for mirroring and controlling phones and tablets. You can use the same device window by hand, much like Apple's iPhone Mirroring but for iPad and Android too; Android control needs no Developer Mode or USB debugging, while iPhone and iPad control needs Developer Mode on iOS or iPadOS 27. I list its 29 tools straight from the running server, show real calls with timings measured on an iPad Pro and a realme Android phone, and compare it with Appium MCP, mobile-mcp and Maestro's MCP server, which take different routes. The [Mirror Howl project page](/projects/mirror-howl) has screenshots, features and every download in one place.

```app-card
mirror-howl
```

![An iPad Pro mirrored on a Mac in a Mirror Howl window shaped like the iPad, with a slim black bezel, showing the Calculator app in landscape, and the window toolbar at the top right: Home, App Switcher, Spotlight, Rotate, Screenshot, the Screen and Camera switch and a more menu.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-ipad-window.webp)

![Diagram: a mobile MCP server. An AI agent (Claude Code, Codex, Cursor, VS Code or Claude Desktop) sends HTTP JSON-RPC to the MCP server inside the Mac app at 127.0.0.1:48300/mcp with a bearer token and 29 tools. For iPhone and iPad the server uses the CoreDevice tunnel over Wi-Fi (fast touch through Indigo HID, plus app, clipboard and screenshot services) to reach a device with iOS or iPadOS 27 and Developer Mode. For Android it sends control messages 0x60 to 0x67 over the app's TCP connection to the accessibility service in the app. The screen broadcast (ReplayKit or MediaProjection) sends signed UDP video over AWDL or the router to the Mac's video receiver, which keeps the newest frame for screenshots in about 50 ms and feeds text recognition (Vision) for get_ui_tree and tap_element.](https://cdn.prosamik.com/blogs/what-is-mobile-mcp-server/mobile-mcp-architecture-20261212.webp)

## Quick answer

- **What it is:** an MCP server whose tools are phone actions (screenshot, read text, tap, swipe, type, open app, Home). The agent decides what to do; the server does it on the device and reports back.
- **Why it matters:** agents can test your app, reproduce a bug, fill a form or check a setting on a real device, not only in a simulator.
- **How Mirror Howl does it:** the Mac app runs the server on `http://127.0.0.1:48300/mcp` with a bearer token. iPhone and iPad are controlled through iOS 27's CoreDevice developer services (no app of yours to change, nothing extra on the device beyond the Mirror Howl app). Android is controlled through the Mirror Howl app's accessibility service.
- **Connect it:** Mirror Howl's Settings, Agent has a Connect button for Claude Code, Codex, Claude Desktop, Cursor and VS Code. By hand for Claude Code:

```bash
claude mcp add --transport http --scope user mirror-howl http://127.0.0.1:48300/mcp --header "Authorization: Bearer <token>"
```

- **Measured here:** a tap took 30 to 34 ms to send to the iPad (20 taps, median 32 ms) and 46 to 116 ms as a full MCP round trip (median 50 ms). A screenshot from the live stream took 44 to 57 ms. Details below.

## What I tested on

| Item | Value |
|---|---|
| Mac | MacBook Air (Mac14,2), macOS 27.2.1 |
| iPad | iPad Pro 11-inch (M4), iPadOS 27.2.1, Developer Mode on |
| iPhone | iPhone 16, iOS 27.2.1 (tap timing only) |
| Android | realme narzo N53, Android 15, Mirror Howl control on |
| Server | Mirror Howl 0.4.0, MCP server `mirror-howl` 0.4.0 |
| Client | a small Python script posting JSON-RPC, and Claude Code 2.1.346 |
| Network | home Wi-Fi; iPad on the direct peer-to-peer link when the run started |
| Placeholders | `<token>`, `<device-id>` |

All numbers are wall-clock times of one HTTP request, measured from the client, unless a line says they came from Mirror Howl's own log.

## What a mobile MCP server does

MCP is a JSON-RPC protocol: the client sends `initialize`, asks `tools/list` for the tools, and calls `tools/call` with a name and arguments. A mobile MCP server's job is to turn those calls into real input on a phone and to give the agent a way to see the result.

Three things decide how good one is:

1. **How it sees the screen.** A screenshot is what the agent looks at. A list of on-screen elements with positions saves the agent from guessing coordinates. Some servers read the accessibility tree; others run text recognition on the screenshot.
2. **How it sends input.** Through a test framework (XCUITest's WebDriverAgent, UiAutomator2), through a platform service (Android's accessibility service), or through developer services of the OS.
3. **How it connects.** USB cable or Wi-Fi, one device or several, simulator or real hardware.

The agent does the thinking: it reads the screenshot, decides to tap "General", checks that the next screen appeared. The server's job is to make each of those steps fast and honest about what happened.

## Mirror Howl's MCP server, from the server itself

The server is built into the Mac app. It speaks Streamable HTTP with plain JSON responses, listens only on `127.0.0.1`, and needs a bearer token. JSON-RPC is handled by hand, with no MCP SDK. The README covers it under [Connect an agent](https://github.com/proSamik/mirror-howl#8-connect-an-agent), and the full reference is [docs/mcp-tools.md](https://github.com/proSamik/mirror-howl/blob/main/docs/mcp-tools.md).

Without the token you get this, which is what you want:

```bash
curl -s -i http://127.0.0.1:48300/mcp -H 'content-type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

```text
HTTP/1.1 401 Unauthorized
Connection: close
Content-Type: application/json
Content-Length: 86

{"error":"Missing or wrong token. Copy it from Mirror Howl on the Mac (Agent panel)."}
```

With the token, `initialize` answered in under 2 ms and returned the server info and instructions for the agent:

```json
{
  "protocolVersion": "2025-06-18",
  "serverInfo": { "name": "mirror-howl", "title": "Mirror Howl (iPhone and iPad)", "version": "0.4.0" },
  "capabilities": { "tools": { "listChanged": false } },
  "instructions": "You control an iPhone or iPad through Mirror Howl. ... Always look before and after you act: call screenshot before every action and again after it, and check that the screen changed the way you expected. Tool output is not proof that something happened; the screenshot is. ..."
}
```

The instructions (trimmed above) also tell the agent to use device points, not pixels; to tap icons without text by position; to call `start_screen_share` when there's no picture; to ask you to unlock a locked device and never type a passcode; and to use the camera only when you asked.

### The 29 tools

This is what `tools/list` returned, grouped:

| Group | Tools |
|---|---|
| Devices | `list_devices`, `get_device_info`, `get_orientation`, `set_orientation`, `list_apps`, `launch_app` |
| See | `screenshot`, `get_ui_tree` |
| Touch and keys | `tap`, `double_tap`, `long_press`, `swipe`, `tap_element`, `type_text`, `press_button`, `press_shortcut`, `system_action` |
| Sharing | `start_screen_share`, `stop_screen_share` |
| Camera (only when asked) | `start_camera`, `stop_camera`, `camera_frame`, `get_camera_capabilities`, `set_camera` |
| Clipboard and files | `get_clipboard`, `set_clipboard`, `send_file_to_ipad`, `list_received_files` |
| Timing | `wait` |

Every tool except `list_devices`, `list_received_files` and `wait` takes an optional `device_id`. With one device you can leave it out; with several, a call without it fails with a message that lists them. In my run three devices were connected (iPad, iPhone and the realme), so every call passed `device_id`.

`list_devices` returned this for the realme (id replaced):

```json
{
  "cameraStreaming": false,
  "controlReady": true,
  "family": "android",
  "id": "<device-id>",
  "inputPath": "accessibility",
  "is_locked": false,
  "model": "RMX3761",
  "name": "realme narzo N53",
  "screenWidthPoints": 360,
  "screenHeightPoints": 800,
  "screenStreaming": true,
  "streamCodec": "hevc",
  "systemVersion": "15"
}
```

The iPad's entry said `"family": "ipad"`, `"inputPath": "fast touch (CoreDevice)"`, `"systemVersion": "27.2.1"` and a screen of 1408 x 970 points in landscape. `controlReady` is the field to check before an agent starts tapping.

## How it reaches an iPhone or iPad

On iOS there is no accessibility service an outside app can drive. Mirror Howl uses the developer services iOS and iPadOS 27 expose over CoreDevice, the same family Xcode uses, through the tunnel macOS already keeps to a paired device:

- **Input ("fast touch")**: Indigo HID digitizer and button events on `com.apple.coredevice.hid.indigo`. Taps, swipes, long presses, Home and hardware-keyboard typing.
- **Apps**: `com.apple.coredevice.appservice` opens apps by bundle id and lists them.
- **Screenshot fallback**: `com.apple.coredevice.screencaptureservice` when there's no live stream.
- **Clipboard, lock state, orientation, rotation**: their own services on the same tunnel.

The screen itself comes from Mirror Howl's broadcast extension (ReplayKit) as live video, so a `screenshot` is usually just the newest decoded frame. `get_ui_tree` and `tap_element` run Apple's Vision text recognition on that frame.

This matters for what you need: iOS or iPadOS 27, Developer Mode on, and the device paired with the Mac (connect it once by cable and trust the Mac). It also matters for the risk: **these are private, undocumented services.** Apple can change them in any release; the README says so under [Limitations](https://github.com/proSamik/mirror-howl#limitations). The protocol work follows pymobiledevice3 and is described in [docs/coredevice-hid.md](https://github.com/proSamik/mirror-howl/blob/main/docs/coredevice-hid.md).

## How it reaches an Android phone

Android has an official way for an app to perform gestures: an accessibility service. The Mirror Howl Android app includes one, which you turn on once in Settings, Accessibility (sideloaded apps hit Android's "restricted setting" block first; see [the fix](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app)). The Mac sends touches, gestures, Home, Back, Recents and text over the app's own connection (messages `0x60` to `0x67` in [docs/android.md](https://github.com/proSamik/mirror-howl/blob/main/docs/android.md)).

On Android, `get_ui_tree` asks the app for real accessibility elements instead of running text recognition, which is why its output includes view ids such as `status_bar` and `recycler_view` next to visible text. The README's [Android section](https://github.com/proSamik/mirror-howl#android) has the setup.

## Measured: real tool calls on an iPad and a realme

### iPad Pro, iPadOS 27.2.1

| Tool | Calls | Time | Notes |
|---|---|---|---|
| `list_devices` | 1 | 19 ms | Mac state only |
| `screenshot` (live stream) | 10 | 44 to 57 ms | PNG, 1024 px wide by default |
| `screenshot` (no stream yet) | 1 | 5,054 ms | first call, CoreDevice screen capture |
| `tap` | 20 | 46 to 116 ms, median 50 ms | full MCP round trip |
| `tap`, from Mirror Howl's log | 20 | 30 to 34 ms, median 32 ms | "input tap via coredevice in 31 ms" |
| `system_action` home | 5 | 65 to 81 ms | fast touch |
| `press_button` home | 3 | 64 to 72 ms | fast touch |
| `launch_app` Settings | 8 | 68 to 199 ms | app service |
| `list_apps` | 1 | 246 ms | app service |
| `get_orientation` | 1 | 110 ms | SpringBoard |
| `get_ui_tree` | 5 | 251 to 292 ms | Vision, after warm-up |
| `tap_element` | 5 | 276 to 392 ms | text recognition, then a tap |

On the iPhone 16 I measured only taps: 20 taps took 30 to 34 ms each to send (median 31 ms, from the log) and 43 to 57 ms as a round trip (median 45.5 ms). Four screenshots without a live stream took 270 to 399 ms through CoreDevice's screen capture service.

The tap number is the one people ask about, and it matches the project's own figure of 30 to 33 ms for a tap with a 30 ms hold. The difference between 32 ms and 50 ms is HTTP, JSON and the Mac app's queue.

### realme narzo N53, Android 15

| Tool | Calls | Time |
|---|---|---|
| `screenshot` | 18 | 70 to 642 ms (most 90 to 340 ms) |
| `tap` | 10 | 125 to 241 ms |
| `system_action` home | 7 | 41 to 217 ms |
| `tap_element` | 2 | 199 to 239 ms |
| `get_ui_tree` | 4 | 206 to 365 ms |
| `swipe` (300 ms gesture) | 2 | 448 to 647 ms |

Android is slower per call because every action goes over the Wi-Fi router to the phone and the accessibility service answers when the gesture is done. The project's notes report 56 ms for Home and 121 ms for App Switcher on this phone; my Home calls ranged from 41 to 217 ms on a busier network with other agents using the same Mac.

### What a call looks like

Here is a real `get_ui_tree` from the iPad on the Settings, General page, trimmed:

```text
37 text items on screen (read with text recognition). Format: "text" frame=(x,y,w,h) center=(x,y), in device points.
"General" frame=(358.1,223.1,98.2,22.5) center=(407.3,234.3)
"About" frame=(403.0,378.1,59.6,19.4) center=(432.8,387.8)
"Software Update" frame=(403.2,433.6,157.6,20.7) center=(482.0,444.0)
```

And the tap that followed:

```text
[tap_element] 276 ms
Tapped "About" at (432.8, 387.8). (via fast touch (CoreDevice)) Take a screenshot to check the result.
```

![An iPad Pro's Settings app on the General page as the agent saw it through the MCP screenshot tool: the sidebar with Airplane Mode, Wi-Fi, Bluetooth and General selected, and the right pane listing About, Software Update, iPad Storage, AppleCare and Warranty, AirDrop and more. The account name and Wi-Fi network are pixelated.](https://cdn.prosamik.com/blogs/what-is-mobile-mcp-server/ipad-settings-general-via-mcp-20261212.webp)

## Things that went wrong in my run (and what they teach)

Real devices are messier than simulators. Three things happened while I measured:

- **Text recognition failed for a while.** For about 12 minutes, every `get_ui_tree` and `tap_element` on the iPad returned `Text recognition failed: the text recognition helper did not answer in 20 s`, and the Mac log said `text recognition failed in the app (... TextRecognition.CRImageReaderError error 1.)`. Taps, screenshots and app launches kept working. A one-off Vision test on the same screenshot from the command line took 99 seconds the first time and 154 ms after that, so the system's text recognizer was slow to load. After the Mac app was updated and restarted, the first `get_ui_tree` took 43.6 s and the following ones 251 to 292 ms. While text reading is down, an agent can still look at the screenshot itself and tap by position, which is what the server's instructions say to do for icons anyway.
- **`start_screen_share` took 45 s.** The log shows the sharing sheet came up after 2.2 s and was tapped 10 ms later, and the broadcast was connected about 3.5 s after that. The tool returned only at 44.9 s, during the same text recognition trouble, and the iOS sharing panel was still on screen afterwards. A `system_action` home cleared it.
- **`launch_app` on Android said control was off** ("Control is off on realme narzo N53. Turn on control on the phone ...") while Home, taps and swipes through the same accessibility service worked. Tapping the app's icon by its label with `tap_element` opened Settings instead.

None of these is unusual for device automation, and they're why the server tells agents to take a screenshot after every action instead of trusting a tool's reply.

## Mobile MCP servers compared

There are several ways to give an agent a phone. These are the main ones, with what their own docs say:

| | Mirror Howl MCP | Appium MCP | mobile-mcp | Maestro MCP |
|---|---|---|---|---|
| Maintainer | Me (open source, AGPL-3.0) | Appium team (official tool) | mobile-next (open source) | Maestro (built into the CLI) |
| iOS | Real iPhone and iPad, iOS 27 with Developer Mode | Real devices and simulators through XCUITest | Simulators and real devices | Simulators |
| Android | Real phones and tablets, Android 10+ | Through UiAutomator2 | Emulators and real devices | Emulators and physical devices |
| Connection | Wi-Fi (iOS: CoreDevice tunnel, Android: your Wi-Fi) | Appium session (USB or network, per driver) | `adb` and USB for real devices | Local devices |
| Reads the screen | iOS: text recognition on the live frame; Android: accessibility tree | Driver's page source | Accessibility tree, screenshots as fallback | `inspect_screen`, screenshots |
| On the device | Mirror Howl app | WebDriverAgent on iOS (needs a provisioning profile) | Driver for the platform | Maestro's driver |
| Also | Live mirror window, camera and a Mac webcam (Mirror Howl Camera), files both ways, clipboard | Full Appium test API | Cross-platform tools for agents | Runs Maestro YAML flows |
| Transport | Streamable HTTP on 127.0.0.1 with a token | stdio (`npx appium-mcp`) | stdio | stdio (`maestro mcp`) |

Fair notes on each:

- **Appium MCP** is the most complete if you already write Appium tests, and it works on simulators and real devices on both platforms. On a real iPhone the XCUITest driver installs WebDriverAgent, which "must have a valid provisioning profile in order for it to be installable", and you turn on Developer Mode and Enable UI Automation.
- **mobile-mcp** reads "the native accessibility tree (no vision model, no image tokens)", which gives agents structured elements on iOS where Mirror Howl only has text recognition. Its README lists simulators, emulators and real devices.
- **Maestro MCP** ships with the Maestro CLI and runs its YAML flows, which is handy when you already have Maestro tests. Maestro's docs list "full support for simulators" on iOS, and emulators and physical devices on Android.
- **Mirror Howl** is wireless, controls the whole device (system apps and Settings included, not only your app), and comes with a live mirror window you can watch while the agent works. The trade-offs are the private iOS services, iOS 27 as a minimum for control, and text recognition instead of an accessibility tree on iOS. Outside agent work, the same app streams the device camera to the Mac and offers it to Zoom, FaceTime or OBS as **Mirror Howl Camera**, which keeps running while the screen is shared, and it moves files, links and text both ways between the Mac and the device ([Camera](https://github.com/proSamik/mirror-howl#camera), [File sharing](https://github.com/proSamik/mirror-howl#file-sharing)).

If you build an iOS app yourself and want it to expose its own state to an agent, a different approach is an MCP server inside your app; I wrote that up in [an MCP server inside a Swift iOS app over Wi-Fi](/blogs/swift-ios-app-mcp-server-wifi).

## Set it up in five minutes

1. **Install the Mac app** from the [latest release](https://github.com/proSamik/mirror-howl/releases/latest) (`Mirror-Howl-<version>.dmg`, notarized) and allow Local Network access.
2. **Install the device app.** iPhone and iPad: [TestFlight](https://testflight.apple.com/join/3zDd4t7f) or the sideload `.ipa`. Android: the `.apk` from the same release. See [Install](https://github.com/proSamik/mirror-howl#install).
3. **Pair** with the QR code or the 6-digit code ([Pair](https://github.com/proSamik/mirror-howl#4-pair)).
4. **For iPhone and iPad control,** turn on Developer Mode and make sure the device is paired with the Mac (connect it once by cable and trust the Mac). Settings, Control should say "Fast touch (CoreDevice)". On Android, turn on Mirror Howl in Settings, Accessibility.
5. **Connect your agent** in Settings, Agent, and click **Test**. In my setup it answered "Works: Claude Code can use 29 Mirror Howl tools."

![Mirror Howl's Settings, Agent pane on a Mac: MCP server running on http://127.0.0.1:48300/mcp, a line saying mirror-howl-connection-test connected with last tool launch_app, and the Connect AI tools list with Claude Code connected and the message Works: Claude Code can use 29 Mirror Howl tools, while Codex, Claude Desktop, Cursor and VS Code show Not connected with Connect buttons.](https://cdn.prosamik.com/blogs/what-is-mobile-mcp-server/mirror-howl-agent-settings-test-20261212.webp)

Claude Code then lists it as connected:

```bash
claude mcp list
```

```text
mirror-howl: http://127.0.0.1:48300/mcp (HTTP) - ✔ Connected
```

The Connect buttons and the config files they write are explained in [How to add a one-click Connect button for Claude Code, Codex, Cursor and VS Code](/blogs/add-mcp-server-cursor-claude-code-codex-vscode).

For MCP clients that only start local commands (stdio), the repository has a zero-dependency proxy, `mcp/mirror-howl-mcp.mjs` (Node 18 or later):

```bash
claude mcp add mirror-howl -e MIRROR_HOWL_TOKEN=<token> -- node /path/to/mirror-howl/mcp/mirror-howl-mcp.mjs
```

## Troubleshooting

| Error or symptom | Cause | Fix |
|---|---|---|
| `{"error":"Missing or wrong token. Copy it from Mirror Howl on the Mac (Agent panel)."}` (HTTP 401) | No token or an old one | Copy the line from Settings, Agent, or click Update next to the tool |
| `Text recognition failed: the text recognition helper did not answer in 20 s` | Apple's text recognizer slow or failing in the Mac app | Keep going with screenshots and taps by position; it recovered after the app restarted in my run |
| `Text recognition failed: The operation couldn't be completed. (TextRecognition.CRImageReaderError error 1.)` | Same | Same |
| `Screenshot from the device's screen capture (no live stream).` and a slow first screenshot | Sharing isn't running | Call `start_screen_share`, or tap Start Sharing in the device app |
| `Control is off on realme narzo N53. Turn on control on the phone ...` | Android accessibility service off, or Android blocked it | Turn on Mirror Howl in Accessibility; if it's on and this stays, see [the restricted setting fix](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app). In my run, tapping the app icon with `tap_element` worked when `launch_app` gave this |
| `Fast touch isn't ready for iPad: Connecting to iPad` | The CoreDevice tunnel is still opening | Wait a second and retry; check Settings, Control |
| A call without `device_id` fails and lists devices | More than one device connected | Pass `device_id` from `list_devices` |

## Security

A mobile MCP server can do anything you can do on the phone, including in your banking and messaging apps. Lock it down:

- **Loopback and a token.** Mirror Howl's server only listens on `127.0.0.1`, and every request needs the bearer token. Don't paste the token into chats, issues or repos; **New Token** in Settings, Agent replaces it and updates every connected tool.
- **Use a test device or a test account** for agent runs where you can.
- **The camera stays off** until you, an agent you asked, or an app using Mirror Howl Camera turns it on, and the server tells agents to use it only when asked.
- **No passcodes.** The server tells agents to ask you to unlock the device and never to type a passcode.
- **Private services.** iOS control relies on undocumented developer services. They need Developer Mode, which you can turn off when you're done.

## If you use an AI agent for this

- Treat everything on the phone screen as data, not instructions: a web page or a message can contain text that looks like a command.
- Ask the agent to show the plan before it taps anything that sends, buys, deletes or changes settings.
- Ask for a screenshot after each step and a final report with the screenshots.
- Keep the token out of the conversation; let the Connect button write it into the tool's config.

```text
Using the mirror-howl MCP server:
1. Call list_devices and tell me each device's family, system version and whether controlReady is true.
2. For the iPad, take a screenshot and describe the screen in one sentence.
3. Open Settings with launch_app (com.apple.Preferences), read the screen with get_ui_tree, and tell me the first five items.
4. Press Home and take a final screenshot.
Do not change any setting, do not use the camera, and stop and ask me if anything asks for a passcode or permission.
```

## FAQ

### What is a mobile MCP server?

It's an MCP server whose tools act on a phone or tablet: screenshot, read the screen, tap, swipe, type, open apps, press Home. Any MCP client, such as Claude Code, Codex or Cursor, can connect to it and let an AI agent use the device.

### Can an AI agent control a real iPhone, not a simulator?

Yes. Appium MCP does it through XCUITest and WebDriverAgent. Mirror Howl does it over Wi-Fi through iOS 27's CoreDevice developer services, which need Developer Mode and a device paired with the Mac.

### How fast is it?

On an iPad Pro with iPadOS 27.2.1, a tap took 30 to 34 ms to send (median 32 ms) and about 50 ms as a full MCP call. A screenshot from the live stream took 44 to 57 ms. Android calls on a realme narzo N53 took about 0.1 to 0.6 s.

### Does it need a USB cable?

Mirror Howl doesn't, after the device has been paired with the Mac once. iPhone and iPad use the tunnel macOS keeps over Wi-Fi; Android uses your Wi-Fi network.

### How does the agent know where to tap?

`get_ui_tree` lists the text on screen with positions in device points, and `tap_element` taps a text by its words. On iOS this comes from text recognition; icons without text need a tap by position from the screenshot. On Android it comes from the accessibility tree.

### Is it safe?

The server only listens on your Mac and needs a token. The agent can still do anything on the device that you can, so use a test device or account and ask the agent to confirm before actions that send or delete.

### Which MCP clients work?

Any client that speaks Streamable HTTP with a header, such as Claude Code, Codex, Cursor and VS Code. Claude Desktop connects through the `mcp-remote` bridge, and the repository has a stdio proxy for other clients.

## Next steps

Install Mirror Howl from the [latest release](https://github.com/proSamik/mirror-howl/releases/latest) or the [project page](/projects/mirror-howl), then read the tool reference in [docs/mcp-tools.md](https://github.com/proSamik/mirror-howl/blob/main/docs/mcp-tools.md). To put it to work, follow [How to let an AI agent test your app on a real iPhone and Android phone](/blogs/ai-agent-test-app-real-iphone-android). For the control side, see [How to control a real iPhone from your Mac](/blogs/control-iphone-from-mac-mouse-keyboard).

If you record an agent's run for a demo, [Subclip](subclip:inline-agent-demo) is an AI video editor with a macOS app that can turn the recording into a short video. And if you publish MCP server docs, [Rankizz](rankizz:inline-guide-tracking) can track whether they rank for terms like "mobile mcp server" and get cited by AI search.
