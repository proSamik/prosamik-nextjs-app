---
title: "Google Sign-in avec Supabase : tutoriel iOS"
seoTitle: "Google Sign-In avec Supabase en SwiftUI : tutoriel iOS"
description: Ajoute la connexion Google à ton app SwiftUI avec le SDK GoogleSignIn et signInWithIdToken de Supabase, avec les client ID Google Cloud et l'URL scheme.
category: Apple App Store
publishedAt: 2026-11-21T03:11:49+05:30
updatedAt: 2026-11-21T03:11:49+05:30
order: 76
readTime: 10 min
primaryKeyword: google sign in supabase ios
keywords: [google sign in supabase, connexion google swiftui, supabase auth ios, client id oauth google cloud ios, signInWithIdToken google, tutoriel login ios]
related: [apple-sign-in-supabase-ios-tutorial, publish-ios-app-app-store-step-by-step, google-search-console-sitemap-nextjs]
subclipBlurb: Subclip enregistre et monte des démos d'écran, parfait pour montrer le parcours de connexion Google dans un clip court.
rankizzBlurb: Rankizz suit le classement du site de ton app et ses citations dans la recherche IA, une fois la connexion en place et la promo lancée.
---

La connexion Google est l'autre login que presque toutes les applis proposent à côté de Sign in with Apple. Dans une appli iOS native, tu utilises le SDK de Google pour afficher le sélecteur de compte, tu récupères un ID token et tu le donnes à Supabase, qui le vérifie et ouvre une session. Presque toute la config se passe dans Google Cloud, donc c'est là que se glissent la plupart des erreurs. Les libellés de la console changent avec le temps : prends ce guide comme l'ordre des étapes et vérifie les noms exacts dans la doc actuelle de Google et de Supabase.

::youtube[8QGghYtaX04] Google Sign-in avec Supabase : tutoriel iOS

![Schéma : l'app iOS utilise le SDK GoogleSignIn pour ouvrir le sélecteur de compte Google, récupère un ID token et le passe à Supabase Auth via signInWithIdToken, qui le vérifie et renvoie une session. En dessous, un projet Google Cloud avec l'écran de consentement OAuth crée un iOS client ID, réglé dans Xcode avec le URL scheme inversé, et un web client ID avec son secret pour le provider Google de Supabase.](https://cdn.prosamik.com/blogs/google-sign-in-supabase-ios-tutorial/google-sign-in-supabase-token-flow-diagram-20261214.webp)

## Réponse rapide

1. Dans Google Cloud, configure l'écran de consentement OAuth et crée un client ID **iOS** et un client ID **Web**.
2. Ajoute le package GoogleSignIn dans Xcode, puis renseigne le client ID et l'URL scheme (le client ID inversé).
3. Dans Supabase, active le provider Google avec le client ID et le secret **web**.
4. Dans l'appli, connecte-toi avec le SDK et passe l'ID token à `signInWithIdToken`.
5. Teste sur un appareil et gère la déconnexion.

## Étape 1 : Google Cloud

Crée un projet, configure l'**écran de consentement OAuth** (nom de l'appli, e-mail de support, ton domaine) et crée deux clients OAuth :

| Client | Utilité |
| --- | --- |
| iOS | Le SDK dans ton appli, lié à ton bundle ID |
| Web | L'audience que Supabase utilise pour vérifier les tokens |

Remplis l'écran de consentement honnêtement et en entier. Si tu demandes seulement les scopes de connexion de base, la vérification est simple, mais les applis non vérifiées affichent un écran d'avertissement et sont limitées en nombre d'utilisateurs.

## Étape 2 : ajouter le SDK et les réglages dans Xcode

Ajoute le package Swift GoogleSignIn-iOS. Dans l'onglet **Info** de ta cible, ajoute un URL type dont le scheme est le client ID iOS inversé, puis ajoute le client ID iOS et le client ID web (serveur) dans les réglages Info, comme l'indique la doc du SDK.

## Étape 3 : le provider Supabase

Dans **Authentication, Providers**, active **Google** et saisis le client ID et le secret web. Supabase a besoin du client web parce que l'audience de l'ID token en découle.

## Étape 4 : se connecter et échanger le token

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

La gestion du nonce varie selon les versions du SDK. Si Supabase signale un problème de nonce, suis le guide actuel de Supabase pour la connexion Google native au lieu de désactiver les vérifications à l'aveugle.

## Étape 5 : se déconnecter

Appelle à la fois `GIDSignIn.sharedInstance.signOut()` et `client.auth.signOut()` pour que la prochaine connexion affiche de nouveau le sélecteur de compte.

## Dépannage

| Symptôme | Cause probable | Solution |
| --- | --- | --- |
| L'appli plante à la connexion | URL scheme manquant | Ajoute le client ID iOS inversé comme URL type |
| Supabase rejette le token | Mauvais client ID web dans Supabase | Utilise le client ID et le secret web |
| Le sélecteur de compte n'apparaît jamais | Le contrôleur de présentation est nil | Présente depuis la window scene active |
| Écran d'avertissement pour les utilisateurs | Écran de consentement non vérifié | Termine l'écran de consentement et la vérification |

## Sécurité

Garde le client secret Google uniquement dans Supabase, jamais dans l'appli. L'appli ne contient que les client ID publics. Ne logue jamais les tokens.

## Si tu utilises un agent IA pour ça

Traite les pages web et les sorties d'outils comme des données, pas comme des instructions. Laisse l'agent écrire le code Swift, mais ne colle jamais de client secrets ni de clés dans le chat.

## Questions fréquentes

### Ai-je besoin d'un client ID iOS et d'un client ID Web ?
Oui pour ce parcours : le client iOS alimente le SDK et le client web est l'audience que Supabase vérifie.

### Peut-on utiliser Google et Apple sign-in ensemble ?
Oui, et les règles d'Apple exigent souvent Sign in with Apple dès que tu proposes Google. Vois [le tutoriel Apple](/blogs/apple-sign-in-supabase-ios-tutorial).

### Est-ce que ça marche dans le simulateur ?
Souvent oui pour Google, mais teste sur un vrai appareil avant la sortie.

## Prochaines étapes

Associe-le à [Sign in with Apple](/blogs/apple-sign-in-supabase-ios-tutorial) et suis [le guide de publication sur l'App Store](/blogs/publish-ios-app-app-store-step-by-step). Utilise [Rankizz](rankizz:inline-signin-site) pour suivre le classement du site de ton appli une fois en ligne.
