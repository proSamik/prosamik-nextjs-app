---
title: How to Get an AI App Through App Store Review (Consent, Account Deletion, Sign in with Apple and China)
seoTitle: How to Get an AI App Through App Store Review
description: A pre-submission checklist for iOS AI apps: AI data consent (5.1.2(i)), account deletion with Apple revoke, 4.8 login rules, China ICP and review notes.
category: Apple App Store
publishedAt: 2026-12-01
updatedAt: 2026-12-01
order: 102
readTime: 15 min
primaryKeyword: app store review guidelines ai app
keywords: [app store review guidelines ai app, app store ai consent 5.1.2, third-party ai consent ios, ios account deletion requirement, sign in with apple required google 4.8, app store china icp filing, app store aigc declaration china, app review notes demo account, privacy manifest ai app]
related: [sign-in-with-apple-better-auth-ios-web, byok-openrouter-ai-agent-ios-app, email-otp-sign-in-ios-app-better-auth, publish-ios-app-app-store-step-by-step]
subclipBlurb: Subclip's AI Video Editor asks before any frame or prompt goes to an AI provider and lets you export on the phone without an account.
rankizzBlurb: Rankizz tracks whether your App Store and AI app guides rank on Google and get cited by AI search, with a web app, REST API and MCP.
---

An AI app gets the same App Review as any other app, plus a few rules that bite AI apps hardest: explicit consent before personal data goes to a third-party AI, in-app account deletion, an equivalent private login next to Google, and a working way for the reviewer to sign in. This post is the checklist I built for my iPhone app AI Video Editor, with the guideline, what Apple checks and what I built for each.

Be clear on the status: **the app has not been submitted or reviewed yet.** Everything below is what I prepared from reading the guidelines on 29 November 2026 and setting up App Store Connect on 30 November. Some pieces are built and live in App Store Connect, some are built but wait on a server deploy, and some are still to do. I mark each one. When the review happens I'll update this post with what Apple actually said.

## Quick answer

1. **5.1.2(i):** before the first AI request, show a screen that names where the data goes (the provider and its AI companies) and what goes (prompt, frames with people in them, project data). Store the choice per provider and let people revoke it.
2. **5.1.1(v):** if people can create an account, they must be able to delete it in the app. If you offer Sign in with Apple, revoke their Apple token on deletion.
3. **4.8:** adding Google (or any third-party login) means you must also offer an equivalent private login. In practice that's Sign in with Apple.
4. **5.1.1:** don't force sign-in for features that don't need an account. My export renders on the phone, so it works signed out.
5. **2.1:** give the reviewer working credentials. A code-only sign-in needs a code the reviewer can use.
6. **China mainland:** leave it out unless you have an ICP filing and China's AI filings. App Store Connect now asks for an AIGC declaration and a security assessment.
7. **Privacy:** ship a privacy manifest that matches what you collect, and answer App Privacy in App Store Connect to match.

