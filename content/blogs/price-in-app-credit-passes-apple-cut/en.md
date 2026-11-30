---
title: How to Price In-App Credit Passes So You Don't Lose Money (Apple's 30% Cut, Fees and AI Cost)
seoTitle: How to Price In-App Credit Passes Without Losing Money
description: Price iOS credit passes for an AI app: Apple's 30% cut, a 10% fee buffer, cost per credit, the profit formula, credits per dollar and a worked repricing.
category: Apple App Store
publishedAt: 2026-12-01
updatedAt: 2026-12-01
order: 93
readTime: 13 min
primaryKeyword: how to price in-app purchases
keywords: [how to price in-app purchases, ai app pricing apple cut, in-app credits pricing, app store commission 30 percent pricing, credit pack pricing formula, consumable pass pricing ios, ai credits cost per user, price for full usage]
related: [build-video-editor-app-iphone-swiftui, revenuecat-virtual-currency-shared-credits, launch-mobile-app-with-payments-revenuecat, byok-openrouter-ai-agent-ios-app]
subclipBlurb: Subclip's AI Video Editor sells the 7-Day, 15-Day, 30-Day and Lifetime passes priced in this post, and every credit works across its iPhone apps and the website.
rankizzBlurb: Rankizz tracks how pricing and monetization guides like this one rank and get cited by AI search, with a web app, REST API and MCP.
---

After this guide, you can price in-app passes or credit packs for an AI app so that each sale still makes money even if the buyer uses every credit. You'll have one formula, a credits-per-dollar rule you can apply in your head, and a worked example of passes I repriced after finding one that lost $2.10 per sale.

It's for indie developers who sell AI usage inside an iPhone app (consumable passes, credit packs or "days of access with N credits"). You need two numbers: what one credit costs you to serve, and what share of the App Store price you actually keep.

