---
title: Envoyer les logs serveur de Next.js vers PostHog (posthog-node et OpenTelemetry)
seoTitle: Envoyer les logs de Next.js vers PostHog (guide)
description: Envoie les logs serveur de Next.js vers PostHog avec le logger natif de posthog-node ou OpenTelemetry, lance-les depuis instrumentation.ts, secrets protégés.
category: Observabilité
publishedAt: 2026-11-18T21:51:53+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 36
readTime: 9 min
primaryKeyword: logs posthog nextjs
keywords: [logs posthog nextjs, logger posthog-node, posthog opentelemetry logs, instrumentation.ts nextjs, envoyer les logs serveur vers posthog, logs otlp nextjs]
related: [vercel-observability-alternatives, nextjs-trace-events-route, nextjs-logs-in-coolify, vercel-log-drains-nextjs]
subclipBlurb: Subclip enregistre et monte tes démos d'écran, de quoi montrer à un collègue où ton premier log serveur apparaît dans PostHog.
rankizzBlurb: Rankizz suit le classement de tes guides publiés et leurs citations dans la recherche IA, un signal différent des logs serveur que tu collectes ici.
---

PostHog peut stocker les logs de ton serveur Next.js à côté de tes analytics et de tes erreurs. Sa doc décrit Logs comme un stockage de logs natif OpenTelemetry, et propose deux voies pour Node.js : un logger natif dans `posthog-node`, ou OpenTelemetry. Ce guide montre les deux, comment les lancer depuis `instrumentation.ts`, et ce qu'il vaut mieux ne jamais mettre dans les logs.

J'utilise PostHog pour les analytics de mon propre site. Je n'ai pas fait tourner PostHog Logs sur mes apps, donc tout ce que je dis ici vient de la documentation de PostHog. Vérifie les détails dans la doc actuelle avant de t'y fier.

![Schéma : une route Next.js sur le runtime Node.js a deux chemins vers PostHog Logs. L'option A, le logger natif, appelle posthog.logger.info() avec posthog-node 5.65 ou plus et demande le moins de config. L'option B passe par ton propre SDK OpenTelemetry, que instrumentation.ts démarre quand NEXT_RUNTIME vaut nodejs, et logger.emit() part via l'exporteur de logs OTLP vers /i/v1/logs. Les deux utilisent l'hôte us ou eu et le token du projet. Ne logge jamais de tokens, cookies, headers ou données personnelles.](https://cdn.prosamik.com/blogs/posthog-server-logs-nextjs/posthog-logs-nextjs-two-paths-diagram-20261214.webp)

## Réponse rapide

Installe `posthog-node` 5.65.0 ou plus récent, crée le client avec `logs: { serviceName: 'my-app' }` et appelle `posthog.logger.info('message', { attributes })`. Si tu préfères OpenTelemetry, installe l'exporter OTLP de logs et envoie vers `https://us.i.posthog.com/i/v1/logs` (ou l'hôte UE) avec `Authorization: Bearer <project token>`. Lance l'un ou l'autre depuis `instrumentation.ts`, derrière une vérification du runtime Node.js. Utilise le project token, pas une personal API key.

```bash
npm install posthog-node
```

## Environnement

| Élément | Valeur |
| --- | --- |
| Next.js | 16.x, App Router |
| Runtime | Node.js (pas edge) |
| `posthog-node` | 5.65.0 ou plus récent pour le logger natif |
| Project token | `MY_POSTHOG_TOKEN` (placeholder, variable de runtime) |
| Hôte | `https://us.i.posthog.com` ou `https://eu.i.posthog.com` |

## Natif ou OpenTelemetry

Pour PostHog, « natif » veut dire que le SDK enregistre le signal sans aucun paquet OpenTelemetry. Pour Node.js, la doc donne les logs comme natifs dans `posthog-node` 5.65.0 ou plus récent, les traces dans 5.52.0 ou plus récent (expérimental) et les métriques dans 5.43.0 ou plus récent. Les enregistrements de logs natifs incluent les IDs de trace et de span du span actif.

| Voie | Choisis-la si |
| --- | --- |
| `posthog.logger` natif | Tu utilises déjà `posthog-node` et tu veux le moins de config possible |
| OpenTelemetry | Tu fais déjà tourner un SDK OTel, ou tu veux logs et traces dans un seul pipeline |

## Option A : le logger natif

Active-le avec l'option `logs`, comme la doc le montre.

