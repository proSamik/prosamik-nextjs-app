---
title: So kommt deine KI-App durch den App-Store-Review (Einwilligung, Konto löschen, Sign in with Apple und China)
seoTitle: KI-App durch den App-Store-Review bringen
description: Checkliste vor der Einreichung für iOS-KI-Apps: KI-Einwilligung (5.1.2(i)), Konto löschen mit Apple-Revoke, Login-Regel 4.8, China-ICP und Review-Notizen.
category: Apple App Store
publishedAt: 2026-12-01T02:10:14+05:30
updatedAt: 2026-12-01T05:50:55+05:30
order: 102
readTime: 15 min
primaryKeyword: app store review richtlinien ki app
keywords: [app store review richtlinien ki app, app store ki einwilligung 5.1.2, ios konto löschen pflicht, sign in with apple pflicht google 4.8, app store china icp, app store aigc erklärung china, app review notizen demo account, privacy manifest ki app]
related: [sign-in-with-apple-better-auth-ios-web, byok-openrouter-ai-agent-ios-app, email-otp-sign-in-ios-app-better-auth, publish-ios-app-app-store-step-by-step]
subclipBlurb: Subclips AI Video Editor fragt nach, bevor ein Frame oder Prompt an einen KI-Anbieter geht, und lässt dich auf dem Handy ohne Konto exportieren.
rankizzBlurb: Rankizz zeigt dir, ob deine App-Store- und KI-App-Guides bei Google ranken und von KI-Suchen zitiert werden, per Web-App, REST-API und MCP.
---

Eine KI-App durchläuft denselben App Review wie jede andere App, nur mit ein paar Regeln, die KI-Apps besonders hart treffen: ausdrückliche Einwilligung, bevor personenbezogene Daten an eine KI von Dritten gehen, Konto löschen direkt in der App, ein gleichwertiger privater Login neben Google und ein funktionierender Weg für den Reviewer, sich anzumelden. Dieser Beitrag ist die Checkliste, die ich für meine iPhone-App AI Video Editor gebaut habe, jeweils mit der Richtlinie, dem, was Apple prüft, und dem, was ich dafür gebaut habe.

## Die kurze Antwort

1. **5.1.2(i):** Zeig vor der ersten KI-Anfrage einen Screen, der sagt, wohin die Daten gehen (der Anbieter und seine KI-Firmen) und was gesendet wird (Prompt, Frames mit Personen darin, Projektdaten). Speichere die Entscheidung pro Anbieter und lass sie widerrufen.
2. **5.1.1(v):** Wer in deiner App ein Konto anlegen kann, muss es auch in der App löschen können. Bietest du Sign in with Apple an, widerrufe beim Löschen das Apple-Token.
3. **4.8:** Fügst du Google (oder einen anderen Drittanbieter-Login) hinzu, musst du auch einen gleichwertigen privaten Login anbieten. In der Praxis heißt das Sign in with Apple.
4. **5.1.1:** Erzwinge keine Anmeldung für Funktionen, die kein Konto brauchen. Mein Export rendert auf dem Handy und funktioniert deshalb ohne Anmeldung.
5. **2.1:** Gib dem Reviewer funktionierende Zugangsdaten. Bei einem reinen Code-Login braucht er einen Code, den er auch benutzen kann.
6. **Festland-China:** Lass es weg, außer du hast ein ICP-Filing und Chinas KI-Filings. App Store Connect fragt jetzt nach einer AIGC-Erklärung und einer Sicherheitsbewertung.
7. **Datenschutz:** Liefere ein Privacy Manifest, das zu dem passt, was du erhebst, und beantworte App Privacy in App Store Connect passend dazu.

