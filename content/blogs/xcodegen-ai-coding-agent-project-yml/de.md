---
title: XcodeGen mit einem KI-Coding-Agent nutzen (project.yml, DEBUG-Flag, Launch-Argumente und Signing)
seoTitle: XcodeGen mit KI-Coding-Agent nutzen: Anleitung
description: Claude Code oder Codex bearbeitet deine iOS-App mit XcodeGen: project.yml, das fehlende DEBUG-Flag, Entitlements, Launch-Argumente und Signing per API-Key.
category: Apple App Store
publishedAt: 2026-12-01T02:13:54+05:30
updatedAt: 2026-12-01T02:13:54+05:30
order: 100
readTime: 13 min
primaryKeyword: xcodegen tutorial
keywords: [xcodegen debug flag, xcodegen project.yml beispiel, swift_active_compilation_conditions xcodegen, xcodegen entitlements, xcodegen swift package, xcodebuild allowprovisioningupdates api key, claude code ios app, codex ios xcode projekt, xcodegen cannot find in scope, xcodebuild generic platform ios]
related: [test-iphone-app-from-mac-debug-api-devicectl, sign-in-with-apple-better-auth-ios-web, launch-ios-app-app-store-connect-api-agent, build-video-editor-app-iphone-swiftui]
subclipBlurb: Subclips KI-Videoeditor für das iPhone entsteht aus einer einzigen project.yml, deshalb konnte Claude Code Dateien, Pakete und Capabilities ergänzen, ohne das Xcode-Projekt von Hand anzufassen.
rankizzBlurb: Rankizz zeigt dir, ob deine iOS- und Xcode-Anleitungen in Google ranken und von KI-Suchen zitiert werden, mit Web-App, REST-API und MCP-Server.
---

Ein KI-Coding-Agent bearbeitet Text gut und `project.pbxproj` schlecht. XcodeGen löst das: Das ganze Xcode-Projekt wird aus einer kurzen `project.yml` generiert. Der Agent ändert also nur YAML und Swift-Dateien, führt `xcodegen generate` aus und baut im Terminal. Nach dieser Anleitung hast du eine funktionierende `project.yml` für eine SwiftUI-App mit Swift-Paketen, Ordner-Ressourcen, Entitlements und Info.plist-Keys, die eine Debug-Einstellung, die XcodeGen nicht für dich setzt, und einen Build, der sich mit einem App-Store-Connect-API-Key selbst signiert, wenn in Xcode niemand angemeldet ist.

Das ist das Setup hinter dem AI Video Editor von Subclip, den Claude Code in drei Tagen gebaut hat. Jeder Fehler unten ist in diesem Build wirklich aufgetreten. IDs und Bundle-Namen sind Platzhalter.

