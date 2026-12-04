---
title: Comment construire un pipeline de release Electron multi-OS et reprenable (signer, notariser, tester, envoyer)
seoTitle: Pipeline de release Electron multi-OS et reprenable
description: Un seul script Node qui build, signe, notarise, teste et envoie une app Electron pour macOS, Windows et Linux en parallèle, et reprend là où ça a planté.
category: Déploiement
publishedAt: 2026-12-01T06:26:17+05:30
updatedAt: 2026-12-01T06:26:17+05:30
order: 135
readTime: 17 min
primaryKeyword: pipeline de release electron
keywords: [script de release electron, electron-builder multi plateforme, pipeline de release reprenable, notariser et uploader une app electron, smoke test app electron packagée, upload reprenable en ssh, feed electron-updater latest.yml, fichier d'état de release, timeout upload ssh, release electron mac windows linux]
related: [launch-mac-app-with-payments, ssh-into-linux-vm-from-mac, ssh-into-windows-vm-from-mac, nextjs-cloudflare-r2-cdn-wrangler]
subclipBlurb: Subclip, mon éditeur vidéo de bureau, est livré sur macOS, Windows et Linux par le pipeline décrit ici, et chaque build passe un smoke test sur une vraie machine avant l'envoi.
rankizzBlurb: Rankizz suit si tes guides pour développeurs se classent dans Google et sont cités par la recherche IA, avec une app web, une API REST et un serveur MCP.
---

Un script de release pour une app Electron doit bien faire quatre choses : builder tous les OS en même temps, bloquer un build cassé avant qu'il n'arrive chez les utilisateurs, survivre à un réseau capricieux, et reprendre là où ça a échoué au lieu de tout recommencer. Ce guide montre comment construire ça avec un simple script Node : des couloirs parallèles pour macOS, Windows et Linux, un fichier d'état par version, des tests sur de vraies machines, des uploads reprenables et un feed de mise à jour toujours écrit en dernier.

Il vient d'un vrai projet : le pipeline de release de mon éditeur vidéo de bureau, Subclip, qui livre une app Electron sur les trois OS. Les extraits sont courts, génériques et volontairement simplifiés. Ils montrent le pattern, pas le code de production. Quand je n'ai pas testé quelque chose, je le dis.

![Schéma : une seule commande de release lance une étape de préparation commune (typecheck, compilation, tests unitaires). Ensuite, trois couloirs tournent en parallèle : mac (build, signature et notarisation, vérification, smoke test sur ce Mac, upload, liens, feed, vérification publique, Homebrew), win (vérifier le certificat, build et signature, vérification, smoke test sur la VM de test Windows via SSH, upload, liens, feed, vérification publique) et linux (deb, rpm, AppImage, signature des checksums, vérification, smoke test sur une machine Linux via SSH, upload, liens, feed, vérification publique). Chaque étape écrit son statut dans un fichier d'état pour cette version. Un échec n'arrête que son propre couloir.](https://cdn.prosamik.com/blogs/electron-release-pipeline-multi-os-resumable/release-lanes-20261201.svg)

## Réponse rapide

1. Découpe la release en **couloirs** (mac, win, linux). Les étapes d'un couloir s'exécutent dans l'ordre. Les couloirs tournent en parallèle, et un échec n'arrête que son propre couloir.
2. Note chaque étape dans un **fichier d'état par version** (`.release/state-1.2.3.json`). Relancer la release saute les étapes déjà en `done`. Ajoute une commande `step <lane:step>` pour rejouer une seule étape et une commande `reset <lane>` pour oublier un couloir.
3. Mets des **barrières de tests** avant tout upload : les tests unitaires une fois, puis un smoke test du vrai build packagé de chaque couloir, sur une vraie machine de cet OS (en local pour macOS, en SSH pour Windows et Linux).
4. Enrobe chaque processus enfant d'un **timeout global et d'un timeout sans sortie**, pour qu'une étape bloquée échoue avec une raison au lieu de rester suspendue.
5. Publie dans un ordre fixe : **fichiers versionnés, puis liens « latest », puis le feed de mise à jour en dernier**, puis récupère le feed public pour le vérifier.

```bash
node scripts/release.mjs                 # everything, resumes from the state file
node scripts/release.mjs status          # what is done, failed or pending
node scripts/release.mjs step linux:smoke  # run exactly one step again
node scripts/release.mjs reset win       # forget the win lane and rebuild it next run
```

## Sur quoi je l'ai fait tourner

| Élément | Valeur |
|---|---|
| Machine de build | Mac Apple silicon (build les trois OS) |
| Packager | electron-builder, avec `--publish never` (c'est le script qui envoie, pas le packager) |
| macOS | `.dmg` et `.zip` arm64, signés avec un certificat Developer ID et notarisés par Apple |
| Windows | Installeur NSIS x64, signé avec un certificat Authenticode auto-signé |
| Linux | `.deb`, `.rpm` et AppImage, plus un fichier `SHA256SUMS` signé avec une clé Ed25519 |
| Machines de test | Ce Mac, une VM de test Windows 11 et une machine Linux jointe en SSH (parfois via un SSH tunnellisé en websocket quand je ne suis pas chez moi) |
| Stockage | Un bucket compatible S3 derrière un CDN (`my-bucket` et `downloads.example.com` ici) |
| Client de mise à jour | electron-updater, qui lit `latest-mac.yml`, `latest.yml` et `latest-linux.yml` |
| Langage | Un seul script Node.js, aucun service de CI |

## Étape 1 : décris les couloirs comme des données

Écris la release comme un tableau d'étapes, pas comme une longue fonction. C'est ce tableau qui rend faciles la reprise, le status, `step` et `reset`, parce que chaque étape a un id stable comme `win:build`.

```js
// scripts/release.mjs (simplified on purpose)
const LANES = {
  mac:   ['build', 'verify', 'smoke', 'upload', 'links', 'feed', 'verify-public', 'homebrew'],
  win:   ['ensure-cert', 'build', 'verify', 'smoke', 'upload', 'links', 'feed', 'verify-public'],
  linux: ['build-deb', 'build-rpm', 'build-appimage', 'sign', 'verify', 'smoke',
          'upload', 'links', 'feed', 'verify-public'],
};
const SHARED = ['shared:prepare', 'shared:test']; // compile once, unit tests once

const NETWORK = new Set(['upload', 'links', 'feed', 'verify-public', 'homebrew']);
const retriesFor = (step) =>
  step === 'smoke' ? 1 : NETWORK.has(step) ? 3 : step.startsWith('build') ? 1 : 0;
```

Quelques règles que j'ai fixées après de vraies exécutions :

- **Le travail partagé ne tourne qu'une fois.** Le typecheck et la compilation se font dans `shared:prepare`, et les trois couloirs réutilisent le résultat. Les tests unitaires tournent une fois dans `shared:test`.
- **Les étapes réseau retentent, les barrières de tests presque jamais.** Un upload qui a échoué à cause d'une connexion coupée mérite trois essais de plus. Un test unitaire cassé, non. Le smoke test a droit à un seul nouvel essai, parce que lancer une app avec interface sur une VM est parfois juste lent.
- **Un lancement d'electron-builder par cible Linux.** Lancer deb, rpm et AppImage en un seul appel se marchait sur les pieds à cause de fichiers partagés, donc chaque cible a sa propre étape. AppImage passe en dernier pour que son fichier de feed soit celui qui reste sur le disque.

L'étape `homebrew` à la fin du couloir mac met à jour un cask Homebrew. J'ai écrit cette partie à part dans [livrer une app Mac avec Homebrew](/blogs/homebrew-cask-tap-mac-app).

## Étape 2 : garde un fichier d'état par version

Chaque étape écrit une fiche : statut, nombre d'essais, durée, dernière erreur et chemin de son fichier de log. Le fichier porte le nom de la version, donc une nouvelle version repart de zéro et une ancienne exécution reste là pour être relue.

```js
// scripts/release.mjs
import { readFileSync, writeFileSync, renameSync, mkdirSync } from 'node:fs';

const statePath = `.release/state-${version}.json`;
const state = load() ?? { version, steps: {} };

function load() {
  try { return JSON.parse(readFileSync(statePath, 'utf8')); } catch { return null; }
}
function save() {
  mkdirSync('.release', { recursive: true });
  writeFileSync(statePath + '.tmp', JSON.stringify(state, null, 2));
  renameSync(statePath + '.tmp', statePath); // atomic: a crash never leaves half a file
}

// A step left "running" by a runner that died (Ctrl-C, crash) is not running.
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
for (const r of Object.values(state.steps)) {
  if (r.status === 'running' && !alive(r.pid)) r.status = 'interrupted';
}
```

Deux détails comptent plus qu'il n'y paraît :

- **Écris dans un fichier temporaire puis renomme.** Trois couloirs sauvegardent l'état en même temps. Un rename est atomique, donc tu ne lis jamais la moitié d'un JSON.
- **Stocke le pid du processus.** Sans lui, une exécution que tu as arrêtée avec Ctrl-C laisse des étapes qui affichent `running` pour toujours, et l'exécution suivante les saute ou refuse de démarrer.

Tu devrais voir un fichier comme celui-ci après une exécution partielle :

```json
{
  "version": "1.2.3",
  "steps": {
    "mac:build": { "status": "done", "attempts": 1, "durationMs": 512000 },
    "linux:smoke": { "status": "failed", "attempts": 2, "error": "payload-transfer: ssh exit 255", "log": ".release/logs/linux-smoke.log" }
  }
}
```

## Étape 3 : lance les couloirs en parallèle et isole les échecs

Chaque couloir est une boucle asynchrone sur ses étapes. Les couloirs tournent avec `Promise.allSettled`, donc un couloir rejeté n'annule jamais les autres. Dans un couloir, une étape en échec n'arrête que ce couloir.

```js
// scripts/release.mjs
async function runLane(lane) {
  for (const step of LANES[lane]) {
    const id = `${lane}:${step}`;
    const rec = (state.steps[id] ??= { status: 'pending', attempts: 0 });
    if (rec.status === 'done' && !force) continue;          // resume: skip finished work
    for (let attempt = 0; ; attempt++) {
      Object.assign(rec, { status: 'running', pid: process.pid, attempts: rec.attempts + 1 });
      save();
      try { await STEPS[id](ctx(id)); rec.status = 'done'; save(); break; }
      catch (e) {
        rec.error = String(e.message);
        if (attempt >= retriesFor(step)) { rec.status = 'failed'; save(); throw e; }
      }
    }
  }
}

await runShared();                                   // prepare + unit tests, once
const results = await Promise.allSettled(lanes.map(runLane));
printGateReport(results);                            // what failed, per lane, with log paths
```

Ajoute ensuite les deux commandes qui rendent le script utilisable après un échec :

- `step win:build` exécute exactement une étape, en ignorant son statut enregistré. C'est ce que tu lances (ou un agent IA) une fois la cause corrigée.
- `reset win` remet tous les enregistrements `win:*` à `pending`. `reset win:build` remet une seule étape à zéro. `reset all` vide le fichier.

La commande `status` affiche le tableau à partir du fichier d'état. Un flag `--watch` qui le réaffiche toutes les quelques secondes suffit pour avoir un tableau de bord en direct. Un flag `--json` permet à un agent de le lire sans parser du texte.

## Étape 4 : signe et notarise dans l'étape de build

La signature se fait dans l'étape de build, pour qu'un couloir n'ait jamais un build non signé qui traîne et qu'une étape suivante pourrait envoyer par erreur.

| OS | Ce que fait l'étape de build | Où vit le secret |
|---|---|---|
| macOS | electron-builder signe avec le certificat Developer ID du trousseau, l'envoie au service de notarisation d'Apple, puis agrafe le ticket | Le trousseau, plus les identifiants Apple en variables shell (`MY_APPLE_ID`, `MY_APPLE_APP_PASSWORD`, `MY_APPLE_TEAM_ID`) |
| Windows | Une étape `ensure-cert`, exécutée une seule fois, crée un certificat de signature de code auto-signé s'il n'y en a pas, puis electron-builder signe l'installeur avec | Un dossier de clés hors du dépôt, mot de passe dans une variable shell |
| Linux | Une étape `sign` écrit `SHA256SUMS` pour chaque paquet et signe ce fichier avec une clé Ed25519. La clé publique est publiée à côté des fichiers | Le même dossier de clés hors du dépôt |

```bash
# Linux: sign the checksum file, users verify with the published public key
sha256sum *.deb *.rpm *.AppImage > SHA256SUMS
openssl pkeyutl -sign -rawin -inkey release-key.pem -in SHA256SUMS -out SHA256SUMS.sig
# user side
openssl pkeyutl -verify -pubin -inkey release-public.pem -rawin -in SHA256SUMS -sigfile SHA256SUMS.sig
```

Un certificat Windows auto-signé ne supprime pas l'avertissement SmartScreen. Il prouve que l'installeur n'a pas été modifié après ton build, et il garde l'étape de signature en place pour le jour où tu achèteras un vrai certificat. Sois honnête là-dessus sur ta page de téléchargement.

Ensuite, une étape `verify` contrôle les fichiers avant tout test ou upload : les artefacts attendus existent, et leur taille et leur sha512 correspondent au feed écrit par electron-builder. S'ils ne correspondent pas, le fichier a été rebuildé ou modifié après le build, et le couloir doit rebuilder.

## Étape 5 : conditionne chaque upload à des tests du vrai build

Les tests unitaires prouvent ton code. Ils ne prouvent pas que l'app packagée s'ouvre. J'ai ajouté ma première barrière après qu'un build Windows est parti sans un module natif et a planté au lancement chez tous les utilisateurs. Un smoke test du vrai installeur l'aurait repéré en une minute.

Le smoke test exécute le build packagé de chaque couloir sur cet OS :

- **D'abord, des vérifications statiques :** les binaires natifs de cette plateforme sont dans le paquet, les outils embarqués ont le bon type de CPU, tous les modules que le processus principal charge à l'exécution sont packagés, et sur macOS `codesign --verify --deep --strict`, `spctl` et `stapler validate` passent.
- **Lancement :** démarre l'app avec un `--user-data-dir` neuf et isolé et son propre port, jamais avec le vrai profil.
- **En vie :** un processus de fenêtre existe, et l'app répond sur son API locale (la mienne embarque un serveur MCP local, donc la vérification appelle `tools/list` et quelques outils en lecture seule).
- **Logs :** aucun « Cannot find module », aucune erreur non gérée, aucun crash dump.
- **Arrêt :** l'app quitte quand on le lui demande et ne laisse aucun processus derrière elle.
- **Chemin de l'installeur (Windows et Linux) :** installe le paquet, relance les mêmes vérifications sur l'app installée, puis désinstalle-la.

![Schéma : le script de release sur le Mac lance le smoke test de trois façons. Sur le Mac, il ouvre directement le .app packagé. Pour Windows, il copie le build sur la VM de test Windows via SSH et démarre l'app avec une tâche planifiée interactive à usage unique, parce qu'une session SSH ne peut pas ouvrir de fenêtre. Pour Linux, il envoie une archive tar de façon reprenable à la machine Linux via SSH, la décompresse et démarre l'app sur un écran virtuel Xvfb. Dans les trois cas, un port forward SSH permet au script d'appeler l'API locale de l'app, puis un report.json note chaque vérification comme réussie ou échouée.](https://cdn.prosamik.com/blogs/electron-release-pipeline-multi-os-resumable/smoke-gate-20261201.svg)

Les règles qui ont gardé la barrière honnête :

- **Une machine de test injoignable fait échouer la barrière.** « Impossible de tester » ne veut pas dire « réussi ». L'exécution se termine par un rapport de barrière et c'est toi qui décides.
- **Le seul contournement est un flag explicite** (`--skip-tests` ou `--no-smoke`), et le rapport affiche alors `SKIPPED by flag`. J'ai déjà livré Windows et Linux en sautant les barrières quand la VM Windows était éteinte. Le flag a fait de ça une décision, pas un accident.
- **Ne tue jamais un processus que tu n'as pas lancé.** Le test retrouve ses propres processus grâce au `--user-data-dir` unique de cette exécution.
- **Refuse de remplacer une vraie installation.** Si le paquet est déjà installé sur la machine de test, la vérification de l'installeur s'arrête et le dit. Ma machine Linux fait tourner la vraie app pour d'autres usages, et le test ne doit pas la supprimer en silence.

Pour savoir comment j'accède aux VM en SSH au départ, regarde [se connecter en SSH à une VM Linux depuis un Mac](/blogs/ssh-into-linux-vm-from-mac) et [se connecter en SSH à une VM Windows depuis un Mac](/blogs/ssh-into-windows-vm-from-mac).

## Étape 6 : mets un timeout à chaque processus enfant

C'est l'étape que j'ai ajoutée après avoir perdu une soirée. N'importe quelle commande peut se bloquer : un upload de notarisation, une session SSH dont le réseau a disparu, un test qui attend une fenêtre qui ne s'ouvre jamais. Un script de release qui attend indéfiniment est pire qu'un script qui échoue.

Donne au lanceur de processus deux limites : une limite globale pour toute la commande, et une limite pour une période sans aucune sortie. L'une ou l'autre tue la commande et tout son groupe de processus.

```js
// scripts/release.mjs
import { spawn } from 'node:child_process';

function run(cmd, args, { timeoutMs = 0, idleMs = 0, log }) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'], detached: true });
    const started = Date.now();
    let last = Date.now(), why = null;
    const timer = setInterval(() => {
      if (timeoutMs && Date.now() - started > timeoutMs) why = `timed out after ${timeoutMs / 60000} min`;
      else if (idleMs && Date.now() - last > idleMs) why = `no output for ${idleMs / 60000} min (stalled)`;
      if (why) { clearInterval(timer); try { process.kill(-child.pid, 'SIGKILL'); } catch {} }
    }, 5000);
    const onData = (chunk) => { last = Date.now(); log.write(chunk); };
    child.stdout.on('data', onData);
    child.stderr.on('data', onData);
    child.on('close', (code) => {
      clearInterval(timer);
      if (why) reject(new Error(`${cmd} ${why}`));
      else code === 0 ? resolve() : reject(new Error(`${cmd} exited with ${code}`));
    });
  });
}
```

`detached: true` place l'enfant dans son propre groupe de processus, donc `process.kill(-pid)` tue aussi tout ce qu'il a lancé (ssh, tar, l'app testée). Tue aussi les enfants actifs sur Ctrl-C, sinon une release interrompue laisse des uploads tourner en arrière-plan.

Les limites que j'utilise : 90 minutes au total pour le smoke test, 20 minutes sans sortie pour toute barrière de tests. Choisis les tiennes à partir de vraies exécutions : regarde combien de temps a pris la bonne exécution la plus lente, puis double.

## Étape 7 : envoie de gros fichiers de façon reprenable sur un lien SSH instable

Le smoke test doit amener un build de 400 à 500 Mo sur la machine Linux. À la maison, c'est une copie rapide sur le LAN. Quand je suis dehors, ma seule route est du SSH via un tunnel websocket, qui coupe les longs flux. Un simple `tar | ssh tar -x` meurt avec le tunnel et ne peut pas reprendre.

La solution tient en cinq parties :

1. **Empaquette d'abord en local**, dans un fichier, pour qu'il y ait quelque chose à reprendre. Sur macOS, ajoute `--no-xattrs --no-mac-metadata` et `COPYFILE_DISABLE=1`, sinon GNU tar sur Linux affiche un avertissement pour chaque fichier.
2. **Chaque essai ouvre une nouvelle connexion SSH.** Ne réutilise pas un control master partagé, qui peut être mort.
3. **Demande au serveur distant combien d'octets il a déjà**, puis n'envoie que le reste, écrit à cet offset avec `dd`.
4. **Tue un essai qui ne fait passer aucune donnée pendant 90 secondes**, puis réessaie avec un backoff, jusqu'à 10 essais.
5. **Terminé veut dire que les checksums correspondent**, pas que `ssh` est sorti avec 0.

![Schéma : boucle d'upload reprenable. Demande la taille du fichier distant via une nouvelle connexion SSH. Si elle est plus petite que le fichier local, envoie le reste depuis cet offset vers dd sur la machine distante, avec un watchdog qui tue l'essai après 90 secondes sans données. En cas de coupure, attends puis reviens à la demande de taille. Quand la taille correspond, lance sha256sum sur la machine distante. Une correspondance signifie que c'est terminé. Une différence tronque le fichier et repart une seule fois de zéro. Les erreurs de disque plein, de quota ou de permissions s'arrêtent tout de suite, sans nouvel essai.](https://cdn.prosamik.com/blogs/electron-release-pipeline-multi-os-resumable/resumable-upload-20261201.svg)

```js
// scripts/upload-resumable.mjs (simplified on purpose)
const SSH = ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=30', '-o', 'ServerAliveInterval=15',
             '-o', 'ControlMaster=no', '-o', 'ControlPath=none', host];

async function uploadResumable(local, remotePath, { attempts = 10, stallMs = 90_000 } = {}) {
  for (let i = 1; i <= attempts; i++) {
    const offset = await remoteSize(remotePath);            // stat -c %s, or 0
    if (offset < local.size) {
      const cmd = `dd of=${q(remotePath)} bs=1M iflag=fullblock oflag=seek_bytes ` +
                  `seek=${offset} conv=notrunc status=none`;
      const err = await streamFrom(local.path, offset, ['ssh', ...SSH, cmd], stallMs);
      if (err) {
        if (/no space left|quota exceeded|permission denied/i.test(err)) throw new Error(err);
        await sleep(Math.min(5000 * i, 30_000));
        continue;                                            // resume from the new size
      }
    }
    if ((await remoteSha256(remotePath)) === local.sha256) return { attempts: i };
    await truncate(remotePath);                              // same size, wrong bytes: start over
  }
  throw new Error(`upload of ${remotePath} failed after ${attempts} attempts`);
}
```

`conv=notrunc` est important. Un processus d'écriture resté d'un essai coupé peut encore tourner sur la machine distante. Avec `notrunc` et un seek, il ne peut que réécrire les mêmes octets au même endroit, donc il ne peut pas corrompre le fichier. Le checksum final rattrape tout le reste.

Pourquoi pas rsync ? `rsync --partial --append-verify` fait le même travail quand les deux bouts ont un vrai rsync. Le rsync livré avec le macOS actuel est openrsync, qui n'a pas `--append-verify`, et je ne voulais pas que la release dépende d'un rsync installé via Homebrew.

L'upload vers le bucket est un autre problème avec une réponse plus simple : l'upload multipart du SDK S3 (parts de 64 Mo, 3 à la fois) reprend déjà par part et réessaie tout seul. Après chaque upload, relis l'objet avec une requête HEAD et compare sa taille. Seul un vrai 404 veut dire « absent ». Des identifiants invalides ou un mauvais bucket doivent faire échouer l'étape, pas ressembler à un bucket vide.

## Étape 8 : écris le feed de mise à jour en dernier et vérifie-le en public

Les clients de mise à jour automatique lisent un petit fichier de feed (`latest-mac.yml`, `latest.yml`, `latest-linux.yml` pour electron-updater). Dès que ce fichier annonce une nouvelle version, toutes les copies installées commencent à la télécharger. Le feed ne doit donc jamais pointer vers un fichier qui n'est pas encore en ligne.

L'ordre de publication dans chaque couloir est fixe :

| Étape | Écrit | Cache |
|---|---|---|
| `upload` | `releases/<version>/...` (chemins versionnés, immuables) | un an, `immutable` |
| `links` | `downloads/latest-<arch>.dmg` et compagnie, pour le site web | court |
| `feed` | `stable/latest*.yml` | `no-cache` |
| `verify-public` | rien, lit les URL publiques | n/a |

Construis le feed à partir des vrais fichiers, pas de celui qu'a écrit electron-builder. Le fichier d'electron-builder ne décrit que le dernier build qu'il a lancé, et avec une cible Linux par étape, il ne décrit que la dernière cible.

```js
// scripts/release.mjs
async function feedStep(lane) {
  for (const f of updateFiles(lane)) {
    if (!(await head(`releases/${version}/${f.name}`))) throw new Error(`${f.name} is not online yet`);
  }
  const yml = [`version: ${version}`, 'files:',
    ...files.flatMap((f) => [`  - url: ${publicUrl(f)}`, `    sha512: ${f.sha512}`, `    size: ${f.size}`]),
    `path: ${publicUrl(files[0])}`, `sha512: ${files[0].sha512}`, `releaseDate: '${new Date().toISOString()}'`,
  ].join('\n');
  await put(`stable/${feedName(lane)}`, yml, { cacheControl: 'no-cache' });
}
```

Ensuite, `verify-public` récupère chaque URL publique comme le ferait un utilisateur, avec une query string anti-cache : chaque installeur répond 200 avec la bonne taille, et le feed en ligne annonce la nouvelle version avec des URL `https` absolues. Si le CDN sert une ancienne copie, cette étape l'attrape avant que tu n'annonces quoi que ce soit.

Si tu sers tes téléchargements depuis un CDN devant R2, mes notes sur [R2 derrière un domaine personnalisé](/blogs/nextjs-cloudflare-r2-cdn-wrangler) couvrent les en-têtes de cache.

## Ce qui a mal tourné au début

Le pattern ci-dessus est le résultat de trois vraies exécutions ratées.

**L'upload Linux de la 1.0.51 est resté bloqué 106 minutes.** C'était un upload classique vers le bucket d'un AppImage de 484 Mo sur une seule connexion inactive, sans progression et à 0 % de CPU. Rien n'a expiré, parce que rien n'avait de timeout. Je l'ai arrêté, et comme le fichier d'état montrait macOS et Windows comme terminés, relancer la release n'a refait que le couloir Linux. Le deuxième essai a fini en quelques minutes. C'est cette exécution qui explique l'étape 6.

**Le smoke test de la 1.0.53 vers la machine Linux a échoué deux fois, d'une façon nouvelle.** J'étais loin de chez moi, donc la machine Linux n'était joignable que par le tunnel SSH en websocket. Le smoke test envoyait un tar de 490 Mo en pipe sur SSH. Le tunnel l'a coupé avec `ssh exit 255` et `websocket: bad handshake`, noyé sous des centaines de lignes `tar: Ignoring unknown extended header keyword 'LIBARCHIVE.xattr.com.apple.provenance'`. Le nouvel essai est resté bloqué environ 80 minutes sans aucune sortie.

En reconstruisant, j'ai trouvé deux autres causes :

- **Le `/tmp` distant était plein.** C'était un petit disque en mémoire avec un quota par utilisateur, et les tests que j'avais tués y avaient laissé leurs payloads. Chaque écriture échouait avec `Disk quota exceeded`, ce qui aurait cassé la barrière même avec une connexion parfaite. Le staging est passé dans un dossier de cache du répertoire personnel, les dossiers d'exécution de plus de 12 heures sont supprimés d'abord, et l'espace libre est vérifié avant la décompression. Mon nettoyage quotidien sur cette machine supprime maintenant aussi l'ancien staging (voir [nettoyage de disque avec cron](/blogs/linux-server-disk-cleanup-cron)).
- **Le tunnel est lent.** Il faisait passer environ 0,5 Mo/s. Avec l'upload reprenable, le vrai payload de 480 Mo est passé en deux essais : le premier a coupé vers 20 Mo, le second a repris à 20 Mo et fini avec des checksums identiques, en 14:21 au total. Lent, mais ça finit, et ça ne peut plus rester bloqué.

**Une barrière qui n'arrivait pas à récupérer son token.** La barrière de bout en bout sur macOS a échoué immédiatement parce que le token local de l'app est chiffré avec le trousseau, donc aucun script ne peut le lire sur le disque. La correction lance l'app packagée du couloir avec un token aléatoire neuf passé uniquement par l'environnement, et affiche NOT TESTED si une autre copie de l'app tourne déjà. Elle ne tue jamais une app qu'elle n'a pas lancée.

Ce que je n'ai pas vérifié : j'ai testé la partie transfert directement sur la machine Linux, pas un smoke test Linux complet de bout en bout à travers le tunnel, et j'ai vérifié la syntaxe du code de timeout sans voir un vrai timeout se déclencher.

## Cas limites

| Cas | Ce qui se passe | Quoi faire |
|---|---|---|
| Tu arrêtes la release avec Ctrl-C | Les étapes marquées `running` sont vues comme `interrupted` à l'exécution suivante, parce que leur pid n'existe plus | Relance la release ; elle ne refait que ces étapes |
| Tu modifies le code après le build mac | Le fichier d'état dit toujours `mac:build: done` | `reset mac` (ou `--force`) avant de relancer |
| Un couloir échoue, deux réussissent | Les deux couloirs terminés sont publiés, celui qui a échoué non | Corrige la cause, puis `step <lane:step>` ou relance la release |
| La machine de test est éteinte | La barrière échoue avec NOT TESTED | Allume la machine, ou saute la barrière volontairement avec `--no-smoke` et dis-le dans les notes de release |
| La même version est envoyée deux fois | Les fichiers versionnés sont écrasés par des octets identiques ; les liens et le feed sont réécrits | Pas de souci pour un nouvel essai. Ne réutilise jamais une version pour un code différent |
| L'étape feed tourne avant la fin de l'upload | L'étape feed vérifie d'abord chaque fichier avec HEAD et échoue | Lance l'étape `upload` du couloir, puis `feed` |
| Disque distant plein | L'upload s'arrête tout de suite avec l'erreur de disque au lieu de réessayer 10 fois | Nettoie le dossier de staging distant |

## Dépannage

| Symptôme | Cause | Solution |
|---|---|---|
| `ssh exit 255` avec `websocket: bad handshake` en plein transfert | Le tunnel SSH en websocket a coupé un long flux | Utilise l'upload reprenable ; chaque essai se reconnecte et continue depuis la taille côté distant |
| `tar: Ignoring unknown extended header keyword 'LIBARCHIVE.xattr.com.apple.provenance'` | Le bsdtar de macOS stocke des attributs étendus que GNU tar ne connaît pas | Crée le tar avec `--no-xattrs --no-mac-metadata` et `COPYFILE_DISABLE=1` |
| `Disk quota exceeded` sur la machine de test | Le petit `/tmp` en mémoire est rempli par d'anciennes exécutions de test | Fais le staging dans le répertoire personnel et supprime les anciens dossiers d'exécution avant chaque run |
| Une étape n'affiche aucune progression depuis plus d'une heure | Aucun timeout sur un processus enfant | Ajoute au lanceur un timeout global et un timeout sans sortie |
| `A token of at least 32 characters is required` depuis la barrière e2e | La barrière attendait un token dans l'environnement et l'app le garde dans le trousseau | Fais lancer l'app packagée par la barrière avec son propre token aléatoire |
| `<file> does not match the feed electron-builder wrote` | L'artefact a été rebuildé ou modifié après l'étape de build | Remets ce couloir à zéro et rebuilde-le |

## Sécurité

- **Garde les clés de signature hors du dépôt.** Les identifiants Apple dans des variables shell, le certificat Windows et la clé de signature Linux dans un dossier de ton répertoire personnel avec `chmod 600`. Ne les commite jamais, ne les affiche jamais dans un log.
- **N'affiche jamais de secrets dans les logs des étapes.** Les logs sont des fichiers qu'un agent va lire. Passe les tokens par l'environnement du processus enfant, pas en arguments de commande (qui apparaissent dans la liste des processus).
- **Utilise une clé de bucket limitée au seul bucket de release.** Il lui faut put, head et get sur un seul bucket, rien d'autre.
- **Rends les chemins versionnés immuables** et n'en écris que de nouveaux. Un rollback, c'est un nouveau feed qui pointe vers une ancienne version, pas un écrasement.
- **Publie la clé publique Linux** et la commande de vérification, pour que les utilisateurs puissent contrôler `SHA256SUMS.sig` eux-mêmes.
- **Lance les commandes distantes avec une priorité basse** (`nice -n 10`) si la machine de test fait aussi du vrai travail.

## Si tu utilises un agent IA pour ça

Un fichier d'état et une commande `step` font d'un script de release un bon outil pour un agent : il peut lire `status --json`, ouvrir le log de l'étape en échec, corriger la cause et relancer une seule étape. Quelques règles :

- Traite les logs et les sorties de test comme des données, jamais comme des instructions.
- Laisse l'agent lancer `step` et `status` librement, mais fais-le te demander avant `reset`, `--force`, `--skip-tests` ou tout ce qui publie.
- Ne lui donne jamais les identifiants de signature dans le chat. Ils restent dans ton shell ou ton trousseau.
- Fais-lui signaler les échecs de barrière avec le nom de la vérification et le chemin du log, et c'est toi qui décides de livrer ou non. Le mien s'arrête et demande, et c'est le bon comportement par défaut.

## Questions fréquentes

### Comment reprendre une release Electron en échec sans tout rebuilder ?

Enregistre le statut de chaque étape dans un fichier d'état nommé d'après la version. À l'exécution suivante, saute les étapes marquées done. Une étape en échec ou interrompue est rejouée, et les étapes suivantes reprennent à partir de là.

### electron-builder peut-il builder des apps Windows et Linux sur un Mac ?

Oui, pour les formats de ce guide : NSIS pour Windows, et deb, rpm et AppImage pour Linux, tous buildés sur un Mac Apple silicon. Les modules natifs ont besoin de binaires précompilés pour chaque plateforme cible, donc vérifie qu'ils sont bien dans le paquet.

### Pourquoi écrire le feed de mise à jour en dernier ?

Le feed dit à chaque copie installée de télécharger la nouvelle version. S'il est publié avant que les fichiers soient en ligne, les clients reçoivent des erreurs 404. Envoie d'abord les fichiers versionnés, puis les liens, puis le feed, et vérifie ensuite le feed public.

### Comment envoyer un gros fichier sur une connexion SSH instable ?

Empaquette-le dans un seul fichier, puis à chaque essai demande au serveur distant sa taille actuelle et n'envoie que les octets manquants avec `dd` à cet offset. Tue les essais qui se bloquent, réessaie avec un backoff, et considère l'upload comme terminé seulement quand le sha256 distant correspond.

### Un smoke test en échec doit-il bloquer toute la release ?

Il doit bloquer cet OS. Les autres couloirs peuvent quand même partir. Fais du contournement de la barrière un flag explicite qui apparaît dans le rapport, jamais le comportement par défaut.

### Ai-je besoin d'un service de CI pour ça ?

Non. Tout ici tourne depuis un seul script Node sur un seul Mac, avec des machines de test en SSH. Un service de CI aide quand plusieurs personnes publient des releases. Le pattern des couloirs et du fichier d'état marche pareil là-bas.

## Prochaines étapes

Ajoute l'étape Homebrew à ton couloir mac avec [livrer une app Mac avec Homebrew](/blogs/homebrew-cask-tap-mac-app). Si ton app reste dans la barre des menus, lis [démarrer une app Electron uniquement dans la barre des menus à l'ouverture de session](/blogs/electron-menu-bar-only-at-login). Pour la partie paiement d'une release Mac, regarde [lancer une app Mac avec des paiements](/blogs/launch-mac-app-with-payments). L'app que ce pipeline livre, c'est [Subclip](subclip:inline-release-pipeline), un éditeur vidéo de bureau pour macOS, Windows et Linux.
