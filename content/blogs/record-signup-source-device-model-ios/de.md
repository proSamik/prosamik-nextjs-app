---
title: Signup-Quelle und Gerätemodell in Datenbank und E-Mail-Tool speichern
seoTitle: Signup-Quelle und iPhone-Modell speichern: so geht's
description: Speichere, wie sich jeder User registriert hat: iPhone-Modell per utsname lesen, App und Login-Methode senden, einmal in der DB sichern, ans E-Mail-Tool syncen.
category: Analytics
publishedAt: 2026-12-01T02:12:29+05:30
updatedAt: 2026-12-01T02:12:29+05:30
order: 96
readTime: 12 min
primaryKeyword: signup quelle tracken
keywords: [signup quelle tracken, ios gerätemodell swift, utsname machine swift, signup attribution datenbank, nutzerdaten mit e-mail-tool synchronisieren, first touch attribution app, iphone modell identifier iphone17,1, onboarding daten json spalte]
related: [ios-account-deletion-email-code, free-event-observability-nextjs, self-host-plunk-amazon-ses, best-analytics-tool-for-developers-self-hosted]
subclipBlurb: Subclip speichert, in welcher App, mit welcher Login-Methode und auf welchem Gerät ein Account gestartet ist, damit die iPhone-Apps und die Website zeigen, woher neue Creator kommen.
rankizzBlurb: Rankizz zeigt dir auf der Web-Seite, woher dein Traffic und deine Zitate in KI-Suchen kommen, mit Web-App, REST-API und MCP.
---

Nach diesem Guide steht in der Datenbank bei jedem Account, wie er sich registriert hat (E-Mail-Code, Apple oder Google), aus welcher App, auf welchem genauen Gerätemodell, mit welcher OS- und App-Version, Sprache und Zeitzone. Der erste Eintrag wird einmal geschrieben und nie überschrieben, der letzte Login steht daneben, und dieselben Fakten landen am Kontakt in deinem E-Mail-Tool. So kannst du E-Mails nach App oder Gerät segmentieren.

Der Guide ist für Entwickler mit einer iOS-App und einem Server, dem die User-Accounts gehören. Die Beispiele nutzen Swift, einen Next.js-Route-Handler, eine JSON-Spalte in der User-Tabelle, ein Analytics-Tool und eine E-Mail-Plattform mit Kontaktfeldern. Du brauchst kein Tracking-SDK und keine Werbe-ID.

