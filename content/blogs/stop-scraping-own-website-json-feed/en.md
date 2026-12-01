---
title: How to Stop Scraping Your Own Website from Your App (Move the Data to a JSON Feed with a Fallback)
seoTitle: How to Stop Scraping Your Own Website from Your iOS App
description: Replace HTML scraping in your iOS app with a JSON feed from your Next.js API, ship the app first with a fallback, and cache the list so it works offline.
category: Apple App Store
publishedAt: 2026-12-01T02:13:14+05:30
updatedAt: 2026-12-01T02:13:14+05:30
order: 112
readTime: 12 min
primaryKeyword: api vs web scraping mobile app
keywords: [api vs web scraping mobile app, stop scraping own website, json feed for ios app, cache then network swift, nextjs route handler json feed, ios app html parsing fragile, backward compatible api ios, swift urlsession cache json, decouple app from website markup]
related: [build-video-editor-app-iphone-swiftui, host-nextjs-on-vps-with-coolify, llms-txt-and-markdown-twins-for-ai-agents, render-video-wkwebview-iphone-avassetwriter]
subclipBlurb: Subclip's AI Video Editor for iPhone loads its 281 motion-graphics templates from the subclip.app feed described here, with posters and previews from one JSON reply.
rankizzBlurb: Rankizz tracks whether your developer guides rank in Google and get cited by AI search, with a web app, REST API and MCP server.
---

If your app reads data out of your own website's HTML, it will break the day someone redesigns that page. The fix is small: add the fields the app needs to a JSON endpoint, have the app read that first, and keep the old HTML parsing only as a fallback until the server change is live. After this guide you'll know how to do that switch without a coordinated release, and how to cache the list so it still shows offline.

This happened in my iPhone app. AI Video Editor by Subclip shows the 281 motion-graphics templates from subclip.app. Names and categories came from a proper API, but each template's poster image and preview video were picked out of the public gallery page with a regular expression. The code below is simplified from the real Swift and Next.js files.

