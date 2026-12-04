---
title: Comment fixer le prix de tes pass de crédits in-app sans perdre d'argent (30 % d'Apple, frais et coût de l'IA)
seoTitle: Fixer le prix de pass de crédits in-app sans perdre
description: Fixe le prix de pass de crédits iOS pour une appli d'IA : les 30 % d'Apple, 10 % de marge pour les frais, coût par crédit, formule de profit et exemple chiffré.
category: Apple App Store
publishedAt: 2026-12-01T02:12:22+05:30
updatedAt: 2026-12-01T03:30:02+05:30
order: 93
readTime: 13 min
primaryKeyword: comment fixer le prix des achats intégrés
keywords: [comment fixer le prix des achats intégrés, prix appli ia commission apple, prix des crédits in-app, commission app store 30 pour cent, formule prix pack de crédits, prix pass consommable ios, coût des crédits ia par utilisateur, prix pour usage complet]
related: [build-video-editor-app-iphone-swiftui, revenuecat-virtual-currency-shared-credits, launch-mobile-app-with-payments-revenuecat, byok-openrouter-ai-agent-ios-app]
subclipBlurb: L'AI Video Editor de Subclip vend des pass de crédits à la durée, au prix calculé avec cette méthode, et chaque crédit marche dans ses applis iPhone et sur le site.
rankizzBlurb: Rankizz suit le classement et les citations dans les moteurs IA de guides de prix et de monétisation comme celui-ci, avec une app web, une API REST et un MCP.
---

À la fin de ce guide, tu sauras fixer le prix de pass ou de packs de crédits pour une appli d'IA, de façon que chaque vente rapporte même si l'acheteur dépense tous ses crédits. Tu auras une formule, une règle de crédits par dollar que tu peux appliquer de tête, et un exemple de pass qui perd de l'argent à pleine utilisation, avec la correction.

C'est pour les développeurs indé qui vendent de l'usage d'IA dans une appli iPhone (pass consommables, packs de crédits ou « jours d'accès avec N crédits »). Il te faut deux chiffres : ce que te coûte un crédit servi, et la part du prix App Store qui te reste vraiment.

**Tous les prix, quantités de crédits et coûts de cet article sont un exemple illustratif avec des chiffres ronds, pas mes vrais prix.** La méthode est la même avec tes chiffres.

