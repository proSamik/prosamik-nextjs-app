---
title: Hostinger oder Hetzner VPS: Welcher passt zum Self-Hosting von Next.js mit Coolify?
seoTitle: Hostinger vs Hetzner VPS: Was passt zu Coolify?
description: Hostinger vs Hetzner VPS für Coolify und Next.js: Preismodell, Standorte, Backups, Firewall und warum dein erster VPS bei Hetzner starten sollte.
category: Deployment
publishedAt: 2026-11-18T21:48:02+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 29
readTime: 11 min
primaryKeyword: hostinger vs hetzner vps
keywords: [hostinger vs hetzner vps, hetzner cloud vs hostinger, vps für coolify, günstiger vps self hosting, vps für nextjs]
related: [host-nextjs-on-vps-with-coolify, add-multiple-servers-coolify, basic-linux-vps-commands-self-hosting, cheapest-domain-registrar-for-developers, hetzner-hostinger-vps-coolify-install-checklist]
subclipBlurb: Subclip nimmt Bildschirm-Demos auf und schneidet sie. So kannst du für dein Team einen Rundgang durch das Dashboard eines Anbieters festhalten.
rankizzBlurb: Rankizz zeigt dir, wie deine Vergleichsseiten ranken und von KI-Suchen zitiert werden. Genau das zählt bei "X vs Y"-Inhalten wie diesem.
---

Hostinger und Hetzner vermieten beide Linux-VPS, auf denen Coolify läuft. Die Wahl hängt also vom Preismodell, den Standorten und dem ab, was der Anbieter dazupackt. Hetzner Cloud rechnet monatlich in Euro ab, ohne MwSt., mit Shared- und Dedicated-CPUs. Hostinger verkauft feste KVM-Pläne, die du für eine Laufzeit im Voraus zahlst, mit höherem Preis bei der Verlängerung. Das hier ist ein Vergleich auf Basis der öffentlichen Seiten beider Anbieter, kein Benchmark.

Ich habe für diesen Beitrag keinen der beiden Anbieter gemessen, deshalb gibt es hier keine Speed-Aussagen. Preise und Pläne ändern sich oft. Stand November 2026 gilt also: Schau vor dem Kauf auf die jeweilige Preisseite. Die Zahlen unten sind das, was die Seiten beim Abruf gezeigt haben.

