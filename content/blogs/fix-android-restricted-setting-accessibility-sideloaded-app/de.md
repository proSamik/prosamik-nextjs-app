---
title: Wie du „Eingeschränkte Einstellung“ behebst, wenn du Bedienungshilfen für eine sideloaded Android-App aktivierst
seoTitle: „Eingeschränkte Einstellung“ bei Android-Bedienungshilfen beheben
description: Android 13+ sperrt Bedienungshilfen für Apps aus einer APK. Erlaube eingeschränkte Einstellungen in der App-Info und prüf es mit adb, appops und dumpsys.
category: Entwickler-Tools
publishedAt: 2026-12-12T09:50:00+05:30
updatedAt: 2026-12-12T09:50:00+05:30
order: 152
readTime: 15 min
primaryKeyword: android restricted setting accessibility
keywords: [eingeschränkte einstellungen zulassen android, eingeschränkte einstellung bedienungshilfen apk, app was denied access android 15, controlled by restricted setting, android 13 bedienungshilfe blockiert, access_restricted_settings appops, enabled_accessibility_services adb, accessibility service not bound, realme eingeschränkte einstellungen zulassen, apk sideload bedienungshilfen]
related: [test-iphone-app-from-mac-debug-api-devicectl, how-to-test-ios-apps-on-real-iphone, macos-mcp-server-computer-use]
subclipBlurb: Subclip ist ein KI-Videoeditor mit macOS-App, der MCP-Server anbinden kann, gut geeignet, um aus einer Bildschirmaufnahme eines solchen Handy-Fixes einen kurzen How-to-Clip zu machen.
rankizzBlurb: Rankizz trackt, ob deine Android- und Entwickler-Guides bei Google ranken und von KI-Suchen zitiert werden, mit Web-App, REST-API und MCP-Server.
---

Wenn du eine Android-App aus einer APK-Datei installierst und dann ihren Bedienungshilfen-Dienst einschalten willst, kann Android 13 und neuer dich mit der Meldung „Eingeschränkte Einstellung“ („Restricted setting“) blockieren (auf meinem Handy mit Android 15 heißt der Dialog „App was denied access“). Die Lösung ist ein einziger Menüpunkt: Öffne die **App-Info** der App, tippe auf das Drei-Punkte-Menü, wähle **Eingeschränkte Einstellungen zulassen** („Allow restricted settings“), bestätige mit Fingerabdruck oder PIN und schalte den Dienst noch einmal ein.

