---
title: So preist du In-App-Credit-Pässe, ohne draufzuzahlen (Apples 30 %, Gebühren und KI-Kosten)
seoTitle: In-App-Credits richtig bepreisen, ohne Verlust
description: iOS-Credit-Pässe für eine KI-App bepreisen: Apples 30 %, 10 % Gebührenpuffer, Kosten pro Credit, Gewinnformel, Credits pro Dollar und ein Rechenbeispiel.
category: Apple App Store
publishedAt: 2026-12-01T02:12:22+05:30
updatedAt: 2026-12-01T03:30:02+05:30
order: 93
readTime: 13 min
primaryKeyword: in-app-käufe preise festlegen
keywords: [in-app-käufe preise festlegen, ki-app preise apple provision, in-app credits preise, app store provision 30 prozent, credit-paket preisformel, consumable pass ios preis, ki-credits kosten pro nutzer, preis bei voller nutzung]
related: [build-video-editor-app-iphone-swiftui, revenuecat-virtual-currency-shared-credits, launch-mobile-app-with-payments-revenuecat, byok-openrouter-ai-agent-ios-app]
subclipBlurb: Subclips AI Video Editor verkauft Credit-Pässe auf Tagesbasis, die nach dieser Methode bepreist sind, und jeder Credit gilt in den iPhone-Apps und auf der Website.
rankizzBlurb: Rankizz zeigt dir, wie Preis- und Monetarisierungs-Guides wie dieser ranken und in KI-Suchen zitiert werden, mit Web-App, REST-API und MCP.
---

Nach diesem Guide kannst du In-App-Pässe oder Credit-Pakete für eine KI-App so bepreisen, dass jeder Verkauf Gewinn bringt, selbst wenn der Käufer alle Credits aufbraucht. Du bekommst eine Formel, eine Credits-pro-Dollar-Regel, die du im Kopf anwenden kannst, und ein Rechenbeispiel für einen Pass, der bei voller Nutzung Geld verliert, samt Korrektur.

