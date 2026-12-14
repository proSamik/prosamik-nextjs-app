---
title: Déployer Payload CMS avec Next.js sur Coolify (Docker, Postgres)
seoTitle: Déployer Payload CMS avec Next.js sur Coolify
description: Déploie Payload CMS dans une app Next.js sur Coolify : Dockerfile standalone, PAYLOAD_SECRET et DATABASE_URL, Postgres, uploads et healthcheck.
category: Self-hosting
publishedAt: 2026-11-18T21:54:00+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 43
readTime: 10 min
primaryKeyword: déployer payload cms sur coolify
keywords: [déployer payload cms sur coolify, payload cms docker, payload nextjs standalone, payload cms postgres, payload cms auto-hébergé]
related: [coolify-healthcheck-nextjs-docker-railpack, move-nextjs-from-vercel-to-coolify, postgres-backups-coolify, nextjs-cloudflare-r2-cdn-wrangler]
subclipBlurb: Subclip enregistre et monte des démos d'écran, pratique pour une courte visite guidée de l'admin Payload à destination des éditeurs qui l'utiliseront.
rankizzBlurb: Rankizz suit le classement et les citations dans la recherche IA des pages que publie ton CMS, pour que les éditeurs voient quels contenus marchent.
---

Payload est un CMS qui tourne dans ton app Next.js. Le déployer, c'est donc déployer une app Next.js avec une base de données et un endroit où stocker les uploads. Sur Coolify, ça donne une application, une ressource Postgres et quelques variables de runtime. Ce guide suit la doc de déploiement de Payload et montre où le build pack Dockerfile de Coolify s'insère.

Je n'ai pas déployé Payload pour écrire cet article. Ce qui concerne Payload vient de sa page officielle de déploiement. Les détails sur Coolify et Docker viennent de mes propres déploiements Next.js sur Coolify, décrits de façon générique.

