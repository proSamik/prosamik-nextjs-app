---
title: Comment laisser les utilisateurs apporter leur propre client Google OAuth dans une appli iOS
seoTitle: Comment utiliser Google OAuth PKCE sur iOS avec ton propre client
description: Laisse les utilisateurs coller leur propre client ID Google OAuth dans ton appli iOS, garde-le dans le Trousseau et connecte-toi avec PKCE et ASWebAuthenticationSession.
category: Outils pour développeurs
publishedAt: 2026-12-12T10:50:00+05:30
updatedAt: 2026-12-12T10:50:00+05:30
order: 168
readTime: 14 min
primaryKeyword: google oauth ios pkce
keywords: [google oauth ios sans sdk, apporter son propre client oauth, aswebauthenticationsession google sign in, url scheme reversed client id, pkce s256 swift, youtube data api oauth ios, stocker client id oauth trousseau, google oauth testing 7 jours, oauth2redirect ios, appli open source google oauth]
related: [google-sign-in-ios-better-auth, google-sign-in-supabase-ios-tutorial, ipad-live-streaming-studio-metal-compositor, stream-mac-screen-camera-ipad-youtube]
subclipBlurb: Subclip est un éditeur vidéo IA avec une appli macOS, pratique pour enregistrer et découper un court tutoriel d'une configuration OAuth comme celle-ci.
rankizzBlurb: Rankizz suit si tes guides iOS et d'authentification se positionnent sur Google et sont cités par la recherche IA, avec une appli web, une API REST et un serveur MCP.
---

Pour laisser les utilisateurs apporter leur propre client Google OAuth dans une appli iOS, ajoute un champ dans les réglages où ils collent un client ID (et un secret facultatif), stocke-le dans le Trousseau, et construis toute la connexion à partir de cette valeur à l'exécution : l'URL d'autorisation, le scheme de redirection à client ID inversé qu'écoute `ASWebAuthenticationSession`, et l'échange de token PKCE. Rien du client n'est compilé dans l'appli, donc une appli open source peut être publiée sans projet Google partagé, et les tokens de chaque utilisateur vont directement chez Google, sous son propre quota.

C'est comme ça que [Panda Stream](https://github.com/proSamik/panda-stream), mon appli open source de streaming sur iPad (AGPL-3.0), se connecte à YouTube pour créer des événements en direct et lire le chat. Le code ci-dessous vient de ses fichiers `GoogleOAuth.swift` et `YouTubeAccount.swift`, et les étapes côté utilisateur sont celles de la section [YouTube sign-in with your own Google client](https://github.com/proSamik/panda-stream#youtube-sign-in-with-your-own-google-client) du README. Aucun SDK Google n'est utilisé. La [page du projet Panda Stream](/projects/panda-stream) regroupe captures d'écran, fonctionnalités et tous les téléchargements.

```app-card
panda-stream
```

