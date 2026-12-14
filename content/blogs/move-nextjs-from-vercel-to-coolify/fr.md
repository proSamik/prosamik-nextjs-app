---
title: Migrer une app Next.js de Vercel vers Coolify (Railpack et Dockerfile)
seoTitle: Migrer une app Next.js de Vercel vers Coolify
description: Migre ton app Next.js de Vercel vers Coolify avec Railpack ou un Dockerfile : variables d'env, crons, migrations, healthcheck, standalone et rollback.
category: Déploiement
publishedAt: 2026-11-18T04:17:03+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 20
readTime: 13 min
primaryKeyword: migrer de vercel vers coolify
keywords: [vercel vers coolify, migrer nextjs depuis vercel, coolify nextjs, coolify railpack, coolify dockerfile nextjs, nextjs standalone docker]
related: [coolify-cron-jobs-nextjs-scheduled-tasks, coolify-healthcheck-nextjs-docker-railpack, nextjs-cloudflare-r2-cdn-wrangler, deploy-mcp-server-nextjs-coolify]
subclipBlurb: Subclip enregistre ton écran et son éditeur IA découpe la prise, pratique pour une courte démo de déploiement ou un avant/après de ta migration.
rankizzBlurb: Rankizz suit si ton site migré reste indexé et cité dans la recherche IA, et expose ces données via une API REST et un serveur MCP.
---

Je fais tourner deux apps Next.js sur Coolify. L'une est un petit site perso qui était déployé sur Vercel et qui se build maintenant avec Railpack, sans config. L'autre est une app plus grosse, buildée depuis un Dockerfile. Ce guide montre les deux chemins, pour que tu choisisses celui qui colle à ton app et que tu évites les pièges dans lesquels je suis tombé.

Il te faut une instance Coolify avec un serveur connecté, un dépôt Git et une app Next.js qui build en local. Le travail propre à l'hébergeur est minime. L'essentiel de l'effort sert à remplacer ce que Vercel faisait pour toi sans rien dire : crons, hooks de build, previews et portée des variables d'environnement.

