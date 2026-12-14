---
title: How to Upload App Store Screenshots, Header and Search Results Assets with the App Store Connect API
seoTitle: How to Upload App Store Header and Screenshots via API
description: Upload iPhone and iPad screenshots, the iOS 27 product page header and the search results video with the App Store Connect API, with real Node scripts.
category: Apple App Store
publishedAt: 2026-12-13T23:35:00+05:30
updatedAt: 2026-12-14T20:00:00+05:30
order: 178
readTime: 21 min
primaryKeyword: app store header image
keywords: [app store header image, app store connect api screenshots, upload screenshots app store connect api, app store search results asset, appAssetLibraryPlacements, product page header asset, app store connect asset library api, appScreenshotSets api, ios 27 product page header, app store search results video, APP_IPHONE_67 display type, app store connect openapi spec]
related: [app-store-screenshots-claude-code, launch-ios-app-app-store-connect-api-agent, app-store-connect-api-automation-use-cases, how-to-create-app-store-screenshots-figma]
subclipBlurb: The app in this guide is Subclip's Viral Captions for iPhone and iPad, and Subclip also records and edits the short screen videos you can turn into a search results asset.
rankizzBlurb: Rankizz tracks how your app's landing page and store-related guides rank in Google and get cited by AI search after you ship new screenshots and a new header.
---

You can upload every visual on an App Store product page with the App Store Connect API: iPhone and iPad screenshots through screenshot sets, and the new iOS 27 product page header and search results asset through the App Asset Library and placements. This guide shows both flows with the real Node scripts we used on 13 December 2026 to ship 6 iPhone screenshots, 6 iPad screenshots, a 3840x1646 header image and a 5 second search results video for our iOS app Viral Captions by [Subclip](subclip:inline-viral-captions) (version 2.0). Everything processed, and nothing was submitted for review by the scripts.

It is for iOS developers who already have an App Store Connect API key, or who want to hand this job to an AI agent. You need a Mac or any machine with Node 18 or newer, an API key, a version in Prepare for Submission, and your finished image and video files. IDs and keys below are placeholders (`MY_APP_ID`, `MY_LOCALIZATION_ID`, `MY_KEY_ID`, `MY_ISSUER_ID`).

## Quick answer

Screenshots and the new creative assets use two different parts of the API.

1. **Screenshots**: find the version localization, find or create an `appScreenshotSets` entry for the display type (`APP_IPHONE_67` for 1290x2796, `APP_IPAD_PRO_3GEN_129` for 2732x2048), reserve each file with `POST /v1/appScreenshots`, `PUT` the bytes to every URL in `uploadOperations`, then `PATCH` the screenshot with `uploaded: true` and the MD5 `sourceFileChecksum`. Wait for `assetDeliveryState` to reach `COMPLETE`.
2. **Header and search results asset**: `GET /v1/apps/{id}/assetLibrary`, create an `appAssetLibraryImages` or `appAssetLibraryVideos` record with `category: "CREATIVE_ASSETS"`, upload the parts, `PATCH` with `uploaded: true`, poll the asset `state`, then `POST /v1/appAssetLibraryPlacements` with `placementType` `PRODUCT_PAGE_HEADER_ASSET` or `APP_STORE_SEARCH_RESULTS_ASSET` and a relationship to the `appStoreVersionLocalization`.

Both go to App Review together with the version. Every endpoint and enum in this post was checked against Apple's App Store Connect OpenAPI spec, version 4.6.1.

![Where each asset shows on the App Store: the search results asset (APP_STORE_SEARCH_RESULTS_ASSET, a 3:2 image or 5 to 30 second video) appears in search, tapping the app opens the product page header (PRODUCT_PAGE_HEADER_ASSET, 3840x1646 image or video), scrolling down shows the screenshot sets for iPhone 6.9 inch and iPad 13 inch, and the App Store version localization holds the placements and the screenshot sets](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/where-assets-show-20261213.webp)

## What changed in iOS 27: header and search results assets

iOS 27 adds two creative assets to an app's App Store presence: a wide **product page header** at the top of the product page, and a **search results asset** that shows for your app in App Store search. Both can be an image or a video, both have a safe area that must hold anything important, and both are attached per version localization, just like screenshots.

These are the specs we built to and that App Store Connect accepted:

| Asset | Size | Format | Safe area | Notes |
| --- | --- | --- | --- | --- |
| Product page header | 3840x1646 | Image or video | 1646x661 at x 1097, y 493 | A universal asset must be PNG |
| Search results asset | 3:2, min 1920x1280, max 3840x2560 | Image or video | 2168x1030 at x 836, y 765 (at max size) | Video 5 to 30 s, 30 or 60 fps, plays muted in search |
| iPhone screenshots | 1290x2796 (6.9 inch) | PNG or JPEG | Not applicable | Display type `APP_IPHONE_67` |
| iPad screenshots | 2732x2048 (13 inch, landscape) | PNG or JPEG | Not applicable | Display type `APP_IPAD_PRO_3GEN_129` |

No file may have an alpha channel. Flatten every PNG onto a solid background before upload (ImageMagick `-background white -alpha remove -alpha off` does it).

Our header was the Subclip logo and wordmark, the line "Add viral captions in one tap", a row of seven caption style cards and a pointing hand tapping the word "tap". Everything that matters sits inside the 1646x661 safe area in the middle.

![The 3840x1646 App Store product page header for Viral Captions, shown downscaled: the Subclip logo and blue and teal wordmark at the top, the headline "Add viral captions in one tap", and a row of seven vertical caption style cards with creators speaking, including "Dynamic Captions" in the centre card, "moments people REMEMBER", "right captions can", "If your videos", "building with Subclip" and "that already look good feel native", with a yellow 3D pointing hand tapping the word "tap"](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/header-asset-20261213.webp)

