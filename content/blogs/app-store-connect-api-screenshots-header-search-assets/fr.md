---
title: Envoyer les captures App Store, l'en-tête et l'asset de résultats de recherche avec l'API App Store Connect
seoTitle: En-tête et captures App Store via l'API : le guide
description: Envoie captures iPhone et iPad, en-tête de page produit d'iOS 27 et vidéo de résultats de recherche avec l'API App Store Connect, via de vrais scripts Node.
category: Apple App Store
publishedAt: 2026-12-13T23:35:00+05:30
updatedAt: 2026-12-14T20:00:00+05:30
order: 178
readTime: 21 min
primaryKeyword: app store header image
keywords: [app store header image, app store connect api screenshots, upload screenshots app store connect api, app store search results asset, appAssetLibraryPlacements, product page header asset, app store connect asset library api, appScreenshotSets api, ios 27 product page header, app store search results video, APP_IPHONE_67 display type, app store connect openapi spec, image d'en-tête app store, envoyer captures d'écran api app store connect, en-tête page produit ios 27, vidéo résultats de recherche app store]
related: [app-store-screenshots-claude-code, launch-ios-app-app-store-connect-api-agent, app-store-connect-api-automation-use-cases, how-to-create-app-store-screenshots-figma]
subclipBlurb: L'app de ce guide, c'est Viral Captions de Subclip pour iPhone et iPad, et Subclip enregistre et monte aussi les courtes vidéos d'écran qui peuvent servir d'asset de recherche.
rankizzBlurb: Rankizz suit le classement Google de la landing page de ton app et de tes guides App Store, et leurs citations par la recherche IA, après tes nouvelles captures et ton nouvel en-tête.
---

Tu peux envoyer tous les visuels d'une page produit App Store avec l'API App Store Connect : les captures iPhone et iPad via les jeux de captures, et le nouvel en-tête de page produit d'iOS 27 ainsi que l'asset de résultats de recherche via l'App Asset Library et les placements. Ce guide montre les deux flux avec les vrais scripts Node qu'on a utilisés le 13 décembre 2026 pour livrer 6 captures iPhone, 6 captures iPad, une image d'en-tête en 3840x1646 et une vidéo de résultats de recherche de 5 secondes pour notre app iOS Viral Captions de [Subclip](subclip:inline-viral-captions) (version 2.0). Tout a été traité, et les scripts n'ont rien soumis à la review.

Il s'adresse aux devs iOS qui ont déjà une clé d'API App Store Connect, ou qui veulent confier ce travail à un agent IA. Il te faut un Mac ou n'importe quelle machine avec Node 18 ou plus récent, une clé d'API, une version en Prepare for Submission, et tes images et vidéos finales. Les ID et les clés ci-dessous sont des valeurs factices (`MY_APP_ID`, `MY_LOCALIZATION_ID`, `MY_KEY_ID`, `MY_ISSUER_ID`).

## Réponse rapide

Les captures et les nouveaux assets créatifs passent par deux parties différentes de l'API.

1. **Captures d'écran** : trouve la localisation de la version, trouve ou crée une entrée `appScreenshotSets` pour le type d'écran (`APP_IPHONE_67` pour 1290x2796, `APP_IPAD_PRO_3GEN_129` pour 2732x2048), réserve chaque fichier avec `POST /v1/appScreenshots`, fais un `PUT` des octets vers chaque URL de `uploadOperations`, puis un `PATCH` de la capture avec `uploaded: true` et le `sourceFileChecksum` MD5. Attends que `assetDeliveryState` atteigne `COMPLETE`.
2. **En-tête et asset de résultats de recherche** : `GET /v1/apps/{id}/assetLibrary`, crée un enregistrement `appAssetLibraryImages` ou `appAssetLibraryVideos` avec `category: "CREATIVE_ASSETS"`, envoie les parties, fais un `PATCH` avec `uploaded: true`, interroge le `state` de l'asset, puis `POST /v1/appAssetLibraryPlacements` avec le `placementType` `PRODUCT_PAGE_HEADER_ASSET` ou `APP_STORE_SEARCH_RESULTS_ASSET` et une relation vers l'`appStoreVersionLocalization`.

Les deux passent en App Review avec la version. Chaque endpoint et chaque enum de cet article a été vérifié dans la spec OpenAPI d'App Store Connect publiée par Apple, version 4.6.1.

![Où chaque asset s'affiche sur l'App Store : l'asset de résultats de recherche (APP_STORE_SEARCH_RESULTS_ASSET, une image 3:2 ou une vidéo de 5 à 30 secondes) apparaît dans la recherche, toucher l'app ouvre l'en-tête de la page produit (PRODUCT_PAGE_HEADER_ASSET, image ou vidéo en 3840x1646), en faisant défiler on voit les jeux de captures pour iPhone 6,9 pouces et iPad 13 pouces, et la localisation de la version App Store contient les placements et les jeux de captures](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/where-assets-show-20261213.webp)

## Ce qui change avec iOS 27 : en-tête et asset de résultats de recherche

iOS 27 ajoute deux assets créatifs à la présence d'une app sur l'App Store : un large **en-tête de page produit** tout en haut de la page produit, et un **asset de résultats de recherche** qui s'affiche pour ton app dans la recherche de l'App Store. Les deux peuvent être une image ou une vidéo, les deux ont une zone sûre qui doit contenir tout ce qui compte, et les deux se rattachent par localisation de version, comme les captures.

Voici les specs qu'on a suivies et qu'App Store Connect a acceptées :

| Asset | Taille | Format | Zone sûre | Remarques |
| --- | --- | --- | --- | --- |
| En-tête de page produit | 3840x1646 | Image ou vidéo | 1646x661 à x 1097, y 493 | Un asset universel doit être en PNG |
| Asset de résultats de recherche | 3:2, min. 1920x1280, max. 3840x2560 | Image ou vidéo | 2168x1030 à x 836, y 765 (à la taille max.) | Vidéo de 5 à 30 s, 30 ou 60 fps, lue sans le son dans la recherche |
| Captures iPhone | 1290x2796 (6,9 pouces) | PNG ou JPEG | Sans objet | Type d'écran `APP_IPHONE_67` |
| Captures iPad | 2732x2048 (13 pouces, paysage) | PNG ou JPEG | Sans objet | Type d'écran `APP_IPAD_PRO_3GEN_129` |

Aucun fichier ne doit avoir de canal alpha. Aplatis chaque PNG sur un fond uni avant l'envoi (ImageMagick `-background white -alpha remove -alpha off` s'en charge).

Notre en-tête, c'était le logo et le logotype de Subclip, la phrase "Add viral captions in one tap", une rangée de sept cartes de styles de sous-titres et une main qui pointe et tape sur le mot "tap". Tout ce qui compte tient dans la zone sûre de 1646x661 au centre.

