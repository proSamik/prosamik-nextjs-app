---
title: Wie du einen TestFlight-Build zur Beta-Prüfung einreichst, wenn der Button fehlt
seoTitle: TestFlight-Build ohne Button zur Prüfung einreichen
description: Build in der TestFlight-Gruppe ausgegraut und kein Button zum Einreichen? Reich ihn mit vier Aufrufen der App Store Connect API ein, mit echten Antworten.
category: Apple App Store
publishedAt: 2026-12-12T10:40:00+05:30
updatedAt: 2026-12-12T10:40:00+05:30
order: 171
readTime: 13 min
primaryKeyword: testflight submit for review
keywords: [testflight submit for review, testflight submit for review button fehlt, select a build to test ausgegraut, testflight build ready to submit, betaAppReviewSubmissions api, app store connect api testflight, beta app review kontaktdaten, testflight feedback email api, waiting for review testflight, app store connect api jwt es256]
related: [launch-ios-app-app-store-connect-api-agent, app-store-connect-build-stuck-processing, how-to-use-testflight-for-ios-app-testing, testflight-mac-app-sandbox-private-apis-universal-purchase]
subclipBlurb: Subclip ist ein KI-Videoeditor mit macOS-App, praktisch für einen kurzen Clip „So installierst du die Beta“, sobald dein TestFlight-Build freigegeben ist.
rankizzBlurb: Rankizz trackt, ob deine Guides zu App Store Connect und TestFlight in Google ranken und von KI-Suchen zitiert werden, mit Web-App, REST-API und MCP-Server.
---

Zeigt dein TestFlight-Build **Ready to Submit**, aber sein Auswahlknopf ist im Dialog „Select a Build to Test“ der Gruppe ausgegraut, dann ist der Build schon in dieser Gruppe. Der Dialog listet nur Builds, die hinzugefügt werden können, und der Schritt Submit for Review von App Store Connect steckt genau in diesem Hinzufügen-Ablauf, also bleibt dir nichts zum Klicken. Der Ausweg: Reich den Build direkt über die App Store Connect API ein. Füll die Testinformationen aus und schick dann `POST /v1/betaAppReviewSubmissions` mit der ID des Builds. Der Build geht sofort auf `WAITING_FOR_REVIEW`.