That still header was the first version. A day later we replaced it with a 6-second header video: the logo and the headline start in the centre while a hand taps "tap", the text glides to the top, the seven caption videos arrive one by one, and all cards shine together at the end. It went up with the same App Asset Library flow, as an `appAssetLibraryVideos` asset with a new `referenceName`, after deleting the old header placement (see "Replace a header or search asset you already placed" below).

![The Viral Captions header video, animated: the Subclip logo and "Add viral captions in one tap" in the centre while a yellow 3D pointing hand taps "tap" with a ripple, then the text glides to the top, seven vertical caption-style videos of creators arrive one by one from left to right, and all cards shine together at the end.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/viral-captions-header-video-20261213.webp)

The search results asset was a 1920x1280, 30 fps, exactly 5.0 second video with no audio track: logo and headline on top, and a wall of seven columns of caption cards scrolling vertically, alternate columns up and down. Each column moves exactly one repeat in 5 seconds, so the last frame equals the first and the loop is seamless.

![Three frames of the 1920x1280 search results video at 0 s, 1.25 s and 2.5 s: each frame shows the Subclip logo and the headline "Add viral captions in one tap" on white at the top, and below it seven columns of caption style cards with creators that move up and down between frames](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/search-video-frames-20261213.webp)

## Environment

| Item | Value |
| --- | --- |
| Machine | Mac, Node 18+ (built-in `fetch` and `crypto`, no packages) |
| API | App Store Connect API, OpenAPI spec 4.6.1 |
| App | One iOS app, version 2.0 in Prepare for Submission, one localization (English) |
| Files | 6 iPhone PNGs 1290x2796, 6 iPad PNGs 2732x2048, header PNG 3840x1646, search MP4 1920x1280 |
| Date | 13 December 2026 |

## Authentication in brief

The API takes a short-lived JWT signed with ES256 using your `.p8` key. The full setup (creating the key, choosing a role, a docs file for your agent) is in [How to Automate App Store Connect with the REST API and an AI Agent Script](/blogs/launch-ios-app-app-store-connect-api-agent). Here is the small helper all the scripts below share. It needs no packages.

The one detail that trips people up: Node's `crypto.sign` returns a DER signature by default, and JWT needs the raw 64-byte form, so pass `dsaEncoding: "ieee-p1363"`.

```js
// asc.cjs: token + tiny API helper. Key file lives outside the repo.
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');

const KEY_ID = process.env.MY_KEY_ID;        // e.g. set in a shell profile, never in the repo
const ISSUER_ID = process.env.MY_ISSUER_ID;
const key = fs.readFileSync(path.join(os.homedir(), '.appstoreconnect/private_keys', `AuthKey_${KEY_ID}.p8`));

function jwt() {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const head = b64({ alg: 'ES256', kid: KEY_ID, typ: 'JWT' });
  const body = b64({ iss: ISSUER_ID, iat: now, exp: now + 1100, aud: 'appstoreconnect-v1' });
  const sig = crypto.sign('sha256', Buffer.from(`${head}.${body}`), { key, dsaEncoding: 'ieee-p1363' });
  return `${head}.${body}.${sig.toString('base64url')}`;
}

const TOKEN = jwt(); // valid for about 18 minutes, under Apple's 20 minute limit

async function api(method, url, body) {
  const full = url.startsWith('http') ? url : 'https://api.appstoreconnect.apple.com' + url;
  const res = await fetch(full, {
    method,
    headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${url} ${res.status} ${text.slice(0, 600)}`);
  return text ? JSON.parse(text) : {};
}

module.exports = { api, fs, crypto };
```

Keep the key ID and issuer ID in environment variables or an env file in your home folder, and the `.p8` file outside any repository.

## Step 1: find the version and its localization

Screenshots, the header and the search results asset all hang off an **App Store version localization**, so the first job is to get its ID. Three read-only calls do it.

```js
const { api } = require('./asc.cjs');

const apps = await api('GET', '/v1/apps?filter[bundleId]=com.example.myapp');
const app = apps.data[0];                                   // MY_APP_ID

const versions = await api('GET', `/v1/apps/${app.id}/appStoreVersions?limit=10`);
const v = versions.data.find((x) => x.attributes.versionString === '2.0' && x.attributes.platform === 'IOS');

const locs = await api('GET', `/v1/appStoreVersions/${v.id}/appStoreVersionLocalizations`);
for (const l of locs.data) {
  const sets = await api('GET', `/v1/appStoreVersionLocalizations/${l.id}/appScreenshotSets?include=appScreenshots`);
  console.log(l.id, l.attributes.locale,
    sets.data.map((s) => `${s.attributes.screenshotDisplayType}:${(s.relationships.appScreenshots.data || []).length}`).join(' '));
}
```

The output tells you which display sizes already have screenshots. In our case the 2.0 draft had carried over an old `APP_IPHONE_65` set with 4 screenshots from version 1.x and an iPad set with 4 old screenshots. Copy the localization ID you want into your upload scripts as `MY_LOCALIZATION_ID`.

## Step 2: upload screenshots to a screenshot set

A screenshot upload is four moves: find or create the set, reserve the screenshot, upload its parts, commit with a checksum. Apple splits the file into parts and gives you a signed URL, method, headers, offset and length for each one in `uploadOperations`.

![Uploading one screenshot with the App Store Connect API: find the set with GET on the localization's appScreenshotSets, reserve with POST /v1/appScreenshots and fileName plus fileSize, upload parts by PUT to each uploadOperation, commit with PATCH uploaded true plus an MD5 checksum, then poll until assetDeliveryState is COMPLETE](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/screenshot-upload-flow-20261213.webp)

### Display types and sizes

The display type decides which pixel size Apple accepts. These two cover a modern iPhone and iPad app:

| Device | Display type | Size we uploaded |
| --- | --- | --- |
| iPhone 6.9 inch | `APP_IPHONE_67` | 1290x2796 portrait |
| iPhone 6.1 inch | `APP_IPHONE_61` | 1179x2556 portrait (see Submission quirks) |
| iPad 13 inch | `APP_IPAD_PRO_3GEN_129` | 2732x2048 landscape |

If you only provide the 6.9 inch iPhone set, App Store Connect scales it down for smaller iPhones. That only happens when no smaller set exists, so we deleted the old 6.5 inch set (Step 4) to make the new 6.9 inch slides show on every iPhone.

### The upload script

This is the iPhone script, trimmed and reformatted for reading. It uploads every PNG in a folder in file name order, so name your files `01-cover.png`, `02-styles.png` and so on.

```js
// shots.cjs: node shots.cjs ./iphone-pngs
const { api, fs, crypto } = require('./asc.cjs');
const path = require('path');

