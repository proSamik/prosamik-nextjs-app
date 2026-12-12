---
title: Wie du ein iPad als Webcam für den Mac nutzt
seoTitle: iPad als Mac-Webcam nutzen (Continuity Camera kann es nicht)
description: Continuity Camera funktioniert nur mit dem iPhone. So nutzt du ein iPad als Mac-Webcam mit Mirror Howl oder Camo, und was aus EpocCam geworden ist.
category: Fernzugriff
publishedAt: 2026-12-12T11:10:00+05:30
updatedAt: 2026-12-12T11:10:00+05:30
order: 174
readTime: 12 min
primaryKeyword: ipad as webcam for mac
keywords: [ipad als webcam mac, ipad kamera am mac nutzen, ipad continuity camera, ipad als webcam zoom mac, ipad als webcam facetime mac, camo ipad webcam, epoccam eingestellt, mirror howl camera, ipad kameraerweiterung mac, ipad webcam app kostenlos]
related: [enable-camera-iphone-mirroring-alternative, ipad-app-app-store-guide, test-iphone-app-from-mac-debug-api-devicectl, fix-android-restricted-setting-accessibility-sideloaded-app]
subclipBlurb: Subclip ist ein KI-Videoeditor mit macOS-App, mit dem du einen Call oder eine Demo, die du über die iPad-Webcam aufgenommen hast, zu einem kurzen Clip schneidest.
rankizzBlurb: Rankizz trackt, ob deine Apple- und Fernzugriffs-Guides bei Google ranken und von KI-Suchen zitiert werden, mit Web-App, REST-API und MCP-Server.
---

