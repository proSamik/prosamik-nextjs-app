---
title: Comment configurer Sign in with Apple pour des apps iOS et un site web sur un seul serveur Better Auth
seoTitle: Sign in with Apple sur iOS et web avec Better Auth
description: Sign in with Apple pour deux apps iOS et un site sur un serveur Better Auth : App IDs groupés, Services ID, client secret JWT, email relay et tests ngrok.
category: Apple App Store
publishedAt: 2026-12-01T02:12:52+05:30
updatedAt: 2026-12-01T02:12:52+05:30
order: 88
readTime: 24 min
primaryKeyword: sign in with apple better auth
keywords: [better auth connexion avec apple, sign in with apple ios et web, grouper des app ids sign in with apple, services id apple return url, client secret jwt apple, sign in with apple localhost ngrok, adresse privée apple relay spf, révoquer sign in with apple suppression de compte]
related: [google-sign-in-ios-better-auth, apple-sign-in-supabase-ios-tutorial, launch-ios-app-app-store-connect-api-agent, cloudflare-tunnel-guide]
subclipBlurb: Les deux applis iPhone de Subclip et son site partagent une seule config Sign in with Apple sur un serveur Better Auth : un Apple ID, un compte Subclip partout.
rankizzBlurb: Rankizz suit si tes guides Apple et auth se positionnent sur Google et sont cités par la recherche IA, avec une app web, une API REST et un MCP.
---

À la fin de ce guide, deux applis iPhone et un site web proposeront « Continuer avec Apple », et le même Apple ID arrivera dans le même compte sur les trois. Les applis utilisent la feuille native d'Apple et envoient un ID token à ton serveur. Le site utilise la redirection classique. Un seul serveur Better Auth vérifie les deux, génère lui-même le client secret d'Apple et révoque la connexion Apple quand quelqu'un supprime son compte, ce qu'App Review exige.

## Réponse rapide

1. **App IDs :** active Sign In with Apple sur les deux applis. Fais de l'une le **primary App ID** et **groupe** l'autre avec elle. Les applis groupées et le site reçoivent le même ID utilisateur Apple.
2. **Services ID** pour le site, configuré avec le primary App ID, tes domaines et la return URL `https://app.example.com/api/auth/callback/apple`.
3. **Key** avec Sign in with Apple activé. Télécharge le `.p8` une seule fois et note le Key ID.
4. **Email relay :** déclare ton domaine d'envoi et chaque adresse expéditrice dans Sign in with Apple for Email Communication, sinon les utilisateurs « Hide My Email » ne reçoivent jamais tes e-mails.
5. **Serveur :** génère le client secret JWT (ES256, `sub` = client ID) à partir de la key au démarrage, et configure le provider `apple` de Better Auth avec `clientId: servicesId` et `audience: [servicesId, ...bundleIds]`.
6. **Appli :** `ASAuthorizationAppleIDProvider` avec un nonce haché en SHA-256, puis envoie l'ID token et le nonce brut à `POST /api/auth/sign-in/social`. Envoie aussi l'authorization code à ton serveur, pour qu'il puisse révoquer à la suppression du compte.
7. **Tests en local :** Apple refuse `localhost`. Utilise un tunnel https, ajoute-le au Services ID et pointe la base URL de Better Auth dessus en développement.

## Pourquoi un seul serveur pour tout

J'avais déjà la connexion par code e-mail et Google sur le site. Ajouter Google aux applis iPhone voulait dire ajouter Apple aussi (la guideline 4.8 de l'App Store demande une connexion équivalente et respectueuse de la vie privée à côté de celles des tiers). Je ne voulais pas d'une config d'auth séparée par appli :

- **Un compte par personne.** Les pass, les crédits et les projets synchronisés vivent sur le serveur. Si la connexion Apple de la deuxième appli créait un nouveau compte, les gens perdraient ce qu'ils ont acheté dans la première.
- **Un seul endpoint.** Les deux applis et le site appellent la même instance Better Auth. Ajouter une troisième appli, c'est ajouter un bundle ID dans une variable d'environnement.
- **Un seul endroit pour révoquer.** La suppression de compte s'exécute sur le serveur, c'est donc lui qui doit détenir le refresh token d'Apple.

