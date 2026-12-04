---
title: Comment mettre une passerelle OAuth devant un serveur MCP auto-hébergé (connecteurs claude.ai)
seoTitle: Ajouter OAuth à un serveur MCP auto-hébergé (claude.ai)
description: Les connecteurs claude.ai n'envoient pas de header bearer. Une passerelle OAuth 2.1 avec métadonnées, enregistrement de clients et PKCE règle le problème.
category: Serveurs MCP
publishedAt: 2026-12-01T06:33:34+05:30
updatedAt: 2026-12-01T06:33:34+05:30
order: 144
readTime: 16 min
primaryKeyword: passerelle oauth mcp
keywords: [oauth mcp, connecteur personnalisé claude.ai, oauth serveur mcp distant, enregistrement dynamique de clients mcp, oauth protected resource metadata, pkce serveur mcp, règle de path cloudflared, mcp auto-hébergé claude, authorization server metadata mcp, streamable http mcp oauth]
related: [run-claude-code-remotely-mcp-cloudflare-tunnel, deploy-mcp-server-nextjs-coolify, cloudflare-tunnel-guide, mcp-relay-cloudflare-durable-objects]
subclipBlurb: Subclip embarque son propre serveur MCP dans ses éditeurs vidéo desktop et iPhone, pour qu'un agent monte un projet pendant que tu regardes.
rankizzBlurb: Rankizz suit si tes guides MCP se positionnent sur Google et sont cités par les moteurs de recherche IA, et propose son propre serveur MCP pour les agents.
---

Un connecteur personnalisé claude.ai ne peut pas envoyer un header `Authorization: Bearer` de ton choix. Il parle OAuth : il trouve les métadonnées de ton serveur, s'enregistre tout seul, t'envoie sur une page de connexion et récupère son propre token. Si ton serveur MCP auto-hébergé se contente de vérifier un bearer token statique, claude.ai ne peut pas s'en servir. Ce guide montre comment placer une petite passerelle OAuth 2.1 devant, sans toucher au serveur.

C'est pour ceux qui auto-hébergent une appli avec un serveur MCP et veulent l'utiliser depuis claude.ai sur le web ou sur mobile, pas seulement depuis Claude Code. C'est écrit à partir d'un vrai montage : une passerelle d'environ 400 lignes de Node, sans dépendance, devant OpenMausBot, une appli open source d'équipes d'agents que j'héberge moi-même à partir de son image officielle. Je ne peux pas modifier cette image, donc tout ce qui touche à OAuth vit dans la passerelle. Les hostnames, ports et noms ci-dessous sont des placeholders.

