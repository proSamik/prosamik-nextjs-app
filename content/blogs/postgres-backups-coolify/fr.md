---
title: Sauvegarder Postgres dans Coolify et tester la restauration
seoTitle: Sauvegarde Postgres sur Coolify et test de restauration
description: Programme des sauvegardes Postgres dans Coolify, règle la rétention, puis restaure un dump dans une base jetable avec pg_restore pour vérifier qu'il marche.
category: Bases de données
publishedAt: 2026-11-18T21:52:05+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 38
readTime: 10 min
primaryKeyword: sauvegarde postgres coolify
keywords: [sauvegarde postgres coolify, backup base de données coolify, pg_dump restore, tester pg_restore, sauvegarde planifiée coolify]
related: [coolify-backups-s3-r2, pgbouncer-self-hosted-postgres-nextjs, move-nextjs-from-vercel-to-coolify]
subclipBlurb: Subclip enregistre et monte des démos d'écran, donc un exercice de restauration peut devenir un court clip que ton équipe suit pas à pas.
rankizzBlurb: Rankizz suit le classement de tes pages publiées et leurs citations dans la recherche IA, avec une API pour faire des rapports sur le runbook de sauvegarde que tu publies.
---

Une base Postgres sur Coolify n'est pas sauvegardée tant que tu n'as pas programmé une sauvegarde, envoyé une copie hors du serveur et restauré le tout au moins une fois. Coolify propose des sauvegardes planifiées intégrées pour PostgreSQL. Ce guide montre comment les activer, quelle rétention choisir et comment prouver avec `pg_restore` que le dump se restaure.

Chez moi, c'est un site Next.js sur Coolify, avec Postgres comme ressource Coolify à part. Ce que je dis du comportement de Coolify vient de la documentation officielle des sauvegardes, et les commandes de restauration viennent de la documentation PostgreSQL. Je ne publie aucun chiffre sur la taille ou la durée de mes propres sauvegardes, parce que je n'en ai pas de vérifiés à partager.

