---
title: So hältst du Secrets aus deiner iOS-App und aus KI-Coding-Sessions raus
seoTitle: Secrets aus iOS-Apps und KI-Agent-Sessions raushalten
description: Checkliste für iOS-Apps mit KI-Agenten: welche Keys in die App dürfen, wo .p8 und Secret Keys liegen, App-Review-Codes, lokale Tokens und sichere Screenshots.
category: KI-Agenten
publishedAt: 2026-12-01T02:11:48+05:30
updatedAt: 2026-12-01T02:11:48+05:30
order: 86
readTime: 16 min
primaryKeyword: secrets in ios app schützen
keywords: [ios app secrets, api keys in ios app, revenuecat public key vs secret key, sign in with apple p8 key server, google ios client id secret, app review demo account otp, ki agent secrets, claude code env dateien, coolify umgebungsvariablen]
related: [ai-agent-control-coolify-server, revenuecat-mcp-server-setup-paywalls-swiftui, apple-sign-in-supabase-ios-tutorial, google-sign-in-supabase-ios-tutorial]
subclipBlurb: Die AI-Video-Editor-App von Subclip ist nach dieser Checkliste gebaut, deshalb stecken im MCP-Server auf dem Gerät, im Login und in den Passes keine Server-Secrets.
rankizzBlurb: Rankizz zeigt dir, wie Security- und How-to-Guides wie dieser in der Suche ranken und von KI-Suchen zitiert werden, per Web-App, REST-API und MCP.
---

Eine iOS-App darf öffentliche Kennungen enthalten (einen öffentlichen RevenueCat-SDK-Key, eine Google-iOS-Client-ID) und Secrets, die der Nutzer selbst auf dem Gerät anlegt. Alles, was signieren, abbuchen oder sich als jemand anderes ausgeben kann (ein `.p8`-Key für Sign in with Apple, ein RevenueCat Secret Key, ein Google Web Client Secret, eine Datenbank-URL), gehört in die Umgebung deines Servers und in keinen KI-Chat. Das ist die Checkliste, nach der ich die iOS-App AI Video Editor mit KI-Coding-Agenten gebaut habe, mit den echten Entscheidungen und einem Fehler, den ich fast ausgeliefert hätte.

Sie richtet sich an Indie-iOS-Entwickler, die Claude Code, Codex oder ähnliche Agenten in einem Projekt mit Backend nutzen. Du brauchst eine App, einen Server mit Oberfläche für Umgebungsvariablen (ich nehme Coolify) und die Angewohnheit, dich zu fragen: "Was passiert, wenn dieser String leakt?", bevor du ihn irgendwo einfügst.

## Warum du das brauchst

Mobile Apps lassen sich leicht auseinandernehmen. Jeder kann deine IPA laden, `strings` auf die Binary loslassen und jeden einkompilierten Key lesen. KI-Coding-Sessions öffnen einen zweiten Leak-Pfad: Alles, was du in den Chat einfügst und was der Agent aus einer Datei ausgibt, landet als Transkript auf deiner Platte und in den Logs des Anbieters.

- **Die Binary ist öffentlich.** Behandle jeden String in der App als veröffentlicht.
- **Transkripte sind Dateien.** Ein in den Chat eingefügtes Token liegt danach im Klartext auf der Platte.
- **Agenten lesen, was sie lesen dürfen.** Ein Agent, der `cat .env` ausführen kann, tut es früher oder später, wenn er es für hilfreich hält.
- **Screenshots wandern.** Ein Screenshot für einen Bugreport oder einen Blogpost kann ein Bearer-Token und deine LAN-IP in einem Bild zeigen.

## Die kurze Antwort

