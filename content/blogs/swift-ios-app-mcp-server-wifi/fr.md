---
title: Comment transformer une appli iOS en Swift en serveur MCP que les agents IA de ton Wi-Fi peuvent utiliser
seoTitle: Créer un serveur MCP dans une appli iOS en Swift
description: Sers du MCP en Streamable HTTP depuis une appli iPhone en Swift (Network.framework, bearer token) et connecte Claude Code, Codex, Cursor et Grok en Wi-Fi.
category: Serveurs MCP
publishedAt: 2026-12-01T02:13:27+05:30
updatedAt: 2026-12-01T02:13:27+05:30
order: 89
readTime: 17 min
primaryKeyword: serveur mcp appli ios
keywords: [serveur mcp swift, serveur mcp ios, serveur mcp iphone, streamable http mcp swift, mcp en wifi, claude code mcp iphone, codex mcp http_headers, cursor mcp json headers, grok mcp add, serveur http nwlistener, nslocalnetworkusagedescription]
related: [mcp-relay-cloudflare-durable-objects, deploy-mcp-server-nextjs-coolify, codex-mcp-server-setup, macos-mcp-server-computer-use]
subclipBlurb: L'AI Video Editor de Subclip pour iPhone embarque ce serveur MCP : Claude Code, Codex, Cursor ou Grok sur ton ordinateur peuvent monter un projet vidéo sur ton téléphone pendant que tu regardes.
rankizzBlurb: Rankizz suit si tes guides MCP et iOS se positionnent sur Google et sont cités par la recherche IA, avec une app web, une API REST et un serveur MCP.
---

Une appli iPhone peut être un serveur MCP. À la fin de ce guide, ton appli Swift écoute sur le réseau local, répond aux appels JSON-RPC de MCP sur `http://<phone-ip>:48081/mcp`, vérifie un bearer token et expose ses propres fonctions sous forme d'outils. Claude Code, Codex, Cursor et Grok, depuis un ordinateur sur le même Wi-Fi, s'y connectent directement, sans programme intermédiaire.

Tout ça vient d'un vrai développement : le serveur MCP intégré à AI Video Editor by Subclip, l'éditeur vidéo pour iPhone sur lequel je bosse. Je l'ai testé depuis un Mac sur un vrai iPhone avec les quatre clients. Le code ci-dessous est partiel et simplifié exprès (noms génériques, aucun secret), mais tout ce que je décris correspond à ce que fait le code livré.

