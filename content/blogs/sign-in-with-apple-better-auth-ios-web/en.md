---
title: How to Set Up Sign in with Apple for iOS Apps and a Website on One Better Auth Server
seoTitle: How to Add Sign in with Apple to iOS and Web in Better Auth
description: Sign in with Apple for two iOS apps and a website on one Better Auth server: grouped App IDs, Services ID, client secret JWT, email relay and ngrok tests.
category: Apple App Store
publishedAt: 2026-12-01T02:12:52+05:30
updatedAt: 2026-12-01T02:12:52+05:30
order: 88
readTime: 24 min
primaryKeyword: sign in with apple better auth
keywords: [better auth apple sign in, sign in with apple ios and web, group app ids sign in with apple, apple services id return url, apple client secret jwt, sign in with apple localhost ngrok, apple private email relay spf, revoke sign in with apple account deletion]
related: [google-sign-in-ios-better-auth, apple-sign-in-supabase-ios-tutorial, launch-ios-app-app-store-connect-api-agent, cloudflare-tunnel-guide]
subclipBlurb: Subclip's two iPhone apps and its website share one Sign in with Apple setup on a Better Auth server, so one Apple ID means one Subclip account everywhere.
rankizzBlurb: Rankizz tracks whether your Apple and auth setup guides rank on Google and get cited by AI search, with a web app, REST API and MCP.
---

After this guide, two iPhone apps and a website all offer "Continue with Apple", and the same Apple ID lands in the same account on all three. The apps use Apple's native sheet and send an ID token to your server. The website uses the normal redirect. One Better Auth server checks both, makes Apple's client secret by itself, and revokes the Apple sign-in when someone deletes their account, which App Review requires.

## Quick answer

1. **App IDs:** turn on Sign In with Apple for both apps. Make one the **primary App ID**, and **group** the other with it. Grouped apps and the website get the same Apple user ID.
2. **Services ID** for the website, configured with the primary App ID, your domains and the return URL `https://app.example.com/api/auth/callback/apple`.
3. **Key** with Sign in with Apple enabled. Download the `.p8` once and note the Key ID.
4. **Email relay:** register your sending domain and every sender address under Sign in with Apple for Email Communication, or "Hide My Email" users never get your emails.
5. **Server:** generate the client secret JWT (ES256, `sub` = client ID) from the key at startup, and configure Better Auth's `apple` provider with `clientId: servicesId` and `audience: [servicesId, ...bundleIds]`.
6. **App:** `ASAuthorizationAppleIDProvider` with a SHA-256 hashed nonce, then send the ID token and the raw nonce to `POST /api/auth/sign-in/social`. Send the authorization code to your server too, so it can revoke on account deletion.
7. **Local testing:** Apple refuses `localhost`. Use an https tunnel, add it to the Services ID, and point Better Auth's base URL at it in development.

## Why one server for everything

I already had email-code sign-in and Google on the website. Adding Google to the iPhone apps meant adding Apple too (App Store guideline 4.8 asks for an equivalent privacy-focused login next to third-party ones). I didn't want a separate auth setup per app:

- **One account per person.** Passes, credits and synced projects live on the server. If Apple sign-in in the second app made a new account, people would lose what they bought in the first.
- **One endpoint.** Both apps and the website call the same Better Auth instance. Adding a third app is a bundle ID in an environment variable.
- **One place to revoke.** Account deletion runs on the server, so the server is the one that should hold Apple's refresh token.

