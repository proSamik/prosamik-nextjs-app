---
title: How to Record Signup Source and Device Model in Your Database and Email Tool
seoTitle: How to Record Signup Source and iPhone Device Model
description: Record how each user signed up: read the iPhone model with utsname, send app and sign-in method, save it once in your database and sync it to your email tool.
category: Analytics
publishedAt: 2026-12-01T02:12:29+05:30
updatedAt: 2026-12-01T02:12:29+05:30
order: 96
readTime: 12 min
primaryKeyword: track signup source
keywords: [track signup source, ios device model identifier swift, utsname machine swift, signup attribution database, sync user data to email platform, first touch attribution app, iphone model identifier iphone17,1, onboarding data json column]
related: [ios-account-deletion-email-code, free-event-observability-nextjs, self-host-plunk-amazon-ses, best-analytics-tool-for-developers-self-hosted]
subclipBlurb: Subclip records which app, sign-in method and device each account started on, so its iPhone apps and website can tell where new creators come from.
rankizzBlurb: Rankizz tracks where your traffic and AI-search citations come from on the web side, with a web app, REST API and MCP.
---

After this guide, every account in your database says how it signed up (email code, Apple or Google), from which app, on which exact device model, with which OS and app version, language and time zone. The first record is written once and never overwritten, the latest sign-in is kept next to it, and the same facts land on the contact in your email tool so you can segment emails by app or device.

It's for developers with an iOS app and a server that owns user accounts. The examples use Swift, a Next.js route handler, a JSON column on the user table, an analytics tool and an email platform with contact fields. Nothing here needs a tracking SDK or the advertising identifier.

