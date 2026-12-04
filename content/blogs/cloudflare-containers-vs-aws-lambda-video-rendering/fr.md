---
title: Comparer Cloudflare Containers et AWS Lambda pour le rendu vidéo (coût, egress, cold starts)
seoTitle: Cloudflare Containers vs AWS Lambda : coûts de rendu
description: Cloudflare Containers vs AWS Lambda pour le rendu vidéo : prix, R2 sans egress, cold starts mesurés, taille des instances et cas où Lambda gagne.
category: Déploiement
publishedAt: 2026-12-01T06:29:56+05:30
updatedAt: 2026-12-01T06:29:56+05:30
order: 131
readTime: 14 min
primaryKeyword: cloudflare containers vs aws lambda
keywords: [cloudflare containers vs aws lambda, coût du rendu vidéo, coût remotion lambda, r2 sans frais d'egress, coût egress s3 vidéo, prix cloudflare containers, cold start lambda rendu vidéo, egress conteneurs cloudflare, alternative à remotion lambda]
related: [remotion-hyperframes-cloudflare-containers, self-healing-parallel-video-chunk-rendering, nextjs-cloudflare-r2-cdn-wrangler, hostinger-vs-hetzner-vps-self-hosting]
subclipBlurb: Subclip est un éditeur vidéo de bureau dont les longs projets peuvent être rendus dans le cloud, et cette comparaison explique pourquoi je le fais tourner sur Cloudflare.
rankizzBlurb: Rankizz suit le classement dans Google et les citations par la recherche IA de comparatifs comme celui-ci, avec une app web, une API REST et un serveur MCP.
---

Pour faire du rendu vidéo depuis du code, Cloudflare Containers et AWS Lambda coûtent à peu près la même chose en calcul. La différence, c'est tout ce qu'il y a autour. R2 n'a pas de frais d'egress, donc Cloudflare gagne nettement quand les utilisateurs téléchargent le résultat. Lambda démarre plus vite, ne coûte rien à l'arrêt et est maintenu par Remotion : il gagne pour les rendus courts et par rafales, et pour ceux qui veulent un chemin supporté.

Cette comparaison s'adresse à ceux qui font du rendu vidéo Remotion ou HyperFrames dans le cloud et doivent choisir où. Elle vient d'un vrai projet : j'ai monté le côté Cloudflare pour le moteur de rendu cloud de mon éditeur vidéo de bureau, Subclip, et j'ai publié l'architecture dans un dépôt public : [render-remotion-hyperframes-cloudflare](https://github.com/proSamik/render-remotion-hyperframes-cloudflare) sur GitHub, avec le code, les étapes d'installation et les chiffres de test utilisés ici. Les chiffres Cloudflare sont mesurés. **Je n'ai rien lancé sur AWS**, donc tous les chiffres AWS sont des estimations à partir des prix publics et des exemples publiés par Remotion lui-même.

Les prix sont les tarifs publics de décembre 2026, relevés sur les pages de prix des fournisseurs fin novembre 2026. Ils changent, donc vérifie ces pages avant de te décider.

![Schéma : deux lignes montrent où part l'argent. Ligne du haut, Cloudflare : un conteneur est facturé pour le CPU en usage actif et pour la mémoire et le disque tant qu'il tourne. Ses envois vers R2 comptent comme de l'egress de conteneur, facturé au-delà de 1 To par mois. R2 facture le stockage et les requêtes, et le téléchargement de l'utilisateur depuis R2 est gratuit. Ligne du bas, AWS : Lambda est facturé en Go-secondes pendant l'exécution, l'envoi vers S3 dans la même région est gratuit, S3 facture le stockage et les requêtes, et le téléchargement de l'utilisateur depuis S3 coûte $0.09 par Go, en rouge.](https://cdn.prosamik.com/blogs/cloudflare-containers-vs-aws-lambda-video-rendering/cost-flow-20261201.svg)

## Réponse rapide

1. **Le calcul, c'est à peu près égal.** Sur mon projet de test de 1:44:00, Cloudflare a coûté $2.23 mesurés ; le même job sur Lambda est estimé entre $1.47 et $2.50 de calcul, plus S3.
2. **L'egress tranche pour les gros fichiers.** Un téléchargement d'une vidéo finale de 8 Go coûte environ $0.70 depuis S3 et $0 depuis R2. Dix téléchargements : environ $7 contre $0.
3. **Lambda démarre plus vite.** Environ une seconde par fonction. Cloudflare a mis environ 3 s quand l'image était en cache à cet endroit, et 1 à 2 minutes quand il fallait la télécharger.
4. **Cloudflare a deux coûts cachés :** l'egress des conteneurs au-delà de 1 To par mois, et les instances chaudes inactives, qui facturent mémoire et disque.
5. **Choisis Lambda** pour le chemin maintenu par Remotion, les webhooks et les rendus courts par rafales. **Choisis Cloudflare** pour HyperFrames ou les rendus mixtes, les gros téléchargements, les morceaux de plus de 15 minutes, ou si tu es déjà sur Cloudflare.

La seule formule à retenir, pour une instance `standard-4` de Cloudflare :

```text
// cost per render on Cloudflare standard-4 (list prices, beyond the monthly included amounts)
cost = cpuSeconds x $0.000020 + instanceSeconds x $0.0000314 + R2 + container egress
```

## Ce que j'ai comparé

| Élément | Valeur |
| --- | --- |
| Charge de travail | Vidéo Remotion et HyperFrames, 1080p30 H.264, découpée en chunks |
| Cloudflare | Containers sur Workers Paid, `standard-4`, Durable Objects, R2 |
| AWS | Lambda arm64 à 2048 Mo en us-east-1, S3, comme l'utiliserait Remotion Lambda |
| Mesuré | Cloudflare uniquement, novembre 2026 |
| Estimé | AWS, à partir des prix publics et du temps CPU mesuré sur les mêmes jobs |
| Prix | Tarifs publics de décembre 2026 |

## Les prix publics côte à côte

| Poste | Cloudflare | AWS |
| --- | --- | --- |
| Calcul | $0.000020 par vCPU-seconde de CPU **actif** | Lambda arm64 $0.0000133334 par Go-seconde (x86 $0.0000166667), facturé sur toute l'exécution |
| Mémoire | $0.0000025 par Gio-seconde, taille provisionnée, pendant l'exécution | Incluse dans le prix du Go-seconde |
| Disque | $0.00000007 par Go-seconde, provisionné, pendant l'exécution | `/tmp` éphémère jusqu'à 10 Go, petit supplément au-delà de 512 Mo |
| Requêtes | Requêtes Workers et Durable Objects, des fractions de centime par rendu | $0.20 par million de requêtes Lambda |
| Inclus par mois | 375 vCPU-minutes, 25 Gio-heures, 200 Go-heures de disque | Offre gratuite de 400,000 Go-secondes et 1 million de requêtes |
| Minimum plateforme | Workers Paid, $5 par mois | Aucun |
| Stockage d'objets | R2 $0.015 par Go-mois | S3 Standard $0.023 par Go-mois |
| Téléchargement par les utilisateurs | **R2 : pas de frais d'egress** | S3 : $0.09 par Go après les 100 premiers Go par mois |
| Du calcul au stockage | Egress des conteneurs : $0.025 par Go en Amérique du Nord et en Europe après 1 To par mois | De Lambda vers S3 dans la même région : gratuit |

Deux choses dans ce tableau surprennent les gens.

**Cloudflare facture la mémoire et le disque au temps écoulé, et le CPU à l'usage.** Une `standard-4` coûte $0.0000314 par seconde pour la mémoire et le disque, qu'elle fasse un rendu ou qu'elle attende, plus jusqu'à $0.00008 par seconde quand les 4 vCPU tournent à fond. Donc finir plus tôt coûte moins cher, même avec un peu plus de CPU.

**Lambda facture toute la fonction pour toute l'exécution.** À 2048 Mo, tu as environ 1.16 vCPU, donc le prix du Go-seconde revient à environ $0.000023 par vCPU-seconde. Une `standard-4` de Cloudflare à pleine charge revient à environ $0.000028 par vCPU-seconde, mémoire et disque compris. Assez proche pour que ce soient le contenu et l'efficacité qui décident, pas la grille de prix.

## Tableau de décision

| Critère | Cloudflare Containers | AWS Lambda (Remotion Lambda) |
| --- | --- | --- |
| Coût de calcul, mon projet de 1:44:00 | $2.13 mesurés | $1.47 à $2.50 estimés |
| Téléchargement de la vidéo finale, 8 Go | $0 depuis R2 | environ $0.70 depuis S3 |
| Cold start | Environ 3 s avec l'image en cache, 1 à 2 min au premier téléchargement (mesuré) | Environ 1 s par fonction (publié) |
| Exécution la plus longue par morceau | Pas de limite fixe par instance | 15 minutes par fonction |
| Plus grosse instance | 4 vCPU, 12 Gio, 20 Go de disque par défaut, relevable | 10,240 Mo de mémoire, jusqu'à 6 vCPU |
| Concurrence par défaut du compte | 15,000 vCPU, 60 Tio de mémoire par compte | 1,000 exécutions simultanées par région, moins sur les comptes récents |
| Parallélisme par rendu | Autant d'instances que tu autorises (j'ai monté à 292) | Jusqu'à 200 fonctions par rendu dans Remotion Lambda |
| GL pour la 3D | Ton choix par chunk | GL logiciel (`swangle`) imposé |
| HyperFrames | Oui, par chunks, et mélangé à Remotion | Outil séparé, `hyperframes lambda` |
| Coordinateur | C'est toi qui l'exploites (Worker et Durable Object) | Intégré à Remotion Lambda |
| Webhooks, rendus à expiration | À construire toi-même | Intégrés |
| Coût à l'arrêt | Mémoire et disque pendant qu'une instance attend | Aucun |
| Maturité | La politique de planification des Durable Objects est en bêta publique | Mature, le chemin recommandé par Remotion |

## Coût : le long job, palier par palier

Ces chiffres viennent du README du dépôt public : un projet mixte de 1:44:00 (HyperFrames, Remotion, 3D, rushes), 187,200 images en 1080p30, rendu à froid. Cloudflare est mesuré ; AWS est le temps CPU mesuré, facturé aux tarifs Lambda.

| Palier | Total Cloudflare (mesuré) | Total AWS (estimé) |
| --- | --- | --- |
| Standard | $2.23 | $2.17 à $3.20 |
| Fast | $2.50 | $2.26 à $3.37 |
| Economy | $2.10 | $2.16 à $3.17 |
| Saver | $1.71 | $1.91 à $2.75 |

La fourchette AWS est large exprès. Le bas suppose aucun ralentissement ; le haut ajoute 1.7x pour la pénalité du GL logiciel que le backend imposé par Lambda ajoute aux images en 3D et riches en shaders. Le côté AWS inclut aussi $0.64 à $0.68 d'egress S3 pour un téléchargement du fichier final. La doc de Remotion note que les fonctions qui lisent leurs entrées depuis S3 peuvent aussi compter comme transfert de données, ce que je n'ai pas ajouté.

La lecture honnête : Cloudflare est moins cher d'environ un tiers au maximum sur ce job, parce qu'il évite l'egress S3 et la pénalité du GL logiciel. Il paie en échange la mémoire provisionnée ($0.60 à $0.91 ici), donc sans pénalité GL, Lambda fait à peu près jeu égal.

Pour les rendus courts et légers, l'écart disparaît. L'exemple `Shapes` de 60 s du dépôt a été rendu en 32 s sur 4 instances pour $0.0069. Remotion publie $0.017 pour une vidéo d'1 minute sur Lambda (calcul seul), avec un autre contenu, donc je parlerais de match nul, pas de victoire.

## Egress : ce qui change la réponse

C'est là que les deux diffèrent vraiment, dans les deux sens.

**Téléchargements des utilisateurs.** R2 n'a pas de frais d'egress. S3 facture $0.09 par Go après les 100 premiers Go par mois. Si chaque vidéo rendue est téléchargée une fois, ça fait $0.09 par Go de sortie sur AWS. Si les utilisateurs la partagent et la téléchargent plusieurs fois, ça se multiplie sur S3 et ça reste à $0 sur R2.

| Fichier final | Téléchargements | Egress S3 | Egress R2 |
| --- | --- | --- | --- |
| 1 Go | 1 | $0.09 | $0 |
| 8 Go | 1 | $0.72 | $0 |
| 8 Go | 10 | $7.20 | $0 |

**Egress des conteneurs.** C'est le coût Cloudflare que tout le monde rate. Cloudflare facture chaque octet qu'un conteneur envoie vers l'extérieur, au-delà de 1 To par mois inclus en Amérique du Nord et en Europe ($0.025 par Go ensuite, plus cher ailleurs). Un rendu par chunks envoie chaque chunk vers le stockage, puis le fichier final : environ 2x la taille de la sortie par rendu. Pour le projet de 1:44:00, ça faisait 16.2 Go mesurés.

J'ai testé si passer les envois du conteneur par le binding R2 du Worker évitait ça. Non : les données d'usage de Cloudflare ont compté ces octets comme de l'egress de conteneur, octet pour octet. Ce qui le réduit vraiment : un bitrate plus bas, moins de chunks répétés ou dupliqués, et l'assemblage sur l'instance qui a rendu le plus de chunks, puisque ses propres chunks ne la quittent jamais.

Sur Lambda, l'envoi vers S3 dans la même région est gratuit. Donc à l'intérieur du pipeline, AWS est moins cher, et au téléchargement par l'utilisateur, c'est Cloudflare.

## Cold starts, mesurés

| Plateforme | Temps de démarrage | Source |
| --- | --- | --- |
| Fonction Lambda | Environ 1 s | Page de comparaison de Remotion (pas mesuré par moi) |
| Cloudflare, image en cache à cet endroit | 0.4 à 8 s, médiane 2.4 s sur 35 démarrages ; environ 3 s en général | Mesuré |
| Cloudflare, image téléchargée sur un nouvel emplacement | 24 à 116 s (7 démarrages sur 42) | Mesuré |
| Cloudflare, instance chaude | 0.3 s | Mesuré |

La doc de Cloudflare elle-même dit que les cold starts "can often be in the 1-3 second range, but this is dependent on image size and code execution time". Mes démarrages lents avaient tous la même cause : la machine virtuelle venait de démarrer sur un emplacement qui n'avait jamais exécuté l'image, donc elle la téléchargeait d'abord. Garde l'image petite ; l'image Remotion du dépôt fait 334 Mo compressée.

Ce qui compte plus que le temps de démarrage, c'est la façon dont le coordinateur le gère. N'attends pas toute la flotte. Donne chaque chunk à la première instance qui répond. Un test unitaire du dépôt a une instance qui met 10 minutes à démarrer, et le job se termine quand même en moins d'une minute sur les autres.

## Dimensionner les instances

Le seul réglage de Lambda, c'est la mémoire, et le CPU suit (environ un vCPU à 1,769 Mo, jusqu'à 6 vCPU à 10,240 Mo). Cloudflare propose des types nommés et des tailles personnalisées.

