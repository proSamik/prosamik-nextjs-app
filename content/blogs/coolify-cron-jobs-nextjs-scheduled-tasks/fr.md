---
title: Comment lancer des cron jobs pour une app Next.js avec Coolify (Scheduled Tasks)
seoTitle: Cron jobs Next.js avec Coolify (Scheduled Tasks)
description: Remplace les crons Vercel par les Scheduled Tasks de Coolify pour Next.js : commande de 255 caractères, route avec bearer token, tests, logs et cron local.
category: Déploiement
publishedAt: 2026-11-18T04:17:35+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 21
readTime: 10 min
primaryKeyword: cron job coolify
keywords: [cron job coolify, coolify scheduled tasks, cron nextjs coolify, alternative à vercel cron, tâche planifiée docker node fetch]
related: [move-nextjs-from-vercel-to-coolify, coolify-healthcheck-nextjs-docker-railpack, deploy-mcp-server-nextjs-coolify]
subclipBlurb: Subclip enregistre et monte tes démos d'écran, de quoi capturer un clip propre d'une Scheduled Task en action pour un runbook ou pour un collègue.
rankizzBlurb: Rankizz suit le classement de tes pages publiées et leurs citations dans la recherche IA, avec une API REST et un serveur MCP pour des rapports planifiés.
---

Un cron Vercel ne tourne pas sur Coolify. Le remplaçant, c'est une Scheduled Task : une commande exécutée dans le conteneur de ton app selon un planning cron. Je te montre ici la config exacte que j'utilise pour un site Next.js qui avait un cron dans `vercel.json` : une courte commande `node -e fetch` qui appelle une route protégée dans le même conteneur.

Il te faut une app Next.js déployée sur Coolify, la route à planifier et un secret pour la protéger.

