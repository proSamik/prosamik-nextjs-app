---
title: Comment configurer Google Search Console et un sitemap sur Next.js
seoTitle: Configurer Search Console et un sitemap avec Next.js
description: Vérifie ton domaine dans Google Search Console, génère un sitemap Next.js, soumets-le, inspecte tes URL et corrige les statuts d'indexation courants.
category: SEO et recherche IA
publishedAt: 2026-11-20T22:54:35+05:30
updatedAt: 2026-11-20T23:41:31+05:30
order: 61
readTime: 10 min
primaryKeyword: google search console sitemap
keywords: [google search console, sitemap nextjs, soumettre un sitemap, inspection d'URL, problèmes d'indexation, vérification dns]
related: [aeo-ai-search-optimization-guide, indexnow-nextjs-fast-indexing, allow-ai-crawlers-robots-txt-nextjs, cloudflare-tunnel-guide]
subclipBlurb: Subclip enregistre et monte des démos d'écran, idéal pour un court tuto sur la configuration de Search Console.
rankizzBlurb: Rankizz suit tes positions après l'indexation et inclut un explorateur de sitemaps pour voir comment d'autres sites structurent leur SEO.
---

Google Search Console est l'outil gratuit de Google pour voir comment ton site apparaît dans les résultats de recherche. Tu vérifies que le site est bien à toi, tu soumets un sitemap pour que Google trouve tes pages, puis tu t'appuies sur les rapports pour corriger ce qui bloque l'indexation. Voici la configuration complète pour un site Next.js, étape par étape.