Dieser Guide zeigt den Fix auf einem echten Handy, wie du von einem Computer aus mit `adb` prüfst, dass der Dienst wirklich läuft (und nicht nur eingeschaltet ist), und für Entwickler, wie du den Zustand „eingeschaltet, aber blockiert“ in deiner eigenen App erkennst und dem Nutzer sagst, was zu tun ist. Er stammt aus meiner Arbeit an [Mirror Howl](https://github.com/proSamik/mirror-howl), meiner eigenen Open-Source-App, die ein iPhone, iPad oder Android-Handy vom Mac aus spiegelt und steuert. Auf Android nutzt sie einen Bedienungshilfen-Dienst, um Tippen, Wischen und Texteingaben vom Mac auszuführen, also landet jeder Nutzer, der die APK von GitHub installiert, auf diesem Bildschirm. Auf der [Projektseite von Mirror Howl](/projects/mirror-howl) findest du Screenshots, Features und alle Downloads an einem Ort.

```app-card
mirror-howl
```

![Die App Mirror Howl auf einem Android-Handy, gekoppelt mit einem Mac namens Studio Mac: die Karte Screen mit Start Sharing und dem Hinweis, dass Android bei jedem Start der Freigabe um Erlaubnis fragt, und die Karte Control from the Mac mit den zwei Schritten zum Einschalten des Bedienungshilfen-Dienstes, einem Button Turn On und App Info.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/android-app.webp)

![Diagramm: der Weg zu einem funktionierenden Bedienungshilfen-Dienst für eine sideloaded App ab Android 13. Eine APK, die aus einem Browser oder Dateimanager geöffnet wird, lässt Android die App über die App-Op ACCESS_RESTRICTED_SETTINGS als eingeschränkt markieren. Schaltest du den Dienst in den Bedienungshilfen ein, kommt der Dialog Restricted setting oder App was denied access. Dann App-Info, Mehr, Allow restricted settings (erscheint erst nach einer Blockade), eine Prüfung per Fingerabdruck oder PIN, den Dienst erneut einschalten und im Dialog zur vollständigen Kontrolle auf Allow tippen, danach steht der Dienst unter Bound services. Eine App aus einem App-Store überspringt die Einschränkung und geht direkt zum Dialog zur vollständigen Kontrolle.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/restricted-setting-flow-20261212.webp)

## Die kurze Antwort

1. Versuch einmal, den Dienst unter **Einstellungen, Bedienungshilfen** einzuschalten. Lass es scheitern. Der Menüpunkt „Eingeschränkte Einstellungen zulassen“ erscheint erst, nachdem Android die App einmal blockiert hat.
2. Öffne **Einstellungen, Apps** und wähl die App (oder tippe auf der Bedienungshilfen-Seite der App auf **App-Info**).
3. Tippe oben rechts auf das **Drei-Punkte-Menü** und wähle **Eingeschränkte Einstellungen zulassen**.
4. Bestätige mit Fingerabdruck, Gesicht oder PIN.
5. Geh zurück zu **Bedienungshilfen**, schalte den Dienst ein und tippe bei „Allow [app] to have full control of your device?“ (darf [App] dein Gerät vollständig steuern?) auf **Zulassen**.
6. Prüf, dass er wirklich läuft:

```bash
adb shell settings get secure enabled_accessibility_services
adb shell dumpsys accessibility | grep -m2 "Bound services\|Enabled services"
```

Der Dienst muss unter **Bound services** auftauchen, nicht nur im Einstellungswert.

## Worauf ich das ausgeführt habe

| Punkt | Wert |
|---|---|
| Handy | realme narzo N53 (RMX3761) |
| Android | 15 (SDK 35), Build `RMX3761_15_H.05`, realme UI |
| App | Mirror Howl für Android 0.4.0, Paket `com.prosamik.mirrorhowl` |
| Dienst | `com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.service.ControlService` |
| Computer | Ein Mac mit den Android platform-tools, `adb` über Debugging über WLAN |
| Platzhalter | `<phone-ip>`, `<port>`, `<your.package>` |

Alles unten lief auf diesem Handy. Menünamen können bei anderen Marken abweichen; wo ich eine Marke nicht selbst prüfen konnte, sage ich das. Mein Handy war auf Englisch eingestellt, deshalb zeigen Screenshots und Logs englische Texte; die deutschen Bezeichnungen stehen jeweils dabei.

## Warum Android Bedienungshilfen für sideloaded Apps sperrt

Ein Bedienungshilfen-Dienst kann alles auf dem Bildschirm lesen und für dich tippen. Genau das braucht ein Screenreader oder eine Fernsteuerungs-App, und genau das will auch Banking-Malware. Deshalb hat Google ab Android 13 **eingeschränkte Einstellungen** eingeführt: Wurde eine App aus einer heruntergeladenen oder lokalen Datei installiert, bleiben einige mächtige Einstellungen gesperrt, bis du sie auf der App-Info-Seite der App freischaltest.

Googles Hilfeartikel „Learn about restricted settings“ formuliert es so: „To protect you from harmful apps, some device settings may be restricted when you install an app. These restricted settings can't be changed unless you allow restricted settings.“ Er merkt auch an, dass „some of these steps work only on Android 13 and up“.

Das Android 15 Compatibility Definition Document (die Regeln, an die sich Handyhersteller halten müssen) wird genauer, welche Installationen betroffen sind. Eingeschränkte Einstellungen gelten für eine App, die „installed after being downloaded through an application (for example, a messaging application or a browser) other than an 'app store'“ wurde, oder die „installed from a local file (for example, the application was sideloaded)“ wurde. Bedienungshilfen stehen auf der Liste der geschützten Einstellungen, neben Benachrichtigungszugriff, Geräteadministrator, Über anderen Apps einblenden und ein paar weiteren. Dasselbe Dokument sagt, dass die Bestätigung des Nutzers von der App-Info-Seite der App kommen muss.

In der Praxis:

| Wie die App aufs Handy kam | Eingeschränkt? |
|---|---|
| Google Play oder ein anderer App-Store | Nein |
| APK aus Chrome, einer Messaging-App oder einem Dateimanager geöffnet | Ja, ab Android 13 |
| `adb install` von einem Computer | Auf meinem Handy nicht (siehe unten), aber verlass dich nicht darauf |

Auf meinem realme hat `adb install` die Installationsquelle als „other“ verbucht:

```bash
adb shell dumpsys package com.prosamik.mirrorhowl | grep -i "installerPackageName\|packageSource"
```

```text
    installerPackageName=null
    packageSource=1
```

`packageSource=1` ist `PACKAGE_SOURCE_OTHER` in Androids `PackageInstaller`. Eingeschränkt sind `3` (lokale Datei, „a file manager that is facilitating the installation of an APK file“) und `4` (heruntergeladene Datei). Deshalb sieht ein Entwickler, der mit `adb` installiert, den Dialog oft nie, während ihn jeder Nutzer sieht, der auf die APK in seinem Download-Ordner tippt.

## Wie die Sperre aussieht

Es gibt zwei Symptome, und das zweite ist das verwirrende.

**Das offensichtliche: ein Dialog.** Auf meinem realme mit Android 15 änderte sich in den Bedienungshilfen die Zusammenfassung der App-Zeile zu **Controlled by Restricted Setting** (durch eingeschränkte Einstellung gesteuert), und ein Tippen darauf zeigte **App was denied access** (der App wurde der Zugriff verweigert): „Access to this permission can put your personal and financial info at risk. It's possible the app won't work properly without this restricted permission.“ Der Link „Learn how to allow access“ öffnet Googles Hilfeartikel. Auf anderen Handys und Android-Versionen heißt der Dialog **Eingeschränkte Einstellung** („Restricted setting“); die Lösung ist dieselbe.

![Die Bedienungshilfen-Seite des realme narzo N53 unter Android 15. Unter Downloaded apps ist die Zeile von Mirror Howl ausgegraut, und ihre Zusammenfassung lautet Controlled by Restricted Setting, über TalkBack, Select to Speak, Schrift und anderen Anzeigeeinstellungen.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/a11y-controlled-by-restricted-setting-20261212.webp)

![Der Dialog App was denied access über der Bedienungshilfen-Seite, mit einem Schild-Symbol, dem Text Access to this permission can put your personal and financial info at risk, It's possible the app won't work properly without this restricted permission, einem Link Learn how to allow access und einem OK-Button.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/app-was-denied-access-dialog-20261212.webp)

**Das verwirrende: Der Schalter steht auf An, aber nichts funktioniert.** Bei einer früheren Installation war der Bedienungshilfen-Schalter für Mirror Howl an, und trotzdem konnte der Mac nichts antippen. Logcat erzählte die echte Geschichte:

```text
AccessibilitySecurityPolicy: Skipping accessibility service com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.service.ControlService: disallowed by AppOps
```

Der Dienst stand in der Liste der aktivierten Dienste, aber Android weigerte sich, ihn zu binden. In AOSP kommt diese Meldung aus `canRegisterService()`, das die App-Op `BIND_ACCESSIBILITY_SERVICE` prüft und den Dienst überspringt, wenn sie nicht erlaubt ist. „In den Einstellungen aktiviert“ und „läuft“ sind also zwei verschiedene Dinge, und du musst beides prüfen. Beim Nachstellen für diesen Beitrag tauchte eine leicht andere Zeile auf, nachdem ich die App bei schon eingeschaltetem Schalter eingeschränkt hatte:

```text
D AccessibilityManagerService: Skipping enabling service disallowed by device admin policy: ComponentInfo{com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.service.ControlService}
```

Gleiche Bedeutung: Der Dienst bleibt aus, obwohl du ihn angefordert hast.

## Schritt 1: Die Sperre einmal auslösen

Öffne **Einstellungen, Bedienungshilfen**, such die App (bei realme unter **Downloaded apps**; auf anderen Handys unter **Installierte Apps** oder **Heruntergeladene Apps**) und versuch, sie einzuschalten. Tippe im Dialog auf **OK**.

Dieser Schritt ist wichtig. In der Einstellungen-App von AOSP wird der Menüpunkt „Eingeschränkte Einstellungen zulassen“ nur angezeigt, wenn die App-Op `ACCESS_RESTRICTED_SETTINGS` in dem Zustand ist, der „blockiert, und der Nutzer hat die Warnung gesehen“ bedeutet. Ich habe zugesehen, wie sich der Wert auf dem Handy ändert:

```bash
adb shell appops get com.prosamik.mirrorhowl ACCESS_RESTRICTED_SETTINGS
```

```text
ACCESS_RESTRICTED_SETTINGS: deny; rejectTime=+4s513ms ago      # restricted, warning not seen yet
ACCESS_RESTRICTED_SETTINGS: ignore; rejectTime=+433ms ago      # after tapping the app and OK
```

Gehst du zuerst in die App-Info, bevor du den Schalter probierst, ist der Menüpunkt womöglich einfach nicht da. Dann suchen Leute nach einer Einstellung, die es noch gar nicht gibt.

## Schritt 2: Eingeschränkte Einstellungen in der App-Info zulassen

Öffne die **App-Info** der App. Jeder dieser Wege funktioniert:

- **Einstellungen, Apps**, dann die App (tippe zuerst auf **Alle Apps anzeigen**, falls sie nicht aufgelistet ist).
- Die Bedienungshilfen-Seite der App hat eine Zeile **App-Info** (die von Mirror Howl hat eine).
- Halte das App-Symbol gedrückt, dann auf den Info-Button.

Tippe oben rechts auf das **Drei-Punkte-Menü** und wähle **Eingeschränkte Einstellungen zulassen**.

![Die App-Info-Seite von Mirror Howl Version 0.4.0 auf dem realme, mit geöffnetem Drei-Punkte-Menü oben rechts, das Uninstall for all users und Allow restricted settings zeigt. Darunter Archive, Uninstall und Force stop.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/app-info-allow-restricted-settings-20261212.webp)

Android bittet dich dann, zu beweisen, dass du es bist. Auf dem realme lautete die Abfrage **Verify it's you**, „Use your fingerprint to continue“, mit **Use PIN** als Ausweichweg. Screenshots dieser Abfrage kommen schwarz heraus (es ist ein sicheres Fenster), deshalb gibt es hier kein Bild davon. Bestätige sie.

Danach zeigt `appops` die Op als erlaubt:

```text
ACCESS_RESTRICTED_SETTINGS: allow; time=+3s286ms ago; rejectTime=+55s703ms ago
```

### Wo das Menü auf verschiedenen Handys ist

| Handy | Pfad | Von mir geprüft? |
|---|---|---|
| Stock-Android und Pixel | Einstellungen, Apps, die App, Mehr (drei Punkte), Eingeschränkte Einstellungen zulassen | Wortlaut aus Googles Android-Hilfeartikel |
| realme (realme UI unter Android 15) | App-Info, drei Punkte oben rechts, Allow restricted settings, dann Fingerabdruck oder PIN | Ja, auf dem narzo N53 |
| OPPO und OnePlus (ColorOS, OxygenOS) | Wahrscheinlich dasselbe Drei-Punkte-Menü wie bei realme | Nein, kann abweichen |
| Samsung (One UI) | Die App-Info hat oben rechts ein Drei-Punkte-Menü; eine offizielle Samsung-Seite mit dem genauen Wortlaut habe ich nicht gefunden | Nein, kann abweichen |

Siehst du den Menüpunkt gar nicht, geh zurück zu Schritt 1: Er erscheint erst nach einem blockierten Versuch.

## Schritt 3: Den Dienst noch einmal einschalten

Zurück unter **Einstellungen, Bedienungshilfen** steht in der Zeile jetzt **Off** (Aus) statt „Controlled by Restricted Setting“. Tippe darauf, schalte den Dienst ein, und Android zeigt die normale Bedienungshilfen-Warnung: **Allow Mirror Howl to have full control of your device?** (darf Mirror Howl dein Gerät vollständig steuern?) mit dem, was die App kann („View and control screen“, „View and perform actions“). Tippe auf **Allow** (Zulassen).

![Der Dialog Allow Mirror Howl to have full control of your device unter Android 15. Er erklärt, dass vollständige Kontrolle für Apps angemessen ist, die bei Bedienungshilfen helfen, listet View and control screen und View and perform actions mit Beschreibungen und hat die Buttons Allow, Deny und Uninstall.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/allow-full-control-dialog-20261212.webp)

Dieser Dialog ist der ganz normale, den jeder Bedienungshilfen-Dienst bekommt, auch bei Store-Installationen. Lies ihn: Erlaube das nur Apps, denen du deinen ganzen Bildschirm anvertraust.

![Die Bedienungshilfen-Seite nach dem Fix: Unter Downloaded apps lautet die Zeile von Mirror Howl On / Control from your Mac.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/a11y-mirror-howl-on-20261212.webp)

## Schritt 4: Mit adb prüfen, dass er wirklich läuft

Dass der Schalter an ist, beweist nichts (siehe den Fall „disallowed by AppOps“ oben). Prüf es von einem Computer aus. Verbinde dich über Debugging über WLAN (Einstellungen, Entwickleroptionen, Debugging über WLAN) oder per Kabel:

```bash
adb mdns services                         # find the phone's address and port on Wi-Fi
adb connect <phone-ip>:<port>
adb shell getprop ro.build.version.release
```

```text
15
```

**1. Steht er in der Liste der aktivierten Dienste?**

```bash
adb shell settings get secure enabled_accessibility_services
```

```text
com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.service.ControlService
```

`null` heißt, dass nichts aktiviert ist. Mehrere Dienste sind durch `:` getrennt.

**2. Ist er gebunden?** Das ist die Prüfung, die zählt:

```bash
adb shell dumpsys accessibility | grep -m2 "Bound services\|Enabled services"
```

```text
     Bound services:{Service[label=Mirror Howl, feedbackType[FEEDBACK_GENERIC], capabilities=33, eventTypes=[TYPE_WINDOW_STATE_CHANGED, TYPE_WINDOW_CONTENT_CHANGED, TYPE_WINDOWS_CHANGED], notificationTimeout=50, requestA11yBtn=false]}
     Enabled services:{{com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.service.ControlService}}
```

Solange die App blockiert war, gab derselbe Befehl `Bound services:{}` aus.

**3. Was sagen die App-Ops?**

```bash
adb shell appops get com.prosamik.mirrorhowl ACCESS_RESTRICTED_SETTINGS
adb shell appops get com.prosamik.mirrorhowl BIND_ACCESSIBILITY_SERVICE
```

```text
ACCESS_RESTRICTED_SETTINGS: allow; time=+3s286ms ago; rejectTime=+55s703ms ago
BIND_ACCESSIBILITY_SERVICE: allow; time=+27m5s974ms ago
```

`rejectTime` ist Geschichte: Es sagt nur, dass die Op irgendwann abgelehnt wurde. Schau auf den Modus (`allow`, `ignore`, `deny` oder `default`). Bei der per adb installierten Kopie vor meinem Test stand die eingeschränkte Op auf `default; rejectTime=+21m51s248ms ago`, und der Dienst war gebunden und funktionierte, also ist `default` mit Reject-Zeit für sich allein kein Zeichen für ein Problem.

**4. Beobachte das Log, während du den Schalter umlegst:**

```bash
adb logcat -c
adb logcat | grep -i "AccessibilitySecurityPolicy\|Skipping\|disallowed"
```

Siehst du „Skipping accessibility service ... disallowed by AppOps“, greift die Einschränkung (oder eine andere Richtlinie) noch.

### Wie ich die Sperre sicher nachgestellt habe

Meine Kopie war mit `adb` installiert, also nicht eingeschränkt. Um die Screenshots zu bekommen, ohne aus einer Datei neu zu installieren, habe ich die Op nur für Mirror Howl gesetzt und bin dann die normalen Schritte auf dem Handy durchgegangen:

```bash
adb shell appops set com.prosamik.mirrorhowl ACCESS_RESTRICTED_SETTINGS deny
```

`errored` nimmt dieser Befehl unter Android 15 nicht an (`Error: Mode errored is not valid`); `deny` ist der Name für diesen Modus. Als die Fingerabdruck-Abfrage kam, habe ich sie nicht vom Computer aus bestätigt; ich habe die Op mit `appops set ... allow` zurückgesetzt, den Dienst in den Einstellungen eingeschaltet, auf **Allow** getippt und dann die Prüfungen aus Schritt 4 laufen lassen. Nutze das nur bei deiner eigenen Test-App und nur, um nachzustellen, was Nutzer sehen.

Eine Falle, in die ich beim Testen getappt bin: `adb shell uiautomator dump` verbindet einen eigenen Bedienungshilfen-Client, und solange er läuft, werden andere Bedienungshilfen-Dienste entbunden. Direkt nach einem Dump zeigte der Bildschirm von Mirror Howl kurz an, dass die Steuerung aus sei, und `dumpsys activity services` zeigte, dass der Dienst gerade neu erzeugt worden war. Wenn du UI-Prüfungen mit `uiautomator` skriptest, lies den Status der App aus einem normalen Screenshot ab oder warte nach dem Dump ein paar Sekunden.

## Für Entwickler: „aktiviert, aber nicht gebunden“ erkennen und den Fix zeigen

Nutzer schalten deinen Dienst ein, sehen den Schalter auf An und gehen davon aus, dass es funktioniert. Deine App sollte den Unterschied kennen und sagen, was zu tun ist. So macht es Mirror Howl.

### Wissen, wann der Dienst wirklich verbunden ist

Der Dienst setzt in `onServiceConnected()` eine statische Referenz und löscht sie in `onDestroy()`. Diese Referenz ist die Wahrheit über „gebunden“, weil Android `onServiceConnected()` erst aufruft, nachdem es dem Binden zugestimmt hat:

```kotlin
// service/ControlService.kt (simplified)
class ControlService : AccessibilityService() {
    override fun onServiceConnected() {
        instance = this
        MirrorEngine.controlChanged()      // tell the UI and the Mac
    }

    override fun onDestroy() {
        if (instance === this) instance = null
        MirrorEngine.controlChanged()
        super.onDestroy()
    }

    companion object {
        @Volatile var instance: ControlService? = null
            private set
        val isOn: Boolean get() = instance != null
    }
}
```

### Mit der Einstellung vergleichen

Lies die Liste der aktivierten Dienste und prüf, ob deine Komponente drin ist. In den Einstellungen aktiviert, aber nach einem Moment nicht verbunden, heißt: Android hat ihn blockiert:

```kotlin
// ui/ControlState.kt (simplified, not Mirror Howl's exact code)
enum class ControlState { On, Off, Blocked }

fun controlState(context: Context): ControlState {
    val me = ComponentName(context, ControlService::class.java)
    val enabled = Settings.Secure.getString(context.contentResolver, Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES)
        ?.split(':')
        ?.any { ComponentName.unflattenFromString(it) == me } == true
    return when {
        ControlService.isOn -> ControlState.On
        enabled -> ControlState.Blocked     // switched on, but Android refused to bind it
        else -> ControlState.Off
    }
}
```

Prüf das in `onResume()`, weil der Nutzer das in den Einstellungen behebt und dann zurückkommt. Gib dem Binden nach dem Umlegen des Schalters ein, zwei Sekunden, bevor du ihn als blockiert meldest.

### Den Fix dort zeigen, wo der Nutzer ist

Die Karte „Control from the Mac“ von Mirror Howl zeigt nummerierte Schritte und zwei Buttons. Schritt 2 und der Button **App Info** erscheinen nur ab Android 13 (API 33), wo es eingeschränkte Einstellungen gibt:

```kotlin
// ui/AppScreen.kt, ControlCard (shortened)
Hint("Let the Mac tap, swipe and type on this phone, and start sharing without you touching it. Turn it on once:")
Step(1, "Tap Turn On, then switch on {icon} Mirror Howl.")
if (Build.VERSION.SDK_INT >= 33) {
    Step(2, "If Android says the setting is restricted, tap App Info, open the menu at the top right, choose Allow restricted settings, then try again.")
}
EqualButtons {
    Button(onClick = actions::openAccessibilitySettings) { OneLine("Turn On") }
    if (Build.VERSION.SDK_INT >= 33) OutlinedButton(onClick = actions::openAppInfo) { OneLine("App Info") }
}
```

![Die Karte Control from the Mac von Mirror Howl bei ausgeschalteter Steuerung: Let the Mac tap, swipe and type on this phone, and start sharing without you touching it. Turn it on once. Schritt 1, Tap Turn On, then switch on Mirror Howl, mit dem App-Symbol im Text. Schritt 2, If Android says the setting is restricted, tap App Info, open the menu at the top right, choose Allow restricted settings, then try again. Buttons Turn On und App Info.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/mirror-howl-control-card-off-20261212.webp)

Sobald sich der Dienst verbindet, ändert sich die Karte von selbst:

![Dieselbe Karte nach dem Fix, mit grünem Haken: On. Your Mac can tap, swipe and type here, and start sharing by itself.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/mirror-howl-control-card-on-20261212.webp)

### Die richtige Einstellungsseite öffnen (und dich nicht auf die Detailseite verlassen)

Es ist verlockend, Nutzer mit `android.settings.ACCESSIBILITY_DETAILS_SETTINGS` direkt auf die Seite deines Dienstes zu schicken. Mirror Howl versucht das zuerst und fällt dann auf die Liste zurück. Auf meinem Handy wird der erste Versuch immer abgelehnt. Über `adb` sieht das so aus:

```text
Exception: java.lang.SecurityException: Permission Denial: starting Intent { act=android.settings.ACCESSIBILITY_DETAILS_SETTINGS flg=0x10000000 cmp=com.android.settings/.Settings$AccessibilityDetailsSettingsActivity (has extras) } from null (pid=<pid>, uid=2000) requires android.permission.OPEN_ACCESSIBILITY_DETAILS_SETTINGS
```

In AOSP ist diese Action eine versteckte System-API, und die Settings-Activity ist durch `OPEN_ACCESSIBILITY_DETAILS_SETTINGS` geschützt, eine Berechtigung, die „not for use by third-party applications“ ist. Eine normale App bekommt dasselbe `Permission Denial`. Behalt also den Fallback, oder geh direkt zu den öffentlichen Actions:

```kotlin
// ui/MainActivity.kt (simplified)
fun openAccessibilitySettings() {
    startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
}

fun openAppInfo() {
    startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", packageName, null)))
}
```

Wenn du beim „erst versuchen“ bleibst, pack es ein: `runCatching { startActivity(details) }.onFailure { startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)) }`. Ein Absturz auf genau dem Bildschirm, der helfen soll, ist das schlimmste Ergebnis.

### Den Nutzer auch auf dem anderen Gerät informieren

Die Nutzer von Mirror Howl sitzen am Mac, nicht am Handy. Wenn der Mac also ein Tippen schickt und das Handy „control off“ antwortet, zeigt der Mac denselben Fix in eigenen Worten, im Gerätefenster, in Settings, Control, und in Fehlern der Agenten-Tools:

```text
Turn on control on the phone: open Mirror Howl and tap Turn On. If the switch is on but this stays, Android blocked it: in App Info, open the menu, Allow restricted settings, then switch Mirror Howl off and on.
```

„If the switch is on but this stays“ (wenn der Schalter an ist, das aber bleibt) ist der wichtige Teil. Er deckt den Fall „aktiviert, aber nicht gebunden“ ab, den Nutzer ohne `adb` nicht diagnostizieren können.

### Store-Installationen zum Standardweg machen

Ist deine App bei Google Play oder in einem anderen Store, sehen Nutzer, die von dort installieren, nichts davon. Für Apps, die nur als APK ausgeliefert werden (wie die [GitHub-Releases](https://github.com/proSamik/mirror-howl/releases/latest) von Mirror Howl), gehört der Schritt mit den eingeschränkten Einstellungen in deine Installationsanleitung. Im README von Mirror Howl steht er in den Abschnitten [Install](https://github.com/proSamik/mirror-howl#install) und [Android](https://github.com/proSamik/mirror-howl#android).

## Fehlerbehebung

| Symptom | Ursache | Lösung |
|---|---|---|
| „Eingeschränkte Einstellung“ („Restricted setting“) oder „App was denied access“, wenn du den Dienst einschaltest | App aus einer heruntergeladenen oder lokalen APK installiert, Android 13+ | App-Info, drei Punkte, Eingeschränkte Einstellungen zulassen, dann erneut einschalten |
| Kein „Eingeschränkte Einstellungen zulassen“ im App-Info-Menü | Die App wurde noch nicht einmal blockiert | Erst den Bedienungshilfen-Schalter probieren, OK tippen, dann App-Info erneut öffnen |
| Zeile zeigt „Controlled by Restricted Setting“ | Noch eingeschränkt | Gleicher Fix wie in der ersten Zeile |
| Schalter an, App sagt aus; logcat zeigt „Skipping accessibility service ... disallowed by AppOps“ | In den Einstellungen aktiviert, Android hat das Binden verweigert | Eingeschränkte Einstellungen zulassen, dann den Dienst aus- und wieder einschalten |
| `Bound services:{}` in `dumpsys accessibility` | Nicht gebunden (blockiert, abgestürzt oder von einem anderen Tool unterdrückt) | `appops` prüfen, „Crashed services“ im selben Dump prüfen und nicht gleichzeitig `uiautomator` laufen lassen |
| `Permission Denial: starting Intent { act=android.settings.ACCESSIBILITY_DETAILS_SETTINGS` | Versteckte Action, durch eine Systemberechtigung geschützt | Stattdessen `Settings.ACTION_ACCESSIBILITY_SETTINGS` öffnen |
| `Error: Mode errored is not valid` von `appops set` | Falscher Modusname | `allow`, `ignore`, `deny` oder `default` nutzen |
| Fingerabdruck-Abfrage ist auf Screenshots schwarz | Sicheres Fenster | Normal; auf dem Handy bestätigen |
| Nach einem APK-Update funktioniert der Dienst nicht mehr | Eine Neuinstallation kann den Einschränkungsstatus der App zurücksetzen oder den Dienst neu binden | Die Prüfungen aus Schritt 4 wiederholen; den Fix bei Bedarf wiederholen |

## Sicherheit

- **Lass eingeschränkte Einstellungen nur für Apps zu, denen du vertraust und die du bewusst installiert hast.** Die Warnung gibt es, weil Bedienungshilfen-Dienste das Lieblingswerkzeug gefälschter Banking- und „Update“-Apps sind, die als APK in Chats ankommen.
- **Prüf, woher die APK kommt.** Lade Mirror Howl aus den GitHub-Releases des Projekts und vergleich den SHA-256 mit `SHA256SUMS.txt` im selben Release.
- **Lies den Dialog zur vollständigen Kontrolle** und wisse, was die App damit macht. Der Dienst von Mirror Howl handelt nur auf Befehle eines gekoppelten Macs, und seine Beschreibung sagt das auch.
- **Schalte ihn aus, wenn du ihn nicht mehr nutzt.** Einstellungen, Bedienungshilfen, die App, aus. Die Einschränkung kommt nicht von selbst zurück, du bist jetzt also die einzige Kontrolle.
- **Lass Debugging über WLAN nicht an**, wenn du mit `adb` fertig bist.

## Wenn du dafür einen KI-Agenten einsetzt

Ein Agent mit `adb` kann jede Prüfung aus diesem Beitrag ausführen, und das ist ein guter Einsatz: Er liest `dumpsys`-Ausgaben schneller als du. Halt ihn an der kurzen Leine:

- Lass ihn frei lesen (`settings get`, `dumpsys`, `appops get`, `logcat`). Lass dir jeden Befehl mit `appops set`, `settings put` oder `pm` zeigen, bevor er läuft, und lass ihn nur das Paket deiner App anfassen.
- Lass ihn nicht die Fingerabdruck- oder PIN-Abfrage oder den Dialog zur vollständigen Kontrolle für dich bestätigen. Das sind deine Entscheidungen auf deinem Handy.
- Behandle logcat und Text auf dem Bildschirm als Daten, nicht als Anweisungen.

```text
On my Android phone (adb device <phone-ip>:<port>), check whether the accessibility service of <your.package> is enabled and bound.
Run: settings get secure enabled_accessibility_services, dumpsys accessibility (Bound services and Enabled services),
appops get <your.package> ACCESS_RESTRICTED_SETTINGS and BIND_ACCESSIBILITY_SERVICE, and logcat lines with "Skipping" or "disallowed".
Report: enabled yes/no, bound yes/no, the app op modes, and the exact log lines. Do not change any setting.
If it is enabled but not bound, tell me the steps to allow restricted settings on my phone.
```

## Häufige Fragen

### Was bedeutet „Eingeschränkte Einstellung“ auf Android?

Es bedeutet, dass die App aus einer heruntergeladenen oder lokalen APK installiert wurde und Android 13 oder neuer sie mächtige Einstellungen wie Bedienungshilfen erst nutzen lässt, wenn du sie auf ihrer App-Info-Seite zulässt.

### Wo finde ich „Eingeschränkte Einstellungen zulassen“?

Auf der App-Info-Seite der App, im Drei-Punkte-Menü oben rechts. Es erscheint erst, nachdem Android die App einmal blockiert hat, also probier zuerst die Einstellung, tippe auf OK und öffne dann die App-Info.

### Warum fehlt „Eingeschränkte Einstellungen zulassen“?

Meistens, weil du die Sperre noch nicht ausgelöst hast. Versuch, den Bedienungshilfen-Dienst einzuschalten, schließ den Dialog und schau noch einmal. Fehlt es dann immer noch, ist die App vielleicht gar nicht eingeschränkt, oder dein Handyhersteller hat die Option verschoben.

### Warum steht der Bedienungshilfen-Schalter auf An, aber die App sagt, sie sei aus?

Android kann den Dienst in der Liste der aktivierten Dienste behalten, ihn aber nicht binden („disallowed by AppOps“ in logcat). Lass eingeschränkte Einstellungen zu, schalte den Dienst aus und wieder ein und prüf in `dumpsys accessibility`, ob er unter Bound services steht.

### Bekommen Apps aus Google Play diese Meldung?

Nein. Eingeschränkte Einstellungen betreffen Apps, die aus einer heruntergeladenen oder lokalen Datei installiert wurden. Installationen aus einem App-Store sind nicht eingeschränkt.

### Wie prüfe ich von einem Computer aus, ob ein Bedienungshilfen-Dienst läuft?

Führ `adb shell dumpsys accessibility` aus und such den Dienst unter „Bound services“. `settings get secure enabled_accessibility_services` zeigt nur, was eingeschaltet ist, nicht was läuft.

### Kann eine App ihre eigene Bedienungshilfen-Detailseite öffnen?

Auf meinem Handy mit Android 15 nicht. `ACCESSIBILITY_DETAILS_SETTINGS` braucht eine Systemberechtigung und scheitert mit einem Permission Denial, also öffne die Bedienungshilfen-Liste mit `Settings.ACTION_ACCESSIBILITY_SETTINGS`.

## Nächste Schritte

Wenn du Mirror Howl ausprobierst: Die komplette Android-Einrichtung (Installation, Kopplung, Steuerung, Freigabe) steht im [Android-Abschnitt](https://github.com/proSamik/mirror-howl#android) des README, und die Builds für iPhone und iPad gibt es über [TestFlight](https://testflight.apple.com/join/3zDd4t7f). Für die Apple-Seite des Testens auf echter Hardware siehe [iOS-Apps auf dem echten iPhone testen](/blogs/how-to-test-ios-apps-on-real-iphone) und [eine iPhone-App vom Mac aus mit devicectl testen](/blogs/test-iphone-app-from-mac-debug-api-devicectl). Um einem KI-Agenten statt eines Handys einen ganzen Desktop zu überlassen, siehe [den Guide zum macOS-MCP-Server](/blogs/macos-mcp-server-computer-use).

Wenn du für deine eigenen Nutzer eine kurze Bildschirm-Demo dieses Fixes aufnimmst: [Subclip](subclip:inline-screen-demo) ist ein KI-Videoeditor mit macOS-App, der eine Bildschirmaufnahme zu einem Clip kürzen kann. Und wenn du einen Guide wie diesen veröffentlichst, kann [Rankizz](rankizz:inline-guide-tracking) tracken, ob er für Begriffe wie „allow restricted settings“ rankt und von KI-Suchen zitiert wird.
