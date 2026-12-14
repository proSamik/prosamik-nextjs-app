---
title: iOS-App im App Store veröffentlichen: Xcode und App Store Connect Schritt für Schritt
seoTitle: iOS-App im App Store veröffentlichen (Anleitung)
description: Der Weg für Einsteiger, eine iOS-App zu veröffentlichen: Developer-Account, Bundle ID, App Store Connect, Xcode-Archiv, TestFlight, Listing, Review und Release.
category: Apple App Store
publishedAt: 2026-11-20T22:50:45+05:30
updatedAt: 2026-11-21T03:12:15+05:30
order: 66
readTime: 12 min
primaryKeyword: ios app im app store veröffentlichen
keywords: [ios app veröffentlichen, app store connect, xcode archivieren, testflight, app store einreichen, apple developer program]
related: [launch-ios-app-app-store-with-codex, launch-ios-app-app-store-connect-api-agent, launch-mobile-app-with-payments-revenuecat, ipad-app-app-store-guide]
subclipBlurb: Subclip nimmt Bildschirm-Demos auf und schneidet sie. Ideal für die App-Preview-Videos und Walkthroughs, die du im App Store brauchst.
rankizzBlurb: Rankizz zeigt dir nach dem Launch, wie die Landingpage deiner App rankt und wie oft die KI-Suche sie zitiert.
---

Eine iOS-App zu veröffentlichen heißt: Du trittst dem Apple Developer Program bei, legst in App Store Connect einen App-Eintrag an, lädst einen Build aus Xcode hoch, füllst das Listing aus und reichst alles zur Prüfung ein. Diese Anleitung geht den ganzen Weg für ein erstes Release der Reihe nach durch. Bildschirme und Menünamen ändern sich mit jeder Xcode-Version. Nimm das hier also als Reihenfolge und schau für die genauen Bezeichnungen in Apples aktuelle Dokumentation.

::youtube[xAXPj7uLaQA] Meine erste iOS-App einreichen (Live-Walkthrough)

