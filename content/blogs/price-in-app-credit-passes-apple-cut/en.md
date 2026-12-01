---
title: How to Price In-App Credit Passes So You Don't Lose Money (Apple's 30% Cut, Fees and AI Cost)
seoTitle: How to Price In-App Credit Passes Without Losing Money
description: Price iOS credit passes for an AI app: Apple's 30% cut, a 10% fee buffer, cost per credit, the profit formula, credits per dollar and a worked repricing.
category: Apple App Store
publishedAt: 2026-12-01T02:12:22+05:30
updatedAt: 2026-12-01T03:30:02+05:30
order: 93
readTime: 13 min
primaryKeyword: how to price in-app purchases
keywords: [how to price in-app purchases, ai app pricing apple cut, in-app credits pricing, app store commission 30 percent pricing, credit pack pricing formula, consumable pass pricing ios, ai credits cost per user, price for full usage]
related: [build-video-editor-app-iphone-swiftui, revenuecat-virtual-currency-shared-credits, launch-mobile-app-with-payments-revenuecat, byok-openrouter-ai-agent-ios-app]
subclipBlurb: Subclip's AI Video Editor sells day-based credit passes priced with this method, and every credit works across its iPhone apps and the website.
rankizzBlurb: Rankizz tracks how pricing and monetization guides like this one rank and get cited by AI search, with a web app, REST API and MCP.
---

After this guide, you can price in-app passes or credit packs for an AI app so that each sale still makes money even if the buyer uses every credit. You'll have one formula, a credits-per-dollar rule you can apply in your head, and a worked example of a pass that loses money at full use and how to fix it.

It's for indie developers who sell AI usage inside an iPhone app (consumable passes, credit packs or "days of access with N credits"). You need two numbers: what one credit costs you to serve, and what share of the App Store price you actually keep.

**All prices, credit amounts and costs in this post are an illustrative example with round numbers, not my real prices.** The method is the same with your own numbers.

