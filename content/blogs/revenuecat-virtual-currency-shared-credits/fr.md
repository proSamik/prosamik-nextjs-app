---
title: Comment partager un même solde de crédits entre deux apps iOS et le web avec RevenueCat Virtual Currency
seoTitle: Partager des crédits entre apps iOS avec RevenueCat
description: Partage un solde de crédits entre deux apps iOS et un site avec RevenueCat virtual currency : un projet, des grants par app, un webhook et des fixes rc CLI.
category: Apple App Store
publishedAt: 2026-12-01T02:12:45+05:30
updatedAt: 2026-12-01T03:20:33+05:30
order: 94
readTime: 15 min
primaryKeyword: revenuecat virtual currency
keywords: [revenuecat virtual currency, revenuecat cli, partager des crédits entre apps, revenuecat plusieurs apps un projet, revenuecat webhook crédits, virtual_currency_transaction webhook, revenuecat product grants, revenuecat test store]
related: [price-in-app-credit-passes-apple-cut, revenuecat-mcp-server-setup-paywalls-swiftui, revenuecat-tutorial-for-ios-dashboard-setup, build-video-editor-app-iphone-swiftui]
subclipBlurb: AI Video Editor et Viral Captions de Subclip partagent un seul projet RevenueCat comme ça, donc les crédits achetés dans l'une ou l'autre des apps iPhone, ou sur le site, arrivent sur le même compte Subclip.
rankizzBlurb: Rankizz suit comment des guides pour développeurs comme celui-ci se classent et sont cités par la recherche IA, avec une web app, une API REST et un MCP.
---

À la fin de ce guide, deux apps iPhone et un site vendent des crédits sur un seul solde de compte. Un pass acheté dans l'app A, un pass acheté dans l'app B et un forfait acheté sur le web s'ajoutent aux mêmes crédits, et l'utilisateur peut les dépenser partout où il se connecte. Chaque app peut quand même donner sa propre quantité pour le même type de pass.

C'est pour les développeurs qui ont plusieurs apps sur un même système de comptes et qui vendent des pass consommables ou des packs de crédits via RevenueCat. Il te faut un projet RevenueCat, des produits dans App Store Connect, un serveur avec des comptes utilisateurs et un endpoint de webhook, et idéalement la `rc` CLI. C'est la config derrière AI Video Editor de Subclip et Viral Captions.

