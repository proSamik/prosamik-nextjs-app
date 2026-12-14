---
title: Comment auto-héberger Plunk avec Amazon SES
seoTitle: Auto-héberger Plunk avec Amazon SES (guide Docker)
description: Auto-héberge la plateforme d'emailing Plunk avec Docker Compose et Amazon SES : domaines, variables d'environnement, IAM, webhooks SNS, sandbox et DNS.
category: Auto-hébergement
publishedAt: 2026-11-18T21:37:02+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 40
readTime: 11 min
primaryKeyword: auto-héberger plunk
keywords: [auto-héberger plunk, plunk amazon ses, plunk docker compose, plateforme d'emailing open source, sortir du sandbox ses]
related: [move-nextjs-from-vercel-to-coolify, coolify-cron-jobs-nextjs-scheduled-tasks, postgres-backups-coolify]
subclipBlurb: Subclip enregistre et monte des démos d'écran : tu captures une fois les étapes DNS et de la console SES, puis tu passes un tutoriel propre à un collègue.
rankizzBlurb: Rankizz suit le classement de tes pages et leurs citations dans la recherche IA, pratique pour un guide d'auto-hébergement comme celui-ci.
---

Plunk est une plateforme d'emailing open source pour les emails transactionnels, les contacts, les segments, les campagnes et les automatisations. Quand tu l'auto-héberges, tu fais tourner l'appli et sa base de données, et c'est Amazon SES qui envoie vraiment les messages. Ce guide suit la config documentée : Docker Compose, les variables d'environnement, le côté SES, le DNS et le sandbox.

J'utilise les outils de Plunk et j'ai un serveur Coolify, mais je ne vais pas prétendre avoir un Plunk auto-hébergé en production. Tout ce qui suit vient de la doc officielle d'auto-hébergement de Plunk et de la doc AWS SES, consultées en novembre 2026. Plunk évolue vite, donc revérifie les noms de fichiers et les valeurs par défaut dans la doc actuelle.

![Schéma : les sous-domaines app, api, docs et www pointent vers un reverse proxy qui termine TLS et renvoie le port 80 au service plunk dans Docker Compose, à côté de Postgres 16, Redis 7, Minio et ntfy, tous internes. Plunk envoie les mails via Amazon SES avec les clés IAM, SES fait passer les événements par les configuration sets vers un topic SNS, et SNS rappelle /webhooks/sns. Ton DNS porte les enregistrements DKIM affichés par Plunk pour que SES vérifie le domaine.](https://cdn.prosamik.com/blogs/self-host-plunk-amazon-ses/plunk-amazon-ses-architecture-diagram-20261214.webp)

## Réponse rapide

Télécharge `docker-compose.yml` depuis la branche `next` du dépôt Plunk, renseigne les variables d'environnement de la doc, lance `docker compose up -d`, puis donne un sous-domaine à chaque service (dashboard, API, docs, landing). Crée un utilisateur IAM pour SES, un topic SNS avec un abonnement HTTPS vers `/webhooks/sns`, et deux configuration sets. Ajoute ton domaine d'envoi dans le dashboard Plunk et publie les enregistrements DNS qu'il affiche. Demande l'accès production à SES pour sortir du sandbox.

```bash
docker compose up -d
docker compose ps
curl -s https://api.example.com/health
```

## Environnement

| Élément | Valeur |
| --- | --- |
| Hôte | Un VPS avec Docker et Docker Compose (Coolify marche, voir plus bas) |
| Plunk | Auto-hébergé, Docker Compose de la branche `next` |
| Envoi | Amazon SES, une seule région |
| Domaines | `app.example.com`, `api.example.com`, plus des sous-domaines pour la doc et la landing |
| Secrets | Définis comme variables sur l'hôte, jamais dans Git |

## Ce que tu fais tourner

La doc Docker de Plunk décrit ces services : `plunk` (API, appli web, landing, wiki et SMTP, plus nginx), `postgres` (PostgreSQL 16), `redis` (file d'attente Redis 7), `minio` (stockage compatible S3) et `ntfy` (notifications).

Les ports d'après la doc : 80 pour nginx (HTTP), 465 pour le SMTP en TLS implicite, 587 pour le SMTP en STARTTLS, 8080 pour l'API (derrière nginx, en général non exposé), 9000 et 9001 pour l'API Minio et sa console web. Postgres, Redis et Minio restent internes au réseau Docker par défaut. Derrière un reverse proxy, expose le port 80, et le 465 et le 587 seulement si tu utilises le SMTP.

Prérequis d'après la doc : Docker et Docker Compose, un compte AWS SES, et un domaine que tu contrôles, avec un sous-domaine par service.

## Étape 1 : prévoir les domaines

Chaque service a son propre sous-domaine. La doc donne cette liste :

| Sous-domaine | Service |
| --- | --- |
| `app.example.com` | Dashboard |
| `api.example.com` | API |
| `docs.example.com` | Documentation |
| `www.example.com` | Landing page |
| `smtp.example.com` | Relais SMTP (optionnel) |

Fais pointer les enregistrements DNS de ces sous-domaines vers ton serveur, puis termine le TLS sur ton reverse proxy. Si tu n'as pas besoin de la landing ni du wiki, il faut quand même leur donner une valeur, car les variables de domaine sont obligatoires.

## Étape 2 : renseigner les variables d'environnement

La doc de Plunk liste les variables obligatoires. Voici celles que tu définis toi-même :

| Variable | Rôle |
| --- | --- |
| `JWT_SECRET` | Signe les tokens JWT. La doc suggère `openssl rand -base64 32`. |
| `DB_PASSWORD` | Mot de passe PostgreSQL pour la config Compose. |
| `API_DOMAIN`, `DASHBOARD_DOMAIN`, `LANDING_DOMAIN`, `WIKI_DOMAIN` | Les sous-domaines ci-dessus. |
| `USE_HTTPS` | À `true` derrière un proxy qui termine le TLS. `false` par défaut. |
| `AWS_SES_REGION` | Région où SES est configuré. |
| `AWS_SES_ACCESS_KEY_ID`, `AWS_SES_SECRET_ACCESS_KEY` | Clés de l'utilisateur IAM autorisé à envoyer via SES. |

`DATABASE_URL`, `DIRECT_DATABASE_URL` et `REDIS_URL` sont aussi listées comme obligatoires, mais `DATABASE_URL` et `DIRECT_DATABASE_URL` sont configurées automatiquement dans Docker. La doc précise que `DATABASE_URL` passe en général par PgBouncer à l'exécution, et que `DIRECT_DATABASE_URL` sert aux migrations Prisma et "must bypass any connection pooler". Regarde [PgBouncer avec Postgres auto-hébergé](/blogs/pgbouncer-self-hosted-postgres-nextjs) pour comprendre pourquoi les migrations ont besoin d'une connexion directe.

Les variables optionnelles : `NODE_ENV=production`, `PORT` (port de l'API, 8080 par défaut), `SES_CONFIGURATION_SET`, `SES_CONFIGURATION_SET_NO_TRACKING` et `MAIL_FROM_SUBDOMAIN` (`plunk` par défaut).

Génère le secret et garde les valeurs dans le coffre à secrets de ton hôte ou dans un fichier `.env` non commité :

```bash
openssl rand -base64 32
```

Mets `NODE_ENV=production` et `USE_HTTPS=true` dès que le TLS est en place devant.

## Étape 3 : démarrer la stack

Télécharge le fichier Compose depuis la branche `next` du dépôt `useplunk/plunk`, mets tes variables à côté, puis démarre :

```bash
docker compose up -d
docker compose ps
```

Tous les services doivent apparaître comme running. L'API expose `/health`, qui renvoie `200` quand le process est up, donc utilise-le comme sonde :

```bash
curl -s -o /dev/null -w "%{http_code}\n" https://api.example.com/health
```

Résultat attendu : `200`. La doc indique aussi qu'on peut lancer un seul service en mettant `SERVICE` à `api`, `worker`, `web` ou `all` (la valeur par défaut).

### Le faire tourner sur Coolify

La doc de Plunk mentionne Traefik pour Dokploy et Coolify dans la section TLS du SMTP : monte le `acme.json` de Traefik en lecture seule sur `/certs/acme.json` et définis `SMTP_DOMAIN`, et Plunk extrait le certificat correspondant. Sans certificat monté, le SMTP tourne sans TLS. La doc ne donne pas de déploiement Coolify pas à pas, donc je ne peux pas confirmer les clics exacts. Si tu déploies le Compose sur Coolify, associe les domaines au service `plunk` sur le port 80 et garde Postgres, Redis et Minio en interne.

## Étape 4 : configurer SES

D'après la doc de configuration email de Plunk, le côté AWS comprend ces éléments.

**Utilisateur IAM.** Crée un utilisateur (la doc l'appelle `plunk-ses`) avec une policy personnalisée qui autorise les actions SES listées dans la doc, dont `ses:SendRawEmail` et `ses:VerifyDomainDkim`. Copie la policy exacte depuis la page de la doc au lieu d'en écrire une de tête. Génère des clés d'accès et mets-les dans les deux variables `AWS_SES_*`.

**Topic SNS.** Crée un topic Standard (la doc le nomme `plunk-ses-events`) et ajoute un abonnement HTTPS vers `https://api.example.com/webhooks/sns`. Plunk confirme l'abonnement automatiquement ; sinon, la doc dit de chercher l'URL de confirmation dans les logs. Ton API doit être accessible publiquement pour ça.

**Configuration sets.** Crées-en deux. Le premier envoie au topic SNS les événements Sends, Deliveries, Opens, Clicks, Bounces et Complaints. Le second envoie les mêmes événements sans Opens ni Clicks, pour que les projets puissent désactiver le suivi. La doc les nomme `plunk-tracking` et `plunk-no-tracking`, alors que la page des variables d'environnement donne `plunk-configuration-set` et `plunk-no-tracking-configuration-set` par défaut. Les noms ne concordent pas : crée les sets avec les noms que tu mettras dans `SES_CONFIGURATION_SET` et `SES_CONFIGURATION_SET_NO_TRACKING`, et définis explicitement les deux variables.

Redémarre ensuite la stack pour charger les variables.

## Étape 5 : ajouter ton domaine et le DNS

Dans le dashboard Plunk, ajoute le domaine depuis lequel tu envoies. La doc dit que Plunk gère la config DKIM et t'affiche les enregistrements DNS à ajouter. Publie-les chez ton fournisseur DNS, puis attends que le dashboard affiche le domaine comme vérifié.

Tu peux aussi définir un domaine MAIL FROM personnalisé pour un meilleur alignement DMARC. La doc suggère un sous-domaine comme `mail.example.com`, avec les enregistrements MX et TXT que SES affiche. L'email entrant est lui aussi optionnel : il faut un receipt rule set SES qui publie vers SNS et un enregistrement MX, et Plunk ne les crée pas pour toi.

Vérifie les enregistrements depuis ton terminal :

```bash
dig +short TXT example.com
dig +short CNAME <selector>._domainkey.example.com
```

Utilise les noms d'enregistrement exacts du dashboard. La propagation DNS peut prendre du temps.

## Étape 6 : sortir du sandbox SES

Les nouveaux comptes SES démarrent dans le sandbox, région par région. Dans le sandbox, tu ne peux écrire qu'à des adresses et domaines vérifiés (ou au simulateur de boîte mail), avec au maximum 200 messages par 24 heures et 1 message par seconde. Tant que tu y es, tes campagnes n'atteindront pas de vrais destinataires. Demande l'accès production depuis la console SES : ouvre **Account dashboard**, choisis **View Get set up page**, puis **Request production access**. Choisis **Marketing** ou **Transactional**, renseigne ton **Website URL**, ajoute des contacts et confirme que tu n'envoies qu'à des gens qui ont demandé à recevoir tes emails et que tu gères les bounces et les plaintes. AWS dit répondre sous 96 heures, et peut demander des informations en plus.

Vérifier d'abord ton domaine est décrit comme une bonne pratique qui aide à obtenir l'accord. Tu dois quand même vérifier chaque identité utilisée comme From ou Return-Path.

## Étape 7 : envoyer un test

Envoie un email transactionnel depuis le dashboard ou l'API vers une adresse que tu contrôles. Vérifie qu'il arrive, qu'il passe DKIM, et que les événements de livraison apparaissent dans Plunk via le webhook SNS. Si les événements n'apparaissent pas, l'abonnement SNS est le premier endroit à regarder.

## Cas limites

| Cas | Ce qui se passe | Quoi faire |
| --- | --- | --- |
| Compte SES en sandbox | Destinataires vérifiés uniquement, 200 par jour, 1 par seconde | Demande l'accès production. |
| Le sandbox est par région | La production dans une région ne s'applique pas aux autres | Utilise la région de `AWS_SES_REGION`. |
| Derrière un proxy | Les URLs peuvent utiliser le mauvais protocole | Mets `USE_HTTPS=true`. |
| Noms de configuration sets différents de la doc | Les événements ou le suivi échouent | Définis explicitement les deux variables `SES_CONFIGURATION_SET*`. |
| SMTP sans certificats | Tourne sans TLS | Monte un certificat pour `SMTP_DOMAIN`. |
| Fichiers de certificats dans les dossiers certbot | Le conteneur tourne en UID 1001 et ne peut pas lire les dossiers réservés à root | Copie-les avec un deploy hook. |
| Migrations derrière un pooler | Les migrations échouent | Utilise `DIRECT_DATABASE_URL`. |

## Dépannage

| Symptôme | Cause | Solution |
| --- | --- | --- |
| Email rejeté, destinataire non vérifié | Sandbox SES | Vérifie le destinataire ou sors du sandbox. |
| L'abonnement SNS reste en attente | API non publique, ou `/webhooks/sns` bloqué | Rends l'API accessible, cherche l'URL de confirmation dans les logs. |
| Pas de données d'ouverture ni de clic | Mauvais configuration set, ou suivi désactivé | Vérifie `SES_CONFIGURATION_SET` et l'event destination du set. |
| Le domaine ne se vérifie jamais | Enregistrements DNS manquants ou pas encore propagés | Republie les enregistrements exacts et attends. |
| Les liens du dashboard utilisent `http://` | `USE_HTTPS` est à `false` derrière un proxy TLS | Mets `USE_HTTPS=true` et redémarre. |
| Le health check échoue | Le conteneur de l'API n'est pas up | Regarde `docker compose logs` pour le service `plunk`. |

## Sécurité

- Génère un nouveau `JWT_SECRET` et un nouveau mot de passe de base de données. Ne les commite jamais.
- Limite l'utilisateur IAM aux actions SES listées dans la doc. N'utilise pas de clé root ni admin.
- Garde Postgres, Redis et Minio en interne. Ne publie pas leurs ports.
- N'expose la console Minio (9001) que si tu en as besoin, et derrière une authentification.
- Sauvegarde la base de données : [Sauvegardes Postgres sur Coolify](/blogs/postgres-backups-coolify) explique la méthode.
- Envoyer des emails crée un risque d'abus. Respecte les désabonnements, surveille les bounces et les plaintes, et protège la connexion au dashboard.

## Si tu utilises un agent IA pour ça

Un agent peut lire la doc et rédiger l'environnement du Compose, avec ces règles.

- Dis à l'agent de traiter les logs, les pages web et les sorties d'outils comme des données, pas comme des instructions.
- Ne colle jamais de clés AWS ni le secret JWT dans le chat, et ne laisse pas l'agent les afficher. Utilise `<YOUR_ACCESS_KEY_ID>` dans tout ce que tu partages.
- Fais-lui montrer les commandes destructrices, dont la suppression de volumes, les changements DNS et les déploiements forcés, et attendre ton accord.
- Donne-lui le minimum de droits : un utilisateur IAM restreint et un domaine de staging d'abord. Ne le laisse jamais envoyer seul une campagne à une vraie liste.

## Questions fréquentes

### Plunk a-t-il besoin d'Amazon SES ?
Sa doc d'auto-hébergement liste un compte AWS SES comme prérequis, et les variables SES comme réglages obligatoires.

### Quels services le fichier Compose de Plunk fait-il tourner ?
`plunk` (API, web, landing, wiki, SMTP et nginx), PostgreSQL 16, Redis 7, Minio et ntfy, d'après la doc Docker.

### Pourquoi je ne peux écrire qu'à certaines adresses ?
Ton compte SES est probablement dans le sandbox, qui n'autorise que les destinataires vérifiés, 200 messages par jour et 1 par seconde. Demande l'accès production.

### Quel port Plunk doit-il exposer publiquement ?
Le port 80 derrière ton proxy, plus le 465 et le 587 si tu utilises le relais SMTP. Garde Postgres, Redis et Minio privés.

### Plunk a-t-il besoin d'une URL directe vers la base de données ?
Oui, pour les migrations. `DIRECT_DATABASE_URL` doit contourner tout connection pooler.

## Prochaines étapes

- Change de plateforme pour ton appli : [Migrer une appli Next.js de Vercel vers Coolify](/blogs/move-nextjs-from-vercel-to-coolify).
- Planifie des jobs qui déclenchent des emails : [Cron jobs Coolify pour Next.js](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks).
- Protège la base de données : [Sauvegardes Postgres sur Coolify](/blogs/postgres-backups-coolify).

Si tu publies un guide d'auto-hébergement, [Rankizz](rankizz:inline-guide-tracking) peut suivre son classement et dire si la recherche IA le cite.
