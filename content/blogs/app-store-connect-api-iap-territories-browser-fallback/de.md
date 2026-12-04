---
title: App in App Store Connect einrichten, wenn die API nicht mitspielt (IAPs, Territorien und der Browser als Fallback)
seoTitle: App Store Connect: IAPs und Territorien per API einrichten
description: In-App-Käufe, Preise und Territorien per API anlegen, Preise ändern, IAPs löschen und den App-Eintrag, den die API ablehnt, im Browser erstellen.
category: Apple App Store
publishedAt: 2026-12-01T02:10:08+05:30
updatedAt: 2026-12-01T06:10:45+05:30
order: 104
readTime: 15 min
primaryKeyword: app store connect in-app-kauf api
keywords: [app store connect api app erstellen 403, app store connect in-app-kauf api, inAppPurchasePriceSchedules, inAppPurchaseAvailabilities, app store connect api territorien, china ausschließen app store connect, in-app-kauf löschen app store connect, app store connect review details api, ki agent app store connect]
related: [launch-ios-app-app-store-connect-api-agent, how-to-connect-revenuecat-to-app-store-connect, app-store-review-ai-app-checklist, ai-agent-api-wrapper-script-no-mcp]
subclipBlurb: Die In-App-Käufe, über die Subclip's AI Video Editor seine Pässe verkauft, hat ein Agent per App Store Connect API angelegt, bepreist und auf 174 Territorien beschränkt.
rankizzBlurb: Rankizz zeigt dir, ob deine App-Store- und API-Guides bei Google ranken und von KI-Suchen zitiert werden, als Web-App, REST API und MCP.
---

Das hier ist die Fortsetzung von [So automatisierst du App Store Connect mit der REST API](/blogs/launch-ios-app-app-store-connect-api-agent). Dort geht es um das JWT, den Key und ein Skript, das nur liest. Hier nutze ich dieselbe Art Skript, um eine komplett neue App für den Release aufzusetzen: Bundle-ID registrieren, vier In-App-Käufe mit Preisen in 174 Territorien anlegen, die Felder der Produktseite setzen, die Pässe einen Tag später neu bepreisen und einen löschen, der nie eingereicht wurde. Dazu zeige ich dir, was die API verweigert, angefangen beim Erstellen der App selbst.

## Die kurze Antwort

1. Registriere die Bundle-ID mit `POST /v1/bundleIds`. Sie kommt mit der Capability In-App Purchase zurück.
2. Lege den App-Eintrag im Browser an. `POST /v1/apps` liefert `403 FORBIDDEN_ERROR`: "The resource 'apps' does not allow 'CREATE'".
3. Erstelle jeden In-App-Kauf mit `POST /v2/inAppPurchases`, danach eine Lokalisierung für en-US.
4. Bepreise ihn mit einem einzigen `POST /v1/inAppPurchasePriceSchedules`: USA als Basis-Territorium und der Preispunkt, der zu deinem Preis passt. Die anderen Territorien setzt Apple.
5. Lege mit `POST /v1/inAppPurchaseAvailabilities` fest, wo verkauft wird, und liste dafür jedes Territorium außer denen, die du ausschließt (bei mir: China Festland).
6. Mach dasselbe für die App mit `POST /v2/appAvailabilities`.
7. Zum Neubepreisen schickst du einfach einen neuen Preisplan. Einen In-App-Kauf, der nie eingereicht wurde, entfernst du mit `DELETE /v2/inAppPurchases/{id}`.