![Diagramm: project.yml (Targets, Pakete, Entitlements, Info.plist und die Debug-Einstellung SWIFT_ACTIVE_COMPILATION_CONDITIONS) geht in xcodegen generate, das nach jeder neuen Datei und jeder YAML-Änderung läuft und die .xcodeproj schreibt, generierte Ausgabe, die nie von Hand bearbeitet wird. xcodebuild baut sie für generic/platform=iOS mit eigenem Derived-Data-Pfad, -allowProvisioningUpdates und einem App-Store-Connect-API-Key, und devicectl installiert und startet sie mit Argumenten hinter einem doppelten Bindestrich. Der Agent bearbeitet nur Swift-Quellen und project.yml; bei einer neuen Datei wird neu generiert, sonst meldet der Build "cannot find X in scope".](https://cdn.prosamik.com/blogs/xcodegen-ai-coding-agent-project-yml/xcodegen-loop-diagram-20261201.webp)

## Warum XcodeGen zu einem Agenten passt

- **Das Projekt ist lesbar.** Die `project.yml` der echten App hat 84 Zeilen. Ein Agent kann sie komplett lesen, und du auch, wenn du seine Änderung prüfst.
- **Änderungen sind prüfbare Diffs.** Eine Capability hinzuzufügen sind drei Zeilen YAML, kein Block generierter IDs in einer `.pbxproj`.
- **Kein Merge-Chaos in der Projektdatei.** Wenn zwei Agenten gleichzeitig Dateien anlegen, streiten sie nicht um die Projektdatei. Beide generieren einfach neu.
- **Ein Befehl repariert alles.** Wenn das Xcode-Projekt in einem komischen Zustand landet, generierst du es neu.

Der Haken: Die Oberfläche von Xcode ist nicht mehr die Quelle der Wahrheit. Eine Einstellung, die du im Xcode-Editor änderst, ist beim nächsten `xcodegen generate` weg. Sag dem Agenten (und dir selbst), dass nur `project.yml` geändert wird.

## Die kurze Antwort

1. `brew install xcodegen`, `project.yml` schreiben (Beispiel in Schritt 1), `xcodegen generate` ausführen.
2. Prüfe, dass `xcodegen generate` nicht `No "debug config" settings found` ausgibt. Falls doch, setz `SWIFT_ACTIVE_COMPILATION_CONDITIONS: DEBUG` selbst in der Debug-Config, sonst wird `#if DEBUG`-Code nie mitkompiliert.
3. Entitlements und Info.plist-Keys gehören in die `project.yml` (`entitlements.properties`, `info.properties`).
4. Nach jeder neuen Swift-Datei neu generieren, dann bauen mit `xcodebuild -destination 'generic/platform=iOS' -derivedDataPath <dir> -allowProvisioningUpdates`. Ist auf dem Mac kein Apple-Account in Xcode angemeldet, kommen `-authenticationKeyPath`, `-authenticationKeyID` und `-authenticationKeyIssuerID` dazu.
5. Test-Hooks liest du aus Launch-Argumenten innerhalb von `#if DEBUG` und übergibst sie mit `devicectl ... -- -flag 1`.

## Womit ich das getestet habe

| Punkt | Wert |
|---|---|
| XcodeGen | 2.44.1, ein eigenständiges Binary in `/usr/local/bin` (das ist wichtig, siehe Schritt 2) |
| Xcode | 27.2, bei den meisten Arbeiten nur Builds über die Kommandozeile |
| App | SwiftUI, Swift 6, iOS 18 und neuer, iPhone und iPad |
| Pakete | Ein lokales Swift-Paket plus vier externe (Auth, Analytics, ZIP, Käufe) |
| Agent | Claude Code im Terminal |
| Platzhalter | `app.example`, `MyApp`, `<team-id>`, `<asc-key-id>`, `<issuer-id>`, `<device-id>` |

## Schritt 1: Die project.yml schreiben

Das ist eine gekürzte Version der echten Datei. Sie deckt ab, was eine App normalerweise braucht:

```yaml
name: MyApp
options:
  bundleIdPrefix: app.example
  deploymentTarget:
    iOS: "18.0"
settings:
  base:
    DEVELOPMENT_TEAM: <team-id>
    CODE_SIGN_STYLE: Automatic
    SWIFT_VERSION: "6.0"
    TARGETED_DEVICE_FAMILY: "1,2"        # iPhone and iPad
packages:
  MyCore:
    path: MyCore                          # local Swift package
  RevenueCat:
    url: https://github.com/RevenueCat/purchases-ios-spm.git
    from: 5.43.0
targets:
  MyApp:
    type: application
    platform: iOS
    sources:
      - path: Sources
      - path: Resources/web               # copied as a folder, not as loose files
        type: folder
        buildPhase: resources
    dependencies:
      - package: MyCore
      - package: RevenueCat
        product: RevenueCat
    entitlements:
      path: MyApp.entitlements
      properties:
        com.apple.developer.applesignin: [Default]
    info:
      path: Info.plist
      properties:
        CFBundleDisplayName: My App
        UILaunchScreen: {}
        ITSAppUsesNonExemptEncryption: false
        UISupportedInterfaceOrientations: [UIInterfaceOrientationPortrait]
        UISupportedInterfaceOrientations~ipad: [UIInterfaceOrientationPortrait, UIInterfaceOrientationPortraitUpsideDown, UIInterfaceOrientationLandscapeLeft, UIInterfaceOrientationLandscapeRight]
        NSAppTransportSecurity:
          NSAllowsLocalNetworking: true
        NSCameraUsageDescription: Record yourself with the teleprompter.
    settings:
      base:
        PRODUCT_BUNDLE_IDENTIFIER: app.example.myapp
        GENERATE_INFOPLIST_FILE: NO
        SWIFT_STRICT_CONCURRENCY: minimal
      configs:
        Debug:
          SWIFT_ACTIVE_COMPILATION_CONDITIONS: DEBUG
```

Dann:

```bash
xcodegen generate
```

Nach ein, zwei Sekunden siehst du `Created project at .../MyApp.xcodeproj` und danach keine `No "... config" settings found`-Zeilen (Schritt 2). XcodeGen schreibt `.xcodeproj`, `Info.plist` und die `.entitlements`-Datei aus dem YAML, behandle also alle drei als generiert. Ich lasse das generierte Projekt der Bequemlichkeit halber trotzdem in Git (die `.gitignore` erklärt das in einem Kommentar), aber niemand bearbeitet es von Hand.

Ein paar Entscheidungen, die ich kurz erkläre:

- **`type: folder` für Web-Assets.** Die App liefert einen Web-Renderer mit verschachtelten Ordnern aus. Als Ordnerreferenz behält er seine Pfade. Als normale Quellen würde jede Datei flach ins Bundle kopiert.
- **iPad-Ausrichtungen.** Mit `TARGETED_DEVICE_FAMILY: "1,2"` braucht der iPad-Build alle vier Ausrichtungen, sonst wird der App-Store-Upload abgelehnt. Das iPhone kann beim Hochformat bleiben.
- **Usage Descriptions stehen hier.** Texte für Kamera, Mikrofon, Fotos, Sprache und lokales Netzwerk liegen alle in `info.properties`, damit ein Reviewer jeden Berechtigungstext an einer Stelle lesen kann.

## Schritt 2: DEBUG zum Laufen bringen

Das war der verwirrendste Bug des ganzen Builds. Mein Debug-Build sollte für Exporte die Anmeldung überspringen, mit Code wie diesem:

```swift
#if DEBUG
if ProcessInfo.processInfo.arguments.contains("-testSignedIn") { return true }
#endif
```

Es hat nie funktioniert. Die Export-Route antwortete immer wieder "Exporting needs the user to sign in on the phone". Der Grund: Die generierte Debug-Konfiguration definierte die Compilation Condition `DEBUG` nicht, also fehlte jeder `#if DEBUG`-Block stillschweigend im Build.

Normalerweise ergänzt XcodeGen `DEBUG` (und die anderen üblichen Debug-Defaults) aus seinen eingebauten Setting-Presets, die in einem Ordner `share/xcodegen` neben dem Binary liegen. Mein `xcodegen` war ein eigenständiges Binary, das ohne diesen Ordner nach `/usr/local/bin` kopiert wurde, also fand es die Presets nicht. Es sagt das auch, nur in einer Ausgabe, die man leicht überliest:

```text
Created project at .../MyApp.xcodeproj
No "base" settings found
No "debug config" settings found
No "release config" settings found
No "iOS" settings found
```

Ich habe es beim Schreiben nachgestellt: Eine minimale `project.yml`, mit diesem Binary generiert, hat null `SWIFT_ACTIVE_COMPILATION_CONDITIONS`-Einträge. Sauber behebst du das, indem du XcodeGen per Homebrew neu installierst, das bringt die Presets mit. Die Condition explizit zu setzen funktioniert bei jeder Installation, und genau das macht die App:

```yaml
    settings:
      configs:
        Debug:
          SWIFT_ACTIVE_COMPILATION_CONDITIONS: DEBUG
```

Zum Prüfen baust du Debug und rufst etwas auf, das nur unter `#if DEBUG` existiert. In meiner App ist das eine Screenshot-Route. Gibt sie `not found` zurück, ist das Flag nicht gesetzt. Das Testsystem fürs Gerät, das auf diesen Routen aufbaut, steht in [eine iPhone-App vom Mac aus testen mit Debug-API und devicectl](/blogs/test-iphone-app-from-mac-debug-api-devicectl).

## Schritt 3: Nach jeder neuen Datei neu generieren

XcodeGen scannt beim Generieren `Sources/`. Eine Datei, die danach entsteht, ist für den Build unsichtbar:

```text
/.../Sources/UI/EditorView.swift:125:25: error: cannot find 'CanvasOverlay' in scope
** BUILD FAILED **
```

`CanvasOverlay.swift` lag auf der Platte. Sie war nur noch nicht im Projekt. Führ `xcodegen generate` aus und bau noch mal. Schreib das als feste Regel in die Anweisungen des Agenten, denn der Fehler sieht wie ein Code-Bug aus, und sonst fängt der Agent an, die Aufrufstelle zu "reparieren":

```text
After creating, renaming or deleting any Swift file, or editing project.yml,
run `xcodegen generate` before building. Never edit the .xcodeproj directly.
```

## Schritt 4: Im Terminal an einem vorhersehbaren Ort bauen

Bau für ein beliebiges iOS-Gerät, mit eigenem Derived-Data-Ordner, und behalte nur die Zeilen, auf die es ankommt:

```bash
xcodegen generate
xcodebuild -project MyApp.xcodeproj -scheme MyApp -configuration Debug \
  -destination 'generic/platform=iOS' -derivedDataPath build/dd \
  -allowProvisioningUpdates build 2>&1 | grep -E "error:|BUILD (SUCCEEDED|FAILED)" | sort -u
```

- **`generic/platform=iOS`** kompiliert für Geräte, ohne dass ein bestimmtes iPhone angeschlossen sein muss. Damit ist es ein guter reiner Compile-Check.
- **`-derivedDataPath`** legt die `.app` an einen Pfad, den du kennst (`build/dd/Build/Products/Debug-iphoneos/MyApp.app`). So hängen Install-Befehle nicht von den Hash-Ordnern in Xcode ab. Nachdem das Projekt in einen neuen Ordner umgezogen war, landeten Builds in einem frischen Derived-Data-Ordner, alte Build-Produkte konnten sich also nicht einmischen.
- **Das grep** hält hunderte Zeilen Build-Log aus dem Kontext des Agenten fern. Der Agent braucht nur Fehler und das Urteil.

Zeigt der Editor Fehler wie `No such module`, während der Terminal-Build durchläuft, liegt das am Index von Xcode und nicht am Build. Es verschwindet, sobald die Pakete aufgelöst sind. Vertrau auf `BUILD SUCCEEDED`.

## Schritt 5: Namenskonflikte mit SwiftUI

Generierte Projekte ändern die Regeln von Swift nicht, aber Agenten legen schnell viele Typen an. Meine App hatte einen eigenen `TimelineView` (die Timeline im Editor). Als der Agent später für eine Animation `TimelineView(.animation)` aus SwiftUI benutzte, nahm der Compiler den Typ der App:

```text
error: missing argument label 'model:' in call
error: missing arguments for parameters 'pps', 'onSelect', 'onAnnotation' in call
```

Die Lösung war, ihn zu qualifizieren:

```swift
SwiftUI.TimelineView(.animation) { context in
    // ...
}
```

Noch besser: Nenn eigene Typen nicht wie SwiftUI-Views (`TimelineView`, `Canvas`, `Layout`), denn jeder neue Screen, den ein Agent schreibt, kann auf denselben Konflikt laufen.

## Schritt 6: Capabilities im YAML ergänzen, dann mit API-Key signieren

Sign in with Apple hinzuzufügen waren drei Zeilen unter `entitlements.properties`. Der nächste Build schlug fehl:

```text
error: No Accounts: Add a new account in Accounts settings.
error: Provisioning profile "iOS Team Provisioning Profile: *" doesn't include the com.apple.developer.applesignin entitlement.
```

Auf dem Mac war kein Apple-Account unter **Xcode, Settings, Accounts** angemeldet, also fiel Xcode auf das Wildcard-Team-Profil zurück, und Wildcard-Profile können Sign in with Apple nicht enthalten. Statt mich in Xcode anzumelden, ließ ich `xcodebuild` sich mit dem App-Store-Connect-API-Key authentifizieren, den ich schon für Uploads nutze:

```bash
xcodebuild -project MyApp.xcodeproj -scheme MyApp -configuration Debug \
  -destination 'generic/platform=iOS' -derivedDataPath build/dd -allowProvisioningUpdates \
  -authenticationKeyPath ~/.appstoreconnect/private_keys/AuthKey_<asc-key-id>.p8 \
  -authenticationKeyID <asc-key-id> -authenticationKeyIssuerID <issuer-id> build
```

Du solltest `BUILD SUCCEEDED` sehen, und Xcode legt ein app-spezifisches Profil mit der Capability an. Danach nutzte jeder Build der Session dieselben drei Flags, in einer Shell-Variable abgelegt, damit der Agent sie nicht jedes Mal neu tippen musste. Die Sign-in-with-Apple-Seite davon (App-IDs, Key, Server) steht in [Sign in with Apple auf einem Better-Auth-Server einrichten](/blogs/sign-in-with-apple-better-auth-ios-web), und wie du den API-Key anlegst, steht in [App Store Connect per API automatisieren](/blogs/launch-ios-app-app-store-connect-api-agent).

Lass die `.p8`-Datei außerhalb des Repos (meine liegt in `~/.appstoreconnect/private_keys/`) und ignoriere `*.p8`, `*.p12` und `*.mobileprovision` in der `.gitignore`. Gib dem Agenten den Pfad zum Key, nie den Inhalt des Keys im Chat.

## Schritt 7: Launch-Argumente für Test-Hooks

Test-Zustände gehören in Launch-Argumente. Sie gelten nur für einen Start und werden nie ausgeliefert. Lies sie innerhalb von `#if DEBUG`:

```swift
#if DEBUG
// "-skipOnboarding 1" also appears in UserDefaults' argument domain for this launch only.
if UserDefaults.standard.bool(forKey: "skipOnboarding") { onboarded = true }
#endif
```

Übergib sie im Terminal, hinter `--`:

```bash
xcrun devicectl device install app --device <device-id> build/dd/Build/Products/Debug-iphoneos/MyApp.app
xcrun devicectl device process launch --device <device-id> --terminate-existing \
  app.example.myapp -- -skipOnboarding 1 -testSignedIn 1
```

Ohne das `--` liest devicectl `-skipOnboarding` als eigene Option und bricht ab. Wenn du Xcode benutzt, kommen dieselben Argumente ins Scheme. XcodeGen kann Scheme-Argumente auch generieren, aber ich habe sie auf der Kommandozeile gelassen, wo der Agent sie pro Test setzt.

## Schritt 8: Den Ablauf in ein Skript packen

Der Agent hat dieselben vier Befehle dutzende Male ausgeführt. Ein Skript macht den Ablauf zu einer Zeile und Fehler leicht erkennbar:

```bash
#!/bin/zsh
# dev.sh [launch args...]   regenerate, build, install and launch on the test phone
set -e
xcodegen generate >/dev/null
xcodebuild -project MyApp.xcodeproj -scheme MyApp -configuration Debug \
  -destination 'generic/platform=iOS' -derivedDataPath build/dd -allowProvisioningUpdates \
  $ASC_KEY_FLAGS build 2>&1 | grep -E "error:|BUILD (SUCCEEDED|FAILED)" | sort -u
xcrun devicectl device install app --device $TEST_DEVICE build/dd/Build/Products/Debug-iphoneos/MyApp.app >/dev/null
xcrun devicectl device process launch --device $TEST_DEVICE --terminate-existing app.example.myapp -- "$@"
```

Setz `ASC_KEY_FLAGS` und `TEST_DEVICE` in deinem Shell-Profil, nicht im Repo.

## Was zuerst schiefging

| Symptom | Ursache | Lösung |
|---|---|---|
| `#if DEBUG`-Hooks taten nichts, der Debug-Export verlangte weiter eine Anmeldung | XcodeGen fand seine Setting-Presets nicht, die Debug-Config hatte keine `DEBUG`-Condition | `SWIFT_ACTIVE_COMPILATION_CONDITIONS: DEBUG` unter `configs: Debug` oder XcodeGen mit Presets neu installieren |
| `cannot find 'CanvasOverlay' in scope` für eine vorhandene Datei | Neue Datei, Projekt nicht neu generiert | `xcodegen generate` nach jeder neuen Datei |
| `missing argument label 'model:' in call` bei `TimelineView(.animation)` | Der eigene `TimelineView` der App überdeckte den von SwiftUI | `SwiftUI.TimelineView` oder den eigenen Typ umbenennen |
| `No Accounts` und `Provisioning profile "iOS Team Provisioning Profile: *" doesn't include the com.apple.developer.applesignin entitlement` | Kein Apple-Account in Xcode, also kein app-spezifisches Profil | `-allowProvisioningUpdates` mit einem App-Store-Connect-API-Key |
| Upload würde für iPad abgelehnt | Universal-App mit nur hochformatigen iPad-Ausrichtungen | Alle vier `UISupportedInterfaceOrientations~ipad`-Werte |
| Editor zeigt `No such module`, Terminal-Build läuft durch | Der Index von Xcode hatte die Pakete noch nicht aufgelöst | Ignorieren und dem Build-Ergebnis vertrauen |

## Fehlerbehebung

| Symptom | Ursache | Lösung |
|---|---|---|
| `xcodegen generate` gibt `No "debug config" settings found` aus | Die Setting-Presets liegen nicht neben dem Binary | Mit Homebrew neu installieren oder Debug-Werte wie `SWIFT_ACTIVE_COMPILATION_CONDITIONS` selbst setzen |
| Eine in Xcode geänderte Einstellung ist verschwunden | `xcodegen generate` hat sie überschrieben | In `project.yml` eintragen |
| Von Hand ergänzte `Info.plist`-Keys sind weg | XcodeGen schreibt die `Info.plist` aus `info.properties` | Keys im YAML ergänzen |
| Paket nach dem Eintragen ins YAML nicht gefunden | Das Target führt es nicht unter `dependencies` auf | `- package: Name` ergänzen (und `product:`, wenn es mehrere gibt) |
| Ressourcen laden zur Laufzeit vom falschen Pfad | Als Quellen hinzugefügt, der Ordner wurde flachgezogen | `type: folder` mit `buildPhase: resources` |
| Build ist langsam und Logs fluten den Agenten | Das komplette Log wird ausgegeben | Mit grep auf `error:` und `BUILD` filtern |

## Sicherheit

- **Signing-Keys gehören weder ins Repo noch in den Chat.** Der `.p8`-Pfad steht in der Kommandozeile, die Datei bleibt in deinem Home-Ordner, die `.gitignore` deckt `*.p8`, `*.p12` und `*.mobileprovision` ab.
- **Test-Hooks aus dem Build halten.** Jeder Hook und jede Debug-Route steht in `#if DEBUG`. Prüf, dass `DEBUG` nur für Debug definiert ist. Bau vor dem Release einmal Release und kontrollier, dass die Hooks weg sind.
- **YAML-Diffs prüfen.** Eine Capability oder ein Usage-Text ändert, was die App darf. Sie sind im YAML kurz, also lies sie.
- **Keine Secrets in `info.properties`.** Alles dort landet im App-Bundle und ist für jeden lesbar, der die App lädt. Mehr dazu in [Secrets aus iOS-Apps und KI-Coding-Sessions heraushalten](/blogs/keep-secrets-out-of-ios-app-ai-coding-agents).

## Wenn du dafür einen KI-Agenten nutzt

- Sag ihm: nur `project.yml` und Swift-Dateien ändern, nach Dateiänderungen neu generieren, die `.xcodeproj` nie bearbeiten.
- Gib ihm das Build-Skript, damit er pro Build zwei Zeilen Ausgabe sieht statt hunderte.
- Lass ihn den Pfad zum Key lesen, nie den Key selbst. Die Signing-Flags können in einer Umgebungsvariable liegen, die er benutzt, ohne sie auszugeben.
- Wenn ein Build-Fehler ein Symbol nennt, das existiert, soll er neu generieren, bevor er am Code etwas ändert.
- Lass dir bei jeder neuen Capability, jedem Paket und jedem Berechtigungstext den YAML-Diff im Bericht zeigen.

## Mit einem Agenten testen

```text
In this repo: 1) Show me the Debug settings in project.yml and confirm that
SWIFT_ACTIVE_COMPILATION_CONDITIONS includes DEBUG. 2) Run xcodegen generate. 3) Build
with xcodebuild for generic/platform=iOS into build/dd and print only error lines and the
BUILD result. 4) Tell me the path of the built .app. Report each step as OK or the exact
error. Don't change anything else.
```

## Häufige Fragen

### Setzt XcodeGen das DEBUG-Flag automatisch?

Normalerweise ja, über seine Setting-Presets. Findet XcodeGen sie nicht (bei mir war es ein eigenständiges Binary ohne den Ordner `share/xcodegen`), gibt es `No "debug config" settings found` aus, und die Debug-Konfiguration hat keine `DEBUG`-Condition. Installier per Homebrew neu oder setz `SWIFT_ACTIVE_COMPILATION_CONDITIONS: DEBUG` unter `configs: Debug` selbst.

### Warum meldet mein Build "cannot find X in scope", obwohl die Datei existiert?

Die Datei wurde nach dem Generieren des Projekts angelegt. Führ `xcodegen generate` aus, damit die neue Datei ins Target kommt, und bau noch mal.

### Soll ich die generierte .xcodeproj committen?

Beides geht. Ich lasse sie der Bequemlichkeit halber in Git, behandle sie aber als generierte Ausgabe. Die `project.yml` ist die Quelle der Wahrheit, und niemand bearbeitet das Projekt von Hand.

### Wie füge ich mit XcodeGen Entitlements hinzu?

Setz unter dem Target `entitlements.path` und trag die Keys in `entitlements.properties` ein, zum Beispiel `com.apple.developer.applesignin: [Default]`. XcodeGen schreibt die `.entitlements`-Datei.

### Wie legt xcodebuild Provisioning-Profile ohne Apple-Account in Xcode an?

Übergib `-allowProvisioningUpdates` zusammen mit einem App-Store-Connect-API-Key: `-authenticationKeyPath`, `-authenticationKeyID` und `-authenticationKeyIssuerID`. Xcode legt dann das app-spezifische Profil an, das es braucht.

### Ist XcodeGen gut für KI-Coding-Agenten?

Ja. Der Agent bearbeitet eine kurze YAML-Datei statt einer generierten Projektdatei, Änderungen lassen sich leicht prüfen, und ein Befehl baut das Projekt von null neu auf.

## Nächste Schritte

Wie du den Build auf einem echten iPhone vom Terminal aus startest und prüfst, steht in [eine iPhone-App vom Mac aus testen mit Debug-API und devicectl](/blogs/test-iphone-app-from-mac-debug-api-devicectl). Die komplette App, zu der diese `project.yml` gehört, findest du unter [die Architektur des AI Video Editor von Subclip](/blogs/build-video-editor-app-iphone-swiftui), und für Uploads und TestFlight per Skript lies [App Store Connect per API automatisieren](/blogs/launch-ios-app-app-store-connect-api-agent). Die App ist der KI-Videoeditor für das iPhone von [Subclip](subclip:inline-xcodegen).