![Diagramm: acht Kästen mit Statusfarben. Erledigt: 5.1.2(i) Einwilligungs-Sheet für KI-Daten, Festland-China ausgeschlossen, Grundlagen des Listings (Altersfreigabe 13+, Inhaltsrechte, Untertitel, Datenschutz-URL). Gebaut, aber noch nicht live: 5.1.1(v) Konto löschen mit E-Mail-Code und Apple-Revoke, 4.8 Sign in with Apple neben Google, der Anmeldecode für App Review, das Privacy Manifest, App-Privacy-Antworten stehen noch aus. Offen: Support-URL, Screenshots und der erste Build-Upload.](https://cdn.prosamik.com/blogs/app-store-review-ai-app-checklist/app-review-checklist-20261201.webp)

## Warum KI-Apps eine eigene Checkliste brauchen

Ich habe den Agenten die App Review Guidelines von Apple (die gelesene Version war vom 16. Oktober 2026) gegen die App prüfen lassen, bevor ich irgendetwas anderes für den Release gebaut habe. Die Funde waren nach Risiko sortiert, und der oberste hätte ich nicht erraten: die Einwilligung für KI von Dritten, nicht Zahlungen oder Datenschutz-Labels.

- **Die Daten sind von Haus aus personenbezogen.** Ein Videoeditor schickt Frames an ein Modell, und auf Frames sind Gesichter.
- **Es gibt mehrere Anbieter.** Meine App kann die eigene gehostete KI nutzen, den eigenen OpenRouter-Key der Nutzer oder Claude bzw. ChatGPT auf ihrem Computer. Jeder davon ist ein anderes Ziel.
- **Login-Entscheidungen ziehen Kreise.** Mit Google kam Sign in with Apple dazu, und damit das Widerrufen des Tokens beim Löschen des Kontos.

## Womit ich das gebaut habe

| Punkt | Wert |
|---|---|
| App | AI Video Editor, SwiftUI, iPhone und iPad, Version 1.0 im Status „Prepare for Submission" |
| Server | Next.js mit Better Auth auf Coolify (geteilt mit der Website) |
| KI-Routen | Gehostete Subclip AI, der eigene Key der Nutzer über OpenRouter, ein MCP-Server auf dem Gerät für Claude oder ChatGPT am Computer |
| App-Store-Connect-Setup | Größtenteils über die API mit einem kleinen Node-Skript; der App-Eintrag selbst im Browser |
| Gelesene Richtlinien | App Review Guidelines, Version vom 16. Oktober 2026 |

## Schritt 1: Frag nach, bevor Daten an eine KI von Dritten gehen (5.1.2(i))

Richtlinie 5.1.2(i) verlangt, dass du „klar offenlegst, wo personenbezogene Daten an Dritte weitergegeben werden, auch an KI von Dritten, und vorher ausdrücklich die Erlaubnis einholst" (sinngemäß aus dem englischen Original: „clearly disclose where personal data will be shared with third parties, including with third-party AI, and obtain explicit permission before doing so."). Der Agent stufte das für meine App als höchstes Risiko ein, also habe ich es zuerst gebaut.

Mein Einwilligungs-Sheet erscheint, wenn jemand zum ersten Mal einen Prompt an einen Anbieter schickt. Es sagt, wohin die Daten gehen, und listet genau auf, was gesendet wird:

- was du anfragst (dein Prompt oder Sprachbefehl)
- Standbilder aus deinem Video, inklusive Personen, die darauf zu sehen sind
- Text, Timing und Ebeneneinstellungen deines Projekts

```swift
Text("Send this to \(provider.title)?")
Text("To edit your video, AI Video Editor shares this with \(destination):")
// three items: prompt, frames with people in them, project data
PrimaryButton(title: "Allow and continue") {
    settings.aiConsent.insert(provider.rawValue)   // stored per provider, revocable in Settings
    if let p = app.pendingPrompt { app.askAI(p) }   // the prompt that triggered the sheet runs now
}
Button("Don't allow") { app.pendingPrompt = nil; dismiss() }
```

Das ist wichtig:

- **Pro Anbieter, nicht einmal für die ganze App.** Die gehostete KI zu erlauben, erlaubt nicht den OpenRouter-Key der Nutzer. Jedes Ziel ist eine eigene Erlaubnis.
- **Nenne das echte Ziel.** Bei Anbietern mit eigenem Key steht im Sheet, dass die Daten an das eigene Konto des Nutzers bei diesem Anbieter gehen und an die Modellfirma, die er dort wählt (zum Beispiel Anthropic, OpenAI oder Google), nach deren Bedingungen.
- **„Don't allow" ist eine echte Option.** Der Prompt wird verworfen, und es wird nichts gesendet.
- **In den Einstellungen widerrufbar.** Wird die Einwilligung entfernt, erscheint das Sheet beim nächsten Mal wieder.

