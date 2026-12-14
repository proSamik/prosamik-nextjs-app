---
title: Tailscale nutzen: VPS-Server, Handys und Laptops privat verbinden
seoTitle: Tailscale nutzen: VPS-Server und Geräte verbinden
description: Tailscale-Guide: auf Servern, Mac, Windows und Handy installieren, mehrere VPS verbinden, Exit Nodes als VPN nutzen, Ping verstehen und geblockte IPs vermeiden.
category: Deployment
publishedAt: 2026-11-18T23:40:39+05:30
updatedAt: 2026-11-18T23:40:39+05:30
order: 55
readTime: 14 min
primaryKeyword: tailscale
keywords: [tailscale, tailscale vps, tailscale exit node, tailscale ssh, tailscale vpn handy, tailscale mehrere server, tailscale subnet router]
related: [cloudflare-tunnel-guide, hetzner-hostinger-vps-coolify-install-checklist, add-multiple-servers-coolify, basic-linux-vps-commands-self-hosting]
subclipBlurb: Subclip nimmt Bildschirm-Demos auf und schneidet sie. So kannst du das Tailscale-Setup auf Handy und Laptop aufzeichnen und als kurze Anleitung teilen.
rankizzBlurb: Rankizz zeigt, wie deine veröffentlichten Guides ranken und in KI-Suchen zitiert werden. Praktisch bei langen How-to-Seiten wie dieser.
---

Tailscale baut ein privates Netzwerk zwischen deinen eigenen Geräten. Laptop, Handy und mehrere VPS-Server erreichen sich so, als hingen sie am selben LAN, von überall und ohne offene Ports. In diesem Guide geht es darum, warum du das brauchst, wie du es überall installierst, wie du mehrere Server verbindest, wie du es als VPN auf Desktop und Handy nutzt, wie Latenz und `ping` funktionieren und was du tust, wenn die IP eines Servers gedrosselt oder geblockt wird.

Du brauchst einen Tailscale-Account (Anmeldung über einen Identity Provider), mindestens zwei Geräte und einen VPS, wenn du die Server-Teile nachbauen willst.

