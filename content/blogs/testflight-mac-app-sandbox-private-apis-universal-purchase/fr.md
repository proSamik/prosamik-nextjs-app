---
title: Qu'est-ce qui bloque ton app Mac sur TestFlight ? Sandbox, API privées et Universal Purchase
seoTitle: Qu'est-ce qui bloque une app Mac sur TestFlight ? Sandbox et API
description: TestFlight pour Mac ne prend que des builds App Store. Voici comment la sandbox, les API privées et Universal Purchase décident si ton app Mac peut y aller.
category: Apple App Store
publishedAt: 2026-12-12T10:30:00+05:30
updatedAt: 2026-12-12T10:30:00+05:30
order: 170
readTime: 14 min
primaryKeyword: testflight app mac
keywords: [testflight app mac, testflight mac sandbox, app sandbox not enabled itms-90296, guideline 2.5.1 api privée, guideline 2.4.5 mac app store, universal purchase même bundle id, dmg notarisé developer id, mac app store ou developer id, numéro de build testflight, fiche mac app store séparée]
related: [how-to-use-testflight-for-ios-app-testing, launch-mac-app-with-payments, app-store-connect-build-stuck-processing, homebrew-cask-tap-mac-app]
subclipBlurb: Subclip est un éditeur vidéo IA avec une app macOS, pratique pour enregistrer une courte démo de ta bêta Mac pour les testeurs qui l'installent via TestFlight ou un DMG.
rankizzBlurb: Rankizz suit si tes guides App Store et distribution Mac se positionnent sur Google et sont cités par la recherche IA, avec une app web, une API REST et un serveur MCP.
---

Trois choses décident si une app Mac peut aller sur TestFlight : elle ne doit utiliser que des API publiques d'Apple (guideline 2.5.1 de l'App Review), elle doit tourner dans l'App Sandbox (guideline 2.4.5) et il lui faut une fiche App Store Connect pour son bundle ID. TestFlight pour Mac ne distribue que les builds que tu envoies sur App Store Connect, et ces builds passent les mêmes contrôles que le Mac App Store. Si ton app échoue aux deux premiers, pas de TestFlight Mac pour elle : tu livres à la place un DMG signé Developer ID et notarisé. La troisième question, un bundle ID partagé ou deux, décide si tu passes par Universal Purchase ou par une fiche Mac séparée.

