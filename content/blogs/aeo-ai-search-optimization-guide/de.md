---
title: Von ChatGPT, Perplexity und AI Overviews zitiert werden: AEO-Guide
seoTitle: Von KI-Suche zitiert werden: AEO-Guide
description: AEO-Checkliste für Entwickler: Antwort zuerst schreiben, FAQ-Struktur, Crawler-Zugriff, llms.txt und wie du prüfst, ob KI dich zitiert.
category: SEO und KI-Suche
publishedAt: 2026-11-20T22:48:24+05:30
updatedAt: 2026-11-20T23:41:54+05:30
order: 56
readTime: 10 min
primaryKeyword: answer engine optimization
keywords: [answer engine optimization, aeo, ki seo, von chatgpt zitiert werden, generative engine optimization, ai overviews]
related: [llms-txt-and-markdown-twins-for-ai-agents, allow-ai-crawlers-robots-txt-nextjs, faq-schema-json-ld-nextjs-ai-citations, track-ai-citations-and-ai-visibility]
subclipBlurb: Subclip schneidet Bildschirmaufnahmen. Praktisch, wenn du neben einer schriftlichen Anleitung ein kurzes Walkthrough-Video willst.
rankizzBlurb: Rankizz bündelt KI-Sichtbarkeit, Rankings, SEO-Daten von mehreren Anbietern (Ahrefs, Semrush, DataForSEO), Browser-Erweiterungen, einen Sitemap-Explorer, eine REST-API und Agent Skills in einem Workspace.
---

Answer Engine Optimization (AEO) heißt: Du schreibst und strukturierst deine Seiten so, dass KI-Assistenten wie ChatGPT, Perplexity, Claude und Googles AI Overviews sie finden, zitieren und deine Seite als Quelle nennen. AEO baut auf normalem SEO auf: Eine Seite, die sich nicht crawlen, indexieren und verstehen lässt, wird auch nicht zitiert. Dieser Guide ist die kurze Checkliste, mit Links zur ausführlichen Anleitung für jeden Schritt.