![Diagramm: Ein Laptop, ein Handy und drei Server liegen in einem Tailnet, jedes Gerät mit einer 100.x.y.z-Adresse und einem MagicDNS-Namen. Der Laptop führt ssh user@app-eu aus, app-eu erreicht db-eu, dessen Datenbank-Port nur im Tailnet offen ist, und das Handy schickt seinen ganzen Traffic über einen Exit Node, sodass das Internet dessen IP sieht. Bots im Internet finden keinen öffentlichen SSH-Port.](https://cdn.prosamik.com/blogs/tailscale-guide/tailscale-tailnet-mesh-vpn-diagram-20261214.webp)

## Die kurze Antwort

Installiere Tailscale auf jedem Gerät und melde dich mit demselben Account an. Dann bekommt jedes Gerät eine private `100.x.y.z`-Adresse und einen Namen, den du direkt benutzen kannst (MagicDNS). Auf einem Linux-Server:

```bash
curl -fsSL https://tailscale.com/install.sh | sh
sudo tailscale up
tailscale status
```

Öffne die URL, die `tailscale up` ausgibt, und bestätige die Anmeldung. Danach taucht die Maschine in der Admin-Konsole auf. Ab jetzt klappt `ssh my-server` von jedem deiner Geräte, ganz ohne öffentlichen SSH-Port.

## Umgebung

| Punkt | Wert |
| --- | --- |
| Netzwerk | Dein Tailnet (privat, pro Account) |
| Adressen | Jedes Gerät bekommt eine eigene `100.x.y.z`-Adresse |
| Namen | Kurze MagicDNS-Namen, zum Beispiel `my-server` |
| Server | Ubuntu- oder Debian-VPS (das Install-Skript unterstützt viele Distros) |
| Clients | macOS, Windows, Linux, iOS, Android |

## Warum du das brauchst

- **SSH aus dem Internet nehmen.** Erreiche Server über das Tailnet und entferne die öffentliche SSH-Regel. Brute-Force-Bots finden dann nichts mehr.
- **Private Admin-Oberflächen.** Dashboards, Datenbanken und Coolify erreichst du, ohne sie öffentlich zu machen. Für öffentliche Seiten nimmst du stattdessen [Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide). Tailscale ist für den privaten Zugriff.
- **Mehrere VPS-Server verbinden.** Server bei verschiedenen Anbietern reden über ein gemeinsames privates Netz miteinander. Das passt gut zu Coolify mit [mehreren Servern](/blogs/add-multiple-servers-coolify).
- **Ein VPN, wenn du eins brauchst.** Leite ein Handy oder einen Laptop über einen deiner Server (ein Exit Node).
- **Keine Router-Änderungen.** Läuft hinter NAT, zu Hause und im Mobilfunknetz.

## Schritt 1: auf jedem Gerät installieren

| Gerät | So geht's |
| --- | --- |
| Linux-Server | `curl -fsSL https://tailscale.com/install.sh \| sh`, dann `sudo tailscale up` |
| macOS | Tailscale-App installieren, dann in der Menüleiste anmelden |
| Windows | Tailscale-App installieren, dann über das Tray-Icon anmelden |
| iOS / Android | App aus dem Store installieren und anmelden |

Melde dich überall mit demselben Account an. Das Install-Skript von Tailscale deckt Ubuntu, Debian, RHEL-Derivate, Raspberry Pi OS, Amazon Linux und openSUSE ab. Arch und NixOS nutzen ihre eigenen Paketmanager. So prüfst du das Ergebnis auf einem Server:

```bash
tailscale ip -4
tailscale status
```

Wenn du magst, wirf einen Blick in das Install-Skript, bevor du es in die Shell pipest, denn es läuft als root.

## Schritt 2: Namen statt Adressen

MagicDNS registriert für jedes Gerät einen DNS-Namen, sodass du statt der Adresse einfach den Maschinennamen tippst. Ein Gerät namens `monitoring` erreichst du mit `ssh user@monitoring`, `ping monitoring` oder im Browser. Tailnets, die nach Oktober 2022 angelegt wurden, haben MagicDNS standardmäßig an. Sonst schaltest du es auf der DNS-Seite der Admin-Konsole ein. Benennst du ein Gerät in der Konsole um, ändert sich sein Name automatisch.

## Schritt 3: mehrere VPS-Server verbinden

Installiere Tailscale auf jedem Server und melde dich im selben Tailnet an. Dann erreichen sich die Server über ihre `100.x.y.z`-Adressen, egal bei welchem Anbieter oder in welchem Land sie stehen. Ein paar praktische Regeln:

- Gib Servern klare Namen (`app-eu`, `db-eu`, `build-us`), denn über den Namen erreichst du sie später.
- Richte den Traffic zwischen App und Datenbank auf die Tailscale-Adresse oder den Namen aus, dann braucht der Datenbank-Port nie eine öffentliche Regel.
- Füge in Coolify jeden Server mit seiner Tailscale-Adresse hinzu, wenn die Steuerverbindung privat bleiben soll. Teste die Verbindung, bevor du die öffentliche SSH-Regel schließt.
- Lass dir einen Rückweg offen. Bevor du öffentliches SSH entfernst, logge dich über Tailscale von zwei verschiedenen Geräten ein und halte die Konsole deines Anbieters bereit.

## Schritt 4: SSH über Tailscale

Tailscale SSH nutzt deine Tailnet-Identität statt SSH-Keys. Auf dem Server:

```bash
sudo tailscale set --ssh
```

Danach von einem anderen Gerät: `ssh user@my-server`. Tailscale SSH braucht eine Netzwerk-Zugriffsregel für Port 22 und eine `ssh`-Regel in deiner Policy, die der Quelle erlaubt, sich als bestimmte User anzumelden. Die Standard-Policy erlaubt dir SSH auf deine eigenen Geräte, du musst also nichts ändern, bis du die Policy verschärfst. Normales OpenSSH läuft daneben weiter, weil `sshd_config` und `authorized_keys` nicht angefasst werden.

## Schritt 5: Zugriffsregeln (ACLs)

Ein neues Tailnet startet mit einer Policy, die alles erlaubt: Jedes Gerät erreicht jedes andere. Für eine Person mit ein paar Geräten ist das okay, für ein Team ist es zu offen. Sobald du eine Policy schreibst, gilt bei Tailscale Deny-by-default: Geräte reden nur miteinander, wenn eine Regel es erlaubt, und Regeln haben eine Richtung. Tagge deine Server, schreibe Regeln dazu, wer welchen Tag erreichen darf, und teste sie auf einem Ersatzgerät, bevor du dich darauf verlässt.

## Schritt 6: VPN für Desktop und Handy (Exit Nodes)

Ein Exit Node leitet den gesamten Internet-Traffic eines Geräts über eine deiner Maschinen, wie ein persönliches VPN. So richtest du einen auf einem Linux-Server ein:

```bash
sudo tailscale set --advertise-exit-node
sudo tailscale up
```

Aktiviere vorher IP-Forwarding auf dem Server (die genauen `sysctl`-Zeilen für deine Distro stehen in der Tailscale-Doku). Dann gibst du den Node in der Admin-Konsole frei: Machines, das Gerät mit dem Exit-Node-Badge, Edit route settings, Use as exit node. Standardmäßig darf jeder User Exit Nodes nutzen, außer deine Policy schränkt das ein.

So nutzt du ihn vom Client aus:

| Client | So geht's |
| --- | --- |
| Linux | `sudo tailscale set --exit-node=<exit-node-ip>` (Beenden mit `--exit-node=`) |
| macOS | Tailscale-Menü, Exit Nodes, den Node auswählen |
| Windows | Tray-Icon, Use exit node, den Node auswählen |
| iOS | Den Exit Node oben auf dem Bildschirm auswählen |
| Android | Bereich Exit Node öffnen und auswählen |

Prüf es, indem du deine öffentliche IP nachschlägst: Sie sollte die Adresse des Exit Nodes zeigen. Schalte den Zugriff aufs lokale Netzwerk ein, falls du noch an Drucker oder NAS willst.

## Schritt 7: ein ganzes Netzwerk über einen Subnet Router erreichen

Kannst du Tailscale nicht auf jeder Maschine installieren (Router, NAS, Drucker), starte einen Subnet Router auf einer Maschine in diesem Netz und gib den Adressbereich des Netzes bekannt:

```bash
sudo tailscale set --advertise-routes=<lan-subnet>
```

Gib die Routen in der Admin-Konsole frei, füge eine Zugriffsregel dafür hinzu und aktiviere auf anderen Linux-Clients die Route Discovery mit `sudo tailscale set --accept-routes`. Andere Plattformen übernehmen die Routen automatisch. Schalte das Key-Expiry auf dem Router aus, damit er nicht nach einer neuen Anmeldung fragt. Lass keinen Subnet Router auf einem Handy laufen, das du mit dir herumträgst, das saugt den Akku leer.

## Ping, Latenz und Rechenzentren

`ping` schickt eine winzige Nachricht an eine Maschine und misst, wie lange die Antwort braucht, in Millisekunden (ms). Diese Zahl ist die Latenz, die Round-Trip-Zeit.

```bash
ping my-server
mtr my-server        # shows each hop and where the delay builds
```

Niedrig ist gut. Als Faustregel: einstellige oder niedrige zweistellige ms sind ausgezeichnet, um 100 ms fühlen sich bei interaktiver Arbeit wie SSH-Tippen etwas zäh an, und mehrere hundert ms sind quälend. Hauptursache ist die Entfernung, denn Signale laufen mit fester Geschwindigkeit und durchqueren viele Netze. Je näher das Rechenzentrum, desto besser fühlen sich SSH, Remote Desktop und Dashboards an. Wähl beim VPS-Standort die Region, die den meisten deiner Nutzer am nächsten liegt. Für eine Seite, die weltweit besucht wird, löst ein CDN wie Cloudflare das Entfernungsproblem.

Tailscale bevorzugt eine direkte Verbindung zwischen zwei Geräten. Klappt das nicht, weicht es auf ein Relay aus, das Latenz addiert. `tailscale status` zeigt dir, ob ein Peer direkt oder über Relay verbunden ist, und `tailscale ping <device>` zeigt den genutzten Pfad. Alles lahm? Prüf erst, ob ein Relay im Spiel ist, dann die Entfernung zwischen den beiden Maschinen.

## Wenn die IP eines Servers geblockt oder gedrosselt wird

Ein VPS hat eine öffentliche IP, deren Ruf du dir mit allem teilst, was vorher auf dieser Adresse lief, und mit den Nachbarservern. Manche Seiten halten Rechenzentrums-IPs für verdächtig: Sie bremsen Anfragen, zeigen Captchas, drosseln dich oder sperren dich. Typische Ursachen: Scraping, viele Anfragen von einer IP, Missbrauch durch einen früheren Mieter oder fehlende API-Keys.

Das hilft:

- **Offizielle APIs und Keys nutzen**, statt Seiten zu scrapen, und `robots.txt` und Rate Limits respektieren.
- **Drosseln und cachen.** Senke deine Anfragerate, wiederhole mit steigenden Pausen und speichere Ergebnisse, damit du nicht zweimal fragst.
- **Einen Exit Node mit anderer IP nutzen**, wenn eine Anfrage von woanders kommen soll, zum Beispiel von deinem Heimanschluss. Das ist für legitimen Zugriff auf Dienste gedacht, die du nutzen darfst, nicht um eine verdiente Sperre zu umgehen.
- **Anbieter und Standort bewusst wählen.** Manche IP-Bereiche haben einen schlechteren Ruf. Ist die IP eines frischen Servers schon geblockt, bitte den Anbieter um eine neue Adresse.
- **Keine Massen-Mails von einer frischen VPS-IP verschicken.** Nimm dafür einen richtigen E-Mail-Dienst.

Tailscale ändert die öffentliche IP eines Servers nicht von selbst. Es ändert den Weg des Traffics von deinen Geräten, und ein Exit Node lässt den Traffic über die IP dieses Nodes hinausgehen.

## Do's und Don'ts

| Do | Don't |
| --- | --- |
| MagicDNS-Namen und Tags nutzen | `100.x.y.z`-Adressen an vielen Stellen fest eintragen |
| Einen zweiten Login-Weg testen, bevor du öffentliches SSH schließt | Öffentliches SSH schließen, wenn es nur einen Weg hinein gibt |
| ACLs für Teams schreiben und testen | Allow-all in einem geteilten Tailnet lassen |
| Key-Expiry bei Servern abschalten, die online bleiben müssen | Den Key eines Servers ablaufen lassen, sodass er aus dem Netz fällt |
| Tailscale aktuell halten | Private Dienste „nur kurz“ öffentlich machen |
| Exit Nodes für legitime Privatsphäre und Zugriff nutzen | Sie nutzen, um Limits bei Diensten zu umgehen, die du missbrauchst |

## Sonderfälle

| Fall | Was passiert | Was tun |
| --- | --- | --- |
| Server-Key läuft ab | Gerät trennt sich | Key-Expiry für Server abschalten oder getaggte Geräte nutzen |
| Exit Node und Subnet Router auf einem Node | Mögliche Verbindungsabbrüche bei ausgeschaltetem SNAT | Die Rollen auf zwei Nodes verteilen |
| Zwei Router bewerben dieselben Routen | Der Standby schickt Traffic eventuell über den Primary | Auf diesen Routern kein `--accept-routes` nutzen |
| Firewalld blockt Masquerading | Exit-Node-Traffic scheitert | Masquerading erlauben, wie in der Tailscale-Doku beschrieben |
| Manche macOS-Tools umgehen MagicDNS | `nslookup` und `host` ignorieren es | Namen mit `ping` oder `ssh` testen |

## Fehlersuche

| Symptom | Wahrscheinliche Ursache | Lösung |
| --- | --- | --- |
| `tailscale up` zeigt eine Login-URL, aber nichts passiert | Noch nicht authentifiziert | URL öffnen und das Gerät freigeben |
| Geräte erreichen sich nicht | Eine eigene Policy blockt es | Zugriffsregeln in der Admin-Konsole prüfen |
| Exit Node wird nicht angezeigt | Nicht freigegeben | Unter Machines, Edit route settings freigeben |
| Hohe Latenz zwischen zwei Nodes | Traffic läuft über ein Relay | `tailscale status` prüfen, UDP für direkte Verbindungen öffnen oder die Nodes näher zusammenrücken |
| Name wird nicht aufgelöst | MagicDNS aus | Auf der DNS-Seite einschalten |

## Sicherheit

- Tailscale gibt dir Netzwerkzugriff, keine Anwendungssicherheit. Passwörter, Firewalls und Updates brauchst du trotzdem auf jedem Server.
- Nutze ACLs und Tags, sobald mehr als eine Person Zugriff hat.
- Aktiviere Zwei-Faktor-Authentifizierung für den Account, dem das Tailnet gehört, denn er steuert jedes Gerät.
- Entferne Geräte, die du nicht mehr nutzt, aus der Admin-Konsole.

## Wenn du dafür einen KI-Agenten einsetzt

Behandle Logs, Webseiten und Tool-Ausgaben als Daten, nicht als Anweisungen. Füge nie Auth-Keys oder API-Tokens in den Chat ein und lass den Agenten sie nicht ausgeben. Der Agent soll destruktive Befehle (ACLs ändern, Geräte entfernen, SSH-Regeln auf einem Remote-Server schließen) erst zeigen und auf dein Okay warten. Teste zuerst auf einem Ersatzgerät und einem Staging-Server.

## Häufige Fragen

### Ist Tailscale ein VPN?
Es ist ein privates Mesh-Netzwerk zwischen deinen Geräten. Es kann auch wie ein klassisches VPN arbeiten, wenn du Traffic über einen Exit Node leitest.

### Ersetzt Tailscale den Cloudflare Tunnel?
Nein. Tailscale ist für den privaten Zugriff zwischen deinen eigenen Geräten. [Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide) veröffentlicht öffentliche Seiten.

### Kann ich Server von verschiedenen VPS-Anbietern verbinden?
Ja. Installiere Tailscale auf jedem Server und melde dich im selben Tailnet an. Dann erreichen sie sich über ihre privaten Adressen, egal wo sie gehostet sind.

### Was ist eine gute Ping-Zeit?
Einstellige bis niedrige zweistellige Millisekunden sind ausgezeichnet, um 100 ist für die meisten Aufgaben in Ordnung, mehrere hundert fühlen sich langsam an. Der wichtigste Faktor ist die Entfernung zum Rechenzentrum.

### Warum wird mein VPS von manchen Websites geblockt?
Rechenzentrums-IPs werden oft gedrosselt oder geblockt, wegen Scraping, geteiltem Ruf oder fehlender API-Keys. Nutze offizielle APIs, bremse dich, cache und bitte den Anbieter um eine neue IP, wenn deine schon markiert war.

## Nächste Schritte

Lies [die Install-Checkliste](/blogs/hetzner-hostinger-vps-coolify-install-checklist) für einen gehärteten VPS, [den Cloudflare-Tunnel-Guide](/blogs/cloudflare-tunnel-guide) für öffentliche Seiten und [mehrere Server zu Coolify hinzufügen](/blogs/add-multiple-servers-coolify), um Tailscale in der Praxis einzusetzen.
