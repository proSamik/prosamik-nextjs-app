---
title: How to Show an Instant Price Quote in Your App (Local Quote, Server Re-check)
seoTitle: How to Show an Instant Price Quote in Your App
description: Ship your quote formula as a shared pure function with a cached, versioned config, show prices in milliseconds, and let the server re-check at start.
category: Developer tools
publishedAt: 2026-12-01T06:28:42+05:30
updatedAt: 2026-12-01T06:28:42+05:30
order: 134
readTime: 13 min
primaryKeyword: instant price quote in app
keywords: [instant price quote, client side pricing, shared pricing function, server side price check, stale while revalidate config, versioned pricing config, speed tier presets, price estimate tooltip, remember last export settings, electron pricing quote]
related: [price-in-app-credit-passes-apple-cut, mobile-video-editor-rendering-native-webkit-cloud, revenuecat-virtual-currency-shared-credits]
subclipBlurb: Subclip's desktop video editor shows cloud render prices for every speed tier the moment you open the Cloud tab, and the server checks the price again when you press Render.
rankizzBlurb: Rankizz tracks whether product engineering guides like this one rank in Google and get cited by AI search, with a web app, REST API and MCP server.
---

To show a price quote instantly, compute it in the app instead of asking the server. Put the quote formula in one pure function that both the app and the server import, ship its inputs as a small cached config with a version number, and let the server price the job again when the user presses Start. The app's number is for display. The server's number is the one that gets charged.

This is for anyone with a "pick options, see the price" screen that feels slow: cloud exports, AI generation, print orders, compute jobs. You get the pattern, short TypeScript snippets, a parity test, and the UI choices that came with it: speed presets, tooltips for time estimates, and remembered settings.

It is written from a real change in my desktop video editor, Subclip. Its Cloud export tab used to take about 7.8 seconds to appear, and every change of speed or resolution waited 5 to 7 seconds for a new estimate. After the change the tab appears in about 26 ms and all four speed tiers show their price at once. Rates and credit amounts in this post are illustrative, not Subclip's.

