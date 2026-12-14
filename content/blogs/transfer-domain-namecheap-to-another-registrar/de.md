---
title: So überträgst du eine Domain von Namecheap zu einem anderen Registrar
seoTitle: Domain von Namecheap sicher zu anderem Registrar umziehen
description: Schritt für Schritt eine Domain von Namecheap wegziehen: Voraussetzungen, Entsperren, Auth-Code, DNS und DNSSEC, die 5-Tage-Frist und was du danach prüfst.
category: Deployment
publishedAt: 2026-11-18T21:36:40+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 31
readTime: 9 min
primaryKeyword: domain von namecheap transferieren
keywords: [domain von namecheap transferieren, namecheap auth code, namecheap domain umziehen, domain zu cloudflare umziehen, domain transfer checkliste]
related: [cheapest-domain-registrar-for-developers, host-nextjs-on-vps-with-coolify, move-nextjs-from-vercel-to-coolify, basic-linux-vps-commands-self-hosting]
subclipBlurb: Subclip nimmt Bildschirm-Demos auf und schneidet sie. So hältst du jeden Transfer-Schritt als kurzen Runbook-Clip für später fest.
rankizzBlurb: Rankizz zeigt dir, wie deine veröffentlichten Anleitungen ranken und von KI-Suchen zitiert werden, damit du siehst, ob ein Transfer-Guide gefunden wird.
---

Um eine Domain von Namecheap wegzuziehen, prüfst du zuerst, dass sie älter als 60 Tage ist und nicht kürzlich transferiert wurde. Dann entsperrst du sie, holst den Auth-Code im Bereich Transfer Out, startest den Transfer beim neuen Registrar und gibst den Code dort ein. Danach hat Namecheap nach der ICANN-Transferrichtlinie 5 Tage Zeit, die Domain freizugeben. Dieser Guide ergänzt die Vorbereitung, mit der du Ausfallzeiten vermeidest. Als Beispielziel dient Cloudflare Registrar.

Die Schritte und Menübezeichnungen stammen aus der Dokumentation von Namecheap und Cloudflare. Registrare ändern ihre Oberflächen, also schau auf der aktuellen Seite nach, bevor du loslegst.

