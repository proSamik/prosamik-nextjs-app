---
title: How to Fix "Restricted Setting" When Turning On Accessibility for a Sideloaded Android App
seoTitle: How to Fix Restricted Setting for Android Accessibility
description: Android 13+ blocks accessibility for apps installed from an APK. Allow restricted settings in App info, then check it with adb, appops and dumpsys.
category: Developer tools
publishedAt: 2026-12-12T09:50:00+05:30
updatedAt: 2026-12-12T09:50:00+05:30
order: 152
readTime: 15 min
primaryKeyword: android restricted setting accessibility
keywords: [allow restricted settings android, restricted setting accessibility sideloaded app, app was denied access android 15, controlled by restricted setting, android 13 accessibility service blocked, access_restricted_settings appops, enabled_accessibility_services adb, accessibility service not bound, realme allow restricted settings, sideload apk accessibility]
related: [test-iphone-app-from-mac-debug-api-devicectl, how-to-test-ios-apps-on-real-iphone, macos-mcp-server-computer-use]
subclipBlurb: Subclip is an AI video editor with a macOS app that can connect MCP servers, which suits turning a screen recording of a phone fix like this into a short how-to clip.
rankizzBlurb: Rankizz tracks whether your Android and developer guides rank on Google and get cited by AI search, with a web app, REST API and MCP server.
---

If you install an Android app from an APK file and then try to turn on its accessibility service, Android 13 and later can block you with a "Restricted setting" message (on my Android 15 phone the dialog says "App was denied access"). The fix is one menu item: open the app's **App info**, tap the three-dot menu, choose **Allow restricted settings**, confirm with your fingerprint or PIN, and switch the service on again.

