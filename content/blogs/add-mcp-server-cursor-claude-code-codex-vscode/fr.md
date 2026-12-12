---
title: Comment ajouter un bouton Connect en un clic pour Claude Code, Codex, Cursor et VS Code
seoTitle: Comment ajouter un serveur MCP à Cursor, Codex et VS Code
description: Où Claude Code, Codex, Cursor, VS Code et Claude Desktop rangent leurs serveurs MCP, et comment faire un bouton Connect qui fusionne, retire et teste.
category: Serveurs MCP
publishedAt: 2026-12-12T10:50:00+05:30
updatedAt: 2026-12-12T10:50:00+05:30
order: 161
readTime: 16 min
primaryKeyword: ajouter un serveur mcp à cursor
keywords: [ajouter un serveur mcp à cursor, cursor mcp.json, vscode mcp.json servers, codex config.toml mcp_servers, claude mcp add scope user, claude desktop mcp-remote header, installer un serveur mcp en un clic, emplacement config serveur mcp mac, bouton connecter serveur mcp, fusionner config mcp]
related: [claude-mcp-add-claude-code-scopes, codex-mcp-server-setup, what-is-mobile-mcp-server, oauth-gateway-self-hosted-mcp-claude-connectors]
subclipBlurb: Subclip est un éditeur vidéo IA avec une appli macOS et un serveur MCP : c'est grâce à un bouton Connect comme celui-ci que ses outils arrivent dans Claude Code et Cursor.
rankizzBlurb: Rankizz suit si tes guides d'installation MCP se positionnent sur Google et sont cités par la recherche IA, avec une appli web, une API REST et un serveur MCP.
---

Pour ajouter un serveur MCP à Cursor, mets une entrée sous `"mcpServers"` dans `~/.cursor/mcp.json` (tous les projets) ou `.cursor/mcp.json` (un seul projet). Un serveur distant a besoin d'une `"url"` et, s'il utilise un token, de `"headers"`. Claude Code, Codex, VS Code et Claude Desktop gardent tous la même idée, mais chacun dans un fichier et un format différents. C'est pour ça qu'un bouton « Connect » dans ton appli vaut le coup : un clic, et l'outil IA de l'utilisateur peut se servir de ton serveur.

