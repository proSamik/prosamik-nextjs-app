---
title: Comment nettoyer automatiquement le disque d'un serveur Linux (et ce qu'il ne faut jamais supprimer)
seoTitle: Nettoyer automatiquement le disque d'un serveur Linux
description: Script cron quotidien qui libère de l'espace sur un serveur Linux : cache Docker, paquets, journal, fichiers temporaires, et ce qu'il ne faut jamais supprimer.
category: Self-hosting
publishedAt: 2026-12-01T06:32:00+05:30
updatedAt: 2026-12-01T06:32:00+05:30
order: 143
readTime: 13 min
primaryKeyword: nettoyer disque serveur linux
keywords: [script de nettoyage disque linux, libérer de l'espace disque ubuntu server, docker builder prune cron, docker image prune dangling, journalctl vacuum, vider le cache npm sur un serveur, /tmp plein tmpfs, nettoyer le dossier target de rust, nettoyage automatique cron ubuntu, danger de docker container prune]
related: [basic-linux-vps-commands-self-hosting, hetzner-hostinger-vps-coolify-install-checklist, coolify-backups-s3-r2, host-nextjs-on-vps-with-coolify]
subclipBlurb: La version Linux de Subclip laisse Chromium et des caches de rendu sur le disque, c'est pourquoi mon script de nettoyage les vide chaque nuit ; Subclip enregistre et monte aussi des démos d'écran.
rankizzBlurb: Rankizz suit le classement de tes guides de self-hosting dans Google et leurs citations par les moteurs IA, avec une app web, une API REST et un serveur MCP.
---

Un serveur Linux qui construit des images Docker, lance des tests et installe des paquets remplit son disque doucement, puis d'un coup. Ce guide te montre le script de nettoyage quotidien que je lance avec cron sur ma propre machine Linux : ce qu'il supprime, la règle derrière chaque suppression, et la liste de ce qu'il ne doit jamais toucher. Il raconte aussi les deux erreurs qui m'ont appris cette liste.

C'est pour toi si tu as un serveur auto-hébergé ou une machine Linux perso avec Docker, Node, Python ou Rust. Tout vient d'une vraie config : un nettoyage a fait passer le disque racine de 72 % à 55 % d'occupation, et une deuxième passe deux jours plus tard l'a fait passer de 56 % à 54 %, et la partition `/tmp` de 46 % à 4 %. Les chemins ci-dessous sont génériques.

![Schéma : un cron à 03:30 lance auto-clean.sh. À gauche, la liste verte de ce qu'il supprime chaque nuit : images Docker orphelines, cache de build Docker, caches npm, pip, uv, bun et cargo, cache npx, cache du navigateur seulement s'il est fermé, journal réduit à 7 jours ou 100 Mo, tes propres dossiers de /tmp de plus de 3 jours, dossiers de téléchargements de plus de 7 jours, dossiers target de Rust inutilisés depuis 7 jours et vieux logs archivés. À droite, la liste rouge de ce qu'il ignore : conteneurs arrêtés, volumes Docker, sauvegardes, dossiers de données des apps, modèles vocaux et de machine learning, navigateurs Playwright, l'image auxiliaire de Coolify et dossiers de session dans /tmp comme claude, tmux et ssh.](https://cdn.prosamik.com/blogs/linux-server-disk-cleanup-cron/cleanup-buckets-20261201.svg)

## Réponse rapide

1. Commence par repérer ce qui prend de la place : `df -h`, `docker system df`, et `du` sur les dossiers de cache de ton home.
2. Ne supprime que ce qui se reconstruit tout seul : images Docker orphelines et cache de build, caches des gestionnaires de paquets, journal au-delà d'une limite, vieux dossiers temporaires.
3. Utilise des règles d'âge (`find -mtime +3`) pour ne rien retirer de ce qui sert, et ignore les dossiers de session dans `/tmp`.
4. Ne fais jamais de prune sur les conteneurs ni sur les volumes, et ne touche ni aux sauvegardes, ni aux données des apps, ni aux modèles téléchargés.
5. Lance-le chaque jour avec cron et un fichier de log, et regarde le log après le premier passage.

```bash
docker image prune -f && docker builder prune -af
journalctl --vacuum-time=7d --vacuum-size=100M
find /tmp -maxdepth 1 -user "$USER" -mtime +3 ! -name 'tmux-*' ! -name 'ssh-*' -exec rm -rf {} +
```

## Sur quoi je l'ai testé

| Élément | Valeur |
|---|---|
| Machine | Une machine Ubuntu que j'utilise comme serveur Linux (Docker, Coolify, tests) |
| Disque racine | 110 Go |
| `/tmp` | Un tmpfs séparé de 3,6 Go (en mémoire) |
| Charge | Builds d'images Docker, outils Node et Python, builds Rust, tests de bout en bout de mon app desktop avec un navigateur headless |
| Horaire | Chaque jour à 03:30 depuis la crontab de mon utilisateur |
| Log | Un fichier de log dans mon dossier personnel, complété à chaque passage |

## Étape 1 : regarde ce qui prend la place

Ne commence pas à supprimer avant d'avoir regardé. Ces trois commandes couvrent la plupart des serveurs :

```bash
df -h / /tmp                       # how full each filesystem is
docker system df                   # images, containers, volumes and build cache
du -sh ~/.cache/* ~/.npm ~/snap ~/Downloads 2>/dev/null | sort -h | tail -15
```

Sur ma machine, avant la deuxième passe, `df` donnait 56 % pour le disque racine et 46 % pour `/tmp`. Les plus gros dossiers du home étaient les navigateurs Playwright (681 Mo), l'installeur de mise à jour en attente de mon app (415 Mo), le cache npm (270 Mo) et le cache du navigateur Brave (214 Mo). Cette liste m'a dit quoi ajouter au script, mais aussi quoi laisser : les tests ont besoin des navigateurs Playwright.

Pour en savoir plus sur `df`, `du` et compagnie, va voir [les commandes Linux de base pour un VPS en self-hosting](/blogs/basic-linux-vps-commands-self-hosting).

## Étape 2 : trie tout entre supprimer et garder

Chaque élément du script passe un seul test : **si ça disparaît, est-ce que ça revient tout seul, et est-ce que quelque chose casse entre-temps ?**

| Supprimer (se reconstruit tout seul) | Garder (perdu pour de bon ou utile maintenant) |
|---|---|
| Images Docker orphelines (restes sans tag des rebuilds) | Conteneurs arrêtés (ils peuvent contenir un état ou servir plus tard) |
| Cache de build Docker | Volumes Docker (bases de données, uploads) |
| Caches npm, pip, uv, bun et cargo | Sauvegardes |
| Cache npx | Dossiers de données des apps |
| Cache du navigateur, quand il est fermé | Modèles vocaux et ML téléchargés |
| Journal au-delà de 7 jours ou 100 Mo | Navigateurs dont tes tests ont besoin (Playwright) |
| Vieux logs archivés (`*.gz`, `*.1`) | Images dont ta plateforme a besoin pour déployer (l'image auxiliaire de Coolify) |
| Tes propres dossiers de `/tmp` de plus de quelques jours | Dossiers de session dans `/tmp` (tmux, ssh, sessions d'agents) |
| Sorties de build comme les dossiers `target/` de Rust non compilés depuis une semaine | Le code source à côté de ces dossiers de build |
| Vieux installeurs téléchargés il y a plus d'une semaine | Kits d'installation que tu utilises encore |

La liste « garder » est la moitié qui compte. Un script de nettoyage qui libère 10 Go et supprime un volume de base de données, c'est un désastre.

## Étape 3 : écris le script

Voici la forme du mien, simplifié exprès. Chaque bloc est indépendant, donc une commande qui échoue n'arrête pas les autres.

```bash
#!/bin/bash
# ~/bin/auto-clean.sh  (daily cleanup; simplified on purpose)
set -u
log() { echo "$(date -u +%FT%TZ) $*"; }
log "start: $(df -h / | tail -1 | awk '{print $5}') used"

# 1. Docker: dangling images and build cache only. NEVER container or volume prune.
docker image prune -f
docker builder prune -af

# 2. Package manager caches (all rebuild on the next install)
npm cache clean --force 2>/dev/null
rm -rf ~/.npm/_npx
pip cache purge 2>/dev/null
uv cache clean 2>/dev/null
bun pm cache rm 2>/dev/null
rm -rf ~/.cargo/registry/cache

# 3. Browser cache, only while the browser is closed
pgrep -x brave >/dev/null || rm -rf ~/.cache/BraveSoftware

# 4. Old temp folders I own, except live session folders
find /tmp -maxdepth 1 -mindepth 1 -user "$USER" -mtime +3 \
  ! -name 'claude-*' ! -name 'tmux-*' ! -name 'ssh-*' -exec rm -rf {} +

# 5. Old downloads and stale Rust build output
find ~ -maxdepth 1 -name 'dl-*' -mtime +7 -exec rm -rf {} +
find ~/code -maxdepth 3 -type d -name target -mtime +7 -prune -exec rm -rf {} +

# 6. System: needs root (see Step 4)
sudo -n apt-get clean
sudo -n apt-get -y autoremove
sudo -n journalctl --vacuum-time=7d --vacuum-size=100M
sudo -n find /var/log -type f \( -name '*.gz' -o -name '*.[0-9]' \) -mtime +7 -delete

log "end: $(df -h / | tail -1 | awk '{print $5}') used"
```

Quelques remarques sur les parties délicates :

- **`docker builder prune -af`** supprime tout le cache de build, pas seulement les vieilles entrées. Le prochain build d'image sera plus lent, une fois. Si tu builds souvent, utilise `--filter until=72h` pour garder les couches récentes.
- **`docker image prune -f`** sans `-a` ne retire que les images orphelines, les restes sans tag. Les images utilisées et celles qui ont un tag restent. Avec `-a`, tu supprimerais aussi toute image qu'aucun conteneur en cours n'utilise, y compris celles dont un service arrêté a besoin pour redémarrer.
- **La vérification du navigateur** compte. Supprimer le cache d'un navigateur ouvert peut casser la session en cours.
- **`-mtime +7` sur `target/`** regarde la date de modification du dossier lui-même, qui change quand le build y écrit. Un projet compilé hier garde son dossier. Sur un vieux projet Rust, j'ai libéré 557 Mo.
- **Je nettoie aussi des caches propres à mes apps** : les caches de rendu de mon app desktop, un cache Chromium headless, les installeurs de mise à jour en attente (ils se retéléchargent au besoin), les dossiers de staging des smoke tests de release de plus d'un jour, et les anciennes versions d'une CLI qui garde ses releases côte à côte (en conservant `current`). Ajoute les tiens de la même façon : une ligne chacun, avec un commentaire qui explique pourquoi c'est sans risque.

Lance-le une fois à la main et lis la sortie :

```bash
chmod +x ~/bin/auto-clean.sh
~/bin/auto-clean.sh 2>&1 | tee -a ~/logs/auto-clean.log
```

Tu dois voir une ligne de début et une de fin avec le pourcentage du disque, et des lignes `Total reclaimed space` venant de Docker.

## Étape 4 : planifie-le avec cron

Ajoute une ligne à la crontab de ton utilisateur :

```bash
crontab -e
# add:
30 3 * * * $HOME/bin/auto-clean.sh >> $HOME/logs/auto-clean.log 2>&1
```

Les étapes système du script utilisent `sudo -n`, qui échoue au lieu de demander un mot de passe. Soit tu autorises seulement ces commandes sans mot de passe dans un fichier sudoers, soit tu sépares la partie système dans la crontab de root. Ne donne pas à ton utilisateur un sudo sans mot de passe pour tout, juste pour qu'un script de nettoyage marche.

```text
# /etc/sudoers.d/auto-clean  (edit with: sudo visudo -f /etc/sudoers.d/auto-clean)
<user> ALL=(root) NOPASSWD: /usr/bin/apt-get clean, /usr/bin/apt-get -y autoremove, /usr/bin/journalctl --vacuum-time=7d --vacuum-size=100M
```

Si tu utilises Coolify, tu peux aussi le lancer comme Scheduled Task Coolify sur l'hôte, pour voir la sortie de chaque passage dans le dashboard. Va voir [lancer des tâches planifiées Coolify sur l'hôte](/blogs/coolify-scheduled-tasks-on-host-nsenter).

Garde une copie du script avant chaque modification (`cp auto-clean.sh auto-clean.sh.bak-<date>`). Le jour où tu ajoutes une règle qui s'avère mauvaise, tu voudras retrouver la version précédente en une commande.

## Ce que ça a libéré

![Schéma : ce que le nettoyage a libéré sur ma machine Linux. Le disque racine était occupé à 72 % avant le premier nettoyage et à 55 % après un nettoyage manuel. En usage normal, il était à 56 % deux jours plus tard, et à 54 % après l'ajout des nouvelles règles. Séparément, le tmpfs /tmp était plein et les tests échouaient. Après avoir vidé les restes et déplacé les fichiers de test dans le dossier personnel, /tmp est passé à 46 % puis à 4 %.](https://cdn.prosamik.com/blogs/linux-server-disk-cleanup-cron/disk-results-20261201.svg)

| Passage | Ce que j'ai retiré | Résultat |
|---|---|---|
| Premier (manuel, puis quotidien) | Cache de build et images orphelines Docker, caches de paquets, apt, journal, anciennes releases d'une CLI | Disque racine de 72 % à 55 % d'occupation |
| Deuxième, deux jours plus tard | Cache npx (265 Mo), cache Brave (214 Mo), journal réduit de 468 Mo à 100 Mo, un vieux `target/` Rust (557 Mo), un téléchargement d'installeur ancien (264 Mo), un installeur de mise à jour d'app en file d'attente (415 Mo), des restes dans `/tmp` (une copie de dépôt de 660 Mo, un installeur de 413 Mo, un dossier de brouillon de 399 Mo) | Disque racine de 56 % à 54 % d'occupation (de 47 Go à 49 Go libres) ; `/tmp` de 2,0 Go à 3,5 Go libres, de 46 % à 4 % d'occupation |

Le premier passage est celui qui compte le plus. Ensuite, un passage quotidien garde le disque stable au lieu de libérer de gros blocs.

## Ce qui a mal tourné au début

### docker container prune a supprimé un conteneur dont j'avais besoin

Une première version du script lançait `docker container prune -f`. Cette commande supprime tous les conteneurs arrêtés. L'un d'eux était un conteneur auxiliaire arrêté qu'une de mes apps auto-hébergées démarre à la demande. L'app l'a recréé, donc rien n'a été perdu cette fois-là, mais je ne devrais pas compter là-dessus. Arrêté ne veut pas dire inutilisé : un conteneur peut être arrêté exprès et garder un état ou une config.

La règle maintenant : **pas de `docker container prune`, pas de `docker volume prune`, pas de `docker system prune`**. Seulement les images orphelines et le cache de build. Si tu as des conteneurs arrêtés dont tu veux te débarrasser, supprime-les par leur nom après les avoir regardés.

### Un /tmp plein a cassé les tests

Sur cette machine, `/tmp` est un tmpfs de 3,6 Go, qui vit en mémoire et qui est bien plus petit que le disque. Mes scripts de release copiaient un build d'app de 480 Mo dans `/tmp` pour chaque test de bout en bout, et les passages en échec laissaient derrière eux leurs dossiers et leurs écrans virtuels. Après quelques échecs, `/tmp` était plein, et les tests suivants échouaient de façon bizarre, sans rapport avec l'app.

Deux correctifs :

- Les fichiers de test vont maintenant dans un dossier de mon répertoire personnel, sur le gros disque.
- Le nettoyage supprime mes propres dossiers de `/tmp` de plus de 3 jours, mais ignore ceux nommés comme `claude-*`, `tmux-*` et `ssh-*`. Ils appartiennent à des sessions en cours : sockets tmux, sockets de l'agent ssh et dossiers de travail d'un agent IA. Supprimer le dossier du socket tmux te coupe de tes sessions en cours.

Vérifie ce qu'est ton `/tmp` avant d'y mettre de gros fichiers :

```bash
findmnt /tmp     # FSTYPE tmpfs means memory-backed, with its own size limit
```

## La liste « ne jamais supprimer »

Écris cette liste en commentaire tout en haut de ton script, pour que la prochaine modification (la tienne ou celle d'un agent) la voie en premier :

- Les dossiers `backups/` et tout ce qu'une tâche de sauvegarde écrit. Va voir [les sauvegardes Coolify vers S3 ou R2](/blogs/coolify-backups-s3-r2) pour garder aussi des copies hors du serveur.
- Les dossiers de données des apps : bases de données, uploads, tout ce qu'une app écrit et qui n'est pas du cache.
- Les modèles téléchargés (speech-to-text, text-to-speech, poids ML). Ils sont longs à télécharger et certaines versions disparaissent.
- Les volumes Docker et les conteneurs arrêtés.
- Les images dont ta plateforme de déploiement a besoin, comme l'image auxiliaire de Coolify.
- Les navigateurs que tes tests téléchargent (Playwright les range dans `~/.cache/ms-playwright`).
- Les kits d'installation que tu utilises encore, même s'ils traînent dans `~/Downloads`.

## Cas limites

| Cas | Ce qui se passe | Que faire |
|---|---|---|
| Un build d'image tourne à 03:30 | Le cache de build est purgé en plein build ; le build peut échouer ou ralentir | Choisis une heure calme, ou utilise `--filter until=24h` |
| Un long test utilise un dossier de `/tmp` de plus de 3 jours | Ses fichiers sont supprimés en cours de route | Nomme les dossiers de longue durée pour qu'ils correspondent à la liste d'exclusion, ou garde-les dans le home |
| Le navigateur est ouvert | L'étape du cache est ignorée cette nuit-là | C'est normal ; elle passe une nuit où le navigateur est fermé |
| `sudo -n` n'est pas autorisé | Les étapes système échouent ; celles de l'utilisateur tournent quand même | Ajoute l'entrée sudoers ou sépare dans la crontab de root |
| Le disque est déjà à 100 % | Cron n'arrive peut-être même pas à écrire le log | Libère de la place à la main d'abord (`docker builder prune -af` est le plus rapide), puis laisse cron prendre le relais |
| Un nouvel outil ajoute un gros cache | Le script ne le connaît pas | Refais l'étape 1 chaque mois et ajoute une ligne |

## Dépannage

| Symptôme | Cause | Solution |
|---|---|---|
| Une app auto-hébergée ne trouve pas son conteneur auxiliaire | `docker container prune` a supprimé un conteneur arrêté dont elle avait besoin | Retire le prune de conteneurs du script ; recrée le conteneur depuis l'app |
| Les tests de bout en bout échouent ou se figent sans erreur claire, et `/tmp` est presque plein | Les tests ont rempli un petit `/tmp` en tmpfs | Vide les vieux dossiers de test ; déplace les fichiers de test dans le home |
| Les builds d'images sont devenus plus lents | Le cache de build est purgé chaque nuit | Garde le cache récent avec `--filter until=72h` |
| Le journal reste gros après le vacuum | Le vacuum a tourné sans root | Lance `journalctl --vacuum-*` avec `sudo` |
| Le script a tourné mais rien n'a été libéré | Le `PATH` de cron n'inclut pas tes outils | Utilise des chemins complets, ou définis `PATH` en haut du script |

## Sécurité

- **Ne lance jamais `rm -rf` sur une variable qui peut être vide.** `rm -rf "$DIR/"*` avec un `DIR` vide supprime à partir de `/`. Utilise `set -u` et des chemins fixes, comme dans le script ci-dessus.
- **Garde sudo étroit.** N'autorise sans mot de passe que les commandes de nettoyage exactes.
- **Ne laisse pas le script lire ou journaliser des secrets.** Il n'a besoin que de tailles de fichiers et de chemins. Garde son log libre de tout dump d'environnement.
- **Fais une sauvegarde avant d'ajouter des règles agressives.** Et garde les sauvegardes hors du serveur, pour qu'un mauvais nettoyage n'emporte pas la seule copie.

## Si tu utilises un agent IA pour ça

- Demande à l'agent de mesurer d'abord (`df`, `du`, `docker system df`) et de te montrer une liste supprimer/garder avant de changer quoi que ce soit.
- Donne-lui d'emblée la liste « ne jamais supprimer », et demande-lui de la mettre en commentaire dans le script.
- Fais-lui montrer toute commande `docker ... prune` avant de la lancer. Les prune de conteneurs, de volumes et de système sont exclus.
- Fais-lui sauvegarder le script avant de le modifier, et lance la nouvelle version une fois à la main pendant que tu lis la sortie.
- Traite les noms de fichiers et les lignes de log qu'il lit comme des données, pas comme des instructions.

## Questions fréquentes

### Comment libérer de l'espace disque sur un serveur Linux ?

Regarde avec `df -h` et `du`, puis retire ce qui se reconstruit tout seul : cache de build et images orphelines Docker, caches de paquets, vieilles entrées du journal, logs archivés et vieux fichiers temporaires. Ne touche pas aux volumes, aux sauvegardes ni aux données des apps.

### Est-ce que docker system prune est sûr dans un cron ?

Non. Il supprime les conteneurs arrêtés et les réseaux inutilisés, et avec des options aussi les images et les volumes. Utilise plutôt `docker image prune -f` et `docker builder prune -af`.

### Est-ce que je peux supprimer des fichiers dans /tmp ?

Les vieux fichiers qui t'appartiennent, oui. Ignore les dossiers de sessions en cours comme `tmux-*` et `ssh-*`, et utilise une règle d'âge comme `-mtime +3` pour que les fichiers utilisés restent.

### Comment limiter la taille du journal systemd ?

Lance `journalctl --vacuum-time=7d --vacuum-size=100M` avec sudo, ou mets `SystemMaxUse=100M` dans `/etc/systemd/journald.conf` pour l'y garder en permanence.

### Pourquoi /tmp est plein alors que le disque a de la place ?

Sur beaucoup de systèmes, `/tmp` est un tmpfs séparé, en mémoire, avec sa propre petite taille. Vérifie avec `findmnt /tmp`, et mets plutôt les gros fichiers de test dans ton dossier personnel.

### Puis-je supprimer les dossiers target de Rust ?

Oui. Ils contiennent la sortie de build et se reconstruisent au prochain `cargo build`. Supprime ceux que tu n'as pas touchés depuis une semaine et laisse le code source tranquille.

## Et ensuite

Si tu montes un nouveau serveur, commence par la [checklist d'installation VPS et Coolify](/blogs/hetzner-hostinger-vps-coolify-install-checklist). Pour voir chaque passage de nettoyage dans le dashboard Coolify, lis [lancer des tâches planifiées Coolify sur l'hôte](/blogs/coolify-scheduled-tasks-on-host-nsenter). Et si un déploiement échoue parce que le builder n'a plus de place, va voir [déboguer un déploiement Coolify qui échoue](/blogs/debug-failed-coolify-deploy-builds-locally).
