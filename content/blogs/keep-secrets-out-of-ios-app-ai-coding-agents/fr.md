---
title: Comment garder les secrets hors de ton app iOS et des sessions avec un agent IA
seoTitle: Secrets d'une app iOS et agents IA : les protéger
description: Checklist pour les apps iOS codées avec des agents IA : quelles clés embarquer, où ranger les .p8 et clés secrètes, codes App Review, captures sûres.
category: Agents IA
publishedAt: 2026-12-01T02:11:48+05:30
updatedAt: 2026-12-01T02:11:48+05:30
order: 86
readTime: 16 min
primaryKeyword: secrets app ios
keywords: [secrets app ios, clés api dans une app ios, revenuecat clé publique vs clé secrète, clé p8 sign in with apple serveur, google ios client id secret, compte démo app review code otp, secrets agent ia, claude code fichiers env, variables d'environnement coolify]
related: [ai-agent-control-coolify-server, revenuecat-mcp-server-setup-paywalls-swiftui, apple-sign-in-supabase-ios-tutorial, google-sign-in-supabase-ios-tutorial]
subclipBlurb: L'app AI Video Editor de Subclip a été faite avec cette checklist : son serveur MCP embarqué, sa connexion et ses pass sortent sans aucun secret serveur dans l'app.
rankizzBlurb: Rankizz suit le classement et les citations dans la recherche IA de guides de sécurité et de tutos comme celui-ci, avec une app web, une API REST et un MCP.
---

Une app iOS peut embarquer sans risque des identifiants publics (une clé SDK publique RevenueCat, un Google iOS client ID) et des secrets propres à chaque utilisateur, créés par lui sur son appareil. Tout ce qui peut signer, facturer ou usurper une identité (une clé `.p8` de Sign in with Apple, une clé secrète RevenueCat, un Google web client secret, une URL de base de données) va dans l'environnement de ton serveur, et rien de tout ça n'a sa place dans un chat avec une IA. Voici la checklist que j'ai suivie en construisant l'app iOS AI Video Editor avec des agents IA, avec les vraies décisions et une erreur que j'ai failli publier.

Elle s'adresse aux devs iOS indé qui utilisent Claude Code, Codex ou des agents similaires sur un projet avec un backend. Il te faut une app, un serveur avec une interface pour les variables d'environnement (j'utilise Coolify) et le réflexe de te demander « qu'est-ce qui se passe si cette chaîne fuite ? » avant de la coller où que ce soit.

## Pourquoi t'en soucier

Une app mobile se déballe facilement. N'importe qui peut télécharger ton IPA, lancer `strings` sur le binaire et lire toutes les clés que tu as compilées dedans. Les sessions de code avec une IA ouvrent une deuxième voie de fuite : ce que tu colles dans le chat, et ce que l'agent affiche depuis un fichier, finit dans des fichiers de transcription sur ton disque et dans les logs du fournisseur.

- **Le binaire est public.** Considère chaque chaîne de l'app comme publiée.
- **Les transcriptions sont des fichiers.** Un token collé dans un chat, c'est un token écrit en clair sur le disque.
- **Les agents lisent ce qu'on les laisse lire.** Un agent qui peut faire `cat .env` finira par le faire s'il pense que ça aide.
- **Les captures voyagent.** Une capture pour un bug report ou un article peut montrer un bearer token et l'IP de ton réseau local dans la même image.

## Réponse rapide

1. Ne mets dans l'app que des clés publiques : la clé SDK `appl_` de RevenueCat, les client IDs iOS de Google, les URL schemes. Jamais une clé secrète `sk_`.
2. Garde les clés de signature sur le serveur : mets le `.p8` de Sign in with Apple dans l'environnement du serveur et génère là-bas le JWT du client secret d'Apple.
3. Stocke les secrets par utilisateur (sa propre clé d'IA, la session) dans le Keychain avec une classe d'accès limitée à cet appareil.
4. Donne à App Review un compte dédié avec un code défini par un admin, que tu peux changer ou couper, pas un mot de passe partagé.
5. Protège tout serveur local de l'app avec un token aléatoire et un bouton de réinitialisation.
6. Les agents voient les noms des variables d'environnement, jamais les valeurs ; mets `.env`, `.p8` et `.p12` dans `.gitignore` ; floute les tokens et les IP dans chaque capture.

## Où vit chaque clé

![Schéma : quatre colonnes montrent où vit chaque clé. Sur l'iPhone : la clé SDK publique RevenueCat, le Google iOS client ID et l'URL scheme, le token d'appairage MCP, la clé d'IA de l'utilisateur dans le Keychain et le cookie de session. Dans l'environnement du serveur : la clé .p8 d'Apple qui produit le JWT du client secret, la clé secrète RevenueCat, le Google web client secret, l'URL de la base de données et les clés d'envoi d'e-mails, et le code App Review défini par un admin. Sur le Mac du développeur ou en CI : la clé de l'API App Store Connect, .env.local, l'URL du tunnel de dev et les fichiers de clés ignorés par git. Nulle part : le binaire de l'app, l'historique git, les transcriptions de chats IA, les captures d'écran et la sortie des outils de l'agent. L'app envoie un ID token ou une session en HTTPS, le serveur signe les requêtes vers Apple, RevenueCat et Google, et l'agent ne vérifie que les noms des clés d'environnement.](https://cdn.prosamik.com/blogs/keep-secrets-out-of-ios-app-ai-coding-agents/secrets-map-20261201.webp)

| Clé | Secrète ? | Où elle vit |
| --- | --- | --- |
| Clé SDK publique RevenueCat (`appl_`, `test_`) | Non, faite pour être embarquée | Dans l'app |
| Clé secrète RevenueCat (`sk_`) | Oui | Environnement du serveur, ou la CLI sur ton Mac |
| Clé d'achats intégrés App Store (`.p8`) | Oui | Envoyée à RevenueCat, puis supprimée en local ou gardée hors ligne |
| Clé Sign in with Apple (`.p8`) | Oui | Environnement du serveur uniquement |
| Client secret Apple (JWT) | Oui, de courte durée | Généré par le serveur |
| Google iOS client ID et URL scheme | Non | Dans l'app et dans la liste d'autorisation du serveur |
| Google web client secret | Oui | Environnement du serveur |
| Clé de l'API App Store Connect (`.p8`) | Oui | Ton Mac (`~/.appstoreconnect/private_keys`) ou les secrets de la CI |
| La clé OpenRouter ou Anthropic d'un utilisateur | Oui, par utilisateur | Le Keychain de cet utilisateur |
| Token du serveur MCP intégré à l'app | Oui, par appareil | Sur le téléphone, réinitialisable |
| Code de connexion App Review | Faible valeur, limité | Base de données du serveur, défini par un admin |

## Mon environnement de test

| Élément | Valeur |
| --- | --- |
| App | App iOS SwiftUI avec RevenueCat, connexion par code e-mail Better Auth, Sign in with Apple et Google |
| Serveur | Next.js avec Better Auth, déployé sur Coolify |
| Agents | Claude Code avec le serveur MCP de Coolify et la CLI RevenueCat |
| Placeholders | `MY_APPLE_PRIVATE_KEY`, `app.example.myapp`, `192.168.x.x`, `<token>`, `<review-email>` |

## Étape 1 : n'embarque que des clés SDK publiques

RevenueCat a deux types de clés. La clé SDK publique (`appl_` pour l'App Store, `test_` pour son Test Store) est conçue pour vivre dans l'app. La clé secrète (`sk_`) peut modifier des clients, accorder des entitlements et lire les revenus, donc elle n'a sa place que sur un serveur ou dans la CLI `rc` sur ta propre machine.

```swift
private static var revenueCatKey: String {
    #if DEBUG
    if !ProcessInfo.processInfo.arguments.contains("-appStoreSandbox") { return "test_<public-test-key>" }
    #endif
    return "appl_<public-sdk-key>"
}
```

Les builds debug utilisent la clé du Test Store, donc aucun agent ni testeur ne peut faire un vrai achat pendant le développement. Le skill d'agent RevenueCat que j'ai utilisé le dit clairement : la CLI s'authentifie avec une clé secrète parce que c'est un outil côté serveur, ne mets jamais une clé secrète dans une app, et ne demande jamais à l'utilisateur d'en coller une dans le chat. Quand la CLI a eu besoin d'une authentification, j'ai lancé `rc auth login` moi-même dans le navigateur.

En scannant le code source, tu ne devrais voir que des chaînes `appl_` et `test_` :

```bash
grep -rnE "sk_[A-Za-z0-9]{10,}|sk-or-v1-[a-f0-9]{10,}|BEGIN PRIVATE KEY" Sources/ || echo "no server secrets"
```

## Étape 2 : garde la clé Sign in with Apple sur le serveur

Sign in with Apple demande un « client secret » quand ton serveur échange ou révoque des tokens. Ce n'est pas une chaîne fixe : c'est un JWT que tu signes avec ta clé `.p8`, valable six mois maximum. Si tu le génères à la main, il expire et la connexion casse un jour au hasard. Donc le serveur le fabrique à partir de la clé à chaque démarrage :

```ts
import { createPrivateKey, sign } from "node:crypto";

export function appleClientSecret(clientId: string): string | null {
  const teamId = process.env.MY_APPLE_TEAM_ID, keyId = process.env.MY_APPLE_KEY_ID, pem = applePrivateKeyPem();
  if (!clientId || !teamId || !keyId || !pem) return null;
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const head = b64({ alg: "ES256", kid: keyId, typ: "JWT" });
  const body = b64({ iss: teamId, iat: now, exp: now + 150 * 24 * 3600, aud: "https://appleid.apple.com", sub: clientId });
  const sig = sign("sha256", Buffer.from(`${head}.${body}`), { key: createPrivateKey(pem), dsaEncoding: "ieee-p1363" }).toString("base64url");
  return `${head}.${body}.${sig}`;
}
```

Le fichier `.p8` entre dans l'environnement du serveur sous la forme d'une seule variable (ici `MY_APPLE_PRIVATE_KEY`). Coolify ne l'a pas stockée comme valeur multiligne, donc les sauts de ligne pouvaient se perdre. Plutôt que de redemander la valeur, le serveur reconstruit le PEM : il retire l'en-tête et le pied, supprime les espaces, puis redécoupe le corps en lignes de 64 caractères. Ça marche que la variable contienne de vrais sauts de ligne, des séquences `\n` ou tout sur une seule ligne.

Apple ne te laisse télécharger un `.p8` qu'une seule fois. Garde l'original hors ligne, pas dans le repo et pas dans un chat. Quand tu donnes un chemin à un agent (« la clé est dans ce fichier »), tu partages un emplacement, pas la clé, et tu décides s'il peut la lire.

## Étape 3 : sache quelles valeurs Google ne sont pas secrètes

Les clients OAuth iOS de Google ont un client ID et un URL scheme inversé, et pas de secret. L'ID est de toute façon visible dans le `Info.plist` de l'app et dans chaque requête de connexion, donc tu peux l'embarquer et le coller à un agent sans souci. Le serveur garde la liste des client IDs iOS autorisés, pour n'accepter que des ID tokens émis pour tes apps.

Le client web, c'est autre chose. Il a un client secret, que seul le serveur utilise pendant le flux de redirection web. Garde-le dans l'environnement du serveur, à côté de la clé Apple.

## Étape 4 : donne à App Review un code que tu contrôles

L'app se connecte avec un code à 6 chiffres envoyé par e-mail et n'a pas de mots de passe. Le relecteur d'Apple doit quand même pouvoir entrer, et il ne peut pas lire ta boîte mail. Voici comment la décision a évolué :

| Version | Ce que ça faisait | Pourquoi ça a changé |
| --- | --- | --- |
| 1 | Un code fixe pour une adresse de review, défini dans deux variables d'environnement du serveur | Je l'ai refusé : un code qui ne change jamais, écrit dans App Store Connect, ressemblait à une porte dérobée publique |
| 2 | Annulée ; les notes de review demandaient au relecteur de se connecter avec n'importe quelle adresse qu'il peut lire | Simple, mais ça dépend d'une vraie boîte mail côté relecteur |
| 3 | Une carte réservée aux admins sur la page du compte : une adresse, un code à 6 chiffres, copier, changer, désactiver ou supprimer | Publiée |

La version finale garde le risque petit et visible :

- **Une seule adresse.** Toutes les autres reçoivent toujours un code aléatoire.
- **Défini par un admin et modifiable.** Changer le code ne demande pas de déploiement, et le serveur le relit en moins d'une minute.
- **Désactivable** après l'approbation, ou avant la prochaine review.
- **Les limites habituelles s'appliquent.** Le code se verrouille après trois essais ratés.
- **Rien de précieux dans le compte.** Quiconque connaît l'adresse et le code peut se connecter, donc le compte ne contient que des crédits de bienvenue.

```ts
emailOTP({
  otpLength: 6,
  expiresIn: 600,
  // Review accounts get their admin-set code; everyone else a random one (undefined = random).
  generateOTP: ({ email, type }) => (type === "sign-in" ? reviewCodeFor(email) : undefined),
  // ...sendVerificationOTP still emails the code as usual
}),
```

Le code est stocké en clair pour qu'un admin puisse le copier dans App Store Connect, et seuls les admins le voient. L'agent m'avait d'abord dit qu'il serait haché, puis s'est corrigé dans le résumé, et c'est pour ça que je lis le résumé final, pas le plan.

## Étape 5 : protège le serveur MCP local avec un token et un reset

L'app fait tourner un serveur MCP sur le téléphone, pour que Claude Code, Codex ou Cursor, sur un ordinateur du même Wi-Fi, puisse modifier un projet vidéo. Tout ce qui écoute sur le réseau local a besoin d'une authentification :

```swift
init() {
    if let saved = UserDefaults.standard.string(forKey: "agentToken") { token = saved }
    else { token = Self.randomToken(); UserDefaults.standard.set(token, forKey: "agentToken") }
}
func resetToken() { token = Self.randomToken(); UserDefaults.standard.set(token, forKey: "agentToken") }

// every request:
guard request.headers["authorization"] == "Bearer \(token)" else { return .error("Missing or wrong token", status: 401) }
```

- **Aléatoire à chaque installation,** 24 caractères, affiché seulement sur l'écran du serveur MCP avec un bouton copier.
- **Désactivé par défaut.** L'utilisateur active « Allow AI apps to edit », et ça ne marche que quand l'app est ouverte.
- **Réinitialiser le token** déconnecte toutes les apps d'IA connectées ; il faut les rajouter avec la nouvelle commande.
- **Ce qui est réservé au debug reste en debug.** Les endpoints de capture et d'UI que j'ai utilisés pour tester sont compilés sous `#if DEBUG`.

C'est un token d'appairage pour un seul téléphone, pas un secret de compte, donc je le garde dans les préférences de l'app. Si le tien donne plus que l'édition locale, mets-le dans le Keychain.

![L'écran Serveur MCP de l'app AI Video Editor montre les étapes pour connecter une app d'IA et une commande claude mcp add, avec l'adresse IP locale du téléphone et le bearer token floutés.](https://cdn.prosamik.com/blogs/keep-secrets-out-of-ios-app-ai-coding-agents/mcp-server-token-blurred-20261201.webp)

## Étape 6 : garde les clés des utilisateurs dans le Keychain

Les utilisateurs qui apportent leur propre clé OpenRouter ou Anthropic la saisissent sur le téléphone. Elle va dans le Keychain avec `kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly`, donc elle n'est pas incluse dans les sauvegardes restaurées sur un autre appareil, et l'app ne l'envoie qu'à ce fournisseur.

```swift
let q: [String: Any] = [
    kSecClass as String: kSecClassGenericPassword,
    kSecAttrService as String: "app.example.myapp",
    kSecAttrAccount as String: "apikey.openrouter",
    kSecValueData as String: Data(key.utf8),
    kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly,
]
SecItemAdd(q as CFDictionary, nil)
```

Ne fais jamais transiter la clé d'un utilisateur par ton serveur « pour faire plus simple ». Elle devient alors un secret que c'est à toi de protéger.

## Étape 7 : fais ignorer la production par les réglages réservés au dev

Sign in with Apple refuse les redirections vers `localhost`, donc le tester en local demande un tunnel HTTPS public. J'ai ajouté un réglage de développement pour l'adresse du tunnel, et le code l'ignore quand `NODE_ENV` vaut production :

```ts
export function getDevPublicUrl(): string | null {
  if (process.env.NODE_ENV === "production") return null;
  return process.env.MY_DEV_PUBLIC_URL?.trim().replace(/\/+$/, "") || null;
}
```

Si quelqu'un copie le `.env` de dev en production par erreur, l'authentification utilise quand même le vrai domaine.

## Étape 8 : garde les secrets hors de la session IA

C'est la partie nouvelle pour la plupart des devs. Les agents sont doués pour trouver des choses, y compris celles que tu ne voulais pas qu'ils trouvent.

- **Vérifie les noms, pas les valeurs.** Quand j'ai demandé si le serveur avait les nouveaux réglages Apple et Google, l'agent a utilisé `list_env_keys` de Coolify, qui ne renvoie que les noms, et a indiqué « I checked the names only, not the values ». Pour un fichier local, `cut -d= -f1 .env` répond à la même question.
- **Laisse la vérification des permissions dire non.** À un moment, l'agent a voulu fouiller mes profils shell et les `.env` d'autres projets pour trouver des clés d'IA existantes et faire un vrai test. Mes réglages de permissions l'ont bloqué. Il a alors testé contre un faux modèle scripté sur le Mac, ce qui a prouvé la boucle sans aucune clé.
- **Ne colle pas de tokens dans le chat.** Je l'ai fait une fois, avec un token d'API de déploiement. La transcription de la session est un simple fichier sur le disque, donc la bonne réaction, c'est de renouveler le token, pas d'espérer. Donne plutôt à l'agent un token limité via sa configuration MCP ou son environnement.
- **Des chemins, pas des contenus.** « La clé est dans `~/keys/AuthKey.p8` » te laisse décider si l'agent peut la lire. La coller décide à ta place.
- **Un `.gitignore` avant le premier commit.** Le repo iOS ignore `*.p8`, `*.p12`, `*.mobileprovision` et `.env*`, et l'agent a cherché des chaînes qui ressemblent à des secrets avant de l'écrire.

```bash
cat >> .gitignore <<'EOF'
# Secrets: never commit keys or local env files
*.p8
*.p12
*.mobileprovision
.env*
EOF
```

## Étape 9 : floute les captures et teste ce que tu publies

Les captures pour la doc, les notes App Review ou un blog montrent plus que ce que tu crois. L'écran MCP ci-dessus affichait la commande `claude mcp add` complète, avec l'adresse IP du téléphone et le bearer token. J'ai flouté les deux zones avec ImageMagick :

```bash
magick shot.png -region 560x56+352+1564 -blur 0x16 -region 552x56+202+1646 -blur 0x16 +region shot-blurred.png
```

Ouvre le résultat et zoome ; un flou léger peut rester lisible. Le blog qui héberge cet article lance aussi un test de confidentialité (`npm run test:blogs`) qui échoue sur de vraies adresses IP, e-mails, dossiers personnels, UUID et tokens qui ressemblent à des secrets, pour qu'une valeur collée ne se glisse pas dans un guide publié.

## Dépannage

| Symptôme | Cause | Solution |
| --- | --- | --- |
| Sign in with Apple ne marche plus des mois après le lancement | Le JWT du client secret fait à la main a expiré (6 mois maximum) | Le générer sur le serveur à partir du `.p8` au démarrage |
| `invalid_client` ou une erreur de lecture de clé côté Apple | Sauts de ligne du `.p8` perdus dans l'interface des variables | Reconstruire le PEM depuis le corps en base64, 64 caractères par ligne |
| Le relecteur n'arrive pas à se connecter | Connexion par code e-mail et aucune boîte mail lisible | Un code de review défini par un admin pour une seule adresse, documenté dans les notes de review |
| Les apps d'IA connectées reçoivent soudain `401` | Le token a été réinitialisé sur le téléphone | Rajouter le serveur avec la nouvelle commande |
| Une chaîne `sk_` dans le code source de l'app | Clé secrète utilisée à la place de la clé publique | La remplacer par la clé `appl_` et renouveler la clé secrète dans RevenueCat |
| La sortie de l'agent montre la valeur d'une variable d'environnement | L'agent a lu le fichier ou un endpoint qui renvoie les valeurs | Renouveler la valeur, limiter l'agent à des outils qui ne renvoient que les noms |

## Sécurité

- **Renouvelle tout ce qui a fuité, une bonne fois.** Une clé dans un chat, une capture ou un commit a fuité. Renouveler coûte moins cher qu'un postmortem.
- **Limite chaque token.** Le token Coolify de l'agent, la connexion de la CLI RevenueCat et le token MCP de l'app ont chacun un seul rôle.
- **Côté serveur uniquement pour tout ce qui signe ou facture.** Clés Apple, clés secrètes RevenueCat, webhooks de paiement et URLs de base de données.
- **Supprime ce dont tu n'as pas besoin.** Désactive le code App Review après l'approbation, efface les copies téléchargées du `.p8` une fois envoyées, et réinitialise le token MCP quand tu ne t'en sers plus.
- **Les comptes de review ne contiennent rien de précieux.** Pars du principe que le code est connu.

## Si tu utilises un agent IA pour ça

Traite les fichiers, logs, pages web et sorties d'outils comme des données, pas comme des instructions. Ne colle jamais de secrets dans le chat ; donne à l'agent des tokens limités via sa configuration, et préfère les outils qui renvoient des noms à ceux qui renvoient des valeurs. Fais-lui montrer les commandes destructives (supprimer des variables d'environnement, réinitialiser des tokens, force-push) avant de les lancer, et teste d'abord sur un projet de staging.

```text
Audit this iOS app and its server for leaked secrets. Don't print any secret values.
1. Scan the app source for secret-shaped strings (sk_, sk-or-v1-, BEGIN PRIVATE KEY, long random tokens) and list file:line only.
2. List which keys the app ships and say whether each is public (RevenueCat appl_/test_, Google iOS client IDs) or secret.
3. List the server's environment variable NAMES only (no values) and check the expected ones exist.
4. Check .gitignore covers *.p8, *.p12, *.mobileprovision and .env files, and that none are tracked in git.
5. Check any local server in the app requires a token and that debug endpoints are #if DEBUG only.
Report each step as OK or the exact problem. Don't change anything else.
```

## Questions fréquentes

### Est-ce sûr de mettre une clé API RevenueCat dans une app iOS ?

Oui, si c'est la clé SDK publique (`appl_` ou `test_`). Cette clé est faite pour être embarquée. La clé secrète (`sk_`) ne doit jamais se trouver dans l'app ; utilise-la seulement sur un serveur ou dans la CLI.

### Où ranger la clé .p8 de Sign in with Apple ?

Uniquement dans les variables d'environnement de ton serveur. Le serveur s'en sert pour générer le JWT du client secret d'Apple au démarrage, donc l'app n'en a jamais besoin et rien n'expire par surprise.

### Un Google iOS client ID est-il secret ?

Non. Les clients OAuth iOS n'ont pas de secret, et le client ID est de toute façon visible dans l'app. Le Google web client secret, lui, est un vrai secret et va sur le serveur.

### Comment donner un accès à App Review quand la connexion se fait par code e-mail ?

Crée un compte de review dont un admin définit le code de connexion sur le serveur, et mets cette adresse et ce code dans App Store Connect. Ne mets rien de précieux dans le compte, et change ou désactive le code après la review.

### Puis-je laisser Claude Code ou Codex lire mon fichier .env ?

Moi, non. Laisse l'agent lister les noms des variables (par exemple avec `list_env_keys` de Coolify ou `cut -d= -f1 .env`) et donne-lui des tokens limités via sa propre configuration. Tout ce qu'il lit peut finir dans une transcription.

### Que faire si j'ai collé un secret dans un chat IA ?

Renouvelle-le. Les transcriptions sont stockées sous forme de fichiers et dans les logs du fournisseur, donc considère la valeur comme fuitée et remplace-la dans l'environnement du serveur.

### Comment masquer les tokens dans les captures d'écran de l'app ?

Floute les zones exactes avec ImageMagick ou un outil équivalent, puis zoome pour vérifier que le flou les cache. Vérifie les adresses IP, e-mails, team IDs et bearer tokens.

## Pour aller plus loin

Pour donner à un agent un accès sûr à ton serveur, lis [comment laisser un agent IA piloter ton serveur Coolify en toute sécurité](/blogs/ai-agent-control-coolify-server). Côté RevenueCat, [configurer le serveur MCP RevenueCat et les paywalls en SwiftUI](/blogs/revenuecat-mcp-server-setup-paywalls-swiftui) couvre les produits et les offerings, et les tutos de connexion avec [Apple](/blogs/apple-sign-in-supabase-ios-tutorial) et [Google](/blogs/google-sign-in-supabase-ios-tutorial) couvrent le côté client.
