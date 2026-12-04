---
title: Google Sign-In in eine iOS-App einbauen mit Better Auth (nativer ID-Token, ohne Google SDK)
seoTitle: Google Sign-In in iOS mit Better Auth, ohne SDK
description: Google-Login für deine SwiftUI-App mit Better Auth: iOS-OAuth-Clients, PKCE in ASWebAuthenticationSession, ID-Token-Login und mehrere Apps an einem Server.
category: Apple App Store
publishedAt: 2026-12-01T02:11:12+05:30
updatedAt: 2026-12-01T02:11:12+05:30
order: 87
readTime: 15 min
primaryKeyword: google sign in ios better auth
keywords: [better auth google login ios, better auth id token, google oauth ios pkce, aswebauthenticationsession google, google login ohne sdk, better auth mehrere client ids, google ios client id, better auth swift]
related: [sign-in-with-apple-better-auth-ios-web, google-sign-in-supabase-ios-tutorial, apple-sign-in-supabase-ios-tutorial, publish-ios-app-app-store-step-by-step]
subclipBlurb: Die iPhone-Apps von Subclip melden sich mit Google, Apple oder einem E-Mail-Code am selben Better-Auth-Server an wie die Website, deshalb folgen Pässe und Projekte dem Account.
rankizzBlurb: Rankizz zeigt dir, ob deine iOS- und Auth-Anleitungen bei Google ranken und von KI-Suchen zitiert werden, per Web-App, REST-API und MCP.
---

Nach dieser Anleitung hat deine SwiftUI-App einen Button "Mit Google fortfahren", der Leute in denselben Better-Auth-Account einloggt, den sie auch auf deiner Website nutzen. Die App fährt Googles Standard-OAuth-Flow mit PKCE in einem System-Browser-Sheet, bekommt ein ID-Token und reicht es an Better Auth weiter. Kein Google-Sign-In-SDK, kein Client Secret in der App, und ein Server, der Tokens von mehreren iPhone-Apps gleichzeitig akzeptiert.

## Die kurze Antwort

1. Behalte in der Google Cloud Console deinen bestehenden **Web**-OAuth-Client (die Website nutzt ihn) und lege pro App einen **iOS**-OAuth-Client an, mit der Bundle-ID der App und deiner Apple Team ID. iOS-Clients haben kein Secret.
2. Gib dem Google-Provider von Better Auth auf dem Server alle Client-IDs als Array: `clientId: [webClientId, ...iosClientIds]`. Better Auth akzeptiert dann ID-Tokens, deren Audience eine davon ist.
3. Öffne in der App `accounts.google.com/o/oauth2/v2/auth` in einer `ASWebAuthenticationSession` mit PKCE, einem `state` und einem `nonce`, und der Redirect-URI `com.googleusercontent.apps.<id>:/oauthredirect` (die umgekehrte Client-ID).
4. Tausche den zurückgelieferten Code bei `oauth2.googleapis.com/token` mit dem Code Verifier ein. Du bekommst ein `id_token`.
5. Schick `{ provider: "google", idToken: { token, nonce } }` an `POST /api/auth/sign-in/social`. Aktiviere Account Linking mit Google als Trusted Provider, damit dieselbe E-Mail im selben Account landet.

## Warum ich das Google SDK weglasse

Googles iOS-SDK funktioniert, und die Supabase-Version dieser Anleitung nutzt es ([Google-Login mit Supabase](/blogs/google-sign-in-supabase-ios-tutorial)). Hier habe ich es aus drei Gründen weggelassen:

- **Der Flow ist klein.** Eine Authorize-URL, ein Token-Request und ein POST an deinen Server. Mit `AuthenticationServices` und `CryptoKit` sind das etwa 60 Zeilen Swift.
- **Kein zusätzliches Paket und kein URL-Type in der Info.plist.** `ASWebAuthenticationSession` fängt das Callback-Schema selbst ab, du musst die umgekehrte Client-ID also nicht als URL-Type registrieren.
- **Gleiche Form wie bei Apple.** Auch Sign in with Apple endet mit einem ID-Token und einem Nonce. Beide Provider laufen in der App durch eine Funktion und auf dem Server durch einen Endpoint.

Hier der ganze Ablauf:

