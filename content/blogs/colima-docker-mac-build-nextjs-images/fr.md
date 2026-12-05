---
title: "Comment builder des images Docker Next.js sur Mac avec Colima (sans Docker Desktop)"
seoTitle: "Comment utiliser Colima Docker sur Mac pour Next.js"
description: "Mes builds Next.js hors de mon VPS Coolify : d'abord un Linux à la maison, puis Docker Desktop et Colima sur mon Mac, avec mes erreurs et les temps de build."
category: Déploiement
publishedAt: 2026-12-05T04:30:00+05:30
updatedAt: 2026-12-05T04:30:00+05:30
order: 150
readTime: 15 min
primaryKeyword: colima docker
keywords: [colima docker, alternative à docker desktop, colima vs docker desktop, ghcr, github container registry, nextjs docker, docker build platform linux/amd64, docker rosetta, lima vm, orbstack vs docker desktop]
related: [nextjs-memory-limits-vps-coolify, nextjs-heap-out-of-memory-coolify-watchdog, coolify-healthcheck-nextjs-docker-railpack, debug-failed-coolify-deploy-builds-locally]
subclipBlurb: Subclip est un éditeur vidéo de bureau dont le site tourne sur Next.js et Coolify, sur le même VPS que ces builds ralentissaient.
rankizzBlurb: Rankizz suit si tes pages se classent sur Google et sont citées par la recherche IA, pour qu'un deploy qui coupe ton site se voie dans tes chiffres.
---

Je build maintenant mes images Docker Next.js sur mon Mac avec **Colima Docker**, une alternative gratuite à Docker Desktop en ligne de commande, je les pousse sur la GitHub Container Registry (GHCR) et je laisse Coolify se contenter de les tirer et de les lancer. Mon VPS ne lance plus jamais `next build`. J'y suis arrivé en trois étapes : un vieux laptop sous Linux à la maison, puis Docker Desktop sur le Mac, puis Colima. Cet article raconte toute l'histoire, avec les chiffres, les compromis et chaque erreur que j'ai faite en chemin.

Pourquoi s'embêter ? Coolify build ton appli sur le serveur même qui la fait tourner. Mon serveur a 2 vCPU et 8 Go de RAM, et il héberge plus d'une appli. Un build Next.js y prenait environ 3,3 Go de RAM et la quasi-totalité du CPU pendant plus de 20 minutes, et pendant ce temps une autre appli du même serveur manquait de mémoire et servait des 503. La solution est simple à dire : builder ailleurs, et donner au serveur une image toute prête.

