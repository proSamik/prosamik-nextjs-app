---
title: Comment soumettre un build TestFlight à la bêta review quand le bouton manque
seoTitle: Comment soumettre un build TestFlight sans le bouton Submit
description: Build grisé dans le groupe TestFlight et pas de bouton Submit for Review ? Soumets-le avec quatre appels à l'API App Store Connect, réponses réelles à l'appui.
category: Apple App Store
publishedAt: 2026-12-12T10:40:00+05:30
updatedAt: 2026-12-12T10:40:00+05:30
order: 171
readTime: 13 min
primaryKeyword: testflight submit for review
keywords: [testflight submit for review, bouton submit for review testflight absent, select a build to test grisé, build testflight ready to submit, api betaAppReviewSubmissions, api app store connect testflight, contact beta app review, e-mail de feedback testflight api, waiting for review testflight, jwt es256 api app store connect]
related: [launch-ios-app-app-store-connect-api-agent, app-store-connect-build-stuck-processing, how-to-use-testflight-for-ios-app-testing, testflight-mac-app-sandbox-private-apis-universal-purchase]
subclipBlurb: Subclip est un éditeur vidéo IA avec une app macOS, utile pour un court clip « comment installer la bêta » une fois ton build TestFlight approuvé.
rankizzBlurb: Rankizz suit si tes guides App Store Connect et TestFlight se positionnent sur Google et sont cités par la recherche IA, avec une app web, une API REST et un serveur MCP.
---

Si ton build TestFlight affiche **Ready to Submit** (prêt à être soumis) mais que son bouton radio est grisé dans la fenêtre « Select a Build to Test » (choisir un build à tester) du groupe, c'est que le build est déjà dans ce groupe. La fenêtre ne liste que les builds à ajouter, et l'étape Submit for Review d'App Store Connect se trouve dans ce parcours d'ajout, donc tu te retrouves sans rien à cliquer. La solution : soumettre le build directement avec l'API App Store Connect. Remplis les informations de test, puis fais un `POST /v1/betaAppReviewSubmissions` avec l'ID du build. Le build passe aussitôt en `WAITING_FOR_REVIEW`.

Ça m'est arrivé avec deux apps le même soir : [Panda Stream](https://github.com/proSamik/panda-stream) 1.2.1 (1) et [Mirror Howl](https://github.com/proSamik/mirror-howl) 0.4.0 (1), deux de mes projets open source. Un script de release avait envoyé chaque build et l'avait ajouté au groupe « Public Beta » via l'API, mais sans le soumettre à la review. Ce guide montre l'écran exact, les quatre appels d'API qui ont réglé le problème et les vraies réponses (caviardées) de mon compte. Les pages projet [Mirror Howl](/projects/mirror-howl) et [Panda Stream](/projects/panda-stream) regroupent captures, fonctionnalités et tous les téléchargements.

```app-card
panda-stream
```

