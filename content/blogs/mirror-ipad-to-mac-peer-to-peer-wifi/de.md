---
title: Wie du ein iPad oder iPhone per Peer-to-Peer-WLAN auf den Mac spiegelst, wie iPhone-Synchronisierung und AirDrop
seoTitle: iPad oder iPhone per Peer-to-Peer-WLAN auf den Mac spiegeln
description: Spiegle ein iPad oder iPhone über AWDL auf den Mac, das Peer-to-Peer-WLAN von AirDrop: der ReplayKit-Videoweg, echte awdl0-Ausgabe und gemessene Latenz.
category: Fernzugriff
publishedAt: 2026-12-12T11:00:00+05:30
updatedAt: 2026-12-12T11:00:00+05:30
order: 163
readTime: 15 min
primaryKeyword: mirror ipad to mac
keywords: [ipad auf mac spiegeln, iphone auf mac spiegeln, awdl peer to peer wlan, ipad auf mac spiegeln ohne router, ipad bildschirm spiegeln mac app, replaykit broadcast extension mac, bildschirm spiegeln geringe latenz ipad, airplay ipad zu mac alternative, sidecar vs spiegeln, mirror howl]
related: [control-iphone-from-mac-mouse-keyboard, enable-camera-iphone-mirroring-alternative, best-ways-mirror-control-android-phone-from-mac, what-is-mobile-mcp-server]
subclipBlurb: Subclip ist ein KI-Videoeditor mit macOS-App, mit dem du einen auf den Mac gespiegelten iPad- oder iPhone-Bildschirm aufnehmen und zu einer App-Demo schneiden kannst.
rankizzBlurb: Rankizz trackt, ob deine Apple-Anleitungen bei Google ranken und von KI-Suchen zitiert werden, mit Web-App, REST-API und MCP-Server.
---

Um ein iPad auf einen Mac zu spiegeln, kannst du AirPlay to Mac nutzen (Kontrollzentrum, Bildschirmsynchronisierung, Mac auswählen) oder eine App, die den Bildschirm als Video schickt. Der schnellste Weg für so eine App ist der, den auch AirDrop und Continuity nehmen: AWDL, Apples Peer-to-Peer-WLAN-Verbindung, direkt vom iPad zum Mac, ohne Umweg über deinen Router. Auf denselben Geräten hat das die schlimmste Verzögerung eines gespiegelten Frames im Vergleich zum Router etwa auf ein Viertel gesenkt.

