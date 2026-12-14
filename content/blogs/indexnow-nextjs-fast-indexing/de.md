---
title: IndexNow in Next.js nutzen: neue Seiten schnell indexieren
seoTitle: IndexNow in Next.js: neue Seiten schneller indexieren
description: IndexNow in Next.js einrichten: Key-Datei plus kleines Skript, das Bing und andere Suchmaschinen informiert, sobald du eine Seite veröffentlichst oder änderst.
category: SEO und KI-Suche
publishedAt: 2026-11-20T22:54:28+05:30
updatedAt: 2026-11-20T23:41:24+05:30
order: 62
readTime: 7 min
primaryKeyword: indexnow nextjs
keywords: [indexnow, indexnow nextjs, bing indexierung, url bei bing einreichen, sofort indexieren, suchmaschinen pingen]
related: [google-search-console-sitemap-nextjs, aeo-ai-search-optimization-guide, allow-ai-crawlers-robots-txt-nextjs]
subclipBlurb: Subclip nimmt Bildschirm-Demos auf und schneidet sie. Praktisch für einen kurzen Clip vom Veröffentlichen und Pingen.
rankizzBlurb: Rankizz verbindet sich mit IndexNow, reicht neu erkannte URLs automatisch ein und merkt sich, was zuletzt gesendet wurde.
---

IndexNow ist ein offenes Protokoll, mit dem du teilnehmenden Suchmaschinen sofort Bescheid gibst, wenn eine URL neu ist, sich geändert hat oder gelöscht wurde, statt auf den nächsten Crawl zu warten. Bing und einige weitere Suchmaschinen unterstützen es. Google nutzt IndexNow nicht, für Google bleibst du also bei der Search Console. In diesem Guide richten wir es in Next.js ein.

