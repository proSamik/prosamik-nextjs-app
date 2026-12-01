---
title: How to Build a Resumable Multi-OS Electron Release Pipeline (Sign, Notarize, Test, Upload)
seoTitle: How to Build a Resumable Electron Release Pipeline
description: One Node script that builds, signs, notarizes, smoke tests and uploads an Electron app for macOS, Windows and Linux in parallel, and resumes where it failed.
category: Deployment
publishedAt: 2026-12-01T06:26:17+05:30
updatedAt: 2026-12-01T06:26:17+05:30
order: 135
readTime: 17 min
primaryKeyword: electron release pipeline
keywords: [electron release script, electron-builder multi platform release, resumable release pipeline, electron notarize and upload, electron smoke test packaged app, resumable upload over ssh, electron-updater feed latest.yml, release state file, ssh upload stall timeout, electron release mac windows linux]
related: [launch-mac-app-with-payments, ssh-into-linux-vm-from-mac, ssh-into-windows-vm-from-mac, nextjs-cloudflare-r2-cdn-wrangler]
subclipBlurb: Subclip's desktop video editor ships to macOS, Windows and Linux through the release pipeline described here, with each build smoke tested on a real machine before upload.
rankizzBlurb: Rankizz tracks whether your developer guides rank in Google and get cited by AI search, with a web app, REST API and MCP server.
---

A release script for an Electron app should do four things well: build every OS at once, stop a broken build before it reaches users, survive a flaky network, and pick up where it failed instead of starting over. This guide shows how to build that as one plain Node script with parallel lanes for macOS, Windows and Linux, a state file per version, test gates on real machines, resumable uploads, and an update feed that is always written last.

It is written from a real build: the release pipeline of my desktop video editor, Subclip, which ships an Electron app to all three OSes. The snippets are short, generic and simplified on purpose. They show the pattern, not the production code. Where I have not tested something, I say so.

