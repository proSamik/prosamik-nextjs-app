---
title: Comment ajouter Google Sign-In à une app iOS avec Better Auth (ID token natif, sans SDK Google)
seoTitle: Google Sign-In sur iOS avec Better Auth, sans SDK Google
description: Ajoute la connexion Google à une app SwiftUI avec Better Auth : clients OAuth iOS, PKCE, ID token et plusieurs apps sur un seul serveur.
category: Apple App Store
publishedAt: 2026-12-01T02:11:12+05:30
updatedAt: 2026-12-01T02:11:12+05:30
order: 87
readTime: 15 min
primaryKeyword: google sign in ios better auth
keywords: [better auth google sign in ios, better auth id token, google oauth ios pkce, aswebauthenticationsession google, connexion google sans sdk, better auth plusieurs client id, client id google ios, better auth swift]
related: [sign-in-with-apple-better-auth-ios-web, google-sign-in-supabase-ios-tutorial, apple-sign-in-supabase-ios-tutorial, publish-ios-app-app-store-step-by-step]
subclipBlurb: Les apps iPhone de Subclip se connectent avec Google, Apple ou un code par email sur le même serveur Better Auth que le site, donc les pass et les projets suivent le compte.
rankizzBlurb: Rankizz suit si tes guides iOS et auth se positionnent sur Google et sont cités par la recherche IA, avec une app web, une API REST et un MCP.
---

Après ce guide, ton app SwiftUI aura un bouton « Continuer avec Google » qui connecte les gens au même compte Better Auth que celui de ton site. L'app lance le flux OAuth standard de Google avec PKCE dans une feuille du navigateur système, récupère un ID token et le passe à Better Auth. Pas de SDK Google Sign-In, pas de client secret dans l'app, et un seul serveur qui accepte les tokens de plusieurs apps iPhone à la fois.

## La réponse courte

1. Dans Google Cloud Console, garde ton client OAuth **Web** actuel (celui du site) et crée un client OAuth **iOS** par app, avec le bundle ID de cette app et ton Apple Team ID. Les clients iOS n'ont pas de secret.
2. Côté serveur, donne au provider Google de Better Auth tous les client ID sous forme de tableau : `clientId: [webClientId, ...iosClientIds]`. Better Auth accepte alors les ID tokens dont l'audience est l'un d'eux.
3. Dans l'app, ouvre `accounts.google.com/o/oauth2/v2/auth` dans une `ASWebAuthenticationSession` avec PKCE, un `state` et un `nonce`, et l'URI de redirection `com.googleusercontent.apps.<id>:/oauthredirect` (le client ID inversé).
4. Échange le code reçu sur `oauth2.googleapis.com/token` avec le code verifier. Tu obtiens un `id_token`.
5. Envoie `{ provider: "google", idToken: { token, nonce } }` à `POST /api/auth/sign-in/social`. Active la liaison de comptes avec Google comme provider de confiance pour que le même email arrive dans le même compte.

## Pourquoi se passer du SDK Google

Le SDK iOS de Google fonctionne, et la version Supabase de ce guide l'utilise ([connexion Google avec Supabase](/blogs/google-sign-in-supabase-ios-tutorial)). Ici, je l'ai laissé de côté pour trois raisons :

- **Le flux est court.** C'est une URL d'autorisation, une requête de token et un POST vers ton serveur. Environ 60 lignes de Swift avec `AuthenticationServices` et `CryptoKit`.
- **Pas de package en plus, pas de URL type dans l'Info.plist.** `ASWebAuthenticationSession` intercepte elle-même le schéma du callback, donc pas besoin d'enregistrer le client ID inversé comme URL type.
- **Même forme qu'Apple.** Sign in with Apple finit aussi avec un ID token et un nonce. Les deux providers passent par une seule fonction dans l'app et un seul endpoint côté serveur.

Voici le flux complet :

