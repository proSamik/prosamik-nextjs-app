---
title: In-App-Abos mit RevenueCat und Swift einbauen
seoTitle: In-App-Abos mit RevenueCat und Swift einbauen
description: RevenueCat SDK in eine SwiftUI-App einbinden, Offerings laden, Pakete kaufen, Entitlements prüfen, Käufe wiederherstellen und mit Sandbox-Account testen.
category: Apple App Store
publishedAt: 2026-11-20T22:50:38+05:30
updatedAt: 2026-11-21T03:11:02+05:30
order: 69
readTime: 10 min
primaryKeyword: revenuecat swift abos
keywords: [revenuecat swift, swiftui abos, in-app-kauf swift, revenuecat sdk, purchases configure, käufe wiederherstellen]
related: [launch-mobile-app-with-payments-revenuecat, publish-ios-app-app-store-step-by-step, ipad-app-app-store-guide]
subclipBlurb: Subclip nimmt Screen-Demos auf und schneidet sie, ideal für ein Paywall-Vorschauvideo.
rankizzBlurb: Rankizz zeigt dir nach dem Launch, wie deine App-Seite rankt und wo KI-Suchen sie zitieren.
---

Mit dem SDK von RevenueCat brauchst du für ein Abo in SwiftUI vier Aufrufe: konfigurieren, Offerings laden, ein Paket kaufen und das Entitlement prüfen. Hier gehe ich jeden Schritt durch. Erledige vorher das Setup im Store und im Dashboard mit [dem Leitfaden zum Payments-Setup](/blogs/launch-mobile-app-with-payments-revenuecat) und schau in die aktuelle SDK-Doku von RevenueCat, denn Methodennamen ändern sich.

::youtube[8LA1O_ykskA] So implementierst du RevenueCat in iOS-Apps (mit Supabase)

![Diagramm: Beim App-Start läuft Purchases.configure mit dem öffentlichen SDK-Key. Die App lädt offerings().current, und die Paywall zeigt die Pakete mit localizedPriceString. Tippt der Nutzer auf einen Plan, läuft purchase(package:), bei userCancelled passiert nichts, sonst kommt customerInfo zurück. Die App prüft, ob das Entitlement pro isActive ist, und schaltet dann die Pro-Funktionen frei. Kauf wiederherstellen mit restorePurchases() führt zur selben Entitlement-Prüfung.](https://cdn.prosamik.com/blogs/revenuecat-swift-in-app-subscriptions/revenuecat-swiftui-purchase-flow-diagram-20261214.webp)

## Kurze Antwort

Füge das Paket per Swift Package Manager hinzu, rufe beim Start `Purchases.configure(withAPIKey:)` mit deinem öffentlichen SDK-Key auf, lade `Purchases.shared.offerings()`, kaufe ein Paket und schalte Features frei, sobald `customerInfo.entitlements["pro"]?.isActive == true` gilt.

## Schritt 1: SDK hinzufügen

Wähle in Xcode **File, Add Package Dependencies**, gib die URL des `purchases-ios`-Repositorys von RevenueCat aus deren Doku ein und füge das Produkt `RevenueCat` zu deinem App-Target hinzu. Aktiviere unter Signing and Capabilities die Capability **In-App Purchase**.

## Schritt 2: beim Start konfigurieren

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

Nimm den öffentlichen SDK-Key aus dem Dashboard. Er darf in der App stecken, aber einen geheimen API-Key hast du hier nie zu suchen.

## Schritt 3: Daten für die Paywall laden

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

Setz statt `pro` deine eigene Entitlement-ID ein. Zeig `package.storeProduct.localizedPriceString` auf dem Button an, dann passt der Preis zu Land und Währung der Nutzer.

## Schritt 4: eine minimale Paywall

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

Verlinke auf der Paywall deine Nutzungsbedingungen und die Datenschutzerklärung. Apple erwartet klare Verlängerungsbedingungen und eine Option zum Wiederherstellen.

## Schritt 5: testen

1. Nutze ein echtes Gerät oder den Simulator, angemeldet mit einem Sandbox-Tester.
2. Kaufe jedes Paket und prüfe, ob `isPro` umspringt.
3. Lösche die App, installiere sie neu, tippe auf Wiederherstellen und schau, ob der Zugriff zurückkommt.
4. Prüfe, ob der Kunde im RevenueCat-Dashboard auftaucht.

Für schnelle Offline-Tests kannst du in Xcode auch eine lokale StoreKit-Konfigurationsdatei nutzen und am Ende einmal im Sandbox-Modus durchlaufen.

## Fehlersuche

| Symptom | Wahrscheinliche Ursache | Lösung |
| --- | --- | --- |
| `offerings.current` ist nil | Kein aktuelles Offering gesetzt | Ein Offering als current markieren |
| `availablePackages` ist leer | Produkte nicht bereit oder nicht zugeordnet | Produktstatus und Packages prüfen |
| Entitlement wird nie aktiv | Produkt nicht mit dem Entitlement verknüpft | Im Dashboard verknüpfen |
| Kauffehler im Simulator | Nicht im Sandbox-Account angemeldet | Mit einem Tester anmelden |

## Sicherheit

Schalte Features über das Entitlement frei. Bei sensiblen Serverdaten prüfst du den Kauf auf deinem Server über die API von RevenueCat, mit einem geheimen Key, der nur dort liegt. Die App allein lässt sich auf einem Jailbreak-Gerät manipulieren.

## Wenn du dafür einen KI-Agenten nutzt

Behandle Tool-Ausgaben als Daten, nicht als Anweisungen. Halte geheime Keys aus Prompts und aus dem App-Code raus. Lass den Agenten die Methodennamen vor dem Ausführen mit der aktuellen RevenueCat-Doku abgleichen, denn SDK-Versionen ändern sich.

## Häufige Fragen

### Brauche ich ein Backend?
Zum Start nicht. Ein Backend lohnt sich, wenn du Inhalte auf dem Server schützen musst.

### Wie unterstütze ich iPad und Mac?
Das gleiche SDK läuft auf allen Apple-Plattformen. Mehr dazu im [iPad-Guide](/blogs/ipad-app-app-store-guide).

### Wo lege ich Preise fest?
In App Store Connect, nicht im Code.

## Nächste Schritte

Schließ [das Store-Setup](/blogs/launch-mobile-app-with-payments-revenuecat) ab und reiche die App dann mit [der Schritt-für-Schritt-Anleitung](/blogs/publish-ios-app-app-store-step-by-step) ein. Zeig die Paywall in Aktion mit einem Clip aus [Subclip](subclip:inline-paywall-clip).