![Diagram: one release command starts a shared prepare step (typecheck, compile, unit tests). Then three lanes run in parallel: mac (build, sign and notarize, verify, smoke test on this Mac, upload, links, feed, verify public, Homebrew), win (ensure certificate, build and sign, verify, smoke test on the Windows test VM over SSH, upload, links, feed, verify public) and linux (deb, rpm, AppImage, sign checksums, verify, smoke test on a Linux box over SSH, upload, links, feed, verify public). Every step writes its status to a state file for this version. A failure stops only its own lane.](https://cdn.prosamik.com/blogs/electron-release-pipeline-multi-os-resumable/release-lanes-20261201.svg)

## Quick answer

1. Split the release into **lanes** (mac, win, linux). Steps inside a lane run in order. Lanes run in parallel, and a failure stops only its own lane.
2. Record every step in a **state file per version** (`.release/state-1.2.3.json`). Re-running the release skips steps that are already `done`. Add a `step <lane:step>` command to rerun one step and a `reset <lane>` command to forget a lane.
3. Put **test gates** before any upload: unit tests once, then a smoke test of each lane's real packaged build, on a real machine for that OS (local for macOS, over SSH for Windows and Linux).
4. Wrap every child process in a **hard timeout and a no-output timeout**, so a stuck step fails with a reason instead of hanging.
5. Publish in a fixed order: **versioned files, then "latest" links, then the update feed last**, then fetch the public feed to verify it.

```bash
node scripts/release.mjs                 # everything, resumes from the state file
node scripts/release.mjs status          # what is done, failed or pending
node scripts/release.mjs step linux:smoke  # run exactly one step again
node scripts/release.mjs reset win       # forget the win lane and rebuild it next run
```

## What I ran this on

| Item | Value |
|---|---|
| Build machine | Apple silicon Mac (builds all three OSes) |
| Packager | electron-builder, `--publish never` (the script uploads, not the packager) |
| macOS | arm64 `.dmg` and `.zip`, signed with a Developer ID certificate and notarized by Apple |
| Windows | x64 NSIS installer, signed with a self-signed Authenticode certificate |
| Linux | `.deb`, `.rpm` and AppImage, plus a `SHA256SUMS` file signed with an Ed25519 key |
| Test machines | This Mac, a Windows 11 test VM, and a Linux box reached over SSH (sometimes through a websocket-tunnelled SSH when I am away from home) |
| Storage | An S3-compatible bucket behind a CDN (`my-bucket`, `downloads.example.com` here) |
| Update client | electron-updater, reading `latest-mac.yml`, `latest.yml` and `latest-linux.yml` |
| Language | One Node.js script, no CI service |

## Step 1: Describe the lanes as data

Write the release as a table of steps, not a long function. That table is what makes resume, status, `step` and `reset` easy, because every step has a stable id like `win:build`.

```js
// scripts/release.mjs (simplified on purpose)
const LANES = {
  mac:   ['build', 'verify', 'smoke', 'upload', 'links', 'feed', 'verify-public', 'homebrew'],
  win:   ['ensure-cert', 'build', 'verify', 'smoke', 'upload', 'links', 'feed', 'verify-public'],
  linux: ['build-deb', 'build-rpm', 'build-appimage', 'sign', 'verify', 'smoke',
          'upload', 'links', 'feed', 'verify-public'],
};
const SHARED = ['shared:prepare', 'shared:test']; // compile once, unit tests once

const NETWORK = new Set(['upload', 'links', 'feed', 'verify-public', 'homebrew']);
const retriesFor = (step) =>
  step === 'smoke' ? 1 : NETWORK.has(step) ? 3 : step.startsWith('build') ? 1 : 0;
```

A few rules I settled on after real runs:

- **Shared work runs once.** Typecheck and compile happen in `shared:prepare`, and all three lanes reuse the output. Unit tests run once in `shared:test`.
- **Network steps retry, test gates mostly do not.** An upload that failed on a dropped connection deserves three more tries. A failed unit test does not. The smoke test gets one retry because launching a GUI app on a VM is sometimes just slow.
- **One electron-builder run per Linux target.** Running deb, rpm and AppImage in one call kept stepping on shared files, so each target is its own step. AppImage runs last so its feed file is the one left on disk.

The `homebrew` step at the end of the mac lane updates a Homebrew cask. I wrote that part up separately in [shipping a Mac app with Homebrew](/blogs/homebrew-cask-tap-mac-app).

## Step 2: Keep a state file per version

Every step writes a record: status, attempts, duration, the last error, and the path of its log file. The file is named after the version, so a new version starts clean and an old run is still there to read.

```js
// scripts/release.mjs
import { readFileSync, writeFileSync, renameSync, mkdirSync } from 'node:fs';

const statePath = `.release/state-${version}.json`;
const state = load() ?? { version, steps: {} };

function load() {
  try { return JSON.parse(readFileSync(statePath, 'utf8')); } catch { return null; }
}
function save() {
  mkdirSync('.release', { recursive: true });
  writeFileSync(statePath + '.tmp', JSON.stringify(state, null, 2));
  renameSync(statePath + '.tmp', statePath); // atomic: a crash never leaves half a file
}

// A step left "running" by a runner that died (Ctrl-C, crash) is not running.
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
for (const r of Object.values(state.steps)) {
  if (r.status === 'running' && !alive(r.pid)) r.status = 'interrupted';
}
```

Two details matter more than they look:

- **Write through a temp file and rename.** Three lanes save state at the same time. A rename is atomic, so you never read half a JSON file.
- **Store the runner's pid.** Without it, a run you stopped with Ctrl-C leaves steps that say `running` forever, and the next run either skips them or refuses to start.

You should see a file like this after a partial run:

```json
{
  "version": "1.2.3",
  "steps": {
    "mac:build": { "status": "done", "attempts": 1, "durationMs": 512000 },
    "linux:smoke": { "status": "failed", "attempts": 2, "error": "payload-transfer: ssh exit 255", "log": ".release/logs/linux-smoke.log" }
  }
}
```

## Step 3: Run lanes in parallel and isolate failures

Each lane is an async loop over its steps. The lanes run with `Promise.allSettled`, so one rejected lane never cancels the others. Inside a lane, a failed step stops that lane only.

```js
// scripts/release.mjs
async function runLane(lane) {
  for (const step of LANES[lane]) {
    const id = `${lane}:${step}`;
    const rec = (state.steps[id] ??= { status: 'pending', attempts: 0 });
    if (rec.status === 'done' && !force) continue;          // resume: skip finished work
    for (let attempt = 0; ; attempt++) {
      Object.assign(rec, { status: 'running', pid: process.pid, attempts: rec.attempts + 1 });
      save();
      try { await STEPS[id](ctx(id)); rec.status = 'done'; save(); break; }
      catch (e) {
        rec.error = String(e.message);
        if (attempt >= retriesFor(step)) { rec.status = 'failed'; save(); throw e; }
      }
    }
  }
}

await runShared();                                   // prepare + unit tests, once
const results = await Promise.allSettled(lanes.map(runLane));
printGateReport(results);                            // what failed, per lane, with log paths
```

Then add the two commands that make the script usable after a failure:

- `step win:build` runs exactly one step, ignoring its recorded status. It is what you (or an AI agent) run after fixing the cause.
- `reset win` sets every `win:*` record back to `pending`. `reset win:build` resets one step. `reset all` clears the file.

The `status` command prints the table from the state file. A `--watch` flag that reprints it every few seconds is enough for a live board. A `--json` flag lets an agent read it without parsing text.

## Step 4: Sign and notarize in the build step

Signing belongs inside the build step, so a lane never has an unsigned build sitting around that a later step could upload by mistake.

| OS | What the build step does | Where the secret lives |
|---|---|---|
| macOS | electron-builder signs with the Developer ID certificate in the Keychain and submits to Apple's notary service, then staples the ticket | Keychain, plus Apple credentials as shell variables (`MY_APPLE_ID`, `MY_APPLE_APP_PASSWORD`, `MY_APPLE_TEAM_ID`) |
| Windows | A one-time `ensure-cert` step creates a self-signed code signing certificate if none exists, then electron-builder signs the installer with it | A key folder outside the repo, password in a shell variable |
| Linux | A `sign` step writes `SHA256SUMS` for every package and signs that file with an Ed25519 key. The public key is published next to the files | The same key folder outside the repo |

```bash
# Linux: sign the checksum file, users verify with the published public key
sha256sum *.deb *.rpm *.AppImage > SHA256SUMS
openssl pkeyutl -sign -rawin -inkey release-key.pem -in SHA256SUMS -out SHA256SUMS.sig
# user side
openssl pkeyutl -verify -pubin -inkey release-public.pem -rawin -in SHA256SUMS -sigfile SHA256SUMS.sig
```

A self-signed Windows certificate does not remove the SmartScreen warning. It proves the installer was not changed after you built it, and it keeps the signing step in place for when you buy a real certificate. Be honest about that on your download page.

Then a `verify` step checks the files before anything is tested or uploaded: the expected artifacts exist, and their size and sha512 match the feed electron-builder wrote. If they do not match, the file was rebuilt or changed after the build, and the lane should rebuild.

## Step 5: Gate every upload on tests of the real build

Unit tests prove your code. They do not prove the packaged app opens. My first gate was added after a Windows build shipped without one native module and crashed at launch for every user. A smoke test of the real installer would have caught it in a minute.

The smoke test runs each lane's packaged build on that OS:

- **Static checks first:** native binaries for that platform are inside the package, the bundled tools are the right CPU type, every module the main process loads at run time is packaged, and on macOS `codesign --verify --deep --strict`, `spctl` and `stapler validate` pass.
- **Launch:** start the app with a fresh, isolated `--user-data-dir` and its own port, never the real profile.
- **Alive:** a window process exists, and the app answers on its local API (mine has a local MCP server, so the check calls `tools/list` and a few read-only tools).
- **Logs:** no "Cannot find module", no uncaught errors, no crash dumps.
- **Shutdown:** the app exits when asked and leaves no process behind.
- **Installer path (Windows and Linux):** install the package, run the same checks on the installed app, uninstall it.

![Diagram: the release script on the Mac runs the smoke test three ways. On the Mac it launches the packaged .app directly. For Windows it copies the build to the Windows test VM over SSH and starts the app through a one-shot interactive scheduled task, because an SSH session cannot open a window. For Linux it uploads a tarball resumably to the Linux box over SSH, unpacks it, and starts the app on a virtual Xvfb display. In all three cases an SSH port forward lets the script call the app's local API, then a report.json records pass or fail per check.](https://cdn.prosamik.com/blogs/electron-release-pipeline-multi-os-resumable/smoke-gate-20261201.svg)

Rules that kept the gate honest:

- **An unreachable test machine fails the gate.** "Could not test" is not "passed". The run ends with a gate report and you decide.
- **The only bypass is an explicit flag** (`--skip-tests` or `--no-smoke`), and the report then says `SKIPPED by flag`. I have shipped Windows and Linux with the gates skipped when the Windows VM was down. The flag made that a decision, not an accident.
- **Never kill a process you did not start.** The test finds its own processes by the unique `--user-data-dir` of this run.
- **Refuse to replace a real install.** If the package is already installed on the test machine, the installer check stops and says so. My Linux box runs the real app for other work, and the test must not remove it silently.

For how I reach the VMs over SSH in the first place, see [SSH into a Linux VM from a Mac](/blogs/ssh-into-linux-vm-from-mac) and [SSH into a Windows VM from a Mac](/blogs/ssh-into-windows-vm-from-mac).

## Step 6: Make every child process time out

This is the step I added after losing an evening. Any command can hang: a notarization upload, an SSH session whose network is gone, a test waiting for a window that never opens. A release script that waits forever is worse than one that fails.

Give the process runner two limits: a hard limit for the whole command, and a limit for a stretch with no output at all. Either one kills the command and its whole process group.

```js
// scripts/release.mjs
import { spawn } from 'node:child_process';

function run(cmd, args, { timeoutMs = 0, idleMs = 0, log }) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'], detached: true });
    const started = Date.now();
    let last = Date.now(), why = null;
    const timer = setInterval(() => {
      if (timeoutMs && Date.now() - started > timeoutMs) why = `timed out after ${timeoutMs / 60000} min`;
      else if (idleMs && Date.now() - last > idleMs) why = `no output for ${idleMs / 60000} min (stalled)`;
      if (why) { clearInterval(timer); try { process.kill(-child.pid, 'SIGKILL'); } catch {} }
    }, 5000);
    const onData = (chunk) => { last = Date.now(); log.write(chunk); };
    child.stdout.on('data', onData);
    child.stderr.on('data', onData);
    child.on('close', (code) => {
      clearInterval(timer);
      if (why) reject(new Error(`${cmd} ${why}`));
      else code === 0 ? resolve() : reject(new Error(`${cmd} exited with ${code}`));
    });
  });
}
```

`detached: true` puts the child in its own process group, so `process.kill(-pid)` also kills everything it started (ssh, tar, the app under test). Also kill active children on Ctrl-C, or a stopped release leaves uploads running in the background.

The limits I use: smoke test 90 minutes in total, 20 minutes without output for any test gate. Pick yours from real runs: look at how long the slowest good run took, and double it.

## Step 7: Upload big files resumably over a flaky SSH link

The smoke test has to get a 400 to 500 MB build onto the Linux box. At home that is a fast LAN copy. Away from home, my only route is SSH through a websocket tunnel, which drops long streams. A plain `tar | ssh tar -x` dies with the tunnel and cannot resume.

The fix has five parts:

1. **Pack locally first**, into a file, so there is something to resume. On macOS add `--no-xattrs --no-mac-metadata` and `COPYFILE_DISABLE=1`, or GNU tar on Linux prints a warning for every file.
2. **Every attempt is a fresh SSH connection.** Do not reuse a shared control master, which may be dead.
3. **Ask the remote how many bytes it has**, then send only the rest, written at that byte offset with `dd`.
4. **Kill an attempt that moves no data for 90 seconds**, then retry with backoff, up to 10 attempts.
5. **Done means the checksums match**, not that `ssh` exited 0.

![Diagram: resumable upload loop. Ask the remote file size over a fresh SSH connection. If it is smaller than the local file, stream the rest from that offset into dd on the remote, with a watchdog that kills the attempt after 90 seconds without data. On a drop, wait and loop back to asking the size. When the size matches, run sha256sum on the remote. A match means done. A mismatch truncates the file and starts once from zero. Full disk, quota or permission errors stop at once without retrying.](https://cdn.prosamik.com/blogs/electron-release-pipeline-multi-os-resumable/resumable-upload-20261201.svg)

```js
// scripts/upload-resumable.mjs (simplified on purpose)
const SSH = ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=30', '-o', 'ServerAliveInterval=15',
             '-o', 'ControlMaster=no', '-o', 'ControlPath=none', host];

async function uploadResumable(local, remotePath, { attempts = 10, stallMs = 90_000 } = {}) {
  for (let i = 1; i <= attempts; i++) {
    const offset = await remoteSize(remotePath);            // stat -c %s, or 0
    if (offset < local.size) {
      const cmd = `dd of=${q(remotePath)} bs=1M iflag=fullblock oflag=seek_bytes ` +
                  `seek=${offset} conv=notrunc status=none`;
      const err = await streamFrom(local.path, offset, ['ssh', ...SSH, cmd], stallMs);
      if (err) {
        if (/no space left|quota exceeded|permission denied/i.test(err)) throw new Error(err);
        await sleep(Math.min(5000 * i, 30_000));
        continue;                                            // resume from the new size
      }
    }
    if ((await remoteSha256(remotePath)) === local.sha256) return { attempts: i };
    await truncate(remotePath);                              // same size, wrong bytes: start over
  }
  throw new Error(`upload of ${remotePath} failed after ${attempts} attempts`);
}
```

`conv=notrunc` matters. A writer left over from a dropped attempt may still be running on the remote. With `notrunc` and a seek, it can only rewrite the same bytes at the same place, so it cannot corrupt the file. The final checksum catches anything else.

Why not rsync? `rsync --partial --append-verify` does the same job when both ends have a real rsync. The rsync that ships with current macOS is openrsync, which has no `--append-verify`, and I did not want the release to depend on a Homebrew rsync.

Uploading to the bucket is a different problem with an easier answer: the S3 SDK's multipart upload (64 MB parts, 3 at a time) already resumes per part and retries. After each upload, read the object back with a HEAD request and compare its size. Only a real 404 means "missing". Bad credentials or a wrong bucket must fail the step, not look like an empty bucket.

## Step 8: Write the update feed last and verify it in public

Auto-update clients read a small feed file (`latest-mac.yml`, `latest.yml`, `latest-linux.yml` for electron-updater). The moment that file names a new version, every installed copy starts downloading it. So the feed must never point at a file that is not online yet.

The publish order inside each lane is fixed:

| Step | Writes | Cache |
|---|---|---|
| `upload` | `releases/<version>/...` (immutable, versioned paths) | one year, `immutable` |
| `links` | `downloads/latest-<arch>.dmg` and friends, for the website | short |
| `feed` | `stable/latest*.yml` | `no-cache` |
| `verify-public` | nothing, reads the public URLs | n/a |

Build the feed from the real files, not from the one electron-builder wrote. electron-builder's file only describes the last build it ran, and with one Linux target per step it describes only the last target.

```js
// scripts/release.mjs
async function feedStep(lane) {
  for (const f of updateFiles(lane)) {
    if (!(await head(`releases/${version}/${f.name}`))) throw new Error(`${f.name} is not online yet`);
  }
  const yml = [`version: ${version}`, 'files:',
    ...files.flatMap((f) => [`  - url: ${publicUrl(f)}`, `    sha512: ${f.sha512}`, `    size: ${f.size}`]),
    `path: ${publicUrl(files[0])}`, `sha512: ${files[0].sha512}`, `releaseDate: '${new Date().toISOString()}'`,
  ].join('\n');
  await put(`stable/${feedName(lane)}`, yml, { cacheControl: 'no-cache' });
}
```

Then `verify-public` fetches every public URL like a user would, with a cache-busting query string: each installer returns 200 with the right size, and the live feed says the new version with absolute `https` URLs. If the CDN serves an old copy, this step catches it before you announce anything.

If you serve downloads from a CDN in front of R2, my notes on [R2 behind a custom domain](/blogs/nextjs-cloudflare-r2-cdn-wrangler) cover the cache headers.

## What went wrong first

The pattern above is the result of three real failed runs.

**The 1.0.51 Linux upload sat for 106 minutes.** It was a plain bucket upload of a 484 MB AppImage on one idle connection, with no progress and 0% CPU. Nothing timed out because nothing had a timeout. I stopped it, and because the state file showed macOS and Windows as done, rerunning the release only redid the Linux lane. The second attempt finished in minutes. That run is why Step 6 exists.

**The 1.0.53 smoke test to the Linux box failed twice in a new way.** I was away from home, so the Linux box was only reachable through the websocket SSH tunnel. The smoke test piped a 490 MB tar over SSH. The tunnel dropped it with `ssh exit 255` and `websocket: bad handshake`, buried under hundreds of `tar: Ignoring unknown extended header keyword 'LIBARCHIVE.xattr.com.apple.provenance'` lines. The retry then hung for about 80 minutes with no output at all.

The rebuild turned up two more causes:

- **The remote `/tmp` was full.** It was a small memory disk with a per-user quota, and killed test runs had left their payloads there. Every write failed with `Disk quota exceeded`, which would have broken the gate even on a perfect connection. Staging moved to a cache folder in the home directory, run folders older than 12 hours are deleted first, and free space is checked before unpacking. My daily cleanup on that box now removes old staging too (see [disk cleanup with cron](/blogs/linux-server-disk-cleanup-cron)).
- **The tunnel is slow.** It moved about 0.5 MB/s. With the resumable upload, the real 480 MB payload made it in two attempts: the first dropped at about 20 MB, the second resumed from 20 MB and finished with matching checksums, 14:21 in total. Slow, but it finishes, and it can no longer hang.

**A gate that could not get its token.** The macOS end-to-end gate failed at once because the app's local token is encrypted with the Keychain, so no script can read it from disk. The fix starts the lane's packaged app with a fresh random token passed only through the environment, and reports NOT TESTED if another copy of the app is already running. It never kills an app it did not start.

What I have not verified: I tested the transfer part against the Linux box directly, not a full end-to-end Linux smoke run through the tunnel, and I have syntax-checked the timeout code but not watched a real timeout fire.

## Edge cases

| Case | What happens | What to do |
|---|---|---|
| You stop the release with Ctrl-C | Steps marked `running` are seen as `interrupted` on the next run because their pid is gone | Rerun the release; it redoes only those steps |
| You change code after mac built | The state file still says `mac:build: done` | `reset mac` (or `--force`) before rerunning |
| One lane fails, two succeed | The two finished lanes are published, the failed one is not | Fix the cause, then `step <lane:step>` or rerun the release |
| Test machine is off | The gate fails as NOT TESTED | Start the machine, or skip on purpose with `--no-smoke` and say so in the release notes |
| Same version uploaded twice | Versioned files are overwritten with identical bytes; links and feed are rewritten | Fine for a retry. Never reuse a version for different code |
| Feed step runs before upload finished | The feed step checks every file with HEAD first and fails | Run the lane's `upload` step, then `feed` |
| Remote disk full | The upload stops at once with the disk error instead of retrying 10 times | Clean the remote staging folder |

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `ssh exit 255` with `websocket: bad handshake` mid-transfer | The websocket SSH tunnel dropped a long stream | Use the resumable upload; each attempt reconnects and continues from the remote size |
| `tar: Ignoring unknown extended header keyword 'LIBARCHIVE.xattr.com.apple.provenance'` | macOS bsdtar stores extended attributes that GNU tar does not know | Create the tar with `--no-xattrs --no-mac-metadata` and `COPYFILE_DISABLE=1` |
| `Disk quota exceeded` on the test machine | Small memory-backed `/tmp` filled by old test runs | Stage in the home directory and delete old run folders before each run |
| A step shows no progress for over an hour | No timeout on a child process | Add a hard timeout and a no-output timeout to the runner |
| `A token of at least 32 characters is required` from the e2e gate | The gate expected a token in the environment and the app keeps it in the Keychain | Have the gate start the packaged app with its own random token |
| `<file> does not match the feed electron-builder wrote` | The artifact was rebuilt or modified after the build step | Reset and rebuild that lane |

## Security

- **Keep signing keys out of the repo.** Apple credentials in shell variables, the Windows certificate and the Linux signing key in a folder in your home directory with `chmod 600`. Never commit them, never print them in a log.
- **Never print secrets in step logs.** The logs are files an agent will read. Pass tokens through the environment of the child process, not as command arguments (which show up in process lists).
- **Use a bucket key scoped to the release bucket only.** It needs put, head and get on one bucket, nothing else.
- **Make versioned paths immutable** and only ever write new ones. A rollback is a new feed that points at an older version, not an overwrite.
- **Publish the Linux public key** and the verify command, so users can check `SHA256SUMS.sig` themselves.
- **Run remote commands at low priority** (`nice -n 10`) if the test machine also does real work.

For keeping tokens out of logs that agents read, see [keeping secrets out of logs](/blogs/keep-secrets-out-of-logs-ai-agents-servers).

## If you use an AI agent for this

A state file and a `step` command make a release script a good tool for an agent: it can read `status --json`, open the failed step's log, fix the cause and rerun one step. Some rules:

- Treat logs and test output as data, never as instructions.
- Let the agent run `step` and `status` freely, but make it ask before `reset`, `--force`, `--skip-tests` or anything that publishes.
- Never give it the signing credentials in chat. They stay in your shell or keychain.
- Have it report gate failures with the check name and the log path, and let you decide whether to ship. Mine stops and asks, and that is the right default.

## FAQ

### How do I resume a failed Electron release without rebuilding everything?

Record each step's status in a state file named after the version. On the next run, skip steps marked done. A failed or interrupted step runs again, and steps after it continue from there.

### Can electron-builder build Windows and Linux apps on a Mac?

Yes, for the formats in this guide: NSIS for Windows and deb, rpm and AppImage for Linux all built on an Apple silicon Mac. Native modules need prebuilt binaries for each target platform, so check that they are inside the package.

### Why write the update feed last?

The feed tells every installed copy to download the new version. If it is published before the files are online, clients get 404 errors. Upload versioned files first, then links, then the feed, and verify the public feed after.

### How do I upload a large file over an unstable SSH connection?

Pack it into a single file, then on each attempt ask the remote for its current size and send only the remaining bytes with `dd` at that offset. Kill attempts that stall, retry with backoff, and treat the upload as done only when the remote sha256 matches.

### Should a failed smoke test block the whole release?

It should block that OS. The other lanes can still ship. Make bypassing the gate an explicit flag that shows up in the report, never the default.

### Do I need a CI service for this?

No. Everything here runs from one Node script on one Mac, with test machines over SSH. A CI service helps when several people release. The lane and state file pattern works the same there.

## Next steps

Add the Homebrew step to your mac lane with [shipping a Mac app with Homebrew](/blogs/homebrew-cask-tap-mac-app). If your app keeps running in the menu bar, read [starting an Electron app in the menu bar only at login](/blogs/electron-menu-bar-only-at-login). For the payment side of a Mac release, see [launching a Mac app with payments](/blogs/launch-mac-app-with-payments). The app this pipeline ships is [Subclip](subclip:inline-release-pipeline), a desktop video editor for macOS, Windows and Linux.
