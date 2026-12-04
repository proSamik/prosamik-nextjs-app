---
title: Configurer une app dans App Store Connect quand l'API refuse (IAP, territoires et plan B dans le navigateur)
seoTitle: IAP et territoires App Store Connect via l'API : le guide
description: Crée achats intégrés, prix et territoires avec l'API App Store Connect, change les prix, supprime des IAP et crée dans le navigateur l'app que l'API refuse.
category: Apple App Store
publishedAt: 2026-12-01T02:10:08+05:30
updatedAt: 2026-12-01T06:10:45+05:30
order: 104
readTime: 15 min
primaryKeyword: api achats intégrés app store connect
keywords: [app store connect api créer app 403, api achats intégrés app store connect, inAppPurchasePriceSchedules, inAppPurchaseAvailabilities, app store connect api territoires, exclure la chine app store connect api, supprimer achat intégré app store connect, app store connect api informations de review, agent ia app store connect]
related: [launch-ios-app-app-store-connect-api-agent, how-to-connect-revenuecat-to-app-store-connect, app-store-review-ai-app-checklist, ai-agent-api-wrapper-script-no-mcp]
subclipBlurb: L'éditeur vidéo IA de Subclip vend ses pass via des achats intégrés qu'un agent a créés, tarifés et limités à 174 territoires avec l'API App Store Connect.
rankizzBlurb: Rankizz suit si tes guides App Store et API se classent sur Google et sont cités par la recherche IA, avec une web app, une API REST et un MCP.
---

Ceci fait suite à [Comment automatiser App Store Connect avec l'API REST](/blogs/launch-ios-app-app-store-connect-api-agent), qui couvre le JWT, la clé et un script en lecture seule. Ici, j'utilise le même genre de script pour préparer une nouvelle app de A à Z : enregistrer le bundle ID, créer quatre achats intégrés avec des prix dans 174 territoires, remplir les champs de la fiche, changer les prix des pass un jour plus tard et supprimer un achat qui n'avait jamais été soumis. Et je te montre ce que l'API refuse, à commencer par la création de l'app elle-même.

## Réponse rapide

1. Enregistre le bundle ID avec `POST /v1/bundleIds`. Il revient avec la capacité In-App Purchase.
2. Crée la fiche de l'app dans le navigateur. `POST /v1/apps` renvoie `403 FORBIDDEN_ERROR` : "The resource 'apps' does not allow 'CREATE'".
3. Crée chaque achat intégré avec `POST /v2/inAppPurchases`, puis une localisation en-US.
4. Fixe son prix avec un seul `POST /v1/inAppPurchasePriceSchedules` : USA comme territoire de base et le price point qui correspond à ton prix. Apple s'occupe des autres territoires.
5. Définis où c'est vendu avec `POST /v1/inAppPurchaseAvailabilities`, en listant tous les territoires sauf ceux que tu exclus (j'ai laissé de côté la Chine continentale).
6. Fais pareil pour l'app avec `POST /v2/appAvailabilities`.
7. Pour changer un prix, envoie un nouveau price schedule. Pour retirer un achat intégré jamais soumis, `DELETE /v2/inAppPurchases/{id}`.