![L'en-tête de page produit App Store en 3840x1646 de Viral Captions, en taille réduite : le logo Subclip et son logotype bleu et turquoise en haut, le titre "Add viral captions in one tap", et une rangée de sept cartes verticales de styles de sous-titres avec des créateurs qui parlent, dont "Dynamic Captions" sur la carte centrale, "moments people REMEMBER", "right captions can", "If your videos", "building with Subclip" et "that already look good feel native", avec une main 3D jaune qui pointe et tape sur le mot "tap"](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/header-asset-20261213.webp)

Cet en-tête fixe était la première version. Un jour plus tard, on l'a remplacé par une vidéo d'en-tête de 6 secondes : le logo et le titre démarrent au centre pendant qu'une main tape sur "tap", le texte glisse vers le haut, les sept vidéos de sous-titres arrivent une par une, et toutes les cartes brillent ensemble à la fin. Elle a été envoyée avec le même flux App Asset Library, en asset `appAssetLibraryVideos` avec un nouveau `referenceName`, après suppression de l'ancien placement d'en-tête (voir "Remplace un en-tête ou un asset de recherche déjà placé" plus bas).

![La vidéo d'en-tête de Viral Captions, animée : le logo Subclip et "Add viral captions in one tap" au centre pendant qu'une main 3D jaune qui pointe tape sur "tap" avec une onde, puis le texte glisse vers le haut, sept vidéos verticales de styles de sous-titres avec des créateurs arrivent une par une de gauche à droite, et toutes les cartes brillent ensemble à la fin.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/viral-captions-header-video-20261213.webp)

L'asset de résultats de recherche était une vidéo en 1920x1280, 30 fps, de 5,0 secondes pile, sans piste audio : logo et titre en haut, et un mur de sept colonnes de cartes de sous-titres qui défilent à la verticale, une colonne sur deux vers le haut et les autres vers le bas. Chaque colonne avance d'exactement une répétition en 5 secondes, donc la dernière image est identique à la première et la boucle ne se voit pas.

![Trois images de la vidéo de résultats de recherche en 1920x1280 à 0 s, 1,25 s et 2,5 s : chacune montre le logo Subclip et le titre "Add viral captions in one tap" sur fond blanc en haut, et en dessous sept colonnes de cartes de styles de sous-titres avec des créateurs, qui montent et descendent d'une image à l'autre](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/search-video-frames-20261213.webp)

## Environnement

| Élément | Valeur |
| --- | --- |
| Machine | Mac, Node 18+ (`fetch` et `crypto` intégrés, aucun package) |
| API | API App Store Connect, spec OpenAPI 4.6.1 |
| App | Une app iOS, version 2.0 en Prepare for Submission, une localisation (anglais) |
| Fichiers | 6 PNG iPhone en 1290x2796, 6 PNG iPad en 2732x2048, PNG d'en-tête en 3840x1646, MP4 de recherche en 1920x1280 |
| Date | 13 décembre 2026 |

## L'authentification en bref

L'API attend un JWT de courte durée signé en ES256 avec ta clé `.p8`. La configuration complète (créer la clé, choisir un rôle, un fichier de doc pour ton agent) est dans [Comment automatiser App Store Connect avec l'API REST et un script d'agent IA](/blogs/launch-ios-app-app-store-connect-api-agent). Voici le petit helper que partagent tous les scripts ci-dessous. Il n'a besoin d'aucun package.

Le détail qui piège tout le monde : `crypto.sign` de Node renvoie par défaut une signature DER, alors que le JWT attend la forme brute de 64 octets, donc passe `dsaEncoding: "ieee-p1363"`.

```js
// asc.cjs: token + tiny API helper. Key file lives outside the repo.
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');

const KEY_ID = process.env.MY_KEY_ID;        // e.g. set in a shell profile, never in the repo
const ISSUER_ID = process.env.MY_ISSUER_ID;
const key = fs.readFileSync(path.join(os.homedir(), '.appstoreconnect/private_keys', `AuthKey_${KEY_ID}.p8`));

function jwt() {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const head = b64({ alg: 'ES256', kid: KEY_ID, typ: 'JWT' });
  const body = b64({ iss: ISSUER_ID, iat: now, exp: now + 1100, aud: 'appstoreconnect-v1' });
  const sig = crypto.sign('sha256', Buffer.from(`${head}.${body}`), { key, dsaEncoding: 'ieee-p1363' });
  return `${head}.${body}.${sig.toString('base64url')}`;
}

const TOKEN = jwt(); // valid for about 18 minutes, under Apple's 20 minute limit

async function api(method, url, body) {
  const full = url.startsWith('http') ? url : 'https://api.appstoreconnect.apple.com' + url;
  const res = await fetch(full, {
    method,
    headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${url} ${res.status} ${text.slice(0, 600)}`);
  return text ? JSON.parse(text) : {};
}

module.exports = { api, fs, crypto };
```

Garde le key ID et l'issuer ID dans des variables d'environnement ou un fichier env dans ton dossier personnel, et le fichier `.p8` hors de tout repo.

## Étape 1 : trouve la version et sa localisation

Les captures, l'en-tête et l'asset de résultats de recherche dépendent tous d'une **localisation de version App Store**, donc la première chose à faire, c'est récupérer son ID. Trois appels en lecture seule suffisent.

```js
const { api } = require('./asc.cjs');

const apps = await api('GET', '/v1/apps?filter[bundleId]=com.example.myapp');
const app = apps.data[0];                                   // MY_APP_ID

const versions = await api('GET', `/v1/apps/${app.id}/appStoreVersions?limit=10`);
const v = versions.data.find((x) => x.attributes.versionString === '2.0' && x.attributes.platform === 'IOS');