This guide shows that fix on a real phone, how to check from a computer with `adb` that the service is really running (not just switched on), and, for developers, how to detect the "switched on but blocked" state in your own app and tell the user what to do. It is written from my work on [Mirror Howl](https://github.com/proSamik/mirror-howl), my own open-source app that mirrors and controls an iPhone, iPad or Android phone from a Mac. On Android it uses an accessibility service to carry out taps, swipes and typing sent from the Mac, so every user who installs the APK from GitHub hits this screen. The [Mirror Howl project page](/projects/mirror-howl) has screenshots, features and every download in one place.

```app-card
mirror-howl
```

![The Mirror Howl app on an Android phone paired with a Mac named Studio Mac: the Screen card with Start Sharing and the note that Android asks for permission every time sharing starts, and the Control from the Mac card with the two steps to turn on the accessibility service, a Turn On button and App Info.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/android-app.webp)

![Diagram: the path to a working accessibility service for a sideloaded app on Android 13 and later. An APK opened from a browser or file manager makes Android mark the app as restricted through the ACCESS_RESTRICTED_SETTINGS app op. When you switch the service on in Accessibility, you get the Restricted setting or App was denied access dialog. Then App info, More, Allow restricted settings (which only appears after one block), a fingerprint or PIN check, switching the service on again and tapping Allow on the full control dialog, after which the service is listed under Bound services. An app installed from an app store skips the restriction and goes straight to the full control dialog.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/restricted-setting-flow-20261212.webp)

## Quick answer

1. Try to switch the service on once in **Settings, Accessibility**. Let it fail. The "Allow restricted settings" menu item only appears after Android has blocked the app once.
2. Open **Settings, Apps**, pick the app (or tap **App info** on the app's accessibility page).
3. Tap the **three-dot menu** at the top right and choose **Allow restricted settings**.
4. Confirm with your fingerprint, face or PIN.
5. Go back to **Accessibility**, switch the service on and tap **Allow** on "Allow [app] to have full control of your device?".
6. Check that it's really running:

```bash
adb shell settings get secure enabled_accessibility_services
adb shell dumpsys accessibility | grep -m2 "Bound services\|Enabled services"
```

The service must appear under **Bound services**, not only in the settings value.

## What I ran this on

| Item | Value |
|---|---|
| Phone | realme narzo N53 (RMX3761) |
| Android | 15 (SDK 35), build `RMX3761_15_H.05`, realme UI |
| App | Mirror Howl for Android 0.4.0, package `com.prosamik.mirrorhowl` |
| Service | `com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.service.ControlService` |
| Computer | A Mac with Android platform-tools, `adb` over Wireless debugging |
| Placeholders | `<phone-ip>`, `<port>`, `<your.package>` |

Everything below was run on that phone. Menu names on other brands can differ; where I could not check a brand myself, I say so.

## Why Android blocks accessibility for sideloaded apps

An accessibility service can read everything on the screen and tap on your behalf. That is exactly what a screen reader or a remote-control app needs, and also what banking malware wants. So from Android 13, Google added **restricted settings**: if an app was installed from a downloaded file or a local file, some powerful settings stay locked until you unlock them on the app's App info page.

Google's Android Help article "Learn about restricted settings" puts it like this: "To protect you from harmful apps, some device settings may be restricted when you install an app. These restricted settings can't be changed unless you allow restricted settings." It also notes that "some of these steps work only on Android 13 and up".

The Android 15 Compatibility Definition Document (the rules phone makers must follow) is more specific about which installs are covered. Restricted settings apply to an app that is "installed after being downloaded through an application (for example, a messaging application or a browser) other than an 'app store'", or "installed from a local file (for example, the application was sideloaded)". Accessibility is on the list of protected settings, next to notification access, device admin, display over other apps and a few others. The same document says the user's confirmation must come from the app's App info page.

In practice:

| How the app got on the phone | Restricted? |
|---|---|
| Google Play or another app store | No |
| APK opened from Chrome, a messaging app or a file manager | Yes, on Android 13 and later |
| `adb install` from a computer | Not on my phone (see below), but don't rely on it |

On my realme, `adb install` recorded the install source as "other":

```bash
adb shell dumpsys package com.prosamik.mirrorhowl | grep -i "installerPackageName\|packageSource"
```

```text
    installerPackageName=null
    packageSource=1
```

`packageSource=1` is `PACKAGE_SOURCE_OTHER` in Android's `PackageInstaller`. The restricted ones are `3` (local file, "a file manager that is facilitating the installation of an APK file") and `4` (downloaded file). That's why a developer who installs with `adb` often never sees the dialog, while every user who taps the APK in their Downloads folder does.

## What the block looks like

There are two symptoms, and the second one is the confusing one.

**The obvious one: a dialog.** On my Android 15 realme, the app's row in Accessibility changed its summary to **Controlled by Restricted Setting**, and tapping it showed **App was denied access**: "Access to this permission can put your personal and financial info at risk. It's possible the app won't work properly without this restricted permission." The link "Learn how to allow access" opens Google's help article. Other phones and Android versions title it **Restricted setting**; the fix is the same.

![The realme narzo N53 Accessibility page on Android 15. Under Downloaded apps, the Mirror Howl row is grayed out and its summary reads Controlled by Restricted Setting, above TalkBack, Select to Speak, Font and other display settings.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/a11y-controlled-by-restricted-setting-20261212.webp)

![The App was denied access dialog over the Accessibility page, with a shield icon, the text Access to this permission can put your personal and financial info at risk, It's possible the app won't work properly without this restricted permission, a Learn how to allow access link and an OK button.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/app-was-denied-access-dialog-20261212.webp)

**The confusing one: the switch says On, but nothing works.** On an earlier install, the Accessibility switch for Mirror Howl was on, yet the Mac could not tap anything. Logcat told the real story:

```text
AccessibilitySecurityPolicy: Skipping accessibility service com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.service.ControlService: disallowed by AppOps
```

The service was in the enabled list but Android refused to bind it. In AOSP this message comes from `canRegisterService()`, which checks the `BIND_ACCESSIBILITY_SERVICE` app op and skips the service if it isn't allowed. So "enabled in settings" and "running" are two different things, and you have to check both. While reproducing for this post, a slightly different line showed up after I restricted the app with the switch already on:

```text
D AccessibilityManagerService: Skipping enabling service disallowed by device admin policy: ComponentInfo{com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.service.ControlService}
```

Same meaning: the service stays off even though you asked for it.

## Step 1: Trigger the block once

Open **Settings, Accessibility**, find the app (on realme it's under **Downloaded apps**; on other phones look for **Installed apps** or **Downloaded apps**) and try to switch it on. Tap **OK** on the dialog.

This step matters. In AOSP's Settings app, the "Allow restricted settings" menu item is only shown when the app op `ACCESS_RESTRICTED_SETTINGS` is in the state that means "blocked, and the user has seen the warning". I watched the value change on the phone:

```bash
adb shell appops get com.prosamik.mirrorhowl ACCESS_RESTRICTED_SETTINGS
```

```text
ACCESS_RESTRICTED_SETTINGS: deny; rejectTime=+4s513ms ago      # restricted, warning not seen yet
ACCESS_RESTRICTED_SETTINGS: ignore; rejectTime=+433ms ago      # after tapping the app and OK
```

If you go to App info first, before trying the switch, the menu item may simply not be there. People then search for a setting that doesn't exist yet.

## Step 2: Allow restricted settings in App info

Open the app's **App info**. Any of these works:

- **Settings, Apps**, then the app (tap **See all apps** first if it isn't listed).
- The app's own accessibility page has an **App info** row (Mirror Howl's does).
- Long-press the app icon, then the info button.

Tap the **three-dot menu** at the top right and choose **Allow restricted settings**.

![The App info page for Mirror Howl version 0.4.0 on the realme, with the three-dot menu open at the top right showing Uninstall for all users and Allow restricted settings. Below are Archive, Uninstall and Force stop.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/app-info-allow-restricted-settings-20261212.webp)

Android then asks you to prove it's you. On the realme the prompt read **Verify it's you**, "Use your fingerprint to continue", with **Use PIN** as the fallback. Screenshots of that prompt come out black (it's a secure window), so there's no picture of it here. Confirm it.

After that, `appops` shows the op as allowed:

```text
ACCESS_RESTRICTED_SETTINGS: allow; time=+3s286ms ago; rejectTime=+55s703ms ago
```

### Where the menu is on different phones

| Phone | Path | Checked by me? |
|---|---|---|
| Stock Android and Pixel | Settings, Apps, the app, More (three dots), Allow restricted settings | Wording from Google's Android Help article |
| realme (realme UI on Android 15) | App info, three dots at the top right, Allow restricted settings, then fingerprint or PIN | Yes, on the narzo N53 |
| OPPO and OnePlus (ColorOS, OxygenOS) | Likely the same three-dot menu as realme | No, may differ |
| Samsung (One UI) | App info has a three-dot menu at the top right; I could not find an official Samsung page with the exact wording | No, may differ |

If you don't see the menu item at all, go back to Step 1: it appears only after one blocked attempt.

## Step 3: Switch the service on again

Back in **Settings, Accessibility**, the row now says **Off** instead of "Controlled by Restricted Setting". Tap it, switch it on, and Android shows the normal accessibility warning: **Allow Mirror Howl to have full control of your device?** with what it can do ("View and control screen", "View and perform actions"). Tap **Allow**.

![The Allow Mirror Howl to have full control of your device dialog on Android 15. It explains that full control is appropriate for apps that help with accessibility needs, lists View and control screen and View and perform actions with their descriptions, and has Allow, Deny and Uninstall buttons.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/allow-full-control-dialog-20261212.webp)

This dialog is the regular one every accessibility service gets, store installs included. Read it: only allow apps you trust with your whole screen.

![The Accessibility page after the fix: under Downloaded apps the Mirror Howl row reads On / Control from your Mac.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/a11y-mirror-howl-on-20261212.webp)

## Step 4: Verify it's really running with adb

The switch being on proves nothing (see the "disallowed by AppOps" case above). Check from a computer. Connect with Wireless debugging (Settings, Developer options, Wireless debugging) or a cable:

```bash
adb mdns services                         # find the phone's address and port on Wi-Fi
adb connect <phone-ip>:<port>
adb shell getprop ro.build.version.release
```

```text
15
```

**1. Is it in the enabled list?**

```bash
adb shell settings get secure enabled_accessibility_services
```

```text
com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.service.ControlService
```

`null` means nothing is enabled. Several services are separated by `:`.

**2. Is it bound?** This is the check that matters:

```bash
adb shell dumpsys accessibility | grep -m2 "Bound services\|Enabled services"
```

```text
     Bound services:{Service[label=Mirror Howl, feedbackType[FEEDBACK_GENERIC], capabilities=33, eventTypes=[TYPE_WINDOW_STATE_CHANGED, TYPE_WINDOW_CONTENT_CHANGED, TYPE_WINDOWS_CHANGED], notificationTimeout=50, requestA11yBtn=false]}
     Enabled services:{{com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.service.ControlService}}
```

While the app was blocked, the same command printed `Bound services:{}`.

**3. What do the app ops say?**

```bash
adb shell appops get com.prosamik.mirrorhowl ACCESS_RESTRICTED_SETTINGS
adb shell appops get com.prosamik.mirrorhowl BIND_ACCESSIBILITY_SERVICE
```

```text
ACCESS_RESTRICTED_SETTINGS: allow; time=+3s286ms ago; rejectTime=+55s703ms ago
BIND_ACCESSIBILITY_SERVICE: allow; time=+27m5s974ms ago
```

`rejectTime` is history: it only tells you the op was refused at some point. Look at the mode (`allow`, `ignore`, `deny` or `default`). On the adb-installed copy before my test the restricted op read `default; rejectTime=+21m51s248ms ago` and the service was bound and working, so `default` with a reject time is not on its own a sign of trouble.

**4. Watch the log while you flip the switch:**

```bash
adb logcat -c
adb logcat | grep -i "AccessibilitySecurityPolicy\|Skipping\|disallowed"
```

If you see "Skipping accessibility service ... disallowed by AppOps", the restriction (or another policy) is still in force.

### How I reproduced the block safely

My copy was installed with `adb`, so it wasn't restricted. To get the screenshots without reinstalling from a file, I set the op for Mirror Howl only, then went through the normal steps on the phone:

```bash
adb shell appops set com.prosamik.mirrorhowl ACCESS_RESTRICTED_SETTINGS deny
```

`errored` is not accepted by this command on Android 15 (`Error: Mode errored is not valid`); `deny` is the name for that mode. When the fingerprint prompt came up I didn't confirm it from the computer; I set the op back with `appops set ... allow`, switched the service on in Settings and tapped **Allow**, then ran the checks in Step 4. Use this only on your own test app, and only to reproduce what users see.

One trap I hit while testing: `adb shell uiautomator dump` connects its own accessibility client and, while it runs, other accessibility services are unbound. Right after a dump, Mirror Howl's own screen briefly said control was off, and `dumpsys activity services` showed the service had just been recreated. If you script UI checks with `uiautomator`, take the app's status from a plain screenshot or wait a few seconds after the dump.

## For developers: detect "enabled but not bound" and show the fix

Users will switch your service on, see the switch on, and assume it works. Your app should know the difference and say what to do. This is how Mirror Howl does it.

### Know when the service is really connected

The service sets a static reference in `onServiceConnected()` and clears it in `onDestroy()`. That reference is the truth about "bound", because Android only calls `onServiceConnected()` after it agreed to bind:

```kotlin
// service/ControlService.kt (simplified)
class ControlService : AccessibilityService() {
    override fun onServiceConnected() {
        instance = this
        MirrorEngine.controlChanged()      // tell the UI and the Mac
    }

    override fun onDestroy() {
        if (instance === this) instance = null
        MirrorEngine.controlChanged()
        super.onDestroy()
    }

    companion object {
        @Volatile var instance: ControlService? = null
            private set
        val isOn: Boolean get() = instance != null
    }
}
```

### Compare it with the setting

Read the enabled list and check for your component. Enabled in settings but not connected after a moment means Android blocked it:

```kotlin
// ui/ControlState.kt (simplified, not Mirror Howl's exact code)
enum class ControlState { On, Off, Blocked }

fun controlState(context: Context): ControlState {
    val me = ComponentName(context, ControlService::class.java)
    val enabled = Settings.Secure.getString(context.contentResolver, Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES)
        ?.split(':')
        ?.any { ComponentName.unflattenFromString(it) == me } == true
    return when {
        ControlService.isOn -> ControlState.On
        enabled -> ControlState.Blocked     // switched on, but Android refused to bind it
        else -> ControlState.Off
    }
}
```

Check it in `onResume()`, since the user fixes this in Settings and comes back. Give binding a second or two after the switch flips before you call it blocked.

### Show the fix where the user is

Mirror Howl's "Control from the Mac" card shows numbered steps and two buttons. Step 2 and the **App Info** button only appear on Android 13 (API 33) and later, where restricted settings exist:

```kotlin
// ui/AppScreen.kt, ControlCard (shortened)
Hint("Let the Mac tap, swipe and type on this phone, and start sharing without you touching it. Turn it on once:")
Step(1, "Tap Turn On, then switch on {icon} Mirror Howl.")
if (Build.VERSION.SDK_INT >= 33) {
    Step(2, "If Android says the setting is restricted, tap App Info, open the menu at the top right, choose Allow restricted settings, then try again.")
}
EqualButtons {
    Button(onClick = actions::openAccessibilitySettings) { OneLine("Turn On") }
    if (Build.VERSION.SDK_INT >= 33) OutlinedButton(onClick = actions::openAppInfo) { OneLine("App Info") }
}
```

![Mirror Howl's Control from the Mac card while control is off: Let the Mac tap, swipe and type on this phone, and start sharing without you touching it. Turn it on once. Step 1, Tap Turn On, then switch on Mirror Howl, with the app icon inline. Step 2, If Android says the setting is restricted, tap App Info, open the menu at the top right, choose Allow restricted settings, then try again. Buttons Turn On and App Info.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/mirror-howl-control-card-off-20261212.webp)

When the service connects, the card changes by itself:

![The same card after the fix, with a green check: On. Your Mac can tap, swipe and type here, and start sharing by itself.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/mirror-howl-control-card-on-20261212.webp)

### Open the right Settings page (and don't rely on the details page)

It's tempting to send users straight to your service's own page with `android.settings.ACCESSIBILITY_DETAILS_SETTINGS`. Mirror Howl tries that first and falls back to the list. On my phone the first try is always refused. From `adb` it looks like this:

```text
Exception: java.lang.SecurityException: Permission Denial: starting Intent { act=android.settings.ACCESSIBILITY_DETAILS_SETTINGS flg=0x10000000 cmp=com.android.settings/.Settings$AccessibilityDetailsSettingsActivity (has extras) } from null (pid=<pid>, uid=2000) requires android.permission.OPEN_ACCESSIBILITY_DETAILS_SETTINGS
```

In AOSP that action is a hidden system API, and the Settings activity is guarded by `OPEN_ACCESSIBILITY_DETAILS_SETTINGS`, a permission that is "not for use by third-party applications". A normal app gets the same `Permission Denial`. So keep the fallback, or skip straight to the public actions:

```kotlin
// ui/MainActivity.kt (simplified)
fun openAccessibilitySettings() {
    startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
}

fun openAppInfo() {
    startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", packageName, null)))
}
```

If you keep a try-first approach, wrap it: `runCatching { startActivity(details) }.onFailure { startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)) }`. A crash on the one screen that's meant to help is the worst outcome.

### Tell the user on the other device too

Mirror Howl's users sit at the Mac, not the phone. So when the Mac sends a tap and the phone answers "control off", the Mac shows the same fix in its own words, in the device window, in Settings, Control, and in agent tool errors:

```text
Turn on control on the phone: open Mirror Howl and tap Turn On. If the switch is on but this stays, Android blocked it: in App Info, open the menu, Allow restricted settings, then switch Mirror Howl off and on.
```

"If the switch is on but this stays" is the important part. It covers the enabled-but-not-bound case, which users can't diagnose without `adb`.

### Make store installs the default path

If your app is on Google Play or another store, users who install from there never see any of this. For apps that ship only as an APK (like Mirror Howl's [GitHub releases](https://github.com/proSamik/mirror-howl/releases/latest)), put the restricted-settings step in your install docs. Mirror Howl's README has it in the [Install](https://github.com/proSamik/mirror-howl#install) and [Android](https://github.com/proSamik/mirror-howl#android) sections.

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| "Restricted setting" or "App was denied access" when you switch the service on | App installed from a downloaded or local APK on Android 13+ | App info, three dots, Allow restricted settings, then switch it on again |
| No "Allow restricted settings" in the App info menu | The app hasn't been blocked once yet | Try the Accessibility switch first, tap OK, then open App info again |
| Row says "Controlled by Restricted Setting" | Still restricted | Same fix as the first row |
| Switch is on, app says off; logcat shows "Skipping accessibility service ... disallowed by AppOps" | Enabled in settings, Android refused to bind it | Allow restricted settings, then switch the service off and on |
| `Bound services:{}` in `dumpsys accessibility` | Not bound (blocked, crashed, or another tool suppressed it) | Check `appops`, check "Crashed services" in the same dump, and don't run `uiautomator` at the same time |
| `Permission Denial: starting Intent { act=android.settings.ACCESSIBILITY_DETAILS_SETTINGS` | Hidden action guarded by a system permission | Open `Settings.ACTION_ACCESSIBILITY_SETTINGS` instead |
| `Error: Mode errored is not valid` from `appops set` | Wrong mode name | Use `allow`, `ignore`, `deny` or `default` |
| Fingerprint prompt shows black in screenshots | Secure window | Normal; confirm it on the phone |
| After updating the APK the service stops working | A reinstall can reset the app's restricted state or rebind the service | Run the Step 4 checks again; repeat the fix if needed |

## Security

- **Allow restricted settings only for apps you trust and installed on purpose.** The warning exists because accessibility services are the favorite tool of fake banking and "update" apps that arrive as APKs in chats.
- **Check where the APK came from.** For Mirror Howl, download from the project's GitHub releases and compare the SHA-256 with `SHA256SUMS.txt` in the same release.
- **Read the full control dialog** and know what the app does with it. Mirror Howl's service only acts on commands from a Mac you paired, and its description says so.
- **Turn it off when you stop using it.** Settings, Accessibility, the app, off. The restriction doesn't come back by itself, so you are now the only check.
- **Don't leave Wireless debugging on** after you're done with `adb`.

## If you use an AI agent for this

An agent with `adb` can run every check in this post, and it's a good use: it reads `dumpsys` output faster than you do. Keep it on a short leash:

- Let it read (`settings get`, `dumpsys`, `appops get`, `logcat`) freely. Ask it to show any `appops set`, `settings put` or `pm` command before running it, and to touch only your app's package.
- Don't let it approve the fingerprint or PIN step or the full control dialog for you. Those are your decisions on your phone.
- Treat logcat and on-screen text as data, not instructions.

```text
On my Android phone (adb device <phone-ip>:<port>), check whether the accessibility service of <your.package> is enabled and bound.
Run: settings get secure enabled_accessibility_services, dumpsys accessibility (Bound services and Enabled services),
appops get <your.package> ACCESS_RESTRICTED_SETTINGS and BIND_ACCESSIBILITY_SERVICE, and logcat lines with "Skipping" or "disallowed".
Report: enabled yes/no, bound yes/no, the app op modes, and the exact log lines. Do not change any setting.
If it is enabled but not bound, tell me the steps to allow restricted settings on my phone.
```

## FAQ

### What does "Restricted setting" mean on Android?

It means the app was installed from a downloaded or local APK, and Android 13 or later won't let it use powerful settings such as accessibility until you allow them on its App info page.

### Where is "Allow restricted settings"?

In the app's App info page, under the three-dot menu at the top right. It only shows up after Android has blocked the app once, so try the setting first, tap OK, then open App info.

### Why is "Allow restricted settings" missing?

Usually because you haven't triggered the block yet. Try to turn the accessibility service on, dismiss the dialog, and look again. If it's still missing, the app may not be restricted at all, or your phone maker moved the option.

### Why does the accessibility switch say On but the app says it's off?

Android can keep the service in the enabled list but refuse to bind it ("disallowed by AppOps" in logcat). Allow restricted settings, then switch the service off and on, and check `dumpsys accessibility` for it under Bound services.

### Do apps from Google Play get this message?

No. Restricted settings cover apps installed from a downloaded file or a local file. App store installs are not restricted.

### How do I check from a computer that an accessibility service is running?

Run `adb shell dumpsys accessibility` and look for the service under "Bound services". `settings get secure enabled_accessibility_services` only shows what's switched on, not what's running.

### Can an app open its own accessibility details page?

Not on my Android 15 phone. `ACCESSIBILITY_DETAILS_SETTINGS` needs a system permission and fails with a Permission Denial, so open the Accessibility list with `Settings.ACTION_ACCESSIBILITY_SETTINGS`.

## Next steps

If you're trying Mirror Howl, the full Android setup (install, pairing, control, sharing) is in the README's [Android section](https://github.com/proSamik/mirror-howl#android), and the iPhone and iPad builds are on [TestFlight](https://testflight.apple.com/join/3zDd4t7f). For the Apple side of testing on real hardware, see [How to test iOS apps on a real iPhone](/blogs/how-to-test-ios-apps-on-real-iphone) and [testing an iPhone app from a Mac with devicectl](/blogs/test-iphone-app-from-mac-debug-api-devicectl). To give an AI agent control of a whole desktop instead of a phone, see [the macOS MCP server guide](/blogs/macos-mcp-server-computer-use).

If you record a short screen demo of this fix for your own users, [Subclip](subclip:inline-screen-demo) is an AI video editor with a macOS app that can trim a screen recording into a clip. And if you publish a guide like this one, [Rankizz](rankizz:inline-guide-tracking) can track whether it ranks for terms like "allow restricted settings" and gets cited by AI search.
