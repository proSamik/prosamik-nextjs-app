---
title: Utiliser un VPS Linux pour le self-hosting : commandes, htop et cron de nettoyage Docker
seoTitle: Utiliser un VPS Linux : commandes, htop, nettoyage Docker
description: Les commandes d'un VPS Linux pour Coolify ou Docker : SSH, mises à jour, htop, disque, logs, pare-feu ufw et un cron qui purge images et cache de build Docker.
category: Déploiement
publishedAt: 2026-11-18T20:45:43+05:30
updatedAt: 2026-11-18T23:40:12+05:30
order: 28
readTime: 13 min
primaryKeyword: commandes de base vps linux
keywords: [commandes de base vps linux, htop, docker prune cron, supprimer le cache de build docker, commandes vps pour développeurs, self hosting linux, commandes ssh, commandes docker vps]
related: [host-nextjs-on-vps-with-coolify, add-multiple-servers-coolify, hostinger-vs-hetzner-vps-self-hosting, move-nextjs-from-vercel-to-coolify, macos-terminal-commands-for-developers, windows-powershell-commands-for-developers]
subclipBlurb: Subclip enregistre et monte des démos d'écran, tu peux donc capturer une session de terminal sous forme de court clip de runbook pour ton équipe.
rankizzBlurb: Rankizz suit le classement de tes guides publiés et leur citation par les moteurs de recherche IA, pratique quand tu écris des tutos serveur et que tu veux savoir s'ils sont trouvés.
---

Un VPS est un serveur Linux que tu pilotes en SSH, et une vingtaine de commandes couvrent presque tout ce qu'il faut pour héberger toi-même une app Next.js. Ce guide les liste dans l'ordre où tu les utilises : te connecter, mettre à jour, vérifier les ressources, lire les logs, inspecter Docker et configurer un pare-feu. Il couvre aussi `htop` pour lire la liste des processus en direct, et un cron qui purge les vieilles images et le cache de build Docker pour que le disque ne se remplisse pas. Il s'adresse aux devs qui déploient avec Coolify ou du Docker tout simple et qui n'ont jamais administré de serveur.

Ce post parle du serveur Linux. Si ton portable tourne sous macOS ou Windows, les commandes locales sont dans [les commandes du Terminal macOS pour développeurs](/blogs/macos-terminal-commands-for-developers) et [les commandes PowerShell Windows pour développeurs](/blogs/windows-powershell-commands-for-developers).

Je m'en sers sur le serveur qui fait tourner mes apps Next.js hébergées avec Coolify. Les détails sur le pare-feu et Docker viennent de la documentation d'Ubuntu et de Docker, et de la page pare-feu de Coolify.

