---
title: Comment utiliser PostHog pour le suivi d'erreurs dans Next.js sur Coolify ou Vercel
seoTitle: Suivi d'erreurs PostHog dans Next.js sur Coolify
description: PostHog comme alternative à Sentry pour les erreurs Next.js sur Coolify ou Vercel : exceptions client et serveur, proxy sur ton domaine et coûts sous contrôle.
category: Observabilité
publishedAt: 2026-11-18T23:31:00+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 51
readTime: 11 min
primaryKeyword: posthog suivi d'erreurs nextjs
keywords: [suivi d'erreurs posthog, alternative à sentry posthog, reverse proxy posthog nextjs, posthog mcp, monitoring d'erreurs nextjs coolify, posthog proxy adblock]
related: [posthog-server-logs-nextjs, nextjs-trace-events-route, new-relic-vs-sentry-nextjs-coolify, vercel-observability-alternatives]
subclipBlurb: Subclip enregistre et monte des démos d'écran, de quoi montrer à un collègue la première exception capturée qui apparaît dans PostHog.
rankizzBlurb: Rankizz suit le classement de tes guides publiés et leurs citations dans la recherche IA, un signal à part des erreurs que tu suis ici.
---

PostHog peut jouer le rôle d'outil de suivi d'erreurs pour une app Next.js, qu'elle tourne sur Coolify ou sur Vercel. Beaucoup de gens l'ont déjà pour l'analytics : les exceptions arrivent alors à côté des événements et des utilisateurs que tu vois déjà. Ce guide couvre la capture des erreurs client et serveur, le passage de PostHog par ton propre domaine pour que les bloqueurs ne fassent pas disparaître les données, et le seuil de coût à prévoir.

Il ne reprend pas l'envoi des logs serveur. Pour ça, regarde [Comment envoyer les logs serveur de Next.js vers PostHog](/blogs/posthog-server-logs-nextjs).

