---
title: How to Use XcodeGen with an AI Coding Agent (project.yml, DEBUG Flags, Launch Arguments and Signing)
seoTitle: How to Use XcodeGen with an AI Coding Agent
description: Let Claude Code or Codex edit an iOS app with XcodeGen: project.yml, the missing DEBUG flag, entitlements, launch arguments and signing with an API key.
category: Apple App Store
publishedAt: 2026-12-01T02:13:54+05:30
updatedAt: 2026-12-01T02:13:54+05:30
order: 100
readTime: 13 min
primaryKeyword: xcodegen tutorial
keywords: [xcodegen debug flag, xcodegen project.yml example, swift_active_compilation_conditions xcodegen, xcodegen entitlements, xcodegen swift package, xcodebuild allowprovisioningupdates api key, claude code ios app, codex ios xcode project, xcodegen cannot find in scope, xcodebuild generic platform ios]
related: [test-iphone-app-from-mac-debug-api-devicectl, sign-in-with-apple-better-auth-ios-web, launch-ios-app-app-store-connect-api-agent, build-video-editor-app-iphone-swiftui]
subclipBlurb: Subclip's AI Video Editor for iPhone is generated from one project.yml, so Claude Code could add files, packages and capabilities without touching the Xcode project by hand.
rankizzBlurb: Rankizz tracks whether your iOS and Xcode guides rank in Google and get cited by AI search, with a web app, REST API and MCP server.
---

An AI coding agent edits text well and edits `project.pbxproj` badly. XcodeGen fixes that: the whole Xcode project is generated from a short `project.yml`, so the agent changes YAML and Swift files, runs `xcodegen generate`, and builds from the terminal. After this guide you have a working `project.yml` for a SwiftUI app with Swift packages, folder resources, entitlements and Info.plist keys, the one Debug setting XcodeGen won't add for you, and a build that signs itself with an App Store Connect API key when no one is signed in to Xcode.

This is the setup behind AI Video Editor by Subclip, which Claude Code built over three days. Every error below happened in that build. IDs and bundle names are placeholders.

