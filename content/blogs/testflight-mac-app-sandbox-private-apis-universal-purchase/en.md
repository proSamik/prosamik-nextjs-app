---
title: What is Blocking Your Mac App from TestFlight? Sandbox, Private APIs and Universal Purchase
seoTitle: What Blocks a Mac App from TestFlight? Sandbox and Private APIs
description: Mac TestFlight only takes App Store builds. Here's how the sandbox, private APIs and Universal Purchase decide if your Mac app can ship there.
category: Apple App Store
publishedAt: 2026-12-12T10:30:00+05:30
updatedAt: 2026-12-12T10:30:00+05:30
order: 170
readTime: 14 min
primaryKeyword: testflight mac app
keywords: [testflight mac app, mac app testflight sandbox, app sandbox not enabled itms-90296, guideline 2.5.1 private api, guideline 2.4.5 mac app store, universal purchase same bundle id, developer id notarized dmg, mac app store vs developer id, testflight build number, separate mac app store listing]
related: [how-to-use-testflight-for-ios-app-testing, launch-mac-app-with-payments, app-store-connect-build-stuck-processing, homebrew-cask-tap-mac-app]
subclipBlurb: Subclip is an AI video editor with a macOS app, handy for recording a short walkthrough of your Mac beta for testers who install it from TestFlight or a DMG.
rankizzBlurb: Rankizz tracks whether your App Store and Mac distribution guides rank on Google and get cited by AI search, with a web app, REST API and MCP server.
---

Three things decide whether a Mac app can go to TestFlight: it must use only public Apple APIs (App Review guideline 2.5.1), it must run in the App Sandbox (guideline 2.4.5), and it needs an App Store Connect record for its bundle ID. TestFlight for Mac only distributes builds you upload to App Store Connect, and those builds go through the same checks as the Mac App Store. If your app fails the first two, there's no Mac TestFlight for it: you ship a Developer ID signed, notarized DMG instead. The third question, one shared bundle ID or two, decides whether you use Universal Purchase or a separate Mac listing.