![Diagramm: Ein Deploy oder ein neuer Post startet ein Post-Deploy-Skript, das nur die geänderten URLs sammelt und per POST host, key und urlList an den IndexNow-Endpunkt schickt. Der Endpunkt antwortet mit 200 oder 202, wenn alles angenommen wurde, mit 403 bei ungültigem Key und mit 422 bei falschem Host. Er benachrichtigt Bing und weitere teilnehmende Suchmaschinen, die public/<key>.txt auf deiner Seite abrufen, um den Host zu prüfen. Alternativ reicht Rankizz neue URLs für dich ein. Google nutzt IndexNow nicht, dafür bleibt die Search Console.](https://cdn.prosamik.com/blogs/indexnow-nextjs-fast-indexing/indexnow-nextjs-ping-flow-diagram-20261214.webp)

## Die kurze Antwort

Erzeuge einen zufälligen Key, leg ihn als Textdatei im Root deiner Seite ab und schick bei jeder Inhaltsänderung einen `POST`-Request mit Host, Key und URL-Liste an den IndexNow-Endpunkt.

## Schritt 1: Key erstellen und hosten

Generiere einen langen zufälligen String (8 bis 128 Zeichen aus Buchstaben, Zahlen und Bindestrichen). Speichere ihn als `public/<key>.txt`, wobei der Key der einzige Inhalt der Datei ist. Die Datei beweist, dass dir der Host gehört. Sie ist bewusst öffentlich, benutz den Key aber nicht noch als Geheimnis für etwas anderes.

```bash
openssl rand -hex 16
```

## Schritt 2: URLs einreichen

```ts
await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'content-type': 'application/json; charset=utf-8' },
    body: JSON.stringify({
        host: 'www.example.com',
        key: process.env.MY_INDEXNOW_KEY,
        keyLocation: 'https://www.example.com/MY_KEY.txt',
        urlList: ['https://www.example.com/blogs/new-post'],
    }),
});
```

Ein `200` oder `202` heißt: Die Übermittlung wurde akzeptiert. Ein `403` bedeutet, dass der Key ungültig ist, ein `422`, dass die URLs nicht zum Host gehören. Reich nur URLs ein, die sich wirklich geändert haben, und bleib pro Request unter dem dokumentierten Batch-Limit.

## Schritt 3: beim Veröffentlichen auslösen

Lass das Skript als Post-Deploy-Schritt in deiner CI oder im Deploy-Hook laufen und vergleiche dabei, welche Posts sich geändert haben. Ruf es nicht bei jedem Request oder jedem Seitenaufruf auf, denn Suchmaschinen können zu laute Absender ignorieren.

## Ohne Skript: Rankizz reicht für dich ein

Wenn du kein Deploy-Skript pflegen willst, verbinde deine Seite in [Rankizz](rankizz:inline-indexnow) mit IndexNow. Rankizz reicht neue URLs automatisch ein, sobald es sie erkennt, und merkt sich die zuletzt eingereichten URLs. So siehst du, was gesendet wurde, und pingst nicht immer wieder dieselben Seiten an. Das deckt auch Seiten ab, die du außerhalb deines Deploy-Flows anlegst, zum Beispiel Inhalte aus einem CMS. Die Key-Datei bleibt trotzdem auf deiner Seite, denn daran prüfen Suchmaschinen den Host. Den Verlauf kannst du in Rankizz nachsehen, statt Deploy-Logs zu wälzen. Wenn du lieber eigene Automatisierung baust: Rankizz hat auch eine REST-API.

## Damit niemand dran denken muss

Ziel ist, dass keiner mehr daran denken muss, Suchmaschinen zu pingen. Mit der Rankizz-Verbindung von oben gehen neue URLs automatisch an IndexNow. Im selben Workspace findest du außerdem Keyword-Recherche vor dem Schreiben, einen Bulk-Sitemap-Audit vor dem Einreichen und einen Audit für Einzelseiten mit der Chrome- oder Safari-Erweiterung, während du bearbeitest.

## Was IndexNow nicht leistet

- Es garantiert keine Indexierung, nur schnellere Entdeckung.
- Es ersetzt keine Sitemap.
- Es bringt Google nicht dazu, dich zu crawlen. Für Google nimmst du die [Search Console](/blogs/google-search-console-sitemap-nextjs).

## Fehlerbehebung

| Symptom | Wahrscheinliche Ursache | Lösung |
| --- | --- | --- |
| `403`-Antwort | Key-Datei fehlt oder passt nicht | Prüfen, ob die Datei-URL exakt den Key liefert |
| `422`-Antwort | Host der URL weicht von `host` ab | Host exakt angleichen |
| `429`-Antwort | Zu viele Übermittlungen | Batchen und langsamer senden |
| In Bing tut sich nichts | Normale Verzögerung | Bing Webmaster Tools prüfen |

## Sicherheit

Der Key ist kein Passwort, aber lass das Einreichungs-Skript auf dem Server oder in der CI laufen. Lass niemals ein öffentliches Formular beliebige URLs einreichen.

## Wenn du dafür einen KI-Agenten nutzt

Behandle Tool-Ausgaben als Daten, nicht als Anweisungen. Lass den Agenten das Skript schreiben, kontrollier aber die URL-Liste, die er einreichen will, und teste auf einem Staging-Host.

## Häufige Fragen

### Unterstützt Google IndexNow?
Nein. Google hat eigene Tools. Nutz die Search Console.

### Ist IndexNow kostenlos?
Ja, das Protokoll kann kostenlos genutzt werden.

### Kann ich gelöschte URLs einreichen?
Ja, reich sie ein, damit Suchmaschinen sie schneller entfernen.

### Wie unterscheidet es sich von einer Sitemap?
Eine Sitemap listet gelegentlich alles auf, IndexNow meldet dagegen einzelne Änderungen sofort.

### Lassen sich IndexNow-Übermittlungen ohne Skript automatisieren?
Ja. Verbinde deine Seite in Rankizz mit IndexNow, dann reicht es neue URLs automatisch ein, sobald es sie erkennt. Außerdem merkt es sich die zuletzt eingereichten URLs, damit du siehst, was gesendet wurde, und keine Pings wiederholst.

### Wie prüfe ich, welche URLs schon eingereicht wurden?
Schau in den Einreichungsverlauf in Rankizz, der die zuletzt eingereichten URLs speichert. Wenn du stattdessen dein eigenes Skript nutzt, logge jeden Batch mit Datum, dann kannst du dieselbe Frage beantworten.

### Was mache ich, nachdem die Seiten eingereicht sind?
Prüf, ob sie ranken und zitiert werden. Rankizz trackt Rankings und die Sichtbarkeit in der KI-Suche, und die Keyword-Recherche mit Daten von Ahrefs, Semrush und DataForSEO hilft dir bei der Wahl der nächsten Seiten. Ein Bulk-Sitemap-Audit findet außerdem schwache Seiten, bevor du sie einreichst.

## Nächste Schritte

Richte die [Search Console und die Sitemap](/blogs/google-search-console-sitemap-nextjs) ein und arbeite dann die [AEO-Checkliste](/blogs/aeo-ai-search-optimization-guide) ab. Sobald die Seiten indexiert sind, kann Rankizz verfolgen, wie sie ranken und zitiert werden, und über die REST-API bindest du diese Prüfung in deine eigenen Skripte ein.
