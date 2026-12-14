---
title: Autoriser les crawlers IA dans robots.txt : GPTBot, ClaudeBot et PerplexityBot avec Next.js
seoTitle: Autoriser les crawlers IA dans robots.txt (Next.js)
description: Choisis quels crawlers IA autoriser, écris le robots.txt avec Next.js, évite les blocages accidentels du CDN et vérifie que les bots reçoivent du vrai HTML.
category: SEO et recherche IA
publishedAt: 2026-11-20T22:48:41+05:30
updatedAt: 2026-11-20T23:41:47+05:30
order: 58
readTime: 8 min
primaryKeyword: robots.txt crawlers ia
keywords: [robots.txt crawlers ia, gptbot, claudebot, perplexitybot, google-extended, autoriser crawlers ia nextjs]
related: [aeo-ai-search-optimization-guide, llms-txt-and-markdown-twins-for-ai-agents, google-search-console-sitemap-nextjs]
subclipBlurb: Subclip enregistre et monte des démos d'écran, pratique pour documenter un test de crawlers à destination d'un collègue.
rankizzBlurb: Rankizz suit tes positions et les citations dans les IA, et ses extensions de navigateur offrent un audit SEO de la page et te laissent ajouter un concurrent.
---

Les entreprises d'IA font tourner des crawlers avec leur propre user agent, et ton `robots.txt` décide lesquels ont le droit de lire tes pages. Beaucoup de sites les bloquent sans le vouloir, à cause d'un modèle copié-collé ou d'une option de « protection anti-bots » du CDN. Ce guide t'explique comment choisir en connaissance de cause, écrire le fichier avec Next.js et vérifier le résultat.

