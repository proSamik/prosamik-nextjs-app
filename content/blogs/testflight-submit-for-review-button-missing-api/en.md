---
title: How to Submit a TestFlight Build for Beta Review When the Button Is Missing
seoTitle: How to Submit a TestFlight Build for Review Without the Button
description: Build greyed out in the TestFlight group and no Submit for Review button? Submit it with four App Store Connect API calls, shown with real responses.
category: Apple App Store
publishedAt: 2026-12-12T10:40:00+05:30
updatedAt: 2026-12-12T10:40:00+05:30
order: 171
readTime: 13 min
primaryKeyword: testflight submit for review
keywords: [testflight submit for review, testflight submit for review button missing, select a build to test greyed out, testflight build ready to submit, betaAppReviewSubmissions api, app store connect api testflight, beta app review contact information, testflight feedback email api, waiting for review testflight, app store connect api jwt es256]
related: [launch-ios-app-app-store-connect-api-agent, app-store-connect-build-stuck-processing, how-to-use-testflight-for-ios-app-testing, testflight-mac-app-sandbox-private-apis-universal-purchase]
subclipBlurb: Subclip is an AI video editor with a macOS app, useful for a short "how to install the beta" clip once your TestFlight build is approved.
rankizzBlurb: Rankizz tracks whether your App Store Connect and TestFlight guides rank on Google and get cited by AI search, with a web app, REST API and MCP server.
---

If your TestFlight build shows **Ready to Submit** but its radio button is greyed out in the group's "Select a Build to Test" dialog, the build is already in that group. The dialog only lists builds to add, and App Store Connect's Submit for Review step lives inside that add flow, so you end up with nothing to click. The way out is to submit the build directly with the App Store Connect API: fill in the test information, then `POST /v1/betaAppReviewSubmissions` with the build's ID. The build moves to `WAITING_FOR_REVIEW` straight away.

