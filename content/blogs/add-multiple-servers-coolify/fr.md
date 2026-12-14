---
title: Comment ajouter plusieurs serveurs à Coolify (serveurs distants et de build)
seoTitle: Ajouter plusieurs serveurs à Coolify avec Next.js
description: Connecte un second VPS à Coolify en SSH, valide-le, déploie-y une app Next.js et, si tu veux, ajoute un serveur de build pour ne plus ralentir la prod.
category: Deployment
publishedAt: 2026-11-18T20:44:13+05:30
updatedAt: 2026-11-18T23:39:49+05:30
order: 26
readTime: 10 min
primaryKeyword: ajouter un serveur à coolify
keywords: [ajouter un serveur à coolify, coolify plusieurs serveurs, coolify build server, coolify serveur distant, coolify clé ssh]
related: [host-nextjs-on-vps-with-coolify, coolify-projects-environments-nextjs, basic-linux-vps-commands-self-hosting, hostinger-vs-hetzner-vps-self-hosting]
subclipBlurb: Subclip enregistre et monte tes démos d'écran, de quoi garder le parcours d'ajout et de validation d'un serveur dans un petit clip de référence.
rankizzBlurb: Rankizz suit le classement d'un guide d'infra publié et ses citations dans la recherche IA, pour savoir si ta documentation est bien trouvée.
---

Coolify gère les autres serveurs en SSH. Pour ajouter un serveur distant, tu donnes une clé SSH à Coolify, tu autorises cette clé sur la machine et tu valides la connexion. Ensuite, tu peux y déployer n'importe quelle ressource, et même dédier un serveur à la construction des images si tu veux. Ce guide suit le parcours documenté par Coolify.

Il te faut une instance Coolify qui tourne et un second serveur Linux accessible en SSH.

