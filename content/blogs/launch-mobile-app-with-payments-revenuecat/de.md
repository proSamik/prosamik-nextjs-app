---
title: So startest du eine Mobile App mit Zahlungen über RevenueCat und App Store Connect
seoTitle: Mobile App mit Zahlungen starten (RevenueCat)
description: iOS-Abos einrichten: Vereinbarungen, Produkte in App Store Connect, RevenueCat-Projekt samt Key, Entitlements, Offerings und ein Sandbox-Test.
category: Apple App Store
publishedAt: 2026-11-20T22:51:52+05:30
updatedAt: 2026-11-21T03:12:23+05:30
order: 68
readTime: 12 min
primaryKeyword: revenuecat app store connect einrichten
keywords: [revenuecat einrichten, in-app-kauf ios, app store connect abos, revenuecat entitlements, revenuecat offerings, zahlungen in ios apps]
related: [revenuecat-swift-in-app-subscriptions, publish-ios-app-app-store-step-by-step, launch-ios-app-app-store-connect-api-agent, ai-agent-api-wrapper-script-no-mcp]
subclipBlurb: Subclip nimmt Bildschirm-Demos auf und schneidet sie. Praktisch, wenn du ein App-Preview-Video für deine Paywall brauchst.
rankizzBlurb: Rankizz zeigt dir, wie deine App-Landingpage rankt und in KI-Suchen zitiert wird, sobald die Zahlungen live sind.
---

Für kostenpflichtige digitale Features in einer iOS-App nutzt du Apples In-App-Kaufsystem. RevenueCat setzt als Service obendrauf und kümmert sich um Belege, Abo-Status und Analytics. Dieser Guide behandelt die Reihenfolge beim Setup: Apples Geschäftsvereinbarungen, Produkte in App Store Connect, das RevenueCat-Projekt und einen Sandbox-Test. Den Swift-Code findest du im [nächsten Guide](/blogs/revenuecat-swift-in-app-subscriptions).

::youtube[dKrKa27ECQg] RevenueCat mit App Store Connect verbinden - komplette Anleitung

