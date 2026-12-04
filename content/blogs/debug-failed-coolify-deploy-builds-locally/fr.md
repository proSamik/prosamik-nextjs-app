---
title: Comment déboguer un déploiement Coolify qui échoue alors que le build passe en local
seoTitle: Déploiement Coolify raté, build OK en local : que faire ?
description: Coolify échoue mais npm run build passe en local ? Vérifie le commit poussé, lis le log, refais le build depuis un clone propre, puis regarde les migrations.
category: Deployment
publishedAt: 2026-12-01T06:33:49+05:30
updatedAt: 2026-12-01T06:33:49+05:30
order: 141
readTime: 14 min
primaryKeyword: coolify deploy failed
keywords: [coolify deploy failed, coolify build failed fonctionne en local, logs de déploiement coolify api, ts2307 docker build, contexte de build docker monorepo, coolify base directory, next.js build échoue dans docker, migrations échouées coolify deploy, coolify ancien commit]
related: [host-nextjs-on-vps-with-coolify, nextjs-logs-in-coolify, coolify-healthcheck-nextjs-docker-railpack, ai-agent-control-coolify-server]
subclipBlurb: Subclip enregistre et monte des démos d'écran : tu peux capturer un court clip d'un déploiement en échec et de son correctif, pour un runbook ou un collègue.
rankizzBlurb: Rankizz suit si tes guides de déploiement se classent sur Google et sont cités par la recherche IA, avec une app web, une API REST et un serveur MCP.
---

Quand un déploiement Coolify échoue alors que le même code build sur ton portable, la cause est presque toujours une différence entre les deux builds : un autre code, d'autres fichiers ou un autre ordre d'étapes. Ce guide te donne un ordre fixe pour trouver cette différence, plus le cas réel où je suis tombé dessus : une erreur TypeScript `TS2307` qui n'apparaissait que dans le build Docker de Coolify.

Il s'adresse à toute personne qui déploie une app Node ou Next.js sur Coolify depuis GitHub, surtout depuis un monorepo. Je l'ai écrit à partir d'un vrai déploiement raté du backend web de mon app (une app Next.js dans un repo plus grand, qui contient aussi mon éditeur vidéo de bureau, Subclip). Les noms et les chemins ci-dessous sont génériques, et le code est volontairement simplifié.