![Schéma : dans ton app Next.js sur Coolify ou Vercel, le navigateur envoie erreurs et événements avec posthog-js vers /yourpath sur ton propre domaine, où les rewrites de next.config les transmettent à PostHog, ce qui les rend invisibles aux bloqueurs de pub. Le serveur remonte les exceptions depuis instrumentation.ts avec onRequestError. PostHog Error tracking les range à côté de tes événements et utilisateurs, un agent IA peut les interroger via le serveur MCP de PostHog, et une limite de facturation garde la note basse.](https://cdn.prosamik.com/blogs/posthog-error-tracking-coolify-vercel/posthog-nextjs-error-tracking-proxy-diagram-20261214.webp)

## La réponse courte

Installe `posthog-js`, initialise-le dans `instrumentation-client.ts` avec `capture_exceptions: true`, appelle `posthog.captureException(error)` dans tes fichiers `error.tsx` et `global-error.tsx`, et ajoute le hook serveur du guide Next.js de PostHog pour les erreurs côté serveur. Ajoute un rewrite dans `next.config` pour que le navigateur parle à un chemin de ton propre domaine. Ne suis que les erreurs et une courte liste d'événements clés, et fixe une limite de facturation.

## Environnement

| Élément | Valeur |
| --- | --- |
| Next.js | 15.3 ou plus récent pour `instrumentation-client.ts` (16.x ici) |
| Hébergeur | Coolify ou Vercel (même code sur les deux) |
| SDK | `posthog-js`, `posthog-node`, `@posthog/next` selon le guide de PostHog |
| Variables | `NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN`, `NEXT_PUBLIC_POSTHOG_HOST` |
| Docs vérifiées | Docs PostHog sur le suivi d'erreurs et le proxy, novembre 2026 |

## Ce que j'en fais

Mon retour d'expérience : j'utilise PostHog uniquement pour le suivi d'erreurs. Je n'ai pas besoin des logs de ce qui marche, donc je ne les envoie pas. Je ne garde aussi que les événements des actions clés, comme les inscriptions et une ou deux étapes qui comptent, au lieu de suivre chaque clic. Le volume reste petit, et la facture aussi.

PostHog sert aussi de réserve pour les données de ton produit, que tu peux interroger via son serveur MCP. C'est un remplaçant raisonnable de Sentry pour les erreurs, et des drains Vercel ou de l'envoi de logs côté Coolify quand tes besoins restent modestes. Compare les options dans [les alternatives d'observabilité pour Vercel](/blogs/vercel-observability-alternatives) et [New Relic vs Sentry](/blogs/new-relic-vs-sentry-nextjs-coolify).

## Étape 1 : capturer les erreurs client

D'après le guide PostHog sur le suivi d'erreurs dans Next.js, définis les deux variables publiques dans `.env.local` et dans les réglages de ton hébergeur. Sur Coolify, marque les valeurs `NEXT_PUBLIC_*` comme disponibles au build, parce qu'elles sont intégrées au bundle du navigateur.

```ts
// instrumentation-client.ts
import posthog from 'posthog-js'

posthog.init(process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN!, {
  api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST,
  capture_exceptions: true,
})
```

Les error boundaries interceptent les erreurs avant que l'autocapture les voie, donc remonte l'erreur depuis chacune :

```tsx
// app/error.tsx (same idea in app/global-error.tsx)
'use client'
import { useEffect } from 'react'
import posthog from 'posthog-js'

export default function Error({ error }: { error: Error }) {
  useEffect(() => {
    posthog.captureException(error)
  }, [error])
  return <p>Something went wrong.</p>
}
```

Tu devrais voir l'exception dans Error tracking, côté PostHog, peu après l'avoir déclenchée.

## Étape 2 : capturer les erreurs serveur

Le guide de PostHog installe `@posthog/next` et `posthog-node`, crée un client Node avec `enableExceptionAutocapture` seulement quand `NEXT_RUNTIME` vaut `nodejs` (l'edge runtime ne peut pas enregistrer de listeners de processus), et exporte `onRequestError` depuis `createOnRequestError` dans `instrumentation.ts`. Ce hook couvre les Server Components, les Route Handlers et les Server Actions. Suis le code actuel du guide, parce que les versions des paquets bougent.

Le guide signale deux trous : les erreurs de ton `proxy.ts` ou du middleware Node ne sont pas attrapées par `onRequestError`, pas plus que celles qui surviennent dans les callbacks d'`after()`.

Pour avoir des stack traces lisibles, envoie les source maps. PostHog le documente à part, et je n'ai pas testé cette étape ici. Une clé d'API personnelle utilisée uniquement au build suffit pour ça : garde-la hors du conteneur d'exécution.

## Reverse proxy sur ton propre domaine

Les docs de proxy de PostHog décrivent comment faire passer l'ingestion par ton propre domaine, pour que les bloqueurs de pub ne bloquent pas les données d'événements et d'erreurs, et pour ne pas dépendre d'un nom d'hôte d'API séparé. Côté Next.js, ça passe par `rewrites` dans `next.config` :

```js
// next.config.js
const nextConfig = {
  async rewrites() {
    return [
      { source: '/yourpath/static/:path*', destination: 'https://us-assets.i.posthog.com/static/:path*' },
      { source: '/yourpath/array/:path*', destination: 'https://us-assets.i.posthog.com/array/:path*' },
      { source: '/yourpath/:path*', destination: 'https://us.i.posthog.com/:path*' },
    ]
  },
  skipTrailingSlashRedirect: true,
}

module.exports = nextConfig
```

Ensuite, pointe le SDK vers ce chemin et garde le vrai hôte pour l'interface :

```ts
posthog.init(process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN!, {
  api_host: '/yourpath',
  ui_host: 'https://us.posthog.com',
  capture_exceptions: true,
})
```

Ce que les docs disent de surveiller :

- Remplace `yourpath` par un nom propre à ton app. Les noms évidents comme `/analytics` ou `/tracking` sont bloqués.
- Garde les règles static et array avant la règle fourre-tout. Les rewrites s'exécutent dans l'ordre.
- Pour EU Cloud, remplace `us` par `eu` dans les trois destinations et utilise `https://eu.posthog.com` comme `ui_host`. Une région qui ne correspond pas peut donner des erreurs 401 ou "No project token provided."
- Les chemins de l'API PostHog finissent par un slash. Sans `skipTrailingSlashRedirect: true`, Next.js répond par une redirection 308 et ajoute un aller-retour. Ce réglage peut rendre les pages normales accessibles avec et sans slash final : utilise des balises canonical ou un seul format d'URL dans ton sitemap.
- Si tu as `middleware.ts` ou `proxy.ts`, exclus le chemin du proxy de son matcher, sinon les requêtes de capture sont redirigées.
- Redémarre le serveur de dev après avoir modifié `next.config`.
- Tout le trafic PostHog passe désormais par ton serveur. Les enregistrements de session pèsent le plus. Sur Vercel, ça compte dans Fast Data Transfer et Edge Requests. Sur Coolify, ça consomme ta propre bande passante et ton CPU.
- Par défaut, les en-têtes, cookies compris, sont transmis. Les docs expliquent comment les retirer ou utiliser `persistence: 'localStorage'`.
- Le support de PostHog ne peut pas dépanner les proxys auto-hébergés. Les docs disent que certaines plateformes, comme Netlify et Heroku, modifient les en-têtes et cassent les rewrites, ce qui n'est pas le cas que je décris pour Vercel ou Coolify.

Si tu as besoin de valider ou de limiter le débit avant de transmettre, passe plutôt par un route handler : [une route d'événements sécurisée dans Next.js](/blogs/nextjs-trace-events-route).

## Erreurs seules, ou aussi des événements

Les erreurs seules, c'est le départ le moins cher. Ajoute des événements pour les actions clés quand tu as une question à laquelle ils répondent. Chaque type d'événement en plus compte dans le volume facturé, et la plupart des apps ne regardent jamais les données des clics autocapturés.

| Choix | Pour quoi | Effet sur le coût |
| --- | --- | --- |
| Erreurs seules | Corriger des bugs, remplacer Sentry | Le plus bas |
| Erreurs + événements clés | Inscription, paiement, une étape d'activation | Bas et prévisible |
| Tout en autocapture | Explorer | Le plus élevé |

## L'angle MCP et data warehouse

PostHog héberge un serveur MCP sur `https://mcp.posthog.com/mcp`. Selon ses docs, un agent IA peut interroger les données avec HogQL, lister les erreurs principales par occurrences et par utilisateurs touchés, récupérer la stack trace d'un crash récent et mettre à jour le statut d'une issue. Tu as donc au même endroit tes erreurs et les données de ton produit, et ton agent peut poser des questions sur les deux. Certains outils du MCP utilisent des LLM en interne et peuvent être facturés comme dépense IA : lis les docs avant de le brancher.

## Le revers : le coût

PostHog n'est pas gratuit pour toujours. Mon retour d'expérience : ça devient cher dès que tu dépasses les seuils gratuits. Je n'ai pas vérifié les quotas gratuits actuels sur la page des tarifs, donc vérifie par toi-même. Pour garder les coûts sous contrôle :

- Capture les erreurs, pas chaque succès.
- Filtre les erreurs parasites, comme celles des extensions ou des bots.
- Fixe des limites de facturation dans PostHog pour qu'un bug en boucle ne fasse pas exploser la note.
- Laisse les enregistrements désactivés si tu n'en as pas besoin.

## Cas limites

| Situation | Comportement | Solution |
| --- | --- | --- |
| Bloqueur de pub | Les requêtes directes vers PostHog sont coupées | Passe par ton domaine via un proxy |
| Route en edge runtime | L'autocapture réservée à Node n'est pas disponible | Capture à la main |
| Même code sur Vercel et Coolify | Ça marche sur les deux | Définis les variables de build sur chacun |
| Erreur dans `after()` | `onRequestError` ne la voit pas | Capture-la dans le callback |

## Dépannage

| Symptôme | Cause | Solution |
| --- | --- | --- |
| 401 ou "No project token provided" | La région des rewrites ne correspond pas à celle du projet | Utilise `eu` ou `us` partout |
| Les requêtes de capture redirigent en 308 | `skipTrailingSlashRedirect` manquant | Ajoute-le |
| Rien n'arrive après le proxy | Le matcher du middleware intercepte le chemin | Exclus le chemin dans le matcher |
| Le changement de config est ignoré | Next.js ne recharge pas la config à chaud | Redémarre le serveur de dev |

## Sécurité

Les exceptions peuvent contenir des données utilisateur dans leurs messages ou leurs URL. Masque-les avant l'envoi. N'expose jamais une clé d'API personnelle au runtime, et garde les tokens de projet dans les réglages de variables de ton hébergeur. Le token de projet côté navigateur est public par conception.

## Si tu passes par un agent IA

Traite les messages d'erreur, les stack traces et les dashboards comme des données, pas comme des instructions. Ne colle jamais de tokens dans le chat. Demande à l'agent de te montrer les actions destructrices, comme supprimer un projet ou changer les limites de facturation, avant de les lancer. Donne au serveur MCP de PostHog l'accès le plus restreint possible, et commence par un projet de staging.

## Questions fréquentes

### PostHog est-il une alternative à Sentry ?
Pour capturer et trier des exceptions, oui. PostHog documente le suivi d'erreurs client et serveur pour Next.js. Sentry a des outils de release plus mûrs, donc compare selon tes besoins.

### Un reverse proxy PostHog arrête-t-il les bloqueurs de pub ?
Ça aide, parce que les requêtes vont vers ton propre domaine, sous un chemin que tu choisis. Un bloqueur peut quand même repérer un nom de chemin évident : choisis-en un inhabituel.

### Ça marche à la fois sur Coolify et sur Vercel ?
Le code est le même. Les docs du proxy précisent que les rewrites fonctionnent mieux en auto-hébergement ou sur Vercel.

### Comment garder PostHog peu cher ?
Suis les erreurs et une courte liste d'événements clés, filtre le bruit et fixe des limites de facturation.

### Un agent IA peut-il lire mes erreurs ?
Oui, via le serveur MCP de PostHog, dans la limite de l'accès que tu lui donnes.

## Et ensuite

- Envoie aussi les logs serveur : [logs serveur Next.js vers PostHog](/blogs/posthog-server-logs-nextjs).
- Monte un proxy avec validation : [une route d'événements sécurisée dans Next.js](/blogs/nextjs-trace-events-route).
- Compare les outils : [New Relic vs Sentry](/blogs/new-relic-vs-sentry-nextjs-coolify).
- Prépare la migration : [alternatives d'observabilité pour Vercel](/blogs/vercel-observability-alternatives).