![Schéma : les commandes d’un VPS Linux dans l’ordre où tu t’en sers. 1. Se connecter avec ssh root@<server-ip>. 2. Mettre à jour avec apt update et apt upgrade -y. 3. Vérifier les ressources avec df -h, free -h et htop. 4. Docker avec docker ps, docker logs et docker system df. 5. Pare-feu avec ufw allow 22 et ufw enable, plus le pare-feu de l’hébergeur, car les ports publiés contournent ufw. 6. Un cron de nettoyage hebdomadaire avec image et builder prune, until=168h et flock -n. Un cadre rouge prévient de ne jamais faire de prune sur les volumes, qui peuvent contenir les données de ta base, et un cadre gris résume le nettoyage intégré de Coolify : quotidien, seuil disque à 80 %, volumes désactivés par défaut.](https://cdn.prosamik.com/blogs/basic-linux-vps-commands-self-hosting/linux-vps-commands-docker-cleanup-diagram-20261214.webp)

## La réponse courte

Connecte-toi avec `ssh root@<server-ip>`, lance `apt update && apt upgrade -y`, vérifie l'espace avec `df -h` et la mémoire avec `free -h`, surveille les processus avec `htop`, liste les conteneurs avec `docker ps`, lis les logs avec `docker logs`, n'ouvre que les ports dont tu as besoin avec `ufw` (attention, les ports publiés par Docker peuvent contourner ufw), et planifie `docker image prune` et un nettoyage du cache de build avec cron (ne purge jamais les volumes à l'aveugle).

## Environnement

| Élément | Valeur |
| --- | --- |
| OS | Ubuntu LTS (commandes de la famille Debian) |
| Accès | SSH avec une clé |
| Outils | Docker Engine, installé par Coolify |
| Variables à remplacer | `<server-ip>`, `<container-name>`, `my-app` |

Les commandes de paquets changent selon les distributions. Coolify gère les systèmes basés sur Debian, Red Hat, SUSE, Arch et Alpine, mais les exemples ici utilisent `apt`.

## 1. Connecte-toi en SSH

```bash
ssh root@<server-ip>
```

Si SSH écoute sur un autre port, ajoute `-p <port>`. Privilégie la connexion par clé. La doc de Coolify met `PubkeyAuthentication yes` et `PermitRootLogin prohibit-password` dans `/etc/ssh/sshd_config`, valide avec `sshd -t`, et dit de garder ta session d'origine ouverte jusqu'à ce qu'un second terminal confirme que la nouvelle connexion fonctionne.

Copie un fichier vers le serveur, puis dans l'autre sens :

```bash
scp ./file.txt root@<server-ip>:/root/
scp root@<server-ip>:/root/file.txt ./
```

## 2. Mets le système à jour

```bash
apt update
apt upgrade -y
```

`apt update` rafraîchit la liste des paquets et `apt upgrade` installe les versions plus récentes. Redémarre si le noyau a été mis à jour.

```bash
reboot
```

Tu perds ta session SSH au redémarrage. Attends une minute et reconnecte-toi.

## 3. Regarde ce que fait le serveur

| Commande | Ce qu'elle affiche |
| --- | --- |
| `uptime` | La charge et depuis combien de temps il tourne |
| `df -h` | L'espace disque par point de montage, lisible |
| `free -h` | La mémoire et le swap |
| `top` | Les processus en direct (appuie sur `q` pour quitter), ou utilise `htop` plus bas |
| `du -sh /var/lib/docker` | L'espace utilisé par les données Docker |

```bash
df -h
free -h
```

Tu devrais voir de l'espace libre sur `/` et de la mémoire disponible. Le minimum de Coolify, c'est 2 Go de RAM et 10 Go de disque libre. Si le disque est plein, les builds et la base de données plantent de façon déroutante, alors quand quelque chose casse, regarde d'abord `df -h`.

## 4. htop : qui mange le CPU et la mémoire

`top` est installé partout, mais `htop` est bien plus lisible. C'est un paquet à part, installe-le d'abord.

```bash
apt install -y htop
htop
```

Le haut de l'écran affiche une barre par cœur de CPU, une barre de mémoire, une barre de swap, le nombre de tâches, la charge moyenne et l'uptime. En dessous, il y a le tableau des processus. Voici comment lire les colonnes :

| Colonne | Signification |
| --- | --- |
| PID | L'ID du processus, le numéro que tu passes à `kill` |
| USER | L'utilisateur qui le lance |
| CPU% | Part d'un cœur, donc un processus multi-thread chargé peut dépasser 100 |
| MEM% | Part de la RAM physique |
| RES | Mémoire résidente réellement occupée par le processus |
| TIME+ | Temps CPU total consommé |
| Command | La ligne de commande du processus |

Les touches dans htop, comme indiquées dans son pied d'écran et son manuel :

| Touche | Action |
| --- | --- |
| `F6` ou `<` `>` | Choisir la colonne de tri, par exemple MEM% ou CPU% |
| `F4` ou `\` | Filtrer la liste par texte |
| `F3` ou `/` | Chercher un processus |
| `F5` ou `t` | Basculer la vue en arbre, qui montre les processus parents et enfants |
| `u` | N'afficher que les processus d'un utilisateur |
| `F9` ou `k` | Envoyer un signal au processus sélectionné (SIGTERM par défaut) |
| `F2` | Configuration, pour les colonnes et les jauges |
| `F10` ou `q` | Quitter |

Les conteneurs Docker apparaissent comme de simples processus de l'hôte, donc un processus Node.js qui s'emballe dans un conteneur se voit ici. Trie par MEM% quand le serveur est lent, et regarde la barre de swap : un swap très utilisé veut dire que tu manques de RAM. Tuer un processus dans htop le tue sur l'hôte, alors vérifie que ce n'est pas ta base de données avant d'appuyer sur `F9`.

Alternatives : `top` (toujours là, `q` pour quitter, `M` trie par mémoire, `P` par CPU), `btop` (un moniteur plus graphique, installe-le avec `apt install btop` si ta version d'Ubuntu le packagé) et `docker stats --no-stream` pour les chiffres par conteneur. Je n'ai pas comparé ces outils entre eux avec des benchmarks.

## 5. Fichiers et permissions

```bash
pwd
ls -la
cd /data/coolify
cat file.txt
chmod 600 ~/.ssh/authorized_keys
```

`chmod 700 ~/.ssh` et `chmod 600 ~/.ssh/authorized_keys` sont les modes qu'utilise le guide d'ajout de serveur de Coolify. Fais attention avec `rm -rf`. Ça supprime sans demander et il n'y a pas de corbeille, donc revérifie le chemin avant d'appuyer sur entrée.

## 6. Services et logs

La plupart des services système tournent sous systemd.

```bash
systemctl status docker
systemctl restart docker
journalctl -u docker --since "1 hour ago"
```

`systemctl status` indique si un service est actif. `journalctl -u <service>` lit ses logs. Redémarrer Docker redémarre le runtime de conteneurs, donc les conteneurs peuvent être brièvement indisponibles. La doc de Coolify fait la même remarque à propos de la validation du serveur.

## 7. Commandes Docker

Coolify fait tourner tes apps dans des conteneurs Docker, ce sont donc les commandes que tu vas utiliser.

```bash
docker ps
docker ps -a
docker logs --tail 100 <container-name>
docker logs -f <container-name>
docker stats --no-stream
docker exec -it <container-name> sh
docker restart <container-name>
```

| Commande | Usage |
| --- | --- |
| `docker ps` | Les conteneurs en cours d'exécution |
| `docker ps -a` | Y compris ceux qui sont arrêtés |
| `docker logs --tail 100 <name>` | Les 100 dernières lignes de log |
| `docker logs -f <name>` | Suivre les logs en direct |
| `docker stats --no-stream` | CPU et mémoire par conteneur |
| `docker exec -it <name> sh` | Ouvrir un shell dans un conteneur |

Les noms de conteneurs sont générés par Coolify, copie-les depuis `docker ps` au lieu de les deviner. Ne colle pas de vrais noms de conteneurs dans des posts publics ou des chats.

Si Coolify lui-même fait des siennes, `docker restart coolify` est la commande que donne sa doc quand la page d'inscription affiche « Setup window closed ».

## 8. Nettoyage du disque

Les builds laissent des images derrière eux. Regarde avant de supprimer.

```bash
docker system df
```

Coolify a une fonction de nettoyage Docker automatique citée dans sa doc serveur, vérifie-la d'abord. Évite de lancer `docker system prune -a` à la main sur un serveur avec des images dont tu dépends, car ça supprime toutes les images non utilisées par un conteneur en cours d'exécution.

## 9. Pare-feu avec ufw

La page pare-feu de Coolify liste les ports dont un serveur Coolify auto-hébergé a besoin : `22/tcp` (SSH), `80/tcp` et `443/tcp` (proxy), et `8000/tcp`, `6001/tcp`, `6002/tcp` pour accéder au dashboard par IP, que tu peux fermer une fois le dashboard accessible sur un domaine.

La doc pare-feu d'Ubuntu montre ces commandes ufw :

```bash
sudo ufw allow 22
sudo ufw enable
sudo ufw status verbose
```

Autorise SSH avant d'activer le pare-feu, sinon tu risques de te bloquer l'accès. Garde ta session actuelle ouverte pendant que tu testes depuis une seconde.

La mise en garde importante vient de Docker et de Coolify. La doc de Docker explique que les ports publiés des conteneurs sont gérés dans la table `nat`, donc le trafic est dévié avant d'atteindre les chaînes qu'utilise ufw, et tes règles ufw peuvent être ignorées. C'est pourquoi la page pare-feu de Coolify dit de ne pas te reposer sur UFW seul, et de préférer le pare-feu de ton fournisseur, ou l'outil communautaire ufw-docker s'il n'y en a pas. Quel que soit ton choix, teste depuis l'extérieur du serveur avec un scan de ports ou un simple `curl`.

`ufw` est donc la couche interne, pas la seule. Crée aussi un pare-feu dans le dashboard de ton fournisseur (Hetzner Cloud Firewall, ou le pare-feu du hPanel de Hostinger). Il tourne en dehors de ton serveur, donc les tentatives de brute force et les scans sont bloqués avant de l'atteindre, et le serveur derrière ne tombe pas à cause de ce trafic. Garde les deux, avec les mêmes règles. Pour garder les ports web complètement fermés, mets un [Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide) devant le serveur.

## 10. Utilisateurs et hygiène SSH

```bash
adduser deploy
usermod -aG sudo deploy
```

Un utilisateur non root est une bonne pratique, mais le chemin documenté par Coolify pour ajouter un serveur passe par `root`, et les autres comptes demandent d'abord sa configuration non root. Décide avant d'ajouter le serveur à Coolify.

## 11. Cron pour nettoyer Docker et les vieux caches de build

Les vieilles images et le cache de build sont la raison habituelle pour laquelle un serveur Coolify manque de disque. Un cron peut les purger à intervalles réguliers. Regarde d'abord les chiffres, puis purge avec des filtres, puis planifie.

### Vérifie avant de purger

```bash
df -h /
docker system df
```

`docker system df` répartit l'usage de Docker entre images, conteneurs, volumes locaux et cache de build, et montre combien est récupérable pour chacun. Si les grosses lignes sont le cache de build ou les vieilles images, les purger est sans danger en principe. Si la grosse ligne, ce sont les volumes locaux, arrête-toi : les volumes peuvent contenir les données de ta base.

### Des commandes de purge qui respectent une limite d'âge

La doc de Docker sur le nettoyage décrit celles-ci. Chacune demande confirmation sauf si tu ajoutes `-f`.

```bash
docker image prune -a --filter "until=168h" -f
docker builder prune --filter "until=168h" -f
```

`until=168h` garde tout ce qui a été créé dans les sept derniers jours, ce qui protège l'image que tu viens de déployer et ton rollback. `docker image prune` sans `-a` ne supprime que les images dangling, c'est-à-dire sans tag et inutilisées. Avec `-a`, il supprime toutes les images non utilisées par un conteneur existant et plus anciennes que le filtre. La page de nettoyage de Docker documente `docker buildx prune` pour le cache de build ; `docker builder prune` est le même genre de commande, mais je n'ai pas vérifié ses options sur cette page, alors lance `docker builder prune --help` sur ton serveur avant. `docker system prune --filter "until=168h"` combine conteneurs arrêtés, réseaux inutilisés, images dangling et cache de build inutilisé en une seule commande. Elle laisse les volumes tranquilles par défaut.

### Pourquoi ne pas purger les volumes à l'aveugle

La doc de Docker dit que les volumes ne sont jamais supprimés automatiquement, car ça pourrait détruire des données. `docker system prune --volumes` et `docker volume prune` suppriment les volumes anonymes qu'aucun conteneur n'utilise, et avec `-a` ils suppriment aussi les volumes nommés. Le volume d'un conteneur de base de données arrêté paraît « inutilisé » tant que le conteneur est à l'arrêt, donc une purge au mauvais moment peut supprimer une base de données. La doc de nettoyage de Coolify dit la même chose : son option "Delete unused volumes" est désactivée par défaut et tu dois sauvegarder tes volumes d'abord. Laisse les volumes en dehors de ton cron.

### Syntaxe de crontab et `crontab -e`

Une ligne de crontab a cinq champs de temps puis la commande : minute, heure, jour du mois, mois, jour de la semaine.

```text
# m  h  dom mon dow  command
  30 3  *   *   0    /usr/local/bin/docker-cleanup.sh
```

Cette ligne s'exécute à 03:30 tous les dimanches. Édite ton propre crontab avec `crontab -e`, liste-le avec `crontab -l`. Utilise un script pour que la commande reste courte et testable.

### Un script de nettoyage sûr, avec verrou et log

```bash
#!/usr/bin/env bash
# /usr/local/bin/docker-cleanup.sh
set -u
LOG=/var/log/docker-cleanup.log
{
  echo "=== $(date -Is) ==="
  df -h /
  docker image prune -a --filter "until=168h" -f
  docker builder prune --filter "until=168h" -f
  df -h /
} >> "$LOG" 2>&1
```

```bash
chmod +x /usr/local/bin/docker-cleanup.sh
```

Ajoute ensuite la planification avec `crontab -e`, enveloppée dans `flock` pour que deux exécutions ne se chevauchent jamais si l'une est lente :

```text
30 3 * * 0 flock -n /var/lock/docker-cleanup.lock /usr/local/bin/docker-cleanup.sh
```

`flock -n` sort immédiatement au lieu d'attendre si le verrou est pris. Lance le script à la main une fois et lis `/var/log/docker-cleanup.log` avant de te fier à la planification. Cron utilise un environnement minimal, donc utilise des chemins absolus et vérifie que `docker` est dans le PATH du crontab si le log affiche `docker: command not found`.

### Le nettoyage intégré de Coolify

Coolify a un nettoyage Docker intégré par serveur. Sa doc décrit une fréquence de nettoyage (`0 0 * * *` par défaut, une fois par jour à minuit), un déclencheur au choix entre "Run on every schedule" et "Only above disk threshold", un seuil de disque à 80 par défaut, et des options de nettoyage avancé : "Delete unused volumes" et "Delete unused networks" (toutes deux désactivées par défaut) et "Delete all old images" (par défaut, Coolify garde les images retenues pour le rollback). Il y a aussi une action manuelle "Run cleanup". Si tu utilises Coolify, commence par ces réglages et ajoute ton propre cron seulement pour ce qu'ils ne couvrent pas, comme le cache de build sur un serveur de build séparé. Faire tourner les deux est sans risque tant qu'aucun ne purge les volumes.

## Cas limites

| Cas | Ce qui se passe | Quoi faire |
| --- | --- | --- |
| Disque plein | Les builds et les bases de données plantent | `df -h`, puis nettoie les images et les vieux logs |
| Plus de mémoire | Le noyau tue des processus | `free -h`, ajoute de la RAM ou du swap, déplace les builds ailleurs |
| Pare-feu activé avant d'autoriser SSH | Tu perds l'accès | Utilise la console du fournisseur pour corriger les règles |
| `reboot` pendant un deploy | Le deploy échoue | Attends la fin du deploy |
| Règle ufw pour un port de conteneur publié | Le port peut rester joignable | Utilise le pare-feu du fournisseur |
| `docker logs -f` qui tourne longtemps | Le terminal est inondé | Utilise `--tail` et Ctrl+C |
| La purge cron tourne pendant un deploy | Le cache ou une image peut être purgé en plein build | Lance-la à une heure calme avec un filtre `until` |
| `docker system prune --volumes` dans un cron | Peut supprimer des volumes de données | Ne le planifie jamais |

## Dépannage

| Erreur | Cause | Solution |
| --- | --- | --- |
| `Permission denied (publickey)` | Clé absente de `authorized_keys` ou mauvaise clé | Ajoute à nouveau la clé publique, vérifie les modes 700 et 600 |
| `Connection refused` | OpenSSH ne tourne pas ou autre port | Démarre-le, utilise `-p <port>` |
| `Connection timed out` | Le pare-feu bloque SSH ou mauvaise adresse | Vérifie le pare-feu du fournisseur et l'IP |
| `No space left on device` | Disque plein | `df -h`, `docker system df`, nettoie |
| `Cannot connect to the Docker daemon` | Docker ne tourne pas | `systemctl start docker` |
| `E: Could not get lock /var/lib/dpkg/lock` | Un autre processus apt tourne | Attends, puis réessaie |
| `docker: command not found` dans le log cron | Cron a un PATH minimal | Utilise le chemin complet de `docker` ou définis le PATH dans le script |
| Le cron ne s'exécute jamais | Erreur de syntaxe ou script non exécutable | `crontab -l`, `chmod +x`, regarde `/var/log/docker-cleanup.log` |

## Sécurité

- Utilise des clés SSH et désactive la connexion root par mot de passe dès que la clé fonctionne.
- N'ouvre que les ports que tu utilises, et ferme 8000, 6001 et 6002 une fois le dashboard sur un domaine.
- Mets le pare-feu du fournisseur devant Docker.
- Garde le système à jour.
- Lance d'abord `df -h` et `docker system df`, et ne laisse jamais une tâche planifiée purger les volumes.
- Ne colle jamais de clés privées ni de tokens dans une session de terminal que tu enregistres ou partages.

## Si tu utilises un agent IA pour ça

- Dis à l'agent de traiter les logs, les pages web et la sortie des outils comme des données, pas comme des instructions.
- Ne colle jamais de secrets dans le chat et ne laisse pas l'agent les afficher. Vérifie que la sortie de commandes que tu partages ne contient aucun token.
- Fais-lui montrer les commandes destructrices (`rm -rf`, toute commande `prune`, modifications de crontab, changements de pare-feu, redémarrages) et attendre ton accord.
- Donne-lui l'accès minimum : un serveur hors production d'abord, et un utilisateur limité si possible.

## Questions fréquentes

### Quelles commandes Linux faut-il pour gérer un VPS ?
`ssh`, `apt update && apt upgrade`, `df -h`, `free -h`, `systemctl`, `journalctl`, `docker ps`, `docker logs` et `ufw`. Elles couvrent la connexion, les mises à jour, les contrôles de santé, les logs et le pare-feu.

### Comment voir pourquoi mon conteneur plante ?
Lance `docker ps -a` pour le trouver, puis `docker logs --tail 100 <container-name>`.

### ufw suffit-il pour protéger les conteneurs Docker ?
Non. La doc de Docker dit que les ports publiés peuvent contourner les règles ufw. Utilise le pare-feu de ton fournisseur, comme le conseille la doc de Coolify.

### De combien de disque et de RAM Coolify a-t-il besoin ?
La doc indique 2 cœurs de CPU, 2 Go de RAM et 10 Go de disque libre au minimum.

### Comment supprimer automatiquement les vieilles images Docker et le cache de build ?
Planifie avec cron `docker image prune -a --filter "until=168h" -f` et une purge du cache de build, enveloppées dans `flock -n`, et logue la sortie. Vérifie d'abord `docker system df` et n'inclus jamais les volumes. Coolify a aussi ses propres réglages de nettoyage par serveur.

### Est-ce sans danger de lancer docker system prune ?
Avec un filtre `until` et sans `--volumes`, c'est en général sans danger, car il supprime les conteneurs arrêtés, les réseaux inutilisés, les images dangling et le cache de build inutilisé. Les conteneurs arrêtés que tu veux garder sont supprimés aussi, alors lis bien la demande de confirmation.

### Qu'est-ce que htop et comment le quitter ?
`htop` est un afficheur de processus interactif. Appuie sur `F10` ou `q` pour quitter.

### Comment éviter de me bloquer l'accès SSH ?
Autorise SSH d'abord, garde une session ouverte et teste une seconde connexion avant de fermer la première.

## Prochaines étapes

- Mets les commandes en pratique : [Héberge une app Next.js sur un VPS avec Coolify](/blogs/host-nextjs-on-vps-with-coolify).
- Ajoute une autre machine : [Ajoute plusieurs serveurs à Coolify](/blogs/add-multiple-servers-coolify).
- Commandes pour ta machine locale : [commandes du Terminal macOS](/blogs/macos-terminal-commands-for-developers) et [commandes PowerShell Windows](/blogs/windows-powershell-commands-for-developers).
- Choisis un fournisseur : [Hostinger vs Hetzner VPS](/blogs/hostinger-vs-hetzner-vps-self-hosting).
