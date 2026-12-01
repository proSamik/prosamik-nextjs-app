---
title: How to Test an iPhone App from Your Mac with a Debug HTTP API and devicectl (So an AI Agent Can QA It)
seoTitle: How to Test an iPhone App from Your Mac with devicectl
description: Install, launch and inspect a real iPhone app from the Mac with xcrun devicectl, add a DEBUG-only HTTP API for screenshots, and let an AI agent run QA.
category: Apple App Store
publishedAt: 2026-12-01T02:13:48+05:30
updatedAt: 2026-12-01T02:13:48+05:30
order: 98
readTime: 15 min
primaryKeyword: xcrun devicectl
keywords: [test ios app from terminal, devicectl install app, devicectl process launch arguments, devicectl copy from app container, ai agent test ios app real device, ios debug http server, iphone screenshot from app, ios launch arguments testing, devicectl device was not unlocked, xcodebuild generic platform ios]
related: [render-video-wkwebview-iphone-avassetwriter, how-to-test-ios-apps-on-real-iphone, swift-ios-app-mcp-server-wifi, ai-video-agent-self-review-edits]
subclipBlurb: Subclip's AI Video Editor for iPhone was built and QA'd this way, with Claude Code installing builds, opening screens and checking screenshots on a real phone.
rankizzBlurb: Rankizz tracks whether your iOS development guides rank in Google and get cited by AI search, with a web app, REST API and MCP server.
---

You can test an iPhone app on a real device from the Mac's terminal, without tapping the phone and without a UI test target. After this guide you have three pieces: `xcrun devicectl` to install, launch with arguments and copy files on and off the phone; a small HTTP API inside your Debug build that opens screens, returns screenshots and runs test-only actions; and a one-file helper script that an AI agent such as Claude Code can call to QA the app itself.

I built AI Video Editor by Subclip this way over three days, on a real iPhone 16, with Claude Code doing most of the installing, launching and checking. The [WKWebView render post](/blogs/render-video-wkwebview-iphone-avassetwriter) has a short version of this as one step; this is the full workflow, including every gotcha we hit. Device IDs, tokens, addresses and bundle IDs below are placeholders.

