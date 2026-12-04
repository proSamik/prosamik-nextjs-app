---
title: Cloudflare Containers vs. AWS Lambda fürs Video-Rendering: Kosten, Egress, Cold Starts
seoTitle: Cloudflare Containers vs. AWS Lambda: Kosten im Vergleich
description: Cloudflare Containers vs. AWS Lambda fürs Video-Rendering: Listenpreise, R2 ohne Egress, gemessene Cold Starts, Instanzgrößen und wann Lambda gewinnt.
category: Deployment
publishedAt: 2026-12-01T06:29:56+05:30
updatedAt: 2026-12-01T06:29:56+05:30
order: 131
readTime: 14 min
primaryKeyword: cloudflare containers vs aws lambda
keywords: [cloudflare containers vs aws lambda, kosten video rendering, remotion lambda kosten, r2 ohne egress, s3 egress kosten video, cloudflare containers preise, lambda cold start video rendern, container egress cloudflare, remotion lambda alternative]
related: [remotion-hyperframes-cloudflare-containers, self-healing-parallel-video-chunk-rendering, nextjs-cloudflare-r2-cdn-wrangler, hostinger-vs-hetzner-vps-self-hosting]
subclipBlurb: Subclip ist ein Desktop-Videoeditor, dessen lange Projekte in der Cloud rendern können. Dieser Vergleich erklärt, warum ich das auf Cloudflare laufen lasse.
rankizzBlurb: Rankizz trackt, wie Vergleichsseiten wie diese bei Google ranken und von KI-Suchen zitiert werden, mit Web-App, REST-API und MCP-Server.
---

Beim Rendern von Video aus Code kosten Cloudflare Containers und AWS Lambda beim Compute ungefähr gleich viel. Der Unterschied steckt in allem drumherum. R2 verlangt keine Egress-Gebühr, deshalb gewinnt Cloudflare klar, sobald Nutzer das Ergebnis herunterladen. Lambda startet schneller, kostet im Leerlauf nichts und wird von Remotion gepflegt. Es gewinnt also bei kurzen Renders in Schüben und für Teams, die einen unterstützten Weg wollen.

