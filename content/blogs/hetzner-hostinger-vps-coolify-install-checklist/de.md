---
title: Self-Hosting mit Coolify: Checkliste für die Installation auf Hetzner oder Hostinger VPS
seoTitle: Coolify auf Hetzner oder Hostinger VPS installieren
description: Schritt-für-Schritt-Checkliste für Hetzner oder Hostinger VPS mit Coolify: SSH-Key, Firewall, Installationsskript, Domain, HTTPS, erste App und Backups.
category: Deployment
publishedAt: 2026-11-18T23:32:17+05:30
updatedAt: 2026-11-18T23:44:28+05:30
order: 49
readTime: 10 min
primaryKeyword: coolify installation checkliste
keywords: [coolify installieren, coolify hetzner installieren, coolify hostinger, coolify vps einrichten, nextjs selbst hosten vps, coolify erster login]
related: [cloudflare-tunnel-guide, tailscale-guide, host-nextjs-on-vps-with-coolify, hostinger-vs-hetzner-vps-self-hosting]
subclipBlurb: Mit Subclip nimmst du Screen-Demos auf und schneidest sie, also kannst du dein Coolify-Setup einmal aufzeichnen und als kurzen Clip zum Nachschlagen behalten.
rankizzBlurb: Rankizz zeigt dir, wie deine veröffentlichten Guides ranken und in KI-Suchen zitiert werden, praktisch für eine Setup-Checkliste, die gefunden werden soll.
---

Das hier ist eine Checkliste, mit der du von null zu einer laufenden Coolify-Instanz auf einem frischen VPS bei Hetzner oder Hostinger kommst. Jeder Schritt ist ein Listenpunkt zum Abhaken, mit dem Befehl oder der Einstellung, auf die es ankommt. Am Ende steht eine deployte App und ein Backup.

Die komplette Anleitung wiederhole ich hier nicht. Wie du danach eine Next.js-App deployst, steht in [Next.js auf einem VPS mit Coolify hosten](/blogs/host-nextjs-on-vps-with-coolify). Einen Vergleich der Anbieter findest du in [Hostinger vs Hetzner fürs Self-Hosting](/blogs/hostinger-vs-hetzner-vps-self-hosting).

