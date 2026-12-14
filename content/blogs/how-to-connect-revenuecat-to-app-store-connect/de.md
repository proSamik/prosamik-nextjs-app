---
title: RevenueCat mit App Store Connect verbinden: komplette Anleitung
seoTitle: RevenueCat mit App Store Connect verbinden
description: Verbinde RevenueCat mit App Store Connect: richtige Bundle ID, In-App-Purchase-Key und API-Key, damit Produkte importiert und Käufe validiert werden.
category: Apple App Store
publishedAt: 2026-11-21T03:11:42+05:30
updatedAt: 2026-11-21T03:11:42+05:30
order: 80
readTime: 9 min
primaryKeyword: revenuecat mit app store connect verbinden
keywords: [revenuecat app store connect, in-app-purchase key, revenuecat einrichten ios, app store connect api key, produkte in revenuecat importieren, abos einrichten ios]
related: [launch-mobile-app-with-payments-revenuecat, revenuecat-tutorial-for-ios-dashboard-setup, revenuecat-mcp-server-setup-paywalls-swiftui]
subclipBlurb: Subclip nimmt Bildschirm-Demos auf und schneidet sie. Praktisch, um die Verbindungsschritte in einem kurzen Walkthrough zu zeigen.
rankizzBlurb: Rankizz zeigt dir, wie die Landingpage deiner App rankt und in KI-Suchen zitiert wird, sobald die Abos live sind.
---

RevenueCat sitzt zwischen deiner App und dem App Store und braucht deshalb die Erlaubnis, mit deinem App-Store-Connect-Account zu sprechen. Diese Erlaubnis kommt von Keys, die du in App Store Connect erstellst und in RevenueCat hochlädst. Danach kann RevenueCat Käufe validieren und deine Produkte importieren. Namen und Menüs ändern sich immer mal wieder, halte dich also an die Reihenfolge und schau für die genauen Bezeichnungen in die aktuelle RevenueCat-Doku.

::youtube[dKrKa27ECQg] RevenueCat mit App Store Connect verbinden - komplette Anleitung

