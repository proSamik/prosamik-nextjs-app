---
title: So behebst du einen TestFlight-Build, der in App Store Connect in Processing hängt (was zu tun ist, in dieser Reihenfolge)
seoTitle: So behebst du einen in Processing hängenden TestFlight-Build
description: Dein Build hängt seit Tagen in Processing? App prüfen, 24 Stunden warten, Apple kontaktieren, dann bisecten. Bei mir war es ein Ordner namens payload.
category: Apple App Store
publishedAt: 2026-12-11T23:30:00+05:30
updatedAt: 2026-12-12T22:30:00+05:30
order: 151
readTime: 16 min
primaryKeyword: testflight build hängt in processing
keywords: [app store connect build hängt in processing, testflight hängt in processing, testflight app hängt bei processing, testflight processing dauert zu lange, testflight verarbeitungszeit, wie lange dauert testflight processing, app store connect build wird nicht angezeigt, testflight build erscheint nicht, app store connect build seit tagen in processing, buildUploads PROCESSING, build nicht in testflight sichtbar, xcode upload succeeded aber kein build, altool build status, app store connect processing endet nicht, ipa payload ordner name, ios build bisect, STATE_ERROR.INVALID_STATE build upload]
related: [launch-ios-app-app-store-connect-api-agent, how-to-use-testflight-for-ios-app-testing, xcodegen-ai-coding-agent-project-yml, offline-web-renderer-ios-app-wkwebview, publish-ios-app-app-store-step-by-step]
subclipBlurb: Beide Apps in dieser Geschichte sind die iPhone-Apps von Subclip, und der Ordner, an dem die Verarbeitung scheiterte, enthielt die Untertitel-Presets und Schriften für Subclips Offline-Renderer.
rankizzBlurb: Rankizz zeigt dir, ob deine iOS-Troubleshooting-Anleitungen in Google ranken und von KI-Suchen zitiert werden, damit Leute mit demselben hängenden Build sie finden.
---

Zehn Tage lang blieb jeder TestFlight-Build, den ich hochgeladen habe, in App Store Connect auf "Processing" stehen und kam nie wieder raus. Zwei Apps, ein Account, Dutzende Uploads. Der Upload meldete jedes Mal Erfolg. Kein Fehler, keine Warnung, keine E-Mail. Weder Apple Support noch die Developer Forums noch Feedback Assistant konnten mir sagen, warum.

Die Ursache war ein Ordner in meiner App namens `payload`. Nachdem ich ihn in `bundle-data` umbenannt hatte, liefen beide Apps wieder.

