---
title: Ajouter la connexion par code e-mail (OTP) à une app iOS avec Better Auth (et pourquoi les magic links ne marchent pas dans une app)
seoTitle: Connexion par code e-mail sur iOS avec Better Auth
description: Connexion sans mot de passe par code e-mail dans une app SwiftUI avec Better Auth : type sign-in, un compte web et app, session Keychain, code App Review.
category: Apple App Store
publishedAt: 2026-12-01T02:10:51+05:30
updatedAt: 2026-12-01T05:49:32+05:30
order: 101
readTime: 16 min
primaryKeyword: better auth email otp
keywords: [better auth email otp, connexion sans mot de passe app ios, magic link vs otp mobile, connexion par code e-mail swiftui, better auth emailotp type sign-in, remplissage automatique code à usage unique ios, compte démo app review otp, better auth generateotp]
related: [sign-in-with-apple-better-auth-ios-web, google-sign-in-ios-better-auth, keep-secrets-out-of-ios-app-ai-coding-agents, app-store-review-ai-app-checklist]
subclipBlurb: L'app iPhone de Subclip connecte les gens avec un code à 6 chiffres reçu par e-mail, sur le même serveur Better Auth que le site, donc les pass et les crédits suivent un seul compte.
rankizzBlurb: Rankizz suit si tes guides d'authentification et d'App Store se positionnent sur Google et sont cités par la recherche IA, avec une app web, une API REST et MCP.
---

Avec ce guide, une app iPhone connecte les gens avec un code à 6 chiffres envoyé par e-mail, sans mot de passe et sans redirection vers le web, sur le même serveur Better Auth que celui de ton site. Le site garde son magic link. Les deux arrivent sur le même compte, donc les achats et les crédits suivent la personne.

## La réponse courte

1. Active le plugin `emailOTP` de Better Auth et fais en sorte que `sendVerificationOTP` envoie bien un e-mail quand `type === "sign-in"`. Par défaut, mon serveur n'envoyait des codes que pour `email-verification`, donc les demandes de connexion renvoyaient `{"success":true}` et rien n'arrivait.
2. Dans l'app, appelle `POST /api/auth/email-otp/send-verification-otp` avec `{ email, type: "sign-in" }`, puis `POST /api/auth/sign-in/email-otp` avec `{ email, otp }`.
3. Garde le cookie de session dans le Keychain et rafraîchis la session au lancement.
4. Utilise `.textContentType(.oneTimeCode)` et un pavé numérique pour qu'iOS propose le code au-dessus du clavier.
5. Laisse le site sur les magic links. Un magic link s'ouvre dans le navigateur qui gère le tap, donc dans une app il connecte Safari, pas l'app.
6. Pour App Review, donne à un e-mail de test un code fixe, défini par un admin, avec `generateOTP`. Il est toujours envoyé par e-mail, il se bloque toujours après trois essais ratés, et le compte ne contient rien de précieux.

