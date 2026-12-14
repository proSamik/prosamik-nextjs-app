---
title: SSH auf eine Linux-VM vom Mac: Schritt für Schritt
seoTitle: Vom Mac per SSH auf eine Linux-VM (Anleitung)
description: OpenSSH auf Ubuntu installieren, VM-IP finden, vom Mac mit ed25519-Key einloggen, sshd absichern und per Tunnel auf einen MCP-Server zugreifen.
category: Remote-Zugriff
publishedAt: 2026-11-18T01:33:18+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 11
readTime: 8 min
primaryKeyword: ssh auf linux vm vom mac
keywords: [ssh linux vm mac, ubuntu openssh server installieren, ssh-copy-id mac, ssh tunnel mcp, utm ubuntu ssh, ssh config mac]
related: [linux-mcp-server-ubuntu-desktop-control, utm-mcp-server-linux-test-automation, ssh-into-windows-vm-from-mac, rdp-from-mac-to-linux]
subclipBlurb: Subclip ist ein KI-Videoeditor, der MCP-Server anbinden kann. Praktisch, wenn du aus einer Bildschirmaufnahme von Terminal und Desktop eine kurze Anleitung für eine Remote-Linux-Session machen willst.
rankizzBlurb: Rankizz trackt Keyword-Rankings und Zitate in der KI-Suche per Web-App, REST-API und MCP. So siehst du, ob eine Anleitung wie diese gefunden wird.
---

Hier kommst du von einer frischen Ubuntu-Maschine zu einem funktionierenden `ssh linux-vm` auf deinem Mac: mit Key, ohne Passwort und mit einem SSH-Tunnel zu einem MCP-Server, der nur auf localhost lauscht. Das klappt mit einem UTM-Gast, jeder anderen VM oder einem eigenen Ubuntu-Rechner.

Die Befehle stammen aus der OpenSSH-Dokumentation von Ubuntu und aus den üblichen OpenSSH-Tools, geprüft am 2026-11-17. Ich habe das selbst nicht auf einer Linux-VM durchgespielt. Per SSH war ich auf meinem Windows-11-UTM-Gast, das steht in [SSH auf eine Windows-VM vom Mac](/blogs/ssh-into-windows-vm-from-mac).

