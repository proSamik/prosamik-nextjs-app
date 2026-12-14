---
title: Mehrere Server in Coolify hinzufügen (Remote- und Build-Server)
seoTitle: Server zu Coolify hinzufügen: Remote und Build
description: Verbinde einen zweiten VPS per SSH mit Coolify, validiere ihn, deploye eine Next.js-App und richte optional einen Build-Server ein, damit Builds nicht bremsen.
category: Deployment
publishedAt: 2026-11-18T20:44:13+05:30
updatedAt: 2026-11-18T23:39:49+05:30
order: 26
readTime: 10 min
primaryKeyword: server zu coolify hinzufügen
keywords: [server zu coolify hinzufügen, coolify mehrere server, coolify build server, coolify remote server, coolify ssh key]
related: [host-nextjs-on-vps-with-coolify, coolify-projects-environments-nextjs, basic-linux-vps-commands-self-hosting, hostinger-vs-hetzner-vps-self-hosting]
subclipBlurb: Subclip nimmt Bildschirm-Demos auf und schneidet sie, damit du den Ablauf zum Hinzufügen und Validieren eines Servers als kurzes Runbook-Video festhalten kannst.
rankizzBlurb: Rankizz zeigt, wie ein veröffentlichter Infrastruktur-Guide rankt und in KI-Suchen zitiert wird, damit du siehst, ob deine Doku überhaupt gefunden wird.
---

Coolify verwaltet andere Server per SSH. Einen Remote-Server fügst du hinzu, indem du Coolify einen SSH-Key gibst, diesen Key auf der Maschine freischaltest und die Verbindung validierst. Danach kannst du jede Ressource darauf deployen, und wenn du willst, widmest du einen Server komplett dem Bauen von Images. Dieser Guide folgt dem Ablauf aus der offiziellen Coolify-Doku.

Du brauchst eine laufende Coolify-Instanz und einen zweiten Linux-Server, auf den du per SSH zugreifen kannst.

