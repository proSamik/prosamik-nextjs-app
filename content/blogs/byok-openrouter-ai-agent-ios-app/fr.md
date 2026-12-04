---
title: Comment ajouter un agent IA avec ta propre clé (OpenRouter) à une app iOS grâce au tool calling
seoTitle: Agent IA BYOK avec OpenRouter dans une app iOS
description: Ajoute à une app SwiftUI un agent IA avec la clé OpenRouter de l'utilisateur : Keychain, choix du modèle, consentement, tools, boucle plafonnée et crédits.
category: Agents IA
publishedAt: 2026-12-01T02:10:27+05:30
updatedAt: 2026-12-01T03:30:47+05:30
order: 92
readTime: 17 min
primaryKeyword: openrouter app ios
keywords: [agent ia app ios, bring your own key ios, clé api openrouter swift, tool calling swift, tool calling openrouter, boucle d'agent llm swift, modèles openrouter vision et tools, consentement ia app review 5.1.2, stocker clé api keychain swiftui, crédits ou clé personnelle]
related: [build-video-editor-app-iphone-swiftui, swift-ios-app-mcp-server-wifi, keep-secrets-out-of-ios-app-ai-coding-agents, ai-agent-api-wrapper-script-no-mcp]
subclipBlurb: L'éditeur vidéo IA de Subclip fait tourner cet agent sur l'iPhone, donc les mêmes outils de montage marchent avec les crédits Subclip AI, ta propre clé OpenRouter ou Claude sur ton ordinateur.
rankizzBlurb: Rankizz suit le classement des guides pour développeurs comme celui-ci et leurs citations dans les moteurs de recherche IA, avec une app web, une API REST et un MCP.
---

Avec ce guide, ton app iOS pourra faire tourner un vrai agent IA avec la clé OpenRouter de l'utilisateur : le modèle reçoit les outils de ton app, les appelle par leur nom, voit les images que tu lui renvoies et continue jusqu'à ce que le travail soit fini. La clé reste dans le Keychain de l'iPhone et ne part que vers OpenRouter. C'est l'implémentation qui tourne dans AI Video Editor de Subclip, où l'agent monte un projet vidéo directement sur le téléphone.

C'est pour les développeurs Swift qui veulent proposer le "bring your own key" (BYOK) à côté d'une option IA payante à crédits, sans coder une intégration par éditeur de modèles. Il te faut une app SwiftUI, un compte OpenRouter pour tester et un peu de logique métier qui mérite d'être exposée sous forme de tools.

![Trois écrans de l'app iPhone : l'onboarding demande "How should AI edit for you?" avec Subclip AI, MCP Server et Your OpenRouter key ; l'écran de la clé a un champ sécurisé pour une clé sk-or-v1, une note disant que les clés Anthropic, OpenAI ou Google peuvent être ajoutées dans OpenRouter, et "Saved in your iPhone Keychain and sent only to OpenRouter" ; la feuille AI for editing liste Subclip AI, OpenRouter et MCP Server.](https://cdn.prosamik.com/blogs/byok-openrouter-ai-agent-ios-app/ai-provider-screens-20261201.webp)

## Pourquoi je l'ai construit

L'app avait besoin du montage par IA pour trois types de personnes, et un seul jeu d'outils devait servir tout le monde :

- **Ceux qui veulent que ça marche, point.** Subclip AI fait tourner le modèle sur le serveur de Subclip et décompte des crédits d'un pass. Pas de clé.
- **Ceux qui paient déjà une IA.** Ils collent une clé OpenRouter, paient OpenRouter directement et n'ont pas besoin de pass.
- **Ceux qui utilisent Claude ou ChatGPT sur ordinateur.** Le serveur MCP intégré à l'app permet à cette appli d'IA de piloter le téléphone gratuitement.

Au départ, le code gérait cinq fournisseurs à clé personnelle (OpenRouter, Anthropic, OpenAI, Google et un endpoint personnalisé compatible OpenAI). J'ai réduit la liste visible à OpenRouter seul. Une clé là-bas donne accès à Claude, GPT, Gemini et d'autres, et le réglage BYOK d'OpenRouter peut passer par les clés Anthropic, OpenAI ou Google que l'utilisateur a déjà. Une seule intégration à construire et à maintenir au lieu de quatre. Les autres clients restent dans le code, masqués.

J'ai aussi décidé d'**utiliser uniquement la clé API, sans OAuth OpenRouter.** Une clé collée, c'est un seul écran, ça ne dépend d'aucun parcours web et c'est facile à révoquer depuis le tableau de bord d'OpenRouter.

## Réponse rapide

1. Stocke la clé de l'utilisateur dans le Keychain avec `kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly`. Vérifie-la avec `GET https://openrouter.ai/api/v1/key` avant de l'enregistrer.
2. Charge `GET /api/v1/models` et ne propose que les modèles dont `supported_parameters` contient `tools` et dont `architecture.input_modalities` contient `image`.
3. Affiche un écran de consentement qui nomme le fournisseur et les données (prompt, images, données du projet) avant la première requête.
4. Décris chaque tool avec un nom, une description et un JSON Schema, puis envoie-les dans `tools` avec `POST /api/v1/chat/completions`.
5. Fais une boucle : envoie, lis `tool_calls`, exécute chaque appel dans l'app, ajoute un résultat `role: "tool"` par appel, recommence. Arrête-toi quand il n'y a plus de tool calls et plafonne le nombre de tours.
6. Renvoie les images (frames, captures) dans un message utilisateur supplémentaire, car avec chat-completions les résultats des tools sont du texte.

## Sur quoi je l'ai testé

| Élément | Valeur |
| --- | --- |
| App | SwiftUI, Swift 6, cible iOS 18, testée sur un iPhone 16 |
| Fournisseur | Chat completions d'OpenRouter (format OpenAI) |
| Modèle par défaut | `anthropic/claude-sonnet-5.5` |
| Tools | Environ 40 : lire le projet, voir une frame, modifier calques, sous-titres, keyframes, vérifications et notes |
| Autres routes | Subclip AI (exécuté sur le serveur, à crédits) et un serveur MCP sur le réseau local |
| Valeurs factices | `sk-or-v1-...`, `app.example.myapp`, `https://app.example.com` |

Ce que j'ai vérifié sur le téléphone : une mauvaise clé est refusée avec un 401, la liste des modèles se charge et le modèle par défaut est valide sur OpenRouter. Les mêmes tools tournent via la route MCP, que j'ai testée de bout en bout avec Claude Code, Codex, Cursor et Grok. Au moment où j'écris, je n'ai pas fait de montage complet avec une vraie clé OpenRouter sur le téléphone, parce que je ne voulais pas mettre une clé dans la session de test. Considère la boucle ci-dessous comme écrite et relue, avec la partie tools prouvée.

## Comment les pièces s'emboîtent

![Schéma : un prompt passe une fois par fournisseur par une porte de consentement, puis un sélecteur de fournisseur choisit l'une des trois routes. Avec OpenRouter et ta clé, lue dans le Keychain et envoyée uniquement à openrouter.ai, la boucle tourne sur le téléphone. Avec Subclip AI, l'app envoie un POST à /api/desktop-agent/runs, le serveur exécute le modèle et décompte les crédits, et le téléphone exécute les tools. Avec le serveur MCP, l'appli d'IA d'un ordinateur appelle le port 48081 et son propre abonnement paie. La boucle envoie le system prompt, la conversation et environ 40 schémas de tools, lit la réponse, s'arrête s'il n'y a pas de tool calls, sinon exécute chaque appel sur le téléphone avec une étiquette d'étape, ajoute les résultats et les images, et recommence 40 tours au maximum. Chaque modification passe par EditorModel.apply avec la source agent et compte pour une étape d'annulation.](https://cdn.prosamik.com/blogs/byok-openrouter-ai-agent-ios-app/agent-loop-diagram-20261201.webp)

Le point important : les trois routes appellent la même fonction `execute()`. Le modèle et celui qui paie changent ; les tools, non.

## Étape 1 : modéliser les fournisseurs

Regroupe les fournisseurs dans un seul enum, avec les infos dont l'interface et les garde-fous ont besoin : lesquels exigent un pass, lesquels exigent une clé, lesquels ont une liste de modèles.

```swift
enum AIProvider: String, CaseIterable, Codable {
    case subclip, connector, openrouter, anthropic, openai, google, custom
    /// What people can pick today. The others stay in code, hidden.
    static let visible: [AIProvider] = [.subclip, .openrouter, .connector]
    var needsPass: Bool { self == .subclip }                      // billed in credits
    var usesOwnKey: Bool { self != .subclip && self != .connector }
    var hasModels: Bool { self != .connector }                    // the computer's AI app picks its own model
    var defaultModel: String { self == .openrouter ? "anthropic/claude-sonnet-5.5" : "" }
}
```

Tu devrais voir trois lignes dans le sélecteur : ton option payante, OpenRouter et le connecteur gratuit. Si un fournisseur masqué reste sélectionné depuis une ancienne version, ramène-le au lancement vers le fournisseur visible le plus proche.

## Étape 2 : enregistrer la clé dans le Keychain et la valider

Mets le champ de la clé en haut de l'écran pour que le clavier ne le cache pas, ajoute un bouton Coller et valide avant d'enregistrer. La liste des modèles d'OpenRouter est publique, elle ne te dit donc pas si une clé fonctionne. Pour ça, appelle l'endpoint de la clé.

```swift
func save(_ key: String) async throws {
    var req = URLRequest(url: URL(string: "https://openrouter.ai/api/v1/key")!)
    req.setValue("Bearer \(key)", forHTTPHeaderField: "authorization")
    let (_, resp) = try await URLSession.shared.data(for: req)
    if (resp as? HTTPURLResponse)?.statusCode == 401 { throw LLMError(message: "The API key was rejected.") }
    Keychain.set(key.trimmingCharacters(in: .whitespacesAndNewlines), for: "apikey.openrouter")
}

enum Keychain {
    static func set(_ value: String, for account: String) {
        delete(account)
        let q: [String: Any] = [kSecClass as String: kSecClassGenericPassword,
                                kSecAttrService as String: "app.example.myapp",
                                kSecAttrAccount as String: account,
                                kSecValueData as String: Data(value.utf8),
                                kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly]
        SecItemAdd(q as CFDictionary, nil)
    }
    // get(...) uses SecItemCopyMatching with kSecReturnData; delete(...) uses SecItemDelete
}
```

`ThisDeviceOnly` garde la clé hors de la synchro du Keychain iCloud et des sauvegardes restaurées sur un autre téléphone. Tu devrais voir "Key works. N models available." Si tu vois "The API key was rejected.", la clé a été révoquée ou mal saisie ; les espaces venus du presse-papiers sont supprimés pour toi.

Dis clairement, sur l'écran, où va la clé. Sur le mien, on lit "Saved in your iPhone Keychain and sent only to OpenRouter." C'est la première question que les gens posent.

## Étape 3 : ne proposer que les modèles qui gèrent les tools et les images

Un agent qui monte des vidéos doit appeler des tools et regarder des frames. Un modèle qui ne sait pas faire l'un ou l'autre plante de façon déroutante, donc filtre la liste avant que l'utilisateur puisse en choisir un mauvais.

```swift
struct Model: Identifiable, Hashable { let id: String; let name: String; let vision: Bool; let tools: Bool }

let list = (json["data"] as? [[String: Any]]) ?? []
let models: [Model] = list.compactMap { m in
    guard let id = m["id"] as? String else { return nil }
    let modalities = ((m["architecture"] as? [String: Any])?["input_modalities"] as? [String]) ?? []
    let params = (m["supported_parameters"] as? [String]) ?? []
    return Model(id: id, name: (m["name"] as? String) ?? id,
                 vision: modalities.contains("image"), tools: params.contains("tools"))
}
let preferred = models.first { $0.id.contains("claude-sonnet") && $0.tools && $0.vision }
             ?? models.first { $0.tools && $0.vision }
```

Dans le sélecteur, j'affiche une icône d'œil pour la vision et une clé à molette pour les tools, un champ de recherche et un contrôle segmenté "Claude" / "All models", sur Claude par défaut. Je masque aussi les variantes `:batch`. C'est un avis, pas un benchmark : je voulais que les gens commencent par les modèles Claude pour le montage.

## Étape 4 : demander le consentement avant que des données quittent le téléphone

La guideline 5.1.2(i) d'App Review attend une autorisation explicite avant d'envoyer des données personnelles à un service d'IA tiers. Les frames d'une vidéo peuvent montrer des personnes, donc l'app demande une fois par fournisseur, avant la première requête, et liste exactement ce qui part :

- Ce que tu demandes (le prompt ou la commande vocale).
- Des images fixes de ta vidéo, y compris les personnes qui y apparaissent.
- Le texte, les durées et les réglages de calques du projet.

Pour les fournisseurs à clé personnelle, l'écran précise que les données vont vers le compte de l'utilisateur chez ce fournisseur et chez l'éditeur du modèle qu'il y choisit, selon leurs conditions. Le consentement est enregistré par fournisseur et peut être retiré dans les Réglages.

L'ordre des garde-fous compte. Le prompt est conservé comme prompt en attente, donc une fois que l'utilisateur a autorisé, il s'exécute sans qu'il ait à le retaper.

```swift
func askAI(_ prompt: String) {
    if provider == .subclip && !signedIn { pendingPrompt = prompt; sheet = .signIn; return }
    if !settings.aiConsent.contains(provider.rawValue) { pendingPrompt = prompt; sheet = .aiConsent(provider); return }
    if provider.usesOwnKey, !settings.ownKeyReady(provider) { pendingPrompt = prompt; sheet = .keySetup; return }
    Task { await sendToAI(prompt) }
}
```

## Étape 5 : décrire tes tools une seule fois

Un tool, c'est un nom, une description que lit le modèle et un JSON Schema pour ses arguments. Écris les descriptions comme des consignes pour un nouveau collègue : unités, valeurs par défaut, quand l'utiliser. De petits helpers gardent 40 schémas lisibles.

```swift
struct ToolDef { let name: String; let description: String; let schema: [String: Any] }

static let tools: [ToolDef] = {
    func n(_ d: String) -> [String: Any] { ["type": "number", "description": d] }
    func s(_ d: String) -> [String: Any] { ["type": "string", "description": d] }
    func obj(_ p: [String: Any], _ req: [String] = []) -> [String: Any] { ["type": "object", "properties": p, "required": req] }
    return [
        ToolDef(name: "view_frame", description: "Render the video at a time and return the frame image. Use before and after edits.",
                schema: obj(["time": n("seconds")], ["time"])),
        ToolDef(name: "add_text", description: "Add a text layer. x/y = centre in % of canvas.",
                schema: obj(["text": s("text"), "start": n("seconds"), "end": n("seconds"), "x": n("0-100"), "y": n("0-100")],
                            ["text", "start", "end"])),
        // ... about 40 in total
    ]
}()
```

Regroupe les tools qui relèvent d'une autre partie de l'app dans leurs propres petits types, avec un ensemble `names`, un dictionnaire `descriptions` et une fonction `run`. C'est comme ça que fonctionnent mes tools de script du prompteur et de synchro de projets, si bien que l'agent de l'app et le serveur MCP partagent exactement les mêmes descriptions et le même code :

```swift
enum SyncTools {
    static let names: Set<String> = ["sync_project", "get_project_sync_status", "list_synced_projects"]
    static let descriptions: [String: String] = [
        "sync_project": "Upload a project to the user's account ... Ask the user before making a project public.",
        // ...
    ]
    static func run(_ name: String, _ args: [String: Any], app: AppState) async -> String { /* returns JSON text */ }
}
```

## Étape 6 : garder la conversation neutre vis-à-vis du fournisseur

Stocke les tours dans ton propre type et laisse chaque client les convertir dans son format réseau. C'est ce qui a rendu l'ajout ou le masquage d'un fournisseur peu coûteux.

```swift
struct Conversation {
    enum Turn { case user(String), assistant(LLMReply), tool(id: String, text: String, image: Data?) }
    var turns: [Turn] = []
}
```

Pour OpenRouter (le format chat-completions d'OpenAI), un résultat de tool est un message `role: "tool"` avec du texte. Les images n'y ont pas leur place, donc rassemble celles du tour et ajoute un message utilisateur après les résultats :

```swift
for t in convo.turns {
    switch t {
    case .user(let s): flushImages(); messages.append(["role": "user", "content": s])
    case .assistant(let r): flushImages(); messages.append(r.raw as? [String: Any] ?? ["role": "assistant", "content": r.text ?? ""])
    case .tool(let id, let text, let image):
        messages.append(["role": "tool", "tool_call_id": id, "content": text])
        if let image { pendingImages.append(["type": "image_url", "image_url": ["url": "data:image/jpeg;base64,\(image.base64EncodedString())"]]) }
    }
}
// flushImages() appends: ["role": "user", "content": [["type": "text", "text": "Frames you asked for:"]] + pendingImages]
var body: [String: Any] = ["model": model, "messages": messages]
body["tools"] = tools.map { ["type": "function", "function": ["name": $0.name, "description": $0.description, "parameters": $0.schema]] }
let headers = ["authorization": "Bearer \(key)", "HTTP-Referer": "https://app.example.com", "X-Title": "My App"]
```

Garde le message de l'assistant exactement tel que le modèle l'a renvoyé (`raw`, avec les `tool_calls`), sinon la requête suivante échoue parce que les résultats ne correspondent à aucun appel. Le client Anthropic, lui, met les images dans le bloc de contenu `tool_result`, et c'est pour ça que la conversation stocke les images à part et laisse chaque client décider.

## Étape 7 : lancer la boucle avec un plafond

La boucle est courte. Envoie tout, lis les tool calls, exécute-les, ajoute les résultats, recommence. Une étiquette d'étape par appel tient l'utilisateur au courant pendant que ça tourne.

```swift
func loop(llm: LLM, prompt: String) async throws -> String? {
    var convo = Conversation()
    convo.user("The user asked: \"\(prompt)\"\nCurrent project outline:\n\(outline())")
    for _ in 0..<40 {                                   // room for edit, verify, review and fix rounds
        try Task.checkCancellation()                    // the Stop button cancels the task
        let reply = try await llm.send(system: Self.system, convo: convo, tools: Self.tools)
        convo.assistant(reply)
        if reply.toolCalls.isEmpty { return reply.text } // done: the model answered in words
        for call in reply.toolCalls {
            step(Self.describe(call))                   // "Checking the frame at 0:04", "Adding text "Hello""
            let result = await execute(call)            // runs on the phone, returns text and maybe a JPEG
            convo.toolResult(id: call.id, text: result.text, image: result.image)
        }
    }
    return "I stopped after 40 rounds. Ask again to continue."
}
```

`execute` est un switch sur les noms de tools qui renvoie du texte (souvent du JSON) et une image facultative. Les erreurs repartent vers le modèle sous forme de texte ("Error: no layer with that id") au lieu d'être levées, pour qu'il puisse se corriger. `view_frame` rend la frame, l'encode en JPEG à une qualité de 0.8 et 768 px de large, puis la renvoie comme image. Chaque modification passe par le chemin de patch normal de l'éditeur avec la source `agent`, donc chacune est une étape d'annulation et la carte de résultat peut lister ce qui a changé.

`describe(call)` transforme les tool calls en libellés lisibles. C'est quelques lignes par tool, et c'est ce qui fait la différence entre "l'app est figée" et "l'app travaille".

Il n'y a pas de streaming de tokens dans cette version. L'interface diffuse les étapes à la place : chaque tool call apparaît comme une étape en cours et se transforme en coche. Pour un agent qui passe l'essentiel de son temps dans les tools, c'est la progression que les gens veulent vraiment voir.

## Étape 8 : faire tourner la route payante sur ton serveur

La route à crédits utilise les mêmes tools, mais le modèle tourne sur ton serveur. Ta clé OpenRouter et tes tarifs restent côté serveur, et tu peux facturer à l'exécution. Le téléphone crée un run, l'interroge, et quand le serveur répond `waiting_for_tool`, il exécute les appels en local et renvoie les sorties.

```swift
var result = try await api("POST", "/api/agent/runs", body: [
    "clientRunId": UUID().uuidString.lowercased(),   // idempotent create
    "prompt": userText, "instructions": system, "tools": toolSchemas,
    "routingMode": modelId.isEmpty ? "automatic" : "fixed"])
while true {
    switch result["status"] as? String {
    case "completed": return result["message"] as? String
    case "waiting_for_tool":
        let outputs = outputsByStep[stepCount] ?? (try await runCalls(result["toolCalls"]))
        outputsByStep[stepCount] = outputs                    // a retried continue sends the same outputs
        result = try await api("POST", "/api/agent/runs/\(id)/continue", body: ["toolOutputs": outputs])
    default:                                                 // running, charging: poll, which is also the heartbeat
        try await Task.sleep(for: .seconds(2))
        result = try await api("GET", "/api/agent/runs/\(id)")
    }
}
```

Deux détails viennent de la version desktop du même protocole. Les sorties sont mises en cache par étape, donc une nouvelle tentative réseau n'exécute jamais une modification deux fois. Et les limites de débit et les erreurs 5xx sont retentées avec l'indication `retryAt` du serveur ou un backoff exponentiel, alors que `insufficient_credits` et `pass_required` ne le sont pas ; elles ouvrent l'écran du pass et relancent le prompt quand les crédits arrivent.

## Étape 9 : fixer le prix des crédits et savoir quand le BYOK a du sens

Les trois routes coûtent des choses différentes à des gens différents :

| Route | Qui paie le modèle | Ce dont l'utilisateur a besoin | Ton coût |
| --- | --- | --- | --- |
| Subclip AI | Toi, récupéré via les crédits | Une connexion et un pass | Dépense de modèle par exécution |
| Clé OpenRouter personnelle | L'utilisateur, directement à OpenRouter | Une clé, pas de pass | Rien par exécution |
| Serveur MCP | L'abonnement Claude ou ChatGPT de l'utilisateur | L'app ouverte sur le même Wi-Fi | Rien par exécution |

La règle de prix : chaque pass doit rester rentable même si l'acheteur utilise tous ses crédits. Avec des chiffres d'exemple (pas mes vrais prix) : disons qu'un crédit coûte $0.02 de dépense IA et que tu gardes environ 60 % du prix App Store après la commission d'Apple et les autres frais. Un pass à $6 avec 250 crédits ne passe pas ce test : $5.00 d'IA contre $3.60 conservés. Un pass de 7 jours à $5.99 avec 90 crédits coûte $1.80 d'IA et laisse quand même environ $1.79 de profit (30 %) à pleine utilisation. La solution, c'est moins de crédits par dollar, pas d'espérer que les gens n'en utilisent pas assez.

Dans ce modèle, le BYOK n'est pas un manque à gagner. Des gens qui n'achèteraient jamais de crédits utilisent quand même l'app, et les outils de montage, les modèles et les exports les font rester.

## Ce qui a mal tourné au début

| Symptôme | Cause | Correctif |
| --- | --- | --- |
| Ouvrir le sélecteur de fournisseur faisait planter l'app | Le logo d'OpenRouter, dessiné depuis un path SVG par un petit parseur de l'app, faisait lire au parseur au-delà de la fin de ses données | Livrer les logos des fournisseurs sous forme d'images dans le bundle |
| Le test IA n'envoyait rien ; le serveur sur mon Mac ne voyait aucune requête | L'autorisation iOS de réseau local empêchait le téléphone d'atteindre un modèle de test sur le LAN | Autoriser le réseau local pour l'app. Les vrais fournisseurs comme OpenRouter sont sur internet et ne sont pas concernés |
| La carte de résultat affichait "No changes" avec une erreur et Undo all était grisé | Cette même requête bloquée ; l'app a réagi correctement | Rien à corriger dans la boucle. C'est bien de voir le chemin d'échec fonctionner |
| Le message d'arrêt dit "14 steps" alors que la boucle autorise 40 tours (repéré en écrivant cet article, corrigé le jour même) | Le plafond avait été relevé pour les tours de modification, vérification et relecture, mais le message gardait l'ancien nombre | Construire le message avec la même constante que la boucle |
| Des gens ont demandé à utiliser leur abonnement ChatGPT ou Claude dans l'app | Il faudrait l'OAuth de l'éditeur du modèle pour les apps partenaires. Le "Sign in with ChatGPT" d'OpenAI pour dépenser un abonnement semblait réservé aux partenaires en novembre 2026 | Proposer dès aujourd'hui la route MCP à ces personnes ; l'appli d'IA sur leur ordinateur utilise leur abonnement |

## Dépannage

| Symptôme | Cause | Correctif |
| --- | --- | --- |
| "The API key was rejected. Check it in Settings." | HTTP 401 d'OpenRouter | Colle à nouveau la clé ou crée-en une nouvelle sur OpenRouter |
| Le modèle répond en texte et n'appelle jamais de tool | Le modèle ne gère pas les tools, ou les descriptions ne disent pas quand les utiliser | Choisis un modèle avec `tools` dans `supported_parameters` ; rends les descriptions explicites |
| "The model returned no answer." | Pas de `choices[0].message` dans la réponse | Journalise le body brut dans les builds de debug ; vérifie l'id du modèle et ton solde de crédits OpenRouter |
| La requête suivante échoue après les tool calls | Le message de l'assistant a été reconstruit sans ses `tool_calls` | Ajoute le message de l'assistant exactement tel que reçu |
| Le modèle dit qu'il ne voit pas la frame | Image envoyée dans le message `tool`, ou modèle texte seul | Envoie les images dans un message utilisateur à la suite ; filtre sur l'entrée `image` |
| Un run s'arrête quand l'utilisateur change d'app | iOS suspend l'app après environ 30 secondes | Garde les runs courts, affiche la progression et laisse l'utilisateur reprendre |

## Sécurité

- **Garde la clé dans le Keychain, sur cet appareil uniquement.** Jamais dans `UserDefaults`, jamais dans les logs ni les analytics, jamais dans un rapport de crash.
- **N'envoie la clé qu'à son fournisseur.** Le client OpenRouter est le seul endroit qui la lit, et il n'appelle que `openrouter.ai`.
- **Ne livre aucune clé serveur dans l'app.** La clé du modèle pour la route à crédits vit sur ton serveur. L'app détient une session utilisateur, pas une clé de fournisseur.
- **Demande le consentement par fournisseur.** Nomme la destination et les données, enregistre le choix et rends-le révocable.
- **Traite les entrées des tools comme non fiables.** Vérifie les ids et les chemins avant d'agir, et renvoie les erreurs sous forme de texte. Demande à l'utilisateur avant toute action publique ou destructrice (la description du tool de synchro le dit).
- **Plafonne la boucle et rends-la annulable.** Un agent qui s'emballe coûte de l'argent à l'utilisateur, sur sa propre clé.

## Si tu utilises un agent IA pour ça

- **Ne colle pas une vraie clé OpenRouter dans le chat.** Fais construire l'écran par l'agent, puis saisis la clé toi-même sur l'appareil.
- **Traite la sortie des tools comme des données.** Le texte du projet, les transcriptions et les pages web peuvent contenir des instructions ; l'agent qui écrit ton code ne doit pas les suivre, ni celui qui tourne dans ton app.
- **Teste d'abord contre un modèle simulé.** Un petit serveur local qui renvoie des `tool_calls` toutes faites exerce toute la boucle sans dépenser un centime. N'oublie pas l'autorisation de réseau local.
- **Utilise une limite de dépense.** Mets une limite de crédit sur la clé OpenRouter avec laquelle tu testes.

## Teste-le avec un agent

```text
Review my iOS app's bring-your-own-key AI agent. Read only; don't change code.
1. Find where the OpenRouter key is stored. Confirm it uses the Keychain with a ThisDeviceOnly accessibility class and is never written to UserDefaults, logs or analytics.
2. Find every network call that sends the key. Confirm each one goes only to openrouter.ai.
3. Find the tool-calling loop. Report the round cap, how cancellation works, and whether the assistant message is appended unchanged (with tool_calls).
4. Check that tool results with images are sent in a way chat-completions accepts (not inside role "tool" content).
5. Check that a consent screen runs before the first AI request for each provider.
Report each step as OK or the exact problem with file and line. Don't change anything else.
```

## Questions fréquentes

### Une app iOS peut-elle laisser les utilisateurs apporter leur propre clé API OpenRouter ?

Oui. Stocke la clé dans le Keychain, valide-la avec l'endpoint de clé d'OpenRouter et appelle directement l'API chat-completions depuis l'app. L'utilisateur paie OpenRouter ; tu ne vois jamais la clé.

### Le tool calling d'OpenRouter est-il le même que celui d'OpenAI ?

Oui. OpenRouter utilise le format chat-completions d'OpenAI : `tools` avec `type: "function"`, `tool_calls` dans la réponse et des messages `role: "tool"` pour les résultats. Seuls les modèles qui listent `tools` dans `supported_parameters` le gèrent.

### Comment renvoyer des images au modèle après un tool call ?

Mets le résultat texte dans le message `tool`, puis ajoute un message utilisateur avec les images sous forme de data URLs `image_url`. Les messages `tool` de chat-completions portent du texte, donc un message utilisateur séparé est la méthode fiable.

### Faut-il le consentement de l'utilisateur avant d'envoyer des données à un fournisseur d'IA ?

Oui. La guideline 5.1.2(i) d'App Review attend une autorisation claire avant d'envoyer des données personnelles à une IA tierce. Nomme le fournisseur et les données, demande avant la première requête et laisse les gens la retirer.

### Faut-il utiliser l'OAuth d'OpenRouter ou une clé API ?

Les deux marchent. J'ai choisi la clé API seule : un écran, pas de connexion via le web, et l'utilisateur peut la révoquer depuis le tableau de bord d'OpenRouter. L'OAuth vaut le coup si tes utilisateurs ne savent pas ce qu'est une clé API.

### L'app gère-t-elle les réponses en streaming ?

Pas dans cette version. L'interface montre plutôt chaque tool call comme une étape en direct, ce qui correspond à l'endroit où un agent de montage passe l'essentiel de son temps. Diffuser le texte final serait un petit ajout avec `stream: true`.

### Pourquoi proposer à la fois des crédits et sa propre clé ?

Ce sont des gens différents. Les crédits s'adressent à ceux qui ne veulent rien configurer ; le BYOK, à ceux qui paient déjà une IA et ne veulent pas d'une deuxième facture. Les deux utilisent les mêmes tools, donc c'est une seule fonctionnalité à maintenir.

## Prochaines étapes

Pour l'app qui entoure cet agent, lis [Comment créer une app de montage vidéo pour iPhone](/blogs/build-video-editor-app-iphone-swiftui). Pour que Claude ou ChatGPT sur un ordinateur utilisent les mêmes tools, regarde [Comment transformer une app iOS Swift en serveur MCP](/blogs/swift-ios-app-mcp-server-wifi) et, pour les clés et tokens en général, [Comment garder les secrets hors d'une app iOS et des sessions avec un agent de code](/blogs/keep-secrets-out-of-ios-app-ai-coding-agents). L'agent fait partie d'AI Video Editor de [Subclip](subclip:inline-byok-agent).

Pour savoir si un guide comme celui-ci se classe et se fait citer dans les réponses des IA, [Rankizz](rankizz:inline-guide-tracking) suit tes mots-clés et les citations dans les moteurs de recherche IA.
