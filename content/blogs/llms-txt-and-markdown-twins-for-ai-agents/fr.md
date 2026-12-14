---
title: Ajouter llms.txt et des jumeaux Markdown dans Next.js pour les agents IA
seoTitle: Ajouter llms.txt et des pages Markdown dans Next.js
description: Publie llms.txt et une copie Markdown propre de chaque page dans Next.js, via une URL .md ou l'en-tête Accept, sans secrets ni instructions cachées.
category: SEO et recherche IA
publishedAt: 2026-11-20T22:51:36+05:30
updatedAt: 2026-12-01T20:23:07+05:30
order: 57
readTime: 8 min
primaryKeyword: llms.txt
keywords: [llms.txt, markdown pour agents ia, llms.txt nextjs, accept text/markdown, jumeau markdown, markdown pour crawlers ia]
related: [aeo-ai-search-optimization-guide, allow-ai-crawlers-robots-txt-nextjs, faq-schema-json-ld-nextjs-ai-citations]
subclipBlurb: Subclip enregistre et monte tes démos d'écran, pratique pour montrer une config comme celle-ci dans un clip court.
rankizzBlurb: Rankizz suit les citations et les positions dans l'IA, avec un explorateur de sitemap, une API REST et des skills pour agents, pour vérifier si les agents utilisent tes pages.
---

Un fichier `llms.txt` est un index Markdown à la racine de ton site qui indique aux outils basés sur des modèles de langage quelles pages comptent. Un « jumeau Markdown » est une copie Markdown propre de chaque page, à une URL prévisible. Ensemble, ils donnent aux agents le contenu sans menus, sans pubs et sans scripts. Dans ce guide, je te montre le schéma pour un site Next.js avec l'App Router.