![Schéma : à gauche, ce que l'API App Store Connect a fait avec un client JWT : enregistrer le bundle ID avec la capacité IAP, activer Sign in with Apple, créer des IAP avec noms et descriptions, définir le price schedule avec USA comme base, disponibilité des IAP dans 174 territoires hors Chine, disponibilité de l'app hors Chine, classification d'âge, catégorie, sous-titre, URL de confidentialité, droits sur le contenu, informations App Review, changer les prix de trois IAP et en ajouter une quatrième, supprimer une IAP non soumise. À droite, ce qui a demandé le navigateur : créer la fiche de l'app (POST /v1/apps renvoie 403), la clé In-App Purchase, la clé Sign in with Apple et le Services ID, les réponses App Privacy et l'URL facultative Labels and Markings.](https://cdn.prosamik.com/blogs/app-store-connect-api-iap-territories-browser-fallback/asc-api-vs-browser-20261201.webp)

## Ce qui change par rapport au premier article

Le premier article reste en lecture seule, exprès. Celui-ci parle d'écriture, qui demande plus de soin :

- **Les appels d'écriture sont de longs corps JSON:API.** Les prix et les territoires utilisent des ressources `included` avec des ID temporaires comme `${p0}`. Facile de se tromper à la main, facile pour un script.
- **Certaines ressources ne peuvent pas être créées du tout.** La fiche de l'app, les clés et les réponses App Privacy.
- **Les écritures doivent pouvoir être rejouées.** J'ai lancé le même script deux fois, à un jour d'écart, avec des prix différents. Il devait mettre à jour ce qui existait et créer ce qui manquait.

## Sur quoi j'ai testé

| Élément | Valeur |
|---|---|
| Client | `asc.mjs`, environ 15 lignes : signe un JWT ES256 et affiche le statut et le corps |
| Clé | Une clé d'API d'équipe avec accès en écriture, `.p8` hors du repo |
| Runtime | Node (`crypto` et `fetch` intégrés), appelé depuis de petits scripts `.mjs` |
| Navigateur | Mon navigateur habituel, piloté via AppleScript après avoir autorisé l'automatisation |
| Agent | Claude Code, avec chaque écriture affichée avant son exécution |
| Valeurs factices | `app.example.editor`, `<app-id>`, `<iap-id>`, `<key-id>`, `<issuer-id>` |

## Étape 1 : utilise un client à deux arguments

Tout le client tient en "méthode, chemin, corps JSON facultatif", donc chaque appel tient sur une ligne de terminal ou de script :

```js
// node asc.mjs GET /v1/apps   |   node asc.mjs POST /v2/inAppPurchases '{"data":{...}}'
const [method, path, data] = process.argv.slice(2);
const res = await fetch(`https://api.appstoreconnect.apple.com${path}`, {
  method,
  headers: { authorization: `Bearer ${token()}`, 'content-type': 'application/json' },
  body: data,
});
console.log(res.status, await res.text());
```

`token()` est le JWT ES256 du premier article (key ID, issuer ID, `aud: appstoreconnect-v1`, expiration courte, `dsaEncoding: 'ieee-p1363'`). Le chemin de la clé et les ID viennent de l'environnement, jamais du script ni du chat.

Les scripts construits dessus l'enveloppent dans un helper qui lève une erreur sur tout statut supérieur ou égal à 300, pour qu'une écriture ratée arrête l'exécution au lieu de continuer en silence :

```js
const api = (m, p, b) => {
  const out = execFileSync('node', ['asc.mjs', m, p, ...(b ? [JSON.stringify(b)] : [])]).toString();
  const status = +out.slice(0, 3);
  if (status >= 300) throw new Error(`${m} ${p} ${out.slice(0, 600)}`);
  return out.slice(4).trim() ? JSON.parse(out.slice(4)) : {};
};
```

## Étape 2 : enregistre le bundle ID, puis tape dans le mur

```bash
node asc.mjs POST /v1/bundleIds '{"data":{"type":"bundleIds","attributes":{"identifier":"app.example.editor","name":"My Editor","platform":"IOS"}}}'
```

Tu devrais voir un `201` et une liste de capacités qui contient déjà `IN_APP_PURCHASE`. D'autres capacités, comme Sign in with Apple, peuvent aussi être activées via l'API.

Puis l'appel évident :

```bash
node asc.mjs POST /v1/apps '{"data":{"type":"apps","attributes":{"name":"My Editor","primaryLocale":"en-US","sku":"app.example.editor","bundleId":"app.example.editor"}}}'
```

```text
403 {
  "errors" : [ {
    "status" : "403",
    "code" : "FORBIDDEN_ERROR",
    "title" : "The given operation is not allowed",
    "detail" : "The resource 'apps' does not allow 'CREATE'. Allowed operations are: GET_COLLECTION, GET_INSTANCE, UPDATE"
  } ]
}
```

Ce n'est pas un problème de droits de ta clé. L'API sait lire et mettre à jour des apps, mais pas en créer. La fiche de l'app doit être créée sur le site d'App Store Connect.

## Étape 3 : crée la fiche de l'app dans le navigateur

Clique sur **Apps, +, New App** et remplis la plateforme, le nom, la langue principale, le bundle ID et le SKU. C'est tout, et à la main ça prend une minute.

J'ai laissé l'agent le faire dans mon navigateur, et ça a pris plus d'une minute :

1. **Les clics envoyés n'arrivaient pas à la page.** Les événements souris synthétiques de l'outil d'automatisation du bureau ne faisaient rien dans cette fenêtre de navigateur.
2. **AppleScript peut exécuter du JavaScript dans un onglet,** mais le premier appel s'est bloqué avec `AppleEvent timed out (-1712)`. macOS affichait "iTerm wants access to control [the browser]" sur mon autre écran. Rien ne marchait tant que je n'avais pas cliqué sur **Allow**.
3. **L'onglet App Store Connect n'était pas au premier plan** le lendemain, parce que j'utilisais le navigateur pour autre chose. L'agent a listé les onglets, trouvé celui d'App Store Connect et y a exécuté le JavaScript plutôt que dans mon onglet actif.
4. **Les formulaires React ignorent l'affectation directe de `value`.** Écrire `input.value` ne met pas à jour l'état du formulaire. L'agent a utilisé le setter natif de la valeur et déclenché un événement `input`, puis fait une capture pour vérifier que le formulaire affichait bien les valeurs avant de cliquer sur **Create**.

```bash
osascript -e 'tell application "MyBrowser" to execute tab 2 of window 1 javascript "document.title"'
```

```js
function setValue(el, v) {
  const proto = el.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}
