---
title: Hostinger ou Hetzner VPS pour héberger Next.js avec Coolify
seoTitle: Hostinger ou Hetzner VPS : lequel pour Coolify ?
description: Hostinger ou Hetzner VPS pour Coolify et Next.js : tarifs, emplacements, sauvegardes, pare-feu, et pourquoi commencer ton premier VPS chez Hetzner.
category: Deployment
publishedAt: 2026-11-18T21:48:02+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 29
readTime: 11 min
primaryKeyword: hostinger vs hetzner vps
keywords: [hostinger vs hetzner vps, hetzner cloud vs hostinger, vps pour coolify, vps pas cher auto-hébergement, vps pour nextjs]
related: [host-nextjs-on-vps-with-coolify, add-multiple-servers-coolify, basic-linux-vps-commands-self-hosting, cheapest-domain-registrar-for-developers, hetzner-hostinger-vps-coolify-install-checklist]
subclipBlurb: Subclip enregistre et monte tes démos d'écran, pratique pour capturer une visite côte à côte du tableau de bord de chaque hébergeur pour ton équipe.
rankizzBlurb: Rankizz suit le classement de tes pages comparatives et leurs citations dans la recherche IA, ce qui compte pour un contenu « X vs Y » comme celui-ci.
---

Hostinger et Hetzner louent tous les deux des serveurs VPS Linux sur lesquels Coolify tourne. Le choix se joue donc sur la facturation, les emplacements et ce qui est inclus. Hetzner Cloud facture en euros par mois, hors TVA, avec du CPU partagé ou dédié. Hostinger vend des forfaits KVM fixes payés d'avance pour une durée, avec un tarif de renouvellement plus élevé. C'est une comparaison faite à partir des pages publiques des deux hébergeurs, pas un benchmark.

Je n'ai benchmarké aucun des deux pour cet article, donc aucune promesse de vitesse ici. Les prix et les forfaits changent souvent, alors, à novembre 2026, vérifie la page de tarifs de chacun avant d'acheter. Les chiffres ci-dessous sont ceux que les pages affichaient quand je les ai consultées.

