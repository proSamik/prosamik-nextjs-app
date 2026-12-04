---
title: Konto löschen per E-Mail-Code in einer iOS-App einbauen (und die richtigen E-Mails verschicken)
seoTitle: Konto löschen in iOS-Apps per E-Mail-Code einbauen
description: Konto löschen direkt in der App, bestätigt mit 6-stelligem E-Mail-Code: Better-Auth-Routen, gehashte Codes in Redis, SwiftUI-Sheet, Hooks und Abschieds-Mails.
category: Apple App Store
publishedAt: 2026-12-01T02:11:31+05:30
updatedAt: 2026-12-01T02:11:31+05:30
order: 95
readTime: 13 min
primaryKeyword: ios konto löschen pflicht
keywords: [ios konto löschen pflicht, better auth delete user, app store richtlinie 5.1.1(v), konto löschen e-mail code, konto löschen otp swiftui, better auth afterdelete hook, konto löschen bestätigungs-mail, gelöschten nutzer abmelden newsletter]
related: [sign-in-with-apple-better-auth-ios-web, self-host-plunk-amazon-ses, keep-secrets-out-of-ios-app-ai-coding-agents, record-signup-source-device-model-ios]
subclipBlurb: Der AI Video Editor von Subclip löscht Konten genau so: Pässe, Credits und Cloud-Projekte verschwinden mit einem Code per E-Mail, Projekte auf dem iPhone bleiben auf dem Gerät.
rankizzBlurb: Rankizz zeigt dir, wie Entwickler-Guides wie dieser ranken und in KI-Suchen zitiert werden, als Web-App, REST-API und MCP.
---

Nach diesem Guide hat deine iPhone-App einen Bildschirm „Konto löschen“, der einen 6-stelligen Code per E-Mail schickt, das Konto nur löscht, wenn der richtige Code zurückkommt, und danach eine Abschieds-Mail verschickt und die Person aus allen Verteilern austrägt. Damit erfüllst du die App-Store-Richtlinie 5.1.1(v): Apps, in denen man ein Konto anlegen kann, müssen es auch in der App wieder löschen lassen.

Der Guide ist für Entwickler mit einer Swift-App und eigenem Auth-Server. Die Server-Beispiele nutzen Better Auth auf Next.js mit Redis, die E-Mails laufen über eine E-Mail-Plattform mit Direktversand als Fallback. Du brauchst eine angemeldete Session in der App und einen Weg, Transaktions-Mails zu verschicken.

