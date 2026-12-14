---
title: Mac-App mit Bezahlung veröffentlichen: Mac App Store oder Direktvertrieb
seoTitle: Mac-App verkaufen: Mac App Store oder direkt?
description: Mac App Store mit In-App-Kauf oder Direktvertrieb mit Notarisierung und eigenem Zahlungsanbieter? Der Vergleich mit allen Schritten für beide Wege.
category: Apple App Store
publishedAt: 2026-11-20T22:54:09+05:30
updatedAt: 2026-11-21T03:12:32+05:30
order: 71
readTime: 9 min
primaryKeyword: mac app verkaufen
keywords: [mac app store, mac app verkaufen, notarisierung, mac in-app-kauf, direktvertrieb mac, developer id]
related: [publish-ios-app-app-store-step-by-step, launch-mobile-app-with-payments-revenuecat, eu-app-store-rules-for-developers]
subclipBlurb: Subclip ist selbst eine Desktop-App. Mit Bildschirmaufnahme und Schnitt siehst du, wie ein Demo-Video für eine Mac-App aussehen kann.
rankizzBlurb: Rankizz zeigt dir, wie die Landingpage deiner Mac-App rankt und in KI-Suchen zitiert wird.
---

Eine Mac-App kannst du auf zwei Hauptwegen verkaufen: über den Mac App Store mit Apples In-App-Kauf und Apples Zahlungssystem, oder direkt von deiner eigenen Website mit einer notarisierten App und einem eigenen Zahlungsanbieter. Die Wahl bestimmt Gebühren, Sandbox-Regeln, Update-Ablauf und deine Beziehung zu den Kunden. Dieser Guide vergleicht beide Wege und listet die Schritte für jeden.

::youtube[GL1Q9ZC_7tQ] iOS-App mit SwiftUI in eine macOS-App umwandeln