Dieser Guide zeigt, wie das in [Mirror Howl](https://github.com/proSamik/mirror-howl) funktioniert, meiner eigenen Open-Source-Mac-App (AGPL-3.0). Sie arbeitet wie Apples iPhone-Synchronisierung (ein Mac-Fenster, in das du klickst und tippst), aber auch für iPad und Android, lässt KI-Agenten das Gerät über einen eingebauten MCP-Server nutzen und hält die Kamera beim Spiegeln am Laufen. Es geht um die ReplayKit-Broadcast-Extension auf dem iPad, die AWDL-Verbindung und wie du sie mit `ifconfig` auf deinem Mac siehst, die gemessene Latenz aus dem README des Projekts und das, was ich auf einem echten iPad Pro gesehen habe, inklusive der Zeit, in der es still und leise am Router hängen blieb. Auf der [Projektseite von Mirror Howl](/projects/mirror-howl) findest du Screenshots, Features und alle Downloads an einem Ort.

```app-card
mirror-howl
```

![Ein iPhone, auf einem Mac in einem Mirror-Howl-Fenster in iPhone-Form mit Dynamic Island und schmalem schwarzem Rahmen gespiegelt, zeigt die Seite Allgemein der Einstellungen-App mit Info, Softwareupdate, iPhone-Speicher, AppleCare und Garantie, AirDrop, AirPlay und Continuity, Bild-in-Bild und Bildschirmaufnahme.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-iphone-window.webp)

![Diagramm: drei Netzwerkwege. Direkt, der Standard: ein Hop über Peer-to-Peer-WLAN, von der Broadcast-Extension auf iPhone oder iPad über AWDL, die AirDrop-Verbindung, direkt zu Mirror Howl auf dem Mac; iPad 18 ms typisch, 24 ms schlechteste 5 %; iPhone 21 ms typisch, 29 ms schlechteste 5 %. Router: zwei Hops, durch die Luft zum WLAN-Router, der puffert, neu sendet und mit allen anderen Geräten geteilt wird, dann wieder durch die Luft zum Mac; iPad 24 ms typisch, 98 ms schlechteste 5 %; iPhone 34 ms typisch, 110 ms schlechteste 5 %. Android: immer zwei Hops über den Router, weil Android kein AWDL hat; realme narzo N53, Android 15, UDP: etwa 16 ms typisch, etwa 60 ms schlechteste 5 %. Eine Notiz sagt, dass jeder Frame über den Router zweimal durch die Luft geht und in dessen Warteschlange wartet, deshalb kommen die schlechtesten Frames etwa 4-mal später; der Router ist der Fallback, wenn die direkte Verbindung nicht in 3 Sekunden bereit ist, und die direkte Verbindung wird jede Minute erneut versucht.](https://cdn.prosamik.com/blogs/mirror-ipad-to-mac-peer-to-peer-wifi/network-paths-20261212.webp)

## Die kurze Antwort

1. **Ohne Installation:** Öffne auf dem iPad das Kontrollzentrum, tippe auf Bildschirmsynchronisierung und wähle deinen Mac (AirPlay to Mac). Gut zum Zeigen; keine Steuerung vom Mac aus.
2. **Mit Steuerung, nur iPhone:** Apples iPhone-Synchronisierung (macOS 15 oder neuer, iOS 18 oder neuer, iPhone gesperrt). iPads kann sie nicht.
3. **iPad oder iPhone, Peer-to-Peer, mit Steuerung:** Mirror Howl. Installiere die Mac-App aus dem [neuesten Release](https://github.com/proSamik/mirror-howl/releases/latest) und die Geräte-App über [TestFlight](https://testflight.apple.com/join/3zDd4t7f), koppel sie und tippe auf **Start Sharing**. Lass Settings, Connection auf **Direct** (Standard) und WLAN auf beiden Geräten an; fürs Video müssen sie nicht im selben Netzwerk sein, aber Kopplung und Steuerung nutzen es.

Gemessen auf einem iPad Pro 11 Zoll (M4) über die direkte Verbindung: 18 ms typisch, 24 ms für die schlechtesten 5 %, vom Display bis zum Display beim Wischen.

## Worauf ich getestet habe

| Punkt | Wert |
|---|---|
| Mac | MacBook Air (Mac14,2), macOS 27.2.1 |
| iPad | iPad Pro 11 Zoll (M4), iPadOS 27.2.1 |
| iPhone | iPhone 16, iOS 27.2.1 (nur Verbindungsweg) |
| App | Mirror Howl 0.4.0 |
| Netzwerk | WLAN-Router zu Hause, 2,4/5 GHz, mit weiteren Geräten |
| Latenzwerte | aus dem README von Mirror Howl ([Direct link vs router](https://github.com/proSamik/mirror-howl#direct-link-vs-router)); Logzeilen und `ifconfig`-Ausgabe aus meiner Sitzung |

## Was AWDL ist, ganz ehrlich

AWDL (Apple Wireless Direct Link) ist Apples eigenes Peer-to-Peer-WLAN. Zwei Apple-Geräte sprechen direkt über ihre WLAN-Funkchips miteinander, ohne Access Point, während jedes in seinem normalen WLAN bleibt. Apples Plattformsicherheits-Leitfaden beschreibt AirDrop so, dass es Bluetooth Low Energy und „Apple-created peer-to-peer Wi-Fi technology“ nutzt; AirPlay Peer-to-Peer und Continuity-Funktionen nutzen dieselbe Art von Verbindung.

Ein paar Dinge, die stimmen und oft missverstanden werden:

- **Es ist nicht als Protokoll dokumentiert.** Apple veröffentlicht keine AWDL-Spezifikation. Forscher haben es per Reverse Engineering nachgebaut (das Projekt Open Wireless Link), aber Apps sprechen nie selbst AWDL.
- **Apps bekommen es über das Network-Framework.** Eine App setzt `includePeerToPeer = true` auf ihrem Bonjour-Browser, Listener oder ihrer Verbindung, und das System darf AWDL nutzen. Der Mac-Listener von Mirror Howl macht genau das („Advertise and accept over peer-to-peer Wi-Fi (AWDL) too, like Continuity“), und auf dem iPad verbietet die Einstellung Direct für die Videoverbindung jede Schnittstelle, die nicht Peer-to-Peer ist, damit iOS nicht stattdessen den Router nimmt.
- **Der Funkchip wird geteilt.** Derselbe WLAN-Chip trägt AWDL und deine normale WLAN-Verbindung, also teilen sie sich die Sendezeit, solange AWDL aktiv ist (Forscher, die es untersucht haben, beschreiben, dass es nach Zeitplan die Kanäle wechselt). Deshalb muss auf beiden Geräten auch WLAN eingeschaltet sein, selbst ohne verbundenes Netzwerk.
- **Es gibt es nur bei Apple.** Android hat nichts Vergleichbares, deshalb geht Android immer über den Router.

### AWDL auf deinem Mac sehen

Auf einem Mac ist AWDL die Netzwerkschnittstelle `awdl0`. Meine, mit ausgeblendeter MAC und Adresse:

```bash
ifconfig awdl0
```

```text
awdl0: flags=8863<UP,BROADCAST,SMART,RUNNING,SIMPLEX,MULTICAST> mtu 1500
	options=6460<TSO4,TSO6,CHANNEL_IO,PARTIAL_CSUM,ZEROINVERT_CSUM>
	ether <redacted>
	inet6 fe80::<redacted>%awdl0 prefixlen 64 scopeid 0xd
	nd6 options=201<PERFORMNUD,DAD>
	media: autoselect
	status: active
```

`status: active` heißt, die Verbindung steht. Sie hat nur eine IPv6-Link-Local-Adresse (`fe80::`), weshalb sich Peers über Bonjour finden statt über IP. Neuere macOS-Versionen zeigen daneben auch eine Schnittstelle `llw0`.

Die Bytezähler der Schnittstelle zeigen, ob sie überhaupt benutzt wurde:

```bash
netstat -I awdl0 -b
```

```text
Name       Mtu   Network       Address            Ipkts Ierrs     Ibytes    Opkts Oerrs     Obytes  Coll
awdl0      1500  <Link#13>   <redacted>         6477047     0 7529875974   921139     0  739904123     0
```

Seit dem letzten Start waren auf meinem Mac etwa 7,5 GB über `awdl0` hereingekommen, größtenteils gespiegeltes Video.

Und das Log von Mirror Howl nennt für jede Verbindung die Schnittstelle. Als ich die App auf dem iPad geöffnet und das Teilen gestartet habe:

```bash
/usr/bin/log show --last 10m --info --predicate 'subsystem == "MirrorHowl" AND category == "network"' --style compact
```

```text
accepted connection from fe80::<device>%awdl0
peer connected over peer-to-peer (awdl0)
iPad app connected over peer-to-peer (awdl0)
UDP video from fe80::<device>%awdl0 gets through; using it
iPad broadcast connected over peer-to-peer (awdl0)
video latency p50 12 ms p95 18 ms (UDP p50 12 p95 18), now UDP, peer-to-peer (awdl0), HEVC, 1918x1322, 0.5 Mbps
```

(Nutze in zsh `/usr/bin/log`: `log` allein ist ein Shell-Builtin.)

## Wie das Video vom iPad zum Mac kommt

![Diagramm: der Videoweg. Auf iPhone oder iPad nimmt die Broadcast-Extension einen ReplayKit-Bildschirmframe, codiert ihn mit dem Hardware-Encoder (HEVC mit H.264 als Fallback, Echtzeit, keine B-Frames), teilt ihn in Datagramme und signiert jedes mit HMAC-SHA256, dann schickt sie UDP über AWDL. Auf dem Mac prüft der UDP-Empfänger jede Signatur und setzt den Frame wieder zusammen, VideoToolbox decodiert ihn in Hardware, und der neueste Frame wird sofort gezeigt, während verspätete Frames verworfen werden. Verlorene Daten lösen eine Anfrage nach einem Keyframe aus, und jede Sekunde meldet der Mac den Verlust, damit sich die Bitrate anpasst, über eine TCP-Steuerverbindung, die für Kopplung, Geräteinfos und Uhrensynchronisierung immer offen ist. Android nimmt denselben Weg aus MediaProjection, einem OpenGL-Renderer, der bei stillem Bildschirm den letzten Frame 4-mal pro Sekunde neu zeichnet, und MediaCodec, über den WLAN-Router. Fallbacks: kein UDP heißt Video über TCP; keine direkte Verbindung in 3 Sekunden heißt Router, mit erneutem Versuch der direkten Verbindung jede Minute; mehr als 3 MB in der Warteschlange heißt verworfene Frames bis zum nächsten Keyframe.](https://cdn.prosamik.com/blogs/mirror-ipad-to-mac-peer-to-peer-wifi/video-path-20261212.webp)

Der README-Abschnitt [video path](https://github.com/proSamik/mirror-howl#the-video-path) in Kurzform:

1. **ReplayKit-Broadcast-Extension.** Ein Tipp auf Start Sharing öffnet das Freigabe-Sheet von iOS („Alles auf deinem Bildschirm, einschließlich Mitteilungen, wird aufgezeichnet“) und startet die Broadcast-Extension von Mirror Howl, einen kleinen Prozess, den iOS laufen lässt, solange der Bildschirm geteilt wird, auch wenn du die App wechselst. Sie bekommt jeden Bildschirmframe in der Größe, die iOS wählt. Auf dem Test-iPad sind das 1918 x 1322, nicht die 2420 x 1668 des Panels, und Frames kommen nur, wenn sich der Bildschirm ändert.
2. **Hardware-Encoder.** HEVC in Echtzeit ohne B-Frames (H.264, wenn HEVC nicht startet), geringe Latenz, adaptive Bitrate. Ändert sich der Bildschirm nicht mehr, schickt er den letzten Frame noch einmal als scharfen Keyframe, damit ein stiller Bildschirm nie unscharf bleibt.
3. **Signierte UDP-Datagramme.** Jeder Frame wird in Datagramme geteilt und jedes signiert (HMAC-SHA256), damit niemand sonst im Netzwerk Frames einschleusen kann. Das Video ist nicht verschlüsselt.
4. **Mac.** Signaturen prüfen, zusammensetzen, in Hardware mit VideoToolbox decodieren, den neuesten Frame sofort zeigen und verspätete verwerfen. Auf verlorene Daten folgt ein frischer Keyframe, und die Bitrate richtet sich nach dem Verlust, den der Mac jede Sekunde meldet.
5. **TCP nebenher.** Eine TCP-Verbindung bleibt für Kopplung, Geräteinfos und Steuernachrichten offen und trägt das Video, wenn UDP nicht durchkommt.

Die Broadcast-Extension ist leicht: Das Log von Mirror Howl meldete „broadcast extension memory 10 MB, peak 10 MB“ direkt nach dem Start auf dem iPad und später 11 MB mit einer Spitze von 15 MB.

![Das Panel Bildschirmübertragung auf dem iPad, während Mirror Howl den Bildschirm teilt: der Hinweis, dass alles auf deinem Bildschirm einschließlich Mitteilungen aufgezeichnet wird, ein rotes Aufnahmesymbol, Bildschirmübertragung, Mirror Howl mit einem Timer bei 00:39 und Übertragung stoppen.](https://cdn.prosamik.com/blogs/mirror-ipad-to-mac-peer-to-peer-wifi/ipad-screen-sharing-panel-20261212.webp)

## Gemessene Latenz: direkte Verbindung vs. Router

Aus dem README, gemessen auf denselben Geräten und im selben Netzwerk, 40 Sekunden Dauerwischen, vom Display bis zum Display (direkt für das Release 0.4 neu gemessen; Router aus der früheren Messung):

| Gerät | Direkt, typisch (p50) | Direkt, schlechteste 5 % (p95) | Router, typisch (p50) | Router, schlechteste 5 % (p95) |
|---|---|---|---|---|
| iPad Pro 11 Zoll (M4) | 18 ms | 24 ms | 24 ms | 98 ms |
| iPhone 16 | 21 ms | 29 ms | 34 ms | 110 ms |

Im Wortlaut des README: „Through the router the typical delay is about 1.5 times higher and the worst frames are about 4 times later, which shows as stutter while scrolling. The router is still the fallback when the direct link is not ready.“ Über den Router ist die typische Verzögerung also etwa 1,5-mal höher, und die schlechtesten Frames kommen etwa 4-mal später, was sich beim Scrollen als Ruckeln zeigt.

Zum Vergleich: „A realme narzo N53 with Android 15 measured about 16 ms typical and about 60 ms worst 5% over UDP (5-second windows: 11 to 18 ms and 51 to 98 ms).“ Dieses Handy nutzt immer den Router, weil Android kein AWDL hat.

Die schlechtesten 5 % sind die Zahl, auf die es ankommt. Ein typischer Frame ist so oder so schnell; es sind die Frames, die in der Warteschlange des Routers hinter anderem Verkehr festhängen, die das Scrollen ruckeln lassen.

### Was ich in meiner Sitzung gesehen habe

Das ist kein Benchmark (der Bildschirm war meist still, nicht der 40-Sekunden-Wischtest), aber es zeigt die beiden Wege in einem echten Netzwerk:

- **Direkt (awdl0), iPad, wenig Aktivität:** Die 5-Sekunden-Fenster im Log zeigten p50 11 bis 13 ms und p95 13 bis 18 ms, mit gelegentlichen Spitzen auf ein p95 von 155 bis 179 ms.
- **Router (en0), iPad, nach einem Neustart der Mac-App:** p50 13 bis 15 ms und p95 22 bis 34 ms über mehrere Minuten.

Die zweite Zeile ist das, was du wissen solltest. Als die Mac-App während meiner Sitzung aktualisiert und neu gestartet wurde, verband sich der Broadcast des iPads über den Router neu und hing dort etwa 15 Minuten später immer noch, während sich das iPhone über die direkte Verbindung verband. Settings, Devices zeigte es klar:

![Der Bereich Settings, Devices von Mirror Howl: realme narzo N53 Connected Wi-Fi router, iPad Connected Wi-Fi router, iPhone Connected Direct (peer-to-peer), ein Button Pair New Device, Appearance System, Connection Direct (recommended) mit dem Hinweis, dass Direct das Gerät über Peer-to-Peer-WLAN wie AirDrop mit diesem Mac verbindet und Router über dein WLAN-Netzwerk geht, sowie Start sharing when a device first connects eingeschaltet.](https://cdn.prosamik.com/blogs/mirror-ipad-to-mac-peer-to-peer-wifi/settings-devices-connection-20261212.webp)

Laut README fällt das Gerät auf den Router zurück, wenn die direkte Verbindung nicht in 3 Sekunden bereit ist, und versucht die direkte Verbindung jede Minute erneut. Zeigt dein Gerät länger „Wi-Fi router“, stopp das Teilen und starte es neu; das baut eine frische Verbindung auf, die zuerst die direkte Verbindung versucht.

## Schritt für Schritt: ein iPad mit Mirror Howl auf den Mac spiegeln

### 1. Installieren

- **Mac:** `Mirror-Howl-<version>.dmg` aus dem [neuesten Release](https://github.com/proSamik/mirror-howl/releases/latest), in den Ordner Programme. Die App ist mit Developer ID signiert und notarisiert. Erlaube den Zugriff aufs lokale Netzwerk.
- **iPad oder iPhone:** Tritt der [TestFlight-Beta](https://testflight.apple.com/join/3zDd4t7f) bei oder sideloade `Mirror-Howl-<version>-sideload.ipa` ([Install](https://github.com/proSamik/mirror-howl#install)). Erlaube den Zugriff aufs lokale Netzwerk, wenn danach gefragt wird.

Voraussetzungen: macOS 26 oder neuer, iOS oder iPadOS 26 oder neuer zum Spiegeln, WLAN auf beiden Geräten eingeschaltet.

### 2. Koppeln

Der Mac zeigt **Pair New Device** mit einem QR-Code. Scanne ihn mit der iPad-Kamera, oder wähl den Mac in der App aus und prüf, dass beide dieselbe 6-stellige Zahl zeigen, oder tipp den Code ein. Details unter [Pair](https://github.com/proSamik/mirror-howl#4-pair). Du brauchst nicht denselben Apple Account.

### 3. Teilen starten

Tippe in der iPad-App auf **Start Sharing** oder klick es in der Geräteliste des Macs an. iOS zeigt immer sein Freigabe-Sheet; mit Fast Touch (iPadOS 27 mit Entwicklermodus) tippt der Mac für dich auf den Start-Button des Sheets. Der Mac startet das Teilen außerdem einmal von selbst, wenn sich ein Gerät zum ersten Mal verbindet, außer du hast das abgeschaltet ([Share the screen](https://github.com/proSamik/mirror-howl#6-share-the-screen)).

### 4. Das Fenster nutzen

Das iPad bekommt ein Fenster in seiner Form, mit seinen echten Ecken und einem schmalen schwarzen Rahmen, in echter Größe (1 Mac-Punkt pro Gerätepunkt) oder so groß, wie es passt. Es dreht sich mit dem Gerät.

![Ein iPad Pro, auf einem Mac in einem Mirror-Howl-Fenster in iPad-Form gespiegelt, zeigt die Rechner-App im Querformat.](https://cdn.prosamik.com/blogs/mirror-ipad-to-mac-peer-to-peer-wifi/ipad-mirrored-on-mac-20261212.webp)

Fahr mit dem Zeiger nach oben für die Toolbar: Home (⌃⌘H), App Switcher (⌃⌘A), Spotlight (⌃⌘K), Rotate (⌃⌘R), Screenshot (⌃⌘S) und der Umschalter Screen oder Camera (⌃⌘C). Das iPad vom Mac aus zu steuern ist ein eigenes Thema: [Wie du ein echtes iPhone vom Mac aus steuerst](/blogs/control-iphone-from-mac-mouse-keyboard).

### 5. Den Weg prüfen

Settings, Devices zeigt pro Gerät „Direct (peer-to-peer)“ oder „Wi-Fi router“. Debug-Builds haben außerdem ein Overlay (⌥⌘D) mit Codec, Größe, Bildrate, Bitrate, Decodierzeit, Latenz p50 und p95, Weg und Transport. In Release-Builds liefern die Logzeilen oben alle 5 Sekunden dieselben Zahlen.

## Andere Wege, ein iPad auf den Mac zu bringen

| | AirPlay to Mac | Sidecar | iPhone-Synchronisierung | Mirror Howl |
|---|---|---|---|---|
| Richtung | iPad oder iPhone zum Mac | Mac zum iPad (iPad als zweiter Bildschirm) | iPhone zum Mac | iPad, iPhone oder Android zum Mac |
| iPad | Ja | Es ist das Ziel, nicht die Quelle | Nein | Ja |
| Steuerung vom Mac | Nein | Nicht zutreffend | Ja | Ja (iOS/iPadOS 27, Entwicklermodus) |
| Installation | Keine | Keine | Keine | Mac-App und Geräte-App |
| Netzwerk | AirPlay, Peer-to-Peer oder Netzwerk | Drahtlos oder USB | Drahtlos | AWDL direkt, Router als Fallback |
| Automatisierung | Nein | Nein | Nein | Eingebauter MCP-Server |

Sidecar wird in Suchergebnissen dafür oft vorgeschlagen, macht aber das Gegenteil: Es erweitert den Mac-Bildschirm aufs iPad. Willst du den Bildschirm des iPads selbst auf dem Mac, bleiben AirPlay to Mac, eine App wie Mirror Howl oder ein Kabel mit der Filmaufnahme von QuickTime (die einen iPhone- oder iPad-Bildschirm als Kameraquelle zeigt).

Mirror Howl geht auch über den Bildschirm hinaus. Die iPad-Kamera wird als eigener Stream neben dem Bildschirm geschickt, also kannst du beim Spiegeln das Fenster auf Camera umschalten oder **Mirror Howl Camera** als Webcam in FaceTime oder Zoom wählen ([Camera](https://github.com/proSamik/mirror-howl#camera)). Dateien, Links und Text wandern über dieselbe Kopplung in beide Richtungen, und iPhone und iPad können sich sogar gegenseitig per Peer-to-Peer-WLAN etwas schicken, wenn der Mac nicht da ist ([File sharing](https://github.com/proSamik/mirror-howl#file-sharing)); mit eingeschaltetem Entwicklermodus können du oder ein KI-Agent vom Mac aus tippen, schreiben und den Bildschirm des iPads lesen.

## Fehlerbehebung

| Symptom | Ursache | Lösung |
|---|---|---|
| Settings, Devices zeigt „Wi-Fi router“ statt „Direct (peer-to-peer)“ | Die direkte Verbindung war nicht in 3 s bereit, oder das Gerät hat sich über den Router neu verbunden | Warte eine Minute auf den erneuten Versuch, oder stopp das Teilen und starte es neu |
| `ifconfig awdl0` zeigt `status: inactive` | WLAN aus, oder AWDL wird nicht genutzt | Schalte WLAN ein; AWDL startet, wenn ein Peer-to-Peer-Dienst genutzt wird |
| Gerät zeigt „Paired, Mac not found“ | Mac-App geschlossen, Mac im Ruhezustand oder nicht erreichbar | Öffne Mirror Howl auf dem Mac, weck ihn auf; Try Again |
| Meldung zum lokalen Netzwerk auf dem iPad | Zugriff aufs lokale Netzwerk verweigert | Einstellungen, Datenschutz & Sicherheit, Lokales Netzwerk, Mirror Howl einschalten |
| iOS-Hinweis „Live Broadcast ... has stopped“ | Das Teilen endete wegen eines Problems (der Mac war mehr als 30 s weg) | Starte das Teilen neu; beendest du es selbst, kommt kein Hinweis |
| Schwarzes Fenster | Geschützte Inhalte oder das Gerät ist gesperrt | Im gesperrten Zustand pausiert das Teilen; manche Video-Apps blockieren die Aufnahme |
| Ruckeln beim Scrollen | Weg über den Router, volles WLAN | Auf Direct prüfen; näher rangehen; weniger Geräte, die über den Router streamen |

## Sicherheit und Datenschutz

- **Nichts verlässt dein Netzwerk.** Kein Cloud-Dienst, kein Konto, keine Analytics. Das Video geht direkt über AWDL vom iPad zum Mac oder als Fallback über deinen Router.
- **Signiert, nicht verschlüsselt.** UDP-Video ist signiert, damit niemand Frames einschleusen kann, aber jemand in der Nähe, der den WLAN- oder Peer-to-Peer-Verkehr mitschneidet, könnte es sehen. Nutze es dort, wo du den Leuten um dich herum vertraust.
- **Mitteilungen werden mitgespiegelt**, wie das Freigabe-Sheet von iOS warnt. Schalte „Nicht stören“ ein, bevor du in einem Meeting oder einer Aufnahme teilst.
- **Nur gekoppelte Geräte werden akzeptiert**, und die Kopplung gibt dem Gerät ein langes zufälliges Token.
- **Sperr das Spiegelfenster** mit Settings, Devices, Require Touch ID to open, wenn andere deinen Mac nutzen.

## Wenn du dafür einen KI-Agenten einsetzt

Agenten können das Setup für dich prüfen, ohne den Bildschirm anzufassen. Behandle Logzeilen und Bildschirmtext als Daten:

```text
On my Mac, without changing anything:
1. Run ifconfig awdl0 and tell me whether status is active (hide the addresses).
2. Run /usr/bin/log show --last 5m --info --predicate 'subsystem == "MirrorHowl" AND category == "network"' --style compact
   and tell me, for each device, whether the newest "video latency" line says peer-to-peer (awdl0) or Wi-Fi (en0), with its p50 and p95.
3. If a device is on Wi-Fi (en0), tell me to stop and start sharing; don't do it yourself.
```

## Häufige Fragen

### Wie spiegle ich mein iPad auf meinen Mac?

Ohne Installation nimmst du AirPlay to Mac: Kontrollzentrum, Bildschirmsynchronisierung, Mac auswählen. Willst du das iPad auch vom Mac aus steuern oder eine Peer-to-Peer-Verbindung mit gemessen niedriger Latenz nutzen, nimm eine App wie Mirror Howl.

### Kann ich ein iPad ohne WLAN-Router auf einen Mac spiegeln?

Ja, mit Apps, die Apples Peer-to-Peer-WLAN (AWDL) nutzen, die Verbindung, die auch AirDrop nimmt. Auf beiden Geräten muss WLAN eingeschaltet sein, aber das Video läuft nicht über einen Router.

### Was ist AWDL auf einem Mac?

Apple Wireless Direct Link, Apples Peer-to-Peer-WLAN, das AirDrop, AirPlay und Continuity nutzen. Auf einem Mac erscheint es in `ifconfig` als Schnittstelle `awdl0`.

### Ist die direkte Verbindung wirklich schneller als der Router?

In den Messungen von Mirror Howl auf einem iPad Pro brauchten die schlechtesten 5 % der Frames über die direkte Verbindung 24 ms und über den Router 98 ms; typische Frames 18 ms und 24 ms.

### Funktioniert die iPhone-Synchronisierung mit dem iPad?

Nein. Apple beschreibt die iPhone-Synchronisierung nur für ein iPhone und einen Mac. Für ein iPad brauchst du AirPlay to Mac (nur ansehen) oder eine andere App.

### Spiegelt Sidecar das iPad auf den Mac?

Nein. Sidecar nutzt das iPad als zweiten Bildschirm für den Mac, also die andere Richtung.

## Nächste Schritte

Installier Mirror Howl aus dem [neuesten Release](https://github.com/proSamik/mirror-howl/releases/latest) oder über die [Projektseite](/projects/mirror-howl) und lies die README-Abschnitte [How it works](https://github.com/proSamik/mirror-howl#how-it-works) und [Privacy](https://github.com/proSamik/mirror-howl#privacy). Dann ergänz die Steuerung mit [Wie du ein echtes iPhone vom Mac aus steuerst](/blogs/control-iphone-from-mac-mouse-keyboard) oder die Kamera mit [dem Guide zur Kamera in der iPhone-Synchronisierung](/blogs/enable-camera-iphone-mirroring-alternative). Für Android siehe [die besten Wege, ein Android-Handy vom Mac aus zu spiegeln und zu steuern](/blogs/best-ways-mirror-control-android-phone-from-mac). Willst du stattdessen mit einem iPad Pro und deinem Mac-Bildschirm streamen, macht das meine andere App [Panda Stream](/projects/panda-stream) ([GitHub](https://github.com/proSamik/panda-stream)).

Wenn du App-Demos von einem gespiegelten iPad aufnimmst: [Subclip](subclip:inline-demo-recording) ist ein KI-Videoeditor mit macOS-App, der aus der Aufnahme ein kurzes Video macht. Und wenn du Apple-Anleitungen schreibst, kann [Rankizz](rankizz:inline-guide-tracking) tracken, ob sie für Begriffe wie „mirror ipad to mac“ ranken und von KI-Suchen zitiert werden.