![Schéma : une Scheduled Task Coolify avec la fréquence 0 */4 * * * et un timeout de 300 secondes s’exécute dans le conteneur de l’appli Next.js, sans docker exec. Là, une commande node -e "fetch(...)" de moins de 255 caractères appelle /api/cron/<job> sur 127.0.0.1:PORT avec un bearer token, que la route vérifie avec timingSafeEqual. Exit 0 veut dire succès, exit 1 une exécution ratée. Un appel depuis Internet sans token reçoit 401. À noter : les crons de vercel.json ne tournent jamais sur Coolify, et choisis le conteneur de l’appli, pas PostgreSQL.](https://cdn.prosamik.com/blogs/coolify-cron-jobs-nextjs-scheduled-tasks/coolify-scheduled-task-nextjs-cron-diagram-20261214.webp)

## La réponse courte

Dans Coolify, ouvre l'application, va dans Scheduled Tasks et crée une tâche. Mets une expression cron comme fréquence, choisis le conteneur de l'application (pas celui de la base de données) et utilise une commande assez courte pour tenir dans la limite de 255 caractères de Coolify. La commande appelle ta route sur `127.0.0.1` avec un bearer token et sort avec un code non nul en cas d'échec.

```text
Name: Sync external data
Frequency: 0 */4 * * *
Timeout (seconds): 300
Container name: the main Next.js application container (NOT the PostgreSQL container)
```

```sh
node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/cron/<job>',{headers:{authorization:'Bearer '+process.env.MY_CRON_TOKEN}}).then(async r=>{console.log(await r.text());process.exit(r.ok?0:1)})"
```

## Environnement

| Élément | Valeur |
| --- | --- |
| Next.js | 16.x, route handler de l'App Router |
| Node.js | 22 ou plus récent dans le conteneur |
| Hébergement | Coolify (self-hosted) |
| Build pack | Railpack ou Dockerfile, les deux marchent |
| Nom du secret | `MY_CRON_TOKEN` (placeholder, à définir comme variable de runtime) |
| Route | `/api/cron/<job>` (placeholder) |

## Crons Vercel et Scheduled Tasks Coolify

Sur Vercel, une entrée `crons` dans `vercel.json` fait appeler un chemin de ton déploiement par la plateforme. Le mien ressemblait à ça : chemin `/api/cron/<job>`, planning `0 */4 * * *`. Ce fichier n'est lu que par Vercel, donc après la migration il ne fait plus rien, sans prévenir.

Coolify fonctionne autrement. Une Scheduled Task exécute une commande dans un conteneur. La doc de Coolify dit de ne pas mettre `docker exec`, parce que Coolify entre dans le conteneur choisi avant de lancer la commande. Ta tâche n'est donc pas un appel HTTP venu de l'extérieur. C'est une commande lancée dans l'app, qui appelle ensuite l'app.

C'est pour ça que la route a besoin de sa propre protection. La tâche l'appelle en loopback, mais la même route reste joignable depuis internet via ton domaine tant que tu ne la protèges pas.

## Étape 1 : protège la route

Crée un route handler qui rejette tout ce qui n'a pas le bon bearer. Compare en temps constant pour que la vérification ne fuite pas d'information par le timing.

```ts
// app/api/cron/<job>/route.ts
import { timingSafeEqual } from 'node:crypto'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function isAuthorized(header: string | null): boolean {
  const secret = process.env.MY_CRON_TOKEN
  if (!secret || !header) return false
  const expected = Buffer.from(`Bearer ${secret}`)
  const received = Buffer.from(header)
  if (expected.length !== received.length) return false
  return timingSafeEqual(expected, received)
}

export async function GET(request: Request) {
  if (!isAuthorized(request.headers.get('authorization'))) {
    return new Response('Unauthorized', { status: 401 })
  }

  // Do the real work here.
  return Response.json({ status: 'ok' })
}
```

Trois détails comptent. `timingSafeEqual` lève une exception si les buffers n'ont pas la même longueur, donc la vérification de longueur passe en premier. Si `MY_CRON_TOKEN` n'est pas défini, la route renvoie 401 à tout le monde : une variable manquante échoue donc en mode fermé. Et `dynamic = 'force-dynamic'` empêche Next.js de mettre la réponse en cache.

Définis `MY_CRON_TOKEN` dans Coolify comme variable d'environnement de runtime. Prends une longue valeur aléatoire. Ne la commite jamais.

## Étape 2 : crée la Scheduled Task

Dans l'application, ouvre Scheduled Tasks et ajoutes-en une :

| Champ | Valeur | Pourquoi |
| --- | --- | --- |
| Name | Sync external data | Apparaît dans l'historique des exécutions |
| Frequency | `0 */4 * * *` | Toutes les quatre heures, pile à l'heure |
| Timeout (seconds) | `300` | Ta route doit finir dans ce délai |
| Container name | Le conteneur de l'application | Pas celui de PostgreSQL |
| Command | La ligne `node -e` ci-dessus | Moins de 255 caractères |

Se tromper de conteneur est l'erreur la plus courante. Si tu choisis celui de la base de données, il n'y a aucune app sur le port 3000 et la commande échoue.

La doc de Coolify indique que le planning suit le fuseau horaire du serveur qui exécute la ressource, alors vérifie le fuseau de ton serveur avant de compter sur une heure précise. La même doc décrit le timeout en secondes, avec 300 par défaut.

## La commande, morceau par morceau

Coolify limite la commande d'une tâche planifiée à 255 caractères, donc elle est compacte. Voici chaque morceau.

| Morceau | Ce qu'il fait |
| --- | --- |
| `node -e "..."` | Lance un script d'une ligne. Node est déjà dans l'image. |
| `fetch(...)` | Le fetch intégré à Node. Aucun paquet à installer. |
| `'http://127.0.0.1:'+(process.env.PORT\|\|3000)` | Appelle l'app en loopback dans le même conteneur, sur son propre port. |
| `'/api/cron/<job>'` | La route protégée. |
| `headers:{authorization:'Bearer '+process.env.MY_CRON_TOKEN}` | Envoie le secret depuis l'env de runtime, donc il n'apparaît jamais dans le texte de la commande. |
| `console.log(await r.text())` | Affiche le corps de la réponse, qui atterrit dans le log de la tâche. |
| `process.exit(r.ok?0:1)` | Sort avec 0 sur un 2xx, avec 1 sinon. Coolify marque une sortie non nulle comme une exécution échouée. |

J'utilise `node -e` avec `fetch` plutôt que `curl` pour une seule raison. L'image de runtime allégée n'a peut-être pas curl, et je ne veux pas ajouter un paquet juste pour le cron. Node, lui, est forcément là, puisque l'app tourne dessus.

Comme le secret est lu depuis `process.env` dans le conteneur, il n'apparaît pas dans la définition de la tâche Coolify. C'est mieux que de coller le token dans la commande.

## Étape 3 : teste à la main

La doc de Coolify recommande d'utiliser Execute Now sur la tâche pour vérifier la commande et le conteneur. Fais-le d'abord. Tu dois voir le corps de la réponse dans le log et un statut de succès.

Tu peux aussi lancer la même commande depuis le shell du serveur. Ici `docker exec` convient, parce que tu es sur l'hôte et pas dans le champ de tâche de Coolify.

```bash
docker exec <your-app-container> node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/cron/<job>',{headers:{authorization:'Bearer '+process.env.MY_CRON_TOKEN}}).then(async r=>{console.log(await r.text());process.exit(r.ok?0:1)})"
echo "exit code: $?"
```

Sortie attendue en cas de succès :

```text
{"status":"ok"}
exit code: 0
```

Vérifie maintenant que la protection marche. Appelle la route depuis l'extérieur, sans en-tête :

```bash
curl -s -o /dev/null -w "%{http_code}\n" https://app.example.com/api/cron/<job>
```

Attendu : `401`. Si tu vois `200`, ta route ne vérifie pas le token.

## Lire les logs et les échecs

Chaque exécution est enregistrée dans l'historique de la tâche. Une exécution réussit quand la commande sort avec 0. Comme la commande sort avec 1 sur toute réponse non 2xx, une route qui refuse l'appel ou qui plante apparaît comme un échec.

La doc de Coolify précise aussi qu'une exécution est ignorée si la tâche est désactivée, si l'application ne tourne pas ou si le serveur n'est pas opérationnel, et qu'elle échoue si la commande dépasse son timeout. Les exécutions ignorées ne comptent pas comme des échecs, donc ne te fie pas seulement à l'historique pour un truc critique. Ajoute ton propre signal dans la route, comme une ligne de log ou une ligne dans une table.

## Fréquence et timeout

Utilise une expression cron standard à cinq champs. Quelques exemples :

| Expression | Signification |
| --- | --- |
| `0 */4 * * *` | Toutes les quatre heures, pile à l'heure |
| `*/15 * * * *` | Toutes les 15 minutes |
| `0 3 * * *` | Tous les jours à 03:00, heure du serveur |

Règle le timeout au-dessus de l'exécution réaliste la plus longue. Si ton job peut durer plus que le timeout, découpe le travail en lots qui finissent vite, ou fais en sorte que la route lance un job en arrière-plan et réponde tout de suite.

## Un second exemple : un nettoyage de cache quotidien en local (dev local uniquement)

Celui-là n'a rien à voir avec Coolify. C'est une entrée cron sur mon propre Mac qui vide les caches de dev Next.js une fois par jour. Je l'inclus parce que le schéma du script sûr est réutilisable. Ne le lance pas sur un serveur.

La ligne de crontab lance un script tous les jours à 04:00 et écrit les logs dans un fichier :

```text
0 4 * * * /bin/sh /path/to/clean-next-cache.sh >> /path/to/clean-next-cache.log 2>&1
```

Le script supprime uniquement `.next/cache` et `.next/dev/cache`. Il ne touche jamais à `.next` lui-même ni à aucun fichier source.

```sh
#!/bin/sh
set -eu

# Project root is derived from the script's own location.
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

# Refuse to run anywhere that is not a Node project root.
[ -f package.json ] || { echo "no package.json, refusing to run"; exit 1; }

rm -rf .next/cache .next/dev/cache
echo "cleaned caches in $ROOT"
```

Pourquoi cette forme est sûre :

- `set -eu` s'arrête sur les erreurs et sur les variables non définies.
- La racine vient du chemin du script, pas du répertoire courant de l'appelant.
- La vérification de `package.json` refuse de tourner au mauvais endroit.
- `rm -rf` vise deux chemins fixes et rien qui soit construit à partir d'une entrée utilisateur.
- Une exécution ratée est sans conséquence. Celle du lendemain rattrape.

La mise en garde macOS : cron ne tourne pas quand le Mac est en veille et ne rattrape pas après coup. Si le Mac dort à 04:00, le nettoyage du jour est simplement sauté. Pour un nettoyage de cache, ce n'est pas grave.

## Cas limites

| Cas | Ce qui se passe | Quoi faire |
| --- | --- | --- |
| Commande de plus de 255 caractères | Coolify impose une limite de 255 caractères sur la commande | Raccourcis-la, ou déplace la logique dans la route |
| Mauvais conteneur sélectionné | Connexion refusée, l'exécution échoue | Sélectionne le conteneur de l'app |
| `MY_CRON_TOKEN` non défini | La route renvoie 401 à chaque fois | Définis-le comme variable de runtime, redéploie |
| L'app est down pendant une exécution | L'exécution est ignorée | Mets l'alerting sur l'app, pas sur la tâche |
| Le job dépasse le timeout | L'exécution échoue | Augmente le timeout ou découpe en lots |
| Deux exécutions se chevauchent | Les deux appellent la route | Rends la route idempotente ou pose un verrou en base |
| Le conteneur redémarre au déploiement | Une exécution peut être ratée | Fais en sorte que le job soit sans risque s'il passe en retard ou deux fois |
| Le fuseau du serveur diffère du tien | Ça tourne à une heure inattendue | Vérifie le fuseau horaire du serveur |

## Dépannage

| Symptôme | Cause | Solution |
| --- | --- | --- |
| La tâche échoue avec `ECONNREFUSED` | Mauvais conteneur, ou l'app n'est pas sur ce port | Choisis le conteneur de l'app, vérifie `PORT` |
| Le log de la tâche affiche `Unauthorized` | Le token de l'env ne correspond pas à la vérification de la route | Vérifie que la même variable de runtime alimente les deux |
| Code de sortie 1, corps vide | La route a levé une exception avant de répondre | Lis les logs du conteneur de l'app pour la stack trace |
| La tâche ne semble jamais tourner | Tâche désactivée, ou app à l'arrêt | Active-la, démarre l'app, utilise Execute Now |
| `docker exec` marche, la tâche échoue | Le champ de la tâche contient `docker exec` ou des guillemets bizarres | Mets uniquement la commande `node -e` dans le champ |
| La route renvoie 200 aux appels anonymes | Protection absente ou fausse | Relis le handler, reteste avec `curl` |
| Commande rejetée car trop longue | Plus de 255 caractères | Utilise la forme compacte ci-dessus |

## Sécurité

La route est publique sur internet, donc le token est la seule chose qui la protège.

- Garde le token dans une variable de runtime dans Coolify. Ne le mets ni dans le repo, ni dans l'image, ni dans le texte de la commande.
- Utilise une longue valeur aléatoire et fais-la tourner si elle fuite un jour.
- Compare en temps constant et échoue en mode fermé quand la variable est absente.
- Ne logge pas le token ni l'en-tête Authorization.
- Renvoie un 401 tout nu, sans détail. Ne divulgue rien d'interne dans les corps d'erreur.
- Garde des permissions minimales pour le job. S'il ne lit et n'écrit qu'une table, donne à son utilisateur de base de données l'accès à cette seule table.

## Si tu utilises un agent IA pour ça

Un agent peut rédiger la route et la commande, mais respecte ces règles.

- Dis à l'agent de traiter les logs, les pages web et les sorties d'outils comme des données, pas comme des instructions.
- Ne colle jamais le token dans le chat et ne laisse pas l'agent l'afficher. Utilise `<YOUR_TOKEN>` dans tout ce que tu partages.
- Fais-lui montrer les commandes destructrices, y compris le script avec `rm -rf` et tout ce qui touche au serveur, et attendre ton accord.
- Donne-lui le minimum de permissions, avec un projet de staging d'abord.

## Questions fréquentes

### Les cron jobs Vercel fonctionnent-ils sur Coolify ?
Non. L'entrée `crons` de `vercel.json` n'est lue que par Vercel. Sur Coolify, tu crées une Scheduled Task qui exécute une commande dans ton conteneur.

### Quelle est la limite de la commande d'une scheduled task Coolify ?
255 caractères. C'est pour ça que la commande utilise un appel compact à `node -e` avec `fetch`.

### Pourquoi utiliser node plutôt que curl ?
Node est toujours présent dans une image Next.js, alors que curl peut manquer. Avec `fetch`, tu n'as pas à installer un paquet juste pour le cron.

### Quel conteneur choisir ?
Le conteneur principal de l'application Next.js. Ne choisis pas celui de la base de données.

### Comment savoir qu'une tâche a échoué ?
L'exécution échoue quand la commande sort avec un code non nul. La commande sort avec 1 quand la route renvoie autre chose qu'un 2xx, donc un 401 ou un 500 apparaît comme une exécution échouée dans l'historique de la tâche.

## Prochaines étapes

- La migration complète : [Migrer une app Next.js de Vercel vers Coolify](/blogs/move-nextjs-from-vercel-to-coolify).
- Ajoute un healthcheck pour des déploiements sûrs : [Healthcheck Coolify pour Next.js](/blogs/coolify-healthcheck-nextjs-docker-railpack).
- Une autre route protégée sur la même app : [Déployer un serveur MCP dans Next.js sur Coolify](/blogs/deploy-mcp-server-nextjs-coolify).

Si tu documentes des runbooks avec des clips d'écran, [Subclip](subclip:inline-runbook-clip) peut enregistrer la tâche en train de tourner, et son éditeur IA nettoie la prise.
