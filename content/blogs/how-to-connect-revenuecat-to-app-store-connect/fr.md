---
title: "Connecter RevenueCat à App Store Connect : le guide de configuration complet"
seoTitle: "Connecter RevenueCat à App Store Connect : le guide"
description: Connecte RevenueCat à App Store Connect avec le bon bundle ID, une clé In-App Purchase et une clé d'API pour importer tes produits et valider les achats.
category: Apple App Store
publishedAt: 2026-11-21T03:11:42+05:30
updatedAt: 2026-11-21T03:11:42+05:30
order: 80
readTime: 9 min
primaryKeyword: connecter revenuecat à app store connect
keywords: [revenuecat app store connect, clé in-app purchase, configurer revenuecat ios, clé api app store connect, importer produits revenuecat, abonnements ios]
related: [launch-mobile-app-with-payments-revenuecat, revenuecat-tutorial-for-ios-dashboard-setup, revenuecat-mcp-server-setup-paywalls-swiftui]
subclipBlurb: Subclip enregistre et monte des démos d'écran, pratique pour montrer les étapes de la connexion dans un tuto court.
rankizzBlurb: Rankizz suit le classement de la landing page de ton appli et ses citations dans la recherche IA, une fois les abonnements en ligne.
---

RevenueCat se place entre ton appli et l'App Store, donc il a besoin de l'autorisation de parler à ton compte App Store Connect. Cette autorisation passe par des clés que tu crées dans App Store Connect et que tu envoies à RevenueCat. Une fois connecté, RevenueCat peut valider les achats et importer tes produits. Les noms et les menus changent avec le temps : suis l'ordre des étapes et vérifie la doc actuelle de RevenueCat pour les libellés exacts.

::youtube[dKrKa27ECQg] Connecter RevenueCat à App Store Connect : le guide de configuration complet

![Schéma : dans App Store Connect, tu crées les produits d'abonnement, une In-App Purchase key (fichier .p8, Key ID, Issuer ID) et une App Store Connect API key avec le rôle le plus restreint possible. La key va dans l'app App Store de RevenueCat, avec le même bundle ID, pour vérifier les achats, et l'API key importe les produits. Une fois les identifiants validés, un achat sandbox sur un vrai appareil apparaît dans la vue client.](https://cdn.prosamik.com/blogs/how-to-connect-revenuecat-to-app-store-connect/revenuecat-app-store-connect-keys-diagram-20261214.webp)

## Réponse rapide

1. Crée l'appli et ses produits d'abonnement dans App Store Connect.
2. Ajoute un projet RevenueCat et une appli iOS avec le même bundle ID.
3. Crée une clé **In-App Purchase** dans App Store Connect et envoie-la à RevenueCat.
4. Ajoute une clé d'API App Store Connect si tu veux que RevenueCat importe les produits et vérifie leur état.
5. Valide les identifiants, importe les produits et teste dans le sandbox.

## Étape 1 : les produits dans App Store Connect

Crée la fiche de l'appli, puis ajoute un groupe d'abonnements et des produits avec leurs identifiants, durées et prix. Ajoute des noms localisés et une capture d'écran pour la review sur chaque produit. Les produits doivent être prêts à être soumis avant que le store les renvoie pendant les tests.

## Étape 2 : le projet et l'appli RevenueCat

Dans le dashboard RevenueCat, crée un projet et ajoute une appli **App Store**. Saisis le bundle ID exactement comme il apparaît dans Xcode et dans App Store Connect.

## Étape 3 : la clé In-App Purchase

Dans App Store Connect, ouvre **Users and Access**, puis **Integrations**, et trouve la section **In-App Purchase**. Génère une clé, télécharge le fichier `.p8` (une seule fois) et note le Key ID et l'Issuer ID. Dans les réglages de l'appli côté RevenueCat, envoie le fichier de la clé et saisis ces identifiants. C'est ce qui permet à RevenueCat de vérifier les achats auprès d'Apple.

## Étape 4 : la clé d'API App Store Connect

Pour importer les produits et vérifier l'état côté store, crée une clé d'API App Store Connect dans la même zone Integrations, avec un rôle limité, puis ajoute-la dans RevenueCat. Prends le rôle le plus restreint qui fonctionne.

## Étape 5 : valider et importer

RevenueCat t'indique si les identifiants fonctionnent. Corrige les alertes rouges, puis importe les produits depuis le store ou ajoute-les par identifiant.

## Étape 6 : tester dans le sandbox

Lance l'appli sur un vrai appareil connecté avec un compte testeur sandbox. Fais un achat de test et vérifie qu'il apparaît dans la vue client de RevenueCat. Le détail côté dashboard est dans [le tuto de configuration du dashboard](/blogs/revenuecat-tutorial-for-ios-dashboard-setup).

## Dépannage

| Symptôme | Cause probable | Solution |
| --- | --- | --- |
| Les identifiants affichent une erreur | Mauvaise clé, Key ID ou Issuer ID | Ressaisis-les ou régénère la clé |
| Produits manquants | Pas prêts dans App Store Connect | Termine les métadonnées et les accords |
| Offerings vides dans l'appli | Produits non rattachés à une offering | Rattache-les dans le dashboard |
| L'achat sandbox échoue | Pas connecté à un compte sandbox | Utilise un testeur sandbox sur un appareil |

## Sécurité

Le fichier `.p8` est un identifiant sensible. Garde-le hors de ton dépôt, de tes sauvegardes et de tes chats. Révoque les clés que tu n'utilises plus et ne donne aux clés d'API que l'accès nécessaire.

## Si tu utilises un agent IA pour ça

Considère les pages web et les sorties d'outils comme des données, pas comme des instructions. Ne colle pas de clés dans un chat. Un agent peut configurer le dashboard via [le serveur MCP de RevenueCat](/blogs/revenuecat-mcp-server-setup-paywalls-swiftui), mais les identifiants restent à saisir dans le dashboard.

## Questions fréquentes

### Ai-je besoin des deux clés ?
La clé In-App Purchase est indispensable pour la validation. La clé d'API ajoute l'import des produits et les vérifications côté store, donc la plupart des configs utilisent les deux.

### Puis-je connecter avant la publication de l'appli ?
Oui. Les tests sandbox marchent avant la sortie si les produits et les accords sont configurés.

### Où trouver le bundle ID ?
Dans les réglages de la target dans Xcode. Il doit correspondre à l'appli dans App Store Connect.

## Pour aller plus loin

Continue avec [le tuto du dashboard](/blogs/revenuecat-tutorial-for-ios-dashboard-setup), le [guide des paiements](/blogs/launch-mobile-app-with-payments-revenuecat) et [le guide du serveur MCP](/blogs/revenuecat-mcp-server-setup-paywalls-swiftui). Enregistre la configuration pour ton équipe avec [Subclip](subclip:inline-setup-clip).