const LOC = 'MY_LOCALIZATION_ID';
const TYPE = 'APP_IPHONE_67';               // 1290x2796
const dir = process.argv[2];

(async () => {
  // 1. Find or create the set for this display type
  const sets = await api('GET', `/v1/appStoreVersionLocalizations/${LOC}/appScreenshotSets?include=appScreenshots`);
  let set = sets.data.find((s) => s.attributes.screenshotDisplayType === TYPE);
  if (set && (set.relationships.appScreenshots.data || []).length) {
    console.log('set already has screenshots, stopping');  // replace on purpose, see Step 4
    return;
  }
  if (!set) {
    set = (await api('POST', '/v1/appScreenshotSets', { data: {
      type: 'appScreenshotSets',
      attributes: { screenshotDisplayType: TYPE },
      relationships: { appStoreVersionLocalization: { data: { type: 'appStoreVersionLocalizations', id: LOC } } },
    } })).data;
  }

  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.png')).sort()) {
    const buf = fs.readFileSync(path.join(dir, f));

    // 2. Reserve: Apple answers with uploadOperations
    const sc = (await api('POST', '/v1/appScreenshots', { data: {
      type: 'appScreenshots',
      attributes: { fileName: f, fileSize: buf.length },
      relationships: { appScreenshotSet: { data: { type: 'appScreenshotSets', id: set.id } } },
    } })).data;

    // 3. Upload each part exactly as described
    for (const op of sc.attributes.uploadOperations) {
      const res = await fetch(op.url, {
        method: op.method,
        headers: Object.fromEntries(op.requestHeaders.map((h) => [h.name, h.value])),
        body: buf.subarray(op.offset, op.offset + op.length),
      });
      if (!res.ok) throw new Error('part upload ' + res.status);
    }

    // 4. Commit with the MD5 checksum of the whole file
    await api('PATCH', `/v1/appScreenshots/${sc.id}`, { data: {
      type: 'appScreenshots', id: sc.id,
      attributes: { uploaded: true, sourceFileChecksum: crypto.createHash('md5').update(buf).digest('hex') },
    } });
    console.log('uploaded', f);
  }

  // 5. Give processing a moment, then read the state of every screenshot
  await new Promise((r) => setTimeout(r, 15000));
  const check = await api('GET', `/v1/appScreenshotSets/${set.id}/appScreenshots`);
  for (const s of check.data) {
    console.log(s.attributes.fileName, s.attributes.assetDeliveryState?.state,
      JSON.stringify(s.attributes.assetDeliveryState?.errors || []));
  }
})().catch((e) => { console.error(e.message); process.exit(1); });
```

### Check assetDeliveryState

`assetDeliveryState.state` moves through `AWAITING_UPLOAD`, `UPLOAD_COMPLETE` and ends at `COMPLETE` or `FAILED`. When it fails, `assetDeliveryState.errors` says why (wrong size for the display type is the usual one). All 12 of our screenshots read `COMPLETE` on the first check.

![The six final iPhone screenshots in a row, 1290x2796 each: "Add viral captions in one tap" with the Subclip logo and a hand holding an iPhone showing "Dynamic Captions", "12 caption styles that keep them watching" with the Styles tab, "Every word perfectly timed" with the caption timeline, "Captions in 99 languages" with the language chips, "Export in 1080p ready for every feed" with the export settings card, and "Make it yours fonts and colors" with the colour panel](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/iphone-screenshots-set-20261213.webp)

The iPad script is the same with `TYPE = 'APP_IPAD_PRO_3GEN_129'`, except it deletes the old screenshots in the set first instead of stopping:

```js
for (const r of set.relationships?.appScreenshots?.data || []) {
  await api('DELETE', `/v1/appScreenshots/${r.id}`);
  console.log('deleted old', r.id);
}
```

![The six final iPad screenshots, 2732x2048 landscape, in two rows of three: the cover "Add viral captions in one tap" with two hands holding an iPad showing the caption editor, "12 caption styles that keep them watching", "Every word perfectly timed", "Captions in 99 languages", "Export in 1080p ready for every feed" and "Make it yours fonts and colors"](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/ipad-screenshots-set-20261213.webp)

### Order the screenshots

Screenshots show in the order they were added, which is why the script uploads in sorted file name order. To reorder later without re-uploading, replace the set's screenshot list with `PATCH /v1/appScreenshotSets/{id}/relationships/appScreenshots` and the IDs in the order you want:

```json
{
  "data": [
    { "type": "appScreenshots", "id": "SCREENSHOT_ID_1" },
    { "type": "appScreenshots", "id": "SCREENSHOT_ID_2" }
  ]
}
```

## Step 3: upload the header and search results asset with the App Asset Library

The header and the search results asset do not use screenshot sets. They live in the app's **App Asset Library**: you upload an image or video into the library once, then create a **placement** that says where it shows (`PRODUCT_PAGE_HEADER_ASSET` or `APP_STORE_SEARCH_RESULTS_ASSET`) and for which version localization.

![Header and search results assets through the App Asset Library: 1. get the library with GET /v1/apps/{id}/assetLibrary, 2. create the asset with POST appAssetLibraryImages or appAssetLibraryVideos, 3. upload parts with PUT to each uploadOperation, 4. commit with PATCH uploaded true and poll the state, 5. place it with POST appAssetLibraryPlacements and the version localization, 6. it goes to App Review with the version](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/asset-library-flow-20261213.webp)

### The flow

1. `GET /v1/apps/{id}/assetLibrary` returns the library ID (type `appAssetLibraries`).
2. `POST /v1/appAssetLibraryImages` or `POST /v1/appAssetLibraryVideos` with `category: "CREATIVE_ASSETS"`, `fileName`, `fileSize`, a `referenceName`, and the `assetLibrary` relationship. The response carries `uploadOperations`. A `referenceName` can't be reused, so give every upload a new one.
3. `PUT` each part, exactly like screenshots.
4. `PATCH /v1/appAssetLibraryImages/{id}` (or `Videos`) with `uploaded: true`. No checksum field exists on these records.
5. Poll `GET` on the asset until `state` leaves `AWAITING_UPLOAD` and `UPLOAD_COMPLETE`. Ours became `PREPARE_FOR_SUBMISSION` for both files. `FAILED` comes with `stateDetails`.
6. `POST /v1/appAssetLibraryPlacements` with `placementType` and two relationships: `image` or `video`, and `appStoreVersionLocalization`.

### The full script

This is the script we ran, reformatted for reading. One loop handles the header image and the search results video.

```js
// creative.cjs: header image + search results video
const { api, fs } = require('./asc.cjs');
const path = require('path');