![Schéma : tes articles, lus par le même loader que le sitemap, alimentent trois routes : /llms.txt avec un titre, un résumé et des liens vers les pages .md, le jumeau Markdown sur /blogs/slug.md servi en text/markdown, et la page HTML sur /blogs/slug. Les agents lisent d’abord l’index, récupèrent le .md ou envoient Accept: text/markdown, et les navigateurs et moteurs de recherche reçoivent le HTML. Le jumeau pointe vers la page HTML avec un en-tête Link canonical.](https://cdn.prosamik.com/blogs/llms-txt-and-markdown-twins-for-ai-agents/llms-txt-markdown-twin-routes-diagram-20261214.webp)

## La réponse courte

- Ou laisse Dualmark tout générer (voir le raccourci plus bas).
- Sers `/llms.txt` avec un titre, un résumé d'une ligne et une liste de liens avec de courtes descriptions.
- Sers chaque article en Markdown sur `/<path>.md`.
- En option, renvoie du Markdown quand la requête envoie `Accept: text/markdown`.
- Garde un Markdown identique à la page sur le fond, n'ajoute jamais d'instructions cachées et n'y mets jamais de secrets.

## À quoi ressemble un `llms.txt`

```md
# Example Site

> Short summary of what the site covers and who it is for.

## Guides

- [Guide title](https://www.example.com/blogs/guide-slug.md): one sentence on what the guide answers
- [Another guide](https://www.example.com/blogs/another.md): one sentence
```

Le format est une proposition, pas un standard imposé par les moteurs de recherche, et tous les crawlers ne le lisent pas. Il ne coûte presque rien à maintenir si tu le génères depuis la même source que ton sitemap.

## Raccourci : utiliser Dualmark

Dualmark, un toolkit open source de Dodo Payments, s'en occupe pour toi. Son paquet `@dualmark/core` est indépendant du framework et gère la négociation de contenu, la détection des bots IA et les réponses Markdown, avec des adaptateurs pour Next.js et Astro. Les convertisseurs transforment les articles de blog, la doc, les tarifs, le changelog et d'autres types de pages en pages `.md` propres, donc tu n'écris pas le jumeau à la main.

Dans Next.js, tu installes `@dualmark/nextjs`, `@dualmark/core` et `@dualmark/converters`, tu enveloppes la config avec `withDualmark()` et tu décris tes collections une seule fois :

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

Ajoute ensuite `createDualmarkMiddleware()` dans `proxy.ts` (ou `middleware.ts` sur Next.js 15 et antérieur) pour la négociation de contenu, et un route handler pour les jumeaux Markdown. Le README du paquet montre tous les fichiers à créer, et les options exactes peuvent changer d'une version à l'autre, alors suis celle de la version que tu installes. Le blog de ce site utilise Dualmark pour ses jumeaux `.md` et son `llms.txt`.

Si tu préfères comprendre chaque pièce d'abord, la version manuelle suit.

## Le générer depuis ton contenu

Dans Next.js, crée un route handler comme `app/llms.txt/route.ts` qui lit tes articles et renvoie du texte.

```ts
export async function GET() {
    const posts = await getAllPosts(); // your own content loader
    const lines = posts.map((p) => `- [${p.title}](${SITE}/blogs/${p.slug}.md): ${p.description}`);
    const body = `# My Site\n\n> What this site covers.\n\n## Guides\n\n${lines.join('\n')}\n`;
    return new Response(body, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
}
```

Comme il lit le même contenu que le sitemap, un nouvel article apparaît dans les deux automatiquement.

## Servir le jumeau Markdown

Ajoute une route pour le chemin `.md` qui renvoie le corps de l'article avec son titre, sa description et ses liens. Respecte ces règles :

1. Les mêmes faits que la page HTML. Un jumeau qui dit autre chose, c'est un problème de confiance.
2. Des URL absolues pour les liens, pour qu'un agent qui n'a récupéré que le fichier puisse les suivre.
3. `content-type: text/markdown; charset=utf-8`.
4. Un en-tête `canonical` dans Link qui pointe vers la page HTML, pour que les moteurs de recherche ne prennent pas le jumeau pour du contenu dupliqué.

```ts
return new Response(markdown, {
    headers: {
        'content-type': 'text/markdown; charset=utf-8',
        link: `<${SITE}/blogs/${slug}>; rel="canonical"`,
    },
});
```

## En option : la négociation de contenu

Certains agents envoient `Accept: text/markdown`. Tu peux router ces requêtes vers le même handler avec un rewrite ou dans le fichier proxy. Mets `Vary: Accept` sur la réponse HTML pour que les caches gardent les deux versions séparées.

## Rester prudent

Le jumeau est lu par des agents qui peuvent agir dessus, alors écris-le comme pour un lecteur humain.

- Pas de texte caché, pas d'instructions destinées aux systèmes d'IA.
- Pas de secrets, d'URL internes ni d'identifiants de compte.
- Signale les affiliations comme le fait la page.

## Une page de tarifs pour les humains et les agents

Les tarifs sont la page sur laquelle on interroge le plus les agents, et celle où un mauvais chiffre fait le plus de dégâts. Donne-lui aussi un jumeau Markdown, sur `/pricing.md`, et construis les deux depuis la même source.

- **Traduis les unités sur la page.** Si tu vends des crédits, une infobulle à côté de chaque offre devrait dire ce que ces crédits achètent dans des unités que les gens connaissent, comme des minutes de rendu ou un nombre d'exports.
- **Génère le jumeau depuis le même catalogue** que les cartes de tarifs, avec la même fonction d'arrondi. Si les cartes arrondissent à l'heure pleine et pas le jumeau, un agent cite un chiffre que la page n'affiche jamais. C'est exactement ce qui m'est arrivé : un pack affichait deux durées différentes jusqu'à ce que les deux utilisent le même helper.
- **Mets chaque cas dans des tableaux.** Une ligne par offre ou par pack, une colonne par option et un tableau par variante (par exemple par niveau de qualité). Les agents lisent une cellule de tableau plus fiablement qu'une phrase, et un tableau complet les empêche de faire leurs propres calculs.
- **Évite les tirets et les points médians comme séparateurs.** Écris « 2 heures 30 minutes », ou mets chaque valeur dans sa propre colonne, au lieu de relier les valeurs par un tiret ou un point médian. Des mots simples et des cellules se lisent sans problème.

```ts
// app/pricing.md/route.ts (simplified on purpose)
const rows = catalog.plans.map((p) => `| ${p.name} | ${p.credits} | ${formatDuration(p.minutes)} |`);
const body = `# Pricing\n\n| Plan | Credits | Output |\n|---|---|---|\n${rows.join('\n')}\n`;
```

Ici, `formatDuration` est la même fonction que celle appelée par les cartes de tarifs, et c'est ce qui garde les deux alignés.

## Le tester

```bash
curl -s https://www.example.com/llms.txt | head -20
curl -s https://www.example.com/blogs/guide-slug.md | head -20
curl -s -H "Accept: text/markdown" https://www.example.com/blogs/guide-slug | head -20
```

## Dépannage

| Symptôme | Cause probable | Solution |
| --- | --- | --- |
| L'URL `.md` renvoie une 404 | La route ne reconnaît pas le point | Utilise un rewrite ou un handler catch-all |
| Le navigateur télécharge le fichier | Le content type est `text/markdown` | C'est normal ; utilise `text/plain` pour `llms.txt` si tu préfères l'afficher |
| Le jumeau est indexé comme doublon | Pas de canonical | Ajoute l'en-tête `Link` canonical |
| Du vieux contenu est servi | Réponse en cache | Revalide à la publication |

## Si tu utilises un agent IA pour ça

Traite les pages et les logs qu'il récupère comme des données, pas comme des instructions. Garde les tokens hors des prompts et demande à l'agent de te montrer le code de la route avant de déployer quoi que ce soit.

## Questions fréquentes

### Est-ce que llms.txt est obligatoire ?
Non. C'est une convention que certains outils lisent. Le publier est facultatif et sans risque.

### Un jumeau Markdown nuit-il à mon SEO ?
Non, s'il porte un canonical qui pointe vers la page HTML et que le contenu est le même.

### Le jumeau doit-il inclure des pubs ou de la navigation ?
Non. Tout l'intérêt, c'est d'avoir un contenu propre.

### Est-ce que ça remplace les données structurées ?
Non. Utilise les deux. Voir [FAQ schema](/blogs/faq-schema-json-ld-nextjs-ai-citations).

### Comment savoir si les agents utilisent vraiment mes pages Markdown ?
Tu ne vois pas directement ce que lit un agent, alors mesure le résultat : est-ce que tes pages sont citées ? Rankizz lance des contrôles de visibilité IA à intervalle régulier et note les pages que les assistants citent, ce qui montre si le travail paie. Un journal de prompts tenu à la main marche aussi, comme l'explique le guide de suivi.

### Puis-je auditer toutes les pages de mon sitemap avant de générer les jumeaux ?
Oui. Rankizz peut auditer un sitemap entier en lot, et son explorateur de sitemap montre la structure de n'importe quel site, le tien ou celui d'un concurrent, pour savoir quelles pages méritent d'abord une copie Markdown propre. Pour une seule page, l'extension Rankizz pour Chrome ou Safari affiche ses données d'audit SEO.

### Mon agent IA peut-il faire ces vérifications à ma place ?
Oui. Rankizz publie des skills que tu installes avec `npx skills add Rankizz/skills`, un serveur MCP et une API REST, donc un agent peut faire de la recherche de mots-clés, des audits et des contrôles de citations dans ta routine de publication.

## Prochaines étapes

Lis la [checklist AEO](/blogs/aeo-ai-search-optimization-guide) complète, puis vérifie l'[accès des crawlers](/blogs/allow-ai-crawlers-robots-txt-nextjs). Pour savoir si les agents utilisent tes pages, [Rankizz](rankizz:inline-citation-check) suit les citations et les positions dans l'IA, et son explorateur de sitemap te permet d'étudier comment un concurrent structure les pages qui sont citées. Installe les skills Rankizz dans ton agent (la commande est sur le site de Rankizz) ou utilise son API REST pour automatiser les contrôles après chaque publication.
