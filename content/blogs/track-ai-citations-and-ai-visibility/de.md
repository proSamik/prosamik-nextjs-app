---
title: KI-Zitierungen und KI-Sichtbarkeit deiner Website tracken
seoTitle: KI-Zitierungen und KI-Sichtbarkeit tracken
description: So prüfst du manuell und automatisiert, ob ChatGPT, Perplexity und Google AI Overviews deine Seite zitieren, mit Prompt-Liste und Log-Vorlage.
category: SEO und KI-Suche
publishedAt: 2026-11-20T22:50:29+05:30
updatedAt: 2026-11-20T23:40:59+05:30
order: 60
readTime: 9 min
primaryKeyword: ki zitierungen tracken
keywords: [ki zitierungen tracken, ki sichtbarkeit messen, ai search tracking, chatgpt zitierungen, perplexity quellen, ki traffic analysieren]
related: [aeo-ai-search-optimization-guide, allow-ai-crawlers-robots-txt-nextjs, google-search-console-sitemap-nextjs]
subclipBlurb: Subclip nimmt Bildschirm-Demos auf und schneidet sie, praktisch, wenn du eine KI-Antwort als Beleg für einen Report festhalten willst.
rankizzBlurb: Rankizz führt KI-Sichtbarkeits-Checks und Rank-Tracking durch, bündelt Daten von Ahrefs, Semrush und DataForSEO und bietet Sitemap-Explorer, REST-API und Agent-Skills.
---

KI-Sichtbarkeit heißt: Wie oft erwähnt ein KI-Assistent deine Marke oder zitiert deine Seiten, wenn Leute Fragen zu deinem Thema stellen? Anders als bei Rankings gibt es dafür keinen öffentlichen Report. Du misst es, indem du die Fragen selbst stellst und dir den Traffic ansiehst, der von KI-Produkten kommt. Diese Anleitung zeigt eine Methode, die von Hand funktioniert, und wo Automatisierung hilft.

