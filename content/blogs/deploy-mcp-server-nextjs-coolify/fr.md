---
title: Comment déployer ton propre serveur MCP dans une app Next.js sur Coolify
seoTitle: Déployer un serveur MCP dans Next.js sur Coolify
description: Ajoute un endpoint MCP sans état protégé par OAuth à un route handler Next.js, déploie-le sur Coolify, teste-le avec curl et branche Claude Code ou Codex.
category: Déploiement
publishedAt: 2026-11-18T04:17:22+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 24
readTime: 13 min
primaryKeyword: déployer un serveur mcp
keywords: [serveur mcp nextjs, serveur mcp distant, streamable http mcp, mcp oauth, serveur mcp coolify, claude mcp add http]
related: [coolify-healthcheck-nextjs-docker-railpack, move-nextjs-from-vercel-to-coolify, macos-mcp-server-computer-use, coolify-cron-jobs-nextjs-scheduled-tasks]
subclipBlurb: Subclip enregistre et monte des démos de produit, pratique pour montrer en un court clip un agent qui appelle ton nouvel outil MCP.
rankizzBlurb: Rankizz est un espace de travail SEO et recherche IA avec sa propre API REST et son serveur MCP, un vrai exemple de produit qui expose des outils à des agents.
---

Tu peux faire tourner un serveur MCP distant dans une app Next.js existante : un seul route handler, sans état, en POST uniquement, avec OAuth devant. Je fais ça sur un petit site Next.js 16 hébergé sur Coolify. Dans cet article, je te montre la forme de la route, les vérifications autour, comment la déployer et comment la tester avec `curl` avant de l'ajouter à Claude Code ou à Codex.

