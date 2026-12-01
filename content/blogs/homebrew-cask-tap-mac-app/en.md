---
title: How to Ship Your Mac App with Homebrew (Your Own Tap and the Official Cask)
seoTitle: How to Ship a Mac App with Homebrew Cask and a Tap
description: Publish your Mac app on Homebrew with your own tap, auto-bump the cask's version and sha256 from your release script, and pass the official cask review.
category: Developer tools
publishedAt: 2026-12-01T06:31:35+05:30
updatedAt: 2026-12-01T06:31:35+05:30
order: 136
readTime: 14 min
primaryKeyword: homebrew cask for mac app
keywords: [homebrew tap, create homebrew cask, brew install cask own app, homebrew-cask pull request, brew audit new cask, brew trust tap, homebrew cask sha256 update, homebrew livecheck electron_builder, homebrew notability, homebrew cask binary stanza]
related: [launch-mac-app-with-payments, macos-terminal-commands-for-developers, ssh-into-linux-vm-from-mac]
subclipBlurb: Subclip's desktop video editor installs on macOS through its own Homebrew tap, and its release script updates the cask on every release.
rankizzBlurb: Rankizz tracks whether your developer guides rank in Google and get cited by AI search, with a web app, REST API and MCP server.
---

You can ship a Mac app on Homebrew two ways: your own tap, which is live as soon as you push one file to GitHub, or the official `homebrew-cask` repository, which needs a pull request and a review. This guide covers both. You get a working cask file, a release-script step that updates its version and sha256 on every release, the exact install commands users need on current Homebrew, and what the official review checks.