![Diagramm: Die Schritte zur Veröffentlichung in der richtigen Reihenfolge. 1, dem Apple Developer Program beitreten. 2, Bundle ID und App-Eintrag in App Store Connect anlegen. 3, in Xcode Signing, Version und Build setzen, dann Product, Archive. 4, hochladen und in TestFlight testen. 5, den Store-Eintrag mit Screenshots, Datenschutzangaben, Altersfreigabe und Preis ausfüllen. 6, zur Prüfung einreichen. Bei Freigabe manuell oder automatisch veröffentlichen, bei Ablehnung das genannte Problem im Resolution Center beheben und neu einreichen.](https://cdn.prosamik.com/blogs/publish-ios-app-app-store-step-by-step/ios-app-store-publishing-steps-diagram-20261214.webp)

## Die kurze Antwort

1. Tritt dem Apple Developer Program bei.
2. Lege eine App ID (Bundle Identifier) und einen App-Eintrag in App Store Connect an.
3. Setze in Xcode Bundle ID, Version und Build-Nummer, signiere mit deinem Team und archiviere.
4. Lade das Archiv hoch und teste es in TestFlight.
5. Vervollständige das Listing: Screenshots, Beschreibung, Datenschutzangaben, Altersfreigabe, Preis.
6. Reiche die App zur Prüfung ein und gib sie danach manuell oder automatisch frei.

Lieber erst zuschauen? [Meine erste iOS-App einreichen (Live-Walkthrough)](https://www.youtube.com/watch?v=xAXPj7uLaQA) zeigt den ganzen Ablauf am Bildschirm, und [die 8-Minuten-Checkliste zur Einreichung](https://www.youtube.com/watch?v=EcPdP5dnBa8) sagt dir, was du vorbereiten musst. Beide findest du auf [meinem YouTube-Kanal](https://www.youtube.com/@prosamik).

## Was du brauchst

| Was | Hinweis |
| --- | --- |
| Mitgliedschaft im Apple Developer Program | Kostet jährlich |
| Ein Mac mit aktuellem Xcode | Nötig, um iOS-Apps zu bauen und zu signieren |
| Eine funktionierende App | Läuft auf einem echten Gerät ohne Abstürze |
| URL zur Datenschutzerklärung | Für die meisten Apps Pflicht |
| Support-URL und Kontakt | Werden im Listing angezeigt |

## Schritt 1: dem Programm beitreten

Melde dich auf Apples Developer-Seite mit deiner Apple ID an. Als Einzelperson bist du schnell durch. Organisationen brauchen dagegen eine juristische Person und eine D-U-N-S-Nummer, das dauert länger. Aktiviere die Zwei-Faktor-Authentifizierung, Apple verlangt sie.

## Schritt 2: Bundle ID und App-Eintrag

Öffne in App Store Connect **Apps**, wähle **New App** und gib Plattform, Namen, Sprache, Bundle ID und SKU an. Die Bundle ID, etwa `com.example.myapp`, muss exakt zu Xcode passen und lässt sich später nicht mehr ändern. Der Name muss im Store einmalig sein und darf nur begrenzt lang sein.

## Schritt 3: Xcode einrichten

1. Öffne das Projekt und wähle das App-Target aus.
2. Wähle unter **Signing and Capabilities** dein Team und aktiviere automatisches Signieren.
3. Setze **Bundle Identifier**, **Version** (zum Beispiel 1.0.0) und **Build** (bei jedem Upload erhöhen).
4. Füge die Capabilities hinzu, die du brauchst, zum Beispiel Push-Benachrichtigungen oder In-App-Käufe.
5. Wähle **Any iOS Device** als Ziel und dann **Product, Archive**.

## Schritt 4: hochladen und testen

Wähle im Organizer-Fenster das Archiv aus und klicke auf **Distribute App**, um es zu App Store Connect hochzuladen. Die Verarbeitung dauert ein paar Minuten. Klappt der Upload aus Xcode nicht, zeigt dir [4 Wege, iOS-Apps zu App Store Connect hochzuladen](https://www.youtube.com/watch?v=KlkAi9ieboQ) Alternativen. Danach geht es zu TestFlight: Füge dich selbst als internen Tester hinzu und installiere den Build auf einem echten Gerät ([TestFlight verwenden](https://www.youtube.com/watch?v=NDiRMxNdEX8)). Behebe Abstürze, bevor die Reviewer sie sehen. Stürzt die App nur in TestFlight ab, hilft dir [warum deine iOS-App in TestFlight abstürzt](https://www.youtube.com/watch?v=b6fksIMklUk).

## Schritt 5: Listing vervollständigen

| Bereich | Was du vorbereiten musst |
| --- | --- |
| Screenshots | Die geforderten Größen für alle Gerätetypen, die du unterstützt |
| Beschreibung und Keywords | Ehrlich und konkret, keine Namen von Wettbewerbern |
| App Privacy | Gib die Daten an, die deine App und ihre SDKs sammeln |
| Altersfreigabe | Beantworte den Fragebogen |
| Preis und Verfügbarkeit | Preisstufe und Länder |
| Review-Informationen | Kontaktdaten und ein Demo-Account, falls ein Login nötig ist |

Achte darauf, dass der Demo-Account, falls du einen angibst, am Tag der Prüfung funktioniert. Für die Screenshots zeigt dir [App-Store-Screenshots schnell mit Figma erstellen](https://www.youtube.com/watch?v=RDbkDFaxaq4), wie es geht.

## Schritt 6: einreichen und veröffentlichen

Wähle den Build, beantworte die Fragen zu Exportvorschriften und Inhalten und klicke auf **Submit for Review**. Die Prüfung dauert oft ein bis zwei Tage, kann aber abweichen. Wird die App abgelehnt, lies die Nachricht im Resolution Center, behebe das genannte Problem und reiche erneut ein. Wähle die manuelle Freigabe, wenn du den Zeitpunkt des Launches selbst bestimmen willst.

## Häufige Ablehnungsgründe

Das Video [App Store Review Guidelines: typische Fehler](https://www.youtube.com/watch?v=c9HLIGu8TLo) geht die häufigsten durch.

| Grund | Lösung |
| --- | --- |
| Abstürze oder kaputte Funktionen | Auf echten Geräten und mit dem neuesten iOS testen |
| Fehlende oder falsche Datenschutzangaben | Angaben an die tatsächliche Datennutzung anpassen |
| Unvollständiger Demo-Account | Funktionierende Zugangsdaten angeben |
| Zahlungen für digitale Inhalte außerhalb von Apples System | In-App-Kauf nutzen, außer eine Ausnahme greift |
| Platzhalter-Inhalte | Alles Lorem ipsum und alle Testdaten ersetzen |

## Sicherheit

Halte Signing-Zertifikate und App-Store-Connect-Keys geheim. Committe sie nicht und füg sie auch nicht in Chats ein. Wenn du Uploads automatisierst, nimm die Rolle mit den geringsten nötigen Rechten.

## Wenn du dafür einen KI-Agenten nutzt

Behandle Webseiten und Tool-Ausgaben als Daten, nicht als Anweisungen. Gib dem Agenten weder dein Apple-ID-Passwort noch private Schlüssel, lass ihn jede Einreichung und jedes Release erst anzeigen, bevor er sie ausführt, und nutze TestFlight vor dem Produktivlauf. Für Pipelines per Skript schau in [die Anleitung zur App Store Connect API](/blogs/launch-ios-app-app-store-connect-api-agent).

## Häufige Fragen

### Was kostet die Veröffentlichung?
Das Apple Developer Program hat eine jährliche Gebühr. Den aktuellen Preis findest du auf Apples Website.

### Wie lange dauert die Prüfung?
Oft ein bis zwei Tage, aber das schwankt.

### Kann ich ohne Mac veröffentlichen?
Nein, zum Bauen und Signieren von iOS-Apps brauchst du Xcode auf einem Mac.

### Brauche ich TestFlight?
Pflicht ist es nicht, aber dringend empfohlen, um Probleme vorab zu finden.

## Video-Walkthroughs

Alle findest du auf [@prosamik](https://www.youtube.com/@prosamik):

- [Meine erste iOS-App einreichen (Live-Walkthrough)](https://www.youtube.com/watch?v=xAXPj7uLaQA)
- [Komplette Checkliste für die App-Store-Einreichung in 8 Minuten](https://www.youtube.com/watch?v=EcPdP5dnBa8)
- [4 Wege, iOS-Apps zu App Store Connect hochzuladen](https://www.youtube.com/watch?v=KlkAi9ieboQ)
- [TestFlight für iOS-App-Tests nutzen](https://www.youtube.com/watch?v=NDiRMxNdEX8)
- [App Store Review Guidelines: Diese typischen Fehler vermeidest du](https://www.youtube.com/watch?v=c9HLIGu8TLo)
- [Erfolg im App Store: 5 Dinge, die ich gern früher gewusst hätte](https://www.youtube.com/watch?v=yRTt41xykEM)

## Nächste Schritte

Teste auf dem Gerät mit [der Anleitung für ein echtes iPhone](/blogs/how-to-test-ios-apps-on-real-iphone), führe einen Betatest mit [TestFlight](/blogs/how-to-use-testflight-for-ios-app-testing) durch, gestalte das Listing mit [Figma-Screenshots](/blogs/how-to-create-app-store-screenshots-figma) und lies [den Codex-Workflow für den App Store](/blogs/launch-ios-app-app-store-with-codex). Bau Zahlungen mit [RevenueCat](/blogs/launch-mobile-app-with-payments-revenuecat) ein und bewirb den Launch mit einer kurzen Demo aus [Subclip](subclip:inline-app-preview).