Ce guide passe en revue le fichier de config et le format de chaque outil (vérifiés dans leur doc), puis montre comment un bouton Connect peut les écrire sans rien casser : fusionner au lieu d'écraser, sauvegarder, refuser les fichiers qu'il ne sait pas lire, retirer proprement et tester avec un vrai handshake MCP. Le code vient de [Mirror Howl](https://github.com/proSamik/mirror-howl), mon appli Mac open source (AGPL-3.0), dont le panneau Settings, Agent fait exactement ça pour son serveur MCP intégré. Les fichiers sont `MirrorHowlKit/Sources/MirrorHowlKit/AgentClients.swift`, `ConfigJSON.swift` et `Apps/MirrorHowlMac/AgentClientsView.swift`. La [page projet de Mirror Howl](/projects/mirror-howl) regroupe captures, fonctionnalités et tous les téléchargements.

```app-card
mirror-howl
```

![La liste d'appareils de Mirror Howl sur un Mac : un iPhone jumelé qui partage son écran, un iPad connecté et deux téléphones Android realme narzo N53, l'un non connecté et l'autre qui partage et affiche son écran, chacun avec un interrupteur Webcam, Start ou Stop Sharing et Open, avec Pair New Device et la roue des réglages en haut.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-device-list.webp)

![Schéma : Connect en un clic. Settings, Agent avec Connect, Test, Remove et New Token mène à cinq outils. Claude Code : lance claude mcp add --transport http --scope user. Codex : ~/.codex/config.toml avec une table [mcp_servers.mirror-howl] contenant url et http_headers. Cursor : ~/.cursor/mcp.json avec mcpServers, url et headers. VS Code : User/mcp.json avec servers, type http, url et headers. Claude Desktop : claude_desktop_config.json avec un pont npx mcp-remote en stdio. Chaque écriture est sûre : les autres serveurs et clés sont conservés, une sauvegarde .mirror-howl-backup est créée, le fichier est remplacé de façon atomique en mode 600, et un JSON avec commentaires n'est jamais écrit. Test lance initialize et tools/list avec l'URL et le token enregistrés.](https://cdn.prosamik.com/blogs/add-mcp-server-cursor-claude-code-codex-vscode/one-click-connect-flow-20261212.webp)

## Réponse rapide

Voici comment ajouter un serveur MCP distant (HTTP) avec un bearer token dans chaque outil. Remplace `my-server`, l'URL et `<token>`.

**Cursor**, `~/.cursor/mcp.json` :

```json
{
  "mcpServers": {
    "my-server": {
      "url": "http://127.0.0.1:48300/mcp",
      "headers": { "Authorization": "Bearer <token>" }
    }
  }
}
```

**VS Code**, le `mcp.json` utilisateur (palette de commandes, **MCP: Open User Configuration**) :

```json
{
  "servers": {
    "my-server": {
      "type": "http",
      "url": "http://127.0.0.1:48300/mcp",
      "headers": { "Authorization": "Bearer <token>" }
    }
  }
}
```

**Codex**, `~/.codex/config.toml` :

```toml
[mcp_servers.my-server]
url = "http://127.0.0.1:48300/mcp"
http_headers = { Authorization = "Bearer <token>" }
```

**Claude Code**, via sa CLI (scope user = tous les projets) :

```bash
claude mcp add --transport http --scope user my-server http://127.0.0.1:48300/mcp --header "Authorization: Bearer <token>"
```

**Claude Desktop**, `~/Library/Application Support/Claude/claude_desktop_config.json`, via le pont `mcp-remote` :

```json
{
  "mcpServers": {
    "my-server": {
      "command": "npx",
      "args": ["-y", "mcp-remote", "http://127.0.0.1:48300/mcp", "--header", "Authorization:${MY_SERVER_AUTH}"],
      "env": { "MY_SERVER_AUTH": "Bearer <token>" }
    }
  }
}
```

Ensuite, redémarre ou recharge l'outil (détails par outil plus bas).

## Sur quoi j'ai testé

| Élément | Valeur |
|---|---|
| Mac | MacBook Air (Mac14,2), macOS 27.2.1 |
| Appli | Mirror Howl 0.4.0, serveur MCP sur `http://127.0.0.1:48300/mcp` |
| Claude Code | 2.1.346 (connecté avec le bouton Connect) |
| Autres outils | Les lignes Codex, Claude Desktop, Cursor et VS Code affichées comme Not connected sur ce Mac ; leurs formats viennent du code, de ses tests unitaires et de la doc de chaque outil |
| Placeholders | `<token>`, `my-server`, `MY_SERVER_AUTH` |

Je n'ai pas cliqué sur Connect pour Cursor, VS Code, Codex ou Claude Desktop sur ce Mac, parce que ça aurait modifié mes propres fichiers de config. Leur comportement décrit plus bas vient du code source et de ses tests unitaires dans `AgentClientsTests.swift`, qui tournent sur un dossier home temporaire.

## Où chaque outil range ses serveurs MCP

| Outil | Fichier (macOS) | Clé de premier niveau | Entrée de serveur distant | Rechargement |
|---|---|---|---|---|
| Cursor | `~/.cursor/mcp.json` (global), `.cursor/mcp.json` (projet) | `mcpServers` | `url`, `headers` en option | Settings, MCP ; active-le là s'il est désactivé |
| VS Code | `mcp.json` utilisateur (MCP: Open User Configuration), `.vscode/mcp.json` (workspace) | `servers` | `type: "http"`, `url`, `headers` en option | MCP: List Servers, puis le démarrer |
| Codex | `~/.codex/config.toml` (ou `$CODEX_HOME/config.toml`) | tables `[mcp_servers.<name>]` | `url`, plus `http_headers` ou `bearer_token_env_var` | Nouvelle session ; `/mcp` le liste |
| Claude Code | `~/.claude.json` (scopes local et user), `.mcp.json` (scope project) | géré par `claude mcp` | `--transport http <name> <url> --header` | Nouvelle session ; `/mcp` le liste |
| Claude Desktop | `~/Library/Application Support/Claude/claude_desktop_config.json` | `mcpServers` | une commande (stdio) ; serveurs distants via un pont comme `mcp-remote` | Quitter et rouvrir |

Ce que dit la doc de chaque outil, pour que ton bouton colle à la réalité :

- **Cursor** : la doc dit de créer `~/.cursor/mcp.json` dans ton dossier home pour avoir les outils partout, ou `.cursor/mcp.json` dans un projet. Les serveurs distants utilisent `url` avec un objet `headers` optionnel.
- **VS Code** : le format géré par l'éditeur utilise `"servers"`, avec `"type": "http"`, `"url"` et `"headers"` en option. **MCP: Open User Configuration** ouvre le `mcp.json` du profil ; sur un Mac avec le profil par défaut, c'est `~/Library/Application Support/Code/User/mcp.json`, et c'est là que Mirror Howl écrit. La doc MCP de VS Code bouge vite : la référence actuelle décrit aussi les nouveaux fichiers de config de Copilot (`~/.copilot/mcp-config.json` et `.mcp.json`, qui utilisent `mcpServers`) et indique que le harness local qui lit `.vscode/mcp.json` est déprécié pour les nouvelles installations Copilot. Vérifie la référence à jour avant de livrer.
- **Codex** : chaque serveur est une table `[mcp_servers.<server-name>]`. Les serveurs Streamable HTTP ont besoin de `url` ; `bearer_token_env_var` donne le nom d'une variable d'environnement pour le bearer token de `Authorization`, et `http_headers` contient des valeurs de header statiques. `CODEX_HOME` déplace tout le dossier. `codex mcp add <name> --url <url>` en ajoute un depuis la ligne de commande.
- **Claude Code** : `claude mcp add --transport http <name> <url> --header "Authorization: Bearer ..."`. Les scopes local (par défaut) et user sont stockés dans `~/.claude.json` ; le scope project va dans `.mcp.json` dans le projet. J'ai détaillé les scopes dans [claude mcp add et ses scopes](/blogs/claude-mcp-add-claude-code-scopes).
- **Claude Desktop** : le fichier de config est `~/Library/Application Support/Claude/claude_desktop_config.json` (Settings, Developer, Edit Config), avec des entrées `mcpServers` qui lancent des commandes locales. Pour un serveur distant, le package `mcp-remote` fait le pont entre stdio et HTTP. Son README met le header dans une variable d'environnement, sans espace autour des deux-points (`"Authorization:${AUTH_HEADER}"`), parce que certains clients n'échappent pas les espaces dans `args` quand ils lancent `npx`.

Pour Codex plus en détail, vois [configurer un serveur MCP dans Codex](/blogs/codex-mcp-server-setup).

## À quoi ressemble le bouton Connect

Le panneau Settings, Agent de Mirror Howl liste les cinq outils, chacun avec son état et un seul bouton : **Connect** quand il n'est pas connecté, **Test** et **Remove** quand il l'est, **Update** quand le token enregistré est ancien.

![Le panneau Settings, Agent de Mirror Howl : serveur MCP Running sur http://127.0.0.1:48300/mcp ; Connect AI tools avec Claude Code Connected et les boutons Test et Remove, et Codex, Claude Desktop, Cursor et VS Code Not connected avec des boutons Connect ; une note explique que Connect écrit ce serveur et son token dans les réglages de l'outil, garde tout le reste et enregistre une sauvegarde à côté du fichier (.mirror-howl-backup), et que New Token met à jour tous les outils connectés.](https://cdn.prosamik.com/blogs/add-mcp-server-cursor-claude-code-codex-vscode/agent-settings-connect-20261212.webp)

Les états des lignes viennent d'une vérification par outil :

| État | Signification | Bouton |
|---|---|---|
| Connected | Une entrée pour ce serveur existe et contient le token actuel | Test, Remove |
| Connected, needs the new token | Une entrée existe avec un ancien token | Update, Remove |
| Not connected | L'outil est installé, pas d'entrée | Connect |
| Not installed | Aucune appli, CLI ou dossier de config trouvé | Connect (désactivé pour Claude Code sans sa CLI) |
| Config not readable | Le fichier contient des commentaires ou n'est pas du JSON valide | aucun, plus l'erreur |

« Installé » est détecté outil par outil : la CLI `claude` pour Claude Code ; `codex`, `Codex.app` ou `~/.codex` pour Codex ; `Claude.app` ou son dossier Application Support pour Claude Desktop ; `Cursor.app` ou `~/.cursor` pour Cursor ; `Visual Studio Code.app` ou `~/Library/Application Support/Code` pour VS Code.

## Règle 1 : trouver « notre » entrée par son nom ou son adresse

Les gens ajoutent des serveurs à la main, sous leurs propres noms. Si ton bouton ne cherche que `my-server`, il ajoutera une deuxième entrée à côté de l'entrée `phone` de l'utilisateur, qui pointe vers la même URL. Mirror Howl considère qu'une entrée lui appartient quand son nom fait partie de ses noms connus ou quand son texte pointe vers son adresse locale, quelle que soit l'écriture du loopback :

```swift
public static let knownNames = ["mirror-howl", "mirror_howl", "mirrorhowl"]

func pointsHere(_ text: String) -> Bool {
    guard let port = URL(string: url)?.port else { return false }
    return ["127.0.0.1:\(port)/mcp", "localhost:\(port)/mcp", "[::1]:\(port)/mcp"].contains { text.contains($0) }
}

func ours(name: String, text: String) -> Bool { Self.knownNames.contains(name) || pointsHere(text) }
```

Au moment de Connect, la première entrée qui correspond garde son nom et reçoit la nouvelle URL et le nouveau token ; les doublons sont supprimés. Le test unitaire `anEntryUnderAnotherNameIsUpdatedNotDuplicated` part de deux entrées, `phone` (localhost, ancien token) et `mirror_howl`, et finit avec une seule entrée, `phone`, avec le token actuel.

La même vérification sert pour « Connected, needs the new token » : une entrée n'est à jour que si son texte contient le token actuel.

## Règle 2 : fusionner, garder l'ordre, garder les nombres tels qu'écrits

Un fichier de config appartient à l'utilisateur. Ton bouton doit modifier exactement une entrée et laisser chaque autre octet tranquille autant que possible. Le `ConfigJSON` de Mirror Howl est un petit type JSON fait pour ça :

- Les objets gardent l'ordre de leurs clés (un tableau de paires, pas un dictionnaire).
- Les nombres gardent leur texte exact : `1.50` reste `1.50` et `1e3` reste `1e3`.
- C'est du JSON strict : un fichier avec commentaires (JSONC) n'est pas lu, donc jamais réécrit.
- La sortie est indentée avec deux espaces et se termine par un retour à la ligne, comme l'écrivent ces outils.

Le test unitaire `cursorKeepsOtherServersAndSettingsInOrder` part de ce `~/.cursor/mcp.json` :

```json
{
  "theme": "dark",
  "mcpServers": {
    "other": { "command": "node", "args": ["x.js"], "timeout": 1.50 }
  },
  "zeta": 1e3
}
```

Après Connect, les clés de premier niveau sont toujours `theme`, `mcpServers`, `zeta` dans cet ordre, les serveurs sont `other` puis `mirror-howl`, `"timeout": 1.50` et `"zeta": 1e3` n'ont pas bougé, et le fichier se lit toujours avec le `JSONSerialization` d'Apple. Après Remove, `mcpServers` ne contient de nouveau que `other`.

Pour Codex, la même idée s'applique au TOML. Mirror Howl ne parse pas tout le fichier ; il repère les tables `[mcp_servers.NAME]` (et leurs sous-tables comme `[mcp_servers.NAME.env]`) comme des plages de lignes et ne touche qu'à celles-là. Le test `codexTomlKeepsEverythingElse` utilise ce fichier :

```toml
model = "gpt-5"

[mcp_servers.other]
command = "npx"
args = ["-y", "thing"]

[mcp_servers.other.env]
KEY = "x"

[profiles.fast]
model = "mini"
```

Connect ajoute ce bloc à la fin et ne touche à rien au-dessus (le test vérifie que le nouveau fichier commence par le texte d'origine) :

```toml
[mcp_servers.mirror-howl]
url = "http://127.0.0.1:48300/mcp"
http_headers = { Authorization = "Bearer <token>" }
```

Un nouveau token remplace le bloc au lieu d'en ajouter un deuxième, et Remove rend le fichier d'origine plus un retour à la ligne final.

## Règle 3 : sauvegarder, écrire de façon atomique, garder les permissions

Chaque écriture passe par une seule fonction :

```swift
func write(_ text: String, to url: URL, existed: Bool) throws {
    let fm = FileManager.default
    let real = url.resolvingSymlinksInPath()
    try fm.createDirectory(at: real.deletingLastPathComponent(), withIntermediateDirectories: true)
    var permissions = 0o600
    if existed {
        let backup = URL(fileURLWithPath: real.path + ".mirror-howl-backup")
        try? fm.removeItem(at: backup)
        try fm.copyItem(at: real, to: backup)
        if let p = (try? fm.attributesOfItem(atPath: real.path))?[.posixPermissions] as? Int { permissions = p }
    }
    try Data(text.utf8).write(to: real, options: .atomic)
    try fm.setAttributes([.posixPermissions: permissions], ofItemAtPath: real.path)
}
```

Ce que chaque ligne protège :

- **Les configs en lien symbolique** (dépôts de dotfiles) sont écrites là où pointe le lien, donc le lien survit.
- **Une sauvegarde à côté du fichier** (`mcp.json.mirror-howl-backup`) permet à l'utilisateur d'annuler à la main.
- **Le remplacement atomique** fait qu'un crash ne laisse jamais un demi-fichier.
- **Les permissions :** un fichier existant garde son mode ; un nouveau fichier est en `0600`, lisible par son propriétaire seulement, parce qu'il contient un token. Le test `vsCodeUsesServersWithTypeHTTP` vérifie que le mode du nouveau fichier est `0o600`.

## Règle 4 : refuser ce que tu ne sais pas lire

Les utilisateurs de VS Code gardent souvent des commentaires dans `mcp.json`, et les réglages de Cursor peuvent être édités à la main. Si ton parser supprime les commentaires, tu viens d'effacer les notes de l'utilisateur. Mirror Howl refuse à la place :

```text
~/Library/Application Support/Code/User/mcp.json has comments or is not valid JSON, so Mirror Howl left it unchanged. Add the entry by hand (below).
```

La ligne affiche « Config not readable » et la section Set up by hand donne le JSON exact à coller. Le test `aFileWithCommentsIsNeverWritten` vérifie que le fichier est identique octet pour octet après coup et qu'aucune sauvegarde n'a été créée.

## Règle 5 : laisser la CLI de l'outil gérer son propre fichier

Claude Code garde bien plus que des serveurs MCP dans `~/.claude.json`, et il réécrit ce fichier pendant qu'il tourne. Mirror Howl ne l'écrit donc jamais directement. Connect retire d'abord ses propres entrées au scope user avec `claude mcp remove <name> --scope user`, puis lance :

```bash
claude mcp add --transport http --scope user mirror-howl http://127.0.0.1:48300/mcp --header "Authorization: Bearer <token>"
```

Remove lance `claude mcp remove mirror-howl --scope user`. Pour afficher l'état, l'appli lit quand même `~/.claude.json`. La CLI est trouvée via le `PATH` du shell de connexion (les applis ouvertes depuis le Finder ne l'ont pas), plus les dossiers d'installation habituels comme `~/.local/bin`, `~/.claude/local`, `/opt/homebrew/bin` et `/usr/local/bin`. S'il n'y a pas de `claude`, la ligne affiche Not installed et Connect est désactivé. Sur mon Mac, après Connect :

```bash
claude mcp list
```

```text
mirror-howl: http://127.0.0.1:48300/mcp (HTTP) - ✔ Connected
```

## Règle 6 : Claude Desktop a besoin d'un pont

Claude Desktop lance les serveurs locaux comme des commandes, donc un serveur HTTP a besoin d'un pont stdio. Mirror Howl écrit une entrée `mcp-remote` avec le chemin complet du `npx` qu'il a trouvé, le header dans une variable d'environnement, et aucun espace après les deux-points, comme le documente `mcp-remote` :

```json
"mirror-howl": {
  "command": "/opt/homebrew/bin/npx",
  "args": ["-y", "mcp-remote", "http://127.0.0.1:48300/mcp", "--header", "Authorization:${MIRROR_HOWL_AUTH}"],
  "env": { "MIRROR_HOWL_AUTH": "Bearer <token>" }
}
```

Si `npx` est introuvable, la ligne prévient : « Claude Desktop starts the connection with Node.js (npx), which was not found. Install Node.js first. » (Claude Desktop lance la connexion avec Node.js, qui est introuvable : installe-le d'abord). Après Connect, l'utilisateur doit quitter et rouvrir Claude Desktop.

## Règle 7 : tester avec un vrai handshake, à partir de ce qui a été enregistré

Un « Connected » vert prouve seulement qu'un fichier a été écrit. **Test** relit l'URL et le header `Authorization` dans la config de l'outil lui-même (la table TOML pour Codex, les `args` et `env` de `mcp-remote` pour Claude Desktop, `url` et `headers` pour les autres) et fait ce que fera l'outil :

1. `initialize` avec la version de protocole `2025-06-18` et le nom de client `mirror-howl-connection-test`.
2. `tools/list`, en comptant les outils.

Les messages qu'il peut afficher sont précis :

- « Works: Claude Code can use 29 Mirror Howl tools. » (ça marche : Claude Code peut utiliser 29 outils Mirror Howl)
- « The saved token is old. Click Update to save the current one. » (HTTP 401 ou 403)
- « Mirror Howl did not answer at http://127.0.0.1:48300/mcp. If the port changed, click Update. »
- « Node.js is missing, so Claude Desktop cannot start the connection. Install Node.js, then test again. »
- « Not connected yet. Click Connect first. »

Voici ce que Test a affiché sur mon Mac. La ligne d'état du serveur a aussi remarqué le client de test, « mirror-howl-connection-test connected, last tool: launch_app » :

![Le panneau Settings, Agent de Mirror Howl après un clic sur Test pour Claude Code : la ligne du serveur indique mirror-howl-connection-test connected, last tool launch_app, et sous Claude Code, Connected, le message Works: Claude Code can use 29 Mirror Howl tools.](https://cdn.prosamik.com/blogs/add-mcp-server-cursor-claude-code-codex-vscode/agent-settings-test-works-20261212.webp)

Tu peux faire la même vérification à la main avec `curl`. Sans token, le serveur répond 401 avec un message qui dit à l'utilisateur où le trouver :

```text
HTTP/1.1 401 Unauthorized
Content-Type: application/json

{"error":"Missing or wrong token. Copy it from Mirror Howl on the Mac (Agent panel)."}
```

## Règle 8 : renouveler les tokens partout

Quand l'utilisateur clique sur **New Token** (ou que le port change), chaque outil qui était connecté avec les anciennes valeurs est reconnecté avec les nouvelles, et sa ligne affiche « Updated with the new token. » Sans ça, renouveler un token qui a fuité casse en silence tous les agents. Le test `codexTomlKeepsEverythingElse` vérifie qu'un token renouvelé remplace le bloc Codex au lieu d'en ajouter un deuxième.

## Règle 9 : toujours proposer « Set up by hand »

Tous les utilisateurs n'utilisent pas l'un des cinq outils, et certains gardent leurs configs dans un dépôt. Sous les boutons, Set up by hand propose un sélecteur (les cinq outils plus « Other (stdio) ») et le texte exact à coller. Le token est masqué à l'écran sous la forme `<token>` tant qu'on n'a pas cliqué sur **Show Token**, et **Copy** copie toujours la vraie valeur. Pour les clients qui ne parlent que stdio, il propose le proxy Node sans dépendance du dépôt :

```bash
claude mcp add mirror-howl -e MIRROR_HOWL_TOKEN=<token> -- node /path/to/mirror-howl/mcp/mirror-howl-mcp.mjs
```

Le README liste tout ça dans [Connect an agent](https://github.com/proSamik/mirror-howl#8-connect-an-agent).

## Faire le tien : la checklist

1. Une fonction par outil qui renvoie le chemin de config, en respectant les surcharges comme `CODEX_HOME`.
2. Une vérification d'état : installé, connecté (par nom ou par adresse), à jour (le token correspond), lisible.
3. Connect : lire, parser strictement, mettre à jour la première entrée qui correspond ou en ajouter une, supprimer les doublons, écrire avec sauvegarde, remplacement atomique et permissions sûres.
4. Utiliser la CLI de l'outil quand c'est elle qui gère le fichier (Claude Code).
5. Remove : retirer toutes tes entrées, et rien d'autre.
6. Test : relire ce qui a été enregistré, `initialize`, `tools/list`.
7. Tout reconnecter quand le token ou le port change.
8. Des tests unitaires sur un dossier home temporaire pour chaque format, y compris un fichier avec commentaires, un lien symbolique et une entrée en double.
9. Un texte d'installation manuelle pour tout le reste.

## Dépannage

| Erreur ou symptôme | Cause | Solution |
|---|---|---|
| `... has comments or is not valid JSON, so Mirror Howl left it unchanged. Add the entry by hand (below).` | Du JSONC ou une erreur de syntaxe dans la config | Colle l'entrée depuis Set up by hand, ou retire les commentaires |
| `Claude Code is not installed on this Mac. Install it, then click Connect again.` | Pas de `claude` dans le `PATH` de connexion ni dans les dossiers habituels | Installe Claude Code, puis Refresh |
| `Claude Code could not add the server: ...` | La CLI a renvoyé une erreur | Lance le même `claude mcp add` dans le Terminal pour voir le message complet |
| `The saved token is old. Click Update to save the current one.` | Le token a été remplacé | Clique sur Update |
| `Node.js is missing, so Claude Desktop cannot start the connection.` | Pas de `npx` | Installe Node.js |
| La ligne dit Connected mais l'outil ne liste pas le serveur | L'outil n'a pas rechargé | Nouvelle session Claude Code ou Codex ; rouvre Claude Desktop ; dans Cursor, Settings, MCP ; dans VS Code, MCP: List Servers |
| `{"error":"Missing or wrong token. ..."}` renvoyé par `curl` | Header `Authorization` absent ou faux | Copie le token depuis Settings, Agent |

## Sécurité

- **La config contient un token.** Les nouveaux fichiers sont en `0600`. Ne commite pas `mcp.json`, `.mcp.json` ou `config.toml` avec un token dedans ; pour les fichiers de projet, préfère les variables d'environnement (`bearer_token_env_var` dans Codex, `${input:...}` ou des références d'env là où l'outil les gère).
- **Loopback uniquement.** Le serveur de Mirror Howl écoute sur `127.0.0.1`. Un bouton Connect pour un serveur sur le réseau doit utiliser HTTPS et un token à portée limitée.
- **Sauvegarder et prévenir l'utilisateur.** La note sous la liste dit exactement ce que Connect écrit et où se trouve la sauvegarde.
- **Renouveler en cas de fuite.** New Token met à jour tous les outils connectés en un clic.

## Si tu utilises un agent IA pour ça

Les agents sont doués pour éditer ces fichiers, et tout aussi doués pour les saccager. Demande la version sûre :

- « Montre-moi le diff avant d'écrire `~/.cursor/mcp.json` ; garde tous les autres serveurs et clés. »
- « Si le fichier contient des commentaires, arrête-toi et donne-moi l'entrée à coller. »
- « Mets le token dans une variable d'environnement, pas dans un fichier de projet. »
- Ne colle jamais le token lui-même dans le chat ; laisse l'appli ou la CLI l'écrire.

```text
Add my MCP server to Cursor and Codex without changing anything else:
- URL http://127.0.0.1:48300/mcp, token in the environment variable MY_SERVER_TOKEN.
- Cursor: ~/.cursor/mcp.json, key mcpServers, name my-server, url plus headers.
- Codex: ~/.codex/config.toml, table [mcp_servers.my-server] with url and bearer_token_env_var = "MY_SERVER_TOKEN".
Back up each file first, show me the diff, and write only after I say yes.
```

## Questions fréquentes

### Comment ajouter un serveur MCP à Cursor ?

Ajoute une entrée sous `"mcpServers"` dans `~/.cursor/mcp.json` pour tous les projets, ou dans `.cursor/mcp.json` pour un seul projet. Un serveur distant a besoin de `"url"` et, pour un token, de `"headers": {"Authorization": "Bearer <token>"}`. Vérifie-le ensuite dans les réglages MCP de Cursor.

### Où se trouve le mcp.json de VS Code sur un Mac ?

Ouvre-le depuis la palette de commandes, MCP: Open User Configuration. Avec le profil par défaut, il est dans `~/Library/Application Support/Code/User/mcp.json`. Les serveurs du workspace vont dans `.vscode/mcp.json`. VS Code utilise la clé `servers` et `"type": "http"` pour les serveurs distants.

### Comment ajouter un serveur MCP HTTP à Codex ?

Ajoute une table `[mcp_servers.<name>]` dans `~/.codex/config.toml` avec `url`, et soit `bearer_token_env_var`, soit `http_headers` pour le token. Ou lance `codex mcp add <name> --url <url>`.

### Pourquoi ne pas écrire directement dans ~/.claude.json ?

Claude Code gère ce fichier et y garde bien plus que des serveurs MCP. Utilise `claude mcp add --scope user` et `claude mcp remove`, et ne lis le fichier que pour afficher l'état.

### Claude Desktop accepte-t-il des serveurs MCP distants dans son fichier de config ?

Le fichier de config lance des commandes locales. Pour joindre un serveur HTTP depuis là, utilise un pont comme `mcp-remote` lancé avec `npx`, avec le header passé par une variable d'environnement.

### Comment éviter de casser la config d'un utilisateur ?

Parse strictement et refuse les fichiers avec commentaires, ne modifie que ta propre entrée, garde l'ordre des clés et le texte des nombres, sauvegarde l'ancien fichier, remplace de façon atomique et garde les permissions. Puis teste avec un vrai `initialize` et un `tools/list`.

## Prochaines étapes

Découvre le serveur MCP complet de Mirror Howl dans [Qu'est-ce qu'un serveur MCP mobile ?](/blogs/what-is-mobile-mcp-server), et récupère l'appli depuis la [dernière release](https://github.com/proSamik/mirror-howl/releases/latest) ou la [page projet](/projects/mirror-howl). Pour creuser outil par outil, lis [claude mcp add et ses scopes](/blogs/claude-mcp-add-claude-code-scopes) et [configurer un serveur MCP dans Codex](/blogs/codex-mcp-server-setup).

Si tu fais une courte démo de ton bouton Connect, [Subclip](subclip:inline-demo-recording) est un éditeur vidéo IA avec une appli macOS pour transformer l'enregistrement d'écran en clip. Et si tu documentes l'installation de ton serveur MCP, [Rankizz](rankizz:inline-guide-tracking) peut suivre si le guide se positionne sur des requêtes comme « ajouter un serveur mcp à cursor » et s'il est cité par la recherche IA.