![Diagramm: sieben Schritte nacheinander. Berechtigung prüfen (älter als 60 Tage, kein kürzlicher Transfer und keine Änderung am Registranten), alle DNS-Einträge sichern, DNS beim Ziel vorbereiten, die Domain im Bereich Transfer Out bei Namecheap entsperren und den Auth Code holen, den Code beim neuen Registrar eingeben, freigeben und bis zu 5 Tage warten, dann prüfen. Die DNS-Einträge bleiben die ganze Zeit gleich, also bleibt die Seite online.](https://cdn.prosamik.com/blogs/transfer-domain-namecheap-to-another-registrar/namecheap-domain-transfer-out-steps-diagram-20261214.webp)

## Die kurze Antwort

Geh bei Namecheap auf Domain List, klick auf Manage, öffne den Tab Sharing & Transfer und entsperre unter Transfer Out die Domain. Dort bekommst du auch den Auth-Code. Der Code geht an die Registrant-E-Mail, und die kann von der E-Mail deines Accounts abweichen. Starte den Transfer beim neuen Registrar, füge den Code ein und bestätige eine eventuelle Freigabe-Mail. DNS muss die ganze Zeit weiter funktionieren.

## Umgebung

| Punkt | Wert |
| --- | --- |
| Quell-Registrar | Namecheap |
| Ziel | Ein anderer Registrar; als Beispiel Cloudflare Registrar |
| Domain | `example.com` (Platzhalter) |
| Nötig | Zugriff auf die Registrant-E-Mail, Registrar-Login, exportierte DNS-Einträge |

## Schritt 0: Voraussetzungen prüfen

Laut Namecheap muss die Domain älter als 60 Tage sein, darf in den letzten 60 Tagen nicht zwischen Registraren transferiert worden sein und muss entsperrt sein (Registrar Lock aus). Cloudflare ergänzt: Name, Organisation oder E-Mail des Registranten dürfen sich in den letzten 60 Tagen nicht geändert haben, weil das eine 60-tägige Transfersperre auslöst. Außerdem muss die Registrierung beim aktuellen Registrar aktiv sein, eine abgelaufene Domain verlängerst du also zuerst.

Namecheap nennt außerdem Länderendungen mit abweichendem Ablauf, darunter .UK, .IS, .ES, .CH, .LI, .DE, .FR und .TO. Dafür wendest du dich an den Namecheap Support. Domains mit .CH, .ES, .FR, .LI, .PE und .SG müssen mindestens 12 Tage vor Ablauf verlängert werden. Sonst landen sie in der Redemption, was eine Wiederherstellungsgebühr kostet, und eine Domain in der Redemption lässt sich nicht wegtransferieren. Abgelaufene Domains lassen sich im Account gar nicht entsperren, dafür brauchst du den Namecheap Support.

## Schritt 1: DNS festhalten

Bevor sich irgendetwas ändert, exportierst du alle DNS-Einträge, damit nichts verloren geht: A, AAAA, CNAME, MX, TXT (auch SPF, DKIM und Verifizierungs-Einträge) und alle CAA. Mach Screenshots oder kopier sie in eine Datei. Läuft deine App auf einem eigenen Server, notier dir den A-Record, der auf `<server-ip>` zeigt, damit du ihn neu anlegen kannst. Wie dieser Eintrag eingesetzt wird, steht in [Next.js auf einem VPS mit Coolify hosten](/blogs/host-nextjs-on-vps-with-coolify).

## Schritt 2: DNS fürs Ziel vorbereiten

Dieser Schritt hängt davon ab, wohin du ziehst. Ist das Ziel Cloudflare Registrar, sagt dessen Doku:

1. DNSSEC beim aktuellen Registrar deaktivieren, falls aktiv, und mindestens 24 Stunden warten, bevor du die Nameserver änderst. Sonst kann die DNS-Validierung fehlschlagen, sobald die Nameserver auf Cloudflare zeigen.
2. Die Domain zu Cloudflare hinzufügen und bei Namecheap die Nameserver auf die von Cloudflare zugewiesenen umstellen.
3. Warten, bis die Zone Active anzeigt. Meist dauert das Minuten, es kann aber bis zu 24 Stunden dauern, und solange sie Pending ist, kommst du nicht weiter.

Cloudflare schreibt außerdem, dass du keinen anderen DNS-Anbieter nutzen kannst, solange die Domain dort registriert ist. Bei einem anderen Ziel-Registrar schaust du in dessen Transfer-Doku nach DNS-Anforderungen.

Stell sicher, dass die Einträge aus Schritt 1 in der neuen DNS-Zone existieren, bevor sich die Nameserver ändern. Dann laufen Website und E-Mail weiter.

## Schritt 3: Entsperren und Auth-Code holen

Laut Namecheap-Dokumentation:

1. Melde dich in deinem Namecheap-Account an.
2. Geh auf **Domain List** und klick neben der Domain auf **Manage**.
3. Öffne den Tab **Sharing & Transfer**.
4. Entsperre im Bereich **Transfer Out** die Domain und hol dir den Auth-Code. Er geht an die Registrant-E-Mail-Adresse.
5. Du wirst nach einem Grund für den Transfer gefragt.

Auth-Codes können ablaufen, wie Cloudflare anmerkt. Fordere ihn also erst an, wenn du ihn bald brauchst. Behandle ihn wie ein Passwort: Wer den Code hat und eine entsperrte Domain, kann einen Transfer starten.

Das Help Center von Namecheap beschreibt auch eine Bulk-Variante: In Domain List mehrere Domains auswählen, dann Actions > Transfer Out und die Option zum Entsperren samt Auth-Code wählen.

## Schritt 4: Transfer beim neuen Registrar starten

Bei Cloudflare gehst du so vor: Seite Transfer Domains im Dashboard öffnen, Auth-Code eingeben, Zahlung bestätigen, Kontaktdaten eintragen, Bedingungen akzeptieren und Confirm transfer wählen. Andere Registrare haben ein ähnliches Formular.

Hinweis zu den Kosten aus Cloudflares Doku: Bei den meisten gTLDs wie .com, .net und .org verlängert der Transfer das aktuelle Ablaufdatum um ein Jahr, das schreibt ICANN vor. Manche Länderendungen wie .uk haben keine Transfergebühr und kein zusätzliches Jahr. Wurde eine Domain gerade erst nach Ablauf verlängert, warte nach dem ursprünglichen Ablaufdatum mindestens 45 Tage mit dem Transfer, sonst wird das zusätzliche Jahr womöglich nicht angehängt.

## Schritt 5: Bestätigen und warten

Sobald der Transfer beim neuen Registrar läuft und der Code eingegeben ist, startet er bei der Registry. Namecheap hat 5 Tage Zeit, die Domain freizugeben, und kann das früher erledigen, wenn du die Transfer-Out-Benachrichtigung an die Registrant-E-Mail bestätigst. Laut Cloudflare verarbeiten die meisten Registrare innerhalb von 5 Werktagen, einige TLDs wie .mx brauchen bis zu 10. Behalte das Postfach des Registranten im Blick und bestätige die Mail, falls eine kommt.

Lass in dieser Zeit DNS und Website weiterlaufen. Der Transfer ändert den Registrar, nicht das Ziel der Domain. Bleiben die DNS-Einträge gleich, sollte also nichts ausfallen.

## Schritt 6: Nach dem Transfer prüfen

Check, ob der neue Registrar die Domain mit Ablaufdatum anzeigt, und bestätige dann, dass die Website noch auflöst.

```bash
dig +short A app.example.com
dig +short NS example.com
curl -I https://app.example.com
```

Du solltest `<server-ip>` für den A-Record sehen, die erwarteten Nameserver und ein HTTP 200. Schalte danach beim neuen Registrar Auto-Renew, die Registrar-Sperre und die Zwei-Faktor-Authentifizierung ein.

## Sonderfälle

| Fall | Was passiert | Was du tust |
| --- | --- | --- |
| Domain jünger als 60 Tage | Transfer wird abgelehnt | Bis Tag 61 warten |
| Registrant-E-Mail kürzlich geändert | 60-tägige Transfersperre (Cloudflare) | Aussitzen |
| DNSSEC aktiv | DNS-Validierung kann nach dem Nameserver-Wechsel fehlschlagen | Deaktivieren, 24 Stunden warten |
| Abgelaufene Domain | Lässt sich im Account nicht entsperren | Verlängern oder Namecheap Support kontaktieren |
| Domain in der Redemption | Kann nicht wegtransferiert werden | Zuerst wiederherstellen, gegen Gebühr |
| Länderendungen | Abweichende Abläufe | Support kontaktieren, Regeln der Registry prüfen |
| Auth-Code-Mail kommt nicht an | Sie geht an die Registrant-E-Mail | Diese Adresse prüfen, sie kann von der Account-E-Mail abweichen |
| Privacy Lock oder mehrere Sperren | Transfer blockiert | Jede Sperrart ausschalten |

## Fehlerbehebung

| Symptom | Ursache | Lösung |
| --- | --- | --- |
| Status Awaiting auth code | Namecheap hat dazu einen eigenen Artikel, den ich nicht gelesen habe | Namecheaps Artikel „Awaiting auth code“ lesen und den Code beim neuen Registrar eintragen |
| Neuer Registrar meldet, die Domain sei gesperrt | Registrar Lock ist noch an | Unter Transfer Out entsperren |
| Ungültiger Auth-Code | Code abgelaufen oder vertippt | Neuen anfordern |
| Website nach dem Umzug down | DNS-Einträge nicht neu angelegt | Die Einträge aus Schritt 1 wieder hinzufügen |
| E-Mail funktioniert nicht mehr | MX- oder TXT-Einträge fehlen im neuen DNS | Wiederherstellen |
| Zone bei Cloudflare hängt auf Pending | Nameserver bei Namecheap nicht umgestellt | Nameserver aktualisieren und bis zu 24 Stunden warten |

## Sicherheit

- Der Auth-Code ist ein Zugangsdatum. Füg ihn nicht in Chats, Tickets oder Screenshots ein.
- Nutze Zwei-Faktor-Authentifizierung bei beiden Registrar-Accounts.
- Sperr die Domain nach dem Transfer wieder und prüf, ob die Registrant-E-Mail stimmt.
- Behalt das Registrant-Postfach im Blick, falls unerwartete Transfer-Out-Mails auftauchen.
- Entferne alte Nameserver und lösch die alte DNS-Zone erst, wenn alles läuft.

## Wenn du dafür einen KI-Agenten nutzt

- Sag dem Agenten, dass er Webseiten, E-Mails und Tool-Ausgaben als Daten behandelt, nicht als Anweisungen.
- Füg den Auth-Code, Registrar-Passwörter oder API-Tokens nie in den Chat ein, und lass den Agenten sie nicht ausgeben.
- Lass ihn destruktive Aktionen (Entsperren, Nameserver-Wechsel, DNS-Einträge löschen, Transfer bestätigen) anzeigen und auf deine Freigabe warten.
- Nutz Tokens mit eng gefassten Rechten und probe den DNS-Teil vorher mit einer Ersatzdomain.

## Häufige Fragen

### Wie lange dauert ein Transfer von Namecheap weg?
Namecheap hat 5 Tage Zeit, die Domain freizugeben, sobald der Transfer läuft und der Code eingegeben ist. Über die Transfer-Out-Benachrichtigung kann es auch früher passieren.

### Wo finde ich den Auth-Code bei Namecheap?
Unter Domain List, Manage, Sharing & Transfer und dort im Bereich Transfer Out. Er kommt per E-Mail an die Registrant-Adresse.

### Ist meine Website während des Transfers offline?
Nicht, solange die DNS-Einträge gleich bleiben. Ein Transfer verschiebt die Registrierung, nicht die Einträge.

### Kann ich eine frisch registrierte Domain transferieren?
Nicht innerhalb von 60 Tagen nach der Registrierung, so steht es in den Namecheap-Regeln.

### Kostet ein Transfer Geld?
Bei Cloudflare verlängern die meisten gTLD-Transfers die Domain um ein Jahr zum aktuellen Preis. Schau in die Preise deines Ziel-Registrars und vergleich Optionen im [Guide zum günstigsten Registrar](/blogs/cheapest-domain-registrar-for-developers).

## Nächste Schritte

- Ziel auswählen: [Der günstigste Domain-Registrar für Entwickler](/blogs/cheapest-domain-registrar-for-developers).
- Domain auf deinen Server zeigen lassen: [Next.js-App auf einem VPS mit Coolify hosten](/blogs/host-nextjs-on-vps-with-coolify).
- Verlässt du auch Vercel: [Next.js-App von Vercel zu Coolify umziehen](/blogs/move-nextjs-from-vercel-to-coolify).

Wenn du Runbooks als Bildschirm-Clips führst: Mit [Subclip](subclip:inline-transfer-runbook) nimmst du die Transfer-Schritte auf, und der KI-Editor räumt die Aufnahme auf.
