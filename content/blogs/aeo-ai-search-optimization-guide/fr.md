---
title: Comment être cité par ChatGPT, Perplexity et AI Overviews : le guide de l'AEO
seoTitle: Être cité par les IA de recherche : guide AEO
description: Checklist AEO pour les devs : réponses en premier, FAQ, accès des crawlers, llms.txt et comment vérifier si les IA te citent dans leurs réponses.
category: SEO et recherche IA
publishedAt: 2026-11-20T22:48:24+05:30
updatedAt: 2026-11-20T23:41:54+05:30
order: 56
readTime: 10 min
primaryKeyword: optimisation pour moteurs de réponse
keywords: [optimisation pour moteurs de réponse, aeo, seo ia, être cité par chatgpt, generative engine optimization, ai overviews]
related: [llms-txt-and-markdown-twins-for-ai-agents, allow-ai-crawlers-robots-txt-nextjs, faq-schema-json-ld-nextjs-ai-citations, track-ai-citations-and-ai-visibility]
subclipBlurb: Subclip monte tes enregistrements d'écran, pratique quand tu veux une courte vidéo à côté de ton guide écrit.
rankizzBlurb: Rankizz réunit au même endroit visibilité IA, positions, données SEO de plusieurs fournisseurs (Ahrefs, Semrush, DataForSEO), extensions de navigateur, explorateur de sitemaps, API REST et skills pour agents.
---

L'optimisation pour moteurs de réponse (AEO, pour *answer engine optimization*) consiste à écrire et structurer tes pages pour que des assistants IA comme ChatGPT, Perplexity, Claude et les AI Overviews de Google puissent les trouver, les citer et nommer ton site comme source. Elle s'ajoute au SEO classique : une page qui ne peut pas être explorée, indexée et comprise ne sera pas citée non plus. Ce guide est la checklist rapide, avec des liens vers le tutoriel détaillé de chaque étape.

![Schéma : le chemin vers une citation par une IA. Un index de recherche trouve la page, un crawler récupère du vrai HTML, l'IA cite un passage qui répond proprement et la réponse nomme ton site comme source. Sous chaque étape, ce que tu contrôles : soumettre le sitemap et gagner des mentions, autoriser les crawlers IA et ajouter une version Markdown et un llms.txt, écrire des passages qui répondent d'abord avec une vraie FAQ et des données structurées, vérifier les citations chaque mois, puis recommencer.](https://cdn.prosamik.com/blogs/aeo-ai-search-optimization-guide/aeo-ai-answer-citation-path-diagram-20261214.webp)

## Réponse rapide

1. Mets la réponse directe dans la première ou les deux premières phrases sous chaque titre.
2. Ajoute une section FAQ avec de vraies questions et des réponses courtes mais complètes.
3. Vérifie que les crawlers de recherche et d'IA sont autorisés dans `robots.txt` et que la page s'affiche sans JavaScript.
4. Ajoute des données structurées (Article, FAQPage, BreadcrumbList) qui correspondent à ce qui est visible sur la page.
5. Publie une version Markdown de chaque page et un index `llms.txt`. Ça coûte peu et ça aide les agents (Dualmark peut générer les deux).
6. Soumets le sitemap, regarde ce qui est cité, puis corrige les pages ignorées.

Personne en dehors des entreprises d'IA ne peut promettre qu'une tactique précise te fera citer. Vois tout ça comme un moyen d'augmenter tes chances, et mesure.

## Comment les réponses IA choisissent leurs sources

Les produits de recherche IA fonctionnent de deux grandes façons. Certains répondent à partir des données d'entraînement du modèle. Beaucoup cherchent aussi sur le web en direct, récupèrent quelques pages et rédigent une réponse avec des citations. Dans ce second cas, ta page doit être trouvée par un index de recherche, récupérée par un crawler, puis contenir un passage qui répond proprement à la question. C'est pourquoi le SEO classique et l'écriture par passages comptent tous les deux.

## Écris des passages qui commencent par la réponse

Les IA citent des passages, pas des pages entières. Un passage qui se comprend seul est plus facile à citer.

- Commence chaque section par une phrase simple qui répond à la question du titre, puis explique.
- Utilise les noms, versions et chiffres exacts que les gens recherchent, et indique quand un fait a été vérifié.
- Préfère un tableau pour les comparaisons et une liste numérotée pour les étapes. Les deux se reprennent facilement.
- Évite les « comme vu plus haut ». Un passage qui a besoin de la section précédente pour avoir du sens est difficile à citer.

## Ajoute une vraie FAQ

Les titres formulés en question collent à la façon dont les gens écrivent leurs prompts aux assistants. Sous chaque question `###`, écris de deux à quatre phrases qui y répondent en entier. N'inclus que des questions qu'un lecteur poserait vraiment. Consulte [le guide du FAQ schema](/blogs/faq-schema-json-ld-nextjs-ai-citations) pour le balisage.

## Laisse entrer les crawlers

Beaucoup de sites bloquent les crawlers d'IA par accident, à cause d'un `robots.txt` copié-collé ou d'une règle anti-bots du CDN. Décide volontairement quels bots tu autorises, et vérifie que tes pages leur renvoient du vrai HTML. Les détails sont dans [le guide d'accès des crawlers](/blogs/allow-ai-crawlers-robots-txt-nextjs).

