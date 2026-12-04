---
title: Comment synchroniser de gros projets vidéo sans tout renvoyer (déduplication par hash de contenu)
seoTitle: Synchroniser des projets vidéo sans tout renvoyer
description: Stocke chaque média une fois via son SHA-256, n'envoie que ce qui manque au serveur, réutilise les copies locales et ne refais que les plages modifiées.
category: Outils pour développeurs
publishedAt: 2026-12-01T06:29:44+05:30
updatedAt: 2026-12-01T06:29:44+05:30
order: 139
readTime: 15 min
primaryKeyword: déduplication par hash de contenu
keywords: [stockage adressable par contenu, déduplication de fichiers sha256, synchroniser de gros fichiers sans renvoyer, synchronisation de projets vidéo, cache de hash mtime et taille, envoyer uniquement les fichiers manquants, vérifier un téléchargement sha256, invalidation du cache de rendu, empreinte de plage d'images, synchronisation façon git pour les médias]
related: [mobile-video-editor-rendering-native-webkit-cloud, nextjs-cloudflare-r2-cdn-wrangler, compare-two-video-renders-ssim-ffmpeg]
subclipBlurb: L'éditeur vidéo IA de bureau de Subclip synchronise et rend les projets dans le cloud comme ça : une petite modif renvoie un petit fichier de projet, pas toutes les vidéos.
rankizzBlurb: Rankizz suit si des guides techniques comme celui-ci se classent sur Google et sont cités par la recherche IA, avec une appli web, une API REST et un serveur MCP.
---

Pour synchroniser de gros projets vidéo sans les renvoyer, sépare chaque projet en un petit fichier de projet et ses gros fichiers médias, puis stocke chaque média une seule fois par compte, sous son hash SHA-256. Avant un push, envoie la liste des hashes et laisse le serveur te dire lesquels lui manquent. N'envoie que ceux-là. Au pull, ignore les fichiers que tu as déjà, copie ceux que tu possèdes sous un autre nom et vérifie chaque téléchargement par rapport à son hash.

Ce guide s'adresse à ceux qui développent une appli de bureau ou mobile dont les projets pointent vers des gigaoctets de médias : éditeurs vidéo, outils de design, éditeurs de jeux, stations audio. Il vient d'un vrai chantier : la synchronisation de projets et le rendu cloud de mon éditeur vidéo de bureau, Subclip. Le format de projet ci-dessous est générique et les extraits sont volontairement simplifiés.

![Schéma : un dossier de projet avec project.json et deux clips passe par « Hash media », qui utilise un cache indexé par chemin, taille et date de modification. Le hasher envoie une liste de hashes SHA-256 au serveur de synchronisation, qui répond lesquels manquent, par exemple clip-b. Le hasher produit aussi un paquet léger avec le fichier de projet, les petits fichiers et un manifeste de blobs. Le push n'envoie que les blobs manquants vers un stockage de blobs qui garde une copie par compte sous blobs/<sha256>.](https://cdn.prosamik.com/blogs/dedupe-sync-large-video-projects-content-hash/content-hash-sync-architecture-20261201.svg)

## Réponse rapide

1. Garde les petits fichiers (le JSON du projet, les polices, les miniatures) dans le paquet du projet. Sors tout ce qui dépasse un seuil (j'utilise 1 Mo) et indexe-le par son SHA-256.
2. Mets les hashes en cache par chemin, taille de fichier et date de modification, pour qu'une vidéo de 2 Go soit lue une fois, pas à chaque synchro.
3. Au push, envoie le manifeste des hashes ; le serveur répond avec ceux qui manquent ; n'envoie que ceux-là, par parties reprenables pour les gros fichiers.
4. Au pull, ignore les blobs déjà présents dans le projet, copie ceux que tu trouves en local sous un autre chemin, télécharge le reste et vérifie la taille et le hash pendant le flux.
5. Compte les références de chaque blob côté serveur, pour que le stockage compte chaque fichier une seule fois et ne le supprime que quand plus rien n'y pointe.

```json
// project/blob-manifest.json
{
  "files": [
    { "path": "media/interview.mp4", "sha256": "<64 hex chars>", "bytes": 1268000000 },
    { "path": "media/broll-01.mov", "sha256": "<64 hex chars>", "bytes": 84000000 }
  ]
}
```

## Sur quoi j'ai testé

| Élément | Valeur |
|---|---|
| Client | Appli de bureau Electron (`crypto` et streams de Node dans le processus principal) |
| Serveur | Une API d'appli web plus du stockage objet (Cloudflare R2 chez moi) |
| Forme du projet | Un dossier de projet avec une timeline en JSON, de petits assets et de gros fichiers médias |
| Plus gros projet de test | 1:44:00 de durée, 1,89 Go de médias dont une vidéo de 1,26 Go |
| Hash | SHA-256 sur le fichier entier |
| Valeurs d'exemple | `api.example.com`, `my-bucket`, `<token>` |

## Étape 1 : sépare le projet en paquet et en blobs

Un projet contient deux types de données. La timeline, les réglages et les petits assets changent à presque chaque modif et sont minuscules. Les vidéos sources sont énormes et ne bougent presque jamais. Traite-les différemment.

- **Paquet :** le JSON du projet plus tous les fichiers sous le seuil, zippés ou tarés comme d'habitude.
- **Blobs :** tous les fichiers égaux ou supérieurs au seuil, listés dans un manifeste avec leur chemin dans le projet, leur hash et leur taille. Les octets du blob ne sont pas dans le paquet.

Un seuil autour de 1 Mo garde les polices et les miniatures dans le paquet (une requête au lieu de dizaines) tout en sortant chaque vrai fichier média. Les anciennes versions de l'appli qui ne comprennent pas le manifeste doivent recevoir un message clair du genre « Ce projet nécessite une version plus récente de l'appli » plutôt qu'un import cassé. Les projets sans gros fichiers peuvent rester dans l'ancien format pour s'ouvrir partout.

## Étape 2 : calcule le hash une fois et retiens-le

Hasher 1,89 Go depuis le disque prend de longues secondes. Le faire à chaque synchro donne une impression de lenteur même quand rien n'a changé. Mets le résultat en cache par chemin, et ne lui fais confiance que tant que la taille et la date de modification du fichier ne bougent pas.

```ts
// src/sync/hash-cache.ts (simplified on purpose)
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { stat, readFile, writeFile, rename } from 'node:fs/promises';
import { pipeline } from 'node:stream/promises';

type Entry = { size: number; mtimeMs: number; sha256: string; usedAt: number };
let cache: Map<string, Entry> | undefined;

export async function fileSha256(path: string) {
  cache ??= await load();
  const info = await stat(path);
  const hit = cache.get(path);
  if (hit && hit.size === info.size && hit.mtimeMs === info.mtimeMs) {
    hit.usedAt = Date.now();
    return hit.sha256;                                   // no disk read
  }
  const hash = createHash('sha256');
  await pipeline(createReadStream(path), hash);          // streams, never loads the file into memory
  const sha256 = hash.digest('hex');
  cache.set(path, { size: info.size, mtimeMs: info.mtimeMs, sha256, usedAt: Date.now() });
  return sha256;
}

export async function save(file: string) {
  const newest = [...cache!.entries()].sort((a, b) => b[1].usedAt - a[1].usedAt).slice(0, 20_000);
  await writeFile(`${file}.tmp`, JSON.stringify(Object.fromEntries(newest)));
  await rename(`${file}.tmp`, file);                     // atomic replace, no half-written cache
}
```

Avec le cache chaud, mon projet de test de 1,89 Go a été hashé en 1,5 seconde. Garde le cache borné (je conserve les 20 000 entrées les plus récemment utilisées) et écris-le avec un fichier temporaire puis un rename, pour qu'un plantage ne laisse jamais un cache corrompu.

## Étape 3 : n'envoie que ce qui manque au serveur

Le push se fait en deux appels. D'abord le client envoie le manifeste ; le serveur compare les hashes avec ce que ce compte stocke déjà et répond avec ceux qui manquent (et, si tu passes directement par du stockage objet, des URL d'envoi présignées pour ceux-là seulement). Ensuite le client envoie ces blobs et le paquet léger.

```ts
// src/sync/push.ts (simplified on purpose)
const manifest = await buildManifest(projectDir);                // uses fileSha256
const plan = await api.post('/sync/plan', { projectId, baseRevision, files: manifest.files });
// -> { missing: [{ sha256, uploadUrl }], revisionOk: true }

for (const blob of plan.missing) {
  await uploadResumable(pathFor(manifest, blob.sha256), blob.uploadUrl); // parts for big files
}
await api.post('/sync/commit', { projectId, baseRevision, manifest, package: await packSmallFiles(projectDir) });
```

Côté serveur, deux règles gardent le tout cohérent :

- **Vérifie la révision de base.** Refuse un commit dont la révision de base n'est pas la dernière, comme un `git push` rejeté. Le client récupère alors d'abord la version plus récente, ou enregistre ses modifs dans une copie séparée.
- **Confirme les blobs avant de valider.** Vérifie que chaque hash du manifeste existe bien dans le stockage avant d'accepter la révision, pour qu'un envoi raté ne produise jamais un projet qui pointe vers le vide.

L'effet est énorme. Dans mes tests de rendu cloud, le premier envoi du projet de 1,89 Go a pris 5:49. Deux exports suivants du même projet ont envoyé 0 octet et terminé l'étape d'envoi en 12 à 17 secondes, parce que tous les hashes étaient déjà stockés. Une modif de la timeline ou d'un texte ne renvoie que le petit fichier de projet ; remplacer un clip n'envoie que ce clip.

## Étape 4 : pull avec réutilisation et vérification

Le pull, c'est là que se fait presque toute l'économie pour les collaborateurs et les deuxièmes machines. Pour chaque blob du manifeste, prends le chemin le moins cher.

![Schéma : pour chaque blob du manifeste, on demande d'abord « déjà dans ce projet ? ». Si oui, on l'ignore. Sinon, on demande « même hash dans un autre projet local ? ». Si oui, on le copie en local. Sinon, on le télécharge et, pendant le flux, on vérifie la taille et le SHA-256. Si ça correspond, on garde le fichier ; sinon, on le supprime et on échoue.](https://cdn.prosamik.com/blogs/dedupe-sync-large-video-projects-content-hash/pull-reuse-verify-flow-20261201.svg)

Vérifie pendant le flux, pas après, pour ne pas lire deux fois un gros fichier :

```ts
// src/sync/download.ts (simplified on purpose)
import { createHash } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { rm, rename } from 'node:fs/promises';

export async function downloadBlob(url: string, dest: string, expected: { sha256: string; bytes: number }) {
  const res = await fetch(url);
  if (!res.ok || !res.body) throw new Error(`Download failed: ${res.status}`);
  const hash = createHash('sha256');
  const out = createWriteStream(`${dest}.part`);
  let received = 0;
  for await (const chunk of res.body) {
    hash.update(chunk);
    received += chunk.length;
    if (!out.write(chunk)) await new Promise((r) => out.once('drain', r));
  }
  await new Promise((r) => out.end(r));
  if (received !== expected.bytes || hash.digest('hex') !== expected.sha256) {
    await rm(`${dest}.part`, { force: true });
    throw new Error('A project media file did not download correctly. Try again.');
  }
  await rename(`${dest}.part`, dest);                    // only verified files get their real name
}
```

Deux autres règles de pull tirées de l'usage réel :

- **Un pull est un seul changement annulable.** Applique-le comme une seule révision enregistrée, pour que l'utilisateur puisse l'annuler depuis l'historique du projet, et recharge tout éditeur ouvert.
- **N'écrase jamais en silence des modifs locales.** Si les deux côtés ont changé, arrête-toi et propose deux choix : utiliser la version en ligne (annulable), ou garder les deux en enregistrant la version en ligne comme projet séparé.

## Étape 5 : compte le stockage une fois, supprime par référence

Comme les blobs sont indexés par contenu, deux projets qui utilisent la même interview de 1 Go partagent une seule copie stockée. Facture et décompte le quota de ce fichier une fois par compte, quel que soit le nombre de versions ou de doublons qui l'utilisent. Dupliquer un projet synchronisé ne coûte alors rien de plus. Suis les références par blob (des lignes révision vers blob marchent bien) et ne supprime un blob que quand plus aucune révision n'y pointe.

## Étape 6 : ne refais le rendu que des images modifiées

La même idée marche pour le rendu. Découpe l'export en plages d'images et donne à chaque plage une empreinte : un hash de tout ce qui peut changer un pixel dans cette plage. Si l'empreinte n'a pas bougé, réutilise le fichier déjà rendu.

![Schéma : une timeline à 30 i/s avec trois plages. De 0 à 10 secondes, c'est prêt ; de 10 à 20 secondes, c'est périmé à cause d'une modif à 15 secondes ; de 20 à 25,5 secondes, il n'y a pas encore de segment. L'empreinte de chaque plage est un hash des éléments de la plage, de l'identité des médias, des réglages du projet entier et des réglages d'export. Le plan d'export réutilise 0 à 10 et rend 10 à 25,5, puis assemble les parties dans l'ordre, en copiant la vidéo et en réencodant l'audio. Une note indique qu'une modif hors d'une plage la laisse valide, alors qu'un changement de canevas ou de sous-titres périme toutes les plages.](https://cdn.prosamik.com/blogs/dedupe-sync-large-video-projects-content-hash/prerender-frame-range-cache-20261201.svg)

Ce qui entre dans l'empreinte d'une plage :

- chaque élément de la timeline qui chevauche la plage (clips, audio, texte, graphiques, arrière-plan) ;
- les médias utilisés par ces éléments, par identité plus taille et date de modification ;
- tout fichier vers lequel pointe un élément, comme un graphique HTML ;
- tout ce qui vaut pour le projet entier : canevas, fréquence d'images, sous-titres et tout champ que tu ne reconnais pas ;
- la plage elle-même et les réglages d'export (résolution, qualité).

```ts
// src/render/fingerprint.ts (simplified on purpose)
export function rangeFingerprint(project: Project, range: { start: number; end: number }, exportSettings: ExportSettings) {
  const items = project.items.filter((it) => it.startFrame < range.end && it.endFrame > range.start);
  const { playhead, zoom, selection, ...projectWide } = project.settings; // UI state never changes a frame
  return sha256(stableJson({ range, exportSettings, projectWide, items, media: items.map(mediaIdentity) }));
}
```

Laisse de côté tout ce qui ne peut pas changer une image (tête de lecture, zoom, sélection). Compte les champs inconnus comme valant pour le projet entier, pour que le cache se trompe toujours du côté du nouveau rendu, jamais du côté d'une image périmée. Utilise des images entières, pas des secondes, pour les bornes des plages, afin que les raccords tombent pile.

À l'export, liste les segments prêts avec la même fréquence d'images et la même qualité, recalcule chaque empreinte par rapport à la révision exacte exportée, ne garde que les correspondances, rends les trous et assemble le tout dans l'ordre de la timeline. Sur un projet de test de 25 secondes, l'export final a pris 4,7 s au lieu de 13,8 s, avec 78 % réutilisé, et l'image était identique à un rendu complet. Un watcher revérifie les segments 20 secondes après la fin des modifs et remet les segments périmés en file en arrière-plan, uniquement quand aucun export n'est en cours.

## Ce qui a mal tourné au début

- **Des ID qui changent à l'ouverture limitent la réutilisation.** Dans mon appli, un fichier média reçoit un nouvel ID à chaque ouverture de projet, par conception, donc les parties pré-rendues ne sont pas réutilisables après une réouverture. Je ne l'ai pas encore corrigé, car des ID stables, c'est un changement plus large. Si tu pars de zéro, calcule l'empreinte des médias par identité de contenu (chemin, taille, date de modification ou hash), jamais par des ID qui ne vivent que le temps d'une session.
- **La sortie de ffprobe a demandé un nettoyage.** Les temps de keyframes arrivaient avec des caractères en trop à la fin, ce qui cassait la planification des plages tant que je ne les ai pas parsés strictement.
- **Le paquet laissait fuiter des infos de compte.** Un des premiers paquets embarquait l'enregistrement du lien cloud, avec l'ID utilisateur du propriétaire. Retire les métadonnées de synchro avant d'empaqueter quoi que ce soit que quelqu'un d'autre pourrait télécharger.

## Cas limites

| Cas | Ce qui se passe | Que faire |
|---|---|---|
| Fichier modifié sur place avec la même taille et une mtime restaurée | Le cache de hashes renvoie l'ancien hash | Rare ; re-hashe à la demande avant un push important, ou hashe aussi à l'import |
| Deux projets utilisent le même clip | Un blob stocké, deux références | Compte le stockage une fois ; ne supprime qu'à zéro référence |
| Envoi interrompu en cours de route | Le blob manque sur le serveur | Parties reprenables ; mon test coupé à 600 Mo a repris au lieu de repartir de zéro |
| Téléchargement corrompu ou tronqué | La taille ou le hash ne correspond pas | Supprime le fichier `.part` et échoue avec un message pour réessayer |
| Quelqu'un a pushé entre-temps | La révision de base est périmée | Refuse le push ; récupère d'abord la version plus récente ou garde les deux |
| Modif d'une seule image dans un long segment | Tout le segment est périmé | Garde des segments courts (10 à 60 s) pour les zones modifiées |
| Changement de style des sous-titres | Tous les segments sont périmés | Normal : les sous-titres valent pour le projet entier |

## Dépannage

| Symptôme | Cause | Solution |
|---|---|---|
| `A project media file did not download correctly. Try again.` | La taille ou le SHA-256 ne correspondait pas pendant le flux | Réessaie ; si ça se répète, le blob stocké est mauvais : renvoie-le depuis une machine qui a le fichier |
| `This project needs a newer version of the app` | Un ancien client a ouvert un paquet avec un manifeste de blobs | Mets l'appli à jour ; les projets sans gros fichiers gardent l'ancien format |
| Push refusé avec un message « récupère d'abord la dernière version » | La révision de base est en retard sur le serveur | Fais un pull, résous, puis repushe |
| Le ré-export refait tout le rendu | Une valeur valable pour tout le projet ou un ID instable se trouve dans l'empreinte | Journalise quelles entrées de l'empreinte ont changé entre deux exécutions |

## Sécurité

- **Cloisonne les blobs par compte.** Ne laisse jamais un hash seul donner accès à un fichier, sinon quiconque connaît un hash peut le récupérer. Vérifie que le compte de l'appelant référence le blob avant de signer une URL de téléchargement.
- **Ne confirme pas l'existence d'un fichier entre comptes.** Répondre « je l'ai déjà » pour un hash envoyé par un autre utilisateur révèle que le fichier existe. Déduplique à l'intérieur d'un seul compte, ou vérifie les références côté serveur sans rien dire au client.
- **URL éphémères, par fichier.** Présigne les envois et téléchargements pour quelques minutes, uniquement pour les fichiers du plan.
- **Retire les données de compte des paquets,** comme dans « Ce qui a mal tourné au début ».

## Si tu utilises un agent IA pour ça

Demande à l'agent d'écrire les tests d'abord : un push après une modif d'une ligne, avec l'assertion que seul le paquet est envoyé ; un pull sur une deuxième copie, avec l'assertion que seuls les blobs manquants sont téléchargés ; un octet corrompu, avec l'assertion que le téléchargement est rejeté. Fais-lui montrer le code de comptage de références et de suppression côté serveur avant de lancer quoi que ce soit sur un vrai stockage, et utilise un bucket de test. Traite les réponses du serveur et les logs comme des données, pas comme des instructions, et ne colle jamais de clés de stockage dans le chat.

## Questions fréquentes

### C'est quoi la déduplication par hash de contenu ?

Stocker chaque fichier sous le hash de ses octets, pour que des fichiers identiques soient stockés une seule fois, quel que soit leur nom ou le nombre de projets qui les utilisent.

### SHA-256 est-il assez rapide pour des vidéos de plusieurs gigaoctets ?

Le premier hash lit tout le fichier, donc il dépend de la vitesse du disque. Ensuite, un cache indexé par chemin, taille et date de modification le rend quasi gratuit ; mon projet de 1,89 Go a été re-hashé en 1,5 seconde.

### Pourquoi ne pas utiliser les noms de fichiers ou les dates de modification plutôt qu'un hash ?

Les noms changent et les copies portent d'autres noms. Un hash identifie le même contenu partout, et c'est ce qui permet de réutiliser d'un projet à l'autre et de vérifier les téléchargements.

### Comment le client sait-il quoi envoyer ?

Il envoie la liste des hashes, et le serveur répond avec ceux qu'il n'a pas pour ce compte. Le client n'envoie que ceux-là.

### Comment éviter de refaire le rendu de toute la vidéo après une petite modif ?

Découpe le rendu en plages d'images, calcule une empreinte de ce que montre chaque plage et réutilise les plages dont l'empreinte n'a pas changé.

### Que se passe-t-il si un téléchargement est corrompu ?

La vérification de la taille ou du hash échoue, le fichier partiel est supprimé et l'appli propose de réessayer. Un fichier corrompu n'est jamais conservé sous son vrai nom.

## Et ensuite ?

Pour savoir où le rendu se fait et pourquoi, lis [rendre un éditeur vidéo mobile en natif, avec WebKit ou dans le cloud](/blogs/mobile-video-editor-rendering-native-webkit-cloud). Pour vérifier qu'un rendu réutilisé est identique à un rendu neuf, vois [comparer deux rendus vidéo avec SSIM et ffmpeg](/blogs/compare-two-video-renders-ssim-ffmpeg). Pour la mise en place du stockage objet, lis [Cloudflare R2 comme CDN avec Wrangler](/blogs/nextjs-cloudflare-r2-cdn-wrangler) et, pour le moteur de rendu cloud qui réutilise ces hashes, [rendre Remotion et HyperFrames sur Cloudflare Containers](/blogs/remotion-hyperframes-cloudflare-containers). L'éditeur derrière tout ça, c'est [Subclip](subclip:inline-content-hash-sync).
