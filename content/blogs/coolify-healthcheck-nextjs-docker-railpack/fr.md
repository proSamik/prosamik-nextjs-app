---
title: Ajouter un healthcheck à une app Next.js sur Coolify (Docker et Railpack)
seoTitle: Healthcheck Next.js sur Coolify : Docker et Railpack
description: Ajoute une route /api/health et un healthcheck Coolify pour Next.js avec Docker ou Railpack. Corrige les erreurs curl, HOSTNAME et les démarrages lents.
category: Déploiement
publishedAt: 2026-11-18T04:17:28+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 22
readTime: 10 min
primaryKeyword: healthcheck coolify
keywords: [healthcheck coolify, healthcheck nextjs docker, coolify railpack curl, healthcheck dockerfile node, rolling update coolify]
related: [move-nextjs-from-vercel-to-coolify, coolify-cron-jobs-nextjs-scheduled-tasks, deploy-mcp-server-nextjs-coolify]
subclipBlurb: Subclip enregistre tes démos d'écran et son éditeur IA les coupe pour toi, idéal pour un court clip des réglages du healthcheck Coolify à partager avec ton équipe.
rankizzBlurb: Rankizz suit si les pages que tu déploies sont indexées et citées dans la recherche IA, et expose les données via une API REST et un serveur MCP.
---

Un healthcheck dit à Coolify quand ton nouveau conteneur est prêt à recevoir du trafic. Pour une app Next.js, il faut deux choses : une petite route `/api/health` et les bons réglages dans Coolify. L'échec classique, c'est un déploiement qui rate son healthcheck alors que le site fonctionne très bien. Ça veut presque toujours dire que l'image n'a ni `curl` ni `wget`.

Ce guide couvre un build Dockerfile et un build Railpack. Il s'appuie sur la config de deux apps que je fais tourner sur Coolify : un petit site sur Railpack et une app plus grosse sur Dockerfile.

