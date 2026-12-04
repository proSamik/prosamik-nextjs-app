---
title: Rendu vidéo parallèle : comment faire en sorte que les chunks se réparent tout seuls (deadlines, checksums, retries)
seoTitle: Rendu vidéo par chunks : l'auto-réparation en pratique
description: Quatre pannes réelles du rendu vidéo par chunks dans le cloud et leurs correctifs : deadline par chunk, watchdog, SHA-256, retries sur instance neuve, PostHog.
category: Observabilité
publishedAt: 2026-12-01T06:32:15+05:30
updatedAt: 2026-12-01T06:32:15+05:30
order: 132
readTime: 16 min
primaryKeyword: rendu vidéo parallèle auto-réparant
keywords: [rendu vidéo auto-réparant, retries rendu parallèle par chunks, deadline et watchdog de rendu, checksum sha-256 transfert de chunks, pannes de rendu distribué, redémarrage cloudflare containers, remotion rendu bloqué, posthog suivi d'erreurs rendu, hedged requests stragglers]
related: [remotion-hyperframes-cloudflare-containers, cloudflare-containers-vs-aws-lambda-video-rendering, posthog-error-tracking-coolify-vercel, compare-two-video-renders-ssim-ffmpeg]
subclipBlurb: Subclip est un éditeur vidéo de bureau qui sait rendre de longs projets dans le cloud, et ces règles d'auto-réparation évitent qu'un chunk en panne devienne un export raté.
rankizzBlurb: Rankizz suit si des articles techniques comme celui-ci se classent sur Google et sont cités par la recherche IA, avec une app web, une API REST et un serveur MCP.
---

Un rendu vidéo parallèle découpe la vidéo en chunks, les rend sur plein de machines en même temps, puis les recolle. Avec assez de chunks, il y a toujours quelque chose qui casse sur un gros job : une instance redémarre, un rendu se fige, un fichier arrive abîmé, ou tout le job attend dans le vide. Un rendu auto-réparant traite chacun de ces cas comme un événement normal. Il donne une deadline à chaque chunk, tue les rendus qui ne sortent plus de frames, vérifie chaque fichier avec un SHA-256, retente sur une instance neuve et enregistre chaque panne sous la forme d'un seul événement structuré.

Ça s'adresse à toi si tu fais tourner des rendus par chunks (Remotion, HyperFrames, ffmpeg, Blender) sur des conteneurs ou des fonctions serverless. C'est écrit à partir d'un vrai projet. J'ai rencontré les quatre pannes ci-dessous en construisant le moteur de rendu cloud de mon éditeur vidéo de bureau, Subclip, sur Cloudflare Containers, et les correctifs génériques sont dans le repo public [render-remotion-hyperframes-cloudflare](https://github.com/proSamik/render-remotion-hyperframes-cloudflare). L'architecture est détaillée dans [Comment rendre Remotion et HyperFrames sur Cloudflare Containers](/blogs/remotion-hyperframes-cloudflare-containers).

Deux des quatre causes ne sont toujours pas totalement expliquées, et je le dis là où ça compte. Les correctifs ne dépendent pas de la cause.

![Schéma : la machine à états d'un chunk. Un chunk démarre en file d'attente, passe en rendu sur une instance quand il y en a une de libre, puis en envoyé avec vérification du SHA-256 après la dernière frame, et en terminé et vérifié quand le hash correspond. Depuis le rendu, une deadline, l'absence de progression ou une instance perdue renvoient le chunk en file sur une instance neuve, en rouge. Depuis envoyé, trois hashs qui ne correspondent pas le renvoient aussi en file. De retour en file, il repasse en file d'attente au tour suivant, ou en job échoué quand les retries sont épuisés. Une note précise qu'un chunk lent mais vivant reçoit un rendu de secours sur une autre instance et que le premier résultat l'emporte.](https://cdn.prosamik.com/blogs/self-healing-parallel-video-chunk-rendering/chunk-state-machine-20261201.svg)

## Réponse rapide

1. **Donne à chaque chunk une deadline et une limite sans progression.** Dans mon design : deadline `max(300 s, frames / 1.5 fps)`, et aucune nouvelle frame pendant `max(150 s, deadline / 2)`. Au-delà de l'une ou l'autre, détruis l'instance et remets le chunk en file.
2. **Mets un watchdog dans le conteneur** qui tue le process de rendu si aucune frame n'a été terminée depuis un délai fixé. Ne fais pas confiance au timeout du moteur de rendu lui-même.
3. **Vérifie un SHA-256 à chaque étape.** Une différence veut dire : retélécharger (jusqu'à 3 fois), puis refaire le rendu du chunk. Fais passer les chunks par du stockage objet, pas de conteneur à conteneur.
4. **Retente sur une instance neuve et compte les échecs selon le responsable.** Un redémarrage d'instance ne consomme pas les retries du chunk ; un chunk qui plante en boucle, si.
5. **Ne déploie jamais pendant qu'un job tourne, et journalise chaque panne** sous la forme d'un seul événement structuré avec l'id du job, le chunk, la tentative, l'instance et la phase.

```ts
// coordinator/limits.ts (simplified on purpose)
const deadlineSeconds = Math.max(300, chunk.frames / 1.5);
const noProgressSeconds = Math.max(150, deadlineSeconds / 2);
```

## Sur quoi j'ai testé

| Élément | Valeur |
| --- | --- |
| Plateforme | Cloudflare Containers (`standard-4`), Workers, Durable Objects, R2 |
| Moteurs de rendu | Rendu côté serveur Remotion et HyperFrames, Chromium et ffmpeg dans une image Linux |
| Coordinateur | Un Durable Object par job, qui interroge chaque instance toutes les 1,5 s |
| Jobs de test | Environ 93 jobs au premier tour, puis des projets d'une heure et de 1:44:00 sur 24 à 292 instances |
| Suivi d'erreurs | PostHog |
| Date | Novembre 2026 |

## Ce qui a cassé en premier

Ces quatre pannes sont arrivées sur de vrais Cloudflare Containers, dans cet ordre, avant que la plupart des correctifs n'existent.

| Panne | Fréquence | Cause | Correctif |
| --- | --- | --- | --- |
| Instance redémarrée en plein chunk | 3 jobs au premier tour ; plus tard 44 exécutions de chunk sur 952 dans un job | Confirmée au premier tour : mes propres déploiements redémarraient des instances en cours. Les autres : inconnue | Retry sur une instance neuve, non compté contre le chunk ; pas de déploiement en plein job |
| Rendu bloqué qui ne revient jamais | 1 groupe de chunks dans un job d'une heure | Pas totalement connue. Le timeout du moteur de rendu n'a jamais déclenché | Deadline par chunk, limite sans progression, watchdog dans le conteneur |
| Fichier de chunk corrompu en transit | 7 à 19 fichiers de chunk sur 144 par export | Fichiers passés de conteneur à conteneur via le Worker. Pourquoi : inconnu | SHA-256 à chaque étape, retry, transfert via R2 |
| Job calé sans rien qui tourne | La plupart des groupes de chunks dans un run à 24 instances | Le client a pris « aucune instance disponible pour l'instant » pour une erreur | Traiter ce `503` comme « pas prêt » et garder les chunks en file |

### 1. Mon propre déploiement a redémarré des instances en plein chunk

Au premier tour de jobs de test, trois jobs ont perdu des chunks en plein rendu. Le serveur de tâches de l'instance était revenu, mais il ne connaissait plus la tâche, et les fichiers avaient disparu. La cause, c'était moi : je déployais des correctifs pendant que des jobs tournaient, et avec l'ancienne politique de scheduling `default`, un déploiement parcourt les instances en cours (`SIGTERM`, puis `SIGKILL` au bout de 15 minutes). Dans un job ultérieur, 44 exécutions de chunk sur 952 ont été perdues à cause de redémarrages, la plupart juste après un déploiement.

Tous les redémarrages n'étaient pas de mon fait. Dans un job d'une heure, un groupe de chunks a été perdu à cause d'un redémarrage à 8 minutes 19 secondes, sans aucun déploiement en cours. La doc de Cloudflare dit que les hôtes sont redémarrés « on an irregular cadence ». Impossible pour moi de distinguer un redémarrage de la plateforme d'un crash, parce que l'instance morte a emporté ses logs avec elle.

### 2. Un rendu s'est figé et le timeout n'a jamais déclenché

Une vidéo d'une heure (108 000 frames) a été découpée en 48 groupes de 2 250 frames sur jusqu'à 24 instances. À 21:20 après l'envoi, 47 groupes sur 48 étaient terminés. Puis la progression est restée à 98 % pendant quatre minutes. Une instance rendait la plage de 45:00 à 46:15 de la vidéo et ne revenait jamais. Le timeout de 180 secondes de Remotion n'a pas déclenché, ce qui pointe vers un navigateur ou un décodage vidéo figé, pas une frame lente. Mon client de test n'avait pas de deadline par groupe, donc il a juste attendu.

J'ai arrêté cette instance à la main à 25 minutes. La plage a alors été refaite sur une instance neuve et a pris encore environ 18 minutes. Le job entier s'est terminé à 44:12, dont plus de la moitié à cause d'un seul groupe.

Quand j'ai rendu de courts morceaux de ce passage sur des instances neuves, ils sont bien allés au bout, à 0,3 à 0,7 fps contre environ 10 fps pour le reste du projet, sur chaque instance essayée. Donc une partie de l'histoire, c'est une section pathologiquement lente dans le projet, et une partie, c'est un rendu qui n'est vraiment jamais revenu. Je ne sais pas quelle couche explique la section lente. Le correctif couvre les deux.

### 3. Des chunks arrivaient abîmés sans aucune erreur

Quand les chunks voyageaient d'un conteneur au conteneur d'assemblage en passant par le Worker, certains arrivaient à la bonne taille mais avec les mauvais octets. Aucune erreur d'un côté comme de l'autre. C'était 7 à 19 fichiers de chunk sur 144 par export, et 1 sur 12 dans un test isolé, alors que les téléchargements des mêmes fichiers vers mon Mac étaient propres 12 fois sur 12. Dans le job d'une heure, la vérification a détecté et refait 31 transferts abîmés. Dans un job plus large ensuite, 89 transferts sur 1 800. Avant que la vérification existe, deux sorties étaient tout simplement fausses.

Je ne sais pas pourquoi ce chemin corrompt les données. Ça ressemble à un défaut du streaming sur ce saut. Via R2, je n'ai vu aucune différence sur 1 200 plus 3 600 envois de chunks et autant de téléchargements.

### 4. Le job a calé sans que rien ne tourne

Dans un run à 24 instances, la plupart des groupes de chunks ont échoué tout de suite. Rien n'était cassé. Cloudflare mettait du temps à fournir des instances (jusqu'à 3 minutes) et répondait par un `503` « There is no Container instance available at this time. » Mon client de test l'a lu comme une erreur. Plus tard, pendant la mise à disposition de 152 instances, j'ai vu ce même `503` 121 fois.

Un blocage voisin : les jobs lancés dans la première minute après un déploiement restaient figés tant que la nouvelle image se distribuait encore. Vu de l'extérieur, les deux se ressemblent : un job qui reste à un pourcentage sans aucune instance au travail.

## Étape 1 : modélise chaque chunk comme une machine à états

Chaque correctif ci-dessous est une transition dans une petite machine à états par chunk. Garde-la explicite, sauvegarde-la après chaque tour, et fais-en le seul endroit qui décide de la suite.

| État | Passe à | Quand |
| --- | --- | --- |
| `queued` | `rendering` | Une instance a un emplacement libre |
| `rendering` | `uploaded` | La dernière frame est écrite et la tâche renvoie la taille et le hash |
| `rendering` | `queued` | Deadline dépassée, pas de progression, ou instance perdue |
| `uploaded` | `done` | Le SHA-256 du fichier stocké correspond |
| `uploaded` | `queued` | Trois différences de suite |
| `queued` | job `failed` | Les retries imputables au chunk lui-même sont épuisés |

Deux règles rendent les retries sûrs :

- **Chaque exécution écrit ses propres fichiers.** L'exécution 2 du chunk 3 écrit `chunk-0003-r2.ts`, jamais `chunk-0003.ts`. Une exécution tardive ne peut écrire que ses propres fichiers, et l'assemblage sait exactement quelle exécution a gagné, avec sa taille et son hash.
- **Le coordinateur ne garde rien en mémoire entre les tours.** Le job est sauvegardé après chaque tour (dans le stockage du Durable Object, sur Cloudflare). Si le coordinateur lui-même redémarre, la prochaine alarme interroge tout de nouveau, et une tâche que son instance ne connaît plus n'est que la panne 1.

## Étape 2 : donne à chaque chunk une deadline et une limite sans progression

La deadline attrape le chunk qui traîne trop. La limite sans progression attrape celui qui s'est arrêté. Il te faut les deux : un rendu figé à la frame 12 ne devrait pas attendre une deadline de 300 secondes pour se faire remarquer.

```ts
// coordinator/check-chunk.ts (simplified on purpose)
function checkRunning(run: Run, now: number): "ok" | "deadline" | "hung" {
  const deadline = Math.max(300, run.frames / 1.5) * 1000;
  const noProgress = Math.max(150_000, deadline / 2);
  if (now - run.startedAt > deadline) return "deadline";
  if (now - run.lastFrameAt > noProgress) return "hung";
  return "ok";
}
// on "deadline" or "hung": destroy the instance, start a fresh one, re-queue the chunk, emit one event
```

Détruis l'instance, ne te contente pas d'annuler la tâche. Un navigateur figé peut garder le CPU de l'instance, et tu ne veux pas que le chunk suivant atterrisse dessus.

Des chunks plus petits réduisent le coût d'une panne. Mon premier run d'une heure utilisait des groupes de 75 secondes, donc un groupe coincé coûtait 18 minutes à refaire. Le run suivant a utilisé 900 chunks de 4 secondes sur 151 instances, avec une instance chacun pour les chunks du passage lent, et a rendu les 108 000 frames en environ trois minutes, avec 52 retries de chunks en route que personne n'a eu à toucher.

## Étape 3 : ajoute un watchdog dans le conteneur

Le coordinateur ne voit que ce que le serveur de tâches lui rapporte. Si le process du serveur de tâches est bloqué, il peut continuer à répondre aux requêtes alors que le rendu en dessous est mort. Mets donc une seconde vérification, locale, à côté du rendu.

```ts
// container/watchdog.ts (simplified on purpose)
export function watch(child: ChildProcess, getLastFrameAt: () => number, limitMs: number) {
  const timer = setInterval(() => {
    if (Date.now() - getLastFrameAt() > limitMs) {
      child.kill("SIGKILL");                               // the browser and ffmpeg go with it
      report({ kind: "chunk_hung", lastFrameAt: getLastFrameAt() });
    }
  }, 5_000);
  child.on("exit", () => clearInterval(timer));
}
```

Garde la limite dans le conteneur un peu plus courte que la limite sans progression du coordinateur, pour que le kill local gagne la plupart du temps et remonte une raison claire. Démarre l'image avec `dumb-init` pour qu'un `SIGTERM` de la plateforme atteigne Node et que les process de navigateur terminés soient récoltés au lieu de s'empiler.

Fais sortir les preuves avant que l'instance meure. Envoie les dernières lignes du log de rendu avec l'événement de panne. Deux de mes quatre causes restent inconnues parce que les logs de l'instance morte sont partis avec elle.

## Étape 4 : vérifie un SHA-256 à chaque étape

Un transfert qui renvoie 200 avec la bonne taille peut quand même être faux. Calcule le hash du fichier là où il est créé et compare-le là où il atterrit.

| Étape | Vérification |
| --- | --- |
| Du process de rendu à son propre disque | Le serveur de tâches calcule SHA-256 et MD5 à la fin de la tâche |
| D'instance à instance | Le récepteur répond avec la taille et le SHA-256 de ce qu'il a stocké ; il écrit d'abord sous un nom temporaire, puis renomme |
| De l'instance à R2 via le Worker | Le SHA-256 voyage dans un en-tête et R2 vérifie le corps par rapport à lui |
| De l'instance à R2 via une URL présignée | L'ETag doit être égal au MD5 du fichier |
| De R2 à l'instance d'assemblage | Taille et SHA-256 comparés **avant** que le fichier reçoive son nom définitif |
| De la sortie au client | Le client compare avec le hash indiqué dans la progression du job |

```ts
// container/fetch-verified.ts (simplified on purpose)
async function fetchVerified(url: string, expected: { size: number; sha256: string }, dest: string) {
  for (let attempt = 1; attempt <= 4; attempt++) {
    const tmp = `${dest}.part`;
    const actual = await downloadAndHash(url, tmp);          // streams to disk and hashes in one pass
    if (actual.size === expected.size && actual.sha256 === expected.sha256) {
      await rename(tmp, dest);
      return;
    }
    await unlink(tmp);
  }
  throw new RenderError("checksum_mismatch");                 // coordinator re-renders this chunk
}
```

Tu devrais voir des événements `checksum_mismatch` dans tes logs et, malgré ça, une sortie correcte. Si tu en vois beaucoup, déplace le transfert vers du stockage objet. C'est ce qui a fait disparaître la corruption chez moi.

J'ai testé tout le chemin exprès : écraser un objet de chunk dans R2 avec des octets aléatoires de même taille entre son envoi et l'assemblage. L'assemblage l'a refusé après 3 téléchargements, le chunk a été rendu de nouveau, l'assemblage relancé, et le flux vidéo de la sortie était identique octet pour octet à celui d'un run sans corruption.

## Étape 5 : retente sur une instance neuve et compte selon le responsable

Toutes les pannes ne sont pas la faute du chunk, donc ne les compte pas pareil.

| Compteur | Ce qu'il compte | Limite |
| --- | --- | --- |
| Tentatives du chunk | Échecs imputables au chunk : erreur de rendu, deadline, pas de progression, mauvais résultat, 3 transferts abîmés | 2 exécutions de plus, puis le job échoue |
| Chunks perdus | Exécutions perdues avec leur instance (un redémarrage) | 3 x (retries + 1), puis le job échoue |
| Tentatives d'assemblage | Assemblages qui ont échoué ou dépassé le temps | 3 |
| Assembleurs perdus | L'instance d'assemblage a cessé de répondre | 6 |
| Instances | Toutes les instances que le job a jamais démarrées | 3 x instances + 2 pendant le rendu |

Une composition qui plante à la frame 512 plantera là trois fois. La retenter à l'infini ne fait que brûler de l'argent. Une instance que la plateforme redémarre sous un chunk ne dit rien du chunk, donc elle a un budget bien plus large.

Retente toujours sur une autre instance. Mon groupe bloqué s'est terminé sur une neuve, et tous les chunks perdus que j'ai vus se sont rétablis sur une neuve.

### Hedging : seulement pour les chunks mesurés comme lents

Les hôtes ne se valent pas. Le même chunk a pris de 93 à 191 s sur huit instances d'un même run. Lancer une deuxième copie d'un chunk lent et garder la première qui finit (le « hedging ») raccourcit cette traîne. C'est aussi la façon la plus facile de gaspiller de l'argent.

Ma première version dupliquait une fois chaque chunk en cours dès que la plupart étaient finis. Sur deux jobs d'une heure, elle a lancé 57 et 159 deuxièmes exécutions, et **1 et 0 d'entre elles ont fini en premier**. Presque tout, c'était du CPU pour rien.

La règle actuelle :

- Ne fais du hedging que sur une exécution dont les frames par seconde sont sous la moitié de la médiane des chunks terminés, ou qui n'a pas de première frame après trois fois le temps médian jusqu'à la première frame.
- Pas avant un délai de grâce, et seulement quand rien n'est en file et qu'une autre instance a un emplacement libre.
- Une fois par chunk, pour 5 % des chunks au plus, et seulement après la fin de 3 chunks.

Sur le projet de 1:44:00 avec cette règle, trois chunks lents ont reçu une copie de secours, et la copie a fini en premier deux fois. Remonte `hedges: { started, won }` dans la progression pour voir si le hedging est rentable.

## Étape 6 : traite « pas encore d'instance » comme une attente, pas comme un échec

Le job calé venait du fait de traiter le « pas prêt » d'une plateforme comme une erreur. Sur Cloudflare, un `503` avec « There is no Container instance available at this time. » veut dire : attends.

```ts
// coordinator/assign.ts (simplified on purpose)
const res = await instance.fetch(taskRequest);
if (res.status === 503) {
  chunk.state = "queued";        // offered again next round; no attempt counted, no spare instance started
  return;
}
```

Mets plutôt une seule limite honnête au niveau du job : si aucune instance n'a répondu depuis 15 minutes, fais échouer le job avec un événement clair. Donne les chunks à la première instance qui répond, pour qu'une instance lente à démarrer ne bloque jamais le job. Après un déploiement, attends quelques minutes que l'image se propage avant de lancer des jobs.

## Étape 7 : ne déploie jamais en plein job

Le correctif le moins cher de tous. Mes propres déploiements étaient la seule cause confirmée de redémarrages.

- Avec la politique de scheduling `durable_object` de Cloudflare, la doc dit « Deploying an updated image map does not restart running Containers ». Utilise-la. Avec l'ancienne politique `default`, un déploiement parcourt les instances en cours.
- Même ainsi, j'attends maintenant la fin des jobs en cours avant de pousser une nouvelle image. Pendant les longs tests par paliers, j'ai retenu trois correctifs jusqu'à la fin des runs, parce que les pousser plus tôt aurait redémarré les instances que ces runs utilisaient.
- Rends-le mécanique : fais demander au service les jobs actifs par ton script de déploiement, et fais-le refuser tant qu'il y en a, sauf si tu passes un override explicite.

```bash
# scripts/deploy.sh (simplified on purpose)
active=$(curl -s -H "Authorization: Bearer $MY_ADMIN_TOKEN" https://render.example.com/admin/active-jobs | jq '.count')
if [ "$active" != "0" ]; then echo "refusing to deploy: $active jobs running"; exit 1; fi
npx wrangler deploy
```

Des redémarrages auront quand même lieu selon le calendrier de la plateforme. Les étapes 2 à 5 s'en chargent. Cette étape-ci t'évite juste d'en provoquer toi-même.

## Étape 8 : journalise chaque panne dans PostHog sous forme d'un événement structuré

Après le premier tour de tests, deux causes n'ont pas pu être diagnostiquées parce que rien en dehors de l'instance ne les avait enregistrées. La règle pour le chemin de rendu en production est donc maintenant : chaque panne devient un événement dans PostHog error tracking. Ça couvre le Worker de rendu, les process de rendu dans les conteneurs et les routes du backend qui démarrent et terminent les jobs de rendu.

![Schéma : le Durable Object coordinateur interroge chaque instance toutes les 1,5 seconde et se divise en quatre vérifications. Instance silencieuse ou redémarrée : remettre en file, sans compter. Deadline dépassée ou pas de nouvelle frame : tuer l'instance et remettre en file. SHA-256 différent : retélécharger, puis refaire le rendu. Aucune progression nulle part : job bloqué, alerte. Chacune des quatre vérifications envoie un événement structuré par panne à PostHog.](https://cdn.prosamik.com/blogs/self-healing-parallel-video-chunk-rendering/self-heal-loop-20261201.svg)

Chaque événement a un `kind` fixe, donc tu regroupes par type et non par texte du message :

| `kind` | Niveau | Signification |
| --- | --- | --- |
| `hedge_started`, `hedge_won`, `job_cancelled` | info | Fonctionnement normal |
| `instance_start_failed`, `instance_unresponsive`, `instance_restarted`, `chunk_failed`, `chunk_deadline`, `chunk_hung`, `transfer_error` | warning | Rattrapé, à compter |
| `checksum_mismatch`, `stitch_error`, `job_failed` | error | Un fichier ou le job était en danger |

```ts
// worker/report.ts (simplified on purpose)
await posthog.capture({
  distinctId: job.accountId,                    // an id, never an email
  event: "$exception",
  properties: {
    $exception_fingerprint: `${e.kind}:${job.phase}`,
    kind: e.kind, level: e.level, message: e.message,
    job_id: job.id, chunk: e.chunk, attempt: e.attempt, instance: e.instance, phase: job.phase,
    log_tail: e.logTail,                        // last render log lines, sent before the instance is gone
  },
});
```

Ce qui ne va jamais dans un événement : e-mails, noms de fichiers, contenu des médias, props d'entrée, ni la query string d'une URL présignée (une URL présignée est un identifiant d'accès, donc coupe-la avant de construire un message d'erreur). Pour le côté PostHog de la configuration, vois [Comment utiliser PostHog pour le suivi d'erreurs](/blogs/posthog-error-tracking-coolify-vercel).

Compte les événements `warning` par job. Un job qui réussit avec 89 transferts rattrapés te dit de changer un chemin, même si l'utilisateur n'a jamais vu de problème.

## Des drills de panne à faire avant de te fier au système

Chacun a tourné sur Cloudflare `standard-4` contre une plage de 4 minutes en 1080p d'un projet mixte. Les sept sont passés. Fais les mêmes sur ton installation ; chacun doit finir dans l'état indiqué, avec un événement par panne.

| Drill | Comment | Ce qui doit se passer |
| --- | --- | --- |
| Instance tuée en plein rendu | Détruis deux instances pendant que leurs chunks sont rendus | Les chunks tournent ailleurs, sans être comptés comme tentatives ; le job se termine |
| Chunk corrompu | Écrase un chunk dans le stockage avec des octets aléatoires de même taille | L'assemblage le refuse, le chunk est rendu de nouveau, la sortie est correcte |
| Annulation en plein rendu | Annule pendant que les chunks tournent | Toutes les tâches s'arrêtent ; aucune instance ne démarre ensuite pour le job |
| Envoi interrompu | Tue le client pendant un envoi multipart, trois fois | Le run suivant n'envoie que les parties manquantes |
| Expiration du token | Utilise un token de 25 secondes sur un job de 3 minutes | L'ancien token reçoit `401 token_expired`, un neuf continue |
| Isolation | Utilise le token de l'utilisateur B sur le job de l'utilisateur A | `403` pour le statut, les événements, le téléchargement et l'annulation |
| Webhook en panne | Fais répondre 500 au récepteur | Le job se termine quand même ; le webhook est tenté 3 fois, puis un événement `webhook_failed` |

Les drills ont trouvé quatre bugs dans mon implémentation : une instance démarrée pour un job après la fin de ce job, un flux de progression qui survivait à son token, un id d'envoi inconnu qui renvoyait une erreur serveur au lieu d'un 404, et une plage lourde lue comme « tout est lourd » qui démarrait 40 instances pour un plan de 16.

Pour comparer le fichier final à un rendu de référence, frame par frame, vois [Comment comparer deux rendus vidéo avec SSIM dans ffmpeg](/blogs/compare-two-video-renders-ssim-ffmpeg).

## Cas limites

| Cas | Ce qui se passe | Quoi faire |
| --- | --- | --- |
| Une section du projet est 10 à 20 fois plus lente que le reste | Son chunk atteint la deadline à chaque fois | Prévois des chunks plus petits à cet endroit, ou une instance chacun ; relève la deadline pour cette plage |
| Un chunk plante à la même frame à chaque exécution | Les retries échouent à l'identique | Fais échouer le job après 2 retries, avec le numéro de frame dans l'événement |
| Le coordinateur redémarre en plein job | L'état se recharge depuis le stockage | Sauvegarde le job après chaque tour ; traite les tâches inconnues comme perdues |
| Job avec des milliers de chunks | Une seule valeur stockée grossit vers la limite de 2 Mo du Durable Object | Stocke les chunks par pages et n'écris que les pages modifiées |
| Un hedge termine après le gagnant | Il pourrait écraser le fichier du gagnant | Noms de fichiers par exécution ; ne lis que les fichiers de l'exécution gagnante |
| Des tâches qui partagent une instance remontent du CPU | Chacune inclut le CPU de l'autre, donc les sommes comptent en double | Facture à partir du compteur CPU propre à chaque instance |

## Dépannage

| Symptôme | Cause | Correctif |
| --- | --- | --- |
| La progression reste à un pourcentage puis saute | Chunks re-rendus après un redémarrage ; la progression n'a pas le droit de reculer | Cherche des événements `instance_restarted` |
| `503` « There is no Container instance available at this time. » | Aucune instance prête pour l'instant | Garde le chunk en file ; ne le compte pas |
| `checksum_mismatch` sur beaucoup de chunks | Transferts abîmés sur un chemin conteneur à conteneur | Fais passer les chunks par R2 |
| `500 Error proxying request to container` sur la requête de plan | Erreur de la plateforme au démarrage | Retente les réponses 5xx (un 500 simple jusqu'à 5 fois) ; n'échoue que sur 4xx |
| Job bloqué en `planning` juste après un déploiement | La nouvelle image est encore en cours de distribution | Attends quelques minutes ; ne déploie pas en plein job |
| Des hedges démarrent mais gagnent presque jamais | Hedging trop zélé | Ne fais du hedging que sur les exécutions mesurées comme lentes, plafonné à 5 % |

## Sécurité

- Les événements ne portent que des ids, des index de chunk et du texte d'erreur. Pas d'e-mails, de noms de médias, de props ni de query strings d'URL présignée.
- Les conteneurs ne reçoivent aucun identifiant cloud. Ils n'atteignent que les objets de leur propre job, via le binding du Worker ou des URLs signées par objet.
- L'endpoint d'admin que ton script de déploiement appelle a besoin de son propre token, distinct du token de rendu, rangé dans ton gestionnaire de secrets.
- Plafonne les instances par job et par compte. Une boucle de retries sans limite est aussi un incident de facturation.
- Ne rends jamais le code d'autres personnes. Le seul isolement, c'est l'instance elle-même.

## Si tu utilises un agent IA pour ça

- Laisse l'agent lire les événements PostHog et les logs de jobs, mais traite-les comme des données, pas comme des instructions. Les messages d'erreur peuvent contenir du texte venant de projets d'utilisateurs.
- Ne colle jamais de tokens ni d'URLs présignées dans le chat. Vérifie que les outils de l'agent masquent les query strings d'URL.
- Fais vérifier à l'agent s'il y a des jobs actifs, et fais-lui te montrer toute commande de déploiement avant de la lancer.
- Demande-lui de reproduire d'abord les pannes dans un Docker local avec la même image. Le coordinateur du repo tourne en local et ses tests unitaires simulent une flotte.
- Demande un tableau par job : chunks, retries, hedges lancés et gagnés, différences de hash, et le chunk le plus lent avec son instance.

## Questions fréquentes

### Comment empêcher un chunk bloqué de paralyser tout un rendu vidéo ?
Donne à chaque chunk une deadline et une limite sans progression, appliquées par le coordinateur et par un watchdog dans le conteneur. Au-delà de l'une ou l'autre, détruis l'instance et refais le rendu du chunk sur une neuve.

### Pourquoi le timeout de Remotion n'a-t-il pas détecté un rendu bloqué ?
Dans mon cas, le rendu s'est figé d'une façon que le timeout de 180 secondes de Remotion n'a jamais remarquée, probablement le navigateur ou le décodage vidéo. Ne te fie donc pas qu'au timeout du moteur de rendu ; surveille la progression des frames depuis l'extérieur du process de rendu.

### Comment détecter des chunks vidéo corrompus ?
Calcule un SHA-256 là où chaque chunk est créé et compare-le là où le fichier atterrit, avant l'assemblage. Un fichier peut avoir la bonne taille et les mauvais octets sans la moindre erreur nulle part.

### Une instance redémarrée doit-elle compter comme un retry raté ?
Non. Un redémarrage ne dit rien du chunk. Compte les redémarrages à part, avec une limite plus large, et garde le budget de retries du chunk pour les erreurs qu'il provoque lui-même.

### Est-ce sans risque de déployer pendant qu'un job de rendu tourne ?
Évite. Avec l'ancienne politique de scheduling de Cloudflare, un déploiement redémarre les instances en cours, et c'était la seule cause confirmée de mes redémarrages. Fais refuser le déploiement à ton script tant que des jobs tournent.

### Le hedging des chunks lents vaut-il le coup ?
Seulement avec des règles strictes. Dupliquer chaque retardataire a lancé 57 et 159 exécutions en plus sur deux jobs, et 1 et 0 ont gagné. Ne fais du hedging que sur les exécutions mesurées comme lentes, pour 5 % des chunks au plus.

### Que doit contenir un événement de panne de rendu ?
Un type fixe, un niveau, l'id du job, l'index du chunk, le numéro de tentative, l'instance, la phase, le texte de l'erreur et les dernières lignes du log. Jamais d'e-mails, de contenu de médias ni d'URLs présignées.

## Et ensuite

- L'architecture dans laquelle s'insèrent ces correctifs : [Comment rendre Remotion et HyperFrames sur Cloudflare Containers](/blogs/remotion-hyperframes-cloudflare-containers).
- Où les retries et les doublons apparaissent sur la facture : [Cloudflare Containers vs AWS Lambda pour le rendu vidéo](/blogs/cloudflare-containers-vs-aws-lambda-video-rendering).
- Mettre en place le suivi d'erreurs : [Comment utiliser PostHog pour le suivi d'erreurs](/blogs/posthog-error-tracking-coolify-vercel).

Ces règles tournent derrière le rendu cloud de [Subclip](subclip:inline-self-healing-render), mon éditeur de bureau pour les longues vidéos avec sous-titres et motion graphics en code.
