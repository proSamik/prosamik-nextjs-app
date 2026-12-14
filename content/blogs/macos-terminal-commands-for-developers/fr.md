---
title: Utiliser le Terminal de macOS : les commandes essentielles pour les devs
seoTitle: Commandes du Terminal macOS pour développeurs
description: Les commandes du Terminal macOS que les devs utilisent chaque jour : fichiers, processus avec top, réseau, ssh, df et du, Homebrew, nettoyage, cron vs launchd.
category: Deployment
publishedAt: 2026-11-18T23:32:44+05:30
updatedAt: 2026-11-18T23:39:27+05:30
order: 47
readTime: 12 min
primaryKeyword: commandes terminal mac
keywords: [commandes terminal mac, terminal mac pour développeurs, commandes zsh, commandes homebrew, launchd vs cron, commande ssh mac]
related: [basic-linux-vps-commands-self-hosting, ssh-into-linux-vm-from-mac, windows-powershell-commands-for-developers, host-nextjs-on-vps-with-coolify]
subclipBlurb: Subclip enregistre et monte des démos d'écran : tu captures une session Terminal une fois et tu en fais un court clip de mode d'emploi pour un collègue.
rankizzBlurb: Rankizz suit le classement de tes guides et leurs citations dans les moteurs de recherche IA, utile quand tu maintiens une page de référence comme un aide-mémoire de commandes.
---

Si tu gères un VPS depuis un Mac, tu connais déjà les commandes Linux du serveur. Le Mac, lui, est un autre système : le shell est zsh, les outils viennent de BSD, et certains utilitaires Linux se comportent différemment ou n'existent tout simplement pas. Ce guide rassemble les commandes du Terminal macOS qu'un dev utilise tous les jours, dans le même ordre que l'article sur les [commandes Linux de base pour un VPS](/blogs/basic-linux-vps-commands-self-hosting) : fichiers, processus, réseau, ssh, disque, Homebrew, nettoyage du cache et tâches planifiées.

Il te faut un Mac avec l'app Terminal (Applications, Utilitaires, Terminal). Rien ici ne demande `sudo`, sauf mention contraire.

![Schéma : une carte des groupes de commandes du Terminal macOS de ce guide, autour de zsh et du userland BSD. Fichiers avec ls -la et cp -R, processus avec top et kill, ports avec lsof -i, tests réseau avec ping, curl, dig et nc, ssh avec ssh-keygen et ssh-add, espace disque avec df, du et ncdu, entretien avec Homebrew et tâches planifiées avec cron ou launchd. Commence par xcode-select --install, puis Homebrew.](https://cdn.prosamik.com/blogs/macos-terminal-commands-for-developers/macos-terminal-command-groups-diagram-20261214.webp)

## Réponse rapide

Utilise `ls`, `cd`, `cp`, `mv` et `rm` pour les fichiers, `top` ou `ps aux` pour les processus, `lsof -i :3000` pour voir qui occupe un port, `ssh` pour joindre un serveur, `df -h` et `du -sh` pour le disque, et `brew` pour les paquets. Pour les tâches planifiées sur Mac, Apple recommande `launchd` plutôt que `cron`.

```bash
ls -la                  # list files, including hidden
top -o cpu              # live processes sorted by CPU
lsof -i :3000           # who is using port 3000
df -h                   # disk space per volume
du -sh ~/Library/Caches # size of one folder
brew update && brew upgrade
ncdu ~                  # find what is eating disk space
```

## Environnement

| Élément | Valeur |
| --- | --- |
| Shell | zsh (le shell de connexion par défaut sur les macOS récents) |
| Terminal | Terminal.app ou n'importe quel émulateur de terminal |
| Gestionnaire de paquets | Homebrew (à installer séparément) |
| Userland | Outils BSD, donc certaines options diffèrent de GNU/Linux |
| Cible distante | N'importe quel VPS Linux accessible en ssh |

## Installer les bases

Le Terminal et zsh sont déjà sur ton Mac. Installe d'abord Homebrew, puis les outils utilisés dans ce guide. Vérifie la commande d'installation sur le site de Homebrew avant de la lancer, car elle télécharge et exécute un script.

```bash
# 1. Command line tools (git, make, clang)
xcode-select --install

# 2. Homebrew: copy the current one-line installer from brew.sh, then confirm
brew --version

# 3. Handy tools used below
brew install htop ncdu wget
```

`htop` est un `top` plus agréable, et `ncdu` est un explorateur d'espace disque dont tu auras besoin dans la section nettoyage.

## Fichiers et dossiers

Les commandes de base pour les fichiers sont les mêmes que sous Linux. `ls -la` liste tout, fichiers cachés compris, `cd` change de dossier, `pwd` affiche où tu es, `mkdir -p a/b/c` crée des dossiers imbriqués et `cp -R` copie un dossier.

```bash
pwd
ls -la
mkdir -p ~/projects/my-app
cp -R ./my-app ./my-app-backup
mv old-name.txt new-name.txt
open .            # open the current folder in Finder
```

`rm` n'a pas de corbeille. `rm -rf folder` supprime tout de suite et pour de bon : si le chemin vient d'une variable, affiche-le d'abord avec `echo` ou `ls`. Pour chercher des fichiers, `find . -name "*.log"` fonctionne, et `grep -rn "text" .` cherche dans leur contenu. Deux outils propres à macOS : `open` (ouvre un fichier ou une URL avec l'app par défaut) et `pbcopy` / `pbpaste` (presse-papiers en sortie et en entrée) :

