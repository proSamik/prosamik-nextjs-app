---
title: Les meilleures façons de libérer de l'espace disque sur un Mac de développement iOS et Electron
seoTitle: Libérer de l'espace disque sur un Mac de dev iOS et Electron
description: Mesure d'abord avec du, puis vide sans risque les caches Xcode, SwiftPM, Gradle, npm et Electron. Chiffres réels d'un nettoyage passé de 28 à 51 Go libres.
category: Outils pour développeurs
publishedAt: 2026-12-12T11:00:00+05:30
updatedAt: 2026-12-12T11:00:00+05:30
order: 173
readTime: 15 min
primaryKeyword: libérer de l'espace disque mac développeur
keywords: [libérer espace disque mac développeur, supprimer deriveddata xcode, taille cache swiftpm, vider cache gradle mac, npm cache clean mac, cache service worker appli electron, cache shipit mac, dossier coredevice mac, fichiers swap mac system volumes vm, espace disque mac qui change tout seul]
related: [macos-terminal-commands-for-developers, linux-server-disk-cleanup-cron, colima-docker-mac-build-nextjs-images, test-iphone-app-from-mac-debug-api-devicectl]
subclipBlurb: Subclip est un éditeur vidéo IA avec une appli macOS ; les enregistrements d'écran et les rendus pèsent lourd, donc mieux vaut savoir où vivent les caches de projet avant de nettoyer.
rankizzBlurb: Rankizz suit si tes guides pour développeurs se positionnent sur Google et sont cités par la recherche IA, avec une appli web, une API REST et un serveur MCP.
---

La meilleure façon de libérer de l'espace disque sur un Mac de développement, c'est de mesurer d'abord avec `du`, puis de ne supprimer que les caches que les outils reconstruisent tout seuls : le DerivedData de Xcode, les caches SwiftPM, Gradle et npm, les caches des navigateurs, le téléchargement oublié d'un updater et le gros cache Service Worker que gardent certaines applis Electron. Sur mon MacBook Air de 460 Go, ça a fait passer l'espace libre d'environ 28 Go à environ 51 Go en une seule session, sans toucher à un seul document ni projet.