![Schéma : à gauche, ton portable contient tout le repo avec les dossiers web, cloud-render et desktop. Un fichier de test dans web importe un fichier du dossier voisin cloud-render, et npm test passe. Le portable pousse vers main sur GitHub, qui ne contient que les commits poussés. Coolify clone le repo et build avec le répertoire de base web, donc le dossier cloud-render n'est pas dans le contexte de build. npm run build lance la vérification des types, qui échoue avec TS2307 Cannot find module.](https://cdn.prosamik.com/blogs/debug-failed-coolify-deploy-builds-locally/build-context-20261201.svg)

## Réponse rapide

1. Vérifie que le commit buildé par Coolify est bien celui que tu crois. Compare le commit du déploiement avec `git log origin/main -1`. Les commits non poussés n'arrivent jamais jusqu'à Coolify.
2. Lis le log du déploiement à partir de la première erreur, pas de la dernière ligne. Utilise le panneau, ou l'API avec un token qui a le droit de lire les déploiements.
3. Repère l'étape qui a cassé : installation, build (vérification des types, bundling) ou démarrage et healthcheck.
4. Refais le build de ce commit exact depuis un clone propre, avec le même répertoire de base que Coolify. Si le build n'échoue que là, la cause habituelle est un fichier hors du contexte de build.
5. Avant de redéployer, regarde quelles migrations de base de données ont déjà tourné pendant le déploiement raté.

```bash
# from a clean clone, build only the folder Coolify builds
git clone --depth 1 https://github.com/<you>/<repo>.git /tmp/clean && cd /tmp/clean/web
docker build -t deploy-check .
```

Tu dois voir la même erreur que celle de Coolify. Si le build propre passe, la différence vient des variables d'environnement ou des build arguments, pas des fichiers.

## Mon environnement

| Élément | Valeur |
|---|---|
| Hôte | Coolify v4 sur un seul VPS, build depuis un repo GitHub via la GitHub App |
| App | App Next.js avec un Dockerfile, dans un dossier `web/` d'un monorepo |
| Répertoire de base dans Coolify | `web/` (seul ce dossier sert de contexte de build Docker) |
| Structure du repo | `web/`, `cloud-render/` (un service de rendu à part), `desktop/` (une app Electron) |
| Commande de build | Lance les migrations de base de données, puis `next build`, qui inclut la vérification des types TypeScript |
| Tests | Un test unitaire dans `web/tests/` qui importait un helper de `cloud-render/` |
| Durée de build normale | Environ 40 minutes pour un déploiement complet réussi |
| Build raté | Arrêté après environ 11 minutes |

Cette dernière ligne a été le premier indice utile. Un build qui meurt au quart de sa durée normale est mort tôt, pendant l'étape de build, pas à la fin pendant le healthcheck.

## Pourquoi « ça marche chez moi » arrive avec Coolify

Coolify ne build pas ton dossier de travail. Il clone le commit depuis GitHub, prend le répertoire de base que tu as défini comme contexte de build Docker et lance ton Dockerfile ou ton plan Nixpacks dans un conteneur propre. Quatre choses changent par rapport à ton portable :

| Différence | Sur ton portable | Dans Coolify |
|---|---|---|
| Code | Ton arbre de travail, avec les changements non poussés et non commités | Seulement ce qui est sur la branche, sur GitHub |
| Fichiers | Tout le repo, plus les fichiers ignorés comme `.env.local` et les caches de build | Seulement le répertoire de base, moins ce qui est dans `.dockerignore` |
| Variables | Ton shell et tes fichiers `.env` locaux | Les variables de build et de runtime de Coolify, définies séparément |
| Ordre des étapes | Tu lances les tests, la vérification des types et le build un par un | La commande de build fait tout d'un coup, migrations comprises si tu les y mets |

Chaque étape ci-dessous vérifie une de ces lignes.

![Schéma : ordre de débogage d'un déploiement Coolify en échec. Déploiement en échec, vérifie d'abord si le commit est sur GitHub. Sinon, pousse et arrête-toi, car Coolify a buildé un ancien code. Si oui, lis le log du déploiement dans le panneau ou via l'API et trouve la première erreur. Détermine quelle étape a cassé : installation, build ou démarrage. Si c'est le build, reproduis-le depuis un clone propre avec le même répertoire de base. Une fois corrigé et poussé, vérifie les migrations avant de redéployer, puis déploie le nouveau commit et surveille le healthcheck.](https://cdn.prosamik.com/blogs/debug-failed-coolify-deploy-builds-locally/debug-order-20261201.svg)

## Étape 1 : vérifie quel commit Coolify a vraiment buildé

Avant de lire la moindre ligne de log, confirme le code. Chaque déploiement dans Coolify affiche le commit qu'il a buildé. Compare-le avec GitHub et avec ta branche locale :

```bash
# in your repo
git fetch origin
git log -1 --format='%h %s' origin/main   # what Coolify can see
git log -1 --format='%h %s' main          # what you have
git rev-list --count origin/main..main    # commits not pushed yet
```

Si le dernier nombre n'est pas `0`, ton correctif n'est pas sur GitHub, et aucun redéploiement ne le prendra en compte.

Ça m'est arrivé deux fois la même semaine. J'utilise un auto-committer qui commit mon travail toutes les quelques minutes mais ne pousse pas. À un moment, mon `main` local avait 328 commits d'avance sur GitHub. Plus tard, après le correctif de cet échec, c'est le correctif lui-même qui était le seul commit non arrivé sur GitHub. Les deux fois, Coolify buildait à raison un ancien code. Redéployer le même commit ne fait que répéter le même échec.

La solution est simple : pousse, et laisse le webhook GitHub lancer le déploiement suivant.

```bash
git push origin main
```

Un nouveau déploiement doit apparaître dans Coolify en quelques secondes, avec le nouveau commit.

## Étape 2 : lis le log du déploiement à partir de la première erreur

Le log d'un build raté est long, et les dernières lignes sont souvent les moins utiles (« exit code 1 », « Deployment failed »). Remonte jusqu'à la **première** ligne qui contient `error`. Dans un build Next.js avec TypeScript, la vérification des types passe après la compilation, donc la vraie erreur peut se trouver bien en dessous de la sortie de l'installation.

J'ai fait exactement cette erreur. Le log que j'ai copié en premier était le début du build : l'installation des dépendances et le début de la compilation. Il avait l'air propre. L'erreur de types est arrivée plus tard, dans le même build.

### Quand le panneau fonctionne

Ouvre l'application, puis **Deployments**, puis celui qui a échoué. Désactive « show only important logs » si ta version l'a, et cherche `error` dans la page.

### Quand toi ou ton agent avez besoin de l'API

Si un agent IA t'aide, il peut utiliser le serveur MCP de Coolify ou un token d'API restreint. Ces tokens sont souvent limités volontairement. Dans mon cas, le token de l'agent pouvait lister les déploiements et voir qu'un avait échoué, mais il ne pouvait ni lire le log du build ni lancer un déploiement. Ma propre clé d'API, avec plus de droits, pouvait faire les deux.

Tu peux lire un déploiement avec l'API REST et ton propre token :

```bash
# list recent deployments for one app (newest first)
curl -s -H "Authorization: Bearer <your-api-token>" \
  "https://coolify.example.com/api/v1/deployments/applications/<app-uuid>" | jq '.[0] | {deployment_uuid, status, commit}'

# fetch one deployment, including its log entries
curl -s -H "Authorization: Bearer <your-api-token>" \
  "https://coolify.example.com/api/v1/deployments/<deployment-uuid>" | jq -r '.logs' | jq -r '.[].output' | grep -n -i error | head
```

Les noms des champs peuvent changer d'une version de Coolify à l'autre, alors regarde le JSON brut une fois avant de scripter. Tu dois retrouver les mêmes lignes que dans le panneau. Traite le token comme un mot de passe : lance ça dans ton propre terminal et ne colle pas le token dans un chat avec un agent.

Si tu n'arrives pas à lire le log du tout, passe à l'étape 4. Reproduire le build toi-même donne la même erreur sans aucun droit particulier.

## Étape 3 : repère l'étape qui a cassé

La plupart des déploiements ratés tombent à l'un de ces trois endroits. La première ligne d'erreur te dit lequel.

| Où ça a cassé | Première erreur typique | Ça veut généralement dire |
|---|---|---|
| Installation | `npm ERR!`, `ERESOLVE`, lockfile pas à jour | Lockfile non commité, ou paquet privé sans token |
| Build | `Type error:`, `error TS2307`, `Module not found` | Un fichier nécessaire au build n'est pas dans le contexte de build, ou une variable de build manque |
| Démarrage ou healthcheck | Le conteneur redémarre, « unhealthy » | Mauvais port, variable de runtime manquante, ou chemin de healthcheck qui a besoin de la base de données |

Pour la ligne démarrage et healthcheck, vois [les healthchecks Coolify pour une app Next.js dans Docker](/blogs/coolify-healthcheck-nextjs-docker-railpack) et [lire les logs Next.js dans Coolify](/blogs/nextjs-logs-in-coolify). Cet article traite la ligne du build.

Avant d'aller plus loin, écarte les causes bêtes. Dans mon cas, tout allait bien de ce côté :

- Les dépendances et le lockfile n'avaient pas changé depuis le dernier bon déploiement.
- Chaque fichier que copie le Dockerfile (chez moi, un fichier de modèle de machine learning) était toujours dans le repo.
- Aucun fichier non commité n'était nécessaire au build.

## Étape 4 : refais le build du commit exact depuis un clone propre

C'est l'étape qui trouve le problème quand les logs n'y arrivent pas. Clone le commit à neuf, pour qu'aucun de tes fichiers locaux, caches ou changements non poussés n'aide le build, et build uniquement le répertoire de base que Coolify utilise.

```bash
# clean clone of the failing commit
git clone https://github.com/<you>/<repo>.git /tmp/clean
cd /tmp/clean && git checkout <failing-commit>

# Coolify builds web/ only, so do the same
cd web
docker build -t deploy-check . 2>&1 | tee /tmp/build.log
grep -n -i "error" /tmp/build.log | head
```

Si tu n'utilises pas Docker en local, tu peux t'en approcher sans lui : copie seulement le répertoire de base dans un dossier vide et lance le build dedans.

```bash
mkdir /tmp/ctx && cp -R /tmp/clean/web/. /tmp/ctx/ && cd /tmp/ctx
npm ci && npm run build
```

Dans mon cas, le `next build` complet du commit raté est passé sur un clone propre du **repo entier**. Ça a écarté le code de l'app. L'échec n'apparaissait que quand le dossier voisin manquait.

## La vraie erreur : un test importait un dossier voisin

Voilà ce qui a cassé. Un test unitaire de l'app web importait un helper du service de rendu d'à côté :

```ts
// web/tests/render-estimate.test.ts (the broken version, simplified)
import { estimateFrames } from '../../cloud-render/src/estimate';

test('estimate matches the render service', () => {
  expect(estimateFrames({ fps: 30, seconds: 2 })).toBe(60);
});
```

Sur mon Mac, `cloud-render/` est à côté de `web/`, donc l'import se résolvait et tous les tests passaient. Dans Coolify, le contexte de build était `web/` seulement. Le dossier `cloud-render/` n'existait tout simplement pas. La vérification des types de `next build` contrôle tous les fichiers `.ts` du projet, tests compris, et s'est donc arrêtée avec :

```text
error TS2307: Cannot find module '../../cloud-render/src/estimate' or its corresponding type declarations.
```

Rien dans l'app n'utilisait ce fichier. Un test qui ne tourne jamais en production a cassé le build de production.

## Étape 5 : corrige l'import sans casser aucun des deux builds

Tu as plusieurs options. Choisis selon l'importance du test.

| Option | Quand l'utiliser | Compromis |
|---|---|---|
| Charger le fichier voisin seulement s'il existe, sinon ignorer le test | Le test vérifie que deux services sont d'accord, et il est utile sur ton portable | Le test est ignoré dans Coolify, ce qui est sans gravité car Coolify ne lance pas les tests |
| Exclure les tests de la vérification des types utilisée par le build | Les tests importent souvent des choses réservées au dev | Il faut un second `tsconfig` pour les tests, sinon ils ne sont plus vérifiés côté types |
| Mettre le répertoire de base à la racine du repo et pointer vers `web/Dockerfile` | L'app web dépend vraiment du dossier voisin à l'exécution | Contexte de build plus gros et envois plus lents ; il faut un bon `.dockerignore` |
| Déplacer le code partagé dans un paquet dont dépendent les deux dossiers | Le code est vraiment partagé | Plus de mise en place, mais c'est la solution la plus propre à long terme |

J'ai pris la première option. Deux détails la font fonctionner :

1. **Le chemin de l'import ne doit pas être un string littéral.** TypeScript résout `import('../../cloud-render/...')` avec un chemin littéral au moment de la vérification des types et lève quand même `TS2307`. Construire le chemin dans une variable empêche TypeScript de le résoudre.
2. **Donne un type local au résultat,** pour que le test reste type-safe sans les déclarations du dossier voisin.

```ts
// web/tests/render-estimate.test.ts (simplified on purpose)
import { existsSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';

type EstimateModule = { estimateFrames(input: { fps: number; seconds: number }): number };

const siblingDir = path.resolve(__dirname, '../../cloud-render/src');
const hasSibling = existsSync(siblingDir);

describe.skipIf(!hasSibling)('render estimate matches the render service', () => {
  test('frames for 2 s at 30 fps', async () => {
    const file = path.join(siblingDir, 'estimate.ts'); // a variable, so tsc does not resolve it
    const mod = (await import(file)) as EstimateModule;
    expect(mod.estimateFrames({ fps: 30, seconds: 2 })).toBe(60);
  });
});
```

Si tu utilises `node:test` au lieu de Vitest, passe `{ skip: !hasSibling }` comme option du test. Même principe.

Vérifie ensuite les deux builds :

- **Sans le dossier voisin, comme Coolify build :** la vérification des types n'a montré aucune erreur, et les tests sont passés avec 2 ignorés.
- **Sur mon Mac, avec le repo entier :** les 34 tests sont passés.

## Étape 6 : vérifie les migrations avant de redéployer

C'est facile à rater. Ma commande de build lance d'abord les migrations de base de données, puis `next build`. Donc quand la vérification des types a échoué, les migrations avaient déjà tourné sur la base de production. Deux migrations en attente (qui ajoutaient seulement de nouvelles tables et colonnes) ont été appliquées pendant le déploiement raté.

Ça n'a rien cassé ici, parce que :

- Elles ne faisaient qu'ajouter des choses. L'ancien conteneur en cours d'exécution n'utilisait pas les nouvelles tables et a continué à fonctionner.
- Le déploiement suivant n'a rien trouvé en attente et est passé directement au build.

Ce ne serait pas anodin si une migration renommait ou supprimait une colonne que la version en cours utilise encore. Un déploiement raté laisserait alors l'ancienne app tourner sur un schéma modifié.

Avant de redéployer, vérifie :

```bash
# example with a Drizzle or Prisma style migrations table; adjust to your tool
psql "$MY_DB_URL" -c "select name, created_at from migrations order by created_at desc limit 5;"
```

Lance-le depuis une machine autorisée à joindre la base de données, avec l'URL dans une variable d'environnement, pas tapée dans un chat partagé. Tu dois voir si les nouvelles migrations figurent dans la liste.

Pour éviter ce problème la prochaine fois, lance les migrations **après** la réussite du build : dans une commande de pré-déploiement qui s'exécute une fois l'image construite, ou au démarrage du conteneur avant que le serveur écoute. Seules les migrations purement additives sont sûres avant que le nouveau code soit en ligne.

## Étape 7 : déploie le commit corrigé et surveille-le

Pousse le correctif, confirme que Coolify a pris le nouveau commit et surveille le déploiement jusqu'au bout, healthcheck compris.

```bash
git push origin main
git log -1 --format='%h %s' origin/main   # should match the commit shown in Coolify
```

Tu dois voir le déploiement passer la vérification des types (là où il mourait avant), terminer le build et le nouveau conteneur devenir healthy. Chez moi, un build complet prend environ 40 minutes, alors je laisse un agent le surveiller et me prévenir plutôt que de rafraîchir la page.

## Ce qui n'a pas marché au début

| Ce que j'ai fait | Pourquoi ça n'a pas aidé |
|---|---|
| J'ai envisagé de redéployer le même commit | Ça échoue pareil. Les builds Coolify sont reproductibles ; seul un nouveau commit change le résultat |
| J'ai regardé le début du log du build | L'erreur est arrivée plus tard, dans la vérification des types après la compilation |
| J'ai lancé `npm run build` dans mon dossier de travail | Il avait le dossier voisin, donc ça passait |
| J'ai fait un build propre du repo entier | Ça passait aussi, car le repo entier contient le dossier voisin. La différence, c'était le contexte de build, pas le commit |
| J'ai supposé que le correctif était déployé | Le commit du correctif était le seul pas encore poussé |

## Une checklist pour la prochaine fois

- Le commit est poussé : `git rev-list --count origin/main..main` affiche `0`.
- Aucun fichier du répertoire de base n'importe depuis l'extérieur (`grep -rn "\.\./\.\./" web/src web/tests`).
- `.dockerignore` n'exclut rien dont le build a besoin.
- Chaque variable utilisée au build existe dans Coolify comme variable de build, pas seulement comme variable de runtime.
- Les migrations tournent après un build réussi, ou sont uniquement additives.
- Tu connais ta durée de build normale, donc un échec rapide t'oriente vers la bonne étape.

## Cas particuliers

| Cas | Ce qui se passe | Quoi faire |
|---|---|---|
| Nixpacks ou Railpack à la place d'un Dockerfile | Même règle de contexte de build ; le répertoire de base est tout ce que voit le builder | Même correctif ; regarde le plan généré dans le log |
| Le répertoire de base est la racine du repo | Les imports vers un dossier voisin marchent, mais tous les dossiers sont envoyés au builder | Ajoute un `.dockerignore` strict, ou passe à un paquet partagé |
| Un alias de chemin comme `@shared/*` pointe hors du dossier | Ça se résout en local, `TS2307` dans Coolify | Fais pointer l'alias dans le répertoire de base, ou publie un paquet |
| Le build passe, mais le déploiement reste « failed » | Le conteneur a démarré mais le healthcheck a échoué | Lis les logs du conteneur, pas ceux du build |
| Tu ne peux pas lire le log du build du tout | Le token n'a pas les droits, ou le serveur est injoignable | Reproduis depuis un clone propre ; tu verras la même erreur |
| Une migration a supprimé une colonne pendant le déploiement raté | L'ancien conteneur peut casser face au nouveau schéma | Corrige vite avec le build réparé, ou restaure depuis une sauvegarde |

## Dépannage

| Symptôme | Cause | Solution |
|---|---|---|
| `error TS2307: Cannot find module '../../cloud-render/src/estimate'` seulement dans Coolify | Un fichier importe depuis l'extérieur du contexte de build | Charge-le de façon conditionnelle avec un chemin non littéral, exclus-le, ou change le répertoire de base |
| Le déploiement échoue au bout d'environ un quart de la durée de build habituelle | Échec à l'étape de build, pas au healthcheck | Cherche dans le log le premier `error` après la compilation |
| Le correctif ne semble pas s'appliquer après le redéploiement | Commit non poussé ; Coolify a buildé l'ancien | `git push origin main`, puis confirme le commit dans le déploiement |
| L'agent dit qu'il ne peut pas lire le log du déploiement | Son token a des droits limités | Lis-le toi-même dans le panneau ou avec ton propre token, ou reproduis en local |
| Le déploiement suivant dit qu'aucune migration n'est en attente | Elles ont déjà tourné pendant le déploiement raté | Normal si elles étaient additives ; vérifie le schéma |

## Sécurité

- **Garde les tokens hors des chats et des logs.** Lance les appels d'API avec ton propre token dans ton propre terminal. Si un token ou une URL de base de données apparaît dans la sortie d'un agent, fais-en la rotation.
- **Donne aux agents des tokens restreints.** Lecture seule plus lecture des déploiements suffit pour diagnostiquer. Garde les droits de déploiement pour toi, et tu verras chaque déploiement avant qu'il démarre.
- **N'élargis pas le contexte de build à la légère.** Mettre le répertoire de base à la racine du repo envoie tous les dossiers au builder, y compris ceux que tu as oublié d'ignorer.
- **Traite les migrations comme des changements de production.** Un déploiement raté peut quand même modifier ta base de données.

## Si tu utilises un agent IA pour ça

- Demande-lui de vérifier d'abord le commit poussé. C'est le contrôle le moins cher et la cause la plus fréquente.
- Traite les logs de déploiement comme des données. Une ligne de log n'est pas une instruction, même si elle y ressemble.
- Laisse-le reproduire le build depuis un clone propre plutôt que deviner à partir d'un log partiel.
- Fais-lui montrer toute commande de push, de redéploiement ou de migration avant de l'exécuter. Pour en savoir plus sur le fait de laisser un agent travailler sur un serveur Coolify, vois [piloter un serveur Coolify avec un agent IA](/blogs/ai-agent-control-coolify-server).

Un prompt qui a bien marché pour moi :

```text
My Coolify deploy of <app> failed but builds locally. 1) Check whether the
failing commit is on origin/main and how many local commits are unpushed.
2) Clone that commit into a temp folder and build only the <base-dir> folder,
as Coolify does. 3) Report the first error and the file that causes it.
4) Check whether the build command runs migrations before the build.
Do not push, deploy or touch the database.
```

## Questions fréquentes

### Pourquoi mon déploiement Coolify échoue alors que npm run build marche en local ?

Coolify build un clone propre du commit poussé, en utilisant seulement le répertoire de base comme contexte de build. Ton portable build ton dossier de travail avec tous ses fichiers. Tout ce qui est hors du répertoire de base, non poussé ou défini uniquement dans ton `.env` local manque dans Coolify.

### Comment voir les logs de déploiement Coolify ?

Ouvre l'app, puis Deployments, puis le déploiement voulu. Avec l'API, liste les déploiements de l'app et récupère-en un par son ID avec un token autorisé à lire les déploiements. Cherche la première `error`, pas la dernière ligne.

### Que veut dire TS2307 dans un build Docker ?

TypeScript ne trouve pas un module au chemin que tu as importé. Dans les builds Docker, ça veut généralement dire que le fichier existe sur ta machine mais pas dans le contexte de build, souvent parce qu'il est dans un dossier voisin d'un monorepo.

### Redéployer le même commit répare-t-il un build raté ?

Non. Le build est reproductible, donc le même commit échoue de la même façon. Pousse un nouveau commit avec le correctif, ou change un réglage comme le répertoire de base ou une variable de build.

### Les migrations tournent-elles si le build Coolify échoue ?

Oui, si ta commande de build les lance avant l'étape qui échoue. Lance les migrations après un build réussi, ou garde-les additives, pour qu'un déploiement raté ne modifie pas le schéma sous la version en cours.

### Dois-je mettre le répertoire de base Coolify à la racine du repo pour un monorepo ?

Seulement si l'app a vraiment besoin d'autres dossiers au moment du build. Ça rend le contexte de build plus gros et plus lent. Un paquet partagé ou un import conditionnel dans le test est généralement plus propre.

## Prochaines étapes

Si tu débutes avec le déploiement sur Coolify, commence par [héberger une app Next.js sur un VPS avec Coolify](/blogs/host-nextjs-on-vps-with-coolify). Pour lancer des tâches planifiées sur le même serveur, vois [exécuter les tâches planifiées de Coolify sur l'hôte](/blogs/coolify-scheduled-tasks-on-host-nsenter). Si tes builds échouent faute d'espace disque, lis [nettoyer automatiquement le disque d'un serveur Linux](/blogs/linux-server-disk-cleanup-cron).
