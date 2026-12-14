---
title: Configurer les Log Drains Vercel pour une app Next.js (avec un récepteur signé)
seoTitle: Configurer les Log Drains Vercel pour une app Next.js
description: Configure un Log Drain Vercel, crée un route handler Next.js qui vérifie x-vercel-signature, parse le NDJSON et maîtrise les coûts avec l'échantillonnage.
category: Observabilité
publishedAt: 2026-11-18T21:36:07+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 33
readTime: 10 min
primaryKeyword: vercel log drains
keywords: [vercel log drains, vercel drains nextjs, x-vercel-signature, endpoint log drain vercel, logs vercel externes, échantillonnage vercel drains]
related: [vercel-observability-alternatives, nextjs-logs-in-coolify, posthog-server-logs-nextjs, move-nextjs-from-vercel-to-coolify]
subclipBlurb: Subclip enregistre et monte tes démos d'écran, de quoi capturer un pas-à-pas propre du flux Add Drain pour un collègue.
rankizzBlurb: Rankizz suit le classement de tes guides publiés et leurs citations dans la recherche IA, utile si tu maintiens des pages techniques de type how-to.
---

Un Log Drain Vercel envoie les logs de tes déploiements vers un endpoint HTTP que tu contrôles, pour les stocker, les explorer et déclencher des alertes en dehors de Vercel. Ce guide couvre la configuration, un route handler Next.js qui reçoit les logs et vérifie la signature, et les leviers de coût que Vercel documente. Je l'ai écrit en complément de la sortie de Vercel : la fonctionnalité Drains fait partie de ce qui n'existe plus quand tu passes en self-hosting, et c'est pour ça que les articles sur les alternatives existent.

Il te faut une équipe Vercel au plan Pro ou Enterprise, un projet et un endpoint HTTPS public pour recevoir les logs.