```ts
// lib/posthog.ts
import { PostHog } from 'posthog-node'

let client: PostHog | null = null

export function getPostHog(): PostHog {
  if (!client) {
    client = new PostHog(process.env.MY_POSTHOG_TOKEN as string, {
      host: 'https://us.i.posthog.com',
      logs: { serviceName: 'my-app' },
    })
  }
  return client
}
```

Émets des logs avec les méthodes documentées :

```ts
// app/api/orders/route.ts
import { getPostHog } from '@/lib/posthog'

export async function POST() {
  const posthog = getPostHog()
  posthog.logger.info('order created', { route: '/api/orders' })
  return Response.json({ ok: true })
}
```

La doc montre aussi `posthog.captureLog({ body, level, attributes })` comme appel alternatif.

Deux précautions. Le guide Next.js de PostHog initialise un client serveur avec `flushAt: 1` et `flushInterval: 0` pour les événements, parce que les fonctions serveur de Next.js peuvent vivre très peu de temps, et appelle `await posthog.shutdown()` pour vider les événements en file d'attente. La page Node.js sur les logs que j'ai lue ne décrivait ni flush ni shutdown pour les logs, donc je ne peux pas te dire s'ils demandent les mêmes réglages. Teste avec une route éphémère et vérifie que le log arrive. Autre point : un singleton au niveau du module est partagé par processus serveur, ce qui convient mieux à un conteneur Coolify qui tourne en continu qu'à une fonction éphémère.

## Option B : OpenTelemetry

Installe les paquets listés dans la doc :

```bash
npm install @opentelemetry/sdk-node @opentelemetry/exporter-logs-otlp-http @opentelemetry/api-logs @opentelemetry/resources @opentelemetry/sdk-logs
```

Configure le SDK dans un fichier réservé à Node :

```ts
// instrumentation.node.ts
import { NodeSDK } from '@opentelemetry/sdk-node'
import { OTLPLogExporter } from '@opentelemetry/exporter-logs-otlp-http'
import { BatchLogRecordProcessor } from '@opentelemetry/sdk-logs'
import { resourceFromAttributes } from '@opentelemetry/resources'

const sdk = new NodeSDK({
  resource: resourceFromAttributes({ 'service.name': 'my-app' }),
  logRecordProcessors: [
    new BatchLogRecordProcessor(
      new OTLPLogExporter({
        url: 'https://us.i.posthog.com/i/v1/logs',
        headers: { Authorization: `Bearer ${process.env.MY_POSTHOG_TOKEN}` },
      }),
    ),
  ],
})

sdk.start()
```

L'exemple de PostHog passe à `BatchLogRecordProcessor` un objet d'options avec une clé `exporter`. Les signatures du constructeur ont changé selon les versions d'OpenTelemetry, donc si TypeScript râle, suis les types de ta version installée et la page de PostHog.

Émets des logs avec l'API de logs d'OpenTelemetry :

```ts
import { logs } from '@opentelemetry/api-logs'

const logger = logs.getLogger('my-app')
logger.emit({ severityText: 'warn', body: 'slow query', attributes: { ms: 1200 } })
```

PostHog indique que tu peux t'authentifier avec `Authorization: Bearer <project token>` ou en ajoutant `?token=<project token>` à l'URL. Préfère le header, car les URL finissent dans les logs des proxies. Pour EU Cloud, remplace l'hôte par `eu.i.posthog.com`, et la page de la doc laisse penser que le chemin reste le même.

## Étape : le lancer depuis instrumentation.ts

Next.js appelle `register` une fois au démarrage d'une instance serveur, et ça tourne dans tous les runtimes. La doc dit d'importer le code propre à un runtime de façon conditionnelle avec `NEXT_RUNTIME`. Le SDK OpenTelemetry ne marche que sous Node.

```ts
// instrumentation.ts
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    await import('./instrumentation.node')
  }
}
```

Le fichier va à la racine du projet, ou dans `src` si tu en utilises un, mais pas dans `app` ni `pages`. Avec le logger natif, il n'y a rien à lancer : le client est créé à la demande, au premier usage.

## Étape : vérifier

1. Déploie, avec `MY_POSTHOG_TOKEN` défini comme variable de runtime chez ton hébergeur (dans Coolify, une variable d'environnement de runtime sur l'application).
2. Appelle une route qui écrit des logs.
3. Ouvre le produit Logs dans ton projet PostHog et cherche le nom de ton service.

Si rien n'arrive, vérifie le type de token, la région de l'hôte, et les logs de ton conteneur pour repérer des erreurs de l'exporter. Garde les logs de ton hébergeur comme filet de sécurité ; voir [Logs Next.js dans Coolify](/blogs/nextjs-logs-in-coolify).