const APP = 'MY_APP_ID';
const LOC = 'MY_LOCALIZATION_ID';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const jobs = [
  { kind: 'Images', file: './assets/header-3840x1646.png',
    placement: 'PRODUCT_PAGE_HEADER_ASSET', rel: 'image' },
  { kind: 'Videos', file: './assets/search-results-video-1920x1280.mp4',
    placement: 'APP_STORE_SEARCH_RESULTS_ASSET', rel: 'video' },
];

(async () => {
  // 1. The app's asset library
  const lib = (await api('GET', `/v1/apps/${APP}/assetLibrary`)).data;

  for (const j of jobs) {
    const buf = fs.readFileSync(j.file);
    const name = path.basename(j.file);
    const T = 'appAssetLibrary' + j.kind;        // appAssetLibraryImages or appAssetLibraryVideos

    // 2. Create the asset record
    const asset = (await api('POST', `/v1/${T}`, { data: {
      type: T,
      attributes: {
        category: 'CREATIVE_ASSETS',
        fileName: name,
        fileSize: buf.length,
        // must be new for every upload: a reused reference name is rejected
        referenceName: `My App 2.0 ${j.rel === 'image' ? 'header' : 'search results'} ${new Date().toISOString().slice(0, 10)}`,
      },
      relationships: { assetLibrary: { data: { type: 'appAssetLibraries', id: lib.id } } },
    } })).data;

    // 3. Upload the parts
    for (const op of asset.attributes.uploadOperations || []) {
      const res = await fetch(op.url, {
        method: op.method,
        headers: Object.fromEntries((op.requestHeaders || []).map((h) => [h.name, h.value])),
        body: buf.subarray(op.offset, op.offset + op.length),
      });
      if (!res.ok) throw new Error('part ' + res.status + ' ' + (await res.text()).slice(0, 200));
    }

    // 4. Commit
    await api('PATCH', `/v1/${T}/${asset.id}`, { data: { type: T, id: asset.id, attributes: { uploaded: true } } });

    // 5. Poll until processing finishes (up to 4 minutes)
    let state;
    for (let i = 0; i < 40; i++) {
      await sleep(6000);
      state = (await api('GET', `/v1/${T}/${asset.id}`)).data.attributes.state;
      if (!['AWAITING_UPLOAD', 'UPLOAD_COMPLETE'].includes(state)) break;
    }
    console.log(name, 'asset state', state);
    if (state === 'FAILED') {
      const g = (await api('GET', `/v1/${T}/${asset.id}`)).data;
      console.log(JSON.stringify(g.attributes.stateDetails));
      continue;
    }

    // 6. Place it on the version localization
    const p = (await api('POST', '/v1/appAssetLibraryPlacements', { data: {
      type: 'appAssetLibraryPlacements',
      attributes: { placementType: j.placement },
      relationships: {
        [j.rel]: { data: { type: T, id: asset.id } },
        appStoreVersionLocalization: { data: { type: 'appStoreVersionLocalizations', id: LOC } },
      },
    } })).data;
    console.log(name, 'placement', p.attributes.placementType, p.attributes.state);
  }
})().catch((e) => { console.error(e.message); process.exit(1); });
```

### States we saw

| Record | State we saw | What it means |
| --- | --- | --- |
| Image and video asset after upload | `PREPARE_FOR_SUBMISSION` | Processed and ready; waits for the version |
| Both placements | `ACTIVE` | Attached to the localization |

One honest note: the placement state enum in spec 4.6.1 lists `ASSET_PROCESSING`, `FAILED` and the `PARENT_*` states (`PARENT_PREPARE_FOR_SUBMISSION`, `PARENT_READY_FOR_REVIEW`, `PARENT_WAITING_FOR_REVIEW`, `PARENT_IN_REVIEW`, `PARENT_APPROVED`), not `ACTIVE`. Our responses still said `ACTIVE`, so treat any non-`FAILED` placement state as success and log the raw value.

The header and the search results asset are reviewed together with the version. There is no separate submission for them, and our scripts submitted nothing. The asset states for later in the life cycle (`READY_FOR_REVIEW`, `WAITING_FOR_REVIEW`, `IN_REVIEW`, `ACCEPTED`, `APPROVED`, `REJECTED`) follow the version through review.

### Replace a header or search asset you already placed

To swap the header or the search results asset on a version, for example after a redesign, delete the old placement of the same type before you add the new one. The old file stays in the asset library; only its placement goes. Run this before step 6 of the script:

```js
// remove this localization's existing placement of the same type, then place the new asset
const placementType = 'APP_STORE_SEARCH_RESULTS_ASSET'; // or 'PRODUCT_PAGE_HEADER_ASSET'
const old = (await api('GET', `/v1/appStoreVersionLocalizations/${LOC}/placements?limit=50`)).data
  .filter((p) => p.attributes.placementType === placementType);