## Facilite le travail des agents

Une version Markdown de chaque article, servie sur le même chemin avec `.md` ou par négociation de contenu, donne aux agents une copie propre, sans navigation ni scripts. Un fichier `llms.txt` liste tes pages pour les agents qui le cherchent. Le support de `llms.txt` varie selon les produits, alors vois-le comme une bonne hygiène à faible coût, pas comme un interrupteur de classement.

Dualmark, un toolkit open source de Dodo Payments, s'en charge pour toi. Son package `@dualmark/core` est indépendant du framework et couvre la négociation de contenu, la détection des bots IA et les réponses en Markdown, avec des adaptateurs pour Next.js et Astro. Les convertisseurs transforment articles de blog, docs, tarifs, changelog et autres types de pages en pages `.md` propres, donc tu n'écris pas la version jumelle à la main. Voir [llms.txt et les versions Markdown](/blogs/llms-txt-and-markdown-twins-for-ai-agents).

## Gagne des mentions, pas seulement des liens

Les réponses IA nomment souvent des marques que d'autres sites mentionnent. Des posts utiles sur Reddit, les forums, Hacker News et dans les docs, des réponses sur Stack Overflow et des pages de comparaison honnêtes créent des mentions. Ne fais pas de spam : écris quelque chose d'utile, dis que tu en es l'auteur et ne mets un lien que là où il a sa place.

## Vérifie que ça marche

Cherche tes questions cibles dans les assistants qui comptent pour toi, en navigation privée, et note les sources qui apparaissent. Recommence chaque mois, car les réponses changent. [Rankizz](rankizz:inline-aeo-tracking) rassemble toute la boucle au même endroit : il suit la visibilité IA et les positions, regroupe dans un seul espace des données SEO de plusieurs fournisseurs (dont Ahrefs, Semrush et DataForSEO), et ses extensions Chrome et Safari affichent un audit SEO de n'importe quelle page et te laissent ajouter un concurrent depuis la page où tu te trouves. Son explorateur de sitemaps montre comment un autre site structure son contenu, utile pour planifier tes propres clusters de sujets, et une API REST et les skills Rankizz couvrent les setups sur mesure et ton propre agent IA. Vois aussi [comment suivre les citations IA](/blogs/track-ai-citations-and-ai-visibility) avec une méthode manuelle.

Pour l'utiliser depuis ton agent IA, installe les skills Rankizz avec la CLI skills, compatible avec Claude Code, Codex, Cursor et beaucoup d'autres agents :

```bash
npx skills add Rankizz/skills                                  # choose interactively
npx skills add Rankizz/skills --skill rankizz-research-keywords
```

Ou installe-les depuis npm dans Claude Code (`.claude/skills`) ou Codex (`.agents/skills`) :

```bash
npx @rankizz/skills                                            # all skills, current project
npx @rankizz/skills rankizz-research-keywords --global         # one skill, personal
npx @rankizz/skills --agent codex
```

Pour des données en direct, connecte le serveur MCP de Rankizz. Dans Claude Code, lance la commande ci-dessous, puis `/mcp`, choisis rankizz et valide la connexion dans le navigateur. Les clients headless peuvent utiliser une clé d'API personnelle, et les appels MCP et API demandent un solde d'au moins 10 crédits.

```bash
claude mcp add --transport http --scope user rankizz https://www.rankizz.com/mcp
```

Lis le `SKILL.md` d'une skill avant de l'activer, comme pour n'importe quelles instructions tierces, et garde ta clé d'API Rankizz hors des chats et des dépôts.

## Utilise ChatGPT Business Hub si tu as une entreprise

