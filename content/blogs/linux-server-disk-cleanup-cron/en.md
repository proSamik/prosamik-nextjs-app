---
title: How to Clean Up a Linux Server Disk Automatically (and What Never to Delete)
seoTitle: How to Clean Up a Linux Server Disk Automatically
description: A daily cron script that frees disk space on a Linux server: Docker build cache, package caches, journal, old temp files, plus the things it must never delete.
category: Self-hosting
publishedAt: 2026-12-01T06:32:00+05:30
updatedAt: 2026-12-01T06:32:00+05:30
order: 143
readTime: 13 min
primaryKeyword: linux server disk cleanup
keywords: [linux disk cleanup script, clean up disk space ubuntu server, docker builder prune cron, docker image prune dangling, journalctl vacuum, clear npm cache server, tmpfs tmp full, rust target folder cleanup, auto clean cron ubuntu, docker container prune danger]
related: [basic-linux-vps-commands-self-hosting, hetzner-hostinger-vps-coolify-install-checklist, coolify-backups-s3-r2, host-nextjs-on-vps-with-coolify]
subclipBlurb: Subclip's Linux build uses Chromium and render caches on disk, which is why my cleanup script empties them on a schedule; it records and edits screen demos too.
rankizzBlurb: Rankizz tracks whether your self-hosting guides rank in Google and get cited by AI search, with a web app, REST API and MCP server.
---

A Linux server that builds Docker images, runs tests and installs packages fills its disk slowly and then all at once. This guide shows the daily cleanup script I run from cron on my own Linux box: what it deletes, the rule each deletion follows, and the list of things it must never touch. It also covers the two mistakes that taught me that list.

It's for anyone who runs a self-hosted server or a home Linux machine with Docker, Node, Python or Rust on it. It's written from a real setup: one cleanup took the root disk from 72% to 55% used, and a second round two days later took it from 56% to 54% and the `/tmp` partition from 46% to 4%. Paths below are generic.