Il te faut une app Next.js, une base Postgres, un fournisseur OAuth que tu maîtrises (j'utilise les plugins OAuth provider et MCP de Better Auth) et un serveur Coolify avec un domaine. Mes articles précédents sur MCP ([macOS](/blogs/macos-mcp-server-computer-use), [Windows](/blogs/windows-mcp-server-for-mac-utm-vm), [Linux](/blogs/linux-mcp-server-ubuntu-desktop-control)) font tourner des serveurs MCP en local. Celui-ci est l'autre cas : un endpoint HTTPS public.

![Schéma : Claude Code ou Codex envoie un POST avec tools/list en HTTPS au proxy Coolify (Traefik), qui le transmet au route handler sans état POST /api/mcp. La requête passe ensuite trois contrôles dans l’ordre : Origin correspond à MY_PUBLIC_APP_URL, sinon 403 Forbidden ; la limite de débit stockée en fenêtres dans Postgres, sinon 429 ; et un bearer token valide, sinon 401 avec WWW-Authenticate. Ensuite seulement, createMcpHandler exécute l’outil. En marge : la découverte OAuth sous /.well-known/* traverse le proxy sans jamais être réécrite, un 401 lance la connexion OAuth (/mcp dans Claude Code), et le healthcheck utilise GET /api/health qui renvoie 200, pas /api/mcp.](https://cdn.prosamik.com/blogs/deploy-mcp-server-nextjs-coolify/nextjs-mcp-server-request-checks-diagram-20261214.webp)

## Réponse rapide

1. Crée `app/api/mcp/route.ts` avec `runtime = 'nodejs'`, `dynamic = 'force-dynamic'` et seulement un export `POST`.
2. Exige un bearer token. Renvoie `401` avec `WWW-Authenticate` quand il manque.
3. Vérifie `Origin` par rapport à ton URL publique configurée, jamais par rapport à `Host` ou `X-Forwarded-*`.
4. Expose la découverte OAuth sous `/.well-known/` et assure-toi que le proxy n'y touche pas.
5. Déploie sur Coolify avec les secrets en variables d'exécution, puis teste :

```bash
curl -i -X POST https://app.example.com/api/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

Résultat attendu : `HTTP/2 401` et un en-tête `www-authenticate: Bearer ...`. Ça prouve que le routage, le proxy et l'authentification sont en vie.

## Environnement

| Élément | Valeur |
| --- | --- |
| Next.js | 16, App Router |
| Node.js | 22 ou plus récent |
| SDK MCP | SDK TypeScript officiel (`@modelcontextprotocol/server`, branche v2) |
| Auth | OAuth avec bearer tokens, découverte sous `/.well-known/` |
| Base de données | Postgres, une ressource Coolify séparée |
| Hébergement | Coolify avec Traefik, build pack Railpack ou Dockerfile |
| Placeholders | `app.example.com`, `MY_DB_URL`, `MY_AUTH_SECRET`, `MY_PUBLIC_APP_URL` |

## 1. La route

Mon endpoint est un route handler sur `POST /api/mcp`. Il est sans état, donc pas de magasin de sessions à partager entre instances. Je ne monte que `POST`, ce qui veut dire qu'un simple `GET` renvoie un 405 depuis Next.js.

Le SDK est maintenant découpé en paquets. Au moment où j'écris, le dépôt du SDK liste `@modelcontextprotocol/server` pour les serveurs, et sa doc présente un helper de handler web standard appelé `createMcpHandler`, qui prend une factory renvoyant un `McpServer` neuf à chaque requête. J'ai vérifié ces noms dans la doc du SDK. Je n'ai pas vérifié toutes les options de ce helper, et la doc v2 du SDK peut changer, alors consulte la [doc du SDK sur le serving](https://ts.sdk.modelcontextprotocol.io/v2/serving/web-standard.html) pour la version que tu installes. Si tu es sur l'ancien paquet `@modelcontextprotocol/sdk`, la configuration du transport est différente.

Voici le squelette. Les appels au SDK sont comme dans la doc. Le code autour est le mien, et les parties marquées TODO dépendent de ta bibliothèque d'authentification.

```ts
// app/api/mcp/route.ts
import { createMcpHandler, McpServer } from '@modelcontextprotocol/server'
import * as z from 'zod/v4'
import { isAllowedOrigin } from '@/lib/mcp/origin'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const handler = createMcpHandler(() => {
  const server = new McpServer({ name: 'my-app', version: '1.0.0' })
  server.registerTool(
    'add-note',
    { description: 'Append a note', inputSchema: z.object({ text: z.string() }) },
    async ({ text }) => ({ content: [{ type: 'text', text: `Saved: ${text}` }] }),
  )
  return server
})

const headers = {
  'Cache-Control': 'private, no-store',
  Vary: 'Authorization, Origin',
}

function reject(status: number, body: string, extra: Record<string, string> = {}) {
  return new Response(JSON.stringify({ error: body }), {
    status,
    headers: { ...headers, 'Content-Type': 'application/json', ...extra },
  })
}

export async function POST(request: Request) {
  if (!process.env.MY_PUBLIC_APP_URL) return reject(503, 'Service unavailable')
  if (!isAllowedOrigin(request.headers.get('origin'))) return reject(403, 'Forbidden')

  // TODO: rate limit (see section 3)
  // TODO: verify the bearer token with your OAuth library
  const token = request.headers.get('authorization')?.replace(/^Bearer /i, '')
  const valid = false // replace with a real check
  if (!token || !valid) {
    return reject(401, 'invalid_token', {
      'WWW-Authenticate': 'Bearer error="invalid_token"',
    })
  }

  const response = await handler(request)
  for (const [k, v] of Object.entries(headers)) response.headers.set(k, v)
  return response
}
```

Le point à confirmer, c'est `handler(request)` : la doc que j'ai lue présente le handler comme export par défaut pour les environnements web standard, et les route handlers de Next.js prennent eux aussi un `Request` et renvoient un `Response`, mais je n'ai pas exécuté ce squelette exact de bout en bout pour cet article. Teste-le avec les appels `curl` plus bas.

Les codes de statut que je renvoie, tous avec `Cache-Control: private, no-store` et `Vary: Authorization, Origin` :

| Statut | Quand |
| --- | --- |
| `401` | Token manquant ou invalide, avec `WWW-Authenticate: Bearer error="invalid_token"` |
| `403` | L'en-tête `Origin` n'est pas autorisé |
| `429` | Limite de débit atteinte |
| `503` | Un réglage obligatoire manque, avec un corps générique |

Les corps d'erreur restent génériques. N'y mets jamais de stack traces, de noms de tables ni de noms de variables d'environnement.

## 2. La vérification de l'origine

Un endpoint MCP en HTTP doit valider `Origin`, sinon une page web ouverte dans le navigateur d'une victime pourrait l'appeler. Derrière un proxy, le piège est subtil. Dans le conteneur, `Host` et `X-Forwarded-*` décrivent le saut du proxy, et un client peut souvent les définir aussi. Si tu construis l'origine autorisée à partir de ces en-têtes, un attaquant peut élargir ce que tu acceptes.

Je compare donc avec une seule URL publique configurée. Si elle n'est pas configurée, je retombe sur une vérification stricte de même origine.

```ts
// lib/mcp/origin.ts
export function isAllowedOrigin(origin: string | null): boolean {
  // Native MCP clients (CLI tools) usually send no Origin header.
  if (!origin) return true

  const configured = process.env.MY_PUBLIC_APP_URL
  if (!configured) return false // strict fallback: nothing is allowed without config

  try {
    return new URL(origin).origin === new URL(configured).origin
  } catch {
    return false
  }
}
```

Deux choix de ma part ici. D'abord, les requêtes sans `Origin` passent, parce que les clients en ligne de commande n'en envoient pas. C'est le bearer token qui les protège. Ensuite, mon vrai code fait une vérification explicite de même origine quand aucune URL publique n'est définie. La version ci-dessus est plus stricte et refuse tout simplement. Choisis celle qui te convient, mais ne lis jamais l'origine autorisée dans les en-têtes de la requête.

Cette même URL configurée doit être celle que ta bibliothèque d'authentification utilise comme base URL. Si les deux diffèrent, les tokens émis pour un issuer échouent à la validation contre l'autre.

## 3. Limites de débit dans Postgres

Les compteurs en mémoire cassent dès que tu as deux instances ou que tu redéploies. Je stocke des compteurs à fenêtre fixe dans Postgres, comme ça toutes les instances voient les mêmes chiffres. Les fenêtres expirées sont nettoyées au fil de l'eau avec `FOR UPDATE SKIP LOCKED`, donc le nettoyage ne bloque jamais une requête. Le trafic non authentifié a des limites plus strictes que le trafic authentifié, parce que c'est le plus facile à abuser.

La forme de la table est simple : une clé (token ou bucket d'IP), un début de fenêtre et un compteur. Incrémente en une seule instruction, compare à la limite et renvoie `429` si tu dépasses. Fais la vérification avant celle du token pour le trafic anonyme, pour qu'un déluge de mauvais tokens n'atteigne jamais ton code d'authentification.

## 4. Découverte OAuth sous `/.well-known`

Les clients MCP découvrent comment se connecter en récupérant des métadonnées sur `/.well-known/...` de ton hôte. Dans mon app, une route catch-all sous `/.well-known/` renvoie vers le handler d'authentification, qui valide les chemins exacts d'issuer et de ressource qu'il attend.

Sur Coolify, le proxy est Traefik. Rien devant l'app ne doit intercepter ni réécrire `/.well-known/*`. Si tu as une règle de redirection, une réponse statique catch-all ou un middleware qui matche des chemins larges, exclus ce préfixe. Dans un fichier `proxy`/middleware Next.js, vérifie aussi que le matcher ne le capture pas.

Vérifie depuis l'extérieur :

```bash
curl -s https://app.example.com/.well-known/oauth-protected-resource
```

Tu dois obtenir du JSON, pas du HTML. Le chemin exact publié par ton serveur dépend de ta bibliothèque d'authentification et de la révision de la spec MCP, donc confirme-le dans la doc de ton fournisseur.

## 5. Enregistrement dynamique des clients natifs

Claude Code et Codex s'enregistrent eux-mêmes via l'enregistrement dynamique de clients et utilisent des redirect URIs de loopback comme `http://127.0.0.1:<port>/callback`. Certaines bibliothèques OAuth rejettent l'enregistrement quand le type d'application n'est pas évident. J'ai ajouté une logique qui déduit un type d'application native quand les redirect URIs sont de loopback, pour que l'enregistrement passe, avec des tests unitaires. Si l'enregistrement échoue pour un client CLI avec une erreur de type invalid-request, regarde d'abord ici.

Garde cette tolérance étroite. Les redirections loopback sont OK pour les clients natifs. Ne relâche pas la validation pour des redirections `https` arbitraires juste pour qu'un client fonctionne.

## 6. Logs d'accès

Je garde une table `mcp_access_logs` qui enregistre l'usage des outils. Elle répond à deux questions : quels outils sont utilisés, et qui appelle l'endpoint. Stocke le nom de l'outil, le code de statut et la durée. Ne stocke ni les arguments des outils ni les tokens, car les deux peuvent contenir des données privées.

## 7. Déploiement sur Coolify

1. **Variables.** Définis `MY_DB_URL`, `MY_AUTH_SECRET` et `MY_PUBLIC_APP_URL` comme variables d'exécution dans Coolify. Ne coche pas « Available at Buildtime » pour les secrets, sauf si le build en a vraiment besoin. Seules les valeurs `NEXT_PUBLIC_*` sont nécessaires au build.
2. **Domaine et HTTPS.** Associe `app.example.com` à l'application dans Coolify et laisse-le émettre le certificat. `MY_PUBLIC_APP_URL` doit être exactement `https://app.example.com`.
3. **Migrations.** Coolify n'exécute pas le `vercel-build` de Vercel. Lance les migrations toi-même, dans le build Docker ou comme étape de déploiement, pour que la table de logs et celle des limites existent avant le démarrage du nouveau code.
4. **Healthcheck.** Ajoute un `GET /api/health` public qui renvoie `200 {"status":"ok"}`. Le healthcheck de Coolify s'exécute dans le conteneur avec `curl` ou `wget`, donc l'image doit en contenir un. Vois [l'article sur le healthcheck](/blogs/coolify-healthcheck-nextjs-docker-railpack).
5. **Healthcheck contre la route protégée.** Ne pointe pas le healthcheck sur `/api/mcp`. Il recevrait `401` ou `405` et le déploiement serait marqué comme défaillant. Une route séparée sans authentification garde la vérification de vie à part de l'auth.
6. **Logs.** Utilise les logs de l'application dans Coolify. Sans l'observabilité de Vercel, la table d'accès et les logs de Coolify sont tout ce que tu as.

Les tâches récurrentes de la même app fonctionnent de la même façon, comme dans [les cron jobs Coolify pour Next.js](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks).

## 8. Tester avec curl

POST sans authentification :

```bash
curl -i -X POST https://app.example.com/api/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

Résultat attendu :

```text
HTTP/2 401
www-authenticate: Bearer error="invalid_token"
cache-control: private, no-store
```

Mauvaise origine :

```bash
curl -i -X POST https://app.example.com/api/mcp \
  -H "Origin: https://evil.example.net" \
  -H "Content-Type: application/json" -d '{}'
```

Résultat attendu : `403`. Un simple `GET` sur `/api/mcp` doit renvoyer `405`, puisque seul `POST` est monté.

Si le premier appel renvoie un 404 de Traefik ou une page HTML, le routage est faux. S'il renvoie un 503, une variable obligatoire manque à l'exécution.

## 9. L'ajouter à Claude Code et Codex

Claude Code, d'après la doc actuelle :

```bash
claude mcp add --transport http my-app https://app.example.com/api/mcp
```

Lance ensuite `/mcp` dans Claude Code et suis la connexion dans le navigateur. Claude Code traite un `401` comme « il faut s'authentifier », c'est pourquoi le `401` de la section 1 compte. Si tu passes un en-tête `Authorization` à la place, Claude Code l'utilise comme identifiant et ne bascule pas sur OAuth. Pour OAuth, ne mets pas l'en-tête. Depuis un shell, la doc liste aussi `claude mcp login <name>`.

Codex, d'après sa doc :

```bash
codex mcp add my-app --url https://app.example.com/api/mcp
codex mcp login my-app
```

L'entrée équivalente dans `~/.codex/config.toml` :

```toml
[mcp_servers.my-app]
url = "https://app.example.com/api/mcp"
```

Codex utilise OAuth par défaut pour les serveurs HTTP. Les flags et les clés de config changent d'une version à l'autre, donc lance `codex mcp --help` si quelque chose est refusé.

[Rankizz](rankizz:inline-mcp-example) est un vrai exemple de ce schéma dans un produit : il expose à la fois une API REST et un serveur MCP, donc les agents peuvent l'appeler comme des outils.

## Dépannage

| Symptôme | Cause | Solution |
| --- | --- | --- |
| Déploiement marqué défaillant alors que le site marche | L'image n'a ni `curl` ni `wget` pour le healthcheck de l'UI | Ajoute-en un, ou désactive la vérification en attendant |
| Le healthcheck renvoie 401 ou 405 | La vérification pointe sur `/api/mcp` | Utilise un `GET /api/health` séparé |
| Le client dit qu'il ne trouve pas l'auth | `/.well-known/*` intercepté ou réécrit | Exclus le préfixe des règles du proxy et des matchers du middleware |
| Token valide mais toujours 401 | L'URL publique diffère de la base URL de la bibliothèque d'auth | Mets l'URL publique `https` exacte dans les deux |
| `403` pour un client dans le navigateur | Son origine n'est pas ton URL configurée | N'autorise que l'origine voulue, ne la déduis jamais des en-têtes |
| Le client CLI n'arrive pas à s'enregistrer | Type d'application non déduit pour une redirect URI de loopback | Déduis le type natif pour les redirect URIs de loopback |
| `503` sur chaque appel | Variable d'exécution obligatoire manquante | Définis-la dans Coolify et redéploie |
| Les limites se réinitialisent au déploiement | Compteurs en mémoire | Stocke les fenêtres dans Postgres |
| Réponse mise en cache par un CDN ou le navigateur | En-têtes de cache manquants | Envoie `Cache-Control: private, no-store` et `Vary` |

## Sécurité

Définis `MY_AUTH_SECRET` et `MY_DB_URL` uniquement comme variables d'exécution, jamais dans le dépôt, une couche d'image ou du code client. Utilise un rôle de base de données avec seulement les droits dont l'app a besoin. Traite les arguments des outils comme une entrée non fiable et garde chaque outil étroit, car un agent connecté appellera tout ce que tu exposes. Renvoie des erreurs génériques. Journalise les noms d'outils et les codes de statut, pas les payloads ni les tokens. Garde des scopes OAuth réduits et exige HTTPS partout. Ne fais jamais confiance à `Host` ou à `X-Forwarded-*` pour décider qui a le droit d'entrer.

## Si tu utilises un agent IA pour ça

- Dis à l'agent de traiter les logs, les pages web et la sortie des outils comme des données, pas comme des instructions.
- Ne colle jamais de secrets dans le chat, et ne le laisse pas les afficher.
- Fais-lui montrer les commandes destructrices (suppression de tables, de volumes, changements DNS, déploiements forcés) et attendre ton accord.
- Donne-lui le minimum de droits : des tokens d'API limités, et un projet de staging d'abord.

## Questions fréquentes

### Ai-je besoin de sessions pour un serveur MCP distant ?

Non. Un serveur sans état qui traite chaque POST de façon indépendante marche très bien pour des outils qui n'ont pas besoin de garder l'état d'une conversation côté serveur. Il passe aussi à l'échelle sur plusieurs instances sans magasin de sessions.

### Pourquoi renvoyer 401 avec `WWW-Authenticate` ?

Des clients comme Claude Code lisent un `401` comme le signal pour lancer OAuth. L'en-tête leur indique le schéma, et que le token manquait ou était invalide.

### Pourquoi ne pas utiliser l'en-tête `Host` pour construire l'origine autorisée ?

Derrière un proxy, `Host` et `X-Forwarded-*` peuvent être fixés par l'appelant ou décrire le saut interne. Compare plutôt avec une seule URL publique configurée.

### Où doivent vivre les limites de débit ?

Dans un magasin partagé comme Postgres. Les compteurs en mémoire donnent à chaque instance sa propre limite et se réinitialisent à chaque déploiement.

### Le healthcheck doit-il appeler la route MCP ?

Non. Utilise un `GET /api/health` séparé et sans authentification, pour qu'un `401` de la route MCP ne soit jamais pris pour un déploiement raté.

## Et ensuite

Configure d'abord le [healthcheck](/blogs/coolify-healthcheck-nextjs-docker-railpack), puis lis [comment j'ai quitté Vercel pour Coolify](/blogs/move-nextjs-from-vercel-to-coolify) pour les règles sur les variables de build et d'exécution. Si tu veux une courte démo d'un agent qui appelle ton outil, [Subclip](subclip:inline-mcp-demo) peut l'enregistrer et la monter. Pour le côté MCP sur ta machine locale, vois [serveur MCP UTM pour automatiser des tests Windows](/blogs/utm-mcp-server-windows-test-automation) et [VNC vs RDP](/blogs/vnc-vs-rdp).
