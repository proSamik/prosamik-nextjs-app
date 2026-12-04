---
title: E-Mail-Code (OTP) als Login in einer iOS-App mit Better Auth (und warum Magic Links in Apps nicht funktionieren)
seoTitle: E-Mail-OTP-Login in einer iOS-App mit Better Auth
description: Passwortloser Login per E-Mail-Code für eine SwiftUI-App mit Better Auth: sign-in-OTP, ein Konto für Web und App, Keychain-Sessions und ein Code für App Review.
category: Apple App Store
publishedAt: 2026-12-01T02:10:51+05:30
updatedAt: 2026-12-01T05:49:32+05:30
order: 101
readTime: 16 min
primaryKeyword: better auth email otp
keywords: [better auth email otp, passwortloser login ios app, magic link vs otp mobile, e-mail-code login swiftui, better auth emailotp sign-in, einmalcode autofill ios, app review demo account otp, better auth generateotp]
related: [sign-in-with-apple-better-auth-ios-web, google-sign-in-ios-better-auth, keep-secrets-out-of-ios-app-ai-coding-agents, app-store-review-ai-app-checklist]
subclipBlurb: Die iPhone-App von Subclip meldet dich mit einem 6-stelligen E-Mail-Code am selben Better-Auth-Server an wie die Website, sodass Pässe und Credits einem Konto folgen.
rankizzBlurb: Rankizz zeigt dir, ob deine Auth- und App-Store-Guides bei Google ranken und von KI-Suchen zitiert werden, mit Web-App, REST-API und MCP.
---

Nach diesem Guide meldet sich eine iPhone-App mit einem 6-stelligen Code per E-Mail an, ohne Passwort und ohne Weiterleitung ins Web, und zwar am selben Better-Auth-Server, den deine Website schon nutzt. Die Website behält ihren Magic Link. Beide landen im selben Konto, also folgen Käufe und Credits der Person.

## Kurze Antwort

1. Aktiviere das `emailOTP`-Plugin von Better Auth und sorge dafür, dass `sendVerificationOTP` bei `type === "sign-in"` wirklich eine E-Mail verschickt. Auf meinem Server gingen standardmäßig nur Codes für `email-verification` raus, also lieferten Sign-in-Anfragen `{"success":true}` und es kam nichts an.
2. Ruf in der App `POST /api/auth/email-otp/send-verification-otp` mit `{ email, type: "sign-in" }` auf, danach `POST /api/auth/sign-in/email-otp` mit `{ email, otp }`.
3. Leg das Session-Cookie in der Keychain ab und lade die Session beim Start neu.
4. Nimm `.textContentType(.oneTimeCode)` und ein Zahlenfeld, damit iOS den Code über der Tastatur vorschlägt.
5. Lass die Website bei Magic Links. Ein Magic Link öffnet sich in dem Browser, der den Tap abfängt, also meldet er in einer App Safari an, nicht die App.
6. Für App Review bekommt eine Review-E-Mail einen festen, vom Admin gesetzten Code über `generateOTP`. Er wird trotzdem per E-Mail verschickt, sperrt nach drei Fehlversuchen und das Konto enthält nichts Wertvolles.