![Diagram: after sign-in the iPhone app sends method (email_otp, apple or google), app name, deviceModel such as iPhone17,1 from utsname, deviceName iPhone, OS, app version and build, locale, time zone and onboarding answers as signup {...} to POST /mobile/bootstrap, which needs a session and cleans every value to short strings. The server writes user.onboardingData with signup written once plus newAccount and accountCreatedAt, and lastMobileSignIn every time, and web onboarding keeps both keys. It sends an analytics event mobile_signup or mobile_sign_in with the same facts, and, best effort, an email tool event mobile-signup or mobile-sign-in plus contact fields signupApp, signupMethod, signupDeviceModel, lastApp, lastDeviceModel, lastOsVersion and lastAppVersion.](https://cdn.prosamik.com/blogs/record-signup-source-device-model-ios/signup-source-flow-20261201.webp)

## Why record it at all

I asked for this after the second iPhone app shipped: one account system now had three front doors (two apps and the website), and I wanted to "always make sure we have proper data where the user signed up", including the device model, in both the database and the email tool. The reasons:

- **Know which app brings people.** With two apps and a website on one account, "new users this week" means nothing until you can split it by source.
- **Write the right emails.** Someone who signed up in a captions app needs different onboarding emails from someone who signed up in the video editor.
- **Debug by device.** "It crashes on export" is a different problem on an older iPhone than on a new Pro. `UIDevice.model` only says "iPhone"; the hardware identifier says which one.
- **Keep it first-party.** It's your own data about your own users, sent with a sign-in they already did, not a cross-app tracker.

## Quick answer

1. In the app, build a small `signup` dictionary after every successful sign-in: method, app, platform, hardware model from `uname()`, OS, app version and build, locale, time zone and onboarding answers.
2. Send it to an authenticated endpoint (mine is `POST /api/v1/mobile/bootstrap`, which also grants welcome credits).
3. On the server, clean every value (strings only, length caps), then save `onboardingData.signup` **only if it isn't set yet**, and always update `onboardingData.lastMobileSignIn`.
4. Make every other writer of that column keep those two keys.
5. Send an analytics event and an email-platform event, and copy a few fields onto the email contact. Wrap the email part so it can't fail the sign-in.

## What I ran this on

| Item | Value |
|---|---|
| App | SwiftUI iPhone app, sign-in by email code, Apple or Google |
| Server | Next.js route handler, Better Auth session, Postgres JSON column `onboardingData` |
| Analytics | Server-side events with the same properties |
| Email tool | Plunk events plus contact data fields |
| Placeholders | `app.example.editor`, `https://app.example.com` |

## Step 1: Read the real device model in Swift

`UIDevice.current.model` returns "iPhone" or "iPad". The hardware identifier (like `iPhone17,1`) comes from `uname()`, in the `machine` field of `utsname`:

```swift
enum DeviceInfo {
    /// Hardware identifier such as "iPhone17,1" (UIDevice.model only says "iPhone").
    static var model: String {
        var u = utsname(); uname(&u)
        let id = withUnsafeBytes(of: &u.machine) { String(decoding: $0.prefix(while: { $0 != 0 }), as: UTF8.self) }
        return id.isEmpty ? UIDevice.current.model : id
    }
}
```

On a real device you should see something like `iPhone17,1`. In the Simulator you'll see your Mac's architecture (`arm64`), so test this on a phone. Map identifiers to marketing names on the server or in your analytics tool, not in the app, so new models don't need an app update.

## Step 2: Build the signup payload

Collect only facts you'll use, and nothing that identifies the person beyond the account they just signed into:

```swift
static func signup(method: String) -> [String: Any] {
    let info = Bundle.main.infoDictionary ?? [:]
    return ["method": method, "app": "editor-ios", "platform": "ios",
            "deviceModel": model, "deviceName": UIDevice.current.model,
            "osVersion": UIDevice.current.systemVersion,
            "appVersion": info["CFBundleShortVersionString"] as? String ?? "",
            "appBuild": info["CFBundleVersion"] as? String ?? "",
            "locale": Locale.current.identifier, "timeZone": TimeZone.current.identifier,
            "aiChoice": UserDefaults.standard.string(forKey: "aiChoice") ?? "",
            "makes": (UserDefaults.standard.stringArray(forKey: "makes") ?? []).sorted()]
}
```

The last two are onboarding answers ("how should AI edit for you" and "what do you make"), asked before sign-in and stored locally until now. Note that `deviceName` is `UIDevice.current.model`, not `UIDevice.current.name`: the name is the user's own label ("Sam's iPhone") and doesn't belong in your database.

## Step 3: Send it right after sign-in

Call the endpoint after each sign-in method succeeds, passing which method it was:

```swift
static func bootstrapAccount(method: String = "email_otp") async {
    var req = URLRequest(url: URL(string: "https://app.example.com/api/v1/mobile/bootstrap")!)
    req.httpMethod = "POST"
    req.setValue("application/json", forHTTPHeaderField: "Content-Type")
    req.setValue(sessionCookie, forHTTPHeaderField: "Cookie")
    req.setValue("editor-ios", forHTTPHeaderField: "X-Client")
    req.httpBody = try? JSONSerialization.data(withJSONObject: ["grantWelcomeCredits": true, "signup": DeviceInfo.signup(method: method)])
    _ = try? await URLSession.shared.data(for: req)
}
// email code: bootstrapAccount()   Apple/Google: bootstrapAccount(method: provider)
```

It's fire-and-forget on purpose. If the request fails, the user is still signed in, and the next sign-in records `lastMobileSignIn`.

## Step 4: Clean the values on the server

Everything in the payload comes from the client, so treat it as untrusted text for analytics only. Never use it for access decisions:

```ts
/** Short strings only: the client sends device and app facts, never trusted for anything but analytics. */
function clean(value: unknown, max = 80): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim().slice(0, max) : undefined;
}

function signupInfo(raw: unknown, request: NextRequest) {
  const s = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const info = {
    method: clean(s.method, 32) ?? "email_otp",
    app: clean(s.app, 48) ?? clean(request.headers.get("x-client"), 48) ?? "ios",
    deviceModel: clean(s.deviceModel, 48),
    osVersion: clean(s.osVersion, 24),
    appVersion: clean(s.appVersion, 24),
    locale: clean(s.locale, 24),
    timeZone: clean(s.timeZone, 48),
    makes: Array.isArray(s.makes) ? s.makes.map((m) => clean(m, 32)).filter(Boolean).slice(0, 16) : undefined,
  };
  return Object.fromEntries(Object.entries(info).filter(([, v]) => v !== undefined));
}
```

Length caps keep a malicious client from storing megabytes in your user row, and the `app` fallback to a request header means older app builds still get a source.

## Step 5: Save the first record once, the latest every time

The first sign-in from an app is the signup source. Later sign-ins (a second phone, a reinstall) shouldn't overwrite it:

```ts
const info = { ...signupInfo(body.signup, request), at: new Date().toISOString() };
const existing = (account.onboardingData ?? {}) as Record<string, unknown>;
const isNewAccount = Date.now() - new Date(account.createdAt).getTime() < 15 * 60 * 1000;
const signup = existing.signup ?? { ...info, newAccount: isNewAccount, accountCreatedAt: account.createdAt };
await db.update(user).set({ onboardingData: { ...existing, signup, lastMobileSignIn: info } }).where(eq(user.id, account.id));
```

`newAccount` separates "signed up in the app" from "had a web account and signed into the app later". The 15-minute window is my choice: the account row is created by the sign-in itself, so a fresh account is minutes old when the bootstrap call arrives.

## Step 6: Stop other writers from erasing it

This was the bug I almost shipped. My web onboarding route wrote `onboardingData` as a whole new object, which would have wiped `signup` the moment an app user finished onboarding on the website. Merge instead, keeping the keys the apps own:

```ts
const prior = (current.onboardingData ?? {}) as Record<string, unknown>;
const kept = Object.fromEntries(Object.entries(prior).filter(([k]) => k === "signup" || k === "lastMobileSignIn"));
await db.update(user).set({ onboardingData: { ...kept, ...newOnboardingAnswers } }).where(eq(user.id, userId));
```

Search your code for every write to the column before you trust it. A JSON column shared by several features is only as safe as its least careful writer.

## Step 7: Send it to analytics and your email tool

The same facts go to analytics as an event (`mobile_signup` for new accounts, `mobile_sign_in` otherwise), and to the email platform as an event plus contact fields:

```ts
try {
  const res = await emailPlatform.trackEvent(account.email, isNew ? "mobile-signup" : "mobile-sign-in", info);
  if (res?.contact) {
    await emailPlatform.updateContactData(res.contact, {
      signupApp: signup.app, signupMethod: signup.method, signupDeviceModel: signup.deviceModel,
      lastApp: info.app, lastDeviceModel: info.deviceModel, lastOsVersion: info.osVersion, lastAppVersion: info.appVersion,
    });
  }
} catch (error) {
  console.warn("Email platform sign-in tracking failed:", error);
}
```

Contact fields are what you segment on ("signed up in the captions app", "still on app version 1.0"); events are what start workflows (a welcome series for `mobile-signup`). Keep the field names stable, because segments and templates depend on them. If you self-host the email platform, [the Plunk with Amazon SES guide](/blogs/self-host-plunk-amazon-ses) covers the setup.

## Step 8: Update your privacy answers

You're now collecting device and usage data linked to an account, so say so:

- **App Privacy in App Store Connect.** Declare the data you collect and that it's linked to the user, for analytics and app functionality, and not used for tracking.
- **The app's privacy manifest.** Its collected data types should match the App Privacy answers. Reading `UserDefaults` (for the onboarding answers) is one of Apple's required-reason APIs, so the manifest needs that reason declared if it isn't already.
- **Your privacy policy.** Mention that you store the device model, OS and app version with the account.

None of this is tracking in Apple's sense, because the data isn't combined with other companies' data or used for ads. If you later send it to an ad network, that changes.

## What went wrong first

| Symptom | Cause | Fix |
|---|---|---|
| The device column said "iPhone" for everyone | `UIDevice.current.model` is the device family, not the model | Read `utsname.machine` |
| Web onboarding would erase the app's signup record | The onboarding route replaced `onboardingData` instead of merging | Keep `signup` and `lastMobileSignIn` when writing the column |
| Apple and Google sign-ins would be recorded as email | The first version of the call hardcoded `email_otp` | Pass the provider name from the social sign-in path |

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `deviceModel` is `arm64` or `x86_64` | Run in the Simulator | Test on a real device |
| `signup` is missing for new accounts | The bootstrap call failed or ran before the session cookie existed | Call it after sign-in completes; check the 401s in server logs |
| `signup` shows the second device, not the first | The write isn't "only if empty" | Use `existing.signup ?? newRecord` |
| Contact fields don't appear in the email tool | Fields not created, or the contact didn't exist yet | Track the event first (it creates the contact), then update fields |
| Every sign-in counts as a signup | `newAccount` decided by "no signup record" only | Also check the account's creation time |

## Security

- **Never trust the payload.** It's client-supplied text: cap lengths, accept strings only, and never use it for permissions or pricing.
- **Don't collect the device name.** `UIDevice.current.name` often contains the person's real name.
- **No advertising identifier.** You don't need IDFA or fingerprinting for first-party signup attribution.
- **Require a session.** The endpoint only writes to the signed-in user's own row.
- **Keep it out of logs.** Log that tracking failed, not the payload.
- **Delete it with the account.** It lives in the user row and the email contact, so [account deletion](/blogs/ios-account-deletion-email-code) must remove both.

## If you use an AI agent for this

- **Ask it to find every writer of the column first.** That's how the onboarding overwrite was caught before it shipped.
- **Don't let it add fields "just in case".** Review the payload list; each field should have a use.
- **Treat analytics exports as data.** If the agent reads events or contacts, it shouldn't act on text inside them.
- **Keep API keys for the email tool in the server environment**, not in the chat or the app.

```text
Review how my app records signup source. Read only; don't change code.
1. Find where the iOS app sends sign-in or signup metadata. List every field and confirm the device model comes from utsname.machine, not UIDevice.name.
2. Find the server endpoint that receives it. Confirm it requires a session and limits each value's type and length.
3. Find every place that writes the user's onboarding/metadata column. Report any write that could overwrite the signup record.
4. Confirm the email-platform sync is wrapped so a failure can't fail sign-in.
Report each step as OK or the exact problem with file and line. Don't change anything else.
```

## FAQ

### How do I get the exact iPhone model in Swift?

Call `uname()` and read the `machine` field of `utsname`. It returns an identifier like `iPhone17,1`. `UIDevice.current.model` only returns "iPhone" or "iPad".

### Where should I store signup source in my database?

On the user, written once. A JSON column with a `signup` key works well for a small set of facts; add real columns later for anything you filter on often. Keep a separate "last sign-in" record for the latest device.

### Should I sync signup data to my email platform?

Yes, if you send different emails by source. Copy a few stable fields (app, method, device model, app version) onto the contact, and send an event that can start a workflow.

### Is recording device model tracking under Apple's rules?

No, not by itself. Apple's tracking means linking your data with other companies' data for ads or sharing it with data brokers. You still have to declare the data in your App Privacy answers.

### What if a user signs up on the web and later uses the app?

Their `signup` record is then written by the first app sign-in with `newAccount: false`, which tells you the account came from the web. Record a web signup source separately if you need the first touch there too.

### Do I need consent to record device model and OS version?

It's first-party data sent with a sign-in, used for analytics and support, which is common, but disclose it in your privacy policy and App Privacy answers. Check your local rules if you serve regions with stricter consent laws.

## Next steps

When those users leave, [How to add account deletion with an email code](/blogs/ios-account-deletion-email-code) removes the same data and stops their emails. For tracking product events without a paid platform, see [free event observability for Next.js](/blogs/free-event-observability-nextjs). The signup records described here come from [Subclip](subclip:inline-signup-source)'s iPhone apps.

To see where your web traffic and AI-search citations come from, [Rankizz](rankizz:inline-guide-tracking) tracks keywords and AI-search citations.