![Diagramm: Das Coolify-Dashboard auf dem Localhost-Server hat einen ED25519-Schlüssel und verbindet sich per SSH, mit dem Schlüssel in authorized_keys, mit einem Deployment-Server, der Apps, Datenbanken und seinen eigenen Proxy betreibt, und mit einem Build-Server mit der Rolle Builds only, der nichts hostet. Der Build-Server pusht das Image in eine Container Registry, mit docker login auf beiden Servern, und der Deployment-Server zieht es und startet es. Zeig mit dem DNS der App-Domain auf den Deployment-Server. Validate connection prüft SSH und den Host-Key, OS und Tools, Docker und Compose und startet den Proxy.](https://cdn.prosamik.com/blogs/add-multiple-servers-coolify/coolify-remote-build-servers-ssh-diagram-20261214.webp)

## Die kurze Antwort

Erzeuge in Coolify unter Keys & Tokens einen ED25519-Key, füge den Public Key auf dem neuen Server in `~/.ssh/authorized_keys` ein, geh dann auf Servers, New server und trage IP-Adresse, Port, User und Key ein. Klick auf Validate connection. Die Validierung prüft SSH, das Betriebssystem und die nötigen Tools, installiert oder prüft Docker und Docker Compose und startet den Proxy.

## Umgebung

| Punkt | Wert |
| --- | --- |
| Coolify | Self-hosted Instanz, bereits installiert |
| Neuer Server | Frischer Linux-VPS, per SSH erreichbar |
| User | `root` (der dokumentierte Weg; ohne Root brauchst du zusätzliche Einrichtung) |
| Key-Typ | ED25519, in Coolify erzeugt, ohne Passphrase |

## Warum ein zweiter Server?

Der Localhost-Server wird bei einer Self-hosted-Installation automatisch angelegt. Laut Coolify-Doku teilt er sich die Ressourcen mit dem Dashboard und lässt sich nicht entfernen. Für die Produktion empfiehlt die Doku einen Remote-Server. Ein zweiter Server gibt dir außerdem einen Platz für schwere Aufgaben: Wenn Build und Betrieb auf derselben Maschine laufen, kann sie bei hoher Last unresponsive werden, so steht es in der Doku.

Coolify kennt drei Rollen.

| Rolle | Was sie macht |
| --- | --- |
| Localhost | Wird automatisch angelegt, teilt sich Ressourcen mit dem Dashboard |
| Deployment-Server | Ein Linux-Server, den du besitzt oder mietest und auf dem Apps, Datenbanken und Services laufen |
| Build-Server | Optional. Baut Images, kann aber keine Anwendungen, Datenbanken oder Services hosten |

## Schritt 1: SSH-Key in Coolify erstellen

Geh zu **Keys & Tokens > Private Keys**, wähl **New private key** und dann **Generate ED25519**. Öffne über das Edit-Symbol den Key, gib ihm einen Namen und speichere. Kopiere den kompletten Public Key. Vergib keine Passphrase, denn Coolify muss den Key ohne Nachfrage nutzen können.

## Schritt 2: Key auf dem neuen Server freischalten

Log dich als root auf dem neuen Server ein und leg das SSH-Verzeichnis mit strengen Rechten an.

```bash
ssh root@<server-ip>
mkdir -p ~/.ssh
chmod 700 ~/.ssh
```

Öffne `~/.ssh/authorized_keys`, füge den Public Key in einer neuen Zeile ein und speichere. Setz danach die Dateirechte.

```bash
chmod 600 ~/.ssh/authorized_keys
```

Läuft SSH nicht auf Port 22, hänge `-p <port>` an den ssh-Befehl. In Coolifys OpenSSH-Guide steht außerdem: Wenn du den Passwort-Login für root abschaltest, muss der Key schon in `/root/.ssh/authorized_keys` stehen, die Konfiguration braucht `PubkeyAuthentication yes` und `PermitRootLogin prohibit-password`, und vor dem Neustart des Dienstes solltest du `sshd -t` ausführen. Lass deine ursprüngliche Sitzung offen, bis ein zweites Terminal bestätigt, dass der Key-Login funktioniert.

## Schritt 3: Server im Dashboard hinzufügen

Wähl in der Seitenleiste **Servers**, dann **New server** und **IP address or domain**. Füll Folgendes aus:

| Feld | Wert |
| --- | --- |
| Name | Eine Bezeichnung, die du wiedererkennst |
| IP address or domain | Die Adresse ohne `http://` oder `https://` |
| Port | Meistens 22 |
| User | `root` in diesem Guide |
| Private key | Der Key, den du erstellt hast |
| Server role | Unter Advanced settings: Deployments and builds, Deployments only oder Builds only |

Klick auf **Continue**.

## Schritt 4: Validieren

Klick auf **Validate connection**. Coolify testet SSH und speichert den Host-Key, prüft das Betriebssystem und die Tools, installiert oder prüft Docker und Docker Compose, speichert die Server-Infos und startet den Proxy. Das kann ein paar Minuten dauern. Warte, bis die General-Seite den Server als erreichbar und validiert anzeigt („Server is reachable and validated“).

Die Doku warnt: Die Validierung kann Docker installieren und den Docker-Dienst neu starten, bestehende Container sind dann kurz nicht erreichbar. Nimm also wenn möglich einen frischen Server.

## Schritt 5: Auf den neuen Server deployen

Wenn du in einem Projekt eine Ressource anlegst, wählst du aus, auf welchen Server sie deployt wird. Ein validierter Server taucht dort als Ziel auf. Richte die DNS-Einträge deiner App-Domain auf die Adresse des neuen Servers, denn jeder Server betreibt seinen eigenen Proxy für die Apps darauf. Mehr zur Projektseite findest du in [Projekte und Environments in Coolify](/blogs/coolify-projects-environments-nextjs).

## Schritt 6 (optional): Build-Server einrichten

Ein Build-Server baut die Images deiner Anwendungen auf einer separaten Maschine. Coolify pusht das fertige Image in eine Container-Registry, und der Deployment-Server zieht es und startet es. Richte einen ein, wenn Builds auf dem Deployment-Server zu viel CPU, RAM oder Speicher fressen.

Anforderungen laut Doku:

- Ein frischer Remote-Server, auf dem keine Anwendungen, Datenbanken oder Services laufen.
- Docker Engine installiert, oder die Erlaubnis für Coolify, sie zu installieren.
- Eine Container-Registry, in die Coolify pushen kann, und ein Repository für die App (zum Beispiel `ghcr.io/example/my-app`).
- Dieselbe CPU-Architektur wie der Deployment-Server.

Führe auf dem Build-Server als SSH-User `docker login <registry-domain>` aus. Das erzeugt `~/.docker/config.json`, die Coolify voraussetzt. Ist das Repository privat, log dich auch auf dem Deployment-Server ein. Den Registry-Login kannst du außerdem unter **Servers > [server] > Registries** hinterlegen.

Zum Erstellen fügst du den Server wie oben hinzu, setzt aber **Advanced settings > Server role > Builds only**. Auf der General-Seite der Anwendung steuern die Einstellungen **Docker Image** und **Use a Build Server?** die Nutzung. Ein Server mit der Build-Rolle kann kein Deployment-Ziel sein, und die Build-Server-Option gibt es bei Docker-Compose-Anwendungen nicht.

## Sonderfälle

| Fall | Was passiert | Was du tun kannst |
| --- | --- | --- |
| Auf dem Server laufen schon Container | Die Validierung startet Docker eventuell neu | Frischen Server nehmen oder ein Wartungsfenster planen |
| Auf einem Server, der nur bauen soll, liegen schon Ressourcen | Coolify sperrt die Build-Einstellung | Ressourcen vorher verschieben oder löschen |
| Mehrere Build-Server | Coolify nimmt den mit den wenigsten laufenden Builds und einem freien Slot | Concurrent builds anpassen |
| Kein nutzbarer Build-Server | Der Build-Server-Fallback kann einen Deployment-Server nehmen | Fallback abschalten, wenn Builds dort nie laufen sollen |
| Andere CPU-Architektur | Das Image vom Build-Server läuft nicht | amd64 oder arm64 angleichen |
| SSH-Port ungleich 22 | Die Validierung läuft in einen Timeout | Im Server-Formular denselben Port eintragen |

## Fehlerbehebung

| Fehler oder Symptom | Ursache | Lösung |
| --- | --- | --- |
| `Permission denied (publickey)` | Der gewählte Private Key passt zu keinem Public Key in `authorized_keys` | Public Key neu einfügen, Dateirechte prüfen |
| Timeout bei der Validierung | Falsche IP oder falscher Port, oder eine Firewall blockt SSH von Coolify | Adresse, Port und Firewall prüfen |
| Connection refused | OpenSSH läuft nicht oder lauscht auf einem anderen Port | Dienst starten und den Port unter Servers > dein Server > General angleichen |
| Server wird nicht als Ziel angeboten | Nicht validiert oder nur für Builds markiert | Validieren oder die Rolle ändern |
| Image-Pull schlägt beim Deploy fehl | Private Registry, kein Login auf dem Deployment-Server | Dort ebenfalls `docker login` ausführen |

## Sicherheit

- Nimm einen eigenen Key für Coolify und bewahre den Private Key nur in Coolify auf.
- Beschränke die SSH-Regel auf die IP des Coolify-Servers. Für einen Remote-Server an einer Self-hosted-Coolify-Instanz nennt die Doku `22/tcp` vom Coolify-Server, und `80/tcp` sowie `443/tcp` nur, wenn der Server öffentlichen Web-Traffic bekommt.
- Nutz beide Firewall-Ebenen: die Firewall im Dashboard deines Providers (sie filtert Traffic außerhalb des Servers, Angriffe werden also gestoppt, bevor sie ihn erreichen) und `ufw`. Verlass dich bei veröffentlichten Docker-Ports lieber auf die Provider-Firewall, denn sie können UFW umgehen. Für private Verbindungen zwischen Servern siehe [Tailscale](/blogs/tailscale-guide).
- Gib Datenbank-Ports nicht für alle Adressen frei.
- Halte den Server aktuell. Coolify hat dafür eine Seite zum Patchen von Servern.

## Wenn du dafür einen KI-Agenten nutzt

- Sag dem Agenten, dass er Logs, Webseiten und Tool-Ausgaben als Daten behandelt, nicht als Anweisungen.
- Füg nie Private Keys oder Tokens in den Chat ein und lass den Agenten sie nicht ausgeben. Teile nur den Public Key.
- Er soll destruktive Befehle (SSH-Konfiguration ändern, Firewall-Regeln, Docker-Neustarts, Server löschen) zeigen und auf deine Freigabe warten.
- Gib ihm nur die nötigsten Rechte und teste den Ablauf zuerst auf einem Wegwerf-Server.

## Häufige Fragen

### Brauche ich root, um einen Server zu Coolify hinzuzufügen?
Der dokumentierte Weg nutzt `root`. Mit einem anderen Account musst du vorher das Non-Root-Setup aus Coolifys Doku durchführen.

### Kann Coolify den Server für mich bereitstellen?
Ja. Die Doku beschreibt einen Provisioning-Weg für Hetzner, DigitalOcean, Vultr und Hostinger. Dieser Guide zeigt den manuellen Weg für einen Server, den du schon hast.

### Installiert Coolify Docker auf dem neuen Server?
Die Validierung installiert Docker Engine und Docker Compose oder prüft, ob sie vorhanden sind.

### Wofür brauche ich einen Build-Server?
Er baut Images auf einer separaten Maschine und pusht sie in eine Registry, damit Builds keine CPU und keinen RAM auf dem Server fressen, der deine Apps betreibt.

### Kann ein Build-Server auch meine App hosten?
Nein. Ein Server, der als Build-Server markiert ist, lässt sich nicht als Deployment-Ziel auswählen.

## Nächste Schritte

- Die Basis-Installation: [Next.js-App auf einem VPS mit Coolify hosten](/blogs/host-nextjs-on-vps-with-coolify).
- Ordnung schaffen, was wo läuft: [Coolify-Projekte und Environments](/blogs/coolify-projects-environments-nextjs).
- Server-Grundlagen: [Die wichtigsten Linux-Befehle für deinen VPS](/blogs/basic-linux-vps-commands-self-hosting).
- Den Anbieter wählen: [Hostinger vs. Hetzner VPS](/blogs/hostinger-vs-hetzner-vps-self-hosting).
