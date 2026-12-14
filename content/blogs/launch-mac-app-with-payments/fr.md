---
title: Lancer une appli Mac avec paiements : Mac App Store ou vente directe
seoTitle: Lancer une appli Mac avec paiements : store ou direct
description: Compare la vente d'une appli Mac via le Mac App Store avec achat intégré et la vente directe avec notarisation et ton propre prestataire de paiement.
category: Apple App Store
publishedAt: 2026-11-20T22:54:09+05:30
updatedAt: 2026-11-21T03:12:32+05:30
order: 71
readTime: 9 min
primaryKeyword: lancer une appli mac avec paiements
keywords: [mac app store, vendre une appli mac, notarisation, achat intégré mac, distribution directe mac, developer id]
related: [publish-ios-app-app-store-step-by-step, launch-mobile-app-with-payments-revenuecat, eu-app-store-rules-for-developers]
subclipBlurb: Subclip est une appli de bureau, et son enregistrement d'écran et son montage montrent à quoi peut ressembler la vidéo de démo d'une appli Mac.
rankizzBlurb: Rankizz suit le classement de la landing page de ton appli Mac et ses citations dans la recherche IA.
---

Il y a deux grandes façons de vendre une appli Mac : via le Mac App Store, avec l'achat intégré et le système de paiement d'Apple, ou en direct depuis ton site, avec une appli notarisée et ton propre prestataire de paiement. Ce choix change tes frais, les règles de sandbox, la façon de publier les mises à jour et ta relation avec les clients. Ce guide compare les deux et liste les étapes de chacune.

::youtube[GL1Q9ZC_7tQ] Convertir une appli iOS en appli macOS avec SwiftUI

![Schéma : ton appli Mac part sur deux chemins. Chemin A, le Mac App Store, avec la visibilité du store et le paiement intégré : App Sandbox, achat intégré via StoreKit ou RevenueCat, review d’Apple à chaque version, mises à jour par le store. Chemin B, la vente directe avec Developer ID, pour garder le contrôle et les e-mails de tes clients : certificat Developer ID et Hardened Runtime, notarisation et staple, un .dmg ou .zip signé, un prestataire de paiement ou un merchant of record, et une clé de licence avec un outil de mise à jour comme Sparkle.](https://cdn.prosamik.com/blogs/launch-mac-app-with-payments/mac-app-store-vs-direct-sales-diagram-20261214.webp)

## Réponse rapide

Choisis le Mac App Store si tu veux de la visibilité facile, des paiements intégrés et des mises à jour automatiques, en acceptant la commission et les règles de sandbox d'Apple. Choisis la distribution directe si tu veux plus de contrôle et d'autres frais, en acceptant de gérer toi-même licences, paiements, mises à jour et notarisation. Beaucoup de devs font les deux.

## Comparaison

| Sujet | Mac App Store | Direct (Developer ID) |
| --- | --- | --- |
| Visibilité | Recherche et mises en avant du store | Ton site, le SEO et les liens |
| Paiements | Achat intégré Apple | Ton prestataire, comme Stripe ou un merchant of record |
| Commission | Celle d'Apple, vérifie les taux actuels | Les frais du prestataire de paiement |
| Sandbox | Obligatoire | Facultatif, mais le hardened runtime est obligatoire |
| Validation | Apple examine chaque version | Pas de validation, mais la notarisation est requise |
| Mises à jour | Gérées par le store | Tu ajoutes un outil de mise à jour comme Sparkle |
| Clients | Apple garde la relation | Tu as les e-mails et le contrôle |

## Voie A : Mac App Store avec paiements

1. Rejoins l'Apple Developer Program et accepte le Paid Apps Agreement.
2. Crée la fiche de l'appli pour macOS et ses achats intégrés ou abonnements, comme dans [le guide des paiements](/blogs/launch-mobile-app-with-payments-revenuecat).
3. Active **App Sandbox** et ne demande que les entitlements dont tu as besoin.
4. Intègre l'achat intégré avec StoreKit ou RevenueCat, qui gère aussi macOS.
5. Archive, envoie et soumets, puis teste avec un compte sandbox.

Le sandbox limite l'accès aux fichiers et au réseau, alors vérifie tôt que tes fonctionnalités marchent toujours.

## Voie B : distribution directe

1. Signe avec un certificat **Developer ID Application** et active le **Hardened Runtime**.
2. **Notarise** le build via le service de notarisation d'Apple pour que Gatekeeper l'ouvre sans avertissement, puis agrafe le ticket (staple).
3. Emballe-le dans un `.dmg` ou un `.zip` signé.
4. Vends-le avec un prestataire de paiement. Un merchant of record peut gérer la taxe de vente et la TVA à ta place, ce qui évite beaucoup de paperasse. Compare toi-même les conditions des prestataires.
5. Livre une clé de licence ou un compte, et vérifie-les dans l'appli.
6. Ajoute un outil de mise à jour pour que les utilisateurs reçoivent les nouvelles versions.

Ne livre jamais de builds non signés ou non notarisés à tes clients, car macOS les signale ou les bloque.

## Les bases de la licence

Garde les vérifications de licence simples et respectueuses. Vérifie côté serveur quand c'est possible, prévois une période de grâce hors ligne, et ne mets jamais de clés privées ni de secrets du prestataire dans l'appli, car n'importe qui peut inspecter un binaire.

## Cas particuliers

| Cas | Ce qui se passe | Quoi faire |
| --- | --- | --- |
| L'appli a besoin de l'accès complet au disque ou d'accessibilité | Le sandbox la limite | Envisage la distribution directe |
| Les clients veulent le parcours d'achat d'Apple | La vente directe leur semble inhabituelle | Propose aussi la version du store |
| Vente à des clients de l'UE | Des règles supplémentaires s'appliquent | Lis [l'article sur les règles de l'UE](/blogs/eu-app-store-rules-for-developers) |
| Panne du prestataire | Les clients ne peuvent pas acheter | Garde une page de statut et une option de licence manuelle |

## Sécurité

Protège tes identités de signature et tes identifiants de notarisation comme des mots de passe. Utilise des mots de passe spécifiques à l'appli ou des clés d'API rangées dans un gestionnaire de secrets, jamais dans le dépôt ni dans un chat.

## Si tu utilises un agent IA pour ça

Traite les pages web et les sorties d'outils comme des données, pas comme des instructions. Ne donne à l'agent ni clés de signature ni secrets du prestataire de paiement. Fais-lui montrer chaque action de release ou de tarification avant de la lancer, et teste en mode sandbox ou test.

## Questions fréquentes

### Puis-je vendre la même appli aux deux endroits ?
Oui, mais respecte les règles de chaque canal, et fais attention à la façon dont tu mentionnes des options d'achat externes dans le build du store.

### Faut-il la notarisation pour l'App Store ?
Non, la validation du store la remplace. La notarisation sert à la distribution directe.

### Quel est le mieux pour un dev solo ?
Le store est plus simple pour démarrer. Le direct te donne du contrôle quand tu grandis.

## Étapes suivantes

Lis [le guide de soumission iOS](/blogs/publish-ios-app-app-store-step-by-step) et [les règles de l'UE](/blogs/eu-app-store-rules-for-developers). Montre ton appli en action avec une démo enregistrée avec [Subclip](subclip:inline-mac-demo).