Gedacht ist das für Indie-Entwickler, die KI-Nutzung in einer iPhone-App verkaufen (Consumable-Pässe, Credit-Pakete oder „Tage Zugang mit N Credits"). Du brauchst zwei Zahlen: was dich ein Credit in der Bereitstellung kostet und welchen Anteil des App-Store-Preises du tatsächlich behältst.

**Alle Preise, Credit-Mengen und Kosten in diesem Beitrag sind ein Beispiel mit runden Zahlen, nicht meine echten Preise.** Die Methode funktioniert mit deinen eigenen Zahlen genauso.

![Diagramm mit Beispielzahlen: Wohin der Preis eines Passes fließt, wenn alle Credits genutzt werden. Ein Starter-Pass für 6 $ mit 250 Credits teilt sich auf in Apples 30 % (1,80 $), 10 % Gebühren (0,60 $) und 5,00 $ KI-Kosten, die über die 6-$-Preislinie hinausragen, also 1,40 $ Verlust. Ein korrigierter 7-Day-Pass für 5,99 $ mit 90 Credits teilt sich in Apple 1,80 $, Gebühren 0,60 $, KI-Kosten 1,80 $ und 1,79 $ Gewinn. Gewinn = 0,6 x Preis - 0,02 $ x Credits.](https://cdn.prosamik.com/blogs/price-in-app-credit-passes-apple-cut/pass-price-breakdown-20261201b.webp)

## Warum ich neu bepreisen musste

Ich wollte dem AI Video Editor von Subclip einen 15-Day-Pass hinzufügen und habe meinen Coding-Agenten gefragt, was der kosten sollte. Bevor er einen Preis vorschlug, listete er auf, was jeder bestehende Pass und jeder Web-Plan bietet. Dann nannte ich ihm die eine Zahl, auf die es ankommt: was mich ein KI-Credit in der Bereitstellung kostet. In diesem Beitrag nehme ich als rundes Beispiel **0,02 $ pro Credit**.

Die erste Antwort ging trotzdem davon aus, dass Apple 15 % behält (der Satz des Small Business Program). Ich habe das korrigiert: Rechne so, als nähme Apple **30 %**, und leg weitere **10 %** für Zahlungsabwicklung und andere Gebühren zurück. Hier dasselbe Problem, das ich gefunden habe, an Beispiel-Pässen gezeigt:

| Pass (vorher, Beispiel) | Preis | Credits | KI-Kosten bei voller Nutzung | Ich behalte (60 %) | Gewinn bei voller Nutzung |
|---|---|---|---|---|---|
| Day | 3 $ | 40 | 0,80 $ | 1,80 $ | 1,00 $ (33 %) |
| Starter (7-Day) | 6 $ | 250 | 5,00 $ | 3,60 $ | **-1,40 $ (Verlust)** |
| 30-Day | 12 $ | 250 | 5,00 $ | 7,20 $ | 2,20 $ (18 %) |
| Lifetime | 50 $ | 1.200 | 24,00 $ | 30,00 $ | 6,00 $ (12 %) |

Der Starter-Pass macht bei jedem Käufer Verlust, der alle 250 Credits nutzt. Außerdem bringt er dieselben 250 Credits wie der 30-Day-Pass, nur für 6 $ weniger. Das beste Angebot der App ist also das, das Geld verliert.

## Die kurze Antwort

1. Finde deine Kosten pro Credit heraus (Modellkosten pro Credit, gemittelt über das, wofür Credits ausgegeben werden). Das Beispiel nimmt 0,02 $.
2. Leg fest, was du behältst: Preis minus Apples Provision minus Gebührenpuffer. Ich rechne mit 60 % (30 % Apple, 10 % Gebühren).
3. Gewinn bei voller Nutzung = `keep × price − cost_per_credit × credits`. Im Beispiel: `0.6 × price − 0.02 × credits`.
4. Der Break-even liegt bei `keep ÷ cost_per_credit` Credits pro Dollar. Bei 0,6 und 0,02 $ sind das **30 Credits pro Dollar**.
5. Für eine Zielmarge `m` gibst du `(keep − m) ÷ cost_per_credit` Credits pro Dollar. Für 30 % Gewinn sind das **15 Credits pro Dollar**.
6. Rechne mit voller Nutzung, nicht mit durchschnittlicher. Die meisten Käufer brauchen nicht alles auf; das ist dein Bonus, nicht dein Plan.

## Womit ich das durchgerechnet habe

| Punkt | Wert |
|---|---|
| App | AI Video Editor von Subclip (iPhone), Pässe über RevenueCat verkauft |
| Pass-Typ | Consumable (7, 15, 30 Tage) und Non-Consumable (Lifetime), keine Abos |
| Kosten pro Credit | 0,02 $ in diesem Beispiel (miss deine eigenen KI-Ausgaben) |
| Angenommener Apple-Anteil | 30 % |
| Gebührenpuffer | 10 % |
| Zweite App | Gleiches Credit-System, Preise unverändert |
| Web-Pläne | Verkauf auf der Website über einen separaten Checkout, ohne Apple-Provision |

## Schritt 1: Kosten pro Credit ermitteln

Ein Credit ist deine Einheit für KI-Ausgaben. Schreib auf, was ein Credit dich an Modell- und Render-Gebühren kostet, gemittelt über das, wofür die Leute Credits ausgeben. Wenn manche Aktionen pro Credit deutlich teurer sind als andere, verlange dafür mehr Credits oder nimm die teure Aktion als deine Zahl.

Das Beispiel nutzt 0,02 $ pro Credit. Jede Zahl unten hängt davon ab. Wenn du unsicher bist, runde also auf.

## Schritt 2: Festlegen, was du wirklich behältst

Du bekommst nicht den Preis, den der Käufer sieht. Ich ziehe drei Dinge ab:

- **Apples Provision: 30 %.** Das Small Business Program kann sie auf 15 % senken, aber das hängt von der Anmeldung ab und davon, dass du unter der Umsatzgrenze bleibst. Ein Preis, der nur bei 15 % funktioniert, geht kaputt, sobald sich das ändert. Deshalb rechne ich mit 30 %.
- **Ein Puffer von 10 % für Zahlungsabwicklung und Gebühren.** Dazu kommt: In vielen Ländern enthält der App-Store-Preis Mehrwert- oder Umsatzsteuer, meist 15 % bis 30 % je nach Land und im Schnitt etwa 20 %, und die geht ab, bevor du ausgezahlt wirst. Plan sie immer ein, sonst erlebst du bei der ersten Auszahlung eine Überraschung.
- **Was übrig bleibt: 60 %.** Also `keep = 0.6`.

Steuer ist getrennt vom 10-%-Puffer, plane sie also obendrauf ein. Das ist ein Grund, bei voller Nutzung etwa 30 % Gewinn anzupeilen statt nur den Break-even: Im Beispiel unten machen die korrigierten Pässe bei voller Nutzung immer noch etwa 20 %, nachdem rund 20 % Steuer vom Preis abgegangen sind.

## Schritt 3: Die Gewinnformel nutzen

```text
profit at full use = keep × price − cost_per_credit × credits
                   = 0.6 × price − 0.02 × credits
```

Wende sie auf jeden Pass an, den du verkaufst. Der Starter-Pass im Beispiel: `0.6 × 6 − 0.02 × 250 = 3.60 − 5.00 = −1.40`. Die Lösung ist entweder ein höherer Preis oder weniger Credits. Darauf zu hoffen, dass die Leute ihre Credits nicht nutzen, ist keine Lösung.

## Schritt 4: In Credits pro Dollar umrechnen

Aus der Formel wird eine Regel, die du auf einen Blick prüfen kannst. Setz den Gewinn auf einen Ziel-Anteil `m` vom Preis und löse nach den Credits auf:

```text
credits = (keep − m) × price ÷ cost_per_credit

break-even (m = 0):    0.6 ÷ 0.02        = 30 credits per $
30% profit (m = 0.3):  (0.6 − 0.3) ÷ 0.02 = 15 credits per $
```

Die Beispiel-Pässe lagen bei etwa 42 (Starter), 21 (30-Day) und 24 (Lifetime) Credits pro Dollar. Alles über 30 macht bei voller Nutzung Verlust, und alles um 25 bringt kaum etwas.

![Diagramm mit Beispielzahlen: Gewinn pro Pass, je mehr Credits der Käufer nutzt. Der Starter-Pass beginnt bei 3,60 $ Gewinn, fällt bei 180 Credits unter null und endet bei 250 Credits bei -1,40 $. Der alte 30-Day-Pass fällt von 7,20 $ auf 2,20 $. Der korrigierte 7-Day-Pass fällt von 3,59 $ auf 1,79 $ bei 90 Credits und wird nie negativ. Ein Kasten mit Faustregel: 60 % des Preises behalten; bei 0,02 $ pro Credit sind 30 Credits pro Dollar der Break-even und 15 Credits pro Dollar etwa 30 % Gewinn bei voller Nutzung.](https://cdn.prosamik.com/blogs/price-in-app-credit-passes-apple-cut/profit-vs-credits-used-20261201b.webp)

## Schritt 5: Die neue Preistabelle bauen

Bei etwa 15 Credits pro Dollar sehen die Beispiel-Pässe so aus:

| Pass (nachher, Beispiel) | Preis | Credits | KI-Kosten bei voller Nutzung | Ich behalte (60 %) | Gewinn bei voller Nutzung |
|---|---|---|---|---|---|
| 7-Day | 5,99 $ | 90 | 1,80 $ | 3,59 $ | 1,79 $ (30 %) |
| 15-Day | 11,99 $ | 180 | 3,60 $ | 7,19 $ | 3,59 $ (30 %) |
| 30-Day | 17,99 $ | 270 | 5,40 $ | 10,79 $ | 5,39 $ (30 %) |
| Lifetime | 84,99 $ | 1.200 | 24,00 $ | 50,99 $ | 26,99 $ (32 %) |

Einige Entscheidungen dahinter:

- **Credits wachsen mit der Laufzeit.** Längere Pässe geben mehr Credits, der 30-Day-Pass ist also nicht mehr derselbe Deal wie der 7-Day-Pass.
- **Der Day-Pass ist rausgeflogen.** Er hat Geld verdient, aber aus vier Pässen lässt sich leichter wählen als aus fünf. Er war nie zur Prüfung eingereicht, deshalb konnte ich ihn in App Store Connect löschen, statt ihn nur aus dem Verkauf zu nehmen.
- **Lifetime bekommt weniger Credits pro Dollar (14,1).** Die Credits verfallen nie und der Zugang endet nie, das bringt mehr Langzeitkosten mit sich als bei den befristeten Pässen.
- **Preise enden auf .99.** Sie passen sauber auf App-Store-Preisstufen.

Bevor du dich festlegst, spiel mehrere Kombinationen durch die Formel (im Beispiel ergeben 11,99 $ mit 250 Credits 18 %, 17,99 $ mit 400 Credits 16 %). Das lohnt sich zu skripten, denn eine Tabelle mit zehn Optionen lässt sich schneller beurteilen als ein Tipp nach dem anderen.

## Schritt 6: Mit deinen Web-Preisen vergleichen

Im Web gibt es keine Apple-Provision, also können dieselben Credits den Käufer weniger kosten. Beispiel-Web-Pläne, vor Gebühren des Zahlungsanbieters:

| Web-Plan (Beispiel) | Preis | Credits | Credits pro $ | KI-Kosten bei voller Nutzung | Marge |
|---|---|---|---|---|---|
| Creator | 20 $ / Monat | 500 | 25 | 10,00 $ | 50 % |
| Pro | 40 $ / Monat | 900 | 22,5 | 18,00 $ | 55 % |
| Business | 80 $ / Monat | 2.200 | 27,5 | 44,00 $ | 45 % |
| Credit-Paket | 20 $ | 800 | 40 | 16,00 $ | **20 % (dünn)** |

Aus so einer Tabelle ergeben sich zwei Lehren. In-App-Pässe sollten weniger Credits pro Dollar geben als das Web, weil 40 % des Preises nie bei dir ankommen. Und ein Credit-Paket, das großzügig aussieht, kann auch ohne Apples Anteil dünn ausfallen. Wende die Formel also auch auf Web-Preise an.

## Schritt 7: Entscheiden, was mit einer älteren App passiert

Dieselben Credits werden in meiner zweiten App verkauft, und einer ihrer Pässe hatte bei voller Nutzung dieselbe Art Verlust. Ich habe entschieden, ihre Preise vorerst zu lassen. Ihre Pässe sind genehmigt und live, und sie zu ändern ist eine andere Entscheidung als der Start der neuen App.

Weil die Credit-Menge pro Produkt festgelegt wird (siehe [den RevenueCat-Guide zu Virtual Currency](/blogs/revenuecat-virtual-currency-shared-credits)), konnte die neue App eigene Mengen bekommen, ohne die alte anzufassen. Wenn du das genauso machst, schreib dir auf, welche App noch die alten Zahlen trägt, damit es nicht untergeht.

## Schritt 8: Die Regel aufschreiben

Die Regel, beide Preistabellen und eine Checkliste, wer was macht, liegen bei mir in einer `LAUNCH_PLAN.md` im Repo der App. Der Agent hat die Regel außerdem in seinem Memory gespeichert und rechnet seitdem mit 30 % plus 10 %. Wenn das nächste Mal jemand (oder etwas) einen Preis vorschlägt, wird er an derselben Formel geprüft. Mit den Beispielzahlen:

```text
Pricing rule (in-app):
- 1 credit costs us about $0.02
- Apple takes 30%, set aside 10% for fees: we keep 60%
- VAT or sales tax (about 20% on average) comes off on top: keep margin for it
- profit at full use = 0.6 × price − 0.02 × credits
- target: about 15 credits per dollar (~30% profit at full use)
```

## Was zuerst schiefging

| Symptom | Ursache | Lösung |
|---|---|---|
| Der Starter-Pass sah etwa nach Break-even aus (2 % Marge) | Die erste Rechnung ging davon aus, dass Apple 15 % behält | Mit 30 % plus 10 % Puffer rechnen; derselbe Pass ist ein Verlust von 1,40 $ |
| Starter- und 30-Day-Pass gaben beide 250 Credits | Credits waren pro Pass-Typ festgelegt, nicht pro Tag | Credits mit der Dauer skalieren (90, 180, 270) |
| Der erste Vorschlag für den 15-Day-Pass hatte viel zu viele Credits für den Preis | Der Agent kannte die Kosten pro Credit noch nicht | Nenn die Kosten pro Credit, bevor du nach Preisen fragst |
| Ein Web-Paket mit 800 Credits brachte nur 20 % | Bei 40 Credits pro Dollar bleibt auch ohne Apples Anteil wenig Spielraum | Im Plan als dünn markieren; die Formel auf jedes Produkt anwenden, nicht nur auf neue |

## Fehlerbehebung

| Symptom | Ursache | Lösung |
|---|---|---|
| Der Umsatz sieht gut aus, aber die KI-Ausgaben wachsen schneller | Vielnutzer brauchen alle Credits auf, Wenignutzer kaufen seltener | Mit voller Nutzung rechnen; den Gewinn pro Käufer prüfen, nicht pro Verkauf |
| Auszahlungen liegen unter 70 % der Verkäufe | Mehrwert- oder Umsatzsteuer (meist 15 % bis 30 %) wird abgezogen, bevor Apple dich auszahlt | Steuer getrennt vom 10-%-Puffer einplanen und die Marge über dem Break-even halten |
| Ein Pass ist pro Credit günstiger als dein Web-Plan | iOS-Preise vom Web kopiert | In der App weniger Credits pro Dollar geben |
| Eine Preisänderung erscheint nicht in der App | App-Store-Preisänderungen und Caches brauchen Zeit | Den Preis in App Store Connect und in der Produktliste deiner Paywall prüfen |

## Sicherheit

- **Pack keine Kostenzahlen in die App.** Credit-Mengen und Preise gehören auf den Server und in App Store Connect; die App zeigt nur, was der Server sagt.
- **Halte Credits auf dem Server.** Kontostand und Kosten jeder Aktion sollten serverseitig entschieden werden, damit eine manipulierte App sich nicht selbst Credits gutschreiben kann.
- **Prüfe Preisänderungen wie Code.** Eine falsche Zahl in einer Produktkonfiguration ist bei jedem Verkauf ein echter Verlust, bis es jemand merkt.

## Wenn du dafür einen KI-Agenten nutzt

- **Gib ihm Kosten pro Credit und Provision gleich am Anfang.** Der erste Vorschlag meines Agenten war nur deshalb falsch, weil ihm diese beiden Zahlen fehlten.
- **Verlang die Tabelle, nicht einen einzelnen Preis.** Ein Skript, das Gewinn und Marge für zehn Optionen ausgibt, lässt dich mit sichtbaren Kompromissen wählen.
- **Gib Preise selbst frei.** Lass den Agenten vorschlagen und Änderungen in App Store Connect oder RevenueCat erst anwenden, wenn du Ja sagst. Meiner hat vor jeder Änderung gefragt.
- **Füge nie Store-API-Keys in den Chat ein.** Gib dem Agenten Keys mit eingeschränkten Rechten über seine Konfiguration.

```text
Price my in-app credit passes. One AI credit costs me $<cost>. Assume Apple takes 30% and set aside 10% for fees, so I keep 60%. VAT or sales tax comes off on top, so leave margin for it.
1. List every product I sell (in-app and web) with price and credits, from <where they are defined>.
2. For each, print: AI cost if all credits are used, what I keep, profit at full use and margin.
3. Flag any product under <target>% margin at full use.
4. Propose new prices and credits at about <target>% margin, priced at .99 points, credits scaling with duration.
Don't change any product or price. Report a table and wait for my OK.
```

## Häufige Fragen

### Wie viel nimmt Apple bei In-App-Käufen?

Apples Standardprovision liegt bei 30 %. Entwickler im Small Business Program zahlen 15 %, aber das hängt von Anmeldung und Umsatz ab. Rechne bei der Preisgestaltung mit 30 %, solange du nicht sicher bist, dass der niedrigere Satz bleibt.

### Soll ich KI-Credits für durchschnittliche oder volle Nutzung bepreisen?

Für volle Nutzung. Bepreise so, dass jeder Pass noch Gewinn macht, wenn alle Credits verbraucht werden. Die durchschnittliche Nutzung ist niedriger, dein echter Gewinn also höher, und Vielnutzer können dich nie ins Minus ziehen.

### Wie viele Credits pro Dollar soll ein In-App-Pass geben?

Rechne es mit `(keep − margin) ÷ cost per credit` aus. Im Beispiel dieses Beitrags (60 % behalten, 0,02 $ pro Credit) sind 30 Credits pro Dollar der Break-even, und etwa 15 Credits pro Dollar ergeben rund 30 % Gewinn bei voller Nutzung.

### Sollen In-App-Preise höher sein als Web-Preise?

Ja, pro Credit. In-App-Verkäufe verlieren 30 % an Apple plus Gebühren, also kauft derselbe Preis in der App weniger Credits als im Web. Im Beispiel geben die Web-Pläne etwa 25 Credits pro Dollar und die In-App-Pässe etwa 15.

### Soll ich Preise in einer älteren App gleichzeitig ändern?

Nicht unbedingt. Wenn die Credit-Mengen pro Produkt festgelegt sind, kann die neue App neue Preise haben, während die alte ihre eigenen behält. Behandle die ältere App als separate Entscheidung und notier dir, was noch auf alten Zahlen läuft.

### Ist der Gebührenpuffer von 10 % nötig?

Er ist meine Wahl, keine Regel von Apple. Rückerstattungen und Zahlungsabwicklung gehen ab, bevor du ausgezahlt wirst, und ein Puffer sorgt dafür, dass deine Preise nicht vom Bestfall abhängen. Mehrwert- oder Umsatzsteuer (im Schnitt etwa 20 %) kommt separat dazu, plan sie also ebenfalls ein.

## Nächste Schritte

Wie aus diesen Pässen ein gemeinsames Credit-Guthaben über zwei Apps und das Web wird, liest du in [So teilst du mit RevenueCat Virtual Currency ein Credit-Guthaben über zwei iOS-Apps und das Web](/blogs/revenuecat-virtual-currency-shared-credits). Zur App, zu der die Pässe gehören, siehe [So baust du eine Video-Editor-App fürs iPhone](/blogs/build-video-editor-app-iphone-swiftui). Und für den Fall, dass Nutzer ihren eigenen KI-Key mitbringen, statt Credits zu kaufen, gibt es [den BYOK-OpenRouter-Guide](/blogs/byok-openrouter-ai-agent-ios-app). Verkauft werden die Pässe im AI Video Editor von [Subclip](subclip:inline-pricing-passes).

Ob ein Guide wie dieser rankt und in KI-Antworten zitiert wird, siehst du mit [Rankizz](rankizz:inline-guide-tracking), das Keywords und Zitate in KI-Suchen trackt.
