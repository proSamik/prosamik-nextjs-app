---
title: "Comment corriger le JavaScript heap out of memory de Next.js sur Coolify (et garder le site en ligne)"
seoTitle: Corriger le heap out of memory de Next.js sur Coolify
description: Une fuite mémoire a fait servir des 503 à mon Next.js sur Coolify, sans redémarrage. Le crash décodé, pourquoi Docker n'a rien relancé, et mon cron watchdog.
category: Déploiement
publishedAt: 2026-12-04T08:50:00+05:30
updatedAt: 2026-12-04T17:34:00+05:30
order: 148
readTime: 12 min
primaryKeyword: nextjs javascript heap out of memory
keywords: [nextjs javascript heap out of memory, ineffective mark-compacts near heap limit, fuite mémoire node docker, coolify conteneur unhealthy redémarrer, docker redémarrer conteneur unhealthy, heapsnapshot-near-heap-limit, max-old-space-size nextjs, coolify 503 site not available]
related: [nextjs-dynamic-routes-503-scraper-coolify, coolify-healthcheck-nextjs-docker-railpack, nextjs-logs-in-coolify, new-relic-vs-sentry-nextjs-coolify]
subclipBlurb: Subclip est un éditeur vidéo de bureau dont le site tourne sur Next.js et Coolify, et c'est son appli web que cette fuite a touchée.
rankizzBlurb: Rankizz suit si tes pages se classent sur Google et sont citées par la recherche IA, pour que quelques minutes de 503 ne passent pas inaperçues dans ton trafic.
---

