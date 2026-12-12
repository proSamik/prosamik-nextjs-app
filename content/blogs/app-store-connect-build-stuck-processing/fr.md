---
title: Comment corriger un build TestFlight bloqué en Processing dans App Store Connect (quoi faire, dans l'ordre)
seoTitle: Comment corriger un build TestFlight bloqué en Processing
description: Un build bloqué en Processing depuis des jours ? Vérifie ton app, attends 24 h, contacte Apple, puis bisecte. Chez moi : un dossier nommé payload.
category: Apple App Store
publishedAt: 2026-12-11T23:30:00+05:30
updatedAt: 2026-12-12T22:30:00+05:30
order: 151
readTime: 16 min
primaryKeyword: build testflight bloqué en processing
keywords: [build bloqué en processing app store connect, testflight bloqué en processing, app testflight bloquée en processing, testflight processing trop long, durée de traitement testflight, combien de temps dure le traitement testflight, build n'apparaît pas dans app store connect, build testflight n'apparaît pas, build app store connect en traitement depuis des jours, buildUploads PROCESSING, build absent de testflight, xcode upload succeeded mais pas de build, altool statut du build, traitement app store connect sans fin, dossier payload ipa, bisect build ios, STATE_ERROR.INVALID_STATE build upload]
related: [launch-ios-app-app-store-connect-api-agent, how-to-use-testflight-for-ios-app-testing, xcodegen-ai-coding-agent-project-yml, offline-web-renderer-ios-app-wkwebview, publish-ios-app-app-store-step-by-step]
subclipBlurb: Les deux apps de cette histoire sont les apps iPhone de Subclip, et le dossier qui bloquait le traitement contenait les presets de sous-titres et les polices du moteur de rendu hors ligne de Subclip.
rankizzBlurb: Rankizz suit si tes guides de dépannage iOS se positionnent sur Google et sont cités par la recherche IA, pour que les gens coincés avec le même build les trouvent.
---

Pendant dix jours, chaque build TestFlight que j'envoyais restait en "Processing" dans App Store Connect et n'en sortait jamais. Deux apps, un compte, des dizaines d'envois. L'envoi disait toujours qu'il avait réussi. Aucune erreur, aucun avertissement, aucun email. Ni Apple Support, ni les Developer Forums, ni Feedback Assistant n'ont pu me dire pourquoi.

La cause : un dossier dans mon app appelé `payload`. Le renommer en `bundle-data` a réparé les deux apps.

**Mise à jour du 12 décembre : Apple a confirmé.** L'équipe App Store d'Apple m'a répondu que le traitement échoue avec une erreur interne quand le bundle de l'app contient un dossier nommé `payload`, quelle que soit la casse, à côté de l'exécutable, parce que leur traitement prend ce dossier pour la structure de l'archive elle-même. Leur solution est celle que j'avais trouvée : renommer le dossier (ils ont suggéré quelque chose comme `web-assets`), mettre à jour tout ce qui, dans l'app, utilise l'ancien nom, et envoyer un nouveau build. Les détails sont dans [Ce que répond Apple](#ce-que-répond-apple).

Cet article fait deux choses. D'abord, l'ordre que je suivrais la prochaine fois qu'un build reste bloqué en Processing, pour que tu ne perdes pas dix jours comme moi. Ensuite, l'histoire du débogage : comment une app minimale et une bisection ont trouvé un problème d'un seul mot que personne d'autre ne voyait. Les ID et les clés sont des placeholders.

![Que faire quand un build TestFlight est bloqué en Processing, dans l'ordre : vérifier ton app, attendre 24 heures, contacter Apple Developer Support, poster sur les Developer Forums, ouvrir un rapport Feedback Assistant, puis bisecter avec une app minimale](https://cdn.prosamik.com/blogs/app-store-connect-build-stuck-processing/todo-order-20261211b.webp)

## Réponse rapide

1. **Pars du principe que ça peut venir de ton app.** Regarde ce qui a changé depuis le dernier build traité : nouvelles ressources, nouveaux packages, nouveaux scripts de signature. Si c'est ton bundle qui pose problème, Apple ne pourra pas te le dire, et c'est à toi de trouver.
2. **Attends 24 heures.** Le traitement prend en général quelques minutes, parfois quelques heures. La page [Upload builds](https://developer.apple.com/help/app-store-connect/manage-builds/upload-builds) d'Apple indique qu'un build doit être traité avant d'apparaître dans App Store Connect, et que tu reçois un email quand c'est fini. Pas d'email au bout d'une journée entière, c'est que quelque chose cloche.
3. **Contacte Apple Developer Support** sur la [page Contact Us](https://developer.apple.com/contact/), dans Distribution, puis TestFlight. Le modèle est plus bas.
4. **Poste sur les Apple Developer Forums**, pour que d'autres personnes avec le même problème le trouvent.
5. **Ouvre un rapport Feedback Assistant** pour App Store Connect.
6. **Bisecte toi-même.** Envoie une app minimale d'un seul écran avec le même bundle ID et la même signature. Si elle est traitée, remets la moitié de ta vraie app, envoie, et recommence jusqu'à ce qu'un build reste bloqué.

Chez moi : une référence de dossier nommée `payload` à la racine du `.app`. Chaque `.ipa` contient déjà un dossier `Payload/` à la racine, qui contient l'app. Apple a depuis confirmé qu'un dossier nommé `payload` (quelle que soit la casse) à côté de l'exécutable de l'app fait échouer le traitement. Renomme-le et mets à jour les références.

## Sur quoi je l'ai fait tourner

| Élément | Valeur |
|---|---|
| Apps | Deux apps iOS sur un même compte : Viral Captions by Subclip, et l'éditeur vidéo IA qui s'appelle maintenant Studio App |
| Xcode | 27.2, builds depuis le terminal avec `xcodebuild` |
| Projet | Généré avec XcodeGen à partir d'un `project.yml` |
| Outils d'envoi | Xcode Organizer, `xcodebuild -exportArchive`, Transporter et `altool` (tous se sont comportés pareil) |
| Vérifications | API App Store Connect avec une clé API (`.p8`) |
| Placeholders | `<app-id>`, `<key-id>`, `<issuer-id>`, `<delivery-uuid>`, `<upload-id>`, `app.example.myapp` |

## Ce qui s'est passé, jour après jour

Vers le 30 novembre et le 1er décembre 2026, j'ai reconstruit les deux apps sur un moteur de rendu web hors ligne partagé (le montage est dans [créer un moteur de rendu web hors ligne pour une app iOS avec WKWebView](/blogs/offline-web-renderer-ios-app-wkwebview)). Ça a ajouté deux références de dossier, copiées dans le `.app` comme ressources :

- `web` : le moteur de rendu compilé, environ 47 Mo et environ 2 000 fichiers JS.
- `payload` : environ 1,6 Mo, 35 fichiers. Un projet vierge, des presets de sous-titres, GSAP, un runtime HyperFrames, une feuille de style de polices et les fichiers de polices.

Le code Swift le trouvait comme ça :

```swift
let root = Bundle.main.url(forResource: "payload", withExtension: nil)
```

À partir du 1er décembre, chaque envoi des deux apps est resté en Processing. Pour toujours.

| Date | Ce que j'ai fait | Résultat |
|---|---|---|
| Dès le 1er déc. | Envoyé de nouveaux builds des deux apps, avec de nouvelles versions et de nouveaux numéros de build | "UPLOAD SUCCEEDED", validation `altool` réussie, build bloqué en Processing |
| 2, 4 et 6 déc. | Trois échanges d'emails avec Apple Developer Support sur un dossier Distribution / TestFlight | Aucune solution |
| 6 déc. | Post sur le forum : "Builds stuck in Processing since Dec 1, 2026 on all apps (Xcode, Transporter and altool)" | 25 vues, 0 réponse |
| 7 déc. | Feedback Assistant : "All App Store Connect builds stuck in Processing for 6 days" | Fermé : "Unable to diagnose with current information" |
| 10 déc. | Nouveau bundle ID et toute nouvelle fiche d'app dans App Store Connect | Toujours bloqué |
| 11 déc. | Bisection avec une app minimale | Trouvé en une soirée |

Quelques détails qui donnaient l'impression que c'était le problème d'Apple, pas le mien :

- L'API App Store Connect montrait l'envoi dans `buildUploads` avec l'état `PROCESSING`, et le build n'apparaissait jamais dans `/v1/builds`.
- Supprimer un envoi bloqué renvoyait `409 STATE_ERROR.INVALID_STATE`.
- La même app, Viral Captions, avait vu ses builds traités normalement en juillet 2026.
- Tous les outils d'envoi se comportaient pareil, donc ce n'était pas Xcode.

Tout ça est vrai, et rien de tout ça ne voulait dire "ce n'est pas ton app". Les builds de juillet n'avaient pas les nouveaux dossiers. C'était l'indice que j'aurais dû suivre dès le premier jour.

## Étape 0 : pars du principe que ça peut venir de ton app

C'est l'étape que j'ai sautée. J'ai vu "bloqué sur toutes les apps, avec tous les outils" et j'en ai conclu qu'App Store Connect était cassé. Il ne l'était pas. Les deux apps avaient reçu le même changement le même jour, donc forcément, les deux ont cassé.

Avant d'écrire à qui que ce soit, réponds à ces questions :

- Quand as-tu envoyé le dernier build traité ? Qu'est-ce qui a changé dans le projet depuis ?
- As-tu ajouté des ressources, des références de dossier, un bundle, un framework, un package Swift ou une extension d'app ?
- As-tu modifié la signature, un script de build phase ou les options d'export ?
- Est-ce que toutes tes apps échouent, ou seulement celles qui partagent le changement ? Une app saine sur le même compte écarte les problèmes au niveau du compte.

Si les builds bloqués partagent un changement, garde-le en tête pendant les étapes suivantes. Tu finiras peut-être quand même à l'étape 5, mais tu sauras où chercher.

## Étape 1 : attendre 24 heures

Le traitement prend normalement quelques minutes. Le jour où j'ai réglé le problème, les petits builds ont pris entre 3 et 15 minutes. Apple a aussi ses jours lents, alors laisse passer une journée entière avant de signaler quoi que ce soit. La page [Upload builds](https://developer.apple.com/help/app-store-connect/manage-builds/upload-builds) d'Apple ne promet aucun délai : elle dit que le build doit être traité avant d'apparaître dans App Store Connect, et que tu reçois un email quand le traitement est terminé. Si une journée passe sans email et sans build, arrête d'attendre.

En attendant, vérifie que l'envoi est bien arrivé. Les versions récentes d'`altool` affichent un delivery UUID après l'envoi, et peuvent t'en donner le statut :

```bash
xcrun altool --upload-app -f App.ipa -t ios --apple-id <app-id> \
  --api-key <key-id> --api-issuer <issuer-id>

xcrun altool --build-status --delivery-id <delivery-uuid> \
  --api-key <key-id> --api-issuer <issuer-id>
```

Ici, `--apple-id` est l'Apple ID numérique de l'app dans App Store Connect, pas ton identifiant de connexion. La clé API va dans `~/.appstoreconnect/private_keys/AuthKey_<key-id>.p8`, là où `altool` la trouve.

## Étape 2 : contacter Apple Developer Support

Va sur la [page Contact Us](https://developer.apple.com/contact/) d'Apple (tu te connectes avec ton Apple ID de développeur), choisis **Distribution**, puis **TestFlight**, et sélectionne l'email. Donne-leur tout dès le départ, pour que la première réponse serve à quelque chose. Voici à peu près ce que j'ai envoyé, avec des placeholders. Je le laisse en anglais, puisque Apple Developer Support répond en anglais :

```text
Subject: Builds stuck in Processing since <date> (<app name>, Apple ID <app-id>)

Hello,

Since <date>, every build I upload for <app name> (Apple ID <app-id>, bundle ID
<bundle-id>) stays in Processing in App Store Connect. The oldest has been there
<n> days.

- Upload succeeds every time ("UPLOAD SUCCEEDED"), with Xcode, Transporter and altool.
- No error, no warning and no email from App Store Connect.
- The App Store Connect API shows the buildUploads in state PROCESSING. The build
  never appears under /v1/builds.
- Deleting a stuck upload returns 409 STATE_ERROR.INVALID_STATE.
- Last build that processed normally: <version> (<build>) on <date>.
- What changed since then: <your list>.

Stuck uploads (version, build number, upload time, delivery UUID):
- <version> (<build>), <time>, <delivery-uuid>
- <version> (<build>), <time>, <delivery-uuid>

Could you check why processing doesn't finish, and whether anything in the
binary is blocking it?

Thanks,
<name>
<team ID>
```

![Dossier Apple Developer Support pour un build TestFlight bloqué en Processing, avec trois emails du support les 2, 4 et 6 décembre 2026 et aucune solution](https://cdn.prosamik.com/blogs/app-store-connect-build-stuck-processing/support-case-20261211.webp)

Trois échanges d'emails, aucune solution. Je ne leur en veux pas trop : vu de l'extérieur, mon envoi avait l'air normal.

## Étape 3 : poster sur les Developer Forums

Poste dans [App Store Distribution & Marketing, App Store Connect](https://developer.apple.com/forums/topics/app-store-distribution-and-marketing/app-store-distribution-and-marketing-app-store-connect) sur les [Apple Developer Forums](https://developer.apple.com/forums/). Explique ce qui se passe, ce que tu as essayé et ce que montre l'API. Le forum est public, donc ne mets pas les ID d'app que tu ne veux pas voir indexés.

![Post sur les Apple Developer Forums à propos de builds App Store Connect bloqués en Processing depuis le 1er décembre 2026, avec 25 vues et aucune réponse](https://cdn.prosamik.com/blogs/app-store-connect-build-stuck-processing/forum-post-20261211.webp)

25 vues, 0 réponse. Ça vaut quand même le coup : si ce post avait existé à l'époque, la personne suivante l'aurait trouvé.

## Étape 4 : ouvrir un rapport Feedback Assistant

Ouvre [Feedback Assistant](https://feedbackassistant.apple.com/) (Apple l'explique sur sa [page de signalement de bugs](https://developer.apple.com/bug-reporting/)), choisis **App Store Connect** et **Incorrect/Unexpected Behavior**. Ajoute le nom de l'app, l'Apple ID, les numéros des builds bloqués et les delivery UUID.

![Rapport Feedback Assistant sur des builds App Store Connect bloqués en Processing, fermé par Apple avec "Unable to diagnose with current information"](https://cdn.prosamik.com/blogs/app-store-connect-build-stuck-processing/feedback-report-20261211.webp)

"Recent Similar Reports: None", c'était la réponse honnête. Personne d'autre n'avait mon bug, parce que mon bug était dans mon app.

## Le détour : un nouveau bundle ID

Le dixième jour, j'ai créé un tout nouveau bundle ID et une toute nouvelle fiche d'app dans App Store Connect, et j'y ai envoyé la même app. Bloqué.

Ce test ne te dit qu'une chose : le problème n'est pas lié à l'ancienne fiche d'app. Si le problème est dans ton binaire, un nouveau bundle ID emmène le même binaire ailleurs. Saute cette étape, sauf si tu as une raison de soupçonner la fiche elle-même.

## Étape 5 : déboguer toi-même

C'est ce qui a trouvé la cause, le 11 décembre. Voici l'ordre que je referais.

### Vérifier que l'envoi est vraiment arrivé

D'abord, écarte l'envoi. L'API App Store Connect liste les fichiers de chaque envoi :

```text
GET /v1/apps/{app-id}/buildUploads                 # state: PROCESSING or COMPLETE
GET /v1/buildUploads/{upload-id}/buildUploadFiles  # assetDeliveryState per file
GET /v1/builds?filter[app]={app-id}                # the build only appears after processing
```

Chaque fichier de mes envois bloqués (le `.ipa`, un zip `DTAppAnalyzerExtractorOutput` et un XML de description des assets) affichait `assetDeliveryState` `COMPLETE`, le même ensemble de fichiers que pour une app saine. Les fichiers arrivaient donc bien chez Apple. Le blocage venait après, pendant le traitement.

Un petit script Python fait le suivi pour toi. Il a besoin de `pip install pyjwt cryptography` :

```python
import time, jwt, requests

KEY_ID, ISSUER, APP_ID = "<key-id>", "<issuer-id>", "<app-id>"
KEY = open("<path-to>/AuthKey_<key-id>.p8").read()

def token():
    now = int(time.time())
    return jwt.encode({"iss": ISSUER, "iat": now, "exp": now + 1200, "aud": "appstoreconnect-v1"},
                      KEY, algorithm="ES256", headers={"kid": KEY_ID})

def get(path):
    r = requests.get("https://api.appstoreconnect.apple.com" + path,
                     headers={"Authorization": f"Bearer {token()}"})
    r.raise_for_status()
    return r.json()

while True:
    for u in get(f"/v1/apps/{APP_ID}/buildUploads?limit=5")["data"]:
        a = u["attributes"]
        print(a.get("cfBundleShortVersionString"), a.get("cfBundleVersion"), a.get("state"))
    time.sleep(60)
```

Un build qui termine passe à `COMPLETE` et apparaît dans `/v1/builds` avec `processingState` `VALID`. Plus de détails sur l'API, les clés et les tokens dans [automatiser App Store Connect avec l'API](/blogs/launch-ios-app-app-store-connect-api-agent).

### Utiliser une app saine comme témoin

D'autres apps du même compte, sans packages Swift ni ces dossiers, ont été traitées en 4 minutes environ le même jour. Ça écarte d'un coup le compte, les contrats, les certificats et une panne chez Apple. Si tu n'as qu'une seule app, l'app minimale plus bas fait le même travail.

### Ce que j'ai corrigé et qui n'était pas la cause

**La signature des bundles de packages Swift.** J'ai découvert que les bundles de ressources de quatre packages Swift (RevenueCat, PostHog, ZIPFoundation et PLCrashReporter) étaient signés avec le certificat **Apple Development** dans le build App Store. Un script post-build les signait à l'archivage avec l'identité de développement, et l'étape d'export ne les re-signait jamais. J'ai passé Release en signature Apple Distribution dès le départ :

```yaml
    settings:
      configs:
        Release:
          CODE_SIGN_STYLE: Manual
          CODE_SIGN_IDENTITY: Apple Distribution
          PROVISIONING_PROFILE_SPECIFIER: <profile-name>
```

Ça valait la peine de le corriger. Les builds restaient bloqués. Supprimer complètement le script faisait échouer l'envoi tout de suite avec `ITMS-90035`, "Code object is not signed at all", donc ces bundles doivent bien être signés ; il leur faut juste la bonne identité.

**Retirer les choses une par une.** J'ai retiré PostHog : toujours bloqué. Retiré le dossier `web` : toujours bloqué. Retiré quatre polices commerciales de `payload` : toujours bloqué. Deviner pièce par pièce, c'est lent quand chaque test coûte un envoi et une attente. Il était temps d'avoir une vraie méthode.

### Bisecter avec une app minimale

La méthode : crée une toute petite app SwiftUI d'un seul écran avec **le même bundle ID et la même signature**. Envoie-la. Si elle est traitée, le compte et la fiche d'app vont bien. Ensuite, remets la moitié de ta vraie app, envoie, et regarde quelle moitié bloque. Continue à couper en deux.

Avec XcodeGen, l'app minimale tient en quelques lignes. Ajoute ou retire des dossiers dans `sources` et regénère :

```yaml
name: MinimalProbe
options:
  bundleIdPrefix: app.example
  deploymentTarget:
    iOS: "18.0"
targets:
  MinimalProbe:
    type: application
    platform: iOS
    sources:
      - path: Sources                 # one ContentView with a Text
      - path: Resources/payload       # the folder under test
        type: folder
        buildPhase: resources
    info:
      path: Info.plist
      properties:
        CFBundleDisplayName: Probe
        UILaunchScreen: {}
        ITSAppUsesNonExemptEncryption: false
    settings:
      base:
        PRODUCT_BUNDLE_IDENTIFIER: app.example.myapp   # the real app's bundle ID
        DEVELOPMENT_TEAM: <team-id>
        CURRENT_PROJECT_VERSION: "1000"                 # a new, higher build number each upload
        MARKETING_VERSION: "1.0"
```

Si tu n'as jamais utilisé XcodeGen, [utiliser XcodeGen avec un agent IA de code](/blogs/xcodegen-ai-coding-agent-project-yml) couvre `project.yml`, les références de dossier et la signature depuis le terminal.

Voici tous les builds de test de cette soirée :

| Build de test | Résultat |
|---|---|
| App minimale, un écran | Traité (environ 15 min ce soir-là ; les durées allaient de 3 à 15 min ce jour-là) |
| Minimale, sans Sign in with Apple | Traité |
| Minimale + tous les packages Swift + le script de signature | Traité (environ 7 min) |
| Minimale + clés Info.plist, privacy manifest, asset catalog | Traité (environ 11 min) |
| Minimale + toutes les vraies ressources (web, payload, plist, assets) | **Bloqué** |
| Minimale + dossier `web` seul | Traité |
| Minimale + dossier `payload` seul | **Bloqué** |
| Minimale + polices de payload seules | **Bloqué** |
| Minimale + payload sans les polices | **Bloqué** |
| Minimale + tout le contenu de payload, dossier renommé `bundle-data` | Traité en 4 min environ |
| Minimale + un dossier nommé `payload` avec un seul fichier texte | **Bloqué** |

J'ai aussi envoyé un build minimal sous l'app Viral Captions. Il a été traité en 3 minutes environ, donc cette fiche d'app était saine elle aussi.

![Arbre de bisection des builds de test TestFlight : les packages, Info.plist et le dossier web ont été traités, alors que chaque build avec un dossier nommé payload est resté bloqué en Processing](https://cdn.prosamik.com/blogs/app-store-connect-build-stuck-processing/bisect-tree-20261211.webp)

Les deux découpes de "payload" sont les lignes intéressantes. Les polices seules bloquaient, et tout sauf les polices bloquait aussi. Quand les deux moitiés d'un ensemble échouent, le problème vient en général de ce qu'elles ont en commun, pas de ce qu'elles contiennent. Ici, elles partageaient un nom de dossier. Les deux derniers tests le confirment des deux côtés : les mêmes 35 fichiers sous un autre nom ont été traités, et un seul fichier texte sous le nom `payload` a bloqué.

## Pourquoi un dossier nommé payload

Un `.ipa`, c'est un zip. Dedans, il y a à la racine un dossier appelé `Payload/` qui contient ton `.app`. Ma référence de dossier plaçait un second dossier du même nom (en minuscules) juste à l'intérieur de l'app :

```text
App.ipa
  Payload/
    App.app/
      payload/        <- mine
      web/
      ...
```

![Un .ipa contient Payload/App.app, donc un dossier nommé payload dans l'app reste bloqué en Processing, alors que les mêmes fichiers renommés bundle-data sont traités en quelques minutes](https://cdn.prosamik.com/blogs/app-store-connect-build-stuck-processing/ipa-payload-clash-20261211.webp)

Au début, ce n'était qu'une déduction tirée de la bisection. Apple l'a maintenant confirmé.

### Ce que répond Apple

Quelques jours après le correctif, l'équipe App Store d'Apple m'a écrit au sujet des builds bloqués. La partie technique, telle quelle :

> Each app bundle contains a folder of web assets named "payload" next to the executable. Our processing fails on a folder with that name in any capitalization, because it mistakes the folder for an archive layout.
>
> Please rename the folder in both apps, e.g. to web-assets. You also need to update anything in the app that refers to the old name. You can then upload new builds.

Ce que ça veut dire en pratique :

- **C'est le nom qui pose problème, pas le contenu.** Ça colle avec la bisection : un seul fichier texte dans un dossier appelé `payload` restait bloqué, et les 35 fichiers sous un autre nom passaient.
- **La casse ne change rien.** `payload`, `Payload` et `PAYLOAD` à côté de ton exécutable déclenchent tous le problème, donc changer juste la casse ne suffit pas.
- **Ça échoue dans le pipeline d'Apple.** Le build reste en Processing ; les outils d'envoi annoncent un succès et tu ne reçois aucun email d'erreur. C'est pour ça que rien, de mon côté, ne montrait de problème.
- **Renommer, c'est tout le correctif.** Choisis n'importe quel autre nom et mets à jour le code qui cherche le dossier par son nom.

## La solution

Renomme le dossier et mets à jour les accès. Dans `project.yml` :

```yaml
    sources:
      - path: Resources/bundle-data     # was Resources/payload
        type: folder
        buildPhase: resources
```

En Swift :

```swift
let root = Bundle.main.url(forResource: "bundle-data", withExtension: nil)
let presets = Bundle.main.url(forResource: "bundle-data/caption-presets", withExtension: "json")
```

Ensuite `xcodegen generate`, archive, export et envoi comme d'habitude. J'ai reconstruit les deux vraies apps avec le dossier renommé et je les ai envoyées. L'éditeur vidéo, l'app complète avec tous les packages, le moteur de rendu web et toutes les polices, est passé de l'envoi à un build TestFlight valide en 2 minutes environ, après dix jours de néant.

Pour contrôler un build avant de l'envoyer, liste ce qu'il y a à la racine de ton app :

```bash
unzip -l App.ipa | awk '{print $4}' | grep -E '^Payload/[^/]+\.app/[^/]+/?$' | sort -u
```

Si tu vois `Payload/App.app/payload/` (ou n'importe quel nom qui ressemble à un dossier de packaging), renomme-le.

## Autres causes qui peuvent bloquer le traitement

Ma cause était inhabituelle. Celles-ci sont signalées plus souvent, alors vérifie-les aussi. Vois-les comme des pistes, pas comme des certitudes :

- **Contrats en attente.** Ouvre Business dans App Store Connect et accepte tout nouveau contrat Paid Apps ou du programme. C'est ton Account Holder qui doit le faire.
- **Numéro de build réutilisé ou inférieur** à un numéro déjà envoyé pour la même version.
- **Export compliance manquant.** Renseigne `ITSAppUsesNonExemptEncryption` dans Info.plist, sinon le build attend une réponse dans App Store Connect (là, ça s'affiche "Missing Compliance", pas Processing).
- **Mauvaise identité de signature** sur du code imbriqué : frameworks, extensions ou bundles de packages signés pour le développement.
- **Des choses bizarres dans le bundle :** liens symboliques, énormément de fichiers, noms de fichiers avec des caractères inhabituels, ou noms de dossiers qui entrent en conflit avec ceux du packaging, comme le mien.
- **Extensions d'app ou apps Watch** dont les bundle ID ou les versions ne correspondent pas à l'app principale.
- **Une panne chez Apple.** Regarde la page System Status d'Apple pour App Store Connect et TestFlight.
- **Rien du tout.** Il y a des jours chargés. C'est à ça que sert l'attente de 24 heures.

## Une leçon bonus : TestFlight remplace ton install de dev

Une surprise pendant la bisection : certains builds de test se sont installés via TestFlight sur mon téléphone, et ont remplacé le build de dev que j'avais installé depuis Xcode. Un build TestFlight avec un numéro de build plus élevé l'emporte sur ton install locale du même bundle ID. Si tu envoies des builds de test sous le vrai bundle ID, donne à tes builds de dev locaux un numéro de build au moins aussi élevé que le dernier build de test, ou désactive les mises à jour automatiques de cette app dans TestFlight. La configuration des testeurs est dans [utiliser TestFlight pour tester une app iOS](/blogs/how-to-use-testflight-for-ios-app-testing).

## Ce qui a d'abord cassé

| Ce que j'ai fait | Pourquoi ça n'a pas aidé |
|---|---|
| J'ai cru qu'App Store Connect était cassé parce que deux apps échouaient | Les deux apps partageaient le même nouveau dossier |
| J'ai attendu le support, le forum et Feedback Assistant | Vu de l'extérieur, l'envoi avait l'air normal ; personne d'autre n'avait le bug |
| J'ai créé un nouveau bundle ID et une nouvelle fiche d'app | Le problème était dans le binaire, qui a suivi |
| J'ai retiré des éléments un par un (PostHog, dossier web, polices) | Lent, et le nom restait le même à chaque fois |
| J'ai supprimé le script de signature des packages | L'envoi a échoué avec `ITMS-90035`, ces bundles doivent être signés |

## Dépannage

| Symptôme | Cause probable | Que faire |
|---|---|---|
| "UPLOAD SUCCEEDED" mais aucun build dans TestFlight après des heures | Toujours en traitement, ou bloqué | Vérifie l'état de `buildUploads` et laisse passer une journée entière |
| `buildUploads` reste en `PROCESSING`, les fichiers sont en `COMPLETE` | Livré, mais le traitement est bloqué | Bisecte avec une app minimale sous le même bundle ID |
| La suppression renvoie `409 STATE_ERROR.INVALID_STATE` | Impossible d'annuler un envoi en cours de traitement | Laisse-le, envoie un nouveau numéro de build |
| Toutes les apps du compte sont bloquées | Contrats, panne, ou un changement commun à toutes les apps | Vérifie Business, System Status, puis ce qui a changé |
| Seules les apps avec un changement récent sont bloquées | Quelque chose dans le binaire | Bisecte ce changement |
| `ITMS-90035` "Code object is not signed at all" | Bundles imbriqués non signés | Signe-les, avec Apple Distribution pour les builds App Store |
| Un nouveau bundle ID est bloqué lui aussi | Le problème voyage avec le binaire | Arrête de changer de fiche, commence à bisecter |
| Un build TestFlight a remplacé ton install de dev | Numéro de build plus élevé côté TestFlight | Augmente le numéro de build local |

## Sécurité

- **Garde la clé `.p8` hors du dépôt et hors du chat.** Donne le chemin aux scripts ; ajoute `*.p8` au `.gitignore`.
- **Floute les ID avant de poster.** Les ID de dossier, les numéros Feedback et les ID d'app n'ont pas besoin d'être publics. J'ai flouté les miens dans les captures ci-dessus.
- **Les builds de test sont de vrais builds.** Une app minimale envoyée sous ton vrai bundle ID peut être ajoutée à TestFlight. N'y ajoute pas de testeurs, et ne la soumets pas à la review.
- **Ne livre pas d'identités de debug.** Vérifie quel certificat a signé chaque bundle imbriqué de ton build App Store : `codesign -dvv` sur chaque `.bundle` et `.framework`.

## Si tu utilises un agent IA pour ça

La bisection est un bon boulot pour un agent, parce que c'est ennuyeux et précis :

- Donne-lui le `project.yml` minimal, la liste des éléments à remettre, et une règle : un changement par envoi, un nouveau numéro de build à chaque fois.
- Laisse-le envoyer avec `altool` et les flags de la clé API, puis suivre `buildUploads` avec le script plus haut.
- Demande-lui de tenir le tableau des résultats à jour après chaque build, sous la même forme que le mien.
- Dis-lui de s'arrêter et de te faire un rapport dès que les deux moitiés échouent, parce que ça veut dire qu'il faut regarder ce qu'elles ont en commun.
- Garde le chemin de la clé dans une variable d'environnement pour qu'il n'affiche jamais la clé.

## Le tester avec un agent

```text
My App Store Connect builds are stuck in Processing. In this repo:
1) List what changed in the Xcode project, resources and signing since the git
   tag <last-good-tag>. 2) Archive and export the app, then list the top level of
   the .app inside the .ipa with unzip -l, and flag any folder whose name matches
   an .ipa packaging folder (Payload, payload, Symbols, SwiftSupport).
3) Run codesign -dvv on every .bundle and .framework inside the .app and report
   which certificate signed each one. 4) Don't upload anything. Report each step
   as OK or the exact problem.
```

## Questions fréquentes

### Combien de temps doit prendre le traitement dans App Store Connect ?

En général quelques minutes. Mes petits builds de test ont pris de 3 à 15 minutes le même jour. Apple ne publie pas de limite ; sa page [Upload builds](https://developer.apple.com/help/app-store-connect/manage-builds/upload-builds) dit seulement que tu reçois un email quand le traitement est terminé. Après une journée entière sans email, considère-le comme bloqué.

### Pourquoi mon build indique que l'envoi a réussi mais n'apparaît jamais dans TestFlight ?

L'envoi et le traitement sont deux étapes distinctes. "Upload succeeded" veut seulement dire qu'Apple a reçu les fichiers. Vérifie `GET /v1/apps/{id}/buildUploads` : si l'état reste `PROCESSING`, les fichiers sont arrivés et le traitement n'est pas fini. Le build n'apparaît dans `/v1/builds` qu'après le traitement.

### Peut-on annuler ou supprimer un build bloqué en Processing ?

Pas à ma connaissance. Supprimer un envoi bloqué via l'API renvoyait `409 STATE_ERROR.INVALID_STATE`. Envoie plutôt un nouveau build avec un numéro de build plus élevé.

### Un nouveau bundle ID débloque-t-il un build bloqué en Processing ?

Seulement si le problème vient de la fiche d'app. Si le problème est dans ton binaire, le nouveau bundle ID reçoit le même build bloqué. C'est ce qui m'est arrivé.

### Un nom de dossier peut-il vraiment bloquer le traitement d'App Store Connect ?

Oui, et Apple l'a confirmé. Un dossier nommé `payload`, quelle que soit la casse, à côté de l'exécutable de l'app fait échouer le traitement, parce que le traitement d'Apple le prend pour la structure de l'archive. Dans mon cas, il bloquait chaque build même avec un seul fichier texte dedans, et les mêmes fichiers sous `bundle-data` ont été traités en 4 minutes environ.

### Apple Developer Support trouvera-t-il la cause à ma place ?

Peut-être, mais pas forcément à temps. Pendant ces dix jours, le Support n'a pas su pointer la cause et Feedback Assistant a fermé mon rapport comme impossible à diagnostiquer. Quelques jours après que je l'ai réglé moi-même, l'équipe App Store d'Apple m'a écrit avec la cause exacte. Contacte-les, mais commence à bisecter en parallèle ; ta propre bisection peut aller plus vite que leur réponse.

## Pour aller plus loin

Si ton build est bloqué en ce moment, fais l'étape 0 aujourd'hui, pas au dixième jour. Pour scripter les envois et les vérifications de statut, lis [automatiser App Store Connect avec l'API](/blogs/launch-ios-app-app-store-connect-api-agent) ; pour l'app minimale de test, [utiliser XcodeGen avec un agent IA de code](/blogs/xcodegen-ai-coding-agent-project-yml) ; et une fois que les builds passent à nouveau, [utiliser TestFlight pour tester une app iOS](/blogs/how-to-use-testflight-for-ios-app-testing). Le dossier à l'origine de tout ça appartient au moteur de rendu hors ligne derrière les apps iPhone de [Subclip](subclip:inline-asc-processing).