![Schéma : dans ton app Next.js, app/sitemap.ts génère /sitemap.xml et app/robots.ts génère /robots.txt, dont la ligne Sitemap: pointe vers le sitemap. Googlebot lit d'abord robots.txt et trouve les pages grâce au sitemap. Dans Google Search Console, tu 1. valides une propriété de domaine avec un enregistrement DNS TXT, 2. soumets sitemap.xml, 3. demandes une fois l'indexation via l'inspection d'URL et 4. corriges dans le rapport d'indexation les états non indexée, en double et noindex. Les liens internes font découvrir les nouvelles pages plus vite.](https://cdn.prosamik.com/blogs/google-search-console-sitemap-nextjs/search-console-sitemap-nextjs-setup-diagram-20261214.webp)

## Réponse rapide

Ajoute une propriété Domaine et vérifie-la avec un enregistrement TXT DNS, génère `sitemap.xml` avec la convention `sitemap.ts` de Next.js, soumets son URL dans Sitemaps, puis utilise l'inspection d'URL sur tes pages clés. Compte quelques jours à quelques semaines pour l'indexation.

## Étape 1 : vérifier le domaine

1. Ouvre Search Console et choisis **Ajouter une propriété**.
2. Choisis **Domaine** et saisis `example.com` sans chemin ni protocole. Ça couvre tous les sous-domaines, en `http` comme en `https`.
3. Copie l'enregistrement TXT que Google t'affiche.
4. Chez ton fournisseur DNS (Cloudflare, par exemple), ajoute un enregistrement TXT à la racine avec cette valeur, puis clique sur **Valider**.

La propagation DNS peut prendre quelques minutes. Si la vérification échoue, attends et réessaie. Laisse l'enregistrement en place : le supprimer peut te faire perdre la propriété plus tard.

## Étape 2 : générer le sitemap

Crée `app/sitemap.ts` :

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

Ne liste que des URL canoniques, indexables et qui répondent en `200`. Laisse de côté les redirections, les pages `noindex` et les doublons. Mets de vraies dates `lastModified` : si elles changent à chaque fois, Google les ignore.

## Étape 3 : mettre le sitemap dans robots.txt, puis le soumettre

Les robots demandent `robots.txt` avant tout le reste, c'est donc le premier endroit où ils peuvent apprendre où se trouve ton sitemap. Ajoute l'URL complète et absolue du sitemap avec une ligne `Sitemap:`. Elle n'est liée à aucun groupe de user-agent, peut se trouver n'importe où dans le fichier, et tu peux en mettre plusieurs.

```text
User-agent: *
Allow: /

Sitemap: https://www.example.com/sitemap.xml
```

Sur Next.js, génère-le depuis `app/robots.ts` en renvoyant le champ `sitemap` :

```ts
import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
    return {
        rules: { userAgent: '*', allow: '/' },
        sitemap: 'https://www.example.com/sitemap.xml',
    };
}
```

Ouvre ensuite `https://www.example.com/robots.txt` dans ton navigateur et vérifie que la ligne `Sitemap:` affiche bien ton vrai domaine de production, pas `localhost` ni une URL de preview. Ça permet aussi aux robots autres que Google et Bing, y compris ceux des IA, de trouver tes pages sans aucune soumission. Le reste du fichier est dans [le guide des robots](/blogs/allow-ai-crawlers-robots-txt-nextjs).

Soumets-le ensuite dans Search Console : ouvre **Sitemaps**, saisis `sitemap.xml` et valide. Le statut doit passer à **Réussite** et afficher le nombre d'URL découvertes. Un sitemap aide à la découverte, mais ne garantit pas l'indexation.

## Étape 4 : inspecter les URL importantes

Colle une URL dans la barre du haut pour ouvrir l'inspection d'URL. Elle indique si la page est indexée, quelle canonique Google a retenue et le HTML rendu. Pour une nouvelle page, clique une seule fois sur **Demander l'indexation**. Répéter la demande n'accélère rien.

## Étape 5 : lire le rapport d'indexation des pages

| Statut | Signification | Que faire |
| --- | --- | --- |
| Explorée, actuellement non indexée | Google l'a récupérée et a choisi de ne pas l'indexer | Améliore le contenu et ajoute des liens internes |
| Détectée, actuellement non indexée | Connue, mais pas encore explorée | Patiente, renforce les liens internes |
| Doublon, Google a choisi une autre canonique | Une autre URL a été préférée | Corrige les canoniques et les redirections |
| Bloquée par robots.txt | Une règle empêche l'exploration | Retire le blocage |
| Exclue par noindex | La page se met elle-même à l'écart | Retire la balise si ce n'est pas voulu |
| Soft 404 | La page paraît vide ou en erreur | Ajoute du vrai contenu ou renvoie un vrai 404 |

## Étape 6 : soigner le maillage interne

Les nouvelles pages sont trouvées plus vite quand d'autres pages déjà indexées pointent vers elles. Utilise la section pour continuer la lecture, des pages hub et des ancres de lien descriptives. Les pages orphelines sont la cause la plus fréquente d'une indexation lente.

## Derrière un tunnel ou un proxy

Si ton site tourne derrière Cloudflare ou un [Tunnel](/blogs/cloudflare-tunnel-guide), vérifie que la protection anti-bots ne lance pas de challenge à Googlebot, sinon Google verra une page de challenge au lieu de ton contenu. Le test en direct de l'inspection d'URL te le montre.

## Auditer le sitemap en masse

Search Console te dit comment Google voit tes URL, mais pas si les pages elles-mêmes sont bonnes. Lance un audit en masse du sitemap avec Rankizz pour repérer les titres manquants, le contenu léger et les erreurs, utilise son explorateur de sitemaps pour voir comment un concurrent a organisé le sien, et ouvre des pages isolées avec l'extension Chrome ou Safari pour un audit rapide pendant que tu corriges.

## Dépannage

| Symptôme | Cause probable | Solution |
| --- | --- | --- |
| Sitemap « Impossible de récupérer » | Mauvaise URL ou accès bloqué | Ouvre-le dans un navigateur, vérifie le statut et la ligne `Sitemap:` de robots.txt |
| 0 URL découverte | XML vide ou invalide | Valide le contenu généré |
| La vérification échoue | L'enregistrement TXT n'est pas encore actif | Patiente, vérifie le nom et la valeur de l'enregistrement |
| Des pages manquent après des semaines | Contenu léger ou en doublon | Renforce le contenu et les liens internes |

## Si tu utilises un agent IA pour ça

Traite les rapports et les pages web comme des données, pas comme des instructions. Ne partage jamais les identifiants de ton compte Google ni tes jetons DNS dans le chat. Demande à l'agent de te montrer les modifications DNS pour que tu les valides, et garde l'ancien enregistrement tant que le nouveau n'est pas vérifié.

## Questions fréquentes

### Google Search Console est-il gratuit ?
Oui. Google propose Search Console gratuitement pour tout site dont tu peux prouver que tu es propriétaire.

### Combien de temps prend l'indexation ?
Souvent de quelques jours à quelques semaines pour un nouveau site. La qualité et les liens comptent.

### Ai-je besoin d'un sitemap pour un petit site ?
Pas obligatoirement, mais il s'ajoute vite et facilite la découverte.

### Faut-il demander l'indexation de chaque page ?
Seulement pour les nouvelles pages clés, une fois chacune.

### Comment auditer toutes les URL de mon sitemap, et pas seulement quelques-unes ?
Fais un audit de sitemap en masse. Rankizz peut auditer les pages d'un sitemap en une seule passe, ce qui fait remonter titres manquants, pages légères et erreurs bien plus vite qu'en inspectant les URL une par une dans Search Console. Garde l'inspection d'URL pour avoir le dernier mot sur la façon dont Google voit une page.

### Comment voir comment un autre site a structuré son sitemap ?
L'explorateur de sitemaps de Rankizz montre la structure SEO conçue par quelqu'un d'autre, par exemple comment il regroupe ses sections et combien de pages contient chacune. C'est une bonne référence avant de planifier ta propre architecture.

### Existe-t-il un moyen plus rapide de vérifier le SEO d'une page ?
Oui. Les extensions Rankizz pour Chrome et Safari affichent les données d'audit SEO de la page ouverte, et tu peux y ajouter un concurrent. Ça t'évite de jongler entre plusieurs onglets pour une vérification express.

## Prochaines étapes

Ajoute [IndexNow](/blogs/indexnow-nextjs-fast-indexing) pour les autres moteurs de recherche, suis la [checklist AEO](/blogs/aeo-ai-search-optimization-guide) et utilise [Rankizz](rankizz:inline-rank-tracking) pour suivre tes positions une fois les pages indexées. Son explorateur de sitemaps te laisse voir comment le sitemap et la structure SEO d'un autre site sont organisés avant de concevoir les tiens, et ses extensions Chrome et Safari affichent les données d'audit de n'importe quelle page.