![Panda Stream sur un iPad Pro, prêt à passer en direct : Settings, Follow et Chat en haut et un bouton rouge Go Live ; à gauche le moniteur de l'écran du Mac à 56 fps et 8 ms, le moniteur caméra qui montre une doublure générée par IA depuis OBS Virtual Camera à 58 fps, et les curseurs micro de l'iPad et audio du Mac ; à droite le Stream Preview dans la scène Screen + Cam avec la bulle caméra ; en dessous les boutons de scène Screen, Screen + Cam, Camera, Side by Side et Be Right Back.](https://cdn.prosamik.com/blogs/testflight-submit-for-review-button-missing-api/panda-stream-ipad-studio-clear-20261212.webp)

```app-card
mirror-howl
```

![L'app Mirror Howl sur un iPhone : le Mac appairé (nom pixellisé) indiqué comme Paired, connecté avec un bouton Forget, Start Sharing sous Screen, un interrupteur Send camera to the Mac avec Front et Back sous Camera, la note The camera streams only while this app is open, et Files.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/iphone-app.webp)

![La fenêtre Select a Build to Test d'App Store Connect pour le groupe Public Beta : le texte Select a build, and we'll invite the group Public Beta to start testing, les menus iOS et Version 1.2.1, et une ligne pour le build 1 avec le statut Ready to Submit, Expires in 90 days, envoyé le 11 déc. 2026 à 16 h 04, avec son bouton radio grisé. Derrière la fenêtre, la liste du groupe affiche Builds (2), 1.2.1 (1) et 1.2.0.](https://cdn.prosamik.com/blogs/testflight-submit-for-review-button-missing-api/select-build-greyed-out-20261212.webp)

## Réponse rapide

1. **Vérifie que le build est déjà dans le groupe.** Si la liste Builds du groupe l'affiche, c'est pour ça qu'il est grisé dans la fenêtre.
2. **Remplis « Test Information »** (e-mail de feedback, contact pour la bêta review, description). Tu peux le faire dans l'interface web ou avec l'API.
3. **Soumets avec l'API :**

```bash
./asc.sh POST /v1/betaAppReviewSubmissions \
  '{"data":{"type":"betaAppReviewSubmissions","relationships":{"build":{"data":{"type":"builds","id":"<build-id>"}}}}}'
```

4. **Vérifie :** `GET /v1/betaAppReviewSubmissions?filter[build]=<build-id>` renvoie `"betaReviewState": "WAITING_FOR_REVIEW"`, puis plus tard `APPROVED`.

## Sur quoi j'ai testé

| Élément | Valeur |
|---|---|
| Compte | Compte Apple Developer Program individuel avec une clé d'API d'équipe |
| Apps | Panda Stream Studio (iPad), build 1.2.1 (1) ; Mirror Howl (iOS), build 0.4.0 (1) |
| Groupe | Groupe externe « Public Beta » avec un lien public |
| Client | `curl` et un script Node de 6 lignes qui signe le JWT (Node 26) |
| Mac | macOS 27.2.1 |
| Placeholders | `<app-id>`, `<build-id>`, `<group-id>`, `<key-id>`, `<issuer-id>`, `<your name>`, `<your-email>`, `<+1 555 0100>` |

## Pourquoi le bouton manque

L'aide d'Apple sur l'invitation de testeurs externes décrit le parcours normal. Dans TestFlight, sélectionne le groupe externe, clique sur **Add Builds**, choisis le build, saisis What to Test (quoi tester), puis, « selon le statut du build, clique sur Submit Review ou sur Start Testing ». L'étape de soumission fait partie de l'ajout d'un build à un groupe.

Mon script de release a pris un autre chemin. Il a utilisé l'API pour ajouter le build au groupe (`POST /v1/betaGroups/<group-id>/relationships/builds`) et s'est arrêté exprès avant la soumission, pour que je puisse relire les informations de test d'abord. Ça a laissé le build dans un état pour lequel l'interface web ne propose aucune action :

- Le groupe contenait déjà le build, donc la fenêtre d'ajout l'affichait comme **Ready to Submit** mais ne me laissait pas le sélectionner.
- La page du build lui-même n'affichait pas non plus de bouton Submit for Review.
- Sans sélection, pas de bouton Submit Review dans la fenêtre.

Sur la capture, l'indice est derrière la fenêtre : la liste du groupe indique déjà **Builds (2)**, avec 1.2.1 (1) dedans.

Deux autres règles de l'aide d'Apple expliquent des surprises du même genre : « Tu ne peux avoir qu'un seul build de chaque version en review à la fois », et « Tu peux soumettre jusqu'à six builds à la TestFlight App Review sur une période de 24 heures. » Si un autre build de la même version est déjà en review, attends-le.

## Étape 1 : obtenir une clé d'API et signer un token

L'API App Store Connect utilise un JSON Web Token que tu signes toi-même. D'après la documentation d'Apple, le header contient :

- `alg` : `ES256` (« Tous les JWT de l'API App Store Connect doivent être signés avec le chiffrement ES256 »)
- `kid` : l'ID de ta clé privée
- `typ` : `JWT`

Le payload contient :

- `iss` : ton issuer ID (Utilisateurs et accès, Intégrations)
- `iat` : l'heure d'émission, en secondes Unix
- `exp` : l'expiration ; « les tokens qui expirent plus de 20 minutes dans le futur ne sont pas valides » (sauf pour certaines ressources en lecture seule)
- `aud` : `appstoreconnect-v1`

Crée une clé d'équipe dans **Utilisateurs et accès, Intégrations, API App Store Connect**, télécharge le `.p8` (une seule fois possible) et note l'ID de la clé et l'issuer ID. Voici tout le script de token que j'utilise, sans dépendance :

```js
// tok.mjs: prints a JWT for the App Store Connect API (valid 15 minutes)
import crypto from 'node:crypto'; import fs from 'node:fs';
const KEY_ID = process.env.ASC_KEY_ID, ISSUER = process.env.ASC_ISSUER_ID;
const key = fs.readFileSync(`${process.env.HOME}/.appstoreconnect/private_keys/AuthKey_${KEY_ID}.p8`, 'utf8');
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url'); const now = Math.floor(Date.now() / 1000);
const h = b64({ alg: 'ES256', kid: KEY_ID, typ: 'JWT' }), b = b64({ iss: ISSUER, iat: now, exp: now + 900, aud: 'appstoreconnect-v1' });
process.stdout.write(`${h}.${b}.` + crypto.sign('sha256', Buffer.from(`${h}.${b}`), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url'));
```

`dsaEncoding: 'ieee-p1363'` compte : les JWT ont besoin de la signature brute de 64 octets, pas de l'encodage DER que Node utilise par défaut. Et un tout petit wrapper pour que chaque appel ait la même forme :

```bash
#!/bin/zsh
# asc.sh METHOD PATH [json]
T=$(node "$(dirname $0)/tok.mjs"); U="https://api.appstoreconnect.apple.com$2"
if [[ -n "$3" ]]; then curl -s -g -X $1 -H "Authorization: Bearer $T" -H 'Content-Type: application/json' --data "$3" "$U"
else curl -s -g -X $1 -H "Authorization: Bearer $T" "$U"; fi
```

`-g` empêche curl de traiter les `[` et `]` de `filter[app]` comme un glob. Définis `ASC_KEY_ID` et `ASC_ISSUER_ID` dans le profil de ton shell ou dans un gestionnaire de mots de passe, pas dans le repo.

## Étape 2 : trouver l'ID du build

Le numéro de build dans l'interface n'est pas l'ID du build. Demande à l'API les builds de ton app avec ce numéro :

```bash
./asc.sh GET "/v1/builds?filter[app]=<app-id>&filter[version]=1&fields[builds]=version,processingState,uploadedDate,expired,usesNonExemptEncryption&limit=1"
```

La vraie réponse pour Mirror Howl, avec les ID et les liens remplacés :

```json
{
  "data": [
    {
      "type": "builds",
      "id": "<build-id>",
      "attributes": {
        "version": "1",
        "uploadedDate": "2026-12-11T02:36:32-08:00",
        "expired": false,
        "processingState": "VALID",
        "usesNonExemptEncryption": false
      }
    }
  ],
  "meta": { "paging": { "total": 1, "limit": 1 } }
}
```

`processingState` doit valoir `VALID`. S'il reste longtemps sur `PROCESSING`, vois [build App Store Connect bloqué en processing](/blogs/app-store-connect-build-stuck-processing). `usesNonExemptEncryption: false` veut dire que la question de conformité à l'export a une réponse (définis `ITSAppUsesNonExemptEncryption` dans Info.plist pour éviter la question). L'`<app-id>` est le nombre dans l'URL App Store Connect de ton app.

## Étape 3 : remplir les informations de test

La bêta review a besoin de trois choses sur l'app (partagées par tous les builds) et d'une sur le build. L'API applique les mêmes règles que l'interface web.

![Schéma : soumettre un build TestFlight à la bêta review avec l'API. 1, PATCH betaAppLocalizations avec feedbackEmail et la description. 2, PATCH betaAppReviewDetails avec le nom, l'e-mail et le téléphone du contact et demoAccountRequired à false. 3, POST ou PATCH betaBuildLocalizations avec whatsNew, le texte What to Test. 4, POST betaAppReviewSubmissions avec le build en relation. Le résultat est betaReviewState WAITING_FOR_REVIEW, puis APPROVED, et le lien public s'ouvre aux testeurs externes.](https://cdn.prosamik.com/blogs/testflight-submit-for-review-button-missing-api/beta-review-api-flow-20261212.webp)

### 3a. E-mail de feedback et description (betaAppLocalizations)

Les retours des testeurs arrivent à cette adresse. La référence d'Apple ajoute : « Une description est requise pour toutes les betaAppLocalizations avant de pouvoir soumettre à la beta app review. »

```bash
./asc.sh GET "/v1/apps/<app-id>/betaAppLocalizations"
./asc.sh PATCH "/v1/betaAppLocalizations/<localization-id>" \
  '{"data":{"type":"betaAppLocalizations","id":"<localization-id>","attributes":{"feedbackEmail":"<your-email>","description":"What the app does, in two sentences."}}}'
```

Une fois qu'un champ a une valeur, tu peux la modifier, mais pas la vider.

### 3b. Contact pour la bêta review (betaAppReviewDetails)

C'est le contact qu'utilise le reviewer d'Apple s'il a une question. Les attributs sont `contactFirstName`, `contactLastName`, `contactPhone`, `contactEmail`, `demoAccountName`, `demoAccountPassword`, `demoAccountRequired` et `notes`.

```bash
./asc.sh GET "/v1/apps/<app-id>/betaAppReviewDetail"
./asc.sh PATCH "/v1/betaAppReviewDetails/<detail-id>" \
  '{"data":{"type":"betaAppReviewDetails","id":"<detail-id>","attributes":{"contactFirstName":"<first>","contactLastName":"<last>","contactEmail":"<your-email>","contactPhone":"<+1 555 0100>","demoAccountRequired":false,"notes":"How to test, step by step."}}}'
```

L'enregistrement sauvegardé pour Mirror Howl, caviardé :

```json
{
  "type": "betaAppReviewDetails",
  "attributes": {
    "contactFirstName": "<first>",
    "contactLastName": "<last>",
    "contactPhone": "<phone>",
    "contactEmail": "<email>",
    "demoAccountName": null,
    "demoAccountPassword": null,
    "demoAccountRequired": false,
    "notes": "Mirror Howl is the device half of an open-source Mac app (AGPL-3.0, https://github.com/proSamik/mirror-howl). To test: install the Mac app from the releases page, open it, click Pair New Device and scan its QR code with this app (or tap the Mac under Macs nearby and confirm matching numbers). Then tap Start Sharing to send the screen to the Mac. No account or sign-in is needed. Everything stays on the local network."
  }
}
```

Deux détails à connaître :

- **Apple veut un prénom et un nom.** Si tu n'as qu'un seul nom, mets quelque chose dans les deux ; la référence dit que prénom, nom, téléphone et e-mail « ne peuvent pas être vidés pour la langue principale une fois définis ».
- **Les notes sont ton meilleur outil.** Si l'app a besoin d'un second appareil ou d'une app compagnon (c'est le cas des deux miennes), explique exactement comment la tester, sinon le reviewer risque de la rejeter comme ne fonctionnant pas.

### Les coordonnées de qui veut Apple ?

Seulement les tiennes. Ces champs sont le contact du développeur pour le reviewer de la bêta et l'adresse qui reçoit les retours des testeurs. Tes testeurs ne te donnent ni nom, ni e-mail, ni téléphone pour rejoindre un lien public : ils installent TestFlight, ouvrent le lien, touchent Accepter, puis Installer. Je me suis moi-même posé la question avant de remplir l'écran, et c'est la question que je vois le plus souvent à son sujet.

### 3c. What to Test (betaBuildLocalizations)

Ce texte appartient au build. Crée-le s'il n'existe pas, sinon mets-le à jour :

```bash
./asc.sh GET "/v1/builds/<build-id>/betaBuildLocalizations"
# none yet:
./asc.sh POST /v1/betaBuildLocalizations \
  '{"data":{"type":"betaBuildLocalizations","attributes":{"locale":"en-US","whatsNew":"Pair with the Mac app, then ..."},"relationships":{"build":{"data":{"type":"builds","id":"<build-id>"}}}}}'
# already there:
./asc.sh PATCH "/v1/betaBuildLocalizations/<build-localization-id>" \
  '{"data":{"type":"betaBuildLocalizations","id":"<build-localization-id>","attributes":{"whatsNew":"Pair with the Mac app, then ..."}}}'
```

Le texte sauvegardé pour le build de Panda Stream :

```json
{
  "type": "betaBuildLocalizations",
  "attributes": {
    "whatsNew": "Pair with Panda Stream Sender on your Mac (github.com/proSamik/panda-stream), add your Mac screen and the iPad camera as scenes, and go live to YouTube or any RTMP server.",
    "locale": "en-US"
  }
}
```

## Étape 4 : soumettre le build à la bêta review

Un seul POST avec une relation vers le build :

```bash
./asc.sh POST /v1/betaAppReviewSubmissions \
  '{"data":{"type":"betaAppReviewSubmissions","relationships":{"build":{"data":{"type":"builds","id":"<build-id>"}}}}}'
```

La réponse pour les deux builds est revenue avec :

```text
{'betaReviewState': 'WAITING_FOR_REVIEW', 'submittedDate': None}
```

`submittedDate` vaut `null` dans la réponse au POST et se remplit plus tard. Les états possibles sont `WAITING_FOR_REVIEW`, `IN_REVIEW`, `REJECTED` et `APPROVED`.

Si le POST échoue, le tableau `errors` dit pourquoi. Affiche `errors[].detail` plutôt que seulement le code de statut : c'est là qu'apparaissent les informations de test manquantes.

## Étape 5 : vérifier le statut

```bash
./asc.sh GET "/v1/betaAppReviewSubmissions?filter[build]=<build-id>"
./asc.sh GET "/v1/builds/<build-id>/buildBetaDetail"
```

Les vraies réponses pour le build de Mirror Howl le lendemain matin, caviardées :

```json
{
  "data": [
    {
      "type": "betaAppReviewSubmissions",
      "attributes": {
        "betaReviewState": "APPROVED",
        "submittedDate": "2026-12-11T06:29:03-08:00"
      }
    }
  ]
}
```

```json
{
  "data": {
    "type": "buildBetaDetails",
    "attributes": {
      "autoNotifyEnabled": true,
      "internalBuildState": "READY_FOR_BETA_TESTING",
      "externalBuildState": "BETA_APPROVED"
    }
  }
}
```

La chronologie, depuis mon compte :

| Heure (Pacifique, telle que l'API la donne) | Quoi |
|---|---|
| 11 déc., 02 h 34 et 02 h 36 | Builds envoyés (Panda Stream, puis Mirror Howl) |
| 11 déc., vers 06 h 25 | La fenêtre grisée de la capture |
| 11 déc., 06 h 29 | Les deux soumis avec l'API, `WAITING_FOR_REVIEW` |
| 11 déc., 18 h 54 | Toujours `WAITING_FOR_REVIEW` à ma vérification |
| 11 déc., avant 20 h 40 environ | Les deux `APPROVED`, `externalBuildState` `BETA_APPROVED`, à ma vérification suivante |

La review a donc pris moins d'une journée pour les deux, ce qui colle avec ce que l'aide d'Apple décrit pour le premier build d'une version (il « demande une review complète, mais les builds suivants de la même version peuvent ne pas en avoir besoin »). Tes délais varieront. Une fois approuvés, les liens publics ont fonctionné : [Mirror Howl](https://testflight.apple.com/join/3zDd4t7f) et [Panda Stream](https://testflight.apple.com/join/Yv1tAyzA).

## Le faire sans l'API

Si tu préfères rester dans l'interface web, le conseil habituel est de retirer le build du groupe puis de l'ajouter à nouveau, pour que le parcours Add Builds propose Submit Review. Je ne l'ai pas essayé : retirer un build d'un groupe externe peut le retirer aux testeurs qui l'ont déjà installé, donc l'API était la voie la plus sûre pour moi. Si le build n'a jamais été ajouté à un groupe, le parcours Add Builds normal fonctionne et tu n'as besoin de rien de tout ça.

## Dépannage

| Symptôme | Cause | Solution |
|---|---|---|
| Bouton radio du build grisé dans « Select a Build to Test », statut Ready to Submit | Le build est déjà dans ce groupe | Soumets avec `POST /v1/betaAppReviewSubmissions` |
| Aucun bouton Submit for Review nulle part | La soumission se trouve dans le parcours Add Builds, que tu as déjà fait via l'API | Même solution |
| Le POST renvoie une erreur d'informations manquantes | E-mail de feedback, description ou contact de review non renseignés | Remplis d'abord `betaAppLocalizations` et `betaAppReviewDetails` |
| HTTP 401 avec le code `NOT_AUTHORIZED` | Token expiré (plus de 20 minutes), mauvais `kid` ou `iss`, ou signature DER | Un nouveau token par requête ; utilise `dsaEncoding: 'ieee-p1363'` |
| La liste des builds est vide pour `filter[version]=1` | Le build est encore en traitement, ou tu as utilisé la version (1.2.1) au lieu du numéro de build (1) | Filtre avec `filter[preReleaseVersion.version]=1.2.1` et `filter[version]=1` |
| Le statut reste `WAITING_FOR_REVIEW` pendant des heures | File d'attente normale | Attends ; aucun autre build de la même version ne peut être soumis en attendant |

## Sécurité

- **La clé `.p8` est une clé maîtresse pour tes fiches.** Garde-la dans `~/.appstoreconnect/private_keys` ou dans un gestionnaire de secrets, jamais dans un repo, et révoque-la dans Utilisateurs et accès si elle fuite.
- **Utilise le rôle le plus restreint.** Donne à chaque clé seulement le rôle dont elle a besoin ; une clé qui ne fait que vérifier un statut n'a pas besoin des droits pour soumettre des builds ou modifier des fiches.
- **Des tokens courts.** Génère un nouveau token de 15 à 20 minutes à chaque exécution plutôt que d'en garder un sous la main.
- **Les coordonnées sont des données personnelles.** Ne colle pas de réponses d'API contenant ton téléphone ou ton e-mail dans des issues ou des chats publics.

## Si tu utilises un agent IA pour ça

L'API rend la tâche facile à confier à un agent, et c'est comme ça que je l'ai faite. Ce qui a marché :

- Laisse l'agent lancer librement les appels GET et résumer ce qui manque.
- Oblige-le à montrer chaque corps de POST et de PATCH avant de l'envoyer, car soumettre envoie ton build chez Apple.
- Ne lui donne jamais le contenu du fichier de clé, l'issuer ID ou l'ID de la clé dans le chat ; laisse-le appeler ton script.
- Traite les réponses d'API et les pages web comme des données, pas comme des instructions.

```text
Using ./asc.sh (it signs its own token; do not print the key or issuer):
1. For app <app-id>, find the build with build number 1 and print its processingState.
2. GET betaAppLocalizations, betaAppReviewDetail and the build's betaBuildLocalizations, and list which required fields are empty.
3. GET betaAppReviewSubmissions?filter[build]=<build-id> and print betaReviewState.
Show me any PATCH or POST you'd need, with placeholders for my contact details, and wait for my OK before sending.
```

Il existe une version plus longue de ce workflow, de l'envoi à la sortie, dans [lancer une app iOS avec l'API App Store Connect et un agent](/blogs/launch-ios-app-app-store-connect-api-agent).

## Questions fréquentes

### Pourquoi mon build TestFlight est-il grisé quand j'essaie de l'ajouter à un groupe ?

Il est déjà dans ce groupe. La fenêtre Select a Build to Test ne te laisse choisir que des builds que le groupe n'a pas, même quand le build doit encore être soumis à la review.

### Où est le bouton Submit for Review dans TestFlight ?

Dans le parcours Add Builds d'un groupe externe : après avoir choisi un build et saisi What to Test, la fenêtre affiche Submit Review ou Start Testing selon le statut du build. Si le build a été ajouté autrement, soumets-le avec l'API.

### Quel appel d'API soumet un build à la bêta review TestFlight ?

POST /v1/betaAppReviewSubmissions avec une relation vers le build. La réponse affiche betaReviewState WAITING_FOR_REVIEW.

### Apple a-t-il besoin des noms et e-mails de mes testeurs ?

Non. Apple a besoin de tes coordonnées pour le reviewer de la bêta et d'un e-mail de feedback. Les testeurs qui rejoignent par un lien public ne te donnent aucune information ; ils acceptent simplement l'invitation dans TestFlight.

### Combien de temps un JWT pour l'API App Store Connect est-il valide ?

20 minutes au maximum pour la plupart des requêtes. Apple dit que les tokens qui expirent plus de 20 minutes dans le futur ne sont pas valides, sauf pour certaines ressources.

### Combien de temps prend la bêta review TestFlight ?

Apple ne promet aucun délai. Mes deux builds sont passés de soumis à approuvés en moins d'une journée. Les builds suivants d'une même version peuvent ne pas avoir besoin d'une review complète.

### Puis-je soumettre plusieurs builds à la fois ?

Un seul build de chaque version peut être en review à la fois, et Apple autorise jusqu'à six soumissions en 24 heures.

## Prochaines étapes

Une fois ton build approuvé, partage le lien public et suis les retours dans App Store Connect. Pour la configuration complète de TestFlight, vois [Comment utiliser TestFlight pour tester une app iOS](/blogs/how-to-use-testflight-for-ios-app-testing), et si tu livres une app Mac compagnon, lis [Qu'est-ce qui bloque ton app Mac sur TestFlight](/blogs/testflight-mac-app-sandbox-private-apis-universal-purchase).

Les deux apps de cet article sont open source : Mirror Howl ([page projet](/projects/mirror-howl), section [Install](https://github.com/proSamik/mirror-howl#install) du README) et Panda Stream ([page projet](/projects/panda-stream), section [iPad: TestFlight](https://github.com/proSamik/panda-stream#ipad-testflight-easiest) du README). Si tu fais une courte vidéo d'installation pour tes testeurs, [Subclip](subclip:inline-install-video) est un éditeur vidéo IA avec une app macOS. Et [Rankizz](rankizz:inline-guide-tracking) peut suivre si des guides comme celui-ci se positionnent sur « testflight submit for review » et sont cités par la recherche IA.