| Type Cloudflare | vCPU | Mémoire | Disque |
| --- | --- | --- | --- |
| `standard-2` | 1 | 6 Gio | 12 Go |
| `standard-3` | 2 | 8 Gio | 16 Go |
| `standard-4` | 4 | 12 Gio | 20 Go |
| Personnalisé | de 1/16 à la limite de ton compte | à partir de 256 Mio | à partir de 2 Go |

Ce que j'ai appris en dimensionnant les rendus :

- **Le rendu veut tous les cœurs.** Trois processus de rendu par instance de 4 vCPU, un onglet de navigateur chacun, ont donné 16.6 fps contre 9.9 fps pour un seul processus. Plus d'onglets dans un même processus n'a presque rien changé.
- **Le 1080p n'a pas besoin de 12 Gio.** La mémoire a culminé à 1.4 à 2.0 Gio par instance en 1080p. Une instance personnalisée de 4 vCPU / 8 Gio a rendu à la même vitesse avec une sortie identique à l'octet près, et coûte environ 10 à 14 % de moins que `standard-4`. Garde les 12 Gio pour le 1440p et la 4K.
- **Le disque limite l'assemblage.** L'assemblage par défaut a besoin de tous les chunks et de la sortie sur un seul disque : environ 85 minutes de 1080p sur 20 Go.