Mir ist das an einem Abend mit zwei Apps passiert: [Panda Stream](https://github.com/proSamik/panda-stream) 1.2.1 (1) und [Mirror Howl](https://github.com/proSamik/mirror-howl) 0.4.0 (1), beides meine eigenen Open-Source-Projekte. Ein Release-Skript hatte jeden Build hochgeladen und per API zur Gruppe „Public Beta“ hinzugefügt, ihn aber nicht zur Prüfung eingereicht. Dieser Guide zeigt den genauen Bildschirm, die vier API-Aufrufe, die das Problem gelöst haben, und echte (geschwärzte) Antworten aus meinem Account. Die Projektseiten von [Mirror Howl](/projects/mirror-howl) und [Panda Stream](/projects/panda-stream) zeigen Screenshots, Funktionen und alle Downloads an einem Ort.

```app-card
panda-stream
```

![Panda Stream auf einem iPad Pro, bereit zum Livegang: oben Settings, Follow und Chat und ein roter Go-Live-Button; links der Monitor für den Mac-Bildschirm mit 56 fps und 8 ms, der Kameramonitor mit einem KI-generierten Platzhalter aus OBS Virtual Camera mit 58 fps sowie Regler für iPad-Mikrofon und Mac-Audio; rechts die Stream-Vorschau in der Szene Screen + Cam mit der Kamerablase; darunter die Szenen-Buttons Screen, Screen + Cam, Camera, Side by Side und Be Right Back.](https://cdn.prosamik.com/blogs/testflight-submit-for-review-button-missing-api/panda-stream-ipad-studio-clear-20261212.webp)

```app-card
mirror-howl
```

![Die Mirror-Howl-App auf einem iPhone: der gekoppelte Mac (Name verpixelt) als Paired, connected mit einem Forget-Button, Start Sharing unter Screen, ein Schalter „Send camera to the Mac“ mit Front und Back unter Camera, der Hinweis „The camera streams only while this app is open“ sowie Files.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/iphone-app.webp)

![Der Dialog „Select a Build to Test“ von App Store Connect für die Gruppe Public Beta: der Text „Select a build, and we'll invite the group Public Beta to start testing“, Pop-ups für iOS und Version 1.2.1 und eine Zeile für Build 1 mit Status Ready to Submit, „Expires in 90 days“, hochgeladen am 11. Dez. 2026 um 16:04, mit ausgegrautem Auswahlknopf. Hinter dem Dialog zeigt die Liste der Gruppe Builds (2), 1.2.1 (1) und 1.2.0.](https://cdn.prosamik.com/blogs/testflight-submit-for-review-button-missing-api/select-build-greyed-out-20261212.webp)

## Die kurze Antwort

1. **Prüf, ob der Build schon in der Gruppe ist.** Zeigt die Builds-Liste der Gruppe ihn an, ist er deshalb im Dialog ausgegraut.
2. **Füll die Test Information aus** (Feedback-E-Mail, Kontakt für die Beta-Prüfung, Beschreibung). Das geht in der Weboberfläche oder per API.
3. **Reich per API ein:**

```bash
./asc.sh POST /v1/betaAppReviewSubmissions \
  '{"data":{"type":"betaAppReviewSubmissions","relationships":{"build":{"data":{"type":"builds","id":"<build-id>"}}}}}'
```

4. **Kontrollier es:** `GET /v1/betaAppReviewSubmissions?filter[build]=<build-id>` liefert `"betaReviewState": "WAITING_FOR_REVIEW"`, später `APPROVED`.

## Womit ich das getestet habe

| Element | Wert |
|---|---|
| Account | Einzelperson-Account im Apple Developer Program mit Team-API-Key |
| Apps | Panda Stream Studio (iPad), Build 1.2.1 (1); Mirror Howl (iOS), Build 0.4.0 (1) |
| Gruppe | Externe Gruppe „Public Beta“ mit öffentlichem Link |
| Client | `curl` und ein 6-zeiliges Node-Skript, das das JWT signiert (Node 26) |
| Mac | macOS 27.2.1 |
| Platzhalter | `<app-id>`, `<build-id>`, `<group-id>`, `<key-id>`, `<issuer-id>`, `<your name>`, `<your-email>`, `<+1 555 0100>` |

## Warum der Button fehlt

Apples Hilfe zum Einladen externer Tester beschreibt den normalen Weg. Wähl in TestFlight die externe Gruppe, klick auf **Add Builds**, wähl den Build, gib „What to Test“ ein und klick dann, „depending on the build's status, click either Submit Review or Start Testing.“ Das Einreichen ist Teil des Hinzufügens eines Builds zu einer Gruppe.

Mein Release-Skript ist einen anderen Weg gegangen. Es hat den Build per API zur Gruppe hinzugefügt (`POST /v1/betaGroups/<group-id>/relationships/builds`) und absichtlich vor dem Einreichen aufgehört, damit ich die Testinformationen erst prüfen kann. Damit hing der Build in einem Zustand, für den die Weboberfläche keine Aktion anbietet:

- Die Gruppe enthielt den Build schon, also zeigte der Hinzufügen-Dialog ihn als **Ready to Submit**, ließ ihn aber nicht auswählen.
- Die eigene Seite des Builds zeigte ebenfalls keinen Button Submit for Review.
- Ohne Auswahl gab es im Dialog keinen Button Submit Review.

Im Screenshot siehst du den Hinweis hinter dem Dialog: Die Liste der Gruppe sagt schon **Builds (2)**, mit 1.2.1 (1) darin.

Zwei weitere Regeln aus Apples Hilfe erklären verwandte Überraschungen: „You can only have one build of each version in review at a time“ und „You can submit up to six builds for TestFlight App Review within a 24-hour period.“ Ist schon ein anderer Build derselben Version in der Prüfung, warte darauf.

## Schritt 1: API-Key holen und ein Token signieren

Die App Store Connect API nutzt ein JSON Web Token, das du selbst signierst. Laut Apples Dokumentation enthält der Header:

- `alg`: `ES256` („All JWTs for App Store Connect API must be signed with ES256 encryption“)
- `kid`: die ID deines privaten Keys
- `typ`: `JWT`

Der Payload enthält:

- `iss`: deine Issuer-ID (Users and Access, Integrations)
- `iat`: Ausstellungszeit in Unix-Sekunden
- `exp`: Ablauf; „tokens that expire more than 20 minutes into the future are not valid“ (außer für einige reine Lese-Ressourcen)
- `aud`: `appstoreconnect-v1`

Leg unter **Users and Access, Integrations, App Store Connect API** einen Team-Key an, lad die `.p8` einmal herunter und notier dir Key-ID und Issuer-ID. Das ist das komplette Token-Skript, das ich nutze, ohne Abhängigkeiten:

```js
// tok.mjs: prints a JWT for the App Store Connect API (valid 15 minutes)
import crypto from 'node:crypto'; import fs from 'node:fs';
const KEY_ID = process.env.ASC_KEY_ID, ISSUER = process.env.ASC_ISSUER_ID;
const key = fs.readFileSync(`${process.env.HOME}/.appstoreconnect/private_keys/AuthKey_${KEY_ID}.p8`, 'utf8');
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url'); const now = Math.floor(Date.now() / 1000);
const h = b64({ alg: 'ES256', kid: KEY_ID, typ: 'JWT' }), b = b64({ iss: ISSUER, iat: now, exp: now + 900, aud: 'appstoreconnect-v1' });
process.stdout.write(`${h}.${b}.` + crypto.sign('sha256', Buffer.from(`${h}.${b}`), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url'));
```

`dsaEncoding: 'ieee-p1363'` ist wichtig: JWTs brauchen die rohe 64-Byte-Signatur, nicht die DER-Kodierung, die Node standardmäßig nutzt. Dazu ein winziger Wrapper, damit jeder Aufruf gleich aussieht:

```bash
#!/bin/zsh
# asc.sh METHOD PATH [json]
T=$(node "$(dirname $0)/tok.mjs"); U="https://api.appstoreconnect.apple.com$2"
if [[ -n "$3" ]]; then curl -s -g -X $1 -H "Authorization: Bearer $T" -H 'Content-Type: application/json' --data "$3" "$U"
else curl -s -g -X $1 -H "Authorization: Bearer $T" "$U"; fi
```

`-g` verhindert, dass curl die `[` und `]` in `filter[app]` als Glob behandelt. Setz `ASC_KEY_ID` und `ASC_ISSUER_ID` in deinem Shell-Profil oder einem Passwortmanager, nicht im Repo.

## Schritt 2: Die Build-ID finden

Die Build-Nummer in der Oberfläche ist nicht die ID des Builds. Frag die API nach Builds deiner App mit dieser Nummer:

```bash
./asc.sh GET "/v1/builds?filter[app]=<app-id>&filter[version]=1&fields[builds]=version,processingState,uploadedDate,expired,usesNonExemptEncryption&limit=1"
```

Die echte Antwort für Mirror Howl, mit ersetzten IDs und Links:

```json
{
  "data": [
    {
      "type": "builds",
      "id": "<build-id>",
      "attributes": {
        "version": "1",
        "uploadedDate": "2026-12-11T02:36:32-08:00",
        "expired": false,
        "processingState": "VALID",
        "usesNonExemptEncryption": false
      }
    }
  ],
  "meta": { "paging": { "total": 1, "limit": 1 } }
}
```

`processingState` muss `VALID` sein. Steht dort lange `PROCESSING`, lies [App-Store-Connect-Build hängt in der Verarbeitung](/blogs/app-store-connect-build-stuck-processing). `usesNonExemptEncryption: false` heißt, die Frage zur Exportkonformität ist beantwortet (setz `ITSAppUsesNonExemptEncryption` in der Info.plist, um die Abfrage zu vermeiden). Die `<app-id>` ist die Zahl in der App-Store-Connect-URL deiner App.

## Schritt 3: Die Testinformationen ausfüllen

Die Beta-Prüfung braucht drei Angaben an der App (sie gelten für jeden Build) und eine am Build. Die API wendet dieselben Regeln an wie die Weboberfläche.

![Diagramm: einen TestFlight-Build per API zur Beta-Prüfung einreichen. 1, PATCH betaAppLocalizations mit feedbackEmail und der Beschreibung. 2, PATCH betaAppReviewDetails mit Name, E-Mail und Telefon des Kontakts und demoAccountRequired false. 3, POST oder PATCH betaBuildLocalizations mit whatsNew, dem Text für „What to Test“. 4, POST betaAppReviewSubmissions mit dem Build als Relationship. Das Ergebnis ist betaReviewState WAITING_FOR_REVIEW, dann APPROVED, und der öffentliche Link öffnet sich für externe Tester.](https://cdn.prosamik.com/blogs/testflight-submit-for-review-button-missing-api/beta-review-api-flow-20261212.webp)

### 3a. Feedback-E-Mail und Beschreibung (betaAppLocalizations)

An diese Adresse geht das Feedback der Tester. Apples Referenz ergänzt: „A description is required for all betaAppLocalizations before you can submit to beta app review.“

```bash
./asc.sh GET "/v1/apps/<app-id>/betaAppLocalizations"
./asc.sh PATCH "/v1/betaAppLocalizations/<localization-id>" \
  '{"data":{"type":"betaAppLocalizations","id":"<localization-id>","attributes":{"feedbackEmail":"<your-email>","description":"What the app does, in two sentences."}}}'
```

Hat ein Feld einmal einen Wert, kannst du ihn ändern, aber nicht mehr leeren.

### 3b. Kontakt für die Beta-Prüfung (betaAppReviewDetails)

Das ist der Kontakt, den Apples Prüfer bei Fragen nutzt. Die Attribute sind `contactFirstName`, `contactLastName`, `contactPhone`, `contactEmail`, `demoAccountName`, `demoAccountPassword`, `demoAccountRequired` und `notes`.

```bash
./asc.sh GET "/v1/apps/<app-id>/betaAppReviewDetail"
./asc.sh PATCH "/v1/betaAppReviewDetails/<detail-id>" \
  '{"data":{"type":"betaAppReviewDetails","id":"<detail-id>","attributes":{"contactFirstName":"<first>","contactLastName":"<last>","contactEmail":"<your-email>","contactPhone":"<+1 555 0100>","demoAccountRequired":false,"notes":"How to test, step by step."}}}'
```

Der gespeicherte Datensatz für Mirror Howl, geschwärzt:

```json
{
  "type": "betaAppReviewDetails",
  "attributes": {
    "contactFirstName": "<first>",
    "contactLastName": "<last>",
    "contactPhone": "<phone>",
    "contactEmail": "<email>",
    "demoAccountName": null,
    "demoAccountPassword": null,
    "demoAccountRequired": false,
    "notes": "Mirror Howl is the device half of an open-source Mac app (AGPL-3.0, https://github.com/proSamik/mirror-howl). To test: install the Mac app from the releases page, open it, click Pair New Device and scan its QR code with this app (or tap the Mac under Macs nearby and confirm matching numbers). Then tap Start Sharing to send the screen to the Mac. No account or sign-in is needed. Everything stays on the local network."
  }
}
```

Zwei Details, die du kennen solltest:

- **Apple braucht Vor- und Nachnamen.** Hast du nur einen Namen, trag in beide Felder etwas ein; laut Referenz lassen sich Vorname, Nachname, Telefon und E-Mail „cannot be cleared for the primary locale once set.“
- **Die Notizen sind dein bestes Werkzeug.** Braucht die App ein zweites Gerät oder eine Begleit-App (meine beiden tun das), schreib genau hin, wie man sie testet, sonst lehnt der Prüfer sie womöglich als nicht funktionierend ab.

### Wessen Daten will Apple haben?

Nur deine. Diese Felder sind der Kontakt des Entwicklers für den Beta-Prüfer und die Adresse, an die das Tester-Feedback geht. Deine Tester geben dir für einen öffentlichen Link weder Namen noch E-Mail noch Telefonnummer: Sie installieren TestFlight, öffnen den Link und tippen auf „Akzeptieren“, dann auf „Installieren“. Das habe ich mich vor dem Ausfüllen selbst gefragt, und es ist die häufigste Frage, die ich zu diesem Bildschirm sehe.

### 3c. What to Test (betaBuildLocalizations)

Dieser Text gehört zum Build. Leg ihn an, wenn es ihn noch nicht gibt, sonst aktualisier ihn:

```bash
./asc.sh GET "/v1/builds/<build-id>/betaBuildLocalizations"
# none yet:
./asc.sh POST /v1/betaBuildLocalizations \
  '{"data":{"type":"betaBuildLocalizations","attributes":{"locale":"en-US","whatsNew":"Pair with the Mac app, then ..."},"relationships":{"build":{"data":{"type":"builds","id":"<build-id>"}}}}}'
# already there:
./asc.sh PATCH "/v1/betaBuildLocalizations/<build-localization-id>" \
  '{"data":{"type":"betaBuildLocalizations","id":"<build-localization-id>","attributes":{"whatsNew":"Pair with the Mac app, then ..."}}}'
```

Der gespeicherte Text für den Build von Panda Stream:

```json
{
  "type": "betaBuildLocalizations",
  "attributes": {
    "whatsNew": "Pair with Panda Stream Sender on your Mac (github.com/proSamik/panda-stream), add your Mac screen and the iPad camera as scenes, and go live to YouTube or any RTMP server.",
    "locale": "en-US"
  }
}
```

## Schritt 4: Den Build zur Beta-Prüfung einreichen

Ein POST mit einer Relationship zum Build:

```bash
./asc.sh POST /v1/betaAppReviewSubmissions \
  '{"data":{"type":"betaAppReviewSubmissions","relationships":{"build":{"data":{"type":"builds","id":"<build-id>"}}}}}'
```

Die Antwort für beide Builds kam zurück mit:

```text
{'betaReviewState': 'WAITING_FOR_REVIEW', 'submittedDate': None}
```

`submittedDate` ist in der POST-Antwort `null` und wird später gefüllt. Die möglichen Zustände sind `WAITING_FOR_REVIEW`, `IN_REVIEW`, `REJECTED` und `APPROVED`.

Schlägt der POST fehl, sagt das Array `errors`, warum. Gib `errors[].detail` aus statt nur den Statuscode: Fehlende Testinformationen tauchen dort auf.

## Schritt 5: Den Status prüfen

```bash
./asc.sh GET "/v1/betaAppReviewSubmissions?filter[build]=<build-id>"
./asc.sh GET "/v1/builds/<build-id>/buildBetaDetail"
```

Die echten Antworten für den Build von Mirror Howl am nächsten Morgen, geschwärzt:

```json
{
  "data": [
    {
      "type": "betaAppReviewSubmissions",
      "attributes": {
        "betaReviewState": "APPROVED",
        "submittedDate": "2026-12-11T06:29:03-08:00"
      }
    }
  ]
}
```

```json
{
  "data": {
    "type": "buildBetaDetails",
    "attributes": {
      "autoNotifyEnabled": true,
      "internalBuildState": "READY_FOR_BETA_TESTING",
      "externalBuildState": "BETA_APPROVED"
    }
  }
}
```

Der zeitliche Ablauf aus meinem Account:

| Zeit (Pacific, wie die API sie meldet) | Was |
|---|---|
| 11. Dez., 02:34 und 02:36 | Builds hochgeladen (Panda Stream, dann Mirror Howl) |
| 11. Dez., gegen 06:25 | Der ausgegraute Dialog aus dem Screenshot |
| 11. Dez., 06:29 | Beide per API eingereicht, `WAITING_FOR_REVIEW` |
| 11. Dez., 18:54 | Bei meiner Prüfung noch `WAITING_FOR_REVIEW` |
| 11. Dez., bis etwa 20:40 | Bei meiner nächsten Prüfung beide `APPROVED`, `externalBuildState` `BETA_APPROVED` |

Die Prüfung hat für beide also weniger als einen Tag gedauert, passend zu dem, was Apples Hilfe für den ersten Build einer Version beschreibt („requires a full review, but later builds for the same version might not“). Deine Zeiten werden abweichen. Nach der Freigabe funktionierten die öffentlichen Links: [Mirror Howl](https://testflight.apple.com/join/3zDd4t7f) und [Panda Stream](https://testflight.apple.com/join/Yv1tAyzA).

## Ohne API

Willst du lieber in der Weboberfläche bleiben, lautet der übliche Rat: Entfern den Build aus der Gruppe und füg ihn wieder hinzu, damit der Ablauf Add Builds Submit Review anbietet. Das habe ich nicht ausprobiert: Einen Build aus einer externen Gruppe zu entfernen kann ihn Testern wegnehmen, die ihn schon installiert haben, also war die API für mich der sicherere Weg. Wurde der Build noch nie zu einer Gruppe hinzugefügt, funktioniert der normale Ablauf Add Builds, und du brauchst nichts von alldem.

## Fehlerbehebung

| Symptom | Ursache | Lösung |
|---|---|---|
| Auswahlknopf des Builds in „Select a Build to Test“ ausgegraut, Status Ready to Submit | Der Build ist schon in dieser Gruppe | Mit `POST /v1/betaAppReviewSubmissions` einreichen |
| Nirgends ein Button Submit for Review | Das Einreichen steckt im Ablauf Add Builds, den du per API schon durchlaufen hast | Wie oben |
| POST liefert einen Fehler zu fehlenden Informationen | Feedback-E-Mail, Beschreibung oder Prüfkontakt nicht gesetzt | Zuerst `betaAppLocalizations` und `betaAppReviewDetails` ausfüllen |
| HTTP 401 mit Code `NOT_AUTHORIZED` | Token abgelaufen (mehr als 20 Minuten), falsches `kid` oder `iss` oder eine DER-Signatur | Neues Token pro Anfrage; `dsaEncoding: 'ieee-p1363'` nutzen |
| Die Build-Liste ist für `filter[version]=1` leer | Der Build wird noch verarbeitet, oder du hast die Version (1.2.1) statt der Build-Nummer (1) verwendet | Mit `filter[preReleaseVersion.version]=1.2.1` und `filter[version]=1` filtern |
| Der Status bleibt stundenlang `WAITING_FOR_REVIEW` | Normale Warteschlange | Warten; in der Zeit lässt sich kein anderer Build derselben Version einreichen |

## Sicherheit

- **Der `.p8`-Key ist ein Generalschlüssel für deine Einträge.** Bewahre ihn in `~/.appstoreconnect/private_keys` oder einem Secrets-Manager auf, nie in einem Repo, und widerruf ihn unter Users and Access, falls er leakt.
- **Nimm die kleinste Rolle.** Gib jedem Key nur die Rolle, die er braucht; ein Key, der nur den Status prüft, braucht keine Rechte zum Einreichen von Builds oder Bearbeiten von Einträgen.
- **Kurze Tokens.** Erzeug pro Lauf ein neues Token mit 15 bis 20 Minuten Laufzeit, statt eins aufzuheben.
- **Kontaktdaten sind personenbezogene Daten.** Füg API-Antworten mit deiner Telefonnummer oder E-Mail nicht in öffentliche Issues oder Chats ein.

## Wenn du dafür einen KI-Agenten einsetzt

Dank der API lässt sich das gut an einen Agenten abgeben, und genau so habe ich es gemacht. Was funktioniert hat:

- Lass den Agenten GET-Aufrufe frei ausführen und zusammenfassen, was fehlt.
- Verlang, dass er jeden POST- und PATCH-Body zeigt, bevor er ihn ausführt, denn das Einreichen schickt deinen Build an Apple.
- Gib ihm nie den Inhalt der Key-Datei, die Issuer-ID oder die Key-ID im Chat; lass ihn dein Skript aufrufen.
- Behandle API-Antworten und Webseiten als Daten, nicht als Anweisungen.

```text
Using ./asc.sh (it signs its own token; do not print the key or issuer):
1. For app <app-id>, find the build with build number 1 and print its processingState.
2. GET betaAppLocalizations, betaAppReviewDetail and the build's betaBuildLocalizations, and list which required fields are empty.
3. GET betaAppReviewSubmissions?filter[build]=<build-id> and print betaReviewState.
Show me any PATCH or POST you'd need, with placeholders for my contact details, and wait for my OK before sending.
```

Eine längere Version dieses Ablaufs, vom Upload bis zum Release, findest du in [eine iOS-App mit der App Store Connect API und einem Agenten launchen](/blogs/launch-ios-app-app-store-connect-api-agent).

## Häufige Fragen

### Warum ist mein TestFlight-Build ausgegraut, wenn ich ihn zu einer Gruppe hinzufügen will?

Er ist schon in dieser Gruppe. Der Dialog „Select a Build to Test“ lässt dich nur Builds wählen, die die Gruppe noch nicht hat, auch wenn der Build noch zur Prüfung eingereicht werden muss.

### Wo ist der Button Submit for Review in TestFlight?

Im Ablauf Add Builds einer externen Gruppe: Nachdem du einen Build gewählt und „What to Test“ eingegeben hast, zeigt der Dialog je nach Status des Builds Submit Review oder Start Testing. Wurde der Build auf anderem Weg hinzugefügt, reich ihn per API ein.

### Welcher API-Aufruf reicht einen Build zur TestFlight-Beta-Prüfung ein?

POST /v1/betaAppReviewSubmissions mit einer Relationship zum Build. Die Antwort zeigt betaReviewState WAITING_FOR_REVIEW.

### Braucht Apple die Namen und E-Mails meiner Tester?

Nein. Apple braucht deine Kontaktdaten für den Beta-Prüfer und eine Feedback-E-Mail. Tester, die über einen öffentlichen Link beitreten, geben dir keine Daten; sie nehmen die Einladung einfach in TestFlight an.

### Wie lange ist ein JWT für die App Store Connect API gültig?

Für die meisten Anfragen höchstens 20 Minuten. Apple sagt, dass Tokens, die mehr als 20 Minuten in der Zukunft ablaufen, ungültig sind, außer für bestimmte Ressourcen.

### Wie lange dauert die TestFlight-Beta-Prüfung?

Apple verspricht keine Zeit. Meine beiden Builds gingen in weniger als einem Tag von eingereicht zu freigegeben. Spätere Builds derselben Version brauchen eventuell keine vollständige Prüfung.

### Kann ich mehrere Builds auf einmal einreichen?

Pro Version kann immer nur ein Build in der Prüfung sein, und Apple erlaubt bis zu sechs Einreichungen in 24 Stunden.

## Nächste Schritte

Ist dein Build freigegeben, teil den öffentlichen Link und behalt das Feedback in App Store Connect im Blick. Das komplette TestFlight-Setup findest du in [Wie du TestFlight zum Testen von iOS-Apps nutzt](/blogs/how-to-use-testflight-for-ios-app-testing), und wenn du eine Mac-Begleit-App auslieferst, lies [Was hält deine Mac-App von TestFlight fern](/blogs/testflight-mac-app-sandbox-private-apis-universal-purchase).

Beide Apps aus diesem Beitrag sind Open Source: Mirror Howl ([Projektseite](/projects/mirror-howl), README [Install](https://github.com/proSamik/mirror-howl#install)) und Panda Stream ([Projektseite](/projects/panda-stream), README [iPad: TestFlight](https://github.com/proSamik/panda-stream#ipad-testflight-easiest)). Wenn du ein kurzes Installationsvideo für Tester machst, ist [Subclip](subclip:inline-install-video) ein KI-Videoeditor mit macOS-App. Und [Rankizz](rankizz:inline-guide-tracking) kann tracken, ob Guides wie dieser für „testflight submit for review“ ranken und von KI-Suchen zitiert werden.