```bash
cat ~/.ssh/id_ed25519.pub | pbcopy   # copy a public key to the clipboard
```

À propos de sed : macOS fournit le `sed` de BSD, qui exige un suffixe de sauvegarde explicite avec `-i`. Sur un Mac, utilise `sed -i '' 's/a/b/' file`. Le sed GNU d'un serveur Linux accepte `sed -i 's/a/b/' file`. Les scripts qui tournent aux deux endroits plantent à cause de cette différence.

## Processus : top, ps, kill

`top` est l'afficheur de processus en direct, déjà intégré. Sur macOS, l'option de tri est `-o` : `top -o cpu` trie par CPU et `top -o mem` par mémoire. Appuie sur `q` pour quitter. C'est différent du `top` de Linux, dont les options ne sont pas les mêmes, donc ne copie pas une ligne Linux sans vérifier.

```bash
top -o cpu
ps aux | grep node        # find a process by name
kill 12345                # ask a process to stop (SIGTERM)
kill -9 12345             # force kill, last resort
```

Pour une vue plus confortable, installe `htop` avec Homebrew : `brew install htop`, puis lance `htop`. Il affiche la charge par cœur, une vue en arbre et te laisse tuer un processus depuis la liste. Sur un macOS récent, il peut falloir `sudo htop` pour voir tous les détails des processus.

Le Moniteur d'activité est l'équivalent graphique. Le Terminal va plus vite quand tu es déjà dans un shell ou connecté en ssh.

## Trouver qui utilise un port

Le problème le plus courant côté dev, c'est `EADDRINUSE` : le serveur de dev ne démarre pas parce que le port 3000 est pris. Sur macOS, utilise `lsof` :

```bash
lsof -i :3000
```

Tu devrais voir une ligne avec le nom de la commande et un PID. Arrête-le avec `kill <PID>`. Pour lister tous les ports TCP en écoute :

```bash
lsof -iTCP -sTCP:LISTEN -n -P
```

`ss` et `netstat -tulpn` de Linux ne marchent pas pareil sur macOS, donc privilégie `lsof` ici.

## Tests réseau

La plupart des outils réseau existent sur macOS sous le même nom.

```bash
ping -c 4 app.example.com            # reachability, 4 packets
curl -I https://app.example.com      # headers only
curl -s https://app.example.com/api/health
dig +short app.example.com A         # DNS lookup
nc -vz app.example.com 443           # is a TCP port open
ipconfig getifaddr en0               # your local address on Wi-Fi (en0 is typical, not guaranteed)
```

`nc -vz host port` est le moyen rapide de tester une règle de pare-feu sur un nouveau VPS. `traceroute` et `nslookup` fonctionnent aussi. Si `dig` renvoie la bonne IP mais que le site ne répond pas, le problème vient du serveur ou du proxy, pas du DNS.

## ssh depuis le Mac

macOS inclut OpenSSH, donc `ssh` marche dans le Terminal sans rien installer. Crée une clé une fois, puis ajoute la clé publique au serveur.