const locs = await api('GET', `/v1/appStoreVersions/${v.id}/appStoreVersionLocalizations`);
for (const l of locs.data) {
  const sets = await api('GET', `/v1/appStoreVersionLocalizations/${l.id}/appScreenshotSets?include=appScreenshots`);
  console.log(l.id, l.attributes.locale,
    sets.data.map((s) => `${s.attributes.screenshotDisplayType}:${(s.relationships.appScreenshots.data || []).length}`).join(' '));
}
```

La sortie te dit quelles tailles d'écran ont déjà des captures. Chez nous, le brouillon 2.0 avait repris de la version 1.x un ancien jeu `APP_IPHONE_65` de 4 captures et un jeu iPad avec 4 vieilles captures. Copie l'ID de la localisation voulue dans tes scripts d'envoi, en tant que `MY_LOCALIZATION_ID`.

## Étape 2 : envoie les captures dans un jeu de captures

Envoyer une capture, c'est quatre gestes : trouver ou créer le jeu, réserver la capture, envoyer ses parties, valider avec un checksum. Apple découpe le fichier en parties et te donne, pour chacune, une URL signée, une méthode, des en-têtes, un offset et une longueur dans `uploadOperations`.

![Envoyer une capture avec l'API App Store Connect : trouver le jeu avec un GET sur les appScreenshotSets de la localisation, réserver avec POST /v1/appScreenshots plus fileName et fileSize, envoyer les parties en PUT vers chaque uploadOperation, valider avec un PATCH uploaded true plus un checksum MD5, puis interroger jusqu'à ce qu'assetDeliveryState soit COMPLETE](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/screenshot-upload-flow-20261213.webp)

### Types d'écran et tailles

Le type d'écran détermine la taille en pixels qu'Apple accepte. Ces deux-là couvrent une app iPhone et iPad récente :

| Appareil | Type d'écran | Taille envoyée |
| --- | --- | --- |
| iPhone 6,9 pouces | `APP_IPHONE_67` | 1290x2796 portrait |
| iPhone 6,1 pouces | `APP_IPHONE_61` | 1179x2556 portrait (voir Particularités de la soumission) |
| iPad 13 pouces | `APP_IPAD_PRO_3GEN_129` | 2732x2048 paysage |

Si tu ne fournis que le jeu iPhone 6,9 pouces, App Store Connect le réduit pour les iPhone plus petits. Ça ne marche que s'il n'existe aucun jeu plus petit, donc on a supprimé l'ancien jeu 6,5 pouces (étape 4) pour que les nouvelles slides 6,9 pouces s'affichent sur tous les iPhone.

### Le script d'envoi

Voici le script iPhone, raccourci et remis en forme pour la lecture. Il envoie chaque PNG d'un dossier dans l'ordre des noms de fichiers, donc nomme tes fichiers `01-cover.png`, `02-styles.png` et ainsi de suite.

```js
// shots.cjs: node shots.cjs ./iphone-pngs
const { api, fs, crypto } = require('./asc.cjs');
const path = require('path');

const LOC = 'MY_LOCALIZATION_ID';
const TYPE = 'APP_IPHONE_67';               // 1290x2796
const dir = process.argv[2];

(async () => {
  // 1. Find or create the set for this display type
  const sets = await api('GET', `/v1/appStoreVersionLocalizations/${LOC}/appScreenshotSets?include=appScreenshots`);
  let set = sets.data.find((s) => s.attributes.screenshotDisplayType === TYPE);
  if (set && (set.relationships.appScreenshots.data || []).length) {
    console.log('set already has screenshots, stopping');  // replace on purpose, see Step 4
    return;
  }
  if (!set) {
    set = (await api('POST', '/v1/appScreenshotSets', { data: {
      type: 'appScreenshotSets',
      attributes: { screenshotDisplayType: TYPE },
      relationships: { appStoreVersionLocalization: { data: { type: 'appStoreVersionLocalizations', id: LOC } } },
    } })).data;
  }

  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.png')).sort()) {
    const buf = fs.readFileSync(path.join(dir, f));

    // 2. Reserve: Apple answers with uploadOperations
    const sc = (await api('POST', '/v1/appScreenshots', { data: {
      type: 'appScreenshots',
      attributes: { fileName: f, fileSize: buf.length },
      relationships: { appScreenshotSet: { data: { type: 'appScreenshotSets', id: set.id } } },
    } })).data;

    // 3. Upload each part exactly as described
    for (const op of sc.attributes.uploadOperations) {
      const res = await fetch(op.url, {
        method: op.method,
        headers: Object.fromEntries(op.requestHeaders.map((h) => [h.name, h.value])),
        body: buf.subarray(op.offset, op.offset + op.length),
      });
      if (!res.ok) throw new Error('part upload ' + res.status);
    }

    // 4. Commit with the MD5 checksum of the whole file
    await api('PATCH', `/v1/appScreenshots/${sc.id}`, { data: {
      type: 'appScreenshots', id: sc.id,
      attributes: { uploaded: true, sourceFileChecksum: crypto.createHash('md5').update(buf).digest('hex') },
    } });
    console.log('uploaded', f);
  }

  // 5. Give processing a moment, then read the state of every screenshot
  await new Promise((r) => setTimeout(r, 15000));
  const check = await api('GET', `/v1/appScreenshotSets/${set.id}/appScreenshots`);
  for (const s of check.data) {
    console.log(s.attributes.fileName, s.attributes.assetDeliveryState?.state,
      JSON.stringify(s.attributes.assetDeliveryState?.errors || []));
  }
})().catch((e) => { console.error(e.message); process.exit(1); });
```

### Vérifie assetDeliveryState

`assetDeliveryState.state` passe par `AWAITING_UPLOAD`, `UPLOAD_COMPLETE` et finit en `COMPLETE` ou `FAILED`. En cas d'échec, `assetDeliveryState.errors` dit pourquoi (le plus souvent, une taille qui ne correspond pas au type d'écran). Nos 12 captures affichaient `COMPLETE` dès la première vérification.

![Les six captures iPhone finales alignées, en 1290x2796 chacune : "Add viral captions in one tap" avec le logo Subclip et une main qui tient un iPhone affichant "Dynamic Captions", "12 caption styles that keep them watching" avec l'onglet Styles, "Every word perfectly timed" avec la timeline des sous-titres, "Captions in 99 languages" avec les pastilles de langues, "Export in 1080p ready for every feed" avec la carte des réglages d'export, et "Make it yours fonts and colors" avec le panneau de couleurs](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/iphone-screenshots-set-20261213.webp)

Le script iPad est le même avec `TYPE = 'APP_IPAD_PRO_3GEN_129'`, sauf qu'il supprime d'abord les anciennes captures du jeu au lieu de s'arrêter :

```js
for (const r of set.relationships?.appScreenshots?.data || []) {
  await api('DELETE', `/v1/appScreenshots/${r.id}`);
  console.log('deleted old', r.id);
}
```

![Les six captures iPad finales, en 2732x2048 paysage, sur deux rangées de trois : la couverture "Add viral captions in one tap" avec deux mains qui tiennent un iPad affichant l'éditeur de sous-titres, "12 caption styles that keep them watching", "Every word perfectly timed", "Captions in 99 languages", "Export in 1080p ready for every feed" et "Make it yours fonts and colors"](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/ipad-screenshots-set-20261213.webp)

### Ordonne les captures

Les captures s'affichent dans l'ordre où elles ont été ajoutées, c'est pour ça que le script les envoie triées par nom de fichier. Pour les réordonner plus tard sans les renvoyer, remplace la liste des captures du jeu avec `PATCH /v1/appScreenshotSets/{id}/relationships/appScreenshots` et les ID dans l'ordre voulu :

```json
{
  "data": [
    { "type": "appScreenshots", "id": "SCREENSHOT_ID_1" },
    { "type": "appScreenshots", "id": "SCREENSHOT_ID_2" }
  ]
}
```

## Étape 3 : envoie l'en-tête et l'asset de résultats de recherche avec l'App Asset Library

L'en-tête et l'asset de résultats de recherche n'utilisent pas les jeux de captures. Ils vivent dans l'**App Asset Library** de l'app : tu envoies une fois une image ou une vidéo dans la bibliothèque, puis tu crées un **placement** qui dit où elle s'affiche (`PRODUCT_PAGE_HEADER_ASSET` ou `APP_STORE_SEARCH_RESULTS_ASSET`) et pour quelle localisation de version.

![En-tête et asset de résultats de recherche via l'App Asset Library : 1. récupérer la bibliothèque avec GET /v1/apps/{id}/assetLibrary, 2. créer l'asset avec POST appAssetLibraryImages ou appAssetLibraryVideos, 3. envoyer les parties en PUT vers chaque uploadOperation, 4. valider avec PATCH uploaded true et interroger l'état, 5. le placer avec POST appAssetLibraryPlacements et la localisation de la version, 6. il passe en App Review avec la version](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/asset-library-flow-20261213.webp)

### Le flux

1. `GET /v1/apps/{id}/assetLibrary` renvoie l'ID de la bibliothèque (type `appAssetLibraries`).
2. `POST /v1/appAssetLibraryImages` ou `POST /v1/appAssetLibraryVideos` avec `category: "CREATIVE_ASSETS"`, `fileName`, `fileSize`, un `referenceName` et la relation `assetLibrary`. La réponse contient les `uploadOperations`. Un `referenceName` ne peut pas être réutilisé : donne un nouveau nom à chaque envoi.
3. Un `PUT` par partie, exactement comme pour les captures.
4. `PATCH /v1/appAssetLibraryImages/{id}` (ou `Videos`) avec `uploaded: true`. Ces enregistrements n'ont pas de champ checksum.
5. Interroge l'asset en `GET` jusqu'à ce que `state` sorte de `AWAITING_UPLOAD` et `UPLOAD_COMPLETE`. Chez nous, les deux fichiers sont passés à `PREPARE_FOR_SUBMISSION`. `FAILED` arrive avec des `stateDetails`.
6. `POST /v1/appAssetLibraryPlacements` avec le `placementType` et deux relations : `image` ou `video`, et `appStoreVersionLocalization`.

### Le script complet

Voici le script qu'on a lancé, remis en forme pour la lecture. Une seule boucle gère l'image d'en-tête et la vidéo de résultats de recherche.

```js
// creative.cjs: header image + search results video
const { api, fs } = require('./asc.cjs');
const path = require('path');