Mon appli Next.js sur Coolify est tombée à 2 h du matin UTC, avec la page 503 « Site not available » de Traefik. La veille, le même symptôme avait une autre cause : un scraper qui martelait des pages non mises en cache ([l'histoire est ici](/blogs/nextjs-dynamic-routes-503-scraper-coolify)). Cette fois, le trafic était normal. C'est le process Node qui perdait de la mémoire. Quand le heap s'est approché de sa limite, le garbage collector s'est mis à tourner en boucle, chaque requête prenait de 10 à 30 secondes et le healthcheck a fini par expirer.

Le pire : rien ne l'a redémarré. Docker ne relance un conteneur que lorsque le process se termine, et un process coincé dans le garbage collection ne s'est pas terminé. Il ne peut juste plus répondre.

Dans cet article, je raconte comment j'ai lu le crash dans les logs, pourquoi le conteneur est resté cassé, le cron watchdog qui garde maintenant le site en ligne, et comment je cherche la fuite elle-même.

![Schéma : le conteneur démarre à environ 950 Mo, la mémoire grimpe d'environ 2 Go par heure, le heap de V8 s'approche de sa limite de 2,2 Go et le garbage collection tourne en continu à 155 % de CPU, avec des requêtes de 10 à 30 secondes. Si la mémoire reste juste sous la limite, /api/health expire 3 fois, Coolify marque le conteneur unhealthy et Traefik sert la page 503 alors que le process est toujours vivant, donc rien ne le redémarre. Si elle dépasse la limite, V8 s'arrête avec « JavaScript heap out of memory » et Docker le redémarre. La solution : un cron watchdog toutes les 5 minutes redémarre le conteneur quand il est unhealthy ou au-dessus de 3 Go.](https://cdn.prosamik.com/blogs/nextjs-heap-out-of-memory-coolify-watchdog/heap-leak-outage-chain-20261204.svg)

## Réponse rapide

1. Cherche `heap out of memory` dans les logs du conteneur. Si c'est là, c'est le process Node qui a manqué de heap, pas le serveur.
2. Regarde le trafic dans l'access log du proxy. Si le nombre de requêtes par minute était normal, c'est une fuite, pas un afflux.
3. Docker ne redémarre pas un conteneur parce qu'il est `unhealthy`. Ajoute un cron sur l'hôte qui le redémarre quand il est unhealthy ou au-dessus d'une limite de mémoire.
4. Rends le cron prudent : qu'il ne fasse rien pendant les deploys, pendant les rolling deploys ni dans les 10 premières minutes après un démarrage.
5. Trouve la fuite avec un heap snapshot : lance Node avec `--heapsnapshot-near-heap-limit=1` et compare les snapshots dans Chrome DevTools.

## Sur quoi j'ai fait tourner ça

| Élément | Valeur |
| --- | --- |
| Appli | Le site marketing et l'appli web de Subclip, un éditeur vidéo de bureau |
| Framework | Next.js 16.3, App Router, standalone output, build via Dockerfile |
| Runtime | Node.js 24, agent New Relic 14.3.4 préchargé avec `node -r` |
| Hôte | Coolify, proxy Traefik, un conteneur d'appli |
| Serveur | VPS 2 vCPU, 8 Go de RAM |
| Healthcheck | `/api/health`, toutes les 30 s, timeout de 10 s, 3 essais |
| Date | Décembre 2026 |

## À quoi ressemblait la panne

Les visiteurs ont eu la page 503 toute nue pendant environ six minutes. Côté serveur :

- Le conteneur était `unhealthy`.
- Il utilisait 155 % de CPU (presque les deux cœurs) et 3,6 Go de mémoire.
- `/api/health`, une route qui renvoie quelques octets, mettait plus de 10 secondes.
- `docker inspect` affichait `RestartCount: 1` et `OOMKilled: false`.

Un redémarrage, ça voulait dire que quelque chose avait déjà planté plus tôt dans la nuit. `OOMKilled: false` voulait dire que ce n'était pas le noyau Linux qui l'avait tué.

## Ce que veut dire « JavaScript heap out of memory »

Chaque objet que ton JavaScript crée (chaînes, tableaux, JSON venu de la base, HTML rendu, entrées de cache) vit dans une zone de mémoire appelée le **heap**. Node exécute le JavaScript sur V8, le même moteur que Chrome, et V8 gère ce heap à ta place. Tu ne libères jamais la mémoire à la main. C'est le **garbage collector** (GC) qui, régulièrement, repère les objets vers lesquels plus rien ne pointe et les libère.

V8 découpe le heap en deux :

| Partie | Ce qu'on y trouve | Comment elle est nettoyée |
| --- | --- | --- |
| Young generation | Des objets neufs et éphémères, comme les données d'une requête | **Scavenge** : petit, rapide, très fréquent |
| Old generation | Des objets qui ont survécu à quelques scavenges, comme les caches, les modules et les connexions longues | **Mark-Compact** : parcourt tous les objets vivants, lent, met le JavaScript en pause |

La plupart de la mémoire est libérée par le Scavenge, qui coûte peu : une requête se termine, ses objets deviennent inaccessibles et disparaissent. La mémoire ne devient un problème que lorsque des objets sont **promus** vers l'old generation et ne meurent jamais.

L'old generation a une taille limite. À mesure que le heap s'en approche, V8 lance le Mark-Compact de plus en plus souvent pour faire de la place. Chaque passage libère moins, parce que les objets sont toujours utilisés. C'est la phase lente :

- **Le JavaScript s'arrête pendant que le GC travaille.** Node exécute ton code sur un seul thread, donc quand le GC tourne, aucune requête n'est traitée. Pas même un healthcheck.
- **Le CPU dépasse 100 %.** V8 fait une partie du GC sur des threads auxiliaires, donc un seul process Node peut utiliser plus d'un cœur. Le mien affichait 155 % sur un serveur à 2 cœurs.
- **Des requêtes qui prenaient 50 ms en prennent maintenant 10 à 30 secondes,** parce qu'elles attendent derrière les pauses du GC.

Au final, une allocation demande de la mémoire, même un Mark-Compact complet ne peut pas en libérer assez, et V8 arrête le process avec `FATAL ERROR: ... JavaScript heap out of memory`. Cette erreur ne s'attrape pas dans le code. Le process disparaît.

Donc « heap out of memory » ne veut pas dire que le serveur n'a plus de RAM. Ça veut dire que **le heap JavaScript a atteint la limite de V8**, et c'est généralement dû à l'une de ces deux raisons :

| Cause | Ce qui se passe | À quoi ça ressemble |
| --- | --- | --- |
| **Fuite** | Quelque chose garde des références vers des objets dont il n'a plus besoin : un cache qui ne fait que grossir, des event listeners ajoutés à chaque requête, des timers ou des closures qui retiennent les données d'une requête | La mémoire monte régulièrement et le crash arrive au bout d'un temps similaire à chaque fois |
| **Pic** | Une requête charge énormément de données d'un coup, comme une table entière ou un gros fichier lu en mémoire | La mémoire bondit d'un coup, souvent juste après une requête précise |

Le mien était du premier type.

## Lire le crash dans les logs

Les logs du conteneur avaient la réponse pour le crash précédent :

```bash
docker logs --since 6h <container> 2>&1 | grep -B2 -A12 "heap out of memory"
```

```text
<--- Last few GCs --->
2798096 ms: Scavenge 2008.0 (2034.7) -> 1994.6 (2036.3) MB, 11.95 / 0.00 ms  (average mu = 0.350, current mu = 0.269) allocation failure;
2800390 ms: Mark-Compact (reduce) 2015.0 (2042.0) -> 1978.2 (1998.5) MB, ...
FATAL ERROR: Ineffective mark-compacts near heap limit Allocation failed - JavaScript heap out of memory
----- Native stack trace -----
 1: 0x757658 node::OOMErrorHandler(char const*, v8::OOMDetails const&) [next-server (v16.3.4)]
```

Comment lire une ligne de GC : `2015.0 (2042.0) -> 1978.2 (1998.5) MB`, c'est le heap utilisé (et le heap réservé) avant et après cette collecte. `mu` est la **mutator utilization** : la part du temps pendant laquelle ton JavaScript a pu tourner au lieu du GC. `current mu = 0.269` veut dire que le GC prenait environ 73 % du temps juste avant le crash.

Quatre choses là-dedans :

- **« Ineffective mark-compacts near heap limit »** veut dire que le garbage collector a fait une collecte complète et n'a presque rien libéré : 2015 Mo sont passés à 1978 Mo, avec une limite d'environ 2,2 Go. La mémoire est encore référencée par quelque chose, donc elle ne peut pas être libérée. C'est à ça que ressemble une fuite.
- **Même un Scavenge n'arrivait plus à suivre.** « allocation failure » veut dire ici qu'un nouvel objet ne rentrait pas, donc V8 a dû collecter d'abord. Avec presque tout encore utilisé, il n'a presque rien libéré.
- **Le crash est arrivé à 2 800 390 ms, soit environ 47 minutes après le démarrage du process.** C'est le nombre au début de chaque ligne de GC. Un process qui meurt à intervalle aussi régulier fuit en continu, il ne réagit pas à une mauvaise requête.
- **C'est V8 qui abandonne, pas le noyau.** V8 a sa propre limite de heap et abat le process quand il l'atteint. C'est pour ça que `OOMKilled` était à false : le conteneur n'avait aucune limite de mémoire et le serveur avait encore de la RAM libre.

Tu peux vérifier ta limite de heap dans le conteneur :

```bash
docker exec <container> node -e 'console.log(require("v8").getHeapStatistics().heap_size_limit / 1048576)'
```

Sur mon serveur de 8 Go, ça a affiché `2240`, donc environ 2,2 Go. Node choisit la valeur par défaut d'après la mémoire de la machine, et tu peux la changer avec `--max-old-space-size`. La mémoire totale du conteneur (3,6 Go) était supérieure au heap parce que les buffers, le code natif et le code lui-même vivent hors du heap.

## Écarter un pic de trafic

La veille, un scraper avait causé le même 503, alors j'ai d'abord regardé le trafic. L'access log JSON de Traefik sur l'hôte a une ligne par requête. Requêtes par minute pour l'appli avant la panne :

```bash
zcat -f /data/coolify/proxy/access.log* \
  | jq -r 'select(.RequestHost=="example.com") | .time[0:16]' \
  | sort | uniq -c | tail -30
```

Ça restait entre 50 et 100 requêtes par minute, le niveau habituel. Ce qui avait changé, c'était le temps de chaque requête. Additionne `Duration` par minute (c'est en nanosecondes) et le saut se voit tout de suite :

```bash
zcat -f /data/coolify/proxy/access.log* \
  | jq -r 'select(.RequestHost=="example.com") | "\(.time[0:16]) \(.Duration/1e9)"' \
  | awk '{s[$1]+=$2} END {for (m in s) printf "%s %.0f s\n", m, s[m]}' | sort | tail -30
```

Le même nombre de requêtes, dix fois plus de temps au total. L'appli est devenue lente toute seule. Avec un afflux, les deux chiffres montent ensemble.

## Pourquoi le conteneur n'a jamais redémarré

Il y a deux façons de finir, et une seule se règle toute seule :

| Ce qui se passe | Résultat |
| --- | --- |
| Le heap dépasse la limite | V8 abandonne, le process se termine, Docker redémarre le conteneur. Une courte panne. |
| Le heap reste juste sous la limite | Le garbage collection tourne en continu. Le process est vivant, donc Docker ne fait rien. Le healthcheck échoue, Traefik sort le conteneur du routage, et le 503 dure jusqu'à ce que quelqu'un le redémarre à la main. |

C'est le second cas qui m'est tombé dessus à 2 h du matin. Docker seul ne redémarre jamais un conteneur parce qu'il est `unhealthy`. Le healthcheck ne fait que changer le statut, et Traefik s'en sert pour arrêter de lui envoyer du trafic. Avec un seul conteneur, il ne reste plus rien vers quoi router.

## Le cron watchdog

Redémarrer le conteneur libère la mémoire. On ne peut pas la nettoyer de l'extérieur, parce qu'elle appartient au process Node.

La solution simple aurait été un redémarrage toutes les heures. Je ne l'ai pas fait : avec un seul conteneur, chaque redémarrage coûte environ 20 secondes de 503, même quand la mémoire va bien. À la place, un script tourne toutes les 5 minutes et ne redémarre que lorsque quelque chose cloche.

![Schéma : toutes les 5 minutes, cron lance le watchdog. Si un deploy Coolify est en cours (un conteneur coolify-helper existe), il ne fait rien. S'il n'y a pas exactement un conteneur d'appli, c'est un rolling deploy, donc il ne fait rien. Si le conteneur tourne depuis moins de 10 minutes, il ne fait rien. S'il est unhealthy ou au-dessus de 3 Go de mémoire, il fait un docker restart du conteneur et note la raison ; sinon, il ne fait rien.](https://cdn.prosamik.com/blogs/nextjs-heap-out-of-memory-coolify-watchdog/watchdog-decision-flow-20261204.svg)

Enregistre-le sur l'hôte sous `~/bin/app-watchdog.sh` :

```bash
#!/usr/bin/env bash
set -u
APP_PREFIX="your-coolify-app-uuid"   # container names start with it
MEM_LIMIT_MB="${MEM_LIMIT_MB:-3072}"
MIN_UPTIME_S=600
LOG="$HOME/app-watchdog.log"
log() { echo "$(date -u +%FT%TZ) $*" >> "$LOG"; }

# A deploy is running: leave the containers alone.
docker ps --format '{{.Names}}' | grep -q '^coolify-helper' && exit 0

# Exactly one app container, or it's a rolling deploy.
names=$(docker ps --format '{{.Names}}' | grep "^${APP_PREFIX}")
[ "$(echo "$names" | grep -c .)" -eq 1 ] || exit 0
c="$names"

# Give a fresh container time to boot and pass its healthcheck.
started=$(docker inspect -f '{{.State.StartedAt}}' "$c")
age=$(( $(date +%s) - $(date -d "$started" +%s) ))
[ "$age" -ge "$MIN_UPTIME_S" ] || exit 0

health=$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{end}}' "$c")
mem_mb=$(docker stats --no-stream --format '{{.MemUsage}}' "$c" | awk '{print $1}' \
  | sed 's/B$//' | numfmt --from=iec-i --to-unit=1048576 2>/dev/null | cut -d. -f1)
mem_mb=${mem_mb:-0}

reason=""
[ "$health" = "unhealthy" ] && reason="unhealthy"
[ "$mem_mb" -gt "$MEM_LIMIT_MB" ] && reason="${reason:+$reason, }memory ${mem_mb} MB > ${MEM_LIMIT_MB} MB"

if [ -n "$reason" ]; then
  log "restart $c (up ${age}s): $reason"
  docker restart "$c" >/dev/null 2>&1 && log "restarted $c" || log "restart FAILED for $c"
fi
```

Rends-le ensuite exécutable et ajoute-le à la crontab d'un utilisateur qui peut lancer `docker` :

```bash
chmod +x ~/bin/app-watchdog.sh
(crontab -l 2>/dev/null; echo '*/5 * * * * $HOME/bin/app-watchdog.sh') | crontab -
```

Pourquoi chaque vérification est là :

- **L'UUID de l'appli Coolify, pas le nom complet du conteneur.** Coolify ajoute un horodatage de deploy au nom, donc le nom change à chaque deploy. Le préfixe UUID, lui, ne change pas.
- **On saute tant que `coolify-helper` tourne.** Ce conteneur existe pendant les builds et les deploys. Redémarrer l'appli en plein deploy peut embrouiller Coolify sur le conteneur actuel.
- **On saute s'il y a deux conteneurs d'appli.** Pendant un rolling deploy, l'ancien et le nouveau tournent côte à côte, et le nouveau est souvent encore en train de démarrer.
- **On saute pendant les 10 premières minutes.** Next.js consomme plus de CPU et de mémoire pendant sa montée en chauffe, et le healthcheck a un start period.
- **`sed 's/B$//'` avant `numfmt`.** `docker stats` affiche `849.2MiB`, et `numfmt` ne comprend que `849.2Mi`.
- **Limite de 3 Go.** La limite du heap est d'environ 2,2 Go, et le conteneur utilise environ 1 Go de plus que le heap. Au-dessus de 3 Go, on est près de la phase lente. Règle-la d'après ce que tu vois sur ton serveur.

Il s'est déclenché pour de vrai dès la première heure :

```text
2026-12-04T03:05:03Z restart <container> (up 3658s): memory 3139 MB > 3072 MB
2026-12-04T03:05:14Z restarted <container>
```

L'appli était passée d'environ 950 Mo à 3,1 Go en une heure. `docker restart` a pris 11 secondes, et le site était de retour environ 20 secondes plus tard. Sans le watchdog, ça aurait été un nouveau 503 jusqu'à ce que quelqu'un s'en aperçoive.

## D'autres façons de le garder en ligne

| Option | Ce qu'elle fait | Pourquoi je ne m'en suis pas contenté |
| --- | --- | --- |
| Baisser `--max-old-space-size` | V8 plante plus tôt et Docker le redémarre | La phase lente avant le crash a quand même lieu, juste plus tôt |
| Limite de mémoire du conteneur dans Coolify | Le noyau tue le conteneur à la limite et Docker le redémarre | Pareil : ça ne se déclenche qu'après la phase lente. Et une limite trop basse tue l'appli pendant les builds de grosses pages |
| Deux réplicas | On peut redémarrer un conteneur pendant que l'autre sert le trafic | Coolify lance un conteneur par appli sur un seul serveur, hors rolling deploys |
| Redémarrer toutes les heures | Libère la mémoire à heure fixe | Environ 20 secondes de 503 chaque heure, même quand la mémoire va bien |

Le watchdog plus une limite de heap suffit à garder le site en ligne. Ça ne règle pas la fuite.

## Fixe des limites de mémoire avant le prochain incident

Une fuite n'est pas la seule façon dont une appli Next.js peut dévorer un petit serveur. Les builds et le rendu à la demande le font aussi, et tu peux plafonner les deux à l'avance :

1. **Plafonne les workers du build** avec `experimental: { cpus: 2 }` dans `next.config.ts`. Chaque worker de génération statique peut peser environ 1 Go, et Coolify builde sur le même serveur que celui où l'appli tourne.
2. **Plafonne le heap** avec `NODE_OPTIONS=--max-old-space-size=<Mo>` comme variable d'exécution uniquement. Dans Coolify, décoche « Available at Buildtime », sinon `next build` tourne avec le même petit heap et échoue.
3. **Fixe une limite de mémoire au conteneur** environ 400 Mo au-dessus du plafond du heap, pour que le noyau redémarre l'appli avant qu'elle n'affame la base de données.
4. **Prérends ce que tu peux**, y compris les routes `opengraph-image`, et mets en cache les lectures en base avec `unstable_cache`.

J'ai mesuré chacun de ces points sur un build de 4 800 pages, avec les chiffres avant et après, dans [comment limiter la mémoire d'une appli Next.js sur un VPS](/blogs/nextjs-memory-limits-vps-coolify).

## Trouver la fuite

Un redémarrage toutes les heures n'est pas une solution. Pour trouver ce qui retient la mémoire, il te faut un heap snapshot : un fichier qui liste chaque objet du heap et ce qui le garde en vie.

**Récupère un snapshot automatiquement.** Ajoute ça aux variables d'environnement de l'appli dans Coolify et redéploie :

```bash
NODE_OPTIONS=--heapsnapshot-near-heap-limit=1
```

Quand le heap s'approche de sa limite, Node écrit un fichier `.heapsnapshot` dans le répertoire de travail du process. Un `docker restart` conserve les fichiers du conteneur, donc tu peux le copier ensuite. Un redeploy remplace le conteneur, alors copie le fichier avant de redéployer :

```bash
docker exec <container> sh -c 'ls -la /app/*.heapsnapshot'
docker cp <container>:/app/<file name from ls>.heapsnapshot .
```

Le nom du fichier contient la date, l'heure et l'ID du process, comme `Heap.20261204.030412.1.0.001.heapsnapshot`. `/app` est le répertoire de travail dans le Dockerfile standalone habituel de Next.js.

Écrire le snapshot demande à peu près autant de mémoire libre que le heap lui-même et met l'appli en pause un moment. Mets la limite du watchdog assez haut pour que le snapshot soit écrit avant le redémarrage.

**Ou fais deux snapshots à la main.** Ajoute `--heapsnapshot-signal=SIGUSR2` à `NODE_OPTIONS`, puis envoie le signal quand la mémoire est à environ 1,2 Go et de nouveau vers 2 Go. Dans l'image Next.js habituelle, Node tourne comme process 1 du conteneur, donc Docker peut lui envoyer le signal directement :

```bash
docker kill --signal=SIGUSR2 <container>
```

**Compare-les.** Ouvre Chrome DevTools, va dans l'onglet Memory et charge les deux fichiers. Choisis la vue « Comparison » et trie par « Size Delta ». Ce qui a grossi entre les deux snapshots, c'est la fuite. Clique sur un objet et lis le panneau « Retainers » : il montre la chaîne de références qui le garde en vie, qui finit souvent sur une variable au niveau du module.

### Mon principal suspect : l'agent APM

Les logs contenaient un indice de plus. Dans les minutes avant le crash, l'agent New Relic (version 14.3.4, chargé avec `node -r`) a écrit le même avertissement des centaines de fois :

```text
{"name":"newrelic","level":40,"msg":"Cannot execute the operation on ended Span {traceId: ...
```

En les comptant par heure depuis le démarrage du conteneur :

```bash
docker logs --since 12h <container> 2>&1 | grep 'ended Span' | cut -c80-92 | sort | uniq -c
```

Il y en avait 1 112 en environ quatre heures, et le nombre montait et descendait avec le trafic. Next.js 16 crée ses propres spans OpenTelemetry, et mon agent est configuré pour les lire (`opentelemetry: { enabled: true }` dans `newrelic.js`). Un avertissement sur un span déjà terminé laisse penser que l'agent garde encore des données de requêtes finies. C'est le genre de chose qui fuit.

Ce n'est pas encore prouvé. Le test ne coûte presque rien : mets `NEW_RELIC_ENABLED=false` pendant quelques heures et regarde si la mémoire grimpe toujours d'environ 2 Go par heure. J'ai comparé l'agent à Sentry dans [New Relic vs Sentry pour Next.js sur Coolify](/blogs/new-relic-vs-sentry-nextjs-coolify).

### Pourquoi ça n'est apparu que maintenant

L'agent tournait depuis des mois. Mon hypothèse : je pousse souvent sur la branche main, et chaque push redéploie l'appli, ce qui lance un conteneur tout neuf. Un conteneur qui ne vit jamais plus d'une heure n'approche jamais de la limite du heap. La nuit de l'incident, c'était la première longue période sans deploy, et la fuite a eu le temps de remplir le heap.

### Autres causes courantes

- **Des caches `Map` ou tableaux au niveau du module sans limite de taille.** La fuite classique de Node : un cache qui ne fait que grossir.
- **Des routes qui mettent des fichiers entiers en buffer.** Une route de téléchargement qui lit une vidéo en mémoire avec `arrayBuffer()` la garde jusqu'à la fin de la requête. C'est un pic, pas une fuite, mais une requête qui ne se termine jamais en fait une fuite.

Je mettrai cet article à jour quand le test et le snapshot auront confirmé la cause.

## Dépannage

| Symptôme | Cause probable | À vérifier |
| --- | --- | --- |
| Page 503, conteneur `unhealthy`, 0 redémarrage, CPU élevé | L'appli est trop occupée pour répondre : une fuite dans sa phase lente, ou trop de requêtes non mises en cache | `docker stats`, puis le trafic dans l'access log |
| `RestartCount` a augmenté, `OOMKilled: false` | V8 a atteint sa propre limite de heap et a abandonné | `docker logs` pour `heap out of memory` |
| `RestartCount` a augmenté, `OOMKilled: true` | Le conteneur a atteint sa limite de mémoire et le noyau l'a tué | Les limites de ressources de l'appli dans Coolify |
| Le watchdog ne redémarre jamais rien | `APP_PREFIX` incorrect, ou l'utilisateur du cron ne peut pas lancer `docker` | Lance le script à la main avec `bash -x` |
| `numfmt: invalid suffix in input` | `docker stats` affiche `MiB`, `numfmt` attend `Mi` | Retire le `B` final avant `numfmt` |
| Le watchdog redémarre pendant un deploy | La vérification de deploy ne colle pas à ta config | `docker ps` pendant un deploy et cherche le conteneur helper |

## Questions fréquentes

### Que veut dire « Ineffective mark-compacts near heap limit » ?
V8 a lancé une collecte complète près de sa limite de heap et n'a presque rien libéré, donc il abandonne le process. Quelque chose dans ton code garde encore des références vers cette mémoire : une fuite, ou une seule requête qui charge beaucoup trop de données.

### Docker redémarre-t-il un conteneur unhealthy ?
Non. Dans Docker seul et dans Docker Compose, un healthcheck qui échoue change seulement le statut en `unhealthy`. La politique de redémarrage n'agit que lorsque le process se termine. Un proxy comme Traefik se sert du statut pour arrêter de router du trafic vers le conteneur. Il te faut autre chose, comme un cron, pour le redémarrer.

### Je ne devrais pas juste augmenter --max-old-space-size ?
Seulement si l'appli a besoin de plus de mémoire pour son travail normal. Avec une fuite, un heap plus gros ne fait que repousser le crash, et la phase lente qui le précède s'allonge, parce que chaque garbage collection a plus de mémoire à parcourir.

### Pourquoi la mémoire du conteneur dépasse-t-elle la limite du heap de Node ?
Le heap ne contient que des objets JavaScript. Les buffers, les modules natifs, le code compilé et les piles des threads vivent en dehors. Pour un serveur Next.js, le total est souvent environ 1 Go au-dessus du heap.

### Est-ce sûr de redémarrer un conteneur Coolify depuis un cron ?
Oui, si le job saute les deploys et les rolling deploys et laisse les conteneurs récents tranquilles. `docker restart` garde le même conteneur, donc Coolify le connaît toujours. Compte quelques secondes de 503 le temps que l'appli démarre.

## Et ensuite

- Plafonne la mémoire du build et de l'exécution avant le prochain incident : [Comment limiter la mémoire d'une appli Next.js sur un VPS](/blogs/nextjs-memory-limits-vps-coolify).
- Vérifie que ton healthcheck est léger et bien configuré : [Healthchecks pour Next.js dans Coolify](/blogs/coolify-healthcheck-nextjs-docker-railpack).
- Lis les logs de ton appli depuis Coolify : [Logs Next.js dans Coolify](/blogs/nextjs-logs-in-coolify).
- Écarte l'autre cause du même 503 : [Comment un scraper a fait tomber mon appli Next.js sur Coolify](/blogs/nextjs-dynamic-routes-503-scraper-coolify).

Quand le site est de nouveau en ligne, [Rankizz](rankizz:inline-guide-tracking) te montre si la panne t'a coûté des positions sur Google ou des citations dans la recherche IA.