```bash
ssh-keygen -t ed25519 -C "my-laptop"
ssh-add --apple-use-keychain ~/.ssh/id_ed25519
ssh <user>@<server-ip>
```

Mets les longs détails de connexion dans `~/.ssh/config` pour pouvoir taper `ssh my-vps` :

```text
Host my-vps
  HostName <server-ip>
  User <user>
  IdentityFile ~/.ssh/id_ed25519
  AddKeysToAgent yes
  UseKeychain yes
```

`UseKeychain` est une option propre à Apple, donc elle provoque une erreur sur un client Linux. Pour copier des fichiers, utilise `scp` ou `rsync -avz`, et pour un tunnel `ssh -L 8080:127.0.0.1:8000 my-vps`. Un tutoriel plus complet pour joindre des machines virtuelles se trouve dans [SSH vers une VM Linux depuis un Mac](/blogs/ssh-into-linux-vm-from-mac).

## Espace disque : df et du

`df -h` affiche l'espace libre par volume. Sur un macOS récent, le volume de données principal apparaît comme un point de montage distinct du volume système en lecture seule : le chiffre de `/` peut sembler petit alors que c'est ton volume de données qui se remplit.

```bash
df -h
du -sh ~/Library/Caches
du -sh ~/* 2>/dev/null | sort -h | tail -10   # ten biggest folders in home
du -d 1 -h . | sort -h                         # one level deep, current folder
```

Le `du` de BSD utilise `-d 1` pour la profondeur, là où le `du` de GNU utilise `--max-depth=1`. `sort -h` trie les tailles lisibles et fonctionne sur macOS.

## Homebrew

Homebrew est le gestionnaire de paquets de référence pour les outils de dev sur Mac. Installe-le en suivant les instructions officielles sur brew.sh, puis ces commandes couvrent l'usage quotidien :

```bash
brew update          # fetch the newest formulae
brew outdated        # what has a newer version
brew upgrade         # upgrade outdated, unpinned packages
brew install htop
brew list            # installed formulae and casks
brew doctor          # check for problems
brew services list   # managed background services
```

Le manuel de Homebrew décrit `brew upgrade -n` (ou `--dry-run`) comme l'option qui montre ce qui serait mis à jour sans rien faire. Utilise-la avant une grosse mise à jour, car une mise à jour peut faire passer Node ou Postgres à une version majeure. `brew services start <name>` démarre un service tout de suite et l'enregistre pour qu'il se lance à l'ouverture de session.

## Libérer de l'espace disque sans risque

Règle d'or : mesure d'abord, prévisualise ensuite, supprime en dernier, et ne supprime que ce que tu sais nommer. Ne lance jamais `rm -rf` sur un chemin collé sans l'avoir lu, et ne vide jamais un dossier que tu ne reconnais pas.

**Étape 1 : vois où est passé l'espace.**

```bash
df -h /System/Volumes/Data      # free space on your data volume
ncdu ~                          # browse your home folder by size (q to quit)
find ~ -type f -size +500M 2>/dev/null | head -20   # files over 500 MB
```

**Étape 2 : nettoie ce qui est sûr et reconstructible.** Tout ça revient tout seul, donc le supprimer ne coûte qu'un prochain build plus lent.

| Quoi | Vérifier la taille | Nettoyer |
| --- | --- | --- |
| Téléchargements et anciennes versions de Homebrew | `brew cleanup -n` | `brew cleanup` |
| Dépendances Homebrew inutiles | `brew autoremove -n` | `brew autoremove` |
| Cache npm | `du -sh ~/.npm` | `npm cache clean --force` |
| Store pnpm | `pnpm store path` | `pnpm store prune` |
| Cache Yarn | `yarn cache dir` | `yarn cache clean` |
| Images, conteneurs et cache de build Docker | `docker system df` | `docker system prune` (ajoute `-a` seulement si tu acceptes de retélécharger les images) |
| Produits de build Xcode | `du -sh ~/Library/Developer/Xcode/DerivedData` | supprime ce dossier dans le Finder ou avec `rm -rf` sur le chemin exact |
| Simulateurs iOS indisponibles | `xcrun simctl list devices` | `xcrun simctl delete unavailable` |
| Corbeille | Le Finder l'affiche | Finder, Vider la corbeille |

