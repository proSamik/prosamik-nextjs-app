---
title: Wie du die Bundle-ID deiner App änderst, ohne die Einstellungen deiner Nutzer zu verlieren (iOS, macOS, Android)
seoTitle: Bundle-ID ändern, ohne Nutzereinstellungen zu verlieren
description: Eine neue Bundle-ID ist eine neue App. So hat Mirror Howl 0.4.0 Mac-Einstellungen behalten, die App Group zur Laufzeit gefunden und einen Android-Bug behoben.
category: Entwickler-Tools
publishedAt: 2026-12-12T10:43:00+05:30
updatedAt: 2026-12-12T10:43:00+05:30
order: 157
readTime: 15 min
primaryKeyword: change bundle id ios
keywords: [change bundle id ios, bundle id ändern xcode, bundle id ändern macos einstellungen behalten, userdefaults migrieren neue bundle id, app group sideload resign, embedded.mobileprovision app group, android applicationid vs namespace, applicationid ändern android, activity class does not exist, system extension bundle id ändern]
related: [notarized-dmg-sideload-ipa-apk-github-release, best-ways-mirror-control-android-phone-from-mac, publish-ios-app-app-store-step-by-step, test-iphone-app-from-mac-debug-api-devicectl]
subclipBlurb: Subclip ist ein KI-Videoeditor mit einer macOS-App, die MCP-Server anbinden kann, ideal, um so ein Update-Walkthrough für deine Nutzer aufzunehmen.
rankizzBlurb: Rankizz trackt, ob deine Entwickler-Guides in Google ranken und von KI-Suchen zitiert werden, mit Web-App, REST-API und MCP-Server.
---

Für das Betriebssystem ist eine neue Bundle-ID eine neue App. Unter iOS und macOS bekommt die neue ID eigene Einstellungen, einen eigenen Container, eigenen Keychain-Zugriff und eigene Datenschutzfreigaben; unter Android installiert sich eine neue `applicationId` neben der alten App, statt sie zu aktualisieren, und App Store Connect und Google Play behandeln sie als anderes Produkt. Nichts kommt mit, außer du nimmst es selbst mit.