![Diagram: project.yml (targets, packages, entitlements, Info.plist and the Debug SWIFT_ACTIVE_COMPILATION_CONDITIONS setting) goes into xcodegen generate, run after every new file or YAML change, which writes the .xcodeproj, generated output that is never edited by hand. xcodebuild builds it for generic/platform=iOS with its own derived data path, -allowProvisioningUpdates and an App Store Connect API key, and devicectl installs and launches it with arguments after a double dash. The agent edits only Swift sources and project.yml; a new file means regenerating, or the build says "cannot find X in scope".](https://cdn.prosamik.com/blogs/xcodegen-ai-coding-agent-project-yml/xcodegen-loop-diagram-20261201.webp)

## Why XcodeGen suits an agent

- **The project is readable.** The real app's `project.yml` is 84 lines. An agent can read all of it, and so can you when you review its change.
- **Changes are reviewable diffs.** Adding a capability is three lines of YAML, not a block of generated IDs in a `.pbxproj`.
- **No project-file merge noise.** Two agents adding files at the same time don't fight over the project file; both just regenerate.
- **One command recovers everything.** If the Xcode project gets into a strange state, regenerate it.

The trade-off: Xcode's UI is no longer the source of truth. A setting changed in Xcode's editor is lost on the next `xcodegen generate`. Tell the agent, and yourself, to change `project.yml` only.

## Quick answer

1. `brew install xcodegen`, write `project.yml` (example in Step 1), run `xcodegen generate`.
2. Check that `xcodegen generate` doesn't print `No "debug config" settings found`; if it does, add `SWIFT_ACTIVE_COMPILATION_CONDITIONS: DEBUG` under the Debug config yourself, or `#if DEBUG` code won't compile in.
3. Put entitlements and Info.plist keys in `project.yml` (`entitlements.properties`, `info.properties`).
4. Regenerate after every new Swift file, then build with `xcodebuild -destination 'generic/platform=iOS' -derivedDataPath <dir> -allowProvisioningUpdates`, adding `-authenticationKeyPath`, `-authenticationKeyID` and `-authenticationKeyIssuerID` if the Mac has no Apple account in Xcode.
5. Read test hooks from launch arguments inside `#if DEBUG`, and pass them with `devicectl ... -- -flag 1`.

## What I ran this on

| Item | Value |
|---|---|
| XcodeGen | 2.44.1, a standalone binary in `/usr/local/bin` (this matters, see Step 2) |
| Xcode | 27.2, command-line builds only for most of the work |
| App | SwiftUI, Swift 6, iOS 18 and later, iPhone and iPad |
| Packages | A local Swift package plus four remote ones (auth, analytics, ZIP, purchases) |
| Agent | Claude Code in the terminal |
| Placeholders | `app.example`, `MyApp`, `<team-id>`, `<asc-key-id>`, `<issuer-id>`, `<device-id>` |

## Step 1: Write the project.yml

This is a trimmed version of the real file. It covers the parts an app usually needs:

```yaml
name: MyApp
options:
  bundleIdPrefix: app.example
  deploymentTarget:
    iOS: "18.0"
settings:
  base:
    DEVELOPMENT_TEAM: <team-id>
    CODE_SIGN_STYLE: Automatic
    SWIFT_VERSION: "6.0"
    TARGETED_DEVICE_FAMILY: "1,2"        # iPhone and iPad
packages:
  MyCore:
    path: MyCore                          # local Swift package
  RevenueCat:
    url: https://github.com/RevenueCat/purchases-ios-spm.git
    from: 5.43.0
targets:
  MyApp:
    type: application
    platform: iOS
    sources:
      - path: Sources
      - path: Resources/web               # copied as a folder, not as loose files
        type: folder
        buildPhase: resources
    dependencies:
      - package: MyCore
      - package: RevenueCat
        product: RevenueCat
    entitlements:
      path: MyApp.entitlements
      properties:
        com.apple.developer.applesignin: [Default]
    info:
      path: Info.plist
      properties:
        CFBundleDisplayName: My App
        UILaunchScreen: {}
        ITSAppUsesNonExemptEncryption: false
        UISupportedInterfaceOrientations: [UIInterfaceOrientationPortrait]
        UISupportedInterfaceOrientations~ipad: [UIInterfaceOrientationPortrait, UIInterfaceOrientationPortraitUpsideDown, UIInterfaceOrientationLandscapeLeft, UIInterfaceOrientationLandscapeRight]
        NSAppTransportSecurity:
          NSAllowsLocalNetworking: true
        NSCameraUsageDescription: Record yourself with the teleprompter.
    settings:
      base:
        PRODUCT_BUNDLE_IDENTIFIER: app.example.myapp
        GENERATE_INFOPLIST_FILE: NO
        SWIFT_STRICT_CONCURRENCY: minimal
      configs:
        Debug:
          SWIFT_ACTIVE_COMPILATION_CONDITIONS: DEBUG
```

Then:

```bash
xcodegen generate
```

You should see `Created project at .../MyApp.xcodeproj` within a couple of seconds, and no `No "... config" settings found` lines after it (Step 2). XcodeGen writes the `.xcodeproj`, `Info.plist` and the `.entitlements` file from the YAML, so treat all three as generated. I still keep the generated project in git for convenience (the `.gitignore` says so in a comment), but nobody edits it by hand.

A few choices worth explaining:

- **`type: folder` for web assets.** The app ships a web renderer with nested folders. As a folder reference it keeps its paths; as plain sources every file would be flattened into the bundle.
- **iPad orientations.** With `TARGETED_DEVICE_FAMILY: "1,2"`, the iPad build needs all four orientations or the App Store upload is rejected. The iPhone can stay portrait only.
- **Usage descriptions live here.** Camera, microphone, photos, speech and local network texts are all `info.properties`, so a reviewer can read every permission string in one place.

## Step 2: Make DEBUG actually mean something

This was the most confusing bug of the build. My Debug build was supposed to skip the sign-in gate for exports, through code like this:

```swift
#if DEBUG
if ProcessInfo.processInfo.arguments.contains("-testSignedIn") { return true }
#endif
```

It never worked. The export route kept answering "Exporting needs the user to sign in on the phone". The reason: the generated Debug configuration didn't define the `DEBUG` compilation condition, so every `#if DEBUG` block was silently left out of the build.

XcodeGen normally adds `DEBUG` (and the other usual Debug defaults) from its built-in setting presets, which live in a `share/xcodegen` folder next to the binary. My `xcodegen` was a standalone binary copied to `/usr/local/bin` without that folder, so it couldn't find them. It does say so, in output that's easy to skim past:

```text
Created project at .../MyApp.xcodeproj
No "base" settings found
No "debug config" settings found
No "release config" settings found
No "iOS" settings found
```

I confirmed it while writing this: a minimal `project.yml` generated with that binary has zero `SWIFT_ACTIVE_COMPILATION_CONDITIONS` entries. Reinstalling XcodeGen with Homebrew, which installs the presets, is the clean fix. Setting the condition explicitly works with any install, and that's what the app does:

```yaml
    settings:
      configs:
        Debug:
          SWIFT_ACTIVE_COMPILATION_CONDITIONS: DEBUG
```

To check it, build Debug and call something that only exists under `#if DEBUG`. In my app that's a screenshot route; if it returns `not found`, the flag isn't set. The device test rig built on these routes is in [testing an iPhone app from the Mac with a debug API and devicectl](/blogs/test-iphone-app-from-mac-debug-api-devicectl).

## Step 3: Regenerate after every new file

XcodeGen scans `Sources/` when it generates. A file created after that is invisible to the build:

```text
/.../Sources/UI/EditorView.swift:125:25: error: cannot find 'CanvasOverlay' in scope
** BUILD FAILED **
```

`CanvasOverlay.swift` existed on disk. It just wasn't in the project yet. Run `xcodegen generate` and build again. Put this in the agent's instructions as a rule, because the error looks like a code bug and an agent will otherwise start "fixing" the call site:

```text
After creating, renaming or deleting any Swift file, or editing project.yml,
run `xcodegen generate` before building. Never edit the .xcodeproj directly.
```

## Step 4: Build from the terminal in a predictable place

Build for any iOS device, with your own derived data folder, and keep only the lines that matter:

```bash
xcodegen generate
xcodebuild -project MyApp.xcodeproj -scheme MyApp -configuration Debug \
  -destination 'generic/platform=iOS' -derivedDataPath build/dd \
  -allowProvisioningUpdates build 2>&1 | grep -E "error:|BUILD (SUCCEEDED|FAILED)" | sort -u
```

- **`generic/platform=iOS`** compiles for devices without needing a particular phone connected, which makes it a good compile-only check.
- **`-derivedDataPath`** puts the `.app` at a path you know (`build/dd/Build/Products/Debug-iphoneos/MyApp.app`), so install commands don't depend on Xcode's hashed folders. After the project moved to a new folder, builds went to a fresh derived data folder, so old build products couldn't mix in.
- **The grep** keeps hundreds of lines of build log out of the agent's context. The agent only needs errors and the verdict.

If the editor shows errors such as `No such module` while the terminal build succeeds, that's Xcode's index, not the build. It clears once packages resolve. Trust `BUILD SUCCEEDED`.

## Step 5: Watch for name clashes with SwiftUI

Generated projects don't change Swift's rules, but agents add many types quickly. My app had its own `TimelineView` (the editor timeline). When the agent later used SwiftUI's `TimelineView(.animation)` for an animation, the compiler picked the app's type:

```text
error: missing argument label 'model:' in call
error: missing arguments for parameters 'pps', 'onSelect', 'onAnnotation' in call
```

The fix was to qualify it:

```swift
SwiftUI.TimelineView(.animation) { context in
    // ...
}
```

Better still, avoid naming your own types after SwiftUI views (`TimelineView`, `Canvas`, `Layout`), because every new screen an agent writes can hit the same clash.

## Step 6: Add capabilities in YAML, then sign with an API key

Adding Sign in with Apple took three lines under `entitlements.properties`. The next build failed:

```text
error: No Accounts: Add a new account in Accounts settings.
error: Provisioning profile "iOS Team Provisioning Profile: *" doesn't include the com.apple.developer.applesignin entitlement.
```

The Mac had no Apple account in **Xcode, Settings, Accounts**, so Xcode fell back to the wildcard team profile, and wildcard profiles can't carry Sign in with Apple. Instead of signing in to Xcode, I let `xcodebuild` authenticate with the App Store Connect API key I already use for uploads:

```bash
xcodebuild -project MyApp.xcodeproj -scheme MyApp -configuration Debug \
  -destination 'generic/platform=iOS' -derivedDataPath build/dd -allowProvisioningUpdates \
  -authenticationKeyPath ~/.appstoreconnect/private_keys/AuthKey_<asc-key-id>.p8 \
  -authenticationKeyID <asc-key-id> -authenticationKeyIssuerID <issuer-id> build
```

You should see `BUILD SUCCEEDED`, and Xcode creates an app-specific profile with the capability. After that, every build in the session used the same three flags, kept in a shell variable so the agent didn't have to retype them. The Sign in with Apple side of this (App IDs, the key, the server) is in [setting up Sign in with Apple on one Better Auth server](/blogs/sign-in-with-apple-better-auth-ios-web), and creating the API key is in [automating App Store Connect with the API](/blogs/launch-ios-app-app-store-connect-api-agent).

Keep the `.p8` file outside the repo (mine is in `~/.appstoreconnect/private_keys/`) and ignore `*.p8`, `*.p12` and `*.mobileprovision` in `.gitignore`. Pass the key path to the agent; never paste the key's contents into the chat.

## Step 7: Use launch arguments for test hooks

Test states belong in launch arguments, which exist only for one launch and never ship. Read them inside `#if DEBUG`:

```swift
#if DEBUG
// "-skipOnboarding 1" also appears in UserDefaults' argument domain for this launch only.
if UserDefaults.standard.bool(forKey: "skipOnboarding") { onboarded = true }
#endif
```

Pass them from the terminal, after `--`:

```bash
xcrun devicectl device install app --device <device-id> build/dd/Build/Products/Debug-iphoneos/MyApp.app
xcrun devicectl device process launch --device <device-id> --terminate-existing \
  app.example.myapp -- -skipOnboarding 1 -testSignedIn 1
```

Without the `--`, devicectl reads `-skipOnboarding` as its own option and fails. For Xcode users, the same arguments go in the scheme. XcodeGen can generate scheme arguments too, but I kept them on the command line, where the agent sets them per test.

## Step 8: Put the loop in one script

The agent ran the same four commands dozens of times. A script makes the loop one line and makes failures obvious:

```bash
#!/bin/zsh
# dev.sh [launch args...]   regenerate, build, install and launch on the test phone
set -e
xcodegen generate >/dev/null
xcodebuild -project MyApp.xcodeproj -scheme MyApp -configuration Debug \
  -destination 'generic/platform=iOS' -derivedDataPath build/dd -allowProvisioningUpdates \
  $ASC_KEY_FLAGS build 2>&1 | grep -E "error:|BUILD (SUCCEEDED|FAILED)" | sort -u
xcrun devicectl device install app --device $TEST_DEVICE build/dd/Build/Products/Debug-iphoneos/MyApp.app >/dev/null
xcrun devicectl device process launch --device $TEST_DEVICE --terminate-existing app.example.myapp -- "$@"
```

Set `ASC_KEY_FLAGS` and `TEST_DEVICE` in your shell profile, not in the repo.

## What went wrong first

| Symptom | Cause | Fix |
|---|---|---|
| `#if DEBUG` hooks did nothing; Debug export still demanded sign-in | XcodeGen couldn't find its setting presets, so the Debug config had no `DEBUG` condition | `SWIFT_ACTIVE_COMPILATION_CONDITIONS: DEBUG` under `configs: Debug`, or reinstall XcodeGen with its presets |
| `cannot find 'CanvasOverlay' in scope` for a file that exists | New file, project not regenerated | `xcodegen generate` after every new file |
| `missing argument label 'model:' in call` on `TimelineView(.animation)` | The app's own `TimelineView` shadowed SwiftUI's | `SwiftUI.TimelineView`, or rename your type |
| `No Accounts` and `Provisioning profile "iOS Team Provisioning Profile: *" doesn't include the com.apple.developer.applesignin entitlement` | No Apple account in Xcode, so no app-specific profile | `-allowProvisioningUpdates` with an App Store Connect API key |
| Upload would be rejected for iPad | Universal app with portrait-only iPad orientations | All four `UISupportedInterfaceOrientations~ipad` values |
| Editor shows `No such module`, terminal build succeeds | Xcode's index hadn't resolved packages | Ignore; trust the build result |

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `xcodegen generate` prints `No "debug config" settings found` | The setting presets aren't installed next to the binary | Reinstall with Homebrew, or set Debug values such as `SWIFT_ACTIVE_COMPILATION_CONDITIONS` yourself |
| A setting you changed in Xcode disappeared | It was overwritten by `xcodegen generate` | Put it in `project.yml` |
| `Info.plist` keys you added by hand are gone | XcodeGen writes `Info.plist` from `info.properties` | Add keys in the YAML |
| Package not found after adding it to YAML | The target doesn't list it under `dependencies` | Add `- package: Name` (and `product:` if it has several) |
| Resources load from the wrong path at runtime | Added as sources, so the folder was flattened | `type: folder` with `buildPhase: resources` |
| Build is slow and logs flood the agent | Full log printed | Filter with grep for `error:` and `BUILD` |

## Security

- **Keep signing keys out of the repo and the chat.** The `.p8` path goes on the command line; the file stays in your home folder; `.gitignore` covers `*.p8`, `*.p12` and `*.mobileprovision`.
- **Compile test hooks out.** Every hook and debug route inside `#if DEBUG`, and confirm `DEBUG` is defined only for Debug. Build Release once before shipping and check that the hooks are gone.
- **Review YAML diffs.** A capability or a usage string changes what the app can do. They're short in YAML, so read them.
- **Don't put secrets in `info.properties`.** Everything there ends up in the app bundle, readable by anyone who downloads it. More in [keeping secrets out of an iOS app and AI coding sessions](/blogs/keep-secrets-out-of-ios-app-ai-coding-agents).

## If you use an AI agent for this

- Tell it: change `project.yml` and Swift files only, regenerate after file changes, never edit the `.xcodeproj`.
- Give it the build script, so its context sees two lines of output per build instead of hundreds.
- Let it read the key path, never the key. Signing flags can live in an environment variable it uses without printing.
- When a build error mentions a symbol that exists, have it regenerate before it touches code.
- Ask for the YAML diff in its report whenever it adds a capability, package or permission string.

## Test it with an agent

```text
In this repo: 1) Show me the Debug settings in project.yml and confirm that
SWIFT_ACTIVE_COMPILATION_CONDITIONS includes DEBUG. 2) Run xcodegen generate. 3) Build
with xcodebuild for generic/platform=iOS into build/dd and print only error lines and the
BUILD result. 4) Tell me the path of the built .app. Report each step as OK or the exact
error. Don't change anything else.
```

## FAQ

### Does XcodeGen set the DEBUG flag automatically?

Normally yes, through its setting presets. If XcodeGen can't find them (mine was a standalone binary without its `share/xcodegen` folder), it prints `No "debug config" settings found` and the Debug configuration has no `DEBUG` condition. Reinstall with Homebrew, or add `SWIFT_ACTIVE_COMPILATION_CONDITIONS: DEBUG` under `configs: Debug` yourself.

### Why does my build say "cannot find X in scope" when the file exists?

The file was created after the project was generated. Run `xcodegen generate` so the new file joins the target, then build again.

### Should I commit the generated .xcodeproj?

Either works. I keep it in git for convenience but treat it as generated output; `project.yml` is the source of truth, and nobody edits the project by hand.

### How do I add entitlements with XcodeGen?

Under the target, set `entitlements.path` and list keys in `entitlements.properties`, for example `com.apple.developer.applesignin: [Default]`. XcodeGen writes the `.entitlements` file.

### How can xcodebuild create provisioning profiles without an Apple account in Xcode?

Pass `-allowProvisioningUpdates` with an App Store Connect API key: `-authenticationKeyPath`, `-authenticationKeyID` and `-authenticationKeyIssuerID`. Xcode then creates the app-specific profile it needs.

### Is XcodeGen good for AI coding agents?

Yes. The agent edits a short YAML file instead of a generated project file, changes are easy to review, and one command rebuilds the project from scratch.

## Next steps

To run and check the build on a real phone from the terminal, read [testing an iPhone app from the Mac with a debug API and devicectl](/blogs/test-iphone-app-from-mac-debug-api-devicectl). For the full app this `project.yml` belongs to, see [the architecture of AI Video Editor by Subclip](/blogs/build-video-editor-app-iphone-swiftui), and for uploads and TestFlight from scripts, [automating App Store Connect with the API](/blogs/launch-ios-app-app-store-connect-api-agent). The app is [Subclip](subclip:inline-xcodegen)'s AI Video Editor for iPhone.