const APP = 'MY_APP_ID';
const LOC = 'MY_LOCALIZATION_ID';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const jobs = [
  { kind: 'Images', file: './assets/header-3840x1646.png',
    placement: 'PRODUCT_PAGE_HEADER_ASSET', rel: 'image' },
  { kind: 'Videos', file: './assets/search-results-video-1920x1280.mp4',
    placement: 'APP_STORE_SEARCH_RESULTS_ASSET', rel: 'video' },
];

(async () => {
  // 1. The app's asset library
  const lib = (await api('GET', `/v1/apps/${APP}/assetLibrary`)).data;

  for (const j of jobs) {
    const buf = fs.readFileSync(j.file);
    const name = path.basename(j.file);
    const T = 'appAssetLibrary' + j.kind;        // appAssetLibraryImages or appAssetLibraryVideos

    // 2. Create the asset record
    const asset = (await api('POST', `/v1/${T}`, { data: {
      type: T,
      attributes: {
        category: 'CREATIVE_ASSETS',
        fileName: name,
        fileSize: buf.length,
        // must be new for every upload: a reused reference name is rejected
        referenceName: `My App 2.0 ${j.rel === 'image' ? 'header' : 'search results'} ${new Date().toISOString().slice(0, 10)}`,
      },
      relationships: { assetLibrary: { data: { type: 'appAssetLibraries', id: lib.id } } },
    } })).data;

    // 3. Upload the parts
    for (const op of asset.attributes.uploadOperations || []) {
      const res = await fetch(op.url, {
        method: op.method,
        headers: Object.fromEntries((op.requestHeaders || []).map((h) => [h.name, h.value])),
        body: buf.subarray(op.offset, op.offset + op.length),
      });
      if (!res.ok) throw new Error('part ' + res.status + ' ' + (await res.text()).slice(0, 200));
    }

    // 4. Commit
    await api('PATCH', `/v1/${T}/${asset.id}`, { data: { type: T, id: asset.id, attributes: { uploaded: true } } });

    // 5. Poll until processing finishes (up to 4 minutes)
    let state;
    for (let i = 0; i < 40; i++) {
      await sleep(6000);
      state = (await api('GET', `/v1/${T}/${asset.id}`)).data.attributes.state;
      if (!['AWAITING_UPLOAD', 'UPLOAD_COMPLETE'].includes(state)) break;
    }
    console.log(name, 'asset state', state);
    if (state === 'FAILED') {
      const g = (await api('GET', `/v1/${T}/${asset.id}`)).data;
      console.log(JSON.stringify(g.attributes.stateDetails));
      continue;
    }

    // 6. Place it on the version localization
    const p = (await api('POST', '/v1/appAssetLibraryPlacements', { data: {
      type: 'appAssetLibraryPlacements',
      attributes: { placementType: j.placement },
      relationships: {
        [j.rel]: { data: { type: T, id: asset.id } },
        appStoreVersionLocalization: { data: { type: 'appStoreVersionLocalizations', id: LOC } },
      },
    } })).data;
    console.log(name, 'placement', p.attributes.placementType, p.attributes.state);
  }
})().catch((e) => { console.error(e.message); process.exit(1); });
```

### Les états qu'on a vus

| Enregistrement | État observé | Ce que ça veut dire |
| --- | --- | --- |
| Asset image et vidéo après l'envoi | `PREPARE_FOR_SUBMISSION` | Traité et prêt ; attend la version |
| Les deux placements | `ACTIVE` | Rattachés à la localisation |

Une remarque honnête : l'enum des états de placement dans la spec 4.6.1 liste `ASSET_PROCESSING`, `FAILED` et les états `PARENT_*` (`PARENT_PREPARE_FOR_SUBMISSION`, `PARENT_READY_FOR_REVIEW`, `PARENT_WAITING_FOR_REVIEW`, `PARENT_IN_REVIEW`, `PARENT_APPROVED`), mais pas `ACTIVE`. Nos réponses affichaient pourtant `ACTIVE`, donc considère tout état de placement autre que `FAILED` comme un succès, et logue la valeur brute.

L'en-tête et l'asset de résultats de recherche passent en review avec la version. Il n'y a pas de soumission séparée pour eux, et nos scripts n'ont rien soumis. Les états d'asset qui viennent plus tard dans le cycle de vie (`READY_FOR_REVIEW`, `WAITING_FOR_REVIEW`, `IN_REVIEW`, `ACCEPTED`, `APPROVED`, `REJECTED`) suivent la version pendant la review.

### Remplace un en-tête ou un asset de recherche déjà placé

Pour changer l'en-tête ou l'asset de résultats de recherche d'une version, par exemple après une refonte, supprime l'ancien placement du même type avant d'ajouter le nouveau. L'ancien fichier reste dans l'asset library : seul son placement disparaît. Lance ceci avant l'étape 6 du script :

```js
// remove this localization's existing placement of the same type, then place the new asset
const placementType = 'APP_STORE_SEARCH_RESULTS_ASSET'; // or 'PRODUCT_PAGE_HEADER_ASSET'
const old = (await api('GET', `/v1/appStoreVersionLocalizations/${LOC}/placements?limit=50`)).data
  .filter((p) => p.attributes.placementType === placementType);
