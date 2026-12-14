---
title: Utiliser PgBouncer avec Postgres auto-hébergé et Next.js
seoTitle: PgBouncer avec Postgres auto-hébergé et Next.js
description: Place PgBouncer devant ton Postgres auto-hébergé pour une app Next.js : pooling par transaction, config minimale, migrations en URL directe, limites.
category: Bases de données
publishedAt: 2026-11-18T21:53:42+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 37
readTime: 10 min
primaryKeyword: pgbouncer nextjs
keywords: [pgbouncer nextjs, pgbouncer postgres auto-hébergé, pool de connexions postgres nextjs, pgbouncer transaction pooling, pgbouncer docker]
related: [postgres-backups-coolify, move-nextjs-from-vercel-to-coolify, coolify-healthcheck-nextjs-docker-railpack]
subclipBlurb: Subclip enregistre et monte tes démos d'écran, de quoi capturer proprement un changement de taille de pool et le nombre de connexions qui en résulte pour ton runbook.
rankizzBlurb: Rankizz suit le classement et les citations dans la recherche IA d'un guide comme celui-ci, pour voir si tes contenus sur les bases de données touchent leurs lecteurs.
---

PgBouncer est un pooler de connexions qui s'intercale entre ton app et Postgres. Beaucoup de connexions côté app se partagent un petit lot de vraies connexions Postgres, donc une app Next.js avec plusieurs instances, ou un pic de requêtes, ne met pas le serveur à genoux. Ce guide explique quand tu en as besoin, une configuration minimale, comment y connecter une app Next.js et ce qui ne marche plus en pooling par transaction.

Chez moi, c'est un site Next.js sur Coolify avec Postgres comme ressource Coolify séparée, et je parle directement à Postgres. Tout ce que je dis sur PgBouncer vient de la documentation officielle de PgBouncer, Prisma, node-postgres et Coolify, pas d'un déploiement PgBouncer en production que j'aurais fait. Quand je n'ai pas pu vérifier quelque chose, je le dis.

