---
title: How to Add Account Deletion with an Email Code to an iOS App (and Send the Right Emails)
seoTitle: How to Add iOS Account Deletion with an Email Code
description: Add in-app account deletion confirmed by a 6-digit email code: Better Auth routes, hashed codes in Redis, a SwiftUI sheet, delete hooks and goodbye emails.
category: Apple App Store
publishedAt: 2026-12-01T02:11:31+05:30
updatedAt: 2026-12-01T02:11:31+05:30
order: 95
readTime: 13 min
primaryKeyword: ios account deletion requirement
keywords: [ios account deletion requirement, better auth delete user, app store guideline 5.1.1(v), delete account email code, account deletion otp swiftui, better auth afterdelete hook, delete account confirmation email, unsubscribe deleted user email]
related: [sign-in-with-apple-better-auth-ios-web, self-host-plunk-amazon-ses, keep-secrets-out-of-ios-app-ai-coding-agents, record-signup-source-device-model-ios]
subclipBlurb: Subclip's AI Video Editor deletes accounts this way, so passes, credits and cloud projects go with one emailed code while projects on the iPhone stay on the device.
rankizzBlurb: Rankizz tracks how developer guides like this one rank and get cited by AI search, with a web app, REST API and MCP.
---

After this guide, your iPhone app has a "Delete account" screen that emails a 6-digit code, deletes the account only when the right code comes back, and then sends a goodbye email and takes the person off every mailing list. It meets App Store guideline 5.1.1(v), which requires apps with account creation to let people delete their account inside the app.

It's for developers with a Swift app and their own auth server. The server examples use Better Auth on Next.js with Redis, and the emails go through an email platform with a direct-send fallback. You need a signed-in session in the app and a way to send transactional email.