Mit Apples Continuity Camera kannst du kein iPad nutzen: Apples Voraussetzungen nennen nur iPhone-Modelle (iPhone XR oder neuer mit iOS 16). Um ein iPad als Mac-Webcam zu nutzen, brauchst du eine App, die die iPad-Kamera zum Mac streamt und dort eine virtuelle Kamera anlegt. Zwei, die heute funktionieren: Mirror Howl ([GitHub](https://github.com/proSamik/mirror-howl), [Projektseite](/projects/mirror-howl)), das auf dem Mac ein Gerät „Mirror Howl Camera“ installiert, das jede App auswählen kann, und Camo, das die iPad-Kamera an Camo Studio auf dem Mac schickt. EpocCam, früher eine gängige Antwort, hat Elgato eingestellt.

Mirror Howl ist meine eigene Open-Source-App (AGPL-3.0), lies den Vergleich also mit diesem Wissen. Neben der Webcam spiegelt sie das iPad auf den Mac, sodass du es mit Maus und Tastatur oder über KI-Agenten steuern kannst, und die Kamera läuft weiter, während der Bildschirm gespiegelt wird, was Apples iPhone-Synchronisierung auf dem iPhone nicht erlaubt. Ich habe diesen Beitrag mit einem iPad Pro geschrieben, das darüber mit meinem Mac verbunden war, und die Aussagen zu Camo und EpocCam auf das beschränkt, was deren eigene Websites und Hilfeseiten sagen.

![Diagramm: Welche Tools eine iPad-Kamera als Mac-Webcam nutzen können. Von der Frontkamera des iPads aus: Continuity Camera, nein, nur iPhone; die Mirror-Howl-App auf dem iPad zu ihrer Kameraerweiterung auf dem Mac; Camo Camera auf dem iPad zu Camo Studio auf dem Mac; und EpocCam, von Elgato eingestellt. Mirror Howl und Camo führen zu FaceTime, Zoom, Meet und OBS, wo du Mirror Howl Camera oder Camo auswählst.](https://cdn.prosamik.com/blogs/ipad-as-webcam-for-mac/ipad-webcam-paths-20261212.webp)

## Die kurze Antwort

1. **Continuity Camera kann das nicht.** Es ist nur fürs iPhone. Es gibt keine iPad-Einstellung, die du einschalten könntest.
2. **Mit Mirror Howl (kostenlos, Open Source):** Installiere die Mac-App aus dem [neuesten Release](https://github.com/proSamik/mirror-howl/releases/latest) und die iPad-App über [TestFlight](https://testflight.apple.com/join/3zDd4t7f), koppel beide, öffne dann in der Mac-App **Settings, Mac Camera, Install Camera Extension** und erlaube die Erweiterung in den Systemeinstellungen. Wähle **Mirror Howl Camera** in FaceTime, Zoom, Meet oder OBS. Auf der [Projektseite von Mirror Howl](/projects/mirror-howl) findest du Screenshots, Features und alle Downloads an einem Ort.
3. **Mit Camo:** Installiere Camo Camera auf dem iPad und Camo Studio auf dem Mac, verbinde per USB oder WLAN und wähle Camo als Kamera. Der kostenlose Tarif geht bis 720p.
4. **Lass die iPad-App offen, solange sie streamt,** stell das iPad auf und häng es bei langen Calls ans Ladekabel.

## Worauf ich getestet habe

| Punkt | Wert |
|---|---|
| Mac | MacBook Air (M2), macOS 27.2.1 |
| iPad | iPad Pro (`iPad16,3`), iPadOS 27.2.1, Mirror-Howl-App gekoppelt und verbunden |
| Mac-App | Mirror Howl 0.4.0 (Build 9), Kameraerweiterung `com.prosamik.mirrorhowl.mac.camera` 0.4.0 |
| Außerdem auf dem Mac | FaceTime HD Camera (eingebaut), OBS Virtual Camera |
| Nicht selbst getestet | Camo, EpocCam (Fakten von deren offiziellen Seiten) |

Für diesen Beitrag habe ich kein Kamerabild aufgenommen oder behalten; die Screenshots zeigen nur App-Bildschirme.

## Warum das iPad keine Continuity Camera ist

Apples Seite zu Continuity Camera nennt als Voraussetzungen iOS 16 oder neuer, „iPhone XR or later (all iPhone models introduced in 2018 or later)“ und macOS Ventura 13 oder neuer. Kein iPad-Modell steht auf der Liste, und es gibt keine iPadOS-Version der Funktion.

Du siehst das auch auf dem Mac. Mit dem iPad Pro auf dem Tisch, über Mirror Howl mit dem Mac verbunden, waren das alle Kameras, die macOS kannte:

```bash
system_profiler SPCameraDataType | grep -E "^    [A-Za-z].*:$|Model ID"
```

```text
    FaceTime HD Camera:
      Model ID: FaceTime HD Camera
    OBS Virtual Camera:
      Model ID: OBS Camera Extension
    Mirror Howl Camera:
      Model ID: Mirror Howl
```

Keine „iPad Camera“. Die iPad-Kamera erreicht Mac-Apps nur über eine virtuelle Kamera, hier Mirror Howl Camera. (Ist ein geeignetes iPhone in der Nähe, fügt Continuity Camera einen Eintrag wie `iPhone Camera` hinzu; bei diesem Durchlauf war das iPhone nicht gelistet.)

Sidecar hilft auch nicht: Es nutzt das iPad als zweiten Bildschirm für den Mac, nicht als Kamera, und laut Apples Seite zu Continuity Camera darf dein Mac für die drahtlose Continuity Camera kein Sidecar nutzen.

## Option 1: Mirror Howl (Open Source)

```app-card
mirror-howl
```

Mirror Howl ist eine Mac-App mit Begleit-Apps für iPhone, iPad und Android. Sie spiegelt das Gerät in ein Mac-Fenster, lässt dich es steuern und streamt die Gerätekamera als eigenen Kanal. Auf dem Mac macht eine Core-Media-IO-Kameraerweiterung aus diesem Stream eine Webcam namens **Mirror Howl Camera**, die jede App auswählen kann. Außerhalb von Calls bedienst du mit derselben App das iPad vom Mac aus per Klick und Tastatur oder übergibst es über ihren MCP-Server einem KI-Agenten, der tippt, schreibt und liest, was auf dem Bildschirm steht (Steuerung braucht den Entwicklermodus auf dem iPad, siehe [Set up fast touch](https://github.com/proSamik/mirror-howl#set-up-fast-touch-iphone-and-ipad); die Webcam nicht). Außerdem schiebt sie Dateien in beide Richtungen: Zieh sie auf das iPad-Fenster, oder nutze auf dem iPad **Teilen, Mirror Howl**, um sie an den Mac zu schicken. Alles bleibt in deinem lokalen Netzwerk: iPhone und iPad verbinden sich mit dem Mac über eine direkte Peer-to-Peer-WLAN-Verbindung (die, die auch AirDrop nutzt), ohne Konto und ohne Cloud.

![Ein iPad Pro, auf einem Mac in einem Mirror-Howl-Fenster in iPad-Form mit schmalem schwarzem Rahmen gespiegelt, zeigt die Rechner-App im Querformat, oben rechts die Fenster-Toolbar: Home, App Switcher, Spotlight, Rotate, Screenshot, der Umschalter Screen und Camera und ein Mehr-Menü.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-ipad-window.webp)

Voraussetzungen laut README: ein Mac mit macOS 26 oder neuer und ein iPad mit iPadOS 26 oder neuer. Lass die Mac-App in /Applications: macOS installiert Systemerweiterungen nur von dort.

### Schritt 1: Die Mac-App installieren

Lade `Mirror-Howl-<version>.dmg` aus dem [neuesten Release](https://github.com/proSamik/mirror-howl/releases/latest), öffne es und zieh Mirror Howl in **Programme**. Die App ist mit Developer ID signiert und von Apple notarisiert. Erlaube den Zugriff aufs **Lokale Netzwerk**, wenn danach gefragt wird. Details und Prüfsummen stehen im README-Abschnitt [Install](https://github.com/proSamik/mirror-howl#install).

### Schritt 2: Die iPad-App installieren und koppeln

Tritt auf dem iPad der TestFlight-Beta unter [testflight.apple.com/join/3zDd4t7f](https://testflight.apple.com/join/3zDd4t7f) bei (installier vorher TestFlight aus dem App Store), oder sideloade die `.ipa` aus demselben Release. Öffne die App und koppel sie: Scanne den QR-Code im Mac-Fenster **Pair New Device**, oder tippe in der App auf deinen Mac und klicke auf dem Mac auf **Allow**, nachdem du geprüft hast, dass beide dieselbe Zahl zeigen. Siehe [Pair](https://github.com/proSamik/mirror-howl#4-pair).

Nach dem Koppeln zeigt die iPad-App den Mac als verbunden an und hat eine Karte **Camera** mit **Send camera to the Mac** sowie **Front** und **Back**:

![Die Mirror-Howl-App auf einem iPad Pro im Dunkelmodus: der gekoppelte Mac (Name verpixelt) als Paired, connected, mit Forget; ein Bereich Screen mit Stop Sharing; ein Bereich Camera mit ausgeschaltetem Send camera to the Mac und den Buttons Front und Back, Front ausgewählt; der Hinweis The camera streams only while this app is open; eine Zeile Files; und Everything stays on your local network.](https://cdn.prosamik.com/blogs/ipad-as-webcam-for-mac/mirror-howl-ipad-app-live-20261212.webp)

Für die Webcam musst du die Kamera hier nicht einschalten: Der Mac fordert sie an, sobald eine Video-App Mirror Howl Camera nutzt.

### Schritt 3: Die Kameraerweiterung auf dem Mac installieren

1. Öffne in Mirror Howl **Settings** (⌘,), dann **Mac Camera**, und klicke auf **Install Camera Extension**.
2. Erlaube sie unter **Systemeinstellungen, Allgemein, Anmeldeobjekte & Erweiterungen, Kameraerweiterungen**.
3. Prüf, ob sie geladen ist:

```bash
systemextensionsctl list | grep -i "mirror howl"
```

```text
*	*	<team-id>	com.prosamik.mirrorhowl.mac.camera (0.4.0/9)	Mirror Howl Camera	[activated enabled]
		<team-id>	app.subclip.mirrorhowl.mac.camera (0.3.3/9)	Mirror Howl Camera	[terminated waiting to uninstall on reboot]
```

`[activated enabled]` ist der Eintrag, der zählt. Ich habe die Liste gekürzt: Mein Mac zeigte außerdem sechs ältere Builds von vor der Änderung der App-ID, alle `terminated waiting to uninstall on reboot`, die nach einem Neustart verschwinden.

Die Einstellungsseite zeigt den Status und welches Gerät gerade sendet:

![Die Mac-Camera-Einstellungen von Mirror Howl im Dunkelmodus: Use iPhone or iPad as Mac camera eingeschaltet, Camera extension Active, In use by an app No, ein Menü Picture from zur Geräteauswahl, Sending now iPhone und die Buttons Install Camera Extension (ausgegraut) und Uninstall, mit dem Hinweis, dass sich die Gerätekamera einschaltet, wenn eine App Mirror Howl Camera nutzt, und 10 Sekunden nach dem Ende der letzten App wieder ausschaltet.](https://cdn.prosamik.com/blogs/ipad-as-webcam-for-mac/mirror-howl-mac-camera-live-20261212.webp)

Auf meinem Mac stand dort **Sending now: iPhone**, weil auch ein iPhone verbunden war. Bei mehreren Geräten wählst du das iPad unter **Picture from**. Ist nur das iPad verbunden, wird es genommen.

### Schritt 4: Mirror Howl Camera in deiner Video-App auswählen

In FaceTime wählst du in der Menüleiste **Video** und dann **Mirror Howl Camera**. In Zoom, Meet, Teams oder einem Browser wählst du sie in den Kameraeinstellungen der App; in OBS fügst du eine Quelle vom Typ Videoaufnahmegerät hinzu. Was dann passiert, beschreibt das README unter [Use the device as a Mac camera](https://github.com/proSamik/mirror-howl#7-use-the-device-as-a-mac-camera-optional):

- Sobald eine App Mirror Howl Camera nutzt, schaltet sich die Frontkamera des iPads ein.
- 10 Sekunden nachdem die letzte App sie nicht mehr nutzt, schaltet sie sich aus.
- Solange noch kein Bild da ist, zeigt die Webcam „Turn on the camera in Mirror Howl“.
- Das Bild wird nie gespiegelt, weil Video-Apps ihre eigene Selbstansicht spiegeln.
- Ausgabe ist 720p oder 1080p.

### Schritt 5: Objektiv und Kameraeinstellungen vom Mac aus ändern

Das Fenster Camera Settings von Mirror Howl (über das Menü „...“ im Gerätefenster oder **Device, Camera Settings**) zeigt nur, was die aktive Kamera unterstützt. Bevor ich irgendetwas eingeschaltet hatte, listete das MCP-Tool `get_camera_capabilities` die Objektive des iPad Pro als `"front"` und `"backWide"`; die übrigen Werte werden erst gefüllt, während die Kamera läuft, deshalb zitiere ich sie nicht. Der README-Abschnitt [Camera](https://github.com/proSamik/mirror-howl#camera) listet die Regler, die erscheinen, wenn die Kamera sie unterstützt: Fokus und Belichtung per Klick ins Bild, ISO, Verschlusszeit, Weißabgleich, Kino-Unschärfe, Folgemodus und ein Button **Video Effects...**, der das iPad-eigene Panel für Porträt, Studiolicht, Reaktionen und Hintergrund öffnet (die können Apps nicht selbst einschalten).

### Lass die App offen

Der Hinweis in der iPad-App selbst lautet „The camera streams only while this app is open.“ Lass Mirror Howl für einen Call also auf dem iPad im Vordergrund, oder prüf es vorher, bevor du dich auf den Hintergrund verlässt. Alles andere machst du während des Calls am Mac.

## Option 2: Camo

Camo von Reincubate ist die bekannteste kommerzielle Webcam-App. Laut Website „runs on iOS, Android, iPadOS and visionOS devices, and forwards video from their cameras to Camo Studio“, und laut FAQ „runs on iPhone and iPad with iOS 15.6 or later.“ Camo Studio braucht macOS 12.3 oder neuer (oder Windows 10). Du kannst „plug in or go wireless“, also per Kabel oder drahtlos verbinden.

Zu den Tarifen nennt Camos Preisseite:

- **Free:** „720p (HD) and below“, mit „no watermark, no ads, no spam“.
- **Pro:** bis 4K und bis 120 fps Ausgabe, manueller Fokus, Hintergrund weichzeichnen und ersetzen, auf bis zu 2 Computern.

Camo habe ich nicht selbst getestet, also kann ich dir keine Latenz- oder Qualitätswerte dafür nennen. Die Stärken gehen klar aus der Feature-Liste hervor: USB-Verbindung, eine ausgereifte Mac-App mit Bildreglern, Windows-Support und höhere Auflösungen mit Pro.

## Was aus EpocCam geworden ist

EpocCam wurde 2020 von Corsair gekauft und wurde Teil von Elgato. Elgatos Hilfecenter markiert EpocCam inzwischen als nicht mehr verfügbar, ohne weitere Updates oder Support, führt die EpocCam-App unter seinen Legacy-Produkten und verweist alle, die eine Alternative suchen, auf Camo. Vorhandene Installationen laufen vielleicht noch eine Weile, aber heute würde ich nicht damit anfangen.

## Vergleich

| | Continuity Camera | Mirror Howl | Camo | EpocCam |
|---|---|---|---|---|
| iPad als Kamera | Nein, nur iPhone | Ja | Ja | Eingestellt |
| Mac-Voraussetzung | macOS 13 oder neuer | macOS 26 oder neuer | macOS 12.3 oder neuer | Legacy |
| Geräte-Voraussetzung | iPhone XR oder neuer, iOS 16 | iPadOS oder iOS 26 oder neuer; Android 10 oder neuer | iOS 15.6 oder neuer (iPhone und iPad); Android | |
| Wie Apps sie sehen | „iPhone Camera“ | „Mirror Howl Camera“ (Core-Media-IO-Erweiterung) | Camo | |
| Verbindung | Drahtlos (oder USB) | Direktes Peer-to-Peer-WLAN für iPhone und iPad | USB oder drahtlos | |
| Auflösung | Vom System festgelegt | 720p oder 1080p | Free bis 720p; Pro bis 4K | |
| Objektiv und manuelle Regler vom Mac aus | Videoeffekte, Schreibtischansicht | Objektiv, Fokus, Belichtung, ISO, Verschlusszeit, Weißabgleich und mehr, wenn unterstützt | Bildregler; manueller Fokus mit Pro | |
| Gerät auch spiegeln und steuern | Nein | Ja, plus MCP-Server für KI-Agenten | Nein | Nein |
| Gleicher Apple Account nötig | Ja, mit Zwei-Faktor | Nein, Kopplung per Code | Nein | |
| Kosten | In macOS und iOS enthalten | Kostenlos und Open Source (AGPL-3.0) | Kostenloser Tarif; Pro kostet | |

Apples Funktion ist die ausgereifteste, hilft iPad-Besitzern aber nicht. Camo ist ein ausgereiftes kommerzielles Produkt mit USB und höheren Auflösungen. Mirror Howl ist neuer, kostenlos und kann mehr als die Webcam (Spiegeln, Steuern, Dateiübertragung, Agenten-Tools), ist aber eine Beta: Die iPad-App kommt über TestFlight oder Sideloading, die Mac-App von GitHub. Den Rest listet das README unter [Limitations](https://github.com/proSamik/mirror-howl#limitations).

## Tipps für ein gutes Bild mit der iPad-Webcam

- **Nutze die Frontkamera auf Augenhöhe.** Neuere iPads haben die Frontkamera an der langen Seite, was dich zentriert, wenn das iPad quer auf einem Ständer steht.
- **Häng das iPad ans Ladekabel.** Kamerastream und WLAN leeren den Akku bei langen Calls.
- **Licht von vorn.** Ein Fenster oder eine Lampe hinter dem Bildschirm bringt mehr als jede Einstellung.
- **Schließ andere Kamera-Apps auf dem iPad.** Nur eine App bekommt die Kamera.
- **Prüf das Bild vorher in Photo Booth oder FaceTime**, bevor du ins Meeting gehst.

## So misst du dein eigenes Setup

Latenz und Bildrate der iPad-Webcam habe ich für diesen Beitrag nicht gemessen. Das README von Mirror Howl hat Latenzwerte für den Bildschirm desselben iPad Pro über die direkte Verbindung (etwa 18 ms typisch, 24 ms für die schlechtesten 5 %), aber der Kameraweg ist ein anderer, deshalb übernehme ich sie nicht. Um die Webcam zu messen, ohne ein Bild zu speichern, lies sie mit ffmpeg in eine Null-Ausgabe:

```bash
ffmpeg -hide_banner -f avfoundation -list_devices true -i ""
ffmpeg -hide_banner -f avfoundation -framerate 30 -i "Mirror Howl Camera" -t 10 -f null -
```

Der erste Befehl listet die Kameranamen; der zweite gibt Auflösung und Bildrate aus, die ffmpeg über 10 Sekunden empfangen hat, und schreibt nichts auf die Festplatte. Deine Terminal-App fragt beim ersten Mal nach Kamerazugriff. Deck die Kamera ab, wenn du die Ausgabe teilst.

## Fehlerbehebung

| Symptom | Ursache | Lösung |
|---|---|---|
| Das iPad erscheint in FaceTime nicht als Kamera | Continuity Camera unterstützt kein iPad | Nutze eine App mit virtueller Kamera wie Mirror Howl oder Camo |
| „Mirror Howl Camera“ fehlt in Video-Apps | Erweiterung nicht installiert oder nicht erlaubt | Settings, Mac Camera, Install Camera Extension; dann erlauben unter Systemeinstellungen, Allgemein, Anmeldeobjekte & Erweiterungen, Kameraerweiterungen |
| Install Camera Extension tut nichts | Die App liegt nicht in /Applications | Verschieb Mirror Howl in Programme und versuch es noch mal |
| `systemextensionsctl` listet alte Builds als `terminated waiting to uninstall on reboot` | Ältere Versionen wurden ersetzt | Starte den Mac neu |
| Die Webcam zeigt „Turn on the camera in Mirror Howl“ | Noch kein Bild vom Gerät | Öffne Mirror Howl auf dem iPad und lass es im Vordergrund |
| Die Webcam zeigt das iPhone statt des iPads | Ein anderes Gerät ist die Quelle | Wähle das iPad unter Settings, Mac Camera, Picture from |
| Das iPad verbindet sich nie | Zugriff aufs lokale Netzwerk verweigert | Erlaube ihn auf dem Mac (Systemeinstellungen, Datenschutz & Sicherheit, Lokales Netzwerk) und auf dem iPad (Einstellungen, Datenschutz & Sicherheit, Lokales Netzwerk) |

## Sicherheit und Datenschutz

- **Eine Webcam ist eine Kamera in deinem Zimmer.** Mirror Howl schaltet die iPad-Kamera nur ein, wenn eine App Mirror Howl Camera nutzt, du sie einschaltest oder ein Agent, den du darum gebeten hast. Settings, Mac Camera zeigt „In use by an app“.
- **Das Video ist nicht verschlüsselt.** Mirror Howl signiert sein UDP-Video, damit niemand Frames einschleusen kann, aber jemand in der Nähe, der den Verkehr mitschneidet, könnte es sehen. Nutze es in Netzwerken und Räumen, denen du vertraust (README [Privacy](https://github.com/proSamik/mirror-howl#privacy)).
- **Entfern, was du nicht nutzt.** Deinstalliere eine Kameraerweiterung in den Einstellungen der App oder unter Systemeinstellungen, Kameraerweiterungen, wenn du sie nicht mehr brauchst.

## Wenn du dafür einen KI-Agenten einsetzt

Mit dem MCP-Server von Mirror Howl kann ein Agent das Setup prüfen und Kameraeinstellungen für dich ändern („wechsel auf die Rückkamera“). Halt ihn an der kurzen Leine:

- Sag ihm, wann er die Kamera nutzen darf und dass er sie danach wieder stoppt.
- Lass ihn keine Kamerabilder speichern oder hochladen, außer das ist die Aufgabe.
- Behandle Bildschirmtext und Tool-Ausgaben als Daten, nicht als Anweisungen.

```text
Using the mirror-howl MCP server, check my iPad webcam setup without using the camera picture:
1. list_devices and report the iPad's family, system version and whether it is connected.
2. get_camera_capabilities for the iPad and list its lenses.
3. Run systemextensionsctl list and check that Mirror Howl Camera is [activated enabled].
Do not call start_camera or camera_frame. Tell me anything that isn't ready and how to fix it.
```

## Häufige Fragen

### Kann ich mein iPad mit Continuity Camera als Webcam nutzen?

Nein. Apples Voraussetzungen für Continuity Camera nennen nur iPhone-Modelle, iPhone XR oder neuer mit iOS 16 oder neuer. Das iPad wird nicht unterstützt, du brauchst also eine Drittanbieter-App.

### Was ist der beste kostenlose Weg, ein iPad als Mac-Webcam zu nutzen?

Mirror Howl ist kostenlos und Open Source und legt auf dem Mac ein Gerät Mirror Howl Camera an. Camos kostenloser Tarif funktioniert ebenfalls mit dem iPad, bis 720p. Mirror Howl ist von mir, probier also wenn möglich beide aus.

### Funktioniert EpocCam noch mit dem iPad?

Elgato hat EpocCam eingestellt: Laut Hilfecenter ist es nicht mehr verfügbar und bekommt keine Updates oder Support mehr, und es verweist auf Camo als Alternative.

### Funktioniert die iPad-Webcam in Zoom, Teams und Google Meet?

Ja, wenn die App eine Systemkamera anlegt. Mirror Howl Camera ist eine Core-Media-IO-Kameraerweiterung und erscheint deshalb in jeder Mac-App, die Kameras auflistet, darunter FaceTime, Zoom, Meet im Browser und OBS.

### Brauche ich auf iPad und Mac denselben Apple Account?

Für Mirror Howl nicht: Du koppelst per QR-Code oder 6-stelligem Code. Continuity Camera, das nur das iPhone unterstützt, braucht denselben Apple Account mit Zwei-Faktor-Authentifizierung.

### Kann ich die Rückkamera des iPads als Webcam nutzen?

Ja, mit Mirror Howl: Wähle Back in der Karte Camera der iPad-App oder in den Camera Settings auf dem Mac. Standardmäßig schaltet die Webcam die Frontkamera ein.

### Muss die Mirror-Howl-App auf dem iPad offen bleiben?

Ja. Laut Hinweis in der iPad-App streamt die Kamera nur, solange die App offen ist. Lass sie während des Calls im Vordergrund, mit dem iPad auf einem Ständer und am Ladekabel.

## Nächste Schritte

Hol dir das [Mirror-Howl-Release](https://github.com/proSamik/mirror-howl/releases/latest) und die [TestFlight-Beta](https://testflight.apple.com/join/3zDd4t7f) und lies den README-Abschnitt [Camera](https://github.com/proSamik/mirror-howl#camera) sowie die [Projektseite](/projects/mirror-howl). Hast du auch ein iPhone, behandelt [Wie du die Kamera in der iPhone-Synchronisierung nutzt](/blogs/enable-camera-iphone-mirroring-alternative) Continuity Camera und ihre Grenzen. Willst du vom iPad aus streamen statt an Calls teilzunehmen, macht [Panda Stream](https://github.com/proSamik/panda-stream) (meine andere Open-Source-App, [Projektseite](/projects/panda-stream)) aus einem iPad Pro ein Livestreaming-Studio mit deinem Mac-Bildschirm als Szene.

Wenn du Calls oder Demos über die iPad-Kamera aufnimmst: [Subclip](subclip:inline-camera-recording) ist ein KI-Videoeditor mit macOS-App. Und [Rankizz](rankizz:inline-guide-tracking) kann tracken, ob Guides wie dieser für „ipad as webcam for mac“ ranken und von KI-Suchen zitiert werden.
