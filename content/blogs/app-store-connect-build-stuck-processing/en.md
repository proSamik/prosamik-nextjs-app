---
title: How to Fix a TestFlight Build Stuck in Processing in App Store Connect (What to Do, in Order)
seoTitle: How to Fix a TestFlight Build Stuck in Processing for Days
description: A build stuck in Processing for days? Check your app, wait 24 hours, contact Apple, then bisect. Mine was a folder named payload inside the app.
category: Apple App Store
publishedAt: 2026-12-11T23:30:00+05:30
updatedAt: 2026-12-12T22:30:00+05:30
order: 151
readTime: 16 min
primaryKeyword: testflight build stuck in processing
keywords: [app store connect build stuck in processing, testflight stuck in processing, testflight app stuck in processing, testflight processing too long, testflight processing time, how long does testflight processing take, app store connect build not showing, testflight build not showing up, app store connect build processing for days, buildUploads PROCESSING, build not showing in testflight, xcode upload succeeded but no build, altool build status, app store connect processing never finishes, ipa payload folder name, bisect ios build, STATE_ERROR.INVALID_STATE build upload]
related: [launch-ios-app-app-store-connect-api-agent, how-to-use-testflight-for-ios-app-testing, xcodegen-ai-coding-agent-project-yml, offline-web-renderer-ios-app-wkwebview, publish-ios-app-app-store-step-by-step]
subclipBlurb: Both apps in this story are Subclip's iPhone apps, and the folder that broke processing held the caption presets and fonts for Subclip's offline renderer.
rankizzBlurb: Rankizz tracks whether your iOS troubleshooting guides rank in Google and get cited by AI search, so you know people with the same stuck build can find them.
---

For ten days, every TestFlight build I uploaded sat in "Processing" in App Store Connect and never came out. Two apps, one account, dozens of uploads. The upload always said it succeeded. There was no error, no warning and no email. Apple Support, the Developer Forums and Feedback Assistant couldn't tell me why.

The cause was a folder inside my app called `payload`. Renaming it to `bundle-data` fixed both apps.

