---
title: How to Set Up an App in App Store Connect When the API Won't Let You (IAPs, Territories and the Browser Fallback)
seoTitle: How to Set Up App Store Connect IAPs and Territories via API
description: Create in-app purchases, prices and territories with the App Store Connect API, reprice and delete IAPs, and make the app record the API refuses in the browser.
category: Apple App Store
publishedAt: 2026-12-01
updatedAt: 2026-12-01
order: 104
readTime: 15 min
primaryKeyword: app store connect in-app purchase api
keywords: [app store connect api create app 403, app store connect in-app purchase api, inAppPurchasePriceSchedules, inAppPurchaseAvailabilities, app store connect api territories, exclude china app store connect api, delete in-app purchase app store connect, app store connect review details api, ai agent app store connect]
related: [launch-ios-app-app-store-connect-api-agent, how-to-connect-revenuecat-to-app-store-connect, app-store-review-ai-app-checklist, ai-agent-api-wrapper-script-no-mcp]
subclipBlurb: Subclip's AI Video Editor sells its passes through in-app purchases that an agent created, priced and limited to 174 territories through the App Store Connect API.
rankizzBlurb: Rankizz tracks whether your App Store and API guides rank on Google and get cited by AI search, with a web app, REST API and MCP.
---

This is a follow-up to [How to Automate App Store Connect with the REST API](/blogs/launch-ios-app-app-store-connect-api-agent), which covers the JWT, the key and a read-only script. Here I use the same kind of script to set up a whole new app for release: register the bundle ID, create four in-app purchases with prices in 174 territories, set the listing fields, reprice the passes a day later, and delete one that was never submitted. And I show the parts the API refuses, starting with creating the app itself.

All of this ran on 29 and 30 November 2026 for my iPhone app AI Video Editor, driven by Claude Code with a small Node client. The app hasn't been submitted for review yet, so this covers setup, not what review thinks of it.

## Quick answer

1. Register the bundle ID with `POST /v1/bundleIds`. It comes back with the In-App Purchase capability.
2. Create the app record in the browser. `POST /v1/apps` returns `403 FORBIDDEN_ERROR`: "The resource 'apps' does not allow 'CREATE'".
3. Create each in-app purchase with `POST /v2/inAppPurchases`, then an en-US localization.
4. Price it with one `POST /v1/inAppPurchasePriceSchedules`: USA as the base territory and the price point that matches your price. Apple sets the other territories.
5. Set where it's sold with `POST /v1/inAppPurchaseAvailabilities`, listing every territory except the ones you exclude (I left out China mainland).
6. Do the same for the app with `POST /v2/appAvailabilities`.
7. To reprice, post a new price schedule. To remove an in-app purchase that was never submitted, `DELETE /v2/inAppPurchases/{id}`.