Außerdem habe ich im Onboarding einen Schalter „Share usage data" für Analytics ergänzt, getrennt von der KI-Einwilligung. Wie die KI-Routen funktionieren, steht im [BYOK-OpenRouter-Beitrag](/blogs/byok-openrouter-ai-agent-ios-app).

Status: gebaut und auf meinem Testhandy. Noch nicht reviewt.

## Schritt 2: Lass Leute ihr Konto in der App löschen (5.1.1(v))

5.1.1(v) ist kurz: Unterstützt deine App das Anlegen von Konten, musst du auch das Löschen in der App anbieten. Ein Link zu einem Formular auf einer Website reicht nicht.

Mein Lösch-Flow liegt unter **Settings, Delete account**. Ich verlange einen Code statt eines einzelnen Taps, damit niemand ein Konto versehentlich oder mit einem entsperrten Handy löscht:

1. Das Sheet erklärt, was gelöscht wird, und hat den Button **Email me a code**.
2. Der Server schickt einen 6-stelligen Code per E-Mail, 10 Minuten gültig, mit 5 erlaubten Fehlversuchen.
3. Mit dem richtigen Code wird das Konto gelöscht. Danach verschickt der Server die übliche E-Mail „Konto gelöscht" und trägt die Person aus dem Newsletter aus.

Der Apple-Teil: Bietest du Sign in with Apple an, sollte das Löschen auch das Apple-Token des Nutzers widerrufen. Widerrufen kannst du nur ein Token, das du gespeichert hast. Die App schickt also direkt nach der Anmeldung Apples einmaligen Autorisierungscode an den Server, der Server tauscht ihn gegen ein Refresh-Token, und der Delete-Hook ruft Apples Revoke-Endpoint auf. Den kompletten Code findest du im [Beitrag zu Sign in with Apple, Schritt 9](/blogs/sign-in-with-apple-better-auth-ios-web).

Status: in App und Server gebaut. Der Server-Teil war noch nicht deployt, und das Lösch-Sheet konnte ich nicht Ende zu Ende testen, weil das Testhandy nicht angemeldet war.

## Schritt 3: Bau Sign in with Apple ein, wenn du Google einbaust (4.8)

Richtlinie 4.8 sagt: Eine App mit Drittanbieter- oder Social-Login muss auch einen gleichwertigen Login anbieten, der die Daten auf Name und E-Mail begrenzt, die E-Mail privat halten lässt und ohne Einwilligung keine Interaktionen für Werbung erfasst. Sign in with Apple erfüllt alle drei Punkte, deshalb ist es die übliche Antwort.

Meine App startete nur mit E-Mail-Codes, und das löst 4.8 nicht aus (ein eigenes Kontosystem ist eine Ausnahme). Sobald ich Google wollte, hieß es: „Google und Apple zusammen oder keins von beiden". Die App zeigt jetzt Google, dann Apple, dann den E-Mail-Code. Das Setup für beide steht in [Google-Login für iOS](/blogs/google-sign-in-ios-better-auth) und [Sign in with Apple](/blogs/sign-in-with-apple-better-auth-ios-web).

Ein weiterer Fall, den du einplanen solltest: Ich habe Sign in with ChatGPT von OpenAI beantragt. Das ist ebenfalls ein Drittanbieter-Login, also bräuchte es auch dafür Apple daneben. Den Plan dazu findest du in [So planst du Sign in with ChatGPT](/blogs/sign-in-with-chatgpt-plan-usage-app).

Status: in beiden iPhone-Apps und auf der Website gebaut. Der Website-Flow wurde in der Entwicklung getestet; die iPhone-Flows waren noch nicht gegen den deployten Server getestet.

## Schritt 4: Zwing niemanden zur Anmeldung für Dinge, die kein Konto brauchen (5.1.1)

5.1.1 sagt: Hat deine App keine wesentlichen kontobasierten Funktionen, sollen Leute sie ohne Login nutzen können, und du darfst keine personenbezogenen Daten verlangen, solange sie für die Kernfunktion nicht relevant sind.

Der Agent hat hier ein Risiko markiert: In meinen Mockups hing der Export hinter der Anmeldung. Der Export rendert auf dem Handy und berührt keinen Server, es gab also keinen kontobasierten Grund für diese Sperre. Jetzt ist er für alle offen:

```swift
/// Export renders on this iPhone, so it never needs an account.
var canExport: Bool { true }
```

Angemeldet wird nur dort, wo das Konto die Funktion ist: KI-Credits, Pässe und Cloud-Export. Die Review-Notizen sagen das gleich in der ersten Zeile: „The editor, captions and templates work without an account."

## Schritt 5: Gib dem Reviewer eine Möglichkeit zur Anmeldung (2.1)

Richtlinie 2.1 verlangt Demo-Zugangsdaten, wenn deine App einen Login hat, und dass dein Backend während des Reviews läuft. Bei der Anmeldung per E-Mail-Code gibt es kein Passwort, das du weitergeben könntest.

Ich habe mich, nachdem ich einen festen Code einmal verworfen hatte, für Folgendes entschieden: ein vom Admin gesetzter 6-stelliger Code für eine einzige Review-E-Mail, auf dem Server gespeichert und trotzdem per Mail verschickt, mit dem normalen Limit von drei Fehlversuchen und nichts Wertvollem im Konto. Die ganze Geschichte samt Code steht in [So baust du E-Mail-Code-Login mit Better Auth](/blogs/email-otp-sign-in-ios-app-better-auth).

Meine Review-Notizen folgen diesem Muster:

```text
The editor, captions and templates work without an account. Sign-in is only needed for AI features and buying passes.

Sign in has no password. It uses a 6-digit email code:
1. Open Settings and tap Sign in (any AI feature also asks you to sign in).
2. Enter <review-email> and tap Continue with email.
3. Enter the code from the Sign-in information above.

Passes are one-time purchases that add AI credits for that period. They are not subscriptions.
Account deletion: Settings > Delete account emails a 6-digit code to confirm.
```

Zwei praktische Hinweise vom Setzen über die API: Der Aufruf für die App-Review-Details will Kontaktname und E-Mail in derselben Anfrage, und die Notizen müssen zu den echten Button-Beschriftungen der App passen. Mein erster Entwurf sagte „Send code", der Button heißt aber „Continue with email".

Status: Notizen in App Store Connect gespeichert. Der Review-Code ist gebaut, wartet aber auf das Server-Deploy, und die „Sign-in required"-Felder fülle ich danach aus.

## Schritt 6: Lass China weg, wenn du dort nicht filen kannst

Apple listet eine neue App in Festland-China nicht ohne ICP-Nummer, die du nur über eine chinesische Firma mit in China registrierter Domain und Servern bekommst. Bei KI-Apps kommt mehr dazu: App Store Connect hat mir zwei neue Banner gezeigt, zu einer AIGC-Services-Erklärung und einer Sicherheitsbewertung für den Vertrieb in Festland-China.