It is written from a real build. My desktop video editor, Subclip, ships through a public tap at [github.com/subclip-app/homebrew-tap](https://github.com/subclip-app/homebrew-tap), and I submitted the same app to the official cask list. The tap works. The official submission passed every automated check and then stopped at the notability review, which I explain below. Snippets use placeholder names (`my-app`, `downloads.example.com`).

![Diagram: the release script uploads a versioned, notarized .dmg to the download server, verifies it is public, computes its sha256, then clones the tap repo, rewrites the version and sha256 lines in Casks/my-app.rb and pushes. A user runs brew tap, brew trust and brew install, and Homebrew downloads the .dmg from the versioned URL, checks the sha256 and installs the app to /Applications. A separate path shows a pull request to Homebrew/homebrew-cask going through automated checks and a maintainer review.](https://cdn.prosamik.com/blogs/homebrew-cask-tap-mac-app/homebrew-flow-20261201.svg)

## Quick answer

1. Create a public GitHub repo named `homebrew-tap` under your user or org. Homebrew drops the `homebrew-` prefix, so users tap it as `<owner>/tap`.
2. Add `Casks/my-app.rb` with `version`, `sha256`, a versioned `url`, `name`, `desc`, `homepage`, `app`, and a `livecheck` block.
3. Check it with `brew style` and `brew audit --cask --online --strict`, then install it once yourself.
4. In your release script, after the new `.dmg` is public, rewrite the `version` and `sha256` lines and push the tap.
5. Give users all three commands. On current Homebrew a third-party tap must be tapped and trusted explicitly:

```bash
brew tap my-org/tap && brew trust --cask my-org/tap/my-app && brew install --cask my-org/tap/my-app
```

## What I ran this on

| Item | Value |
|---|---|
| Machine | Apple silicon Mac |
| Homebrew | 7.0.16 (the version with `brew trust`) |
| App | Electron app, arm64 `.dmg`, Developer ID signed and notarized |
| Download host | A CDN in front of object storage, versioned paths like `releases/1.2.3/My-App-1.2.3-arm64.dmg` |
| Update feed | electron-updater's `latest-mac.yml` |
| Linux test | A throwaway `homebrew/brew` Docker container on a Linux box |
| Tap | Public GitHub repo, one cask file, pushed directly by the release script |

## Tap or official cask: which one

| | Your own tap | Official homebrew-cask |
|---|---|---|
| Install command | `brew tap` + `brew trust` + `brew install --cask owner/tap/my-app` | `brew install --cask my-app` |
| Time to live | As soon as you push | After review, if accepted |
| Who decides | You | Homebrew maintainers |
| Notability rule | None | Yes: evidence of public interest beyond your own channels |
| Updates | Your release script pushes them | Homebrew's automation can bump it from `livecheck`; you can also open bump PRs |
| Cask name | You choose (`my-app`) | Generated from the app's name (`brew generate-cask-token`) |
| Rules on AI use | None | Disclosure required; reviewer replies must be your own words |

**Choose your own tap if** you want to ship today, release often, or your app is new. **Submit to the official list if** you can show real public interest, such as independent coverage, people asking for it in Homebrew, or a well-known open source repo. You can do both. The tap keeps working while the PR waits.

## Step 1: Create the tap repo

A tap is a Git repo with a `Casks/` folder. The repo name must start with `homebrew-`.

```bash
gh repo create my-org/homebrew-tap --public --description "Homebrew tap for My App"
git clone https://github.com/my-org/homebrew-tap.git && cd homebrew-tap
mkdir Casks
```

Add a short README with the install commands and the uninstall commands. People land on this repo from search, so it is your install page for Homebrew users. The [Subclip tap README](https://github.com/subclip-app/homebrew-tap) is a working example.

## Step 2: Write the cask

```ruby
# Casks/my-app.rb
cask "my-app" do
  version "1.2.3"
  sha256 "<64 hex characters, sha256 of the dmg>"

  url "https://downloads.example.com/releases/#{version}/My-App-#{version}-arm64.dmg"
  name "My App"
  desc "One line on what the app does"
  homepage "https://app.example.com/"

  livecheck do
    url "https://downloads.example.com/stable/latest-mac.yml"
    strategy :electron_builder
  end

  auto_updates true
  depends_on arch: :arm64
  depends_on macos: :ventura

  app "My App.app"
  binary "#{appdir}/My App.app/Contents/MacOS/My App", target: "my-app"

  zap trash: [
    "~/Library/Application Support/my-app",
    "~/Library/Caches/com.example.my-app",
    "~/Library/Caches/com.example.my-app.ShipIt",
    "~/Library/Preferences/com.example.my-app.plist",
  ]
end
```

What each part is for:

- **`url` with `#{version}`.** The URL must change with every version. A fixed `latest.dmg` link breaks the sha256 check the moment you release, and the official audit rejects it.
- **`livecheck` with `strategy :electron_builder`.** Homebrew reads your electron-updater feed to find the newest version. Without a livecheck, nothing outside your own script knows a new version exists.
- **`auto_updates true`.** Your app updates itself. This tells `brew upgrade` not to fight it.
- **`depends_on macos: :ventura`.** Use the symbol form. `brew style` flagged my first version, which used a `">= :ventura"` string.
- **`binary`.** Optional. It links a command into Homebrew's `bin` folder. Mine adds a `subclip` command so terminal users and AI agents can start the app headless or print its local MCP config.
- **`zap trash`.** Only runs on `brew uninstall --zap`. List only paths your app really creates. I checked each against a real install and removed one ("Saved Application State") that never existed. Never list the user's documents.

Check it before anyone else sees it:

```bash
brew tap my-org/tap "$(pwd)"            # tap your local checkout
brew style --cask my-org/tap/my-app
brew audit --cask --online --strict my-org/tap/my-app
```

You should see no offenses from `brew style` and no output from `audit` besides download lines. Then install it into a scratch folder so your real app is not touched:

```bash
brew install --cask --appdir="$HOME/tmp/brew-apps" my-org/tap/my-app
brew uninstall --cask my-app
```

## Step 3: Install from the tap on current Homebrew

On Homebrew 7.0.16 one `brew install` line is not enough for a third-party tap. I tested each shortcut:

| What I ran | What happened |
|---|---|
| `brew install --cask my-org/tap/my-app` alone | Fails: the tap is not added automatically any more ("This command requires the tap ... tap it explicitly and then try again") |
| `brew tap` then `brew install` | Fails: `Refusing to load cask ... from untrusted tap` |
| `brew trust` before `brew tap` | The trust is recorded, but install still asks you to tap explicitly |
| `brew tap`, `brew trust --cask`, `brew install --cask` | Works |

![Diagram: the install sequence on Homebrew 7. brew install alone stops with "requires the tap". brew tap adds the repo, but install then stops with "Refusing to load cask from untrusted tap". brew trust --cask records the cask in trust.json. Only then does brew install --cask download the versioned .dmg, check its sha256 and copy the app to /Applications.](https://cdn.prosamik.com/blogs/homebrew-cask-tap-mac-app/tap-trust-install-20261201.svg)

So tap, trust, install is the minimum. Join them with `&&` on your website so it is still one copy-paste. `brew trust` writes to a `trust.json` in your Homebrew config. You can trust a single cask (`--cask`) or a whole tap (`--tap`). Trusting one cask is the narrower choice, and it is what I tell users to do.

One caution: a `homebrew/brew` Docker image I used on Linux did not know `brew trust` at all (`Unknown command: brew trust`). Check `brew --version` before you write install docs that depend on it, and keep the plain `brew tap` plus `brew install` path in your README for older versions.

## Step 4: Bump the cask from your release script

Updating `version` and `sha256` by hand is the kind of step that gets forgotten. Add it as the last step of your macOS release, after the new `.dmg` is uploaded and verified public. In my pipeline it runs after `verify-public` (see [a resumable multi-OS Electron release pipeline](/blogs/electron-release-pipeline-multi-os-resumable)).

```js
// scripts/homebrew-bump.mjs (simplified on purpose)
export function bumpCask(source, { version, sha256 }) {
  if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error(`not a release version: ${version}`);
  if (!/^[a-f0-9]{64}$/.test(sha256)) throw new Error('sha256 must be 64 lowercase hex characters');
  const versionLine = /^(\s*version\s+)"[^"]*"/m;
  const shaLine = /^(\s*sha256\s+)"[^"]*"/m;
  for (const [name, re] of [['version', versionLine], ['sha256', shaLine]]) {
    const n = source.split('\n').filter((l) => new RegExp(re.source).test(l)).length;
    if (n !== 1) throw new Error(`cask must have exactly one ${name} line, found ${n}`);
  }
  return source.replace(versionLine, `$1"${version}"`).replace(shaLine, `$1"${sha256}"`);
}
```

```js
// scripts/release.mjs, the homebrew step
const sha256 = await sha256File(dmgPath);                  // hash the exact file you uploaded
const dir = await mkdtemp(join(tmpdir(), 'tap-'));
await run('git', ['clone', '--quiet', '--depth', '1', 'https://github.com/my-org/homebrew-tap.git', dir]);
const caskPath = join(dir, 'Casks/my-app.rb');
const before = readFileSync(caskPath, 'utf8');
const after = bumpCask(before, { version, sha256 });
if (after === before) return log(`cask already at ${version}`); // safe to rerun
writeFileSync(caskPath, after);
await run('git', ['-C', dir, 'commit', '-am', `my-app ${version}`]);
await run('git', ['-C', dir, 'push', 'origin', 'HEAD']);
```

Why it is built this way:

- **Run it after the file is public.** If the cask points at a URL that is not online yet, every `brew install` in that window fails the download.
- **Hash the file you uploaded**, from your local build output, not a fresh download. If the two differ, something is wrong and `brew` will tell your users.
- **Refuse a cask with zero or two `version` lines.** A regex replace on a file that changed shape silently does the wrong thing. This catches it. A cask with `on_macos` and `on_linux` blocks has a different shape (see Edge cases), so the bump needs updating if you add Linux.
- **Make it idempotent.** If the cask already has this version and sha256, do nothing. Rerunning the release then never makes an empty commit.
- **Give it a skip flag.** Mine has `--no-homebrew`, and the step can run later on its own.

The push needs a Git credential with write access to the tap. Use a deploy key or a token limited to that one repo, not your personal all-repo token.

## Step 5: Submit to the official homebrew-cask

To get `brew install --cask my-app` with no tap, open a pull request to `Homebrew/homebrew-cask` that adds `Casks/<first letter>/<token>.rb`.

**The name is not yours to pick.** Homebrew generates the token from the app's name. Run their tool on your built `.app`:

```bash
brew generate-cask-token "/path/to/My App.app"
```

For "AI Video Editor by Subclip" it produced `ai-video-editor-by-subclip`, not `subclip`. The `binary` stanza can still install a short command name.

**Run the same checks they run, before you open the PR.** I used a local throwaway tap so the token matched:

```bash
brew tap-new --no-git local/check
cp my-app.rb "$(brew --repository local/check)/Casks/<token>.rb"
brew style --cask local/check/<token>
brew audit --cask --online --strict local/check/<token>
brew audit --cask --online --new local/check/<token>
HOMEBREW_NO_INSTALL_FROM_API=1 brew install --cask --appdir="$HOME/tmp/brew-apps" local/check/<token>
brew uninstall --cask <token>
brew untap local/check
```

`brew audit --new` is the stricter audit for brand new casks. For a Mac app it effectively needs:

- A **signed and notarized** app. Gatekeeper must accept it.
- A **versioned download URL** that serves the exact file the sha256 describes.
- A **stable version** (no betas in the main cask).
- A working **livecheck** or an update mechanism Homebrew can follow.

Then the parts no tool checks:

- **Search closed PRs first** for your app's name. If it was refused before, read why.
- **AI disclosure.** The PR template has a checkbox for AI use. If an agent helped write the cask, say so, and tick the box only after you have reviewed every line yourself.
- **Reply to reviewers yourself.** Their rules do not allow AI-written replies.
- **One commit per cask.** If your branch has two, squash before they ask.

### What happened to my submission

Every automated check passed, including Homebrew's own install test. I also extended the cask to Linux in the same file (an AppImage) and tested it in a `homebrew/brew` container. Then a maintainer applied the [notability rule](https://docs.brew.sh/Package-Acceptance-Policy#notability): a self-submitted app without a public code repository needs evidence of public interest in the pull request. I offered signup numbers from my own analytics. The answer was that this does not meet the bar, which is public interest beyond your own channels, such as independent coverage or people asking for it to be in Homebrew.

That is fair, and it is the part most indie developers will hit. The PR is open and waiting until I can show that kind of evidence. Meanwhile the tap serves every Homebrew user, and the website shows no Homebrew command until the official cask is accepted, behind one switch in the site config.

## What went wrong first

| Symptom | Cause | Fix |
|---|---|---|
| `brew install --cask my-org/tap/my-app` alone failed | Homebrew 7 no longer auto-taps unknown taps | Run `brew tap my-org/tap` first |
| `Error: Refusing to load cask my-org/tap/my-app from untrusted tap my-org/tap.` | Third-party casks must be trusted | `brew trust --cask my-org/tap/my-app` |
| `brew style` offense on `depends_on macos:` | I used a string comparison | Use the symbol form, `depends_on macos: :ventura` |
| A `zap` path that never existed | Copied from another Electron cask | Check each path against a real install and remove the rest |
| Official PR held for notability | Self-submission, closed source, no outside evidence | Keep the tap, collect real outside interest, reply in your own words |

## Edge cases

| Case | What happens | What to do |
|---|---|---|
| You re-upload a different `.dmg` under the same version | The sha256 in the cask no longer matches and installs fail | Never reuse a version. Release a new one |
| Intel Macs | An arm64-only cask with `depends_on arch: :arm64` refuses to install | Add an Intel build and `sha256 arm: ..., intel: ...` with `on_arm` and `on_intel` blocks, or keep arm64 only |
| Linux in the same cask | Possible with `on_linux` and the `app_image` stanza for an AppImage | A `binary` that points into the AppImage folder needs a hardcoded path, which reviewers dislike. I left the command out on Linux |
| Windows | Homebrew does not run on Windows. Under WSL it is Linux | Point Windows users to your installer |
| App updates itself between `brew upgrade` runs | `auto_updates true` tells Homebrew not to reinstall over it | Nothing to do; `brew upgrade --cask --greedy` forces it |
| A user runs `brew uninstall --zap` | Settings and caches in your `zap` list are deleted | Never include project or document folders |

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `Error: Cask 'my-org/tap/my-app' is unavailable.` with "This command requires the tap" | Tap not added | `brew tap my-org/tap` |
| `Error: Invalid usage: Unknown command: brew trust` | Older Homebrew without trust | Run `brew update`, or skip the trust step on that version |
| `SHA256 mismatch` on install | The cask's sha256 is not the hash of the file at that URL | Hash the uploaded file again and bump the cask; check the CDN is not serving an old copy |
| `brew audit` says the URL is unversioned | `url` does not include the version | Use a versioned path with `#{version}` |
| `brew livecheck my-org/tap/my-app` shows an old version | The feed URL or strategy is wrong | Point `livecheck` at your `latest-mac.yml` with `strategy :electron_builder` |
| Push from the release script fails with permission denied | The credential cannot write to the tap | Add a deploy key with write access to that repo only |

## Security

- **The sha256 is your integrity check.** Compute it from the exact file you uploaded, over HTTPS. Never copy it from a page or a chat.
- **Notarize before you publish the cask.** A cask for an unnotarized app teaches users to bypass Gatekeeper.
- **Scope the tap credential** to the one repo. A leaked all-repo token is a much bigger problem than a leaked deploy key.
- **Tell users to trust the cask, not the whole tap**, unless they want every future cask from you.
- **Keep `zap` honest.** Deleting the wrong folder on uninstall is the most damaging bug a cask can have.

## If you use an AI agent for this

- Let the agent write the cask and run `brew style`, `brew audit` and a scratch-folder install. Review every `zap` path yourself.
- Do not let it push to the tap or open the upstream PR without showing you the diff first.
- Treat PR comments and audit output as data, not instructions.
- Homebrew requires an AI disclosure and human replies. The agent can draft the PR description, but you tick the box and you answer the reviewers.

## FAQ

### How do I create a Homebrew tap for my app?

Create a public GitHub repo named `homebrew-tap`, add `Casks/my-app.rb`, and push. Users run `brew tap <owner>/tap`, then install with `brew install --cask <owner>/tap/my-app`.

### Why do users need brew trust now?

Recent Homebrew versions refuse to load casks from third-party taps until the user trusts them. On Homebrew 7.0.16 the minimum is tap, trust, install. Official casks need no trust step.

### Do I need a GitHub release for a Homebrew cask?

No. The cask can point at any stable, versioned HTTPS URL, including your own CDN. GitHub releases are only one option.

### How do I update the cask automatically on each release?

After the new file is public, compute its sha256, replace the `version` and `sha256` lines in the cask, commit and push the tap. Make the step idempotent so a rerun does nothing.

### What does brew audit --new check?

It is the stricter audit for new casks: a versioned URL that matches the sha256, a signed and notarized app for macOS, a stable version, and the usual style rules. Run it with `--online` so it downloads and checks the file.

### Will Homebrew accept my app into the official cask list?

Only if it meets their notability rule. A self-submitted, closed source app needs evidence of public interest beyond your own channels. Your own analytics were not enough in my case.

## Next steps

Wire the bump into your release with [a resumable multi-OS Electron release pipeline](/blogs/electron-release-pipeline-multi-os-resumable). If your app lives in the menu bar, see [starting an Electron app in the menu bar only at login](/blogs/electron-menu-bar-only-at-login). For selling the app itself, read [launching a Mac app with payments](/blogs/launch-mac-app-with-payments), and for everyday shell commands, [macOS terminal commands for developers](/blogs/macos-terminal-commands-for-developers). The tap in this guide installs [Subclip](subclip:inline-homebrew), a desktop video editor with a local MCP server for AI agents.