![Diagram: on the left, what the App Store Connect API did with a JWT client: register the bundle ID with the IAP capability, turn on Sign in with Apple, create IAPs with names and descriptions, set the price schedule with USA as base, IAP availability in 174 territories without China, app availability without China, age rating, category, subtitle, privacy URL, content rights, App Review details, repricing three IAPs and adding a fourth, and deleting an unsubmitted IAP. On the right, what needed the browser: creating the app record (POST /v1/apps returns 403), the In-App Purchase key, the Sign in with Apple key and Services ID, the App Privacy answers, and the optional Labels and Markings URL.](https://cdn.prosamik.com/blogs/app-store-connect-api-iap-territories-browser-fallback/asc-api-vs-browser-20261201.webp)

## What's new compared with the first post

The first post stays read-only on purpose. This one is about writes, which need more care:

- **Write calls are long JSON:API bodies.** Prices and territories use `included` resources with temporary IDs like `${p0}`. Easy to get wrong by hand, easy for a script.
- **Some resources can't be created at all.** The app record, keys and App Privacy answers.
- **Writes have to be repeatable.** I ran the same script twice, a day apart, with different prices. It had to update what existed and create what didn't.

## What I ran this on

| Item | Value |
|---|---|
| Client | `asc.mjs`, about 15 lines: signs an ES256 JWT and prints status and body |
| Key | A team API key with write access, `.p8` outside the repo |
| Runner | Node (built-in `crypto` and `fetch`), called from small `.mjs` scripts |
| Browser | My everyday browser, driven through AppleScript after I allowed automation |
| Agent | Claude Code, with every write shown before it ran |
| Placeholders | `app.example.editor`, `<app-id>`, `<iap-id>`, `<key-id>`, `<issuer-id>` |

## Step 1: Use a two-argument client

The whole client is "method, path, optional JSON body" so every call is one line in a terminal or a script:

```js
// node asc.mjs GET /v1/apps   |   node asc.mjs POST /v2/inAppPurchases '{"data":{...}}'
const [method, path, data] = process.argv.slice(2);
const res = await fetch(`https://api.appstoreconnect.apple.com${path}`, {
  method,
  headers: { authorization: `Bearer ${token()}`, 'content-type': 'application/json' },
  body: data,
});
console.log(res.status, await res.text());
```

`token()` is the ES256 JWT from the first post (key ID, issuer ID, `aud: appstoreconnect-v1`, short expiry, `dsaEncoding: 'ieee-p1363'`). The key path and IDs come from the environment, never from the script or the chat.

The scripts that build on it wrap it in a helper that throws on any status of 300 or more, so a failed write stops the run instead of silently continuing:

```js
const api = (m, p, b) => {
  const out = execFileSync('node', ['asc.mjs', m, p, ...(b ? [JSON.stringify(b)] : [])]).toString();
  const status = +out.slice(0, 3);
  if (status >= 300) throw new Error(`${m} ${p} ${out.slice(0, 600)}`);
  return out.slice(4).trim() ? JSON.parse(out.slice(4)) : {};
};
```

## Step 2: Register the bundle ID, then hit the wall

```bash
node asc.mjs POST /v1/bundleIds '{"data":{"type":"bundleIds","attributes":{"identifier":"app.example.editor","name":"My Editor","platform":"IOS"}}}'
```

You should see `201` and a capability list that already contains `IN_APP_PURCHASE`. Other capabilities, such as Sign in with Apple, can be turned on through the API too.

Then the obvious next call:

```bash
node asc.mjs POST /v1/apps '{"data":{"type":"apps","attributes":{"name":"My Editor","primaryLocale":"en-US","sku":"app.example.editor","bundleId":"app.example.editor"}}}'
```

```text
403 {
  "errors" : [ {
    "status" : "403",
    "code" : "FORBIDDEN_ERROR",
    "title" : "The given operation is not allowed",
    "detail" : "The resource 'apps' does not allow 'CREATE'. Allowed operations are: GET_COLLECTION, GET_INSTANCE, UPDATE"
  } ]
}
```

This isn't a permissions problem with your key. The API can read and update apps but not create them. The app record has to be made in App Store Connect's website.

## Step 3: Create the app record in the browser

Click **Apps, +, New App** and fill in platform, name, primary language, bundle ID and SKU. That's the whole job, and doing it by hand takes a minute.

I let the agent do it in my browser, which took longer than a minute:

1. **Posted clicks didn't reach the page.** Synthetic mouse events from the desktop automation tool did nothing in that browser window.
2. **AppleScript can run JavaScript in a tab,** but the first call hung with `AppleEvent timed out (-1712)`. macOS was showing "iTerm wants access to control [the browser]" on my other screen. Nothing worked until I clicked **Allow**.
3. **The App Store Connect tab wasn't in front** the next day; I was using the browser for something else. The agent listed the tabs, found the App Store Connect one, and ran its JavaScript there instead of in my active tab.
4. **React forms ignore plain value assignment.** Setting `input.value` doesn't update the form state. The agent used the native value setter and dispatched an `input` event, then took a screenshot to check the form showed the values before pressing **Create**.

```bash
osascript -e 'tell application "MyBrowser" to execute tab 2 of window 1 javascript "document.title"'
```

```js
function setValue(el, v) {
  const proto = el.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}
