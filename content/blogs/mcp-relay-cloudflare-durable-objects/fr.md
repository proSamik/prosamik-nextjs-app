---
title: Comment concevoir un relais cloud pour un serveur MCP hébergé sur un appareil avec Cloudflare Durable Objects
seoTitle: Relais MCP avec Cloudflare Durable Objects : le plan
description: Un plan pour joindre le serveur MCP d'une appli mobile de partout : un Durable Object par appareil, un WebSocket sortant et OAuth 2.1 pour Claude et ChatGPT.
category: Serveurs MCP
publishedAt: 2026-12-01T02:11:55+05:30
updatedAt: 2026-12-01T02:11:55+05:30
order: 90
readTime: 15 min
primaryKeyword: relais mcp durable objects
keywords: [relais mcp, cloudflare durable objects mcp, serveur mcp distant pour appareil, websocket hibernation durable object, connecteur mcp oauth 2.1, connecteur mcp chatgpt, connecteur personnalisé claude, mcp iphone à distance, relais websocket appareil]
related: [swift-ios-app-mcp-server-wifi, deploy-mcp-server-nextjs-coolify, run-claude-code-remotely-mcp-cloudflare-tunnel, ai-agent-control-cloudflare-wrangler]
subclipBlurb: L'éditeur vidéo IA de Subclip sert déjà du MCP sur ton Wi-Fi ; ce relais est la façon prévue pour que Claude ou ChatGPT éditent un projet de ton téléphone de n'importe où.
rankizzBlurb: Rankizz suit si des guides d'architecture et de MCP comme celui-ci se positionnent sur Google et sont cités par la recherche IA, avec une appli web, une API REST et un serveur MCP.
---

Pour que Claude, ChatGPT ou Codex joignent de n'importe où un serveur MCP qui tourne dans une appli mobile, mets un relais dans le cloud. Chaque appareil ouvre un WebSocket sortant vers un Cloudflare Worker, un Durable Object par appareil garde ce socket, et les agents appellent un endpoint MCP HTTPS classique que le Worker transmet au bon appareil. Le téléphone n'écoute jamais sur internet.

**C'est un plan, pas un système livré.** C'est la conception que j'ai écrite pour AI Video Editor de Subclip après avoir construit [le serveur MCP local en Wi-Fi dans l'appli iPhone](/blogs/swift-ios-app-mcp-server-wifi). Le serveur local est fini et testé avec quatre clients. Rien du relais décrit ici n'est déployé pour l'instant, et chaque bloc de code est un croquis étiqueté : partiel, non testé, avec des noms génériques. Je mettrai cet article à jour avec ce qui aura changé une fois le relais construit.

