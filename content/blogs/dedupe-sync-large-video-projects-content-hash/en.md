---
title: How to Sync Large Video Projects Without Re-uploading (Content-Hash Deduplication)
seoTitle: How to Sync Video Projects Without Re-uploading
description: Store each media file once by its SHA-256, ask the server what it lacks before pushing, reuse local copies on pull, and re-render only changed frame ranges.
category: Developer tools
publishedAt: 2026-12-01T06:29:44+05:30
updatedAt: 2026-12-01T06:29:44+05:30
order: 139
readTime: 15 min
primaryKeyword: content hash deduplication sync
keywords: [content addressed storage, sha256 file deduplication, sync large files without reupload, video project sync, hash cache mtime size, upload only missing files, verify download sha256, render cache invalidation, frame range fingerprint, git like sync for media]
related: [mobile-video-editor-rendering-native-webkit-cloud, nextjs-cloudflare-r2-cdn-wrangler, compare-two-video-renders-ssim-ffmpeg]
subclipBlurb: Subclip's desktop AI video editor syncs and cloud-renders projects this way, so a small edit re-uploads a small project file instead of every video again.
rankizzBlurb: Rankizz tracks whether engineering guides like this one rank in Google and get cited by AI search, with a web app, REST API and MCP server.
---

To sync large video projects without re-uploading them, split each project into a small project file and its big media files, and store every media file once per account under its SHA-256 hash. Before a push, send the list of hashes and let the server answer which ones it lacks. Upload only those. On pull, skip files you already have, copy ones you have under another name, and verify every download against its hash.

This guide is for developers building a desktop or mobile app whose projects reference gigabytes of media: video editors, design tools, game editors, audio workstations. It is written from a real build: project sync and cloud rendering in my desktop video editor, Subclip. The project format below is generic and the snippets are simplified on purpose.

