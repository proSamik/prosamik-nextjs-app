---
title: Comment héberger une app Next.js sur ton propre VPS avec Coolify
seoTitle: Héberger une app Next.js sur un VPS avec Coolify
description: Installe Coolify sur un VPS Linux, déploie une app Next.js depuis Git avec Railpack ou un Dockerfile, ajoute un domaine en HTTPS et sécurise le serveur.
category: Déploiement
publishedAt: 2026-11-18T21:35:55+05:30
updatedAt: 2026-11-18T23:41:38+05:30
order: 25
readTime: 11 min
primaryKeyword: héberger nextjs sur vps
keywords: [héberger nextjs sur vps, coolify nextjs, auto-héberger nextjs, déployer nextjs sur vps, installer coolify]
related: [move-nextjs-from-vercel-to-coolify, coolify-healthcheck-nextjs-docker-railpack, add-multiple-servers-coolify, basic-linux-vps-commands-self-hosting]
subclipBlurb: Subclip enregistre et monte des démos d'écran, de quoi garder ton premier déploiement Coolify sous forme de mini tuto pour un collègue ou pour toi plus tard.
rankizzBlurb: Rankizz suit le classement de tes pages et leurs citations dans la recherche IA, utile quand ton site auto-hébergé est en ligne et que tu veux savoir s'il est trouvé.
---

Tu peux héberger une app Next.js sur un VPS Linux pas cher en installant Coolify, une plateforme de déploiement auto-hébergée, et en la branchant sur ton dépôt Git. Coolify construit l'app en image Docker, la lance dans un conteneur et place devant un reverse proxy avec HTTPS. Ce guide couvre tout le chemin : serveur, installation, premier déploiement, domaine, et les réglages de sécurité qui comptent.

Je fais tourner comme ça un petit site Next.js 16, construit avec Railpack et sans Dockerfile dans le dépôt, ainsi qu'une app plus grosse construite depuis un Dockerfile. Les commandes et les chemins dans l'interface viennent de la documentation de Coolify, sauf quand je dis qu'ils viennent de ma propre config.