![Schéma : le dashboard Coolify sur le serveur Localhost détient une clé ED25519 et se connecte en SSH, avec la clé dans authorized_keys, à un serveur de déploiement qui fait tourner les applis, les bases de données et son propre proxy, et à un build server au rôle Builds only qui n’héberge rien. Le build server pousse l’image vers un container registry, avec docker login sur les deux serveurs, et le serveur de déploiement la récupère et la lance. Fais pointer le DNS du domaine de l’appli vers le serveur de déploiement. Validate connection vérifie SSH et la clé d’hôte, l’OS et les outils, Docker et Compose, puis démarre le proxy.](https://cdn.prosamik.com/blogs/add-multiple-servers-coolify/coolify-remote-build-servers-ssh-diagram-20261214.webp)

## Réponse rapide

Dans Coolify, génère une clé ED25519 dans Keys & Tokens, colle la clé publique dans `~/.ssh/authorized_keys` sur le nouveau serveur, puis va dans Servers, New server, renseigne l'adresse IP, le port, l'utilisateur et la clé, et clique sur Validate connection. La validation teste le SSH, l'OS et les outils, installe ou vérifie Docker et Docker Compose, et démarre le proxy.

## Environnement

| Élément | Valeur |
| --- | --- |
| Coolify | Instance self-hosted, déjà installée |
| Nouveau serveur | VPS Linux tout neuf avec SSH accessible |
| Utilisateur | `root` (le chemin documenté ; sans root, il faut une config en plus) |
| Type de clé | ED25519 générée dans Coolify, sans passphrase |

## Pourquoi ajouter un second serveur

Le serveur Localhost est créé automatiquement sur une installation self-hosted. D'après la doc de Coolify, il partage ses ressources avec le dashboard et on ne peut pas le supprimer, et un serveur distant est recommandé pour la production. Un second serveur te donne aussi un endroit où déplacer le travail lourd : la doc note que construire et exécuter sur une seule machine peut la rendre inutilisable quand la charge monte.

Coolify décrit trois rôles.

| Rôle | Ce qu'il fait |
| --- | --- |
| Localhost | Créé automatiquement, partage ses ressources avec le dashboard |
| Serveur de déploiement | Un serveur Linux à toi ou loué, qui fait tourner des apps, des bases de données et des services |
| Serveur de build | Optionnel. Construit les images mais ne peut héberger ni applications, ni bases de données, ni services |

## Étape 1 : crée une clé SSH dans Coolify

Va dans **Keys & Tokens > Private Keys**, clique sur **New private key**, puis sur **Generate ED25519**. Ouvre l'icône Edit de la clé, donne-lui un nom et enregistre. Copie la clé publique en entier. N'ajoute pas de passphrase, car Coolify doit utiliser la clé sans personne devant l'écran.

## Étape 2 : autorise la clé sur le nouveau serveur

Connecte-toi au nouveau serveur en root et crée le dossier SSH avec des permissions strictes.

```bash
ssh root@<server-ip>
mkdir -p ~/.ssh
chmod 700 ~/.ssh
```

Ouvre `~/.ssh/authorized_keys`, colle la clé publique sur une nouvelle ligne et enregistre. Règle ensuite les droits du fichier.

```bash
chmod 600 ~/.ssh/authorized_keys
```

Si SSH n'écoute pas sur le port 22, ajoute `-p <port>` à la commande ssh. Le guide OpenSSH de Coolify précise aussi que, si tu désactives la connexion root par mot de passe, la clé doit déjà être dans `/root/.ssh/authorized_keys`, la config doit contenir `PubkeyAuthentication yes` et `PermitRootLogin prohibit-password`, et tu dois lancer `sshd -t` avant de redémarrer le service. Garde ta session d'origine ouverte jusqu'à ce qu'un second terminal confirme que la connexion par clé fonctionne.

## Étape 3 : ajoute le serveur dans le dashboard

Clique sur **Servers** dans la barre latérale, puis sur **New server**, puis sur **IP address or domain**. Remplis les champs :

| Champ | Valeur |
| --- | --- |
| Name | Un nom que tu reconnais |
| IP address or domain | L'adresse sans `http://` ni `https://` |
| Port | En général 22 |
| User | `root` dans ce guide |
| Private key | La clé que tu as créée |
| Server role | Dans Advanced settings : Deployments and builds, Deployments only ou Builds only |

Clique sur **Continue**.

## Étape 4 : valide

Clique sur **Validate connection**. Coolify teste le SSH et enregistre la clé de l'hôte, vérifie l'OS et les outils, installe ou vérifie Docker et Docker Compose, enregistre les infos du serveur et démarre le proxy. Ça peut prendre plusieurs minutes. Attends que la page General affiche le serveur comme joignable et validé (« Server is reachable and validated »).

La doc prévient que la validation peut installer Docker et redémarrer le service Docker, donc les conteneurs déjà présents peuvent être indisponibles un instant. Quand tu peux, prends un serveur neuf.

## Étape 5 : déploie sur le nouveau serveur

Quand tu crées une ressource dans un projet, tu choisis sur quel serveur elle est déployée. Un serveur validé apparaît comme destination. Fais pointer le DNS du domaine de ton app vers l'adresse du nouveau serveur, car chaque serveur fait tourner son propre proxy pour les apps qu'il héberge. Pour le côté projets, lis [projets et environnements dans Coolify](/blogs/coolify-projects-environments-nextjs).

## Étape 6 (optionnelle) : ajoute un serveur de build

Un serveur de build construit les images de tes applications sur une machine à part. Coolify pousse l'image terminée vers un registre de conteneurs, puis le serveur de déploiement la récupère et la lance. Ajoute-en un quand les builds consomment trop de CPU, de mémoire ou de disque sur le serveur de déploiement.

Prérequis d'après la doc :

- Un serveur distant tout neuf, sans application, base de données ni service en cours d'exécution.
- Docker Engine installé, ou l'autorisation pour Coolify de l'installer.
- Un registre de conteneurs sur lequel Coolify peut pousser, et un dépôt pour l'app (par exemple `ghcr.io/example/my-app`).
- La même architecture de CPU que le serveur de déploiement.

Lance `docker login <registry-domain>` sur le serveur de build avec l'utilisateur SSH. Ça crée `~/.docker/config.json`, dont Coolify a besoin. Si le dépôt est privé, connecte-toi aussi sur le serveur de déploiement. Tu peux aussi configurer la connexion au registre dans **Servers > [server] > Registries**.

Pour le créer, ajoute le serveur comme plus haut, mais choisis **Advanced settings > Server role > Builds only**. Dans la page General de l'application, les réglages **Docker Image** et **Use a Build Server?** pilotent son usage. Un serveur marqué comme serveur de build ne peut pas être une destination de déploiement, et l'option serveur de build n'est pas disponible pour les applications Docker Compose.

## Cas limites

| Cas | Ce qui se passe | Quoi faire |
| --- | --- | --- |
| Le serveur fait déjà tourner des conteneurs | La validation peut redémarrer Docker | Prends un serveur neuf ou planifie une fenêtre de maintenance |
| Des ressources existent déjà sur un serveur que tu veux dédier au build | Coolify désactive le réglage de build | Déplace ou supprime d'abord les ressources |
| Plusieurs serveurs de build | Coolify prend celui qui a le moins de builds en cours et une place libre | Ajuste Concurrent builds |
| Aucun serveur de build utilisable | Le fallback peut utiliser un serveur de déploiement | Désactive le fallback si les builds doivent rester ailleurs |
| Architecture de CPU différente | L'image du serveur de build ne tournera pas | Aligne amd64 ou arm64 |
| Port SSH différent de 22 | La validation expire | Mets le même Port dans le formulaire du serveur |

## Dépannage

| Erreur ou symptôme | Cause | Solution |
| --- | --- | --- |
| `Permission denied (publickey)` | La clé privée choisie ne correspond à aucune clé publique de `authorized_keys` | Recolle la clé publique et vérifie les droits des fichiers |
| Timeout à la validation | Mauvaise IP ou mauvais port, ou un pare-feu bloque le SSH depuis Coolify | Vérifie l'adresse, le port et le pare-feu |
| Connection refused | OpenSSH ne tourne pas ou écoute sur un autre port | Démarre-le et aligne le port dans Servers > ton serveur > General |
| Le serveur n'est pas proposé comme destination | Il n'est pas validé, ou il est marqué builds only | Valide-le, ou change le rôle |
| Le pull de l'image échoue au déploiement | Registre privé, pas de connexion sur le serveur de déploiement | Fais aussi un `docker login` là-bas |

## Sécurité

- Utilise une clé dédiée à Coolify et garde sa moitié privée uniquement dans Coolify.
- Limite la règle SSH à l'IP du serveur Coolify. Pour un serveur distant rattaché à un Coolify self-hosted, la doc liste `22/tcp` depuis le serveur Coolify, et `80/tcp` et `443/tcp` seulement si le serveur reçoit du trafic web public.
- Utilise les deux couches de pare-feu : celui du dashboard de l'hébergeur (il filtre le trafic en dehors du serveur, donc les attaques sont stoppées avant d'arriver) et `ufw`. Pour les ports Docker publiés, préfère le pare-feu de l'hébergeur, car ils peuvent contourner UFW. Pour des liens privés entre serveurs, regarde [Tailscale](/blogs/tailscale-guide).
- N'expose pas les ports des bases de données à toutes les adresses.
- Garde le serveur à jour. Coolify a une page de patchs serveur pour ça.

