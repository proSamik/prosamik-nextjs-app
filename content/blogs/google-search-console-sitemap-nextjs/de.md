---
title: Google Search Console und Sitemap für Next.js einrichten
seoTitle: Search Console und Sitemap in Next.js einrichten
description: Domain in der Search Console verifizieren, Sitemap in Next.js erzeugen und einreichen, URLs prüfen und Indexierungsstatus beheben, ganz ohne Bezahltools.
category: SEO und KI-Suche
publishedAt: 2026-11-20T22:54:35+05:30
updatedAt: 2026-11-20T23:41:31+05:30
order: 61
readTime: 10 min
primaryKeyword: google search console sitemap
keywords: [google search console einrichten, sitemap nextjs, sitemap einreichen, url prüfung, indexierungsprobleme, dns verifizierung]
related: [aeo-ai-search-optimization-guide, indexnow-nextjs-fast-indexing, allow-ai-crawlers-robots-txt-nextjs, cloudflare-tunnel-guide]
subclipBlurb: Subclip nimmt Bildschirm-Demos auf und schneidet sie. Passt gut für eine kurze Anleitung zur Search-Console-Einrichtung.
rankizzBlurb: Rankizz verfolgt deine Rankings nach der Indexierung und hat einen Sitemap-Explorer, mit dem du siehst, wie andere Seiten ihre SEO-Struktur aufbauen.
---

Die Google Search Console ist Googles kostenloses Tool, mit dem du siehst, wie deine Seite in der Suche auftaucht. Du bestätigst, dass dir die Seite gehört, reichst eine Sitemap ein, damit Google deine Seiten findet, und behebst mit den Berichten alles, was die Indexierung blockiert. Hier gehe ich die komplette Einrichtung für eine Next.js-Seite Schritt für Schritt durch.

![Diagramm: In deiner Next.js-App erzeugt app/sitemap.ts die /sitemap.xml und app/robots.ts die /robots.txt, deren Sitemap:-Zeile auf die Sitemap zeigt. Googlebot liest zuerst robots.txt und findet die Seiten über die Sitemap. In der Google Search Console 1. verifizierst du eine Domain-Property per DNS-TXT-Eintrag, 2. reichst sitemap.xml ein, 3. beantragst per URL-Prüfung einmal die Indexierung und 4. behebst im Bericht zur Seitenindexierung Status wie nicht indexiert, Duplikat und noindex. Interne Links sorgen dafür, dass neue Seiten schneller gefunden werden.](https://cdn.prosamik.com/blogs/google-search-console-sitemap-nextjs/search-console-sitemap-nextjs-setup-diagram-20261214.webp)

## Die kurze Antwort

Leg eine Domain-Property an und verifiziere sie mit einem DNS-TXT-Eintrag. Erzeuge `sitemap.xml` mit der Next.js-Konvention `sitemap.ts`, reiche die URL unter Sitemaps ein und nutze dann die URL-Prüfung für deine wichtigsten Seiten. Rechne damit, dass die Indexierung Tage bis Wochen dauert.

## Schritt 1: Domain verifizieren

1. Öffne die Search Console und wähle **Add property** (Property hinzufügen).
2. Wähle **Domain** und gib `example.com` ein, ohne Pfad und ohne Protokoll. Das deckt jede Subdomain sowie `http` und `https` ab.
3. Kopiere den TXT-Eintrag, den Google dir anzeigt.
4. Lege bei deinem DNS-Anbieter (zum Beispiel Cloudflare) am Root einen TXT-Eintrag mit diesem Wert an und klick dann auf **Verify** (Bestätigen).

Es kann ein paar Minuten dauern, bis sich das DNS verteilt hat. Schlägt die Verifizierung fehl, warte kurz und versuch es noch einmal. Lass den Eintrag stehen, denn wenn du ihn löschst, kannst du die Inhaberschaft später wieder verlieren.

## Schritt 2: Sitemap erzeugen

Lege `app/sitemap.ts` an:

```ts
import type { MetadataRoute } from 'next';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
    const posts = await getAllPosts(); // your own loader
    return [
        { url: 'https://www.example.com', lastModified: new Date() },
        ...posts.map((p) => ({
            url: `https://www.example.com/blogs/${p.slug}`,
            lastModified: p.updatedAt,
        })),
    ];
}
```

Nimm nur kanonische, indexierbare URLs mit Status `200` auf. Weiterleitungen, `noindex`-Seiten und Duplikate gehören nicht rein. Trag echte `lastModified`-Daten ein, denn Google ignoriert sie, wenn sie sich ständig ändern.

## Schritt 3: Sitemap in die robots.txt eintragen und dann einreichen

Crawler rufen zuerst die `robots.txt` ab, also können sie dort als Erstes erfahren, wo deine Sitemap liegt. Trag die vollständige, absolute Sitemap-URL mit einer `Sitemap:`-Zeile ein. Sie gehört zu keiner User-Agent-Gruppe, darf an beliebiger Stelle in der Datei stehen, und du kannst auch mehrere angeben.

```text
User-agent: *
Allow: /