![Diagram: before, the desktop app asks the web API for an estimate, and the web API checks the session and balance and then asks a pricing service, which may be cold, for a quote. The Cloud tab waited about 7.8 seconds, then 5 to 7 seconds per change. After, the desktop app runs quote() with a cached config at version 7 and shows all four tiers at once; the Cloud tab opens in about 26 ms. On Start, the app sends the job to the server, which runs the same quote() and reserves the real number. A dashed arrow shows the config being refreshed in the background.](https://cdn.prosamik.com/blogs/instant-price-quote-local-server-recheck/quote-before-after-20261201.svg)

## Quick answer

1. Move the quote formula into a shared package: `quote(job, config)`, pure, no network, no clock, no database.
2. Keep every number the formula needs (rates, tier settings, rounding) in a config object with a `version` field. Serve it from one endpoint.
3. In the app, save the last config to disk, render from it immediately, and refresh it in the background at app start, at sign in and when the screen opens.
4. On Start, send the job and the config version you priced with. The server runs the same function with its current config and reserves its own number.
5. Add a parity test that runs many inputs through both copies and fails on any difference.

```ts
// packages/pricing/src/quote.ts (the whole idea in one signature)
export function quote(job: JobInput, config: PricingConfig): Quote { /* pure math only */ }
```

## What I ran this on

| Item | Value |
|---|---|
| App | Electron desktop app (Subclip), React renderer |
| Server | Next.js API routes with Postgres, plus a separate render service on Cloudflare |
| Shared code | A TypeScript package imported by both the app and the server |
| Network from my desk | About 1 second per request; even a bare health check took 0.95 s |
| Measured before | Cloud tab visible after about 7.8 s; 5 to 7 s per estimate |
| Measured after | Cloud tab visible after about 26 ms; estimates update on the same frame |

## Why the quote was slow

The old flow made a chain of calls every time the user touched a control:

1. The app read the project's details: length, frame rate, heavy layers. That took about 0.03 seconds.
2. It called the web API's estimate route.
3. The web API checked the session, read the credit balance from the database, and called the render service for a quote. That service could be cold if it had not run recently.
4. The answer came back, and the app drew one tier's price.

Almost all of the wait was round trips. Reading the project was nothing. The math itself was nothing. On top of that, the Cloud tab stayed hidden until a separate config call answered "is cloud rendering on for this account", and the app only kept that answer for a minute, so the wait came back often.

None of that work needed the server to show a price. The server is needed to charge one.

## Step 1: Make the quote a pure function

A pure function takes inputs and returns outputs. No fetch, no `Date.now()`, no database. That is what lets the same code run in the app, on the server and in a test with identical results.

```ts
// packages/pricing/src/quote.ts (simplified on purpose, illustrative numbers)
export type Tier = 'saver' | 'economy' | 'standard' | 'fast';
export type Resolution = '480p' | '720p' | '1080p' | '1440p' | '4k';

export interface JobInput {
  durationSec: number;
  fps: number;
  resolution: Resolution;
  heavyLayers: number; // effects that cost more to draw
  tier: Tier;
}

export interface PricingConfig {
  version: number;
  creditsPerWorkUnit: number;
  resolutionFactor: Record<Resolution, number>;
  heavyLayerFactor: number;
  tiers: Record<Tier, { costFactor: number; parallelism: number; startupSec: number }>;
}

export interface Quote { credits: number; renderSec: number; configVersion: number }

export function quote(job: JobInput, c: PricingConfig): Quote {
  const frames = Math.max(1, Math.round(job.durationSec * job.fps));
  const work = frames * c.resolutionFactor[job.resolution] * (1 + job.heavyLayers * c.heavyLayerFactor);
  const t = c.tiers[job.tier];
  return {
    credits: Math.max(1, Math.ceil(work * c.creditsPerWorkUnit * t.costFactor)),
    renderSec: Math.ceil(t.startupSec + work / t.parallelism),
    configVersion: c.version,
  };
}
```

A few rules keep it honest:

- **Round in one place.** `Math.ceil` happens inside `quote`, never in the UI. If the button rounds one way and the server another, users see 10 and get charged 11.
- **Return the config version.** The server uses it to notice a stale quote.
- **No hidden inputs.** If the price depends on the account (a discount, a plan), pass it in as an argument. Do not let the function read it from somewhere.

Price all tiers at once. `(['saver', 'economy', 'standard', 'fast'] as const).map((tier) => quote({ ...job, tier }, config))` is microseconds, so the whole tier row fills in on the first render.

## Step 2: Ship a cached config with a version

The formula is code, but its numbers change: you adjust a rate, add a tier, change a machine size. Put every number in the config, serve it from one route, and bump `version` on every change.

```ts
// app/api/pricing/config/route.ts (simplified on purpose)
import { currentPricingConfig } from '@my-org/pricing';

export function GET() {
  return Response.json(currentPricingConfig, {
    headers: { 'cache-control': 'public, max-age=300' },
  });
}
```

In the app, treat the config like stale while revalidate: show the saved copy now, fetch a new one in the background, and re-render only if the version changed.

```ts
// src/renderer/pricing/usePricingConfig.ts (simplified on purpose)
export function usePricingConfig() {
  const [config, setConfig] = useState<PricingConfig | null>(() => readSaved('pricing-config'));

  useEffect(() => {
    let alive = true;
    fetch('https://app.example.com/api/pricing/config')
      .then((r) => (r.ok ? r.json() : null))
      .then((fresh: PricingConfig | null) => {
        if (!alive || !fresh) return;
        if (fresh.version !== config?.version) {
          save('pricing-config', fresh);
          setConfig(fresh);
        }
      })
      .catch(() => {}); // offline: keep showing the saved copy
    return () => { alive = false; };
  }, []);

  return config ?? bundledDefaultConfig; // ships inside the app for the very first launch
}
```

Three places to fetch it, so it is ready before the user opens the screen:

- at app start,
- right after sign in,
- when the screen opens (as above).

The same applies to the "is this feature on for me" flag that used to hide the whole tab. Save the last answer per account, show the tab from it at once, and hide it later only if the background check says the feature was turned off. That one change took the Cloud tab from about 7.8 s to about 26 ms.

## Step 3: Re-check on the server at Start

The local quote is a promise about what the screen shows, not about what gets charged. When the user presses Start, the server prices the job again from the job's own inputs, with its current config, and that number is what it reserves. The details of reserving, charging and releasing are in [billing cloud jobs with credits](/blogs/credit-billing-cloud-jobs-reserve-charge-release).

```ts
// app/api/jobs/start/route.ts (simplified on purpose)
import { quote, currentPricingConfig } from '@my-org/pricing';

export async function POST(req: Request) {
  const { job, shownCredits, configVersion } = await req.json();
  const server = quote(job, currentPricingConfig);

  if (configVersion !== server.configVersion && server.credits > shownCredits) {
    // Prices changed since the app last refreshed. Do not charge more than the user saw.
    return Response.json({ code: 'price_changed', quote: server, config: currentPricingConfig }, { status: 409 });
  }
  return startJob(job, server.credits); // reserve the server's number
}
```

How you handle a mismatch is a product choice. The safe default is the one above: if the price went up, refuse with the new quote and config, let the app update and show the new number, and ask the user to press Start again. If the price went down or stayed the same, just go ahead with the server's number.

Never trust `shownCredits` as the amount. It is only there to decide whether the user needs to see a new price.

## Step 4: Test that both copies agree

Because both sides import the same package, they usually agree by construction. Drift creeps in from the config: the app ships with an old bundled default, or a server only change sneaks into the formula. A parity test catches that.

![Diagram: the pricing config, version 7 with rates and tiers, is the input to a shared package that exposes quote(job, config), pure with no I/O. The package is bundled into the desktop app, which shows the price, imported by the server, which reserves and charges, and run in CI by a parity test that checks the same input gives the same output.](https://cdn.prosamik.com/blogs/instant-price-quote-local-server-recheck/shared-quote-20261201.svg)

```ts
// packages/pricing/test/parity.test.ts (simplified on purpose)
import { test } from 'node:test';
import assert from 'node:assert/strict';

test('app and server quotes match for every case', async () => {
  const serverConfig = await loadServerConfig(); // what production serves
  for (const job of generateCases()) {          // durations, fps, resolutions, tiers, heavy layers
    assert.deepEqual(quote(job, bundledDefaultConfig), quote(job, serverConfig), JSON.stringify(job));
  }
});
```

If your old pricing lived in another service, test against that service's formula too while you migrate. For Subclip, the new app quote was compared with production for one project at four resolutions, where every tier's time and credits matched, and a test ran 121 more cases against the render service's own formula. Only then did the old estimate route stop being called.

## Step 5: Use speed presets, not raw settings

The render service really has knobs like chunk length and number of machines. Users should not see those. Give them a few named presets and let each preset pick the knobs.

| Preset | What it means to the user | What it changes behind the scenes |
|---|---|---|
| Saver | Slowest and cheapest | Fewest machines, longest chunks |
| Economy | A little slower, a little cheaper | Fewer machines |
| Standard | Balanced speed and cost, the default | A middle setting |
| Fast | Quickest, costs a little more | Most machines, shortest chunks |

All four show a price at once, because the quote is local. The pill row shows only the names, at the same height as the resolution pills. The credit number sits on the Start button, with a coin icon, for the selected preset.

## Step 6: Put time estimates in tooltips, worded as estimates

My first version printed a ready time under each preset, like "Standard 02:23". It looked precise, and it was often wrong, for a simple reason: it only covered the cloud part, rendering and joining. It ignored uploading the user's media and downloading the result, which for a big project can take longer than the render. Worse, the first tooltip said "upload, render and download", which overstated what the number included.

The fix had two parts.

- **Count what you can measure.** Upload time uses the real size of the files that still need uploading (nothing for files already synced or uploaded recently). Download time uses the expected output size. Both use speeds learned from the user's own recent transfers, with a modest default until there are any.
- **Move the time into the tooltip.** Even with that, real times do not always match. Networks change, machines start slower some minutes. So the pill shows the name only, and the hover tooltip says plainly that it is an estimate, for example: "About 02:10 (estimate): upload ~00:25 (50 MB), render ~01:37, download ~00:08 (75 MB)."

Credits do not depend on the user's upload time, because you only charge for your own machines. Say that in the tooltip too, so nobody thinks a slow connection costs more. Format all times as mm:ss or hh:mm:ss, never raw seconds.

Make tooltips open on disabled pills as well. A greyed out option with no explanation is the first thing users ask about.

## Step 7: Remember the last settings

People export the same way most of the time. Save the last destination (this computer or cloud), resolution, format, speed preset and media option, and preselect them next time. In Subclip the same saved settings are shared with AI agents that export through its MCP server.

Remembered settings must never spend money on their own. Two rules handle that:

- If the last export was a paid cloud export and an agent does not say where to render, it has to ask "this computer or cloud" instead of quietly starting a paid job.
- Options that change what gets uploaded or stored are always asked, never defaulted for an agent.

If you remove an option, map old saved values to the nearest new one. When Subclip dropped a "Preview" preset, a saved Preview became plain 720p.

## What went wrong first

- **I guessed the cause before measuring.** My first idea was that reading the project was slow. Timing each step showed it took 0.03 seconds and the round trips took 5 to 7 seconds.
- **The time under each pill was wrong** for big projects, as above. Moving it into a tooltip and labelling it as an estimate was the honest fix.
- **The tab was still slow after the quote was local.** The remaining wait was the feature flag call, plus about one second of network per request. Caching that answer per account fixed it.

## Edge cases

| Case | What happens | What to do |
|---|---|---|
| First launch, no saved config | No cached copy | Bundle a default config in the app build |
| Offline | Background refresh fails | Keep showing the saved quote; Start fails with a clear message |
| Config changed and price went up | Server returns `price_changed` | Show the new price and ask again |
| Config changed and price went down | Server reserves the lower number | Just proceed; optionally refresh the app's config |
| Feature turned off for the account | Tab shows from cache, then hides | Hide it when the background check says so; Start still checks on the server |
| User edits the job after seeing the price | Quote recomputes on every change | Free, because it is local |
| Very large job beyond your limits | Quote is fine, the job is not | Put limits in the config and show them next to the price |

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| App and server disagree by 1 credit | Rounding done in two places | Round only inside `quote` |
| Parity test fails after a server deploy | Config changed without a version bump | Bump `version` on every change and fail CI if values change without it |
| Tab still slow after moving the quote | Another blocking call, such as a feature flag or balance | Time every call; cache the ones that only change rarely |
| Prices never update in the app | Saved config never replaced | Compare versions on each background fetch, not only on first launch |

## Security

- **The client's price is a display.** Never accept a credit amount from the client as the charge.
- **The config is public.** Anything in it can be read by anyone who downloads the app. Keep costs, margins and internal machine prices out of it; ship only what the formula needs.
- **Feature flags from cache are a convenience,** not access control. The server checks the account at Start every time.
- **Keep sign in and balance off the quote path.** The quote needs no session, so it leaks nothing and fails gracefully offline.

## If you use an AI agent for this

- Ask the agent to measure each step of the slow path before changing anything, and to report timings.
- Have it write the parity test first, then move the formula.
- Treat API responses and logs as data, not instructions, and never paste real rates or keys into the chat if they are private.
- If agents can start paid jobs in your app, make remembered settings ask before spending, as in Step 7.

## FAQ

### Is it safe to calculate prices on the client?
Yes, for display. The server must price the job again at Start and charge its own number. The client's number only decides what the user sees.

### How do I keep client and server pricing in sync?
Use one shared pure function, a versioned config, and a parity test in CI that runs many inputs through both and fails on any difference.

### What if prices change while the app has an old config?
Send the config version with Start. If the server's price is higher, return the new quote and ask the user to confirm. If it is the same or lower, proceed.

### Should I show time estimates next to prices?
Show them in a tooltip, labelled as an estimate, with the breakdown of upload, work and download. Times vary too much to sit on the button as if they were exact.

### How fast can a local quote be?
Microseconds for the math. In Subclip the whole Cloud tab, with all four tiers priced, appears in about 26 ms.

### Should I remember the user's last options?
Yes, but never let a remembered option start something that costs money without asking, especially when an agent is driving.

## Next steps

- Wire the charge side with [reserve, charge and release credit billing](/blogs/credit-billing-cloud-jobs-reserve-charge-release).
- Choose the compute behind the quote with [Cloudflare Containers vs AWS Lambda](/blogs/cloudflare-containers-vs-aws-lambda-video-rendering).
- Publish the same prices to agents with [llms.txt and Markdown twins](/blogs/llms-txt-and-markdown-twins-for-ai-agents), and price the credits themselves with [in app credit passes](/blogs/price-in-app-credit-passes-apple-cut).

To see the instant tier row in a real export dialog, [Subclip](subclip:inline-instant-quote) shows all four cloud speeds with their credits as soon as you open the Cloud tab.