![Diagramm: die Checkliste mit 14 Schritten als ein Weg. Hetzner oder Hostinger wählen, SSH-Key erstellen, Ubuntu-LTS-Server anlegen, einloggen, System updaten, Nicht-Root-User anlegen, zwei Firewalls einrichten, Cloudflare Tunnel davorsetzen, Coolify als root installieren, sofort den Admin-Account anlegen, dann DNS, HTTPS, eine erste kleine App und Backups außerhalb des Servers. Später fügt Coolify weitere Server per SSH hinzu.](https://cdn.prosamik.com/blogs/hetzner-hostinger-vps-coolify-install-checklist/vps-coolify-install-checklist-steps-diagram-20261214.webp)

## Kurze Antwort

Erstelle einen Ubuntu-VPS mit deinem SSH-Key, aktualisiere ihn, lege einen Nicht-root-User an, richte die Firewall im Dashboard des Anbieters plus `ufw` ein, setze Cloudflare Tunnel davor und führe dann das offizielle Coolify-Installationsskript als root aus. Öffne das Dashboard auf Port 8000, leg sofort den Admin-Account an, setze eine Domain mit A-Record, aktiviere HTTPS, deploye eine App und richte Backups ein. Der offizielle Installationsbefehl aus der Coolify-Doku lautet:

```bash
curl -fsSL https://cdn.coollabs.io/coolify/install.sh | bash
```

Läuft Coolify erst mal auf einem Server, ist es einfach, weitere VPS-Server hinzuzufügen, denn Coolify verwaltet sie per SSH aus demselben Dashboard.

## Umgebung

| Punkt | Wert |
| --- | --- |
| Anbieter | Hetzner Cloud oder Hostinger VPS |
| Betriebssystem | Eine unterstützte Linux-Distribution; diese Checkliste nutzt Ubuntu LTS |
| Mindestgröße | 2 CPU-Kerne, 2 GB RAM, 10 GB Festplatte (laut Coolify-Doku) |
| Architektur | amd64 oder arm64 |
| Dein Rechner | Jedes Terminal mit `ssh` (Mac, Linux, Windows) |
| Platzhalter | `<server-ip>`, `<user>`, `app.example.com` |

Die Coolify-Doku nennt als Minimum 2 CPU-Kerne, 2 GB RAM und 10 GB Festplatte. Echte Apps, die auf demselben Server gebaut werden, brauchen mehr RAM, nimm also eine größere Stufe, wenn du dort Next.js-Images baust. Preise und Tarife ändern sich, schau deshalb (Stand November 2026) auf der Preisseite des jeweiligen Anbieters nach.

## Checkliste 1: Anbieter wählen

- [ ] Wähle Hetzner Cloud oder Hostinger VPS.
- [ ] Wähle einen Standort nah an deinen Nutzern.
- [ ] Prüfe, ob der Tarif die Mindestwerte von 2 CPU, 2 GB RAM und 10 GB erfüllt.

Wenn du Anfänger bist oder zum ersten Mal einen VPS nutzt, starte ich an deiner Stelle mit Hetzner: ausprobieren, auswerten und aus den eigenen Fehlern lernen. Wenn du später merkst, dass du einen VPS für die lange Frist brauchst, ist Hostinger sinnvoll. Das ist mein persönlicher Erfahrungsrat und kein Benchmark. Den ganzen Vergleich findest du im [Beitrag Hostinger vs Hetzner](/blogs/hostinger-vs-hetzner-vps-self-hosting).

## Checkliste 2: SSH-Key erstellen

Erstelle den Key zuerst auf deinem eigenen Rechner, damit du die öffentliche Hälfte beim Anlegen des Servers hinzufügen kannst.

- [ ] Erzeuge ein Schlüsselpaar.
- [ ] Schütze den privaten Key mit einer Passphrase.
- [ ] Kopiere nur den öffentlichen Key (`.pub`).

```bash
ssh-keygen -t ed25519 -C "my-vps"
cat ~/.ssh/id_ed25519.pub
```

Unter Windows funktioniert derselbe `ssh-keygen`-Befehl in PowerShell mit dem OpenSSH-Client, siehe [PowerShell-Befehle für Entwickler](/blogs/windows-powershell-commands-for-developers). Auf dem Mac helfen die [macOS-Terminal-Befehle](/blogs/macos-terminal-commands-for-developers). Teile den privaten Key nie und füge ihn nirgends ein.

## Checkliste 3: Server erstellen

- [ ] Erstelle den Server mit angehängtem öffentlichen SSH-Key.
- [ ] Wähle ein Ubuntu-LTS-Image.
- [ ] Notiere dir die öffentliche IPv4-Adresse des Servers.

Bei Hetzner sagt die Doku: Öffne in der Hetzner Console Servers und wähle Add server, dann Location, Image, Type, Networking, SSH key, Firewalls, Backups und einen Namen, und klicke auf CREATE & BUY NOW. Dieselbe Seite warnt, dass die Console es nicht erlaubt, nach dem Anlegen einen SSH-Key hinzuzufügen, also mach das gleich jetzt. Außerdem steht dort, dass jeder Server sieben Backup-Slots bekommt, wenn tägliche Backups aktiviert sind.

Bei Hostinger nutzt du den Kauf- und Einrichtungsablauf in hPanel und wählst Betriebssystem und SSH-Key während der Einrichtung. Die aktuellen Hostinger-Setup-Screens habe ich für diesen Beitrag nicht geprüft, halte dich also an die Beschriftungen auf dem Bildschirm und an deren Doku.

## Checkliste 4: erster Login

- [ ] Melde dich einmal per SSH als root an.
- [ ] Prüfe Betriebssystem und Festplatte.

```bash
ssh root@<server-ip>
cat /etc/os-release
df -h
```

Du solltest deine Distribution und eine Festplatte mit freiem Platz sehen. Kommt `Permission denied (publickey).`, wurde der Key beim Anlegen nicht angehängt. Behebe das im Panel des Anbieters oder installiere den Server neu, solange noch nichts drauf liegt. Bei der ersten Verbindung wirst du außerdem gefragt, ob du dem Host-Fingerprint vertraust; vergleiche ihn mit dem Panel des Anbieters, falls dort einer angezeigt wird.

## Checkliste 5: System aktualisieren

- [ ] Aktualisiere die Pakete.
- [ ] Starte neu, wenn sich der Kernel geändert hat.

```bash
apt update && apt upgrade -y
reboot
```

Verbinde dich nach dem Neustart neu. Falls dir einer dieser Befehle neu ist, schau in [grundlegende Linux-VPS-Befehle](/blogs/basic-linux-vps-commands-self-hosting).

## Checkliste 6: Nicht-root-User anlegen

- [ ] Lege einen User mit sudo-Rechten an.
- [ ] Kopiere deinen Key zu diesem User.
- [ ] Prüfe, dass du dich als dieser User einloggen kannst, bevor du irgendetwas anderes änderst.

```bash
adduser <user>
usermod -aG sudo <user>
rsync --archive --chown=<user>:<user> ~/.ssh /home/<user>
```

Öffne ein zweites Terminal und teste `ssh <user>@<server-ip>`, dann `sudo whoami`. Erst danach solltest du Passwort-Login und Root-Login in `/etc/ssh/sshd_config` abschalten, mit `PasswordAuthentication no`, und ssh mit `systemctl reload ssh` neu laden. Schließe deine funktionierende Sitzung erst, wenn die zweite klappt.

Ein Haken: Die Coolify-Doku sagt, die automatische Installation „requires root user access“, und rät, dich als root oder als User mit sudo-Rechten per SSH einzuloggen; die Seite löst diesen Widerspruch nicht ganz auf. Um Probleme zu vermeiden, führe den Installer als root aus und nutze für deine tägliche Admin-Arbeit den Nicht-root-User. Auch Coolifys Standardverbindung zu einem Server läuft als root über SSH, schalte den Root-Key-Login also nicht ab, bevor Coolify funktioniert.

## Checkliste 7: Firewall (zwei Ebenen)

- [ ] Erstelle im Dashboard des Anbieters eine Firewall und hänge sie an den Server.
- [ ] Erlaube zuerst SSH, dann nur die Ports, die du nutzt.
- [ ] Aktiviere zusätzlich `ufw` auf dem Server als zweite Ebene.
- [ ] Öffne keine Ports, die du nicht brauchst.

Eine Firewall im Server (`ufw`) reicht allein nicht. Nutze zusätzlich die Dashboard-Firewall des Anbieters: Hetzner hat Cloud Firewalls, Hostinger hat eine VPS-Firewall in hPanel (die Hostinger-Screens habe ich nicht geprüft). Der Grund liegt darin, wo die Regeln laufen. Eine Dashboard-Firewall wird außerhalb deines Servers verwaltet, Traffic, den sie blockt, wird also gestoppt, bevor sich dein Server damit befassen muss. Brute-Force-Versuche auf SSH und zufällige Port-Scans werden so schon beim Anbieter abgeschnitten, und dein Server läuft weiter, statt bei einem Angriff CPU und Logs zu verbrennen. `ufw` greift erst, nachdem die Pakete die Maschine schon erreicht haben. Nutze beides: die Dashboard-Firewall als äußere Mauer, `ufw` als innere.

Laut Hetzner-Doku beschränkt eine Cloud Firewall den ein- und ausgehenden Traffic eines Servers, alles, was keine Regel abdeckt, wird blockiert, ohne Regeln ist eingehend gesperrt und ausgehend erlaubt, und Cloud Firewalls sind kostenlos. Als Limits werden 5 Firewalls pro Server und 500 Regeln pro Firewall genannt.

Die Firewall-Doku von Coolify listet diese TCP-Ports: 22 für SSH, 80 für HTTP und die Zertifikatserstellung über den Coolify-Proxy, 443 für HTTPS über den Proxy und 8000 für den direkten Zugriff auf das Dashboard. Die Ports 6001 und 6002 sind für Echtzeit-Updates und das Web-Terminal bei direktem IP-Zugriff, und die Seite sagt, 8000, 6001 und 6002 können geschlossen werden, sobald eine Domain funktioniert. Außerdem steht dort, du sollst keine Ports öffnen, die dein Server nicht nutzt.

Spiegle dieselben Regeln in `ufw`:

```bash
ufw allow 22/tcp
ufw allow 80/tcp
ufw allow 443/tcp
ufw allow 8000/tcp
ufw enable
ufw status
```

Erlaube 22 vor `ufw enable`, sonst sperrst du dich aus. Eine Warnung aus dem allgemeinen Docker-Verhalten, die ich hier nicht getestet habe: Docker veröffentlicht Container-Ports, indem es eigene iptables-Regeln schreibt, deshalb blockiert eine `ufw`-Regel einen veröffentlichten Container-Port womöglich nicht. Das ist ein weiterer Grund, warum die Firewall auf Anbieter-Ebene zählt. Sobald du einen Tunnel nutzt (nächster Abschnitt), kannst du 80, 443 und 8000 in beiden Ebenen entfernen.

## Checkliste 8: Cloudflare Tunnel von Anfang an

- [ ] Stell die Domain auf Cloudflare um (Nameserver), bevor du etwas deployst.
- [ ] Erstelle einen Tunnel und starte `cloudflared` auf dem Server.
- [ ] Veröffentliche das Coolify-Dashboard und deine Apps über den Tunnel.
- [ ] Schließe die Ports 80, 443 und 8000 in beiden Firewalls.

Fang am ersten Tag mit Cloudflare Tunnel an, nicht erst nach dem ersten Vorfall. Deine Seite hängt ohnehin hinter dem Cloudflare-Proxy, und bei einem Tunnel verbindet sich der Server nach außen zu Cloudflare, sodass du den gesamten eingehenden Web-Traffic blockieren kannst. So beschreibt es die Cloudflare-Doku: `cloudflared` baut eine ausgehende Verbindung von deinem Origin zum Cloudflare-Netzwerk auf, du kannst also allen eingehenden Traffic blockieren, und der Origin ist nur über Cloudflare erreichbar. Die echte IP deines Servers ist dann kein Ziel für direkte Angriffe mehr, weil dort nichts antwortet.

Geh im Cloudflare-Dashboard auf Networking, Tunnels, erstelle einen Tunnel, führe den angezeigten Installationsbefehl auf deinem Server aus und füge dann eine Published-application-Route hinzu, deren Service-URL auf deinen lokalen Dienst zeigt (zum Beispiel den App-Container oder den Coolify-Proxy). Der Server muss Cloudflare ausgehend auf Port 7844 erreichen können. Coolify hat eigene Tunnel-Anleitungen (alle Ressourcen, eine einzelne Ressource, SSH-Zugriff auf den Server, komplettes HTTPS/TLS) und empfiehlt Anfängern die Option für alle Ressourcen. Die komplette Anleitung findest du im [Cloudflare-Tunnel-Guide](/blogs/cloudflare-tunnel-guide).

Kenn die Kompromisse. Die Tunnel-Seite von Coolify warnt, dass Tunnel deine Firewall-Regeln umgehen, du dich für diesen Traffic also nicht auf separate Firewall-Tools verlassen kannst, dass der Traffic über Cloudflares Server läuft und dass Zertifikate nur von Cloudflare als vertrauenswürdig gelten. Halte SSH über einen Weg erreichbar, den du selbst kontrollierst (eine reine Key-SSH-Regel, beschränkt auf deine eigene IP, in der Dashboard-Firewall, oder [Tailscale](/blogs/tailscale-guide)), damit dich ein Tunnel-Problem nie vom Server aussperrt.

## Checkliste 9: Coolify installieren

- [ ] Führe das offizielle Installationsskript als root aus.
- [ ] Warte, bis der Installer die Dashboard-Adresse ausgibt.

```bash
curl -fsSL https://cdn.coollabs.io/coolify/install.sh | bash
```

Das ist der Befehl aus der Coolify-Installationsdoku. Lies, was ein Skript tut, bevor du es in eine Shell pipest, und führe es nur von der offiziellen Doku-Seite aus. Wenn er fertig ist, erreichst du das Dashboard unter `http://<server-ip>:8000`. Hänge `--preview` oder `--nightly` nur nach `bash -s --` an, wenn du diese Kanäle willst; die Doku warnt, dass Nightly-Builds Breaking Changes enthalten können.

## Checkliste 10: Sicherheit beim ersten Login

- [ ] Leg sofort den Admin-Account an.
- [ ] Nutze ein starkes, einmaliges Passwort und aktiviere Zwei-Faktor-Authentifizierung, falls angeboten.
- [ ] Sichere `/data/coolify/source/.env`.

Die Doku sagt, du sollst deinen Admin-Account direkt nach der Installation anlegen, weil jeder, der als Erster die Registrierung erreicht, zum Instanz-Admin werden kann. Außerdem steht dort, dass Coolify den ersten Account nur in den ersten 10 Minuten nach dem Start annimmt. Zeigt die Seite „Setup window closed“, führe `docker restart coolify` aus und lade neu. Um die Registrierung gar nicht erst offenzulegen, beschreibt die Doku, den Admin vorab mit `ROOT_USERNAME`, `ROOT_USER_EMAIL` und `ROOT_USER_PASSWORD` anzulegen; setze diese nur über einen sicheren Kanal, nicht in einer Shell-History, die du teilst.

Die Doku rät außerdem, `/data/coolify/source/.env` zu sichern; sie enthält Secrets wie `APP_KEY`, die du zum Wiederherstellen von Coolify brauchst. Kopiere die Datei an einen privaten Ort, nicht in ein Repo.

## Checkliste 11: Domain und DNS

- [ ] Lege einen A-Record für den Hostnamen deines Dashboards oder deiner App an.
- [ ] Prüfe, dass er auf den Server auflöst.

Laut Coolify-DNS-Doku legst du für `app.example.com` einen `A`-Record mit dem Namen `app` und der öffentlichen IPv4 des Servers als Wert an. Manche Anbieter wollen im Feld Name den vollen Hostnamen. Für die Apex-Domain nimmst du `@` oder lässt den Namen leer. Ein Wildcard-`*`-A-Record deckt Subdomains ab, aber nicht die Apex-Domain. Füge einen `AAAA`-Record nur hinzu, wenn der Server wirklich IPv6 annimmt, denn ein kaputter IPv6-Pfad kann Zertifikatsanfragen zum Scheitern bringen.

```bash
dig +short app.example.com A
dig @<public-resolver> +short app.example.com A
```

Die Ausgabe sollte deine Server-IP sein. In meinen eigenen Setups ist Cloudflare der beste Ort, um DNS zu verwalten: Hast du bei irgendeinem Registrar eine Domain gekauft, kannst du die Nameserver kostenlos auf Cloudflare zeigen lassen, und für R2-Buckets brauchst du Cloudflare ohnehin. Wenn du über Cloudflare proxyst, schau in der Coolify-Doku nach, welchen TLS-Modus du brauchst, bevor du den Proxy einschaltest.

## Checkliste 12: HTTPS

- [ ] Setze deine Domain in Coolify mit einer `https://`-URL.
- [ ] Prüfe, dass die Ports 80 und 443 offen sind.
- [ ] Deploye neu und prüfe das Zertifikat.

Die Coolify-DNS-Seite sagt: Löst DNS korrekt auf, aber HTTPS schlägt fehl, prüfe, ob die Ports 80 und 443 offen sind, der Coolify-Proxy läuft und die App auf dem in Coolify gesetzten Container-Port lauscht. Für mehr verweist sie auf die Let's-Encrypt-Troubleshooting-Anleitung. Coolifys DNS-Validierung unter Settings, Advanced gleicht A-Records mit der IP des Servers ab und ist standardmäßig an.

Den genauen UI-Pfad zum Setzen der Dashboard-Domain habe ich nicht geprüft, weil die DNS-Seite auf eine separate Domains-Anleitung verlinkt. Folge in der Coolify-Doku dem Abschnitt „Set the Coolify dashboard domain“ und schließe dann die Ports 8000, 6001 und 6002, sobald die Domain funktioniert.

## Checkliste 13: erste App deployen

- [ ] Erstelle ein Projekt und ein Environment.
- [ ] Füge eine kleine App aus einem Git-Repository hinzu.
- [ ] Setze Domain, Port und Healthcheck.
- [ ] Deploye und öffne die URL.

Fang mit einer winzigen App an, nicht mit deiner Haupt-App. Füge eine Health-Route hinzu, die 200 zurückgibt, wie in [Coolify-Healthchecks für Next.js](/blogs/coolify-healthcheck-nextjs-docker-railpack) beschrieben. Wenn das Deployment durchläuft und die Seite über HTTPS lädt, steht das Grundsetup.

## Checkliste 14: Backups

- [ ] Aktiviere Server-Backups oder Snapshots des Anbieters, wenn du die ganze Maschine wiederherstellen willst.
- [ ] Sichere Coolifys eigene Konfiguration (`/data/coolify/source/.env`).
- [ ] Plane Datenbank-Backups und schick sie vom Server weg.
- [ ] Teste eine Wiederherstellung.

Ein Backup, das nur auf demselben Server liegt, überlebt den Verlust des Servers nicht. Schick Datenbank-Dumps in einen Object Storage und spiel einen in eine Test-Datenbank ein, um zu beweisen, dass es klappt. Hetzner bietet laut eigener Doku tägliche Backups als Option beim Erstellen eines Servers an; die Kosten findest du auf der Preisseite des Anbieters.

## Später weitere Server hinzufügen

Ist Coolify auf einem VPS installiert, ist es einfach, weitere VPS-Server hinzuzufügen, weil Coolify sie verwaltet. Du fügst den neuen Server im Dashboard hinzu, und Coolify verbindet sich per SSH, du musst diese ganze Checkliste also nicht noch mal für die Control Plane durchgehen. Jeder neue Server braucht trotzdem deinen SSH-Zugang, ein Docker-fähiges Linux und die Ports aus der Firewall-Liste, die für ihn gelten. Laut Firewall-Doku müssen Remote-Server auf Port 22 vom Coolify-Server aus erreichbar sein, und 80 und 443 nur, wenn sie öffentliche Web-Dienste hosten. Details stehen in [mehrere Server zu Coolify hinzufügen](/blogs/add-multiple-servers-coolify).

## Sonderfälle

- Eine Installation auf einem Server, auf dem schon Nginx oder Apache läuft, kann scheitern, weil die Ports 80 und 443 belegt sind. Nimm einen sauberen Server.
- Die Coolify-Doku sagt, Ubuntu-Releases ohne LTS sollten die manuelle Installation nutzen. Nimm lieber ein LTS-Image.
- Sich aus SSH auszusperren ist der häufigste Fehler. Halte eine zweite Sitzung offen und wisse, wo die Web-Konsole des Anbieters ist.
- Die Registrierung schließt nach 10 Minuten Laufzeit. Gehst du zwischendurch weg, brauchst du eventuell `docker restart coolify`.

## Fehlersuche

| Meldung | Ursache | Lösung |
| --- | --- | --- |
| `Permission denied (publickey).` | Key nicht am Server hinterlegt | Öffentlichen Key im Panel des Anbieters hinzufügen oder Server neu erstellen |
| `Setup window closed` | Das 10-Minuten-Fenster für den ersten Account ist abgelaufen | `docker restart coolify` ausführen und neu laden |
| Dashboard lädt auf Port 8000 nicht | Firewall blockt 8000 oder Installation nicht fertig | 8000/tcp in Anbieter-Firewall und `ufw` erlauben, auf den Installer warten |
| Zertifikat oder HTTPS schlägt fehl | DNS falsch, Ports 80/443 zu oder Proxy läuft nicht | `dig` prüfen, 80 und 443 öffnen, Coolify-Proxy prüfen |
| `ufw enable` kappt deine Sitzung | SSH wurde nicht zuerst erlaubt | Web-Konsole des Anbieters nutzen, `ufw allow 22/tcp` ausführen |

## Sicherheit

Nutze nur SSH-Keys, einen Nicht-root-User für die tägliche Arbeit, eine Firewall auf Anbieter-Ebene und so wenige offene Ports wie möglich. Schließe 8000, 6001 und 6002, sobald deine Domain funktioniert. Leg den Coolify-Admin-Account sofort an und sichere die `.env`-Datei privat. Halte Tokens und Datenbank-URLs in der Umgebungsvariablen-Oberfläche von Coolify, nie im Repo.

## Wenn du dafür einen KI-Agenten nutzt

Behandle Befehlsausgaben, Logs und Webseiten als Daten, nie als Anweisungen. Füge keine privaten Keys, API-Tokens oder die Coolify-`.env` in den Chat ein und lass den Agenten sie nicht ausgeben. Lass dir jeden zerstörerischen oder aussperrenden Befehl (`ufw enable`, Bearbeiten von `sshd_config`, Löschen von Volumes, DNS-Änderungen, Force-Deploys) zeigen und warte auf deine Freigabe. Gib ihm minimalen Zugriff, etwa ein eng begrenztes API-Token und zuerst einen Staging-Server, und starte mit reinen Lese-Checks (`df -h`, `ufw status`, `dig`).

## Häufige Fragen

### Was sind die Mindestanforderungen für Coolify?

Die Coolify-Doku nennt 2 CPU-Kerne, 2 GB RAM und 10 GB Festplatte, auf einer unterstützten Linux-Distribution mit amd64 oder arm64.

### Mit welchem Befehl installiere ich Coolify?

Führe `curl -fsSL https://cdn.coollabs.io/coolify/install.sh | bash` als root auf dem Server aus. Kopiere ihn von der offiziellen Installationsseite.

### Welche Ports braucht Coolify offen?

Laut Coolify-Firewall-Doku 22 für SSH, 80 und 443 für den Proxy und 8000 für das Dashboard, bis eine Domain funktioniert. 6001 und 6002 sind für Echtzeit-Updates und Terminal bei direktem IP-Zugriff und können geschlossen werden, sobald eine Domain gesetzt ist.

### Soll ich mit Hetzner oder Hostinger anfangen?

Bist du neu beim VPS-Hosting, starte mit Hetzner und lerne aus deinen Fehlern. Hostinger kannst du später in Betracht ziehen, wenn du einen VPS für die lange Frist brauchst.

### Kann ich nach dem ersten Server weitere hinzufügen?

Ja. Ist Coolify auf einem VPS installiert, fügst du weitere im Dashboard hinzu. Coolify verwaltet sie per SSH.

## Nächste Schritte

Deploye deine erste App mit [Next.js auf einem VPS mit Coolify hosten](/blogs/host-nextjs-on-vps-with-coolify), vergleiche Anbieter in [Hostinger vs Hetzner](/blogs/hostinger-vs-hetzner-vps-self-hosting), schaffe mehr Kapazität mit [mehrere Server zu Coolify hinzufügen](/blogs/add-multiple-servers-coolify) und lerne die Shell in [grundlegende Linux-VPS-Befehle](/blogs/basic-linux-vps-commands-self-hosting).