![Diagram with illustrative numbers: where a pass price goes if every credit is used. A Starter pass at $6 with 250 credits splits into Apple's 30% ($1.80), 10% fees ($0.60) and $5.00 of AI cost, which runs past the $6 price line for a $1.40 loss. A fixed 7-Day pass at $5.99 with 90 credits splits into Apple $1.80, fees $0.60, AI cost $1.80 and $1.79 profit. Profit = 0.6 x price - $0.02 x credits.](https://cdn.prosamik.com/blogs/price-in-app-credit-passes-apple-cut/pass-price-breakdown-20261201b.webp)

## Why I had to reprice

I was adding a 15-Day pass to the AI Video Editor by Subclip and asked my coding agent what it should cost. Before suggesting a price, it listed what every existing pass and web plan gave. Then I told it the one number that mattered: what an AI credit costs me to serve. In this post I'll use a round example of **$0.02 per credit**.

The first answer still assumed Apple keeps 15% (the Small Business Program rate). I corrected that: price as if Apple takes **30%**, and set aside another **10%** for payment handling and other fees. Here is the same kind of problem I found, shown with example passes:

| Pass (before, example) | Price | Credits | AI cost if all used | I keep (60%) | Profit at full use |
|---|---|---|---|---|---|
| Day | $3 | 40 | $0.80 | $1.80 | $1.00 (33%) |
| Starter (7-Day) | $6 | 250 | $5.00 | $3.60 | **-$1.40 (loss)** |
| 30-Day | $12 | 250 | $5.00 | $7.20 | $2.20 (18%) |
| Lifetime | $50 | 1,200 | $24.00 | $30.00 | $6.00 (12%) |

The Starter pass loses money for every buyer who uses all 250 credits. It also gives the same 250 credits as the 30-Day pass for $6 less, so the best deal in the app is the one that loses money.

## Quick answer

1. Find your cost per credit (model spend per credit, averaged over what credits buy). The example uses $0.02.
2. Decide what you keep: price minus Apple's commission minus a fee buffer. I use 60% (30% Apple, 10% fees).
3. Profit at full use = `keep × price − cost_per_credit × credits`. In the example: `0.6 × price − 0.02 × credits`.
4. Break-even is `keep ÷ cost_per_credit` credits per dollar. At 0.6 and $0.02 that's **30 credits per dollar**.
5. For a target margin `m`, give `(keep − m) ÷ cost_per_credit` credits per dollar. For 30% profit that's **15 credits per dollar**.
6. Price for full use, not average use. Most buyers won't use everything; that's your upside, not your plan.

## What I ran this on

| Item | Value |
|---|---|
| App | AI Video Editor by Subclip (iPhone), passes sold through RevenueCat |
| Pass type | Consumable (7, 15, 30 days) and non-consumable (Lifetime), not subscriptions |
| Cost per credit | $0.02 in this example (measure your own AI spend) |
| Apple's share assumed | 30% |
| Fee buffer | 10% |
| Second app | Same credit system, prices left unchanged |
| Web plans | Sold on the website through a separate checkout, no Apple commission |

## Step 1: Work out your cost per credit

A credit is your unit of AI spend. Write down what one credit costs you in model and render fees, averaged across what people spend credits on. If some actions are far more expensive per credit than others, either charge them more credits or use the expensive one as your number.

The example uses $0.02 per credit. Every number below depends on it, so if you're unsure, round up.

## Step 2: Decide what you actually keep

You don't receive the price the buyer sees. I take three things off:

- **Apple's commission: 30%.** The Small Business Program can lower it to 15%, but that depends on enrollment and staying under its revenue limit. A price that only works at 15% breaks the day that changes, so I price at 30%.
- **A 10% buffer for payment handling and fees.** On top of that, in many countries the App Store price includes VAT or sales tax, usually 15% to 30% depending on the country and around 20% on average, and it comes off before you're paid. Always plan for it, or you'll discover it in your first payout.
- **What's left: 60%.** So `keep = 0.6`.

Tax is separate from the 10% buffer, so budget for it on top. That's one reason to aim for about 30% profit at full use rather than just breaking even: in the example below, the fixed passes still make about 20% at full use after roughly 20% tax comes off the price.

## Step 3: Use the profit formula

```text
profit at full use = keep × price − cost_per_credit × credits
                   = 0.6 × price − 0.02 × credits
```

Run it on every pass you sell. The example Starter pass: `0.6 × 6 − 0.02 × 250 = 3.60 − 5.00 = −1.40`. The fix is either a higher price or fewer credits. Hoping people don't use their credits is not a fix.

## Step 4: Turn it into credits per dollar

The formula gives a rule you can check at a glance. Set profit to a target share `m` of the price and solve for credits:

```text
credits = (keep − m) × price ÷ cost_per_credit

break-even (m = 0):    0.6 ÷ 0.02        = 30 credits per $
30% profit (m = 0.3):  (0.6 − 0.3) ÷ 0.02 = 15 credits per $
```

The example passes gave about 42 (Starter), 21 (30-Day) and 24 (Lifetime) credits per dollar. Anything above 30 loses money at full use, and anything near 25 barely makes any.

![Chart with illustrative numbers: profit per pass as the buyer uses more credits. The Starter pass starts at $3.60 profit and falls below zero at 180 credits, ending at -$1.40 at 250 credits. The old 30-Day pass falls from $7.20 to $2.20. The fixed 7-Day pass falls from $3.59 to $1.79 at 90 credits and never goes negative. A rule-of-thumb box says keep 60% of the price; at $0.02 a credit, 30 credits per dollar is break-even and 15 credits per dollar is about 30% profit at full use.](https://cdn.prosamik.com/blogs/price-in-app-credit-passes-apple-cut/profit-vs-credits-used-20261201b.webp)

## Step 5: Build the new price table

At about 15 credits per dollar, the example passes become:

| Pass (after, example) | Price | Credits | AI cost if all used | I keep (60%) | Profit at full use |
|---|---|---|---|---|---|
| 7-Day | $5.99 | 90 | $1.80 | $3.59 | $1.79 (30%) |
| 15-Day | $11.99 | 180 | $3.60 | $7.19 | $3.59 (30%) |
| 30-Day | $17.99 | 270 | $5.40 | $10.79 | $5.39 (30%) |
| Lifetime | $84.99 | 1,200 | $24.00 | $50.99 | $26.99 (32%) |

Some choices behind it:

- **Credits scale with time.** Longer passes give more credits, so the 30-Day pass is no longer the same deal as the 7-Day one.
- **The Day pass went.** It made money, but four passes are easier to choose from than five. It was never submitted for review, so I could delete it from App Store Connect instead of just removing it from sale.
- **Lifetime gets fewer credits per dollar (14.1).** Its credits never expire and access never ends, so it carries more long-term cost than the timed passes.
- **Prices end in .99.** They map onto App Store price points cleanly.

Before settling, run several combinations through the formula (in the example, $11.99 with 250 credits comes out at 18%, $17.99 with 400 at 16%). It's worth scripting, because a table of ten options is faster to judge than one guess at a time.

## Step 6: Compare with your web prices

On the web there's no Apple commission, so the same credits can cost the buyer less. Example web plans, before payment-provider fees:

| Web plan (example) | Price | Credits | Credits per $ | AI cost if all used | Margin |
|---|---|---|---|---|---|
| Creator | $20 / month | 500 | 25 | $10.00 | 50% |
| Pro | $40 / month | 900 | 22.5 | $18.00 | 55% |
| Business | $80 / month | 2,200 | 27.5 | $44.00 | 45% |
| Credit pack | $20 | 800 | 40 | $16.00 | **20% (thin)** |

Two lessons come out of a table like this. In-app passes should give fewer credits per dollar than the web, because 40% of the price never reaches you. And a credit pack that looks generous can turn out thin even without Apple's cut, so run the formula on web prices too.

## Step 7: Decide what to do with an older app

The same credits are sold in my second app, and one of its passes had the same kind of loss at full use. I chose to leave its prices alone for now; its passes are approved and live, and changing them is a separate decision from launching the new app.

Because the credit amount is set per product (see [the RevenueCat virtual currency guide](/blogs/revenuecat-virtual-currency-shared-credits)), the new app could get its own amounts without touching the old one. If you do the same, write down which app still carries the old numbers so it doesn't get forgotten.

## Step 8: Write the rule down

I keep the rule, both price tables and a who-does-what checklist in a `LAUNCH_PLAN.md` in the app's repo, and the agent saved the rule to its memory so it uses 30% plus 10% from then on. The next time someone (or something) proposes a price, it gets checked against the same formula. With the example numbers:

```text
Pricing rule (in-app):
- 1 credit costs us about $0.02
- Apple takes 30%, set aside 10% for fees: we keep 60%
- VAT or sales tax (about 20% on average) comes off on top: keep margin for it
- profit at full use = 0.6 × price − 0.02 × credits
- target: about 15 credits per dollar (~30% profit at full use)
```

## What went wrong first

| Symptom | Cause | Fix |
|---|---|---|
| The Starter pass looked about break-even (2% margin) | The first calculation assumed Apple keeps 15% | Price at 30% plus a 10% buffer; the same pass is a $1.40 loss |
| The Starter and 30-Day passes both gave 250 credits | Credits were set per pass type, not per day | Scale credits with duration (90, 180, 270) |
| The first suggestion for the 15-Day pass was far too many credits for its price | The agent didn't know the cost per credit yet | Give the cost per credit before asking for prices |
| An 800-credit web pack made only 20% | At 40 credits per dollar it leaves little room even without Apple's cut | Mark it as thin in the plan; run the formula on every product, not just new ones |

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| Revenue looks fine but AI spend grows faster | Heavy users use every credit, light users buy less often | Price for full use; check profit per buyer, not per sale |
| Payouts are lower than 70% of sales | VAT or sales tax (usually 15% to 30%) is taken before Apple pays you | Budget for tax separately from the 10% buffer and keep margin above break-even |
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
Price my in-app credit passes. One AI credit costs me $<cost>. Assume Apple takes 30% and set aside 10% for fees, so I keep 60%. VAT or sales tax comes off on top, so leave margin for it.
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

Work it out with `(keep − margin) ÷ cost per credit`. In this post's example (60% kept, $0.02 per credit), 30 credits per dollar is break-even and about 15 credits per dollar gives roughly 30% profit at full use.

### Should in-app prices be higher than web prices?

Yes, per credit. In-app sales lose 30% to Apple plus fees, so the same price buys fewer credits in the app than on the web. In the example, the web plans give about 25 credits per dollar and the in-app passes about 15.

### Should I change prices in an older app at the same time?

Not necessarily. If credit amounts are set per product, the new app can have new prices while the old one keeps its own. Treat the older app as a separate decision and note what's still on old numbers.

### Is the 10% fee buffer necessary?

It's my choice, not Apple's rule. Refunds and payment handling come off before you're paid, and a buffer keeps pricing from depending on a best case. VAT or sales tax (about 20% on average) is separate, so plan for it as well.

## Next steps

For how these passes become one credit balance across two apps and the web, read [How to share one credit balance across two iOS apps and the web with RevenueCat virtual currency](/blogs/revenuecat-virtual-currency-shared-credits). For the app the passes belong to, see [How to build a video editor app for iPhone](/blogs/build-video-editor-app-iphone-swiftui), and for when users bring their own AI key instead of buying credits, [the BYOK OpenRouter guide](/blogs/byok-openrouter-ai-agent-ios-app). The passes themselves are sold in [Subclip](subclip:inline-pricing-passes)'s AI Video Editor.

To see whether a guide like this ranks and gets cited in AI answers, [Rankizz](rankizz:inline-guide-tracking) tracks keywords and AI-search citations.