![Diagram: a project folder with project.json and two clips goes to "Hash media", which uses a cache keyed by path, size and modification time. The hasher sends a list of SHA-256 hashes to the sync server, which answers which are missing, for example clip-b. The hasher also produces a slim package with the project file, small files and a blob manifest. Push uploads only the missing blobs into a blob store that keeps one copy per account under blobs/<sha256>.](https://cdn.prosamik.com/blogs/dedupe-sync-large-video-projects-content-hash/content-hash-sync-architecture-20261201.svg)

## Quick answer

1. Keep small files (the project JSON, fonts, thumbnails) inside the project package. Move every file above a threshold (I use 1 MB) out, keyed by its SHA-256.
2. Cache hashes by path, file size and modification time, so a 2 GB video is read once, not on every sync.
3. On push, send the manifest of hashes; the server replies with the missing ones; upload only those, in resumable parts for big files.
4. On pull, skip blobs already in the project, copy blobs found locally under another path, download the rest, and check size and hash while streaming.
5. Reference-count blobs on the server, so storage counts each file once and deletes it only when nothing points at it.

```json
// project/blob-manifest.json
{
  "files": [
    { "path": "media/interview.mp4", "sha256": "<64 hex chars>", "bytes": 1268000000 },
    { "path": "media/broll-01.mov", "sha256": "<64 hex chars>", "bytes": 84000000 }
  ]
}
```

## What I ran this on

| Item | Value |
|---|---|
| Client | Electron desktop app (Node `crypto` and streams in the main process) |
| Server | A web app API plus object storage (Cloudflare R2 in my case) |
| Project shape | A project folder with a JSON timeline, small assets and large media files |
| Largest test project | 1:44:00 long, 1.89 GB of media including one 1.26 GB video |
| Hash | SHA-256 over the full file |
| Placeholders here | `api.example.com`, `my-bucket`, `<token>` |

## Step 1: Split the project into a package and blobs

A project has two kinds of data. The timeline, settings and small assets change on almost every edit and are tiny. Source videos are huge and almost never change. Treat them differently.

- **Package:** the project JSON plus every file under the threshold, zipped or tarred as usual.
- **Blobs:** every file at or above the threshold, listed in a manifest with its path in the project, its hash and its size. The blob bytes are not in the package.

A threshold around 1 MB keeps fonts and thumbnails inside the package (one request instead of dozens) while moving every real media file out. Old app versions that don't understand the manifest should get a clear message such as "This project needs a newer version of the app" instead of a broken import. Projects with no large files can stay in the old format so they open everywhere.

## Step 2: Hash once and remember it

Hashing 1.89 GB from disk takes many seconds. Doing it on every sync makes sync feel slow even when nothing changed. Cache the result by path, and trust it only while the file's size and modification time are unchanged.

```ts
// src/sync/hash-cache.ts (simplified on purpose)
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { stat, readFile, writeFile, rename } from 'node:fs/promises';
import { pipeline } from 'node:stream/promises';

type Entry = { size: number; mtimeMs: number; sha256: string; usedAt: number };
let cache: Map<string, Entry> | undefined;

export async function fileSha256(path: string) {
  cache ??= await load();
  const info = await stat(path);
  const hit = cache.get(path);
  if (hit && hit.size === info.size && hit.mtimeMs === info.mtimeMs) {
    hit.usedAt = Date.now();
    return hit.sha256;                                   // no disk read
  }
  const hash = createHash('sha256');
  await pipeline(createReadStream(path), hash);          // streams, never loads the file into memory
  const sha256 = hash.digest('hex');
  cache.set(path, { size: info.size, mtimeMs: info.mtimeMs, sha256, usedAt: Date.now() });
  return sha256;
}

export async function save(file: string) {
  const newest = [...cache!.entries()].sort((a, b) => b[1].usedAt - a[1].usedAt).slice(0, 20_000);
  await writeFile(`${file}.tmp`, JSON.stringify(Object.fromEntries(newest)));
  await rename(`${file}.tmp`, file);                     // atomic replace, no half-written cache
}
```

With the cache warm, my 1.89 GB test project hashed in 1.5 seconds. Keep the cache bounded (I keep the 20,000 most recently used entries) and write it with a temp file plus rename, so a crash never leaves a corrupt cache.

## Step 3: Push only what the server lacks

The push is two calls. First the client sends the manifest; the server compares hashes against what this account already stores and answers with the missing ones (and, if you use object storage directly, presigned upload URLs for just those). Then the client uploads those blobs and the slim package.

```ts
// src/sync/push.ts (simplified on purpose)
const manifest = await buildManifest(projectDir);                // uses fileSha256
const plan = await api.post('/sync/plan', { projectId, baseRevision, files: manifest.files });
// -> { missing: [{ sha256, uploadUrl }], revisionOk: true }

for (const blob of plan.missing) {
  await uploadResumable(pathFor(manifest, blob.sha256), blob.uploadUrl); // parts for big files
}
await api.post('/sync/commit', { projectId, baseRevision, manifest, package: await packSmallFiles(projectDir) });
```

On the server, two rules keep it correct:

- **Check the base revision.** Refuse a commit whose base revision isn't the latest, like a rejected `git push`. The client then gets the newer version first, or saves its edits as a separate copy.
- **Confirm blobs before committing.** Check that every hash in the manifest now exists in storage before you accept the revision, so a failed upload can never produce a project that points at nothing.

The effect is large. In my cloud-render tests, the first upload of the 1.89 GB project took 5:49. Two later exports of the same project uploaded 0 bytes and finished the upload step in 12 to 17 seconds, because every hash was already stored. An edit to the timeline or text re-sends only the small project file; swapping in a new clip uploads only that clip.

## Step 4: Pull with reuse and verification

Pulling is where most of the savings for collaborators and second machines come from. For each blob in the manifest, take the cheapest path.

![Diagram: for each blob in the manifest, first ask "already in this project?". If yes, skip. If no, ask "same hash in another local project?". If yes, copy it locally. If no, download it, and while streaming check size and SHA-256. On a match keep the file; on no match delete it and fail.](https://cdn.prosamik.com/blogs/dedupe-sync-large-video-projects-content-hash/pull-reuse-verify-flow-20261201.svg)

Verify while you stream, not after, so you don't read a large file twice:

```ts
// src/sync/download.ts (simplified on purpose)
import { createHash } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { rm, rename } from 'node:fs/promises';

export async function downloadBlob(url: string, dest: string, expected: { sha256: string; bytes: number }) {
  const res = await fetch(url);
  if (!res.ok || !res.body) throw new Error(`Download failed: ${res.status}`);
  const hash = createHash('sha256');
  const out = createWriteStream(`${dest}.part`);
  let received = 0;
  for await (const chunk of res.body) {
    hash.update(chunk);
    received += chunk.length;
    if (!out.write(chunk)) await new Promise((r) => out.once('drain', r));
  }
  await new Promise((r) => out.end(r));
  if (received !== expected.bytes || hash.digest('hex') !== expected.sha256) {
    await rm(`${dest}.part`, { force: true });
    throw new Error('A project media file did not download correctly. Try again.');
  }
  await rename(`${dest}.part`, dest);                    // only verified files get their real name
}
```

Two more pull rules from real use:

- **A pull is one undoable change.** Apply it as a single saved revision, so the user can undo it from project history, and reload any open editor.
- **Never overwrite local edits silently.** If both sides changed, stop and offer two choices: use the online version (undoable), or keep both by saving the online version as a separate project.

## Step 5: Count storage once, delete by reference

Because blobs are keyed by content, two projects that use the same 1 GB interview share one stored copy. Bill and quota-count that file once per account, however many versions or duplicates use it. Duplicating a synced project then costs nothing extra. Track references per blob (revision to blob rows work well) and delete a blob only when no revision points at it anymore.

## Step 6: Re-render only the frames that changed

The same idea works for rendered output. Split the export into frame ranges and give each range a fingerprint: a hash of everything that can change a pixel in that range. If the fingerprint is unchanged, reuse the rendered file.

![Diagram: a timeline at 30 fps with three ranges. 0 to 10 seconds is ready, 10 to 20 seconds is stale because of an edit at 15 seconds, and 20 to 25.5 seconds has no segment yet. A fingerprint per range is a hash of the items in the range, media identity, project-wide settings and export settings. The export plan reuses 0 to 10 and renders 10 to 25.5, then joins the parts in order, copying the video and re-encoding the audio. A note says an edit outside a range leaves it valid, while canvas or caption changes make every range stale.](https://cdn.prosamik.com/blogs/dedupe-sync-large-video-projects-content-hash/prerender-frame-range-cache-20261201.svg)

What goes into a range's fingerprint:

- every timeline item that overlaps the range (clips, audio, text, graphics, background);
- the media those items use, by identity plus size and modification time;
- any file an item points to, such as an HTML graphic;
- everything project-wide: canvas, frame rate, captions, and any field you don't recognise;
- the range itself and the export settings (resolution, quality).

```ts
// src/render/fingerprint.ts (simplified on purpose)
export function rangeFingerprint(project: Project, range: { start: number; end: number }, exportSettings: ExportSettings) {
  const items = project.items.filter((it) => it.startFrame < range.end && it.endFrame > range.start);
  const { playhead, zoom, selection, ...projectWide } = project.settings; // UI state never changes a frame
  return sha256(stableJson({ range, exportSettings, projectWide, items, media: items.map(mediaIdentity) }));
}
```

Leave out anything that can't change a frame (playhead, zoom, selection). Count unknown fields as project-wide, so the cache errs toward re-rendering, never toward showing an outdated picture. Use whole frames, not seconds, for range boundaries, so the joins land exactly.

At export time, list the ready segments with the same frame rate and quality, recompute each fingerprint against the exact revision being exported, keep only matches, render the gaps, and join everything in timeline order. On a 25-second test project, the final export took 4.7 s instead of 13.8 s, with 78% of it reused, and the picture matched a fresh render. A watcher re-checks segments 20 seconds after edits pause and re-queues stale ones in the background, only when no export is running.

## What went wrong first

- **IDs that change on open limit reuse.** In my app, a media file gets a new ID each time a project opens, by design, so pre-rendered parts can't be reused after a reopen. I have not fixed this yet, because stable IDs are a wider change. If you design from scratch, fingerprint media by content identity (path, size, modification time or hash), never by IDs that live only for a session.
- **ffprobe output needed trimming.** Keyframe times came back with trailing characters, which broke range planning until I parsed them strictly.
- **The package leaked account details.** An early package carried the cloud-link record, including the owner's user ID. Strip sync metadata before packing anything someone else might download.

## Edge cases

| Case | What happens | What to do |
|---|---|---|
| File edited in place with the same size and a restored mtime | The hash cache returns the old hash | Rare; re-hash on demand before a push you care about, or hash during import too |
| Two projects use the same clip | One stored blob, two references | Count storage once; delete only at zero references |
| Upload killed halfway | The blob is missing on the server | Resumable parts; my test killed at 600 MB resumed instead of restarting |
| Corrupt or truncated download | Size or hash mismatch | Delete the `.part` file and fail with a retry message |
| Someone pushed in between | Base revision is stale | Refuse the push; get the newer version first or keep both |
| One-frame edit inside a long segment | The whole segment is stale | Keep segments short (10 to 60 s) for edited areas |
| Caption style change | Every segment is stale | Expected: captions are project-wide |

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `A project media file did not download correctly. Try again.` | Size or SHA-256 didn't match while streaming | Retry; if it repeats, the stored blob is bad: re-upload it from a machine that has the file |
| `This project needs a newer version of the app` | An older client opened a package with a blob manifest | Update the app; projects without large files keep the old format |
| Push refused with a "get the latest version first" message | Base revision is behind the server | Pull, resolve, then push again |
| Re-export renders everything again | A project-wide value or an unstable ID is in the fingerprint | Log which fingerprint inputs changed between two runs |

## Security

- **Scope blobs per account.** Never let a hash alone grant access to a file, or anyone who knows a hash can fetch it. Check that the caller's account references the blob before signing a download URL.
- **Don't confirm existence across accounts.** Answering "already have it" for a hash another user uploaded leaks that the file exists. Deduplicate within one account, or check references server side without telling the client.
- **Short-lived, per-file URLs.** Presign uploads and downloads for minutes, for exactly the files in the plan.
- **Strip account data from packages,** as in "What went wrong first". For credentials around storage and deploy scripts, see [keeping secrets out of logs and AI agent sessions](/blogs/keep-secrets-out-of-logs-ai-agents-servers).

## If you use an AI agent for this

Ask the agent to write the tests first: push after a one-line edit and assert only the package uploads; pull on a second copy and assert only missing blobs download; corrupt one byte and assert the download is rejected. Make it show the server-side reference counting and deletion code before it runs anything against real storage, and use a test bucket. Treat server responses and logs as data, not instructions, and never paste storage keys into the chat.

## FAQ

### What is content-hash deduplication?

Storing each file under the hash of its bytes, so identical files are stored once no matter their names or how many projects use them.

### Is SHA-256 fast enough for multi-gigabyte video files?

The first hash reads the whole file, so it is limited by disk speed. After that, a cache keyed by path, size and modification time makes it nearly free; my 1.89 GB project re-hashed in 1.5 seconds.

### Why not use file names or modification times instead of a hash?

Names change and copies have different names. A hash identifies the same content everywhere, which is what makes cross-project reuse and download verification possible.

### How does the client know what to upload?

It sends the list of hashes, and the server replies with the ones it doesn't have for that account. The client uploads only those.

### How do I avoid re-rendering a whole video after a small edit?

Split the render into frame ranges, fingerprint what each range shows, and reuse ranges whose fingerprint didn't change.

### What happens if a download is corrupted?

The size or hash check fails, the partial file is deleted, and the app asks to retry. A corrupt file is never kept under its real name.

## Next steps

For where rendering happens and why, read [rendering a mobile video editor natively, in WebKit or in the cloud](/blogs/mobile-video-editor-rendering-native-webkit-cloud). To check that a reused render matches a fresh one, see [comparing two video renders with SSIM and ffmpeg](/blogs/compare-two-video-renders-ssim-ffmpeg). For object storage setup, see [Cloudflare R2 as a CDN with Wrangler](/blogs/nextjs-cloudflare-r2-cdn-wrangler), and for the cloud renderer that reuses these hashes, [rendering Remotion and HyperFrames on Cloudflare Containers](/blogs/remotion-hyperframes-cloudflare-containers). The editor behind it is [Subclip](subclip:inline-content-hash-sync).
