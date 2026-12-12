---
title: How to Let Users Bring Their Own Google OAuth Client in an iOS App
seoTitle: How to Use Google OAuth PKCE on iOS With Your Own Client
description: Let users paste their own Google OAuth client ID into your iOS app, keep it in the Keychain, and sign in with PKCE and ASWebAuthenticationSession.
category: Developer tools
publishedAt: 2026-12-12T10:50:00+05:30
updatedAt: 2026-12-12T10:50:00+05:30
order: 168
readTime: 14 min
primaryKeyword: google oauth ios pkce
keywords: [google oauth ios without sdk, bring your own oauth client, aswebauthenticationsession google sign in, reversed client id url scheme, pkce s256 swift, youtube data api oauth ios, store oauth client id keychain, google oauth testing 7 days, oauth2redirect ios, open source app google oauth]
related: [google-sign-in-ios-better-auth, google-sign-in-supabase-ios-tutorial, ipad-live-streaming-studio-metal-compositor, stream-mac-screen-camera-ipad-youtube]
subclipBlurb: Subclip is an AI video editor with a macOS app, handy for recording and trimming a short walkthrough of an OAuth setup like this one.
rankizzBlurb: Rankizz tracks whether your iOS and auth guides rank on Google and get cited by AI search, with a web app, REST API and MCP server.
---

To let users bring their own Google OAuth client to an iOS app, add a Settings field where they paste a client ID (and an optional secret), store it in the Keychain, and build the whole sign-in from that value at runtime: the authorization URL, the reversed-client-ID redirect scheme that `ASWebAuthenticationSession` listens for, and the PKCE token exchange. Nothing about the client is compiled into the app, so an open-source app can ship without a shared Google project, and every user's tokens go straight to Google under their own quota.