![Schéma : l'app iPhone A et l'app iPhone B envoient leurs achats vers un seul projet RevenueCat qui contient les deux apps App Store plus une Test Store, les produits, les packages, l'offering, un entitlement premium et les virtual currencies WEEK_CREDITS, HALF_CREDITS, MONTH_CREDITS et LIFE_CREDITS avec des product grants (100 unités = 1 crédit). RevenueCat appelle le webhook du serveur, qui vérifie l'en-tête Authorization, traite les événements VIRTUAL_CURRENCY_TRANSACTION issus des achats in-app, exige que la correspondance produit-currency soit bonne, enregistre la fenêtre du pass et accorde les crédits une seule fois par ID d'événement dans un solde de compte unique. Le checkout du site écrit sur le même compte, et les apps lisent le solde avec GET /billing/access.](https://cdn.prosamik.com/blogs/revenuecat-virtual-currency-shared-credits/shared-credits-architecture-20261201b.webp)

## Pourquoi un seul projet pour les deux apps

Quand j'ai ajouté la deuxième app iPhone, mon agent l'a mise dans le projet RevenueCat existant, à côté de la première. Plus tard, je m'en suis rendu compte et je lui ai demandé pourquoi il n'avait pas créé de nouveau projet, et si je devais en créer un. Sa réponse m'a convaincu d'en garder un seul :

- **Un seul solde de crédits.** Ce que quelqu'un achète dans l'une ou l'autre des apps arrive sur son unique compte, et il peut se connecter à l'une ou l'autre pour s'en servir.
- **Rien à reconstruire.** Le webhook qui transforme les achats en crédits couvrait déjà les deux apps, tout comme l'entitlement, l'offering et la liste des clients.
- **Un seul dashboard.** Les revenus des deux apps au même endroit, toujours filtrables par app.
- **Moins à maintenir.** Un seul endroit pour modifier les produits, les grants et les réglages du webhook.

Avec deux projets, il aurait fallu copier chaque produit, entitlement et offering, ajouter un deuxième webhook et modifier le serveur pour qu'il l'accepte. Tant que ce n'était pas déployé, les achats de la nouvelle app ne se seraient pas transformés en crédits. Séparer les projets a du sens quand les apps ont des comptes ou une facturation distincts. Les miennes n'en ont pas.

La seule chose que je changerais, c'est le nom : le projet portait encore le nom de la première app.

## Réponse rapide

1. Mets toutes les apps qui partagent des comptes dans **un seul projet RevenueCat**, et utilise l'ID de ton compte comme app user ID RevenueCat dans chaque app.
2. Crée **une virtual currency par durée de pass** (par exemple une de 7 jours, une de 15 jours, une de 30 jours et une à vie). Stocke les montants en centièmes (100 unités = 1 crédit) pour que les coûts fractionnaires fonctionnent.
3. Donne à chaque currency des **product grants** : un grant par groupe de produits qui doivent donner la même quantité. Deux apps peuvent vendre « le pass de 7 jours » avec des montants de crédits différents dans la même currency.
4. Pointe le **webhook** du projet vers ton serveur. Traite les événements `VIRTUAL_CURRENCY_TRANSACTION` issus des achats in-app, vérifie une correspondance produit-currency et accorde les crédits une seule fois par ID d'événement.
5. **Ajoute chaque nouvel ID de produit à la correspondance du serveur** avant de publier. Un achat dont le produit n'est pas dans la liste ne déclenche rien.
6. Teste avec la **Test Store** de RevenueCat dans les builds debug, et garde un argument de lancement qui force le vrai sandbox App Store.

## Sur quoi je l'ai fait tourner

| Élément | Valeur |
|---|---|
| Apps | Deux apps iPhone (SwiftUI) plus une app Test Store, dans un seul projet RevenueCat |
| Types de pass | Consommables 7 jours, 15 jours, 30 jours ; Lifetime non consommable |
| Crédits | Virtual currencies `WEEK_CREDITS`, `HALF_CREDITS`, `MONTH_CREDITS`, `LIFE_CREDITS` (plus une currency de pass à la journée retirée) |
| Serveur | Next.js avec Better Auth, Postgres, une route de webhook RevenueCat |
| Outils | `rc` CLI (la ligne de commande de RevenueCat) pilotée par Claude Code |
| Placeholders | `<project-id>`, `prod_<id>`, `pkg_<id>`, `app.example.editor` |

## Étape 1 : utilise le même app user ID partout

Configure RevenueCat avec l'ID de ton propre compte, pas un ID anonyme, dans chaque app. Ainsi, chaque achat appartient au compte, quelle que soit l'app qui l'a fait.

```swift
// After sign-in. The public SDK key is the only key in the app.
Purchases.configure(withAPIKey: publicSDKKey, appUserID: account.id)
Purchases.shared.attribution.setAttributes(["app": "editor-ios"])
```

Après le premier achat, tu devrais voir le client dans RevenueCat sous l'ID de ton compte. Si tu vois `$RCAnonymousID:...`, l'achat a eu lieu avant la connexion. Mon serveur ignore les IDs anonymes, donc exige une connexion avant d'afficher le paywall.

## Étape 2 : crée une currency par durée de pass

Une virtual currency est un solde que RevenueCat tient par client, alimenté par des **product grants** : « quand le produit X est acheté, ajoute N unités ». J'ai fait une currency par durée de pass, parce que le serveur lit le code de la currency pour savoir combien de temps dure le pass :

```ts
const PASS_DURATION_MS = {
  WEEK_CREDITS: 7 * DAY,
  HALF_CREDITS: 15 * DAY,
  MONTH_CREDITS: 30 * DAY,
}; // LIFE_CREDITS never expires
```

Quand j'ai ajouté un pass de 15 jours, ça voulait dire une nouvelle currency, créée avec la commande d'API brute de la CLI :

```bash
rc api POST /projects/<project-id>/virtual_currencies --body '{
  "code": "HALF_CREDITS",
  "name": "15-Day Pass Credits",
  "description": "15-Day Pass credits in hundredths; 100 units equals one displayed credit.",
  "product_grants": [
    { "product_ids": ["prod_<editor-15day>", "prod_<test-15day>"], "amount": 18000, "expire_at_cycle_end": false }
  ]
}'
```

Tu dois récupérer la currency en JSON avec `"state":"active"`. `18000` unités, ça fait 180 crédits.

## Étape 3 : donne à chaque app sa propre quantité avec des grants séparés

Après [le repricing des pass](/blogs/price-in-app-credit-passes-apple-cut), le pass de 7 jours de la nouvelle app donne 90 crédits, alors que celui de l'ancienne app en donne toujours 250 (des montants d'exemple, pas les vrais). Les deux sont des « crédits du pass de 7 jours », donc les deux restent dans `WEEK_CREDITS`, sous forme de deux grants :

