---
title: How to Ship a Notarized DMG, Sideload IPA and APK in One GitHub Release
seoTitle: How to Ship a Notarized DMG, IPA and APK in One Release
description: One script builds a notarized Mac DMG, a sideload IPA and a signed APK, writes SHA256SUMS and uploads them to a GitHub release. Real commands and checks.
category: Deployment
publishedAt: 2026-12-12T10:44:00+05:30
updatedAt: 2026-12-12T10:44:00+05:30
order: 158
readTime: 16 min
primaryKeyword: notarize mac app github release
keywords: [notarize mac app github release, notarytool submit wait, stapler staple dmg, spctl notarized developer id, developer id dmg notarization script, sideload ipa altstore sideloadly, unsigned ipa for sideloading, apksigner verify release apk, sha256sums github release, gh release upload clobber]
related: [change-bundle-id-without-losing-settings-ios-macos-android, electron-release-pipeline-multi-os-resumable, homebrew-cask-tap-mac-app, launch-mac-app-with-payments]
subclipBlurb: Subclip is an AI video editor with a macOS app that can connect MCP servers, which suits recording a short install walkthrough for each release.
rankizzBlurb: Rankizz tracks whether your release and deployment guides rank on Google and get cited by AI search, with a web app, REST API and MCP server.
---

To ship a Mac app outside the App Store, you sign it with a **Developer ID Application** certificate and the hardened runtime, send it to Apple's notary service with `notarytool`, staple the ticket with `stapler`, and check the result with `spctl`, which should say **"source=Notarized Developer ID"**. If the same project also has an iPhone or iPad app and an Android app, one script can build all three installable files, write their checksums and attach everything to a GitHub release.

