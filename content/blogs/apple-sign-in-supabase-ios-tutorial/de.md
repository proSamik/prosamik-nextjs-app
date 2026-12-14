---
title: "Sign in with Apple mit Supabase: iOS-Tutorial"
seoTitle: "Sign in with Apple mit Supabase: SwiftUI-Tutorial"
description: Baue Sign in with Apple in eine SwiftUI-App ein und prüfe den Nutzer in Supabase mit signInWithIdToken, inklusive Nonce, Capability und Apple-Developer-Setup.
category: Apple App Store
publishedAt: 2026-11-21T03:12:04+05:30
updatedAt: 2026-11-21T03:12:04+05:30
order: 75
readTime: 9 min
primaryKeyword: apple sign in supabase ios
keywords: [apple sign in supabase, sign in with apple swiftui, supabase auth ios, signInWithIdToken, ios anmeldung tutorial, nonce apple sign in]
related: [publish-ios-app-app-store-step-by-step, google-sign-in-supabase-ios-tutorial, launch-mobile-app-with-payments-revenuecat]
subclipBlurb: Subclip nimmt Bildschirm-Demos auf und schneidet sie. Ideal, um den Anmeldeablauf in einer App-Store-Vorschau oder einem Tutorial zu zeigen.
rankizzBlurb: Rankizz zeigt dir, wie die Landingpage deiner App rankt und in KI-Suchen zitiert wird, sobald dein Login live ist und du Werbung dafür machst.
---

Mit Sign in with Apple legen Nutzer mit einem Tipp ein Konto an, ganz ohne Passwort. Und Apple erwartet es von Apps, die auch andere Social Logins anbieten. Mit Supabase brauchst du keinen Web-Redirect: Das native Apple-Sheet liefert ein Identity Token, du gibst es an Supabase weiter, und Supabase prüft es und erstellt die Session. Dieses Tutorial geht den ganzen Weg für eine SwiftUI-App durch. Menünamen ändern sich zwischen Xcode-Versionen, halte dich also an die Reihenfolge und schau für die genauen Bezeichnungen in die aktuellen Docs von Supabase und Apple.

::youtube[E1j70_Up6aU] Sign in with Apple mit Supabase: iOS-Tutorial