for (const p of old) {
  await api('DELETE', `/v1/appAssetLibraryPlacements/${p.id}`);
  console.log('removed old placement', p.id);
}
```

We used this to replace the first search results and header videos of three apps with new versions. Upload the new file with a new `referenceName`: reusing the old name is rejected. The full script we ran for that, which finds the draft version and replaces the placement in one go, is in [how I made App Store screenshots, a header and a search video with Claude Code](/blogs/app-store-screenshots-claude-code).

### Also possible with the same API

The App Asset Library is not only for these two assets. Spec 4.6.1 lists these as well:

- **Other placement types**: `APP_SCREENSHOT`, `APP_PREVIEW`, `IMESSAGE_APP_SCREENSHOT`, `SEARCH_RESULTS_ADS_ASSET`, `TODAY_TAB_ADS_ASSET`, `EVENT_CARD_ASSET`, `EVENT_DETAILS_PAGE_ASSET`, `RETENTION_MESSAGE_ASSET`.
- **Asset categories**: `CREATIVE_ASSETS` and `APP_SCREENSHOTS_AND_PREVIEWS`.
- **Library features**: `APP_STORE_VERSIONS`, `CUSTOM_PRODUCT_PAGES`, `PRODUCT_PAGE_OPTIMIZATIONS`, `IN_APP_EVENTS`, `IN_APP_PURCHASES`, `SUBSCRIPTIONS`, `RETENTION_MESSAGING`, `GAME_CENTER`, `APP_CLIPS`, `APPLE_ADS`.
- **Other targets for a placement**: besides `appStoreVersionLocalization`, a placement can point at an `appCustomProductPageLocalization`, an `appStoreVersionExperimentTreatmentLocalization` (product page optimization), an `appEventLocalization` or a `retentionMessageVersion`.
- **Ordering**: `POST /v1/appAssetLibraryPlacementOrderingRequests` orders placements in a group.
- **Specs from the API**: `GET /v1/appAssetLibraryRefData` describes image and video specs (dimensions, aspect ratio, `alphaAllowed`, frame rates, duration, `universalAsset`, compatible placement types). We used the published specs above instead, but this is the place to check sizes in code.

## Step 4: replace or delete an old screenshot set

To replace a set, delete its screenshots and upload new ones. To drop a whole display size, delete the screenshots and then the set. This is the script that removed our old 6.5 inch set so the 6.9 inch slides scale to every iPhone:

```js
// delete-set.cjs: removes the old 6.5 inch iPhone set from one localization
const { api } = require('./asc.cjs');
const LOC = 'MY_LOCALIZATION_ID';

(async () => {
  const sets = await api('GET', `/v1/appStoreVersionLocalizations/${LOC}/appScreenshotSets?include=appScreenshots`);
  const old = sets.data.find((s) => s.attributes.screenshotDisplayType === 'APP_IPHONE_65');
  if (!old) return console.log('no 6.5 set');

  for (const r of old.relationships.appScreenshots.data || []) {
    await api('DELETE', `/v1/appScreenshots/${r.id}`);
  }
  await api('DELETE', `/v1/appScreenshotSets/${old.id}`);

  const after = await api('GET', `/v1/appStoreVersionLocalizations/${LOC}/appScreenshotSets?include=appScreenshots`);
  for (const s of after.data) console.log('now', s.attributes.screenshotDisplayType, (s.relationships.appScreenshots.data || []).length);
})().catch((e) => { console.error(e.message); process.exit(1); });
```

Deletes only touch the draft version, but they are still deletes. Print what will go and confirm before you run them.

## The same in the App Store Connect web UI

If you prefer clicks, everything above is also in the App Store Connect website.

1. Open **Apps**, pick your app, and select the version under **iOS App** that is in Prepare for Submission.
2. In **Previews and Screenshots**, pick the display size tab (iPhone 6.9", iPad 13"), drag your PNG or JPEG files in, and drag them to reorder. **Delete All** clears a set.
3. For the header and the search results asset, use the creative assets section on the same version page, or the **Asset Library** in the app's sidebar. Upload the header image or video and the search results image or video there, then save.
4. Submit the version as usual. The header and the search results asset are reviewed with it.

The UI is faster for a one-off. The API wins when you ship several localizations, redo slides every release, or let an agent do the upload.

## How we found the endpoints

Apple's documentation pages for the App Store Connect API render with JavaScript, so a plain fetch (and most agent web tools) gets only the page title. The reliable source is the OpenAPI spec Apple publishes as a zip. Download it once and search it.

```bash
mkdir -p ~/asc-spec && cd ~/asc-spec
curl -LO https://developer.apple.com/sample-code/app-store-connect/app-store-connect-openapi-specification.zip
unzip -o app-store-connect-openapi-specification.zip

# Every path that mentions the asset library
python3 -c "import json; s=json.load(open('openapi.oas.json')); print(s['info']['version']); [print(p, [m for m in v if m != 'parameters']) for p, v in s['paths'].items() if 'assetlibrar' in p.lower()]"