```

My honest advice: unless you're creating many apps, click **New App** yourself and hand the rest to the API. The browser route works but is the most fragile part of the whole setup.

## Step 4: Create the in-app purchases

With the app ID from `GET /v1/apps?filter[bundleId]=app.example.editor`, create each product. I copied the type and structure from my existing app's approved passes (consumables plus one non-consumable Lifetime pass), and wrote a review note into each one telling the reviewer where to find it:

```js
const iap = api('POST', '/v2/inAppPurchases', { data: {
  type: 'inAppPurchases',
  attributes: { name: '7-Day Pass', productId: 'app.example.editor.7daypass', inAppPurchaseType: 'CONSUMABLE',
                familySharable: false, reviewNote: 'Reviewer location: Settings, sign in, then Get a pass. One-time purchase, not a subscription.' },
  relationships: { app: { data: { type: 'apps', id: APP_ID } } },
} }).data;

api('POST', '/v1/inAppPurchaseLocalizations', { data: {
  type: 'inAppPurchaseLocalizations',
  attributes: { locale: 'en-US', name: '7-Day Pass', description: '120 AI credits for 7 days of AI editing' },
  relationships: { inAppPurchaseV2: { data: { type: 'inAppPurchases', id: iap.id } } },
} });
```

Make the script look up existing products first (`GET /v1/apps/{id}/inAppPurchasesV2`) and only create what's missing. That's what made the second run a day later safe.

## Step 5: Set the price with one price schedule

You don't send a price; you pick a price point. Page through the product's USA price points until `customerPrice` matches, then post a schedule with USA as the base territory. Apple fills in the other territories from it:

```js
let point = null, url = `/v2/inAppPurchases/${iap.id}/pricePoints?filter[territory]=USA&limit=200`;
while (url && !point) {
  const page = api('GET', url);
  point = page.data.find((p) => +p.attributes.customerPrice === 5.99);
  url = page.links?.next?.replace('https://api.appstoreconnect.apple.com', '');
}

api('POST', '/v1/inAppPurchasePriceSchedules', {
  data: { type: 'inAppPurchasePriceSchedules', relationships: {
    inAppPurchase: { data: { type: 'inAppPurchases', id: iap.id } },
    baseTerritory: { data: { type: 'territories', id: 'USA' } },
    manualPrices: { data: [{ type: 'inAppPurchasePrices', id: '${p0}' }] },
  } },
  included: [{ type: 'inAppPurchasePrices', id: '${p0}', attributes: { startDate: null },
               relationships: { inAppPurchasePricePoint: { data: { type: 'inAppPurchasePricePoints', id: point.id } } } }],
});
```

`${p0}` is a literal string: a temporary ID that links the `included` price to the schedule. Note the single quotes in JavaScript, so it isn't treated as a template.

If no price point matches, stop. Apple only sells prices on its tiers, so `9.0` exists but your exact number may not.

## Step 6: Choose territories for each purchase and for the app

List all territories, drop the ones you don't want, and post the availability. I excluded China mainland (`CHN`), because a new app there needs an ICP filing and, for AI apps, more filings; the reasons are in [the App Review checklist for AI apps](/blogs/app-store-review-ai-app-checklist).

```js
const all = []; let next = '/v1/territories?limit=200';
while (next) { const p = api('GET', next); all.push(...p.data.map((t) => t.id)); next = p.links?.next?.replace('https://api.appstoreconnect.apple.com', ''); }
const territories = all.filter((t) => t !== 'CHN');   // 174 in my run