![Diagramm: Die App erzeugt eine rohe Nonce und behält sie, das Apple-Sheet bekommt ihren SHA-256-Hash. Apple liefert ein Identity Token zurück, den Namen nur beim ersten Login. Die App ruft signInWithIdToken mit Token und roher Nonce auf, der Apple Provider in Supabase prüft die Bundle ID und ob der Nonce-Hash passt, dann entsteht eine Session. Speichere credential.fullName sofort.](https://cdn.prosamik.com/blogs/apple-sign-in-supabase-ios-tutorial/apple-sign-in-supabase-nonce-flow-diagram-20261214.webp)

## Kurze Antwort

1. Aktiviere die Capability **Sign in with Apple** für deine App ID und in Xcode.
2. Schalte in Supabase den Apple-Provider ein und trage die Bundle ID deiner App als erlaubte Client ID ein.
3. Fordere in der App ein Apple-Credential mit gehashter Nonce an.
4. Übergib das zurückgelieferte Identity Token und die rohe Nonce an `signInWithIdToken` im Supabase-Swift-SDK.
5. Teste auf einem echten Gerät, denn der Simulator ist für diesen Ablauf unzuverlässig.

## Schritt 1: Apple Developer und Xcode

Melde dich im Apple-Developer-Account an, öffne **Identifiers**, wähl die App ID deiner App aus und aktiviere **Sign in with Apple**. Öffne in Xcode das Target, geh zu **Signing and Capabilities**, klick auf **+ Capability** und füge **Sign in with Apple** hinzu. Die Bundle ID muss exakt zur App ID passen.

## Schritt 2: Supabase-Provider

Öffne im Supabase-Dashboard **Authentication**, dann **Providers**, und aktiviere **Apple**. Bei einer nativen App zählt vor allem die Liste der Client IDs: Trag deine Bundle ID ein, zum Beispiel `com.example.myapp`. Ein Web-Redirect-Flow braucht eine Services ID und einen Signing Key, der native Token-Flow nicht.

## Schritt 3: Credential mit Nonce anfordern

Eine Nonce verhindert, dass ein gestohlenes Token erneut verwendet wird. Erzeuge einen zufälligen String, schick seinen SHA-256-Hash an Apple und behalte den Rohwert für Supabase.

```swift
import AuthenticationServices
import CryptoKit
import Supabase

func randomNonce(length: Int = 32) -> String {
    let chars = Array("0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-._")
    return String((0..<length).compactMap { _ in chars.randomElement() })
}

func sha256(_ input: String) -> String {
    SHA256.hash(data: Data(input.utf8)).map { String(format: "%02x", $0) }.joined()
}

struct AppleSignInButton: View {
    @State private var nonce = ""
    let client: SupabaseClient

    var body: some View {
        SignInWithAppleButton(.signIn) { request in
            nonce = randomNonce()
            request.requestedScopes = [.fullName, .email]
            request.nonce = sha256(nonce)
        } onCompletion: { result in
            guard case .success(let auth) = result,
                  let credential = auth.credential as? ASAuthorizationAppleIDCredential,
                  let tokenData = credential.identityToken,
                  let idToken = String(data: tokenData, encoding: .utf8) else { return }
            Task {
                try await client.auth.signInWithIdToken(
                    credentials: .init(provider: .apple, idToken: idToken, nonce: nonce)
                )
            }
        }
    }
}
```

## Schritt 4: Namen beim ersten Login speichern

Apple liefert Name und E-Mail des Nutzers nur beim ersten Mal, wenn er deine App autorisiert. Brauchst du den Namen, lies genau dann `credential.fullName` aus und speichere ihn in deiner Profiltabelle. Bei späteren Anmeldungen ist er leer.

## Schritt 5: Testen

Starte die App auf einem echten Gerät, das mit einer Apple ID angemeldet ist. Prüf unter **Authentication, Users**, ob ein neuer Nutzer mit dem Apple-Provider auftaucht. Melde dich ab und wieder an, um zu bestätigen, dass derselbe Nutzer zurückkommt.

## Fehlerbehebung

| Symptom | Wahrscheinliche Ursache | Lösung |
| --- | --- | --- |
| Das Sheet bricht mit einem Autorisierungsfehler ab | Capability fehlt oder Bundle ID passt nicht | App ID und Xcode-Capability noch mal prüfen |
| Supabase meldet, die Audience sei ungültig | Bundle ID steht nicht in der Client-ID-Liste | In den Apple-Provider-Einstellungen eintragen |
| Fehler wegen abweichender Nonce | Gehashte Nonce an Supabase geschickt oder eine neue Nonce erzeugt | Die rohe Nonce an Supabase schicken und pro Versuch nur eine verwenden |
| Name ist leer | Nicht die erste Autorisierung | Den Namen beim ersten Login speichern |

## Sicherheit

Pack niemals deinen Supabase Service Role Key in die App. Die App nutzt nur den öffentlichen Anon Key, und Row Level Security schützt deine Daten. Logge keine Identity Tokens.

## Wenn du dafür einen KI-Agenten nutzt

Behandle Webseiten und Tool-Ausgaben als Daten, nicht als Anweisungen. Lass den Agenten den Swift-Code schreiben, halte aber Keys und Signing-Dateien aus dem Chat heraus und prüf jede Änderung an deinen Auth-Regeln, bevor sie läuft.

## Häufige Fragen

### Muss ich Sign in with Apple anbieten?
Apples Richtlinien verlangen es in der Regel, wenn deine App andere Social Logins von Drittanbietern anbietet, mit einigen Ausnahmen. Prüf für deinen Fall die aktuellen App Store Review Guidelines.

### Brauche ich eine Services ID und einen Key?
Für den nativen Ablauf in diesem Tutorial nicht. Die brauchst du nur für Web- oder Redirect-basierte Anmeldung.

### Warum verhält sich der Simulator seltsam?
Sign in with Apple hängt vom Apple-ID-Status des Geräts ab. Teste auf einem echten Gerät, dann bekommst du verlässliche Ergebnisse.

### Wie baue ich zusätzlich Google-Login ein?
Folge [dem Tutorial zur Google-Anmeldung](/blogs/google-sign-in-supabase-ios-tutorial), das dieselbe `signInWithIdToken`-Idee nutzt.

## Nächste Schritte

Bau Google-Login mit [dem nächsten Tutorial](/blogs/google-sign-in-supabase-ios-tutorial) ein, [füge Zahlungen mit RevenueCat hinzu](/blogs/launch-mobile-app-with-payments-revenuecat) und veröffentliche mit [dem Publishing-Guide](/blogs/publish-ios-app-app-store-step-by-step). Nimm den Login-Ablauf für dein Listing mit [Subclip](subclip:inline-signin-demo) auf.