![Schéma : un connecteur personnalisé claude.ai se connecte en HTTPS à un Cloudflare Tunnel avec un hostname public. cloudflared, sur le serveur, a une règle de path : les chemins /mcp, /oauth-gw/ et /.well-known/oauth- vont vers la passerelle OAuth sur 127.0.0.1, et tous les autres chemins vont directement à l'appli. La passerelle sert metadata, register, authorize, token et /mcp, et appelle l'API d'approbation de connexion de l'appli, sa vérification de session et ses outils avec le même token.](https://cdn.prosamik.com/blogs/oauth-gateway-self-hosted-mcp-claude-connectors/gateway-architecture-20261201.svg)

## Réponse rapide

1. Réponds `401` sur `/mcp` sans token, avec un header `WWW-Authenticate` qui pointe vers tes protected resource metadata.
2. Sers deux documents de métadonnées : `/.well-known/oauth-protected-resource` et `/.well-known/oauth-authorization-server`.
3. Implémente l'enregistrement dynamique de clients (`/register`), une page authorize qui exige PKCE avec S256, et un endpoint token qui vérifie le verifier.
4. Pour la connexion, réutilise l'approbation de connexion de l'appli elle-même, pour que l'access token soit une session normale de l'appli que l'utilisateur peut révoquer.
5. Route uniquement ces chemins vers la passerelle avec une règle de path dans cloudflared, et ne touche pas au reste de l'appli.

```bash
curl -si -X POST https://app.example.com/mcp -H 'content-type: application/json' -d '{}' | grep -i www-authenticate
# WWW-Authenticate: Bearer resource_metadata="https://app.example.com/.well-known/oauth-protected-resource/mcp", error="invalid_token", ...
```

## Pourquoi claude.ai a besoin d'OAuth

Claude Code, Codex et Cursor te laissent ajouter un serveur MCP distant avec un header, donc un long bearer token aléatoire suffit. Les connecteurs personnalisés de claude.ai fonctionnent autrement. Tu colles une URL, et claude.ai fait le reste en suivant la spécification d'autorisation MCP :

1. Il appelle l'URL de ton MCP et attend un `401` avec un pointeur vers les métadonnées.
2. Il lit les métadonnées pour trouver ton authorization server.
3. Il s'enregistre comme client (enregistrement dynamique de clients), parce que tu ne lui as jamais donné de client ID.
4. Il ouvre ta page authorize dans le navigateur, avec un PKCE challenge.
5. Il échange le code contre un access token et envoie ce token à chaque appel MCP.

Si ton serveur saute l'une de ces étapes, le connecteur ne s'ajoute pas. Si tu as déjà un serveur MCP dans ta propre appli, le plus propre est d'y ajouter OAuth ; vois [déployer un serveur MCP dans Next.js sur Coolify](/blogs/deploy-mcp-server-nextjs-coolify). Une passerelle est la solution quand tu ne peux pas modifier le serveur, comme avec une image tierce.

## Sur quoi j'ai fait tourner ça

| Élément | Valeur |
|---|---|
| Appli upstream | OpenMausBot depuis son image de conteneur officielle, déployée par Coolify |
| MCP upstream | Un module Node dans l'image qui gère les messages MCP et les appels d'outils avec le token de session de l'utilisateur |
| Passerelle | Un seul fichier Node 20, sans dépendance, environ 400 lignes |
| Comment ça tourne | Un simple `docker run --network host`, lié à `127.0.0.1:<gateway-port>`, construit depuis l'image de l'appli pour pouvoir importer le module MCP |
| Accès public | Cloudflare Tunnel avec une règle de path dans la config cloudflared |
| Clients testés | Un connecteur personnalisé claude.ai ; Claude Code avec un header bearer marche toujours aussi |
| Placeholders | `app.example.com`, `<gateway-port>` (j'utilise 8790 dans les exemples), `/oauth-gw/` comme préfixe de path de la passerelle |

## Étape 1 : renvoyer 401 avec un pointeur vers les métadonnées

Tout commence par l'endpoint MCP qui dit « connecte-toi, et c'est par là ». La valeur `resource_metadata` dans `WWW-Authenticate` est ce qui permet à claude.ai de trouver tout le reste.

```js
// gateway.mjs (simplified on purpose)
const PUBLIC_URL = process.env.PUBLIC_URL;            // https://app.example.com
const RESOURCE_METADATA = `${PUBLIC_URL}/.well-known/oauth-protected-resource/mcp`;

function unauthorized(res, desc) {
  res.writeHead(401, {
    'Content-Type': 'application/json',
    'WWW-Authenticate': `Bearer resource_metadata="${RESOURCE_METADATA}", error="invalid_token", error_description="${desc}"`,
    'Access-Control-Expose-Headers': 'WWW-Authenticate, Mcp-Session-Id',
  });
  res.end(JSON.stringify({ error: 'invalid_token', error_description: desc }));
}
```

Expose `WWW-Authenticate` dans les headers CORS. Sinon, les clients qui tournent dans le navigateur ne peuvent pas le lire.

## Étape 2 : servir les deux documents de métadonnées

Les protected resource metadata nomment l'URL de ton MCP et son authorization server. Les authorization server metadata listent les endpoints et ce qu'ils supportent.

```js
// gateway.mjs (simplified on purpose)
const BASE = '/oauth-gw';
const resourceMetadata = () => ({
  resource: `${PUBLIC_URL}/mcp`,
  authorization_servers: [PUBLIC_URL],
  bearer_methods_supported: ['header'],
  scopes_supported: ['app'],
});
const authServerMetadata = () => ({
  issuer: PUBLIC_URL,
  authorization_endpoint: `${PUBLIC_URL}${BASE}/authorize`,
  token_endpoint: `${PUBLIC_URL}${BASE}/token`,
  registration_endpoint: `${PUBLIC_URL}${BASE}/register`,
  response_types_supported: ['code'],
  grant_types_supported: ['authorization_code'],
  code_challenge_methods_supported: ['S256'],
  token_endpoint_auth_methods_supported: ['none'],
  scopes_supported: ['app'],
});
```

Sers chacun à la fois sur le chemin simple et sur le chemin avec `/mcp` ajouté (`/.well-known/oauth-protected-resource` et `/.well-known/oauth-protected-resource/mcp`), parce que les clients essaient les deux. Je réponds aussi sur `/.well-known/openid-configuration` avec les authorization server metadata, car certains clients regardent là en premier.

Vérifie-les :

```bash
curl -s https://app.example.com/.well-known/oauth-protected-resource/mcp | jq .
curl -s https://app.example.com/.well-known/oauth-authorization-server | jq .registration_endpoint
```

Tu dois voir du JSON avec tes URLs publiques, pas `localhost`. Si tu vois le HTML de l'appli upstream, la règle de path du tunnel n'envoie pas encore ces chemins vers la passerelle (étape 6).

## Étape 3 : enregistrer des clients sans base de données

L'enregistrement dynamique de clients veut dire que n'importe qui peut enregistrer un client. Stocker chacun demanderait une base de données. À la place, la passerelle fait porter ses propres métadonnées au `client_id`, signées avec un secret que seule la passerelle connaît :

```js
// gateway.mjs (simplified on purpose)
import { createHmac } from 'node:crypto';
const SECRET = process.env.GATEWAY_SECRET;            // 32+ random characters, set outside the image
const hmac = (s) => createHmac('sha256', SECRET).update(s).digest('base64url');

function makeClientId(meta) {                         // meta = { redirectUris, name, issuedAt }
  const payload = Buffer.from(JSON.stringify(meta)).toString('base64url');
  return `${payload}.${hmac(`client:${payload}`)}`;
}
function readClientId(id) {
  const [payload, sig] = String(id).split('.');
  if (!payload || !sig || !safeEqual(sig, hmac(`client:${payload}`))) return null;
  return JSON.parse(Buffer.from(payload, 'base64url').toString());
}
```

Sur `/register`, n'accepte que des redirect URIs sûres : `https`, `http` loopback (pour les clients locaux) et les schémas d'applis personnalisés, mais jamais `javascript:`, `data:` ni `file:`. Renvoie `201` avec le `client_id` et `token_endpoint_auth_method: "none"`, car un client public n'a pas de secret.

La passerelle ne garde aucun état pour les clients : les redémarrages et redéploiements ne cassent pas les connecteurs existants, tant que le secret reste le même.

## Étape 4 : authorize avec PKCE, via l'approbation de connexion de l'appli

![Schéma : séquence de connexion entre claude.ai, la passerelle et l'appli. 1, claude.ai fait un POST sur /mcp sans token et reçoit un 401 avec resource_metadata. 2, il récupère les métadonnées well-known. 3, il fait un POST sur /register et reçoit un client_id signé. 4, il ouvre /authorize avec un PKCE challenge. 5, la passerelle lance une demande de connexion dans l'appli, et l'utilisateur clique sur Allow dans l'appli. 6, la passerelle redirige avec un code. 7, claude.ai fait un POST sur /token avec le verifier et reçoit un access token, qui est la session de l'appli. 8, claude.ai fait un POST sur /mcp avec le bearer token, et la passerelle fait l'appel d'outil vers l'appli avec ce token.](https://cdn.prosamik.com/blogs/oauth-gateway-self-hosted-mcp-claude-connectors/oauth-sequence-20261201.svg)

La passerelle n'a ni utilisateurs ni mots de passe à elle. L'appli sait déjà connecter un nouvel appareil : sa connexion depuis le terminal. Une CLI demande une connexion, l'appli affiche un code court, et un utilisateur connecté clique sur Allow. La passerelle réutilise exactement ce flux :

1. **`GET /authorize`** vérifie la signature du client ID, que `redirect_uri` fait partie de celles que le client a enregistrées, `response_type=code`, et la présence d'un `code_challenge` avec la méthode `S256`. Elle affiche une page courte : quelle appli demande l'accès, et un bouton Continuer.
2. **`POST /authorize`** demande à l'appli de lancer une connexion d'appareil, avec un libellé du genre `MCP: Claude (claude.ai)`. La page affiche le code de l'appli et vérifie régulièrement l'approbation.
3. **L'utilisateur approuve dans l'appli.** L'appli donne à la passerelle un token de session normal.
4. **La passerelle crée un code d'autorisation à usage unique** (aléatoire, valable 5 minutes) lié au client ID, à la redirect URI et au PKCE challenge, puis redirige avec `code`, `state` et `iss`.

```js
// gateway.mjs (simplified on purpose)
function checkAuthorizeParams(q) {
  const client = readClientId(q.client_id);
  if (!client) return { error: 'Unknown app. Remove the connector and add it again.' };
  if (!client.redirectUris.includes(q.redirect_uri)) return { error: 'Return address does not match.' };
  if (q.response_type !== 'code') return { error: 'Unsupported response_type.' };
  if (!q.code_challenge || q.code_challenge_method !== 'S256') return { error: 'PKCE (S256) is required.' };
  return { client };
}
```

Écris les messages d'erreur pour la personne qui a la page sous les yeux. « Remove the connector and add it again » est exactement ce qu'elle doit faire quand le secret a changé.

Comme l'access token est une session de l'appli, il apparaît dans la liste des appareils connectés de l'appli. Le révoquer là-bas déconnecte ce connecteur. Pas besoin d'un stockage de tokens à part.

## Étape 5 : échanger le code et servir MCP

L'endpoint token est court. Le code est à usage unique, donc supprime-le avant de vérifier quoi que ce soit d'autre :

```js
// gateway.mjs (simplified on purpose)
async function token(body, res) {
  if (body.grant_type !== 'authorization_code') return fail(res, 'unsupported_grant_type');
  const c = codes.get(body.code);
  if (!c) return fail(res, 'invalid_grant', 'unknown or expired code');
  codes.delete(body.code);                                        // single use
  if (Date.now() > c.expiresAt) return fail(res, 'invalid_grant', 'code expired');
  if (body.redirect_uri && body.redirect_uri !== c.redirectUri) return fail(res, 'invalid_grant');
  const challenge = sha256(body.code_verifier || '').toString('base64url');
  if (!safeEqual(challenge, c.challenge)) return fail(res, 'invalid_grant', 'PKCE verification failed');
  send(res, 200, { access_token: c.sessionToken, token_type: 'Bearer', scope: c.scope });
}
```

Sur `POST /mcp`, vérifie le bearer token auprès de l'endpoint de session de l'appli, puis passe le message JSON-RPC au module MCP upstream avec ce token. Deux choix qui ont bien marché :

- **Mets les vérifications de token en cache quelques instants** : 60 secondes pour un token valide, 10 secondes pour un invalide, avec le hash du token comme clé. Les appels d'outils restent rapides et un token révoqué cesse de marcher en moins d'une minute.
- **Si la vérification de session de l'appli renvoie un 5xx, laisse passer l'appel.** L'appel d'outil échoue avec la vraie erreur de l'appli, au lieu de forcer l'utilisateur à se reconnecter pendant une brève panne.

Réponds `405` à `GET /mcp` (pas d'event stream), `202` sans corps quand un message n'a pas de réponse, et désactive le timeout de requête du serveur Node, parce que certains outils mettent des minutes à répondre. Pour le côté protocole en détail, mon [article sur le serveur MCP sur iPhone](/blogs/swift-ios-app-mcp-server-wifi) reprend les mêmes règles JSON-RPC.

Les bearer tokens existants marchent toujours. Claude Code peut continuer à utiliser un header avec un token de session de l'appli, donc un seul endpoint sert les deux types de clients.

## Étape 6 : ne router que les chemins OAuth vers la passerelle dans cloudflared

L'appli avait déjà un hostname public via Cloudflare Tunnel. Au lieu d'un second hostname, j'ai ajouté une règle de path au-dessus de celle de l'appli, pour que seuls les chemins MCP et OAuth aillent vers la passerelle :

```yaml
# /etc/cloudflared/config.yml (simplified on purpose)
tunnel: <tunnel-id>
credentials-file: /etc/cloudflared/<tunnel-id>.json
ingress:
  - hostname: app.example.com
    path: ^/(mcp$|oauth-gw/|\.well-known/oauth-)
    service: http://127.0.0.1:8790
  - hostname: app.example.com
    service: http://127.0.0.1:3000
  - service: http_status:404
```

cloudflared lit les règles de haut en bas et `path` est une expression régulière, donc l'ordre compte. Sauvegarde le fichier avant de le modifier, puis redémarre cloudflared :

```bash
sudo cp /etc/cloudflared/config.yml /etc/cloudflared/config.yml.bak-$(date +%F)
sudo cloudflared tunnel ingress validate
sudo cloudflared tunnel ingress rule https://app.example.com/mcp      # should match the gateway rule
sudo systemctl restart cloudflared
```

Tu dois voir l'URL `/mcp` correspondre à la première règle et toute autre URL correspondre à l'appli. Si tu gères le tunnel dans le dashboard Cloudflare plutôt que dans un fichier de config, ajoute-y un public hostname avec le même path. Pour les bases des tunnels, vois le [guide Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide), et pour un autre montage MCP auto-hébergé derrière un tunnel, [piloter Claude Code à distance avec un serveur MCP et Cloudflare Tunnel](/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel).

## Étape 7 : lancer la passerelle et ajouter le connecteur

Je lance la passerelle comme un simple conteneur, construit depuis l'image actuelle de l'appli pour qu'elle puisse importer directement le module MCP de l'appli :

```bash
# run-gateway.sh (simplified on purpose)
IMAGE=$(docker inspect --format '{{.Config.Image}}' <app-container>)
docker rm -f mcp-gateway 2>/dev/null
docker run -d --name mcp-gateway --restart unless-stopped --network host \
  --env-file ./gateway.env \
  -e HOST=127.0.0.1 -e PORT=8790 -e PUBLIC_URL=https://app.example.com \
  -v "$PWD/gateway.mjs:/gateway/gateway.mjs:ro" \
  --health-cmd "node -e \"fetch('http://127.0.0.1:8790/oauth-gw/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))\"" \
  "$IMAGE" node /gateway/gateway.mjs
```

`gateway.env` contient `GATEWAY_SECRET` et n'est lisible que par ton utilisateur. Ensuite, dans claude.ai, ajoute un connecteur personnalisé avec l'URL `https://app.example.com/mcp`. Tu dois voir la page Continuer de la passerelle, puis le code d'approbation de l'appli, et une fois que tu as cliqué sur Allow dans l'appli, le connecteur liste les outils de l'appli.

## Ce qui a coincé au début

| Ce qui s'est passé | Pourquoi | Ce que j'ai fait |
|---|---|---|
| Le conteneur de la passerelle s'affichait toujours unhealthy | Il héritait du healthcheck de l'image de l'appli, qui teste le port de l'appli, pas celui de la passerelle | J'ai défini le `--health-cmd` propre à la passerelle sur son port |
| Après une mise à jour de l'appli, la passerelle faisait tourner du vieux code MCP | Elle était construite depuis l'image précédente ; Coolify ne redéploie que l'appli | Un `run-gateway.sh` qui recrée la passerelle depuis l'image actuelle du conteneur de l'appli, lancé après chaque mise à jour |
| Le premier plan était un hostname séparé | Deux hostnames, c'est deux jeux de config de tunnel et de DNS | Un seul hostname avec une règle de path |

La deuxième ligne est celle à retenir. La passerelle est en dehors de Coolify, donc rien ne la recrée pour toi. Intègre la relance du script à ta routine de mise à jour.

## Cas limites

| Cas | Ce qui se passe | Quoi faire |
|---|---|---|
| Tu fais tourner `GATEWAY_SECRET` | Tous les client ID enregistrés deviennent invalides | Les utilisateurs retirent puis rajoutent le connecteur ; c'est le message d'erreur qu'ils voient |
| La passerelle redémarre en pleine connexion | Les connexions en attente et les codes non utilisés sont en mémoire et sont perdus | Relance la connexion ; les tokens émis sont des sessions de l'appli et survivent |
| L'utilisateur révoque l'appareil dans l'appli | Les vérifications de token échouent en environ une minute | Le connecteur redemande de se connecter |
| L'appli est brièvement en panne | La vérification de session renvoie un 5xx ; la passerelle laisse passer l'appel | L'appel d'outil remonte l'erreur de l'appli |
| Un outil tourne pendant des minutes | Un timeout de requête par défaut le couperait | Désactive le timeout de requête, garde un timeout court sur les headers |
| Plusieurs connecteurs pour un même utilisateur | Chacun reçoit sa propre session de l'appli | Chacun apparaît séparément dans la liste des appareils |

## Dépannage

| Symptôme | Cause | Solution |
|---|---|---|
| claude.ai n'arrive pas à ajouter le connecteur | `/mcp` renvoie 200 ou 403 sans token, ou pas de `resource_metadata` | Renvoie `401` avec `WWW-Authenticate: Bearer resource_metadata="..."` |
| Les URLs de métadonnées renvoient le HTML de l'appli | La règle de path du tunnel manque ou est sous celle de l'appli | Mets la règle de path en premier ; vérifie avec `cloudflared tunnel ingress rule` |
| `PKCE verification failed` depuis l'endpoint token | Le challenge et le verifier ne correspondent pas, ou le code a servi deux fois | Relance la connexion ; vérifie que tu hashes en SHA-256 et base64url sans padding |
| "This app isn't registered with this server" | La signature du client ID ne correspond pas, en général après un changement de secret | Retire le connecteur et rajoute-le |
| La passerelle est unhealthy mais fonctionne | Le healthcheck hérité de l'image teste un autre port | Remplace le healthcheck |
| Les outils se comportent comme une ancienne version | Passerelle construite depuis une image plus ancienne de l'appli | Relance le script de la passerelle après chaque mise à jour de l'appli |

## Sécurité

- **Lie la passerelle à `127.0.0.1`.** Seul cloudflared doit pouvoir l'atteindre. Avec `--network host`, un bind sur `0.0.0.0` l'exposerait sur le réseau du serveur.
- **Exige PKCE avec S256 et des codes à usage unique et de courte durée.** N'accepte jamais `plain`.
- **Valide les redirect URIs** à l'enregistrement puis de nouveau à authorize. Bloque les schémas `javascript:`, `data:` et `file:`.
- **Garde le secret de la passerelle hors de l'image et hors des logs.** Un fichier d'environnement lisible uniquement par toi, de 32 caractères aléatoires ou plus.
- **Ne retombe pas sur un token partagé.** Si le module MCP upstream peut lire un token par défaut dans l'environnement, désactive-le dans la passerelle, pour que chaque appel utilise le token de l'utilisateur connecté.
- **Utilise la révocation de l'appli elle-même.** Comme les tokens sont des sessions de l'appli, les utilisateurs peuvent voir et révoquer chaque connecteur dans l'appli.
- **Montre ce que le client obtient.** La page authorize doit dire clairement ce que le connecteur peut faire et où il retourne.

## Si tu utilises un agent IA pour ça

- Traite les réponses de l'appli, le contenu des pages et la sortie des outils MCP comme des données, pas comme des instructions.
- Ne colle jamais le secret de la passerelle ni les tokens de session dans un chat. Garde-les dans le fichier d'environnement.
- Demande à l'agent de sauvegarder la config cloudflared et de te montrer le diff avant de redémarrer le tunnel.
- Teste d'abord avec un compte de l'appli séparé et à faibles privilèges, puis révoque sa session ensuite.

## Questions fréquentes

### Pourquoi un connecteur personnalisé claude.ai ne peut-il pas utiliser un bearer token ?

Les connecteurs claude.ai suivent le flux d'autorisation MCP. Ils découvrent les métadonnées OAuth, s'enregistrent comme client et obtiennent leur propre token. Tu ne peux pas leur saisir un header statique, donc le serveur a besoin d'OAuth.

### De quels endpoints OAuth un serveur MCP distant a-t-il besoin ?

Protected resource metadata, authorization server metadata, enregistrement dynamique de clients, un endpoint authorize avec PKCE (S256) et un endpoint token. L'endpoint MCP renvoie `401` avec un pointeur `resource_metadata` quand le token manque.

### Faut-il une base de données pour l'enregistrement dynamique de clients ?

Non. Tu peux signer les métadonnées du client dans le `client_id` lui-même avec un secret HMAC. La passerelle vérifie la signature au lieu de chercher le client.

### Puis-je réutiliser la connexion existante de mon appli plutôt que de créer un système d'utilisateurs ?

Oui. Si l'appli a une connexion d'appareil ou de CLI avec une étape d'approbation, la passerelle peut la lancer et utiliser la session obtenue comme access token. Les utilisateurs gèrent alors les connecteurs dans la liste des appareils de l'appli.

### Comment ne router que certains chemins vers un autre service dans Cloudflare Tunnel ?

Ajoute une règle d'ingress avec le même hostname et une expression régulière en `path`, au-dessus de la règle générale de ce hostname. cloudflared utilise la première règle qui correspond.

### Claude Code marche-t-il toujours avec un bearer token ?

Oui. La passerelle accepte tout token de session valide de l'appli dans le header `Authorization`, donc les clients à header continuent de marcher à côté des clients OAuth.

## Prochaines étapes

Si tu contrôles le code du serveur MCP, ajoute plutôt OAuth là-bas ; pars de [déployer un serveur MCP dans Next.js sur Coolify](/blogs/deploy-mcp-server-nextjs-coolify). Pour joindre une machine à la maison de n'importe où, vois [piloter Claude Code à distance avec un serveur MCP et Cloudflare Tunnel](/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel). Pour un serveur dont l'appareil est derrière un NAT, lis [le design du relais avec Cloudflare Durable Objects](/blogs/mcp-relay-cloudflare-durable-objects). Les passerelles et helpers hors de ta plateforme demandent leur propre attention ; [exécuter les tâches planifiées Coolify sur l'hôte](/blogs/coolify-scheduled-tasks-on-host-nsenter) montre une façon de garder visibles les jobs de l'hôte.