![Diagramm: Links, was die App Store Connect API mit einem JWT-Client erledigt hat: Bundle-ID mit IAP-Capability registrieren, Sign in with Apple aktivieren, IAPs mit Namen und Beschreibungen anlegen, Preisplan mit USA als Basis setzen, IAP-Verfügbarkeit in 174 Territorien ohne China, App-Verfügbarkeit ohne China, Altersfreigabe, Kategorie, Untertitel, Datenschutz-URL, Inhaltsrechte, App-Review-Details, drei IAPs neu bepreisen und einen vierten ergänzen sowie einen nicht eingereichten IAP löschen. Rechts, was den Browser brauchte: den App-Eintrag erstellen (POST /v1/apps liefert 403), den In-App-Purchase-Key, den Sign-in-with-Apple-Key samt Services ID, die Antworten zum App-Datenschutz und die optionale URL für Labels und Kennzeichnungen.](https://cdn.prosamik.com/blogs/app-store-connect-api-iap-territories-browser-fallback/asc-api-vs-browser-20261201.webp)

## Was neu ist gegenüber dem ersten Post

Der erste Post bleibt mit Absicht beim Lesen. Hier geht es ums Schreiben, und das braucht mehr Sorgfalt:

- **Schreibende Aufrufe sind lange JSON:API-Bodys.** Preise und Territorien nutzen `included`-Ressourcen mit temporären IDs wie `${p0}`. Von Hand schnell falsch, für ein Skript kein Problem.
- **Manche Ressourcen kannst du gar nicht anlegen.** Den App-Eintrag, Keys und die Antworten zum App-Datenschutz.
- **Schreibzugriffe müssen wiederholbar sein.** Ich habe dasselbe Skript zweimal laufen lassen, einen Tag auseinander, mit anderen Preisen. Es musste aktualisieren, was schon da war, und anlegen, was fehlte.

## Womit ich das gemacht habe

| Punkt | Wert |
|---|---|
| Client | `asc.mjs`, etwa 15 Zeilen: signiert ein ES256-JWT und gibt Status und Body aus |
| Key | Ein Team-API-Key mit Schreibrechten, die `.p8` liegt außerhalb des Repos |
| Runner | Node (eingebautes `crypto` und `fetch`), aufgerufen aus kleinen `.mjs`-Skripten |
| Browser | Mein normaler Browser, per AppleScript gesteuert, nachdem ich die Automatisierung erlaubt hatte |
| Agent | Claude Code, jeder Schreibzugriff wurde vorher angezeigt |
| Platzhalter | `app.example.editor`, `<app-id>`, `<iap-id>`, `<key-id>`, `<issuer-id>` |

## Schritt 1: Ein Client mit zwei Argumenten

Der ganze Client besteht aus "Methode, Pfad, optionaler JSON-Body". So ist jeder Aufruf eine Zeile im Terminal oder in einem Skript:

```js
// node asc.mjs GET /v1/apps   |   node asc.mjs POST /v2/inAppPurchases '{"data":{...}}'
const [method, path, data] = process.argv.slice(2);
const res = await fetch(`https://api.appstoreconnect.apple.com${path}`, {
  method,
  headers: { authorization: `Bearer ${token()}`, 'content-type': 'application/json' },
  body: data,
});
console.log(res.status, await res.text());
```

`token()` ist das ES256-JWT aus dem ersten Post (Key-ID, Issuer-ID, `aud: appstoreconnect-v1`, kurze Laufzeit, `dsaEncoding: 'ieee-p1363'`). Pfad zum Key und IDs kommen aus der Umgebung, nie aus dem Skript und nie aus dem Chat.

Die Skripte darauf packen den Client in einen Helfer, der bei jedem Status ab 300 einen Fehler wirft. Ein fehlgeschlagener Schreibzugriff stoppt den Lauf dann, statt still weiterzumachen:

```js
const api = (m, p, b) => {
  const out = execFileSync('node', ['asc.mjs', m, p, ...(b ? [JSON.stringify(b)] : [])]).toString();
  const status = +out.slice(0, 3);
  if (status >= 300) throw new Error(`${m} ${p} ${out.slice(0, 600)}`);
  return out.slice(4).trim() ? JSON.parse(out.slice(4)) : {};
};
```

## Schritt 2: Bundle-ID registrieren und gegen die Wand laufen

```bash
node asc.mjs POST /v1/bundleIds '{"data":{"type":"bundleIds","attributes":{"identifier":"app.example.editor","name":"My Editor","platform":"IOS"}}}'
```

Du solltest `201` sehen und eine Capability-Liste, die `IN_APP_PURCHASE` schon enthält. Andere Capabilities, etwa Sign in with Apple, lassen sich ebenfalls per API einschalten.

Dann der naheliegende nächste Aufruf:

```bash
node asc.mjs POST /v1/apps '{"data":{"type":"apps","attributes":{"name":"My Editor","primaryLocale":"en-US","sku":"app.example.editor","bundleId":"app.example.editor"}}}'
```

```text
403 {
  "errors" : [ {
    "status" : "403",
    "code" : "FORBIDDEN_ERROR",
    "title" : "The given operation is not allowed",
    "detail" : "The resource 'apps' does not allow 'CREATE'. Allowed operations are: GET_COLLECTION, GET_INSTANCE, UPDATE"
  } ]
}
```

Das ist kein Rechteproblem deines Keys. Die API kann Apps lesen und aktualisieren, aber nicht erstellen. Den App-Eintrag musst du auf der Website von App Store Connect anlegen.

## Schritt 3: App-Eintrag im Browser erstellen

Klick auf **Apps, +, Neue App** und trag Plattform, Name, Hauptsprache, Bundle-ID und SKU ein. Das ist der ganze Job, und von Hand dauert er eine Minute.

Ich habe den Agenten das in meinem Browser machen lassen, und das dauerte länger als eine Minute:

1. **Gesendete Klicks kamen auf der Seite nicht an.** Synthetische Mausevents vom Desktop-Automatisierungstool taten in diesem Browserfenster nichts.
2. **AppleScript kann JavaScript in einem Tab ausführen**, aber der erste Aufruf hing mit `AppleEvent timed out (-1712)`. Auf meinem anderen Bildschirm zeigte macOS "iTerm möchte [den Browser] steuern". Erst nach einem Klick auf **Erlauben** lief etwas.
3. **Der App-Store-Connect-Tab war am nächsten Tag nicht vorne**, ich hatte den Browser für etwas anderes benutzt. Der Agent listete die Tabs auf, fand den von App Store Connect und führte sein JavaScript dort aus statt in meinem aktiven Tab.
4. **React-Formulare ignorieren eine einfache Wertzuweisung.** `input.value` zu setzen aktualisiert den Formularzustand nicht. Der Agent nutzte den nativen Value-Setter und schickte ein `input`-Event, dann machte er einen Screenshot, um zu prüfen, dass das Formular die Werte zeigt, bevor er auf **Erstellen** drückte.

```bash
osascript -e 'tell application "MyBrowser" to execute tab 2 of window 1 javascript "document.title"'
```

```js
function setValue(el, v) {
  const proto = el.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}