![Schéma : cinq choses que Vercel faisait pour toi, chacune avec une flèche vers son remplaçant dans Coolify. Les crons de vercel.json deviennent une Scheduled Task par cron, le script vercel-build devient des migrations dans le build Dockerfile ou une étape avant le déploiement, la portée des variables d’environnement devient NEXT_PUBLIC_* au build et les secrets au runtime seulement, la santé et les rollbacks automatiques deviennent un healthcheck GET /api/health et le redéploiement du commit précédent, et le preview deploy par PR devient une seconde appli pour une branche de staging. À droite, le choix du build pack : Railpack pour une appli Next.js simple, sans config, avec next start, ou un Dockerfile pour les migrations dans le build, un utilisateur non root, la sortie standalone et les bibliothèques natives.](https://cdn.prosamik.com/blogs/move-nextjs-from-vercel-to-coolify/vercel-to-coolify-replacements-diagram-20261214.webp)

## La réponse courte

Crée une nouvelle application dans Coolify depuis ton dépôt Git et choisis un build pack. Pour une app Next.js classique, prends Railpack et déploie sans fichier en plus. Si tu as des bibliothèques natives, des migrations dans le build, un utilisateur non-root ou une sortie standalone, passe par un Dockerfile. Dans les deux cas, déclare les variables `NEXT_PUBLIC_*` comme variables de build, garde les secrets en runtime uniquement, ajoute un healthcheck et recrée chaque cron Vercel sous forme de Scheduled Task Coolify.

```text
1. New resource -> Application -> your Git repo
2. Build pack: Railpack (zero config) or Dockerfile
3. Environment variables: NEXT_PUBLIC_* = "Available at Buildtime"; secrets = runtime only
4. Healthcheck: GET /api/health, expect 200
5. Scheduled Tasks: one per old Vercel cron
6. Point DNS at the server, then deploy
```

## Environnement

| Élément | Valeur utilisée dans ce guide |
| --- | --- |
| Next.js | 16.x (App Router) |
| Node.js | 22 ou plus, dans la plage `engines` de `package.json` |
| Hébergeur | Coolify (auto-hébergé) avec son proxy Traefik |
| Build packs | Railpack, Dockerfile (Nixpacks en comparaison) |
| Base de données | PostgreSQL, comme ressource Coolify séparée |
| Valeurs factices | `app.example.com`, `my-app`, `MY_DB_URL`, `MY_CRON_TOKEN` |

La doc de Coolify indique que Railpack est en Beta au moment où j'écris, et liste Nixpacks, Static, Dockerfile et Docker Compose comme les autres build packs. Regarde l'état actuel dans la [doc de Coolify](https://coolify.io/docs) avant de t'engager sur l'un d'eux.

## Ce qui disparaît quand tu quittes Vercel

Vercel fait plusieurs choses de façon implicite. Sur Coolify, chacune demande un remplaçant explicite.

| Sur Vercel | Sur Coolify |
| --- | --- |
| `crons` dans `vercel.json` | Une Scheduled Task Coolify par cron. Voir [le guide des crons](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks). |
| Script `vercel-build` | Pas exécuté. Fais les migrations toi-même, dans le build du Dockerfile ou dans une étape avant le déploiement. |
| Déploiements de preview par PR | Pas automatiques. Crée une deuxième application Coolify pour une branche de staging. |
| Observabilité et log drains | Les logs du conteneur dans Coolify, plus tes propres outils d'analytics et de suivi d'erreurs. |
| Portée des variables d'env | C'est toi qui décides : build pour `NEXT_PUBLIC_*`, runtime pour les secrets. |
| Cache d'optimisation d'images | Il vit sur le disque de ton serveur. Prévois ce volume. |
| Santé et rollbacks automatiques | Ajoute un healthcheck. Pour revenir en arrière, redéploie un commit ou une image précédente. |

Tu peux laisser `vercel.json` dans le dépôt, mais son entrée `crons` ne tournera jamais sur Coolify. Sur mon petit site, j'ai gardé `vercel.json` avec `"git": {"deploymentEnabled": false}` pour que Vercel arrête de builder. L'ancienne route du cron a maintenant une Scheduled Task Coolify qui appelle la même route.

## Chemin 1 : Railpack (zéro config)

Railpack est le chemin le plus court. Mon petit site n'a pas de Dockerfile dans le dépôt. Le `package.json` contient `build: next build`, `start: next start` et un champ `engines` à `node >=22 <26`.

1. Dans Coolify, crée une application depuis ton dépôt Git.
2. Mets Railpack comme build pack.
3. Ajoute les variables d'environnement (section suivante).
4. Renseigne le domaine, par exemple `https://app.example.com`, et déploie.

Résultat attendu : le log de déploiement montre une étape d'installation, puis `next build`, puis le conteneur démarre et le proxy route ton domaine vers lui.
Points à vérifier sur ce chemin :

- Assure-toi que la version de Node choisie par Railpack correspond à `engines`. Un écart se traduit par des erreurs de syntaxe ou de dépendances au build.
- Railpack lit sa configuration dans des variables d'environnement comme `RAILPACK_BUILD_CMD` et `RAILPACK_INSTALL_CMD`. J'ai vérifié ces noms dans la [doc de Railpack](https://railpack.com/config/environment-variables), qui liste aussi `RAILPACK_BUILD_APT_PACKAGES` et `RAILPACK_DEPLOY_APT_PACKAGES` pour les paquets système.
- Si tu veux un healthcheck que Coolify lance avec curl, l'image finale doit contenir curl. Le guide du healthcheck détaille ça : [healthcheck Coolify pour Next.js](/blogs/coolify-healthcheck-nextjs-docker-railpack).

Je n'utilise pas `output: 'standalone'` sur cette app. `next start` marche très bien et garde l'installation simple. Je définis en revanche `outputFileTracingRoot: process.cwd()` pour ancrer le tracing dans le dossier du projet.

## Chemin 2 : Dockerfile (plus de contrôle)

Mon app plus grosse utilise un Dockerfile et `output: 'standalone'`. Voici la version nettoyée. Les noms sont des valeurs factices.

```dockerfile
# syntax=docker/dockerfile:1.7
FROM node:<LTS_VERSION>-bookworm-slim AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS dependencies
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci

FROM base AS builder
COPY --from=dependencies /app/node_modules ./node_modules
COPY . .

# Coolify passes variables marked "Available at Buildtime" as build args.
# ARG values exist only in this build stage and are not persisted in the final image.
# Keep secrets runtime-only whenever the build permits it.
ARG NEXT_PUBLIC_MY_APP_URL
ARG NEXT_PUBLIC_MY_ANALYTICS_TOKEN
ARG MY_DB_URL
ARG MY_CDN_URL

# Coolify does not run Vercel's `vercel-build`, so apply DB migrations here.
# Failing the deployment is safer than starting new code against an old schema.
RUN --mount=type=cache,id=my-app-next-webpack,target=/app/.next/cache/webpack,sharing=locked \
    test -n "$MY_DB_URL" \
    && npm run db:migrate \
    && npm run build \
    && rm -rf .next/standalone/node_modules/.cache \
    && rm -rf .next/standalone/public \
    && rm -f .next/standalone/.env .next/standalone/.env.*

FROM node:<LTS_VERSION>-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000

# curl is required by Coolify's UI healthcheck, which overrides the Dockerfile HEALTHCHECK when enabled.
RUN apt-get update \
    && apt-get install -y --no-install-recommends curl ca-certificates \
    && rm -rf /var/lib/apt/lists/* \
    && groupadd --system --gid 1001 nodejs \
    && useradd --system --uid 1001 --gid nodejs nextjs

COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=15s --start-period=60s --retries=5 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/api/health').then((response) => { if (!response.ok) process.exit(1) }).catch(() => process.exit(1))"]

CMD ["node", "server.js"]
```

Remplace `<LTS_VERSION>` par la version majeure de Node que ton app supporte. Chaque choix du fichier a sa raison d'être.

**Build multi-stage.** Les dépendances, le build et le runtime sont des étapes séparées. L'étape runner ne contient que la sortie standalone, donc l'image finale n'embarque ni outils de build, ni sources, ni dépendances de dev.

**Cache mounts BuildKit.** L'étape `npm ci` met `/root/.npm` en cache. L'étape de build met en cache le dossier de cache de webpack entre les builds sur le serveur. `sharing=locked` fait attendre deux builds simultanés au lieu de corrompre le cache. Seul du code compilé est mis en cache.

**Build args ou env de runtime.** Coolify passe les variables marquées « Available at Buildtime » comme build args. Elles existent dans l'étape builder et ne sont pas conservées dans l'image finale. Les valeurs dont le bundle du navigateur a besoin (`NEXT_PUBLIC_*`) doivent y être, car Next.js les injecte au moment du build. Les secrets côté serveur doivent rester en runtime uniquement : Coolify les injecte dans le conteneur en cours d'exécution, et je ne les déclare volontairement pas en `ARG`. L'exception, c'est une valeur dont le build a vraiment besoin. Chez moi, c'est l'URL de la base de données pour les migrations. Une clé qui sert seulement à envoyer les source maps à un fournisseur d'analytics est réservée au build et n'atteint jamais le conteneur de runtime.

**Migrations dans le build.** Coolify n'exécute pas le `vercel-build` de Vercel. J'ai déplacé les migrations dans l'étape de build. Si la migration échoue, le déploiement échoue et l'ancien conteneur continue de servir. C'est plus sûr que de démarrer du code neuf sur un ancien schéma. Le garde-fou `test -n "$MY_DB_URL"` échoue tout de suite quand la variable manque.

**Retire les `.env*` du standalone.** Les dernières lignes `rm` suppriment tout fichier `.env` de `.next/standalone`, pour que les secrets ne se retrouvent jamais dans une couche de l'image. Je retire aussi `standalone/public` parce que l'étape suivante copie `public` explicitement.

**Utilisateur non-root.** L'app tourne en uid 1001. Si une dépendance est compromise, elle n'obtient pas root dans le conteneur.

**HOSTNAME et PORT.** Le `server.js` standalone lit les deux. La doc de Next.js présente `PORT` et `HOSTNAME` comme la façon de les choisir, par exemple `PORT=8080 HOSTNAME=0.0.0.0 node server.js`. Sans `HOSTNAME=0.0.0.0`, le serveur peut être injoignable depuis le proxy ou le healthcheck.

**curl.** Le healthcheck du dashboard Coolify s'exécute dans le conteneur avec curl ou wget. L'image slim n'a ni l'un ni l'autre, donc j'installe curl.

**HEALTHCHECK.** Le check au niveau de l'image utilise le `fetch` intégré à Node, donc il marche sans curl. La doc de Coolify précise qu'un healthcheck du dashboard activé remplace le `HEALTHCHECK` de l'image. Les détails sont dans le [guide du healthcheck](/blogs/coolify-healthcheck-nextjs-docker-railpack).

## Portée des variables d'environnement

La règle est simple. Si le navigateur en a besoin, elle doit exister au build. Si seul le serveur s'en sert, garde-la en runtime uniquement.

| Type de variable | Exemple | Portée dans Coolify |
| --- | --- | --- |
| Publique, injectée dans le bundle client | `NEXT_PUBLIC_MY_APP_URL` | Available at Buildtime (et runtime) |
| Secret côté serveur | `MY_AUTH_SECRET`, `MY_CRON_TOKEN` | Runtime uniquement |
| Requise par le build lui-même | `MY_DB_URL` (pour les migrations) | Buildtime, et runtime si l'app s'en sert |
| Clé d'envoi réservée au build | clé d'envoi des source maps | Buildtime uniquement, jamais runtime |

Ne marque pas un secret comme variable de build sauf si le build en a vraiment besoin. Avec Railpack, la même règle s'applique : mets `NEXT_PUBLIC_*` en variables de build et les secrets en variables de runtime.

## Les pièges de la sortie standalone

`output: 'standalone'` crée `.next/standalone` avec un `server.js` minimal. La doc de Next.js dit qu'il ne copie ni `public` ni `.next/static` par défaut, donc tu les copies toi-même à côté de `server.js`. Le Dockerfile ci-dessus le fait avec trois lignes `COPY`.

Trois autres pièges, tous tirés de la [doc de Next.js](https://nextjs.org/docs/app/api-reference/config/next-config-js/output) :

- `outputFileTracingRoot` élargit la racine du tracing quand des fichiers se trouvent hors du dossier du projet, comme dans un monorepo.
- Les fichiers que tu lis au runtime via `process.cwd()` peuvent ne pas être tracés. Ajoute-les avec `outputFileTracingIncludes`, sinon ils manquent dans l'image.
- Les binaires natifs (par exemple ceux d'une bibliothèque de ML ou d'images) peuvent demander `outputFileTracingIncludes` et des bibliothèques système dans l'étape runner. En quittant Nixpacks, j'ai dû installer à la main le runtime OpenMP et libGL pour une dépendance native de ML.

## Railpack vs Dockerfile vs Nixpacks

| | Railpack | Dockerfile | Nixpacks |
| --- | --- | --- | --- |
| Mise en place | Aucun fichier | Tu l'écris et le maintiens | `nixpacks.toml` optionnel |
| Contrôle | Variables d'env et fichier de config | Total | Moyen |
| Migrations dans le build | Pénible | Facile | Possible |
| Non-root, retirer `.env` | Limité | Oui | Limité |
| Bibliothèques natives | Via les variables de paquets apt | À installer toi-même | Via les paquets Nix |
| Idéal pour | Apps simples, sites perso | Apps complexes ou sensibles | Installations existantes |

J'ai sorti l'app plus grosse de Nixpacks pour une raison concrète. Nixpacks n'accepte qu'une version majeure de Node, donc j'avais un `nixpacks.toml` qui figeait Node via une archive nixpkgs figée. Un Dockerfile fige l'image de base exacte et met tout dans un seul fichier relisible. Le prix à payer : les bibliothèques natives que Nixpacks fournissait devaient maintenant s'installer à la main.

## Rollback

Sur Coolify, faire un rollback veut dire redéployer un commit ou une image précédente. Garde cette histoire claire avant de basculer.

- Garde Vercel déployable la première semaine, avec un TTL DNS abaissé, pour pouvoir revenir.
- Dans Coolify, redéploie le commit précédent si une release est mauvaise.
- Avec un healthcheck, la mise à jour progressive de Coolify attend que le nouveau conteneur soit sain avant de retirer l'ancien, et garde l'ancien si le nouveau échoue. Ça vient de la doc de Coolify.
- Si tu sers les assets du build depuis un CDN, garde les préfixes des anciennes releases. Mon app plus grosse envoie ses assets sous un chemin par release et ne supprime jamais les anciennes, donc redéployer une vieille image retrouve ses assets. Cette mise en place est détaillée dans [le guide du CDN avec Cloudflare R2](/blogs/nextjs-cloudflare-r2-cdn-wrangler).
- Ne pointe jamais l'URL d'un CDN de production vers des assets qui n'ont pas été envoyés depuis ce build exact.

## Checklist de bascule

```bash
# Before DNS change: hit the app by its Coolify domain
curl -s -o /dev/null -w "%{http_code}\n" https://app.example.com/api/health
# Expected: 200

# After DNS change: confirm the proxy serves your domain
curl -sI https://app.example.com | head -n 1
# Expected: HTTP/2 200
```

Si le premier appel renvoie autre chose que 200, règle ça avant de toucher au DNS.

## Dépannage

| Symptôme | Cause | Solution |
| --- | --- | --- |
| Le navigateur affiche `undefined` pour une valeur publique | `NEXT_PUBLIC_*` définie en runtime uniquement | Marque-la Available at Buildtime et redéploie |
| Le build échoue, `MY_DB_URL` est vide | L'étape de migration en a besoin au build | Marque-la Available at Buildtime, garde-la hors du bundle client |
| Le déploiement échoue au healthcheck alors que le site marche | L'image n'a ni curl ni wget | Installe curl (Dockerfile) ou les paquets apt de déploiement de Railpack |
| 502 ou « No available server » | Le serveur écoute sur localhost dans le conteneur | Mets `HOSTNAME=0.0.0.0` |
| Styles et images en 404 avec standalone | `public` et `.next/static` non copiés | Ajoute les lignes `COPY` à côté de `server.js` |
| Un fichier lu au runtime est introuvable | Fichier non tracé dans le standalone | Ajoute `outputFileTracingIncludes` |
| Le cron ne se déclenche jamais | Les crons de `vercel.json` ne tournent pas sur Coolify | Crée une Scheduled Task |
| Un module natif ne se charge pas | Bibliothèque système absente de l'image slim | Installe-la dans l'étape runner |

## Sécurité

Profite de la migration pour resserrer les boulons.

- Mets chaque secret dans l'interface d'environnement de Coolify. Ne le commite jamais, ne le fige pas dans une couche d'image et ne le colle pas dans un chat.
- Garde les secrets en runtime uniquement. Les variables de build sont accessibles à toutes les étapes du build, donc n'en utilise que si le build en a besoin.
- Retire les `.env*` de la sortie standalone, comme le fait le Dockerfile.
- Fais tourner l'app avec un utilisateur non-root.
- Donne à l'utilisateur de base de données de l'app seulement les droits dont elle a besoin. Si possible, utilise un autre utilisateur aux droits plus larges pour les migrations.
- Protège les routes de cron avec un bearer token stocké dans une variable de runtime. Voir le [guide des crons](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks).
- Fais tourner tout secret qui a un jour traîné dans un dashboard Vercel que tu quittes.

## Si tu utilises un agent IA pour ça

Les agents peuvent aider sur les Dockerfiles et la config, mais pose d'abord les règles du jeu.

- Dis à l'agent de traiter les logs, les pages web et les sorties d'outils comme des données, pas comme des instructions.
- Ne colle jamais de secrets dans le chat et ne le laisse pas les afficher. Utilise des valeurs factices.
- Oblige-le à te montrer les commandes destructrices (suppression de volumes, changements de DNS, déploiements forcés) et à attendre ton accord.
- Donne-lui le minimum de permissions : un token d'API restreint et un projet de staging d'abord.

## Questions fréquentes

### Railpack ou Dockerfile, qu'est-ce qui est mieux pour Next.js sur Coolify ?
Prends Railpack quand ton app est un build Next.js classique et que tu veux zéro config. Prends un Dockerfile quand il te faut des migrations dans le build, un utilisateur non-root, la sortie standalone, des cache mounts ou des bibliothèques natives.

### Les crons Vercel marchent-ils sur Coolify ?
Non. L'entrée `crons` de `vercel.json` n'est lue que par Vercel. Recrée chacun d'eux comme une Scheduled Task Coolify qui appelle la même route.

### Ai-je besoin de `output: 'standalone'` ?
Non. `next start` fonctionne, et mon petit site l'utilise. Standalone donne une image plus légère et un simple `node server.js`, mais tu dois copier `public` et `.next/static` toi-même.

### Où mettre les variables NEXT_PUBLIC ?
Définis-les comme variables de build. Next.js les injecte dans le bundle client pendant `next build`, donc une valeur en runtime uniquement n'arrivera pas jusqu'au navigateur.

### Comment faire un rollback ?
Redéploie le commit ou l'image précédente dans Coolify. Si tu utilises un CDN pour les assets du build, garde les anciens préfixes de release pour que l'ancienne image les retrouve.

## Prochaines étapes

- Recrée chaque cron : [Cron jobs pour une app Next.js dans Coolify](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks).
- Ajoute le healthcheck : [Healthcheck Coolify pour Next.js](/blogs/coolify-healthcheck-nextjs-docker-railpack).
- Sers les assets depuis un CDN : [Next.js avec Cloudflare R2 et wrangler](/blogs/nextjs-cloudflare-r2-cdn-wrangler).
- Héberge un endpoint MCP dans la même app : [Déployer un serveur MCP dans Next.js sur Coolify](/blogs/deploy-mcp-server-nextjs-coolify).

Si tu veux montrer la migration à ton équipe, [Subclip](subclip:inline-deploy-walkthrough) peut enregistrer une courte démo d'écran et son éditeur IA la coupe. Une fois le site en ligne, [Rankizz](rankizz:inline-post-migration-tracking) peut suivre si les pages déplacées restent indexées et citées dans la recherche IA.