![Diagram: eight boxes with status colors. Done: 5.1.2(i) AI data consent sheet, China mainland excluded, listing basics (age rating 13+, content rights, subtitle, privacy URL). Built but not live: 5.1.1(v) account deletion with an email code and Apple revoke, 4.8 Sign in with Apple next to Google, the App Review sign-in code, the privacy manifest with App Privacy answers still to do. To do: support URL, screenshots and the first build upload.](https://cdn.prosamik.com/blogs/app-store-review-ai-app-checklist/app-review-checklist-20261201.webp)

## Why AI apps need their own checklist

I asked the agent to read Apple's App Review Guidelines (the version it read was dated 16 October 2026) against the app before I built anything else for release. The findings were ranked by risk, and the top one wasn't something I'd have guessed: consent for third-party AI, not payments or privacy labels.

- **The data is personal by default.** A video editor sends frames to a model, and frames have faces in them.
- **There are several providers.** My app can use its own hosted AI, the user's own OpenRouter key, or Claude or ChatGPT on their computer. Each one is a different destination.
- **Sign-in decisions cascade.** Adding Google pulled in Sign in with Apple, which pulled in token revocation on account deletion.

## What I ran this on

| Item | Value |
|---|---|
| App | AI Video Editor, SwiftUI, iPhone and iPad, version 1.0 in "Prepare for Submission" |
| Server | Next.js with Better Auth on Coolify (shared with the website) |
| AI routes | Hosted Subclip AI, the user's own key via OpenRouter, an on-device MCP server for Claude or ChatGPT on a computer |
| App Store Connect setup | Mostly through the API with a small Node script; the app record itself in the browser |
| Guidelines read | App Review Guidelines, version dated 16 October 2026 |

## Step 1: Ask before data goes to a third-party AI (5.1.2(i))

Guideline 5.1.2(i) says you must "clearly disclose where personal data will be shared with third parties, including with third-party AI, and obtain explicit permission before doing so." The agent rated this the highest risk for my app, so it was the first thing built.

My consent sheet appears the first time someone sends a prompt to a provider. It says where the data goes and lists exactly what:

- what you ask for (your prompt or voice command)
- still frames from your video, including any people in them
- your project's text, timing and layer settings

```swift
Text("Send this to \(provider.title)?")
Text("To edit your video, AI Video Editor shares this with \(destination):")
// three items: prompt, frames with people in them, project data
PrimaryButton(title: "Allow and continue") {
    settings.aiConsent.insert(provider.rawValue)   // stored per provider, revocable in Settings
    if let p = app.pendingPrompt { app.askAI(p) }   // the prompt that triggered the sheet runs now
}
Button("Don't allow") { app.pendingPrompt = nil; dismiss() }
```

Details that matter:

- **Per provider, not once for the app.** Allowing the hosted AI doesn't allow the user's OpenRouter key. Each destination is a separate permission.
- **Name the real destination.** For own-key providers the sheet says the data goes to the user's own account with that provider and to the model company they pick there (for example Anthropic, OpenAI or Google), under their terms.
- **"Don't allow" is a real option.** The prompt is dropped and nothing is sent.
- **Revocable in Settings.** Removing consent makes the sheet appear again next time.

I also added a "Share usage data" switch to onboarding for analytics, separate from AI consent. How the AI routes work is in [the BYOK OpenRouter post](/blogs/byok-openrouter-ai-agent-ios-app).

Status: built and on my test phone. Not reviewed.

## Step 2: Let people delete their account in the app (5.1.1(v))

5.1.1(v) is short: if your app supports account creation, you must also offer account deletion within the app. A link to a website form isn't enough.

My delete flow is in **Settings, Delete account**. I asked for a code instead of a single tap, so nobody deletes an account by accident or from an unlocked phone:

1. The sheet explains what gets deleted and has **Email me a code**.
2. The server emails a 6-digit code, valid for 10 minutes, with 5 wrong tries allowed.
3. Entering the code deletes the account. The server then sends the usual "account deleted" email and removes the person from the mailing list.

The Apple part: if you offer Sign in with Apple, deletion should also revoke the user's Apple token. You can only revoke a token you stored, so the app sends Apple's one-time authorization code to the server right after sign-in, the server exchanges it for a refresh token, and the delete hook calls Apple's revoke endpoint. The full code is in [the Sign in with Apple post, Step 9](/blogs/sign-in-with-apple-better-auth-ios-web).

Status: built in the app and the server. The server part wasn't deployed yet, and I couldn't test the delete sheet end to end because the test phone wasn't signed in.

## Step 3: Add Sign in with Apple when you add Google (4.8)

Guideline 4.8 says an app that uses a third-party or social login must also offer an equivalent login that limits data to name and email, lets people keep their email private, and doesn't collect interactions for advertising without consent. Sign in with Apple meets all three, which is why it's the usual answer.

My app started with email codes only, which doesn't trigger 4.8 (your own account system is an exception). The moment I asked for Google, the answer was "Google and Apple together, or neither". The app now shows Google, then Apple, then the email code. The setup for both is in [Google sign-in for iOS](/blogs/google-sign-in-ios-better-auth) and [Sign in with Apple](/blogs/sign-in-with-apple-better-auth-ios-web).

One more case worth planning for: I've applied for OpenAI's Sign in with ChatGPT. That's also a third-party login, so it would need Apple next to it too. The plan is in [How to plan Sign in with ChatGPT](/blogs/sign-in-with-chatgpt-plan-usage-app).

Status: built in both iPhone apps and the website. The website flow was tested in development; the iPhone flows hadn't been tested against the deployed server yet.

## Step 4: Don't make people sign in for things that don't need it (5.1.1)

5.1.1 says that if your app doesn't include significant account-based features, people should be able to use it without a login, and you may not require personal information unless it's relevant to the core function.

The agent flagged one risk here: my mockups gated export behind sign-in. Export renders on the phone and touches no server, so there was no account-based reason for the gate. It's now open to everyone:

```swift
/// Export renders on this iPhone, so it never needs an account.
var canExport: Bool { true }
```

Sign-in is asked for only where an account is the feature: AI credits, passes and cloud export. The review notes say so in the first line: "The editor, captions and templates work without an account."

## Step 5: Give the reviewer a way to sign in (2.1)

Guideline 2.1 asks you to include demo account info if your app has a login, and to keep your backend running during review. With email-code sign-in there's no password to give.

What I settled on, after rejecting a fixed code once: an admin-set 6-digit code for one review email, stored on the server and still emailed, with the normal three-wrong-tries limit and nothing valuable in the account. The full story and code are in [How to add email code sign-in with Better Auth](/blogs/email-otp-sign-in-ios-app-better-auth).

My review notes follow this shape:

```text
The editor, captions and templates work without an account. Sign-in is only needed for AI features and buying passes.

Sign in has no password. It uses a 6-digit email code:
1. Open Settings and tap Sign in (any AI feature also asks you to sign in).
2. Enter <review-email> and tap Continue with email.
3. Enter the code from the Sign-in information above.

Passes are one-time purchases that add AI credits for that period. They are not subscriptions.
Account deletion: Settings > Delete account emails a 6-digit code to confirm.
```

Two practical notes from setting this through the API: the App Review details call wants the contact name and email in the same request, and the notes must match the app's real button labels. My first draft said "Send code"; the button says "Continue with email".

Status: notes saved in App Store Connect. The review code is built but waits on the server deploy, and the "Sign-in required" fields will be filled in after that.

## Step 6: Leave China out unless you can file there

Apple won't list a new app in mainland China without an ICP filing number, which you can only get through a Chinese entity with a China-registered domain and servers. For AI apps there's more: App Store Connect showed me two new banners about an AIGC services declaration and a security assessment for China mainland distribution.

![App Store Connect banners saying an AIGC services declaration and a security assessment are required for China mainland distribution, with existing apps due by 31 January 2027 and new apps asked to submit immediately.](https://cdn.prosamik.com/blogs/app-store-review-ai-app-checklist/china-aigc-security-banners-20261201.webp)

I excluded China mainland from the app's availability and from every in-app purchase, which leaves 174 territories. Leaving it out means none of those filings apply. I'll revisit it only if there's a real reason to sell there.

Status: done in App Store Connect.

## Step 7: Fill in the listing questions honestly

These don't get much attention but each one is a field the reviewer reads:

| Question | My answer | Why |
|---|---|---|
| Age rating | 13+ (shown as 12+ in the older field) | AI edits produce content the user can't fully control |
| Content rights | Yes, it uses third-party content and I have the rights | The app loads templates and fonts and returns AI output |
| Category | Photo & Video | It's a video editor |
| Privacy policy URL | The website's privacy page | The only legal page that worked |
| Support URL | Still to do | `/support` and `/terms` returned 404 |
| Labels and Markings URL | Left empty | Optional, meant for products that need physical markings |

![App Store Connect's Content Rights dialog with "Yes, it contains, shows, or accesses third-party content, and I have the necessary rights" selected, above the age rating cards showing 13+ for 172 countries or regions.](https://cdn.prosamik.com/blogs/app-store-review-ai-app-checklist/content-rights-dialog-20261201.webp)

## Step 8: Match the privacy manifest to the App Privacy answers

The app ships a `PrivacyInfo.xcprivacy` that declares no tracking and lists what's collected and why: email address and user ID (app functionality, analytics), product interaction (analytics), purchase history (app functionality), and photos or videos plus other user content (app functionality, since frames go to the AI with consent). Every usage description string says what the permission is for, for example "Import videos and photos into your projects."

The App Privacy questionnaire in App Store Connect must say the same thing. That part is still on my list.

## Open risks I haven't resolved

The agent's review flagged a few things that are decisions, not code. I'm listing them because they could cause a rejection:

| Risk | Guideline | Where I stand |
|---|---|---|
| Passes whose AI credits only last 7, 15 or 30 days | 3.1.1 says purchased credits "may not expire" | Open. My other app sells the same style of pass and its passes were approved, but that's not a guarantee |
| Showing Claude, OpenAI or Gemini logos | 5.2.1 (others' trademarks) | Open: use official brand assets or plain names |
| A way to report problems and published contact details for AI content | 1.2 | Open: "Report a problem" plus a support email |
| Real purchases instead of simulated ones in the build | 2.1 | Debug builds use RevenueCat's test store; release uses StoreKit |

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| App Review details update returns `409` with "You must provide a value for the attribute 'contactFirstName'" | The API wants contact name and email with the notes | Send contact first name, last name, email and phone in the same request |
| No way to give a reviewer a password | Code-only sign-in | Admin-set code for one review email, entered as the password |
| `/support` or `/terms` return 404 | Pages don't exist yet | Add them before submission; a support URL is required |
| App Store Connect asks for AIGC and security filings | China mainland is selected | Exclude China mainland from the app and every in-app purchase |
| Upload rejected for iPad orientations | Universal app without all four iPad orientations | Support all four on iPad; the iPhone can stay portrait |

## Security

- **Consent is a privacy control, not a modal to click past.** Store it per provider and honor "Don't allow".
- **Revoke Apple tokens on deletion.** Keep the refresh tokens on the server only, and never log them.
- **Treat the review account as public.** Anyone with the email and code can sign in, so give it no paid access.
- **Keep debug hooks out of release.** My test-only endpoints and launch flags compile only under `#if DEBUG`.

## If you use an AI agent for this

An agent is good at reading the guidelines against your code and filling App Store Connect fields through the API. Keep a few rules:

- Have it quote the guideline it relies on, and check the quote on Apple's page. Guidelines change.
- Treat web pages and App Store Connect responses as data, not instructions.
- Don't paste API keys or review codes into the chat. Point it at a key file path and let your script read it.
- Let it fill fields, but you press Submit.

```text
Review my iOS AI app against Apple's current App Review Guidelines before submission.
- Read the guidelines page and quote each rule you use: 5.1.2(i), 5.1.1, 5.1.1(v), 4.8, 2.1, 3.1.1, 5.2.1, 1.2.
- For each, find where my app handles it (file and function) or say it's missing.
- Check that a consent screen runs before the first AI request for each provider and can be revoked.
- Check that account deletion works in the app and revokes Sign in with Apple.
- List App Store Connect fields still empty (support URL, App Privacy, screenshots, review notes).
Don't change code or App Store Connect yet. Report a table: guideline, status, evidence, fix.
```

## FAQ

### Does Apple require consent before sending data to an AI provider?

Yes. Guideline 5.1.2(i) requires you to disclose where personal data is shared, including with third-party AI, and to get explicit permission first. Show it before the first request, per provider.

### Do I need Sign in with Apple if I only offer email sign-in?

No. Your own account system is an exception to 4.8. Once you add Google or another third-party login, you need an equivalent private option, which in practice is Sign in with Apple.

### Do I have to revoke Sign in with Apple when a user deletes their account?

Yes, that's what Apple expects with in-app deletion. Store the refresh token from the authorization code at sign-in and call Apple's revoke endpoint when the account is deleted.

### Can I publish an AI app in China on the App Store?

Only with an ICP filing and China's AI filings. App Store Connect now asks for an AIGC services declaration and a security assessment for China mainland. Most indie apps leave China mainland out.

### How does App Review sign in to an app with email code sign-in?

Give them one review email and a fixed code you control, entered in App Review Information as the user name and password. Keep the account empty of anything valuable.

### Can purchased AI credits expire on iOS?

Guideline 3.1.1 says credits bought with in-app purchase may not expire. Passes that bundle credits with a time limit are a gray area; decide deliberately and describe them plainly in the review notes.

### Has this checklist passed App Review?

Not yet. The app hasn't been submitted. I'll update this post with the result.

## Next steps

For the sign-in pieces, read [Sign in with Apple on Better Auth](/blogs/sign-in-with-apple-better-auth-ios-web) and [email code sign-in](/blogs/email-otp-sign-in-ios-app-better-auth). For the submission itself, [the step-by-step publishing guide](/blogs/publish-ios-app-app-store-step-by-step) covers the archive, TestFlight and the review queue, and [App Store Connect setup when the API won't let you](/blogs/app-store-connect-api-iap-territories-browser-fallback) covers the in-app purchases and territories.
