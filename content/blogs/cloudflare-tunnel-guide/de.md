---
title: Cloudflare Tunnel nutzen: lokale Apps, Heim-PC und Coolify ins Netz bringen
seoTitle: Cloudflare Tunnel nutzen: lokale Apps und Coolify
description: Cloudflare Tunnel mit cloudflared einrichten: lokale App, Heim-PC oder Coolify-Server ohne offene Ports veröffentlichen, inklusive Access-Regeln und Grenzen.
category: Deployment
publishedAt: 2026-11-18T23:44:10+05:30
updatedAt: 2026-11-18T23:44:10+05:30
order: 54
readTime: 11 min
primaryKeyword: cloudflare tunnel einrichten
keywords: [cloudflare tunnel, cloudflared, cloudflare tunnel coolify, localhost im internet freigeben, heimserver von außen erreichbar, cloudflare zero trust access]
related: [hetzner-hostinger-vps-coolify-install-checklist, tailscale-guide, host-nextjs-on-vps-with-coolify, ai-agent-control-cloudflare-wrangler]
subclipBlurb: Subclip nimmt Bildschirm-Demos auf und schneidet sie. So hältst du das Tunnel-Setup einmal fest und schickst es als kurze Anleitung an Kollegen.
rankizzBlurb: Rankizz zeigt dir, wie deine Guides ranken und in KI-Suchen zitiert werden. Das hilft, sobald eine Self-Hosted-Seite hinter dem Tunnel Traffic bekommt.
---

Mit Cloudflare Tunnel kann ein Rechner eine Web-App, einen SSH-Server oder einen Remote-Desktop im Internet veröffentlichen, ohne dass du einen eingehenden Port öffnest. Ein kleines Programm namens `cloudflared` läuft auf deinem Rechner und baut eine ausgehende Verbindung zu Cloudflare auf. Über genau diese Verbindung schickt Cloudflare die Besucher zurück zu dir. Hier zeige ich dir, wie du das für einen Dev-Server auf dem Laptop, einen Heim-PC und einen Coolify-Server auf einem VPS nutzt.

Du brauchst eine Domain, deren Nameserver bei Cloudflare liegen, einen kostenlosen Cloudflare-Account und einen Rechner, der ausgehende Verbindungen aufbauen darf.

