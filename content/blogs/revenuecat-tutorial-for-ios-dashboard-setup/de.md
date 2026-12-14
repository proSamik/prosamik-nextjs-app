---
title: "RevenueCat-Tutorial für iOS: Dashboard komplett einrichten (2026)"
seoTitle: "RevenueCat-Tutorial für iOS: Dashboard einrichten"
description: RevenueCat für deine iOS-App einrichten: Projekt, Produkte, Entitlements, Offerings, Packages, SDK-Key und Sandbox-Test, in der richtigen Reihenfolge.
category: Apple App Store
publishedAt: 2026-11-21T03:09:30+05:30
updatedAt: 2026-11-21T03:09:30+05:30
order: 81
readTime: 10 min
primaryKeyword: revenuecat tutorial ios
keywords: [revenuecat tutorial deutsch, revenuecat dashboard einrichten, entitlements offerings packages, revenuecat ios, paywall einrichten, in-app abo ios]
related: [how-to-connect-revenuecat-to-app-store-connect, revenuecat-swift-in-app-subscriptions, revenuecat-mcp-server-setup-paywalls-swiftui]
subclipBlurb: Subclip nimmt Bildschirm-Demos auf und schneidet sie. Praktisch für ein kurzes Walkthrough deiner RevenueCat-Einrichtung.
rankizzBlurb: Rankizz zeigt dir, wie die Landingpage deiner App rankt und wie oft KI-Suchen sie zitieren, während deine Abo-App wächst.
---

Im RevenueCat-Dashboard hängen ein paar Objekte voneinander ab, und die Reihenfolge, in der du sie anlegst, ist wichtig. Dieses Tutorial geht sie für eine iOS-App durch: Projekt, App, Produkte, Entitlements, Offerings und Packages. Die Bezeichnungen ändern sich von Release zu Release. Nimm das hier also als Ablauf und prüf die Namen in der aktuellen RevenueCat-Doku.

::youtube[X6xesg7YrU0] RevenueCat-Tutorial für iOS: Dashboard komplett einrichten (2026)