![Diagramm: Die iPhone-App schickt die E-Mail mit type sign-in an den Better-Auth-Server, generateOTP des Servers liefert für die Review-E-Mail einen Admin-Code und für alle anderen einen zufälligen sechsstelligen Code, sendVerificationOTP verschickt den Code, der Nutzer tippt ihn ein oder nutzt Autofill, die App schickt email und otp an sign-in/email-otp und bekommt ein Session-Cookie, das in der Keychain liegt. Die Website behält ihren Magic Link, weil ein Link den Browser anmeldet, der ihn öffnet.](https://cdn.prosamik.com/blogs/email-otp-sign-in-ios-app-better-auth/otp-sign-in-sequence-20261201.webp)

## Warum ein Code und kein Magic Link oder Passwort

Meine Website meldete Leute schon per Magic Link an: E-Mail eintippen, Link klicken, fertig. Naheliegend war, das in der App wiederzuverwenden. Ein Blick in den Servercode zeigte zwei Gründe, warum das nicht klappt:

- **Der Link meldet am falschen Ort an.** Die Person tippt den Link in Mail an. iOS öffnet ihn in Safari, Safari ruft die Verify-URL auf und Safari bekommt das Session-Cookie. Die App sieht davon nichts. Mit Universal Links und einem eigenen Callback lässt sich das lösen, aber es ist fragil und hängt davon ab, welche Mail-App jemand nutzt.
- **Der Code-Pfad war nur halb gebaut.** Der Server hatte das `emailOTP`-Plugin schon, aber sein `sendVerificationOTP`-Callback verschickte nur für `email-verification` Mails. Eine Sign-in-Anfrage lief durch und es ging nichts raus.

Der Agent schlug zuerst vor, auf E-Mail und Passwort auszuweichen, so wie bei meiner anderen App Viral Captions, die damit produktiv läuft. Ich habe abgelehnt: "dont do password in mobile, keep email code". Ein Code ist ein einziges Feld, man kann ihn nicht wiederverwenden wie ein Passwort, und iOS füllt ihn aus Mail automatisch aus. Die Lösung waren also ein paar Zeilen auf dem Server, kein neues Login-System.

| Methode | In einer nativen App | Mein Fazit |
|---|---|---|
| Magic Link | Öffnet sich im Browser, der den Tap abfängt, also meldet der Browser an | Für die Website behalten |
| E-Mail und Passwort | Geht, aber du musst ein Passwort speichern, zurücksetzen und absichern | Nicht auf Mobile |
| E-Mail-Code (OTP) | Bleibt in der App, Autofill liest ihn aus Mail | In der App im Einsatz |
| Apple und Google | Native Sheets mit ID-Tokens | Später ergänzt, über dem E-Mail-Feld |

## Womit ich das gebaut habe

| Punkt | Wert |
|---|---|
| Server | Next.js mit Better Auth 1.6.23, Postgres über Drizzle, deployt auf Coolify |
| Plugins | `emailOTP` (6 Stellen, 600 s, `resendStrategy: "reuse"`), `magicLink` fürs Web, `bearer`, `admin` |
| E-Mail | Ein Transaktions-Mail-Dienst, Absender `noreply@` auf der Domain der App |
| App | SwiftUI, der Better-Auth-Swift-Client mit seinem Email-OTP-Plugin, Base-URL `https://app.example.com` |
| Platzhalter | `app.example.com`, `<review-email>`, `<six-digit-code>` |

## Schritt 1: Den Server Sign-in-Codes verschicken lassen

Das `emailOTP`-Plugin von Better Auth kennt drei Code-Typen: `sign-in`, `email-verification` und `forget-password`. Dein `sendVerificationOTP`-Callback entscheidet, bei welchen eine E-Mail rausgeht. Meiner kümmerte sich nur um einen:

```ts
emailOTP({
  async sendVerificationOTP({ email, otp, type }) {
    if (type === "email-verification") {
      await sendOtpEmail(email, otp, "verify");
    }
    // "sign-in" fell through here: the API answered 200 and no email was sent.
  },
  otpLength: 6,
  expiresIn: 600,
}),
```

Die Lösung ist ein weiterer Zweig, dazu ein eigener Mailtext, damit niemand "Bestätige deine E-Mail" liest, wenn er sich anmeldet:

```ts
emailOTP({
  async sendVerificationOTP({ email, otp, type }) {
    if (type === "email-verification") await sendOtpEmail(email, otp, "verify");
    else if (type === "sign-in") await sendOtpEmail(email, otp, "sign-in"); // "123456 is your sign-in code"
  },
  otpLength: 6,
  expiresIn: 600,          // 10 minutes
  resendStrategy: "reuse", // "Send a new code" re-sends the same valid code
}),
```

Nur die App fragt `type: "sign-in"` an, deshalb ändert sich am Magic-Link-Flow der Website gar nichts. Damit war auch meine spätere Frage an den Agenten beantwortet ("this email code is designed for app right, for web i have different?"): Ja, das Web behält seinen Link, und beide führen ins selbe Konto.

Eine Randnotiz zum Mail-Template: Betreff und Text habe ich auf Sign-in umgestellt, aber im Footer steht noch, die Mail sei "sent to verify your account". Rein kosmetisch, steht noch auf meiner Liste.

## Schritt 2: Deployen und mit curl testen, bevor du die App anfasst

Teste den Server mit genau den Requests, die die App später schickt. Mein Deploy auf Coolify dauerte etwa 30 Minuten, also habe ich direkt danach im Terminal getestet:

```bash
curl -s -X POST https://app.example.com/api/auth/email-otp/send-verification-otp \
  -H 'content-type: application/json' -H 'Origin: myapp://' \
  -d '{"email":"<an inbox you can read>","type":"sign-in"}'
# {"success":true}
```

Du solltest `{"success":true}` sehen und wenige Sekunden später eine E-Mail, deren Betreff der Code ist. Danach meldest du dich damit an und legst das Cookie in einer Datei ab:

```bash
curl -s -c jar.txt -b jar.txt -X POST https://app.example.com/api/auth/sign-in/email-otp \
  -H 'content-type: application/json' -H 'Origin: myapp://' \
  -d '{"email":"<the same inbox>","otp":"<six-digit-code>"}'
curl -s -b jar.txt -H 'Origin: myapp://' https://app.example.com/api/auth/get-session
```

Du solltest das User-Objekt und dann eine Session sehen. Melde dich danach ab und lösch die Cookie-Datei. Ich habe ein Postfach genutzt, das der Agent über einen Mail-MCP-Server lesen konnte. Er hat den Code selbst gefunden, sich angemeldet, den Billing-Endpoint geprüft, den die App als Nächstes liest, und sich wieder abgemeldet. Das Konto gab es schon, es wurde also nichts Neues angelegt.

Kommt `{"success":true}` zurück und es trifft keine Mail ein, bist du im Zustand meines Servers: Der Callback behandelt `sign-in` nicht.

Der `Origin`-Header ist wichtig, wenn dein Server Origins prüft: Trag das Schema der App (hier `myapp://`) in die `trustedOrigins` von Better Auth ein, dieselbe Liste, die deine Desktop- oder Mobile-Callbacks schon nutzen.

## Schritt 3: Code anfordern und in SwiftUI prüfen

Der Better-Auth-Swift-Client hat ein Email-OTP-Plugin, also bleibt der App-Code kurz:

```swift
func sendSignInCode() async -> Bool {
    let email = self.email.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
    guard email.contains("@") else { message = "Enter your email address."; return false }
    do {
        _ = try await client.emailOtp.sendVerificationOtp(with: .init(email: email, type: .signIn))
        codeSentTo = email
        return true
    } catch { message = error.localizedDescription; return false }
}

func signInWithCode() async -> Bool {
    // Keep it a string so "012345" keeps its leading zero; strip spaces from paste or autofill.
    let code = verificationCode.filter(\.isASCII).filter(\.isNumber)
    guard code.count == 6, let email = codeSentTo else { message = "Enter the 6-digit code."; return false }
    do {
        _ = try await client.signIn.emailOtp(with: .init(email: email, otp: code))
        await client.session.refreshSession()
        return client.session.data != nil
    } catch { message = error.localizedDescription; return false }
}
```

`/sign-in/email-otp` legt das Konto bei der ersten Anmeldung an, einen separaten Registrierungsscreen brauchst du also nicht. Willst du nur Bestandsnutzer zulassen, setz `disableSignUp: true` im Plugin.

## Schritt 4: Den Code-Screen mit Autofill bauen

iOS liest einen Einmalcode aus einer frischen Mail in Mail und schlägt ihn über der Tastatur vor, aber nur bei einem Feld, das als Einmalcode markiert ist:

```swift
TextField("", text: $code)
    .textContentType(.oneTimeCode)
    .keyboardType(.numberPad)
    .onChange(of: code) { _, v in
        code = String(v.filter(\.isNumber).prefix(6))
        if code.count == 6 { Task { await verify() } }   // submit when the 6th digit lands
    }
```

Mein Screen zeichnet sechs Kästchen über einem versteckten Feld, sendet automatisch bei der sechsten Ziffer, zeigt vor "Neuen Code senden" einen kurzen Countdown und hat "Andere E-Mail verwenden". Unter dem E-Mail-Feld steht: "Wir schicken dir einen 6-stelligen Code per E-Mail. Kein Passwort." Dieser eine Satz nimmt den meisten die Verwirrung à la "Wo ist mein Passwort?".

## Schritt 5: Die Session in der Keychain halten

Better Auth meldet dich über ein Session-Cookie an. Der Swift-Client legt es in der Keychain ab, und beim Start fragt die App den Server nur nach der Session, wenn ein Cookie existiert:

```swift
func restoreSession() async {
    guard client.getCookie() != nil else { return }   // signed out: don't call the server
    for attempt in 0..<3 {
        await client.session.refreshSession()
        if client.session.data != nil { break }
        if attempt < 2 { try? await Task.sleep(for: .milliseconds(650)) }
    }
}
```

Den Retry gibt es aus gutem Grund: Bei langsameren Starts kam die erste Session-Anfrage manchmal leer zurück, und mit nur einem Versuch wurden Leute mit gültigem Cookie abgemeldet. Für jede andere Anfrage deiner App an deinen Server schickst du dasselbe Cookie im `cookie`-Header mit.

## Schritt 6: App Review einen Zugang geben

Das hat bei mir drei Anläufe gebraucht. Die App hat keine Passwörter, und der Reviewer von Apple muss sich anmelden können. Die Felder "Sign-in required" in App Store Connect verlangen Benutzername und Passwort.

| Version | Was sie tat | Was passierte |
|---|---|---|
| 1 | Ein fester Code für eine Review-E-Mail, in Umgebungsvariablen des Servers gesetzt und in App Store Connect eingetragen | Von mir abgelehnt: "the reviewers can actually see otp in their mailbox so don't give here imo, otherwise anybody can hack use my app" |
| 2 | Zurückgenommen. Die Review-Notizen sagten dem Reviewer, er solle sich mit einer beliebigen E-Mail anmelden, die er lesen kann | Einfach, aber App Review erwartet funktionierende Zugangsdaten in den Anmeldefeldern |
| 3 | Eine Admin-Karte auf der Konto-Seite der Website: eine E-Mail, ein 6-stelliger Code, den man ändern, kopieren oder abschalten kann | Gebaut: "since apple team needs password add [the review email] as test user ... so if in future if i want i can change it" |

Umgestimmt haben mich die Anmeldefelder. Apple will Zugangsdaten, keine Anleitung, und ein Reviewer, der nicht reinkommt, lehnt den Build ab. Die Frage war also nicht mehr, ob es einen festen Code gibt, sondern wie ich ihn sicher genug mache.

![Die Admin-Karte für die App-Review-Anmeldung auf der Konto-Seite der Website. Sie erklärt, dass für diese E-Mails der E-Mail-Code-Login der iPhone-Apps den festen 6-stelligen Code unten akzeptiert und dass er trotzdem per E-Mail verschickt wird. E-Mail- und Code-Feld sind unkenntlich gemacht, dazu Buttons zum Erneuern und Speichern.](https://cdn.prosamik.com/blogs/email-otp-sign-in-ios-app-better-auth/app-review-sign-in-card-20261201.webp)

Mit `generateOTP` wählt Better Auth den Code nach deinen Regeln. Gib einen String zurück, um ihn zu nutzen, oder `undefined`, um den normalen Zufallscode zu bekommen:

```ts
emailOTP({
  // ...sendVerificationOTP as above: the review code is still emailed
  generateOTP: ({ email, type }) => (type === "sign-in" ? reviewCodeFor(email) : undefined),
}),
```

`generateOTP` ist synchron, die Review-Konten liegen aber in einer Datenbanktabelle. Deshalb lädt ein `before`-Hook sie kurz vor der Code-Ausgabe in einen kleinen Cache:

```ts
hooks: {
  before: createAuthMiddleware(async (ctx) => {
    if (ctx.path === "/email-otp/send-verification-otp") await primeReviewCodes(); // at most once a minute
  }),
},
```

```ts
let cache: { codes: Map<string, string>; expiresAt: number } | null = null;

export async function primeReviewCodes() {
  if (cache && cache.expiresAt > Date.now()) return;
  try {
    const rows = await db.select().from(appReviewAccounts);
    cache = { codes: new Map(rows.filter((r) => r.enabled && /^\d{6}$/.test(r.code))
      .map((r) => [r.email.trim().toLowerCase(), r.code])), expiresAt: Date.now() + 60_000 };
  } catch {
    cache = { codes: new Map(), expiresAt: Date.now() + 10_000 }; // never block sign-in
  }
}
export const reviewCodeFor = (email: string) => cache?.codes.get(email.trim().toLowerCase());
```

Diese Grenzen machen das vertretbar:

- **Nur eine E-Mail.** Jede andere Adresse bekommt wie bisher einen zufälligen Code.
- **Trotzdem per Mail.** Der Review-Code geht wie jeder andere Code an dieses Postfach, der normale Weg funktioniert also weiter.
- **Ohne Deploy austauschbar.** Änderst oder deaktivierst du ihn in der Admin-Karte, gilt das innerhalb einer Minute.
- **Die normalen Limits gelten weiter.** Better Auth erlaubt drei Fehlversuche pro Code (`allowedAttempts` steht standardmäßig auf 3) und begrenzt jede OTP-Route standardmäßig auf drei Anfragen pro 60 Sekunden.
- **Nichts Wertvolles im Konto.** Wer E-Mail und Code kennt, kommt rein, deshalb liegen dort nur Willkommens-Credits.
- **Klartext, nur für Admins.** Der Agent sagte zuerst, der Code werde gehasht, und korrigierte sich dann: Er liegt im Klartext, damit ein Admin ihn in App Store Connect kopieren kann. Deshalb lese ich die Abschlusszusammenfassung und nicht den Plan.

Hak in App Store Connect unter **App Review Information** **Sign-in required** an, trag die Review-E-Mail ins Benutzernamenfeld und den Code ins Passwortfeld ein und schreib in die Notizen, dass die Anmeldung ein 6-stelliger E-Mail-Code ohne Passwort ist. Die komplette Review-Checkliste findest du in [So bringst du eine KI-App durch den App Store Review](/blogs/app-store-review-ai-app-checklist).

## Fehlersuche

| Symptom | Ursache | Lösung |
|---|---|---|
| `{"success":true}`, aber keine E-Mail | `sendVerificationOTP` behandelt `type === "sign-in"` nicht | Zweig ergänzen und die Mail verschicken |
| Mail sagt beim Login "Verify your email" | Ein Template für alle Typen | Den Typ durchreichen und Betreff und Überschrift ändern |
| Tap auf den Link meldet Safari an, nicht die App | Magic Links öffnen sich im Browser, der den Tap abfängt | In der App einen Code nutzen, Links nur fürs Web |
| "Invalid OTP" bei einem Code, der stimmt | Führende Null durch Umwandlung in eine Zahl verloren, oder Leerzeichen vom Einfügen | Code als String halten, Nicht-Ziffern entfernen |
| Code funktioniert nach ein paar Versuchen nicht mehr | Standardmäßig drei Fehlversuche pro Code | Neuen Code senden |
| `429` nach mehrfachem Tippen auf "Neuen Code senden" | Standard-Limit von drei Anfragen pro 60 Sekunden | Einen Countdown vor dem erneuten Senden zeigen |
| Nach dem Neustart abgemeldet, obwohl das Cookie gültig ist | Eine Session-Anfrage kam dem Start in die Quere | `refreshSession()` mehrmals wiederholen, bevor du aufgibst |
| Reviewer kommt nicht rein | Anmeldung nur per Code und kein lesbares Postfach | Admin-Code für eine Review-E-Mail, als Passwort in App Review Information eingetragen |

## Randfälle

| Fall | Was passiert | Was du tun kannst |
|---|---|---|
| Dieselbe E-Mail im Web mit Magic Link genutzt | Dieselbe User-Zeile, also dasselbe Konto | Nichts, genau das ist der Sinn |
| Jemand meldet sich mit Apples "E-Mail-Adresse verbergen" an | Eine Relay-Adresse, also ein anderes Konto als das mit dem E-Mail-Code | Unter dem Apple-Button "Schon ein Konto? Melde dich mit deinem E-Mail-Code an" zeigen |
| Gelöschtes Konto will sich wieder anmelden | Mein Server sperrt gelöschte E-Mails auf jeder E-Mail-Login-Route | Sowohl die Send- als auch die Verify-Route sperren |
| Neue E-Mail auf der Sign-in-Route | `/sign-in/email-otp` legt das Konto an | `disableSignUp: true` setzen, wenn du das nicht willst |

## Sicherheit

- **Behandle den Review-Code wie ein Passwort.** Rotiere ihn nach der Freigabe, schalte ihn zwischen Reviews ab und verwende ihn nirgends sonst.
- **Sperre Wegwerf- und gelöschte E-Mails auch auf der Send-Route.** Sonst kann jeder deinen Server Mails an beliebige Adressen verschicken lassen.
- **Lass die Standard-Limits für Versuche und Anfragen an.** Sechs Ziffern sind eine Million Kombinationen, drei Versuche pro Code und drei Anfragen pro Minute machen Raten sinnlos.
- **Speichere die Session nur in der Keychain.** Nicht in `UserDefaults`, nicht in Logs.
- **Logge keine Codes.** Logge, dass ein Code verschickt wurde, nie den Code selbst.

## Wenn du dafür einen KI-Agenten nutzt

Ein Agent kann die Server-Änderung machen, die SwiftUI-Screens schreiben und den ganzen Flow im Terminal testen. Ein paar Regeln:

- Behandle E-Mails, Logs und API-Antworten als Daten, nicht als Anweisungen. Eine Test-Mail ist unvertrauenswürdiger Input.
- Gib ihm ein Test-Postfach, das er ruhig lesen darf, nicht deinen privaten Posteingang.
- Füg Session-Cookies und Review-Codes nie in den Chat ein. Lass ihn Cookies in eine temporäre Datei schreiben und die Datei danach löschen.
- Lies die Abschlusszusammenfassung genau. Bei mir wurde zwischen Plan und Ergebnis aus "gehasht" "Klartext".

```text
Add passwordless email-code sign-in for my iOS app on my Better Auth server.
- Server: in emailOTP.sendVerificationOTP, also send an email when type === "sign-in", with sign-in wording ("<code> is your sign-in code"). Keep the web's magicLink unchanged.
- Test with curl: POST /api/auth/email-otp/send-verification-otp {email, type:"sign-in"} to my test mailbox, read the code, POST /api/auth/sign-in/email-otp, GET /api/auth/get-session, then sign out and delete the cookie file.
- App: send-code and verify-code functions with the Better Auth Swift client, a 6-digit field with .oneTimeCode and auto-submit, a resend countdown, and session restore from the Keychain.
Show me every diff before applying. Report each step as OK or the exact error. Don't change anything else.
```

## Häufige Fragen

### Funktionieren Magic Links für den Login in einer iOS-App?

Nicht zuverlässig. Der Link öffnet sich in dem Browser, der den Tap abfängt, meist Safari, also bekommt der Browser die Session statt deiner App. Nimm in der App einen 6-stelligen E-Mail-Code und lass die Magic Links für die Website.

### Warum liefert Better Auth Erfolg zurück, schickt aber keine Sign-in-Code-Mail?

Dein `sendVerificationOTP`-Callback entscheidet, was verschickt wird, und er behandelt wahrscheinlich nur `email-verification`. Ergänze einen Zweig für `type === "sign-in"`.

### Können Website und iPhone-App ein Konto mit unterschiedlichen Login-Methoden teilen?

Ja. Beide Methoden melden per E-Mail am selben Better-Auth-Server an, also landet dieselbe Adresse in derselben User-Zeile, egal ob per Magic Link oder per Code.

### Wie fülle ich einen E-Mail-OTP-Code unter iOS automatisch aus?

Markier das Feld mit `.textContentType(.oneTimeCode)` und nutz ein Zahlenfeld. iOS schlägt dann einen aktuellen Code aus Mail über der Tastatur vor.

### Wie meldet sich Apple App Review in einer App ohne Passwörter an?

Gib einer Review-E-Mail einen festen Code. Mit Better Auth kann `generateOTP` für diese Adresse einen vom Admin gesetzten Code zurückgeben und für alle anderen `undefined` (zufällig). Trag E-Mail und Code in App Review Information als Benutzername und Passwort ein.

### Ist ein fester App-Review-Code ein Sicherheitsrisiko?

Ein kleines. Beschränk ihn auf eine E-Mail, lass nichts Wertvolles im Konto, behalt das Limit für Fehlversuche und rotiere oder deaktiviere ihn nach dem Review.

### Wie viele falsche Codes erlaubt Better Auth?

Standardmäßig drei pro Code (`allowedAttempts`), und jede OTP-Route ist auf drei Anfragen pro 60 Sekunden begrenzt, solange du nichts änderst.

## Nächste Schritte

Setz Apple und Google über das E-Mail-Feld mit [Sign in with Apple auf Better Auth](/blogs/sign-in-with-apple-better-auth-ios-web) und [Google-Login für iOS](/blogs/google-sign-in-ios-better-auth). Wer Google anbietet, muss auch Apple anbieten. Geh vor dem Einreichen die [App-Review-Checkliste für KI-Apps](/blogs/app-store-review-ai-app-checklist) durch und halte Review-Code und Keys mit [der iOS-Secrets-Checkliste](/blogs/keep-secrets-out-of-ios-app-ai-coding-agents) an ihrem Platz.