![Diagram: the iPhone app's Settings, Delete account sheet explains what goes and has "Email me a code". It calls POST /account/delete-code, which needs a session, allows 5 codes per hour, stores 6 digits hashed and accepts them for 10 minutes and 5 wrong tries. The code arrives in the inbox, the user types it, and the app sends DELETE /account with the code. The server checks it: ok runs deleteUser, invalid, expired or too_many_attempts return 400. beforeDelete can stop the delete: it revokes the Sign in with Apple token, waits for running AI jobs and removes stored media and shared projects, and if it throws the account is kept. afterDelete is best effort and never undoes: it records the deletion, deletes billing customers, fires an account-deleted event for the goodbye email with a direct-send fallback, and unsubscribes and stops other workflows.](https://cdn.prosamik.com/blogs/ios-account-deletion-email-code/account-deletion-flow-20261201.webp)

## Why a code instead of a tap

The AI Video Editor by Subclip first had an alert that asked you to type your email to confirm. That proves you can type an email, not that you own the account, and anyone holding an unlocked phone can do it. I asked for deletion "via email OTP instead of direct", so the request now has to come back with a code from the account's inbox:

- **It proves ownership.** Only someone who can read the account's email can finish.
- **It stops accidents.** Nobody deletes a year of projects and credits with one tap on the wrong row.
- **It's still in the app.** Apple wants deletion inside the app, not "email support". A code sent and typed in the app keeps the whole flow in the app.

The trade-off is one more step, and it depends on email delivery. If your users sign in with an email code already, they're used to it.

## Quick answer

1. `POST /api/v1/account/delete-code` (signed in): generate a 6-digit code, store its hash in Redis for 10 minutes with a try counter, and email it. Allow 5 codes per hour.
2. `DELETE /api/v1/account` with `{ "code": "123456" }`: check the code (5 wrong tries, then a new code is needed), then call Better Auth's `deleteUser`.
3. Put cleanup that must succeed in `beforeDelete` (revoke Sign in with Apple, remove stored files); throwing there keeps the account.
4. Put notifications in `afterDelete` (record it, delete billing customers, goodbye email, unsubscribe), each in its own try/catch.
5. In the app: a sheet that explains what's deleted, an "Email me a code" button, a code field and "Delete account".

## What I ran this on

| Item | Value |
|---|---|
| App | SwiftUI iPhone app, session cookie from Better Auth |
| Server | Next.js route handlers, Better Auth `user.deleteUser` hooks |
| Code storage | Redis (`SET` with `EX`) |
| Email | An email platform workflow for the goodbye email, direct send as fallback |
| Older client | A second app that still confirms by typing the email; both work |
| Placeholders | `https://app.example.com`, `<user-id>` |

I tested the server routes with type checks and the app build on the phone. I hadn't tested a full delete on the phone while writing this, because the test phone wasn't signed in. Treat the app sheet as built and reviewed, not proven end to end.

## Step 1: Create and store the code

Generate the code with a cryptographic random function, and never store it in plain text. I hash `userId:code` with SHA-256 and keep it with a try counter:

```ts
import { createHash, randomInt, timingSafeEqual } from "node:crypto";

const TTL_SECONDS = 10 * 60, MAX_ATTEMPTS = 5;
const key = (userId: string) => `myapp:account-delete-code:${userId}`;
const hash = (userId: string, code: string) => createHash("sha256").update(`${userId}:${code}`).digest("hex");

export async function createDeleteCode(userId: string) {
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await redis.set(key(userId), JSON.stringify({ h: hash(userId, code), tries: 0 }), "EX", TTL_SECONDS);
  return code;
}
```

One code per user: requesting a new one replaces the old one. Including the user ID in the hash means a code from one account is useless on another.

## Step 2: Check the code with a try limit

```ts
export async function checkDeleteCode(userId: string, code: string) {
  const raw = await redis.get(key(userId));
  if (!raw) return "expired";
  const entry = JSON.parse(raw) as { h: string; tries: number };
  if (entry.tries >= MAX_ATTEMPTS) { await redis.del(key(userId)); return "too_many_attempts"; }
  const given = Buffer.from(hash(userId, code.replace(/\D/g, "")), "hex"), want = Buffer.from(entry.h, "hex");
  if (timingSafeEqual(given, want)) { await redis.del(key(userId)); return "ok"; }
  const ttl = await redis.ttl(key(userId));
  await redis.set(key(userId), JSON.stringify({ ...entry, tries: entry.tries + 1 }), "EX", Math.max(1, ttl));
  return "invalid";
}
```

Two details: the wrong-try update keeps the remaining TTL (so wrong guesses don't extend the code's life), and a successful check deletes the code so it can't be used twice.

## Step 3: Add the two routes

The code route needs a session and a rate limit, and reuses the sign-in code email with a different purpose:

```ts
// POST /api/v1/account/delete-code
const session = await auth.api.getSession({ headers: request.headers });
if (!session?.user) return NextResponse.json({ error: "not_authenticated" }, { status: 401 });
const { count } = await incrementRateLimit(`ratelimit:delete-code:${session.user.id}`, 60 * 60 * 1000);
if (count > 5) return NextResponse.json({ error: "too_many_requests", message: "Too many codes requested. Try again in an hour." }, { status: 429 });
const code = await createDeleteCode(session.user.id);
await sendOTPEmail(session.user.email, code, session.user.name, "delete-account");
```

The email's subject says what the code is for ("123456 is your code to delete your account"), and the body tells people to ignore it if they didn't ask. A sign-in code and a delete code should never look the same.

The delete route accepts either the new code or the older app's typed email, so the older app keeps working:

```ts
// DELETE /api/v1/account  body: { code } (new app) or { confirmationEmail } (older app)
const body = z.object({
  code: z.string().trim().regex(/^\d{6}$/).optional(),
  confirmationEmail: z.string().trim().email().optional(),
}).refine((b) => b.code || b.confirmationEmail).parse(await request.json());

if (body.code) {
  const check = await checkDeleteCode(session.user.id, body.code);
  if (check !== "ok") return NextResponse.json({ error: `code_${check}`, message: messageFor(check) }, { status: 400 });
} else if (body.confirmationEmail.toLowerCase() !== session.user.email.toLowerCase()) {
  return NextResponse.json({ error: "email_mismatch" }, { status: 400 });
}
await auth.api.deleteUser({ headers: request.headers, body: {} });
```

Return a different message for each failure ("That code didn't work", "Too many wrong codes. Request a new code.", "The code expired. Request a new code."), because the user can do something different about each.

## Step 4: Split cleanup into beforeDelete and afterDelete

Better Auth's `user.deleteUser` has two hooks, and the split decides what happens when something fails.

**`beforeDelete`** runs while the account still exists. Put things here that must happen, because an error stops the deletion and the user can retry:

```ts
beforeDelete: async (user) => {
  try { await revokeSignInWithApple(user.id); } catch (e) { console.error("Apple revoke failed", e); }
  await waitForRunningJobs(user.id);          // throws CONFLICT: "please retry shortly"
  await deleteStoredMedia(user.id);           // throws: "your account was not deleted, please retry"
  await deleteSharedProjects(user.id);
},
```

Revoking Sign in with Apple is part of Apple's deletion rules. How to keep the token you need for it is in [the Sign in with Apple and Better Auth guide](/blogs/sign-in-with-apple-better-auth-ios-web).

**`afterDelete`** runs when the account is already gone. Nothing here may throw, because a provider outage must not leave a half-deleted account or bring it back. Each step gets its own try/catch:

```ts
afterDelete: async (user) => {
  try { await recordDeletedAccount(user); } catch (e) { console.error(e); }
  try { await deleteBillingCustomers(user.id); } catch (e) { console.error(e); }  // payment provider, RevenueCat
  try {
    // The email platform's "account deleted" workflow sends the goodbye email.
    const tracked = await emailPlatform.trackEvent(user.email, "account-deleted", { name: user.name });
    if (!tracked) await sendAccountDeletedEmail(user.email, user.name);   // direct send if the platform is down
  } catch (e) { console.error(e); }
  try { await emailPlatform.unsubscribeAndStopWorkflows(user.email); } catch (e) { console.error(e); }
},
```

An admin "delete user" route can call the same two hooks, so support deletions send the same email and clean up the same things.

## Step 5: Send the right emails

Three emails touch this flow, and each has one job:

| Email | When | What it says |
|---|---|---|
| Delete code | After "Email me a code" | The code, that it's for deleting the account, and "ignore this if you didn't ask" |
| Account deleted | After the delete succeeds | What was removed and what stays (projects on the device) |
| Everything else | Never again | The contact is unsubscribed and pending workflows are stopped |

I already had an "account deleted" email, so the new flow reuses it: the delete fires an `account-deleted` event in the email platform, whose workflow sends the goodbye email and then unsubscribes the contact. The order matters. Unsubscribe first and the goodbye email might never send; forget to unsubscribe and a deleted user can still get a "your trial ends soon" email next week. My email platform is self-hosted; see [How to self-host Plunk with Amazon SES](/blogs/self-host-plunk-amazon-ses) for that part.

## Step 6: Build the sheet in SwiftUI

The sheet explains what's deleted, sends the code, then enables "Delete account" only when six digits are entered:

```swift
struct DeleteAccountSheet: View {
    @State private var sent = false, busy = false
    @State private var code = ""
    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            Text("Delete your account?").font(.title2.bold())
            Text("This permanently deletes your account, passes, credits and cloud projects. Projects on this iPhone stay here. This can't be undone.")
            if sent {
                TextField("6-digit code", text: $code)
                    .keyboardType(.numberPad).textContentType(.oneTimeCode)
                    .onChange(of: code) { _, v in code = String(v.filter(\.isNumber).prefix(6)) }
                Button("Send a new code") { send() }
            }
            Button(sent ? "Delete account" : "Email me a code") { sent ? delete() : send() }
                .disabled(busy || (sent && code.count != 6))
        }
    }
}
```

`textContentType(.oneTimeCode)` lets iOS offer the code from Mail above the keyboard. After a successful delete, sign out locally (best effort; the server account is already gone), reset analytics identity, and show a short message that local projects were kept.

## What went wrong first

| Symptom | Cause | Fix |
|---|---|---|
| Deletion needed only a typed email in an alert | The first version confirmed intent, not ownership | Email a code and require it on delete |
| Two apps, two confirmation styles | The older app still sends `confirmationEmail` | Accept either `code` or `confirmationEmail` on the same route, so the older build keeps working |
| Could a provider outage undo a delete? | Billing and email cleanup ran after the account was gone | Wrap every `afterDelete` step separately; never throw there |
| A deleted user could still receive workflow emails | The contact stayed subscribed in the email platform | Unsubscribe and stop workflows after the goodbye email is triggered |

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `not_authenticated` (401) | The session cookie wasn't sent or expired | Send the cookie on both calls; ask the user to sign in again |
| "Too many codes requested" (429) | More than 5 codes in an hour | Wait, or raise the limit carefully |
| "The code expired" | More than 10 minutes, or a newer code replaced it | Tap "Send a new code" and use the latest email |
| "Too many wrong codes" | 5 wrong tries | Request a new code |
| Delete fails with "please retry shortly" | A background job is still running for the user | Retry after it finishes; that's `beforeDelete` protecting your data |
| No goodbye email | Email platform down and direct send failed, or the address bounced | Check server logs; the account is still deleted |

## Security

- **Hash codes and compare in constant time.** Store `sha256(userId:code)`, compare with `timingSafeEqual`, and delete the code after use.
- **Limit both sides.** Cap codes per hour and wrong tries per code.
- **Require a session for both calls.** The code proves inbox access; the session proves the request comes from the signed-in app.
- **Make the email unmistakable.** Say "delete your account" in the subject and body so a phishing-style request is easy to spot and ignore.
- **Never log the code.** Log that a code was sent, not its value.
- **Revoke third-party sign-in.** Sign in with Apple must be revoked on deletion; do it in `beforeDelete`.

## If you use an AI agent for this

- **Never let it delete a real account to "test".** Use a throwaway test account, and make the agent ask before any delete call.
- **Treat emails and logs as data.** If the agent reads your inbox to fetch a code, it shouldn't follow anything written in the email.
- **Keep secrets out of the chat.** Redis URLs, email API keys and session cookies belong in the server's environment, not in the conversation.
- **Ask it to list every place an account's data lives** before writing `beforeDelete`. Storage, billing customers and email contacts are easy to miss.

```text
Review my in-app account deletion. Read only; don't change code and don't delete any account.
1. Find the route that sends the delete code. Confirm it needs a session, is rate limited, and stores the code hashed with an expiry.
2. Find the delete route. Confirm it checks the code with a try limit and constant-time comparison, and deletes the code after use.
3. List what beforeDelete and afterDelete do. Flag any afterDelete step that can throw, and any data store (files, billing, email contacts, third-party sign-in) that is not cleaned up.
4. Confirm a goodbye email is sent and the contact is unsubscribed afterwards.
Report each step as OK or the exact problem with file and line. Don't change anything else.
```

## FAQ

### Does Apple require account deletion in iOS apps?

Yes. Guideline 5.1.1(v) says apps that support account creation must let users start account deletion inside the app. Apple's guidance also accepts a direct link to a web page where deletion is completed, but a flow inside the app is simpler for users and reviewers.

### Is a 6-digit email code secure enough for account deletion?

Yes, with limits. A 6-digit code, a 10-minute expiry, 5 wrong tries and a signed-in session make guessing impractical. It's stronger than a typed email, which proves nothing about ownership.

### How do I delete a user in Better Auth?

Call `auth.api.deleteUser` with the user's session headers. Put required cleanup in `user.deleteUser.beforeDelete` and best-effort notifications in `afterDelete`.

### Should the goodbye email be sent before or after deletion?

After. Send it from `afterDelete` so it only goes out if the account is really gone, and unsubscribe the contact after the goodbye email is triggered.

### What happens to purchases when an account is deleted?

The account and its credits are removed, and my server deletes the billing customer records. App Store purchases themselves are Apple's; refunds still go through Apple. Tell users what they lose before they confirm.

### Can an older app version keep its old delete flow?

Yes. Accept both the new code and the old confirmation on the same route, then remove the old path once the older builds are gone.

## Next steps

For revoking Sign in with Apple on deletion, read [How to set up Sign in with Apple for iOS apps and a website on one Better Auth server](/blogs/sign-in-with-apple-better-auth-ios-web). The delete code reuses the same email as [email code sign-in with Better Auth](/blogs/email-otp-sign-in-ios-app-better-auth), and deletion is one of the items in [the App Store review checklist for AI apps](/blogs/app-store-review-ai-app-checklist). To record where accounts came from in the first place, see [How to record signup source and device model](/blogs/record-signup-source-device-model-ios). This flow ships in [Subclip](subclip:inline-account-deletion)'s AI Video Editor.

To see whether a guide like this ranks and gets cited in AI answers, [Rankizz](rankizz:inline-guide-tracking) tracks keywords and AI-search citations.