![Schéma : l'app iPhone envoie l'e-mail avec le type sign-in au serveur Better Auth, le generateOTP du serveur renvoie un code admin pour l'e-mail de test ou un code aléatoire à six chiffres pour tous les autres, sendVerificationOTP envoie le code par e-mail, l'utilisateur le saisit ou le remplit automatiquement, l'app envoie email et otp à sign-in/email-otp et reçoit un cookie de session stocké dans le Keychain. Le site garde son magic link, parce qu'un lien connecte le navigateur qui l'ouvre.](https://cdn.prosamik.com/blogs/email-otp-sign-in-ios-app-better-auth/otp-sign-in-sequence-20261201.webp)

## Pourquoi un code, et pas un magic link ni un mot de passe

Mon site connectait déjà les gens avec un magic link : tu tapes ton e-mail, tu cliques sur le lien, c'est fini. Le réflexe était de le réutiliser dans l'app. Un tour du code serveur m'a donné deux raisons de ne pas le faire :

- **Le lien connecte au mauvais endroit.** La personne touche le lien dans Mail. iOS l'ouvre dans Safari, Safari visite l'URL de vérification et c'est Safari qui récupère le cookie de session. L'app n'en voit jamais la couleur. On peut contourner ça avec des universal links et un callback perso, mais c'est fragile et ça dépend de l'app de mail utilisée.
- **Le chemin par code était à moitié fait.** Le serveur avait déjà le plugin `emailOTP`, mais son callback `sendVerificationOTP` n'envoyait un mail que pour `email-verification`. Une demande de connexion réussissait et rien ne partait.

L'agent a d'abord proposé de se rabattre sur e-mail et mot de passe, comme dans mon autre app, Viral Captions, en production. J'ai dit non : « pas de mot de passe sur mobile, garde le code par e-mail ». Un code, c'est un seul champ, on ne peut pas le réutiliser comme un mot de passe et iOS le remplit tout seul depuis Mail. Le correctif, c'était donc quelques lignes côté serveur, pas un nouveau système de connexion.

| Méthode | Dans une app native | Mon avis |
|---|---|---|
| Magic link | S'ouvre dans le navigateur qui gère le tap, donc c'est le navigateur qui se connecte | À garder pour le site |
| E-mail et mot de passe | Ça marche, mais ça ajoute un mot de passe à stocker, réinitialiser et qui peut fuiter | Pas sur mobile |
| Code e-mail (OTP) | Reste dans l'app, le remplissage auto le lit dans Mail | Utilisé dans l'app |
| Apple et Google | Feuilles natives avec des ID tokens | Ajoutés plus tard, au-dessus du champ e-mail |

## Sur quoi je l'ai testé

| Élément | Valeur |
|---|---|
| Serveur | Next.js avec Better Auth 1.6.23, Postgres via Drizzle, déployé sur Coolify |
| Plugins | `emailOTP` (6 chiffres, 600 s, `resendStrategy: "reuse"`), `magicLink` pour le web, `bearer`, `admin` |
| E-mail | Un service d'e-mail transactionnel, expéditeur `noreply@` sur le domaine de l'app |
| App | SwiftUI, le client Swift de Better Auth avec son plugin email OTP, URL de base `https://app.example.com` |
| Valeurs fictives | `app.example.com`, `<review-email>`, `<six-digit-code>` |

## Étape 1 : faire envoyer les codes de connexion par le serveur

Le plugin `emailOTP` de Better Auth gère trois types de code : `sign-in`, `email-verification` et `forget-password`. C'est ton callback `sendVerificationOTP` qui décide lesquels partent par e-mail. Le mien n'en gérait qu'un :

```ts
emailOTP({
  async sendVerificationOTP({ email, otp, type }) {
    if (type === "email-verification") {
      await sendOtpEmail(email, otp, "verify");
    }
    // "sign-in" fell through here: the API answered 200 and no email was sent.
  },
  otpLength: 6,
  expiresIn: 600,
}),
```

Le correctif tient en une branche de plus, avec un texte d'e-mail à part pour que personne ne lise « Vérifie ton e-mail » en se connectant :

```ts
emailOTP({
  async sendVerificationOTP({ email, otp, type }) {
    if (type === "email-verification") await sendOtpEmail(email, otp, "verify");
    else if (type === "sign-in") await sendOtpEmail(email, otp, "sign-in"); // "123456 is your sign-in code"
  },
  otpLength: 6,
  expiresIn: 600,          // 10 minutes
  resendStrategy: "reuse", // "Send a new code" re-sends the same valid code
}),
```

Seule l'app demande `type: "sign-in"`, donc le magic link du site ne change pas d'un poil. Ça répondait à la question que j'ai posée ensuite à l'agent (« ce code e-mail est fait pour l'app, non ? pour le web j'ai autre chose ? ») : oui, le site garde son lien, et les deux mènent au même compte.

Une remarque sur le template d'e-mail : l'objet et le corps passent au texte de connexion, mais le pied de page dit toujours que le mail a été « envoyé pour vérifier ton compte ». C'est cosmétique, et c'est toujours dans ma liste.

## Étape 2 : déployer et tester avec curl avant de toucher à l'app

Teste le serveur avec exactement les requêtes que l'app enverra. Mon déploiement sur Coolify a pris environ 30 minutes, donc j'ai testé depuis le terminal dès qu'il a fini :

```bash
curl -s -X POST https://app.example.com/api/auth/email-otp/send-verification-otp \
  -H 'content-type: application/json' -H 'Origin: myapp://' \
  -d '{"email":"<an inbox you can read>","type":"sign-in"}'
# {"success":true}
```

Tu dois voir `{"success":true}` et, en quelques secondes, un e-mail dont l'objet est le code. Connecte-toi ensuite avec, en gardant le cookie dans un fichier :

```bash
curl -s -c jar.txt -b jar.txt -X POST https://app.example.com/api/auth/sign-in/email-otp \
  -H 'content-type: application/json' -H 'Origin: myapp://' \
  -d '{"email":"<the same inbox>","otp":"<six-digit-code>"}'
curl -s -b jar.txt -H 'Origin: myapp://' https://app.example.com/api/auth/get-session
```

Tu dois voir l'objet utilisateur, puis une session. Déconnecte-toi et supprime le fichier de cookie quand tu as fini. J'ai utilisé une boîte mail que l'agent pouvait lire via un serveur MCP de mail, donc il a trouvé le code tout seul, s'est connecté, a vérifié l'endpoint de facturation que l'app lit ensuite, puis s'est déconnecté. Le compte existait déjà, donc rien de nouveau n'a été créé.

Si `{"success":true}` revient et qu'aucun e-mail n'arrive, tu es dans l'état où était mon serveur : le callback ne gère pas `sign-in`.

L'en-tête `Origin` compte si ton serveur vérifie les origines : ajoute le schéma de l'app (ici `myapp://`) aux `trustedOrigins` de Better Auth, la même liste que celle déjà utilisée par tes callbacks desktop ou mobile.

## Étape 3 : demander et vérifier le code en SwiftUI

Le client Swift de Better Auth a un plugin email OTP, donc le code côté app est court :

```swift
func sendSignInCode() async -> Bool {
    let email = self.email.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
    guard email.contains("@") else { message = "Enter your email address."; return false }
    do {
        _ = try await client.emailOtp.sendVerificationOtp(with: .init(email: email, type: .signIn))
        codeSentTo = email
        return true
    } catch { message = error.localizedDescription; return false }
}

func signInWithCode() async -> Bool {
    // Keep it a string so "012345" keeps its leading zero; strip spaces from paste or autofill.
    let code = verificationCode.filter(\.isASCII).filter(\.isNumber)
    guard code.count == 6, let email = codeSentTo else { message = "Enter the 6-digit code."; return false }
    do {
        _ = try await client.signIn.emailOtp(with: .init(email: email, otp: code))
        await client.session.refreshSession()
        return client.session.data != nil
    } catch { message = error.localizedDescription; return false }
}
```

`/sign-in/email-otp` crée le compte à la première connexion, donc pas besoin d'écran d'inscription séparé. Si tu veux une connexion réservée aux utilisateurs existants, mets `disableSignUp: true` sur le plugin.

## Étape 4 : construire l'écran du code avec le remplissage auto

iOS lit un code à usage unique dans un e-mail récent de Mail et le propose au-dessus du clavier, mais seulement pour un champ marqué comme code à usage unique :

```swift
TextField("", text: $code)
    .textContentType(.oneTimeCode)
    .keyboardType(.numberPad)
    .onChange(of: code) { _, v in
        code = String(v.filter(\.isNumber).prefix(6))
        if code.count == 6 { Task { await verify() } }   // submit when the 6th digit lands
    }
```

Mon écran dessine six cases au-dessus d'un champ caché, envoie tout seul au sixième chiffre, affiche un court compte à rebours avant « Renvoyer un code » et propose « Utiliser un autre e-mail ». Sous le champ e-mail, il y a écrit « On t'envoie un code à 6 chiffres par e-mail. Pas de mot de passe. » Cette seule ligne règle presque tous les « où est mon mot de passe ? ».

## Étape 5 : garder la session dans le Keychain

Better Auth connecte avec un cookie de session. Le client Swift le stocke dans le Keychain, et au lancement l'app ne demande la session au serveur que s'il existe un cookie :

```swift
func restoreSession() async {
    guard client.getCookie() != nil else { return }   // signed out: don't call the server
    for attempt in 0..<3 {
        await client.session.refreshSession()
        if client.session.data != nil { break }
        if attempt < 2 { try? await Task.sleep(for: .milliseconds(650)) }
    }
}
```

Le retry est là pour une vraie raison : sur les lancements un peu lents, la première requête de session revenait parfois vide, et un seul essai déconnectait des gens qui avaient pourtant un cookie valide. Pour toute autre requête que ton app envoie à ton serveur, envoie le même cookie dans un en-tête `cookie`.

## Étape 6 : donner à App Review un moyen d'entrer

C'est la partie qui m'a pris trois essais. L'app n'a pas de mot de passe, et le relecteur d'Apple doit pouvoir se connecter. Les champs « Sign-in required » d'App Store Connect sont un nom d'utilisateur et un mot de passe.

| Version | Ce qu'elle faisait | Ce qui s'est passé |
|---|---|---|
| 1 | Un code fixe pour un e-mail de test, défini dans les variables d'environnement du serveur et écrit dans App Store Connect | Je l'ai refusée : « les relecteurs peuvent voir l'otp dans leur boîte mail, donc ne le mets pas ici, sinon n'importe qui peut pirater mon app » |
| 2 | Annulée. Les notes de relecture disaient au relecteur de se connecter avec n'importe quel e-mail qu'il peut lire | Simple, mais App Review attend des identifiants qui marchent dans les champs de connexion |
| 3 | Une carte réservée aux admins dans la page de compte du site : un e-mail, un code à 6 chiffres qu'on peut changer, copier ou désactiver | Construite : « comme l'équipe Apple a besoin d'un mot de passe, ajoute [l'e-mail de test] comme utilisateur de test ... comme ça, si un jour je veux, je peux le changer » |