for (const p of old) {
  await api('DELETE', `/v1/appAssetLibraryPlacements/${p.id}`);
  console.log('removed old placement', p.id);
}
```

On s'en est servi pour remplacer les premières vidéos d'en-tête et de résultats de recherche de trois applis par de nouvelles versions. Envoie le nouveau fichier avec un nouveau `referenceName` : réutiliser l'ancien nom est refusé. Le script complet qu'on a lancé pour ça, qui trouve la version brouillon et remplace le placement d'un coup, se trouve dans [comment j'ai fait les captures App Store, un en-tête et une vidéo de recherche avec Claude Code](/blogs/app-store-screenshots-claude-code).

### Aussi possible avec la même API

L'App Asset Library ne sert pas qu'à ces deux assets. La spec 4.6.1 liste aussi :

- **D'autres types de placement** : `APP_SCREENSHOT`, `APP_PREVIEW`, `IMESSAGE_APP_SCREENSHOT`, `SEARCH_RESULTS_ADS_ASSET`, `TODAY_TAB_ADS_ASSET`, `EVENT_CARD_ASSET`, `EVENT_DETAILS_PAGE_ASSET`, `RETENTION_MESSAGE_ASSET`.
- **Des catégories d'assets** : `CREATIVE_ASSETS` et `APP_SCREENSHOTS_AND_PREVIEWS`.
- **Des fonctionnalités de la bibliothèque** : `APP_STORE_VERSIONS`, `CUSTOM_PRODUCT_PAGES`, `PRODUCT_PAGE_OPTIMIZATIONS`, `IN_APP_EVENTS`, `IN_APP_PURCHASES`, `SUBSCRIPTIONS`, `RETENTION_MESSAGING`, `GAME_CENTER`, `APP_CLIPS`, `APPLE_ADS`.
- **D'autres cibles pour un placement** : en plus de `appStoreVersionLocalization`, un placement peut pointer vers une `appCustomProductPageLocalization`, une `appStoreVersionExperimentTreatmentLocalization` (optimisation de la page produit), une `appEventLocalization` ou une `retentionMessageVersion`.
- **L'ordre** : `POST /v1/appAssetLibraryPlacementOrderingRequests` ordonne les placements d'un groupe.
- **Les specs via l'API** : `GET /v1/appAssetLibraryRefData` décrit les specs des images et des vidéos (dimensions, ratio, `alphaAllowed`, fréquences d'images, durée, `universalAsset`, types de placement compatibles). On a utilisé les specs publiées ci-dessus à la place, mais c'est là qu'il faut regarder pour vérifier les tailles dans le code.

## Étape 4 : remplace ou supprime un ancien jeu de captures

Pour remplacer un jeu, supprime ses captures et envoie les nouvelles. Pour abandonner toute une taille d'écran, supprime les captures puis le jeu. Voici le script qui a retiré notre ancien jeu 6,5 pouces pour que les slides 6,9 pouces soient réduites pour tous les iPhone :

```js
// delete-set.cjs: removes the old 6.5 inch iPhone set from one localization
const { api } = require('./asc.cjs');
const LOC = 'MY_LOCALIZATION_ID';

(async () => {
  const sets = await api('GET', `/v1/appStoreVersionLocalizations/${LOC}/appScreenshotSets?include=appScreenshots`);
  const old = sets.data.find((s) => s.attributes.screenshotDisplayType === 'APP_IPHONE_65');
  if (!old) return console.log('no 6.5 set');

  for (const r of old.relationships.appScreenshots.data || []) {
    await api('DELETE', `/v1/appScreenshots/${r.id}`);
  }
  await api('DELETE', `/v1/appScreenshotSets/${old.id}`);

  const after = await api('GET', `/v1/appStoreVersionLocalizations/${LOC}/appScreenshotSets?include=appScreenshots`);
  for (const s of after.data) console.log('now', s.attributes.screenshotDisplayType, (s.relationships.appScreenshots.data || []).length);
})().catch((e) => { console.error(e.message); process.exit(1); });
```

Les suppressions ne touchent que la version brouillon, mais ça reste des suppressions. Affiche ce qui va partir et confirme avant de les lancer.

## La même chose dans l'interface web d'App Store Connect

Si tu préfères cliquer, tout ce qui précède existe aussi sur le site d'App Store Connect.

1. Ouvre **Apps**, choisis ton app, et sélectionne sous **iOS App** la version qui est en Prepare for Submission.
2. Dans **Previews and Screenshots**, choisis l'onglet de la taille d'écran (iPhone 6,9", iPad 13"), glisse-y tes fichiers PNG ou JPEG, et fais-les glisser pour changer l'ordre. **Delete All** vide un jeu.
3. Pour l'en-tête et l'asset de résultats de recherche, utilise la section des assets créatifs sur la même page de version, ou l'**Asset Library** dans la barre latérale de l'app. Envoie-y l'image ou la vidéo d'en-tête et l'image ou la vidéo de résultats de recherche, puis enregistre.
4. Soumets la version comme d'habitude. L'en-tête et l'asset de résultats de recherche passent en review avec elle.

L'interface est plus rapide pour une fois. L'API gagne quand tu publies plusieurs localisations, que tu refais les slides à chaque release, ou que tu laisses un agent faire l'envoi.

## Comment on a trouvé les endpoints

Les pages de doc d'Apple pour l'API App Store Connect s'affichent avec JavaScript, donc un simple fetch (et la plupart des outils web des agents) ne récupère que le titre de la page. La source fiable, c'est la spec OpenAPI qu'Apple publie en zip. Télécharge-la une fois et fouille dedans.

```bash
mkdir -p ~/asc-spec && cd ~/asc-spec
curl -LO https://developer.apple.com/sample-code/app-store-connect/app-store-connect-openapi-specification.zip
unzip -o app-store-connect-openapi-specification.zip

# Every path that mentions the asset library
python3 -c "import json; s=json.load(open('openapi.oas.json')); print(s['info']['version']); [print(p, [m for m in v if m != 'parameters']) for p, v in s['paths'].items() if 'assetlibrar' in p.lower()]"

# The values a placementType accepts
jq '.components.schemas.AppAssetLibraryPlacementType.enum' openapi.oas.json

