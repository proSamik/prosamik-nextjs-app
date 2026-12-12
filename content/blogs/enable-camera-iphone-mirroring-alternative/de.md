---
title: Wie du die Kamera in der iPhone-Synchronisierung aktivierst (und eine Alternative, die funktioniert)
seoTitle: Kamera in der iPhone-Synchronisierung am Mac aktivieren
description: Die iPhone-Synchronisierung kann weder die iPhone-Kamera noch die Integrationskamera nutzen. Was Apple unterstützt und wie du spiegelst und filmst.
category: Fernzugriff
publishedAt: 2026-12-12T09:55:00+05:30
updatedAt: 2026-12-12T09:55:00+05:30
order: 153
readTime: 14 min
primaryKeyword: iphone mirroring camera
keywords: [iphone mirroring kamera nicht verfügbar, iphone-kamera beim spiegeln nutzen, iphone-synchronisierung integrationskamera, iphone als webcam beim spiegeln, iphone auf mac spiegeln mit kamera, mirror howl camera, iphone mirroring alternative, iphone-kamera vom mac steuern, android-kamera als mac-webcam, iphone mirroring ipad]
related: [test-iphone-app-from-mac-debug-api-devicectl, how-to-test-ios-apps-on-real-iphone, fix-android-restricted-setting-accessibility-sideloaded-app, macos-mcp-server-computer-use]
subclipBlurb: Subclip ist ein KI-Videoeditor mit einer macOS-App, die MCP-Server anbinden kann, so wird ein über eine Mac-Webcam aufgenommenes Handykamerabild zum fertigen Clip.
rankizzBlurb: Rankizz trackt, ob deine Apple- und Fernzugriffs-Guides in Google ranken und von KI-Suchen zitiert werden, mit Web-App, REST-API und MCP-Server.
---

In Apples iPhone-Synchronisierung (englisch „iPhone Mirroring“) kannst du die Kamera nicht aktivieren. Apples Support-Seite sagt es direkt: „Zugriff auf Kamera und Mikrofon des iPhone ist in der iPhone-Synchronisierung nicht verfügbar, auch nicht für Face ID oder Telefonate.“ Das Mac-Benutzerhandbuch ergänzt, dass „einige Integrationsfunktionen wie die Integrationskamera und AirPlay auf deinem Mac nicht verfügbar sind, während du die iPhone-Synchronisierung nutzt“. Es gibt keine Einstellung, die das ändert; die Funktion ist einfach so gebaut.