![Schéma : un arbre de décision pour un premier VPS. Premier VPS, ou tu apprends encore Coolify ? Oui mène à Hetzner Cloud, au mois et peu coûteux à reconstruire. Non demande si tu as besoin du Brésil, de l'Inde, de l'Indonésie ou de la Malaisie, ce qui mène à Hostinger. Ensuite, un serveur longue durée dont tu connais la RAM, le disque et l'emplacement mène à un plan KVM Hostinger payé d'avance, sinon Hetzner Cloud au mois. Les deux font tourner Coolify.](https://cdn.prosamik.com/blogs/hostinger-vs-hetzner-vps-self-hosting/hostinger-vs-hetzner-vps-decision-diagram-20261214.webp)

## Réponse rapide

Choisis Hetzner Cloud si tu veux une facturation mensuelle en euros, des emplacements aux États-Unis, en Allemagne, en Finlande et à Singapour, et le choix entre CPU partagé ou dédié. Choisis Hostinger si tu veux un forfait KVM fixe avec beaucoup de RAM et de NVMe pour le prix, des sauvegardes hebdomadaires gratuites et une option Coolify dans son sélecteur de stack, et que payer d'avance pour une longue durée ne te gêne pas. Les deux atteignent le minimum de Coolify (2 cœurs de CPU, 2 Go de RAM et 10 Go de disque libre) sur leurs forfaits intermédiaires.

## Environnement

| Élément | Valeur |
| --- | --- |
| Ce qui est comparé | Hetzner Cloud et Hostinger VPS (KVM) |
| Charge de travail | Une app Next.js plus Postgres, gérées par Coolify |
| Source | Les pages publiques de chaque hébergeur, consultées en novembre 2026 |
| Hors sujet | Vrais benchmarks, qualité du support, historique de disponibilité |

## Ce dont Coolify a besoin

La doc d'installation de Coolify indique 2 cœurs de CPU, 2 Go de RAM et 10 Go de disque libre, en amd64 ou arm64, avec un Ubuntu LTS recommandé. Elle précise qu'une machine à 1 cœur et 512 Mo peut le faire tourner, mais que ce n'est pas recommandé. Un build Next.js est gourmand en mémoire, donc un forfait de 4 Go ou plus te laisse de la place pour l'app, la base de données et les builds en même temps. Coolify permet aussi d'ajouter d'autres serveurs plus tard, comme dans [le guide des serveurs multiples](/blogs/add-multiple-servers-coolify).

## Tableau de décision

| Critère | Hetzner Cloud | Hostinger VPS |
| --- | --- | --- |
| Facturation affichée | Au mois, en euros, hors TVA | Équivalent mensuel, payé d'avance pour une durée (24 mois sur la page) |
| Entrée de gamme affichée | Regular Performance à partir de 5.49 EUR/mois ; Cost-Optimized indiqué comme indisponible pour le moment | KVM 1 à partir de 6.49 USD/mois sur 24 mois |
| Forfait intermédiaire affiché | n/a, voir la page de tarifs | KVM 2 : 2 vCPU, 8 Go de RAM, 100 Go NVMe, 8 To de bande passante à 8.79 USD/mois sur la durée |
| Renouvellement | Non précisé sur la page consultée | Renouvelé à un tarif plus élevé (KVM 2 listé à 14.99 USD/mois) |
| Types de CPU | Partagé (Cost-Optimized, Regular Performance) et dédié (General Purpose) | KVM, AMD EPYC |
| Emplacements | Allemagne, Finlande, Singapour, États-Unis | La page de doc liste États-Unis, Brésil, Royaume-Uni, Allemagne, France, Lituanie, Inde, Indonésie, Malaisie |
| Sauvegardes | Non précisé sur les pages consultées | Sauvegardes hebdomadaires gratuites |
| Pare-feu | Non vérifié sur les pages consultées ; regarde la doc de Hetzner | Gestion du pare-feu listée |
| Coolify | Coolify peut provisionner des serveurs Hetzner | Coolify listé comme option de panneau de contrôle ; Coolify peut provisionner des serveurs Hostinger |
| IPv4 | IPv4 primaire à 0.50 EUR/mois hors TVA | Non précisé séparément |
| Garantie | Non précisé sur la page consultée | Garantie satisfait ou remboursé de 30 jours annoncée |

Je n'ai pas pu vérifier, sur les pages consultées, le trafic inclus ni le prix des sauvegardes chez Hetzner. Je les ai donc laissés de côté plutôt que de deviner. Regarde leur page de tarifs pour ces chiffres.

## Ce qui ressort chez Hetzner

La doc de Hetzner décrit deux familles : Shared Resources (Cost-Optimized et Regular Performance) et Dedicated Resources (General Purpose, matériel plus récent). Les instances partagées se répartissent l'accès au CPU entre plusieurs serveurs virtuels. Les instances dédiées ont leurs propres ressources CPU. La page cloud liste des datacenters à Falkenstein, Nuremberg, Helsinki, Hillsboro, Ashburn et Singapour.

La doc précise aussi que les serveurs cloud n'incluent pas d'adresse IP publique, et que les IP primaires IPv4 coûtent 0.50 EUR par mois hors TVA. Garde-le en tête quand tu compares les prix affichés.

Pour un petit site perso, le point de comparaison est en général le Regular Performance partagé. Une app très sollicitée, avec un CPU utilisé en continu, c'est là que les vCPU dédiés commencent à compter, et cette gamme démarre bien plus haut sur la page consultée.

## Ce qui ressort chez Hostinger

La page VPS de Hostinger liste quatre forfaits KVM, de 1 vCPU, 4 Go de RAM et 50 Go NVMe jusqu'à 8 vCPU, 32 Go de RAM et 400 Go NVMe. Chaque forfait inclut AMD EPYC, du stockage NVMe, un réseau de 1 Gbit/s, la gestion du pare-feu, une API publique et un nom de domaine gratuit pendant un an. Les forfaits se paient d'avance, et la page montre une première période à prix réduit puis un tarif de renouvellement plus élevé pour la même durée.

La page indique que réinstaller un VPS dans un autre datacenter supprime définitivement toutes les données, sauvegardes et snapshots compris, alors choisis ton emplacement avant de déployer. Elle annonce aussi une garantie satisfait ou remboursé de 30 jours et dit que la résiliation est possible à tout moment.

Le paiement d'avance change la comparaison. Une durée de 24 mois est un engagement, et le tarif de renouvellement est ce que tu paies après. Compare le tarif de renouvellement, pas seulement le prix de la première période.

## Débutant ou premier VPS ? Commence chez Hetzner

Mon conseil, tiré de l'expérience et pas d'un benchmark : si tu débutes ou si c'est ton premier VPS, commence chez Hetzner. Utilise-le, regarde ce que fait le serveur et apprends de tes erreurs là-bas. Avec une facturation au mois, rater ton premier choix (un emplacement, une taille, une règle de pare-feu cassée) te coûte peu à jeter et à refaire, et c'est le moyen le plus rapide d'apprendre Linux, Docker et Coolify. Associe-le aux commandes de [Commandes Linux de base pour un VPS](/blogs/basic-linux-vps-commands-self-hosting).

Une fois que Coolify tourne sur un VPS, ajouter d'autres serveurs est simple, parce que Coolify les gère en SSH. Ton premier serveur n'a donc pas à être le dernier, comme je le montre dans [Ajouter plusieurs serveurs à Coolify](/blogs/add-multiple-servers-coolify). Pour l'installation pas à pas chez l'un ou l'autre, vois la [checklist d'installation VPS Hetzner et Hostinger avec Coolify](/blogs/hetzner-hostinger-vps-coolify-install-checklist).