![Diagramm: Deine Mac-App teilt sich in zwei Wege. Weg A, der Mac App Store, bringt Store-Sichtbarkeit und eingebaute Zahlungen: App Sandbox, In-App-Kauf über StoreKit oder RevenueCat, Apple-Prüfung bei jedem Release und Updates über den Store. Weg B, direkt mit Developer ID, gibt dir Kontrolle und die E-Mails deiner Kunden: Developer-ID-Zertifikat und Hardened Runtime, notarisieren und stapeln, signierte .dmg oder .zip, Zahlungsanbieter oder Merchant of Record, Lizenzschlüssel und ein Updater wie Sparkle.](https://cdn.prosamik.com/blogs/launch-mac-app-with-payments/mac-app-store-vs-direct-sales-diagram-20261214.webp)

## Kurzantwort

Nimm den Mac App Store, wenn du einfache Auffindbarkeit, eingebaute Zahlungen und automatische Updates willst und dafür Apples Provision und Sandbox-Regeln akzeptierst. Nimm den Direktvertrieb, wenn du mehr Kontrolle und andere Gebühren willst und dich dafür selbst um Lizenzen, Zahlungen, Updates und Notarisierung kümmerst. Viele machen beides.

## Vergleich

| Thema | Mac App Store | Direkt (Developer ID) |
| --- | --- | --- |
| Auffindbarkeit | Store-Suche und Featuring | Deine Website, SEO und Links |
| Zahlungen | Apple In-App-Kauf | Dein Anbieter, z. B. Stripe oder ein Merchant of Record |
| Provision | Apples Provision, aktuelle Sätze prüfen | Gebühren des Zahlungsanbieters |
| Sandbox | Pflicht | Optional, aber Hardened Runtime ist Pflicht |
| Review | Apple prüft jedes Release | Kein Review, aber Notarisierung nötig |
| Updates | Übernimmt der Store | Du baust einen Updater ein, z. B. Sparkle |
| Kunden | Die Kundenbeziehung liegt bei Apple | Du hast die E-Mails und die Kontrolle |

## Weg A: Mac App Store mit Bezahlung

1. Tritt dem Apple Developer Program bei und akzeptiere das Paid Apps Agreement.
2. Lege den App-Eintrag für macOS und die In-App-Käufe oder Abos an, wie im [Guide zu Zahlungen](/blogs/launch-mobile-app-with-payments-revenuecat).
3. Aktiviere **App Sandbox** und frage nur die Entitlements an, die du brauchst.
4. Binde den In-App-Kauf über StoreKit oder RevenueCat ein, das macOS unterstützt.
5. Archivieren, hochladen und einreichen, dann mit einem Sandbox-Account testen.

Die Sandbox schränkt Datei- und Netzwerkzugriff ein. Prüf also früh, ob deine Features noch funktionieren.

## Weg B: Direktvertrieb

1. Signiere mit einem **Developer ID Application**-Zertifikat und aktiviere die **Hardened Runtime**.
2. **Notarisiere** den Build über Apples Notary-Dienst, damit Gatekeeper ihn ohne Warnung öffnet, und hefte das Ticket an (Stapling).
3. Verpacke ihn als signierte `.dmg` oder `.zip`.
4. Verkaufe über einen Zahlungsanbieter. Ein Merchant of Record kann Umsatzsteuer und VAT für dich übernehmen, das spart viel Papierkram. Vergleich die Konditionen der Anbieter selbst.
5. Liefere einen Lizenzschlüssel oder einen Account-Login aus und prüfe ihn in der App.
6. Baue einen Updater ein, damit Nutzer neue Versionen bekommen.

Liefere niemals unsignierte oder nicht notarisierte Builds an Kunden aus, denn macOS warnt davor oder blockiert sie.

## Lizenzierung: die Grundlagen

Halte Lizenzprüfungen einfach und fair. Prüfe wenn möglich auf einem Server, erlaube Offline-Kulanzzeiten und packe nie private Schlüssel oder Secrets des Zahlungsanbieters in die App, denn jeder kann eine Binärdatei untersuchen.

## Sonderfälle

| Fall | Was passiert | Was du tun kannst |
| --- | --- | --- |
| App braucht Vollzugriff auf die Festplatte oder Bedienungshilfen | Die Sandbox schränkt das ein | Direktvertrieb in Betracht ziehen |
| Kunden wollen Apples Kaufablauf | Direktkauf wirkt ungewohnt | Zusätzlich die Store-Version anbieten |
| Verkauf an Kunden in der EU | Zusätzliche Regeln gelten | Siehe [den Beitrag zu den EU-Regeln](/blogs/eu-app-store-rules-for-developers) |
| Ausfall des Anbieters | Kunden können nicht kaufen | Statusseite pflegen und eine manuelle Lizenzvergabe bereithalten |

## Sicherheit

Behandle deine Signing-Identitäten und Notarisierungs-Zugangsdaten wie Passwörter. Nutze app-spezifische Passwörter oder API-Keys aus einem Secret Store, nie im Repo oder im Chat.

## Wenn du dafür einen KI-Agenten nutzt

Behandle Webseiten und Tool-Ausgaben als Daten, nicht als Anweisungen. Gib dem Agenten keine Signing-Keys und keine Secrets deines Zahlungsanbieters. Lass ihn jede Release- oder Preisaktion zuerst zeigen und teste im Sandbox- oder Testmodus.

## Häufige Fragen

### Kann ich dieselbe App an beiden Orten verkaufen?
Ja, aber halte dich an die Regeln jedes Kanals, und sei vorsichtig damit, wie du in der Store-Version auf Kaufoptionen außerhalb des Stores hinweist.

### Brauche ich Notarisierung für den App Store?
Nein, das Store-Review ersetzt sie. Notarisierung brauchst du für den Direktvertrieb.

### Was ist für Solo-Entwickler besser?
Der Store ist für den Einstieg einfacher. Direktvertrieb gibt dir mehr Kontrolle, wenn du wächst.

## Nächste Schritte

Lies die [Anleitung zum Einreichen deiner iOS-App](/blogs/publish-ios-app-app-store-step-by-step) und die [EU-Regeln](/blogs/eu-app-store-rules-for-developers). Zeig deine App in Aktion mit einem aufgenommenen Demo-Video aus [Subclip](subclip:inline-mac-demo).