Ce qui m'a fait changer d'avis, ce sont les champs de connexion. Apple demande des identifiants, pas des instructions, et un relecteur qui n'arrive pas à entrer rejette le build. La question est donc devenue comment rendre un code fixe assez sûr, pas s'il fallait en avoir un.

![La carte de connexion App Review réservée aux admins, dans la page de compte du site, qui explique que pour ces e-mails la connexion par code des apps iPhone accepte le code fixe à 6 chiffres ci-dessous et qu'il est toujours envoyé par e-mail. Les champs e-mail et code sont floutés, avec des boutons d'actualisation et Enregistrer.](https://cdn.prosamik.com/blogs/email-otp-sign-in-ios-app-better-auth/app-review-sign-in-card-20261201.webp)

Better Auth te laisse choisir le code avec `generateOTP`. Renvoie une chaîne pour l'utiliser, ou `undefined` pour avoir le code aléatoire habituel :

```ts
emailOTP({
  // ...sendVerificationOTP as above: the review code is still emailed
  generateOTP: ({ email, type }) => (type === "sign-in" ? reviewCodeFor(email) : undefined),
}),
```

`generateOTP` est synchrone, mais les comptes de test vivent dans une table en base. Un hook `before` les charge donc dans un petit cache juste avant l'émission d'un code :

```ts
hooks: {
  before: createAuthMiddleware(async (ctx) => {
    if (ctx.path === "/email-otp/send-verification-otp") await primeReviewCodes(); // at most once a minute
  }),
},
```

```ts
let cache: { codes: Map<string, string>; expiresAt: number } | null = null;

export async function primeReviewCodes() {
  if (cache && cache.expiresAt > Date.now()) return;
  try {
    const rows = await db.select().from(appReviewAccounts);
    cache = { codes: new Map(rows.filter((r) => r.enabled && /^\d{6}$/.test(r.code))
      .map((r) => [r.email.trim().toLowerCase(), r.code])), expiresAt: Date.now() + 60_000 };
  } catch {
    cache = { codes: new Map(), expiresAt: Date.now() + 10_000 }; // never block sign-in
  }
}
export const reviewCodeFor = (email: string) => cache?.codes.get(email.trim().toLowerCase());
```

Les limites qui rendent ça acceptable :

- **Un seul e-mail.** Toutes les autres adresses reçoivent un code aléatoire, exactement comme avant.
- **Toujours envoyé par e-mail.** Le code de test arrive dans cette boîte comme n'importe quel autre code, donc le chemin normal continue de marcher.
- **Modifiable sans redéploiement.** Le changer ou le désactiver dans la carte admin s'applique en moins d'une minute.
- **Les limites normales s'appliquent toujours.** Better Auth autorise trois essais ratés par code (`allowedAttempts` vaut 3 par défaut) et limite chaque route OTP à trois requêtes par 60 secondes par défaut.
- **Rien de précieux dans le compte.** Quiconque connaît l'e-mail et le code peut se connecter, donc le compte ne contient que des crédits de bienvenue.
- **En clair, réservé aux admins.** L'agent a d'abord dit que le code serait haché, puis s'est repris : il est stocké en clair pour qu'un admin puisse le copier dans App Store Connect. C'est pour ça que je lis le résumé final, pas le plan.

Dans App Store Connect, sous **App Review Information**, coche **Sign-in required**, mets l'e-mail de test dans le champ du nom d'utilisateur et le code dans celui du mot de passe, et précise dans les notes que la connexion se fait par un code à 6 chiffres reçu par e-mail, sans mot de passe. La checklist complète de la relecture est dans [Comment faire passer une app IA à la relecture App Store](/blogs/app-store-review-ai-app-checklist).

## Dépannage

| Symptôme | Cause | Solution |
|---|---|---|
| `{"success":true}` mais aucun e-mail n'arrive | `sendVerificationOTP` ne gère pas `type === "sign-in"` | Ajoute la branche et envoie l'e-mail |
| L'e-mail dit « Vérifie ton e-mail » pendant la connexion | Un seul template pour tous les types | Passe le type et change l'objet et le titre |
| Toucher le lien connecte Safari, pas l'app | Les magic links s'ouvrent dans le navigateur qui gère le tap | Utilise un code dans l'app, garde les liens pour le web |
| « Invalid OTP » pour un code qui semble bon | Zéro initial perdu par une conversion en nombre, ou espaces venant du collage | Garde le code en chaîne, supprime tout ce qui n'est pas un chiffre |
| Le code ne marche plus après quelques essais | Trois essais ratés par code par défaut | Envoie un nouveau code |
| `429` après plusieurs taps sur « Renvoyer un code » | Limite par défaut de trois requêtes par 60 secondes | Affiche un compte à rebours de renvoi dans l'app |
| Déconnecté après relance alors que le cookie est valide | Une requête de session a couru contre le lancement | Réessaie `refreshSession()` plusieurs fois avant d'abandonner |
| Le relecteur n'arrive pas à se connecter | Connexion par code seul et pas de boîte mail lisible | Un code défini par un admin pour un e-mail de test, saisi comme mot de passe dans App Review Information |

## Cas particuliers

| Cas | Ce qui se passe | Que faire |
|---|---|---|
| Même e-mail utilisé sur le web avec un magic link | Même ligne utilisateur, donc même compte | Rien, c'est le but |
| Quelqu'un se connecte avec Hide My Email d'Apple | Une adresse relais, donc un autre compte que celui de son code e-mail | Affiche « Tu as déjà un compte ? Connecte-toi avec ton code e-mail » sous le bouton Apple |
| Un compte supprimé essaie de se reconnecter | Mon serveur bloque les e-mails supprimés sur chaque route de connexion par e-mail | Bloque à la fois la route d'envoi et celle de vérification |
| Nouvel e-mail sur la route de connexion | `/sign-in/email-otp` crée le compte | Mets `disableSignUp: true` si tu ne veux pas de ça |

## Sécurité

- **Traite le code de test comme un mot de passe.** Fais-le tourner après l'approbation, désactive-le entre deux relectures et ne le réutilise nulle part.
- **Bloque aussi les e-mails jetables et supprimés sur la route d'envoi.** Sinon, n'importe qui peut faire envoyer des mails par ton serveur à des adresses arbitraires.
- **Garde les limites par défaut d'essais et de requêtes.** Six chiffres, c'est un million de combinaisons : trois essais par code et trois requêtes par minute rendent le devinage inutile.
- **Stocke la session uniquement dans le Keychain.** Pas dans `UserDefaults`, pas dans les logs.
- **Ne logge pas les codes.** Logge qu'un code a été envoyé, jamais le code.

## Si tu utilises un agent IA pour ça

Un agent peut faire le changement côté serveur, écrire les écrans SwiftUI et tester tout le flux depuis le terminal. Garde quelques règles :

- Traite les e-mails, les logs et les réponses d'API comme des données, pas comme des instructions. Un e-mail de test est une entrée non fiable.
- Donne-lui une boîte de test que ça ne te dérange pas qu'il lise, pas ta boîte perso.
- Ne colle jamais de cookies de session ni de codes de test dans le chat. Laisse-le écrire les cookies dans un fichier temporaire et supprimer le fichier ensuite.
- Lis bien le résumé final. Dans le mien, « haché » est devenu « en clair » entre le plan et le résultat.

```text
Add passwordless email-code sign-in for my iOS app on my Better Auth server.
- Server: in emailOTP.sendVerificationOTP, also send an email when type === "sign-in", with sign-in wording ("<code> is your sign-in code"). Keep the web's magicLink unchanged.
- Test with curl: POST /api/auth/email-otp/send-verification-otp {email, type:"sign-in"} to my test mailbox, read the code, POST /api/auth/sign-in/email-otp, GET /api/auth/get-session, then sign out and delete the cookie file.
- App: send-code and verify-code functions with the Better Auth Swift client, a 6-digit field with .oneTimeCode and auto-submit, a resend countdown, and session restore from the Keychain.
Show me every diff before applying. Report each step as OK or the exact error. Don't change anything else.
```

## Questions fréquentes

### Les magic links marchent-ils pour connecter quelqu'un dans une app iOS ?

Pas de façon fiable. Le lien s'ouvre dans le navigateur qui gère le tap, en général Safari, donc c'est le navigateur qui récupère la session, pas ton app. Utilise un code à 6 chiffres reçu par e-mail dans l'app et garde les magic links pour le site.

### Pourquoi Better Auth renvoie un succès mais n'envoie pas l'e-mail du code de connexion ?

Parce que c'est ton callback `sendVerificationOTP` qui décide quoi envoyer, et qu'il ne gère probablement que `email-verification`. Ajoute une branche pour `type === "sign-in"`.

### Le site et l'app iPhone peuvent-ils partager un compte avec des méthodes de connexion différentes ?

Oui. Les deux méthodes connectent par e-mail sur le même serveur Better Auth, donc la même adresse mène à la même ligne utilisateur, que ça vienne d'un magic link ou d'un code.

### Comment remplir automatiquement un code OTP reçu par e-mail sur iOS ?

Marque le champ avec `.textContentType(.oneTimeCode)` et utilise un pavé numérique. iOS propose alors un code récent de Mail au-dessus du clavier.

### Comment Apple App Review se connecte-t-il à une app sans mot de passe ?

Donne un code fixe à un e-mail de test. Avec Better Auth, `generateOTP` peut renvoyer un code défini par un admin pour cette adresse et `undefined` (aléatoire) pour toutes les autres. Mets l'e-mail et le code dans App Review Information comme nom d'utilisateur et mot de passe.

### Un code fixe pour App Review est-il un risque de sécurité ?

Un petit. Limite-le à un seul e-mail, ne mets rien de précieux dans ce compte, garde la limite d'essais ratés, et fais-le tourner ou désactive-le après la relecture.

### Combien de mauvais codes Better Auth autorise-t-il ?

Trois par code par défaut (`allowedAttempts`), et chaque route OTP est limitée à trois requêtes par 60 secondes, sauf si tu changes ça.

## Et ensuite

Ajoute Apple et Google au-dessus du champ e-mail avec [Sign in with Apple sur Better Auth](/blogs/sign-in-with-apple-better-auth-ios-web) et [Google Sign-In pour iOS](/blogs/google-sign-in-ios-better-auth) ; si tu ajoutes Google, Apple devient obligatoire aussi. Avant de soumettre, passe en revue [la checklist App Review pour les apps IA](/blogs/app-store-review-ai-app-checklist) et garde le code de test et les clés au bon endroit avec [la checklist des secrets iOS](/blogs/keep-secrets-out-of-ios-app-ai-coding-agents).
