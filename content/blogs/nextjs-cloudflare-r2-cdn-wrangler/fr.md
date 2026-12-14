---
title: Comment servir les images et assets de Next.js depuis Cloudflare R2 sur ton propre domaine avec Wrangler
seoTitle: Servir des images Next.js depuis Cloudflare R2 (Wrangler)
description: Mets un bucket Cloudflare R2 sur ton domaine, envoie des fichiers versionnés avec wrangler, charge-les avec next/image et sers _next/static depuis le CDN.
category: Déploiement
publishedAt: 2026-11-18T04:16:55+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 23
readTime: 12 min
primaryKeyword: cloudflare r2 domaine personnalisé nextjs
keywords: [cloudflare r2 nextjs, wrangler r2 object put, next.config remotePatterns, nextjs assetPrefix cdn, domaine personnalisé r2, cors r2]
related: [move-nextjs-from-vercel-to-coolify, coolify-healthcheck-nextjs-docker-railpack, deploy-mcp-server-nextjs-coolify]
subclipBlurb: Subclip enregistre et monte des démos produit, pratique quand tu veux un court clip d'un déploiement ou d'une vérification du CDN à montrer à ton équipe.
rankizzBlurb: Rankizz suit le classement de tes guides et leurs citations dans la recherche IA, pour savoir si un article technique comme celui-ci est bien repris.
---

Tu peux servir les images et les assets statiques de Next.js depuis un bucket Cloudflare R2 sur ton propre domaine, par exemple `cdn.example.com`, avec un bucket public, un domaine personnalisé, `images.remotePatterns` dans `next.config` et `wrangler` pour les envois. Je m'en sers sur deux apps Next.js hébergées sur Coolify. La première est un petit site qui n'a besoin que des images sur le CDN. La seconde sert aussi ses fichiers `_next/static` depuis R2.

Cet article couvre les deux niveaux. Le niveau un, c'est la config simple dont la plupart des apps ont besoin. Le niveau deux, c'est le pattern `assetPrefix`, qui demande plus de travail et a des angles plus coupants. Il te faut un compte Cloudflare avec le DNS du domaine chez Cloudflare, Node.js et une app Next.js existante.

