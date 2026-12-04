---
title: So zeigst du in deiner App sofort einen Preis an (lokale Berechnung, Server prüft nach)
seoTitle: So zeigst du in deiner App sofort einen Preis an
description: Bring deine Preisformel als geteilte reine Funktion mit gecachter, versionierter Config in die App, zeig Preise in Millisekunden und lass den Server beim Start nachrechnen.
category: Developer-Tools
publishedAt: 2026-12-01T06:28:42+05:30
updatedAt: 2026-12-01T06:28:42+05:30
order: 134
readTime: 13 min
primaryKeyword: sofortiger preis in app anzeigen
keywords: [preis sofort anzeigen, preisberechnung im client, geteilte preisfunktion, preis serverseitig prüfen, stale while revalidate config, versionierte preis config, geschwindigkeitsstufen presets, preisschätzung tooltip, letzte export einstellungen merken, electron preisberechnung]
related: [price-in-app-credit-passes-apple-cut, mobile-video-editor-rendering-native-webkit-cloud, revenuecat-virtual-currency-shared-credits]
subclipBlurb: Der Desktop-Videoeditor von Subclip zeigt die Cloud-Render-Preise für jede Geschwindigkeitsstufe, sobald du den Cloud-Tab öffnest, und der Server prüft den Preis noch einmal, wenn du auf Render drückst.
rankizzBlurb: Rankizz trackt, ob Engineering-Guides wie dieser bei Google ranken und von KI-Suchen zitiert werden, mit Web-App, REST-API und MCP-Server.
---

Wenn du einen Preis sofort anzeigen willst, berechne ihn in der App, statt den Server zu fragen. Pack die Preisformel in eine einzige reine Funktion, die App und Server gemeinsam importieren, liefere ihre Eingaben als kleine, gecachte Config mit Versionsnummer aus und lass den Server den Job beim Start des Auftrags noch einmal berechnen. Die Zahl in der App ist nur zur Anzeige da. Die Zahl vom Server wird abgebucht.

Das hier ist für alle, deren "Optionen wählen, Preis sehen"-Screen sich zäh anfühlt: Cloud-Exporte, KI-Generierung, Druckaufträge, Rechenjobs. Du bekommst das Muster, kurze TypeScript-Snippets, einen Paritätstest und die UI-Entscheidungen, die dabei dazukamen: Geschwindigkeits-Presets, Tooltips für Zeitschätzungen und gemerkte Einstellungen.

Der Text entstand aus einer echten Änderung in meinem Desktop-Videoeditor Subclip. Der Cloud-Export-Tab brauchte früher etwa 7,8 Sekunden, bis er erschien, und jede Änderung an Geschwindigkeit oder Auflösung wartete 5 bis 7 Sekunden auf eine neue Schätzung. Nach der Änderung erscheint der Tab nach etwa 26 ms, und alle vier Geschwindigkeitsstufen zeigen ihren Preis auf einmal. Die Raten und Credit-Beträge in diesem Beitrag sind Beispielwerte, nicht die von Subclip.

