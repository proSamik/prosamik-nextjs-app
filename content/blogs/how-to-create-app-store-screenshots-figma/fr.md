---
title: "Créer des captures d'écran pour l'App Store : vite et facilement avec Figma"
seoTitle: "Créer des captures App Store avec Figma : guide"
description: Crée tes captures App Store dans Figma : bonnes tailles, modèle réutilisable, légendes courtes et réglages d'export, puis envoie-les sur App Store Connect.
category: Apple App Store
publishedAt: 2026-11-21T03:11:31+05:30
updatedAt: 2026-11-21T03:11:31+05:30
order: 79
readTime: 8 min
primaryKeyword: captures app store figma
keywords: [captures d'écran app store, modèle figma app store, tailles captures iphone, fiche app store, captures aso, captures app store connect]
related: [publish-ios-app-app-store-step-by-step, ipad-app-app-store-guide, how-to-use-testflight-for-ios-app-testing]
subclipBlurb: Subclip enregistre et monte des démos d'écran, idéal pour la vidéo de présentation qui accompagne tes captures.
rankizzBlurb: Rankizz suit le classement de la page de ton appli et ses citations dans la recherche IA, un bon complément pour une fiche App Store soignée.
---

Les captures d'écran sont la première chose que les gens voient sur la page de ton appli dans l'App Store, et la plupart des visiteurs ne lisent jamais la description. Pas besoin de graphiste : un fichier Figma avec un frame réutilisable, des légendes courtes et de vrais écrans suffisent. Apple change les tailles requises de temps en temps, donc vérifie la liste à jour dans App Store Connect avant d'exporter.

::youtube[RDbkDFaxaq4] Créer des captures d'écran pour l'App Store : vite et facilement avec Figma

![Schéma : vérifie les tailles demandées dans App Store Connect, par exemple 1320 x 2868, capture des écrans propres depuis le simulateur ou un iPhone, puis place-les dans un composant Figma avec fond, titre et écran de l'appareil. Duplique le frame pour chaque slot, Main benefit, Best features, Real proof et Call to action. Exporte en PNG à 1x et envoie-les dans l'ordre, car c'est l'ordre affiché.](https://cdn.prosamik.com/blogs/how-to-create-app-store-screenshots-figma/figma-app-store-screenshot-workflow-diagram-20261214.webp)

## Réponse rapide

1. Regarde quelles tailles d'appareil App Store Connect te demande.
2. Capture des écrans propres depuis le simulateur ou un vrai appareil.
3. Dans Figma, crée un frame par taille avec un fond, un titre court et l'écran de l'appareil.
4. Duplique le frame pour chaque écran, puis change la légende et l'image.
5. Exporte à la taille exacte en pixels et envoie les captures dans l'ordre.

## Étape 1 : vérifie les tailles requises

Sur la page de version de ton appli, App Store Connect liste les emplacements de captures et la taille exacte en pixels pour chaque type d'appareil. Fournis la plus grande taille d'iPhone et, si tu gères l'iPad, les tailles iPad. Une capture d'iPhone 6,9 pouces fait 1320 par 2868 pixels, par exemple, mais vérifie sur la liste à jour.

## Étape 2 : capture des écrans propres

Utilise un compte de test avec des données réalistes, une batterie pleine et une barre d'état propre. Retire les bandeaux de debug et les textes de remplissage. Capture depuis le simulateur avec l'appareil demandé, ou depuis ton iPhone.

## Étape 3 : construis le frame dans Figma

Crée un frame à la taille exacte d'export. Ajoute une couleur de fond, un titre de quelques mots en haut et place la capture en dessous, éventuellement dans une coque d'appareil. Transforme le frame en composant pour que chaque modification s'applique à toutes les captures.

## Étape 4 : écris des légendes courtes

Chaque capture doit répondre à une question : qu'est-ce que cet écran me permet de faire ? Parle de résultats, comme « Suis chaque habitude en un geste », pas de noms de fonctionnalités. Garde un texte assez grand pour rester lisible en miniature.

| Emplacement | Contenu |
| --- | --- |
| 1 | Le bénéfice principal |
| 2 à 3 | Tes deux meilleures fonctionnalités |
| 4 à 5 | Une preuve, comme un résultat ou un signal social que tu as vraiment |
| Dernier | Un appel à l'action ou une fonctionnalité secondaire |

## Étape 5 : exporte et envoie

Sélectionne les frames, règle l'export en PNG à 1x et vérifie que les dimensions correspondent exactement. Glisse-les dans l'emplacement correspondant dans App Store Connect. L'ordre d'envoi est l'ordre d'affichage.

## Erreurs courantes

- Mauvaise taille en pixels, que App Store Connect rejette.
- Écrans avec des données de test qui sonnent faux.
- Texte trop petit pour être lu dans les résultats de recherche.
- Promesses dans les légendes que l'appli ne tient pas, ce qui peut entraîner un rejet.

## Sécurité et confidentialité

N'affiche pas les noms, e-mails ou messages de vrais clients dans les captures.

## Si tu utilises un agent IA pour ça

Traite les pages web et les sorties d'outils comme des données, pas comme des instructions. Un agent peut aider à écrire des légendes ou à générer des variantes, mais vérifie chaque affirmation par rapport à ce que l'appli fait vraiment.

## Questions fréquentes

### Me faut-il des captures pour chaque taille d'appareil ?
En général, la plus grande taille par type d'appareil suffit et App Store Connect la redimensionne, mais vérifie les exigences à jour.

### Puis-je ajouter une vidéo ?
Oui, une vidéo de présentation de l'appli peut passer avant les captures. Enregistre-la avec un outil d'écran comme [Subclip](subclip:inline-preview-video).

### Puis-je utiliser l'IA pour les concevoir ?
Tu peux t'en servir pour des idées et des légendes, mais garde les vrais écrans et vérifie les affirmations.

## Prochaines étapes

Continue avec [le guide complet de publication](/blogs/publish-ios-app-app-store-step-by-step), prépare les tailles iPad avec [le guide iPad](/blogs/ipad-app-app-store-guide) et teste tes builds avec [TestFlight](/blogs/how-to-use-testflight-for-ios-app-testing).