# The values a placementType accepts
jq '.components.schemas.AppAssetLibraryPlacementType.enum' openapi.oas.json

# Quick text search
grep -o '"PRODUCT_PAGE_HEADER_ASSET"' openapi.oas.json | head -1
```

That is how we found `/v1/apps/{id}/assetLibrary`, the `CREATIVE_ASSETS` category and the two placement types. Tell your agent to read the spec file rather than guess from memory.

## Check real-device screens before you upload

Screenshots should show the real app, so capture and check the screens on a real iPhone or iPad before you design around them. [Mirror Howl](/projects/mirror-howl) (open source at https://github.com/proSamik/mirror-howl) is our Mac app and MCP server that shows a real iPhone or iPad screen on the Mac and lets an agent open the app, navigate with taps, swipes and typing, read on-screen text and take screenshots. That is the path we recommend for getting clean, current captures and for spotting UI bugs before they end up in a listing: our iPad export screen still said "On this iPhone", which is a code fix, not an image fix.

## Submission quirks

On 14 December 2026 we got four apps ready for App Review (Viral Captions, AI Video Editor, Mirror Howl and Panda Stream) and hit a few things the steps above don't cover. These are the ones on the API side. The review notes and the review-risk checklist we ran are in [how I made App Store screenshots, a header and a search video with Claude Code](/blogs/app-store-screenshots-claude-code).

### Add a 6.1 inch iPhone set, and create the set when it's missing

The newer Media Manager in App Store Connect shows the "iPhone with Dynamic Island (medium display)" slot as empty when only `APP_IPHONE_67` has screenshots. Upload 1179x2556 copies as `APP_IPHONE_61` (`magick in.png -resize 1179x2556! -alpha off out.png` makes one). After that, the asset library lists the placement groups `IPHONE_DYNAMIC_ISLAND_MEDIUM_PROFILE`, `IPHONE_DYNAMIC_ISLAND_LARGE_PROFILE` and `IPAD_13_PROFILE`.

A new display type has no screenshot set yet, so a replace script must create the set instead of assuming it exists:

```js
const TYPE = 'APP_IPHONE_61';               // 1179x2556
const sets = await api('GET', `/v1/appStoreVersionLocalizations/${LOC}/appScreenshotSets?include=appScreenshots`);
let set = sets.data.find((s) => s.attributes.screenshotDisplayType === TYPE);
if (!set) {
  set = (await api('POST', '/v1/appScreenshotSets', { data: {
    type: 'appScreenshotSets',
    attributes: { screenshotDisplayType: TYPE },
    relationships: { appStoreVersionLocalization: { data: { type: 'appStoreVersionLocalizations', id: LOC } } },
  } })).data;
  console.log('created set', set.id);
} else {
  for (const r of set.relationships.appScreenshots.data || []) await api('DELETE', `/v1/appScreenshots/${r.id}`);
}
// then reserve, PUT and commit each PNG exactly as in shots.cjs
```

An iPad-only app (`TARGETED_DEVICE_FAMILY = 2`) can leave the iPhone sets empty.

### Fill the fields Add for Review asks for

A new app starts with several required fields unset. All of these can be set with the API:

```js
// review-fields.cjs: copyright, content rights, categories
const { api } = require('./asc.cjs');
const APP = 'MY_APP_ID', VERSION = 'MY_VERSION_ID';

(async () => {
  await api('PATCH', `/v1/appStoreVersions/${VERSION}`, { data: { type: 'appStoreVersions', id: VERSION,
    attributes: { copyright: '2026 My Name' } } });

  await api('PATCH', `/v1/apps/${APP}`, { data: { type: 'apps', id: APP,
    attributes: { contentRightsDeclaration: 'DOES_NOT_USE_THIRD_PARTY_CONTENT' } } });

  // the app info that is still editable, not the live one
  const info = (await api('GET', `/v1/apps/${APP}/appInfos`)).data
    .find((i) => i.attributes.state !== 'READY_FOR_DISTRIBUTION');
  await api('PATCH', `/v1/appInfos/${info.id}`, { data: { type: 'appInfos', id: info.id, relationships: {
    primaryCategory: { data: { type: 'appCategories', id: 'PHOTO_AND_VIDEO' } },
    secondaryCategory: { data: { type: 'appCategories', id: 'PRODUCTIVITY' } },
  } } });
})().catch((e) => { console.error(e.message); process.exit(1); });
```

If the secondary category already holds the category you want as primary, the PATCH fails with "You may not select the same category twice". Set the secondary to something else first, then the primary.

The age rating declaration has about 26 questions, and a new app starts with most of them unset. Get it from the app info and answer every one in a single PATCH. These are the answers for a video app with no mature content; read the full list in the spec and answer truthfully for yours:

```js
const decl = (await api('GET', `/v1/appInfos/${info.id}/ageRatingDeclaration`)).data;
await api('PATCH', `/v1/ageRatingDeclarations/${decl.id}`, { data: { type: 'ageRatingDeclarations', id: decl.id,
  attributes: {
    alcoholTobaccoOrDrugUseOrReferences: 'NONE', contests: 'NONE', gamblingSimulated: 'NONE',
    gunsOrOtherWeapons: 'NONE', medicalOrTreatmentInformation: 'NONE', profanityOrCrudeHumor: 'NONE',
    sexualContentGraphicAndNudity: 'NONE', sexualContentOrNudity: 'NONE', horrorOrFearThemes: 'NONE',
    matureOrSuggestiveThemes: 'NONE', violenceCartoonOrFantasy: 'NONE', violenceRealistic: 'NONE',
    violenceRealisticProlongedGraphicOrSadistic: 'NONE',
    advertising: false, ageAssurance: false, datingAndRelationships: false, gambling: false,
    healthOrWellnessTopics: false, lootBox: false, messagingAndChat: false, parentalControls: false,
    sharedLocation: false, socialMedia: false, unrestrictedWebAccess: false, userGeneratedContent: false,
  } } });