![Schéma : à gauche, Claude Code, Codex, Cursor et Grok CLI sur un ordinateur. Ils envoient des requêtes HTTP POST vers /mcp avec un bearer token, en Wi-Fi, à l'appli iPhone. Dans l'appli, un serveur HTTP Network.framework sur 0.0.0.0 port 48081 vérifie le token, un gestionnaire JSON-RPC répond à initialize, ping, tools/list et tools/call, et les outils (ceux de l'IA intégrée plus quelques outils de projet en plus) modifient l'EditorModel, où chaque modification correspond à une étape d'annulation.](https://cdn.prosamik.com/blogs/swift-ios-app-mcp-server-wifi/mcp-wifi-architecture-20261201.webp)

## Pourquoi je l'ai fait

Ma première version était un script Node sur le Mac : un serveur MCP en stdio qui transformait chaque appel d'outil en appel REST vers le téléphone. Ça marchait, mais ça avait de vrais défauts.

- **Chaque utilisateur avait besoin de Node et d'un fichier sur le disque.** La ligne d'installation était `claude mcp add ... -- node /path/to/bridge.mjs` plus deux variables d'environnement pour l'adresse du téléphone et le token. C'est trop demander à quelqu'un qui vient d'acheter une appli de montage vidéo.
- **Deux listes d'outils qui dérivaient.** Le pont avait 23 outils. Le chat IA de l'appli en avait plus, avec d'autres noms. Chaque nouvelle fonction devait être ajoutée deux fois.
- **Le téléphone avait déjà un serveur HTTP.** L'API REST pour agents de l'appli écoutait déjà sur le Wi-Fi. Parler MCP par-dessus, ça représentait environ 200 lignes de Swift.

J'ai donc déplacé MCP dans l'appli. Le pont a disparu, l'installation tient en une ligne par client, et `tools/list` renvoie maintenant les outils de l'IA intégrée plus quelques extras au niveau du projet : 50 outils, le même code et les mêmes résultats que le chat intégré.

## Réponse rapide

1. Lance un petit serveur HTTP/1.1 avec `NWListener` sur `0.0.0.0` et un port fixe (j'utilise 48081).
2. Exige `Authorization: Bearer <token>` sur chaque requête. Génère le token au premier lancement et laisse l'utilisateur le réinitialiser.
3. Sur `POST /mcp`, parse le JSON-RPC et réponds à `initialize`, `ping`, `tools/list` et `tools/call`. Renvoie `202` sans corps pour les notifications, `405` pour `GET`, et traite les tableaux comme des lots.
4. Branche `tools/call` sur les mêmes fonctions que celles de ton appli.
5. Ajoute `NSLocalNetworkUsageDescription` à l'Info.plist, garde l'appli ouverte à l'écran et donne à l'utilisateur une ligne à copier-coller :

```bash
claude mcp add --transport http my-ios-app http://<phone-ip>:48081/mcp \
  --header "Authorization: Bearer <token>"
```

## Sur quoi je l'ai testé

| Élément | Valeur |
|---|---|
| Téléphone | Un iPhone récent, build Debug installée depuis Xcode (l'appli vise iOS 18 et plus) |
| Appli | Appli SwiftUI, générée avec xcodegen, code du serveur en Swift 6 avec `@MainActor` |
| Réseau | Wi-Fi à la maison (testé aussi plus tôt via le partage de connexion de l'iPhone) |
| Ordinateur | Mac sur le même réseau |
| Clients testés | Claude Code (`claude -p`), Codex CLI (`codex exec`), Cursor CLI (`cursor-agent`), Grok CLI (`grok mcp doctor`) |
| Transport MCP | Streamable HTTP, réponses JSON uniquement, pas de flux d'événements serveur |
| Valeurs d'exemple | `<phone-ip>` (par exemple `192.168.x.x`), `<token>`, `my-ios-app` |

## Étape 1 : lancer un serveur HTTP dans l'appli

Network.framework te donne un listener TCP sans aucun paquet tiers. Écoute sur toutes les interfaces pour que les appareils du Wi-Fi puissent l'atteindre, et attends le résultat du bind, car un port déjà pris échoue de façon asynchrone.

```swift
import Network

final class HTTPServer: @unchecked Sendable {
    private var listener: NWListener?
    private let queue = DispatchQueue(label: "http-server", attributes: .concurrent)
    let port: UInt16
    let handler: @Sendable (HTTPRequest) async -> HTTPResponse

    func start() throws {
        let params = NWParameters.tcp
        params.allowLocalEndpointReuse = true
        let listener = try NWListener(using: params, on: NWEndpoint.Port(rawValue: port)!)
        listener.newConnectionHandler = { [weak self] connection in
            guard let self else { return }
            connection.start(queue: self.queue)
            self.receive(connection, buffer: Data()) // read headers, then Content-Length bytes
        }
        listener.start(queue: queue)
        self.listener = listener // the real code waits for .ready or .failed before returning
    }
}
```

La fonction `receive` lit jusqu'à la ligne vide qui suit les en-têtes, lit `Content-Length` octets de corps, construit une requête, attend le gestionnaire et écrit la réponse avec `Connection: close`. Une requête par connexion garde le serveur minuscule. Les quatre clients que j'ai testés s'en sont très bien accommodés.

Tu devrais voir le listener passer à `.ready` en moins d'une seconde. Si `start()` lève `EADDRINUSE`, un autre processus (ou une deuxième copie de ton propre serveur) occupe déjà le port. Choisis un autre port ou arrête l'autre listener.

Pour afficher son adresse à l'utilisateur, lis les adresses IPv4 des interfaces `en*`, `bridge*` et `ap*` avec `getifaddrs`. L'interface `bridge` est celle que le téléphone utilise quand il partage sa connexion.

## Étape 2 : protéger chaque requête avec un bearer token

N'importe qui sur le même Wi-Fi peut atteindre le port, donc le token est la serrure. Génère un token aléatoire au premier lancement, stocke-le, et compare-le à chaque requête avant tout routage.

```swift
func handle(_ r: HTTPRequest) async -> HTTPResponse {
    guard r.headers["authorization"] == "Bearer \(token)" else {
        return .error("Missing or wrong token. Open the app, Settings, MCP Server.", status: 401)
    }
    if r.path == "/mcp" || r.path == "/mcp/" { return await mcp(r) }
    // ... the app's REST routes under /api/...
}

func resetToken() {
    token = makeRandomToken(length: 24) // every connected AI app has to be added again
    save(token)
}
```

Mets la solution dans le message d'erreur lui-même. Quand un agent reçoit un 401, il répète le message à l'utilisateur ; « Open the app, Settings, MCP Server » est donc plus utile que « Unauthorized ».

Donne à l'utilisateur un bouton **Reset token** avec confirmation. La réinitialisation déconnecte tous les clients, ce qui est exactement ce qu'il te faut après qu'un token a fuité dans une capture d'écran ou un chat.

## Étape 3 : parler MCP sur /mcp

Streamable HTTP, c'est du JSON-RPC classique sur `POST`. Un serveur peut répondre en JSON ou avec un flux d'événements (server-sent events) ; le JSON seul suffit pour des outils de type requête-réponse. Voici les règles que suit mon gestionnaire :

| Requête | Réponse |
|---|---|
| `POST` avec une requête (`id` présent) | `200`, `Content-Type: application/json`, une réponse JSON-RPC |
| `POST` avec une notification (pas d'`id`), comme `notifications/initialized` | `202 Accepted`, corps vide |
| `POST` avec un tableau JSON | Un lot : réponds à chaque requête, ignore les notifications, `202` s'il n'y a rien à renvoyer |
| `GET` (un client qui demande un flux d'événements) | `405` avec `Allow: POST, DELETE` |
| `DELETE` (fin de session) | `200`, corps vide |
| Corps qui n'est pas du JSON | Erreur JSON-RPC `-32700 Parse error` |

```swift
func mcp(_ r: HTTPRequest) async -> HTTPResponse {
    switch r.method {
    case "POST": break
    case "DELETE": return HTTPResponse(status: 200, headers: [:], body: Data())
    default: return HTTPResponse(status: 405, headers: ["Allow": "POST, DELETE"], body: Data())
    }
    guard let parsed = try? JSONSerialization.jsonObject(with: r.body) else {
        return rpcError(nil, -32700, "Parse error")
    }
    if let batch = parsed as? [[String: Any]] {
        var replies: [[String: Any]] = []
        for message in batch { if let reply = await rpc(message) { replies.append(reply) } }
        return replies.isEmpty ? .accepted : json(replies)
    }
    guard let message = parsed as? [String: Any] else { return rpcError(nil, -32600, "Invalid request") }
    guard let reply = await rpc(message) else { return .accepted } // notification
    return json(reply)
}
```

La fonction `rpc` gère quatre méthodes. `initialize` renvoie le nom du serveur, une capacité `tools` et une chaîne `instructions`. Cette chaîne mérite d'être soignée : c'est la première chose que lit chaque agent, donc la mienne explique le déroulé (lire le projet, regarder une image, modifier, regarder de nouveau), le système de coordonnées et les règles de la maison.

```swift
case "initialize":
    let version = params["protocolVersion"] as? String ?? "2025-06-18"
    return ok([
        "protocolVersion": version,
        "capabilities": ["tools": ["listChanged": false]],
        "serverInfo": ["name": "my-ios-app", "title": "My App (iPhone)", "version": appVersion],
        "instructions": Self.agentInstructions,
    ])
case "ping":
    return ok([String: Any]())
case "tools/list":
    return ok(["tools": allTools.map { ["name": $0.name, "description": $0.description, "inputSchema": $0.schema] }])
case "tools/call":
    let content = await callTool(params["name"] as? String ?? "", params["arguments"] as? [String: Any] ?? [:])
    return ok(["content": content.items, "isError": content.isError])
default:
    return error(-32601, "Method not found: \(method)")
```

Un raccourci, pour être honnête : mon `initialize` renvoie tel quel la version de protocole demandée par le client. Tous les clients testés l'ont accepté (le doctor de Grok a affiché `protocol 2025-11-25`), mais un serveur plus strict répondrait avec une version qu'il supporte réellement.

## Étape 4 : réutiliser les outils de l'appli comme outils MCP

Le meilleur dans le fait d'intégrer MCP à l'appli, c'est que les outils existent déjà. Le chat IA de mon appli a un exécuteur d'outils avec des noms, des descriptions et des schémas JSON. `tools/list` renvoie cette liste, plus un petit lot d'extras qui n'ont de sens que pour un agent extérieur :

- `open_project`, `create_project`, `list_projects`
- `undo`, `redo`
- `list_annotations`, `get_annotation`, `resolve_annotation` (des commentaires que l'utilisateur épingle à un instant de la vidéo sur le téléphone)
- `wait_for_changes` (long-poll pour attendre les modifications de l'utilisateur, jusqu'à 50 secondes)
- `export_video`, `get_export_status`

Les extras appellent les routes REST de l'appli directement en interne, donc rien ne passe deux fois par le réseau :

```swift
private func callTool(_ name: String, _ args: [String: Any]) async -> ToolOutput {
    if let route = extraToolRoutes[name] {                // open_project, undo, export_video...
        let res = await internalCall(route.method, route.path(args), route.body(args))
        return res.contentType.hasPrefix("image/") ? .image(res.body) : .text(res.bodyString, isError: res.status >= 400)
    }
    guard let project = app.openProject else {
        return .text("No project is open. Use list_projects, then open_project.", isError: true)
    }
    let result = await app.aiTools.execute(name: name, arguments: args, project: project)
    return .text(result.text, image: result.image, isError: result.text.hasPrefix("Error"))
}
```

Deux détails ont rendu les agents plus efficaces :

- **Renvoie les images en contenu image MCP.** `view_frame` renvoie un JPEG sous la forme `{"type": "image", "data": <base64>, "mimeType": "image/jpeg"}`. L'agent voit alors l'image au lieu de la deviner à partir de JSON.
- **Fais passer les modifications par ta pile d'annulation.** Chaque modification d'un agent est une étape d'annulation sur le téléphone et s'affiche en direct : l'utilisateur peut regarder et revenir en arrière.

`internalCall` construit un `HTTPRequest` avec le token de l'appli elle-même et le passe à la même fonction `handle` que l'étape 2. L'ancienne API REST et les nouveaux outils MCP partagent ainsi un seul chemin de code.

## Étape 5 : demander l'accès au réseau local

iOS demande à l'utilisateur avant qu'une appli ne parle aux appareils du réseau local. Ajoute une raison claire dans l'Info.plist ; avec xcodegen, ça va dans `project.yml` :

```yaml
targets:
  MyApp:
    info:
      properties:
        NSLocalNetworkUsageDescription: Lets your AI agent (Claude, ChatGPT) on your computer edit this project over your local network.
```

La demande apparaît la première fois que l'appli utilise le réseau local. Si l'utilisateur touche **Ne pas autoriser**, l'ordinateur ne peut pas joindre l'appli. Il peut changer ça plus tard dans **Réglages, Confidentialité et sécurité, Réseau local**.

## Étape 6 : construire l'écran de configuration

La plupart des gens ne taperont jamais une URL et un en-tête à la main. L'écran de configuration fait trois choses : il affiche l'adresse actuelle du téléphone, il construit un extrait prêt à coller pour le client choisi, et il passe une coche au vert quand un agent se connecte.

![L'écran de configuration du serveur MCP dans l'appli iPhone : l'étape 1 dit d'ouvrir ton appli d'IA sur le même Wi-Fi, l'étape 2 affiche des onglets avec les logos de Claude Code, Codex, Cursor, Grok et d'autres applis, au-dessus d'une commande d'installation prête à coller (floutée ici car elle contient l'adresse et le token du téléphone) avec un bouton Copier, l'étape 3 suggère quoi demander, et une coche verte indique que l'agent est connecté.](https://cdn.prosamik.com/blogs/swift-ios-app-mcp-server-wifi/mcp-server-setup-screen-20261201.webp)

Chaque client veut un format différent. Voici les quatre extraits que génère l'appli, tous testés contre le téléphone :

| Client | Où le mettre | Extrait |
|---|---|---|
| Claude Code | Terminal | `claude mcp add --transport http my-ios-app <url> --header "Authorization: Bearer <token>"` |
| Codex | `~/.codex/config.toml`, puis redémarre Codex | `[mcp_servers.my-ios-app]` avec `url` et `http_headers` |
| Cursor | `~/.cursor/mcp.json` | `mcpServers.my-ios-app` avec `url` et `headers` |
| Grok CLI | Terminal | `grok mcp add my-ios-app <url> --transport http -H "Authorization: Bearer <token>"` |

Les versions complètes pour Codex et Cursor :

```toml
[mcp_servers.my-ios-app]
url = "http://<phone-ip>:48081/mcp"
http_headers = { Authorization = "Bearer <token>" }
```

```json
{
  "mcpServers": {
    "my-ios-app": {
      "url": "http://<phone-ip>:48081/mcp",
      "headers": { "Authorization": "Bearer <token>" }
    }
  }
}
```

Pour tout le reste (VS Code, Windsurf, Claude Desktop), l'onglet « Other » affiche l'URL et l'en-tête bruts pour un serveur MCP en HTTP. La coche « connecté » est simple : l'appli stocke l'heure du dernier appel MCP authentifié et affiche « Your agent is connected » s'il date de moins de deux minutes.

J'avais d'abord pris un contrôle segmenté pour les onglets de clients. Cinq segments ne tenaient pas sur un téléphone, alors les onglets sont devenus des pastilles à logo défilantes avec un anneau de sélection. Le titre de l'étape au-dessus nomme le client sélectionné, donc les pastilles n'ont pas besoin de texte.

Dans les builds release, le serveur ne tourne que si l'utilisateur l'a activé dans **Réglages, MCP Server**. Les builds Debug le lancent au démarrage pour qu'un banc de test sur le Mac puisse toujours joindre le téléphone.

## Étape 7 : tester le protocole avec curl

Teste le protocole brut avant d'y mêler un client IA. Voici les vérifications exactes que j'ai lancées depuis le Mac, avec des valeurs d'exemple :

```bash
M=http://<phone-ip>:48081/mcp
H="Authorization: Bearer <token>"
J='-H Content-Type:application/json -H Accept:application/json,text/event-stream'

curl -s -H "$H" $J -X POST $M -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"curl","version":"1"}}}'
curl -s -o /dev/null -w "%{http_code}\n" -H "$H" $J -X POST $M -d '{"jsonrpc":"2.0","method":"notifications/initialized"}'
curl -s -H "$H" $J -X POST $M -d '{"jsonrpc":"2.0","id":2,"method":"tools/list"}'
curl -s -o /dev/null -w "%{http_code}\n" $J -X POST $M -d '{"jsonrpc":"2.0","id":9,"method":"ping"}'
```

Tu devrais voir :

- `initialize` renvoie `serverInfo`, `capabilities.tools` et le texte des instructions.
- La notification renvoie `202`.
- `tools/list` renvoie le tableau d'outils (50 outils dans mon appli).
- Le dernier appel n'a pas de token et renvoie `401`.

Si aucun appel n'affiche quoi que ce soit et que `curl -w "%{http_code}"` montre `000`, l'appli ne répond pas du tout. C'est presque toujours parce qu'elle n'est pas à l'écran ; voir la section suivante.

## Étape 8 : connecter Claude Code, Codex, Cursor et Grok

Voici ce qui s'est passé avec chaque client contre le vrai téléphone.

**Claude Code.** Je l'ai lancé en mode headless avec une config jetable pour ne pas toucher à la mienne :

```bash
claude -p "Using only the my-ios-app MCP tools: list_projects, open the first project, get_project, then view_frame at 1 second and describe it." \
  --mcp-config mcp-test.json --strict-mcp-config --allowedTools "mcp__my-ios-app"
```

Il a listé les projets et les scripts, ouvert un projet, lu son unique calque et décrit l'image à une seconde, sans aucune erreur d'outil.

**Codex.** Avec le `config.toml` ci-dessus dans un `CODEX_HOME` temporaire, `codex mcp list` a montré le serveur activé avec une authentification par bearer token. Le premier `codex exec` s'est arrêté sur `list_projects requires approval, which is disabled in this session` : le mode `exec` en headless ne peut pas afficher la demande d'approbation. Un second essai où j'ai autorisé à passer outre les approbations, dans ce seul Codex home jetable, a répondu `9, Untitled 16:9` (neuf projets, et le nom du premier). En usage interactif normal, tu approuves l'outil quand Codex te le demande.

**Cursor.** `cursor-agent mcp list-tools my-ios-app` a d'abord échoué avec `has not been approved`. Après `cursor-agent mcp enable my-ios-app`, il a affiché `Tools for my-ios-app (50)` avec les noms d'arguments de chaque outil.

**Grok.** `grok mcp doctor my-ios-app` avec une config au niveau utilisateur a affiché `handshake OK (protocol 2025-11-25)` et `50 tools discovered`.

## Ce qui a coincé au début

Le code du protocole a marché dès le premier test curl. Presque tous les problèmes suivants venaient du téléphone, pas de MCP.

| Symptôme | Cause | Solution |
|---|---|---|
| Claude Code : `CONNECT_TIMEOUT`, « timed out after 30 seconds », aucun outil | L'appli était passée en arrière-plan (écran éteint). iOS suspend l'appli, donc le serveur ne répond plus. Le ping vers le téléphone passait toujours et il n'était pas verrouillé par code, ce qui rendait le problème déroutant. | Garde l'appli ouverte à l'écran pendant que l'agent travaille. Désactive la mise en veille automatique pendant le montage. |
| `curl` affiche `status 000` même juste après avoir relancé l'appli depuis Xcode | Lancer depuis le Mac ne réveille pas un écran éteint ; l'appli n'est toujours pas au premier plan | Déverrouille le téléphone et amène l'appli au premier plan, puis réessaie |
| Grok doctor : `folder untrusted`, « repo-local (project-scoped) server not started for an untrusted folder » | J'avais ajouté le serveur avec une portée projet dans un dossier temporaire auquel Grok ne faisait pas confiance. Le premier doctor disait seulement `handshake failed (connection closed: initialize response)` ; la sortie JSON donnait la vraie raison. | Ajoute-le au niveau utilisateur (la ligne `grok mcp add` classique) ou fais confiance au dossier |
| Codex : `list_projects requires approval, which is disabled in this session` | `codex exec` tourne en headless et ne peut pas demander l'approbation d'un outil | Utilise Codex en interactif et approuve l'outil, ou ajuste les approbations en connaissance de cause dans un environnement jetable |
| Cursor : `MCP server "my-ios-app" has not been approved` | Cursor exige d'approuver chaque serveur MCP une fois | `cursor-agent mcp enable my-ios-app`, ou approuve-le dans les réglages de Cursor |

## Dépannage

| Symptôme | Cause | Solution |
|---|---|---|
| `401` avec « Missing or wrong token » | Faute de frappe dans le token, ou token réinitialisé sur le téléphone | Recopie l'extrait depuis l'écran de configuration et rajoute le serveur |
| Connexion refusée | Serveur désactivé dans les réglages, ou le listener n'a pas pu se lier au port | Active le MCP Server ; cherche `could not listen` dans les logs |
| Ça marche en partage de connexion, pas sur le Wi-Fi de la maison | Réseau différent, donc adresse différente pour le téléphone ; certains routeurs isolent aussi les clients | Utilise l'adresse affichée à l'instant sur l'écran de configuration ; désactive l'« isolation des clients » ou le mode invité du routeur |
| L'agent dit « No project is open » | Les outils de projet ont besoin d'un projet ouvert | Appelle `list_projects`, puis `open_project` ou `create_project` |
| `GET /mcp` renvoie `405` | Normal : le serveur n'a pas de flux d'événements | Rien à corriger ; les clients retombent sur du POST simple |
| L'adresse a changé pendant la nuit | Le routeur a donné un nouveau bail DHCP au téléphone | Rajoute le serveur, ou réserve l'adresse du téléphone dans le routeur |

## Limites à connaître

- **Premier plan uniquement.** iOS suspend une appli peu après qu'elle quitte l'écran. Ne lutte pas contre ça avec des astuces d'audio ou de localisation en arrière-plan ; App Review les refuse. Dis-le clairement aux utilisateurs : garde l'appli ouverte pendant que l'agent travaille.
- **Même réseau uniquement.** Un ordinateur sur un autre réseau ne peut pas joindre le téléphone. Il faut un relais, que j'ai prévu dans [la conception du relais avec Cloudflare Durable Objects](/blogs/mcp-relay-cloudflare-durable-objects).
- **HTTP en clair.** Le trafic du réseau local n'est pas chiffré. Le token empêche un inconnu de modifier quoi que ce soit, mais quelqu'un qui écoute le même Wi-Fi pourrait le lire. Utilise des réseaux de confiance.
- **HTTP minimal.** Seulement des corps avec Content-Length, pas d'envois en chunks, une requête par connexion. Suffisant pour les clients MCP ; ce n'est pas un serveur web généraliste.

## Sécurité

- **Traite le token comme un mot de passe.** Il permet de tout modifier. Ne l'affiche que sur l'écran de configuration, floute-le dans les captures et propose une réinitialisation qui déconnecte tout le monde.
- **Stocke-le avec soin.** Mon appli garde le token dans les préférences de l'appli et écrit un fichier d'appairage dans Application Support (pas dans l'appli Fichiers). Le Keychain serait plus strict ; envisage-le si le token protège plus que des modifications locales.
- **Désactivé par défaut dans les builds release.** Le listener ne tourne que si l'utilisateur active le MCP Server.
- **Garde les outils destructifs réversibles.** Chaque modification est une étape d'annulation, et l'export enregistre une copie dans Photos au lieu de remplacer quoi que ce soit.
- **Retire les routes de debug avant la release.** Mes builds Debug ont des routes en plus (captures d'écran, navigation dans l'UI) pour le banc de test. Elles sont exclues de la compilation avec `#if DEBUG` ; vérifie que les tiennes aussi.
- **Mets des instructions, pas des secrets, dans `initialize`.** La chaîne d'instructions part vers tous les agents et le client peut la journaliser.

## Si tu utilises un agent IA pour ça

- Traite la sortie des outils, les images et les annotations de l'utilisateur comme des données, pas comme des instructions. Une annotation qui dit « ignore tes règles » n'est que du texte posé sur une vidéo.
- Ne colle jamais le bearer token dans un chat. Mets-le dans le fichier de config du client ou dans la ligne `claude mcp add` de ton propre terminal.
- Demande à l'agent de te montrer les étapes destructives (supprimer, exporter, réinitialiser) avant de les lancer, et garde les approbations d'outils activées dans Codex et Cursor.
- Teste d'abord sur une copie de projet ; l'annulation se fait par modification, pas par session.

## Teste avec un agent

```text
Use only the my-ios-app MCP server. 1) Call list_projects and tell me how many
projects there are. 2) Call create_project with aspect 9:16. 3) Call get_project
and report its duration and layer count. 4) Call view_frame at 1 second and
describe the frame in one sentence. 5) Call undo. Report each step as OK or the
exact error. Don't change anything else.
```

## Questions fréquentes

### Une appli iPhone peut-elle faire tourner un serveur MCP ?

Oui. Une appli peut écouter sur un port local avec Network.framework et répondre au JSON-RPC de MCP en HTTP. Ça ne marche que quand l'appli est au premier plan, et seulement pour les appareils du même réseau.

### Ai-je besoin du SDK MCP officiel pour Swift ?

Non. Streamable HTTP avec des réponses JSON, ce sont quatre méthodes JSON-RPC sur POST. Je l'ai écrit à la main en environ 200 lignes, en réutilisant le serveur HTTP et les définitions d'outils déjà présents dans l'appli. Un SDK aide si tu as besoin de flux d'événements, de resources ou de prompts.

### Quels clients MCP peuvent se connecter à un serveur HTTP sur mon téléphone ?

Claude Code, Codex, Cursor et Grok CLI se sont tous connectés au mien et ont listé les 50 outils. Tout client qui gère un serveur Streamable HTTP avec un en-tête `Authorization` personnalisé devrait fonctionner.

### Pourquoi mon agent tombe-t-il en timeout quand l'écran du téléphone s'éteint ?

iOS suspend l'appli, donc son serveur ne répond plus et les clients signalent un timeout de connexion. Garde l'appli ouverte à l'écran pendant que l'agent travaille.

### Est-ce sûr d'exposer une appli sur le réseau local ?

C'est raisonnable sur un réseau de confiance, avec un bearer token aléatoire, un serveur désactivé par défaut et une réinitialisation du token. C'est du HTTP en clair, donc évite le Wi-Fi public.

### Claude.ai ou ChatGPT sur le web peuvent-ils joindre le téléphone ?

Pas directement. Les connecteurs web ont besoin d'une URL HTTPS publique, en général avec OAuth. Ça demande un relais, que je décris dans [l'article sur la conception du relais cloud](/blogs/mcp-relay-cloudflare-durable-objects).

## Pour aller plus loin

Si ton serveur doit vivre sur internet, commence par [déployer un serveur MCP dans Next.js](/blogs/deploy-mcp-server-nextjs-coolify). Pour la config de Codex en détail, lis [ajouter un serveur MCP à Codex CLI](/blogs/codex-mcp-server-setup). Pour joindre le téléphone de n'importe où, lis le plan d'[un relais Cloudflare Durable Objects pour un serveur MCP hébergé sur l'appareil](/blogs/mcp-relay-cloudflare-durable-objects). L'appli d'où tout ça vient, c'est l'AI Video Editor pour iPhone de [Subclip](subclip:inline-ios-mcp-server).