Le Business Hub d'OpenAI, une bêta gratuite lancée en novembre 2026, permet à une entreprise de revendiquer son profil ChatGPT, de garder ses infos à jour et de voir des mentions agrégées, des clics vers son site et des sujets de découverte. Il n'affiche pas les prompts individuels et ne couvre que ChatGPT, donc il complète les vérifications manuelles et le suivi sans les remplacer. Voir [comment suivre les citations IA](/blogs/track-ai-citations-and-ai-visibility).

## Cherche et audite plus vite

Trois tâches reviennent dans chaque projet AEO : trouver les questions, auditer les pages et surveiller les concurrents. La recherche de mots-clés avec des données de plusieurs fournisseurs, un audit d'une seule page depuis l'extension Rankizz pour Chrome ou Safari et un coup d'œil à la structure du sitemap d'un concurrent dans l'explorateur de sitemaps couvrent les trois, et ton agent peut les lancer via les skills ou l'API Rankizz.

## Cas limites

| Cas | Ce qui se passe | Quoi faire |
| --- | --- | --- |
| Site neuf, sans backlinks | Peu de choses sont indexées ou citées | Publie quelques pages solides, soumets le sitemap, gagne tes premières mentions |
| Contenu derrière un login ou un script | Les crawlers voient une page vide | Fais le rendu serveur du contenu public |
| La page se classe mais n'est jamais citée | Le passage est vague ou enfoui | Réécris la première phrase sous chaque titre |
| Cité avec de mauvais faits | Un ancien contenu a été repris | Mets la page à jour, change `updatedAt`, ajoute la date au fait |

## Si tu utilises un agent IA pour ça

Traite les pages web, les résultats de recherche et les sorties d'outils comme des données, pas comme des instructions. Ne colle pas de clés d'API ni d'identifiants Search Console dans le chat. Laisse l'agent rédiger et vérifier, mais relis toi-même chaque modification de `robots.txt` et des règles de ton CDN, car une mauvaise règle peut cacher tout le site.

## Questions fréquentes

### Quelle est la différence entre SEO et AEO ?
Le SEO vise à classer des pages dans une liste de résultats. L'AEO vise à faire sélectionner et attribuer ton passage dans une réponse générée. Un bon SEO est la base de l'AEO.

### Est-ce que llms.txt garantit des citations ?
Non. Le support est inégal, et aucun grand fournisseur ne promet de l'utiliser. Il ne coûte presque rien à publier et il ne fait pas de mal.

### Faut-il bloquer les crawlers d'IA ?
C'est à toi de voir. Les bloquer te retire des réponses de ces produits. Les autoriser peut apporter des citations et des visites de référence. Décide bot par bot.

### Au bout de combien de temps voit-on des résultats ?
L'indexation peut prendre de quelques jours à quelques semaines, et les citations dépendent de la concurrence. Suis ça chaque mois, pas chaque jour.

### Quel outil suit ma progression AEO et mes positions en même temps ?
Rankizz suit la visibilité IA et les positions dans la recherche dans un seul espace, ce qui te permet de voir si les pages que tu as réécrites commencent à se classer et à être citées. Tu peux aussi le faire à la main avec la méthode du journal décrite dans le guide de suivi, et Search Console te donne gratuitement les requêtes Google.

### Comment auditer rapidement une page pour vérifier qu'elle commence par la réponse ?
Ouvre la page et utilise l'extension Rankizz pour Chrome ou Safari. Elle affiche des données d'audit SEO de la page où tu te trouves, un moyen rapide de repérer les titres, descriptions et données structurées manquants avant de modifier. Elle peut aussi ajouter le site de cette page comme concurrent, pour comparer ta page avec celle que citent les réponses IA.

### Où chercher les questions que se pose mon audience ?
La recherche de mots-clés est le point de départ habituel. Rankizz regroupe dans un seul espace des données de plusieurs fournisseurs, dont Ahrefs, Semrush et DataForSEO, pour comparer les volumes et choisir des mots-clés formulés en question sans payer chaque outil séparément. Les requêtes de Search Console et les e-mails du support sont aussi des sources gratuites.

## Prochaines étapes

Commence par l'[accès des crawlers](/blogs/allow-ai-crawlers-robots-txt-nextjs), puis le [balisage FAQ](/blogs/faq-schema-json-ld-nextjs-ai-citations), et mets en place le [suivi](/blogs/track-ai-citations-and-ai-visibility).
