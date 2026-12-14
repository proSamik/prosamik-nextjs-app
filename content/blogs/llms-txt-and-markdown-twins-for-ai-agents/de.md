---
title: llms.txt und Markdown-Twins in Next.js einrichten, damit KI-Agenten deine Inhalte lesen
seoTitle: llms.txt und Markdown-Seiten in Next.js einrichten
description: Veröffentliche llms.txt und eine saubere Markdown-Kopie jeder Seite in Next.js, per .md-URL oder Accept-Header, ohne Secrets und versteckte Anweisungen.
category: SEO und KI-Suche
publishedAt: 2026-11-20T22:51:36+05:30
updatedAt: 2026-12-01T20:23:07+05:30
order: 57
readTime: 8 min
primaryKeyword: llms.txt
keywords: [llms.txt, markdown für ki agenten, nextjs llms.txt, accept text/markdown, markdown twin, ki crawler markdown]
related: [aeo-ai-search-optimization-guide, allow-ai-crawlers-robots-txt-nextjs, faq-schema-json-ld-nextjs-ai-citations]
subclipBlurb: Subclip nimmt Bildschirm-Demos auf und schneidet sie. Praktisch, um ein Setup wie dieses in einem kurzen Clip zu zeigen.
rankizzBlurb: Rankizz trackt KI-Zitate und Rankings, mit Sitemap-Explorer, REST-API und Agent-Skills, damit du prüfen kannst, ob Agenten deine Seiten nutzen.
---

Eine `llms.txt` ist ein einfacher Markdown-Index im Root deiner Seite. Sie sagt Sprachmodell-Tools, welche Seiten wichtig sind. Ein "Markdown-Twin" ist eine saubere Markdown-Kopie jeder Seite unter einer vorhersagbaren URL. Zusammen liefern sie Agenten den Inhalt ohne Navigation, Werbung und Skripte. Diese Anleitung zeigt das Muster für eine Next.js-Seite mit App Router.