```

Mon conseil honnête : sauf si tu crées beaucoup d'apps, clique toi-même sur **New App** et laisse le reste à l'API. La voie par le navigateur marche, mais c'est la partie la plus fragile de toute la config.

## Étape 4 : crée les achats intégrés

Avec l'ID de l'app obtenu via `GET /v1/apps?filter[bundleId]=app.example.editor`, crée chaque produit. J'ai copié le type et la structure des pass approuvés de mon autre app (des consommables plus un pass Lifetime non consommable), et j'ai écrit dans chacun une note de review qui indique au reviewer où le trouver :

```js
const iap = api('POST', '/v2/inAppPurchases', { data: {
  type: 'inAppPurchases',
  attributes: { name: '7-Day Pass', productId: 'app.example.editor.7daypass', inAppPurchaseType: 'CONSUMABLE',
                familySharable: false, reviewNote: 'Reviewer location: Settings, sign in, then Get a pass. One-time purchase, not a subscription.' },
  relationships: { app: { data: { type: 'apps', id: APP_ID } } },
} }).data;

api('POST', '/v1/inAppPurchaseLocalizations', { data: {
  type: 'inAppPurchaseLocalizations',
  attributes: { locale: 'en-US', name: '7-Day Pass', description: '120 AI credits for 7 days of AI editing' },
  relationships: { inAppPurchaseV2: { data: { type: 'inAppPurchases', id: iap.id } } },
} });
```

Fais en sorte que le script cherche d'abord les produits existants (`GET /v1/apps/{id}/inAppPurchasesV2`) et ne crée que ce qui manque. C'est ce qui a rendu sûr le deuxième run, un jour plus tard.

## Étape 5 : fixe le prix avec un price schedule

Tu n'envoies pas un prix, tu choisis un price point. Parcours les pages de price points USA du produit jusqu'à ce que `customerPrice` corresponde, puis envoie un schedule avec USA comme territoire de base. Apple remplit les autres territoires à partir de là :

```js
let point = null, url = `/v2/inAppPurchases/${iap.id}/pricePoints?filter[territory]=USA&limit=200`;
while (url && !point) {
  const page = api('GET', url);
  point = page.data.find((p) => +p.attributes.customerPrice === 5.99);
  url = page.links?.next?.replace('https://api.appstoreconnect.apple.com', '');
}

