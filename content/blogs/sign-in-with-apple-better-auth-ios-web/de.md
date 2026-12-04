---
title: So richtest du Sign in with Apple für iOS-Apps und eine Website auf einem Better-Auth-Server ein
seoTitle: Sign in with Apple in Better Auth für iOS und Web
description: Sign in with Apple für zwei iOS-Apps und eine Website auf einem Better-Auth-Server: gruppierte App-IDs, Services ID, Client Secret, E-Mail-Relay, ngrok-Tests.
category: Apple App Store
publishedAt: 2026-12-01T02:12:52+05:30
updatedAt: 2026-12-01T02:12:52+05:30
order: 88
readTime: 24 min
primaryKeyword: sign in with apple better auth
keywords: [better auth apple login, sign in with apple ios und web, app ids gruppieren sign in with apple, apple services id return url, apple client secret jwt, sign in with apple localhost ngrok, apple private email relay spf, sign in with apple widerrufen account löschen]
related: [google-sign-in-ios-better-auth, apple-sign-in-supabase-ios-tutorial, launch-ios-app-app-store-connect-api-agent, cloudflare-tunnel-guide]
subclipBlurb: Die zwei iPhone-Apps und die Website von Subclip teilen sich ein Sign-in-with-Apple-Setup auf einem Better-Auth-Server. Eine Apple ID ergibt also überall denselben Subclip-Account.
rankizzBlurb: Rankizz zeigt dir, ob deine Apple- und Auth-Anleitungen bei Google ranken und von KI-Suchen zitiert werden, mit Web-App, REST-API und MCP.
---

Nach diesem Guide bieten zwei iPhone-Apps und eine Website "Mit Apple fortfahren" an, und dieselbe Apple ID landet auf allen dreien im selben Account. Die Apps nutzen Apples native Sheet und schicken ein ID-Token an deinen Server. Die Website nimmt den normalen Redirect. Ein Better-Auth-Server prüft beides, erzeugt Apples Client Secret selbst und widerruft den Apple-Login, wenn jemand seinen Account löscht. Das verlangt App Review.

## Kurzantwort

1. **App-IDs:** Aktiviere Sign In with Apple für beide Apps. Mach eine zur **Primary App ID** und **gruppiere** die andere damit. Gruppierte Apps und die Website bekommen dieselbe Apple-User-ID.
2. **Services ID** für die Website, konfiguriert mit der Primary App ID, deinen Domains und der Return URL `https://app.example.com/api/auth/callback/apple`.
3. **Key** mit aktiviertem Sign in with Apple. Lade die `.p8` nur einmal herunter und notier dir die Key ID.
4. **E-Mail-Relay:** Registriere deine Sende-Domain und jede Absenderadresse unter Sign in with Apple for Email Communication, sonst kommen deine Mails bei "Hide My Email"-Nutzern nie an.
5. **Server:** Erzeuge beim Start das Client-Secret-JWT (ES256, `sub` = Client ID) aus dem Key und konfiguriere Better Auths `apple`-Provider mit `clientId: servicesId` und `audience: [servicesId, ...bundleIds]`.
6. **App:** `ASAuthorizationAppleIDProvider` mit einem SHA-256-gehashten Nonce, dann schickst du das ID-Token und den rohen Nonce an `POST /api/auth/sign-in/social`. Schick den Authorization Code ebenfalls an deinen Server, damit er beim Löschen des Accounts widerrufen kann.
7. **Lokal testen:** Apple lehnt `localhost` ab. Nimm einen https-Tunnel, trag ihn in die Services ID ein und richte Better Auths Base-URL in der Entwicklung darauf.

## Warum ein Server für alles

Ich hatte auf der Website schon E-Mail-Code-Login und Google. Als ich Google in die iPhone-Apps eingebaut habe, musste Apple dazu (App-Store-Richtlinie 4.8 verlangt neben Drittanbieter-Logins eine gleichwertige, datenschutzfreundliche Option). Ein eigenes Auth-Setup pro App wollte ich nicht:

- **Ein Account pro Person.** Pässe, Credits und synchronisierte Projekte liegen auf dem Server. Wenn der Apple-Login in der zweiten App einen neuen Account anlegen würde, wäre das in der ersten Gekaufte weg.
- **Ein Endpoint.** Beide Apps und die Website sprechen dieselbe Better-Auth-Instanz an. Eine dritte App ist nur eine weitere Bundle ID in einer Umgebungsvariable.
- **Ein Ort zum Widerrufen.** Das Löschen des Accounts läuft auf dem Server, also sollte auch der Server Apples Refresh Token halten.