**Update vom 12. Dezember: Apple hat es bestätigt.** Apples App-Store-Team hat mir geschrieben, dass die Verarbeitung mit einem internen Fehler scheitert, wenn das App-Bundle neben der ausführbaren Datei einen Ordner namens `payload` enthält, egal in welcher Schreibweise, weil die Verarbeitung diesen Ordner für die Struktur des Archivs selbst hält. Ihre Lösung ist dieselbe, die ich gefunden hatte: den Ordner umbenennen (vorgeschlagen haben sie etwa `web-assets`), alles in der App anpassen, was den alten Namen verwendet, und einen neuen Build hochladen. Details unter [Apples Antwort](#apples-antwort).

Dieser Post hat zwei Teile. Erstens die Reihenfolge, an die ich mich beim nächsten Mal halten würde, wenn ein Build in Processing hängt, damit du nicht wie ich zehn Tage verlierst. Zweitens die Debugging-Geschichte: wie eine Minimal-App und ein Bisect ein Problem aus einem einzigen Wort gefunden haben, das sonst niemand sehen konnte. IDs und Keys sind Platzhalter.

![Was zu tun ist, wenn ein TestFlight-Build in Processing hängt, der Reihe nach: App prüfen, 24 Stunden warten, Apple Developer Support kontaktieren, in den Developer Forums posten, Feedback Assistant nutzen, dann mit einer Minimal-App bisecten](https://cdn.prosamik.com/blogs/app-store-connect-build-stuck-processing/todo-order-20261211b.webp)

## Die kurze Antwort

1. **Geh davon aus, dass es an deiner App liegen kann.** Schau, was sich seit dem letzten Build geändert hat, der durchgelaufen ist: neue Ressourcen, neue Pakete, neue Signing-Skripte. Wenn dein Bundle die Ursache ist, kann Apple es dir nicht sagen, und du musst es selbst finden.
2. **Warte 24 Stunden.** Processing dauert meist Minuten, manchmal Stunden. Apples Seite [Upload builds](https://developer.apple.com/help/app-store-connect/manage-builds/upload-builds) sagt, dass ein Build verarbeitet sein muss, bevor er in App Store Connect auftaucht, und dass du eine E-Mail bekommst, wenn er fertig ist. Keine E-Mail nach einem ganzen Tag heißt: Da stimmt etwas nicht.
3. **Kontaktiere den Apple Developer Support** über die [Contact-Us-Seite](https://developer.apple.com/contact/), unter Distribution, dann TestFlight. Vorlage weiter unten.
4. **Poste in den Apple Developer Forums**, damit andere mit demselben Problem es finden.
5. **Reich einen Bericht im Feedback Assistant** für App Store Connect ein.
6. **Bisecte selbst.** Lade eine Minimal-App mit einem Screen hoch, mit derselben Bundle-ID und demselben Signing. Wenn sie verarbeitet wird, füg die Hälfte deiner echten App wieder hinzu, lade hoch und wiederhole das, bis ein Build hängen bleibt.

Bei mir: eine Ordnerreferenz namens `payload` auf oberster Ebene der `.app`. Jede `.ipa` hat bereits einen `Payload/`-Ordner auf oberster Ebene, in dem die App liegt. Apple hat inzwischen bestätigt, dass ein Ordner namens `payload` (egal in welcher Schreibweise) neben der ausführbaren Datei der App die Verarbeitung scheitern lässt. Benenn ihn um und pass die Verweise an.

## Womit ich das getestet habe

| Punkt | Wert |
|---|---|
| Apps | Zwei iOS-Apps in einem Account: Viral Captions by Subclip und der KI-Videoeditor, der jetzt Studio App heißt |
| Xcode | 27.2, Builds im Terminal mit `xcodebuild` |
| Projekt | Mit XcodeGen aus einer `project.yml` generiert |
| Upload-Tools | Xcode Organizer, `xcodebuild -exportArchive`, Transporter und `altool` (alle verhielten sich gleich) |
| Prüfungen | App Store Connect API mit einem API-Key (`.p8`) |
| Platzhalter | `<app-id>`, `<key-id>`, `<issuer-id>`, `<delivery-uuid>`, `<upload-id>`, `app.example.myapp` |

## Was passiert ist, Tag für Tag

Um den 30. November und 1. Dezember 2026 habe ich beide Apps auf einen gemeinsamen Offline-Web-Renderer umgebaut (das Setup steht in [einen Offline-Web-Renderer für eine iOS-App mit WKWebView bauen](/blogs/offline-web-renderer-ios-app-wkwebview)). Dadurch kamen zwei Ordnerreferenzen dazu, die als Ressourcen in die `.app` kopiert werden:

- `web`: der gebaute Renderer, etwa 47 MB und rund 2.000 JS-Dateien.
- `payload`: etwa 1,6 MB, 35 Dateien. Ein leeres Projekt, Untertitel-Presets, GSAP, eine HyperFrames-Runtime, ein Font-Stylesheet und die Schriftdateien.

Der Swift-Code hat ihn so gefunden:

```swift
let root = Bundle.main.url(forResource: "payload", withExtension: nil)
```

Ab dem 1. Dezember blieb jeder Upload beider Apps in Processing. Für immer.

| Datum | Was ich gemacht habe | Ergebnis |
|---|---|---|
| Ab 1. Dez. | Neue Builds beider Apps hochgeladen, mit neuen Versionen und neuen Build-Nummern | "UPLOAD SUCCEEDED", `altool`-Validierung bestanden, Build hängt in Processing |
| 2., 4. und 6. Dez. | Drei E-Mail-Runden mit dem Apple Developer Support in einem Distribution-/TestFlight-Fall | Keine Lösung |
| 6. Dez. | Forenpost: "Builds stuck in Processing since Dec 1, 2026 on all apps (Xcode, Transporter and altool)" | 25 Aufrufe, 0 Antworten |
| 7. Dez. | Feedback Assistant: "All App Store Connect builds stuck in Processing for 6 days" | Geschlossen: "Unable to diagnose with current information" |
| 10. Dez. | Neue Bundle-ID und ein komplett neuer App-Eintrag in App Store Connect | Hängt weiter |
| 11. Dez. | Bisect mit einer Minimal-App | An einem Abend gefunden |

Ein paar Details, durch die es nach Apples Problem aussah und nicht nach meinem:

- Die App Store Connect API zeigte den Upload unter `buildUploads` im Status `PROCESSING`, und der Build tauchte nie unter `/v1/builds` auf.
- Einen hängenden Upload zu löschen lieferte `409 STATE_ERROR.INVALID_STATE`.
- Dieselbe App, Viral Captions, hatte im Juli 2026 ganz normal Builds verarbeitet.
- Alle Upload-Tools verhielten sich gleich, also lag es nicht an Xcode.

Das stimmt alles, und nichts davon hieß "es liegt nicht an deiner App". Die Juli-Builds hatten die neuen Ordner noch nicht. Diesem Hinweis hätte ich am ersten Tag nachgehen sollen.

## Schritt 0: Geh davon aus, dass es an deiner App liegen kann

Diesen Schritt habe ich übersprungen. Ich sah "hängt bei allen Apps, mit allen Tools" und entschied, dass App Store Connect kaputt ist. War es nicht. Beide Apps hatten am selben Tag dieselbe Änderung bekommen, also sind natürlich beide kaputtgegangen.

Bevor du irgendwem schreibst, beantworte diese Fragen:

- Wann ging der letzte Build hoch, der verarbeitet wurde? Was hat sich seitdem im Projekt geändert?
- Hast du Ressourcen, Ordnerreferenzen, ein Bundle, ein Framework, ein Swift-Paket oder eine App-Extension hinzugefügt?
- Hast du das Signing, ein Build-Phase-Skript oder die Export-Optionen geändert?
- Schlagen alle deine Apps fehl oder nur die mit der gemeinsamen Änderung? Eine gesunde App im selben Account schließt Probleme auf Account-Ebene aus.

Wenn die hängenden Builds eine Änderung gemeinsam haben, behalte sie bei den nächsten Schritten im Kopf. Vielleicht landest du trotzdem bei Schritt 5, aber dann weißt du, wo du suchen musst.

## Schritt 1: 24 Stunden warten

Processing dauert normalerweise Minuten. An dem Tag, an dem ich das Problem gelöst habe, brauchten kleine Builds zwischen 3 und 15 Minuten. Apple hat aber auch langsame Tage, also gib dem Ganzen einen vollen Tag, bevor du es meldest. Apples Seite [Upload builds](https://developer.apple.com/help/app-store-connect/manage-builds/upload-builds) verspricht keine Zeit: Sie sagt, dass der Build verarbeitet sein muss, bevor er in App Store Connect auftaucht, und dass du eine E-Mail bekommst, wenn die Verarbeitung abgeschlossen ist. Wenn ein Tag ohne E-Mail und ohne Build vergeht, hör auf zu warten.

Prüf in der Zwischenzeit, ob der Upload wirklich angekommen ist. Neuere Versionen von `altool` geben nach dem Upload eine Delivery-UUID aus und können deren Status abfragen:

```bash
xcrun altool --upload-app -f App.ipa -t ios --apple-id <app-id> \
  --api-key <key-id> --api-issuer <issuer-id>

xcrun altool --build-status --delivery-id <delivery-uuid> \
  --api-key <key-id> --api-issuer <issuer-id>
```

`--apple-id` ist hier die numerische Apple ID der App aus App Store Connect, nicht dein Login. Der API-Key kommt nach `~/.appstoreconnect/private_keys/AuthKey_<key-id>.p8`, wo `altool` ihn findet.

## Schritt 2: Apple Developer Support kontaktieren

Geh auf Apples [Contact-Us-Seite](https://developer.apple.com/contact/) (du meldest dich mit deiner Developer-Apple-ID an), wähl **Distribution**, dann **TestFlight**, und entscheide dich für E-Mail. Gib ihnen alles gleich am Anfang, damit schon die erste Antwort etwas bringt. Das hier kommt dem nahe, was ich geschickt habe, mit Platzhaltern. Ich lasse es auf Englisch, weil der Apple Developer Support auf Englisch antwortet:

```text
Subject: Builds stuck in Processing since <date> (<app name>, Apple ID <app-id>)

Hello,

Since <date>, every build I upload for <app name> (Apple ID <app-id>, bundle ID
<bundle-id>) stays in Processing in App Store Connect. The oldest has been there
<n> days.

- Upload succeeds every time ("UPLOAD SUCCEEDED"), with Xcode, Transporter and altool.
- No error, no warning and no email from App Store Connect.
- The App Store Connect API shows the buildUploads in state PROCESSING. The build
  never appears under /v1/builds.
- Deleting a stuck upload returns 409 STATE_ERROR.INVALID_STATE.
- Last build that processed normally: <version> (<build>) on <date>.
- What changed since then: <your list>.

Stuck uploads (version, build number, upload time, delivery UUID):
- <version> (<build>), <time>, <delivery-uuid>
- <version> (<build>), <time>, <delivery-uuid>

Could you check why processing doesn't finish, and whether anything in the
binary is blocking it?

Thanks,
<name>
<team ID>
```

![Apple-Developer-Support-Fall zu einem TestFlight-Build, der in Processing hängt, mit drei Support-E-Mails am 2., 4. und 6. Dezember 2026 und ohne Lösung](https://cdn.prosamik.com/blogs/app-store-connect-build-stuck-processing/support-case-20261211.webp)

Drei E-Mail-Runden, keine Lösung. Ich nehme es ihnen nicht groß übel: Von außen sah mein Upload in Ordnung aus.

## Schritt 3: In den Developer Forums posten

Poste in [App Store Distribution & Marketing, App Store Connect](https://developer.apple.com/forums/topics/app-store-distribution-and-marketing/app-store-distribution-and-marketing-app-store-connect) in den [Apple Developer Forums](https://developer.apple.com/forums/). Schreib, was passiert, was du versucht hast und was die API zeigt. Das Forum ist öffentlich, also lass App-IDs weg, die du nicht im Index sehen willst.

![Post in den Apple Developer Forums über App-Store-Connect-Builds, die seit dem 1. Dezember 2026 in Processing hängen, mit 25 Aufrufen und keiner Antwort](https://cdn.prosamik.com/blogs/app-store-connect-build-stuck-processing/forum-post-20261211.webp)

25 Aufrufe, 0 Antworten. Lohnt sich trotzdem: Hätte es diesen Post damals schon gegeben, hätte die nächste Person ihn gefunden.

## Schritt 4: Einen Bericht im Feedback Assistant einreichen

Öffne den [Feedback Assistant](https://feedbackassistant.apple.com/) (Apple erklärt ihn auf seiner [Bug-Reporting-Seite](https://developer.apple.com/bug-reporting/)), wähl **App Store Connect** und **Incorrect/Unexpected Behavior**. Gib den App-Namen, die Apple ID, die Nummern der hängenden Builds und die Delivery-UUIDs an.

![Feedback-Assistant-Bericht zu App-Store-Connect-Builds, die in Processing hängen, von Apple geschlossen mit "Unable to diagnose with current information"](https://cdn.prosamik.com/blogs/app-store-connect-build-stuck-processing/feedback-report-20261211.webp)

"Recent Similar Reports: None" war die ehrliche Antwort. Niemand sonst hatte meinen Bug, weil mein Bug in meiner App steckte.

## Der Umweg: eine neue Bundle-ID

An Tag zehn habe ich eine ganz neue Bundle-ID und einen ganz neuen App-Eintrag in App Store Connect angelegt und dieselbe App dorthin hochgeladen. Hängt.

Dieser Test sagt dir nur eins: Das Problem hängt nicht am alten App-Eintrag. Wenn das Problem in deinem Binary steckt, trägt eine neue Bundle-ID dasselbe Binary nur an einen neuen Ort. Spar dir das, außer du hast einen Grund, den Eintrag selbst zu verdächtigen.

## Schritt 5: Selbst debuggen

Das hat es am 11. Dezember gefunden. So würde ich wieder vorgehen.

### Prüfen, ob der Upload wirklich angekommen ist

Schließ zuerst den Upload als Ursache aus. Die App Store Connect API listet die Dateien jedes Uploads auf:

```text
GET /v1/apps/{app-id}/buildUploads                 # state: PROCESSING or COMPLETE
GET /v1/buildUploads/{upload-id}/buildUploadFiles  # assetDeliveryState per file
GET /v1/builds?filter[app]={app-id}                # the build only appears after processing
```

Jede Datei meiner hängenden Uploads (die `.ipa`, ein `DTAppAnalyzerExtractorOutput`-Zip und ein XML mit der Asset-Beschreibung) zeigte `assetDeliveryState` `COMPLETE`, also dieselben Dateien wie bei einer gesunden App. Die Dateien kamen also bei Apple an. Das Hängen passierte später, in der Verarbeitung.

Ein kleines Python-Skript fragt das für dich regelmäßig ab. Es braucht `pip install pyjwt cryptography`:

```python
import time, jwt, requests

KEY_ID, ISSUER, APP_ID = "<key-id>", "<issuer-id>", "<app-id>"
KEY = open("<path-to>/AuthKey_<key-id>.p8").read()

def token():
    now = int(time.time())
    return jwt.encode({"iss": ISSUER, "iat": now, "exp": now + 1200, "aud": "appstoreconnect-v1"},
                      KEY, algorithm="ES256", headers={"kid": KEY_ID})

def get(path):
    r = requests.get("https://api.appstoreconnect.apple.com" + path,
                     headers={"Authorization": f"Bearer {token()}"})
    r.raise_for_status()
    return r.json()

while True:
    for u in get(f"/v1/apps/{APP_ID}/buildUploads?limit=5")["data"]:
        a = u["attributes"]
        print(a.get("cfBundleShortVersionString"), a.get("cfBundleVersion"), a.get("state"))
    time.sleep(60)
```

Ein Build, der fertig wird, springt auf `COMPLETE` und taucht in `/v1/builds` mit `processingState` `VALID` auf. Mehr zu API, Keys und Tokens in [App Store Connect mit der API automatisieren](/blogs/launch-ios-app-app-store-connect-api-agent).

### Eine gesunde App als Kontrolle nutzen

Andere Apps im selben Account, ohne Swift-Pakete und ohne diese Ordner, wurden am selben Tag in etwa 4 Minuten verarbeitet. Damit sind Account, Verträge, Zertifikate und ein Ausfall bei Apple auf einen Schlag ausgeschlossen. Wenn du nur eine App hast, erfüllt die Minimal-App weiter unten denselben Zweck.

### Was ich behoben habe, das nicht die Ursache war

**Signing der Bundles von Swift-Paketen.** Ich habe festgestellt, dass die Resource-Bundles von vier Swift-Paketen (RevenueCat, PostHog, ZIPFoundation und PLCrashReporter) im App-Store-Build mit dem Zertifikat **Apple Development** signiert waren. Ein Post-Build-Skript hat sie beim Archivieren mit der Development-Identität signiert, und der Export-Schritt hat sie nie neu signiert. Ich habe Release so umgestellt, dass von Anfang an mit Apple Distribution signiert wird:

```yaml
    settings:
      configs:
        Release:
          CODE_SIGN_STYLE: Manual
          CODE_SIGN_IDENTITY: Apple Distribution
          PROVISIONING_PROFILE_SPECIFIER: <profile-name>
```

Das zu beheben hat sich gelohnt. Die Builds hingen trotzdem. Als ich das Skript ganz entfernt habe, schlug der Upload sofort mit `ITMS-90035` fehl, "Code object is not signed at all". Diese Bundles müssen also signiert sein, nur eben mit der richtigen Identität.

**Dinge einzeln entfernen.** PostHog entfernt: hängt weiter. Den `web`-Ordner entfernt: hängt weiter. Vier kommerzielle Schriften aus `payload` entfernt: hängt weiter. Stück für Stück raten ist langsam, wenn jeder Test einen Upload und eine Wartezeit kostet. Zeit für eine richtige Methode.

### Mit einer Minimal-App bisecten

Die Methode: Bau eine winzige SwiftUI-App mit einem Screen, mit **derselben Bundle-ID und demselben Signing**. Lad sie hoch. Wird sie verarbeitet, sind Account und App-Eintrag in Ordnung. Dann füg die Hälfte deiner echten App wieder hinzu, lade hoch und schau, welche Hälfte hängen bleibt. Teil weiter auf.

Mit XcodeGen ist die Minimal-App ein paar Zeilen lang. Nimm Ordner in `sources` rein oder raus und generier neu:

```yaml
name: MinimalProbe
options:
  bundleIdPrefix: app.example
  deploymentTarget:
    iOS: "18.0"
targets:
  MinimalProbe:
    type: application
    platform: iOS
    sources:
      - path: Sources                 # one ContentView with a Text
      - path: Resources/payload       # the folder under test
        type: folder
        buildPhase: resources
    info:
      path: Info.plist
      properties:
        CFBundleDisplayName: Probe
        UILaunchScreen: {}
        ITSAppUsesNonExemptEncryption: false
    settings:
      base:
        PRODUCT_BUNDLE_IDENTIFIER: app.example.myapp   # the real app's bundle ID
        DEVELOPMENT_TEAM: <team-id>
        CURRENT_PROJECT_VERSION: "1000"                 # a new, higher build number each upload
        MARKETING_VERSION: "1.0"
```

Wenn du XcodeGen noch nicht benutzt hast: [XcodeGen mit einem KI-Coding-Agent nutzen](/blogs/xcodegen-ai-coding-agent-project-yml) erklärt `project.yml`, Ordnerreferenzen und Signing im Terminal.

Hier jeder Test-Build von diesem Abend:

| Test-Build | Ergebnis |
|---|---|
| Minimal-App, ein Screen | Verarbeitet (etwa 15 Min. an dem Abend; über den Tag zwischen 3 und 15 Min.) |
| Minimal, ohne Sign in with Apple | Verarbeitet |
| Minimal + alle Swift-Pakete + das Signing-Skript | Verarbeitet (etwa 7 Min.) |
| Minimal + Info.plist-Keys, Privacy Manifest, Asset Catalog | Verarbeitet (etwa 11 Min.) |
| Minimal + alle echten Ressourcen (web, payload, plist, assets) | **Hängt** |
| Minimal + nur der `web`-Ordner | Verarbeitet |
| Minimal + nur der `payload`-Ordner | **Hängt** |
| Minimal + nur die Schriften aus payload | **Hängt** |
| Minimal + payload ohne Schriften | **Hängt** |
| Minimal + kompletter payload-Inhalt, Ordner in `bundle-data` umbenannt | In etwa 4 Min. verarbeitet |
| Minimal + ein Ordner namens `payload` mit einer Textdatei | **Hängt** |

Ich habe außerdem einen Minimal-Build unter der App Viral Captions hochgeladen. Er war in etwa 3 Minuten verarbeitet, also war auch dieser App-Eintrag gesund.

![Bisect-Baum der TestFlight-Test-Builds: Pakete, Info.plist und der web-Ordner wurden verarbeitet, während jeder Build mit einem Ordner namens payload in Processing hängen blieb](https://cdn.prosamik.com/blogs/app-store-connect-build-stuck-processing/bisect-tree-20261211.webp)

Die beiden "payload"-Splits sind die spannenden Zeilen. Die Schriften allein hingen, und alles außer den Schriften hing auch. Wenn beide Hälften von etwas fehlschlagen, liegt das Problem meist in dem, was die Hälften gemeinsam haben, nicht in ihrem Inhalt. Hier war es der Ordnername. Die letzten beiden Tests bestätigen das von beiden Seiten: Dieselben 35 Dateien unter einem anderen Namen wurden verarbeitet, und eine einzige Textdatei unter dem Namen `payload` blieb hängen.

## Warum ein Ordner namens payload

Eine `.ipa` ist ein Zip. Darin liegt auf oberster Ebene ein Ordner namens `Payload/`, der deine `.app` enthält. Meine Ordnerreferenz hat einen zweiten Ordner mit demselben Namen (kleingeschrieben) direkt in die App gelegt:

```text
App.ipa
  Payload/
    App.app/
      payload/        <- mine
      web/
      ...
```

![Eine .ipa enthält Payload/App.app, daher bleibt ein Ordner namens payload in der App in Processing hängen, während dieselben Dateien, umbenannt in bundle-data, in Minuten verarbeitet werden](https://cdn.prosamik.com/blogs/app-store-connect-build-stuck-processing/ipa-payload-clash-20261211.webp)

Anfangs war das nur meine Schlussfolgerung aus dem Bisect. Inzwischen hat Apple es bestätigt.

### Apples Antwort

Ein paar Tage nach dem Fix hat mir Apples App-Store-Team wegen der hängenden Builds gemailt. Der technische Teil im Wortlaut:

> Each app bundle contains a folder of web assets named "payload" next to the executable. Our processing fails on a folder with that name in any capitalization, because it mistakes the folder for an archive layout.
>
> Please rename the folder in both apps, e.g. to web-assets. You also need to update anything in the app that refers to the old name. You can then upload new builds.

Was das in der Praxis heißt:

- **Das Problem ist der Name, nicht der Inhalt.** Das passt zum Bisect: Eine einzige Textdatei in einem Ordner namens `payload` blieb hängen, und alle 35 Dateien unter einem anderen Namen liefen durch.
- **Die Schreibweise spielt keine Rolle.** `payload`, `Payload` und `PAYLOAD` neben deiner ausführbaren Datei lösen es alle aus, also reicht es nicht, nur Groß- und Kleinschreibung zu ändern.
- **Es scheitert in Apples Pipeline.** Der Build bleibt in Processing; die Upload-Tools melden Erfolg, und du bekommst keine Fehler-Mail. Deshalb hat bei mir nichts auf ein Problem hingedeutet.
- **Umbenennen ist der ganze Fix.** Nimm einen beliebigen anderen Namen und pass den Code an, der den Ordner über seinen Namen sucht.

## Die Lösung

Benenn den Ordner um und pass die Zugriffe an. In `project.yml`:

```yaml
    sources:
      - path: Resources/bundle-data     # was Resources/payload
        type: folder
        buildPhase: resources
```

In Swift:

```swift
let root = Bundle.main.url(forResource: "bundle-data", withExtension: nil)
let presets = Bundle.main.url(forResource: "bundle-data/caption-presets", withExtension: "json")
```

Dann `xcodegen generate`, archivieren, exportieren und hochladen wie immer. Ich habe beide echten Apps mit dem neuen Namen neu gebaut und hochgeladen. Der Videoeditor, also die komplette App mit allen Paketen, dem Web-Renderer und allen Schriften, war nach zehn Tagen Stillstand in etwa 2 Minuten vom Upload zu einem gültigen TestFlight-Build durch.

Um einen Build vor dem Upload zu prüfen, lass dir die oberste Ebene deiner App anzeigen:

```bash
unzip -l App.ipa | awk '{print $4}' | grep -E '^Payload/[^/]+\.app/[^/]+/?$' | sort -u
```

Wenn du `Payload/App.app/payload/` siehst (oder irgendeinen Namen, der nach einem Packaging-Ordner aussieht), benenn ihn um.

## Was die Verarbeitung sonst noch blockieren kann

Meine Ursache war ungewöhnlich. Die folgenden werden häufiger gemeldet, also prüf sie auch. Sieh sie als Dinge, die du dir anschauen solltest, nicht als Garantien:

- **Offene Verträge.** Öffne Business in App Store Connect und akzeptiere neue Paid-Apps- oder Programmverträge. Das muss dein Account Holder machen.
- **Build-Nummer wiederverwendet oder niedriger** als eine, die für dieselbe Version schon hochgeladen wurde.
- **Fehlende Export Compliance.** Setz `ITSAppUsesNonExemptEncryption` in der Info.plist, sonst wartet der Build in App Store Connect auf eine Antwort (das erscheint als "Missing Compliance", nicht als Processing).
- **Falsche Signing-Identität** bei verschachteltem Code: Frameworks, Extensions oder Paket-Bundles, die für Development signiert sind.
- **Seltsames im Bundle:** Symlinks, sehr viele Dateien, Dateinamen mit ungewöhnlichen Zeichen oder Ordnernamen, die mit Packaging-Namen kollidieren, so wie meiner.
- **App-Extensions oder Watch-Apps**, deren Bundle-IDs oder Versionen nicht zur Haupt-App passen.
- **Ein Ausfall bei Apple.** Schau auf Apples System-Status-Seite nach App Store Connect und TestFlight.
- **Gar nichts.** Es gibt volle Tage. Genau dafür sind die 24 Stunden Wartezeit da.

## Bonus-Lektion: TestFlight ersetzt deine Dev-Installation

Eine Überraschung beim Bisect: Einige Test-Builds wurden per TestFlight auf meinem iPhone installiert und haben den Dev-Build ersetzt, den ich aus Xcode installiert hatte. Ein TestFlight-Build mit höherer Build-Nummer gewinnt gegen deine lokale Installation mit derselben Bundle-ID. Wenn du Test-Builds unter der echten Bundle-ID hochlädst, gib deinen lokalen Dev-Builds eine Build-Nummer, die mindestens so hoch ist wie der letzte Test-Build, oder schalte in TestFlight die automatischen Updates für diese App aus. Wie du Tester einrichtest, steht in [TestFlight zum Testen von iOS-Apps nutzen](/blogs/how-to-use-testflight-for-ios-app-testing).

## Was zuerst schiefging

| Was ich gemacht habe | Warum es nicht geholfen hat |
|---|---|
| Angenommen, App Store Connect sei kaputt, weil zwei Apps fehlschlugen | Beide Apps hatten denselben neuen Ordner |
| Auf Support, Forum und Feedback Assistant gewartet | Von außen sah der Upload gut aus; niemand sonst hatte den Bug |
| Neue Bundle-ID und neuen App-Eintrag angelegt | Das Problem steckte im Binary, und das kam mit |
| Teile einzeln entfernt (PostHog, web-Ordner, Schriften) | Langsam, und der Name blieb jedes Mal gleich |
| Das Signing-Skript für die Pakete entfernt | Upload schlug mit `ITMS-90035` fehl, diese Bundles müssen signiert sein |

## Fehlerbehebung

| Symptom | Wahrscheinliche Ursache | Was du tun kannst |
|---|---|---|
| "UPLOAD SUCCEEDED", aber nach Stunden kein Build in TestFlight | Wird noch verarbeitet oder hängt | Status von `buildUploads` prüfen und einen ganzen Tag warten |
| `buildUploads` bleibt auf `PROCESSING`, Dateien sind `COMPLETE` | Zugestellt, aber die Verarbeitung hängt | Mit einer Minimal-App unter derselben Bundle-ID bisecten |
| Löschen liefert `409 STATE_ERROR.INVALID_STATE` | Ein Upload lässt sich mitten in der Verarbeitung nicht abbrechen | Liegen lassen, neue Build-Nummer hochladen |
| Alle Apps im Account hängen | Verträge, Ausfall oder eine Änderung, die alle Apps teilen | Business und System Status prüfen, dann schauen, was sich geändert hat |
| Nur Apps mit einer neuen Änderung hängen | Etwas im Binary | Diese Änderung bisecten |
| `ITMS-90035` "Code object is not signed at all" | Verschachtelte Bundles nicht signiert | Signieren, für App-Store-Builds mit Apple Distribution |
| Eine neue Bundle-ID hängt auch | Das Problem reist mit dem Binary | Keine Einträge mehr wechseln, mit dem Bisect anfangen |
| Ein TestFlight-Build hat deine Dev-Installation ersetzt | Höhere Build-Nummer aus TestFlight | Lokale Build-Nummer erhöhen |

## Sicherheit

- **Halt den `.p8`-Key aus dem Repo und aus dem Chat raus.** Gib Skripten den Pfad; nimm `*.p8` in die `.gitignore` auf.
- **Verpixel IDs, bevor du postest.** Fall-IDs, Feedback-Nummern und App-IDs müssen nicht öffentlich sein. Ich habe meine in den Screenshots oben unkenntlich gemacht.
- **Test-Builds sind echte Builds.** Eine Minimal-App, die unter deiner echten Bundle-ID hochgeladen wurde, kann zu TestFlight hinzugefügt werden. Füg keine Tester hinzu und reich sie nicht zum Review ein.
- **Liefer keine Debug-Identitäten aus.** Prüf, welches Zertifikat jedes verschachtelte Bundle in deinem App-Store-Build signiert hat: `codesign -dvv` auf jedes `.bundle` und `.framework`.

## Wenn du dafür einen KI-Agenten nutzt

Der Bisect ist ein guter Job für einen Agenten, weil er langweilig und exakt ist:

- Gib ihm die minimale `project.yml`, die Liste der Dinge, die wieder rein sollen, und eine Regel: eine Änderung pro Upload, jedes Mal eine neue Build-Nummer.
- Lass ihn mit `altool` und den API-Key-Flags hochladen und danach `buildUploads` mit dem Skript von oben abfragen.
- Lass ihn die Ergebnistabelle nach jedem Build aktualisieren, im selben Format wie meine.
- Sag ihm, dass er anhalten und berichten soll, sobald beide Hälften fehlschlagen, denn dann musst du dir anschauen, was sie gemeinsam haben.
- Leg den Key-Pfad in eine Umgebungsvariable, damit er den Key nie ausgibt.

## Teste es mit einem Agenten

```text
My App Store Connect builds are stuck in Processing. In this repo:
1) List what changed in the Xcode project, resources and signing since the git
   tag <last-good-tag>. 2) Archive and export the app, then list the top level of
   the .app inside the .ipa with unzip -l, and flag any folder whose name matches
   an .ipa packaging folder (Payload, payload, Symbols, SwiftSupport).
3) Run codesign -dvv on every .bundle and .framework inside the .app and report
   which certificate signed each one. 4) Don't upload anything. Report each step
   as OK or the exact problem.
```

## Häufige Fragen

### Wie lange sollte das Processing in App Store Connect dauern?

Meist ein paar Minuten. Meine kleinen Test-Builds brauchten am selben Tag 3 bis 15 Minuten. Apple nennt keine Obergrenze; die Seite [Upload builds](https://developer.apple.com/help/app-store-connect/manage-builds/upload-builds) sagt nur, dass du eine E-Mail bekommst, wenn die Verarbeitung abgeschlossen ist. Nach einem ganzen Tag ohne E-Mail solltest du den Build als hängend betrachten.

### Warum meldet mein Build einen erfolgreichen Upload, erscheint aber nie in TestFlight?

Upload und Verarbeitung sind getrennte Schritte. "Upload succeeded" heißt nur, dass Apple die Dateien bekommen hat. Prüf `GET /v1/apps/{id}/buildUploads`: Bleibt der Status auf `PROCESSING`, sind die Dateien angekommen und die Verarbeitung ist nicht fertig. Der Build erscheint erst nach der Verarbeitung in `/v1/builds`.

### Kann ich einen Build, der in Processing hängt, abbrechen oder löschen?

Nicht, dass ich wüsste. Einen hängenden Upload über die API zu löschen lieferte `409 STATE_ERROR.INVALID_STATE`. Lad stattdessen einen neuen Build mit höherer Build-Nummer hoch.

### Hilft eine neue Bundle-ID bei einem Build, der in Processing hängt?

Nur wenn der App-Eintrag das Problem ist. Steckt das Problem in deinem Binary, bekommt die neue Bundle-ID denselben hängenden Build. Bei mir war es so.

### Kann ein Ordnername wirklich die Verarbeitung in App Store Connect blockieren?

Ja, und Apple hat es bestätigt. Ein Ordner namens `payload`, egal in welcher Schreibweise, neben der ausführbaren Datei der App lässt die Verarbeitung scheitern, weil Apples Verarbeitung ihn für die Struktur des Archivs hält. Bei mir blieb jeder Build hängen, sogar mit nur einer Textdatei darin, und dieselben Dateien unter `bundle-data` waren in etwa 4 Minuten verarbeitet.

### Findet der Apple Developer Support die Ursache für mich?

Irgendwann vielleicht. In den zehn Tagen konnte der Support die Ursache nicht benennen, und Feedback Assistant hat meinen Bericht als nicht diagnostizierbar geschlossen. Ein paar Tage, nachdem ich es selbst behoben hatte, hat mir Apples App-Store-Team die genaue Ursache gemailt. Kontaktier sie also, aber fang parallel mit dem Bisect an; dein eigener Bisect kann schneller sein als die Antwort.

## Nächste Schritte

Wenn dein Build gerade hängt, mach Schritt 0 heute, nicht an Tag zehn. Um Uploads und Statusabfragen zu skripten, lies [App Store Connect mit der API automatisieren](/blogs/launch-ios-app-app-store-connect-api-agent); für die Minimal-App [XcodeGen mit einem KI-Coding-Agent nutzen](/blogs/xcodegen-ai-coding-agent-project-yml); und sobald die Builds wieder durchlaufen, [TestFlight zum Testen von iOS-Apps nutzen](/blogs/how-to-use-testflight-for-ios-app-testing). Der Ordner, mit dem das alles anfing, gehört zum Offline-Renderer hinter den iPhone-Apps von [Subclip](subclip:inline-asc-processing).