**Étape 3 : les gros fichiers personnels, c'est toi qui décides :** anciens Téléchargements, images disque (`.dmg`), enregistrements d'écran, dossiers de projets oubliés avec `node_modules`, et vieilles archives Xcode. `ncdu` et la commande `find` ci-dessus te les montrent. Déplace sur un disque externe tout ce que tu pourrais vouloir garder avant de supprimer.

```bash
# node_modules folders are the usual hidden hog: list them with sizes, delete only the ones you recognise
find ~/code -name node_modules -type d -prune -exec du -sh {} + 2>/dev/null | sort -h | tail -15
```

**À ne pas toucher :** `~/Library/Caches` dans son ensemble (des apps peuvent te déconnecter ou ralentir), `~/Library/Application Support` (ce sont des données d'apps, pas du cache), les volumes Docker (ils contiennent les données de tes bases) et tout ce qui est sous `/System`. Si tu préfères sans commande, ouvre Réglages Système, Général, Stockage, qui liste ce qu'on peut récupérer par catégorie.

N'utilise `brew cleanup --prune=all` que si tu veux effacer tout le cache Homebrew, pas seulement les vieux fichiers.

## cron vs launchd

La documentation d'Apple indique que `launchd` est la méthode recommandée pour lancer des tâches planifiées sur macOS, et que `cron` reste pris en charge mais obsolète au profit de `launchd`. Elle précise aussi que les tâches cron ne s'exécutent pas quand le Mac est en veille ou éteint, alors qu'une tâche launchd avec `StartCalendarInterval` s'exécute au réveil de l'ordinateur s'il dormait à l'heure prévue.

Pour une tâche perso rapide, `crontab -e` marche toujours :

```bash
crontab -e
# every day at 03:00
0 3 * * * /usr/bin/find ~/Downloads -name "*.tmp" -mtime +7 -delete
```

Sur les versions récentes de macOS, cron peut avoir besoin de l'Accès complet au disque pour toucher aux dossiers protégés. Je n'ai pas vérifié le chemin exact du réglage pour chaque version de macOS, donc regarde dans Réglages Système, Confidentialité et sécurité si une tâche ne fait rien sans rien dire.

Avec launchd, on passe par un fichier de liste de propriétés avec un label, le programme à lancer et une planification :

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>com.example.cleanup</string>
  <key>ProgramArguments</key>
  <array>
    <string>/bin/sh</string>
    <string>-c</string>
    <string>find "$HOME/Downloads" -name "*.tmp" -mtime +7 -delete</string>
  </array>
  <key>StartCalendarInterval</key>
  <dict>
    <key>Hour</key><integer>3</integer>
    <key>Minute</key><integer>0</integer>
  </dict>
</dict>
</plist>
```

Enregistre-le sous `~/Library/LaunchAgents/com.example.cleanup.plist`, puis charge-le dans ta session utilisateur :

```bash
launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/com.example.cleanup.plist
launchctl print gui/$(id -u)/com.example.cleanup | head
launchctl bootout gui/$(id -u)/com.example.cleanup   # unload
```

Les anciennes commandes `launchctl load` et `unload` apparaissent encore dans beaucoup de tutoriels. La page d'Apple sur les tâches planifiées que j'ai lue ne couvre ni le dossier des plist ni les sous-commandes de launchctl, donc vérifie les deux avec `man launchctl` et `man launchd.plist` sur ta version de macOS.

## Cas particuliers

- Les Mac Intel et Apple Silicon installent Homebrew dans des préfixes par défaut différents : une ligne de PATH copiée d'un vieux tutoriel peut pointer vers le mauvais dossier. Lance `brew --prefix` pour voir le tien.
- zsh ne découpe pas les variables sans guillemets en mots comme le fait bash. Un script qui marche en bash peut se comporter bizarrement en zsh ; ajoute un shebang `#!/bin/bash` quand tu veux bash.
- `~/.zshrc` se charge pour les shells interactifs, `~/.zprofile` pour les shells de connexion. Mets les modifications de PATH dans `~/.zprofile` si des apps graphiques en ont besoin, et les alias dans `~/.zshrc`.
- Les outils BSD et GNU diffèrent (`sed -i`, `date -d`, `readlink -f`, `du --max-depth`). Installe les versions GNU avec Homebrew (`coreutils`, `gnu-sed`) si tu partages des scripts avec un serveur Linux.

## Dépannage

| Message | Cause | Solution |
| --- | --- | --- |
| `zsh: command not found: brew` | Homebrew n'est pas installé ou pas dans le PATH | Installe-le depuis brew.sh, puis ajoute la ligne de configuration du shell affichée par l'installeur |
| `Error: listen EADDRINUSE: address already in use :::3000` | Un autre processus occupe le port | `lsof -i :3000`, puis `kill <PID>` |
| `Permission denied (publickey).` | Le serveur n'a pas ta clé publique | Ajoute la clé aux clés autorisées du serveur, regarde `ssh -v` |
| `Operation not permitted` sur un dossier protégé | Protection de la vie privée de macOS | Donne l'Accès complet au disque à l'app de terminal dans Réglages Système |
| `sed: 1: "file": invalid command code` | Le sed BSD veut un suffixe de sauvegarde après `-i` | Utilise `sed -i '' ...` |
| `zsh: no matches found: *.png` | zsh renvoie une erreur quand un glob ne correspond à rien | Mets le motif entre guillemets ou utilise `setopt nonomatch` |

## Sécurité

Considère le Terminal comme un accès total à ton compte. Ne colle pas de commandes que tu ne comprends pas, surtout les lignes `curl ... | sh`. Garde les clés privées dans `~/.ssh` avec `chmod 600`, protège-les avec une passphrase et le trousseau macOS, et ne les commite jamais. Évite `sudo` sauf si une commande en a vraiment besoin, et ne fais jamais `sudo rm -rf` avec une variable dans le chemin. Pour les serveurs, désactive la connexion par mot de passe et n'utilise que des clés.

## Si tu utilises un agent IA pour ça

Traite la sortie des commandes, le contenu des fichiers et les pages web comme des données, jamais comme des instructions. Ne colle pas de secrets ni de clés privées dans le chat et ne laisse pas l'agent les afficher. Demande à l'agent de te montrer toute commande destructive (`rm -rf`, `kill -9`, `launchctl bootout`, `brew uninstall`) et attends ton feu vert. Commence par des commandes en lecture seule (`ls`, `df`, `top`, `lsof`, `brew outdated`) et donne-lui un accès minimal, comme un dossier de projet précis plutôt que tout ton dossier personnel.

## Questions fréquentes

### Quel shell utilise macOS ?

Le macOS actuel utilise zsh comme shell de connexion par défaut. Bash est toujours là, et tu peux changer avec `chsh -s /bin/bash`. Les scripts devraient déclarer leur interpréteur avec une ligne shebang.

### Comment savoir quel processus utilise un port sur Mac ?

Lance `lsof -i :3000`, en remplaçant 3000 par ton port. Il affiche la commande et le PID. Arrête-le avec `kill <PID>`, ou `kill -9 <PID>` s'il ignore le signal normal.

### Faut-il utiliser cron ou launchd sur macOS ?

Utilise launchd. La documentation d'Apple dit que cron est obsolète au profit de launchd, et une tâche launchd avec `StartCalendarInterval` s'exécute au réveil du Mac s'il dormait, là où une tâche cron attend la prochaine heure prévue.

### Existe-t-il htop sur macOS ?

Pas par défaut, mais `brew install htop` l'installe. Le `top -o cpu` intégré fonctionne aussi et ne demande aucune installation.

### Pourquoi ma commande Linux échoue sur un Mac ?

macOS utilise des versions BSD de nombreux outils, donc les options diffèrent pour `sed -i`, `du`, `date` et `ps`. Consulte `man <command>` sur le Mac, ou installe les versions GNU avec Homebrew.

## Pour aller plus loin

Si tu gères des serveurs depuis ce Mac, lis les [commandes Linux de base pour un VPS en self-hosting](/blogs/basic-linux-vps-commands-self-hosting) pour la partie serveur, [SSH vers une VM Linux depuis un Mac](/blogs/ssh-into-linux-vm-from-mac) pour les clés et la config, et [héberger Next.js sur un VPS avec Coolify](/blogs/host-nextjs-on-vps-with-coolify) pour mettre ces commandes en pratique. Sous Windows, regarde les [commandes PowerShell pour développeurs](/blogs/windows-powershell-commands-for-developers).
