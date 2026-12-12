---
title: How to Change Your App's Bundle ID Without Losing Users' Settings (iOS, macOS, Android)
seoTitle: How to Change a Bundle ID Without Losing Users' Settings
description: A bundle ID change makes a new app. How Mirror Howl 0.4.0 kept Mac settings, found its App Group at run time, and fixed an Android applicationId bug.
category: Developer tools
publishedAt: 2026-12-12T10:43:00+05:30
updatedAt: 2026-12-12T10:43:00+05:30
order: 157
readTime: 15 min
primaryKeyword: change bundle id ios
keywords: [change bundle id ios, change bundle identifier xcode, change bundle id macos keep settings, migrate userdefaults new bundle id, app group sideload resign, embedded.mobileprovision app group, android applicationid vs namespace, change applicationid android, activity class does not exist, system extension bundle id change]
related: [notarized-dmg-sideload-ipa-apk-github-release, best-ways-mirror-control-android-phone-from-mac, publish-ios-app-app-store-step-by-step, test-iphone-app-from-mac-debug-api-devicectl]
subclipBlurb: Subclip is an AI video editor with a macOS app that can connect MCP servers, which suits recording an update walkthrough like this one for your users.
rankizzBlurb: Rankizz tracks whether your developer guides rank on Google and get cited by AI search, with a web app, REST API and MCP server.
---

To the operating system, a new bundle ID is a new app. On iOS and macOS the new ID gets its own preferences, its own container, its own Keychain access and its own privacy permissions; on Android a new `applicationId` installs next to the old app instead of updating it, and App Store Connect and Google Play treat it as a different product. Nothing carries over unless you carry it.

This post shows what I did when I moved two of my open-source apps off an old prefix in December 2026: **Mirror Howl** 0.4.0 (Mac, iPhone and iPad, Android) and **Panda Stream** 1.2.0 (iPad and Mac). The Mac app kept every setting, paired device and the token AI tools use. The iPhone and iPad apps learned to find their App Group at run time, which also fixed sideloaded copies. And the Android change shipped with a small bug that's worth knowing about: the difference between `applicationId` and `namespace`. All code is real and comes from the two repos. The [Mirror Howl](/projects/mirror-howl) ([GitHub](https://github.com/proSamik/mirror-howl)) and [Panda Stream](/projects/panda-stream) ([GitHub](https://github.com/proSamik/panda-stream)) project pages have screenshots, features and every download in one place.

```app-card
mirror-howl
```

