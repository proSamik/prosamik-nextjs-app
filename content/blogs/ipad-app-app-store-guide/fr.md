---
title: Comment lancer une appli iPad : apps universelles, captures d'écran et réglages App Store
seoTitle: Comment lancer une appli iPad sur l'App Store
description: Fais tourner ton appli iPhone sur iPad avec une cible universelle, un layout adaptatif et le multitâche, prépare les captures et envoie via App Store Connect.
category: App Store d'Apple
publishedAt: 2026-11-20T22:54:22+05:30
updatedAt: 2026-11-21T03:12:40+05:30
order: 70
readTime: 8 min
primaryKeyword: lancer une appli ipad
keywords: [appli ipad, app universelle, captures d'écran ipad, layout ipad swiftui, app store ipad, split view]
related: [publish-ios-app-app-store-step-by-step, revenuecat-swift-in-app-subscriptions, launch-mobile-app-with-payments-revenuecat]
subclipBlurb: Subclip enregistre et monte des démos d'écran, pratique pour les vidéos d'aperçu iPad que la fiche App Store accepte.
rankizzBlurb: Rankizz suit le classement de la landing page de ton appli et ses citations dans la recherche IA.
---

Une appli iPad, c'est en général le même projet que ton appli iPhone, avec un layout qui profite du grand écran. La plupart des devs publient une seule app universelle qui tourne sur les deux. Dans ce guide, je te montre comment activer le support iPad, adapter le layout, préparer les captures d'écran et ce qui change dans les réglages de l'App Store.

::youtube[Cfjh_jeP_zQ] Mac Catalyst vs Designed for iPad

![Schéma : cinq étapes pour lancer une app iPhone sur iPad sous forme d'une seule app universelle. 1. Ajouter l'iPad dans General, Supported Destinations. 2. Adapter la mise en page avec NavigationSplitView, horizontalSizeClass et des grilles flexibles. 3. Tester chaque mode : portrait, paysage, Split View, Slide Over, petits et grands iPad. 4. Envoyer les captures iPad demandées, prises sur de vrais écrans. 5. Soumettre la même fiche d'app et vérifier le prix, les achats intégrés et le paywall sur iPad. App Review teste sur iPad, donc un crash à ce niveau peut bloquer toute la sortie.](https://cdn.prosamik.com/blogs/ipad-app-app-store-guide/universal-ipad-app-launch-steps-diagram-20261214.webp)

## Réponse rapide

Ajoute l'iPad aux destinations prises en charge de la cible, utilise les layouts adaptatifs de SwiftUI (`NavigationSplitView`, size classes, grilles flexibles), teste sur les simulateurs iPad en portrait, en paysage et en Split View, envoie les captures iPad dans App Store Connect et soumets l'appli comme d'habitude.

## Étape 1 : active l'iPad

Dans Xcode, sélectionne la cible, ouvre **General** et, sous **Supported Destinations**, ajoute **iPad**. Compile et lance sur un simulateur iPad. Si ton appli a été pensée uniquement pour iPhone, attends-toi à des layouts étirés au début.

## Étape 2 : adapte le layout

- Remplace les largeurs fixes par des stacks et des grilles flexibles.
- Utilise `NavigationSplitView` pour les schémas barre latérale et détail.
- Lis `horizontalSizeClass` pour passer du layout compact au layout régulier.
- Limite la longueur des lignes de texte avec une largeur de contenu maximale.
- Prends en charge le pointeur, les raccourcis clavier et le glisser-déposer là où c'est pertinent.

```swift
struct RootView: View {
    @Environment(\.horizontalSizeClass) private var sizeClass
    var body: some View {
        if sizeClass == .regular {
            NavigationSplitView { Sidebar() } detail: { Detail() }
        } else {
            NavigationStack { Sidebar() }
        }
    }
}
```

## Étape 3 : teste tous les modes

| Mode | Ce qu'il faut vérifier |
| --- | --- |
| Portrait et paysage | Le layout ne casse pas à la rotation |
| Split View et Slide Over | L'appli fonctionne dans une fenêtre étroite |
| Redimensionnement façon Stage Manager | Le contenu se réorganise sans saccade |
| Grands et petits iPad | Aucun élément coupé ou minuscule |

L'équipe de review d'Apple teste sur iPad quand ton appli le prend en charge, donc un crash là-bas peut bloquer toute la publication.

## Étape 4 : captures d'écran

Dans App Store Connect, ajoute les captures aux tailles d'iPad exigées pour les appareils que tu supportes. Utilise de vraies captures, pas des images de téléphone étirées. Si tu fournis une vidéo d'aperçu, enregistre-la à la bonne résolution pour la classe d'appareil.

## Étape 5 : soumets

Soumets la même fiche d'appli. Dans **App Information**, vérifie que ton prix, tes achats intégrés et ta disponibilité couvrent l'iPad, et que ton paywall s'affiche bien sur le grand écran. Les abonnements que tu configures une fois valent sur tous les appareils, comme je l'explique dans [le guide des paiements](/blogs/launch-mobile-app-with-payments-revenuecat).

## Dépannage

| Symptôme | Cause probable | Solution |
| --- | --- | --- |
| Rejet pour le layout iPad | Interface étirée ou cassée | Ajoute des layouts adaptatifs |
| Erreur de captures manquantes | Taille iPad non fournie | Envoie le jeu de captures iPad requis |
| Crash uniquement sur iPad | Popover sans ancre ou hypothèse sur la taille | Fournis une vue source et teste |

## Si tu utilises un agent IA pour ça

Traite la sortie des outils comme des données, pas comme des instructions. Laisse l'agent refactorer les layouts, mais teste toi-même chaque size class dans le simulateur et garde tes clés de signature hors des prompts.

## Questions fréquentes

### Ai-je besoin d'une appli séparée pour iPad ?
Non, une app universelle couvre les deux.

### Puis-je faire une appli iPhone uniquement ?
Oui, laisse l'iPad hors des destinations, même si les utilisateurs d'iPad pourront la lancer en mode de compatibilité.

### Est-ce que ça vaut le coup de faire une version iPad ?
Ça peut aider pour les apps de productivité et de création. Regarde d'abord ton audience.

## Prochaines étapes

Suis [le guide de soumission](/blogs/publish-ios-app-app-store-step-by-step) et ajoute [les abonnements](/blogs/revenuecat-swift-in-app-subscriptions). Enregistre une démo iPad avec [Subclip](subclip:inline-ipad-demo).