![Diagram: before, the iPhone app called the search API for names and categories, then downloaded the public gallery HTML and used a regex to pick out poster and preview links, which breaks if the page layout changes. After, the app shows its cached list, then gets name, category, posterUrl, previewUrl and portrait from the search API in one reply. It fetches the gallery page only if an entry has no posterUrl, saves the list to web-templates.json in the Caches folder, and downloads a template's code only when someone uses it.](https://cdn.prosamik.com/blogs/stop-scraping-own-website-json-feed/templates-feed-before-after-20261201.webp)

## Why scraping your own site is a problem

It feels harmless because you own both sides. It isn't:

- **The page is built for people.** Anyone redesigning the gallery thinks about visitors, not about an app that greps its markup. A new layout, a renamed field or a different framework version silently changes what the regex sees.
- **The app can't be fixed quickly.** A web page changes in one deploy. A broken app waits for a new build, App Review and users updating.
- **It fails quietly.** In my case nothing would crash. Templates would still appear, with names, but as grey cards with no thumbnails or previews. Nobody gets an error to report.
- **It's heavy.** The app downloaded the whole gallery page on every refresh just to read a few hundred links.

My own reaction when Claude first flagged the risk was "sorry, I didn't understand this". The plain version: the app gets the details from a list made for apps, but the pictures from a page made for people, and pages made for people change.

## Quick answer

1. Find what the app scrapes (here: `posterUrl`, `previewUrl` and the orientation) and check that the server already has those values.
2. Add them to the JSON endpoint the app already calls. Adding fields doesn't break existing clients.
3. In the app, use the JSON fields when present, and fetch and parse the HTML only when they're missing.
4. Ship the app whenever it's ready; deploy the server whenever it's ready. Both orders work.
5. Cache the last good list on the device, show it first, and replace it after the network call.
6. Delete the HTML fallback once every server returns the new fields.

## What I ran this on

| Item | Value |
|---|---|
| Web | Next.js App Router route handler at `/api/motion-templates/search` |
| App | SwiftUI iPhone app, `URLSession`, `JSONSerialization` |
| Data | 281 templates (HyperFrames, Remotion and HTML/CSS), each with a poster image and a preview video |
| Cache | One JSON file in the app's Caches directory |
| Placeholders here | `app.example.com`, `/api/templates/search`, `/templates` |

## Step 1: Find out what the app scrapes

Look for HTML parsing in the app. In mine, one function ran a regular expression over the gallery page's embedded page data:

```swift
static func media(fromGallery html: String) -> [String: (poster: String, preview: String, portrait: Bool)] {
    let s = html.replacingOccurrences(of: "\\\"", with: "\"")
    let re = try! NSRegularExpression(pattern:
        #"\{"key":"([a-z0-9-]+/[a-z0-9-]+)","name":"[^"]*","href":"[^"]*","engineName":"[^"]*","posterUrl":"([^"]+)","previewUrl":"([^"]+)","portrait":(true|false)\}"#)
    // ... collect key -> (poster, preview, portrait)
}
```

That pattern depends on the exact field order and escaping of data a web framework serialises into the page. Any change to the gallery component would break it. Write down every value the scraper extracts. Those are the fields your feed needs.

## Step 2: Add the fields to the JSON feed

Check where the page gets the values. In my case every template record on the server already had `posterUrl`, `previewUrl`, `width` and `height`; the search feed just didn't include them. The change was three lines in the route handler:

```ts
export const revalidate = 3600;

export async function GET(request: Request) {
  const entries = templatesIn({ kind: 'hub' }).map((t) => ({
    key: t.key,
    name: t.name,
    href: templatePath(t),
    engineName: engineName(t.engine),
    categoryName: categoryName(t.category),
    summary: t.summary ?? '',
    // Card media for the apps, so they never parse the gallery page.
    posterUrl: t.posterUrl,
    previewUrl: t.previewUrl,
    portrait: t.height > t.width,
  }));
  return NextResponse.json({ entries }, {
    headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400' },
  });
}
```

Adding fields is backward compatible. The website's search box, which also uses this feed, ignores fields it doesn't read. Leave a comment saying an app depends on the shape, so the next person doesn't trim it.

You should see the new fields with curl after a deploy:

```bash
curl -s "https://app.example.com/api/templates/search?locale=en" | head -c 400
```

## Step 3: Read the feed first, fall back to the page

The app shouldn't wait for the server deploy, and old servers (or a cached CDN response) may still return the old shape for a while. So the app takes the new fields when present and only fetches the page when any entry lacks them:

```swift
let list = try await fetch("https://app.example.com/api/templates/search?locale=en")
let entries = (try JSONSerialization.jsonObject(with: list) as? [String: Any])?["entries"] as? [[String: Any]] ?? []

// Older servers don't send media. Only then read it from the public page.
var media: [String: (poster: String, preview: String, portrait: Bool)] = [:]
if entries.contains(where: { $0["posterUrl"] == nil }),
   let page = try? await fetch("https://app.example.com/templates") {
    media = Self.media(fromGallery: String(decoding: page, as: UTF8.self))
}

let templates = entries.compactMap { e -> WebTemplate? in
    guard let key = e["key"] as? String, let name = e["name"] as? String else { return nil }
    let m = media[key]
    return WebTemplate(key: key, name: name,
                       poster: (e["posterUrl"] as? String) ?? m?.poster,
                       preview: (e["previewUrl"] as? String) ?? m?.preview,
                       portrait: (e["portrait"] as? Bool) ?? m?.portrait ?? false)
}
```

Three details matter:

- **The fallback is `try?`.** If the page fetch or the regex fails, templates still show, just without pictures. The feed is what decides whether the list loads at all.
- **Per-field fallback.** Each field prefers the feed and uses the scraped value only if the feed didn't send it.
- **A dated comment.** Mine says the fallback "can go once every server returns them". Without that note, dead code stays forever.

I checked it on the phone before the server deploy: all 281 templates showed thumbnails, through the fallback. After the deploy, the same build uses the feed and never downloads the page.

## Step 4: Cache the list and refresh in the background

Templates are on the Home screen, the Templates tab and the editor's Motion sheet, so the list should appear instantly and work offline. The app shows the last saved list first and replaces it when the network answers:

```swift
private var cacheURL: URL {
    FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0]
        .appendingPathComponent("templates.json")
}

func load(force: Bool = false) async {
    if templates.isEmpty, let data = try? Data(contentsOf: cacheURL),
       let cached = try? JSONDecoder().decode([WebTemplate].self, from: data) {
        templates = cached                              // instant, also offline
    }
    guard force || !loading else { return }
    loading = true; defer { loading = false }
    do {
        let next = try await fetchTemplates()           // Step 3
        guard !next.isEmpty else { throw URLError(.zeroByteResource) }
        templates = next
        if let data = try? JSONEncoder().encode(next) { try? data.write(to: cacheURL) }
    } catch {
        if templates.isEmpty { self.error = "Couldn't load templates. Check your connection." }
    }
}
```

- **Never replace a good list with an empty one.** An empty response is treated as an error, so a bad deploy can't wipe the cache.
- **Show an error only when there's nothing to show.** With a cached list, a failed refresh is silent.
- **Caches, not Documents.** iOS may clear the Caches directory under storage pressure, which is fine for data you can download again.
- **Fetch heavy data on use.** The list is small. A template's source code comes from a separate endpoint only when someone taps "Use template", and that endpoint needs a signed-in account.

New templates published on the website show up the next time someone opens one of those screens, with no app update. Pull to refresh in the Templates tab calls `load(force: true)`.

## Step 5: Ship in either order, then delete the fallback

Because the app handles both shapes, there's no release coordination:

| Situation | What the app does |
|---|---|
| Old server, new app | Feed has no `posterUrl`, app fetches the page and parses it (as before) |
| New server, old app | Old app ignores the new fields and keeps parsing the page |
| New server, new app | App uses the feed only; the page is never downloaded |
| Offline | App shows the cached list; images and previews load from their URLs when back online |

Once the server is deployed and old app versions have dropped off, delete the fallback and the regex. Until then they cost nothing when the feed is complete, because the page is never fetched.

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| Templates show names but grey cards | The scraper stopped matching after a page change | Add the media fields to the feed; this is exactly the failure the switch prevents |
| New fields don't appear after deploy | The CDN is still serving the cached old response (`s-maxage=3600`) | Wait out the cache time or purge it; the app falls back meanwhile |
| App still downloads the page after the deploy | At least one entry has no `posterUrl` | Find templates missing media on the server; the check is "any entry", by design |
| List is empty offline on first launch | No cache yet | Expected; the first launch needs the network once |
| The feed returns an empty `entries` array | A bad deploy or a filter bug on the server | The app keeps the cached list because empty responses count as errors; fix the server |

## Security

- **Return only public data from public feeds.** Poster and preview URLs were already public on the page. Template source code stays behind a signed-in endpoint.
- **Don't trust URLs blindly.** The app loads images and videos from whatever the feed says. Serve them from your own CDN domain and keep the feed on HTTPS.
- **Identify your client.** My app sends an `X-Subclip-Client` header. It's not security, but it lets you see app traffic in logs and rate limit it separately.
- **Cache headers on a public feed are fine; on personalised data they are not.** `public, s-maxage` is right here because every user gets the same list.

## If you use an AI agent for this

- Ask the agent to list every place the app parses HTML from your own domains. That's a quick, high-value audit.
- Have it add fields to the API without removing or renaming any, and run the web type-check before you deploy.
- Make it test the app against the current production server before the deploy, so the fallback path is proven.
- Ask for the plain-language explanation of the risk too. I needed it, and it's what made the change an easy yes.

## Test it with an agent

```text
Audit my iOS app for scraping of my own website. 1) Search the Swift sources for
NSRegularExpression, "html", and fetches of non-/api/ URLs on my domain, and list each
with file and line. 2) For each one, name the API endpoint that should provide that data
instead, and the fields to add. 3) Don't change any code. Report each step as OK or the
exact error.
```

## FAQ

### Is it bad for an app to scrape its own website?

Yes, for anything the app relies on. The page is designed for people and changes with redesigns, and the app can't be fixed without a new release. A JSON endpoint is a stable contract.

### Do I need to release the app and the server at the same time?

No. If the app prefers the new JSON fields and falls back to the old source when they're missing, you can ship either one first.

### Will adding fields to my API break existing clients?

Normally no. JSON clients ignore fields they don't read. Removing or renaming fields is what breaks clients.

### How do I make a list load instantly in a SwiftUI app?

Save the last good response to a file in the Caches directory, show it first, then refresh from the network and replace it only if the new list isn't empty.

### Do I need an app update to show new items from my website?

Not if the app reads the list from an API at runtime. New items appear the next time the app refreshes the list.

### When can I remove the HTML fallback?

When every server returns the new fields and the old app versions that need the page are no longer in use. Leave a comment in the code with that condition.

## Next steps

For how the rest of the app is put together, read [the architecture of AI Video Editor by Subclip](/blogs/build-video-editor-app-iphone-swiftui). For the server side, see [hosting a Next.js app on your own VPS with Coolify](/blogs/host-nextjs-on-vps-with-coolify). The same idea, a clean machine-readable copy instead of scraping pages, is behind [llms.txt and Markdown twins for AI agents](/blogs/llms-txt-and-markdown-twins-for-ai-agents). The templates in this post are the ones in [Subclip](subclip:inline-templates-feed)'s iPhone app.