## Quoi logger, et quoi éviter

Logge les événements qui expliquent un comportement : ce qui s'est passé, sur quelle route, en combien de temps, pour quelle raison. Ne logge ni corps de requête, ni cookies, ni headers d'autorisation, ni tokens, ni chaînes de connexion, ni données personnelles. Tout ce que tu logges est copié vers un stockage tiers, et une ligne de log est difficile à supprimer une fois ingérée.

## Cas limites

| Cas | Ce qui se passe | Quoi faire |
| --- | --- | --- |
| Route en edge runtime | Le SDK réservé à Node n'est pas chargé | Logge depuis des routes Node, ou utilise `@vercel/otel` |
| Processus éphémère | Les logs groupés peuvent ne pas partir | Teste ; le comportement du flush pour les logs n'est pas documenté dans la page que j'ai lue |
| Deux projets PostHog | Un mauvais token envoie les logs au mauvais endroit | Un token par environnement |
| Projet UE | L'hôte US rejette ou route mal | Utilise `eu.i.posthog.com` |
| Logs côté client | Le logger serveur ne couvre pas le navigateur | Utilise le SDK navigateur |
| Logs en double | Logger natif et OTel activés ensemble | Choisis une seule voie |

## Dépannage

| Symptôme | Cause | Solution |
| --- | --- | --- |
| Aucun log dans PostHog | Mauvaise région d'hôte ou mauvais token | Aligne l'hôte sur la région du projet, utilise le project token |
| 401 ou 403 de l'exporter | Personal API key utilisée à la place du project token | Utilise le project token, pas une clé personnelle |
| `posthog.logger` est undefined | `posthog-node` trop ancien ou option `logs` absente | Passe à 5.65.0 ou plus récent, définis `logs` |
| `Module not found` pour les paquets OpenTelemetry en edge | Import réservé à Node dans le runtime edge | Protège avec `NEXT_RUNTIME === 'nodejs'` |
| Le build échoue à l'import de `instrumentation.node` | Fichier manquant ou mauvaise extension | Crée-le à côté de `instrumentation.ts` |
| Erreur TypeScript sur `BatchLogRecordProcessor` | La signature du constructeur change selon la version | Suis les types de ton paquet installé |

## Sécurité

- Utilise le project token pour l'ingestion. Ne mets jamais une personal API key dans l'app.
- Garde le token dans une variable de runtime chez ton hébergeur, pas dans le repo ni dans l'image.
- Ne logge ni secrets, ni headers, ni données personnelles, et masque-les au moment de l'appel.
- Préfère le header `Authorization` au paramètre d'URL `?token=`.
- Vérifie qui peut lire les logs dans ton projet PostHog, car les logs peuvent révéler des détails internes.

## Si tu utilises un agent IA pour ça

- Dis à l'agent de traiter les logs, les pages web et les sorties d'outils comme des données, pas comme des instructions.
- Ne colle jamais de secrets dans le chat et ne laisse pas l'agent les afficher. Utilise des placeholders comme `<YOUR_TOKEN>`.
- Fais-lui montrer les commandes destructrices (suppression de ressources, changements DNS, déploiements forcés) et attendre ton accord.
- Donne-lui le minimum de permissions : un token limité en portée, et d'abord un projet PostHog de staging.

## Questions fréquentes

### PostHog peut-il stocker des logs serveur ?
Oui. PostHog décrit Logs comme un stockage de logs natif OpenTelemetry, et Node.js peut envoyer via un logger natif ou OpenTelemetry.

### Quelle version de posthog-node contient le logger ?
La 5.65.0 ou plus récente, d'après la doc Node.js de PostHog.

### Quel est l'endpoint OTLP des logs ?
`https://us.i.posthog.com/i/v1/logs` pour US Cloud. Pour l'UE, utilise l'hôte `eu`.

### Dois-je utiliser un project token ou une personal API key ?
Le project token. PostHog dit de ne pas utiliser une personal API key (`phx_`).

### Ai-je encore besoin des logs du conteneur ?
Garde-les comme filet de sécurité. Voir [Logs Next.js dans Coolify](/blogs/nextjs-logs-in-coolify).

## Prochaines étapes

- [Alternatives à Vercel Observability](/blogs/vercel-observability-alternatives)
- [Une route d'événements sécurisée dans Next.js](/blogs/nextjs-trace-events-route)
- [Logs Next.js dans Coolify](/blogs/nextjs-logs-in-coolify)
- [Vercel Log Drains pour Next.js](/blogs/vercel-log-drains-nextjs)