![Diagramm: ein Entscheidungsweg für den ersten VPS. Erster VPS, oder lernst du Coolify noch? Ja führt zu Hetzner Cloud, monatlich und billig neu aufzusetzen. Nein fragt, ob du Brasilien, Indien, Indonesien oder Malaysia brauchst, das führt zu Hostinger. Danach führt ein langfristiger Server, bei dem du RAM, Disk und Standort kennst, zu einem vorab bezahlten Hostinger-KVM-Plan, sonst zu Hetzner Cloud im Monatsabo. Beide laufen mit Coolify.](https://cdn.prosamik.com/blogs/hostinger-vs-hetzner-vps-self-hosting/hostinger-vs-hetzner-vps-decision-diagram-20261214.webp)

## Die kurze Antwort

Nimm Hetzner Cloud, wenn du monatlich in Euro zahlen willst, Standorte in den USA, Deutschland, Finnland und Singapur brauchst und zwischen Shared- und Dedicated-CPU wählen möchtest. Nimm Hostinger, wenn du einen festen KVM-Plan mit viel RAM und NVMe fürs Geld willst, dazu kostenlose wöchentliche Backups und Coolify in der Stack-Auswahl, und wenn es dich nicht stört, lange im Voraus zu zahlen. Mit den mittleren Plänen erfüllen beide die Mindestanforderung von Coolify: 2 CPU-Kerne, 2 GB RAM und 10 GB freier Speicherplatz.

## Umgebung

| Punkt | Wert |
| --- | --- |
| Was verglichen wird | Hetzner Cloud und Hostinger VPS (KVM) |
| Workload | Next.js-App plus Postgres, betrieben mit Coolify |
| Quelle | Öffentliche Seiten der Anbieter, abgerufen im November 2026 |
| Nicht abgedeckt | Echte Benchmarks, Support-Qualität, Uptime-Historie |

## Was Coolify braucht

Laut Install-Doku von Coolify brauchst du 2 CPU-Kerne, 2 GB RAM und 10 GB freien Speicherplatz, auf amd64 oder arm64, am besten mit einer Ubuntu LTS. Eine Maschine mit 1 Kern und 512 MB kann es laut Doku zwar starten, wird aber nicht empfohlen. Ein Next.js-Build frisst viel Arbeitsspeicher. Mit 4 GB oder mehr hast du Platz für App, Datenbank und Builds zusammen. Außerdem kannst du Coolify später um weitere Server erweitern, wie in [der Anleitung zu mehreren Servern](/blogs/add-multiple-servers-coolify).

## Entscheidungstabelle

| Faktor | Hetzner Cloud | Hostinger VPS |
| --- | --- | --- |
| Abrechnung laut Seite | Monatlich, in Euro, ohne MwSt. | Monatlicher Gegenwert, im Voraus für eine Laufzeit gezahlt (auf der Seite 24 Monate) |
| Einstieg laut Seite | Regular Performance ab 5,49 EUR/Monat; Cost-Optimized als derzeit nicht verfügbar gelistet | KVM 1 ab 6,49 USD/Monat bei 24 Monaten Laufzeit |
| Mittlerer Plan laut Seite | n/a, siehe Preisseite | KVM 2: 2 vCPU, 8 GB RAM, 100 GB NVMe, 8 TB Traffic für 8,79 USD/Monat bei dieser Laufzeit |
| Verlängerung | Auf der abgerufenen Seite nicht genannt | Verlängert sich zu einem höheren Preis (KVM 2 mit 14,99 USD/Monat gelistet) |
| CPU-Typen | Shared (Cost-Optimized, Regular Performance) und Dedicated (General Purpose) | KVM, AMD EPYC |
| Standorte | Deutschland, Finnland, Singapur, USA | Doku-Seite listet USA, Brasilien, UK, Deutschland, Frankreich, Litauen, Indien, Indonesien, Malaysia |
| Backups | Auf den abgerufenen Seiten nicht genannt | Kostenlose wöchentliche Backups gelistet |
| Firewall | Auf den abgerufenen Seiten nicht geprüft; schau in die Doku von Hetzner | Firewall-Verwaltung gelistet |
| Coolify | Coolify kann Hetzner-Server anlegen | Coolify als Control-Panel-Option gelistet; Coolify kann Hostinger-Server anlegen |
| IPv4 | Primary IPv4 mit 0,50 EUR/Monat ohne MwSt. gelistet | Nicht separat genannt |
| Garantie | Auf der abgerufenen Seite nicht genannt | 30 Tage Geld-zurück-Garantie beworben |

Hetzners inkludierten Traffic und die Backup-Preise konnte ich auf den abgerufenen Seiten nicht prüfen. Ich lasse sie lieber weg, als zu raten. Diese Zahlen findest du auf der Preisseite von Hetzner.

## Was bei Hetzner auffällt

Die Doku von Hetzner beschreibt zwei Familien: Shared Resources (Cost-Optimized und Regular Performance) und Dedicated Resources (General Purpose, neuere Hardware). Bei Shared-Instanzen teilen sich mehrere virtuelle Server den CPU-Zugriff. Dedicated-Instanzen haben eigene CPU-Ressourcen. Die Cloud-Seite listet Rechenzentren in Falkenstein, Nürnberg, Helsinki, Hillsboro, Ashburn und Singapur.

Die Doku sagt außerdem, dass Cloud-Server keine öffentlichen IP-Adressen mitbringen und IPv4 Primary IPs 0,50 EUR pro Monat ohne MwSt. extra kosten. Denk daran, wenn du die Preise auf den ersten Blick vergleichst.

Für eine kleine persönliche Seite ist Shared Regular Performance meist der Vergleichspunkt. Dedicated vCPUs werden erst bei einer ausgelasteten App mit dauerhaft hoher CPU-Last interessant, und diese Stufe fängt auf der abgerufenen Seite deutlich höher an.

## Was bei Hostinger auffällt

Die VPS-Seite von Hostinger listet vier KVM-Pläne, von 1 vCPU, 4 GB RAM und 50 GB NVMe bis zu 8 vCPU, 32 GB RAM und 400 GB NVMe. Jeder Plan nennt AMD EPYC, NVMe-Speicher, 1 Gbps Netzwerk, Firewall-Verwaltung, eine öffentliche API und eine Gratis-Domain für ein Jahr. Du zahlst im Voraus, und die Seite zeigt eine rabattierte erste Laufzeit und einen höheren Preis bei der Verlängerung für dieselbe Laufzeit.

Laut Seite löscht eine Neuinstallation des VPS in einem anderen Rechenzentrum alle Daten unwiderruflich, auch Backups und Snapshots. Such dir also den Standort aus, bevor du deployst. Außerdem wird eine 30-Tage-Geld-zurück-Garantie beworben, und die Kündigung soll jederzeit möglich sein.

Das Vorauszahlungsmodell verändert den Vergleich. 24 Monate sind eine Verpflichtung, und der Verlängerungspreis ist das, was du danach zahlst. Vergleiche also den Verlängerungspreis, nicht nur den Preis der ersten Laufzeit.

## Anfänger oder erster VPS? Fang mit Hetzner an

Mein Rat, aus Erfahrung und nicht aus einem Benchmark: Bist du Anfänger oder ist das dein erster VPS, starte bei Hetzner. Benutz ihn, schau dir an, was der Server macht, und lern dort aus deinen Fehlern. Bei monatlicher Abrechnung kostet dich eine falsche Wahl (Standort, Größe, eine kaputte Firewall-Regel) kaum etwas. Du wirfst den Server weg und baust ihn neu. Das ist der schnellste Weg, Linux, Docker und Coolify zu lernen. Dazu passen die Befehle aus [Grundlegende Linux-VPS-Befehle](/blogs/basic-linux-vps-commands-self-hosting).

Läuft Coolify erst einmal auf einem VPS, ist es leicht, weitere Server dazuzunehmen, weil Coolify sie per SSH verwaltet. Dein erster Server muss also nicht dein letzter sein, wie in [Mehrere Server zu Coolify hinzufügen](/blogs/add-multiple-servers-coolify) beschrieben. Die Installation Schritt für Schritt bei beiden Anbietern findest du in der [Checkliste für Hetzner- und Hostinger-VPS mit Coolify](/blogs/hetzner-hostinger-vps-coolify-install-checklist).

## Wann Hostinger langfristig Sinn ergibt

Wenn du nach einer Weile VPS-Betrieb merkst, dass du einen langlebigen Server brauchst, ergibt Hostinger Sinn. Ein Langzeitplan passt, wenn du deinen Bedarf an RAM und Speicher, deinen Standort und die Laufzeit der App schon kennst. Die abgerufene Seite listet bei den Plänen kostenlose wöchentliche Backups, Firewall-Verwaltung und eine Gratis-Domain für ein Jahr. Der Preis dafür ist die Bindung: Du zahlst eine Laufzeit im Voraus, und die Verlängerung ist teurer. Vergleich also den Verlängerungspreis und plan deinen Ausstieg. Mach in beiden Fällen eigene Datenbank-Backups.

## Wähl Hetzner, wenn

- Du monatlich zahlen und Server leicht vergrößern oder löschen willst.
- Du einen Standort in den USA, Deutschland, Finnland oder Singapur oder eine Dedicated-CPU-Option willst.
- Du mehrere kleine Server planst, zum Beispiel einen [Build-Server und einen Deployment-Server](/blogs/add-multiple-servers-coolify).
- Du dich damit wohlfühlst, Backups und Firewall selbst einzurichten.

## Wähl Hostinger, wenn

- Du mehr RAM und NVMe pro Dollar bei einem festen Plan willst und eine lange Vorauszahlung akzeptierst.
- Du kostenlose wöchentliche Backups und eine eingebaute, verwaltete Firewall willst.
- Du einen Standort in Brasilien, Indien, Indonesien oder Malaysia willst, den die Hostinger-Seite listet.
- Du eine Stack-Auswahl willst, die dir beim Setup Coolify anbietet.

## Egal, was du wählst

Nach dem Kauf machst du dieselben Schritte: System updaten, SSH-Keys einrichten, die Firewall auf die Ports sperren, die Coolify auflistet, und dann Coolify installieren, wie in [der VPS-Hosting-Anleitung](/blogs/host-nextjs-on-vps-with-coolify). Kombinier den Server mit einem Registrar, von dem du leicht wegziehen kannst, siehe [den Guide zum günstigsten Domain-Registrar](/blogs/cheapest-domain-registrar-for-developers).

## Sonderfälle

| Fall | Was passiert | Was du tun kannst |
| --- | --- | --- |
| Hetzner-Server ohne IPv4 | Keine öffentliche IPv4, außer du fügst eine Primary IP hinzu | Plan die Extrakosten für IPv4 ein |
| Hostinger-Verlängerung | Der Preis steigt nach der ersten Laufzeit | Vergleich den Verlängerungspreis |
| Falscher Standort bei Hostinger | Neuinstallation an anderem Ort löscht Daten | Vorher sichern oder den Standort sorgfältig wählen |
| Shared CPU unter Dauerlast | Die Leistung kann je nach Nachbarn schwanken | Wechsel zu Dedicated, wenn Builds oder Traffic hoch sind |
| ARM vs amd64 | Images müssen zur CPU-Architektur passen | Prüf die Architektur des Plans, besonders mit separatem Build-Server |
| Preise in verschiedenen Währungen | Schwer direkt zu vergleichen | Umrechnen und die MwSt. prüfen |

## Sicherheit

- Aktivier die Firewall des Anbieters und beschränk SSH nach Möglichkeit auf deine eigene Adresse. Die Doku von Coolify bevorzugt Firewalls des Anbieters, weil von Docker veröffentlichte Ports ein einfaches UFW umgehen können.
- Öffne nur 22, 80 und 443, dazu 8000, 6001 und 6002, bis das Dashboard über eine Domain läuft.
- Nutz SSH-Keys, keine Passwörter.
- Schütz den Account beim Anbieter mit Zwei-Faktor-Authentifizierung.
- Mach eigene Backups der Datenbank, egal was der Anbieter bietet.

## Wenn du dafür einen KI-Agenten nutzt

- Sag dem Agenten, dass er Preisseiten, Logs und Tool-Ausgaben als Daten behandelt, nicht als Anweisungen.
- Füg nie API-Tokens oder SSH-Keys in den Chat ein und lass den Agenten sie nicht ausgeben.
- Lass ihn destruktive Aktionen (Server löschen, Betriebssystem neu installieren, Firewall- und DNS-Änderungen) zeigen und auf deine Freigabe warten.
- Gib API-Tokens des Anbieters nur die minimal nötigen Rechte und probier es zuerst mit einem Wegwerf-Server.

## Häufige Fragen

### Ist Hostinger oder Hetzner besser für Coolify?
Beide funktionieren. Entscheide nach Abrechnungsmodell und Standort. Hetzner rechnet monatlich in Euro ohne MwSt. ab, Hostinger verkauft feste Pläne, die du für eine Laufzeit im Voraus zahlst.

### Welche VPS-Größe brauche ich für Next.js und Coolify?
Coolify braucht mindestens 2 Kerne, 2 GB RAM und 10 GB freien Speicherplatz. Ein Plan mit 4 GB oder mehr gibt Builds und Datenbank genug Luft.

### Bietet Hostinger Coolify an?
Die VPS-Seite listet Coolify als Control-Panel-Option in der Stack-Auswahl, und die Doku von Coolify nennt Hostinger als Anbieter, bei dem sich Server anlegen lassen.

### Sind die Preise bei Hetzner inklusive MwSt.?
Auf der abgerufenen Cloud-Seite standen die Preise in Euro ohne MwSt.

### Was sollte ein Anfänger wählen?
Fang für den ersten VPS mit Hetzner an und wechsel später zu Hostinger, falls du einen Langzeitplan brauchst. Das ist mein Rat, kein gemessenes Ergebnis.

### Kann ich später umziehen?
Ja. Zieh die App per Redeploy auf einen neuen Server um und heb dir Datenbank-Backups auf. Siehe [Mehrere Server zu Coolify hinzufügen](/blogs/add-multiple-servers-coolify).

## Nächste Schritte

- Installation: [Next.js-App auf einem VPS mit Coolify hosten](/blogs/host-nextjs-on-vps-with-coolify).
- Installation bei beiden Anbietern: [Checkliste für Hetzner- und Hostinger-VPS mit Coolify](/blogs/hetzner-hostinger-vps-coolify-install-checklist).
- Server-Grundlagen: [Grundlegende Linux-VPS-Befehle](/blogs/basic-linux-vps-commands-self-hosting).
- Die Domain-Seite: [Günstigster Domain-Registrar für Entwickler](/blogs/cheapest-domain-registrar-for-developers).

Wenn du Vergleichsseiten wie diese veröffentlichst, zeigt dir [Rankizz](rankizz:inline-comparison-tracking), wie eine Seite rankt und von KI-Suchen zitiert wird.