This post walks through `scripts/release-assets.sh` from two of my open-source projects: **Mirror Howl** ([GitHub](https://github.com/proSamik/mirror-howl), [project page](/projects/mirror-howl)) (Mac DMG with a camera system extension, iPhone and iPad IPA, Android APK) and **Panda Stream** ([GitHub](https://github.com/proSamik/panda-stream), [project page](/projects/panda-stream)) (Mac DMG, iPad IPA, plus TestFlight). Then it verifies the real v0.4.0 and v1.2.0 release files with `spctl`, `stapler`, `codesign`, `apksigner` and `shasum`, so you can see what correct output looks like. Team IDs are replaced with `<team-id>`.

```app-card
mirror-howl
```

![Mirror Howl's device list on a Mac: a paired iPhone sharing its screen, an iPad that is connected, and two realme narzo N53 Android phones, one not connected and one sharing its screen and showing, each with a Webcam switch, Start or Stop Sharing and Open, with Pair New Device and the settings gear at the top.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-device-list.webp)

```app-card
panda-stream
```

![Panda Stream Sender's window on a Mac in Light appearance: Status Streaming to iPad, This Mac (name blurred), Source Built-in Display, Screen Recording allowed, one trusted iPad with its pairing ID and a Forget button, and the System, Light and Dark appearance switch.](https://cdn.prosamik.com/portfolio/projects/panda-stream/mac-sender.webp)

![Diagram: scripts/release-assets.sh turns one tag into three installable files. A clean checkout of tag v0.4.0 with the version from project.yml feeds three rows. Mac: xcodebuild Release unsigned, codesign with Developer ID, the hardened runtime and a timestamp, notarytool submit with wait then stapler staple for the app and then the DMG, and spctl reporting Notarized Developer ID for the .dmg. iPhone and iPad: xcodebuild for iOS unsigned, then ad-hoc signing with the App Group (Mirror Howl) or stripping signatures (Panda Stream) and zipping a Payload folder, giving a -sideload.ipa that AltStore and Sideloadly re-sign. Android: Gradle assembleRelease, signed with APK Signature Scheme v2 with a release key kept outside the repo, giving an .apk. All three go into SHA256SUMS.txt, then gh release upload with clobber.](https://cdn.prosamik.com/blogs/notarized-dmg-sideload-ipa-apk-github-release/release-pipeline-20261212.webp)

## Quick answer

```bash
# Mac: sign inside out, notarize, staple, wrap in a DMG, sign, notarize, staple, check
codesign --force --options runtime --timestamp --sign "Developer ID Application" --entitlements app.plist "MyApp.app"
ditto -c -k --keepParent "MyApp.app" app.zip
xcrun notarytool submit app.zip --key AuthKey_<key-id>.p8 --key-id <key-id> --issuer <issuer-id> --wait
xcrun stapler staple "MyApp.app"
hdiutil create -volname "MyApp 1.0" -srcfolder dmg-folder -fs HFS+ -format UDZO MyApp-1.0.dmg
codesign --sign "Developer ID Application" --timestamp MyApp-1.0.dmg
xcrun notarytool submit MyApp-1.0.dmg --key AuthKey_<key-id>.p8 --key-id <key-id> --issuer <issuer-id> --wait
xcrun stapler staple MyApp-1.0.dmg
spctl -a -vv -t open --context context:primary-signature MyApp-1.0.dmg   # source=Notarized Developer ID

# Then the sideload IPA (unsigned or ad-hoc), the APK, checksums and the upload
shasum -a 256 MyApp-1.0.dmg MyApp-1.0-sideload.ipa MyApp-1.0.apk > SHA256SUMS.txt
gh release upload v1.0 MyApp-1.0.dmg MyApp-1.0-sideload.ipa MyApp-1.0.apk SHA256SUMS.txt --clobber
```

The rest of this post explains each line, the checks that stop a bad release, and how to verify a release you downloaded.

## What I worked with

| Item | Value |
|---|---|
| Mac | MacBook Air, macOS 27.2.1, Xcode with `notarytool`, `stapler`, `spctl` |
| Scripts | `scripts/release-assets.sh` in `proSamik/mirror-howl` (218 lines) and `proSamik/panda-stream` (378 lines) |
| Releases checked | Mirror Howl v0.4.0, Panda Stream v1.2.0, downloaded with `gh release download` into a scratch folder and deleted afterwards |
| Android tools | Android build tools 37.0.0 (`apksigner`, `aapt2`) |
| Placeholders | `<team-id>`, `<key-id>`, `<issuer-id>`, `<name>` |

## What a release contains

| Project | File | Size | What it is |
|---|---|---|---|
| Mirror Howl v0.4.0 | `Mirror-Howl-0.4.0.dmg` | 7,982,761 bytes | Mac app, Developer ID signed, notarized and stapled |
| | `Mirror-Howl-0.4.0-sideload.ipa` | 3,701,394 bytes | iPhone and iPad app for AltStore and Sideloadly |
| | `Mirror-Howl-0.4.0.apk` | 25,819,664 bytes | Android app |
| | `SHA256SUMS.txt` | 273 bytes | checksums of the three |
| Panda Stream v1.2.0 | `Panda-Stream-Sender-1.2.0.dmg` | 2,717,044 bytes | Mac app, notarized |
| | `Panda-Stream-1.2.0-sideload.ipa` | 2,866,479 bytes | iPad app, unsigned |
| | `Panda-Stream-1.2.0-SHA256SUMS.txt` | 194 bytes | checksums |

Panda Stream's iPad app also goes to TestFlight from the same script; the README's [Download](https://github.com/proSamik/panda-stream#download) section covers both routes, and Mirror Howl's is under [Install](https://github.com/proSamik/mirror-howl#install). The [Mirror Howl](/projects/mirror-howl) and [Panda Stream](/projects/panda-stream) project pages have screenshots, features and every download in one place.

## What you need once

- **A Developer ID Application certificate** in the login keychain (Apple Developer Program). This is what Gatekeeper trusts outside the App Store.
- **An App Store Connect API key** (`.p8`, key ID, issuer ID) for `notarytool`. Mirror Howl reads them from `~/.mirror-howl/release.env`, Panda Stream from `~/.appstoreconnect/panda-stream.env`; the key file lives in `~/.appstoreconnect/private_keys/`. None of it is in the repo.
- **Developer ID provisioning profiles** if the Mac app uses restricted capabilities. Mirror Howl's camera is a system extension, which needs `com.apple.developer.system-extension.install` on the app and a profile for both the app and the extension.
- **An Android release key** outside the repo. Mirror Howl reads `~/.mirror-howl/keystore.properties`; `install-android.sh --release` makes a key the first time and warns "Keep it: every update must be signed with it."
- **`gh`** signed in with write access to the repository, and the release already created (`gh release create v0.4.0`).

The script's `--help` prints the same list by echoing the comment block at the top of the file (keep the `sed` line range in step with that block, or it prints lines of code too):

```text
Builds the files people install directly for the current version (project.yml MARKETING_VERSION) and uploads them
to the matching GitHub release (v<version>):

  Mirror-Howl-<version>.dmg           Mac app, Developer ID signed, notarized and stapled
  Mirror-Howl-<version>-sideload.ipa  iPhone and iPad app for AltStore, Sideloadly and similar (re-signed by them)
  Mirror-Howl-<version>.apk           Android app, signed with the release key in ~/.mirror-howl
  SHA256SUMS.txt                      checksums of the above

  scripts/release-assets.sh                 build everything and upload it
  scripts/release-assets.sh --no-upload     build only (files stay in the output folder)
  scripts/release-assets.sh --testflight    also archive the iPhone and iPad app and upload it to TestFlight
  scripts/release-assets.sh --only mac,ios,android   build only some of them
```

## Step 0: Refuse to build from the wrong commit

A release file must match its tag. Mirror Howl's script reads the version from `project.yml` and stops unless HEAD contains the tag and nothing is uncommitted:

```bash
VERSION="$(sed -n 's/^ *MARKETING_VERSION: *"\{0,1\}\([0-9.]*\)"\{0,1\}$/\1/p' project.yml | head -1)"
TAG="v$VERSION"
if ! git merge-base --is-ancestor "$TAG" HEAD 2>/dev/null || [ -n "$(git status --porcelain)" ]; then
  [ "${ALLOW_UNTAGGED:-0}" = 1 ] || fail "HEAD is not a clean checkout of $TAG. Tag the release first (or ALLOW_UNTAGGED=1 to build anyway)."
fi
```

"Part of HEAD" rather than "equal to HEAD" is deliberate: the TestFlight step commits a raised build number after the tag. Panda Stream also checks that the iPad and Mac projects carry the same `MARKETING_VERSION` and that the GitHub release exists before building anything.

## Step 1: Build the Mac app and sign it inside out

Mirror Howl builds unsigned with `xcodebuild` and signs afterwards, so the release identity and entitlements are exactly what the script says:

```bash
XCODE_SETTINGS=(BUNDLE_ID_PREFIX="$PREFIX" DEVELOPMENT_TEAM="$TEAM" TeamIdentifierPrefix="$TEAM." CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO CODE_SIGN_IDENTITY=)
xcodebuild -project MirrorHowl.xcodeproj -scheme MirrorHowlMac -configuration Release -destination 'generic/platform=macOS' \
  -derivedDataPath "$WORK/mac" "${XCODE_SETTINGS[@]}" -quiet build
```

`TeamIdentifierPrefix` is passed by hand because it's empty when signing is off, and the camera extension's Mach service name in Info.plist needs it.

Then it copies the Developer ID profiles in, writes the entitlements with PlistBuddy, and signs the nested extension **before** the app that contains it (signing the outer bundle seals the inner one, so the inner one has to be final first):

```bash
sign=(codesign --force --options runtime --timestamp --sign "Developer ID Application")
"${sign[@]}" --entitlements "$WORK/camera.plist" "$ext"
"${sign[@]}" --entitlements "$WORK/mac.plist" "$app"
codesign --verify --deep --strict "$app"
```

- `--options runtime` turns on the **hardened runtime**, which notarization requires.
- `--timestamp` adds a secure timestamp from Apple, also required, and it keeps the signature valid after the certificate expires.
- No `get-task-allow` entitlement: that's the debugging permission Xcode adds to development builds, and notarization rejects it.

Panda Stream archives with a small xcconfig that forces manual Developer ID signing instead, then checks the result before going further:

```bash
sig="$(codesign -dvv "$app" 2>&1)"; ents="$(codesign -d --entitlements - "$app" 2>/dev/null)"
[[ "$sig" == *"Authority=Developer ID Application"* ]] || fail "the Mac app is not signed with Developer ID."
[[ "$sig" == *"(runtime)"* ]] || fail "the Mac app does not use the hardened runtime."
[[ "$ents" != *get-task-allow* ]] || fail "the Mac app still allows debugging (get-task-allow)."
assert_no_secrets "$app"
```

`assert_no_secrets` greps the built app for every value in the developer's git-ignored `Config/Secrets.local.xcconfig` (stream keys, API keys), and the build blanks them on the command line too. A public build should never contain the maintainer's personal defaults.

## Step 2: Notarize and staple the app, then the DMG

```bash
NOTARY=(--key "$ASC_KEY_PATH" --key-id "$ASC_KEY_ID" --issuer "$ASC_ISSUER_ID")
notarize() { xcrun notarytool submit "$1" "${NOTARY[@]}" --wait --timeout 1h | tail -3; }

ditto -c -k --keepParent "$app" "$WORK/app.zip"
notarize "$WORK/app.zip"
xcrun stapler staple "$app"
```

`notarytool` can't take a bare `.app`, so the app goes up as a zip made with `ditto` (which keeps the bundle's metadata). `--wait` blocks until Apple answers. Stapling attaches the notarization ticket to the app itself, so Gatekeeper can check it without asking Apple's servers, for example on a Mac that's offline at first launch. You staple the `.app`, not the zip.

Then the disk image, with an Applications shortcut so users can drag the app across:

```bash
mkdir -p "$WORK/dmg" && ditto "$app" "$WORK/dmg/Mirror Howl.app" && ln -s /Applications "$WORK/dmg/Applications"
hdiutil create -quiet -volname "Mirror Howl $VERSION" -srcfolder "$WORK/dmg" -fs HFS+ -format UDZO "$dmg"
codesign --sign "Developer ID Application" --timestamp "$dmg"
notarize "$dmg"
xcrun stapler staple "$dmg"
xcrun stapler validate "$dmg"
spctl -a -vv -t open --context context:primary-signature "$dmg"
spctl -a -vv "$app"
```

Mirror Howl notarizes twice (the app, then the DMG) so that both the app inside and the DMG carry a stapled ticket. Panda Stream notarizes only the signed DMG, which also covers the app inside it; it uses `--output-format json` and fetches the notary log when the status isn't `Accepted`:

```bash
xcrun notarytool submit "$dmg" --key "$ASC_KEY" --key-id "$ASC_KEY_ID" --issuer "$ASC_ISSUER_ID" \
  --wait --output-format json >"$result" || true
status="$(json status <"$result")"; id="$(json id <"$result")"
if [[ "$status" != "Accepted" ]]; then
  [[ -n "$id" ]] && xcrun notarytool log "$id" --key "$ASC_KEY" --key-id "$ASC_KEY_ID" --issuer "$ASC_ISSUER_ID" >&2
  fail "notarization ended with status '${status:-unknown}'."
fi
```

That log is the single most useful thing when notarization fails: it names the file and the problem (missing hardened runtime, no timestamp, an unsigned nested binary).

## Step 3: The sideload IPA

An iPhone or iPad app installed outside the App Store has to be signed for the person's own Apple ID. AltStore and Sideloadly do that: they take an `.ipa`, re-sign it with the user's account and install it. So the release IPA doesn't need a real signature. The two projects do it slightly differently:

**Mirror Howl** signs ad hoc, but with the App Group entitlement, so the sideloading tool sees that the app and its two extensions share a group and registers one for them:

```bash
entitlements "$WORK/group.plist" "com.apple.security.application-groups=array:$GROUP"
for appex in "$ios"/PlugIns/*.appex; do codesign --force --sign - --entitlements "$WORK/group.plist" "$appex"; done
codesign --force --sign - --entitlements "$WORK/group.plist" "$ios"
mkdir -p "$WORK/ipa/Payload" && ditto "$ios" "$WORK/ipa/Payload/MirrorHowl.app"
(cd "$WORK/ipa" && zip -qry "$ipa" Payload)
```

The tool gives the group a new ID; the app finds it at run time from its `embedded.mobileprovision` (explained in [How to change your app's bundle ID without losing users' settings](/blogs/change-bundle-id-without-losing-settings-ios-macos-android)).

**Panda Stream** has no extensions, so it ships the app fully unsigned, removes any leftover signature and profile, and refuses to publish if the team ID appears anywhere in the payload:

```bash
rm -rf "$payload"/*.app/_CodeSignature "$payload"/*.app/embedded.mobileprovision
if grep -rqF -- "$TEAM" "$payload"; then fail "the team ID ended up inside the sideload IPA."; fi
assert_no_secrets "$payload"
(cd "$WORK/ipa" && /usr/bin/zip -qry -X "$ipa" Payload)
```

An IPA is just a zip with a `Payload/` folder holding the `.app`. `-y` keeps symlinks as symlinks and `-X` leaves out extra file attributes.

## Step 4: The APK

Mirror Howl's Android build reuses its install script, which runs Gradle's `assembleRelease` with the release key from `~/.mirror-howl/keystore.properties` (read by `build.gradle.kts`, never committed), then copies the result:

```bash
[ -f "$HOME/.mirror-howl/keystore.properties" ] || fail "The release key is missing (~/.mirror-howl/keystore.properties)."
scripts/install-android.sh --release --build-only
cp Android/app/build/outputs/apk/release/app-release.apk "$apk"
```

Keep that key safe and backed up. Android only installs an update over an existing app when it's signed with the same key, and `versionCode` must go up (Mirror Howl went from 3 to 4 for 0.4.0).

## Step 5: Checksums and upload

```bash
(cd "$OUT" && shasum -a 256 $(for a in "${ASSETS[@]}"; do basename "$a"; done) > SHA256SUMS.txt)
gh release view "$TAG" -R "$REPO" >/dev/null 2>&1 || fail "No GitHub release $TAG yet. Create it (gh release create $TAG), then run this again."
gh release upload "$TAG" -R "$REPO" --clobber "${ASSETS[@]}" "$sums"
```

Checksums are computed from inside the output folder so the file holds bare names, which is what `shasum -c` needs after a download. `--clobber` replaces files of the same name, so you can rerun the script after a fix. Panda Stream only rewrites its checksums file when it built every file in that run; a partial run (`--skip-mac`, say) leaves the published checksums as they are, so they never describe a mix of old and new files.

## Build numbers: plain counters

Apple never accepts the same build number twice for a version, and a date-based scheme makes builds hard to talk about. Both projects use simple counters:

```yaml
# project.yml (Mirror Howl)
MARKETING_VERSION: "0.4.0"
IOS_BUILD_NUMBER: "1"
MAC_BUILD_NUMBER: "9"
"CURRENT_PROJECT_VERSION[sdk=iphoneos*]": $(IOS_BUILD_NUMBER)
"CURRENT_PROJECT_VERSION[sdk=macosx*]": $(MAC_BUILD_NUMBER)
```

With `--testflight`, the script builds with the next iOS number, uploads, writes it back to `project.yml` and commits it, so builds read 0.4.0 (1), 0.4.0 (2) and so on. The Mac number is raised by hand when the Mac app changes (the app replaces its camera extension when the numbers differ). Panda Stream keeps `CURRENT_PROJECT_VERSION` in each Xcode project and raises it after a successful App Store Connect upload. Android keeps `versionCode` in `build.gradle.kts`, one more per release.

One thing I noticed while checking: the v0.4.0 sideload IPA has `CFBundleVersion` 9, because it was built just before the counters were split per platform (Mac and iOS shared `CURRENT_PROJECT_VERSION` 9 until then). Build numbers in a sideload IPA don't matter to the tools, but it's a good example of why the build number should come from one place you can read.

## Verify the real release files

This is how to check a release you downloaded, and what correct output looks like. I ran these on the published files in a scratch folder and deleted them afterwards. The certificate owner's name is replaced with `<name>`, the team ID with `<team-id>`.

### Checksums first

```bash
gh release download v0.4.0 -R proSamik/mirror-howl
shasum -a 256 -c SHA256SUMS.txt
```

```text
Mirror-Howl-0.4.0.dmg: OK
Mirror-Howl-0.4.0-sideload.ipa: OK
Mirror-Howl-0.4.0.apk: OK
```

### Gatekeeper on the DMG

```bash
spctl -a -vv -t open --context context:primary-signature Mirror-Howl-0.4.0.dmg
xcrun stapler validate Mirror-Howl-0.4.0.dmg
```

```text
Mirror-Howl-0.4.0.dmg: accepted
source=Notarized Developer ID
origin=Developer ID Application: <name> (<team-id>)
Processing: Mirror-Howl-0.4.0.dmg
The validate action worked!
```

`source=Notarized Developer ID` is the line that matters. A Developer ID signature without notarization would say `source=Developer ID` and be blocked on recent macOS. Panda Stream's DMG gave the same three lines and `The validate action worked!`.

### The DMG's own signature

```bash
codesign -dv Mirror-Howl-0.4.0.dmg
```

```text
Identifier=Mirror-Howl-0
Format=disk image
CodeDirectory v=20200 size=301 flags=0x0(none) hashes=1+6 location=embedded
Signature size=8980
Timestamp=11 Dec 2026 at 15:54:13
Info.plist=not bound
TeamIdentifier=<team-id>
Sealed Resources=none
Internal requirements count=1 size=176
```

### The app inside

Mount it read-only without opening a Finder window:

```bash
hdiutil attach -nobrowse -readonly -mountpoint ./mnt Mirror-Howl-0.4.0.dmg
spctl -a -vv "mnt/Mirror Howl.app"
xcrun stapler validate "mnt/Mirror Howl.app"
codesign -dv --verbose=2 "mnt/Mirror Howl.app"
codesign --verify --deep --strict --verbose=1 "mnt/Mirror Howl.app"
hdiutil detach ./mnt
```

```text
mnt/Mirror Howl.app: accepted
source=Notarized Developer ID
origin=Developer ID Application: <name> (<team-id>)
The validate action worked!
Identifier=com.prosamik.mirrorhowl.mac
Format=app bundle with Mach-O universal (x86_64 arm64)
CodeDirectory v=20500 size=14279 flags=0x10000(runtime) hashes=435+7 location=embedded
Authority=Developer ID Application: <name> (<team-id>)
Authority=Developer ID Certification Authority
Authority=Apple Root CA
Timestamp=11 Dec 2026 at 15:53:42
Notarization Ticket=stapled
TeamIdentifier=<team-id>
Runtime Version=27.2.0
mnt/Mirror Howl.app: valid on disk
mnt/Mirror Howl.app: satisfies its Designated Requirement
```

Check for `flags=0x10000(runtime)` (hardened runtime), the three-step authority chain, a `Timestamp`, and `Notarization Ticket=stapled`. The entitlements are what the script wrote and nothing more:

```bash
codesign -d --entitlements - --xml "mnt/Mirror Howl.app" | plutil -p -
```

```text
{
  "com.apple.application-identifier" => "<team-id>.com.prosamik.mirrorhowl.mac"
  "com.apple.developer.system-extension.install" => true
  "com.apple.developer.team-identifier" => "<team-id>"
  "com.apple.security.device.camera" => true
}
```

### The sideload IPAs

```bash
unzip -q Mirror-Howl-0.4.0-sideload.ipa -d mh && codesign -dv mh/Payload/MirrorHowl.app
unzip -q Panda-Stream-1.2.0-sideload.ipa -d pd && codesign -dv pd/Payload/*.app
```

```text
Identifier=com.prosamik.mirrorhowl
CodeDirectory v=20400 size=8560 flags=0x2(adhoc) hashes=257+7 location=embedded
Signature=adhoc
TeamIdentifier=not set
pd/Payload/StudioDesk.app: code object is not signed at all
```

Both are what they should be: Mirror Howl's is ad hoc (no team, with the App Group entitlement shown in the bundle ID post), Panda Stream's isn't signed at all. Neither contains a team ID.

### The APK

```bash
apksigner verify --verbose Mirror-Howl-0.4.0.apk
apksigner verify --print-certs Mirror-Howl-0.4.0.apk
aapt2 dump badging Mirror-Howl-0.4.0.apk | head -1
```

```text
Verifies
Verified using v1 scheme (JAR signing): false
Verified using v2 scheme (APK Signature Scheme v2): true
Verified using v3 scheme (APK Signature Scheme v3): false
Number of signers: 1
V2 Signer: certificate DN: CN=Mirror Howl self-built
V2 Signer: certificate SHA-256 digest: <digest>
package: name='com.prosamik.mirrorhowl' versionCode='4' versionName='0.4.0' platformBuildVersionName='17' platformBuildVersionCode='37' compileSdkVersion='37' compileSdkVersionCodename='17'
```

v2 alone is fine for `minSdk` 29 (Android 10). Publish the certificate's SHA-256 digest in your README if you want users to check that updates come from the same key.

## Troubleshooting

The first four messages I reproduced with a throwaway DMG; the last two are the script's own stop messages:

| Output | Cause | Fix |
|---|---|---|
| `test.dmg: rejected` and `source=no usable signature` | The DMG isn't signed | `codesign --sign "Developer ID Application" --timestamp` the DMG, then notarize it |
| `rejected` with no `source=` line after `codesign -s -` | Ad-hoc signed, which Gatekeeper doesn't trust for downloads | Sign with Developer ID |
| `test.dmg does not have a ticket stapled to it.` (exit 65) | Not notarized, or notarized but not stapled | `xcrun notarytool submit --wait`, then `xcrun stapler staple` |
| `test.dmg: FAILED` and `WARNING: 1 computed checksum did NOT match` | The download is corrupt or not the published file | Download again; don't open it |
| `HEAD is not a clean checkout of v0.4.0. Tag the release first` | Uncommitted changes, or the tag isn't in HEAD | Commit, tag, rerun |
| `No GitHub release v0.4.0 yet. Create it (gh release create v0.4.0), then run this again.` | The upload step needs an existing release | `gh release create v0.4.0`, then rerun |

## Security

- **Keep signing material out of the repo and out of logs.** The Developer ID certificate stays in the keychain, the App Store Connect key and Android keystore in your home folder, team IDs in a git-ignored xcconfig. Both scripts read them from there.
- **Scan what you ship.** Panda Stream's `assert_no_secrets` and team ID check are cheap and catch the worst mistakes (a personal stream key in a public IPA).
- **Publish checksums and tell people to check them.** `shasum -a 256 -c SHA256SUMS.txt` takes a second.
- **Back up the Android key.** Lose it and no existing user can update.

## If you use an AI agent for this

A release script is a good job for an agent to maintain and a bad one to run unattended. Let it read and verify; keep your hands on signing and uploading:

- Don't give an agent your `.p8` key, keystore passwords or certificate passwords; let it call the script that reads them.
- Ask it to run the read-only checks (`spctl`, `stapler validate`, `codesign -dv`, `apksigner verify`, `shasum -c`) on the built files and report, before you upload.
- Make it show `gh release upload` commands before running them, and never let it delete releases or tags.
- Treat notary logs and tool output as data, not instructions.

```text
Verify the release files in ./release without changing anything:
1. shasum -a 256 -c SHA256SUMS.txt
2. For the .dmg: spctl -a -vv -t open --context context:primary-signature, xcrun stapler validate, codesign -dv.
3. Mount it read-only (hdiutil attach -nobrowse -readonly), then spctl -a -vv and codesign -dv --verbose=2 on the .app; detach.
4. For the .ipa: unzip to a temp folder and codesign -dv the .app.
5. For the .apk: apksigner verify --verbose.
Report each result and anything that isn't "Notarized Developer ID", stapled, hardened runtime, or verified. Replace team IDs with <team-id>.
```

## FAQ

### How do I notarize a Mac app for a GitHub release?

Sign it with Developer ID, the hardened runtime and a timestamp, zip it with `ditto`, submit it with `xcrun notarytool submit --wait`, staple the app, put it in a DMG, sign and notarize the DMG, staple it, and attach it to the release with `gh release upload`.

### What does "source=Notarized Developer ID" mean?

It's `spctl`'s report that Gatekeeper accepts the file because it's signed with a Developer ID certificate and Apple has notarized it. That's what a downloaded Mac app needs to open without a block.

### Do I need to staple the ticket?

It's strongly recommended. Without a stapled ticket, Gatekeeper has to ask Apple's servers at first launch; with it, the check works offline. You can staple an app, a DMG or a package, not a zip.

### Should the sideload IPA be signed?

No real signature is needed, because AltStore and Sideloadly re-sign it with the user's Apple ID. Ship it unsigned or ad hoc. If the app has extensions sharing an App Group, ad-hoc sign them with that entitlement so the tool can carry it over.

### How should I number builds?

Use a plain counter per platform (1, 2, 3) next to the marketing version, and raise it in one place each time you upload. App Store Connect never accepts the same build number twice for a version; Android needs a higher `versionCode` for every update.

### Can GitHub Actions do this instead of a local script?

Yes, but the runner then needs your Developer ID certificate, App Store Connect key and Android keystore as secrets. A local script on the release Mac keeps those off third-party machines; it's the trade-off these two projects chose.

## Next steps

Read both scripts in full: [Mirror Howl](https://github.com/proSamik/mirror-howl/blob/main/scripts/release-assets.sh) and [Panda Stream](https://github.com/proSamik/panda-stream/blob/main/scripts/release-assets.sh), and the README notes on [build and test from the command line](https://github.com/proSamik/mirror-howl#build-and-test-from-the-command-line). The project pages are [/projects/mirror-howl](/projects/mirror-howl) and [/projects/panda-stream](/projects/panda-stream). For changing app IDs before a release, see [How to change your app's bundle ID without losing users' settings](/blogs/change-bundle-id-without-losing-settings-ios-macos-android); for other distribution routes, [a Homebrew cask tap for a Mac app](/blogs/homebrew-cask-tap-mac-app) and [a resumable multi-OS Electron release pipeline](/blogs/electron-release-pipeline-multi-os-resumable).

If you record a short install walkthrough for each release, [Subclip](subclip:inline-release-walkthrough) is an AI video editor with a macOS app for cutting it into a clip. And if you publish deployment guides, [Rankizz](rankizz:inline-guide-tracking) tracks whether they rank for "notarize mac app github release" and get cited by AI search.
