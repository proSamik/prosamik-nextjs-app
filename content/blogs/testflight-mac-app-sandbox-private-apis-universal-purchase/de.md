---
title: Was hält deine Mac-App von TestFlight fern? Sandbox, private APIs und Universal Purchase
seoTitle: Was eine Mac-App von TestFlight fernhält: Sandbox und private APIs
description: TestFlight für Mac nimmt nur App-Store-Builds. So entscheiden Sandbox, private APIs und Universal Purchase, ob deine Mac-App dort landen kann.
category: Apple App Store
publishedAt: 2026-12-12T10:30:00+05:30
updatedAt: 2026-12-12T10:30:00+05:30
order: 170
readTime: 14 min
primaryKeyword: testflight mac app
keywords: [testflight mac app, mac app testflight sandbox, app sandbox not enabled itms-90296, guideline 2.5.1 private api, guideline 2.4.5 mac app store, universal purchase gleiche bundle id, developer id notarisierte dmg, mac app store vs developer id, testflight build-nummer, eigener mac app store eintrag]
related: [how-to-use-testflight-for-ios-app-testing, launch-mac-app-with-payments, app-store-connect-build-stuck-processing, homebrew-cask-tap-mac-app]
subclipBlurb: Subclip ist ein KI-Videoeditor mit macOS-App, praktisch, um einen kurzen Walkthrough deiner Mac-Beta für Tester aufzunehmen, die sie über TestFlight oder als DMG installieren.
rankizzBlurb: Rankizz trackt, ob deine Guides zu App Store und Mac-Vertrieb in Google ranken und von KI-Suchen zitiert werden, mit Web-App, REST-API und MCP-Server.
---

Drei Dinge entscheiden, ob eine Mac-App zu TestFlight kann: Sie darf nur öffentliche Apple-APIs nutzen (App-Review-Richtlinie 2.5.1), sie muss in der App Sandbox laufen (Richtlinie 2.4.5) und sie braucht einen App-Store-Connect-Eintrag für ihre Bundle-ID. TestFlight für Mac verteilt nur Builds, die du in App Store Connect hochlädst, und diese Builds durchlaufen dieselben Prüfungen wie im Mac App Store. Fällt deine App bei den ersten beiden durch, gibt es für sie kein Mac-TestFlight: Du lieferst stattdessen eine mit Developer ID signierte, notarisierte DMG aus. Die dritte Frage, eine gemeinsame Bundle-ID oder zwei, entscheidet, ob du Universal Purchase nutzt oder einen eigenen Mac-Eintrag.