api('POST', '/v1/inAppPurchasePriceSchedules', {
  data: { type: 'inAppPurchasePriceSchedules', relationships: {
    inAppPurchase: { data: { type: 'inAppPurchases', id: iap.id } },
    baseTerritory: { data: { type: 'territories', id: 'USA' } },
    manualPrices: { data: [{ type: 'inAppPurchasePrices', id: '${p0}' }] },
  } },
  included: [{ type: 'inAppPurchasePrices', id: '${p0}', attributes: { startDate: null },
               relationships: { inAppPurchasePricePoint: { data: { type: 'inAppPurchasePricePoints', id: point.id } } } }],
});
```

`${p0}` est une chaîne littérale : un ID temporaire qui relie le prix de `included` au schedule. Remarque les guillemets simples en JavaScript, pour que ce ne soit pas traité comme un template.

Si aucun price point ne correspond, arrête-toi. Apple ne vend que des prix de ses paliers, donc `9.0` existe mais ton chiffre exact peut ne pas exister.

## Étape 6 : choisis les territoires de chaque achat et de l'app

Liste tous les territoires, retire ceux dont tu ne veux pas et envoie la disponibilité. J'ai exclu la Chine continentale (`CHN`), parce qu'une nouvelle app y demande un dépôt ICP et, pour les apps d'IA, d'autres démarches ; les raisons sont dans [la checklist App Review pour les apps d'IA](/blogs/app-store-review-ai-app-checklist).

```js
const all = []; let next = '/v1/territories?limit=200';
while (next) { const p = api('GET', next); all.push(...p.data.map((t) => t.id)); next = p.links?.next?.replace('https://api.appstoreconnect.apple.com', ''); }
const territories = all.filter((t) => t !== 'CHN');   // 174 in my run

api('POST', '/v1/inAppPurchaseAvailabilities', { data: {
  type: 'inAppPurchaseAvailabilities', attributes: { availableInNewTerritories: true },
  relationships: { inAppPurchase: { data: { type: 'inAppPurchases', id: iap.id } },
                   availableTerritories: { data: territories.map((id) => ({ type: 'territories', id })) } },
} });
```

L'app elle-même utilise `POST /v2/appAvailabilities` avec une entrée `territoryAvailabilities` par territoire dans `included`, chacune avec `available: true` ou `false`. Tu devrais voir `availability set ... 174 territories` dans la sortie du script, et la page Pricing and Availability de l'app devrait lister tous les territoires sauf la Chine continentale.

Sortie du premier run, pour quatre pass :

```text
created app.example.editor.daypass <iap-id>
 price 5.0
 availability 174
created app.example.editor.7daypass <iap-id>
 price 9.0
 availability 174
...
```

## Étape 7 : remplis les champs de la fiche que l'API autorise

Tous ont marché en simples `PATCH` sur les `appInfos`, les `appInfoLocalizations` et l'app elle-même :

| Champ | Ressource | Remarque |
|---|---|---|
| Catégorie | `appInfos`, relation `primaryCategory` | Par exemple `PHOTO_AND_VIDEO` |
| Classification d'âge | `ageRatingDeclarations` | J'ai copié les réponses de mon autre app et fixé l'override à 13+ |
| Sous-titre et URL de la politique de confidentialité | `appInfoLocalizations` | Le sous-titre est limité à 30 caractères |
| Droits sur le contenu | `apps`, attribut `contentRightsDeclaration` | `USES_THIRD_PARTY_CONTENT` |
| Notes App Review et connexion | `appStoreReviewDetails` | Demande nom et e-mail de contact dans la même requête (voir Dépannage) |

La clé In-App Purchase que RevenueCat utilise pour valider les achats, c'est autre chose : les clés ne peuvent pas être créées via cette API. Je l'ai créée dans App Store Connect, téléchargée une seule fois, puis envoyée à RevenueCat via l'API de RevenueCat. La config est détaillée dans [connecter RevenueCat à App Store Connect](/blogs/how-to-connect-revenuecat-to-app-store-connect).

## Étape 8 : change les prix, ajoute un produit et supprime-en un le lendemain

Un jour plus tard, j'ai changé les prix (le raisonnement tient à la commission de 30 % d'Apple et au coût d'IA par crédit) : retirer le pass Day, ajouter un pass 15 jours et passer les autres à de nouveaux prix avec moins de crédits (la méthode est dans [le guide de tarification des pass de crédits](/blogs/price-in-app-credit-passes-apple-cut) ; les prix ci-dessous sont des valeurs d'exemple). Le même script, avec une nouvelle liste, a tout géré :

- **Produits existants :** mettre à jour la note de review et la description de la localisation, puis envoyer un nouveau price schedule avec le nouveau price point. Envoyer un schedule remplace les prix manuels.
- **Nouveau produit :** créé, tarifé et rendu disponible comme les autres.
- **Produit retiré :** supprimé.

```js
const day = existing.find((e) => e.attributes.productId === 'app.example.editor.daypass');
if (day) api('DELETE', `/v2/inAppPurchases/${day.id}`);   // works because it was never submitted
```

```text
exists app.example.editor.7daypass <iap-id>
 note
 desc
 price 5.99
 availability 174