**Update, December 12: Apple confirmed it.** Apple's App Store team wrote back that processing fails with an internal error when the app bundle has a folder named `payload`, in any capitalization, next to the executable, because their processing mistakes that folder for the archive's own layout. Their fix is the same one I found: rename the folder (they suggested something like `web-assets`), update everything in the app that refers to the old name, and upload a new build. Details in [What Apple said](#what-apple-said).

This post is two things. First, the order I'd follow next time a build is stuck in Processing, so you don't lose ten days like I did. Second, the debugging story: how a minimal app and a bisect found a one-word problem that nobody else could see. IDs and keys are placeholders.

![What to do when a TestFlight build is stuck in Processing, in order: check your app, wait 24 hours, contact Apple Developer Support, post on the Developer Forums, file Feedback Assistant, then bisect with a minimal app](https://cdn.prosamik.com/blogs/app-store-connect-build-stuck-processing/todo-order-20261211b.webp)

## Quick answer

1. **Assume it can be your app.** Look at what changed since the last build that processed: new resources, new packages, new signing scripts. If your bundle causes it, Apple can't tell you, and it's on you to find.
2. **Wait 24 hours.** Processing is usually minutes, sometimes hours. Apple's [Upload builds](https://developer.apple.com/help/app-store-connect/manage-builds/upload-builds) page says a build has to be processed before it appears in App Store Connect, and that you get an email when it's done. No email after a full day means something is wrong.
3. **Contact Apple Developer Support** on the [Contact Us page](https://developer.apple.com/contact/), under Distribution, then TestFlight. Template below.
4. **Post on the Apple Developer Forums**, so other people with the same problem can find it.
5. **File a Feedback Assistant report** for App Store Connect.
6. **Bisect it yourself.** Upload a minimal one-screen app with the same bundle ID and signing. If it processes, add half of your real app back, upload, and repeat until one build sticks.

Mine: a folder reference named `payload` at the top of the `.app`. Every `.ipa` already has a top-level `Payload/` folder that holds the app. Apple has since confirmed that a folder named `payload` (any capitalization) next to the app's executable makes processing fail. Rename it and update the references.

## What I ran this on

| Item | Value |
|---|---|
| Apps | Two iOS apps on one account: Viral Captions by Subclip, and the AI video editor now called Studio App |
| Xcode | 27.2, builds from the terminal with `xcodebuild` |
| Project | Generated with XcodeGen from a `project.yml` |
| Upload tools | Xcode Organizer, `xcodebuild -exportArchive`, Transporter and `altool` (all behaved the same) |
| Checks | App Store Connect API with an API key (`.p8`) |
| Placeholders | `<app-id>`, `<key-id>`, `<issuer-id>`, `<delivery-uuid>`, `<upload-id>`, `app.example.myapp` |

## What happened, day by day

Around November 30 and December 1, 2026, I rebuilt both apps on a shared offline web renderer (the setup is in [building an offline web renderer for an iOS app with WKWebView](/blogs/offline-web-renderer-ios-app-wkwebview)). That added two folder references, copied into the `.app` as resources:

- `web`: the built renderer, about 47 MB and about 2,000 JS files.
- `payload`: about 1.6 MB, 35 files. A blank project, caption presets, GSAP, a HyperFrames runtime, a fonts stylesheet and the font files.

The Swift code found it like this:

```swift
let root = Bundle.main.url(forResource: "payload", withExtension: nil)
```

From December 1, every upload of both apps stayed in Processing. Forever.

| Date | What I did | Result |
|---|---|---|
| Dec 1 onward | Uploaded new builds of both apps, new versions and new build numbers | "UPLOAD SUCCEEDED", `altool` validation passed, build stuck in Processing |
| Dec 2, 4, 6 | Three rounds of email with Apple Developer Support on a Distribution / TestFlight case | No fix |
| Dec 6 | Forum post: "Builds stuck in Processing since Dec 1, 2026 on all apps (Xcode, Transporter and altool)" | 25 views, 0 replies |
| Dec 7 | Feedback Assistant: "All App Store Connect builds stuck in Processing for 6 days" | Closed: "Unable to diagnose with current information" |
| Dec 10 | New bundle ID and a brand-new App Store Connect app record | Still stuck |
| Dec 11 | Bisected with a minimal app | Found it in one evening |

Some details that made it feel like Apple's problem, not mine:

- The App Store Connect API showed the upload under `buildUploads` in state `PROCESSING`, and the build never appeared under `/v1/builds`.
- Deleting a stuck upload returned `409 STATE_ERROR.INVALID_STATE`.
- The same Viral Captions app had processed builds normally in July 2026.
- Every upload tool behaved the same, so it wasn't Xcode.

Every one of those is true, and none of them meant "not your app". The July builds didn't have the new folders. That was the clue I should have chased on day one.

## Step 0: Assume it can be your app

This is the step I skipped. I saw "stuck on every app, every tool" and decided App Store Connect was broken. It wasn't. Both apps had picked up the same change on the same day, so of course both broke.

Before you write to anyone, answer these:

- When did the last build that processed go up? What changed in the project since then?
- Did you add resources, folder references, a bundle, a framework, a Swift package or an app extension?
- Did you change signing, a build phase script or the export options?
- Do all your apps fail, or only the ones that share the change? A healthy app on the same account rules out account-level problems.

If the stuck builds share a change, keep it in mind through the next steps. You may end up in Step 5 anyway, but you'll know where to look.

## Step 1: Wait 24 hours

Processing normally takes minutes. On the day I fixed this, small builds took between 3 and 15 minutes. Apple does have slow days, so give it a full day before you report it. Apple's [Upload builds](https://developer.apple.com/help/app-store-connect/manage-builds/upload-builds) page doesn't promise a time: it says the build has to be processed before it appears in App Store Connect, and that you get an email when processing is complete. If a day goes by with no email and no build, stop waiting.

While you wait, check that the upload actually arrived. Recent versions of `altool` print a delivery UUID after the upload, and can report its status:

```bash
xcrun altool --upload-app -f App.ipa -t ios --apple-id <app-id> \
  --api-key <key-id> --api-issuer <issuer-id>

xcrun altool --build-status --delivery-id <delivery-uuid> \
  --api-key <key-id> --api-issuer <issuer-id>
```

`--apple-id` here is the app's numeric Apple ID from App Store Connect, not your login. The API key goes in `~/.appstoreconnect/private_keys/AuthKey_<key-id>.p8`, where `altool` finds it.

## Step 2: Contact Apple Developer Support

Go to Apple's [Contact Us page](https://developer.apple.com/contact/) (you'll sign in with your developer Apple ID), pick **Distribution**, then **TestFlight**, and choose email. Give them everything up front, so the first reply can be useful. This is close to what I sent, with placeholders:

```text
Subject: Builds stuck in Processing since <date> (<app name>, Apple ID <app-id>)

Hello,

Since <date>, every build I upload for <app name> (Apple ID <app-id>, bundle ID
<bundle-id>) stays in Processing in App Store Connect. The oldest has been there
<n> days.

- Upload succeeds every time ("UPLOAD SUCCEEDED"), with Xcode, Transporter and altool.
- No error, no warning and no email from App Store Connect.
- The App Store Connect API shows the buildUploads in state PROCESSING. The build
  never appears under /v1/builds.
- Deleting a stuck upload returns 409 STATE_ERROR.INVALID_STATE.
- Last build that processed normally: <version> (<build>) on <date>.
- What changed since then: <your list>.

Stuck uploads (version, build number, upload time, delivery UUID):
- <version> (<build>), <time>, <delivery-uuid>
- <version> (<build>), <time>, <delivery-uuid>

Could you check why processing doesn't finish, and whether anything in the
binary is blocking it?

Thanks,
<name>
<team ID>
```

![Apple Developer Support case for a TestFlight build stuck in Processing, with three support emails on December 2, 4 and 6, 2026 and no fix](https://cdn.prosamik.com/blogs/app-store-connect-build-stuck-processing/support-case-20261211.webp)

Three rounds of email, no fix. I don't blame them much: from the outside, my upload looked fine.

## Step 3: Post on the Developer Forums

Post in [App Store Distribution & Marketing, App Store Connect](https://developer.apple.com/forums/topics/app-store-distribution-and-marketing/app-store-distribution-and-marketing-app-store-connect) on the [Apple Developer Forums](https://developer.apple.com/forums/). Say what happens, what you tried, and what the API shows. The forum is public, so leave out app IDs you don't want indexed.

![Apple Developer Forums post about App Store Connect builds stuck in Processing since December 1, 2026, with 25 views and no replies](https://cdn.prosamik.com/blogs/app-store-connect-build-stuck-processing/forum-post-20261211.webp)

25 views, 0 replies. Still worth doing: if this post had existed then, the next person would have found it.

## Step 4: File a Feedback Assistant report

Open [Feedback Assistant](https://feedbackassistant.apple.com/) (Apple explains it on its [bug reporting page](https://developer.apple.com/bug-reporting/)), choose **App Store Connect** and **Incorrect/Unexpected Behavior**. Add the app name, Apple ID, the stuck build numbers and the delivery UUIDs.

![Feedback Assistant report for App Store Connect builds stuck in Processing, closed by Apple as "Unable to diagnose with current information"](https://cdn.prosamik.com/blogs/app-store-connect-build-stuck-processing/feedback-report-20261211.webp)

"Recent Similar Reports: None" was the honest answer. Nobody else had my bug, because my bug was in my app.

## The detour: a new bundle ID

On day ten I made a brand-new bundle ID and a brand-new App Store Connect app record, and uploaded the same app to it. Stuck.

That test only tells you one thing: the problem isn't tied to the old app record. If the problem is inside your binary, a new bundle ID carries the same binary to a new place. Skip this one unless you have a reason to suspect the record itself.

## Step 5: Debug it yourself

This is what found it, on December 11. Here's the order I'd repeat.

### Check that the upload really arrived

First, rule out the upload. The App Store Connect API lists the files of each upload:

```text
GET /v1/apps/{app-id}/buildUploads                 # state: PROCESSING or COMPLETE
GET /v1/buildUploads/{upload-id}/buildUploadFiles  # assetDeliveryState per file
GET /v1/builds?filter[app]={app-id}                # the build only appears after processing
```

Every file of my stuck uploads (the `.ipa`, a `DTAppAnalyzerExtractorOutput` zip and an asset description XML) showed `assetDeliveryState` `COMPLETE`, the same set of files as a healthy app. So the files reached Apple. The hang was later, inside processing.

A small Python script polls this for you. It needs `pip install pyjwt cryptography`:

```python
import time, jwt, requests

KEY_ID, ISSUER, APP_ID = "<key-id>", "<issuer-id>", "<app-id>"
KEY = open("<path-to>/AuthKey_<key-id>.p8").read()

def token():
    now = int(time.time())
    return jwt.encode({"iss": ISSUER, "iat": now, "exp": now + 1200, "aud": "appstoreconnect-v1"},
                      KEY, algorithm="ES256", headers={"kid": KEY_ID})

def get(path):
    r = requests.get("https://api.appstoreconnect.apple.com" + path,
                     headers={"Authorization": f"Bearer {token()}"})
    r.raise_for_status()
    return r.json()

while True:
    for u in get(f"/v1/apps/{APP_ID}/buildUploads?limit=5")["data"]:
        a = u["attributes"]
        print(a.get("cfBundleShortVersionString"), a.get("cfBundleVersion"), a.get("state"))
    time.sleep(60)
```

A build that finishes moves to `COMPLETE` and shows up in `/v1/builds` with `processingState` `VALID`. More on the API, keys and tokens in [automating App Store Connect with the API](/blogs/launch-ios-app-app-store-connect-api-agent).

### Use a healthy app as a control

Other apps on the same account, without Swift packages or these folders, processed in about 4 minutes that same day. That rules out the account, agreements, certificates and an Apple outage in one go. If you only have one app, the minimal app below does the same job.

### Things I fixed that weren't the cause

**Signing of Swift package bundles.** I found that the resource bundles of four Swift packages (RevenueCat, PostHog, ZIPFoundation and PLCrashReporter) were signed with the **Apple Development** certificate inside the App Store build. A post-build script signed them at archive time with the development identity, and the export step never re-signed them. I switched Release to sign with Apple Distribution from the start:

```yaml
    settings:
      configs:
        Release:
          CODE_SIGN_STYLE: Manual
          CODE_SIGN_IDENTITY: Apple Distribution
          PROVISIONING_PROFILE_SPECIFIER: <profile-name>
```

Worth fixing. Builds still stuck. Removing the script entirely made the upload fail immediately with `ITMS-90035`, "Code object is not signed at all", so those bundles do need signing; they just need the right identity.

**Removing things one by one.** I removed PostHog: still stuck. Removed the `web` folder: still stuck. Removed four commercial fonts from `payload`: still stuck. Guessing one piece at a time is slow when each test costs an upload and a wait. Time for a real method.

### Bisect with a minimal app

The method: build a tiny one-screen SwiftUI app with the **same bundle ID and the same signing**. Upload it. If it processes, the account and the app record are fine. Then add half of your real app back, upload, and see which half sticks. Keep splitting.

With XcodeGen the minimal app is a few lines. Swap folders in and out of `sources` and regenerate:

```yaml
name: MinimalProbe
options:
  bundleIdPrefix: app.example
  deploymentTarget:
    iOS: "18.0"
targets:
  MinimalProbe:
    type: application
    platform: iOS
    sources:
      - path: Sources                 # one ContentView with a Text
      - path: Resources/payload       # the folder under test
        type: folder
        buildPhase: resources
    info:
      path: Info.plist
      properties:
        CFBundleDisplayName: Probe
        UILaunchScreen: {}
        ITSAppUsesNonExemptEncryption: false
    settings:
      base:
        PRODUCT_BUNDLE_IDENTIFIER: app.example.myapp   # the real app's bundle ID
        DEVELOPMENT_TEAM: <team-id>
        CURRENT_PROJECT_VERSION: "1000"                 # a new, higher build number each upload
        MARKETING_VERSION: "1.0"
```

If you haven't used XcodeGen, [using XcodeGen with an AI coding agent](/blogs/xcodegen-ai-coding-agent-project-yml) covers `project.yml`, folder references and signing from the terminal.

Here's every test build that evening:

| Test build | Result |
|---|---|
| Minimal app, one screen | Processed (about 15 min that evening; times varied from 3 to 15 min that day) |
| Minimal, without Sign in with Apple | Processed |
| Minimal + all Swift packages + the signing script | Processed (about 7 min) |
| Minimal + Info.plist keys, privacy manifest, asset catalog | Processed (about 11 min) |
| Minimal + all real resources (web, payload, plist, assets) | **Stuck** |
| Minimal + `web` folder only | Processed |
| Minimal + `payload` folder only | **Stuck** |
| Minimal + payload fonts only | **Stuck** |
| Minimal + payload without fonts | **Stuck** |
| Minimal + full payload contents, folder renamed `bundle-data` | Processed in about 4 min |
| Minimal + a folder named `payload` with one text file | **Stuck** |

I also uploaded a minimal build under the Viral Captions app. It processed in about 3 minutes, so that app record was healthy too.

![Bisect tree of TestFlight test builds: packages, Info.plist and the web folder processed, while every build with a folder named payload stayed stuck in Processing](https://cdn.prosamik.com/blogs/app-store-connect-build-stuck-processing/bisect-tree-20261211.webp)

The two "payload" splits are the interesting row. The fonts alone stuck, and everything except the fonts stuck too. When both halves of something fail, the problem is usually what the halves share, not what's in them. Here they shared a folder name. The last two tests confirm it from both sides: the same 35 files under another name processed, and one text file under the name `payload` stuck.

## Why a folder named payload

An `.ipa` is a zip. Inside it is a top-level folder called `Payload/` that holds your `.app`. My folder reference put a second folder with the same name (lowercase) right inside the app:

```text
App.ipa
  Payload/
    App.app/
      payload/        <- mine
      web/
      ...
```

![An .ipa contains Payload/App.app, so a folder named payload inside the app gets stuck in Processing, while the same files renamed bundle-data process in minutes](https://cdn.prosamik.com/blogs/app-store-connect-build-stuck-processing/ipa-payload-clash-20261211.webp)

At first this was only my inference from the bisect. Apple has now confirmed it.

### What Apple said

A few days after the fix, Apple's App Store team emailed about the stuck builds. The technical part, quoted:

> Each app bundle contains a folder of web assets named "payload" next to the executable. Our processing fails on a folder with that name in any capitalization, because it mistakes the folder for an archive layout.
>
> Please rename the folder in both apps, e.g. to web-assets. You also need to update anything in the app that refers to the old name. You can then upload new builds.

What that means in practice:

- **The name is the problem, not the contents.** That matches the bisect: one text file in a folder called `payload` stuck, and all 35 files under another name processed.
- **Any capitalization counts.** `payload`, `Payload` and `PAYLOAD` next to your executable all trigger it, so don't just change the case.
- **It fails inside Apple's pipeline.** The build stays in Processing; the upload tools report success and you get no error email. That's why nothing on my side showed a problem.
- **Renaming is the whole fix.** Pick any other name and update the code that looks the folder up by name.

## The fix

Rename the folder and update the lookups. In `project.yml`:

```yaml
    sources:
      - path: Resources/bundle-data     # was Resources/payload
        type: folder
        buildPhase: resources
```

In Swift:

```swift
let root = Bundle.main.url(forResource: "bundle-data", withExtension: nil)
let presets = Bundle.main.url(forResource: "bundle-data/caption-presets", withExtension: "json")
```

Then `xcodegen generate`, archive, export and upload as usual. I rebuilt both real apps with the rename and uploaded them. The video editor, the full app with every package, the web renderer and all the fonts, went from upload to a valid TestFlight build in about 2 minutes, after ten days of nothing.

To check a build before you upload it, list what's at the top of your app:

```bash
unzip -l App.ipa | awk '{print $4}' | grep -E '^Payload/[^/]+\.app/[^/]+/?$' | sort -u
```

If you see `Payload/App.app/payload/` (or any name that looks like a packaging folder), rename it.

## Other things that can stall processing

My cause was unusual. These are more commonly reported, so check them too. Treat them as things to look at, not guarantees:

- **Pending agreements.** Open Business in App Store Connect and accept any new Paid Apps or program agreements. Your Account Holder has to do it.
- **Build number reused or lower** than one already uploaded for the same version.
- **Missing export compliance.** Set `ITSAppUsesNonExemptEncryption` in Info.plist, or the build waits for an answer in App Store Connect (that one shows as "Missing Compliance", not Processing).
- **Wrong signing identity** on nested code: frameworks, extensions or package bundles signed for development.
- **Odd things in the bundle:** symlinks, very large numbers of files, file names with unusual characters, or folder names that clash with packaging names, like mine.
- **App extensions or watch apps** whose bundle IDs or versions don't match the main app.
- **An Apple outage.** Check Apple's System Status page for App Store Connect and TestFlight.
- **Nothing wrong at all.** Busy days happen. That's what the 24-hour wait is for.

## A bonus lesson: TestFlight replaces your dev install

One surprise from the bisect: some test builds were installed through TestFlight on my phone, and they replaced the dev build I'd installed from Xcode. A TestFlight build with a higher build number wins over your local install of the same bundle ID. If you run probe builds under the real bundle ID, give your local dev builds a build number at least as high as the latest test build, or turn off automatic updates in TestFlight for that app. Setting up testers is in [using TestFlight for iOS app testing](/blogs/how-to-use-testflight-for-ios-app-testing).

## What went wrong first

| What I did | Why it didn't help |
|---|---|
| Assumed App Store Connect was broken because two apps failed | Both apps shared the same new folder |
| Waited for Support, the forum and Feedback Assistant | From outside, the upload looked fine; nobody else had the bug |
| Created a new bundle ID and app record | The problem was inside the binary, which came along |
| Removed parts one at a time (PostHog, web folder, fonts) | Slow, and the name stayed the same every time |
| Removed the package signing script | Upload failed with `ITMS-90035`, those bundles must be signed |

## Troubleshooting

| Symptom | Likely cause | What to do |
|---|---|---|
| "UPLOAD SUCCEEDED" but no build in TestFlight after hours | Still processing, or stuck | Check `buildUploads` state and give it a full day |
| `buildUploads` stays `PROCESSING`, files are `COMPLETE` | Delivered, but processing hangs | Bisect with a minimal app under the same bundle ID |
| Delete returns `409 STATE_ERROR.INVALID_STATE` | You can't cancel an upload mid-processing | Leave it, upload a new build number |
| Every app on the account is stuck | Agreements, outage, or a change all apps share | Check Business, System Status, then what changed |
| Only apps with a recent change are stuck | Something in the binary | Bisect that change |
| `ITMS-90035` "Code object is not signed at all" | Nested bundles not signed | Sign them, with Apple Distribution for App Store builds |
| A new bundle ID is also stuck | The problem travels with the binary | Stop changing records, start bisecting |
| A TestFlight build replaced your dev install | Higher build number from TestFlight | Raise the local build number |

## Security

- **Keep the `.p8` key out of the repo and out of the chat.** Point scripts to the path; `.gitignore` `*.p8`.
- **Blur IDs before you post.** Case IDs, Feedback numbers and app IDs don't need to be public. I blurred mine in the screenshots above.
- **Probe builds are real builds.** A minimal app uploaded under your real bundle ID can be added to TestFlight. Don't add testers to it, and don't submit it for review.
- **Don't ship debug identities.** Check which certificate signed every nested bundle in your App Store build: `codesign -dvv` on each `.bundle` and `.framework`.

## If you use an AI agent for this

The bisect is a good job for an agent, because it's boring and exact:

- Give it the minimal `project.yml`, the list of things to add back, and a rule: one change per upload, a new build number each time.
- Let it upload with `altool` and the API key flags, then poll `buildUploads` with the script above.
- Ask it to keep the results table up to date after each build, the same shape as mine.
- Tell it to stop and report as soon as two halves both fail, because that means look at what they share.
- Keep the key path in an environment variable so it never prints the key.

## Test it with an agent

```text
My App Store Connect builds are stuck in Processing. In this repo:
1) List what changed in the Xcode project, resources and signing since the git
   tag <last-good-tag>. 2) Archive and export the app, then list the top level of
   the .app inside the .ipa with unzip -l, and flag any folder whose name matches
   an .ipa packaging folder (Payload, payload, Symbols, SwiftSupport).
3) Run codesign -dvv on every .bundle and .framework inside the .app and report
   which certificate signed each one. 4) Don't upload anything. Report each step
   as OK or the exact problem.
```

## FAQ

### How long should App Store Connect processing take?

Usually minutes. My small test builds took 3 to 15 minutes on the same day. Apple doesn't publish a limit; its [Upload builds](https://developer.apple.com/help/app-store-connect/manage-builds/upload-builds) page only says you get an email when processing is complete. After a full day with no email, treat it as stuck.

### Why does my build say upload succeeded but never appear in TestFlight?

The upload and processing are separate steps. "Upload succeeded" only means Apple received the files. Check `GET /v1/apps/{id}/buildUploads`: if the state stays `PROCESSING`, the files arrived and processing hasn't finished. The build appears in `/v1/builds` only after processing.

### Can I cancel or delete a build that is stuck in Processing?

Not that I found. Deleting a stuck upload through the API returned `409 STATE_ERROR.INVALID_STATE`. Upload a new build with a higher build number instead.

### Does a new bundle ID fix a build stuck in Processing?

Only if the problem is the app record. If the problem is inside your binary, the new bundle ID gets the same stuck build. Mine did.

### Can a folder name really stop App Store Connect processing?

Yes, and Apple confirmed it. A folder named `payload` in any capitalization next to the app's executable makes processing fail, because Apple's processing mistakes it for the archive layout. In my case it stuck every build even with a single text file in it, and the same files under `bundle-data` processed in about 4 minutes.

### Will Apple Developer Support find the cause for me?

Eventually, maybe. During the ten days, Support couldn't point to the cause and Feedback Assistant closed my report as unable to diagnose. Days after I had fixed it myself, Apple's App Store team emailed with the exact cause. So contact them, but start bisecting in parallel; your own bisect can be faster than the answer.

## Next steps

If your build is stuck right now, do Step 0 today, not on day ten. To script uploads and status checks, read [automating App Store Connect with the API](/blogs/launch-ios-app-app-store-connect-api-agent); for the minimal probe app, [using XcodeGen with an AI coding agent](/blogs/xcodegen-ai-coding-agent-project-yml); and once builds flow again, [using TestFlight for iOS app testing](/blogs/how-to-use-testflight-for-ios-app-testing). The folder that started this belongs to the offline renderer behind [Subclip](subclip:inline-asc-processing)'s iPhone apps.