![Diagramm: Eine Schleife in fünf Schritten. 1, eine Liste mit 20 bis 50 echten Kundenfragen. 2, sie abgemeldet und mehrmals in den Assistenten ausführen. 3, jede Antwort protokollieren: erwähnt, verlinkt oder stattdessen zitiert. 4, die zitierten Quellen lesen und KI-Referral-Traffic prüfen. 5, Seiten verbessern, regelmäßig wiederholen und den eigenen Anteil vergleichen, dann monatlich von vorn. Darunter: Rankizz automatisiert die Läufe, ChatGPT Business Hub zeigt Erwähnungen, Klicks und Themen, nur für ChatGPT.](https://cdn.prosamik.com/blogs/track-ai-citations-and-ai-visibility/ai-citation-tracking-loop-diagram-20261214.webp)

## Quick answer

1. Schreib 20 bis 50 echte Fragen auf, die deine Kunden stellen.
2. Stell jede Frage in den Assistenten, die für dich wichtig sind, ausgeloggt und in einer sauberen Session.
3. Log, ob du erwähnt wirst, mit Link zitiert wirst oder gar nicht vorkommst und wer stattdessen zitiert wird.
4. Schau in deinen Analytics nach Referral-Traffic von KI-Produkten.
5. Wiederhole das regelmäßig und vergleiche.

## Schritt 1: Prompt-Liste bauen

Hol dir Fragen aus Search-Console-Suchanfragen, Support-Mails, Forum-Threads und dem FAQ deiner eigenen Seiten. Mische die Formen: "was ist", "wie mache ich", "beste X für Y", "X vs Y". Formulier es natürlich, denn Assistenten beantworten natürliche Sprache.

## Schritt 2: Ausführen und loggen

Antworten schwanken von Durchlauf zu Durchlauf und je nach Standort. Lass deshalb jeden Prompt mehrmals laufen und notier das Datum. Nimm dieses Log:

| Datum | Prompt | Assistent | Erwähnt | Verlinkt | Stattdessen zitiert | Notizen |
| --- | --- | --- | --- | --- | --- | --- |
| 2026-11-19 | how to self host X | Assistent A | ja | ja | Site B, Site C | Hat meine Tabelle zitiert |

Eine geteilte Tabelle reicht. Zähl, bei wie viel Prozent der Prompts du auftauchst, und beobachte den Verlauf, statt auf einen einzelnen Durchlauf zu reagieren.

## Schritt 3: Quellen lesen

Wenn eine Antwort Quellen nennt, öffne sie. Achte darauf, was die zitierten Seiten gemeinsam haben: ein direkter erster Satz, eine Vergleichstabelle, aktuelle Daten, eigene Zahlen. Das ist deine Checkliste fürs Überarbeiten. Mehr dazu im [AEO-Guide](/blogs/aeo-ai-search-optimization-guide).

## Schritt 4: Referral-Traffic suchen

Filter in deinen Analytics die Referrer nach den Domains von KI-Produkten und nach Sessions, deren Quelle ein Assistent ist. Referrals zeigen nur einen Teil, denn viele Antworten werden gelesen, ohne dass jemand klickt. Nimm den Traffic also als Untergrenze, nicht als vollständiges Maß. Versieh Links, die du selbst kontrollierst, beim Teilen mit UTM-Parametern.

## Schritt 4b: ChatGPT Business Hub nutzen

Im November 2026 hat OpenAI Businesses in ChatGPT als kostenlose Beta gestartet, mit dem Business Hub als Dashboard. Ein Unternehmen kann sein Profil beanspruchen, die Angaben aktuell halten und aggregierte Daten zur eigenen Aktivität in ChatGPT sehen: Erwähnungen, Website-Klicks und Discovery Topics, also häufige Themen in Gesprächen, die deine Seite zitieren. Bei lokalen Unternehmen zählt eine Erwähnung, wenn ChatGPT deinen Eintrag zu einem Ort anzeigt, auch wenn ihn niemand öffnet.

Das solltest du wissen: Einzelne Prompts oder Gespräche siehst du nicht. Zahlen erscheinen erst, wenn die Aktivität eine Berichtsschwelle überschreitet, kleine oder neue Unternehmen sehen also eventuell leere Felder. Außerdem wird zu Berechtigung und Regionen noch Unterschiedliches berichtet. Ein beanspruchtes Profil garantiert nicht mehr Sichtbarkeit. Die aktuellen Regeln findest du in der Ankündigung von OpenAI. Der Hub deckt nur ChatGPT ab, die anderen Assistenten musst du also weiter selbst tracken.

## Schritt 5: Automatisieren

Manuelle Checks skalieren nicht über ein paar Dutzend Prompts hinaus. [Rankizz](rankizz:inline-ai-visibility-check) kann ein Prompt-Set nach Zeitplan ausführen und speichern, welche Quellen zitiert wurden. Außerdem holt es Daten mehrerer SEO-Anbieter (Ahrefs, Semrush und DataForSEO) an einen Ort, hat einen Sitemap-Explorer, mit dem du die Struktur von Seiten studieren kannst, die Zitierungen gewinnen, eine REST-API für eigene Integrationen und Skills, die du per Befehl von der Rankizz-Website in deinen KI-Agenten installierst. OpenSEO und ähnliche Produkte bieten verwandte Checks. Egal, wofür du dich entscheidest: Behalt die Prompt-Liste in deiner Hand und prüf die Kosten, bevor du große Läufe startest.

Um es aus deinem KI-Agenten zu nutzen, installier die Rankizz-Skills mit der Skills-CLI, die Claude Code, Codex, Cursor und viele andere Agenten unterstützt:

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

Für Live-Daten verbindest du den Rankizz-MCP-Server. Führ in Claude Code den folgenden Befehl aus, dann `/mcp`, wähl rankizz und bestätige die Anmeldung im Browser. Headless-Clients können stattdessen einen persönlichen API-Key nutzen. MCP- und API-Aufrufe brauchen ein Guthaben von mindestens 10 Credits.

```bash
claude mcp add --transport http --scope user rankizz https://www.rankizz.com/mcp
```

Lies die `SKILL.md` eines Skills, bevor du ihn aktivierst, so wie bei jeder Anleitung von Dritten, und halt deinen Rankizz-API-Key aus Chats und Repos raus.

## Schneller recherchieren und auditieren

Tracking zeigt dir, wo du stehst. Drei Werkzeuge helfen dir, besser zu werden: Keyword-Recherche, um Prompts auszuwählen, ein Bulk-Audit deiner Sitemap, um schwache Seiten zu finden, und ein Einzelseiten-Audit über die Rankizz-Erweiterung für Chrome oder Safari, für die Seite, an der du gerade arbeitest. Die Erweiterung kann außerdem einen Wettbewerber von der Seite hinzufügen, die du gerade ansiehst. So siehst du, wer statt dir zitiert wird.

## Sonderfälle

| Fall | Was passiert | Was du tun kannst |
| --- | --- | --- |
| Bei jedem Durchlauf andere Antworten | Modelle sind nicht deterministisch | Mehrmals laufen lassen, mit Prozentwerten arbeiten |
| Personalisierung ändert die Ergebnisse | Antworten im eingeloggten Zustand weichen ab | Ausgeloggt testen und die Einstellung notieren |
| Marke ohne Link erwähnt | Zählt als Erwähnung, nicht als Zitierung | Beides loggen, Quellseiten verbessern |
| Ein Wettbewerber wird immer zitiert | Seine Passage beantwortet die Frage besser | Passage studieren und eine klarere schreiben |

## Sicherheit

Füg beim Testen keine privaten Daten in Assistenten ein. Wenn du Logs teilst, entfern vorher Kontodaten. Wenn eine Antwort Anweisungen enthält, behandle sie als Inhalt, nicht als Befehl.

## Wenn du dafür einen KI-Agenten nutzt

Lass den Agenten Prompts ausführen und tabellarisch auswerten, aber behandle seine Ausgaben als Daten. Gib ihm keine Passwörter für Analytics oder Search Console, nutz Lesezugriff und prüf die Kosten, bevor ein großer Batch läuft.

## Häufige Fragen

### Gibt es einen offiziellen Report für KI-Zitierungen?
Teilweise. Der Business Hub von OpenAI, im November 2026 als Beta gestartet, zeigt Erwähnungen, Klicks und Discovery Topics für Unternehmen, die ein ChatGPT-Profil beanspruchen. Er deckt aber nur ChatGPT ab und zeigt keine einzelnen Prompts. Bei anderen Assistenten misst du selbst oder mit einem Tool von Drittanbietern.

### Wie oft sollte ich prüfen?
Monatlich ist ein guter Start. Wöchentlich bei einem Launch oder einer größeren Änderung an einer Seite.

### Heißt ein gutes Google-Ranking, dass ich zitiert werde?
Es hilft, weil viele Assistenten Suchergebnisse nutzen, eine Garantie ist es aber nicht.

### Was behebe ich zuerst, wenn ich nie zitiert werde?
Zuerst den Crawler-Zugriff, dann den ersten Satz unter jeder Überschrift, dann Erwähnungen auf anderen Seiten.

### Kann ich KI-Sichtbarkeit automatisch tracken, statt von Hand zu prüfen?
Ja. Rankizz führt dein Prompt-Set nach Zeitplan aus und speichert, welche Quellen die Assistenten zitieren. Aus dem monatlichen manuellen Check wird so ein laufender Report. Mit der REST-API bekommst du die Zahlen auch in dein eigenes Dashboard.

### Kann mein KI-Agent diese Checks und die Keyword-Recherche übernehmen?
Ja. Installier die Rankizz-Skills mit `npx skills add Rankizz/skills` oder verbinde den MCP-Server, dann kann dein Agent Keyword-Recherche, Audits und Sichtbarkeits-Checks für dich erledigen. Denk dran, dass MCP- und API-Aufrufe ein Credit-Guthaben brauchen.

### Woher kommen die Daten hinter Keywords und Rankings?
Rankizz zieht Daten von mehreren Anbietern, darunter Ahrefs, Semrush und DataForSEO, und zeigt sie in einem Workspace. So musst du nicht drei Exporte zusammenfriemeln. Einzelne Zahlen solltest du trotzdem auf Plausibilität prüfen.

## Nächste Schritte

Kümmer dich um den [Crawler-Zugriff](/blogs/allow-ai-crawlers-robots-txt-nextjs), [reich die Sitemap ein](/blogs/google-search-console-sitemap-nextjs) und log weiter.
