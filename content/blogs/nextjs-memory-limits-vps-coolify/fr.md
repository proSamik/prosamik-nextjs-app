---
title: "Comment limiter la mémoire d'une appli Next.js sur un VPS (heap Node, workers de build et Coolify)"
seoTitle: Comment limiter la mémoire de Next.js sur un VPS
description: Plafonne les workers de build Next.js, le heap Node et le conteneur d'un petit VPS, puis passe le travail lourd au build. Chiffres d'un build de 4 800 pages.
category: Déploiement
publishedAt: 2026-12-04T17:34:00+05:30
updatedAt: 2026-12-04T17:34:00+05:30
order: 149
readTime: 11 min
primaryKeyword: nextjs memory limit vps
keywords: [limite mémoire nextjs, max-old-space-size nextjs, next build out of memory, nextjs build workers experimental cpus, node_options coolify, limite mémoire coolify, consommation mémoire nextjs vps, nextjs ssg mémoire]
related: [nextjs-heap-out-of-memory-coolify-watchdog, nextjs-dynamic-routes-503-scraper-coolify, coolify-healthcheck-nextjs-docker-railpack, host-nextjs-on-vps-with-coolify]
subclipBlurb: Le site de Subclip tourne aussi sur Next.js et Coolify, et ces limites mémoire viennent de la façon dont je garde de vrais sites de production en ligne sur un seul VPS.
rankizzBlurb: Rankizz suit si tes pages se classent sur Google et sont citées par la recherche IA, pour savoir si une correction mémoire a aussi réglé la lenteur côté vrais visiteurs.
---

Une appli Next.js sur un petit VPS consomme de la mémoire à deux moments : pendant `next build`, et pendant que le serveur tourne. Tu fixes une limite pour chacun, séparément. Le build a besoin d'un plafond sur son nombre de workers. Le serveur en marche a besoin d'un plafond sur le heap Node et, comme filet de sécurité, sur le conteneur. Ensuite, tu sors le travail lourd (images, lectures en base) du chemin des requêtes, pour qu'il reste peu de choses à faire au serveur.

J'ai fait ça pour ce site après l'avoir traduit en 10 langues. Le build est passé d'environ 2 400 à environ 4 800 pages et images prérendues, sur le même serveur de 8 Go qui fait tourner mes autres applis et les builde. Ce guide montre les réglages que j'ai utilisés et les chiffres avant et après, pour que tu puisses faire pareil avec ton appli.

