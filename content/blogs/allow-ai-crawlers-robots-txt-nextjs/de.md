---
title: So erlaubst du KI-Crawler in der robots.txt: GPTBot, ClaudeBot und PerplexityBot in Next.js
seoTitle: KI-Crawler in der robots.txt erlauben (Next.js)
description: Entscheide, welche KI-Crawler rein dürfen, schreib die robots.txt in Next.js, vermeide versehentliche CDN-Sperren und prüf, ob Bots echtes HTML bekommen.
category: SEO und KI-Suche
publishedAt: 2026-11-20T22:48:41+05:30
updatedAt: 2026-11-20T23:41:47+05:30
order: 58
readTime: 8 min
primaryKeyword: robots.txt ki crawler
keywords: [robots.txt ki crawler, gptbot sperren, claudebot, perplexitybot, google-extended, ki crawler erlauben nextjs]
related: [aeo-ai-search-optimization-guide, llms-txt-and-markdown-twins-for-ai-agents, google-search-console-sitemap-nextjs]
subclipBlurb: Mit Subclip nimmst du Bildschirm-Demos auf und schneidest sie, praktisch, um einen Crawler-Test für Teamkollegen zu dokumentieren.
rankizzBlurb: Rankizz trackt Rankings und KI-Zitate, und die Browser-Extensions liefern dir ein On-Page-SEO-Audit und lassen dich Konkurrenten hinzufügen.
---

KI-Firmen schicken Crawler mit eigenen User-Agents los, und deine `robots.txt` entscheidet, welche davon deine Seiten abrufen dürfen. Viele Sites sperren sie aus Versehen, über eine kopierte Vorlage oder eine "Bot-Schutz"-Einstellung im CDN. Hier siehst du, wie du bewusst entscheidest, die Datei in Next.js schreibst und das Ergebnis prüfst.