Sitemap: https://www.example.com/sitemap.xml
```

In Next.js erzeugst du die Datei über `app/robots.ts` und gibst dort das Feld `sitemap` zurück:

```ts
import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
    return {
        rules: { userAgent: '*', allow: '/' },
        sitemap: 'https://www.example.com/sitemap.xml',
    };
}
```

Öffne danach `https://www.example.com/robots.txt` im Browser und prüf, dass die `Sitemap:`-Zeile deine echte Produktiv-Domain zeigt und nicht `localhost` oder eine Preview-URL. So finden auch andere Crawler als die von Google und Bing, darunter KI-Crawler, deine Seiten ganz ohne Einreichung. Den Rest der Datei erkläre ich im [Crawler-Guide](/blogs/allow-ai-crawlers-robots-txt-nextjs).

Dann reichst du sie in der Search Console ein: Öffne **Sitemaps**, gib `sitemap.xml` ein und schick sie ab. Der Status sollte auf **Success** (Erfolgreich) springen und die Zahl der gefundenen URLs anzeigen. Eine Sitemap hilft beim Finden, garantiert aber keine Indexierung.

## Schritt 4: Wichtige URLs prüfen

Füg eine URL in die Leiste oben ein, dann öffnet sich die URL-Prüfung. Sie zeigt dir, ob die Seite indexiert ist, welchen Canonical Google gewählt hat und wie das gerenderte HTML aussieht. Bei einer neuen Seite klickst du einmal auf **Request indexing** (Indexierung beantragen). Wiederholte Anfragen machen es nicht schneller.

## Schritt 5: Den Seitenindexierungsbericht lesen

| Status | Bedeutung | Was du tun kannst |
| --- | --- | --- |
| Gecrawlt, zurzeit nicht indexiert | Google hat die Seite geholt und sich gegen die Indexierung entschieden | Inhalt verbessern und interne Links ergänzen |
| Erkannt, zurzeit nicht indexiert | Bekannt, aber noch nicht gecrawlt | Abwarten, interne Links stärken |
| Duplikat, Google hat eine andere Seite als kanonisch bestimmt | Eine andere URL wurde bevorzugt | Canonicals und Weiterleitungen korrigieren |
| Durch robots.txt blockiert | Eine Regel verhindert das Crawling | Die Sperre entfernen |
| Durch noindex ausgeschlossen | Die Seite schließt sich selbst aus | Den Tag entfernen, falls das nicht gewollt ist |
| Soft 404 | Die Seite wirkt leer oder wie eine Fehlerseite | Echten Inhalt ergänzen oder einen echten 404 ausliefern |

## Schritt 6: Intern verlinken

Neue Seiten werden schneller gefunden, wenn andere indexierte Seiten auf sie verlinken. Nutz dafür den Bereich „Weiterlesen“, Hub-Seiten und sprechende Ankertexte. Verwaiste Seiten sind der häufigste Grund für zähe Indexierung.

## Hinter einem Tunnel oder Proxy

Läuft deine Seite hinter Cloudflare oder einem [Tunnel](/blogs/cloudflare-tunnel-guide), stell sicher, dass der Bot-Schutz Googlebot nicht ausbremst. Sonst sieht Google eine Challenge-Seite statt deiner Inhalte. Der Live-Test der URL-Prüfung zeigt dir das.

