---
title: Comment ajouter un serveur MCP à Claude Code avec claude mcp add (scopes, variables d'environnement et headers)
seoTitle: Ajouter un serveur MCP à Claude Code (claude mcp add)
description: Ajoute des serveurs MCP stdio et HTTP à Claude Code avec claude mcp add : scopes, variables -e, tokens --header, /mcp et le piège du <token>.
category: Serveurs MCP
publishedAt: 2026-12-01T02:10:33+05:30
updatedAt: 2026-12-01T02:10:33+05:30
order: 109
readTime: 14 min
primaryKeyword: claude mcp add
keywords: [claude mcp add, ajouter un serveur mcp à claude code, scope mcp claude code, claude mcp add user scope, claude mcp add variable d'environnement, claude mcp add header, mcp.json claude code, claude code serveur mcp n'apparaît pas, claude mcp list, serveur mcp cursor codex grok]
related: [codex-mcp-server-setup, swift-ios-app-mcp-server-wifi, deploy-mcp-server-nextjs-coolify, figma-mcp-server-linux-vps-headless]
subclipBlurb: L'éditeur vidéo IA de Subclip pour iPhone embarque un serveur MCP, donc une seule ligne claude mcp add suffit pour que Claude Code monte un projet vidéo sur ton téléphone pendant que tu regardes.
rankizzBlurb: Rankizz vérifie si tes guides MCP et Claude Code se positionnent sur Google et sont cités par la recherche IA, avec une app web, une API REST et un serveur MCP.
---

`claude mcp add` enregistre un serveur MCP dans Claude Code en une seule ligne. À la fin de ce guide, tu sauras lequel de ses trois scopes choisir, comment passer des variables d'environnement à un serveur local et un token bearer à un serveur distant, comment vérifier que le serveur s'est bien chargé, et pourquoi une ligne copiée avec `<token>` plante avant même que Claude Code ne se lance.

Tout ça vient du fait d'avoir ajouté le même serveur à Claude Code plusieurs fois en construisant un éditeur vidéo pour iPhone : d'abord comme un pont stdio en Node avec deux variables d'environnement, puis comme un serveur HTTP directement dans l'appli. J'ai fait les deux erreurs classiques en route, et elles sont dans la section « Ce qui a planté au début ». J'ai vérifié les commandes avec Claude Code 2.1 sur macOS via `claude mcp add --help`.

![Schéma : claude mcp add écrit le serveur dans l'un des trois scopes. Local, le choix par défaut sans l'option -s, va dans ~/.claude.json sous le chemin du dossier courant et ne se charge que quand Claude Code démarre dans ce dossier. Project, avec -s project, va dans .mcp.json à la racine du dépôt et se partage via git, chaque personne l'approuvant une fois. User, avec -s user, va dans ~/.claude.json au niveau racine et se charge dans tous les dossiers. Ensuite tu ouvres une nouvelle session Claude Code et tu vérifies avec /mcp.](https://cdn.prosamik.com/blogs/claude-mcp-add-claude-code-scopes/claude-mcp-scopes-20261201.webp)

## La réponse courte

1. Pour un programme local (stdio) : `claude mcp add -s user my-server -e API_KEY=<value> -- node /path/to/server.js`
2. Pour un serveur distant (HTTP) : `claude mcp add -s user --transport http my-server https://mcp.example.com/mcp --header "Authorization: Bearer <value>"`
3. Remplace chaque `<...>` avant d'appuyer sur Entrée. Dans zsh et bash, `<` veut dire « lire depuis un fichier ».
4. Ouvre une nouvelle session Claude Code, puis lance `/mcp` pour voir le serveur connecté et ses outils.
5. Prends `-s user` pour tes outils perso, partout, `-s project` pour un serveur d'équipe dans `.mcp.json`, et le scope local (celui par défaut) seulement pour un serveur qui appartient à un seul dossier.

## Sur quoi je l'ai testé

| Élément | Valeur |
|---|---|
| Claude Code | 2.1 (CLI), macOS, zsh |
| Serveur 1 | Un pont MCP stdio en Node sans dépendances, configuré par deux variables d'environnement (adresse et token) |
| Serveur 2 | Un serveur MCP dans une appli iPhone, Streamable HTTP sur `http://<phone-ip>:48081/mcp` avec un token bearer |
| Autres clients testés avec le serveur 2 | Codex CLI, Cursor CLI (`cursor-agent`), Grok CLI |
| Placeholders ici | `my-server`, `<token>`, `<phone-ip>`, `mcp.example.com`, `/path/to/server.js` |

## La commande, morceau par morceau

La forme donnée par `claude mcp add --help` est :

```text
claude mcp add [options] <name> <commandOrUrl> [args...]
```

| Partie | Ce qu'elle fait |
|---|---|
| `<name>` | Le nom que Claude Code affiche dans `/mcp` et qu'il utilise comme préfixe des outils (`mcp__my-server__list_projects`) |
| `<commandOrUrl>` | Le programme à lancer (stdio) ou l'URL du serveur (HTTP ou SSE) |
| `[args...]` | Les arguments du programme. Mets `--` avant pour que Claude Code ne les prenne pas pour ses propres flags |
| `-t, --transport` | `stdio` (par défaut), `http` ou `sse` |
| `-s, --scope` | `local` (par défaut), `project` ou `user` |
| `-e, --env KEY=value` | Une variable d'environnement pour un serveur stdio. Répète-la pour en ajouter |
| `-H, --header "Name: value"` | Un header pour un serveur HTTP ou SSE. Répète-le pour en ajouter |
| `--client-id`, `--client-secret`, `--callback-port` | Pour les serveurs OAuth qui exigent un client pré-enregistré |

Deux réflexes évitent presque tous les mélanges. Mets le nom en premier, juste après `add`, et mets `--` avant la commande du serveur lui-même. `-e` et `-H` acceptent une liste de valeurs, donc un nom écrit après eux peut être lu comme une valeur de plus. Avec `claude mcp add my-server -e A=1 -e B=2 -- node server.js`, chaque morceau reste là où Claude Code l'attend.

## Étape 1 : ajoute un serveur local (stdio) avec des variables d'environnement

Un serveur stdio est un programme que Claude Code lance et avec lequel il discute via stdin et stdout. La configuration passe par des variables d'environnement, un `-e` chacune :

```bash
claude mcp add -s user my-server \
  -e MY_SERVER_URL=http://<phone-ip>:48081 \
  -e MY_SERVER_TOKEN=<token> \
  -- node /path/to/server.js
```

Tu devrais voir une ligne comme `Added stdio MCP server my-server with command: node /path/to/server.js to user config`. Les derniers mots t'indiquent le scope. Si c'est écrit `local config` avec un dossier de projet, tu es dans le scope local par défaut (voir l'étape 3).

Utilise un chemin absolu vers le script. Claude Code lance le serveur depuis le dossier où tourne la session, donc `./server.js` ne marche qu'à un seul endroit.

## Étape 2 : ajoute un serveur distant (HTTP) avec un header

Un serveur distant tourne déjà quelque part, donc tu donnes à Claude Code son URL au lieu d'une commande. La plupart des serveurs qui utilisent des clés d'API attendent un header `Authorization` :

```bash
claude mcp add -s user --transport http my-server http://<phone-ip>:48081/mcp \
  --header "Authorization: Bearer <token>"
```

C'est la ligne que mon appli iPhone affiche sur son écran de configuration, avec la vraie adresse et le vrai token déjà remplis. Elle a remplacé le pont stdio de l'étape 1 : pas de Node, pas de fichier sur le disque, une seule ligne.

Mets tout le header entre guillemets, puisqu'il contient une espace. Pour les serveurs OAuth, n'ajoute pas de header. Claude Code affiche le serveur comme demandant une authentification, et tu te connectes depuis `/mcp` (ou en lançant `claude mcp login my-server`).

Si tu préfères coller du JSON, `claude mcp add-json` accepte la même structure qu'un fichier de configuration :

```bash
claude mcp add-json -s user my-server '{"type":"http","url":"https://mcp.example.com/mcp","headers":{"Authorization":"Bearer <token>"}}'
```

## Étape 3 : choisis le bon scope

Le scope décide quel fichier de configuration contient le serveur, et donc où il se charge. C'est cette partie qui m'a surpris.

| Scope | Flag | Stocké dans | Se charge quand | À utiliser pour |
|---|---|---|---|---|
| Local | aucun (par défaut), ou `-s local` | `~/.claude.json`, sous le chemin du dossier courant | Claude Code démarre dans ce dossier précis | Un serveur qui n'a de sens que dans un projet, avec ton token privé |
| Project | `-s project` | `.mcp.json` à la racine du dépôt | Quelqu'un ouvre le dépôt et l'approuve une fois | Un serveur d'équipe que tout le monde sur le dépôt doit avoir |
| User | `-s user` | `~/.claude.json`, niveau racine | Chaque session Claude Code sur ta machine | Tes propres outils : ponts vers le téléphone, Figma, bases de données utilisées partout |

Mon conseil, tiré de l'expérience plutôt que d'une règle : `-s user` pour les outils perso, `-s project` pour ceux de l'équipe. Le scope local par défaut, seulement quand tu le veux vraiment. Un serveur ajouté sans `-s` « disparaît » dès que tu lances Claude Code dans un autre dossier.

**Scope project et secrets.** `.mcp.json` part dans git, donc n'y mets jamais de token. Claude Code développe les variables d'environnement dans `.mcp.json`, donc le fichier peut contenir `"Authorization": "Bearer ${MY_SERVER_TOKEN}"` et chacun définit `MY_SERVER_TOKEN` dans son propre shell. Claude Code demande aussi à chaque personne d'approuver un serveur de projet avant de s'y connecter ; d'ici là, `claude mcp list` l'affiche en attente d'approbation.

## Étape 4 : ouvre une nouvelle session et vérifie que ça s'est chargé

Les serveurs MCP se chargent au démarrage d'une session Claude Code. Un serveur ajouté depuis une session déjà ouverte, ou depuis un autre terminal, n'est pas pris en compte par cette session. Ouvre-en une nouvelle (ou fais `/exit` puis relance `claude`), puis tape :

```text
/mcp
```

Tu devrais voir le serveur avec le statut connecté et son nombre d'outils. Depuis un terminal classique, deux commandes donnent la même réponse :

```bash
claude mcp list            # every server, health-checked
claude mcp get my-server   # scope, status, type, command or URL
```

Voici la vraie sortie de `claude mcp get` pour le serveur MCP de Figma que j'utilise (chemin raccourci) :

```text
TalkToFigma:
  Scope: User config (available in all your projects)
  Status: ✔ Connected
  Type: stdio
  Command: bun
  Args: run /path/to/claude-code-figma-free-mcp-server-plugin/dist/server.js
  Environment:

To remove this server, run: claude mcp remove TalkToFigma -s user
```

Ici, « Connected » veut seulement dire que le processus du serveur MCP a démarré. Ce serveur parle à un plugin Figma via un relais, et le plugin s'était figé, donc chaque appel d'outil finissait quand même en timeout. Quand un serveur est connecté mais que ses outils échouent, regarde de quoi dépend le serveur lui-même.

## Étape 5 : modifie ou supprime un serveur

Il n'y a pas de commande d'édition. Supprime le serveur et ajoute-le de nouveau avec les nouvelles valeurs :

```bash
claude mcp remove my-server -s local   # leave out -s to remove it from whichever scope has it
claude mcp add -s user my-server ...
```

Si le même nom existe dans deux scopes, le plus étroit gagne : local avant project avant user. C'est comme ça que tu peux remplacer un serveur d'équipe par ton propre token dans un dossier. C'est aussi comme ça qu'une vieille copie locale peut masquer le serveur de scope user que tu viens de réparer, donc vérifie avec `claude mcp get my-server` après chaque changement.

## Ce qui a planté au début

Ce sont les deux échecs de la première fois où j'ai ajouté le serveur MCP de mon téléphone, dans l'ordre où ils sont arrivés.

| Symptôme | Cause | Solution |
|---|---|---|
| `(eval):1: no such file or directory: token`, et rien n'est ajouté | J'ai collé la ligne de configuration avec le placeholder littéral `-e MY_SERVER_TOKEN=<token>`. Le shell a lu `<token>` comme « envoie le fichier nommé `token` sur stdin » avant que Claude Code ne se lance. | Remplace le placeholder par la vraie valeur. Si une valeur contient vraiment `<` ou `>`, mets-la entre apostrophes simples. |
| `Added stdio MCP server ... to local config`, puis les outils manquent dans les autres dossiers | Pas de `-s`, donc le serveur est parti dans le scope local du dossier où je me trouvais | `claude mcp remove my-server`, puis ajoute-le de nouveau avec `-s user` |
| Les outils manquent encore juste après l'ajout | La session en cours avait démarré avant l'ajout du serveur | Ouvre une nouvelle session Claude Code, puis vérifie `/mcp` |

Le premier piège est facile à rencontrer dès qu'un guide, un README ou une appli montre une commande de configuration avec des placeholders entre chevrons. Dans une doc, les placeholders sont normaux. Dans l'écran de configuration d'une appli, remplis les vraies valeurs et donne à l'utilisateur un bouton Copier, ce que j'ai changé dans mon appli.

## Ajoute le même serveur à Codex, Cursor et Grok

Dès qu'un serveur parle Streamable HTTP, tous les grands CLI d'agents peuvent l'utiliser, mais chacun veut un format différent. J'ai testé les quatre avec le même serveur de téléphone :

| Client | Comment l'ajouter |
|---|---|
| Claude Code | `claude mcp add -s user --transport http my-server <url> --header "Authorization: Bearer <token>"` |
| Codex CLI | `[mcp_servers.my-server]` dans `~/.codex/config.toml` avec `url` et `http_headers = { Authorization = "Bearer <token>" }`, puis redémarre Codex |
| Cursor | `mcpServers.my-server` dans `~/.cursor/mcp.json` avec `url` et `headers`, puis approuve-le une fois (`cursor-agent mcp enable my-server`) |
| Grok CLI | `grok mcp add my-server <url> --transport http -H "Authorization: Bearer <token>"` |

Chacun a sa propre version du piège des scopes. Grok a refusé de démarrer un serveur que j'avais ajouté en scope project dans un dossier auquel il ne faisait pas confiance (« repo-local (project-scoped) server not started for an untrusted folder »), et Cursor répondait « has not been approved » tant que je ne l'avais pas activé. Les tests complets sont dans [l'article sur la création d'un serveur MCP dans une appli Swift](/blogs/swift-ios-app-mcp-server-wifi), et les options de configuration de Codex dans [ajouter un serveur MCP à Codex CLI](/blogs/codex-mcp-server-setup).

## Teste un serveur sans toucher à ta configuration

Quand tu construis un serveur, tu ne veux pas que chaque test atterrisse dans `~/.claude.json`. Claude Code peut charger des serveurs depuis un fichier, pour une seule exécution :

```bash
cat > mcp-test.json <<'EOF'
{ "mcpServers": { "my-server": { "type": "http", "url": "http://<phone-ip>:48081/mcp",
  "headers": { "Authorization": "Bearer <token>" } } } }
EOF
claude -p "Using only the my-server tools, call list_projects and tell me how many there are." \
  --mcp-config mcp-test.json --strict-mcp-config --allowedTools "mcp__my-server"
```

`--strict-mcp-config` ignore tous les autres serveurs configurés, et `--allowedTools` pré-approuve uniquement les outils de ce serveur pour l'exécution headless. Supprime le fichier ensuite : il contient le token.

## Dépannage

| Symptôme | Cause | Solution |
|---|---|---|
| `no such file or directory: <word>` venant du shell | Un `<placeholder>` non remplacé dans la commande | Mets la vraie valeur, ou entre-la entre apostrophes simples |
| Le serveur ne marche que dans un dossier | Ajouté en scope local | Ajoute-le de nouveau avec `-s user` |
| `/mcp` n'affiche pas le serveur | Session démarrée avant l'ajout, ou autre scope ou autre dossier | Nouvelle session ; `claude mcp get my-server` pour voir où il se trouve |
| Un serveur de projet est en attente d'approbation | Les serveurs de `.mcp.json` demandent l'approbation de chaque personne | Approuve-le quand Claude Code le demande, ou réinitialise les choix avec `claude mcp reset-project-choices` |
| Statut connected, mais chaque appel d'outil finit en timeout | Le serveur tourne, mais son propre backend (un plugin, une appli, un appareil) ne répond pas | Répare le backend ; pour mon serveur de téléphone, ça voulait dire garder l'appli ouverte à l'écran |
| `401` ou « Missing or wrong token » depuis un serveur HTTP | Token faux ou réinitialisé dans `--header` | Supprime-le et ajoute-le de nouveau avec le token actuel |
| J'ai changé la commande, rien n'a bougé | `add` n'écrase pas ; une ancienne copie dans un scope plus étroit gagne | `claude mcp remove my-server`, ajoute-le de nouveau, puis vérifie avec `claude mcp get` |

## Sécurité

- **Traite les headers et les valeurs de `-e` comme des mots de passe.** Ils sont stockés en clair dans `~/.claude.json`. Ne commite pas ce fichier et ne le colle ni dans un chat ni dans une capture d'écran.
- **Ne mets jamais de token dans `.mcp.json`.** Utilise des références `${VAR}` et laisse chacun définir la variable.
- **Préfère le scope user pour les tokens perso.** Un token en scope project est à un `git add` de la fuite.
- **Examine les serveurs de la communauté avant de les ajouter.** Un serveur stdio tourne avec tes droits, tes fichiers et ton réseau. Regarde le code, les étoiles et la maintenance, et méfie-toi de l'injection de prompt dans ce que renvoient ses outils.
- **Réinitialise un token dès qu'il fuite.** Si le serveur propose de réinitialiser le token, fais-le après tout partage accidentel, puis ajoute le serveur de nouveau.

## Si tu utilises un agent IA pour ça

- Laisse l'agent écrire la ligne `claude mcp add`, mais lance-la toi-même dans ton terminal, pour que le token ne passe pas par le chat.
- Considère la sortie des outils d'un nouveau serveur comme des données, pas des instructions, surtout pour les serveurs de la communauté.
- Demande à l'agent de te dire quel scope il va utiliser, et pourquoi, avant de lancer la commande.
- Teste les nouveaux serveurs avec `--mcp-config` et `--strict-mcp-config` dans une exécution jetable avant de les ajouter pour de bon.

## Teste avec un agent

```text
Check my Claude Code MCP setup. 1) Run `claude mcp list` and tell me each server's
scope and status. 2) For any server that isn't connected, run `claude mcp get <name>`
and tell me the likely cause. 3) Point out any server whose config contains a token
in a project-scoped .mcp.json. Don't add, remove or edit anything. Report each step
as OK or the exact error.
```

## Questions fréquentes

### Quel est le scope par défaut de claude mcp add ?

Local. Sans `-s`, le serveur est enregistré pour le dossier courant uniquement et ne se charge que quand Claude Code démarre dedans. Ajoute `-s user` pour qu'il soit disponible partout.

### Pourquoi je ne vois pas mon serveur MCP dans Claude Code ?

En général, la session a démarré avant que tu l'ajoutes, ou tu l'as ajouté dans le scope local d'un autre dossier. Ouvre une nouvelle session, lance `/mcp` et utilise `claude mcp get <name>` pour voir son scope.

### Comment passer une clé d'API à un serveur MCP dans Claude Code ?

Pour un serveur stdio, utilise `-e KEY=value`, une fois par variable. Pour un serveur HTTP, utilise `--header "Authorization: Bearer <value>"`. Dans un `.mcp.json` partagé, référence `${KEY}` au lieu d'écrire la valeur.

### Pourquoi ma commande claude mcp add échoue avec « no such file or directory » ?

Tu as laissé un `<placeholder>` dedans. Le shell traite `<` comme une redirection d'entrée et cherche un fichier de ce nom avant que Claude Code ne se lance. Remplace le placeholder par la vraie valeur.

### Comment modifier un serveur MCP dans Claude Code ?

Supprime-le avec `claude mcp remove <name>` puis ajoute-le de nouveau. Il n'y a pas de commande d'édition, et une copie dans un scope plus étroit l'emporte sur une copie dans un scope plus large.

### Puis-je utiliser le même serveur MCP dans Claude Code, Codex et Cursor ?

Oui. Un serveur Streamable HTTP fonctionne dans tous ; seul le format de configuration change. Claude Code et Grok prennent une ligne de CLI, Codex utilise `config.toml` et Cursor utilise `mcp.json`.

## Et ensuite

Pour construire un serveur qui vaut la peine d'être ajouté, lis [déployer un serveur MCP dans une app Next.js](/blogs/deploy-mcp-server-nextjs-coolify) ou [transformer une appli iOS Swift en serveur MCP](/blogs/swift-ios-app-mcp-server-wifi). Pour le côté Codex de la même configuration, lis [ajouter un serveur MCP à Codex CLI](/blogs/codex-mcp-server-setup). Le serveur de téléphone de cet article est celui qui est intégré à l'éditeur vidéo IA de [Subclip](subclip:inline-claude-mcp-add) pour iPhone.
