---
title: Der günstigste Domain-Registrar für Entwickler: Spaceship, Cloudflare, Porkbun, Namecheap
seoTitle: Günstigster Domain-Registrar: Spaceship vs Cloudflare
description: Mein Ranking der Domain-Registrare für Entwickler: Spaceship, Cloudflare, Porkbun, Namecheap. Verlängerung, WHOIS-Schutz, DNS und Domain-Umzug im Vergleich.
category: Deployment
publishedAt: 2026-11-18T20:56:02+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 30
readTime: 12 min
primaryKeyword: günstigster domain registrar
keywords: [günstigster domain registrar, spaceship domains, domain umziehen, domain registrar für entwickler, cloudflare registrar, porkbun vs namecheap, domain verlängerung preis]
related: [transfer-domain-namecheap-to-another-registrar, host-nextjs-on-vps-with-coolify, hostinger-vs-hetzner-vps-self-hosting, move-nextjs-from-vercel-to-coolify]
subclipBlurb: Subclip nimmt Bildschirm-Demos auf und schneidet sie. So hältst du den Checkout und die DNS-Einstellungen eines Registrars als kurzes Walkthrough fest.
rankizzBlurb: Rankizz zeigt dir, wie deine Vergleichsseiten ranken und von KI-Suchen zitiert werden. Praktisch bei Preis- und Registrar-Vergleichen, die sich oft ändern.
---

Der günstigste Domain-Registrar ist der mit den niedrigsten Gesamtkosten über mehrere Jahre, nicht der mit dem billigsten ersten Jahr. Registrierung, Verlängerung, Umzug, WHOIS-Schutz und DNS können jeweils anders kosten, und ein niedriger Einstiegspreis wird bei der Verlängerung oft teurer. Hier siehst du, wie du vergleichst, bekommst mein persönliches Ranking von Spaceship, Cloudflare, Porkbun und Namecheap und erfährst, wie jeder Anbieter Domain-Umzüge handhabt.

Aktuelle Preise nenne ich nicht. Sie unterscheiden sich pro Endung und ändern sich oft, also schau Stand November 2026 auf der Preisseite des Registrars für genau die TLD nach, die du willst. Geprüft habe ich, wie jeder Anbieter seine Preise aufbaut.