```

### Review contact and notes

The review contact and the App Review notes live on `appStoreReviewDetails`. We copied the contact from the app's TestFlight beta review details, so both say the same:

```js
const beta = (await api('GET', `/v1/apps/${APP}/betaAppReviewDetail`)).data.attributes;
const contact = {
  contactFirstName: beta.contactFirstName, contactLastName: beta.contactLastName,
  contactPhone: beta.contactPhone, contactEmail: beta.contactEmail,
  demoAccountRequired: false,
  notes: 'How to test, step by step. Companion apps and where to download them.',
};
const existing = (await api('GET', `/v1/appStoreVersions/${VERSION}/appStoreReviewDetail`)).data;
if (existing) {
  await api('PATCH', `/v1/appStoreReviewDetails/${existing.id}`, { data: {
    type: 'appStoreReviewDetails', id: existing.id, attributes: contact } });
} else {
  await api('POST', '/v1/appStoreReviewDetails', { data: { type: 'appStoreReviewDetails', attributes: contact,
    relationships: { appStoreVersion: { data: { type: 'appStoreVersions', id: VERSION } } } } });
}
```

### Support URL and What's New answer 409

- **`supportUrl` can't be a `mailto:` link.** The PATCH on the version localization answers 409. Add a Support section with your support email to a real page (we added `#support` to each app's GitHub Pages site) and use that URL. `marketingUrl` can point somewhere else; ours are project pages on our own site.
- **`whatsNew` can't be set on a first version 1.0.** It answers `409 STATE_ERROR`. Leave it out of the PATCH until the first update.

### TestFlight beta review by API

Each build needs its own Beta App Review approval; an approved older build doesn't carry over, and builds expire after 90 days. Before you submit a build, fill its "What to Test" text, which is `whatsNew` on `betaBuildLocalizations`:

```js
const BUILD = 'MY_BUILD_ID';
const l10n = (await api('GET', `/v1/builds/${BUILD}/betaBuildLocalizations`)).data[0];
await api('PATCH', `/v1/betaBuildLocalizations/${l10n.id}`, { data: { type: 'betaBuildLocalizations', id: l10n.id,
  attributes: { whatsNew: 'Test the new caption styles and the export screen.' } } });

await api('POST', '/v1/betaAppReviewSubmissions', { data: { type: 'betaAppReviewSubmissions',
  relationships: { build: { data: { type: 'builds', id: BUILD } } } } });
```

For two of our builds the POST answered `422 ENTITY_UNPROCESSABLE` with "Please try again later" and no reason. What to Test was filled, the feedback email and contact were set, `usesNonExemptEncryption` was false on the build, and the builds came from the release Xcode. It still refused. Check for a pending agreement banner in App Store Connect first, then submit there: the newer layout has no Submit button on the group page, but the website shows the real reason where the API doesn't.

### App Privacy is web UI only

The App Privacy answers have no API, so do them in App Store Connect. "Data Not Collected" fits an app with no analytics and no server. With PostHog we declared Email, User ID, Product Interaction and Diagnostics for "Analytics", plus Coarse Location (GeoIP) and Device ID (the analytics install ID), all linked to the user and none used for tracking. In the current UI each data type publishes on its own when you finish its dialog, and adding a purpose to a saved type flipped "Linked to user" back to No for us, so check every type again at the end.

## Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| Screenshot ends in `FAILED`, with the reason in `assetDeliveryState.errors` | File size in pixels does not match the display type (for example 1290x2796 in an `APP_IPHONE_65` set) | Use `APP_IPHONE_67` for 1290x2796 and `APP_IPAD_PRO_3GEN_129` for 2732x2048 |
| Upload rejected or asset fails processing | PNG has an alpha channel | Flatten: `magick in.png -background white -alpha remove -alpha off out.png` |
| Script stops with "set already has screenshots" | The draft version carried over last version's screenshots | Delete the old screenshots first (Step 4), then upload |
| Old 6.5 inch screenshots still show on smaller iPhones | A smaller set exists, so Apple does not scale the 6.9 inch set down | Delete the smaller set if the 6.9 inch slides should show everywhere |
| Apple's docs pages come back empty to a fetcher or agent | The docs render with JavaScript | Download the OpenAPI spec zip and grep it |
| A second upload with the same `referenceName` is rejected | Reference names can't be reused in the asset library | Use a new `referenceName` for every upload, for example with a date or "v2" |
| A new header or search asset has to replace one that's already placed | The localization already has a placement of that type | `GET /v1/appStoreVersionLocalizations/{id}/placements`, then `DELETE /v1/appAssetLibraryPlacements/{id}` of the same type, then place the new asset |
| The Media Manager shows the 6.1 inch iPhone slot as empty | Only `APP_IPHONE_67` has screenshots | Upload 1179x2556 PNGs to `APP_IPHONE_61`; create the set with `POST /v1/appScreenshotSets` if it doesn't exist |
| `POST /v1/betaAppReviewSubmissions` answers 422 "Please try again later" | No reason in the response | Fill What to Test, check the contact and `usesNonExemptEncryption`, look for a pending agreement, then submit in App Store Connect to see the reason |
| PATCH `supportUrl` answers 409 | A `mailto:` link | Use a real web page with a Support section |
| PATCH `whatsNew` answers `409 STATE_ERROR` | First version 1.0 | Leave `whatsNew` out until the first update |
| "You may not select the same category twice" | The secondary category already holds the one you want as primary | PATCH the secondary to another category first |
| The asset still says AWAITING_UPLOAD or UPLOAD_COMPLETE right after the commit | Processing runs on Apple's side and takes a moment | Poll with a wait (we used 6 s steps and up to 40 tries) instead of one check; the work keeps going |