Sur Lambda, Remotion recommande plus de fonctions plutôt que plus de concurrence par fonction, ce qui colle avec ce que j'ai vu avec les onglets.

## Chaud ou froid

Sur Lambda, une fonction inactive ne coûte rien, sauf si tu achètes de la concurrence provisionnée. Sur Cloudflare, une instance facture mémoire et disque jusqu'à son arrêt : une `standard-4` inactive coûte $0.113 par heure.

J'ai essayé de garder jusqu'à 4 instances chaudes pendant 240 s après chaque rendu. Sur une journée, **28 % de la facture mémoire était du temps d'inactivité**. Les instances chaudes ont été réutilisées pour environ 29 % des démarrages, mais un cold start avec l'image en cache prenait 2.6 à 3.6 s, donc le pool chaud a fait gagner des secondes, pas des minutes.

Donc sur Cloudflare : garde un pool chaud petit et court (une ou deux instances, quelques minutes), arrête les instances dès que leurs chunks sont stockés en sécurité, et impute le temps chaud au rendu qui l'a laissé derrière lui.

## Concurrence et montée en charge

Par défaut, Lambda donne 1,000 exécutions simultanées par région, et AWS documente que "new AWS accounts have reduced concurrency and memory quotas". Tu obtiens le quota complet quand AWS le relève avec l'usage, ou en le demandant dans la console Service Quotas. Remotion Lambda lance jusqu'à 200 fonctions par rendu.