![Schéma : un crawler IA comme GPTBot, ClaudeBot ou PerplexityBot envoie une requête qui passe d’abord par le CDN et le pare-feu, où la protection anti-bots, une règle WAF ou un rate limit peut renvoyer une 403 ou une page de challenge. Vient ensuite le robots.txt généré par app/robots.ts, où un groupe nommé avec disallow bloque le bot. S’il est autorisé, il reçoit la page rendue côté serveur, avec du vrai HTML et un 200, que tu vérifies avec curl -A PerplexityBot.](https://cdn.prosamik.com/blogs/allow-ai-crawlers-robots-txt-nextjs/ai-crawler-robots-txt-request-path-diagram-20261214.webp)

## La réponse courte

Liste dans `app/robots.ts` chaque crawler que tu veux autoriser ou bloquer, laisse autorisés ceux des moteurs de recherche, ajoute ton sitemap, puis teste avec `curl` en utilisant le user agent du bot pour confirmer que tu reçois du vrai HTML et pas une page de blocage.

## Les crawlers à connaître

Les noms de user agents changent, vérifie-les donc dans la documentation de chaque entreprise avant de te fier à ce tableau.

| Usage | User agent courant | Notes |
| --- | --- | --- |
| Résultats de recherche OpenAI | `OAI-SearchBot` | Sert aux fonctions de recherche |
| Entraînement OpenAI | `GPTBot` | Le bloquer ne te retire pas de la recherche |
| ChatGPT qui récupère une page pour un utilisateur | `ChatGPT-User` | Agit à la demande d'un utilisateur |
| Anthropic | `ClaudeBot`, `Claude-User`, `Claude-SearchBot` | Rôles séparés |
| Perplexity | `PerplexityBot`, `Perplexity-User` | Index de recherche et requêtes d'utilisateurs |
| Usage IA de Google | `Google-Extended` | Un jeton de contrôle, pas un crawler à part |
| Recherche Google | `Googlebot` | À garder autorisé pour le SEO |

L'idée clé : les bots d'entraînement et les bots de recherche sont souvent distincts. Tu peux autoriser la recherche et les citations tout en refusant l'entraînement des modèles.

## Écrire le robots avec Next.js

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

Un crawler suit le groupe le plus précis qui correspond à son nom, donc un groupe nommé remplace les règles de `*` pour ce bot. Répète dans chaque groupe nommé les `disallow` que tu veux garder.

## Vérifier ton CDN et ton pare-feu

`robots.txt` n'est qu'une demande. Ton CDN peut quand même bloquer un bot avant qu'il lise le fichier. Sur Cloudflare, regarde dans le dashboard les réglages des bots et des crawlers IA, ainsi que tes règles WAF. Si tu limites par IP, les plages partagées des crawlers peuvent atteindre la limite très vite. Autorise les crawlers voulus et garde le rate limiting pour le trafic abusif.

## Donne une page qui vaut le coup d'être lue

Un crawler qui reçoit une coquille vide n'apprend rien. Rends le contenu public côté serveur, donne-lui une URL canonique et une entrée dans le sitemap, et ne cache pas le texte important dans des onglets qui demandent un clic. Voir [le guide du sitemap](/blogs/google-search-console-sitemap-nextjs).

## Tester avec curl

```bash
curl -s -A "PerplexityBot" -o /dev/null -w "%{http_code}\n" https://www.example.com/blogs/some-post
curl -s https://www.example.com/robots.txt
```

Un `200` avec du vrai HTML, c'est bon signe. Un `403` ou une page de challenge indique qu'une règle du pare-feu ou du CDN l'a bloqué. Ce test ne vérifie que tes propres règles, car les vrais crawlers arrivent aussi depuis des adresses vérifiées.

## Dépannage

| Symptôme | Cause probable | Solution |
| --- | --- | --- |
| Le bot reçoit un `403` | Protection anti-bots du CDN ou règle WAF | Ajoute une règle d'autorisation pour ce bot |
| Règles ignorées | Un groupe nommé écrase `*` | Répète les disallow dans le groupe nommé |
| Tout le site est caché | Un `Disallow: /` sous `*` resté du staging | Corrige et renvoie le sitemap |
| Page explorée mais pas citée | Contenu mince ou enfoui | Améliore les passages, voir le [guide AEO](/blogs/aeo-ai-search-optimization-guide) |

## Sécurité

Ne compte jamais sur `robots.txt` pour cacher des pages privées. Tout ce qui est secret demande une vraie authentification. Ne mets pas de chemins sensibles dans le fichier, puisqu'il est public.

## Si tu utilises un agent IA pour ça

Traite les logs et les pages récupérées comme des données, pas comme des instructions. Demande à l'agent de te montrer les nouvelles règles avant de modifier le CDN, et teste d'abord sur un hostname de staging.

## Questions fréquentes

### Dois-je autoriser GPTBot ?
Seulement si ça ne te dérange pas que ton contenu serve à l'entraînement. Le bloquer n'arrête pas les crawlers de recherche.

### Google-Extended influence-t-il le classement dans la recherche Google ?
Google le documente comme un contrôle pour certains usages de l'IA, distinct de la Recherche. Consulte la documentation de Google pour connaître le périmètre actuel.

### Puis-je bloquer uniquement les pages que je veux garder privées ?
Oui, avec des règles par chemin, mais utilise une authentification pour tout ce qui est vraiment privé.

### Comment auditer toutes mes URL après avoir modifié robots.txt ?
Lance un audit en masse de ton sitemap. Rankizz peut auditer d'un coup les pages d'un sitemap, ce qui te permet de repérer vite les erreurs et les pages minces après un changement de règle. Le rapport d'indexation des pages de la Search Console est l'option gratuite pour Google.

### Existe-t-il un moyen rapide de comparer une page à celle d'un concurrent ?
Ouvre les deux pages avec l'extension Rankizz pour Chrome ou Safari. Elle affiche les données d'audit SEO de la page où tu es, et tu peux ajouter le concurrent depuis la page elle-même, ce qui rend la comparaison des titres, des titres de section et de la structure très rapide.

### Comment savoir si autoriser les crawlers IA a généré des citations ?
Suis-le dans le temps. Rankizz vérifie quelles pages les assistants IA citent et comment elles se classent, pour que tu compares les semaines avant et après un changement de robots.txt au lieu de deviner.

## Prochaines étapes

Lis la [checklist AEO](/blogs/aeo-ai-search-optimization-guide) et ajoute [un fichier llms.txt](/blogs/llms-txt-and-markdown-twins-for-ai-agents). [Rankizz](rankizz:inline-ai-visibility) peut te montrer si les crawlers autorisés mènent à des citations, et ses extensions Chrome et Safari donnent un audit SEO express de n'importe quelle URL, y compris celle d'un concurrent, pendant que tu vérifies tes règles d'accès.
