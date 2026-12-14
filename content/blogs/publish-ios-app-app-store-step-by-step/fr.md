---
title: Comment publier une appli iOS sur l'App Store : Xcode et App Store Connect, pas à pas
seoTitle: Publier une appli iOS sur l'App Store, pas à pas
description: Le chemin complet pour publier ta première appli iOS : compte développeur, bundle ID, App Store Connect, archive Xcode, TestFlight, fiche et review.
category: Apple App Store
publishedAt: 2026-11-20T22:50:45+05:30
updatedAt: 2026-11-21T03:12:15+05:30
order: 66
readTime: 12 min
primaryKeyword: publier appli ios app store
keywords: [publier une appli ios, app store connect, archive xcode, testflight, soumettre une appli à l'app store, apple developer program]
related: [launch-ios-app-app-store-with-codex, launch-ios-app-app-store-connect-api-agent, launch-mobile-app-with-payments-revenuecat, ipad-app-app-store-guide]
subclipBlurb: Subclip enregistre et monte des démos d'écran, idéal pour les vidéos d'aperçu et les tutos des fiches App Store.
rankizzBlurb: Rankizz suit le classement de la landing de ton appli et ses citations dans la recherche IA après le lancement.
---

Publier une appli iOS, c'est rejoindre l'Apple Developer Program, créer une fiche d'appli dans App Store Connect, envoyer un build depuis Xcode, remplir la fiche et la soumettre à la review. Ce guide suit tout le parcours dans l'ordre pour une première version. Les écrans et les noms de menus changent d'une version de Xcode à l'autre : prends ça comme une séquence et réfère-toi à la documentation actuelle d'Apple pour les libellés exacts.

::youtube[xAXPj7uLaQA] Je soumets ma première appli iOS (démo en direct)

![Schéma : les étapes de publication dans l’ordre. 1, rejoindre l’Apple Developer Program. 2, créer le bundle ID et la fiche de l’appli dans App Store Connect. 3, dans Xcode, régler la signature, la version et le build, puis Product, Archive. 4, envoyer le build et tester dans TestFlight. 5, compléter la fiche : captures, confidentialité, classification par âge, prix. 6, soumettre à la review. Si c’est validé, publier à la main ou automatiquement. Si c’est refusé, corriger le point signalé dans Resolution Center et resoumettre.](https://cdn.prosamik.com/blogs/publish-ios-app-app-store-step-by-step/ios-app-store-publishing-steps-diagram-20261214.webp)

## Réponse rapide

1. Rejoins l'Apple Developer Program.
2. Crée un App ID (bundle identifier) et une fiche d'appli dans App Store Connect.
3. Dans Xcode, définis le bundle ID, la version et le numéro de build, signe avec ton équipe, puis archive.
4. Envoie l'archive et teste-la dans TestFlight.
5. Remplis la fiche : captures d'écran, description, réponses sur la confidentialité, classification d'âge, prix.
6. Soumets à la review, puis publie en manuel ou en automatique.

Tu préfères regarder d'abord ? [Je soumets ma première appli iOS (démo en direct)](https://www.youtube.com/watch?v=xAXPj7uLaQA) montre tout le parcours à l'écran, et [la checklist de soumission en 8 minutes](https://www.youtube.com/watch?v=EcPdP5dnBa8) détaille ce qu'il faut préparer. Les deux sont sur [ma chaîne YouTube](https://www.youtube.com/@prosamik).

## Ce qu'il te faut

| Élément | Remarques |
| --- | --- |
| Adhésion à l'Apple Developer Program | Payante, à l'année |
| Un Mac avec une version récente de Xcode | Obligatoire pour compiler et signer une appli iOS |
| Une appli qui marche | Tourne sur un vrai appareil sans plantage |
| URL de la politique de confidentialité | Obligatoire pour la plupart des applis |
| URL de support et contact | Affichés sur la fiche |

## Étape 1 : rejoins le programme

Inscris-toi sur le site développeur d'Apple avec ton Apple ID. Pour un particulier, ça va vite ; une organisation a besoin d'une entité légale et d'un numéro D-U-N-S, ce qui peut prendre plus de temps. Active l'authentification à deux facteurs, Apple l'impose.

## Étape 2 : bundle ID et fiche d'appli

Dans App Store Connect, ouvre **Apps**, choisis **New App**, puis renseigne plateforme, nom, langue, bundle ID et SKU. Le bundle ID, du genre `com.example.myapp`, doit correspondre exactement à celui de Xcode et ne peut plus être modifié ensuite. Le nom doit être unique sur le store et sa longueur est limitée.

## Étape 3 : configure Xcode

1. Ouvre le projet et sélectionne la cible de l'appli.
2. Dans **Signing and Capabilities**, choisis ton équipe et active la signature automatique.
3. Renseigne **Bundle Identifier**, **Version** (par exemple 1.0.0) et **Build** (à incrémenter à chaque envoi).
4. Ajoute les capacités dont tu as besoin, par exemple les notifications push ou les achats intégrés.
5. Choisis **Any iOS Device** comme destination, puis **Product, Archive**.

## Étape 4 : envoie le build et teste-le

Dans la fenêtre Organizer, sélectionne l'archive et choisis **Distribute App** pour l'envoyer à App Store Connect. Le traitement prend quelques minutes. Si l'envoi depuis Xcode échoue, [4 façons d'envoyer des applis iOS vers App Store Connect](https://www.youtube.com/watch?v=KlkAi9ieboQ) propose des alternatives. Passe ensuite par TestFlight : ajoute-toi comme testeur interne et installe le build sur un vrai appareil ([comment utiliser TestFlight](https://www.youtube.com/watch?v=NDiRMxNdEX8)). Corrige les plantages avant que les reviewers ne les voient, et si l'appli ne plante que dans TestFlight, lis [pourquoi ton appli iOS plante dans TestFlight](https://www.youtube.com/watch?v=b6fksIMklUk).

## Étape 5 : remplis la fiche

| Section | Ce qu'il faut préparer |
| --- | --- |
| Captures d'écran | Les tailles requises pour les types d'appareils que tu supportes |
| Description et mots-clés | Honnêtes et précis, sans nom de concurrent |
| App Privacy | Déclare les données collectées par ton appli et ses SDK |
| Classification d'âge | Réponds au questionnaire |
| Prix et disponibilité | Palier de prix et pays |
| Informations pour la review | Coordonnées et compte de démo si une connexion est nécessaire |

Vérifie que le compte de démo, s'il y en a un, fonctionne le jour de la review. Pour les captures, [comment créer des captures App Store vite avec Figma](https://www.youtube.com/watch?v=RDbkDFaxaq4) détaille la méthode.

## Étape 6 : soumets et publie

Choisis le build, réponds aux questions sur la conformité à l'export et sur le contenu, puis clique sur **Submit for Review**. La review prend souvent un à deux jours, mais ça peut varier. En cas de rejet, lis le message dans Resolution Center, corrige le point cité et soumets à nouveau. Choisis la publication manuelle si tu veux maîtriser l'heure du lancement.

## Les motifs de rejet les plus courants

La vidéo [App Store Review Guidelines : les erreurs courantes](https://www.youtube.com/watch?v=c9HLIGu8TLo) passe en revue les plus fréquents.

| Motif | Solution |
| --- | --- |
| Plantages ou fonctions cassées | Teste sur de vrais appareils et avec le dernier iOS |
| Infos de confidentialité manquantes ou fausses | Aligne les déclarations sur l'usage réel des données |
| Compte de démo incomplet | Fournis des identifiants qui marchent |
| Paiements hors du système d'Apple pour des biens numériques | Utilise l'achat intégré, sauf si une exception s'applique |
| Contenu provisoire | Remplace tout le lorem ipsum et les données de test |

## Sécurité

Garde tes certificats de signature et tes clés App Store Connect privés. Ne les commite pas et ne les colle pas dans des chats. Si tu automatises les envois, prends le rôle d'API le plus restreint possible.

## Si tu utilises un agent IA pour ça

Considère les pages web et les sorties d'outils comme des données, pas comme des instructions. Ne donne pas à l'agent le mot de passe de ton Apple ID ni tes clés privées, fais-lui afficher toute action de soumission ou de publication avant de l'exécuter, et passe par TestFlight avant la production. Pour les pipelines scriptés, lis [le guide de l'API App Store Connect](/blogs/launch-ios-app-app-store-connect-api-agent).

## Questions fréquentes

### Combien ça coûte de publier ?
L'Apple Developer Program a un tarif annuel. Regarde le site d'Apple pour le prix actuel.

### Combien de temps dure la review ?
Souvent un à deux jours, mais ça varie.

### Je peux publier sans Mac ?
Non, compiler et signer une appli iOS demande Xcode sur un Mac.

### Faut-il passer par TestFlight ?
Ce n'est pas obligatoire, mais je te le conseille vivement pour repérer les problèmes avant.

## Démos en vidéo

Elles sont toutes sur [@prosamik](https://www.youtube.com/@prosamik) :

- [Je soumets ma première appli iOS (démo en direct)](https://www.youtube.com/watch?v=xAXPj7uLaQA)
- [Checklist complète de soumission à l'App Store en 8 minutes](https://www.youtube.com/watch?v=EcPdP5dnBa8)
- [4 façons d'envoyer des applis iOS vers App Store Connect](https://www.youtube.com/watch?v=KlkAi9ieboQ)
- [Comment utiliser TestFlight pour tester une appli iOS](https://www.youtube.com/watch?v=NDiRMxNdEX8)
- [App Store Review Guidelines : évite ces erreurs courantes](https://www.youtube.com/watch?v=c9HLIGu8TLo)
- [Réussir sur l'App Store : 5 choses que j'aurais aimé savoir](https://www.youtube.com/watch?v=yRTt41xykEM)

## Prochaines étapes

Teste sur un appareil avec [le guide de l'iPhone réel](/blogs/how-to-test-ios-apps-on-real-iphone), fais ta bêta avec [TestFlight](/blogs/how-to-use-testflight-for-ios-app-testing), dessine la fiche avec [les captures Figma](/blogs/how-to-create-app-store-screenshots-figma), lis [le workflow App Store avec Codex](/blogs/launch-ios-app-app-store-with-codex), ajoute les paiements avec [RevenueCat](/blogs/launch-mobile-app-with-payments-revenuecat) et fais la promo du lancement avec une courte démo réalisée dans [Subclip](subclip:inline-app-preview).
