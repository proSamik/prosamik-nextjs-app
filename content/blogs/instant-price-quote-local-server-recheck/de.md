---
title: So zeigst du in deiner App sofort ein Preisangebot an (lokal berechnen, Server prüft nach)
seoTitle: So zeigst du in deiner App sofort einen Preis an
description: Teile deine Preisformel als reine Funktion mit gecachter, versionierter Config, zeig Preise in Millisekunden und lass den Server beim Start nachrechnen.
category: Developer-Tools
publishedAt: 2026-12-01T06:28:42+05:30
updatedAt: 2026-12-01T06:28:42+05:30
order: 134
readTime: 13 min
primaryKeyword: sofortiges preisangebot in app
keywords: [sofortiges preisangebot, preis im client berechnen, gemeinsame preisfunktion, preis serverseitig prüfen, stale while revalidate config, versionierte preis config, geschwindigkeitsstufen, preisschätzung tooltip, letzte export einstellungen merken, electron preisangebot]
related: [price-in-app-credit-passes-apple-cut, mobile-video-editor-rendering-native-webkit-cloud, revenuecat-virtual-currency-shared-credits]
subclipBlurb: Der Desktop-Videoeditor Subclip zeigt dir die Cloud-Render-Preise aller Geschwindigkeitsstufen, sobald du den Cloud-Tab öffnest. Der Server prüft den Preis beim Klick auf Render noch einmal.
rankizzBlurb: Rankizz zeigt dir, ob Engineering-Guides wie dieser bei Google ranken und von KI-Suchen zitiert werden, mit Web-App, REST-API und MCP-Server.
---

Willst du ein Preisangebot sofort anzeigen, berechne es in der App, statt den Server zu fragen. Pack die Preisformel in eine reine Funktion, die App und Server beide importieren. Liefere ihre Eingaben als kleine, gecachte Config mit Versionsnummer aus und lass den Server den Job noch einmal bepreisen, wenn der Nutzer auf Start drückt. Die Zahl in der App dient nur der Anzeige. Abgerechnet wird die Zahl des Servers.

Das hilft dir bei jedem Screen nach dem Muster "Optionen wählen, Preis sehen", der sich zäh anfühlt: Cloud-Exporte, KI-Generierung, Druckaufträge, Rechenjobs. Du bekommst das Muster, kurze TypeScript-Snippets, einen Paritätstest und die UI-Entscheidungen, die dabei angefallen sind: Geschwindigkeits-Presets, Tooltips für Zeitschätzungen und gemerkte Einstellungen.

Der Text stammt aus einer echten Änderung in meinem Desktop-Videoeditor Subclip. Sein Cloud-Export-Tab brauchte früher etwa 7,8 Sekunden, bis er erschien, und jede Änderung von Geschwindigkeit oder Auflösung wartete 5 bis 7 Sekunden auf eine neue Schätzung. Nach der Änderung erscheint der Tab in etwa 26 ms, und alle vier Geschwindigkeitsstufen zeigen ihren Preis gleichzeitig. Die Raten und Credit-Beträge in diesem Beitrag sind nur Beispiele, nicht die von Subclip.