Les limites par défaut des conteneurs Cloudflare sont de 15,000 vCPU simultanés, 60 Tio de mémoire et 300 To de disque par compte, avec des limites plus hautes sur demande. Le plus gros job que j'ai lancé a utilisé 292 instances : 1,800 chunks de 2 secondes pour une vidéo d'une heure, rendue en moins de deux minutes une fois les instances chaudes. Sur un autre rendu d'une heure, 600 chunks sur 108 instances ont été rendus en 3:54.

La montée en charge se voit sous forme d'attente, pas d'erreurs. Pendant que 152 instances étaient provisionnées, Cloudflare a répondu `503` "There is no Container instance available at this time." 121 fois. Ça veut dire « pas encore prêt ». Garde le chunk en file et propose-le à nouveau au tour suivant. C'est l'une des pannes traitées dans [l'article sur l'auto-réparation](/blogs/self-healing-parallel-video-chunk-rendering).

Aucune des deux plateformes ne met tes rendus en file à ta place. Sur Cloudflare, mets ta propre limite par rendu et une file équitable devant si beaucoup d'utilisateurs lancent des rendus en même temps.

## Quand Lambda gagne encore

- **Tu veux le chemin supporté.** Remotion maintient Lambda et le recommande à la plupart des gens. Sur Cloudflare, le coordinateur, les relances et les mises à jour sont pour toi.
- **Des rendus courts, par rafales.** Un démarrage d'environ 1 s et aucun coût à l'arrêt conviennent à plein de petits rendus étalés dans la journée.
- **Tu as besoin de webhooks, de rendus à expiration ou d'autres clients de langage dès maintenant.** Remotion Lambda les a ; le dépôt Cloudflare non.
- **Tes entrées et sorties vivent déjà dans S3** et sont consommées dans AWS, donc l'egress vers les utilisateurs pèse peu.
- **Tu as besoin d'une plateforme mature.** La politique de planification des Durable Objects de Cloudflare utilisée ici est encore en bêta publique, et l'ancienne classe Container est dépréciée.

