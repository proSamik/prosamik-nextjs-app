---
title: RDP vom Mac auf Linux: So steuerst du einen Ubuntu-Desktop
seoTitle: RDP vom Mac auf Linux: xrdp mit XFCE einrichten
description: xrdp mit XFCE auf Ubuntu einrichten, vom Mac mit Windows App verbinden, den schwarzen Bildschirm beheben und wissen, wann GNOME oder VNC besser passt.
category: Fernzugriff
publishedAt: 2026-11-18T01:33:26+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 12
readTime: 10 min
primaryKeyword: remote desktop mac auf linux
keywords: [rdp mac auf linux, xrdp ubuntu, windows app mac linux, xrdp xfce, xrdp schwarzer bildschirm, gnome remote desktop]
related: [vnc-vs-rdp, ssh-into-linux-vm-from-mac, linux-mcp-server-ubuntu-desktop-control, virtual-machine-mcp-server-linux-test-automation]
subclipBlurb: Subclip ist ein KI-Videoeditor, der MCP-Server anbinden kann. So wird aus der Aufnahme einer Remote-Linux-Sitzung ein kurzer Demo- oder Bug-Clip.
rankizzBlurb: Rankizz trackt Keyword-Rankings und Zitate in KI-Suchen per Web-App, REST-API und MCP. So siehst du, ob deine Anleitung zum Fernzugriff gefunden wird.
---

In dieser Anleitung siehst du einen Ubuntu-Desktop auf deinem Mac und steuerst ihn per RDP: `xrdp` und XFCE auf Ubuntu installieren, mit Microsofts Windows App verbinden und den üblichen schwarzen Bildschirm beheben. Es ist auch der einfachste Weg, einem Ubuntu-Rechner ohne Monitor einen Desktop zu geben, den ein Agent über einen MCP-Server steuern kann.

Die Befehle stammen aus der Ubuntu- und xrdp-Dokumentation und aus Community-Artikeln, Stand 2026-11-17. Genau dieses Setup habe ich selbst nicht auf Linux durchgespielt. Was ich nicht prüfen konnte, ist gekennzeichnet.

