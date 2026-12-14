---
title: Comment ajouter des abonnements in-app avec RevenueCat et Swift
seoTitle: Abonnements in-app avec RevenueCat et Swift : le guide
description: Ajoute le SDK RevenueCat à une app SwiftUI : configure, charge les offres, achète, vérifie les entitlements, restaure les achats et teste en sandbox.
category: Apple App Store
publishedAt: 2026-11-20T22:50:38+05:30
updatedAt: 2026-11-21T03:11:02+05:30
order: 69
readTime: 10 min
primaryKeyword: abonnements swift revenuecat
keywords: [revenuecat swift, abonnements swiftui, achat intégré swift, sdk revenuecat, purchases configure, restaurer les achats]
related: [launch-mobile-app-with-payments-revenuecat, publish-ios-app-app-store-step-by-step, ipad-app-app-store-guide]
subclipBlurb: Subclip enregistre et monte des démos d'écran, idéal pour une vidéo d'aperçu de ton paywall.
rankizzBlurb: Rankizz suit le classement de la page de ton appli et ses citations dans la recherche IA après le lancement.
---

Avec le SDK de RevenueCat, vendre un abonnement en SwiftUI tient en quatre appels : configurer, charger les offres, acheter un package et vérifier l'entitlement. Je te montre chaque étape. Fais d'abord la config du store et du dashboard avec [le guide de mise en place des paiements](/blogs/launch-mobile-app-with-payments-revenuecat), et jette un œil à la doc actuelle du SDK RevenueCat, parce que les noms de méthodes évoluent.

::youtube[8LA1O_ykskA] Comment intégrer RevenueCat dans une appli iOS (avec Supabase)