![Schéma avec des chiffres illustratifs : où va le prix d'un pass si tous les crédits sont utilisés. Un pass Starter à $6 avec 250 crédits se répartit entre les 30 % d'Apple ($1.80), 10 % de frais ($0.60) et $5.00 de coût d'IA, qui dépasse la ligne des $6 pour une perte de $1.40. Un pass fixe de 7 jours à $5.99 avec 90 crédits se répartit entre Apple $1.80, frais $0.60, coût d'IA $1.80 et $1.79 de profit. Profit = 0.6 x prix - $0.02 x crédits.](https://cdn.prosamik.com/blogs/price-in-app-credit-passes-apple-cut/pass-price-breakdown-20261201b.webp)

## Pourquoi j'ai dû changer mes prix

J'ajoutais un pass de 15 jours à l'AI Video Editor de Subclip et j'ai demandé à mon agent de code combien il devait coûter. Avant de proposer un prix, il a listé ce que donnait chaque pass existant et chaque offre web. Ensuite, je lui ai donné le seul chiffre qui comptait : ce que me coûte un crédit d'IA servi. Dans cet article, j'utilise un exemple rond de **$0.02 par crédit**.

Sa première réponse supposait quand même qu'Apple garde 15 % (le taux du Small Business Program). Je l'ai corrigé : calcule le prix comme si Apple prenait **30 %**, et mets de côté encore **10 %** pour le traitement des paiements et les autres frais. Voici le même genre de problème que j'ai trouvé, avec des pass d'exemple :

| Pass (avant, exemple) | Prix | Crédits | Coût d'IA si tout est utilisé | Il me reste (60 %) | Profit à pleine utilisation |
|---|---|---|---|---|---|
| Day | $3 | 40 | $0.80 | $1.80 | $1.00 (33 %) |
| Starter (7-Day) | $6 | 250 | $5.00 | $3.60 | **-$1.40 (perte)** |
| 30-Day | $12 | 250 | $5.00 | $7.20 | $2.20 (18 %) |
| Lifetime | $50 | 1,200 | $24.00 | $30.00 | $6.00 (12 %) |

Le pass Starter perd de l'argent à chaque acheteur qui utilise ses 250 crédits. Il donne en plus les mêmes 250 crédits que le pass 30 jours pour $6 de moins : la meilleure affaire de l'appli est celle qui perd de l'argent.

## Réponse rapide

1. Trouve ton coût par crédit (dépense en modèles par crédit, en moyenne sur ce que les crédits achètent). L'exemple utilise $0.02.
2. Décide ce qu'il te reste : le prix moins la commission d'Apple moins une marge pour les frais. J'utilise 60 % (30 % Apple, 10 % frais).
3. Profit à pleine utilisation = `keep × price − cost_per_credit × credits`. Dans l'exemple : `0.6 × price − 0.02 × credits`.
4. Le seuil de rentabilité est de `keep ÷ cost_per_credit` crédits par dollar. Avec 0.6 et $0.02, ça fait **30 crédits par dollar**.
5. Pour une marge cible `m`, donne `(keep − m) ÷ cost_per_credit` crédits par dollar. Pour 30 % de profit, ça fait **15 crédits par dollar**.
6. Fixe le prix pour l'usage complet, pas pour l'usage moyen. La plupart des acheteurs n'utiliseront pas tout : c'est ton bonus, pas ton plan.

## Sur quoi j'ai fait ça

| Élément | Valeur |
|---|---|
| Appli | AI Video Editor de Subclip (iPhone), pass vendus via RevenueCat |
| Type de pass | Consommable (7, 15, 30 jours) et non consommable (Lifetime), pas des abonnements |
| Coût par crédit | $0.02 dans cet exemple (mesure ta propre dépense d'IA) |
| Part d'Apple supposée | 30 % |
| Marge pour les frais | 10 % |
| Seconde appli | Même système de crédits, prix inchangés |
| Offres web | Vendues sur le site via un autre paiement, sans commission Apple |

## Étape 1 : calcule ton coût par crédit

Un crédit est ton unité de dépense d'IA. Note ce que te coûte un crédit en frais de modèle et de rendu, en moyenne sur ce que les gens font avec leurs crédits. Si certaines actions coûtent bien plus cher par crédit que d'autres, fais-les payer plus de crédits ou prends la plus chère comme référence.

L'exemple utilise $0.02 par crédit. Tous les chiffres qui suivent en dépendent : en cas de doute, arrondis vers le haut.

## Étape 2 : décide ce qu'il te reste vraiment

Tu ne reçois pas le prix que voit l'acheteur. J'enlève trois choses :

- **La commission d'Apple : 30 %.** Le Small Business Program peut la ramener à 15 %, mais ça dépend de l'inscription et de rester sous son plafond de revenus. Un prix qui ne tient qu'à 15 % casse le jour où ça change, donc je calcule à 30 %.
- **Une marge de 10 % pour le traitement des paiements et les frais.** En plus, dans beaucoup de pays le prix App Store inclut la TVA ou une taxe de vente, en général de 15 % à 30 % selon le pays et environ 20 % en moyenne, et elle part avant que tu sois payé. Prévois-la toujours, sinon tu la découvriras à ton premier versement.
- **Ce qui reste : 60 %.** Donc `keep = 0.6`.

La taxe est à part de la marge de 10 %, donc budgète-la en plus. C'est l'une des raisons de viser environ 30 % de profit à pleine utilisation plutôt que le simple seuil de rentabilité : dans l'exemple plus bas, les pass fixes rapportent encore environ 20 % à pleine utilisation une fois retirés environ 20 % de taxe sur le prix.

## Étape 3 : utilise la formule de profit

```text
profit at full use = keep × price − cost_per_credit × credits
                   = 0.6 × price − 0.02 × credits
```

Applique-la à chaque pass que tu vends. Le pass Starter de l'exemple : `0.6 × 6 − 0.02 × 250 = 3.60 − 5.00 = −1.40`. La solution, c'est un prix plus haut ou moins de crédits. Espérer que les gens n'utilisent pas leurs crédits n'est pas une solution.

## Étape 4 : transforme ça en crédits par dollar

La formule donne une règle qu'on vérifie d'un coup d'œil. Fixe le profit à une part cible `m` du prix et résous pour les crédits :

```text
credits = (keep − m) × price ÷ cost_per_credit

break-even (m = 0):    0.6 ÷ 0.02        = 30 credits per $
30% profit (m = 0.3):  (0.6 − 0.3) ÷ 0.02 = 15 credits per $
```

Les pass de l'exemple donnaient environ 42 (Starter), 21 (30-Day) et 24 (Lifetime) crédits par dollar. Au-dessus de 30, on perd de l'argent à pleine utilisation, et près de 25 on n'en gagne presque pas.

![Graphique avec des chiffres illustratifs : profit par pass à mesure que l'acheteur utilise plus de crédits. Le pass Starter démarre à $3.60 de profit et passe sous zéro à 180 crédits, pour finir à -$1.40 à 250 crédits. L'ancien pass 30 jours passe de $7.20 à $2.20. Le pass 7 jours corrigé passe de $3.59 à $1.79 à 90 crédits et n'est jamais négatif. Un encadré de règle pratique dit : garde 60 % du prix ; à $0.02 le crédit, 30 crédits par dollar est le seuil de rentabilité et 15 crédits par dollar donne environ 30 % de profit à pleine utilisation.](https://cdn.prosamik.com/blogs/price-in-app-credit-passes-apple-cut/profit-vs-credits-used-20261201b.webp)

## Étape 5 : construis la nouvelle grille de prix

À environ 15 crédits par dollar, les pass de l'exemple deviennent :

| Pass (après, exemple) | Prix | Crédits | Coût d'IA si tout est utilisé | Il me reste (60 %) | Profit à pleine utilisation |
|---|---|---|---|---|---|
| 7-Day | $5.99 | 90 | $1.80 | $3.59 | $1.79 (30 %) |
| 15-Day | $11.99 | 180 | $3.60 | $7.19 | $3.59 (30 %) |
| 30-Day | $17.99 | 270 | $5.40 | $10.79 | $5.39 (30 %) |
| Lifetime | $84.99 | 1,200 | $24.00 | $50.99 | $26.99 (32 %) |

Quelques choix derrière cette grille :

- **Les crédits augmentent avec la durée.** Les pass plus longs donnent plus de crédits, donc le pass 30 jours n'est plus la même affaire que celui de 7 jours.
- **Le pass Day a disparu.** Il rapportait, mais choisir entre quatre pass est plus simple qu'entre cinq. Il n'avait jamais été soumis à la review, donc j'ai pu le supprimer d'App Store Connect au lieu de juste le retirer de la vente.
- **Lifetime donne moins de crédits par dollar (14.1).** Ses crédits n'expirent jamais et l'accès ne s'arrête jamais, donc il porte plus de coût à long terme que les pass à durée limitée.
- **Les prix finissent en .99.** Ils tombent bien sur les paliers de prix de l'App Store.

Avant de trancher, passe plusieurs combinaisons dans la formule (dans l'exemple, $11.99 avec 250 crédits donne 18 %, $17.99 avec 400 donne 16 %). Ça vaut le coup de le scripter, parce qu'un tableau de dix options se juge plus vite qu'une devinette à la fois.

## Étape 6 : compare avec tes prix web

Sur le web, il n'y a pas de commission Apple, donc les mêmes crédits peuvent coûter moins cher à l'acheteur. Exemples d'offres web, avant les frais du prestataire de paiement :

| Offre web (exemple) | Prix | Crédits | Crédits par $ | Coût d'IA si tout est utilisé | Marge |
|---|---|---|---|---|---|
| Creator | $20 / mois | 500 | 25 | $10.00 | 50 % |
| Pro | $40 / mois | 900 | 22.5 | $18.00 | 55 % |
| Business | $80 / mois | 2,200 | 27.5 | $44.00 | 45 % |
| Pack de crédits | $20 | 800 | 40 | $16.00 | **20 % (juste)** |

Un tableau comme celui-ci donne deux leçons. Les pass in-app doivent donner moins de crédits par dollar que le web, parce que 40 % du prix ne t'arrive jamais. Et un pack de crédits qui a l'air généreux peut s'avérer juste même sans la part d'Apple : applique donc la formule aussi aux prix web.

## Étape 7 : décide quoi faire d'une ancienne appli

Les mêmes crédits sont vendus dans ma seconde appli, et l'un de ses pass avait le même genre de perte à pleine utilisation. J'ai choisi de ne pas toucher à ses prix pour l'instant : ses pass sont approuvés et en ligne, et les changer est une décision à part du lancement de la nouvelle appli.

Comme la quantité de crédits se définit par produit (voir [le guide RevenueCat sur la monnaie virtuelle](/blogs/revenuecat-virtual-currency-shared-credits)), la nouvelle appli a pu avoir ses propres quantités sans toucher à l'ancienne. Si tu fais pareil, note quelle appli porte encore les anciens chiffres pour ne pas l'oublier.

## Étape 8 : écris la règle noir sur blanc

Je garde la règle, les deux grilles de prix et une checklist « qui fait quoi » dans un `LAUNCH_PLAN.md` dans le repo de l'appli, et l'agent a enregistré la règle dans sa mémoire pour utiliser 30 % plus 10 % à partir de là. La prochaine fois que quelqu'un (ou quelque chose) propose un prix, il est vérifié avec la même formule. Avec les chiffres de l'exemple :

```text
Pricing rule (in-app):
- 1 credit costs us about $0.02
- Apple takes 30%, set aside 10% for fees: we keep 60%
- VAT or sales tax (about 20% on average) comes off on top: keep margin for it
- profit at full use = 0.6 × price − 0.02 × credits
- target: about 15 credits per dollar (~30% profit at full use)
```

## Ce qui a mal tourné au début

| Symptôme | Cause | Correction |
|---|---|---|
| Le pass Starter semblait à peu près à l'équilibre (2 % de marge) | Le premier calcul supposait qu'Apple garde 15 % | Calcule à 30 % plus une marge de 10 % ; le même pass est une perte de $1.40 |
| Les pass Starter et 30-Day donnaient tous deux 250 crédits | Les crédits étaient fixés par type de pass, pas par jour | Fais croître les crédits avec la durée (90, 180, 270) |
| La première suggestion pour le pass 15 jours donnait beaucoup trop de crédits pour son prix | L'agent ne connaissait pas encore le coût par crédit | Donne le coût par crédit avant de demander des prix |
| Un pack web de 800 crédits ne rapportait que 20 % | À 40 crédits par dollar, il reste peu de marge même sans la part d'Apple | Marque-le comme juste dans le plan ; applique la formule à chaque produit, pas seulement aux nouveaux |

## Dépannage

| Symptôme | Cause | Correction |
|---|---|---|
| Le chiffre d'affaires est bon mais la dépense d'IA grimpe plus vite | Les gros utilisateurs consomment tous leurs crédits, les petits rachètent moins souvent | Fixe le prix pour l'usage complet ; regarde le profit par acheteur, pas par vente |
| Les versements font moins de 70 % des ventes | La TVA ou la taxe de vente (en général 15 % à 30 %) est prélevée avant qu'Apple te paie | Budgète la taxe à part de la marge de 10 % et garde de la marge au-dessus du seuil de rentabilité |
| Un pass est moins cher par crédit que ton offre web | Prix iOS copiés du web | Donne moins de crédits par dollar dans l'appli |
| Un changement de prix n'apparaît pas dans l'appli | Les changements de prix App Store et les caches prennent du temps | Vérifie le prix dans App Store Connect et dans la liste de produits de ton paywall |

## Sécurité

- **Ne mets pas de chiffres de coûts dans l'appli.** Les quantités de crédits et les prix vivent sur le serveur et dans App Store Connect ; l'appli n'affiche que ce que dit le serveur.
- **Garde les crédits côté serveur.** Le solde et le coût de chaque action doivent être décidés côté serveur, pour qu'une appli modifiée ne puisse pas s'accorder des crédits.
- **Relis les changements de prix comme du code.** Un mauvais chiffre dans la config d'un produit est une vraie perte à chaque vente jusqu'à ce que quelqu'un le remarque.

## Si tu utilises un agent IA pour ça

- **Donne-lui le coût par crédit et la commission dès le départ.** La première proposition de mon agent était fausse uniquement parce qu'il n'avait pas ces deux chiffres.
- **Demande le tableau, pas un prix unique.** Un script qui affiche profit et marge pour dix options te laisse choisir en voyant les compromis.
- **Valide les prix toi-même.** Laisse l'agent proposer, puis appliquer les changements dans App Store Connect ou RevenueCat seulement après ton accord. Le mien a demandé avant de changer quoi que ce soit.
- **Ne colle jamais de clés d'API des stores dans le chat.** Donne à l'agent des clés à portée limitée via sa configuration.

```text
Price my in-app credit passes. One AI credit costs me $<cost>. Assume Apple takes 30% and set aside 10% for fees, so I keep 60%. VAT or sales tax comes off on top, so leave margin for it.
1. List every product I sell (in-app and web) with price and credits, from <where they are defined>.
2. For each, print: AI cost if all credits are used, what I keep, profit at full use and margin.
3. Flag any product under <target>% margin at full use.
4. Propose new prices and credits at about <target>% margin, priced at .99 points, credits scaling with duration.
Don't change any product or price. Report a table and wait for my OK.
```

## Questions fréquentes

### Combien Apple prend-il sur les achats intégrés ?

La commission standard d'Apple est de 30 %. Les développeurs du Small Business Program peuvent payer 15 %, mais ça dépend de l'inscription et des revenus. Pour fixer tes prix, pars sur 30 % sauf si tu es sûr que le taux réduit tiendra.

### Faut-il fixer le prix des crédits d'IA pour l'usage moyen ou l'usage complet ?

Pour l'usage complet. Fixe le prix pour que chaque pass reste rentable même si tous les crédits sont dépensés. L'usage moyen est plus bas, donc le profit réel sort plus haut, et les gros utilisateurs ne peuvent jamais te mettre dans le rouge.

### Combien de crédits par dollar un pass in-app doit-il donner ?

Calcule-le avec `(keep − margin) ÷ cost per credit`. Dans l'exemple de cet article (60 % conservés, $0.02 par crédit), 30 crédits par dollar est le seuil de rentabilité et environ 15 crédits par dollar donnent à peu près 30 % de profit à pleine utilisation.

### Les prix in-app doivent-ils être plus élevés que ceux du web ?

Oui, par crédit. Les ventes in-app perdent 30 % pour Apple plus les frais, donc le même prix achète moins de crédits dans l'appli que sur le web. Dans l'exemple, les offres web donnent environ 25 crédits par dollar et les pass in-app environ 15.

### Dois-je changer en même temps les prix d'une ancienne appli ?

Pas forcément. Si les quantités de crédits sont définies par produit, la nouvelle appli peut avoir de nouveaux prix pendant que l'ancienne garde les siens. Traite l'ancienne appli comme une décision à part et note ce qui reste sur les anciens chiffres.

### La marge de 10 % pour les frais est-elle nécessaire ?

C'est mon choix, pas une règle d'Apple. Les remboursements et le traitement des paiements sont prélevés avant que tu sois payé, et une marge évite que tes prix dépendent du meilleur scénario. La TVA ou la taxe de vente (environ 20 % en moyenne) est à part, donc prévois-la aussi.

## Et ensuite ?

Pour voir comment ces pass deviennent un seul solde de crédits partagé entre deux applis et le web, lis [Comment partager un solde de crédits entre deux applis iOS et le web avec la monnaie virtuelle RevenueCat](/blogs/revenuecat-virtual-currency-shared-credits). Pour l'appli à laquelle appartiennent les pass, vois [Comment créer une appli d'édition vidéo pour iPhone](/blogs/build-video-editor-app-iphone-swiftui), et pour le cas où les utilisateurs apportent leur propre clé d'IA au lieu d'acheter des crédits, [le guide BYOK avec OpenRouter](/blogs/byok-openrouter-ai-agent-ios-app). Les pass se vendent dans l'AI Video Editor de [Subclip](subclip:inline-pricing-passes).

Pour savoir si un guide comme celui-ci se classe et se fait citer dans les réponses des IA, [Rankizz](rankizz:inline-guide-tracking) suit les mots-clés et les citations dans les moteurs IA.