![Schéma avec des montants d'exemple : quatre currencies avec leurs product grants. WEEK_CREDITS a le pass 7 jours de l'app A et le produit de test à 25000 unités (250 crédits) et le pass 7 jours de l'app B à 9000 (90 crédits). HALF_CREDITS, nouvelle pour le pass de 15 jours, a le pass 15 jours de l'app B et le produit de test à 18000 (180 crédits). MONTH_CREDITS a le pass 30 jours de l'app A et le produit de test à 25000 (250 crédits) et le pass 30 jours de l'app B à 27000 (270 crédits). LIFE_CREDITS a le Lifetime des deux apps et le produit de test à 120000 (1 200 crédits). Le code de la currency dit au serveur combien de temps dure le pass ; le grant dit à RevenueCat combien de crédits donner. Une nouvelle durée de pass appelle une nouvelle currency ; une quantité différente pour une app appelle un nouveau grant dans la même currency.](https://cdn.prosamik.com/blogs/revenuecat-virtual-currency-shared-credits/product-grants-per-app-20261201b.webp)

```bash
rc api POST /projects/<project-id>/virtual_currencies/WEEK_CREDITS --body '{
  "product_grants": [
    { "product_ids": ["prod_<appA-7day>", "prod_<test-7day>"], "amount": 25000, "expire_at_cycle_end": false },
    { "product_ids": ["prod_<appB-7day>"], "amount": 9000, "expire_at_cycle_end": false }
  ]
}'
```

**La mise à jour remplace toute la liste de grants.** Lis d'abord les grants actuels (`rc api GET /projects/<project-id>/virtual_currencies`), ajoute ta modification et renvoie le tout. Si tu n'envoies que le nouveau grant, les produits de l'autre app arrêtent de donner des crédits.

La règle à laquelle je suis arrivé : une nouvelle **durée** de pass appelle une nouvelle currency ; une **quantité** différente pour une app appelle un nouveau grant dans la même currency.

## Étape 4 : branche les produits, les packages et l'entitlement

Chaque produit doit aussi être dans un package de l'offering que l'app affiche, et rattaché à l'entitlement. Avec `rc`, ça fait quelques commandes :

```bash
P=<project-id>
rc products create --project-id $P --store-id app.example.editor.15daypass \
  --type consumable --app-id <app-B-id> --display-name "15-Day Pass" --json --no-input
rc packages create <offering-id> --project-id $P --lookup-key '$rc_custom_15_day_pass' \
  --display-name "15-Day Pass" --json --no-input
rc packages attach <package-id> prod_<editor-15day> prod_<test-15day> --project-id $P --json --no-input
rc entitlements attach <entitlement-id> prod_<editor-15day> prod_<test-15day> --project-id $P --json --no-input
```

Pour retirer un produit d'une app sans supprimer le package que les autres apps utilisent, détache-le : `rc packages detach <package-id> prod_<old-day-pass> --project-id $P`. C'est comme ça que la nouvelle app a perdu son pass à la journée pendant que l'ancienne continuait à vendre le sien.

## Étape 5 : transforme les événements du webhook en crédits sur ton serveur

Dans RevenueCat, ajoute un webhook vers ton serveur avec une valeur d'en-tête d'autorisation. Le serveur la vérifie, ignore tout sauf les achats, et ne fait confiance à un grant que si le produit correspond à la même currency :

```ts
if (!authorized(request)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
const event = payload.event;
if (event.type !== "VIRTUAL_CURRENCY_TRANSACTION" || event.source !== "in_app_purchase") {
  return NextResponse.json({ received: true, ignored: true });
}
for (const adj of event.adjustments ?? []) {
  const code = adj.currency?.code;
  if (adj.amount > 0 && passCurrencyForProduct(event.product_id) === code) {
    await recordPassPurchase({ eventId: `${event.id}:${code}`, userId, currencyCode: code, productId: event.product_id });
  }
}
// then grant adj.amount / 100 credits, keyed on `${event.id}:${code}` so a retry can't double-grant
```

Quelques détails qui comptent :

- **Compare le secret en temps constant** (`timingSafeEqual`), et rejette si l'en-tête est absent.
- **Ignore les expirations.** Les crédits de mes apps sont reportés, donc seul `source: in_app_purchase` ajoute de l'accès et des crédits.
- **Gère les remboursements.** Un remboursement arrive sous forme de `CANCELLATION` avec le motif `CUSTOMER_SUPPORT` plus un ajustement de currency négatif. Fais expirer le pass de cette transaction au lieu de supprimer la ligne, pour qu'un événement d'achat rejoué ne puisse pas l'enregistrer à nouveau.
- **Rends chaque écriture idempotente** sur l'ID d'événement. RevenueCat retente les livraisons échouées.

La correspondance est une simple liste d'IDs de produit (les IDs `prod_` de RevenueCat comme les identifiants du store) vers des codes de currency :

```ts
const PASS_PRODUCTS: ReadonlyArray<readonly [string, PassCurrency]> = [
  ["prod_<appB-7day>", "WEEK_CREDITS"],
  ["app.example.editor.7daypass", "WEEK_CREDITS"],
  ["prod_<appB-15day>", "HALF_CREDITS"],
  ["app.example.editor.15daypass", "HALF_CREDITS"],
  // ... every product in every app, plus Test Store products
];
```

Par sécurité, le serveur fait aussi une réconciliation : à chaque vérification de solde (au plus toutes les cinq minutes par utilisateur), il liste les achats du client avec l'API REST de RevenueCat et enregistre ceux qu'il a ratés. Il a quand même besoin de la correspondance, donc ça ne t'évite pas l'étape 6.

## Étape 6 : ajoute les nouveaux produits à la correspondance avant de publier

C'est l'erreur que j'ai vraiment faite. Après avoir créé les produits et les grants de la nouvelle app, l'agent m'a dit « la liste produit-pass du serveur a besoin des nouveaux IDs de produit iPhone, ça va dans le même changement que tu vas déployer ». Il a listé les lignes, et ne les a jamais ajoutées.

J'ai déployé le serveur le lendemain, et une vérification après le deploy a montré que les IDs de produit de la nouvelle app n'étaient toujours pas dans le fichier de correspondance. L'agent les avait écrits dans son rapport, pas dans le code. Je lui ai dit de faire le changement. D'ici là, un pass acheté dans la nouvelle app aurait débité l'utilisateur, RevenueCat aurait accordé la currency, et mon serveur l'aurait ignoré, parce que le produit n'était pas dans la liste. Le fix, c'était huit lignes dans le fichier de correspondance, puis un deploy.

Depuis, ma checklist pour tout nouveau produit est la suivante :

1. Produit dans App Store Connect.
2. Produit dans RevenueCat, dans un package et sur l'entitlement.
3. Produit dans un grant de currency avec la bonne quantité.
4. **ID de produit et identifiant du store dans la correspondance du serveur, déployée.**
5. Un achat en sandbox qui montre l'arrivée des crédits.

## Étape 7 : teste avec la Test Store, puis avec le sandbox

La Test Store de RevenueCat te permet de tester des achats sans App Store Connect : une boîte de dialogue d'achat, rien n'est débité. Les builds debug utilisent la clé Test Store et les builds release la clé App Store, avec un argument de lancement pour forcer le vrai sandbox en debug :

```swift
private static var apiKey: String {
    #if DEBUG
    if !ProcessInfo.processInfo.arguments.contains("-appStoreSandbox") { return testStorePublicKey }
    #endif
    return appStorePublicKey
}
```

Les produits de la Test Store sont des produits à part, ils ont donc besoin de leurs propres grants et de leurs propres lignes dans la correspondance du serveur (c'est pour ça que les schémas mentionnent un « produit de test » dans chaque grant). Après un achat, relis le solde depuis ton serveur plusieurs fois, parce que le webhook arrive un petit moment après.

## Ce qui a coincé au début

| Symptôme | Cause | Solution |
|---|---|---|
| `http_error: upstream returned a non-JSON HTTP 405 response (Method Not Allowed)` | Mise à jour d'une currency avec `rc api PATCH` | Envoie un `POST` vers le même chemin de currency |
| Erreurs de parsing JSON, puis `rc api --help` | J'ai utilisé `--data` pour le corps de la requête | `rc api` prend `--body` (une chaîne JSON, `@file` ou `@-` pour stdin) |
| `parameter_error: '' is too short` | Dans zsh, `set -- $pair` ne découpe pas une chaîne en mots, donc l'ID du package était vide | Utilise `set -- ${=pair}` dans zsh, ou un tableau bash |
| `unknown flag: --product-id` | J'ai deviné un flag pour `rc packages attach` | Les IDs sont positionnels : `rc packages attach <package-id> <product-id>...` |
| `requires at least 2 arg(s), only received 1` | Le même problème de découpage de mots dans zsh | `${=pair}` encore une fois |
| Un pass acheté dans la nouvelle app n'aurait ajouté aucun crédit | Les IDs de produit étaient listés dans un rapport mais jamais ajoutés à la correspondance du serveur, et le deploy est parti sans eux | Ajoute-les, redéploie et teste un achat en sandbox |
| « Pourquoi il n'y a pas de nouveau projet ? » | La deuxième app a été ajoutée au projet de la première exprès | Garde un projet par système de comptes ; renomme-le si le nom prête à confusion |

## Dépannage

| Symptôme | Cause | Solution |
|---|---|---|
| L'achat passe, mais aucun crédit | Le produit n'est dans aucun grant de currency | Cherche l'ID du produit dans `rc api GET /projects/<project-id>/virtual_currencies` |
| Crédits accordés dans RevenueCat, pas sur ton serveur | Produit absent de la correspondance du serveur, ou authentification du webhook en échec | Vérifie la correspondance et le journal de livraison du webhook dans RevenueCat |
| Le webhook renvoie 500 "did not map to a user" | Achat fait sous un app user ID anonyme | Configure RevenueCat avec l'ID du compte après la connexion |
| Le pass de l'autre app ne donne plus de crédits | Une mise à jour de currency a remplacé sa liste de grants | Renvoie la liste complète des grants, avec les produits de chaque app |
| Crédits en double | Un webhook rejoué a été traité deux fois | Utilise l'ID d'événement plus la currency comme clé de chaque écriture |
| Les achats en debug n'arrivent jamais au sandbox App Store | Les builds debug utilisent la clé Test Store | Lance avec `-appStoreSandbox` (ou ton équivalent) |

## Sécurité

- **Ne livre que des clés SDK publiques.** L'app contient la clé publique de RevenueCat ; le secret de l'API REST et celui du webhook restent sur le serveur. Vois [comment garder les secrets hors d'une app iOS](/blogs/keep-secrets-out-of-ios-app-ai-coding-agents).
- **Authentifie le webhook.** Vérifie l'en-tête d'autorisation en temps constant et renvoie 401 s'il manque.
- **Fais confiance à la correspondance, pas à l'événement seul.** N'accorde un pass que si le produit correspond à la même currency que celle ajustée par l'événement.
- **Garde les crédits côté serveur.** L'app lit le solde depuis ton serveur et ne le décide jamais.
- **Limite la portée de la CLI.** Utilise une clé RevenueCat limitée au projet sur lequel l'agent travaille.

## Si tu utilises un agent IA pour ça

- **Fais-lui lire l'état d'abord.** Qu'il liste les produits, les packages et les currencies avant de changer quoi que ce soit, et qu'il affiche la liste complète des grants qu'il compte envoyer.
- **Fais-lui montrer les commandes destructrices.** Détacher des produits, supprimer des packages ou remplacer des grants doit être montré et validé d'abord.
- **Demande-lui de modifier la correspondance, pas de la décrire.** « Ajoute ces lignes » et « montre-moi le diff » valent mieux que « ces lignes sont à ajouter ».
- **Ne colle jamais de clés secrètes RevenueCat dans le chat.** Connecte la CLI via son propre flux d'authentification.

```text
Check my RevenueCat setup for shared credits. Read only; don't change anything.
1. With the rc CLI, list the project's apps, products, packages per offering and virtual currencies with their product grants.
2. For every product in an offering, confirm it is in exactly one currency grant and report the amount in credits (units / 100).
3. Open my server's product-to-currency mapping at <path>. Report every RevenueCat product ID or store identifier that is in a grant but missing from the mapping, and every mapped product whose currency differs from its grant.
4. Report anything sold under an anonymous app user ID if the API shows it.
Report each step as OK or the exact problem. Don't change anything else.
```

## Questions fréquentes

### Deux apps iOS peuvent-elles partager un même projet RevenueCat ?

Oui. Ajoute les deux apps App Store à un projet et utilise le même app user ID (l'ID de ton compte) dans les deux. Les achats de l'une ou l'autre appartiennent alors au même client.

### Faut-il un projet RevenueCat ou deux pour plusieurs apps ?

Un seul, si les apps partagent des comptes et des crédits. Deux seulement si elles ont des comptes ou une facturation séparés, parce que deux projets veulent dire des produits, des entitlements et des offerings en double, et un deuxième webhook.

### Une même virtual currency peut-elle donner des quantités différentes selon l'app ?

Oui. Une currency a une liste de product grants, chacun avec ses propres IDs de produit et sa quantité. Mets les produits de chaque app dans leur propre grant.

### Comment mettre à jour une virtual currency avec la rc CLI ?

Utilise `rc api POST /projects/<project-id>/virtual_currencies/<CODE> --body '<json>'`. `PATCH` m'a renvoyé un 405. Le `product_grants` du corps remplace la liste existante, donc inclus tous les grants.

### Pourquoi un achat n'a-t-il pas ajouté de crédits ?

Le plus souvent parce que le produit n'est dans aucun grant de currency, ou n'est pas dans la correspondance de produits de ton serveur. Vérifie les deux, puis le journal de livraison du webhook dans RevenueCat.

### Qu'est-ce que la Test Store de RevenueCat ?

Un store RevenueCat pour tester des achats sans App Store Connect : tu obtiens une boîte de dialogue d'achat et rien n'est débité. Elle a sa propre clé et ses propres produits, qui ont besoin de leurs propres grants et entrées dans la correspondance.

### Les crédits doivent-ils vivre dans RevenueCat ou sur mon serveur ?

Le solde peut vivre dans la virtual currency de RevenueCat, mais ton serveur doit décider ce qu'un achat accorde et ce que coûte une action. Mon serveur enregistre chaque pass et reflète les crédits, donc le web et les deux apps lisent un seul nombre chez lui.

## Prochaines étapes

Pour décider combien de crédits chaque pass doit donner, lis [Comment fixer le prix des pass de crédits in-app sans perdre d'argent](/blogs/price-in-app-credit-passes-apple-cut). Pour créer les achats in-app eux-mêmes, vois [comment configurer une app dans App Store Connect quand l'API ne te laisse pas faire](/blogs/app-store-connect-api-iap-territories-browser-fallback). Pour les bases de RevenueCat, vois le [tutoriel de configuration du dashboard RevenueCat](/blogs/revenuecat-tutorial-for-ios-dashboard-setup) et [le guide du serveur MCP de RevenueCat](/blogs/revenuecat-mcp-server-setup-paywalls-swiftui). Les apps qui utilisent cette config font partie de [Subclip](subclip:inline-shared-credits).

Pour savoir si un guide comme celui-ci se classe et se fait citer dans les réponses IA, [Rankizz](rankizz:inline-guide-tracking) suit les mots-clés et les citations dans la recherche IA.