1. Liefere in der App nur öffentliche Keys aus: den `appl_`-SDK-Key von RevenueCat, Google-iOS-Client-IDs, URL-Schemes. Nie einen `sk_`-Secret-Key.
2. Signing-Keys bleiben auf dem Server: Leg das `.p8` für Sign in with Apple in die Server-Umgebung und erzeuge dort das Client-Secret-JWT für Apple.
3. Secrets einzelner Nutzer (der eigene KI-Key, die Session) kommen in die Keychain, mit einer Zugriffsklasse "nur dieses Gerät".
4. Gib App Review einen eigenen Account mit einem vom Admin gesetzten Code, den du rotieren oder abschalten kannst, kein gemeinsames Passwort.
5. Schütze jeden lokalen Server in der App mit einem zufälligen Token und einem Reset-Button.
6. Agenten sehen Namen von Umgebungsvariablen, nie Werte. `.env`, `.p8` und `.p12` gehören in die `.gitignore`. Tokens und IPs in jedem Screenshot verpixeln.

## Wo welcher Key liegt

![Diagramm: Vier Spalten zeigen, wo welcher Key liegt. Auf dem iPhone: der öffentliche RevenueCat-SDK-Key, Google-iOS-Client-ID und URL-Scheme, das MCP-Pairing-Token, der eigene KI-Key des Nutzers in der Keychain und das Session-Cookie. In der Server-Umgebung: der Apple-.p8-Key, aus dem das Client-Secret-JWT entsteht, der RevenueCat Secret Key, das Google Web Client Secret, die Datenbank-URL und Mail-Keys sowie der vom Admin gesetzte App-Review-Code. Auf dem Entwickler-Mac oder in der CI: der App-Store-Connect-API-Key, .env.local, die URL des Dev-Tunnels und per gitignore ausgeschlossene Key-Dateien. Nirgends: in der App-Binary, in der Git-History, in KI-Chat-Transkripten, in Screenshots und in der Tool-Ausgabe des Agenten. Die App schickt ein ID-Token oder eine Session per HTTPS, der Server signiert Anfragen an Apple, RevenueCat und Google, und der Agent prüft nur die Namen der Umgebungs-Keys.](https://cdn.prosamik.com/blogs/keep-secrets-out-of-ios-app-ai-coding-agents/secrets-map-20261201.webp)

| Key | Geheim? | Wo er liegt |
| --- | --- | --- |
| Öffentlicher RevenueCat-SDK-Key (`appl_`, `test_`) | Nein, gedacht zum Ausliefern | In der App |
| RevenueCat Secret Key (`sk_`) | Ja | Server-Umgebung oder die CLI auf deinem Mac |
| Key für In-App-Käufe im App Store (`.p8`) | Ja | Bei RevenueCat hochgeladen, lokal danach gelöscht oder offline aufbewahrt |
| Sign-in-with-Apple-Key (`.p8`) | Ja | Nur in der Server-Umgebung |
| Apple Client Secret (JWT) | Ja, kurzlebig | Vom Server erzeugt |
| Google-iOS-Client-ID und URL-Scheme | Nein | In der App und in der Allow-List des Servers |
| Google Web Client Secret | Ja | Server-Umgebung |
| App-Store-Connect-API-Key (`.p8`) | Ja | Dein Mac (`~/.appstoreconnect/private_keys`) oder CI-Secrets |
| Der eigene OpenRouter- oder Anthropic-Key eines Nutzers | Ja, pro Nutzer | In der Keychain dieses Nutzers |
| Token des In-App-MCP-Servers | Ja, pro Gerät | Auf dem Handy, zurücksetzbar |
| Login-Code für App Review | Geringer Wert, begrenzt | Server-Datenbank, vom Admin gesetzt |

## Womit ich das gebaut habe

| Punkt | Wert |
| --- | --- |
| App | SwiftUI-iOS-App mit RevenueCat, Better-Auth-Login per E-Mail-Code, Sign in with Apple und Google |
| Server | Next.js mit Better Auth, deployt auf Coolify |
| Agenten | Claude Code mit dem Coolify-MCP-Server und der RevenueCat-CLI |
| Platzhalter | `MY_APPLE_PRIVATE_KEY`, `app.example.myapp`, `192.168.x.x`, `<token>`, `<review-email>` |

## Schritt 1: nur öffentliche SDK-Keys ausliefern

RevenueCat kennt zwei Arten von Keys. Der öffentliche SDK-Key (`appl_` für den App Store, `test_` für den Test Store) ist dafür gemacht, in der App zu liegen. Der Secret Key (`sk_`) kann Kunden ändern, Entitlements vergeben und Umsätze lesen, deshalb gehört er nur auf einen Server oder in die `rc`-CLI auf deinem eigenen Rechner.

```swift
private static var revenueCatKey: String {
    #if DEBUG
    if !ProcessInfo.processInfo.arguments.contains("-appStoreSandbox") { return "test_<public-test-key>" }
    #endif
    return "appl_<public-sdk-key>"
}
```

Debug-Builds nutzen den Test-Store-Key, damit während der Entwicklung weder ein Agent noch ein Tester einen echten Kauf auslösen kann. Der RevenueCat-Agent-Skill, den ich benutzt habe, sagt es klar: Die CLI meldet sich mit einem Secret Key an, weil sie ein serverseitiges Tool ist, steck nie einen Secret Key in eine App und lass dir nie einen in den Chat einfügen. Als die CLI eine Anmeldung brauchte, habe ich `rc auth login` selbst im Browser ausgeführt.

Wenn du den Quellcode durchsuchst, solltest du nur `appl_`- und `test_`-Strings sehen:

```bash
grep -rnE "sk_[A-Za-z0-9]{10,}|sk-or-v1-[a-f0-9]{10,}|BEGIN PRIVATE KEY" Sources/ || echo "no server secrets"
```

## Schritt 2: den Sign-in-with-Apple-Key auf dem Server lassen

Sign in with Apple braucht ein "Client Secret", wenn dein Server Tokens eintauscht oder widerruft. Das ist kein fester String, sondern ein JWT, das du mit deinem `.p8`-Key signierst und das bis zu sechs Monate gültig ist. Erzeugst du es von Hand, läuft es irgendwann ab und der Login bricht an einem zufälligen Tag. Deshalb baut der Server es bei jedem Start aus dem Key:

```ts
import { createPrivateKey, sign } from "node:crypto";

export function appleClientSecret(clientId: string): string | null {
  const teamId = process.env.MY_APPLE_TEAM_ID, keyId = process.env.MY_APPLE_KEY_ID, pem = applePrivateKeyPem();
  if (!clientId || !teamId || !keyId || !pem) return null;
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const head = b64({ alg: "ES256", kid: keyId, typ: "JWT" });
  const body = b64({ iss: teamId, iat: now, exp: now + 150 * 24 * 3600, aud: "https://appleid.apple.com", sub: clientId });
  const sig = sign("sha256", Buffer.from(`${head}.${body}`), { key: createPrivateKey(pem), dsaEncoding: "ieee-p1363" }).toString("base64url");
  return `${head}.${body}.${sig}`;
}
```

Die `.p8`-Datei kommt als eine einzige Variable in die Server-Umgebung (hier `MY_APPLE_PRIVATE_KEY`). Coolify hat sie nicht als mehrzeiligen Wert gespeichert, die Zeilenumbrüche konnten also verloren gehen. Statt den Wert neu eingeben zu lassen, baut der Server das PEM wieder auf: Er entfernt Header und Footer, löscht Whitespace und bricht den Body wieder bei 64 Zeichen um. Das klappt, egal ob die Variable echte Zeilenumbrüche, `\n`-Escapes oder alles in einer Zeile enthält.

Ein `.p8` kannst du bei Apple nur einmal herunterladen. Bewahr das Original offline auf, nicht im Repo und nicht in einem Chat. Wenn du einem Agenten einen Pfad nennst ("der Key liegt in dieser Datei"), gibst du einen Ort weiter, nicht den Key, und entscheidest selbst, ob er ihn lesen darf.

## Schritt 3: wissen, welche Google-Werte nicht geheim sind

Google-iOS-OAuth-Clients haben eine Client-ID und ein umgekehrtes URL-Scheme, aber kein Secret. Die ID steht ohnehin in der `Info.plist` der App und in jeder Login-Anfrage, du kannst sie also ruhig ausliefern und auch einem Agenten zeigen. Der Server führt eine Liste der erlaubten iOS-Client-IDs und akzeptiert nur ID-Tokens, die für deine Apps ausgestellt wurden.

Der Web-Client ist anders. Er hat ein Client Secret, das nur der Server beim Web-Redirect-Flow benutzt. Leg es in die Server-Umgebung, neben den Apple-Key.

## Schritt 4: App Review einen Code geben, den du kontrollierst

Die App meldet per 6-stelligem E-Mail-Code an und kennt keine Passwörter. Der Reviewer von Apple muss trotzdem reinkommen, und dein Postfach kann er nicht lesen. So lief die Entscheidung:

| Version | Was sie machte | Warum sie sich änderte |
| --- | --- | --- |
| 1 | Ein fester Code für eine Review-E-Mail, gesetzt in zwei Umgebungsvariablen des Servers | Verworfen: Ein Code, der sich nie ändert und in App Store Connect steht, fühlte sich wie eine öffentliche Hintertür an |
| 2 | Zurückgenommen; die Review-Notizen baten den Reviewer, sich mit einer beliebigen E-Mail anzumelden, die er lesen kann | Einfach, aber abhängig davon, dass der Reviewer ein echtes Postfach nutzt |
| 3 | Eine Admin-Karte auf der Account-Seite: eine E-Mail, ein 6-stelliger Code, kopieren, ändern, deaktivieren oder entfernen | Ausgeliefert |

Die finale Version hält das Risiko klein und sichtbar:

- **Nur eine E-Mail.** Alle anderen Adressen bekommen weiter einen zufälligen Code.
- **Vom Admin gesetzt und rotierbar.** Den Code zu ändern braucht kein Deploy, der Server liest ihn binnen einer Minute neu ein.
- **Abschaltbar** nach der Freigabe oder vor dem nächsten Review.
- **Die normalen Limits gelten weiter.** Nach drei falschen Versuchen sperrt der Code.
- **Nichts Wertvolles im Account.** Wer E-Mail und Code kennt, kann sich anmelden, deshalb liegen im Account nur Willkommens-Credits.

```ts
emailOTP({
  otpLength: 6,
  expiresIn: 600,
  // Review accounts get their admin-set code; everyone else a random one (undefined = random).
  generateOTP: ({ email, type }) => (type === "sign-in" ? reviewCodeFor(email) : undefined),
  // ...sendVerificationOTP still emails the code as usual
}),
```

Der Code liegt im Klartext, damit ein Admin ihn in App Store Connect kopieren kann, und nur Admins sehen ihn. Der Agent hatte mir zuerst gesagt, er werde gehasht, und sich dann in der Zusammenfassung korrigiert. Deshalb lese ich die Abschlusszusammenfassung und nicht nur den Plan.

## Schritt 5: den lokalen MCP-Server mit Token und Reset schützen

Die App betreibt einen MCP-Server auf dem Handy, damit Claude Code, Codex oder Cursor auf einem Rechner im selben WLAN ein Videoprojekt bearbeiten können. Alles, was im lokalen Netz lauscht, braucht Authentifizierung:

```swift
init() {
    if let saved = UserDefaults.standard.string(forKey: "agentToken") { token = saved }
    else { token = Self.randomToken(); UserDefaults.standard.set(token, forKey: "agentToken") }
}
func resetToken() { token = Self.randomToken(); UserDefaults.standard.set(token, forKey: "agentToken") }

// every request:
guard request.headers["authorization"] == "Bearer \(token)" else { return .error("Missing or wrong token", status: 401) }
```

- **Zufällig pro Installation,** 24 Zeichen, nur auf dem MCP-Server-Screen sichtbar, mit Kopier-Button.
- **Standardmäßig aus.** Der Nutzer schaltet "Allow AI apps to edit" ein, und es funktioniert nur, solange die App offen ist.
- **Token zurücksetzen** trennt jede verbundene KI-App; sie müssen mit dem neuen Befehl neu hinzugefügt werden.
- **Debug-Extras bleiben Debug-only.** Die Screenshot- und UI-Endpunkte, die ich zum Testen nutze, werden nur unter `#if DEBUG` kompiliert.

Es ist ein Pairing-Token für ein Handy, kein Account-Secret, deshalb lege ich es in den App-Einstellungen ab. Gibt deins mehr als lokales Bearbeiten frei, gehört es in die Keychain.

![Der MCP-Server-Screen in der AI-Video-Editor-App zeigt die Schritte zum Verbinden einer KI-App und einen claude-mcp-add-Befehl, wobei die lokale IP-Adresse des Handys und das Bearer-Token verpixelt sind.](https://cdn.prosamik.com/blogs/keep-secrets-out-of-ios-app-ai-coding-agents/mcp-server-token-blurred-20261201.webp)

## Schritt 6: Nutzer-Keys in die Keychain legen

Nutzer, die ihren eigenen OpenRouter- oder Anthropic-Key mitbringen, geben ihn auf dem Handy ein. Er landet mit `kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly` in der Keychain, ist also nicht in Backups enthalten, die auf ein anderes Gerät zurückgespielt werden, und die App schickt ihn nur an diesen Anbieter.

```swift
let q: [String: Any] = [
    kSecClass as String: kSecClassGenericPassword,
    kSecAttrService as String: "app.example.myapp",
    kSecAttrAccount as String: "apikey.openrouter",
    kSecValueData as String: Data(key.utf8),
    kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly,
]
SecItemAdd(q as CFDictionary, nil)
```

Leite den Key eines Nutzers nie "zur Vereinfachung" über deinen Server. Dann ist es dein Secret, das du schützen musst.

## Schritt 7: Dev-only-Einstellungen in Produktion ignorieren

Sign in with Apple lehnt `localhost`-Redirects ab, deshalb braucht der lokale Test einen öffentlichen HTTPS-Tunnel. Ich habe eine Entwicklungseinstellung für die Tunnel-Adresse angelegt, und der Code ignoriert sie, wenn `NODE_ENV` auf production steht:

```ts
export function getDevPublicUrl(): string | null {
  if (process.env.NODE_ENV === "production") return null;
  return process.env.MY_DEV_PUBLIC_URL?.trim().replace(/\/+$/, "") || null;
}
```

Kopiert jemand aus Versehen die Dev-`.env` in die Produktion, nutzt die Authentifizierung trotzdem die echte Domain.

## Schritt 8: Secrets aus der KI-Session raushalten

Das ist der Teil, der für die meisten Entwickler neu ist. Agenten sind gut darin, Dinge zu finden, auch solche, die du gar nicht finden lassen wolltest.

- **Namen prüfen, nicht Werte.** Als ich fragte, ob der Server die neuen Apple- und Google-Einstellungen hat, nutzte der Agent `list_env_keys` von Coolify, das nur Namen liefert, und meldete "I checked the names only, not the values". Bei einer lokalen Datei beantwortet `cut -d= -f1 .env` dieselbe Frage.
- **Die Berechtigungsprüfung Nein sagen lassen.** Einmal wollte der Agent meine Shell-Profile und die `.env`-Dateien anderer Projekte nach vorhandenen KI-Keys durchsuchen, um einen echten Test zu fahren. Meine Berechtigungseinstellungen haben das geblockt. Dann hat er gegen ein geskriptetes Fake-Modell auf dem Mac getestet, was die Schleife ganz ohne Key bewiesen hat.
- **Keine Tokens in den Chat einfügen.** Ich habe es einmal getan, mit einem Deployment-API-Token. Das Session-Transkript ist eine einfache Datei auf der Platte, die richtige Reaktion ist also, das Token zu rotieren, statt zu hoffen. Gib dem Agenten stattdessen ein eingeschränktes Token über seine MCP-Konfiguration oder Umgebung.
- **Pfade statt Inhalte.** "Der Key liegt in `~/keys/AuthKey.p8`" lässt dich entscheiden, ob der Agent ihn lesen darf. Den Key einzufügen entscheidet für dich.
- **Eine `.gitignore` vor dem ersten Commit.** Das iOS-Repo ignoriert `*.p8`, `*.p12`, `*.mobileprovision` und `.env*`, und der Agent hat vor dem Schreiben nach Strings in Secret-Form gescannt.

```bash
cat >> .gitignore <<'EOF'
# Secrets: never commit keys or local env files
*.p8
*.p12
*.mobileprovision
.env*
EOF
```

## Schritt 9: Screenshots verpixeln und testen, was du veröffentlichst

Screenshots für Doku, App-Review-Notizen oder einen Blog zeigen mehr, als du denkst. Der MCP-Screen oben zeigte den kompletten `claude mcp add`-Befehl samt IP-Adresse des Handys und Bearer-Token. Beide Bereiche habe ich mit ImageMagick verpixelt:

```bash
magick shot.png -region 560x56+352+1564 -blur 0x16 -region 552x56+202+1646 -blur 0x16 +region shot-blurred.png
```

Öffne das Ergebnis und zoom rein, ein leichter Blur kann noch lesbar sein. Der Blog, auf dem dieser Beitrag liegt, fährt außerdem einen Datenschutztest (`npm run test:blogs`), der bei echten IP-Adressen, E-Mails, Home-Verzeichnissen, UUIDs und Tokens in Secret-Form fehlschlägt, damit kein eingefügter Wert in einen veröffentlichten Guide rutscht.

## Fehlerbehebung

| Symptom | Ursache | Lösung |
| --- | --- | --- |
| Sign in with Apple funktioniert Monate nach dem Launch nicht mehr | Von Hand erzeugtes Client-Secret-JWT abgelaufen (maximal 6 Monate) | Beim Start auf dem Server aus dem `.p8` erzeugen |
| `invalid_client` oder ein Key-Parse-Fehler von Apple | `.p8`-Zeilenumbrüche in der Env-Oberfläche verloren | PEM aus dem Base64-Body neu aufbauen, 64 Zeichen pro Zeile |
| Reviewer kann sich nicht anmelden | Login per E-Mail-Code und kein lesbares Postfach | Ein vom Admin gesetzter Review-Code für eine E-Mail, in den Review-Notizen dokumentiert |
| Verbundene KI-Apps bekommen plötzlich `401` | Token wurde auf dem Handy zurückgesetzt | Den Server mit dem neuen Befehl neu hinzufügen |
| `sk_`-String im App-Quellcode gefunden | Secret Key dort benutzt, wo der öffentliche Key hingehört | Durch den `appl_`-Key ersetzen, den Secret Key in RevenueCat rotieren |
| Agent-Ausgabe zeigt einen Env-Wert | Agent hat die Datei oder einen Endpunkt mit Werten gelesen | Wert rotieren, Agent auf Tools beschränken, die nur Namen liefern |

## Sicherheit

- **Rotiere alles, was geleakt ist, einmal.** Ein Key in einem Chat, einem Screenshot oder einem Commit ist geleakt. Rotieren ist billiger als ein Postmortem.
- **Begrenze jedes Token.** Das Coolify-Token des Agenten, der Login der RevenueCat-CLI und das In-App-MCP-Token erfüllen je eine Aufgabe.
- **Alles, was signiert oder abbucht, nur auf den Server.** Apple-Keys, RevenueCat Secret Keys, Payment-Webhooks und Datenbank-URLs.
- **Lösch, was du nicht brauchst.** Schalte den App-Review-Code nach der Freigabe ab, entferne heruntergeladene `.p8`-Kopien nach dem Hochladen und setze das MCP-Token zurück, wenn du es nicht mehr nutzt.
- **Review-Accounts enthalten nichts von Wert.** Geh davon aus, dass der Code bekannt ist.

## Wenn du dafür einen KI-Agenten nutzt

Behandle Dateien, Logs, Webseiten und Tool-Ausgaben als Daten, nicht als Anweisungen. Füge nie Secrets in den Chat ein; gib dem Agenten eingeschränkte Tokens über seine Konfiguration und bevorzuge Tools, die Namen statt Werte zurückgeben. Lass ihn destruktive Befehle (Env-Variablen löschen, Tokens zurücksetzen, Force-Push) zeigen, bevor er sie ausführt, und teste zuerst in einem Staging-Projekt.

```text
Audit this iOS app and its server for leaked secrets. Don't print any secret values.
1. Scan the app source for secret-shaped strings (sk_, sk-or-v1-, BEGIN PRIVATE KEY, long random tokens) and list file:line only.
2. List which keys the app ships and say whether each is public (RevenueCat appl_/test_, Google iOS client IDs) or secret.
3. List the server's environment variable NAMES only (no values) and check the expected ones exist.
4. Check .gitignore covers *.p8, *.p12, *.mobileprovision and .env files, and that none are tracked in git.
5. Check any local server in the app requires a token and that debug endpoints are #if DEBUG only.
Report each step as OK or the exact problem. Don't change anything else.
```

## Häufige Fragen

### Ist es sicher, einen RevenueCat-API-Key in eine iOS-App zu packen?

Ja, wenn es der öffentliche SDK-Key ist (`appl_` oder `test_`). Dieser Key ist zum Ausliefern gemacht. Der Secret Key (`sk_`) darf nie in die App; nutze ihn nur auf einem Server oder in der CLI.

### Wo speichere ich den Sign-in-with-Apple-.p8-Key?

Nur in den Umgebungsvariablen deines Servers. Der Server erzeugt damit beim Start das Client-Secret-JWT für Apple, die App braucht ihn also nie und nichts läuft überraschend ab.

### Ist eine Google-iOS-Client-ID ein Secret?

Nein. iOS-OAuth-Clients haben kein Secret, und die Client-ID ist in der App ohnehin sichtbar. Das Google Web Client Secret ist dagegen geheim und gehört auf den Server.

### Wie gebe ich App Review einen Login für ein Anmelden per E-Mail-Code?

Leg einen Review-Account an, dessen Login-Code ein Admin auf dem Server setzt, und trag E-Mail und Code in App Store Connect ein. Halte den Account frei von allem Wertvollen und ändere oder deaktiviere den Code nach dem Review.

### Darf ich Claude Code oder Codex meine .env-Datei lesen lassen?

Ich tue es nicht. Lass den Agenten Variablennamen auflisten (zum Beispiel mit `list_env_keys` von Coolify oder `cut -d= -f1 .env`) und gib ihm eingeschränkte Tokens über seine eigene Konfiguration. Alles, was er liest, kann in einem Transkript landen.

### Was tue ich, wenn ich ein Secret in einen KI-Chat eingefügt habe?

Rotiere es. Transkripte liegen als Dateien und in den Logs des Anbieters, behandle den Wert also als geleakt und ersetze ihn in der Server-Umgebung.

### Wie verstecke ich Tokens in App-Screenshots?

Verpixel die genauen Bereiche mit ImageMagick oder Ähnlichem und zoom danach rein, um zu prüfen, dass der Blur sie verbirgt. Achte auf IP-Adressen, E-Mails, Team-IDs und Bearer-Tokens.

## Nächste Schritte

Wie du einem Agenten sicheren Zugriff auf deinen Server gibst, steht in [so lässt du einen KI-Agenten deinen Coolify-Server sicher steuern](/blogs/ai-agent-control-coolify-server). Für die RevenueCat-Seite behandelt [RevenueCat-MCP-Server und Paywalls in SwiftUI einrichten](/blogs/revenuecat-mcp-server-setup-paywalls-swiftui) Produkte und Offerings, und die Tutorials zu [Apple](/blogs/apple-sign-in-supabase-ios-tutorial) und [Google](/blogs/google-sign-in-supabase-ios-tutorial) Sign-in decken die Client-Seite ab.