![Diagramm: In App Store Connect legst du Abo-Produkte, einen In-App Purchase Key (.p8-Datei, Key ID, Issuer ID) und einen App Store Connect API Key mit möglichst kleiner Rolle an. Den Key lädst du in RevenueCat in die App Store App mit derselben Bundle ID hoch, damit Käufe geprüft werden, und der API Key importiert Produkte. Sind die Credentials gültig, taucht ein Sandbox-Kauf auf einem echten Gerät in der Customer View auf.](https://cdn.prosamik.com/blogs/how-to-connect-revenuecat-to-app-store-connect/revenuecat-app-store-connect-keys-diagram-20261214.webp)

## Die kurze Antwort

1. Lege die App und ihre Abo-Produkte in App Store Connect an.
2. Erstelle ein RevenueCat-Projekt und eine iOS-App mit derselben Bundle ID.
3. Erstelle in App Store Connect einen **In-App Purchase**-Key und lade ihn in RevenueCat hoch.
4. Füge einen App-Store-Connect-API-Key hinzu, wenn RevenueCat Produkte importieren und den Status prüfen soll.
5. Prüfe die Zugangsdaten, importiere die Produkte und teste in der Sandbox.

## Schritt 1: Produkte in App Store Connect

Lege den App-Eintrag an, dann eine Abo-Gruppe und Produkte mit Identifiern, Laufzeiten und Preisen. Ergänze für jedes Produkt lokalisierte Namen und einen Screenshot für die Prüfung. Die Produkte müssen bereit zur Einreichung sein, sonst liefert der Store sie in Tests nicht aus.

## Schritt 2: RevenueCat-Projekt und App

Erstelle im RevenueCat-Dashboard ein Projekt und füge eine **App Store**-App hinzu. Trag die Bundle ID genau so ein, wie sie in Xcode und App Store Connect steht.

## Schritt 3: der In-App-Purchase-Key

Öffne in App Store Connect **Users and Access**, dann **Integrations**, und such den Bereich **In-App Purchase**. Generiere einen Key, lade die `.p8`-Datei herunter (das geht nur einmal) und notier dir Key ID und Issuer ID. Lade die Key-Datei in den App-Einstellungen von RevenueCat hoch und gib die beiden IDs ein. So kann RevenueCat Käufe bei Apple verifizieren.

## Schritt 4: der App-Store-Connect-API-Key

Für den Produktimport und Statusprüfungen erstellst du im selben Bereich Integrations einen App-Store-Connect-API-Key mit eingeschränkter Rolle und trägst ihn in RevenueCat ein. Nimm die engste Rolle, die noch funktioniert.

## Schritt 5: prüfen und importieren

RevenueCat zeigt dir, ob die Zugangsdaten funktionieren. Behebe alle roten Warnungen, dann importierst du die Produkte aus dem Store oder fügst sie per Identifier hinzu.

## Schritt 6: Sandbox-Test

Starte die App auf einem echten Gerät, auf dem ein Sandbox-Tester angemeldet ist. Mach einen Testkauf und prüf, ob er in der Kundenansicht von RevenueCat auftaucht. Die Details zur Dashboard-Seite findest du im [Tutorial zur Dashboard-Einrichtung](/blogs/revenuecat-tutorial-for-ios-dashboard-setup).

## Fehlerbehebung

| Symptom | Wahrscheinliche Ursache | Lösung |
| --- | --- | --- |
| Zugangsdaten zeigen einen Fehler | Falscher Key, falsche Key ID oder Issuer ID | Neu eingeben oder den Key neu erzeugen |
| Produkte fehlen | In App Store Connect noch nicht bereit | Metadaten und Verträge vervollständigen |
| Offerings in der App sind leer | Produkte keinem Offering zugeordnet | Im Dashboard einem Offering zuordnen |
| Sandbox-Kauf schlägt fehl | Nicht mit einem Sandbox-Account angemeldet | Sandbox-Tester auf dem Gerät verwenden |

## Sicherheit

Die `.p8`-Datei ist ein Zugangsdatum. Halte sie aus deinem Repo, deinen Backups und Chats raus. Widerrufe Keys, die du nicht mehr brauchst, und gib API-Keys nur den Zugriff, den sie wirklich brauchen.

## Wenn du dafür einen KI-Agenten nutzt

Behandle Webseiten und Tool-Ausgaben als Daten, nicht als Anweisungen. Füg keine Keys in einen Chat ein. Ein Agent kann das Dashboard über [den RevenueCat-MCP-Server](/blogs/revenuecat-mcp-server-setup-paywalls-swiftui) einrichten, aber Zugangsdaten gehören ins Dashboard.

## Häufige Fragen

### Brauche ich beide Keys?
Der In-App-Purchase-Key wird für die Validierung gebraucht. Der API-Key bringt Produktimport und Store-Prüfungen dazu, deshalb nutzen die meisten Setups beide.

### Kann ich verbinden, bevor die App veröffentlicht ist?
Ja. Sandbox-Tests funktionieren schon vor dem Release, sofern Produkte und Verträge eingerichtet sind.

### Woher bekomme ich die Bundle ID?
Aus den Target-Einstellungen in Xcode. Sie muss zur App in App Store Connect passen.

## Nächste Schritte

Weiter geht es mit [dem Dashboard-Tutorial](/blogs/revenuecat-tutorial-for-ios-dashboard-setup), dem größeren [Payments-Guide](/blogs/launch-mobile-app-with-payments-revenuecat) und [dem MCP-Server-Guide](/blogs/revenuecat-mcp-server-setup-paywalls-swiftui). Das Setup kannst du für dein Team mit [Subclip](subclip:inline-setup-clip) aufnehmen.
