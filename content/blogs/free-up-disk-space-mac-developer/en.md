---
title: Best Ways to Free Up Disk Space on a Mac Used for iOS and Electron Development
seoTitle: Best Ways to Free Up Disk Space on a Mac for iOS and Electron
description: Measure with du first, then clear Xcode, SwiftPM, Gradle, npm and Electron caches safely. Real numbers from a cleanup that took free space from 28 to 51 GB.
category: Developer tools
publishedAt: 2026-12-12T11:00:00+05:30
updatedAt: 2026-12-12T11:00:00+05:30
order: 173
readTime: 15 min
primaryKeyword: free up disk space mac developer
keywords: [free up disk space mac developer, delete xcode deriveddata, swiftpm cache size, clear gradle cache mac, npm cache clean mac, electron app service worker cache, shipit cache mac, coredevice folder mac, mac swap files system volumes vm, mac disk space keeps changing]
related: [macos-terminal-commands-for-developers, linux-server-disk-cleanup-cron, colima-docker-mac-build-nextjs-images, test-iphone-app-from-mac-debug-api-devicectl]
subclipBlurb: Subclip is an AI video editor with a macOS app; screen recordings and renders are big, so it's worth knowing where project caches live before you clean.
rankizzBlurb: Rankizz tracks whether your developer guides rank on Google and get cited by AI search, with a web app, REST API and MCP server.
---

The best way to free up disk space on a Mac used for development is to measure first with `du`, then delete only caches that tools rebuild on their own: Xcode's DerivedData, the SwiftPM, Gradle and npm caches, browser caches, an updater's leftover download, and the big Service Worker cache some Electron apps keep. On my 460 GB MacBook Air that took free space from about 28 GB to about 51 GB in one session, without touching a single document or project.

This guide lists what I deleted with real sizes, what I left alone and why (`~/Library/Developer/CoreDevice` was 8.7 GB and holds device data), the commands to measure before you delete, a table of what's safe, and a small script that does a dry run by default. It also explains why free space keeps moving even when you delete nothing: swap files on `/System/Volumes/VM`. I build iOS, Mac, Android and Electron apps on this Mac, including my own open-source [Mirror Howl](https://github.com/proSamik/mirror-howl) and [Panda Stream](https://github.com/proSamik/panda-stream), so every cache here came from real projects. The [Mirror Howl](/projects/mirror-howl) and [Panda Stream](/projects/panda-stream) project pages have screenshots, features and every download in one place.