![Diagramm: Nach dem Login sendet die iPhone-App method (email_otp, apple oder google), App-Name, deviceModel wie iPhone17,1 aus utsname, deviceName iPhone, OS, App-Version und Build, Locale, Zeitzone und Onboarding-Antworten als signup {...} an POST /mobile/bootstrap. Der Endpunkt braucht eine Session und bereinigt jeden Wert zu kurzen Strings. Der Server schreibt user.onboardingData mit signup (einmal geschrieben) plus newAccount und accountCreatedAt sowie lastMobileSignIn bei jedem Login, und das Web-Onboarding behält beide Keys. Er schickt ein Analytics-Event mobile_signup oder mobile_sign_in mit denselben Fakten und, so gut es geht, ein E-Mail-Tool-Event mobile-signup oder mobile-sign-in plus die Kontaktfelder signupApp, signupMethod, signupDeviceModel, lastApp, lastDeviceModel, lastOsVersion und lastAppVersion.](https://cdn.prosamik.com/blogs/record-signup-source-device-model-ios/signup-source-flow-20261201.webp)

## Warum das überhaupt speichern

Ich wollte das, nachdem die zweite iPhone-App draußen war: Ein Account-System hatte jetzt drei Eingänge (zwei Apps und die Website), und ich wollte "immer sicher sein, dass wir saubere Daten haben, wo sich der User registriert hat", inklusive Gerätemodell, in der Datenbank und im E-Mail-Tool. Die Gründe:

- **Wissen, welche App Leute bringt.** Bei zwei Apps und einer Website auf einem Account sagt "neue User diese Woche" nichts, solange du sie nicht nach Quelle aufteilen kannst.
- **Die richtigen E-Mails schreiben.** Wer sich in einer Untertitel-App registriert hat, braucht andere Onboarding-Mails als jemand aus dem Video-Editor.
- **Nach Gerät debuggen.** "Beim Export stürzt es ab" ist auf einem älteren iPhone ein anderes Problem als auf einem neuen Pro. `UIDevice.model` sagt nur "iPhone", der Hardware-Identifier sagt, welches.
- **First-Party bleiben.** Es sind deine eigenen Daten über deine eigenen User, gesendet mit einem Login, den sie ohnehin gemacht haben, kein App-übergreifender Tracker.

## Die kurze Antwort

1. Baue in der App nach jedem erfolgreichen Login ein kleines `signup`-Dictionary: Methode, App, Plattform, Hardware-Modell aus `uname()`, OS, App-Version und Build, Locale, Zeitzone und Onboarding-Antworten.
2. Schick es an einen authentifizierten Endpunkt (bei mir `POST /api/v1/mobile/bootstrap`, der auch Willkommens-Credits vergibt).
3. Bereinige auf dem Server jeden Wert (nur Strings, Längenlimits), speichere dann `onboardingData.signup` **nur, wenn es noch nicht gesetzt ist**, und aktualisiere `onboardingData.lastMobileSignIn` immer.
4. Sorge dafür, dass jeder andere Schreiber dieser Spalte diese beiden Keys behält.
5. Sende ein Analytics-Event und ein E-Mail-Plattform-Event und kopiere ein paar Felder auf den E-Mail-Kontakt. Kapsle den E-Mail-Teil so, dass er den Login nicht scheitern lassen kann.

## Womit ich das getestet habe

| Punkt | Wert |
|---|---|
| App | SwiftUI-iPhone-App, Login per E-Mail-Code, Apple oder Google |
| Server | Next.js-Route-Handler, Better-Auth-Session, Postgres-JSON-Spalte `onboardingData` |
| Analytics | Server-seitige Events mit denselben Properties |
| E-Mail-Tool | Plunk-Events plus Kontakt-Datenfelder |
| Platzhalter | `app.example.editor`, `https://app.example.com` |

## Schritt 1: Das echte Gerätemodell in Swift lesen

`UIDevice.current.model` liefert "iPhone" oder "iPad". Den Hardware-Identifier (etwa `iPhone17,1`) bekommst du von `uname()`, im Feld `machine` von `utsname`:

```swift
enum DeviceInfo {
    /// Hardware identifier such as "iPhone17,1" (UIDevice.model only says "iPhone").
    static var model: String {
        var u = utsname(); uname(&u)
        let id = withUnsafeBytes(of: &u.machine) { String(decoding: $0.prefix(while: { $0 != 0 }), as: UTF8.self) }
        return id.isEmpty ? UIDevice.current.model : id
    }
}
```

Auf einem echten Gerät siehst du etwas wie `iPhone17,1`. Im Simulator siehst du die Architektur deines Macs (`arm64`), teste das also auf einem Handy. Ordne die Identifier den Marketingnamen auf dem Server oder in deinem Analytics-Tool zu, nicht in der App, damit neue Modelle kein App-Update brauchen.

## Schritt 2: Das Signup-Payload bauen

Sammle nur Fakten, die du auch nutzt, und nichts, was die Person über den Account hinaus identifiziert, in den sie sich gerade eingeloggt hat:

```swift
static func signup(method: String) -> [String: Any] {
    let info = Bundle.main.infoDictionary ?? [:]
    return ["method": method, "app": "editor-ios", "platform": "ios",
            "deviceModel": model, "deviceName": UIDevice.current.model,
            "osVersion": UIDevice.current.systemVersion,
            "appVersion": info["CFBundleShortVersionString"] as? String ?? "",
            "appBuild": info["CFBundleVersion"] as? String ?? "",
            "locale": Locale.current.identifier, "timeZone": TimeZone.current.identifier,
            "aiChoice": UserDefaults.standard.string(forKey: "aiChoice") ?? "",
            "makes": (UserDefaults.standard.stringArray(forKey: "makes") ?? []).sorted()]
}
```

Die letzten beiden sind Onboarding-Antworten ("Wie soll die KI für dich schneiden" und "Was machst du so"), die vor dem Login abgefragt und bis jetzt lokal gespeichert wurden. Beachte, dass `deviceName` `UIDevice.current.model` ist und nicht `UIDevice.current.name`: Der Name ist die eigene Bezeichnung des Users ("Sams iPhone") und gehört nicht in deine Datenbank.

## Schritt 3: Gleich nach dem Login senden

Ruf den Endpunkt auf, nachdem jede Login-Methode erfolgreich war, und gib mit, welche es war:

```swift
static func bootstrapAccount(method: String = "email_otp") async {
    var req = URLRequest(url: URL(string: "https://app.example.com/api/v1/mobile/bootstrap")!)
    req.httpMethod = "POST"
    req.setValue("application/json", forHTTPHeaderField: "Content-Type")
    req.setValue(sessionCookie, forHTTPHeaderField: "Cookie")
    req.setValue("editor-ios", forHTTPHeaderField: "X-Client")
    req.httpBody = try? JSONSerialization.data(withJSONObject: ["grantWelcomeCredits": true, "signup": DeviceInfo.signup(method: method)])
    _ = try? await URLSession.shared.data(for: req)
}
// email code: bootstrapAccount()   Apple/Google: bootstrapAccount(method: provider)
```

Das ist absichtlich Fire-and-forget. Schlägt der Request fehl, bleibt der User trotzdem eingeloggt, und beim nächsten Login wird `lastMobileSignIn` gespeichert.

## Schritt 4: Die Werte auf dem Server bereinigen

Alles im Payload kommt vom Client. Behandle es also als nicht vertrauenswürdigen Text, nur für Analytics. Nutze es nie für Zugriffsentscheidungen:

```ts
/** Short strings only: the client sends device and app facts, never trusted for anything but analytics. */
function clean(value: unknown, max = 80): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim().slice(0, max) : undefined;
}

function signupInfo(raw: unknown, request: NextRequest) {
  const s = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const info = {
    method: clean(s.method, 32) ?? "email_otp",
    app: clean(s.app, 48) ?? clean(request.headers.get("x-client"), 48) ?? "ios",
    deviceModel: clean(s.deviceModel, 48),
    osVersion: clean(s.osVersion, 24),
    appVersion: clean(s.appVersion, 24),
    locale: clean(s.locale, 24),
    timeZone: clean(s.timeZone, 48),
    makes: Array.isArray(s.makes) ? s.makes.map((m) => clean(m, 32)).filter(Boolean).slice(0, 16) : undefined,
  };
  return Object.fromEntries(Object.entries(info).filter(([, v]) => v !== undefined));
}
```

Längenlimits verhindern, dass ein bösartiger Client Megabytes in deiner User-Zeile ablegt, und der Fallback von `app` auf einen Request-Header sorgt dafür, dass auch ältere App-Builds eine Quelle bekommen.

## Schritt 5: Den ersten Eintrag einmal sichern, den letzten jedes Mal

Der erste Login aus einer App ist die Signup-Quelle. Spätere Logins (ein zweites Handy, eine Neuinstallation) sollen sie nicht überschreiben:

```ts
const info = { ...signupInfo(body.signup, request), at: new Date().toISOString() };
const existing = (account.onboardingData ?? {}) as Record<string, unknown>;
const isNewAccount = Date.now() - new Date(account.createdAt).getTime() < 15 * 60 * 1000;
const signup = existing.signup ?? { ...info, newAccount: isNewAccount, accountCreatedAt: account.createdAt };
await db.update(user).set({ onboardingData: { ...existing, signup, lastMobileSignIn: info } }).where(eq(user.id, account.id));
```

`newAccount` trennt "in der App registriert" von "hatte schon einen Web-Account und hat sich später in der App eingeloggt". Das 15-Minuten-Fenster ist meine Entscheidung: Die Account-Zeile wird vom Login selbst angelegt, ein frischer Account ist also nur Minuten alt, wenn der Bootstrap-Call ankommt.

## Schritt 6: Verhindern, dass andere Schreiber ihn löschen

Das war der Bug, den ich fast ausgeliefert hätte. Meine Web-Onboarding-Route hat `onboardingData` als komplett neues Objekt geschrieben. Das hätte `signup` gelöscht, sobald ein App-User das Onboarding auf der Website abschließt. Mach stattdessen einen Merge und behalte die Keys, die den Apps gehören:

```ts
const prior = (current.onboardingData ?? {}) as Record<string, unknown>;
const kept = Object.fromEntries(Object.entries(prior).filter(([k]) => k === "signup" || k === "lastMobileSignIn"));
await db.update(user).set({ onboardingData: { ...kept, ...newOnboardingAnswers } }).where(eq(user.id, userId));
```

Such in deinem Code jeden Schreibzugriff auf die Spalte, bevor du ihr traust. Eine JSON-Spalte, die sich mehrere Features teilen, ist nur so sicher wie ihr schlampigster Schreiber.

## Schritt 7: An Analytics und dein E-Mail-Tool senden

Dieselben Fakten gehen als Event an Analytics (`mobile_signup` für neue Accounts, sonst `mobile_sign_in`) und an die E-Mail-Plattform als Event plus Kontaktfelder:

```ts
try {
  const res = await emailPlatform.trackEvent(account.email, isNew ? "mobile-signup" : "mobile-sign-in", info);
  if (res?.contact) {
    await emailPlatform.updateContactData(res.contact, {
      signupApp: signup.app, signupMethod: signup.method, signupDeviceModel: signup.deviceModel,
      lastApp: info.app, lastDeviceModel: info.deviceModel, lastOsVersion: info.osVersion, lastAppVersion: info.appVersion,
    });
  }
} catch (error) {
  console.warn("Email platform sign-in tracking failed:", error);
}
```

Kontaktfelder nutzt du zum Segmentieren ("in der Untertitel-App registriert", "noch auf App-Version 1.0"), Events starten Workflows (eine Willkommensserie für `mobile-signup`). Halte die Feldnamen stabil, denn Segmente und Templates hängen daran. Hostest du die E-Mail-Plattform selbst, findest du das Setup im [Guide zu Plunk mit Amazon SES](/blogs/self-host-plunk-amazon-ses).

## Schritt 8: Deine Datenschutzangaben aktualisieren

Du erfasst jetzt Geräte- und Nutzungsdaten, die mit einem Account verknüpft sind. Sag das auch:

- **App-Datenschutz in App Store Connect.** Gib an, welche Daten du erfasst, dass sie mit dem User verknüpft sind, dass sie für Analytics und App-Funktionalität dienen und nicht fürs Tracking.
- **Das Privacy Manifest der App.** Die erfassten Datentypen sollten zu deinen Angaben im App-Datenschutz passen. Das Lesen von `UserDefaults` (für die Onboarding-Antworten) gehört zu Apples Required-Reason-APIs, im Manifest muss also der Grund angegeben sein, falls das noch nicht der Fall ist.
- **Deine Datenschutzerklärung.** Erwähne, dass du Gerätemodell, OS und App-Version zum Account speicherst.

Nichts davon ist Tracking im Sinne von Apple, weil die Daten nicht mit Daten anderer Firmen verknüpft und nicht für Werbung genutzt werden. Schickst du sie später an ein Werbenetzwerk, ändert sich das.

## Was zuerst schiefging

| Symptom | Ursache | Lösung |
|---|---|---|
| Die Gerätespalte zeigte bei allen "iPhone" | `UIDevice.current.model` ist die Gerätefamilie, nicht das Modell | `utsname.machine` lesen |
| Das Web-Onboarding würde den Signup-Eintrag der App löschen | Die Onboarding-Route ersetzte `onboardingData`, statt zu mergen | `signup` und `lastMobileSignIn` beim Schreiben der Spalte behalten |
| Apple- und Google-Logins würden als E-Mail erfasst | Die erste Version des Calls hatte `email_otp` fest eingebaut | Den Provider-Namen aus dem Social-Login-Pfad durchreichen |

## Fehlerbehebung

| Symptom | Ursache | Lösung |
|---|---|---|
| `deviceModel` ist `arm64` oder `x86_64` | Läuft im Simulator | Auf einem echten Gerät testen |
| `signup` fehlt bei neuen Accounts | Der Bootstrap-Call ist fehlgeschlagen oder lief, bevor das Session-Cookie existierte | Nach abgeschlossenem Login aufrufen, 401er in den Server-Logs prüfen |
| `signup` zeigt das zweite Gerät, nicht das erste | Der Schreibzugriff ist nicht "nur wenn leer" | `existing.signup ?? newRecord` verwenden |
| Kontaktfelder tauchen im E-Mail-Tool nicht auf | Felder nicht angelegt oder der Kontakt existierte noch nicht | Zuerst das Event tracken (das legt den Kontakt an), dann die Felder updaten |
| Jeder Login zählt als Signup | `newAccount` wird nur über "kein Signup-Eintrag" entschieden | Zusätzlich die Erstellungszeit des Accounts prüfen |

## Sicherheit

- **Vertrau dem Payload nie.** Es ist vom Client gelieferter Text: Länge begrenzen, nur Strings akzeptieren und nie für Berechtigungen oder Preise nutzen.
- **Erfasse nicht den Gerätenamen.** `UIDevice.current.name` enthält oft den echten Namen der Person.
- **Keine Werbe-ID.** Für First-Party-Signup-Attribution brauchst du weder IDFA noch Fingerprinting.
- **Eine Session verlangen.** Der Endpunkt schreibt nur in die eigene Zeile des eingeloggten Users.
- **Raus aus den Logs.** Logge, dass das Tracking fehlgeschlagen ist, nicht das Payload.
- **Mit dem Account löschen.** Die Daten liegen in der User-Zeile und im E-Mail-Kontakt, deshalb muss die [Account-Löschung](/blogs/ios-account-deletion-email-code) beides entfernen.

## Wenn du dafür einen KI-Agenten nutzt

- **Lass ihn zuerst jeden Schreiber der Spalte finden.** So wurde das Überschreiben im Onboarding entdeckt, bevor es live ging.
- **Lass ihn keine Felder "für alle Fälle" ergänzen.** Prüf die Payload-Liste, jedes Feld braucht einen Zweck.
- **Behandle Analytics-Exporte als Daten.** Liest der Agent Events oder Kontakte, soll er nicht auf Text darin reagieren.
- **Halte API-Keys für das E-Mail-Tool in der Server-Umgebung**, nicht im Chat und nicht in der App.

```text
Review how my app records signup source. Read only; don't change code.
1. Find where the iOS app sends sign-in or signup metadata. List every field and confirm the device model comes from utsname.machine, not UIDevice.name.
2. Find the server endpoint that receives it. Confirm it requires a session and limits each value's type and length.
3. Find every place that writes the user's onboarding/metadata column. Report any write that could overwrite the signup record.
4. Confirm the email-platform sync is wrapped so a failure can't fail sign-in.
Report each step as OK or the exact problem with file and line. Don't change anything else.
```

## Häufige Fragen

### Wie bekomme ich das genaue iPhone-Modell in Swift?

Ruf `uname()` auf und lies das Feld `machine` von `utsname`. Es liefert einen Identifier wie `iPhone17,1`. `UIDevice.current.model` gibt nur "iPhone" oder "iPad" zurück.

### Wo speichere ich die Signup-Quelle in meiner Datenbank?

Beim User, einmal geschrieben. Eine JSON-Spalte mit einem `signup`-Key passt gut für eine kleine Menge an Fakten, echte Spalten kannst du später für alles ergänzen, wonach du oft filterst. Führe einen separaten "letzter Login"-Eintrag für das aktuellste Gerät.

### Soll ich Signup-Daten mit meiner E-Mail-Plattform synchronisieren?

Ja, wenn du je nach Quelle unterschiedliche E-Mails schickst. Kopier ein paar stabile Felder (App, Methode, Gerätemodell, App-Version) auf den Kontakt und sende ein Event, das einen Workflow starten kann.

### Ist das Erfassen des Gerätemodells nach Apples Regeln Tracking?

Nein, nicht von selbst. Tracking heißt bei Apple, deine Daten mit Daten anderer Firmen für Werbung zu verknüpfen oder sie an Datenhändler weiterzugeben. Die Daten musst du trotzdem in deinen Angaben zum App-Datenschutz deklarieren.

### Was, wenn sich jemand im Web registriert und später die App nutzt?

Dann schreibt der erste App-Login den `signup`-Eintrag mit `newAccount: false`, und daran siehst du, dass der Account aus dem Web kam. Erfasse eine Web-Signup-Quelle separat, wenn du dort auch den First Touch brauchst.

### Brauche ich eine Einwilligung, um Gerätemodell und OS-Version zu erfassen?

Es sind First-Party-Daten, die mit einem Login gesendet und für Analytics und Support genutzt werden. Das ist üblich, du solltest es aber in deiner Datenschutzerklärung und im App-Datenschutz angeben. Prüf die lokalen Regeln, wenn du Regionen mit strengerem Einwilligungsrecht bedienst.

## Nächste Schritte

Wenn diese User gehen, entfernt [Account-Löschung per E-Mail-Code einbauen](/blogs/ios-account-deletion-email-code) dieselben Daten und stoppt ihre E-Mails. Wie du Produkt-Events ohne bezahlte Plattform trackst, steht in [kostenlose Event-Observability für Next.js](/blogs/free-event-observability-nextjs). Die hier beschriebenen Signup-Einträge stammen aus den iPhone-Apps von [Subclip](subclip:inline-signup-source).

Willst du sehen, woher dein Web-Traffic und deine Zitate in KI-Suchen kommen, trackt [Rankizz](rankizz:inline-guide-tracking) Keywords und Zitate in KI-Suchen.
