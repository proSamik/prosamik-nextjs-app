---
title: Comment un scraper a mis à terre mon app Next.js sur Coolify (et le correctif en une ligne)
seoTitle: Next.js : routes dynamiques en 503 à cause d'un scraper
description: Un scraper a martelé des routes dynamiques Next.js sans cache et Coolify a renvoyé des 503 quatre fois en un jour. Le correctif : un generateStaticParams vide.
category: Déploiement
publishedAt: 2026-12-04T07:05:00+05:30
updatedAt: 2026-12-04T07:05:00+05:30
order: 145
readTime: 11 min
primaryKeyword: nextjs generatestaticparams tableau vide isr
keywords: [nextjs generatestaticparams tableau vide, nextjs isr à la demande, nextjs route dynamique pas en cache, coolify 503 site not available, traefik access log scraper, nextjs cpu à 100 % scraper, unstable_cache no-store fetch, scraper proxy résidentiel]
related: [protect-nextjs-api-routes-cloudflare-turnstile, coolify-healthcheck-nextjs-docker-railpack, nextjs-logs-in-coolify, debug-failed-coolify-deploy-builds-locally]
subclipBlurb: Subclip est un éditeur vidéo de bureau dont le site tourne sur Next.js et Coolify, et cette panne a touché ses pages de FAQ.
rankizzBlurb: Rankizz suit le classement de tes pages dans Google et leurs citations dans la recherche IA, pour que tu remarques quand des pages en cache attirent du trafic.
---

Dans Next.js, une route dynamique comme `/faq/[slug]` sans export `generateStaticParams` est rendue à chaque requête. Rien n'est mis en cache. Avec un trafic normal, ça passe, et ça s'effondre dès qu'un scraper parcourt toutes les URL de ton sitemap. Sur mon serveur Coolify de 2 vCPU, ça a provoqué quatre pannes en une seule journée : le CPU saturait, le healthcheck expirait, et Traefik affichait sa page 503 « Site not available » alors que le conteneur ne redémarrait jamais.

Le correctif tenait en un export par route :

```ts
export function generateStaticParams() {
  return [];
}
```

Un tableau vide veut dire « ne génère rien maintenant, mais mets chaque page en cache après sa première visite ». Chaque requête suivante est servie depuis le cache jusqu'à la fin du délai `revalidate`. Une page de FAQ en cache est passée de 0,5 à 1,2 seconde de CPU serveur par requête à environ 24 ms.

Dans cet article, je raconte comment j'ai trouvé la cause dans l'access log de Traefik, pourquoi la route était dynamique, le correctif, comment le vérifier dans la sortie du build, et ce que je veux encore changer côté serveur.