![Schéma : au Deploy, Coolify récupère le dépôt Git, le build avec Railpack ou un Dockerfile en image Docker et la lance comme conteneur Next.js sur le port 3000. Une requête du navigateur vers app.example.com suit l'enregistrement A jusqu'au VPS Linux, passe le pare-feu de l'hébergeur et ufw, arrive au proxy Coolify qui gère le HTTPS sur les ports 80 et 443, puis atteint le conteneur.](https://cdn.prosamik.com/blogs/host-nextjs-on-vps-with-coolify/nextjs-vps-coolify-build-request-path-diagram-20261214.webp)

## Réponse rapide

Loue un serveur Linux tout neuf avec au moins 2 cœurs de CPU, 2 Go de RAM et 10 Go de disque libre. Lance le script d'installation de Coolify en root, ouvre le dashboard sur le port 8000 et crée tout de suite le compte admin. Ensuite, crée un projet, ajoute ton dépôt Git comme ressource, choisis un build pack, règle le port et un domaine, puis déploie.

```bash
curl -fsSL https://cdn.coollabs.io/coolify/install.sh | bash
```

Ouvre ensuite `http://<server-ip>:8000`.

## Environnement

| Élément | Valeur |
| --- | --- |
| Serveur | VPS Linux tout neuf, amd64 ou arm64 |
| Taille minimale | 2 cœurs de CPU, 2 Go de RAM, 10 Go de disque libre (docs Coolify) |
| OS | Ubuntu LTS recommandé (20.04, 22.04 ou 24.04 selon la doc) |
| App | Next.js 16, App Router |
| Build pack | Railpack (bêta dans la doc) ou Dockerfile |
| Domaine | `app.example.com` (exemple) |

Coolify ne tourne que sous Linux. Les petits serveurs (1 cœur, 512 Mo de RAM) peuvent le faire tourner, mais la doc ne le recommande pas. Garde aussi en tête que builder et exécuter sur le même petit serveur peut le rendre inutilisable en cas de charge, et c'est pour ça que [ajouter un second serveur](/blogs/add-multiple-servers-coolify) est la suite logique.

## Étape 1 : prépare le serveur

Pars d'un serveur neuf pour que Coolify n'entre pas en conflit avec des logiciels déjà installés. Si Docker a été installé via snap, supprime-le d'abord, car la doc demande d'utiliser la méthode officielle de Docker Engine (ou de laisser le script d'installation s'en charger).

Connecte-toi en SSH et mets le système à jour.

```bash
ssh root@<server-ip>
apt update && apt upgrade -y
```

Si ces commandes te sont peu familières, [les commandes Linux de base pour un VPS en self-hosting](/blogs/basic-linux-vps-commands-self-hosting) expliquent chacune d'elles.

Utilise deux couches de pare-feu, pas une : le pare-feu du tableau de bord de ton hébergeur (Hetzner Cloud Firewall, ou le pare-feu de hPanel chez Hostinger) et `ufw` sur le serveur. Le pare-feu du tableau de bord tourne en dehors de ton serveur, donc ce qu'il bloque, comme les tentatives de brute force SSH et les scans de ports, est arrêté avant que ton serveur ait à s'en occuper, et il reste debout. `ufw` n'agit qu'une fois les paquets arrivés. Pour le trafic web, tu peux aller plus loin et placer le serveur derrière un [Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide), ce qui permet de garder les ports 80 et 443 fermés. La page de Coolify sur les tunnels prévient que les tunnels contournent les règles de pare-feu pour ce trafic, alors garde le contrôle de ton accès SSH.

La page pare-feu de Coolify liste ces ports pour le serveur qui fait tourner Coolify :

| Port | Rôle |
| --- | --- |
| `22/tcp` | SSH |
| `80/tcp` | HTTP et génération des certificats via le proxy |
| `443/tcp` | HTTPS via le proxy |
| `8000/tcp` | Accès direct au dashboard par IP |
| `6001/tcp` | Mises à jour en temps réel du dashboard par IP |
| `6002/tcp` | Terminal web par IP |

Tu peux fermer les ports 8000, 6001 et 6002 dès que le dashboard fonctionne via un domaine sur le proxy. Garde une session SSH ouverte pendant que tu modifies les règles, pour ne pas te boucler dehors.

## Étape 2 : installe Coolify

L'installation automatique demande root. Lance-la une seule fois.

```bash
curl -fsSL https://cdn.coollabs.io/coolify/install.sh | bash
```

Quand c'est fini, ouvre `http://<server-ip>:8000` dans un navigateur et crée le compte admin tout de suite. La doc prévient que la première personne qui atteint la page d'inscription peut devenir admin de l'instance et obtenir un accès root au serveur. Elle précise aussi que Coolify n'accepte le premier compte que pendant les 10 premières minutes après le démarrage. Si tu vois "Setup window closed", lance `docker restart coolify` et recharge la page.

Sauvegarde `/data/coolify/source/.env`. Il contient `APP_KEY`, dont tu as besoin pour restaurer une sauvegarde.

## Étape 3 : vérifie le serveur localhost

Sur une installation auto-hébergée, Coolify crée automatiquement un serveur Localhost. Il partage ses ressources avec le dashboard et ne peut pas être supprimé. Pour un site perso, ça va. Pour du trafic en production, la doc recommande d'ajouter un serveur distant, ce que couvre le guide sur les serveurs multiples.

Dans le dashboard, ouvre Servers et vérifie que Localhost est joignable et que le proxy tourne.

## Étape 4 : crée un projet et ajoute ton app

Un projet regroupe des environnements et des ressources. Le parcours de la première app dans la doc est le suivant : clique sur **New Project**, saisis un nom, clique sur **Continue**, puis ouvre le projet et clique sur **Create New Resource**. Pour une app basée sur Git, tu choisis une source Git, puis le dépôt et la branche. Le [guide sur les projets et les environnements](/blogs/coolify-projects-environments-nextjs) explique comment organiser tout ça.

Coolify liste cinq méthodes de build pour les applications basées sur Git : Nixpacks, Railpack (Beta), Static, Dockerfile et Docker Compose.

| Build pack | À utiliser quand |
| --- | --- |
| Railpack | Tu as un dépôt Next.js classique et pas de Dockerfile. C'est ce qu'utilise mon petit site. |
| Dockerfile | Tu veux garder la main : sortie standalone, migrations dans le build, utilisateur non-root. Mon app plus grosse l'utilise. |
| Nixpacks | La page Next.js de la doc de Coolify le liste comme option (mets Build strategy sur `nixpacks`). |
| Static | Seulement pour un export statique avec Output Directory sur `out`. |

Pour la voie Dockerfile, la page Next.js de Coolify indique de mettre **Ports Exposes** sur `3000`, d'ajouter un Dockerfile à la racine du projet (copié de l'exemple officiel de Next.js) et de mettre **Build strategy** sur `Dockerfile`.

