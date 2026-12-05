---
title: "Comment builder des images Docker Next.js sur Mac avec Colima (sans Docker Desktop)"
seoTitle: "Comment utiliser Colima Docker sur Mac pour Next.js"
description: "Mes builds Next.js hors de mon VPS Coolify : d'abord un Linux à la maison, puis Docker Desktop et Colima sur mon Mac, avec mes erreurs et les temps de build."
category: Déploiement
publishedAt: 2026-12-05T04:30:00+05:30
updatedAt: 2026-12-06T02:00:00+05:30
order: 150
readTime: 19 min
primaryKeyword: colima docker
keywords: [colima docker, alternative à docker desktop, colima vs docker desktop, ghcr, github container registry, nextjs docker, docker build platform linux/amd64, docker rosetta, lima vm, orbstack vs docker desktop]
related: [nextjs-memory-limits-vps-coolify, nextjs-heap-out-of-memory-coolify-watchdog, coolify-healthcheck-nextjs-docker-railpack, debug-failed-coolify-deploy-builds-locally]
subclipBlurb: Subclip est un éditeur vidéo de bureau dont le site tourne sur Next.js et Coolify, sur le même VPS que ces builds ralentissaient.
rankizzBlurb: Rankizz suit si tes pages se classent sur Google et sont citées par la recherche IA, pour qu'un deploy qui coupe ton site se voie dans tes chiffres.
---

Je build maintenant mes images Docker Next.js sur mon Mac avec **Colima Docker**, une alternative gratuite à Docker Desktop en ligne de commande, je les pousse sur la GitHub Container Registry (GHCR) et je laisse Coolify se contenter de les tirer et de les lancer. Mon VPS ne lance plus jamais `next build`. J'y suis arrivé en quatre étapes : un vieux laptop sous Linux à la maison, puis Docker Desktop sur le Mac, puis Colima, et enfin un changement de Dockerfile qui a arrêté d'émuler le build et l'a ramené à environ 4 minutes. Cet article raconte toute l'histoire, avec les chiffres, les compromis et chaque erreur que j'ai faite en chemin.

Pourquoi s'embêter ? Coolify build ton appli sur le serveur même qui la fait tourner. Mon serveur a 2 vCPU et 8 Go de RAM, et il héberge plus d'une appli. Un build Next.js y prenait environ 3,3 Go de RAM et la quasi-totalité du CPU pendant plus de 20 minutes, et pendant ce temps une autre appli du même serveur manquait de mémoire et servait des 503. La solution est simple à dire : builder ailleurs, et donner au serveur une image toute prête.

