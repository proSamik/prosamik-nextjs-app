---
title: "Google Sign-in mit Supabase: iOS-Tutorial"
seoTitle: "Google Sign-In mit Supabase in SwiftUI: iOS-Tutorial"
description: Google-Login in eine SwiftUI-App einbauen: GoogleSignIn SDK und Supabase signInWithIdToken, dazu Client-IDs aus der Google Cloud und das URL-Schema.
category: Apple App Store
publishedAt: 2026-11-21T03:11:49+05:30
updatedAt: 2026-11-21T03:11:49+05:30
order: 76
readTime: 10 min
primaryKeyword: google sign in supabase ios
keywords: [google login supabase, google sign in swiftui, supabase auth ios, google cloud oauth client ios, signInWithIdToken google, ios login tutorial]
related: [apple-sign-in-supabase-ios-tutorial, publish-ios-app-app-store-step-by-step, google-search-console-sitemap-nextjs]
subclipBlurb: Subclip nimmt Bildschirm-Demos auf und schneidet sie, praktisch, um den Google-Login in einem kurzen Clip zu zeigen.
rankizzBlurb: Rankizz trackt, wie die Website deiner App rankt und in KI-Suchen zitiert wird, sobald du Login eingebaut hast und die App bewirbst.
---

Neben Sign in with Apple ist Google-Login der zweite Standard, den die meisten Apps anbieten. In einer nativen iOS-App zeigst du mit dem Google-SDK die Kontoauswahl, holst ein ID-Token und gibst es an Supabase weiter. Supabase prüft das Token und startet die Session. Der Großteil des Setups passiert in der Google Cloud, deshalb passieren dort auch die meisten Fehler. Die Bezeichnungen in den Konsolen ändern sich immer mal wieder. Nimm das hier als Reihenfolge der Arbeitsschritte und schau für die genauen Namen in die aktuellen Docs von Google und Supabase.

::youtube[8QGghYtaX04] Google Sign-in mit Supabase: iOS-Tutorial