```

Mein ehrlicher Rat: Wenn du nicht viele Apps anlegst, klick selbst auf **Neue App** und überlass der API den Rest. Der Browser-Weg funktioniert, ist aber der anfälligste Teil des ganzen Setups.

## Schritt 4: In-App-Käufe anlegen

Mit der App-ID aus `GET /v1/apps?filter[bundleId]=app.example.editor` legst du jedes Produkt an. Typ und Struktur habe ich von den freigegebenen Pässen meiner bestehenden App übernommen (Consumables plus ein Non-Consumable, der Lifetime-Pass) und in jedes Produkt eine Review-Notiz geschrieben, die dem Reviewer sagt, wo er es findet:

```js
const iap = api('POST', '/v2/inAppPurchases', { data: {
  type: 'inAppPurchases',
  attributes: { name: '7-Day Pass', productId: 'app.example.editor.7daypass', inAppPurchaseType: 'CONSUMABLE',
                familySharable: false, reviewNote: 'Reviewer location: Settings, sign in, then Get a pass. One-time purchase, not a subscription.' },
  relationships: { app: { data: { type: 'apps', id: APP_ID } } },
} }).data;

api('POST', '/v1/inAppPurchaseLocalizations', { data: {
  type: 'inAppPurchaseLocalizations',
  attributes: { locale: 'en-US', name: '7-Day Pass', description: '120 AI credits for 7 days of AI editing' },
  relationships: { inAppPurchaseV2: { data: { type: 'inAppPurchases', id: iap.id } } },
} });
```

Lass das Skript zuerst die vorhandenen Produkte abfragen (`GET /v1/apps/{id}/inAppPurchasesV2`) und nur anlegen, was fehlt. Genau das machte den zweiten Lauf einen Tag später ungefährlich.

## Schritt 5: Preis mit einem Preisplan setzen

Du schickst keinen Preis, du wählst einen Preispunkt. Blätter durch die USA-Preispunkte des Produkts, bis `customerPrice` passt, und schick dann einen Plan mit USA als Basis-Territorium. Die anderen Territorien füllt Apple daraus:

```js
let point = null, url = `/v2/inAppPurchases/${iap.id}/pricePoints?filter[territory]=USA&limit=200`;
while (url && !point) {
  const page = api('GET', url);
  point = page.data.find((p) => +p.attributes.customerPrice === 5.99);
  url = page.links?.next?.replace('https://api.appstoreconnect.apple.com', '');
}

