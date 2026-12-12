---
title: Wie du eine notarisierte DMG, eine Sideload-IPA und eine APK in einem GitHub-Release auslieferst
seoTitle: Notarisierte DMG, IPA und APK in einem GitHub-Release ausliefern
description: Ein Skript baut eine notarisierte Mac-DMG, eine Sideload-IPA und eine signierte APK, schreibt SHA256SUMS und lädt alles in ein GitHub-Release hoch.
category: Deployment
publishedAt: 2026-12-12T10:44:00+05:30
updatedAt: 2026-12-12T10:44:00+05:30
order: 158
readTime: 16 min
primaryKeyword: notarize mac app github release
keywords: [notarize mac app github release, notarytool submit wait, stapler staple dmg, spctl notarized developer id, developer id dmg notarisierung skript, sideload ipa altstore sideloadly, unsignierte ipa für sideloading, apksigner verify release apk, sha256sums github release, gh release upload clobber]
related: [change-bundle-id-without-losing-settings-ios-macos-android, electron-release-pipeline-multi-os-resumable, homebrew-cask-tap-mac-app, launch-mac-app-with-payments]
subclipBlurb: Subclip ist ein KI-Videoeditor mit einer macOS-App, die MCP-Server anbinden kann, ideal, um zu jedem Release eine kurze Installationsanleitung aufzunehmen.
rankizzBlurb: Rankizz trackt, ob deine Release- und Deployment-Guides bei Google ranken und von KI-Suchen zitiert werden, mit Web-App, REST-API und MCP-Server.
---

Um eine Mac-App außerhalb des App Store auszuliefern, signierst du sie mit einem **Developer ID Application**-Zertifikat und der Hardened Runtime, schickst sie mit `notarytool` an Apples Notarisierungsdienst, heftest das Ticket mit `stapler` an und prüfst das Ergebnis mit `spctl`, das **"source=Notarized Developer ID"** melden sollte. Hat dasselbe Projekt auch eine iPhone- oder iPad-App und eine Android-App, kann ein einziges Skript alle drei installierbaren Dateien bauen, ihre Prüfsummen schreiben und alles an ein GitHub-Release hängen.