![Schéma : l'app iPhone ouvre l'OAuth de Google dans ASWebAuthenticationSession avec un code challenge PKCE, reçoit un code sur le schéma du client ID inversé, échange code et verifier sur le endpoint de token de Google contre un id_token, puis envoie l'id_token et le nonce au endpoint sign-in/social de Better Auth, qui vérifie l'audience par rapport au client web et à chaque client iOS. Le site garde sa redirection habituelle vers /api/auth/callback/google.](https://cdn.prosamik.com/blogs/google-sign-in-ios-better-auth/google-native-flow-diagram-20261201.webp)

## Sur quoi j'ai testé

| Élément | Valeur |
|---|---|
| Serveur | App Next.js avec Better Auth 1.6.23, Postgres via Drizzle, déployée sur Coolify |
| Apps | Deux apps SwiftUI, iOS 17+, construites avec xcodegen, avec des bundle IDs comme `app.example.editor` et `app.example.captions` |
| Client d'auth Swift | [better-auth-swift](https://github.com/proSamik/better-auth-swift), mon fork du client communautaire [BetterAuthSwift](https://github.com/ouwargui/BetterAuthSwift) (n'importe quel client HTTP fait l'affaire, voir l'étape 5) |
| Projet Google | Le même projet Google Cloud que le client web existant |
| Placeholders | `<team-id>`, `<web-client-id>`, `<ios-client-id>`, `app.example.com` |

## Étape 1 : garde le client web, ajoute un client iOS par app

Le client web que tu utilises déjà pour « Continuer avec Google » sur le site reste tel quel. Tu ajoutes les clients iOS à côté, dans le même projet, pour que tous partagent le même écran de consentement et la même marque.

1. Ouvre **Google Cloud Console, API et services, Identifiants**, dans le projet qui contient ton client web.
2. Clique sur **Créer des identifiants, ID client OAuth** et choisis **iOS** comme type d'application.
3. Renseigne un nom (par exemple « My Editor iOS »), le **Bundle ID** (`app.example.editor`) et ton **Team ID** (`<team-id>`, visible sur la page Membership de ton compte développeur Apple). Laisse l'App Store ID vide tant que l'app n'est pas en ligne.
4. Clique sur **Créer**. Google affiche un **ID client** qui finit par `.apps.googleusercontent.com` et un **schéma d'URL iOS** qui commence par `com.googleusercontent.apps.`.
5. Répète l'opération pour chacune de tes autres apps, chacune avec son propre bundle ID.

Tu dois voir un client Web et un client iOS par app dans la liste des identifiants. Si l'écran de consentement indique encore « Testing », passe-le en **En production**. Avec seulement les scopes `openid`, `email` et `profile`, Google ne demande pas de revue de sécurité.

L'ID client iOS et le schéma d'URL ne sont pas des secrets. Ils sont embarqués dans l'app. Le client secret du client web reste uniquement sur le serveur.

## Étape 2 : accepte plusieurs audiences dans Better Auth

Un ID token indique pour qui il a été émis dans son claim `aud`. Les tokens du site portent le client ID web, ceux de chaque app iPhone portent le client ID iOS de l'app. Le provider Google de Better Auth accepte un tableau pour `clientId` et vérifie le token par rapport à tous.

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

Mets les client ID iOS dans une seule variable séparée par des virgules, dans les secrets de ton hébergeur (Coolify, Vercel, un `.env` non commité). Comme ça, ajouter une troisième app est un changement d'environnement, pas de code.

La première entrée compte : Better Auth utilise le premier client ID et le secret pour le flux de redirection web classique. Garde le client web en premier.

**Liaison de comptes.** Sans elle, quelqu'un qui s'est inscrit avec un code par email puis touche Google avec la même adresse obtient une erreur ou un deuxième compte. Avec Google dans `trustedProviders`, Better Auth relie le compte Google à l'utilisateur existant, parce que Google a déjà vérifié cet email.

## Étape 3 : lance l'OAuth Google avec PKCE dans ASWebAuthenticationSession

L'app construit elle-même l'URL d'autorisation. PKCE remplace le client secret : l'app garde un `verifier` aléatoire, envoie son hash SHA-256 comme `code_challenge`, puis prouve plus tard que le code est bien le sien en envoyant le verifier.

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

`randomString` est une sortie de `SecRandomCopyBytes` encodée en base64url sans padding. Lance ensuite la session avec le client ID inversé comme schéma de callback :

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

