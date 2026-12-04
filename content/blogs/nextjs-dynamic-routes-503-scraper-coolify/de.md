---
title: Wie ein Scraper meine Next.js-App auf Coolify lahmlegte (und der Einzeiler dagegen)
seoTitle: Next.js Dynamic Routes: 503 bei Scraper-Traffic
description: Ein Scraper rief ungecachte Next.js-Routen ab, und Coolify lieferte an einem Tag viermal 503. Die Lösung: ein leeres generateStaticParams für On-Demand-ISR.
category: Deployment
publishedAt: 2026-12-04T07:05:00+05:30
updatedAt: 2026-12-04T07:05:00+05:30
order: 145
readTime: 11 min
primaryKeyword: nextjs generatestaticparams leeres array isr
keywords: [nextjs generatestaticparams leeres array, nextjs on-demand isr, nextjs dynamic route nicht gecacht, coolify 503 site not available, traefik access log scraper, nextjs hohe cpu auslastung scraper, unstable_cache no-store fetch, residential proxy scraper]
related: [protect-nextjs-api-routes-cloudflare-turnstile, coolify-healthcheck-nextjs-docker-railpack, nextjs-logs-in-coolify, debug-failed-coolify-deploy-builds-locally]
subclipBlurb: Subclip ist ein Desktop-Videoeditor, dessen Website auf Next.js und Coolify läuft. Der Ausfall hat genau die FAQ-Seiten getroffen.
rankizzBlurb: Rankizz zeigt dir, ob deine Seiten bei Google ranken und in KI-Suchen zitiert werden. So merkst du, wenn gecachte Seiten plötzlich Traffic ziehen.
---

In Next.js wird eine Dynamic Route wie `/faq/[slug]` ohne `generateStaticParams`-Export bei jedem Request neu gerendert. Es wird nichts gecacht. Bei normalem Traffic ist das okay, aber es kippt um, sobald ein Scraper jede URL deiner Sitemap abläuft. Auf meinem Coolify-Server mit 2 vCPU gab es dadurch an einem Tag vier Ausfälle: Die CPU lief auf Anschlag, der Healthcheck lief in den Timeout, und Traefik lieferte seine 503-Seite „Site not available“, während der Container nie neu startete.

Die Lösung war ein Export pro Route:

```ts
export function generateStaticParams() {
  return [];
}
```

Ein leeres Array heißt: jetzt nichts bauen, aber jede Seite nach dem ersten Besuch cachen. Jeder spätere Request kommt aus dem Cache, bis die `revalidate`-Zeit abläuft. Eine gecachte FAQ-Seite sank von 0,5 bis 1,2 Sekunden Server-CPU pro Request auf etwa 24 ms.

In diesem Beitrag zeige ich, wie ich die Ursache im Traefik-Access-Log gefunden habe, warum die Route dynamisch war, wie der Fix aussieht, wie du ihn im Build-Output prüfst und was ich am Server noch ändern will.