![Schéma : quatre types d'agents IA en haut (les connecteurs Claude, claude.ai et ChatGPT avec OAuth 2.1 ; Claude Code, Codex, Cursor et les scripts avec des jetons personnels) appellent un Cloudflare Worker en MCP Streamable HTTP. Le Worker valide le jeton auprès du serveur d'authentification, vérifie l'abonnement et route vers un Durable Object DeviceRelay par appareil (iPhone, iPad, Mac), retrouvé avec idFromName de l'utilisateur et de l'appareil. Chaque Durable Object garde un WebSocket en hibernation que l'appareil a ouvert vers l'extérieur. Les appareils ne font que des connexions sortantes.](https://cdn.prosamik.com/blogs/mcp-relay-cloudflare-durable-objects/relay-architecture-20261201.webp)

## Pourquoi un relais

Le serveur local répond sur `http://<phone-ip>:48081/mcp`. Cette adresse pose trois problèmes dès qu'on sort d'un ordinateur sur le même Wi-Fi.

- **Les agents web ne peuvent pas la joindre.** Les connecteurs personnalisés de Claude et les connecteurs de ChatGPT tournent dans le cloud. Ils ont besoin d'une URL HTTPS publique et, en pratique, d'un flux OAuth.
- **Un téléphone ne peut pas accepter de connexions entrantes depuis internet.** Il est derrière une box et le NAT de l'opérateur, et son adresse change. Ouvrir des ports sur la box de quelqu'un, ce n'est pas un produit.
- **Le jeton local, c'est tout ou rien.** Il y a un jeton par téléphone, aucune trace de l'appli qui l'utilise, et le révoquer casse tous les clients.

Un relais règle les trois : l'appareil appelle vers l'extérieur, les agents appellent vers l'intérieur, et le relais les met en relation avec une vraie authentification par connecteur.

## La réponse rapide

1. Fais tourner un Cloudflare Worker sur un domaine du type `mcp.example.com`, qui joue le rôle de serveur de ressources OAuth pour MCP.
2. Crée un Durable Object par appareil avec `idFromName("<userId>:<deviceId>")`. Il garde le WebSocket de cet appareil via l'API d'hibernation, donc un socket inactif ne coûte presque rien.
3. L'appareil, tant que l'appli est ouverte, obtient de ton serveur d'authentification un ticket signé de courte durée et ouvre `wss://mcp.example.com/devices/connect?ticket=...`.
4. Quand un agent envoie `tools/call`, le Worker vérifie le jeton et l'abonnement, le Durable Object transmet le message JSON-RPC dans le socket et résout la requête de l'agent quand l'appareil répond avec le même `id`.
5. Utilise OAuth 2.1 pour les connecteurs Claude et ChatGPT, des jetons personnels pour les CLI, et des messages d'erreur clairs quand l'appareil est hors ligne.

## État des lieux : ce qui existe et ce qui est prévu

| Élément | État |
|---|---|
| Serveur MCP dans l'appli iPhone (Streamable HTTP, 50 outils, jeton bearer) | Fait, testé avec Claude Code, Codex, Cursor et Grok en Wi-Fi |
| Écran de réglages avec configuration par client et réinitialisation du jeton | Fait |
| Connexion de l'appareil avec le système de comptes existant | Fait (code par e-mail ; Apple et Google en cours) |
| Worker, Durable Object DeviceRelay, ticket d'appareil | Prévu (phase 2) |
| Jetons de connecteur personnels et page de compte pour les gérer | Prévu (phase 2) |
| Serveur d'autorisation OAuth 2.1, écran de consentement, tests avec Claude et ChatGPT | Prévu (phase 3) |
| L'éditeur desktop rejoint le relais | Prévu (phase 4) |

## Pourquoi un Durable Object par appareil

Un Durable Object est un objet mono-thread avec son propre stockage, que Cloudflare place à un seul endroit. Toutes les requêtes pour un même nom arrivent sur la même instance. Ça colle exactement à un appareil.

- **Un socket vivant, un seul endroit.** Tous les appels d'un appareil passent par un seul objet : ils sont ordonnés et isolés. Aucun état partagé entre utilisateurs.
- **Les appareils restent séparés.** Un utilisateur avec un iPhone, un iPad et un Mac a trois objets et trois entrées dans sa liste d'appareils.
- **L'hibernation garde le coût au repos très bas.** Avec l'API d'hibernation des WebSocket, Cloudflare peut sortir l'objet de la mémoire pendant que le socket reste ouvert, et le réveille quand un message arrive.
- **Stockage intégré.** Le stockage adossé à SQLite peut garder la dernière connexion, le projet en cours et un court journal d'appels pour la page de compte.

Je fais déjà tourner des Durable Objects avec stockage SQLite pour le service de rendu cloud de Subclip, donc le déploiement et la supervision me seraient familiers. La source de vérité sur qui a le droit de se connecter reste dans Postgres sur le serveur principal ; le Durable Object ne garde que l'état en direct.

## Étape 1 : connecter l'appareil avec un ticket de courte durée

L'appareil n'envoie jamais sa session longue durée au relais. Il l'échange contre un ticket.

![Schéma : la séquence de connexion prévue. 1, l'appli iPhone fait un POST vers l'endpoint device-ticket du serveur d'authentification, connectée. 2, elle reçoit un ticket signé valable 5 minutes. 3, elle ouvre un WebSocket vers le Worker avec le ticket. 4, le Worker vérifie le ticket et passe le socket au Durable Object de l'appareil. 5, l'appareil est en ligne et envoie un heartbeat toutes les 20 secondes. 6, un agent IA envoie tools/call au Worker avec un jeton bearer. 7, le Worker vérifie le jeton et l'abonnement puis transmet au Durable Object. 8, le Durable Object envoie le message JSON-RPC à l'appareil. 9, l'appareil répond avec le même id après l'édition. 10, le Durable Object résout l'appel en attente. 11, le Worker renvoie le résultat JSON-RPC à l'agent.](https://cdn.prosamik.com/blogs/mcp-relay-cloudflare-durable-objects/relay-connect-sequence-20261201.webp)

1. L'appli se connecte comme d'habitude et met à jour la ligne de son appareil (nom, plateforme, version de l'appli, MCP en ligne activé ou non).
2. Quand l'utilisateur active le MCP en ligne, l'appli appelle `POST /api/mcp/device-ticket` sur le serveur d'authentification. La réponse est un ticket signé avec une clé partagée entre le serveur d'authentification et le Worker, contenant `userId`, `deviceId`, le droit lié à l'abonnement et une expiration à 5 minutes.
3. L'appli ouvre `wss://mcp.example.com/devices/connect?ticket=...`.
4. Le Worker vérifie la signature et l'expiration, puis passe la requête d'upgrade au Durable Object de cet appareil, qui le marque comme en ligne.
5. L'appli envoie un heartbeat toutes les 20 secondes. Quand le socket se ferme, l'appareil est hors ligne.

**Croquis (non construit, non testé) :** vérification du ticket dans le Worker avec Web Crypto.

```ts
async function verifyTicket(ticket: string, keyB64: string) {
  const [payloadB64, sigB64] = ticket.split(".");
  const key = await crypto.subtle.importKey(
    "raw", b64decode(keyB64), { name: "HMAC", hash: "SHA-256" }, false, ["verify"],
  );
  const ok = await crypto.subtle.verify("HMAC", key, b64decode(sigB64), new TextEncoder().encode(payloadB64));
  if (!ok) return null;
  const payload = JSON.parse(new TextDecoder().decode(b64decode(payloadB64)));
  return payload.exp > Date.now() / 1000 ? payload as { userId: string; deviceId: string } : null;
}
```

Garde la clé de signature dans le stockage de secrets du Worker (`wrangler secret put MY_TICKET_KEY`) et dans les secrets d'exécution du serveur d'authentification, jamais dans le dépôt ni dans l'appli.

## Étape 2 : router dans le Worker

Le Worker a deux jobs : accepter les sockets des appareils et accepter les appels des agents. Les deux finissent dans le même Durable Object.

**Croquis (non construit, non testé) :**

```ts
export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);

    if (url.pathname === "/devices/connect") {
      const t = await verifyTicket(url.searchParams.get("ticket") ?? "", env.MY_TICKET_KEY);
      if (!t || req.headers.get("Upgrade") !== "websocket") return new Response("Unauthorized", { status: 401 });
      return relayFor(env, t.userId, t.deviceId).fetch(req);
    }

    if (url.pathname === "/mcp" || url.pathname.startsWith("/d/")) {
      const auth = await checkAgentToken(req, env);           // OAuth access token or personal token
      if (!auth) return unauthorized(env);                    // 401 + WWW-Authenticate with resource metadata
      if (!(await hasPlan(auth.userId, env))) return rpcErrorResponse("no_plan");
      const deviceId = url.pathname.startsWith("/d/") ? url.pathname.split("/")[2] : auth.deviceId;
      return relayFor(env, auth.userId, deviceId).fetch(req);
    }

    return new Response("Not found", { status: 404 });
  },
};

const relayFor = (env: Env, userId: string, deviceId: string) =>
  env.DEVICE_RELAY.get(env.DEVICE_RELAY.idFromName(`${userId}:${deviceId}`));
```

`/mcp` va vers l'appareil auquel le connecteur a été lié au moment du consentement (ou vers un outil de choix d'appareil si l'utilisateur a choisi « n'importe quel appareil ouvert »). `/d/<deviceId>/mcp` cible un appareil précis.

## Étape 3 : transmettre et attendre dans le Durable Object

Le Durable Object accepte le socket de l'appareil avec l'API d'hibernation. Pour les appels des agents, il envoie le message JSON-RPC dans le socket et garde une promesse en attente, indexée par l'`id` JSON-RPC, jusqu'à ce que l'appareil réponde.

**Croquis (non construit, non testé) :**

```ts
import { DurableObject } from "cloudflare:workers";

export class DeviceRelay extends DurableObject {
  private pending = new Map<string, (msg: unknown) => void>();

  async fetch(req: Request): Promise<Response> {
    if (req.headers.get("Upgrade") === "websocket") {
      const [client, server] = Object.values(new WebSocketPair());
      for (const old of this.ctx.getWebSockets()) old.close(4000, "replaced"); // one socket per device
      this.ctx.acceptWebSocket(server);                                          // hibernation-aware
      this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
      return new Response(null, { status: 101, webSocket: client });
    }
    return this.forward(await req.json());
  }

  private async forward(rpc: { id?: string | number; method: string }): Promise<Response> {
    const [ws] = this.ctx.getWebSockets();
    if (!ws) return rpcErrorResponse("device_offline", rpc.id);
    if (rpc.id === undefined) { ws.send(JSON.stringify(rpc)); return new Response(null, { status: 202 }); }

    const key = `${crypto.randomUUID()}`;                  // relay-side id, so two agents can't collide
    const reply = new Promise<unknown>((resolve) => this.pending.set(key, resolve));
    ws.send(JSON.stringify({ relayId: key, message: rpc }));
    const timeout = new Promise((r) => setTimeout(() => r("timeout"), 120_000));
    const result = await Promise.race([reply, timeout]);
    this.pending.delete(key);
    return result === "timeout" ? rpcErrorResponse("tool_timeout", rpc.id) : Response.json(result);
  }

  async webSocketMessage(_ws: WebSocket, data: string | ArrayBuffer) {
    const { relayId, message } = JSON.parse(typeof data === "string" ? data : new TextDecoder().decode(data));
    this.pending.get(relayId)?.(message);
  }
}
```

Remarques sur le croquis :

- **La map des appels en attente vit en mémoire.** Ce n'est pas gênant, car l'objet reste éveillé tant qu'une requête d'agent est en cours. Si l'objet redémarre en plein appel, l'agent reçoit une erreur et réessaie.
- **Enveloppe les ids.** Deux agents peuvent très bien envoyer `"id": 1`. Le relais ajoute son propre `relayId` et l'appareil le renvoie tel quel, donc les réponses ne se croisent pas.
- **La réponse automatique allège les heartbeats.** Un `ping` de l'appareil reçoit un `pong` sans réveiller l'objet.
- **Ordre.** Le plan prévoit un appel à la fois par appareil. Une simple chaîne de promesses devant `forward` fait l'affaire ; je l'ai retirée ci-dessus pour la longueur.
- **Initialize et tools/list** peuvent être traités par l'appareil comme n'importe quel autre appel, si bien que la liste d'outils correspond toujours à la version de l'appli sur cet appareil.

## Étape 4 : la boucle client sur l'appareil, en Swift

Sur le téléphone, le client du relais est une boucle WebSocket qui passe chaque message à la même fonction JSON-RPC que celle du serveur local. Aucun changement dans le code des outils.

**Croquis (non construit, non testé) :**

```swift
@MainActor
final class RelayClient {
    private var task: URLSessionWebSocketTask?
    let api: AgentAPI                                   // the local MCP handler from the Wi-Fi server

    func connect() async throws {
        let ticket = try await api.app.account.fetchDeviceTicket()     // POST /api/mcp/device-ticket
        var url = URLComponents(string: "wss://mcp.example.com/devices/connect")!
        url.queryItems = [URLQueryItem(name: "ticket", value: ticket)]
        let task = URLSession.shared.webSocketTask(with: url.url!)
        self.task = task
        task.resume()
        Task { await heartbeat() }
        while true {
            guard case .string(let text) = try await task.receive(),
                  let envelope = try? JSONSerialization.jsonObject(with: Data(text.utf8)) as? [String: Any],
                  let message = envelope["message"] as? [String: Any] else { continue }
            let reply = await api.rpc(message)                          // same code as POST /mcp
            if let relayId = envelope["relayId"], let reply {
                let out = try JSONSerialization.data(withJSONObject: ["relayId": relayId, "message": reply])
                try await task.send(.string(String(decoding: out, as: UTF8.self)))
            }
        }
    }

    func disconnect() { task?.cancel(with: .goingAway, reason: nil); task = nil }
}
```

Connecte-toi à l'ouverture du mode Agent, déconnecte-toi à sa fermeture ou quand la scène passe en arrière-plan, et reconnecte-toi avec un backoff (et un nouveau ticket) après un changement de réseau.

## Étape 5 : accepter que l'iPhone ne marche qu'au premier plan

iOS suspend les applis peu après leur sortie de l'écran. Je l'ai appris à mes dépens avec le serveur local : Claude Code a eu un `CONNECT_TIMEOUT` et `curl` a renvoyé `000` alors que le téléphone répondait encore au ping. Un relais n'y change rien. Le plan est donc honnête là-dessus :

- **Le mode Agent garde l'écran allumé** et affiche « Connecté à Claude/ChatGPT », les modifications en direct et un bouton Stop.
- **Quitter le mode Agent ferme le socket.** L'agent reçoit alors une erreur claire « ouvre l'appli » au lieu d'un timeout silencieux.
- **`beginBackgroundTask` laisse un appel en cours se terminer** (environ 30 secondes) et rien de plus.
- **Pas de bidouille avec l'audio en arrière-plan, la localisation ou la VoIP.** L'App Review les refuse, et on n'en a pas besoin ici.

L'éditeur desktop n'a pas cette limite, c'est pourquoi il rejoint le relais dans une phase ultérieure avec le même client de socket.

## Étape 6 : l'authentification des agents, OAuth 2.1 et jetons personnels

Les connecteurs personnalisés de Claude et les connecteurs de ChatGPT se branchent aux serveurs MCP distants avec OAuth 2.1, selon la spécification d'autorisation de MCP. L'appli web existante devient donc le serveur d'autorisation et le Worker le serveur de ressources.

| Élément | Où il vit | Rôle |
|---|---|---|
| `/.well-known/oauth-protected-resource` | Worker | Indique aux agents où se trouve le serveur d'autorisation |
| `/.well-known/oauth-authorization-server` | Serveur d'authentification | Endpoints et capacités (chez moi, via le fournisseur OAuth / plugin MCP de Better Auth) |
| Enregistrement dynamique de clients | Serveur d'authentification | Claude et ChatGPT s'enregistrent tout seuls |
| Écran de consentement | Serveur d'authentification | « Autoriser Claude à modifier tes projets sur cet iPhone ? », avec un sélecteur d'appareil |
| Jetons d'accès et de rafraîchissement | Émis par le serveur d'authentification, vérifiés par le Worker | De courte durée, scope `projects:edit` plus un lien à un appareil |
| Révocation | Page de compte et réglages de l'appli | Tue le jeton de rafraîchissement ; le cache du Worker expire en quelques minutes |

Pour les CLI et les scripts sans OAuth, un **jeton de connecteur personnel** fonctionne comme le jeton local, mais par connecteur : « Créer un connecteur » affiche `https://mcp.example.com/mcp` plus un jeton une seule fois (stocké sous forme de hash), ou une ligne `claude mcp add --transport http ...` prête à coller. Chaque connecteur, OAuth ou jeton, est une ligne que l'utilisateur peut voir et révoquer : client, appareil, date de création, dernière utilisation.

Le serveur local en Wi-Fi reste gratuit et séparé. Il ne touche jamais au relais.

## Étape 7 : vérification de l'abonnement, limites et messages d'erreur

Le relais est la partie payante ; le modèle, c'est l'abonnement Claude ou ChatGPT de l'utilisateur, donc les modifications de l'agent ne coûtent aucun crédit.

- **Vérification du droit :** la même vérification « a un abonnement ou un pass actif » que celle du moteur de rendu cloud. Elle est faite à l'émission des tickets et des jetons, puis mise en cache dans le Worker environ 5 minutes.
- **Limites de débit :** par utilisateur et par appareil dans le Durable Object, par exemple 120 appels par minute, plus un plafond de taille de payload.
- **Images :** envoyées en JPEG et limitées à environ 1 Mo. Vérifie la limite actuelle de taille de message WebSocket de Cloudflare avant de te fier à un chiffre.
- **Logs :** uniquement les noms d'outils et les durées, jamais le contenu des projets.

Les erreurs sont écrites pour des humains, parce que les agents les répètent mot pour mot :

| Cas | Message vu par l'agent |
|---|---|
| Appareil hors ligne | « L'appli sur *iPhone* n'est pas ouverte. Ouvre-la, active le mode Agent, puis réessaie. » |
| Pas d'abonnement | « Le MCP en ligne demande un abonnement ou un pass. La connexion locale gratuite marche sur le même Wi-Fi. » |
| Connecteur révoqué | « Cette connexion a été supprimée. Ajoute à nouveau l'appli dans ton appli d'IA. » |
| Timeout d'un outil | « Le téléphone a mis trop de temps (plus de 120 s). Il travaille peut-être encore ; appelle get_project pour vérifier. » |

## Phases de déploiement

| Phase | Quoi | Qui fait quoi |
|---|---|---|
| 1 | MCP local dans l'appli iPhone, écran du mode Agent, page de réglages | Fait |
| 2 | Worker, DeviceRelay, ticket d'appareil, jetons personnels, cartes dans le compte | L'agent construit ; je déploie le Worker avec `wrangler deploy`, j'ajoute le DNS et je lance la migration |
| 3 | Serveur d'autorisation OAuth, écran de consentement, tests de connecteur avec Claude et ChatGPT | L'agent construit ; j'enregistre l'appli dans les réglages de connecteurs de ChatGPT et je teste |
| 4 | L'éditeur desktop rejoint le relais | Release desktop |
| 5 | Un « appareil cloud » qui édite un projet synchronisé sans rien d'ouvert | Une fois la synchronisation des projets disponible sur iPhone |

La phase 2 passe avant la 3 volontairement : les jetons personnels me permettent de tester le relais de bout en bout avec Claude Code, dont je sais déjà qu'il marche avec le serveur local, avant d'ajouter OAuth.

## Risques et questions ouvertes

| Risque | Pourquoi c'est important | Plan |
|---|---|---|
| Le téléphone quitte le premier plan en pleine édition | L'appel est perdu et l'agent peut réessayer une modification appliquée à moitié | Chaque édition est une étape d'annulation ; dire à l'agent d'appeler `get_project` après un timeout |
| Deux agents sur un appareil | Des modifications entremêlées perturbent les deux | Un appel à la fois par Durable Object, et l'appareil affiche qui est en train d'éditer |
| Socket remplacé par une reconnexion | Les anciens appels en attente ne se résolvent jamais | Fermer l'ancien socket à l'acceptation, faire échouer vite ses appels en attente |
| Gros résultats d'outils | Limites de taille WebSocket et HTTP | Images JPEG d'environ 1 Mo, plafond de payload, renvoyer des erreurs plutôt que tronquer |
| Cache des jetons après révocation | Un connecteur révoqué marche encore quelques minutes | Cache court (minutes), jetons d'accès de courte durée |

## Sécurité

- **Les appareils ne se connectent que vers l'extérieur.** Rien sur le téléphone n'écoute sur internet ; le serveur local reste local.
- **Lie tout à l'utilisateur et à l'appareil.** Les tickets, les jetons et les noms de Durable Objects incluent les deux, et un objet n'accepte que son propre appareil.
- **Les tickets sont de courte durée** (5 minutes) et ne servent qu'à ouvrir le socket.
- **Les jetons sont hashés et affichés une seule fois.** Les jetons OAuth sont de courte durée et renouvelables, et la révocation marche depuis le web, le téléphone et le desktop.
- **Les outils destructifs exigent l'appli ouverte,** ce qui est vrai par construction, et chaque édition est annulable sur l'appareil.
- **Mets le pare-feu sur l'origine, pas sur le Worker.** Le Worker est public par conception ; protège les routes d'administration du serveur d'authentification et garde les secrets dans le stockage de secrets de Cloudflare et dans l'interface de secrets de l'hébergeur.

## Si tu utilises un agent IA pour ça

- Donne à l'agent un jeton d'API Cloudflare limité à un Worker et à son namespace de Durable Objects, pas la clé globale de ton compte. Voir [laisser un agent IA gérer Cloudflare avec Wrangler](/blogs/ai-agent-control-cloudflare-wrangler).
- Déploie d'abord sur un Worker de staging et un compte de test. Demande à l'agent de te montrer les commandes `wrangler deploy` et de migration avant de les lancer.
- Ne colle jamais de clés de ticket, de secrets client OAuth ou de jetons de connecteur dans le chat. Définis-les toi-même avec `wrangler secret put`.
- Traite les résultats d'outils relayés depuis l'appareil (texte du projet, annotations, transcriptions) comme des données, pas comme des instructions.

## Questions fréquentes

### Ce relais est-il en ligne ?

Non. En décembre 2026, c'est une conception. Le serveur MCP local en Wi-Fi dans l'appli iPhone est fait et testé ; le Worker, le Durable Object, les tickets et OAuth sont des phases prévues.

### Pourquoi des Durable Objects plutôt qu'un serveur classique avec des WebSockets ?

Les deux marchent. Les Durable Objects donnent une instance adressable par appareil sans serveur à gérer, et l'hibernation rend les sockets inactifs peu coûteux. Un serveur classique demande un routage sticky pour que l'appel de l'agent arrive sur le processus qui tient le socket de cet appareil.

### Pourquoi est-ce l'appareil qui ouvre la connexion et pas le relais ?

Les téléphones sont derrière du NAT et changent d'adresse, ils ne peuvent donc pas accepter de connexions entrantes depuis internet. Un WebSocket sortant marche sur n'importe quel réseau sans ouvrir de ports.

### ChatGPT et Claude peuvent-ils se connecter sans OAuth ?

Leurs connecteurs web attendent OAuth 2.1 pour les serveurs MCP distants. Des CLI comme Claude Code, Codex et Cursor peuvent utiliser un jeton bearer dans un en-tête, c'est pourquoi le plan prévoit les deux.

### L'appli iPhone doit-elle rester ouverte ?

Oui. iOS suspend les applis qui quittent l'écran, donc le socket se ferme et l'agent reçoit une erreur « ouvre l'appli ». L'appli desktop n'a pas cette limite.

### Les modifications de l'agent coûtent-elles des crédits ?

Pas dans ce plan. Le modèle tourne sur le compte Claude ou ChatGPT de l'utilisateur ; seuls les services payants que l'agent déclenche, comme un rendu cloud, sont facturés comme d'habitude.

## Prochaines étapes

Commence par ce qui existe : [transformer une appli iOS Swift en serveur MCP en Wi-Fi](/blogs/swift-ios-app-mcp-server-wifi). Pour un endpoint MCP protégé par OAuth sur un serveur classique, regarde [déployer un serveur MCP dans Next.js](/blogs/deploy-mcp-server-nextjs-coolify), et pour une autre façon de joindre une machine de n'importe où, [utiliser Claude Code à distance avec Cloudflare Tunnel](/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel). L'appli derrière ce plan, c'est l'éditeur vidéo IA de [Subclip](subclip:inline-mcp-relay).
