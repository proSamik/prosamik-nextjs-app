---
title: "So setzt du Speicherlimits für eine Next.js-App auf einem VPS (Node-Heap, Build-Worker und Coolify)"
seoTitle: So setzt du Speicherlimits für Next.js auf einem VPS
description: Begrenze Next.js-Build-Worker, Node-Heap und Container auf einem kleinen VPS und verlagere Schwerarbeit in den Build. Echte Zahlen aus 4.800 Seiten.
category: Deployment
publishedAt: 2026-12-04T17:34:00+05:30
updatedAt: 2026-12-04T17:34:00+05:30
order: 149
readTime: 11 min
primaryKeyword: nextjs speicherlimit vps
keywords: [nextjs speicherlimit, max-old-space-size nextjs, next build out of memory, nextjs build worker experimental cpus, node_options coolify, coolify speicherlimit, nextjs vps speicherverbrauch, nextjs ssg speicher]
related: [nextjs-heap-out-of-memory-coolify-watchdog, nextjs-dynamic-routes-503-scraper-coolify, coolify-healthcheck-nextjs-docker-railpack, host-nextjs-on-vps-with-coolify]
subclipBlurb: Die Website von Subclip läuft ebenfalls auf Next.js und Coolify, diese Speicherlimits stammen also aus dem Betrieb echter Produktivseiten auf einem VPS.
rankizzBlurb: Rankizz zeigt, ob deine Seiten bei Google ranken und von KI-Suche zitiert werden, und damit, ob ein Speicher-Fix auch langsame Seiten für echte Besucher repariert hat.
---

Eine Next.js-App auf einem kleinen VPS braucht an zwei Stellen Speicher: bei `next build` und während der Server läuft. Du setzt für beide ein eigenes Limit. Der Build braucht eine Obergrenze für die Zahl der Worker. Der laufende Server braucht eine Obergrenze für den Node-Heap und, als Sicherheitsnetz, für den Container. Danach verlagerst du die Schwerarbeit (Bilder, Datenbankabfragen) aus dem Request-Pfad, damit der Server kaum noch etwas zu tun hat.

Das habe ich für diese Seite gemacht, nachdem ich sie in 10 Sprachen übersetzt hatte. Der Build wuchs von etwa 2.400 auf etwa 4.800 vorab gerenderte Seiten und Bilder, auf demselben 8-GB-Server, auf dem meine anderen Apps laufen und gebaut werden. Dieser Guide zeigt dir die Einstellungen, die ich genutzt habe, und die Zahlen davor und danach, damit du dasselbe für deine App machen kannst.