![Diagramm: Im Sheet „Konto löschen“ in den Einstellungen der iPhone-App steht, was gelöscht wird, dazu der Button „Code per E-Mail senden“. Er ruft POST /account/delete-code auf, das eine Session braucht, 5 Codes pro Stunde erlaubt, 6 Ziffern gehasht speichert und sie 10 Minuten lang und für 5 Fehlversuche akzeptiert. Der Code landet im Postfach, die Person tippt ihn ein und die App sendet DELETE /account mit dem Code. Der Server prüft ihn: ok startet deleteUser, invalid, expired oder too_many_attempts liefern 400. beforeDelete kann das Löschen stoppen: Es widerruft das Sign-in-with-Apple-Token, wartet auf laufende KI-Jobs und entfernt gespeicherte Medien und geteilte Projekte; wirft es einen Fehler, bleibt das Konto bestehen. afterDelete läuft nach bestem Wissen und macht nie etwas rückgängig: Es protokolliert die Löschung, löscht Billing-Kunden, löst ein Account-deleted-Event für die Abschieds-Mail mit Direktversand als Fallback aus und meldet den Kontakt ab und stoppt weitere Workflows.](https://cdn.prosamik.com/blogs/ios-account-deletion-email-code/account-deletion-flow-20261201.webp)

## Warum ein Code statt eines Taps

Im AI Video Editor von Subclip gab es zuerst einen Alert, in dem man zur Bestätigung seine E-Mail-Adresse eintippen musste. Das beweist nur, dass du eine Adresse tippen kannst, nicht, dass dir das Konto gehört, und jeder mit einem entsperrten Handy schafft das. Ich wollte die Löschung „via email OTP instead of direct“, also muss die Anfrage jetzt mit einem Code aus dem Postfach des Kontos zurückkommen:

- **Er beweist Besitz.** Nur wer die E-Mails des Kontos lesen kann, kommt bis zum Ende.
- **Er verhindert Unfälle.** Niemand löscht ein Jahr Projekte und Credits mit einem Tap auf die falsche Zeile.
- **Es bleibt in der App.** Apple will die Löschung in der App, nicht „schreib dem Support“. Ein Code, der in der App angefordert und eingetippt wird, hält den ganzen Ablauf in der App.

Der Preis: ein Schritt mehr, und es hängt an der E-Mail-Zustellung. Melden sich deine Nutzer schon per E-Mail-Code an, kennen sie das.

## Die kurze Antwort

1. `POST /api/v1/account/delete-code` (angemeldet): 6-stelligen Code erzeugen, den Hash 10 Minuten in Redis speichern, mit Versuchszähler, und den Code per E-Mail schicken. Erlaube 5 Codes pro Stunde.
2. `DELETE /api/v1/account` mit `{ "code": "123456" }`: Code prüfen (5 Fehlversuche, danach braucht es einen neuen Code), dann `deleteUser` von Better Auth aufrufen.
3. Aufräumarbeiten, die klappen müssen, kommen in `beforeDelete` (Sign in with Apple widerrufen, gespeicherte Dateien entfernen). Wirft dort etwas einen Fehler, bleibt das Konto bestehen.
4. Benachrichtigungen kommen in `afterDelete` (protokollieren, Billing-Kunden löschen, Abschieds-Mail, abmelden), jeweils in einem eigenen try/catch.
5. In der App: ein Sheet, das erklärt, was gelöscht wird, ein Button „Code per E-Mail senden“, ein Code-Feld und „Konto löschen“.

## Womit ich das getestet habe

| Punkt | Wert |
|---|---|
| App | SwiftUI-iPhone-App, Session-Cookie von Better Auth |
| Server | Next.js Route Handler, Better-Auth-Hooks in `user.deleteUser` |
| Code-Speicher | Redis (`SET` mit `EX`) |
| E-Mail | Workflow einer E-Mail-Plattform für die Abschieds-Mail, Direktversand als Fallback |
| Ältere App | Eine zweite App bestätigt noch per eingetippter E-Mail; beide funktionieren |
| Platzhalter | `https://app.example.com`, `<user-id>` |

Die Server-Routen habe ich mit Type-Checks getestet, die App per Build auf dem Handy. Eine komplette Löschung auf dem Handy hatte ich beim Schreiben noch nicht ausprobiert, weil das Testgerät nicht angemeldet war. Sieh das App-Sheet also als gebaut und geprüft an, nicht als von vorn bis hinten bewiesen.

## Schritt 1: Code erzeugen und speichern

Erzeuge den Code mit einer kryptografischen Zufallsfunktion und speichere ihn nie im Klartext. Ich hashe `userId:code` mit SHA-256 und lege den Hash zusammen mit einem Versuchszähler ab:

```ts
import { createHash, randomInt, timingSafeEqual } from "node:crypto";

const TTL_SECONDS = 10 * 60, MAX_ATTEMPTS = 5;
const key = (userId: string) => `myapp:account-delete-code:${userId}`;
const hash = (userId: string, code: string) => createHash("sha256").update(`${userId}:${code}`).digest("hex");

export async function createDeleteCode(userId: string) {
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await redis.set(key(userId), JSON.stringify({ h: hash(userId, code), tries: 0 }), "EX", TTL_SECONDS);
  return code;
}
```

Pro Nutzer gibt es einen Code: Wer einen neuen anfordert, ersetzt den alten. Weil die User-ID im Hash steckt, ist ein Code von einem Konto für ein anderes wertlos.

## Schritt 2: Code mit Versuchslimit prüfen

```ts
export async function checkDeleteCode(userId: string, code: string) {
  const raw = await redis.get(key(userId));
  if (!raw) return "expired";
  const entry = JSON.parse(raw) as { h: string; tries: number };
  if (entry.tries >= MAX_ATTEMPTS) { await redis.del(key(userId)); return "too_many_attempts"; }
  const given = Buffer.from(hash(userId, code.replace(/\D/g, "")), "hex"), want = Buffer.from(entry.h, "hex");
  if (timingSafeEqual(given, want)) { await redis.del(key(userId)); return "ok"; }
  const ttl = await redis.ttl(key(userId));
  await redis.set(key(userId), JSON.stringify({ ...entry, tries: entry.tries + 1 }), "EX", Math.max(1, ttl));
  return "invalid";
}
```

Zwei Details: Beim Hochzählen der Fehlversuche bleibt die Rest-TTL erhalten (falsche Eingaben verlängern die Lebensdauer des Codes also nicht), und eine erfolgreiche Prüfung löscht den Code, damit er nicht zweimal funktioniert.

## Schritt 3: Die beiden Routen anlegen

Die Code-Route braucht eine Session und ein Rate Limit und nutzt die Anmelde-Mail mit einem anderen Zweck wieder:

```ts
// POST /api/v1/account/delete-code
const session = await auth.api.getSession({ headers: request.headers });
if (!session?.user) return NextResponse.json({ error: "not_authenticated" }, { status: 401 });
const { count } = await incrementRateLimit(`ratelimit:delete-code:${session.user.id}`, 60 * 60 * 1000);
if (count > 5) return NextResponse.json({ error: "too_many_requests", message: "Too many codes requested. Try again in an hour." }, { status: 429 });
const code = await createDeleteCode(session.user.id);
await sendOTPEmail(session.user.email, code, session.user.name, "delete-account");
```

Der Betreff der E-Mail sagt, wofür der Code gedacht ist („123456 ist dein Code zum Löschen deines Kontos“), und im Text steht, dass man sie ignorieren soll, wenn man nichts angefordert hat. Ein Anmelde-Code und ein Lösch-Code sollten nie gleich aussehen.

Die Lösch-Route akzeptiert entweder den neuen Code oder die eingetippte E-Mail der älteren App, damit die ältere App weiter funktioniert:

```ts
// DELETE /api/v1/account  body: { code } (new app) or { confirmationEmail } (older app)
const body = z.object({
  code: z.string().trim().regex(/^\d{6}$/).optional(),
  confirmationEmail: z.string().trim().email().optional(),
}).refine((b) => b.code || b.confirmationEmail).parse(await request.json());

if (body.code) {
  const check = await checkDeleteCode(session.user.id, body.code);
  if (check !== "ok") return NextResponse.json({ error: `code_${check}`, message: messageFor(check) }, { status: 400 });
} else if (body.confirmationEmail.toLowerCase() !== session.user.email.toLowerCase()) {
  return NextResponse.json({ error: "email_mismatch" }, { status: 400 });
}
await auth.api.deleteUser({ headers: request.headers, body: {} });
```

Gib für jeden Fehlerfall eine eigene Meldung zurück („Dieser Code hat nicht funktioniert“, „Zu viele falsche Codes. Fordere einen neuen Code an.“, „Der Code ist abgelaufen. Fordere einen neuen Code an.“), denn die Person kann in jedem Fall etwas anderes tun.

## Schritt 4: Aufräumen in beforeDelete und afterDelete aufteilen

`user.deleteUser` von Better Auth hat zwei Hooks, und die Aufteilung entscheidet, was passiert, wenn etwas schiefgeht.

**`beforeDelete`** läuft, solange das Konto noch existiert. Hier gehört alles hin, was passieren muss, denn ein Fehler stoppt die Löschung und die Person kann es nochmal versuchen:

```ts
beforeDelete: async (user) => {
  try { await revokeSignInWithApple(user.id); } catch (e) { console.error("Apple revoke failed", e); }
  await waitForRunningJobs(user.id);          // throws CONFLICT: "please retry shortly"
  await deleteStoredMedia(user.id);           // throws: "your account was not deleted, please retry"
  await deleteSharedProjects(user.id);
},
```

Sign in with Apple zu widerrufen gehört zu Apples Löschregeln. Wie du das dafür nötige Token aufbewahrst, steht im [Guide zu Sign in with Apple und Better Auth](/blogs/sign-in-with-apple-better-auth-ios-web).

**`afterDelete`** läuft, wenn das Konto schon weg ist. Hier darf nichts einen Fehler werfen, weil ein Ausfall bei einem Anbieter weder ein halb gelöschtes Konto hinterlassen noch das Konto zurückholen darf. Jeder Schritt bekommt sein eigenes try/catch:

```ts
afterDelete: async (user) => {
  try { await recordDeletedAccount(user); } catch (e) { console.error(e); }
  try { await deleteBillingCustomers(user.id); } catch (e) { console.error(e); }  // payment provider, RevenueCat
  try {
    // The email platform's "account deleted" workflow sends the goodbye email.
    const tracked = await emailPlatform.trackEvent(user.email, "account-deleted", { name: user.name });
    if (!tracked) await sendAccountDeletedEmail(user.email, user.name);   // direct send if the platform is down
  } catch (e) { console.error(e); }
  try { await emailPlatform.unsubscribeAndStopWorkflows(user.email); } catch (e) { console.error(e); }
},
```

Eine Admin-Route zum Löschen von Nutzern kann dieselben zwei Hooks aufrufen, damit Löschungen durch den Support dieselbe E-Mail auslösen und dasselbe aufräumen.

## Schritt 5: Die richtigen E-Mails verschicken

Drei E-Mails hängen an diesem Ablauf, jede hat genau eine Aufgabe:

| E-Mail | Wann | Was drinsteht |
|---|---|---|
| Lösch-Code | Nach „Code per E-Mail senden“ | Der Code, dass er zum Löschen des Kontos dient, und „ignoriere das, wenn du nichts angefordert hast“ |
| Konto gelöscht | Nachdem die Löschung geklappt hat | Was entfernt wurde und was bleibt (Projekte auf dem Gerät) |
| Alles andere | Nie wieder | Der Kontakt ist abgemeldet und wartende Workflows sind gestoppt |

Eine „Konto gelöscht“-Mail hatte ich schon, also nutzt der neue Ablauf sie weiter: Die Löschung löst in der E-Mail-Plattform ein `account-deleted`-Event aus, dessen Workflow die Abschieds-Mail verschickt und danach den Kontakt abmeldet. Die Reihenfolge ist wichtig. Meldest du zuerst ab, geht die Abschieds-Mail womöglich nie raus; vergisst du das Abmelden, bekommt ein gelöschter Nutzer nächste Woche noch „Deine Testphase endet bald“. Meine E-Mail-Plattform ist selbst gehostet; dazu mehr in [Plunk mit Amazon SES selbst hosten](/blogs/self-host-plunk-amazon-ses).

## Schritt 6: Das Sheet in SwiftUI bauen

Das Sheet erklärt, was gelöscht wird, schickt den Code und aktiviert „Konto löschen“ erst, wenn sechs Ziffern eingegeben sind:

```swift
struct DeleteAccountSheet: View {
    @State private var sent = false, busy = false
    @State private var code = ""
    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            Text("Delete your account?").font(.title2.bold())
            Text("This permanently deletes your account, passes, credits and cloud projects. Projects on this iPhone stay here. This can't be undone.")
            if sent {
                TextField("6-digit code", text: $code)
                    .keyboardType(.numberPad).textContentType(.oneTimeCode)
                    .onChange(of: code) { _, v in code = String(v.filter(\.isNumber).prefix(6)) }
                Button("Send a new code") { send() }
            }
            Button(sent ? "Delete account" : "Email me a code") { sent ? delete() : send() }
                .disabled(busy || (sent && code.count != 6))
        }
    }
}
```

Mit `textContentType(.oneTimeCode)` bietet iOS den Code aus Mail über der Tastatur an. Nach erfolgreicher Löschung meldest du dich lokal ab (nach bestem Wissen, das Server-Konto ist ja schon weg), setzt die Analytics-Identität zurück und zeigst eine kurze Meldung, dass lokale Projekte erhalten bleiben.

## Was zuerst schiefging

| Symptom | Ursache | Fix |
|---|---|---|
| Zum Löschen reichte eine eingetippte E-Mail in einem Alert | Die erste Version bestätigte die Absicht, nicht den Besitz | Code per E-Mail schicken und beim Löschen verlangen |
| Zwei Apps, zwei Bestätigungsarten | Die ältere App sendet weiter `confirmationEmail` | Auf derselben Route entweder `code` oder `confirmationEmail` akzeptieren, damit der ältere Build weiterläuft |
| Kann ein Anbieter-Ausfall eine Löschung rückgängig machen? | Billing- und E-Mail-Aufräumen liefen erst, als das Konto schon weg war | Jeden Schritt in `afterDelete` einzeln absichern; dort nie einen Fehler werfen |
| Ein gelöschter Nutzer bekam weiter Workflow-Mails | Der Kontakt blieb in der E-Mail-Plattform angemeldet | Abmelden und Workflows stoppen, nachdem die Abschieds-Mail ausgelöst wurde |

## Fehlerbehebung

| Symptom | Ursache | Fix |
|---|---|---|
| `not_authenticated` (401) | Das Session-Cookie wurde nicht gesendet oder ist abgelaufen | Cookie bei beiden Aufrufen mitschicken; Person bitten, sich neu anzumelden |
| „Too many codes requested“ (429) | Mehr als 5 Codes in einer Stunde | Warten oder das Limit mit Bedacht erhöhen |
| „The code expired“ | Mehr als 10 Minuten vergangen oder ein neuerer Code hat ihn ersetzt | „Neuen Code senden“ tippen und die neueste E-Mail verwenden |
| „Too many wrong codes“ | 5 Fehlversuche | Neuen Code anfordern |
| Löschen schlägt fehl mit „please retry shortly“ | Für den Nutzer läuft noch ein Hintergrund-Job | Nach dem Ende nochmal versuchen; das ist `beforeDelete`, das deine Daten schützt |
| Keine Abschieds-Mail | E-Mail-Plattform down und Direktversand fehlgeschlagen, oder die Adresse ist nicht zustellbar | Server-Logs prüfen; das Konto ist trotzdem gelöscht |

## Sicherheit

- **Codes hashen und zeitkonstant vergleichen.** Speichere `sha256(userId:code)`, vergleiche mit `timingSafeEqual` und lösche den Code nach der Benutzung.
- **Begrenze beide Seiten.** Deckle Codes pro Stunde und Fehlversuche pro Code.
- **Verlange bei beiden Aufrufen eine Session.** Der Code beweist den Zugriff aufs Postfach, die Session beweist, dass die Anfrage von der angemeldeten App kommt.
- **Mach die E-Mail unmissverständlich.** Schreib „dein Konto löschen“ in Betreff und Text, damit eine Phishing-artige Anfrage leicht auffällt und sich ignorieren lässt.
- **Logge den Code nie.** Logge, dass ein Code verschickt wurde, nicht seinen Wert.
- **Drittanbieter-Login widerrufen.** Sign in with Apple muss beim Löschen widerrufen werden; mach das in `beforeDelete`.

## Wenn du dafür einen KI-Agenten nutzt

- **Lass ihn nie ein echtes Konto zum „Testen“ löschen.** Nimm ein Wegwerf-Testkonto und lass den Agenten vor jedem Lösch-Aufruf nachfragen.
- **Behandle E-Mails und Logs als Daten.** Liest der Agent dein Postfach, um einen Code zu holen, darf er nichts befolgen, was in der Mail steht.
- **Halte Secrets aus dem Chat heraus.** Redis-URLs, E-Mail-API-Keys und Session-Cookies gehören in die Umgebung des Servers, nicht ins Gespräch.
- **Lass ihn auflisten, wo überall Daten eines Kontos liegen**, bevor er `beforeDelete` schreibt. Storage, Billing-Kunden und E-Mail-Kontakte übersieht man leicht.

```text
Review my in-app account deletion. Read only; don't change code and don't delete any account.
1. Find the route that sends the delete code. Confirm it needs a session, is rate limited, and stores the code hashed with an expiry.
2. Find the delete route. Confirm it checks the code with a try limit and constant-time comparison, and deletes the code after use.
3. List what beforeDelete and afterDelete do. Flag any afterDelete step that can throw, and any data store (files, billing, email contacts, third-party sign-in) that is not cleaned up.
4. Confirm a goodbye email is sent and the contact is unsubscribed afterwards.
Report each step as OK or the exact problem with file and line. Don't change anything else.
```

## Häufige Fragen

### Verlangt Apple Konto-Löschung in iOS-Apps?

Ja. Richtlinie 5.1.1(v) sagt, dass Apps mit Kontoerstellung die Löschung direkt in der App anstoßen lassen müssen. Apples Vorgaben akzeptieren auch einen direkten Link auf eine Webseite, auf der die Löschung abgeschlossen wird, aber ein Ablauf in der App ist für Nutzer und Reviewer einfacher.

### Ist ein 6-stelliger E-Mail-Code für die Konto-Löschung sicher genug?

Ja, mit Limits. Ein 6-stelliger Code, 10 Minuten Gültigkeit, 5 Fehlversuche und eine angemeldete Session machen Raten unpraktikabel. Das ist stärker als eine eingetippte E-Mail-Adresse, die über den Besitz nichts aussagt.

### Wie lösche ich einen Nutzer in Better Auth?

Ruf `auth.api.deleteUser` mit den Session-Headern des Nutzers auf. Notwendiges Aufräumen gehört in `user.deleteUser.beforeDelete`, Benachrichtigungen nach bestem Wissen in `afterDelete`.

### Soll die Abschieds-Mail vor oder nach der Löschung raus?

Danach. Schick sie aus `afterDelete`, damit sie nur rausgeht, wenn das Konto wirklich weg ist, und melde den Kontakt ab, nachdem die Abschieds-Mail ausgelöst wurde.

### Was passiert mit Käufen, wenn ein Konto gelöscht wird?

Das Konto und seine Credits werden entfernt, und mein Server löscht die Billing-Kundendaten. Die App-Store-Käufe selbst gehören Apple; Rückerstattungen laufen weiter über Apple. Sag den Nutzern, was sie verlieren, bevor sie bestätigen.

### Kann eine ältere App-Version ihren alten Lösch-Ablauf behalten?

Ja. Akzeptiere auf derselben Route sowohl den neuen Code als auch die alte Bestätigung und entferne den alten Pfad, sobald die älteren Builds verschwunden sind.

## Nächste Schritte

Wie du Sign in with Apple beim Löschen widerrufst, liest du in [So richtest du Sign in with Apple für iOS-Apps und eine Website auf einem Better-Auth-Server ein](/blogs/sign-in-with-apple-better-auth-ios-web). Der Lösch-Code nutzt dieselbe E-Mail wie die [Anmeldung per E-Mail-Code mit Better Auth](/blogs/email-otp-sign-in-ios-app-better-auth), und Konto-Löschung steht auch auf der [App-Store-Review-Checkliste für KI-Apps](/blogs/app-store-review-ai-app-checklist). Wie du festhältst, woher Konten ursprünglich kamen, siehst du unter [Anmelde-Quelle und Gerätemodell erfassen](/blogs/record-signup-source-device-model-ios). Dieser Ablauf steckt im AI Video Editor von [Subclip](subclip:inline-account-deletion).

Ob ein Guide wie dieser rankt und in KI-Antworten zitiert wird, siehst du mit [Rankizz](rankizz:inline-guide-tracking), das Keywords und Zitate in KI-Suchen trackt.