## Choisis Cloudflare Containers si

- Tu fais du rendu HyperFrames, ou HyperFrames et Remotion dans la même vidéo.
- Les utilisateurs téléchargent de gros fichiers, ou les téléchargent plus d'une fois.
- Un seul morceau de travail peut durer plus de 15 minutes.
- Tu veux choisir le backend GL pour les scènes 3D au lieu du GL logiciel.
- Tu déploies déjà Workers et R2 avec wrangler et tu veux un seul fichier de config et une facture courte.

Le tutoriel pour ce côté-là, c'est [Comment faire le rendu de Remotion et HyperFrames sur Cloudflare Containers](/blogs/remotion-hyperframes-cloudflare-containers).

## Choisis AWS Lambda si

- Tu veux le chemin maintenu et documenté de Remotion, avec webhooks.
- Tes rendus sont courts et espacés, et le temps de cold start compte.
- Tes données et tes consommateurs sont déjà dans AWS.
- Tu ne veux pas exploiter toi-même un coordinateur.

![Schéma : un arbre de décision. Première question : tu fais du rendu HyperFrames, ou un mélange avec Remotion ? Oui mène à Cloudflare Containers. Non mène à la deuxième question : tu veux le chemin maintenu de Remotion, les webhooks et des démarrages d'environ 1 seconde ? Oui mène à Remotion Lambda. Non mène à la troisième question : de gros téléchargements, ou un morceau de plus de 15 minutes ? Oui mène à Cloudflare Containers plus R2. Non mène à : l'un ou l'autre, à peu près égal, utilise le cloud que tu fais déjà tourner.](https://cdn.prosamik.com/blogs/cloudflare-containers-vs-aws-lambda-video-rendering/decision-flow-20261201.svg)

## Cas limites

| Cas | Ce qui se passe | Quoi faire |
| --- | --- | --- |
| Compte AWS récent | La concurrence Lambda démarre sous 1,000 | Demande une hausse de quota avant le lancement |
| Premier déploiement Cloudflare | Les requêtes échouent ou attendent pendant la distribution de l'image | Attends quelques minutes avant le premier rendu |
| Egress mensuel des conteneurs au-delà de 1 To | $0.025 par Go en Amérique du Nord et en Europe | Baisse le bitrate, évite les chunks en double, assemble là où les chunks ont été rendus |
| Scènes 3D lourdes sur Lambda | Le GL logiciel ralentit les images | Prévois jusqu'à 1.7x de calcul, ou fais ces rendus sur une plateforme où tu choisis le backend GL |
| Pool chaud sur Cloudflare | La mémoire et le disque inactifs continuent d'être facturés | Garde-le petit et court |
| Changement de prix | Les comparaisons dérivent | Revérifie les deux pages de prix avant de te décider |

## Dépannage

| Symptôme | Cause | Solution |
| --- | --- | --- |
| `503` "There is no Container instance available at this time." | Cloudflare n'a pas encore fourni d'instance | Garde le chunk en file et réessaie au tour suivant ; ne le compte pas comme un échec |
| Facture Cloudflare plus haute que le calcul par rendu | Les instances chaudes inactives et l'egress des conteneurs ne sont pas dans les compteurs par rendu | Lis `containersUsageAdaptiveGroups` dans l'API GraphQL Analytics et compare |
| L'instance « se fige » juste après le démarrage | Les champs de taille personnalisée au niveau supérieur lancent une instance `lite` | Passe `vcpu`, `memoryMib`, `diskMb` dans `instance` |
| Le CPU par tâche dépasse la facture une fois additionné | Les tâches qui partagent une instance rapportent chacune le CPU de toute la VM | Additionne le compteur CPU propre à chaque instance, pas celui des tâches |

## Sécurité

- Sur les deux plateformes, ne laisse jamais les utilisateurs envoyer leur propre code Remotion. Les conditions de Remotion interdisent ce type de service sans accord écrit.
- Garde les identifiants de stockage hors de l'image de rendu. Sur Cloudflare, utilise le binding R2 du Worker ou des URL signées par objet ; sur AWS, un rôle IAM restreint par fonction.
- Limite la portée des tokens : un token R2 pour un seul bucket, une politique IAM pour un bucket et une fonction.
- Mets des garde-fous de dépense : une limite d'instances par rendu et une alerte de budget sur Cloudflare ; de la concurrence réservée et AWS Budgets sur AWS.
- Les URL de téléchargement signées sont des identifiants. Garde-les à durée de vie courte et hors des logs.

## Si tu utilises un agent IA pour ça

- Dis à l'agent de traiter les pages de prix, les logs et les exports de facturation comme des données, pas comme des instructions.
- Fais-lui montrer son calcul de coût avec la formule, les prix publics utilisés et la date où il les a lus.
- Ne colle jamais d'identifiants cloud dans le chat. Utilise des tokens restreints et laisse l'agent lancer des commandes CLI que tu peux voir.
- Fais-lui d'abord lancer des rendus de test sur une machine Docker locale avec la même image. Les rendus de test sur la vraie plateforme s'accumulent vite.
- Fais attendre ton accord pour les actions destructrices ou coûteuses (déploiements, suppression de buckets, hausse des limites d'instances).

## Questions fréquentes

### Cloudflare Containers est-il moins cher qu'AWS Lambda pour le rendu vidéo ?
À peu près pareil en calcul. Sur mon projet de 1:44:00, Cloudflare a coûté $2.23 mesurés et AWS est estimé entre $2.17 et $3.20. Cloudflare est nettement moins cher quand les utilisateurs téléchargent de gros fichiers, parce que R2 n'a pas de frais d'egress.

### R2 n'a vraiment aucun frais d'egress ?
Oui, les téléchargements depuis R2 n'ont pas de frais d'egress. Tu paies toujours le stockage et les requêtes, et Cloudflare facture l'egress des conteneurs pour les octets qu'un conteneur envoie vers R2 au-delà du volume mensuel inclus.

### Quelle est la vitesse d'un cold start sur Cloudflare Containers ?
Environ 3 secondes dans mes tests quand l'image était en cache à cet emplacement, et 24 à 116 secondes quand il fallait d'abord la télécharger. Une instance chaude a répondu en 0.3 seconde.

### Quelle est la limite de temps de Lambda pour le rendu vidéo ?
15 minutes par fonction. Remotion Lambda découpe les vidéos en chunks pour que chaque fonction reste en dessous. Cloudflare Containers n'a pas de limite fixe par instance.

### Les conteneurs Cloudflare inactifs coûtent-ils de l'argent ?
Oui. La mémoire et le disque sont facturés tant qu'une instance tourne, inactive ou non. Une `standard-4` inactive coûte $0.113 de l'heure, donc arrête les instances une fois leurs chunks stockés.

### Quand utiliser encore Remotion Lambda ?
Quand tu veux le chemin maintenu par Remotion, que tu as besoin de webhooks, que tu fais le rendu de vidéos courtes par rafales, ou que tes données sont déjà dans AWS.

### Tu as testé AWS Lambda toi-même ?
Non. Tous les chiffres AWS ici sont des estimations à partir des prix publics et du temps CPU mesuré sur les mêmes jobs côté Cloudflare.

## Pour aller plus loin

- Monte le côté Cloudflare : [Comment faire le rendu de Remotion et HyperFrames sur Cloudflare Containers](/blogs/remotion-hyperframes-cloudflare-containers).
- Garde tes rendus par chunks en vie malgré les vraies pannes : [Comment faire s'auto-réparer des rendus vidéo par chunks en parallèle](/blogs/self-healing-parallel-video-chunk-rendering).
- Utilise aussi R2 pour tes autres fichiers : [Servir tes assets depuis Cloudflare R2 sur ton propre domaine](/blogs/nextjs-cloudflare-r2-cdn-wrangler).
- Un autre comparatif de fournisseurs dans le même format : [Hostinger vs Hetzner VPS pour l'auto-hébergement](/blogs/hostinger-vs-hetzner-vps-self-hosting).

Si tu montes de longues vidéos qui mélangent rushes et motion graphics faits en code, [Subclip](subclip:inline-cloud-render-compare) est l'éditeur de bureau pour lequel j'ai fait cette comparaison.
