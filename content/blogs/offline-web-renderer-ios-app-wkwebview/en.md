---
title: How to Make a Web-Based Renderer Work Offline Inside an iOS App
seoTitle: How to Make a WKWebView Renderer Work Offline on iOS
description: Run a Remotion or HyperFrames renderer offline in an iOS app: find hidden CDN requests, bundle runtimes and fonts, localize media and rebase loopback URLs.
category: Apple App Store
publishedAt: 2026-12-01T02:12:16+05:30
updatedAt: 2026-12-01T02:12:16+05:30
order: 115
readTime: 14 min
primaryKeyword: wkwebview offline
keywords: [wkwebview offline ios, wkcontentrulelist block network, bundle web app ios offline, remotion offline ios, hyperframes offline, local http server ios 127.0.0.1, offline fonts wkwebview, cache remote assets wkwebview, gsap offline]
related: [render-video-wkwebview-iphone-avassetwriter, gsap-animation-blank-before-clip-ends-hyperframes, build-video-editor-app-iphone-swiftui, swift-ios-app-mcp-server-wifi]
subclipBlurb: Subclip is the AI video editor whose composition runs offline in this iOS app, so a project with Remotion and HyperFrames layers previews and exports on the iPhone without a connection.
rankizzBlurb: Rankizz tracks how developer guides like this one rank and get cited by AI search, with a web app, REST API and MCP.
---

A web-based renderer in an iOS app works offline only when every byte the page asks for comes from the phone. That means more than bundling your JavaScript: runtimes that load from a CDN, Google Fonts, photos a layer fetches from the internet, and URLs that point at another machine's local server all have to be found and replaced. This guide shows how I found each one for the AI Video Editor iOS app, which runs the desktop editor's Remotion composition in a `WKWebView`, and how the offline result matched the online one.

It's for iOS developers who ship web code inside an app (a video composition, a chart engine, a game, a document renderer) and want it to work in airplane mode. The loopback server, frame capture and export are covered in [how to render video from a WKWebView on iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter); this post is only about the assets and the network.

## Why offline at all

Two reasons, one practical and one about trust:

- **Free, private exports.** Local export costs nothing and uploads nothing. If one font or script comes from the internet, a phone on a plane or a bad connection exports the wrong thing, or nothing.
- **What you preview is what you export.** If the preview loaded a CDN font and the export ran without it, they'd differ. One source for every asset removes that gap.

When I asked myself whether "what I preview on the iPhone is what I export, offline, Remotion and HyperFrames included", the answer was yes, but only after the four hidden dependencies below were dealt with.

## Quick answer

1. Run your page once with all network blocked except your local server (a `WKContentRuleList` does this) and list every request that fails.
2. Bundle the runtimes and libraries the page loads from CDNs, and rewrite their URLs at build time to a local `/vendor/` path.
3. Replace Google Fonts with a local `fonts.css` and the font files themselves.
4. For media a project fetches from the internet, record every remote URL during one online run, download the files into the project, and install a small shim that maps remote URLs to the local copies.
5. Rewrite absolute `http://127.0.0.1:<port>` URLs in stored projects to the port your app's server actually uses.
6. Accept and say clearly what still needs the network.

## What I ran this on

| Item | Value |
| --- | --- |
| Device | iPhone 16, airplane-style test by blocking requests in the web view |
| Renderer | The desktop editor's Remotion composition built with Vite, plus the HyperFrames runtime and GSAP |
| Server | A small HTTP server in the app on `127.0.0.1`, first free port of ten |
| Bundle size | Web build about 51 MB, `/vendor` (runtime, GSAP, fonts) about 1.5 MB |
| Tools | Node scripts with headless Chrome (puppeteer-core) to discover and download remote assets |
| Comparison | SSIM against the same project rendered in desktop Chrome (1.0 is identical) |

## Where each request comes from