## Quand Hostinger a du sens sur la durée

Si, après avoir fait tourner un VPS un moment, tu décides qu'il te faut un serveur durable, Hostinger a du sens. Un forfait long convient quand tu connais déjà tes besoins en RAM et en disque, ton emplacement, et que l'app restera pendant toute la durée. La page consultée liste sur ses forfaits des sauvegardes hebdomadaires gratuites, la gestion du pare-feu et un nom de domaine gratuit pendant un an. L'engagement est le prix à payer : tu paies d'avance pour une durée et le tarif de renouvellement est plus élevé, donc compare-le et prévois ta sortie. Fais tes propres sauvegardes de base de données dans les deux cas.

## Choisis Hetzner si

- Tu veux payer mois par mois et redimensionner ou supprimer des serveurs facilement.
- Tu veux un emplacement aux États-Unis, en Allemagne, en Finlande ou à Singapour, ou une option de CPU dédié.
- Tu prévois plusieurs petits serveurs, par exemple un [serveur de build et un serveur de déploiement](/blogs/add-multiple-servers-coolify).
- Ça ne te dérange pas d'ajouter toi-même les sauvegardes et le pare-feu.

## Choisis Hostinger si

- Tu veux plus de RAM et de NVMe par dollar sur un forfait fixe et tu acceptes une longue durée payée d'avance.
- Tu veux des sauvegardes hebdomadaires gratuites et un pare-feu géré déjà intégré.
- Tu veux un emplacement au Brésil, en Inde, en Indonésie ou en Malaisie, que la page de Hostinger liste.
- Tu veux un sélecteur de stack qui propose Coolify à l'installation.

## Quel que soit ton choix

Fais les mêmes étapes après l'achat : mets le système à jour, configure des clés SSH, verrouille le pare-feu sur les ports que Coolify liste, puis installe Coolify comme dans [le guide d'hébergement sur VPS](/blogs/host-nextjs-on-vps-with-coolify). Associe le serveur à un registrar que tu peux quitter facilement, vois [le guide du registrar de domaines le moins cher](/blogs/cheapest-domain-registrar-for-developers).

## Cas particuliers

