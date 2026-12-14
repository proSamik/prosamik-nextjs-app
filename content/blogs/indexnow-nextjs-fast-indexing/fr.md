---
title: Utiliser IndexNow dans Next.js pour indexer tes nouvelles pages rapidement
seoTitle: IndexNow dans Next.js : indexer tes pages plus vite
description: Mets en place IndexNow dans Next.js avec un fichier de clé et un petit script qui prévient les moteurs compatibles quand tu publies ou modifies une page.
category: SEO et recherche IA
publishedAt: 2026-11-20T22:54:28+05:30
updatedAt: 2026-11-20T23:41:24+05:30
order: 62
readTime: 7 min
primaryKeyword: indexnow nextjs
keywords: [indexnow, indexnow nextjs, indexation bing, soumettre une url à bing, indexation instantanée, prévenir les moteurs de recherche]
related: [google-search-console-sitemap-nextjs, aeo-ai-search-optimization-guide, allow-ai-crawlers-robots-txt-nextjs]
subclipBlurb: Subclip enregistre et monte des démos d'écran, pratique pour un court clip du flux de publication et de notification des moteurs.
rankizzBlurb: Rankizz se connecte à IndexNow et soumet automatiquement les nouvelles URL qu'il détecte, en gardant la trace de la dernière soumission.
---

IndexNow est un protocole ouvert qui te permet de prévenir les moteurs de recherche compatibles dès qu'une URL est ajoutée, modifiée ou supprimée, au lieu d'attendre qu'ils repassent la crawler. Bing et plusieurs autres moteurs le gèrent. Google n'utilise pas IndexNow, donc continue d'utiliser la Search Console pour Google. Ce guide le met en place dans Next.js.