![Schéma avant et après. Avant : un git push fait lancer next build à Coolify sur le VPS de production, ce qui prend environ 3,3 Go de RAM pendant plus de 20 minutes, une autre appli du même VPS est privée de ressources et son health check renvoie un 503. Après : npm run deploy sur le Mac build une image linux/amd64 avec Colima ou sur un Linux à la maison, la pousse sur un registre GHCR privé avec un tag de commit et latest, puis appelle l'API de Coolify ; le VPS tire l'image et ne remplace le conteneur que quand le nouveau est healthy, sans aucun build sur le VPS.](https://cdn.prosamik.com/blogs/colima-docker-mac-build-nextjs-images/build-before-after-20261205.svg)

## Réponse rapide

1. Écris un Dockerfile multi-stage pour ton appli Next.js et build-le avec `docker build --platform linux/amd64`, parce que la plupart des VPS sont en x86_64.
2. Sur un Mac Apple Silicon, installe Colima et démarre-le avec Rosetta : `colima start --vm-type vz --vz-rosetta --cpu 8 --memory 16`. C'est le même moteur Docker que Docker Desktop, sans appli et sans icône dans la barre des menus.
3. N'émule pas tout le build : utilise `FROM --platform=$BUILDPLATFORM` pour les étapes d'installation et de build, comme ça seule l'étape runtime est en x86. Sur mon Mac, le build est passé d'environ 8 minutes à 4.
4. Pousse l'image sur un registre. GHCR est gratuit et peut être privé ; connecte le serveur avec un token qui n'a que `read:packages`.
5. Dans Coolify, utilise le build pack **Docker Image**, désactive le deploy au push et déclenche les deploys avec l'API (`POST /api/v1/deploy`).
6. Plafonne les workers de build Next.js (`experimental.cpus`) à ce que la mémoire de ta VM Docker peut porter, sinon le build meurt avec "cannot allocate memory".

## Mon setup

- **Production :** un VPS avec 2 vCPU et 8 Go de RAM, x86_64, qui fait tourner Coolify avec quelques applis Next.js.
- **L'appli de cet article :** ce site, une appli Next.js qui pré-rend environ 4 800 pages au build (des articles de blog en 10 langues).
- **Machine de build 1 :** un vieux MacBook Air Intel à la maison sous Ubuntu : x86_64, 4 cœurs, 7,3 Go de RAM.
- **Machine de build 2 :** mon Mac de tous les jours, Apple Silicon (arm64), 24 Go de RAM.

Si tes chiffres sont différents, les étapes restent les mêmes. La partie sur la mémoire dans [mon article sur les limites mémoire de Next.js](/blogs/nextjs-memory-limits-vps-coolify) explique pourquoi un build demande bien plus de RAM que l'appli qui tourne.

## Étape 1 : builder sur un Linux à la maison

La machine la plus simple pour builder est celle qui a la même architecture CPU que le serveur. Le vieux laptop est en x86_64 comme mon VPS, donc une image construite dessus tourne telle quelle sur le serveur.

Le script de deploy sur mon Mac fait ceci :

1. Il envoie l'arbre de travail à la machine par SSH (`git ls-files` redirigé vers `tar`), donc `node_modules`, `.next` et les fichiers `.env` restent sur place.
2. Il envoie à part le fichier d'env de build et le monte comme secret BuildKit, pour qu'il ne finisse jamais dans une couche de l'image.
3. Il lance `docker build`, pousse deux tags (le commit et `latest`) et appelle l'API de Coolify.

Le Dockerfile est un setup Docker Next.js multi-stage classique. Ce qui compte, c'est le stage de build :

```dockerfile
FROM node:22-bookworm-slim AS build
WORKDIR /app
ARG NEXT_BUILD_CPUS=2
ENV NEXT_BUILD_CPUS=$NEXT_BUILD_CPUS
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Server-side env for the build only: mounted, never copied into a layer.
RUN --mount=type=secret,id=buildenv,target=/app/.env.production,required=false \
    npm run build && npm prune --omit=dev --no-audit --no-fund
```

Et la commande de build :

```bash
docker build --secret id=buildenv,src=.env.build \
  --build-arg NEXT_BUILD_CPUS=3 \
  -t ghcr.io/<you>/<app>:<commit> -t ghcr.io/<you>/<app>:latest .
```

`NEXT_BUILD_CPUS` alimente `experimental.cpus` dans `next.config.ts`, qui fixe le nombre de workers qui pré-rendent les pages. Chacun garde sa propre copie de l'appli en mémoire, donc c'est ce chiffre qui décide si un build tient ou pas :

```ts
experimental: {
  cpus: Number(process.env.NEXT_BUILD_CPUS) || 2,
},
```

Résultat : environ **25 minutes** par build (dont 17,5 de pré-rendu avec 3 workers), plus environ 4 minutes pour envoyer l'image depuis chez moi. C'est lent, mais le VPS est resté calme, et c'était le but.

Le hic : le laptop doit être allumé et joignable. Mon script l'essaie d'abord sur le réseau local, puis via un Cloudflare Tunnel, parce que le nom d'hôte `.local` ne se résout qu'en mDNS, qui ne passait pas entre mon réseau filaire et mon Wi-Fi. Ça m'a poussé à regarder la machine plus rapide posée sur mon bureau.

## Étape 2 : le problème du Mac, ARM contre x86

Mon Mac est en Apple Silicon, donc arm64. Mon VPS est en x86_64. Ça donne deux problèmes distincts :

1. **macOS ne sait pas du tout lancer des conteneurs Linux.** Les conteneurs partagent le noyau de l'hôte, et macOS n'a pas de noyau Linux. Tous les outils Docker sur Mac lancent une petite machine virtuelle Linux et font tourner les conteneurs dedans.
2. **Cette VM est aussi en arm64.** Un simple `docker build` sur le Mac produit une image arm64. Lance-la sur un serveur x86 et elle plante avec `exec format error`. Il faut demander l'architecture du serveur avec `docker build --platform linux/amd64`.

Donc la VM doit exécuter du code x86_64. Il y a deux façons de faire :

- **L'émulation QEMU** traduit chaque instruction en logiciel. Ça marche partout, mais c'est bien plus lent, et un gros build Next.js peut prendre des heures ou manquer de mémoire.
- **Rosetta**, le traducteur x86 d'Apple, peut tourner dans une VM Linux via le Virtualization.framework d'Apple. C'est beaucoup plus rapide. Docker Desktop comme Colima savent l'utiliser.

Il existe aussi une troisième option, que j'ai trouvée en dernier : ne presque rien faire tourner en x86 pendant le build. C'est l'étape 5.

![Schéma de la façon dont un Mac Apple Silicon build une image Linux x86 : macOS en arm64 n'a pas de noyau Linux, donc le Virtualization.framework d'Apple fait tourner une VM Linux arm64 avec le moteur Docker, via Colima (avec Lima) ou Docker Desktop. Les étapes de build (npm ci, next build) utilisent FROM --platform=$BUILDPLATFORM et tournent en natif sur arm64, sans émulation. Seule l'étape runtime (node_modules de production, next start) est en linux/amd64 et passe par Rosetta. Avant, tout le build tournait sous Rosetta : le pré-rendu prenait 6,5 minutes et les téléchargements Google Fonts expiraient au hasard. Après : pré-rendu en moins de 2 minutes, build complet en environ 4 minutes, plus aucun timeout de police. Le résultat est une image linux/amd64 qui tourne telle quelle sur un VPS x86, parce que la sortie de .next est du JavaScript pur.](https://cdn.prosamik.com/blogs/colima-docker-mac-build-nextjs-images/mac-virtualization-layers-20261205b.svg)

## Étape 3 : Docker Desktop

Docker Desktop était l'essai évident : `brew install --cask docker-desktop`, on le lance, on build. Rosetta est activé par défaut sur Apple Silicon.

Ça a marché, mais deux choses ont coincé d'abord :

1. **Le build est mort à la page 625 sur 4 803** avec `failed to receive status: rpc error: code = Unavailable desc = error reading from server: EOF`. Ce message ne parle pas de mémoire, mais c'était bien ça : la VM n'avait que 3,8 Go (d'anciens réglages d'une installation précédente), les workers Next.js l'ont remplie et le moteur Docker dans la VM a été tué. Après être passé à 15 Go dans Settings > Resources, le même build est passé.
2. **Je ne pouvais pas scripter ses réglages.** Docker Desktop les range dans un fichier sous `~/Library/Group Containers/`, que macOS protège. Depuis un terminal, la lecture échoue avec `Operation not permitted`. La mémoire, Rosetta et le "démarrage à la connexion" se règlent en cliquant dans l'appli.

Avec 15 Go et 3 workers, le pré-rendu a pris **9,6 minutes** et le build complet environ **11 minutes**, plus de deux fois plus vite que le laptop, même si chaque instruction passe par Rosetta.

Ce qui m'a déplu : l'icône de baleine reste dans la barre des menus tant que Docker Desktop tourne, et il veut démarrer à la connexion. Je n'ai besoin de Docker que quelques minutes par deploy. `docker desktop start` et `docker desktop stop` existent, donc le script pourrait le démarrer et l'arrêter, mais ça reste une appli de bureau complète pour une tâche de fond.

## Étape 4 : Colima, l'alternative à Docker Desktop que j'ai gardée

[Colima](https://github.com/abiosoft/colima) est un outil en ligne de commande gratuit et open source qui lance une VM Linux avec le moteur Docker, bâti sur [Lima](https://lima-vm.io/) (des machines virtuelles Linux pour macOS). Pas d'appli, pas de fenêtre, pas d'icône dans la barre des menus. Tu utilises la même commande `docker`, le même Dockerfile et la même connexion au registre, et les images sortent identiques, parce que le moteur à l'intérieur est le même que celui de Docker Desktop et de ton serveur Linux.

Ce que tu n'as pas : le tableau de bord de Docker Desktop, les extensions, Docker Scout et le bouton Kubernetes. Un script de build n'a besoin de rien de tout ça.

Installation :

```bash
brew install colima docker docker-buildx docker-credential-helper
colima start --vm-type vz --vz-rosetta --arch aarch64 --cpu 8 --memory 16 --disk 60
docker run --rm --platform linux/amd64 alpine uname -m   # prints x86_64
colima stop
```

`--vm-type vz` utilise le Virtualization.framework d'Apple, `--vz-rosetta` active Rosetta pour les images x86, et les réglages ne sont que des flags, donc un script peut les poser. Le premier `colima start` crée la VM ; les démarrages suivants la réutilisent.

Dans mon script de deploy, le build sur Mac démarre la VM, build et l'arrête, même quand le build échoue :

```bash
start_vm() {
  docker info >/dev/null 2>&1 && return    # already running: leave it alone
  colima start --vm-type vz --vz-rosetta --arch aarch64 --cpu 8 --memory 16 --disk 60
  STARTED_VM=1
}
stop_vm() { [ "${STARTED_VM:-}" = 1 ] && colima stop; }
trap stop_vm EXIT
```

### Libérer le disque après chaque deploy

Arrêter la VM rend sa mémoire, pas son disque. Le cache de build de Docker vit dans le fichier disque de la VM, et en une soirée de trois deploys ce fichier est monté à 24 Go et il ne restait plus que 10 Go de libre sur mon Mac. Après le push, les images sont sur GHCR, donc plus rien n'est nécessaire en local. Le script fait maintenant le ménage juste après le push :

```bash
free_disk() {
  docker builder prune -af          # the build cache
  docker image prune -af            # local images, already in GHCR
  colima ssh -- sudo fstrim -a      # give the freed blocks back to macOS
}
docker push "$IMAGE:$TAG" && docker push "$IMAGE:latest"
free_disk
stop_vm
```

La dernière ligne compte. Supprimer des fichiers dans la VM ne réduit pas le fichier disque sur le Mac : la VM doit dire à macOS quels blocs sont libres. Avec `fstrim /`, le fichier est resté à 21 Go, parce que les données de Docker sont sur un autre point de montage dans la VM. `fstrim -a` trimme tous les points de montage, et le fichier est passé de 21 Go à 2,2 Go.

Le compromis : le deploy suivant build sans cache. Sur une appli Next.js plus grosse que je déploie de la même façon, ça fait environ 21 minutes au lieu de 14. J'ai choisi le disque libre. Si tu déploies plusieurs fois par jour, garde plutôt une partie du cache : `docker builder prune -af --keep-storage 10GB`.

### Temps de build avec Colima

Ces temps sont avec tout le build sous Rosetta. L'étape 5 les divise par deux.

| Setup | Workers | Pré-rendu | Build complet |
| --- | --- | --- | --- |
| Colima, 12 Go | 3 | 13,4 min | environ 14 min |
| Colima, 16 Go | 4 | 6,6 min | 8 min 22 s |
| Colima, 16 Go | 8 | 9,5 min | environ 11 min |

Plus de workers n'est pas plus rapide : avec 8, les workers, le processus principal de Next.js et Rosetta se disputent les 8 CPU de la VM, et le pré-rendu a pris 9,5 minutes au lieu de 6,6. Quatre, c'est le bon réglage sur ce Mac.

Avec 16 Go et 4 workers, un deploy complet (build, envoi sur GHCR, bascule Coolify) a pris environ **12 minutes**. Sur le laptop à la maison, c'était environ 30, et sur le VPS lui-même plus de 20 minutes en cassant l'autre appli. Pendant le build, la VM utilise 16 des 24 Go de mon Mac ; quand elle est arrêtée, elle n'utilise rien.

## Étape 5 : arrête d'émuler le build avec $BUILDPLATFORM

Colima marchait, mais tous les quelques builds, un échouait dans la première minute :

```
There was an issue establishing a connection while requesting https://fonts.gstatic.com/s/...woff2
Error: Module not found: Can't resolve '@vercel/turbopack-next/internal/font/google/font'
```

`next/font/google` télécharge les fichiers de polices pendant le build, et mon site charge cinq polices manuscrites, dont des polices japonaises, chinoises et coréennes que Google découpe en centaines de petits fichiers. J'ai d'abord accusé le réseau de la VM, mais il a passé tous les tests : 300 téléchargements en parallèle de ces mêmes fichiers ont réussi dans un conteneur simple et dans une étape de `docker build`, trois fois de suite. Ce qui était lent, c'était le téléchargeur lui-même. Il tourne dans le binaire natif de Turbopack, et sur le Mac ce binaire était du code x86 exécuté via Rosetta, donc il dépassait parfois le délai.

La vraie solution, c'est de ne pas faire tourner le build en x86 du tout. Un Dockerfile multi-stage peut exécuter certaines étapes sur le CPU de la machine et seulement la dernière sur le CPU cible. Docker passe `$BUILDPLATFORM` (la machine sur laquelle tu builds) à chaque build :

```dockerfile
# Install and build on the build machine's own CPU: native arm64 on a Mac, amd64 on an x86 box.
FROM --platform=$BUILDPLATFORM node:22-bookworm-slim AS deps
# ...npm ci...

FROM --platform=$BUILDPLATFORM node:22-bookworm-slim AS build
# ...COPY, npm run build...

# Production dependencies and the runtime stay on the target platform (linux/amd64).
FROM node:22-bookworm-slim AS prod-deps
# ...npm ci --omit=dev...

FROM node:22-bookworm-slim AS runtime
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=build --exclude=node_modules --exclude=.next/cache /app ./
```

C'est sans danger parce que la sortie de `.next` est du JavaScript pur et des fichiers statiques qui tournent sur n'importe quel CPU. La seule partie d'une appli Next.js qui dépend du CPU, c'est `node_modules` (les paquets natifs comme `sharp`), et le runtime les reprend de `prod-deps`, installés pour amd64. Sur la machine de build x86, rien ne change, parce que là `$BUILDPLATFORM` est déjà amd64.

J'ai vérifié le résultat avant de déployer : `docker image inspect` indique `amd64`, `node -p process.arch` dans le conteneur affiche `x64`, et la page d'accueil, le blog et cet article en trois langues ont répondu 200.

| Colima, 16 Go, 4 workers | Pré-rendu | Build complet |
| --- | --- | --- |
| Tout le build sous Rosetta | 6,6 min | 8 min 22 s |
| Étapes de build natives (`$BUILDPLATFORM`) | **moins de 2 min** (116 s) | **4 min 6 s** |

Le code compile en 8 secondes au lieu de 13 à 21, et les erreurs de polices ont disparu. Un deploy complet depuis le Mac prend maintenant environ 7 à 8 minutes, dont l'essentiel sert à envoyer l'image depuis la maison.

## Colima vs Docker Desktop vs un Linux à la maison

| | Linux à la maison | Docker Desktop | Colima |
| --- | --- | --- | --- |
| Build d'images x86 | En natif | Rosetta (seulement l'étape runtime avec `$BUILDPLATFORM`) | Comme Docker Desktop |
| Build complet (ce site) | ~25 min | ~11 min (15 Go, tout le build sous Rosetta) | ~4 min (16 Go, étapes de build natives) |
| Interface ou icône dans la barre des menus | Aucune | Oui, tant qu'il tourne | Aucune |
| Réglages depuis un script | Oui | Non (fichier protégé) | Oui (flags) |
| Doit être allumé et joignable | Oui | Non | Non |
| Utilise la RAM de ton Mac | Non | Oui, tant qu'il tourne | Oui, tant qu'il tourne |
| Prix | Du matériel que tu as déjà | Gratuit pour un usage personnel et les petites entreprises | Gratuit, open source |

**OrbStack** est l'autre alternative populaire à Docker Desktop (et "orbstack vs docker desktop" est une recherche courante). C'est une appli Mac soignée et rapide, avec support de Rosetta, gratuite pour un usage personnel. Je ne l'ai pas testée, parce que je voulais zéro interface, et Colima me donne exactement ça.

## Où Coolify intervient

Coolify peut lancer une image déjà construite au lieu de builder depuis Git. Quatre choses à régler, et chacune m'a coûté un essai raté.

**1. Une image privée demande une connexion au registre sur le serveur.** Mon package GHCR est privé, donc le pull de Coolify a échoué tant que le serveur n'était pas connecté. Utilise un token GitHub avec seulement `read:packages`, et connecte-toi avec l'utilisateur qui lance Docker pour Coolify, soit root sur une installation standard :

```bash
sudo docker login ghcr.io -u <github-user> --password-stdin < token.txt
```

Mon premier essai avec un utilisateur normal a échoué avec `error saving credentials: ... permission denied`, parce que le dossier `~/.docker` de cet utilisateur appartenait à root. La machine de build a besoin d'un autre token avec `write:packages` pour pousser.

**2. Le build pack ne se change pas sur une appli existante.** J'ai voulu passer mon appli de Railpack à Docker Image via l'API de Coolify et j'ai reçu `The selected build pack is invalid`. Créer une nouvelle appli Docker Image et déplacer les domaines marche, au prix d'une minute d'indisponibilité et de la recopie de toutes les variables d'env. J'ai plutôt changé le réglage directement dans la base de Coolify, après avoir sauvegardé la ligne. Ça marche, mais c'est une modification directe d'une base de production : ne le fais que si tu sais comment revenir en arrière.

**3. Le health check de Coolify a besoin de curl dans le conteneur.** Il lance `curl` (ou `wget`) dans ton conteneur. Les images `node:*-slim` n'ont ni l'un ni l'autre, donc chaque deploy serait marqué unhealthy et annulé. Ajoute une ligne au stage runtime :

```dockerfile
RUN apt-get update && apt-get install -y --no-install-recommends curl && rm -rf /var/lib/apt/lists/*
```

**4. Déploie avec l'API, et désactive le deploy au push.** Sinon chaque `git push` lance un deploy. L'endpoint de deploy attend maintenant du POST ; un GET renvoie `405` avec `This endpoint has changed to a POST request.` :

```bash
curl -X POST -H "Authorization: Bearer $COOLIFY_TOKEN" \
  "https://<your-coolify>/api/v1/deploy?uuid=<app-uuid>&force=false"
```

Le token n'a besoin que de la permission **deploy**. Je le garde dans le `.env` du projet, ignoré par git, et `.env.example` documente la variable avec une valeur factice.

## L'ordre dans le script de deploy

`npm run deploy` choisit où builder, et Coolify ne build jamais :

![Schéma de ce que fait npm run deploy : si Colima ou Docker Desktop est présent sur ce Mac, build sur le Mac (démarrage de la VM, build linux/amd64, un nouvel essai en cas d'échec, push, arrêt de la VM). Sinon, essai du Linux à la maison sur le réseau local, puis via un Cloudflare Tunnel, et build là-bas (envoi des sources, build, push, nettoyage). Si aucun ne marche, arrêt avec une erreur et le site garde l'image actuelle. Les deux builds finissent par un deploy via l'API de Coolify : le VPS tire latest et remplace le conteneur quand il est healthy. Coolify ne build jamais ; un git push ne fait que sauvegarder le code.](https://cdn.prosamik.com/blogs/colima-docker-mac-build-nextjs-images/deploy-build-host-flow-20261205.svg)

`BUILD_HOST=<host>` force le Linux, que j'utilise pendant que le Mac est occupé à enregistrer. Si tout échoue, rien n'est perdu : le site en ligne garde l'image qu'il a déjà. Pour revenir en arrière, mets le tag d'image de Coolify sur un ancien tag de commit et redéploie.

## Mes erreurs et les correctifs

| Ce qui s'est passé | Cause | Correctif |
| --- | --- | --- |
| Une autre appli du VPS servait des 503 à chaque deploy | `next build` sur le serveur de 8 Go prenait environ 3,3 Go et presque tout le CPU pendant plus de 20 min | Builder ailleurs, tirer une image |
| Premier build en échec : "Google OAuth is not configured" | Le build a besoin de variables d'env côté serveur que seul Coolify avait | `.env.build` monté comme secret BuildKit |
| L'image faisait 3 Go en une seule couche, donc chaque push envoyait 3 Go | Les dépendances et l'appli dans le même `COPY` | Un stage de dépendances de production séparé, `COPY --exclude=node_modules --exclude=.next/cache` : deux couches de 649 Mo et 1,1 Go, 2,7 Go au total |
| `ssh` vers la machine à la maison échouait | Le nom `.local` ne se résout qu'en mDNS | Repli sur un Cloudflare Tunnel |
| Le build Mac est mort avec `error reading from server: EOF` | VM Docker à court de mémoire (3,8 Go) | Plus de mémoire pour la VM ; plafonner les workers |
| Impossible de changer les réglages de Docker Desktop depuis le terminal | macOS protège son fichier de réglages | Colima : les réglages sont des flags |
| Le build test d'une appli plus grosse est mort à "Collecting page data using 7 workers" avec `cannot allocate memory` | Next.js lance un worker par CPU moins un ; avec 8 CPU, ça faisait 7 copies d'un gros bundle serveur | Plafonner `experimental.cpus` (2 workers tiennent dans 12 Go) |
| Des builds du Mac échouaient au hasard : les téléchargements Google Fonts se terminaient par "issue establishing a connection" | Tout le `next build` tournait en x86 sous Rosetta, et le téléchargeur de polices de Turbopack dépassait le délai. Le réseau de la VM allait bien : 300 téléchargements en parallèle passaient dans un conteneur et dans une étape de build | `FROM --platform=$BUILDPLATFORM` pour les étapes d'installation et de build, comme ça seule l'étape runtime est en x86. Un conteneur de chauffe et une nouvelle tentative n'aidaient que parfois |
| `colima delete` a libéré presque aucun espace disque | Colima garde le disque de données par défaut | `colima delete --data` |
| Le disque Colima est resté à 21 Go après la purge du cache de build | Le fichier disque de la VM ne rétrécit que quand la VM le trimme, et `fstrim /` a sauté le point de montage des données de Docker | `colima ssh -- sudo fstrim -a` après le prune : de 21 Go à 2,2 Go |
| Après la désinstallation de Docker Desktop, les connexions au registre ont cassé | `credsStore: desktop` pointe vers un helper livré avec Docker Desktop | `brew install docker-credential-helper`, mettre `"credsStore": "osxkeychain"`, se reconnecter |
| L'étape de deploy renvoyait 405 | L'endpoint de deploy de Coolify est en POST maintenant | `curl -X POST` |

## Pour et contre le build sur ton Mac

**Pour**

- Rapide : environ 4 minutes pour un build qui en prenait 25 sur le laptop à la maison et plus de 20 sur le VPS.
- Le VPS ne fait que tirer et lancer des images, donc un deploy ne peut pas affamer les autres applis.
- Pas de minutes GitHub Actions, et pas de machine en plus qui doit rester allumée.
- Chaque build a un tag de commit, donc revenir en arrière revient à choisir un ancien tag.

**Contre**

- Le Mac est occupé pendant ces minutes : ventilateurs, et 16 Go de RAM.
- Disque : le disque de la VM et le cache de build prennent de la place. Mon espace libre est passé de 46 Go à 11 Go après le test d'une deuxième appli, plus grosse. Maintenant, le script supprime le cache et les images après chaque push et trimme la VM, donc il reste autour de 2 Go ; le prix, c'est un build sans cache la fois suivante.
- Envoyer une couche de 1 Go depuis une connexion domestique prend quelques minutes.
- Tu es responsable du pipeline : quand Coolify ou GHCR change quelque chose (comme l'endpoint en POST), le script demande un correctif.

## Tester d'abord une appli plus grosse

Avant de passer une deuxième appli sur ce setup, je l'ai buildée une fois sur Colima. Deux leçons :

1. **Surveille le nombre de workers.** Next.js utilise un worker par CPU moins un pour collecter les données de page et pré-rendre. Le VPS a 2 CPU, donc il n'utilisait qu'un seul worker. La VM du Mac en avait 8, en a lancé 7 et a manqué de mémoire. Avec 2 workers, le build a pris 14 minutes ; le VPS en prend environ 40.
2. **Vérifie ce que ton build fait en plus de builder.** Cette appli lance des migrations de base de données et publie des assets statiques sur un CDN pendant `docker build`. Un build de test avec les réglages de production aurait modifié la production. J'ai testé avec le `.env` de développement et l'envoi vers le CDN désactivé, puis j'ai lancé l'image en local et vérifié son endpoint de santé et ses pages.

## Questions fréquentes

### Colima, c'est la même chose que Docker ?
Colima fait tourner le même moteur Docker (`dockerd`) dans une VM Linux, donc la commande `docker`, les Dockerfiles, buildx et les connexions au registre fonctionnent pareil, et les images sont identiques. Ce qu'il laisse de côté, c'est l'appli de bureau autour du moteur : le tableau de bord, les extensions et l'icône dans la barre des menus.

### Colima vs Docker Desktop : lequel choisir ?
Si tu veux une interface, des extensions ou Kubernetes en un clic, prends Docker Desktop. Si tu utilises Docker depuis le terminal ou des scripts, Colima est plus léger, n'a pas d'icône, et ses réglages sont des flags en ligne de commande. Dans mes builds, Colima avec 16 Go et des étapes de build natives était le plus rapide des setups que j'ai essayés.

### Comment builder une image linux/amd64 sur un Mac M1, M2 ou M3 ?
Lance Docker dans une VM avec Rosetta (Colima : `--vz-rosetta` ; Docker Desktop : "Use Rosetta for x86_64/amd64 emulation") et build avec `docker build --platform linux/amd64`. Sans le flag de plateforme, tu obtiens une image arm64 qui plante sur un serveur x86 avec `exec format error`. Encore plus rapide : lance les étapes d'installation et de build en natif avec `FROM --platform=$BUILDPLATFORM`, comme ça Rosetta n'exécute que la petite étape runtime.

### Pourquoi mon build Docker a-t-il échoué avec "error reading from server: EOF" ?
En général, la VM Docker a manqué de mémoire et le moteur a été tué en plein build. Donne plus de mémoire à la VM ou réduis le parallélisme du build. Pour Next.js, baisse `experimental.cpus`.

### Comment libérer l'espace disque utilisé par Colima ?
Supprime le cache de build et les images avec `docker builder prune -af` et `docker image prune -af`, puis lance `colima ssh -- sudo fstrim -a` pour que la VM rende l'espace libéré à macOS. Sans le trim, le fichier disque sur le Mac ne rétrécit pas. Pour tout supprimer, `colima delete --data` efface la VM et son disque de données.

### Coolify peut-il tirer une image privée depuis GHCR ?
Oui. Connecte le Docker du serveur à `ghcr.io` avec un token qui a `read:packages`, avec l'utilisateur sous lequel Coolify lance Docker (root sur une installation standard), puis utilise le build pack Docker Image avec le nom et le tag de ton image.

### Ai-je encore besoin de GitHub Actions ?
Non. L'image est construite sur ta propre machine et poussée directement sur le registre. Un `git push` ne fait que sauvegarder le code.

## Pour aller plus loin

Si ton appli Next.js manque toujours de mémoire sur le VPS lui-même, lis [comment je règle les limites mémoire de Next.js sur Coolify](/blogs/nextjs-memory-limits-vps-coolify) et [le watchdog pour le heap out of memory](/blogs/nextjs-heap-out-of-memory-coolify-watchdog). Si un deploy Coolify échoue sans cesse au health check, [cet article sur les health checks de Coolify](/blogs/coolify-healthcheck-nextjs-docker-railpack) couvre les causes courantes.
