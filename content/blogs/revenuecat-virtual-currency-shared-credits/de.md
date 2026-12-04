---
title: Ein Guthaben für zwei iOS-Apps und das Web: RevenueCat Virtual Currency
seoTitle: Credits über iOS-Apps teilen mit RevenueCat
description: Ein Credit-Guthaben für zwei iOS-Apps und eine Website mit RevenueCat Virtual Currency: ein Projekt, Grants pro App, Webhook-Mapping und rc-CLI-Fixes.
category: Apple App Store
publishedAt: 2026-12-01T02:12:45+05:30
updatedAt: 2026-12-01T03:20:33+05:30
order: 94
readTime: 15 min
primaryKeyword: revenuecat virtual currency
keywords: [revenuecat virtual currency, revenuecat cli, credits über apps teilen, revenuecat mehrere apps ein projekt, revenuecat webhook credits, virtual_currency_transaction webhook, revenuecat product grants, revenuecat test store]
related: [price-in-app-credit-passes-apple-cut, revenuecat-mcp-server-setup-paywalls-swiftui, revenuecat-tutorial-for-ios-dashboard-setup, build-video-editor-app-iphone-swiftui]
subclipBlurb: Subclips AI Video Editor und Viral Captions teilen sich auf diese Weise ein RevenueCat-Projekt, sodass Credits aus beiden iPhone-Apps oder von der Website im selben Subclip-Konto landen.
rankizzBlurb: Rankizz trackt, wie Entwickler-Guides wie dieser ranken und von KI-Suchen zitiert werden, als Web-App, REST-API und MCP.
---

Nach diesem Guide verkaufen zwei iPhone-Apps und eine Website Credits in ein gemeinsames Konto-Guthaben. Ein Pass aus App A, ein Pass aus App B und ein Plan von der Website landen im selben Guthaben, und der Nutzer kann es überall ausgeben, wo er eingeloggt ist. Trotzdem kann jede App für dieselbe Pass-Art ihre eigene Menge vergeben.

Gedacht ist das für Entwickler mit mehreren Apps an einem Account-System, die Consumable-Passes oder Credit-Pakete über RevenueCat verkaufen. Du brauchst ein RevenueCat-Projekt, Produkte in App Store Connect, einen Server mit Nutzerkonten und einem Webhook-Endpoint und am besten die `rc`-CLI. Das ist das Setup hinter AI Video Editor von Subclip und Viral Captions.