![Diagramm: Auf dem Mac ruft ein MCP-Client oder curl http://127.0.0.1:5200/mcp auf. ssh -N -L leitet Mac-Port 5200 per SSH über Port 22 an ssh.service in der Ubuntu-VM weiter, das nur noch Keys annimmt, sobald PasswordAuthentication no in einer Drop-in-Datei steht. Der Tunnel endet am Loopback der VM, 127.0.0.1:5200, wo computer-use-linux mit Bearer-Token lauscht. Aus dem Netz ist nur Port 22 erreichbar.](https://cdn.prosamik.com/blogs/ssh-into-linux-vm-from-mac/ssh-linux-vm-localhost-tunnel-diagram-20261214.webp)

## Die kurze Antwort

1. Auf Ubuntu: `sudo apt install -y openssh-server && sudo systemctl enable --now ssh`
2. IP finden: `ip -br addr`
3. Auf dem Mac: `ssh-keygen -t ed25519`, dann `ssh-copy-id user@IP`
4. Einloggen mit `ssh user@IP`
5. Passwort-Login per Datei in `/etc/ssh/sshd_config.d/` abschalten
6. MCP-Server tunneln: `ssh -N -L 5200:127.0.0.1:5200 user@IP`

## Schritt 1: SSH-Server auf Ubuntu installieren

Ubuntu Desktop bringt nicht immer einen SSH-Server mit. Installier ihn und starte ihn beim Booten. Der Dienst heißt unter Ubuntu `ssh`, nicht `sshd`.

```bash
sudo apt update
sudo apt install -y openssh-server
sudo systemctl enable --now ssh
systemctl status ssh --no-pager
```

Du solltest `active (running)` sehen. Meldet ein Login später `Connection refused`, liegt es meistens an diesem Schritt.

## Schritt 2: IP-Adresse der VM finden

```bash
ip -br addr
```

Such die Zeile mit dem Status `UP` und einer Adresse wie `192.168.x.x/24`. In UTM mit Shared Network hängt der Gast typischerweise im Bereich `192.168.x.x`; mein Windows-Gast hatte ebenfalls eine private `192.168.x.x`-Adresse. Du kannst auf dem Mac auch `utmctl ip-address "Ubuntu"` ausführen, das steht in der UTM-Doku, nur das Ausgabeformat konnte ich nicht prüfen. Laut der Netzwerkseite von UTM erreichen sich Host und Gast mit Shared Network direkt. Ein Host-Only-Netz sperrt den Internetzugang, und Bridged hängt die VM in dein LAN.

## Schritt 3: Vom Mac aus per SSH verbinden

macOS bringt `ssh` mit. Nimm den Benutzernamen, den du in Ubuntu angelegt hast.

```bash
ssh <user>@<vm-ip>
```

Beim ersten Verbinden kommt die Frage nach dem Fingerprint: `Are you sure you want to continue connecting (yes/no/[fingerprint])?`. Tipp `yes`. Dann gibst du das Passwort ein. Du solltest im Ubuntu-Prompt landen.

## Schritt 4: Auf Key-Authentifizierung umstellen

Keys sind sicherer als Passwörter, und Tools können sich damit ohne Abfrage verbinden. Die Ubuntu-Doku empfiehlt ed25519.

Auf dem Mac:

```bash
ssh-keygen -t ed25519 -C "mac-to-linux-vm"
ssh-copy-id <user>@<vm-ip>
ssh <user>@<vm-ip>
```

Der letzte Befehl sollte dich einloggen, ohne nach dem Account-Passwort zu fragen. Hast du eine Passphrase für den Key gesetzt, kommt eventuell eine Abfrage danach. Fragt er trotzdem nach dem Passwort, prüf, ob `~/.ssh/authorized_keys` auf der VM für andere nicht schreibbar ist: `chmod go-w ~/.ssh/authorized_keys`.

## Schritt 5: Kurzen Alias in `~/.ssh/config` anlegen

```text
Host linux-vm
    HostName <vm-ip>
    User <user>
    IdentityFile ~/.ssh/id_ed25519
    ServerAliveInterval 30
```

Jetzt funktioniert `ssh linux-vm`. Weil sich die Adresse eines UTM-Gasts nach einem Neustart ändern kann, passt du `HostName` an, wenn die Verbindung in ein Timeout läuft.

## Schritt 6: Dateien mit scp und rsync kopieren

```bash
scp ./app-build.tar.gz linux-vm:~/
rsync -avz --progress ./testdata/ linux-vm:~/testdata/
scp linux-vm:~/shots/final.png ./
```

`rsync` überträgt nur geänderte Dateien und passt deshalb besser für Testdaten, die du oft hochlädst. Beide nutzen denselben SSH-Key.

## Schritt 7: Firewall nur öffnen, wenn nötig

Unter Ubuntu ist `ufw` meistens inaktiv. Prüf das so:

```bash
sudo ufw status
```

Steht dort `active`, erlaub zuerst SSH, sonst sperrst du dich womöglich aus:

```bash
sudo ufw allow OpenSSH
```

Mit einem SSH-Tunnel öffnest du für MCP gar keinen Port.

## Schritt 8: Passwort-Login abschalten, sobald der Key läuft

Mach das erst, wenn du den Key-Login in einem zweiten Terminal bestätigt hast. Die Ubuntu-Doku nutzt eine Drop-in-Datei. Sie hat Vorrang vor `sshd_config`, weil Ubuntu `sshd_config.d/*.conf` ganz oben einbindet und OpenSSH den ersten gelesenen Wert nimmt.

```bash
echo "PasswordAuthentication no" | sudo tee /etc/ssh/sshd_config.d/50-no-password.conf
sudo sshd -t
sudo systemctl restart ssh
```

`sshd -t` gibt nichts aus, wenn die Konfiguration gültig ist. Lass deine aktuelle Session offen, bis ein neuer Login klappt. Optional kannst du `PermitRootLogin no` und eine Zeile `AllowUsers <user>` ergänzen.

## Schritt 9: Tunnel zu einem MCP-Server auf localhost

Ein MCP-Server für die Desktop-Steuerung sollte in der VM auf `127.0.0.1` lauschen. Mit einem lokalen Port-Forward erreicht ihn dein Mac, ohne dass im Netzwerk etwas offen ist. Läuft zum Beispiel `computer-use-linux` mit `--listen 127.0.0.1:5200` ([Setup hier](/blogs/linux-mcp-server-ubuntu-desktop-control)), führst du auf dem Mac das hier aus:

```bash
ssh -N -L 5200:127.0.0.1:5200 linux-vm
```

`-N` heißt: kein Remote-Befehl. `-L` leitet Port 5200 auf dem Mac an Port 5200 auf dem Loopback der VM weiter. Lass den Befehl laufen. In einem weiteren Mac-Terminal:

```bash
curl -i http://127.0.0.1:5200/mcp
```

Laut Upstream liefert eine Anfrage ohne Bearer-Token `401`. Das zeigt, dass der Tunnel den Server erreicht. Dann richtest du deinen MCP-Client auf `http://127.0.0.1:5200/mcp` ein, mit dem Bearer-Header. Bequemer geht es, wenn du `LocalForward 5200 127.0.0.1:5200` in den Host-Eintrag `linux-vm` schreibst und dann `ssh -N linux-vm` startest.

Grundsätzlich lässt sich auch `ssh user@host computer-use-linux mcp` als stdio-Start nutzen. Ob das bei einem Desktop-Steuerungs-Server funktioniert, konnte ich nicht prüfen, denn der Server braucht die Variablen `DISPLAY` und D-Bus der Desktop-Session.

## Fehlerbehebung

| Symptom | Ursache | Lösung |
|---|---|---|
| `ssh: connect to host <vm-ip> port 22: Connection refused` | `openssh-server` fehlt oder ist gestoppt | `sudo apt install openssh-server`, `sudo systemctl enable --now ssh` |
| `ssh: connect to host ... port 22: Operation timed out` | Falsche IP, VM aus oder `ufw` blockiert | `ip -br addr` noch mal prüfen; `sudo ufw allow OpenSSH` |
| `Unit ssh.service could not be found` | `openssh-server` ist nicht installiert | `sudo apt install openssh-server` (die Ubuntu-Unit heißt `ssh`) |
| `Permission denied (publickey)` | Key nicht installiert oder Rechte falsch | `ssh-copy-id`; `chmod 700 ~/.ssh`; `chmod 600 ~/.ssh/authorized_keys` |
| `REMOTE HOST IDENTIFICATION HAS CHANGED!` | VM neu aufgebaut oder IP wiederverwendet | `ssh-keygen -R <vm-ip>`, dann neu verbinden |
| `bind [127.0.0.1]:5200: Address already in use` | Lokaler Port belegt | Anderen lokalen Port wählen, etwa `-L 5201:127.0.0.1:5200` |
| Tunnel steht, aber `curl` hängt | MCP-Server läuft nicht | In der Desktop-Session starten |
| Nach dem Absichern ausgesperrt | Passwort-Login aus, kein funktionierender Key | Drop-in-Datei über die VM-Konsole in UTM korrigieren |

## Sicherheit

SSH gibt vollen Shell-Zugriff, also sichere es ab. Ein MCP zur Desktop-Steuerung dahinter kann außerdem klicken, tippen und Dateien lesen.

- Nimm einen Wegwerf-User und einen Snapshot oder Klon, auf den du zurückrollen kannst.
- Lass keine echten SSH-Keys, Cloud-Zugangsdaten oder Browser-Sessions in der VM.
- Schalte den Passwort-Login ab, sobald Keys laufen. Gib dem Key eine Passphrase.
- Leite nie Port 22 oder den MCP-Port über einen Router oder ins Internet weiter.
- Binde MCP-Server an `127.0.0.1` und erreiche sie nur über `-L`.
- Nutz kein `-L 0.0.0.0:...` und kein `-g`, denn damit liegt der weitergeleitete Port offen in deinem Netzwerk.

## Häufige Fragen

### Wie komme ich vom Mac per SSH auf eine Linux-VM?
Installier `openssh-server` in der VM, finde die IP mit `ip -br addr` und führ im macOS-Terminal `ssh user@IP` aus. Mit `ssh-copy-id` stellst du auf Key-Login um.

### Wie heißt der SSH-Dienst unter Ubuntu?
Er heißt `ssh` (`ssh.service`). Nimm also `sudo systemctl enable --now ssh`, so wie es auch die Ubuntu-Doku macht.

### Warum hat meine UTM-VM eine 192.168.x.x-Adresse?
Im Shared-Network-Modus von UTM hängt der Gast in einem Netz, das der Host direkt routet, und dieser Bereich ist dafür typisch. Die UTM-Doku beschreibt den Modus, nennt den Bereich aber nicht.

### Komme ich vom Mac an einen MCP-Server auf localhost?
Ja, mit `ssh -N -L 5200:127.0.0.1:5200 user@IP`. Der Client auf dem Mac nutzt dann `http://127.0.0.1:5200/mcp`.

### Soll ich den Passwort-Login anlassen?
Schalt ihn ab, sobald der Key-Login klappt. Teste vorher eine neue Session, bevor du `ssh` neu startest.

## Nächste Schritte

Den Server richtest du in [der Anleitung zum Linux-MCP-Server](/blogs/linux-mcp-server-ubuntu-desktop-control) ein, oder du folgst [der UTM-Anleitung](/blogs/utm-mcp-server-linux-test-automation). Willst du den Desktop selbst sehen, nimm [RDP vom Mac auf Linux](/blogs/rdp-from-mac-to-linux).

Wenn du selbst Anleitungen wie diese schreibst, kann [Rankizz](rankizz:inline-guide-tracking) tracken, wie sie ranken und wie oft die KI-Suche sie zitiert.