Der Vergleich ist für dich, wenn du Remotion- oder HyperFrames-Videos in der Cloud renderst und entscheiden musst, wo. Er basiert auf einem echten Projekt: Ich habe die Cloudflare-Seite für den Cloud-Renderer meines Desktop-Videoeditors Subclip gebaut und das Design als öffentliches Repo veröffentlicht: [render-remotion-hyperframes-cloudflare](https://github.com/proSamik/render-remotion-hyperframes-cloudflare) auf GitHub, mit Code, Setup-Schritten und den Testzahlen, die ich unten verwende. Die Cloudflare-Zahlen sind gemessen. **Auf AWS habe ich nichts laufen lassen**, jede AWS-Zahl ist also eine Schätzung aus öffentlichen Listenpreisen und Remotions eigenen veröffentlichten Beispielen.

Die Preise sind öffentliche Listenpreise mit Stand Dezember 2026, gelesen auf den Preisseiten der Anbieter Ende November 2026. Sie ändern sich, prüf die Seiten also, bevor du dich festlegst.

![Diagramm: Zwei Zeilen zeigen, wohin das Geld fließt. Obere Zeile, Cloudflare: Ein Container wird für CPU bei aktiver Nutzung und für Speicher und Disk während der Laufzeit abgerechnet. Seine Uploads zu R2 zählen als Container-Egress, abgerechnet nach 1 TB im Monat. R2 berechnet Storage und Requests, der Download des Nutzers von R2 ist kostenlos. Untere Zeile, AWS: Lambda wird in GB-Sekunden während der Laufzeit abgerechnet, das Senden an S3 in derselben Region ist kostenlos, S3 berechnet Storage und Requests, und der Download des Nutzers von S3 kostet $0.09 pro GB, rot dargestellt.](https://cdn.prosamik.com/blogs/cloudflare-containers-vs-aws-lambda-video-rendering/cost-flow-20261201.svg)

## Die kurze Antwort

1. **Beim Compute ist es ungefähr ein Unentschieden.** Mein Testprojekt mit 1:44:00 hat auf Cloudflare gemessene $2.23 gekostet. Derselbe Job auf Lambda kommt geschätzt auf $1.47 bis $2.50 Compute plus S3.
2. **Bei großen Dateien entscheidet der Egress.** Ein Download eines 8-GB-Endvideos kostet etwa $0.70 von S3 und $0 von R2. Zehn Downloads: etwa $7 gegen $0.
3. **Lambda startet schneller.** Etwa eine Sekunde pro Funktion. Cloudflare brauchte etwa 3 s, wenn das Image am Standort gecacht war, und 1 bis 2 Minuten, wenn es das Image erst ziehen musste.
4. **Cloudflare hat zwei versteckte Kosten:** Container-Egress ab 1 TB im Monat und warme Instanzen im Leerlauf, die Speicher und Disk abrechnen.
5. **Nimm Lambda** für den von Remotion gepflegten Weg, Webhooks und kurze Renders in Schüben. **Nimm Cloudflare** für HyperFrames oder gemischte Renders, große Downloads, Renders mit mehr als 15 Minuten pro Teil oder wenn du ohnehin auf Cloudflare sitzt.

Die eine Formel, die du dir merken solltest, für eine Cloudflare-Instanz `standard-4`:

```text
// cost per render on Cloudflare standard-4 (list prices, beyond the monthly included amounts)
cost = cpuSeconds x $0.000020 + instanceSeconds x $0.0000314 + R2 + container egress
```

## Was ich verglichen habe

| Punkt | Wert |
| --- | --- |
| Workload | Remotion- und HyperFrames-Video, 1080p30 H.264, in Chunks aufgeteilt |
| Cloudflare | Containers auf Workers Paid, `standard-4`, Durable Objects, R2 |
| AWS | Lambda arm64 mit 2048 MB in us-east-1, S3, so wie Remotion Lambda es nutzen würde |
| Gemessen | Nur Cloudflare, November 2026 |
| Geschätzt | AWS, aus Listenpreisen und der gemessenen CPU-Zeit derselben Jobs |
| Preise | Öffentliche Listenpreise, Stand Dezember 2026 |

## Öffentliche Listenpreise im Vergleich

| Posten | Cloudflare | AWS |
| --- | --- | --- |
| Compute | $0.000020 pro vCPU-Sekunde **aktiver** CPU | Lambda arm64 $0.0000133334 pro GB-Sekunde (x86 $0.0000166667), abgerechnet für den ganzen Lauf |
| Speicher | $0.0000025 pro GiB-Sekunde, bereitgestellte Größe, solange die Instanz läuft | Im GB-Sekunden-Preis enthalten |
| Disk | $0.00000007 pro GB-Sekunde, bereitgestellt, solange die Instanz läuft | Ephemeral `/tmp` bis 10 GB, kleiner Aufpreis über 512 MB |
| Requests | Workers- und Durable-Object-Requests, Bruchteile eines Cents pro Render | $0.20 pro Million Lambda-Requests |
| Inklusive pro Monat | 375 vCPU-Minuten, 25 GiB-Stunden, 200 GB-Stunden Disk | Free Tier mit 400,000 GB-Sekunden und 1 Million Requests |
| Plattform-Minimum | Workers Paid, $5 im Monat | Keins |
| Objektspeicher | R2 $0.015 pro GB-Monat | S3 Standard $0.023 pro GB-Monat |
| Download für Nutzer | **R2: keine Egress-Gebühr** | S3: $0.09 pro GB nach den ersten 100 GB im Monat |
| Compute zu Storage | Container-Egress: $0.025 pro GB in Nordamerika und Europa nach 1 TB im Monat | Lambda zu S3 in derselben Region: kostenlos |

Zwei Dinge in dieser Tabelle überraschen viele.

**Cloudflare rechnet Speicher und Disk nach Laufzeit ab, die CPU nach Nutzung.** Eine `standard-4` kostet $0.0000314 pro Sekunde für Speicher und Disk, egal ob sie rendert oder wartet, dazu bis zu $0.00008 pro Sekunde, wenn alle 4 vCPU ausgelastet sind. Wer früher fertig ist, zahlt also weniger, selbst bei etwas mehr CPU.

**Lambda rechnet die ganze Funktion für den ganzen Lauf ab.** Mit 2048 MB bekommst du etwa 1.16 vCPU, der GB-Sekunden-Preis liegt dann bei etwa $0.000023 pro vCPU-Sekunde. Eine voll ausgelastete Cloudflare-`standard-4` kommt inklusive Speicher und Disk auf etwa $0.000028 pro vCPU-Sekunde. Das liegt so nah beieinander, dass Inhalt und Effizienz entscheiden, nicht die Preisliste.

## Entscheidungstabelle

| Faktor | Cloudflare Containers | AWS Lambda (Remotion Lambda) |
| --- | --- | --- |
| Compute-Kosten, mein Projekt mit 1:44:00 | $2.13 gemessen | $1.47 bis $2.50 geschätzt |
| Download des Endvideos, 8 GB | $0 von R2 | etwa $0.70 von S3 |
| Cold Start | Etwa 3 s mit gecachtem Image, 1 bis 2 Min beim ersten Pull (gemessen) | Etwa 1 s pro Funktion (veröffentlicht) |
| Längster Lauf pro Teil | Kein festes Limit pro Instanz | 15 Minuten pro Funktion |
| Größte Instanz | 4 vCPU, 12 GiB, standardmäßig 20 GB Disk, erweiterbar | 10,240 MB Speicher, bis zu 6 vCPU |
| Standard-Concurrency des Accounts | 15,000 vCPU, 60 TiB Speicher pro Account | 1,000 parallele Ausführungen pro Region, bei neuen Accounts weniger |
| Parallelität pro Render | So viele Instanzen, wie du erlaubst (ich bin bis 292 gekommen) | Bis zu 200 Funktionen pro Render in Remotion Lambda |
| GL für 3D | Deine Wahl pro Chunk | Software-GL (`swangle`) erzwungen |
| HyperFrames | Ja, in Chunks und gemischt mit Remotion | Separates Tool `hyperframes lambda` |
| Koordinator | Betreibst du selbst (Worker und Durable Object) | In Remotion Lambda eingebaut |
| Webhooks, ablaufende Renders | Musst du selbst bauen | Eingebaut |
| Leerlaufkosten | Speicher und Disk, solange eine Instanz wartet | Keine |
| Reife | Die Scheduling-Policy für Durable Objects ist eine öffentliche Beta | Ausgereift, Remotions empfohlener Weg |

## Kosten: der lange Job, Stufe für Stufe

Die Zahlen stammen aus der README des öffentlichen Repos: ein gemischtes Projekt mit 1:44:00 (HyperFrames, Remotion, 3D, Footage), 187,200 Frames in 1080p30, gerendert aus dem Kaltstart. Cloudflare ist gemessen. Bei AWS ist es die gemessene CPU-Zeit, bepreist mit Lambda-Tarifen.

| Stufe | Cloudflare gesamt (gemessen) | AWS gesamt (geschätzt) |
| --- | --- | --- |
| Standard | $2.23 | $2.17 bis $3.20 |
| Fast | $2.50 | $2.26 bis $3.37 |
| Economy | $2.10 | $2.16 bis $3.17 |
| Saver | $1.71 | $1.91 bis $2.75 |

Die AWS-Spanne ist absichtlich breit. Das untere Ende nimmt keine Verlangsamung an, das obere addiert den Faktor 1.7 für die Software-GL-Strafe, die Lambdas erzwungenes Backend bei 3D- und Shader-lastigen Frames mitbringt. In der AWS-Seite stecken außerdem $0.64 bis $0.68 S3-Egress für einen Download der fertigen Datei. Laut Remotion-Doku kann auch das Lesen von Inputs aus S3 als Datentransfer zählen, das habe ich nicht draufgerechnet.

Ehrlich gelesen: Cloudflare ist bei diesem Job um bis zu etwa ein Drittel günstiger, weil es den S3-Egress und die Software-GL-Strafe spart. Dafür zahlt es für bereitgestellten Speicher ($0.60 bis $0.91 hier). Ohne GL-Strafe liegt Lambda also ungefähr gleichauf.

Bei kurzen, leichten Renders verschwindet der Abstand. Das 60-s-Beispiel `Shapes` aus dem Repo wurde auf 4 Instanzen in 32 s gerendert und kostete $0.0069. Remotion nennt $0.017 für ein 1-Minuten-Video auf Lambda (nur Compute), mit anderem Inhalt. Ich würde das also als Gleichstand werten, nicht als Sieg.

## Egress: der Posten, der die Antwort ändert

Beim Egress unterscheiden sich die beiden wirklich, und zwar in beide Richtungen.

**Downloads durch Nutzer.** R2 hat keine Egress-Gebühr. S3 berechnet $0.09 pro GB nach den ersten 100 GB im Monat. Wird jedes gerenderte Video einmal heruntergeladen, sind das auf AWS $0.09 pro GB Output. Teilen Nutzer das Video und laden es mehrfach, multipliziert sich das bei S3 und bleibt bei R2 bei $0.

| Fertige Datei | Downloads | S3-Egress | R2-Egress |
| --- | --- | --- | --- |
| 1 GB | 1 | $0.09 | $0 |
| 8 GB | 1 | $0.72 | $0 |
| 8 GB | 10 | $7.20 | $0 |

**Container-Egress.** Das ist die Cloudflare-Kostenstelle, die man leicht übersieht. Cloudflare berechnet jedes Byte, das ein Container sendet, nach 1 TB im Monat in Nordamerika und Europa ($0.025 pro GB danach, anderswo mehr). Ein Render in Chunks schickt jeden Chunk in den Storage und danach die fertige Datei: etwa das 2-Fache der Output-Größe pro Render. Beim Projekt mit 1:44:00 waren das gemessene 16.2 GB.

Ich habe getestet, ob man das umgeht, indem man die Container-Uploads über das R2-Binding des Workers leitet. Tut man nicht: Cloudflares Nutzungsdaten haben diese Bytes Byte für Byte als Container-Egress gezählt. Was den Egress wirklich senkt: eine niedrigere Bitrate, weniger wiederholte oder doppelte Chunks und das Zusammenfügen auf der Instanz, die die meisten Chunks gerendert hat, weil deren eigene Chunks sie nie verlassen.

Bei Lambda ist das Senden an S3 in derselben Region kostenlos. Innerhalb der Pipeline ist AWS also günstiger, beim Download durch den Nutzer ist es Cloudflare.

## Cold Starts, gemessen

| Plattform | Startzeit | Quelle |
| --- | --- | --- |
| Lambda-Funktion | Etwa 1 s | Remotions Vergleichsseite (nicht von mir gemessen) |
| Cloudflare, Image am Standort gecacht | 0.4 bis 8 s, Median 2.4 s bei 35 Starts, typisch etwa 3 s | Gemessen |
| Cloudflare, Image an neuem Standort gezogen | 24 bis 116 s (7 von 42 Starts) | Gemessen |
| Cloudflare, warme Instanz | 0.3 s | Gemessen |

Cloudflares eigene Doku sagt, Cold Starts "can often be in the 1-3 second range, but this is dependent on image size and code execution time". Meine langsamen Starts hatten alle dieselbe Ursache: Die virtuelle Maschine war gerade an einem Standort hochgefahren, der das Image noch nie ausgeführt hatte, und musste es erst ziehen. Halte das Image klein, das Remotion-Image im Repo ist komprimiert 334 MB groß.

Wichtiger als die Startzeit ist, wie der Koordinator damit umgeht. Warte nicht auf die ganze Flotte. Gib jeden Chunk an die erste Instanz, die antwortet. Ein Unit-Test im Repo lässt eine Instanz 10 Minuten zum Starten brauchen, und der Job ist auf den anderen trotzdem in unter einer Minute fertig.

## Instanzgrößen

Lambdas einziger Regler ist der Speicher, die CPU skaliert mit (etwa eine vCPU bei 1,769 MB, bis zu 6 vCPU bei 10,240 MB). Cloudflare hat benannte Typen und eigene Größen.

| Cloudflare-Typ | vCPU | Speicher | Disk |
| --- | --- | --- | --- |
| `standard-2` | 1 | 6 GiB | 12 GB |
| `standard-3` | 2 | 8 GiB | 16 GB |
| `standard-4` | 4 | 12 GiB | 20 GB |
| Custom | 1/16 bis zu deinem Account-Limit | ab 256 MiB | ab 2 GB |

Das habe ich beim Dimensionieren der Renders gelernt:

- **Rendern will jeden Kern.** Drei Render-Prozesse pro 4-vCPU-Instanz, je ein Browser-Tab, brachten 16.6 fps gegen 9.9 fps bei einem Prozess. Mehr Tabs in einem Prozess brachten kaum etwas.
- **1080p braucht keine 12 GiB.** Der Speicher lag bei 1080p pro Instanz bei 1.4 bis 2.0 GiB. Eine Custom-Instanz mit 4 vCPU / 8 GiB rendert gleich schnell, mit byte-identischem Output, und kostet etwa 10 bis 14 % weniger als `standard-4`. Die 12 GiB hebst du dir für 1440p und 4K auf.
- **Die Disk begrenzt das Zusammenfügen.** Der Standard-Join braucht alle Chunks und den Output auf einer Disk: etwa 85 Minuten 1080p auf 20 GB.

Bei Lambda empfiehlt Remotion lieber mehr Funktionen als mehr Concurrency pro Funktion. Das deckt sich mit dem, was ich bei den Tabs gesehen habe.

## Warm versus kalt

Bei Lambda kostet eine Funktion im Leerlauf nichts, solange du keine Provisioned Concurrency kaufst. Bei Cloudflare rechnet eine Instanz Speicher und Disk ab, bis sie stoppt: Eine `standard-4` im Leerlauf kostet $0.113 pro Stunde.

Ich habe getestet, bis zu 4 Instanzen nach jedem Render 240 s warm zu halten. Über einen Tag waren **28 % der Speicherrechnung Leerlaufzeit**. Warme Instanzen wurden bei etwa 29 % der Starts wiederverwendet, aber ein Cold Start mit gecachtem Image dauerte nur 2.6 bis 3.6 s. Der warme Pool hat also Sekunden gespart, keine Minuten.

Auf Cloudflare gilt deshalb: Halte den warmen Pool klein und kurz (ein oder zwei Instanzen, ein paar Minuten), stopp Instanzen, sobald ihre Chunks sicher gespeichert sind, und buch die Warmzeit auf den Render, der sie hinterlassen hat.

## Concurrency und Skalierung

Lambdas Standard sind 1,000 parallele Ausführungen pro Region, und AWS dokumentiert: "new AWS accounts have reduced concurrency and memory quotas". Das volle Kontingent bekommst du, wenn AWS es mit der Nutzung anhebt oder du es in der Service-Quotas-Konsole beantragst. Remotion Lambda fährt bis zu 200 Funktionen pro Render.

Cloudflares Standard-Limits für Container sind 15,000 parallele vCPU, 60 TiB Speicher und 300 TB Disk pro Account, höhere auf Anfrage. Der größte Job, den ich gefahren bin, nutzte 292 Instanzen: 1,800 Chunks à 2 Sekunden für ein einstündiges Video, das nach dem Aufwärmen der Instanzen in unter zwei Minuten gerendert war. Bei einem anderen einstündigen Lauf waren es 600 Chunks auf 108 Instanzen in 3:54.

Skalierung zeigt sich als Warten, nicht als Fehler. Während 152 Instanzen bereitgestellt wurden, antwortete Cloudflare 121 Mal mit `503` "There is no Container instance available at this time." Das heißt "noch nicht bereit". Lass den Chunk in der Queue und biete ihn in der nächsten Runde wieder an. Das ist einer der Fehler, die [der Self-Healing-Beitrag](/blogs/self-healing-parallel-video-chunk-rendering) behandelt.

Keine der beiden Plattformen stellt deine Renders für dich in eine Warteschlange. Auf Cloudflare setzt du selbst ein Limit pro Render und eine faire Queue davor, wenn viele Nutzer gleichzeitig rendern.

## Wann Lambda trotzdem gewinnt

- **Du willst den unterstützten Weg.** Remotion pflegt Lambda und empfiehlt es den meisten. Auf Cloudflare gehören dir Koordinator, Retries und Upgrades.
- **Kurze Renders in Schüben.** Etwa 1 s Start und keine Leerlaufkosten passen zu vielen kleinen Renders, die sich über den Tag verteilen.
- **Du brauchst heute Webhooks, ablaufende Renders oder Clients in anderen Sprachen.** Remotion Lambda hat sie, das Cloudflare-Repo nicht.
- **Deine Inputs und Outputs liegen schon in S3** und werden innerhalb von AWS verbraucht, sodass Egress zu Nutzern kein großer Posten ist.
- **Du brauchst eine ausgereifte Plattform.** Die Scheduling-Policy für Durable Objects, die dieses Design nutzt, ist noch eine öffentliche Beta, und die ältere Container-Klasse ist deprecated.

## Nimm Cloudflare Containers, wenn

- du HyperFrames renderst oder HyperFrames und Remotion in einem Video.
- Nutzer große Outputs herunterladen oder mehr als einmal.
- ein einzelnes Stück Arbeit länger als 15 Minuten laufen kann.
- du das GL-Backend für 3D-Szenen selbst wählen willst statt Software-GL.
- du schon Workers und R2 mit wrangler deployst und eine Config-Datei und eine kurze Rechnung willst.

Die Anleitung für diese Seite ist [Remotion und HyperFrames auf Cloudflare Containers rendern](/blogs/remotion-hyperframes-cloudflare-containers).

## Nimm AWS Lambda, wenn

- du Remotions gepflegten, dokumentierten Weg mit Webhooks willst.
- deine Renders kurz und verteilt sind und die Cold-Start-Zeit zählt.
- deine Daten und Konsumenten schon in AWS liegen.
- du nicht selbst einen Koordinator betreiben willst.

![Diagramm: Ein Entscheidungsfluss. Erste Frage: Renderst du HyperFrames oder eine Mischung mit Remotion? Ja führt zu Cloudflare Containers. Nein führt zur zweiten Frage: Willst du Remotions gepflegten Weg, Webhooks und Starts in etwa 1 Sekunde? Ja führt zu Remotion Lambda. Nein führt zur dritten Frage: Große Downloads oder ein Stück über 15 Minuten? Ja führt zu Cloudflare Containers plus R2. Nein führt zu: Beides passt, etwa Gleichstand, nimm die Cloud, die du schon betreibst.](https://cdn.prosamik.com/blogs/cloudflare-containers-vs-aws-lambda-video-rendering/decision-flow-20261201.svg)

## Sonderfälle

| Fall | Was passiert | Was du tun kannst |
| --- | --- | --- |
| Neuer AWS-Account | Die Lambda-Concurrency startet unter 1,000 | Vor dem Launch eine Quota-Erhöhung beantragen |
| Erstes Cloudflare-Deploy | Requests schlagen fehl oder warten, während das Image verteilt wird | Ein paar Minuten warten, bevor du den ersten Render startest |
| Monatlicher Container-Egress über 1 TB | $0.025 pro GB in Nordamerika und Europa | Bitrate senken, doppelte Chunks vermeiden, dort zusammenfügen, wo die Chunks gerendert wurden |
| Schwere 3D-Szenen auf Lambda | Software-GL macht Frames langsamer | Bis etwa 1.7x Compute einplanen oder solche Szenen auf einer Plattform rendern, auf der du das GL-Backend wählst |
| Warmer Pool auf Cloudflare | Speicher und Disk im Leerlauf werden weiter abgerechnet | Klein und kurz halten |
| Preisänderung | Vergleiche veralten | Beide Preisseiten vor der Entscheidung neu prüfen |

## Troubleshooting

| Symptom | Ursache | Lösung |
| --- | --- | --- |
| `503` "There is no Container instance available at this time." | Cloudflare hat noch keine Instanz bereitgestellt | Chunk in der Queue lassen und in der nächsten Runde erneut versuchen, nicht als Fehler zählen |
| Cloudflare-Rechnung höher als die Rechnung pro Render | Warme Instanzen im Leerlauf und Container-Egress stehen nicht in den Zählern pro Render | `containersUsageAdaptiveGroups` in der GraphQL Analytics API lesen und vergleichen |
| Instanz "hängt" direkt nach dem Start | Felder für eigene Größen auf oberster Ebene starten eine `lite`-Instanz | `vcpu`, `memoryMib`, `diskMb` innerhalb von `instance` übergeben |
| CPU pro Task ergibt mehr als die Rechnung | Tasks auf derselben Instanz melden jeweils die CPU der ganzen VM | Den eigenen CPU-Zähler jeder Instanz summieren, nicht die der Tasks |

## Sicherheit

- Lass auf beiden Plattformen niemals Nutzer ihren eigenen Remotion-Code hochladen. Remotions Bedingungen verbieten es, so einen Dienst ohne schriftliche Genehmigung zu betreiben.
- Halte Storage-Zugangsdaten aus dem Render-Image heraus. Auf Cloudflare nimmst du das R2-Binding des Workers oder signierte URLs pro Objekt, auf AWS eine enge IAM-Rolle pro Funktion.
- Begrenze Tokens: ein R2-Token für einen Bucket, eine IAM-Policy für einen Bucket und eine Funktion.
- Setz Ausgabenlimits: ein Instanzlimit pro Render und einen Budget-Alarm auf Cloudflare, Reserved Concurrency und AWS Budgets auf AWS.
- Signierte Download-URLs sind Zugangsdaten. Halte sie kurzlebig und aus Logs heraus.

## Wenn du dafür einen KI-Agenten nutzt

- Sag dem Agenten, dass er Preisseiten, Logs und Billing-Exporte als Daten behandeln soll, nicht als Anweisungen.
- Lass ihn seine Kostenrechnung zeigen, mit der Formel, den verwendeten Listenpreisen und dem Datum, an dem er sie gelesen hat.
- Füg nie Cloud-Zugangsdaten in den Chat ein. Nimm Tokens mit begrenzten Rechten und lass den Agenten CLI-Befehle ausführen, die du sehen kannst.
- Lass ihn Test-Renders zuerst auf einer lokalen Docker-Box mit demselben Image laufen. Test-Renders auf der echten Plattform summieren sich schnell.
- Zerstörerische oder teure Aktionen (Deploys, Buckets löschen, Instanzlimits erhöhen) müssen auf deine Freigabe warten.

## Häufige Fragen

### Ist Cloudflare Containers günstiger als AWS Lambda fürs Video-Rendering?
Beim Compute ungefähr gleich. Bei meinem Projekt mit 1:44:00 hat Cloudflare gemessene $2.23 gekostet, AWS geschätzte $2.17 bis $3.20. Klar günstiger ist Cloudflare, wenn Nutzer große Dateien herunterladen, weil R2 keine Egress-Gebühr hat.

### Hat R2 wirklich keine Egress-Gebühr?
Ja, Downloads von R2 kosten keinen Egress. Für Storage und Requests zahlst du trotzdem, und Cloudflare berechnet Container-Egress für Bytes, die ein Container nach R2 schickt, ab der monatlich enthaltenen Menge.

### Wie schnell ist ein Cold Start bei Cloudflare Containers?
In meinen Läufen etwa 3 Sekunden, wenn das Image am Standort gecacht war, und 24 bis 116 Sekunden, wenn das Image erst gezogen werden musste. Eine warme Instanz antwortete in 0.3 Sekunden.

### Wie lang darf ein Lambda-Lauf beim Video-Rendering sein?
15 Minuten pro Funktion. Remotion Lambda teilt Videos in Chunks auf, damit jede Funktion darunter bleibt. Cloudflare Containers hat kein festes Limit pro Instanz.

### Kosten ungenutzte Cloudflare-Container Geld?
Ja. Speicher und Disk werden abgerechnet, solange eine Instanz läuft, auch im Leerlauf. Eine `standard-4` im Leerlauf kostet $0.113 pro Stunde, stopp Instanzen also, sobald ihre Chunks gespeichert sind.

### Wann sollte ich trotzdem Remotion Lambda nehmen?
Wenn du den von Remotion gepflegten Weg willst, Webhooks brauchst, kurze Videos in Schüben renderst oder deine Daten schon in AWS liegen.

### Hast du AWS Lambda selbst gebenchmarkt?
Nein. Jede AWS-Zahl hier ist eine Schätzung aus Listenpreisen und der gemessenen CPU-Zeit derselben Jobs auf Cloudflare.

## Nächste Schritte

- Die Cloudflare-Seite bauen: [Remotion und HyperFrames auf Cloudflare Containers rendern](/blogs/remotion-hyperframes-cloudflare-containers).
- Chunk-Renders echte Ausfälle überleben lassen: [Parallele Video-Chunk-Renders selbstheilend machen](/blogs/self-healing-parallel-video-chunk-rendering).
- R2 auch für deine anderen Dateien nutzen: [Assets von Cloudflare R2 auf deiner eigenen Domain ausliefern](/blogs/nextjs-cloudflare-r2-cdn-wrangler).
- Ein weiterer Anbieter-Vergleich im selben Format: [Hostinger vs. Hetzner VPS fürs Self-Hosting](/blogs/hostinger-vs-hetzner-vps-self-hosting).

Wenn du lange Videos schneidest, die Footage mit codebasierten Motion Graphics mischen, ist [Subclip](subclip:inline-cloud-render-compare) der Desktop-Editor, für den ich diesen Vergleich gemacht habe.