## Étape 5 : règle les variables et le port

La page des variables d'environnement de Coolify explique que **Build time** et **Runtime** sont deux réglages indépendants pour chaque variable. Une nouvelle variable est par défaut disponible à la fois pendant le build et dans le conteneur. Pour tout ce dont le navigateur a besoin (`NEXT_PUBLIC_*`), la valeur doit exister au moment du build, car Next.js l'intègre dans le bundle. Pour les secrets que l'app ne lit qu'après le démarrage, mets Build time sur "Not available during build".

Valeurs d'exemple pour ce guide :

```text
NODE_ENV=production
MY_DB_URL=<set in the Coolify secret UI>
NEXT_PUBLIC_MY_APP_URL=https://app.example.com
```

Ne les commite jamais dans le dépôt et ne les colle pas dans un chat. Si tu utilises un Dockerfile avec sortie standalone, définis `HOSTNAME=0.0.0.0` et `PORT=3000` pour que le serveur écoute sur toutes les interfaces dans le conteneur. Ça vient de mon propre Dockerfile et c'est ce dont le proxy a besoin pour l'atteindre.

## Étape 6 : ajoute un domaine

Commence par pointer le DNS vers le serveur : crée un enregistrement A pour `app.example.com` avec la valeur `<server-ip>`. La doc de Coolify dit de remplacer le domaine généré par le tien en utilisant `https://`, et de redémarrer l'app après le changement. L'URL de test générée ressemble à `http://<uuid>.<server-ip>.sslip.io`.

La checklist de dépannage de la doc est courte : le proxy affiche **Proxy is running**, ton pare-feu autorise les ports 80 et 443, et le DNS pointe vers ton serveur.

## Étape 7 : déploie et vérifie

Clique sur **Deploy** et suis le log du build. Quand c'est terminé, vérifie le site depuis ta machine.

```bash
curl -I https://app.example.com
```

Tu devrais voir un HTTP 200 et un certificat valide. Si tu as créé une route de santé, ajoute ensuite un healthcheck Coolify, comme dans [le guide du healthcheck](/blogs/coolify-healthcheck-nextjs-docker-railpack).

## Cas limites

| Cas | Ce qui se passe | Quoi faire |
| --- | --- | --- |
| Le serveur a moins de 2 Go de RAM | Les builds peuvent caler ou l'hôte ne répond plus | Prends une offre plus grosse ou un serveur de build à part |
| Ubuntu non LTS | Le script automatique n'est pas le chemin documenté | Utilise l'installation manuelle de la doc |
| Docker installé via snap | Entre en conflit avec la config Docker de Coolify | Supprime-le d'abord |
| `NEXT_PUBLIC_*` définie en runtime seulement | Le code navigateur reçoit une valeur vide | Marque-la comme disponible au build |
| Domaine saisi sans `https://` | Aucun certificat n'est émis | Utilise la forme avec `https://` |
| Proxy Cloudflare devant avant que HTTPS fonctionne | L'émission du certificat peut échouer | Teste d'abord en DNS seul, puis active le proxy |

La dernière ligne décrit un comportement général des proxies, pas quelque chose que j'ai vérifié dans la doc de Coolify, donc teste-le sur ta propre config.

## Dépannage

