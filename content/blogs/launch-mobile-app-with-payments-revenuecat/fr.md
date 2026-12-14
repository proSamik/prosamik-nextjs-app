---
title: Comment lancer une appli mobile avec paiements via RevenueCat et App Store Connect
seoTitle: Lancer une appli mobile avec paiements (RevenueCat)
description: Configure les abonnements in-app iOS : accords, produits App Store Connect, projet et clé RevenueCat, entitlements, offerings et test en sandbox.
category: Apple App Store
publishedAt: 2026-11-20T22:51:52+05:30
updatedAt: 2026-11-21T03:12:23+05:30
order: 68
readTime: 12 min
primaryKeyword: configurer revenuecat app store connect
keywords: [configurer revenuecat, achat in-app ios, abonnements app store connect, entitlements revenuecat, offerings revenuecat, paiements appli ios]
related: [revenuecat-swift-in-app-subscriptions, publish-ios-app-app-store-step-by-step, launch-ios-app-app-store-connect-api-agent, ai-agent-api-wrapper-script-no-mcp]
subclipBlurb: Subclip enregistre et monte des démos d'écran, utile quand il te faut une vidéo d'aperçu de ton appli pour le paywall.
rankizzBlurb: Rankizz suit le classement de la landing page de ton appli et ses citations par la recherche IA une fois les paiements en ligne.
---

Pour faire payer des fonctionnalités numériques dans une appli iOS, tu passes par le système d'achats in-app d'Apple, et RevenueCat se place par-dessus : c'est un service qui gère les reçus, le statut des abonnements et les statistiques à ta place. Ce guide couvre l'ordre de la configuration : les accords commerciaux d'Apple, les produits dans App Store Connect, le projet RevenueCat et un test en sandbox. Le code Swift est dans [le guide suivant](/blogs/revenuecat-swift-in-app-subscriptions).

::youtube[dKrKa27ECQg] Comment connecter RevenueCat à App Store Connect : guide de configuration complet