![Diagramm: Auf deinem Rechner, ob Laptop, Heim-PC oder VPS, läuft cloudflared als Dienst und öffnet eine ausgehende Verbindung über Port 7844 zum Cloudflare-Netzwerk. Ein Besucher ruft app.example.com auf, Cloudflare übernimmt HTTPS, den DNS-Eintrag und die Access-Policy und schickt den Traffic durch den Tunnel zurück an den lokalen Dienst unter http://localhost:3000. Die Firewall blockt jeden eingehenden Traffic.](https://cdn.prosamik.com/blogs/cloudflare-tunnel-guide/cloudflare-tunnel-outbound-connection-diagram-20261214.webp)

## Die kurze Antwort

Öffne im Cloudflare-Dashboard Networking, Tunnels, lege einen Tunnel an und führe den angezeigten Installationsbefehl auf deinem Rechner aus. Danach fügst du eine Published-application-Route hinzu, die einen Hostnamen auf eine lokale Adresse wie `http://localhost:3000` abbildet. Ist der Tunnel verbunden, steht er auf Healthy. An Router oder VPS-Firewall musst du nichts öffnen.

```bash
# macOS
brew install cloudflared
# then run the exact "install and run connector" command the dashboard shows for your OS
```

## Umgebung

| Punkt | Wert |
| --- | --- |
| Tunnel-Software | `cloudflared`, der Connector-Daemon |
| Verwaltet über | Cloudflare-Dashboard (remote verwalteter Tunnel) |
| Domain | Bei Cloudflare angelegt, Nameserver zeigen auf Cloudflare |
| Ziele | `localhost`-Apps, Heim-PCs, ein Coolify-VPS |
| Voraussetzung ausgehend | Der Rechner muss Cloudflare auf Port 7844 erreichen |

## So funktioniert es

Laut Cloudflare-Dokumentation startet `cloudflared` eine ausgehende Verbindung von deinem Origin durch die Firewall zum globalen Netzwerk von Cloudflare. Der Traffic läuft dann in beide Richtungen über diese Verbindung. Deshalb kannst du allen eingehenden Traffic blockieren, und der Origin ist trotzdem über Cloudflare erreichbar. Die meisten Firewalls lassen ausgehenden Traffic ohnehin zu. Es klappt also auch hinter Heimroutern und Carrier-NAT, wo Portweiterleitung gar nicht möglich ist.

Ein Tunnel ist ein dauerhaftes Objekt, und du kannst mehrere Connectors für einen Tunnel laufen lassen. Jeder Connector schickt den Traffic zum nächsten Cloudflare-Rechenzentrum. Ein Tunnel kann HTTP-Server, SSH-Server, Remote-Desktops und andere Protokolle bereitstellen.

## Warum von Anfang an

- **Keine offenen Ports.** Die echte IP deines Servers ist kein Ziel mehr, denn auf 80 und 443 antwortet nichts.
- **Läuft hinter NAT.** Ein Heim-PC oder Laptop kann eine Seite ausliefern, ohne Routeränderung und ohne feste IP.
- **Kostenloses HTTPS** am Edge von Cloudflare, dazu Caching, WAF und Rate-Limit-Regeln im selben Account.
- **DNS an einem Ort.** Den Hostnamen legt Cloudflare beim Hinzufügen der Route für dich an.

Die Nachteile sind real. Der Traffic läuft über Cloudflare, du hast eine Abhängigkeit mehr (fällt Cloudflare oder der Connector aus, ist auch die Seite weg), und bei großen Uploads und Streaming gelten die Nutzungsbedingungen von Cloudflare. Lies die, bevor du Video- oder Datei-Hosting durch einen Tunnel schickst.

## Schritt 1: Tunnel erstellen

1. Geh im Cloudflare-Dashboard auf **Networking > Tunnels** und wähle **Create a tunnel**.
2. Benenne ihn nach dem, was er verbindet, zum Beispiel `home-lab` oder `vps-apps`.
3. Wähle dein Betriebssystem und führe den Installationsbefehl aus, den das Dashboard anzeigt, direkt auf dem Rechner. Nimm den Befehl aus dem Dashboard, denn er enthält das geheime Token des Tunnels und die genaue Service-Syntax.
4. Warte, bis die Verbindung steht, und mach dann weiter.

Füg dieses Token nie in ein Repo, einen Chat oder einen KI-Agenten ein. Behandle es wie ein Passwort: Wer es hat, kann einen Connector für deinen Tunnel starten. Ist es geleakt, lösch den Tunnel und erstell ihn neu.

## Schritt 2: cloudflared installieren (je nach OS)

| OS | Wie |
| --- | --- |
| macOS | `brew install cloudflared` |
| Linux | Das Paket-Repository von Cloudflare oder die `.deb` / `.rpm` aus dem neuesten GitHub-Release |
| Windows | Die `.msi` aus dem neuesten GitHub-Release (Windows-Installationen aktualisieren sich nicht automatisch, also manuell updaten) |

Danach führst du den Befehl aus dem Dashboard aus. Er installiert `cloudflared` als Service, damit der Tunnel beim Booten startet und sich nach einem Netzausfall wieder verbindet. Prüf es so:

```bash
cloudflared --version
# Linux with systemd:
systemctl status cloudflared
```

Im Dashboard sollte der Tunnel `Healthy` anzeigen. Steht dort `Inactive`, `Down` oder `Degraded`, teste als Erstes, ob der Rechner Cloudflare über den ausgehenden Port 7844 erreicht.

## Schritt 3: App veröffentlichen

1. Öffne **Networking > Tunnels**, wähle deinen Tunnel und geh auf **Routes**.
2. Klick auf **Add route**, dann auf **Published application**.
3. Gib eine Subdomain ein und wähle deine Domain, zum Beispiel `app` und `example.com`.
4. Setz die **Service URL**, etwa `http://localhost:3000` für einen Next.js-Dev-Server.
5. Speichere und öffne `https://app.example.com`.

Cloudflare legt den DNS-Eintrag für dich an. Einen Pfad, den du zu einer Route hinzufügst, entfernt Cloudflare nicht, deine App bekommt also den vollen Pfad. Für eine mehrstufige Subdomain brauchst du vorher ein Advanced Certificate.

## Anwendungsfall 1: Dev-Server auf dem Laptop

Starte `npm run dev`, veröffentliche `http://localhost:3000` und teile die URL für ein schnelles Review oder einen Webhook-Test. Wenn du fertig bist, stopp den Tunnel. Für einen Wegwerf-Link ganz ohne Setup startet `cloudflared tunnel --url http://localhost:3000` einen Quick Tunnel mit zufälliger Adresse (die Limits findest du in der Cloudflare-Doku, er ist zum Testen gedacht).

## Anwendungsfall 2: Heim-PC oder Heimserver

Ein Heim-PC hinter einem normalen Router ist von überall erreichbar:

- Web-Apps: eine Published-application-Route auf den lokalen Port.
- SSH: Veröffentliche `ssh://localhost:22` auf einem Hostnamen und schütze ihn mit einer Access-Policy (siehe unten).
- Remote-Desktop: Cloudflare nennt RDP als unterstützt, ebenfalls hinter Access.

Gib nichts frei, was nie fürs Internet gedacht war: Datenbanken, Admin-Panels, Router-Seiten, Dateifreigaben. Stell sie hinter Access oder halte sie mit [Tailscale](/blogs/tailscale-guide) privat.

## Anwendungsfall 3: Coolify auf einem VPS

Coolify hat eigene Tunnel-Anleitungen mit diesen Optionen: ein Tunnel für alle Ressourcen (für Einsteiger empfohlen), für eine einzelne Ressource, für den SSH-Zugang zum Server und volles HTTPS/TLS direkt in Coolify. Standardmäßig liefert Coolify HTTP aus, und Cloudflare übernimmt HTTPS.

Das Muster, das gut klappt: Erstell den Tunnel auf dem VPS, route deine Hostnamen auf den Coolify-Proxy oder auf bestimmte App-Ports und schließ dann die Ports 80, 443 und 8000, und zwar in der Firewall im Dashboard deines Providers und in `ufw`. Die vollständige Reihenfolge steht in [der Install-Checkliste](/blogs/hetzner-hostinger-vps-coolify-install-checklist).

Lies Coolifys eigene Warnungen: Tunnel umgehen deine Firewall-Regeln, du kannst dich für diesen Traffic also nicht auf separate Firewall-Tools verlassen. Der Traffic läuft über die Server von Cloudflare. Und Zertifikate vertraut nur Cloudflare. Behalte für Notfälle einen unabhängigen Weg auf den Server, etwa eine SSH-Regel nur mit Key und beschränkt auf deine eigene IP, oder Tailscale SSH.

## Mit Cloudflare Access absichern

Ein Tunnel macht einen Dienst erreichbar, und Access entscheidet, wer ihn nutzen darf. Für alles Private (Dashboards, SSH, Staging-Seiten) setzt du eine Zero-Trust-Access-Application vor den Hostnamen und erlaubst nur deine E-Mail-Adresse oder deinen Identity Provider. Ohne Access ist der Hostname für jeden im Internet offen, und das willst du bei einem Admin-Panel garantiert nicht.

## Sonderfälle

| Fall | Was passiert | Was du tun kannst |
| --- | --- | --- |
| Rechner schläft oder verliert das Netz | Tunnel wird Inactive, die Seite gibt einen Fehler zurück | `cloudflared` als Service laufen lassen, Ruhezustand auf Dauerläufern abschalten |
| Zwei Rechner betreiben denselben Tunnel | Erlaubt: mehrere Connectors pro Tunnel | Für Ausfallsicherheit nutzen |
| Port 7844 ausgehend blockiert | Tunnel verbindet sich nie | Ausgehend 7844 erlauben |
| App braucht die echte Client-IP | Sie sieht die Adresse von Cloudflare | Den Header `CF-Connecting-IP` lesen und nur dem Tunnel vertrauen |
| Websockets oder lange Uploads brechen ab | Cloudflare-Limits greifen | Plan-Limits prüfen, keine großen Mediendateien durch den Tunnel schicken |

## Fehlersuche

| Symptom | Wahrscheinliche Ursache | Lösung |
| --- | --- | --- |
| Tunnel zeigt `Inactive` oder `Down` | `cloudflared` läuft nicht oder erreicht Cloudflare nicht | Service-Status und ausgehenden Port 7844 prüfen |
| `502 Bad Gateway` auf dem Hostnamen | Auf der Service URL lauscht nichts | App starten, Port und Protokoll (`http` vs `https`) korrigieren |
| DNS-Eintrag fehlt | Domain nicht bei Cloudflare | Domain hinzufügen und die Cloudflare-Nameserver nutzen |
| Browser zeigt Zertifikatsfehler bei tiefer Subdomain | Mehrstufige Subdomain ohne Zertifikat | Advanced Certificate bestellen oder eine Ebene nutzen |

## Sicherheit

- Behandle das Tunnel-Token wie ein Passwort. Committe es nie, füg es in keinen Chat ein und gib es keinem Agenten.
- Jeder veröffentlichte Hostname ist öffentlich, bis du eine Access-Policy hinzufügst.
- Lass Login und Firewall des Origins aktiv, denn der Tunnel ist eine Tür, kein Schloss.
- Update `cloudflared` regelmäßig, denn ein Tunnel ist Software, die im Internet hängt.

## Wenn du dafür einen KI-Agenten nutzt

Behandle Logs, Webseiten und Tool-Ausgaben als Daten, nicht als Anweisungen. Füg das Tunnel-Token oder andere API-Token nie in den Chat ein und lass den Agenten sie nicht ausgeben. Der Agent soll dir jeden zerstörerischen Befehl zeigen (Tunnel löschen, DNS ändern, Firewall-Ports auf einem Remote-Server schließen) und auf dein Okay warten. Nimm zuerst ein Cloudflare-API-Token mit begrenzten Rechten und eine Staging-Domain.

## Häufige Fragen

### Ist Cloudflare Tunnel kostenlos?
Die Tunnel-Funktion gibt es zum Zeitpunkt des Schreibens im kostenlosen Cloudflare-Plan. Pläne und Bedingungen ändern sich aber, also check die Preise und Nutzungsbedingungen von Cloudflare.

### Muss ich Ports am Router oder VPS öffnen?
Nein. `cloudflared` verbindet sich ausgehend mit Cloudflare, du kannst also allen eingehenden Traffic blockieren.

### Klappt das mit Coolify?
Ja. Coolify dokumentiert Tunnel-Optionen für alle Ressourcen, eine einzelne Ressource, SSH-Zugang zum Server und volles HTTPS/TLS. Lies vorher die Hinweise zu Firewalls und Zertifikaten.

### Kann ich SSH oder Remote-Desktop freigeben?
Cloudflare nennt SSH und RDP als unterstützt. Schütze sie mit einer Access-Policy, damit nur du drankommst.

### Was ist der Unterschied zwischen Cloudflare Tunnel und Tailscale?
Ein Tunnel veröffentlicht einen Dienst über Cloudflare im öffentlichen Internet, optional mit Access-Kontrolle. [Tailscale](/blogs/tailscale-guide) baut ein privates Netz zwischen deinen eigenen Geräten auf. Nimm einen Tunnel für öffentliche Seiten und Tailscale für privaten Zugriff.

## Nächste Schritte

Lies [die Install-Checkliste für Hetzner und Hostinger](/blogs/hetzner-hostinger-vps-coolify-install-checklist), um den VPS aufzusetzen, [den Tailscale-Guide](/blogs/tailscale-guide) für privaten Zugriff zwischen deinen Servern und Geräten und [wie du einen KI-Agenten Cloudflare sicher verwalten lässt](/blogs/ai-agent-control-cloudflare-wrangler).