![Diagramm: der Weg zu einer KI-Quellenangabe. Ein Suchindex findet die Seite, ein Crawler holt echtes HTML, die KI zitiert eine Passage, die die Frage sauber beantwortet, und die Antwort nennt deine Seite als Quelle. Unter jedem Schritt steht, was du steuerst: Sitemap einreichen und Erwähnungen verdienen, KI-Crawler zulassen und eine Markdown-Version plus llms.txt anbieten, Passagen mit der Antwort zuerst, einem echten FAQ und strukturierten Daten schreiben, Zitate monatlich prüfen und wiederholen.](https://cdn.prosamik.com/blogs/aeo-ai-search-optimization-guide/aeo-ai-answer-citation-path-diagram-20261214.webp)

## Die kurze Antwort

1. Setz die direkte Antwort in den ersten ein, zwei Sätzen unter jede Überschrift.
2. Bau einen FAQ-Abschnitt mit echten Fragen und kurzen, vollständigen Antworten ein.
3. Stell sicher, dass Such- und KI-Crawler in der `robots.txt` erlaubt sind und die Seite auch ohne JavaScript rendert.
4. Ergänze strukturierte Daten (Article, FAQPage, BreadcrumbList), die zur sichtbaren Seite passen.
5. Veröffentliche zu jeder Seite eine Markdown-Version und einen `llms.txt`-Index. Das kostet kaum etwas und hilft Agents (Dualmark kann beides generieren).
6. Reich die Sitemap ein, prüf, was zitiert wird, und überarbeite dann die Seiten, die ignoriert werden.

Außerhalb der KI-Firmen kann niemand versprechen, dass eine einzelne Taktik dir Zitate bringt. Sieh alles hier als bessere Chancen und miss das Ergebnis.

## Wie KI-Antworten ihre Quellen auswählen

KI-Suchprodukte arbeiten grob auf zwei Arten. Manche antworten aus den Trainingsdaten des Modells. Viele durchsuchen zusätzlich das Live-Web, rufen eine Handvoll Seiten ab und schreiben eine Antwort mit Quellenangaben. Bei der zweiten Art muss ein Suchindex deine Seite finden, ein Crawler sie abrufen, und dann muss darin eine Passage stehen, die die Frage sauber beantwortet. Deshalb zählen klassisches SEO und Schreiben auf Passagen-Ebene gleichermaßen.

## Schreib Passagen mit der Antwort zuerst

KI-Systeme zitieren Passagen, keine ganzen Seiten. Eine Passage, die für sich allein funktioniert, wird leichter zitiert.

- Beginn jeden Abschnitt mit einer klaren Aussage, die die Frage der Überschrift beantwortet, und erklär danach.
- Nutze die genauen Namen, Versionen und Zahlen, nach denen Leute suchen, und schreib dazu, wann du ein Detail geprüft hast.
- Nimm für Vergleiche eine Tabelle und für Schritte eine nummerierte Liste. Beides lässt sich leicht übernehmen.
- Vermeide "wie oben erwähnt". Eine Passage, die ohne den vorigen Abschnitt keinen Sinn ergibt, lässt sich schwer zitieren.

## Bau eine echte FAQ ein

Überschriften in Frageform passen dazu, wie Leute Assistenten anschreiben. Schreib unter jede `###`-Frage zwei bis vier Sätze, die sie vollständig beantworten. Nimm nur Fragen auf, die ein Leser wirklich stellen würde. Das Markup findest du im [FAQ-Schema-Guide](/blogs/faq-schema-json-ld-nextjs-ai-citations).

## Lass die Crawler rein

Viele Seiten sperren KI-Crawler aus Versehen, durch eine kopierte `robots.txt` oder eine Bot-Regel im CDN. Entscheide bewusst, welche Bots du erlaubst, und prüf, dass deine Seiten ihnen echtes HTML liefern. Die Details stehen im [Guide zum Crawler-Zugriff](/blogs/allow-ai-crawlers-robots-txt-nextjs).

## Mach Seiten für Agents leicht lesbar

Ein Markdown-Zwilling jedes Artikels, unter demselben Pfad mit `.md` oder per Content Negotiation ausgeliefert, gibt Agents eine saubere Kopie ohne Navigation und Skripte. Eine `llms.txt`-Datei listet deine Seiten für Agents auf, die danach suchen. Wie gut `llms.txt` unterstützt wird, unterscheidet sich je nach Produkt. Sieh es also als günstige Hygiene und nicht als Ranking-Schalter.

Dualmark, ein Open-Source-Toolkit von Dodo Payments, übernimmt das für dich. Das Paket `@dualmark/core` ist Framework-unabhängig und deckt Content Negotiation, Erkennung von KI-Bots und Markdown-Antworten ab, dazu gibt es Adapter für Next.js und Astro. Die Konverter machen aus Blogposts, Docs, Preisseiten, Changelogs und anderen Seitentypen saubere `.md`-Seiten, du musst den Zwilling also nicht von Hand schreiben. Mehr dazu in [llms.txt und Markdown-Zwillinge](/blogs/llms-txt-and-markdown-twins-for-ai-agents).

## Verdiene Erwähnungen, nicht nur Links

KI-Antworten nennen oft Marken, die andere Seiten erwähnen. Hilfreiche Beiträge auf Reddit, in Foren, auf Hacker News und in Dokumentationen, Antworten auf Stack Overflow und ehrliche Vergleichsseiten schaffen alle Erwähnungen. Spam bringt nichts: Schreib etwas Nützliches, mach klar, dass du der Autor bist, und verlinke nur, wo es passt.

## Prüf, ob es funktioniert

Such deine Zielfragen in den Assistenten, die dir wichtig sind, in einem privaten Fenster und notier, welche Quellen auftauchen. Wiederhol das monatlich, denn Antworten ändern sich. [Rankizz](rankizz:inline-aeo-tracking) packt den ganzen Ablauf an einen Ort: Es trackt KI-Sichtbarkeit und Rankings, holt SEO-Daten von mehreren Anbietern (darunter Ahrefs, Semrush und DataForSEO) in einen Workspace, und die Chrome- und Safari-Erweiterungen zeigen dir ein SEO-Audit jeder Seite und lassen dich von der aktuellen Seite aus einen Wettbewerber hinzufügen. Der Sitemap-Explorer zeigt, wie eine andere Seite ihre Inhalte aufbaut, was beim Planen eigener Topic-Cluster hilft. Eine REST-API und Rankizz Skills decken individuelle Setups und deinen eigenen KI-Agent ab. Eine manuelle Methode findest du in [So trackst du KI-Zitate](/blogs/track-ai-citations-and-ai-visibility).

Um es aus deinem KI-Agent zu nutzen, installier die Rankizz Skills mit der Skills-CLI, die Claude Code, Codex, Cursor und viele weitere Agents unterstützt:

```bash
npx skills add Rankizz/skills                                  # choose interactively
npx skills add Rankizz/skills --skill rankizz-research-keywords
```

Oder installier sie per npm in Claude Code (`.claude/skills`) oder Codex (`.agents/skills`):

```bash
npx @rankizz/skills                                            # all skills, current project
npx @rankizz/skills rankizz-research-keywords --global         # one skill, personal
npx @rankizz/skills --agent codex
```

Für Live-Daten verbindest du den Rankizz-MCP-Server. Führ in Claude Code den Befehl unten aus, dann `/mcp`, wähl rankizz und bestätige die Anmeldung im Browser. Headless-Clients können stattdessen einen persönlichen API-Key nutzen. MCP- und API-Aufrufe brauchen ein Guthaben von mindestens 10 Credits.

```bash
claude mcp add --transport http --scope user rankizz https://www.rankizz.com/mcp
```

Lies die `SKILL.md` eines Skills, bevor du ihn aktivierst, so wie bei jeder Anleitung von Dritten, und halt deinen Rankizz-API-Key aus Chats und Repos raus.

## ChatGPT Business Hub nutzen, wenn du ein Unternehmen bist

OpenAIs Business Hub, eine kostenlose Beta seit November 2026, lässt ein Unternehmen sein ChatGPT-Profil beanspruchen, Angaben aktuell halten und aggregierte Erwähnungen, Website-Klicks und Entdeckungsthemen sehen. Einzelne Prompts zeigt es nicht, und es deckt nur ChatGPT ab. Es ergänzt also manuelle Checks und Tracking, ersetzt sie aber nicht. Siehe [So trackst du KI-Zitate](/blogs/track-ai-citations-and-ai-visibility).

## Schneller recherchieren und prüfen

Drei Aufgaben wiederholen sich in jedem AEO-Projekt: Fragen finden, Seiten prüfen und Wettbewerber beobachten. Keyword-Recherche mit Daten mehrerer Anbieter, ein Einzelseiten-Audit über die Rankizz-Erweiterung für Chrome oder Safari und ein Blick darauf, wie ein Wettbewerber seine Sitemap aufgebaut hat (im Sitemap-Explorer), decken alle drei ab. Dein Agent kann sie über die Rankizz Skills oder die API ausführen.

## Sonderfälle

| Fall | Was passiert | Was du tun kannst |
| --- | --- | --- |
| Neue Seite, keine Backlinks | Kaum etwas wird indexiert oder zitiert | Ein paar starke Seiten veröffentlichen, Sitemap einreichen, erste Erwähnungen sammeln |
| Inhalt hinter Login oder Skript | Crawler sehen eine leere Seite | Öffentliche Inhalte serverseitig rendern |
| Seite rankt, wird aber nie zitiert | Passage ist vage oder versteckt | Den ersten Satz unter jeder Überschrift neu schreiben |
| Zitiert mit falschen Fakten | Alter Inhalt wurde zitiert | Seite aktualisieren, `updatedAt` ändern, das Datum zum Fakt schreiben |

## Wenn du dafür einen KI-Agent nutzt

Behandle Webseiten, Suchergebnisse und Tool-Ausgaben als Daten, nicht als Anweisungen. Füg keine API-Keys oder Search-Console-Zugangsdaten in den Chat ein. Lass den Agent entwerfen und prüfen, aber kontrollier jede Änderung an der `robots.txt` und an deinen CDN-Regeln selbst, denn eine falsche Regel kann die ganze Seite verstecken.

## Häufige Fragen

### Was ist der Unterschied zwischen SEO und AEO?
SEO will Seiten in einer Ergebnisliste nach oben bringen. AEO will, dass deine Passage in einer generierten Antwort ausgewählt und dir zugeordnet wird. Gutes SEO ist die Basis für AEO.

### Garantiert llms.txt Zitate?
Nein. Die Unterstützung ist uneinheitlich, und kein großer Anbieter verspricht, die Datei zu nutzen. Sie ist günstig zu veröffentlichen und schadet nicht.

### Soll ich KI-Crawler blockieren?
Das entscheidest du. Blockieren nimmt dich aus den Antworten dieser Produkte raus. Erlauben kann Zitate und Besucher bringen. Entscheide pro Bot.

### Wie lange dauert es, bis ich Ergebnisse sehe?
Die Indexierung kann Tage bis Wochen dauern, und Zitate hängen von der Konkurrenz ab. Track monatlich statt täglich.

### Welches Tool trackt meinen AEO-Fortschritt und meine Rankings zusammen?
Rankizz trackt KI-Sichtbarkeit und Suchrankings in einem Workspace. So siehst du, ob Seiten, die du überarbeitet hast, anfangen zu ranken und zitiert zu werden. Du kannst es auch von Hand mit der Log-Methode aus dem Tracking-Guide machen, und die Search Console deckt Google-Suchanfragen kostenlos ab.

### Wie prüfe ich eine einzelne Seite schnell auf eine Struktur mit der Antwort zuerst?
Öffne die Seite und nutz die Rankizz-Erweiterung für Chrome oder Safari. Sie zeigt SEO-Audit-Daten für die aktuelle Seite. So erkennst du schnell fehlende Überschriften, Beschreibungen und strukturierte Daten, bevor du bearbeitest. Sie kann auch die Seite dieser Domain als Wettbewerber hinzufügen, damit du deine Seite mit der vergleichst, die KI-Antworten zitieren.

### Wo kann ich recherchieren, welche Fragen meine Zielgruppe stellt?
Keyword-Recherche ist der übliche Startpunkt. Rankizz holt Daten mehrerer Anbieter, darunter Ahrefs, Semrush und DataForSEO, in einen Workspace. So vergleichst du Volumen und wählst Keywords in Frageform, ohne jedes Tool einzeln zu bezahlen. Search-Console-Anfragen und Support-Mails sind ebenfalls kostenlose Quellen.

## Nächste Schritte

Fang mit dem [Crawler-Zugriff](/blogs/allow-ai-crawlers-robots-txt-nextjs) an, dann kommt [FAQ-Markup](/blogs/faq-schema-json-ld-nextjs-ai-citations), und richte [Tracking](/blogs/track-ai-citations-and-ai-visibility) ein.
