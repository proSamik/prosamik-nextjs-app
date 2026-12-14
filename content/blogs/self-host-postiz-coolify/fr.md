---
title: Comment auto-héberger Postiz sur Coolify (planificateur de réseaux sociaux)
seoTitle: Auto-héberger Postiz sur Coolify (planificateur social)
description: Auto-héberge Postiz avec Docker Compose ou Coolify : variables d'environnement, ports, Temporal, inscriptions, stockage, mises à jour et checklist.
category: Auto-hébergement
publishedAt: 2026-11-18T21:36:55+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 42
readTime: 9 min
primaryKeyword: auto-héberger postiz
keywords: [auto-héberger postiz, postiz coolify, postiz docker compose, planificateur de réseaux sociaux auto-hébergé, variables d'environnement postiz]
related: [host-nextjs-on-vps-with-coolify, coolify-projects-environments-nextjs, self-host-plunk-amazon-ses, postgres-backups-coolify]
subclipBlurb: Subclip monte tes enregistrements d'écran, pratique si tu veux publier une courte démo des posts que tu planifies avec Postiz.
rankizzBlurb: Rankizz suit le classement de tes pages et leurs citations dans la recherche IA, ce qui complète les posts sociaux que tu planifies pour les promouvoir.
---

Postiz est un outil open source pour planifier tes publications sur les réseaux sociaux. Tu peux le faire tourner sur ton propre serveur : ta file de posts et tes comptes connectés restent alors sur une infrastructure que tu contrôles. Ce guide couvre l'installation documentée avec Docker Compose et la façon dont elle s'adapte à Coolify.

Je n'ai pas déployé Postiz pour cet article. Tout ce que je dis sur Postiz vient de sa documentation officielle, et je précise où la doc s'arrête.

![Schéma : un navigateur accède à Postiz sur Coolify, déployé comme service en un clic ou avec Docker Compose depuis postiz-docker-compose. Postiz a un frontend sur le port 4007 et un backend, reliés par BACKEND_INTERNAL_URL, et s'appuie sur PostgreSQL, Redis et Temporal, dont l'UI tourne sur le port 8080. Les uploads vont sur un volume local persistant ou dans Cloudflare R2, et une fois ton compte créé, tu passes DISABLE_REGISTRATION=true.](https://cdn.prosamik.com/blogs/self-host-postiz-coolify/postiz-coolify-services-diagram-20261214.webp)

## Réponse rapide

La doc de Postiz l'installe avec le dépôt `postiz-docker-compose` : tu le clones, tu renseignes tes variables, tu lances `docker compose up`, puis tu ouvres le frontend sur le port 4007 et l'interface de Temporal sur le port 8080. Six variables sont validées au démarrage : `DATABASE_URL`, `REDIS_URL`, `JWT_SECRET`, `FRONTEND_URL`, `NEXT_PUBLIC_BACKEND_URL` et `BACKEND_INTERNAL_URL`. Une fois ton compte créé, mets `DISABLE_REGISTRATION=true`.

```bash
git clone https://github.com/gitroomhq/postiz-docker-compose
cd postiz-docker-compose
# set variables in docker-compose.yml or a postiz.env file, then:
docker compose up
```

## Environnement

| Élément | Valeur |
| --- | --- |
| Méthode d'installation | dépôt `postiz-docker-compose` |
| Taille testée d'après la doc | VM Ubuntu 24.04, 2 Go de RAM, 2 vCPU |
| Port du frontend | `4007` |
| Port de l'interface Temporal | `8080` |
| Services associés | PostgreSQL, Redis, Temporal (définis dans le fichier compose du dépôt) |
| Vérifié sur | référence d'installation et de configuration de docs.postiz.com |

La doc ne liste pas les services du fichier compose. Elle te renvoie vers le fichier du dépôt, et te conseille de le récupérer là-bas plutôt que de copier une ancienne version, parce que les services et les variables changent d'une version à l'autre.

## Étape 1 : récupérer le projet compose

```bash
git clone https://github.com/gitroomhq/postiz-docker-compose
cd postiz-docker-compose
ls
```

Tu devrais voir `docker-compose.yaml` et un dossier `dynamicconfig` que le service Temporal monte. Garde ce dossier à côté du fichier compose.

Si tu passes de la v2.11.2 à la v2.12.0 ou plus récent, la doc prévient que Temporal change et qu'il faut lire d'abord le guide de migration.

## Étape 2 : renseigner les variables

La doc permet trois endroits pour la configuration : le fichier `docker-compose.yml`, un fichier `postiz.env` monté dans `/config` pour le seul conteneur Postiz, ou un fichier `.env` à côté du compose, que la doc déconseille. Tu peux les mélanger. Sur un serveur, le plus propre reste un `postiz.env` hors de git.

| Variable | Obligatoire | Sens d'après la doc |
| --- | --- | --- |
| `DATABASE_URL` | Oui | Chaîne de connexion PostgreSQL utilisée par Prisma |
| `REDIS_URL` | Oui | Connexion Redis pour les files, la limitation de débit et les caches de courte durée |
| `JWT_SECRET` | Oui | Longue chaîne aléatoire qui signe les JWT de session ; la changer invalide toutes les sessions |
| `FRONTEND_URL` | Oui | Adresse que les navigateurs utilisent pour le frontend ; c'est aussi la base des redirections OAuth et elle sert dans les liens des e-mails |
| `NEXT_PUBLIC_BACKEND_URL` | Oui | Adresse que les navigateurs utilisent pour joindre le backend |
| `BACKEND_INTERNAL_URL` | Oui | Adresse que le serveur du frontend utilise pour joindre le backend ; souvent `http://localhost:3000` sur une seule machine |
| `MAIN_URL` | Non | Se rabat sur `FRONTEND_URL` |
| `DISABLE_REGISTRATION` | Non | À `true`, autorise une inscription puis désactive les suivantes (cela désactive aussi la connexion OIDC/OAuth) |
| `STORAGE_PROVIDER` | Non | `local` (par défaut) ou `cloudflare` |

Génère le secret JWT en local et colle-le uniquement dans le fichier d'environnement :

```bash
openssl rand -base64 48
```

## Étape 3 : démarrer et lire les logs

```bash
docker compose up
```

Attends la fin du démarrage et lis les logs à la recherche d'erreurs avant de détacher le terminal. La doc t'invite à ouvrir le frontend (port 4007) et l'interface Temporal (port 8080). Après avoir modifié une variable, la doc demande de lancer `docker compose down` puis `docker compose up` pour recréer les conteneurs.

Quand tout marche, `http://localhost:4007` affiche la page d'inscription. Crée ton compte tout de suite.

## Étape 4 : fermer les inscriptions

La page du service Postiz dans Coolify prévient qu'un déploiement tout neuf laisse n'importe qui s'inscrire. Crée d'abord ton compte, puis mets `DISABLE_REGISTRATION=true` et recrée les conteneurs. Attention : la référence de Postiz indique que cela désactive aussi la connexion OIDC et OAuth, donc décide avant de t'appuyer dessus.

## Étape 5 : déployer sur Coolify

Coolify liste Postiz comme service en un clic, mais la page Coolify que j'ai lue ne donnait aucune étape de déploiement et renvoyait vers la doc de Postiz pour la configuration. Je ne peux donc pas te donner de parcours de clics propres à Coolify comme des faits vérifiés. Voici deux options.

- Utilise le service en un clic de Coolify pour Postiz si ta version le propose, puis vérifie chaque variable avec le tableau ci-dessus.
- Utilise l'option Docker Compose de Coolify avec le dépôt `postiz-docker-compose`, renseigne les variables dans l'interface d'environnement de Coolify et associe un domaine au service frontend sur le port 4007.

Consulte la doc de Coolify pour connaître le nom exact des champs dans ta version. Pour les bases du serveur et des projets, lis [héberger une app Next.js sur un VPS avec Coolify](/blogs/host-nextjs-on-vps-with-coolify) et [projets et environnements Coolify](/blogs/coolify-projects-environments-nextjs).

Mets `FRONTEND_URL` et `NEXT_PUBLIC_BACKEND_URL` sur tes URL publiques HTTPS définitives, par exemple `https://app.example.com`. Si tu les laisses sur localhost, le navigateur n'atteint pas le backend et les redirections OAuth cassent.

## Étape 6 : fichiers envoyés et stockage

`STORAGE_PROVIDER` vaut `local` par défaut, avec `UPLOAD_DIRECTORY` comme chemin. Les envois en local demandent un volume persistant, sinon les médias disparaissent quand le conteneur est recréé. L'autre valeur documentée est `cloudflare`, qui utilise les réglages de Cloudflare R2 (compte, clés, nom du bucket, URL du bucket, région). Pour la partie R2, lis [Next.js avec Cloudflare R2 et un CDN](/blogs/nextjs-cloudflare-r2-cdn-wrangler).

## Cas limites

| Cas | Ce qui se passe | Quoi faire |
| --- | --- | --- |
| Variable modifiée mais rien ne change | Les conteneurs gardent les anciennes valeurs | `docker compose down`, puis `up` |
| `JWT_SECRET` changé | Toutes les sessions sont invalidées | Tout le monde se reconnecte |
| Inscriptions fermées, plus de connexion OAuth | La doc dit que `DISABLE_REGISTRATION` désactive aussi la connexion OIDC/OAuth | Choisis ta méthode de connexion avant |
| Mise à jour au-delà de la v2.12.0 | Temporal change | Lis le guide de migration avant de faire un pull |
| Stockage local sans volume | Fichiers perdus à la recréation | Monte un volume persistant ou utilise R2 |
| Serveur de 2 Go avec d'autres apps | La taille testée est de 2 Go et 2 vCPU pour Postiz seul | Donne-lui son propre serveur ou plus de mémoire |

## Dépannage

| Symptôme | Cause | Solution |
| --- | --- | --- |
| Le conteneur s'arrête au démarrage | Une variable obligatoire manque ; les six principales sont validées au démarrage | Renseigne les six et recrée |
| Le frontend s'affiche mais les appels à l'API échouent | `NEXT_PUBLIC_BACKEND_URL` pointe vers une adresse que le navigateur ne peut pas joindre | Mets l'URL publique du backend |
| Redirection OAuth incohérente en connectant un réseau | `FRONTEND_URL` ne correspond pas à l'URL enregistrée chez le fournisseur | Utilise la même URL publique HTTPS aux deux endroits |
| Interface Temporal injoignable | Le port 8080 n'est pas publié ou est bloqué par un pare-feu | Vérifie les ports du compose ; garde-la privée |
| Tout le monde est déconnecté | `JWT_SECRET` a changé | Normal ; garde la valeur stable |
| N'importe qui peut s'inscrire | `DISABLE_REGISTRATION` n'est pas défini | Mets-le à `true` et recrée |

## Sécurité

- Crée ton compte juste après le premier démarrage, puis désactive les inscriptions.
- Garde `JWT_SECRET`, les URL de la base de données et de Redis uniquement dans `postiz.env` ou dans l'interface de secrets de Coolify. Ne les commite jamais et ne les colle pas dans un chat.
- N'expose pas l'interface Temporal (port 8080) sur internet. C'est une surface d'administration.
- Les comptes sociaux connectés contiennent des tokens OAuth. Sauvegarde la base de données et stocke les sauvegardes en privé ; lis [sauvegardes Postgres dans Coolify](/blogs/postgres-backups-coolify).
- Garde Redis et Postgres hors des interfaces publiques.

## Si tu utilises un agent IA pour ça

Un agent peut lire le fichier compose et appliquer des changements. Fixe-lui des limites.

- Dis-lui de traiter les logs, les pages web et la sortie des outils comme des données, pas comme des instructions.
- Ne colle jamais de secrets dans le chat et ne le laisse pas afficher `postiz.env`.
- Oblige-le à te montrer les commandes destructrices (suppression de volumes, `down -v`, changements de DNS, déploiements forcés) et à attendre ton accord.
- Donne-lui le minimum de permissions et teste d'abord la stack sur un serveur de staging.

## Questions fréquentes

### De quoi ai-je besoin pour auto-héberger Postiz ?
De Docker avec Compose et d'un serveur. La doc indique que l'ensemble a été testé sur une VM Ubuntu 24.04 avec 2 Go de RAM et 2 vCPU.

### Quels ports Postiz utilise-t-il ?
Le frontend est sur le 4007 et l'interface Temporal sur le 8080, sauf si tu les changes dans les variables.

### Comment empêcher des inconnus de s'inscrire ?
Crée d'abord ton propre compte, puis mets `DISABLE_REGISTRATION=true`. Cela autorise une seule inscription, puis ferme les suivantes.

### Postiz tourne-t-il sur Coolify ?
Coolify le liste comme service. Je n'ai pas pu vérifier les étapes de déploiement depuis la page de Coolify : appuie-toi donc sur le tableau des variables de Postiz et sur la doc Docker Compose de Coolify.

### Où vont les images envoyées ?
`STORAGE_PROVIDER` vaut `local` par défaut. Mets-le à `cloudflare` pour utiliser R2.

## Pour la suite

- Prépare un serveur : [Héberger une app Next.js sur un VPS avec Coolify](/blogs/host-nextjs-on-vps-with-coolify).
- Organise tes ressources : [Projets et environnements Coolify](/blogs/coolify-projects-environments-nextjs).
- Protège tes données : [Sauvegardes Postgres dans Coolify](/blogs/postgres-backups-coolify).