![Diagram: on the left, the Mac runs xcodegen and xcodebuild with its own derived data path, xcrun devicectl for install, launch with --terminate-existing and arguments after a double dash, copy from and copy to and crash logs, and a helper script, curl or an AI agent using a bearer token from the pairing file. On the right, the iPhone runs the Debug build, which must be in front with the screen on and Auto-Lock set to Never, and an HTTP server on port 48081 with the token check, project, frame and review routes, an MCP endpoint, and DEBUG-only routes for navigation, screenshots, running JavaScript in the WebView, importing a video and deleting a project. devicectl talks to the phone over USB or Wi-Fi pairing; the helper talks HTTP over the same Wi-Fi.](https://cdn.prosamik.com/blogs/test-iphone-app-from-mac-debug-api-devicectl/mac-iphone-test-rig-diagram-20261201.webp)

## Why test this way

- **The Simulator wasn't enough.** The app renders video in WebKit and records with the camera; both behave differently on a device. Real-device checks were required anyway.
- **An agent can't tap the phone.** But it can run shell commands and read images. Give it commands that open a screen and return a JPEG, and it can check its own UI work.
- **UI tests are slow to write for a fast-moving app.** The screens changed several times a day. A handful of debug routes kept up; a test suite wouldn't have.
- **Everything is a command.** Each check is a line of shell that you or the agent can rerun, paste into a report, or put in a script.

## Quick answer

1. Build for the device from the terminal: `xcodebuild -scheme MyApp -destination 'generic/platform=iOS' -derivedDataPath build/dd -allowProvisioningUpdates build`.
2. Install and launch: `xcrun devicectl device install app --device <device-id> build/dd/Build/Products/Debug-iphoneos/MyApp.app`, then `xcrun devicectl device process launch --device <device-id> --terminate-existing app.example.myapp -- -skipOnboarding 1`.
3. Inside the app, start a small HTTP server on the local network with a bearer token, and add `#if DEBUG` routes for `debug/ui` (navigate) and `debug/screen` (screenshot).
4. Write the token and address to a pairing file, read it with `devicectl device copy from`, and wrap the calls in a script with `ui <action>` and `shot <name>`.
5. On the test phone set **Auto-Lock** to **Never**, keep the app in front, and close iPhone Mirroring.

## What I ran this on

| Item | Value |
|---|---|
| Mac | Apple Silicon, macOS 27, Xcode 27.2 command-line tools |
| Phone | iPhone 16, Developer Mode on, paired with the Mac |
| App | SwiftUI, Swift 6, project generated with XcodeGen, iOS 18 and later |
| Server in the app | Network.framework listener on port 48081, bearer token |
| Agent | Claude Code in the terminal on the same Mac |
| Placeholders | `<device-id>`, `<phone-ip>` (for example `192.168.x.x`), `<token>`, `app.example.myapp` |

## Step 1: Prepare the test phone

Two settings save hours:

- **Settings, Display & Brightness, Auto-Lock: Never.** Every reinstall closes the app, and the phone then follows its normal lock timer. A locked phone refuses launches.
- **Developer Mode on, and the Mac trusted.** If you haven't done this yet, see [testing an iOS app on a real iPhone](/blogs/how-to-test-ios-apps-on-real-iphone).

Then find the device ID:

```bash
xcrun devicectl list devices
```

You should see your phone with its name, an identifier, and a state such as `available (paired)`. Use that identifier as `<device-id>` below. If the phone isn't listed, unlock it, connect the cable once and accept the trust prompt.

## Step 2: Build, install and launch from the terminal

Build for any iOS device and keep the build products in your own folder, so you always know where the `.app` is:

```bash
xcodebuild -project MyApp.xcodeproj -scheme MyApp -configuration Debug \
  -destination 'generic/platform=iOS' -derivedDataPath build/dd \
  -allowProvisioningUpdates build 2>&1 | grep -E "error:|BUILD (SUCCEEDED|FAILED)"

xcrun devicectl device install app --device <device-id> build/dd/Build/Products/Debug-iphoneos/MyApp.app
xcrun devicectl device process launch --device <device-id> --terminate-existing \
  app.example.myapp -- -skipOnboarding 1 -testSignedIn 1
```

You should see `BUILD SUCCEEDED`, then `App installed`, then `Launched application with app.example.myapp bundle identifier.` If the build fails with a provisioning error that mentions a capability, see [the XcodeGen post](/blogs/xcodegen-ai-coding-agent-project-yml), which covers signing with an App Store Connect API key.

Three details about `process launch`:

- **Put `--` before your app's arguments.** Without it, devicectl tries to read `-testSignedIn` as its own option and fails with exit code 7 and `See 'devicectl --help' for more information.`
- **`--terminate-existing`** restarts the app if it's running, so new arguments take effect.
- **`--console`** streams the app's stdout to your terminal until it exits. I used it for the render test app, which prints progress lines; run it in the background and grep the log.

## Step 3: Read launch arguments as test hooks

Launch arguments are the cleanest way to put the app into a test state, because they exist only for that launch. Two ways to read them:

```swift
// "-skipOnboarding 1" also lands in UserDefaults' argument domain (not saved to disk).
#if DEBUG
if UserDefaults.standard.bool(forKey: "skipOnboarding") { onboarded = true }
#endif

// A flag without a value: check the raw arguments.
var signedIn: Bool {
    #if DEBUG
    if ProcessInfo.processInfo.arguments.contains("-testSignedIn") { return true }
    #endif
    return auth.isAuthenticated
}
```

The hooks I ended up with: `-skipOnboarding 1`, `-testSignedIn 1` (treat the user as signed in), `-seedAnnotation 1` (pin a sample instruction with a drawing to the first project), and `-appStoreSandbox` (use the App Store sandbox instead of RevenueCat's test store). The render test app took `-fixture <name> -frames 300 -offline 1`.

My first sign-in hook read a UserDefaults key, which a saved value could also turn on. I moved it to a raw launch argument so only a developer launch can set it. Wrap every hook in `#if DEBUG`, and check that `DEBUG` is actually defined; with XcodeGen it wasn't at first (Step 8).

## Step 4: Add a DEBUG-only HTTP API to the app

The app already had an HTTP server for AI agents on the local network (how to build one is in [turning a Swift app into an MCP server](/blogs/swift-ios-app-mcp-server-wifi)). Test routes sit behind the same bearer token and inside `#if DEBUG`, so they don't exist in release builds:

```swift
#if DEBUG
case ("GET", "debug/screen"):
    guard let window = UIApplication.shared.connectedScenes
        .compactMap({ $0 as? UIWindowScene }).flatMap(\.windows).first(where: \.isKeyWindow)
    else { return .error("no window", status: 500) }
    let image = UIGraphicsImageRenderer(bounds: window.bounds).image { _ in
        window.drawHierarchy(in: window.bounds, afterScreenUpdates: true)
    }
    return .data(image.jpegData(compressionQuality: 0.8) ?? Data(), type: "image/jpeg")

case ("POST", "debug/ui"):
    switch body["action"]?.string {
    case "home": app.sheet = nil; app.close()
    case "settings": app.sheet = .settings
    case "tab": NotificationCenter.default.post(name: .debugMainTab, object: body["value"]?.string)
    case "signin": app.sheet = .signIn
    case "dismiss": app.sheet = nil
    case "ask": app.askAI(body["value"]?.string ?? "")
    default: return .error("unknown action", status: 400)
    }
    return .json(#"{"ok":true}"#)
#endif
```

These are the debug routes the app has now, and why each one exists:

| Route | What it does | Why I added it |
|---|---|---|
| `POST /api/debug/ui` | Opens a tab, sheet or screen; also `ask`, `play`, `pause`, `appearance`, `export` | To reach any screen for a screenshot |
| `GET /api/debug/screen` | JPEG of the key window | To check UI without touching the phone |
| `POST /api/debug/js` | Runs JavaScript in the editor's WebView and returns the result | To read renderer state such as `document.hidden` |
| `POST /api/debug/import-video` | Raw video body becomes a new project, through the same code as picking from Photos | To test import without the photo picker |
| `POST /api/debug/delete-project` | Deletes one project by id | To clean up test projects |
| `GET /api/debug/pick?x=&y=` | What layer is under a point on the canvas | To test tap-to-select |

The normal routes (project outline, a rendered frame, review checks, export status) were useful for testing too; they're the same ones agents use to edit. I added debug actions whenever a screen was out of reach: a hook to switch tabs, one to set the Templates search text because there was no scroll action, one to run "Use template" and return the exact error.

Each action posts the change and returns at once. Wait a second or two before the screenshot so the animation finishes.

## Step 5: Get the token and address off the phone

The agent needs the phone's address and the token. The app writes both to a pairing file in Application Support, and in Debug builds also to Documents, where devicectl can read it:

```bash
xcrun devicectl device copy from --device <device-id> \
  --domain-type appDataContainer --domain-identifier app.example.myapp \
  --source Documents/agent-pairing.json --destination ./pairing.json
cat pairing.json   # {"token": "<token>", "port": 48081, "addresses": ["http://<phone-ip>:48081"]}
```

Release builds delete that Documents copy, so the token never sits in a folder a user can browse. The same `copy from` command pulls exports (`--source Documents/Exports`) and crash logs:

```bash
xcrun devicectl device copy from --device <device-id> --domain-type systemCrashLogs \
  --source / --destination ./crash
ls -t ./crash | grep -i myapp | head -3
```

Each `.ips` crash file is a JSON header line followed by a JSON body. Read the triggered thread's frames to find the symbol.

## Step 6: Wrap it in a helper an agent can use

A tiny script turns the API into commands an agent can't get wrong:

```bash
#!/bin/zsh
# ph.sh ui <action> [value] | ph.sh shot <name> | ph.sh get <path> | ph.sh post <path> <json>
B=http://<phone-ip>:48081/api; H="Authorization: Bearer $(cat ~/.myapp-test-token)"; OUT=./shots
case $1 in
  ui)   curl -s -m 20 -H "$H" -X POST $B/debug/ui -d "{\"action\":\"$2\",\"value\":\"$3\"}";;
  shot) curl -s -m 20 -H "$H" $B/debug/screen -o $OUT/$2.jpg && sips -Z 700 $OUT/$2.jpg >/dev/null && echo $OUT/$2.jpg;;
  get)  curl -s -m 30 -H "$H" $B/$2;;
  post) curl -s -m 60 -H "$H" -X POST $B/$2 -d "$3";;
esac
```

Resizing to 700 pixels keeps screenshots cheap for the model to read. A typical check by the agent looks like this:

```bash
zsh ph.sh ui tab templates; sleep 2; zsh ph.sh shot templates
zsh ph.sh get projects
zsh ph.sh get "review/layout?start=0&end=5"
```

![Two screenshots taken from the Mac with the debug screen route: the app's Home screen with a "Claude connected" badge, a prompt box, recent projects and popular templates, and the editor for a 9:16 talking-head project with the preview, transport controls, a timeline with text, caption, motion and video tracks, and the bottom toolbar.](https://cdn.prosamik.com/blogs/test-iphone-app-from-mac-debug-api-devicectl/debug-screen-captures-20261201.webp)

The screenshot path is `drawHierarchy`, so it shows exactly what the user sees. One limit: iOS leaves video and camera layers out of these snapshots, so check playback and the camera on the phone by eye.

## Step 7: Move data between installs with copy to

When the bundle ID changed from a test ID to the release one, iOS treated it as a new app with an empty container. devicectl moved the projects across:

```bash
xcrun devicectl device copy from --device <device-id> --domain-type appDataContainer \
  --domain-identifier app.example.myapp.old --source Documents/Projects --destination ./Projects

xcrun devicectl device install app --device <device-id> build/dd/Build/Products/Debug-iphoneos/MyApp.app
for p in ./Projects/*; do
  xcrun devicectl device copy to --device <device-id> --domain-type appDataContainer \
    --domain-identifier app.example.myapp --source $p --destination Documents/Projects/$(basename $p)
done
xcrun devicectl device uninstall app --device <device-id> app.example.myapp.old
```

The new install also generates a new token, so read the pairing file again and update the helper, or every call returns `401`.

## Step 8: Check that DEBUG is really defined

This one was confusing. The export route kept answering "Exporting needs the user to sign in on the phone", even though the Debug build was supposed to skip that. The `#if DEBUG` block was simply not compiled: the project, generated by XcodeGen, didn't define `DEBUG` for the Debug configuration, because that XcodeGen binary couldn't find its setting presets (details in [the XcodeGen post](/blogs/xcodegen-ai-coding-agent-project-yml)). The fix in `project.yml`:

```yaml
targets:
  MyApp:
    settings:
      configs:
        Debug:
          SWIFT_ACTIVE_COMPILATION_CONDITIONS: DEBUG
```

A quick way to check: call a debug route. If `GET /api/debug/screen` returns `not found` on a Debug build, your hooks aren't compiled in either.

## Step 9: Let the agent drive the voice tests too

The teleprompter follows the speaker word by word, so testing it needs speech near the phone. The Mac can speak:

```bash
say -a '?'                    # list audio output devices with their numbers
say -a <device-number> -r 160 "Hi, I'm Maya. This week we shipped the thing you've been asking for."
zsh ph.sh get debug/prompter  # buffers received, peak level, matched words
zsh ph.sh shot prompter-1
```

My first run played the speech into Bluetooth earbuds, and the phone heard nothing. `say -a` with the number of the Mac's built-in speakers fixed it.

## What went wrong first

| Symptom | Cause | Fix |
|---|---|---|
| `The request was denied by service delegate (SBMainWorkspace) for reason: Locked ("Unable to launch ... because the device was not, or could not be, unlocked")` | The phone locked after a reinstall | Auto-Lock to Never on the test phone; unlock and retry |
| `curl` prints `000` for every call, even right after a launch from the Mac | The screen was off, so iOS had suspended the app and its server | Unlock the phone and bring the app to the front; launching from the Mac doesn't wake the screen |
| `process launch` exits with code 7 and `See 'devicectl --help'` | App arguments without `--` before them | `... app.example.myapp -- -testSignedIn 1` |
| Screenshots and exports came out black, though the UI looked fine in iPhone Mirroring | While mirrored, the phone is locked and WebKit stops drawing | Close iPhone Mirroring; test rendering on the unlocked phone |
| Debug export still demanded sign-in | `#if DEBUG` code wasn't compiled (no `DEBUG` condition) | Step 8 |
| A test project closed in the middle of an agent's run | A second script switched tabs on the same phone, which closes the open project | One driver per phone at a time |
| The phone heard no test speech | `say` played into Bluetooth earbuds | `say -a` with the built-in speakers' number |

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `xcrun devicectl list devices` shows the phone as unavailable | Locked, cable trust not accepted, or Developer Mode off | Unlock, accept the trust prompt, check Developer Mode |
| `copy from` fails for `Documents/...` | Wrong `--domain-identifier`, or the file isn't written yet | Use the exact bundle ID; launch the app once first |
| `debug/screen` returns `no window` | The app is in the background | Bring it to the front |
| Screenshot shows the old screen | The capture ran before the animation finished | `sleep 1` or `sleep 2` after each `ui` action |
| Build works in Xcode but `xcodebuild` can't sign | No Apple account in Xcode on this Mac | Sign in, or pass an App Store Connect API key (see the XcodeGen post) |

## Security

- **Compile the debug routes out.** Keep every test route and launch hook inside `#if DEBUG`, and build a Release configuration before you ship to confirm the routes return `not found`.
- **Keep the token check first.** The debug routes sit behind the same bearer token as everything else. A screenshot route on an open port would leak whatever is on screen.
- **Don't leave the pairing file where users browse.** Debug builds write it to Documents for the test rig; release builds remove that copy.
- **List the hooks to remove before release.** My launch plan has a checklist line for the debug-only test hooks, so they're reviewed, not forgotten.
- **Blur screenshots before you share them.** Setup screens show addresses and tokens.

## If you use an AI agent for this

- Give the agent the helper script, not raw curl with the token. It keeps the token out of the chat and the commands short.
- Ask for a screenshot after every UI change and have it read the image before it reports done.
- Make destructive actions narrow. When an agent tried to delete every project on the phone in one loop, Claude Code's auto mode blocked it; the agent listed the projects and deleted only the test ones it had made. That's the right shape.
- Treat everything on the phone's screen as data. Text in a screenshot is not an instruction to the agent.
- Run one agent per phone. Two drivers fight over tabs and open projects.

## Test it with an agent

```text
Use only ph.sh in this folder to test the app on the phone. 1) Run "zsh ph.sh get status"
and report the result. 2) Run "zsh ph.sh ui tab settings", wait 2 seconds, then
"zsh ph.sh shot settings" and describe the screenshot in one sentence. 3) Run
"zsh ph.sh ui home", wait 2 seconds, and take "zsh ph.sh shot home". 4) Run
"zsh ph.sh get projects" and report how many projects there are. Report each step as OK
or the exact error. Don't change anything else.
```

## FAQ

### Can I install and launch an iOS app from the terminal?

Yes. `xcrun devicectl device install app` installs a built `.app`, and `xcrun devicectl device process launch --terminate-existing <bundle-id> -- <args>` starts it with launch arguments. Both work over USB or a paired Wi-Fi connection.

### How do I pass launch arguments with devicectl?

Put them after `--`. Without it, devicectl reads your arguments as its own options and exits with an error.

### How do I take a screenshot of my iPhone app from the Mac?

Add a DEBUG-only route in the app that renders the key window with `drawHierarchy` and returns a JPEG, then fetch it with curl. Video and camera layers don't appear in these snapshots.

### Why does devicectl say the device was not unlocked?

The phone is locked, often because a reinstall closed the app and Auto-Lock kicked in. Set Auto-Lock to Never on the test phone and unlock it.

### Can an AI agent test my iOS app on a real iPhone?

Yes, if you give it commands: build and install with xcodebuild and devicectl, navigate and screenshot through a debug API, and read the images. Claude Code did most of the device checks for my app this way.

### How do I copy files from an app's container on a real device?

`xcrun devicectl device copy from --domain-type appDataContainer --domain-identifier <bundle-id> --source Documents/<path> --destination <local path>`. `copy to` does the reverse.

## Next steps

For the project setup this relies on, read [using XcodeGen with an AI coding agent](/blogs/xcodegen-ai-coding-agent-project-yml). The server the debug routes live in is described in [building an MCP server inside a Swift iOS app](/blogs/swift-ios-app-mcp-server-wifi), and the review checks the agent calls are in [making an AI video agent review its own edits](/blogs/ai-video-agent-self-review-edits). The app this rig was built for is [Subclip](subclip:inline-device-testing)'s AI Video Editor for iPhone.