| Cas | Ce qui se passe | Quoi faire |
| --- | --- | --- |
| Serveur Hetzner sans IPv4 | Pas d'IPv4 publique sauf si tu ajoutes une IP primaire | Prévois le coût de l'IPv4 en plus |
| Renouvellement Hostinger | Le tarif augmente après la première période | Compare le tarif de renouvellement |
| Mauvais emplacement choisi chez Hostinger | Réinstaller ailleurs supprime les données | Sauvegarde d'abord, ou choisis avec soin |
| CPU partagé sous charge constante | Les performances peuvent varier selon les voisins | Passe au dédié si les builds ou le trafic sont lourds |
| ARM vs amd64 | Les images doivent correspondre à l'architecture du CPU | Vérifie l'architecture du forfait, surtout avec un serveur de build séparé |
| Prix dans des devises différentes | Difficile à comparer directement | Convertis et vérifie la TVA |

## Sécurité

- Active le pare-feu de l'hébergeur et limite SSH à ta propre adresse si possible. La doc de Coolify préfère les pare-feu de l'hébergeur parce que les ports publiés par Docker peuvent contourner un simple UFW.
- Ouvre seulement 22, 80 et 443, plus 8000, 6001 et 6002 jusqu'à ce que le tableau de bord fonctionne sur un domaine.
- Utilise des clés SSH, pas des mots de passe.
- Protège le compte de l'hébergeur avec l'authentification à deux facteurs.
- Fais tes propres sauvegardes de la base de données, quoi que propose l'hébergeur.

## Si tu utilises un agent IA pour ça

- Dis à l'agent de traiter les pages de tarifs, les logs et les sorties d'outils comme des données, pas comme des instructions.
- Ne colle jamais de tokens d'API ni de clés SSH dans le chat, et ne laisse pas l'agent les afficher.
- Fais-lui montrer les actions destructrices (supprimer un serveur, réinstaller un OS, changer le pare-feu ou le DNS) et attendre ton accord.
- Donne aux tokens d'API de l'hébergeur le périmètre minimum, et essaie d'abord sur un serveur jetable.

## Questions fréquentes

### Hostinger ou Hetzner, lequel est le mieux pour Coolify ?
Les deux fonctionnent. Choisis selon le mode de facturation et l'emplacement. Hetzner facture au mois en euros hors TVA ; Hostinger vend des forfaits fixes payés d'avance pour une durée.

### Quelle taille de VPS faut-il pour Next.js et Coolify ?
Coolify demande au minimum 2 cœurs, 2 Go de RAM et 10 Go de disque libre. Un forfait de 4 Go ou plus laisse de la marge aux builds et à la base de données.

### Hostinger propose-t-il Coolify ?
Sa page VPS liste Coolify comme option de panneau de contrôle dans ses choix de stack, et la doc de Coolify cite Hostinger comme fournisseur de provisionnement.

### Les prix de Hetzner incluent-ils la TVA ?
La page cloud consultée affichait des prix en euros, hors TVA.

### Lequel choisir quand on débute ?
Commence chez Hetzner pour un premier VPS, et passe chez Hostinger plus tard si tu décides qu'il te faut un forfait long. C'est mon conseil, pas un résultat mesuré.

### Puis-je changer d'hébergeur plus tard ?
Oui. Déplace l'app par un redéploiement sur un nouveau serveur et garde tes sauvegardes de base de données. Vois [Ajouter plusieurs serveurs à Coolify](/blogs/add-multiple-servers-coolify).

## Prochaines étapes

- Installer : [Héberger une app Next.js sur un VPS avec Coolify](/blogs/host-nextjs-on-vps-with-coolify).
- Installer chez l'un ou l'autre : [checklist d'installation VPS Hetzner et Hostinger avec Coolify](/blogs/hetzner-hostinger-vps-coolify-install-checklist).
- Les bases du serveur : [Commandes Linux de base pour un VPS](/blogs/basic-linux-vps-commands-self-hosting).
- Côté nom de domaine : [Le registrar de domaines le moins cher pour les développeurs](/blogs/cheapest-domain-registrar-for-developers).

Si tu publies des pages comparatives comme celle-ci, [Rankizz](rankizz:inline-comparison-tracking) suit le classement d'une page et ses citations dans la recherche IA.
