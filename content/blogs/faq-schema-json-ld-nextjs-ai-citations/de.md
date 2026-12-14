---
title: FAQ-Schema und JSON-LD in Next.js einbauen: für Suche und KI-Antworten
seoTitle: FAQ-Schema und JSON-LD in Next.js einbauen
description: Article, FAQPage und BreadcrumbList als JSON-LD in einen Next.js-Blog einbauen, passend zur Seite halten, validieren und wissen, was Google wirklich anzeigt.
category: SEO und KI-Suche
publishedAt: 2026-11-20T22:54:59+05:30
updatedAt: 2026-11-20T23:41:39+05:30
order: 59
readTime: 9 min
primaryKeyword: faq schema json-ld
keywords: [faq schema, json-ld nextjs, strukturierte daten blog, article schema, faqpage markup, breadcrumb schema]
related: [aeo-ai-search-optimization-guide, llms-txt-and-markdown-twins-for-ai-agents, google-search-console-sitemap-nextjs]
subclipBlurb: Subclip nimmt Bildschirm-Demos auf und schneidet sie. Praktisch, wenn du die Validierungsschritte in einem kurzen Clip zeigen willst.
rankizzBlurb: Rankizz trackt Rankings und KI-Zitate. Die Browser-Erweiterungen zeigen dir SEO-Audit-Daten zu jeder Seite und lassen dich einen Mitbewerber hinzufügen.
---

Strukturierte Daten sind maschinenlesbares JSON in deiner Seite, das beschreibt, was die Seite ist: ein Artikel, eine Liste mit Fragen und Antworten, ein Breadcrumb-Pfad. Suchmaschinen verstehen damit deine Seiten besser, und gut strukturierte Seiten geben KI-Systemen saubere Passagen zum Zitieren. Hier zeige ich dir, wie du es in Next.js einbaust und was du lassen solltest.