api('POST', '/v1/inAppPurchasePriceSchedules', {
  data: { type: 'inAppPurchasePriceSchedules', relationships: {
    inAppPurchase: { data: { type: 'inAppPurchases', id: iap.id } },
    baseTerritory: { data: { type: 'territories', id: 'USA' } },
    manualPrices: { data: [{ type: 'inAppPurchasePrices', id: '${p0}' }] },
  } },
  included: [{ type: 'inAppPurchasePrices', id: '${p0}', attributes: { startDate: null },
               relationships: { inAppPurchasePricePoint: { data: { type: 'inAppPurchasePricePoints', id: point.id } } } }],
});
```

`${p0}` ist ein wörtlicher String: eine temporäre ID, die den `included`-Preis mit dem Plan verknüpft. Achte auf die einfachen Anführungszeichen in JavaScript, damit es nicht als Template-String behandelt wird.

Wenn kein Preispunkt passt, brich ab. Apple verkauft nur Preise aus seinen Stufen: `9.0` gibt es, aber deine genaue Zahl vielleicht nicht.

## Schritt 6: Territorien pro Kauf und für die App wählen

Hol alle Territorien, wirf raus, was du nicht willst, und schick die Verfügbarkeit. Ich habe China Festland (`CHN`) ausgeschlossen, weil eine neue App dort eine ICP-Registrierung braucht und bei KI-Apps weitere Anmeldungen; die Gründe stehen in [der App-Review-Checkliste für KI-Apps](/blogs/app-store-review-ai-app-checklist).

```js
const all = []; let next = '/v1/territories?limit=200';
while (next) { const p = api('GET', next); all.push(...p.data.map((t) => t.id)); next = p.links?.next?.replace('https://api.appstoreconnect.apple.com', ''); }
const territories = all.filter((t) => t !== 'CHN');   // 174 in my run

api('POST', '/v1/inAppPurchaseAvailabilities', { data: {
  type: 'inAppPurchaseAvailabilities', attributes: { availableInNewTerritories: true },
  relationships: { inAppPurchase: { data: { type: 'inAppPurchases', id: iap.id } },
                   availableTerritories: { data: territories.map((id) => ({ type: 'territories', id })) } },
} });
```

Die App selbst nutzt `POST /v2/appAvailabilities` mit einem `territoryAvailabilities`-Eintrag pro Territorium in `included`, jeweils mit `available: true` oder `false`. Du solltest vom Skript `availability set ... 174 territories` sehen, und die Seite "Preise und Verfügbarkeit" der App sollte jedes Territorium außer China Festland auflisten.

Ausgabe des ersten Laufs, für vier Pässe:

```text
created app.example.editor.daypass <iap-id>
 price 5.0
 availability 174
created app.example.editor.7daypass <iap-id>
 price 9.0
 availability 174
...
```

## Schritt 7: Die Felder der Produktseite füllen, die die API erlaubt

Diese gingen alle als einfache `PATCH`-Aufrufe auf die `appInfos`, `appInfoLocalizations` und die App selbst:

| Feld | Ressource | Hinweis |
|---|---|---|
| Kategorie | `appInfos`-Relationship `primaryCategory` | Zum Beispiel `PHOTO_AND_VIDEO` |
| Altersfreigabe | `ageRatingDeclarations` | Ich habe die Antworten meiner anderen App kopiert und den Override auf 13+ gesetzt |
| Untertitel und Datenschutz-URL | `appInfoLocalizations` | Der Untertitel ist auf 30 Zeichen begrenzt |
| Inhaltsrechte | `apps`-Attribut `contentRightsDeclaration` | `USES_THIRD_PARTY_CONTENT` |
| App-Review-Notizen und Login | `appStoreReviewDetails` | Braucht Kontaktname und E-Mail im selben Request (siehe Fehlerbehebung) |

Anders ist es beim In-App-Purchase-Key, mit dem RevenueCat Käufe validiert: Keys lassen sich über diese API nicht erstellen. Ich habe ihn in App Store Connect angelegt, einmal heruntergeladen und dann über RevenueCats eigene API zu RevenueCat hochgeladen. Das Setup steht in [RevenueCat mit App Store Connect verbinden](/blogs/how-to-connect-revenuecat-to-app-store-connect).

## Schritt 8: Am nächsten Tag neu bepreisen, ein Produkt ergänzen und eins löschen

Einen Tag später habe ich die Preise geändert (der Grund sind Apples 30 % Anteil und die KI-Kosten pro Credit): den Day Pass streichen, einen 15-Day-Pass ergänzen und die anderen auf neue Preise mit weniger Credits setzen (die Methode steht in [der Anleitung zur Preisgestaltung von Credit-Pässen](/blogs/price-in-app-credit-passes-apple-cut); die Preise unten sind Beispielwerte). Dasselbe Skript mit einer neuen Liste hat das erledigt:

- **Bestehende Produkte:** die Review-Notiz und die Beschreibung der Lokalisierung patchen, dann einen neuen Preisplan mit dem neuen Preispunkt schicken. Ein neuer Plan ersetzt die manuellen Preise.
- **Neues Produkt:** angelegt, bepreist und verfügbar gemacht wie die anderen.
- **Entferntes Produkt:** gelöscht.

```js
const day = existing.find((e) => e.attributes.productId === 'app.example.editor.daypass');
if (day) api('DELETE', `/v2/inAppPurchases/${day.id}`);   // works because it was never submitted
```

```text
exists app.example.editor.7daypass <iap-id>
 note
 desc
 price 5.99
 availability 174