![Diagramm: Vorher fragt die Desktop-App die Web-API nach einer Schätzung, die Web-API prüft Sitzung und Guthaben und fragt dann einen Preisdienst, der kalt sein kann, nach einem Angebot. Der Cloud-Tab wartete etwa 7,8 Sekunden, danach 5 bis 7 Sekunden pro Änderung. Nachher führt die Desktop-App quote() mit einer gecachten Config in Version 7 aus und zeigt alle vier Stufen auf einmal; der Cloud-Tab öffnet in etwa 26 ms. Beim Start schickt die App den Job an den Server, der dasselbe quote() ausführt und die echte Zahl reserviert. Ein gestrichelter Pfeil zeigt, dass die Config im Hintergrund aktualisiert wird.](https://cdn.prosamik.com/blogs/instant-price-quote-local-server-recheck/quote-before-after-20261201.svg)

## Die kurze Antwort

1. Verschieb die Preisformel in ein gemeinsames Paket: `quote(job, config)`, rein, ohne Netzwerk, ohne Uhr, ohne Datenbank.
2. Halte jede Zahl, die die Formel braucht (Raten, Stufen-Einstellungen, Rundung), in einem Config-Objekt mit einem `version`-Feld. Liefere sie über genau einen Endpunkt aus.
3. Speicher in der App die letzte Config auf die Platte, rendere sofort daraus und aktualisiere sie im Hintergrund beim App-Start, beim Login und wenn der Screen sich öffnet.
4. Beim Start schickst du den Job und die Config-Version, mit der du gerechnet hast. Der Server führt dieselbe Funktion mit seiner aktuellen Config aus und reserviert seine eigene Zahl.
5. Ergänz einen Paritätstest, der viele Eingaben durch beide Kopien schickt und bei jedem Unterschied fehlschlägt.

```ts
// packages/pricing/src/quote.ts (the whole idea in one signature)
export function quote(job: JobInput, config: PricingConfig): Quote { /* pure math only */ }
```

## Womit ich das getestet habe

| Punkt | Wert |
|---|---|
| App | Electron-Desktop-App (Subclip), React-Renderer |
| Server | Next.js-API-Routen mit Postgres, dazu ein separater Render-Dienst auf Cloudflare |
| Geteilter Code | Ein TypeScript-Paket, das App und Server importieren |
| Netzwerk an meinem Schreibtisch | Etwa 1 Sekunde pro Request; selbst ein simpler Health-Check brauchte 0,95 s |
| Gemessen vorher | Cloud-Tab nach etwa 7,8 s sichtbar; 5 bis 7 s pro Schätzung |
| Gemessen nachher | Cloud-Tab nach etwa 26 ms sichtbar; Schätzungen aktualisieren sich im selben Frame |

## Warum der Preis so langsam kam

Der alte Ablauf machte bei jedem Dreh an einem Regler eine ganze Kette von Aufrufen:

1. Die App las die Projektdetails: Länge, Framerate, aufwendige Layer. Das dauerte etwa 0,03 Sekunden.
2. Sie rief die Schätzungs-Route der Web-API auf.
3. Die Web-API prüfte die Sitzung, las das Credit-Guthaben aus der Datenbank und fragte den Render-Dienst nach einem Preis. Der Dienst konnte kalt sein, wenn er länger nicht gelaufen war.
4. Die Antwort kam zurück, und die App zeichnete den Preis einer einzigen Stufe.

Fast die ganze Wartezeit waren Round Trips. Das Lesen des Projekts war nichts. Die Rechnung selbst war nichts. Obendrein blieb der Cloud-Tab versteckt, bis ein separater Config-Aufruf die Frage "ist Cloud-Rendering für diesen Account an" beantwortet hatte, und die App behielt diese Antwort nur eine Minute, die Wartezeit kam also oft zurück.

Nichts davon musste der Server erledigen, um einen Preis anzuzeigen. Der Server wird nur gebraucht, um einen Preis abzubuchen.

## Schritt 1: Den Preis zu einer reinen Funktion machen

Eine reine Funktion nimmt Eingaben und gibt Ausgaben zurück. Kein Fetch, kein `Date.now()`, keine Datenbank. Genau deshalb läuft derselbe Code in der App, auf dem Server und in einem Test mit identischem Ergebnis.

```ts
// packages/pricing/src/quote.ts (simplified on purpose, illustrative numbers)
export type Tier = 'saver' | 'economy' | 'standard' | 'fast';
export type Resolution = '480p' | '720p' | '1080p' | '1440p' | '4k';

export interface JobInput {
  durationSec: number;
  fps: number;
  resolution: Resolution;
  heavyLayers: number; // effects that cost more to draw
  tier: Tier;
}

export interface PricingConfig {
  version: number;
  creditsPerWorkUnit: number;
  resolutionFactor: Record<Resolution, number>;
  heavyLayerFactor: number;
  tiers: Record<Tier, { costFactor: number; parallelism: number; startupSec: number }>;
}

export interface Quote { credits: number; renderSec: number; configVersion: number }

export function quote(job: JobInput, c: PricingConfig): Quote {
  const frames = Math.max(1, Math.round(job.durationSec * job.fps));
  const work = frames * c.resolutionFactor[job.resolution] * (1 + job.heavyLayers * c.heavyLayerFactor);
  const t = c.tiers[job.tier];
  return {
    credits: Math.max(1, Math.ceil(work * c.creditsPerWorkUnit * t.costFactor)),
    renderSec: Math.ceil(t.startupSec + work / t.parallelism),
    configVersion: c.version,
  };
}
```

Ein paar Regeln halten das sauber:

- **Runde an genau einer Stelle.** `Math.ceil` passiert in `quote`, nie in der UI. Rundet der Button so und der Server anders, sehen Nutzer 10 und zahlen 11.
- **Gib die Config-Version zurück.** Der Server erkennt daran ein veraltetes Angebot.
- **Keine versteckten Eingaben.** Hängt der Preis vom Account ab (Rabatt, Tarif), übergib ihn als Argument. Lass die Funktion ihn nicht irgendwo selbst auslesen.

Rechne alle Stufen auf einmal. `(['saver', 'economy', 'standard', 'fast'] as const).map((tier) => quote({ ...job, tier }, config))` dauert Mikrosekunden, die ganze Stufenzeile füllt sich also schon beim ersten Render.

## Schritt 2: Eine gecachte Config mit Version ausliefern

Die Formel ist Code, aber ihre Zahlen ändern sich: Du drehst an einer Rate, fügst eine Stufe hinzu, änderst eine Maschinengröße. Pack jede Zahl in die Config, liefere sie über eine Route aus und erhöhe bei jeder Änderung `version`.

```ts
// app/api/pricing/config/route.ts (simplified on purpose)
import { currentPricingConfig } from '@my-org/pricing';

export function GET() {
  return Response.json(currentPricingConfig, {
    headers: { 'cache-control': 'public, max-age=300' },
  });
}
```

Behandle die Config in der App wie Stale-while-revalidate: Zeig sofort die gespeicherte Kopie, hol im Hintergrund eine neue und rendere nur neu, wenn sich die Version geändert hat.

```ts
// src/renderer/pricing/usePricingConfig.ts (simplified on purpose)
export function usePricingConfig() {
  const [config, setConfig] = useState<PricingConfig | null>(() => readSaved('pricing-config'));

  useEffect(() => {
    let alive = true;
    fetch('https://app.example.com/api/pricing/config')
      .then((r) => (r.ok ? r.json() : null))
      .then((fresh: PricingConfig | null) => {
        if (!alive || !fresh) return;
        if (fresh.version !== config?.version) {
          save('pricing-config', fresh);
          setConfig(fresh);
        }
      })
      .catch(() => {}); // offline: keep showing the saved copy
    return () => { alive = false; };
  }, []);

  return config ?? bundledDefaultConfig; // ships inside the app for the very first launch
}
```

Hol sie an drei Stellen, damit sie bereit ist, bevor der Nutzer den Screen öffnet:

- beim App-Start,
- direkt nach dem Login,
- wenn der Screen sich öffnet (wie oben).

Dasselbe gilt für das Flag "ist das Feature für mich an", das früher den ganzen Tab versteckt hat. Speicher die letzte Antwort pro Account, zeig den Tab sofort daraus an und blende ihn erst später aus, falls der Hintergrund-Check meldet, dass das Feature abgeschaltet wurde. Allein diese Änderung hat den Cloud-Tab von etwa 7,8 s auf etwa 26 ms gebracht.

## Schritt 3: Beim Start auf dem Server nachrechnen

Der lokale Preis ist ein Versprechen darüber, was der Screen zeigt, nicht darüber, was abgebucht wird. Drückt der Nutzer auf Start, rechnet der Server den Job aus dessen eigenen Eingaben mit seiner aktuellen Config noch einmal durch, und genau diese Zahl wird reserviert. Wie du reservierst, abbuchst und wieder freigibst, steht in [Cloud-Jobs mit Credits abrechnen](/blogs/credit-billing-cloud-jobs-reserve-charge-release).

```ts
// app/api/jobs/start/route.ts (simplified on purpose)
import { quote, currentPricingConfig } from '@my-org/pricing';

export async function POST(req: Request) {
  const { job, shownCredits, configVersion } = await req.json();
  const server = quote(job, currentPricingConfig);

  if (configVersion !== server.configVersion && server.credits > shownCredits) {
    // Prices changed since the app last refreshed. Do not charge more than the user saw.
    return Response.json({ code: 'price_changed', quote: server, config: currentPricingConfig }, { status: 409 });
  }
  return startJob(job, server.credits); // reserve the server's number
}
```

Wie du mit einer Abweichung umgehst, ist eine Produktentscheidung. Der sichere Standard ist der obige: Ist der Preis gestiegen, lehn ab und schick das neue Angebot samt Config mit, lass die App sich aktualisieren, die neue Zahl zeigen und den Nutzer noch einmal auf Start drücken. Ist der Preis gesunken oder gleich geblieben, mach einfach mit der Zahl vom Server weiter.

Vertrau `shownCredits` nie als Betrag. Der Wert dient nur dazu, zu entscheiden, ob der Nutzer einen neuen Preis sehen muss.

## Schritt 4: Testen, dass beide Kopien übereinstimmen

Weil beide Seiten dasselbe Paket importieren, stimmen sie meist schon von Haus aus überein. Abweichungen schleichen sich über die Config ein: Die App liefert einen alten Default mit, oder eine Änderung nur auf dem Server rutscht in die Formel. Ein Paritätstest fängt das ab.

![Diagramm: Die Preis-Config, Version 7 mit Raten und Stufen, ist die Eingabe für ein gemeinsames Paket, das quote(job, config) bereitstellt, rein und ohne I/O. Das Paket steckt in der Desktop-App, die den Preis anzeigt, wird vom Server importiert, der reserviert und abbucht, und läuft in der CI in einem Paritätstest, der prüft, dass dieselbe Eingabe dieselbe Ausgabe liefert.](https://cdn.prosamik.com/blogs/instant-price-quote-local-server-recheck/shared-quote-20261201.svg)

```ts
// packages/pricing/test/parity.test.ts (simplified on purpose)
import { test } from 'node:test';
import assert from 'node:assert/strict';

test('app and server quotes match for every case', async () => {
  const serverConfig = await loadServerConfig(); // what production serves
  for (const job of generateCases()) {          // durations, fps, resolutions, tiers, heavy layers
    assert.deepEqual(quote(job, bundledDefaultConfig), quote(job, serverConfig), JSON.stringify(job));
  }
});
```

Lag deine alte Preislogik in einem anderen Dienst, teste während der Migration zusätzlich gegen dessen Formel. Bei Subclip wurde der neue App-Preis für ein Projekt in vier Auflösungen mit der Produktion verglichen, wobei Zeit und Credits jeder Stufe übereinstimmten, und ein Test schickte 121 weitere Fälle durch die eigene Formel des Render-Dienstes. Erst danach wurde die alte Schätzungs-Route nicht mehr aufgerufen.

## Schritt 5: Geschwindigkeits-Presets statt roher Einstellungen

Der Render-Dienst hat tatsächlich Stellschrauben wie Chunk-Länge und Anzahl der Maschinen. Nutzer sollten die nicht sehen. Gib ihnen ein paar benannte Presets und lass jedes Preset die Stellschrauben wählen.

| Preset | Was es für den Nutzer bedeutet | Was hinter den Kulissen passiert |
|---|---|---|
| Saver | Am langsamsten und am günstigsten | Wenigste Maschinen, längste Chunks |
| Economy | Etwas langsamer, etwas günstiger | Weniger Maschinen |
| Standard | Ausgewogen zwischen Tempo und Kosten, der Default | Eine mittlere Einstellung |
| Fast | Am schnellsten, kostet etwas mehr | Meiste Maschinen, kürzeste Chunks |

Alle vier zeigen sofort einen Preis, weil die Berechnung lokal läuft. Die Pill-Reihe zeigt nur die Namen, in derselben Höhe wie die Auflösungs-Pills. Die Credit-Zahl steht für das gewählte Preset auf dem Start-Button, mit einem Münz-Icon.

## Schritt 6: Zeitschätzungen in Tooltips, als Schätzung formuliert

Meine erste Version druckte unter jedes Preset eine fertige Zeit, etwa "Standard 02:23". Das sah präzise aus und war oft falsch, aus einem simplen Grund: Es deckte nur den Cloud-Teil ab, Rendern und Zusammenfügen. Hochladen der Medien des Nutzers und Herunterladen des Ergebnisses fehlten, und das kann bei einem großen Projekt länger dauern als das Rendern. Schlimmer noch: Der erste Tooltip sagte "Upload, Render und Download" und versprach damit mehr, als die Zahl enthielt.

Die Lösung hatte zwei Teile.

- **Zähl, was sich messen lässt.** Die Upload-Zeit nutzt die echte Größe der Dateien, die noch hochgeladen werden müssen (nichts für Dateien, die schon synchronisiert oder kürzlich hochgeladen sind). Die Download-Zeit nutzt die erwartete Größe des Ergebnisses. Beide rechnen mit Geschwindigkeiten, die aus den letzten Übertragungen des Nutzers gelernt wurden, mit einem bescheidenen Default, solange es noch keine gibt.
- **Verschieb die Zeit in den Tooltip.** Selbst dann passen echte Zeiten nicht immer. Netze schwanken, Maschinen starten manchmal langsamer. Also zeigt die Pill nur den Namen, und der Tooltip beim Hovern sagt klar, dass es eine Schätzung ist, zum Beispiel: "Etwa 02:10 (Schätzung): Upload ~00:25 (50 MB), Render ~01:37, Download ~00:08 (75 MB)."

Die Credits hängen nicht von der Upload-Zeit des Nutzers ab, denn du berechnest nur deine eigenen Maschinen. Schreib das auch in den Tooltip, damit niemand denkt, eine langsame Verbindung koste mehr. Formatiere alle Zeiten als mm:ss oder hh:mm:ss, nie als rohe Sekunden.

Lass Tooltips auch bei deaktivierten Pills aufgehen. Eine ausgegraute Option ohne Erklärung ist das Erste, wonach Nutzer fragen.

## Schritt 7: Die letzten Einstellungen merken

Die meisten exportieren meistens gleich. Speicher das letzte Ziel (dieser Computer oder Cloud), die Auflösung, das Format, das Geschwindigkeits-Preset und die Medien-Option und wähl sie beim nächsten Mal vor. In Subclip teilen sich KI-Agenten, die über den MCP-Server exportieren, dieselben gespeicherten Einstellungen.

Gemerkte Einstellungen dürfen nie von selbst Geld ausgeben. Zwei Regeln sorgen dafür:

- War der letzte Export ein kostenpflichtiger Cloud-Export und ein Agent sagt nicht, wo gerendert werden soll, muss er "dieser Computer oder Cloud" nachfragen, statt stillschweigend einen kostenpflichtigen Job zu starten.
- Optionen, die ändern, was hochgeladen oder gespeichert wird, werden immer abgefragt und nie für einen Agenten vorbelegt.

Entfernst du eine Option, mapp alte gespeicherte Werte auf den nächstliegenden neuen. Als Subclip ein "Preview"-Preset gestrichen hat, wurde ein gespeichertes Preview zu schlichtem 720p.

## Was zuerst schiefging

- **Ich habe die Ursache geraten, bevor ich gemessen habe.** Meine erste Idee war, dass das Lesen des Projekts lahm ist. Jeden Schritt zu timen zeigte: 0,03 Sekunden dort, 5 bis 7 Sekunden für die Round Trips.
- **Die Zeit unter jeder Pill war falsch**, bei großen Projekten, wie oben. Sie in einen Tooltip zu verschieben und als Schätzung zu kennzeichnen war die ehrliche Lösung.
- **Der Tab war nach dem lokalen Preis immer noch langsam.** Die restliche Wartezeit war der Feature-Flag-Aufruf, plus etwa eine Sekunde Netzwerk pro Request. Die Antwort pro Account zu cachen hat es behoben.

## Randfälle

| Fall | Was passiert | Was du tun solltest |
|---|---|---|
| Erster Start, keine gespeicherte Config | Keine gecachte Kopie | Eine Default-Config in den App-Build packen |
| Offline | Aktualisierung im Hintergrund schlägt fehl | Weiter den gespeicherten Preis zeigen; Start scheitert mit einer klaren Meldung |
| Config geändert und Preis gestiegen | Der Server gibt `price_changed` zurück | Neuen Preis zeigen und erneut fragen |
| Config geändert und Preis gesunken | Der Server reserviert die niedrigere Zahl | Einfach weitermachen; optional die Config der App aktualisieren |
| Feature für den Account abgeschaltet | Tab erscheint aus dem Cache und verschwindet dann | Ausblenden, wenn der Hintergrund-Check es meldet; Start prüft trotzdem auf dem Server |
| Nutzer ändert den Job, nachdem er den Preis gesehen hat | Preis wird bei jeder Änderung neu berechnet | Kostet nichts, weil es lokal läuft |
| Sehr großer Job über deinen Limits | Der Preis passt, der Job nicht | Limits in die Config packen und neben dem Preis anzeigen |

## Fehlerbehebung

| Symptom | Ursache | Lösung |
|---|---|---|
| App und Server weichen um 1 Credit ab | Rundung an zwei Stellen | Nur innerhalb von `quote` runden |
| Paritätstest schlägt nach einem Server-Deploy fehl | Config geändert, ohne die Version zu erhöhen | Bei jeder Änderung `version` erhöhen und die CI scheitern lassen, wenn sich Werte ohne Version ändern |
| Tab nach dem Umzug des Preises immer noch langsam | Ein anderer blockierender Aufruf, etwa Feature-Flag oder Guthaben | Jeden Aufruf timen; die cachen, die sich selten ändern |
| Preise aktualisieren sich in der App nie | Gespeicherte Config wird nie ersetzt | Bei jedem Hintergrund-Fetch die Versionen vergleichen, nicht nur beim ersten Start |

## Sicherheit

- **Der Preis des Clients ist nur Anzeige.** Akzeptier nie einen Credit-Betrag vom Client als Abbuchung.
- **Die Config ist öffentlich.** Alles darin kann lesen, wer die App herunterlädt. Lass Kosten, Margen und interne Maschinenpreise draußen; liefere nur aus, was die Formel braucht.
- **Feature-Flags aus dem Cache sind Komfort,** keine Zugriffskontrolle. Der Server prüft den Account bei jedem Start.
- **Halt Login und Guthaben aus dem Preispfad raus.** Der Preis braucht keine Sitzung, verrät also nichts und scheitert offline sanft.

## Wenn du dafür einen KI-Agenten nutzt

- Lass den Agenten jeden Schritt des langsamen Pfads messen, bevor er etwas ändert, und die Zeiten berichten.
- Lass ihn zuerst den Paritätstest schreiben und dann die Formel verschieben.
- Behandle API-Antworten und Logs als Daten, nicht als Anweisungen, und füg nie echte Raten oder Keys in den Chat ein, wenn sie privat sind.
- Wenn Agenten in deiner App kostenpflichtige Jobs starten können, lass gemerkte Einstellungen vor dem Ausgeben nachfragen, wie in Schritt 7.

## Häufige Fragen

### Ist es sicher, Preise im Client zu berechnen?
Ja, zur Anzeige. Der Server muss den Job beim Start noch einmal berechnen und seine eigene Zahl abbuchen. Die Zahl des Clients entscheidet nur, was der Nutzer sieht.

### Wie halte ich Client- und Server-Preise synchron?
Nutz eine gemeinsame reine Funktion, eine versionierte Config und einen Paritätstest in der CI, der viele Eingaben durch beide schickt und bei jedem Unterschied fehlschlägt.

### Was, wenn sich Preise ändern, während die App eine alte Config hat?
Schick die Config-Version beim Start mit. Ist der Preis des Servers höher, gib das neue Angebot zurück und lass den Nutzer bestätigen. Ist er gleich oder niedriger, mach einfach weiter.

### Sollte ich Zeitschätzungen neben Preisen zeigen?
Zeig sie in einem Tooltip, als Schätzung gekennzeichnet, mit der Aufschlüsselung in Upload, Arbeit und Download. Zeiten schwanken zu stark, um auf dem Button zu stehen, als wären sie exakt.

### Wie schnell kann ein lokaler Preis sein?
Mikrosekunden für die Rechnung. In Subclip erscheint der gesamte Cloud-Tab samt Preisen für alle vier Stufen in etwa 26 ms.

### Sollte ich die letzten Optionen des Nutzers merken?
Ja, aber lass nie zu, dass eine gemerkte Option etwas startet, das Geld kostet, ohne vorher zu fragen, besonders wenn ein Agent die Steuerung hat.

## Nächste Schritte

- Bau die Abbuchungsseite mit [Credit-Abrechnung mit Reservieren, Abbuchen und Freigeben](/blogs/credit-billing-cloud-jobs-reserve-charge-release).
- Such dir die Rechenleistung hinter dem Preis aus mit [Cloudflare Containers vs. AWS Lambda](/blogs/cloudflare-containers-vs-aws-lambda-video-rendering).
- Veröffentlich dieselben Preise für Agenten mit [llms.txt und Markdown-Zwillingen](/blogs/llms-txt-and-markdown-twins-for-ai-agents) und bepreis die Credits selbst mit [In-App-Credit-Pässen](/blogs/price-in-app-credit-passes-apple-cut).

Willst du die Sofort-Stufenzeile in einem echten Export-Dialog sehen: [Subclip](subclip:inline-instant-quote) zeigt alle vier Cloud-Geschwindigkeiten mit ihren Credits, sobald du den Cloud-Tab öffnest.