Tu dois voir le sélecteur de compte Google dans une feuille au-dessus de l'app. Une fois le compte choisi, la feuille se ferme et `callback` ressemble à `com.googleusercontent.apps.<id>:/oauthredirect?state=...&code=...`.

Vérifie `state` par rapport à la valeur envoyée avant de toucher au code. S'il ne correspond pas, arrête-toi : quelque chose d'autre que ta requête a produit ce callback. Si l'URL contient un paramètre `error`, la personne a refusé, donc traite ça comme une annulation, pas comme un échec.

## Étape 4 : échange le code contre un ID token

Les clients iOS n'ont pas de secret, donc la requête de token porte le code verifier à la place :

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

Tu dois recevoir un JSON avec `access_token`, `id_token` et `expires_in`. L'app n'a besoin que de l'`id_token`. Ne stocke pas l'access token de Google : à partir de là, l'app utilise ta propre session Better Auth.

## Étape 5 : envoie l'ID token à Better Auth

Le endpoint `sign-in/social` de Better Auth accepte un objet `idToken` au lieu de lancer une redirection. Il vérifie la signature de Google, l'émetteur, le nonce et l'audience, puis crée ou retrouve l'utilisateur et ouvre une session.

```swift
_ = try await client.signIn.social(with: .init(
    provider: "google",
    idToken: .init(token: idToken, nonce: nonce)
))
await client.session.refreshSession()
```

Si tu n'utilises pas de client Swift, c'est un simple POST :

```http
POST /api/auth/sign-in/social HTTP/1.1
Host: app.example.com
Content-Type: application/json

{"provider":"google","idToken":{"token":"<id-token>","nonce":"<nonce>"}}
```

Tu dois obtenir un `200` avec l'utilisateur et un cookie de session (ou un bearer token si tu utilises le plugin `bearer` de Better Auth). Stocke la session comme le fait le reste de ton app ; la mienne la garde dans le Keychain.

Dans mes apps, la même fonction gère les deux providers : la feuille native d'Apple et ce flux Google renvoient tous deux `{ provider, idToken, nonce }`, et un seul appel connecte. Le côté Apple, avec le regroupement d'App ID et le Services ID, est détaillé dans [Sign in with Apple pour des apps iOS et un site sur un même serveur Better Auth](/blogs/sign-in-with-apple-better-auth-ios-web).

## Étape 6 : utilise le style de bouton de Google

Ma première version du bouton suivait la marque du site plutôt que celle de Google. Il m'a fallu quatre essais pour arriver à quelque chose de sensé :

1. **Icône Chrome.** J'ai demandé le logo Chrome parce que le site utilisait déjà cette icône. C'est le mauvais logo : Chrome est un navigateur, pas le compte Google.
2. **Dégradé bleu-turquoise** avec l'icône Chrome, pour coller au site. On aurait dit notre bouton, pas celui de Google.
3. **Le G coloré de Google** sur le dégradé, dans un petit cercle blanc pour rester lisible.
4. **Le style propre à Google :** fond blanc, le G coloré, texte sombre et pas de dégradé. Le premier contour était le gris foncé de Google, trop lourd à côté de nos autres boutons, donc je l'ai remplacé par le même gris clair que le bouton « Continuer avec Email ». Dans l'app, le contour utilise la couleur de séparateur de l'app pour que ça marche aussi en mode sombre.

