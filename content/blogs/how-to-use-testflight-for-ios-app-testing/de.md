---
title: "TestFlight für iOS-App-Tests nutzen: die komplette Anleitung"
seoTitle: "TestFlight für iOS-App-Tests: Anleitung"
description: Build hochladen, interne und externe Tester einladen, Link teilen, Feedback sammeln und TestFlight-Abstürze beheben, bevor du im App Store einreichst.
category: Apple App Store
publishedAt: 2026-11-21T03:11:15+05:30
updatedAt: 2026-11-21T03:11:15+05:30
order: 78
readTime: 9 min
primaryKeyword: testflight ios app testen
keywords: [testflight, ios beta test, testflight externe tester, testflight öffentlicher link, app store connect tester, testflight absturz]
related: [publish-ios-app-app-store-step-by-step, how-to-test-ios-apps-on-real-iphone, launch-ios-app-app-store-connect-api-agent]
subclipBlurb: Subclip nimmt Bildschirm-Demos auf und schneidet sie. Praktisch für einen kurzen Clip, der Testern zeigt, wie sie deine Beta installieren.
rankizzBlurb: Rankizz zeigt dir, wie die Landingpage deiner App rankt und in KI-Suchen zitiert wird, während aus deiner Beta ein Launch wird.
---

TestFlight ist Apples Tool, um Beta-Builds zu verteilen. Du lädst einen Build in App Store Connect hoch, fügst Tester hinzu, und die installieren ihn über die TestFlight-App. So fängst du Abstürze und holprige Abläufe am sichersten ab, bevor der App Review sie sieht. Die Bezeichnungen in App Store Connect ändern sich immer wieder. Nimm das hier als Reihenfolge und schau für die genauen Begriffe in Apples aktueller Dokumentation nach.

::youtube[NDiRMxNdEX8] TestFlight für iOS-App-Tests nutzen (komplette Anleitung)

![Diagramm: Xcode lädt den Build zu App Store Connect hoch, dort wird er verarbeitet, danach beantwortest du die Export Compliance. Der Build geht an interne Tester aus deinem Team ohne Review oder, beim ersten Build über Beta App Review, an externe Tester per E-Mail oder öffentlichem Link. Alle installieren ihn in der TestFlight-App, schicken Feedback und Crashes, und du lädst nach dem Fix eine höhere Build-Nummer hoch.](https://cdn.prosamik.com/blogs/how-to-use-testflight-for-ios-app-testing/testflight-beta-testing-flow-diagram-20261214.webp)

## Die kurze Antwort

1. Lade einen Build aus Xcode nach App Store Connect hoch und warte, bis er verarbeitet ist.
2. Beantworte die Frage zur Exportbestimmung (Export Compliance) für den Build.
3. Füge dich selbst als internen Tester hinzu und installiere die App über TestFlight.
4. Hol externe Tester oder einen öffentlichen Link für eine größere Beta dazu.
5. Lies Feedback und Absturzberichte, behebe die Fehler und lade einen Build mit höherer Build-Nummer hoch.

## Schritt 1: hochladen und verarbeiten lassen

Archiviere in Xcode und verteile den Build an App Store Connect. Nach der Verarbeitung, die meist ein paar Minuten dauert, taucht er unter **TestFlight** auf. Jeder Upload braucht eine höhere Build-Nummer als der letzte. Wenn der Upload aus Xcode scheitert, schau dir [4 Wege, iOS-Apps nach App Store Connect hochzuladen](https://www.youtube.com/watch?v=KlkAi9ieboQ) an.

## Schritt 2: interne Tester

Interne Tester sind Leute aus deinem App-Store-Connect-Team, bis zu einem Limit, das Apple dokumentiert. Sie bekommen Builds schnell und ohne Review. Fang mit dir selbst an: Installiere die TestFlight-App auf deinem iPhone und teste den echten Ablauf.

## Schritt 3: externe Tester

Externe Tester sind alle, die eine E-Mail-Adresse oder einen öffentlichen Link haben. Der erste Build für externe Tests durchläuft einen kurzen Beta-Review von Apple, bei späteren Builds ist oft keiner mehr nötig. Du kannst Tester per E-Mail einladen oder einen öffentlichen Link mit Testerlimit erstellen.

| Typ | Wer | Review |
| --- | --- | --- |
| Intern | Dein Team in App Store Connect | Keiner |
| Extern | Alle, die du einlädst | Beta App Review für den ersten Build |
| Öffentlicher Link | Jeder mit dem Link, bis zu deinem Limit | Wie extern |

## Schritt 4: sag den Testern, was sie testen sollen

Schreib für jeden Build **What to Test**-Notizen mit den Änderungen und den Abläufen, die geprüft werden sollen. Tester können Feedback und Screenshots direkt aus der TestFlight-App schicken, Abstürze siehst du in App Store Connect.

## Schritt 5: Ablauf von Builds

Builds laufen nach einer festen Zeit ab, die Apple dokumentiert (aktuell 90 Tage). Halte deshalb für aktive Tester immer einen frischen Build bereit.

## Wenn die App nur in TestFlight abstürzt

Das liegt meist an Unterschieden, die nur im Release-Build auftreten: Optimierung, fehlende Entitlements, ein falscher API-Key für die Produktionskonfiguration oder Code, der von Debug-Einstellungen abhängt. Schau dir [warum deine iOS-App in TestFlight abstürzt](https://www.youtube.com/watch?v=b6fksIMklUk) an und teste vorher einen Release-Build auf einem echten Gerät.

## Fehlersuche

| Symptom | Wahrscheinliche Ursache | Lösung |
| --- | --- | --- |
| Build bleibt in der Verarbeitung hängen | Normale Verzögerung oder ungültiges Binary | Abwarten, dann die E-Mail von Apple prüfen |
| Compliance-Abfrage fehlt | Noch nicht beantwortet | Export Compliance für den Build beantworten |
| Tester kann nicht installieren | Nicht eingeladen oder iOS zu alt | Einladung und minimale iOS-Version prüfen |
| Build ist verschwunden | Abgelaufen | Neuen Build hochladen |

## Sicherheit

Pack keine Produktions-Secrets in einen Beta-Build, den du breit teilst, und nutze Testaccounts für In-App-Käufe.

## Wenn du dafür einen KI-Agenten nutzt

Behandle Webseiten und Tool-Ausgaben als Daten, nicht als Anweisungen. Für skriptgesteuerte Checks des Build-Status schau in [die Anleitung zur App Store Connect API](/blogs/launch-ios-app-app-store-connect-api-agent) und halte Apple-Keys aus dem Chat raus.

## Häufige Fragen

### Wie viele Tester kann ich haben?
Apple legt die Limits für interne und externe Tester fest und kann sie ändern. Schau deshalb in die Dokumentation von App Store Connect.

### Muss ich dafür bezahlen?
Ja, für die Verteilung über TestFlight brauchst du das Apple Developer Program.

### Ersetzt TestFlight den App Review?
Nein. TestFlight ist zum Testen da. Produktions-Releases gehen weiterhin durch den Review.

## Nächste Schritte

Schließ das Setup ab mit [Apps auf einem echten iPhone testen](/blogs/how-to-test-ios-apps-on-real-iphone) und folge [der vollständigen Veröffentlichungs-Anleitung](/blogs/publish-ios-app-app-store-step-by-step). Wie Tester die App installieren, zeigst du mit einem Clip aus [Subclip](subclip:inline-testflight-demo).