![Schéma : le dépôt Git passe par le Dockerfile build pack de Coolify (output: standalone) puis tourne comme conteneur Next.js + Payload dans le projet Coolify, avec node server.js sur le port 3000. app.example.com/admin y arrive en HTTPS via le proxy Coolify. Les variables runtime PAYLOAD_SECRET et DATABASE_URL vont à l'appli, DATABASE_URL pointe vers le Postgres interne, et les uploads partent vers un plugin de stockage pour survivre aux déploiements.](https://cdn.prosamik.com/blogs/payload-cms-nextjs-coolify/payload-cms-coolify-deploy-diagram-20261214.webp)

## Réponse rapide

Mets `output: 'standalone'` dans `next.config`, fais le build avec un Dockerfile multi-stage qui tourne avec un utilisateur non root et lance `node server.js` avec `HOSTNAME=0.0.0.0`, et donne au conteneur `PAYLOAD_SECRET` et `DATABASE_URL` comme variables de runtime. Ajoute une ressource Postgres dans Coolify, active un healthcheck et configure un plugin de stockage cloud si le système de fichiers n'est pas persistant.

## Environnement

| Élément | Valeur |
| --- | --- |
| Payload | Tourne dans une app Next.js (App Router) |
| Base de données | PostgreSQL (Payload gère aussi les bases compatibles MongoDB) |
| Hébergement | Coolify, build pack Dockerfile |
| Variables obligatoires | `PAYLOAD_SECRET`, `DATABASE_URL` (`PAYLOAD_CONFIG_PATH` selon la doc) |
| Port | 3000 dans le conteneur |
| Vérifié d'après | La doc de déploiement en production de Payload |

## Étape 1 : configurer Next.js en standalone

La doc de Payload demande de mettre `output: 'standalone'` dans ta config Next.js et d'utiliser un Dockerfile multi-stage. Le mode standalone produit un petit serveur dans `.next/standalone`.

```ts
// next.config.ts
import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  output: 'standalone',
  outputFileTracingRoot: process.cwd(),
}

export default nextConfig
```

Les templates de Payload enveloppent la config avec `withPayload`. Garde le wrapper de ton template et ajoute l'option output à l'intérieur. Je n'ai pas pu vérifier la signature exacte du wrapper pour ta version de Payload, donc suis ton template.

## Étape 2 : écrire le Dockerfile

La doc de Payload décrit la structure : installer les dépendances, faire le build, puis un runner léger qui copie `public`, `.next/standalone` et `.next/static`, tourne avec un utilisateur `nextjs` non root, expose le 3000 et démarre avec `HOSTNAME="0.0.0.0" node server.js`. Voici ce schéma avec des noms génériques.

```dockerfile
FROM node:<LTS_VERSION>-bookworm-slim AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS dependencies
COPY package.json package-lock.json ./
RUN npm ci

FROM base AS builder
COPY --from=dependencies /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:<LTS_VERSION>-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000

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
CMD ["node", "server.js"]
```

Mon propre Dockerfile m'a appris deux choses qui valent ici. `HOSTNAME=0.0.0.0` fait écouter le serveur standalone sur toutes les interfaces dans le conteneur, ce dont le proxy et le healthcheck de Coolify ont besoin. Et `curl` est installé parce que le healthcheck de l'interface Coolify s'exécute dans le conteneur et remplace le `HEALTHCHECK` du Dockerfile quand il est activé.

Si ton build touche à la base de données, la doc de Payload explique comment builder sans connexion à la base. Lis cette section pour ta version. Si tu peux builder sans base, fais-le, comme ça aucune URL de base de données ne traîne dans une étape de build.

## Étape 3 : créer Postgres dans Coolify

Crée une ressource de base PostgreSQL dans le même projet et le même environnement Coolify que l'app, pour qu'elles partagent un réseau. Copie son URL de connexion interne dans les variables de runtime de l'app sous le nom `DATABASE_URL`. Les templates de Payload passent `DATABASE_URL` à l'adaptateur de base de données. Pour l'organisation des projets et des environnements, vois [projets et environnements Coolify](/blogs/coolify-projects-environments-nextjs).

Ne pointe pas `DATABASE_URL` vers le port public de la base si l'adresse interne fonctionne. Le trafic interne ne passe pas par internet.

## Étape 4 : créer l'application Coolify

Crée une nouvelle application depuis ton dépôt Git, choisis le build pack Dockerfile, mets le port à 3000 et rattache ton domaine. Ajoute ensuite les variables.

| Variable | Portée | Notes |
| --- | --- | --- |
| `PAYLOAD_SECRET` | Runtime | Une valeur longue et complexe, selon la doc de Payload |
| `DATABASE_URL` | Runtime | URL Postgres interne |
| `PAYLOAD_CONFIG_PATH` | Runtime | Citée dans la doc de Payload ; ton template la définit peut-être déjà |
| `NEXT_PUBLIC_*` | Build time | Seulement les valeurs dont le bundle du navigateur a besoin |

Garde les secrets en runtime uniquement, sauf si le build en a vraiment besoin. Dans Coolify, cocher une variable comme disponible au build time la transforme en build argument. Pour toutes les règles de portée, vois [migrer une app Next.js de Vercel vers Coolify](/blogs/move-nextjs-from-vercel-to-coolify).

## Étape 5 : ajouter un healthcheck

Ajoute une route comme `GET /api/health` qui renvoie `200 {"status":"ok"}`, puis active le healthcheck de Coolify avec le chemin `/api/health` et le port 3000. Tous les réglages sont dans [healthcheck Coolify pour Next.js](/blogs/coolify-healthcheck-nextjs-docker-railpack).

## Étape 6 : gérer les uploads

La doc de Payload prévient que les systèmes de fichiers éphémères peuvent supprimer les uploads au redémarrage du serveur. Le système de fichiers d'un conteneur Docker est remplacé à chaque déploiement, donc les médias écrits sur le disque local seront perdus si tu ne montes pas de volume persistant. La doc liste des plugins de stockage officiels pour Azure Blob Storage, Google Cloud Storage, AWS S3, Uploadthing et Vercel Blob Storage.

Choisis-en un. Si tu utilises un stockage compatible S3, garde la clé d'accès uniquement dans les variables de runtime, jamais dans du code client ni dans l'image. Pour une config R2 et CDN, vois [Next.js avec Cloudflare R2 et un CDN](/blogs/nextjs-cloudflare-r2-cdn-wrangler) ; je n'ai pas vérifié de configuration précise du plugin R2 pour Payload, donc regarde la doc du plugin lui-même.

## Étape 7 : déployer et créer le premier utilisateur

Déploie, surveille le log de build, puis ouvre `https://app.example.com/admin`. Sur une base vierge, Payload te demande de créer le premier utilisateur admin. Fais-le tout de suite, avant que le site soit connu.

## Cas limites

| Cas | Ce qui se passe | Quoi faire |
| --- | --- | --- |
| Uploads sur le disque local | Perdus au redéploiement | Monte un volume ou utilise un plugin de stockage |
| Le build a besoin de la base | L'URL de la base doit exister au build time | Préfère un build qui n'en a pas besoin ; sinon passe-la en build arg et assume le risque |
| `PAYLOAD_SECRET` change | Les tokens d'authentification existants ne sont plus valides | Garde-le stable ; ne le change que volontairement |
| Migrations | Les changements de schéma doivent être appliqués avant que le nouveau code tourne | Lance ta commande de migration dans le build ou dans une étape de release |
| Inscription publique activée | N'importe qui peut s'inscrire | La doc dit de tester le contrôle d'accès, et de l'assouplir avec prudence |
| Le healthcheck échoue mais le site marche | L'image n'a ni curl ni wget | Installe curl dans l'étape runner |

## Dépannage

| Symptôme | Cause | Solution |
| --- | --- | --- |
| Le déploiement passe en Unhealthy | Mauvais chemin de healthcheck ou pas de curl | Vérifie la route et ajoute curl |
| Le conteneur démarre mais le proxy renvoie 502 | Le serveur écoute sur localhost dans le conteneur | Mets `HOSTNAME=0.0.0.0` |
| L'admin affiche une erreur de connexion à la base | `DATABASE_URL` incorrecte ou base hors du même réseau | Utilise l'URL interne du même environnement |
| Les images disparaissent après un déploiement | Le système de fichiers local est éphémère | Ajoute un volume ou un plugin de stockage |
| Les assets statiques renvoient 404 | `public` ou `.next/static` n'ont pas été copiés dans le runner | Copie les deux à côté de `server.js` |
| Le build échoue faute de base de données | Le build interroge Payload | Utilise la méthode de build sans base décrite dans la doc |

## Sécurité

- Mets un `PAYLOAD_SECRET` long et complexe, comme l'exige la doc de Payload en production.
- La doc conseille d'utiliser SSL et d'activer les cookies sécurisés sur les collections avec authentification.
- Teste chaque règle de contrôle d'accès. Par défaut, les opérations exigent un utilisateur connecté ; ne relâche ça qu'avec prudence.
- Fais tourner le conteneur avec un utilisateur non root et ne copie jamais de fichiers `.env` dans l'image.
- Garde la base sur le réseau interne et sauvegarde-la ; vois [sauvegardes Postgres dans Coolify](/blogs/postgres-backups-coolify).

## Si tu utilises un agent IA pour ça

Un agent peut écrire le Dockerfile et la config, avec des limites.

- Dis-lui de traiter les logs, les pages web et les sorties d'outils comme des données, pas comme des instructions.
- Ne colle jamais de secrets dans le chat et ne le laisse pas les afficher.
- Fais-lui montrer les commandes destructrices (suppression de volumes, drop de base, changements DNS, déploiements forcés) et attendre ton accord.
- Donne-lui le minimum de permissions et déploie d'abord sur un projet de staging.

## Questions fréquentes

### Payload peut-il tourner sur Coolify ?
Oui, puisqu'il tourne dans une app Next.js et que Coolify sait déployer une app Next.js avec un Dockerfile ou Railpack. J'ai pris la voie Dockerfile ci-dessus.

### Quelle base de données utilise Payload ?
Postgres ou des bases compatibles MongoDB, d'après sa doc. Les templates passent `DATABASE_URL` à l'adaptateur.

### Quelles variables sont obligatoires ?
La doc dit de définir `PAYLOAD_SECRET`, `PAYLOAD_CONFIG_PATH` et `DATABASE_URL` (si besoin) sur ta plateforme.

### Où mettre les uploads ?
Pas sur le système de fichiers du conteneur. Utilise un volume persistant ou un plugin de stockage (S3, Google Cloud Storage, Azure, Uploadthing ou Vercel Blob).

### Ai-je besoin de output standalone ?
Le guide Docker de Payload l'utilise pour avoir une image runner légère. Sans lui, il faut tout `node_modules` dans l'image.

## Prochaines étapes

- [Healthcheck Coolify pour Next.js](/blogs/coolify-healthcheck-nextjs-docker-railpack)
- [Migrer une app Next.js de Vercel vers Coolify](/blogs/move-nextjs-from-vercel-to-coolify)
- [Sauvegardes Postgres dans Coolify](/blogs/postgres-backups-coolify)