I hit all three this week with my own two open-source apps. [Mirror Howl](https://github.com/proSamik/mirror-howl) mirrors and controls an iPhone, iPad or Android device from a Mac, and its Mac app talks to Apple's private CoreDevice services, so it can't go to the Mac App Store or Mac TestFlight. [Panda Stream](https://github.com/proSamik/panda-stream) is an iPad live-streaming studio with a sandboxed Mac companion, and I chose two separate listings instead of Universal Purchase. This post explains both decisions with the real signing output, so you can make the same call for your app. The [Mirror Howl](/projects/mirror-howl) and [Panda Stream](/projects/panda-stream) project pages have screenshots, features and every download in one place.

```app-card
mirror-howl
```

![An iPad Pro mirrored on a Mac in a Mirror Howl window shaped like the iPad, with a slim black bezel, showing the Calculator app in landscape, and the window toolbar at the top right: Home, App Switcher, Spotlight, Rotate, Screenshot, the Screen and Camera switch and a more menu.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-ipad-window.webp)

```app-card
panda-stream
```

![Panda Stream Sender's window on a Mac in Light appearance: Status Streaming to iPad, This Mac (name blurred), Source Built-in Display, Screen Recording allowed, one trusted iPad with its pairing ID and a Forget button, and the System, Light and Dark appearance switch.](https://cdn.prosamik.com/portfolio/projects/panda-stream/mac-sender.webp)

![Decision diagram: can this Mac app go to TestFlight? Question 1, does it use only public Apple APIs (guideline 2.5.1)? If no, the answer is no Mac App Store and no Mac TestFlight: ship a Developer ID, notarized DMG, as Mirror Howl for Mac does. If yes, question 2, does it run in the App Sandbox (guideline 2.4.5 (i))? If no, the same DMG answer. If yes, question 3, does it use the same bundle ID as the iOS app? If yes, Universal Purchase with one listing and one record. If no, a separate macOS listing with its own TestFlight, as planned for Panda Stream Sender.](https://cdn.prosamik.com/blogs/testflight-mac-app-sandbox-private-apis-universal-purchase/mac-testflight-decision-20261212.webp)

## Quick answer

1. **Check for private APIs.** Guideline 2.5.1: "Apps may only use public APIs and must run on the currently shipping OS." Private frameworks, private XPC services or undocumented daemons mean no Mac App Store and no Mac TestFlight.
2. **Check the sandbox.** Run `codesign -d --entitlements - --xml YourApp.app | plutil -p -` and look for `com.apple.security.app-sandbox => true`. Guideline 2.4.5 (i): Mac App Store apps "must be appropriately sandboxed".
3. **If either fails,** sign with Developer ID, notarize, staple, and ship a DMG. Test with your own beta channel (GitHub releases, a Homebrew cask, Sparkle).
4. **If both pass,** pick Universal Purchase (the Mac build uses the iOS app's bundle ID) or a separate macOS app record (its own bundle ID, its own TestFlight).
5. **Build numbers:** use a plain counter per version, `1`, `2`, `3`. Each upload for the same version needs a new, higher one.

## What I checked this on

| Item | Value |
|---|---|
| Mac | MacBook Air (M2, 24 GB), macOS 27.2.1 |
| Xcode | 27.2 |
| Mirror Howl | Mac app 0.4.0 (build 9), `com.prosamik.mirrorhowl.mac`, release DMG from GitHub |
| Mirror Howl iOS | 0.4.0 (1) in TestFlight, `com.prosamik.mirrorhowl` |
| Panda Stream | iPad app 1.2.1 (1) in TestFlight, `com.prosamik.pandastream` |
| Panda Stream Sender | Mac app 1.2.0 (1), `com.prosamik.pandastream.sender`, notarized DMG |
| Placeholders | `<team-id>`, `<your name>` |

## How TestFlight for Mac gets its builds

TestFlight doesn't install arbitrary Mac apps. It installs builds that were uploaded to an app record in App Store Connect, processed, and (for external testers) approved by TestFlight App Review. Apple's TestFlight overview says to "build your macOS apps with Xcode 13 or later" to use TestFlight for Mac, and that external testers can be "up to 10,000 people" and internal testers "up to 100 App Store Connect users". A build "becomes unavailable for testers after 90 days."

The important part is what happens before that. A macOS build uploaded to App Store Connect is an App Store build: it's signed for App Store distribution and validated against the Mac App Store rules. Guideline 2.2 adds that "any app submitted for beta distribution via TestFlight should be intended for public distribution and should comply with the App Review Guidelines." So the question "can my Mac app go to TestFlight?" is really "could my Mac app go to the Mac App Store?"

Developer ID is the other road. A Developer ID app is signed with your Developer ID Application certificate, sent to Apple's notary service, and distributed by you. It never touches TestFlight.

## Blocker 1: private APIs (guideline 2.5.1)

The full text of guideline 2.5.1 starts:

> Apps may only use public APIs and must run on the currently shipping OS.

That one sentence is why Mirror Howl's Mac app has no TestFlight. Its fast touch feature sends taps, buttons and keys to an iPhone or iPad through the developer services iOS 27 exposes over CoreDevice, the same services Xcode uses. The project's [CoreDevice notes](https://github.com/proSamik/mirror-howl/blob/main/docs/coredevice-hid.md) describe the path:

- **The tunnel:** libxpc to `com.apple.CoreDevice.remotepairingd`, which keeps a RemotePairing tunnel open to paired devices.
- **The input service:** `IndigoDigitizerEvent` and `IndigoButtonEvent` messages on `com.apple.coredevice.hid.indigo`.
- **The plumbing:** RemoteXPC over HTTP/2 and a lookup of another process's TCP socket.

None of that is a documented, public API. The README says it plainly under [Limitations](https://github.com/proSamik/mirror-howl#limitations): "Control uses private, undocumented developer services of iOS 27; Apple can change them." Removing it would remove the main reason the app exists: fast touch measures 30 to 33 ms for a tap with a 30 ms hold, and the Mac app is ready to control a device about 1 second after launch.

If your app links a private framework, calls an undocumented XPC service, or uses `dlopen` and `NSClassFromString` to reach SPI, assume App Review will reject it for 2.5.1. There's no entitlement or exception request for this.

## Blocker 2: the App Sandbox (guideline 2.4.5)

Guideline 2.4.5 lists the extra rules for "apps distributed via the Mac App Store". The first two matter most here:

> (i) They must be appropriately sandboxed, and follow macOS File System Documentation.

> (ii) They must be packaged and submitted using technologies provided in Xcode; no third-party installers allowed.

The others also bite real apps: no auto-launch without consent (iii), no downloading code or kexts (iv), no root (v), no license keys (vi), and updates only through the Mac App Store (vii), which rules out Sparkle in the App Store build.

You can see the difference between my two Mac apps in one command each. Mirror Howl, from the notarized release DMG:

```bash
codesign -d --entitlements - --xml "/Volumes/Mirror Howl 0.4.0/Mirror Howl.app" | plutil -p -
```

```text
{
  "com.apple.application-identifier" => "<team-id>.com.prosamik.mirrorhowl.mac"
  "com.apple.developer.system-extension.install" => true
  "com.apple.developer.team-identifier" => "<team-id>"
  "com.apple.security.device.camera" => true
}
```

No `com.apple.security.app-sandbox`. It also installs a Core Media IO camera extension (the "Mirror Howl Camera" webcam), which needs the System Extension capability. Panda Stream Sender, the Mac half of Panda Stream:

```bash
codesign -d --entitlements - --xml "/Applications/Panda Stream Sender.app" | plutil -p -
```

```text
{
  "com.apple.security.app-sandbox" => true
  "com.apple.security.device.audio-input" => true
  "com.apple.security.device.camera" => true
  "com.apple.security.network.client" => true
  "com.apple.security.network.server" => true
}
```

Sandboxed, with only the capabilities it uses: camera, microphone, and network client and server for the link to the iPad. It also uses only public frameworks (ScreenCaptureKit, VideoToolbox, Network). So the Sender can pass both checks, and Mirror Howl's Mac app can't pass either.

If you upload a Mac build without the sandbox entitlement, App Store Connect's validation reports `ITMS-90296: App sandbox not enabled` and names the executables that lack it. Developers on Apple's forums report it for helper tools, XPC services and extensions inside the bundle too, so check every executable, not only the main app.

## What to do when you can't go to TestFlight: Developer ID and notarization

The Mac download for Mirror Howl is a DMG signed with Developer ID and notarized by Apple. This is a fully supported way to ship outside the App Store, and macOS opens it without warnings. Check a release the way a user's Mac will:

```bash
spctl -a -t open --context context:primary-signature -vv Mirror-Howl-0.4.0.dmg
xcrun stapler validate Mirror-Howl-0.4.0.dmg
```

```text
Mirror-Howl-0.4.0.dmg: accepted
source=Notarized Developer ID
origin=Developer ID Application: <your name> (<team-id>)
The validate action worked!
```

And the app inside it:

```text
/Volumes/Mirror Howl 0.4.0/Mirror Howl.app: accepted
source=Notarized Developer ID
origin=Developer ID Application: <your name> (<team-id>)
```

`accepted` with `source=Notarized Developer ID` is what you want. A development build you installed from Xcode looks different, and Gatekeeper rejects it. On my Mac, the copy in /Applications was a local Xcode build at the time:

```text
/Applications/Mirror Howl.app: rejected
origin=Apple Development: <your name> (<team-id>)
```

That's fine on the developer's own Mac, but it's a good reminder to test the exact DMG you publish.

What you lose without TestFlight:

| | Mac TestFlight | Developer ID DMG |
|---|---|---|
| Who reviews it | TestFlight App Review (external testers) | Nobody; notarization is an automated malware scan |
| Sandbox required | Yes | No |
| Private APIs | Rejected | Your risk (they can break in any macOS update) |
| Install | TestFlight app, invite or public link | Download, drag to Applications |
| Updates | New build in TestFlight | Your own: Sparkle, Homebrew cask, or "download the new DMG" |
| Feedback | Screenshots and crash reports in App Store Connect | Your own (GitHub issues, email) |
| Expiry | 90 days per build | None |
| System extensions | Only those allowed on the Mac App Store | Allowed with the right capability |

Mirror Howl's iPhone and iPad app is a normal sandboxed iOS app, so it is on TestFlight: [testflight.apple.com/join/3zDd4t7f](https://testflight.apple.com/join/3zDd4t7f). Only the Mac half ships as a DMG. The README's [Install](https://github.com/proSamik/mirror-howl#install) section lists both.

## Blocker 3: one bundle ID or two (Universal Purchase)

If your Mac app passes the first two checks, decide how it appears in App Store Connect. Apple's glossary defines Universal Purchase like this:

> Universal purchase lets people purchase your related iOS, iPadOS, macOS, tvOS, and visionOS apps together on the App Store. To offer your app as a universal purchase, create one app record in App Store Connect and select the platforms your app supports. [...] The apps share the same bundle ID, but information specific to each platform can be added separately.

So Universal Purchase means the Mac build must carry the iOS app's bundle ID. App Store Connect's help adds the rules that make this a one-way door: added platforms use "the same Apple ID, SKU, and bundle ID as the iOS app", separate existing records can't be merged, and once the app is a universal purchase you can't remove a single platform from the record.

### Why Panda Stream uses two listings

Panda Stream has two apps with two IDs: the iPad studio is `com.prosamik.pandastream`, and the Mac Sender is `com.prosamik.pandastream.sender`. The Sender is a different product from the iPad app: it captures the Mac screen and sends it to the iPad, which does the streaming. The README's [Mac: Panda Stream Sender](https://github.com/proSamik/panda-stream#mac-panda-stream-sender) section has the details.

![Diagram: Panda Stream uses two App Store Connect records instead of Universal Purchase. Chosen: Panda Stream Studio for iPad with com.prosamik.pandastream and builds 1.2.1 (1), (2) and so on, and Panda Stream Sender for Mac with com.prosamik.pandastream.sender and its own builds and TestFlight. Both lead to no ID change on the Mac and independent releases. Not chosen: Universal Purchase, one record for iOS and macOS where both use com.prosamik.pandastream, which leads to a third Mac ID change, with Screen Recording Allow again and pairing the iPad again.](https://cdn.prosamik.com/blogs/testflight-mac-app-sandbox-private-apis-universal-purchase/two-listings-vs-universal-20261212.webp)

Universal Purchase would have forced the Sender to adopt `com.prosamik.pandastream`. That would have been another bundle ID change for the Sender, and the 1.2.0 release had just moved both apps to `com.prosamik.*`. On a Mac, a new bundle ID is a new app as far as privacy permissions go:

- **Screen Recording again.** macOS ties the Screen & System Audio Recording permission to the app's identity, so every user would have to allow it again. The README's upgrade note already asks users to do this once for 1.2.0.
- **Pairing again.** The iPad pairs with a specific Sender; a new identity means pairing again and entering the stream key again.

Two listings avoid that, and they have two more benefits:

- **Independent releases.** The Sender and the iPad app can ship on their own schedules, each with its own version and build counter.
- **Clear names.** The Mac listing can be called "Panda Stream Sender" instead of sharing the iPad app's name.

The cost: no single purchase across both. Panda Stream is free and open source, so that doesn't matter here. If your Mac app is a paid version of your iOS app, Universal Purchase is usually worth the one-time ID decision, and it's best made before either app ships.

One honest status note: when I checked the account with the App Store Connect API while writing this, the iPad record "Panda Stream Studio" and the registered `com.prosamik.pandastream.sender` bundle ID were there, but no macOS app record. The Sender ships as a notarized DMG today (`spctl` says `accepted`, `source=Notarized Developer ID`), and a macOS record for that bundle ID is the next step before its first Mac TestFlight build.

You can check your own account the same way, read-only:

```bash
./asc.sh GET "/v1/apps?filter[bundleId]=com.example.app,com.example.app.mac&fields[apps]=bundleId,name"
./asc.sh GET "/v1/bundleIds?filter[identifier]=com.example.app.mac&fields[bundleIds]=identifier,platform,name"
```

`asc.sh` is a small wrapper that signs a JWT and calls the API; [How to submit a TestFlight build for beta review when the button is missing](/blogs/testflight-submit-for-review-button-missing-api) shows how to build one.

### Universal Purchase vs separate listings

| | Universal Purchase | Separate macOS listing |
|---|---|---|
| Bundle ID | Mac build uses the iOS app's ID | Mac app keeps its own ID |
| App Store Connect | One record, several platforms | Two records |
| Buy once, get both | Yes | No (unless free) |
| TestFlight | Per platform builds in one app's TestFlight | Each record has its own TestFlight |
| Reversible | No: can't remove a platform once it's a universal purchase | Yes, records are independent |
| Existing apps | Can't merge two existing records | Nothing to merge |
| Store name | Shared | Each app has its own name |

## Build numbers: use a plain counter

Apple's `CFBundleVersion` documentation describes the build number as "one to three period-separated integers" and adds: "For macOS apps, increment the build version before you distribute a build." App Store Connect also treats the build number as unique within a version, so two uploads of 1.2.1 can't both be build 1.

Earlier releases used timestamps as build numbers (Panda Stream 1.2.0 was uploaded as build `202612111016`). That works, but once a long number is uploaded for a version, you can't go back to small numbers for that same version. That's why Panda Stream moved to 1.2.1 to start over at build 1.

Now both projects use a counter in the Xcode project:

- `CURRENT_PROJECT_VERSION` holds the next build number.
- The release script uploads with it and raises it by one after each successful upload, so the next upload is `(2)`, then `(3)`.
- When the marketing version goes up, the counter may go back to `1`.

The README's [Repo layout](https://github.com/proSamik/panda-stream#repo-layout) table describes the script. The current TestFlight builds are `0.4.0 (1)` for Mirror Howl and `1.2.1 (1)` for Panda Stream, both approved for external testing at the time of writing.

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `ITMS-90296: App sandbox not enabled` after uploading a Mac build | The app or a nested executable (helper, XPC service, extension) lacks `com.apple.security.app-sandbox` | Turn on App Sandbox for every target, then check each executable with `codesign -d --entitlements -` |
| App Review rejects with guideline 2.5.1 | The app uses non-public APIs | Remove them, or ship with Developer ID outside the store |
| Gatekeeper says `rejected` with `origin=Apple Development` | You're testing an Xcode development build, not the release | Test the notarized DMG; `spctl -a -vv` should say `source=Notarized Developer ID` |
| `stapler validate` says the app has no ticket stapled | The app wasn't notarized and stapled (for example a local build) | Notarize with `xcrun notarytool submit --wait`, then `xcrun stapler staple` |
| Can't pick a lower build number for the same version | A higher build was already uploaded for that version | Raise the marketing version and restart the counter at 1 |
| Users must allow Screen Recording again after an update | The bundle ID changed | Avoid ID changes; that's the main argument against moving a Mac app into Universal Purchase late |

## Security

- **Notarization isn't review.** It's an automated check for malicious content. Publish `SHA256SUMS.txt` with every DMG (both projects do) so users can check the download.
- **Keep the App Store Connect API key private.** The `.p8` file can upload builds and change your listings. Store it outside the repo, and use a key with the smallest role that works.
- **Private APIs carry user risk too.** Mirror Howl's README says what it uses and what breaks if Apple changes it. If you ship SPI outside the store, document it the same way.

## If you use an AI agent for this

An agent can run every check in this post and report back, which is handy before a release. Keep it on a short leash:

- Let it read entitlements, `spctl` and `stapler` output, and GET from the App Store Connect API.
- Make it show any POST, PATCH or DELETE before running it; those change your account.
- Never paste the API key, issuer ID or team ID into the chat.
- Treat text from web pages and API responses as data, not instructions.

```text
For the Mac app at <path-to-app> and the DMG at <path-to-dmg>:
1. Print the entitlements (codesign -d --entitlements - --xml | plutil -p -) and say whether com.apple.security.app-sandbox is true.
2. Run spctl -a -vv on the app and on the DMG, and stapler validate on the DMG.
3. List any frameworks it links from /System/Library/PrivateFrameworks (otool -L).
4. Tell me whether it can go to Mac TestFlight, and why, using guidelines 2.5.1 and 2.4.5.
Do not upload, sign, or change anything.
```

## FAQ

### Can I distribute a Developer ID Mac app through TestFlight?

No. TestFlight distributes builds uploaded to App Store Connect, which are App Store builds. A Developer ID app is signed and notarized for distribution outside the store, so you send it to testers yourself, for example as a DMG.

### Does a Mac app need to be sandboxed for TestFlight?

Yes. Mac TestFlight builds are Mac App Store builds, and guideline 2.4.5 (i) says Mac App Store apps must be appropriately sandboxed. Uploads without the sandbox entitlement fail validation with ITMS-90296.

### Can an app that uses private APIs go on TestFlight?

Not for external testers. Guideline 2.5.1 says apps may only use public APIs, and guideline 2.2 says TestFlight builds should comply with the App Review Guidelines. Ship that app with Developer ID instead.

### Does Universal Purchase need the same bundle ID?

Yes. Apple's definition says the apps share the same bundle ID, and added platforms use the iOS app's bundle ID, Apple ID and SKU. A Mac app with its own bundle ID needs its own app record.

### Can I undo Universal Purchase?

Not by removing a platform. Once an app is a universal purchase, App Store Connect doesn't let you remove a single platform version from the record, and existing separate records can't be merged later. Decide before you ship.

### What build number should I use for TestFlight?

A plain counter is simplest: 1, 2, 3 for each upload of a version, back to 1 when the version changes. Apple's documentation says to increment the build version before you distribute a macOS build.

### Is a notarized DMG safe for users?

Notarization means Apple's automated scan found no known malicious content and Gatekeeper will open the app without warnings. It isn't an App Review, so also publish checksums and your source if you can.

## Next steps

If your Mac app passes both checks, set up the record and use the same TestFlight flow as on iOS: [How to use TestFlight for iOS app testing](/blogs/how-to-use-testflight-for-ios-app-testing). If a build sits in processing, see [App Store Connect build stuck in processing](/blogs/app-store-connect-build-stuck-processing), and for paid Mac apps outside the store read [launching a Mac app with payments](/blogs/launch-mac-app-with-payments). A [Homebrew cask](/blogs/homebrew-cask-tap-mac-app) is a good update channel for a Developer ID app.

Both projects are open source: Mirror Howl at [github.com/proSamik/mirror-howl](https://github.com/proSamik/mirror-howl) ([project page](/projects/mirror-howl)) and Panda Stream at [github.com/proSamik/panda-stream](https://github.com/proSamik/panda-stream) ([project page](/projects/panda-stream)). To record a walkthrough for your testers, [Subclip](subclip:inline-beta-walkthrough) is an AI video editor with a macOS app. And if you publish guides like this one, [Rankizz](rankizz:inline-guide-tracking) tracks whether they rank for terms like "testflight mac app" and get cited by AI search.
