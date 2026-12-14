---
title: VNC vs RDP: Unterschiede, Sicherheit und was du vom Mac aus nimmst
seoTitle: VNC vs RDP: Was passt vom Mac aus? Sicherheit, Tempo
description: VNC vs RDP einfach erklärt: Protokolle, Ports, Sicherheit, Performance, Sitzungsmodell und welches du vom Mac aus für Windows, Linux oder macOS nimmst.
category: Fernzugriff
publishedAt: 2026-11-18T01:30:17+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 13
readTime: 9 min
primaryKeyword: vnc vs rdp
keywords: [rdp vs vnc, vnc viewer mac, mac vnc client, vnc vs rdp sicherheit, vnc über ssh tunnel, bildschirmfreigabe mac]
related: [rdp-from-mac-to-linux, ssh-into-windows-vm-from-mac, ssh-into-linux-vm-from-mac, utm-mcp-server-macos-test-automation]
subclipBlurb: Subclip ist ein KI-Videoeditor, der MCP-Server anbinden kann und eine macOS-App hat. Praktisch, wenn du aus einer aufgezeichneten Remote-Sitzung ein kurzes Tutorial machen willst.
rankizzBlurb: Rankizz trackt Keyword-Rankings und Zitate in KI-Suchen. So siehst du, ob eine Vergleichsseite wie diese gefunden und zitiert wird.
---

VNC und RDP zeigen dir beide den Desktop eines entfernten Rechners, funktionieren aber unterschiedlich. VNC schickt Bildschirm-Pixel und läuft auf fast jedem Betriebssystem. RDP ist das Protokoll von Microsoft, schickt Zeichenbefehle und ist meist schneller und besser in Windows integriert. Hier erfährst du den Unterschied, vergleichst Sicherheit und Performance und siehst, was du vom Mac aus nehmen solltest.