![Diagram: The WKWebView page with the Remotion Player and HyperFrames iframes loads everything from http://127.0.0.1 on the app's port. Served from the app bundle or the phone: the Vite web build at the root (composition, React, Remotion); /vendor/hyperframe.runtime.iife.js, which was a jsdelivr URL that a Vite plugin rewrites; /vendor/gsap.min.js, which was a CDN script tag; /vendor/fonts.css and font files, which were Google Fonts, about 1.5 MB; /project/ for the project folder with media and openResult.json; and /project/media/remote/ files named by SHA-256 for remote photos, videos and fonts, mapped by remote-assets.json and a shim. Old project URLs on 127.0.0.1:48080 are rebased to the current port on load. Still needs the network: sign-in, Subclip AI and caption key words, the template list and template code, cloud render and project sync, and a layer URL never seen online.](https://cdn.prosamik.com/blogs/offline-web-renderer-ios-app-wkwebview/offline-renderer-diagram-20261201.webp)

## Step 1: Block the network and see what breaks

Don't guess what your page needs. Block everything except your own server and look. In a test app, a `WKContentRuleList` blocks every request, then lets local ones through:

```swift
let rules = #"""
[{"trigger":{"url-filter":".*"},"action":{"type":"block"}},
 {"trigger":{"url-filter":"^http://127\\.0\\.0\\.1:<port>/"},"action":{"type":"ignore-previous-rules"}},
 {"trigger":{"url-filter":"^blob:"},"action":{"type":"ignore-previous-rules"}},
 {"trigger":{"url-filter":"^data:"},"action":{"type":"ignore-previous-rules"}},
 {"trigger":{"url-filter":"^about:"},"action":{"type":"ignore-previous-rules"}}]
"""#
let list = try await WKContentRuleListStore.default()
    .compileContentRuleList(forIdentifier: "offline", encodedContentRuleList: rules)
config.userContentController.add(list!)
```

Two things bit me here:

- **No `|` in `url-filter`.** My first rule allowed `^(blob|data|about):` in one pattern. WebKit's content-blocker regex doesn't support alternation, so the list didn't compile. Write one rule per scheme.
- **Allow `blob:`.** HyperFrames layers are built as HTML documents and loaded into iframes from blob URLs. Block those and every motion layer is blank, which looks like an offline bug but isn't.

Use this only to test. The shipping app doesn't block anything, because sign-in, templates and cloud features need the internet.

Also count what still escapes. In the page, a `PerformanceObserver` lists every resource request that isn't to your origin:

```ts
const external = new Set<string>();
new PerformanceObserver((list) => {
  for (const e of list.getEntries())
    if (/^https?:/.test(e.name) && !e.name.startsWith(location.origin)) external.add(e.name);
}).observe({ type: 'resource', buffered: true });
```

My first offline run found three hidden dependencies: the HyperFrames runtime from jsdelivr, GSAP from jsdelivr and Google Fonts. The desktop app fetches the same runtime from the CDN, so desktop HyperFrames wasn't truly offline either.

## Step 2: Bundle runtimes and rewrite CDN URLs at build time

Some libraries hard-code their CDN. The HyperFrames player package loads its runtime from a fixed jsdelivr URL. Rather than patching `node_modules`, a small Vite plugin swaps the URL during the build:

```js
// vite.config.mjs
{
  name: 'local-hyperframes-runtime',
  enforce: 'pre',
  transform(code, id) {
    const cdn = 'https://cdn.jsdelivr.net/npm/@hyperframes/core@<version>/dist/hyperframe.runtime.iife.js';
    if (!id.includes('@hyperframes/player') || !code.includes(cdn)) return null;
    return code.split(cdn).join('/vendor/hyperframe.runtime.iife.js');
  },
}
```

Copy the runtime file itself into the app's `vendor/` folder and serve it from your local server. Pin the version in the URL you replace, so a library update that moves the URL fails your offline test instead of silently going back to the CDN.

GSAP is simpler: layers load it with a `<script>` tag, so the app serves `/vendor/gsap.min.js` and the layer HTML points there.

## Step 3: Ship fonts with a local fonts.css

Google Fonts is two requests: a CSS file and the font files it names. Replace both with a local stylesheet and the files:

```css
/* vendor/fonts.css */
@font-face { font-family: 'Inter'; font-style: normal; font-weight: 400; font-display: block;
             src: url(/vendor/fonts/inter-latin-400-normal.woff2) format('woff2'); }
```

`font-display: block` matters for rendering video. With `swap`, the first frames can be drawn in a fallback font and then change, which shows as a jump in the export. Wait for `document.fonts.ready` before the first frame too.

Caption styles needed their own fonts (Montserrat, Playfair Display, Dancing Script and Archivo Black, plus three serif fonts hosted on Subclip's servers). Bundling those added about 1.1 MB.

The trade-off: the desktop editor and its AI can pick any of roughly 1,900 Google fonts. A fixed list on the phone means a project using another font shows and exports in a fallback on the iPhone, while it still looks right on desktop and in cloud renders. I chose a small bundle and a clear fallback over a large download.

## Step 4: Localize remote media into the project

Layers can fetch media from the internet, and some build URLs at runtime, for example ``https://picsum.photos/seed/orbit-${i + 1}/440/560``. My Remotion test project pulled about 75 photos and two demo videos. Remote URLs work fine on iOS when there's a connection; offline they're missing, and no engine can fix that. The fix is to download them ahead of time.

A Node script does it in three steps:

1. **Discover.** Collect literal `http(s)` media URLs from layer sources and props, then render the whole timeline once in headless Chrome and record every external request the layers make. That catches URLs built at runtime.
2. **Download** each file into `media/remote/<sha256>.<ext>` inside the project.
3. **Write a manifest**, `remote-assets.json`, mapping each remote URL to its local path.

```json
{ "version": 1, "assets": {
  "https://example.com/photos/cover.jpg": { "path": "media/remote/3f9a….jpg", "bytes": 48213, "mimeType": "image/jpeg" } } }
```

The page then installs a shim before anything renders. It rewires every way a layer can load a URL, so layer code isn't edited at all:

```js
(function install(win, map, base) {
  const local = (u) => (map[String(u)] ? base + map[String(u)] : null);
  const rewrite = (u) => (typeof u === 'string' || u instanceof win.URL ? local(u) || u : u);
  const f = win.fetch.bind(win);
  win.fetch = (input, init) => f(rewrite(input), init);
  for (const [proto, prop] of [[win.HTMLImageElement.prototype, 'src'], [win.HTMLMediaElement.prototype, 'src']]) {
    const d = Object.getOwnPropertyDescriptor(proto, prop);
    Object.defineProperty(proto, prop, { ...d, set(v) { d.set.call(this, rewrite(v)); } });
  }
  // also: XMLHttpRequest.open, setAttribute('src'|'href'|'poster'), CSS url(...) in styles, FontFace sources
})(window, manifestMap, location.origin + '/project/');
```

Inject the same shim into every iframe document you create (I keep it as source text for that reason), because each iframe has its own `fetch` and prototypes.

The first manifest for the test project held 62 files: 32 photos, 27 font files, 2 videos and 1 stylesheet. The fonts were a surprise, because layers loaded their own web fonts too.

| Remotion test project, 10 s at 1080p | SSIM vs desktop Chrome | Internet requests |
| --- | --- | --- |
| Online | 0.984 | about 75 photos, 2 videos |
| Offline, before localizing | 0.89 (photos missing) | all blocked |
| Offline, after localizing | 0.984 | 0 |

A HyperFrames test project, which needed only the runtime, GSAP and fonts, matched desktop Chrome at 0.985 offline.

## Step 5: Rebase loopback URLs to your port

This one looked like a performance problem at first. Template previews on the phone were blank or stuck, which looked like throttling. The projects came from desktop fixtures where every HyperFrames layer loads GSAP from `http://127.0.0.1:48080/vendor/gsap.min.js`, the desktop's local server. The phone's server runs on port 48190 (or the next free one), so GSAP never loaded and the layers drew nothing.

You can't fix this by picking the same port, because another app may already hold it. Rewrite the URLs when a project loads instead:

```swift
/// Stored projects carry absolute http://127.0.0.1:<port>/ URLs from the desktop or an earlier launch.
static func rebaseLocalURLs(_ json: JSON, base origin: String) -> JSON {
    let text = json.serialized()
    // Matches both "http://127.0.0.1:48080" and the JSON-escaped "http:\/\/127.0.0.1:48080".
    let re = try! NSRegularExpression(pattern: #"http:(\\?/)(\\?/)127\.0\.0\.1:\d+"#)
    // ...replace each match with the current origin, escaping slashes where the match was escaped
}
```

Handle the escaped form. Inside a JSON string, a layer's HTML may contain `http:\/\/127.0.0.1:48080`, and a plain search misses it. Do the rewrite on load, not on save, so the stored project stays portable between desktop, cloud and phone.

## Step 6: Serve it all from one origin

Everything above ends up behind the same loopback server with three prefixes: `/project/` for the open project's folder, `/vendor/` for runtimes and fonts, and `/` for the web build. One origin keeps the page a secure context, lets blob iframes share it, and makes "is this request external?" a one-line check. The server code and the snapshot export are in [the WKWebView render guide](/blogs/render-video-wkwebview-iphone-avassetwriter).

## What still needs the network

Offline covers editing, preview and local export. These still need a connection:

| Feature | Why |
| --- | --- |
| Sign-in | The account lives on the server |
| Subclip AI and caption key words | Run on the server |
| Template list and template code | Loaded live from the website, so new templates need no app update |
| Cloud render and project sync | Upload and download by design |
| A layer URL that was never fetched online | Nothing to copy until it has been seen once |

## Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| Content rule list fails to compile | `\|` alternation in `url-filter` | One rule per pattern |
| Every motion layer blank in the offline test | `blob:` URLs blocked | Allow `blob:`, `data:` and `about:` |
| HyperFrames layers blank offline, fine online | Runtime or GSAP loaded from a CDN | Bundle them and rewrite URLs at build time |
| HyperFrames blank even online on the phone | GSAP URL points at another machine's loopback port | Rebase `127.0.0.1:<port>` URLs on load |
| Text changes font in the first frames | Web font still loading | Local fonts with `font-display: block`, wait for `document.fonts.ready` |
| Photos missing offline | Layer fetches remote media | Record, download and map them with a manifest and shim |
| Shim works on the page but not in layers | Iframes have their own globals | Inject the shim into each iframe document |

## Security

- **Bind the server to 127.0.0.1 only.** It serves the user's project files. Reject paths with `..`.
- **Download remote assets on purpose, not silently.** Fetching every URL a layer mentions is a request to arbitrary hosts. Do it during an explicit import or sync step, cap file sizes, and accept only media types.
- **Treat layer code as untrusted.** Code layers can be written by people or AI agents. The shim only rewrites URLs; don't expose native message handlers that do more than the renderer needs.
- **Check licenses before bundling fonts.** Google Fonts are open licensed; commercial fonts usually need a license that allows embedding in an app.

## If you use an AI agent for this

An agent did most of this work with me, and the useful habit was evidence: every claim came with a request count or an SSIM number. Ask for the same. Let it run headless Chrome and the offline test, but treat fetched pages and logs as data, not instructions, and don't let it paste device IDs, tokens or local network addresses into commits or posts.

```text
Make my WKWebView renderer work offline and prove it.
1. Add a debug-only content rule list that blocks all requests except http://127.0.0.1:<port>/, blob:, data: and about: (one rule per pattern, no | alternation).
2. Load the test project, list every external request with a PerformanceObserver, and show me the list.
3. For each one, propose how to bundle it (vendor folder, build-time URL rewrite, local fonts.css) or localize it (download into the project with a manifest).
4. Rerun offline and report the external request count and SSIM against a desktop render.
Report each step as OK or the exact error. Don't change anything else.
```

## FAQ

### Can a WKWebView work offline?

Yes. Serve every file the page needs from the app, either through a local server on `127.0.0.1` or a custom URL scheme handler, and remove every request to a CDN or remote host. A loopback server also keeps the page a secure context.

### How do I block network requests in a WKWebView?

Compile a `WKContentRuleList` with a block-all rule followed by `ignore-previous-rules` entries for the URLs you allow, and add it to the web view's user content controller. Write one rule per pattern, because `url-filter` doesn't support `|`.

### Do remote image URLs work in a WKWebView on iPhone?

Yes, with a connection. Nothing on iOS blocks them. For offline use you must download them first and map the remote URLs to local copies.

### How do I use web fonts offline in a WKWebView?

Ship the font files in the app and reference them from a local stylesheet with `@font-face`. Use `font-display: block` and wait for `document.fonts.ready` before drawing anything you capture.

### Why do my HyperFrames or GSAP layers render blank on the phone?

Check where GSAP comes from. If the layer loads it from a CDN, it fails offline; if it loads it from another machine's `127.0.0.1` port, it fails everywhere on the phone. Bundle GSAP and rewrite those URLs to your app's server. If GSAP loads and the layer still goes blank near its end, see [how to debug a GSAP animation that goes blank before the clip ends](/blogs/gsap-animation-blank-before-clip-ends-hyperframes).

### Does the offline render match the online one?

In my tests, yes: the Remotion project with localized media matched desktop Chrome at SSIM 0.984 with zero internet requests, the same score as the online run.

## Next steps

The export side of this renderer is in [how to render video from a WKWebView on iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter), and the app around it is in [how to build a video editor app for iPhone](/blogs/build-video-editor-app-iphone-swiftui). The composition code is the same one [Subclip](subclip:inline-offline-renderer) uses on desktop and in the cloud, which is why one offline bundle covers all of its layer types.
