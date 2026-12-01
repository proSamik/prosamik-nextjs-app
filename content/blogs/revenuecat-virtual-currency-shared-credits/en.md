---
title: How to Share One Credit Balance Across Two iOS Apps and the Web with RevenueCat Virtual Currency
seoTitle: How to Share Credits Across iOS Apps with RevenueCat
description: Share one credit balance across two iOS apps and a website with RevenueCat virtual currency: one project, per-app grants, a webhook mapping, rc CLI fixes.
category: Apple App Store
publishedAt: 2026-12-01T02:12:45+05:30
updatedAt: 2026-12-01T03:20:33+05:30
order: 94
readTime: 15 min
primaryKeyword: revenuecat virtual currency
keywords: [revenuecat virtual currency, revenuecat cli, share credits across apps, revenuecat multiple apps one project, revenuecat webhook credits, virtual_currency_transaction webhook, revenuecat product grants, revenuecat test store]
related: [price-in-app-credit-passes-apple-cut, revenuecat-mcp-server-setup-paywalls-swiftui, revenuecat-tutorial-for-ios-dashboard-setup, build-video-editor-app-iphone-swiftui]
subclipBlurb: Subclip's AI Video Editor and Viral Captions share one RevenueCat project this way, so credits bought in either iPhone app or on the website land in the same Subclip account.
rankizzBlurb: Rankizz tracks how developer guides like this one rank and get cited by AI search, with a web app, REST API and MCP.
---

After this guide, two iPhone apps and a website sell credits into one account balance. A pass bought in app A, a pass bought in app B and a plan bought on the web all add to the same credits, and the user can spend them anywhere they sign in. Each app can still give its own amount for the same kind of pass.

It's for developers with more than one app on one account system who sell consumable passes or credit packs through RevenueCat. You need a RevenueCat project, products in App Store Connect, a server with user accounts and a webhook endpoint, and ideally the `rc` CLI. This is the setup behind AI Video Editor by Subclip and Viral Captions.