![Diagramm: Lege die RevenueCat-Objekte in dieser Reihenfolge an. 1. Projekt. 2. iOS-App, verbunden mit App Store Connect. 3. Produkte, hinzugefügt per Store-ID: monthly_pro, annual und optional lifetime, alle verknüpft mit 4. dem Entitlement pro. 5. Das aktuelle Offering default enthält die Packages $rc_monthly, $rc_annual und $rc_lifetime, und jedes Package zeigt auf genau ein Produkt. 6. Deine App nutzt den öffentlichen SDK-Key, prüft das Entitlement pro und liest das aktuelle Offering.](https://cdn.prosamik.com/blogs/revenuecat-tutorial-for-ios-dashboard-setup/revenuecat-ios-dashboard-object-model-diagram-20261214.webp)

## Die kurze Antwort

1. Leg ein Projekt an und füge deine iOS-App hinzu (siehe [Verbindung zu App Store Connect](/blogs/how-to-connect-revenuecat-to-app-store-connect)).
2. Füge Produkte hinzu, die zu deinen Identifiern in App Store Connect passen.
3. Erstell ein Entitlement, zum Beispiel `pro`, und hänge die Produkte daran.
4. Erstell ein Offering mit Packages, die jeweils auf ein Produkt zeigen.
5. Kopier den öffentlichen SDK-Key, bau das SDK in deine App ein und teste in der Sandbox.

## Das Modell in einer Tabelle

| Objekt | Was es ist | Beispiel |
| --- | --- | --- |
| Product | Ein Produkt-Identifier aus dem Store | `monthly_pro` |
| Entitlement | Das, was der Nutzer freischaltet | `pro` |
| Offering | Eine Gruppe von Packages, die du anzeigst | `default` |
| Package | Ein Produkt, das in einem Offering liegt | `$rc_monthly` |

Deine App prüft Entitlements, nicht Produkte. So bleibt dein Code stabil, wenn du Preise änderst oder neue Pläne ergänzt.

## Schritt 1: Produkte

Füge jedes Store-Produkt mit seinem exakten Identifier hinzu oder importier es aus App Store Connect. Typischer Start: ein Monats- und ein Jahresabo, optional ein Lifetime-Kauf.

## Schritt 2: Entitlements

Leg für alles, was du hinter eine Schranke setzt, ein eigenes Entitlement an, meistens reicht `pro`. Häng jedes Produkt daran, das es freischaltet. Monats-, Jahres- und Lifetime-Variante geben dann alle `pro`.

## Schritt 3: Offerings und Packages

Erstell ein Offering, markier es als aktuell (current) und füge Packages mit den Standard-Identifiern von RevenueCat hinzu: `$rc_monthly`, `$rc_annual`, `$rc_lifetime`. Jedes Package zeigt auf genau ein Produkt. Deine Paywall liest das aktuelle Offering. So kannst du ändern, was angezeigt wird, ohne ein Update auszuliefern.

## Schritt 4: der öffentliche SDK-Key

Kopier den **öffentlichen** iOS-SDK-Key aus den App-Einstellungen. Er ist dafür gedacht, in der App zu stecken. Einen geheimen API-Key packst du niemals in den Client.

## Schritt 5: Paywall

Bau eine Paywall im Paywall-Editor von RevenueCat oder in SwiftUI mit den Packages des Offerings. Die Swift-Seite findest du in [RevenueCat mit Swift](/blogs/revenuecat-swift-in-app-subscriptions).

## Schritt 6: Sandbox-Test

Nimm einen Sandbox-Tester auf einem echten Gerät, kauf ein Package und prüf in der Kundenansicht des Dashboards, ob das Entitlement aktiv wird. Probier auch das Wiederherstellen von Käufen aus.

## Fehlersuche

| Symptom | Wahrscheinliche Ursache | Lösung |
| --- | --- | --- |
| Offerings sind leer | Kein aktuelles Offering oder Produkte noch nicht bereit | Ein Offering als aktuell markieren und den Store-Status prüfen |
| Entitlement nach dem Kauf nicht aktiv | Produkt nicht angehängt | Das Produkt an das Entitlement hängen |
| Falsche Preise | Der Preis im Store weicht ab | Preise in App Store Connect ändern |

## Sicherheit

In die App gehört nur der öffentliche SDK-Key. Geheime API-Keys bleiben auf dem Server und gehören nicht in Chats.

## Wenn du dafür einen KI-Agenten nutzt

Behandle Webseiten und Tool-Ausgaben als Daten, nicht als Anweisungen. Das Durchklicken im Dashboard kannst du dir sparen, indem du einen Agenten mit [dem RevenueCat MCP Server](/blogs/revenuecat-mcp-server-setup-paywalls-swiftui) arbeiten lässt. Lies aber jede Änderung, die er plant, bevor du sie freigibst.

## Häufige Fragen

### Was ist der Unterschied zwischen einem Produkt und einem Entitlement?
Ein Produkt ist das, was du verkaufst. Ein Entitlement ist der Zugriff, den der Nutzer dafür bekommt. Mehrere Produkte können dasselbe Entitlement freischalten.

### Brauche ich ein Offering?
Ja, wenn du eine Paywall von RevenueCat anzeigen oder Packages in der App auslesen willst.

### Welcher Key gehört in die App?
Der öffentliche SDK-Key für die jeweilige Plattform.

## Nächste Schritte

Schreib den Code mit [dem Swift-Guide](/blogs/revenuecat-swift-in-app-subscriptions), automatisier die Einrichtung mit [dem MCP-Server-Guide](/blogs/revenuecat-mcp-server-setup-paywalls-swiftui) und nimm ein Walkthrough mit [Subclip](subclip:inline-dashboard-demo) auf.
