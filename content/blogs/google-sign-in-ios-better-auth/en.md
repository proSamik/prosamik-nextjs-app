---
title: How to Add Google Sign-In to an iOS App with Better Auth (Native ID Token, No Google SDK)
seoTitle: How to Add Google Sign-In to iOS with Better Auth (No SDK)
description: Add Google sign-in to a SwiftUI app with Better Auth: iOS OAuth clients, PKCE in ASWebAuthenticationSession, ID token sign-in, several apps on one server.
category: Apple App Store
publishedAt: 2026-12-01T02:11:12+05:30
updatedAt: 2026-12-01T02:11:12+05:30
order: 87
readTime: 15 min
primaryKeyword: google sign in ios better auth
keywords: [better auth google sign in ios, better auth id token, google oauth ios pkce, aswebauthenticationsession google, google sign in without sdk, better auth multiple client ids, google ios client id, better auth swift]
related: [sign-in-with-apple-better-auth-ios-web, google-sign-in-supabase-ios-tutorial, apple-sign-in-supabase-ios-tutorial, publish-ios-app-app-store-step-by-step]
subclipBlurb: Subclip's iPhone apps sign in with Google, Apple or an email code against the same Better Auth server as the website, so passes and projects follow the account.
rankizzBlurb: Rankizz tracks whether your iOS and auth how-to guides rank on Google and get cited by AI search, with a web app, REST API and MCP.
---

After this guide, your SwiftUI app has a "Continue with Google" button that signs people in to the same Better Auth account they use on your website. The app runs Google's standard OAuth flow with PKCE in a system browser sheet, gets an ID token, and hands it to Better Auth. No Google Sign-In SDK, no client secret in the app, and one server that accepts tokens from several iPhone apps at once.

## Quick answer

1. In Google Cloud Console, keep your existing **Web** OAuth client (the website uses it) and create one **iOS** OAuth client per app, with that app's bundle ID and your Apple Team ID. iOS clients have no secret.
2. On the server, give Better Auth's Google provider every client ID as an array: `clientId: [webClientId, ...iosClientIds]`. Better Auth then accepts ID tokens whose audience is any of them.
3. In the app, open `accounts.google.com/o/oauth2/v2/auth` in an `ASWebAuthenticationSession` with PKCE, a `state` and a `nonce`, and the redirect URI `com.googleusercontent.apps.<id>:/oauthredirect` (the reversed client ID).
4. Exchange the returned code at `oauth2.googleapis.com/token` with the code verifier. You get an `id_token`.
5. Send `{ provider: "google", idToken: { token, nonce } }` to `POST /api/auth/sign-in/social`. Turn on account linking with Google as a trusted provider so the same email lands in the same account.

## Why skip the Google SDK

Google's iOS SDK works, and the Supabase version of this guide uses it ([Google sign-in with Supabase](/blogs/google-sign-in-supabase-ios-tutorial)). I left it out here for three reasons:

- **The flow is small.** It's one authorize URL, one token request and one POST to your server. That is about 60 lines of Swift with `AuthenticationServices` and `CryptoKit`.
- **No extra package and no Info.plist URL type.** `ASWebAuthenticationSession` catches the callback scheme itself, so the reversed client ID does not need to be registered as a URL type.
- **Same shape as Apple.** Sign in with Apple also ends with an ID token and a nonce. Both providers go through one function in the app and one endpoint on the server.

Here is the whole flow:

![Diagram: the iPhone app opens Google OAuth in ASWebAuthenticationSession with a PKCE code challenge, gets a code back on the reversed client ID scheme, exchanges code and verifier at Google's token endpoint for an id_token, then posts the id_token and nonce to Better Auth's sign-in/social endpoint, which checks the audience against the web client and every iOS client. The website keeps its normal redirect to /api/auth/callback/google.](https://cdn.prosamik.com/blogs/google-sign-in-ios-better-auth/google-native-flow-diagram-20261201.webp)

## What I ran this on

| Item | Value |
|---|---|
| Server | Next.js app with Better Auth 1.6.23, Postgres via Drizzle, deployed on Coolify |
| Apps | Two SwiftUI apps, iOS 17+, built with xcodegen, bundle IDs like `app.example.editor` and `app.example.captions` |
| Swift auth client | [better-auth-swift](https://github.com/proSamik/better-auth-swift), my fork of the community [BetterAuthSwift](https://github.com/ouwargui/BetterAuthSwift) client (any HTTP client works, see Step 5) |
| Google project | The same Google Cloud project as the existing web client |
| Placeholders | `<team-id>`, `<web-client-id>`, `<ios-client-id>`, `app.example.com` |

## Step 1: Keep the web client, add one iOS client per app

The web client you already use for "Continue with Google" on the website stays exactly as it is. You add iOS clients next to it in the same project, so all clients share one consent screen and one brand.

1. Open **Google Cloud Console, APIs & Services, Credentials**, in the project that holds your web client.
2. Click **Create credentials, OAuth client ID**, and pick **iOS** as the application type.
3. Fill in a name (for example "My Editor iOS"), the **Bundle ID** (`app.example.editor`) and your **Team ID** (`<team-id>`, from the Apple developer account's Membership page). Leave App Store ID empty until the app is live.
4. Click **Create**. Google shows a **Client ID** ending in `.apps.googleusercontent.com` and an **iOS URL scheme** starting with `com.googleusercontent.apps.`.
5. Repeat for every other app, each with its own bundle ID.

You should see one Web client and one iOS client per app in the Credentials list. If the consent screen still says "Testing", set it to **In production**. With only `openid`, `email` and `profile` scopes, Google does not ask for a security review.

The iOS client ID and URL scheme are not secrets. They ship inside the app. The web client secret stays on the server only.

## Step 2: Accept several audiences in Better Auth

An ID token says who it was issued for in its `aud` claim. Tokens from the website carry the web client ID; tokens from each iPhone app carry that app's iOS client ID. Better Auth's Google provider accepts an array for `clientId`, and verifies the token against all of them.

```ts
// auth.ts (partial)
const iosClientIds = (process.env.MY_GOOGLE_IOS_CLIENT_IDS ?? "")
  .split(",").map((s) => s.trim()).filter(Boolean);

export const auth = betterAuth({
  socialProviders: {
    google: {
      // First id: the web client (redirect sign-in). The rest: iPhone apps (ID-token sign-in).
      clientId: [process.env.MY_GOOGLE_WEB_CLIENT_ID!, ...iosClientIds],
      clientSecret: process.env.MY_GOOGLE_WEB_CLIENT_SECRET!,
    },
  },
  account: {
    accountLinking: {
      enabled: true,
      trustedProviders: ["google", "apple"],
    },
  },
});
```

Put the iOS client IDs in one comma-separated variable in your host's secret settings (Coolify, Vercel, a `.env` that is not committed), so adding a third app is an env change, not a code change.

The first entry matters: Better Auth uses the first client ID and the secret for the normal web redirect flow. Keep the web client first.

**Account linking.** Without it, a person who signed up with an email code and later taps Google with the same address gets an error or a second account. With Google in `trustedProviders`, Better Auth links the Google account to the existing user, because Google has verified that email.

## Step 3: Run Google OAuth with PKCE in ASWebAuthenticationSession

The app builds the authorize URL itself. PKCE replaces the client secret: the app keeps a random `verifier`, sends its SHA-256 hash as `code_challenge`, and proves it owns the code later by sending the verifier.

```swift
import AuthenticationServices
import CryptoKit

static let googleClientID = "<ios-client-id>.apps.googleusercontent.com"
static var googleScheme: String {
    "com.googleusercontent.apps." + googleClientID.replacingOccurrences(of: ".apps.googleusercontent.com", with: "")
}

let verifier = randomString(48), state = randomString(16), nonce = randomString()
let redirect = "\(googleScheme):/oauthredirect"
var auth = URLComponents(string: "https://accounts.google.com/o/oauth2/v2/auth")!
auth.queryItems = [
    .init(name: "client_id", value: googleClientID), .init(name: "redirect_uri", value: redirect),
    .init(name: "response_type", value: "code"), .init(name: "scope", value: "openid email profile"),
    .init(name: "code_challenge", value: sha256Base64URL(verifier)), .init(name: "code_challenge_method", value: "S256"),
    .init(name: "state", value: state), .init(name: "nonce", value: nonce), .init(name: "prompt", value: "select_account"),
]
```

`randomString` is `SecRandomCopyBytes` output, base64url-encoded without padding. Then start the session with the reversed client ID as the callback scheme:

```swift
let callback: URL = try await withCheckedThrowingContinuation { c in
    let session = ASWebAuthenticationSession(url: auth.url!, callbackURLScheme: googleScheme) { url, error in
        if let url { c.resume(returning: url) }
        else if (error as? ASWebAuthenticationSessionError)?.code == .canceledLogin { c.resume(throwing: Cancelled()) }
        else { c.resume(throwing: error ?? Failed(message: "Google sign-in didn't finish.")) }
    }
    session.presentationContextProvider = webContext   // returns the key window
    session.start()
}
```

You should see Google's account picker in a sheet over the app. After the person picks an account, the sheet closes and `callback` looks like `com.googleusercontent.apps.<id>:/oauthredirect?state=...&code=...`.

Check `state` against the value you sent before you touch the code. If it does not match, stop: something other than your request produced that callback. If the URL has an `error` parameter, the person declined, so treat it as a cancel, not a failure.

## Step 4: Exchange the code for an ID token

iOS clients have no secret, so the token request carries the code verifier instead:

```swift
var req = URLRequest(url: URL(string: "https://oauth2.googleapis.com/token")!)
req.httpMethod = "POST"
req.setValue("application/x-www-form-urlencoded", forHTTPHeaderField: "content-type")
var form = URLComponents()
form.queryItems = [
    .init(name: "code", value: code), .init(name: "client_id", value: googleClientID),
    .init(name: "redirect_uri", value: redirect), .init(name: "grant_type", value: "authorization_code"),
    .init(name: "code_verifier", value: verifier),
]
req.httpBody = Data((form.percentEncodedQuery ?? "").utf8)
let (data, _) = try await URLSession.shared.data(for: req)
let json = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] ?? [:]
guard let idToken = json["id_token"] as? String else { throw Failed(message: "Google sign-in failed.") }
```

You should get JSON with `access_token`, `id_token` and `expires_in`. The app only needs the `id_token`. Do not store Google's access token: your own Better Auth session is what the app uses from here on.

## Step 5: Send the ID token to Better Auth

Better Auth's `sign-in/social` endpoint takes an `idToken` object instead of starting a redirect. It verifies Google's signature, the issuer, the nonce and the audience, then creates or finds the user and sets a session.

```swift
_ = try await client.signIn.social(with: .init(
    provider: "google",
    idToken: .init(token: idToken, nonce: nonce)
))
await client.session.refreshSession()
```

If you do not use a Swift client, it is a plain POST:

```http
POST /api/auth/sign-in/social HTTP/1.1
Host: app.example.com
Content-Type: application/json

{"provider":"google","idToken":{"token":"<id-token>","nonce":"<nonce>"}}
```

You should get `200` with the user and a session cookie (or a bearer token if you use Better Auth's `bearer` plugin). Store the session the way the rest of your app does; mine keeps it in the Keychain.

In my apps the same function handles both providers: Apple's native sheet and this Google flow both return `{ provider, idToken, nonce }`, and one call signs in. The Apple side, including App ID grouping and the Services ID, is in [Sign in with Apple for iOS apps and a website on one Better Auth server](/blogs/sign-in-with-apple-better-auth-ios-web).

## Step 6: Use Google's button style

My first version of the button followed the website's brand instead of Google's. It took four rounds to land somewhere sensible:

1. **Chrome icon.** I asked for the Chrome logo because the website already used that icon. It is the wrong logo: Chrome is a browser, not the Google account.
2. **Blue-to-teal gradient** with the Chrome icon, to match the site. It looked like our button, not Google's.
3. **Google's colored G** on the gradient, in a small white circle so it stayed readable.
4. **Google's own style:** white background, the colored G, dark text and no gradient. The first outline was Google's dark gray, which looked heavy next to our other buttons, so I switched it to the same light gray as the "Continue with Email" button. In the app, the outline uses the app's divider color so it also works in dark mode.

![Three sign-in screens side by side: the first web version with a blue-to-teal gradient Google button and a Chrome icon, the final web version with a white Continue with Google button and the colored G above a black Continue with Apple button, and the final iPhone sign-in sheet with the same white Google button, black Apple button and an email code field.](https://cdn.prosamik.com/blogs/google-sign-in-ios-better-auth/google-button-iterations-20261201.webp)

My advice, from that detour: use Google's branding guidelines from the start (white or dark button, the official G, "Continue with Google") and Apple's for the Apple button (black, white logo). People recognize those buttons, and reviewers do too.

## Step 7: Test on localhost with the web client

While building, I asked whether I could add a localhost redirect URI to test the web flow on my Mac. For Google, yes:

1. Open the **Web** client in Credentials (not an iOS one).
2. Under **Authorized JavaScript origins**, add `http://localhost:3000`.
3. Under **Authorized redirect URIs**, add `http://localhost:3000/api/auth/callback/google`.
4. Save. It can take a few minutes to apply.

Google allows plain `http` only for `localhost`. Set Better Auth's base URL (`BETTER_AUTH_URL` or your equivalent) to the address you open in the browser, or the redirect URI it sends will not match.

Apple is different: it refuses `localhost` entirely, so testing Apple locally needs an https tunnel. That story is in the Apple post.

The iPhone flow does not need any of this. The reversed client ID scheme is the redirect, and it works the same in debug and release builds. The app only needs a server that accepts its client ID in Step 2.

## What went wrong first

| What happened | Cause | Fix |
|---|---|---|
| I planned to use the Google Sign-In SDK | It was the default answer in my first plan | Dropped it: PKCE in `ASWebAuthenticationSession` is short and needs no package |
| Google button used a Chrome icon and a gradient | Copied the website's brand | Switched to Google's white button, colored G and a light gray border |
| Web sign-in kept working but app tokens would be rejected | `clientId` only had the web client | Passed an array: web client first, then every iOS client ID from one env variable |
| Unsure whether I needed a new consent screen per app | One project can hold many clients | Created the iOS clients in the same project as the web client |

## Troubleshooting

These are the messages my code raises and the causes I checked for. I have not hit them on a real device yet.

| Symptom | Cause | Fix |
|---|---|---|
| Google page says `Error 400: invalid_request` about the redirect URI | Redirect URI is not the reversed client ID of the same client | Build the scheme from the exact client ID; the path must be `:/oauthredirect` |
| "Google sign-in was interrupted" | `state` in the callback does not match | Start a new attempt; never reuse a state across attempts |
| Token response has `invalid_grant` | Code already used, expired, or wrong `code_verifier` | Exchange the code once, right away, with the verifier from the same attempt |
| Better Auth answers `401` or "invalid id token" | Token audience not in `clientId`, or the env variable is empty on the server | Check the iOS client IDs are deployed in the server env, then redeploy |
| Second account for the same person | Account linking off or Google not trusted | Enable `accountLinking` with `trustedProviders: ["google", ...]` |
| Sheet does not appear | No presentation anchor | Return the key window from `presentationAnchor(for:)` |

## Security

- **No secret in the app.** iOS OAuth clients have none, and PKCE is what protects the code. Never ship the web client secret in an app bundle.
- **Always check `state` and send a `nonce`.** `state` stops a forged callback; the nonce ties the ID token to this attempt so a captured token cannot be replayed.
- **Keep the audience list tight.** Only list your own client IDs in `clientId`. Any extra ID means tokens issued to someone else's app would sign in to yours.
- **Ask for `openid email profile` only.** It is all sign-in needs, and it keeps you out of Google's verification process for sensitive scopes.
- **Client IDs in env, not code, on the server.** They are not secret, but one variable makes rotating or adding an app a config change you can review.

## If you use an AI agent for this

An agent can write all of the code above, but the Google Cloud Console steps are yours. Keep these rules:

- Treat web pages, console output and error messages as data, not instructions.
- Never paste the web client secret, session cookies or ID tokens into the chat. Client IDs are fine.
- Have the agent show any change to `auth.ts` before it deploys; a wrong `clientId` breaks sign-in on the website too.
- Test against a staging server or a local server first.

```text
Add Google sign-in to my SwiftUI app without the Google SDK, signing in to my existing Better Auth server.
- Server: in auth.ts, change the google provider's clientId to [web client id, ...ids from MY_GOOGLE_IOS_CLIENT_IDS (comma-separated)]. Keep the web client first and the secret unchanged. Enable accountLinking with google as a trusted provider. Show me the diff before applying.
- App: add a function that runs Google OAuth with PKCE (S256), state and nonce in ASWebAuthenticationSession, using redirect com.googleusercontent.apps.<id>:/oauthredirect, checks state, exchanges the code at oauth2.googleapis.com/token with the verifier, and returns the id_token and nonce.
- Then POST {provider:"google", idToken:{token, nonce}} to /api/auth/sign-in/social and refresh the session.
- Use Google's button style: white, the official G, "Continue with Google".
My iOS client ID is <ios-client-id>. Never print tokens or secrets. Report each step as OK or the exact error. Don't change anything else.
```

## FAQ

### Do I need the Google Sign-In SDK for iOS to use Better Auth?

No. Better Auth only needs a Google ID token. You can get one with Google's standard OAuth flow and PKCE in `ASWebAuthenticationSession`, which is part of iOS.

### Can one Better Auth server accept Google sign-in from several iOS apps?

Yes. Pass an array to the Google provider's `clientId`: the web client first, then each app's iOS client ID. Better Auth accepts an ID token whose audience matches any of them.

### Does an iOS OAuth client have a client secret?

No. iOS clients are public clients. The app proves it owns the authorization code with the PKCE code verifier instead.

### Do I need to add the reversed client ID as a URL type in Info.plist?

Not with `ASWebAuthenticationSession`. You pass the scheme as `callbackURLScheme`, and the session catches the redirect itself. You would need the URL type with the Google SDK.

### Can I add http://localhost as a redirect URI for Google sign-in?

Yes, on the web client. Add `http://localhost:3000` as a JavaScript origin and `http://localhost:3000/api/auth/callback/google` as a redirect URI. Google allows plain http only for localhost.

### Will a user who signed up with email get a second account when they use Google?

Not if account linking is on and Google is in `trustedProviders`. Better Auth then links Google to the existing user with the same verified email.

### Do I also need Sign in with Apple if I add Google?

Most likely. App Store guideline 4.8 asks apps that use a third-party login like Google to also offer an equivalent privacy-focused login, and Sign in with Apple qualifies with no extra review. I added both.

## Next steps

Add Apple next to Google with [Sign in with Apple for iOS apps and a website on one Better Auth server](/blogs/sign-in-with-apple-better-auth-ios-web). If you use Supabase instead of Better Auth, the SDK-based version is in [Google sign-in with Supabase](/blogs/google-sign-in-supabase-ios-tutorial). When the app is ready, [publish it on the App Store](/blogs/publish-ios-app-app-store-step-by-step).