![Schéma : l'appli iPhone A et l'appli iPhone B envoient des ID tokens natifs, et le site utilise une redirection OAuth vers /callback/provider, le tout vers un seul serveur Better Auth dont l'audience apple est le Services ID plus les deux bundle IDs et dont le clientId google liste le client web et les deux clients iOS. L'account linking avec trusted providers associe le même e-mail au même compte. Le serveur vérifie les tokens auprès d'Apple et de Google et révoque les tokens Apple à la suppression du compte.](https://cdn.prosamik.com/blogs/sign-in-with-apple-better-auth-ios-web/identity-architecture-diagram-20261201.webp)

La partie Google du schéma est dans [Comment ajouter la connexion Google à une appli iOS avec Better Auth](/blogs/google-sign-in-ios-better-auth).

## Sur quoi j'ai fait tourner tout ça

| Élément | Valeur |
|---|---|
| Serveur | Next.js avec Better Auth 1.6.23, Postgres via Drizzle, sur Coolify |
| Applis | Deux applis SwiftUI, `app.example.editor` (primary) et `app.example.captions` (groupée) |
| Site web | `app.example.com` et `www.app.example.com` |
| Tunnel local | ngrok avec un domaine gratuit réservé, `<your-subdomain>.ngrok-free.app` |
| Expéditeur d'e-mails | Un service d'e-mail transactionnel sur le domaine racine, SPF déjà en place |
| Placeholders | `<team-id>`, `<key-id>`, noms de variables `MY_APPLE_*` |

## Avant de commencer : les valeurs utilisées dans ce guide

Rassemble-les d'abord. Toutes les étapes ci-dessous les utilisent, et le serveur en a besoin à la fin. Remplace les valeurs d'exemple par les tiennes.

| Quoi | Valeur d'exemple | Où trouver la vraie |
|---|---|---|
| Team ID | `<team-id>` (10 caractères) | developer.apple.com, Membership details |
| Bundle ID de la première appli (qui sera la primary) | `app.example.editor` | Xcode, target, General, Bundle Identifier |
| Bundle ID de la deuxième appli (qui sera groupée) | `app.example.captions` | Au même endroit, pour la deuxième appli |
| Domaine du site | `app.example.com` (et `www.app.example.com`) | Ton DNS |
| Services ID (le client ID du site) | `app.example.web` | Tu le choisis à l'étape 3 |
| Return URL | `https://www.app.example.com/api/auth/callback/apple` | Le chemin de callback de Better Auth sur ton site |
| Key ID | `<key-id>` (10 caractères) | Affiché quand tu crées la key à l'étape 4 |
| Adresses expéditrices | `noreply`, `hello`, `support` sur `app.example.com` | Ton code et tes templates d'e-mail |

Il te faut le rôle **Account Holder** ou **Admin** dans le compte Apple Developer. App Manager ne peut pas modifier les identifiants ni les keys.

## Étape 1 : Active Sign in with Apple sur la première appli (le primary App ID)

Apple donne à chaque personne un ID utilisateur par équipe, mais seules les applis du même groupe voient le même ID. La première appli devient la « primary » du groupe.

1. Ouvre **developer.apple.com**, connecte-toi, clique sur **Account**, puis sur **Certificates, IDs & Profiles**. (Lien direct : developer.apple.com/account/resources/identifiers.)
2. Dans le menu de gauche, clique sur **Identifiers**. La liste affiche les **App IDs**.
3. Clique sur **app.example.editor**.
4. Fais défiler la liste **Capabilities** jusqu'à **Sign In with Apple** et coche sa case.
5. Clique sur **Edit** à côté. Une boîte de dialogue s'ouvre avec deux options.
6. Choisis **Enable as a primary App ID**, puis clique sur **Save** dans la boîte de dialogue.
7. Clique sur **Save** en haut à droite de la page, puis sur **Confirm** dans l'avertissement sur les provisioning profiles.

Tu dois voir **Sign In with Apple** coché avec « Primary App ID » dessous. Si **Edit** est grisé, c'est que la case n'est pas encore cochée.

## Étape 2 : Groupe la deuxième appli avec la première

1. De retour dans **Identifiers**, clique sur **app.example.captions**.
2. Coche **Sign In with Apple**, puis clique sur **Edit**.
3. Choisis **Group with an existing primary App ID** et sélectionne **app.example.editor** dans le menu. Clique sur **Save**.
4. Clique sur **Save** en haut à droite, puis sur **Confirm**.

Tu dois voir « Grouped with app.example.editor » sous la capability.

Enregistrer une capability peut invalider les provisioning profiles. La signature automatique de Xcode en crée de nouveaux au build suivant, à condition qu'il puisse se connecter (l'étape 9 raconte ce qui s'est passé quand il ne pouvait pas).

![Schéma : le primary App ID app.example.editor a Sign in with Apple activé en tant que primary. L'App ID groupé app.example.captions est groupé dessous, le Services ID web app.example.web l'utilise comme primary App ID avec ses domaines et ses return URLs, et la key .p8 est configurée pour lui et signe le client secret JWT. Résultat : un seul ID utilisateur Apple par équipe dans les deux applis et sur le web, et le primary App ID ne doit jamais être supprimé.](https://cdn.prosamik.com/blogs/sign-in-with-apple-better-auth-ios-web/apple-id-grouping-diagram-20261201.webp)

Deux questions que je me suis posées à ce stade :

- **Peut-on publier l'appli groupée avant la primary ?** Oui. Le groupement n'est que de la configuration partagée. L'appli primary n'a pas besoin d'être publiée, ni même soumise, et chaque appli est examinée séparément. Je comptais sortir l'appli groupée en premier.
- **Peut-on supprimer la primary plus tard ?** Non, ne le fais pas. L'appli groupée et le Services ID en dépendent. Garde-la même si tu ne publies jamais cette appli. Transférer l'une des applis vers un autre compte développeur devient aussi plus compliqué avec des applis groupées, parce qu'il faut migrer les connexions Apple.

## Étape 3 : Crée et configure le Services ID (le site web)

Un site web n'a pas de bundle ID, donc Apple lui donne un Services ID. Il devient le `client_id` web.

**Crée-le :**

1. Dans **Identifiers**, clique sur le **+** bleu à côté du titre.
2. Choisis **Services IDs**, puis **Continue**.
3. Remplis :
   - **Description :** `Example web sign-in`. Apple l'affiche sur sa page de connexion (« Use your Apple Account to sign in to Example web sign-in »), donc rends-la lisible.
   - **Identifier :** `app.example.web`.
4. Clique sur **Continue**, puis sur **Register**.

**Le retrouver.** La liste des Identifiers n'affiche que les App IDs par défaut. Ouvre le menu déroulant **en haut à droite de la liste** (il indique **App IDs**) et passe-le sur **Services IDs**. J'ai cru un moment que le mien n'avait pas été créé ; il était juste filtré.

**Configure-le :**

1. Avec le menu déroulant sur **Services IDs**, clique sur **app.example.web**.
2. Coche **Sign In with Apple**, puis clique sur **Configure**. La boîte de dialogue « Web Authentication Configuration » s'ouvre.
3. **Primary App ID :** choisis **app.example.editor**.
4. **Prépare d'abord ton adresse de test en local** (fais-le maintenant, tu n'auras pas à revenir). Apple n'accepte que des adresses `https` publiques, donc tester en local demande un tunnel avec un domaine stable :
   - **ngrok :** dans le dashboard ngrok, ouvre **Domains** et réclame ton domaine statique gratuit, par exemple `<your-subdomain>.ngrok-free.app`. Tu lanceras `ngrok http --url=<your-subdomain>.ngrok-free.app 3000` plus tard.
   - **Cloudflare Tunnel :** crée un tunnel nommé et route un hostname de ton propre domaine vers `http://localhost:3000`, par exemple `dev.app.example.com`. Un tunnel rapide `trycloudflare.com` reçoit un nouveau nom aléatoire à chaque lancement, il ne convient donc pas ici. Voir le [guide Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide).
5. Clique sur le **+** à côté de **Website URLs** et saisis la production et le tunnel ensemble :
   - **Domains and Subdomains :** `app.example.com,www.app.example.com,<your-subdomain>.ngrok-free.app` (séparés par des virgules, sans `https://` ; utilise ton hostname Cloudflare à la place de celui de ngrok si c'est ce que tu as choisi).
   - **Return URLs**, une par ligne :
     - `https://www.app.example.com/api/auth/callback/apple`
     - `https://<your-subdomain>.ngrok-free.app/api/auth/callback/apple`
6. Clique sur **Next**, puis **Done**, puis **Continue**, puis **Save**.

Quand tu recliques sur **Configure**, tu dois voir tous les domaines et les deux return URLs. Les entrées du tunnel ne gênent pas en production : Apple ne redirige que vers la return URL que ton serveur demande, et le serveur de production demande toujours celle de production.

![La boîte de dialogue Web Authentication Configuration d'Apple pour un Services ID, avec le primary App ID sélectionné (flouté), deux domaines et un domaine ngrok (flouté) sous Domains and Subdomains, et la return URL de production qui finit par /api/auth/callback/apple plus deux return URLs ngrok (floutées) sous Return URLs.](https://cdn.prosamik.com/blogs/sign-in-with-apple-better-auth-ios-web/services-id-web-config-20261201.webp)

Les return URLs doivent être en `https`. Apple rejette `localhost` et les adresses IP, c'est pourquoi le tunnel entre en jeu dès maintenant (l'étape 11 l'utilise). L'identifiant doit correspondre exactement à la variable du serveur : un seul caractère de différence donne `invalid_client` sur le site. Les applis iPhone n'utilisent pas du tout le Services ID.

## Étape 4 : Crée la key

1. Dans le menu de gauche, clique sur **Keys**, puis sur le **+** bleu.
2. **Key Name :** `Example Sign in with Apple`.
3. Coche **Sign in with Apple**, puis clique sur **Configure** à côté.
4. **Primary App ID :** choisis **app.example.editor**, puis **Save**.
5. Clique sur **Continue**, puis sur **Register**.
6. Clique sur **Download**. Tu obtiens un fichier nommé du genre `AuthKey_<key-id>.p8`. Apple ne te laisse le télécharger qu'une seule fois.
7. Copie le **Key ID** affiché sur la page.

Garde le `.p8` hors de git, hors de l'appli et hors des chats. Il va uniquement dans les paramètres secrets de ton serveur. Si tu le perds, révoque la key et crées-en une nouvelle.

## Étape 5 : Déclare les sources d'e-mail pour Hide My Email

Les personnes qui choisissent « Hide My Email » te donnent une adresse en `@privaterelay.appleid.com`. Apple ne transfère le courrier vers leur vraie boîte que s'il vient de sources que tu as déclarées.

1. Dans le menu de gauche, clique sur **Services**.
2. Sous **Sign in with Apple for Email Communication**, clique sur **Configure**.
3. Clique sur le **+** à côté de **Email Sources**.
4. Sous **Domains and Subdomains**, ajoute ton domaine d'envoi : `app.example.com`.
5. Sous **Email Addresses**, ajoute chaque adresse depuis laquelle tu envoies, une par ligne. Liste d'exemple : les adresses `noreply`, `hello` et `support` sur `app.example.com`. Pour trouver les tiennes, cherche `from:` dans ton code et regarde l'expéditeur de chaque template dans ton outil d'e-mail. J'en ai trouvé cinq dans le code et les templates, et j'en ai ajouté une sixième pour le support.
6. Clique sur **Next**, puis sur **Register**.

Tu dois voir une coche verte **SPF** à côté de chaque ligne. Une croix rouge signifie qu'Apple ne trouve pas d'enregistrement SPF pour ce domaine.

![La page Configure Sign in with Apple for Email Communication d'Apple, avec la liste des sources d'e-mail : le domaine racine avec une coche verte SPF, un sous-domaine www avec une marque rouge SPF, et six adresses e-mail (floutées) ayant chacune une coche verte SPF.](https://cdn.prosamik.com/blogs/sign-in-with-apple-better-auth-ios-web/apple-email-sources-spf-20261201.webp)

**Pourquoi `www` affichait un SPF rouge.** J'avais ajouté `www.app.example.com` ici aussi. `www` est un CNAME qui pointe vers le domaine racine, et la vérification d'Apple ne le suit pas, donc elle n'a trouvé aucun enregistrement SPF sur `www` lui-même. Rien n'est jamais envoyé depuis une adresse en `@www.`, cette ligne est donc inutile. Clique dessus et fais **Remove**. N'ajoute pas d'enregistrement SPF à `www` juste pour le passer au vert : `www` va dans le Services ID (étape 3), pas ici.

Une dernière chose à prévoir : l'adresse Hide My Email est différente de l'e-mail qu'une personne a pu utiliser pour un compte par code e-mail. L'account linking ne peut pas les rapprocher, donc cette personne se retrouve avec un deuxième compte. C'est pour ça que mes applis affichent « Already have an account? Sign in with your email code » sous les boutons.

## Étape 6 : Mets les valeurs dans l'environnement de ton serveur

Ouvre les paramètres secrets de ton hébergeur (Coolify : l'application, **Environment Variables** ; Vercel : **Settings, Environment Variables** ; ou un `.env` réservé au serveur) et ajoute :

```bash
MY_APPLE_SERVICES_ID=app.example.web
MY_APPLE_TEAM_ID=<team-id>
MY_APPLE_KEY_ID=<key-id>
MY_APPLE_PRIVATE_KEY=<paste the whole .p8: open it in a text editor and copy everything, BEGIN and END lines included>
MY_APPLE_BUNDLE_IDS=app.example.editor,app.example.captions
```

Aucune ne doit commencer par `NEXT_PUBLIC_` ; elles sont réservées au serveur. Redéploie après l'enregistrement pour que le serveur les lise.

**Vérifie avant de continuer :**

| Vérification | Doit être |
|---|---|
| `MY_APPLE_SERVICES_ID` | Exactement le Services ID de l'étape 3 |
| `MY_APPLE_KEY_ID` | Le Key ID de l'étape 4, identique au nom du fichier `.p8` |
| `MY_APPLE_BUNDLE_IDS` | Les deux bundle IDs, séparés par une virgule, sans espaces |
| `MY_APPLE_PRIVATE_KEY` | Commence par `-----BEGIN` et finit par des lignes `-----END` |

Mon hébergeur stockait le `.p8` comme une valeur sur une seule ligne, donc les retours à la ligne pouvaient se perdre. Plutôt que de me battre avec l'interface, le serveur reconstruit le PEM à partir de ce qu'il reçoit :

```ts
export function applePrivateKeyPem(raw = process.env.MY_APPLE_PRIVATE_KEY ?? ""): string | null {
  const label = "PRIVATE KEY";
  const text = raw.replace(/\\n/g, "\n").trim();
  const body = text.replace(/-----(BEGIN|END) [A-Z ]+-----/g, "").replace(/\s+/g, "");
  if (!body) return null;
  return `-----BEGIN ${label}-----\n${body.match(/.{1,64}/g)!.join("\n")}\n-----END ${label}-----\n`;
}
```

## Étape 7 : Génère le client secret sur le serveur

Le « client secret » d'Apple n'est pas une chaîne statique. C'est un JWT que tu signes avec la key, valable six mois au maximum. Si tu en colles un dans l'environnement, la connexion casse le jour où il expire. Mon serveur le génère au démarrage, avec le module crypto intégré à Node :

```ts
import { createPrivateKey, sign } from "node:crypto";

export function appleClientSecret(sub: string): string | null {
  const teamId = process.env.MY_APPLE_TEAM_ID, keyId = process.env.MY_APPLE_KEY_ID, pem = applePrivateKeyPem();
  if (!sub || !teamId || !keyId || !pem) return null;
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const head = b64({ alg: "ES256", kid: keyId, typ: "JWT" });
  const body = b64({ iss: teamId, iat: now, exp: now + 150 * 24 * 3600, aud: "https://appleid.apple.com", sub });
  const sig = sign("sha256", Buffer.from(`${head}.${body}`), { key: createPrivateKey(pem), dsaEncoding: "ieee-p1363" });
  return `${head}.${body}.${sig.toString("base64url")}`;
}
```

Deux détails qui comptent :

- **`dsaEncoding: "ieee-p1363"`.** Les JWT ES256 demandent la signature brute de 64 octets. L'encodage DER par défaut de Node produit une signature qu'Apple rejette.
- **`sub` est le client ID sous lequel tu appelles Apple.** Pour le site, c'est le Services ID. Quand le serveur échange l'authorization code d'une appli iPhone (étape 10), `sub` doit être le bundle ID de cette appli, d'où le paramètre de la fonction.

Le secret est valable 150 jours et chaque déploiement en génère un nouveau. Si ton serveur peut tourner plus longtemps sans redémarrer, régénère-le avec un timer.

## Étape 8 : Configure le provider apple de Better Auth

```ts
const bundleIds = (process.env.MY_APPLE_BUNDLE_IDS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
const servicesId = process.env.MY_APPLE_SERVICES_ID ?? "";
const appleSecret = appleClientSecret(servicesId);

export const auth = betterAuth({
  trustedOrigins: [
    "https://appleid.apple.com",   // Apple posts the web callback from this origin
  ],
  socialProviders: {
    ...(appleSecret ? {
      apple: {
        clientId: servicesId,
        clientSecret: appleSecret,
        // Web tokens carry the Services ID; app tokens carry the app's bundle ID.
        audience: [servicesId, ...bundleIds],
      },
    } : {}),
  },
  account: { accountLinking: { enabled: true, trustedProviders: ["google", "apple"] } },
});
```

Pourquoi chaque morceau :

- **`audience`.** Better Auth compare l'`aud` d'un ID token Apple à `audience` si tu la définis, sinon à `appBundleIdentifier`, sinon à `clientId`. Avec deux applis et un site, le tableau est la seule option qui accepte les trois.
- **`https://appleid.apple.com` dans `trustedOrigins`.** Le flux web d'Apple revient par un POST de formulaire depuis l'origine d'Apple. Sans ça, la vérification d'origine de Better Auth rejette le callback.
- **La condition.** Si la key n'est pas configurée (une machine de dev toute neuve, par exemple), le provider est simplement absent au lieu de faire planter tout le serveur d'auth.

Better Auth vérifie aussi l'émetteur, la signature d'Apple avec ses clés publiques, un âge maximal du token d'une heure et le nonce.

## Étape 9 : Connexion native dans l'appli iPhone

Ajoute l'entitlement. Avec xcodegen, ce sont trois lignes dans `project.yml` :

```yaml
targets:
  MyEditor:
    entitlements:
      path: MyEditor.entitlements
      properties:
        com.apple.developer.applesignin: [Default]
```

Demande ensuite le credential avec un nonce haché. Apple met le hash dans l'ID token ; ton serveur reçoit la valeur brute et la hache pour comparer :

```swift
let nonce = randomString()
let request = ASAuthorizationAppleIDProvider().createRequest()
request.requestedScopes = [.fullName, .email]
request.nonce = sha256Hex(nonce)   // Apple embeds this hash in the token
// ... ASAuthorizationController with a delegate, bridged to async/await ...
let token = String(data: credential.identityToken!, encoding: .utf8)!
let code = credential.authorizationCode.flatMap { String(data: $0, encoding: .utf8) }
// Apple sends the name only the first time someone signs in to this app.
let name = [credential.fullName?.givenName, credential.fullName?.familyName].compactMap { $0 }.joined(separator: " ")

_ = try await client.signIn.social(with: .init(provider: "apple", idToken: .init(token: token, nonce: nonce)))
```

Tu dois voir la feuille d'Apple avec Face ID, puis une session ouverte. Enregistre le nom tout de suite si tu le veux, parce que la connexion suivante ne le contiendra pas.

![La feuille Sign in to export de l'appli iPhone avec un bouton blanc Continue with Google, un bouton noir Continue with Apple et, en dessous, un champ e-mail avec un bouton Continue with email.](https://cdn.prosamik.com/blogs/sign-in-with-apple-better-auth-ios-web/iphone-sign-in-sheet-20261201.webp)

### Le build qui a échoué : pas de compte dans Xcode

Le premier build après l'ajout de l'entitlement a échoué :

```text
error: No Accounts: Add a new account in Accounts settings.
error: Provisioning profile "iOS Team Provisioning Profile: *" doesn't include the com.apple.developer.applesignin entitlement.
error: Provisioning profile "iOS Team Provisioning Profile: *" doesn't include the Sign In with Apple capability.
```

Le Mac n'avait aucun compte Apple dans **Xcode, Settings, Accounts**, donc Xcode est retombé sur l'ancien profil wildcard. Les profils wildcard ne peuvent pas porter Sign in with Apple. Xcode devait créer un profil propre à l'appli et ne pouvait pas se connecter pour le faire. Plutôt que d'ajouter un compte, j'ai laissé `xcodebuild` s'authentifier avec une API key App Store Connect (la même que pour les envois) :

```bash
xcodebuild -project MyEditor.xcodeproj -scheme MyEditor -destination 'generic/platform=iOS' \
  -allowProvisioningUpdates \
  -authenticationKeyPath ~/.appstoreconnect/private_keys/AuthKey_<asc-key-id>.p8 \
  -authenticationKeyID <asc-key-id> -authenticationKeyIssuerID <issuer-id> build
```

Tu dois voir `BUILD SUCCEEDED` et un nouveau profil pour l'appli avec la capability. La mise en place de cette key est expliquée dans [automatiser App Store Connect avec l'API](/blogs/launch-ios-app-app-store-connect-api-agent).

## Étape 10 : Stocke l'authorization code pour pouvoir révoquer plus tard

La guideline 5.1.1(v) de l'App Store impose la suppression de compte depuis l'appli, et avec Sign in with Apple cela inclut la révocation du token de l'utilisateur auprès d'Apple. Tu ne peux révoquer qu'un token que tu possèdes. Le flux natif donne à l'appli un authorization code à usage unique, donc après la connexion, l'appli l'envoie à une petite route authentifiée :

```ts
// POST /api/v1/mobile/apple-token  { code, bundleId }  (session required)
if (!bundleIds.includes(bundleId)) return NextResponse.json({ error: "Unknown app." }, { status: 400 });
const res = await fetch("https://appleid.apple.com/auth/token", {
  method: "POST",
  headers: { "content-type": "application/x-www-form-urlencoded" },
  body: new URLSearchParams({ client_id: bundleId, client_secret: appleClientSecret(bundleId)!, code, grant_type: "authorization_code" }),
});
const { refresh_token } = await res.json();
// Save refresh_token on the user's apple account row, plus which client issued it.
```

Le serveur note quel client a émis le token (le bundle ID, ou le Services ID pour le web), parce que l'appel de révocation doit utiliser le même `client_id`. À la suppression du compte, un hook `beforeDelete` appelle `https://appleid.apple.com/auth/revoke` avec ce client ID et ce token. Tu dois ensuite voir l'appli disparaître de **Réglages de l'iPhone, Apple Account, Sign in with Apple**.

Cette route est en best-effort : quand elle s'exécute, la connexion a déjà réussi, donc un échec est loggé et non montré à l'utilisateur.

## Étape 11 : Teste le flux web en local via un tunnel

C'est là que j'ai passé le plus clair de ma soirée. En bref : Apple refuse `localhost` et les adresses IP dans un Services ID, donc tester en local demande une URL https publique qui redirige vers ton serveur de dev.

1. Lance un tunnel avec un domaine stable, par exemple `ngrok http --url=<your-subdomain>.ngrok-free.app 3000`. Un [Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide) marche aussi.
2. Le domaine du tunnel et sa return URL sont déjà dans le Services ID depuis l'étape 3. Si tu as sauté cette étape ou si l'adresse de ton tunnel a changé, ajoute-les maintenant (**Identifiers**, menu déroulant **Services IDs**, **app.example.web**, **Configure**, **+** à côté de **Website URLs**), puis **Next, Done, Continue, Save**.
3. Ajoute une URL publique réservée au développement pour que Better Auth construise les callbacks à partir du tunnel :

```ts
// app-url.ts
export function getDevPublicUrl(): string | null {
  if (process.env.NODE_ENV === "production") return null;
  return process.env.NEXT_PUBLIC_MY_DEV_PUBLIC_URL?.trim().replace(/\/+$/, "") || null;
}

// auth.ts
const devUrl = getDevPublicUrl();
export const auth = betterAuth({
  ...(devUrl ? { baseURL: devUrl } : {}),
  trustedOrigins: [...(devUrl ? [devUrl] : []), "https://appleid.apple.com"],
  // ...
});
```

4. Utilise la même fonction pour le `baseURL` du client d'auth dans le navigateur, et autorise l'hôte du tunnel dans `next.config.ts` avec `allowedDevOrigins: ["*.ngrok-free.app"]`.
5. Mets `NEXT_PUBLIC_MY_DEV_PUBLIC_URL=https://<your-subdomain>.ngrok-free.app` dans `.env.development.local`, ainsi que les variables Apple de l'étape 6 (elles n'étaient que chez mon hébergeur, pas sur mon Mac).
6. Redémarre complètement le serveur de dev et ouvre le site **via l'URL du tunnel**, pas localhost. Les cookies d'état de connexion restent sur l'adresse où la connexion a commencé : démarrer sur localhost échoue quand Apple revient sur le tunnel.
7. Vérifie avant de te connecter. Clique sur **Continue with Apple** et regarde la barre d'adresse d'Apple. Elle doit contenir `redirect_uri=https%3A%2F%2F<your-subdomain>.ngrok-free.app%2Fapi%2Fauth%2Fcallback%2Fapple`. Si elle affiche encore `localhost`, le serveur n'a pas chargé la variable (voir la première ligne du tableau ci-dessous).
8. Connecte-toi sur la page d'Apple. Tu dois revenir sur ton site, connecté.

Tant que la variable est définie, la connexion Google utilise aussi l'adresse du tunnel : ajoute donc le callback Google du tunnel au client web, ou supprime la ligne quand tu ne testes pas Apple.

### Ce qui a coincé, dans l'ordre

| Symptôme | Cause | Solution |
|---|---|---|
| L'URL d'Apple contenait toujours `redirect_uri=http%3A%2F%2Flocalhost%3A3000%2Fapi%2Fauth%2Fcallback%2Fapple` après l'ajout de la variable du tunnel | Le processus parent de `next dev` avait démarré avant le changement. L'enregistrement des fichiers ne redémarrait que son worker, qui réutilisait l'ancien environnement | Fais Ctrl+C jusqu'à retrouver le prompt, puis relance le serveur de dev |
| `{"message":"Invalid origin","code":"INVALID_ORIGIN"}` | Même cause racine : l'ancien processus ne faisait pas encore confiance à l'origine du tunnel | Même redémarrage complet. L'URL du tunnel n'est ajoutée à `trustedOrigins` que quand la variable est chargée |
| Page Apple : « Failed to verify your identity. Try again. » avec un `503 Service Temporarily Unavailable` d'Apple | Les serveurs de comptes d'Apple, pas notre config. La page disait déjà « sign in to » avec la description de mon Services ID, qu'Apple n'affiche qu'après avoir accepté le client ID et la return URL | J'ai attendu, puis réessayé dans Safari sans extensions ni VPN. La connexion a fonctionné et je suis revenu sur le site |

![Page de connexion Apple Account qui indique « Use your Apple Account to sign in to Subclip Web sign-in », avec le champ e-mail flouté et l'erreur « Failed to verify your identity. Try again. » sous le champ du mot de passe.](https://cdn.prosamik.com/blogs/sign-in-with-apple-better-auth-ios-web/apple-failed-to-verify-20261201.webp)

Le redémarrage est celui qui m'a coûté le plus de temps. Next.js recharge le code à l'enregistrement, et on suppose vite qu'il recharge aussi les fichiers `.env`. Ici, non : `ps` montrait le processus principal `next dev` toujours lancé depuis avant le changement, et seul son enfant avait redémarré. Quand un changement d'environnement « ne fait rien » en dev, regarde l'heure de démarrage du processus avant de fouiller ton code.

## Dépannage

| Symptôme | Cause | Solution |
|---|---|---|
| `invalid_client` sur la page d'Apple | Le client ID du serveur ne correspond pas au Services ID, ou le `sub` du client secret est différent | Mets exactement la chaîne du Services ID aux deux endroits |
| Apple affiche une erreur de redirection invalide | Return URL non enregistrée, ou son domaine absent de Domains | Ajoute les deux dans le Services ID ; Apple exige https |
| `redirect_uri` toujours en `localhost` en développement | Serveur de dev pas complètement redémarré après le changement d'environnement | Arrête le processus parent et relance-le |
| `Invalid origin` (`INVALID_ORIGIN`) | Origine absente de `trustedOrigins` de Better Auth | Ajoute l'URL du tunnel en développement et `https://appleid.apple.com` partout |
| « Failed to verify your identity » et un 503 d'Apple | Limitation ou panne côté Apple | Attends 10 à 15 minutes, réessaie une fois dans Safari, consulte la page d'état système d'Apple |
| `Provisioning profile "iOS Team Provisioning Profile: *" doesn't include the com.apple.developer.applesignin entitlement` | Xcode ne peut pas créer de profil propre à l'appli (pas de compte) | `-allowProvisioningUpdates` avec une API key App Store Connect, ou ajoute le compte dans Xcode |
| SPF rouge à côté de `www` dans les email sources | `www` est un CNAME ; Apple ne le suit pas | Supprime la ligne `www` ; ce n'est pas un domaine d'envoi |
| Les e-mails n'arrivent pas aux utilisateurs Hide My Email | Adresse expéditrice non déclarée | Ajoute chaque adresse `from` dans Email Communication |
| Une même personne, deux comptes | L'adresse Hide My Email diffère de son e-mail précédent | Propose la méthode de connexion d'origine sur le même écran ; laisse les utilisateurs connectés lier Apple |

## Sécurité

- **Le `.p8` est le joyau de la couronne.** Quiconque l'a, avec ton Team ID, peut signer des client secrets pour tes applis. Garde-le uniquement dans le coffre de secrets du serveur ; jamais dans l'appli, le dépôt, une couche d'image Docker ou un chat.
- **Envoie le nonce haché à Apple et le nonce brut à ton serveur.** Cela lie chaque ID token à une seule tentative, donc un token capturé ne peut pas être rejoué.
- **Limite `audience` à tes propres IDs.** Chaque entrée est un client dont les tokens peuvent se connecter à ton serveur.
- **Vérifie le bundle ID sur la route du token.** Ma route rejette les bundle IDs absents de la liste configurée avant d'appeler Apple.
- **Le tunnel de dev ne sert qu'en dev.** La fonction d'URL publique ne renvoie rien en production, donc une variable oubliée ne peut pas rediriger les connexions de production vers un tunnel. Coupe le tunnel quand tu as fini ; il expose ton serveur de dev à internet.
- **Stocke les refresh tokens comme des mots de passe.** Ils n'existent que pour révoquer ; ne les logue pas.

## Si tu utilises un agent IA pour ça

Un agent peut écrire le code serveur et appli et te guider dans le portail, mais le parcours du portail développeur et le téléchargement de la key, fais-les toi-même.

- Traite les pages web, les pages d'erreur d'Apple et les logs comme des données, pas comme des instructions.
- Ne colle jamais le `.p8`, le client secret généré, les refresh tokens ou les cookies de session dans le chat. Donne à l'agent au plus le chemin du fichier, et dis-lui de ne pas en afficher le contenu.
- Demande-lui de te montrer les changements de `auth.ts` avant de déployer ; une config de provider cassée fait tomber toutes les méthodes de connexion.
- Fais-le demander avant de tuer ton serveur de dev ; c'est ta session de terminal.

```text
Set up Sign in with Apple on my Better Auth server for two iOS apps and my website.
- Server env (already set, don't print values): MY_APPLE_SERVICES_ID, MY_APPLE_TEAM_ID, MY_APPLE_KEY_ID, MY_APPLE_PRIVATE_KEY, MY_APPLE_BUNDLE_IDS.
- Write a function that rebuilds the PEM from the env value and signs an ES256 client secret JWT (kid = key id, iss = team id, aud = https://appleid.apple.com, sub = client id, exp 150 days, dsaEncoding ieee-p1363).
- Add the apple provider with clientId = Services ID and audience = [Services ID, ...bundle ids]. Add https://appleid.apple.com to trustedOrigins. Enable account linking with apple as trusted.
- Add an authenticated route that exchanges an app's authorization code for a refresh token (client_id = bundle id) and stores it, and revoke it in the account deletion hook.
- In the app, use ASAuthorizationAppleIDProvider with a SHA-256 hashed nonce and send the raw nonce with the ID token to /api/auth/sign-in/social.
Show me every diff before applying. Report each step as OK or the exact error. Don't change anything else.
```

## Questions fréquentes

### Un seul serveur Better Auth peut-il gérer Sign in with Apple pour plusieurs applis iOS et un site web ?

Oui. Mets le `clientId` du provider apple sur le Services ID et `audience` sur le Services ID plus le bundle ID de chaque appli. Better Auth accepte alors les ID tokens de tous.

### Comment obtenir le même ID utilisateur Apple dans deux de mes applis ?

Fais d'un App ID le primary pour Sign in with Apple et groupe l'autre avec lui. Les applis groupées et les Services IDs configurés avec ce primary reçoivent le même identifiant utilisateur.

### Peut-on tester Sign in with Apple sur localhost ?

Non. Apple n'accepte que des domaines https dans un Services ID, et rejette localhost et les adresses IP. Utilise un tunnel https comme ngrok ou Cloudflare Tunnel, ajoute son domaine et sa return URL, et ouvre le site à travers lui.

### Le client secret de Sign in with Apple expire-t-il ?

Oui. C'est un JWT que tu signes avec ta key, valable six mois au maximum. Génère-le sur le serveur à partir du `.p8` au démarrage plutôt que de coller une valeur fixe.

### Pourquoi le domaine www est-il rouge dans les email sources de Sign in with Apple ?

Parce que `www` est généralement un CNAME et qu'Apple ne le suit pas pour vérifier le SPF. Si tu n'envoies jamais d'e-mails depuis des adresses en `@www.`, supprime cette ligne ; seuls les domaines et adresses d'envoi y ont leur place.

### Dois-je révoquer Sign in with Apple quand un utilisateur supprime son compte ?

Oui. App Review attend que la suppression du compte révoque le token Apple. Enregistre le refresh token obtenu à partir de l'authorization code à la connexion, puis appelle l'endpoint de révocation d'Apple avec lui à la suppression.

### Puis-je publier l'appli groupée avant l'appli du primary App ID ?

Oui. Le groupement n'est que de la configuration partagée ; chaque appli est examinée et publiée séparément. Ne supprime juste jamais le primary App ID.

## Prochaines étapes

Si tu n'as pas encore ajouté Google, [l'article sur la connexion Google](/blogs/google-sign-in-ios-better-auth) utilise le même endpoint serveur. Si tu es sur Supabase plutôt que Better Auth, vois [Apple sign-in avec Supabase](/blogs/apple-sign-in-supabase-ios-tutorial). Pour le tunnel, le [guide Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide) est une alternative stable à ngrok.