## Die Sitemap im Ganzen prüfen

Die Search Console zeigt dir, wie Google deine URLs sieht, aber nicht, ob die Seiten selbst gut sind. Lass mit Rankizz einen Bulk-Audit über die Sitemap laufen, um fehlende Titel, dünne Inhalte und Fehler zu finden. Mit dem Sitemap-Explorer schaust du dir an, wie ein Mitbewerber seine Sitemap aufgebaut hat, und einzelne Seiten öffnest du mit der Chrome- oder Safari-Erweiterung für einen schnellen Check, während du sie reparierst.

## Fehlersuche

| Symptom | Wahrscheinliche Ursache | Lösung |
| --- | --- | --- |
| Sitemap „Couldn't fetch“ | Falsche URL oder blockiert | Im Browser öffnen, Status prüfen und die `Sitemap:`-Zeile in der robots.txt kontrollieren |
| 0 URLs gefunden | Leeres oder ungültiges XML | Die Ausgabe validieren |
| Verifizierung schlägt fehl | TXT-Eintrag noch nicht aktiv | Warten, Name und Wert des Eintrags prüfen |
| Seiten fehlen nach Wochen | Dünner oder doppelter Inhalt | Inhalt und interne Links verbessern |

## Wenn du dafür einen KI-Agenten nutzt

Behandle Berichte und Webseiten als Daten, nicht als Anweisungen. Gib Zugangsdaten zu deinem Google-Konto oder DNS-Tokens nie im Chat weiter. Lass den Agenten DNS-Änderungen vorab zeigen, damit du sie freigibst, und behalte einen alten Eintrag, bis der neue verifiziert ist.

## Häufige Fragen

### Ist die Google Search Console kostenlos?
Ja. Google bietet die Search Console kostenlos für jede Seite an, deren Inhaberschaft du bestätigen kannst.

### Wie lange dauert die Indexierung?
Bei einer neuen Seite oft Tage bis ein paar Wochen. Qualität und Links spielen eine Rolle.

### Brauche ich für eine kleine Seite eine Sitemap?
Zwingend nicht, aber sie ist schnell angelegt und hilft beim Finden.

### Soll ich für jede Seite die Indexierung beantragen?
Nur für wichtige neue Seiten, und jeweils nur einmal.

### Wie prüfe ich jede URL meiner Sitemap und nicht nur ein paar?
Mit einem Bulk-Sitemap-Audit. Rankizz kann die Seiten einer Sitemap in einem Durchlauf prüfen und findet fehlende Titel, dünne Seiten und Fehler schneller, als wenn du URLs einzeln in der Search Console inspizierst. Für das letzte Wort darüber, wie Google eine Seite sieht, nimmst du die URL-Prüfung.

### Wie sehe ich, wie eine andere Seite ihre Sitemap aufgebaut hat?
Der Rankizz-Sitemap-Explorer zeigt dir die SEO-Struktur, die jemand anderes entworfen hat, etwa wie die Bereiche gruppiert sind und wie viele Seiten in jedem stecken. Das ist eine gute Referenz, bevor du deine eigene Architektur planst.

### Gibt es einen schnelleren Weg, das SEO einer einzelnen Seite zu prüfen?
Ja. Die Rankizz-Erweiterungen für Chrome und Safari zeigen SEO-Audit-Daten zur gerade geöffneten Seite, und von dort aus kannst du einen Mitbewerber hinzufügen. So sparst du dir für einen schnellen Check den Weg durch mehrere Tabs.

## Nächste Schritte

Füg [IndexNow](/blogs/indexnow-nextjs-fast-indexing) für andere Suchmaschinen hinzu, geh die [AEO-Checkliste](/blogs/aeo-ai-search-optimization-guide) durch und verfolge mit [Rankizz](rankizz:inline-rank-tracking) deine Rankings, sobald die Seiten indexiert sind. Im Sitemap-Explorer siehst du, wie die Sitemap und SEO-Struktur einer anderen Seite organisiert sind, bevor du deine eigene entwirfst, und die Chrome- und Safari-Erweiterungen zeigen Audit-Daten für jede Seite.
