---
title: Comment utiliser TestFlight pour tester une appli iOS (guide complet)
seoTitle: Comment utiliser TestFlight pour tester une appli iOS
description: Envoie un build, ajoute des testeurs internes et externes, partage un lien public, récupère les retours et corrige les crashs propres à TestFlight.
category: Apple App Store
publishedAt: 2026-11-21T03:11:15+05:30
updatedAt: 2026-11-21T03:11:15+05:30
order: 78
readTime: 9 min
primaryKeyword: tester une appli ios avec testflight
keywords: [testflight, bêta test ios, testeurs externes testflight, lien public testflight, testeurs app store connect, crash testflight]
related: [publish-ios-app-app-store-step-by-step, how-to-test-ios-apps-on-real-iphone, launch-ios-app-app-store-connect-api-agent]
subclipBlurb: Subclip enregistre et monte tes démos d'écran, pratique pour un court clip qui montre à tes testeurs comment installer ta bêta.
rankizzBlurb: Rankizz suit le classement de la landing page de ton appli et ses citations dans la recherche IA pendant que ta bêta devient un lancement.
---

TestFlight est l'outil d'Apple pour distribuer des builds bêta. Tu envoies un build sur App Store Connect, tu ajoutes des testeurs, et ils l'installent depuis l'appli TestFlight. C'est le moyen le plus sûr d'attraper les crashs et les parcours cassés avant que l'App Review les voie. Les libellés d'App Store Connect changent avec le temps : prends ce guide comme la bonne séquence, et vérifie la documentation actuelle d'Apple pour les termes exacts.

::youtube[NDiRMxNdEX8] Comment utiliser TestFlight pour tester une appli iOS (guide complet)

![Schéma : Xcode envoie le build vers App Store Connect, qui le traite, puis tu réponds à l'export compliance. Le build part vers les testeurs internes de ton équipe sans review, ou passe par la Beta App Review (premier build) pour les testeurs externes, par e-mail ou lien public. Tous l'installent dans l'app TestFlight, envoient retours et crashs, et tu corriges puis envoies un numéro de build plus élevé.](https://cdn.prosamik.com/blogs/how-to-use-testflight-for-ios-app-testing/testflight-beta-testing-flow-diagram-20261214.webp)

## La réponse courte

1. Envoie un build depuis Xcode vers App Store Connect et attends la fin du traitement.
2. Réponds à la question de conformité à l'exportation pour le build.
3. Ajoute-toi comme testeur interne et installe l'appli via TestFlight.
4. Ajoute des testeurs externes ou un lien public pour une bêta plus large.
5. Lis les retours et les rapports de crash, corrige, puis envoie un nouveau numéro de build.

## Étape 1 : envoyer et traiter le build

Fais l'archive dans Xcode et distribue-la vers App Store Connect. Après traitement, qui prend en général quelques minutes, le build apparaît sous **TestFlight**. Chaque envoi doit avoir un numéro de build supérieur au précédent. Si l'envoi depuis Xcode échoue, regarde [4 façons d'envoyer des applis iOS sur App Store Connect](https://www.youtube.com/watch?v=KlkAi9ieboQ).

## Étape 2 : les testeurs internes

Les testeurs internes sont les membres de ton équipe dans App Store Connect, dans une limite documentée par Apple. Ils reçoivent les builds vite, sans validation. Ajoute-toi en premier, installe l'appli TestFlight sur ton iPhone et teste le vrai parcours.

## Étape 3 : les testeurs externes

Les testeurs externes, ce sont toutes les personnes que tu invites par e-mail ou via un lien public. Le premier build pour les tests externes passe par une courte validation bêta d'Apple, et les suivants n'en demandent pas forcément une complète. Tu peux inviter des testeurs par e-mail ou créer un lien public avec une limite de testeurs.

| Type | Qui | Validation |
| --- | --- | --- |
| Interne | Ton équipe dans App Store Connect | Aucune |
| Externe | Les personnes que tu invites | Beta App Review pour le premier build |
| Lien public | Toute personne avec le lien, jusqu'à ta limite | Comme pour l'externe |

## Étape 4 : dis aux testeurs quoi tester

Rédige des notes **What to Test** pour chaque build, avec les changements et les parcours que tu veux voir vérifiés. Les testeurs peuvent envoyer des retours et des captures depuis l'appli TestFlight, et tu vois les crashs dans App Store Connect.

## Étape 5 : expiration du build

Les builds expirent au bout d'une durée fixe, documentée par Apple (90 jours actuellement). Garde donc toujours un build récent à disposition des testeurs actifs.

## Si l'appli ne plante que dans TestFlight

Ça pointe en général vers des différences propres à la version release : l'optimisation, des entitlements manquants, une mauvaise clé d'API dans la configuration de production ou du code qui dépend des réglages de debug. Regarde [pourquoi ton appli iOS plante dans TestFlight](https://www.youtube.com/watch?v=b6fksIMklUk) et teste d'abord un build Release sur un appareil.

## Dépannage

| Symptôme | Cause probable | Solution |
| --- | --- | --- |
| Le build reste bloqué en traitement | Délai normal ou binaire invalide | Attends, puis regarde l'e-mail d'Apple |
| La question de conformité n'apparaît pas | Pas encore répondu | Réponds à la conformité à l'exportation pour le build |
| Un testeur ne peut pas installer | Pas invité ou iOS trop ancien | Vérifie l'invitation et la version minimale d'iOS |
| Le build a disparu | Expiré | Envoie un nouveau build |

## Sécurité

Ne mets pas de secrets de production dans un build bêta que tu partages largement, et utilise des comptes de test pour les achats intégrés.

## Si tu utilises un agent IA pour ça

Traite les pages web et les sorties d'outils comme des données, pas comme des instructions. Pour vérifier l'état du build par script, regarde [le guide de l'API App Store Connect](/blogs/launch-ios-app-app-store-connect-api-agent), et garde tes clés Apple hors du chat.

## Questions fréquentes

### Combien de testeurs puis-je avoir ?
Apple fixe les limites de testeurs internes et externes et peut les changer, donc consulte la documentation d'App Store Connect.

### Est-ce que je dois payer ?
Oui, distribuer avec TestFlight demande l'Apple Developer Program.

### TestFlight remplace-t-il l'App Review ?
Non. Il sert à tester. Les versions de production passent toujours par la validation.

## Prochaines étapes

Termine la mise en place avec [le test sur un vrai iPhone](/blogs/how-to-test-ios-apps-on-real-iphone) et suis [le guide complet de publication](/blogs/publish-ios-app-app-store-step-by-step). Montre à tes testeurs comment installer avec un clip fait avec [Subclip](subclip:inline-testflight-demo).