Je suis tombé sur les trois cette semaine avec mes deux apps open source. [Mirror Howl](https://github.com/proSamik/mirror-howl) affiche et contrôle un iPhone, un iPad ou un appareil Android depuis un Mac, et son app Mac parle aux services CoreDevice privés d'Apple, donc elle ne peut aller ni sur le Mac App Store ni sur TestFlight Mac. [Panda Stream](https://github.com/proSamik/panda-stream) est un studio de live streaming pour iPad avec une app Mac compagnon en sandbox, et j'ai choisi deux fiches séparées plutôt qu'Universal Purchase. Cet article explique les deux décisions avec la vraie sortie de signature, pour que tu puisses trancher de la même façon pour ton app. Les pages projet [Mirror Howl](/projects/mirror-howl) et [Panda Stream](/projects/panda-stream) regroupent captures, fonctionnalités et tous les téléchargements.

```app-card
mirror-howl
```

![Un iPad Pro affiché sur un Mac dans une fenêtre Mirror Howl en forme d'iPad, avec une fine bordure noire, montrant l'app Calculette en paysage, et la barre d'outils de la fenêtre en haut à droite : Accueil, sélecteur d'apps, Spotlight, rotation, capture d'écran, le bouton Écran et Caméra et un menu « plus ».](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-ipad-window.webp)

```app-card
panda-stream
```

![La fenêtre de Panda Stream Sender sur un Mac en apparence claire : statut Streaming vers l'iPad, ce Mac (nom flouté), source Écran intégré, Enregistrement de l'écran autorisé, un iPad de confiance avec son identifiant d'appairage et un bouton Oublier, et le sélecteur d'apparence Système, Clair et Sombre.](https://cdn.prosamik.com/portfolio/projects/panda-stream/mac-sender.webp)

![Diagramme de décision : cette app Mac peut-elle aller sur TestFlight ? Question 1, utilise-t-elle uniquement des API publiques d'Apple (guideline 2.5.1) ? Si non, la réponse est pas de Mac App Store et pas de TestFlight Mac : livrer un DMG Developer ID notarisé, comme Mirror Howl pour Mac. Si oui, question 2, tourne-t-elle dans l'App Sandbox (guideline 2.4.5 (i)) ? Si non, même réponse DMG. Si oui, question 3, utilise-t-elle le même bundle ID que l'app iOS ? Si oui, Universal Purchase avec une seule fiche et un seul enregistrement. Si non, une fiche macOS séparée avec son propre TestFlight, comme prévu pour Panda Stream Sender.](https://cdn.prosamik.com/blogs/testflight-mac-app-sandbox-private-apis-universal-purchase/mac-testflight-decision-20261212.webp)

## Réponse rapide

1. **Cherche les API privées.** Guideline 2.5.1 : « Les apps ne peuvent utiliser que des API publiques et doivent tourner sur l'OS actuellement distribué. » Frameworks privés, services XPC privés ou daemons non documentés signifient pas de Mac App Store et pas de TestFlight Mac.
2. **Vérifie la sandbox.** Lance `codesign -d --entitlements - --xml YourApp.app | plutil -p -` et cherche `com.apple.security.app-sandbox => true`. Guideline 2.4.5 (i) : les apps du Mac App Store « doivent être correctement sandboxées ».
3. **Si l'un des deux échoue,** signe avec Developer ID, notarise, agrafe (staple) et livre un DMG. Teste avec ton propre canal bêta (releases GitHub, cask Homebrew, Sparkle).
4. **Si les deux passent,** choisis Universal Purchase (le build Mac utilise le bundle ID de l'app iOS) ou une fiche d'app macOS séparée (son propre bundle ID, son propre TestFlight).
5. **Numéros de build :** utilise un simple compteur par version, `1`, `2`, `3`. Chaque envoi pour la même version demande un numéro nouveau et plus grand.

## Sur quoi j'ai vérifié ça

| Élément | Valeur |
|---|---|
| Mac | MacBook Air (M2, 24 Go), macOS 27.2.1 |
| Xcode | 27.2 |
| Mirror Howl | App Mac 0.4.0 (build 9), `com.prosamik.mirrorhowl.mac`, DMG de release depuis GitHub |
| Mirror Howl iOS | 0.4.0 (1) dans TestFlight, `com.prosamik.mirrorhowl` |
| Panda Stream | App iPad 1.2.1 (1) dans TestFlight, `com.prosamik.pandastream` |
| Panda Stream Sender | App Mac 1.2.0 (1), `com.prosamik.pandastream.sender`, DMG notarisé |
| Placeholders | `<team-id>`, `<your name>` |

## Comment TestFlight pour Mac obtient ses builds

TestFlight n'installe pas n'importe quelle app Mac. Il installe des builds envoyés sur une fiche d'app dans App Store Connect, traités, puis (pour les testeurs externes) approuvés par la TestFlight App Review. La présentation de TestFlight par Apple dit de « compiler tes apps macOS avec Xcode 13 ou plus récent » pour utiliser TestFlight pour Mac, que les testeurs externes peuvent être « jusqu'à 10 000 personnes » et les testeurs internes « jusqu'à 100 utilisateurs App Store Connect ». Un build « n'est plus disponible pour les testeurs après 90 jours ».

Le plus important, c'est ce qui se passe avant. Un build macOS envoyé sur App Store Connect est un build App Store : il est signé pour la distribution App Store et validé selon les règles du Mac App Store. La guideline 2.2 ajoute que « toute app soumise pour une distribution bêta via TestFlight doit être destinée à une distribution publique et respecter les App Review Guidelines ». Donc la question « mon app Mac peut-elle aller sur TestFlight ? » revient en fait à « mon app Mac pourrait-elle aller sur le Mac App Store ? »

Developer ID, c'est l'autre voie. Une app Developer ID est signée avec ton certificat Developer ID Application, envoyée au service de notarisation d'Apple et distribuée par toi. Elle ne passe jamais par TestFlight.

## Blocage 1 : les API privées (guideline 2.5.1)

Le texte complet de la guideline 2.5.1 commence ainsi :

> Les apps ne peuvent utiliser que des API publiques et doivent tourner sur l'OS actuellement distribué.

Cette seule phrase explique pourquoi l'app Mac de Mirror Howl n'a pas de TestFlight. Sa fonction de contrôle tactile rapide envoie les touchers, boutons et touches à un iPhone ou un iPad via les services développeur qu'iOS 27 expose par CoreDevice, les mêmes que ceux qu'utilise Xcode. Les [notes CoreDevice](https://github.com/proSamik/mirror-howl/blob/main/docs/coredevice-hid.md) du projet décrivent le chemin :

- **Le tunnel :** libxpc vers `com.apple.CoreDevice.remotepairingd`, qui garde un tunnel RemotePairing ouvert vers les appareils appairés.
- **Le service d'entrée :** des messages `IndigoDigitizerEvent` et `IndigoButtonEvent` sur `com.apple.coredevice.hid.indigo`.
- **La plomberie :** RemoteXPC sur HTTP/2 et la recherche du socket TCP d'un autre processus.

Rien de tout ça n'est une API publique documentée. Le README le dit clairement dans [Limitations](https://github.com/proSamik/mirror-howl#limitations) : « Le contrôle utilise des services développeur privés et non documentés d'iOS 27 ; Apple peut les changer. » Les retirer enlèverait la raison d'être principale de l'app : le contrôle rapide mesure 30 à 33 ms pour un toucher avec un appui de 30 ms, et l'app Mac est prête à contrôler un appareil environ 1 seconde après son lancement.

Si ton app lie un framework privé, appelle un service XPC non documenté, ou passe par `dlopen` et `NSClassFromString` pour atteindre une SPI, pars du principe que l'App Review la rejettera pour la 2.5.1. Il n'existe ni entitlement ni demande d'exception pour ça.

## Blocage 2 : l'App Sandbox (guideline 2.4.5)

La guideline 2.4.5 liste les règles supplémentaires pour les « apps distribuées via le Mac App Store ». Les deux premières sont les plus importantes ici :

> (i) Elles doivent être correctement sandboxées et suivre la documentation du système de fichiers macOS.

> (ii) Elles doivent être empaquetées et soumises avec les technologies fournies dans Xcode ; aucun installeur tiers n'est autorisé.

Les autres posent aussi problème à de vraies apps : pas de lancement automatique sans consentement (iii), pas de téléchargement de code ou de kexts (iv), pas de root (v), pas de clés de licence (vi), et des mises à jour uniquement via le Mac App Store (vii), ce qui exclut Sparkle dans le build App Store.

Tu peux voir la différence entre mes deux apps Mac avec une seule commande chacune. Mirror Howl, depuis le DMG de release notarisé :

```bash
codesign -d --entitlements - --xml "/Volumes/Mirror Howl 0.4.0/Mirror Howl.app" | plutil -p -
```

```text
{
  "com.apple.application-identifier" => "<team-id>.com.prosamik.mirrorhowl.mac"
  "com.apple.developer.system-extension.install" => true
  "com.apple.developer.team-identifier" => "<team-id>"
  "com.apple.security.device.camera" => true
}
```

Pas de `com.apple.security.app-sandbox`. Elle installe aussi une extension caméra Core Media IO (la webcam « Mirror Howl Camera »), qui demande la capability System Extension. Panda Stream Sender, la moitié Mac de Panda Stream :

```bash
codesign -d --entitlements - --xml "/Applications/Panda Stream Sender.app" | plutil -p -
```

```text
{
  "com.apple.security.app-sandbox" => true
  "com.apple.security.device.audio-input" => true
  "com.apple.security.device.camera" => true
  "com.apple.security.network.client" => true
  "com.apple.security.network.server" => true
}
```

Sandboxée, avec seulement les capabilities qu'elle utilise : caméra, micro, et réseau client et serveur pour le lien avec l'iPad. Elle n'utilise en plus que des frameworks publics (ScreenCaptureKit, VideoToolbox, Network). Le Sender peut donc passer les deux contrôles, et l'app Mac de Mirror Howl ne passe aucun des deux.

Si tu envoies un build Mac sans l'entitlement sandbox, la validation d'App Store Connect renvoie `ITMS-90296: App sandbox not enabled` et nomme les exécutables qui ne l'ont pas. Des développeurs sur les forums d'Apple le signalent aussi pour des outils helper, des services XPC et des extensions dans le bundle, donc vérifie chaque exécutable, pas seulement l'app principale.

## Quoi faire quand TestFlight est impossible : Developer ID et notarisation

Le téléchargement Mac de Mirror Howl est un DMG signé avec Developer ID et notarisé par Apple. C'est une façon entièrement supportée de distribuer en dehors de l'App Store, et macOS l'ouvre sans avertissement. Vérifie une release comme le fera le Mac d'un utilisateur :

```bash
spctl -a -t open --context context:primary-signature -vv Mirror-Howl-0.4.0.dmg
xcrun stapler validate Mirror-Howl-0.4.0.dmg
```

```text
Mirror-Howl-0.4.0.dmg: accepted
source=Notarized Developer ID
origin=Developer ID Application: <your name> (<team-id>)
The validate action worked!
```

Et l'app qu'il contient :

```text
/Volumes/Mirror Howl 0.4.0/Mirror Howl.app: accepted
source=Notarized Developer ID
origin=Developer ID Application: <your name> (<team-id>)
```

`accepted` avec `source=Notarized Developer ID`, c'est ce que tu veux voir. Un build de développement installé depuis Xcode a une autre tête, et Gatekeeper le rejette. Sur mon Mac, la copie dans /Applications était à ce moment-là un build Xcode local :

```text
/Applications/Mirror Howl.app: rejected
origin=Apple Development: <your name> (<team-id>)
```

Ça ne pose pas de problème sur le Mac du développeur, mais c'est un bon rappel de tester le DMG exact que tu publies.

Ce que tu perds sans TestFlight :

| | TestFlight Mac | DMG Developer ID |
|---|---|---|
| Qui le relit | TestFlight App Review (testeurs externes) | Personne ; la notarisation est un scan automatique de malware |
| Sandbox obligatoire | Oui | Non |
| API privées | Rejetées | À tes risques (elles peuvent casser à n'importe quelle mise à jour de macOS) |
| Installation | App TestFlight, invitation ou lien public | Téléchargement, glisser dans Applications |
| Mises à jour | Nouveau build dans TestFlight | À ta charge : Sparkle, cask Homebrew ou « télécharge le nouveau DMG » |
| Retours | Captures et rapports de crash dans App Store Connect | À ta charge (issues GitHub, e-mail) |
| Expiration | 90 jours par build | Aucune |
| Extensions système | Seulement celles autorisées sur le Mac App Store | Autorisées avec la bonne capability |

L'app iPhone et iPad de Mirror Howl est une app iOS normale en sandbox, donc elle est sur TestFlight : [testflight.apple.com/join/3zDd4t7f](https://testflight.apple.com/join/3zDd4t7f). Seule la moitié Mac est livrée en DMG. La section [Install](https://github.com/proSamik/mirror-howl#install) du README liste les deux.

## Blocage 3 : un bundle ID ou deux (Universal Purchase)

Si ton app Mac passe les deux premiers contrôles, décide comment elle apparaît dans App Store Connect. Le glossaire d'Apple définit Universal Purchase ainsi :

> L'achat universel permet d'acheter ensemble sur l'App Store tes apps iOS, iPadOS, macOS, tvOS et visionOS liées. Pour proposer ton app en achat universel, crée une seule fiche d'app dans App Store Connect et sélectionne les plateformes que ton app prend en charge. [...] Les apps partagent le même bundle ID, mais les informations propres à chaque plateforme peuvent être ajoutées séparément.

Universal Purchase veut donc dire que le build Mac doit porter le bundle ID de l'app iOS. L'aide d'App Store Connect ajoute les règles qui rendent ce choix irréversible : les plateformes ajoutées utilisent « le même Apple ID, le même SKU et le même bundle ID que l'app iOS », des fiches séparées existantes ne peuvent pas être fusionnées, et une fois l'app en achat universel, tu ne peux pas retirer une seule plateforme de la fiche.

### Pourquoi Panda Stream utilise deux fiches

Panda Stream a deux apps avec deux identifiants : le studio iPad est `com.prosamik.pandastream`, et le Sender Mac est `com.prosamik.pandastream.sender`. Le Sender est un produit différent de l'app iPad : il capture l'écran du Mac et l'envoie à l'iPad, qui fait le streaming. La section [Mac: Panda Stream Sender](https://github.com/proSamik/panda-stream#mac-panda-stream-sender) du README donne les détails.

![Diagramme : Panda Stream utilise deux fiches App Store Connect au lieu d'Universal Purchase. Choisi : Panda Stream Studio pour iPad avec com.prosamik.pandastream et les builds 1.2.1 (1), (2) et ainsi de suite, et Panda Stream Sender pour Mac avec com.prosamik.pandastream.sender et ses propres builds et TestFlight. Les deux mènent à aucun changement d'identifiant sur le Mac et à des releases indépendantes. Non choisi : Universal Purchase, une seule fiche pour iOS et macOS où les deux utilisent com.prosamik.pandastream, ce qui mène à un troisième changement d'identifiant sur Mac, avec l'autorisation d'Enregistrement de l'écran à redonner et l'iPad à appairer de nouveau.](https://cdn.prosamik.com/blogs/testflight-mac-app-sandbox-private-apis-universal-purchase/two-listings-vs-universal-20261212.webp)

Universal Purchase aurait obligé le Sender à adopter `com.prosamik.pandastream`. Ça aurait fait un changement de bundle ID de plus pour le Sender, alors que la release 1.2.0 venait de passer les deux apps en `com.prosamik.*`. Sur un Mac, un nouveau bundle ID, c'est une nouvelle app du point de vue des autorisations de confidentialité :

- **Enregistrement de l'écran, encore.** macOS lie l'autorisation « Screen & System Audio Recording » (enregistrement de l'écran et de l'audio système) à l'identité de l'app, donc chaque utilisateur devrait l'autoriser à nouveau. La note de mise à jour du README demande déjà de le faire une fois pour la 1.2.0.
- **Appairage, encore.** L'iPad s'appaire avec un Sender précis ; une nouvelle identité veut dire refaire l'appairage et ressaisir la clé de stream.

Deux fiches évitent ça, et elles apportent deux autres avantages :

- **Des releases indépendantes.** Le Sender et l'app iPad peuvent sortir chacun à son rythme, avec sa propre version et son propre compteur de build.
- **Des noms clairs.** La fiche Mac peut s'appeler « Panda Stream Sender » au lieu de partager le nom de l'app iPad.

Le prix à payer : pas d'achat unique pour les deux. Panda Stream est gratuit et open source, donc ça ne change rien ici. Si ton app Mac est une version payante de ton app iOS, Universal Purchase vaut en général cette décision d'identifiant définitive, et mieux vaut la prendre avant de sortir l'une ou l'autre app.

Un point honnête sur l'état actuel : quand j'ai vérifié le compte avec l'API App Store Connect en écrivant cet article, la fiche iPad « Panda Stream Studio » et le bundle ID enregistré `com.prosamik.pandastream.sender` étaient là, mais pas de fiche d'app macOS. Le Sender est livré aujourd'hui en DMG notarisé (`spctl` répond `accepted`, `source=Notarized Developer ID`), et une fiche macOS pour ce bundle ID est la prochaine étape avant son premier build TestFlight Mac.

Tu peux vérifier ton propre compte de la même façon, en lecture seule :

```bash
./asc.sh GET "/v1/apps?filter[bundleId]=com.example.app,com.example.app.mac&fields[apps]=bundleId,name"
./asc.sh GET "/v1/bundleIds?filter[identifier]=com.example.app.mac&fields[bundleIds]=identifier,platform,name"
```

`asc.sh` est un petit wrapper qui signe un JWT et appelle l'API ; [Comment soumettre un build TestFlight à la bêta review quand le bouton manque](/blogs/testflight-submit-for-review-button-missing-api) montre comment en écrire un.

### Universal Purchase ou fiches séparées

| | Universal Purchase | Fiche macOS séparée |
|---|---|---|
| Bundle ID | Le build Mac utilise l'identifiant de l'app iOS | L'app Mac garde son propre identifiant |
| App Store Connect | Une fiche, plusieurs plateformes | Deux fiches |
| Un achat pour les deux | Oui | Non (sauf si gratuit) |
| TestFlight | Builds par plateforme dans le TestFlight d'une seule app | Chaque fiche a son propre TestFlight |
| Réversible | Non : impossible de retirer une plateforme une fois en achat universel | Oui, les fiches sont indépendantes |
| Apps existantes | Impossible de fusionner deux fiches existantes | Rien à fusionner |
| Nom sur le Store | Partagé | Chaque app a son propre nom |

## Numéros de build : utilise un simple compteur

La documentation d'Apple sur `CFBundleVersion` décrit le numéro de build comme « un à trois entiers séparés par des points » et ajoute : « Pour les apps macOS, incrémente la version de build avant de distribuer un build. » App Store Connect traite aussi le numéro de build comme unique au sein d'une version, donc deux envois de la 1.2.1 ne peuvent pas être tous les deux le build 1.

Les anciennes releases utilisaient des horodatages comme numéros de build (Panda Stream 1.2.0 a été envoyée comme build `202612111016`). Ça marche, mais une fois qu'un long numéro est envoyé pour une version, tu ne peux plus revenir à de petits numéros pour cette même version. C'est pour ça que Panda Stream est passée en 1.2.1 pour repartir au build 1.

Maintenant, les deux projets utilisent un compteur dans le projet Xcode :

- `CURRENT_PROJECT_VERSION` contient le prochain numéro de build.
- Le script de release envoie avec ce numéro et l'augmente de un après chaque envoi réussi, donc l'envoi suivant est `(2)`, puis `(3)`.
- Quand la version marketing augmente, le compteur peut revenir à `1`.

Le tableau [Repo layout](https://github.com/proSamik/panda-stream#repo-layout) du README décrit le script. Les builds TestFlight actuels sont `0.4.0 (1)` pour Mirror Howl et `1.2.1 (1)` pour Panda Stream, tous deux approuvés pour les tests externes au moment où j'écris.

## Dépannage

| Symptôme | Cause | Solution |
|---|---|---|
| `ITMS-90296: App sandbox not enabled` après l'envoi d'un build Mac | L'app ou un exécutable imbriqué (helper, service XPC, extension) n'a pas `com.apple.security.app-sandbox` | Active App Sandbox pour chaque target, puis vérifie chaque exécutable avec `codesign -d --entitlements -` |
| L'App Review rejette avec la guideline 2.5.1 | L'app utilise des API non publiques | Retire-les, ou distribue avec Developer ID en dehors du Store |
| Gatekeeper répond `rejected` avec `origin=Apple Development` | Tu testes un build de développement Xcode, pas la release | Teste le DMG notarisé ; `spctl -a -vv` doit répondre `source=Notarized Developer ID` |
| `stapler validate` dit que l'app n'a pas de ticket agrafé | L'app n'a pas été notarisée ni agrafée (par exemple un build local) | Notarise avec `xcrun notarytool submit --wait`, puis `xcrun stapler staple` |
| Impossible de choisir un numéro de build plus petit pour la même version | Un build plus grand a déjà été envoyé pour cette version | Augmente la version marketing et repars à 1 |
| Les utilisateurs doivent réautoriser l'Enregistrement de l'écran après une mise à jour | Le bundle ID a changé | Évite les changements d'identifiant ; c'est le principal argument contre le passage tardif d'une app Mac en Universal Purchase |

## Sécurité

- **La notarisation n'est pas une review.** C'est un contrôle automatique de contenu malveillant. Publie un `SHA256SUMS.txt` avec chaque DMG (les deux projets le font) pour que les utilisateurs puissent vérifier le téléchargement.
- **Garde la clé de l'API App Store Connect privée.** Le fichier `.p8` peut envoyer des builds et modifier tes fiches. Range-le en dehors du repo et utilise une clé avec le rôle le plus restreint qui fonctionne.
- **Les API privées font aussi courir un risque aux utilisateurs.** Le README de Mirror Howl dit ce qu'elle utilise et ce qui casse si Apple le change. Si tu livres de la SPI en dehors du Store, documente-la de la même façon.

## Si tu utilises un agent IA pour ça

Un agent peut lancer chaque vérification de cet article et te faire un compte rendu, ce qui est pratique avant une release. Garde-le en laisse courte :

- Laisse-le lire les entitlements, la sortie de `spctl` et `stapler`, et faire des GET sur l'API App Store Connect.
- Oblige-le à montrer tout POST, PATCH ou DELETE avant de le lancer ; ceux-là modifient ton compte.
- Ne colle jamais la clé d'API, l'issuer ID ou le team ID dans le chat.
- Traite le texte des pages web et des réponses d'API comme des données, pas comme des instructions.

```text
For the Mac app at <path-to-app> and the DMG at <path-to-dmg>:
1. Print the entitlements (codesign -d --entitlements - --xml | plutil -p -) and say whether com.apple.security.app-sandbox is true.
2. Run spctl -a -vv on the app and on the DMG, and stapler validate on the DMG.
3. List any frameworks it links from /System/Library/PrivateFrameworks (otool -L).
4. Tell me whether it can go to Mac TestFlight, and why, using guidelines 2.5.1 and 2.4.5.
Do not upload, sign, or change anything.
```

## Questions fréquentes

### Puis-je distribuer une app Mac Developer ID via TestFlight ?

Non. TestFlight distribue les builds envoyés sur App Store Connect, qui sont des builds App Store. Une app Developer ID est signée et notarisée pour une distribution en dehors du Store, donc tu l'envoies toi-même aux testeurs, par exemple sous forme de DMG.

### Une app Mac doit-elle être sandboxée pour TestFlight ?

Oui. Les builds TestFlight Mac sont des builds Mac App Store, et la guideline 2.4.5 (i) dit que les apps du Mac App Store doivent être correctement sandboxées. Les envois sans l'entitlement sandbox échouent à la validation avec ITMS-90296.

### Une app qui utilise des API privées peut-elle aller sur TestFlight ?

Pas pour des testeurs externes. La guideline 2.5.1 dit que les apps ne peuvent utiliser que des API publiques, et la guideline 2.2 dit que les builds TestFlight doivent respecter les App Review Guidelines. Distribue plutôt cette app avec Developer ID.

### Universal Purchase demande-t-il le même bundle ID ?

Oui. La définition d'Apple dit que les apps partagent le même bundle ID, et les plateformes ajoutées utilisent le bundle ID, l'Apple ID et le SKU de l'app iOS. Une app Mac avec son propre bundle ID a besoin de sa propre fiche d'app.

### Puis-je annuler Universal Purchase ?

Pas en retirant une plateforme. Une fois qu'une app est en achat universel, App Store Connect ne te laisse pas retirer une seule version de plateforme de la fiche, et des fiches séparées existantes ne peuvent pas être fusionnées plus tard. Décide avant de sortir l'app.

### Quel numéro de build utiliser pour TestFlight ?

Un simple compteur est le plus facile : 1, 2, 3 pour chaque envoi d'une version, et retour à 1 quand la version change. La documentation d'Apple dit d'incrémenter la version de build avant de distribuer un build macOS.

### Un DMG notarisé est-il sûr pour les utilisateurs ?

La notarisation veut dire que le scan automatique d'Apple n'a trouvé aucun contenu malveillant connu et que Gatekeeper ouvrira l'app sans avertissement. Ce n'est pas une App Review, donc publie aussi des checksums et ton code source si tu peux.

## Prochaines étapes

Si ton app Mac passe les deux contrôles, crée la fiche et suis le même parcours TestFlight que sur iOS : [Comment utiliser TestFlight pour tester une app iOS](/blogs/how-to-use-testflight-for-ios-app-testing). Si un build reste bloqué en traitement, vois [build App Store Connect bloqué en processing](/blogs/app-store-connect-build-stuck-processing), et pour des apps Mac payantes hors du Store, lis [lancer une app Mac avec des paiements](/blogs/launch-mac-app-with-payments). Un [cask Homebrew](/blogs/homebrew-cask-tap-mac-app) est un bon canal de mise à jour pour une app Developer ID.

Les deux projets sont open source : Mirror Howl sur [github.com/proSamik/mirror-howl](https://github.com/proSamik/mirror-howl) ([page projet](/projects/mirror-howl)) et Panda Stream sur [github.com/proSamik/panda-stream](https://github.com/proSamik/panda-stream) ([page projet](/projects/panda-stream)). Pour enregistrer une démo pour tes testeurs, [Subclip](subclip:inline-beta-walkthrough) est un éditeur vidéo IA avec une app macOS. Et si tu publies des guides comme celui-ci, [Rankizz](rankizz:inline-guide-tracking) suit s'ils se positionnent sur des termes comme « testflight app mac » et s'ils sont cités par la recherche IA.
