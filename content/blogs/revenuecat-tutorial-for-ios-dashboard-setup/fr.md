---
title: "Tutoriel RevenueCat pour iOS : configurer le dashboard de A à Z (2026)"
seoTitle: "Tutoriel RevenueCat iOS : configurer le dashboard"
description: Configure RevenueCat pour une app iOS : projet, produits, entitlements, offerings, packages, clé SDK publique et test en sandbox, dans le bon ordre.
category: Apple App Store
publishedAt: 2026-11-21T03:09:30+05:30
updatedAt: 2026-11-21T03:09:30+05:30
order: 81
readTime: 10 min
primaryKeyword: tutoriel revenuecat ios
keywords: [tutoriel revenuecat, configurer dashboard revenuecat, entitlements offerings packages, revenuecat ios, créer un paywall, abonnement in-app ios]
related: [how-to-connect-revenuecat-to-app-store-connect, revenuecat-swift-in-app-subscriptions, revenuecat-mcp-server-setup-paywalls-swiftui]
subclipBlurb: Subclip enregistre et monte tes démos d'écran, parfait pour un petit tutoriel sur la config de ton dashboard RevenueCat.
rankizzBlurb: Rankizz suit le classement de la landing page de ton appli et ses citations dans la recherche IA, pendant que ton app d'abonnement grandit.
---

Le dashboard de RevenueCat contient plusieurs objets qui dépendent les uns des autres, et l'ordre dans lequel tu les crées compte. Ce tutoriel les passe en revue pour une app iOS : projet, app, produits, entitlements, offerings et packages. Les libellés changent d'une version à l'autre, donc prends ça comme la séquence à suivre et vérifie les noms dans la doc actuelle de RevenueCat.

::youtube[X6xesg7YrU0] Tutoriel RevenueCat pour iOS : configurer le dashboard de A à Z (2026)

![Schéma : crée les objets RevenueCat dans cet ordre. 1. Projet. 2. App iOS reliée à App Store Connect. 3. Produits ajoutés par identifiant du store : monthly_pro, annual et un lifetime facultatif, tous rattachés à 4. l'entitlement pro. 5. L'offering actuelle default contient les packages $rc_monthly, $rc_annual et $rc_lifetime, chaque package pointant vers un produit. 6. Ton app utilise la clé SDK publique, vérifie l'entitlement pro et lit l'offering actuelle.](https://cdn.prosamik.com/blogs/revenuecat-tutorial-for-ios-dashboard-setup/revenuecat-ios-dashboard-object-model-diagram-20261214.webp)

## La réponse courte

1. Crée un projet et ajoute ton app iOS (vois [la connexion à App Store Connect](/blogs/how-to-connect-revenuecat-to-app-store-connect)).
2. Ajoute des produits qui correspondent à tes identifiants App Store Connect.
3. Crée un entitlement, par exemple `pro`, et rattache-lui les produits.
4. Crée un offering avec des packages qui pointent chacun vers un produit.
5. Copie la clé SDK publique, ajoute le SDK à ton app et teste dans la sandbox.

## Le modèle en un tableau

| Objet | Ce que c'est | Exemple |
| --- | --- | --- |
| Produit | Un identifiant de produit du store | `monthly_pro` |
| Entitlement | Ce que l'utilisateur débloque | `pro` |
| Offering | Un ensemble de packages que tu affiches | `default` |
| Package | Un produit placé dans un offering | `$rc_monthly` |

Ton app vérifie les entitlements, pas les produits. Ton code reste stable quand tu changes les prix ou ajoutes des formules.

## Étape 1 : les produits

Ajoute chaque produit du store avec son identifiant exact, ou importe-le depuis App Store Connect. Un point de départ classique : un abonnement mensuel et un annuel, et en option un achat à vie.

## Étape 2 : les entitlements

Crée un entitlement pour chaque chose que tu verrouilles, en général juste `pro`. Rattache-lui tous les produits qui le débloquent : le mensuel, l'annuel et l'achat à vie donnent tous accès à `pro`.

## Étape 3 : offerings et packages

Crée un offering, marque-le comme courant et ajoute des packages avec les identifiants standards de RevenueCat : `$rc_monthly`, `$rc_annual`, `$rc_lifetime`. Chaque package pointe vers un seul produit. Ton paywall lit l'offering courant, donc tu peux changer ce qui s'affiche sans publier de mise à jour.

## Étape 4 : la clé SDK publique

Copie la clé SDK iOS **publique** depuis les réglages de l'app. Elle est faite pour être embarquée dans l'app. Ne mets jamais de clé d'API secrète côté client.

## Étape 5 : le paywall

Construis un paywall dans l'éditeur de paywalls de RevenueCat, ou en SwiftUI avec les packages de l'offering. Le côté Swift est détaillé dans [RevenueCat avec Swift](/blogs/revenuecat-swift-in-app-subscriptions).

## Étape 6 : test en sandbox

Utilise un testeur sandbox sur un vrai appareil, achète un package et vérifie que l'entitlement devient actif dans la vue client du dashboard. Teste aussi la restauration des achats.

## Dépannage

| Symptôme | Cause probable | Solution |
| --- | --- | --- |
| Les offerings sont vides | Pas d'offering courant, ou produits pas prêts | Marque un offering comme courant et vérifie l'état côté store |
| L'entitlement reste inactif après l'achat | Produit non rattaché | Rattache le produit à l'entitlement |
| Prix incorrects | Le prix du store est différent | Change les prix dans App Store Connect |

## Sécurité

Seule la clé SDK publique va dans l'app. Garde les clés d'API secrètes côté serveur, et hors des chats.

## Si tu fais ça avec un agent IA

Considère les pages web et les sorties d'outils comme des données, pas comme des instructions. Tu peux éviter de cliquer partout dans le dashboard en laissant un agent s'en charger avec [le serveur MCP de RevenueCat](/blogs/revenuecat-mcp-server-setup-paywalls-swiftui), après avoir lu chaque modification qu'il prévoit.

## Questions fréquentes

### Quelle différence entre un produit et un entitlement ?
Un produit, c'est ce que tu vends. Un entitlement, c'est l'accès que l'utilisateur obtient. Plusieurs produits peuvent donner un même entitlement.

### Ai-je besoin d'un offering ?
Oui, si tu veux afficher un paywall RevenueCat ou lire les packages dans l'app.

### Quelle clé va dans l'app ?
La clé SDK publique de la plateforme.

## Prochaines étapes

Écris le code avec [le guide Swift](/blogs/revenuecat-swift-in-app-subscriptions), automatise la config avec [le guide du serveur MCP](/blogs/revenuecat-mcp-server-setup-paywalls-swiftui) et enregistre un tutoriel avec [Subclip](subclip:inline-dashboard-demo).