![Diagramm: iPhone-App A und iPhone-App B schicken Käufe an ein RevenueCat-Projekt, das beide App-Store-Apps plus einen Test Store, die Produkte, Packages, ein Offering, ein Premium-Entitlement und die Virtual Currencies WEEK_CREDITS, HALF_CREDITS, MONTH_CREDITS und LIFE_CREDITS mit Product Grants enthält (100 Einheiten = 1 Credit). RevenueCat ruft den Webhook des Servers auf, der den Authorization-Header prüft, VIRTUAL_CURRENCY_TRANSACTION-Events aus In-App-Käufen verarbeitet, ein passendes Produkt-zu-Währung-Mapping verlangt, den Pass-Zeitraum speichert und Credits pro Event-ID genau einmal in ein Konto-Guthaben gutschreibt. Der eigene Checkout der Website schreibt in dasselbe Konto, und die Apps lesen das Guthaben über GET /billing/access.](https://cdn.prosamik.com/blogs/revenuecat-virtual-currency-shared-credits/shared-credits-architecture-20261201b.webp)

## Warum ein Projekt für beide Apps

Als ich die zweite iPhone-App angelegt habe, hat mein Agent sie ins bestehende RevenueCat-Projekt neben die erste App gesteckt. Später ist mir das aufgefallen, und ich habe gefragt, warum kein neues Projekt entstanden ist und ob ich eins anlegen soll. Die Antwort hat mich überzeugt, bei einem zu bleiben:

- **Ein Credit-Guthaben.** Was jemand in einer der Apps kauft, landet auf seinem einen Konto, und er kann sich in beiden Apps einloggen und es nutzen.
- **Nichts neu bauen.** Der Webhook, der Käufe in Credits umwandelt, deckte schon beide Apps ab, genauso das Entitlement, das Offering und die Kundenliste.
- **Ein Dashboard.** Umsatz beider Apps an einem Ort, trotzdem nach App filterbar.
- **Weniger Pflegeaufwand.** Produkte, Grants und Webhook-Einstellungen änderst du an einer Stelle.

Zwei Projekte würden bedeuten: jedes Produkt, Entitlement und Offering kopieren, einen zweiten Webhook anlegen und den Server so ändern, dass er ihn akzeptiert. Bis das deployed wäre, würden Käufe in der neuen App nicht zu Credits. Getrennte Projekte lohnen sich, wenn Apps getrennte Konten oder eine getrennte Abrechnung haben. Meine haben das nicht.

Das Einzige, was ich ändern würde, ist der Name: Das Projekt hieß noch immer nach der ersten App.

## Kurzantwort

1. Pack jede App, die Konten teilt, in **ein RevenueCat-Projekt** und nimm in jeder App deine Konto-ID als RevenueCat App User ID.
2. Lege **pro Pass-Laufzeit eine Virtual Currency** an (zum Beispiel für 7 Tage, 15 Tage, 30 Tage und Lifetime). Speichere Beträge in Hundertsteln (100 Einheiten = 1 Credit), damit auch Bruchteile als Kosten gehen.
3. Gib jeder Währung **Product Grants**: ein Grant pro Gruppe von Produkten, die dieselbe Menge bekommen sollen. Zwei Apps können "den 7-Tage-Pass" mit unterschiedlichen Credit-Mengen in derselben Währung verkaufen.
4. Richte den **Webhook** des Projekts auf deinen Server. Verarbeite `VIRTUAL_CURRENCY_TRANSACTION`-Events aus In-App-Käufen, prüfe ein Produkt-zu-Währung-Mapping und schreibe Credits pro Event-ID nur einmal gut.
5. **Trag jede neue Produkt-ID ins Server-Mapping ein**, bevor du auslieferst. Ein Kauf, dessen Produkt nicht im Mapping steht, bewirkt nichts.
6. Teste in Debug-Builds mit dem **Test Store** von RevenueCat und behalte ein Launch-Argument, das die echte App-Store-Sandbox erzwingt.

## Womit ich das getestet habe

| Punkt | Wert |
|---|---|
| Apps | Zwei iPhone-Apps (SwiftUI) plus eine Test-Store-App in einem RevenueCat-Projekt |
| Pass-Arten | Consumable 7-Day, 15-Day, 30-Day; Non-Consumable Lifetime |
| Credits | Virtual Currencies `WEEK_CREDITS`, `HALF_CREDITS`, `MONTH_CREDITS`, `LIFE_CREDITS` (plus eine ausgemusterte Tagespass-Währung) |
| Server | Next.js mit Better Auth, Postgres, eine RevenueCat-Webhook-Route |
| Tooling | `rc`-CLI (die Kommandozeile von RevenueCat), gesteuert von Claude Code |
| Platzhalter | `<project-id>`, `prod_<id>`, `pkg_<id>`, `app.example.editor` |

## Schritt 1: Überall dieselbe App User ID nutzen

Konfiguriere RevenueCat in jeder App mit deiner eigenen Konto-ID, nicht mit einer anonymen. Dann gehört jeder Kauf zum Konto, egal welche App ihn ausgelöst hat.

```swift
// After sign-in. The public SDK key is the only key in the app.
Purchases.configure(withAPIKey: publicSDKKey, appUserID: account.id)
Purchases.shared.attribution.setAttributes(["app": "editor-ios"])
```

Nach dem ersten Kauf solltest du den Kunden in RevenueCat unter deiner Konto-ID sehen. Siehst du `$RCAnonymousID:...`, ist der Kauf vor dem Login passiert. Mein Server ignoriert anonyme IDs, also verlang einen Login, bevor du die Paywall zeigst.

## Schritt 2: Pro Pass-Laufzeit eine Währung anlegen

Eine Virtual Currency ist ein Guthaben, das RevenueCat pro Kunde führt und das über **Product Grants** gefüllt wird: "Wenn Produkt X gekauft wird, addiere N Einheiten". Ich habe pro Pass-Laufzeit eine Währung angelegt, weil der Server am Währungscode erkennt, wie lange der Pass gilt:

```ts
const PASS_DURATION_MS = {
  WEEK_CREDITS: 7 * DAY,
  HALF_CREDITS: 15 * DAY,
  MONTH_CREDITS: 30 * DAY,
}; // LIFE_CREDITS never expires
```

Als ich einen 15-Day-Pass ergänzt habe, hieß das: eine neue Währung, angelegt mit dem Raw-API-Befehl der CLI:

```bash
rc api POST /projects/<project-id>/virtual_currencies --body '{
  "code": "HALF_CREDITS",
  "name": "15-Day Pass Credits",
  "description": "15-Day Pass credits in hundredths; 100 units equals one displayed credit.",
  "product_grants": [
    { "product_ids": ["prod_<editor-15day>", "prod_<test-15day>"], "amount": 18000, "expire_at_cycle_end": false }
  ]
}'
```

Du bekommst die Währung als JSON mit `"state":"active"` zurück. `18000` Einheiten sind 180 Credits.

## Schritt 3: Jeder App mit eigenen Grants eine eigene Menge geben

Nach dem [Neupreisen der Passes](/blogs/price-in-app-credit-passes-apple-cut) gibt der 7-Day-Pass der neuen App 90 Credits, während der der älteren App weiter 250 gibt (Beispielwerte, nicht meine echten). Beide sind "Credits des 7-Tage-Passes", also bleiben beide in `WEEK_CREDITS`, als zwei Grants:

![Diagramm mit Beispielwerten: vier Währungen mit ihren Product Grants. WEEK_CREDITS hat den 7-Day- und Test-Produkt von App A mit 25000 Einheiten (250 Credits) und den 7-Day von App B mit 9000 (90 Credits). HALF_CREDITS, neu für den 15-Day-Pass, hat den 15-Day und das Test-Produkt von App B mit 18000 (180 Credits). MONTH_CREDITS hat den 30-Day und das Test-Produkt von App A mit 25000 (250 Credits) und den 30-Day von App B mit 27000 (270 Credits). LIFE_CREDITS hat die Lifetime-Produkte beider Apps und das Test-Produkt mit 120000 (1.200 Credits). Der Währungscode sagt dem Server, wie lange der Pass gilt; der Grant sagt RevenueCat, wie viele Credits. Eine neue Pass-Laufzeit bekommt eine neue Währung; eine andere Menge für eine App bekommt einen neuen Grant in derselben Währung.](https://cdn.prosamik.com/blogs/revenuecat-virtual-currency-shared-credits/product-grants-per-app-20261201b.webp)

```bash
rc api POST /projects/<project-id>/virtual_currencies/WEEK_CREDITS --body '{
  "product_grants": [
    { "product_ids": ["prod_<appA-7day>", "prod_<test-7day>"], "amount": 25000, "expire_at_cycle_end": false },
    { "product_ids": ["prod_<appB-7day>"], "amount": 9000, "expire_at_cycle_end": false }
  ]
}'
```

**Das Update ersetzt die ganze Grant-Liste.** Lies zuerst die aktuellen Grants (`rc api GET /projects/<project-id>/virtual_currencies`), füge deine Änderung hinzu und schick alles zurück. Schickst du nur den neuen Grant, hören die Produkte der anderen App auf, Credits zu vergeben.

Die Regel, bei der ich gelandet bin: Eine neue Pass-**Laufzeit** bekommt eine neue Währung; eine andere **Menge** für eine App bekommt einen neuen Grant innerhalb derselben Währung.

## Schritt 4: Produkte, Packages und Entitlement verdrahten

Jedes Produkt muss außerdem in ein Package des Offerings, das die App zeigt, und ans Entitlement gehängt werden. Mit `rc` sind das ein paar Befehle:

```bash
P=<project-id>
rc products create --project-id $P --store-id app.example.editor.15daypass \
  --type consumable --app-id <app-B-id> --display-name "15-Day Pass" --json --no-input
rc packages create <offering-id> --project-id $P --lookup-key '$rc_custom_15_day_pass' \
  --display-name "15-Day Pass" --json --no-input
rc packages attach <package-id> prod_<editor-15day> prod_<test-15day> --project-id $P --json --no-input
rc entitlements attach <entitlement-id> prod_<editor-15day> prod_<test-15day> --project-id $P --json --no-input
```

Um ein Produkt aus einer App zu entfernen, ohne das Package zu löschen, das andere Apps nutzen, löst du es per detach: `rc packages detach <package-id> prod_<old-day-pass> --project-id $P`. So hat die neue App ihren Day-Pass verloren, während die ältere App ihren eigenen weiter verkauft hat.

## Schritt 5: Webhook-Events auf deinem Server in Credits umwandeln

Füg in RevenueCat einen Webhook zu deinem Server hinzu, mit einem Wert für den Authorization-Header. Der Server prüft ihn, ignoriert alles außer Käufen und vertraut einem Grant nur, wenn das Produkt auf dieselbe Währung gemappt ist:

```ts
if (!authorized(request)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
const event = payload.event;
if (event.type !== "VIRTUAL_CURRENCY_TRANSACTION" || event.source !== "in_app_purchase") {
  return NextResponse.json({ received: true, ignored: true });
}
for (const adj of event.adjustments ?? []) {
  const code = adj.currency?.code;
  if (adj.amount > 0 && passCurrencyForProduct(event.product_id) === code) {
    await recordPassPurchase({ eventId: `${event.id}:${code}`, userId, currencyCode: code, productId: event.product_id });
  }
}
// then grant adj.amount / 100 credits, keyed on `${event.id}:${code}` so a retry can't double-grant
```

Ein paar Details, die zählen:

- **Vergleich das Secret in konstanter Zeit** (`timingSafeEqual`) und lehne einen fehlenden Header ab.
- **Ignorier Expirations.** Credits in meinen Apps laufen über, deshalb gibt nur `source: in_app_purchase` Zugang und Credits.
- **Behandle Rückerstattungen.** Eine Rückerstattung kommt als `CANCELLATION` mit dem Grund `CUSTOMER_SUPPORT` plus einer negativen Währungsanpassung. Lass den Pass für diese Transaktion auslaufen, statt die Zeile zu löschen, damit ein wiederholtes Kauf-Event ihn nicht erneut anlegen kann.
- **Mach jeden Schreibvorgang idempotent** über die Event-ID. RevenueCat wiederholt fehlgeschlagene Zustellungen.

Das Mapping ist eine schlichte Liste von Produkt-IDs (sowohl die `prod_`-IDs von RevenueCat als auch Store-Identifier) auf Währungscodes:

```ts
const PASS_PRODUCTS: ReadonlyArray<readonly [string, PassCurrency]> = [
  ["prod_<appB-7day>", "WEEK_CREDITS"],
  ["app.example.editor.7daypass", "WEEK_CREDITS"],
  ["prod_<appB-15day>", "HALF_CREDITS"],
  ["app.example.editor.15daypass", "HALF_CREDITS"],
  // ... every product in every app, plus Test Store products
];
```

Als Sicherheitsnetz gleicht der Server außerdem ab: Bei einer Guthaben-Abfrage (höchstens alle fünf Minuten pro Nutzer) listet er die Käufe des Kunden über die RevenueCat-REST-API auf und trägt nach, was er verpasst hat. Das Mapping braucht er trotzdem, also rettet dich das nicht vor Schritt 6.

## Schritt 6: Neue Produkte ins Mapping eintragen, bevor du auslieferst

Diesen Fehler habe ich wirklich gemacht. Nachdem ich die Produkte und Grants der neuen App angelegt hatte, schrieb der Agent: "the server's product-to-pass list needs the new iPhone product IDs, that goes into the same change you'll deploy". Er hat die Zeilen aufgelistet und nie hinzugefügt.

Am nächsten Tag habe ich den Server deployed, und ein Check danach zeigte: Die Produkt-IDs der neuen App fehlten noch in der Mapping-Datei. Der Agent hatte sie in seinen Bericht geschrieben, nicht in den Code. Ich habe ihm gesagt, er soll die Änderung machen. Bis dahin hätte ein Pass aus der neuen App den Nutzer belastet, RevenueCat hätte die Währung vergeben, und mein Server hätte es ignoriert, weil das Produkt nicht in der Liste stand. Der Fix waren acht Zeilen in der Mapping-Datei und ein Deploy.

Seitdem ist meine Checkliste für jedes neue Produkt:

1. Produkt in App Store Connect.
2. Produkt in RevenueCat, in einem Package und am Entitlement.
3. Produkt in einem Währungs-Grant mit der richtigen Menge.
4. **Produkt-ID und Store-Identifier im Server-Mapping, deployed.**
5. Ein Sandbox-Kauf, bei dem die Credits ankommen.

## Schritt 7: Mit dem Test Store testen, dann mit der Sandbox

Mit dem Test Store von RevenueCat kannst du Käufe ohne App Store Connect testen: ein Kaufdialog, nichts wird abgebucht. Debug-Builds nutzen den Test-Store-Key und Release-Builds den App-Store-Key, mit einem Launch-Argument, das in Debug die echte Sandbox erzwingt:

```swift
private static var apiKey: String {
    #if DEBUG
    if !ProcessInfo.processInfo.arguments.contains("-appStoreSandbox") { return testStorePublicKey }
    #endif
    return appStorePublicKey
}
```

Test-Store-Produkte sind eigene Produkte, sie brauchen also eigene Grants und eigene Zeilen im Server-Mapping (deshalb steht in den Diagrammen "Test-Produkt" in jedem Grant). Lies das Guthaben nach einem Kauf ein paar Mal vom Server neu, denn der Webhook kommt einen Moment später an.

## Was zuerst schiefging

| Symptom | Ursache | Fix |
|---|---|---|
| `http_error: upstream returned a non-JSON HTTP 405 response (Method Not Allowed)` | Eine Währung mit `rc api PATCH` aktualisiert | `POST` an denselben Währungspfad schicken |
| JSON-Parse-Fehler, dann `rc api --help` | `--data` für den Request-Body benutzt | `rc api` nimmt `--body` (einen JSON-String, `@file` oder `@-` für stdin) |
| `parameter_error: '' is too short` | In zsh teilt `set -- $pair` einen String nicht in Wörter, also war die Package-ID leer | In zsh `set -- ${=pair}` nutzen oder ein Bash-Array |
| `unknown flag: --product-id` | Einen Flag für `rc packages attach` geraten | IDs sind positional: `rc packages attach <package-id> <product-id>...` |
| `requires at least 2 arg(s), only received 1` | Dasselbe zsh-Problem mit der Wortteilung | Wieder `${=pair}` |
| Ein Pass aus der neuen App würde keine Credits bringen | Produkt-IDs standen in einem Bericht, aber nie im Server-Mapping, und der Deploy ging ohne sie raus | Eintragen, erneut deployen und einen Sandbox-Kauf testen |
| "Warum gibt es kein neues Projekt?" | Die zweite App wurde absichtlich ins Projekt der ersten gepackt | Ein Projekt pro Account-System; benenn es um, wenn der Name verwirrt |

## Fehlerbehebung

| Symptom | Ursache | Fix |
|---|---|---|
| Kauf klappt, keine Credits | Produkt steht in keinem Währungs-Grant | Mit `rc api GET /projects/<project-id>/virtual_currencies` nach der Produkt-ID suchen |
| Credits in RevenueCat vergeben, nicht auf deinem Server | Produkt nicht im Server-Mapping oder Webhook-Auth fehlgeschlagen | Mapping und Webhook-Zustelllog in RevenueCat prüfen |
| Webhook liefert 500 "did not map to a user" | Kauf unter einer anonymen App User ID | RevenueCat nach dem Login mit der Konto-ID konfigurieren |
| Der Pass der anderen App vergibt nichts mehr | Ein Währungs-Update hat ihre Grant-Liste ersetzt | Die komplette Grant-Liste neu senden, inklusive der Produkte jeder App |
| Credits doppelt | Wiederholter Webhook zweimal verarbeitet | Jeden Schreibvorgang auf Event-ID plus Währung keyen |
| Debug-Käufe erreichen nie die App-Store-Sandbox | Debug-Builds nutzen den Test-Store-Key | Mit `-appStoreSandbox` starten (oder deinem Äquivalent) |

## Sicherheit

- **Liefere nur öffentliche SDK-Keys aus.** Die App hält den öffentlichen Key von RevenueCat; das Secret der REST-API und das Webhook-Secret liegen auf dem Server. Siehe [Secrets aus einer iOS-App heraushalten](/blogs/keep-secrets-out-of-ios-app-ai-coding-agents).
- **Authentifiziere den Webhook.** Prüf den Authorization-Header in konstanter Zeit und antworte ohne ihn mit 401.
- **Vertrau dem Mapping, nicht dem Event allein.** Vergib einen Pass nur, wenn das Produkt auf dieselbe Währung gemappt ist, die das Event angepasst hat.
- **Halte Credits serverseitig.** Die App liest das Guthaben von deinem Server und entscheidet nie selbst darüber.
- **Begrenz die CLI.** Nimm einen RevenueCat-Key, der auf das Projekt beschränkt ist, an dem der Agent arbeitet.

## Wenn du dafür einen KI-Agenten nutzt

- **Lass ihn zuerst den Zustand lesen.** Er soll Produkte, Packages und Währungen auflisten, bevor er etwas ändert, und die komplette Grant-Liste ausgeben, die er senden will.
- **Lass ihn destruktive Befehle zeigen.** Produkte lösen, Packages löschen oder Grants ersetzen sollte erst angezeigt und freigegeben werden.
- **Sag ihm, er soll das Mapping bearbeiten, nicht beschreiben.** "Füg diese Zeilen hinzu" und "zeig mir den Diff" schlägt "diese Zeilen müssen ergänzt werden".
- **Füg nie RevenueCat-Secret-Keys in den Chat ein.** Log die CLI über ihren eigenen Auth-Flow ein.

```text
Check my RevenueCat setup for shared credits. Read only; don't change anything.
1. With the rc CLI, list the project's apps, products, packages per offering and virtual currencies with their product grants.
2. For every product in an offering, confirm it is in exactly one currency grant and report the amount in credits (units / 100).
3. Open my server's product-to-currency mapping at <path>. Report every RevenueCat product ID or store identifier that is in a grant but missing from the mapping, and every mapped product whose currency differs from its grant.
4. Report anything sold under an anonymous app user ID if the API shows it.
Report each step as OK or the exact problem. Don't change anything else.
```

## Häufige Fragen

### Können zwei iOS-Apps ein RevenueCat-Projekt teilen?

Ja. Füg beide App-Store-Apps in ein Projekt ein und nimm in beiden dieselbe App User ID (deine Konto-ID). Käufe aus beiden Apps gehören dann zum selben Kunden.

### Ein oder zwei RevenueCat-Projekte für mehrere Apps?

Eins, wenn die Apps Konten und Credits teilen. Zwei nur bei getrennten Konten oder getrennter Abrechnung, denn zwei Projekte bedeuten doppelte Produkte, Entitlements und Offerings und einen zweiten Webhook.

### Kann dieselbe Virtual Currency pro App unterschiedliche Mengen vergeben?

Ja. Eine Währung hat eine Liste von Product Grants, jeder mit eigenen Produkt-IDs und eigener Menge. Pack die Produkte jeder App in einen eigenen Grant.

### Wie aktualisiere ich eine Virtual Currency mit der rc-CLI?

Nimm `rc api POST /projects/<project-id>/virtual_currencies/<CODE> --body '<json>'`. `PATCH` hat bei mir 405 geliefert. Die `product_grants` im Body ersetzen die bestehende Liste, also nimm jeden Grant mit.

### Warum hat ein Kauf keine Credits gebracht?

Meistens, weil das Produkt in keinem Währungs-Grant steht oder nicht im Produkt-Mapping deines Servers. Prüf beides und schau dann ins Webhook-Zustelllog in RevenueCat.

### Was ist der RevenueCat Test Store?

Ein RevenueCat-Store zum Testen von Käufen ohne App Store Connect: Du bekommst einen Kaufdialog, und nichts wird abgebucht. Er hat einen eigenen Key und eigene Produkte, die eigene Grants und Mapping-Einträge brauchen.

### Sollten Credits in RevenueCat oder auf meinem Server liegen?

Das Guthaben kann in der Virtual Currency von RevenueCat liegen, aber dein Server sollte entscheiden, was ein Kauf vergibt und was eine Aktion kostet. Mein Server speichert jeden Pass und spiegelt die Credits, sodass Web und beide Apps eine Zahl von ihm lesen.

## Nächste Schritte

Wie viele Credits jeder Pass geben sollte, liest du in [So bepreist du In-App-Credit-Passes, ohne draufzuzahlen](/blogs/price-in-app-credit-passes-apple-cut). Die In-App-Käufe selbst legst du an wie in [App in App Store Connect einrichten, wenn die API nicht mitspielt](/blogs/app-store-connect-api-iap-territories-browser-fallback). Die RevenueCat-Basics findest du im [RevenueCat-Dashboard-Tutorial](/blogs/revenuecat-tutorial-for-ios-dashboard-setup) und im [Guide zum RevenueCat MCP Server](/blogs/revenuecat-mcp-server-setup-paywalls-swiftui). Die Apps mit diesem Setup gehören zu [Subclip](subclip:inline-shared-credits).

Ob ein Guide wie dieser rankt und in KI-Antworten zitiert wird, trackt [Rankizz](rankizz:inline-guide-tracking) über Keywords und KI-Suchzitate.