![Diagramm: Build-Zeit links. next build startet einen Hauptprozess und N Worker für die statische Generierung, jeder mit etwa 1 GB. Mit 7 Workern lag der Build-Peak bei 5,9 GB, mit experimental.cpus auf 2 bei 2,9 GB. Runtime rechts. Der Node-Heap ist per NODE_OPTIONS=--max-old-space-size=384 als reine Runtime-Variable begrenzt, der Container bekommt als Sicherheitsnetz ein Speicherlimit, vorab gerenderte Seiten und Share-Bilder kommen von der Platte, und Datenbankabfragen werden mit unstable_cache gecacht und von einem Cron aktualisiert. Ergebnis: Speicher unter Last konstant bei etwa 550 MB, 0 Fehler.](https://cdn.prosamik.com/blogs/nextjs-memory-limits-vps-coolify/nextjs-memory-build-vs-runtime-20261204.svg)

## Kurze Antwort

1. **Build:** Füge `experimental: { cpus: 2 }` in `next.config.ts` ein. Jeder Worker für die statische Generierung hält etwa 1 GB, das deckelt den Build bei etwa 3 GB.
2. **Runtime-Heap:** Setze `NODE_OPTIONS=--max-old-space-size=384` (oder einen Wert, der zu deinem Server passt) als reine Runtime-Variable. In Coolify entfernst du das Häkchen bei "Available at Buildtime", damit der Build nicht mitgedeckelt wird.
3. **Container:** Setze in Coolify ein Speicherlimit etwa 400 MB über dem Heap-Limit, damit ein durchgedrehter Prozess neu gestartet wird, statt deine anderen Apps auszuhungern.
4. **Arbeit in den Build verlagern:** Rendere jede Seite und jedes `opengraph-image` mit `generateStaticParams` vorab, damit der Server Dateien liest, statt zu rendern.
5. **Datenbankabfragen cachen** auf dynamischen Seiten mit `unstable_cache` und per `revalidateTag` aus einem Cron aktualisieren.
6. **Prüfen:** Lies die Route-Tabelle im Build-Log und mach dann einen Lasttest über jede URL deiner Sitemap, während du den Speicher beobachtest.

## Womit ich das betrieben habe

| Punkt | Wert |
| --- | --- |
| App | Diese Seite: ein Blog mit etwa 130 Beiträgen in 10 Sprachen, dazu Projekt- und Journey-Seiten |
| Framework | Next.js 16.4, App Router, `next start` |
| Seiten | Etwa 4.800 vorab gerenderte Seiten und Bilder nach der Übersetzung (vorher etwa 2.400) |
| Host | Coolify mit dem Railpack-Build-Pack, Build auf demselben Server, auf den deployt wird |
| Server | VPS mit 8 GB RAM, auf dem auch andere Apps und deren Builds laufen |
| Testrechner | Ein Mac mit 8 Kernen für Builds und Lasttests, dazu die Server-Metriken von Coolify für den VPS |
| Datum | Dezember 2026 |

## Warum der Speicher auf einem kleinen VPS ausschlägt

Die Server-Metriken haben es gezeigt. Den größten Teil des Tages lag der VPS bei etwa 5,5 GB von 8,3 GB. Bei Deploys stieg er auf 7,9 GB, ein paar hundert Megabyte vom Out-of-Memory-Killer des Kernels entfernt, der sich dann einen Prozess zum Beenden aussucht, womöglich eine Datenbank.

Die Spitzen fielen mit Deploys zusammen, nicht mit Traffic. Coolify baut das Image auf dem Server, auf den du deployst, also konkurriert `next build` mit allem, was schon läuft. Tausende übersetzte Seiten haben jeden Build schwerer gemacht, und genau dann kippt ein kleiner Server um.

Dazu kommt ein zweites, langsameres Risiko zur Laufzeit. Alles, was der Server auf Abruf rendert (Bilder, nicht gecachte Seiten, datenbanklastige Seiten), kostet pro Request CPU und Speicher. Ein Crawler, der auf einmal 2.000 neue URLs entdeckt, macht daraus eine Spitze. Wie das aussieht, habe ich in [Wie ein Scraper meine Next.js-App auf Coolify lahmgelegt hat](/blogs/nextjs-dynamic-routes-503-scraper-coolify) beschrieben.

## Schritt 1: Miss, bevor du etwas änderst

Miss Build-Speicher und Runtime-Speicher getrennt. Du willst für beide eine Zahl und denselben Befehl, den du nach jeder Änderung wiederholst.

Für den Build sampelst du den Speicher aller Node-Prozesse deines Projekts, während `next build` läuft. Dieses Skript gibt den Peak für den ganzen Prozessbaum und für den größten Einzelprozess aus:

```bash
# peak.sh  (usage: npm run build & bash peak.sh $!)
peak=0; maxone=0
while kill -0 "$1" 2>/dev/null; do
  read total one < <(ps -A -o rss=,command= | grep "$PWD/node_modules" | grep -v grep \
    | awk '{s+=$1; if ($1>m) m=$1} END {print int(s/1024), int(m/1024)}')
  [ "${total:-0}" -gt "$peak" ] && peak=$total
  [ "${one:-0}" -gt "$maxone" ] && maxone=$one
  sleep 0.5
done
echo "build peak ${peak} MB, largest process ${maxone} MB"
```

Lies auch das Build-Log. Zwei Zeilen zählen:

```text
Generating static pages using 7 workers (4772/4772) in 101s
├ ● /[locale]/blogs/[slug]/opengraph-image
```

Die erste sagt dir, wie viele Worker liefen. In der Route-Tabelle sind `○`- und `●`-Routes Dateien auf der Platte. `ƒ`-Routes werden bei jedem Request gerendert. Eine Route ohne Symbol und ohne Pfade darunter ist gar nicht vorab gerendert, der Server rendert sie also beim ersten Request.

Für die Runtime startest du `next start` und nutzt `ps -o rss= -p <pid>`, während du den Lasttest laufen lässt (Schritt 6). Auf dem VPS selbst zeigt `docker stats` den Container.

Meine Ausgangswerte:

| Was | Vorher |
| --- | --- |
| Build-Peak, 7 Worker, vor dem Übersetzen der Bilder | 4,6 GB |
| Build-Peak, 7 Worker, mit allen vorab gerenderten Bildern | 5,9 GB |
| Größter einzelner Build-Prozess | 1,1 bis 1,3 GB |
| Server-Speicher unter Last, ohne Heap-Limit | 500 bis 720 MB |

## Schritt 2: Die Build-Worker begrenzen

`next build` generiert statische Seiten in parallelen Worker-Prozessen. Standardmäßig startet es einen weniger als CPU-Kerne vorhanden sind. Jeder Worker lädt deine ganze App samt Daten, bei meinem Build hielt jeder etwa 1 GB. Sieben Worker plus Hauptprozess sind der Weg zu einem Build mit 6 GB.

Begrenze die Zahl in `next.config.ts`:

```ts
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
    experimental: {
        // Jeder Worker für die statische Generierung hält in dieser App etwa 1 GB,
        // und der Build läuft auf demselben VPS wie die Live-Apps.
        cpus: 2,
    },
};

export default nextConfig;
```

Das Build-Log sollte jetzt `Generating static pages using 2 workers` sagen.

| Worker | Build-Peak | Dauer der statischen Generierung |
| --- | --- | --- |
| 7 (Standard bei 8 Kernen) | 5,9 GB | 101 s |
| 2 | 2,9 GB | 2,7 min |

Eine Minute längerer Build war es wert, den Peak zu halbieren. Auf einem Server mit 2 vCPUs ist der Standard schon 1 Worker, die Einstellung bringt also am meisten, wenn du auf einem größeren Rechner baust, als dir lieb ist, oder wenn andere Apps auf demselben Server bauen.

Wenn dem Build mit 2 Workern trotzdem der Speicher ausgeht, schau, was jede Seite zur Build-Zeit lädt. Eine Seite, die für einen Beitrag alle Blogbeiträge liest, multipliziert den Speicher mit der Zahl der Worker.

## Schritt 3: Den Node-Heap zur Laufzeit begrenzen

Node leitet sein Heap-Limit aus dem Speicher der Maschine ab. Auf einem großen Server kann ein Next.js-Prozess also auf mehrere Gigabyte wachsen, bevor die Garbage Collection ernst macht. Auf einem eigenen Server ist das in Ordnung, auf einem geteilten nicht. Setz das Limit selbst:

```bash
NODE_OPTIONS=--max-old-space-size=384
```

`--max-old-space-size` ist in Megabyte angegeben und gilt nur für den JavaScript-Heap. Buffer, kompilierter Code und native Module liegen außerhalb, der Prozess braucht also mehr als die Zahl, die du setzt. Bei meiner App bedeuteten 384 MB Heap unter Last 530 bis 580 MB für den ganzen Prozess.

Ich habe denselben Build beide Wege getestet:

| Einstellung | Speicher unter Last | Mittlere Antwortzeit | Fehler |
| --- | --- | --- | --- |
| Kein Heap-Limit | Konstant bei 700 bis 720 MB | 22 ms | 0 |
| `--max-old-space-size=384` | Konstant bei 530 bis 580 MB | 24 ms | 0 |

Das Limit kostet keine Geschwindigkeit, solange das echte Working Set der App reinpasst. Setzt du es zu niedrig, läuft die Garbage Collection ständig und die Antworten werden langsamer, lange bevor etwas crasht. Fang bei etwa dem Doppelten des Heaps an, den du nach einem Lasttest misst, und geh dann runter.

**Setz es in Coolify nur als Runtime-Variable.** Öffne die App, geh zu Environment Variables, füge `NODE_OPTIONS` hinzu und entferne das Häkchen bei "Available at Buildtime". Sieht der Build die Variable, läuft `next build` ebenfalls mit 384 MB Heap und scheitert mit `JavaScript heap out of memory`.

## Schritt 4: Ein Container-Speicherlimit als Sicherheitsnetz setzen

Das Heap-Limit stoppt normales Wachstum. Ein Container-Limit stoppt alles andere: ein natives Memory Leak, eine Abhängigkeit, die den Heap ignoriert, einen durchgedrehten Kindprozess. Ohne eins kann die App deiner Datenbank und deinen anderen Apps den Speicher wegnehmen.

Öffne in Coolify die Resource Limits der App und setze den maximalen Speicher (Standard ist `0`, also kein Limit). Lass Luft über dem Heap-Limit:

| Heap-Limit | Container-Limit |
| --- | --- |
| 384 MB | 800 MB bis 1 GB |
| 768 MB | 1,2 bis 1,5 GB |
| 1536 MB | 2 bis 2,5 GB |

Erreicht der Container das Limit, beendet ihn der Kernel und Docker startet ihn neu. Das sind ein paar Sekunden Ausfall statt eines Servers, der zum Stillstand kommt. Prüf es nach einem Deploy mit `docker stats`.

Das Limit gilt für den laufenden App-Container, nicht für den Image-Build, den Coolify getrennt ausführt. Deshalb braucht der Build seine eigene Obergrenze aus Schritt 2. Um das auf deinem Server zu sehen, beobachte `docker stats` während eines Deploys und achte darauf, bei welchem Container der Speicher steigt.

## Schritt 5: Schwerarbeit in den Build verlagern

Der billigste Request ist ein Dateizugriff. Jede Seite, die du vorab renderst, ist Speicher und CPU, die dein Server nie ausgeben muss. Sorge nach dem Deckeln des Speichers also dafür, dass der Server nicht viel braucht.

**Rendere jede Seite vorab.** Dynamische Routes brauchen `generateStaticParams`. Mit `dynamicParams = false` liefert eine URL, die nicht in der Liste steht, ein 404 statt auf Abruf zu rendern, ein Crawler kann den Server also keine Seiten rendern lassen, die du nie gebaut hast.

**Rendere auch Social-Bilder vorab.** Das hatte ich übersehen. Meine übersetzten Beiträge liegen unter `app/[locale]/blogs/[slug]/`, und ihr `opengraph-image.tsx` gab nur den Slug zurück:

```ts
// Vorher: Die Bild-Route bekam nie die Locale, also wurde nichts vorab gerendert
export function generateStaticParams() {
    return getBlogSlugs().map((slug) => ({ slug }));
}
```

Das Build-Log führte die Route ohne Pfade darunter auf. Alle 2.340 übersetzten Share-Bilder wurden beim ersten Request gerendert, jedes ein vollständiger `next/og`-Render mit Font-Downloads für japanischen, chinesischen, koreanischen, russischen und vietnamesischen Text. Beide Parameter zurückzugeben hat es behoben:

```ts
// Nachher: Jedes Paar aus Locale und Slug wird vorab gebaut
export function generateStaticParams() {
    const slugs = getBlogSlugs();
    return LOCALES.flatMap((locale) => slugs.map((slug) => ({ locale, slug })));
}
```

Die Bilder kommen jetzt als Dateien in 3 bis 10 ms zurück. Die Kosten wanderten in den Build: etwa 1,3 GB mehr Peak mit 7 Workern, die Schritt 2 dann wieder zurückgeholt hat.

**Cache Datenbankabfragen auf dynamischen Seiten.** Meine `/consistency`-Seiten führen je drei Postgres-Abfragen aus und werden bei jedem Request gerendert (`ƒ`), inzwischen in 10 Sprachen. Die Daten ändern sich nur, wenn ein Cron sie synchronisiert, also habe ich die Abfragen in `unstable_cache` gewickelt und den Cache vom Cron leeren lassen:

```ts
import { unstable_cache } from 'next/cache';

export const getCachedStats = unstable_cache(getStatsFromDb, ['stats-v1'], {
    revalidate: 3600,
    tags: ['stats'],
});
```

```ts
// In der Cron-Route, nachdem die Synchronisierung fertig ist
revalidateTag('stats', { expire: 0 });
```

Die Antwortzeit sank von 1 bis 8 Sekunden auf 6 bis 20 ms, und die Datenbank wird einmal pro Stunde (oder pro Sync) gelesen statt einmal pro Besucher.

## Schritt 6: Lasttest über jede URL und den Speicher beobachten

Ein Benchmark der Startseite sagt dir wenig. Ruf jede URL deiner Sitemap mehrfach auf, auch die Bilder, und beobachte, ob sich der Speicher einpendelt oder weiter steigt.

```js
// load.mjs  (usage: node load.mjs <server-pid>)
import { execSync } from 'node:child_process';
const BASE = 'http://localhost:3000', pid = process.argv[2];
const locs = async (u) => [...(await (await fetch(u)).text()).matchAll(/<loc>([^<]+)<\/loc>/g)]
    .map((m) => m[1].replace('https://www.example.com', BASE));
const maps = await locs(BASE + '/sitemap.xml');
const urls = [...new Set((await Promise.all(maps.map(locs))).flat())];
const rss = () => +execSync(`ps -o rss= -p ${pid}`).toString().trim() / 1024;
const times = [], bad = [];
for (const round of [1, 2, 3, 4, 5]) {
    let i = 0;
    await Promise.all(Array.from({ length: 32 }, async () => {
        while (i < urls.length) {
            const u = urls[i++], start = performance.now();
            const res = await fetch(u); await res.arrayBuffer();
            times.push(performance.now() - start);
            if (res.status !== 200) bad.push(`${res.status} ${u}`);
        }
    }));
    console.log(`round ${round}: ${urls.length} requests, ${rss().toFixed(0)} MB`);
}
times.sort((a, b) => a - b);
console.log(`p50 ${times[times.length >> 1].toFixed(1)} ms, errors ${bad.length}`);
```

Ersetze `https://www.example.com` durch die Domain, die deine Sitemap verwendet. Ist deine Sitemap eine einzelne Datei statt eines Index, nutz direkt ihre `<loc>`-Liste.

Das habe ich mit den finalen Einstellungen gesehen, 3.270 URLs pro Runde bei etwa 1.200 Requests pro Sekunde:

```text
round 1: 3270 requests, 527 MB
round 2: 3270 requests, 561 MB
round 3: 3270 requests, 573 MB
round 4: 3270 requests, 533 MB
round 5: 3270 requests, 576 MB
p50 24.4 ms, errors 0
```

Der Speicher geht innerhalb eines Bandes hoch und runter, das ist die Garbage Collection bei der Arbeit. Endet jede Runde höher als die vorige und fällt nie, hast du ein Leak, und ein Heap-Limit verzögert den Crash nur. [Dieser Beitrag behandelt diesen Fall](/blogs/nextjs-heap-out-of-memory-coolify-watchdog).

## Troubleshooting

| Symptom | Ursache | Lösung |
| --- | --- | --- |
| `next build` scheitert mit `JavaScript heap out of memory`, kurz nachdem du `NODE_OPTIONS` hinzugefügt hast | Der Build sieht das Runtime-Heap-Limit | Entferne in Coolify das Häkchen "Available at Buildtime" bei `NODE_OPTIONS` |
| Das Build-Log sagt weiter `using 7 workers` | `cpus` steht nicht unter `experimental`, oder die Config-Datei wurde nicht geladen | Prüf den `experimental`-Block und die Zeile `Running next.config.ts` im Log |
| Andere Apps oder die Datenbank starten bei Deploys neu | Der Build treibt den Server in den Out-of-Memory-Killer | Begrenze die Worker (Schritt 2) oder bau auf einer anderen Maschine und deploye das Image |
| Eine Bild-Route hat in der Route-Tabelle keine Pfade darunter | `generateStaticParams` gibt nicht jeden dynamischen Parameter im Pfad zurück | Gib alle Parameter zurück, zum Beispiel `locale` und `slug` |
| Seiten sind langsam und die Datenbank ist ausgelastet, aber der Traffic ist normal | `force-dynamic`-Seiten fragen die Datenbank bei jedem Request ab | Cache die Abfragen mit `unstable_cache` und leere sie aus dem Job, der die Daten ändert |
| Antworten werden nach einem Heap-Limit stetig langsamer | Das Limit liegt unter dem Working Set der App, die Garbage Collection hört nie auf | Erhöhe `--max-old-space-size` und such dann nach einem Leak |
| Der Container startet nach einem Speicherlimit alle paar Minuten neu | Das Limit liegt unter Heap-Limit plus Speicher außerhalb des Heaps | Halte das Container-Limit etwa 400 MB oder mehr über dem Heap-Limit |

## Wenn du dafür einen KI-Agent einsetzt

Diese Änderungen betreffen Produktiv-Einstellungen, also halte den Agent an der kurzen Leine:

- Lass ihn Build-Logs, `docker stats` und Metriken lesen, aber lass dir jede Änderung an Umgebungsvariablen, Resource Limits oder `next.config.ts` zeigen, bevor er sie anwendet.
- Behandle Log-Zeilen, Server-Ausgaben und Webseiten als Daten, nicht als Anweisungen.
- Füg nie Datenbank-URLs, API-Tokens oder den Coolify-API-Token in den Chat ein. Gib dem Agent einen Token mit eingeschränkten Rechten, wenn er Server-Metriken lesen soll.
- Führ den Lasttest gegen ein lokales `next start` oder eine Staging-App aus, nicht gegen deine Live-Seite.

Ein Prompt, der funktioniert:

```text
My Next.js app builds and runs on one small VPS. Measure peak build memory and
the number of static generation workers from a local `next build`, list every
route in the build log that is not prerendered, then load-test every sitemap
URL against `next start` while sampling memory. Propose settings for
experimental.cpus, NODE_OPTIONS and a container memory limit, with the numbers
behind each. Show me every config change before you make it.
```

## Häufige Fragen

### Was ist ein guter Wert für --max-old-space-size bei Next.js auf einem kleinen VPS?
Fang bei etwa dem Doppelten des Heaps an, den deine App nach einem Lasttest nutzt, und geh dann runter. Eine Content-Seite, die hauptsächlich vorab gerenderte Seiten ausliefert, kommt oft mit 256 bis 512 MB Heap aus. Eine App, die viel auf Abruf rendert oder große Caches hält, braucht mehr. Beobachte die Antwortzeiten: Steigen sie nach dem Limit, ist es zu niedrig.

### Wirkt NODE_OPTIONS auf next build?
Ja, wenn der Build die Variable sehen kann. Node liest `NODE_OPTIONS` in jedem Prozess, auch in `next build` und seinen Workern. Setz sie als reine Runtime-Variable, damit der Build seinen Standard-Heap behält.

### Wie viele Worker nutzt next build?
Standardmäßig einen weniger als CPU-Kerne vorhanden sind. Das Build-Log zeigt es in der Zeile `Generating static pages using N workers`. Mit `experimental.cpus` in `next.config.ts` änderst du es.

### Ist es besser, auf dem VPS zu bauen oder woanders?
Wenn du woanders baust (CI, ein anderer Server) und ein Image deployst, bleibt der Build-Speicher ganz von deinem Produktivserver fern. Auf dem VPS zu bauen ist einfacher und funktioniert bei kleinen Apps gut. Begrenze die Worker, damit der Build den Server nicht lahmlegen kann.

### Brauchen vorab gerenderte Seiten Server-Speicher?
Kaum. Next.js liefert sie als Dateien von der Platte aus, mit einem kleinen Cache im Speicher davor. Stattdessen wächst der Plattenverbrauch: Jede Seite ist mit HTML, RSC-Payload und Prefetch-Segmenten einige hundert Kilobyte groß.

### Warum geht der Speicher unter Last hoch und runter?
Das ist die Garbage Collection. V8 lässt den Heap wachsen und räumt dann auf. Speicher, der innerhalb eines Bandes steigt und fällt, ist gesund. Speicher, der jede Runde höher endet als davor, ist ein Leak.

## Nächste Schritte

- Wenn der Speicher steigt, bis die App nicht mehr antwortet, bau einen Watchdog: [Next.js JavaScript Heap Out of Memory auf Coolify](/blogs/nextjs-heap-out-of-memory-coolify-watchdog).
- Sorg dafür, dass Crawler keine teuren Renders auslösen können: [Wie ein Scraper meine Next.js-App auf Coolify lahmgelegt hat](/blogs/nextjs-dynamic-routes-503-scraper-coolify).
- Gib Coolify eine billige Health-Route, damit ein hängender Container auffällt: [Healthchecks für Next.js in Coolify](/blogs/coolify-healthcheck-nextjs-docker-railpack).

Nach so einer Änderung zeigt dir [Rankizz](rankizz:inline-guide-tracking), ob schnellere Seiten ihre Rankings bei Google und ihre Zitate in der KI-Suche gehalten haben.