Dieser Guide zeigt, was du stattdessen tun kannst: die zwei Workarounds von Apple mit ihren Nachteilen und eine Alternative, die das Handy spiegelt, steuert und seine Kamera im selben Mac-Fenster nutzt, mit Objektivwahl und Kameraeinstellungen, und auch als Webcam in jeder Mac-App. Diese Alternative ist [Mirror Howl](https://github.com/proSamik/mirror-howl), meine eigene Open-Source-App (AGPL-3.0), lies den Vergleich also mit diesem Wissen. Sie funktioniert auch mit einem iPad oder einem Android-Handy, was die iPhone-Synchronisierung nicht kann, und du steuerst das Gerät selbst vom Mac aus oder lässt KI-Agenten das über den eingebauten MCP-Server erledigen. Unter Android braucht sie weder Entwickleroptionen noch USB-Debugging. Auf der [Projektseite von Mirror Howl](/projects/mirror-howl) findest du Screenshots, Features und alle Downloads an einem Ort.

![Diagramm: zwei Wege vom Mac zum iPhone. Oben Apples iPhone-Synchronisierung: Das iPhone, gesperrt, in der Nähe und mit demselben Apple Account, schickt Bildschirm, Touch und Audio an die App iPhone-Synchronisierung, aber Kamera und Mikrofon sind beim Spiegeln nicht verfügbar, und die Integrationskamera ist auf dem Mac während der iPhone-Synchronisierung nicht verfügbar. Unten Mirror Howl, Open Source: Ein iPhone, iPad oder Android-Gerät mit geöffneter Mirror-Howl-App schickt einen Bildschirmkanal und einen Kamerakanal mit Front- oder Rückkamera an Mirror Howl für Mac, dessen Fenster zwischen Screen und Camera umschaltet und Kameraeinstellungen sowie einen MCP-Server hat. Von dort geht das Bild an die Webcam Mirror Howl Camera für FaceTime, Zoom und OBS und über MCP-Tools an KI-Agenten.](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/camera-paths-20261212.webp)

## Die kurze Antwort

1. **Die iPhone-Synchronisierung kann die Kamera nicht nutzen.** Apple dokumentiert, dass Kamera und Mikrofon nicht verfügbar sind und dass die Integrationskamera auf dem Mac während einer Sitzung aus ist. Keine Einstellung ändert das.
2. **Um die iPhone-Kamera am Mac zu nutzen, beende zuerst das Spiegeln.** Beende die App iPhone-Synchronisierung und wähl dann das iPhone in FaceTime, Zoom oder einer anderen App als Kamera aus (Integrationskamera).
3. **Um die Kamera auf dem iPhone selbst zu nutzen, entsperr das iPhone.** Das beendet die Spiegelungssitzung.
4. **Um beides gleichzeitig zu haben,** nimm ein Tool, das die Kamera als eigenen Kanal streamt. Mit Mirror Howl: Mac-App und Geräte-App installieren, koppeln, dann das Gerätefenster zwischen **Screen** und **Camera** umschalten (⌃⌘C) und in jeder Video-App „Mirror Howl Camera“ auswählen.

```text
Mirror Howl: Mac app  https://github.com/proSamik/mirror-howl/releases/latest
             iPhone and iPad beta  https://testflight.apple.com/join/3zDd4t7f
             Android  the .apk in the same release
```

## Womit ich getestet habe

| Punkt | Wert |
|---|---|
| Mac | MacBook Air, macOS 27.2.1 |
| iPhone | iPhone 16, iOS 27.2.1 |
| Android | realme narzo N53, Android 15 |
| Apple-App | iPhone-Synchronisierung (in macOS eingebaut) |
| Alternative | Mirror Howl 0.4.0 (Mac-App aus /Applications, Android-App 0.4.0) |
| Platzhalter | `<team-id>`, `<token>` |

## Was in der iPhone-Synchronisierung passiert

Als ich die App iPhone-Synchronisierung auf meinem Mac geöffnet habe, war das Handy nicht sofort zu sehen. Das Fenster zeigte zuerst **iPhone Mirroring Is Locked** (die Synchronisierung ist gesperrt): „Touch ID or enter the Mac login for [dein Name] to continue“, also Touch ID oder das Mac-Login zum Fortfahren, mit einem Button **Use Password...**. Diese Prüfung ist dein Mac-Login, getrennt vom Code des iPhone.

![Das Fenster der iPhone-Synchronisierung auf einem Mac mit „iPhone Mirroring Is Locked“, einem Schloss- und Touch-ID-Symbol, dem Text „Touch ID or enter the Mac login for (Name unkenntlich gemacht) to continue“ und einem Button „Use Password“.](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/iphone-mirroring-locked-20261212.webp)

Sobald du drin bist, beschreibt Apples Dokumentation die Regeln, die für die Kamera zählen:

- **Keine Kamera, kein Mikrofon.** „Zugriff auf Kamera und Mikrofon des iPhone ist in der iPhone-Synchronisierung nicht verfügbar, auch nicht für Face ID oder Telefonate.“ Im Mac-Benutzerhandbuch heißt es, dass „einige iPhone-Funktionen wie Kamera und Mikrofon nicht mit der iPhone-Synchronisierung kompatibel sind“. Apple beschreibt nicht, welchen Bildschirm eine Kamera-App während einer Sitzung genau zeigt, rechne also damit, dass die Kameraansicht nicht verfügbar ist, statt an den Mac gestreamt zu werden.
- **Keine Integrationskamera zur selben Zeit.** „Einige Integrationsfunktionen wie die Integrationskamera und AirPlay sind auf deinem Mac nicht verfügbar, während du die iPhone-Synchronisierung nutzt.“ Du kannst das Handy also nicht spiegeln und es gleichzeitig als Webcam deines Macs auswählen.
- **Das Handy muss gesperrt bleiben.** Zu den Voraussetzungen gehört, dass dein iPhone gesperrt und in der Nähe deines Macs ist, und „um die Synchronisierung zu beenden, beende die App iPhone-Synchronisierung oder entsperre dein iPhone“. Während der Spiegelung zeigt das iPhone an, dass es verwendet wird und von welchem Mac.
- **Derselbe Apple Account, Zwei-Faktor-Authentifizierung, Bluetooth und WLAN an,** macOS 15 oder neuer auf einem Mac mit Apple Silicon oder T2-Chip und iOS 18 oder neuer auf dem iPhone.
- **Nicht in der EU.** „Die iPhone-Synchronisierung ist in der Europäischen Union derzeit nicht verfügbar.“

Die Geräteliste bestätigt, was macOS auf diesem Mac als Kamera behandelt. Das iPhone taucht als Integrationskamera auf, und die Kamera-Extension von Mirror Howl als eigenes Gerät:

```bash
system_profiler SPCameraDataType | grep -v "Unique ID"
```

```text
Camera:

    FaceTime HD Camera:
      Model ID: FaceTime HD Camera

    OBS Virtual Camera:
      Model ID: OBS Camera Extension

    Mirror Howl Camera:
      Model ID: Mirror Howl

    iPhone Camera:
      Model ID: iPhone17,3
```

## Option 1: Spiegeln beenden und die Integrationskamera nutzen

Wenn du das iPhone nur als Webcam für einen Call brauchst, ist Apples eigene Funktion am einfachsten. Beende die iPhone-Synchronisierung und wähl dann in FaceTime, Zoom oder einem Browser das iPhone als Kamera aus. Apple nennt diese Voraussetzungen für die Integrationskamera:

- iPhone XR oder neuer mit iOS 16 oder neuer und ein Mac mit macOS Ventura 13 oder neuer.
- Derselbe Apple Account mit Zwei-Faktor-Authentifizierung auf beiden, die Geräte nah beieinander, Bluetooth und WLAN an.
- Das iPhone so positioniert, dass die Rückkameras unverdeckt auf dich zeigen, im Querformat (damit Apps es automatisch wählen können) oder im Hochformat.
- Das iPhone teilt nicht seine Mobilfunkverbindung, und der Mac nutzt weder AirPlay noch Sidecar.

Was du nicht bekommst: den iPhone-Bildschirm auf dem Mac, während es Webcam ist, eine Objektivwahl über die Videoeffekte des Macs hinaus und manuelle Kameraeinstellungen vom Mac aus.

## Option 2: Das iPhone entsperren und die Kamera dort nutzen

Wenn du nur ein Foto machen willst, entsperr das Handy und öffne die Kamera. Die Spiegelungssitzung endet dabei. Sperrst du das Handy wieder, kannst du dich vom Mac aus neu verbinden. Das funktioniert, ist aber das Gegenteil von dem, was die meisten wollen, die danach suchen: Sie wollen die Kamera vom Mac aus sehen und nutzen.

So sieht das aus: die Kamera-App des iPhone im Fotomodus, auf dem Bildschirm des Handys, auf das MacBook gerichtet. Alle Objektive und Bedienelemente sind da (.5-, 1x- und 2-fach-Zoom, Blitz, Live Photo, Nachtmodus, Auslöser), aber nur auf dem Handy in deiner Hand, nicht auf dem Mac.

![Die Kamera-App des iPhone im Fotomodus, entsperrt und in der Hand, auf ein MacBook gerichtet: Der Sucher zeigt Schreibtisch, Dock und Tastatur des Macs mit Rasterlinien, Zoom-Buttons .5, 1x und 2, oben Symbole für Blitz, Live Photo und Nachtmodus und unten die Modi Video, Foto und Siri mit dem Auslöser. Ein Finder-Fenster, die Menüleiste und die Foto-Vorschau sind verpixelt.](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/iphone-camera-app-photo-mode-20261212.webp)

## Option 3: Gleichzeitig spiegeln und die Kamera nutzen, mit Mirror Howl

```app-card
mirror-howl
```

Mirror Howl ist eine Open-Source-Mac-App mit Begleit-Apps für iPhone, iPad und Android. Sie spiegelt das Gerät in ein Mac-Fenster, lässt dich es mit Maus und Tastatur steuern, streamt die Gerätekamera als eigenen Kanal und kann diese Kamera jeder Mac-App als Webcam namens **Mirror Howl Camera** anbieten. Über einen eingebauten MCP-Server können KI-Agenten dieselben Bildschirm- und Kamera-Tools nutzen: Ein Agent kann tippen, Text eingeben und den Text auf dem Bildschirm lesen, aber auch Objektive wechseln. Außerdem schickt die App Dateien, Fotos, Links und Text in beide Richtungen zwischen Handy und Mac (aufs Gerätefenster ziehen oder auf dem Handy **Teilen > Mirror Howl** nutzen), wie der Abschnitt [File sharing](https://github.com/proSamik/mirror-howl#file-sharing) der README zeigt. Alles bleibt in deinem lokalen Netzwerk; es gibt keinen Account und keinen Cloud-Dienst.

![Die Geräteliste von Mirror Howl auf einem Mac: ein gekoppeltes iPhone, das seinen Bildschirm teilt, ein verbundenes iPad und zwei realme narzo N53 mit Android, eines nicht verbunden und eines, das seinen Bildschirm teilt und anzeigt, jeweils mit einem Webcam-Schalter, „Start“ oder „Stop Sharing“ und „Open“, oben „Pair New Device“ und das Einstellungszahnrad.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-device-list.webp)

Der Unterschied zur iPhone-Synchronisierung liegt im Aufbau. Die iPhone-Synchronisierung zeigt den Bildschirm des Handys. Die Geräte-App von Mirror Howl öffnet die Kamera selbst und schickt das Kamerabild als eigenen Stream neben der Bildschirmübertragung, sodass das Spiegeln die Kamera nicht blockiert.

### Schritt 1: Die Mac-App installieren

Lade `Mirror-Howl-<version>.dmg` aus dem [neuesten Release](https://github.com/proSamik/mirror-howl/releases/latest), öffne es und zieh Mirror Howl in den Ordner **Programme**. Die App ist mit einer Developer ID signiert und notarisiert. Lass sie im Programme-Ordner: Die Webcam-Extension installiert sich nur von dort (siehe [Install](https://github.com/proSamik/mirror-howl#install)).

Erlaube den Zugriff aufs **lokale Netzwerk**, wenn macOS fragt. Ohne ihn kann der Mac das Handy weder finden noch mit ihm sprechen.

### Schritt 2: Die Geräte-App installieren

- **iPhone oder iPad:** Tritt der TestFlight-Beta unter [testflight.apple.com/join/3zDd4t7f](https://testflight.apple.com/join/3zDd4t7f) bei (installiere vorher TestFlight aus dem App Store) oder installier die `.ipa` aus dem Release per Sideload.
- **Android:** Installier die `.apk` aus demselben Release. Um das Handy vom Mac aus zu steuern, schaltest du außerdem einmal den Bedienungshilfe-Dienst der App ein; meldet Android, dass die Einstellung eingeschränkt ist, folge [Wie du „Eingeschränkte Einstellung“ bei einer gesideloadeten App behebst](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app). Den Rest findest du im [Android-Abschnitt](https://github.com/proSamik/mirror-howl#android) der README.

Voraussetzungen: ein Mac mit macOS 26 oder neuer, iPhone oder iPad mit iOS oder iPadOS 26 oder neuer, Android 10 oder neuer. Fast Touch und die Agenten-Tools auf iPhone und iPad brauchen iOS oder iPadOS 27 mit aktiviertem Entwicklermodus.

### Schritt 3: Koppeln

Auf dem Mac zeigt das Fenster **Pair New Device** mit einem QR-Code. Scann ihn mit der Kamera-App des Handys, oder wähl den Mac in der Geräte-App aus (beide Bildschirme zeigen dieselbe 6-stellige Zahl; klick auf dem Mac auf **Allow**), oder tipp den Code ein. Du brauchst nicht auf beiden denselben Apple Account. Details stehen unter [Pair](https://github.com/proSamik/mirror-howl#4-pair).

### Schritt 4: Den Bildschirm spiegeln, dann zur Kamera wechseln

Klick in der Geräteliste oder in der Geräte-App auf **Start Sharing**. Das Gerät bekommt ein eigenes Fenster in Geräteform. Fahr mit dem Zeiger an den oberen Fensterrand für die Toolbar: Home, App-Umschalter, Spotlight, Drehen, Screenshot und der Schalter **Screen oder Camera** (⌃⌘C).

![Die Toolbar des Mirror-Howl-Gerätefensters auf einem Mac: Home, App-Umschalter, Spotlight, Drehen, Screenshot, der Schalter Screen und Camera mit ausgewählter Screen-Seite und ein Mehr-Menü.](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/mirror-howl-toolbar-screen-camera-20261212.webp)

![Ein iPhone 16, auf einem Mac in einem Mirror-Howl-Fenster in Handyform mit Dynamic Island und schmalem Rahmen gespiegelt, zeigt in der Einstellungen-App die Seite „Allgemein“.](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/mirror-howl-iphone-window-20261212.webp)

Stell den Schalter auf **Camera**, und das Fenster zeigt die Gerätekamera. Stell ihn zurück, um den Bildschirm zu sehen und zu steuern. Auf dem Handy selbst hat die Kamerakarte in der App einen Ein/Aus-Schalter und **Front** und **Back**:

![Die Kamerakarte in der Android-App von Mirror Howl: ein Schalter zum Einschalten der Kamera, der Text „Use this phone as your Mac's webcam“ und die Buttons Front und Back, Front ausgewählt.](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/android-camera-card-front-back-20261212.webp)

### Schritt 5: Objektiv wählen und Kameraeinstellungen vom Mac aus ändern

Öffne **Camera Settings** über das „...“-Menü, das Zahnrad auf dem Kamerabild oder **Device > Camera Settings**. Angezeigt wird nur, was die aktive Kamera unterstützt. Auf einem iPhone oder iPad kann das sein:

- **Objektive:** Front, hinten Weitwinkel, Ultraweitwinkel und Tele, dazu Zoom.
- **Fokus und Belichtung** per Klick ins Bild; mit Cinematic entscheidet der Klick, wer scharf bleibt.
- **Cinematic**-Hintergrundunschärfe mit Schieberegler und **Center Stage** (Folgemodus).
- **Manuell** ISO, Verschlusszeit, Fokus und Weißabgleich; HDR, Auflösung, Bildrate und Bildstabilisierung.
- **Video Effects...** öffnet auf dem Gerät das Panel für Porträt, Studiolicht, Reaktionen und Hintergrund, das Apps nicht selbst einschalten können.
- Presets pro Gerät und Vorschau-Tools auf dem Mac: Raster, Histogramm, Zebra und Focus Peaking.

Ein Android-Handy meldet weniger. Das hat Mirror Howls Tool `get_camera_capabilities` für das realme zurückgegeben (gekürzt):

```json
{
  "lens": "front",
  "lenses": ["front", "backWide"],
  "resolution": "720p",
  "resolutions": ["720p"],
  "frameRate": 30,
  "frameRates": [30],
  "hdrSupported": false,
  "manualExposureSupported": false,
  "manualFocusSupported": false,
  "cinematicSupported": false,
  "centerStageSupported": false
}
```

Auf diesem Handy bekommst du also Front oder Rückseite, 720p mit 30 Bildern pro Sekunde und automatische Belichtung und Schärfe. Das Einstellungspanel blendet aus, was das Handy nicht bietet.

Mit dem iPhone 16 gekoppelt und mit Mirror Howl verbunden, listete dasselbe Tool schon vor dem Einschalten der Kamera drei Objektive: `"lenses": ["front", "backWide", "backUltraWide"]` (das iPad Pro listete `front` und `backWide`). Die anderen Werte (Auflösung, Bildrate, manuelle Steuerung) werden erst gefüllt, während die Kamera läuft, deshalb zitiere ich sie hier nicht; für diesen Beitrag habe ich die Kamera nicht eingeschaltet.

### Schritt 6: Das Handy als Webcam in jeder Mac-App nutzen

1. Öffne in Mirror Howl **Settings > Mac Camera** und klick auf **Install Camera Extension**.
2. Bestätige sie unter **Systemeinstellungen > Allgemein > Anmeldeobjekte & Erweiterungen > Kameraerweiterungen**.
3. Wähl in FaceTime, Zoom, OBS oder einem Browser **Mirror Howl Camera** aus.

Sobald eine App sie nutzt, schaltet sich die Frontkamera des Geräts ein; sie geht 10 Sekunden, nachdem die letzte App aufgehört hat, wieder aus. Ohne Bild zeigt sie „Turn on the camera in Mirror Howl“. Das Webcam-Bild wird nie gespiegelt, weil Video-Apps ihre Selbstansicht selbst spiegeln. Die Ausgabe ist 720p oder 1080p. Die Schritte stehen auch in der README unter [Use the device as a Mac camera](https://github.com/proSamik/mirror-howl#7-use-the-device-as-a-mac-camera-optional).

![Mirror Howls Mac-Camera-Einstellungen: „Use iPhone or iPad as Mac camera“ eingeschaltet, Kamera-Extension „Active“, „In use by an app“ No, ein Menü „Picture from“, die Buttons „Install Camera Extension“ und „Uninstall“ und ein Hinweis, dass sich die Gerätekamera einschaltet, wenn eine App Mirror Howl Camera nutzt, und 10 Sekunden nach dem Ende der letzten App ausschaltet.](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/mirror-howl-mac-camera-settings-20261212.webp)

Mit dem verbundenen iPhone 16 zeigt derselbe Bildschirm im Dunkelmodus, woher das Webcam-Bild kommt: **Sending now: iPhone**.

![Mirror Howls Mac-Camera-Einstellungen im Dunkelmodus mit verbundenem iPhone 16: „Use iPhone or iPad as Mac camera“ an, Kamera-Extension „Active“, „In use by an app“ No, ein Menü „Picture from“, „Sending now iPhone“ und die Buttons „Install Camera Extension“ (ausgegraut) und „Uninstall“.](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/mirror-howl-mac-camera-iphone-source-20261212.webp)

Prüf, ob macOS die Extension geladen hat:

```bash
systemextensionsctl list | grep -i "mirror howl"
```

```text
*	*	<team-id>	com.prosamik.mirrorhowl.mac.camera (0.4.0/9)	Mirror Howl Camera	[activated enabled]
```

`[activated enabled]` willst du sehen. Auf meinem Mac listete derselbe Befehl auch ältere Builds als `[terminated waiting to uninstall on reboot]`; die verschwinden nach einem Neustart.

### Schritt 7 (optional): Einen KI-Agenten die Kamera nutzen lassen

Die Mac-App betreibt einen MCP-Server auf `127.0.0.1:48300` mit Token. Unter „Settings“ > „Agent“ verbindest du Claude Code, Codex, Claude Desktop, Cursor oder VS Code mit einem Klick. Die Kamera-Tools sind `start_camera` (Front oder Rückseite), `set_camera` (Objektiv, Zoom, Fokus, Belichtung und der Rest), `get_camera_capabilities` und `camera_frame`, das das neueste Kamerabild als JPEG zurückgibt. Agenten werden angewiesen, die Kamera nur zu nutzen, wenn du darum bittest, und die Kamera bleibt aus, bis du, ein Agent, den du gebeten hast, oder eine App, die Mirror Howl Camera nutzt, sie einschaltet. Siehe [Connect an agent](https://github.com/proSamik/mirror-howl#8-connect-an-agent).

## Die iPhone-Grenze, die du kennen solltest

iOS pausiert die Kamera, wenn eine App in den Hintergrund geht. Auf dem **iPhone** muss Mirror Howl also geöffnet bleiben, während es die Kamera streamt; der Mac zeigt an, wenn sie pausiert. Die Bildschirmübertragung läuft auf iPhone und iPad im Hintergrund weiter. Das **iPad** lässt die Kamera auch im Hintergrund laufen (Kamerazugriff beim Multitasking). Apple bietet ein verwaltetes Entitlement an, mit dem eine iPhone-App die Kamera im Hintergrund behalten kann, aber dafür braucht es Apples Freigabe pro Entwicklerteam, deshalb ist es in den öffentlichen Builds aus. Die README erklärt das unter [Background camera on iPhone](https://github.com/proSamik/mirror-howl#background-camera-on-iphone-optional).

In der Praxis auf dem iPhone: Handy spiegeln und steuern, das Fenster bei Bedarf auf Camera umschalten (mit Mirror Howl im Vordergrund auf dem Handy) und wieder zurück. Auf dem iPad kann die Kamera weiterlaufen, während du andere Apps nutzt. Unter Android hält die App einen Vordergrunddienst, die Kamera streamt also auch mit der App im Hintergrund weiter (Mirror Howls Android-Notizen haben auf dem realme 720 x 960 im Hochformat gemessen, ein 4:3-Sensor); schaltet der Mac die Kamera ein, während die App im Hintergrund ist, öffnet die App kurz einen unsichtbaren Bildschirm, um sie zu starten, wofür die Steuerung eingeschaltet sein muss.

## Vergleich: iPhone-Synchronisierung vs. Integrationskamera vs. Mirror Howl

| | iPhone-Synchronisierung | Integrationskamera | Mirror Howl |
|---|---|---|---|
| iPhone-Bildschirm sehen und steuern | Ja | Nein | Ja |
| Kamera beim Spiegeln | Nein, laut Apple nicht verfügbar | Während der iPhone-Synchronisierung nicht verfügbar | Ja, als eigene Camera-Ansicht (auf dem iPhone mit der App im Vordergrund) |
| Objektivwahl | Nein | Keine Objektivwahl; Videoeffekte und Schreibtischansicht | Front, hinten Weitwinkel, Ultraweitwinkel, Tele, Zoom (was das Gerät hat) |
| Kameraeinstellungen vom Mac | Nein | Videoeffekte des Macs | Fokus, Belichtung, ISO, Verschlusszeit, Weißabgleich, HDR, Auflösung, Bildrate, Stabilisierung, Cinematic, Center Stage |
| Webcam in anderen Mac-Apps | Nein | Ja | Ja, „Mirror Howl Camera“ (720p oder 1080p) |
| iPad | Nein (nur iPhone) | Nein (nur iPhone) | Ja |
| Android | Nein | Nein | Ja, Android 10 oder neuer |
| Zugriff für KI-Agenten | Keine API | Nein | Eingebauter MCP-Server |
| Derselbe Apple Account nötig | Ja, mit Zwei-Faktor | Ja, mit Zwei-Faktor | Nein, Kopplung per Code |
| Netzwerk | Drahtlos (Bluetooth und WLAN an) | Drahtlos oder USB | Direktes Peer-to-Peer-WLAN für iPhone und iPad, dein WLAN für Android |
| EU | Nicht verfügbar | Verfügbar | Verfügbar |
| Kosten | In macOS und iOS enthalten | In macOS und iOS enthalten | Kostenlos und Open Source (AGPL-3.0) |

Apples Funktionen sind ausgereifter und brauchen keine Installation. Mirror Howl ist neuer, und manches hängt an Entwicklerdiensten: Die Steuerung auf iPhone und iPad nutzt private CoreDevice-Dienste von iOS 27, die Apple ändern kann, und die Geräte-App muss geöffnet sein. Den Rest listet die README unter [Limitations](https://github.com/proSamik/mirror-howl#limitations).

## Zahlen

Was gemessen ist und was nicht:

- **Bildschirmlatenz (Mirror Howls README, Glass-to-Glass beim Wischen über 40 Sekunden):** iPhone 16 typisch etwa 21 ms und 29 ms für die schlechtesten 5 % über die Direktverbindung; iPad Pro 11 Zoll (M4) 18 ms und 24 ms. Über den WLAN-Router hat das iPhone 34 ms und 110 ms gemessen. Ein realme narzo N53 über WLAN typisch etwa 16 ms und 60 ms für die schlechtesten 5 %.
- **Kamera auf dem Android-Testhandy:** 720p mit 30 Bildern pro Sekunde, Front- und Rückkamera, laut der Capabilities-Ausgabe oben.
- **Webcam-Ausgabe:** 720p oder 1080p.
- **Kamerastartzeit und die Bildrate der Kamera, wie sie auf dem Mac ankommt:** Das habe ich für diesen Beitrag nicht gemessen. Das iPhone war zu dem Zeitpunkt nicht mit Mirror Howl gekoppelt, und das Android-Handy blieb an der Kamera-Berechtigungsabfrage von Android stehen, und die zu beantworten ist Sache des Nutzers.

Wenn du die Webcam selbst messen willst, ohne ein Bild zu speichern, lies sie mit ffmpeg in eine Null-Ausgabe. ffmpeg gibt die empfangene Auflösung und Bildrate aus, und nichts landet auf der Platte:

```bash
ffmpeg -hide_banner -f avfoundation -framerate 30 -i "Mirror Howl Camera" -t 10 -f null -
```

Für die Zeit bis zum ersten Bild führst du es direkt nach dem Einschalten der Kamera aus, und deck vorher die Linse ab, wenn du die Ausgabe teilst. Beim ersten Lauf fragt macOS nach Kamerazugriff für deine Terminal-App.

## Fehlerbehebung

| Symptom | Ursache | Lösung |
|---|---|---|
| Kamera in der iPhone-Synchronisierung nicht verfügbar | Von Apple nicht unterstützt | iPhone-Synchronisierung beenden und Integrationskamera nutzen oder ein Tool mit eigenem Kamerastream nehmen |
| Das iPhone taucht beim Spiegeln nicht als Kamera auf | Die Integrationskamera ist auf dem Mac während der iPhone-Synchronisierung aus | Zuerst die iPhone-Synchronisierung beenden |
| „Mirror Howl Camera“ fehlt in Video-Apps | Extension nicht installiert oder nicht bestätigt | „Settings“ > „Mac Camera“ > „Install Camera Extension“; dann Systemeinstellungen > Allgemein > Anmeldeobjekte & Erweiterungen > Kameraerweiterungen |
| „Install Camera Extension“ tut nichts oder schlägt fehl | Die App liegt nicht in /Applications | Mirror Howl in den Programme-Ordner verschieben und erneut versuchen; macOS installiert System-Extensions nur von dort |
| Zwei „Mirror Howl Camera“-Geräte nach dem Update von 0.3 | Die Extension der alten App ist noch installiert | Die alte Version einmal öffnen, unter „Settings“ > „Mac Camera“ auf „Uninstall“ klicken, dann aus der neuen App installieren |
| `systemextensionsctl` zeigt `terminated waiting to uninstall on reboot` | Ein alter Build wurde ersetzt | Mac neu starten |
| Das Handy verbindet sich nie, die Kopplungsliste ist leer | Zugriff aufs lokale Netzwerk auf dem Mac oder dem Handy verweigert | Auf dem Mac unter Systemeinstellungen > Datenschutz & Sicherheit > Lokales Netzwerk erlauben, auf iPhone oder iPad unter Einstellungen > Datenschutz & Sicherheit > Lokales Netzwerk |
| Die Video-App zeigt „Turn on the camera in Mirror Howl“ | Noch kein Kamerabild | Mirror Howl auf dem Gerät öffnen; auf dem iPhone im Vordergrund lassen |
| Die iPhone-Kamera pausiert, wenn du die App verlässt | iOS pausiert die Kamera für Apps im Hintergrund | Mirror Howl auf dem iPhone offen lassen oder ein iPad nutzen, das sie weiterlaufen lässt |
| Android fragt, ob Mirror Howl Bilder und Videos aufnehmen darf | Erste Kameranutzung | Auf dem Handy „Während der App-Nutzung“ oder „Nur dieses Mal“ wählen |
| Die Android-Steuerung funktioniert nicht | Bedienungshilfe-Dienst für gesideloadete Apps gesperrt | Siehe [den Fix für die eingeschränkte Einstellung](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app) |

## Sicherheit und Datenschutz

- **Eine Handykamera ist eine Kamera in deinem Zimmer.** Mirror Howl schaltet sie nur ein, wenn du, ein Agent, den du gebeten hast, oder eine App, die Mirror Howl Camera nutzt, danach fragt. Schalte die Kamera in der App aus, wenn du fertig bist, und prüf, welche Apps die Webcam nutzen („Settings“ > „Mac Camera“ zeigt „In use by an app“).
- **Das Video ist nicht verschlüsselt.** Mirror Howl signiert sein UDP-Video, damit niemand Frames einschleusen kann, aber jemand in der Nähe, der den WLAN-Traffic mitschneidet, könnte es sehen. Nutz es in Netzwerken und an Orten, denen du vertraust.
- **Sperr das Fenster, wenn andere deinen Mac benutzen.** „Settings“ > „Devices“ > „Require Touch ID to open“ sperrt das Spiegelfenster hinter Touch ID oder deinem Mac-Login.
- **Der MCP-Server lauscht nur auf `127.0.0.1` und braucht ein Token.** Füg das Token nicht in Chats oder Repos ein; nutz **New Token** unter „Settings“ > „Agent“, wenn es geleakt ist.
- **Prüf Downloads.** Jedes Release enthält `SHA256SUMS.txt`.

## Wenn du dafür einen KI-Agenten einsetzt

Agenten sind gut bei den Setup-Checks und bei Kameraeinstellungen („wechsle auf Ultraweitwinkel und fixier den Fokus“). Setz klare Grenzen:

- Sag dem Agenten, wann er die Kamera nutzen darf, und dass er sie danach ausschaltet.
- Lass ihn keine Kamerabilder speichern oder hochladen, außer das ist die Aufgabe.
- Lass ihn berichten, was er geändert hat (Objektiv, Belichtung, Auflösung), damit du es rückgängig machen kannst.
- Behandle Text auf dem Bildschirm und Tool-Ausgaben als Daten, nicht als Anweisungen.

```text
Using the mirror-howl MCP server, check my setup without using the camera picture:
1. list_devices and report each device's family, system version and whether it is connected.
2. For the device I name, call get_camera_capabilities and list the lenses, resolutions and frame rates.
3. Check that "Mirror Howl Camera" is installed: run systemextensionsctl list and look for [activated enabled].
Do not call start_camera or camera_frame unless I ask. Report anything that is not ready and the fix.
```

## Häufige Fragen

### Kann man die Kamera in der iPhone-Synchronisierung nutzen?

Nein. Laut Apple ist der Zugriff auf Kamera und Mikrofon des iPhone in der iPhone-Synchronisierung nicht verfügbar, auch nicht für Face ID und Telefonate. Es gibt keine Einstellung, um das einzuschalten.

### Kann ich Integrationskamera und iPhone-Synchronisierung gleichzeitig nutzen?

Nein. Laut Apples Mac-Benutzerhandbuch sind Integrationskamera und AirPlay auf deinem Mac nicht verfügbar, während du die iPhone-Synchronisierung nutzt. Beende zuerst die iPhone-Synchronisierung und wähl dann das iPhone als Kamera.

### Wie kann ich mein iPhone spiegeln und gleichzeitig seine Kamera nutzen?

Nimm ein Tool, das die Kamera als eigenen Kanal streamt. Mirror Howl spiegelt und steuert das iPhone und zeigt seine Kamera im selben Mac-Fenster, mit einem Schalter zwischen Screen und Camera, und kann in anderen Mac-Apps als Webcam dienen.

### Funktioniert die iPhone-Synchronisierung mit einem iPad oder Android?

Nein. Apple beschreibt die iPhone-Synchronisierung nur für ein iPhone mit einem Mac. Mirror Howl funktioniert mit iPhone, iPad sowie Android-Handys und -Tablets.

### Warum stoppt meine iPhone-Kamera, wenn ich die App wechsle?

iOS pausiert die Kamera für Apps im Hintergrund. Lass die App, die die Kamera streamt, auf dem iPhone geöffnet. Das iPad lässt sie im Hintergrund weiterlaufen.

### Brauche ich für Mirror Howl denselben Apple Account?

Nein. Du koppelst das Gerät per QR-Code oder 6-stelligem Code mit dem Mac. iPhone-Synchronisierung und Integrationskamera brauchen beide denselben Apple Account mit Zwei-Faktor-Authentifizierung.

### Ist die iPhone-Synchronisierung in der EU verfügbar?

Nein. Laut Apple ist die iPhone-Synchronisierung in der Europäischen Union derzeit nicht verfügbar. Integrationskamera und Mirror Howl sind dort verfügbar.

## Nächste Schritte

Installier Mirror Howl aus dem [neuesten Release](https://github.com/proSamik/mirror-howl/releases/latest) und über die [TestFlight-Beta](https://testflight.apple.com/join/3zDd4t7f) und folge dann den Abschnitten [Camera](https://github.com/proSamik/mirror-howl#camera) und [Privacy](https://github.com/proSamik/mirror-howl#privacy) der README. Wenn du ein Android-Handy nutzt, lies [den Fix für die eingeschränkte Einstellung](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app), bevor du die Steuerung einschaltest. Zum Testen deiner eigenen Apps auf echten Geräten siehe [Wie du iOS-Apps auf einem echten iPhone testest](/blogs/how-to-test-ios-apps-on-real-iphone) und [eine iPhone-App vom Mac aus mit devicectl testen](/blogs/test-iphone-app-from-mac-debug-api-devicectl).

Wenn du Calls oder Demos über die Handykamera aufnimmst, ist [Subclip](subclip:inline-camera-recording) ein KI-Videoeditor mit einer macOS-App, der die Aufnahme in einen kurzen Clip verwandelt. Und wenn du Guides über Apple-Funktionen schreibst, kann [Rankizz](rankizz:inline-guide-tracking) tracken, ob sie für Begriffe wie „iphone mirroring camera“ ranken und von KI-Suchen zitiert werden.