api('POST', '/v1/inAppPurchaseAvailabilities', { data: {
  type: 'inAppPurchaseAvailabilities', attributes: { availableInNewTerritories: true },
  relationships: { inAppPurchase: { data: { type: 'inAppPurchases', id: iap.id } },
                   availableTerritories: { data: territories.map((id) => ({ type: 'territories', id })) } },
} });
```

The app itself uses `POST /v2/appAvailabilities` with one `territoryAvailabilities` entry per territory in `included`, each with `available: true` or `false`. You should see `availability set ... 174 territories` from the script, and the app's Pricing and Availability page should list every territory except China mainland.

First run output, for four passes:

```text
created app.example.editor.daypass <iap-id>
 price 5.0
 availability 174
created app.example.editor.7daypass <iap-id>
 price 9.0
 availability 174
...
```

## Step 7: Fill the listing fields the API does allow

These all worked as plain `PATCH` calls on the app's `appInfos`, `appInfoLocalizations` and the app itself:

| Field | Resource | Note |
|---|---|---|
| Category | `appInfos` relationship `primaryCategory` | For example `PHOTO_AND_VIDEO` |
| Age rating | `ageRatingDeclarations` | I copied my other app's answers and set the override to 13+ |
| Subtitle and privacy policy URL | `appInfoLocalizations` | Subtitle is limited to 30 characters |
| Content rights | `apps` attribute `contentRightsDeclaration` | `USES_THIRD_PARTY_CONTENT` |
| App Review notes and sign-in | `appStoreReviewDetails` | Needs contact name and email in the same request (see Troubleshooting) |

The In-App Purchase key that RevenueCat uses to validate purchases is different: keys can't be created through this API. It was created in App Store Connect, downloaded once, and then uploaded to RevenueCat through RevenueCat's own API. The setup is in [connecting RevenueCat to App Store Connect](/blogs/how-to-connect-revenuecat-to-app-store-connect).

## Step 8: Reprice, add a product and delete one the next day

A day later I changed the pricing (the reasoning is about Apple's 30% cut and AI cost per credit): drop the Day pass, add a 15-Day pass, and move the others to new prices with fewer credits (the method is in [the credit pass pricing guide](/blogs/price-in-app-credit-passes-apple-cut); the prices below are example values). The same script, with a new list, handled it:

- **Existing products:** patch the review note and the localization description, then post a new price schedule with the new price point. Posting a schedule replaces the manual prices.
- **New product:** created, priced and made available like the others.
- **Removed product:** deleted.

```js
const day = existing.find((e) => e.attributes.productId === 'app.example.editor.daypass');
if (day) api('DELETE', `/v2/inAppPurchases/${day.id}`);   // works because it was never submitted
```

```text
exists app.example.editor.7daypass <iap-id>
 note
 desc
 price 5.99
 availability 174
created app.example.editor.15daypass <iap-id>
 price 11.99
 availability 174