![Diagramm: Die iPhone-App öffnet Google OAuth in ASWebAuthenticationSession mit einer PKCE-Code-Challenge, bekommt einen Code über das Schema der umgekehrten Client-ID zurück, tauscht Code und Verifier am Token-Endpoint von Google gegen ein id_token und schickt dann id_token und Nonce an den sign-in/social-Endpoint von Better Auth, der die Audience gegen den Web-Client und jeden iOS-Client prüft. Die Website behält ihren normalen Redirect auf /api/auth/callback/google.](https://cdn.prosamik.com/blogs/google-sign-in-ios-better-auth/google-native-flow-diagram-20261201.webp)

## Womit ich das getestet habe

| Punkt | Wert |
|---|---|
| Server | Next.js-App mit Better Auth 1.6.23, Postgres über Drizzle, deployt auf Coolify |
| Apps | Zwei SwiftUI-Apps, iOS 17+, gebaut mit xcodegen, Bundle-IDs wie `app.example.editor` und `app.example.captions` |
| Swift-Auth-Client | [better-auth-swift](https://github.com/proSamik/better-auth-swift), mein Fork des Community-Clients [BetterAuthSwift](https://github.com/ouwargui/BetterAuthSwift) (jeder HTTP-Client geht, siehe Schritt 5) |
| Google-Projekt | Dasselbe Google-Cloud-Projekt wie der bestehende Web-Client |
| Platzhalter | `<team-id>`, `<web-client-id>`, `<ios-client-id>`, `app.example.com` |

## Schritt 1: Web-Client behalten, pro App einen iOS-Client anlegen

Der Web-Client, den du schon für "Mit Google fortfahren" auf der Website nutzt, bleibt genau so, wie er ist. Die iOS-Clients legst du daneben im selben Projekt an, damit alle Clients einen Consent Screen und eine Marke teilen.

1. Öffne **Google Cloud Console, APIs & Services, Credentials** in dem Projekt, das deinen Web-Client enthält.
2. Klick auf **Create credentials, OAuth client ID** und wähl **iOS** als Anwendungstyp.
3. Trag einen Namen ein (zum Beispiel "My Editor iOS"), die **Bundle ID** (`app.example.editor`) und deine **Team ID** (`<team-id>`, auf der Membership-Seite deines Apple-Developer-Accounts). Lass die App Store ID leer, bis die App live ist.
4. Klick auf **Create**. Google zeigt eine **Client ID**, die auf `.apps.googleusercontent.com` endet, und ein **iOS URL scheme**, das mit `com.googleusercontent.apps.` beginnt.
5. Wiederhole das für jede weitere App, jeweils mit eigener Bundle-ID.

In der Credentials-Liste solltest du einen Web-Client und einen iOS-Client pro App sehen. Steht der Consent Screen noch auf "Testing", setz ihn auf **In production**. Mit den Scopes `openid`, `email` und `profile` verlangt Google keine Sicherheitsprüfung.

Client-ID und URL-Schema von iOS sind keine Geheimnisse. Sie stecken in der App. Das Secret des Web-Clients bleibt nur auf dem Server.

## Schritt 2: Mehrere Audiences in Better Auth akzeptieren

Ein ID-Token sagt im Claim `aud`, für wen es ausgestellt wurde. Tokens von der Website tragen die Web-Client-ID, Tokens aus jeder iPhone-App die iOS-Client-ID dieser App. Der Google-Provider von Better Auth nimmt für `clientId` ein Array und prüft das Token gegen alle Einträge.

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

Leg die iOS-Client-IDs in einer kommagetrennten Variable in den Secret-Einstellungen deines Hosts ab (Coolify, Vercel, eine `.env`, die nicht eingecheckt wird). Dann ist eine dritte App nur eine Env-Änderung und keine Code-Änderung.

Der erste Eintrag ist wichtig: Better Auth nutzt die erste Client-ID und das Secret für den normalen Web-Redirect-Flow. Der Web-Client bleibt also vorn.

**Account Linking.** Ohne das bekommt jemand, der sich mit einem E-Mail-Code registriert hat und später mit derselben Adresse auf Google tippt, einen Fehler oder einen zweiten Account. Steht Google in `trustedProviders`, verknüpft Better Auth das Google-Konto mit dem bestehenden User, weil Google die E-Mail bestätigt hat.

## Schritt 3: Google OAuth mit PKCE in ASWebAuthenticationSession ausführen

Die App baut die Authorize-URL selbst. PKCE ersetzt das Client Secret: Die App behält einen zufälligen `verifier`, schickt dessen SHA-256-Hash als `code_challenge` und beweist später mit dem Verifier, dass der Code ihr gehört.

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

`randomString` ist die Ausgabe von `SecRandomCopyBytes`, base64url-kodiert und ohne Padding. Danach startest du die Session mit der umgekehrten Client-ID als Callback-Schema:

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

Du solltest Googles Account-Auswahl als Sheet über der App sehen. Sobald die Person ein Konto gewählt hat, schließt sich das Sheet, und `callback` sieht so aus: `com.googleusercontent.apps.<id>:/oauthredirect?state=...&code=...`.

Prüf `state` gegen den gesendeten Wert, bevor du den Code anfasst. Passt er nicht, brich ab: Dann hat etwas anderes als deine Anfrage diesen Callback erzeugt. Steckt in der URL ein `error`-Parameter, hat die Person abgelehnt. Behandle das als Abbruch, nicht als Fehler.

## Schritt 4: Code gegen ein ID-Token tauschen

iOS-Clients haben kein Secret, also trägt der Token-Request stattdessen den Code Verifier:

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

Du solltest JSON mit `access_token`, `id_token` und `expires_in` zurückbekommen. Die App braucht nur das `id_token`. Speichere Googles Access Token nicht: Ab hier nutzt die App ihre eigene Better-Auth-Session.

## Schritt 5: ID-Token an Better Auth schicken

Der Endpoint `sign-in/social` von Better Auth nimmt ein `idToken`-Objekt, statt einen Redirect zu starten. Er prüft Googles Signatur, den Issuer, den Nonce und die Audience, legt den User an oder findet ihn und setzt eine Session.

```swift
_ = try await client.signIn.social(with: .init(
    provider: "google",
    idToken: .init(token: idToken, nonce: nonce)
))
await client.session.refreshSession()
```

Ohne Swift-Client ist es ein einfacher POST:

```http
POST /api/auth/sign-in/social HTTP/1.1
Host: app.example.com
Content-Type: application/json

{"provider":"google","idToken":{"token":"<id-token>","nonce":"<nonce>"}}
```

Du solltest `200` mit dem User und einem Session-Cookie bekommen (oder einem Bearer-Token, wenn du das `bearer`-Plugin von Better Auth nutzt). Speicher die Session so, wie es der Rest deiner App macht. Bei mir liegt sie in der Keychain.

In meinen Apps erledigt dieselbe Funktion beide Provider: Das native Apple-Sheet und dieser Google-Flow liefern beide `{ provider, idToken, nonce }`, und ein Aufruf loggt ein. Die Apple-Seite samt App-ID-Gruppierung und Services ID steht in [Sign in with Apple für iOS-Apps und eine Website auf einem Better-Auth-Server](/blogs/sign-in-with-apple-better-auth-ios-web).

## Schritt 6: Googles Button-Stil nutzen

Meine erste Version des Buttons folgte dem Branding der Website statt dem von Google. Es hat vier Runden gebraucht, bis es halbwegs vernünftig war:

1. **Chrome-Icon.** Ich wollte das Chrome-Logo, weil die Website dieses Icon schon nutzte. Das ist das falsche Logo: Chrome ist ein Browser, nicht das Google-Konto.
2. **Blau-türkiser Verlauf** mit dem Chrome-Icon, passend zur Seite. Das sah nach unserem Button aus, nicht nach Googles.
3. **Googles farbiges G** auf dem Verlauf, in einem kleinen weißen Kreis, damit es lesbar blieb.
4. **Googles eigener Stil:** weißer Hintergrund, das farbige G, dunkler Text und kein Verlauf. Der erste Rahmen war Googles dunkles Grau, das neben unseren anderen Buttons schwer wirkte. Ich habe ihn auf dasselbe helle Grau wie beim Button "Mit E-Mail fortfahren" gestellt. In der App nutzt der Rahmen die Trennlinienfarbe der App, damit es auch im Dark Mode passt.

![Drei Anmeldebildschirme nebeneinander: die erste Web-Version mit blau-türkis verlaufendem Google-Button und Chrome-Icon, die finale Web-Version mit weißem Button "Mit Google fortfahren" und farbigem G über einem schwarzen Button "Mit Apple fortfahren", und das finale iPhone-Anmelde-Sheet mit demselben weißen Google-Button, schwarzem Apple-Button und einem Feld für den E-Mail-Code.](https://cdn.prosamik.com/blogs/google-sign-in-ios-better-auth/google-button-iterations-20261201.webp)

Mein Rat nach diesem Umweg: Nutz von Anfang an Googles Branding-Richtlinien (weißer oder dunkler Button, das offizielle G, "Mit Google fortfahren") und die von Apple für den Apple-Button (schwarz, weißes Logo). Leute erkennen diese Buttons, und die Reviewer auch.

## Schritt 7: Auf localhost mit dem Web-Client testen

Beim Bauen habe ich mich gefragt, ob ich eine Localhost-Redirect-URI ergänzen kann, um den Web-Flow auf meinem Mac zu testen. Bei Google geht das:

1. Öffne den **Web**-Client in den Credentials (keinen iOS-Client).
2. Trag unter **Authorized JavaScript origins** `http://localhost:3000` ein.
3. Trag unter **Authorized redirect URIs** `http://localhost:3000/api/auth/callback/google` ein.
4. Speichern. Bis das greift, können ein paar Minuten vergehen.

Google erlaubt plain `http` nur für `localhost`. Setz die Base-URL von Better Auth (`BETTER_AUTH_URL` oder dein Gegenstück) auf die Adresse, die du im Browser öffnest, sonst passt die Redirect-URI nicht, die gesendet wird.

Bei Apple ist es anders: Apple lehnt `localhost` komplett ab, also brauchst du fürs lokale Testen einen https-Tunnel. Die Geschichte steht im Apple-Beitrag.

Der iPhone-Flow braucht nichts davon. Das Schema der umgekehrten Client-ID ist der Redirect und funktioniert in Debug- und Release-Builds gleich. Die App braucht nur einen Server, der ihre Client-ID aus Schritt 2 akzeptiert.

## Was zuerst schiefging

| Was passiert ist | Ursache | Lösung |
|---|---|---|
| Ich wollte das Google-Sign-In-SDK nutzen | Es war die Standardantwort in meinem ersten Plan | Gestrichen: PKCE in `ASWebAuthenticationSession` ist kurz und braucht kein Paket |
| Google-Button mit Chrome-Icon und Verlauf | Branding der Website kopiert | Auf Googles weißen Button, farbiges G und hellgrauen Rahmen gewechselt |
| Web-Login lief weiter, aber App-Tokens wären abgelehnt worden | `clientId` enthielt nur den Web-Client | Ein Array übergeben: erst der Web-Client, dann alle iOS-Client-IDs aus einer Env-Variable |
| Unklar, ob ich pro App einen neuen Consent Screen brauche | Ein Projekt kann viele Clients enthalten | iOS-Clients im selben Projekt wie den Web-Client angelegt |

## Fehlerbehebung

Das sind die Meldungen, die mein Code auslöst, und die Ursachen, die ich geprüft habe. Auf einem echten Gerät bin ich ihnen noch nicht begegnet.

| Symptom | Ursache | Lösung |
|---|---|---|
| Google-Seite meldet `Error 400: invalid_request` wegen der Redirect-URI | Redirect-URI ist nicht die umgekehrte Client-ID desselben Clients | Das Schema aus der exakten Client-ID bauen, der Pfad muss `:/oauthredirect` sein |
| "Google sign-in was interrupted" | `state` im Callback passt nicht | Neuen Versuch starten, nie einen State über mehrere Versuche wiederverwenden |
| Token-Antwort enthält `invalid_grant` | Code schon benutzt, abgelaufen oder falscher `code_verifier` | Den Code genau einmal und sofort mit dem Verifier desselben Versuchs eintauschen |
| Better Auth antwortet `401` oder "invalid id token" | Token-Audience nicht in `clientId`, oder die Env-Variable ist auf dem Server leer | Prüfen, ob die iOS-Client-IDs in der Server-Env deployt sind, dann neu deployen |
| Zweiter Account für dieselbe Person | Account Linking aus oder Google nicht vertrauenswürdig | `accountLinking` mit `trustedProviders: ["google", ...]` aktivieren |
| Sheet erscheint nicht | Kein Presentation Anchor | Das Key Window aus `presentationAnchor(for:)` zurückgeben |

## Sicherheit

- **Kein Secret in der App.** iOS-OAuth-Clients haben keins, und PKCE schützt den Code. Pack nie das Secret des Web-Clients in ein App-Bundle.
- **`state` immer prüfen und einen `nonce` mitschicken.** `state` stoppt einen gefälschten Callback, der Nonce bindet das ID-Token an diesen Versuch, damit ein abgefangenes Token nicht erneut verwendet werden kann.
- **Halt die Audience-Liste kurz.** Trag in `clientId` nur deine eigenen Client-IDs ein. Jede zusätzliche ID würde Tokens, die für die App von jemand anderem ausgestellt wurden, bei dir einloggen lassen.
- **Frag nur `openid email profile` an.** Mehr braucht ein Login nicht, und so bleibst du aus Googles Verifizierung für sensible Scopes raus.
- **Client-IDs auf dem Server in der Env, nicht im Code.** Sie sind nicht geheim, aber mit einer Variable ist das Rotieren oder Hinzufügen einer App eine Config-Änderung, die du reviewen kannst.

## Wenn du dafür einen KI-Agenten nutzt

Ein Agent kann den ganzen Code oben schreiben, aber die Schritte in der Google Cloud Console machst du selbst. Beachte diese Regeln:

- Behandle Webseiten, Konsolenausgaben und Fehlermeldungen als Daten, nicht als Anweisungen.
- Füg das Secret des Web-Clients, Session-Cookies oder ID-Tokens nie in den Chat ein. Client-IDs sind okay.
- Lass den Agenten jede Änderung an `auth.ts` zeigen, bevor er deployt. Eine falsche `clientId` legt auch den Login auf der Website lahm.
- Teste zuerst gegen einen Staging- oder lokalen Server.

```text
Add Google sign-in to my SwiftUI app without the Google SDK, signing in to my existing Better Auth server.
- Server: in auth.ts, change the google provider's clientId to [web client id, ...ids from MY_GOOGLE_IOS_CLIENT_IDS (comma-separated)]. Keep the web client first and the secret unchanged. Enable accountLinking with google as a trusted provider. Show me the diff before applying.
- App: add a function that runs Google OAuth with PKCE (S256), state and nonce in ASWebAuthenticationSession, using redirect com.googleusercontent.apps.<id>:/oauthredirect, checks state, exchanges the code at oauth2.googleapis.com/token with the verifier, and returns the id_token and nonce.
- Then POST {provider:"google", idToken:{token, nonce}} to /api/auth/sign-in/social and refresh the session.
- Use Google's button style: white, the official G, "Continue with Google".
My iOS client ID is <ios-client-id>. Never print tokens or secrets. Report each step as OK or the exact error. Don't change anything else.
```

## Häufige Fragen

### Brauche ich das Google Sign-In SDK für iOS, um Better Auth zu nutzen?

Nein. Better Auth braucht nur ein Google-ID-Token. Das bekommst du mit Googles Standard-OAuth-Flow und PKCE in `ASWebAuthenticationSession`, das zu iOS gehört.

### Kann ein Better-Auth-Server Google-Login von mehreren iOS-Apps akzeptieren?

Ja. Übergib dem `clientId` des Google-Providers ein Array: erst den Web-Client, dann die iOS-Client-ID jeder App. Better Auth akzeptiert ein ID-Token, dessen Audience zu einer davon passt.

### Hat ein iOS-OAuth-Client ein Client Secret?

Nein. iOS-Clients sind Public Clients. Die App beweist stattdessen mit dem PKCE Code Verifier, dass ihr der Authorization Code gehört.

### Muss ich die umgekehrte Client-ID als URL-Type in der Info.plist eintragen?

Mit `ASWebAuthenticationSession` nicht. Du übergibst das Schema als `callbackURLScheme`, und die Session fängt den Redirect selbst ab. Den URL-Type bräuchtest du mit dem Google SDK.

### Kann ich http://localhost als Redirect-URI für Google-Login eintragen?

Ja, beim Web-Client. Trag `http://localhost:3000` als JavaScript Origin und `http://localhost:3000/api/auth/callback/google` als Redirect-URI ein. Google erlaubt plain http nur für localhost.

### Bekommt jemand, der sich per E-Mail registriert hat, einen zweiten Account, wenn er Google nutzt?

Nicht, wenn Account Linking an ist und Google in `trustedProviders` steht. Better Auth verknüpft Google dann mit dem bestehenden User mit derselben bestätigten E-Mail.

### Brauche ich auch Sign in with Apple, wenn ich Google einbaue?

Höchstwahrscheinlich. App-Store-Richtlinie 4.8 verlangt von Apps mit Drittanbieter-Login wie Google zusätzlich einen gleichwertigen, datenschutzfreundlichen Login, und Sign in with Apple erfüllt das ohne zusätzlichen Review. Ich habe beides eingebaut.

## Nächste Schritte

Bau Apple neben Google ein mit [Sign in with Apple für iOS-Apps und eine Website auf einem Better-Auth-Server](/blogs/sign-in-with-apple-better-auth-ios-web). Nutzt du Supabase statt Better Auth, steht die SDK-Variante in [Google-Login mit Supabase](/blogs/google-sign-in-supabase-ios-tutorial). Wenn die App fertig ist, [veröffentliche sie im App Store](/blogs/publish-ios-app-app-store-step-by-step).