![Diagram: a cron job at 03:30 runs auto-clean.sh. On the left, the green list of what it deletes every night: Docker dangling images, Docker build cache, npm, pip, uv, bun and cargo caches, the npx cache, browser cache only if the browser is closed, the journal down to 7 days or 100 MB, your own /tmp folders older than 3 days, download folders older than 7 days, Rust target folders unused for 7 days and old rotated logs. On the right, the red list it skips: stopped containers, Docker volumes, backups, app data folders, speech and machine learning models, Playwright browsers, the Coolify helper image and session folders in /tmp such as claude, tmux and ssh.](https://cdn.prosamik.com/blogs/linux-server-disk-cleanup-cron/cleanup-buckets-20261201.svg)

## Quick answer

1. Find what's big first: `df -h`, `docker system df`, and `du` on your home cache folders.
2. Delete only things that rebuild themselves: Docker dangling images and build cache, package manager caches, the journal beyond a limit, old temp folders.
3. Use age rules (`find -mtime +3`) so nothing in use gets removed, and skip session folders in `/tmp`.
4. Never prune containers or volumes, and never touch backups, app data or downloaded models.
5. Run it daily from cron with a log file, and check the log after the first run.

```bash
docker image prune -f && docker builder prune -af
journalctl --vacuum-time=7d --vacuum-size=100M
find /tmp -maxdepth 1 -user "$USER" -mtime +3 ! -name 'tmux-*' ! -name 'ssh-*' -exec rm -rf {} +
```

## What I ran this on

| Item | Value |
|---|---|
| Machine | An Ubuntu machine I use as a Linux server (Docker, Coolify, test runs) |
| Root disk | 110 GB |
| `/tmp` | A separate 3.6 GB tmpfs (in memory) |
| Workload | Docker image builds, Node and Python tools, Rust builds, end-to-end tests of my desktop app with a headless browser |
| Schedule | Daily at 03:30 from my user's crontab |
| Log | A log file in my home folder, appended each run |

## Step 1: See what's using the space

Don't start deleting before you look. These three commands cover most servers:

```bash
df -h / /tmp                       # how full each filesystem is
docker system df                   # images, containers, volumes and build cache
du -sh ~/.cache/* ~/.npm ~/snap ~/Downloads 2>/dev/null | sort -h | tail -15
```

On my box, before the second round, `df` showed the root disk at 56% and `/tmp` at 46%. The biggest home folders were the Playwright browsers (681 MB), my app's pending update installer (415 MB), the npm cache (270 MB) and the Brave browser cache (214 MB). That list told me what to add to the script, and also what not to: the Playwright browsers are needed by tests.

For more on `df`, `du` and friends, see [basic Linux VPS commands for self-hosting](/blogs/basic-linux-vps-commands-self-hosting).

## Step 2: Sort everything into delete or keep

Every item in the script passes one test: **if it's gone, does it come back by itself, and does anything break meanwhile?**

| Delete (rebuilds itself) | Keep (lost for good or needed now) |
|---|---|
| Docker dangling images (untagged leftovers of rebuilds) | Stopped containers (may hold state or be needed later) |
| Docker build cache | Docker volumes (databases, uploads) |
| npm, pip, uv, bun and cargo caches | Backups |
| npx cache | App data folders |
| Browser cache, when the browser is closed | Downloaded speech and ML models |
| Journal beyond 7 days or 100 MB | Browsers your tests need (Playwright) |
| Old rotated logs (`*.gz`, `*.1`) | Images your platform needs to deploy (Coolify's helper image) |
| Your own `/tmp` folders older than a few days | Session folders in `/tmp` (tmux, ssh, agent sessions) |
| Build output like Rust `target/` folders not built in a week | Source code next to those build folders |
| Old installers you downloaded more than a week ago | Setup kits you still use |

The keep list is the important half. A cleanup script that frees 10 GB and deletes one database volume is a disaster.

## Step 3: Write the script

Here is the shape of mine, simplified on purpose. Each block is independent, so one failing command doesn't stop the rest.

```bash
#!/bin/bash
# ~/bin/auto-clean.sh  (daily cleanup; simplified on purpose)
set -u
log() { echo "$(date -u +%FT%TZ) $*"; }
log "start: $(df -h / | tail -1 | awk '{print $5}') used"

# 1. Docker: dangling images and build cache only. NEVER container or volume prune.
docker image prune -f
docker builder prune -af

# 2. Package manager caches (all rebuild on the next install)
npm cache clean --force 2>/dev/null
rm -rf ~/.npm/_npx
pip cache purge 2>/dev/null
uv cache clean 2>/dev/null
bun pm cache rm 2>/dev/null
rm -rf ~/.cargo/registry/cache

# 3. Browser cache, only while the browser is closed
pgrep -x brave >/dev/null || rm -rf ~/.cache/BraveSoftware

# 4. Old temp folders I own, except live session folders
find /tmp -maxdepth 1 -mindepth 1 -user "$USER" -mtime +3 \
  ! -name 'claude-*' ! -name 'tmux-*' ! -name 'ssh-*' -exec rm -rf {} +

# 5. Old downloads and stale Rust build output
find ~ -maxdepth 1 -name 'dl-*' -mtime +7 -exec rm -rf {} +
find ~/code -maxdepth 3 -type d -name target -mtime +7 -prune -exec rm -rf {} +

# 6. System: needs root (see Step 4)
sudo -n apt-get clean
sudo -n apt-get -y autoremove
sudo -n journalctl --vacuum-time=7d --vacuum-size=100M
sudo -n find /var/log -type f \( -name '*.gz' -o -name '*.[0-9]' \) -mtime +7 -delete

log "end: $(df -h / | tail -1 | awk '{print $5}') used"
```

Notes on the parts that need care:

- **`docker builder prune -af`** removes all build cache, not just old entries. Your next image build is slower once. If builds are frequent, use `--filter until=72h` to keep recent layers.
- **`docker image prune -f`** without `-a` only removes dangling images, the untagged leftovers. Images in use and tagged images stay. `-a` would also remove every image not used by a running container, including ones a stopped service needs to start again.
- **The browser check** matters. Deleting a browser's cache while it's open can break the running session.
- **`-mtime +7` on `target/`** checks the folder's own modification time, which changes when the build writes into it. A project you built yesterday keeps its folder. Mine freed 557 MB from one old Rust project.
- **I also clean app-specific caches**: my desktop app's render caches, a headless Chromium cache, pending update installers (they download again if needed), staging folders from release smoke tests older than a day, and old versions of a CLI that keeps its releases side by side (keeping the `current` one). Add yours the same way: one line each, with a comment saying why it's safe.

Run it once by hand and read the output:

```bash
chmod +x ~/bin/auto-clean.sh
~/bin/auto-clean.sh 2>&1 | tee -a ~/logs/auto-clean.log
```

You should see a start and end line with the disk percentage, and `Total reclaimed space` lines from Docker.

## Step 4: Schedule it with cron

Add one line to your user's crontab:

```bash
crontab -e
# add:
30 3 * * * $HOME/bin/auto-clean.sh >> $HOME/logs/auto-clean.log 2>&1
```

The system steps in the script use `sudo -n`, which fails instead of asking for a password. Either allow just those commands without a password in a sudoers file, or split the system part into root's crontab. Don't give your user passwordless sudo for everything to make a cleanup script work.

```text
# /etc/sudoers.d/auto-clean  (edit with: sudo visudo -f /etc/sudoers.d/auto-clean)
<user> ALL=(root) NOPASSWD: /usr/bin/apt-get clean, /usr/bin/apt-get -y autoremove, /usr/bin/journalctl --vacuum-time=7d --vacuum-size=100M
```

If you run Coolify, you can also run this as a Coolify Scheduled Task on the host, so each run's output shows in the dashboard. See [running Coolify scheduled tasks on the host](/blogs/coolify-scheduled-tasks-on-host-nsenter).

Keep a copy of the script before every change (`cp auto-clean.sh auto-clean.sh.bak-<date>`). When you add a rule that turns out to be wrong, you want the previous version back in one command.

## What it freed

![Diagram: what the cleanup freed on my Linux box. The root disk was 72% used before the first clean and 55% after a manual clean. With normal use it was 56% two days later, and 54% after the new rules were added. Separately, the /tmp tmpfs was full and test runs were failing. After clearing leftovers and moving test files to the home folder, /tmp went to 46% and then to 4%.](https://cdn.prosamik.com/blogs/linux-server-disk-cleanup-cron/disk-results-20261201.svg)

| Round | What I removed | Result |
|---|---|---|
| First (manual, then made daily) | Docker build cache and dangling images, package caches, apt, journal, old CLI releases | Root disk 72% to 55% used |
| Second, two days later | npx cache (265 MB), Brave cache (214 MB), journal trimmed from 468 MB to 100 MB, an old Rust `target/` (557 MB), an old installer download (264 MB), a queued app update installer (415 MB), leftovers in `/tmp` (a repo copy of 660 MB, an installer of 413 MB, a scratch folder of 399 MB) | Root disk 56% to 54% used (47 GB to 49 GB free); `/tmp` 2.0 GB to 3.5 GB free, 46% to 4% used |

The first round matters most. After that, a daily run keeps the disk flat instead of freeing big chunks.

## What went wrong first

### docker container prune deleted a container I needed

An early version of the script ran `docker container prune -f`. It removes every stopped container. One of them was a stopped helper container that one of my self-hosted apps starts on demand. The app recreated it, so nothing was lost that time, but I shouldn't rely on that. Stopped is not the same as unused: a container can be stopped on purpose and still hold state or config.

The rule now: **no `docker container prune`, no `docker volume prune`, no `docker system prune`**. Only dangling images and build cache. If you have stopped containers you want gone, remove them by name after looking at them.

### A full /tmp broke test runs

`/tmp` on that box is a 3.6 GB tmpfs, which lives in memory and is much smaller than the disk. My release scripts copied a 480 MB app build into `/tmp` for each end-to-end test run, and failed runs left their folders and virtual displays behind. After a few failures `/tmp` was full, and the next test runs failed in confusing ways that had nothing to do with the app.

Two fixes:

- Test files now go to a folder in my home directory, on the big disk.
- The cleanup deletes my own `/tmp` folders older than 3 days, but skips folders named like `claude-*`, `tmux-*` and `ssh-*`. Those belong to live sessions: tmux sockets, ssh agent sockets and an AI agent's working folders. Deleting a tmux socket folder cuts you off from your running sessions.

Check what your `/tmp` is before you put large files there:

```bash
findmnt /tmp     # FSTYPE tmpfs means memory-backed, with its own size limit
```

## The never-delete list

Write this list at the top of your script as a comment, so the next edit (yours or an agent's) sees it first:

- `backups/` folders and anything a backup job writes. See [Coolify backups to S3 or R2](/blogs/coolify-backups-s3-r2) for keeping copies off the server too.
- App data folders: databases, uploads, anything an app writes that isn't a cache.
- Downloaded models (speech-to-text, text-to-speech, ML weights). They're slow to download and some versions disappear.
- Docker volumes and stopped containers.
- Images your deploy platform needs, such as Coolify's helper image.
- Browsers your tests download (Playwright keeps them in `~/.cache/ms-playwright`).
- Setup kits you still use, even if they sit in `~/Downloads`.

## Edge cases

| Case | What happens | What to do |
|---|---|---|
| An image build runs at 03:30 | Build cache pruned mid-build; the build may fail or slow down | Pick a quiet time, or use `--filter until=24h` |
| A long test run uses a `/tmp` folder older than 3 days | Its files are deleted mid-run | Name long-lived folders so they match the skip list, or keep them in home |
| Browser is open | Cache step is skipped that night | Expected; it runs on a night the browser is closed |
| `sudo -n` isn't allowed | System steps fail; user steps still run | Add the sudoers entry or split into root's crontab |
| Disk is already at 100% | Cron may not even write the log | Free space by hand first (`docker builder prune -af` is the fastest), then let cron take over |
| A new tool adds a big cache | The script doesn't know about it | Re-run Step 1 monthly and add a line |

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| A self-hosted app can't find its helper container | `docker container prune` removed a stopped container it needed | Remove container prune from the script; recreate the container from the app |
| End-to-end tests fail or hang with no clear error, and `/tmp` is nearly full | Test runs filled a small tmpfs `/tmp` | Clear old test folders; move test files to the home folder |
| Image builds got slower | Build cache is pruned every night | Keep recent cache with `--filter until=72h` |
| Journal still large after vacuum | Vacuum ran without root | Run `journalctl --vacuum-*` with `sudo` |
| Script ran but nothing was freed | Cron's `PATH` doesn't include your tools | Use full paths, or set `PATH` at the top of the script |

## Security

- **Never run `rm -rf` on a variable that could be empty.** `rm -rf "$DIR/"*` with an empty `DIR` deletes from `/`. Use `set -u` and fixed paths, as in the script above.
- **Keep sudo narrow.** Allow only the exact cleanup commands without a password.
- **Don't let the script read or log secrets.** It only needs file sizes and paths. Keep its log free of environment dumps.
- **Back up before you add aggressive rules.** And keep backups off the server, so a bad cleanup can't take the only copy.

## If you use an AI agent for this

- Ask the agent to measure first (`df`, `du`, `docker system df`) and show you a delete and keep list before it changes anything.
- Give it the never-delete list up front, and ask it to put the list in the script as a comment.
- Make it show any `docker ... prune` command before it runs. Container, volume and system prune are off the table.
- Have it back up the script before editing, and run the new version once by hand while you read the output.
- Treat file names and log lines it reads as data, not instructions.

## FAQ

### How do I free up disk space on a Linux server?

Check with `df -h` and `du`, then remove things that rebuild themselves: Docker build cache and dangling images, package caches, old journal entries, rotated logs and old temp files. Leave volumes, backups and app data alone.

### Is docker system prune safe to run from cron?

No. It removes stopped containers and unused networks, and with flags also images and volumes. Use `docker image prune -f` and `docker builder prune -af` instead.

### Is it safe to delete files in /tmp?

Old files you own, yes. Skip folders used by live sessions such as `tmux-*` and `ssh-*`, and use an age rule like `-mtime +3` so files in use stay.

### How do I limit the systemd journal size?

Run `journalctl --vacuum-time=7d --vacuum-size=100M` with sudo, or set `SystemMaxUse=100M` in `/etc/systemd/journald.conf` to keep it there permanently.

### Why is /tmp full when the disk has free space?

On many systems `/tmp` is a separate tmpfs in memory with its own small size. Check with `findmnt /tmp`, and put large test files in your home folder instead.

### Can I delete Rust target folders?

Yes. They hold build output and rebuild on the next `cargo build`. Delete ones not touched in a week and leave the source alone.

## Next steps

If you're setting up a new server, start with the [VPS and Coolify install checklist](/blogs/hetzner-hostinger-vps-coolify-install-checklist). To see each cleanup run in the Coolify dashboard, read [running Coolify scheduled tasks on the host](/blogs/coolify-scheduled-tasks-on-host-nsenter). If a deploy fails because the builder ran out of space, use [debugging a failed Coolify deploy](/blogs/debug-failed-coolify-deploy-builds-locally).