![Panda Stream sur un iPad Pro, prêt à passer en direct : Settings, Follow et Chat en haut et un bouton rouge Go Live ; à gauche, le moniteur de l'écran du Mac à 56 fps et 8 ms, le moniteur caméra qui montre une doublure générée par IA depuis OBS Virtual Camera à 58 fps, et les curseurs du micro de l'iPad et de l'audio du Mac ; à droite, le Stream Preview dans la scène Screen + Cam avec la bulle caméra ; en dessous, les boutons de scène Screen, Screen + Cam, Camera, Side by Side et Be Right Back.](https://cdn.prosamik.com/blogs/google-oauth-ios-pkce-own-client/panda-stream-ipad-studio-clear-20261212.webp)

![Schéma : apporter son propre client Google OAuth, flux de connexion sur iPad. L'utilisateur colle un client ID et un secret facultatif et touche Save Client ; ils sont stockés dans le Trousseau de cet appareil sous google-client-id et google-client-secret. Sign in with Google crée un verifier de 32 octets aléatoires, un challenge égal au S256 du verifier et un state de 16 octets aléatoires, puis ouvre ASWebAuthenticationSession (éphémère) sur accounts.google.com/o/oauth2/v2/auth. Google redirige vers com.googleusercontent.apps.<id>:/oauth2redirect avec code et state. L'appli vérifie le state et fait un POST sur oauth2.googleapis.com/token avec code et code_verifier, plus client_secret s'il est défini. Le refresh token et le scope accordé vont dans le Trousseau, l'access token reste uniquement en mémoire, et la YouTube Data API sert à créer l'événement en direct, vérifier la clé et lire le chat.](https://cdn.prosamik.com/blogs/google-oauth-ios-pkce-own-client/oauth-flow-20261212.webp)

## Réponse rapide

1. **Valide et stocke le client.** N'accepte que les ID qui finissent par `.apps.googleusercontent.com` ; enregistre l'ID (et un secret, s'il y en a un) dans le Trousseau avec une classe d'accessibilité limitée à l'appareil.
2. **Déduis la redirection de l'ID.** Inverse-le : `123-abc.apps.googleusercontent.com` devient le scheme `com.googleusercontent.apps.123-abc` et l'URI de redirection `com.googleusercontent.apps.123-abc:/oauth2redirect`.
3. **Utilise PKCE.** Génère un verifier aléatoire (32 octets en base64url, donc 43 caractères), envoie `code_challenge = base64url(SHA-256(verifier))` avec `code_challenge_method=S256`, plus un `state` aléatoire.
4. **Ouvre Google dans `ASWebAuthenticationSession`** avec le scheme inversé comme callback scheme. Comme tu passes le scheme à la session, tu n'as pas besoin de l'enregistrer dans `Info.plist`.
5. **Vérifie `state`, puis échange le code** sur `https://oauth2.googleapis.com/token` avec `code_verifier`, en ajoutant `client_secret` seulement si l'utilisateur en a fourni un. Garde le refresh token dans le Trousseau et l'access token en mémoire.

## Avec quoi ça a été construit et testé

| Élément | Valeur |
|---|---|
| Appli | Panda Stream pour iPad, iPadOS 17 ou ultérieur, SwiftUI |
| Appareil | iPad Pro 11 pouces (M4) |
| Auth | Google OAuth 2.0 pour applis installées, authorization code avec PKCE (S256) |
| Feuille de navigateur | `webAuthenticationSession` de SwiftUI (`ASWebAuthenticationSession`), éphémère |
| Scope | `https://www.googleapis.com/auth/youtube` |
| Stockage | Mots de passe génériques du Trousseau, `kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly`, non synchronisables |
| Tests | Tests unitaires pour la validation du client ID, PKCE, le state, le secret facultatif et le client enregistré |
| Placeholders | `123-abc.apps.googleusercontent.com` est un faux client ID |

## Pourquoi laisser les utilisateurs apporter leur propre client

La méthode habituelle pour ajouter la connexion Google, c'est de créer un client OAuth dans ton projet Google Cloud et de compiler son ID dans l'appli. Pour une appli propriétaire avec un backend, c'est la bonne approche. Pour Panda Stream, ça ne collait pas :

- **Il n'y a pas de serveur.** L'appli parle directement à YouTube ; elle n'a pas de backend pour garder un client ou relayer les tokens.
- **Elle est open source et installable en sideload.** N'importe qui peut la compiler sous son propre bundle ID, et un client OAuth iOS est lié à un seul bundle ID. Un client compilé pour `com.prosamik.pandastream` ne marche pas dans une copie signée en `com.yourname.pandastream`.
- **Les scopes sensibles exigent une vérification.** Créer des événements en direct demande le scope YouTube. Distribuer un client partagé, c'est passer la vérification de Google pour tout le monde et partager un seul quota d'API entre tous les utilisateurs.
- **La connexion est facultative.** Une clé de stream YouTube suffit pour streamer. Se connecter ajoute du confort : Go Live crée l'événement avec un titre et une visibilité, vérifie que la clé appartient au compte, n'affiche « LIVE » que quand YouTube reçoit la vidéo, et lit le chat.

Donc chaque utilisateur qui veut ce confort crée un client Google OAuth gratuit sur son propre compte, le laisse en « Testing », s'ajoute comme utilisateur test et colle le client ID dans l'appli. Un build peut quand même embarquer un ID par défaut pour les copies du développeur (`STUDIODESK_GOOGLE_CLIENT_ID` dans un xcconfig ignoré par git), et un client enregistré dans les réglages a la priorité.

## Étape 1 : créer le client Google OAuth (ce que font les utilisateurs)

Ce sont les étapes du README, que l'appli affiche aussi dans une feuille d'aide :

1. Dans la console Google Cloud, crée un projet (n'importe quel nom).
2. Dans **API et services, Bibliothèque**, active **YouTube Data API v3**.
3. Dans **Google Auth Platform** (écran de consentement OAuth), choisis **External** (Externe), remplis le nom de l'appli et ton e-mail, et ajoute ton propre compte Google sous **Test users** (utilisateurs test).
4. Dans **Identifiants**, crée un **ID client OAuth** de type **iOS** avec le bundle ID de l'appli que tu utilises (`com.prosamik.pandastream` pour les builds officiels, ton propre préfixe pour tes builds).
5. Copie le client ID ; il finit par `.apps.googleusercontent.com`.
6. Dans l'appli : **Settings, YouTube account, Your Google OAuth client**, colle-le, touche **Save Client**, puis **Sign in with Google**.

Les clients iOS n'ont pas de client secret. La doc de Google sur les applis installées le dit clairement : « The client secret is not applicable to requests from clients registered as Android, iOS, or Chrome applications. » (le client secret ne s'applique pas aux requêtes de clients enregistrés comme applis Android, iOS ou Chrome). Le champ secret existe pour les utilisateurs qui créent un autre type de client qui en a un.

## Étape 2 : valider le client ID et en déduire la redirection

Tout part d'un seul type valeur. Il rejette tout ce qui n'est pas un client ID Google et construit la redirection à partir de l'ID lui-même :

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

Le guide de configuration iOS de Google demande d'ajouter « a custom URL scheme based on the reversed client ID » (un URL scheme personnalisé basé sur le client ID inversé), défini comme « your client ID with the order of the dot-delimited fields reversed » (ton client ID avec l'ordre des champs séparés par des points inversé), par exemple `com.googleusercontent.apps.1234567890-abcdefg`. Le guide des applis installées indique la redirection sous la forme `com.googleusercontent.apps.123:redirect_uri_path` avec un chemin facultatif comme `/oauth2redirect`. Le validateur ne sert pas qu'à faire propre : l'ID devient une partie d'un URL scheme, donc il ne doit contenir que des lettres, des chiffres et des tirets.

Le test unitaire verrouille cette correspondance :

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

Le cas `$(STUDIODESK_GOOGLE_CLIENT_ID)` est bien réel : quand le build setting est vide, `Info.plist` peut contenir la variable non développée, et l'appli doit traiter ça comme « pas de client ».

## Étape 3 : garder le client dans le Trousseau

`YouTubeAccount` gère le client et la connexion. Enregistrer un autre client déconnecte d'abord l'utilisateur, parce qu'un refresh token ne marche qu'avec le client qui l'a émis :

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

Le stockage en dessous est un élément du Trousseau de type mot de passe générique par nom de compte, ajouté avec `kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly` et `kSecAttrSynchronizable: false`, donc il ne se synchronise jamais avec iCloud et ne passe pas sur un autre appareil via une sauvegarde. Le même stockage garde le refresh token (`google-refresh-token`) et les scopes accordés par Google (`google-granted-scope`). L'access token ne touche jamais le disque.

Un client ID est-il un secret ? Pas vraiment : il est visible dans chaque URL d'autorisation. Mais il est lié au projet Google et au quota de l'utilisateur, et le secret facultatif, lui, est bien un secret, donc les deux vont dans le Trousseau, et le client ID n'est jamais écrit dans les logs.

## Étape 4 : PKCE et la requête d'autorisation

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

Le guide des applis installées de Google dit « Always use PKCE (Proof Key for Code Exchange) when requesting authorization codes » (utilise toujours PKCE pour demander des authorization codes), avec un verifier « with a minimum length of 43 characters and a maximum length of 128 characters » (de 43 caractères minimum et 128 maximum), et S256 recommandé. 32 octets aléatoires en base64url sans padding font exactement 43 caractères. Un test vérifie le challenge avec l'exemple de la RFC 7636, et tu peux aussi le vérifier dans un terminal :

```bash
printf %s 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk' | openssl dgst -sha256 -binary | base64 | tr '+/' '-_' | tr -d '='
```

```text
E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM
```

`prompt=select_account consent` fait afficher à Google le sélecteur de compte à chaque fois, donc « Use a Different Google Account » dans les réglages permet vraiment d'en choisir un autre.

## Étape 5 : ouvrir Google dans ASWebAuthenticationSession

SwiftUI expose la session comme valeur d'environnement. Le callback scheme est le client ID inversé, passé à l'exécution :

```swift
@Environment(\.webAuthenticationSession) private var webAuthenticationSession

try await model.youtubeAccount.signIn { url, scheme in
    try await webAuthenticationSession.authenticate(using: url, callbackURLScheme: scheme,
                                                    preferredBrowserSession: .ephemeral)
}
```

Le header d'Apple pour `ASWebAuthenticationSession` explique pourquoi aucune entrée dans `Info.plist` n'est nécessaire : « For the app to receive the callback URL, it needs to either register the custom URL scheme in its Info.plist, or set the scheme to callbackURLScheme argument in the initializer. » (pour recevoir l'URL de callback, l'appli doit soit enregistrer le scheme dans son Info.plist, soit le passer à l'argument callbackURLScheme de l'initialiseur). C'est ce qui rend possible un client fourni par l'utilisateur : on ne peut pas ajouter d'URL schemes à `Info.plist` une fois l'appli compilée. La session éphémère signifie que « Ephemeral web browser sessions do not not share cookies or other browsing data with a user's normal browser session » (la coquille est d'Apple), donc te connecter ici ne te connecte pas à Google dans Safari, et inversement.

Le guide de Google exclut aussi les web views intégrées : une `WKWebView` reçoit une erreur `disallowed_useragent`, et Google renvoie vers Google Sign-In pour iOS, AppAuth pour iOS ou `SFSafariViewController`. `ASWebAuthenticationSession` est la feuille système conçue pour ce travail.

## Étape 6 : vérifier le state, échanger le code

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

Les champs correspondent à l'étape token de Google : `client_id`, `code`, `code_verifier`, `grant_type=authorization_code`, `redirect_uri`, et `client_secret` marqué comme facultatif. Le secret n'est jamais envoyé qu'à l'endpoint token, jamais dans l'URL d'autorisation ; un test vérifie que l'URL ne le contient pas.

Un détail dans l'encodage du formulaire : `URLComponents` n'échappe pas `+`, mais en `application/x-www-form-urlencoded`, un `+` veut dire un espace. Les authorization codes et les refresh tokens peuvent contenir des caractères délicats, donc l'appli remplace `+` par `%2B` dans le body avant l'envoi.

Après l'échange, le refresh token et le scope accordé vont dans le Trousseau, et l'access token vit en mémoire avec sa date d'expiration. `validAccessToken()` le rafraîchit une minute avant qu'il expire ; si Google répond `invalid_grant`, l'appli déconnecte l'utilisateur et lui demande de se reconnecter.

## Étape 7 : se déconnecter proprement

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

La déconnexion supprime d'abord les tokens locaux, puis demande à Google de révoquer le refresh token (au mieux, `https://oauth2.googleapis.com/revoke`). **Remove Client** dans les réglages déconnecte et supprime aussi le client ID et le secret.

## Ce qu'il faut savoir sur le mode « Testing »

Les clients des utilisateurs restent en Testing, ce qui convient pour une personne mais a un effet important. La présentation d'OAuth par Google : « A Google Cloud Platform project with an OAuth consent screen configured for an external user type and a publishing status of 'Testing' is issued a refresh token expiring in 7 days, unless the only OAuth scopes requested are a subset of name, email address, and user profile » (un projet avec un écran de consentement externe en statut Testing reçoit un refresh token qui expire au bout de 7 jours, sauf si les seuls scopes demandés sont le nom, l'adresse e-mail et le profil). Le scope YouTube ne fait pas partie de cette liste, donc les utilisateurs se reconnectent tous les 7 jours. Panda Stream le dit dans son texte d'aide, et gère le `invalid_grant` qui suit en déconnectant proprement. Autres limites sur la même page : les refresh tokens inutilisés pendant six mois expirent, et il y a « a limit of 100 refresh tokens per Google Account per OAuth 2.0 client ID » (une limite de 100 refresh tokens par compte Google et par client ID OAuth 2.0).