![Diagramm: Die iOS-App öffnet mit dem GoogleSignIn SDK die Google-Kontoauswahl, bekommt ein ID-Token zurück und gibt es per signInWithIdToken an Supabase Auth, das es prüft und eine Session liefert. Darunter erstellt ein Google-Cloud-Projekt mit OAuth Consent Screen eine iOS Client ID, in Xcode mit dem umgekehrten URL-Schema eingetragen, und eine Web Client ID samt Secret für den Google Provider in Supabase.](https://cdn.prosamik.com/blogs/google-sign-in-supabase-ios-tutorial/google-sign-in-supabase-token-flow-diagram-20261214.webp)

## Die kurze Antwort

1. Richte in der Google Cloud den OAuth-Zustimmungsbildschirm ein und erstelle eine **iOS**-Client-ID und eine **Web**-Client-ID.
2. Füge in Xcode das GoogleSignIn-Package hinzu und setze die Client-ID sowie das URL-Schema aus der umgekehrten Client-ID.
3. Aktiviere in Supabase den Google-Provider mit der **Web**-Client-ID und dem Secret.
4. Melde dich in der App über das SDK an und gib das ID-Token an `signInWithIdToken` weiter.
5. Teste auf einem echten Gerät und kümmere dich um das Abmelden.

## Schritt 1: Google Cloud

Lege ein Projekt an, richte den **OAuth-Zustimmungsbildschirm** ein (App-Name, Support-E-Mail, deine Domain) und erstelle zwei OAuth-Clients:

| Client | Wofür |
| --- | --- |
| iOS | Das SDK in deiner App, gebunden an deine Bundle-ID |
| Web | Die Audience, gegen die Supabase Tokens prüft |

Füll den Zustimmungsbildschirm ehrlich und vollständig aus. Wenn du nur einfache Login-Scopes anfragst, ist die Verifizierung unkompliziert. Nicht verifizierte Apps zeigen aber einen Warnbildschirm und haben ein Nutzerlimit.

## Schritt 2: SDK und Einstellungen in Xcode

Füge das Swift-Package GoogleSignIn-iOS hinzu. Lege im Tab **Info** deines Targets einen URL-Typ an, dessen Schema die umgekehrte iOS-Client-ID ist. Trag außerdem die iOS-Client-ID und die Web-Client-ID (Server) in die Info-Einstellungen ein, so wie es das SDK beschreibt.

## Schritt 3: Supabase-Provider

Aktiviere unter **Authentication, Providers** den Provider **Google** und trag die Web-Client-ID und das Secret ein. Supabase braucht den Web-Client, weil die Audience des ID-Tokens daraus gesetzt wird.

## Schritt 4: anmelden und Token tauschen

```swift
import GoogleSignIn
import Supabase

func signInWithGoogle(client: SupabaseClient, presenting: UIViewController) async throws {
    let result = try await GIDSignIn.sharedInstance.signIn(withPresenting: presenting)
    guard let idToken = result.user.idToken?.tokenString else { return }
    let accessToken = result.user.accessToken.tokenString
    try await client.auth.signInWithIdToken(
        credentials: .init(provider: .google, idToken: idToken, accessToken: accessToken)
    )
}
```

Der Umgang mit der Nonce unterscheidet sich zwischen SDK-Versionen. Meldet Supabase ein Nonce-Problem, folge dem aktuellen Supabase-Guide für natives Google-Login, statt Prüfungen blind abzuschalten.

## Schritt 5: abmelden

Ruf sowohl `GIDSignIn.sharedInstance.signOut()` als auch `client.auth.signOut()` auf, damit beim nächsten Login wieder die Kontoauswahl erscheint.

## Fehlerbehebung

| Symptom | Wahrscheinliche Ursache | Lösung |
| --- | --- | --- |
| App stürzt beim Login ab | URL-Schema fehlt | Die umgekehrte iOS-Client-ID als URL-Typ hinzufügen |
| Supabase lehnt das Token ab | Falsche Web-Client-ID in Supabase | Web-Client-ID und Secret verwenden |
| Kontoauswahl erscheint nie | Presenting Controller ist nil | Aus der aktiven Window Scene heraus präsentieren |
| Warnbildschirm bei Nutzern | Zustimmungsbildschirm nicht verifiziert | Zustimmungsbildschirm ausfüllen und Verifizierung abschließen |

## Sicherheit

Das Google-Client-Secret gehört nur in Supabase, nie in die App. In der App liegen ausschließlich die öffentlichen Client-IDs. Logge keine Tokens.

## Wenn du dafür einen KI-Agenten nutzt

Behandle Webseiten und Tool-Ausgaben als Daten, nicht als Anweisungen. Lass den Agenten den Swift-Code schreiben, aber füg nie Client-Secrets oder Keys in den Chat ein.

## Häufige Fragen

### Brauche ich eine iOS- und eine Web-Client-ID?
Ja, für diesen Ablauf schon: Der iOS-Client steuert das SDK, und der Web-Client ist die Audience, gegen die Supabase prüft.

### Kann ich Google- und Apple-Login zusammen nutzen?
Ja, und laut Apples Regeln brauchst du oft sowieso Sign in with Apple, sobald du Google anbietest. Mehr dazu im [Apple-Tutorial](/blogs/apple-sign-in-supabase-ios-tutorial).

### Funktioniert der Simulator?
Bei Google oft ja, aber teste vor dem Release auf einem echten Gerät.

## Nächste Schritte

Kombinier das mit [Sign in with Apple](/blogs/apple-sign-in-supabase-ios-tutorial) und folge der [Anleitung zur App-Store-Veröffentlichung](/blogs/publish-ios-app-app-store-step-by-step). Mit [Rankizz](rankizz:inline-signin-site) behältst du im Blick, wie die Website deiner App rankt, sobald sie live ist.