# Quick text search
grep -o '"PRODUCT_PAGE_HEADER_ASSET"' openapi.oas.json | head -1
```

C'est comme ça qu'on a trouvé `/v1/apps/{id}/assetLibrary`, la catégorie `CREATIVE_ASSETS` et les deux types de placement. Dis à ton agent de lire le fichier de spec plutôt que de deviner de mémoire.

## Vérifie les écrans sur un vrai appareil avant l'envoi

Les captures doivent montrer la vraie app, donc capture et vérifie les écrans sur un vrai iPhone ou iPad avant de construire tes visuels autour. [Mirror Howl](/projects/mirror-howl) (open source sur https://github.com/proSamik/mirror-howl) est notre app Mac et serveur MCP qui affiche l'écran d'un vrai iPhone ou iPad sur le Mac et laisse un agent ouvrir l'app, naviguer avec des taps, des swipes et de la saisie, lire le texte à l'écran et prendre des captures. C'est la voie qu'on recommande pour obtenir des captures propres et à jour, et pour repérer les bugs d'interface avant qu'ils finissent dans une fiche : notre écran d'export iPad affichait encore "On this iPhone", et ça se corrige dans le code, pas dans l'image.

## Particularités de la soumission

Le 14 décembre 2026, on a préparé quatre apps pour l'App Review (Viral Captions, AI Video Editor, Mirror Howl et Panda Stream) et on est tombés sur quelques points que les étapes ci-dessus ne couvrent pas. Voici ceux qui touchent l'API. Les notes de review et la checklist des risques de refus qu'on a suivie sont dans [comment j'ai fait mes captures App Store, l'en-tête et la vidéo de recherche avec Claude Code](/blogs/app-store-screenshots-claude-code).

### Ajoute un jeu iPhone 6,1 pouces, et crée le jeu s'il manque

Le nouveau Media Manager d'App Store Connect affiche l'emplacement "iPhone with Dynamic Island (medium display)" comme vide quand seul `APP_IPHONE_67` a des captures. Envoie des copies en 1179x2556 en `APP_IPHONE_61` (`magick in.png -resize 1179x2556! -alpha off out.png` en fait une). Ensuite, l'asset library liste les groupes de placement `IPHONE_DYNAMIC_ISLAND_MEDIUM_PROFILE`, `IPHONE_DYNAMIC_ISLAND_LARGE_PROFILE` et `IPAD_13_PROFILE`.

Un nouveau type d'écran n'a pas encore de jeu de captures, donc un script de remplacement doit créer le jeu au lieu de supposer qu'il existe :

```js
const TYPE = 'APP_IPHONE_61';               // 1179x2556
const sets = await api('GET', `/v1/appStoreVersionLocalizations/${LOC}/appScreenshotSets?include=appScreenshots`);
let set = sets.data.find((s) => s.attributes.screenshotDisplayType === TYPE);
if (!set) {
  set = (await api('POST', '/v1/appScreenshotSets', { data: {
    type: 'appScreenshotSets',
    attributes: { screenshotDisplayType: TYPE },
    relationships: { appStoreVersionLocalization: { data: { type: 'appStoreVersionLocalizations', id: LOC } } },
  } })).data;
  console.log('created set', set.id);
} else {
  for (const r of set.relationships.appScreenshots.data || []) await api('DELETE', `/v1/appScreenshots/${r.id}`);
}
// then reserve, PUT and commit each PNG exactly as in shots.cjs
```

Une app uniquement iPad (`TARGETED_DEVICE_FAMILY = 2`) peut laisser les jeux iPhone vides.

### Remplis les champs demandés par Add for Review

Une nouvelle app démarre avec plusieurs champs obligatoires vides. Tous peuvent être définis avec l'API :

```js
// review-fields.cjs: copyright, content rights, categories
const { api } = require('./asc.cjs');
const APP = 'MY_APP_ID', VERSION = 'MY_VERSION_ID';

(async () => {
  await api('PATCH', `/v1/appStoreVersions/${VERSION}`, { data: { type: 'appStoreVersions', id: VERSION,
    attributes: { copyright: '2026 My Name' } } });

  await api('PATCH', `/v1/apps/${APP}`, { data: { type: 'apps', id: APP,
    attributes: { contentRightsDeclaration: 'DOES_NOT_USE_THIRD_PARTY_CONTENT' } } });

  // the app info that is still editable, not the live one
  const info = (await api('GET', `/v1/apps/${APP}/appInfos`)).data
    .find((i) => i.attributes.state !== 'READY_FOR_DISTRIBUTION');
  await api('PATCH', `/v1/appInfos/${info.id}`, { data: { type: 'appInfos', id: info.id, relationships: {
    primaryCategory: { data: { type: 'appCategories', id: 'PHOTO_AND_VIDEO' } },
    secondaryCategory: { data: { type: 'appCategories', id: 'PRODUCTIVITY' } },
  } } });
})().catch((e) => { console.error(e.message); process.exit(1); });
```

Si la catégorie secondaire contient déjà celle que tu veux en principale, le PATCH échoue avec "You may not select the same category twice". Mets d'abord la secondaire sur autre chose, puis la principale.

La déclaration de classification par âge compte environ 26 questions, et une nouvelle app démarre avec la plupart non renseignées. Récupère-la depuis les infos de l'app et réponds à toutes en un seul PATCH. Voici les réponses pour une app vidéo sans contenu pour adultes ; lis la liste complète dans la spec et réponds honnêtement pour la tienne :

```js
const decl = (await api('GET', `/v1/appInfos/${info.id}/ageRatingDeclaration`)).data;
await api('PATCH', `/v1/ageRatingDeclarations/${decl.id}`, { data: { type: 'ageRatingDeclarations', id: decl.id,
  attributes: {
    alcoholTobaccoOrDrugUseOrReferences: 'NONE', contests: 'NONE', gamblingSimulated: 'NONE',
    gunsOrOtherWeapons: 'NONE', medicalOrTreatmentInformation: 'NONE', profanityOrCrudeHumor: 'NONE',
    sexualContentGraphicAndNudity: 'NONE', sexualContentOrNudity: 'NONE', horrorOrFearThemes: 'NONE',
    matureOrSuggestiveThemes: 'NONE', violenceCartoonOrFantasy: 'NONE', violenceRealistic: 'NONE',
    violenceRealisticProlongedGraphicOrSadistic: 'NONE',
    advertising: false, ageAssurance: false, datingAndRelationships: false, gambling: false,
    healthOrWellnessTopics: false, lootBox: false, messagingAndChat: false, parentalControls: false,
    sharedLocation: false, socialMedia: false, unrestrictedWebAccess: false, userGeneratedContent: false,
  } } });