![Diagram: where a pass price goes if every credit is used. The old 7-Day pass at $9 with 300 credits splits into Apple's 30% ($2.70), 10% fees ($0.90) and $7.50 of AI cost, which runs past the $9 price line for a $2.10 loss. The new 7-Day pass at $9.99 with 120 credits splits into Apple $3.00, fees $1.00, AI cost $3.00 and $2.99 profit. Profit = 0.6 x price - $0.025 x credits.](https://cdn.prosamik.com/blogs/price-in-app-credit-passes-apple-cut/pass-price-breakdown-20261201.webp)

## Why I had to reprice

I was adding a 15-Day pass to the AI Video Editor by Subclip and asked my coding agent what it should cost. Before suggesting a price, it listed what every existing pass and web plan gave. Then I told it the one number that mattered: an AI credit costs me about **$0.025** to serve.

The first answer still assumed Apple keeps 15% (the Small Business Program rate). I corrected that: price as if Apple takes **30%**, and set aside another **10%** for payment handling and other fees. With those numbers the existing passes looked like this:

| Pass (before) | Price | Credits | AI cost if all used | I keep (60%) | Profit at full use |
|---|---|---|---|---|---|
| Day | $5 | 50 | $1.25 | $3.00 | $1.75 (35%) |
| 7-Day | $9 | 300 | $7.50 | $5.40 | **-$2.10 (loss)** |
| 30-Day | $14 | 300 | $7.50 | $8.40 | $0.90 (6%) |
| Lifetime | $49 | 1,000 | $25.00 | $29.40 | $4.40 (9%) |

The 7-Day pass lost money for every buyer who used all 300 credits. It also gave the same 300 credits as the 30-Day pass for $5 less, so the best deal in the app was the one that lost money.

## Quick answer

1. Find your cost per credit (model spend per credit, averaged over what credits buy). Mine is $0.025.
2. Decide what you keep: price minus Apple's commission minus a fee buffer. I use 60% (30% Apple, 10% fees).
3. Profit at full use = `keep × price − cost_per_credit × credits`. For me: `0.6 × price − 0.025 × credits`.
4. Break-even is `keep ÷ cost_per_credit` credits per dollar. At 0.6 and $0.025 that's **24 credits per dollar**.
5. For a target margin `m`, give `(keep − m) ÷ cost_per_credit` credits per dollar. For 30% profit that's **12 credits per dollar**.
6. Price for full use, not average use. Most buyers won't use everything; that's your upside, not your plan.

## What I ran this on

| Item | Value |
|---|---|
| App | AI Video Editor by Subclip (iPhone), passes sold through RevenueCat |
| Pass type | Consumable (7, 15, 30 days) and non-consumable (Lifetime), not subscriptions |
| Cost per credit | About $0.025 (my measured AI spend, yours will differ) |
| Apple's share assumed | 30% |
| Fee buffer | 10% |
| Second app | Viral Captions, same credit system, prices left unchanged |
| Web plans | Sold on the website through a separate checkout, no Apple commission |

## Step 1: Work out your cost per credit

A credit is your unit of AI spend. Write down what one credit costs you in model and render fees, averaged across what people spend credits on. If some actions are far more expensive per credit than others, either charge them more credits or use the expensive one as your number.

Mine came out at about $0.025 per credit. Every number below depends on it, so if you're unsure, round up.

## Step 2: Decide what you actually keep

You don't receive the price the buyer sees. I take three things off:

- **Apple's commission: 30%.** The Small Business Program can lower it to 15%, but that depends on enrollment and staying under its revenue limit. A price that only works at 15% breaks the day that changes, so I price at 30%.
- **A 10% buffer for payment handling and fees.** In many countries the App Store price also includes VAT or sales tax, which comes off before you're paid. The buffer keeps you from discovering that in your first payout.
- **What's left: 60%.** So `keep = 0.6`.

## Step 3: Use the profit formula

```text
profit at full use = keep × price − cost_per_credit × credits
                   = 0.6 × price − 0.025 × credits
```

Run it on every pass you sell. The old 7-Day pass: `0.6 × 9 − 0.025 × 300 = 5.40 − 7.50 = −2.10`. The fix is either a higher price or fewer credits. Hoping people don't use their credits is not a fix.

## Step 4: Turn it into credits per dollar

The formula gives a rule you can check at a glance. Set profit to a target share `m` of the price and solve for credits:

```text
credits = (keep − m) × price ÷ cost_per_credit

break-even (m = 0):    0.6 ÷ 0.025        = 24 credits per $
30% profit (m = 0.3):  (0.6 − 0.3) ÷ 0.025 = 12 credits per $
```

The old passes gave 33 (7-Day), 21 (30-Day) and 20 (Lifetime) credits per dollar. Anything above 24 loses money at full use, and anything near 20 barely makes any.

![Chart: profit per pass as the buyer uses more credits. The old 7-Day pass starts at $5.40 profit and falls below zero at 216 credits, ending at -$2.10 at 300 credits. The old 30-Day pass falls from $8.40 to $0.90. The new 7-Day pass falls from $5.99 to $2.99 at 120 credits and never goes negative. A rule-of-thumb box says keep 60% of the price, 24 credits per dollar is break-even and 12 credits per dollar is about 30% profit at full use.](https://cdn.prosamik.com/blogs/price-in-app-credit-passes-apple-cut/profit-vs-credits-used-20261201.webp)

## Step 5: Build the new price table

At about 12 credits per dollar, these are the passes I shipped:

| Pass (after) | Price | Credits | AI cost if all used | I keep (60%) | Profit at full use |
|---|---|---|---|---|---|
| 7-Day | $9.99 | 120 | $3.00 | $5.99 | $2.99 (30%) |
| 15-Day | $19.99 | 240 | $6.00 | $11.99 | $5.99 (30%) |
| 30-Day | $29.99 | 360 | $9.00 | $17.99 | $8.99 (30%) |
| Lifetime | $99.99 | 1,000 | $25.00 | $59.99 | $34.99 (35%) |

Some choices behind it:

- **Credits scale with time.** Longer passes give more credits, so the 30-Day pass is no longer the same deal as the 7-Day one.
- **The Day pass went.** It made money, but four passes are easier to choose from than five. It was never submitted for review, so I could delete it from App Store Connect instead of just removing it from sale.
- **Lifetime gets fewer credits per dollar (10).** Its credits never expire and access never ends, so it carries more long-term cost than the timed passes.
- **Prices end in .99.** They map onto App Store price points cleanly.

Before I settled on this, the agent ran several combinations through the formula ($17.99 with 300 credits came out at 18%, $29.99 with 550 at 14%). It's worth scripting, because a table of ten options is faster to judge than one guess at a time.

## Step 6: Compare with your web prices

On the web there's no Apple commission, so the same credits can cost the buyer less. My website plans, before payment-provider fees:

| Web plan | Price | Credits | Credits per $ | AI cost if all used | Margin |
|---|---|---|---|---|---|
| Creator | $29 / month | 600 | 20.7 | $15.00 | 48% |
| Pro | $49 / month | 1,050 | 21.4 | $26.25 | 46% |
| Business | $89 / month | 2,000 | 22.5 | $50.00 | 44% |
| Credit pack | $29.99 | 1,000 | 33.3 | $25.00 | **17% (thin)** |

Two lessons came out of this table. In-app passes should give fewer credits per dollar than the web, because 40% of the price never reaches you. And a credit pack that looked generous turned out thin even without Apple's cut, so run the formula on web prices too.

## Step 7: Decide what to do with an older app

The same credits are sold in my second app, Viral Captions, and its 7-Day pass has the same loss at full use. I chose to leave its prices alone for now; its passes are approved and live, and changing them is a separate decision from launching the new app.

Because the credit amount is set per product (see [the RevenueCat virtual currency guide](/blogs/revenuecat-virtual-currency-shared-credits)), the new app could get its own amounts without touching the old one. If you do the same, write down which app still carries the old numbers so it doesn't get forgotten.

## Step 8: Write the rule down

I keep the rule, both price tables and a who-does-what checklist in a `LAUNCH_PLAN.md` in the app's repo, and the agent saved the rule to its memory so it uses 30% plus 10% from then on. The next time someone (or something) proposes a price, it gets checked against the same formula.

```text
Pricing rule (in-app):
- 1 credit costs us about $0.025
- Apple takes 30%, set aside 10% for fees: we keep 60%
- profit at full use = 0.6 × price − 0.025 × credits
- target: about 12 credits per dollar (~30% profit at full use)
```

## What went wrong first

| Symptom | Cause | Fix |
|---|---|---|
| The 7-Day pass looked about break-even (2% margin) | The first calculation assumed Apple keeps 15% | Price at 30% plus a 10% buffer; the same pass is a $2.10 loss |
| The 7-Day and 30-Day passes both gave 300 credits | Credits were set per pass type, not per day | Scale credits with duration (120, 240, 360) |
| The first suggestion was "$12 for 300 credits" for the 15-Day pass | The agent didn't know the cost per credit yet | Give the cost per credit before asking for prices |
| A 1,000-credit web pack made only 17% | At 33 credits per dollar it leaves little room even without Apple's cut | Marked as thin in the plan; run the formula on every product, not just new ones |

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| Revenue looks fine but AI spend grows faster | Heavy users use every credit, light users buy less often | Price for full use; check profit per buyer, not per sale |
| Payouts are lower than 70% of sales | Taxes and VAT are taken before Apple pays you | Keep the 10% buffer or raise it for your markets |
| A pass is cheaper per credit than your web plan | iOS prices copied from the web | Give fewer credits per dollar in-app |
| A price change doesn't show in the app | App Store price changes and caches take time | Check the price in App Store Connect and in your paywall's product list |

## Security

- **Don't put cost numbers in the app.** Credit amounts and prices belong on the server and in App Store Connect; the app only shows what the server says.
- **Keep credits on the server.** The balance and what each action costs should be decided server-side, so a modified app can't grant itself credits.
- **Review pricing changes like code.** A wrong number in a product configuration is a real loss on every sale until someone notices.

## If you use an AI agent for this

- **Give it the cost per credit and the commission up front.** My agent's first proposal was wrong only because it didn't have those two numbers.
- **Ask for the table, not a single price.** A script that prints profit and margin for ten options lets you choose with the trade-offs visible.
- **Approve prices yourself.** Let the agent propose and then apply changes in App Store Connect or RevenueCat only after you say yes. Mine asked before changing anything.
- **Never paste store API keys into the chat.** Give the agent scoped keys through its configuration.

```text
Price my in-app credit passes. One AI credit costs me $<cost>. Assume Apple takes 30% and set aside 10% for fees, so I keep 60%.
1. List every product I sell (in-app and web) with price and credits, from <where they are defined>.
2. For each, print: AI cost if all credits are used, what I keep, profit at full use and margin.
3. Flag any product under <target>% margin at full use.
4. Propose new prices and credits at about <target>% margin, priced at .99 points, credits scaling with duration.
Don't change any product or price. Report a table and wait for my OK.
```

## FAQ

### How much does Apple take from in-app purchases?

Apple's standard commission is 30%. Developers in the Small Business Program can pay 15%, but that depends on enrollment and revenue. For pricing, assume 30% unless you're sure the lower rate will hold.

### Should I price AI credits for average use or full use?

Full use. Price so each pass still makes a profit if every credit is spent. Average use is lower, so real profit ends up higher, and heavy users can never put you underwater.

### How many credits per dollar should an in-app pass give?

With 60% kept and $0.025 per credit, 24 credits per dollar is break-even and about 12 credits per dollar gives roughly 30% profit at full use. Work out your own with `(keep − margin) ÷ cost per credit`.

### Should in-app prices be higher than web prices?

Yes, per credit. In-app sales lose 30% to Apple plus fees, so the same price buys fewer credits in the app than on the web. My web plans give about 21 credits per dollar; my in-app passes give about 12.

### Should I change prices in an older app at the same time?

Not necessarily. If credit amounts are set per product, the new app can have new prices while the old one keeps its own. Treat the older app as a separate decision and note what's still on old numbers.

### Is the 10% fee buffer necessary?

It's my choice, not Apple's rule. Taxes, refunds and payment handling all come off before you're paid, and a buffer keeps pricing from depending on a best case.

## Next steps

For how these passes become one credit balance across two apps and the web, read [How to share one credit balance across two iOS apps and the web with RevenueCat virtual currency](/blogs/revenuecat-virtual-currency-shared-credits). For the app the passes belong to, see [How to build a video editor app for iPhone](/blogs/build-video-editor-app-iphone-swiftui), and for when users bring their own AI key instead of buying credits, [the BYOK OpenRouter guide](/blogs/byok-openrouter-ai-agent-ios-app). The passes themselves are sold in [Subclip](subclip:inline-pricing-passes)'s AI Video Editor.

To see whether a guide like this ranks and gets cited in AI answers, [Rankizz](rankizz:inline-guide-tracking) tracks keywords and AI-search citations.
