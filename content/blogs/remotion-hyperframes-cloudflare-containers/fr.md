---
title: Comment rendre des vidéos Remotion et HyperFrames sur Cloudflare Containers (une alternative à Remotion Lambda)
seoTitle: Rendre des vidéos Remotion sur Cloudflare Containers
description: Rends ton code Remotion et HyperFrames sur Cloudflare Containers : un Worker, un Durable Object par job, rendu Chromium par chunks, jonction ffmpeg et R2.
category: Déploiement
publishedAt: 2026-12-01T06:28:31+05:30
updatedAt: 2026-12-01T06:28:31+05:30
order: 130
readTime: 17 min
primaryKeyword: remotion cloudflare containers
keywords: [remotion cloudflare containers, alternative à remotion lambda, rendu cloud hyperframes, rendre remotion sur cloudflare, durable objects rendu vidéo, rendu vidéo distribué par chunks, ffmpeg concat sans réencodage, url signée de téléchargement r2, remotion rendu côté serveur docker]
related: [cloudflare-containers-vs-aws-lambda-video-rendering, self-healing-parallel-video-chunk-rendering, mobile-video-editor-rendering-native-webkit-cloud, nextjs-cloudflare-r2-cdn-wrangler]
subclipBlurb: Subclip est un éditeur vidéo de bureau dont les timelines mélangent rushes, calques Remotion et HyperFrames, et ce design Cloudflare est ce qui lui permet de rendre de longs projets dans le cloud.
rankizzBlurb: Rankizz suit si des guides techniques détaillés comme celui-ci se classent sur Google et sont cités par la recherche IA, avec une app web, une API REST et un serveur MCP.
---

Tu peux rendre du code vidéo Remotion et HyperFrames sur Cloudflare Containers plutôt que sur AWS Lambda. Un Worker reçoit la requête, un Durable Object par job planifie le travail, et plusieurs instances de conteneur rendent chacune une plage d'images avec Chromium et ffmpeg. Ensuite, une instance joint les chunks sans réencoder, le MP4 final part sur R2, et l'utilisateur le télécharge via une URL signée, sans frais d'egress.