![Diagramm: iPhone-App A und iPhone-App B senden native ID-Tokens, die Website nutzt einen OAuth-Redirect zu /callback/provider, alles geht in einen Better-Auth-Server. Dessen apple-Audience ist die Services ID plus beide Bundle IDs, und die google-clientId listet den Web-Client und beide iOS-Clients. Account Linking mit vertrauenswürdigen Providern ordnet dieselbe E-Mail demselben Account zu. Der Server prüft Tokens bei Apple und Google und widerruft Apple-Tokens beim Löschen des Accounts.](https://cdn.prosamik.com/blogs/sign-in-with-apple-better-auth-ios-web/identity-architecture-diagram-20261201.webp)

Die Google-Hälfte des Diagramms steht in [Google-Login in eine iOS-App mit Better Auth einbauen](/blogs/google-sign-in-ios-better-auth).

## Womit ich das gebaut habe

| Punkt | Wert |
|---|---|
| Server | Next.js mit Better Auth 1.6.23, Postgres über Drizzle, auf Coolify |
| Apps | Zwei SwiftUI-Apps, `app.example.editor` (primary) und `app.example.captions` (gruppiert) |
| Website | `app.example.com` und `www.app.example.com` |
| Lokaler Tunnel | ngrok mit einer reservierten kostenlosen Domain, `<your-subdomain>.ngrok-free.app` |
| E-Mail-Versand | Ein Transaktions-Maildienst auf der Root-Domain, SPF ist schon gesetzt |
| Platzhalter | `<team-id>`, `<key-id>`, Variablennamen `MY_APPLE_*` |

## Bevor du anfängst: die Werte in diesem Guide

Sammle sie zuerst. Jeder Schritt unten nutzt sie, und der Server braucht sie am Ende. Ersetze die Beispielwerte durch deine.

| Was | Beispielwert hier | Woher du den echten bekommst |
|---|---|---|
| Team ID | `<team-id>` (10 Zeichen) | developer.apple.com, Membership details |
| Bundle ID der ersten App (wird die primary) | `app.example.editor` | Xcode, Target, General, Bundle Identifier |
| Bundle ID der zweiten App (wird gruppiert) | `app.example.captions` | Gleiche Stelle, zweite App |
| Website-Domain | `app.example.com` (und `www.app.example.com`) | Dein DNS |
| Services ID (die Client ID der Website) | `app.example.web` | Suchst du dir in Schritt 3 aus |
| Return URL | `https://www.app.example.com/api/auth/callback/apple` | Better Auths Callback-Pfad auf deiner Seite |
| Key ID | `<key-id>` (10 Zeichen) | Wird angezeigt, wenn du den Key in Schritt 4 erstellst |
| Absenderadressen | `noreply`, `hello`, `support` bei `app.example.com` | Dein Code und deine E-Mail-Templates |

Du brauchst im Apple-Developer-Account die Rolle **Account Holder** oder **Admin**. Als App Manager kannst du keine Identifier oder Keys bearbeiten.

## Schritt 1: Sign in with Apple für die erste App aktivieren (die Primary App ID)

Apple gibt einer Person pro Team eine User ID, aber nur Apps in derselben Gruppe sehen dieselbe ID. Die erste App wird die "Primary" der Gruppe.

1. Öffne **developer.apple.com**, melde dich an, klick auf **Account** und dann auf **Certificates, IDs & Profiles**. (Direktlink: developer.apple.com/account/resources/identifiers.)
2. Klick im linken Menü auf **Identifiers**. Die Liste zeigt **App IDs**.
3. Klick auf **app.example.editor**.
4. Scroll in der **Capabilities**-Liste zu **Sign In with Apple** und setz den Haken.
5. Klick daneben auf **Edit**. Ein Dialog mit zwei Optionen öffnet sich.
6. Wähl **Enable as a primary App ID** und klick im Dialog auf **Save**.
7. Klick oben rechts auf der Seite auf **Save** und bestätige dann die Warnung zu den Provisioning Profiles mit **Confirm**.

Jetzt solltest du **Sign In with Apple** mit dem Haken und darunter "Primary App ID" sehen. Ist **Edit** ausgegraut, ist der Haken noch nicht gesetzt.

## Schritt 2: Die zweite App mit der ersten gruppieren

1. Klick zurück in **Identifiers** auf **app.example.captions**.
2. Setz den Haken bei **Sign In with Apple** und klick auf **Edit**.
3. Wähl **Group with an existing primary App ID** und such im Menü **app.example.editor** aus. Klick auf **Save**.
4. Klick oben rechts auf **Save**, dann auf **Confirm**.

Unter der Capability solltest du "Grouped with app.example.editor" sehen.

Beim Speichern einer Capability können Provisioning Profiles ungültig werden. Xcodes automatisches Signing erstellt beim nächsten Build neue, wenn es sich anmelden kann (was passiert ist, als das nicht ging, steht in Schritt 9).

![Diagramm: Die Primary App ID app.example.editor hat Sign in with Apple als primary aktiviert. Die gruppierte App ID app.example.captions hängt darunter, die Web Services ID app.example.web nutzt sie als Primary App ID mit Domains und Return URLs, und der .p8-Key ist dafür konfiguriert und signiert das Client-Secret-JWT. Das Ergebnis ist eine teamweite Apple-User-ID in beiden Apps und im Web. Die Primary App ID darf nie gelöscht werden.](https://cdn.prosamik.com/blogs/sign-in-with-apple-better-auth-ios-web/apple-id-grouping-diagram-20261201.webp)

Zwei Fragen hatte ich an dieser Stelle:

- **Kann die gruppierte App vor der primären erscheinen?** Ja. Gruppieren ist nur geteilte Konfiguration. Die primäre App muss nicht veröffentlicht oder auch nur eingereicht sein, und jede App wird einzeln geprüft. Ich wollte die gruppierte App zuerst veröffentlichen.
- **Kann ich die primäre später löschen?** Lass es. Die gruppierte App und die Services ID hängen davon ab. Behalt sie, auch wenn du die App nie veröffentlichst. Auch eine der Apps in einen anderen Developer-Account zu übertragen wird mit gruppierten Apps schwieriger, weil Apple-Logins migriert werden müssen.

## Schritt 3: Services ID für die Website anlegen und konfigurieren

Eine Website hat keine Bundle ID, deshalb gibt Apple ihr eine Services ID. Sie wird die `client_id` im Web.

**Anlegen:**

1. Klick in **Identifiers** auf das blaue **+** neben dem Titel.
2. Wähl **Services IDs** und dann **Continue**.
3. Fülle aus:
   - **Description:** `Example web sign-in`. Apple zeigt das auf der Login-Seite ("Use your Apple Account to sign in to Example web sign-in"), also schreib etwas Lesbares.
   - **Identifier:** `app.example.web`.
4. Klick auf **Continue**, dann auf **Register**.

**Wiederfinden.** Die Identifiers-Liste zeigt standardmäßig nur App IDs. Öffne das Dropdown **oben rechts über der Liste** (da steht **App IDs**) und stell es auf **Services IDs**. Ich habe eine Weile gedacht, meine sei gar nicht angelegt worden. Sie war nur weggefiltert.

**Konfigurieren:**

1. Klick mit dem Dropdown auf **Services IDs** auf **app.example.web**.
2. Setz den Haken bei **Sign In with Apple** und klick auf **Configure**. Der Dialog "Web Authentication Configuration" öffnet sich.
3. **Primary App ID:** wähl **app.example.editor**.
4. **Hol dir zuerst deine Adresse für lokale Tests** (am besten jetzt, dann musst du nicht zurückkommen). Apple akzeptiert nur öffentliche `https`-Adressen, also brauchst du für lokale Tests einen Tunnel mit stabiler Domain:
   - **ngrok:** Öffne im ngrok-Dashboard **Domains** und hol dir deine kostenlose statische Domain, zum Beispiel `<your-subdomain>.ngrok-free.app`. Später startest du `ngrok http --url=<your-subdomain>.ngrok-free.app 3000`.
   - **Cloudflare Tunnel:** Leg einen benannten Tunnel an und route einen Hostnamen auf deiner eigenen Domain auf `http://localhost:3000`, zum Beispiel `dev.app.example.com`. Ein schneller `trycloudflare.com`-Tunnel bekommt bei jedem Start einen neuen Zufallsnamen und passt deshalb hier nicht. Siehe den [Cloudflare-Tunnel-Guide](/blogs/cloudflare-tunnel-guide).
5. Klick auf das **+** neben **Website URLs** und trag Produktion und Tunnel zusammen ein:
   - **Domains and Subdomains:** `app.example.com,www.app.example.com,<your-subdomain>.ngrok-free.app` (kommagetrennt, ohne `https://`; nimm statt ngrok deinen Cloudflare-Hostnamen, falls du den gewählt hast).
   - **Return URLs**, eine pro Zeile:
     - `https://www.app.example.com/api/auth/callback/apple`
     - `https://<your-subdomain>.ngrok-free.app/api/auth/callback/apple`
6. Klick auf **Next**, dann **Done**, dann **Continue**, dann **Save**.

Wenn du erneut auf **Configure** klickst, solltest du alle Domains und beide Return URLs sehen. Die Tunnel-Einträge schaden in Produktion nicht: Apple leitet nur auf die Return URL weiter, die dein Server angibt, und der Produktionsserver gibt immer die Produktions-URL an.

![Apples Dialog Web Authentication Configuration für eine Services ID: ausgewählte Primary App ID (unkenntlich gemacht), zwei Domains und eine ngrok-Domain (unkenntlich gemacht) unter Domains and Subdomains, dazu die Produktions-Return-URL mit der Endung /api/auth/callback/apple und zwei ngrok-Return-URLs (unkenntlich gemacht) unter Return URLs.](https://cdn.prosamik.com/blogs/sign-in-with-apple-better-auth-ios-web/services-id-web-config-20261201.webp)

Return URLs müssen `https` sein. Apple lehnt `localhost` und IP-Adressen ab, deshalb kommt der Tunnel jetzt schon rein (Schritt 11 nutzt ihn). Der Identifier muss exakt zur Server-Variable passen: Ein Zeichen daneben, und die Website meldet `invalid_client`. Die iPhone-Apps nutzen die Services ID gar nicht.

## Schritt 4: Den Key erstellen

1. Klick im linken Menü auf **Keys** und dann auf das blaue **+**.
2. **Key Name:** `Example Sign in with Apple`.
3. Setz den Haken bei **Sign in with Apple** und klick daneben auf **Configure**.
4. **Primary App ID:** wähl **app.example.editor** und klick auf **Save**.
5. Klick auf **Continue**, dann auf **Register**.
6. Klick auf **Download**. Du bekommst eine Datei wie `AuthKey_<key-id>.p8`. Apple lässt dich sie nur einmal herunterladen.
7. Kopier die **Key ID**, die auf der Seite steht.

Halte die `.p8` aus Git, aus der App und aus Chats raus. Sie gehört nur in die geheimen Einstellungen deines Servers. Wenn du sie verlierst, widerruf den Key und erstell einen neuen.

## Schritt 5: E-Mail-Quellen für Hide My Email registrieren

Wer "Hide My Email" wählt, gibt dir eine `@privaterelay.appleid.com`-Adresse. Apple leitet Mails nur dann an das echte Postfach weiter, wenn sie von Quellen kommen, die du registriert hast.

1. Klick im linken Menü auf **Services**.
2. Klick unter **Sign in with Apple for Email Communication** auf **Configure**.
3. Klick auf das **+** neben **Email Sources**.
4. Trag unter **Domains and Subdomains** deine Sende-Domain ein: `app.example.com`.
5. Trag unter **Email Addresses** jede Adresse ein, von der du sendest, eine pro Zeile. Beispielliste: die Adressen `noreply`, `hello` und `support` bei `app.example.com`. Um deine zu finden, such in deinem Code nach `from:` und prüf den Absender jedes Templates in deinem E-Mail-Tool. Ich habe fünf in Code und Templates gefunden und eine sechste für den Support ergänzt.
6. Klick auf **Next**, dann auf **Register**.

Neben jeder Zeile solltest du einen grünen **SPF**-Haken sehen. Ein rotes Zeichen heißt, dass Apple für diese Domain keinen SPF-Eintrag findet.

![Apples Seite Configure Sign in with Apple for Email Communication mit der Liste der E-Mail-Quellen: die Root-Domain mit grünem SPF-Haken, eine www-Subdomain mit rotem SPF-Zeichen und sechs E-Mail-Adressen (unkenntlich gemacht), jeweils mit grünem SPF-Haken.](https://cdn.prosamik.com/blogs/sign-in-with-apple-better-auth-ios-web/apple-email-sources-spf-20261201.webp)

**Warum `www` ein rotes SPF zeigte.** Ich hatte `www.app.example.com` hier auch eingetragen. `www` ist ein CNAME auf die Root-Domain, und Apples Check folgt dem nicht, also fand er auf `www` selbst keinen SPF-Eintrag. Von einer `@www.`-Adresse wird nie etwas gesendet, die Zeile ist also nutzlos. Klick darauf und dann auf **Remove**. Leg keinen SPF-Eintrag auf `www` an, nur damit es grün wird: `www` gehört in die Services ID (Schritt 3), nicht hierher.

Noch etwas zum Einplanen: Eine Hide-My-Email-Adresse unterscheidet sich von der E-Mail, die jemand vielleicht für einen E-Mail-Code-Account genutzt hat. Account Linking kann beide nicht zuordnen, also bekommt die Person einen zweiten Account. Meine Apps zeigen deshalb unter den Buttons "Du hast schon einen Account? Melde dich mit deinem E-Mail-Code an".

## Schritt 6: Die Werte in die Umgebung deines Servers eintragen

Öffne die geheimen Einstellungen deines Hosts (Coolify: die Application, **Environment Variables**; Vercel: **Settings, Environment Variables**; oder eine nur serverseitige `.env`) und trag ein:

```bash
MY_APPLE_SERVICES_ID=app.example.web
MY_APPLE_TEAM_ID=<team-id>
MY_APPLE_KEY_ID=<key-id>
MY_APPLE_PRIVATE_KEY=<paste the whole .p8: open it in a text editor and copy everything, BEGIN and END lines included>
MY_APPLE_BUNDLE_IDS=app.example.editor,app.example.captions
```

Keine davon darf mit `NEXT_PUBLIC_` anfangen, sie sind nur für den Server. Deploy nach dem Speichern neu, damit der Server sie liest.

**Prüf das, bevor du weitermachst:**

| Check | Sollte sein |
|---|---|
| `MY_APPLE_SERVICES_ID` | Exakt die Services ID aus Schritt 3 |
| `MY_APPLE_KEY_ID` | Die Key ID aus Schritt 4, passend zum Namen der `.p8`-Datei |
| `MY_APPLE_BUNDLE_IDS` | Beide Bundle IDs, kommagetrennt, ohne Leerzeichen |
| `MY_APPLE_PRIVATE_KEY` | Beginnt mit `-----BEGIN` und endet mit `-----END`-Zeilen |

Mein Host hat die `.p8` als einzeiligen Wert gespeichert, die Zeilenumbrüche konnten also verloren gehen. Statt mit der Oberfläche zu kämpfen, baut der Server das PEM aus dem zusammen, was er bekommt:

```ts
export function applePrivateKeyPem(raw = process.env.MY_APPLE_PRIVATE_KEY ?? ""): string | null {
  const label = "PRIVATE KEY";
  const text = raw.replace(/\\n/g, "\n").trim();
  const body = text.replace(/-----(BEGIN|END) [A-Z ]+-----/g, "").replace(/\s+/g, "");
  if (!body) return null;
  return `-----BEGIN ${label}-----\n${body.match(/.{1,64}/g)!.join("\n")}\n-----END ${label}-----\n`;
}
```

## Schritt 7: Das Client Secret auf dem Server erzeugen

Apples "Client Secret" ist kein statischer String. Es ist ein JWT, das du mit dem Key signierst und das höchstens sechs Monate gültig ist. Wenn du eins in die Umgebung klebst, geht der Login kaputt, sobald es abläuft. Mein Server erzeugt es stattdessen beim Start, mit Nodes eingebautem Crypto:

```ts
import { createPrivateKey, sign } from "node:crypto";

export function appleClientSecret(sub: string): string | null {
  const teamId = process.env.MY_APPLE_TEAM_ID, keyId = process.env.MY_APPLE_KEY_ID, pem = applePrivateKeyPem();
  if (!sub || !teamId || !keyId || !pem) return null;
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const head = b64({ alg: "ES256", kid: keyId, typ: "JWT" });
  const body = b64({ iss: teamId, iat: now, exp: now + 150 * 24 * 3600, aud: "https://appleid.apple.com", sub });
  const sig = sign("sha256", Buffer.from(`${head}.${body}`), { key: createPrivateKey(pem), dsaEncoding: "ieee-p1363" });
  return `${head}.${body}.${sig.toString("base64url")}`;
}
```

Zwei Details, auf die es ankommt:

- **`dsaEncoding: "ieee-p1363"`.** ES256-JWTs brauchen die rohe 64-Byte-Signatur. Nodes Standard-DER-Kodierung erzeugt eine Signatur, die Apple ablehnt.
- **`sub` ist die Client ID, als die du Apple ansprichst.** Für die Website ist das die Services ID. Wenn der Server den Authorization Code einer iPhone-App einlöst (Schritt 10), muss `sub` die Bundle ID dieser App sein, deshalb nimmt die Funktion sie als Parameter.

Das Secret ist 150 Tage gültig, und jedes Deploy erzeugt ein neues. Wenn dein Server länger ohne Neustart laufen könnte, erzeuge es per Timer neu.

## Schritt 8: Better Auths apple-Provider konfigurieren

```ts
const bundleIds = (process.env.MY_APPLE_BUNDLE_IDS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
const servicesId = process.env.MY_APPLE_SERVICES_ID ?? "";
const appleSecret = appleClientSecret(servicesId);

export const auth = betterAuth({
  trustedOrigins: [
    "https://appleid.apple.com",   // Apple posts the web callback from this origin
  ],
  socialProviders: {
    ...(appleSecret ? {
      apple: {
        clientId: servicesId,
        clientSecret: appleSecret,
        // Web tokens carry the Services ID; app tokens carry the app's bundle ID.
        audience: [servicesId, ...bundleIds],
      },
    } : {}),
  },
  account: { accountLinking: { enabled: true, trustedProviders: ["google", "apple"] } },
});
```

Warum jedes Stück:

- **`audience`.** Better Auth prüft das `aud` eines Apple-ID-Tokens gegen `audience`, falls gesetzt, sonst gegen `appBundleIdentifier`, sonst gegen `clientId`. Mit zwei Apps und einer Website ist das Array die einzige Option, die alle drei akzeptiert.
- **`https://appleid.apple.com` in `trustedOrigins`.** Apples Web-Flow kommt per Form-POST vom eigenen Origin von Apple zurück. Ohne den Eintrag lehnt Better Auths Origin-Check den Callback ab.
- **Die Bedingung.** Ist der Key nicht konfiguriert (zum Beispiel auf einem frischen Dev-Rechner), fehlt der Provider einfach, statt den ganzen Auth-Server abstürzen zu lassen.

Better Auth prüft außerdem den Issuer, Apples Signatur mit dessen öffentlichen Keys, ein maximales Token-Alter von einer Stunde und den Nonce.

## Schritt 9: Natives Sign-in in der iPhone-App

Füg die Entitlement hinzu. Mit xcodegen sind das drei Zeilen in `project.yml`:

```yaml
targets:
  MyEditor:
    entitlements:
      path: MyEditor.entitlements
      properties:
        com.apple.developer.applesignin: [Default]
```

Dann fragst du die Credential mit einem gehashten Nonce an. Apple legt den Hash ins ID-Token, dein Server bekommt den Rohwert und hasht ihn zum Vergleichen:

```swift
let nonce = randomString()
let request = ASAuthorizationAppleIDProvider().createRequest()
request.requestedScopes = [.fullName, .email]
request.nonce = sha256Hex(nonce)   // Apple embeds this hash in the token
// ... ASAuthorizationController with a delegate, bridged to async/await ...
let token = String(data: credential.identityToken!, encoding: .utf8)!
let code = credential.authorizationCode.flatMap { String(data: $0, encoding: .utf8) }
// Apple sends the name only the first time someone signs in to this app.
let name = [credential.fullName?.givenName, credential.fullName?.familyName].compactMap { $0 }.joined(separator: " ")

_ = try await client.signIn.social(with: .init(provider: "apple", idToken: .init(token: token, nonce: nonce)))
```

Du solltest Apples Sheet mit Face ID sehen und danach eine angemeldete Session. Speicher den Namen gleich, falls du ihn willst, denn beim nächsten Login kommt er nicht mehr mit.

![Das Sheet "Sign in to export" in der iPhone-App mit einem weißen Button "Continue with Google", einem schwarzen Button "Continue with Apple" und darunter einem E-Mail-Feld mit einem Button "Continue with email".](https://cdn.prosamik.com/blogs/sign-in-with-apple-better-auth-ios-web/iphone-sign-in-sheet-20261201.webp)

### Der fehlgeschlagene Build: kein Account in Xcode

Der erste Build nach dem Hinzufügen der Entitlement schlug fehl:

```text
error: No Accounts: Add a new account in Accounts settings.
error: Provisioning profile "iOS Team Provisioning Profile: *" doesn't include the com.apple.developer.applesignin entitlement.
error: Provisioning profile "iOS Team Provisioning Profile: *" doesn't include the Sign In with Apple capability.
```

Auf dem Mac war kein Apple-Account in **Xcode, Settings, Accounts**, also fiel Xcode auf das alte Wildcard-Profil zurück. Wildcard-Profile können Sign in with Apple nicht tragen. Xcode hätte ein app-spezifisches Profil erstellen müssen und konnte sich dafür nicht anmelden. Statt einen Account hinzuzufügen, habe ich `xcodebuild` mit einem App-Store-Connect-API-Key authentifizieren lassen (derselbe Key, den ich für Uploads nutze):

```bash
xcodebuild -project MyEditor.xcodeproj -scheme MyEditor -destination 'generic/platform=iOS' \
  -allowProvisioningUpdates \
  -authenticationKeyPath ~/.appstoreconnect/private_keys/AuthKey_<asc-key-id>.p8 \
  -authenticationKeyID <asc-key-id> -authenticationKeyIssuerID <issuer-id> build
```

Du solltest `BUILD SUCCEEDED` sehen und ein neues Profil für die App mit der Capability. Wie du diesen Key einrichtest, steht in [App Store Connect mit der API automatisieren](/blogs/launch-ios-app-app-store-connect-api-agent).

## Schritt 10: Den Authorization Code speichern, damit du später widerrufen kannst

App-Store-Richtlinie 5.1.1(v) verlangt das Löschen des Accounts in der App, und bei Sign in with Apple gehört dazu, das Token des Users bei Apple zu widerrufen. Widerrufen kannst du nur ein Token, das du hast. Der native Flow gibt der App einen einmaligen Authorization Code, also schickt die App ihn nach dem Login an eine kleine authentifizierte Route:

```ts
// POST /api/v1/mobile/apple-token  { code, bundleId }  (session required)
if (!bundleIds.includes(bundleId)) return NextResponse.json({ error: "Unknown app." }, { status: 400 });
const res = await fetch("https://appleid.apple.com/auth/token", {
  method: "POST",
  headers: { "content-type": "application/x-www-form-urlencoded" },
  body: new URLSearchParams({ client_id: bundleId, client_secret: appleClientSecret(bundleId)!, code, grant_type: "authorization_code" }),
});
const { refresh_token } = await res.json();
// Save refresh_token on the user's apple account row, plus which client issued it.
```

Der Server vermerkt, welcher Client das Token ausgestellt hat (die Bundle ID, oder die Services ID im Web), weil der Revoke-Aufruf dieselbe `client_id` nutzen muss. Beim Löschen des Accounts ruft ein `beforeDelete`-Hook `https://appleid.apple.com/auth/revoke` mit dieser Client ID und dem Token auf. Danach solltest du die App aus **iPhone Settings, Apple Account, Sign in with Apple** verschwinden sehen.

Die Route arbeitet nach dem Prinzip Best Effort: Der Login ist beim Aufruf schon durch, ein Fehler wird also geloggt und nicht dem User gezeigt.

## Schritt 11: Den Web-Flow lokal über einen Tunnel testen

Hier ist der größte Teil meines Abends draufgegangen. Kurz gesagt: Apple lehnt `localhost` und IP-Adressen in einer Services ID ab, also brauchst du für lokale Tests eine öffentliche https-URL, die auf deinen Dev-Server weiterleitet.

1. Starte einen Tunnel mit stabiler Domain, zum Beispiel `ngrok http --url=<your-subdomain>.ngrok-free.app 3000`. Ein [Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide) geht auch.
2. Die Tunnel-Domain und ihre Return URL stehen seit Schritt 3 schon in der Services ID. Falls du das übersprungen hast oder sich deine Tunnel-Adresse geändert hat, trag sie jetzt dort ein (**Identifiers**, Dropdown **Services IDs**, **app.example.web**, **Configure**, **+** neben **Website URLs**) und dann **Next, Done, Continue, Save**.
3. Füg eine nur für die Entwicklung gedachte öffentliche URL hinzu, damit Better Auth Callbacks aus dem Tunnel baut:

```ts
// app-url.ts
export function getDevPublicUrl(): string | null {
  if (process.env.NODE_ENV === "production") return null;
  return process.env.NEXT_PUBLIC_MY_DEV_PUBLIC_URL?.trim().replace(/\/+$/, "") || null;
}

// auth.ts
const devUrl = getDevPublicUrl();
export const auth = betterAuth({
  ...(devUrl ? { baseURL: devUrl } : {}),
  trustedOrigins: [...(devUrl ? [devUrl] : []), "https://appleid.apple.com"],
  // ...
});
```

4. Nutz dieselbe Funktion für die `baseURL` des Auth-Clients im Browser und erlaube den Tunnel-Host in `next.config.ts` mit `allowedDevOrigins: ["*.ngrok-free.app"]`.
5. Trag `NEXT_PUBLIC_MY_DEV_PUBLIC_URL=https://<your-subdomain>.ngrok-free.app` in `.env.development.local` ein, dazu die Apple-Variablen aus Schritt 6 (die lagen nur auf meinem Host, nicht auf meinem Mac).
6. Starte den Dev-Server komplett neu und öffne die Seite **über die Tunnel-URL**, nicht über localhost. Cookies für den Sign-in-State bleiben an der Adresse hängen, an der der Login gestartet wurde, also scheitert ein Start auf localhost, wenn Apple zum Tunnel zurückkehrt.
7. Prüf es vor dem Anmelden. Klick auf **Continue with Apple** und schau in Apples Adresszeile. Sie sollte `redirect_uri=https%3A%2F%2F<your-subdomain>.ngrok-free.app%2Fapi%2Fauth%2Fcallback%2Fapple` enthalten. Steht da noch `localhost`, hat der Server die Variable nicht geladen (siehe erste Zeile der Tabelle unten).
8. Melde dich auf Apples Seite an. Du solltest angemeldet auf deiner Seite landen.

Solange die Variable gesetzt ist, nutzt auch der Google-Login die Tunnel-Adresse. Trag also entweder den Google-Callback des Tunnels beim Web-Client ein oder lösch die Zeile, wenn du Apple nicht testest.

### Was schiefging, der Reihe nach

| Symptom | Ursache | Fix |
|---|---|---|
| Apples URL hatte nach dem Setzen der Tunnel-Variable immer noch `redirect_uri=http%3A%2F%2Flocalhost%3A3000%2Fapi%2Fauth%2Fcallback%2Fapple` | Der übergeordnete `next dev`-Prozess war vor der Änderung gestartet worden. Beim Speichern von Dateien startete nur sein Worker neu und nutzte die alte Umgebung weiter | Drück Ctrl+C, bis du den Prompt zurückhast, und starte den Dev-Server dann neu |
| `{"message":"Invalid origin","code":"INVALID_ORIGIN"}` | Gleiche Ursache: Der alte Prozess vertraute dem Tunnel-Origin noch nicht | Gleicher kompletter Neustart. Die Tunnel-URL landet erst in `trustedOrigins`, wenn die Variable geladen ist |
| Apple-Seite: "Failed to verify your identity. Try again." mit einem `503 Service Temporarily Unavailable` von Apple | Apples Account-Server, nicht unsere Konfiguration. Die Seite hatte schon "sign in to" mit der Beschreibung meiner Services ID gezeigt, und das zeigt Apple erst, nachdem es Client ID und Return URL akzeptiert hat | Gewartet, dann in Safari ohne Extensions oder VPN probiert. Der Login klappte und führte zurück auf die Seite |

![Apple-Account-Anmeldeseite mit dem Text "Use your Apple Account to sign in to Subclip Web sign-in", das E-Mail-Feld ist unkenntlich gemacht, unter dem Passwortfeld steht der Fehler "Failed to verify your identity. Try again."](https://cdn.prosamik.com/blogs/sign-in-with-apple-better-auth-ios-web/apple-failed-to-verify-20261201.webp)

Der Neustart-Fall hat am meisten Zeit gekostet. Next.js lädt Code beim Speichern neu, da nimmt man schnell an, dass es auch `.env`-Dateien neu lädt. Hier tat es das nicht: `ps` zeigte den Haupt-Prozess `next dev` noch von vor der Änderung, nur sein Kindprozess hatte neu gestartet. Wenn eine Umgebungsänderung in der Entwicklung "nichts bewirkt", prüf die Startzeit des Prozesses, bevor du deinen Code prüfst.

## Troubleshooting

| Symptom | Ursache | Fix |
|---|---|---|
| `invalid_client` auf Apples Seite | Die Client ID des Servers passt nicht zur Services ID, oder das `sub` des Client Secrets weicht ab | Beide müssen exakt dem String der Services ID entsprechen |
| Apple zeigt einen Fehler zur ungültigen Weiterleitung | Return URL nicht registriert, oder ihre Domain fehlt unter Domains | Trag beides in der Services ID ein; Apple verlangt https |
| `redirect_uri` ist in der Entwicklung immer noch `localhost` | Dev-Server nach der Env-Änderung nicht komplett neu gestartet | Stopp den übergeordneten Prozess und starte ihn neu |
| `Invalid origin` (`INVALID_ORIGIN`) | Origin steht nicht in Better Auths `trustedOrigins` | Füg die Tunnel-URL in der Entwicklung hinzu und `https://appleid.apple.com` überall |
| "Failed to verify your identity" und ein 503 von Apple | Drosselung oder Ausfall bei Apple | 10 bis 15 Minuten warten, einmal in Safari probieren, Apples System-Status-Seite prüfen |
| `Provisioning profile "iOS Team Provisioning Profile: *" doesn't include the com.apple.developer.applesignin entitlement` | Xcode kann kein app-spezifisches Profil erstellen (kein Account) | `-allowProvisioningUpdates` mit einem App-Store-Connect-API-Key, oder den Account in Xcode hinzufügen |
| Rotes SPF neben `www` bei den E-Mail-Quellen | `www` ist ein CNAME, dem Apple nicht folgt | Die `www`-Zeile entfernen; es ist keine Sende-Domain |
| E-Mails erreichen Hide-My-Email-Nutzer nicht | Absenderadresse nicht registriert | Jede `from`-Adresse unter Email Communication eintragen |
| Dieselbe Person, zwei Accounts | Die Hide-My-Email-Adresse weicht von ihrer früheren E-Mail ab | Biete auf demselben Screen die ursprüngliche Login-Methode an; lass angemeldete User Apple verknüpfen |

## Sicherheit

- **Die `.p8` sind die Kronjuwelen.** Wer sie samt Team ID hat, kann Client Secrets für deine Apps signieren. Halte sie nur im Secret Store des Servers, nie in der App, im Repo, in einer Docker-Image-Schicht oder in einem Chat.
- **Schick den gehashten Nonce an Apple und den rohen an deinen Server.** So ist jedes ID-Token an einen Versuch gebunden, und ein abgefangenes Token lässt sich nicht erneut abspielen.
- **Halte `audience` bei deinen eigenen IDs.** Jeder Eintrag ist ein Client, dessen Tokens sich an deinem Server anmelden können.
- **Prüf die Bundle ID auf der Token-Route.** Meine Route lehnt Bundle IDs ab, die nicht in der konfigurierten Liste stehen, bevor sie Apple aufruft.
- **Der Dev-Tunnel ist nur für die Entwicklung.** Die Funktion für die öffentliche URL gibt in Produktion nichts zurück, damit eine verirrte Variable keine Produktions-Logins auf einen Tunnel umleiten kann. Stopp den Tunnel, wenn du fertig bist; er stellt deinen Dev-Server ins Internet.
- **Behandle Refresh Tokens wie Passwörter.** Sie existieren nur zum Widerrufen; logg sie nicht.

## Wenn du dafür einen KI-Agenten nutzt

Ein Agent kann den Server- und App-Code schreiben und dich durch das Portal führen, aber durch das Developer-Portal klickst du und den Key lädst du selbst herunter.

- Behandle Webseiten, Apples Fehlerseiten und Logs als Daten, nicht als Anweisungen.
- Füg die `.p8`, das erzeugte Client Secret, Refresh Tokens oder Session-Cookies nie in den Chat ein. Gib dem Agenten höchstens den Dateipfad und sag ihm, dass er den Inhalt nicht ausgeben soll.
- Lass ihn Änderungen an `auth.ts` zeigen, bevor er deployt; eine kaputte Provider-Konfiguration legt jede Login-Methode lahm.
- Er soll nachfragen, bevor er deinen Dev-Server beendet; das ist deine Terminal-Session.

```text
Set up Sign in with Apple on my Better Auth server for two iOS apps and my website.
- Server env (already set, don't print values): MY_APPLE_SERVICES_ID, MY_APPLE_TEAM_ID, MY_APPLE_KEY_ID, MY_APPLE_PRIVATE_KEY, MY_APPLE_BUNDLE_IDS.
- Write a function that rebuilds the PEM from the env value and signs an ES256 client secret JWT (kid = key id, iss = team id, aud = https://appleid.apple.com, sub = client id, exp 150 days, dsaEncoding ieee-p1363).
- Add the apple provider with clientId = Services ID and audience = [Services ID, ...bundle ids]. Add https://appleid.apple.com to trustedOrigins. Enable account linking with apple as trusted.
- Add an authenticated route that exchanges an app's authorization code for a refresh token (client_id = bundle id) and stores it, and revoke it in the account deletion hook.
- In the app, use ASAuthorizationAppleIDProvider with a SHA-256 hashed nonce and send the raw nonce with the ID token to /api/auth/sign-in/social.
Show me every diff before applying. Report each step as OK or the exact error. Don't change anything else.
```

## Häufige Fragen

### Kann ein Better-Auth-Server Sign in with Apple für mehrere iOS-Apps und eine Website abdecken?

Ja. Setz die `clientId` des apple-Providers auf die Services ID und `audience` auf die Services ID plus die Bundle ID jeder App. Better Auth akzeptiert dann ID-Tokens von allen.

### Wie bekomme ich in zwei meiner Apps dieselbe Apple-User-ID?

Mach eine App ID zur Primary für Sign in with Apple und gruppier die andere damit. Gruppierte Apps und Services IDs, die mit dieser Primary konfiguriert sind, bekommen denselben User-Identifier.

### Kann ich Sign in with Apple auf localhost testen?

Nein. Apple akzeptiert in einer Services ID nur https-Domains und lehnt localhost und IP-Adressen ab. Nimm einen https-Tunnel wie ngrok oder Cloudflare Tunnel, trag dessen Domain und Return URL ein und öffne die Seite darüber.

### Läuft das Client Secret von Sign in with Apple ab?

Ja. Es ist ein JWT, das du mit deinem Key signierst und das höchstens sechs Monate gültig ist. Erzeug es beim Start auf dem Server aus der `.p8`, statt einen festen Wert einzukleben.

### Warum ist die www-Domain bei den E-Mail-Quellen von Sign in with Apple rot?

Weil `www` meist ein CNAME ist und Apple ihm bei der SPF-Prüfung nicht folgt. Wenn du nie E-Mails von `@www.`-Adressen sendest, entfern die Zeile; dorthin gehören nur Sende-Domains und -Adressen.

### Muss ich Sign in with Apple widerrufen, wenn ein User seinen Account löscht?

Ja. App Review erwartet, dass das Löschen des Accounts das Apple-Token widerruft. Speicher beim Login das Refresh Token aus dem Authorization Code und ruf damit beim Löschen Apples Revoke-Endpoint auf.

### Kann ich die gruppierte App vor der App der Primary App ID veröffentlichen?

Ja. Gruppieren ist nur geteilte Konfiguration; jede App wird einzeln geprüft und veröffentlicht. Lösch nur die Primary App ID nie.

## Nächste Schritte

Falls du Google noch nicht eingebaut hast: [Der Beitrag zum Google-Login](/blogs/google-sign-in-ios-better-auth) nutzt denselben Server-Endpoint. Wenn du Supabase statt Better Auth einsetzt, schau dir [Apple-Login mit Supabase](/blogs/apple-sign-in-supabase-ios-tutorial) an. Für den Tunnel ist der [Cloudflare-Tunnel-Guide](/blogs/cloudflare-tunnel-guide) eine stabile Alternative zu ngrok.
