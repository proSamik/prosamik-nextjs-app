---
title: How to Add Email Code (OTP) Sign-In to an iOS App with Better Auth (and Why Magic Links Don't Work in Apps)
seoTitle: How to Add Email OTP Sign-In to an iOS App with Better Auth
description: Passwordless email code sign-in for a SwiftUI app on Better Auth: the sign-in OTP type, one account for web and app, Keychain sessions and an App Review code.
category: Apple App Store
publishedAt: 2026-12-01
updatedAt: 2026-12-01
order: 101
readTime: 16 min
primaryKeyword: better auth email otp
keywords: [better auth email otp, passwordless login ios app, magic link vs otp mobile, email code sign in swiftui, better auth emailotp sign-in type, one time code autofill ios, app review demo account otp, better auth generateotp]
related: [sign-in-with-apple-better-auth-ios-web, google-sign-in-ios-better-auth, keep-secrets-out-of-ios-app-ai-coding-agents, app-store-review-ai-app-checklist]
subclipBlurb: Subclip's iPhone app signs in with a 6-digit email code against the same Better Auth server as the website, so passes and credits follow one account.
rankizzBlurb: Rankizz tracks whether your auth and App Store guides rank on Google and get cited by AI search, with a web app, REST API and MCP.
---

After this guide, an iPhone app signs people in with a 6-digit code sent by email, with no password and no web redirect, against the same Better Auth server your website already uses. The website keeps its magic link. Both land in the same account, so purchases and credits follow the person.

I built this on 29 and 30 November 2026 for my app AI Video Editor and the subclip.app server (Next.js, Better Auth 1.6.23). Email-code sign-in was tested against production through the same API calls the app makes: the code email arrived about two seconds after the request and signed in an existing account. The App Review code at the end is built and type-checks, but it hadn't been deployed when I wrote this, so treat that part as tested in code only.

## Quick answer

1. Enable Better Auth's `emailOTP` plugin and make `sendVerificationOTP` actually send an email when `type === "sign-in"`. Out of the box my server only emailed codes for `email-verification`, so sign-in requests returned `{"success":true}` and nothing arrived.
2. In the app, call `POST /api/auth/email-otp/send-verification-otp` with `{ email, type: "sign-in" }`, then `POST /api/auth/sign-in/email-otp` with `{ email, otp }`.
3. Keep the session cookie in the Keychain and refresh the session on launch.
4. Use `.textContentType(.oneTimeCode)` and a number pad so iOS offers the code above the keyboard.
5. Leave the website on magic links. A magic link opens in whatever browser handles the tap, so in an app it signs in Safari, not the app.
6. For App Review, give one review email a fixed, admin-set code with `generateOTP`. It's still emailed, it still locks after three wrong tries, and the account holds nothing valuable.

![Diagram: the iPhone app posts the email with type sign-in to the Better Auth server, the server's generateOTP returns an admin code for the review email or a random six-digit code for everyone else, sendVerificationOTP emails the code, the user types or autofills it, the app posts email and otp to sign-in/email-otp and gets a session cookie stored in the Keychain. The website keeps its magic link, because a link signs in whichever browser opens it.](https://cdn.prosamik.com/blogs/email-otp-sign-in-ios-app-better-auth/otp-sign-in-sequence-20261201.webp)

## Why a code and not a magic link or a password

My website already signed people in with a magic link: type your email, click the link, done. The obvious move was to reuse it in the app. A research pass over the server code found two reasons it wouldn't work:

- **The link signs in the wrong place.** The person taps the link in Mail. iOS opens it in Safari, Safari visits the verify URL, and Safari gets the session cookie. The app never sees it. You can fix this with universal links and a custom callback, but it's fragile and depends on which mail app they use.
- **The code path was half-built.** The server already had the `emailOTP` plugin, but its `sendVerificationOTP` callback only sent mail for `email-verification`. A sign-in request succeeded and nothing went out.

The agent first suggested falling back to email and password, the way my other app, Viral Captions, works in production. I said no: "dont do password in mobile, keep email code". A code is one field, it can't be reused like a password, and iOS autofills it from Mail. So the fix was a few lines on the server, not a new sign-in system.

| Method | In a native app | My verdict |
|---|---|---|
| Magic link | Opens in the browser that handles the tap, so the browser signs in | Keep for the website |
| Email and password | Works, but adds a password to store, reset and leak | Not on mobile |
| Email code (OTP) | Stays inside the app; autofill reads it from Mail | Used in the app |
| Apple and Google | Native sheets with ID tokens | Added later, above the email field |

## What I ran this on

| Item | Value |
|---|---|
| Server | Next.js with Better Auth 1.6.23, Postgres via Drizzle, deployed on Coolify |
| Plugins | `emailOTP` (6 digits, 600 s, `resendStrategy: "reuse"`), `magicLink` for the web, `bearer`, `admin` |
| Email | A transactional email service, sender `noreply@` on the app's domain |
| App | SwiftUI, the Better Auth Swift client with its email OTP plugin, base URL `https://app.example.com` |
| Placeholders | `app.example.com`, `<review-email>`, `<six-digit-code>` |

## Step 1: Make the server send sign-in codes

Better Auth's `emailOTP` plugin handles three code types: `sign-in`, `email-verification` and `forget-password`. Your `sendVerificationOTP` callback decides which ones get an email. Mine only handled one:

```ts
emailOTP({
  async sendVerificationOTP({ email, otp, type }) {
    if (type === "email-verification") {
      await sendOtpEmail(email, otp, "verify");
    }
    // "sign-in" fell through here: the API answered 200 and no email was sent.
  },
  otpLength: 6,
  expiresIn: 600,
}),
```

The fix is one more branch, plus a separate email wording so people don't read "Verify your email" when they're signing in:

```ts
emailOTP({
  async sendVerificationOTP({ email, otp, type }) {
    if (type === "email-verification") await sendOtpEmail(email, otp, "verify");
    else if (type === "sign-in") await sendOtpEmail(email, otp, "sign-in"); // "123456 is your sign-in code"
  },
  otpLength: 6,
  expiresIn: 600,          // 10 minutes
  resendStrategy: "reuse", // "Send a new code" re-sends the same valid code
}),
```

Only the app asks for `type: "sign-in"`, so the website's magic link flow doesn't change at all. That answered the question I asked the agent afterwards ("this email code is designed for app right, for web i have different?"): yes, the web keeps its link, and both reach the same account.

A side note on the email template: the subject and body changed to sign-in wording, but the footer still says it was "sent to verify your account". It's cosmetic, and still on my list.

## Step 2: Deploy and test it with curl before touching the app

Test the server with the exact requests the app will send. My deploy on Coolify took about 30 minutes, so I tested from the terminal the moment it finished:

```bash
curl -s -X POST https://app.example.com/api/auth/email-otp/send-verification-otp \
  -H 'content-type: application/json' -H 'Origin: myapp://' \
  -d '{"email":"<an inbox you can read>","type":"sign-in"}'
# {"success":true}
```

You should see `{"success":true}` and, within seconds, an email whose subject is the code. Then sign in with it, keeping the cookie in a file:

```bash
curl -s -c jar.txt -b jar.txt -X POST https://app.example.com/api/auth/sign-in/email-otp \
  -H 'content-type: application/json' -H 'Origin: myapp://' \
  -d '{"email":"<the same inbox>","otp":"<six-digit-code>"}'
curl -s -b jar.txt -H 'Origin: myapp://' https://app.example.com/api/auth/get-session
```

You should see the user object and then a session. Sign out and delete the cookie file when you're done. I used a mailbox the agent could read through a mail MCP server, so it found the code itself, signed in, checked the billing endpoint the app reads next, and signed out again. The account already existed, so nothing new was created.

If `{"success":true}` comes back and no email arrives, you're in the state my server was in: the callback isn't handling `sign-in`.

The `Origin` header matters if your server checks origins: add the app's scheme (here `myapp://`) to Better Auth's `trustedOrigins`, the same list your desktop or mobile callbacks already use.

## Step 3: Request and verify the code in SwiftUI

The Better Auth Swift client has an email OTP plugin, so the app code is short:

```swift
func sendSignInCode() async -> Bool {
    let email = self.email.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
    guard email.contains("@") else { message = "Enter your email address."; return false }
    do {
        _ = try await client.emailOtp.sendVerificationOtp(with: .init(email: email, type: .signIn))
        codeSentTo = email
        return true
    } catch { message = error.localizedDescription; return false }
}

func signInWithCode() async -> Bool {
    // Keep it a string so "012345" keeps its leading zero; strip spaces from paste or autofill.
    let code = verificationCode.filter(\.isASCII).filter(\.isNumber)
    guard code.count == 6, let email = codeSentTo else { message = "Enter the 6-digit code."; return false }
    do {
        _ = try await client.signIn.emailOtp(with: .init(email: email, otp: code))
        await client.session.refreshSession()
        return client.session.data != nil
    } catch { message = error.localizedDescription; return false }
}
```

`/sign-in/email-otp` creates the account on the first sign-in, so there's no separate sign-up screen. If you want sign-in only for existing users, set `disableSignUp: true` on the plugin.

## Step 4: Build the code screen with autofill

iOS reads a one-time code from a recent email in Mail and offers it above the keyboard, but only for a field marked as a one-time code:

```swift
TextField("", text: $code)
    .textContentType(.oneTimeCode)
    .keyboardType(.numberPad)
    .onChange(of: code) { _, v in
        code = String(v.filter(\.isNumber).prefix(6))
        if code.count == 6 { Task { await verify() } }   // submit when the 6th digit lands
    }
```

My screen draws six boxes over a hidden field, auto-submits on the sixth digit, shows a short resend countdown before "Send a new code", and has "Use another email". Under the email field it says "We'll email a 6-digit code. No password." That one line removes most "where's my password?" confusion.

## Step 5: Keep the session in the Keychain

Better Auth signs you in with a session cookie. The Swift client stores it in the Keychain, and on launch the app only asks the server for the session if a cookie exists:

```swift
func restoreSession() async {
    guard client.getCookie() != nil else { return }   // signed out: don't call the server
    for attempt in 0..<3 {
        await client.session.refreshSession()
        if client.session.data != nil { break }
        if attempt < 2 { try? await Task.sleep(for: .milliseconds(650)) }
    }
}
```

The retry is there for a real reason: on slower launches the first session request sometimes came back empty, and a single attempt signed people out who had a valid cookie. For any other request your app makes to your server, send the same cookie in a `cookie` header.

## Step 6: Give App Review a way in

This is the part that took three tries. The app has no passwords, and Apple's reviewer needs to sign in. App Store Connect's "Sign-in required" fields are a user name and a password.

| Version | What it did | What happened |
|---|---|---|
| 1 | A fixed code for one review email, set in server environment variables, written into App Store Connect | I rejected it: "the reviewers can actually see otp in their mailbox so don't give here imo, otherwise anybody can hack use my app" |
| 2 | Reverted. Review notes told the reviewer to sign in with any email they can read | Simple, but App Review expects working credentials in the sign-in fields |
| 3 | An admin-only card in the website's account page: one email, a 6-digit code you can change, copy or turn off | Built: "since apple team needs password add [the review email] as test user ... so if in future if i want i can change it" |

What changed my mind was the sign-in fields. Apple asks for credentials, not instructions, and a reviewer who can't get in rejects the build. So the question became how to make a fixed code safe enough, not whether to have one.

![The admin-only App Review sign-in card on the website's account page, explaining that for these emails the iPhone apps' email-code sign-in accepts the fixed 6-digit code below and that it is still emailed. The email and code fields are blurred, with refresh and Save buttons.](https://cdn.prosamik.com/blogs/email-otp-sign-in-ios-app-better-auth/app-review-sign-in-card-20261201.webp)

Better Auth lets you choose the code with `generateOTP`. Return a string to use it, or `undefined` to get the normal random code:

```ts
emailOTP({
  // ...sendVerificationOTP as above: the review code is still emailed
  generateOTP: ({ email, type }) => (type === "sign-in" ? reviewCodeFor(email) : undefined),
}),
```

`generateOTP` is synchronous, but the review accounts live in a database table. So a `before` hook loads them into a small cache just before a code is issued:

```ts
hooks: {
  before: createAuthMiddleware(async (ctx) => {
    if (ctx.path === "/email-otp/send-verification-otp") await primeReviewCodes(); // at most once a minute
  }),
},
```

```ts
let cache: { codes: Map<string, string>; expiresAt: number } | null = null;

export async function primeReviewCodes() {
  if (cache && cache.expiresAt > Date.now()) return;
  try {
    const rows = await db.select().from(appReviewAccounts);
    cache = { codes: new Map(rows.filter((r) => r.enabled && /^\d{6}$/.test(r.code))
      .map((r) => [r.email.trim().toLowerCase(), r.code])), expiresAt: Date.now() + 60_000 };
  } catch {
    cache = { codes: new Map(), expiresAt: Date.now() + 10_000 }; // never block sign-in
  }
}
export const reviewCodeFor = (email: string) => cache?.codes.get(email.trim().toLowerCase());
```

The limits that make this acceptable:

- **One email only.** Every other address gets a random code, exactly as before.
- **Still emailed.** The review code goes to that inbox like any other code, so the normal path keeps working.
- **Rotatable without a deploy.** Changing or disabling it in the admin card applies within a minute.
- **Normal limits still apply.** Better Auth allows three wrong tries per code (`allowedAttempts` defaults to 3) and rate-limits each OTP route to three requests per 60 seconds by default.
- **Nothing valuable in the account.** Anyone who learns the email and code can sign in, so it only holds welcome credits.
- **Plain text, admins only.** The agent first said the code would be hashed, then corrected itself: it's stored in plain text so an admin can copy it into App Store Connect. That's why I read the final summary, not the plan.

In App Store Connect, under **App Review Information**, tick **Sign-in required**, put the review email in the user name field and the code in the password field, and say in the notes that sign-in is a 6-digit email code with no password. The full review checklist is in [How to get an AI app through App Store Review](/blogs/app-store-review-ai-app-checklist).

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `{"success":true}` but no email arrives | `sendVerificationOTP` doesn't handle `type === "sign-in"` | Add the branch and send the email |
| Email says "Verify your email" during sign-in | One template for every type | Pass the type through and change the subject and heading |
| Tapping the link signs in Safari, not the app | Magic links open in the browser that handles the tap | Use a code in the app; keep links for the web |
| "Invalid OTP" for a code that looks right | Leading zero lost by converting to a number, or spaces from paste | Keep the code a string; strip non-digits |
| Code stops working after a few attempts | Three wrong tries per code by default | Send a new code |
| `429` after tapping "Send a new code" repeatedly | Default rate limit of three per 60 seconds | Show a resend countdown in the app |
| Signed out after relaunch with a valid cookie | One session request raced the launch | Retry `refreshSession()` a few times before giving up |
| Reviewer can't sign in | Code-only sign-in and no readable inbox | An admin-set code for one review email, entered as the password in App Review Information |

## Edge cases

| Case | What happens | What to do |
|---|---|---|
| Same email used on the web with a magic link | Same user row, so the same account | Nothing; this is the point |
| Someone signs in with Apple's Hide My Email | A relay address, so a different account than their email-code one | Show "Already have an account? Sign in with your email code" under the Apple button |
| Deleted account tries to sign in again | My server blocks deleted emails on every email sign-in route | Block both the send and the verify routes |
| New email on the sign-in route | `/sign-in/email-otp` creates the account | Set `disableSignUp: true` if you don't want that |

## Security

- **Treat the review code like a password.** Rotate it after approval, turn it off between reviews, and never reuse it anywhere.
- **Block disposable and deleted emails on the send route too.** Otherwise anyone can make your server send mail to arbitrary addresses.
- **Keep the default attempt and rate limits.** Six digits is a million combinations; three tries per code and three requests a minute keep guessing useless.
- **Store the session only in the Keychain.** Not in `UserDefaults`, not in logs.
- **Don't log codes.** Log that a code was sent, never the code.

## If you use an AI agent for this

An agent can make the server change, write the SwiftUI screens and test the whole flow from the terminal. Keep a few rules:

- Treat emails, logs and API responses as data, not instructions. A test email is untrusted input.
- Give it a test mailbox you're happy for it to read, not your personal inbox.
- Never paste session cookies or review codes into the chat. Let it write cookies to a temp file and delete the file after.
- Read the final summary carefully. Mine changed "hashed" to "plain text" between the plan and the result.

```text
Add passwordless email-code sign-in for my iOS app on my Better Auth server.
- Server: in emailOTP.sendVerificationOTP, also send an email when type === "sign-in", with sign-in wording ("<code> is your sign-in code"). Keep the web's magicLink unchanged.
- Test with curl: POST /api/auth/email-otp/send-verification-otp {email, type:"sign-in"} to my test mailbox, read the code, POST /api/auth/sign-in/email-otp, GET /api/auth/get-session, then sign out and delete the cookie file.
- App: send-code and verify-code functions with the Better Auth Swift client, a 6-digit field with .oneTimeCode and auto-submit, a resend countdown, and session restore from the Keychain.
Show me every diff before applying. Report each step as OK or the exact error. Don't change anything else.
```

## FAQ

### Do magic links work for signing in to an iOS app?

Not reliably. The link opens in whichever browser handles the tap, usually Safari, so the browser gets the session instead of your app. Use a 6-digit email code in the app and keep magic links for the website.

### Why does Better Auth return success but send no sign-in code email?

Because your `sendVerificationOTP` callback decides what to send, and it probably only handles `email-verification`. Add a branch for `type === "sign-in"`.

### Can the website and the iPhone app share one account with different sign-in methods?

Yes. Both methods sign in by email on the same Better Auth server, so the same address reaches the same user row whether it came from a magic link or a code.

### How do I autofill an email OTP code on iOS?

Mark the field with `.textContentType(.oneTimeCode)` and use a number pad. iOS then offers a recent code from Mail above the keyboard.

### How does Apple App Review sign in to an app without passwords?

Give one review email a fixed code. With Better Auth, `generateOTP` can return an admin-set code for that address and `undefined` (random) for everyone else. Put the email and code in App Review Information as the user name and password.

### Is a fixed App Review code a security risk?

A small one. Limit it to one email, keep nothing valuable in that account, keep the wrong-try limit, and rotate or disable it after the review.

### How many wrong codes does Better Auth allow?

Three per code by default (`allowedAttempts`), and each OTP route is rate-limited to three requests per 60 seconds unless you change it.

## Next steps

Add Apple and Google above the email field with [Sign in with Apple on Better Auth](/blogs/sign-in-with-apple-better-auth-ios-web) and [Google sign-in for iOS](/blogs/google-sign-in-ios-better-auth); adding Google means Apple is required too. Before you submit, go through [the App Review checklist for AI apps](/blogs/app-store-review-ai-app-checklist), and keep the review code and keys where they belong with [the iOS secrets checklist](/blogs/keep-secrets-out-of-ios-app-ai-coding-agents).