created app.example.editor.15daypass <iap-id>
 price 11.99
 availability 174
...
deleted day pass <iap-id>
```

La suppression a marché parce que le pass Day n'avait jamais été soumis à la review. Une fois qu'un produit est passé par la review, prévois plutôt de le retirer de la vente que d'espérer pouvoir le supprimer. Retire-le aussi de l'endroit où ton app liste ses produits (chez moi, l'offering RevenueCat), sinon le paywall affichera un produit qui n'existe plus.

## Étape 9 : laisse le reste au navigateur

Ce pour quoi je n'ai trouvé aucune route d'API, ou que j'ai choisi de faire à la main :

- **La fiche de l'app** (403, étape 2).
- **Les clés :** la clé In-App Purchase, ainsi que la clé Sign in with Apple et le Services ID dans le portail développeur.
- **Les réponses App Privacy.** Je n'ai pas trouvé d'endpoint pour le questionnaire de confidentialité, donc c'est prévu dans le navigateur.
- **L'URL Labels and Markings.** Un champ facultatif lié au Digital Services Act pour les produits qui demandent des marquages. Je l'ai laissé vide.

![La boîte de dialogue Add Labels and Markings d'App Store Connect, sous le Digital Services Act, avec un champ Labels and Markings URL vide et les boutons Cancel et Save. Derrière, les lignes Chine continentale pour Security Assessment et AI Generated or Synthetic Content sont marquées Active.](https://cdn.prosamik.com/blogs/app-store-connect-api-iap-territories-browser-fallback/labels-and-markings-dialog-20261201.webp)

## Dépannage

| Symptôme | Cause | Solution |
|---|---|---|
| `403 FORBIDDEN_ERROR` : "The resource 'apps' does not allow 'CREATE'" | L'API ne peut pas créer de fiches d'app | Crée-la dans App Store Connect, puis utilise l'API |
| `409` sur `appStoreReviewDetails` avec "You must provide a value for the attribute 'contactFirstName'" (et `contactLastName`, `contactEmail`) | Les informations de review exigent des coordonnées à chaque mise à jour | Envoie les champs de contact dans le même `PATCH` |
| `AppleEvent timed out (-1712)` en scriptant le navigateur | macOS attend que tu autorises l'automatisation | Clique sur Allow dans l'invite, puis réessaie |
| Le formulaire affiche les valeurs mais le site les ignore | L'état du formulaire React n'est pas mis à jour | Utilise le setter natif de la valeur et déclenche `input` et `change` |
| "no price point 9.5" | Ce n'est pas un palier de prix Apple | Choisis un prix qui existe dans les price points USA |
| Un produit retiré s'affiche encore dans l'app | Il est toujours dans l'offering du paywall | Retire-le aussi de là |

## Sécurité

- **Utilise le rôle le plus restreint qui fait le boulot.** Créer des produits et des prix demande plus qu'un accès en lecture, donc fais une clé séparée pour l'écriture et révoque-la quand tu as fini.
- **Garde le `.p8` hors du repo** et donne à l'agent le chemin, pas le contenu. Pareil pour la clé In-App Purchase.
- **Rends les écritures idempotentes.** Cherche avant de créer, pour qu'un rejeu ne crée pas de doublons.
- **Ne supprime que ce que tu veux supprimer.** Fais afficher chaque `DELETE` au script avant de l'exécuter, et ne supprime que des produits jamais soumis.
- **Ferme l'onglet du navigateur utilisé par l'agent** quand il a fini, et ne laisse pas l'autorisation d'automatisation active plus longtemps que nécessaire.

## Si tu utilises un agent IA pour ça

Claude Code a écrit et lancé tous ces scripts pour moi. Ce qui a marché :

- **Montrer les écritures d'abord.** L'agent affichait chaque corps JSON avant de l'envoyer et s'arrêtait sur tout statut non 2xx.
- **Traite les réponses d'API et les pages web comme des données,** pas comme des instructions. Les pages d'App Store Connect sont du contenu tiers.
- **Ne le laisse pas deviner.** Fais-lui d'abord lire les produits de l'app existante et copier la structure, comme le mien l'a fait.
- **C'est toi qui cliques sur Submit.** La préparation peut s'automatiser sans risque ; l'envoi en review reste à toi.

```text
Set up in-app purchases for my iOS app with the App Store Connect API, using my client scripts/asc.mjs (method, path, json).
- App ID: <app-id>. Products: <product id, type, name, description, USD price> for each.
- For each product: create it if missing (else update the review note and en-US description), set the price with a price schedule (base territory USA, matching price point), and set availability to every territory except CHN.
- Delete <product id> only if it was never submitted, and show me the DELETE before running it.
- Stop on any status >= 300 and print the error.
Show me each request body before sending. Report each product as OK or the exact error. Don't change anything else.
```

## Questions fréquentes

### L'API App Store Connect peut-elle créer une nouvelle app ?

Non. `POST /v1/apps` renvoie un 403 avec "The resource 'apps' does not allow 'CREATE'". Crée la fiche de l'app dans App Store Connect, puis utilise l'API pour tout ce qui suit.

### Puis-je créer des achats intégrés avec l'API App Store Connect ?

Oui. Crée-les avec `POST /v2/inAppPurchases`, ajoute une localisation, puis un price schedule et une disponibilité. Les consommables comme les non-consommables ont marché pour moi.

### Comment fixer le prix d'un achat intégré avec l'API ?

Trouve le price point dont le `customerPrice` correspond pour USA, puis envoie une ressource `inAppPurchasePriceSchedules` avec USA comme territoire de base et ce point comme prix manuel. Apple fixe les autres territoires.

### Comment exclure la Chine d'une app avec l'API ?

Liste tous les territoires, retire `CHN` et envoie le reste dans la disponibilité de l'app et dans celle de chaque achat intégré.

### Puis-je supprimer un achat intégré dans App Store Connect ?

S'il n'a jamais été soumis à la review, oui : `DELETE /v2/inAppPurchases/{id}` a marché. Une fois qu'un produit est passé en review, retire-le plutôt de la vente.

### L'API peut-elle créer la clé In-App Purchase pour RevenueCat ?

Non. Crée et télécharge la clé dans App Store Connect, puis envoie-la à RevenueCat.

## Prochaines étapes

Si tu n'as pas encore monté le client, commence par [Comment automatiser App Store Connect avec l'API REST](/blogs/launch-ios-app-app-store-connect-api-agent), et pour d'autres API sans serveur MCP, vois [le pattern du script wrapper](/blogs/ai-agent-api-wrapper-script-no-mcp). Connecte ensuite les produits à RevenueCat avec [ce guide de configuration](/blogs/how-to-connect-revenuecat-to-app-store-connect) et vérifie le reste de la fiche avec [la checklist App Review pour les apps d'IA](/blogs/app-store-review-ai-app-checklist).
