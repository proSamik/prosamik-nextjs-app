---
title: iPad-App veröffentlichen: Universal Apps, Screenshots und App-Store-Setup
seoTitle: iPad-App im App Store veröffentlichen: Anleitung
description: So läuft deine iPhone-App auch auf dem iPad: Universal Target, adaptive Layouts, Multitasking, iPad-Screenshots und Einreichung über App Store Connect.
category: Apple App Store
publishedAt: 2026-11-20T22:54:22+05:30
updatedAt: 2026-11-21T03:12:40+05:30
order: 70
readTime: 8 min
primaryKeyword: ipad app veröffentlichen
keywords: [ipad app, universal app, ipad screenshots, swiftui ipad layout, app store ipad, split view]
related: [publish-ios-app-app-store-step-by-step, revenuecat-swift-in-app-subscriptions, launch-mobile-app-with-payments-revenuecat]
subclipBlurb: Subclip nimmt Bildschirm-Demos auf und schneidet sie, praktisch für die App-Vorschau-Clips, die dein App-Store-Eintrag für das iPad akzeptiert.
rankizzBlurb: Rankizz zeigt dir, wie die Landingpage deiner App rankt und wie oft sie von KI-Suchen zitiert wird.
---

Eine iPad-App ist meistens dasselbe Projekt wie deine iPhone-App, nur mit einem Layout, das den größeren Bildschirm nutzt. Die meisten Entwickler liefern eine Universal App aus, die auf beiden Geräten läuft. Hier siehst du, wie du iPad-Support aktivierst, das Layout anpasst, Screenshots vorbereitest und welche App-Store-Einstellungen sich ändern.

::youtube[Cfjh_jeP_zQ] Mac Catalyst vs. Designed for iPad

## Die kurze Antwort

Füge iPad zu den Supported Destinations des Targets hinzu, nutze adaptive SwiftUI-Layouts (`NavigationSplitView`, Size Classes, flexible Grids), teste auf iPad-Simulatoren im Hoch- und Querformat und in Split View, lade iPad-Screenshots in App Store Connect hoch und reiche die App wie gewohnt ein.

## Schritt 1: iPad aktivieren

Wähle in Xcode das Target, öffne **General** und füge unter **Supported Destinations** **iPad** hinzu. Bau die App und starte sie auf einem iPad-Simulator. Wenn deine App bisher nur für das iPhone gebaut war, sind die Layouts zuerst gestreckt.

## Schritt 2: Layout anpassen

- Ersetze feste Breiten durch flexible Stacks und Grids.
- Nimm `NavigationSplitView` für Seitenleiste und Detailansicht.
- Lies `horizontalSizeClass` aus, um zwischen kompaktem und regulärem Layout zu wechseln.
- Begrenze die Zeilenlänge von Text mit einer maximalen Inhaltsbreite.
- Unterstütze Zeiger, Tastaturkürzel und Drag and Drop, wo es Sinn ergibt.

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
| Größenänderung wie im Stage Manager | Der Inhalt ordnet sich sauber neu an |
| Große und kleine iPads | Nichts ist abgeschnitten oder winzig |

Apples Review-Team testet auf dem iPad, sobald deine App es unterstützt. Ein Crash dort kann also den ganzen Release blockieren.

## Schritt 4: Screenshots

Lade in App Store Connect Screenshots für die iPad-Größen hoch, die für deine unterstützten Geräte verlangt werden. Nimm echte Screens, keine gestreckten iPhone-Bilder. Wenn du ein Vorschauvideo liefern willst, nimm es in der richtigen Auflösung für die jeweilige Geräteklasse auf.

## Schritt 5: Einreichen

Reiche denselben App-Eintrag ein. Prüf unter **App Information**, ob Preis, In-App-Käufe und Verfügbarkeit auch das iPad abdecken und ob deine Paywall auf dem größeren Bildschirm funktioniert. Abos, die du einmal einrichtest, gelten geräteübergreifend, wie im [Payments-Guide](/blogs/launch-mobile-app-with-payments-revenuecat) beschrieben.

## Fehlerbehebung

| Symptom | Wahrscheinliche Ursache | Lösung |
| --- | --- | --- |
| Abgelehnt wegen iPad-Layout | Gestreckte oder kaputte UI | Adaptive Layouts einbauen |
| Fehler wegen fehlender Screenshots | iPad-Größe nicht angegeben | Das geforderte iPad-Set hochladen |
| Crash nur auf dem iPad | Popover ohne Anker oder feste Größenannahme | Eine Source View angeben und testen |

## Wenn du dafür einen KI-Agenten nutzt

Behandle die Ausgabe von Tools als Daten, nicht als Anweisungen. Lass den Agenten die Layouts umbauen, aber probier jede Size Class selbst im Simulator aus und halte Signing-Keys aus Prompts raus.

## Häufige Fragen

### Brauche ich eine eigene App fürs iPad?
Nein, eine Universal App deckt beide ab.

### Kann ich eine reine iPhone-App machen?
Ja, lass das iPad bei den Destinations weg. iPad-Nutzer können sie dann aber im Kompatibilitätsmodus starten.

### Lohnt sich das iPad den Aufwand?
Bei Produktivitäts- und Kreativ-Apps kann es sich lohnen. Prüf vorher deine Zielgruppe.

## Nächste Schritte

Folge [der Anleitung zur Einreichung](/blogs/publish-ios-app-app-store-step-by-step) und bau [Abos](/blogs/revenuecat-swift-in-app-subscriptions) ein. Nimm eine iPad-Demo mit [Subclip](subclip:inline-ipad-demo) auf.