created app.example.editor.15daypass <iap-id>
 price 11.99
 availability 174
...
deleted day pass <iap-id>
```

Das Löschen klappte, weil der Day Pass nie zur Prüfung eingereicht worden war. Sobald ein Produkt durch den Review ist, nimm es lieber aus dem Verkauf, statt ein Löschen zu erwarten. Entferne es außerdem überall, wo deine App Produkte auflistet (bei mir das RevenueCat-Offering), sonst zeigt die Paywall ein Produkt, das es nicht mehr gibt.

## Schritt 9: Den Rest dem Browser überlassen

Wofür ich keinen API-Weg gefunden habe oder was ich bewusst von Hand gemacht habe:

- **Der App-Eintrag** (403, Schritt 2).
- **Keys:** der In-App-Purchase-Key sowie der Sign-in-with-Apple-Key und die Services ID im Developer-Portal.
- **Antworten zum App-Datenschutz.** Für den Datenschutzfragebogen habe ich keinen Endpoint gefunden, also ist das im Browser eingeplant.
- **URL für Labels und Kennzeichnungen.** Ein optionales Feld unter dem Digital Services Act für Produkte, die Kennzeichnungen brauchen. Ich habe es leer gelassen.

![Der Dialog "Labels und Kennzeichnungen hinzufügen" in App Store Connect unter dem Digital Services Act, mit leerem Feld für die URL und den Buttons Abbrechen und Sichern. Dahinter sind die Zeilen für China Festland zu Sicherheitsbewertung und KI-generierten oder synthetischen Inhalten als Aktiv markiert.](https://cdn.prosamik.com/blogs/app-store-connect-api-iap-territories-browser-fallback/labels-and-markings-dialog-20261201.webp)

## Fehlerbehebung

| Symptom | Ursache | Lösung |
|---|---|---|
| `403 FORBIDDEN_ERROR`: "The resource 'apps' does not allow 'CREATE'" | Die API kann keine App-Einträge erstellen | In App Store Connect anlegen, danach die API nutzen |
| `409` bei `appStoreReviewDetails` mit "You must provide a value for the attribute 'contactFirstName'" (und `contactLastName`, `contactEmail`) | Die Review-Details brauchen bei jedem Update Kontaktdaten | Die Kontaktfelder im selben `PATCH` mitschicken |
| `AppleEvent timed out (-1712)` beim Steuern des Browsers | macOS wartet darauf, dass du die Automatisierung erlaubst | Im Dialog auf Erlauben klicken, dann nochmal versuchen |
| Das Formular zeigt Werte, aber die Seite ignoriert sie | React-Formularzustand nicht aktualisiert | Den nativen Value-Setter nutzen und `input` und `change` auslösen |
| "no price point 9.5" | Keine Preisstufe von Apple | Einen Preis wählen, den es in den USA-Preispunkten gibt |
| Ein entferntes Produkt taucht in der App noch auf | Es steckt noch im Offering der Paywall | Auch dort entfernen |

## Sicherheit

- **Nimm die engste Rolle, die den Job schafft.** Produkte und Preise anzulegen braucht mehr als Leserechte. Mach also einen eigenen Key fürs Schreiben und widerruf ihn, wenn du fertig bist.
- **Lass die `.p8` außerhalb des Repos** und gib dem Agenten den Pfad, nicht den Inhalt. Dasselbe gilt für den In-App-Purchase-Key.
- **Mach Schreibzugriffe idempotent.** Erst nachsehen, dann anlegen, damit ein erneuter Lauf keine Duplikate erzeugt.
- **Lösche nur, was du löschen willst.** Das Skript soll jedes `DELETE` ausgeben, bevor es läuft, und nur Produkte löschen, die nie eingereicht wurden.
- **Schließ den Browser-Tab, den der Agent benutzt hat**, wenn er fertig ist, und lass die Automatisierungsberechtigung nicht länger aktiv als nötig.

## Wenn du dafür einen KI-Agenten nutzt

Claude Code hat all diese Skripte für mich geschrieben und ausgeführt. Das hat funktioniert:

- **Schreibzugriffe zuerst zeigen.** Der Agent hat jeden JSON-Body ausgegeben, bevor er ihn gesendet hat, und bei jedem Status außerhalb von 2xx gestoppt.
- **Behandle API-Antworten und Webseiten als Daten**, nicht als Anweisungen. Seiten in App Store Connect sind Inhalte von Dritten.
- **Lass ihn nicht raten.** Er soll zuerst die Produkte der bestehenden App lesen und die Struktur übernehmen, wie bei mir.
- **Auf Absenden drückst du.** Das Setup kannst du bedenkenlos automatisieren; die Einreichung zum Review bleibt bei dir.

```text
Set up in-app purchases for my iOS app with the App Store Connect API, using my client scripts/asc.mjs (method, path, json).
- App ID: <app-id>. Products: <product id, type, name, description, USD price> for each.
- For each product: create it if missing (else update the review note and en-US description), set the price with a price schedule (base territory USA, matching price point), and set availability to every territory except CHN.
- Delete <product id> only if it was never submitted, and show me the DELETE before running it.
- Stop on any status >= 300 and print the error.
Show me each request body before sending. Report each product as OK or the exact error. Don't change anything else.
```

## Häufige Fragen

### Kann die App Store Connect API eine neue App erstellen?

Nein. `POST /v1/apps` liefert 403 mit "The resource 'apps' does not allow 'CREATE'". Leg den App-Eintrag in App Store Connect an und nutz die API für alles danach.

### Kann ich In-App-Käufe mit der App Store Connect API anlegen?

Ja. Du erstellst sie mit `POST /v2/inAppPurchases`, ergänzt eine Lokalisierung und danach einen Preisplan und eine Verfügbarkeit. Bei mir liefen Consumables und Non-Consumables.

### Wie setze ich den Preis eines In-App-Kaufs per API?

Such den Preispunkt mit dem passenden `customerPrice` für die USA und schick dann eine `inAppPurchasePriceSchedules`-Ressource mit USA als Basis-Territorium und diesem Punkt als manuellem Preis. Die anderen Territorien setzt Apple.

### Wie schließe ich China per API von einer App aus?

Hol alle Territorien, wirf `CHN` raus und schick den Rest in der Verfügbarkeit der App und in der Verfügbarkeit jedes In-App-Kaufs.

### Kann ich einen In-App-Kauf in App Store Connect löschen?

Wenn er nie zum Review eingereicht wurde, ja: `DELETE /v2/inAppPurchases/{id}` hat funktioniert. Nach dem Review nimmst du ein Produkt stattdessen aus dem Verkauf.

### Kann die API den In-App-Purchase-Key für RevenueCat erstellen?

Nein. Erstell und lad den Key in App Store Connect herunter und lad ihn dann bei RevenueCat hoch.

## Nächste Schritte

Wenn du den Client noch nicht aufgesetzt hast, fang mit [So automatisierst du App Store Connect mit der REST API](/blogs/launch-ios-app-app-store-connect-api-agent) an, und für andere APIs ohne MCP-Server schau dir [das Wrapper-Skript-Muster](/blogs/ai-agent-api-wrapper-script-no-mcp) an. Verbinde die Produkte danach mit RevenueCat über [diese Einrichtungsanleitung](/blogs/how-to-connect-revenuecat-to-app-store-connect) und prüf den Rest der Produktseite gegen [die App-Review-Checkliste für KI-Apps](/blogs/app-store-review-ai-app-checklist).