In diesem Beitrag zeige ich, was ich gemacht habe, als ich im Dezember 2026 zwei meiner Open-Source-Apps von einem alten Präfix weggezogen habe: **Mirror Howl** 0.4.0 (Mac, iPhone und iPad, Android) und **Panda Stream** 1.2.0 (iPad und Mac). Die Mac-App hat jede Einstellung, jedes gekoppelte Gerät und das Token behalten, das KI-Tools nutzen. Die iPhone- und iPad-Apps finden ihre App Group jetzt zur Laufzeit, was nebenbei auch Sideload-Kopien repariert hat. Und die Android-Änderung kam mit einem kleinen Bug, den man kennen sollte: dem Unterschied zwischen `applicationId` und `namespace`. Der gesamte Code ist echt und stammt aus den beiden Repos. Auf den Projektseiten von [Mirror Howl](/projects/mirror-howl) ([GitHub](https://github.com/proSamik/mirror-howl)) und [Panda Stream](/projects/panda-stream) ([GitHub](https://github.com/proSamik/panda-stream)) findest du Screenshots, Features und alle Downloads an einem Ort.

```app-card
mirror-howl
```

![Mirror Howls Einstellungen, Bereich „Devices“ auf einem Mac: das gekoppelte iPhone direkt verbunden (Peer-to-Peer), das iPad über den WLAN-Router verbunden und zwei realme narzo N53, eines nicht verbunden und eines über den WLAN-Router verbunden, jeweils mit „Forget“, darunter „Pair New Device“, „Appearance“ auf „Light“ und „Connection“ auf „Direct (recommended)“.](https://cdn.prosamik.com/blogs/change-bundle-id-without-losing-settings-ios-macos-android/mirror-howl-mac-paired-devices-20261212.webp)

```app-card
panda-stream
```

![Das Fenster von Panda Stream Sender auf einem Mac im hellen Erscheinungsbild: Status „Streaming to iPad“, „This Mac“ (Name unkenntlich gemacht), Quelle „Built-in Display“, Bildschirmaufnahme erlaubt, ein vertrauenswürdiges iPad mit seiner Kopplungs-ID und einem „Forget“-Button sowie der Schalter für System, Hell und Dunkel.](https://cdn.prosamik.com/portfolio/projects/panda-stream/mac-sender.webp)

![Diagramm: was mit den neuen Bundle-IDs von Mirror Howl 0.4.0 umgezogen ist. Oben der Mac: Die alte App app.subclip.mirrorhowl.mac mit gekoppelten Geräten, MCP-Token, Mac-Identität und Einstellungen läuft durch LegacyMigration copyOldDefaults, einmal ausgeführt, bevor irgendetwas liest, und ohne bereits gesetzte Schlüssel zu überschreiben, in die neue App com.prosamik.mirrorhowl.mac mit denselben Geräten und demselben Token; ein zweiter Schritt, retireOldCamera, schickt eine Deaktivierungsanfrage für die alte Kamera-Extension. Unten finden iPhone und iPad die App Group zur Laufzeit: zuerst MirrorAppGroup group.prefix.mirrorhowl aus der Info.plist, dann die application-groups in embedded.mobileprovision für neu signierte Kopien, dann die erste Gruppe mit Container, die zur UserDefaults-Suite wird, die App und Extensions gemeinsam nutzen.](https://cdn.prosamik.com/blogs/change-bundle-id-without-losing-settings-ios-macos-android/bundle-id-migration-20261212.webp)

## Die kurze Antwort

1. **Leg das Präfix an genau einer Stelle ab.** Mirror Howl und Panda Stream bauen jede ID aus `BUNDLE_ID_PREFIX` (einem xcconfig-Wert), die Änderung ist also eine Zeile plus die Suffixe.
2. **macOS (ohne Sandbox):** Kopiere beim ersten Start, bevor irgendetwas `UserDefaults` liest, die alte Preferences-Domain mit `CFPreferencesCopyKeyList` und `CFPreferencesCopyMultiple`, genau einmal und ohne Schlüssel zu überschreiben, die die neue App schon hat. Bitte macOS, die alten System-Extensions zu deaktivieren.
3. **iOS und iPadOS:** Die Daten der alten App kannst du nicht lesen, sie liegt in einer anderen Sandbox. Sag deinen Nutzern, dass sie neu koppeln oder sich neu anmelden und dann die alte App löschen sollen. Ermittle die App Group zur Laufzeit, statt sie fest einzutragen.
4. **Android:** Ändere `applicationId`, lass `namespace` (das Package deines Codes) wie es ist, und denk daran, dass relative Klassennamen (`.ui.MainActivity`) in `am start` gegen die Application-ID aufgelöst werden. Die alte App müssen Nutzer selbst deinstallieren.
5. **Überall:** Datenschutzfreigaben (Bildschirmaufnahme, Kamera), Keychain-Einträge und Store-Einträge bleiben bei der alten ID. Schreib das in die Release Notes.

## Woran ich gearbeitet habe

| Punkt | Wert |
|---|---|
| Repos | `proSamik/mirror-howl` (Tag v0.4.0), `proSamik/panda-stream` (Tag v1.2.0) |
| Mac | MacBook Air, macOS 27.2.1, Mirror Howl 0.4.0 (Build 9) über 0.3.3 installiert |
| Android | realme narzo N53, Android 15, Mirror Howl 0.4.0 (versionCode 4) |
| Tools | Xcode mit XcodeGen, Gradle mit den Android Build Tools 37, adb, `systemextensionsctl` |
| Platzhalter | `<team-id>`, `<prefix>` |

## Was sich in jeder App geändert hat

| Target | Vorher | Nachher |
|---|---|---|
| Mirror Howl für Mac | `app.subclip.mirrorhowl.mac` | `com.prosamik.mirrorhowl.mac` |
| Mirror Howl Camera (System-Extension) | `app.subclip.mirrorhowl.mac.camera` | `com.prosamik.mirrorhowl.mac.camera` |
| Mirror Howl für iPhone und iPad | `app.subclip.mirrorhowl` | `com.prosamik.mirrorhowl` (+ `.broadcast`, `.share`) |
| App Group von Mirror Howl | `group.app.subclip.mirrorhowl` | `group.com.prosamik.mirrorhowl` |
| Mirror Howl für Android | `io.github.prosamik.mirrorhowl` | `com.prosamik.mirrorhowl` |
| Panda Stream für iPad | `app.subclip.PandaStream` | `com.prosamik.pandastream` |
| Panda Stream Sender für Mac | `app.subclip.PandaStream` (geteilt mit der iPad-App) | `com.prosamik.pandastream.sender` |

In beiden Projekten liegt das Präfix in `Config/Signing.local.xcconfig` (von git ignoriert; die Beispieldatei ist eingecheckt), damit Mitwirkende unter ihrem eigenen Präfix bauen. Mirror Howls `project.yml` (XcodeGen) baut jede ID daraus:

```yaml
# project.yml (Mirror Howl), trimmed
PRODUCT_BUNDLE_IDENTIFIER: $(BUNDLE_ID_PREFIX).mirrorhowl            # iPhone and iPad app
MirrorAppGroup: group.$(BUNDLE_ID_PREFIX).mirrorhowl                 # Info.plist key, read at run time
PRODUCT_BUNDLE_IDENTIFIER: $(BUNDLE_ID_PREFIX).mirrorhowl.broadcast  # screen broadcast extension
PRODUCT_BUNDLE_IDENTIFIER: $(BUNDLE_ID_PREFIX).mirrorhowl.mac.camera # camera system extension
PRODUCT_NAME: $(PRODUCT_BUNDLE_IDENTIFIER)                           # macOS finds a system extension by this name
PRODUCT_BUNDLE_IDENTIFIER: $(BUNDLE_ID_PREFIX).mirrorhowl.mac        # Mac app
```

Bei Panda Stream war die Änderung buchstäblich eine Zeile in Commit `e1f16d8`:

```diff
-BUNDLE_ID_PREFIX = app.subclip
+BUNDLE_ID_PREFIX = com.prosamik
```

dazu die Suffixe (`.PandaStream` zu `.pandastream` und ein eigenes `.pandastream.sender` für die Mac-App) in den Xcode-Projekten.

## macOS: die alte Preferences-Domain einmal kopieren

Eine Mac-App ohne Sandbox kann mit Core Foundation die Einstellungen einer anderen App lesen. Die Mac-App von Mirror Howl speichert gekoppelte Geräte, die Identität des Macs, das MCP-Token und jede Einstellung in `UserDefaults`, also reicht es, die alte Domain zu kopieren, damit sich das Update wie ein Update anfühlt. Das ist `Apps/MirrorHowlMac/LegacyMigration.swift` (Commit `908c0b0`), gekürzt:

```swift
enum LegacyMigration {
    static let oldAppIDs = ["app.subclip.mirrorhowl.mac"]
    private static let doneKey = "migratedFromLegacyBundleID"

    /// Copies the old preferences domain into this app's, once, before anything reads UserDefaults.
    /// Keys this app already has are kept.
    static func copyOldDefaults() {
        let defaults = UserDefaults.standard
        guard defaults.object(forKey: doneKey) == nil else { return }
        for old in oldAppIDs where old != Bundle.main.bundleIdentifier {
            let user = kCFPreferencesCurrentUser, host = kCFPreferencesAnyHost
            guard let keys = CFPreferencesCopyKeyList(old as CFString, user, host) as? [String], !keys.isEmpty,
                  let values = CFPreferencesCopyMultiple(keys as CFArray, old as CFString, user, host) as? [String: Any]
            else { continue }
            var copied = 0
            for (key, value) in values where defaults.object(forKey: key) == nil {
                defaults.set(value, forKey: key)
                copied += 1
            }
            migrationLog.info("copied \(copied) settings from \(old, privacy: .public)")
            defaults.set(old, forKey: doneKey)
            return
        }
        defaults.set("", forKey: doneKey)
    }
}
```

Drei Details sind wichtig:

- **Zuerst ausführen.** Commit `147cde8` ruft die Funktion im Initializer der App auf, vor dem ersten Lesen von `UserDefaults` und bevor das Model der App entsteht. Liest vorher etwas, cached es den Standardwert und schreibt ihn zurück.
- **Nur einmal ausführen.** Der `doneKey` merkt sich, aus welcher Domain kopiert wurde (oder einen leeren String, wenn es nichts gab). So wird eine Einstellung, die jemand später ändert, nie vom alten Wert überschrieben.
- **Nie überschreiben.** `where defaults.object(forKey: key) == nil` behält alles, was die neue App schon hat, für Leute, die den neuen Build vor dem Update ausprobiert haben.

Auf meinem Mac nach der Installation von 0.4.0 über 0.3.3:

```bash
defaults read com.prosamik.mirrorhowl.mac migratedFromLegacyBundleID
```

```text
app.subclip.mirrorhowl.mac
```

Das gekoppelte iPhone und iPad standen noch in der Liste, und die MCP-Verbindung von Claude Code zu `127.0.0.1:48300` lief weiter, weil das Token mit umgezogen war.

**Ist deine Mac-App in einer Sandbox**, kann sie die Einstellungen einer anderen App so nicht lesen. Liefere dann ein letztes Update der alten App aus, das die Einstellungen in eine gemeinsame App Group oder eine Datei exportiert, die die neue App lesen darf, oder lass Nutzer exportieren und importieren.

### Was du nicht migrieren kannst: System-Extensions

Eine System-Extension unter macOS wird über ihre Bundle-ID identifiziert, und nur die App, die sie installiert hat, darf sie entfernen. Die Kamera-Extension von Mirror Howl ist von `app.subclip.mirrorhowl.mac.camera` nach `com.prosamik.mirrorhowl.mac.camera` umgezogen, also hat macOS nach dem Update zwei Kameras namens „Mirror Howl Camera“, bis die alte weg ist. Die neue App fragt einmal nach (Commit `3edb70e`, nur wenn sie aus `/Applications` läuft):

```swift
@MainActor static func retireOldCamera() {
    let doneKey = "retiredLegacyCamera"
    guard !UserDefaults.standard.bool(forKey: doneKey) else { return }
    UserDefaults.standard.set(true, forKey: doneKey)
    for old in oldAppIDs {
        let id = old + ".camera"
        guard id != CameraExtensionInstaller.extensionID else { continue }
        let request = OSSystemExtensionRequest.deactivationRequest(forExtensionWithIdentifier: id, queue: .main)
        request.delegate = RetireDelegate.shared
        OSSystemExtensionManager.shared.submitRequest(request)
    }
}
```

macOS kann das ablehnen, weil die Extension einer anderen App gehört. Deshalb steht im [Install](https://github.com/proSamik/mirror-howl#install)-Abschnitt der README, dass Nutzer vor dem Update in den Einstellungen der alten App unter „Mac Camera“ auf **Uninstall** klicken sollen. So sieht die Extension-Liste auf einem Mac aus, der viele Builds hinter sich hat (Team-ID ersetzt):

```bash
systemextensionsctl list | grep -i camera
```

```text
*	*	<team-id>	com.prosamik.mirrorhowl.mac.camera (0.4.0/9)	Mirror Howl Camera	[activated enabled]
		<team-id>	app.subclip.mirrorhowl.mac.camera (0.3.2/7)	Mirror Howl Camera	[terminated waiting to uninstall on reboot]
		<team-id>	app.subclip.mirrorhowl.mac.camera (0.3.3/8)	Mirror Howl Camera	[terminated waiting to uninstall on reboot]
		<team-id>	app.subclip.devicemirroring.MirrorMac.Camera (0.1.0/4)	Device Mirroring Camera	[terminated waiting to uninstall on reboot]
```

Die alten sind schon deaktiviert und verschwinden beim nächsten Neustart. (Die echte Liste hatte elf alte Zeilen, darunter der erste Name des Projekts, „Device Mirroring“.)

## iPhone und iPad: die App Group zur Laufzeit finden

Eine iOS-App kann den Container einer anderen App nicht lesen, es gibt also keinen Kopierschritt: Das neue Mirror Howl installiert sich als neue App, Nutzer koppeln es einmal und löschen die alte. Geändert habe ich aber, wie die App und ihre Extensions ihren gemeinsamen Speicher finden.

Mirror Howl hat drei Targets, die Daten teilen: die App, die Extension für die Bildschirmübertragung und die Share-Extension. Das Kopplungs-Token teilen sie über eine App Group. Der alte Code hat die Group-ID aus der Info.plist gelesen (`MirrorAppGroup`). Das bricht bei Sideload-Kopien: AltStore und Sideloadly signieren die App mit deiner Apple-ID neu und geben der App, ihren Extensions und ihrer App Group **neue IDs**, von denen die Info.plist nichts weiß. Dann kann die Bildschirmfreigabe die Kopplung nicht lesen.

Der Fix (Commit `17295a7`, `Apps/MirrorHowlShared/SharedSettings.swift`) probiert zuerst die Info.plist, dann die Gruppen, mit denen die App tatsächlich signiert wurde, und nimmt die erste, für die iOS einen Container hat:

```swift
static let appGroup: String? = {
    let fromInfo = Bundle.main.object(forInfoDictionaryKey: "MirrorAppGroup") as? String
    let candidates = (fromInfo.map { [$0] } ?? []) + provisionedAppGroups().filter { $0 != fromInfo }
    let usable = candidates.first { FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: $0) != nil }
    return usable ?? fromInfo
}()

/// App Groups listed in this bundle's embedded.mobileprovision (none in App Store and TestFlight builds).
static func provisionedAppGroups() -> [String] {
    guard let url = Bundle.main.url(forResource: "embedded", withExtension: "mobileprovision"),
          let data = try? Data(contentsOf: url),
          let start = data.range(of: Data("<?xml".utf8)),
          let end = data.range(of: Data("</plist>".utf8), in: start.lowerBound..<data.endIndex),
          let plist = try? PropertyListSerialization.propertyList(from: data[start.lowerBound..<end.upperBound], format: nil),
          let entitlements = (plist as? [String: Any])?["Entitlements"] as? [String: Any],
          let groups = entitlements["com.apple.security.application-groups"] as? [String] else { return [] }
    return groups.filter { !$0.contains("*") }
}
```

Warum das funktioniert:

- `embedded.mobileprovision` ist ein signierter CMS-Blob mit einer einfachen XML-Property-List darin. Es reicht also, von `<?xml` bis `</plist>` auszuschneiden, um sie ohne CMS-Parser zu lesen.
- Jede neu signierte Kopie enthält das Profil, das das Sideload-Tool erstellt hat, mit der Gruppe, die es registriert hat. Jedes Target (App und Extensions) liest sein eigenes Profil und landet bei derselben Gruppe.
- `containerURL(forSecurityApplicationGroupIdentifier:)` gibt nil zurück, wenn die App für eine Gruppe nicht berechtigt ist, ein veralteter Info.plist-Wert wird also sicher übersprungen.
- App-Store- und TestFlight-Builds haben kein `embedded.mobileprovision` und nutzen wie bisher die Info.plist.

Laut README wurde das „mit einer neu signierten Kopie mit anderer App Group getestet“. Die Darwin-Notifications zwischen App und Extension nutzen dieselbe Gruppe als Präfix, ziehen also mit.

Für die Release-IPA signiert das Build-Skript App und Extensions ad hoc **mit** dem App-Group-Entitlement, damit Sideload-Tools wissen, dass die Targets eine Gruppe teilen (siehe [Wie du eine notarisierte DMG, eine Sideload-IPA und eine APK in einem GitHub-Release auslieferst](/blogs/notarized-dmg-sideload-ipa-apk-github-release)):

```bash
codesign -d --entitlements - --xml Payload/MirrorHowl.app | plutil -p -
```

```text
{
  "com.apple.security.application-groups" => [
    0 => "group.com.prosamik.mirrorhowl"
  ]
}
```

## Android: applicationId geändert, namespace nicht

![Diagramm: Unter Android hat sich die applicationId geändert, der namespace nicht. build.gradle.kts hat namespace io.github.prosamik.mirrorhowl und applicationId com.prosamik.mirrorhowl. Die applicationId wird zum Package auf dem Handy und dient zum Installieren, Aktualisieren und Deinstallieren; im namespace leben Code und R-Klasse, die Activity ist also io.github.prosamik.mirrorhowl.ui.MainActivity. am start mit $PACKAGE/.ui.MainActivity wird zu com.prosamik.mirrorhowl.ui.MainActivity aufgelöst, einer Klasse, die es nicht gibt; am start mit dem vollen Klassennamen io.github.prosamik.mirrorhowl.ui.MainActivity funktioniert, der Fix in Commit 77001f5.](https://cdn.prosamik.com/blogs/change-bundle-id-without-losing-settings-ios-macos-android/android-applicationid-namespace-20261212.webp)

Android hat zwei Namen, die sich ähneln. Googles Seite [Configure the app module](https://developer.android.com/build/configure-app-module) formuliert es so: Die Application-ID „identifiziert deine App eindeutig auf dem Gerät und im Google Play Store“, während der Namespace „als Kotlin- oder Java-Package-Name für die generierten R- und BuildConfig-Klassen verwendet wird“. Sie warnt auch: „Sobald du deine App veröffentlicht hast, solltest du die Application-ID nie mehr ändern“, weil der Store sie als andere App behandelt.

Die Android-App von Mirror Howl ist nicht bei Google Play (sie kommt als APK auf GitHub), also war die Änderung der ID vertretbar, auf Kosten dessen, dass Nutzer die neue App installieren und die alte deinstallieren. Commit `6d6975b` hat nur die ID und die Version geändert:

```diff
 android {
     namespace = "io.github.prosamik.mirrorhowl"
     defaultConfig {
-        applicationId = "io.github.prosamik.mirrorhowl"
+        applicationId = "com.prosamik.mirrorhowl"
-        versionCode = 3
-        versionName = "0.3.2"
+        versionCode = 4
+        versionName = "0.4.0"
```

Weil `namespace` bleibt, wandert keine Kotlin-Datei und kein Import ändert sich. Die gebaute APK bestätigt die Trennung: Das Package ist die neue ID, die Activity behält den alten Package-Namen:

```bash
aapt2 dump badging Mirror-Howl-0.4.0.apk | grep -E "^package|launchable-activity"
```

```text
package: name='com.prosamik.mirrorhowl' versionCode='4' versionName='0.4.0' platformBuildVersionName='17' platformBuildVersionCode='37' compileSdkVersion='37' compileSdkVersionCodename='17'
launchable-activity: name='io.github.prosamik.mirrorhowl.ui.MainActivity'  label='' icon=''
```

### Der Bug: ein relativer Activity-Name

`scripts/install-android.sh` baut, installiert und öffnet die App. Commit `4a712b8` hat den Package-Namen darin aktualisiert, aber die Startzeile nutzte noch einen relativen Klassennamen:

```bash
PACKAGE="com.prosamik.mirrorhowl"
"$ADB" -s "$DEVICE" shell am start -n "$PACKAGE/.ui.MainActivity" >/dev/null
```

In `am start -n` wird eine Klasse, die mit `.` beginnt, gegen das Package aufgelöst, und das ist jetzt die Application-ID. Android sucht also nach `com.prosamik.mirrorhowl.ui.MainActivity`. Diese Klasse gibt es nicht. Auf dem Handy:

```bash
adb shell am start -n com.prosamik.mirrorhowl/.ui.MainActivity
```

```text
Starting: Intent { cmp=com.prosamik.mirrorhowl/.ui.MainActivity }
Error type 3
Error: Activity class {com.prosamik.mirrorhowl/com.prosamik.mirrorhowl.ui.MainActivity} does not exist.
```

Das Skript hat die Ausgabe nach `/dev/null` geschickt, die Installation sah also gut aus, und die App ging einfach nicht auf. Commit `77001f5` nutzt den vollen Klassennamen:

```diff
-"$ADB" -s "$DEVICE" shell am start -n "$PACKAGE/.ui.MainActivity" >/dev/null
+"$ADB" -s "$DEVICE" shell am start -n "$PACKAGE/io.github.prosamik.mirrorhowl.ui.MainActivity" >/dev/null
```

Noch robuster ist es, Android nach der Launcher-Activity zu fragen, statt sie fest einzutragen:

```bash
adb shell cmd package resolve-activity --brief -a android.intent.action.MAIN -c android.intent.category.LAUNCHER com.prosamik.mirrorhowl
```

```text
priority=0 preferredOrder=0 match=0x108000 specificIndex=-1 isDefault=false
com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.ui.MainActivity
```

In der `AndroidManifest.xml` werden relative Namen wie `.ui.MainActivity` gegen den **namespace** aufgelöst, das Manifest war also in Ordnung. Nur externe Tools, die das Package nutzen (adb, Deep Links mit expliziten Komponenten, Intents anderer Apps), brauchen den vollen Namen.

**Warum Android-Nutzer die alte App deinstallieren müssen:** Eine andere Application-ID ist eine andere App. Die neue APK installiert sich neben der alten; sie kann sie weder aktualisieren noch ihre Daten lesen.

## Panda Stream: Wenn du nicht migrieren kannst, sag es

Panda Stream 1.2.0 hat die IDs beider Apps geändert und bewusst nichts migriert:

- **iPad:** Stream-Keys, der Identitätsschlüssel des Geräts und die vertrauenswürdigen Geräte liegen in der Keychain (`KeychainStore` in `StudioSecurity/SecureStore.swift`). Keychain-Einträge gehören zur Access Group der App, die sich aus Team und Bundle-ID ergibt, also sieht die neue App sie nicht.
- **Mac:** Panda Stream Sender braucht die Berechtigung für Bildschirmaufnahme, die macOS pro App vergibt. Eine neue ID fragt erneut.
- **YouTube-Anmeldung:** Google-OAuth-Clients für iOS sind an eine Bundle-ID gebunden. Mit 1.2.0 läuft die Anmeldung deshalb über einen Client, den Nutzer für die Bundle-ID anlegen, die sie selbst nutzen.

Der [Download](https://github.com/proSamik/panda-stream#download)-Abschnitt der README sagt es deshalb klar: Ab 1.2.0 haben die Apps neue Bundle-IDs (`com.prosamik.pandastream` auf dem iPad, `com.prosamik.pandastream.sender` auf dem Mac) und installieren sich als neue Apps. Bildschirmaufnahme erneut erlauben, iPad und Mac einmal neu koppeln, den Stream-Key neu eingeben und dann die alten Kopien löschen. Klare Upgrade-Schritte sind besser als eine halb funktionierende Migration. Die Projektseite findest du unter [/projects/panda-stream](/projects/panda-stream).

## Checkliste für deinen eigenen Bundle-ID-Wechsel

1. **Erfasse alles, was an der ID hängt:** Einstellungen, Container, App Groups, Keychain Access Groups, iCloud-Container, Push-Topics, URL-Schemes und Universal Links, System-Extensions, Datenschutzfreigaben, OAuth-Clients, Store-Einträge, Crash- und Analytics-Projekte.
2. **Pack das Präfix in eine Variable** und leite jedes Target und jede Gruppe davon ab.
3. **Mac ohne Sandbox:** Kopiere die alte Preferences-Domain einmal, ganz am Anfang, ohne zu überschreiben. Logge, wie viele Schlüssel du kopiert hast.
4. **System-Extensions auf dem Mac:** Bitte um Deaktivierung der alten und sag Nutzern, dass sie sie vorher aus der alten App deinstallieren sollen.
5. **iOS:** Löse App Groups zur Laufzeit auf; plane ein erneutes Koppeln oder Anmelden ein; überleg dir ein letztes Update der alten App, das Nutzer zum Umzug auffordert.
6. **Android:** Ändere `applicationId`, behalte `namespace`, durchsuche deine Skripte nach Activity-Namen mit `/.` und erhöhe `versionCode`.
7. **Erhöhe die Version** (Mirror Howl ging von 0.3.3 auf 0.4.0, Panda Stream von 1.1.1 auf 1.2.0) und schreib die Upgrade-Schritte in Release Notes und README.

## Fehlerbehebung

| Fehler oder Symptom | Ursache | Lösung |
|---|---|---|
| `Error: Activity class {com.prosamik.mirrorhowl/com.prosamik.mirrorhowl.ui.MainActivity} does not exist.` | Relativer Klassenname wurde gegen die neue Application-ID aufgelöst | Vollen Klassennamen nutzen oder `cmd package resolve-activity` |
| Das Android-Installationsskript läuft durch, aber die App geht nicht auf | Der `am start`-Fehler landete in `/dev/null` | Nicht stummschalten; die Ausgabe prüfen |
| Zwei „Mirror Howl Camera“-Geräte nach dem Update | Die System-Extension der alten App ist noch installiert | Aus der alten App deinstallieren, dann aus der neuen installieren |
| `[terminated waiting to uninstall on reboot]` in `systemextensionsctl list` | Alte Extension-Versionen sind schon deaktiviert | Mac neu starten |
| Die Bildschirmfreigabe in einer Sideload-IPA kann die Kopplung nicht lesen | Fest eingetragene App-Group-ID, die das Signier-Tool geändert hat | Die Gruppe zur Laufzeit aus `embedded.mobileprovision` ermitteln |

## Wenn du dafür einen KI-Agenten einsetzt

Agenten sind gut darin, Bezeichner quer durch ein Projekt umzubenennen, und schlecht darin, zu merken, was die Umbenennung außerhalb des Projekts kaputt gemacht hat. Lass ihn das prüfen:

- Fordere eine Liste aller Stellen an, an denen eine ID vorkommt (`grep -rn "old.prefix"` über Code, Skripte, Doku, CI), nicht nur im Xcode-Projekt.
- Lass ihn die Installationsskripte auf einem echten Gerät ausführen und die Ausgabe lesen; lass ihn keine Fehler stummschalten.
- Lass ihn nie Signierdateien, Profile oder Werte aus `Signing.local.xcconfig` committen. Team-IDs und Schlüssel gehören nicht in den Chat.

```text
We are changing the bundle ID prefix from <old-prefix> to <new-prefix>.
1. List every file and line that contains <old-prefix> (code, project files, scripts, docs, CI), grouped by platform.
2. For Android, show applicationId and namespace and every `am start` or component name in scripts.
3. Propose the changes, but do not edit signing files, profiles or local xcconfig files.
4. Write the user-facing upgrade steps: what carries over and what users must redo.
```

## Häufige Fragen

### Kann ich die Bundle-ID einer App ändern, die schon im App Store ist?

Nicht für denselben App-Eintrag. Eine andere Bundle-ID ist in App Store Connect eine andere App, Nutzer würden sie also separat installieren. Sinnvoll ist die Änderung vor dem ersten Store-Release oder bei Apps, die außerhalb des Stores verteilt werden.

### Verlieren Nutzer ihre Einstellungen, wenn ich die Bundle-ID ändere?

Ja, außer du migrierst sie. Eine Mac-App ohne Sandbox kann die alte Preferences-Domain beim ersten Start kopieren. iOS-Apps können die Daten der alten App nicht lesen, plan also ein, dass Nutzer sich neu anmelden oder neu koppeln.

### Was ist der Unterschied zwischen applicationId und namespace unter Android?

Die Application-ID identifiziert die App auf dem Gerät und bei Google Play. Der Namespace ist das Package deines Codes und der generierten R- und BuildConfig-Klassen. Du kannst die ID ändern und den Namespace behalten, so wie Mirror Howl es gemacht hat.

### Warum meldet am start „Activity class does not exist“, nachdem ich die applicationId geändert habe?

Ein Klassenname, der mit einem Punkt beginnt, wird gegen die Application-ID aufgelöst. Liegt dein Code noch im alten Package, übergib den vollen Klassennamen oder frag Android mit `cmd package resolve-activity` nach der Launcher-Activity.

### Wie funktionieren gesideloadete iOS-Apps weiter, wenn sich die App Group ändert?

Lies die App Group zur Laufzeit aus der `embedded.mobileprovision` der App und nimm die erste Gruppe mit Container, statt einer festen ID aus der Info.plist.

### Muss ich die Version erhöhen, wenn ich die Bundle-ID ändere?

Das Betriebssystem verlangt es nicht, aber deine Nutzer und deine Release Notes schon. Behandle es als Breaking Change und nimm eine neue Minor- oder Major-Version.

## Nächste Schritte

Die vollständigen Upgrade-Hinweise stehen im [Install](https://github.com/proSamik/mirror-howl#install)-Abschnitt von Mirror Howl und im [Download](https://github.com/proSamik/panda-stream#download)-Abschnitt von Panda Stream, den Code findest du im [Mirror-Howl-Repo](https://github.com/proSamik/mirror-howl). Die Release-Seite (Signieren, Notarisieren, Sideload-IPA und APK) steht in [Wie du eine notarisierte DMG, eine Sideload-IPA und eine APK in einem GitHub-Release auslieferst](/blogs/notarized-dmg-sideload-ipa-apk-github-release). Wenn du in den App Store auslieferst, lies [Wie du eine iOS-App im App Store veröffentlichst](/blogs/publish-ios-app-app-store-step-by-step).

Wenn du ein Update-Walkthrough für deine Nutzer aufnimmst: [Subclip](subclip:inline-update-walkthrough) ist ein KI-Videoeditor mit einer macOS-App, der die Aufnahme in einen kurzen Clip verwandelt. Und wenn du Entwickler-Guides wie diesen schreibst, trackt [Rankizz](rankizz:inline-guide-tracking), ob sie für „change bundle id ios“ ranken und von KI-Suchen zitiert werden.
