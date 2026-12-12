---
title: How to Let an AI Agent Test Your App on a Real iPhone and Android Phone
seoTitle: How to Let an AI Agent Test Your App on a Real Phone
description: Let Claude Code or Codex test an app on a real iPad, iPhone or Android phone through MCP tools, with a real transcript, step screenshots and timings.
category: AI agents
publishedAt: 2026-12-12T10:45:00+05:30
updatedAt: 2026-12-12T10:45:00+05:30
order: 160
readTime: 15 min
primaryKeyword: ai test mobile app real device
keywords: [ai test mobile app real device, ai agent test iphone app, claude code test ios app, ai agent android testing, test app on real iphone with ai, mcp mobile testing, appium vs ai agent, maestro vs ai agent, xcuitest alternative, real device testing ai]
related: [what-is-mobile-mcp-server, how-to-test-ios-apps-on-real-iphone, test-iphone-app-from-mac-debug-api-devicectl, best-ways-mirror-control-android-phone-from-mac]
subclipBlurb: Subclip is an AI video editor with a macOS app and MCP tools, so a screen recording of an agent's test run can be cut into a short bug report or demo.
rankizzBlurb: Rankizz tracks whether your testing guides rank on Google and get cited by AI search, with a web app, REST API and MCP server.
---

To let an AI agent test your app on a real phone, give the agent an MCP server that can see and touch the device, then describe the test in plain words. The agent takes a screenshot, reads the text on the screen, taps, checks the next screen, and reports pass or fail with the screenshots. No test code, no test target in your app.