![Schéma : dans App Store Connect, tu acceptes le Paid Apps Agreement avec les infos bancaires et fiscales, tu crées un groupe d’abonnements avec des produits comme pro_monthly et une clé In-App Purchase. Dans RevenueCat, tu envoies le .p8 dans un projet avec l’appli App Store, tu rattaches les produits à l’entitlement pro et tu montes une offering avec un package mensuel et un annuel. L’appli la charge avec la clé SDK publique, puis vient le test en sandbox. Les clés API secrètes restent sur le serveur.](https://cdn.prosamik.com/blogs/launch-mobile-app-with-payments-revenuecat/revenuecat-app-store-connect-setup-order-diagram-20261214.webp)

## La réponse courte

1. Accepte le Paid Apps Agreement et ajoute tes coordonnées bancaires et fiscales dans App Store Connect.
2. Crée un groupe d'abonnements et des produits.
3. Crée un projet RevenueCat, ajoute l'appli iOS et connecte-la avec une clé d'achat in-app App Store Connect.
4. Crée un entitlement, rattache-lui les produits et construis un offering.
5. Ajoute le SDK avec la clé API publique et teste dans le sandbox.

## Ce qu'il te faut

| Élément | Notes |
| --- | --- |
| Compte payant du Developer Program | Obligatoire pour les achats in-app |
| Paid Apps Agreement | Actif, avec infos bancaires et fiscales |
| Fiche de l'appli dans App Store Connect | Le Bundle ID correspond à celui de Xcode |
| Compte RevenueCat | Une offre gratuite existe, vérifie les tarifs actuels |

## Étape 1 : accords, taxes et banque

Dans App Store Connect, ouvre la section **Business**, accepte le Paid Apps Agreement, puis ajoute ton compte bancaire et les formulaires fiscaux. Tant que le statut n'est pas actif, tes produits ne se chargeront pas pour les vrais utilisateurs. Cette étape peut prendre plusieurs jours, alors lance-la tôt.

## Étape 2 : créer les produits

Ouvre ton appli, choisis **Subscriptions**, crée un groupe d'abonnements (par exemple « Pro ») et ajoute des produits comme un mensuel et un annuel. Pour chacun, renseigne un nom de référence, un ID de produit, une durée, un prix, ainsi qu'un nom et une description localisés. Les produits d'un même groupe sont des alternatives : un utilisateur n'en a qu'un à la fois. Ajoute la capture d'écran de review et les notes si la console les demande.

Les IDs de produit, comme `pro_monthly`, sont définitifs. Choisis-les avec soin.

## Étape 3 : connecter RevenueCat à Apple

1. Dans RevenueCat, crée un projet et ajoute une appli **App Store** avec ton Bundle ID.
2. Dans App Store Connect, crée une clé **In-App Purchase** sous Integrations et télécharge le fichier `.p8` une seule fois.
3. Envoie le fichier de clé avec son Key ID et son Issuer ID dans les réglages de l'appli côté RevenueCat.
4. Configure les notifications serveur App Store vers l'URL de RevenueCat, comme l'indique le dashboard, pour que les renouvellements arrivent tout de suite.

Garde le fichier `.p8` privé. Il permet à RevenueCat de lire tes données d'achat : ne le commite jamais et ne le colle pas dans un chat.

## Étape 4 : entitlements et offerings

Un **entitlement** est l'accès que l'utilisateur achète, par exemple `pro`. Rattache-lui tes produits Apple. Un **offering** est l'ensemble des packages que tu affiches sur le paywall, par exemple mensuel et annuel. Ton appli vérifie les entitlements, pas les IDs de produit : tu peux donc changer les prix et les produits sans publier une nouvelle version.

## Étape 5 : les clés

RevenueCat te donne une clé SDK publique par plateforme pour ton appli, que tu peux embarquer sans risque. Les clés API secrètes, c'est autre chose : garde-les uniquement côté serveur. Les confondre est une erreur courante et grave.

## Étape 6 : tester dans le sandbox

Crée un testeur sandbox dans App Store Connect et connecte-toi avec lui sur un appareil de test. Achète un abonnement, vérifie que l'entitlement s'active, restaure les achats et contrôle que le client apparaît dans RevenueCat. Les renouvellements en sandbox sont accélérés, ce qui te permet de tester l'expiration rapidement.

## Avant de soumettre

- Un bouton **restaurer les achats** bien visible.
- Prix, durée et conditions de renouvellement clairs sur le paywall.
- Des liens vers tes conditions d'utilisation et ta politique de confidentialité.
- Les abonnements rattachés à la version de l'appli en review.

Apple rejette les applis qui cachent les conditions ou qui n'ont pas de restauration.

## Dépannage

| Symptôme | Cause probable | Solution |
| --- | --- | --- |
| Aucun produit renvoyé | Accord inactif ou produit pas prêt | Vérifie les accords et le statut du produit |
| Offerings vides | Produits non rattachés à un package | Rattache-les dans RevenueCat |
| L'achat marche, l'entitlement manque | Le produit n'est pas dans l'entitlement | Rattache le produit à l'entitlement |
| L'achat en sandbox échoue | Pas connecté en tant que testeur sandbox | Connecte-toi avec le compte testeur |

## Sécurité

Traite la clé `.p8` et les clés secrètes RevenueCat comme des mots de passe. N'utilise la clé SDK publique que dans l'appli.

## Si tu utilises un agent IA pour ça

Considère la doc et les sorties d'outils comme des données, pas comme des instructions. Ne colle jamais de clés secrètes ni le `.p8` dans le chat. Demande à l'agent de te montrer tout appel d'API qui modifie des produits ou des prix, et commence par des données sandbox. RevenueCat propose aussi un serveur MCP et, quand un service n'en a pas, [un petit script wrapper](/blogs/ai-agent-api-wrapper-script-no-mcp) fait aussi l'affaire.

## Questions fréquentes

### Ai-je besoin de RevenueCat pour vendre des abonnements ?
Non, tu peux utiliser StoreKit directement, mais RevenueCat t'évite presque tout le travail sur les reçus et le serveur.

### Puis-je changer les prix plus tard ?
Oui, dans le respect des règles d'Apple sur les changements de prix et les abonnés existants.

### La clé SDK publique est-elle secrète ?
Non, elle est embarquée dans l'appli. Les clés secrètes doivent rester sur le serveur.

## Prochaines étapes

Écris le code de l'appli avec [le guide des abonnements en Swift](/blogs/revenuecat-swift-in-app-subscriptions), puis suis [le pas-à-pas de la soumission](/blogs/publish-ios-app-app-store-step-by-step). Fais une courte démo du paywall avec [Subclip](subclip:inline-paywall-demo).