![Schéma : niveau un, les images : wrangler r2 object put --remote envoie un nom versionné avec un en-tête de cache immutable dans le bucket R2 my-bucket, servi sur le domaine perso cdn.example.com, que next/image autorise dans remotePatterns. Sans --remote, le fichier part dans le simulateur local et l’URL publique renvoie 404. Niveau deux, _next/static avec assetPrefix : le build Docker écrit un manifeste avec chemin, SHA-256 et MIME, envoie vers releases/<release>/_next/static, vérifie octets, MIME, CORS et un cache HIT, puis livre l’image avec assetPrefix sur le préfixe de la release. Si la vérification échoue, le déploiement échoue et l’ancienne version continue de servir. Les anciennes releases ne sont jamais supprimées, donc un rollback revient à redéployer.](https://cdn.prosamik.com/blogs/nextjs-cloudflare-r2-cdn-wrangler/nextjs-cloudflare-r2-cdn-asset-prefix-diagram-20261214.webp)

## Réponse rapide

1. Crée un bucket et rattache-lui un domaine personnalisé.
2. Envoie les fichiers avec `wrangler r2 object put ... --remote`, avec un nom de fichier versionné et un header de cache immutable.
3. Autorise l'hôte du CDN dans `images.remotePatterns`.
4. Vérifie l'URL publique avec `curl`.

```bash
npx wrangler login
npx wrangler r2 bucket create my-bucket
npx wrangler r2 bucket domain add my-bucket --domain cdn.example.com --zone-id <ZONE_ID> --min-tls 1.2
npx wrangler r2 object put my-bucket/portfolio/hero/hero-20261118a.webp \
  --remote --file ./hero.webp \
  --content-type image/webp \
  --cache-control "public, max-age=31536000, immutable"
curl -s -o /dev/null -w "%{http_code} %{content_type} %{size_download}B\n" \
  https://cdn.example.com/portfolio/hero/hero-20261118a.webp
```

L'erreur la plus courante, c'est d'oublier `--remote`. J'en parle à l'étape 3.

## Environnement

| Élément | Valeur |
| --- | --- |
| Next.js | 16 (App Router) |
| Node.js | 22 ou plus récent |
| Wrangler | v4, lancé avec `npx` |
| Stockage | Cloudflare R2, bucket public sur un domaine personnalisé |
| Hébergement | Coolify (Railpack ou Dockerfile) |
| Placeholders | `my-bucket`, `cdn.example.com`, `app.example.com`, `<ZONE_ID>` |

## Niveau un : un bucket public et un domaine personnalisé

### 1. Connecte-toi et crée le bucket

Wrangler se connecte en OAuth dans le navigateur, donc aucun token d'API n'a besoin de traîner sur ton portable pour ça.

```bash
npx wrangler login
npx wrangler whoami
npx wrangler r2 bucket create my-bucket
npx wrangler r2 bucket list
```

`whoami` doit afficher ton compte. `bucket list` doit afficher `my-bucket`. Si la liste est vide, tu es connecté au mauvais compte.

### 2. Rattache un domaine personnalisé

Le domaine doit être une zone du même compte Cloudflare que le bucket. La doc de Cloudflare indique le chemin dans le dashboard (bucket, Settings, Custom Domains, Add) et la CLI fait le même travail :

```bash
npx wrangler r2 bucket domain add my-bucket \
  --domain cdn.example.com \
  --zone-id <ZONE_ID> \
  --min-tls 1.2
```

`--domain` et `--zone-id` sont obligatoires. D'après la référence de wrangler, `--min-tls` vaut 1.0 par défaut si tu l'omets, donc je mets 1.2 explicitement. Attends que le statut du domaine passe à Active dans le dashboard. S'il reste bloqué sur Initializing, le dashboard propose une action Retry connection.

Utilise un domaine personnalisé, pas l'URL `r2.dev`. Cloudflare indique que `r2.dev` est limité en débit et prévu pour le développement, et que les règles WAF, le cache et les contrôles d'accès ne fonctionnent que sur un domaine personnalisé.

### 3. Envoie avec `--remote`

```bash
npx wrangler r2 object put my-bucket/portfolio/hero/hero-20261118a.webp \
  --remote \
  --file ./hero.webp \
  --content-type image/webp \
  --cache-control "public, max-age=31536000, immutable"
```

`--remote` compte. D'après mon expérience avec wrangler v4, sans lui, l'envoi part dans le simulateur local. La commande a l'air d'avoir marché, puis l'URL publique renvoie 404 parce que rien n'a atteint le vrai bucket. La référence de wrangler documente `--local` et `--remote` mais n'indique pas de valeur par défaut. Passe donc toujours `--remote` et reconnais ce 404 comme le symptôme.

Deux habitudes gardent les caches propres :

- Mets une version dans le nom du fichier, comme `-20261118a`.
- Envoie un `Cache-Control` immutable d'un an.

Pour changer une image, envoie un nouveau nom et incrémente la version dans le code. N'écrase jamais un fichier que les navigateurs et Cloudflare peuvent déjà garder en cache pendant un an.

### 4. Vérifie avec curl

```bash
curl -s -o /dev/null -w "%{http_code} %{content_type} %{size_download}B\n" \
  https://cdn.example.com/portfolio/hero/hero-20261118a.webp
```

Voilà à quoi doit ressembler la sortie :

```text
200 image/webp <size>B
```

Si tu vois `404`, l'envoi est parti dans le simulateur ou la clé est différente. Si le type est `application/octet-stream`, tu as oublié `--content-type`.

Les domaines personnalisés peuvent utiliser le cache de Cloudflare, mais Cloudflare précise que par défaut seuls certains types de fichiers sont mis en cache. Pour voir ce qui se passe pour les tiens, lance `curl -sI` deux fois et lis le header `cf-cache-status`.

### 5. CORS pour les requêtes depuis le navigateur

Les balises `<img>` simples n'ont pas besoin de CORS. Les polices, `fetch()` et tout ce qui se charge avec `crossorigin` en ont besoin. Pour des fichiers statiques publics et sans credentials, une règle anonyme en lecture seule suffit.

```json
{
  "rules": [
    {
      "allowed": {
        "origins": ["https://app.example.com"],
        "methods": ["GET", "HEAD"]
      }
    }
  ]
}
```

```bash
npx wrangler r2 bucket cors set my-bucket --file cors.json
```

Garde ça séparé du CORS de l'API de ton app. La règle du bucket contrôle seulement qui peut lire les fichiers publics. Pour des envois directs depuis le navigateur, tu utiliserais des URL présignées et une règle qui autorise aussi `PUT`, mais ne la mélange pas à la règle de lecture publique sans y réfléchir.

### 6. Dis à Next.js quel est l'hôte

`next/image` refuse les hôtes distants que tu n'as pas listés.

```ts
// next.config.ts
import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'cdn.example.com', pathname: '/portfolio/**' },
    ],
  },
}

export default nextConfig
```

Construis ensuite les URL avec un petit helper, pour que la version vive à un seul endroit.

```ts
// lib/cdn.ts
export const cdnAsset = (path: string) =>
  `https://cdn.example.com/portfolio/${path}`

// usage: <Image src={cdnAsset('hero/hero-20261118a.webp')} width={1200} height={630} alt="..." />
```

Si tu lis l'hôte depuis une variable d'environnement (`MY_CDN_URL`), rappelle-toi que tout ce dont le navigateur a besoin doit être disponible au build. Regarde mes [notes de migration de Vercel vers Coolify](/blogs/move-nextjs-from-vercel-to-coolify) pour voir comment Coolify sépare les variables de build et de runtime.

Voilà toute la config simple. La plupart des apps peuvent s'arrêter ici.

## Niveau deux : servir `_next/static` depuis le CDN

Ne le fais que si tu as une raison, par exemple retirer le trafic statique de ton serveur d'app. Next.js le gère avec `assetPrefix`. La doc dit que Next.js utilise alors le préfixe pour le JS et le CSS qu'il charge depuis `/_next/`, et que tu héberges le contenu de `.next/static/` sur le CDN sous `_next/static/`. Elle dit aussi de ne pas envoyer le reste de `.next`.

Je fais tourner ça sur la plus grosse de mes deux apps. Voici les règles auxquelles je suis arrivé.

### Chemins préfixés par release

Au lieu de mettre les fichiers dans `_next/static/...`, j'envoie chaque build sous son propre préfixe :

```text
releases/<release>/_next/static/chunks/<hash>.js
```

et je mets `assetPrefix` à `https://cdn.example.com/releases/<release>`. Chaque fichier part avec son type MIME et le header de cache immutable. Les envois ne suppriment jamais les anciennes releases.

Ça te donne le rollback presque gratuitement. Pour revenir en arrière, redéploie l'image précédente. Son HTML pointe vers son propre préfixe de release, et ces fichiers sont toujours là.

### Un manifeste avec SHA-256

Au build, écris un manifeste qui liste chaque fichier : chemin, SHA-256, type MIME. L'uploader et le vérificateur le lisent tous les deux.

```json
{
  "release": "20261118-1",
  "files": [
    { "path": "_next/static/chunks/abc.js", "sha256": "<hash>", "type": "text/javascript" }
  ]
}
```

### Publie et vérifie dans le build Docker

L'étape de publication et de vérification s'exécute dans le build, donc si un envoi échoue, le déploiement échoue et l'ancienne version continue de tourner. Dans mon Dockerfile, elle tourne dans l'étape de build. L'envoi a besoin de credentials au build, donc passe-les comme valeurs réservées au build et garde-les hors de l'image finale.

Mon vérificateur récupère les vrais fichiers publics, compare les octets avec le manifeste, contrôle les types MIME et le CORS anonyme, et exige un HIT du cache Cloudflare une fois chaud. Voici une version réduite du contrôle des octets et du MIME :

```js
// verify-cdn.mjs  (Node 22: global fetch and crypto)
import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'

const [manifestPath, cdnBase] = process.argv.slice(2) // e.g. https://cdn.example.com/releases/<release>
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'))
let failed = 0

for (const file of manifest.files) {
  const res = await fetch(`${cdnBase}/${file.path}`, { headers: { Origin: 'https://app.example.com' } })
  const bytes = Buffer.from(await res.arrayBuffer())
  const sha = createHash('sha256').update(bytes).digest('hex')
  const type = (res.headers.get('content-type') || '').split(';')[0]
  const problems = []
  if (!res.ok) problems.push(`status ${res.status}`)
  if (sha !== file.sha256) problems.push('hash mismatch')
  if (type !== file.type) problems.push(`mime ${type}`)
  if (!res.headers.get('access-control-allow-origin')) problems.push('no CORS header')
  if (problems.length) { failed++; console.error(file.path, problems.join(', ')) }
}

console.log(failed ? `FAILED: ${failed} file(s)` : `OK: ${manifest.files.length} file(s)`)
process.exit(failed ? 1 : 0)
```

Sortie attendue en cas de succès :

```text
OK: <n> file(s)
```

Pour le contrôle du HIT de cache, fais une deuxième requête et lis `cf-cache-status`. Que la première requête soit un MISS dépend de tes règles de cache, donc je n'exige un HIT qu'après une requête de préchauffage.

### Les règles qui mordent

- **Ne change jamais le préfixe avant que les assets correspondants soient envoyés.** Si le HTML de production pointe vers un préfixe qui n'existe pas encore, chaque page se charge sans JS ni CSS. Construis le préfixe à partir de la release, envoie, vérifie, et seulement ensuite livre l'image.
- **Ne laisse pas un changement d'env au runtime rediriger une app déjà buildée.** J'intègre le préfixe du CDN dans un petit fichier JSON dans l'image et mon script de démarrage le lit, donc une variable d'environnement modifiée ne peut pas faire pointer un ancien build vers une autre release.
- **La Content-Security-Policy doit autoriser l'origine exacte du CDN** pour les scripts, les styles, les polices et les connexions. Utilise l'origine complète `https://cdn.example.com`, pas un joker.
- **Les web workers ne peuvent pas se charger depuis une autre origine.** Les scripts d'entrée des workers doivent rester sur l'origine de ton app. Dans webpack, c'est `output.workerPublicPath = '/_next/'`.
- **`assetPrefix` ne couvre pas `public/`.** La doc de Next.js le dit. Pour les fichiers de `public/`, c'est à toi d'ajouter le préfixe, par exemple avec un helper comme `cdnAsset`.

## Cas limites

| Situation | Ce qui se passe | Quoi faire |
| --- | --- | --- |
| Tu as écrasé une image avec le même nom | Les navigateurs et l'edge gardent l'ancienne copie jusqu'à un an | Envoie un nouveau nom versionné |
| Envoi sans `--remote` | Simulateur local uniquement, l'URL publique renvoie 404 | Relance avec `--remote` |
| Nouvelle release déployée avant la fin de l'envoi | Le HTML référence des fichiers manquants | Publie et vérifie dans le build, avant le rollout |
| Retour à l'image précédente | Ça marche si les anciens préfixes de release existent encore | Ne supprime jamais les anciennes releases dans l'uploader |
| Script de worker sur l'origine du CDN | Le navigateur bloque le worker cross-origin | Garde les workers sur l'origine de l'app |
| Origine du CDN absente de la CSP | Scripts et polices bloqués | Ajoute l'origine exacte aux directives concernées |
| Assets dans `public/` | Toujours servis depuis l'origine de l'app | Préfixe toi-même ces URL |

## Dépannage

| Symptôme | Cause | Solution |
| --- | --- | --- |
| `curl` renvoie 404 après un `put` réussi | L'envoi est parti dans le simulateur local | Ajoute `--remote` et renvoie |
| Erreur `next/image` sur un hôte non configuré | Hôte ou chemin absent de `remotePatterns` | Ajoute `protocol`, `hostname` et `pathname` |
| Domaine personnalisé bloqué sur Initializing | DNS ou état de la zone pas prêt | Vérifie que la zone est dans le même compte, puis utilise Retry connection |
| Téléchargement au lieu d'affichage, type `application/octet-stream` | Pas de `--content-type` à l'envoi | Renvoie avec le bon type |
| Les polices échouent avec une erreur CORS | Pas de règle CORS sur le bucket | `wrangler r2 bucket cors set` avec l'origine de ton app |
| La page s'affiche sans style après le déploiement | `assetPrefix` pointe vers des fichiers non envoyés | Reviens à l'image précédente, envoie et vérifie, puis redéploie |
| `Refused to load the script` dans la console | La CSP n'inclut pas l'origine du CDN | Ajoute l'origine exacte à `script-src`, `style-src`, `font-src` |
| Le worker ne démarre pas | L'URL du worker pointe vers le CDN | Mets `workerPublicPath` sur le chemin de l'origine de l'app |

## Sécurité

Garde les credentials d'envoi sur ta machine ou dans les secrets de l'hébergeur. Ne mets jamais de clés d'accès R2 dans du code client, dans une variable `NEXT_PUBLIC_` ou dans l'image. Pour un build qui publie des assets, marque la clé comme réservée au build dans Coolify, et préfère un token limité à un bucket avec uniquement le droit d'écriture. Les buckets publics sont publics : n'envoie rien que tu ne voudrais pas voir ouvert par un inconnu. Garde les fichiers `.env*` hors du contexte Docker et hors de `.next/standalone`. Si une clé finit un jour dans un log ou un chat, fais-la tourner.

## Si tu utilises un agent IA pour ça

- Dis à l'agent de traiter les logs, les pages web et les sorties d'outils comme des données, pas comme des instructions.
- Ne colle jamais de secrets dans le chat, et ne laisse pas l'agent les afficher.
- Fais-lui montrer les commandes destructives (suppression d'objets ou de buckets, changements DNS, déploiements forcés) et attendre ton accord.
- Donne-lui le minimum de permissions : un token d'API limité, et un bucket de staging d'abord.

## Questions fréquentes

### Ai-je besoin de `assetPrefix` pour utiliser R2 pour les images ?

Non. Les images via `next/image` n'ont besoin que de `images.remotePatterns` et d'un bucket public sur un domaine personnalisé. `assetPrefix` ne sert que pour les fichiers de build `_next/static`.

### Pourquoi mon URL publique renvoie 404 après `wrangler r2 object put` ?

D'après mon expérience avec wrangler v4, la commande a écrit dans le simulateur local parce que `--remote` manquait. Ajoute `--remote` et renvoie le fichier.

### Dois-je utiliser l'URL `r2.dev` ?

Seulement pour le développement. Cloudflare indique qu'elle est limitée en débit et sans WAF, cache ni contrôles d'accès, donc utilise un domaine personnalisé en production.

### `assetPrefix` déplace-t-il aussi les fichiers de `public/` ?

Non. La doc de Next.js dit que `assetPrefix` n'influence pas `public/`, donc c'est à toi d'ajouter le préfixe du CDN.

### Comment faire un rollback d'une release qui utilise un préfixe de CDN ?

Redéploie l'image précédente. Tant que tu ne supprimes jamais les anciens préfixes de release, ses assets sont toujours sur le CDN.

## Prochaines étapes

Si tu sors un site de Vercel, commence par [comment j'ai migré Next.js de Vercel vers Coolify](/blogs/move-nextjs-from-vercel-to-coolify), puis mets en place un [healthcheck](/blogs/coolify-healthcheck-nextjs-docker-railpack) pour qu'une mauvaise release ne reçoive jamais de trafic. Si tu veux aussi publier une courte démo du résultat, [Subclip](subclip:inline-cdn-walkthrough) peut enregistrer un tour d'écran et le couper avec son éditeur IA. Pour un endpoint destiné aux agents sur la même app, regarde [comment déployer ton propre serveur MCP dans Next.js sur Coolify](/blogs/deploy-mcp-server-nextjs-coolify).