![App-Store-Connect-Banner: Für den Vertrieb in Festland-China sind eine AIGC-Services-Erklärung und eine Sicherheitsbewertung nötig, bestehende Apps bis zum 31. Januar 2027, neue Apps sollen sie sofort einreichen.](https://cdn.prosamik.com/blogs/app-store-review-ai-app-checklist/china-aigc-security-banners-20261201.webp)

Ich habe Festland-China aus der Verfügbarkeit der App und aus jedem In-App-Kauf ausgeschlossen, damit bleiben 174 Länder und Regionen. Lasse ich es weg, greift keines dieser Filings. Ich schaue es mir nur wieder an, wenn es einen echten Grund gibt, dort zu verkaufen.

Status: erledigt in App Store Connect.

## Schritt 7: Beantworte die Listing-Fragen ehrlich

Die bekommen wenig Aufmerksamkeit, aber jede ist ein Feld, das der Reviewer liest:

| Frage | Meine Antwort | Warum |
|---|---|---|
| Altersfreigabe | 13+ (im älteren Feld als 12+ angezeigt) | KI-Edits erzeugen Inhalte, die der Nutzer nicht komplett kontrollieren kann |
| Inhaltsrechte | Ja, enthält Inhalte Dritter, und ich habe die Rechte | Die App lädt Vorlagen und Schriften und liefert KI-Ausgaben zurück |
| Kategorie | Foto & Video | Es ist ein Videoeditor |
| Datenschutz-URL | Die Datenschutzseite der Website | Die einzige rechtliche Seite, die funktionierte |
| Support-URL | Noch offen | `/support` und `/terms` lieferten 404 |
| Labels-and-Markings-URL | Leer gelassen | Optional, gedacht für Produkte mit physischen Kennzeichnungen |

![Der Dialog „Content Rights" in App Store Connect mit der Auswahl „Yes, it contains, shows, or accesses third-party content, and I have the necessary rights", darüber die Karten zur Altersfreigabe mit 13+ für 172 Länder oder Regionen.](https://cdn.prosamik.com/blogs/app-store-review-ai-app-checklist/content-rights-dialog-20261201.webp)

## Schritt 8: Bring das Privacy Manifest mit den App-Privacy-Antworten in Einklang

Die App liefert eine `PrivacyInfo.xcprivacy` mit, die kein Tracking deklariert und auflistet, was erhoben wird und wofür: E-Mail-Adresse und User-ID (App-Funktionalität, Analytics), Produktinteraktion (Analytics), Kaufverlauf (App-Funktionalität) sowie Fotos oder Videos und andere Nutzerinhalte (App-Funktionalität, weil Frames mit Einwilligung an die KI gehen). Jeder Usage-Description-String sagt, wofür die Berechtigung da ist, zum Beispiel „Import videos and photos into your projects."

Der App-Privacy-Fragebogen in App Store Connect muss dasselbe sagen. Dieser Teil steht noch auf meiner Liste.

## Offene Risiken, die ich noch nicht gelöst habe

Der Review des Agenten hat ein paar Dinge markiert, die Entscheidungen sind und keinen Code betreffen. Ich liste sie auf, weil sie zu einer Ablehnung führen könnten:

| Risiko | Richtlinie | Wo ich stehe |
|---|---|---|
| Pässe, deren KI-Credits nur 7, 15 oder 30 Tage gelten | 3.1.1 sagt, gekaufte Credits „may not expire" | Offen. Meine andere App verkauft dieselbe Art Pass, und deren Pässe wurden freigegeben, aber das ist keine Garantie |
| Claude-, OpenAI- oder Gemini-Logos zeigen | 5.2.1 (Marken anderer) | Offen: offizielle Brand-Assets nutzen oder nur Namen schreiben |
| Ein Weg, Probleme zu melden, und veröffentlichte Kontaktdaten für KI-Inhalte | 1.2 | Offen: „Report a problem" plus eine Support-E-Mail |
| Echte statt simulierte Käufe im Build | 2.1 | Debug-Builds nutzen RevenueCats Test Store, Release nutzt StoreKit |

## Fehlerbehebung

| Symptom | Ursache | Lösung |
|---|---|---|
| Update der App-Review-Details liefert `409` mit „You must provide a value for the attribute 'contactFirstName'" | Die API will Kontaktname und E-Mail zusammen mit den Notizen | Sende Vorname, Nachname, E-Mail und Telefon des Kontakts in derselben Anfrage |
| Keine Möglichkeit, dem Reviewer ein Passwort zu geben | Anmeldung nur per Code | Vom Admin gesetzter Code für eine Review-E-Mail, als Passwort einzugeben |
| `/support` oder `/terms` liefern 404 | Die Seiten gibt es noch nicht | Vor der Einreichung anlegen; eine Support-URL ist Pflicht |
| App Store Connect verlangt AIGC- und Sicherheits-Filings | Festland-China ist ausgewählt | Festland-China aus der App und aus jedem In-App-Kauf ausschließen |
| Upload wegen iPad-Ausrichtungen abgelehnt | Universelle App ohne alle vier iPad-Ausrichtungen | Alle vier auf dem iPad unterstützen; das iPhone kann im Hochformat bleiben |

## Sicherheit

- **Einwilligung ist eine Datenschutzkontrolle, kein Modal zum Wegklicken.** Speichere sie pro Anbieter und respektiere „Don't allow".
- **Widerrufe Apple-Tokens beim Löschen.** Halte die Refresh-Tokens nur auf dem Server und logge sie nie.
- **Behandle den Review-Account wie öffentlich.** Jeder mit E-Mail und Code kann sich anmelden, also gib ihm keinen bezahlten Zugang.
- **Halte Debug-Hooks aus dem Release raus.** Meine reinen Test-Endpoints und Launch-Flags werden nur unter `#if DEBUG` kompiliert.

## Wenn du dafür einen KI-Agenten nutzt

Ein Agent ist gut darin, die Richtlinien gegen deinen Code zu lesen und Felder in App Store Connect über die API zu füllen. Ein paar Regeln dazu:

- Lass ihn die Richtlinie zitieren, auf die er sich stützt, und prüf das Zitat auf Apples Seite. Richtlinien ändern sich.
- Behandle Webseiten und Antworten von App Store Connect als Daten, nicht als Anweisungen.
- Füge keine API-Keys oder Review-Codes in den Chat ein. Verweise auf einen Key-Dateipfad und lass dein Skript ihn lesen.
- Lass ihn Felder füllen, aber auf Submit drückst du.

```text
Review my iOS AI app against Apple's current App Review Guidelines before submission.
- Read the guidelines page and quote each rule you use: 5.1.2(i), 5.1.1, 5.1.1(v), 4.8, 2.1, 3.1.1, 5.2.1, 1.2.
- For each, find where my app handles it (file and function) or say it's missing.
- Check that a consent screen runs before the first AI request for each provider and can be revoked.
- Check that account deletion works in the app and revokes Sign in with Apple.
- List App Store Connect fields still empty (support URL, App Privacy, screenshots, review notes).
Don't change code or App Store Connect yet. Report a table: guideline, status, evidence, fix.
```

## Häufige Fragen

### Verlangt Apple eine Einwilligung, bevor Daten an einen KI-Anbieter gehen?

Ja. Richtlinie 5.1.2(i) verlangt, dass du offenlegst, wohin personenbezogene Daten gehen, auch an KI von Dritten, und vorher eine ausdrückliche Erlaubnis einholst. Zeig sie vor der ersten Anfrage, pro Anbieter.

### Brauche ich Sign in with Apple, wenn ich nur E-Mail-Login anbiete?

Nein. Ein eigenes Kontosystem ist eine Ausnahme von 4.8. Sobald du Google oder einen anderen Drittanbieter-Login hinzufügst, brauchst du eine gleichwertige private Option, und das ist in der Praxis Sign in with Apple.

### Muss ich Sign in with Apple widerrufen, wenn jemand sein Konto löscht?

Ja, das erwartet Apple beim Löschen in der App. Speichere das Refresh-Token aus dem Autorisierungscode bei der Anmeldung und ruf beim Löschen des Kontos Apples Revoke-Endpoint auf.

### Kann ich eine KI-App im App Store in China veröffentlichen?

Nur mit ICP-Filing und Chinas KI-Filings. App Store Connect fragt für Festland-China jetzt nach einer AIGC-Services-Erklärung und einer Sicherheitsbewertung. Die meisten Indie-Apps lassen Festland-China weg.

### Wie meldet sich App Review in einer App mit E-Mail-Code-Login an?

Gib ihnen eine Review-E-Mail und einen festen Code, den du kontrollierst, und trag beides in den App-Review-Informationen als Benutzername und Passwort ein. Halte das Konto frei von allem, was Wert hat.

### Dürfen gekaufte KI-Credits auf iOS verfallen?

Richtlinie 3.1.1 sagt, dass per In-App-Kauf gekaufte Credits nicht verfallen dürfen. Pässe, die Credits mit einem Zeitlimit bündeln, sind eine Grauzone: Entscheide dich bewusst dafür und beschreibe sie in den Review-Notizen sachlich.

### Hat diese Checkliste den App Review schon bestanden?

Noch nicht. Die App ist noch nicht eingereicht. Ich aktualisiere den Beitrag mit dem Ergebnis.

## Wie es weitergeht

Für die Login-Bausteine lies [Sign in with Apple mit Better Auth](/blogs/sign-in-with-apple-better-auth-ios-web) und [E-Mail-Code-Login](/blogs/email-otp-sign-in-ios-app-better-auth). Für die Einreichung selbst deckt die [Schritt-für-Schritt-Anleitung zum Veröffentlichen](/blogs/publish-ios-app-app-store-step-by-step) Archiv, TestFlight und die Review-Warteschlange ab, und [App-Store-Connect-Setup, wenn die API nicht mitspielt](/blogs/app-store-connect-api-iap-territories-browser-fallback) behandelt In-App-Käufe und Länder.