![Diagram: iPhone app A and iPhone app B both send purchases to one RevenueCat project that holds both App Store apps plus a Test Store, the products, packages, offering, a premium entitlement and the virtual currencies WEEK_CREDITS, HALF_CREDITS, MONTH_CREDITS and LIFE_CREDITS with product grants (100 units = 1 credit). RevenueCat calls the server's webhook, which checks the Authorization header, handles VIRTUAL_CURRENCY_TRANSACTION events from in-app purchases, requires the product-to-currency mapping to match, records the pass window and grants credits once per event ID into one account balance. The website's own checkout writes the same account, and the apps read the balance from GET /billing/access.](https://cdn.prosamik.com/blogs/revenuecat-virtual-currency-shared-credits/shared-credits-architecture-20261201b.webp)

## Why one project for both apps

When I added the second iPhone app, my agent put it into the existing RevenueCat project, next to the first app. Later I noticed and asked why no new project had been created, and whether to make one. Its answer convinced me to keep one:

- **One credit balance.** Whatever someone buys in either app lands on their one account, and they can sign in to either app and use it.
- **Nothing to rebuild.** The webhook that turns purchases into credits already covered both apps, and so did the entitlement, the offering and the customer list.
- **One dashboard.** Revenue for both apps in one place, still filterable by app.
- **Less to maintain.** One place to change products, grants and webhook settings.

Two projects would mean copying every product, entitlement and offering, adding a second webhook, and changing the server to accept it. Until that was deployed, purchases in the new app wouldn't become credits. Separate projects make sense when apps have separate accounts or billing. Mine don't.

The only thing I'd change is the name: the project was still called after the first app.

## Quick answer

1. Put every app that shares accounts into **one RevenueCat project**, and use your account ID as the RevenueCat app user ID in every app.
2. Create a **virtual currency per pass length** (for example a 7-day, 15-day, 30-day and lifetime currency). Store amounts in hundredths (100 units = 1 credit) so fractional costs work.
3. Give each currency **product grants**: one grant per group of products that should get the same amount. Two apps can sell "the 7-day pass" with different credit amounts in the same currency.
4. Point the project's **webhook** at your server. Handle `VIRTUAL_CURRENCY_TRANSACTION` events from in-app purchases, check a product-to-currency mapping, and grant credits once per event ID.
5. **Add every new product ID to the server mapping** before you ship. A purchase whose product isn't mapped does nothing.
6. Test with RevenueCat's **Test Store** in debug builds, and keep a launch argument that forces the real App Store sandbox.

## What I ran this on

| Item | Value |
|---|---|
| Apps | Two iPhone apps (SwiftUI) plus a Test Store app, in one RevenueCat project |
| Pass types | Consumable 7-Day, 15-Day, 30-Day; non-consumable Lifetime |
| Credits | Virtual currencies `WEEK_CREDITS`, `HALF_CREDITS`, `MONTH_CREDITS`, `LIFE_CREDITS` (plus a retired day pass currency) |
| Server | Next.js with Better Auth, Postgres, a RevenueCat webhook route |
| Tooling | `rc` CLI (RevenueCat's command line) driven by Claude Code |
| Placeholders | `<project-id>`, `prod_<id>`, `pkg_<id>`, `app.example.editor` |

## Step 1: Use the same app user ID everywhere

Configure RevenueCat with your own account ID, not an anonymous one, in every app. Then every purchase belongs to the account, whichever app made it.

```swift
// After sign-in. The public SDK key is the only key in the app.
Purchases.configure(withAPIKey: publicSDKKey, appUserID: account.id)
Purchases.shared.attribution.setAttributes(["app": "editor-ios"])
```

You should see the customer in RevenueCat under your account ID after the first purchase. If you see `$RCAnonymousID:...`, the purchase happened before sign-in. My server ignores anonymous IDs, so require sign-in before showing the paywall.

## Step 2: Create one currency per pass length

A virtual currency is a balance RevenueCat keeps per customer, filled by **product grants**: "when product X is bought, add N units". I made one currency per pass length, because the server reads the currency code to know how long the pass lasts:

```ts
const PASS_DURATION_MS = {
  WEEK_CREDITS: 7 * DAY,
  HALF_CREDITS: 15 * DAY,
  MONTH_CREDITS: 30 * DAY,
}; // LIFE_CREDITS never expires
```

When I added a 15-Day pass, that meant a new currency, created with the CLI's raw API command:

```bash
rc api POST /projects/<project-id>/virtual_currencies --body '{
  "code": "HALF_CREDITS",
  "name": "15-Day Pass Credits",
  "description": "15-Day Pass credits in hundredths; 100 units equals one displayed credit.",
  "product_grants": [
    { "product_ids": ["prod_<editor-15day>", "prod_<test-15day>"], "amount": 18000, "expire_at_cycle_end": false }
  ]
}'
```

You should get the currency back as JSON with `"state":"active"`. `18000` units is 180 credits.

## Step 3: Give each app its own amount with separate grants

After [repricing the passes](/blogs/price-in-app-credit-passes-apple-cut), the new app's 7-Day pass gives 90 credits while the older app's still gives 250 (example amounts, not my real ones). Both are "7-day pass credits", so both stay in `WEEK_CREDITS`, as two grants:

![Diagram with example amounts: four currencies with their product grants. WEEK_CREDITS has app A's 7-Day and test product at 25000 units (250 credits) and app B's 7-Day at 9000 (90 credits). HALF_CREDITS, new for the 15-Day pass, has app B's 15-Day and test product at 18000 (180 credits). MONTH_CREDITS has app A's 30-Day and test product at 25000 (250 credits) and app B's 30-Day at 27000 (270 credits). LIFE_CREDITS has both apps' Lifetime and the test product at 120000 (1,200 credits). The currency code tells the server how long the pass lasts; the grant tells RevenueCat how many credits. A new pass length gets a new currency; a different amount for one app gets a new grant in the same currency.](https://cdn.prosamik.com/blogs/revenuecat-virtual-currency-shared-credits/product-grants-per-app-20261201b.webp)

```bash
rc api POST /projects/<project-id>/virtual_currencies/WEEK_CREDITS --body '{
  "product_grants": [
    { "product_ids": ["prod_<appA-7day>", "prod_<test-7day>"], "amount": 25000, "expire_at_cycle_end": false },
    { "product_ids": ["prod_<appB-7day>"], "amount": 9000, "expire_at_cycle_end": false }
  ]
}'
```

**The update replaces the whole grant list.** Read the current grants first (`rc api GET /projects/<project-id>/virtual_currencies`), add your change, and send everything back. If you send only the new grant, the other app's products stop granting credits.

The rule I ended up with: a new pass **length** gets a new currency; a different **amount** for one app gets a new grant inside the same currency.

## Step 4: Wire products, packages and the entitlement

Each product also needs to be in a package of the offering the app shows, and attached to the entitlement. With `rc` that's a few commands:

```bash
P=<project-id>
rc products create --project-id $P --store-id app.example.editor.15daypass \
  --type consumable --app-id <app-B-id> --display-name "15-Day Pass" --json --no-input
rc packages create <offering-id> --project-id $P --lookup-key '$rc_custom_15_day_pass' \
  --display-name "15-Day Pass" --json --no-input
rc packages attach <package-id> prod_<editor-15day> prod_<test-15day> --project-id $P --json --no-input
rc entitlements attach <entitlement-id> prod_<editor-15day> prod_<test-15day> --project-id $P --json --no-input
```

To drop a product from one app without deleting the package other apps use, detach it: `rc packages detach <package-id> prod_<old-day-pass> --project-id $P`. That's how the new app lost its Day pass while the older app kept selling its own.

## Step 5: Turn webhook events into credits on your server

In RevenueCat, add a webhook to your server with an authorization header value. The server checks it, ignores everything except purchases, and only trusts a grant when the product maps to the same currency:

```ts
if (!authorized(request)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
const event = payload.event;
if (event.type !== "VIRTUAL_CURRENCY_TRANSACTION" || event.source !== "in_app_purchase") {
  return NextResponse.json({ received: true, ignored: true });
}
for (const adj of event.adjustments ?? []) {
  const code = adj.currency?.code;
  if (adj.amount > 0 && passCurrencyForProduct(event.product_id) === code) {
    await recordPassPurchase({ eventId: `${event.id}:${code}`, userId, currencyCode: code, productId: event.product_id });
  }
}
// then grant adj.amount / 100 credits, keyed on `${event.id}:${code}` so a retry can't double-grant
```

A few details that matter:

- **Compare the secret in constant time** (`timingSafeEqual`), and reject a missing header.
- **Ignore expirations.** Credits in my apps roll over, so only `source: in_app_purchase` adds access and credits.
- **Handle refunds.** A refund arrives as a `CANCELLATION` with reason `CUSTOMER_SUPPORT` plus a negative currency adjustment. Expire the pass for that transaction instead of deleting the row, so a replayed purchase event can't record it again.
- **Make every write idempotent** on the event ID. RevenueCat retries failed deliveries.

The mapping is a plain list of product IDs (both RevenueCat's `prod_` IDs and store identifiers) to currency codes:

```ts
const PASS_PRODUCTS: ReadonlyArray<readonly [string, PassCurrency]> = [
  ["prod_<appB-7day>", "WEEK_CREDITS"],
  ["app.example.editor.7daypass", "WEEK_CREDITS"],
  ["prod_<appB-15day>", "HALF_CREDITS"],
  ["app.example.editor.15daypass", "HALF_CREDITS"],
  // ... every product in every app, plus Test Store products
];
```

As a safety net, the server also reconciles: on a balance check (at most every five minutes per user) it lists the customer's purchases with the RevenueCat REST API and records any it missed. It still needs the mapping, so it doesn't save you from Step 6.

## Step 6: Add the new products to the mapping before you ship

This is the mistake I actually made. After creating the new app's products and grants, the agent told me "the server's product-to-pass list needs the new iPhone product IDs, that goes into the same change you'll deploy". It listed the lines, and never added them.

I deployed the server the next day, and a check after the deploy showed the new app's product IDs still weren't in the mapping file. The agent had written them in its report, not in the code. I told it to make the change. Until then, a pass bought in the new app would have charged the user, RevenueCat would have granted the currency, and my server would have ignored it, because the product wasn't in the list. The fix was eight lines in the mapping file, then a deploy.

Since then, my checklist for any new product is:

1. Product in App Store Connect.
2. Product in RevenueCat, in a package and on the entitlement.
3. Product in a currency grant with the right amount.
4. **Product ID and store identifier in the server mapping, deployed.**
5. A sandbox purchase that shows the credits arriving.

## Step 7: Test with the Test Store, then the sandbox

RevenueCat's Test Store lets you test purchases without App Store Connect: a purchase dialog, nothing charged. Debug builds use the Test Store key and release builds the App Store key, with a launch argument to force the real sandbox in debug:

```swift
private static var apiKey: String {
    #if DEBUG
    if !ProcessInfo.processInfo.arguments.contains("-appStoreSandbox") { return testStorePublicKey }
    #endif
    return appStorePublicKey
}
```

Test Store products are separate products, so they need their own grants and their own lines in the server mapping (that's why the diagrams list "test product" in each grant). After a purchase, re-read the balance from your server a few times, because the webhook lands a moment later.

## What went wrong first

| Symptom | Cause | Fix |
|---|---|---|
| `http_error: upstream returned a non-JSON HTTP 405 response (Method Not Allowed)` | Updating a currency with `rc api PATCH` | Send `POST` to the same currency path |
| JSON parse errors, then `rc api --help` | Used `--data` for the request body | `rc api` takes `--body` (a JSON string, `@file` or `@-` for stdin) |
| `parameter_error: '' is too short` | In zsh, `set -- $pair` doesn't split a string into words, so the package ID was empty | Use `set -- ${=pair}` in zsh, or a bash array |
| `unknown flag: --product-id` | Guessed a flag for `rc packages attach` | IDs are positional: `rc packages attach <package-id> <product-id>...` |
| `requires at least 2 arg(s), only received 1` | The same zsh word-splitting problem | `${=pair}` again |
| A pass bought in the new app would add no credits | Product IDs were listed in a report but never added to the server mapping, and the deploy went out without them | Add them, deploy again, and test one sandbox purchase |
| "Why is there no new project?" | The second app was added to the first app's project on purpose | Keep one project for one account system; rename it if the name is confusing |

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| Purchase succeeds, no credits | Product not in a currency grant | Check `rc api GET /projects/<project-id>/virtual_currencies` for the product ID |
| Credits granted in RevenueCat, not on your server | Product not in the server mapping, or webhook auth failed | Check the mapping and the webhook delivery log in RevenueCat |
| Webhook returns 500 "did not map to a user" | Purchase made under an anonymous app user ID | Configure RevenueCat with the account ID after sign-in |
| The other app's pass stopped granting | A currency update replaced its grant list | Re-send the full grant list, including every app's products |
| Credits doubled | Retried webhook processed twice | Key every write on the event ID plus currency |
| Debug purchases never reach App Store sandbox | Debug builds use the Test Store key | Launch with `-appStoreSandbox` (or your equivalent) |

## Security

- **Ship only public SDK keys.** The app holds RevenueCat's public key; the REST API secret and webhook secret live on the server. See [keeping secrets out of an iOS app](/blogs/keep-secrets-out-of-ios-app-ai-coding-agents).
- **Authenticate the webhook.** Check the authorization header in constant time and return 401 without it.
- **Trust the mapping, not the event alone.** Only grant a pass when the product maps to the same currency the event adjusted.
- **Keep credits server-side.** The app reads the balance from your server and never decides it.
- **Scope the CLI.** Use a RevenueCat key limited to the project the agent is working on.

## If you use an AI agent for this

- **Have it read state first.** List products, packages and currencies before changing anything, and print the full grant list it intends to send.
- **Make it show destructive commands.** Detaching products, deleting packages or replacing grants should be shown and approved first.
- **Ask it to edit the mapping, not describe it.** "Add these lines" and "show me the diff" beats "these lines need adding".
- **Never paste RevenueCat secret keys into the chat.** Log the CLI in through its own auth flow.

```text
Check my RevenueCat setup for shared credits. Read only; don't change anything.
1. With the rc CLI, list the project's apps, products, packages per offering and virtual currencies with their product grants.
2. For every product in an offering, confirm it is in exactly one currency grant and report the amount in credits (units / 100).
3. Open my server's product-to-currency mapping at <path>. Report every RevenueCat product ID or store identifier that is in a grant but missing from the mapping, and every mapped product whose currency differs from its grant.
4. Report anything sold under an anonymous app user ID if the API shows it.
Report each step as OK or the exact problem. Don't change anything else.
```

## FAQ

### Can two iOS apps share one RevenueCat project?

Yes. Add both App Store apps to one project and use the same app user ID (your account ID) in both. Purchases from either app then belong to the same customer.

### Should I use one RevenueCat project or two for multiple apps?

One, if the apps share accounts and credits. Two only if they have separate accounts or billing, because two projects mean duplicated products, entitlements, offerings and a second webhook.

### Can the same virtual currency give different amounts per app?

Yes. A currency has a list of product grants, each with its own product IDs and amount. Put each app's products in their own grant.

### How do I update a virtual currency with the rc CLI?

Use `rc api POST /projects/<project-id>/virtual_currencies/<CODE> --body '<json>'`. `PATCH` returned 405 for me. The body's `product_grants` replaces the existing list, so include every grant.

### Why didn't a purchase add credits?

Usually because the product isn't in a currency grant, or isn't in your server's product mapping. Check both, then check the webhook delivery log in RevenueCat.

### What is the RevenueCat Test Store?

A RevenueCat store for testing purchases without App Store Connect: you get a purchase dialog and nothing is charged. It uses its own key and its own products, which need their own grants and mapping entries.

### Should credits live in RevenueCat or on my server?

The balance can live in RevenueCat's virtual currency, but your server should decide what a purchase grants and what an action costs. My server records each pass and mirrors the credits, so the web and both apps read one number from it.

## Next steps

To decide how many credits each pass should give, read [How to price in-app credit passes so you don't lose money](/blogs/price-in-app-credit-passes-apple-cut). To create the in-app purchases themselves, see [setting up an app in App Store Connect when the API won't let you](/blogs/app-store-connect-api-iap-territories-browser-fallback). For the RevenueCat basics, see the [RevenueCat dashboard setup tutorial](/blogs/revenuecat-tutorial-for-ios-dashboard-setup) and [the RevenueCat MCP server guide](/blogs/revenuecat-mcp-server-setup-paywalls-swiftui). The apps using this setup are part of [Subclip](subclip:inline-shared-credits).

To see whether a guide like this ranks and gets cited in AI answers, [Rankizz](rankizz:inline-guide-tracking) tracks keywords and AI-search citations.