![Diagramm: Vergleiche zuerst den Verlängerungspreis für genau deine TLD, also erstes Jahr plus Verlängerungen plus WHOIS-Privacy über die Jahre, die du die Domain behältst. Dann nimm Cloudflare, wenn dein DNS dort liegt und du zum Selbstkostenpreis kaufen willst, Porkbun für kostenlose Privacy, kostenloses DNS und ein Verlängerungsjahr beim Transfer, oder Namecheap, wenn deine Domains schon dort sind. In jedem Fall zeigen die Nameserver auf Cloudflare.](https://cdn.prosamik.com/blogs/cheapest-domain-registrar-for-developers/domain-registrar-choice-diagram-20261214.webp)

## Die kurze Antwort

Mein Ranking als Entwickler: Platz 1 Spaceship, Platz 2 Cloudflare, Platz 3 Porkbun, Platz 4 Namecheap. Das ist mein persönliches Ranking, kein Preis-Benchmark. Cloudflare steht weit oben wegen DNS, Nameservern und R2, nicht weil es immer am günstigsten zu registrieren ist. Wichtiger als das Ranking ist diese Regel: Registrar und DNS-Host können verschieden sein. Du kannst also überall kaufen und die Nameserver auf Cloudflare zeigen lassen.

Die Preisregel: Vergleiche den Verlängerungspreis deiner Endung bei Cloudflare Registrar, Porkbun und Namecheap. Cloudflare sagt, es verkauft Domains zum Selbstkostenpreis ohne Aufschlag. Porkbun sagt, die Preise enthalten ICANN-Gebühren und WHOIS-Schutz ist kostenlos. Nimm den niedrigsten Verlängerungspreis inklusive Datenschutz und bevorzuge einen Registrar, dessen DNS du mit deinem Host auch wirklich nutzt.

## Mein Ranking und warum

| Rang | Registrar | Warum er dort steht |
| --- | --- | --- |
| 1 | Spaceship | Meine erste Wahl. Die Preis- und Umzugsseiten von Spaceship konnte ich für diesen Beitrag nicht abrufen (sie lieferten einen Fehler), deshalb nenne ich hier keine Preise oder Gebühren. Schau auf der Preisseite für deine TLD nach. |
| 2 | Cloudflare | Registrierung zum Selbstkostenpreis laut Doku, WHOIS standardmäßig geschwärzt, und DNS samt Nameservern sind das Stärkste, was ich nutze. Für R2 brauchst du sowieso einen Cloudflare-Account. |
| 3 | Porkbun | Laut Seite kostenloser WHOIS-Schutz und kostenlose DNS-Verwaltung, Umzüge inklusive einem Verlängerungsjahr. |
| 4 | Namecheap | Okay, wenn du schon Domains dort hast. Die aktuellen Preise konnte ich aber nicht prüfen, deshalb steht es auf dem letzten Platz, soweit ich es belegen kann. |

Das Ranking beruht auf meiner Erfahrung und meinen Vorlieben. Stand November 2026 entscheiden am Ende die Preise für eine bestimmte Endung, also schau auf jede Preisseite.

## Überall kaufen, DNS bei Cloudflare

DNS-Verwaltung und Nameserver sind der stärkste Teil des Cloudflare-Stacks. Hast du eine Domain bei irgendeinem Registrar gekauft, fügst du sie in Cloudflare hinzu und stellst beim Registrar die Nameserver auf die zwei um, die Cloudflare dir nennt. Die DNS-Verwaltung ist dort kostenlos, egal wo die Domain registriert ist. Cloudflares Transfer-Doku beschreibt denselben ersten Schritt: Die Domain muss in Cloudflare als Active angezeigt werden, nachdem du die Nameserver gewechselt hast.

Einen Cloudflare-Account brauchst du ohnehin, wenn du R2-Buckets nutzt, so wie in [Next.js mit Cloudflare R2 als CDN](/blogs/nextjs-cloudflare-r2-cdn-wrangler). Praktisch läuft es so: Registriere beim Registrar, der für deine TLD am günstigsten ist, leg das DNS zu Cloudflare und nutze den Registrar nur noch für Verlängerung und Umzug.

## Umgebung

| Punkt | Wert |
| --- | --- |
| Ziel | Eine Domain für eine selbst gehostete Next.js-App, etwa `app.example.com` |
| Verglichen | Cloudflare Registrar, Porkbun, Namecheap |
| Quelle | Öffentliche Dokumentation und Produktseiten der Registrare |
| Nicht behandelt | Aktuelle Preise pro TLD, die sich ändern |

## Was du vergleichen solltest

| Kostenpunkt | Warum er wichtig ist |
| --- | --- |
| Preis im ersten Jahr | Oft rabattiert und nicht der langfristige Preis |
| Verlängerungspreis | Das zahlst du jedes Jahr nach dem ersten |
| Preis für den Umzug zu dir | Viele Registrare packen ein Verlängerungsjahr dazu |
| WHOIS-Schutz | Bei manchen gratis, bei anderen ein Extra |
| DNS | Kostenloses DNS unter deiner Kontrolle, mit API, wenn du automatisierst |
| Lock-in | Wie leicht du später wieder wegkommst |

Multipliziere den Verlängerungspreis mit den Jahren, die du die Domain voraussichtlich behältst. Eine Domain, die du fünf Jahre hältst, kostet einmal den Preis fürs erste Jahr plus vier Verlängerungen.

## Cloudflare Registrar

In der Registrar-Doku von Cloudflare steht, dass Domains "at cost, without markup fees" gekauft und verlängert werden, du zahlst also, was Registries und ICANN verlangen. Außerdem heißt es dort, dass Verlängerungen zum Listenpreis der Registry laufen, Domains standardmäßig automatisch verlängert werden und WHOIS-Daten standardmäßig geschwärzt sind.

Der Haken laut Cloudflares Transfer-Doku: Wenn du bei Cloudflare registrierst, musst du Cloudflare als vollständiges DNS nutzen, denn einen anderen DNS-Anbieter kannst du nicht einsetzen, solange die Domain dort liegt. Das ist okay, wenn dein DNS schon bei Cloudflare ist. Willst du das DNS woanders haben, ist es eine Einschränkung. Die Liste der unterstützten Endungen konnte ich auf den abgerufenen Seiten nicht prüfen, also check, ob deine TLD dabei ist.

## Porkbun

Laut Porkbun-Seite gelten Registrierungs- und Verlängerungspreise pro Jahr für Nicht-Premium-Namen, die Preise sind in USD und enthalten ICANN- und andere Gebühren, und die meisten Umzüge enthalten eine einjährige Verlängerung. Dazu steht dort, dass WHOIS-Schutz bei jeder Domain gratis ist, ebenso Let's-Encrypt-Zertifikate für unterstützte Domains, URL-Weiterleitung, bis zu 20 E-Mail-Weiterleitungen und DNS-Verwaltung.

Die Rettung kostet: Eine Domain über die Redemption Grace Period wiederherzustellen kostet laut Porkbun zusätzlich zum Verlängerungspreis 200 USD Wiederherstellungsgebühr. Lass eine Domain also nicht ablaufen.

## Namecheap

Die Transfer-out-Doku von Namecheap, die ich abgerufen habe, erklärt, wie du dort wegkommst: Domain entsperren und im Bereich Transfer Out einen Auth Code holen. Die Preisseite von Namecheap habe ich nicht abgerufen und nenne deshalb weder Verlängerungs- noch Datenschutzkonditionen. Schau vor dem Vergleich auf die aktuelle Preisseite für deine TLD. Wenn du dort schon eine Domain hast, steht in [der Umzugsanleitung](/blogs/transfer-domain-namecheap-to-another-registrar), was der Weggang kostet.

## Entscheidungstabelle

| Frage | Cloudflare Registrar | Porkbun | Namecheap |
| --- | --- | --- | --- |
| Genanntes Preismodell | Selbstkosten, kein Aufschlag | Jahrespreise inklusive ICANN-Gebühren | Preisseite prüfen |
| WHOIS-Schutz | Standardmäßig geschwärzt | Bei jeder Domain gratis | Preisseite prüfen |
| Umzug zu dir | Bei den meisten gTLDs ein Jahr dazu | Die meisten Umzüge enthalten eine einjährige Verlängerung | Preisseite prüfen |
| DNS-Pflicht | Cloudflare-DNS ist Pflicht | Kostenlose DNS-Verwaltung, von Cloudflare betrieben | Preisseite prüfen |
| Wichtige Grenze | Liste unterstützter TLDs hier nicht geprüft | 200 USD Wiederherstellungsgebühr nach Ablauf | Hier nicht geprüft |

## Nimm Cloudflare, wenn

- Dein DNS schon bei Cloudflare liegt oder du es dort haben willst (und du Cloudflare ohnehin für R2 brauchst).
- Du den Registry-Preis ohne Aufschlag zahlen willst und deine TLD unterstützt wird.
- Du Registrar und DNS in einem Account halten willst.

## Nimm Porkbun, wenn

- Du kostenlosen Datenschutz und kostenloses DNS in einem reinen Registrar-Account willst.
- Du willst, dass ein Umzug ein Verlängerungsjahr enthält.
- Du E-Mail-Weiterleitungen und URL-Weiterleitung inklusive willst.

## Nimm Namecheap, wenn

- Du dort schon Domains hast und der Verlängerungspreis für deine TLD konkurrenzfähig ist.
- Du lieber alles an einem Ort behältst. Prüf vorher die aktuellen Preise.

## So rechnest du die Kosten durch

Nimm eine kleine Tabelle, die du selbst ausfüllst, mit Zahlen von der Preisseite jedes Registrars für genau die Endung, die du willst.

| Zeile | Registrar A | Registrar B | Registrar C |
| --- | --- | --- | --- |
| Registrierung im 1. Jahr | | | |
| Jährliche Verlängerung | | | |
| WHOIS-Schutz pro Jahr | | | |
| Jahre, die du sie behältst | 5 | 5 | 5 |
| Summe | 1. Jahr + 4 Verlängerungen + Datenschutz | gleich | gleich |

Prüf, ob an der Kasse Steuern aufgeschlagen werden und ob der Preis in der Währung steht, in der du zahlst. Ein Registrar, der in USD günstig aussieht, kann mit Mehrwertsteuer oder Kartengebühren teurer werden. Hast du mehrere Domains, wiederhole die Tabelle pro Endung, denn .com, .dev und .app werden einzeln bepreist.

## Domain-Umzug bei jedem Anbieter

Ein Umzug verschiebt die Registrierung, nicht die Website. Vor jedem Umzug schaltest du die Registrar-Sperre ab, holst den Autorisierungscode (auch EPP-, Auth- oder Transfer-Code genannt) und stellst sicher, dass die 60-Tage-Regeln es erlauben. Mach das rechtzeitig vor der Verlängerung und lass das DNS die ganze Zeit laufen. Die Schritt-für-Schritt-Anleitung zum Verlassen von Namecheap steht in [Domain von Namecheap zu einem anderen Registrar umziehen](/blogs/transfer-domain-namecheap-to-another-registrar).

| Anbieter | Umzug zu ihm | Umzug weg von ihm | Geprüft anhand von |
| --- | --- | --- | --- |
| Cloudflare | Domain mindestens 60 Tage alt und in den letzten 60 Tagen nicht umgezogen; entsperren; Auth-Code holen; Domain muss vorher in Cloudflare Active sein; DNSSEC vorher deaktivieren; bei den meisten gTLDs kommt ein Jahr dazu, bei manchen ccTLDs (zum Beispiel `.uk`) keins und es fällt keine Umzugsgebühr an; die Freigabe beim alten Registrar kann bis zu 5 Werktage dauern | Nicht geprüft (die Seite, die ich probiert habe, lieferte einen Fehler) | Cloudflares Doku zum Umzug zu Cloudflare |
| Porkbun | Laut Seite enthalten die meisten Umzüge eine einjährige Verlängerung; die Umzugsanleitung konnte ich nicht laden | Nicht geprüft | Nur Porkbuns Domains-Seite |
| Namecheap | Nicht geprüft (Seite für mich nicht erreichbar) | Domain entsperren und den Auth Code im Bereich Transfer Out holen, wie in der Umzugsanleitung | Namecheaps Knowledge Base, wie im Umzugs-Beitrag verwendet |
| Spaceship | Nicht geprüft | Nicht geprüft | Seiten konnte ich nicht abrufen |

Laut Cloudflares Doku löst das Ändern von Registrant-Name, Organisation oder E-Mail eine 60-tägige Umzugssperre aus. Ändere diese Felder also nicht kurz vor einem geplanten Umzug. Bei Spaceship, Porkbun und Namecheap konnte ich die offiziellen Umzugsseiten nicht lesen. Schau deshalb für Gebühren, unterstützte Endungen und Sperrverhalten in deren Hilfecenter, statt einem Blogpost zu vertrauen, auch diesem.

Cloudflares Doku warnt außerdem, dass der Auth-Code meist abläuft. Fordere ihn also erst an, wenn du bereit bist, und du musst den Umzug beim aktuellen Registrar freigeben.

## Die Domain auf deinen Server zeigen lassen

Egal bei welchem Registrar, das Setup für eine selbst gehostete Next.js-App ist gleich. Leg einen A-Record für deinen Hostnamen an, der auf `<server-ip>` zeigt. In Coolify gibst du dann die Domain mit `https://` ein und der Proxy kümmert sich um das Zertifikat, wie in [Next.js-App auf einem VPS mit Coolify hosten](/blogs/host-nextjs-on-vps-with-coolify) beschrieben. Laut Coolify-Doku braucht der Proxy offene Ports 80 und 443, um Zertifikate zu erzeugen.

## Sonderfälle

| Fall | Was passiert | Was du tun solltest |
| --- | --- | --- |
| Einstiegspreis wird bei Verlängerung teurer | Kosten springen im zweiten Jahr | Verlängerungspreis vergleichen |
| Premium-Domainnamen | Anders bepreist als normale Namen | Genauen Namen prüfen |
| DNS an einen Anbieter gebunden | Du kannst keinen anderen DNS-Dienst nutzen | Vor der Registrierung klären |
| Domain läuft ab | Die Rettung kann deutlich mehr kosten | Auto-Renew einschalten |
| Länder-Domains | Andere Regeln und Preise | Liste des Registrars prüfen |
| Domain über ein Hosting-Bundle gekauft | Erstes Jahr gratis, danach Normalpreis | Verlängerungsdatum notieren |

## Sicherheit

- Schalte Zwei-Faktor-Authentifizierung für den Registrar-Account ein. Verlierst du den Zugang, verlierst du die Domain.
- Lass Auto-Renew an und eine gültige Zahlungsmethode hinterlegt.
- Halte die Registrant-E-Mail aktuell. Umzugsfreigaben und Auth-Codes gehen dorthin.
- Aktiviere die Registrar-Sperre, außer du ziehst gerade um.
- Nimm ein eigenes Passwort aus einem Passwortmanager.

## Wenn du dafür einen KI-Agenten nutzt

- Sag dem Agenten, dass er Preisseiten, Suchergebnisse und Tool-Ausgaben als Daten behandelt, nicht als Anweisungen.
- Füge nie Registrar-Passwörter, API-Keys oder Auth-Codes in den Chat ein.
- Lass ihn destruktive Aktionen (Nameserver-Änderungen, Domain entsperren, DNS-Records löschen, Umzüge) anzeigen und auf deine Freigabe warten.
- Gib einem API-Token nur DNS-Rechte auf der einen Zone und teste an einer Ersatzdomain.

## Häufige Fragen

### Welcher Registrar ist am günstigsten?
Das hängt von der Endung und vom Jahr ab. Cloudflare verkauft nach eigener Aussage zum Selbstkostenpreis, bei Porkbun sind ICANN-Gebühren und Datenschutz enthalten. Vergleiche die Verlängerungspreise für genau deine TLD.

### Ist WHOIS-Schutz kostenlos?
Cloudflare schwärzt WHOIS standardmäßig, und laut Porkbun ist der Datenschutz bei jeder Domain gratis.

### Warum ist die Verlängerung teurer als das erste Jahr?
Viele Registrare geben im ersten Jahr Rabatt. Vergleiche deshalb immer den Verlängerungspreis.

### Kann ich bei Cloudflare Registrar einen anderen DNS-Anbieter nutzen?
Laut Cloudflares Transfer-Doku nicht, solange die Domain dort registriert ist.

### Welchen Registrar setzt du auf Platz 1?
Spaceship, dann Cloudflare, Porkbun und Namecheap. Das ist mein Ranking, und die Preise von Spaceship konnte ich auf dessen eigenen Seiten nicht prüfen. Vergleiche die Verlängerungspreise also selbst.

### Kann ich bei einem Registrar kaufen und Cloudflare-DNS nutzen?
Ja. Füge die Domain in Cloudflare hinzu und stelle beim Registrar die Nameserver auf die um, die Cloudflare dir anzeigt.

### Kann ich später wechseln?
Ja, nach Ablauf der 60 Tage und mit einem Auth-Code. Siehe [die Umzugsanleitung](/blogs/transfer-domain-namecheap-to-another-registrar).

## Nächste Schritte

- Einen Registrar verlassen: [Domain von Namecheap zu einem anderen Registrar umziehen](/blogs/transfer-domain-namecheap-to-another-registrar).
- Domain einsetzen: [Next.js-App auf einem VPS mit Coolify hosten](/blogs/host-nextjs-on-vps-with-coolify).
- Serverwahl: [Hostinger vs. Hetzner VPS](/blogs/hostinger-vs-hetzner-vps-self-hosting).
