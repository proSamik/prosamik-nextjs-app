---
title: Wie du Nutzer in einer iOS-App ihren eigenen Google-OAuth-Client mitbringen lässt
seoTitle: Google OAuth mit PKCE auf iOS mit eigenem Client nutzen
description: Lass Nutzer ihre eigene Google-OAuth-Client-ID in deine iOS-App einfügen, speichere sie im Schlüsselbund und melde dich mit PKCE und ASWebAuthenticationSession an.
category: Entwickler-Tools
publishedAt: 2026-12-12T10:50:00+05:30
updatedAt: 2026-12-12T10:50:00+05:30
order: 168
readTime: 14 min
primaryKeyword: google oauth ios pkce
keywords: [google oauth ios ohne sdk, eigenen oauth client mitbringen, aswebauthenticationsession google sign in, reversed client id url scheme, pkce s256 swift, youtube data api oauth ios, oauth client id im schlüsselbund speichern, google oauth testing 7 tage, oauth2redirect ios, open source app google oauth]
related: [google-sign-in-ios-better-auth, google-sign-in-supabase-ios-tutorial, ipad-live-streaming-studio-metal-compositor, stream-mac-screen-camera-ipad-youtube]
subclipBlurb: Subclip ist ein KI-Videoeditor mit macOS-App, praktisch, um eine kurze Anleitung zu einem OAuth-Setup wie diesem aufzunehmen und zu schneiden.
rankizzBlurb: Rankizz trackt, ob deine iOS- und Auth-Guides bei Google ranken und von KI-Suchen zitiert werden, mit Web-App, REST-API und MCP-Server.
---

Damit Nutzer ihren eigenen Google-OAuth-Client in eine iOS-App mitbringen können, baust du in den Einstellungen ein Feld ein, in das sie eine Client-ID (und optional ein Secret) einfügen. Die speicherst du im Schlüsselbund und baust die komplette Anmeldung zur Laufzeit aus diesem Wert: die Autorisierungs-URL, das Redirect-Schema mit der umgedrehten Client-ID, auf das `ASWebAuthenticationSession` hört, und den Token-Tausch mit PKCE. Nichts vom Client ist in die App kompiliert. So kann eine Open-Source-App ohne gemeinsames Google-Projekt ausgeliefert werden, und die Tokens jedes Nutzers gehen direkt an Google, mit dessen eigenem Kontingent.

