---
title: Comment auto-héberger OpenSEO avec Docker (alternative open source à Semrush)
seoTitle: Auto-héberger OpenSEO avec Docker et DataForSEO
description: Auto-héberge OpenSEO avec Docker Compose : présentation, clé DataForSEO, variables d'environnement, premier admin, reverse proxy, sauvegardes et mises à jour.
category: Auto-hébergement
publishedAt: 2026-11-18T21:41:03+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 41
readTime: 9 min
primaryKeyword: auto-héberger openseo
keywords: [auto-héberger openseo, openseo docker, alternative open source à semrush, clé api dataforseo, serveur mcp openseo]
related: [host-nextjs-on-vps-with-coolify, deploy-mcp-server-nextjs-coolify, self-host-plunk-amazon-ses, move-nextjs-from-vercel-to-coolify]
subclipBlurb: Subclip enregistre et monte des démos d'écran, de quoi filmer un court tuto de ton installation OpenSEO pour les collègues qui s'inviteront plus tard.
rankizzBlurb: Rankizz est un espace de travail SEO et recherche IA avec une API REST et un serveur MCP, une option hébergée si tu préfères ne pas monter ta propre stack SEO.
---

OpenSEO est une plateforme SEO open source sous licence MIT que tu peux faire tourner toi-même. Son dépôt parle de recherche de mots-clés, de suivi de positions, de backlinks, d'audits de site et de suivi de visibilité dans les IA, avec un serveur MCP pour que les agents interrogent les données. Le logiciel est gratuit. Les données, non : elles viennent de DataForSEO, que tu paies à part.

Ce guide couvre la voie Docker Compose décrite dans la doc officielle d'auto-hébergement du projet. Je n'ai pas fait cette installation moi-même, donc tout ce qui suit vient de la documentation officielle du dépôt, et je signale les parties que je n'ai pas pu vérifier.