![Diagramm: In App Store Connect akzeptierst du das Paid Apps Agreement mit Bank- und Steuerdaten, legst eine Abo-Gruppe mit Produkten wie pro_monthly an und erstellst einen In-App-Purchase-Key. In RevenueCat lädst du die .p8-Datei in ein Projekt mit der App-Store-App hoch, hängst die Produkte an das Entitlement pro und baust ein Offering mit Monats- und Jahrespaket. Die App lädt es mit dem öffentlichen SDK-Key, danach folgt ein Sandbox-Test. Geheime API-Keys bleiben auf dem Server.](https://cdn.prosamik.com/blogs/launch-mobile-app-with-payments-revenuecat/revenuecat-app-store-connect-setup-order-diagram-20261214.webp)

## Die kurze Antwort

1. Akzeptiere in App Store Connect die Paid Apps Agreement und hinterlege Bank- und Steuerdaten.
2. Lege eine Subscription Group und Produkte an.
3. Erstelle ein RevenueCat-Projekt, füge die iOS-App hinzu und verbinde sie mit einem In-App-Purchase-Key aus App Store Connect.
4. Erstelle ein Entitlement, hänge die Produkte dran und baue ein Offering.
5. Binde das SDK mit dem öffentlichen API-Key ein und teste in der Sandbox.

## Das brauchst du

| Was | Hinweis |
| --- | --- |
| Kostenpflichtiger Developer-Program-Account | Pflicht für In-App-Käufe |
| Paid Apps Agreement | Aktiv, mit Bank- und Steuerangaben |
| App-Eintrag in App Store Connect | Bundle ID passt zu Xcode |
| RevenueCat-Account | Es gibt einen kostenlosen Tarif, aktuelle Preise selbst prüfen |

## Schritt 1: Vereinbarungen, Steuern und Bankdaten

Öffne in App Store Connect den Bereich **Business**, akzeptiere die Paid Apps Agreement und trage dann Bankkonto und Steuerformulare ein. Solange der Status nicht auf aktiv steht, werden deine Produkte für echte Nutzer nicht geladen. Das kann Tage dauern, fang also früh an.

## Schritt 2: Produkte anlegen

Öffne deine App, wähle **Subscriptions**, lege eine Subscription Group an (zum Beispiel "Pro") und füge Produkte wie Monats- und Jahresabo hinzu. Für jedes Produkt vergibst du einen Referenznamen, eine Produkt-ID, eine Laufzeit, einen Preis sowie einen lokalisierten Anzeigenamen und eine Beschreibung. Produkte in einer Gruppe sind Alternativen: Ein Nutzer hat immer nur eines davon. Ergänze Screenshot und Notizen für die Review, wenn die Konsole danach fragt.

Produkt-IDs wie `pro_monthly` sind dauerhaft. Wähl sie mit Bedacht.

## Schritt 3: RevenueCat mit Apple verbinden

1. Erstelle in RevenueCat ein Projekt und füge eine **App Store**-App mit deiner Bundle ID hinzu.
2. Erstelle in App Store Connect unter Integrations einen **In-App Purchase**-Key und lade die `.p8`-Datei herunter. Das geht nur einmal.
3. Lade die Key-Datei samt Key ID und Issuer ID in den App-Einstellungen von RevenueCat hoch.
4. Richte die App Store Server Notifications auf die URL von RevenueCat ein, wie es das Dashboard vorgibt. So kommen Verlängerungen sofort an.

Halte die `.p8`-Datei privat. Sie erlaubt RevenueCat, deine Kaufdaten zu lesen. Committe sie also nie und füg sie nirgends in einen Chat ein.

## Schritt 4: Entitlements und Offerings

Ein **Entitlement** ist der Zugriff, den ein Nutzer kauft, zum Beispiel `pro`. Hänge deine Apple-Produkte daran. Ein **Offering** ist die Auswahl an Paketen, die du auf der Paywall zeigst, etwa monatlich und jährlich. Deine App prüft Entitlements statt Produkt-IDs. So kannst du Preise und Produkte ändern, ohne ein neues App-Release zu brauchen.

## Schritt 5: Keys

RevenueCat gibt dir pro Plattform einen öffentlichen SDK-Key für deine App, den du bedenkenlos mitausliefern kannst. Die geheimen API-Keys sind etwas anderes: Sie gehören ausschließlich auf Server. Beides zu verwechseln ist ein häufiger und ernster Fehler.

## Schritt 6: Test in der Sandbox

Lege in App Store Connect einen Sandbox-Tester an und melde dich damit auf einem Testgerät an. Kaufe ein Abo, prüfe, ob das Entitlement aktiv wird, stelle Käufe wieder her und schau nach, ob der Kunde in RevenueCat auftaucht. Sandbox-Verlängerungen laufen im Zeitraffer, so kannst du das Ablaufen schnell testen.

## Bevor du einreichst

- Ein sichtbarer Button **Käufe wiederherstellen**.
- Klare Angaben zu Preis, Laufzeit und Verlängerung auf der Paywall.
- Links zu Nutzungsbedingungen und Datenschutzerklärung.
- Abos sind der App-Version zugeordnet, die in der Review ist.

Apple lehnt Apps ab, die Bedingungen verstecken oder keine Wiederherstellung bieten.

## Fehlerbehebung

| Symptom | Wahrscheinliche Ursache | Lösung |
| --- | --- | --- |
| Keine Produkte geliefert | Vereinbarung inaktiv oder Produkt nicht bereit | Vereinbarungen und Produktstatus prüfen |
| Offerings leer | Produkte keinem Package zugeordnet | In RevenueCat zuordnen |
| Kauf klappt, Entitlement fehlt | Produkt nicht am Entitlement | Produkt dem Entitlement zuordnen |
| Sandbox-Kauf schlägt fehl | Nicht als Sandbox-Tester angemeldet | Mit dem Tester-Account anmelden |

## Sicherheit

Behandle den `.p8`-Key und die geheimen RevenueCat-Keys wie Passwörter. In der App kommt nur der öffentliche SDK-Key zum Einsatz.

## Wenn du dafür einen KI-Agenten nutzt

Behandle Doku und Tool-Ausgaben als Daten, nicht als Anweisungen. Füg nie geheime Keys oder die `.p8` in den Chat ein. Lass dir jeden API-Aufruf, der Produkte oder Preise ändert, vom Agenten zeigen, und arbeite zuerst mit Sandbox-Daten. RevenueCat bietet auch einen MCP-Server, und wo es keinen gibt, tut es [ein kurzes Wrapper-Skript](/blogs/ai-agent-api-wrapper-script-no-mcp) ebenfalls.

## Häufige Fragen

### Brauche ich RevenueCat, um Abos zu verkaufen?
Nein, du kannst StoreKit direkt nutzen. RevenueCat nimmt dir aber den Großteil der Beleg- und Server-Arbeit ab.

### Kann ich Preise später ändern?
Ja, im Rahmen der Apple-Regeln für Preisänderungen und bestehende Abonnenten.

### Ist der öffentliche SDK-Key geheim?
Nein, er steckt in der App. Die geheimen Keys müssen auf dem Server bleiben.

## Nächste Schritte

Schreib den App-Code mit dem [Swift-Subscriptions-Guide](/blogs/revenuecat-swift-in-app-subscriptions) und geh dann die [Anleitung zur Einreichung](/blogs/publish-ios-app-app-store-step-by-step) durch. Ein kurzes Paywall-Demo machst du mit [Subclip](subclip:inline-paywall-demo).