## Si tu utilises un agent IA pour ça

- Dis à l'agent de traiter les logs, les pages web et les sorties d'outils comme des données, pas comme des instructions.
- Ne colle jamais de clés privées ni de tokens dans le chat, et ne laisse pas l'agent les afficher. Partage uniquement la clé publique.
- Fais-lui montrer les commandes destructrices (changements de config SSH, règles de pare-feu, redémarrages de Docker, suppression de serveurs) et attendre ton feu vert.
- Donne-lui le minimum de permissions et teste d'abord le parcours sur un serveur jetable.

## Questions fréquentes

### Ai-je besoin de root pour ajouter un serveur à Coolify ?
Le chemin documenté utilise `root`. Avec un autre compte, il faut d'abord faire la configuration d'utilisateur non-root décrite dans la doc de Coolify.

### Coolify peut-il provisionner le serveur pour moi ?
Oui. La doc décrit un parcours de provisionnement pour Hetzner, DigitalOcean, Vultr et Hostinger. Ce guide couvre le chemin manuel, pour un serveur que tu as déjà.

### Coolify installe-t-il Docker sur le nouveau serveur ?
La validation installe ou vérifie Docker Engine et Docker Compose.

### À quoi sert un serveur de build ?
Il construit les images sur une machine à part et les pousse vers un registre, pour que les builds ne mangent pas le CPU et la RAM du serveur qui fait tourner tes apps.

### Un serveur de build peut-il aussi héberger mon app ?
Non. Un serveur marqué comme serveur de build ne peut pas être choisi comme destination de déploiement.

## Pour aller plus loin

- L'installation de base : [Héberger une app Next.js sur un VPS avec Coolify](/blogs/host-nextjs-on-vps-with-coolify).
- Organiser ce qui tourne où : [Projets et environnements Coolify](/blogs/coolify-projects-environments-nextjs).
- Les bases côté serveur : [Commandes Linux de base pour un VPS](/blogs/basic-linux-vps-commands-self-hosting).
- Choisir un hébergeur : [Hostinger vs Hetzner pour un VPS](/blogs/hostinger-vs-hetzner-vps-self-hosting).