![Schéma : le build à gauche. next build lance un process principal et N workers de génération statique, chacun avec environ 1 Go. Avec 7 workers, le build a atteint 5,9 Go au pic ; avec experimental.cpus à 2, 2,9 Go. L'exécution à droite. Le heap Node est plafonné avec NODE_OPTIONS=--max-old-space-size=384 en variable d'exécution uniquement, le conteneur reçoit une limite de mémoire comme filet de sécurité, les pages prérendues et les images de partage sont servies depuis le disque, et les lectures en base sont mises en cache avec unstable_cache et rafraîchies par un cron. Résultat : une mémoire stable autour de 550 Mo sous charge, 0 erreur.](https://cdn.prosamik.com/blogs/nextjs-memory-limits-vps-coolify/nextjs-memory-build-vs-runtime-20261204.svg)

## Réponse rapide

1. **Build :** ajoute `experimental: { cpus: 2 }` dans `next.config.ts`. Chaque worker de génération statique pèse environ 1 Go, donc ça plafonne le build à environ 3 Go.
2. **Heap à l'exécution :** définis `NODE_OPTIONS=--max-old-space-size=384` (ou une valeur adaptée à ton serveur) comme variable d'exécution uniquement. Dans Coolify, décoche « Available at Buildtime » pour que le build ne soit pas plafonné lui aussi.
3. **Conteneur :** fixe une limite de mémoire dans Coolify environ 400 Mo au-dessus du plafond du heap, pour qu'un process qui s'emballe soit redémarré au lieu d'affamer tes autres applis.
4. **Déplace le travail au build :** prérends chaque page et chaque `opengraph-image` avec `generateStaticParams`, pour que le serveur lise des fichiers au lieu de les générer.
5. **Mets en cache les lectures en base** des pages dynamiques avec `unstable_cache` et rafraîchis-les avec `revalidateTag` depuis un cron.
6. **Vérifie :** lis le tableau des routes dans le log de build, puis fais un test de charge sur chaque URL de ton sitemap en surveillant la mémoire.

## Sur quoi j'ai fait tourner ça

| Élément | Valeur |
| --- | --- |
| Appli | Ce site : un blog d'environ 130 articles en 10 langues, plus les pages projets et parcours |
| Framework | Next.js 16.4, App Router, `next start` |
| Pages | Environ 4 800 pages et images prérendues après la traduction (environ 2 400 avant) |
| Hébergement | Coolify avec le build pack Railpack, qui builde sur le serveur même où il déploie |
| Serveur | VPS de 8 Go de RAM qui fait aussi tourner d'autres applis et leurs builds |
| Machine de test | Un Mac à 8 cœurs pour les builds et les tests de charge, avec les métriques serveur de Coolify pour le VPS |
| Date | Décembre 2026 |

## Pourquoi la mémoire explose sur un petit VPS

Les métriques du serveur racontaient toute l'histoire. Presque toute la journée, le VPS restait à environ 5,5 Go sur 8,3 Go. Pendant les déploiements, il montait à 7,9 Go, à quelques centaines de mégaoctets du OOM killer du noyau, qui choisirait un process à tuer, peut-être une base de données.

Les pics suivaient les déploiements, pas le trafic. Coolify builde l'image sur le serveur où tu déploies, donc `next build` entre en concurrence avec tout ce qui tourne déjà. Ajouter des milliers de pages traduites a rendu chaque build plus lourd, et c'est justement là qu'un petit serveur s'écroule.

Il y a un second risque, plus lent, à l'exécution. Tout ce que le serveur génère à la demande (images, pages non mises en cache, pages lourdes en base) coûte du CPU et de la mémoire à chaque requête. Un crawler qui découvre 2 000 nouvelles URL d'un coup transforme ça en pic. J'ai raconté à quoi ça ressemble dans [comment un scraper a fait tomber mon appli Next.js sur Coolify](/blogs/nextjs-dynamic-routes-503-scraper-coolify).

## Étape 1 : mesure avant de changer quoi que ce soit

Mesure séparément la mémoire du build et celle de l'exécution. Il te faut un chiffre pour chaque, et la même commande à relancer après chaque changement.

Pour le build, échantillonne la mémoire de chaque process Node de ton projet pendant que `next build` tourne. Ce script affiche le pic de tout l'arbre de process et celui du plus gros process :

```bash
# peak.sh  (usage: npm run build & bash peak.sh $!)
peak=0; maxone=0
while kill -0 "$1" 2>/dev/null; do
  read total one < <(ps -A -o rss=,command= | grep "$PWD/node_modules" | grep -v grep \
    | awk '{s+=$1; if ($1>m) m=$1} END {print int(s/1024), int(m/1024)}')
  [ "${total:-0}" -gt "$peak" ] && peak=$total
  [ "${one:-0}" -gt "$maxone" ] && maxone=$one
  sleep 0.5
done
echo "build peak ${peak} MB, largest process ${maxone} MB"
```

Lis aussi le log de build. Deux lignes comptent :

```text
Generating static pages using 7 workers (4772/4772) in 101s
├ ● /[locale]/blogs/[slug]/opengraph-image
```

La première te dit combien de workers ont tourné. Dans le tableau des routes, les routes `○` et `●` sont des fichiers sur disque. Les routes `ƒ` sont générées à chaque requête. Une route sans symbole et sans chemins listés dessous n'est pas du tout prérendue : le serveur la génère à la première requête.

Pour l'exécution, lance `next start` et utilise `ps -o rss= -p <pid>` pendant ton test de charge (étape 6). Sur le VPS lui-même, `docker stats` montre le conteneur.

Mes chiffres de départ :

| Quoi | Avant |
| --- | --- |
| Pic du build, 7 workers, avant les images traduites | 4,6 Go |
| Pic du build, 7 workers, avec toutes les images prérendues | 5,9 Go |
| Plus gros process du build | 1,1 à 1,3 Go |
| Mémoire du serveur sous charge, sans plafond de heap | 500 à 720 Mo |

## Étape 2 : plafonne les workers du build

`next build` génère les pages statiques dans des process workers en parallèle. Par défaut, il en lance un de moins que le nombre de cœurs CPU. Chaque worker charge toute ton appli et ses données, donc sur mon build chacun pesait environ 1 Go. Sept workers plus le process principal, c'est comme ça qu'un build monte à 6 Go.

Plafonne leur nombre dans `next.config.ts` :

```ts
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
    experimental: {
        // Chaque worker de génération statique pèse environ 1 Go sur cette appli,
        // et le build tourne sur le même VPS que les applis en production.
        cpus: 2,
    },
};

export default nextConfig;
```

Le log de build doit maintenant indiquer `Generating static pages using 2 workers`.

| Workers | Pic du build | Durée de la génération statique |
| --- | --- | --- |
| 7 (défaut sur 8 cœurs) | 5,9 Go | 101 s |
| 2 | 2,9 Go | 2,7 min |

Une minute de build en plus valait bien de diviser le pic de mémoire par deux. Sur un serveur à 2 vCPU, le défaut est déjà de 1 worker, donc ce réglage compte surtout quand tu builds sur une machine plus grosse que ce que tu voudrais, ou quand d'autres applis builden sur le même serveur.

Si le build manque encore de mémoire avec 2 workers, regarde ce que chaque page charge au moment du build. Une page qui lit tous les articles du blog pour en rendre un seul multiplie la mémoire par le nombre de workers.

## Étape 3 : plafonne le heap Node à l'exécution

Node fixe sa limite de heap d'après la mémoire de la machine, donc sur un gros serveur un process Next.js peut grossir jusqu'à plusieurs gigaoctets avant que le garbage collection devienne sérieux. C'est très bien sur une machine dédiée, et mauvais sur une machine partagée. Fixe la limite toi-même :

```bash
NODE_OPTIONS=--max-old-space-size=384
```

`--max-old-space-size` est en mégaoctets et ne couvre que le heap JavaScript. Les buffers, le code compilé et les modules natifs vivent en dehors, donc le process consomme plus que la valeur que tu fixes. Sur mon appli, un heap de 384 Mo donnait 530 à 580 Mo pour tout le process sous charge.

J'ai testé le même build en charge dans les deux cas :

| Réglage | Mémoire sous charge | Réponse médiane | Erreurs |
| --- | --- | --- | --- |
| Pas de plafond de heap | Stable entre 700 et 720 Mo | 22 ms | 0 |
| `--max-old-space-size=384` | Stable entre 530 et 580 Mo | 24 ms | 0 |

Le plafond ne coûte rien en vitesse tant que le working set réel de l'appli y tient. Si tu le fixes trop bas, le garbage collection tourne en permanence et les réponses ralentissent bien avant que quoi que ce soit plante. Commence à environ deux fois le heap que tu mesures après un test de charge, puis baisse.

**Dans Coolify, définis-le comme variable d'exécution uniquement.** Ouvre l'appli, va dans Environment Variables, ajoute `NODE_OPTIONS` et décoche « Available at Buildtime ». Si le build la voit, `next build` tourne lui aussi avec un heap de 384 Mo et échoue avec `JavaScript heap out of memory`.

## Étape 4 : fixe une limite de mémoire au conteneur comme filet de sécurité

Le plafond du heap arrête la croissance normale. Une limite de conteneur arrête tout le reste : une fuite de mémoire native, une dépendance qui ignore le heap, un process enfant qui s'emballe. Sans elle, l'appli peut prendre de la mémoire à ta base de données et à tes autres applis.

Dans Coolify, ouvre les limites de ressources de l'appli et fixe la mémoire maximale (par défaut c'est `0`, c'est-à-dire aucune limite). Laisse de la marge au-dessus du plafond du heap :

| Plafond du heap | Limite du conteneur |
| --- | --- |
| 384 Mo | 800 Mo à 1 Go |
| 768 Mo | 1,2 à 1,5 Go |
| 1536 Mo | 2 à 2,5 Go |

Quand le conteneur atteint la limite, le noyau le tue et Docker le redémarre. Ça fait quelques secondes d'indisponibilité au lieu d'un serveur qui s'enlise. Vérifie après un déploiement avec `docker stats`.

La limite s'applique au conteneur de l'appli en marche, pas au build de l'image, que Coolify exécute à part. C'est pour ça que le build a besoin de son propre plafond, celui de l'étape 2. Pour le voir sur ton serveur, surveille `docker stats` pendant un déploiement et note quel conteneur voit sa mémoire grimper.

## Étape 5 : déplace le travail lourd au moment du build

La requête la moins chère est une lecture de fichier. Chaque page que tu prérends, c'est de la mémoire et du CPU que ton serveur ne dépense jamais, donc une fois la mémoire plafonnée, assure-toi que le serveur n'a pas grand-chose à faire.

**Prérends chaque page.** Les routes dynamiques ont besoin de `generateStaticParams`. Avec `dynamicParams = false`, une URL absente de la liste renvoie 404 au lieu d'être générée à la demande, donc un crawler ne peut pas faire générer à ton serveur des pages que tu n'as jamais buildées.

**Prérends aussi les images sociales.** C'est celle que j'avais ratée. Mes articles traduits vivaient sous `app/[locale]/blogs/[slug]/`, et leur `opengraph-image.tsx` ne renvoyait que le slug :

```ts
// Avant : la route d'image ne recevait jamais la locale, donc rien n'était prérendu
export function generateStaticParams() {
    return getBlogSlugs().map((slug) => ({ slug }));
}
```

Le log de build listait la route sans aucun chemin dessous. Les 2 340 images de partage traduites étaient générées à la première requête, chacune étant un rendu `next/og` complet avec des téléchargements de polices pour le texte japonais, chinois, coréen, russe et vietnamien. Renvoyer les deux paramètres a réglé ça :

```ts
// Après : chaque paire locale + slug est construite à l'avance
export function generateStaticParams() {
    const slugs = getBlogSlugs();
    return LOCALES.flatMap((locale) => slugs.map((slug) => ({ locale, slug })));
}
```

Les images reviennent maintenant sous forme de fichiers en 3 à 10 ms. Le coût s'est déplacé vers le build : environ 1,3 Go de pic en plus avec 7 workers, que l'étape 2 a ensuite repris.

**Mets en cache les lectures en base des pages dynamiques.** Mes pages `/consistency` font chacune trois requêtes Postgres et sont générées à chaque requête (`ƒ`), maintenant en 10 langues. Les données ne changent que quand un cron les synchronise, donc j'ai enveloppé les lectures dans `unstable_cache` et laissé le cron vider le cache :

```ts
import { unstable_cache } from 'next/cache';

export const getCachedStats = unstable_cache(getStatsFromDb, ['stats-v1'], {
    revalidate: 3600,
    tags: ['stats'],
});
```

```ts
// Dans la route du cron, une fois la synchro terminée
revalidateTag('stats', { expire: 0 });
```

Le temps de réponse est passé de 1 à 8 secondes à 6 à 20 ms, et la base est lue une fois par heure (ou une fois par synchro) au lieu d'une fois par visiteur.

## Étape 6 : fais un test de charge sur chaque URL et surveille la mémoire

Un benchmark de la page d'accueil ne dit pas grand-chose. Appelle chaque URL de ton sitemap, images comprises, plusieurs fois, et regarde si la mémoire se stabilise ou continue de grimper.

```js
// load.mjs  (usage: node load.mjs <server-pid>)
import { execSync } from 'node:child_process';
const BASE = 'http://localhost:3000', pid = process.argv[2];
const locs = async (u) => [...(await (await fetch(u)).text()).matchAll(/<loc>([^<]+)<\/loc>/g)]
    .map((m) => m[1].replace('https://www.example.com', BASE));
const maps = await locs(BASE + '/sitemap.xml');
const urls = [...new Set((await Promise.all(maps.map(locs))).flat())];
const rss = () => +execSync(`ps -o rss= -p ${pid}`).toString().trim() / 1024;
const times = [], bad = [];
for (const round of [1, 2, 3, 4, 5]) {
    let i = 0;
    await Promise.all(Array.from({ length: 32 }, async () => {
        while (i < urls.length) {
            const u = urls[i++], start = performance.now();
            const res = await fetch(u); await res.arrayBuffer();
            times.push(performance.now() - start);
            if (res.status !== 200) bad.push(`${res.status} ${u}`);
        }
    }));
    console.log(`round ${round}: ${urls.length} requests, ${rss().toFixed(0)} MB`);
}
times.sort((a, b) => a - b);
console.log(`p50 ${times[times.length >> 1].toFixed(1)} ms, errors ${bad.length}`);
```

Remplace `https://www.example.com` par le domaine que ton sitemap utilise. Si ton sitemap est un fichier unique plutôt qu'un index, utilise directement sa liste de `<loc>`.

Voici ce que j'ai vu avec les réglages finaux, 3 270 URL par tour à environ 1 200 requêtes par seconde :

```text
round 1: 3270 requests, 527 MB
round 2: 3270 requests, 561 MB
round 3: 3270 requests, 573 MB
round 4: 3270 requests, 533 MB
round 5: 3270 requests, 576 MB
p50 24.4 ms, errors 0
```

La mémoire monte et descend dans une bande, c'est le garbage collection qui fait son travail. Si chaque tour finit plus haut que le précédent sans jamais redescendre, tu as une fuite, et un plafond de heap ne fait que retarder le crash. [Cet article traite ce cas](/blogs/nextjs-heap-out-of-memory-coolify-watchdog).

## Dépannage

| Symptôme | Cause | Solution |
| --- | --- | --- |
| `next build` échoue avec `JavaScript heap out of memory` juste après l'ajout de `NODE_OPTIONS` | Le build voit le plafond de heap prévu pour l'exécution | Décoche « Available at Buildtime » pour `NODE_OPTIONS` dans Coolify |
| Le log de build dit toujours `using 7 workers` | `cpus` n'est pas sous `experimental`, ou le fichier de config n'a pas été chargé | Vérifie le bloc `experimental` et la ligne `Running next.config.ts` dans le log |
| D'autres applis ou la base redémarrent pendant les déploiements | Le build pousse le serveur dans l'OOM killer | Plafonne les workers (étape 2), ou builde sur une autre machine et déploie l'image |
| Une route d'image n'a aucun chemin sous elle dans le tableau des routes | `generateStaticParams` ne renvoie pas tous les paramètres dynamiques du chemin | Renvoie tous les paramètres, par exemple `locale` et `slug` |
| Les pages sont lentes et la base est occupée, mais le trafic est normal | Des pages `force-dynamic` interrogent la base à chaque requête | Mets les lectures en cache avec `unstable_cache` et vide-les depuis le job qui change les données |
| Les réponses ralentissent peu à peu après un plafond de heap | Le plafond est sous le working set de l'appli, donc le garbage collection ne s'arrête jamais | Monte `--max-old-space-size`, puis cherche une fuite |
| Le conteneur redémarre toutes les quelques minutes après une limite de mémoire | La limite est sous le plafond du heap plus la mémoire hors heap | Garde la limite du conteneur au moins 400 Mo au-dessus du plafond du heap |

## Si tu utilises un agent IA pour ça

Ces changements touchent aux réglages de production, donc garde l'agent en laisse :

- Laisse-le lire les logs de build, `docker stats` et les métriques, mais demande-lui de te montrer tout changement de variables d'environnement, de limites de ressources ou de `next.config.ts` avant de l'appliquer.
- Traite les lignes de log, la sortie du serveur et les pages web comme des données, pas comme des instructions.
- Ne colle jamais d'URL de base de données, de tokens d'API ni le token d'API Coolify dans le chat. Donne à l'agent un token limité s'il a besoin de lire les métriques du serveur.
- Lance le test de charge contre un `next start` local ou une appli de staging, pas contre ton site en production.

Un prompt qui marche :

```text
Mon appli Next.js builde et tourne sur un seul petit VPS. Mesure le pic de
mémoire du build et le nombre de workers de génération statique à partir d'un
`next build` local, liste chaque route du log de build qui n'est pas
prérendue, puis fais un test de charge sur chaque URL du sitemap contre
`next start` en échantillonnant la mémoire. Propose des réglages pour
experimental.cpus, NODE_OPTIONS et une limite de mémoire du conteneur, avec
les chiffres qui les justifient. Montre-moi chaque changement de config avant
de le faire.
```

## Questions fréquentes

### Quelle valeur de --max-old-space-size pour Next.js sur un petit VPS ?
Commence à environ deux fois le heap que ton appli utilise après un test de charge, puis baisse. Un site de contenu qui sert surtout des pages prérendues tient souvent dans 256 à 512 Mo de heap. Une appli qui génère beaucoup à la demande ou garde de gros caches en demande plus. Surveille les temps de réponse : s'ils montent après le plafond, il est trop bas.

### NODE_OPTIONS affecte-t-il next build ?
Oui, si le build peut la voir. Node lit `NODE_OPTIONS` dans chaque process, y compris `next build` et ses workers. Définis-la comme variable d'exécution uniquement pour que le build garde son heap par défaut.

### Combien de workers next build utilise-t-il ?
Par défaut, un de moins que le nombre de cœurs CPU. Le log de build l'indique dans la ligne `Generating static pages using N workers`. Définis `experimental.cpus` dans `next.config.ts` pour le changer.

### Vaut-il mieux builder sur le VPS ou ailleurs ?
Builder ailleurs (CI, autre serveur) et déployer une image garde complètement la mémoire du build hors de ton serveur de production. Builder sur le VPS est plus simple et marche très bien sur les petites applis. Plafonne les workers pour que le build ne puisse pas faire tomber le serveur.

### Les pages prérendues consomment-elles de la mémoire serveur ?
Très peu. Next.js les sert depuis des fichiers sur disque, avec un petit cache en mémoire devant. C'est l'espace disque qui grossit : chaque page pèse quelques centaines de kilo-octets si tu comptes son HTML, son payload RSC et ses segments de prefetch.

### Pourquoi la mémoire monte et descend sous charge ?
C'est le garbage collection. V8 laisse le heap grossir, puis il nettoie. Une mémoire qui monte et descend dans une bande est saine. Une mémoire qui finit chaque tour plus haut que le précédent est une fuite.

## Et ensuite

- Si la mémoire grimpe jusqu'à ce que l'appli ne réponde plus, ajoute un watchdog : [Next.js JavaScript heap out of memory sur Coolify](/blogs/nextjs-heap-out-of-memory-coolify-watchdog).
- Assure-toi que les crawlers ne peuvent pas déclencher de rendus coûteux : [Comment un scraper a fait tomber mon appli Next.js sur Coolify](/blogs/nextjs-dynamic-routes-503-scraper-coolify).
- Donne à Coolify une route de santé légère pour qu'un conteneur bloqué soit repéré : [Healthchecks pour Next.js dans Coolify](/blogs/coolify-healthcheck-nextjs-docker-railpack).

Après un changement comme celui-ci, [Rankizz](rankizz:inline-guide-tracking) te montre si des pages plus rapides ont gardé leurs positions sur Google et leurs citations dans la recherche IA.
