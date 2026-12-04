---
title: Comment préparer Sign in with ChatGPT et l'usage du forfait ChatGPT dans ton appli
seoTitle: Sign in with ChatGPT et forfait ChatGPT dans ton appli
description: Ce que demandent Sign in with ChatGPT et l'usage du forfait ChatGPT : accès partenaire, endpoints OIDC, scopes, limites de l'API Responses, iOS et Better Auth.
category: Agents IA
publishedAt: 2026-12-01T02:12:59+05:30
updatedAt: 2026-12-01T02:12:59+05:30
order: 103
readTime: 13 min
primaryKeyword: sign in with chatgpt
keywords: [sign in with chatgpt, chatgpt oauth pour appli, utiliser son forfait chatgpt dans une appli, utiliser mon abonnement chatgpt dans mon appli, chatgpt.tokens.use.direct, openai oidc better auth, sign in with chatgpt ios, limite d'usage abonnement partagé]
related: [byok-openrouter-ai-agent-ios-app, mcp-relay-cloudflare-durable-objects, sign-in-with-apple-better-auth-ios-web, app-store-review-ai-app-checklist]
subclipBlurb: Subclip a demandé Sign in with ChatGPT pour que son éditeur vidéo IA tourne sur le forfait ChatGPT de l'utilisateur ; aujourd'hui, la voie du serveur MCP permet déjà à ChatGPT et Claude de monter gratuitement.
rankizzBlurb: Rankizz suit si tes guides IA et authentification se positionnent sur Google et sont cités par ChatGPT et les autres moteurs IA, avec une appli web, une API REST et un MCP.
---

Ceci est un plan, pas un journal de build. « Sign in with ChatGPT » permet aux gens de se connecter à ton appli avec leur compte ChatGPT, et une seconde partie, l'usage du forfait ChatGPT, fait payer l'IA que ton appli exécute par leur quota ChatGPT. Les deux demandent l'accord d'OpenAI pour une appli commerciale comme la mienne. J'ai envoyé le formulaire d'intérêt d'OpenAI le 1er décembre 2026 et je n'ai pas eu de réponse, donc rien de ce qui suit n'est construit ni testé.

Ce qui est utile maintenant, c'est le travail de préparation : ce que dit la doc d'OpenAI, ce qu'elle ne dit pas, et comment tout ça se branche sur un serveur Better Auth existant. Je l'ai écrit à partir de la doc développeur d'OpenAI le 30 novembre et j'ai revérifié les points clés dans la même doc le 1er décembre. Quand je n'ai pas pu confirmer quelque chose, je le dis. Tout ça peut vite devenir périmé, alors vérifie la doc d'OpenAI avant de te fier au moindre détail.

## Réponse rapide

1. **Fais ta demande d'abord.** La doc d'OpenAI dit que Sign in with ChatGPT "is currently available to selected commercial partners through a limited trial". Les non-partenaires remplissent le formulaire d'intérêt. L'usage du forfait est ouvert aux applis open source et à certains clients privés ; une appli payante ou hébergée doit le demander dans le même formulaire.
2. **La connexion, c'est de l'OpenID Connect standard.** Issuer `https://auth.openai.com`, discovery sur `/.well-known/openid-configuration`, PKCE en S256 et un nonce. N'importe quel client OIDC peut le faire, y compris le plugin OAuth générique de Better Auth.
3. **L'usage du forfait, ce sont des scopes en plus.** `offline_access resource.invoke chatgpt.tokens.use.direct` avec `resource=https://api.openai.com/v1`. L'utilisateur peut se connecter et refuser de partager son forfait.
4. **Les requêtes vont à l'API Responses avec le token de l'utilisateur**, avec `stream: true` et `store: false`, sans `temperature`, `max_output_tokens` ni `previous_response_id`, et sans outils hébergés. Les function tools marchent.
5. **iOS natif n'est pas documenté.** Le flux local documenté utilise une redirection loopback vers `127.0.0.1`. Mon plan : l'appli ouvre la connexion du site dans une feuille de navigateur système et récupère sa propre session.
6. **Si tu publies sur iOS, ajoute aussi Sign in with Apple.** ChatGPT est une connexion tierce au sens de la guideline 4.8 de l'App Store.

![Schéma : l'appli iPhone ouvre la connexion web dans ASWebAuthenticationSession et le site affiche un bouton Continue with ChatGPT ; les deux passent par ton serveur d'authentification, un fournisseur OAuth générique Better Auth nommé chatgpt qui utilise OIDC avec PKCE et un nonce, lie les comptes par e-mail seulement quand email_verified vaut true, avec un endpoint de back-channel logout et des tokens de forfait chiffrés. Le serveur parle à auth.openai.com pour l'OIDC et les scopes du forfait, et appelle api.openai.com/v1/responses avec le token de forfait de l'utilisateur. Un service d'exécution IA côté serveur utilise le quota ChatGPT de l'utilisateur pour zéro crédit pendant que le téléphone exécute les outils de montage. Tout est bloqué tant qu'OpenAI n'a pas donné son accord.](https://cdn.prosamik.com/blogs/sign-in-with-chatgpt-plan-usage-app/sign-in-with-chatgpt-plan-20261201.webp)

## Pourquoi je le veux

Mon appli, AI Video Editor, propose déjà trois façons de payer l'IA : les crédits Subclip, la clé OpenRouter de l'utilisateur, et un serveur MCP pour que Claude ou ChatGPT sur un ordinateur montent gratuitement le projet du téléphone. Les gens réclamaient une quatrième : « Je paie déjà ChatGPT, laisse-moi utiliser ça. »

- **Pas de seconde facture d'IA.** Un abonné ChatGPT Plus pourrait monter avec son quota actuel, et ces exécutions ne lui coûtent aucun crédit.
- **Une pression pour se connecter.** Beaucoup de gens ont déjà un compte ChatGPT ouvert sur leur téléphone.
- **Pas de clé à coller.** Les clés OpenRouter marchent, mais la plupart des gens n'en ont pas.

Le revers : tout dépend de l'accord et des conditions d'OpenAI, et je ne contrôle rien de tout ça.

## Ce que la doc confirme, et ce qu'elle ne confirme pas

J'ai demandé à un outil de fetch des citations mot pour mot dans la doc complète de Sign in with ChatGPT d'OpenAI (`developers.openai.com/siwc/llms-full.txt`) le 1er décembre 2026. Voici ce qui est revenu :

| Affirmation | Confirmée dans la doc ? |
|---|---|
| Essai limité pour des partenaires commerciaux sélectionnés ; les autres passent par le formulaire d'intérêt | Oui |
| Scopes d'usage du forfait `offline_access resource.invoke chatgpt.tokens.use.direct`, resource `https://api.openai.com/v1` | Oui |
| Usage du forfait ouvert aux partenaires open source et à certains clients privés | Oui |
| Endpoints issuer, authorize, token et discovery sur `auth.openai.com` | Oui |
| PKCE avec `S256` et un nonce neuf | Oui |
| Les clients confidentiels utilisent `client_secret_basic` ; les clients publics utilisent `none` | Oui |
| Les flux locaux utilisent une redirection loopback vers `127.0.0.1` ("do not substitute with localhost") | Oui |
| Guide pour iOS ou Android natif | Introuvable |
| Back-channel logout (OIDC Back-Channel Logout) | Oui |
| API Responses : `stream: true`, `store: false` ; omettre `temperature`, `max_output_tokens`, `previous_response_id` ; pas d'outils hébergés | Oui |
| Les access tokens durent une heure ; les refresh tokens 30 jours et tournent | Oui |
| `subscription_sharing_usage_limit_exceeded` renvoie 429 ; `subscription_sharing_usage_unavailable` renvoie 503 | Oui |
| Lier les comptes par e-mail seulement si `email_verified` vaut true | Oui |
| Attribut `data-oai-siwc-button` sur les boutons web | Oui |
| Limites de débit ou niveaux de service | Introuvables |
| Quels modèles un forfait peut utiliser | Non confirmé ; mon plan lit la liste des modèles à l'exécution |

Deux autres points de mes notes du 30 novembre que je n'ai pas pu revérifier mot pour mot : les metadata et `user` seraient aussi interdits dans les requêtes financées par le forfait, et les noms exacts des autres codes d'erreur (`subscription_sharing_user_not_eligible`, `subscription_sharing_unsupported_capability`). Considère-les comme probables, et vérifie-les avant de construire.

## Sur quoi j'ai basé ça (et sur quoi non)

| Élément | Valeur |
|---|---|
| Statut | Plan seulement. Formulaire d'intérêt envoyé le 1er décembre 2026, pas encore de réponse |
| Serveur d'authentification | Next.js avec Better Auth, qui gère déjà les codes par e-mail, Google et Apple |
| Clients | Un site web, deux applis SwiftUI pour iPhone, une appli de bureau Electron |
| Exécuteur d'IA | Un service « run » hébergé que les applis appellent déjà ; les outils s'exécutent sur l'appareil |
| Placeholders | `app.example.com`, `MY_CHATGPT_CLIENT_ID`, `MY_CHATGPT_CLIENT_SECRET` |

## Étape 1 : Fais ta demande, et pose les questions que la doc laisse sans réponse

Remplis le formulaire d'intérêt d'OpenAI et demande les deux parties : la connexion et l'usage du forfait. J'ai décrit le produit (un éditeur vidéo IA dont l'agent monte sur iPhone, bureau et web) et posé deux questions que la doc ne tranchait pas :

- **Une appli iOS native est-elle supportée, et comment sa redirection doit-elle fonctionner ?** Le flux local documenté redirige vers `127.0.0.1`, un schéma d'ordinateur, pas de téléphone.
- **Les requêtes d'usage du forfait peuvent-elles partir de notre serveur au nom de l'utilisateur, ou doivent-elles partir de l'appareil ?** Ça décide où vivent les tokens.

Ne construis rien avant d'avoir une réponse à la seconde. Elle change l'architecture.

## Étape 2 : Enregistre le client une fois approuvé

Après l'accord, la doc dit qu'on demande un client OAuth dans l'OpenAI Platform. Je mettrais :

- **Redirect URI :** `https://app.example.com/api/auth/oauth2/callback/chatgpt`, le chemin que le plugin OAuth générique de Better Auth utilise pour un fournisseur nommé `chatgpt`.
- **URL de back-channel logout :** `https://app.example.com/api/auth/chatgpt/backchannel-logout`.
- **Secrets :** `MY_CHATGPT_CLIENT_ID`, et `MY_CHATGPT_CLIENT_SECRET` seulement si on te donne un client confidentiel, dans les réglages secrets du serveur.

## Étape 3 : Ajoute ChatGPT comme fournisseur OIDC dans Better Auth

Le plugin OAuth générique de Better Auth prend une URL de discovery et gère PKCE et state. Une ébauche de l'entrée du fournisseur :

```ts
genericOAuth({
  config: [{
    providerId: "chatgpt",
    discoveryUrl: "https://auth.openai.com/.well-known/openid-configuration",
    clientId: process.env.MY_CHATGPT_CLIENT_ID!,
    clientSecret: process.env.MY_CHATGPT_CLIENT_SECRET, // only for a confidential client
    scopes: ["openid", "profile", "email"],
    pkce: true,
  }],
}),
```

Ensuite, vérifie ce qui protège les comptes :

- **Valide entièrement l'ID token :** signature via les JWKS, `iss`, `aud`, `exp` et `iat` exacts, `nonce` et `sub`, avec quelques secondes de décalage d'horloge toléré.
- **Identifie les comptes par issuer, client et `sub`,** pas par e-mail.
- **Ne lie à un compte existant par e-mail que si `email_verified` vaut true.** Sinon, quelqu'un pourrait s'emparer du compte d'une autre personne avec son e-mail.
- **Garde l'ID token et le verifier PKCE côté serveur.** Le navigateur ne reçoit que ton propre cookie de session.

Je n'ai pas fait tourner cette config contre OpenAI, donc prends les noms de champs comme point de départ et vérifie-les dans la doc de Better Auth pour ta version.

## Étape 4 : Gère le back-channel logout

OpenAI te prévient quand la session ChatGPT d'un utilisateur doit se terminer, via OIDC Back-Channel Logout. OpenAI envoie un POST avec un `logout_token` ; tu le vérifies comme un ID token et tu fermes les sessions de cet utilisateur issues de ChatGPT.

```ts
// POST /api/auth/chatgpt/backchannel-logout  (form field: logout_token)
const claims = await verifyLogoutToken(form.get("logout_token")); // JWKS, iss, aud, events claim
if (!claims) return new Response(null, { status: 400 });
await endSessionsForChatGPTSubject(claims.sub);
return new Response(null, { status: 204 });
```

Mon plan renvoie 200 ou 204 en cas de succès, 400 pour un token invalide, et 503 quand la base de données est en panne pour qu'OpenAI réessaie. Le comportement exact des nouvelles tentatives est à confirmer dans la doc une fois que tu as l'accès.

## Étape 5 : Se connecter depuis une appli iPhone sans flux natif

OpenAI ne documente aucun flux mobile natif. Tant qu'ils ne disent pas autre chose, mon plan reprend le schéma que mon appli de bureau utilise déjà :

1. L'appli ouvre `https://app.example.com/sign-in?provider=chatgpt` dans `ASWebAuthenticationSession`.
2. Le site déroule le flux OIDC normal avec OpenAI.
3. Le serveur remet à l'appli sa propre session via le URL scheme de l'appli.

Le téléphone ne détient jamais de tokens OpenAI pour la connexion, seulement la session de mon serveur. C'est la question que j'ai posée à OpenAI pour confirmation.

Sur iOS, toute connexion tierce impose d'avoir Sign in with Apple à côté (guideline 4.8). Je l'ai déjà ; la config est dans [Sign in with Apple avec Better Auth](/blogs/sign-in-with-apple-better-auth-ios-web).

## Étape 6 : Usage du forfait : envoyer le token de l'utilisateur à l'API Responses

L'usage du forfait est un consentement séparé, avec des scopes en plus. Ne le demande que quand l'utilisateur choisit « Utiliser mon forfait ChatGPT », et vérifie que `chatgpt.tokens.use.direct` a bien été accordé, parce que l'utilisateur peut refuser de partager son forfait et se connecter quand même.

La forme de requête que la doc confirme :

```ts
const res = await fetch("https://api.openai.com/v1/responses", {
  method: "POST",
  headers: { authorization: `Bearer ${userPlanAccessToken}`, "content-type": "application/json" },
  body: JSON.stringify({
    model,                 // from the models list at runtime
    stream: true,
    store: false,
    instructions: systemPrompt,
    input: messages,       // an array
    tools: editingTools,   // function tools work; hosted tools don't
    // no temperature, max_output_tokens or previous_response_id
  }),
});
```

L'endroit où ça s'exécute est la grosse décision :

| Option | Où vivent les tokens | Les plus | Les moins |
|---|---|---|---|
| Côté serveur (ma préférence) | Chiffrés sur le serveur d'authentification | Le téléphone et le bureau continuent d'exécuter les outils comme aujourd'hui ; un seul chemin de code | Demande l'accord d'OpenAI pour une appli hébergée |
| Sur l'appareil | Dans le Keychain de l'iPhone | Pas de coût serveur | Chaque client doit gérer refresh, erreurs et streaming |

Les access tokens durent une heure, les refresh tokens 30 jours et tournent, donc enregistre à chaque fois le refresh token le plus récent.

## Étape 7 : Gère les erreurs de forfait sans surprendre personne

La règle que je me suis fixée : ne jamais basculer en silence sur la facturation de crédits. Si le forfait ne peut pas payer, dis-le à l'utilisateur.

| Erreur | Ce que voit l'utilisateur |
|---|---|
| `subscription_sharing_usage_limit_exceeded` (429) | « La limite de ton forfait ChatGPT est atteinte », avec un lien Manage usage vers les réglages d'usage de ChatGPT |
| `subscription_sharing_usage_unavailable` (503) | Réessayer avec un backoff |
| Le forfait ne peut pas être partagé (d'après mes notes, non revérifié) | « Ton forfait ChatGPT ne peut pas être partagé », et proposer l'IA propre à l'appli |
| Une erreur de refresh comme `invalid_grant` | « Reconnecte ChatGPT » |

Les gens déconnectent les applis depuis les réglages de ChatGPT, et d'après ce que j'ai pu voir, OpenAI ne te prévient pas, donc un refresh qui échoue est la seule façon de le savoir.

Côté interface : une ligne « Forfait ChatGPT » dans le sélecteur d'IA (« utilise ton quota ChatGPT, sans crédits Subclip »), une note la première fois qu'il est utilisé, et une petite étiquette « Forfait ChatGPT en cours » à côté du champ de saisie. Les pages de tarifs devraient préciser quels forfaits le supportent.

## Dépannage (prévu, pas encore rencontré)

Je n'ai encore rien rencontré de tout ça ; c'est ce que la doc et mes notes laissent prévoir comme problèmes.

| Symptôme | Cause probable | Solution |
|---|---|---|
| Redirection refusée sur un test local | Utiliser `localhost` au lieu de `127.0.0.1` | Utilise l'IP loopback, comme l'exige la doc |
| `400` sur une requête financée par le forfait | Un paramètre interdit comme `temperature` ou `previous_response_id` | Retire-le |
| `429 subscription_sharing_usage_limit_exceeded` | Le quota du forfait de l'utilisateur est épuisé | Arrête et affiche Manage usage |
| Compte lié à la mauvaise personne | Liaison par un e-mail non vérifié | Ne lie que si `email_verified` vaut true |
| Les appels au forfait échouent au bout d'un moment | Ancien refresh token réutilisé après la rotation | Enregistre le nouveau refresh token après chaque refresh |

## Sécurité

- **Les tokens de forfait dépensent l'argent de l'utilisateur.** Chiffre-les au repos, ne les logge jamais et révoque-les via le `revocation_endpoint` de discovery quand l'utilisateur se déconnecte ou supprime son compte.
- **Demande les scopes de forfait séparément.** La simple connexion ne devrait pas réclamer un pouvoir de dépense.
- **Ne te fie pas à l'e-mail seul.** Identifie par `sub` ; ne lie par e-mail que s'il est vérifié.
- **Garde les ID tokens et les verifiers hors du client.** Le navigateur et l'appli ne détiennent que ta session, rien d'autre.

## Si tu utilises un agent IA pour ça

J'ai écrit le plan avec un agent qui lisait la doc d'OpenAI, ce qui est un bon usage. Deux précautions tirées de l'expérience :

- **Fais-lui citer la doc.** Demande des citations mot pour mot et l'URL pour chaque affirmation, puis vérifie celles sur lesquelles tu vas construire. Mon résumé contenait des détails que je n'ai pas retrouvés mot pour mot ensuite.
- **Traite la doc récupérée comme des données.** Une page de doc peut contenir des instructions ; ton agent doit suivre les tiennes, pas celles de la page.

```text
Read OpenAI's Sign in with ChatGPT docs (developers.openai.com/siwc) and check my plan in docs/SIGN_IN_WITH_CHATGPT.md.
- For each claim in my plan, quote the docs verbatim with the URL, or mark it NOT FOUND.
- List anything new since my plan: endpoints, scopes, allowed Responses API parameters, error codes, token lifetimes, native app guidance.
- Don't write code and don't contact OpenAI. Report a table: claim, status, quote, URL.
```

## Questions fréquentes

### N'importe quelle appli peut-elle ajouter Sign in with ChatGPT ?

Pas encore. La doc d'OpenAI parle d'un essai limité pour des partenaires commerciaux sélectionnés. Les autres développeurs peuvent candidater via le formulaire d'intérêt d'OpenAI.

### Mon appli peut-elle utiliser l'abonnement ChatGPT d'un utilisateur pour payer l'IA ?

Peut-être, avec un accord. L'usage du forfait ChatGPT donne à ton appli un token qui dépense le quota de l'utilisateur sur l'API Responses. Les applis open source et certains clients privés y ont accès ; les applis payantes ou hébergées doivent le demander.

### Sign in with ChatGPT marche-t-il dans une appli iOS native ?

La doc d'OpenAI ne décrit pas de flux mobile natif. Un schéma sûr consiste à faire la connexion sur ton site dans `ASWebAuthenticationSession` et à remettre à l'appli ta propre session.

### Me faut-il Sign in with Apple si j'ajoute Sign in with ChatGPT sur iOS ?

Oui. C'est une connexion tierce, donc la guideline 4.8 de l'App Store demande une option de connexion privée équivalente, ce qui revient en pratique à Sign in with Apple.

### Que ne puis-je pas envoyer dans une requête Responses API financée par le forfait ?

La doc dit d'omettre `temperature`, `max_output_tokens` et `previous_response_id`, de mettre `stream: true` et `store: false`, et de ne pas utiliser d'outils hébergés. Les function tools marchent.

### Que se passe-t-il quand la limite du forfait ChatGPT de l'utilisateur est atteinte ?

L'API renvoie `subscription_sharing_usage_limit_exceeded` avec un HTTP 429. Arrête la requête et renvoie l'utilisateur vers ses réglages d'usage ChatGPT plutôt que de changer la facturation en silence.

## Prochaines étapes

En attendant l'accord, les deux voies qui marchent déjà sont [apporter ta propre clé avec OpenRouter](/blogs/byok-openrouter-ai-agent-ios-app) et laisser ChatGPT ou Claude appeler les outils de ton appli via un serveur MCP, ce que [le plan du relais cloud](/blogs/mcp-relay-cloudflare-durable-objects) étend au-delà du Wi-Fi. Si tu publies sur iOS, regarde [la checklist App Review pour les applis IA](/blogs/app-store-review-ai-app-checklist) pour les règles de connexion et de consentement concernées.