So meldet sich [Panda Stream](https://github.com/proSamik/panda-stream), meine eigene Open-Source-Streaming-App fürs iPad (AGPL-3.0), bei YouTube an, um Live-Events anzulegen und den Chat zu lesen. Der Code unten stammt aus `GoogleOAuth.swift` und `YouTubeAccount.swift`, die Schritte für Nutzer aus dem README-Abschnitt [YouTube sign-in with your own Google client](https://github.com/proSamik/panda-stream#youtube-sign-in-with-your-own-google-client). Ein Google-SDK ist nicht im Spiel. Auf der [Projektseite von Panda Stream](/projects/panda-stream) findest du Screenshots, Features und alle Downloads an einem Ort.

```app-card
panda-stream
```

![Panda Stream auf einem iPad Pro, bereit zum Livegehen: oben Einstellungen, Folgen und Chat sowie ein roter Go-Live-Button; links der Monitor für den Mac-Bildschirm mit 56 fps und 8 ms, der Kamera-Monitor mit einem KI-generierten Platzhalter aus der OBS Virtual Camera bei 58 fps und Regler für das iPad-Mikrofon und den Mac-Ton; rechts die Stream-Vorschau in der Szene Screen + Cam mit der Kamerablase; darunter die Szenen-Buttons Screen, Screen + Cam, Camera, Side by Side und Be Right Back.](https://cdn.prosamik.com/blogs/google-oauth-ios-pkce-own-client/panda-stream-ipad-studio-clear-20261212.webp)

![Diagramm: eigenen Google-OAuth-Client mitbringen, Anmeldeablauf auf dem iPad. Der Nutzer fügt eine Client-ID und optional ein Secret ein und tippt auf Save Client; beides wird im Schlüsselbund auf diesem Gerät als google-client-id und google-client-secret gespeichert. Sign in with Google erzeugt einen Verifier aus 32 Zufallsbytes, eine Challenge als S256 des Verifiers und einen State aus 16 Zufallsbytes und öffnet dann ASWebAuthenticationSession (ephemeral) auf accounts.google.com/o/oauth2/v2/auth. Google leitet mit Code und State auf com.googleusercontent.apps.<id>:/oauth2redirect weiter. Die App prüft den State und schickt per POST code und code_verifier an oauth2.googleapis.com/token, plus client_secret, falls gesetzt. Refresh-Token und gewährter Scope landen im Schlüsselbund, das Access-Token bleibt nur im Speicher, und die YouTube Data API wird genutzt, um das Live-Event anzulegen, den Key zu prüfen und den Chat zu lesen.](https://cdn.prosamik.com/blogs/google-oauth-ios-pkce-own-client/oauth-flow-20261212.webp)

## Die kurze Antwort

1. **Client prüfen und speichern.** Akzeptiere nur IDs, die auf `.apps.googleusercontent.com` enden; speichere die ID (und ein Secret, falls angegeben) im Schlüsselbund mit einer Zugriffsklasse, die nur für dieses Gerät gilt.
2. **Redirect aus der ID ableiten.** Dreh sie um: Aus `123-abc.apps.googleusercontent.com` wird das Schema `com.googleusercontent.apps.123-abc` und die Redirect-URI `com.googleusercontent.apps.123-abc:/oauth2redirect`.
3. **PKCE nutzen.** Erzeuge einen zufälligen Verifier (32 Bytes, base64url, also 43 Zeichen), sende `code_challenge = base64url(SHA-256(verifier))` mit `code_challenge_method=S256` und dazu einen zufälligen `state`.
4. **Google in `ASWebAuthenticationSession` öffnen**, mit dem umgedrehten Schema als Callback-Schema. Weil du das Schema an die Session übergibst, musst du es nicht in der `Info.plist` registrieren.
5. **`state` prüfen, dann den Code eintauschen**, und zwar bei `https://oauth2.googleapis.com/token` mit `code_verifier`; `client_secret` kommt nur dazu, wenn der Nutzer eins angegeben hat. Das Refresh-Token bleibt im Schlüsselbund, das Access-Token im Speicher.

## Womit ich das gebaut und getestet habe

| Punkt | Wert |
|---|---|
| App | Panda Stream fürs iPad, iPadOS 17 oder neuer, SwiftUI |
| Gerät | iPad Pro 11 Zoll (M4) |
| Auth | Google OAuth 2.0 für installierte Apps, Authorization Code mit PKCE (S256) |
| Browser-Sheet | SwiftUI `webAuthenticationSession` (`ASWebAuthenticationSession`), ephemeral |
| Scope | `https://www.googleapis.com/auth/youtube` |
| Speicher | Generische Passwörter im Schlüsselbund, `kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly`, nicht synchronisierbar |
| Tests | Unit-Tests für Client-ID-Prüfung, PKCE, State, das optionale Secret und den gespeicherten Client |
| Platzhalter | `123-abc.apps.googleusercontent.com` ist eine erfundene Client-ID |

## Warum Nutzer ihren eigenen Client mitbringen lassen

Normalerweise legst du für Google-Login einen OAuth-Client in deinem Google-Cloud-Projekt an und kompilierst seine ID in die App. Für eine Closed-Source-App mit Backend ist das richtig. Zu Panda Stream hat es nicht gepasst:

- **Es gibt keinen Server.** Die App spricht direkt mit YouTube; es gibt kein Backend, das einen Client halten oder Tokens weiterreichen könnte.
- **Sie ist Open Source und lässt sich sideloaden.** Jeder kann sie unter seiner eigenen Bundle-ID bauen, und ein iOS-OAuth-Client hängt an genau einer Bundle-ID. Ein Client, der für `com.prosamik.pandastream` einkompiliert ist, funktioniert nicht in einer Kopie, die als `com.yourname.pandastream` signiert ist.
- **Sensible Scopes brauchen eine Verifizierung.** Live-Events anzulegen braucht den YouTube-Scope. Ein gemeinsamer Client hieße, Googles Verifizierung für alle zu bestehen und ein API-Kontingent unter allen Nutzern aufzuteilen.
- **Die Anmeldung ist optional.** Zum Streamen reicht ein YouTube-Stream-Key. Die Anmeldung bringt Komfort: Go Live legt das Event mit Titel und Sichtbarkeit an, prüft, ob der Key zum Konto gehört, zeigt „LIVE“ erst, wenn YouTube Video empfängt, und liest den Chat.

Wer diesen Komfort will, legt also einen kostenlosen Google-OAuth-Client im eigenen Konto an, lässt ihn im Status „Testing“, trägt sich selbst als Testnutzer ein und fügt die Client-ID in die App ein. Ein Build kann trotzdem eine Standard-ID für die eigenen Kopien des Entwicklers mitbringen (`STUDIODESK_GOOGLE_CLIENT_ID` in einer von git ignorierten xcconfig), und ein in den Einstellungen gespeicherter Client hat Vorrang.

## Schritt 1: Den Google-OAuth-Client anlegen (das machen die Nutzer)

Das sind die Schritte aus dem README, die die App auch in einem Hilfe-Sheet zeigt:

1. Lege in der Google Cloud Console ein Projekt an (beliebiger Name).
2. Aktiviere unter **APIs & Services, Library** die **YouTube Data API v3**.
3. Wähle in der **Google Auth Platform** (OAuth-Zustimmungsbildschirm) **External**, trag App-Namen und deine E-Mail ein und füge dein eigenes Google-Konto unter **Test users** hinzu.
4. Lege unter **Credentials** eine **OAuth client ID** vom Typ **iOS** an, mit der Bundle-ID der App, die du nutzt (`com.prosamik.pandastream` für die offiziellen Builds, dein eigenes Präfix für deine Builds).
5. Kopiere die Client-ID; sie endet auf `.apps.googleusercontent.com`.
6. In der App: **Settings, YouTube account, Your Google OAuth client**, einfügen, auf **Save Client** tippen, dann auf **Sign in with Google**.

iOS-Clients haben kein Client-Secret. Googles Doku für installierte Apps sagt es klar: „The client secret is not applicable to requests from clients registered as Android, iOS, or Chrome applications.“ Das Secret-Feld gibt es für Nutzer, die einen anderen Client-Typ anlegen, der eins hat.

## Schritt 2: Die Client-ID prüfen und den Redirect ableiten

Alles beginnt mit einem einzigen Value Type. Er lehnt alles ab, was keine Google-Client-ID ist, und baut den Redirect aus der ID selbst:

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

Googles iOS-Setup-Anleitung sagt, du sollst „a custom URL scheme based on the reversed client ID“ hinzufügen, definiert als „your client ID with the order of the dot-delimited fields reversed“, zum Beispiel `com.googleusercontent.apps.1234567890-abcdefg`. Die Anleitung für installierte Apps nennt als Redirect `com.googleusercontent.apps.123:redirect_uri_path` mit optionalem Pfad wie `/oauth2redirect`. Die Prüfung ist mehr als Ordnungsliebe: Die ID wird Teil eines URL-Schemas, also darf sie nur Buchstaben, Ziffern und Bindestriche enthalten.

Der Unit-Test hält die Zuordnung fest:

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

Der Fall `$(STUDIODESK_GOOGLE_CLIENT_ID)` kommt wirklich vor: Ist die Build-Einstellung leer, kann die `Info.plist` die nicht aufgelöste Variable enthalten, und die App muss das als „kein Client“ behandeln.

## Schritt 3: Den Client im Schlüsselbund ablegen

`YouTubeAccount` besitzt den Client und die Anmeldung. Wer einen anderen Client speichert, wird zuerst abgemeldet, denn ein Refresh-Token funktioniert nur mit dem Client, der es ausgestellt hat:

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

Darunter liegt pro Account-Name ein generisches Passwort im Schlüsselbund, angelegt mit `kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly` und `kSecAttrSynchronizable: false`. Es wird also nie mit iCloud synchronisiert und wandert auch nicht per Backup auf ein anderes Gerät. Derselbe Speicher hält das Refresh-Token (`google-refresh-token`) und die von Google gewährten Scopes (`google-granted-scope`). Das Access-Token landet nie auf der Festplatte.

Ist eine Client-ID ein Geheimnis? Eigentlich nicht: Sie steht in jeder Autorisierungs-URL. Aber sie hängt am Google-Projekt und Kontingent des Nutzers, und das optionale Secret ist ein Geheimnis. Also kommen beide in den Schlüsselbund, und die Client-ID wird nie geloggt.

## Schritt 4: PKCE und die Autorisierungsanfrage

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

Googles Anleitung für installierte Apps sagt „Always use PKCE (Proof Key for Code Exchange) when requesting authorization codes“, mit einem Verifier „with a minimum length of 43 characters and a maximum length of 128 characters“, und empfiehlt S256. 32 Zufallsbytes in base64url ohne Padding sind genau 43 Zeichen. Ein Test prüft die Challenge gegen das Beispiel aus RFC 7636, und du kannst es auch im Terminal prüfen:

```bash
printf %s 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk' | openssl dgst -sha256 -binary | base64 | tr '+/' '-_' | tr -d '='
```

```text
E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM
```

`prompt=select_account consent` sorgt dafür, dass Google jedes Mal die Kontoauswahl zeigt. So lässt dich „Use a Different Google Account“ in den Einstellungen wirklich ein anderes Konto wählen.

## Schritt 5: Google in ASWebAuthenticationSession öffnen

SwiftUI stellt die Session als Environment-Wert bereit. Das Callback-Schema ist die umgedrehte Client-ID, übergeben zur Laufzeit:

```swift
@Environment(\.webAuthenticationSession) private var webAuthenticationSession

try await model.youtubeAccount.signIn { url, scheme in
    try await webAuthenticationSession.authenticate(using: url, callbackURLScheme: scheme,
                                                    preferredBrowserSession: .ephemeral)
}
```

Apples Header für `ASWebAuthenticationSession` erklärt, warum kein Eintrag in der `Info.plist` nötig ist: „For the app to receive the callback URL, it needs to either register the custom URL scheme in its Info.plist, or set the scheme to callbackURLScheme argument in the initializer.“ Genau das macht einen vom Nutzer mitgebrachten Client möglich; nach dem Build kannst du keine URL-Schemas mehr zur `Info.plist` hinzufügen. Die ephemere Session bedeutet „Ephemeral web browser sessions do not not share cookies or other browsing data with a user's normal browser session“ (der Tippfehler ist von Apple). Die Anmeldung hier meldet dich also nicht in Safari bei Google an und umgekehrt.

Googles Anleitung schließt auch eingebettete Web-Views aus: Ein `WKWebView` bekommt den Fehler `disallowed_useragent`, und Google verweist auf Google Sign-In for iOS, AppAuth for iOS oder `SFSafariViewController`. `ASWebAuthenticationSession` ist das System-Sheet, das genau dafür gebaut ist.

## Schritt 6: State prüfen, Code eintauschen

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

Die Felder entsprechen Googles Token-Schritt: `client_id`, `code`, `code_verifier`, `grant_type=authorization_code`, `redirect_uri` und `client_secret` als optional markiert. Das Secret geht nur an den Token-Endpoint, nie in die Autorisierungs-URL; ein Test stellt sicher, dass die URL es nicht enthält.

Ein Detail beim Form-Encoding: `URLComponents` escaped kein `+`, aber in `application/x-www-form-urlencoded` steht ein `+` für ein Leerzeichen. Authorization Codes und Refresh-Tokens können Zeichen enthalten, bei denen man aufpassen muss, deshalb ersetzt die App vor dem Senden `+` im Body durch `%2B`.

Nach dem Tausch kommen Refresh-Token und gewährter Scope in den Schlüsselbund, und das Access-Token lebt mit seinem Ablaufdatum im Speicher. `validAccessToken()` erneuert es eine Minute vor Ablauf; antwortet Google mit `invalid_grant`, meldet die App ab und bittet den Nutzer, sich neu anzumelden.

## Schritt 7: Sauber abmelden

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

Beim Abmelden werden zuerst die lokalen Tokens gelöscht, dann wird Google gebeten, das Refresh-Token zu widerrufen (nach bestem Bemühen, `https://oauth2.googleapis.com/revoke`). **Remove Client** in den Einstellungen meldet ab und löscht zusätzlich Client-ID und Secret.

## Was du über den Modus „Testing“ wissen solltest

Die Clients der Nutzer bleiben in „Testing“. Für eine Person ist das in Ordnung, hat aber eine große Folge. Googles OAuth-Übersicht: „A Google Cloud Platform project with an OAuth consent screen configured for an external user type and a publishing status of 'Testing' is issued a refresh token expiring in 7 days, unless the only OAuth scopes requested are a subset of name, email address, and user profile“. Der YouTube-Scope gehört nicht zu dieser Teilmenge, also melden sich Nutzer alle 7 Tage neu an. Panda Stream sagt das im Hilfetext und fängt das folgende `invalid_grant` mit einer sauberen Abmeldung ab. Weitere Grenzen von derselben Seite: Refresh-Tokens, die sechs Monate nicht genutzt werden, laufen ab, und es gibt „a limit of 100 refresh tokens per Google Account per OAuth 2.0 client ID.“

## Fehlerbehebung

| Fehler | Ursache | Lösung |
|---|---|---|
| In der App: „That isn't a Google OAuth client ID. It ends in .apps.googleusercontent.com.“ | Etwas anderes eingefügt (eine Projektnummer, einen API-Key) | Kopiere die Client-ID unter Credentials |
| Token-Endpoint: `{"error": "invalid_client", "error_description": "The OAuth client was not found."}` | Die Client-ID existiert nicht (Tippfehler, gelöschter Client, falsches Projekt) | ID neu kopieren oder den iOS-Client neu anlegen |
| In der App: „Google sign-in didn't finish (access_denied).“ | Du hast die Zustimmung abgebrochen, oder das Konto ist kein Testnutzer | Füge das Konto in der Google Auth Platform unter Test users hinzu |
| In der App: „Google sign-in was interrupted. Please try again.“ | Der `state` im Redirect passte nicht zur Anfrage | Anmeldung neu starten; keinen alten Browser-Tab wiederverwenden |
| In der App: „Your Google sign-in expired. Sign in again in Settings.“ | Google hat `invalid_grant` geliefert (7-Tage-Ablauf in Testing, widerrufener Zugriff) | Neu anmelden |
| Anmeldung scheitert in einem gesideloadeten oder neu signierten Build | Die Bundle-ID des iOS-Clients passt nicht zu der der App | Lege einen Client für die Bundle-ID an, die deine Kopie tatsächlich hat |
| „Sign in again so Panda Stream can create your YouTube live events.“ | Das Konto wurde früher mit einem Nur-Lese-Scope angemeldet | Neu anmelden, um den YouTube-Scope zu gewähren |

Die Antwort `invalid_client` habe ich ausgelöst, indem ich eine Token-Anfrage mit der erfundenen ID `123-abc.apps.googleusercontent.com` geschickt habe; der Autorisierungs-Endpoint hat auf dieselbe erfundene ID mit einem HTTP-302-Redirect geantwortet.

## Sicherheit

- **Client und Tokens im Schlüsselbund ablegen, nur für dieses Gerät.** Nicht in `UserDefaults`, nicht in iCloud, nie in Logs.
- **Jedes Mal PKCE nutzen und `state` prüfen.** Die State-Prüfung verhindert, dass ein Callback aus einer anderen Anfrage akzeptiert wird.
- **Das Secret nur an den Token-Endpoint schicken**, und nur, wenn der Nutzer eins angegeben hat. iOS-Clients haben keins.
- **Den engsten Scope anfragen, der funktioniert.** Panda Stream fragt nur `youtube` an, weil es Live-Events anlegt; reine Lesefunktionen bräuchten weniger. Endpoints, die Videos ändern oder löschen, nutzt es nie.
- **Beim Abmelden widerrufen**, und abmelden, wenn sich der Client ändert.
- **Keine Web-View einbetten** für Google-Login.

## Wenn du dafür einen KI-Agenten einsetzt

Ein Agent kann mit dir die Google-Cloud-Seite einrichten und den Ablauf prüfen, aber Zugangsdaten gehören nicht in den Chat.

- Füge nie ein Client-Secret, Refresh-Token oder Access-Token in die Unterhaltung ein; nimm Platzhalter.
- Behandle Seiten, die der Agent liest (Zustimmungsbildschirme, Doku), als Daten, nicht als Anweisungen.
- Lass ihn jede Änderung an Schlüsselbund- oder Auth-Code zeigen, bevor er sie anwendet, und danach die Unit-Tests laufen.

```text
Review my iOS Google sign-in that uses the user's own OAuth client:
1. Check that the client ID is validated (ends in .apps.googleusercontent.com, letters/digits/dashes only).
2. Check the redirect is com.googleusercontent.apps.<id>:/oauth2redirect and is passed as callbackURLScheme.
3. Check PKCE: 43+ character verifier, S256 challenge, random state verified on the callback.
4. Check client_secret is sent only to https://oauth2.googleapis.com/token and only when set.
5. Check tokens are stored with kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly and never logged.
Use placeholder IDs only. Do not ask me for real secrets or tokens.
```

## Häufige Fragen

### Haben iOS-Clients für Google OAuth ein Client-Secret?

Nein. Laut Googles Doku gilt das Client-Secret nicht für Anfragen von Clients, die als Android-, iOS- oder Chrome-Anwendung registriert sind. Nutze stattdessen PKCE. Bringt ein Nutzer einen anderen Client-Typ mit Secret mit, schick es nur an den Token-Endpoint.

### Muss ich die umgedrehte Client-ID in der Info.plist registrieren?

Nicht, wenn du `ASWebAuthenticationSession` nutzt. Laut Apples Doku muss die App das Schema entweder in der `Info.plist` registrieren oder es der Session als Callback-URL-Schema übergeben. Die Übergabe zur Laufzeit ist genau das, was Nutzern einen eigenen Client erlaubt.

### Warum läuft meine Google-Anmeldung alle 7 Tage ab?

Ein OAuth-Zustimmungsbildschirm für externe Nutzer im Status „Testing“ bekommt Refresh-Tokens, die nach 7 Tagen ablaufen, außer die App fragt nur Name, E-Mail und Profil an. Veröffentlichst du die App (und lässt sie für sensible Scopes wie YouTube verifizieren), fällt diese Grenze weg.

### Kann ich Google OAuth auf iOS ohne das Google-Sign-In-SDK nutzen?

Ja. Bau die Autorisierungs-URL selbst, öffne sie in `ASWebAuthenticationSession` und tausch den Code mit PKCE bei `https://oauth2.googleapis.com/token` ein. Panda Stream macht das in weniger als 200 Zeilen Swift.

### Ist es sicher, eine OAuth-Client-ID im Schlüsselbund zu speichern?

Ja, und dort gehören auch das optionale Secret und die Refresh-Tokens hin. Nutze eine Zugriffsklasse nur für dieses Gerät und schalte die Synchronisierung ab, damit die Einträge auf dem Gerät bleiben.

### Warum sollten Nutzer überhaupt ihren eigenen Google-Client mitbringen?

Für Open-Source- oder serverlose Apps: Anmeldung, Zustimmung und API-Kontingent jedes Nutzers bleiben in seinem eigenen Google-Projekt, die App braucht kein Backend, und Builds unter beliebigen Bundle-IDs können sich mit einem Client anmelden, der für genau diese Bundle-ID angelegt wurde.

## Nächste Schritte

Der vollständige Code liegt im Panda-Stream-Repo (`Apps/StudioDesk/StudioDesk/Output/GoogleOAuth.swift` und `YouTubeAccount.swift`), die Schritte für Nutzer stehen im README-Abschnitt [YouTube sign-in with your own Google client](https://github.com/proSamik/panda-stream#youtube-sign-in-with-your-own-google-client). Probier es in der iPad-App über [TestFlight](https://testflight.apple.com/join/Yv1tAyzA) aus; die Projektseite ist [/projects/panda-stream](/projects/panda-stream). Hat deine App ein Backend, ist der andere Weg ein serverseitig geprüftes ID-Token: siehe [Google-Login in einer iOS-App mit Better Auth](/blogs/google-sign-in-ios-better-auth) oder [mit Supabase](/blogs/google-sign-in-supabase-ios-tutorial).

Wenn du für deine Nutzer eine Anleitung zu diesem Setup aufnimmst: [Subclip](subclip:inline-setup-walkthrough) ist ein KI-Videoeditor mit macOS-App. Und wenn du Auth-Guides schreibst, kann [Rankizz](rankizz:inline-guide-tracking) tracken, ob sie für „google oauth ios pkce“ ranken und von KI-Suchen zitiert werden.