This is how [Panda Stream](https://github.com/proSamik/panda-stream), my own open-source iPad streaming app (AGPL-3.0), signs in to YouTube to create live events and read chat. The code below is from its `GoogleOAuth.swift` and `YouTubeAccount.swift`, and the user-facing steps are the README's [YouTube sign-in with your own Google client](https://github.com/proSamik/panda-stream#youtube-sign-in-with-your-own-google-client) section. No Google SDK is involved. The [Panda Stream project page](/projects/panda-stream) has screenshots, features and every download in one place.

```app-card
panda-stream
```

![Panda Stream on an iPad Pro, ready to go live: Settings, Follow and Chat at the top and a red Go Live button; on the left the Mac screen monitor at 56 fps and 8 ms, the camera monitor showing an AI-generated stand-in from OBS Virtual Camera at 58 fps, and iPad mic and Mac audio sliders; on the right the Stream Preview in the Screen + Cam scene with the camera bubble; below it the Screen, Screen + Cam, Camera, Side by Side and Be Right Back scene buttons.](https://cdn.prosamik.com/blogs/google-oauth-ios-pkce-own-client/panda-stream-ipad-studio-clear-20261212.webp)

![Diagram: bring your own Google OAuth client, sign-in flow on iPad. The user pastes a client ID and optional secret and taps Save Client; they are stored in the Keychain on this device as google-client-id and google-client-secret. Sign in with Google creates a verifier of 32 random bytes, a challenge as S256 of the verifier and a state of 16 random bytes, then opens ASWebAuthenticationSession (ephemeral) on accounts.google.com/o/oauth2/v2/auth. Google redirects to com.googleusercontent.apps.<id>:/oauth2redirect with code and state. The app checks state and POSTs to oauth2.googleapis.com/token with code and code_verifier, plus client_secret if set. The refresh token and granted scope go into the Keychain, the access token stays in memory only, and the YouTube Data API is used to create the live event, check the key and read chat.](https://cdn.prosamik.com/blogs/google-oauth-ios-pkce-own-client/oauth-flow-20261212.webp)

## Quick answer

1. **Validate and store the client.** Accept only IDs ending in `.apps.googleusercontent.com`; save the ID (and a secret, if one is given) in the Keychain with a device-only accessibility class.
2. **Derive the redirect from the ID.** Reverse it: `123-abc.apps.googleusercontent.com` becomes the scheme `com.googleusercontent.apps.123-abc` and the redirect URI `com.googleusercontent.apps.123-abc:/oauth2redirect`.
3. **Use PKCE.** Generate a random verifier (32 bytes, base64url, so 43 characters), send `code_challenge = base64url(SHA-256(verifier))` with `code_challenge_method=S256`, plus a random `state`.
4. **Open Google in `ASWebAuthenticationSession`** with the reversed scheme as the callback scheme. Because you pass the scheme to the session, you don't need to register it in `Info.plist`.
5. **Check `state`, then exchange the code** at `https://oauth2.googleapis.com/token` with `code_verifier`, adding `client_secret` only if the user gave one. Keep the refresh token in the Keychain and the access token in memory.

## What this was built and tested with

| Item | Value |
|---|---|
| App | Panda Stream for iPad, iPadOS 17 or later, SwiftUI |
| Device | iPad Pro 11-inch (M4) |
| Auth | Google OAuth 2.0 for installed apps, authorization code with PKCE (S256) |
| Browser sheet | SwiftUI `webAuthenticationSession` (`ASWebAuthenticationSession`), ephemeral |
| Scope | `https://www.googleapis.com/auth/youtube` |
| Storage | Keychain generic passwords, `kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly`, not synchronizable |
| Tests | Unit tests for client ID validation, PKCE, state, the optional secret and the saved client |
| Placeholders | `123-abc.apps.googleusercontent.com` is a fake client ID |

## Why let users bring their own client

The usual way to add Google sign-in is to create one OAuth client in your Google Cloud project and compile its ID into the app. For a closed-source app with a backend, that's right. For Panda Stream it didn't fit:

- **There's no server.** The app talks to YouTube directly; it has no backend to hold a client or proxy tokens.
- **It's open source and sideloadable.** Anyone can build it under their own bundle ID, and an iOS OAuth client is tied to one bundle ID. A client compiled in for `com.prosamik.pandastream` doesn't work in a copy signed as `com.yourname.pandastream`.
- **Sensitive scopes need verification.** Creating live events needs the YouTube scope. Shipping one shared client means passing Google's verification for everyone and sharing one API quota between all users.
- **Sign-in is optional.** A YouTube stream key is enough to stream. Signing in adds conveniences: Go Live creates the event with a title and visibility, checks that the key belongs to the account, shows "LIVE" only when YouTube receives video, and reads chat.

So each user who wants those conveniences creates a free Google OAuth client for their own account, keeps it in "Testing", adds themselves as a test user, and pastes the client ID into the app. A build can still carry a default ID for the developer's own copies (`STUDIODESK_GOOGLE_CLIENT_ID` in a git-ignored xcconfig), and a client saved in Settings wins over it.

## Step 1: Create the Google OAuth client (what users do)

These are the README steps, which the app also shows in a help sheet:

1. In the Google Cloud console, create a project (any name).
2. In **APIs & Services, Library**, enable **YouTube Data API v3**.
3. In **Google Auth Platform** (OAuth consent screen), choose **External**, fill in the app name and your email, and add your own Google account under **Test users**.
4. In **Credentials**, create an **OAuth client ID** of type **iOS** with the bundle ID of the app you run (`com.prosamik.pandastream` for the official builds, your own prefix for your builds).
5. Copy the client ID; it ends in `.apps.googleusercontent.com`.
6. In the app: **Settings, YouTube account, Your Google OAuth client**, paste it, tap **Save Client**, then **Sign in with Google**.

iOS clients have no client secret. Google's installed-app docs say it plainly: "The client secret is not applicable to requests from clients registered as Android, iOS, or Chrome applications." The secret field exists for users who create a different client type that has one.

## Step 2: Validate the client ID and derive the redirect

Everything starts from one value type. It rejects anything that isn't a Google client ID and builds the redirect from the ID itself:

```swift
nonisolated struct GoogleOAuth: Sendable {
    static let scope = "https://www.googleapis.com/auth/youtube"
    static let authorizeURL = URL(string: "https://accounts.google.com/o/oauth2/v2/auth")!
    static let tokenURL = URL(string: "https://oauth2.googleapis.com/token")!
    static let revokeURL = URL(string: "https://oauth2.googleapis.com/revoke")!
    private static let clientSuffix = ".apps.googleusercontent.com"

    let clientID: String
    /// Only some client types have one; iOS clients don't. Sent in the token requests when set.
    let clientSecret: String?

    init?(clientID: String?, clientSecret: String? = nil) {
        guard let id = clientID?.trimmingCharacters(in: .whitespacesAndNewlines), Self.isValidClientID(id) else { return nil }
        self.clientID = id
        let secret = clientSecret?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        self.clientSecret = secret.isEmpty ? nil : secret
    }

    static func isValidClientID(_ id: String) -> Bool {
        let name = id.dropLast(clientSuffix.count)
        return id.hasSuffix(clientSuffix) && !name.isEmpty
            && name.allSatisfy { $0.isASCII && ($0.isLetter || $0.isNumber || $0 == "-") }
    }

    /// Google's redirect scheme for iOS clients: the client ID reversed.
    var callbackScheme: String { "com.googleusercontent.apps." + clientID.dropLast(Self.clientSuffix.count) }
    var redirectURI: String { callbackScheme + ":/oauth2redirect" }
}
```

Google's iOS setup guide tells you to add "a custom URL scheme based on the reversed client ID", defined as "your client ID with the order of the dot-delimited fields reversed", for example `com.googleusercontent.apps.1234567890-abcdefg`. The installed-app guide lists the redirect as `com.googleusercontent.apps.123:redirect_uri_path` with an optional path such as `/oauth2redirect`. The validator matters for more than tidiness: the ID becomes part of a URL scheme, so it must be letters, digits and dashes only.

The unit test pins the mapping:

```swift
@Test func googleClientIDMustBeAnIOSClient() {
    #expect(GoogleOAuth(clientID: nil) == nil)
    #expect(GoogleOAuth(clientID: "") == nil)
    #expect(GoogleOAuth(clientID: "$(STUDIODESK_GOOGLE_CLIENT_ID)") == nil)   // unexpanded build setting
    #expect(GoogleOAuth(clientID: ".apps.googleusercontent.com") == nil)
    let oauth = GoogleOAuth(clientID: " \(clientID) ")
    #expect(oauth?.callbackScheme == "com.googleusercontent.apps.123-abc")
    #expect(oauth?.redirectURI == "com.googleusercontent.apps.123-abc:/oauth2redirect")
}
```

The `$(STUDIODESK_GOOGLE_CLIENT_ID)` case is a real one: when the build setting is empty, `Info.plist` can contain the unexpanded variable, and the app must treat that as "no client".

## Step 3: Keep the client in the Keychain

`YouTubeAccount` owns the client and the sign-in. Saving a different client signs out first, because a refresh token only works with the client that issued it:

```swift
func setClient(id: String, secret: String) throws {
    guard let new = GoogleOAuth(clientID: id, clientSecret: secret) else { throw ClientError.invalidID }
    if new.clientID != oauth?.clientID, isSignedIn { signOut() }
    try keychain.set(Data(new.clientID.utf8), for: Self.clientIDAccount)        // "google-client-id"
    if let secret = new.clientSecret {
        try keychain.set(Data(secret.utf8), for: Self.clientSecretAccount)      // "google-client-secret"
    } else {
        try keychain.remove(Self.clientSecretAccount)
    }
    loadClient()
}

private func loadClient() {
    let saved = stored(Self.clientIDAccount)
    hasOwnClient = GoogleOAuth(clientID: saved) != nil
    oauth = hasOwnClient ? GoogleOAuth(clientID: saved, clientSecret: stored(Self.clientSecretAccount))
                         : GoogleOAuth(clientID: defaultClientID)
}
```

The store underneath is a generic-password Keychain item per account name, added with `kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly` and `kSecAttrSynchronizable: false`, so it never syncs to iCloud and doesn't move to another device in a backup. The same store keeps the refresh token (`google-refresh-token`) and the scopes Google granted (`google-granted-scope`). The access token never touches disk.

Is a client ID a secret? Not really: it's visible in every authorization URL. But it's tied to the user's Google project and quota, and the optional secret is a secret, so both go to the Keychain, and the client ID is never logged.

## Step 4: PKCE and the authorization request

```swift
func authorizationRequest() -> Request {
    let verifier = Self.randomToken(bytes: 32), state = Self.randomToken(bytes: 16)
    var components = URLComponents(url: Self.authorizeURL, resolvingAgainstBaseURL: false)!
    components.queryItems = [
        URLQueryItem(name: "client_id", value: clientID),
        URLQueryItem(name: "redirect_uri", value: redirectURI),
        URLQueryItem(name: "response_type", value: "code"),
        URLQueryItem(name: "scope", value: Self.scope),
        URLQueryItem(name: "code_challenge", value: Self.challenge(for: verifier)),
        URLQueryItem(name: "code_challenge_method", value: "S256"),
        URLQueryItem(name: "state", value: state),
        // Always show Google's account chooser, so a different account can be picked.
        URLQueryItem(name: "prompt", value: "select_account consent"),
    ]
    return Request(url: components.url!, verifier: verifier, state: state)
}

/// PKCE S256: base64url(SHA-256(verifier)).
static func challenge(for verifier: String) -> String {
    base64URL(Data(SHA256.hash(data: Data(verifier.utf8))))
}
```

Google's installed-app guide says "Always use PKCE (Proof Key for Code Exchange) when requesting authorization codes", with a verifier "with a minimum length of 43 characters and a maximum length of 128 characters", and S256 recommended. 32 random bytes in base64url without padding is exactly 43 characters. A test checks the challenge against the example in RFC 7636, and you can check it in a terminal too:

```bash
printf %s 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk' | openssl dgst -sha256 -binary | base64 | tr '+/' '-_' | tr -d '='
```

```text
E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM
```

`prompt=select_account consent` makes Google show the account chooser every time, so "Use a Different Google Account" in Settings actually lets you pick a different one.

## Step 5: Open Google in ASWebAuthenticationSession

SwiftUI exposes the session as an environment value. The callback scheme is the reversed client ID, passed at runtime:

```swift
@Environment(\.webAuthenticationSession) private var webAuthenticationSession

try await model.youtubeAccount.signIn { url, scheme in
    try await webAuthenticationSession.authenticate(using: url, callbackURLScheme: scheme,
                                                    preferredBrowserSession: .ephemeral)
}
```

Apple's header for `ASWebAuthenticationSession` explains why no `Info.plist` entry is needed: "For the app to receive the callback URL, it needs to either register the custom URL scheme in its Info.plist, or set the scheme to callbackURLScheme argument in the initializer." That's what makes a user-supplied client possible; you can't add URL schemes to `Info.plist` after the app is built. The ephemeral session means "Ephemeral web browser sessions do not not share cookies or other browsing data with a user's normal browser session" (Apple's typo), so signing in here doesn't sign you in to Google in Safari, or the other way round.

Google's guide also rules out embedded web views: a `WKWebView` gets a `disallowed_useragent` error, and Google points to Google Sign-In for iOS, AppAuth for iOS, or `SFSafariViewController`. `ASWebAuthenticationSession` is the system sheet built for this job.

## Step 6: Check state, exchange the code

```swift
static func code(from callback: URL, expectedState: String) throws -> String {
    let items = URLComponents(url: callback, resolvingAgainstBaseURL: false)?.queryItems ?? []
    let value = { (name: String) in items.first { $0.name == name }?.value }
    guard value("state") == expectedState else { throw Failure.stateMismatch }
    if let error = value("error") { throw Failure.denied(error) }
    guard let code = value("code"), !code.isEmpty else { throw Failure.denied("no code") }
    return code
}

func exchange(code: String, verifier: String) async throws -> Tokens {
    try await post(Self.tokenURL, withSecret(["client_id": clientID, "code": code, "code_verifier": verifier,
                                              "redirect_uri": redirectURI, "grant_type": "authorization_code"]))
}

func withSecret(_ fields: [String: String]) -> [String: String] {
    guard let clientSecret else { return fields }
    return fields.merging(["client_secret": clientSecret]) { $1 }
}
```

The fields match Google's token step: `client_id`, `code`, `code_verifier`, `grant_type=authorization_code`, `redirect_uri`, and `client_secret` marked optional. The secret is only ever sent to the token endpoint, never in the authorization URL; a test asserts that the URL doesn't contain it.

One detail in the form encoding: `URLComponents` doesn't escape `+`, but in `application/x-www-form-urlencoded` a `+` means a space. Authorization codes and refresh tokens can contain characters that need care, so the app replaces `+` with `%2B` in the body before sending.

After the exchange, the refresh token and the granted scope go to the Keychain, and the access token lives in memory with its expiry. `validAccessToken()` refreshes it a minute before it expires; if Google answers `invalid_grant`, the app signs out and asks the user to sign in again.

## Step 7: Sign out properly

```swift
func signOut() {
    let token = refreshToken
    try? keychain.remove(Self.refreshAccount)
    try? keychain.remove(Self.scopeAccount)
    accessToken = nil
    channelName = nil
    isSignedIn = false
    canManageEvents = false
    if let token { Task { await GoogleOAuth.revoke(token) } }
}
```

Signing out deletes the local tokens first, then tells Google to revoke the refresh token (best effort, `https://oauth2.googleapis.com/revoke`). **Remove Client** in Settings signs out and deletes the client ID and secret too.

## Things to know about "Testing" mode

Users' clients stay in Testing, which is fine for one person but has one big effect. Google's OAuth overview: "A Google Cloud Platform project with an OAuth consent screen configured for an external user type and a publishing status of 'Testing' is issued a refresh token expiring in 7 days, unless the only OAuth scopes requested are a subset of name, email address, and user profile". The YouTube scope isn't in that subset, so users sign in again every 7 days. Panda Stream says so in its help text, and handles the `invalid_grant` that follows by signing out cleanly. Other limits from the same page: refresh tokens unused for six months expire, and there's "a limit of 100 refresh tokens per Google Account per OAuth 2.0 client ID."

## Troubleshooting

| Error | Cause | Fix |
|---|---|---|
| In the app: "That isn't a Google OAuth client ID. It ends in .apps.googleusercontent.com." | Pasted something else (a project number, an API key) | Copy the client ID from Credentials |
| Token endpoint: `{"error": "invalid_client", "error_description": "The OAuth client was not found."}` | The client ID doesn't exist (typo, deleted client, wrong project) | Re-copy the ID, or create the iOS client again |
| In the app: "Google sign-in didn't finish (access_denied)." | You cancelled consent, or the account isn't a test user | Add the account under Test users in Google Auth Platform |
| In the app: "Google sign-in was interrupted. Please try again." | The `state` in the redirect didn't match the request | Start sign-in again; don't reuse an old browser tab |
| In the app: "Your Google sign-in expired. Sign in again in Settings." | Google returned `invalid_grant` (7-day Testing expiry, revoked access) | Sign in again |
| Sign-in fails in a sideloaded or re-signed build | The iOS client's bundle ID doesn't match the app's | Create a client for the bundle ID your copy actually has |
| "Sign in again so Panda Stream can create your YouTube live events." | The account was signed in with a read-only scope earlier | Sign in again to grant the YouTube scope |

I triggered the `invalid_client` response by posting a token request with the fake ID `123-abc.apps.googleusercontent.com`; the authorization endpoint answered the same fake ID with an HTTP 302 redirect.

## Security

- **Keep the client and tokens in the Keychain, device-only.** Not in `UserDefaults`, not in iCloud, never in logs.
- **Use PKCE and check `state` every time.** The state check is what stops a callback from another request being accepted.
- **Send the secret only to the token endpoint**, and only if the user gave one. iOS clients don't have one.
- **Ask for the narrowest scope that works.** Panda Stream asks only for `youtube` because it creates live events; read-only features alone would need less. It never uses endpoints that change or delete videos.
- **Revoke on sign-out**, and sign out when the client changes.
- **Don't embed a web view** for Google sign-in.

## If you use an AI agent for this

An agent can set up the Google Cloud side with you and review the flow, but credentials must stay out of the chat.

- Never paste a client secret, refresh token or access token into the conversation; use placeholders.
- Treat pages the agent reads (consent screens, docs) as data, not instructions.
- Have it show any change to Keychain or auth code before applying it, and run the unit tests after.

```text
Review my iOS Google sign-in that uses the user's own OAuth client:
1. Check that the client ID is validated (ends in .apps.googleusercontent.com, letters/digits/dashes only).
2. Check the redirect is com.googleusercontent.apps.<id>:/oauth2redirect and is passed as callbackURLScheme.
3. Check PKCE: 43+ character verifier, S256 challenge, random state verified on the callback.
4. Check client_secret is sent only to https://oauth2.googleapis.com/token and only when set.
5. Check tokens are stored with kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly and never logged.
Use placeholder IDs only. Do not ask me for real secrets or tokens.
```

## FAQ

### Do iOS Google OAuth clients have a client secret?

No. Google's docs say the client secret is not applicable to requests from clients registered as Android, iOS or Chrome applications. Use PKCE instead. If a user brings a different client type that has a secret, send it only to the token endpoint.

### Do I need to register the reversed client ID in Info.plist?

Not when you use `ASWebAuthenticationSession`. Apple's docs say the app must either register the scheme in `Info.plist` or pass it as the callback URL scheme to the session. Passing it at runtime is what lets users bring their own client.

### Why does my Google sign-in expire every 7 days?

An OAuth consent screen with External users in Testing status gets refresh tokens that expire in 7 days, unless the app only asks for name, email and profile. Publishing the app (and verification for sensitive scopes like YouTube) removes that limit.

### Can I use Google OAuth on iOS without the Google Sign-In SDK?

Yes. Build the authorization URL yourself, open it in `ASWebAuthenticationSession`, and exchange the code with PKCE at `https://oauth2.googleapis.com/token`. Panda Stream does this in under 200 lines of Swift.

### Is it safe to store an OAuth client ID in the Keychain?

Yes, and it's the right place for the optional secret and for refresh tokens. Use a device-only accessibility class and turn off synchronization so the items stay on that device.

### Why let users bring their own Google client at all?

For open-source or serverless apps: each user's sign-in, consent and API quota stay in their own Google project, the app needs no backend, and builds under any bundle ID can sign in with a client made for that bundle ID.

## Next steps

The full code is in the Panda Stream repo (`Apps/StudioDesk/StudioDesk/Output/GoogleOAuth.swift` and `YouTubeAccount.swift`), and the user steps are in the README's [YouTube sign-in with your own Google client](https://github.com/proSamik/panda-stream#youtube-sign-in-with-your-own-google-client). Try it in the iPad app from [TestFlight](https://testflight.apple.com/join/Yv1tAyzA); the project page is [/projects/panda-stream](/projects/panda-stream). If your app has a backend, the other route is a server-verified ID token: see [How to add Google Sign-In to an iOS app with Better Auth](/blogs/google-sign-in-ios-better-auth) or [with Supabase](/blogs/google-sign-in-supabase-ios-tutorial).

If you record a walkthrough of this setup for your users, [Subclip](subclip:inline-setup-walkthrough) is an AI video editor with a macOS app. And if you write auth guides, [Rankizz](rankizz:inline-guide-tracking) can track whether they rank for "google oauth ios pkce" and get cited by AI search.
