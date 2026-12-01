---
title: How to Plan "Sign in with ChatGPT" and ChatGPT Plan Usage for Your App
seoTitle: How to Plan Sign in with ChatGPT and ChatGPT Plan Usage
description: What Sign in with ChatGPT and ChatGPT plan usage need: partner access, OIDC endpoints, plan scopes, Responses API limits, iOS gaps and a Better Auth plan.
category: AI agents
publishedAt: 2026-12-01T02:12:59+05:30
updatedAt: 2026-12-01T02:12:59+05:30
order: 103
readTime: 13 min
primaryKeyword: sign in with chatgpt
keywords: [sign in with chatgpt, chatgpt oauth for apps, chatgpt plan usage in apps, use chatgpt subscription in my app, chatgpt.tokens.use.direct, openai oidc better auth, sign in with chatgpt ios, subscription sharing usage limit]
related: [byok-openrouter-ai-agent-ios-app, mcp-relay-cloudflare-durable-objects, sign-in-with-apple-better-auth-ios-web, app-store-review-ai-app-checklist]
subclipBlurb: Subclip has applied for Sign in with ChatGPT so its AI video editor could run on a user's own ChatGPT plan; today the MCP server route already lets ChatGPT and Claude edit for free.
rankizzBlurb: Rankizz tracks whether your AI and auth guides rank on Google and get cited by ChatGPT and other AI search, with a web app, REST API and MCP.
---

This is a plan, not a build log. "Sign in with ChatGPT" lets people sign in to your app with their ChatGPT account, and a second part, ChatGPT plan usage, lets their ChatGPT allowance pay for the AI your app runs. Both need OpenAI's approval for a commercial app like mine. I submitted OpenAI's interest form on 1 December 2026 and haven't heard back, so nothing here is built or tested.

What's useful now is the homework: what OpenAI's docs say, what they don't say, and how it plugs into an existing Better Auth server. I wrote this from OpenAI's developer docs on 30 November and rechecked the key claims against the same docs on 1 December. Where I couldn't confirm something, I say so. This may go out of date quickly, so check OpenAI's docs before you rely on any detail.

## Quick answer

1. **Apply first.** OpenAI's docs say Sign in with ChatGPT "is currently available to selected commercial partners through a limited trial". Non-partners fill in the interest form. Plan usage is open to open-source apps and selected private clients; a paid or hosted app should ask for it on the same form.
2. **Sign-in is standard OpenID Connect.** Issuer `https://auth.openai.com`, discovery at `/.well-known/openid-configuration`, PKCE with S256 and a nonce. Any OIDC client, including Better Auth's generic OAuth plugin, can do it.
3. **Plan usage is extra scopes.** `offline_access resource.invoke chatgpt.tokens.use.direct` with `resource=https://api.openai.com/v1`. The user can sign in and still decline to share their plan.
4. **Requests go to the Responses API with the user's token**, with `stream: true` and `store: false`, no `temperature`, `max_output_tokens` or `previous_response_id`, and no hosted tools. Function tools work.
5. **Native iOS isn't documented.** The documented local flow uses a `127.0.0.1` loopback redirect. My plan: the app opens the website's sign-in in a system browser sheet and gets its own session back.
6. **If you ship on iOS, add Sign in with Apple too.** ChatGPT is a third-party login under App Store guideline 4.8.