![Schéma avant et après. Avant : un git push fait lancer next build à Coolify sur le VPS de production, ce qui prend environ 3,3 Go de RAM pendant plus de 20 minutes, une autre appli du même VPS est privée de ressources et son health check renvoie un 503. Après : npm run deploy sur le Mac build une image linux/amd64 avec Colima ou sur un Linux à la maison, la pousse sur un registre GHCR privé avec un tag de commit et latest, puis appelle l'API de Coolify ; le VPS tire l'image et ne remplace le conteneur que quand le nouveau est healthy, sans aucun build sur le VPS.](https://cdn.prosamik.com/blogs/colima-docker-mac-build-nextjs-images/build-before-after-20261205.svg)

## Réponse rapide

1. Écris un Dockerfile multi-stage pour ton appli Next.js et build-le avec `docker build --platform linux/amd64`, parce que la plupart des VPS sont en x86_64.
2. Sur un Mac Apple Silicon, installe Colima et démarre-le avec Rosetta : `colima start --vm-type vz --vz-rosetta --cpu 8 --memory 16`. C'est le même moteur Docker que Docker Desktop, sans appli et sans icône dans la barre des menus.
3. Pousse l'image sur un registre. GHCR est gratuit et peut être privé ; connecte le serveur avec un token qui n'a que `read:packages`.
4. Dans Coolify, utilise le build pack **Docker Image**, désactive le deploy au push et déclenche les deploys avec l'API (`POST /api/v1/deploy`).
5. Plafonne les workers de build Next.js (`experimental.cpus`) à ce que la mémoire de ta VM Docker peut porter, sinon le build meurt avec "cannot allocate memory".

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

![Schéma des couches sur un Mac Apple Silicon : macOS en arm64 n'a pas de noyau Linux, donc pas de conteneurs natifs. Le Virtualization.framework d'Apple fait tourner une VM Linux arm64 avec le moteur Docker, via Colima (avec Lima) ou Docker Desktop. Rosetta dans la VM traduit rapidement les instructions x86_64 en ARM, donc docker build --platform linux/amd64 exécute node, npm et next build comme du code x86_64. Le résultat est une image linux/amd64 qui tourne telle quelle sur un VPS x86_64 ; une image arm64 y planterait avec exec format error. Sans Rosetta, l'émulation QEMU marche mais est bien plus lente.](https://cdn.prosamik.com/blogs/colima-docker-mac-build-nextjs-images/mac-virtualization-layers-20261205.svg)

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

### Temps de build avec Colima

| Setup | Workers | Pré-rendu | Build complet |
| --- | --- | --- | --- |
| Colima, 12 Go | 3 | 13,4 min | environ 14 min |
| Colima, 16 Go | 4 | 6,6 min | 8 min 22 s |
| Colima, 16 Go | 8 | 9,5 min | environ 11 min |

Plus de workers n'est pas plus rapide : avec 8, les workers, le processus principal de Next.js et Rosetta se disputent les 8 CPU de la VM, et le pré-rendu a pris 9,5 minutes au lieu de 6,6. Quatre, c'est le bon réglage sur ce Mac.

Avec 16 Go et 4 workers, un deploy complet (build, envoi sur GHCR, bascule Coolify) prend environ **12 minutes**. Sur le laptop à la maison, c'était environ 30, et sur le VPS lui-même plus de 20 minutes en cassant l'autre appli. Pendant le build, la VM utilise 16 des 24 Go de mon Mac ; quand elle est arrêtée, elle n'utilise rien.

## Colima vs Docker Desktop vs un Linux à la maison

| | Linux à la maison | Docker Desktop | Colima |
| --- | --- | --- | --- |
| Build d'images x86 | En natif | Via Rosetta | Via Rosetta |
| Build complet (ce site) | ~25 min | ~11 min (15 Go) | ~8,5 min (16 Go) |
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
| Le premier build après chaque démarrage de Colima échouait : les téléchargements Google Fonts se terminaient par "issue establishing a connection" | Juste après un démarrage, les premiers programmes x86 tournent lentement sous Rosetta (cache de traduction vide) et le téléchargement de la police abandonne ; un second essai marchait toujours | Chauffer avant de builder : lancer un court conteneur Node x86 qui télécharge depuis Google Fonts. Le build retente quand même une fois en secours |
| `colima delete` a libéré presque aucun espace disque | Colima garde le disque de données par défaut | `colima delete --data` |
| Après la désinstallation de Docker Desktop, les connexions au registre ont cassé | `credsStore: desktop` pointe vers un helper livré avec Docker Desktop | `brew install docker-credential-helper`, mettre `"credsStore": "osxkeychain"`, se reconnecter |
| L'étape de deploy renvoyait 405 | L'endpoint de deploy de Coolify est en POST maintenant | `curl -X POST` |

## Pour et contre le build sur ton Mac

**Pour**

- Rapide : 8,5 minutes pour un build qui en prenait 25 sur le laptop à la maison et plus de 20 sur le VPS.
- Le VPS ne fait que tirer et lancer des images, donc un deploy ne peut pas affamer les autres applis.
- Pas de minutes GitHub Actions, et pas de machine en plus qui doit rester allumée.
- Chaque build a un tag de commit, donc revenir en arrière revient à choisir un ancien tag.

**Contre**

- Le Mac est occupé pendant ces minutes : ventilateurs, et 16 Go de RAM.
- Disque : le disque de la VM et le cache de build prennent de la place. Mon espace libre est passé de 46 Go à 11 Go après le test d'une deuxième appli, plus grosse ; `colima delete --data` me l'a rendu.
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
Si tu veux une interface, des extensions ou Kubernetes en un clic, prends Docker Desktop. Si tu utilises Docker depuis le terminal ou des scripts, Colima est plus léger, n'a pas d'icône, et ses réglages sont des flags en ligne de commande. Dans mes builds, Colima avec 16 Go était le plus rapide des setups que j'ai essayés.

### Comment builder une image linux/amd64 sur un Mac M1, M2 ou M3 ?
Lance Docker dans une VM avec Rosetta (Colima : `--vz-rosetta` ; Docker Desktop : "Use Rosetta for x86_64/amd64 emulation") et build avec `docker build --platform linux/amd64`. Sans le flag de plateforme, tu obtiens une image arm64 qui plante sur un serveur x86 avec `exec format error`.

### Pourquoi mon build Docker a-t-il échoué avec "error reading from server: EOF" ?
En général, la VM Docker a manqué de mémoire et le moteur a été tué en plein build. Donne plus de mémoire à la VM ou réduis le parallélisme du build. Pour Next.js, baisse `experimental.cpus`.

### Coolify peut-il tirer une image privée depuis GHCR ?
Oui. Connecte le Docker du serveur à `ghcr.io` avec un token qui a `read:packages`, avec l'utilisateur sous lequel Coolify lance Docker (root sur une installation standard), puis utilise le build pack Docker Image avec le nom et le tag de ton image.

### Ai-je encore besoin de GitHub Actions ?
Non. L'image est construite sur ta propre machine et poussée directement sur le registre. Un `git push` ne fait que sauvegarder le code.

## Pour aller plus loin

Si ton appli Next.js manque toujours de mémoire sur le VPS lui-même, lis [comment je règle les limites mémoire de Next.js sur Coolify](/blogs/nextjs-memory-limits-vps-coolify) et [le watchdog pour le heap out of memory](/blogs/nextjs-heap-out-of-memory-coolify-watchdog). Si un deploy Coolify échoue sans cesse au health check, [cet article sur les health checks de Coolify](/blogs/coolify-healthcheck-nextjs-docker-railpack) couvre les causes courantes.