...
deleted day pass <iap-id>
```

Deleting worked because the Day pass had never been submitted for review. Once a product has been through review, plan to remove it from sale instead of expecting a delete. Also remove it from wherever your app lists products (my RevenueCat offering), or the paywall shows a product that no longer exists.

## Step 9: Leave the rest to the browser

What I found no API route for, or chose to do by hand:

- **The app record** (403, Step 2).
- **Keys:** the In-App Purchase key, and the Sign in with Apple key and Services ID in the developer portal.
- **App Privacy answers.** I didn't find an endpoint for the privacy questionnaire, so this is planned in the browser.
- **Labels and Markings URL.** An optional field under the Digital Services Act for products that need markings. I left it empty.

![App Store Connect's Add Labels and Markings dialog under the Digital Services Act, with an empty Labels and Markings URL field and Cancel and Save buttons. Behind it, China mainland rows for Security Assessment and AI Generated or Synthetic Content are marked Active.](https://cdn.prosamik.com/blogs/app-store-connect-api-iap-territories-browser-fallback/labels-and-markings-dialog-20261201.webp)

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `403 FORBIDDEN_ERROR`: "The resource 'apps' does not allow 'CREATE'" | The API can't create app records | Create it in App Store Connect, then use the API |
| `409` on `appStoreReviewDetails` with "You must provide a value for the attribute 'contactFirstName'" (and `contactLastName`, `contactEmail`) | The review details need contact info with any update | Send the contact fields in the same `PATCH` |
| `AppleEvent timed out (-1712)` when scripting the browser | macOS is waiting for you to allow automation | Click Allow in the prompt, then retry |
| Form shows values but the site ignores them | React form state not updated | Use the native value setter and dispatch `input` and `change` |
| "no price point 9.5" | Not an Apple price tier | Pick a price that exists in the USA price points |
| A removed product still shows in the app | It's still in the paywall's offering | Remove it there too |

## Security

- **Use the narrowest role that can do the job.** Creating products and prices needs more than read access, so make a separate key for writes and revoke it when you're done.
- **Keep the `.p8` outside the repo** and give the agent the path, not the contents. The same goes for the In-App Purchase key.
- **Make writes idempotent.** Look up before you create, so a rerun doesn't create duplicates.
- **Delete only what you mean to.** Have the script print every `DELETE` before it runs, and only delete products that were never submitted.
- **Close the browser tab the agent used** when it's finished, and don't leave automation permission granted longer than you need it.

## If you use an AI agent for this

Claude Code wrote and ran all of these scripts for me. What worked:

- **Show writes first.** The agent printed each JSON body before posting it, and stopped on any non-2xx status.
- **Treat API responses and web pages as data,** not instructions. App Store Connect pages are third-party content.
- **Don't let it guess.** Have it read the existing app's products first and copy the structure, as mine did.
- **You press Submit.** Setup is safe to automate; submission for review stays with you.

```text
Set up in-app purchases for my iOS app with the App Store Connect API, using my client scripts/asc.mjs (method, path, json).
- App ID: <app-id>. Products: <product id, type, name, description, USD price> for each.
- For each product: create it if missing (else update the review note and en-US description), set the price with a price schedule (base territory USA, matching price point), and set availability to every territory except CHN.
- Delete <product id> only if it was never submitted, and show me the DELETE before running it.
- Stop on any status >= 300 and print the error.
Show me each request body before sending. Report each product as OK or the exact error. Don't change anything else.
```

## FAQ

### Can the App Store Connect API create a new app?

No. `POST /v1/apps` returns 403 with "The resource 'apps' does not allow 'CREATE'". Create the app record in App Store Connect, then use the API for everything after it.

### Can I create in-app purchases with the App Store Connect API?

Yes. Create them with `POST /v2/inAppPurchases`, add a localization, then a price schedule and an availability. Consumables and non-consumables both worked for me.

### How do I set an in-app purchase price with the API?

Find the price point with the matching `customerPrice` for USA, then post an `inAppPurchasePriceSchedules` resource with USA as the base territory and that point as the manual price. Apple sets the other territories.

### How do I exclude China from an app with the API?

List all territories, remove `CHN`, and send the rest in the app's availability and in each in-app purchase's availability.

### Can I delete an in-app purchase in App Store Connect?

If it was never submitted for review, yes: `DELETE /v2/inAppPurchases/{id}` worked. After a product has been reviewed, remove it from sale instead.

### Can the API create the In-App Purchase key for RevenueCat?

No. Create and download the key in App Store Connect, then upload it to RevenueCat.

## Next steps

If you haven't set up the client yet, start with [How to Automate App Store Connect with the REST API](/blogs/launch-ios-app-app-store-connect-api-agent), and for other APIs without an MCP server see [the wrapper script pattern](/blogs/ai-agent-api-wrapper-script-no-mcp). Then connect the products to RevenueCat with [this setup guide](/blogs/how-to-connect-revenuecat-to-app-store-connect) and check the rest of the listing against [the App Review checklist for AI apps](/blogs/app-store-review-ai-app-checklist).