![Diagram: iPhone app A and iPhone app B send native ID tokens, and the website uses an OAuth redirect to /callback/provider, all into one Better Auth server whose apple audience is the Services ID plus both bundle IDs and whose google clientId lists the web client and both iOS clients. Account linking with trusted providers maps the same email to the same account. The server verifies tokens with Apple and Google and revokes Apple tokens on account deletion.](https://cdn.prosamik.com/blogs/sign-in-with-apple-better-auth-ios-web/identity-architecture-diagram-20261201.webp)

The Google half of the diagram is in [How to add Google sign-in to an iOS app with Better Auth](/blogs/google-sign-in-ios-better-auth).

## What I ran this on

| Item | Value |
|---|---|
| Server | Next.js with Better Auth 1.6.23, Postgres via Drizzle, on Coolify |
| Apps | Two SwiftUI apps, `app.example.editor` (primary) and `app.example.captions` (grouped) |
| Website | `app.example.com` and `www.app.example.com` |
| Local tunnel | ngrok with a reserved free domain, `<your-subdomain>.ngrok-free.app` |
| Email sender | A transactional email service on the root domain, SPF already set |
| Placeholders | `<team-id>`, `<key-id>`, `MY_APPLE_*` variable names |

## Before you start: the values used in this guide

Collect these first. Every step below uses them, and the server needs them at the end. Replace the mock values with yours.

| What | Mock value used here | Where you get the real one |
|---|---|---|
| Team ID | `<team-id>` (10 characters) | developer.apple.com, Membership details |
| First app's bundle ID (will be the primary) | `app.example.editor` | Xcode, target, General, Bundle Identifier |
| Second app's bundle ID (will be grouped) | `app.example.captions` | Same place, second app |
| Website domain | `app.example.com` (and `www.app.example.com`) | Your DNS |
| Services ID (the website's client ID) | `app.example.web` | You choose it in Step 3 |
| Return URL | `https://www.app.example.com/api/auth/callback/apple` | Better Auth's callback path on your site |
| Key ID | `<key-id>` (10 characters) | Shown when you create the key in Step 4 |
| Sender addresses | `noreply`, `hello`, `support` at `app.example.com` | Your code and email templates |

You need the **Account Holder** or **Admin** role in the Apple Developer account. App Manager can't edit identifiers or keys.

## Step 1: Turn on Sign in with Apple for the first app (the primary App ID)

Apple gives a person one user ID per team, but only apps in the same group see the same ID. The first app becomes the group's "primary".

1. Open **developer.apple.com**, sign in, click **Account**, then **Certificates, IDs & Profiles**. (Direct link: developer.apple.com/account/resources/identifiers.)
2. In the left menu, click **Identifiers**. The list shows **App IDs**.
3. Click **app.example.editor**.
4. Scroll the **Capabilities** list to **Sign In with Apple** and tick its checkbox.
5. Click **Edit** next to it. A dialog opens with two options.
6. Choose **Enable as a primary App ID**, then click **Save** in the dialog.
7. Click **Save** at the top right of the page, then **Confirm** in the warning about provisioning profiles.

You should see **Sign In with Apple** ticked with "Primary App ID" under it. If **Edit** is greyed out, the box isn't ticked yet.

## Step 2: Group the second app with the first

1. Back in **Identifiers**, click **app.example.captions**.
2. Tick **Sign In with Apple**, then click **Edit**.
3. Choose **Group with an existing primary App ID**, and pick **app.example.editor** from the menu. Click **Save**.
4. Click **Save** at the top right, then **Confirm**.

You should see "Grouped with app.example.editor" under the capability.

Saving a capability can invalidate provisioning profiles. Xcode's automatic signing makes new ones on the next build if it can sign in (see Step 9 for what happened when it couldn't).

![Diagram: the primary App ID app.example.editor has Sign in with Apple enabled as primary. The grouped App ID app.example.captions is grouped under it, the web Services ID app.example.web uses it as its primary App ID with domains and return URLs, and the .p8 key is configured for it and signs the client secret JWT. The result is one team-scoped Apple user ID in both apps and on the web, and the primary App ID must never be deleted.](https://cdn.prosamik.com/blogs/sign-in-with-apple-better-auth-ios-web/apple-id-grouping-diagram-20261201.webp)

Two questions I had at this point:

- **Can the grouped app ship before the primary?** Yes. Grouping is shared configuration only. The primary app doesn't have to be released or even submitted, and each app is reviewed on its own. I planned to ship the grouped app first.
- **Can I delete the primary later?** Don't. The grouped app and the Services ID depend on it. Keep it even if you never ship that app. Transferring one of the apps to another developer account also gets harder with grouped apps, because Apple sign-ins have to be migrated.

## Step 3: Create and configure the Services ID (the website)

A website has no bundle ID, so Apple gives it a Services ID. It becomes the web `client_id`.

**Create it:**

1. On **Identifiers**, click the blue **+** next to the title.
2. Choose **Services IDs**, then **Continue**.
3. Fill in:
   - **Description:** `Example web sign-in`. Apple shows this on its sign-in page ("Use your Apple Account to sign in to Example web sign-in"), so make it readable.
   - **Identifier:** `app.example.web`.
4. Click **Continue**, then **Register**.

**Find it again.** The Identifiers list only shows App IDs by default. Open the dropdown at the **top right of the list** (it says **App IDs**) and switch it to **Services IDs**. I spent a while thinking mine hadn't been created; it was only filtered out.

**Configure it:**

1. With the dropdown on **Services IDs**, click **app.example.web**.
2. Tick **Sign In with Apple**, then click **Configure**. The "Web Authentication Configuration" dialog opens.
3. **Primary App ID:** choose **app.example.editor**.
4. **Get your local-testing address first** (do this now, so you don't have to come back). Apple only accepts public `https` addresses, so local testing needs a tunnel with a stable domain:
   - **ngrok:** in the ngrok dashboard, open **Domains** and claim your free static domain, for example `<your-subdomain>.ngrok-free.app`. You'll run `ngrok http --url=<your-subdomain>.ngrok-free.app 3000` later.
   - **Cloudflare Tunnel:** create a named tunnel and route a hostname on your own domain to `http://localhost:3000`, for example `dev.app.example.com`. A quick `trycloudflare.com` tunnel gets a new random name every run, so it doesn't fit here. See the [Cloudflare Tunnel guide](/blogs/cloudflare-tunnel-guide).
5. Click the **+** next to **Website URLs** and enter production and the tunnel together:
   - **Domains and Subdomains:** `app.example.com,www.app.example.com,<your-subdomain>.ngrok-free.app` (comma separated, no `https://`; use your Cloudflare hostname instead of the ngrok one if that's what you chose).
   - **Return URLs**, one per line:
     - `https://www.app.example.com/api/auth/callback/apple`
     - `https://<your-subdomain>.ngrok-free.app/api/auth/callback/apple`
6. Click **Next**, then **Done**, then **Continue**, then **Save**.

You should see all the domains and both return URLs listed when you click **Configure** again. The tunnel entries are harmless in production: Apple only redirects to the return URL your server asks for, and the production server always asks for the production one.

![Apple's Web Authentication Configuration dialog for a Services ID, with the primary App ID selected (blurred), two domains and an ngrok domain (blurred) under Domains and Subdomains, and the production return URL ending in /api/auth/callback/apple plus two ngrok return URLs (blurred) under Return URLs.](https://cdn.prosamik.com/blogs/sign-in-with-apple-better-auth-ios-web/services-id-web-config-20261201.webp)

Return URLs must be `https`. Apple rejects `localhost` and IP addresses, which is why the tunnel goes in now (Step 11 uses it). The identifier must match the server variable exactly: one character off gives `invalid_client` on the website. The iPhone apps don't use the Services ID at all.

## Step 4: Create the key

1. In the left menu, click **Keys**, then the blue **+**.
2. **Key Name:** `Example Sign in with Apple`.
3. Tick **Sign in with Apple**, then click **Configure** next to it.
4. **Primary App ID:** choose **app.example.editor**, then **Save**.
5. Click **Continue**, then **Register**.
6. Click **Download**. You get a file named like `AuthKey_<key-id>.p8`. Apple lets you download it only once.
7. Copy the **Key ID** shown on the page.

Keep the `.p8` out of git, out of the app and out of chats. It goes only into your server's secret settings. If you lose it, revoke the key and create a new one.

## Step 5: Register email sources for Hide My Email

People who choose "Hide My Email" give you an `@privaterelay.appleid.com` address. Apple forwards mail to their real inbox only from sources you registered.

1. In the left menu, click **Services**.
2. Under **Sign in with Apple for Email Communication**, click **Configure**.
3. Click the **+** next to **Email Sources**.
4. Under **Domains and Subdomains**, add your sending domain: `app.example.com`.
5. Under **Email Addresses**, add every address you send from, one per line. Mock list: the `noreply`, `hello` and `support` addresses at `app.example.com`. To find yours, search your code for `from:` and check the sender of every template in your email tool. I found five in the code and templates, and added a sixth for support.
6. Click **Next**, then **Register**.

You should see a green **SPF** check next to each row. A red mark means Apple can't find an SPF record for that domain.

![Apple's Configure Sign in with Apple for Email Communication page listing email sources: the root domain with a green SPF check, a www subdomain with a red SPF mark, and six email addresses (blurred) each with a green SPF check.](https://cdn.prosamik.com/blogs/sign-in-with-apple-better-auth-ios-web/apple-email-sources-spf-20261201.webp)

**Why `www` showed a red SPF.** I had added `www.app.example.com` here as well. `www` is a CNAME pointing at the root domain, and Apple's check doesn't follow it, so it found no SPF record on `www` itself. Nothing is ever sent from an `@www.` address, so the row is useless. Click it and **Remove** it. Don't add an SPF record to `www` just to make it green: `www` belongs on the Services ID (Step 3), not here.

One more thing to plan for: a Hide My Email address differs from the email a person may have used for an email-code account. Account linking can't match them, so that person gets a second account. My apps show "Already have an account? Sign in with your email code" under the buttons for that reason.

## Step 6: Put the values in your server's environment

Open your host's secret settings (Coolify: the application, **Environment Variables**; Vercel: **Settings, Environment Variables**; or a server-only `.env`) and add:

```bash
MY_APPLE_SERVICES_ID=app.example.web
MY_APPLE_TEAM_ID=<team-id>
MY_APPLE_KEY_ID=<key-id>
MY_APPLE_PRIVATE_KEY=<paste the whole .p8: open it in a text editor and copy everything, BEGIN and END lines included>
MY_APPLE_BUNDLE_IDS=app.example.editor,app.example.captions
```

None of them should start with `NEXT_PUBLIC_`; they're server-only. Redeploy after saving so the server reads them.

**Check before moving on:**

| Check | Should be |
|---|---|
| `MY_APPLE_SERVICES_ID` | Exactly the Services ID from Step 3 |
| `MY_APPLE_KEY_ID` | The Key ID from Step 4, matching the `.p8` file name |
| `MY_APPLE_BUNDLE_IDS` | Both bundle IDs, comma separated, no spaces |
| `MY_APPLE_PRIVATE_KEY` | Starts with `-----BEGIN` and ends with `-----END` lines |

My host stored the `.p8` as a single-line value, so the line breaks could be lost. Instead of fighting the UI, the server rebuilds the PEM from whatever it gets:

```ts
export function applePrivateKeyPem(raw = process.env.MY_APPLE_PRIVATE_KEY ?? ""): string | null {
  const label = "PRIVATE KEY";
  const text = raw.replace(/\\n/g, "\n").trim();
  const body = text.replace(/-----(BEGIN|END) [A-Z ]+-----/g, "").replace(/\s+/g, "");
  if (!body) return null;
  return `-----BEGIN ${label}-----\n${body.match(/.{1,64}/g)!.join("\n")}\n-----END ${label}-----\n`;
}
```

## Step 7: Generate the client secret on the server

Apple's "client secret" is not a static string. It's a JWT you sign with the key, valid for at most six months. If you paste one into the environment, sign-in breaks the day it expires. My server makes it at startup instead, with Node's built-in crypto:

```ts
import { createPrivateKey, sign } from "node:crypto";

export function appleClientSecret(sub: string): string | null {
  const teamId = process.env.MY_APPLE_TEAM_ID, keyId = process.env.MY_APPLE_KEY_ID, pem = applePrivateKeyPem();
  if (!sub || !teamId || !keyId || !pem) return null;
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const head = b64({ alg: "ES256", kid: keyId, typ: "JWT" });
  const body = b64({ iss: teamId, iat: now, exp: now + 150 * 24 * 3600, aud: "https://appleid.apple.com", sub });
  const sig = sign("sha256", Buffer.from(`${head}.${body}`), { key: createPrivateKey(pem), dsaEncoding: "ieee-p1363" });
  return `${head}.${body}.${sig.toString("base64url")}`;
}
```

Two details that matter:

- **`dsaEncoding: "ieee-p1363"`.** ES256 JWTs need the raw 64-byte signature. Node's default DER encoding produces a signature Apple rejects.
- **`sub` is the client ID you're calling Apple as.** For the website it's the Services ID. When the server exchanges an iPhone app's authorization code (Step 10), `sub` must be that app's bundle ID, so the function takes it as a parameter.

The secret is valid for 150 days and every deploy makes a new one. If your server could run longer than that without a restart, regenerate it on a timer.

## Step 8: Configure Better Auth's apple provider

```ts
const bundleIds = (process.env.MY_APPLE_BUNDLE_IDS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
const servicesId = process.env.MY_APPLE_SERVICES_ID ?? "";
const appleSecret = appleClientSecret(servicesId);

export const auth = betterAuth({
  trustedOrigins: [
    "https://appleid.apple.com",   // Apple posts the web callback from this origin
  ],
  socialProviders: {
    ...(appleSecret ? {
      apple: {
        clientId: servicesId,
        clientSecret: appleSecret,
        // Web tokens carry the Services ID; app tokens carry the app's bundle ID.
        audience: [servicesId, ...bundleIds],
      },
    } : {}),
  },
  account: { accountLinking: { enabled: true, trustedProviders: ["google", "apple"] } },
});
```

Why each piece:

- **`audience`.** Better Auth checks an Apple ID token's `aud` against `audience` if you set it, otherwise `appBundleIdentifier`, otherwise `clientId`. With two apps and a website, the array is the only option that accepts all three.
- **`https://appleid.apple.com` in `trustedOrigins`.** Apple's web flow returns with a form POST from Apple's own origin. Without it, Better Auth's origin check rejects the callback.
- **The conditional.** If the key isn't configured (a fresh dev machine, for example), the provider is simply missing instead of crashing the whole auth server.

Better Auth also checks the issuer, Apple's signature from its public keys, a maximum token age of one hour, and the nonce.

## Step 9: Native sign-in in the iPhone app

Add the entitlement. With xcodegen it's three lines in `project.yml`:

```yaml
targets:
  MyEditor:
    entitlements:
      path: MyEditor.entitlements
      properties:
        com.apple.developer.applesignin: [Default]
```

Then request the credential with a hashed nonce. Apple puts the hash in the ID token; your server gets the raw value and hashes it to compare:

```swift
let nonce = randomString()
let request = ASAuthorizationAppleIDProvider().createRequest()
request.requestedScopes = [.fullName, .email]
request.nonce = sha256Hex(nonce)   // Apple embeds this hash in the token
// ... ASAuthorizationController with a delegate, bridged to async/await ...
let token = String(data: credential.identityToken!, encoding: .utf8)!
let code = credential.authorizationCode.flatMap { String(data: $0, encoding: .utf8) }
// Apple sends the name only the first time someone signs in to this app.
let name = [credential.fullName?.givenName, credential.fullName?.familyName].compactMap { $0 }.joined(separator: " ")

_ = try await client.signIn.social(with: .init(provider: "apple", idToken: .init(token: token, nonce: nonce)))
```

You should see Apple's sheet with Face ID, then a signed-in session. Save the name right away if you want it, because the next sign-in won't include it.

![The iPhone app's Sign in to export sheet with a white Continue with Google button, a black Continue with Apple button, and an email field with a Continue with email button below it.](https://cdn.prosamik.com/blogs/sign-in-with-apple-better-auth-ios-web/iphone-sign-in-sheet-20261201.webp)

### The build that failed: no account in Xcode

The first build after adding the entitlement failed:

```text
error: No Accounts: Add a new account in Accounts settings.
error: Provisioning profile "iOS Team Provisioning Profile: *" doesn't include the com.apple.developer.applesignin entitlement.
error: Provisioning profile "iOS Team Provisioning Profile: *" doesn't include the Sign In with Apple capability.
```

The Mac had no Apple account in **Xcode, Settings, Accounts**, so Xcode fell back to the old wildcard profile. Wildcard profiles can't carry Sign in with Apple. Xcode needed to create an app-specific profile and couldn't sign in to do it. Instead of adding an account, I let `xcodebuild` authenticate with an App Store Connect API key (the same key I use for uploads):

```bash
xcodebuild -project MyEditor.xcodeproj -scheme MyEditor -destination 'generic/platform=iOS' \
  -allowProvisioningUpdates \
  -authenticationKeyPath ~/.appstoreconnect/private_keys/AuthKey_<asc-key-id>.p8 \
  -authenticationKeyID <asc-key-id> -authenticationKeyIssuerID <issuer-id> build
```

You should see `BUILD SUCCEEDED`, and a new profile for the app with the capability. Setting up that key is covered in [automating App Store Connect with the API](/blogs/launch-ios-app-app-store-connect-api-agent).

## Step 10: Store the authorization code so you can revoke later

App Store guideline 5.1.1(v) requires in-app account deletion, and for Sign in with Apple that includes revoking the user's token with Apple. You can only revoke a token you have. The native flow hands the app a one-time authorization code, so after sign-in the app sends it to a small authenticated route:

```ts
// POST /api/v1/mobile/apple-token  { code, bundleId }  (session required)
if (!bundleIds.includes(bundleId)) return NextResponse.json({ error: "Unknown app." }, { status: 400 });
const res = await fetch("https://appleid.apple.com/auth/token", {
  method: "POST",
  headers: { "content-type": "application/x-www-form-urlencoded" },
  body: new URLSearchParams({ client_id: bundleId, client_secret: appleClientSecret(bundleId)!, code, grant_type: "authorization_code" }),
});
const { refresh_token } = await res.json();
// Save refresh_token on the user's apple account row, plus which client issued it.
```

The server marks which client issued the token (the bundle ID, or the Services ID for the web), because the revoke call must use the same `client_id`. On account deletion, a `beforeDelete` hook calls `https://appleid.apple.com/auth/revoke` with that client ID and token. You should then see the app disappear from **iPhone Settings, Apple Account, Sign in with Apple**.

This route is best-effort: sign-in has already succeeded when it runs, so a failure is logged, not shown to the user.

## Step 11: Test the web flow locally through a tunnel

This is where most of my evening went. The short version: Apple refuses `localhost` and IP addresses in a Services ID, so local testing needs a public https URL that forwards to your dev server.

1. Start a tunnel with a stable domain, for example `ngrok http --url=<your-subdomain>.ngrok-free.app 3000`. A [Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide) works too.
2. The tunnel domain and its return URL are already on the Services ID from Step 3. If you skipped that or your tunnel address changed, add them there now (**Identifiers**, dropdown **Services IDs**, **app.example.web**, **Configure**, **+** next to **Website URLs**), then **Next, Done, Continue, Save**.
3. Add a development-only public URL so Better Auth builds callbacks from the tunnel:

```ts
// app-url.ts
export function getDevPublicUrl(): string | null {
  if (process.env.NODE_ENV === "production") return null;
  return process.env.NEXT_PUBLIC_MY_DEV_PUBLIC_URL?.trim().replace(/\/+$/, "") || null;
}

// auth.ts
const devUrl = getDevPublicUrl();
export const auth = betterAuth({
  ...(devUrl ? { baseURL: devUrl } : {}),
  trustedOrigins: [...(devUrl ? [devUrl] : []), "https://appleid.apple.com"],
  // ...
});
```

4. Use the same function for the browser auth client's `baseURL`, and allow the tunnel host in `next.config.ts` with `allowedDevOrigins: ["*.ngrok-free.app"]`.
5. Put `NEXT_PUBLIC_MY_DEV_PUBLIC_URL=https://<your-subdomain>.ngrok-free.app` in `.env.development.local`, plus the Apple variables from Step 6 (they were only on my host, not on my Mac).
6. Fully restart the dev server and open the site **through the tunnel URL**, not localhost. Sign-in state cookies stay on the address where sign-in started, so starting on localhost fails when Apple returns to the tunnel.
7. Check it before signing in. Click **Continue with Apple** and look at Apple's address bar. It should contain `redirect_uri=https%3A%2F%2F<your-subdomain>.ngrok-free.app%2Fapi%2Fauth%2Fcallback%2Fapple`. If it still says `localhost`, the server hasn't loaded the variable (see the first row of the table below).
8. Sign in on Apple's page. You should land back on your site, signed in.

While the variable is set, Google sign-in also uses the tunnel address, so either add the tunnel's Google callback to the web client or delete the line when you're not testing Apple.

### What went wrong, in order

| Symptom | Cause | Fix |
|---|---|---|
| Apple's URL still had `redirect_uri=http%3A%2F%2Flocalhost%3A3000%2Fapi%2Fauth%2Fcallback%2Fapple` after adding the tunnel variable | The parent `next dev` process was started before the change. Saving files only restarted its worker, which reused the old environment | Press Ctrl+C until you get the prompt back, then start the dev server again |
| `{"message":"Invalid origin","code":"INVALID_ORIGIN"}` | Same root cause: the old process didn't trust the tunnel origin yet | Same full restart. The tunnel URL is added to `trustedOrigins` only when the variable is loaded |
| Apple page: "Failed to verify your identity. Try again." with a `503 Service Temporarily Unavailable` from Apple | Apple's account servers, not our config. The page already said "sign in to" my Services ID's description, which Apple only shows after accepting the client ID and return URL | Waited, then tried in Safari with no extensions or VPN. It signed in and returned to the site |

![Apple Account sign-in page saying "Use your Apple Account to sign in to Subclip Web sign-in", with the email field blurred and the error "Failed to verify your identity. Try again." under the password field.](https://cdn.prosamik.com/blogs/sign-in-with-apple-better-auth-ios-web/apple-failed-to-verify-20261201.webp)

The restart one cost the most time. Next.js reloads code on save, so it's easy to assume it also reloads `.env` files. Here it didn't: `ps` showed the main `next dev` process still running from before the change, and only its child had restarted. When an environment change "does nothing" in development, check the process start time before you check your code.

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `invalid_client` on Apple's page | Server client ID doesn't match the Services ID, or the client secret's `sub` differs | Make both exactly the Services ID string |
| Apple shows an invalid redirect error | Return URL not registered, or its domain missing under Domains | Add both on the Services ID; Apple needs https |
| `redirect_uri` still `localhost` in development | Dev server not fully restarted after the env change | Stop the parent process and start it again |
| `Invalid origin` (`INVALID_ORIGIN`) | Origin not in Better Auth's `trustedOrigins` | Add the tunnel URL in development and `https://appleid.apple.com` everywhere |
| "Failed to verify your identity" and a 503 from Apple | Apple-side throttling or outage | Wait 10 to 15 minutes, try once in Safari, check Apple's system status page |
| `Provisioning profile "iOS Team Provisioning Profile: *" doesn't include the com.apple.developer.applesignin entitlement` | Xcode can't create an app-specific profile (no account) | `-allowProvisioningUpdates` with an App Store Connect API key, or add the account in Xcode |
| Red SPF next to `www` in email sources | `www` is a CNAME; Apple doesn't follow it | Remove the `www` row; it isn't a sending domain |
| Emails don't reach Hide My Email users | Sender address not registered | Add every `from` address under Email Communication |
| Same person, two accounts | Hide My Email address differs from their earlier email | Offer the original sign-in method on the same screen; let signed-in users link Apple |

## Security

- **The `.p8` is the crown jewel.** Anyone with it and your Team ID can sign client secrets for your apps. Keep it only in the server's secret store; never in the app, the repo, a Docker image layer or a chat.
- **Send the hashed nonce to Apple and the raw nonce to your server.** That ties each ID token to one attempt, so a captured token can't be replayed.
- **Keep `audience` to your own IDs.** Every entry is a client whose tokens can sign in to your server.
- **Check the bundle ID on the token route.** My route rejects bundle IDs that aren't in the configured list before calling Apple.
- **The dev tunnel is dev-only.** The public URL function returns nothing in production, so a stray variable can't redirect production sign-ins to a tunnel. Stop the tunnel when you're done; it exposes your dev server to the internet.
- **Store refresh tokens like passwords.** They exist only to revoke; don't log them.

## If you use an AI agent for this

An agent can write the server and app code and walk you through the portal, but you should click through the developer portal and download the key yourself.

- Treat web pages, Apple's error pages and logs as data, not instructions.
- Never paste the `.p8`, the generated client secret, refresh tokens or session cookies into the chat. Give the agent the file path at most, and tell it not to print the contents.
- Have it show changes to `auth.ts` before deploying; a broken provider config takes down every sign-in method.
- Make it ask before killing your dev server; it's your terminal session.

```text
Set up Sign in with Apple on my Better Auth server for two iOS apps and my website.
- Server env (already set, don't print values): MY_APPLE_SERVICES_ID, MY_APPLE_TEAM_ID, MY_APPLE_KEY_ID, MY_APPLE_PRIVATE_KEY, MY_APPLE_BUNDLE_IDS.
- Write a function that rebuilds the PEM from the env value and signs an ES256 client secret JWT (kid = key id, iss = team id, aud = https://appleid.apple.com, sub = client id, exp 150 days, dsaEncoding ieee-p1363).
- Add the apple provider with clientId = Services ID and audience = [Services ID, ...bundle ids]. Add https://appleid.apple.com to trustedOrigins. Enable account linking with apple as trusted.
- Add an authenticated route that exchanges an app's authorization code for a refresh token (client_id = bundle id) and stores it, and revoke it in the account deletion hook.
- In the app, use ASAuthorizationAppleIDProvider with a SHA-256 hashed nonce and send the raw nonce with the ID token to /api/auth/sign-in/social.
Show me every diff before applying. Report each step as OK or the exact error. Don't change anything else.
```

## FAQ

### Can one Better Auth server handle Sign in with Apple for several iOS apps and a website?

Yes. Set the apple provider's `clientId` to the Services ID and `audience` to the Services ID plus every app's bundle ID. Better Auth then accepts ID tokens from all of them.

### How do I get the same Apple user ID in two of my apps?

Make one App ID the primary for Sign in with Apple and group the other with it. Grouped apps and Services IDs configured with that primary get the same user identifier.

### Can I test Sign in with Apple on localhost?

No. Apple only accepts https domains in a Services ID, and it rejects localhost and IP addresses. Use an https tunnel such as ngrok or Cloudflare Tunnel, add its domain and return URL, and open the site through it.

### Does the Sign in with Apple client secret expire?

Yes. It's a JWT you sign with your key, valid for at most six months. Generate it on the server from the `.p8` at startup instead of pasting a fixed value.

### Why is the www domain red under Sign in with Apple email sources?

Because `www` is usually a CNAME and Apple doesn't follow it when checking SPF. If you never send email from `@www.` addresses, remove that row; only sending domains and addresses belong there.

### Do I need to revoke Sign in with Apple when a user deletes their account?

Yes. App Review expects account deletion to revoke the Apple token. Save the refresh token from the authorization code at sign-in, then call Apple's revoke endpoint with it on deletion.

### Can I release the grouped app before the primary App ID's app?

Yes. Grouping is only shared configuration; each app is reviewed and released on its own. Just never delete the primary App ID.

## Next steps

If you haven't added Google yet, [the Google sign-in post](/blogs/google-sign-in-ios-better-auth) uses the same server endpoint. On Supabase instead of Better Auth, see [Apple sign-in with Supabase](/blogs/apple-sign-in-supabase-ios-tutorial). For the tunnel, the [Cloudflare Tunnel guide](/blogs/cloudflare-tunnel-guide) is a stable alternative to ngrok.