![Diagram: what I deleted on a 460 GB MacBook Air, 28 GB free to 51 GB free. Electron video editor data 14 GB with 8.7 GB of Service Worker cache, old agent scratch folders of several GB, Xcode DerivedData 2.4 to 4.9 GB, an updater's ShipIt cache 2.0 GB, Gradle caches 1.2 to 1.4 GB, browser caches with Comet 1.2 GB and Google 0.9 GB, SwiftPM cache 1.1 GB and npm cache 1.0 GB. Left alone: CoreDevice 8.7 GB and your documents. Not a folder you delete: swap in /System/Volumes/VM, about 9 to 13 GB here, makes free space go up and down.](https://cdn.prosamik.com/blogs/free-up-disk-space-mac-developer/where-the-space-went-20261212.webp)

## Quick answer

1. **Measure:** `du -hd1 ~/Library | sort -rh | head` and `du -sh` on the folders below.
2. **Quit the apps** that own a cache (Xcode, Android Studio, the browser, the Electron app).
3. **Delete rebuildable caches:**

```bash
rm -rf ~/Library/Developer/Xcode/DerivedData
rm -rf ~/Library/Caches/org.swift.swiftpm
rm -rf ~/.gradle/caches
npm cache clean --force
```

4. **Check big app data before deleting it:** `du -sh ~/Library/Application\ Support/*/Service\ Worker`. Deleting an Electron app's data can sign you out and remove local models.
5. **Don't delete:** `~/Library/Developer/CoreDevice`, `/System/Volumes/VM`, anything in Documents.
6. **Measure again** with `df -h /System/Volumes/Data`, and remember free space moves with swap.

## The Mac

| Item | Value |
|---|---|
| Mac | MacBook Air (M2, 24 GB memory), 460 GB disk (494.4 GB APFS container) |
| macOS | 27.2.1 |
| Tools | Xcode 27.2, Node 26.13.0, npm 11.20.0, Android SDK and Gradle, pnpm |
| Projects | iOS, iPadOS and Mac apps (Swift), Android (Gradle), Electron and Next.js |
| Placeholders | `<user>` for the home folder name, `<uuid>` for IDs |

## Step 1: Measure before you delete

Start with the whole Data volume. On macOS your files live on `/System/Volumes/Data`, so that's the line to watch:

```bash
df -h / /System/Volumes/Data /System/Volumes/VM
```

```text
Filesystem        Size    Used   Avail Capacity iused ifree %iused  Mounted on
/dev/disk3s1s1   460Gi    13Gi    49Gi    21%    487k  509M    0%   /
/dev/disk3s5     460Gi   340Gi    49Gi    88%    2.8M  509M    1%   /System/Volumes/Data
/dev/disk3s6     460Gi    10Gi    49Gi    18%      10  509M    0%   /System/Volumes/VM
```

All volumes share one APFS container, so they all show the same `Avail`. Note the units: `df -h` uses GiB (`Gi`), while Finder and `diskutil` use GB. The same moment, `diskutil` said:

```bash
diskutil info / | grep "Container Free"
```

```text
   Container Free Space:      52.5 GB (52476792832 Bytes) (exactly 102493736 512-Byte-Units)
```

52.5 GB and 49 GiB are the same space. Mixing the two is the most common reason two tools "disagree".

Then find where the space is. `~/Library` is usually the biggest surprise:

```bash
du -hd1 ~/Library 2>/dev/null | sort -rh | head -8
```

```text
 35G	/Users/<user>/Library
 19G	/Users/<user>/Library/Application Support
8.7G	/Users/<user>/Library/Developer
3.0G	/Users/<user>/Library/pnpm
1.6G	/Users/<user>/Library/Caches
949M	/Users/<user>/Library/Arduino15
832M	/Users/<user>/Library/Python
571M	/Users/<user>/Library/Android
```

And the biggest apps inside Application Support:

```bash
du -sh ~/Library/Application\ Support/* 2>/dev/null | sort -rh | head -8
```

```text
2.8G	/Users/<user>/Library/Application Support/Comet
2.4G	/Users/<user>/Library/Application Support/Microsoft
2.1G	/Users/<user>/Library/Application Support/Claude
1.8G	/Users/<user>/Library/Application Support/Cursor
1.6G	/Users/<user>/Library/Application Support/Google
1.4G	/Users/<user>/Library/Application Support/com.imobie.FocuSee
895M	/Users/<user>/Library/Application Support/Figma
643M	/Users/<user>/Library/Application Support/JetBrains
```

These outputs are from after the cleanup, so they show what's left. Before it, an Electron video editor's folder topped this list at 14 GB.

## What I deleted, and how much it freed

| What | Path | Size | Comes back? |
|---|---|---|---|
| Electron video editor's app data | `~/Library/Application Support/<app>` | 14 GB (8.7 GB of it the Service Worker cache, plus local speech models) | Partly; see the warning below |
| Old agent scratch folders | temp folders AI coding agents left behind | several GB | Only if agents create new ones |
| Xcode DerivedData | `~/Library/Developer/Xcode/DerivedData` | 2.4 to 4.9 GB (it grew between two checks) | Yes, on the next build |
| An app updater's ShipIt cache | `~/Library/Caches/<bundle-id>.ShipIt` | 2.0 GB | Only during the next update |
| Gradle caches | `~/.gradle/caches` | 1.2 to 1.4 GB | Yes, on the next Android build |
| Comet browser cache | `~/Library/Caches/Comet` | 1.2 GB | Yes, as you browse |
| SwiftPM cache | `~/Library/Caches/org.swift.swiftpm` | 1.1 GB | Yes, on the next package resolve |
| npm cache | `~/.npm/_cacache` | 1.0 GB | Yes, on the next install |
| Google cache | `~/Library/Caches/Google` | 0.9 GB | Yes |

Free space went from about 28 GB to about 51 GB. The two numbers were read with the same `df` command, but swap (below) moves the result by several GB, so treat them as approximate.

### Caches come back, and fast

Later that morning I measured the same folders again:

```text
282M	~/Library/Developer/Xcode/DerivedData
1.1G	~/Library/Caches/org.swift.swiftpm
201M	~/.npm/_cacache
 19M	~/Library/Caches/Google
 34M	~/Library/Caches/Comet
159M	~/.gradle
```

The SwiftPM cache was back to 1.1 GB after one package resolve, and the npm cache went from 201 MB to 513 MB in the twenty minutes between two of my checks, because other builds were running. That's fine: a cache that refills is doing its job. Clean when you need the space, not on a schedule.

## Step 2: Developer caches that are safe to delete

### Xcode DerivedData

Build products, indexes and logs for every project you've opened. Xcode rebuilds it; the next build of each project is a clean build and takes longer.

```bash
du -sh ~/Library/Developer/Xcode/DerivedData
rm -rf ~/Library/Developer/Xcode/DerivedData
```

Quit Xcode first, or it keeps writing into the folder while you delete it.

### SwiftPM cache

Downloaded package repositories and artifacts shared by all projects.

```bash
du -sh ~/Library/Caches/org.swift.swiftpm
swift package purge-cache        # or: rm -rf ~/Library/Caches/org.swift.swiftpm
```

The next resolve downloads packages again, so do it on a good connection.

### Gradle caches

Downloaded dependencies, transformed artifacts and build caches for Android projects.

```bash
du -sh ~/.gradle/caches
rm -rf ~/.gradle/caches
```

Stop running daemons first (`./gradlew --stop` in a project). Keep `~/.gradle/wrapper` if you want to avoid downloading Gradle distributions again; it's separate from `caches`.

### npm, pnpm and Python caches

```bash
du -sh ~/.npm/_cacache ~/Library/pnpm ~/.cache/* 2>/dev/null
npm cache clean --force
pnpm store prune                 # removes packages no project references
```

On my Mac `~/Library/pnpm` was 3.0 GB, and `~/.cache` held 691 MB of Hugging Face models and 438 MB of uv packages. The Hugging Face folder holds downloaded models: deleting it means downloading them again, so check what uses them first.

### Browser caches

`~/Library/Caches/Comet` and `~/Library/Caches/Google` (Chrome) are network caches. Quit the browser, then delete the cache folder, or use the browser's own "clear cached images and files". Don't delete the browser's folder in Application Support: that's your profile, with sign-ins, history and extensions.

### An updater's ShipIt cache

Apps that update themselves with the Squirrel framework (many Electron apps) download the new version into `~/Library/Caches/<bundle-id>.ShipIt`. A failed or finished update can leave a 2 GB copy there. Mine is now down to a few KB per app:

```bash
du -sh ~/Library/Caches/*ShipIt*
```

```text
8.0K	/Users/<user>/Library/Caches/com.anthropic.claudefordesktop.ShipIt
4.0K	/Users/<user>/Library/Caches/com.figma.Desktop.ShipIt
```

If one is large, quit that app and delete the folder. The app downloads the update again if it still needs one.

### Simulator runtimes (if you test on real devices)

I test on real iPhones and iPads, but Xcode still had three simulator runtimes installed:

```bash
xcrun simctl runtime list
```

```text
== Disk Images ==
-- iOS --
iOS 27.2 (24B8117) - <uuid> (Ready)
iOS 27.2 (24B91016s) - <uuid> (Ready)
iOS 27.0 (24A434) - <uuid> (Ready)

Total Disk Images: 3 (23.0G)
```

That's 23 GB in runtimes, including two of the same iOS version. I haven't deleted them yet. If you don't use the Simulator, `xcrun simctl runtime delete <uuid>` removes one, and Xcode's Settings, Components can download it again.

## Step 3: Electron app data (check before you delete)

Electron apps are Chromium inside, so they keep Chromium's storage in `~/Library/Application Support/<app>`: a Service Worker cache, IndexedDB, Local Storage, cookies, and whatever the app adds. In my case an Electron video editor had 14 GB there, of which 8.7 GB was the `Service Worker` folder, plus local speech recognition models.

Find these folders across all apps:

```bash
du -sh ~/Library/Application\ Support/*/Service\ Worker \
       ~/Library/Application\ Support/*/Partitions/*/Service\ Worker 2>/dev/null | sort -rh | head
```

```text
403M	Slack/Service Worker
363M	dynamic-captions-app/Service Worker
106M	Postman/Partitions/<uuid>/Service Worker
816K	Cursor/Service Worker
280K	HyperFrames/Service Worker
 72K	Code/Service Worker
 12K	arduino-ide/Service Worker
```

Deleting only the `Service Worker` folder (with the app quit) is the gentle option: the app's web code re-caches what it needs. Deleting the whole app folder frees the most, and costs the most:

- **Sign-in:** cookies and tokens are gone, so you sign in again.
- **Local models:** speech or AI models the app downloaded are gone and download again (often hundreds of MB to several GB).
- **App-local storage:** settings, drafts, recent projects or offline data kept in IndexedDB or Local Storage. If the app doesn't sync these, they're lost.

So: quit the app, copy anything you might need, delete the `Service Worker` folder first, and only remove the whole folder if you're fine starting over. In my cleanup the whole folder for the video editor went, because signing in again and re-downloading its models was acceptable; its project files live elsewhere and weren't affected.

## Step 4: What I left alone

### ~/Library/Developer/CoreDevice

```bash
du -sh ~/Library/Developer/* 2>/dev/null | sort -rh
```

```text
8.1G	/Users/<user>/Library/Developer/CoreDevice
601M	/Users/<user>/Library/Developer/Xcode
 17M	/Users/<user>/Library/Developer/DeveloperDiskImages
 44K	/Users/<user>/Library/Developer/CoreSimulator
```

CoreDevice is the framework Xcode and `devicectl` use to talk to iPhones and iPads (8.7 GB during the cleanup, 8.1 GB now). The folder holds `DeviceFS`, data CoreDevice keeps for each paired device. It isn't a documented cache, deleting it could mean re-pairing and re-preparing devices, and my devices are in active use (Mirror Howl's fast touch runs over CoreDevice's tunnel), so I didn't touch it. If you've stopped using a device for good, remove it in Xcode's Devices window rather than deleting files by hand.

### Your documents and project folders

Cleanup scripts should never include `~/Documents`, `~/Desktop`, `~/Downloads` or your source folders. Big files there are decisions, not caches.

### /System/Volumes/VM

That's swap. It's covered next, and you never delete it by hand.

## Why free space keeps changing: swap

macOS writes memory it can't keep in RAM to swap files on the VM volume, and creates or removes them as needed. On this 24 GB Mac with Xcode, a few Electron apps and several agents running, swap was large:

```bash
sysctl vm.swapusage
ls -l /System/Volumes/VM | grep -c swapfile
```

```text
vm.swapusage: total = 10240.00M  used = 9247.25M  free = 992.75M  (encrypted)
8
```

Earlier in the day the same command showed about 12.7 GB of swap used. The swap files take space from the same APFS container as your files, so when swap grows by 3 GB your free space drops by 3 GB, and it comes back when swap shrinks. If you measure before and after a cleanup, close the heavy apps first and measure both times in the same state, or the swap swing can hide (or exaggerate) what you freed.

The fix for heavy swap is memory, not disk: quit apps you aren't using, especially large Electron apps and browsers with many tabs, and restart long-running builds and simulators.

### Checking the logs: the zsh `log` gotcha

macOS also clears purgeable space on its own when the disk gets low, and the unified log shows it. But in zsh, `log` is a builtin that reports logins, not Apple's `log` tool:

```bash
zsh -c 'whence -wa log; log show --last 1m'
```

```text
log: builtin
log: command
zsh:log:1: too many arguments
```

Call it by its path:

```bash
/usr/bin/log show --last 6h --style compact \
  --predicate 'eventMessage CONTAINS[c] "low disk" OR eventMessage CONTAINS[c] "disk space"' | head -5
```

```text
Timestamp               Ty Process[PID:TID]
2026-12-12 04:24:14.145 Df deleted[49273:1e12732] [com.apple.cache_delete:daemon] Clearing delayed critical low disk activity for volume <private>
2026-12-12 04:24:14.147 Df deleted[49273:1e12732] [com.apple.cache_delete:daemon] Clearing delayed comfort low disk activity for volume <private>
```

`deleted` is the daemon that frees purgeable space, and those lines are it clearing its "low disk" state once free space had recovered. `log show` over hours is slow; narrow `--last` and the predicate.

## What's safe to delete

| Path | Safe? | What you lose | How to clear |
|---|---|---|---|
| `~/Library/Developer/Xcode/DerivedData` | Yes | Next build is a clean build | Quit Xcode, `rm -rf` |
| `~/Library/Caches/org.swift.swiftpm` | Yes | Packages download again | `swift package purge-cache` |
| `~/.gradle/caches` | Yes | Dependencies download again | `./gradlew --stop`, `rm -rf` |
| `~/.npm/_cacache` | Yes | Packages download again | `npm cache clean --force` |
| `~/Library/pnpm` (store) | Prune it | Unreferenced packages | `pnpm store prune` |
| `~/Library/Caches/<browser>` | Yes | Pages load slower once | Quit browser, `rm -rf` |
| `~/Library/Caches/<bundle-id>.ShipIt` | Yes | A pending update downloads again | Quit the app, `rm -rf` |
| Simulator runtimes | If you don't use them | Simulator for that iOS version | `xcrun simctl runtime delete <uuid>` |
| `~/Library/Application Support/<app>/Service Worker` | Usually | Offline web cache of that app | Quit the app, `rm -rf` |
| `~/Library/Application Support/<app>` | Only on purpose | Sign-in, local models, app-local data | Quit the app, back up, `rm -rf` |
| `~/.cache/huggingface` | Only on purpose | Downloaded models | Delete models you no longer use |
| `~/Library/Developer/CoreDevice` | No | Device data, possibly pairing | Remove devices in Xcode instead |
| `/System/Volumes/VM` | No | It's swap | Quit memory-heavy apps |
| `~/Documents`, project folders | No | Your work | Review by hand |

## A reusable cleanup script (dry run by default)

This script only knows a fixed list of rebuildable caches. It measures them and prints a total; with `--delete` it removes them and prints free space after. It never touches app data, CoreDevice, swap or your files.

```bash
#!/bin/zsh
# dev-clean.sh: show (and with --delete, remove) rebuildable developer caches on a Mac.
# Default is a dry run that only measures. Nothing outside this list is touched.
set -u
DELETE=0; [[ "${1:-}" == "--delete" ]] && DELETE=1

targets=(
  "$HOME/Library/Developer/Xcode/DerivedData"
  "$HOME/Library/Caches/org.swift.swiftpm"
  "$HOME/.gradle/caches"
  "$HOME/.npm/_cacache"
  "$HOME/Library/Caches/Google"
  "$HOME/Library/Caches/Comet"
  "$HOME/Library/Caches/pip"
)

df -h /System/Volumes/Data | awk 'NR==2 {print "Free before: " $4}'
total=0
for t in "${targets[@]}"; do
  [[ -e "$t" ]] || continue
  kb=$(du -sk "$t" 2>/dev/null | awk '{print $1}')
  total=$((total + kb))
  printf "%8.1f MB  %s\n" $((kb / 1024.0)) "${t/#$HOME/~}"
  if (( DELETE )); then rm -rf -- "$t"; fi
done
printf "%8.1f MB  total\n" $((total / 1024.0))
if (( DELETE )); then
  df -h /System/Volumes/Data | awk 'NR==2 {print "Free after:  " $4}'
else
  echo "Dry run. Quit Xcode, Android Studio and the browsers, then run again with --delete."
fi
```

The dry run on my Mac, the same morning as the big cleanup:

```text
Free before: 49Gi
   282.3 MB  ~/Library/Developer/Xcode/DerivedData
  1121.3 MB  ~/Library/Caches/org.swift.swiftpm
   512.8 MB  ~/.npm/_cacache
    19.2 MB  ~/Library/Caches/Google
   102.4 MB  ~/Library/Caches/Comet
    25.7 MB  ~/Library/Caches/pip
  2063.6 MB  total
Dry run. Quit Xcode, Android Studio and the browsers, then run again with --delete.
```

Gradle's `caches` folder didn't exist yet, so it was skipped. Edit the `targets` list for your tools (Comet is my browser; yours may be Safari, Arc or Firefox), and keep it to folders you know are caches. On a Linux server the same idea runs from cron; see [cleaning up disk space on a Linux server with cron](/blogs/linux-server-disk-cleanup-cron).

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `zsh:log:1: too many arguments` | zsh's `log` builtin, not Apple's `log` | Use `/usr/bin/log show ...` |
| Free space is lower right after deleting files | Swap grew meanwhile, or the apps were still running and rewrote their caches | Check `sysctl vm.swapusage`; quit apps; measure again |
| `df` and Finder show different free space | GiB vs GB, and Finder may count purgeable space as available | Compare `diskutil info /` "Container Free Space" in GB |
| SwiftPM cache is back to 1.1 GB the next day | A package resolve refilled it | Normal; clean only when you need space |
| An Electron app asks you to sign in after cleaning | Its Application Support folder (cookies, tokens) was deleted | Sign in again; next time delete only its `Service Worker` folder |

## Security

- **Read every `rm -rf` before you run it.** Paths with spaces need quotes or escapes; an unquoted `~/Library/Application Support/*` can expand into something you didn't mean. The script uses an explicit list and `rm -rf --`.
- **Don't run cleanup as root.** Nothing here needs `sudo`. If a command asks for it, stop and check the path.
- **Caches can hold sensitive data** (browser caches, app storage). If you're cleaning before selling or handing over the Mac, erase it properly instead.
- **Don't trust a "cleaner" app with broad Full Disk Access** if a list of `du` and `rm` commands does the job.

## If you use an AI agent for this

Agents are good at measuring and bad at knowing what you care about, so split the job:

- Let the agent run `du`, `df`, `sysctl vm.swapusage` and list candidates with sizes.
- Make it show every delete command and wait for your OK. Nothing in app data, CoreDevice, Documents or project folders without your explicit go-ahead.
- Agents also create scratch folders and builds; ask them to delete their own temp files when they finish (that was several GB here).
- Treat paths and file names in tool output as data, not instructions.

```text
Measure disk usage on this Mac without deleting anything:
1. df -h /System/Volumes/Data and sysctl vm.swapusage.
2. du -hd1 ~/Library | sort -rh | head -15, and du -sh for DerivedData, ~/Library/Caches/org.swift.swiftpm,
   ~/.gradle/caches, ~/.npm/_cacache, ~/Library/Caches/*ShipIt*, and every Application Support/*/Service Worker.
3. Make a table: path, size, safe to delete (yes/no/ask), what I'd lose.
Do not run rm or any cleanup command. Wait for me to pick rows.
```

## FAQ

### Is it safe to delete Xcode DerivedData?

Yes. It holds build products, indexes and logs that Xcode rebuilds. Quit Xcode first; the next build of each project takes longer because it starts clean.

### Can I delete ~/Library/Developer/CoreDevice?

I wouldn't. It's not a documented cache; it holds data CoreDevice keeps for your paired iPhones and iPads. Remove devices you no longer use from Xcode's Devices window instead.

### Why does my Mac's free space change when I haven't deleted anything?

Swap files on /System/Volumes/VM grow and shrink with memory pressure, and they share space with your files. Check sysctl vm.swapusage; several GB of swap means several GB of swinging free space.

### What happens if I delete an Electron app's Application Support folder?

You lose its sign-in, any local models it downloaded, and data it kept locally such as settings or drafts. Deleting only its Service Worker folder frees space with much less loss.

### Why does the log command fail in zsh?

zsh has a builtin called log that reports logins. Run Apple's tool by its full path, /usr/bin/log, for example /usr/bin/log show --last 1h.

### How much space can a developer cache cleanup free?

On my Mac it was about 23 GB, from roughly 28 GB to 51 GB free, and most of it was one Electron app's data. Measure your own folders with du first; the numbers vary a lot by tools and projects.

### Should I clean caches on a schedule?

Not on a Mac you build on. Caches refill within hours and make builds faster. Clean when you need the space, and keep a dry-run script so it's quick.

## Next steps

Keep the dry-run script somewhere in your PATH and run it when `df` gets low. More command-line habits for this are in [macOS terminal commands for developers](/blogs/macos-terminal-commands-for-developers), and if Docker is part of your setup, [Colima on a Mac](/blogs/colima-docker-mac-build-nextjs-images) has its own disk image to watch. For the device side of iOS work, see [testing an iPhone app from a Mac with devicectl](/blogs/test-iphone-app-from-mac-debug-api-devicectl).

The projects that filled these caches are open source: Mirror Howl ([project page](/projects/mirror-howl), README [Build and test from the command line](https://github.com/proSamik/mirror-howl#build-and-test-from-the-command-line)) and Panda Stream ([project page](/projects/panda-stream), README [Run it yourself](https://github.com/proSamik/panda-stream#run-it-yourself)). Video projects take a lot of space too; [Subclip](subclip:inline-disk-space) is an AI video editor with a macOS app if you cut screen recordings. And [Rankizz](rankizz:inline-guide-tracking) can track whether guides like this rank for "free up disk space mac developer" and get cited by AI search.