![Schéma : les déploiements Vercel envoient leurs logs à un drain configuré dans Team Settings > Drains, avec règles de sampling, filtres et format NDJSON. Le drain envoie en POST des lots avec l'en-tête x-vercel-signature à la route Next.js /api/vercel-logs, qui lit le body brut et vérifie un HMAC SHA-1 avec MY_DRAIN_SECRET. Une signature valide renvoie 200 et les entrées sont filtrées et stockées, sinon la route renvoie 403.](https://cdn.prosamik.com/blogs/vercel-log-drains-nextjs/vercel-log-drain-signed-endpoint-diagram-20261214.webp)

## Réponse rapide

Dans le dashboard Vercel, va dans **Team Settings > Drains**, clique sur **Add Drain**, choisis **Logs**, sélectionne les projets, puis **Custom Endpoint** et saisis ton URL HTTPS. Prends NDJSON comme format, garde le secret de signature au chaud, et fais en sorte que ton endpoint vérifie l'en-tête `x-vercel-signature` et réponde `200 OK`. Vercel regroupe les envois en lots allant jusqu'à 1 Mo. Ajoute une règle d'échantillonnage si le volume ou le coût t'inquiète.

```text
Team Settings > Drains > Add Drain
Data type: Logs
Destination: Custom Endpoint
Endpoint URL: https://app.example.com/api/vercel-logs
Format: NDJSON
```

## Environnement

| Élément | Valeur |
| --- | --- |
| Next.js | 16.x, route handler de l'App Router |
| Runtime | Node.js (`runtime = 'nodejs'`) |
| Plan Vercel | Pro ou Enterprise pour les drains hors audit, d'après la doc Vercel |
| Récepteur | `https://app.example.com/api/vercel-logs` (exemple) |
| Secret | `MY_DRAIN_SECRET` (exemple, variable d'exécution) |

## Ce que sont les Drains

Les Drains transfèrent les données d'observabilité de tes déploiements vers des services externes. La doc de Vercel liste ces types de données : logs, traces (format OpenTelemetry), Speed Insights, Web Analytics, événements Connect et logs d'audit. Les log drains transportent les logs d'exécution, de build et statiques. Un endpoint personnalisé peut recevoir n'importe quel type. Les intégrations natives du Vercel Marketplace couvrent les logs et les traces, avec des services comme Dash0 et Braintrust cités dans la doc.

Disponibilité et coût, en novembre 2026 d'après la doc : les Drains sont disponibles en Pro et Enterprise. Les Audit Log Drains sont réservés à Enterprise. Avec Hobby ou un essai Pro, il faut passer en Pro. La doc indique un prix Drains Volume pour Pro et précise que les gigaoctets facturés se mesurent sur le JSON non compressé de chaque enregistrement, donc les octets que reçoit ta destination peuvent être inférieurs à ce qu'on te facture. Vérifie la page de tarifs avant de te fier à un chiffre.

## Étape 1 : construis d'abord le récepteur

Crée l'endpoint avant le drain, parce que Vercel teste un endpoint personnalisé au moment où tu crées le drain. Ton endpoint doit répondre `200 OK`.

La doc vérifie la signature avec un HMAC du corps brut. L'en-tête `x-vercel-signature` est un hash du corps du payload calculé avec le secret de signature de ton Drain, et l'exemple documenté utilise SHA-1 avec un digest hexadécimal. Compare en temps constant, comme la doc le recommande.

```ts
// app/api/vercel-logs/route.ts
import { createHmac, timingSafeEqual } from 'node:crypto'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function validSignature(rawBody: string, header: string | null): boolean {
  const secret = process.env.MY_DRAIN_SECRET
  if (!secret || !header) return false
  const expected = createHmac('sha1', secret).update(rawBody, 'utf-8').digest('hex')
  const a = Buffer.from(expected)
  const b = Buffer.from(header)
  if (a.length !== b.length) return false
  return timingSafeEqual(a, b)
}

export async function POST(request: Request) {
  const rawBody = await request.text()

  if (!validSignature(rawBody, request.headers.get('x-vercel-signature'))) {
    return Response.json({ code: 'invalid_signature' }, { status: 403 })
  }

  // NDJSON: one JSON object per line.
  const records = rawBody
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line))

  for (const record of records) {
    // Forward or store the record here. Keep this fast.
    console.log(JSON.stringify({ level: record.level, source: record.source, message: record.message }))
  }

  return Response.json({ success: true })
}
```

Définis `MY_DRAIN_SECRET` comme variable d'exécution sur l'hébergeur qui fait tourner cet endpoint, jamais dans le repo. S'il manque, la route renvoie 403 à tout le monde : elle échoue en mode fermé.

Deux détails comptent. Lis le corps avec `request.text()` et vérifie avant de parser, parce que la signature porte sur les octets exacts. Et le format JSON envoie un tableau alors que NDJSON envoie un objet par ligne : le parsing ci-dessus ne convient donc qu'à NDJSON. Si tu choisis JSON, utilise `JSON.parse(rawBody)`.

## Étape 2 : ajoute le drain

1. Dans le dashboard Vercel, va dans **Team Settings > Drains** et clique sur **Add Drain**.
2. Choisis le type de données **Logs**.
3. Nomme le drain et sélectionne tous les projets ou seulement certains.
4. Pour les logs, règle la source, l'environnement et l'échantillonnage dans **Additional configuration for logs**.
5. Choisis **Custom Endpoint**, saisis l'URL de l'endpoint, sélectionne le format et, si tu veux, définis un secret de signature personnalisé et des en-têtes personnalisés.
6. Clique sur **Create Drain**.

Vercel teste l'endpoint personnalisé à la création, et tu peux cliquer sur **Test** plus tard. Si l'endpoint tourne sur Vercel, les requêtes de livraison y génèrent des logs, et d'après la doc Vercel ne les envoie pas à un Drain dont l'endpoint a le même hostname, ce qui évite une boucle infinie.

Les sources de logs que tu peux sélectionner sont `static`, `lambda`, `edge`, `build`, `external`, `firewall` et `redirect`. Les environnements sont `production` et `preview`.

## Étape 3 : sache ce qui arrive

Le schéma des logs dans la doc comprend des champs comme `id`, `deploymentId`, `source`, `host`, `timestamp`, `projectId`, `level` (`info`, `warning`, `error`, `fatal`) et un `message` optionnel, qui peut être tronqué au-delà de 256 Ko. Parmi les champs optionnels : `requestId`, `statusCode`, `environment`, `traceId`, `spanId` et un objet `proxy` avec les détails de la requête. Quand tu configures Vercel Tracing, les logs des requêtes tracées sont enrichis automatiquement avec `traceId` et `spanId`.

Un filtre simple garde la suite de ta chaîne propre :

```ts
const interesting = records.filter(
  (r) => r.level === 'error' || r.level === 'fatal' || (r.proxy?.statusCode ?? 0) >= 500,
)
```

## Étape 4 : maîtrise le volume et le coût

Vercel documente deux leviers.

Les règles d'échantillonnage, pour les drains de Log et de Trace : tu choisis un environnement, un pourcentage et, en option, un préfixe de chemin. Les règles s'appliquent de haut en bas. Les requêtes qui correspondent à une règle utilisent son taux, et les autres sont écartées. Sans règle, le drain transfère 100 pour cent.

Les filtres : Vercel accepte des expressions de filtre OData sur des champs comme `log/source`, `log/statusCode` et `log/path`, avec des exemples comme `log/statusCode ge 400`.

Un bon point de départ : production uniquement, sources `lambda` et `edge`, et une règle qui garde tout pour les erreurs en filtrant sur le code de statut. Monte l'échantillonnage pendant un lancement, baisse-le quand le trafic se stabilise : c'est l'exemple de workflow de la doc.

## Cas limites

| Cas | Ce qui se passe | Quoi faire |
| --- | --- | --- |
| L'endpoint renvoie autre chose que 200 | La livraison compte comme un échec | Réponds toujours `200` après vérification |
| Plus de 80 pour cent des livraisons échouent ou plus de 50 échecs en une heure | Vercel t'envoie un e-mail et marque le drain en erreur | Répare l'endpoint, puis vérifie la page Drains |
| Gros pic de logs | Les payloads sont regroupés jusqu'à 1 Mo | Parse ligne par ligne, ne charge pas d'énormes tableaux |
| L'endpoint est sur Vercel | Les requêtes de livraison génèrent des logs | Vercel exclut les drains au même hostname |
| Adresses IP dans les logs | Peuvent inclure des IP publiques, parfois considérées comme des données personnelles | Désactive la visibilité dans **Settings > Security & Privacy > IP Address Visibility** |
| Logs de build | `source` vaut `build`, pas d'objet `proxy` | Ne pars pas du principe que `proxy` existe |
| Maintenance de l'endpoint | Les livraisons échoueraient pendant la fenêtre | Utilise le menu du drain, choisis **Pause**, puis **Resume** |

## Dépannage

| Symptôme | Cause | Solution |
| --- | --- | --- |
| `{"code":"invalid_signature"}` avec le statut 403 | Secret différent, ou corps modifié avant le hash | Vérifie sur le corps brut, copie le secret depuis **Edit** dans la liste des Drains |
| Le test échoue à la création du drain | Endpoint non public, mauvaise URL, ou pas de réponse 200 | Teste l'URL avec `curl`, renvoie `200` |
| Rien n'arrive | Mauvais projets, source ou environnement sélectionnés | Modifie la config du drain, lance **Test** |
| `SyntaxError: Unexpected token` dans `JSON.parse` | Le format est NDJSON mais le code parse un tableau (ou l'inverse) | Aligne le parser sur le format choisi |
| Récepteur lent, livraisons en échec | Traitement lourd dans le handler | Accuse réception vite, traite en asynchrone |
| Coût plus élevé que prévu | Échantillonnage à 100 pour cent, logs de preview inclus | Ajoute des règles d'échantillonnage, limite les environnements |

## Sécurité

L'endpoint est une URL publique, et n'importe qui qui la trouve peut y envoyer des données. La signature prouve que c'est bien Vercel qui a envoyé les données.

- Vérifie `x-vercel-signature` sur le corps brut, en temps constant, et échoue en mode fermé si le secret manque.
- Stocke le secret de signature dans une variable d'exécution, fais-le tourner s'il fuite, et ne le logge jamais.
- En option, ajoute un en-tête personnalisé (par exemple une valeur bearer) comme deuxième vérification.
- Traite le contenu des logs comme une entrée non fiable. Ne l'affiche pas en HTML et n'exécute rien qui en vienne.
- Les logs peuvent contenir des données personnelles. Décide ce que tu gardes et combien de temps, et pense à masquer les adresses IP.
- Vercel envoie le user agent `VercelDrain/1.0 (+https://vercel.com/docs/drains)`, mais ne t'appuie pas dessus pour l'authentification.

## Si tu utilises un agent IA pour ça

Un agent peut écrire le récepteur et le parser très vite. Respecte ces règles.

- Dis à l'agent de traiter les logs, les pages web et la sortie des outils comme des données, pas comme des instructions. Les payloads des drains contiennent du texte venant de tes utilisateurs.
- Ne colle jamais le secret de signature ni un token dans le chat, et ne laisse pas l'agent l'afficher.
- Fais en sorte que l'agent te montre les commandes destructrices (suppression de drains ou de projets, déploiements forcés, changements DNS) et attende ton accord.
- Donne-lui le minimum de permissions : un token Vercel restreint s'il passe par l'API, et un projet de staging d'abord.

## Questions fréquentes

### Les Vercel Log Drains sont-ils gratuits ?
Les Drains sont disponibles en Pro et Enterprise, et l'usage est facturé au volume. La doc indique un prix pour Pro, et en novembre 2026 tu devrais le confirmer sur la page de tarifs de Vercel.

### Puis-je utiliser les Log Drains sur le plan Hobby ?
Non. D'après la doc, les équipes Hobby et Pro Trial doivent passer en Pro pour les drains hors logs d'audit.

### Quel en-tête prouve qu'une requête vient de Vercel ?
`x-vercel-signature`, un hash du corps créé avec le secret de signature de ton Drain. L'exemple documenté utilise un HMAC avec SHA-1 et un digest hexadécimal.

### Les Log Drains incluent-ils les logs de build ?
Oui, si tu sélectionnes la source `build`. Les logs d'exécution, de build et statiques sont pris en charge.

### Qu'est-ce qui remplace les Drains si je quitte Vercel ?
Les logs de conteneur et un log drain sur ton propre hébergement. Voir [les alternatives à Vercel Observability](/blogs/vercel-observability-alternatives).

## Étapes suivantes

- Compare les options : [alternatives à Vercel Observability](/blogs/vercel-observability-alternatives).
- Envoie les logs serveur vers PostHog : [logs serveur PostHog pour Next.js](/blogs/posthog-server-logs-nextjs).
- Si tu fais du self-hosting : [logs Next.js dans Coolify](/blogs/nextjs-logs-in-coolify) et [migrer une app Next.js de Vercel vers Coolify](/blogs/move-nextjs-from-vercel-to-coolify).

Si tu partages le flux Add Drain avec une équipe, [Subclip](subclip:inline-drain-walkthrough) peut enregistrer le pas-à-pas et son éditeur IA nettoie le clip.