![Diagramm: Windows App auf dem Mac fügt den PC über seine <vm-ip> hinzu und verbindet sich per RDP auf TCP 3389 mit dem xrdp-Dienst unter Ubuntu. xrdp liest ~/.xsession mit xfce4-session und startet pro Login eine neue X11-Sitzung mit XFCE, in der ein MCP-Server zur Desktop-Steuerung laufen kann. Hinweise: Über Netzwerke hinweg mit ssh -N -L 3390:127.0.0.1:3389 tunneln, und bei schwarzem Bildschirm XFCE statt GNOME nehmen und die lokale Sitzung abmelden.](https://cdn.prosamik.com/blogs/rdp-from-mac-to-linux/rdp-mac-ubuntu-xrdp-xfce-diagram-20261214.webp)

## Kurzantwort

1. Auf Ubuntu: `sudo apt install -y xfce4 xfce4-goodies xrdp`
2. `echo "xfce4-session" > ~/.xsession`
3. `sudo adduser xrdp ssl-cert && sudo systemctl enable --now xrdp && sudo systemctl restart xrdp`
4. Port 3389 nur öffnen, wenn `ufw` aktiv ist: `sudo ufw allow 3389/tcp`
5. Auf dem Mac Windows App öffnen, Add PC wählen, die Ubuntu-IP eintragen und dich mit Ubuntu-Benutzername und -Passwort anmelden.
6. Achte darauf, dass derselbe Benutzer nicht auch am physischen Bildschirm oder an der Konsole angemeldet ist.

## Was du brauchst

Du brauchst einen Ubuntu-Rechner mit einem Benutzer, der ein Passwort hat, dessen IP-Adresse (`ip -br addr`) und einen Mac im selben Netzwerk. Ein UTM-Gast im Shared Network hat meist eine Adresse wie `192.168.x.x`. Mit SSH-Zugang ([SSH auf eine Linux-VM vom Mac aus](/blogs/ssh-into-linux-vm-from-mac)) wird das Setup einfacher, weil du Befehle direkt aus dem Mac-Terminal einfügen kannst.

RDP passt gut, wenn du ein Fenster willst, das sich nativ anfühlt, mit Zwischenablage und dynamischer Auflösung. Willst du stattdessen die bestehende lokale Sitzung sehen, lies den VNC-Abschnitt weiter unten.

## Schritt 1: xrdp und einen schlanken Desktop installieren

xrdp ist ein Open-Source-RDP-Server für Linux. Er startet für jede Anmeldung eine neue X11-Desktop-Sitzung. Deshalb ist ein leichter Desktop wie XFCE die verlässliche Wahl. XFCE mit xrdp ist auch das Muster, das Microsofts Hinweise zum Remote-Desktop unter Ubuntu verwenden.

```bash
sudo apt update
sudo apt install -y xfce4 xfce4-goodies xrdp
```

Wenn der Installer fragt, nimm `lightdm` oder `gdm3`. Für xrdp ist das egal, denn bei Remote-Sitzungen kommt der Login-Manager nicht zum Einsatz.

## Schritt 2: xrdp anweisen, XFCE zu starten

```bash
echo "xfce4-session" > ~/.xsession
```

Führ das als der Benutzer aus, der sich später remote anmeldet, nicht als root. Das Standard-`startwm.sh` von xrdp sucht zuerst nach `~/.xsession`. Willst du lieber GNOME, nimm eine Xorg-basierte Sitzung. GNOME unter xrdp ist die häufigste Quelle für schwarze Bildschirme und zusätzliche Dialoge. Ich würde es erst probieren, wenn XFCE läuft.

## Schritt 3: Zertifikatsrechte korrigieren und den Dienst starten

xrdp liest einen TLS-Schlüssel unter `/etc/ssl/private`. Den Benutzer `xrdp` zur Gruppe `ssl-cert` hinzuzufügen, ist die Standardlösung, wie in den meisten Ubuntu-xrdp-Anleitungen.

```bash
sudo adduser xrdp ssl-cert
sudo systemctl enable --now xrdp
sudo systemctl restart xrdp
systemctl status xrdp --no-pager
```

Du solltest `active (running)` sehen. Der Server lauscht auf TCP 3389.

## Schritt 4: Firewall öffnen, falls sie aktiv ist

```bash
sudo ufw status
sudo ufw allow 3389/tcp
```

Steht bei `ufw` `inactive`, überspring den zweiten Befehl. Wenn möglich, beschränk die Regel auf die Adresse deines Macs mit `sudo ufw allow from <mac-ip> to any port 3389 proto tcp`. Im Shared Network von UTM ist der Mac die Host-Seite des virtuellen Netzes, aber seine Adresse habe ich nicht geprüft. Such die echte Adresse heraus (zum Beispiel mit `ipconfig getifaddr` auf dem Mac), bevor du die Regel verwendest.

## Schritt 5: Mit Windows App auf dem Mac verbinden

Microsofts Windows App ist die macOS-App, die Microsoft Remote Desktop abgelöst hat. Laut Microsofts Übersichtsseite kann Windows App für macOS eine Verbindung zu einem Remote-PC herstellen, und du kannst es für Remote-PCs ohne Anmeldung nutzen. Microsoft dokumentiert das für Windows-Geräte. Die Verbindung zu xrdp unter Linux ist ein üblicher RDP-Einsatz, den Microsoft nicht dokumentiert. Sieh es also als von der Community bestätigt, nicht als offiziell unterstützt.

1. Installier Windows App aus dem Mac App Store.
2. Klick auf `+`, dann auf Add PC.
3. Trag unter PC name die Ubuntu-IP ein (die `<vm-ip>`, die du mit `ip -br addr` gefunden hast).
4. Speichern, dann doppelt auf den Eintrag klicken.
5. Bestätige beim ersten Verbinden die Zertifikatswarnung.
6. Wähl im xrdp-Anmeldebildschirm `Xorg` und gib Ubuntu-Benutzername und -Passwort ein.

Jetzt solltest du den XFCE-Desktop sehen. Die erste Anmeldung kann einige Sekunden dauern.

## Schritt 6: Zwischenablage und Auflösung

Zwischenablage und dynamische Auflösung laufen über RDP-Kanäle. Prüf in den Geräteeinstellungen von Windows App die Umleitung der Zwischenablage und eine Auflösungsoption wie dynamische Auflösung. Laut Microsofts Übersicht gehören benutzerdefinierte Bildschirmauflösungen und dynamische Auflösung zu den Funktionen von Windows App. Wenn die Zwischenablage nicht mehr geht, meld dich ab und wieder an, denn der Zwischenablage-Helfer läuft pro Sitzung.

## Stattdessen GNOME Remote Desktop nutzen (Ubuntu 24.04 und neuer)

Neuere Ubuntu-Versionen bringen `gnome-remote-desktop` mit. Damit kannst du deinen bestehenden Desktop teilen oder eine Remote-Anmeldung anbieten. Der Upstream-Pfad in den Einstellungen für GNOME 46 ist Settings, System, Remote Desktop. Die Option Remote Login läuft als Systemdienst und funktioniert nur über RDP.

Headless-Remote-Login ist noch holprig. Ein Launchpad-Bug zu gnome-remote-desktop meldet einen Headless-RDP-Fehler mit Windows `mstsc`, der in einem schwarzen Bildschirm endet (LP #2141992), ein weiterer einen leeren Bildschirm unter 24.04 (LP #2089611). Ein Paket-Update, `gnome-remote-desktop 46.3-0ubuntu1.2` im Januar 2026, soll dauerhafte Headless-Sitzungen zurückportiert haben. Getestet habe ich nichts davon. Für einen Server ist xrdp mit XFCE heute der berechenbarere Weg.

## Wann VNC besser passt

Nimm VNC, wenn du genau sehen willst, was auf dem physischen Bildschirm passiert, oder wenn das Ziel Wayland nutzt und du das nicht ändern kannst. Mit xrdp bekommt jeder Benutzer standardmäßig eine eigene Sitzung, während VNC meist den einen Desktop spiegelt. Den Vergleich findest du in [VNC vs RDP](/blogs/vnc-vs-rdp).

## Mit einem Agenten testen

Sobald du dich anmelden kannst, kann dieselbe Sitzung einen MCP-Server für Desktop-Steuerung hosten. Starte ihn in einem Terminal innerhalb der xrdp-Sitzung, denn dort lebt das Display ([Linux-MCP-Server einrichten](/blogs/linux-mcp-server-ubuntu-desktop-control)). Dann gib dem Agenten diese Aufgabe:

```text
Using the linux-vm MCP server:
1. Call get_app_state and take a screenshot.
2. List windows and tell me which desktop environment is running.
3. Open the file manager and create a folder named rdp-test on the Desktop.
4. Take a screenshot and report pass or fail.
```

Willst du den Lauf für einen Bug-Report aufnehmen: [Subclip](subclip:inline-remote-session-clip) ist ein KI-Videoeditor, der MCP-Server anbinden kann und aus einer Bildschirmaufnahme einen kurzen Clip schneidet.

## Fehlerbehebung

| Symptom | Ursache | Lösung |
|---|---|---|
| Schwarzer Bildschirm nach dem Login, dann Verbindungsabbruch | Sitzungsstart schlägt fehl oder der Desktop ist GNOME | XFCE mit `~/.xsession` nutzen; `~/.xsession-errors` und `/var/log/xrdp-sesman.log` prüfen |
| Schwarzer Bildschirm nur, wenn du auch lokal angemeldet bist | Derselbe Benutzer ist schon an der Konsole angemeldet | Von der lokalen Sitzung abmelden oder einen anderen Benutzer nehmen |
| Verbindung scheitert oder läuft in ein Timeout | xrdp läuft nicht, falsche IP oder `ufw` blockiert 3389 | `systemctl status xrdp`; `sudo ufw allow 3389/tcp` |
| Anmeldebildschirm erscheint, aber die Anmeldung wiederholt sich endlos | Falsches Passwort oder `~/.xsession` gehört einem anderen Benutzer | Den `.xsession`-Schritt als richtiger Benutzer wiederholen |
| `Oh no! Something has gone wrong` (GNOME) | Die GNOME-Sitzung kann in der xrdp-Umgebung nicht starten | XFCE nutzen; genau dieser Text wird oft gemeldet, ich habe ihn nicht nachgestellt |
| Wiederholte Meldungen "Authentication required to create a color managed device" | polkit-colord-Regel | Oft gemeldet bei xrdp unter Ubuntu; eine polkit-Regel behebt es, was ich nicht geprüft habe |
| Fehler bei Zertifikat oder Schlüsselrechten im xrdp-Log | `xrdp` kann den TLS-Schlüssel nicht lesen | `sudo adduser xrdp ssl-cert`, dann xrdp neu starten |
| Zwischenablage synchronisiert nicht | Sitzungs-Helfer wurde beendet | Ab- und wieder anmelden; Zwischenablage-Einstellung in Windows App prüfen |

## Sicherheit

RDP öffnet eine vollständige interaktive Anmeldung, und ein MCP-Server für Desktop-Steuerung darin kann klicken, tippen und Dateien lesen. Halte beides privat.

- Nimm einen Wegwerf-Benutzer auf einer VM mit einem Snapshot, den du wiederherstellen kannst.
- Leite Port 3389 nie an deinem Router weiter und gib ihn nie ins Internet frei. RDP ist ein beliebtes Angriffsziel.
- Brauchst du den Zugriff über Netzwerkgrenzen hinweg, tunnel ihn: `ssh -N -L 3390:127.0.0.1:3389 user@IP`, dann verbinde Windows App mit `127.0.0.1:3390`.
- Nimm ein starkes Passwort und lass keine SSH-Keys, Browser-Sitzungen oder Tokens in der VM liegen.
- Binde jeden MCP-Server in der Sitzung an `127.0.0.1`.

## Häufige Fragen

### Wie nutze ich Remote Desktop vom Mac auf Linux?
Installier `xrdp` auf Ubuntu, richte eine XFCE-Sitzung ein und verbinde dich dann mit Windows App auf dem Mac über die Ubuntu-IP. Melde dich mit Ubuntu-Benutzername und -Passwort an.

### Funktioniert Windows App mit xrdp?
Windows App verbindet sich per RDP mit Remote-PCs, und xrdp spricht RDP. Microsoft dokumentiert es für Windows-Ziele, die Nutzung mit Linux ist also von der Community bestätigt, aber nicht offiziell dokumentiert.

### Warum bekomme ich bei xrdp einen schwarzen Bildschirm?
Meist startet der Desktop in xrdp nicht (oft GNOME), oder derselbe Benutzer ist schon lokal angemeldet. Nimm XFCE über `~/.xsession` und meld dich von der Konsolensitzung ab.

### Soll ich für xrdp XFCE oder GNOME nehmen?
Fang mit XFCE an. Es ist leichter und unter xrdp berechenbarer. GNOME läuft in manchen Setups, ist aber die Quelle vieler gemeldeter Fälle mit schwarzem Bildschirm.

### Welchen Port nutzt xrdp?
TCP 3389. Öffne ihn in `ufw` nur für vertrauenswürdige Adressen oder tunnel ihn über SSH.

## Nächste Schritte

Kombinier das mit [SSH auf eine Linux-VM vom Mac aus](/blogs/ssh-into-linux-vm-from-mac) für sicheren Zugriff und mit [der Anleitung zum Linux-MCP-Server](/blogs/linux-mcp-server-ubuntu-desktop-control), damit ein Agent den Desktop steuern kann. Ein Test-Ziel ohne Monitor findest du in [der Anleitung zur virtuellen Maschine](/blogs/virtual-machine-mcp-server-linux-test-automation), bei der Wahl des Protokolls hilft [VNC vs RDP](/blogs/vnc-vs-rdp).

Wenn du Anleitungen zum Fernzugriff veröffentlichst, kann [Rankizz](rankizz:inline-guide-tracking) ihre Rankings und Zitate in KI-Suchen verfolgen.