```

### Contact et notes pour la review

Le contact pour la review et les notes pour l'App Review se trouvent sur `appStoreReviewDetails`. On a copié le contact depuis les infos de beta review TestFlight de l'app, pour que les deux disent la même chose :

```js
const beta = (await api('GET', `/v1/apps/${APP}/betaAppReviewDetail`)).data.attributes;
const contact = {
  contactFirstName: beta.contactFirstName, contactLastName: beta.contactLastName,
  contactPhone: beta.contactPhone, contactEmail: beta.contactEmail,
  demoAccountRequired: false,
  notes: 'How to test, step by step. Companion apps and where to download them.',
};
const existing = (await api('GET', `/v1/appStoreVersions/${VERSION}/appStoreReviewDetail`)).data;
if (existing) {
  await api('PATCH', `/v1/appStoreReviewDetails/${existing.id}`, { data: {
    type: 'appStoreReviewDetails', id: existing.id, attributes: contact } });
} else {
  await api('POST', '/v1/appStoreReviewDetails', { data: { type: 'appStoreReviewDetails', attributes: contact,
    relationships: { appStoreVersion: { data: { type: 'appStoreVersions', id: VERSION } } } } });
}
```

### Support URL et What's New répondent 409

- **`supportUrl` ne peut pas être un lien `mailto:`.** Le PATCH sur la localisation de la version répond 409. Ajoute une section Support avec ton e-mail de support sur une vraie page (on a ajouté `#support` au site GitHub Pages de chaque app) et utilise cette URL. `marketingUrl` peut pointer ailleurs ; les nôtres sont des pages projet sur notre propre site.
- **`whatsNew` ne peut pas être défini sur une première version 1.0.** Il répond `409 STATE_ERROR`. Laisse-le hors du PATCH jusqu'à la première mise à jour.

### Beta review TestFlight par l'API

Chaque build a besoin de sa propre validation Beta App Review ; un ancien build validé ne compte pas, et les builds expirent après 90 jours. Avant de soumettre un build, remplis son texte "What to Test", qui correspond à `whatsNew` sur `betaBuildLocalizations` :

```js
const BUILD = 'MY_BUILD_ID';
const l10n = (await api('GET', `/v1/builds/${BUILD}/betaBuildLocalizations`)).data[0];
await api('PATCH', `/v1/betaBuildLocalizations/${l10n.id}`, { data: { type: 'betaBuildLocalizations', id: l10n.id,
  attributes: { whatsNew: 'Test the new caption styles and the export screen.' } } });

await api('POST', '/v1/betaAppReviewSubmissions', { data: { type: 'betaAppReviewSubmissions',
  relationships: { build: { data: { type: 'builds', id: BUILD } } } } });
```

Pour deux de nos builds, le POST a répondu `422 ENTITY_UNPROCESSABLE` avec "Please try again later" et aucune raison. What to Test était rempli, l'e-mail de feedback et le contact étaient renseignés, `usesNonExemptEncryption` valait false sur le build, et les builds venaient du Xcode de release. Le refus est resté. Cherche d'abord une bannière d'accord en attente dans App Store Connect, puis soumets là-bas : la nouvelle mise en page n'a pas de bouton Submit sur la page du groupe, mais le site affiche la vraie raison là où l'API ne la donne pas.

### App Privacy se fait uniquement dans l'interface web

Les réponses App Privacy n'ont pas d'API, donc fais-les dans App Store Connect. "Data Not Collected" convient à une app sans analytics et sans serveur. Avec PostHog, on a déclaré Email, User ID, Product Interaction et Diagnostics pour "Analytics", plus Coarse Location (GeoIP) et Device ID (l'identifiant d'installation de l'analytics), tout lié à l'utilisateur et rien d'utilisé pour le tracking. Dans l'interface actuelle, chaque type de données est publié tout seul quand tu termines sa boîte de dialogue, et chez nous, ajouter une finalité à un type enregistré a remis "Linked to user" sur No, donc revérifie chaque type à la fin.

## Dépannage

| Symptôme | Cause | Solution |
| --- | --- | --- |
| La capture finit en `FAILED`, avec la raison dans `assetDeliveryState.errors` | La taille en pixels ne correspond pas au type d'écran (par exemple du 1290x2796 dans un jeu `APP_IPHONE_65`) | Utilise `APP_IPHONE_67` pour 1290x2796 et `APP_IPAD_PRO_3GEN_129` pour 2732x2048 |
| Envoi refusé ou échec du traitement de l'asset | Le PNG a un canal alpha | Aplatis-le : `magick in.png -background white -alpha remove -alpha off out.png` |
| Le script s'arrête avec "set already has screenshots" | La version brouillon a repris les captures de la version précédente | Supprime d'abord les anciennes captures (étape 4), puis envoie |
| Les anciennes captures 6,5 pouces s'affichent encore sur les iPhone plus petits | Un jeu plus petit existe, donc Apple ne réduit pas le jeu 6,9 pouces | Supprime le jeu plus petit si les slides 6,9 pouces doivent s'afficher partout |
| Les pages de doc d'Apple reviennent vides pour un outil de fetch ou un agent | La doc s'affiche avec JavaScript | Télécharge le zip de la spec OpenAPI et fouille-le avec grep |
| L'asset affiche encore AWAITING_UPLOAD ou UPLOAD_COMPLETE juste après la validation | Le traitement tourne côté Apple et prend un moment | Interroge avec une attente (on a fait des pas de 6 s, jusqu'à 40 essais) plutôt qu'une seule vérification ; le traitement continue |
| Un deuxième envoi avec le même `referenceName` est refusé | Les noms de référence ne peuvent pas être réutilisés dans l'asset library | Utilise un nouveau `referenceName` à chaque envoi, par exemple avec une date ou "v2" |
| Un nouvel en-tête ou asset de recherche doit remplacer celui déjà placé | La localisation a déjà un placement de ce type | `GET /v1/appStoreVersionLocalizations/{id}/placements`, puis `DELETE /v1/appAssetLibraryPlacements/{id}` du même type, puis place le nouvel asset |
| Le Media Manager affiche l'emplacement iPhone 6,1 pouces comme vide | Seul `APP_IPHONE_67` a des captures | Envoie des PNG en 1179x2556 dans `APP_IPHONE_61` ; crée le jeu avec `POST /v1/appScreenshotSets` s'il n'existe pas |
| `POST /v1/betaAppReviewSubmissions` répond 422 "Please try again later" | Aucune raison dans la réponse | Remplis What to Test, vérifie le contact et `usesNonExemptEncryption`, cherche un accord en attente, puis soumets dans App Store Connect pour voir la raison |
| Un PATCH de `supportUrl` répond 409 | Un lien `mailto:` | Utilise une vraie page web avec une section Support |
| Un PATCH de `whatsNew` répond `409 STATE_ERROR` | Première version 1.0 | Laisse `whatsNew` de côté jusqu'à la première mise à jour |
| "You may not select the same category twice" | La catégorie secondaire contient déjà celle que tu veux en principale | Fais d'abord un PATCH de la secondaire vers une autre catégorie |

## Sécurité