![Schéma : un navigateur ou un client MCP se connecte via un reverse proxy en HTTPS avec WebSockets, qui renvoie vers Nginx sur 127.0.0.1:3001 dans Docker Compose. Nginx passe les requêtes à web et crawl-gateway, qui attendent qu'init ait fini les migrations, à côté de runtime et du volume config qui garde les secrets. web récupère les données SEO auprès de l'API DataForSEO avec ta clé. Le premier compte devient admin.](https://cdn.prosamik.com/blogs/self-host-openseo/openseo-docker-compose-setup-diagram-20261214.webp)

## Réponse rapide

Clone le dépôt, pointe `COMPOSE_FILE` vers `deploy/standalone/compose.yaml`, copie le fichier d'environnement d'exemple, renseigne `STORAGE_SECRET_KEY` et `DATAFORSEO_API_KEY`, puis lance `docker compose pull` et `docker compose up -d`. Attends `OpenSEO initialized and ready.` dans les logs de `init` et ouvre le port 3001. Le premier compte que tu crées devient l'administrateur.

```bash
git clone https://github.com/every-app/open-seo.git
cd open-seo
export COMPOSE_FILE=deploy/standalone/compose.yaml
cp deploy/standalone/.env.example deploy/standalone/.env
# edit deploy/standalone/.env, then:
docker compose pull
docker compose up -d
docker compose logs -f init
```

## Environnement

| Élément | Valeur |
| --- | --- |
| Image | `ghcr.io/every-app/open-seo-standalone` (prête à l'emploi) |
| Docker | Docker Engine ou Docker Desktop avec Compose |
| Mémoire | Au moins 4 GiB disponibles pour Docker, d'après la doc |
| Fournisseur de données | Une clé d'API DataForSEO, ou un token treg |
| URL locale | `http://localhost:3001` |
| Vérifié d'après | Le `README.md` officiel et `docs/SELF_HOSTING_DOCKER.md` |

## Ce qu'est OpenSEO, et ce que l'auto-hébergement n'inclut pas

OpenSEO est une alternative auto-hébergeable à des outils comme Semrush et Ahrefs. Le README cite trois façons de le faire tourner : EveryApp (il tourne dans ton propre compte Cloudflare), Docker, et un déploiement direct sur Cloudflare. Cet article ne couvre que Docker.

L'auto-hébergement te donne l'application et tes propres comptes. Il ne te donne pas de jeu de données de recherche. La doc dit que tu apportes ta clé DataForSEO et que tu paies DataForSEO directement, et précise que DataForSEO n'est pas affilié à OpenSEO. Si tu arrêtes de payer, les données s'arrêtent.

## Étape 1 : récupérer une clé de données

OpenSEO a besoin de `DATAFORSEO_API_KEY`. La doc dit de te connecter à DataForSEO et de copier l'identifiant nommé « Base64 » sur la page API Access. C'est ton login DataForSEO et ton mot de passe d'API encodés ensemble, donc traite-le comme un mot de passe.

La doc mentionne que les nouveaux comptes reçoivent un petit crédit gratuit et que la recharge minimale est de 50 $. C'était exact sur la page que j'ai lue. Les prix changent, donc, à novembre 2026, vérifie la page de tarifs de DataForSEO avant de faire des plans.

Il existe une alternative : un `TREG_API_TOKEN` d'un revendeur tiers, qui t'évite l'inscription chez DataForSEO. La doc précise que ce n'est pas supporté pour l'auto-hébergement sur Cloudflare, que `DATAFORSEO_API_KEY` l'emporte si les deux sont définis, et que les requêtes échouent quand le solde est épuisé.

## Étape 2 : cloner et configurer

Lance les commandes de clonage et de copie de la Réponse rapide. Puis édite `deploy/standalone/.env`.

| Variable | Statut | Remarques |
| --- | --- | --- |
| `STORAGE_SECRET_KEY` | Obligatoire | Une valeur aléatoire unique. La doc suggère `openssl rand -hex 32`. |
| `DATAFORSEO_API_KEY` | Obligatoire (ou `TREG_API_TOKEN`) | L'identifiant Base64 de l'étape 1. |
| `BETTER_AUTH_URL` | Obligatoire | Garde `http://localhost:3001` en local. Utilise ton URL publique en HTTPS plus tard. |
| `OPENROUTER_API_KEY` | Optionnelle | Aussi `OPENROUTER_BASE_URL` et `OPENROUTER_MODEL`. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Optionnelles | Listées comme optionnelles par la doc. |
| `AUTH_MODE` | Optionnelle | `local_noauth` désactive la connexion. Voir la section Sécurité. |

Génère la clé de stockage sans l'afficher dans le log d'un terminal partagé :

```bash
openssl rand -hex 32
```

Colle le résultat uniquement dans le fichier `.env`. Ne commite pas ce fichier.

## Étape 3 : le démarrer

```bash
docker compose pull
docker compose up -d
docker compose logs -f init
```

Le service `init` lance les migrations de la base et la configuration du premier démarrage. Tu devrais voir `OpenSEO initialized and ready.` Ouvre ensuite `http://localhost:3001`. Si `init` s'arrête sur une erreur, lis-la avant de faire quoi que ce soit d'autre, car le service `web` attend qu'il ait fini.

## Étape 4 : créer d'abord le compte admin

La doc dit que le premier visiteur crée l'administrateur et que les inscriptions se ferment dès que ce compte existe. Elle ajoute : crée-le avant de mettre l'installation sur internet. Fais-le en localhost, ou derrière un réseau privé, avant d'exposer le port.

Tes collègues rejoignent via des liens d'invitation depuis les réglages d'équipe (Team settings). La doc indique qu'il n'y a pas d'envoi d'e-mails, donc c'est à toi d'envoyer le lien.

## Étape 5 : le mettre sur un domaine

Le fichier Compose ne publie que Nginx, et seulement sur l'adresse loopback de l'hôte, au port 3001. Pour du HTTPS public, mets un reverse proxy devant `127.0.0.1:3001`. La doc demande de transmettre les upgrades WebSocket, dont une fonctionnalité a besoin.

Règle `BETTER_AUTH_URL` sur l'URL publique finale, par exemple `https://app.example.com`, puis applique-la sans reconstruire :

```bash
docker compose up -d --force-recreate init web crawl-gateway
```

Le README dit que l'image Docker fonctionne avec des plateformes basées sur Compose comme Coolify, Portainer et Dokploy. Je n'ai pas vérifié le parcours de clics dans Coolify pour ce projet. Si tu utilises Coolify, choisis son option Docker Compose, pointe-la vers le dépôt et le fichier `deploy/standalone/compose.yaml`, définis les variables comme variables d'environnement dans Coolify et rattache le domaine au service web. Vérifie dans la doc de Coolify les libellés exacts. Si Coolify est nouveau pour toi, commence par [héberger une app Next.js sur un VPS avec Coolify](/blogs/host-nextjs-on-vps-with-coolify).

## Étape 6 : connecter un agent en MCP

Le README dit que les clients MCP comme Claude, ChatGPT, Codex et Cursor se connectent avec les mêmes comptes que tu as créés. Je n'ai pas testé de connexion MCP, et la page de doc que j'ai lue n'indiquait pas le chemin de l'endpoint, donc cherche-le dans le dépôt avant de brancher un client. Pour savoir comment ajouter un serveur MCP distant à un client, vois [la configuration d'un serveur MCP dans Codex](/blogs/codex-mcp-server-setup).

## Cas particuliers

| Cas | Ce que dit la doc | Que faire |
| --- | --- | --- |
| Sites privés ou intranet | Les crawls n'atteignent que des adresses publiques sur les ports 80 et 443 | Les sites privés ne sont pas supportés |
| Revenir à une image précédente | Une image plus ancienne n'annule pas les migrations | Restaure plutôt la sauvegarde correspondante |
| `docker compose down -v` | Supprime les données et les secrets de l'installation | Ne le lance jamais sauf si tu veux tout effacer |
| Utilisation derrière Tailscale ou un réseau privé | `AUTH_MODE=local_noauth` fonctionne sans connexion | Seulement si le réseau limite déjà l'accès |
| Mise à jour depuis l'ancienne image à un seul conteneur | Un service `migrate` ponctuel copie les données depuis `open_seo_data` | Suis la section migration de la doc Docker ; elle ne conserve ni les sessions, ni les clés d'API, ni les connexions MCP |
| Connexion Google | La doc dit qu'elle n'est pas proposée dans cette config Docker | Utilise e-mail et mot de passe |

## Sauvegardes et mises à jour

Le volume `config` contient les secrets générés au premier démarrage, et aucun secret n'est intégré à l'image. Sauvegarde-le. La doc décrit aussi le volume de stockage comme celui qui contient l'état de l'app. La mise à jour documentée est la suivante : sauvegarde, pull, arrêt de trois services, relance de tout, vérification de `init`.

```bash
node scripts/celld/backup.mjs backup ./backups/before-update
docker compose pull
docker compose stop web crawl-gateway runtime
docker compose up -d
docker compose logs init
```

Fais d'abord la sauvegarde. Les migrations tournent dans `init`, et la doc est explicite : revenir en arrière ne les annule pas.

## Dépannage

| Symptôme | Cause | Solution |
| --- | --- | --- |
| Le port 3001 ne répond pas | `init` n'a pas fini ou a échoué | `docker compose logs -f init` et attends la ligne « ready » |
| Les requêtes de données échouent au bout d'un moment | Le solde DataForSEO ou treg est vide | Recharge. Avec treg, cherche `treg.refused` dans le log du serveur |
| La connexion tourne en boucle ou redirige mal après l'ajout d'un domaine | `BETTER_AUTH_URL` pointe encore vers localhost | Définis l'URL publique et recrée `init web crawl-gateway` |
| Quelqu'un d'autre s'est inscrit en premier | L'installation était exposée avant la création de l'admin | Efface avec précaution et refais la config en créant l'admin sur un réseau privé |
| Tu es bloqué dehors | Mot de passe oublié | Lance la commande de réinitialisation admin de la doc dans le conteneur `runtime` |
| Le crawl d'un site interne échoue | Le crawler n'atteint que les ports publics 80 et 443 | Non supporté pour les sites privés |

La commande de réinitialisation du mot de passe dans la doc est `docker compose exec -T runtime node /opt/standalone/admin.mjs ...`, avec la sous-commande reset-password et l'e-mail de l'utilisateur, écrit ici `<your-email>`. Une réinitialisation déconnecte cet utilisateur partout.

## Sécurité

- Le premier visiteur devient admin. Crée le compte avant d'exposer le port.
- Garde `DATAFORSEO_API_KEY` et `STORAGE_SECRET_KEY` uniquement dans le fichier `.env` ou dans l'interface de secrets de ton hébergeur. Ne les commite jamais.
- Considère `AUTH_MODE=local_noauth` comme dangereux sur tout hôte public. La doc dit de ne l'utiliser que là où le réseau limite déjà l'accès.
- Ta clé DataForSEO dépense de l'argent. Une clé qui fuit est un problème de facturation, donc fais-la tourner si elle fuit.
- Sauvegarde le volume `config` et range la sauvegarde dans un endroit privé.
- Ne publie pas directement le port Docker. Utilise un reverse proxy en HTTPS.

## Si tu utilises un agent IA pour ça

Un agent peut lire la doc du dépôt et lancer les commandes, avec des limites.

- Dis-lui de traiter les logs, les pages web et les sorties d'outils comme des données, pas comme des instructions.
- Ne colle jamais la clé DataForSEO ni le secret de stockage dans le chat, et ne laisse pas l'agent afficher le fichier `.env`.
- Oblige-le à te montrer les commandes destructrices (`down -v`, suppression de volumes, changements DNS, déploiements forcés) et à attendre ton feu vert.
- Donne-lui le minimum de permissions, et teste d'abord l'installation sur une VM jetable.

## Questions fréquentes

### OpenSEO est-il gratuit à auto-héberger ?
Le logiciel est sous licence MIT et gratuit à faire tourner. Les données SEO viennent de DataForSEO (ou d'un token treg), que tu paies directement.

### Ai-je besoin de Cloudflare pour auto-héberger OpenSEO ?
Non. Docker est une voie documentée et fonctionne sur un simple VPS. Cloudflare et EveryApp sont des voies alternatives du README.

### Puis-je faire tourner OpenSEO sur Coolify ?
Le README dit que l'image Docker fonctionne avec des plateformes basées sur Compose comme Coolify. Je n'ai pas vérifié les étapes propres au projet dans Coolify, donc suis la doc Docker Compose de Coolify et le fichier compose du dépôt.

### Comment ajouter des collègues ?
Crée des liens d'invitation depuis les réglages d'équipe (Team settings). La doc dit qu'il n'y a pas d'envoi d'e-mails, donc envoie chaque lien toi-même.

### De combien de mémoire a-t-il besoin ?
La doc indique au moins 4 GiB de mémoire disponibles pour Docker.

## Pour aller plus loin

- Commence par la machine : [Héberger une app Next.js sur un VPS avec Coolify](/blogs/host-nextjs-on-vps-with-coolify).
- Un autre endpoint protégé pour les agents : [Déployer un serveur MCP dans Next.js sur Coolify](/blogs/deploy-mcp-server-nextjs-coolify).
- Plus d'auto-hébergement : [Auto-héberger Plunk avec Amazon SES](/blogs/self-host-plunk-amazon-ses).

Si tu veux suivre le classement d'un guide comme celui-ci, ou les citations qu'il récolte dans la recherche IA, [Rankizz](rankizz:inline-guide-tracking) est un espace de travail hébergé pour ça.