![Diagramm: Ein Residential-Proxy-Scraper mit 3.144 IPs schickt etwa 4 Requests pro Sekunde über Traefik an die Next.js-Route /faq/[slug]. Die Route ist dynamisch und rendert jeden Request mit 0,5 bis 1,2 Sekunden CPU. Der Server mit 2 vCPU steht bei 100 %, der Event Loop ist ausgelastet, /api/health läuft dreimal in den Timeout, Coolify markiert den Container als unhealthy, und Traefik liefert die 503-Seite „Site not available“ bei 0 Neustarts. Lösung: die Seite cachen, ein gecachter Treffer dauert etwa 24 ms.](https://cdn.prosamik.com/blogs/nextjs-dynamic-routes-503-scraper-coolify/scraper-outage-chain-20261204.svg)

## Die kurze Antwort

1. Wenn deine Seite 503 liefert und der Container nicht neu startet, lies das Access-Log des Proxys und summiere die Request-Zeit pro Pfad. So findest du die Route, die die CPU frisst.
2. Schau in den Build-Output. Eine Route mit `ƒ (Dynamic)` wird bei jedem Request gerendert, `●` heißt gecacht (SSG oder ISR).
3. Füge `generateStaticParams() { return [] }` zum dynamischen Segment hinzu und setz `export const revalidate = <Sekunden>` auf der Seite oder im Layout.
4. Ruft die Seite `fetch` mit `cache: 'no-store'` auf oder nutzt einen Datenbank-Client, pack den Aufruf in `unstable_cache` mit eigenem `revalidate`. Sonst bleibt die Route dynamisch.
5. Bau neu, prüf, dass die Route jetzt `●` zeigt, und ruf eine Seite zweimal ab. Die zweite Antwort sollte `x-nextjs-cache: HIT` haben.

## Womit ich das getestet habe

| Punkt | Wert |
| --- | --- |
| App | Marketing-Website und Web-App von Subclip, einem Desktop-Videoeditor |
| Framework | Next.js 16.3, App Router, Dockerfile-Build, Standalone-Output |
| Host | Coolify, Traefik-Proxy, ein Container |
| Server | VPS mit 2 vCPU und 8 GB RAM |
| Datenbank | Postgres über pgbouncer, bei einem anderen Anbieter, etwa 130 ms entfernt |
| Betroffene Seiten | `/faq/[slug]`, `/faq/topic/[topic]`, `/blogs/[slug]` und seine Unterseiten, alle unter einem Locale-Segment |
| Datum | Dezember 2026 |

## So sah der Ausfall aus

Nutzer bekamen Traefiks schlichte Seite „Site not available“ mit 503, an einem Tag viermal, jeweils 10 bis 30 Minuten lang. Dazwischen lief die Seite normal.

Coolify zeigte den Container als laufend mit 0 Neustarts. Ein Absturz war damit ausgeschlossen. Der App-Prozess lebte die ganze Zeit, er konnte nur nicht antworten.

Den Healthcheck hatte ich bei einem früheren Vorfall schon auf eine billige `/api/health`-Route umgestellt (das Setup steht in [der Anleitung zum Coolify-Healthcheck](/blogs/coolify-healthcheck-nextjs-docker-railpack)). Aber auch eine billige Route scheitert, wenn der Node-Event-Loop hinter CPU-Arbeit festhängt. Nach drei fehlgeschlagenen Checks in Folge markiert Coolify den Container als unhealthy, Traefik nimmt ihn aus dem Routing, und bei nur einem Container bleibt nichts mehr zum Routen. Die 503 kommt also von Traefik, nicht von der App.

Das deutet auf Last hin, nicht auf einen Bug. Die Frage war: welche Last?

## Die Ursache im Traefik-Access-Log finden

Das Traefik von Coolify schreibt ein Access-Log auf den Host. Bei mir liegt es unter `/data/coolify/proxy/access.log`, rotiert in nummerierte Dateien. Liegt es bei dir woanders, schau in der Proxy-Konfiguration in Coolify nach dem Pfad. Es kann standardmäßig ausgeschaltet sein.

Jede Zeile ist JSON mit Pfad, Status, Client-Adresse, User-Agent und `Duration` in Nanosekunden. Die nützlichste Einzelfrage lautet: „Welche Pfade haben die meiste Request-Zeit verbraucht?“

```bash
ssh <your-server>
sudo cat /data/coolify/proxy/access.log* \
  | jq -r 'select(.RequestHost=="example.com") | [(.RequestPath | split("/")[1:3] | join("/")), .Duration] | @tsv' \
  | awk -F'\t' '{t[$1]+=$2/1e9; n[$1]++} END {for (p in t) printf "%8.0f s %7d req  %s\n", t[p], n[p], p}' \
  | sort -rn | head -15
```

Ersetz `example.com` durch deine Domain. Das `split` behält die ersten beiden Pfadsegmente, damit Locale-Präfixe und Slugs zusammen gruppiert werden. Passe es an, wenn deine URLs anders aufgebaut sind.

In meinem Log stach eine Familie heraus: Die FAQ-Seiten verbrauchten rund 140.000 Sekunden Request-Zeit, weit mehr als alle anderen Pfade zusammen. Dann habe ich geschaut, wer da fragt:

```bash
sudo cat /data/coolify/proxy/access.log* \
  | jq -r 'select(.RequestPath | test("/faq/")) | ."request_User-Agent"' \
  | sort | uniq -c | sort -rn | head
```

Der User-Agent steht nur im Log, wenn Traefik die Request-Header behält. Ist das Feld leer, gruppier stattdessen nach `ClientHost`, um zu sehen, wie breit die Clients gestreut sind.

| Was ich gesehen habe | Wert |
| --- | --- |
| Requests an die FAQ-Seiten im Zeitfenster | 3.651 |
| Verschiedene Client-IPs | 3.144 |
| User-Agent | Bei fast allen derselbe Desktop-Chrome-String auf macOS |
| Referrer | Keiner |
| Rate | Etwa 4 Requests pro Sekunde, konstant |
| Netze | Überwiegend chinesische Privatkunden-ISPs (China Telecom AS4134, China Unicom, China Mobile), dazu einige US-Kabelanbieter |

Fast eine IP pro Request, ein fester User-Agent, kein Referrer und Privatkunden-ISPs: Das ist ein Residential-Proxy-Netzwerk. Per IP kannst du das nicht blocken, denn der nächste Request kommt von einem anderen Heimanschluss. Jeder Request für sich sieht aus wie ein Mensch.

Vier Requests pro Sekunde sind nicht viel. Es hat nur wehgetan, weil jeder Request so teuer war.

## Warum die FAQ-Seiten nicht gecacht waren

Die FAQ-Seiten hatten kein `generateStaticParams`. Im App Router wird ein dynamisches Segment ohne diesen Export zur Request-Zeit gerendert, und das `revalidate` der Seite bewirkt dafür nichts. Das Layout darüber hatte `export const revalidate = 900`, deshalb dachte ich, die Seiten wären 15 Minuten gecacht. Waren sie nicht.

Der Build-Output verrät es dir. Nach `next build` hat jede Route ein Symbol:

```text
Route (app)
├ ƒ /[siteLocale]/[sitePath]/faq/[slug]
├ ƒ /[siteLocale]/[sitePath]/faq/topic/[topic]
├ ● /[siteLocale]/[sitePath]/pricing
...
ƒ  (Dynamic)  server-rendered on demand
●  (SSG)      prerendered as static HTML (uses generateStaticParams)
```

`ƒ` bei einer öffentlichen Content-Seite ist das Warnsignal. Jedes dieser Renderings las den FAQ-Inhalt, baute die Seite mit allen Komponenten auf und serialisierte sie: 0,5 bis 1,2 Sekunden CPU. Zwei vCPUs bei etwa einer Sekunde pro Request schaffen grob zwei Requests pro Sekunde. Der Scraper schickte vier.

## Der Fix: ein leeres generateStaticParams

```ts
// app/[locale]/faq/[slug]/page.tsx

// No slugs at build time: each page renders on its first visit, then is served
// from the cache (the layout's revalidate). Without this export the route renders
// on every request, and crawlers can saturate the server.
export function generateStaticParams() {
  return [];
}

export const revalidate = 900; // or set it once on a parent layout
```

![Diagramm: Vorher rendert jeder Request die Seite mit 0,5 bis 1,2 Sekunden CPU, sodass etwa 2 Requests pro Sekunde 2 vCPU auslasten. Nachher, mit einem generateStaticParams, das ein leeres Array zurückgibt, plus revalidate, rendert der erste Request für einen Slug die Seite einmal und speichert sie (MISS). Spätere Requests kommen als gecachtes HTML in etwa 24 ms (HIT) und werden nach revalidate im Hintergrund aktualisiert.](https://cdn.prosamik.com/blogs/nextjs-dynamic-routes-503-scraper-coolify/dynamic-vs-on-demand-isr-20261204.svg)

Das passiert dabei:

- **Beim Build** wird nichts vorgerendert, der Build wird also nicht langsamer. Das zählt bei neun Locales und Hunderten FAQ-Einträgen.
- **Beim ersten Request** für einen Slug rendert Next.js die Seite und speichert das Ergebnis.
- **Bei späteren Requests** kommt die gespeicherte Seite. Nach `revalidate` Sekunden bekommt der nächste Besucher noch die gespeicherte Kopie, während Next.js im Hintergrund neu rendert.
- **Neue Slugs** funktionieren weiter ohne Redeploy, weil `dynamicParams` standardmäßig `true` ist. Ruf weiterhin `notFound()` für Slugs auf, die es nicht gibt.

Den gleichen Export habe ich in die vier Content-Routen gesetzt, denen er fehlte: FAQ-Eintrag, FAQ-Thema, Blogpost und Blog-Unterseite.

### Warum nicht beim Deploy alle Seiten bauen

Du kannst jeden Slug aus `generateStaticParams` zurückgeben. Bei neun Locales und einigen Hundert Einträgen sind das aber Tausende Seiten bei jedem Deploy, und meine Builds laufen schon auf demselben kleinen Server. Das leere Array verschiebt die Kosten auf den ersten Besuch jeder Seite, einmal pro Revalidate-Fenster. Seiten, die niemand besucht, kosten nie etwas.

Hast du eine Handvoll sehr beliebter Seiten, gib nur diese zurück und überlass den Rest dem On-Demand-Caching.

## Die andere Art, wie eine Route dynamisch bleibt: no-store-Fetches

Zwei weitere Seiten waren aus einem anderen Grund dynamisch. Die Download-Seite holte das neueste Release mit `cache: 'no-store'` von einer API und hatte oben `export const dynamic = 'force-dynamic'`. Die Deal-Seite las ein Angebot aus der Datenbank. Beides macht die ganze Route pro Request dynamisch.

Ich habe `force-dynamic` entfernt und den Datenaufruf gewrappt:

```ts
import { unstable_cache } from 'next/cache';

export const revalidate = 300;

const getCachedReleaseInfo = unstable_cache(
  () => getDesktopReleaseInfo(),   // does its own no-store fetch inside
  ['download-page-release-info'],
  { revalidate: 300 },
);

export default async function DownloadPage() {
  const release = await getCachedReleaseInfo();
  // ...
}
```

`unstable_cache` speichert das Ergebnis der Funktion fünf Minuten lang. So kann die Route gecacht werden, und die Release-Infos sind nie älter als fünf Minuten.

Eine Regel gilt trotzdem: Eine Seite, die `cookies()` oder `headers()` liest, ist dynamisch, egal was du exportierst. Pack nutzerspezifische UI in Client-Komponenten, die nach dem Laden Daten holen, und halte das Server-Rendering für alle Besucher gleich.

## Den Fix prüfen

Zuerst der Build-Output. Nach der Änderung zeigten dieselben Routen `●`:

```text
├ ● /[siteLocale]/[sitePath]/faq/[slug]
├ ● /[siteLocale]/[sitePath]/faq/topic/[topic]
```

Dann in Produktion: Ruf eine Seite zweimal ab.

```bash
curl -s -o /dev/null -D - https://example.com/faq/some-question | grep -i -E 'x-nextjs-cache|cache-control'
curl -s -o /dev/null -D - https://example.com/faq/some-question | grep -i -E 'x-nextjs-cache|cache-control'
```

Die erste Antwort sagt `MISS`, die zweite `HIT`. Im Traefik-Log brauchte die gecachte FAQ-Seite etwa 24 ms statt 500 bis 1.200 ms.

Seitdem gab es keine FAQ-bedingten 503 mehr. Der Scraper kommt weiter vorbei, bekommt jetzt aber gecachtes HTML.

## Was ich noch ändern will

Der Cache hat die Ursache behoben. Das sind die Schwachstellen, die der Ausfall gezeigt hat, in der Reihenfolge, in der ich sie angehen würde.

| Schwachstelle | Was ich gesehen habe | Änderung |
| --- | --- | --- |
| Builds laufen auf dem Produktionsserver | Ein Deploy trieb die Kiste 40 Minuten lang auf 96 % CPU und 7,8 von 8 GB RAM | Einen separaten Build-Server in Coolify anlegen oder in der CI bauen und das Image ziehen |
| Keine Container-Limits | App und Build konkurrieren um dieselbe CPU | CPU- und Speicherlimits für die App in Coolify setzen |
| Kein Edge davor | Jeder Scraper-Request erreicht den Server | Cloudflare-Proxy davorschalten, mit Rate-Regel für Content-Pfade |
| Datenbank ist 130 ms entfernt | Jede Session-Abfrage kostet einen Roundtrip | Session in einem Cookie cachen (Better Auth `cookieCache`) und die Datenbank später näher holen |
| Healthcheck bei einem Container | Ein hängender Prozess heißt Totalausfall | Zwei Replicas fahren, sobald der Server Luft hat |

Willst du einen langsamen Build erst auf deinem eigenen Rechner untersuchen, zeigt [diese Anleitung](/blogs/debug-failed-coolify-deploy-builds-locally), wie du den Coolify-Build lokal laufen lässt.

## Fehlerbehebung

| Symptom | Wahrscheinliche Ursache | Lösung |
| --- | --- | --- |
| Route zeigt nach `generateStaticParams` weiter `ƒ` | Die Seite liest `cookies()`, `headers()` oder `searchParams` | Die Logik in eine Client-Komponente verschieben |
| Route weiter `ƒ`, keine Cookies im Spiel | Irgendwo im Baum steckt ein `no-store`-Fetch oder `force-dynamic` | Datenaufruf in `unstable_cache` wrappen, `force-dynamic` entfernen |
| Header `x-nextjs-cache` fehlt | Die Antwort kam aus einem Proxy- oder CDN-Cache, oder die Route ist dynamisch | Zuerst den Build-Output prüfen |
| Seiten zeigen alten Inhalt | `revalidate` ist lang | Kürzer setzen oder `revalidatePath` aus dem CMS-Webhook aufrufen |
| 503 bei 0 Neustarts | Healthcheck scheitert unter Last | Die teure Route im Access-Log finden |

## Häufige Fragen

### Was macht ein leeres Array aus generateStaticParams?
Next.js rendert beim Build keine Seiten vor, cacht aber jede Seite nach dem ersten Request. Zusammen mit `revalidate` bekommst du so On-Demand-ISR für jeden Slug.

### Warum wird meine Next.js Dynamic Route trotz revalidate nicht gecacht?
Im App Router wird ein dynamisches Segment ohne `generateStaticParams` bei jedem Request gerendert, daher hat `revalidate` keine Wirkung. Füg den Export hinzu, auch mit leerem Array, und prüf, dass die Route im Build-Output `●` zeigt.

### Warum zeigt Coolify 503 „Site not available“, obwohl mein Container läuft?
Traefik liefert diese Seite, wenn kein gesunder Container im Routing ist. Ist der Container nicht neu gestartet, scheitert vermutlich der Healthcheck, weil die App zu beschäftigt zum Antworten ist, oft durch CPU-lastige Requests.

### Wie finde ich bei Coolify heraus, welche Route die meiste CPU verbraucht?
Lies das Access-Log von Traefik auf dem Host und summiere das Feld `Duration` pro Pfad. Die Pfadfamilie mit der höchsten Gesamtzeit schaust du dir zuerst an.

### Kann ich einen Residential-Proxy-Scraper per IP blocken?
Praktisch nicht. Jeder Request kommt von einem anderen Heimanschluss. Caching macht die Requests billig, und ein Rate-Limit oder Bot-Check am Edge ist die nächste Schicht.

## Wie es weitergeht

- Schütz die API-Routen, die Geld kosten, nicht nur die Seiten: [Next.js-API-Routes mit unsichtbarem Cloudflare Turnstile schützen](/blogs/protect-nextjs-api-routes-cloudflare-turnstile).
- Lies die Logs deiner App in Coolify: [Next.js-Logs in Coolify](/blogs/nextjs-logs-in-coolify).
- Mach Deploys sicher: [Healthchecks für Next.js in Coolify](/blogs/coolify-healthcheck-nextjs-docker-railpack).

Sobald deine Content-Seiten gecacht und schnell sind, kann [Rankizz](rankizz:inline-guide-tracking) tracken, ob sie bei Google ranken und in KI-Suchen zitiert werden.