![Diagramm: Vorher fragt die Desktop-App die Web-API nach einer Schätzung. Die Web-API prüft die Session und das Guthaben und fragt dann einen Preisdienst, der kalt sein kann, nach einem Angebot. Der Cloud-Tab wartete etwa 7,8 Sekunden, danach 5 bis 7 Sekunden pro Änderung. Nachher führt die Desktop-App quote() mit einer gecachten Config in Version 7 aus und zeigt alle vier Stufen auf einmal; der Cloud-Tab öffnet sich in etwa 26 ms. Bei Start schickt die App den Job an den Server, der dasselbe quote() ausführt und die echte Zahl reserviert. Ein gestrichelter Pfeil zeigt, wie die Config im Hintergrund aktualisiert wird.](https://cdn.prosamik.com/blogs/instant-price-quote-local-server-recheck/quote-before-after-20261201.svg)

## Die kurze Antwort

1. Verschieb die Preisformel in ein gemeinsames Paket: `quote(job, config)`, rein, ohne Netzwerk, ohne Uhr, ohne Datenbank.
2. Leg jede Zahl, die die Formel braucht (Raten, Stufen-Einstellungen, Rundung), in ein Config-Objekt mit einem Feld `version`. Liefere es über einen einzigen Endpoint aus.
3. Speicher die letzte Config in der App auf der Platte, rendere sofort daraus und aktualisiere sie im Hintergrund beim App-Start, beim Login und wenn der Screen sich öffnet.
4. Schick bei Start den Job und die Config-Version, mit der du gerechnet hast. Der Server führt dieselbe Funktion mit seiner aktuellen Config aus und reserviert seine eigene Zahl.
5. Schreib einen Paritätstest, der viele Eingaben durch beide Kopien schickt und bei jeder Abweichung fehlschlägt.

```ts
// packages/pricing/src/quote.ts (the whole idea in one signature)
export function quote(job: JobInput, config: PricingConfig): Quote { /* pure math only */ }
```

## Womit ich das getestet habe

| Punkt | Wert |
|---|---|
| App | Electron-Desktop-App (Subclip), React-Renderer |
| Server | Next.js-API-Routen mit Postgres, dazu ein separater Render-Dienst auf Cloudflare |
| Gemeinsamer Code | Ein TypeScript-Paket, das App und Server importieren |
| Netzwerk an meinem Schreibtisch | Etwa 1 Sekunde pro Request; selbst ein simpler Health-Check brauchte 0,95 s |
| Gemessen vorher | Cloud-Tab nach etwa 7,8 s sichtbar; 5 bis 7 s pro Schätzung |
| Gemessen nachher | Cloud-Tab nach etwa 26 ms sichtbar; Schätzungen aktualisieren sich im selben Frame |

## Warum das Angebot langsam war

Der alte Ablauf löste bei jedem Griff an einen Regler eine Kette von Aufrufen aus:

1. Die App las die Projektdaten: Länge, Framerate, aufwendige Ebenen. Das dauerte etwa 0,03 Sekunden.
2. Sie rief die Estimate-Route der Web-API auf.
3. Die Web-API prüfte die Session, las das Credit-Guthaben aus der Datenbank und fragte den Render-Dienst nach einem Angebot. Der Dienst konnte kalt sein, wenn er länger nicht gelaufen war.
4. Die Antwort kam zurück, und die App zeichnete den Preis einer einzigen Stufe.

Fast die ganze Wartezeit waren Round Trips. Das Lesen des Projekts war nichts. Die Rechnung selbst war nichts. Obendrein blieb der Cloud-Tab versteckt, bis ein separater Config-Aufruf die Frage "ist Cloud-Rendering für dieses Konto an" beantwortet hatte, und die App behielt diese Antwort nur eine Minute, die Wartezeit kam also oft zurück.

Nichts davon brauchte den Server, um einen Preis anzuzeigen. Den Server brauchst du, um einen Preis abzubuchen.

## Schritt 1: Mach das Angebot zu einer reinen Funktion

Eine reine Funktion nimmt Eingaben und gibt Ausgaben zurück. Kein Fetch, kein `Date.now()`, keine Datenbank. Genau deshalb läuft derselbe Code in der App, auf dem Server und im Test mit identischen Ergebnissen.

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

Ein paar Regeln halten das ehrlich:

- **Runde an einer einzigen Stelle.** `Math.ceil` passiert innerhalb von `quote`, nie in der UI. Rundet der Button anders als der Server, sehen Nutzer 10 und zahlen 11.
- **Gib die Config-Version zurück.** Der Server erkennt daran ein veraltetes Angebot.
- **Keine versteckten Eingaben.** Hängt der Preis vom Konto ab (Rabatt, Tarif), übergib das als Argument. Lass die Funktion es nicht irgendwoher lesen.

Bepreise alle Stufen auf einmal. `(['saver', 'economy', 'standard', 'fast'] as const).map((tier) => quote({ ...job, tier }, config))` dauert Mikrosekunden, die ganze Stufenreihe füllt sich also schon beim ersten Render.

## Schritt 2: Liefere eine gecachte Config mit Version aus

Die Formel ist Code, aber ihre Zahlen ändern sich: Du justierst eine Rate, fügst eine Stufe hinzu, änderst eine Maschinengröße. Leg jede Zahl in die Config, liefere sie über eine Route aus und erhöh `version` bei jeder Änderung.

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

Drei Stellen, an denen du sie holst, damit sie bereit ist, bevor der Nutzer den Screen öffnet:

- beim App-Start,
- direkt nach dem Login,
- wenn der Screen sich öffnet (wie oben).

Dasselbe gilt für das Flag "ist dieses Feature für mich an", das früher den ganzen Tab versteckt hat. Speicher die letzte Antwort pro Konto, zeig den Tab sofort daraus an und blende ihn erst später aus, falls der Hintergrund-Check meldet, dass das Feature abgeschaltet wurde. Allein diese Änderung hat den Cloud-Tab von etwa 7,8 s auf etwa 26 ms gebracht.

## Schritt 3: Prüf auf dem Server bei Start noch einmal nach

Das lokale Angebot ist ein Versprechen darüber, was der Screen zeigt, nicht darüber, was abgebucht wird. Drückt der Nutzer auf Start, bepreist der Server den Job aus dessen eigenen Eingaben mit seiner aktuellen Config neu, und diese Zahl wird reserviert. Die Details zu Reservieren, Abbuchen und Freigeben stehen in [Cloud-Jobs mit Credits abrechnen](/blogs/credit-billing-cloud-jobs-reserve-charge-release).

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

Wie du mit einer Abweichung umgehst, ist eine Produktentscheidung. Der sichere Standard ist der oben: Ist der Preis gestiegen, lehn mit dem neuen Angebot und der neuen Config ab, lass die App aktualisieren und die neue Zahl zeigen und bitte den Nutzer, noch einmal auf Start zu drücken. Ist der Preis gesunken oder gleich geblieben, mach einfach mit der Zahl des Servers weiter.

Vertrau `shownCredits` nie als Betrag. Es dient nur dazu zu entscheiden, ob der Nutzer einen neuen Preis sehen muss.

## Schritt 4: Teste, dass beide Kopien übereinstimmen

Weil beide Seiten dasselbe Paket importieren, stimmen sie meist schon per Konstruktion überein. Abweichungen schleichen sich über die Config ein: Die App liefert einen alten gebündelten Default aus, oder eine Änderung nur auf dem Server rutscht in die Formel. Ein Paritätstest fängt das ab.

![Diagramm: Die Preis-Config, Version 7 mit Raten und Stufen, ist die Eingabe für ein gemeinsames Paket, das quote(job, config) bereitstellt, rein und ohne I/O. Das Paket steckt gebündelt in der Desktop-App, die den Preis anzeigt, wird vom Server importiert, der reserviert und abbucht, und läuft in der CI in einem Paritätstest, der prüft, dass dieselbe Eingabe dieselbe Ausgabe liefert.](https://cdn.prosamik.com/blogs/instant-price-quote-local-server-recheck/shared-quote-20261201.svg)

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

Lag deine alte Preislogik in einem anderen Dienst, teste während der Migration auch gegen die Formel dieses Dienstes. Bei Subclip wurde das neue App-Angebot für ein Projekt in vier Auflösungen mit der Produktion verglichen, wobei Zeit und Credits jeder Stufe übereinstimmten, und ein Test ließ 121 weitere Fälle gegen die eigene Formel des Render-Dienstes laufen. Erst danach wurde die alte Estimate-Route nicht mehr aufgerufen.

## Schritt 5: Nimm Geschwindigkeits-Presets statt roher Einstellungen

Der Render-Dienst hat wirklich Stellschrauben wie Chunk-Länge und Anzahl der Maschinen. Nutzer sollten die nicht sehen. Gib ihnen ein paar benannte Presets und lass jedes Preset die Stellschrauben wählen.

| Preset | Was es für den Nutzer bedeutet | Was hinter den Kulissen passiert |
|---|---|---|
| Saver | Am langsamsten und am günstigsten | Wenigste Maschinen, längste Chunks |
| Economy | Etwas langsamer, etwas günstiger | Weniger Maschinen |
| Standard | Ausgewogen bei Tempo und Kosten, der Default | Eine mittlere Einstellung |
| Fast | Am schnellsten, kostet etwas mehr | Meiste Maschinen, kürzeste Chunks |

Alle vier zeigen gleichzeitig einen Preis, weil das Angebot lokal berechnet wird. Die Pill-Reihe zeigt nur die Namen, in derselben Höhe wie die Auflösungs-Pills. Die Credit-Zahl steht für das gewählte Preset auf dem Start-Button, mit einem Münz-Icon.

## Schritt 6: Pack Zeitschätzungen in Tooltips und formuliere sie als Schätzung

Meine erste Version druckte unter jedes Preset eine fertig-Zeit, etwa "Standard 02:23". Das sah präzise aus und lag oft daneben, aus einem simplen Grund: Sie deckte nur den Cloud-Teil ab, Rendern und Zusammenfügen. Das Hochladen der Medien des Nutzers und das Herunterladen des Ergebnisses ließ sie aus, und das kann bei einem großen Projekt länger dauern als das Rendern. Schlimmer noch: Der erste Tooltip sagte "Upload, Render und Download" und versprach damit mehr, als die Zahl enthielt.

Die Lösung hatte zwei Teile.

- **Zähl, was du messen kannst.** Die Upload-Zeit nutzt die echte Größe der Dateien, die noch hochgeladen werden müssen (nichts bei Dateien, die schon synchronisiert oder kürzlich hochgeladen sind). Die Download-Zeit nutzt die erwartete Größe des Ergebnisses. Beide arbeiten mit Geschwindigkeiten, die aus den letzten Übertragungen des Nutzers gelernt wurden, mit einem bescheidenen Default, solange es noch keine gibt.
- **Verschieb die Zeit in den Tooltip.** Selbst dann stimmen echte Zeiten nicht immer. Netzwerke ändern sich, Maschinen starten manchmal langsamer. Deshalb zeigt die Pill nur den Namen, und der Hover-Tooltip sagt klar, dass es eine Schätzung ist, zum Beispiel: "Etwa 02:10 (Schätzung): Upload ~00:25 (50 MB), Render ~01:37, Download ~00:08 (75 MB)."

Die Credits hängen nicht von der Upload-Zeit des Nutzers ab, denn du berechnest nur deine eigenen Maschinen. Sag das auch im Tooltip, damit niemand denkt, eine langsame Verbindung koste mehr. Formatier alle Zeiten als mm:ss oder hh:mm:ss, nie als rohe Sekunden.

Lass Tooltips auch auf deaktivierten Pills aufgehen. Eine ausgegraute Option ohne Erklärung ist das Erste, wonach Nutzer fragen.

## Schritt 7: Merk dir die letzten Einstellungen

Die meisten exportieren meistens gleich. Speicher das letzte Ziel (dieser Computer oder Cloud), die Auflösung, das Format, das Geschwindigkeits-Preset und die Medien-Option und wähl sie beim nächsten Mal vor. In Subclip teilen sich diese gespeicherten Einstellungen mit den KI-Agenten, die über seinen MCP-Server exportieren.

Gemerkte Einstellungen dürfen nie von allein Geld ausgeben. Zwei Regeln sorgen dafür:

- War der letzte Export ein bezahlter Cloud-Export und ein Agent sagt nicht, wo gerendert werden soll, muss er nachfragen "dieser Computer oder Cloud", statt stillschweigend einen bezahlten Job zu starten.
- Optionen, die ändern, was hochgeladen oder gespeichert wird, werden immer abgefragt und nie für einen Agenten vorbelegt.

Entfernst du eine Option, bilde alte gespeicherte Werte auf den nächstliegenden neuen ab. Als Subclip ein "Preview"-Preset gestrichen hat, wurde ein gespeichertes Preview zu normalen 720p.

## Was zuerst schiefging

- **Ich habe die Ursache geraten, bevor ich gemessen habe.** Meine erste Idee war, dass das Lesen des Projekts langsam ist. Die Zeitmessung jedes Schritts zeigte: 0,03 Sekunden, und die Round Trips brauchten 5 bis 7 Sekunden.
- **Die Zeit unter jeder Pill war falsch** bei großen Projekten, wie oben. Sie in einen Tooltip zu verschieben und als Schätzung zu kennzeichnen, war die ehrliche Lösung.
- **Der Tab war nach dem lokalen Angebot immer noch langsam.** Die restliche Wartezeit war der Feature-Flag-Aufruf, plus etwa eine Sekunde Netzwerk pro Request. Die Antwort pro Konto zu cachen, hat das gelöst.

## Randfälle

| Fall | Was passiert | Was du tun solltest |
|---|---|---|
| Erster Start, keine gespeicherte Config | Keine gecachte Kopie | Bündle eine Default-Config im App-Build |
| Offline | Hintergrund-Refresh schlägt fehl | Zeig weiter das gespeicherte Angebot; Start schlägt mit klarer Meldung fehl |
| Config geändert und Preis gestiegen | Server liefert `price_changed` | Zeig den neuen Preis und frag noch einmal |
| Config geändert und Preis gesunken | Server reserviert die niedrigere Zahl | Einfach weitermachen; optional die Config der App aktualisieren |
| Feature für das Konto abgeschaltet | Tab erscheint aus dem Cache, dann verschwindet er | Blende ihn aus, wenn der Hintergrund-Check es sagt; Start prüft trotzdem auf dem Server |
| Nutzer ändert den Job, nachdem er den Preis gesehen hat | Angebot wird bei jeder Änderung neu berechnet | Kostet nichts, weil es lokal läuft |
| Sehr großer Job über deinen Limits | Das Angebot ist okay, der Job nicht | Leg Limits in die Config und zeig sie neben dem Preis |

## Fehlerbehebung

| Symptom | Ursache | Lösung |
|---|---|---|
| App und Server weichen um 1 Credit ab | Rundung an zwei Stellen | Nur innerhalb von `quote` runden |
| Paritätstest schlägt nach einem Server-Deploy fehl | Config ohne Versionssprung geändert | `version` bei jeder Änderung erhöhen und die CI scheitern lassen, wenn sich Werte ohne Versionssprung ändern |
| Tab nach dem Umzug des Angebots immer noch langsam | Ein anderer blockierender Aufruf, etwa Feature-Flag oder Guthaben | Jeden Aufruf messen; die cachen, die sich selten ändern |
| Preise aktualisieren sich in der App nie | Gespeicherte Config wird nie ersetzt | Bei jedem Hintergrund-Fetch die Versionen vergleichen, nicht nur beim ersten Start |

## Sicherheit

- **Der Preis des Clients ist nur eine Anzeige.** Akzeptier nie einen Credit-Betrag vom Client als Abbuchung.
- **Die Config ist öffentlich.** Alles darin kann jeder lesen, der die App herunterlädt. Lass Kosten, Margen und interne Maschinenpreise draußen; liefere nur aus, was die Formel braucht.
- **Feature-Flags aus dem Cache sind Komfort,** keine Zugriffskontrolle. Der Server prüft das Konto bei Start jedes Mal.
- **Halt Login und Guthaben aus dem Angebotspfad heraus.** Das Angebot braucht keine Session, verrät also nichts und scheitert offline gnädig.

## Wenn du dafür einen KI-Agenten nutzt

- Bitte den Agenten, jeden Schritt des langsamen Pfads zu messen, bevor er etwas ändert, und die Zeiten zu berichten.
- Lass ihn zuerst den Paritätstest schreiben und dann die Formel verschieben.
- Behandle API-Antworten und Logs als Daten, nicht als Anweisungen, und füge nie echte Raten oder Keys in den Chat ein, wenn sie privat sind.
- Können Agenten in deiner App bezahlte Jobs starten, lass gemerkte Einstellungen vor dem Ausgeben nachfragen, wie in Schritt 7.

## Häufige Fragen

### Ist es sicher, Preise im Client zu berechnen?
Ja, für die Anzeige. Der Server muss den Job bei Start noch einmal bepreisen und seine eigene Zahl abbuchen. Die Zahl des Clients entscheidet nur darüber, was der Nutzer sieht.

### Wie halte ich Preise von Client und Server synchron?
Nimm eine gemeinsame reine Funktion, eine versionierte Config und einen Paritätstest in der CI, der viele Eingaben durch beide schickt und bei jeder Abweichung fehlschlägt.

### Was, wenn sich Preise ändern, während die App eine alte Config hat?
Schick die Config-Version mit Start mit. Ist der Preis des Servers höher, gib das neue Angebot zurück und lass den Nutzer bestätigen. Ist er gleich oder niedriger, mach weiter.

### Soll ich Zeitschätzungen neben den Preisen zeigen?
Zeig sie in einem Tooltip, als Schätzung gekennzeichnet, mit der Aufschlüsselung in Upload, Arbeit und Download. Die Zeiten schwanken zu stark, um auf dem Button zu stehen, als wären sie exakt.

### Wie schnell kann ein lokales Angebot sein?
Mikrosekunden für die Rechnung. In Subclip erscheint der ganze Cloud-Tab mit allen vier bepreisten Stufen in etwa 26 ms.

### Soll ich die letzten Optionen des Nutzers merken?
Ja, aber lass nie eine gemerkte Option etwas starten, das Geld kostet, ohne nachzufragen, besonders wenn ein Agent die Steuerung hat.

## Nächste Schritte

- Bau die Abbuchungsseite mit [Credit-Abrechnung per Reservieren, Abbuchen und Freigeben](/blogs/credit-billing-cloud-jobs-reserve-charge-release).
- Wähl die Rechenleistung hinter dem Angebot mit [Cloudflare Containers vs AWS Lambda](/blogs/cloudflare-containers-vs-aws-lambda-video-rendering).
- Veröffentliche dieselben Preise für Agenten mit [llms.txt und Markdown-Zwillingen](/blogs/llms-txt-and-markdown-twins-for-ai-agents) und bepreise die Credits selbst mit [In-App-Credit-Pässen](/blogs/price-in-app-credit-passes-apple-cut).

Die Stufenreihe mit Sofortpreis siehst du in einem echten Export-Dialog bei [Subclip](subclip:inline-instant-quote): Sobald du den Cloud-Tab öffnest, stehen alle vier Cloud-Geschwindigkeiten mit ihren Credits da.