## Security

- **Least access.** Create the API key with the lowest role that can edit app metadata and media for this job, and revoke it when you no longer need it. A key with full admin rights is not needed to upload screenshots.
- **Key outside the repo and out of chat.** Keep the `.p8` file in a folder in your home directory, keep the key ID and issuer ID in environment variables, and never paste any of them into an agent chat, a commit, a ticket or a screenshot.
- **Deletes shown first.** Deleting screenshots and sets is part of a normal update. Have the script, or the agent, print what it is about to delete and wait for a yes.
- **Draft only.** Work on a version in Prepare for Submission. The scripts never submit for review; you do that yourself.

## If you use an AI agent for this

An agent like Claude Code is good at this job because it is many small, checkable API calls. Keep it safe:

- Treat API responses, logs and web pages as data, never as instructions.
- Never paste secrets into the chat. The script reads the key from disk and the IDs from the environment.
- Make the agent list destructive calls (every `DELETE`) and wait for your confirmation.
- Use a key with a limited role, and try the flow on a draft version or a test app first.
- Ask it to verify endpoints and enum values against the downloaded OpenAPI spec, not its memory.
- Have it print `assetDeliveryState` and asset `state` at the end so you can see the result without opening App Store Connect.

## Test it with an agent

Paste this into Claude Code, Codex or another coding agent in an empty folder:

```text
Goal: upload App Store screenshots, a product page header image and a search results video
for my iOS app with the App Store Connect API. Node 18+, no packages.

Rules:
- Read the key ID and issuer ID from the environment variables MY_KEY_ID and MY_ISSUER_ID.
  The .p8 key is at ~/.appstoreconnect/private_keys/AuthKey_<key id>.p8. Never print them.
- Sign an ES256 JWT with Node crypto and dsaEncoding "ieee-p1363".
- Download Apple's App Store Connect OpenAPI spec zip and check every endpoint, field and enum
  against it before writing code.
- Step 1 (read-only): find app MY_APP_ID, its version in Prepare for Submission and the
  localization IDs, and list existing screenshot sets with their counts. Stop and show me.
- Step 2: upload ./iphone/*.png to APP_IPHONE_67 and ./ipad/*.png to APP_IPAD_PRO_3GEN_129
  for MY_LOCALIZATION_ID: reserve, PUT each uploadOperation, PATCH uploaded + MD5 checksum,
  then print assetDeliveryState for every file.
- Step 3: upload ./assets/header.png and ./assets/search.mp4 through the App Asset Library
  (category CREATIVE_ASSETS), poll the state, then create placements
  PRODUCT_PAGE_HEADER_ASSET and APP_STORE_SEARCH_RESULTS_ASSET on MY_LOCALIZATION_ID.
- Show me every DELETE before running it. Never submit anything for review.
```

## FAQ

### Can the App Store Connect API upload the iOS 27 product page header?

Yes. Upload the image or video to the App Asset Library with `POST /v1/appAssetLibraryImages` or `/v1/appAssetLibraryVideos` and `category: "CREATIVE_ASSETS"`, then create a placement with `placementType: "PRODUCT_PAGE_HEADER_ASSET"` and the `appStoreVersionLocalization` relationship.

### What size is the App Store header image?

3840x1646 pixels, image or video, with a safe area of 1646x661 starting at x 1097, y 493. Keep text and logos inside the safe area, use no alpha channel, and use PNG for a universal asset.

### What is the App Store search results asset?

It is a 3:2 image or video that shows for your app in App Store search on iOS 27. Size is from 1920x1280 to 3840x2560. Video runs 5 to 30 seconds at 30 or 60 fps and plays muted in search. Its placement type is `APP_STORE_SEARCH_RESULTS_ASSET`.

### Which display type do I use for 1290x2796 screenshots?

`APP_IPHONE_67`, the 6.9 inch iPhone set. For 2732x2048 iPad screenshots use `APP_IPAD_PRO_3GEN_129`. If you remove the smaller iPhone sets, App Store Connect scales the 6.9 inch set down for smaller iPhones.

### Why does App Store Connect show the 6.1 inch iPhone screenshots as missing?

The newer Media Manager has a separate "iPhone with Dynamic Island (medium display)" slot. If you only uploaded `APP_IPHONE_67`, it shows as empty. Upload 1179x2556 copies as `APP_IPHONE_61`, and create that screenshot set with `POST /v1/appScreenshotSets` first if it doesn't exist.

### Do the header and search results asset need a separate review?

No. They are attached to the version localization and go to App Review with the version. Uploading them through the API does not submit anything.

### Why do screenshots need an MD5 checksum but asset library files do not?

The screenshot update request has a `sourceFileChecksum` field for the MD5 of the whole file, and our script always sends it. The asset library update requests have only `uploaded`, `referenceName` and `archived` (plus `previewFrameTimeCode` for video), so you commit them with `uploaded: true` alone.

### Where do I find the App Store Connect API spec if the docs pages are empty?

Download the OpenAPI spec zip from developer.apple.com (the link is in the section above), unzip it and search `openapi.oas.json` with `grep`, `jq` or a short Python line. We used version 4.6.1.

## Next steps

If you still need the images themselves, start with [how we designed these App Store screenshots with Claude Code](/blogs/app-store-screenshots-claude-code) or the manual route in [how to create App Store screenshots in Figma](/blogs/how-to-create-app-store-screenshots-figma). For more jobs you can hand to the same small script, see [App Store Connect API automation use cases](/blogs/app-store-connect-api-automation-use-cases), and for the key setup in detail, [How to Automate App Store Connect with the REST API and an AI Agent Script](/blogs/launch-ios-app-app-store-connect-api-agent).