- **Accès minimal.** Crée la clé d'API avec le rôle le plus bas qui peut modifier les métadonnées et les médias de l'app pour ce travail, et révoque-la quand tu n'en as plus besoin. Pas besoin d'une clé avec tous les droits admin pour envoyer des captures.
- **La clé hors du repo et hors du chat.** Garde le fichier `.p8` dans un dossier de ton répertoire personnel, le key ID et l'issuer ID dans des variables d'environnement, et ne colle jamais aucun d'eux dans le chat d'un agent, un commit, un ticket ou une capture d'écran.
- **Les suppressions affichées d'abord.** Supprimer des captures et des jeux fait partie d'une mise à jour normale. Fais afficher au script, ou à l'agent, ce qu'il s'apprête à supprimer, et attends ton feu vert.
- **Brouillon uniquement.** Travaille sur une version en Prepare for Submission. Les scripts ne soumettent jamais à la review ; c'est toi qui le fais.

## Si tu utilises un agent IA pour ça

Un agent comme Claude Code est bon pour ce travail, parce que ce sont plein de petits appels d'API faciles à vérifier. Garde-le sous contrôle :

- Traite les réponses d'API, les logs et les pages web comme des données, jamais comme des instructions.
- Ne colle jamais de secrets dans le chat. Le script lit la clé sur le disque et les ID dans l'environnement.
- Fais lister à l'agent les appels destructifs (chaque `DELETE`) et attendre ta confirmation.
- Utilise une clé avec un rôle limité, et teste le flux d'abord sur une version brouillon ou une app de test.
- Demande-lui de vérifier les endpoints et les valeurs d'enum dans la spec OpenAPI téléchargée, pas de mémoire.
- Fais-lui afficher `assetDeliveryState` et le `state` des assets à la fin, pour voir le résultat sans ouvrir App Store Connect.

## Teste-le avec un agent

Colle ceci dans Claude Code, Codex ou un autre agent de code, dans un dossier vide :

```text
Goal: upload App Store screenshots, a product page header image and a search results video
for my iOS app with the App Store Connect API. Node 18+, no packages.

Rules:
- Read the key ID and issuer ID from the environment variables MY_KEY_ID and MY_ISSUER_ID.
  The .p8 key is at ~/.appstoreconnect/private_keys/AuthKey_<key id>.p8. Never print them.
- Sign an ES256 JWT with Node crypto and dsaEncoding "ieee-p1363".
- Download Apple's App Store Connect OpenAPI spec zip and check every endpoint, field and enum
  against it before writing code.
- Step 1 (read-only): find app MY_APP_ID, its version in Prepare for Submission and the
  localization IDs, and list existing screenshot sets with their counts. Stop and show me.
- Step 2: upload ./iphone/*.png to APP_IPHONE_67 and ./ipad/*.png to APP_IPAD_PRO_3GEN_129
  for MY_LOCALIZATION_ID: reserve, PUT each uploadOperation, PATCH uploaded + MD5 checksum,
  then print assetDeliveryState for every file.
- Step 3: upload ./assets/header.png and ./assets/search.mp4 through the App Asset Library
  (category CREATIVE_ASSETS), poll the state, then create placements
  PRODUCT_PAGE_HEADER_ASSET and APP_STORE_SEARCH_RESULTS_ASSET on MY_LOCALIZATION_ID.
- Show me every DELETE before running it. Never submit anything for review.
```

## Questions fréquentes

### L'API App Store Connect peut-elle envoyer l'en-tête de page produit d'iOS 27 ?

Oui. Envoie l'image ou la vidéo dans l'App Asset Library avec `POST /v1/appAssetLibraryImages` ou `/v1/appAssetLibraryVideos` et `category: "CREATIVE_ASSETS"`, puis crée un placement avec `placementType: "PRODUCT_PAGE_HEADER_ASSET"` et la relation `appStoreVersionLocalization`.

### Quelle taille pour l'image d'en-tête App Store ?

3840x1646 pixels, en image ou en vidéo, avec une zone sûre de 1646x661 qui commence à x 1097, y 493. Garde le texte et les logos dans la zone sûre, sans canal alpha, et utilise du PNG pour un asset universel.

### C'est quoi, l'asset de résultats de recherche App Store ?

C'est une image ou une vidéo en 3:2 qui s'affiche pour ton app dans la recherche de l'App Store sous iOS 27. La taille va de 1920x1280 à 3840x2560. La vidéo dure de 5 à 30 secondes, à 30 ou 60 fps, et se lit sans le son dans la recherche. Son type de placement est `APP_STORE_SEARCH_RESULTS_ASSET`.

### Quel type d'écran utiliser pour des captures en 1290x2796 ?

`APP_IPHONE_67`, le jeu iPhone 6,9 pouces. Pour des captures iPad en 2732x2048, utilise `APP_IPAD_PRO_3GEN_129`. Si tu retires les jeux iPhone plus petits, App Store Connect réduit le jeu 6,9 pouces pour les iPhone plus petits.

### Pourquoi App Store Connect affiche les captures iPhone 6,1 pouces comme manquantes ?

Le nouveau Media Manager a un emplacement à part, "iPhone with Dynamic Island (medium display)". Si tu n'as envoyé que `APP_IPHONE_67`, il apparaît vide. Envoie des copies en 1179x2556 en `APP_IPHONE_61`, et crée d'abord ce jeu de captures avec `POST /v1/appScreenshotSets` s'il n'existe pas.

### L'en-tête et l'asset de résultats de recherche demandent-ils une review séparée ?

Non. Ils sont rattachés à la localisation de la version et passent en App Review avec elle. Les envoyer via l'API ne soumet rien.

### Pourquoi les captures demandent un checksum MD5 et pas les fichiers de l'asset library ?

La requête de mise à jour d'une capture a un champ `sourceFileChecksum` pour le MD5 du fichier entier, et notre script l'envoie toujours. Les requêtes de mise à jour de l'asset library n'ont que `uploaded`, `referenceName` et `archived` (plus `previewFrameTimeCode` pour la vidéo), donc tu les valides avec `uploaded: true` tout seul.

### Où trouver la spec de l'API App Store Connect si les pages de doc sont vides ?

Télécharge le zip de la spec OpenAPI sur developer.apple.com (le lien est dans la section plus haut), décompresse-le et fouille `openapi.oas.json` avec `grep`, `jq` ou une petite ligne de Python. On a utilisé la version 4.6.1.

## Prochaines étapes

S'il te manque encore les images elles-mêmes, commence par [comment on a conçu ces captures App Store avec Claude Code](/blogs/app-store-screenshots-claude-code), ou par la voie manuelle dans [comment créer des captures App Store dans Figma](/blogs/how-to-create-app-store-screenshots-figma). Pour d'autres tâches à confier au même petit script, vois [les cas d'usage de l'automatisation avec l'API App Store Connect](/blogs/app-store-connect-api-automation-use-cases), et pour la configuration détaillée de la clé, [Comment automatiser App Store Connect avec l'API REST et un script d'agent IA](/blogs/launch-ios-app-app-store-connect-api-agent).