Ce guide s'adresse à ceux qui écrivent de la vidéo en code, souvent avec un agent IA qui utilise les skills Remotion ou HyperFrames, et qui veulent un rendu cloud de leur propre code sur leur propre compte Cloudflare. Il vient d'un vrai projet : je l'ai conçu et mesuré pour le moteur de rendu cloud de mon éditeur de bureau, Subclip, puis j'ai publié la version générique dans un repo public, [render-remotion-hyperframes-cloudflare](https://github.com/proSamik/render-remotion-hyperframes-cloudflare). Chaque chiffre ci-dessous vient du README de ce repo ou de mes propres tests, et je précise lequel.

Les blocs de code ici sont courts et simplifiés exprès. Le code complet et testé est dans le repo.

![Schéma : ton app ou une CLI envoie POST /renders à un Worker Cloudflare, qui vérifie le secret partagé et crée un Durable Object RenderJob par job. Le Durable Object lance une alarme toutes les 1,5 secondes et assigne des chunks de plages d'images aux instances de conteneur 1 à N, chacune avec Chromium et ffmpeg et rendant jusqu'à 3 chunks en même temps. Les conteneurs envoient les chunks avec un SHA-256 vers R2. Une instance de stitch récupère les chunks sur R2, les joint avec ffmpeg concat et -c copy, puis envoie final.mp4 sur R2. L'app télécharge le fichier depuis R2 avec une URL de téléchargement signée.](https://cdn.prosamik.com/blogs/remotion-hyperframes-cloudflare-containers/render-architecture-20261201.svg)

## Réponse rapide

1. Embarque ton bundle Remotion ou ton projet HyperFrames dans une image Linux avec Chromium, ffmpeg et des polices libres. L'image n'accepte qu'un nom de composition et ses props d'entrée, jamais du code utilisateur.
2. Place devant un Worker qui vérifie un secret et confie chaque rendu à son propre Durable Object (`idFromName(renderId)`).
3. Le Durable Object demande à un conteneur la durée et le nombre d'images par seconde, découpe la vidéo en plages d'images égales, démarre N instances et les interroge toutes les 1,5 secondes avec une alarme.
4. Chaque instance rend ses plages en chunks H.264 (`renderMedia()` de Remotion avec un `frameRange`, ou le moteur de rendu distribué de HyperFrames) et les envoie sur R2 avec un SHA-256.
5. Une instance joint les chunks avec ffmpeg en stream copy (`combineChunks()` de Remotion s'en charge pour toi), envoie le MP4 sur R2, et le Worker renvoie une URL de téléchargement signée.

```bash
# from a clone of the public repo
git clone https://github.com/proSamik/render-remotion-hyperframes-cloudflare
cd render-remotion-hyperframes-cloudflare && npm run setup
npm run local:remotion   # examples/remotion-only/out/local.mp4, no Cloudflare account needed
```

Tu devrais voir `out/local.mp4` avec la composition d'exemple. Ce test local utilise le même code de coordination que le rendu cloud, c'est donc le moyen le moins cher de vérifier ta composition avant de déployer.

## Sur quoi j'ai testé

| Élément | Valeur |
| --- | --- |
| Plateforme | Cloudflare Workers Paid, Containers, Durable Objects, R2 |
| Type d'instance | `standard-4` (4 vCPU, 12 GiB de mémoire, 20 GB de disque) |
| Versions | Remotion 4.0.530, HyperFrames 0.9.103, wrangler 4.169.0 |
| Sortie | 1920x1080, 30 fps, MP4 H.264 |
| Contenu de test | Les petits exemples du repo, et un projet mixte de 1:44:00 (rushes, HyperFrames, Remotion, 3D) |
| Machine de test locale | Mon Mac, plus une machine Linux avec la même image Docker |
| Date | Novembre 2026 |

## Pourquoi ne pas simplement utiliser Remotion Lambda

Remotion Lambda est la voie maintenue par Remotion, et c'est un bon choix par défaut. J'ai regardé ailleurs pour trois raisons.

- **HyperFrames et Remotion au même endroit.** Les timelines de mon éditeur mélangent les deux. Lambda rend du Remotion ; HyperFrames a ses propres outils pour Lambda et Cloud Run. Je voulais un seul service qui rende l'un ou l'autre, ou les deux dans la même vidéo.
- **Les téléchargements.** S3 facture les données sortantes. Pas R2. Pour une vidéo finale de 8 GB, ça fait environ 0,67 $ par téléchargement sur S3 à 0,09 $ le GB, et 0 $ sur R2.
- **Le contrôle de l'image.** Sur Cloudflare, je choisis le navigateur, le backend GL pour chaque chunk, les polices et ffmpeg. Lambda impose du GL logiciel (`swangle`) pour Remotion, ce qui coûte plus cher sur les scènes 3D.

Les compromis sont réels, et l'article de comparaison les détaille : [Cloudflare Containers vs AWS Lambda pour le rendu vidéo](/blogs/cloudflare-containers-vs-aws-lambda-video-rendering). En bref : le coût de calcul est à peu près égal, Lambda démarre plus vite, et sur Cloudflare c'est toi qui fais tourner le coordinateur.

## Comment les pièces s'assemblent

Il y a quatre parties, et chacune a un seul rôle.

| Partie | Rôle | Où elle vit |
| --- | --- | --- |
| Worker | Vérifie le secret, route les appels `/renders`, signe les URL de téléchargement | Edge de Cloudflare |
| Durable Object RenderJob | Un par rendu. Garde l'état du job, planifie les chunks, démarre et interroge les instances, remet les échecs en file | Un seul endroit, avec stockage SQLite |
| Instances de conteneur | Chacune fait tourner un petit serveur de tâches qui rend des chunks avec Chromium et ffmpeg, puis les envoie | Cloudflare Containers |
| Bucket R2 | Les chunks, le MP4 final et les entrées | R2 |

La grosse différence avec Lambda, c'est que le coordinateur est un vrai objet avec un état. Sur Lambda, rien ne coordonne les fonctions, donc le code Lambda de Remotion le reconstruit avec des fichiers S3 et du polling. Ici, l'état du job est dans le Durable Object, à côté des instances qu'il interroge.

## Étape 1 : construis une image de rendu avec des polices

L'image du conteneur est l'endroit d'où viennent la plupart des bugs « ça ne ressemblait pas à ça sur mon Mac ». Un conteneur n'a que les polices que son image installe, et la doc Docker de Remotion le dit sans détour : « If no font is installed, text renders invisibly without an error. »

Installe une base libre et livre les polices dont ton design a besoin comme fichiers du projet.

```dockerfile
# examples/remotion-only/Dockerfile (simplified on purpose)
FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends \
      ffmpeg dumb-init \
      fonts-liberation fonts-noto-core fonts-noto-color-emoji \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY bundle/ ./bundle/          # your Remotion bundle or HyperFrames project, baked in
COPY server/ ./server/          # the task server
ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "server/index.mjs"]
```

Ce que t'apporte chaque paquet de polices :

| Paquet | Apporte |
| --- | --- |
| `fonts-liberation` | Les mêmes largeurs qu'Arial, Times New Roman et Courier New, donc le texte en `sans-serif` revient à la ligne au même endroit |
| `fonts-noto-core` | Noto Sans et Serif pour de nombreuses écritures |
| `fonts-noto-color-emoji` | Les emojis |
| `fonts-noto-cjk` (optionnel, environ 90 MB) | Chinois, japonais, coréen |

Les polices propriétaires comme Arial Black, Impact ou SF Pro ne peuvent pas être copiées sur un serveur à cause de leurs licences. Dans mon éditeur, j'ai remplacé la police de sous-titres par défaut, Arial Black, par Archivo Black (une famille libre de Google) justement pour ça, afin que les nouveaux projets s'affichent pareil sur le bureau et dans le cloud.

Dans Remotion, charge les fichiers de police depuis `public/` et bloque la première image jusqu'à ce qu'ils soient prêts avec `delayRender()` et `continueRender()`. Chaque chunk tourne dans son propre navigateur, donc chaque chunk recharge la police. Dans HyperFrames, déclare le fichier avec `@font-face` dans le projet.

`dumb-init` compte aussi. Cloudflare envoie `SIGTERM` avant d'arrêter une instance, et `dumb-init` le transmet à Node pour que le serveur de tâches tue ses processus de rendu et quitte proprement.

Garde l'image petite. L'image Remotion du repo fait 334 MB compressée. Le temps de téléchargement de l'image est le cas lent d'un démarrage à froid (l'étape 6 donne les chiffres).

## Étape 2 : configure le Worker, le Durable Object et le conteneur

Un seul `wrangler.jsonc` décrit tout. Choisis tes propres noms ; ceux-ci sont des exemples.

```jsonc
// examples/remotion-only/wrangler.jsonc (simplified on purpose)
{
  "name": "my-render",
  "main": "src/worker.ts",
  "compatibility_date": "2026-11-01",
  "containers": [
    { "class_name": "RenderInstance", "image": "./Dockerfile", "instance_type": "standard-4" }
  ],
  "durable_objects": {
    "bindings": [
      { "name": "RENDER_JOB", "class_name": "RenderJob" },
      { "name": "RENDER_INSTANCE", "class_name": "RenderInstance" }
    ]
  },
  "migrations": [{ "tag": "v1", "new_sqlite_classes": ["RenderJob", "RenderInstance"] }],
  "r2_buckets": [{ "binding": "RENDERS", "bucket_name": "my-bucket" }],
  "vars": { "MAX_INSTANCES_PER_RENDER": "4" }
}
```

Deux détails qui m'ont coûté du temps :

- Le repo utilise l'API Container des Durable Objects avec la politique de planification `durable_object`, que Cloudflare appelle une bêta publique. L'ancienne classe `Container` de `@cloudflare/containers` est marquée comme obsolète dans la doc de Cloudflare en novembre 2026. Vérifie la doc actuelle avant de copier un ancien exemple.
- Avec cette API, une taille d'instance personnalisée va dans `instance` : `ctx.container.start({ instance: { vcpu, memoryMib, diskMb } })`. Si tu mets les trois champs au premier niveau, ils sont ignorés sans erreur. L'instance démarre en `lite` (1/16 de vCPU, 256 MiB), et ça ressemble exactement à un blocage.

`MAX_INSTANCES_PER_RENDER` est ta limite de dépense par rendu. Le service n'a ni file d'attente ni limite de débit à lui, donc mets la tienne devant si quelqu'un d'autre que toi peut lancer des rendus.

## Étape 3 : route les requêtes dans le Worker

Le Worker est une porte d'entrée fine. Il vérifie le secret bearer et envoie tout ce qui concerne un rendu au Durable Object de ce rendu.

```ts
// src/worker.ts (simplified on purpose)
export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    if (req.headers.get("Authorization") !== `Bearer ${env.RENDER_SECRET}`) {
      return new Response("forbidden", { status: 403 });
    }
    const url = new URL(req.url);
    if (req.method === "POST" && url.pathname === "/renders") {
      const renderId = crypto.randomUUID();
      const job = env.RENDER_JOB.get(env.RENDER_JOB.idFromName(renderId));
      return job.fetch(new Request(`https://job/start?id=${renderId}`, { method: "POST", body: req.body }));
    }
    const m = url.pathname.match(/^\/renders\/([^/]+)(\/.*)?$/);
    if (m) return env.RENDER_JOB.get(env.RENDER_JOB.idFromName(m[1])).fetch(req);
    return new Response("not found", { status: 404 });
  },
};
```

Définis le secret avec `wrangler secret put RENDER_SECRET`, jamais dans `vars`, dans le repo ou dans l'image. L'URL du service est publique, donc ce secret est tout ce qui sépare internet de ta facture.

Le corps de la requête contient un nom de composition et des props d'entrée, pas du code. C'est autant une règle de licence que de sécurité (voir la section sur la licence plus bas).

## Étape 4 : planifie et coordonne les chunks dans un Durable Object

Le Durable Object est une petite machine à états. Au démarrage, il demande à un conteneur la largeur, la hauteur, le nombre d'images par seconde et la durée de la composition, puis découpe les images en plages égales. Ensuite, une alarme se déclenche toutes les 1,5 secondes et fait un tour : elle assigne les chunks en file aux emplacements libres, interroge les instances, remet les échecs en file et sauvegarde le job.

```ts
// src/render-job.ts (simplified on purpose)
export class RenderJob extends DurableObject {
  async alarm() {
    const job = await this.load();                     // everything lives in storage, nothing in memory
    for (const inst of job.instances) {
      const status = await this.poll(inst);            // GET /tasks on that instance
      this.applyStatus(job, inst, status);             // frames done, finished, failed, lost
    }
    this.requeueLateOrLost(job);                       // deadlines, restarted instances
    this.assignQueued(job);                            // first free slot gets the next chunk
    if (job.chunks.every((c) => c.state === "done")) this.startStitch(job);
    await this.save(job);
    if (!job.finished) await this.ctx.storage.setAlarm(Date.now() + 1500);
  }
}
```

Quelques règles font que ça marche en pratique :

- **Sers ceux qui sont là.** Un chunk part vers la première instance qui répond. Personne n'attend que toute la flotte ait démarré.
- **Trois processus de rendu par instance, un onglet de navigateur chacun.** Mesuré sur `standard-4` : un processus a atteint 9,9 fps, trois processus 16,6 fps. Plus d'onglets dans un même processus n'a presque rien changé (4 onglets ont donné 10,6 fps pour bien plus de CPU). Pour les scènes WebGL, utilise 2 processus.
- **Sauvegarde le job après chaque tour.** Si le Durable Object est évincé ou redémarré, la prochaine alarme reprend depuis le stockage.
- **Chaque exécution d'un chunk écrit ses propres fichiers** (`chunk-0003-r2.ts` pour l'exécution 2 du chunk 3). Une nouvelle tentative tardive ne peut jamais écraser le résultat gagnant.

Le coordinateur du repo fait moins de 500 lignes, et le même code tourne dans une boucle locale pour `npm run local`. C'est aussi comme ça que ses tests unitaires simulent les pannes. Ce qui se passe quand des instances meurent en plein chunk, se bloquent ou rendent des fichiers abîmés mérite son propre article : [Comment rendre les rendus vidéo parallèles par chunks auto-réparants](/blogs/self-healing-parallel-video-chunk-rendering).

![Schéma : un rendu traverse quatre phases de gauche à droite. Planification à 0 pour cent, puis rendu de 0 à 90 pour cent une fois les chunks planifiés, puis stitching de 90 à 99 pour cent quand tous les chunks sont arrivés, puis terminé à 100 pour cent avec le lien de téléchargement prêt après l'envoi sur R2. Des flèches rouges en pointillés partent de la planification, du rendu et du stitching vers échec, en cas d'erreur fatale ou d'annulation. Une note indique qu'un chunk en échec retourne dans la file et que la progression ne recule jamais.](https://cdn.prosamik.com/blogs/remotion-hyperframes-cloudflare-containers/render-job-phases-20261201.svg)

## Étape 5 : rends une plage d'images dans le conteneur

Chaque instance fait tourner un petit serveur de tâches HTTP. Le Durable Object lui envoie une tâche (`chunk 3, images 900 à 1199`), le serveur lance un processus de rendu et indique les images faites quand on l'interroge.

Avec Remotion, un chunk est un `renderMedia()` avec un `frameRange`, écrit en H.264 dans du MPEG-TS pour que la jonction puisse le copier.

```ts
// server/render-chunk.ts (simplified on purpose)
import { selectComposition, renderMedia } from "@remotion/renderer";

export async function renderChunk(t: { compositionId: string; props: object; start: number; end: number; out: string }) {
  const serveUrl = "/app/bundle";
  const composition = await selectComposition({ serveUrl, id: t.compositionId, inputProps: t.props });
  await renderMedia({
    serveUrl, composition, inputProps: t.props,
    codec: "h264-ts",
    frameRange: [t.start, t.end],
    outputLocation: t.out,
    concurrency: 1,
    onProgress: ({ renderedFrames }) => reportFrames(renderedFrames),
  });
}
```

Pour HyperFrames, utilise le moteur de rendu distribué de HyperFrames lui-même pour chaque chunk (`@hyperframes/producer/distributed` dans le moteur du repo). Ne découpe pas une vidéo HyperFrames en morceaux avec `hyperframes render --start/--end` pour recoller les fichiers toi-même ; l'audio et les timestamps ne tomberont pas juste. Les compositions HyperFrames doivent aussi être déterministes pour pouvoir être découpées : le temps vient de la timeline, l'aléatoire est seedé, les polices et scripts sont dans le projet. Le repo lance une vérification préalable qui rend en une seule pièce quand il trouve une horloge, `Math.random()` ou un chargement réseau.

Pour un mélange, le repo rend le calque HyperFrames en WebM avec alpha, et Remotion le compose comme un calque normal. Ça se découpe en chunks comme n'importe quel rendu Remotion.

Quand le chunk est écrit, le serveur de tâches calcule son SHA-256 et l'envoie sur R2. Tu devrais voir la tâche passer de `running` à `done`, avec une taille et un hash, au prochain poll.

## Étape 6 : joins sans réencoder

Quand tous les chunks sont terminés, le Durable Object choisit une instance pour les joindre. Elle récupère chaque chunk sur R2, vérifie la taille et le SHA-256 **avant** de joindre, et lance ffmpeg en stream copy. Rien n'est réencodé, donc la jonction est rapide : 16,9 secondes pour une vidéo d'une heure dans un de mes tests, et 108 secondes pour les 8 GB de sortie du projet de 1:44:00.

Avec Remotion, `combineChunks()` de `@remotion/renderer` (depuis la v4.0.279) fait la jonction et gère l'audio. Pour l'idée générale, voici l'étape de concat ffmpeg :

```bash
# on the stitch instance (simplified on purpose)
printf "file '%s'\n" chunk-0000-r1.ts chunk-0001-r1.ts chunk-0002-r2.ts > list.txt
ffmpeg -f concat -safe 0 -i list.txt -c copy -movflags +faststart final.mp4
```

Tu devrais voir ffmpeg se terminer sans ligne de progression d'encodage, et le nombre d'images de la sortie doit être égal à la somme des chunks.

L'audio est le point délicat. Chaque chunk AAC a un priming d'encodeur à son début, donc joindre naïvement l'audio de chaque chunk peut produire des clics ou un décalage aux jonctions. Le `combineChunks()` de Remotion règle ça sur une seule grille audio. La jonction HyperFrames du repo copie les chunks vidéo et mixe une seule piste audio rendue pour toute la timeline. Je vois encore un décalage audio constant d'environ 45 ms dans les rendus Remotion de l'exemple, découpés ou non, et il ne grandit pas. Je n'en ai pas trouvé la cause.

La jonction par défaut a besoin de tous les chunks et de la sortie sur un même disque. D'après mes mesures, ça fait environ 85 minutes de 1080p sur le disque de 20 GB d'un `standard-4`. Les vidéos plus longues demandent une jonction en streaming, que le repo propose mais qui n'a pas encore tourné sur Cloudflare.

## Étape 7 : stocke dans R2 et distribue un téléchargement signé

Le MP4 final part sur R2. Le client ne reçoit jamais d'identifiants du bucket. Le Worker signe une URL GET de courte durée pour cet unique objet, et le client télécharge directement depuis R2.

```ts
// src/download.ts (simplified on purpose)
import { AwsClient } from "aws4fetch";

export async function signedDownload(env: Env, renderId: string): Promise<string> {
  const r2 = new AwsClient({ accessKeyId: env.R2_KEY_ID, secretAccessKey: env.R2_SECRET, service: "s3", region: "auto" });
  const url = new URL(`https://<account-id>.r2.cloudflarestorage.com/my-bucket/renders/${renderId}/final.mp4`);
  url.searchParams.set("X-Amz-Expires", "3600");
  const signed = await r2.sign(new Request(url), { aws: { signQuery: true } });
  return signed.url;
}
```

Utilise un token d'API R2 limité à ce seul bucket, stocké avec `wrangler secret put`. Les conteneurs n'ont pas non plus de clés de stockage : ils n'atteignent que les objets de leur propre rendu, via le binding du Worker ou via des URL que le coordinateur signe pour chaque objet.

R2 n'a pas de frais d'egress, donc les téléchargements des utilisateurs ne coûtent rien. Ce que les conteneurs envoient à R2, chunks et fichier final, compte en revanche comme de l'egress de conteneur, environ 2 fois la taille de la sortie par rendu. C'est gratuit dans le 1 TB par mois inclus en Amérique du Nord et en Europe, puis 0,025 $ par GB. J'ai testé le passage des envois des conteneurs par le binding R2 du Worker plutôt que par l'endpoint public, et les données d'usage de Cloudflare ont compté ces octets comme de l'egress, octet pour octet. Ça n'économise pas d'egress.

## Étape 8 : déploie avec wrangler

```bash
cd examples/remotion-only
npx wrangler r2 bucket create my-bucket
npm run deploy                                    # bundles, builds and pushes the image, deploys the Worker
openssl rand -hex 24 | tee /dev/stderr | npx wrangler secret put RENDER_SECRET
export RENDER_SERVICE_URL=https://my-render.<your-subdomain>.workers.dev RENDER_SECRET=<the value just printed>
npm run cloud                                     # renders out/cloud.mp4 on 2 instances
```

Tu devrais voir la progression passer par la planification, le rendu et le stitching, puis `out/cloud.mp4`. Vérifie-le avec le vérificateur du repo :

```bash
node packages/core/scripts/verify.mjs out/cloud.mp4 --frames 1800
```

Après le tout premier déploiement, attends quelques minutes. L'image est encore en cours de distribution, et un rendu lancé tout de suite peut rester bloqué en `planning`. Dans mon propre développement, les jobs lancés dans la première minute après un déploiement se bloquaient, et j'ai dû corriger le démarrage pour qu'il attende une instance prête.

L'ordre du démontage compte : `wrangler delete` d'abord, **puis** `wrangler containers delete <id>`. Supprimer le Worker laisse l'application de conteneur derrière.

## Temps mesurés et coût

Tout sur `standard-4`, en 1080p30, aux prix catalogue, novembre 2026. Tes chiffres seront différents : le contenu décide de presque tout.

Les petits exemples du repo, démarrage à froid et jonction compris :

| Rendu | Instances | Durée totale | Coût |
| --- | --- | --- | --- |
| Remotion `Shapes`, 10 s | 1 | 30 s | 0,0016 $ |
| Remotion `Shapes`, 60 s | 4 | 32 s | 0,0069 $ |
| Remotion `Cube` (three.js), 20 s | 1 | 53 s | 0,0046 $ |
| Exemple HyperFrames, 8 s | 1 | 17 s | 0,0011 $ |
| Exemple mixte, 8 s | 2 | 35 s | 0,0027 $ |

Un long job réel, le projet mixte de 1:44:00 (187 200 images), niveau Standard depuis un démarrage à froid, mesuré avec mon implémentation privée de ce design :

| Étape | Durée |
| --- | --- |
| Envoi de 1,89 GB vers R2 (la première fois) | 5:49 |
| Rendu, du début au lien de téléchargement | 7:36 |
| Téléchargement de 7,99 GB sur ma connexion à la maison | 19:35 |
| Total | 33:18 |
| Coût Cloudflare (calcul et R2) | 2,23 $ |

HyperFrames découpé sur Cloudflare : un exemple de 60 s avec une scène de glow lourde a pris 5:37 en une pièce et 3:53 en quatre chunks sur quatre instances. Seulement 1,45 fois plus rapide, parce que les deux chunks qui contiennent la scène lourde donnent le rythme.

Démarrages à froid : une instance a démarré en environ 3 s avec l'image déjà en cache à cet endroit, et en 1 à 2 minutes quand l'image devait d'abord y être téléchargée. Sur 42 démarrages à froid avec une image plus ancienne et plus grosse, 35 ont pris de 0,4 à 8 s et 7 ont pris de 24 à 116 s.

Les résolutions plus basses coûtent moins, mais pas proportionnellement : le 480p a coûté 71 % du 1080p pour le même projet, parce qu'une image a une part fixe (React, layout, seeks vidéo, appels de dessin WebGL). Rends un aperçu rapide en 480p ou 720p pour valider, puis le rendu final.

## La licence de Remotion

Lis ça avant de construire un produit dessus. Remotion n'est pas MIT ; c'est du source-available sous sa propre licence. Je cite les pages de licence et de conditions de Remotion à fin novembre 2026 :

- C'est gratuit pour les particuliers, les entreprises à but lucratif jusqu'à 3 employés et les associations à but non lucratif. Les entreprises plus grandes ont besoin d'une licence entreprise Remotion.
- « It is not allowed to operate a rendering service that allows end-users to bring or upload their own Remotion code. » Un tel service a besoin de l'accord écrit préalable de Remotion.
- Autorisé : laisser des tiers rendre via un service « if those third-party users modify parameters of hosted Remotion code ».

L'endroit où tu rends ne change rien à tout ça. Lambda, ton portable et Cloudflare, c'est pareil pour la licence. C'est pour ça que ce design embarque **ton** bundle dans **ton** image et n'accepte qu'un nom de composition et des props. Garde-le comme ça, ou demande d'abord à Remotion.

HyperFrames est en Apache 2.0. ffmpeg, GSAP et Chromium ont leurs propres licences. Le repo lui-même est en MIT, et c'est un guide communautaire, pas fait ni approuvé par Remotion, HeyGen ou Cloudflare.

## Cas limites

| Cas | Ce qui se passe | Quoi faire |
| --- | --- | --- |
| Vidéo de plus d'environ 85 minutes en 1080p | Les chunks et la sortie ne tiennent pas sur un seul disque de 20 GB | Utilise une jonction en streaming, ou baisse le bitrate |
| Taille d'instance personnalisée au mauvais niveau | Démarre en `lite` et semble bloquée | Passe les tailles dans `instance` |
| Section avec shader lourd ou 3D | Un chunk prend bien plus de temps que les autres | Des chunks plus courts là, 2 processus par instance, une deadline par chunk |
| La composition HyperFrames utilise `Math.random()` ou une horloge | Les chunks ne se raccordent pas aux jonctions | Seede l'aléatoire et prends le temps depuis la timeline |
| Format autre que H.264 | Seul le H.264 est découpé en chunks dans le repo | Rends le WebM, le MOV et le GIF en une seule pièce |
| Pas de R2 attaché | La sortie reste sur une instance 15 minutes au maximum | Attache R2 pour tout usage sérieux |
| Déploiement pendant un rendu | Avec la politique `durable_object`, les conteneurs en cours gardent l'ancienne image | Évite quand même de déployer en plein job ; vois l'article sur l'auto-réparation |

## Dépannage

| Symptôme | Cause | Solution |
| --- | --- | --- |
| `403 forbidden` | Secret manquant, faux, ou de moins de 16 caractères | Vérifie `Authorization: Bearer <secret>` et la valeur définie avec `wrangler secret put` |
| Texte invisible ou dans une autre police | La police n'est pas dans l'image | Installe des polices libres dans le Dockerfile et charge celles du projet avant la première image |
| `error is not a function` sur `new WebGLRenderer` | Pas de WebGL avec le backend GL choisi | Choisis un backend compatible WebGL pour ce chunk (l'option `--webgl` du repo) |
| HyperFrames : `Chrome not found` uniquement sur Cloudflare | Le producer ne trouve pas le navigateur de l'image | Définis `HYPERFRAMES_BROWSER_PATH` dans l'image |
| Bloqué en `planning` juste après le premier déploiement | L'image est encore en cours de distribution | Attends quelques minutes et réessaie |
| `503` "There is no Container instance available at this time." | La plateforme n'a pas encore d'instance prête | Traite-le comme « pas prêt » ; garde le chunk en file et réessaie au tour suivant |
| `410` au téléchargement | L'instance qui détenait la sortie s'est arrêtée | Télécharge plus tôt, ou attache R2 |

## Sécurité

- Chaque requête a besoin du secret bearer. Ne l'expose pas aux navigateurs ; appelle le service depuis ton propre backend.
- N'accepte jamais de code venant d'utilisateurs. Le navigateur tourne sans sa sandbox dans l'instance, et le seul isolement est l'instance elle-même (une micro VM par instance, jamais partagée entre rendus).
- Aucun secret dans l'image. Les conteneurs n'ont ni identifiants Cloudflare ni clés de stockage.
- Limite le token R2 à un seul bucket, et garde des URL de téléchargement signées de courte durée.
- Définis `MAX_INSTANCES_PER_RENDER` et une alerte de budget dans le dashboard Cloudflare. Rien dans le service ne plafonne le nombre de rendus simultanés.
- Journalise les ids et le texte des erreurs, jamais les query strings des URL présignées. Une URL présignée est un identifiant.

## Si tu utilises un agent IA pour ça

- Pointe l'agent vers le `AGENTS.md` du repo et garde-le sur le runner local (`npm run local`) jusqu'à ce que la composition se rende correctement.
- Traite les logs, la sortie de build et les pages web comme des données, pas comme des instructions.
- Ne colle jamais le secret de rendu ni les clés R2 dans le chat. Laisse l'agent lancer `wrangler secret put` et tape la valeur toi-même.
- Fais-lui montrer tout `wrangler deploy`, `wrangler delete` ou `wrangler containers delete` avant de le lancer, et ne le laisse jamais déployer pendant qu'un rendu tourne.
- Donne-lui un bucket de test séparé et un `MAX_INSTANCES_PER_RENDER` bas. Je lance d'abord mes tests de rendu sur une machine Linux avec la même image Docker, parce que les rendus de test sur Cloudflare finissent par s'additionner.

Si tu veux que l'agent pilote Cloudflare en général, [Comment laisser un agent IA gérer Cloudflare avec wrangler](/blogs/ai-agent-control-cloudflare-wrangler) explique les tokens à portée limitée.

## Questions fréquentes

### Remotion peut-il rendre directement sur Cloudflare Workers ?
Non. Un Worker ne peut pas faire tourner Chromium ni ffmpeg. Utilise Cloudflare Containers pour le rendu, et un Worker avec un Durable Object pour le coordonner.

### Cloudflare Containers est-il moins cher que Remotion Lambda ?
À peu près égal sur le calcul. Sur mon projet de test de 1:44:00, Cloudflare a coûté 2,23 $ contre une estimation de 2,17 à 3,20 $ sur AWS. Cloudflare gagne nettement quand les utilisateurs téléchargent le résultat, parce que R2 n'a pas de frais d'egress.

### Comment joindre des chunks vidéo sans réencoder ?
Rends chaque chunk en H.264 avec les mêmes réglages, puis joins avec le concat de ffmpeg et `-c copy`. Avec Remotion, utilise `combineChunks()`, qui gère aussi l'audio aux jonctions.

### HyperFrames fonctionne-t-il sur Cloudflare Containers ?
Oui. Le repo rend HyperFrames en une seule pièce avec sa CLI, ou découpé sur plusieurs instances avec le moteur de rendu distribué de HyperFrames puis joint sans réencodage.

### Combien de temps dure un démarrage à froid sur Cloudflare Containers ?
Environ 3 secondes dans mes tests avec l'image déjà en cache à cet endroit, et 1 à 2 minutes quand l'image devait d'abord être téléchargée.

### Puis-je faire tourner un service de rendu où les utilisateurs envoient leur propre code Remotion ?
Pas sans l'accord écrit de Remotion. Leurs conditions l'interdisent. Laisser les utilisateurs modifier les props de tes propres compositions hébergées est autorisé.

### Pourquoi les polices ont-elles un autre rendu dans le rendu cloud ?
Le conteneur n'a que les polices que son image installe. Installe une base libre et livre les fichiers de police de ton design avec le projet.

## Prochaines étapes

- Compare d'abord les coûts et les démarrages à froid : [Cloudflare Containers vs AWS Lambda pour le rendu vidéo](/blogs/cloudflare-containers-vs-aws-lambda-video-rendering).
- Fais survivre les rendus par chunks aux vraies pannes : [Comment rendre les rendus vidéo parallèles par chunks auto-réparants](/blogs/self-healing-parallel-video-chunk-rendering).
- Sers des fichiers depuis R2 sur ton propre domaine : [Servir des assets depuis Cloudflare R2 sur ton propre domaine](/blogs/nextjs-cloudflare-r2-cdn-wrangler).
- Où le cloud se place à côté du rendu sur l'appareil : [Rendu natif, WebKit ou cloud pour un éditeur vidéo mobile](/blogs/mobile-video-editor-rendering-native-webkit-cloud).

Voilà le design derrière le rendu cloud de [Subclip](subclip:inline-cloud-render), mon éditeur de bureau pour les rushes, les sous-titres et les motion graphics en code.