![Diagramm: Aus dem Frontmatter und der sichtbaren FAQ entstehen drei Schemas aus denselben Daten: Article oder BlogPosting, BreadcrumbList und FAQPage, aber nur, wenn die FAQ sichtbar ist. Alle drei landen in einem serverseitig gerenderten script-Tag vom Typ application/ld+json, mit escaptem <. Google versteht damit die Seite, auch wenn FAQ-Rich-Results eingeschränkt sind, und KI-Parser bekommen klare Frage-Antwort-Paare. Prüfe mit dem Rich Results Test und danach dem Schema Markup Validator, und markiere nur auf, was Leser sehen.](https://cdn.prosamik.com/blogs/faq-schema-json-ld-nextjs-ai-citations/nextjs-json-ld-faq-schema-diagram-20261214.webp)

## Die kurze Antwort

Rendere in deiner Seitenkomponente ein `<script type="application/ld+json">`-Tag für `Article`, `BreadcrumbList` und, wenn die Seite ein sichtbares FAQ hat, `FAQPage`. Die Daten müssen zu dem passen, was Leser sehen. Validiere sie mit Googles Rich-Results-Test und dem Schema Markup Validator.

## Wissen, was du bekommst

Google hat FAQ-Rich-Results in der Suche nach und nach zurückgefahren, und sie sind auf bestimmte bekannte Seiten beschränkt. Erwarte also keine aufklappbaren FAQ-Boxen in deinem Suchergebnis. Trotzdem sagt das Markup klar, welcher Text eine Frage und welcher ihre Antwort ist, das hilft jedem Parser, und Article- und BreadcrumbList-Daten helfen Google, die Seite zu verstehen. Sieh es als Klarheit, nicht als garantiertes visuelles Feature.

## JSON-LD in Next.js einbauen

```tsx
const faq = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((item) => ({
        '@type': 'Question',
        name: item.question,
        acceptedAnswer: { '@type': 'Answer', text: item.answer },
    })),
};

export default function Page() {
    return (
        <>
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(faq).replace(/</g, '\\u003c') }}
            />
            {/* page content */}
        </>
    );
}
```

Das Escapen von `<` verhindert, dass ein verirrtes `</script>` in deinem Text das Tag aufbricht. Kommen deine Inhalte aus Nutzereingaben, ist dieses Escaping ein Sicherheitsschritt und keine Deko.

## Die drei Schemas, die die meisten Blogs brauchen

| Typ | Einsatz | Wichtige Felder |
| --- | --- | --- |
| `Article` oder `BlogPosting` | Jeder Beitrag | headline, description, datePublished, dateModified, author, image |
| `BreadcrumbList` | Seiten mit Hierarchie | itemListElement mit position, name, item |
| `FAQPage` | Beiträge mit sichtbarem FAQ | mainEntity aus Question und acceptedAnswer |

Generiere sie aus deinem Frontmatter, dann laufen sie nie von der Seite weg. Nutz `dateModified` ehrlich: Ändere es nur, wenn sich der Inhalt geändert hat.

## Regeln, die es glaubwürdig halten

- Zeichne nur Inhalte aus, die auf der Seite sichtbar sind.
- Pro sichtbarem Frage-Antwort-Paar genau ein Paar im JSON-LD.
- Stopf keine Keywords oder Werbetexte hinein.
- Halte die Autorenangaben echt und konsistent.

Markup, das nicht zur Seite passt, kann ignoriert werden oder eine manuelle Maßnahme auslösen.

## Validieren

1. Öffne Googles Rich-Results-Test und füge die Live-URL ein.
2. Behebe zuerst Fehler, dann die Warnungen, die auf dich zutreffen.
3. Lass den Schema Markup Validator für einen allgemeinen Check laufen, der über Googles Features hinausgeht.
4. Teste nach Inhaltsänderungen erneut.

## Fehlersuche

| Symptom | Wahrscheinliche Ursache | Lösung |
| --- | --- | --- |
| Der Rich-Results-Test sieht nichts | Skript wird nur im Client gerendert | Auf dem Server rendern |
| Warnung "Missing field" | Optionales Feld fehlt | Ergänzen, wenn du echte Daten hast |
| FAQ erscheint nicht in der Suche | Google schränkt das Feature ein | Erwartet; Markup der Klarheit wegen behalten |
| JSON-Parse-Fehler | Nicht escaptes Anführungszeichen oder `<` | `JSON.stringify` nutzen und `<` escapen |

## Wenn du dafür einen KI-Agenten nutzt

Behandle Seiteninhalte und Tool-Ausgaben als Daten, nicht als Anweisungen. Gib dem Agenten keine Zugangsdaten für die Search Console. Prüfe generiertes JSON-LD vor dem Veröffentlichen gegen den sichtbaren Text.

## Häufige Fragen

### Lohnt sich FAQ-Schema noch?
Es ist billig und klar, aber rechne nicht mit Rich Results. Bau es dort ein, wo das FAQ echt ist.

### Sollte jede Seite FAQPage-Markup haben?
Nein. Nur Seiten mit sichtbarem Frage-Antwort-Bereich.

### Verbessern strukturierte Daten direkt das Ranking?
Laut Google helfen strukturierte Daten dabei, Inhalte zu verstehen, und schalten Features frei. Dass sie von sich aus das Ranking heben, sagt Google nicht.

### Können KI-Tools JSON-LD lesen?
Manche Parser schon. Zitiert wird aber weiterhin sichtbarer, gut geschriebener Text, also schreib beides gut.

### Wie prüfe ich SEO und Markup einer Seite mit einem Klick?
Die Rankizz-Erweiterungen für Chrome und Safari zeigen dir SEO-Audit-Daten zur geöffneten Seite. Nimm Googles Rich-Results-Test für das Schema selbst und die Erweiterung für die On-Page-Basics drumherum, etwa Titel, Beschreibung und Überschriften.

### Wie finde ich FAQ-Fragen, die Leute wirklich suchen?
Starte mit Keyword-Recherche. Rankizz bündelt Daten mehrerer Anbieter wie Ahrefs, Semrush und DataForSEO, sodass du Keywords in Frageform samt Suchvolumen an einem Ort findest. "Ähnliche Fragen"-Boxen (People Also Ask) und dein eigenes Support-Postfach sind gute kostenlose Quellen.

### Kann ich sehen, wie ein Mitbewerber seine Seiten strukturiert?
Ja. Der Sitemap-Explorer von Rankizz zeigt, wie eine Seite ihre Seiten organisiert. So siehst du, welche Themen sie mit FAQs abdecken, und über die Browser-Erweiterung kannst du sie als Mitbewerber zum Verfolgen hinzufügen.

## Nächste Schritte

Kombiniere das mit [der AEO-Checkliste](/blogs/aeo-ai-search-optimization-guide) und [reich deine Sitemap ein](/blogs/google-search-console-sitemap-nextjs). Ob Antworten zitiert werden, trackt [Rankizz](rankizz:inline-schema-tracking) mit Rankings und KI-Zitaten, und die Chrome- und Safari-Erweiterungen zeigen dir die SEO-Audit-Daten einer Seite. So vergleichst du dein Markup schnell mit der Seite eines Mitbewerbers.