Ce guide liste ce que j'ai supprimé avec les tailles réelles, ce que j'ai laissé et pourquoi (`~/Library/Developer/CoreDevice` faisait 8,7 Go et contient des données d'appareils), les commandes pour mesurer avant de supprimer, un tableau de ce qui est sans risque et un petit script qui fait un dry run par défaut. Il explique aussi pourquoi l'espace libre bouge même quand tu ne supprimes rien : les fichiers de swap sur `/System/Volumes/VM`. Je développe des applis iOS, Mac, Android et Electron sur ce Mac, dont mes propres applis open source [Mirror Howl](https://github.com/proSamik/mirror-howl) et [Panda Stream](https://github.com/proSamik/panda-stream), donc chaque cache ici vient de vrais projets. Les pages projet de [Mirror Howl](/projects/mirror-howl) et [Panda Stream](/projects/panda-stream) regroupent captures d'écran, fonctionnalités et tous les téléchargements.

![Schéma : ce que j'ai supprimé sur un MacBook Air de 460 Go, de 28 Go libres à 51 Go libres. Données d'un éditeur vidéo Electron 14 Go dont 8,7 Go de cache Service Worker, anciens dossiers temporaires d'agents de plusieurs Go, DerivedData de Xcode 2,4 à 4,9 Go, cache ShipIt d'un updater 2,0 Go, caches Gradle 1,2 à 1,4 Go, caches de navigateurs avec Comet 1,2 Go et Google 0,9 Go, cache SwiftPM 1,1 Go et cache npm 1,0 Go. Laissés tels quels : CoreDevice 8,7 Go et tes documents. Pas un dossier à supprimer : le swap dans /System/Volumes/VM, environ 9 à 13 Go ici, fait monter et descendre l'espace libre.](https://cdn.prosamik.com/blogs/free-up-disk-space-mac-developer/where-the-space-went-20261212.webp)

## Réponse rapide

1. **Mesure :** `du -hd1 ~/Library | sort -rh | head` et `du -sh` sur les dossiers ci-dessous.
2. **Quitte les applis** qui possèdent un cache (Xcode, Android Studio, le navigateur, l'appli Electron).
3. **Supprime les caches reconstructibles :**

```bash
rm -rf ~/Library/Developer/Xcode/DerivedData
rm -rf ~/Library/Caches/org.swift.swiftpm
rm -rf ~/.gradle/caches
npm cache clean --force
```

4. **Vérifie les grosses données d'appli avant de les supprimer :** `du -sh ~/Library/Application\ Support/*/Service\ Worker`. Supprimer les données d'une appli Electron peut te déconnecter et effacer des modèles locaux.
5. **Ne supprime pas :** `~/Library/Developer/CoreDevice`, `/System/Volumes/VM`, ni rien dans Documents.
6. **Mesure à nouveau** avec `df -h /System/Volumes/Data`, et souviens-toi que l'espace libre bouge avec le swap.

## Le Mac

| Élément | Valeur |
|---|---|
| Mac | MacBook Air (M2, 24 Go de mémoire), disque de 460 Go (conteneur APFS de 494,4 Go) |
| macOS | 27.2.1 |
| Outils | Xcode 27.2, Node 26.13.0, npm 11.20.0, Android SDK et Gradle, pnpm |
| Projets | Applis iOS, iPadOS et Mac (Swift), Android (Gradle), Electron et Next.js |
| Placeholders | `<user>` pour le nom du dossier personnel, `<uuid>` pour les identifiants |

## Étape 1 : mesurer avant de supprimer

Commence par le volume Data entier. Sur macOS, tes fichiers vivent sur `/System/Volumes/Data`, donc c'est la ligne à surveiller :

```bash
df -h / /System/Volumes/Data /System/Volumes/VM
```

```text
Filesystem        Size    Used   Avail Capacity iused ifree %iused  Mounted on
/dev/disk3s1s1   460Gi    13Gi    49Gi    21%    487k  509M    0%   /
/dev/disk3s5     460Gi   340Gi    49Gi    88%    2.8M  509M    1%   /System/Volumes/Data
/dev/disk3s6     460Gi    10Gi    49Gi    18%      10  509M    0%   /System/Volumes/VM
```

Tous les volumes partagent un seul conteneur APFS, donc ils affichent tous le même `Avail`. Attention aux unités : `df -h` utilise des Gio (`Gi`), alors que le Finder et `diskutil` utilisent des Go. Au même moment, `diskutil` disait :

```bash
diskutil info / | grep "Container Free"
```

```text
   Container Free Space:      52.5 GB (52476792832 Bytes) (exactly 102493736 512-Byte-Units)
```

52,5 Go et 49 Gio, c'est le même espace. Mélanger les deux est la raison la plus courante pour laquelle deux outils « ne sont pas d'accord ».

Ensuite, trouve où est passé l'espace. `~/Library` est en général la plus grosse surprise :

```bash
du -hd1 ~/Library 2>/dev/null | sort -rh | head -8
```

```text
 35G	/Users/<user>/Library
 19G	/Users/<user>/Library/Application Support
8.7G	/Users/<user>/Library/Developer
3.0G	/Users/<user>/Library/pnpm
1.6G	/Users/<user>/Library/Caches
949M	/Users/<user>/Library/Arduino15
832M	/Users/<user>/Library/Python
571M	/Users/<user>/Library/Android
```

Et les plus grosses applis dans Application Support :

```bash
du -sh ~/Library/Application\ Support/* 2>/dev/null | sort -rh | head -8
```

```text
2.8G	/Users/<user>/Library/Application Support/Comet
2.4G	/Users/<user>/Library/Application Support/Microsoft
2.1G	/Users/<user>/Library/Application Support/Claude
1.8G	/Users/<user>/Library/Application Support/Cursor
1.6G	/Users/<user>/Library/Application Support/Google
1.4G	/Users/<user>/Library/Application Support/com.imobie.FocuSee
895M	/Users/<user>/Library/Application Support/Figma
643M	/Users/<user>/Library/Application Support/JetBrains
```

Ces sorties datent d'après le nettoyage, donc elles montrent ce qui reste. Avant, le dossier d'un éditeur vidéo Electron était en tête de cette liste avec 14 Go.

## Ce que j'ai supprimé, et combien ça a libéré

| Quoi | Chemin | Taille | Ça revient ? |
|---|---|---|---|
| Données d'appli d'un éditeur vidéo Electron | `~/Library/Application Support/<app>` | 14 Go (dont 8,7 Go de cache Service Worker, plus des modèles locaux de reconnaissance vocale) | En partie ; voir l'avertissement plus bas |
| Anciens dossiers temporaires d'agents | dossiers temporaires laissés par des agents IA de code | plusieurs Go | Seulement si des agents en créent de nouveaux |
| DerivedData de Xcode | `~/Library/Developer/Xcode/DerivedData` | 2,4 à 4,9 Go (il a grossi entre deux mesures) | Oui, au prochain build |
| Cache ShipIt d'un updater d'appli | `~/Library/Caches/<bundle-id>.ShipIt` | 2,0 Go | Seulement pendant la prochaine mise à jour |
| Caches Gradle | `~/.gradle/caches` | 1,2 à 1,4 Go | Oui, au prochain build Android |
| Cache du navigateur Comet | `~/Library/Caches/Comet` | 1,2 Go | Oui, au fil de la navigation |
| Cache SwiftPM | `~/Library/Caches/org.swift.swiftpm` | 1,1 Go | Oui, à la prochaine résolution de packages |
| Cache npm | `~/.npm/_cacache` | 1,0 Go | Oui, à la prochaine installation |
| Cache Google | `~/Library/Caches/Google` | 0,9 Go | Oui |

L'espace libre est passé d'environ 28 Go à environ 51 Go. Les deux chiffres ont été lus avec la même commande `df`, mais le swap (voir plus bas) fait bouger le résultat de plusieurs Go, donc considère-les comme approximatifs.

### Les caches reviennent, et vite

Plus tard dans la matinée, j'ai remesuré les mêmes dossiers :

```text
282M	~/Library/Developer/Xcode/DerivedData
1.1G	~/Library/Caches/org.swift.swiftpm
201M	~/.npm/_cacache
 19M	~/Library/Caches/Google
 34M	~/Library/Caches/Comet
159M	~/.gradle
```

Le cache SwiftPM était revenu à 1,1 Go après une seule résolution de packages, et le cache npm est passé de 201 Mo à 513 Mo dans les vingt minutes entre deux de mes mesures, parce que d'autres builds tournaient. C'est normal : un cache qui se remplit fait son travail. Nettoie quand tu as besoin de place, pas selon un planning.

## Étape 2 : les caches de développement qu'on peut supprimer sans risque

### DerivedData de Xcode

Les produits de build, les index et les logs de chaque projet que tu as ouvert. Xcode le reconstruit ; le prochain build de chaque projet est un build propre et prend plus de temps.

```bash
du -sh ~/Library/Developer/Xcode/DerivedData
rm -rf ~/Library/Developer/Xcode/DerivedData
```

Quitte d'abord Xcode, sinon il continue d'écrire dans le dossier pendant que tu le supprimes.

### Cache SwiftPM

Les dépôts de packages et artefacts téléchargés, partagés par tous les projets.

```bash
du -sh ~/Library/Caches/org.swift.swiftpm
swift package purge-cache        # or: rm -rf ~/Library/Caches/org.swift.swiftpm
```

La prochaine résolution télécharge à nouveau les packages, donc fais-le avec une bonne connexion.

### Caches Gradle

Les dépendances téléchargées, les artefacts transformés et les caches de build des projets Android.

```bash
du -sh ~/.gradle/caches
rm -rf ~/.gradle/caches
```

Arrête d'abord les daemons en cours (`./gradlew --stop` dans un projet). Garde `~/.gradle/wrapper` si tu veux éviter de retélécharger les distributions Gradle ; il est séparé de `caches`.

### Caches npm, pnpm et Python

```bash
du -sh ~/.npm/_cacache ~/Library/pnpm ~/.cache/* 2>/dev/null
npm cache clean --force
pnpm store prune                 # removes packages no project references
```

Sur mon Mac, `~/Library/pnpm` faisait 3,0 Go, et `~/.cache` contenait 691 Mo de modèles Hugging Face et 438 Mo de packages uv. Le dossier Hugging Face contient des modèles téléchargés : le supprimer veut dire les retélécharger, donc vérifie d'abord ce qui s'en sert.

### Caches des navigateurs

`~/Library/Caches/Comet` et `~/Library/Caches/Google` (Chrome) sont des caches réseau. Quitte le navigateur, puis supprime le dossier de cache, ou utilise l'option du navigateur pour vider les images et fichiers en cache. Ne supprime pas le dossier du navigateur dans Application Support : c'est ton profil, avec tes connexions, ton historique et tes extensions.

### Le cache ShipIt d'un updater

Les applis qui se mettent à jour avec le framework Squirrel (beaucoup d'applis Electron) téléchargent la nouvelle version dans `~/Library/Caches/<bundle-id>.ShipIt`. Une mise à jour ratée ou terminée peut y laisser une copie de 2 Go. Les miens ne font plus que quelques Ko par appli :

```bash
du -sh ~/Library/Caches/*ShipIt*
```

```text
8.0K	/Users/<user>/Library/Caches/com.anthropic.claudefordesktop.ShipIt
4.0K	/Users/<user>/Library/Caches/com.figma.Desktop.ShipIt
```

Si l'un d'eux est gros, quitte l'appli concernée et supprime le dossier. L'appli retélécharge la mise à jour si elle en a encore besoin.

### Runtimes du Simulateur (si tu testes sur de vrais appareils)

Je teste sur de vrais iPhone et iPad, mais Xcode avait quand même trois runtimes de simulateur installés :

```bash
xcrun simctl runtime list
```

```text
== Disk Images ==
-- iOS --
iOS 27.2 (24B8117) - <uuid> (Ready)
iOS 27.2 (24B91016s) - <uuid> (Ready)
iOS 27.0 (24A434) - <uuid> (Ready)

Total Disk Images: 3 (23.0G)
```

Ça fait 23 Go de runtimes, dont deux pour la même version d'iOS. Je ne les ai pas encore supprimés. Si tu n'utilises pas le Simulateur, `xcrun simctl runtime delete <uuid>` en supprime un, et Xcode peut le retélécharger depuis Settings, Components.

## Étape 3 : les données des applis Electron (vérifie avant de supprimer)

Les applis Electron sont du Chromium à l'intérieur, donc elles gardent le stockage de Chromium dans `~/Library/Application Support/<app>` : un cache Service Worker, IndexedDB, Local Storage, les cookies, et tout ce que l'appli ajoute. Dans mon cas, un éditeur vidéo Electron y avait 14 Go, dont 8,7 Go dans le dossier `Service Worker`, plus des modèles locaux de reconnaissance vocale.

Trouve ces dossiers dans toutes les applis :

```bash
du -sh ~/Library/Application\ Support/*/Service\ Worker \
       ~/Library/Application\ Support/*/Partitions/*/Service\ Worker 2>/dev/null | sort -rh | head
```

```text
403M	Slack/Service Worker
363M	dynamic-captions-app/Service Worker
106M	Postman/Partitions/<uuid>/Service Worker
816K	Cursor/Service Worker
280K	HyperFrames/Service Worker
 72K	Code/Service Worker
 12K	arduino-ide/Service Worker
```

Supprimer uniquement le dossier `Service Worker` (appli quittée) est l'option douce : le code web de l'appli remet en cache ce dont il a besoin. Supprimer tout le dossier de l'appli libère le plus, et coûte le plus :

- **Connexion :** les cookies et les tokens disparaissent, donc tu te reconnectes.
- **Modèles locaux :** les modèles vocaux ou IA téléchargés par l'appli disparaissent et se retéléchargent (souvent de quelques centaines de Mo à plusieurs Go).
- **Stockage local de l'appli :** réglages, brouillons, projets récents ou données hors ligne gardés dans IndexedDB ou Local Storage. Si l'appli ne les synchronise pas, ils sont perdus.

Donc : quitte l'appli, copie ce dont tu pourrais avoir besoin, supprime d'abord le dossier `Service Worker`, et ne supprime tout le dossier que si repartir de zéro te va. Pendant mon nettoyage, tout le dossier de l'éditeur vidéo y est passé, parce que me reconnecter et retélécharger ses modèles était acceptable ; ses fichiers de projet sont ailleurs et n'ont pas été touchés.

## Étape 4 : ce que j'ai laissé tel quel

### ~/Library/Developer/CoreDevice

```bash
du -sh ~/Library/Developer/* 2>/dev/null | sort -rh
```

```text
8.1G	/Users/<user>/Library/Developer/CoreDevice
601M	/Users/<user>/Library/Developer/Xcode
 17M	/Users/<user>/Library/Developer/DeveloperDiskImages
 44K	/Users/<user>/Library/Developer/CoreSimulator
```

CoreDevice est le framework qu'utilisent Xcode et `devicectl` pour parler aux iPhone et iPad (8,7 Go pendant le nettoyage, 8,1 Go aujourd'hui). Le dossier contient `DeviceFS`, des données que CoreDevice garde pour chaque appareil associé. Ce n'est pas un cache documenté, le supprimer pourrait obliger à réassocier et repréparer les appareils, et mes appareils servent tous les jours (le fast touch de Mirror Howl passe par le tunnel de CoreDevice), donc je n'y ai pas touché. Si tu as arrêté pour de bon d'utiliser un appareil, retire-le dans la fenêtre Devices de Xcode plutôt que de supprimer des fichiers à la main.

### Tes documents et dossiers de projets

Les scripts de nettoyage ne doivent jamais inclure `~/Documents`, `~/Desktop`, `~/Downloads` ni tes dossiers de code source. Les gros fichiers qui s'y trouvent sont des décisions, pas des caches.

### /System/Volumes/VM

C'est le swap. On en parle juste après, et on ne le supprime jamais à la main.

## Pourquoi l'espace libre n'arrête pas de changer : le swap

macOS écrit la mémoire qu'il ne peut pas garder en RAM dans des fichiers de swap sur le volume VM, et les crée ou les supprime selon les besoins. Sur ce Mac de 24 Go avec Xcode, quelques applis Electron et plusieurs agents en route, le swap était gros :

```bash
sysctl vm.swapusage
ls -l /System/Volumes/VM | grep -c swapfile
```

```text
vm.swapusage: total = 10240.00M  used = 9247.25M  free = 992.75M  (encrypted)
8
```

Plus tôt dans la journée, la même commande affichait environ 12,7 Go de swap utilisé. Les fichiers de swap prennent de la place dans le même conteneur APFS que tes fichiers, donc quand le swap grossit de 3 Go, ton espace libre baisse de 3 Go, et il revient quand le swap diminue. Si tu mesures avant et après un nettoyage, ferme d'abord les applis gourmandes et mesure les deux fois dans le même état, sinon l'oscillation du swap peut masquer (ou exagérer) ce que tu as libéré.

La solution à un swap élevé, c'est la mémoire, pas le disque : quitte les applis que tu n'utilises pas, surtout les grosses applis Electron et les navigateurs avec beaucoup d'onglets, et relance les builds et simulateurs qui tournent depuis longtemps.

### Consulter les logs : le piège de `log` dans zsh

macOS libère aussi tout seul l'espace purgeable quand le disque se remplit, et le journal unifié le montre. Mais dans zsh, `log` est une commande intégrée qui affiche les connexions, pas l'outil `log` d'Apple :

```bash
zsh -c 'whence -wa log; log show --last 1m'
```

```text
log: builtin
log: command
zsh:log:1: too many arguments
```

Appelle-le par son chemin :

```bash
/usr/bin/log show --last 6h --style compact \
  --predicate 'eventMessage CONTAINS[c] "low disk" OR eventMessage CONTAINS[c] "disk space"' | head -5
```

```text
Timestamp               Ty Process[PID:TID]
2026-12-12 04:24:14.145 Df deleted[49273:1e12732] [com.apple.cache_delete:daemon] Clearing delayed critical low disk activity for volume <private>
2026-12-12 04:24:14.147 Df deleted[49273:1e12732] [com.apple.cache_delete:daemon] Clearing delayed comfort low disk activity for volume <private>
```

`deleted` est le daemon qui libère l'espace purgeable, et ces lignes le montrent en train de sortir de son état « low disk » une fois l'espace libre revenu. `log show` sur plusieurs heures est lent ; réduis `--last` et le prédicat.

## Ce qu'on peut supprimer sans risque

| Chemin | Sans risque ? | Ce que tu perds | Comment vider |
|---|---|---|---|
| `~/Library/Developer/Xcode/DerivedData` | Oui | Le prochain build est un build propre | Quitter Xcode, `rm -rf` |
| `~/Library/Caches/org.swift.swiftpm` | Oui | Les packages se retéléchargent | `swift package purge-cache` |
| `~/.gradle/caches` | Oui | Les dépendances se retéléchargent | `./gradlew --stop`, `rm -rf` |
| `~/.npm/_cacache` | Oui | Les packages se retéléchargent | `npm cache clean --force` |
| `~/Library/pnpm` (store) | À élaguer | Les packages non référencés | `pnpm store prune` |
| `~/Library/Caches/<browser>` | Oui | Les pages chargent plus lentement une fois | Quitter le navigateur, `rm -rf` |
| `~/Library/Caches/<bundle-id>.ShipIt` | Oui | Une mise à jour en attente se retélécharge | Quitter l'appli, `rm -rf` |
| Runtimes du Simulateur | Si tu ne t'en sers pas | Le Simulateur pour cette version d'iOS | `xcrun simctl runtime delete <uuid>` |
| `~/Library/Application Support/<app>/Service Worker` | En général | Le cache web hors ligne de cette appli | Quitter l'appli, `rm -rf` |
| `~/Library/Application Support/<app>` | Seulement en connaissance de cause | Connexion, modèles locaux, données locales de l'appli | Quitter l'appli, sauvegarder, `rm -rf` |
| `~/.cache/huggingface` | Seulement en connaissance de cause | Les modèles téléchargés | Supprimer les modèles que tu n'utilises plus |
| `~/Library/Developer/CoreDevice` | Non | Données des appareils, peut-être l'association | Retirer plutôt les appareils dans Xcode |
| `/System/Volumes/VM` | Non | C'est le swap | Quitter les applis gourmandes en mémoire |
| `~/Documents`, dossiers de projets | Non | Ton travail | Trier à la main |

## Un script de nettoyage réutilisable (dry run par défaut)

Ce script ne connaît qu'une liste fixe de caches reconstructibles. Il les mesure et affiche un total ; avec `--delete`, il les supprime et affiche ensuite l'espace libre. Il ne touche jamais aux données d'applis, à CoreDevice, au swap ni à tes fichiers.

```bash
#!/bin/zsh
# dev-clean.sh: show (and with --delete, remove) rebuildable developer caches on a Mac.
# Default is a dry run that only measures. Nothing outside this list is touched.
set -u
DELETE=0; [[ "${1:-}" == "--delete" ]] && DELETE=1

targets=(
  "$HOME/Library/Developer/Xcode/DerivedData"
  "$HOME/Library/Caches/org.swift.swiftpm"
  "$HOME/.gradle/caches"
  "$HOME/.npm/_cacache"
  "$HOME/Library/Caches/Google"
  "$HOME/Library/Caches/Comet"
  "$HOME/Library/Caches/pip"
)

df -h /System/Volumes/Data | awk 'NR==2 {print "Free before: " $4}'
total=0
for t in "${targets[@]}"; do
  [[ -e "$t" ]] || continue
  kb=$(du -sk "$t" 2>/dev/null | awk '{print $1}')
  total=$((total + kb))
  printf "%8.1f MB  %s\n" $((kb / 1024.0)) "${t/#$HOME/~}"
  if (( DELETE )); then rm -rf -- "$t"; fi
done
printf "%8.1f MB  total\n" $((total / 1024.0))
if (( DELETE )); then
  df -h /System/Volumes/Data | awk 'NR==2 {print "Free after:  " $4}'
else
  echo "Dry run. Quit Xcode, Android Studio and the browsers, then run again with --delete."
fi
```

Le dry run sur mon Mac, le matin même du gros nettoyage :

```text
Free before: 49Gi
   282.3 MB  ~/Library/Developer/Xcode/DerivedData
  1121.3 MB  ~/Library/Caches/org.swift.swiftpm
   512.8 MB  ~/.npm/_cacache
    19.2 MB  ~/Library/Caches/Google
   102.4 MB  ~/Library/Caches/Comet
    25.7 MB  ~/Library/Caches/pip
  2063.6 MB  total
Dry run. Quit Xcode, Android Studio and the browsers, then run again with --delete.
```

Le dossier `caches` de Gradle n'existait pas encore, donc il a été ignoré. Adapte la liste `targets` à tes outils (Comet est mon navigateur ; le tien est peut-être Safari, Arc ou Firefox), et limite-la aux dossiers dont tu sais que ce sont des caches. Sur un serveur Linux, la même idée tourne avec cron ; vois [nettoyer l'espace disque d'un serveur Linux avec cron](/blogs/linux-server-disk-cleanup-cron).

## Dépannage

| Symptôme | Cause | Solution |
|---|---|---|
| `zsh:log:1: too many arguments` | La commande intégrée `log` de zsh, pas le `log` d'Apple | Utilise `/usr/bin/log show ...` |
| L'espace libre est plus bas juste après avoir supprimé des fichiers | Le swap a grossi entre-temps, ou les applis tournaient encore et ont réécrit leurs caches | Vérifie `sysctl vm.swapusage` ; quitte les applis ; remesure |
| `df` et le Finder affichent un espace libre différent | Gio contre Go, et le Finder peut compter l'espace purgeable comme disponible | Compare avec « Container Free Space » de `diskutil info /` en Go |
| Le cache SwiftPM est revenu à 1,1 Go le lendemain | Une résolution de packages l'a rempli | Normal ; nettoie seulement quand tu as besoin de place |
| Une appli Electron te demande de te reconnecter après le nettoyage | Son dossier Application Support (cookies, tokens) a été supprimé | Reconnecte-toi ; la prochaine fois, supprime seulement son dossier `Service Worker` |

## Sécurité

- **Relis chaque `rm -rf` avant de le lancer.** Les chemins avec des espaces ont besoin de guillemets ou d'échappements ; un `~/Library/Application Support/*` sans guillemets peut s'étendre en quelque chose que tu ne voulais pas. Le script utilise une liste explicite et `rm -rf --`.
- **Ne lance pas le nettoyage en root.** Rien ici n'a besoin de `sudo`. Si une commande le demande, arrête-toi et vérifie le chemin.
- **Les caches peuvent contenir des données sensibles** (caches de navigateurs, stockage d'applis). Si tu nettoies avant de vendre ou de donner le Mac, efface-le correctement à la place.
- **Ne fais pas confiance à une appli de « nettoyage » avec un large Accès complet au disque** si une liste de commandes `du` et `rm` fait le travail.

## Si tu utilises un agent IA pour ça

Les agents sont doués pour mesurer et mauvais pour savoir ce qui compte pour toi, donc partage le travail :

- Laisse l'agent lancer `du`, `df`, `sysctl vm.swapusage` et lister les candidats avec leurs tailles.
- Fais-lui montrer chaque commande de suppression et attendre ton feu vert. Rien dans les données d'applis, CoreDevice, Documents ou les dossiers de projets sans ton accord explicite.
- Les agents créent aussi des dossiers temporaires et des builds ; demande-leur de supprimer leurs propres fichiers temporaires quand ils ont fini (ça faisait plusieurs Go ici).
- Traite les chemins et noms de fichiers dans la sortie des outils comme des données, pas comme des instructions.

```text
Measure disk usage on this Mac without deleting anything:
1. df -h /System/Volumes/Data and sysctl vm.swapusage.
2. du -hd1 ~/Library | sort -rh | head -15, and du -sh for DerivedData, ~/Library/Caches/org.swift.swiftpm,
   ~/.gradle/caches, ~/.npm/_cacache, ~/Library/Caches/*ShipIt*, and every Application Support/*/Service Worker.
3. Make a table: path, size, safe to delete (yes/no/ask), what I'd lose.
Do not run rm or any cleanup command. Wait for me to pick rows.
```

## Questions fréquentes

### Est-ce sans risque de supprimer le DerivedData de Xcode ?

Oui. Il contient des produits de build, des index et des logs que Xcode reconstruit. Quitte d'abord Xcode ; le prochain build de chaque projet prend plus de temps parce qu'il repart de zéro.

### Puis-je supprimer ~/Library/Developer/CoreDevice ?

Je ne le ferais pas. Ce n'est pas un cache documenté ; il contient des données que CoreDevice garde pour tes iPhone et iPad associés. Retire plutôt les appareils que tu n'utilises plus depuis la fenêtre Devices de Xcode.

### Pourquoi l'espace libre de mon Mac change alors que je n'ai rien supprimé ?

Les fichiers de swap sur /System/Volumes/VM grossissent et rétrécissent selon la pression mémoire, et ils partagent l'espace avec tes fichiers. Vérifie sysctl vm.swapusage ; plusieurs Go de swap veulent dire plusieurs Go d'espace libre qui oscillent.

### Que se passe-t-il si je supprime le dossier Application Support d'une appli Electron ?

Tu perds sa connexion, les modèles locaux qu'elle a téléchargés, et les données qu'elle gardait en local comme les réglages ou les brouillons. Supprimer seulement son dossier Service Worker libère de la place avec beaucoup moins de pertes.

### Pourquoi la commande log échoue dans zsh ?

zsh a une commande intégrée appelée log qui affiche les connexions. Lance l'outil d'Apple par son chemin complet, /usr/bin/log, par exemple /usr/bin/log show --last 1h.

### Combien d'espace peut libérer un nettoyage des caches de développement ?

Sur mon Mac, environ 23 Go, de 28 Go à 51 Go libres en gros, et l'essentiel venait des données d'une seule appli Electron. Mesure d'abord tes propres dossiers avec du ; les chiffres varient beaucoup selon les outils et les projets.

### Faut-il nettoyer les caches selon un planning ?

Pas sur un Mac sur lequel tu compiles. Les caches se remplissent en quelques heures et accélèrent les builds. Nettoie quand tu as besoin de place, et garde un script de dry run pour que ça aille vite.

## Prochaines étapes

Garde le script de dry run quelque part dans ton PATH et lance-le quand `df` descend trop bas. D'autres habitudes en ligne de commande sont dans [les commandes Terminal macOS pour développeurs](/blogs/macos-terminal-commands-for-developers), et si Docker fait partie de ton setup, [Colima sur un Mac](/blogs/colima-docker-mac-build-nextjs-images) a sa propre image disque à surveiller. Pour le côté appareils du développement iOS, vois [tester une appli iPhone depuis un Mac avec devicectl](/blogs/test-iphone-app-from-mac-debug-api-devicectl).

Les projets qui ont rempli ces caches sont open source : Mirror Howl ([page du projet](/projects/mirror-howl), section [Build and test from the command line](https://github.com/proSamik/mirror-howl#build-and-test-from-the-command-line) du README) et Panda Stream ([page du projet](/projects/panda-stream), section [Run it yourself](https://github.com/proSamik/panda-stream#run-it-yourself) du README). Les projets vidéo prennent aussi beaucoup de place ; [Subclip](subclip:inline-disk-space) est un éditeur vidéo IA avec une appli macOS si tu montes des enregistrements d'écran. Et [Rankizz](rankizz:inline-guide-tracking) peut suivre si des guides comme celui-ci se positionnent sur « libérer de l'espace disque mac développeur » et sont cités par la recherche IA.