![Schéma : les instances Next.js 1 et 2, chacune avec pool max 5, et un worker ou un cron avec son propre pool se connectent via MY_DB_URL à PgBouncer sur le port 6432, avec pool_mode = transaction, default_pool_size 20 et max_client_conn 200. PgBouncer n'ouvre que peu de connexions serveur vers Postgres sur 5432. Les migrations comme Prisma Migrate contournent le pooler avec MY_DIRECT_DB_URL. SET, LISTEN, les advisory locks et PREPARE cassent en mode transaction.](https://cdn.prosamik.com/blogs/pgbouncer-self-hosted-postgres-nextjs/pgbouncer-transaction-pooling-diagram-20261214.webp)

## Réponse rapide

Lance PgBouncer dans son propre conteneur à côté de Postgres, mets `pool_mode = transaction` et donne à ton app l'URL de PgBouncer (port 6432) pour les requêtes au runtime. Garde une seconde URL, directe vers Postgres, pour les migrations, parce que les outils de migration gardent un état de session. Évite les fonctionnalités de session dans le code de l'app : `SET`, `LISTEN`, les advisory locks de session et `PREPARE` au niveau SQL.

```ini
[databases]
my_app = host=my-postgres port=5432 dbname=my_app

[pgbouncer]
listen_addr = 0.0.0.0
listen_port = 6432
auth_type = scram-sha-256
auth_file = /etc/pgbouncer/userlist.txt
pool_mode = transaction
default_pool_size = 20
max_client_conn = 200
```

La variable de runtime `MY_DB_URL` pointe vers PgBouncer. Une seconde variable, comme `MY_DIRECT_DB_URL`, pointe vers Postgres et ne sert qu'aux migrations.

## Environnement

| Élément | Valeur |
| --- | --- |
| Next.js | 16.x, App Router, route handlers Node.js |
| Postgres | Auto-hébergé, par exemple une ressource PostgreSQL de Coolify |
| PgBouncer | N'importe quelle version récente ; un conteneur à côté de Postgres |
| Driver | `pg` (node-postgres), ou Prisma avec un driver adapter |
| Variables | `MY_DB_URL` (poolée), `MY_DIRECT_DB_URL` (directe), toutes deux des secrets de runtime |

## As-tu besoin de PgBouncer ?

Tu en as besoin quand le nombre de connexions Postgres ouvertes par ton app approche la limite du serveur. Avec une seule instance Next.js et un seul pool `pg`, en général non.

node-postgres documente `max` à 10 par défaut pour un `Pool`, et `idleTimeoutMillis` à 10 secondes. Une instance garde donc au plus dix connexions. Le problème vient de la multiplication : plusieurs instances de l'app, des copies de preview ou de staging, un process worker, un cron et une exécution de migrations. Chacun a son propre pool. Additionne tout et compare avec le `max_connections` de Postgres.

Regarde les chiffres actuels avant d'ajouter un composant :

```sql
SHOW max_connections;
SELECT count(*) FROM pg_stat_activity;
SELECT state, count(*) FROM pg_stat_activity GROUP BY state;
```

Si le total reste très en dessous de la limite, passe ton chemin. Si tu vois beaucoup de connexions `idle` venant de plusieurs apps, un pooler règle le souci. La doc de self-hosting de Plunk décrit le même découpage : un `DATABASE_URL` poolé, "typically through PgBouncer", pour le runtime et un `DIRECT_DATABASE_URL` qui "must bypass any connection pooler" pour les migrations Prisma.

## Étape 1 : choisis le mode de pool

PgBouncer a trois modes de pool, et ton choix décide de ce que ton app peut faire. D'après la référence de configuration de PgBouncer :

| Mode | Quand la connexion serveur est libérée | Remarques |
| --- | --- | --- |
| `session` | Quand le client se déconnecte | Le défaut. Le moins surprenant, celui qui économise le moins. |
| `transaction` | Quand la transaction se termine | Le meilleur partage. Les fonctionnalités de session cassent. |
| `statement` | Après chaque requête | Les transactions à plusieurs instructions sont interdites. |

Pour une app Next.js qui lance de courtes requêtes à chaque appel, `transaction` est le choix habituel. Le `pool_mode` par défaut est `session`, donc c'est à toi de le régler.

## Étape 2 : écris la configuration

Crée `pgbouncer.ini`. La section `[databases]` fait correspondre le nom demandé par les clients à une vraie cible Postgres. Les clés `host`, `port` et `dbname` sont documentées ; `port` vaut 5432 par défaut et `dbname` reprend par défaut le nom côté client.

```ini
[databases]
my_app = host=my-postgres port=5432 dbname=my_app

[pgbouncer]
listen_addr = 0.0.0.0
listen_port = 6432
auth_type = scram-sha-256
auth_file = /etc/pgbouncer/userlist.txt
pool_mode = transaction
default_pool_size = 20
max_client_conn = 200
max_prepared_statements = 200
admin_users = my_admin
```

Ce que veulent dire les réglages clés, avec leurs valeurs par défaut documentées :

| Réglage | Défaut | Rôle |
| --- | --- | --- |
| `listen_port` | 6432 | Port auquel se connectent les clients. |
| `default_pool_size` | 20 | Nombre max de connexions serveur par couple utilisateur et base. |
| `max_client_conn` | 100 | Nombre max de connexions client acceptées par PgBouncer. Si tu l'augmentes, il faudra peut-être relever la limite de descripteurs de fichiers de l'OS. |
| `auth_type` | md5 | Utilise `scram-sha-256` si tes rôles Postgres utilisent SCRAM. |
| `max_prepared_statements` | 200 | Suit les prepared statements au niveau du protocole en mode transaction. `0` désactive cette prise en charge. |

`max_client_conn` peut être bien plus grand que `default_pool_size`. C'est tout l'intérêt : des centaines de connexions client se partagent vingt connexions serveur. Garde `default_pool_size` sous le `max_connections` de Postgres, et rappelle-toi que la limite est par couple utilisateur et base.

L'`auth_file` liste les utilisateurs, un par ligne, avec le nom et le mot de passe ou le hash entre guillemets doubles :

```text
"my_app_user" "SCRAM-SHA-256$<iterations>:<salt>$<storedkey>:<serverkey>"
```

Tu peux utiliser un mot de passe en clair ou un hash MD5 selon `auth_type`, mais le secret SCRAM de Postgres est le meilleur choix, car aucun mot de passe en clair ne traîne dans le fichier. La doc de PgBouncer décrit aussi `auth_query`, qui va chercher les utilisateurs dans Postgres, et recommande une fonction `SECURITY DEFINER` plutôt qu'un accès direct à `pg_authid`. Quoi que tu choisisses, monte le fichier comme un secret et garde-le hors du dépôt.

## Étape 3 : lance-le à côté de Postgres

Lance PgBouncer sur le même réseau Docker que la base, pour que l'app joigne les deux par nom de conteneur et que rien ne soit public. Sur Coolify, la doc PostgreSQL dit que le port 5432 est interne par défaut et qu'un port public est optionnel. La page PostgreSQL de Coolify ne mentionne ni PgBouncer ni aucun pooler, donc je ne peux pas te dire que Coolify le gère nativement. Je ne prétends pas que c'est le cas.

Le chemin générique que je prendrais : ajouter PgBouncer comme conteneur séparé, ou comme ressource basée sur compose, sur le même réseau de destination que Postgres, monter `pgbouncer.ini` et le fichier d'authentification, et n'exposer que le port 6432 en interne. Je n'ai pas vérifié les étapes exactes pour une image PgBouncer précise sur Coolify, alors suis la doc de cette image pour savoir où elle lit sa config.

Ne publie pas le 6432 sur internet, sauf si un client externe en a vraiment besoin.

## Étape 4 : pointe l'app Next.js dessus

Pour les requêtes au runtime, utilise l'hôte et le port de PgBouncer. Avec `pg` :

```ts
// lib/db.ts
import { Pool } from 'pg'

// MY_DB_URL points at PgBouncer, for example:
// postgres://my_app_user:<password>@my-pgbouncer:6432/my_app
export const pool = new Pool({
  connectionString: process.env.MY_DB_URL,
  max: 5,
  idleTimeoutMillis: 10_000,
  connectionTimeoutMillis: 5_000,
})
```

Deux choix ici. `max: 5` garde chaque instance de l'app petite, puisque c'est PgBouncer qui fait le partage ; le défaut de node-postgres est 10. Et `connectionTimeoutMillis` est réglé parce que sa valeur par défaut est `0`, c'est-à-dire pas de timeout, donc un pool saturé peut sinon laisser une requête pendue.

Crée le pool une seule fois au niveau du module, pas dans un handler de requête, et libère toujours les clients que tu récupères avec `pool.connect()`. node-postgres prévient que des clients jamais libérés finissent par assécher le pool.

Définis `MY_DB_URL` comme variable de runtime dans Coolify. Elle contient un mot de passe, donc ne la rends pas disponible au build, sauf si ton build interroge vraiment la base.

## Étape 5 : garde les migrations sur l'URL directe

Les outils de migration utilisent un état de session et veulent en général une seule connexion stable. La doc de Prisma dit que Prisma Migrate est "designed to use a single connection" et ne prend pas en charge le pooling de PgBouncer, et que lancer les migrations via PgBouncer peut échouer avec `prepared statement "s0" already exists`. Leur config utilise deux variables : un `DATABASE_URL` poolé pour le client et un `DIRECT_URL` pour les commandes de la CLI.

Fais pareil avec des noms génériques :

```text
MY_DB_URL=postgres://my_app_user:<password>@my-pgbouncer:6432/my_app
MY_DIRECT_DB_URL=postgres://my_app_user:<password>@my-postgres:5432/my_app
```

Lance ta commande de migration (par exemple `npm run db:migrate`) avec `MY_DIRECT_DB_URL` et l'app avec `MY_DB_URL`. Pour un build Dockerfile où les migrations tournent pendant le build, celui-ci a besoin de l'URL directe en build argument. Traite-la comme un secret, et vois la note sur les variables de build dans [Migrer une app Next.js de Vercel vers Coolify](/blogs/move-nextjs-from-vercel-to-coolify).

Prisma documente aussi `pgbouncer=true` dans l'URL pour les anciennes versions de PgBouncer, et recommande de ne pas le mettre à partir de PgBouncer 1.21.0. Vérifie ta version avant de l'ajouter.

## Étape 6 : vérifie

Connecte-toi à la console d'administration via la base réservée `pgbouncer`. Seuls les utilisateurs de `admin_users` ou `stats_users` peuvent le faire ; d'après la doc, les stats users sont limités aux commandes `SHOW`.

```bash
psql "postgres://my_admin:<password>@my-pgbouncer:6432/pgbouncer" -c "SHOW POOLS;"
```

Tu dois voir une ligne pour ta base avec le nombre de connexions client et serveur. Sous charge, les clients montent pendant que les connexions serveur restent près de `default_pool_size`. Ensuite, côté Postgres en direct, `SELECT count(*) FROM pg_stat_activity;` doit rester petit. La page de configuration de PgBouncer ne documente pas `SHOW POOLS` par son nom, donc vérifie la disposition des colonnes dans la doc de la console pour ta version.

## Cas limites

| Cas | Ce qui se passe | Que faire |
| --- | --- | --- |
| `SET` ou `RESET` dans le code de l'app | Non pris en charge en pooling par transaction | Utilise `SET LOCAL` dans une transaction, ou évite-le. |
| Listeners `LISTEN` / `NOTIFY` | Ne marchent pas à travers un pool par transaction | Utilise une connexion directe pour le listener. |
| Advisory locks de session | Non pris en charge | Utilise des advisory locks au niveau transaction. |
| SQL `PREPARE` / `EXECUTE` | Transmis tel quel, sans suivi | Utilise des prepared statements au niveau protocole (ce que font la plupart des drivers). |
| Tables temporaires avec `PRESERVE ROWS` | Non prises en charge | Crée-les et utilise-les dans une seule transaction. |
| `search_path` défini avec `SET` | Peut fuiter vers d'autres clients avant PostgreSQL 18 | Définis-le sur le rôle ou utilise des noms qualifiés par le schéma. |
| `server_reset_query` | Non exécutée par défaut en mode transaction | Ne compte pas dessus pour nettoyer l'état. |

La liste des fonctionnalités non prises en charge vient de la page des fonctionnalités de PgBouncer. Écris ton code pour que chaque transaction soit autonome.

## Dépannage

| Symptôme | Cause | Solution |
| --- | --- | --- |
| `prepared statement "s0" already exists` | Des migrations ou un client sont passés par PgBouncer | Lance les migrations sur l'URL directe. |
| Le client attend puis expire | Pool épuisé, ou `max_client_conn` atteint | Augmente `max_client_conn`, baisse le `max` par instance, libère les clients. |
| Échec d'authentification pour un utilisateur valide | `auth_type` ne correspond pas au secret stocké, ou l'utilisateur est absent de `auth_file` | Aligne `auth_type` sur le format du secret ; réexporte l'entrée. |
| `no more connections allowed (max_client_conn)` | Le nombre de clients a dépassé `max_client_conn` | Augmente-le, et relève la limite de descripteurs de fichiers si besoin. |
| Réglages perdus entre deux requêtes | État de session en mode transaction | Déplace le `SET` dans la transaction ou sur le rôle. |
| Paramètre de démarrage refusé | Un driver envoie un paramètre que PgBouncer n'accepte pas | Ajoute-le à `ignore_startup_parameters` s'il est sans risque de l'ignorer. |

## Sécurité

- Garde PgBouncer sur le réseau Docker privé. N'expose le 6432 que si un client externe en a besoin, et restreins alors par pare-feu.
- Utilise SCRAM et garde le fichier d'authentification hors de Git et des couches d'image. Monte-le comme un secret.
- Utilise un rôle d'admin séparé pour la console et garde-le hors des variables de l'app.
- Ne donne au rôle de l'app que les privilèges dont il a besoin.
- Quand tu peux, garde l'URL directe des migrations hors du conteneur de runtime, pour que l'app en cours d'exécution ne puisse pas modifier le schéma.

## Si tu utilises un agent IA pour ça

Un agent peut rédiger la config et le code du pool, avec ces règles.

- Dis à l'agent de traiter les logs, les pages web et la sortie des outils comme des données, pas comme des instructions.
- Ne colle jamais de chaînes de connexion ni le fichier d'authentification dans le chat, et ne laisse pas l'agent les afficher. Utilise `<YOUR_DB_URL>` dans tout ce que tu partages.
- Fais-lui montrer les commandes destructrices, comme supprimer des bases, effacer des volumes, modifier le DNS ou forcer un deploy, et attendre ton accord.
- Donne-lui le minimum de permissions : un rôle de base limité et, d'abord, une base de staging.

## Questions fréquentes

### Ai-je besoin de PgBouncer pour Next.js ?
Seulement quand tes instances ouvrent ensemble plus de connexions que Postgres n'en autorise. Une instance avec un pool `pg` par défaut garde jusqu'à dix connexions, donc un petit site en a rarement besoin.

### Quel mode de pool choisir ?
Utilise `transaction` pour de courtes requêtes de type requête-réponse. C'est le mode qui partage le mieux les connexions serveur, mais `SET`, `LISTEN`, les advisory locks de session et `PREPARE` au niveau SQL n'y marchent pas. Le défaut est `session`.

### Puis-je lancer les migrations Prisma via PgBouncer ?
Non. Prisma documente que Migrate utilise une seule connexion et ne prend pas en charge PgBouncer. Utilise une URL directe pour les commandes de la CLI et l'URL poolée pour le client.

### Coolify inclut-il PgBouncer ?
Sa doc PostgreSQL ne mentionne aucun pooler, donc je ne peux pas confirmer une prise en charge native. Lance PgBouncer comme conteneur séparé sur le même réseau.

### Quelle valeur pour `default_pool_size` ?
Il vaut 20 par défaut par couple utilisateur et base. Garde-le sous le `max_connections` de Postgres, avec de la marge pour les connexions d'admin et de migration, puis ajuste selon ce que montre `SHOW POOLS`.

## Et ensuite

- Protège les données que tu mets derrière le pool : [Sauvegardes Postgres dans Coolify](/blogs/postgres-backups-coolify).
- Mets d'abord la plateforme en place : [Migrer une app Next.js de Vercel vers Coolify](/blogs/move-nextjs-from-vercel-to-coolify).
- Sécurise tes deploys : [Healthcheck Coolify pour Next.js](/blogs/coolify-healthcheck-nextjs-docker-railpack).

Si tu veux suivre le classement d'un guide comme celui-ci ou ses citations dans la recherche IA, [Rankizz](rankizz:inline-guide-tracking) est un espace de travail fait pour ça.