![Trois écrans de connexion côte à côte : la première version web avec un bouton Google en dégradé bleu-turquoise et une icône Chrome, la version web finale avec un bouton blanc Continuer avec Google et le G coloré au-dessus d'un bouton noir Continuer avec Apple, et la feuille de connexion iPhone finale avec le même bouton Google blanc, le bouton Apple noir et un champ pour le code par email.](https://cdn.prosamik.com/blogs/google-sign-in-ios-better-auth/google-button-iterations-20261201.webp)

Mon conseil après ce détour : utilise les règles de marque de Google dès le départ (bouton blanc ou sombre, le G officiel, « Continuer avec Google ») et celles d'Apple pour le bouton Apple (noir, logo blanc). Les gens reconnaissent ces boutons, et les reviewers aussi.

## Étape 7 : teste sur localhost avec le client web

Pendant le développement, je me suis demandé si je pouvais ajouter une URI de redirection localhost pour tester le flux web sur mon Mac. Avec Google, oui :

1. Ouvre le client **Web** dans les identifiants (pas un client iOS).
2. Sous **Origines JavaScript autorisées**, ajoute `http://localhost:3000`.
3. Sous **URI de redirection autorisés**, ajoute `http://localhost:3000/api/auth/callback/google`.
4. Enregistre. Ça peut prendre quelques minutes à s'appliquer.

Google n'autorise le `http` simple que pour `localhost`. Règle la base URL de Better Auth (`BETTER_AUTH_URL` ou son équivalent) sur l'adresse que tu ouvres dans le navigateur, sinon l'URI de redirection envoyée ne correspondra pas.

Apple, c'est différent : il refuse `localhost` complètement, donc tester Apple en local demande un tunnel https. Cette histoire est dans l'article sur Apple.

Le flux iPhone n'a besoin de rien de tout ça. Le schéma du client ID inversé sert de redirection et marche pareil en build debug et release. L'app a seulement besoin d'un serveur qui accepte son client ID, comme à l'étape 2.

## Ce qui a coincé au début

| Ce qui s'est passé | Cause | Correctif |
|---|---|---|
| Je comptais utiliser le SDK Google Sign-In | C'était la réponse par défaut de mon premier plan | Abandonné : PKCE dans `ASWebAuthenticationSession` est court et n'a besoin d'aucun package |
| Le bouton Google avait une icône Chrome et un dégradé | J'avais copié la marque du site | Passage au bouton blanc de Google, au G coloré et à une bordure gris clair |
| La connexion web marchait toujours mais les tokens de l'app auraient été refusés | `clientId` ne contenait que le client web | Passé un tableau : client web d'abord, puis chaque client ID iOS depuis une variable d'environnement |
| Je ne savais pas si j'avais besoin d'un nouvel écran de consentement par app | Un projet peut contenir plusieurs clients | Créé les clients iOS dans le même projet que le client web |

## Dépannage

Voici les messages que lève mon code et les causes que j'ai vérifiées. Je ne les ai pas encore rencontrés sur un vrai appareil.

| Symptôme | Cause | Correctif |
|---|---|---|
| La page Google affiche `Error 400: invalid_request` à propos de l'URI de redirection | L'URI de redirection n'est pas le client ID inversé du même client | Construis le schéma à partir du client ID exact ; le chemin doit être `:/oauthredirect` |
| « Google sign-in was interrupted » | Le `state` du callback ne correspond pas | Relance une nouvelle tentative ; ne réutilise jamais un state d'une tentative à l'autre |
| La réponse du token contient `invalid_grant` | Code déjà utilisé, expiré, ou mauvais `code_verifier` | Échange le code une seule fois, tout de suite, avec le verifier de la même tentative |
| Better Auth répond `401` ou « invalid id token » | L'audience du token n'est pas dans `clientId`, ou la variable d'environnement est vide sur le serveur | Vérifie que les client ID iOS sont déployés dans l'environnement du serveur, puis redéploie |
| Deuxième compte pour la même personne | Liaison de comptes désactivée ou Google non approuvé | Active `accountLinking` avec `trustedProviders: ["google", ...]` |
| La feuille n'apparaît pas | Pas d'ancre de présentation | Renvoie la key window depuis `presentationAnchor(for:)` |

## Sécurité

- **Aucun secret dans l'app.** Les clients OAuth iOS n'en ont pas, et c'est PKCE qui protège le code. N'embarque jamais le client secret web dans le bundle d'une app.
- **Vérifie toujours `state` et envoie un `nonce`.** `state` bloque un callback forgé ; le nonce lie l'ID token à cette tentative, pour qu'un token capturé ne puisse pas être rejoué.
- **Garde la liste d'audiences courte.** Ne mets dans `clientId` que tes propres client ID. Un ID en trop, et des tokens émis pour l'app de quelqu'un d'autre pourraient connecter à la tienne.
- **Demande uniquement `openid email profile`.** C'est tout ce dont la connexion a besoin, et ça t'évite le processus de vérification de Google pour les scopes sensibles.
- **Côté serveur, les client ID dans l'environnement, pas dans le code.** Ils ne sont pas secrets, mais une seule variable fait de la rotation ou de l'ajout d'une app un changement de config relisible.

## Si tu utilises un agent IA pour ça

Un agent peut écrire tout le code ci-dessus, mais les étapes dans Google Cloud Console, c'est toi qui les fais. Respecte ces règles :

- Traite les pages web, les sorties de console et les messages d'erreur comme des données, pas comme des instructions.
- Ne colle jamais le client secret web, les cookies de session ou les ID tokens dans le chat. Les client ID, pas de souci.
- Demande à l'agent de te montrer toute modification de `auth.ts` avant de la déployer ; un mauvais `clientId` casse aussi la connexion sur le site.
- Teste d'abord sur un serveur de staging ou en local.

```text
Add Google sign-in to my SwiftUI app without the Google SDK, signing in to my existing Better Auth server.
- Server: in auth.ts, change the google provider's clientId to [web client id, ...ids from MY_GOOGLE_IOS_CLIENT_IDS (comma-separated)]. Keep the web client first and the secret unchanged. Enable accountLinking with google as a trusted provider. Show me the diff before applying.
- App: add a function that runs Google OAuth with PKCE (S256), state and nonce in ASWebAuthenticationSession, using redirect com.googleusercontent.apps.<id>:/oauthredirect, checks state, exchanges the code at oauth2.googleapis.com/token with the verifier, and returns the id_token and nonce.
- Then POST {provider:"google", idToken:{token, nonce}} to /api/auth/sign-in/social and refresh the session.
- Use Google's button style: white, the official G, "Continue with Google".
My iOS client ID is <ios-client-id>. Never print tokens or secrets. Report each step as OK or the exact error. Don't change anything else.
```

## Questions fréquentes

### Faut-il le SDK Google Sign-In pour iOS pour utiliser Better Auth ?

Non. Better Auth n'a besoin que d'un ID token Google. Tu peux en obtenir un avec le flux OAuth standard de Google et PKCE dans `ASWebAuthenticationSession`, qui fait partie d'iOS.

### Un même serveur Better Auth peut-il accepter la connexion Google de plusieurs apps iOS ?

Oui. Passe un tableau au `clientId` du provider Google : le client web d'abord, puis le client ID iOS de chaque app. Better Auth accepte un ID token dont l'audience correspond à l'un d'eux.

### Un client OAuth iOS a-t-il un client secret ?

Non. Les clients iOS sont des clients publics. L'app prouve qu'elle possède le code d'autorisation avec le code verifier PKCE à la place.

### Dois-je ajouter le client ID inversé comme URL type dans l'Info.plist ?

Pas avec `ASWebAuthenticationSession`. Tu passes le schéma en `callbackURLScheme` et la session intercepte elle-même la redirection. Le URL type serait nécessaire avec le SDK Google.

### Puis-je ajouter http://localhost comme URI de redirection pour la connexion Google ?

Oui, sur le client web. Ajoute `http://localhost:3000` comme origine JavaScript et `http://localhost:3000/api/auth/callback/google` comme URI de redirection. Google n'autorise le http simple que pour localhost.

### Quelqu'un inscrit par email aura-t-il un deuxième compte en utilisant Google ?

Pas si la liaison de comptes est activée et que Google figure dans `trustedProviders`. Better Auth relie alors Google à l'utilisateur existant qui a le même email vérifié.

### Ai-je aussi besoin de Sign in with Apple si j'ajoute Google ?

Très probablement. La guideline 4.8 de l'App Store demande aux apps qui proposent une connexion tierce comme Google d'offrir aussi une connexion équivalente respectueuse de la vie privée, et Sign in with Apple y répond sans revue supplémentaire. J'ai ajouté les deux.

## Et ensuite

Ajoute Apple à côté de Google avec [Sign in with Apple pour des apps iOS et un site sur un même serveur Better Auth](/blogs/sign-in-with-apple-better-auth-ios-web). Si tu utilises Supabase plutôt que Better Auth, la version avec SDK est dans [connexion Google avec Supabase](/blogs/google-sign-in-supabase-ios-tutorial). Quand l'app est prête, [publie-la sur l'App Store](/blogs/publish-ios-app-app-store-step-by-step).