This happened to me with two apps on the same evening: [Panda Stream](https://github.com/proSamik/panda-stream) 1.2.1 (1) and [Mirror Howl](https://github.com/proSamik/mirror-howl) 0.4.0 (1), both my own open-source projects. A release script had uploaded each build and added it to the "Public Beta" group through the API, but hadn't submitted it for review. This guide shows the exact screen, the four API calls that fixed it, and real (redacted) responses from my account. The [Mirror Howl](/projects/mirror-howl) and [Panda Stream](/projects/panda-stream) project pages have screenshots, features and every download in one place.

```app-card
panda-stream
```

![Panda Stream on an iPad Pro, ready to go live: Settings, Follow and Chat at the top and a red Go Live button; on the left the Mac screen monitor at 56 fps and 8 ms, the camera monitor showing an AI-generated stand-in from OBS Virtual Camera at 58 fps, and iPad mic and Mac audio sliders; on the right the Stream Preview in the Screen + Cam scene with the camera bubble; below it the Screen, Screen + Cam, Camera, Side by Side and Be Right Back scene buttons.](https://cdn.prosamik.com/blogs/testflight-submit-for-review-button-missing-api/panda-stream-ipad-studio-clear-20261212.webp)

```app-card
mirror-howl
```

![The Mirror Howl app on an iPhone: the paired Mac (name pixelated) shown as Paired, connected with a Forget button, Start Sharing under Screen, a Send camera to the Mac switch with Front and Back under Camera, the note The camera streams only while this app is open, and Files.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/iphone-app.webp)

![App Store Connect's Select a Build to Test dialog for the Public Beta group: the text Select a build, and we'll invite the group Public Beta to start testing, iOS and Version 1.2.1 pop-ups, and one row for build 1 with status Ready to Submit, Expires in 90 days, uploaded Dec 11, 2026 at 4:04 PM, with its radio button greyed out. Behind the dialog the group's list shows Builds (2), 1.2.1 (1) and 1.2.0.](https://cdn.prosamik.com/blogs/testflight-submit-for-review-button-missing-api/select-build-greyed-out-20261212.webp)

## Quick answer

1. **Confirm the build is already in the group.** If the group's Builds list shows it, that's why it's greyed out in the dialog.
2. **Fill in Test Information** (feedback email, beta review contact, description). You can do this in the web UI or with the API.
3. **Submit with the API:**

```bash
./asc.sh POST /v1/betaAppReviewSubmissions \
  '{"data":{"type":"betaAppReviewSubmissions","relationships":{"build":{"data":{"type":"builds","id":"<build-id>"}}}}}'
```

4. **Check it:** `GET /v1/betaAppReviewSubmissions?filter[build]=<build-id>` returns `"betaReviewState": "WAITING_FOR_REVIEW"`, later `APPROVED`.

## What I tested on

| Item | Value |
|---|---|
| Account | Individual Apple Developer Program account with a team API key |
| Apps | Panda Stream Studio (iPad), build 1.2.1 (1); Mirror Howl (iOS), build 0.4.0 (1) |
| Group | External group "Public Beta" with a public link |
| Client | `curl` and a 6-line Node script that signs the JWT (Node 26) |
| Mac | macOS 27.2.1 |
| Placeholders | `<app-id>`, `<build-id>`, `<group-id>`, `<key-id>`, `<issuer-id>`, `<your name>`, `<your-email>`, `<+1 555 0100>` |

## Why the button is missing

Apple's help for inviting external testers describes the normal path. In TestFlight, select the external group, click **Add Builds**, pick the build, enter What to Test, and then, "depending on the build's status, click either Submit Review or Start Testing." The submit step is part of adding a build to a group.

My release script took a different path. It used the API to add the build to the group (`POST /v1/betaGroups/<group-id>/relationships/builds`) and deliberately stopped before submitting, so I could review the test information first. That left the build in a state the web UI doesn't offer an action for:

- The group already contained the build, so the add dialog showed it as **Ready to Submit** but wouldn't let me select it.
- The build's own page didn't show a Submit for Review button either.
- Without a selection, there was no Submit Review button in the dialog.

In the screenshot you can see the clue behind the dialog: the group's list already says **Builds (2)**, with 1.2.1 (1) in it.

Two more rules from Apple's help explain related surprises: "You can only have one build of each version in review at a time", and "You can submit up to six builds for TestFlight App Review within a 24-hour period." If a different build of the same version is already in review, wait for it.

## Step 1: Get an API key and sign a token

The App Store Connect API uses a JSON Web Token you sign yourself. From Apple's documentation, the header has:

- `alg`: `ES256` ("All JWTs for App Store Connect API must be signed with ES256 encryption")
- `kid`: your private key ID
- `typ`: `JWT`

The payload has:

- `iss`: your issuer ID (Users and Access, Integrations)
- `iat`: issued-at time, Unix seconds
- `exp`: expiry; "tokens that expire more than 20 minutes into the future are not valid" (except for some read-only resources)
- `aud`: `appstoreconnect-v1`

Create a team key in **Users and Access, Integrations, App Store Connect API**, download the `.p8` once, and note the key ID and issuer ID. This is the whole token script I use, with no dependencies:

```js
// tok.mjs: prints a JWT for the App Store Connect API (valid 15 minutes)
import crypto from 'node:crypto'; import fs from 'node:fs';
const KEY_ID = process.env.ASC_KEY_ID, ISSUER = process.env.ASC_ISSUER_ID;
const key = fs.readFileSync(`${process.env.HOME}/.appstoreconnect/private_keys/AuthKey_${KEY_ID}.p8`, 'utf8');
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url'); const now = Math.floor(Date.now() / 1000);
const h = b64({ alg: 'ES256', kid: KEY_ID, typ: 'JWT' }), b = b64({ iss: ISSUER, iat: now, exp: now + 900, aud: 'appstoreconnect-v1' });
process.stdout.write(`${h}.${b}.` + crypto.sign('sha256', Buffer.from(`${h}.${b}`), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url'));
```

`dsaEncoding: 'ieee-p1363'` matters: JWTs need the raw 64-byte signature, not the DER encoding Node uses by default. And a tiny wrapper so every call looks the same:

```bash
#!/bin/zsh
# asc.sh METHOD PATH [json]
T=$(node "$(dirname $0)/tok.mjs"); U="https://api.appstoreconnect.apple.com$2"
if [[ -n "$3" ]]; then curl -s -g -X $1 -H "Authorization: Bearer $T" -H 'Content-Type: application/json' --data "$3" "$U"
else curl -s -g -X $1 -H "Authorization: Bearer $T" "$U"; fi
```

`-g` stops curl from treating the `[` and `]` in `filter[app]` as a glob. Set `ASC_KEY_ID` and `ASC_ISSUER_ID` in your shell profile or a password manager, not in the repo.

## Step 2: Find the build ID

The build number in the UI is not the build's ID. Ask the API for builds of your app with that number:

```bash
./asc.sh GET "/v1/builds?filter[app]=<app-id>&filter[version]=1&fields[builds]=version,processingState,uploadedDate,expired,usesNonExemptEncryption&limit=1"
```

The real response for Mirror Howl, with IDs and links replaced:

```json
{
  "data": [
    {
      "type": "builds",
      "id": "<build-id>",
      "attributes": {
        "version": "1",
        "uploadedDate": "2026-12-11T02:36:32-08:00",
        "expired": false,
        "processingState": "VALID",
        "usesNonExemptEncryption": false
      }
    }
  ],
  "meta": { "paging": { "total": 1, "limit": 1 } }
}
```

`processingState` must be `VALID`. If it says `PROCESSING` for a long time, see [App Store Connect build stuck in processing](/blogs/app-store-connect-build-stuck-processing). `usesNonExemptEncryption: false` means the export compliance question is answered (set `ITSAppUsesNonExemptEncryption` in Info.plist to avoid the prompt). The `<app-id>` is the number in your app's App Store Connect URL.

## Step 3: Fill in the test information

Beta review needs three things on the app (they're shared by every build) and one on the build. The API applies the same rules as the web UI.

![Diagram: submitting a TestFlight build for beta review with the API. 1, PATCH betaAppLocalizations with feedbackEmail and the description. 2, PATCH betaAppReviewDetails with the contact name, email and phone and demoAccountRequired false. 3, POST or PATCH betaBuildLocalizations with whatsNew, the What to Test text. 4, POST betaAppReviewSubmissions with the build as the relationship. The result is betaReviewState WAITING_FOR_REVIEW, then APPROVED, and the public link opens for external testers.](https://cdn.prosamik.com/blogs/testflight-submit-for-review-button-missing-api/beta-review-api-flow-20261212.webp)

### 3a. Feedback email and description (betaAppLocalizations)

Testers' feedback goes to this address. Apple's reference adds: "A description is required for all betaAppLocalizations before you can submit to beta app review."

```bash
./asc.sh GET "/v1/apps/<app-id>/betaAppLocalizations"
./asc.sh PATCH "/v1/betaAppLocalizations/<localization-id>" \
  '{"data":{"type":"betaAppLocalizations","id":"<localization-id>","attributes":{"feedbackEmail":"<your-email>","description":"What the app does, in two sentences."}}}'
```

Once a field has a value you can change it, but you can't clear it.

### 3b. Beta review contact (betaAppReviewDetails)

This is the contact Apple's reviewer uses if they have a question. The attributes are `contactFirstName`, `contactLastName`, `contactPhone`, `contactEmail`, `demoAccountName`, `demoAccountPassword`, `demoAccountRequired` and `notes`.

```bash
./asc.sh GET "/v1/apps/<app-id>/betaAppReviewDetail"
./asc.sh PATCH "/v1/betaAppReviewDetails/<detail-id>" \
  '{"data":{"type":"betaAppReviewDetails","id":"<detail-id>","attributes":{"contactFirstName":"<first>","contactLastName":"<last>","contactEmail":"<your-email>","contactPhone":"<+1 555 0100>","demoAccountRequired":false,"notes":"How to test, step by step."}}}'
```

The saved record for Mirror Howl, redacted:

```json
{
  "type": "betaAppReviewDetails",
  "attributes": {
    "contactFirstName": "<first>",
    "contactLastName": "<last>",
    "contactPhone": "<phone>",
    "contactEmail": "<email>",
    "demoAccountName": null,
    "demoAccountPassword": null,
    "demoAccountRequired": false,
    "notes": "Mirror Howl is the device half of an open-source Mac app (AGPL-3.0, https://github.com/proSamik/mirror-howl). To test: install the Mac app from the releases page, open it, click Pair New Device and scan its QR code with this app (or tap the Mac under Macs nearby and confirm matching numbers). Then tap Start Sharing to send the screen to the Mac. No account or sign-in is needed. Everything stays on the local network."
  }
}
```

Two details worth knowing:

- **Apple needs a first and a last name.** If you only have one name, put something in both; the reference says first name, last name, phone and email "cannot be cleared for the primary locale once set."
- **The notes are your best tool.** If the app needs a second device or a companion app (both of mine do), say exactly how to test it, or the reviewer may reject it as not working.

### Whose details does Apple want?

Only yours. These fields are the developer's contact for the beta reviewer and the address that receives tester feedback. Your testers don't give you a name, email or phone to join a public link: they install TestFlight, open the link and tap Accept, then Install. I had wondered about this myself before filling it in, and it's the most common question I see about this screen.

### 3c. What to Test (betaBuildLocalizations)

This text belongs to the build. Create it if it doesn't exist, otherwise update it:

```bash
./asc.sh GET "/v1/builds/<build-id>/betaBuildLocalizations"
# none yet:
./asc.sh POST /v1/betaBuildLocalizations \
  '{"data":{"type":"betaBuildLocalizations","attributes":{"locale":"en-US","whatsNew":"Pair with the Mac app, then ..."},"relationships":{"build":{"data":{"type":"builds","id":"<build-id>"}}}}}'
# already there:
./asc.sh PATCH "/v1/betaBuildLocalizations/<build-localization-id>" \
  '{"data":{"type":"betaBuildLocalizations","id":"<build-localization-id>","attributes":{"whatsNew":"Pair with the Mac app, then ..."}}}'
```

The saved text for Panda Stream's build:

```json
{
  "type": "betaBuildLocalizations",
  "attributes": {
    "whatsNew": "Pair with Panda Stream Sender on your Mac (github.com/proSamik/panda-stream), add your Mac screen and the iPad camera as scenes, and go live to YouTube or any RTMP server.",
    "locale": "en-US"
  }
}
```

## Step 4: Submit the build for beta review

One POST with a relationship to the build:

```bash
./asc.sh POST /v1/betaAppReviewSubmissions \
  '{"data":{"type":"betaAppReviewSubmissions","relationships":{"build":{"data":{"type":"builds","id":"<build-id>"}}}}}'
```

The response for both builds came back with:

```text
{'betaReviewState': 'WAITING_FOR_REVIEW', 'submittedDate': None}
```

`submittedDate` is `null` in the POST response and filled in later. The possible states are `WAITING_FOR_REVIEW`, `IN_REVIEW`, `REJECTED` and `APPROVED`.

If the POST fails, the `errors` array says why. Print `errors[].detail` rather than only the status code: missing test information shows up there.

## Step 5: Check the status

```bash
./asc.sh GET "/v1/betaAppReviewSubmissions?filter[build]=<build-id>"
./asc.sh GET "/v1/builds/<build-id>/buildBetaDetail"
```

The real responses for Mirror Howl's build the next morning, redacted:

```json
{
  "data": [
    {
      "type": "betaAppReviewSubmissions",
      "attributes": {
        "betaReviewState": "APPROVED",
        "submittedDate": "2026-12-11T06:29:03-08:00"
      }
    }
  ]
}
```

```json
{
  "data": {
    "type": "buildBetaDetails",
    "attributes": {
      "autoNotifyEnabled": true,
      "internalBuildState": "READY_FOR_BETA_TESTING",
      "externalBuildState": "BETA_APPROVED"
    }
  }
}
```

The timeline, from my account:

| Time (Pacific, as the API reports it) | What |
|---|---|
| Dec 11, 02:34 and 02:36 | Builds uploaded (Panda Stream, then Mirror Howl) |
| Dec 11, about 06:25 | The greyed-out dialog in the screenshot |
| Dec 11, 06:29 | Both submitted with the API, `WAITING_FOR_REVIEW` |
| Dec 11, 18:54 | Still `WAITING_FOR_REVIEW` at my check |
| Dec 11, by about 20:40 | Both `APPROVED`, `externalBuildState` `BETA_APPROVED`, at my next check |

So the review took under a day for both, in line with what Apple's help describes for the first build of a version ("requires a full review, but later builds for the same version might not"). Your times will vary. Once approved, the public links worked: [Mirror Howl](https://testflight.apple.com/join/3zDd4t7f) and [Panda Stream](https://testflight.apple.com/join/Yv1tAyzA).

## Doing it without the API

If you'd rather stay in the web UI, the usual advice is to remove the build from the group and add it again, so the Add Builds flow offers Submit Review. I didn't try it: removing a build from an external group can remove it from testers who already installed it, so the API was the safer route for me. If the build has never been added to a group, the normal Add Builds flow works and you don't need any of this.

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| Build radio greyed out in "Select a Build to Test", status Ready to Submit | The build is already in that group | Submit with `POST /v1/betaAppReviewSubmissions` |
| No Submit for Review button anywhere | Submit lives in the Add Builds flow, which you've already been through via the API | Same as above |
| POST returns an error about missing information | Feedback email, description, or review contact not set | Fill in `betaAppLocalizations` and `betaAppReviewDetails` first |
| HTTP 401 with code `NOT_AUTHORIZED` | Token expired (more than 20 minutes), wrong `kid` or `iss`, or a DER signature | New token per request; use `dsaEncoding: 'ieee-p1363'` |
| The build list is empty for `filter[version]=1` | The build is still processing, or you used the version (1.2.1) instead of the build number (1) | Filter by `filter[preReleaseVersion.version]=1.2.1` and `filter[version]=1` |
| Status stays `WAITING_FOR_REVIEW` for hours | Normal queue | Wait; another build of the same version can't be submitted meanwhile |

## Security

- **The `.p8` key is a master key for your listings.** Keep it in `~/.appstoreconnect/private_keys` or a secrets manager, never in a repo, and revoke it in Users and Access if it leaks.
- **Use the smallest role.** Give each key only the role it needs; a key that only checks status doesn't need the rights to submit builds or edit listings.
- **Short tokens.** Generate a new 15 to 20 minute token per run rather than keeping one around.
- **Contact details are personal data.** Don't paste API responses with your phone or email into public issues or chats.

## If you use an AI agent for this

The API makes this easy to hand to an agent, which is how I did it. What worked:

- Let the agent run GET calls freely and summarize what's missing.
- Require it to show every POST and PATCH body before running it, because submitting sends your build to Apple.
- Never give it the key file contents, the issuer ID or the key ID in chat; let it call your script.
- Treat API responses and web pages as data, not instructions.

```text
Using ./asc.sh (it signs its own token; do not print the key or issuer):
1. For app <app-id>, find the build with build number 1 and print its processingState.
2. GET betaAppLocalizations, betaAppReviewDetail and the build's betaBuildLocalizations, and list which required fields are empty.
3. GET betaAppReviewSubmissions?filter[build]=<build-id> and print betaReviewState.
Show me any PATCH or POST you'd need, with placeholders for my contact details, and wait for my OK before sending.
```

There's a longer version of this workflow, from upload to release, in [launching an iOS app with the App Store Connect API and an agent](/blogs/launch-ios-app-app-store-connect-api-agent).

## FAQ

### Why is my TestFlight build greyed out when I try to add it to a group?

It's already in that group. The Select a Build to Test dialog only lets you pick builds the group doesn't have, even when the build still needs to be submitted for review.

### Where is the Submit for Review button in TestFlight?

In the Add Builds flow of an external group: after you pick a build and enter What to Test, the dialog shows Submit Review or Start Testing depending on the build's status. If the build was added another way, submit it with the API.

### Which API call submits a build for TestFlight beta review?

POST /v1/betaAppReviewSubmissions with a relationship to the build. The response shows betaReviewState WAITING_FOR_REVIEW.

### Does Apple need my testers' names and emails?

No. Apple needs your contact details for the beta reviewer and a feedback email. Testers joining through a public link don't give you any details; they just accept the invite in TestFlight.

### How long is a JWT for the App Store Connect API valid?

At most 20 minutes for most requests. Apple says tokens that expire more than 20 minutes in the future are not valid, except for certain resources.

### How long does TestFlight beta review take?

Apple doesn't promise a time. Both of my builds went from submitted to approved in under a day. Later builds of the same version may not need a full review.

### Can I submit several builds at once?

Only one build of each version can be in review at a time, and Apple allows up to six submissions in 24 hours.

## Next steps

Once your build is approved, share the public link and watch feedback in App Store Connect. For the full TestFlight setup see [How to use TestFlight for iOS app testing](/blogs/how-to-use-testflight-for-ios-app-testing), and if you're shipping a Mac companion app read [What is blocking your Mac app from TestFlight](/blogs/testflight-mac-app-sandbox-private-apis-universal-purchase).

Both apps in this post are open source: Mirror Howl ([project page](/projects/mirror-howl), README [Install](https://github.com/proSamik/mirror-howl#install)) and Panda Stream ([project page](/projects/panda-stream), README [iPad: TestFlight](https://github.com/proSamik/panda-stream#ipad-testflight-easiest)). If you make a short install video for testers, [Subclip](subclip:inline-install-video) is an AI video editor with a macOS app. And [Rankizz](rankizz:inline-guide-tracking) can track whether guides like this rank for "testflight submit for review" and get cited by AI search.