![Diagramm: Vom Mac aus entscheidet das Ziel. Für Windows nimmst du RDP über die Windows App auf Port 3389 mit TLS und NLA. Für macOS nimmst du VNC über die eingebaute Bildschirmfreigabe (Screen Sharing) auf Port 5900. Für Linux VNC, oder RDP, wenn dort xrdp läuft. Ein KI-Agent braucht keins von beiden, weil der MCP-Server den Bildschirm selbst aufnimmt. Keinen der Ports ins Internet stellen, lieber per SSH tunneln.](https://cdn.prosamik.com/blogs/vnc-vs-rdp/vnc-vs-rdp-mac-decision-diagram-20261214.webp)

## Die kurze Antwort

- **VNC** (Virtual Network Computing, basiert auf dem RFB-Protokoll): plattformübergreifend, teilt einen sichtbaren Bildschirm, Standardport 5900, meist unverschlüsselt, solange du keinen Tunnel oder TLS ergänzt.
- **RDP** (Remote Desktop Protocol): das Protokoll von Microsoft, legt unter Windows eine eigene Anmeldesitzung an, Standardport 3389, nutzt TLS und Network Level Authentication (NLA).
- **Vom Mac auf Windows**: RDP mit der Windows App.
- **Vom Mac auf macOS**: VNC über die eingebaute Bildschirmfreigabe (Screen Sharing).
- **Vom Mac auf Linux**: VNC, oder RDP, wenn auf der Linux-Kiste xrdp läuft.
- **Mit KI-Agenten**: keins von beiden. Der MCP-Server greift den Bildschirm selbst ab. VNC oder RDP brauchst du nur, um zuzuschauen.

## Was ist VNC?

VNC ist ein Remote-Desktop-System auf Basis des RFB-Protokolls (Remote Framebuffer). Der Server schickt den Bildschirminhalt als Pixelrechtecke an einen Viewer. Der Viewer schickt Maus- und Tastatureingaben zurück.

Weil nur Pixel und Eingaben übertragen werden, ist es egal, wer sie zeichnet. Deshalb läuft VNC auf Windows, Linux, macOS und mehr. Gängige Implementierungen sind TigerVNC, RealVNC und der VNC-Server in der macOS-Bildschirmfreigabe.

Display-Nummern werden auf Ports abgebildet. Display `:0` ist Port 5900, Display `:1` ist Port 5901 und so weiter. Die klassische VNC-Authentifizierung ist eine kurze Passwortabfrage, und der Sitzungsverkehr ist standardmäßig nicht verschlüsselt.

## Was ist RDP?

RDP ist das Remote Desktop Protocol von Microsoft. Statt jedes Pixel zu verschicken, sendet es übergeordnete Zeichenbefehle und nutzt getrennte Kanäle für Audio, Zwischenablage, Drucker und Laufwerksumleitung. Der Client rendert lokal.

Standardmäßig lauscht es auf TCP-Port 3389. Aktuelles Windows verlangt Network Level Authentication, die dich authentifiziert, bevor eine volle Sitzung startet, und verschlüsselt die Verbindung mit TLS.

Unter Windows bekommst du bei RDP normalerweise eine **eigene Anmeldesitzung**. Wer am echten Bildschirm sitzt, wird ausgesperrt, solange du verbunden bist. Windows Server kann mit passender Lizenz mehrere Sitzungen gleichzeitig hosten. Unter Linux spricht der Open-Source-Server xrdp RDP, sodass sich Windows- und Mac-Clients verbinden können. Du kannst RDP außerdem auf einer Windows-Edition hosten, die es unterstützt, etwa Pro, aber nicht Home.

## VNC vs RDP im Vergleich

| Merkmal | VNC | RDP |
|---|---|---|
| Herkunft | Offenes Protokoll (RFB) | Microsoft, proprietär |
| Was übertragen wird | Bildschirm-Pixel (Framebuffer) | Zeichenbefehle und Kanäle |
| Standardport | 5900 plus Display-Nummer | 3389 |
| Verschlüsselung standardmäßig | Meist keine; SSH-Tunnel oder TLS ergänzen | TLS, mit NLA |
| Sitzungsmodell | Teilt meist den vorhandenen Bildschirm | Eigene Anmeldesitzung unter Windows |
| Langsame Verbindungen | Schwächer, skaliert mit den Pixeländerungen | Besser abgestimmt |
| Zwischenablage | Von vielen Clients unterstützt | Eingebaut, mit Kanälen |
| Dateiübertragung | Je nach Implementierung | Laufwerksumleitung |
| Audio | Unterschiedlich, oft nicht vorhanden | Eingebaut |
| Mehrere Monitore | Begrenzt, je nach Implementierung | Unterstützt |
| OS-Support | Windows, Linux, macOS, weitere | Windows nativ; Linux über xrdp; macOS nur als Client |

Die Tabelle ist allgemein gehalten. Einzelne Produkte unterscheiden sich. RealVNC und TigerVNC verhalten sich zum Beispiel nicht identisch, und die macOS-Bildschirmfreigabe hat eigene Funktionen.

## Performance im Vergleich

RDP fühlt sich auf langsamen oder latenzstarken Verbindungen meist schneller an, weil es Anweisungen schickt und Grafiken cacht. VNC muss geänderte Pixel übertragen, deshalb kosten Vollbild-Videos oder Animationen mehr Bandbreite.

Im schnellen lokalen Netz oder bei einer VM auf deinem eigenen Mac ist der Unterschied klein. Für ein Terminal, einen Einstellungsdialog oder um einem Testlauf zuzusehen, passen beide. Für langes tägliches Arbeiten auf einem entfernten Windows-Rechner ist RDP das bessere Erlebnis.

## Sicherheit im Vergleich

Keines der beiden Protokolle solltest du direkt ins Internet hängen. Stell beide hinter einen SSH-Tunnel oder ein VPN.

- **VNC:** klassische Passwort-Authentifizierung und standardmäßig keine Verschlüsselung. Wer den Verkehr mitlesen kann, sieht deinen Bildschirm und deine Tastenanschläge. Manche Server ergänzen TLS oder stärkere Authentifizierung, prüf das bei deinem.
- **RDP:** unter aktuellem Windows standardmäßig TLS-Verschlüsselung und NLA. Trotzdem ist es ein beliebtes Angriffsziel: Ein offener Port 3389 zieht Brute-Force-Versuche an, und es gab in der Vergangenheit schwere Sicherheitslücken. Öffne ihn nicht ins Internet.
- **Beide:** nimm starke, einzigartige Passwörter, beschränke den Zugriff auf deine IP oder dein VPN und schalte den Dienst ab, wenn du ihn nicht brauchst.

Läuft beides durch einen SSH-Tunnel, muss der Remote-Port gar nicht erreichbar sein. Mehr dazu im Abschnitt zum Tunnel weiter unten.

## Was passt vom Mac aus?

Die richtige Wahl hängt vom Zielrechner ab.

### Windows als Ziel: nimm RDP

Nimm die **Windows App** von Microsoft (die Mac-App, die Microsoft inzwischen für Remote Desktop anbietet; sie hat die ältere App Microsoft Remote Desktop abgelöst). Aktiviere Remote Desktop auf dem Windows-Rechner (Pro oder höher) und füge dann einen PC mit seiner Adresse hinzu. RDP kommt gut mit Zwischenablage, Audio und mehreren Monitoren klar. Ist dein Windows eine VM, findest du in [SSH in eine Windows-VM vom Mac](/blogs/ssh-into-windows-vm-from-mac), wie du erst mal hinkommst.

### macOS als Ziel: nimm VNC mit der Bildschirmfreigabe

Schalte auf dem Ziel-Mac die Bildschirmfreigabe unter Systemeinstellungen > Allgemein > Teilen ein. Öffne auf deinem Mac die App **Bildschirmfreigabe** (Screen Sharing) oder nimm Finder > Gehe zu > Mit Server verbinden (Befehl-K) und gib `vnc://hostname-or-ip` ein. Das ist das Nächste an einem "Mac-VNC-Viewer", was du brauchst, und es ist schon installiert. Für einen macOS-Gast in UTM siehst du in [UTM für macOS-Testautomatisierung nutzen](/blogs/utm-mcp-server-macos-test-automation) weiter.

### Linux als Ziel: VNC oder RDP

Nimm VNC, wenn auf der Linux-Maschine ein VNC-Server wie TigerVNC läuft. Nimm RDP, wenn xrdp läuft: Das fühlt sich wie der Windows-Client an, mit eigener Sitzung. Die Schritt-für-Schritt-Anleitung für RDP steht in [RDP vom Mac auf Linux](/blogs/rdp-from-mac-to-linux), den SSH-Zugang erklärt [SSH in eine Linux-VM vom Mac](/blogs/ssh-into-linux-vm-from-mac).

## Vom Mac aus verbinden

Das sind die eingebauten Wege, dich vom Mac aus zu verbinden.

Für VNC öffnest du die Bildschirmfreigabe oder nimmst den Finder:

```text
Finder > Go > Connect to Server (Command-K)
vnc://<host-ip>
```

Für RDP installierst du die Windows App aus dem Mac App Store, fügst den PC hinzu und meldest dich mit dem Windows-Konto an.

Wenn du lieber im Terminal arbeitest, öffnest du eine VNC-Adresse so:

```bash
open vnc://<host-ip>
```

macOS leitet `vnc://`-Links an die Bildschirmfreigabe weiter.

## Beides per SSH-Tunnel absichern

Ein SSH-Tunnel packt die Remote-Desktop-Verbindung in SSH, sodass nur Port 22 erreichbar sein muss. Für VNC:

```bash
ssh -L 5901:localhost:5900 user@host
```

Lass das laufen und verbinde dann deinen Viewer mit `vnc://localhost:5901`. Der Verkehr an den lokalen Port 5901 wird durch SSH an Port 5900 auf dem Remote-Host weitergeleitet.

Bei RDP machst du dasselbe mit Port 3389 und richtest den Client auf `localhost:3390`:

```bash
ssh -L 3390:localhost:3389 user@host
```

Lauscht der VNC- oder RDP-Dienst nur auf dem Loopback des Remote-Rechners, kommt im Netzwerk niemand direkt dran. So solltest du es aufsetzen.

## Was du mit KI-Agenten nimmst

Keins von beiden. Ein MCP-Server zur Desktop-Steuerung greift den Bildschirm ab und schickt Eingaben selbst, auf dem Rechner, auf dem er läuft. Der Agent braucht weder VNC noch RDP, um etwas zu sehen.

Nimm VNC oder RDP nur, um dem Agenten zuzuschauen oder einen Schritt zu erledigen, der einen Menschen braucht, etwa einmal eine macOS-Berechtigung in der GUI einer VM zu erteilen oder ein Passwort einzutippen. Wo das reinpasst, steht in [UTM für macOS-Testautomatisierung nutzen](/blogs/utm-mcp-server-macos-test-automation). Wenn du eine beobachtete Sitzung aufzeichnest, ist [Subclip](subclip:inline-session-recording) ein KI-Videoeditor, der MCP-Server anbinden kann und eine macOS-App hat. Damit schneidest du die Aufnahme zu einem kurzen Tutorial.

## Entscheidungshilfe

- Ziel ist Windows und du willst das beste Erlebnis: RDP.
- Ziel ist macOS: VNC über die Bildschirmfreigabe.
- Ziel ist Linux mit Desktop und du willst es einfach: VNC.
- Ziel ist Linux und du willst eine eigene Sitzung oder Windows-Clients, die sich verbinden: xrdp über RDP.
- Du brauchst viele gleichzeitige Nutzer auf einem Windows-Host: RDP auf Windows Server (Lizenzen prüfen).
- Du willst genau sehen, was auf einem physischen Bildschirm ist: VNC.
- Verbindung übers Internet: keins von beiden direkt. Nimm einen SSH-Tunnel oder ein VPN.
- Du steuerst die Maschine mit einem KI-Agenten: keins von beiden, nimm einen MCP-Server.

## Häufige Fragen

### Was ist der Hauptunterschied zwischen VNC und RDP?
VNC schickt Bildschirm-Pixel und läuft betriebssystemübergreifend. RDP schickt Zeichenbefehle über Kanäle und ist das Protokoll von Microsoft, deshalb ist es unter Windows schneller und funktionsreicher.

### Was ist sicherer, VNC oder RDP?
RDP ist standardmäßig sicherer, mit TLS und NLA. VNC ist meist von Haus aus unverschlüsselt. Keins von beiden gehört ins offene Internet, und beide sind hinter einem SSH-Tunnel sicherer.

### Welche Ports nutzen VNC und RDP?
VNC nutzt Port 5900 plus die Display-Nummer (5900 für Display 0, 5901 für Display 1). RDP nutzt TCP-Port 3389.

### Wie nutze ich VNC auf dem Mac?
Öffne die eingebaute Bildschirmfreigabe oder nimm im Finder Gehe zu > Mit Server verbinden und gib `vnc://host` ein. Einen zusätzlichen Viewer brauchst du nicht.

### Kann ich RDP vom Mac aus nutzen?
Ja. Installiere die Windows App aus dem Mac App Store, füge den Remote-PC hinzu und verbinde dich über Port 3389. Auch Linux-Hosts mit xrdp funktionieren.

### Brauchen KI-Agenten VNC oder RDP?
Nein. Ein Computer-Use-MCP-Server greift den Bildschirm ab und schickt Eingaben direkt. Nutze VNC oder RDP nur, wenn du selbst zuschauen willst.

## Nächste Schritte

Richte die Verbindung ein, die du brauchst: [RDP vom Mac auf Linux](/blogs/rdp-from-mac-to-linux), [SSH in eine Windows-VM vom Mac](/blogs/ssh-into-windows-vm-from-mac) oder [SSH in eine Linux-VM vom Mac](/blogs/ssh-into-linux-vm-from-mac). Willst du wissen, ob ein Vergleich wie dieser für "vnc vs rdp" rankt und von KI-Suchen zitiert wird: [Rankizz](rankizz:inline-guide-tracking) trackt Keywords per Web-App, REST-API und MCP.