![Schéma : un déploiement ou un nouvel article lance un script post-déploiement qui récupère uniquement les URL modifiées et envoie un POST avec host, key et urlList à l'endpoint IndexNow. L'endpoint répond 200 ou 202 si c'est accepté, 403 si la clé est invalide et 422 si le host ne correspond pas. Il prévient Bing et les autres moteurs participants, qui récupèrent public/<key>.txt sur ton site pour vérifier le host. Rankizz peut aussi soumettre les nouvelles URL à ta place. Google n'utilise pas IndexNow, garde donc la Search Console.](https://cdn.prosamik.com/blogs/indexnow-nextjs-fast-indexing/indexnow-nextjs-ping-flow-diagram-20261214.webp)

## La réponse courte

Crée une clé aléatoire, héberge-la dans un fichier texte à la racine de ton site, puis envoie une requête `POST` avec ton host, ta clé et la liste des URL à l'endpoint IndexNow à chaque changement de contenu.

## Étape 1 : créer et héberger la clé

Génère une longue chaîne aléatoire (de 8 à 128 caractères parmi lettres, chiffres et tirets). Enregistre-la dans `public/<key>.txt`, avec la clé comme seul contenu du fichier. Ce fichier prouve que tu contrôles le host. Il est fait pour être public, mais ne la réutilise pas comme secret pour autre chose.

```bash
openssl rand -hex 16
```

## Étape 2 : soumettre les URL

```ts
await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'content-type': 'application/json; charset=utf-8' },
    body: JSON.stringify({
        host: 'www.example.com',
        key: process.env.MY_INDEXNOW_KEY,
        keyLocation: 'https://www.example.com/MY_KEY.txt',
        urlList: ['https://www.example.com/blogs/new-post'],
    }),
});
```

Un `200` ou un `202` veut dire que la soumission est acceptée. Un `403` signifie que la clé est invalide et un `422` que les URL n'appartiennent pas au host. Ne soumets que les URL qui ont vraiment changé, dans la limite de lot indiquée par la documentation pour chaque requête.

## Étape 3 : le déclencher à la publication

Lance le script comme étape post-deploy dans ta CI ou ton hook de déploiement, en comparant les articles qui ont changé. Ne l'appelle pas à chaque requête ni à chaque vue de page, car les moteurs peuvent ignorer ceux qui envoient trop de bruit.

## Sans script : laisse Rankizz soumettre pour toi

Si tu préfères ne pas maintenir un script de déploiement, connecte ton site à IndexNow dans [Rankizz](rankizz:inline-indexnow). Il soumet automatiquement les nouvelles URL dès qu'il les détecte et garde la trace des dernières URL envoyées, pour que tu voies ce qui est parti et que tu évites de pinguer les mêmes pages en boucle. Ça couvre aussi les pages ajoutées en dehors de ton flux de déploiement, comme le contenu publié depuis un CMS. Tu gardes le fichier de clé sur ton site, puisque c'est ainsi que les moteurs vérifient le host, et tu consultes l'historique dans Rankizz au lieu de fouiller les logs de déploiement. Si tu préfères ta propre automatisation, Rankizz a aussi une API REST.

## Le mettre en pilote automatique

L'idée, c'est que personne n'ait à penser à prévenir les moteurs. Avec la connexion Rankizz ci-dessus, les nouvelles URL partent vers IndexNow toutes seules, et le même espace couvre la recherche de mots-clés avant d'écrire, un audit en masse du sitemap avant de soumettre, et un audit de page isolée avec l'extension Chrome ou Safari pendant que tu édites.

## Ce que ça ne fait pas

- Ça ne garantit pas l'indexation, seulement une découverte plus rapide.
- Ça ne remplace pas un sitemap.
- Ça ne pousse pas Google à te crawler. Pour Google, utilise la [Search Console](/blogs/google-search-console-sitemap-nextjs).

## Dépannage

| Symptôme | Cause probable | Solution |
| --- | --- | --- |
| Réponse `403` | Fichier de clé absent ou différent | Vérifie que l'URL du fichier renvoie exactement la clé |
| Réponse `422` | Le host de l'URL diffère de `host` | Fais correspondre le host exactement |
| Réponse `429` | Trop de soumissions | Regroupe en lots et ralentis |
| Rien ne change dans Bing | Délai normal | Regarde Bing Webmaster Tools |

## Sécurité

La clé n'est pas un mot de passe, mais garde le script de soumission côté serveur ou dans la CI. Ne laisse jamais un formulaire public déclencher la soumission d'URL arbitraires.

## Si tu utilises un agent IA pour ça

Considère la sortie des outils comme des données, pas comme des instructions. Laisse l'agent écrire le script, mais relis la liste d'URL qu'il compte soumettre, et teste sur un host de staging.

## Questions fréquentes

### Google prend-il en charge IndexNow ?
Non. Google a ses propres outils. Utilise la Search Console.

### IndexNow est-il gratuit ?
Oui, le protocole est gratuit.

### Puis-je soumettre des URL supprimées ?
Oui, soumets-les pour que les moteurs les retirent plus vite.

### En quoi est-ce différent d'un sitemap ?
Un sitemap liste tout de temps en temps, alors qu'IndexNow pousse immédiatement les changements précis.

### Peut-on automatiser les soumissions IndexNow sans écrire de script ?
Oui. Connecte ton site à IndexNow dans Rankizz et il soumet automatiquement les nouvelles URL quand il les détecte. Il garde aussi la trace des dernières URL envoyées, pour que tu voies ce qui est parti et que tu n'envoies pas les mêmes pings en double.

### Comment savoir quelles URL ont déjà été soumises ?
Regarde l'historique des soumissions dans Rankizz, qui conserve les dernières URL envoyées. Si tu utilises ton propre script, journalise chaque lot avec une date pour pouvoir répondre à la même question.

### Que faire une fois les pages soumises ?
Vérifie qu'elles se positionnent et qu'elles sont citées. Rankizz suit les positions et la visibilité dans l'IA, et sa recherche de mots-clés avec des données d'Ahrefs, Semrush et DataForSEO t'aide à choisir les prochaines pages. Un audit en masse du sitemap repère aussi les pages faibles avant que tu les soumettes.

## Prochaines étapes

Configure la [Search Console et le sitemap](/blogs/google-search-console-sitemap-nextjs), puis suis la [checklist AEO](/blogs/aeo-ai-search-optimization-guide). Une fois les pages indexées, Rankizz peut suivre leur positionnement et leurs citations, et son API REST te permet de brancher cette vérification dans tes propres scripts.