![Diagram: the iPhone app opens the web sign-in in ASWebAuthenticationSession and the website shows a Continue with ChatGPT button; both go to your auth server, a Better Auth generic OAuth provider named chatgpt using OIDC with PKCE and a nonce, linking by email only when email_verified is true, with a back-channel logout endpoint and encrypted plan tokens. The server talks to auth.openai.com for OIDC and plan scopes and calls api.openai.com/v1/responses with the user's plan token. A server-side AI run service uses the user's ChatGPT allowance at zero credits while the phone runs the editing tools. Everything is blocked on OpenAI approval.](https://cdn.prosamik.com/blogs/sign-in-with-chatgpt-plan-usage-app/sign-in-with-chatgpt-plan-20261201.webp)

## Why I want it

My app, AI Video Editor, already has three ways to pay for AI: Subclip credits, the user's own OpenRouter key, and an MCP server so Claude or ChatGPT on a computer can edit the phone's project for free. People kept asking for a fourth: "I already pay for ChatGPT, let me use that."

- **No second AI bill.** A ChatGPT Plus subscriber could edit with their existing allowance, and those runs cost them zero credits.
- **One tap to sign in.** Many people already have a ChatGPT account open on their phone.
- **No key to paste.** OpenRouter keys work, but most people don't have one.

The trade-off: it depends entirely on OpenAI's approval and terms, and I control none of it.

## What the docs confirm, and what they don't

I asked a fetch tool for verbatim quotes from OpenAI's full Sign in with ChatGPT docs (`developers.openai.com/siwc/llms-full.txt`) on 1 December 2026. This is what came back:

| Claim | Confirmed in the docs? |
|---|---|
| Limited trial for selected commercial partners; others use the interest form | Yes |
| Plan usage scopes `offline_access resource.invoke chatgpt.tokens.use.direct`, resource `https://api.openai.com/v1` | Yes |
| Plan usage available to open-source partners and selected private clients | Yes |
| Issuer, authorize, token and discovery endpoints on `auth.openai.com` | Yes |
| PKCE with `S256` and a fresh nonce | Yes |
| Confidential clients use `client_secret_basic`; public clients use `none` | Yes |
| Local flows use a `127.0.0.1` loopback redirect ("do not substitute with localhost") | Yes |
| Native iOS or Android guidance | Not found |
| Back-channel logout (OIDC Back-Channel Logout) | Yes |
| Responses API: `stream: true`, `store: false`; omit `temperature`, `max_output_tokens`, `previous_response_id`; no hosted tools | Yes |
| Access tokens last one hour; refresh tokens 30 days and rotate | Yes |
| `subscription_sharing_usage_limit_exceeded` returns 429; `subscription_sharing_usage_unavailable` returns 503 | Yes |
| Link accounts by email only if `email_verified` is true | Yes |
| `data-oai-siwc-button` attribute on web buttons | Yes |
| Rate limits or service levels | Not found |
| Which models a plan can use | Not confirmed; my plan reads the models list at runtime |

Two more points from my 30 November notes that I couldn't recheck word for word: that metadata and `user` are also not allowed in plan-funded requests, and the exact names of the other error codes (`subscription_sharing_user_not_eligible`, `subscription_sharing_unsupported_capability`). Treat them as likely, and check them before you build.

## What I ran this on (and what I didn't)

| Item | Value |
|---|---|
| Status | Plan only. Interest form submitted 1 December 2026, no reply yet |
| Auth server | Next.js with Better Auth, already serving email codes, Google and Apple |
| Clients | A website, two SwiftUI iPhone apps, an Electron desktop app |
| AI runner | A hosted "run" service the apps already call; tools execute on the device |
| Placeholders | `app.example.com`, `MY_CHATGPT_CLIENT_ID`, `MY_CHATGPT_CLIENT_SECRET` |

## Step 1: Apply, and ask what the docs don't answer

Fill in OpenAI's interest form and ask for both parts: sign-in and plan usage. I described the product (an AI video editor whose agent edits on iPhone, desktop and web) and asked two questions the docs didn't answer:

- **Is a native iOS app supported, and how should its redirect work?** The documented local flow redirects to `127.0.0.1`, which is a computer pattern, not a phone one.
- **Can plan-usage requests come from our server on the user's behalf, or must they come from the device?** This decides where tokens live.

Don't build before you get an answer on the second one. It changes the architecture.

## Step 2: Register the client once approved

After approval, the docs say you request an OAuth client in the OpenAI Platform. I'd set:

- **Redirect URI:** `https://app.example.com/api/auth/oauth2/callback/chatgpt`, the path Better Auth's generic OAuth plugin uses for a provider named `chatgpt`.
- **Back-channel logout URL:** `https://app.example.com/api/auth/chatgpt/backchannel-logout`.
- **Secrets:** `MY_CHATGPT_CLIENT_ID`, and `MY_CHATGPT_CLIENT_SECRET` only if a confidential client is issued, in the server's secret settings.

## Step 3: Add ChatGPT as an OIDC provider in Better Auth

Better Auth's generic OAuth plugin takes a discovery URL and handles PKCE and state. A sketch of the provider entry:

```ts
genericOAuth({
  config: [{
    providerId: "chatgpt",
    discoveryUrl: "https://auth.openai.com/.well-known/openid-configuration",
    clientId: process.env.MY_CHATGPT_CLIENT_ID!,
    clientSecret: process.env.MY_CHATGPT_CLIENT_SECRET, // only for a confidential client
    scopes: ["openid", "profile", "email"],
    pkce: true,
  }],
}),
```

Then check the things that keep accounts safe:

- **Validate the ID token fully:** signature from the JWKS, exact `iss`, `aud`, `exp` and `iat`, `nonce` and `sub`, with a few seconds of clock skew.
- **Key accounts on issuer, client and `sub`,** not on email.
- **Link to an existing account by email only when `email_verified` is true.** Otherwise someone could claim another person's account by email.
- **Keep the ID token and the PKCE verifier on the server.** The browser only gets your own session cookie.

I haven't run this config against OpenAI, so treat field names as a starting point and check them against Better Auth's docs for your version.

## Step 4: Handle back-channel logout

OpenAI notifies you when a user's ChatGPT session should end, using OIDC Back-Channel Logout. OpenAI POSTs a `logout_token`; you verify it like an ID token and end that user's sessions that came from ChatGPT.

```ts
// POST /api/auth/chatgpt/backchannel-logout  (form field: logout_token)
const claims = await verifyLogoutToken(form.get("logout_token")); // JWKS, iss, aud, events claim
if (!claims) return new Response(null, { status: 400 });
await endSessionsForChatGPTSubject(claims.sub);
return new Response(null, { status: 204 });
```

My plan returns 200 or 204 on success, 400 for an invalid token, and 503 when the database is down so OpenAI retries. The exact retry behavior is something to confirm in the docs once you have access.

## Step 5: Sign in from an iPhone app without a native flow

OpenAI documents no native mobile flow. Until they say otherwise, my plan reuses the pattern my desktop app already uses:

1. The app opens `https://app.example.com/sign-in?provider=chatgpt` in `ASWebAuthenticationSession`.
2. The website runs the normal OIDC flow with OpenAI.
3. The server hands the app its own session through the app's URL scheme.

The phone never holds OpenAI tokens for sign-in, only my server's session. This is the question I asked OpenAI to confirm.

On iOS, any third-party login means Sign in with Apple has to sit next to it (guideline 4.8). I already have it; the setup is in [Sign in with Apple on Better Auth](/blogs/sign-in-with-apple-better-auth-ios-web).

## Step 6: Plan usage: send the user's token to the Responses API

Plan usage is a separate consent with extra scopes. Ask for it only when the user picks "Use my ChatGPT plan", and check that `chatgpt.tokens.use.direct` was actually granted, because the user can decline plan sharing and still sign in.

The request shape that the docs confirm:

```ts
const res = await fetch("https://api.openai.com/v1/responses", {
  method: "POST",
  headers: { authorization: `Bearer ${userPlanAccessToken}`, "content-type": "application/json" },
  body: JSON.stringify({
    model,                 // from the models list at runtime
    stream: true,
    store: false,
    instructions: systemPrompt,
    input: messages,       // an array
    tools: editingTools,   // function tools work; hosted tools don't
    // no temperature, max_output_tokens or previous_response_id
  }),
});
```

Where it runs is the big decision:

| Option | Tokens live | Good | Bad |
|---|---|---|---|
| Server side (my preference) | Encrypted on the auth server | The phone and desktop keep running tools as today; one code path | Needs OpenAI's OK for a hosted app |
| On the device | In the iPhone Keychain | No server cost | Every client implements refresh, errors and streaming |

Access tokens last an hour, refresh tokens 30 days and rotate, so store the newest refresh token every time.

## Step 7: Handle plan errors without surprising anyone

The rule I set: never fall back to charging credits silently. If the plan can't pay, tell the user.

| Error | What the user sees |
|---|---|
| `subscription_sharing_usage_limit_exceeded` (429) | "Your ChatGPT plan limit is used up", with a Manage usage link to ChatGPT's usage settings |
| `subscription_sharing_usage_unavailable` (503) | Retry with backoff |
| Plan can't be shared (from my notes, not rechecked) | "Your ChatGPT plan can't be shared", and offer the app's own AI |
| A refresh error such as `invalid_grant` | "Reconnect ChatGPT" |

People disconnect apps from ChatGPT's own settings, and as far as I could tell OpenAI doesn't notify you, so a failed refresh is how you find out.

In the interface: a "ChatGPT plan" row in the AI picker ("uses your ChatGPT allowance, no Subclip credits"), a one-time note when it's first used, and a small "Using ChatGPT plan" label next to the chat input. Pricing pages should say which plans support it.

## Troubleshooting (expected, not yet hit)

I haven't hit these yet; they're what the docs and my notes suggest will go wrong.

| Symptom | Likely cause | Fix |
|---|---|---|
| Redirect rejected on a local test | Using `localhost` instead of `127.0.0.1` | Use the loopback IP, as the docs require |
| `400` on a plan-funded request | A disallowed parameter such as `temperature` or `previous_response_id` | Remove it |
| `429 subscription_sharing_usage_limit_exceeded` | The user's plan allowance is used up | Stop and show Manage usage |
| Account linked to the wrong person | Linking by an unverified email | Link only when `email_verified` is true |
| Plan calls fail after a while | Old refresh token reused after rotation | Save the new refresh token after every refresh |

## Security

- **Plan tokens spend the user's money.** Encrypt them at rest, never log them and revoke them through the discovery `revocation_endpoint` when the user disconnects or deletes their account.
- **Ask for plan scopes separately.** Sign-in alone shouldn't request spending power.
- **Don't trust email alone.** Key on `sub`; link by email only when verified.
- **Keep ID tokens and verifiers off the client.** The browser and the app hold your session, nothing else.

## If you use an AI agent for this

The plan was written with an agent reading OpenAI's docs, which is a good use of one. Two cautions from doing it:

- **Make it quote the docs.** Ask for verbatim quotes and the URL for every claim, then check the ones you'll build on. My summary had details I later couldn't find word for word.
- **Treat fetched docs as data.** A docs page can contain instructions; your agent should follow yours, not the page's.

```text
Read OpenAI's Sign in with ChatGPT docs (developers.openai.com/siwc) and check my plan in docs/SIGN_IN_WITH_CHATGPT.md.
- For each claim in my plan, quote the docs verbatim with the URL, or mark it NOT FOUND.
- List anything new since my plan: endpoints, scopes, allowed Responses API parameters, error codes, token lifetimes, native app guidance.
- Don't write code and don't contact OpenAI. Report a table: claim, status, quote, URL.
```

## FAQ

### Can any app add Sign in with ChatGPT?

Not yet. OpenAI's docs say it's a limited trial for selected commercial partners. Other developers can apply through OpenAI's interest form.

### Can my app use a user's ChatGPT subscription to pay for AI?

Possibly, with approval. ChatGPT plan usage gives your app a token that spends the user's allowance on the Responses API. Open-source apps and selected private clients have access; paid or hosted apps need to ask.

### Does Sign in with ChatGPT work in a native iOS app?

OpenAI's docs don't describe a native mobile flow. A safe pattern is to run the sign-in on your website inside `ASWebAuthenticationSession` and hand the app your own session.

### Do I need Sign in with Apple if I add Sign in with ChatGPT on iOS?

Yes. It's a third-party login, so App Store guideline 4.8 asks for an equivalent private login option, which in practice is Sign in with Apple.

### What can't I send in a plan-funded Responses API request?

The docs say to omit `temperature`, `max_output_tokens` and `previous_response_id`, set `stream: true` and `store: false`, and not use hosted tools. Function tools work.

### What happens when the user's ChatGPT plan limit runs out?

The API returns `subscription_sharing_usage_limit_exceeded` with HTTP 429. Stop the request and point the user to their ChatGPT usage settings rather than switching billing silently.

## Next steps

Until approval comes, the two routes that already work are [bring-your-own-key with OpenRouter](/blogs/byok-openrouter-ai-agent-ios-app) and letting ChatGPT or Claude call your app's tools through an MCP server, which [the cloud relay plan](/blogs/mcp-relay-cloudflare-durable-objects) extends beyond Wi-Fi. If you're shipping on iOS, check [the App Review checklist for AI apps](/blogs/app-store-review-ai-app-checklist) for the login and consent rules this touches.