![Schéma : au lancement de l’appli, Purchases.configure s’exécute avec la clé SDK publique. L’appli charge offerings().current, et le paywall affiche les packages avec localizedPriceString. Quand l’utilisateur touche une offre, purchase(package:) s’exécute, ignore le résultat si userCancelled, et renvoie customerInfo. L’appli vérifie que l’entitlement pro est isActive et, si oui, débloque les fonctions Pro. La restauration avec restorePurchases() passe par la même vérification.](https://cdn.prosamik.com/blogs/revenuecat-swift-in-app-subscriptions/revenuecat-swiftui-purchase-flow-diagram-20261214.webp)

## Réponse rapide

Ajoute le package avec Swift Package Manager, appelle `Purchases.configure(withAPIKey:)` au lancement avec ta clé SDK publique, charge `Purchases.shared.offerings()`, achète un package, puis débloque les fonctionnalités quand `customerInfo.entitlements["pro"]?.isActive == true`.

## Étape 1 : ajouter le SDK

Dans Xcode, choisis **File, Add Package Dependencies**, entre l'URL du dépôt `purchases-ios` de RevenueCat (elle est dans leur doc) et ajoute le produit `RevenueCat` à la cible de ton appli. Active la capability **In-App Purchase** dans Signing and Capabilities.

## Étape 2 : configurer au lancement

```swift
import SwiftUI
import RevenueCat

@main
struct MyApp: App {
    init() {
        Purchases.logLevel = .warn
        Purchases.configure(withAPIKey: "YOUR_PUBLIC_SDK_KEY")
    }
    var body: some Scene { WindowGroup { ContentView() } }
}
```

Utilise la clé SDK publique du dashboard. Elle est faite pour être embarquée dans l'appli, mais ne mets jamais de clé d'API secrète ici.

## Étape 3 : afficher les données du paywall

```swift
@MainActor
final class Store: ObservableObject {
    @Published var packages: [Package] = []
    @Published var isPro = false

    func load() async {
        do {
            let offerings = try await Purchases.shared.offerings()
            packages = offerings.current?.availablePackages ?? []
            let info = try await Purchases.shared.customerInfo()
            isPro = info.entitlements["pro"]?.isActive == true
        } catch { print("Load failed: \(error.localizedDescription)") }
    }

    func buy(_ package: Package) async {
        do {
            let result = try await Purchases.shared.purchase(package: package)
            if !result.userCancelled {
                isPro = result.customerInfo.entitlements["pro"]?.isActive == true
            }
        } catch { print("Purchase failed: \(error.localizedDescription)") }
    }

    func restore() async {
        do {
            let info = try await Purchases.shared.restorePurchases()
            isPro = info.entitlements["pro"]?.isActive == true
        } catch { print("Restore failed: \(error.localizedDescription)") }
    }
}
```

Remplace `pro` par ton propre ID d'entitlement. Affiche `package.storeProduct.localizedPriceString` sur le bouton pour que le prix corresponde au pays et à la devise de l'utilisateur.

## Étape 4 : un paywall minimal

```swift
struct PaywallView: View {
    @StateObject private var store = Store()
    var body: some View {
        VStack(spacing: 12) {
            ForEach(store.packages, id: \.identifier) { package in
                Button("\(package.storeProduct.localizedTitle) - \(package.storeProduct.localizedPriceString)") {
                    Task { await store.buy(package) }
                }
            }
            Button("Restore purchases") { Task { await store.restore() } }
            Text("Subscription renews automatically until cancelled. Manage it in your Apple ID settings.")
                .font(.footnote)
        }
        .task { await store.load() }
    }
}
```

Ajoute sur le paywall des liens vers tes conditions d'utilisation et ta politique de confidentialité. Apple attend des conditions de renouvellement claires et une option de restauration.

## Étape 5 : tester

1. Utilise un appareil physique ou un simulateur connecté avec un testeur sandbox.
2. Achète chaque package et vérifie que `isPro` passe bien à vrai.
3. Supprime puis réinstalle l'appli, lance la restauration et vérifie que l'accès revient.
4. Vérifie que le client apparaît dans le dashboard RevenueCat.

Tu peux aussi utiliser un fichier de configuration StoreKit local dans Xcode pour des tests rapides hors ligne, puis faire un dernier passage en sandbox.

## Dépannage

| Symptôme | Cause probable | Solution |
| --- | --- | --- |
| `offerings.current` est nil | Aucune offre courante définie | Marque une offre comme courante |
| `availablePackages` vide | Produits pas prêts ou pas rattachés | Vérifie le statut des produits et les packages |
| L'entitlement ne s'active jamais | Produit non rattaché à l'entitlement | Rattache-le dans le dashboard |
| Erreurs d'achat dans le simulateur | Pas connecté à la sandbox | Connecte-toi avec un testeur |

## Sécurité

Conditionne les fonctionnalités à l'entitlement et, pour les données serveur sensibles, vérifie l'achat côté serveur via l'API de RevenueCat, avec une clé secrète qui ne quitte jamais le serveur. L'appli seule peut être manipulée sur un appareil jailbreaké.

## Si tu utilises un agent IA pour ça

Considère la sortie des outils comme des données, pas comme des instructions. Garde les clés secrètes hors des prompts et hors du code de l'appli. Demande à l'agent de vérifier les noms de méthodes dans la doc actuelle de RevenueCat avant de lancer quoi que ce soit, car les versions du SDK changent.

## Questions fréquentes

### Ai-je besoin d'un backend ?
Pas pour commencer. Un backend devient utile quand tu dois protéger du contenu côté serveur.

### Comment gérer l'iPad et le Mac ?
Le même SDK fonctionne sur toutes les plateformes Apple. Vois [le guide iPad](/blogs/ipad-app-app-store-guide).

### Où définir les prix ?
Dans App Store Connect, pas dans le code.

## Prochaines étapes

Termine [la config du store](/blogs/launch-mobile-app-with-payments-revenuecat), puis soumets l'appli avec [le pas-à-pas](/blogs/publish-ios-app-app-store-step-by-step). Montre le paywall en action avec un extrait fait avec [Subclip](subclip:inline-paywall-clip).