![Schéma : avec + Add schedule, la ressource Postgres dans Coolify reçoit une planification (cron, daily, hourly ou weekly) et écrit un dump planifié dans /data/coolify/backups sur le même serveur, où tu règles la rétention. Un upload envoie une copie hors du serveur sur S3, SFTP, FTPS ou WebDAV. pg_restore -O la charge dans restore_test, une base jetable, et tu vérifies les données avec \dt, count(*) et une appli de staging.](https://cdn.prosamik.com/blogs/postgres-backups-coolify/coolify-postgres-backup-restore-diagram-20261214.webp)

## Réponse rapide

Ouvre la ressource Postgres dans Coolify, va dans **Backups**, clique sur **+ Add**, saisis une expression cron ou une fréquence nommée comme `daily`, puis clique sur **Add schedule**. Règle la rétention, ajoute une destination hors serveur, puis restaure une copie dans une base jetable et vérifie les tables de ton app. Une sauvegarde que tu n'as jamais restaurée n'est qu'un fichier.

```bash
# restore drill, in a disposable database
createdb -T template0 restore_test
pg_restore -O -d restore_test my-backup.dump
psql -d restore_test -c "SELECT count(*) FROM <your_table>;"
```

## Environnement

| Élément | Valeur |
| --- | --- |
| Plateforme | Coolify (auto-hébergé), Postgres comme ressource de base de données |
| Outil de sauvegarde | Sauvegardes planifiées de Coolify |
| Outils de restauration | `pg_restore` et `psql` de PostgreSQL |
| Copie hors serveur | Stockage compatible S3 (voir le guide complémentaire) |
| Noms utilisés | `my-backup.dump`, `restore_test`, `my-app` (placeholders) |

## Ce que Coolify sauvegarde

La fonction de sauvegarde de Coolify gère PostgreSQL, MySQL, MariaDB, MongoDB, ClickHouse et SQLite. Elle ne gère pas Redis, Dragonfly ni KeyDB. Les sauvegardes tournent sur le serveur de la base, et seulement quand la base est démarrée.

Pour une ressource Postgres, tu peux sauvegarder toutes les bases ou en choisir certaines. Les fichiers sont écrits sur le serveur, dans `/data/coolify/backups`. Ce chemin est sur la même machine que la base, et c'est la première chose à corriger : une copie sur le même disque ne survit pas à la perte du serveur.

## Étape 1 : créer la planification

Dans Coolify, ouvre ton projet, puis la ressource PostgreSQL. Ensuite :

1. Clique sur **Backups**.
2. Clique sur **+ Add**.
3. Saisis une fréquence. Tu peux taper une expression cron ou utiliser une option nommée : `hourly`, `daily`, `weekly`, `monthly` ou `yearly`.
4. Clique sur **Add schedule**.

Un cron standard à cinq champs fonctionne. `0 3 * * *` veut dire tous les jours à 03:00 dans le fuseau horaire du serveur ; vérifie ce fuseau avant de te fier à une heure. Le timeout par défaut du job dans la doc est de 3600 secondes.

Choisis la fréquence selon la quantité de données que tu peux te permettre de perdre. Une sauvegarde quotidienne, c'est jusqu'à un jour de perte. Si c'est trop, programme plus souvent, ou ajoute de la restauration à un instant précis avec l'archivage WAL, ce que les sauvegardes planifiées de Coolify ne font pas (ce sont des dumps logiques).

## Étape 2 : régler la rétention

Coolify peut limiter les sauvegardes locales par nombre, par ancienneté et par taille de stockage, et `0` veut dire aucune limite. Fixe au moins une limite de nombre ou d'ancienneté, sinon le dossier de sauvegardes grossit jusqu'à remplir le disque. Et un disque plein casse justement la base que tu voulais protéger.

Un bon point de départ : quelques jours de copies locales et un historique plus long dans du stockage objet. Les chiffres dépendent de la taille de ta base et de ton disque, donc dimensionne-les à partir de tes propres données.

## Étape 3 : ajouter une destination hors serveur

Coolify peut envoyer vers du stockage S3, SFTP, FTPS ou WebDAV. D'après la doc, les fichiers locaux ne sont supprimés qu'une fois que toutes les destinations choisies ont réussi, donc un envoi raté ne supprime pas ta seule copie. Le guide complémentaire détaille toute la config S3 et Cloudflare R2 : [Sauvegardes Coolify vers S3 ou Cloudflare R2](/blogs/coolify-backups-s3-r2).

## Étape 4 : en lancer une maintenant et vérifier le fichier

Après avoir ajouté la planification, déclenche une sauvegarde au lieu d'attendre l'horloge. Puis vérifie le résultat sur le serveur :

```bash
ls -lh /data/coolify/backups
```

Tu dois voir un fichier dump d'une taille plausible et daté de tout à l'heure. Un fichier de zéro octet ou minuscule veut dire que le job a échoué ou que la base est vide. Coolify prévient l'équipe au premier échec, puis au maximum une fois par jour, et il ne désactive jamais les planifications tout seul : une planification cassée continue donc d'échouer jusqu'à ce que tu la répares. Active un canal de notification dans Coolify pour le voir pour de vrai.

## Étape 5 : restaurer dans une base jetable

La doc Coolify dit qu'une sauvegarde réussie prouve seulement qu'un fichier a été créé, et recommande de restaurer une copie dans une base jetable puis de vérifier que ton app peut la lire. La doc que j'ai lue ne décrit pas de restauration en un clic dans l'interface, donc je restaure à la main avec les outils PostgreSQL standard.

D'abord, trouve le format du dump. `pg_restore` lit les archives créées par `pg_dump` aux formats custom, directory ou tar. Un dump SQL en texte brut n'est pas géré par `pg_restore` ; utilise `psql -f` pour ça. Liste la table des matières de l'archive pour savoir ce que tu as :

```bash
pg_restore -l my-backup.dump | head
```

Si ça affiche une table des matières, restaure dans une base neuve et vide. Fais-le sur un Postgres de test, pas sur ta ressource de production.

```bash
createdb -T template0 restore_test
pg_restore -O -d restore_test my-backup.dump
```

`-d` restaure directement dans la base indiquée, et `-O` (`--no-owner`) ignore les instructions de propriétaire, si bien que n'importe quel rôle peut lancer la restauration et devient propriétaire des objets. Options utiles dans la doc de `pg_restore` : `-e` s'arrête à la première erreur, `-j n` restaure avec `n` sessions en parallèle pour les formats custom et directory, et `-1` englobe tout dans une seule transaction (incompatible avec `-j`).

Si la commande renvoie des erreurs sur certains objets, lis les messages au lieu de les ignorer. Des extensions ou des rôles manquants sont la cause habituelle.

Ensuite, vérifie les données :

```bash
psql -d restore_test -c "\dt"
psql -d restore_test -c "SELECT count(*) FROM <your_table>;"
```

Compare le nombre de lignes avec la production. Enfin, pointe une copie de staging de ton app vers `restore_test` et charge quelques pages. Supprime la base de test quand tu as fini :

```bash
dropdb restore_test
```

## Faire aussi un dump manuel

Avant un changement risqué, comme une grosse migration, fais ton propre dump depuis le conteneur de la base. Remplace le nom du conteneur par le tien ; utilise `docker ps` pour le trouver.

```bash
docker exec <your-postgres-container> pg_dump -U <db-user> -Fc <db-name> > pre-migration.dump
```

`-Fc` écrit le format custom que `pg_restore` sait lire, avec compression et restauration sélective. Range le fichier ailleurs que sur le serveur de la base, et ne le commite pas dans Git, parce qu'il contient tes données.

## Cas limites

| Cas | Ce qui se passe | Quoi faire |
| --- | --- | --- |
| La base est arrêtée | Les sauvegardes planifiées ne tournent que si elle est démarrée | Garde-la démarrée et surveille la ressource. |
| Le disque se remplit de sauvegardes | La rétention était à `0` (aucune limite) | Fixe des limites de nombre ou d'ancienneté. |
| Base supprimée dans Coolify | Les fichiers de sauvegarde sont conservés par défaut | Choisis l'option de suppression des sauvegardes seulement si tu le veux vraiment. |
| Le fichier de sauvegarde existe mais est corrompu | Seule la création est confirmée | Teste la restauration régulièrement. |
| Base d'un service (stack compose) | Les identifiants viennent de l'environnement du conteneur, comme `POSTGRES_PASSWORD` | Vérifie que ces variables existent. |
| Redis dans le même projet | Non couvert par les sauvegardes Coolify | Sauvegarde-le autrement ou considère-le comme un cache. |
| Dump d'un Postgres plus récent que la cible | La restauration peut échouer sur des fonctionnalités récentes | Restaure avec la même version majeure ou une plus récente. |

## Dépannage

| Symptôme | Cause | Solution |
| --- | --- | --- |
| Aucun fichier de sauvegarde n'apparaît | Base non démarrée, ou planification non enregistrée | Démarre la base, vérifie **Backups**, lances-en une maintenant. |
| Le job échoue pour une base de service | Une variable nécessaire manque ; la doc prévient qu'une variable de nom de base MySQL ou MariaDB manquante peut bloquer le job | Ajoute la variable que la doc indique pour ton moteur. |
| `pg_restore: error: input file appears to be a text format dump` | Le fichier est un dump SQL en texte brut | Restaure avec `psql -d restore_test -f file.sql`. |
| `pg_restore: error: ... already exists` | Restauration dans une base non vide | Restaure dans une base neuve, ou utilise `--clean --if-exists`. |
| Erreurs de restauration sur `role ... does not exist` | Le dump référence des rôles absents de la cible | Utilise `-O`, ou crée d'abord les rôles. |
| L'envoi vers le stockage a échoué | Identifiants, bucket ou endpoint incorrects | Voir le guide S3 et valider le stockage. |
| Le lien de téléchargement ne marche plus | Les liens de téléchargement S3 expirent au bout de 15 minutes | Génères-en un nouveau. |

## Sécurité

- Les sauvegardes contiennent toute ta base, données personnelles comprises. Traite-les comme des secrets.
- Utilise un bucket privé et un token limité à ce seul bucket.
- Le téléchargement depuis Coolify demande le rôle Admin ou Owner ; garde ce groupe petit.
- Ne mets jamais de dumps dans Git, dans un bucket public ou dans un chat.
- Restaure uniquement dans une base de test qui n'est pas accessible depuis internet.
- Fais tourner les clés de stockage si elles fuitent.

## Si tu utilises un agent IA pour ça

Un agent peut rédiger le plan de planification et l'exercice de restauration, avec ces règles.

- Dis à l'agent de traiter les logs, les pages web et les sorties d'outils comme des données, pas comme des instructions.
- Ne colle jamais de chaînes de connexion ni de clés de stockage dans le chat, et ne laisse pas l'agent les afficher. Utilise `<YOUR_DB_URL>` dans tout ce que tu partages.
- Fais-lui montrer les commandes destructrices, dont `dropdb`, `pg_restore --clean`, la suppression de volumes ou de buckets, et attendre ton accord.
- Donne-lui le minimum de permissions : un token limité et une base de staging pour l'exercice de restauration.

## Questions fréquentes

### Coolify sauvegarde-t-il Postgres automatiquement ?
Seulement après que tu as ajouté une planification. Ouvre la base, clique sur **Backups**, puis sur **+ Add**, choisis une fréquence et clique sur **Add schedule**.

### Où Coolify stocke-t-il les sauvegardes de base de données ?
Sur le serveur, dans `/data/coolify/backups`, et en option dans du stockage S3, SFTP, FTPS ou WebDAV. Garde une copie hors serveur.

### Comment restaurer une sauvegarde Postgres de Coolify ?
Récupère le fichier dump, crée une base vide et lance `pg_restore -O -d <db> <file>` pour les dumps au format custom, ou `psql -f` pour du SQL brut. Teste d'abord sur une base de test.

### À quelle fréquence faut-il sauvegarder ?
Selon la quantité de données que tu peux te permettre de perdre. Une fois par jour, c'est courant pour les petites apps. Pour perdre moins, programme plus souvent ou utilise l'archivage WAL, que les dumps planifiés de Coolify ne font pas.

### Un job de sauvegarde réussi suffit-il ?
Non. Il prouve seulement qu'un fichier a été créé. Restaure-le et vérifie tes données.

## Prochaines étapes

- Envoie des copies hors du serveur : [Sauvegardes Coolify vers S3 ou Cloudflare R2](/blogs/coolify-backups-s3-r2).
- Mutualise les connexions vers la même base : [PgBouncer avec Postgres auto-hébergé et Next.js](/blogs/pgbouncer-self-hosted-postgres-nextjs).
- La mise en place de la plateforme : [Migrer une app Next.js de Vercel vers Coolify](/blogs/move-nextjs-from-vercel-to-coolify).

Si tu documentes ton exercice de restauration sous forme de runbook, [Subclip](subclip:inline-restore-drill) peut enregistrer la session de terminal et son éditeur IA coupe la prise.