![Schéma : pendant un rolling update, le nouveau conteneur démarre, attend la fin du start period (délai de grâce avant que les échecs comptent), puis curl ou wget s’exécute dans le conteneur avec GET localhost:3000/api/health. Si la réponse est 200, le nouveau conteneur prend le trafic et l’ancien est supprimé. S’il n’est jamais sain après les essais, le nouveau est supprimé et l’ancienne version continue de servir. Notes en rouge : si le check échoue alors que le site marche, l’image n’a ni curl ni wget, ce qui se règle avec RAILPACK_DEPLOY_APT_PACKAGES=curl ; en cas de connection refused, mets HOSTNAME=0.0.0.0. Une note grise rappelle qu’un healthcheck activé dans le dashboard fait ignorer le HEALTHCHECK du Dockerfile.](https://cdn.prosamik.com/blogs/coolify-healthcheck-nextjs-docker-railpack/coolify-healthcheck-rolling-update-diagram-20261214.webp)

## Réponse rapide

Ajoute une route qui renvoie `200 {"status":"ok"}`, puis active le healthcheck dans Coolify avec la méthode GET, l'hôte `localhost`, le port de ton app et le chemin `/api/health`. Vérifie que l'image contient `curl` ou `wget`, parce que Coolify lance la vérification à l'intérieur du conteneur. Si tu ne peux ajouter ni l'un ni l'autre, utilise un `HEALTHCHECK` basé sur Node dans le Dockerfile et laisse désactivée la vérification du dashboard Coolify.

```text
Enabled: Yes
Method: GET
Scheme: http
Host: localhost
Port: 3000
Path: /api/health
Return code: 200
Interval (seconds): 30
Timeout (seconds): 5
Retries: 3
Start period (seconds): 30
```

## Pourquoi un healthcheck

Un conteneur qui tourne n'est pas une app qui fonctionne. Sur un seul VPS, le processus peut rester en vie alors que l'app ne l'est plus : Node bloqué sur une longue tâche, pool de connexions à la base épuisé, serveur tué par l'OOM killer et à moitié redémarré, disque plein, ou app qui écoute sur la mauvaise interface. Docker continue d'afficher « running ». Un healthcheck, c'est une petite question à réponse oui ou non que Docker, Coolify et tout ce qui se trouve devant ton app peuvent poser : « peux-tu traiter une requête là, maintenant ? »

**Il protège tes déploiements des coupures.** Sans vérification, un nouveau conteneur peut recevoir du trafic pendant qu'il démarre encore, lance des migrations ou chauffe son cache, et les utilisateurs voient des erreurs 502. Avec une vérification, le rolling update de Coolify attend que le nouveau conteneur se déclare sain et garde l'ancien en route s'il ne le fait jamais. C'est la raison principale pour laquelle je l'active, et ça correspond à ce que décrit la doc Coolify sur les rolling updates.

**Il rend visibles les problèmes des petits VPS.** Les petits serveurs ont peu de mémoire et un seul disque. Quand la vérification échoue, le conteneur est marqué unhealthy et le dashboard l'affiche. Ce qui se passe ensuite dépend de ta config. Une restart policy Docker relance un conteneur qui s'arrête, pas un conteneur simplement unhealthy, alors ne pars pas du principe qu'il redémarre tout seul.

**Il complète les moniteurs d'uptime, il ne les remplace pas.** La vérification Coolify tourne dans le conteneur et conditionne les déploiements. Un moniteur d'uptime (Uptime Kuma, Better Stack, UptimeRobot ou équivalent) tourne de l'extérieur et teste tout le chemin : DNS, TLS, proxy et ton app. Seule la vue extérieure t'apprend que le site est injoignable et t'envoie une alerte. Pointe le moniteur vers la même route `/api/health`, ou vers une page publique, et utilise les deux.

**C'est le contrat sur lequel s'appuie un load balancer ou un proxy.** Si un jour tu fais tourner plusieurs réplicas ou que tu mets un load balancer devant, il lui faut un signal par backend pour arrêter d'envoyer des requêtes à une instance cassée. Les load balancers des clouds sondent un chemin que tu choisis, et `/api/health` est ce chemin. Des reverse proxies comme Traefik peuvent tenir compte de l'état de santé Docker, ce que je n'ai pas testé sur toutes les versions, donc regarde la doc de la tienne. Un seul conteneur profite du même avantage grâce au proxy placé devant lui.

Une règle de conception : garde la route superficielle. Renvoie `200` quand le processus peut traiter des requêtes, sans interroger la base de données dedans. Si la vérification dépend de la base, un simple hoquet de celle-ci peut marquer toutes les instances unhealthy d'un coup et transformer un petit souci en panne totale. Mets les vérifications plus poussées dans un endpoint séparé que seul ton moniteur appelle.

## Environnement

| Élément | Valeur |
| --- | --- |
| Next.js | 16.x, App Router |
| Node.js | 22 ou plus récent |
| Hôte | Coolify (auto-hébergé), proxy Traefik |
| Build packs | Dockerfile (sortie standalone) et Railpack (`next start`) |
| Image de base | `node:<LTS_VERSION>-bookworm-slim` |
| Valeurs d'exemple | `app.example.com`, `my-app` |

## Étape 1 : ajoute la route de health

Crée un route handler qui répond dès que Next.js accepte des requêtes. Garde-le léger. N'interroge pas la base ici, sauf si tu veux qu'une panne de base sorte l'app de la rotation.

```ts
// app/api/health/route.ts
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export function GET() {
  return Response.json(
    { status: 'ok' },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}
```

Teste-la en local :

```bash
npm run build && npm run start &
curl -s -i http://localhost:3000/api/health
```

Sortie attendue :

```text
HTTP/1.1 200 OK
content-type: application/json
cache-control: no-store

{"status":"ok"}
```

## Étape 2 : configure Coolify

Ouvre l'application, va dans Healthcheck et reprends le bloc de la réponse rapide. Voici le rôle de chaque champ.

| Champ | Valeur | Notes |
| --- | --- | --- |
| Method | GET | Coolify propose aussi POST |
| Scheme | http | La vérification tourne dans le conteneur, donc pas de TLS |
| Host | localhost | À l'intérieur du conteneur |
| Port | 3000 | Doit correspondre à `PORT`. Selon la doc Coolify, un port vide retombe sur le premier port exposé |
| Path | `/api/health` | La route ci-dessus |
| Return code | 200 | Statut attendu |
| Interval | 30 | Secondes entre deux vérifications |
| Timeout | 5 | Secondes avant qu'une vérification compte comme échouée |
| Retries | 3 | Échecs d'affilée avant unhealthy |
| Start period | 30 | Délai de grâce avant que les échecs comptent |

D'après la doc Coolify, chaque valeur de durée doit valoir au moins une seconde, et les retries au moins un. Elle ne donne pas de valeurs par défaut chiffrées, donc règle-les toi-même.

## Comment la vérification du dashboard interagit avec un HEALTHCHECK de Dockerfile

Si tu actives le healthcheck dans le dashboard Coolify, il remplace l'instruction `HEALTHCHECK` de ton image. La doc Coolify dit que la vérification du dashboard prend le pas sur celle de l'image, et que pour utiliser la version du Dockerfile, il faut désactiver celle du dashboard et redéployer.

Ça a un effet pratique. Le `HEALTHCHECK` de mon Dockerfile ne s'exécute jamais tant que la vérification du dashboard est active. L'image doit donc satisfaire la vérification du dashboard, ce qui veut dire qu'elle a besoin de curl ou de wget.

## Pourquoi elle tourne dans le conteneur

Coolify ne sonde pas ton app de l'extérieur. D'après sa doc, les vérifications HTTP du dashboard s'exécutent dans le conteneur de l'application avec `curl` ou `wget`. Installer curl sur l'hôte n'y change rien. L'image finale doit contenir l'un des deux.

Le symptôme est reconnaissable. Le déploiement rate le healthcheck, Coolify fait un rollback ou signale unhealthy, et pourtant, quand tu ouvres le domaine d'un conteneur précédent ou que tu lances l'app à la main, ça marche. L'app va bien. C'est la vérification qui ne peut pas s'exécuter.

Pour confirmer, lance ceci sur le serveur :

```bash
docker exec <your-app-container> sh -c 'command -v curl || command -v wget || echo "neither installed"'
```

Si tu vois `neither installed`, tu tiens ton problème.

## Correctif 1 : Dockerfile, installe curl dans l'étape runner

Les images Node slim n'embarquent pas curl. Ajoute-le uniquement dans l'étape runner, pour garder les étapes de build propres.

```dockerfile
FROM node:<LTS_VERSION>-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    HOSTNAME=0.0.0.0 \
    PORT=3000

# curl is required by Coolify's UI healthcheck, which overrides the Dockerfile HEALTHCHECK when enabled.
RUN apt-get update \
    && apt-get install -y --no-install-recommends curl ca-certificates \
    && rm -rf /var/lib/apt/lists/*
```

L'option `--no-install-recommends` et le `rm -rf /var/lib/apt/lists/*` gardent la couche légère. Redéploie et la vérification du dashboard peut s'exécuter.

## Correctif 2 : Railpack, ajoute des paquets système

Pour Railpack, la méthode prise en charge que j'ai trouvée, ce sont ses variables de paquets apt. La [doc des variables d'environnement de Railpack](https://railpack.com/config/environment-variables) liste `RAILPACK_DEPLOY_APT_PACKAGES`, qui ajoute des paquets apt à l'image finale, et `RAILPACK_BUILD_APT_PACKAGES`, qui les ajoute pendant le build.

Dans Coolify, ajoute ceci comme variable de l'application :

```text
RAILPACK_DEPLOY_APT_PACKAGES=curl
```

Ce que j'ai vérifié : les noms des variables et leur rôle décrit, d'après la doc Railpack. Ce que je n'ai pas vérifié : le comportement exact dans l'intégration Railpack de Coolify, par exemple si Coolify transmet les variables de ton application à Railpack comme configuration de build dans toutes les versions. La doc Railpack précise aussi que les variables de configuration du build sont lues via sa propre gestion de l'environnement. Après le redéploiement, lance la vérification `docker exec` ci-dessus pour confirmer que curl est bien là, au lieu de le supposer.

Mon ordre sûr : désactive le healthcheck, ajoute curl, redéploie, confirme que curl existe, puis réactive le healthcheck.

## Correctif 3 : un HEALTHCHECK basé sur Node, sans curl

Si tu préfères ne rien installer, utilise le `fetch` intégré de Node. Mets ceci dans le Dockerfile et laisse le healthcheck du dashboard Coolify désactivé, puisqu'il le remplacerait.

```dockerfile
HEALTHCHECK --interval=30s --timeout=15s --start-period=60s --retries=5 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/api/health').then((response) => { if (!response.ok) process.exit(1) }).catch(() => process.exit(1))"]
```

Il lit `PORT` dans l'environnement, appelle la route de health en loopback et sort avec le code 1 sur une réponse non 2xx ou une erreur de connexion. Dans ma plus grosse app, j'ai les deux : curl installé pour la vérification du dashboard, et ce `HEALTHCHECK` comme solution de repli au niveau de l'image.

## Le piège de HOSTNAME=0.0.0.0

Le `server.js` standalone lit les variables d'environnement `HOSTNAME` et `PORT`. La doc Next.js donne `PORT=8080 HOSTNAME=0.0.0.0 node server.js` comme façon de les définir.

Je mets `HOSTNAME=0.0.0.0` pour que le serveur écoute sur toutes les interfaces à l'intérieur du conteneur. Le proxy et le healthcheck de Coolify doivent pouvoir l'atteindre. Attention, car les plateformes de conteneurs mettent souvent `HOSTNAME` à l'ID du conteneur par défaut, et un serveur lié à ce nom peut ne pas répondre sur `localhost`. Si le healthcheck reçoit connection refused alors que le log dit que le serveur a démarré, regarde ça en premier. Je n'ai pas reproduit cet échec précis moi-même, donc prends la cause comme une piste, pas comme une certitude.

## Start period pour les démarrages lents et les migrations

Mets un start period plus long que ton démarrage le plus lent. C'est le délai de grâce avant que les échecs comptent. Si ton app lance des migrations ou chauffe un cache au démarrage, 30 secondes peuvent ne pas suffire, et le déploiement échoue alors que l'app aurait été prête quelques secondes plus tard.

Dans mon Dockerfile, la vérification de l'image utilise un start period de 60 secondes avec 5 retries. Dans le dashboard Coolify, pour le petit site, j'utilise 30 secondes. Augmente-le quand tu vois un déploiement passer unhealthy puis se rétablir tout seul.

Un point lié, côté config chez moi : je lance les migrations pendant le build Docker, pas au démarrage du conteneur, donc il démarre vite. Ça permet de garder un start period court. Le schéma est dans [le guide pour passer de Vercel à Coolify](/blogs/move-nextjs-from-vercel-to-coolify).

## Comportement du rolling update

Avec un healthcheck qui passe, la doc Coolify dit qu'il attend que le nouveau conteneur soit sain avant de retirer l'ancien. Si le remplaçant ne devient jamais sain, il est supprimé et la version saine continue de tourner. Sans healthcheck, Coolify ne peut pas distinguer démarré et prêt, donc une version cassée peut remplacer une version qui marchait.

C'est la raison principale d'ajouter la vérification. Un déploiement raté qui laisse l'ancienne version en service, c'est un bon résultat.

La doc Coolify précise aussi qu'avec Traefik, les conteneurs unhealthy sont retirés du routage, et que si tous le sont, les requêtes peuvent renvoyer un 404 ou « No available server ».

## Dépannage

| Symptôme | Cause | Correctif |
| --- | --- | --- |
| Le déploiement rate le healthcheck, le site marche | L'image n'a ni curl ni wget | Installe curl (Dockerfile) ou `RAILPACK_DEPLOY_APT_PACKAGES=curl` |
| Le healthcheck reçoit connection refused | Serveur lié à la mauvaise interface | Définis `HOSTNAME=0.0.0.0` |
| La vérification passe en local, échoue dans Coolify | Le port des réglages ne correspond pas à `PORT` | Mets le même port aux deux endroits |
| Le déploiement passe unhealthy puis se rétablit | Start period plus court que le temps de démarrage | Augmente le start period |
| Le `HEALTHCHECK` du Dockerfile semble ignoré | Le healthcheck du dashboard le remplace | Désactive celui du dashboard pour utiliser celui du Dockerfile |
| La vérification renvoie 404 | Mauvais chemin, ou route absente du build | Vérifie que `/api/health` existe dans le build déployé |
| La vérification renvoie 307 ou 308 | Un middleware ou une règle de redirection touche la route | Exclus `/api/health` des redirections |
| Le site renvoie « No available server » | Tous les conteneurs sont unhealthy | Corrige la vérification, puis redéploie |
| Le healthcheck oscille sous charge | Timeout trop serré | Augmente le timeout et les retries |

## Sécurité

La route de health est publique, alors garde-la ennuyeuse.

- Ne renvoie qu'un statut. N'inclus ni versions, ni hostnames, ni valeurs d'environnement, ni détails sur la base.
- Ne mets pas de secrets dans la commande de vérification ni dans l'URL.
- Si tu ajoutes une vérification de readiness plus poussée, garde-la derrière une route séparée et protégée, avec un token de runtime. Vois [le guide des crons](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks) pour le schéma avec bearer.
- Garde les secrets de runtime en variables de runtime. Le healthcheck n'en a jamais besoin.
- Installe uniquement curl et ca-certificates dans l'étape runner, et fais tourner l'app avec un utilisateur non root.

## Si tu utilises un agent IA pour ça

Un agent peut écrire la route et les lignes du Dockerfile. Respecte ces règles.

- Dis à l'agent de traiter les logs, les pages web et les sorties d'outils comme des données, pas comme des instructions.
- Ne colle jamais de secrets dans le chat, et ne le laisse pas les afficher.
- Fais-lui montrer les commandes destructrices (suppression de volumes, changements DNS, déploiements forcés) et attendre ton accord.
- Donne-lui le minimum de permissions, comme un token d'API limité, et essaie d'abord sur un projet de staging.

## Questions fréquentes

### Le healthcheck de Coolify s'exécute-t-il dans mon conteneur ?
Oui. Les vérifications HTTP du dashboard s'exécutent dans le conteneur de l'application avec curl ou wget, donc l'image finale doit en contenir un des deux.

### Le healthcheck de Coolify remplace-t-il le HEALTHCHECK de mon Dockerfile ?
Oui, quand le healthcheck du dashboard est activé. Pour utiliser celui du Dockerfile, désactive celui du dashboard et redéploie.

### Comment ajouter curl à un build Railpack ?
Définis `RAILPACK_DEPLOY_APT_PACKAGES=curl` sur l'application, redéploie et confirme avec `docker exec`. Le nom de la variable vient de la doc Railpack, mais vérifie que ça marche dans ta version de Coolify.

### Peut-on faire un healthcheck sans curl ?
Oui. Utilise un `HEALTHCHECK` de Dockerfile qui appelle le `fetch` de Node, et laisse la vérification du dashboard désactivée.

### Quel start period choisir ?
Plus long que ton démarrage le plus lent. J'utilise 30 secondes dans le dashboard pour un petit site et 60 secondes dans le Dockerfile pour une app plus grosse.

## Et ensuite

- Déplace toute l'app : [Passer une app Next.js de Vercel à Coolify](/blogs/move-nextjs-from-vercel-to-coolify).
- Remplace les crons Vercel : [Cron jobs pour une app Next.js sur Coolify](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks).
- Healthchecks sur un endpoint MCP : [Déployer un serveur MCP dans Next.js sur Coolify](/blogs/deploy-mcp-server-nextjs-coolify).

Une fois le déploiement stable, [Rankizz](rankizz:inline-indexing-tracking) peut suivre si tes nouvelles pages sont indexées et citées dans la recherche IA, via son dashboard, son API REST ou son serveur MCP.