![Mirror Howl's Settings, Devices pane on a Mac: the paired iPhone connected Direct (peer-to-peer), the iPad connected over the Wi-Fi router, and two realme narzo N53 phones, one not connected and one connected over the Wi-Fi router, each with Forget, then Pair New Device, Appearance set to Light and Connection set to Direct (recommended).](https://cdn.prosamik.com/blogs/change-bundle-id-without-losing-settings-ios-macos-android/mirror-howl-mac-paired-devices-20261212.webp)

```app-card
panda-stream
```

![Panda Stream Sender's window on a Mac in Light appearance: Status Streaming to iPad, This Mac (name blurred), Source Built-in Display, Screen Recording allowed, one trusted iPad with its pairing ID and a Forget button, and the System, Light and Dark appearance switch.](https://cdn.prosamik.com/portfolio/projects/panda-stream/mac-sender.webp)

![Diagram: what moved with Mirror Howl 0.4.0's new bundle IDs. Top, the Mac: the old app app.subclip.mirrorhowl.mac with paired devices, the MCP token, the Mac identity and settings goes through LegacyMigration copyOldDefaults, run once before anything reads and keeping keys already set, into the new app com.prosamik.mirrorhowl.mac with the same devices and token; a second step, retireOldCamera, sends a deactivation request for the old camera extension. Bottom, iPhone and iPad find the App Group at run time: first Info.plist's MirrorAppGroup group.prefix.mirrorhowl, then the application-groups in embedded.mobileprovision for re-signed copies, then the first group that has a container, which becomes the UserDefaults suite shared by the app and its extensions.](https://cdn.prosamik.com/blogs/change-bundle-id-without-losing-settings-ios-macos-android/bundle-id-migration-20261212.webp)

## Quick answer

1. **Put the prefix in one place.** Mirror Howl and Panda Stream build every ID from `BUNDLE_ID_PREFIX` (an xcconfig value), so the change is one line plus the suffixes.
2. **macOS (not sandboxed):** at first launch, before anything reads `UserDefaults`, copy the old preferences domain with `CFPreferencesCopyKeyList` and `CFPreferencesCopyMultiple`, once, without overwriting keys the new app already has. Ask macOS to deactivate the old system extensions.
3. **iOS and iPadOS:** you can't read the old app's data; it's another sandbox. Tell users to pair or sign in again, then delete the old app. Look the App Group up at run time instead of hard-coding it.
4. **Android:** change `applicationId`, keep `namespace` (your code's package) as it is, and remember that relative class names (`.ui.MainActivity`) resolve against the application ID in `am start`. Users must uninstall the old app themselves.
5. **Everywhere:** privacy permissions (Screen Recording, Camera), Keychain items and store records stay with the old ID. Say so in the release notes.

## What I worked on

| Item | Value |
|---|---|
| Repos | `proSamik/mirror-howl` (tag v0.4.0), `proSamik/panda-stream` (tag v1.2.0) |
| Mac | MacBook Air, macOS 27.2.1, Mirror Howl 0.4.0 (build 9) installed over 0.3.3 |
| Android | realme narzo N53, Android 15, Mirror Howl 0.4.0 (versionCode 4) |
| Tools | Xcode with XcodeGen, Gradle with the Android build tools 37, adb, `systemextensionsctl` |
| Placeholders | `<team-id>`, `<prefix>` |

## What changed in each app

| Target | Before | After |
|---|---|---|
| Mirror Howl for Mac | `app.subclip.mirrorhowl.mac` | `com.prosamik.mirrorhowl.mac` |
| Mirror Howl Camera (system extension) | `app.subclip.mirrorhowl.mac.camera` | `com.prosamik.mirrorhowl.mac.camera` |
| Mirror Howl for iPhone and iPad | `app.subclip.mirrorhowl` | `com.prosamik.mirrorhowl` (+ `.broadcast`, `.share`) |
| Mirror Howl App Group | `group.app.subclip.mirrorhowl` | `group.com.prosamik.mirrorhowl` |
| Mirror Howl for Android | `io.github.prosamik.mirrorhowl` | `com.prosamik.mirrorhowl` |
| Panda Stream for iPad | `app.subclip.PandaStream` | `com.prosamik.pandastream` |
| Panda Stream Sender for Mac | `app.subclip.PandaStream` (shared with the iPad app) | `com.prosamik.pandastream.sender` |

In both projects the prefix lives in `Config/Signing.local.xcconfig` (git-ignored; the example file is committed), so contributors build under their own prefix. Mirror Howl's `project.yml` (XcodeGen) builds every ID from it:

```yaml
# project.yml (Mirror Howl), trimmed
PRODUCT_BUNDLE_IDENTIFIER: $(BUNDLE_ID_PREFIX).mirrorhowl            # iPhone and iPad app
MirrorAppGroup: group.$(BUNDLE_ID_PREFIX).mirrorhowl                 # Info.plist key, read at run time
PRODUCT_BUNDLE_IDENTIFIER: $(BUNDLE_ID_PREFIX).mirrorhowl.broadcast  # screen broadcast extension
PRODUCT_BUNDLE_IDENTIFIER: $(BUNDLE_ID_PREFIX).mirrorhowl.mac.camera # camera system extension
PRODUCT_NAME: $(PRODUCT_BUNDLE_IDENTIFIER)                           # macOS finds a system extension by this name
PRODUCT_BUNDLE_IDENTIFIER: $(BUNDLE_ID_PREFIX).mirrorhowl.mac        # Mac app
```

Panda Stream's change was literally one line in commit `e1f16d8`:

```diff
-BUNDLE_ID_PREFIX = app.subclip
+BUNDLE_ID_PREFIX = com.prosamik
```

plus the suffixes (`.PandaStream` to `.pandastream`, and a separate `.pandastream.sender` for the Mac app) in the Xcode projects.

## macOS: copy the old preferences domain once

A non-sandboxed Mac app can read another app's preferences with Core Foundation. Mirror Howl's Mac app keeps its paired devices, the Mac's identity, the MCP token and every setting in `UserDefaults`, so copying the old domain is enough for the update to feel like an update. This is `Apps/MirrorHowlMac/LegacyMigration.swift` (commit `908c0b0`), trimmed:

```swift
enum LegacyMigration {
    static let oldAppIDs = ["app.subclip.mirrorhowl.mac"]
    private static let doneKey = "migratedFromLegacyBundleID"

    /// Copies the old preferences domain into this app's, once, before anything reads UserDefaults.
    /// Keys this app already has are kept.
    static func copyOldDefaults() {
        let defaults = UserDefaults.standard
        guard defaults.object(forKey: doneKey) == nil else { return }
        for old in oldAppIDs where old != Bundle.main.bundleIdentifier {
            let user = kCFPreferencesCurrentUser, host = kCFPreferencesAnyHost
            guard let keys = CFPreferencesCopyKeyList(old as CFString, user, host) as? [String], !keys.isEmpty,
                  let values = CFPreferencesCopyMultiple(keys as CFArray, old as CFString, user, host) as? [String: Any]
            else { continue }
            var copied = 0
            for (key, value) in values where defaults.object(forKey: key) == nil {
                defaults.set(value, forKey: key)
                copied += 1
            }
            migrationLog.info("copied \(copied) settings from \(old, privacy: .public)")
            defaults.set(old, forKey: doneKey)
            return
        }
        defaults.set("", forKey: doneKey)
    }
}
```

Three details matter:

- **Run it first.** Commit `147cde8` calls it in the app's initializer, before the first `UserDefaults` read and before the app's model is created. If something reads first, it caches the default and writes it back.
- **Run it once.** The `doneKey` records which domain it copied from (or an empty string when there was nothing), so a user who changes a setting later never gets it overwritten by the old value.
- **Never overwrite.** `where defaults.object(forKey: key) == nil` keeps anything the new app already has, for people who tried the new build before updating.

On my Mac, after installing 0.4.0 over 0.3.3:

```bash
defaults read com.prosamik.mirrorhowl.mac migratedFromLegacyBundleID
```

```text
app.subclip.mirrorhowl.mac
```

The paired iPhone and iPad were still listed, and Claude Code's MCP connection to `127.0.0.1:48300` kept working because the token came across.

**If your Mac app is sandboxed**, it can't read another app's preferences this way. Ship a last update of the old app that exports its settings to a shared App Group or a file the new app may read, or ask users to export and import.

### The part you can't migrate: system extensions

A macOS system extension is identified by its bundle ID, and only the app that installed it may remove it. Mirror Howl's camera extension moved from `app.subclip.mirrorhowl.mac.camera` to `com.prosamik.mirrorhowl.mac.camera`, so after the update macOS has two cameras named "Mirror Howl Camera" until the old one goes. The new app asks once (commit `3edb70e`, only when it runs from `/Applications`):

```swift
@MainActor static func retireOldCamera() {
    let doneKey = "retiredLegacyCamera"
    guard !UserDefaults.standard.bool(forKey: doneKey) else { return }
    UserDefaults.standard.set(true, forKey: doneKey)
    for old in oldAppIDs {
        let id = old + ".camera"
        guard id != CameraExtensionInstaller.extensionID else { continue }
        let request = OSSystemExtensionRequest.deactivationRequest(forExtensionWithIdentifier: id, queue: .main)
        request.delegate = RetireDelegate.shared
        OSSystemExtensionManager.shared.submitRequest(request)
    }
}
```

macOS may refuse, because the extension belongs to another app, so the README's [Install](https://github.com/proSamik/mirror-howl#install) section tells users to click **Uninstall** in the old app's Settings, Mac Camera before updating. This is what the extension list looks like on a Mac that went through many builds (team ID replaced):

```bash
systemextensionsctl list | grep -i camera
```

```text
*	*	<team-id>	com.prosamik.mirrorhowl.mac.camera (0.4.0/9)	Mirror Howl Camera	[activated enabled]
		<team-id>	app.subclip.mirrorhowl.mac.camera (0.3.2/7)	Mirror Howl Camera	[terminated waiting to uninstall on reboot]
		<team-id>	app.subclip.mirrorhowl.mac.camera (0.3.3/8)	Mirror Howl Camera	[terminated waiting to uninstall on reboot]
		<team-id>	app.subclip.devicemirroring.MirrorMac.Camera (0.1.0/4)	Device Mirroring Camera	[terminated waiting to uninstall on reboot]
```

The old ones are already deactivated and go away at the next restart. (The real list had eleven old lines, including the project's first name, "Device Mirroring".)

## iPhone and iPad: find the App Group at run time

An iOS app can't read another app's container, so there's no copy step: the new Mirror Howl installs as a new app, and users pair it once and delete the old one. What I did change is how the app and its extensions find their shared storage.

Mirror Howl has three targets that share data: the app, the screen broadcast extension and the Share extension. They share the pairing token through an App Group. The old code read the group ID from Info.plist (`MirrorAppGroup`). That breaks in sideloaded copies: AltStore and Sideloadly re-sign the app with your Apple ID and give the app, its extensions and its App Group **new IDs**, which Info.plist doesn't know about. Screen sharing then can't read the pairing.

The fix (commit `17295a7`, `Apps/MirrorHowlShared/SharedSettings.swift`) tries Info.plist first, then the groups the app was actually signed with, and uses the first one iOS has a container for:

```swift
static let appGroup: String? = {
    let fromInfo = Bundle.main.object(forInfoDictionaryKey: "MirrorAppGroup") as? String
    let candidates = (fromInfo.map { [$0] } ?? []) + provisionedAppGroups().filter { $0 != fromInfo }
    let usable = candidates.first { FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: $0) != nil }
    return usable ?? fromInfo
}()

/// App Groups listed in this bundle's embedded.mobileprovision (none in App Store and TestFlight builds).
static func provisionedAppGroups() -> [String] {
    guard let url = Bundle.main.url(forResource: "embedded", withExtension: "mobileprovision"),
          let data = try? Data(contentsOf: url),
          let start = data.range(of: Data("<?xml".utf8)),
          let end = data.range(of: Data("</plist>".utf8), in: start.lowerBound..<data.endIndex),
          let plist = try? PropertyListSerialization.propertyList(from: data[start.lowerBound..<end.upperBound], format: nil),
          let entitlements = (plist as? [String: Any])?["Entitlements"] as? [String: Any],
          let groups = entitlements["com.apple.security.application-groups"] as? [String] else { return [] }
    return groups.filter { !$0.contains("*") }
}
```

Why it works:

- `embedded.mobileprovision` is a signed CMS blob with a plain XML property list inside, so cutting from `<?xml` to `</plist>` is enough to read it without a CMS parser.
- Every re-signed copy carries the profile the sideloading tool made, with the group it registered. Each target (app and extensions) reads its own profile and lands on the same group.
- `containerURL(forSecurityApplicationGroupIdentifier:)` returns nil for a group the app isn't entitled to, so a stale Info.plist value is skipped safely.
- App Store and TestFlight builds have no `embedded.mobileprovision`, so they use Info.plist as before.

The README says it was "tested with a re-signed copy using a different App Group". The Darwin notifications between app and extension use the same group as their prefix, so they follow too.

For the release IPA, the build script signs the app and extensions ad hoc **with** the App Group entitlement, so sideloading tools know the targets share a group (see [How to ship a notarized DMG, sideload IPA and APK in one GitHub release](/blogs/notarized-dmg-sideload-ipa-apk-github-release)):

```bash
codesign -d --entitlements - --xml Payload/MirrorHowl.app | plutil -p -
```

```text
{
  "com.apple.security.application-groups" => [
    0 => "group.com.prosamik.mirrorhowl"
  ]
}
```

## Android: applicationId changed, namespace didn't

![Diagram: Android's applicationId changed and its namespace did not. build.gradle.kts has namespace io.github.prosamik.mirrorhowl and applicationId com.prosamik.mirrorhowl. The applicationId becomes the package on the phone, used to install, update and uninstall; the namespace is where the code and R class live, so the activity is io.github.prosamik.mirrorhowl.ui.MainActivity. am start with $PACKAGE/.ui.MainActivity resolves to com.prosamik.mirrorhowl.ui.MainActivity, a class that does not exist; am start with the full class name io.github.prosamik.mirrorhowl.ui.MainActivity works, the fix in commit 77001f5.](https://cdn.prosamik.com/blogs/change-bundle-id-without-losing-settings-ios-macos-android/android-applicationid-namespace-20261212.webp)

Android has two names that look alike. Google's [Configure the app module](https://developer.android.com/build/configure-app-module) page puts it this way: the application ID "uniquely identifies your app on the device and in the Google Play Store", while the namespace "is used as the Kotlin or Java package name for its generated R and BuildConfig classes". It also warns: "Once you publish your app, you should never change the application ID", because the store treats it as a different app.

Mirror Howl's Android app isn't on Google Play (it ships as an APK on GitHub), so changing the ID was acceptable, at the cost of users installing the new app and uninstalling the old one. Commit `6d6975b` changed only the ID and the version:

```diff
 android {
     namespace = "io.github.prosamik.mirrorhowl"
     defaultConfig {
-        applicationId = "io.github.prosamik.mirrorhowl"
+        applicationId = "com.prosamik.mirrorhowl"
-        versionCode = 3
-        versionName = "0.3.2"
+        versionCode = 4
+        versionName = "0.4.0"
```

Keeping `namespace` means no Kotlin file moves and no import changes. The built APK confirms the split: the package is the new ID, the activity keeps the old package name:

```bash
aapt2 dump badging Mirror-Howl-0.4.0.apk | grep -E "^package|launchable-activity"
```

```text
package: name='com.prosamik.mirrorhowl' versionCode='4' versionName='0.4.0' platformBuildVersionName='17' platformBuildVersionCode='37' compileSdkVersion='37' compileSdkVersionCodename='17'
launchable-activity: name='io.github.prosamik.mirrorhowl.ui.MainActivity'  label='' icon=''
```

### The bug: a relative activity name

`scripts/install-android.sh` builds, installs and opens the app. Commit `4a712b8` updated its package name, but the launch line still used a relative class name:

```bash
PACKAGE="com.prosamik.mirrorhowl"
"$ADB" -s "$DEVICE" shell am start -n "$PACKAGE/.ui.MainActivity" >/dev/null
```

In `am start -n`, a class starting with `.` is resolved against the package, which is now the application ID, so Android looks for `com.prosamik.mirrorhowl.ui.MainActivity`. That class doesn't exist. On the phone:

```bash
adb shell am start -n com.prosamik.mirrorhowl/.ui.MainActivity
```

```text
Starting: Intent { cmp=com.prosamik.mirrorhowl/.ui.MainActivity }
Error type 3
Error: Activity class {com.prosamik.mirrorhowl/com.prosamik.mirrorhowl.ui.MainActivity} does not exist.
```

The script sent the output to `/dev/null`, so the install looked fine and the app simply didn't open. Commit `77001f5` uses the full class name:

```diff
-"$ADB" -s "$DEVICE" shell am start -n "$PACKAGE/.ui.MainActivity" >/dev/null
+"$ADB" -s "$DEVICE" shell am start -n "$PACKAGE/io.github.prosamik.mirrorhowl.ui.MainActivity" >/dev/null
```

An even sturdier way is to ask Android for the launcher activity instead of hard-coding it:

```bash
adb shell cmd package resolve-activity --brief -a android.intent.action.MAIN -c android.intent.category.LAUNCHER com.prosamik.mirrorhowl
```

```text
priority=0 preferredOrder=0 match=0x108000 specificIndex=-1 isDefault=false
com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.ui.MainActivity
```

Inside `AndroidManifest.xml`, relative names like `.ui.MainActivity` are resolved against the **namespace**, so the manifest was fine. Only outside tools that use the package (adb, deep links with explicit components, other apps' intents) need the full name.

**Why Android users must uninstall the old app:** a different application ID is a different app, so the new APK installs next to the old one; it can't update it or read its data.

## Panda Stream: when you can't migrate, say so

Panda Stream 1.2.0 changed both apps' IDs and didn't migrate anything, on purpose:

- **iPad:** stream keys, the device's identity key and the trusted devices live in the Keychain (`KeychainStore` in `StudioSecurity/SecureStore.swift`). Keychain items belong to the app's access group, which comes from the team and bundle ID, so the new app can't see them.
- **Mac:** Panda Stream Sender needs Screen Recording permission, which macOS grants per app. A new ID asks again.
- **YouTube sign-in:** Google OAuth clients for iOS are tied to a bundle ID, so 1.2.0 moved sign-in to a client the user creates for the bundle ID they run.

So the README's [Download](https://github.com/proSamik/panda-stream#download) section says it plainly: "from 1.2.0 the apps have new bundle IDs (`com.prosamik.pandastream` on the iPad, `com.prosamik.pandastream.sender` on the Mac), so they install as new apps. Allow Screen Recording again, pair the iPad with the Mac again once, enter your stream key again, and then delete the old copies." Clear upgrade steps beat a half-working migration. The project page is at [/projects/panda-stream](/projects/panda-stream).

## A checklist for your own bundle ID change

1. **Inventory what's keyed by the ID:** preferences, containers, App Groups, Keychain access groups, iCloud containers, push topics, URL schemes and universal links, system extensions, privacy permissions, OAuth clients, store records, crash and analytics projects.
2. **Put the prefix in one variable** and derive every target and group from it.
3. **Mac, not sandboxed:** copy the old preferences domain once, first thing, without overwriting. Log how many keys you copied.
4. **Mac system extensions:** ask to deactivate the old ones, and tell users to uninstall them from the old app first.
5. **iOS:** resolve App Groups at run time; plan for a re-pair or re-sign-in; consider a last update of the old app that tells users to move.
6. **Android:** change `applicationId`, keep `namespace`, grep your scripts for `/.` activity names, and bump `versionCode`.
7. **Bump the version** (Mirror Howl went 0.3.3 to 0.4.0, Panda Stream 1.1.1 to 1.2.0) and write the upgrade steps in the release notes and README.

## Troubleshooting

| Error or symptom | Cause | Fix |
|---|---|---|
| `Error: Activity class {com.prosamik.mirrorhowl/com.prosamik.mirrorhowl.ui.MainActivity} does not exist.` | Relative class name resolved against the new application ID | Use the full class name, or `cmd package resolve-activity` |
| The Android install script succeeds but the app doesn't open | The `am start` error went to `/dev/null` | Don't silence it; check the exit output |
| Two "Mirror Howl Camera" devices after updating | The old app's system extension is still installed | Uninstall it from the old app, then install from the new one |
| `[terminated waiting to uninstall on reboot]` in `systemextensionsctl list` | Old extension versions already deactivated | Restart the Mac |
| Screen sharing in a sideloaded IPA can't read the pairing | Hard-coded App Group ID that the re-signing tool changed | Resolve the group from `embedded.mobileprovision` at run time |

## If you use an AI agent for this

Agents are good at renaming identifiers across a project and terrible at noticing what the rename broke outside the project. Make it check:

- Ask for a list of every place an ID appears (`grep -rn "old.prefix"` across code, scripts, docs, CI), not just the Xcode project.
- Have it run the install scripts on a real device and read the output; don't let it silence errors.
- Never let it commit signing files, profiles or `Signing.local.xcconfig` values. Keep team IDs and keys out of the chat.

```text
We are changing the bundle ID prefix from <old-prefix> to <new-prefix>.
1. List every file and line that contains <old-prefix> (code, project files, scripts, docs, CI), grouped by platform.
2. For Android, show applicationId and namespace and every `am start` or component name in scripts.
3. Propose the changes, but do not edit signing files, profiles or local xcconfig files.
4. Write the user-facing upgrade steps: what carries over and what users must redo.
```

## FAQ

### Can I change the bundle ID of an app that's already on the App Store?

Not for the same app record. A different bundle ID is a different app in App Store Connect, so users would install it separately. Changing it makes sense before the first store release, or for apps distributed outside the store.

### Will users lose their settings if I change the bundle ID?

Yes, unless you migrate them. A non-sandboxed Mac app can copy the old preferences domain at first launch. iOS apps can't read the old app's data, so plan for users to sign in or pair again.

### What's the difference between applicationId and namespace on Android?

The application ID identifies the app on the device and in Google Play. The namespace is the package of your code and its generated R and BuildConfig classes. You can change the ID and keep the namespace, as Mirror Howl did.

### Why does am start say "Activity class does not exist" after I changed the applicationId?

A class name starting with a dot is resolved against the application ID. If your code still lives in the old package, pass the full class name, or ask Android for the launcher activity with `cmd package resolve-activity`.

### How do sideloaded iOS apps keep working when the App Group changes?

Read the App Group from the app's `embedded.mobileprovision` at run time and use the first group with a container, instead of a fixed ID from Info.plist.

### Do I need to bump the version when I change the bundle ID?

The OS doesn't require it, but users and your release notes do. Treat it as a breaking change and use a new minor or major version.

## Next steps

Read the full upgrade notes in Mirror Howl's [Install](https://github.com/proSamik/mirror-howl#install) section and Panda Stream's [Download](https://github.com/proSamik/panda-stream#download) section, and the code in [the Mirror Howl repo](https://github.com/proSamik/mirror-howl). The release side (signing, notarizing, the sideload IPA and APK) is in [How to ship a notarized DMG, sideload IPA and APK in one GitHub release](/blogs/notarized-dmg-sideload-ipa-apk-github-release). If you're shipping to the App Store, see [How to publish an iOS app on the App Store](/blogs/publish-ios-app-app-store-step-by-step).

If you record an update walkthrough for your users, [Subclip](subclip:inline-update-walkthrough) is an AI video editor with a macOS app for turning the recording into a short clip. And if you write developer guides like this, [Rankizz](rankizz:inline-guide-tracking) tracks whether they rank for "change bundle id ios" and get cited by AI search.