![Schéma : un scraper derrière un proxy résidentiel avec 3 144 IP envoie environ 4 requêtes par seconde via Traefik vers la route Next.js /faq/[slug], qui est dynamique et rendue à chaque requête pour 0,5 à 1,2 seconde de CPU. Le serveur de 2 vCPU monte à 100 % et l'event loop est saturée, donc /api/health expire trois fois, Coolify marque le conteneur comme unhealthy et Traefik sert la page 503 Site not available avec 0 redémarrage. Correctif : mettre la page en cache, un hit prend environ 24 ms.](https://cdn.prosamik.com/blogs/nextjs-dynamic-routes-503-scraper-coolify/scraper-outage-chain-20261204.svg)

## La réponse courte

1. Si ton site renvoie des 503 sans aucun redémarrage de conteneur, lis l'access log du proxy et additionne le temps de requête par chemin. Repère la route qui avale le CPU.
2. Regarde la sortie du build. Une route marquée `ƒ (Dynamic)` est rendue à chaque requête ; `●` veut dire qu'elle est en cache (SSG ou ISR).
3. Ajoute `generateStaticParams() { return [] }` au segment dynamique et définis `export const revalidate = <secondes>` sur la page ou son layout.
4. Si la page appelle `fetch` avec `cache: 'no-store'`, ou utilise un client de base de données, enveloppe cet appel dans `unstable_cache` avec son propre `revalidate`. Sinon, la route reste dynamique.
5. Refais le build, vérifie que la route affiche maintenant `●`, puis demande une page deux fois. La deuxième réponse doit avoir `x-nextjs-cache: HIT`.

## Sur quoi j'ai testé

| Élément | Valeur |
| --- | --- |
| App | Le site vitrine et l'app web de Subclip, un éditeur vidéo de bureau |
| Framework | Next.js 16.3, App Router, build via Dockerfile, sortie standalone |
| Hébergement | Coolify, proxy Traefik, un seul conteneur |
| Serveur | VPS de 2 vCPU et 8 Go de RAM |
| Base de données | Postgres via pgbouncer, chez un autre fournisseur, à environ 130 ms |
| Pages concernées | `/faq/[slug]`, `/faq/topic/[topic]`, `/blogs/[slug]` et ses sous-pages, toutes sous un segment de langue |
| Date | Décembre 2026 |

## À quoi ressemblait la panne

Les utilisateurs tombaient sur la page toute simple « Site not available » de Traefik avec un 503, quatre fois dans la journée, pendant 10 à 30 minutes à chaque fois. Entre deux, le site fonctionnait très bien.

Coolify affichait le conteneur comme running avec 0 redémarrage. Ça écartait un crash. Le processus de l'app est resté vivant tout le temps, il ne pouvait simplement plus répondre.

J'avais déjà déplacé le healthcheck vers une route légère `/api/health` lors d'un incident précédent (la config est dans [le guide des healthchecks Coolify](/blogs/coolify-healthcheck-nextjs-docker-railpack)). Même une route légère échoue quand l'event loop de Node est bloquée par du travail CPU. Après trois échecs de suite, Coolify marque le conteneur comme unhealthy, Traefik le sort du routage, et avec un seul conteneur il ne reste plus rien vers quoi router. Le 503 vient donc de Traefik, pas de l'app.

Ça pointe vers une charge, pas vers un bug. Restait à savoir laquelle.

## Trouver la cause dans l'access log de Traefik

Le Traefik de Coolify écrit un access log sur l'hôte. Sur mon serveur, il est dans `/data/coolify/proxy/access.log`, avec rotation dans des fichiers numérotés. Si le tien n'y est pas, regarde la configuration du proxy dans Coolify pour trouver le chemin de l'access log. Il peut être désactivé par défaut.

Chaque ligne est un JSON avec le chemin, le statut, l'adresse du client, le user agent et `Duration` en nanosecondes. La question la plus utile est « quels chemins ont consommé le plus de temps de requête » :

```bash
ssh <your-server>
sudo cat /data/coolify/proxy/access.log* \
  | jq -r 'select(.RequestHost=="example.com") | [(.RequestPath | split("/")[1:3] | join("/")), .Duration] | @tsv' \
  | awk -F'\t' '{t[$1]+=$2/1e9; n[$1]++} END {for (p in t) printf "%8.0f s %7d req  %s\n", t[p], n[p], p}' \
  | sort -rn | head -15
```

Remplace `example.com` par ton domaine. Le `split` garde les deux premiers segments du chemin, ce qui regroupe les préfixes de langue et les slugs. Adapte-le si tes URL ont une autre forme.

Dans mon log, une famille ressortait : les pages de FAQ ont consommé environ 140 000 secondes de temps de requête, bien plus que tous les autres chemins réunis. Ensuite, j'ai regardé qui les demandait :

```bash
sudo cat /data/coolify/proxy/access.log* \
  | jq -r 'select(.RequestPath | test("/faq/")) | ."request_User-Agent"' \
  | sort | uniq -c | sort -rn | head
```

Le user agent n'apparaît dans le log que si Traefik est configuré pour conserver les en-têtes de requête. Si le champ est vide, groupe plutôt par `ClientHost` pour voir à quel point les clients sont dispersés.

| Ce que j'ai vu | Valeur |
| --- | --- |
| Requêtes vers les pages de FAQ sur la période | 3 651 |
| IP clientes distinctes | 3 144 |
| User agent | Le même Chrome de bureau sous macOS pour presque toutes |
| Referrer | Aucun |
| Rythme | Environ 4 requêtes par seconde, en continu |
| Réseaux | Surtout des FAI grand public chinois (China Telecom AS4134, China Unicom, China Mobile), plus quelques FAI câble américains |

Presque une IP par requête, un seul user agent, pas de referrer et des FAI grand public : c'est un réseau de proxys résidentiels. Impossible de le bloquer par IP, puisque la requête suivante arrive d'une autre connexion domestique. Prise isolément, chaque requête ressemble à celle d'une vraie personne.

Quatre requêtes par seconde, ce n'est pas énorme. Ça n'a fait mal qu'à cause du coût de chacune.

## Pourquoi les pages de FAQ n'étaient pas en cache

Les pages de FAQ n'avaient pas de `generateStaticParams`. Dans l'App Router, un segment dynamique sans cet export est rendu au moment de la requête, et le `revalidate` de la page ne sert à rien. Le layout au-dessus avait `export const revalidate = 900`, donc je pensais ces pages en cache pendant 15 minutes. Ce n'était pas le cas.

La sortie du build le dit, si tu regardes. Après `next build`, chaque route a un symbole :

```text
Route (app)
├ ƒ /[siteLocale]/[sitePath]/faq/[slug]
├ ƒ /[siteLocale]/[sitePath]/faq/topic/[topic]
├ ● /[siteLocale]/[sitePath]/pricing
...
ƒ  (Dynamic)  server-rendered on demand
●  (SSG)      prerendered as static HTML (uses generateStaticParams)
```

Un `ƒ` sur une page de contenu publique, c'est le signal d'alerte. Chacun de ces rendus lisait le contenu de la FAQ, construisait la page avec tous ses composants et la sérialisait : de 0,5 à 1,2 seconde de CPU. Deux vCPU à environ une seconde par requête encaissent à peu près deux requêtes par seconde. Le scraper en envoyait quatre.

## Le correctif : un generateStaticParams vide

```ts
// app/[locale]/faq/[slug]/page.tsx

// No slugs at build time: each page renders on its first visit, then is served
// from the cache (the layout's revalidate). Without this export the route renders
// on every request, and crawlers can saturate the server.
export function generateStaticParams() {
  return [];
}

export const revalidate = 900; // or set it once on a parent layout
```

![Schéma : avant, chaque requête rend la page pour 0,5 à 1,2 seconde de CPU, donc environ 2 requêtes par seconde saturent 2 vCPU. Après l'ajout de generateStaticParams qui renvoie un tableau vide plus revalidate, la première requête pour un slug rend la page une fois et la stocke (MISS), puis les suivantes sont servies depuis le HTML en cache en environ 24 ms (HIT), rafraîchi en arrière-plan après revalidate.](https://cdn.prosamik.com/blogs/nextjs-dynamic-routes-503-scraper-coolify/dynamic-vs-on-demand-isr-20261204.svg)

Ce que ça change :

- **Au build**, rien n'est prérendu, donc le build ne ralentit pas. C'est important avec neuf langues et des centaines d'entrées de FAQ.
- **À la première requête** pour un slug, Next.js rend la page et stocke le résultat.
- **Aux requêtes suivantes**, la page stockée est servie. Après `revalidate` secondes, le visiteur suivant reçoit encore la copie stockée pendant que Next.js la rend de nouveau en arrière-plan.
- **Les nouveaux slugs** fonctionnent toujours sans redéploiement, car `dynamicParams` vaut `true` par défaut. Continue d'appeler `notFound()` pour les slugs qui n'existent pas.

J'ai ajouté le même export aux quatre routes de contenu qui n'en avaient pas : l'entrée de FAQ, le thème de FAQ, l'article de blog et la sous-page de blog.

### Pourquoi ne pas tout construire au déploiement

Tu peux renvoyer tous les slugs depuis `generateStaticParams`. Avec neuf langues et quelques centaines d'entrées, ça fait des milliers de pages rendues à chaque déploiement, et mes builds tournent déjà sur le même petit serveur. Le tableau vide déplace le coût vers la première visite de chaque page, une fois par fenêtre de revalidation. Les pages que personne ne visite ne coûtent rien.

Si tu as une poignée de pages très populaires, renvoie seulement celles-là et laisse le reste au cache à la demande.

## L'autre façon de garder une route dynamique : les fetch no-store

Deux autres pages étaient dynamiques pour une autre raison. La page de téléchargement récupérait la dernière version via une API avec `cache: 'no-store'`, et avait `export const dynamic = 'force-dynamic'` en tête. La page de l'offre lisait une offre dans la base de données. L'un ou l'autre suffit à faire rendre toute la route à chaque requête.

J'ai retiré `force-dynamic` et enveloppé l'appel de données :

```ts
import { unstable_cache } from 'next/cache';

export const revalidate = 300;

const getCachedReleaseInfo = unstable_cache(
  () => getDesktopReleaseInfo(),   // does its own no-store fetch inside
  ['download-page-release-info'],
  { revalidate: 300 },
);

export default async function DownloadPage() {
  const release = await getCachedReleaseInfo();
  // ...
}
```

`unstable_cache` stocke le résultat de la fonction pendant cinq minutes : la route peut être mise en cache, et les infos de version ont au maximum cinq minutes de retard.

Une règle reste valable : une page qui lit `cookies()` ou `headers()` est dynamique quoi que tu exportes. Garde l'interface propre à l'utilisateur dans des composants client qui font leur fetch après le chargement, et garde le rendu serveur identique pour tous les visiteurs.

## Vérifier le correctif

D'abord la sortie du build. Après le changement, les mêmes routes affichaient `●` :

```text
├ ● /[siteLocale]/[sitePath]/faq/[slug]
├ ● /[siteLocale]/[sitePath]/faq/topic/[topic]
```

Ensuite, en production, demande une page deux fois :

```bash
curl -s -o /dev/null -D - https://example.com/faq/some-question | grep -i -E 'x-nextjs-cache|cache-control'
curl -s -o /dev/null -D - https://example.com/faq/some-question | grep -i -E 'x-nextjs-cache|cache-control'
```

La première réponse dit `MISS`, la seconde `HIT`. Dans le log de Traefik, la page de FAQ en cache a pris environ 24 ms, contre 500 à 1 200 ms avant.

Depuis, plus aucun 503 causé par les FAQ. Le scraper passe toujours, mais il reçoit maintenant du HTML en cache.

## Ce que je veux encore changer

Le cache a réglé la cause. Voici les points faibles que la panne m'a montrés, dans l'ordre où je les traiterais.

| Point faible | Ce que j'ai vu | Changement |
| --- | --- | --- |
| Les builds tournent sur le serveur de production | Un déploiement a poussé la machine à 96 % de CPU et 7,8 Go de RAM sur 8 pendant 40 minutes | Ajouter un serveur de build séparé dans Coolify, ou builder en CI et tirer l'image |
| Pas de limites de conteneur | L'app et le build se disputent le même CPU | Fixer des limites de CPU et de mémoire pour l'app dans Coolify |
| Aucun edge devant | Chaque requête du scraper atteint le serveur | Mettre le proxy de Cloudflare devant, avec une règle de rate limit sur les chemins de contenu |
| La base est à 130 ms | Chaque lecture de session coûte un aller-retour | Mettre la session en cache dans un cookie (`cookieCache` de Better Auth), puis rapprocher la base plus tard |
| Healthcheck sur un seul conteneur | Un processus bloqué, c'est la panne totale | Faire tourner deux réplicas dès que le serveur a de la marge |

Si tu veux d'abord déboguer un build lent sur ta machine, [ce guide](/blogs/debug-failed-coolify-deploy-builds-locally) explique comment lancer le build de Coolify en local.

## Dépannage

| Symptôme | Cause probable | Solution |
| --- | --- | --- |
| La route affiche toujours `ƒ` après l'ajout de `generateStaticParams` | La page lit `cookies()`, `headers()` ou `searchParams` | Déplace cette logique dans un composant client |
| La route reste en `ƒ`, sans cookies | Un fetch `no-store` ou un `force-dynamic` quelque part dans l'arbre | Enveloppe l'appel de données dans `unstable_cache` et retire `force-dynamic` |
| L'en-tête `x-nextjs-cache` est absent | La réponse vient d'un cache de proxy ou de CDN, ou la route est dynamique | Regarde d'abord la sortie du build |
| Les pages affichent un vieux contenu | `revalidate` est trop long | Réduis-le, ou appelle `revalidatePath` depuis le webhook de ton CMS |
| 503 avec 0 redémarrage | Le healthcheck échoue sous la charge | Trouve la route coûteuse dans l'access log |

## Questions fréquentes

### Que fait generateStaticParams quand il renvoie un tableau vide ?
Il dit à Next.js de ne prérendre aucune page au build, mais de mettre chaque page en cache après sa première requête. Combiné avec `revalidate`, ça donne de l'ISR à la demande pour chaque slug.

### Pourquoi ma route dynamique Next.js n'est-elle pas en cache malgré revalidate ?
Dans l'App Router, un segment dynamique sans `generateStaticParams` est rendu à chaque requête, donc `revalidate` n'a aucun effet. Ajoute l'export, même avec un tableau vide, et vérifie que la route affiche `●` dans la sortie du build.

### Pourquoi Coolify affiche-t-il un 503 « Site not available » alors que mon conteneur tourne ?
Traefik renvoie cette page quand aucun conteneur sain n'est routé. Si le conteneur n'a pas redémarré, c'est probablement le healthcheck qui échoue parce que l'app est trop occupée pour répondre, souvent à cause de requêtes gourmandes en CPU.

### Comment trouver la route qui consomme le plus de CPU sur Coolify ?
Lis l'access log de Traefik sur l'hôte et additionne le champ `Duration` par chemin. La famille de chemins avec le plus gros temps de requête total est la première à examiner.

### Puis-je bloquer par IP un scraper derrière un proxy résidentiel ?
Pas vraiment. Chaque requête arrive d'une connexion domestique différente. Le cache rend les requêtes bon marché, et un rate limit à l'edge ou une vérification anti-bot est la couche suivante.

## Et ensuite ?

- Protège les routes d'API qui coûtent de l'argent, pas seulement les pages : [Protéger les routes d'API Next.js avec Cloudflare Turnstile invisible](/blogs/protect-nextjs-api-routes-cloudflare-turnstile).
- Lis les logs de ton app dans Coolify : [Les logs Next.js dans Coolify](/blogs/nextjs-logs-in-coolify).
- Sécurise tes déploiements : [Healthchecks pour Next.js dans Coolify](/blogs/coolify-healthcheck-nextjs-docker-railpack).

Une fois tes pages de contenu en cache et rapides, [Rankizz](rankizz:inline-guide-tracking) peut suivre si elles se classent dans Google et sont citées dans la recherche IA.