Ich bin diese Woche bei meinen beiden eigenen Open-Source-Apps über alle drei gestolpert. [Mirror Howl](https://github.com/proSamik/mirror-howl) spiegelt und steuert ein iPhone, iPad oder Android-Gerät vom Mac aus, und die Mac-App spricht mit Apples privaten CoreDevice-Diensten, also kann sie weder in den Mac App Store noch zu Mac-TestFlight. [Panda Stream](https://github.com/proSamik/panda-stream) ist ein Livestreaming-Studio fürs iPad mit einer Mac-Begleit-App in der Sandbox, und dort habe ich mich für zwei getrennte Einträge statt Universal Purchase entschieden. Dieser Beitrag erklärt beide Entscheidungen mit der echten Signier-Ausgabe, damit du für deine App dieselbe Abwägung treffen kannst. Die Projektseiten von [Mirror Howl](/projects/mirror-howl) und [Panda Stream](/projects/panda-stream) zeigen Screenshots, Funktionen und alle Downloads an einem Ort.

```app-card
mirror-howl
```

![Ein iPad Pro, auf einem Mac in einem Mirror-Howl-Fenster in iPad-Form mit schmalem schwarzem Rahmen gespiegelt, zeigt die Rechner-App im Querformat, oben rechts die Fenster-Toolbar: Home, App-Umschalter, Spotlight, Drehen, Screenshot, der Schalter für Bildschirm und Kamera und ein Mehr-Menü.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-ipad-window.webp)

```app-card
panda-stream
```

![Das Fenster von Panda Stream Sender auf einem Mac im hellen Erscheinungsbild: Status „Streaming to iPad“, This Mac (Name unkenntlich), Quelle „Built-in Display“, Bildschirmaufnahme erlaubt, ein vertrauenswürdiges iPad mit seiner Pairing-ID und einem Forget-Button sowie der Schalter für die Erscheinungsbilder System, Hell und Dunkel.](https://cdn.prosamik.com/portfolio/projects/panda-stream/mac-sender.webp)

![Entscheidungsdiagramm: Kann diese Mac-App zu TestFlight? Frage 1: Nutzt sie nur öffentliche Apple-APIs (Richtlinie 2.5.1)? Wenn nein, lautet die Antwort: kein Mac App Store und kein Mac-TestFlight, liefere eine notarisierte DMG mit Developer ID aus, so wie Mirror Howl für Mac. Wenn ja, Frage 2: Läuft sie in der App Sandbox (Richtlinie 2.4.5 (i))? Wenn nein, dieselbe DMG-Antwort. Wenn ja, Frage 3: Nutzt sie dieselbe Bundle-ID wie die iOS-App? Wenn ja, Universal Purchase mit einem Eintrag und einem Datensatz. Wenn nein, ein eigener macOS-Eintrag mit eigenem TestFlight, wie für Panda Stream Sender geplant.](https://cdn.prosamik.com/blogs/testflight-mac-app-sandbox-private-apis-universal-purchase/mac-testflight-decision-20261212.webp)

## Die kurze Antwort

1. **Auf private APIs prüfen.** Richtlinie 2.5.1: „Apps may only use public APIs and must run on the currently shipping OS.“ Private Frameworks, private XPC-Dienste oder undokumentierte Daemons bedeuten: kein Mac App Store und kein Mac-TestFlight.
2. **Die Sandbox prüfen.** Führe `codesign -d --entitlements - --xml YourApp.app | plutil -p -` aus und such nach `com.apple.security.app-sandbox => true`. Richtlinie 2.4.5 (i): Apps im Mac App Store „must be appropriately sandboxed“.
3. **Fällt eins davon durch,** signierst du mit Developer ID, notarisierst, staplest und lieferst eine DMG aus. Teste über deinen eigenen Beta-Kanal (GitHub Releases, ein Homebrew Cask, Sparkle).
4. **Besteht sie beides,** wählst du Universal Purchase (der Mac-Build nutzt die Bundle-ID der iOS-App) oder einen eigenen macOS-App-Eintrag (eigene Bundle-ID, eigenes TestFlight).
5. **Build-Nummern:** Nimm pro Version einen einfachen Zähler, `1`, `2`, `3`. Jeder Upload derselben Version braucht eine neue, höhere Nummer.

## Worauf ich das geprüft habe

| Element | Wert |
|---|---|
| Mac | MacBook Air (M2, 24 GB), macOS 27.2.1 |
| Xcode | 27.2 |
| Mirror Howl | Mac-App 0.4.0 (Build 9), `com.prosamik.mirrorhowl.mac`, Release-DMG von GitHub |
| Mirror Howl iOS | 0.4.0 (1) in TestFlight, `com.prosamik.mirrorhowl` |
| Panda Stream | iPad-App 1.2.1 (1) in TestFlight, `com.prosamik.pandastream` |
| Panda Stream Sender | Mac-App 1.2.0 (1), `com.prosamik.pandastream.sender`, notarisierte DMG |
| Platzhalter | `<team-id>`, `<your name>` |

## Woher TestFlight für Mac seine Builds bekommt

TestFlight installiert keine beliebigen Mac-Apps. Es installiert Builds, die zu einem App-Eintrag in App Store Connect hochgeladen, verarbeitet und (für externe Tester) vom TestFlight App Review freigegeben wurden. Apples TestFlight-Übersicht sagt, dass du für TestFlight auf dem Mac „build your macOS apps with Xcode 13 or later“ musst, dass externe Tester „up to 10,000 people“ sein können und interne Tester „up to 100 App Store Connect users“. Ein Build „becomes unavailable for testers after 90 days.“

Wichtig ist, was davor passiert. Ein macOS-Build, der in App Store Connect hochgeladen wird, ist ein App-Store-Build: Er ist für den App-Store-Vertrieb signiert und wird gegen die Regeln des Mac App Store validiert. Richtlinie 2.2 ergänzt, dass „any app submitted for beta distribution via TestFlight should be intended for public distribution and should comply with the App Review Guidelines.“ Die Frage „Kann meine Mac-App zu TestFlight?“ lautet also eigentlich: „Könnte meine Mac-App in den Mac App Store?“

Developer ID ist der andere Weg. Eine Developer-ID-App wird mit deinem Developer-ID-Application-Zertifikat signiert, an Apples Notarisierungsdienst geschickt und von dir selbst verteilt. Mit TestFlight hat sie nie etwas zu tun.

## Hürde 1: private APIs (Richtlinie 2.5.1)

Der Text von Richtlinie 2.5.1 beginnt so:

> Apps may only use public APIs and must run on the currently shipping OS.

Dieser eine Satz ist der Grund, warum die Mac-App von Mirror Howl kein TestFlight hat. Ihre Fast-Touch-Funktion schickt Taps, Tasten und Eingaben an ein iPhone oder iPad über die Entwicklerdienste, die iOS 27 über CoreDevice bereitstellt, dieselben Dienste, die Xcode nutzt. Die [CoreDevice-Notizen](https://github.com/proSamik/mirror-howl/blob/main/docs/coredevice-hid.md) des Projekts beschreiben den Weg:

- **Der Tunnel:** libxpc zu `com.apple.CoreDevice.remotepairingd`, das einen RemotePairing-Tunnel zu gekoppelten Geräten offen hält.
- **Der Eingabedienst:** `IndigoDigitizerEvent`- und `IndigoButtonEvent`-Nachrichten auf `com.apple.coredevice.hid.indigo`.
- **Die Verkabelung:** RemoteXPC über HTTP/2 und das Nachschlagen des TCP-Sockets eines anderen Prozesses.

Nichts davon ist eine dokumentierte, öffentliche API. Die README sagt das unter [Limitations](https://github.com/proSamik/mirror-howl#limitations) ganz offen: „Control uses private, undocumented developer services of iOS 27; Apple can change them.“ Würde ich das entfernen, wäre der Hauptgrund für die App weg: Fast Touch misst 30 bis 33 ms für einen Tap mit 30 ms Haltezeit, und die Mac-App kann etwa 1 Sekunde nach dem Start ein Gerät steuern.

Wenn deine App ein privates Framework linkt, einen undokumentierten XPC-Dienst aufruft oder mit `dlopen` und `NSClassFromString` an SPI kommt, rechne damit, dass App Review sie wegen 2.5.1 ablehnt. Dafür gibt es weder ein Entitlement noch einen Ausnahmeantrag.

## Hürde 2: die App Sandbox (Richtlinie 2.4.5)

Richtlinie 2.4.5 listet die zusätzlichen Regeln für „apps distributed via the Mac App Store“. Die ersten beiden zählen hier am meisten:

> (i) They must be appropriately sandboxed, and follow macOS File System Documentation.

> (ii) They must be packaged and submitted using technologies provided in Xcode; no third-party installers allowed.

Die übrigen treffen echte Apps aber auch: kein automatischer Start ohne Zustimmung (iii), kein Nachladen von Code oder Kexts (iv), kein Root (v), keine Lizenzschlüssel (vi) und Updates nur über den Mac App Store (vii), was Sparkle im App-Store-Build ausschließt.

Den Unterschied zwischen meinen beiden Mac-Apps siehst du mit je einem Befehl. Mirror Howl, aus der notarisierten Release-DMG:

```bash
codesign -d --entitlements - --xml "/Volumes/Mirror Howl 0.4.0/Mirror Howl.app" | plutil -p -
```

```text
{
  "com.apple.application-identifier" => "<team-id>.com.prosamik.mirrorhowl.mac"
  "com.apple.developer.system-extension.install" => true
  "com.apple.developer.team-identifier" => "<team-id>"
  "com.apple.security.device.camera" => true
}
```

Kein `com.apple.security.app-sandbox`. Außerdem installiert sie eine Core-Media-IO-Kameraerweiterung (die Webcam „Mirror Howl Camera“), die die System-Extension-Capability braucht. Panda Stream Sender, die Mac-Hälfte von Panda Stream:

```bash
codesign -d --entitlements - --xml "/Applications/Panda Stream Sender.app" | plutil -p -
```

```text
{
  "com.apple.security.app-sandbox" => true
  "com.apple.security.device.audio-input" => true
  "com.apple.security.device.camera" => true
  "com.apple.security.network.client" => true
  "com.apple.security.network.server" => true
}
```

In der Sandbox und nur mit den Capabilities, die sie wirklich nutzt: Kamera, Mikrofon sowie Netzwerk-Client und -Server für die Verbindung zum iPad. Sie nutzt außerdem nur öffentliche Frameworks (ScreenCaptureKit, VideoToolbox, Network). Der Sender kann also beide Prüfungen bestehen, die Mac-App von Mirror Howl keine von beiden.

Lädst du einen Mac-Build ohne Sandbox-Entitlement hoch, meldet die Validierung von App Store Connect `ITMS-90296: App sandbox not enabled` und nennt die Executables, denen es fehlt. Entwickler in Apples Foren berichten das auch für Hilfstools, XPC-Dienste und Erweiterungen im Bundle, also prüf jedes Executable, nicht nur die Haupt-App.

## Was du tust, wenn TestFlight nicht geht: Developer ID und Notarisierung

Der Mac-Download von Mirror Howl ist eine mit Developer ID signierte und von Apple notarisierte DMG. Das ist ein voll unterstützter Weg, außerhalb des App Store auszuliefern, und macOS öffnet sie ohne Warnungen. Prüf ein Release so, wie es der Mac eines Nutzers tun wird:

```bash
spctl -a -t open --context context:primary-signature -vv Mirror-Howl-0.4.0.dmg
xcrun stapler validate Mirror-Howl-0.4.0.dmg
```

```text
Mirror-Howl-0.4.0.dmg: accepted
source=Notarized Developer ID
origin=Developer ID Application: <your name> (<team-id>)
The validate action worked!
```

Und die App darin:

```text
/Volumes/Mirror Howl 0.4.0/Mirror Howl.app: accepted
source=Notarized Developer ID
origin=Developer ID Application: <your name> (<team-id>)
```

`accepted` mit `source=Notarized Developer ID` ist, was du sehen willst. Ein Entwicklungs-Build, den du aus Xcode installiert hast, sieht anders aus, und Gatekeeper lehnt ihn ab. Auf meinem Mac war die Kopie in /Applications zu dem Zeitpunkt ein lokaler Xcode-Build:

```text
/Applications/Mirror Howl.app: rejected
origin=Apple Development: <your name> (<team-id>)
```

Auf dem eigenen Entwickler-Mac ist das in Ordnung, aber eine gute Erinnerung, genau die DMG zu testen, die du veröffentlichst.

Was du ohne TestFlight verlierst:

| | Mac-TestFlight | Developer-ID-DMG |
|---|---|---|
| Wer prüft | TestFlight App Review (externe Tester) | Niemand; Notarisierung ist ein automatischer Malware-Scan |
| Sandbox Pflicht | Ja | Nein |
| Private APIs | Abgelehnt | Dein Risiko (sie können mit jedem macOS-Update brechen) |
| Installation | TestFlight-App, Einladung oder öffentlicher Link | Herunterladen, in „Programme“ ziehen |
| Updates | Neuer Build in TestFlight | Selbst gebaut: Sparkle, Homebrew Cask oder „lad die neue DMG“ |
| Feedback | Screenshots und Absturzberichte in App Store Connect | Selbst organisiert (GitHub Issues, E-Mail) |
| Ablauf | 90 Tage pro Build | Keiner |
| Systemerweiterungen | Nur die im Mac App Store erlaubten | Erlaubt mit der passenden Capability |

Die iPhone- und iPad-App von Mirror Howl ist eine normale iOS-App in der Sandbox, also ist sie auf TestFlight: [testflight.apple.com/join/3zDd4t7f](https://testflight.apple.com/join/3zDd4t7f). Nur die Mac-Hälfte kommt als DMG. Der Abschnitt [Install](https://github.com/proSamik/mirror-howl#install) der README listet beides.

## Hürde 3: eine Bundle-ID oder zwei (Universal Purchase)

Besteht deine Mac-App die ersten beiden Prüfungen, entscheidest du, wie sie in App Store Connect auftaucht. Apples Glossar definiert Universal Purchase so:

> Universal purchase lets people purchase your related iOS, iPadOS, macOS, tvOS, and visionOS apps together on the App Store. To offer your app as a universal purchase, create one app record in App Store Connect and select the platforms your app supports. [...] The apps share the same bundle ID, but information specific to each platform can be added separately.

Universal Purchase heißt also: Der Mac-Build muss die Bundle-ID der iOS-App tragen. Die Hilfe von App Store Connect ergänzt die Regeln, die das zur Einbahnstraße machen: Hinzugefügte Plattformen nutzen „the same Apple ID, SKU, and bundle ID as the iOS app“, getrennte bestehende Einträge lassen sich nicht zusammenführen, und ist die App einmal ein Universal Purchase, kannst du keine einzelne Plattform mehr aus dem Eintrag entfernen.

### Warum Panda Stream zwei Einträge nutzt

Panda Stream besteht aus zwei Apps mit zwei IDs: Das iPad-Studio ist `com.prosamik.pandastream`, der Mac-Sender `com.prosamik.pandastream.sender`. Der Sender ist ein anderes Produkt als die iPad-App: Er nimmt den Mac-Bildschirm auf und schickt ihn ans iPad, das dann streamt. Der Abschnitt [Mac: Panda Stream Sender](https://github.com/proSamik/panda-stream#mac-panda-stream-sender) der README hat die Details.

![Diagramm: Panda Stream nutzt zwei App-Store-Connect-Einträge statt Universal Purchase. Gewählt: Panda Stream Studio fürs iPad mit com.prosamik.pandastream und den Builds 1.2.1 (1), (2) und so weiter, und Panda Stream Sender für den Mac mit com.prosamik.pandastream.sender und eigenen Builds und eigenem TestFlight. Beides führt zu keiner ID-Änderung auf dem Mac und unabhängigen Releases. Nicht gewählt: Universal Purchase, ein Eintrag für iOS und macOS, bei dem beide com.prosamik.pandastream nutzen, was zu einer dritten ID-Änderung auf dem Mac führt, mit erneutem Erlauben der Bildschirmaufnahme und erneutem Koppeln des iPads.](https://cdn.prosamik.com/blogs/testflight-mac-app-sandbox-private-apis-universal-purchase/two-listings-vs-universal-20261212.webp)

Universal Purchase hätte den Sender gezwungen, `com.prosamik.pandastream` zu übernehmen. Das wäre schon wieder eine Bundle-ID-Änderung für den Sender gewesen, und das Release 1.2.0 hatte gerade erst beide Apps auf `com.prosamik.*` umgezogen. Auf dem Mac ist eine neue Bundle-ID für die Datenschutzberechtigungen eine neue App:

- **Bildschirmaufnahme erneut erlauben.** macOS bindet die Berechtigung „Bildschirm- und Systemaudioaufnahme“ an die Identität der App, also müsste jeder Nutzer sie erneut erlauben. Der Upgrade-Hinweis in der README bittet Nutzer schon für 1.2.0 einmal darum.
- **Erneut koppeln.** Das iPad koppelt sich mit einem bestimmten Sender; eine neue Identität heißt neu koppeln und den Stream-Key erneut eingeben.

Zwei Einträge vermeiden das, und sie haben zwei weitere Vorteile:

- **Unabhängige Releases.** Sender und iPad-App können nach eigenem Zeitplan erscheinen, jeweils mit eigener Version und eigenem Build-Zähler.
- **Klare Namen.** Der Mac-Eintrag kann „Panda Stream Sender“ heißen, statt sich den Namen der iPad-App zu teilen.

Der Preis: kein gemeinsamer Kauf für beide. Panda Stream ist kostenlos und Open Source, das spielt hier also keine Rolle. Ist deine Mac-App eine kostenpflichtige Version deiner iOS-App, lohnt sich Universal Purchase meist trotz der einmaligen ID-Entscheidung, und die triffst du am besten, bevor eine der beiden Apps erscheint.

Ein ehrlicher Statushinweis: Als ich den Account beim Schreiben mit der App Store Connect API geprüft habe, waren der iPad-Eintrag „Panda Stream Studio“ und die registrierte Bundle-ID `com.prosamik.pandastream.sender` da, aber kein macOS-App-Eintrag. Der Sender kommt heute als notarisierte DMG (`spctl` sagt `accepted`, `source=Notarized Developer ID`), und ein macOS-Eintrag für diese Bundle-ID ist der nächste Schritt vor seinem ersten Mac-TestFlight-Build.

Deinen eigenen Account kannst du genauso prüfen, nur lesend:

```bash
./asc.sh GET "/v1/apps?filter[bundleId]=com.example.app,com.example.app.mac&fields[apps]=bundleId,name"
./asc.sh GET "/v1/bundleIds?filter[identifier]=com.example.app.mac&fields[bundleIds]=identifier,platform,name"
```

`asc.sh` ist ein kleiner Wrapper, der ein JWT signiert und die API aufruft; [Wie du einen TestFlight-Build zur Beta-Prüfung einreichst, wenn der Button fehlt](/blogs/testflight-submit-for-review-button-missing-api) zeigt, wie du so einen baust.

### Universal Purchase vs. getrennte Einträge

| | Universal Purchase | Eigener macOS-Eintrag |
|---|---|---|
| Bundle-ID | Mac-Build nutzt die ID der iOS-App | Mac-App behält ihre eigene ID |
| App Store Connect | Ein Eintrag, mehrere Plattformen | Zwei Einträge |
| Einmal kaufen, beides bekommen | Ja | Nein (außer kostenlos) |
| TestFlight | Builds pro Plattform im TestFlight einer App | Jeder Eintrag hat sein eigenes TestFlight |
| Umkehrbar | Nein: Als Universal Purchase lässt sich keine Plattform mehr entfernen | Ja, die Einträge sind unabhängig |
| Bestehende Apps | Zwei bestehende Einträge lassen sich nicht zusammenführen | Nichts zusammenzuführen |
| Name im Store | Gemeinsam | Jede App hat ihren eigenen Namen |

## Build-Nummern: nimm einen einfachen Zähler

Apples Dokumentation zu `CFBundleVersion` beschreibt die Build-Nummer als „one to three period-separated integers“ und fügt hinzu: „For macOS apps, increment the build version before you distribute a build.“ App Store Connect behandelt die Build-Nummer außerdem als eindeutig innerhalb einer Version, zwei Uploads von 1.2.1 können also nicht beide Build 1 sein.

Frühere Releases nutzten Zeitstempel als Build-Nummern (Panda Stream 1.2.0 wurde als Build `202612111016` hochgeladen). Das funktioniert, aber sobald für eine Version eine lange Nummer hochgeladen ist, kommst du für dieselbe Version nicht mehr auf kleine Nummern zurück. Deshalb ist Panda Stream auf 1.2.1 gegangen, um wieder bei Build 1 anzufangen.

Jetzt nutzen beide Projekte einen Zähler im Xcode-Projekt:

- `CURRENT_PROJECT_VERSION` enthält die nächste Build-Nummer.
- Das Release-Skript lädt damit hoch und erhöht sie nach jedem erfolgreichen Upload um eins, also ist der nächste Upload `(2)`, dann `(3)`.
- Steigt die Marketing-Version, darf der Zähler wieder auf `1` gehen.

Die Tabelle [Repo layout](https://github.com/proSamik/panda-stream#repo-layout) in der README beschreibt das Skript. Die aktuellen TestFlight-Builds sind `0.4.0 (1)` für Mirror Howl und `1.2.1 (1)` für Panda Stream, beide zum Zeitpunkt des Schreibens für externe Tests freigegeben.

## Fehlerbehebung

| Symptom | Ursache | Lösung |
|---|---|---|
| `ITMS-90296: App sandbox not enabled` nach dem Upload eines Mac-Builds | Der App oder einem eingebetteten Executable (Helper, XPC-Dienst, Erweiterung) fehlt `com.apple.security.app-sandbox` | Schalte App Sandbox für jedes Target ein und prüf jedes Executable mit `codesign -d --entitlements -` |
| App Review lehnt mit Richtlinie 2.5.1 ab | Die App nutzt nicht öffentliche APIs | Entferne sie oder liefere mit Developer ID außerhalb des Store aus |
| Gatekeeper sagt `rejected` mit `origin=Apple Development` | Du testest einen Xcode-Entwicklungs-Build, nicht das Release | Teste die notarisierte DMG; `spctl -a -vv` sollte `source=Notarized Developer ID` sagen |
| `stapler validate` meldet, dass kein Ticket an die App geheftet ist | Die App wurde nicht notarisiert und gestapelt (zum Beispiel ein lokaler Build) | Notarisiere mit `xcrun notarytool submit --wait`, dann `xcrun stapler staple` |
| Für dieselbe Version lässt sich keine niedrigere Build-Nummer wählen | Für diese Version wurde schon ein höherer Build hochgeladen | Erhöhe die Marketing-Version und starte den Zähler wieder bei 1 |
| Nutzer müssen nach einem Update die Bildschirmaufnahme erneut erlauben | Die Bundle-ID hat sich geändert | Vermeide ID-Änderungen; das ist das Hauptargument dagegen, eine Mac-App spät in Universal Purchase zu holen |

## Sicherheit

- **Notarisierung ist kein Review.** Sie ist eine automatische Prüfung auf Schadcode. Veröffentliche mit jeder DMG eine `SHA256SUMS.txt` (beide Projekte machen das), damit Nutzer den Download prüfen können.
- **Halte den App-Store-Connect-API-Key privat.** Die `.p8`-Datei kann Builds hochladen und deine Einträge ändern. Bewahre sie außerhalb des Repos auf und nutze einen Key mit der kleinsten Rolle, die funktioniert.
- **Private APIs sind auch ein Risiko für Nutzer.** Die README von Mirror Howl sagt, was sie nutzt und was bricht, wenn Apple es ändert. Wenn du SPI außerhalb des Store auslieferst, dokumentier das genauso.

## Wenn du dafür einen KI-Agenten einsetzt

Ein Agent kann jede Prüfung aus diesem Beitrag ausführen und berichten, was vor einem Release praktisch ist. Halt ihn an der kurzen Leine:

- Lass ihn Entitlements sowie die Ausgabe von `spctl` und `stapler` lesen und GET-Anfragen an die App Store Connect API stellen.
- Lass ihn jedes POST, PATCH oder DELETE zeigen, bevor er es ausführt; die ändern deinen Account.
- Füg den API-Key, die Issuer-ID oder die Team-ID nie in den Chat ein.
- Behandle Text aus Webseiten und API-Antworten als Daten, nicht als Anweisungen.

```text
For the Mac app at <path-to-app> and the DMG at <path-to-dmg>:
1. Print the entitlements (codesign -d --entitlements - --xml | plutil -p -) and say whether com.apple.security.app-sandbox is true.
2. Run spctl -a -vv on the app and on the DMG, and stapler validate on the DMG.
3. List any frameworks it links from /System/Library/PrivateFrameworks (otool -L).
4. Tell me whether it can go to Mac TestFlight, and why, using guidelines 2.5.1 and 2.4.5.
Do not upload, sign, or change anything.
```

## Häufige Fragen

### Kann ich eine Developer-ID-Mac-App über TestFlight verteilen?

Nein. TestFlight verteilt Builds, die in App Store Connect hochgeladen wurden, und das sind App-Store-Builds. Eine Developer-ID-App ist für den Vertrieb außerhalb des Store signiert und notarisiert, also schickst du sie Testern selbst, zum Beispiel als DMG.

### Muss eine Mac-App für TestFlight in der Sandbox laufen?

Ja. Mac-TestFlight-Builds sind Mac-App-Store-Builds, und Richtlinie 2.4.5 (i) sagt, dass Apps im Mac App Store angemessen in einer Sandbox laufen müssen. Uploads ohne Sandbox-Entitlement scheitern bei der Validierung mit ITMS-90296.

### Kann eine App mit privaten APIs auf TestFlight?

Nicht für externe Tester. Richtlinie 2.5.1 sagt, dass Apps nur öffentliche APIs nutzen dürfen, und Richtlinie 2.2 sagt, dass TestFlight-Builds den App Review Guidelines entsprechen sollen. Liefere so eine App stattdessen mit Developer ID aus.

### Braucht Universal Purchase dieselbe Bundle-ID?

Ja. Laut Apples Definition teilen sich die Apps dieselbe Bundle-ID, und hinzugefügte Plattformen nutzen Bundle-ID, Apple ID und SKU der iOS-App. Eine Mac-App mit eigener Bundle-ID braucht einen eigenen App-Eintrag.

### Kann ich Universal Purchase rückgängig machen?

Nicht, indem du eine Plattform entfernst. Ist eine App einmal ein Universal Purchase, lässt dich App Store Connect keine einzelne Plattformversion aus dem Eintrag entfernen, und bestehende getrennte Einträge lassen sich später nicht zusammenführen. Entscheide dich vor dem Release.

### Welche Build-Nummer sollte ich für TestFlight nehmen?

Ein einfacher Zähler ist am einfachsten: 1, 2, 3 für jeden Upload einer Version, zurück auf 1, wenn sich die Version ändert. Apples Dokumentation sagt, dass du die Build-Version erhöhen sollst, bevor du einen macOS-Build verteilst.

### Ist eine notarisierte DMG sicher für Nutzer?

Notarisierung heißt, dass Apples automatischer Scan keinen bekannten Schadcode gefunden hat und Gatekeeper die App ohne Warnung öffnet. Ein App Review ist das nicht, also veröffentliche zusätzlich Prüfsummen und, wenn möglich, deinen Quellcode.

## Nächste Schritte

Besteht deine Mac-App beide Prüfungen, leg den Eintrag an und nutze denselben TestFlight-Ablauf wie unter iOS: [Wie du TestFlight zum Testen von iOS-Apps nutzt](/blogs/how-to-use-testflight-for-ios-app-testing). Hängt ein Build in der Verarbeitung fest, lies [App-Store-Connect-Build hängt in der Verarbeitung](/blogs/app-store-connect-build-stuck-processing), und für kostenpflichtige Mac-Apps außerhalb des Store [eine Mac-App mit Zahlungen launchen](/blogs/launch-mac-app-with-payments). Ein [Homebrew Cask](/blogs/homebrew-cask-tap-mac-app) ist ein guter Update-Kanal für eine Developer-ID-App.

Beide Projekte sind Open Source: Mirror Howl unter [github.com/proSamik/mirror-howl](https://github.com/proSamik/mirror-howl) ([Projektseite](/projects/mirror-howl)) und Panda Stream unter [github.com/proSamik/panda-stream](https://github.com/proSamik/panda-stream) ([Projektseite](/projects/panda-stream)). Um einen Walkthrough für deine Tester aufzunehmen, ist [Subclip](subclip:inline-beta-walkthrough) ein KI-Videoeditor mit macOS-App. Und wenn du Guides wie diesen veröffentlichst, trackt [Rankizz](rankizz:inline-guide-tracking), ob sie für Begriffe wie „testflight mac app“ ranken und von KI-Suchen zitiert werden.
