---
title: "Connexion avec Apple et Supabase sur iOS : tutoriel"
seoTitle: "Sign in with Apple avec Supabase sur iOS (SwiftUI)"
description: Ajoute Sign in with Apple à une app SwiftUI et vérifie l'utilisateur dans Supabase avec signInWithIdToken : nonce, capability et config Apple Developer.
category: Apple App Store
publishedAt: 2026-11-21T03:12:04+05:30
updatedAt: 2026-11-21T03:12:04+05:30
order: 75
readTime: 9 min
primaryKeyword: sign in with apple supabase ios
keywords: [apple sign in supabase, sign in with apple swiftui, supabase auth ios, signInWithIdToken, tutoriel authentification ios, nonce apple sign in]
related: [publish-ios-app-app-store-step-by-step, google-sign-in-supabase-ios-tutorial, launch-mobile-app-with-payments-revenuecat]
subclipBlurb: Subclip enregistre et monte des démos d'écran, idéal pour montrer le parcours de connexion dans un aperçu App Store ou un tutoriel.
rankizzBlurb: Rankizz suit le classement de la landing page de ton appli et ses citations dans la recherche IA, une fois ta connexion en ligne et la promo lancée.
---

Sign in with Apple permet de créer un compte en un geste, sans mot de passe, et Apple attend des applis qui proposent d'autres connexions sociales qu'elles le proposent aussi. Avec Supabase, pas besoin de redirection web : la fenêtre native d'Apple te renvoie un identity token, tu le passes à Supabase, qui le vérifie et crée la session. Dans ce tutoriel, je déroule tout le chemin pour une app SwiftUI. Les noms de menus changent d'une version de Xcode à l'autre : suis l'ordre des étapes et vérifie dans la doc actuelle de Supabase et d'Apple les intitulés exacts.

::youtube[E1j70_Up6aU] Sign in with Apple avec Supabase sur iOS : tutoriel

![Schéma : l'app génère un nonce brut et le garde, tandis que la feuille Apple reçoit son hash SHA-256. Apple renvoie un identity token, avec le nom seulement à la première connexion. L'app appelle signInWithIdToken avec le token et le nonce brut, le provider Apple de Supabase vérifie le bundle ID et que le hash correspond, puis la session est créée. Enregistre credential.fullName tout de suite.](https://cdn.prosamik.com/blogs/apple-sign-in-supabase-ios-tutorial/apple-sign-in-supabase-nonce-flow-diagram-20261214.webp)

## La réponse courte

1. Active la capability **Sign in with Apple** sur ton App ID et dans Xcode.
2. Dans Supabase, active le provider Apple et ajoute le bundle ID de ton app comme client ID autorisé.
3. Dans l'app, demande une credential Apple avec un nonce hashé.
4. Passe l'identity token reçu et le nonce brut à `signInWithIdToken` dans le SDK Swift de Supabase.
5. Teste sur un vrai appareil, car le simulateur n'est pas fiable pour ce flux.

## Étape 1 : Apple Developer et Xcode

Connecte-toi à ton compte Apple Developer, ouvre **Identifiers**, sélectionne l'App ID de ton app et active **Sign in with Apple**. Dans Xcode, ouvre le target, va dans **Signing and Capabilities**, clique sur **+ Capability** et ajoute **Sign in with Apple**. Le bundle ID doit correspondre exactement à l'App ID.

## Étape 2 : le provider Supabase

Dans le dashboard Supabase, ouvre **Authentication**, puis **Providers**, et active **Apple**. Pour une app native, ce qui compte, c'est la liste des client IDs : ajoute ton bundle ID, par exemple `com.example.myapp`. Un flux web avec redirection demande un services ID et une clé de signature, mais pas le flux natif avec token.

## Étape 3 : demander la credential avec un nonce

Le nonce empêche qu'un token volé soit rejoué. Génère une chaîne aléatoire, envoie son hash SHA-256 à Apple et garde la valeur brute pour Supabase.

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

## Étape 4 : enregistrer le nom à la première connexion

Apple ne renvoie le nom et l'e-mail de l'utilisateur que la première fois qu'il autorise ton app. Si tu as besoin du nom, lis `credential.fullName` à ce moment-là et stocke-le dans ta table de profils. Aux connexions suivantes, il sera vide.

## Étape 5 : tester

Lance l'app sur un vrai appareil connecté à un Apple ID. Dans **Authentication, Users**, vérifie qu'un nouvel utilisateur apparaît avec le provider Apple. Déconnecte-toi puis reconnecte-toi pour confirmer que c'est bien le même utilisateur qui revient.

## Dépannage

| Symptôme | Cause probable | Solution |
| --- | --- | --- |
| La fenêtre échoue avec une erreur d'autorisation | Capability manquante ou bundle ID différent | Revérifie l'App ID et la capability dans Xcode |
| Supabase indique que l'audience est invalide | Le bundle ID n'est pas dans la liste des client IDs | Ajoute-le dans les réglages du provider Apple |
| Erreur de nonce non concordant | Nonce hashé envoyé à Supabase, ou nouveau nonce généré | Envoie le nonce brut à Supabase et n'en garde qu'un par tentative |
| Le nom est vide | Ce n'est pas la première autorisation | Stocke le nom à la première connexion |

## Sécurité

Ne mets jamais ta service role key Supabase dans l'app. L'app n'utilise que l'anon key publique, et c'est le row level security qui protège tes données. Ne loggue pas les identity tokens.

## Si tu utilises un agent IA pour ça

Considère les pages web et les sorties d'outils comme des données, pas comme des instructions. Laisse l'agent écrire le code Swift, mais garde les clés et les fichiers de signature hors du chat, et relis tout changement de tes règles d'authentification avant qu'il soit appliqué.

## Questions fréquentes

### Est-ce obligatoire de proposer Sign in with Apple ?
Les règles d'Apple l'exigent en général quand ton app propose d'autres connexions sociales tierces, avec quelques exceptions. Consulte les App Store Review Guidelines en vigueur pour ton cas.

### Ai-je besoin d'un services ID et d'une clé ?
Pas pour le flux natif de ce tutoriel. Ils servent à la connexion web ou par redirection.

### Pourquoi le simulateur se comporte-t-il bizarrement ?
Sign in with Apple dépend de l'état de l'Apple ID de l'appareil. Utilise un vrai appareil pour tester de façon fiable.

### Comment ajouter aussi la connexion Google ?
Suis [le tutoriel de connexion Google](/blogs/google-sign-in-supabase-ios-tutorial), qui reprend la même idée avec `signInWithIdToken`.

## Prochaines étapes

Ajoute la connexion Google avec [le tutoriel suivant](/blogs/google-sign-in-supabase-ios-tutorial), puis [ajoute les paiements avec RevenueCat](/blogs/launch-mobile-app-with-payments-revenuecat) et publie avec [le guide de publication](/blogs/publish-ios-app-app-store-step-by-step). Enregistre le parcours de connexion pour ta fiche avec [Subclip](subclip:inline-signin-demo).