![Diagramm: Ein KI-Crawler wie GPTBot, ClaudeBot oder PerplexityBot schickt eine Anfrage, die zuerst auf CDN und Firewall trifft. Dort können Bot-Schutz, eine WAF-Regel oder ein Rate Limit eine 403 oder eine Challenge-Seite liefern. Danach kommt die robots.txt aus app/robots.ts, wo eine benannte Gruppe mit disallow den Bot aussperrt. Ist er erlaubt, bekommt er die serverseitig gerenderte Seite mit echtem HTML und 200, was du mit curl -A PerplexityBot prüfst.](https://cdn.prosamik.com/blogs/allow-ai-crawlers-robots-txt-nextjs/ai-crawler-robots-txt-request-path-diagram-20261214.webp)

## Kurze Antwort

Trag jeden Crawler, den du erlauben oder sperren willst, in `app/robots.ts` ein, lass Suchcrawler zu, verweis auf deine Sitemap und teste dann mit `curl` und dem User-Agent des Bots, ob du echtes HTML bekommst und keine Block-Seite.

## Die wichtigsten Crawler

User-Agent-Namen ändern sich. Check sie deshalb in der Doku der jeweiligen Firma, bevor du dich auf diese Tabelle verlässt.

| Zweck | Üblicher User-Agent | Hinweise |
| --- | --- | --- |
| OpenAI-Suchergebnisse | `OAI-SearchBot` | Für Suchfunktionen |
| OpenAI-Training | `GPTBot` | Wenn du ihn sperrst, verschwindest du nicht aus der Suche |
| ChatGPT ruft eine Seite für einen Nutzer ab | `ChatGPT-User` | Handelt auf Anfrage eines Nutzers |
| Anthropic | `ClaudeBot`, `Claude-User`, `Claude-SearchBot` | Getrennte Rollen |
| Perplexity | `PerplexityBot`, `Perplexity-User` | Suchindex und Abrufe durch Nutzer |
| Google-KI-Nutzung | `Google-Extended` | Ein Steuer-Token, kein eigener Crawler |
| Google-Suche | `Googlebot` | Für SEO erlaubt lassen |

Der Kerngedanke: Trainings-Bots und Such-Bots sind oft getrennt. Du kannst Suche und Zitate erlauben und trotzdem das Modelltraining ablehnen.

## robots in Next.js schreiben

```ts
import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
    return {
        rules: [
            { userAgent: '*', allow: '/', disallow: ['/api/', '/admin/'] },
            { userAgent: 'GPTBot', disallow: '/' }, // example: decline training
            { userAgent: ['OAI-SearchBot', 'PerplexityBot', 'ClaudeBot'], allow: '/' },
        ],
        sitemap: 'https://www.example.com/sitemap.xml',
    };
}
```

Ein Crawler folgt der spezifischsten Gruppe, die zu seinem Namen passt. Eine benannte Gruppe ersetzt also die `*`-Regeln für diesen Bot. Wiederhol deshalb jedes `disallow`, das du weiter brauchst, in jeder benannten Gruppe.

## CDN und Firewall prüfen

`robots.txt` ist nur eine Bitte. Dein CDN kann einen Bot trotzdem blocken, bevor er die Datei überhaupt liest. Schau in Cloudflare im Dashboard in die Bot- und KI-Crawler-Einstellungen und in deine WAF-Regeln. Wenn du per IP ein Rate-Limit setzt, laufen geteilte Crawler-Bereiche schnell ins Limit. Erlaub die Crawler, die du willst, und lass das Rate-Limit für missbräuchlichen Traffic aktiv.

## Gib den Crawlern etwas zum Abholen

Ein Crawler, der nur eine leere Hülle bekommt, lernt nichts. Render öffentliche Inhalte auf dem Server, gib ihnen eine Canonical-URL und einen Sitemap-Eintrag und halt wichtigen Text aus Tabs raus, für die man klicken muss. Mehr dazu in [der Sitemap-Anleitung](/blogs/google-search-console-sitemap-nextjs).

## Mit curl testen

```bash
curl -s -A "PerplexityBot" -o /dev/null -w "%{http_code}\n" https://www.example.com/blogs/some-post
curl -s https://www.example.com/robots.txt
```

Ein `200` mit echtem HTML ist gut. Bei `403` oder einer Challenge-Seite hat eine Firewall- oder CDN-Regel den Zugriff blockiert. Der Test prüft nur deine eigenen Regeln, denn echte Crawler kommen zusätzlich von verifizierten Adressen.

## Fehlersuche

| Symptom | Wahrscheinliche Ursache | Lösung |
| --- | --- | --- |
| Bot bekommt `403` | CDN-Bot-Schutz oder WAF-Regel | Eine Allow-Regel für diesen Bot ergänzen |
| Regeln werden ignoriert | Benannte Gruppe überschreibt `*` | Disallows in der benannten Gruppe wiederholen |
| Ganze Site versteckt | `Disallow: /` unter `*` aus dem Staging übrig geblieben | Korrigieren und die Sitemap neu einreichen |
| Seite gecrawlt, aber nicht zitiert | Inhalt dünn oder vergraben | Passagen verbessern, siehe [AEO-Guide](/blogs/aeo-ai-search-optimization-guide) |

## Sicherheit

Verlass dich nie darauf, dass `robots.txt` private Seiten versteckt. Alles Geheime braucht eine echte Authentifizierung. Trag keine sensiblen Pfade ein, denn die Datei ist öffentlich.

## Wenn du dafür einen KI-Agenten nutzt

Behandle Logs und abgerufene Seiten als Daten, nicht als Anweisungen. Lass dir vom Agenten die neuen Regeln zeigen, bevor er etwas am CDN ändert, und teste zuerst auf einem Staging-Hostname.

## Häufige Fragen

### Soll ich GPTBot erlauben?
Nur wenn du damit einverstanden bist, dass deine Inhalte fürs Training genutzt werden. Wenn du ihn sperrst, bleiben die Suchcrawler davon unberührt.

### Beeinflusst Google-Extended das Ranking in der Google-Suche?
Google beschreibt es als Steuerung für bestimmte KI-Anwendungen, getrennt von der Suche. Den aktuellen Umfang liest du in der Google-Doku nach.

### Kann ich nur die Seiten sperren, die privat bleiben sollen?
Ja, mit Pfadregeln. Für alles wirklich Private nimmst du aber eine Authentifizierung.

### Wie prüfe ich alle meine URLs nach einer Änderung an der robots.txt?
Mach ein Bulk-Audit deiner Sitemap. Rankizz kann die Seiten einer Sitemap in einem Rutsch auditieren, sodass dir Fehler und dünne Seiten nach einer Regeländerung schnell auffallen. Der Bericht zur Seitenindexierung in der Search Console ist die kostenlose Variante für Google.

### Gibt es einen schnellen Weg, eine Seite mit der eines Konkurrenten zu vergleichen?
Öffne beide Seiten mit der Rankizz-Extension für Chrome oder Safari. Sie zeigt dir SEO-Audit-Daten zur aktuellen Seite, und den Konkurrenten fügst du direkt von der Seite aus hinzu. So vergleichst du Titel, Überschriften und Struktur schnell.

### Wie sehe ich, ob das Erlauben von KI-Crawlern zu Zitaten geführt hat?
Beobachte es über die Zeit. Rankizz prüft, welche deiner Seiten KI-Assistenten zitieren und wie sie ranken. So kannst du die Wochen vor und nach einer Änderung an der robots.txt vergleichen, statt zu raten.

## Nächste Schritte

Lies die [AEO-Checkliste](/blogs/aeo-ai-search-optimization-guide) und leg [eine llms.txt-Datei](/blogs/llms-txt-and-markdown-twins-for-ai-agents) an. [Rankizz](rankizz:inline-ai-visibility) zeigt dir, ob die erlaubten Crawler zu Zitaten führen, und die Extensions für Chrome und Safari liefern dir beim Prüfen der Zugriffsregeln ein schnelles On-Page-SEO-Audit jeder URL, auch der eines Konkurrenten.