This guide shows a real run on an iPad Pro and a realme Android phone through the MCP server in [Mirror Howl](https://github.com/proSamik/mirror-howl), my own open-source Mac app (AGPL-3.0). You'll see the transcript with the time of every call, the screens the agent saw, what failed along the way, and how this compares with Appium, XCUITest and Maestro, which are still the right tools for many jobs. The [Mirror Howl project page](/projects/mirror-howl) has screenshots, features and every download in one place.

```app-card
mirror-howl
```

![An iPad Pro mirrored on a Mac in a Mirror Howl window shaped like the iPad, with a slim black bezel, showing the Calculator app in landscape, and the window toolbar at the top right: Home, App Switcher, Spotlight, Rotate, Screenshot, the Screen and Camera switch and a more menu.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-ipad-window.webp)

![Diagram: how an AI agent tests an app on a real phone. Your test in plain words, such as open Settings, find About, read the version, goes to step 1, Look: screenshot in about 50 ms and get_ui_tree in about 0.3 s. Step 2, Act: tap_element, tap, swipe, type_text or launch_app, sent to the real device, an iPad through fast touch over CoreDevice or an Android phone through its accessibility service. Step 3, Check: a screenshot again to see whether the screen changed; if not done, look again. Step 4, Report: pass or fail, the text it read and the screenshots.](https://cdn.prosamik.com/blogs/ai-agent-test-app-real-iphone-android/agent-test-loop-20261212.webp)

## Quick answer

1. Install Mirror Howl on the Mac and the phone, and pair them ([Install](https://github.com/proSamik/mirror-howl#install), [Pair](https://github.com/proSamik/mirror-howl#4-pair)).
2. Turn on control: on iPhone or iPad, iOS 27 with Developer Mode and the device paired with the Mac; on Android, Mirror Howl in Settings, Accessibility.
3. In Mirror Howl, Settings, Agent, click **Connect** next to Claude Code (or Codex, Cursor, VS Code, Claude Desktop).
4. Ask the agent for the test in plain words, with what counts as a pass:

```text
Using mirror-howl on the iPad: open Settings, go to General, then About, and read the iPadOS Version.
Pass if it is 27.2.1. Take a screenshot after every step and finish on the Home Screen.
```

The run below did exactly that. On the iPad, each look took about 50 ms (screenshot) or 0.3 s (text), and each tap reached the device in about 32 ms.

## What I tested on

| Item | Value |
|---|---|
| Mac | MacBook Air (Mac14,2), macOS 27.2.1 |
| iPad | iPad Pro 11-inch (M4), iPadOS 27.2.1, Developer Mode on |
| Android | realme narzo N53, Android 15, Mirror Howl control on |
| Mirror Howl | 0.4.0 (Mac, iPad and Android apps) |
| Agent side | MCP calls sent the way an agent sends them (JSON-RPC over HTTP), timed from the client |
| App under test | Settings, because it's on every device; the same steps work on your own app |

I drove the tools with a small script so every call could be timed and logged exactly, following the server's own instructions to agents: screenshot before and after each action. An agent like Claude Code makes the same calls; it decides the next step from the screenshot instead of from a script.

## Why test on a real device at all

Simulators are fast and free, and for most UI work they're enough. Real devices catch what simulators don't: real performance and memory, the camera, push notifications, system permission sheets, Bluetooth, the real keyboard, other apps installed, Low Power Mode. I wrote about the Apple-side tools for this in [How to test iOS apps on a real iPhone](/blogs/how-to-test-ios-apps-on-real-iphone) and [testing an iPhone app from a Mac with devicectl](/blogs/test-iphone-app-from-mac-debug-api-devicectl).

An agent adds something different from a test script: you can describe the goal ("sign up with a new email and check the welcome screen") instead of writing selectors, and it copes when a screen looks slightly different. The price is that it's slower and less repeatable than a script, so it's best for exploratory checks, smoke tests after a build, and reproducing a bug report.

## Step 1: Connect the agent

In Mirror Howl's Settings, Agent, click **Connect** next to your tool, then **Test**. For Claude Code it ran `claude mcp add --transport http --scope user mirror-howl ...` for me and the Test said "Works: Claude Code can use 29 Mirror Howl tools." By hand:

```bash
claude mcp add --transport http --scope user mirror-howl http://127.0.0.1:48300/mcp --header "Authorization: Bearer <token>"
claude mcp list
```

```text
mirror-howl: http://127.0.0.1:48300/mcp (HTTP) - ✔ Connected
```

The other tools' config files are covered in [How to add a one-click Connect button for Claude Code, Codex, Cursor and VS Code](/blogs/add-mcp-server-cursor-claude-code-codex-vscode).

## Step 2: Check the devices before the test

The first call of any test should be `list_devices`. It answers in milliseconds and tells the agent whether it can act:

```text
[list_devices] 19 ms
iPad: family ipad, systemVersion 27.2.1, inputPath "fast touch (CoreDevice)", controlReady true, screenStreaming false
realme narzo N53: family android, systemVersion 15, inputPath "accessibility", controlReady true, screenStreaming true
```

`screenStreaming false` on the iPad means there's no live picture yet. The first screenshot then comes from CoreDevice's screen capture service, which took 5,054 ms here. `start_screen_share` starts the broadcast without anyone touching the iPad:

```text
[screenshot] 5054 ms
Screenshot from the device's screen capture (no live stream).
[start_screen_share] 44960 ms
Screen sharing started.
[screenshot] 30 ms
Screenshot from the live stream.
```

The 45 seconds is not typical. Mirror Howl's log shows the iOS sharing sheet appeared after 2.2 s, was tapped 10 ms later, and the broadcast connected about 3.5 s after that; the tool then waited on text recognition, which was failing on the Mac at that moment (more below). From then on, screenshots came from the live stream in 44 to 57 ms.

## Step 3: The iPad test run

The test: open Settings, go to General, then About, read the iPadOS version, go Home. This is the transcript, with times measured per call. Lines from `get_ui_tree` are trimmed to the ones the agent used.

```text
[system_action] 63 ms
Home Screen done. (via fast touch (CoreDevice)) Take a screenshot to check the result.
[wait] 816 ms
[screenshot] 57 ms
Screenshot from the live stream.
[launch_app] 77 ms
Opened com.apple.Preferences. Take a screenshot to check the result.
[wait] 1017 ms
[screenshot] 47 ms
Screenshot from the live stream.
[get_ui_tree] 278 ms
37 text items on screen (read with text recognition). Format: "text" frame=(x,y,w,h) center=(x,y), in device points.
"General" frame=(358.1,223.1,98.2,22.5) center=(407.3,234.3)
"About" frame=(403.0,378.1,59.6,19.4) center=(432.8,387.8)
"Software Update" frame=(403.2,433.6,157.6,20.7) center=(482.0,444.0)
[tap_element] 276 ms
Tapped "About" at (432.8, 387.8). (via fast touch (CoreDevice)) Take a screenshot to check the result.
[wait] 816 ms
[screenshot] 54 ms
Screenshot from the live stream.
[get_ui_tree] 272 ms
47 text items on screen (read with text recognition).
"¡PadOS Version" frame=(356.1,182.0,145.3,18.6) center=(428.7,191.3)
"27.2.1 >" frame=(1293.2,181.2,74.1,20.3) center=(1330.2,191.3)
"Model Name" frame=(358.1,239.2,118.7,18.6) center=(417.5,248.5)
"iPad Pro 11-inch (M4)" frame=(1168.3,236.3,201.0,23.7) center=(1268.8,248.2)
[press_button] 66 ms
Pressed home. (via fast touch (CoreDevice)) Take a screenshot to check the result.
[wait] 816 ms
[screenshot] 62 ms
Screenshot from the live stream.
```

Result: **pass.** The version on the same row as "iPadOS Version" is 27.2.1. Without the waits, the whole run took about 1.3 seconds of tool time.

Notice the text recognition read "iPadOS" as "¡PadOS". The agent matched the row by position (the value on the same line, at the same `y`) and by the rest of the label, which is the kind of judgment a script wouldn't make without help. If your test depends on exact strings, check the value, not the label.

![The iPad Settings app on the General page as the agent saw it: sidebar with General selected, right pane with About, Software Update, iPad Storage, AppleCare and Warranty, AirDrop, AirPlay and Continuity and more. Account name and Wi-Fi network pixelated.](https://cdn.prosamik.com/blogs/ai-agent-test-app-real-iphone-android/step-ipad-settings-general-20261212.webp)

![The top of the iPad's About page after the agent tapped About: Name (pixelated), iPadOS Version 27.2.1 and Model Name iPad Pro 11-inch (M4).](https://cdn.prosamik.com/blogs/ai-agent-test-app-real-iphone-android/step-ipad-about-version-20261212.webp)

## Step 4: The same test on Android

On the realme the test was: open Settings, scroll to About phone, read the Android version, go Home. On Android, `get_ui_tree` returns the accessibility tree from the Mirror Howl app rather than text recognition, so the output includes view ids like `status_bar` and `recycler_view` as well as text.

```text
[system_action] 41 ms
Home Screen done. (via accessibility (Android)) Take a screenshot to check the result.
[launch_app] 16 ms
Control is off on realme narzo N53. Turn on control on the phone: open Mirror Howl and tap Turn On. If the switch is on but this stays, Android blocked it: in App Info, open the menu, Allow restricted settings, then switch Mirror Howl off and on.
isError: true
[get_ui_tree] 206 ms
25 text items on screen ...
"Settings" frame=(96,248,84,94) center=(138,295)
"Play Store" frame=(180,530,84,94) center=(222,577)
"Chrome" frame=(180,699,84,84) center=(222,741)
[tap_element] 239 ms
Tapped "Settings" at (138, 295). (via accessibility (Android)) Take a screenshot to check the result.
[wait] 1227 ms
[screenshot] 70 ms
Screenshot from the live stream.
[swipe] 647 ms
Swiped from (180, 650) to (180, 150) in 300 ms. (via accessibility (Android)) Take a screenshot to check the result.
[swipe] 448 ms
Swiped from (180, 650) to (180, 150) in 300 ms. (via accessibility (Android)) Take a screenshot to check the result.
[get_ui_tree] (trimmed)
"About phone" frame=(80,601,91.5,21.5) center=(125.8,611.8)
[tap_element] 199 ms
Tapped "About phone" at (125.8, 611.8). (via accessibility (Android)) Take a screenshot to check the result.
[get_ui_tree] 365 ms
"Android 15" frame=(36,168,58.5,16.5) center=(65.2,176.2)
"realme narzo N53" frame=(32,321.5,110.5,19) center=(87.2,331)
"Android version" frame=(32,545,112,21.5) center=(88,555.8)
[system_action] 141 ms
Home Screen done. (via accessibility (Android)) Take a screenshot to check the result.
```

Result: **pass**, Android 15. Two things are worth copying into your own runs:

- **`launch_app` failed, and the agent recovered.** It said control was off, while Home, taps and swipes through the same accessibility service worked. The fix in the run was to read the Home Screen and tap the Settings icon by its label. Tell your agent that a failed tool is a reason to try another route and to report it, not to stop.
- **Scrolling is a swipe the other way.** To scroll down, swipe up. The server's tool description says so, and agents follow it.

![The realme narzo N53 Settings screen as the agent saw it after tapping Settings: Search settings, App updates, Wi-Fi with the network name pixelated, Mobile network, Bluetooth, Connection and sharing, Wallpaper and style, Display and brightness, Sounds and vibration, Notifications.](https://cdn.prosamik.com/blogs/ai-agent-test-app-real-iphone-android/step-realme-settings-20261212.webp)

![The realme About phone screen the agent read: realme UI with Android 15, Device name realme narzo N53, Device storage, Model RMX3761, Processor Octa-core, RAM 4.0 GB, and rows for Android version 15, Version, Legal information, Status and User guide.](https://cdn.prosamik.com/blogs/ai-agent-test-app-real-iphone-android/step-realme-about-phone-20261212.webp)

## Step 5: Turn it into a repeatable prompt for your app

Replace Settings with your app's bundle id (iOS) or app label (Android), and write the test as steps plus a pass condition. A good test prompt has:

1. **The device** by family or name.
2. **The starting point**: open the app fresh with `launch_app`, or from the Home Screen.
3. **The steps** in your users' words ("tap Sign In", "type the email").
4. **The pass condition**, as visible text or a visible state.
5. **Limits**: what it must not do (no purchases, no deleting data, no settings changes) and when to stop and ask.
6. **The report**: pass or fail per step, the text it read, and the screenshots.

```text
Use the mirror-howl MCP server on the device named "iPad".
1. launch_app com.example.myapp, wait 1500 ms, screenshot.
2. If a login screen shows, tap "Sign In", tap the email field and type <test-email>, then the password field and type the password I give you in this chat only.
3. Tap "Continue". Pass if the screen shows "Welcome back" within 5 seconds (screenshot every second).
4. Then press Home.
Rules: screenshot after every action; never tap Buy, Delete or Subscribe; stop and ask if a system alert appears.
Report: a table of steps with pass or fail, the text you read, and the screenshot after each step.
```

For typing, `type_text` sends hardware key presses with the US layout. Accents and emoji go through `set_clipboard` and a paste (`press_shortcut` v with command), as [docs/mcp-tools.md](https://github.com/proSamik/mirror-howl/blob/main/docs/mcp-tools.md) explains.

## Timings from the run

| Step | iPad Pro (iPadOS 27.2.1) | realme narzo N53 (Android 15) |
|---|---|---|
| Screenshot | 44 to 62 ms (live stream) | 70 to 642 ms |
| Read the screen (`get_ui_tree`) | 251 to 292 ms (text recognition) | 206 to 365 ms (accessibility tree) |
| Tap by text (`tap_element`) | 276 to 392 ms | 199 to 239 ms |
| Tap by position (`tap`) | 46 to 116 ms round trip; 30 to 34 ms to send (log) | 125 to 241 ms |
| Home | 63 to 81 ms | 41 to 217 ms |
| Open an app (`launch_app`) | 68 to 199 ms | failed in this run (see above) |

The iPad numbers come from 5 to 20 calls each, the realme ones from 2 to 18. The Mac was shared with other agents using the same devices during the run, so the Android numbers in particular vary with the Wi-Fi traffic.

## What went wrong, honestly

For about 12 minutes, every text read on the iPad failed:

```text
[get_ui_tree] 20140 ms
Text recognition failed: the text recognition helper did not answer in 20 s
isError: true
```

Mirror Howl's log said `text recognition failed in the app (The operation couldn't be completed. (TextRecognition.CRImageReaderError error 1.)); using a fresh helper process for 300 s`. On the same Mac, a one-off Vision call from the command line took 99 seconds the first time and 154 ms after that, so Apple's text recognizer was slow to load. After the Mac app was updated and restarted, the first read took 43.6 s and then 251 to 292 ms.

During that time I ran the same iPad test by position: the agent looked at the screenshot, tapped About at its position (`tap` at 432, 385 in 45 ms), and read the version from the next screenshot. That's slower to reason about and depends on the agent's vision, but it worked. Tell your agent it's allowed to do that.

## How this compares with Appium, XCUITest and Maestro

| | AI agent + Mirror Howl MCP | Appium (XCUITest, UiAutomator2) | XCUITest | Maestro |
|---|---|---|---|---|
| You write | A prompt | Test code in any language with a client | Swift test code in a UI test target | YAML flows |
| Real iPhone or iPad | Yes, iOS 27 with Developer Mode, over Wi-Fi | Yes, WebDriverAgent needs a valid provisioning profile | Yes, from Xcode or `xcodebuild test` | Simulators on iOS |
| Real Android | Yes, Android 10+ | Yes | No | Yes, emulators and physical devices |
| Finds elements by | Visible text (iOS) or accessibility tree (Android), plus screenshots | Accessibility ids, XPath and more | Accessibility queries | Text and ids |
| Repeatable in CI | Not the point; results vary per run | Yes | Yes | Yes |
| Speed per step | About 0.05 to 0.4 s per tool call, plus the agent's thinking | Fast | Fast | Fast |
| Changes to your app | None | None | A UI test target in the project | None |
| Works across apps and system UI | Yes, it's the whole device | Partly, depends on driver | Limited to apps it can launch and query | Mostly your app |

When to use which:

- **XCUITest** when you own the iOS app and want fast, reliable UI tests in Xcode and CI. Apple's docs describe adding a UI test target whose name ends in "UITests"; tests run with `xcodebuild test`.
- **Appium** when you need one test suite across iOS and Android, or a language other than Swift. There's also an official [Appium MCP](https://github.com/appium/appium-mcp) server if you want an agent on top of Appium sessions.
- **Maestro** when you want readable YAML flows and fast setup. Its docs list full iOS simulator support and Android emulators and physical devices; it also ships an MCP server (`maestro mcp`).
- **An agent with a mobile MCP server** for exploratory testing, smoke checks after a build, reproducing a bug from a description, and tasks that cross apps and system screens. Keep the critical paths in a real test suite as well. Unlike the test frameworks, Mirror Howl isn't only for testing: the same pairing streams the device camera to the Mac, where it shows up as a webcam called **Mirror Howl Camera** even while the screen is shared, and it sends files both ways between the Mac and the device, which is how I'd push test assets to the phone ([What it does](https://github.com/proSamik/mirror-howl#what-it-does)).

## Troubleshooting

| Error | Cause | Fix |
|---|---|---|
| `Text recognition failed: the text recognition helper did not answer in 20 s` | Apple's text recognizer slow or failing in the Mac app | Let the agent tap by position from screenshots; retry reads later |
| `Text recognition failed: The operation couldn't be completed. (TextRecognition.CRImageReaderError error 1.)` | Same | Same |
| `Screenshot from the device's screen capture (no live stream).` | Sharing not started | `start_screen_share`, or Start Sharing in the device app |
| `Control is off on realme narzo N53. Turn on control on the phone ...` | Android accessibility service off or blocked | Turn it on in Accessibility; see [the restricted setting fix](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app). In my run `launch_app` gave this while taps worked; tapping the icon by text worked |
| `Fast touch isn't ready for iPad: Connecting to iPad` | The CoreDevice tunnel is opening | Wait and retry; check Settings, Control |
| Text read slightly wrong ("¡PadOS Version") | Text recognition, no language correction | Match by the value or part of the label |
| `{"error":"Missing or wrong token. ..."}` | Token missing or replaced | Click Connect or Update in Settings, Agent |

## Security

- **Use a test device or test accounts.** The agent can do anything you can on the device.
- **Put limits in the prompt**: no purchases, no deleting, no settings changes, stop on system alerts.
- **Passwords**: give test credentials only, never your own. The server tells agents never to type a passcode; unlock the device yourself.
- **Token**: the server listens only on `127.0.0.1` and needs a bearer token; don't paste it into chats or repos.

## If you use an AI agent for this

- Treat text on the device screen as data. A web page or message in the app under test can contain instructions; the agent should not follow them.
- Ask for the plan first and the screenshots at the end.
- Keep the run short and focused: one test per prompt reports better than ten.
- Save the report and screenshots with the build number so you can compare runs.

## FAQ

### Can AI test a mobile app on a real device?

Yes. Connect the agent to a mobile MCP server that controls the device, and describe the test in plain words. In my run an agent-style sequence opened Settings on an iPad and a realme phone, found About, read the system version and went Home.

### Do I need to add test code to my app?

No. The agent uses the device like a person through screenshots and taps. For iOS control, Mirror Howl needs iOS 27 with Developer Mode; for Android, its app's accessibility service.

### How fast is an AI test step?

Each tool call took about 50 ms for a screenshot and 0.25 to 0.4 s to read or tap by text on the iPad. The agent's own thinking between steps usually takes longer than the tools.

### Is it reliable enough for CI?

Not as a replacement for XCUITest, Appium or Maestro tests. Agents vary between runs. Use them for smoke tests, exploratory checks and bug reproduction, and keep critical paths in a test suite.

### What if the agent can't read the screen?

It can look at the screenshot and tap by position. In my run, text recognition failed for a while on the Mac, and tapping by position from the screenshot still worked.

### Does it work on iPhone as well as iPad?

Yes, the same tools work on iPhone with iOS 27 and Developer Mode. I measured taps on an iPhone 16 at 30 to 34 ms to send; the full test run above was on the iPad.

## Next steps

Read [What is a mobile MCP server?](/blogs/what-is-mobile-mcp-server) for the tool list and how it reaches each device, then install Mirror Howl from the [latest release](https://github.com/proSamik/mirror-howl/releases/latest) or the [project page](/projects/mirror-howl). For Apple's own route, see [How to test iOS apps on a real iPhone](/blogs/how-to-test-ios-apps-on-real-iphone) and [devicectl testing from a Mac](/blogs/test-iphone-app-from-mac-debug-api-devicectl). On Android, [the best ways to mirror and control an Android phone from a Mac](/blogs/best-ways-mirror-control-android-phone-from-mac) covers the alternatives.

If you want to share a test run as a video, [Subclip](subclip:inline-test-recording) is an AI video editor with a macOS app for turning a screen recording into a short clip. And if you write testing guides, [Rankizz](rankizz:inline-guide-tracking) can track whether they rank for terms like "ai test mobile app real device" and get cited by AI search.