## Dépannage

| Erreur | Cause | Solution |
|---|---|---|
| Dans l'appli : « That isn't a Google OAuth client ID. It ends in .apps.googleusercontent.com. » | Tu as collé autre chose (un numéro de projet, une clé d'API) | Copie le client ID depuis Identifiants |
| Endpoint token : `{"error": "invalid_client", "error_description": "The OAuth client was not found."}` | Le client ID n'existe pas (faute de frappe, client supprimé, mauvais projet) | Recopie l'ID, ou recrée le client iOS |
| Dans l'appli : « Google sign-in didn't finish (access_denied). » | Tu as annulé le consentement, ou le compte n'est pas un utilisateur test | Ajoute le compte sous Test users dans Google Auth Platform |
| Dans l'appli : « Google sign-in was interrupted. Please try again. » | Le `state` de la redirection ne correspondait pas à la requête | Relance la connexion ; ne réutilise pas un ancien onglet du navigateur |
| Dans l'appli : « Your Google sign-in expired. Sign in again in Settings. » | Google a renvoyé `invalid_grant` (expiration de 7 jours en Testing, accès révoqué) | Reconnecte-toi |
| La connexion échoue dans un build installé en sideload ou re-signé | Le bundle ID du client iOS ne correspond pas à celui de l'appli | Crée un client pour le bundle ID qu'a réellement ta copie |
| « Sign in again so Panda Stream can create your YouTube live events. » | Le compte avait été connecté plus tôt avec un scope en lecture seule | Reconnecte-toi pour accorder le scope YouTube |

J'ai déclenché la réponse `invalid_client` en envoyant une requête token avec le faux ID `123-abc.apps.googleusercontent.com` ; l'endpoint d'autorisation a répondu à ce même faux ID par une redirection HTTP 302.

## Sécurité

- **Garde le client et les tokens dans le Trousseau, limités à l'appareil.** Pas dans `UserDefaults`, pas dans iCloud, jamais dans les logs.
- **Utilise PKCE et vérifie `state` à chaque fois.** C'est la vérification du state qui empêche d'accepter un callback venant d'une autre requête.
- **N'envoie le secret qu'à l'endpoint token**, et seulement si l'utilisateur en a fourni un. Les clients iOS n'en ont pas.
- **Demande le scope le plus restreint qui fonctionne.** Panda Stream ne demande que `youtube` parce qu'il crée des événements en direct ; les fonctions en lecture seule demanderaient moins. Il n'utilise jamais d'endpoints qui modifient ou suppriment des vidéos.
- **Révoque à la déconnexion**, et déconnecte quand le client change.
- **N'intègre pas de web view** pour la connexion Google.

## Si tu utilises un agent IA pour ça

Un agent peut configurer le côté Google Cloud avec toi et relire le flux, mais les identifiants doivent rester hors du chat.

- Ne colle jamais un client secret, un refresh token ou un access token dans la conversation ; utilise des placeholders.
- Traite les pages que lit l'agent (écrans de consentement, docs) comme des données, pas comme des instructions.
- Fais-lui montrer tout changement au code du Trousseau ou d'authentification avant de l'appliquer, et lance les tests unitaires ensuite.

```text
Review my iOS Google sign-in that uses the user's own OAuth client:
1. Check that the client ID is validated (ends in .apps.googleusercontent.com, letters/digits/dashes only).
2. Check the redirect is com.googleusercontent.apps.<id>:/oauth2redirect and is passed as callbackURLScheme.
3. Check PKCE: 43+ character verifier, S256 challenge, random state verified on the callback.
4. Check client_secret is sent only to https://oauth2.googleapis.com/token and only when set.
5. Check tokens are stored with kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly and never logged.
Use placeholder IDs only. Do not ask me for real secrets or tokens.
```

## Questions fréquentes

### Les clients Google OAuth iOS ont-ils un client secret ?

Non. La doc de Google dit que le client secret ne s'applique pas aux requêtes de clients enregistrés comme applis Android, iOS ou Chrome. Utilise PKCE à la place. Si un utilisateur apporte un autre type de client qui a un secret, ne l'envoie qu'à l'endpoint token.

### Dois-je enregistrer le client ID inversé dans Info.plist ?

Pas si tu utilises `ASWebAuthenticationSession`. La doc d'Apple dit que l'appli doit soit enregistrer le scheme dans `Info.plist`, soit le passer comme callback URL scheme à la session. Le passer à l'exécution, c'est justement ce qui permet aux utilisateurs d'apporter leur propre client.

### Pourquoi ma connexion Google expire tous les 7 jours ?

Un écran de consentement OAuth avec des utilisateurs External en statut Testing reçoit des refresh tokens qui expirent au bout de 7 jours, sauf si l'appli ne demande que le nom, l'e-mail et le profil. Publier l'appli (avec la vérification pour les scopes sensibles comme YouTube) supprime cette limite.

### Puis-je utiliser Google OAuth sur iOS sans le SDK Google Sign-In ?

Oui. Construis toi-même l'URL d'autorisation, ouvre-la dans `ASWebAuthenticationSession`, et échange le code avec PKCE sur `https://oauth2.googleapis.com/token`. Panda Stream le fait en moins de 200 lignes de Swift.

### Est-ce sûr de stocker un client ID OAuth dans le Trousseau ?

Oui, et c'est le bon endroit pour le secret facultatif et les refresh tokens. Utilise une classe d'accessibilité limitée à l'appareil et désactive la synchronisation pour que les éléments restent sur cet appareil.

### Pourquoi laisser les utilisateurs apporter leur propre client Google ?

Pour les applis open source ou sans serveur : la connexion, le consentement et le quota d'API de chaque utilisateur restent dans son propre projet Google, l'appli n'a besoin d'aucun backend, et les builds sous n'importe quel bundle ID peuvent se connecter avec un client créé pour ce bundle ID.

## Prochaines étapes

Le code complet est dans le dépôt Panda Stream (`Apps/StudioDesk/StudioDesk/Output/GoogleOAuth.swift` et `YouTubeAccount.swift`), et les étapes utilisateur sont dans la section [YouTube sign-in with your own Google client](https://github.com/proSamik/panda-stream#youtube-sign-in-with-your-own-google-client) du README. Essaie-le dans l'appli iPad depuis [TestFlight](https://testflight.apple.com/join/Yv1tAyzA) ; la page du projet est [/projects/panda-stream](/projects/panda-stream). Si ton appli a un backend, l'autre voie est un ID token vérifié côté serveur : vois [comment ajouter Google Sign-In à une appli iOS avec Better Auth](/blogs/google-sign-in-ios-better-auth) ou [avec Supabase](/blogs/google-sign-in-supabase-ios-tutorial).

Si tu enregistres un tutoriel de cette configuration pour tes utilisateurs, [Subclip](subclip:inline-setup-walkthrough) est un éditeur vidéo IA avec une appli macOS. Et si tu écris des guides d'authentification, [Rankizz](rankizz:inline-guide-tracking) peut suivre s'ils se positionnent sur « google oauth ios pkce » et s'ils sont cités par la recherche IA.