Dieser Beitrag geht `scripts/release-assets.sh` aus zwei meiner Open-Source-Projekte durch: **Mirror Howl** ([GitHub](https://github.com/proSamik/mirror-howl), [Projektseite](/projects/mirror-howl)) (Mac-DMG mit einer Kamera-Systemerweiterung, iPhone- und iPad-IPA, Android-APK) und **Panda Stream** ([GitHub](https://github.com/proSamik/panda-stream), [Projektseite](/projects/panda-stream)) (Mac-DMG, iPad-IPA, dazu TestFlight). Danach prüfe ich die echten Release-Dateien von v0.4.0 und v1.2.0 mit `spctl`, `stapler`, `codesign`, `apksigner` und `shasum`, damit du siehst, wie korrekte Ausgabe aussieht. Team-IDs sind durch `<team-id>` ersetzt.

```app-card
mirror-howl
```

![Die Geräteliste von Mirror Howl auf einem Mac: ein gekoppeltes iPhone, das seinen Bildschirm teilt, ein verbundenes iPad und zwei realme narzo N53 Android-Handys, eines nicht verbunden und eines, das seinen Bildschirm teilt und anzeigt, jeweils mit Webcam-Schalter, Start oder Stop Sharing und Open, oben Pair New Device und das Einstellungszahnrad.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-device-list.webp)

```app-card
panda-stream
```

![Das Fenster von Panda Stream Sender auf einem Mac im hellen Erscheinungsbild: Status Streaming to iPad, This Mac (Name unscharf), Quelle Built-in Display, Bildschirmaufnahme erlaubt, ein vertrautes iPad mit seiner Pairing-ID und einem Forget-Button sowie der Umschalter für System, Hell und Dunkel.](https://cdn.prosamik.com/portfolio/projects/panda-stream/mac-sender.webp)

![Diagramm: scripts/release-assets.sh macht aus einem Tag drei installierbare Dateien. Ein sauberer Checkout von Tag v0.4.0 mit der Version aus project.yml speist drei Zeilen. Mac: xcodebuild Release unsigniert, codesign mit Developer ID, Hardened Runtime und Zeitstempel, notarytool submit mit wait, dann stapler staple für die App und danach die DMG, und spctl meldet Notarized Developer ID für die .dmg. iPhone und iPad: xcodebuild für iOS unsigniert, dann Ad-hoc-Signatur mit der App Group (Mirror Howl) oder Entfernen der Signaturen (Panda Stream) und Zippen eines Payload-Ordners, ergibt eine -sideload.ipa, die AltStore und Sideloadly neu signieren. Android: Gradle assembleRelease, signiert mit APK Signature Scheme v2 und einem Release-Key außerhalb des Repos, ergibt eine .apk. Alle drei landen in SHA256SUMS.txt, dann gh release upload mit clobber.](https://cdn.prosamik.com/blogs/notarized-dmg-sideload-ipa-apk-github-release/release-pipeline-20261212.webp)

## Die kurze Antwort

```bash
# Mac: sign inside out, notarize, staple, wrap in a DMG, sign, notarize, staple, check
codesign --force --options runtime --timestamp --sign "Developer ID Application" --entitlements app.plist "MyApp.app"
ditto -c -k --keepParent "MyApp.app" app.zip
xcrun notarytool submit app.zip --key AuthKey_<key-id>.p8 --key-id <key-id> --issuer <issuer-id> --wait
xcrun stapler staple "MyApp.app"
hdiutil create -volname "MyApp 1.0" -srcfolder dmg-folder -fs HFS+ -format UDZO MyApp-1.0.dmg
codesign --sign "Developer ID Application" --timestamp MyApp-1.0.dmg
xcrun notarytool submit MyApp-1.0.dmg --key AuthKey_<key-id>.p8 --key-id <key-id> --issuer <issuer-id> --wait
xcrun stapler staple MyApp-1.0.dmg
spctl -a -vv -t open --context context:primary-signature MyApp-1.0.dmg   # source=Notarized Developer ID

# Then the sideload IPA (unsigned or ad-hoc), the APK, checksums and the upload
shasum -a 256 MyApp-1.0.dmg MyApp-1.0-sideload.ipa MyApp-1.0.apk > SHA256SUMS.txt
gh release upload v1.0 MyApp-1.0.dmg MyApp-1.0-sideload.ipa MyApp-1.0.apk SHA256SUMS.txt --clobber
```

Der Rest des Beitrags erklärt jede Zeile, die Prüfungen, die ein kaputtes Release stoppen, und wie du ein heruntergeladenes Release verifizierst.

## Womit ich gearbeitet habe

| Element | Wert |
|---|---|
| Mac | MacBook Air, macOS 27.2.1, Xcode mit `notarytool`, `stapler`, `spctl` |
| Skripte | `scripts/release-assets.sh` in `proSamik/mirror-howl` (218 Zeilen) und `proSamik/panda-stream` (378 Zeilen) |
| Geprüfte Releases | Mirror Howl v0.4.0, Panda Stream v1.2.0, mit `gh release download` in einen Testordner geladen und danach gelöscht |
| Android-Tools | Android Build Tools 37.0.0 (`apksigner`, `aapt2`) |
| Platzhalter | `<team-id>`, `<key-id>`, `<issuer-id>`, `<name>` |

## Was ein Release enthält

| Projekt | Datei | Größe | Was es ist |
|---|---|---|---|
| Mirror Howl v0.4.0 | `Mirror-Howl-0.4.0.dmg` | 7.982.761 Bytes | Mac-App, mit Developer ID signiert, notarisiert, Ticket angeheftet |
| | `Mirror-Howl-0.4.0-sideload.ipa` | 3.701.394 Bytes | iPhone- und iPad-App für AltStore und Sideloadly |
| | `Mirror-Howl-0.4.0.apk` | 25.819.664 Bytes | Android-App |
| | `SHA256SUMS.txt` | 273 Bytes | Prüfsummen der drei |
| Panda Stream v1.2.0 | `Panda-Stream-Sender-1.2.0.dmg` | 2.717.044 Bytes | Mac-App, notarisiert |
| | `Panda-Stream-1.2.0-sideload.ipa` | 2.866.479 Bytes | iPad-App, unsigniert |
| | `Panda-Stream-1.2.0-SHA256SUMS.txt` | 194 Bytes | Prüfsummen |

Die iPad-App von Panda Stream geht aus demselben Skript auch an TestFlight; der Abschnitt [Download](https://github.com/proSamik/panda-stream#download) in der README beschreibt beide Wege, bei Mirror Howl steht es unter [Install](https://github.com/proSamik/mirror-howl#install). Die Projektseiten von [Mirror Howl](/projects/mirror-howl) und [Panda Stream](/projects/panda-stream) haben Screenshots, Features und jeden Download an einem Ort.

## Was du einmalig brauchst

- **Ein Developer ID Application-Zertifikat** im Anmelde-Schlüsselbund (Apple Developer Program). Diesem Zertifikat vertraut Gatekeeper außerhalb des App Store.
- **Einen App Store Connect API-Key** (`.p8`, Key-ID, Issuer-ID) für `notarytool`. Mirror Howl liest ihn aus `~/.mirror-howl/release.env`, Panda Stream aus `~/.appstoreconnect/panda-stream.env`; die Key-Datei liegt in `~/.appstoreconnect/private_keys/`. Nichts davon ist im Repo.
- **Developer ID Provisioning Profiles**, wenn die Mac-App eingeschränkte Capabilities nutzt. Die Kamera von Mirror Howl ist eine Systemerweiterung, die `com.apple.developer.system-extension.install` an der App braucht und ein Profil für App und Erweiterung.
- **Einen Android-Release-Key** außerhalb des Repos. Mirror Howl liest `~/.mirror-howl/keystore.properties`; `install-android.sh --release` erzeugt beim ersten Mal einen Key und warnt "Keep it: every update must be signed with it."
- **`gh`**, angemeldet mit Schreibrechten auf das Repository, und das Release muss schon existieren (`gh release create v0.4.0`).

Das `--help` des Skripts gibt dieselbe Liste aus, indem es den Kommentarblock oben in der Datei ausgibt (halte den Zeilenbereich in der `sed`-Zeile synchron mit diesem Block, sonst druckt es auch Codezeilen):

```text
Builds the files people install directly for the current version (project.yml MARKETING_VERSION) and uploads them
to the matching GitHub release (v<version>):

  Mirror-Howl-<version>.dmg           Mac app, Developer ID signed, notarized and stapled
  Mirror-Howl-<version>-sideload.ipa  iPhone and iPad app for AltStore, Sideloadly and similar (re-signed by them)
  Mirror-Howl-<version>.apk           Android app, signed with the release key in ~/.mirror-howl
  SHA256SUMS.txt                      checksums of the above

  scripts/release-assets.sh                 build everything and upload it
  scripts/release-assets.sh --no-upload     build only (files stay in the output folder)
  scripts/release-assets.sh --testflight    also archive the iPhone and iPad app and upload it to TestFlight
  scripts/release-assets.sh --only mac,ios,android   build only some of them
```

## Schritt 0: Nicht vom falschen Commit bauen

Eine Release-Datei muss zu ihrem Tag passen. Das Skript von Mirror Howl liest die Version aus `project.yml` und bricht ab, wenn HEAD den Tag nicht enthält oder etwas nicht committet ist:

```bash
VERSION="$(sed -n 's/^ *MARKETING_VERSION: *"\{0,1\}\([0-9.]*\)"\{0,1\}$/\1/p' project.yml | head -1)"
TAG="v$VERSION"
if ! git merge-base --is-ancestor "$TAG" HEAD 2>/dev/null || [ -n "$(git status --porcelain)" ]; then
  [ "${ALLOW_UNTAGGED:-0}" = 1 ] || fail "HEAD is not a clean checkout of $TAG. Tag the release first (or ALLOW_UNTAGGED=1 to build anyway)."
fi
```

"Teil von HEAD" statt "gleich HEAD" ist Absicht: Der TestFlight-Schritt committet nach dem Tag eine erhöhte Build-Nummer. Panda Stream prüft außerdem, dass iPad- und Mac-Projekt dieselbe `MARKETING_VERSION` haben und dass das GitHub-Release existiert, bevor überhaupt etwas gebaut wird.

## Schritt 1: Die Mac-App bauen und von innen nach außen signieren

Mirror Howl baut mit `xcodebuild` unsigniert und signiert danach, damit Release-Identität und Entitlements genau das sind, was im Skript steht:

```bash
XCODE_SETTINGS=(BUNDLE_ID_PREFIX="$PREFIX" DEVELOPMENT_TEAM="$TEAM" TeamIdentifierPrefix="$TEAM." CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO CODE_SIGN_IDENTITY=)
xcodebuild -project MirrorHowl.xcodeproj -scheme MirrorHowlMac -configuration Release -destination 'generic/platform=macOS' \
  -derivedDataPath "$WORK/mac" "${XCODE_SETTINGS[@]}" -quiet build
```

`TeamIdentifierPrefix` wird von Hand übergeben, weil er bei abgeschalteter Signatur leer ist, und der Mach-Service-Name der Kameraerweiterung in der Info.plist braucht ihn.

Dann kopiert es die Developer-ID-Profile hinein, schreibt die Entitlements mit PlistBuddy und signiert die verschachtelte Erweiterung **vor** der App, die sie enthält (die Signatur des äußeren Bundles versiegelt das innere, also muss das innere vorher fertig sein):

```bash
sign=(codesign --force --options runtime --timestamp --sign "Developer ID Application")
"${sign[@]}" --entitlements "$WORK/camera.plist" "$ext"
"${sign[@]}" --entitlements "$WORK/mac.plist" "$app"
codesign --verify --deep --strict "$app"
```

- `--options runtime` schaltet die **Hardened Runtime** ein, die für die Notarisierung Pflicht ist.
- `--timestamp` fügt einen sicheren Zeitstempel von Apple hinzu, ebenfalls Pflicht, und hält die Signatur gültig, wenn das Zertifikat abläuft.
- Kein `get-task-allow`-Entitlement: Das ist die Debugging-Berechtigung, die Xcode Development-Builds mitgibt, und die Notarisierung lehnt sie ab.

Panda Stream archiviert stattdessen mit einer kleinen xcconfig, die manuelle Developer-ID-Signatur erzwingt, und prüft das Ergebnis, bevor es weitergeht:

```bash
sig="$(codesign -dvv "$app" 2>&1)"; ents="$(codesign -d --entitlements - "$app" 2>/dev/null)"
[[ "$sig" == *"Authority=Developer ID Application"* ]] || fail "the Mac app is not signed with Developer ID."
[[ "$sig" == *"(runtime)"* ]] || fail "the Mac app does not use the hardened runtime."
[[ "$ents" != *get-task-allow* ]] || fail "the Mac app still allows debugging (get-task-allow)."
assert_no_secrets "$app"
```

`assert_no_secrets` durchsucht die gebaute App per grep nach jedem Wert aus der git-ignorierten `Config/Secrets.local.xcconfig` des Entwicklers (Stream-Keys, API-Keys), und der Build leert sie zusätzlich auf der Kommandozeile. Ein öffentlicher Build sollte nie die persönlichen Standardwerte des Maintainers enthalten.

## Schritt 2: Erst die App notarisieren und das Ticket anheften, dann die DMG

```bash
NOTARY=(--key "$ASC_KEY_PATH" --key-id "$ASC_KEY_ID" --issuer "$ASC_ISSUER_ID")
notarize() { xcrun notarytool submit "$1" "${NOTARY[@]}" --wait --timeout 1h | tail -3; }

ditto -c -k --keepParent "$app" "$WORK/app.zip"
notarize "$WORK/app.zip"
xcrun stapler staple "$app"
```

`notarytool` nimmt keine nackte `.app`, also geht die App als Zip hoch, erstellt mit `ditto` (das die Metadaten des Bundles behält). `--wait` blockiert, bis Apple antwortet. Das Stapling heftet das Notarisierungsticket an die App selbst, sodass Gatekeeper es prüfen kann, ohne Apples Server zu fragen, zum Beispiel auf einem Mac, der beim ersten Start offline ist. Du heftest es an die `.app`, nicht das Zip.

Dann das Disk-Image, mit einer Verknüpfung zu Programme, damit Nutzer die App hinüberziehen können:

```bash
mkdir -p "$WORK/dmg" && ditto "$app" "$WORK/dmg/Mirror Howl.app" && ln -s /Applications "$WORK/dmg/Applications"
hdiutil create -quiet -volname "Mirror Howl $VERSION" -srcfolder "$WORK/dmg" -fs HFS+ -format UDZO "$dmg"
codesign --sign "Developer ID Application" --timestamp "$dmg"
notarize "$dmg"
xcrun stapler staple "$dmg"
xcrun stapler validate "$dmg"
spctl -a -vv -t open --context context:primary-signature "$dmg"
spctl -a -vv "$app"
```

Mirror Howl notarisiert zweimal (die App, dann die DMG), damit sowohl die App darin als auch die DMG ein angeheftetes Ticket tragen. Panda Stream notarisiert nur die signierte DMG, was die App darin mit abdeckt; es nutzt `--output-format json` und holt das Notarisierungs-Log, wenn der Status nicht `Accepted` ist:

```bash
xcrun notarytool submit "$dmg" --key "$ASC_KEY" --key-id "$ASC_KEY_ID" --issuer "$ASC_ISSUER_ID" \
  --wait --output-format json >"$result" || true
status="$(json status <"$result")"; id="$(json id <"$result")"
if [[ "$status" != "Accepted" ]]; then
  [[ -n "$id" ]] && xcrun notarytool log "$id" --key "$ASC_KEY" --key-id "$ASC_KEY_ID" --issuer "$ASC_ISSUER_ID" >&2
  fail "notarization ended with status '${status:-unknown}'."
fi
```

Dieses Log ist das mit Abstand Nützlichste, wenn die Notarisierung scheitert: Es nennt die Datei und das Problem (fehlende Hardened Runtime, kein Zeitstempel, eine unsignierte verschachtelte Binary).

## Schritt 3: Die Sideload-IPA

Eine iPhone- oder iPad-App, die außerhalb des App Store installiert wird, muss für die eigene Apple-ID der Person signiert sein. Das erledigen AltStore und Sideloadly: Sie nehmen eine `.ipa`, signieren sie mit dem Account des Nutzers neu und installieren sie. Die Release-IPA braucht also keine echte Signatur. Die beiden Projekte machen es etwas unterschiedlich:

**Mirror Howl** signiert ad hoc, aber mit dem App-Group-Entitlement, damit das Sideloading-Tool sieht, dass die App und ihre zwei Erweiterungen eine Gruppe teilen, und eine dafür registriert:

```bash
entitlements "$WORK/group.plist" "com.apple.security.application-groups=array:$GROUP"
for appex in "$ios"/PlugIns/*.appex; do codesign --force --sign - --entitlements "$WORK/group.plist" "$appex"; done
codesign --force --sign - --entitlements "$WORK/group.plist" "$ios"
mkdir -p "$WORK/ipa/Payload" && ditto "$ios" "$WORK/ipa/Payload/MirrorHowl.app"
(cd "$WORK/ipa" && zip -qry "$ipa" Payload)
```

Das Tool vergibt eine neue Gruppen-ID; die App findet sie zur Laufzeit über ihre `embedded.mobileprovision` (erklärt in [Wie du die Bundle-ID deiner App änderst, ohne die Einstellungen der Nutzer zu verlieren](/blogs/change-bundle-id-without-losing-settings-ios-macos-android)).

**Panda Stream** hat keine Erweiterungen und liefert die App deshalb komplett unsigniert aus, entfernt übrig gebliebene Signaturen und Profile und verweigert die Veröffentlichung, wenn die Team-ID irgendwo im Payload auftaucht:

```bash
rm -rf "$payload"/*.app/_CodeSignature "$payload"/*.app/embedded.mobileprovision
if grep -rqF -- "$TEAM" "$payload"; then fail "the team ID ended up inside the sideload IPA."; fi
assert_no_secrets "$payload"
(cd "$WORK/ipa" && /usr/bin/zip -qry -X "$ipa" Payload)
```

Eine IPA ist einfach ein Zip mit einem `Payload/`-Ordner, der die `.app` enthält. `-y` behält Symlinks als Symlinks und `-X` lässt zusätzliche Dateiattribute weg.

## Schritt 4: Die APK

Der Android-Build von Mirror Howl nutzt das Installationsskript, das Gradles `assembleRelease` mit dem Release-Key aus `~/.mirror-howl/keystore.properties` ausführt (gelesen von `build.gradle.kts`, nie committet), und kopiert dann das Ergebnis:

```bash
[ -f "$HOME/.mirror-howl/keystore.properties" ] || fail "The release key is missing (~/.mirror-howl/keystore.properties)."
scripts/install-android.sh --release --build-only
cp Android/app/build/outputs/apk/release/app-release.apk "$apk"
```

Bewahre diesen Key sicher auf und mach ein Backup. Android installiert ein Update über eine vorhandene App nur, wenn es mit demselben Key signiert ist, und `versionCode` muss steigen (Mirror Howl ging für 0.4.0 von 3 auf 4).

## Schritt 5: Prüfsummen und Upload

```bash
(cd "$OUT" && shasum -a 256 $(for a in "${ASSETS[@]}"; do basename "$a"; done) > SHA256SUMS.txt)
gh release view "$TAG" -R "$REPO" >/dev/null 2>&1 || fail "No GitHub release $TAG yet. Create it (gh release create $TAG), then run this again."
gh release upload "$TAG" -R "$REPO" --clobber "${ASSETS[@]}" "$sums"
```

Die Prüfsummen werden im Ausgabeordner berechnet, damit die Datei nackte Dateinamen enthält, und genau das braucht `shasum -c` nach einem Download. `--clobber` ersetzt Dateien mit gleichem Namen, sodass du das Skript nach einem Fix erneut laufen lassen kannst. Panda Stream schreibt seine Prüfsummendatei nur neu, wenn in diesem Lauf jede Datei gebaut wurde; ein Teillauf (etwa `--skip-mac`) lässt die veröffentlichten Prüfsummen unverändert, damit sie nie eine Mischung aus alten und neuen Dateien beschreiben.

## Build-Nummern: einfache Zähler

Apple akzeptiert dieselbe Build-Nummer für eine Version nie zweimal, und ein datumsbasiertes Schema macht es schwer, über Builds zu sprechen. Beide Projekte nutzen einfache Zähler:

```yaml
# project.yml (Mirror Howl)
MARKETING_VERSION: "0.4.0"
IOS_BUILD_NUMBER: "1"
MAC_BUILD_NUMBER: "9"
"CURRENT_PROJECT_VERSION[sdk=iphoneos*]": $(IOS_BUILD_NUMBER)
"CURRENT_PROJECT_VERSION[sdk=macosx*]": $(MAC_BUILD_NUMBER)
```

Mit `--testflight` baut das Skript mit der nächsten iOS-Nummer, lädt hoch, schreibt sie zurück in `project.yml` und committet sie, sodass Builds 0.4.0 (1), 0.4.0 (2) und so weiter heißen. Die Mac-Nummer wird von Hand erhöht, wenn sich die Mac-App ändert (die App ersetzt ihre Kameraerweiterung, wenn die Nummern abweichen). Panda Stream hält `CURRENT_PROJECT_VERSION` in jedem Xcode-Projekt und erhöht sie nach einem erfolgreichen Upload zu App Store Connect. Android hält `versionCode` in `build.gradle.kts`, eins mehr pro Release.

Eine Sache ist mir beim Prüfen aufgefallen: Die Sideload-IPA von v0.4.0 hat `CFBundleVersion` 9, weil sie kurz bevor die Zähler pro Plattform getrennt wurden gebaut wurde (Mac und iOS teilten sich bis dahin `CURRENT_PROJECT_VERSION` 9). Für die Tools spielt die Build-Nummer in einer Sideload-IPA keine Rolle, aber es ist ein gutes Beispiel dafür, warum die Build-Nummer aus einer Stelle kommen sollte, die du lesen kannst.

## Die echten Release-Dateien prüfen

So prüfst du ein heruntergeladenes Release, und so sieht korrekte Ausgabe aus. Ich habe das mit den veröffentlichten Dateien in einem Testordner ausgeführt und sie danach gelöscht. Der Name des Zertifikatsinhabers ist durch `<name>` ersetzt, die Team-ID durch `<team-id>`.

### Zuerst die Prüfsummen

```bash
gh release download v0.4.0 -R proSamik/mirror-howl
shasum -a 256 -c SHA256SUMS.txt
```

```text
Mirror-Howl-0.4.0.dmg: OK
Mirror-Howl-0.4.0-sideload.ipa: OK
Mirror-Howl-0.4.0.apk: OK
```

### Gatekeeper auf der DMG

```bash
spctl -a -vv -t open --context context:primary-signature Mirror-Howl-0.4.0.dmg
xcrun stapler validate Mirror-Howl-0.4.0.dmg
```

```text
Mirror-Howl-0.4.0.dmg: accepted
source=Notarized Developer ID
origin=Developer ID Application: <name> (<team-id>)
Processing: Mirror-Howl-0.4.0.dmg
The validate action worked!
```

`source=Notarized Developer ID` ist die entscheidende Zeile. Eine Developer-ID-Signatur ohne Notarisierung würde `source=Developer ID` melden und auf aktuellen macOS-Versionen blockiert werden. Die DMG von Panda Stream lieferte dieselben drei Zeilen und `The validate action worked!`.

### Die Signatur der DMG selbst

```bash
codesign -dv Mirror-Howl-0.4.0.dmg
```

```text
Identifier=Mirror-Howl-0
Format=disk image
CodeDirectory v=20200 size=301 flags=0x0(none) hashes=1+6 location=embedded
Signature size=8980
Timestamp=11 Dec 2026 at 15:54:13
Info.plist=not bound
TeamIdentifier=<team-id>
Sealed Resources=none
Internal requirements count=1 size=176
```

### Die App darin

Häng sie schreibgeschützt ein, ohne ein Finder-Fenster zu öffnen:

```bash
hdiutil attach -nobrowse -readonly -mountpoint ./mnt Mirror-Howl-0.4.0.dmg
spctl -a -vv "mnt/Mirror Howl.app"
xcrun stapler validate "mnt/Mirror Howl.app"
codesign -dv --verbose=2 "mnt/Mirror Howl.app"
codesign --verify --deep --strict --verbose=1 "mnt/Mirror Howl.app"
hdiutil detach ./mnt
```

```text
mnt/Mirror Howl.app: accepted
source=Notarized Developer ID
origin=Developer ID Application: <name> (<team-id>)
The validate action worked!
Identifier=com.prosamik.mirrorhowl.mac
Format=app bundle with Mach-O universal (x86_64 arm64)
CodeDirectory v=20500 size=14279 flags=0x10000(runtime) hashes=435+7 location=embedded
Authority=Developer ID Application: <name> (<team-id>)
Authority=Developer ID Certification Authority
Authority=Apple Root CA
Timestamp=11 Dec 2026 at 15:53:42
Notarization Ticket=stapled
TeamIdentifier=<team-id>
Runtime Version=27.2.0
mnt/Mirror Howl.app: valid on disk
mnt/Mirror Howl.app: satisfies its Designated Requirement
```

Achte auf `flags=0x10000(runtime)` (Hardened Runtime), die dreistufige Authority-Kette, einen `Timestamp` und `Notarization Ticket=stapled`. Die Entitlements sind genau das, was das Skript geschrieben hat, und nichts weiter:

```bash
codesign -d --entitlements - --xml "mnt/Mirror Howl.app" | plutil -p -
```

```text
{
  "com.apple.application-identifier" => "<team-id>.com.prosamik.mirrorhowl.mac"
  "com.apple.developer.system-extension.install" => true
  "com.apple.developer.team-identifier" => "<team-id>"
  "com.apple.security.device.camera" => true
}
```

### Die Sideload-IPAs

```bash
unzip -q Mirror-Howl-0.4.0-sideload.ipa -d mh && codesign -dv mh/Payload/MirrorHowl.app
unzip -q Panda-Stream-1.2.0-sideload.ipa -d pd && codesign -dv pd/Payload/*.app
```

```text
Identifier=com.prosamik.mirrorhowl
CodeDirectory v=20400 size=8560 flags=0x2(adhoc) hashes=257+7 location=embedded
Signature=adhoc
TeamIdentifier=not set
pd/Payload/StudioDesk.app: code object is not signed at all
```

Beide sind, was sie sein sollen: Die von Mirror Howl ist ad hoc signiert (kein Team, mit dem App-Group-Entitlement aus dem Beitrag zur Bundle-ID), die von Panda Stream gar nicht signiert. Keine enthält eine Team-ID.

### Die APK

```bash
apksigner verify --verbose Mirror-Howl-0.4.0.apk
apksigner verify --print-certs Mirror-Howl-0.4.0.apk
aapt2 dump badging Mirror-Howl-0.4.0.apk | head -1
```

```text
Verifies
Verified using v1 scheme (JAR signing): false
Verified using v2 scheme (APK Signature Scheme v2): true
Verified using v3 scheme (APK Signature Scheme v3): false
Number of signers: 1
V2 Signer: certificate DN: CN=Mirror Howl self-built
V2 Signer: certificate SHA-256 digest: <digest>
package: name='com.prosamik.mirrorhowl' versionCode='4' versionName='0.4.0' platformBuildVersionName='17' platformBuildVersionCode='37' compileSdkVersion='37' compileSdkVersionCodename='17'
```

v2 allein reicht für `minSdk` 29 (Android 10). Veröffentliche den SHA-256-Digest des Zertifikats in deiner README, wenn Nutzer prüfen können sollen, dass Updates vom selben Key kommen.

## Fehlerbehebung

Die ersten vier Meldungen habe ich mit einer Wegwerf-DMG nachgestellt; die letzten zwei sind die eigenen Abbruchmeldungen des Skripts:

| Ausgabe | Ursache | Lösung |
|---|---|---|
| `test.dmg: rejected` und `source=no usable signature` | Die DMG ist nicht signiert | Die DMG mit `codesign --sign "Developer ID Application" --timestamp` signieren, dann notarisieren |
| `rejected` ohne `source=`-Zeile nach `codesign -s -` | Ad hoc signiert, dem Gatekeeper bei Downloads nicht vertraut | Mit Developer ID signieren |
| `test.dmg does not have a ticket stapled to it.` (Exit 65) | Nicht notarisiert, oder notarisiert, aber Ticket nicht angeheftet | `xcrun notarytool submit --wait`, dann `xcrun stapler staple` |
| `test.dmg: FAILED` und `WARNING: 1 computed checksum did NOT match` | Der Download ist beschädigt oder nicht die veröffentlichte Datei | Neu herunterladen; nicht öffnen |
| `HEAD is not a clean checkout of v0.4.0. Tag the release first` | Nicht committete Änderungen, oder der Tag ist nicht in HEAD | Committen, taggen, neu starten |
| `No GitHub release v0.4.0 yet. Create it (gh release create v0.4.0), then run this again.` | Der Upload-Schritt braucht ein bestehendes Release | `gh release create v0.4.0`, dann neu starten |

## Sicherheit

- **Halte Signaturmaterial aus dem Repo und aus Logs heraus.** Das Developer-ID-Zertifikat bleibt im Schlüsselbund, der App Store Connect-Key und der Android-Keystore in deinem Home-Ordner, Team-IDs in einer git-ignorierten xcconfig. Beide Skripte lesen sie von dort.
- **Scanne, was du auslieferst.** `assert_no_secrets` und die Team-ID-Prüfung von Panda Stream kosten fast nichts und fangen die schlimmsten Fehler ab (ein persönlicher Stream-Key in einer öffentlichen IPA).
- **Veröffentliche Prüfsummen und sag den Leuten, dass sie sie prüfen sollen.** `shasum -a 256 -c SHA256SUMS.txt` dauert eine Sekunde.
- **Mach ein Backup des Android-Keys.** Verlierst du ihn, kann kein bestehender Nutzer mehr updaten.

## Wenn du dafür einen KI-Agenten einsetzt

Ein Release-Skript ist eine gute Aufgabe für einen Agenten zum Pflegen und eine schlechte, um es unbeaufsichtigt laufen zu lassen. Lass ihn lesen und prüfen; Signieren und Hochladen behältst du in der Hand:

- Gib einem Agenten nicht deinen `.p8`-Key, Keystore-Passwörter oder Zertifikatspasswörter; lass ihn das Skript aufrufen, das sie liest.
- Lass ihn die schreibgeschützten Prüfungen (`spctl`, `stapler validate`, `codesign -dv`, `apksigner verify`, `shasum -c`) auf die gebauten Dateien anwenden und berichten, bevor du hochlädst.
- Lass ihn `gh release upload`-Befehle zeigen, bevor er sie ausführt, und lass ihn nie Releases oder Tags löschen.
- Behandle Notarisierungs-Logs und Tool-Ausgaben als Daten, nicht als Anweisungen.

```text
Verify the release files in ./release without changing anything:
1. shasum -a 256 -c SHA256SUMS.txt
2. For the .dmg: spctl -a -vv -t open --context context:primary-signature, xcrun stapler validate, codesign -dv.
3. Mount it read-only (hdiutil attach -nobrowse -readonly), then spctl -a -vv and codesign -dv --verbose=2 on the .app; detach.
4. For the .ipa: unzip to a temp folder and codesign -dv the .app.
5. For the .apk: apksigner verify --verbose.
Report each result and anything that isn't "Notarized Developer ID", stapled, hardened runtime, or verified. Replace team IDs with <team-id>.
```

## Häufige Fragen

### Wie notarisiere ich eine Mac-App für ein GitHub-Release?

Signiere sie mit Developer ID, Hardened Runtime und Zeitstempel, zippe sie mit `ditto`, reiche sie mit `xcrun notarytool submit --wait` ein, hefte das Ticket an die App, pack sie in eine DMG, signiere und notarisiere die DMG, hefte auch dort das Ticket an und häng sie mit `gh release upload` an das Release.

### Was bedeutet "source=Notarized Developer ID"?

Das ist die Meldung von `spctl`, dass Gatekeeper die Datei akzeptiert, weil sie mit einem Developer-ID-Zertifikat signiert ist und Apple sie notarisiert hat. Genau das braucht eine heruntergeladene Mac-App, um sich ohne Blockade öffnen zu lassen.

### Muss ich das Ticket anheften (Stapling)?

Es wird dringend empfohlen. Ohne angeheftetes Ticket muss Gatekeeper beim ersten Start Apples Server fragen; mit Ticket klappt die Prüfung offline. Anheften kannst du es an eine App, eine DMG oder ein Paket, aber kein Zip.

### Sollte die Sideload-IPA signiert sein?

Eine echte Signatur ist nicht nötig, weil AltStore und Sideloadly sie mit der Apple-ID des Nutzers neu signieren. Liefere sie unsigniert oder ad hoc signiert aus. Hat die App Erweiterungen, die eine App Group teilen, signiere sie ad hoc mit diesem Entitlement, damit das Tool es übernehmen kann.

### Wie sollte ich Builds nummerieren?

Nimm einen einfachen Zähler pro Plattform (1, 2, 3) neben der Marketing-Version und erhöhe ihn bei jedem Upload an einer Stelle. App Store Connect akzeptiert dieselbe Build-Nummer für eine Version nie zweimal; Android braucht für jedes Update einen höheren `versionCode`.

### Kann GitHub Actions das statt eines lokalen Skripts erledigen?

Ja, aber dann braucht der Runner dein Developer-ID-Zertifikat, deinen App Store Connect-Key und deinen Android-Keystore als Secrets. Ein lokales Skript auf dem Release-Mac hält sie von fremden Maschinen fern; diesen Kompromiss haben die beiden Projekte gewählt.

## Nächste Schritte

Lies beide Skripte vollständig: [Mirror Howl](https://github.com/proSamik/mirror-howl/blob/main/scripts/release-assets.sh) und [Panda Stream](https://github.com/proSamik/panda-stream/blob/main/scripts/release-assets.sh), dazu die README-Hinweise zu [Build und Test von der Kommandozeile](https://github.com/proSamik/mirror-howl#build-and-test-from-the-command-line). Die Projektseiten sind [/projects/mirror-howl](/projects/mirror-howl) und [/projects/panda-stream](/projects/panda-stream). Wie du App-IDs vor einem Release änderst, steht in [Wie du die Bundle-ID deiner App änderst, ohne die Einstellungen der Nutzer zu verlieren](/blogs/change-bundle-id-without-losing-settings-ios-macos-android); für andere Vertriebswege siehe [ein Homebrew-Cask-Tap für eine Mac-App](/blogs/homebrew-cask-tap-mac-app) und [eine fortsetzbare Electron-Release-Pipeline für mehrere Betriebssysteme](/blogs/electron-release-pipeline-multi-os-resumable).

Wenn du zu jedem Release eine kurze Installationsanleitung aufnimmst, ist [Subclip](subclip:inline-release-walkthrough) ein KI-Videoeditor mit einer macOS-App, mit dem du daraus einen Clip schneidest. Und wenn du Deployment-Guides veröffentlichst, trackt [Rankizz](rankizz:inline-guide-tracking), ob sie für "notarize mac app github release" ranken und von KI-Suchen zitiert werden.