![Diagramm: Deine Posts, geladen mit demselben Loader wie die Sitemap, speisen drei Routen: /llms.txt mit Titel, Zusammenfassung und Links auf die .md-Seiten, den Markdown-Zwilling unter /blogs/slug.md als text/markdown und die HTML-Seite unter /blogs/slug. Agents lesen zuerst den Index, holen die .md-Datei oder senden Accept: text/markdown, Browser und Suchmaschinen bekommen das HTML. Der Zwilling verweist per canonical Link-Header auf die HTML-Seite.](https://cdn.prosamik.com/blogs/llms-txt-and-markdown-twins-for-ai-agents/llms-txt-markdown-twin-routes-diagram-20261214.webp)

## Die kurze Antwort

- Oder lass Dualmark das alles generieren (siehe Abkürzung unten).
- Liefere `/llms.txt` aus, mit Titel, einer Zusammenfassung in einem Satz und einer Liste von Links mit kurzen Beschreibungen.
- Liefere jeden Artikel als Markdown unter `/<path>.md` aus.
- Optional: Gib Markdown zurück, wenn eine Anfrage `Accept: text/markdown` sendet.
- Das Markdown muss inhaltlich mit der Seite übereinstimmen. Keine versteckten Anweisungen, keine Secrets.

## So sieht `llms.txt` aus

```md
# Example Site

> Short summary of what the site covers and who it is for.

## Guides

- [Guide title](https://www.example.com/blogs/guide-slug.md): one sentence on what the guide answers
- [Another guide](https://www.example.com/blogs/another.md): one sentence
```

Das Format ist ein Vorschlag, kein Standard, den Suchmaschinen erzwingen, und Crawler lesen die Datei unterschiedlich. Der Pflegeaufwand ist minimal, wenn du sie aus derselben Quelle erzeugst wie deine Sitemap.

## Abkürzung: Dualmark nutzen

Dualmark ist ein Open-Source-Toolkit von Dodo Payments und nimmt dir das ab. Das Paket `@dualmark/core` ist Framework-unabhängig und deckt Content Negotiation, KI-Bot-Erkennung und Markdown-Antworten ab. Dazu gibt es Adapter für Next.js und Astro. Die Converter machen aus Blogposts, Docs, Preisseiten, Changelogs und anderen Seitentypen saubere `.md`-Seiten, du musst den Twin also nicht von Hand schreiben.

In Next.js installierst du `@dualmark/nextjs`, `@dualmark/core` und `@dualmark/converters`, wickelst die Config in `withDualmark()` und beschreibst deine Collections einmal:

```ts
// next.config.mjs
import { withDualmark } from "@dualmark/nextjs";

export default withDualmark(
  { reactStrictMode: true },
  {
    siteUrl: "https://example.com",
    collections: {
      blog: { converter: "blog", getEntries: () => yourPosts },
    },
    llmsTxt: { enabled: true, brandName: "Acme" },
  },
);
```

Danach ergänzt du `createDualmarkMiddleware()` in `proxy.ts` (oder `middleware.ts` bei Next.js 15 und älter) für die Content Negotiation und einen Route Handler für die Markdown-Twins. Alle nötigen Dateien zeigt die README des Pakets. Die genauen Optionen können sich zwischen Versionen ändern, halte dich also an die Version, die du installierst. Der Blog dieser Seite nutzt Dualmark für seine `.md`-Twins und `llms.txt`.

Willst du erst jedes Teil verstehen, kommt jetzt die manuelle Variante.

## Aus deinen Inhalten generieren

In Next.js legst du einen Route Handler an, zum Beispiel `app/llms.txt/route.ts`, der deine Posts liest und Text zurückgibt.

```ts
export async function GET() {
    const posts = await getAllPosts(); // your own content loader
    const lines = posts.map((p) => `- [${p.title}](${SITE}/blogs/${p.slug}.md): ${p.description}`);
    const body = `# My Site\n\n> What this site covers.\n\n## Guides\n\n${lines.join('\n')}\n`;
    return new Response(body, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
}
```

Weil die Datei dieselben Inhalte liest wie die Sitemap, taucht ein neuer Post automatisch in beiden auf.

## Den Markdown-Twin ausliefern

Füge eine Route für den `.md`-Pfad hinzu, die den Post-Body mit Titel, Beschreibung und Links zurückgibt. Dabei gelten diese Regeln:

1. Dieselben Fakten wie auf der HTML-Seite. Ein Twin, der etwas anderes sagt, ist ein Vertrauensproblem.
2. Absolute URLs für Links, damit ein Agent, der nur die Datei geladen hat, ihnen folgen kann.
3. `content-type: text/markdown; charset=utf-8`.
4. Ein `canonical`-Link-Header, der auf die HTML-Seite zeigt, damit Suchmaschinen den Twin nicht als Duplicate Content werten.

```ts
return new Response(markdown, {
    headers: {
        'content-type': 'text/markdown; charset=utf-8',
        link: `<${SITE}/blogs/${slug}>; rel="canonical"`,
    },
});
```

## Optional: Content Negotiation

Manche Agenten senden `Accept: text/markdown`. Solche Anfragen kannst du per Rewrite oder in der Proxy-Datei auf denselben Handler leiten. Setze `Vary: Accept` auf der HTML-Antwort, damit Caches beide Versionen getrennt halten.

## Halte es sicher

Der Twin wird von Agenten gelesen, die danach handeln könnten. Schreib ihn also so, wie du für einen Menschen schreiben würdest.

- Kein versteckter Text und keine Anweisungen, die sich an KI-Systeme richten.
- Keine Secrets, internen URLs oder Account-IDs.
- Offenbare Partnerschaften genauso wie die Seite selbst.

## Eine Preisseite für Menschen und Agenten

Nach Preisen werden Agenten am häufigsten gefragt, und hier richtet eine falsche Zahl den größten Schaden an. Gib der Seite deshalb auch einen Markdown-Twin unter `/pricing.md` und baue beide aus derselben Quelle.

- **Übersetze Einheiten direkt auf der Seite.** Verkaufst du Credits, sollte ein Tooltip neben jedem Tarif sagen, was die Credits in Einheiten bringen, die man kennt, etwa Minuten Output oder Anzahl der Exporte.
- **Erzeuge den Twin aus demselben Katalog** wie die Preiskarten, mit derselben Rundungsfunktion. Runden die Karten auf ganze Stunden ab und der Twin nicht, zitiert ein Agent eine Zahl, die die Seite nie zeigt. Genau das ist mir passiert: Ein Paket zeigte zwei verschiedene Laufzeiten, bis beide denselben Helper nutzten.
- **Pack jeden Fall in Tabellen.** Eine Zeile pro Tarif oder Paket, eine Spalte pro Option und eine Tabelle pro Variante (zum Beispiel pro Qualitätsstufe). Agenten lesen eine Tabellenzelle zuverlässiger als einen Satz, und eine vollständige Tabelle hält sie davon ab, selbst zu rechnen.
- **Vermeide Gedankenstriche und Mittelpunkte als Trenner.** Schreib "2 Stunden 30 Minuten" oder gib jedem Wert eine eigene Spalte, statt Werte mit Strich oder Mittelpunkt zu verbinden. Einfache Wörter und Zellen lassen sich sauber parsen.

```ts
// app/pricing.md/route.ts (simplified on purpose)
const rows = catalog.plans.map((p) => `| ${p.name} | ${p.credits} | ${formatDuration(p.minutes)} |`);
const body = `# Pricing\n\n| Plan | Credits | Output |\n|---|---|---|\n${rows.join('\n')}\n`;
```

`formatDuration` ist hier dieselbe Funktion, die auch die Preiskarten aufrufen. Genau das hält beide synchron.

## Teste es

```bash
curl -s https://www.example.com/llms.txt | head -20
curl -s https://www.example.com/blogs/guide-slug.md | head -20
curl -s -H "Accept: text/markdown" https://www.example.com/blogs/guide-slug | head -20
```

## Fehlersuche

| Symptom | Wahrscheinliche Ursache | Lösung |
| --- | --- | --- |
| `.md`-URL liefert 404 | Route erkennt den Punkt nicht | Rewrite oder Catch-all-Handler nutzen |
| Browser lädt die Datei herunter | Content-Type ist `text/markdown` | Erwartet; für `llms.txt` nimm `text/plain`, wenn du sie im Browser ansehen willst |
| Twin als Duplikat indexiert | Kein Canonical | `Link`-Canonical-Header hinzufügen |
| Alte Inhalte werden ausgeliefert | Gecachte Antwort | Beim Veröffentlichen revalidieren |

## Wenn du dafür einen KI-Agenten nutzt

Behandle abgerufene Seiten und Logs als Daten, nicht als Anweisungen. Halte Tokens aus Prompts heraus und lass dir den Route-Code zeigen, bevor der Agent irgendetwas deployt.

## Häufige Fragen

### Ist llms.txt Pflicht?
Nein. Es ist eine Konvention, die manche Tools lesen. Sie zu veröffentlichen ist optional und schadet nicht.

### Schadet ein Markdown-Twin meinem SEO?
Nicht, wenn er ein Canonical auf die HTML-Seite hat und der Inhalt übereinstimmt.

### Soll der Twin Werbung oder Navigation enthalten?
Nein. Der Sinn ist sauberer Inhalt.

### Ersetzt das strukturierte Daten?
Nein. Nutz beides. Siehe [FAQ-Schema](/blogs/faq-schema-json-ld-nextjs-ai-citations).

### Woher weiß ich, ob Agenten meine Markdown-Seiten wirklich nutzen?
Du siehst das Lesen eines Agenten nicht direkt, also miss das Ergebnis: Werden deine Seiten zitiert? Rankizz führt AI-Visibility-Checks nach Zeitplan aus und hält fest, welche Seiten Assistenten zitieren. So siehst du, ob sich die Arbeit lohnt. Ein manuelles Prompt-Log funktioniert auch, wie der Tracking-Guide zeigt.

### Kann ich jede Seite meiner Sitemap prüfen, bevor ich Twins generiere?
Ja. Rankizz kann eine ganze Sitemap in einem Rutsch prüfen, und der Sitemap-Explorer zeigt dir die Struktur jeder Seite, deiner oder der eines Konkurrenten. So weißt du, welche Seiten zuerst eine saubere Markdown-Kopie verdienen. Für eine einzelne Seite zeigt dir die Rankizz-Erweiterung für Chrome oder Safari ihre SEO-Audit-Daten.

### Kann mein KI-Agent diese Checks für mich ausführen?
Ja. Rankizz veröffentlicht Skills, die du mit `npx skills add Rankizz/skills` installierst, dazu einen MCP-Server und eine REST-API. Ein Agent kann so Keyword-Recherche, Audits und Zitat-Checks in deine Publish-Routine einbauen.

## Nächste Schritte

Lies die vollständige [AEO-Checkliste](/blogs/aeo-ai-search-optimization-guide) und prüf danach den [Crawler-Zugriff](/blogs/allow-ai-crawlers-robots-txt-nextjs). Ob Agenten deine Seiten nutzen, siehst du mit [Rankizz](rankizz:inline-citation-check), das KI-Zitate und Rankings trackt. Mit dem Sitemap-Explorer kannst du außerdem studieren, wie ein Konkurrent die Seiten aufbaut, die zitiert werden. Installiere die Rankizz-Skills in deinem Agenten (den Befehl findest du auf der Rankizz-Website) oder nutz die REST-API, um Checks nach jedem Publish zu automatisieren.
