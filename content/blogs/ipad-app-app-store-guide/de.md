---
title: iPad-App veröffentlichen: Universal App, Screenshots und App-Store-Setup
seoTitle: iPad-App im App Store veröffentlichen
description: So läuft deine iPhone-App auch auf dem iPad: Universal Target, adaptive Layouts, Multitasking, iPad-Screenshots und die Einreichung in App Store Connect.
category: Apple App Store
publishedAt: 2026-11-20T22:54:22+05:30
updatedAt: 2026-11-21T03:12:40+05:30
order: 70
readTime: 8 min
primaryKeyword: ipad app veröffentlichen
keywords: [ipad app, universal app, ipad screenshots, swiftui ipad layout, app store ipad, split view]
related: [publish-ios-app-app-store-step-by-step, revenuecat-swift-in-app-subscriptions, launch-mobile-app-with-payments-revenuecat]
subclipBlurb: Subclip nimmt Bildschirm-Demos auf und schneidet sie. Praktisch für die App-Vorschau-Clips, die der App-Store-Eintrag für iPad akzeptiert.
rankizzBlurb: Rankizz zeigt dir, wie die Landingpage deiner App rankt und wie oft die KI-Suche sie zitiert.
---

Eine iPad-App ist meistens dasselbe Projekt wie deine iPhone-App, nur mit einem Layout, das den größeren Bildschirm nutzt. Die meisten Entwickler liefern eine Universal App aus, die auf beiden Geräten läuft. Hier geht es darum, iPad-Support zu aktivieren, das Layout anzupassen, Screenshots vorzubereiten und die App-Store-Einstellungen, die sich ändern.

::youtube[Cfjh_jeP_zQ] Mac Catalyst vs. Designed for iPad

![Diagramm: fünf Schritte, um eine iPhone-App als universelle App auf das iPad zu bringen. 1. iPad unter General, Supported Destinations hinzufügen. 2. Das Layout mit NavigationSplitView, horizontalSizeClass und flexiblen Grids anpassen. 3. Jeden Modus testen: Hochformat, Querformat, Split View, Slide Over, kleine und große iPads. 4. Die nötigen iPad-Screenshots von echten Bildschirmen hochladen. 5. Denselben App-Eintrag einreichen und Preis, In-App-Käufe und Paywall auf dem iPad prüfen. App Review testet auf dem iPad, ein Absturz dort kann das ganze Release blockieren.](https://cdn.prosamik.com/blogs/ipad-app-app-store-guide/universal-ipad-app-launch-steps-diagram-20261214.webp)

## Die kurze Antwort

Füge iPad zu den Supported Destinations des Targets hinzu, nutze adaptive SwiftUI-Layouts (`NavigationSplitView`, Size Classes, flexible Grids), teste im iPad-Simulator im Hoch- und Querformat sowie in Split View, lade iPad-Screenshots in App Store Connect hoch und reiche wie gewohnt ein.

## Schritt 1: iPad aktivieren

Wähl in Xcode das Target aus, öffne **General** und füge unter **Supported Destinations** **iPad** hinzu. Bau die App und starte sie im iPad-Simulator. Wenn sie bisher nur für das iPhone gebaut war, sehen die Layouts zuerst gestreckt aus.

## Schritt 2: Layout anpassen

- Ersetze feste Breiten durch flexible Stacks und Grids.
- Nimm `NavigationSplitView` für Muster mit Sidebar und Detailansicht.
- Lies `horizontalSizeClass` aus, um zwischen kompaktem und regulärem Layout zu wechseln.
- Begrenze die Zeilenlänge von Text mit einer maximalen Inhaltsbreite.
- Unterstütze Zeigergeräte, Tastaturkürzel und Drag and Drop, wo es Sinn ergibt.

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

## Schritt 3: Jeden Modus testen

| Modus | Worauf du achten solltest |
| --- | --- |
| Hoch- und Querformat | Das Layout bricht beim Drehen nicht |
| Split View und Slide Over | Die App funktioniert in einem schmalen Fenster |
| Größenänderung wie im Stage Manager | Der Inhalt fließt sauber um |
| Große und kleine iPads | Nichts ist abgeschnitten oder winzig |

Apples Review-Team testet auf dem iPad, sobald deine App es unterstützt. Ein Absturz dort kann also den ganzen Release blockieren.

## Schritt 4: Screenshots

Lade in App Store Connect Screenshots für die iPad-Größen hoch, die für deine unterstützten Geräte verlangt werden. Nimm echte Bildschirme, keine gestreckten iPhone-Bilder. Wenn du ein Vorschauvideo mitgibst, nimm es in der richtigen Auflösung für die Geräteklasse auf.

## Schritt 5: Einreichen

Reiche denselben App-Eintrag ein. Prüf unter **App Information**, dass Preis, In-App-Käufe und Verfügbarkeit auch fürs iPad gelten und dass deine Paywall auf dem größeren Bildschirm funktioniert. Abos, die du einmal einrichtest, gelten geräteübergreifend, wie im [Payments-Guide](/blogs/launch-mobile-app-with-payments-revenuecat) beschrieben.

## Fehlerbehebung

| Symptom | Wahrscheinliche Ursache | Lösung |
| --- | --- | --- |
| Abgelehnt wegen iPad-Layout | Gestreckte oder kaputte Oberfläche | Adaptive Layouts einbauen |
| Fehler wegen fehlender Screenshots | iPad-Größe nicht hochgeladen | Das geforderte iPad-Set hochladen |
| Absturz nur auf dem iPad | Popover ohne Anker oder feste Größenannahme | Source View angeben und testen |

## Wenn du dafür einen KI-Agenten nutzt

Behandle die Ausgabe von Tools als Daten, nicht als Anweisungen. Lass den Agenten die Layouts umbauen, aber geh jede Size Class selbst im Simulator durch und halte Signing-Keys aus den Prompts raus.

## Häufige Fragen

### Brauche ich eine separate App fürs iPad?
Nein, eine Universal App deckt beides ab.

### Kann ich eine App nur fürs iPhone machen?
Ja, lass iPad einfach aus den Destinations weg. iPad-Nutzer können sie aber im Kompatibilitätsmodus starten.

### Lohnt sich das iPad den Aufwand?
Bei Produktivitäts- und Kreativ-Apps kann es sich lohnen. Schau dir vorher deine Zielgruppe an.

## Nächste Schritte

Geh [die Anleitung zur Einreichung](/blogs/publish-ios-app-app-store-step-by-step) durch und bau [Abos](/blogs/revenuecat-swift-in-app-subscriptions) ein. Nimm eine iPad-Demo mit [Subclip](subclip:inline-ipad-demo) auf.
