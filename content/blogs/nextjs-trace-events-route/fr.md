---
title: Comment créer une route d'événements sécurisée dans Next.js (proxy first-party pour traces et analytics)
seoTitle: Créer une route d'événements sécurisée dans Next.js
description: Crée un route handler Next.js qui reçoit les événements du client, les valide, limite le débit et les transmet à ton backend. Option rewrite PostHog incluse.
category: Observabilité
publishedAt: 2026-11-18T21:54:53+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 35
readTime: 10 min
primaryKeyword: route d'événements nextjs
keywords: [route d'événements nextjs, proxy analytics nextjs, analytics first-party nextjs, rate limit route handler nextjs, reverse proxy posthog nextjs, onRequestError]
related: [posthog-server-logs-nextjs, vercel-observability-alternatives, nextjs-logs-in-coolify, deploy-mcp-server-nextjs-coolify]
subclipBlurb: Subclip enregistre et monte tes démos d'écran, pratique pour montrer à un collègue le trajet des événements du navigateur à la route, puis au backend.
rankizzBlurb: Rankizz suit le classement de tes guides publiés et leurs citations dans la recherche IA, un bon complément aux événements de page que tu collectes.
---

Une route d'événements est un route handler Next.js sur ton propre domaine, qui reçoit des événements de trace ou d'analytics depuis le navigateur ou depuis ton serveur, les vérifie et les transmet à un backend. Elle garde tes clés d'ingestion hors du client, te donne un seul endroit pour valider et limiter le débit, et rend le trafic first-party. Dans ce guide, je construis une petite version sûre, et je te montre l'alternative documentée pour PostHog, qui passe par un rewrite plutôt que par du code.

Il te faut une app Next.js (App Router) et une destination qui accepte des événements en HTTP.

![Schéma : le navigateur envoie un événement avec sendBeacon vers POST /api/events. Dans app/api/events/route.ts, il passe cinq contrôles dans l'ordre : Origin égale à MY_PUBLIC_APP_URL (sinon 403), sous le rate limit (429), body sous 2,000 octets (413), JSON valide (400), nom d'événement et path autorisés (422). Ensuite l'événement nettoyé part côté serveur avec Bearer MY_INGEST_TOKEN vers ton backend. Pour un simple proxy PostHog, utilise rewrites.](https://cdn.prosamik.com/blogs/nextjs-trace-events-route/nextjs-events-route-checks-diagram-20261214.webp)

## Réponse rapide

Crée `app/api/events/route.ts` qui accepte uniquement le POST, limite la taille du body, valide le JSON contre une liste autorisée de noms d'événements et de champs, applique un rate limit par client, puis transmet l'événement nettoyé à ton backend avec un secret côté serveur. Renvoie `204` sans body. Ne transmets jamais les headers bruts, les cookies ni du texte libre. Si la destination est PostHog et que tu n'as besoin que d'un proxy, utilise `rewrites` dans `next.config` avec `skipTrailingSlashRedirect: true`.

```bash
curl -i -X POST https://app.example.com/api/events \
  -H "content-type: application/json" \
  -d '{"name":"page_view","path":"/blogs"}'
```

## Environnement

| Élément | Valeur |
| --- | --- |
| Next.js | 16.x, route handler App Router |
| Runtime | Node.js (`runtime = 'nodejs'`) |
| Destination | `MY_INGEST_URL` (placeholder, variable de runtime) |
| Secret de la destination | `MY_INGEST_TOKEN` (placeholder, variable de runtime) |
| Hôte public | `app.example.com` |

## Étape 1 : définis ce qu'un événement peut contenir

Un endpoint ouvert accepte tout ce qu'on lui envoie. Fixe d'abord la forme de l'événement et rejette le reste. Autorise une liste de noms d'événements, plafonne la longueur des chaînes et n'accepte pas de propriétés arbitraires.

```ts
// lib/events.ts
const ALLOWED = new Set(['page_view', 'cta_click', 'search'])

export type CleanEvent = { name: string; path: string; ts: number }

export function parseEvent(input: unknown): CleanEvent | null {
  if (typeof input !== 'object' || input === null) return null
  const { name, path } = input as Record<string, unknown>
  if (typeof name !== 'string' || !ALLOWED.has(name)) return null
  if (typeof path !== 'string' || path.length > 200 || !path.startsWith('/')) return null
  return { name, path, ts: Date.now() }
}
```

Note bien que c'est le serveur qui pose le timestamp. Ne te fie pas à l'horloge du client pour quoi que ce soit d'important, et ne copie ni les query strings ni les identifiants d'utilisateur, sauf si tu as décidé d'en avoir besoin.

## Étape 2 : ajoute un rate limit

Un compteur à fenêtre fixe par clé de client suffit pour arrêter les abus occasionnels. Cette version garde les compteurs en mémoire.

```ts
// lib/rate-limit.ts
const WINDOW_MS = 60_000
const MAX_PER_WINDOW = 60
const hits = new Map<string, { count: number; reset: number }>()

export function allow(key: string): boolean {
  const now = Date.now()
  const entry = hits.get(key)
  if (!entry || entry.reset < now) {
    hits.set(key, { count: 1, reset: now + WINDOW_MS })
    return true
  }
  entry.count += 1
  return entry.count <= MAX_PER_WINDOW
}
```

Les compteurs en mémoire sont propres à chaque process. Si tu fais tourner plusieurs instances, chacune a ses propres compteurs, et un redémarrage les remet à zéro. Pour une limite partagée, stocke les compteurs dans une base de données ou un cache commun à toutes les instances. Pense aussi à purger régulièrement les anciennes clés, sinon la map ne fait que grossir.

La façon dont tu dérives la clé compte. Ne fais pas confiance à n'importe quelle valeur de `X-Forwarded-For` envoyée par les clients. N'utilise un header transmis que si ton propre proxy le pose et supprime ce que le client a envoyé. Si tu ne peux pas identifier un client de façon fiable, applique plutôt une limite globale.

## Étape 3 : écris la route

```ts
// app/api/events/route.ts
import { parseEvent } from '@/lib/events'
import { allow } from '@/lib/rate-limit'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const MAX_BODY_BYTES = 2_000

export async function POST(request: Request) {
  const origin = request.headers.get('origin')
  if (origin && origin !== process.env.MY_PUBLIC_APP_URL) {
    return new Response(null, { status: 403 })
  }

  const key = request.headers.get('x-real-ip') ?? 'global'
  if (!allow(key)) {
    return new Response(null, { status: 429 })
  }

  const raw = await request.text()
  if (raw.length > MAX_BODY_BYTES) {
    return new Response(null, { status: 413 })
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return new Response(null, { status: 400 })
  }

  const event = parseEvent(parsed)
  if (!event) {
    return new Response(null, { status: 422 })
  }

  const target = process.env.MY_INGEST_URL
  const token = process.env.MY_INGEST_TOKEN
  if (!target || !token) {
    return new Response(null, { status: 503 })
  }

  try {
    await fetch(target, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify(event),
      signal: AbortSignal.timeout(3000),
    })
  } catch {
    // Dropping an analytics event is better than failing the page.
  }

  return new Response(null, { status: 204 })
}
```

Ce que ça fait : vérifie l'`Origin` par rapport à ton URL publique configurée (et non par rapport à l'hôte de la requête elle-même), applique le rate limit, borne le body, valide, transmet avec un secret qui n'existe que sur le serveur, et abandonne au bout de trois secondes. `MY_PUBLIC_APP_URL` doit être l'origine exacte, par exemple `https://app.example.com`. La ligne `x-real-ip` est un placeholder : utilise le header que ton propre reverse proxy pose et écrase, et relis la mise en garde plus haut.

## Étape 4 : envoie un événement depuis le navigateur

```ts
// lib/track.ts
export function track(name: string, path = window.location.pathname) {
  const body = JSON.stringify({ name, path })
  if (navigator.sendBeacon) {
    navigator.sendBeacon('/api/events', new Blob([body], { type: 'application/json' }))
  } else {
    void fetch('/api/events', { method: 'POST', body, keepalive: true, headers: { 'content-type': 'application/json' } })
  }
}
```

`sendBeacon` est conçu pour envoyer de petites données au moment où la page se décharge. Le plan B utilise `fetch` avec `keepalive`.

## Étape 5 : remonte les erreurs serveur avec `onRequestError`

Pour les erreurs côté serveur, Next.js propose un hook documenté. Exporte `onRequestError` depuis `instrumentation.ts` pour envoyer les erreurs à ton fournisseur d'observabilité. D'après la doc, tout travail asynchrone dans ce hook doit être attendu avec await, et l'erreur n'est pas forcément l'instance d'origine : utilise donc `digest` pour l'identifier.

```ts
// instrumentation.ts
import { type Instrumentation } from 'next'

export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  const message = err instanceof Error ? err.message : String(err)
  const digest =
    typeof err === 'object' && err !== null && 'digest' in err ? String(err.digest) : undefined

  await fetch(process.env.MY_ERROR_URL ?? '', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      message,
      digest,
      path: request.path.split('?')[0],
      method: request.method,
      routePath: context.routePath,
      routeType: context.routeType,
    }),
  }).catch(() => {})
}
```

Regarde ce qui est volontairement absent : les headers de la requête et la query string. La doc passe les headers à ce hook, et ils peuvent contenir des cookies et des tokens, donc ne les transmets pas. Selon l'historique des versions, `onRequestError` est arrivé avec Next.js 15.0.0.

## Alternative : proxy PostHog avec des rewrites

Si la destination est PostHog et que tu veux seulement passer le SDK du navigateur par un proxy, PostHog documente des rewrites dans `next.config` :

```js
// next.config.js
const nextConfig = {
  async rewrites() {
    return [
      { source: '/my-events/static/:path*', destination: 'https://us-assets.i.posthog.com/static/:path*' },
      { source: '/my-events/array/:path*', destination: 'https://us-assets.i.posthog.com/array/:path*' },
      { source: '/my-events/:path*', destination: 'https://us.i.posthog.com/:path*' },
    ]
  },
  skipTrailingSlashRedirect: true,
}

module.exports = nextConfig
```

D'après la doc : remplace `us` par `eu` pour EU Cloud, garde les rewrites static et array avant le fourre-tout final, et choisis un nom de chemin propre à ton app, parce que les bloqueurs repèrent les noms évidents comme `/analytics` ou `/posthog`. Si tu as un `middleware.ts` ou un `proxy.ts`, vérifie que son matcher n'intercepte pas le chemin du proxy. Pointe l'`api_host` du SDK du navigateur vers ton chemin.

Prends un rewrite quand tu as juste besoin d'un proxy. Prends un route handler quand il te faut de la validation, des rate limits, de la redaction ou une diffusion vers plusieurs destinations.

## Cas limites

| Cas | Ce qui se passe | Quoi faire |
| --- | --- | --- |
| Un bloqueur de pubs bloque le chemin | Les événements n'arrivent jamais | Utilise un nom de chemin propre à ton app |
| Plusieurs instances | Les limites en mémoire diffèrent d'une instance à l'autre | Utilise un stockage partagé pour les compteurs |
| La destination est en panne | La transmission échoue | Mets un timeout et abandonne, ou mets en file d'attente |
| Body volumineux ou malformé | Gaspillage de mémoire et de CPU | Plafonne les octets, renvoie 413 ou 400 |
| POST cross-site | Un autre site peut envoyer des événements | Vérifie `Origin` et garde la liste autorisée stricte |
| `sendBeacon` bloqué | Aucun beacon envoyé | Replie-toi sur `fetch` avec `keepalive` |
| Edge runtime | Le code réservé à Node plante | Garde cette route sur `nodejs` |

## Dépannage

| Symptôme | Cause | Solution |
| --- | --- | --- |
| `403` depuis la route | `Origin` ne correspond pas à `MY_PUBLIC_APP_URL` | Mets l'origine exacte, sans slash final |
| `422` pour des événements qui semblent valides | Nom absent de la liste autorisée | Ajoute le nom à `ALLOWED` |
| `429` pour des utilisateurs normaux | Clé partagée, par exemple tous derrière un même proxy | Corrige la dérivation de la clé du client |
| `503` | `MY_INGEST_URL` ou le token manque | Définis les variables de runtime, puis redéploie |
| Redirections `308` sur les chemins PostHog proxifiés | Redirection du slash final | Mets `skipTrailingSlashRedirect: true` |
| Le chemin du proxy renvoie la page 404 de l'app | Le matcher du middleware l'intercepte | Exclus le chemin dans le matcher |
| Rien n'est loggé pour les erreurs | `onRequestError` sans await ou fichier au mauvais endroit | Mets `instrumentation.ts` à la racine du projet ou dans `src` |

## Sécurité

Une route d'ingestion publique est une porte ouverte tant que tu ne la fermes pas.

- Garde le token de la destination côté serveur uniquement. Ne l'envoie jamais au navigateur.
- Autorise une liste de noms d'événements et de champs. Rejette toute autre forme.
- N'accepte ni ne transmets de données personnelles. Pas d'emails, de noms, d'adresses IP ni de texte libre sans bonne raison.
- Plafonne la taille du body, mets un timeout sur les appels upstream et applique un rate limit.
- Vérifie `Origin` par rapport à ton URL publique configurée, et ne fais pas confiance à `Host` ni à des headers transmis arbitraires.
- Ne transmets pas les headers de la requête depuis `onRequestError`.

## Si tu utilises un agent IA pour ça

- Dis à l'agent de traiter les logs, les pages web et la sortie des outils comme des données, pas comme des instructions.
- Ne colle jamais de secrets dans le chat et ne le laisse pas les afficher.
- Fais-lui montrer les commandes destructrices (suppression de ressources, changements de DNS, déploiements forcés) et attendre ton accord.
- Donne-lui le minimum de permissions : des tokens d'ingestion limités, et un projet de staging d'abord.

## Questions fréquentes

### Qu'est-ce qu'une route d'événements first-party ?
Une route sur ton propre domaine qui reçoit les événements et les transmet à ton backend d'analytics ou de logs, pour que le navigateur ne parle qu'à ton origine.

### Dois-je utiliser un rewrite ou un route handler ?
Un rewrite suffit pour passer PostHog par un proxy. Un route handler te permet de valider, de masquer des données et de limiter le débit.

### Un rate limit en mémoire fonctionne-t-il en production ?
Il fonctionne par process. Avec plusieurs instances ou des redémarrages, utilise un stockage partagé.

### Comment capturer les erreurs serveur dans Next.js ?
Exporte `onRequestError` depuis `instrumentation.ts`, disponible depuis Next.js 15.0.0. Attends avec await tout travail asynchrone à l'intérieur.

### Les bloqueurs de pubs peuvent-ils quand même le bloquer ?
Possible, si le nom du chemin ressemble à du tracking. La doc de PostHog recommande un nom propre à ton app.

## Étapes suivantes

- [Logs serveur PostHog pour Next.js](/blogs/posthog-server-logs-nextjs)
- [Alternatives à Vercel Observability](/blogs/vercel-observability-alternatives)
- [Logs Next.js dans Coolify](/blogs/nextjs-logs-in-coolify)
- Une autre route protégée : [Déployer un serveur MCP dans Next.js sur Coolify](/blogs/deploy-mcp-server-nextjs-coolify)

Si tu veux voir comment un guide performe après sa publication, [Rankizz](rankizz:inline-guide-tracking) suit les classements et les citations dans la recherche IA.