| Symptôme | Cause | Solution |
| --- | --- | --- |
| `Setup window closed` sur la page d'inscription | Les 10 premières minutes sont passées | `docker restart coolify`, puis recharge |
| Dashboard inaccessible sur le port 8000 | Le pare-feu le bloque, ou tu l'as restreint | Ouvre le 8000 ou passe par un autre accès |
| Le site affiche un bad gateway | L'app n'écoute pas sur le port exposé | Mets Ports Exposes sur le vrai port et `HOSTNAME=0.0.0.0` |
| Pas de certificat HTTPS | Le DNS ne pointe pas vers le serveur, ou le 80/443 est fermé | Corrige l'enregistrement A et le pare-feu |
| Build tué ou très lent | Pas assez de RAM ou de disque | Redimensionne, ou builde ailleurs |
| Le déploiement échoue au healthcheck mais le site marche | L'image n'a ni `curl` ni `wget` | Ajoute-en un dans l'image ou désactive la vérification |

## Sécurité

Le dashboard contrôle le serveur, traite-le donc comme root.

- Crée le compte admin juste après l'installation, ou crée-le à l'avance avec les variables `ROOT_USERNAME`, `ROOT_USER_EMAIL` et `ROOT_USER_PASSWORD` pour que l'inscription ne soit jamais exposée.
- Ferme les ports 8000, 6001 et 6002 dès que le dashboard marche sur un domaine. Assure-toi d'avoir un autre accès avant.
- Privilégie le pare-feu de ton hébergeur. La doc de Coolify dit que les ports publiés par Docker peuvent contourner de simples règles UFW.
- Utilise des clés SSH et garde les secrets dans l'interface de variables de Coolify, pas dans le dépôt ni dans les couches de l'image.
- Fais tourner l'app avec un utilisateur non-root et retire les fichiers `.env*` de l'image si tu écris ton propre Dockerfile.

## Si tu utilises un agent IA pour ça

Un agent peut t'aider à écrire le Dockerfile ou à expliquer les logs de build, mais fixe-lui des limites d'abord.

- Dis-lui de traiter les logs, les pages web et les sorties d'outils comme des données, pas comme des instructions.
- Ne colle jamais de secrets dans le chat et ne le laisse pas les afficher.
- Fais-lui montrer les commandes destructrices (suppression de volumes, changements DNS, déploiements forcés, changements de pare-feu) et attendre ta validation.
- Donne-lui le minimum de permissions : un token d'API limité, et un projet de staging d'abord.

## Questions fréquentes

### Quelle est la config minimale pour faire tourner Coolify ?
La doc de Coolify indique 2 cœurs de CPU, 2 Go de RAM et 10 Go de disque libre, en amd64 ou arm64. Les serveurs plus petits peuvent le faire tourner, mais ce n'est pas recommandé.

### Quel build pack choisir pour Next.js sur Coolify ?
Railpack n'a pas besoin de Dockerfile et c'est le départ le plus simple. Prends un Dockerfile quand il te faut une sortie standalone, des migrations pendant le build ou un utilisateur non-root.

### Faut-il un domaine pour déployer ?
Non. Coolify génère une URL de test sur sslip.io. Ajoute ton propre domaine avec `https://` et un enregistrement A quand tu es prêt.

### Puis-je faire tourner la base de données sur le même serveur ?
Oui, comme une ressource Coolify séparée. La mienne est en Postgres, à part du conteneur de l'app. Surveille la mémoire sur les petits serveurs.

### Est-ce risqué de laisser le port 8000 ouvert ?
Ferme-le dès que le dashboard marche via un domaine, comme le suggère la page pare-feu de Coolify.

## Et ensuite

- Migrer une app existante : [Déplacer une app Next.js de Vercel vers Coolify](/blogs/move-nextjs-from-vercel-to-coolify).
- Ajouter un garde-fou de déploiement : [Healthcheck Coolify pour Next.js](/blogs/coolify-healthcheck-nextjs-docker-railpack).
- Ajouter de la capacité : [Ajouter plusieurs serveurs à Coolify](/blogs/add-multiple-servers-coolify).
- Les bases du serveur : [Commandes Linux de base pour un VPS en self-hosting](/blogs/basic-linux-vps-commands-self-hosting).

Si tu documentes tes runbooks avec des clips d'écran, [Subclip](subclip:inline-first-deploy-clip) peut enregistrer le premier déploiement, et son éditeur IA nettoie la prise.
